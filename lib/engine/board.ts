import { AREAS } from "../shared/catalog";
import { clock, dayShort, peso, startDay, weekdayLong } from "../shared/time";
import { compare, evaluate, generateCandidates } from "./evaluate";
import { MIN_GROUP, MIN_REPLIES, MIN_REPLIES_FOR_REASONS, band, publicScore, sameBand } from "./privacy";
import type {
  Board, Candidate, Confidence, EngineEvent, Evaluation, PickKind, PlanView, Respondent, Suggestion,
} from "./types";

export type BoardInput = {
  event: EngineEvent;
  people: Respondent[];
  /** Everyone who joined, including those who have not replied. */
  joined: number;
  /** Plans that already have votes stay on the board so nobody's vote disappears. Most votes first. */
  votedKeys?: string[];
};

type Pick = { ev: Evaluation; kinds: PickKind[]; label: string };

export function confidenceOf(replies: number, joined: number): Confidence {
  const rate = joined ? replies / joined : 0;
  if (rate >= 0.8 && replies >= 5) return "high";
  if (rate >= 0.5) return "medium";
  return "low";
}

/** Turns private answers into what the whole group may see. The only exit from the engine. */
export function buildBoard({ event, people, joined, votedKeys = [] }: BoardInput): Board {
  if (people.length < MIN_REPLIES) return { state: "waiting", needed: MIN_REPLIES - people.length };
  const candidates = generateCandidates(event);
  if (!candidates.length) return { state: "no-options" };

  const ranked = candidates.map((c) => evaluate(people, c, event.windows)).sort(compare);
  const byKey = new Map(ranked.map((e) => [e.candidate.key, e]));
  // With fewer replies than the minimum, nothing can pass yet: show an early read and say so.
  const belowMinimum = people.length < event.minAttendance;
  const threshold = Math.max(1, Math.min(event.minAttendance, people.length));
  const eligible = ranked.filter((e) => e.feasible >= threshold);
  const confidence = confidenceOf(people.length, joined);
  const cheapest = Math.min(...eligible.map((e) => e.candidate.activity.cost));
  const view = (p: Pick) => toView(p, people.length, confidence, cheapest);

  if (!eligible.length) {
    const top = ranked[0]!;
    const closest = top.feasible > 0 ? view({ ev: top, kinds: ["closest"], label: "Closest so far" }) : null;
    return { state: "impossible", closest, suggestions: closest ? priceSuggestions(perActivity(ranked), people, event) : [] };
  }

  const picks = choosePicks(eligible);
  for (const key of votedKeys) {
    const ev = byKey.get(key);
    if (ev && !picks.some((p) => p.ev.candidate.key === key)) picks.push({ ev, kinds: ["voted"], label: "Still in the running" });
  }

  return {
    state: "ready",
    belowMinimum,
    plans: picks.map(view),
    suggestions: suggest(picks.map((p) => p.ev), ranked, people, event),
  };
}

/** One entry per activity, each at its own best slot, so the picks are real alternatives. */
function perActivity(ranked: Evaluation[]): Evaluation[] {
  const best = new Map<string, Evaluation>();
  for (const e of ranked) if (!best.has(e.candidate.activity.id)) best.set(e.candidate.activity.id, e);
  return [...best.values()];
}

