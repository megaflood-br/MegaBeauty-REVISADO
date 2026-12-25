import { cache } from "react";
import { cookies, headers } from "next/headers";
import { isLocalSqliteReady, prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import {
  brandFromPartner,
  brandTheme,
  resolveSystemBrandName,
  SYSTEM_BRAND_NAME,
  SYSTEM_LOGO,
  SYSTEM_LOGO_DARK,
  SYSTEM_PRIMARY,
} from "@/lib/branding";
import {
  hostSlugFromHost,
  isPublicBrandPath,
  partnerBrandIsLive,
  partnerHostCandidates,
  partnerRefForBrand,
  PARTNER_REF_COOKIE,
  shouldApplyPartnerBrand,
} from "@/lib/partners";
import { publicAppOrigin } from "@/lib/public-url";
import { defaultPlatformSeo, parsePlatformSeo, type PlatformSeoConfig } from "@/lib/platform-seo";

async function hqBrand() {
  const fallback = brandTheme(SYSTEM_PRIMARY, SYSTEM_BRAND_NAME);
  if (!isLocalSqliteReady() || typeof prisma.tenant?.findFirst !== "function") return fallback;
  const hq = await prisma.tenant.findFirst({
    where: { isPlatform: true },
    select: { name: true, tradeName: true, logoUrl: true, logoDarkUrl: true, faviconUrl: true, accentColor: true },
  });
  const name = resolveSystemBrandName(hq);
  return {
    ...brandTheme(hq?.accentColor, name),
    name,
    logoUrl: hq?.logoUrl || SYSTEM_LOGO,
    logoDarkUrl: hq?.logoDarkUrl || SYSTEM_LOGO_DARK,
    faviconUrl: hq?.faviconUrl || null,
  };
}

export async function loadPlatformBrandName(): Promise<string> {
  try {
    const brand = await hqBrand();
    return brand.name || SYSTEM_BRAND_NAME;
  } catch {
    return SYSTEM_BRAND_NAME;
  }
}

async function loadPlatformSeoUncached(): Promise<PlatformSeoConfig> {
  if (!isLocalSqliteReady() || typeof prisma.tenant?.findFirst !== "function") {
    return defaultPlatformSeo(SYSTEM_BRAND_NAME);
  }
  try {
    const hq = await prisma.tenant.findFirst({
      where: { isPlatform: true },
      select: { name: true, tradeName: true, seoSettingsJson: true, publicAppUrl: true },
    });
    const name = resolveSystemBrandName(hq);
    const parsed = parsePlatformSeo(hq?.seoSettingsJson, name);
    if (!parsed.canonicalUrl && hq?.publicAppUrl) {
      const origin = publicAppOrigin(hq.publicAppUrl, false);
      if (origin.startsWith("https://")) {
        parsed.canonicalUrl = origin;
      }
    }
    return parsed;
  } catch {
    return defaultPlatformSeo(SYSTEM_BRAND_NAME);
  }
}

export const loadPlatformSeo = cache(loadPlatformSeoUncached);

export async function loadPlatformManifestData() {
  const [brand, seo] = await Promise.all([hqBrand().catch(() => brandTheme(SYSTEM_PRIMARY, SYSTEM_BRAND_NAME)), loadPlatformSeo()]);
  return {
    name: seo.siteName || brand.name || SYSTEM_BRAND_NAME,
    description: seo.description,
    primary: brand.primary || SYSTEM_PRIMARY,
    faviconUrl: brand.faviconUrl || null,
    appleIconUrl: seo.appleIconUrl || null,
    pwaIcon192Url: seo.pwaIcon192Url || null,
    pwaIcon512Url: seo.pwaIcon512Url || null,
    pwaIconMaskableUrl: seo.pwaIconMaskableUrl || null,
    pwaIconBgColor: seo.pwaIconBgColor || "#ffffff",
    pwaSplashEnabled: seo.pwaSplashEnabled,
    pwaSplashTheme: seo.pwaSplashTheme,
    pwaSplashTagline: seo.pwaSplashTagline,
  };
}

function brandOf(partner: {
  slug: string;
  status: string;
  brand: {
    name: string;
    logoUrl: string | null;
    logoDarkUrl?: string | null;
    faviconUrl: string | null;
    primary: string;
    secondary: string;
  } | null;
}) {
  if (!partner.brand) return null;
  return brandFromPartner({
    name: partner.brand.name,
    logoUrl: partner.brand.logoUrl,
    logoDarkUrl: partner.brand.logoDarkUrl,
    faviconUrl: partner.brand.faviconUrl,
    primary: partner.brand.primary,
    secondary: partner.brand.secondary,
    slug: partner.slug,
  });
}

async function loadPartnerBrandBySlug(slug: string, publicSurface = false) {
  const partner = await prisma.partner.findUnique({
    where: { slug },
    include: { brand: true },
  });
  if (!partner || !partnerBrandIsLive(partner.status, publicSurface)) return null;
  return brandOf(partner);
}

async function loadSystemBrandUncached() {
  if (!isLocalSqliteReady()) {
    return brandTheme(SYSTEM_PRIMARY, SYSTEM_BRAND_NAME);
  }
  try {
    const session = await getSession().catch(() => null);
    const headerList = await headers();
    const pathname = headerList.get("x-pathname") || "";
    const publicSurface = isPublicBrandPath(pathname);
    if (!shouldApplyPartnerBrand({ pathname, hasSession: Boolean(session) })) {
      return await hqBrand();
    }

    const jar = await cookies();
    const host = headerList.get("x-forwarded-host") || headerList.get("host") || "";
    let appHost = "";
    try {
      appHost = new URL(publicAppOrigin()).hostname;
    } catch {
      appHost = "";
    }
    const hostSlug = hostSlugFromHost(host, appHost);
    const slug = partnerRefForBrand({
      pathname,
      headerRef: headerList.get("x-partner-ref"),
      cookieRef: jar.get(PARTNER_REF_COOKIE)?.value,
      hostSlug,
    });
    if (slug) {
      const branded = await loadPartnerBrandBySlug(slug, publicSurface);
      if (branded) return branded;
    }
    const hostCandidates = partnerHostCandidates(host);
    if (hostCandidates.length) {
      const byHost = await prisma.partnerBrand.findFirst({
        where: { customHost: { in: hostCandidates } },
        include: { partner: true },
      });
      if (byHost && partnerBrandIsLive(byHost.partner.status, publicSurface)) {
        return brandFromPartner({
          name: byHost.name,
          logoUrl: byHost.logoUrl,
          logoDarkUrl: byHost.logoDarkUrl,
          faviconUrl: byHost.faviconUrl,
          primary: byHost.primary,
          secondary: byHost.secondary,
          slug: byHost.partner.slug,
        });
      }
    }

    return await hqBrand();
  } catch {
    return brandTheme(SYSTEM_PRIMARY, SYSTEM_BRAND_NAME);
  }
}

export const loadSystemBrand = cache(loadSystemBrandUncached);
