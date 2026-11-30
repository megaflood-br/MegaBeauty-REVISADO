import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { resolvePlatformIntegrations } from "@/lib/integrations";
import {
  requireSalonMarketingApi,
  resolvePublicOriginForRequest,
} from "@/lib/instagram-server";
import { checkPlatformModule } from "@/lib/platform-modules-server";
import { publishSingleMarketingPost } from "@/lib/run-due-marketing-posts";

export const runtime = "nodejs";
export const maxDuration = 60;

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

    const plannerMod = await checkPlatformModule("marketingPlanner");
    if (!plannerMod.ok) return json({ error: plannerMod.error }, 403);

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return json({ error: "Corpo da requisição inválido." }, 400);
    }

    const body = (rawBody ?? {}) as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) return json({ error: "Informe o ID da postagem." }, 400);

    const integrations = await resolvePlatformIntegrations();
    const origin = resolvePublicOriginForRequest(request, integrations.publicAppUrl);

    const result = await publishSingleMarketingPost({
      postId: id,
      tenantId: auth.session.tenantId,
      originOverride: origin,
    });

    revalidatePath("/marketing");

    if (!result.ok) {
      return json(
        { ok: false, error: result.error, post: result.post },
        result.statusCode ?? 422,
      );
    }

    return json({ ok: true, post: result.post });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "Erro ao publicar postagem.";
    return json({ error: message }, 500);
  }
}
