import { eachCalendarDate, shiftCalendarDate } from "@/lib/dates";

export type ReviewSettings = {
  autoSendOnClose: boolean;
  whatsappTemplate: string;
  title: string;
  welcomeMessage: string;
  footerMessage: string;
  positiveThankYouTitle: string;
  positiveThankYouMessage: string;
  negativeThankYouTitle: string;
  negativeThankYouMessage: string;
  googleEnabled: boolean;
  googleReviewUrl: string;
  googleMinRating: 4 | 5;
  googleTitle: string;
  googleDescription: string;
  googleButtonLabel: string;
  copyCommentForGoogle: boolean;
  requireCommentOnLowRating: boolean;
};

export const DEFAULT_REVIEW_SETTINGS: ReviewSettings = {
  autoSendOnClose: true,
  whatsappTemplate:
    "Oi {{nome}}! Obrigado(a) pela visita ao {{salao}}. Como foi seu atendimento{{profissional}}? Avalie em menos de 1 minuto: {{link}}",
  title: "Nós adoraríamos seu feedback!",
  welcomeMessage:
    "Ficamos felizes em ter nos escolhido. Por favor, avalie o atendimento de nossos profissionais abaixo, só leva um minuto e será de grande ajuda!",
  footerMessage:
    "A sua opinião irá nos ajudar a sempre entregar os melhores serviços. Agradecemos sua participação! :)",
  positiveThankYouTitle: "Muito obrigado pela sua avaliação!",
  positiveThankYouMessage:
    "Ficamos muito felizes em saber que você teve uma ótima experiência com nossa equipe.",
  negativeThankYouTitle: "Obrigado pelo seu feedback sincero",
  negativeThankYouMessage:
    "Sentimos muito que sua experiência não tenha sido perfeita. Sua mensagem foi encaminhada diretamente para nossa gestão para melhorarmos cada detalhe.",
  googleEnabled: true,
  googleReviewUrl: "",
  googleMinRating: 4,
  googleTitle: "Que tal compartilhar sua experiência no Google?",
  googleDescription:
    "Sua avaliação positiva ajuda outras pessoas a conhecerem nosso trabalho. Leva apenas alguns segundos!",
  googleButtonLabel: "Avaliar no Google",
  copyCommentForGoogle: true,
  requireCommentOnLowRating: false,
};

export type ReviewInviteProfessional = {
  professionalId: string;
  name: string;
  nickname: string | null;
  specialty: string | null;
  imageUrl: string | null;
  services: string[];
};

export const REVIEW_RATING_LABELS: Record<number, string> = {
  1: "Muito ruim",
  2: "Regular",
  3: "Bom",
  4: "Muito bom",
  5: "Excelente",
};

export function ratingLabel(rating: number): string {
  const rounded = Math.max(1, Math.min(5, Math.round(rating)));
  return REVIEW_RATING_LABELS[rounded] ?? "Selecione uma nota";
}

