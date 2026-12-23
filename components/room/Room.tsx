"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { api, messageOf } from "@/lib/client";
import { areaName, NEEDS } from "@/lib/shared/catalog";
import type { Avatar as A } from "@/lib/shared/schemas";
import { dayShort, durationLabel, formatInstant, peso } from "@/lib/shared/time";
import type { HangoutView } from "@/lib/shared/view";
import { Avatar, AvatarStack } from "../ui/Avatar";
import { Bunting } from "../ui/Bunting";
import { Logo } from "../ui/Logo";
import { useToast } from "../ui/toast";
import { Button, Sheet } from "../ui/ui";
import { buttonClass } from "../ui/button-class";
import { Confetti, FinalPlan } from "./FinalPlan";
import { FinalizeSheet, type FinalizeTarget } from "./FinalizeSheet";
import { Heatmap } from "./Heatmap";
import { JoinForm } from "./JoinForm";
import { LiveBadge } from "./LiveBadge";
import { PlanCard, bandText } from "./PlanCard";
import { ShareSheet } from "./ShareSheet";
import { useHangout } from "./useHangout";

export function Room({ initial, avatar, fresh }: { initial: HangoutView; avatar: A; fresh: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [celebrate, setCelebrate] = useState(false);
  const announce = useCallback((prev: HangoutView, next: HangoutView) => {
    if (next.status !== prev.status) {
      if (next.status === "finalized") { setCelebrate(true); return toast("Tuloy na! The plan is final", "lime"); }
      if (next.status === "cancelled") return toast("The host cancelled this hangout");
      if (next.status === "closed") return toast("Replies are closed. Time to vote");
      return toast("Planning is open again");
    }
    const joined = next.people.filter((p) => p.id !== next.me?.id && !prev.people.some((x) => x.id === p.id));
    if (joined.length) return toast(joined.length === 1 ? `${joined[0]!.name} joined` : `${joined.length} people joined`);
    if (next.final && prev.final && next.final.going.length > prev.final.going.length) {
      const who = next.final.going.find((p) => !prev.final!.going.some((x) => x.id === p.id));
      if (who && who.id !== next.me?.id) return toast(`${who.name} is going!`);
    }
    if (next.replies > prev.replies && Boolean(next.me?.prefs) === Boolean(prev.me?.prefs)) return toast("New reply in. Plans updated");
    if (next.results && prev.results && next.results.votesCast > prev.results.votesCast && next.me?.vote === prev.me?.vote) toast("New vote in");
  }, [toast]);
  const { view: v, link, refresh } = useHangout(initial, announce);
  const [sharing, setSharing] = useState(fresh);
  const [editMe, setEditMe] = useState(false);
  const [target, setTarget] = useState<FinalizeTarget | null>(null);
  const [busy, setBusy] = useState(false);

  /** Sends a change, then always reloads: on failure the screen shows what's really saved. */
  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try { await fn(); } catch (e) { toast(messageOf(e), "danger"); }
    await refresh().catch(() => {});
    setBusy(false);
  };
  const base = `/hangouts/${v.slug}`;
  const planning = v.status === "open" || v.status === "closed";
  const board = v.results?.board;

  const header = (
    <header className="relative">
      <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-4">
        <Logo />
        <LiveBadge link={link} />
      </div>
      <img src={`/covers/${v.cover}.svg`} alt="" className="h-[clamp(9rem,min(60vw,42svh),20rem)] w-full rounded-b-[36px] object-cover lg:h-[min(20rem,42svh)] lg:rounded-[36px]" />
    </header>
  );
  const intro = (
    <div>
      <h1 className="text-[clamp(2.5rem,11vw,4rem)]">{v.title}</h1>
      <p className="mt-2 text-lg text-soft">Hosted by {v.hostName}{v.area !== "tbd" && `, around ${areaName(v.area)}`}</p>
      {v.description && <p className="mt-3 text-lg whitespace-pre-line">{v.description}</p>}
    </div>
  );

  if (!v.me && !v.organizer) {
    const joinable = v.status !== "cancelled";
    return (
      <div className="mx-auto max-w-5xl lg:p-6">
        {header}
        <main className="grid grid-cols-1 gap-10 px-5 pt-7 pb-16 lg:grid-cols-2">
          <div className="grid min-w-0 grid-cols-1 content-start gap-7">
            {intro}
            {v.people.length > 0 && <div className="flex items-center gap-3"><AvatarStack people={v.people} max={5} /><p className="text-soft">{v.people.length} in so far</p></div>}
            {!v.final && joinable && (
              <div>
                <h2 className="text-2xl">On the table</h2>
                <ul className="mt-3 divide-y-2 divide-line">
                  {v.activities.map((a) => <li key={a.id} className="flex items-baseline justify-between gap-4 py-3"><span><span className="font-bold">{a.name}</span><span className="block text-soft">{durationLabel(a.durationMin)}, {a.areas.map(areaName).join(" or ")}</span></span><span className="font-bold">{peso(a.cost)}</span></li>)}
                </ul>
                <p className="mt-3 text-soft">{v.dates.map(dayShort).join(", ")}</p>
              </div>
            )}
            {v.final && <FinalPlan view={v} busy={busy} onRsvp={() => {}} />}
          </div>
          {joinable ? (
            <section aria-labelledby="join" className="min-w-0 self-start rounded-[36px] bg-purple-soft p-6 sm:p-8">
              <h2 id="join" className="text-5xl">Game ka?</h2>
              <p className="mt-2 mb-6">{v.final ? "Join to confirm if you're going." : "No account needed. Your answers stay private, even from the host."}</p>
              <JoinForm slug={v.slug} avatar={avatar} onDone={async () => { if (v.repliesOpen) router.push(`/h/${v.slug}/reply`); else await refresh(); }} />
            </section>
          ) : <Cancelled host={v.hostName} />}
        </main>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl lg:p-6">
      {celebrate && <Confetti />}
      {header}
      <main className="grid grid-cols-1 gap-10 px-5 pt-7 pb-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] lg:grid-rows-[auto_1fr] lg:gap-x-14">
        <div className="grid content-start gap-7">
          {intro}
          {v.organizer && (
            <div className="flex flex-wrap items-center gap-3 rounded-card bg-orange-soft p-4">
              <p className="mr-auto font-bold">You&apos;re the organizer</p>
              {!v.me && v.status !== "cancelled" && <Button tone="paper" onClick={() => setEditMe(true)}>Join in too</Button>}
              <Link href={`/h/${v.slug}/manage`} className={buttonClass("ink")}>Manage</Link>
            </div>
          )}
          {v.status !== "cancelled" && (
            <section aria-label="Replies" className="rounded-[32px] bg-paper p-5">
              <Bunting total={v.people.length} filled={v.replies} className="w-full" />
              <p className="mt-1 font-display text-3xl" data-testid="replies">{v.replies} of {v.people.length} replied</p>
              <p className="mt-1 text-soft">
                {v.status === "finalized" ? "Planning is done." : v.repliesOpen ? (v.deadlineAt ? `Reply by ${formatInstant(v.deadlineAt)}` : "Each reply hangs a flag.") : "Replies are closed. Voting is still open."}
              </p>
              {v.me && v.repliesOpen && (
                v.me.prefs && !v.me.needsUpdate
                  ? <Link href={`/h/${v.slug}/reply`} className={buttonClass("paper", "md", "mt-4 w-full")}>Edit my answers</Link>
                  : <><Link href={`/h/${v.slug}/reply`} className={buttonClass("orange", "lg", "mt-4 w-full")}>{v.me.prefs ? "Answer the new options" : "Add my answers"}</Link>
                      <p className="mt-2 text-center text-[15px] text-soft">{v.me.prefs ? "The host changed the options since you replied." : "Takes about a minute. Only you see them."}</p></>
              )}
              <Button tone="ink" className="mt-3 w-full" onClick={() => setSharing(true)}>Invite friends</Button>
            </section>
          )}
        </div>

        <div className="grid min-w-0 content-start gap-12 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {v.status === "cancelled" && <Cancelled host={v.hostName} />}
          {v.final && <FinalPlan view={v} busy={busy} onRsvp={(status) => act(() => api(`${base}/rsvp`, { status, finalizedAt: v.final!.finalizedAt }))} />}
          {planning && board && (
            <section aria-labelledby="plans">
              <h2 id="plans" className="text-4xl">Plans that work</h2>
              {board.state === "waiting" && (
                <Empty avatar={{ id: "taho", color: "sky" }} title={board.needed === 1 ? "1 more reply to go" : `${board.needed} more replies to go`}>
                  Plans show up once 3 people have answered. That way, nobody&apos;s answers can be singled out.
                </Empty>
              )}
              {board.state === "no-options" && <Empty avatar={{ id: "tarsier", color: "mango" }} title="All the dates have passed">{v.organizer ? "Add new dates from Manage to keep planning." : "Ask the host to add new dates."}</Empty>}
              {board.state === "impossible" && (
                <Empty avatar={{ id: "itlog", color: "pink" }} title="Nothing fits enough people yet">
                  No option reaches the {v.minAttendance}-person minimum. {v.organizer ? "Try another date, a shorter activity or a lower price, or lower the bar by picking the closest plan." : "The host can add dates or cheaper options."}
                </Empty>
              )}
              {board.state === "ready" && <p className="mt-2 text-lg text-soft">{board.belowMinimum ? `An early read. This hangout needs at least ${v.minAttendance} people, and only ${v.replies} replied so far.` : "Worked out from everyone's private answers. Votes are a show of interest, not a commitment."}</p>}
              {(board.state === "ready" || (board.state === "impossible" && board.closest)) && (
                <div className="mt-5 grid gap-5">
                  {(board.state === "ready" ? board.plans : [board.closest!]).map((p) => (
                    <PlanCard key={p.key} plan={p} joined={v.people.length} busy={busy} canVote={Boolean(v.me)}
                      votes={v.results!.votes[p.key] ?? 0} interested={v.results!.interested[p.key] ?? 0}
                      myVote={v.me?.vote === p.key} iAmInterested={v.me?.interested.includes(p.key) ?? false}
                      onVote={() => act(() => api(`${base}/vote`, { planKey: v.me?.vote === p.key ? null : p.key }))}
                      onInterest={() => act(() => api(`${base}/interest`, { planKey: p.key, interested: !v.me?.interested.includes(p.key) }))}
                      onFinalize={v.organizer ? () => setTarget(p) : undefined} />
                  ))}
                </div>
              )}
              {(board.state === "ready" || board.state === "impossible") && board.suggestions.length > 0 && (
                <div className="mt-8 rounded-[32px] bg-mango p-6">
                  <h3 className="text-2xl">What would change things</h3>
                  <ul className="mt-3 divide-y-2 divide-ink/15">
                    {board.suggestions.map((s) => <li key={s.text} className="py-3 last:pb-0"><p className="text-lg leading-snug font-semibold">{s.text}</p><p className="mt-0.5">{bandText(s.after)} can make it, instead of {bandText(s.before).toLowerCase()}</p></li>)}
                  </ul>
                </div>
              )}
            </section>
          )}
          {planning && v.results && (
            <section aria-labelledby="when">
              <h2 id="when" className="mb-4 text-4xl">When people are free</h2>
              {v.results.heatmap ? <Heatmap dates={v.dates} windows={v.windows} data={v.results.heatmap} joined={v.people.length} />
                : <p className="rounded-card border-2 border-dashed border-line p-6 text-soft">The map opens after 3 replies. So far, {v.replies === 0 ? "nobody has" : v.replies === 1 ? "1 person has" : `${v.replies} people have`} answered.</p>}
            </section>
          )}
          {v.organizer && planning && (v.organizer.sharedNeeds.length > 0 || v.organizer.sharedNotes.length > 0) && (
            <section aria-labelledby="needs" className="rounded-[32px] bg-paper p-6">
              <h2 id="needs" className="text-2xl">Check with the venue</h2>
              <p className="mt-1 text-soft">Shared with the organizers, without names.</p>
              <ul className="mt-3 list-disc pl-5">{v.organizer.sharedNeeds.map((n) => <li key={n} className="font-semibold">{NEEDS[n]}</li>)}{v.organizer.sharedNotes.map((n) => <li key={n}>&ldquo;{n}&rdquo;</li>)}</ul>
            </section>
          )}
        </div>

        <section aria-label="People">
          <h2 className="mb-3 text-2xl">Who&apos;s in</h2>
          <ul className="flex flex-wrap gap-2">
            {v.people.map((p) => (
              <li key={p.id} className="flex items-center gap-2 rounded-full bg-paper py-1.5 pr-4 pl-1.5">
                <Avatar value={p.avatar} size={36} /><span className="font-semibold">{p.name}{p.id === v.me?.id && " (you)"}{p.isOrganizer && <span className="block text-[13px] leading-none font-medium text-soft">host</span>}</span>
              </li>
            ))}
          </ul>
          {v.me && <Button tone="ghost" className="mt-2 px-1!" onClick={() => setEditMe(true)}>Edit my profile</Button>}
        </section>
      </main>
      <ShareSheet open={sharing} onClose={() => { setSharing(false); if (fresh) router.replace(`/h/${v.slug}`, { scroll: false }); }} slug={v.slug} title={v.title} fresh={fresh} />
      <FinalizeSheet target={target} slug={v.slug} planRev={v.planRev} onClose={() => setTarget(null)} onDone={refresh} />
        <Sheet open={editMe} onClose={() => setEditMe(false)} title="Your profile">
          <JoinForm slug={v.slug} name={v.me?.name} avatar={v.me?.avatar ?? avatar} label={v.me ? "Save" : "Join"} onDone={async () => { await refresh(); setEditMe(false); }} />
          {v.me && !v.people.find((p) => p.id === v.me!.id)?.isOrganizer && (
            <Button tone="danger" className="mt-4 w-full" busy={busy} onClick={() => act(async () => { await api(base, {}, "DELETE"); setEditMe(false); })}>Leave and erase my answers</Button>
          )}
        </Sheet>
    </div>
  );
}

const Empty = ({ avatar, title, children }: { avatar: A; title: string; children: React.ReactNode }) => (
  <div className="mt-5 flex items-center gap-5 rounded-[32px] bg-paper p-6">
    <Avatar value={avatar} size={84} />
    <div><h3 className="text-2xl">{title}</h3><p className="mt-1.5 text-soft">{children}</p></div>
  </div>
);
const Cancelled = ({ host }: { host: string }) => (
  <div className="rounded-[32px] bg-paper p-7 text-center">
    <Avatar value={{ id: "siopao", color: "pink" }} size={96} className="mx-auto" />
    <h2 className="mt-4 text-4xl">Drawing na naman?</h2>
    <p className="mt-2 text-lg text-soft">{host} cancelled this hangout. Next time, tuloy na.</p>
    <Link href="/new" className={buttonClass("orange", "lg", "mt-6")}>Plan a new one</Link>
  </div>
);
