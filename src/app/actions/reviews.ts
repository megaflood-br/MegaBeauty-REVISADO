"use server";

import { revalidatePath } from "next/cache";
import { ensureReviewsTables, prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { canAccess } from "@/lib/permissions";
import {
  normalizeSafeExternalUrl,
  parseReviewSettings,
  serializeReviewSettings,
  type ReviewSettings,
} from "@/lib/reviews";
import { createOrDispatchComandaReviewInvite } from "@/lib/review-dispatch";

export async function saveReviewSettings(input: Partial<ReviewSettings>) {
  await ensureReviewsTables();
  const { session, access } = await requireTenant();
  if (!canAccess(access, "reviews", "edit") && !access.isAdmin) {
    return { error: "Sem permissão para alterar a personalização de avaliações." };
  }

  const rawGoogleUrl = typeof input.googleReviewUrl === "string" ? input.googleReviewUrl.trim() : "";
  if (rawGoogleUrl && !normalizeSafeExternalUrl(rawGoogleUrl)) {
    return {
      error: "Informe um link válido do Google começando com https:// (ex.: https://g.page/r/...).",
    };
  }

  const serialized = serializeReviewSettings({
    ...input,
    googleReviewUrl: rawGoogleUrl ? normalizeSafeExternalUrl(rawGoogleUrl) : "",
  });

  await prisma.tenant.update({
    where: { id: session.tenantId },
    data: { reviewSettingsJson: serialized },
  });

  revalidatePath("/avaliacoes");
  return { ok: true as const, settings: parseReviewSettings(serialized) };
}

export async function resendComandaReviewInvite(comandaId: string) {
  await ensureReviewsTables();
  const { session, access } = await requireTenant();
  if (!canAccess(access, "reviews", "create") && !canAccess(access, "comandas", "edit") && !access.isAdmin) {
    return { error: "Sem permissão para enviar convites de avaliação." };
  }

  const cleanId = String(comandaId ?? "").trim();
  if (!cleanId) return { error: "Comanda inválida." };

  const result = await createOrDispatchComandaReviewInvite({
    tenantId: session.tenantId,
    comandaId: cleanId,
    forceSend: true,
  });

  if ("skipped" in result && result.skipped) {
    return { error: result.reason };
  }

  revalidatePath("/avaliacoes");
  revalidatePath(`/comandas/${cleanId}`);
  return result;
}

export async function updateReviewFollowUp(input: {
  reviewId: string;
  followUpStatus: "NONE" | "PENDING" | "RESOLVED";
  followUpNotes?: string;
}) {
  await ensureReviewsTables();
  const { session, access } = await requireTenant();
  if (!canAccess(access, "reviews", "edit") && !access.isAdmin) {
    return { error: "Sem permissão para atualizar o acompanhamento." };
  }

  const cleanId = String(input.reviewId ?? "").trim();
  if (!cleanId) return { error: "Avaliação inválida." };

  const existing = await prisma.professionalReview.findFirst({
    where: { id: cleanId, tenantId: session.tenantId },
    select: { id: true },
  });
  if (!existing) return { error: "Avaliação não encontrada." };

  const status =
    input.followUpStatus === "RESOLVED" || input.followUpStatus === "PENDING"
      ? input.followUpStatus
      : "NONE";
  const notes = String(input.followUpNotes ?? "").trim().slice(0, 600) || null;

  await prisma.professionalReview.update({
    where: { id: existing.id },
    data: {
      followUpStatus: status,
      followUpNotes: notes,
      followUpAt: status === "RESOLVED" ? new Date() : null,
    },
  });

  revalidatePath("/avaliacoes");
  return { ok: true as const };
}