export function normalizeSafeExternalUrl(raw: string | null | undefined): string {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  try {
    const withProtocol = /^https?:\/\//i.test(value) ? value : `https://${value}`;
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
    if (!parsed.hostname || !parsed.hostname.includes(".")) return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

export function sanitizeReviewToken(raw: string | null | undefined): string {
  const token = String(raw ?? "").trim();
  if (!/^[A-Za-z0-9_-]{12,96}$/.test(token)) return "";
  return token;
}

function clampString(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

export function parseReviewSettings(raw: string | null | undefined): ReviewSettings {
  if (!raw || typeof raw !== "string") return { ...DEFAULT_REVIEW_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<Record<keyof ReviewSettings, unknown>>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ...DEFAULT_REVIEW_SETTINGS };
    }
    const minRatingRaw = Number(parsed.googleMinRating);
    const googleMinRating: 4 | 5 = minRatingRaw === 5 ? 5 : 4;
    return {
      autoSendOnClose:
        typeof parsed.autoSendOnClose === "boolean"
          ? parsed.autoSendOnClose
          : DEFAULT_REVIEW_SETTINGS.autoSendOnClose,
      whatsappTemplate: clampString(
        parsed.whatsappTemplate,
        DEFAULT_REVIEW_SETTINGS.whatsappTemplate,
        600,
      ),
      title: clampString(parsed.title, DEFAULT_REVIEW_SETTINGS.title, 120),
      welcomeMessage: clampString(
        parsed.welcomeMessage,
        DEFAULT_REVIEW_SETTINGS.welcomeMessage,
        400,
      ),
      footerMessage: clampString(
        parsed.footerMessage,
        DEFAULT_REVIEW_SETTINGS.footerMessage,
        280,
      ),
      positiveThankYouTitle: clampString(
        parsed.positiveThankYouTitle,
        DEFAULT_REVIEW_SETTINGS.positiveThankYouTitle,
        120,
      ),
      positiveThankYouMessage: clampString(
        parsed.positiveThankYouMessage,
        DEFAULT_REVIEW_SETTINGS.positiveThankYouMessage,
        400,
      ),
      negativeThankYouTitle: clampString(
        parsed.negativeThankYouTitle,
        DEFAULT_REVIEW_SETTINGS.negativeThankYouTitle,
        120,
      ),
      negativeThankYouMessage: clampString(
        parsed.negativeThankYouMessage,
        DEFAULT_REVIEW_SETTINGS.negativeThankYouMessage,
        400,
      ),
      googleEnabled:
        typeof parsed.googleEnabled === "boolean"
          ? parsed.googleEnabled
          : DEFAULT_REVIEW_SETTINGS.googleEnabled,
      googleReviewUrl: normalizeSafeExternalUrl(
        typeof parsed.googleReviewUrl === "string" ? parsed.googleReviewUrl : "",
      ),
      googleMinRating,
      googleTitle: clampString(parsed.googleTitle, DEFAULT_REVIEW_SETTINGS.googleTitle, 120),
      googleDescription: clampString(
        parsed.googleDescription,
        DEFAULT_REVIEW_SETTINGS.googleDescription,
        280,
      ),
      googleButtonLabel: clampString(
        parsed.googleButtonLabel,
        DEFAULT_REVIEW_SETTINGS.googleButtonLabel,
        60,
      ),
      copyCommentForGoogle:
        typeof parsed.copyCommentForGoogle === "boolean"
          ? parsed.copyCommentForGoogle
          : DEFAULT_REVIEW_SETTINGS.copyCommentForGoogle,
      requireCommentOnLowRating:
        typeof parsed.requireCommentOnLowRating === "boolean"
          ? parsed.requireCommentOnLowRating
          : DEFAULT_REVIEW_SETTINGS.requireCommentOnLowRating,
    };
  } catch {
    return { ...DEFAULT_REVIEW_SETTINGS };
  }
}

export function serializeReviewSettings(input: Partial<ReviewSettings>): string {
  const merged = parseReviewSettings(JSON.stringify({ ...DEFAULT_REVIEW_SETTINGS, ...input }));
  return JSON.stringify(merged);
}

/**
 * Smart Google Review Gate:
 * Offers the Google Review CTA strictly when:
 * 1. Google integration is enabled AND has a valid http(s) URL,
 * 2. At least one rating was submitted, and
 * 3. EVERY professional rated in the visit meets or exceeds `googleMinRating` (4 or 5).
 * This ensures an unhappy experience with any professional on a multi-service comanda
 * is routed privately to management rather than prompted to post publicly.
 */
export function shouldOfferGoogleReview(
  ratings: number[],
  settings: Pick<ReviewSettings, "googleEnabled" | "googleReviewUrl" | "googleMinRating">,
): boolean {
  if (!settings.googleEnabled) return false;
  if (!normalizeSafeExternalUrl(settings.googleReviewUrl)) return false;
  if (!ratings.length) return false;
  return ratings.every((score) => Number.isFinite(score) && score >= settings.googleMinRating);
}

export function renderReviewWhatsAppMessage(
  template: string,
  vars: {
    nome: string;
    salao: string;
    profissional?: string;
    servico?: string;
    link: string;
  },
): string {
  const firstName = vars.nome.trim().split(/\s+/)[0] || vars.nome.trim();
  const base = template.trim() || DEFAULT_REVIEW_SETTINGS.whatsappTemplate;
  const rendered = base
    .replace(/\{\{\s*nome\s*\}\}/gi, firstName)
    .replace(/\{\{\s*salao\s*\}\}/gi, vars.salao.trim())
    .replace(/\{\{\s*profissional\s*\}\}/gi, () => {
      const p = String(vars.profissional ?? "").trim();
      return p ? ` com ${p}` : "";
    })
    .replace(/\{\{\s*servico\s*\}\}/gi, String(vars.servico ?? "").trim())
    .replace(/\{\{\s*link\s*\}\}/gi, vars.link.trim())
    .replace(/\s{2,}/g, " ")
    .trim();
  if (vars.link.trim() && !rendered.includes(vars.link.trim())) {
    return `${rendered}\n\n${vars.link.trim()}`;
  }
  return rendered;
}

export function parseInviteProfessionals(raw: string | null | undefined): ReviewInviteProfessional[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const out: ReviewInviteProfessional[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const professionalId = typeof rec.professionalId === "string" ? rec.professionalId.trim() : "";
      const name = typeof rec.name === "string" ? rec.name.trim() : "";
      if (!professionalId || !name) continue;
      out.push({
        professionalId,
        name,
        nickname: typeof rec.nickname === "string" && rec.nickname.trim() ? rec.nickname.trim() : null,
        specialty: typeof rec.specialty === "string" && rec.specialty.trim() ? rec.specialty.trim() : null,
        imageUrl: typeof rec.imageUrl === "string" && rec.imageUrl.trim() ? rec.imageUrl.trim() : null,
        services: Array.isArray(rec.services)
          ? rec.services.filter((s): s is string => typeof s === "string" && s.trim().length > 0)
          : [],
      });
    }
    return out;
  } catch {
    return [];
  }
}

