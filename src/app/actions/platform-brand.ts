"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requirePlatformAdmin } from "@/lib/tenant";
import { parseHexColor, SYSTEM_BRAND_NAME, SYSTEM_LOGO, SYSTEM_LOGO_DARK, SYSTEM_PRIMARY } from "@/lib/branding";
import { saveTenantLogo } from "@/lib/product-upload";
import { serializeLandingFeatures } from "@/lib/partners";

export async function savePlatformBrand(formData: FormData) {
  const { tenant } = await requirePlatformAdmin();
  const brandName = String(formData.get("brandName") ?? "").trim().slice(0, 60) || SYSTEM_BRAND_NAME;
  const primary = parseHexColor(String(formData.get("accentColor") ?? ""), SYSTEM_PRIMARY);
  const logoRaw = String(formData.get("logoUrl") ?? "").trim();
  const logoDarkRaw = String(formData.get("logoDarkUrl") ?? "").trim();
  const faviconRaw = String(formData.get("faviconUrl") ?? "").trim();
  const logoUrl = (await saveTenantLogo(tenant.id, logoRaw || SYSTEM_LOGO, tenant.logoUrl)) || SYSTEM_LOGO;
  const logoDarkUrl =
    (await saveTenantLogo(`${tenant.id}-dark`, logoDarkRaw || SYSTEM_LOGO_DARK, tenant.logoDarkUrl)) || SYSTEM_LOGO_DARK;
  const faviconUrl = await saveTenantLogo(`${tenant.id}-favicon`, faviconRaw || null, tenant.faviconUrl);

  let nextSeoJson: string | undefined;
  if (formData.has("pwaIconManaged")) {
    const { parsePlatformSeo, serializePlatformSeo } = await import("@/lib/platform-seo");
    const current = parsePlatformSeo(tenant.seoSettingsJson, brandName);
    const appleRaw = String(formData.get("appleIconUrl") ?? "").trim();
    const pwa192Raw = String(formData.get("pwaIcon192Url") ?? "").trim();
    const pwa512Raw = String(formData.get("pwaIcon512Url") ?? "").trim();
    const maskableRaw = String(formData.get("pwaIconMaskableUrl") ?? "").trim();
    const pwaIconBgColor = parseHexColor(String(formData.get("pwaIconBgColor") ?? ""), "#ffffff");

    const appleIconUrl = appleRaw
      ? (await saveTenantLogo(`${tenant.id}-apple-icon`, appleRaw, current.appleIconUrl || null)) ?? ""
      : ((await saveTenantLogo(`${tenant.id}-apple-icon`, null, current.appleIconUrl || null)), "");
    const pwaIcon192Url = pwa192Raw
      ? (await saveTenantLogo(`${tenant.id}-pwa-192`, pwa192Raw, current.pwaIcon192Url || null)) ?? ""
      : ((await saveTenantLogo(`${tenant.id}-pwa-192`, null, current.pwaIcon192Url || null)), "");
    const pwaIcon512Url = pwa512Raw
      ? (await saveTenantLogo(`${tenant.id}-pwa-512`, pwa512Raw, current.pwaIcon512Url || null)) ?? ""
      : ((await saveTenantLogo(`${tenant.id}-pwa-512`, null, current.pwaIcon512Url || null)), "");
    const pwaIconMaskableUrl = maskableRaw
      ? (await saveTenantLogo(`${tenant.id}-pwa-maskable`, maskableRaw, current.pwaIconMaskableUrl || null)) ?? ""
      : ((await saveTenantLogo(`${tenant.id}-pwa-maskable`, null, current.pwaIconMaskableUrl || null)), "");

    const pwaSplashEnabled = String(formData.get("pwaSplashEnabled") ?? "1") === "1";
    const rawSplashTheme = String(formData.get("pwaSplashTheme") ?? "");
    const pwaSplashTheme: "dark" | "light" | "brand" =
      rawSplashTheme === "light" || rawSplashTheme === "brand" ? rawSplashTheme : "dark";
    const pwaSplashTagline = String(formData.get("pwaSplashTagline") ?? "").trim().slice(0, 60);

    nextSeoJson = serializePlatformSeo(
      {
        ...current,
        appleIconUrl,
        pwaIcon192Url,
        pwaIcon512Url,
        pwaIconMaskableUrl,
        pwaIconBgColor,
        pwaSplashEnabled,
        pwaSplashTheme,
        pwaSplashTagline,
      },
      brandName,
    );
  }

  await prisma.tenant.update({
    where: { id: tenant.id },
    data: {
      name: brandName,
      tradeName: brandName,
      accentColor: primary,
      logoUrl,
      logoDarkUrl,
      faviconUrl,
      ...(nextSeoJson !== undefined ? { seoSettingsJson: nextSeoJson } : {}),
    },
  });
  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/plataforma");
  revalidatePath("/plataforma/aparencia");
  revalidatePath("/login");
  revalidatePath("/cadastro");
  revalidatePath("/apresentacao");
  revalidatePath("/app");
  revalidatePath("/manifest.webmanifest");
  return { ok: true as const };
}

