import { normalizeWhatsAppPhone, whatsappPhoneCandidates } from "@/lib/whatsapp-campaigns";

export const MARKETING_TABS = [
  { id: "listas", label: "Listas", description: "Segmente quem já fez um serviço ou interagiu recentemente, enfileire com intervalo humano e acompanhe no Kanban." },
  { id: "campanhas", label: "Campanhas", description: "Mensagens automáticas de agendamento, confirmação, remarcação, cancelamento, lembrete, retorno e cobrança." },
  { id: "estudio", label: "Estúdio IA & Instagram", description: "Gere artes promocionais prontas com IA usando seus serviços, valores e datas, e publique direto no Feed ou Stories." },
  { id: "planner", label: "Planner de Postagens", description: "Organize seu calendário editorial do mês, agende artes do Estúdio IA ou mídias próprias e publique automaticamente no Instagram." },
] as const;

export type MarketingTab = (typeof MARKETING_TABS)[number]["id"];

export function isMarketingTab(value: string | undefined): value is MarketingTab {
  return MARKETING_TABS.some((tab) => tab.id === value);
}

export function parseMarketingTab(value?: string | null): MarketingTab {
  return value && isMarketingTab(value) ? value : "listas";
}

export function atendimentoPath(id?: string | null) {
  return id ? `/atendimento?c=${encodeURIComponent(id)}` : "/atendimento";
}

export function marketingPath(tab: MarketingTab = "listas", id?: string | null) {
  const params = new URLSearchParams();
  if (tab !== "listas") params.set("tab", tab);
  if (id) params.set("c", id);
  const query = params.toString();
  return query ? `/marketing?${query}` : "/marketing";
}

export const MARKETING_BATCH = 50;
export const MARKETING_CAP = 400;
export const MARKETING_SEND_MAX = 20;
export const MARKETING_SEND_GAP_MS = 2000;
export const MARKETING_DEFAULT_INACTIVE_DAYS = 30;
export const MARKETING_DEFAULT_RECENT_DAYS = 60;

export const MARKETING_AUDIENCES = ["RECENT", "SERVICE", "TAG", "INACTIVE", "ALL"] as const;
export type MarketingAudience = (typeof MARKETING_AUDIENCES)[number];

export const MARKETING_CAMPAIGN_STATUSES = ["DRAFT", "SENDING", "SENT"] as const;
export type MarketingCampaignStatus = (typeof MARKETING_CAMPAIGN_STATUSES)[number];

export const MARKETING_RECIPIENT_STATUSES = [
  "PENDING",
  "QUEUED",
  "SENT",
  "FAILED",
  "REPLIED",
  "RESOLVED",
  "OPTED_OUT",
] as const;
export type MarketingRecipientStatus = (typeof MARKETING_RECIPIENT_STATUSES)[number];

export const MARKETING_AUDIENCE_LABEL: Record<MarketingAudience, string> = {
  RECENT: "Interagiu recentemente (30–90 dias)",
  SERVICE: "Já fez o serviço",
  TAG: "Hashtag",
  INACTIVE: "Sem visita",
  ALL: "Todos com WhatsApp",
};

export type MarketingClient = {
  id: string;
  name: string;
  phone: string;
  tags?: string | null;
  active?: boolean;
  notifications?: boolean;
  marketingOptOutAt?: Date | string | null;
  lastVisitAt?: Date | null;
  lastInteractionAt?: Date | null;
  serviceIds?: string[];
};

export function parseRecipientIds(value: string | string[] | null | undefined) {
  const raw = Array.isArray(value) ? value.join(",") : String(value ?? "");
  return [...new Set(raw.split(/[\s,;]+/).map((item) => item.trim()).filter(Boolean))];
}

export function parseMarketingAudience(value: string | null | undefined): MarketingAudience {
  const raw = String(value ?? "").trim().toUpperCase();
  return MARKETING_AUDIENCES.includes(raw as MarketingAudience) ? (raw as MarketingAudience) : "ALL";
}

export function parseInactiveDays(value: unknown, fallback = MARKETING_DEFAULT_INACTIVE_DAYS) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(365, Math.max(7, Math.round(n)));
}

export function parseRecentDays(value: unknown, fallback = MARKETING_DEFAULT_RECENT_DAYS) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(180, Math.max(7, Math.round(n)));
}

