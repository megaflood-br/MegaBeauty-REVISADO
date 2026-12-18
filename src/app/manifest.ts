import type { MetadataRoute } from "next";
import { loadPlatformBrandName } from "@/lib/load-system-brand";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const brandName = await loadPlatformBrandName();
  return {
    name: `${brandName} App`,
    short_name: brandName,
    description: "Agenda, comandas, comissões, estoque e WhatsApp para salões de beleza.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ff0447",
    lang: "pt-BR",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