export async function savePlatformLanding(formData: FormData) {
  const { tenant } = await requirePlatformAdmin();
  const kicker = String(formData.get("kicker") ?? "").trim();
  const headline = String(formData.get("headline") ?? "").trim();
  const text = String(formData.get("text") ?? "").trim();
  const cta = String(formData.get("cta") ?? "").trim();
  const imageRaw = String(formData.get("imageUrl") ?? "").trim();
  const features = [1, 2, 3, 4, 5, 6].map((index) => ({
    title: String(formData.get(`featureTitle${index}`) ?? "").trim(),
    text: String(formData.get(`featureText${index}`) ?? "").trim(),
  }));
  const landingImageUrl = imageRaw
    ? await saveTenantLogo(`${tenant.id}-landing`, imageRaw, tenant.landingImageUrl)
    : tenant.landingImageUrl ?? null;
  await prisma.tenant.update({
    where: { id: tenant.id },
    data: {
      landingKicker: kicker,
      landingHeadline: headline,
      landingText: text,
      landingCta: cta,
      landingImageUrl,
      landingFeatures: serializeLandingFeatures(features),
    },
  });
  revalidatePath("/plataforma/aparencia");
  revalidatePath("/");
  revalidatePath("/", "layout");
  return { ok: true as const };
}

