import { NextResponse } from "next/server";
import { ensureReviewsTables, unscopedPrisma } from "@/lib/db";
import {
  normalizeSafeExternalUrl,
  parseInviteProfessionals,
  parseReviewSettings,
  sanitizeReviewToken,
  shouldOfferGoogleReview,
} from "@/lib/reviews";

export const dynamic = "force-dynamic";

type SubmittedItemInput = {
  professionalId?: unknown;
  rating?: unknown;
  comment?: unknown;
};

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  await ensureReviewsTables();
  const token = sanitizeReviewToken((await context.params).token);
  if (!token) {
    return NextResponse.json({ error: "Link de avaliação inválido." }, { status: 400 });
  }

  let body: { items?: SubmittedItemInput[] } | null = null;
  try {
    body = (await request.json()) as { items?: SubmittedItemInput[] };
  } catch {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  const rawItems = Array.isArray(body?.items) ? body.items : [];
  if (rawItems.length === 0) {
    return NextResponse.json({ error: "Selecione pelo menos uma nota antes de enviar." }, { status: 400 });
  }

  const invite = await unscopedPrisma.reviewInvite.findUnique({
    where: { token },
    include: {
      tenant: {
        select: {
          id: true,
          name: true,
          tradeName: true,
          reviewSettingsJson: true,
        },
      },
      reviews: {
        select: { id: true, professionalId: true, rating: true, comment: true },
      },
    },
  });

  if (!invite) {
    return NextResponse.json({ error: "Convite de avaliação não encontrado." }, { status: 404 });
  }

  const settings = parseReviewSettings(invite.tenant.reviewSettingsJson);

  if (invite.status === "SUBMITTED" || invite.reviews.length > 0) {
    const safeGoogleUrl = invite.googleOffered ? normalizeSafeExternalUrl(settings.googleReviewUrl) : "";
    return NextResponse.json({
      ok: true,
      alreadySubmitted: true,
      googleOffered: invite.googleOffered && Boolean(safeGoogleUrl),
      googleReviewUrl: invite.googleOffered ? safeGoogleUrl : null,
      positive: invite.reviews.every((r) => r.rating >= settings.googleMinRating),
    });
  }

  const allowedProfessionals = parseInviteProfessionals(invite.professionalsJson);
  const allowedById = new Map(allowedProfessionals.map((p) => [p.professionalId, p]));

  const normalizedItems: {
    professionalId: string;
    rating: number;
    comment: string | null;
    serviceSummary: string | null;
  }[] = [];
  const seen = new Set<string>();

  for (const raw of rawItems) {
    const professionalId = typeof raw?.professionalId === "string" ? raw.professionalId.trim() : "";
    const prof = allowedById.get(professionalId);
    if (!prof || seen.has(professionalId)) continue;

    const ratingNum = Number(raw?.rating);
    if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      return NextResponse.json(
        { error: `Selecione uma nota de 1 a 5 estrelas para ${prof.name}.` },
        { status: 400 },
      );
    }

    const commentStr = typeof raw?.comment === "string" ? raw.comment.trim().slice(0, 1000) : "";
    if (settings.requireCommentOnLowRating && ratingNum <= 3 && commentStr.length < 3) {
      return NextResponse.json(
        { error: `Conte brevemente como podemos melhorar no atendimento de ${prof.name}.` },
        { status: 400 },
      );
    }

    seen.add(professionalId);
    normalizedItems.push({
      professionalId,
      rating: ratingNum,
      comment: commentStr || null,
      serviceSummary: prof.services.length > 0 ? prof.services.join(", ").slice(0, 240) : null,
    });
  }

  if (normalizedItems.length === 0) {
    return NextResponse.json({ error: "Nenhum profissional válido foi avaliado." }, { status: 400 });
  }

  if (allowedProfessionals.length > 0 && normalizedItems.length < allowedProfessionals.length) {
    return NextResponse.json(
      { error: "Avalie todos os profissionais do seu atendimento para concluir." },
      { status: 400 },
    );
  }

  const ratings = normalizedItems.map((i) => i.rating);
  const offerGoogle = shouldOfferGoogleReview(ratings, settings);
  const safeGoogleUrl = offerGoogle ? normalizeSafeExternalUrl(settings.googleReviewUrl) : "";
  const isPositive = ratings.every((r) => r >= settings.googleMinRating);
  const now = new Date();

  await unscopedPrisma.$transaction(async (tx) => {
    const claimed = await tx.reviewInvite.updateMany({
      where: { id: invite.id, status: { not: "SUBMITTED" } },
      data: {
        status: "SUBMITTED",
        submittedAt: now,
        openedAt: invite.openedAt ?? now,
        googleOffered: offerGoogle,
      },
    });
    if (claimed.count === 0) return;

    for (const item of normalizedItems) {
      await tx.professionalReview.create({
        data: {
          tenantId: invite.tenantId,
          inviteId: invite.id,
          comandaId: invite.comandaId,
          clientId: invite.clientId,
          professionalId: item.professionalId,
          rating: item.rating,
          comment: item.comment,
          serviceSummary: item.serviceSummary,
          googleOffered: offerGoogle,
          followUpStatus: item.rating <= 3 ? "PENDING" : "NONE",
        },
      });
    }
  });

  const bestComment = normalizedItems.find((i) => i.comment)?.comment ?? "";

  return NextResponse.json({
    ok: true,
    positive: isPositive,
    googleOffered: offerGoogle && Boolean(safeGoogleUrl),
    googleReviewUrl: offerGoogle ? safeGoogleUrl : null,
    bestComment,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  await ensureReviewsTables();
  const token = sanitizeReviewToken((await context.params).token);
  if (!token) {
    return NextResponse.json({ error: "Link inválido." }, { status: 400 });
  }

  let body: { action?: unknown } | null = null;
  try {
    body = (await request.json()) as { action?: unknown };
  } catch {
    body = null;
  }

  if (body?.action !== "google_click") {
    return NextResponse.json({ error: "Ação não suportada." }, { status: 400 });
  }

  const invite = await unscopedPrisma.reviewInvite.findUnique({
    where: { token },
    select: { id: true, googleOffered: true, googleClickedAt: true },
  });

  if (!invite || !invite.googleOffered) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }

  const now = new Date();
  await unscopedPrisma.$transaction([
    unscopedPrisma.reviewInvite.update({
      where: { id: invite.id },
      data: { googleClickedAt: invite.googleClickedAt ?? now },
    }),
    unscopedPrisma.professionalReview.updateMany({
      where: { inviteId: invite.id, googleClickedAt: null },
      data: { googleClickedAt: now },
    }),
  ]);

  return NextResponse.json({ ok: true });
}
