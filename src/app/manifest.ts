import type { MetadataRoute } from "next";
import { loadPlatformManifestData } from "@/lib/load-system-brand";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const data = await loadPlatformManifestData();
  const customIcon = data.appleIconUrl || data.faviconUrl;
  return {
    name: `${data.name} App`,
    short_name: data.name,
    description: data.description,
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: data.primary,
    lang: "pt-BR",
    categories: ["business", "productivity"],
    icons: customIcon
      ? [
          { src: customIcon, sizes: "192x192", type: "image/png" },
          { src: customIcon, sizes: "512x512", type: "image/png" },
          { src: "/icons/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ]
      : [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
  };
}