export async function savePlatformSeo(formData: FormData) {
  const { tenant } = await requirePlatformAdmin();
  const {
    parsePlatformSeo,
    sanitizeCanonicalUrl,
    sanitizeCustomMetaTags,
    sanitizeEmbedScripts,
    sanitizeTrackingId,
    sanitizeTwitterHandle,
    sanitizeVerificationToken,
    serializePlatformSeo,
  } = await import("@/lib/platform-seo");

  const current = parsePlatformSeo(tenant.seoSettingsJson, tenant.tradeName || tenant.name);

  const gtmRaw = String(formData.get("gtmId") ?? "").trim();
  const ga4Raw = String(formData.get("ga4Id") ?? "").trim();
  const metaPixelRaw = String(formData.get("metaPixelId") ?? "").trim();
  const clarityRaw = String(formData.get("clarityId") ?? "").trim();
  const canonicalRaw = String(formData.get("canonicalUrl") ?? "").trim();
  const googleVerRaw = String(formData.get("googleVerification") ?? "").trim();
  const metaVerRaw = String(formData.get("metaVerification") ?? "").trim();
  const twitterHandleRaw = String(formData.get("twitterHandle") ?? "").trim();

  const gtmId = sanitizeTrackingId("gtm", gtmRaw);
  if (gtmRaw && !gtmId) return { error: "ID do Google Tag Manager inválido. Use o formato GTM-XXXXXXX." };

  const ga4Id = sanitizeTrackingId("ga4", ga4Raw);
  if (ga4Raw && !ga4Id) return { error: "ID do Google Analytics 4 inválido. Use o formato G-XXXXXXXXXX." };

  const metaPixelId = sanitizeTrackingId("metaPixel", metaPixelRaw);
  if (metaPixelRaw && !metaPixelId) return { error: "ID do Meta Pixel inválido. Informe apenas números (8 a 20 dígitos)." };

  const clarityId = sanitizeTrackingId("clarity", clarityRaw);
  if (clarityRaw && !clarityId) return { error: "ID do Microsoft Clarity inválido." };

  const canonicalUrl = sanitizeCanonicalUrl(canonicalRaw);
  if (canonicalRaw && !canonicalUrl) return { error: "URL canônica inválida. Informe uma URL completa com https://." };

  const googleVerification = sanitizeVerificationToken(googleVerRaw);
  if (googleVerRaw && !googleVerification) return { error: "Código de verificação do Google contém caracteres inválidos." };

  const metaVerification = sanitizeVerificationToken(metaVerRaw);
  if (metaVerRaw && !metaVerification) return { error: "Código de verificação da Meta contém caracteres inválidos." };

  const twitterHandle = sanitizeTwitterHandle(twitterHandleRaw);
  if (twitterHandleRaw && !twitterHandle) return { error: "Usuário do X/Twitter inválido. Use apenas letras, números e _." };

  let customMetaTags = current.customMetaTags;
  const customMetaRaw = String(formData.get("customMetaTagsJson") ?? "").trim();
  if (customMetaRaw) {
    try {
      const parsed = JSON.parse(customMetaRaw);
      customMetaTags = sanitizeCustomMetaTags(parsed);
    } catch {
      return { error: "Lista de meta tags personalizadas inválida." };
    }
  }

  let embedScripts = current.embedScripts;
  const embedScriptsRaw = String(formData.get("embedScriptsJson") ?? "").trim();
  if (embedScriptsRaw) {
    try {
      const parsed = JSON.parse(embedScriptsRaw) as unknown[];
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const src = String((item as Record<string, unknown>)?.src ?? "").trim();
          if (src && !src.toLowerCase().startsWith("https://")) {
            return { error: `Incorporação recusada (${src}): apenas URLs externas HTTPS são permitidas.` };
          }
        }
      }
      embedScripts = sanitizeEmbedScripts(parsed);
    } catch {
      return { error: "Lista de scripts de incorporação inválida." };
    }
  }

  const ogRaw = String(formData.get("ogImageUrl") ?? "").trim();
  const appleIconRaw = String(formData.get("appleIconUrl") ?? "").trim();
  const hasPack = formData.has("pwaIcon192Url") || formData.has("pwaIcon512Url") || formData.has("pwaIconMaskableUrl");
  const pwa192Raw = hasPack ? String(formData.get("pwaIcon192Url") ?? "").trim() : appleIconRaw ? current.pwaIcon192Url : "";
  const pwa512Raw = hasPack ? String(formData.get("pwaIcon512Url") ?? "").trim() : appleIconRaw ? current.pwaIcon512Url : "";
  const maskableRaw = hasPack ? String(formData.get("pwaIconMaskableUrl") ?? "").trim() : appleIconRaw ? current.pwaIconMaskableUrl : "";
  const pwaIconBgColor = formData.has("pwaIconBgColor")
    ? parseHexColor(String(formData.get("pwaIconBgColor") ?? ""), current.pwaIconBgColor || "#ffffff")
    : current.pwaIconBgColor || "#ffffff";

  const ogImageUrl = ogRaw
    ? (await saveTenantLogo(`${tenant.id}-og`, ogRaw, current.ogImageUrl || null)) ?? ""
    : ((await saveTenantLogo(`${tenant.id}-og`, null, current.ogImageUrl || null)), "");
  const appleIconUrl = appleIconRaw
    ? (await saveTenantLogo(`${tenant.id}-apple-icon`, appleIconRaw, current.appleIconUrl || null)) ?? ""
    : ((await saveTenantLogo(`${tenant.id}-apple-icon`, null, current.appleIconUrl || null)), "");
  const pwaIcon192Url = pwa192Raw
    ? (await saveTenantLogo(`${tenant.id}-pwa-192`, pwa192Raw, current.pwaIcon192Url || null)) ?? ""
    : ((await saveTenantLogo(`${tenant.id}-pwa-192`, null, current.pwaIcon192Url || null)), "");
  const pwaIcon512Url = pwa512Raw
    ? (await saveTenantLogo(`${tenant.id}-pwa-512`, pwa512Raw, current.pwaIcon512Url || null)) ?? ""
    : ((await saveTenantLogo(`${tenant.id}-pwa-512`, null, current.pwaIcon512Url || null)), "");
  const pwaIconMaskableUrl = maskableRaw
    ? (await saveTenantLogo(`${tenant.id}-pwa-maskable`, maskableRaw, current.pwaIconMaskableUrl || null)) ?? ""
    : ((await saveTenantLogo(`${tenant.id}-pwa-maskable`, null, current.pwaIconMaskableUrl || null)), "");

  const seoSettingsJson = serializePlatformSeo(
    {
      title: String(formData.get("title") ?? "").trim(),
      description: String(formData.get("description") ?? "").trim(),
      keywords: String(formData.get("keywords") ?? "").trim(),
      canonicalUrl,
      siteName: String(formData.get("siteName") ?? "").trim(),
      robotsIndex: String(formData.get("robotsIndex") ?? "1") === "1",
      ogImageUrl,
      appleIconUrl,
      pwaIcon192Url,
      pwaIcon512Url,
      pwaIconMaskableUrl,
      pwaIconBgColor,
      pwaSplashEnabled: current.pwaSplashEnabled,
      pwaSplashTheme: current.pwaSplashTheme,
      pwaSplashTagline: current.pwaSplashTagline,
      twitterHandle,
      twitterCard: String(formData.get("twitterCard") ?? "") === "summary" ? "summary" : "summary_large_image",
      googleVerification,
      metaVerification,
      gtmId,
      ga4Id,
      metaPixelId,
      clarityId,
      jsonLdEnabled: String(formData.get("jsonLdEnabled") ?? "1") === "1",
      jsonLdOrgName: String(formData.get("jsonLdOrgName") ?? "").trim(),
      customMetaTags,
      embedScripts,
    },
    tenant.tradeName || tenant.name,
  );

  await prisma.tenant.update({
    where: { id: tenant.id },
    data: { seoSettingsJson },
  });

  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/plataforma/aparencia");
  revalidatePath("/login");
  revalidatePath("/cadastro");
  revalidatePath("/apresentacao");
  revalidatePath("/app");
  revalidatePath("/manifest.webmanifest");
  return { ok: true as const };
}
