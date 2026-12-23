"use client";
import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import type { PlanView } from "@/lib/engine/types";
import { areaName } from "@/lib/shared/catalog";
import { clockRange, peso, planDay } from "@/lib/shared/time";
import { Button } from "../ui/ui";

const LOOK = {
  best: { card: "bg-purple text-cream", tag: "bg-lime text-ink", rule: "border-cream/25", quiet: "text-cream/85", chip: "bg-cream/15" },
  affordable: { card: "bg-lime text-ink", tag: "bg-ink text-cream", rule: "border-ink/20", quiet: "text-ink/80", chip: "bg-ink/10" },
  popular: { card: "bg-pink text-ink", tag: "bg-ink text-cream", rule: "border-ink/20", quiet: "text-ink/80", chip: "bg-ink/10" },
  plain: { card: "bg-paper text-ink", tag: "bg-orange text-ink", rule: "border-line", quiet: "text-soft", chip: "bg-cream" },
} as const;

export const bandText = (a: { low: number; high: number; of: number }) =>
  a.high === 0 ? `None of ${a.of}` : a.low === a.high ? `${a.high} of ${a.of}` : `${a.low || "Up to"}${a.low ? " to" : ""} ${a.high} of ${a.of}`;

const CONFIDENCE = { high: "Most of the group replied", medium: "Some replies are still missing", low: "Early read, few replies so far" } as const;

export function PlanCard({ plan, joined, votes, interested, myVote, iAmInterested, canVote, onVote, onInterest, onFinalize, busy }: {
  plan: PlanView; joined: number; votes: number; interested: number; myVote: boolean; iAmInterested: boolean; canVote: boolean; busy: boolean;
  onVote: () => void; onInterest: () => void; onFinalize?: () => void;
}) {
  const kind = plan.kinds[0]!;
  const look = LOOK[kind === "best" || kind === "affordable" || kind === "popular" ? kind : "plain"];
  const extra = kind === "best" && (plan.kinds.includes("affordable") && plan.kinds.includes("popular") ? "Also the cheapest and the crowd favorite"
    : plan.kinds.includes("affordable") ? "Also the cheapest" : plan.kinds.includes("popular") ? "Also the crowd favorite" : "");
  return (
    <motion.article layout="position" transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }} className={clsx("rounded-[32px] p-5 sm:p-7", look.card)} data-plan={plan.key} data-testid="plan">
      <div className="flex items-start justify-between gap-3">
        <span className={clsx("rounded-full px-3.5 py-1.5 font-bold", look.tag)}>{plan.label}</span>
        <span className="text-right leading-tight"><span className="font-display text-3xl">{plan.score}</span><span className={clsx("block text-sm font-semibold", look.quiet)}>match</span></span>
      </div>
      <h3 className="mt-3 text-[clamp(2rem,8vw,2.8rem)]">{plan.name}</h3>
      {extra && <p className="mt-1 font-semibold">{extra}</p>}
      <dl className={clsx("mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t-2 pt-4 text-[17px]", look.rule)}>
        <Fact quiet={look.quiet} term="When">{planDay(plan, "short")}<br />{clockRange(plan.start, plan.end)}</Fact>
        <Fact quiet={look.quiet} term="Where">{plan.venue || areaName(plan.area)}{plan.venue && <><br />{areaName(plan.area)}</>}</Fact>
        <Fact quiet={look.quiet} term="Who can make it">{bandText(plan.attendance)}</Fact>
        <Fact quiet={look.quiet} term="Cost each">{plan.cost ? `About ${peso(plan.cost)}` : "Free"}</Fact>
      </dl>
      <ul className="mt-4 flex flex-wrap gap-2 text-[15px] font-semibold">
        {plan.highlights.map((h) => <li key={h} className={clsx("rounded-2xl px-3 py-1.5", look.chip)}>{h}</li>)}
      </ul>
      {plan.tradeoffs.length > 0 && (
        <ul className={clsx("mt-3 grid gap-1 text-[16px]", look.quiet)} aria-label="Tradeoffs">
          {plan.tradeoffs.map((t) => <li key={t} className="flex gap-2"><span aria-hidden>−</span>{t}</li>)}
        </ul>
      )}
      <p className={clsx("mt-3 text-[15px]", look.quiet)}>{plan.attendance.of >= joined ? "Everyone who joined has replied" : CONFIDENCE[plan.confidence]}.</p>

      <div className={clsx("mt-5 border-t-2 pt-5 sm:flex sm:items-center sm:gap-3", look.rule)}>
        <p className="mr-auto text-lg font-bold" aria-live="polite">
          <span className="relative inline-grid overflow-hidden align-bottom">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span key={votes} initial={{ y: "100%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "-100%", opacity: 0 }} transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}>{votes}</motion.span>
            </AnimatePresence>
          </span>{" "}
          {votes === 1 ? "vote" : "votes"}{interested > 0 && <span className={clsx("font-medium", look.quiet)}>, {interested} interested</span>}
        </p>
        {canVote && (
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-0 sm:flex">
            <button type="button" aria-pressed={iAmInterested} disabled={busy} onClick={onInterest} className={clsx("press min-h-12 rounded-full border-2 px-4 font-bold", iAmInterested ? "border-current" : clsx("border-transparent", look.chip))}>
              {iAmInterested ? "Interested ✓" : "Interested"}
            </button>
            <button type="button" aria-pressed={myVote} disabled={busy} onClick={onVote} className={clsx("press min-h-12 rounded-full px-5 font-bold", myVote ? "bg-ink text-cream" : "bg-orange text-ink")}>
              {myVote ? "Your vote ✓" : "Vote for this"}
            </button>
          </div>
        )}
      </div>
      {onFinalize && <Button tone={kind === "best" ? "lime" : "ink"} size="lg" className="mt-4 w-full" onClick={onFinalize}>Make this the plan</Button>}
    </motion.article>
  );
}

const Fact = ({ term, quiet, children }: { term: string; quiet: string; children: React.ReactNode }) => (
  <div><dt className={clsx("text-[15px]", quiet)}>{term}</dt><dd className="leading-snug font-bold">{children}</dd></div>
);
