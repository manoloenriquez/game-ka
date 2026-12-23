"use client";
import clsx from "clsx";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, copyText, messageOf } from "@/lib/client";
import type { CoverId } from "@/lib/shared/catalog";
import type { PersonView, Status } from "@/lib/shared/view";
import { Avatar } from "./ui/Avatar";
import { useToast } from "./ui/toast";
import { Button } from "./ui/ui";

type Demo = { slug: string; title: string; cover: CoverId; status: Status; description: string; replies: number; people: PersonView[]; me: string | null };

export function DemoHub({ hangouts }: { hangouts: Demo[] }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (id: string, fn: () => Promise<void>) => {
    setBusy(id);
    try { await fn(); } catch (e) { toast(messageOf(e), "danger"); }
    setBusy(null);
  };
  const play = (slug: string, participantId: string) => run(participantId, async () => {
    await api("/demo", { action: "playAs", slug, participantId });
    router.push(`/h/${slug}`);
  });
  return (
    <>
      <ul className="mt-10 grid gap-6 lg:grid-cols-3">
        {hangouts.map((h) => {
          const host = h.people.find((p) => p.isOrganizer)!;
          return (
            <li key={h.slug} className="flex flex-col overflow-hidden rounded-[36px] bg-paper">
              <img src={`/covers/${h.cover}.svg`} alt="" className="aspect-16/10 w-full object-cover" />
              <div className="flex flex-1 flex-col p-6">
                <h2 className="text-3xl">{h.title}</h2>
                <p className="mt-2 text-soft">{h.status === "finalized" ? "The plan is final and people are confirming." : `${h.replies} of ${h.people.length} replied. Voting is on.`}</p>
                <Button size="lg" className="mt-5" busy={busy === host.id} disabled={busy !== null} onClick={() => play(h.slug, host.id)}>Play as {host.name}, the host</Button>
                <p className="mt-5 font-bold" id={`${h.slug}-friends`}>Or play as a friend</p>
                <ul aria-labelledby={`${h.slug}-friends`} className="mt-2 flex flex-wrap gap-1.5">
                  {h.people.filter((p) => !p.isOrganizer).map((p) => (
                    <li key={p.id}><button type="button" disabled={busy !== null} onClick={() => play(h.slug, p.id)} aria-label={`Play as ${p.name}`}
                      className={clsx("press flex min-h-11 items-center gap-1.5 rounded-full py-1 pr-3 pl-1 font-semibold disabled:opacity-50", h.me === p.id ? "bg-lime" : "bg-cream")}><Avatar value={p.avatar} size={34} />{p.name}</button></li>
                  ))}
                </ul>
                <Button tone="ghost" className="mt-4 self-start px-0!" onClick={async () => toast((await copyText(`${window.location.origin}/h/${h.slug}`)) ? "Invite link copied" : "Your browser blocked copying")}>Copy invite link</Button>
              </div>
            </li>
          );
        })}
      </ul>
      <section className="mt-12 grid gap-6 rounded-[36px] bg-purple-soft p-6 sm:p-9 lg:grid-cols-[1.4fr_1fr] lg:items-center">
        <div>
          <h2 className="text-3xl">Watch it sync between two people</h2>
          <p className="mt-2 text-lg">Play as the host here. Then open this page in a private window or another browser and play as a friend. Vote or change an answer there and it shows up here right away.</p>
        </div>
        <Button tone="ink" size="lg" busy={busy === "reset"} disabled={busy !== null} onClick={() => run("reset", async () => { await api("/demo", { action: "reset" }); router.refresh(); toast("Demo reset. Fresh dates, fresh answers", "lime"); })}>Reset the demo</Button>
      </section>
    </>
  );
}
