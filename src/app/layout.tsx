import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { DM_Sans, Plus_Jakarta_Sans } from "next/font/google";
import { PwaRegister } from "@/components/pwa-register";
import { PwaSplashScreen } from "@/components/pwa-splash-screen";
import { BrandingProvider } from "@/components/branding-provider";
import { brandCssVars, SYSTEM_BRAND_NAME, SYSTEM_FAVICON, SYSTEM_PRIMARY } from "@/lib/branding";
import { loadPlatformSeo, loadSystemBrand } from "@/lib/load-system-brand";
import { buildPlatformJsonLd, serializeSafeJsonLd } from "@/lib/platform-seo";
import { iconMimeFromUrl, manifestVersionTag } from "@/lib/pwa-manifest";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

export async function generateMetadata(): Promise<Metadata> {
  const [brand, seo] = await Promise.all([loadSystemBrand(), loadPlatformSeo()]);
  const title = seo.title || `${brand.name} — CRM e agenda para salões de beleza`;
  const description = seo.description;
  const appName = seo.siteName || brand.name || SYSTEM_BRAND_NAME;

  const otherMeta: Record<string, string> = {};
  if (seo.metaVerification) {
    otherMeta["facebook-domain-verification"] = seo.metaVerification;
  }
  for (const tag of seo.customMetaTags) {
    if (tag.kind === "name") {
      otherMeta[tag.key] = tag.content;
    }
  }

  let metadataBase: URL | undefined;
  if (seo.canonicalUrl) {
    try {
      metadataBase = new URL(seo.canonicalUrl);
    } catch {
      metadataBase = undefined;
    }
  }

  const ogImages = seo.ogImageUrl
    ? [{ url: seo.ogImageUrl, width: 1200, height: 630, alt: title }]
    : undefined;

  const browserIconUrl = brand.faviconUrl || seo.pwaIcon192Url || seo.appleIconUrl || SYSTEM_FAVICON;
  const appleTouchUrl = seo.appleIconUrl || seo.pwaIcon192Url || brand.faviconUrl || "/icons/apple-touch-icon.png";
  const manifestVer = manifestVersionTag({
    name: appName,
    primary: brand.primary,
    faviconUrl: brand.faviconUrl,
    appleIconUrl: seo.appleIconUrl,
    pwaIcon192Url: seo.pwaIcon192Url,
    pwaIcon512Url: seo.pwaIcon512Url,
    pwaIconMaskableUrl: seo.pwaIconMaskableUrl,
    pwaIconBgColor: seo.pwaIconBgColor,
  });

  return {
    ...(metadataBase ? { metadataBase } : {}),
    title,
    description,
    ...(seo.keywords ? { keywords: seo.keywords.split(",").map((k) => k.trim()).filter(Boolean) } : {}),
    ...(seo.canonicalUrl ? { alternates: { canonical: seo.canonicalUrl } } : {}),
    robots: seo.robotsIndex ? { index: true, follow: true } : { index: false, follow: false },
    ...(seo.googleVerification ? { verification: { google: seo.googleVerification } } : {}),
    ...(Object.keys(otherMeta).length ? { other: otherMeta } : {}),
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: appName,
      title,
      description,
      ...(seo.canonicalUrl ? { url: seo.canonicalUrl } : {}),
      ...(ogImages ? { images: ogImages } : {}),
    },
    twitter: {
      card: seo.twitterCard,
      title,
      description,
      ...(seo.twitterHandle ? { site: seo.twitterHandle, creator: seo.twitterHandle } : {}),
      ...(seo.ogImageUrl ? { images: [seo.ogImageUrl] } : {}),
    },
    applicationName: appName,
    manifest: `/manifest.webmanifest?v=${manifestVer}`,
    appleWebApp: {
      capable: true,
      title: appName,
      statusBarStyle: "black-translucent",
    },
    icons: {
      icon: [{ url: browserIconUrl, sizes: "192x192", type: iconMimeFromUrl(browserIconUrl) }],
      shortcut: [browserIconUrl],
      apple: [{ url: appleTouchUrl, sizes: "180x180", type: iconMimeFromUrl(appleTouchUrl) }],
    },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const brand = await loadSystemBrand();
  return {
    width: "device-width",
    initialScale: 1,
    themeColor: brand.primary || SYSTEM_PRIMARY,
    viewportFit: "cover",
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [brand, seo] = await Promise.all([loadSystemBrand(), loadPlatformSeo()]);
  const propertyMetaTags = seo.customMetaTags.filter((tag) => tag.kind === "property");
  const jsonLd = seo.jsonLdEnabled
    ? serializeSafeJsonLd(buildPlatformJsonLd(seo, { name: brand.name, logoUrl: brand.logoUrl }))
    : null;

  const splashIconUrl =
    seo.pwaIcon512Url || seo.appleIconUrl || seo.pwaIcon192Url || brand.faviconUrl || "/icons/icon-512.png";

  return (
    <html lang="pt-BR" className={`${dmSans.variable} ${plusJakarta.variable} h-full antialiased`}>
      <head>
        {propertyMetaTags.map((tag, idx) => (
          <meta key={`${tag.key}-${idx}`} property={tag.key} content={tag.content} />
        ))}
        {jsonLd ? (
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
        ) : null}
        {seo.embedScripts
          .filter((item) => item.placement === "head")
          .map((item, idx) => (
            <Script key={`head-embed-${idx}`} id={`head-embed-${idx}`} src={item.src} strategy="afterInteractive" />
          ))}
      </head>
      <body className={`${dmSans.className} min-h-full bg-cream text-ink`}>
        <style>{`:root{${brandCssVars(brand)}}`}</style>
        <BrandingProvider brand={brand}>
          <PwaSplashScreen
            enabled={seo.pwaSplashEnabled}
            theme={seo.pwaSplashTheme}
            brandName={brand.name}
            tagline={seo.pwaSplashTagline}
            iconUrl={splashIconUrl}
            primaryColor={brand.primary || SYSTEM_PRIMARY}
          />
          {children}
          <PwaRegister />
        </BrandingProvider>

        {seo.gtmId ? (
          <Script id="platform-gtm" strategy="afterInteractive">
            {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(seo.gtmId)});`}
          </Script>
        ) : null}

        {seo.ga4Id ? (
          <>
            <Script
              id="platform-ga4-src"
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(seo.ga4Id)}`}
              strategy="afterInteractive"
            />
            <Script id="platform-ga4-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(seo.ga4Id)});`}
            </Script>
          </>
        ) : null}

        {seo.metaPixelId ? (
          <Script id="platform-meta-pixel" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(seo.metaPixelId)});fbq('track','PageView');`}
          </Script>
        ) : null}

        {seo.clarityId ? (
          <Script id="platform-clarity" strategy="afterInteractive">
            {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script",${JSON.stringify(seo.clarityId)});`}
          </Script>
        ) : null}

        {seo.embedScripts
          .filter((item) => item.placement === "body")
          .map((item, idx) => (
            <Script key={`body-embed-${idx}`} id={`body-embed-${idx}`} src={item.src} strategy="afterInteractive" />
          ))}
      </body>
    </html>
  );
}
