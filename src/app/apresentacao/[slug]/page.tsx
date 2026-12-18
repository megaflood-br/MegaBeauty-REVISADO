import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PitchDeckView } from "@/components/pitch/pitch-deck";
import { loadPlatformBrandName } from "@/lib/load-system-brand";
import { getPitchDeck, pitchDeckSlugs } from "@/lib/pitch-decks";

export function generateStaticParams() {
  return pitchDeckSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const brandName = await loadPlatformBrandName();
  const deck = getPitchDeck((await params).slug, brandName);
  if (!deck) return { title: `Apresentação ${brandName}` };
  return {
    title: `${deck.audience} · Apresentação ${brandName}`,
    description: deck.summary,
  };
}

export default async function PitchDeckPage({ params }: { params: Promise<{ slug: string }> }) {
  const brandName = await loadPlatformBrandName();
  const deck = getPitchDeck((await params).slug, brandName);
  if (!deck) notFound();
  return <PitchDeckView deck={deck} />;
}
