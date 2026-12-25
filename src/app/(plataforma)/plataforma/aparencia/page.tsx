import { requirePlatformAdmin } from "@/lib/tenant";
import { AppearanceBoard } from "@/components/plataforma/appearance-board";
import { PlatformLandingBoard } from "@/components/plataforma/platform-landing-board";
import { PlatformSeoBoard } from "@/components/plataforma/platform-seo-board";
import { loadPlatformSeo, loadSystemBrand } from "@/lib/load-system-brand";
import { defaultHqLanding, parseLandingFeatures, resolveHqLanding } from "@/lib/partners";

export default async function PlataformaAparenciaPage() {
  const { tenant } = await requirePlatformAdmin();
  const [brand, seo] = await Promise.all([loadSystemBrand(), loadPlatformSeo()]);
  const defaults = defaultHqLanding(brand.name);
  const copy = resolveHqLanding(brand.name, {
    kicker: tenant.landingKicker,
    headline: tenant.landingHeadline,
    text: tenant.landingText,
    cta: tenant.landingCta,
    features: tenant.landingFeatures,
  });
  const savedFeatures = parseLandingFeatures(tenant.landingFeatures);

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        <a
          href="#identidade"
          className="rounded-xl border border-line bg-white px-3.5 py-1.5 text-xs font-medium text-ink hover:border-wine hover:text-wine"
        >
          Identidade, Logos e Favicon
        </a>
        <a
          href="#seo"
          className="rounded-xl border border-line bg-white px-3.5 py-1.5 text-xs font-medium text-ink hover:border-wine hover:text-wine"
        >
          SEO, Tags, Ícones e Incorporações
        </a>
        <a
          href="#landing"
          className="rounded-xl border border-line bg-white px-3.5 py-1.5 text-xs font-medium text-ink hover:border-wine hover:text-wine"
        >
          Página Inicial (Landing)
        </a>
      </div>

      <section id="identidade">
        <AppearanceBoard
          brandName={brand.name}
          logoUrl={brand.logoUrl}
          logoDarkUrl={brand.logoDarkUrl || ""}
          faviconUrl={brand.faviconUrl || ""}
          appleIconUrl={seo.appleIconUrl || ""}
          pwaIcon192Url={seo.pwaIcon192Url || ""}
          pwaIcon512Url={seo.pwaIcon512Url || ""}
          pwaIconMaskableUrl={seo.pwaIconMaskableUrl || ""}
          pwaIconBgColor={seo.pwaIconBgColor || "#ffffff"}
          pwaSplashEnabled={seo.pwaSplashEnabled}
          pwaSplashTheme={seo.pwaSplashTheme}
          pwaSplashTagline={seo.pwaSplashTagline}
          primary={brand.primary}
        />
      </section>

      <section id="seo">
        <PlatformSeoBoard initial={seo} brandName={brand.name} />
      </section>

      <section id="landing">
        <PlatformLandingBoard
          kicker={tenant.landingKicker || copy.kicker}
          headline={tenant.landingHeadline || copy.headline}
          text={tenant.landingText || copy.text}
          cta={tenant.landingCta || copy.cta}
          imageUrl={tenant.landingImageUrl || ""}
          features={savedFeatures.length ? savedFeatures : defaults.features}
        />
      </section>
    </div>
  );
}