export function extractComandaReviewProfessionals(input: {
  professional?: {
    id: string;
    name: string;
    nickname?: string | null;
    specialty?: string | null;
    imageUrl?: string | null;
  } | null;
  items: {
    type: string;
    description: string;
    professional?: {
      id: string;
      name: string;
      nickname?: string | null;
      specialty?: string | null;
      imageUrl?: string | null;
    } | null;
  }[];
}): ReviewInviteProfessional[] {
  const byId = new Map<string, ReviewInviteProfessional>();

  const register = (
    prof: {
      id: string;
      name: string;
      nickname?: string | null;
      specialty?: string | null;
      imageUrl?: string | null;
    },
    serviceName?: string,
  ) => {
    const existing = byId.get(prof.id);
    if (existing) {
      if (serviceName && !existing.services.includes(serviceName)) {
        existing.services.push(serviceName);
      }
      return;
    }
    byId.set(prof.id, {
      professionalId: prof.id,
      name: prof.name,
      nickname: prof.nickname ?? null,
      specialty: prof.specialty ?? null,
      imageUrl: prof.imageUrl ?? null,
      services: serviceName ? [serviceName] : [],
    });
  };

  // Prioritize service items first
  for (const item of input.items) {
    if (item.type !== "SERVICE") continue;
    const prof = item.professional ?? input.professional;
    if (prof) register(prof, item.description);
  }

  // Fallback to product items if no service items had a professional
  if (byId.size === 0) {
    for (const item of input.items) {
      const prof = item.professional ?? input.professional;
      if (prof) register(prof, item.description);
    }
  }

  // Final fallback to header professional
  if (byId.size === 0 && input.professional) {
    register(input.professional);
  }

  return [...byId.values()];
}

export function previousDateRange(from: string, to: string): { from: string; to: string } {
  const start = from <= to ? from : to;
  const end = from <= to ? to : from;
  const dayCount = Math.max(1, eachCalendarDate(start, end).length);
  const prevEnd = shiftCalendarDate(start, -1);
  const prevStart = shiftCalendarDate(prevEnd, -(dayCount - 1));
  return { from: prevStart, to: prevEnd };
}

