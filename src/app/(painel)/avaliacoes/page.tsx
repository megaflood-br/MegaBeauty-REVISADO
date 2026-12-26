import { ensureReviewsTables, prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { canAccess, canViewAllReviews, shouldHidePhones } from "@/lib/permissions";
import {
  calendarDate,
  formatShortDate,
  formatTime,
  parseDateParam,
  rangeOfCalendarDate,
  shiftCalendarDate,
} from "@/lib/dates";
import {
  buildReviewsDashboardAnalytics,
  extractComandaReviewProfessionals,
  parseInviteProfessionals,
  parseReviewSettings,
  previousDateRange,
} from "@/lib/reviews";
import { buildReviewPublicUrl } from "@/lib/review-dispatch";
import { resolvePlatformIntegrations } from "@/lib/integrations";
import { isSalonWhatsAppConnected } from "@/lib/whatsapp-send";
import { displayPhoneBR } from "@/lib/utils";
import { ReviewsModule } from "@/components/avaliacoes/reviews-module";
import type { ReviewsPageData } from "@/components/avaliacoes/types";

export const dynamic = "force-dynamic";

function formatDateTimePt(date: Date): string {
  return `${formatShortDate(date)}, ${formatTime(date)}h`;
}

export default async function AvaliacoesPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; tab?: string }>;
}) {
  await ensureReviewsTables();
  const [{ session, tenant, access }, query, server] = await Promise.all([
    requireTenant(),
    searchParams,
    resolvePlatformIntegrations(),
  ]);

  const todayIso = calendarDate();
  const defaultFrom = shiftCalendarDate(todayIso, -30);
  const rawFrom = query.from ? parseDateParam(query.from) : defaultFrom;
  const rawTo = query.to ? parseDateParam(query.to) : todayIso;
  const from = rawFrom <= rawTo ? rawFrom : rawTo;
  const to = rawFrom <= rawTo ? rawTo : rawFrom;

  const prev = previousDateRange(from, to);
  const currentRange = {
    start: rangeOfCalendarDate(from).start,
    end: rangeOfCalendarDate(to).end,
  };
  const previousRange = {
    start: rangeOfCalendarDate(prev.from).start,
    end: rangeOfCalendarDate(prev.to).end,
  };

  const viewAll = canViewAllReviews(access);
  const ownProfId = !viewAll ? access.professionalId : null;
  const profScope = ownProfId ? { professionalId: ownProfId } : {};

  const [professionals, currentReviews, previousReviews, currentInvites, previousInvites, uninvitedComandas] =
    await Promise.all([
      prisma.professional.findMany({
        where: {
          tenantId: session.tenantId,
          ...(ownProfId ? { id: ownProfId } : {}),
        },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          nickname: true,
          specialty: true,
          imageUrl: true,
          active: true,
        },
      }),
      prisma.professionalReview.findMany({
        where: {
          tenantId: session.tenantId,
          createdAt: { gte: currentRange.start, lt: currentRange.end },
          ...profScope,
        },
        orderBy: { createdAt: "desc" },
        include: {
          comanda: { select: { id: true, number: true } },
          client: { select: { id: true, name: true, phone: true, imageUrl: true } },
          professional: { select: { id: true, name: true, nickname: true } },
        },
      }),
      prisma.professionalReview.findMany({
        where: {
          tenantId: session.tenantId,
          createdAt: { gte: previousRange.start, lt: previousRange.end },
          ...profScope,
        },
        select: {
          id: true,
          professionalId: true,
          rating: true,
          googleOffered: true,
          googleClickedAt: true,
          followUpStatus: true,
        },
      }),
      prisma.reviewInvite.findMany({
        where: {
          tenantId: session.tenantId,
          createdAt: { gte: currentRange.start, lt: currentRange.end },
        },
        orderBy: { createdAt: "desc" },
        include: {
          comanda: { select: { id: true, number: true } },
          client: { select: { id: true, name: true, phone: true } },
        },
      }),
      prisma.reviewInvite.findMany({
        where: {
          tenantId: session.tenantId,
          createdAt: { gte: previousRange.start, lt: previousRange.end },
        },
        select: {
          id: true,
          status: true,
          googleOffered: true,
          googleClickedAt: true,
        },
      }),
      viewAll
        ? prisma.comanda.findMany({
            where: {
              tenantId: session.tenantId,
              status: "CLOSED",
              reviewInvite: null,
            },
            orderBy: { closedAt: "desc" },
            take: 8,
            include: {
              client: { select: { name: true } },
              professional: { select: { id: true, name: true, nickname: true, specialty: true, imageUrl: true } },
              items: {
                include: {
                  professional: { select: { id: true, name: true, nickname: true, specialty: true, imageUrl: true } },
                },
              },
            },
          })
        : Promise.resolve([]),
    ]);

  const analytics = buildReviewsDashboardAnalytics({
    professionals,
    currentReviews: currentReviews.map((r) => ({
      id: r.id,
      professionalId: r.professionalId,
      rating: r.rating,
      googleOffered: r.googleOffered,
      googleClickedAt: r.googleClickedAt?.toISOString() ?? null,
      followUpStatus: r.followUpStatus,
    })),
    previousReviews: previousReviews.map((r) => ({
      id: r.id,
      professionalId: r.professionalId,
      rating: r.rating,
      googleOffered: r.googleOffered,
      googleClickedAt: r.googleClickedAt?.toISOString() ?? null,
      followUpStatus: r.followUpStatus,
    })),
    currentInvites: currentInvites.map((i) => ({
      id: i.id,
      status: i.status,
      googleOffered: i.googleOffered,
      googleClickedAt: i.googleClickedAt?.toISOString() ?? null,
    })),
    previousInvites: previousInvites.map((i) => ({
      id: i.id,
      status: i.status,
      googleOffered: i.googleOffered,
      googleClickedAt: i.googleClickedAt?.toISOString() ?? null,
    })),
  });

  const hidePhones = shouldHidePhones(access);
  const settings = parseReviewSettings(tenant.reviewSettingsJson);

  const pageData: ReviewsPageData = {
    salonName: tenant.tradeName || tenant.name,
    salonLogoUrl: tenant.logoUrl,
    todayLabel: formatShortDate(new Date()),
    from,
    to,
    prevFrom: prev.from,
    prevTo: prev.to,
    canEdit: canAccess(access, "reviews", "edit") || access.isAdmin,
    canCreate: canAccess(access, "reviews", "create") || access.isAdmin,
    canViewAll: viewAll,
    hidePhones,
    whatsappConnected: isSalonWhatsAppConnected(tenant),
    settings,
    analytics,
    reviews: currentReviews.map((r) => ({
      id: r.id,
      createdAt: r.createdAt.toISOString(),
      dateLabel: formatDateTimePt(r.createdAt),
      comandaId: r.comandaId,
      comandaNumber: r.comanda.number,
      clientId: r.clientId,
      clientName: r.client.name,
      clientImageUrl: r.client.imageUrl,
      clientPhone: displayPhoneBR(r.client.phone, hidePhones),
      professionalId: r.professionalId,
      professionalName: r.professional.name,
      professionalShortName:
        r.professional.nickname || r.professional.name.trim().split(/\s+/)[0] || r.professional.name,
      rating: r.rating,
      comment: r.comment ?? "",
      serviceSummary: r.serviceSummary ?? "",
      googleOffered: r.googleOffered,
      googleClickedAt: r.googleClickedAt?.toISOString() ?? null,
      followUpStatus:
        r.followUpStatus === "RESOLVED"
          ? "RESOLVED"
          : r.followUpStatus === "PENDING"
            ? "PENDING"
            : "NONE",
      followUpNotes: r.followUpNotes ?? "",
    })),
    invites: currentInvites.map((inv) => {
      const profs = parseInviteProfessionals(inv.professionalsJson);
      return {
        id: inv.id,
        comandaId: inv.comandaId,
        comandaNumber: inv.comanda.number,
        clientId: inv.clientId,
        clientName: inv.client.name,
        clientPhone: displayPhoneBR(inv.client.phone, hidePhones),
        status: inv.status,
        token: inv.token,
        publicLink: buildReviewPublicUrl(server.publicAppUrl, inv.token),
        sentAt: inv.sentAt?.toISOString() ?? null,
        sentLabel: formatDateTimePt(inv.sentAt ?? inv.createdAt),
        submittedAt: inv.submittedAt?.toISOString() ?? null,
        googleOffered: inv.googleOffered,
        googleClickedAt: inv.googleClickedAt?.toISOString() ?? null,
        lastError: inv.lastError,
        professionalNames: profs.map((p) => p.nickname || p.name.split(/\s+/)[0]),
      };
    }),
    recentUninvitedComandas: uninvitedComandas
      .map((c) => {
        const profs = extractComandaReviewProfessionals({
          professional: c.professional,
          items: c.items,
        });
        return {
          id: c.id,
          number: c.number,
          clientName: c.client.name,
          closedLabel: formatDateTimePt(c.closedAt ?? c.occurredAt),
          professionalNames: profs.map((p) => p.nickname || p.name.split(/\s+/)[0]),
        };
      })
      .filter((c) => c.professionalNames.length > 0),
  };

  const initialTab =
    query.tab === "avaliacoes" || query.tab === "personalizacao" ? query.tab : "painel";

  return <ReviewsModule data={pageData} todayIso={todayIso} initialTab={initialTab} />;
}
