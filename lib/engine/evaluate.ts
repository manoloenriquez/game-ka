import { travelMinutes } from "../shared/catalog";
import type { Prefs, TimeWindow } from "../shared/schemas";
import { manilaInstant } from "../shared/time";
import type { Blocker, Candidate, EngineEvent, Evaluation, PersonFit, Respondent } from "./types";

export const WEIGHTS = { attendance: 50, activity: 20, budget: 15, travel: 8, comfort: 7 } as const;
export const COMMITMENT_WEIGHT = { g: 1, likely: 0.8, maybe: 0.5 } as const;
export const MAYBE_FREE = 0.6;
export const START_STEP = 30;

const BLOCKERS: Blocker[] = ["availability", "activity", "budget", "travel", "end", "needs"];

export const planKey = (activityId: string, area: string, date: string, start: number) =>
  `${activityId}~${area}~${date}~${start}`;

/** Windows that touch end to end behave as one long stretch. */
function stretches(windows: TimeWindow[]): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  for (const w of [...windows].sort((a, b) => a.start - b.start)) {
    const last = out.at(-1);
    if (last && last.end === w.start) last.end = w.end;
    else out.push({ start: w.start, end: w.end });
  }
  return out;
}

export function longestStretch(windows: TimeWindow[]): number {
  return Math.max(0, ...stretches(windows).map((s) => s.end - s.start));
}

/** Every activity × area × date × start time that fits inside the offered time ranges. */
export function generateCandidates(event: EngineEvent): Candidate[] {
  const spans = stretches(event.windows);
  const out: Candidate[] = [];
  event.activities.forEach((activity, order) => {
    for (const area of activity.areas)
      for (const date of event.dates)
        for (const span of spans)
          for (let start = span.start; start + activity.durationMin <= span.end; start += START_STEP) {
            if (event.after && manilaInstant(date, start) <= event.after) continue;
            out.push({
              key: planKey(activity.id, area, date, start),
              activity, area, date, start, order,
              end: start + activity.durationMin,
            });
          }
  });
  return out;
}

export function windowsTouched(windows: TimeWindow[], start: number, end: number): TimeWindow[] {
  return windows.filter((w) => w.start < end && start < w.end);
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** How one person fits one candidate. Limits are inclusive: a ₱900 plan fits a ₱900 budget. */
export function fitPerson(prefs: Prefs, c: Candidate, windows: TimeWindow[]): PersonFit {
  const blockers: Blocker[] = [];

  // Availability is always a hard constraint. An unanswered slot is not a yes.
  let maybeFree = false;
  for (const w of windowsTouched(windows, c.start, c.end)) {
    const answer = prefs.availability[c.date]?.[w.id];
    if (answer === "maybe") maybeFree = true;
    else if (answer !== "yes") {
      blockers.push("availability");
      break;
    }
  }

  const rating = prefs.ratings[c.activity.id];
  if (rating === "no") blockers.push("activity");
  const liked = prefs.likedCategories.includes(c.activity.category);
  const activity = rating === "love" ? 1 : rating === "ok" ? 0.7 : rating === "meh" ? 0.25 : rating === "no" ? 0 : liked ? 0.8 : 0.55;

  let budget = 1;
  const { max, hard } = prefs.budget;
  const overBudget = max !== null && c.activity.cost > max;
  if (overBudget) {
    if (hard) blockers.push("budget");
    // A flexible budget fades to zero at 50% over.
    budget = max === 0 ? 0 : clamp01(1 - ((c.activity.cost - max) / max) * 2);
  }

  let travel = 0.7;
  const minutes = prefs.travel.from ? travelMinutes(prefs.travel.from, c.area) : null;
  const limit = prefs.travel.maxMin;
  if (minutes !== null) {
    if (limit === null) travel = clamp01(1 - minutes / 300);
    else if (minutes <= limit) travel = 1 - 0.4 * (minutes / limit);
    else {
      if (prefs.travel.hard) blockers.push("travel");
      travel = clamp01(0.5 - (minutes - limit) / limit);
    }
  }
  if (prefs.travel.preferredAreas.length) travel = clamp01(travel + (prefs.travel.preferredAreas.includes(c.area) ? 0.2 : -0.1));

  let comfort = 1;
  const { at } = prefs.latestEnd;
  if (at !== null && c.end > at) {
    if (prefs.latestEnd.hard) blockers.push("end");
    comfort = clamp01(1 - (c.end - at) / 120);
  }
  const unmet = prefs.needs.tags.filter((t) => !c.activity.supports.includes(t));
  if (unmet.length) {
    if (prefs.needs.hard) blockers.push("needs");
    comfort = (comfort + (1 - unmet.length / prefs.needs.tags.length)) / 2;
  }

  return {
    feasible: blockers.length === 0,
    blockers,
    weight: COMMITMENT_WEIGHT[prefs.commitment] * (maybeFree ? MAYBE_FREE : 1),
    soft: { activity, budget, travel, comfort },
    loves: rating === "love",
    overBudget,
  };
}

const zero = (): Record<Blocker, number> => Object.fromEntries(BLOCKERS.map((b) => [b, 0])) as Record<Blocker, number>;

export function evaluate(people: Respondent[], c: Candidate, windows: TimeWindow[]): Evaluation {
  const blockedBy = zero();
  const soleBlocker = zero();
  const soft = { activity: 0, budget: 0, travel: 0, comfort: 0 };
  let feasible = 0, expected = 0, loves = 0, stretched = 0;

  for (const { prefs } of people) {
    const fit = fitPerson(prefs, c, windows);
    for (const b of fit.blockers) blockedBy[b]++;
    if (fit.blockers.length === 1) soleBlocker[fit.blockers[0]!]++;
    if (!fit.feasible) continue;
    feasible++;
    expected += fit.weight;
    if (fit.loves) loves++;
    if (fit.overBudget) stretched++;
    soft.activity += fit.soft.activity;
    soft.budget += fit.soft.budget;
    soft.travel += fit.soft.travel;
    soft.comfort += fit.soft.comfort;
  }

  const avg = (n: number) => (feasible ? n / feasible : 0);
  const raw =
    WEIGHTS.attendance * (people.length ? expected / people.length : 0) +
    WEIGHTS.activity * avg(soft.activity) +
    WEIGHTS.budget * avg(soft.budget) +
    WEIGHTS.travel * avg(soft.travel) +
    WEIGHTS.comfort * avg(soft.comfort);
  // Rounded so floating point noise can't decide a tie.
  return { candidate: c, feasible, expected, score: Math.round(raw * 100) / 100, loves, stretched, blockedBy, soleBlocker };
}

/** Headcount always wins. Everything after it only separates plans the same number of people can attend. */
export function compare(a: Evaluation, b: Evaluation): number {
  return (
    b.feasible - a.feasible ||
    b.score - a.score ||
    a.candidate.activity.cost - b.candidate.activity.cost ||
    a.candidate.date.localeCompare(b.candidate.date) ||
    a.candidate.start - b.candidate.start ||
    a.candidate.order - b.candidate.order ||
    a.candidate.area.localeCompare(b.candidate.area)
  );
}
