import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoHub } from "@/components/DemoHub";
import { Logo } from "@/components/ui/Logo";
import { getDb } from "@/lib/server/db";
import { DEMOS, demoEnabled, ensureDemos } from "@/lib/server/demo";
import { getView } from "@/lib/server/hangouts";
import { currentSession } from "@/lib/server/session";

export const metadata: Metadata = { title: "Try the demo" };
export const dynamic = "force-dynamic";

export default async function DemoPage() {
  if (!demoEnabled()) notFound();
  const db = await getDb();
  await ensureDemos(db);
  const session = await currentSession();
  const views = await Promise.all(DEMOS.map((d) => getView(db, d.slug, session)));
  return (
    <main className="mx-auto max-w-6xl px-5 pt-5 pb-20 sm:px-8">
      <Logo />
      <h1 className="mt-12 text-[clamp(3rem,13vw,6rem)]">Step into a barkada</h1>
      <p className="mt-4 max-w-2xl text-xl text-soft">Three made-up groups with real answers behind them. Play as the host or as a friend. Everything works, and nothing you do here matters. Prices are only examples.</p>
      <DemoHub hangouts={views.map((v) => ({ slug: v.slug, title: v.title, cover: v.cover, status: v.status, description: v.description, replies: v.replies, people: v.people, me: v.me?.id ?? null }))} />
    </main>
  );
}
