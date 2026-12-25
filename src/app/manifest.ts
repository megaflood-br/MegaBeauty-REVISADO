import type { MetadataRoute } from "next";
import { loadPlatformManifestData } from "@/lib/load-system-brand";
import { buildPwaManifestIcons, manifestShortName } from "@/lib/pwa-manifest";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const data = await loadPlatformManifestData();
  const icons = buildPwaManifestIcons(data);

  return {
    id: "/",
    name: `${data.name} App`,
    short_name: manifestShortName(data.name),
    description: data.description,
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: data.pwaIconBgColor || "#ffffff",
    theme_color: data.primary,
    lang: "pt-BR",
    categories: ["business", "productivity"],
    icons,
  };
}