/** `eligible` must already be ranked. */
export function choosePicks(eligible: Evaluation[]): Pick[] {
  const best = eligible[0]!;
  const picks: Pick[] = [{ ev: best, kinds: ["best"], label: "Best overall" }];
  // "Cheap but only two can come" isn't a useful pick.
  const viable = perActivity(eligible).filter((e) => e.feasible * 2 >= best.feasible);

  const cost = (e: Evaluation) => e.candidate.activity.cost;
  const unused = () => viable.filter((e) => !picks.some((p) => p.ev.candidate.activity.id === e.candidate.activity.id));
  const minCost = Math.min(...viable.map(cost));
  const maxLoves = Math.max(...viable.map((e) => e.loves));

  if (viable.length > 1 && cost(best) === minCost) picks[0]!.kinds.push("affordable");
  if (viable.length > 1 && maxLoves > 0 && best.loves === maxLoves) picks[0]!.kinds.push("popular");

  const affordable = unused().sort((a, b) => cost(a) - cost(b) || compare(a, b))[0];
  if (affordable) {
    picks.push({ ev: affordable, kinds: ["affordable"], label: cost(affordable) === minCost ? "Most affordable" : "Cheapest alternative" });
  }
  const popular = unused().sort((a, b) => b.loves - a.loves || compare(a, b))[0];
  if (popular) {
    const label = popular.loves === maxLoves && maxLoves > 0 ? "Most popular" : popular.loves > 0 ? "Next favorite" : "Another option";
    picks.push({ ev: popular, kinds: ["popular"], label });
  }
  // Too few activities: offer the best slots on other days instead of repeating a plan.
  while (picks.length < 3) {
    const other = eligible.find((e) => e.feasible * 2 >= best.feasible && !picks.some((p) => p.ev.candidate.date === e.candidate.date));
    if (!other) break;
    picks.push({ ev: other, kinds: ["backup"], label: "Another day that works" });
  }
  return picks;
}

function toView({ ev, kinds, label }: Pick, replies: number, confidence: Confidence, cheapest: number): PlanView {
  const { candidate: c } = ev;
  return {
    key: c.key, kinds, label,
    activityId: c.activity.id,
    name: c.activity.name,
    category: c.activity.category,
    area: c.area,
    venue: c.activity.venue,
    date: c.date,
    start: c.start,
    end: c.end,
    cost: c.activity.cost,
    attendance: band(ev.feasible, replies),
    score: publicScore(ev.score),
    confidence,
    ...describe(ev, replies, cheapest),
  };
}

const REASON = {
  budget: "The price is above some people's limits",
  travel: "It's too far for some people",
  end: "It ends too late for some people",
  needs: "Some food or access needs aren't confirmed there yet",
} as const;

function describe(ev: Evaluation, replies: number, cheapest: number): { highlights: string[]; tradeoffs: string[] } {
  const { candidate: c } = ev;
  const highlights: string[] = [];
  const tradeoffs: string[] = [];
  if (band(ev.feasible, replies).high === replies) highlights.push("Works for all or nearly all who replied");
  if (ev.loves >= MIN_GROUP) highlights.push("A favorite in this group");
  if (c.activity.cost === cheapest) highlights.push("Lowest price that works");

  if (ev.feasible < replies) {
    // Availability totals are already on the heatmap. Everything else must affect enough people to be named.
    const named = (Object.keys(REASON) as (keyof typeof REASON)[]).filter(
      (r) => replies >= MIN_REPLIES_FOR_REASONS && ev.blockedBy[r] >= MIN_GROUP,
    );
    if (ev.blockedBy.availability > 0) tradeoffs.push(`Not everyone is free ${weekdayLong(c.date)} at that time`);
    for (const r of named) tradeoffs.push(REASON[r]);
    // Tied to the band, not the exact count: otherwise this line would tell 7 of 8 apart from 8 of 8.
    if (!tradeoffs.length && band(ev.feasible, replies).high < replies) tradeoffs.push("Doesn't fit everyone's limits");
  }
  if (replies >= MIN_REPLIES_FOR_REASONS && ev.stretched >= MIN_GROUP) tradeoffs.push("A stretch for some budgets");
  if (Number.isFinite(cheapest) && c.activity.cost > cheapest) {
    tradeoffs.push(`${peso(c.activity.cost - cheapest)} more each than the cheapest plan that works`);
  }
  if (c.end >= 23 * 60) tradeoffs.push(`Ends at ${clock(c.end)}`);
  if (!AREAS[c.area].metro) tradeoffs.push("Out of town, so sort out rides early");
  return { highlights, tradeoffs: tradeoffs.slice(0, 3) };
}

/* ---------- Counterfactuals: change one thing, re-run the numbers ---------- */

export const PRICE_RUNGS = [0.75, 0.5] as const;

