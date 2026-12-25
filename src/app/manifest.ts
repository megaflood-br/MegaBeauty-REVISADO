import type { MetadataRoute } from "next";
import { loadPlatformManifestData } from "@/lib/load-system-brand";
import {
  buildPwaManifestIcons,
  manifestShortName,
  resolveSplashBackgroundColor,
} from "@/lib/pwa-manifest";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const data = await loadPlatformManifestData();
  const icons = buildPwaManifestIcons(data);
  const backgroundColor = data.pwaSplashEnabled
    ? resolveSplashBackgroundColor({
        theme: data.pwaSplashTheme,
        primary: data.primary,
        iconBgColor: data.pwaIconBgColor,
      })
    : data.pwaIconBgColor || "#ffffff";

  return {
    id: "/",
    name: `${data.name} App`,
    short_name: manifestShortName(data.name),
    description: data.description,
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: backgroundColor,
    theme_color: data.primary,
    lang: "pt-BR",
    categories: ["business", "productivity"],
    icons,
  };
}
