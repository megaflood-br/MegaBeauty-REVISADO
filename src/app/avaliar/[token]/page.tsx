import { notFound } from "next/navigation";
import { ensureReviewsTables, unscopedPrisma } from "@/lib/db";
import { formatShortDate } from "@/lib/dates";
import {
  normalizeSafeExternalUrl,
  parseInviteProfessionals,
  parseReviewSettings,
  sanitizeReviewToken,
} from "@/lib/reviews";
import { PublicReviewForm } from "@/components/avaliacoes/public-review-form";

export const dynamic = "force-dynamic";

export default async function PublicReviewPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await ensureReviewsTables();
  const token = sanitizeReviewToken((await params).token);
  if (!token) notFound();

  const invite = await unscopedPrisma.reviewInvite.findUnique({
    where: { token },
    include: {
      tenant: {
        select: {
          name: true,
          tradeName: true,
          logoUrl: true,
          reviewSettingsJson: true,
        },
      },
      client: { select: { name: true } },
      comanda: { select: { occurredAt: true, closedAt: true } },
      reviews: { select: { rating: true, comment: true } },
    },
  });

  if (!invite) notFound();

  if (!invite.openedAt && invite.status !== "SUBMITTED") {
    void unscopedPrisma.reviewInvite
      .update({ where: { id: invite.id }, data: { openedAt: new Date() } })
      .catch(() => null);
  }

  const settings = parseReviewSettings(invite.tenant.reviewSettingsJson);
  const professionals = parseInviteProfessionals(invite.professionalsJson);
  const salonName = invite.tenant.tradeName || invite.tenant.name;
  const clientFirstName = invite.client.name.trim().split(/\s+/)[0] || invite.client.name;
  const serviceDateLabel = formatShortDate(invite.comanda.closedAt ?? invite.comanda.occurredAt);
  const alreadySubmitted = invite.status === "SUBMITTED" || invite.reviews.length > 0;
  const isPositive =
    alreadySubmitted &&
    invite.reviews.length > 0 &&
    invite.reviews.every((r) => r.rating >= settings.googleMinRating);
  const safeGoogleUrl =
    alreadySubmitted && invite.googleOffered
      ? normalizeSafeExternalUrl(settings.googleReviewUrl) || null
      : null;
  const firstComment = invite.reviews.find((r) => r.comment)?.comment ?? "";

  return (
    <PublicReviewForm
      token={token}
      salonName={salonName}
      salonLogoUrl={invite.tenant.logoUrl}
      clientFirstName={clientFirstName}
      serviceDateLabel={serviceDateLabel}
      professionals={professionals}
      copy={{
        title: settings.title,
        welcomeMessage: settings.welcomeMessage,
        footerMessage: settings.footerMessage,
        positiveThankYouTitle: settings.positiveThankYouTitle,
        positiveThankYouMessage: settings.positiveThankYouMessage,
        negativeThankYouTitle: settings.negativeThankYouTitle,
        negativeThankYouMessage: settings.negativeThankYouMessage,
        googleTitle: settings.googleTitle,
        googleDescription: settings.googleDescription,
        googleButtonLabel: settings.googleButtonLabel,
        copyCommentForGoogle: settings.copyCommentForGoogle,
        requireCommentOnLowRating: settings.requireCommentOnLowRating,
      }}
      initialSubmitted={alreadySubmitted}
      initialPositive={isPositive}
      initialGoogleUrl={safeGoogleUrl}
      initialComment={firstComment}
    />
  );
}