export function pctDelta(current: number, previous: number): number | null {
  if (previous <= 0) {
    return current > 0 ? 100 : null;
  }
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

export type DashboardReviewRow = {
  id: string;
  professionalId: string;
  rating: number;
  googleOffered: boolean;
  googleClickedAt: string | null;
  followUpStatus: string;
};

export type DashboardInviteRow = {
  id: string;
  status: string;
  googleOffered: boolean;
  googleClickedAt: string | null;
};

export type DashboardProfessionalInput = {
  id: string;
  name: string;
  nickname: string | null;
  specialty: string | null;
  imageUrl: string | null;
  active: boolean;
};

export type ProfessionalReviewStat = {
  id: string;
  name: string;
  shortName: string;
  specialty: string | null;
  imageUrl: string | null;
  currentAvg: number;
  previousAvg: number;
  currentCount: number;
  previousCount: number;
  lowRatingCount: number;
};

export type ReviewsDashboardAnalytics = {
  currentAvg: number;
  previousAvg: number;
  avgDeltaPct: number | null;
  totalReviews: number;
  previousTotalReviews: number;
  totalDeltaPct: number | null;
  responseRatePct: number;
  previousResponseRatePct: number;
  responseRateDeltaPct: number | null;
  invitesSentCount: number;
  invitesSubmittedCount: number;
  googleOfferedCount: number;
  googleClickedCount: number;
  googleConversionPct: number;
  pendingFollowUpCount: number;
  distribution: { stars: number; count: number; pct: number }[];
  professionals: ProfessionalReviewStat[];
};

function shortDisplayName(name: string, nickname?: string | null): string {
  if (nickname && nickname.trim()) return nickname.trim();
  const first = name.trim().split(/\s+/)[0];
  return first || name;
}

export function buildReviewsDashboardAnalytics(input: {
  professionals: DashboardProfessionalInput[];
  currentReviews: DashboardReviewRow[];
  previousReviews: DashboardReviewRow[];
  currentInvites: DashboardInviteRow[];
  previousInvites: DashboardInviteRow[];
  selectedProfessionalId?: string | null;
}): ReviewsDashboardAnalytics {
  const filterProfId = input.selectedProfessionalId || null;

  const filteredCurrent = filterProfId
    ? input.currentReviews.filter((r) => r.professionalId === filterProfId)
    : input.currentReviews;
  const filteredPrevious = filterProfId
    ? input.previousReviews.filter((r) => r.professionalId === filterProfId)
    : input.previousReviews;

  const totalReviews = filteredCurrent.length;
  const previousTotalReviews = filteredPrevious.length;
  const currentAvg =
    totalReviews > 0
      ? Number((filteredCurrent.reduce((sum, r) => sum + r.rating, 0) / totalReviews).toFixed(2))
      : 0;
  const previousAvg =
    previousTotalReviews > 0
      ? Number(
          (filteredPrevious.reduce((sum, r) => sum + r.rating, 0) / previousTotalReviews).toFixed(2),
        )
      : 0;

  const invitesSentCount = input.currentInvites.length;
  const invitesSubmittedCount = input.currentInvites.filter((i) => i.status === "SUBMITTED").length;
  const responseRatePct =
    invitesSentCount > 0 ? Number(((invitesSubmittedCount / invitesSentCount) * 100).toFixed(1)) : 0;

  const prevInvitesSent = input.previousInvites.length;
  const prevInvitesSubmitted = input.previousInvites.filter((i) => i.status === "SUBMITTED").length;
  const previousResponseRatePct =
    prevInvitesSent > 0 ? Number(((prevInvitesSubmitted / prevInvitesSent) * 100).toFixed(1)) : 0;

  const googleOfferedCount = filterProfId
    ? filteredCurrent.filter((r) => r.googleOffered).length
    : input.currentInvites.filter((i) => i.googleOffered).length;
  const googleClickedCount = filterProfId
    ? filteredCurrent.filter((r) => Boolean(r.googleClickedAt)).length
    : input.currentInvites.filter((i) => Boolean(i.googleClickedAt)).length;
  const googleConversionPct =
    googleOfferedCount > 0
      ? Number(((googleClickedCount / googleOfferedCount) * 100).toFixed(1))
      : 0;

  const pendingFollowUpCount = filteredCurrent.filter(
    (r) => r.rating <= 3 && r.followUpStatus !== "RESOLVED",
  ).length;

  const distribution = [5, 4, 3, 2, 1].map((stars) => {
    const count = filteredCurrent.filter((r) => r.rating === stars).length;
    const pct = totalReviews > 0 ? Number(((count / totalReviews) * 100).toFixed(1)) : 0;
    return { stars, count, pct };
  });

  const curByProf = new Map<string, { sum: number; count: number; low: number }>();
  for (const r of input.currentReviews) {
    const cur = curByProf.get(r.professionalId) ?? { sum: 0, count: 0, low: 0 };
    cur.sum += r.rating;
    cur.count += 1;
    if (r.rating <= 3) cur.low += 1;
    curByProf.set(r.professionalId, cur);
  }

  const prevByProf = new Map<string, { sum: number; count: number }>();
  for (const r of input.previousReviews) {
    const prev = prevByProf.get(r.professionalId) ?? { sum: 0, count: 0 };
    prev.sum += r.rating;
    prev.count += 1;
    prevByProf.set(r.professionalId, prev);
  }

  const professionals: ProfessionalReviewStat[] = input.professionals
    .filter((p) => p.active || curByProf.has(p.id) || prevByProf.has(p.id))
    .map((p) => {
      const cur = curByProf.get(p.id);
      const prev = prevByProf.get(p.id);
      return {
        id: p.id,
        name: p.name,
        shortName: shortDisplayName(p.name, p.nickname),
        specialty: p.specialty,
        imageUrl: p.imageUrl,
        currentAvg: cur && cur.count > 0 ? Number((cur.sum / cur.count).toFixed(1)) : 0,
        previousAvg: prev && prev.count > 0 ? Number((prev.sum / prev.count).toFixed(1)) : 0,
        currentCount: cur?.count ?? 0,
        previousCount: prev?.count ?? 0,
        lowRatingCount: cur?.low ?? 0,
      };
    });

  return {
    currentAvg,
    previousAvg,
    avgDeltaPct: pctDelta(currentAvg, previousAvg),
    totalReviews,
    previousTotalReviews,
    totalDeltaPct: pctDelta(totalReviews, previousTotalReviews),
    responseRatePct,
    previousResponseRatePct,
    responseRateDeltaPct:
      prevInvitesSent > 0
        ? Number((responseRatePct - previousResponseRatePct).toFixed(1))
        : invitesSentCount > 0 && invitesSubmittedCount > 0
          ? responseRatePct
          : null,
    invitesSentCount,
    invitesSubmittedCount,
    googleOfferedCount,
    googleClickedCount,
    googleConversionPct,
    pendingFollowUpCount,
    distribution,
    professionals,
  };
}