/** Looks for a lower price that would let a group of people (never one or two) join. */
export function priceSuggestions(plans: Evaluation[], people: Respondent[], event: EngineEvent): Suggestion[] {
  if (people.length < MIN_REPLIES_FOR_REASONS) return [];
  const out: Suggestion[] = [];
  const seen = new Set<string>();
  for (const plan of plans) {
    const { activity } = plan.candidate;
    if (seen.has(activity.id) || activity.cost < 200) continue;
    seen.add(activity.id);
    for (const rung of PRICE_RUNGS) {
      const cost = Math.round((activity.cost * rung) / 50) * 50;
      const changed: Candidate = { ...plan.candidate, activity: { ...activity, cost } };
      const after = evaluate(people, changed, event.windows);
      if (after.feasible - plan.feasible < MIN_GROUP) continue;
      out.push({
        type: "price",
        planKey: plan.candidate.key,
        text: `Bringing ${activity.name} down to about ${peso(cost)} would open it up to more people.`,
        before: band(plan.feasible, people.length),
        after: band(after.feasible, people.length),
      });
      break;
    }
  }
  return out;
}

function suggest(plans: Evaluation[], ranked: Evaluation[], people: Respondent[], event: EngineEvent): Suggestion[] {
  const n = people.length;
  const out: Suggestion[] = [];
  const same = (a: Candidate, b: Candidate, ...fields: ("date" | "start" | "area")[]) =>
    a.activity.id === b.activity.id && fields.every((f) => a[f] === b[f]);

  // Improvements: a plan on the board that would do better on another day or with an earlier start.
  for (const plan of plans) {
    const c = plan.candidate;
    const before = band(plan.feasible, n);
    const otherDay = ranked.find((e) => same(e.candidate, c, "start", "area") && e.candidate.date !== c.date);
    if (otherDay && otherDay.feasible > plan.feasible && !sameBand(before, band(otherDay.feasible, n))) {
      out.push({
        type: "date", planKey: c.key, before, after: band(otherDay.feasible, n),
        text: `Moving ${c.activity.name} from ${dayShort(startDay(c))} to ${dayShort(startDay(otherDay.candidate))} improves attendance.`,
      });
    }
    const earlier = ranked.find((e) => same(e.candidate, c, "date", "area") && e.candidate.start < c.start);
    if (earlier && earlier.feasible > plan.feasible && !sameBand(before, band(earlier.feasible, n))) {
      out.push({
        type: "time", planKey: c.key, before, after: band(earlier.feasible, n),
        text: `Starting ${c.activity.name} at ${clock(earlier.candidate.start)} instead of ${clock(c.start)} lets more people join.`,
      });
    }
  }

  // The top plan is already at its best slot, so show what moving it would cost.
  const top = plans[0]!;
  const t = top.candidate;
  const topBand = band(top.feasible, n);
  const nextDay = ranked.find((e) => same(e.candidate, t) && e.candidate.date !== t.date);
  if (nextDay && !sameBand(topBand, band(nextDay.feasible, n))) {
    const next = startDay(nextDay.candidate);
    out.push({
      type: "date", planKey: t.key, before: band(nextDay.feasible, n), after: topBand,
      text: `Keep ${t.activity.name} on ${weekdayLong(startDay(t))}. ${weekdayLong(next) === weekdayLong(startDay(t)) ? dayShort(next) : weekdayLong(next)} is the next best day and fewer can make it.`,
    });
  }
  // Only claimed when it holds for every later start, not just the next one.
  const afterTop = ranked
    .filter((e) => same(e.candidate, t, "date", "area") && e.candidate.start > t.start)
    .sort((a, b) => a.candidate.start - b.candidate.start);
  const lastAsGood = afterTop.findLastIndex((e) => sameBand(topBand, band(e.feasible, n)));
  const later = afterTop[lastAsGood + 1];
  if (later) {
    out.push({
      type: "time", planKey: t.key, before: band(later.feasible, n), after: topBand,
      text: `Start ${t.activity.name} before ${clock(later.candidate.start)}. From then on, fewer people can stay for all of it.`,
    });
  }

  const improvements = [...out.filter((s) => s.planKey !== t.key), ...priceSuggestions(perActivity(ranked), people, event)];
  const rest = out.filter((s) => s.planKey === t.key);
  return [...improvements, ...rest].slice(0, 4);
}
