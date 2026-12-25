import type { MetadataRoute } from "next";
import { SYSTEM_BRAND_NAME } from "@/lib/branding";

export type PwaManifestIconInput = {
  appleIconUrl?: string | null;
  faviconUrl?: string | null;
  pwaIcon192Url?: string | null;
  pwaIcon512Url?: string | null;
  pwaIconMaskableUrl?: string | null;
};

export function iconMimeFromUrl(url: string | null | undefined): string {
  const clean = (url ?? "").split("?")[0].toLowerCase();
  if (clean.endsWith(".webp")) return "image/webp";
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
  if (clean.endsWith(".svg")) return "image/svg+xml";
  return "image/png";
}

export function manifestShortName(name: string | null | undefined): string {
  const trimmed = (name ?? "").trim() || SYSTEM_BRAND_NAME;
  if (trimmed.length <= 12) return trimmed;
  const firstWord = trimmed.split(/\s+/)[0] ?? trimmed;
  if (firstWord.length >= 3 && firstWord.length <= 12) return firstWord;
  return trimmed.slice(0, 12).trim();
}

export function buildPwaManifestIcons(
  input: PwaManifestIconInput,
): NonNullable<MetadataRoute.Manifest["icons"]> {
  const icon192 = (input.pwaIcon192Url ?? "").trim();
  const icon512 = (input.pwaIcon512Url ?? "").trim();
  const maskable = (input.pwaIconMaskableUrl ?? "").trim();
  const legacyCustom = (input.appleIconUrl ?? "").trim() || (input.faviconUrl ?? "").trim();

  if (icon192 || icon512 || maskable) {
    const primary512 = icon512 || icon192 || legacyCustom;
    const primary192 = icon192 || icon512 || legacyCustom;
    const icons: NonNullable<MetadataRoute.Manifest["icons"]> = [
      {
        src: primary192,
        sizes: "192x192",
        type: iconMimeFromUrl(primary192),
        purpose: "any",
      },
      {
        src: primary512,
        sizes: "512x512",
        type: iconMimeFromUrl(primary512),
        purpose: "any",
      },
    ];
    if (maskable) {
      icons.push({
        src: maskable,
        sizes: "512x512",
        type: iconMimeFromUrl(maskable),
        purpose: "maskable",
      });
    }
    return icons;
  }

  if (legacyCustom) {
    const mime = iconMimeFromUrl(legacyCustom);
    return [
      { src: legacyCustom, sizes: "192x192", type: mime, purpose: "any" },
      { src: legacyCustom, sizes: "512x512", type: mime, purpose: "any" },
    ];
  }

  return [
    { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icons/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ];
}

export function manifestVersionTag(input: {
  name?: string | null;
  primary?: string | null;
  faviconUrl?: string | null;
  appleIconUrl?: string | null;
  pwaIcon192Url?: string | null;
  pwaIcon512Url?: string | null;
  pwaIconMaskableUrl?: string | null;
  pwaIconBgColor?: string | null;
}): string {
  const raw = [
    input.name ?? "",
    input.primary ?? "",
    input.faviconUrl ?? "",
    input.appleIconUrl ?? "",
    input.pwaIcon192Url ?? "",
    input.pwaIcon512Url ?? "",
    input.pwaIconMaskableUrl ?? "",
    input.pwaIconBgColor ?? "",
  ].join("|");
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export type PwaSplashTheme = "dark" | "light" | "brand";

export function resolveSplashBackgroundColor(input: {
  theme: PwaSplashTheme;
  primary?: string | null;
  iconBgColor?: string | null;
}): string {
  if (input.theme === "dark") return "#0b1120";
  if (input.theme === "brand") {
    const primary = (input.primary ?? "").trim();
    return /^#[0-9a-f]{6}$/i.test(primary) ? primary : "#ff0447";
  }
  const light = (input.iconBgColor ?? "").trim();
  return /^#[0-9a-f]{6}$/i.test(light) ? light : "#ffffff";
}

