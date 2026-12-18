import type { Metadata } from "next";
import { PitchHub } from "@/components/pitch/pitch-deck";
import { loadPlatformBrandName } from "@/lib/load-system-brand";

export async function generateMetadata(): Promise<Metadata> {
  const brandName = await loadPlatformBrandName();
  return {
    title: `Apresentações ${brandName}`,
    description: "Três apresentações: salão, fornecedor de produtos e influenciador parceiro.",
  };
}

export default async function PitchHubPage() {
  const brandName = await loadPlatformBrandName();
  return <PitchHub brandName={brandName} />;
}
