import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { checkPlatformModule } from "@/lib/platform-modules-server";
import {
  deleteSalonMarketingArtwork,
  requireSalonMarketingApi,
  saveSalonMarketingArtwork,
} from "@/lib/instagram-server";
import {
  combineScheduledDateTime,
  parsePublishTarget,
} from "@/lib/marketing-planner";
import { serializePlannerPost } from "@/lib/run-due-marketing-posts";

export const runtime = "nodejs";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

export async function POST(request: Request) {
  try {
    const auth = await requireSalonMarketingApi(request, "edit");
    if (!auth.ok) return json({ error: auth.error }, auth.status);

    const mod = await checkPlatformModule("marketingPlanner");
    if (!mod.ok) return json({ error: mod.error }, 403);

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return json({ error: "Corpo da requisição inválido." }, 400);
    }

    const body = (rawBody ?? {}) as Record<string, unknown>;
    const title = String(body.title ?? "").trim().slice(0, 120) || "Postagem agendada";
    const caption = String(body.caption ?? "").trim().slice(0, 2200);
    const notes = String(body.notes ?? "").trim().slice(0, 500) || null;
    const publishTarget = parsePublishTarget(body.publishTarget);
    const format = publishTarget === "STORY" ? "story" : "feed";
    const wantScheduled = String(body.status ?? "SCHEDULED").toUpperCase() !== "DRAFT";
    const scheduledFor = combineScheduledDateTime(
      typeof body.scheduledDate === "string" ? body.scheduledDate : null,
      typeof body.scheduledTime === "string" ? body.scheduledTime : "10:00",
    );

    if (wantScheduled && !scheduledFor) {
      return json({ error: "Informe uma data válida para agendar a postagem." }, 400);
    }

    const sourcePostId = typeof body.sourcePostId === "string" ? body.sourcePostId.trim() : "";
    const imageDataUrl = typeof body.imageDataUrl === "string" ? body.imageDataUrl.trim() : "";

    let imageUrl = "";
    let headline = title;
    let style = "editorial";
    let serviceId: string | null = null;
    let packageId: string | null = null;

    if (sourcePostId) {
      const source = await prisma.salonMarketingPost.findFirst({
        where: { id: sourcePostId, tenantId: auth.session.tenantId },
      });
      if (!source) return json({ error: "Arte de origem não encontrada." }, 404);
      imageUrl = source.imageUrl;
      headline = source.headline || title;
      style = source.style;
      serviceId = source.serviceId;
      packageId = source.packageId;
    } else if (imageDataUrl) {
      imageUrl = await saveSalonMarketingArtwork(auth.session.tenantId, imageDataUrl);
    } else {
      return json({ error: "Selecione uma arte do Estúdio IA ou envie uma imagem." }, 400);
    }

    const created = await prisma.salonMarketingPost.create({
      data: {
        tenantId: auth.session.tenantId,
        serviceId,
        packageId,
        title,
        headline,
        caption,
        notes,
        format,
        style,
        imageUrl,
        publishTarget,
        status: wantScheduled && scheduledFor ? "SCHEDULED" : "DRAFT",
        scheduledFor,
      },
    });

    revalidatePath("/marketing");
    return json({ ok: true, post: serializePlannerPost(created) }, 201);
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "Não foi possível agendar a postagem.";
    return json({ error: message }, 400);
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireSalonMarketingApi(request, "edit");
    if (!auth.ok) return json({ error: auth.error }, auth.status);

    const mod = await checkPlatformModule("marketingPlanner");
    if (!mod.ok) return json({ error: mod.error }, 403);

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return json({ error: "Corpo da requisição inválido." }, 400);
    }

    const body = (rawBody ?? {}) as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) return json({ error: "Informe o ID da postagem." }, 400);

    const existing = await prisma.salonMarketingPost.findFirst({
      where: { id, tenantId: auth.session.tenantId },
    });
    if (!existing) return json({ error: "Postagem não encontrada." }, 404);

    const title =
      typeof body.title === "string" && body.title.trim()
        ? body.title.trim().slice(0, 120)
        : existing.title;
    const caption =
      typeof body.caption === "string" ? body.caption.trim().slice(0, 2200) : existing.caption;
    const notes =
      body.notes !== undefined
        ? String(body.notes ?? "").trim().slice(0, 500) || null
        : existing.notes;
    const publishTarget =
      body.publishTarget !== undefined
        ? parsePublishTarget(body.publishTarget)
        : parsePublishTarget(existing.publishTarget);

    let scheduledFor = existing.scheduledFor;
    if (body.scheduledDate !== undefined) {
      if (body.scheduledDate === null || body.scheduledDate === "") {
        scheduledFor = null;
      } else {
        const parsed = combineScheduledDateTime(
          String(body.scheduledDate),
          typeof body.scheduledTime === "string" ? body.scheduledTime : "10:00",
        );
        if (!parsed) return json({ error: "Data de agendamento inválida." }, 400);
        scheduledFor = parsed;
      }
    }

    let nextStatus = existing.status;
    if (existing.status !== "PUBLISHED") {
      const requestedStatus = typeof body.status === "string" ? body.status.toUpperCase() : "";
      if (requestedStatus === "DRAFT") {
        nextStatus = "DRAFT";
      } else if (requestedStatus === "SCHEDULED" || scheduledFor) {
        if (!scheduledFor) {
          return json({ error: "Escolha uma data e horário para agendar." }, 400);
        }
        nextStatus = "SCHEDULED";
      }
    }

    let nextImageUrl = existing.imageUrl;
    let oldImageToCleanup: string | null = null;
    if (typeof body.imageDataUrl === "string" && body.imageDataUrl.trim()) {
      nextImageUrl = await saveSalonMarketingArtwork(auth.session.tenantId, body.imageDataUrl.trim());
      if (existing.imageUrl !== nextImageUrl) {
        oldImageToCleanup = existing.imageUrl;
      }
    }

    const updated = await prisma.salonMarketingPost.update({
      where: { id: existing.id },
      data: {
        title,
        caption,
        notes,
        publishTarget,
        format: publishTarget === "STORY" ? "story" : "feed",
        imageUrl: nextImageUrl,
        scheduledFor,
        status: nextStatus,
        ...(nextStatus === "SCHEDULED" || nextStatus === "DRAFT" ? { errorMessage: null } : {}),
      },
    });

    if (oldImageToCleanup) {
      const stillUsed = await prisma.salonMarketingPost.count({
        where: { tenantId: auth.session.tenantId, imageUrl: oldImageToCleanup },
      });
      if (stillUsed === 0) {
        await deleteSalonMarketingArtwork(auth.session.tenantId, oldImageToCleanup);
      }
    }

    revalidatePath("/marketing");
    return json({ ok: true, post: serializePlannerPost(updated) });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "Não foi possível atualizar a postagem.";
    return json({ error: message }, 400);
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireSalonMarketingApi(request, "edit");
    if (!auth.ok) return json({ error: auth.error }, auth.status);

    const mod = await checkPlatformModule("marketingPlanner");
    if (!mod.ok) return json({ error: mod.error }, 403);

    const url = new URL(request.url);
    const id = url.searchParams.get("id")?.trim() || "";
    if (!id) return json({ error: "Informe o ID da postagem." }, 400);

    const existing = await prisma.salonMarketingPost.findFirst({
      where: { id, tenantId: auth.session.tenantId },
    });
    if (!existing) return json({ error: "Postagem não encontrada." }, 404);

    await prisma.salonMarketingPost.delete({ where: { id: existing.id } });

    const remainingRefs = await prisma.salonMarketingPost.count({
      where: { tenantId: auth.session.tenantId, imageUrl: existing.imageUrl },
    });
    if (remainingRefs === 0) {
      await deleteSalonMarketingArtwork(auth.session.tenantId, existing.imageUrl);
    }

    revalidatePath("/marketing");
    return json({ ok: true });
  } catch (cause) {
    console.error("delete planner post failed", cause);
    return json({ error: "Não foi possível excluir a postagem." }, 500);
  }
}
