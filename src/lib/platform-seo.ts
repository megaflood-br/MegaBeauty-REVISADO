import { SYSTEM_BRAND_NAME } from "@/lib/branding";

export type PlatformCustomMetaTag = {
  kind: "name" | "property";
  key: string;
  content: string;
};

export type PlatformEmbedScript = {
  label: string;
  src: string;
  placement: "head" | "body";
};

export type PlatformSeoConfig = {
  title: string;
  description: string;
  keywords: string;
  canonicalUrl: string;
  siteName: string;
  robotsIndex: boolean;
  ogImageUrl: string;
  appleIconUrl: string;
  pwaIcon192Url: string;
  pwaIcon512Url: string;
  pwaIconMaskableUrl: string;
  pwaIconBgColor: string;
  pwaSplashEnabled: boolean;
  pwaSplashTheme: "dark" | "light" | "brand";
  pwaSplashTagline: string;
  twitterHandle: string;
  twitterCard: "summary_large_image" | "summary";
  googleVerification: string;
  metaVerification: string;
  gtmId: string;
  ga4Id: string;
  metaPixelId: string;
  clarityId: string;
  jsonLdEnabled: boolean;
  jsonLdOrgName: string;
  customMetaTags: PlatformCustomMetaTag[];
  embedScripts: PlatformEmbedScript[];
};

const DEFAULT_DESCRIPTION =
  "Sistema para salões de beleza: agenda, comandas, comissões, estoque e WhatsApp. Menos planilha, mais faturamento.";

export function defaultPlatformSeo(brandName?: string | null): PlatformSeoConfig {
  const name = (brandName || "").trim() || SYSTEM_BRAND_NAME;
  return {
    title: `${name} — CRM e agenda para salões de beleza`,
    description: DEFAULT_DESCRIPTION,
    keywords: "sistema para salão de beleza, agenda para salão, comanda, comissões, whatsapp para salão",
    canonicalUrl: "",
    siteName: name,
    robotsIndex: true,
    ogImageUrl: "",
    appleIconUrl: "",
    pwaIcon192Url: "",
    pwaIcon512Url: "",
    pwaIconMaskableUrl: "",
    pwaIconBgColor: "#ffffff",
    pwaSplashEnabled: true,
    pwaSplashTheme: "dark",
    pwaSplashTagline: "",
    twitterHandle: "",
    twitterCard: "summary_large_image",
    googleVerification: "",
    metaVerification: "",
    gtmId: "",
    ga4Id: "",
    metaPixelId: "",
    clarityId: "",
    jsonLdEnabled: true,
    jsonLdOrgName: name,
    customMetaTags: [],
    embedScripts: [],
  };
}

export function sanitizeTrackingId(
  kind: "gtm" | "ga4" | "metaPixel" | "clarity",
  raw: string | null | undefined,
): string {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  if (kind === "gtm") {
    return /^GTM-[A-Z0-9]{4,12}$/i.test(value) ? value.toUpperCase() : "";
  }
  if (kind === "ga4") {
    return /^G-[A-Z0-9]{6,14}$/i.test(value) ? value.toUpperCase() : "";
  }
  if (kind === "metaPixel") {
    return /^\d{8,20}$/.test(value) ? value : "";
  }
  return /^[a-z0-9]{6,24}$/i.test(value) ? value : "";
}

