import { describe, expect, it } from "vitest";
import {
  buildPwaManifestIcons,
  iconMimeFromUrl,
  manifestShortName,
  manifestVersionTag,
  resolveSplashBackgroundColor,
} from "@/lib/pwa-manifest";
import { parsePlatformSeo, serializePlatformSeo } from "@/lib/platform-seo";

describe("PWA manifest e ícones personalizáveis", () => {
  it("usa o pacote completo de ícones (192, 512 e maskable) sem vazar o ícone estático antigo", () => {
    const icons = buildPwaManifestIcons({
      pwaIcon192Url: "/uploads/logo/hq-pwa-192/abc123.png",
      pwaIcon512Url: "/uploads/logo/hq-pwa-512/def456.png",
      pwaIconMaskableUrl: "/uploads/logo/hq-pwa-maskable/ghi789.png",
    });

    expect(icons).toEqual([
      {
        src: "/uploads/logo/hq-pwa-192/abc123.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/uploads/logo/hq-pwa-512/def456.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/uploads/logo/hq-pwa-maskable/ghi789.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ]);
    expect(icons.some((item) => item.src.includes("/icons/icon-512-maskable.png"))).toBe(false);
  });

  it("nunca mistura o ícone maskable antigo quando existe apenas favicon ou appleIcon legado", () => {
    const icons = buildPwaManifestIcons({
      faviconUrl: "/uploads/logo/hq-favicon/novo.jpg",
    });

    expect(icons).toEqual([
      { src: "/uploads/logo/hq-favicon/novo.jpg", sizes: "192x192", type: "image/jpeg", purpose: "any" },
      { src: "/uploads/logo/hq-favicon/novo.jpg", sizes: "512x512", type: "image/jpeg", purpose: "any" },
    ]);
    expect(icons.some((item) => item.src.includes("/icons/"))).toBe(false);
  });

  it("usa ícones padrão da plataforma quando nenhum ícone customizado está configurado", () => {
    const icons = buildPwaManifestIcons({});
    expect(icons).toHaveLength(3);
    expect(icons[0]).toMatchObject({ src: "/icons/icon-192.png", purpose: "any" });
    expect(icons[1]).toMatchObject({ src: "/icons/icon-512.png", purpose: "any" });
    expect(icons[2]).toMatchObject({ src: "/icons/icon-512-maskable.png", purpose: "maskable" });
  });

  it("mantém short_name com até 12 caracteres, MIME preciso e hash de versão sensível a mudanças", () => {
    expect(manifestShortName("Floody")).toBe("Floody");
    expect(manifestShortName("Studio Beleza Premium").length).toBeLessThanOrEqual(12);
    expect(iconMimeFromUrl("/uploads/a.png?v=1")).toBe("image/png");
    expect(iconMimeFromUrl("/uploads/a.webp")).toBe("image/webp");
    expect(iconMimeFromUrl("/uploads/a.jpg")).toBe("image/jpeg");

    const v1 = manifestVersionTag({ name: "Floody", pwaIcon512Url: "/uploads/a.png" });
    const v2 = manifestVersionTag({ name: "Floody", pwaIcon512Url: "/uploads/b.png" });
    expect(v1).not.toBe(v2);
  });

  it("serializa e sanitiza os campos de ícones PWA no JSON de SEO", () => {
    const raw = serializePlatformSeo(
      {
        appleIconUrl: "/uploads/logo/hq-apple-icon/a.png",
        pwaIcon192Url: "/uploads/logo/hq-pwa-192/b.png",
        pwaIcon512Url: "/uploads/logo/hq-pwa-512/c.png",
        pwaIconMaskableUrl: "/uploads/logo/hq-pwa-maskable/d.png",
        pwaIconBgColor: "#0F172A",
      },
      "Floody",
    );
    const parsed = parsePlatformSeo(raw, "Floody");
    expect(parsed.appleIconUrl).toBe("/uploads/logo/hq-apple-icon/a.png");
    expect(parsed.pwaIcon192Url).toBe("/uploads/logo/hq-pwa-192/b.png");
    expect(parsed.pwaIcon512Url).toBe("/uploads/logo/hq-pwa-512/c.png");
    expect(parsed.pwaIconMaskableUrl).toBe("/uploads/logo/hq-pwa-maskable/d.png");
    expect(parsed.pwaIconBgColor).toBe("#0f172a");

    // Rejects unsafe schemes and invalid hex color
    const unsafe = parsePlatformSeo(
      JSON.stringify({
        pwaIcon192Url: "javascript:alert(1)",
        pwaIconBgColor: "red;background:url(evil)",
        pwaSplashTheme: "invalid",
        pwaSplashTagline: "  <b>Gestão</b> inteligente  ",
      }),
      "Floody",
    );
    expect(unsafe.pwaIcon192Url).toBe("");
    expect(unsafe.pwaIconBgColor).toBe("#ffffff");
    expect(unsafe.pwaSplashTheme).toBe("dark");
    expect(unsafe.pwaSplashTagline).toBe("bGestão/b inteligente");
  });

  it("alinha a cor de fundo do manifest ao tema da splash screen", () => {
    expect(resolveSplashBackgroundColor({ theme: "dark", primary: "#ff0447" })).toBe("#0b1120");
    expect(resolveSplashBackgroundColor({ theme: "brand", primary: "#1d4ed8" })).toBe("#1d4ed8");
    expect(resolveSplashBackgroundColor({ theme: "light", iconBgColor: "#f8fafc" })).toBe("#f8fafc");
  });
});