export function parseClientTags(tags: string | null | undefined) {
  return String(tags ?? "")
    .split(/[,;#]+/)
    .map((tag) => tag.replace(/^#/, "").trim())
    .filter(Boolean);
}

export function clientHasTag(tags: string | null | undefined, tag: string) {
  const needle = tag.replace(/^#/, "").trim().toLowerCase();
  if (!needle) return false;
  return parseClientTags(tags).some((item) => item.toLowerCase() === needle);
}

export function isEligibleMarketingClient(client: {
  phone: string | null | undefined;
  active?: boolean | null;
  notifications?: boolean | null;
  marketingOptOutAt?: Date | string | null;
}) {
  if (client.active === false) return false;
  if (client.notifications === false) return false;
  if (client.marketingOptOutAt) return false;
  return normalizeWhatsAppPhone(client.phone ?? "").length >= 10;
}

export function isInactiveSince(lastVisitAt: Date | null | undefined, days: number, now = new Date()) {
  if (!lastVisitAt) return true;
  return now.getTime() - lastVisitAt.getTime() >= days * 24 * 60 * 60 * 1000;
}

export function isRecentSince(lastInteractionAt: Date | null | undefined, days: number, now = new Date()) {
  if (!lastInteractionAt) return false;
  return now.getTime() - lastInteractionAt.getTime() <= days * 24 * 60 * 60 * 1000;
}

export function renderMarketingBody(template: string, vars: { nome?: string; salao?: string }) {
  return template
    .replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) => {
      if (key === "nome") return String(vars.nome ?? "").trim();
      if (key === "salao") return String(vars.salao ?? "").trim();
      return "";
    })
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function marketingPhoneKeys(value: string | null | undefined) {
  return whatsappPhoneCandidates(value ?? "");
}

export function phonesMatch(left: string | null | undefined, right: string | null | undefined) {
  const keys = new Set(marketingPhoneKeys(left));
  return marketingPhoneKeys(right).some((phone) => keys.has(phone));
}

export function isMarketingReply(sentAt: Date | null | undefined, inboundAt: Date) {
  if (!sentAt) return false;
  return inboundAt.getTime() >= sentAt.getTime();
}

export function marketingLane(status: string): "pending" | "sent" | "replied" | "resolved" {
  if (status === "RESOLVED" || status === "OPTED_OUT") return "resolved";
  if (status === "REPLIED") return "replied";
  if (status === "PENDING" || status === "QUEUED") return "pending";
  return "sent";
}

export function summarizeMarketing(rows: { status: string }[]) {
  const counts = {
    pending: 0,
    queued: 0,
    sent: 0,
    failed: 0,
    replied: 0,
    resolved: 0,
    optedOut: 0,
    waiting: 0,
    total: rows.length,
  };
  for (const row of rows) {
    if (row.status === "PENDING") counts.pending += 1;
    else if (row.status === "QUEUED") counts.queued += 1;
    else if (row.status === "SENT") counts.sent += 1;
    else if (row.status === "FAILED") counts.failed += 1;
    else if (row.status === "REPLIED") counts.replied += 1;
    else if (row.status === "RESOLVED") counts.resolved += 1;
    else if (row.status === "OPTED_OUT") counts.optedOut += 1;
  }
  counts.waiting = counts.sent + counts.failed;
  return counts;
}

export function clientHadService(serviceIds: string[] | undefined, serviceId: string) {
  const needle = serviceId.trim();
  if (!needle) return false;
  return (serviceIds ?? []).includes(needle);
}

export function nextCampaignStatus(pending: number, alreadyStarted: boolean): MarketingCampaignStatus {
  if (pending > 0) return alreadyStarted ? "SENDING" : "DRAFT";
  return alreadyStarted ? "SENT" : "DRAFT";
}

export function pickMarketingAudience(
  clients: MarketingClient[],
  input: {
    audience: MarketingAudience;
    tag?: string;
    serviceId?: string;
    inactiveDays?: number;
    recentDays?: number;
    cap?: number;
    now?: Date;
  },
) {
  const cap = Math.min(MARKETING_CAP, Math.max(1, input.cap ?? MARKETING_CAP));
  const tag = String(input.tag ?? "").trim();
  const serviceId = String(input.serviceId ?? "").trim();
  const days = parseInactiveDays(input.inactiveDays);
  const recentDays = parseRecentDays(input.recentDays);
  const now = input.now ?? new Date();
  const picked: MarketingClient[] = [];
  for (const client of clients) {
    if (!isEligibleMarketingClient(client)) continue;
    if (input.audience === "TAG" && !clientHasTag(client.tags, tag)) continue;
    if (input.audience === "SERVICE" && !clientHadService(client.serviceIds, serviceId)) continue;
    if (input.audience === "INACTIVE" && !isInactiveSince(client.lastVisitAt, days, now)) continue;
    if (
      input.audience === "RECENT" &&
      !isRecentSince(client.lastInteractionAt ?? client.lastVisitAt, recentDays, now)
    ) {
      continue;
    }
    picked.push(client);
    if (picked.length >= cap) break;
  }
  return picked;
}
