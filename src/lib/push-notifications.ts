export const PUSH_TARGET_URL_OPTIONS = [
  { value: "/agenda", label: "Agenda" },
  { value: "/app", label: "App Mobile (Início)" },
  { value: "/comandas", label: "Comandas" },
  { value: "/atendimento", label: "Atendimento / WhatsApp" },
  { value: "/avisos", label: "Avisos" },
  { value: "/dashboard", label: "Painel principal" },
] as const;

export type PushTargetType = "ALL" | "USER" | "SELF";

const INTERNAL_PATH_RE = /^\/[a-zA-Z0-9/_?=&-]{0,180}$/;
const BASE64URL_RE = /^[A-Za-z0-9_-]{16,220}={0,2}$/;

function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "0.0.0.0" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^169\.254\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  const m172 = host.match(/^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export function validatePushSubscriptionPayload(input: {
  endpoint?: unknown;
  keys?: { p256dh?: unknown; auth?: unknown } | null;
  deviceLabel?: unknown;
}):
  | {
      ok: true;
      endpoint: string;
      p256dh: string;
      auth: string;
      deviceLabel: string;
    }
  | { ok: false; error: string } {
  const endpoint = String(input.endpoint ?? "").trim();
  if (!endpoint || endpoint.length > 2048) {
    return { ok: false, error: "Endpoint de notificação inválido." };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(endpoint);
  } catch {
    return { ok: false, error: "URL do endpoint de notificação inválida." };
  }

  if (parsedUrl.protocol !== "https:") {
    return { ok: false, error: "Notificações push exigem endpoint HTTPS seguro." };
  }
  if (isPrivateOrLocalHostname(parsedUrl.hostname)) {
    return { ok: false, error: "Endpoint de notificação não permitido." };
  }

  const p256dh = String(input.keys?.p256dh ?? "").trim();
  const auth = String(input.keys?.auth ?? "").trim();
  if (!BASE64URL_RE.test(p256dh) || !BASE64URL_RE.test(auth)) {
    return { ok: false, error: "Chaves de criptografia da inscrição push inválidas." };
  }

  const rawLabel = String(input.deviceLabel ?? "").trim().slice(0, 60);
  return {
    ok: true,
    endpoint,
    p256dh,
    auth,
    deviceLabel: rawLabel || "Dispositivo",
  };
}

export function sanitizePushTargetUrl(raw: unknown, fallback = "/avisos"): string {
  const value = String(raw ?? "").trim();
  if (!value) return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  if (!INTERNAL_PATH_RE.test(value)) return fallback;
  return value;
}

export function validateManualPushInput(input: {
  title?: unknown;
  body?: unknown;
  url?: unknown;
  targetType?: unknown;
  targetUserId?: unknown;
}):
  | {
      ok: true;
      title: string;
      body: string;
      url: string;
      targetType: PushTargetType;
      targetUserId: string | null;
    }
  | { ok: false; error: string } {
  const title = String(input.title ?? "").trim().slice(0, 80);
  const body = String(input.body ?? "").trim().slice(0, 240);
  if (!title) {
    return { ok: false, error: "Informe o título da notificação." };
  }
  if (!body) {
    return { ok: false, error: "Informe a mensagem da notificação." };
  }

  const rawType = String(input.targetType ?? "ALL").trim().toUpperCase();
  const targetType: PushTargetType =
    rawType === "USER" || rawType === "SELF" ? rawType : "ALL";
  const targetUserId = String(input.targetUserId ?? "").trim() || null;

  if (targetType === "USER" && !targetUserId) {
    return { ok: false, error: "Selecione o destinatário da notificação." };
  }

  return {
    ok: true,
    title,
    body,
    url: sanitizePushTargetUrl(input.url, "/avisos"),
    targetType,
    targetUserId: targetType === "USER" ? targetUserId : null,
  };
}

export function detectDeviceLabelFromUserAgent(ua: string | null | undefined): string {
  const s = (ua ?? "").toLowerCase();
  if (!s) return "Dispositivo";
  if (s.includes("android")) {
    if (s.includes("samsung") || s.includes("sm-")) return "Android (Samsung)";
    if (s.includes("motorola") || s.includes("moto")) return "Android (Motorola)";
    if (s.includes("xiaomi") || s.includes("redmi") || s.includes("poco")) return "Android (Xiaomi)";
    return "Celular Android";
  }
  if (s.includes("iphone")) return "iPhone";
  if (s.includes("ipad")) return "iPad";
  if (s.includes("macintosh") || s.includes("mac os")) return "Mac";
  if (s.includes("windows")) return "Windows";
  if (s.includes("linux")) return "Linux";
  return "Navegador";
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
