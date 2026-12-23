import type { Metadata } from "next";
import { cache } from "react";
import { Room } from "@/components/room/Room";
import { AVATAR_COLORS, AVATAR_IDS } from "@/lib/shared/catalog";
import { loadPage } from "@/lib/server/page";

export async function generateMetadata({ params }: PageProps<"/h/[slug]">): Promise<Metadata> {
  const v = await load((await params).slug);
  return {
    title: v.title,
    description: v.final ? `Tuloy na! ${v.final.name}. Tap to confirm if you're going.` : `${v.hostName} is asking: game ka? Answer privately, no account needed.`,
    robots: { index: false, follow: false },
  };
}
const load = cache(loadPage);

export default async function HangoutPage({ params, searchParams }: PageProps<"/h/[slug]">) {
  const view = await load((await params).slug);
  const n = view.people.length;
  return <Room initial={view} fresh={(await searchParams).new === "1" && view.organizer !== null} avatar={{ id: AVATAR_IDS[(n * 5) % 12]!, color: AVATAR_COLORS[n % 6]! }} />;
}
