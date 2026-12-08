import crypto from "node:crypto";
import { toEvolutionNumber } from "@/lib/whatsapp-campaigns";
import { normalizeWhatsAppProvider } from "@/lib/whatsapp-meta";

export const ANY_PROFESSIONAL_ID = "ANY";
export const MAX_PENDING_ONLINE_PER_PHONE = 3;

export type SalonWhatsAppNumberSource = {
  whatsappProvider?: string | null;
  evolutionNumber?: string | null;
  metaNumber?: string | null;
  phone?: string | null;
};

/**
 * Resolves the salon's WhatsApp destination number in international digit-only format
 * (e.g. "5511999999999"), preferring the active WhatsApp integration number and falling
 * back to the salon's main phone.
 */
export function resolveSalonWhatsAppDigits(tenant: SalonWhatsAppNumberSource | null | undefined): string {
  if (!tenant) return "";
  const provider = normalizeWhatsAppProvider(tenant.whatsappProvider);
  const candidates =
    provider === "official"
      ? [tenant.metaNumber, tenant.evolutionNumber, tenant.phone]
      : [tenant.evolutionNumber, tenant.metaNumber, tenant.phone];

  for (const raw of candidates) {
    const digits = toEvolutionNumber(String(raw ?? ""));
    if (/^\d{10,15}$/.test(digits)) {
      return digits;
    }
  }
  return "";
}

export type ClientWhatsAppMessageInput = {
  protocolCode: string;
  salonName: string;
  clientName: string;
  serviceNames: string[];
  dateLabel: string;
  startTime: string;
  professionalName?: string | null;
  anyProfessional?: boolean;
};

/**
 * Builds the pre-filled message that the CLIENT sends first to the salon on WhatsApp.
 * Having the customer initiate the thread avoids cold outbound messages (reducing WhatsApp
 * spam flags) and opens the 24-hour customer service window for approval and reminders.
 */
export function buildClientInitiatedWhatsAppMessage(input: ClientWhatsAppMessageInput): string {
  const code = input.protocolCode.replace(/[^A-Z0-9]/gi, "").toUpperCase() || "0000";
  const services = input.serviceNames.map((s) => s.trim()).filter(Boolean).join(" + ") || "Atendimento";
  const clientName = input.clientName.trim() || "Cliente";
  const salonName = input.salonName.trim() || "salão";
  const profLine = input.anyProfessional
    ? "Profissional: primeira disponível"
    : input.professionalName?.trim()
      ? `Profissional: ${input.professionalName.trim()}`
      : "";

  const lines = [
    `Olá, ${salonName}! Acabei de solicitar um agendamento pelo site (código #${code}):`,
    `• Serviço: ${services}`,
    `• Data e horário: ${input.dateLabel} às ${input.startTime}`,
    ...(profLine ? [`• ${profLine}`] : []),
    `• Nome: ${clientName}`,
    "",
    "Aguardo a confirmação da recepção por aqui!",
  ];

  return lines.join("\n");
}

/**
 * Builds a strictly validated https://wa.me/ click-to-chat deep link.
 * Returns null if the destination digits are missing or invalid.
 */
export function buildSafeWhatsAppDeepLink(salonDigits: string, message: string): string | null {
  const cleanDigits = String(salonDigits ?? "").replace(/\D/g, "");
  if (!/^\d{10,15}$/.test(cleanDigits)) return null;
  const trimmed = String(message ?? "").trim().slice(0, 1200);
  return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(trimmed)}`;
}

/**
 * Extracts a 4-to-8 char alphanumeric protocol code preceded by "#" (e.g. "código #A4F2")
 * from an inbound client WhatsApp message.
 */
export function extractOnlineBookingCode(message: string): string | null {
  const match = /(?:c[oó]digo\s*)?#([A-Z0-9]{4,8})\b/i.exec(String(message ?? ""));
  return match ? match[1].toUpperCase() : null;
}

const fallbackHmacSecret = crypto.randomBytes(32).toString("hex");

function statusTokenSecret(): string {
  const envSecret = process.env.AUTH_SECRET?.trim();
  return envSecret || fallbackHmacSecret;
}

/**
 * Creates a signed token authorizing status checks for a single public booking receipt
 * without exposing unauthenticated enumeration or PII.
 */
export function signBookingStatusToken(appointmentId: string, tenantId: string): string {
  return crypto
    .createHmac("sha256", statusTokenSecret())
    .update(`public-booking:${tenantId}:${appointmentId}`)
    .digest("hex")
    .slice(0, 32);
}

export function verifyBookingStatusToken(
  appointmentId: string,
  tenantId: string,
  token: string,
): boolean {
  if (!appointmentId || !tenantId || !token || token.length !== 32) return false;
  const expected = signBookingStatusToken(appointmentId, tenantId);
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(token, "utf8"));
  } catch {
    return false;
  }
}

// Sliding-window in-memory rate limiter for public booking submissions.
const rateLimitBuckets = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 6;

export function checkPublicBookingRateLimit(key: string, nowMs = Date.now()): boolean {
  const safeKey = key.trim();
  if (!safeKey) return true;
  const cutoff = nowMs - RATE_LIMIT_WINDOW_MS;
  const existing = (rateLimitBuckets.get(safeKey) ?? []).filter((ts) => ts > cutoff);
  if (existing.length >= RATE_LIMIT_MAX_ATTEMPTS) {
    rateLimitBuckets.set(safeKey, existing);
    return false;
  }
  existing.push(nowMs);
  rateLimitBuckets.set(safeKey, existing);

  // Prevent unbounded memory growth
  if (rateLimitBuckets.size > 2000) {
    for (const [k, stamps] of rateLimitBuckets) {
      const fresh = stamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) rateLimitBuckets.delete(k);
      else rateLimitBuckets.set(k, fresh);
    }
  }
  return true;
}

export function formatPhoneMaskBR(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}