export function sanitizeHttpsUrl(raw: string | null | undefined): string {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:") return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

export function sanitizeCanonicalUrl(raw: string | null | undefined): string {
  const clean = sanitizeHttpsUrl(raw);
  return clean ? clean.replace(/\/+$/, "") : "";
}

export function sanitizeAssetUrl(raw: string | null | undefined): string {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  if (value.startsWith("/") && !value.startsWith("//") && !/[<>"'\s]/.test(value)) {
    return value.slice(0, 300);
  }
  return sanitizeHttpsUrl(value);
}

export function sanitizeVerificationToken(raw: string | null | undefined): string {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  // Accept standard Google / Meta domain verification tokens (alphanumeric, -, _, =)
  if (!/^[a-zA-Z0-9._=-]{6,120}$/.test(value)) return "";
  return value;
}

export function sanitizeTwitterHandle(raw: string | null | undefined): string {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  const clean = value.replace(/^@+/, "");
  if (!/^[a-zA-Z0-9_]{1,30}$/.test(clean)) return "";
  return `@${clean}`;
}

export function sanitizeCustomMetaTags(input: unknown): PlatformCustomMetaTag[] {
  if (!Array.isArray(input)) return [];
  const out: PlatformCustomMetaTag[] = [];
  const seen = new Set<string>();
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const kind = row.kind === "property" ? "property" : "name";
    const key = String(row.key ?? "").trim();
    const content = String(row.content ?? "").trim();
    if (!key || !content) continue;
    if (!/^[a-zA-Z0-9:._-]{2,64}$/.test(key)) continue;
    const dedupeKey = `${kind}:${key.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    out.push({
      kind,
      key,
      content: content.replace(/[\r\n<>]/g, "").slice(0, 300),
    });
    if (out.length >= 20) break;
  }
  return out;
}

export function sanitizeEmbedScripts(input: unknown): PlatformEmbedScript[] {
  if (!Array.isArray(input)) return [];
  const out: PlatformEmbedScript[] = [];
  const seen = new Set<string>();
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const src = sanitizeHttpsUrl(String(row.src ?? ""));
    if (!src) continue;
    if (seen.has(src)) continue;
    seen.add(src);
    const label = String(row.label ?? "").trim().replace(/[<>]/g, "").slice(0, 60) || "Script externo";
    const placement = row.placement === "head" ? "head" : "body";
    out.push({ label, src, placement });
    if (out.length >= 10) break;
  }
  return out;
}

export function normalizePlatformSeo(
  input?: Partial<PlatformSeoConfig> | null,
  brandName?: string | null,
): PlatformSeoConfig {
  const base = defaultPlatformSeo(brandName);
  if (!input) return base;
  const title = String(input.title ?? "").trim().slice(0, 140) || base.title;
  const description = String(input.description ?? "").trim().slice(0, 320) || base.description;
  const keywords = String(input.keywords ?? "").trim().slice(0, 400);
  const siteName = String(input.siteName ?? "").trim().slice(0, 80) || base.siteName;
  const jsonLdOrgName = String(input.jsonLdOrgName ?? "").trim().slice(0, 100) || siteName;
  return {
    title,
    description,
    keywords,
    canonicalUrl: sanitizeCanonicalUrl(input.canonicalUrl),
    siteName,
    robotsIndex: input.robotsIndex !== false,
    ogImageUrl: sanitizeAssetUrl(input.ogImageUrl),
    appleIconUrl: sanitizeAssetUrl(input.appleIconUrl),
    pwaIcon192Url: sanitizeAssetUrl(input.pwaIcon192Url),
    pwaIcon512Url: sanitizeAssetUrl(input.pwaIcon512Url),
    pwaIconMaskableUrl: sanitizeAssetUrl(input.pwaIconMaskableUrl),
    pwaIconBgColor: /^#[0-9a-f]{6}$/i.test(String(input.pwaIconBgColor ?? "").trim())
      ? String(input.pwaIconBgColor).trim().toLowerCase()
      : "#ffffff",
    pwaSplashEnabled: input.pwaSplashEnabled !== false,
    pwaSplashTheme:
      input.pwaSplashTheme === "light" || input.pwaSplashTheme === "brand"
        ? input.pwaSplashTheme
        : "dark",
    pwaSplashTagline: String(input.pwaSplashTagline ?? "").trim().replace(/[<>]/g, "").slice(0, 60),
    twitterHandle: sanitizeTwitterHandle(input.twitterHandle),
    twitterCard: input.twitterCard === "summary" ? "summary" : "summary_large_image",
    googleVerification: sanitizeVerificationToken(input.googleVerification),
    metaVerification: sanitizeVerificationToken(input.metaVerification),
    gtmId: sanitizeTrackingId("gtm", input.gtmId),
    ga4Id: sanitizeTrackingId("ga4", input.ga4Id),
    metaPixelId: sanitizeTrackingId("metaPixel", input.metaPixelId),
    clarityId: sanitizeTrackingId("clarity", input.clarityId),
    jsonLdEnabled: input.jsonLdEnabled !== false,
    jsonLdOrgName,
    customMetaTags: sanitizeCustomMetaTags(input.customMetaTags),
    embedScripts: sanitizeEmbedScripts(input.embedScripts),
  };
}

export function parsePlatformSeo(
  raw: string | null | undefined,
  brandName?: string | null,
): PlatformSeoConfig {
  if (!raw || typeof raw !== "string") return defaultPlatformSeo(brandName);
  try {
    const parsed = JSON.parse(raw) as Partial<PlatformSeoConfig>;
    return normalizePlatformSeo(parsed, brandName);
  } catch {
    return defaultPlatformSeo(brandName);
  }
}

export function serializePlatformSeo(
  input: Partial<PlatformSeoConfig>,
  brandName?: string | null,
): string {
  return JSON.stringify(normalizePlatformSeo(input, brandName));
}

export function buildPlatformJsonLd(
  seo: PlatformSeoConfig,
  brand: { name: string; logoUrl?: string | null },
): Record<string, unknown> {
  const orgName = seo.jsonLdOrgName || seo.siteName || brand.name || SYSTEM_BRAND_NAME;
  const origin = seo.canonicalUrl || "";
  const resolveAbs = (url: string | null | undefined) => {
    const clean = sanitizeAssetUrl(url);
    if (!clean) return undefined;
    if (clean.startsWith("https://")) return clean;
    if (origin && clean.startsWith("/")) return `${origin}${clean}`;
    return clean;
  };
  const logo = resolveAbs(brand.logoUrl);
  const image = resolveAbs(seo.ogImageUrl || brand.logoUrl);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: orgName,
        ...(origin ? { url: origin } : {}),
        ...(logo ? { logo } : {}),
      },
      {
        "@type": "SoftwareApplication",
        name: seo.siteName || brand.name || SYSTEM_BRAND_NAME,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web, iOS, Android",
        description: seo.description,
        ...(origin ? { url: origin } : {}),
        ...(image ? { image } : {}),
      },
    ],
  };
}

/**
 * Serializes JSON-LD safely for HTML <script type="application/ld+json">
 * by escaping `<` to prevent script tag breakout.
 */
export function serializeSafeJsonLd(payload: Record<string, unknown>): string {
  return JSON.stringify(payload).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
}
