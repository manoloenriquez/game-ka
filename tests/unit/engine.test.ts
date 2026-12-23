import { describe, expect, it } from "vitest";
import {
  band, buildBoard, buildHeatmap, choosePicks, compare, evaluate, fitPerson, generateCandidates, longestStretch, MIN_REPLIES, WEIGHTS,
} from "@/lib/engine";
import { AVATAR_IDS } from "@/lib/shared/catalog";
import { EVENING, FRI, LATE, SAT, SUN, activity, crowd, event, first, person, win } from "./helpers";

const ready = (b: ReturnType<typeof buildBoard>) => {
  if (b.state !== "ready") throw new Error(`expected ready, got ${b.state}`);
  return b;
};

describe("candidates", () => {
  it("only offers starts that finish inside the time ranges", () => {
    const starts = generateCandidates(event({ activities: [activity({ durationMin: 180 })] })).map((c) => c.start);
    expect(starts).toEqual([1080, 1110, 1140]);
  });
  it("joins ranges that touch, and never bridges a gap", () => {
    expect(longestStretch([EVENING, LATE])).toBe(480);
    expect(longestStretch([win("Lunch", 660, 840), EVENING])).toBe(240);
    expect(generateCandidates(event({ windows: [win("Lunch", 660, 840), EVENING], activities: [activity({ durationMin: 300 })] }))).toEqual([]);
  });
  it("covers every activity, area and date", () => {
    const ev = event({ dates: [FRI, SAT], activities: [activity({ durationMin: 240, areas: ["qc", "makati"] }), activity({ durationMin: 240 })] });
    expect(generateCandidates(ev)).toHaveLength(6);
  });
});

describe("hard constraints", () => {
  const ev = event({ activities: [activity({ cost: 900, areas: ["tagaytay"] })] });
  const c = generateCandidates(ev)[0]!;
  const fit = (over: Parameters<typeof person>[1]) => fitPerson(person(ev, over).prefs, c, ev.windows);

  it("treats a firm budget as inclusive at the exact price", () => {
    expect(fit({ budget: { max: 900, hard: true } }).feasible).toBe(true);
    expect(fit({ budget: { max: 750, hard: true } }).blockers).toEqual(["budget"]);
    expect(fit({ budget: { max: 0, hard: true } }).feasible).toBe(false);
    expect(fit({ budget: { max: null, hard: true } }).feasible).toBe(true);
  });
  it("only lowers the score for a flexible budget", () => {
    const f = fit({ budget: { max: 750, hard: false } });
    expect(f.feasible).toBe(true);
    expect(f.soft.budget).toBeCloseTo(0.6);
    expect(fit({ budget: { max: 0, hard: false } }).soft.budget).toBe(0);
  });
  it("always respects an excluded activity", () => {
    expect(fit({ ratings: { [c.activity.id]: "no" } }).blockers).toEqual(["activity"]);
    expect(fit({ ratings: { [c.activity.id]: "meh" } }).feasible).toBe(true);
  });
  it("applies travel, end time and needs only when they are firm", () => {
    const travel = { from: "caloocan" as const, maxMin: 60 as const, preferredAreas: [] };
    expect(fit({ travel: { ...travel, hard: true } }).blockers).toEqual(["travel"]);
    expect(fit({ travel: { ...travel, hard: false } }).feasible).toBe(true);
    expect(fit({ latestEnd: { at: c.end, hard: true } }).feasible).toBe(true);
    expect(fit({ latestEnd: { at: c.end - 30, hard: true } }).blockers).toEqual(["end"]);
    const needs = { tags: ["halal" as const], note: "", shareAnonymously: false };
    expect(fit({ needs: { ...needs, hard: true } }).blockers).toEqual(["needs"]);
    expect(fit({ needs: { ...needs, hard: false } }).soft.comfort).toBeLessThan(1);
  });
});

describe("availability overlap", () => {
  const ev = event({ windows: [EVENING, LATE], activities: [activity({ durationMin: 180 })] });
  const at = (start: number) => generateCandidates(ev).find((c) => c.start === start)!;

  it("needs every range the plan touches", () => {
    const p = person(ev, { free: { [FRI]: ["yes", "no"] } }).prefs;
    expect(fitPerson(p, at(1140), ev.windows).feasible).toBe(true);
    expect(fitPerson(p, at(1170), ev.windows).blockers).toEqual(["availability"]);
  });
  it("counts maybe as possible but less likely, and unanswered as not free", () => {
    expect(fitPerson(person(ev, { free: { [FRI]: ["maybe", "yes"] } }).prefs, at(1080), ev.windows)).toMatchObject({ feasible: true, weight: 0.6 });
    const p = person(ev).prefs;
    p.availability = {};
    expect(fitPerson(p, at(1080), ev.windows).feasible).toBe(false);
  });
});

describe("scoring", () => {
  it("has weights that add up to 100 and scores a perfect plan near it", () => {
    expect(Object.values(WEIGHTS).reduce<number>((a, b) => a + b, 0)).toBe(100);
    const ev = event();
    const e = first(ev, crowd(4, () => person(ev, { ratings: { [ev.activities[0]!.id]: "love" } })));
    expect(e).toMatchObject({ feasible: 4, expected: 4, loves: 4 });
    expect(e.score).toBeCloseTo(50 + 20 + 15 + 8 * 0.7 + 7);
  });
  it("weighs commitment", () => {
    const ev = event();
    expect(first(ev, [person(ev), person(ev, { commitment: "likely" }), person(ev, { commitment: "maybe" })]).expected).toBeCloseTo(2.3);
  });
  it("puts headcount before preference, whatever the score says", () => {
    const loved = activity({ name: "Loved" });
    const plain = activity({ name: "Plain" });
    const ev = event({ activities: [loved, plain] });
    const people = crowd(5, (i) => person(ev, { commitment: "maybe", ratings: { [loved.id]: i === 0 ? "no" : "love", [plain.id]: "meh" } }));
    const [a, b] = generateCandidates(ev).filter((c) => c.start === 1080).map((c) => evaluate(people, c, ev.windows));
    expect(a!.score).toBeGreaterThan(b!.score);
    expect(compare(a!, b!)).toBeGreaterThan(0);
    expect(ready(buildBoard({ event: ev, people, joined: 5 })).plans[0]!.name).toBe("Plain");
  });
});

describe("ties", () => {
  it("resolves equal plans by price, date, time, then list order, whatever the input order", () => {
    const [a, b] = [activity({ name: "First" }), activity({ name: "Second" })];
    const ev = event({ dates: [FRI, SAT], activities: [a, b] });
    const people = crowd(3, () => person(ev));
    const all = generateCandidates(ev).map((c) => evaluate(people, c, ev.windows));
    const top = [...all].reverse().sort(compare)[0]!.candidate;
    expect(top).toMatchObject({ date: FRI, start: 1080 });
    expect(top.activity.name).toBe("First");
    const cheaper = event({ activities: [a, { ...b, cost: 450 }] });
    expect(ready(buildBoard({ event: cheaper, people: crowd(3, () => person(cheaper)), joined: 3 })).plans[0]!.name).toBe("Second");
  });
  it("gives the same board every time", () => {
    const ev = event({ dates: [FRI, SAT, SUN], activities: [activity(), activity(), activity()] });
    const people = crowd(6, (i) => person(ev, { commitment: i % 2 ? "likely" : "g" }));
    const input = { event: ev, people, joined: 6 };
    expect(buildBoard(input)).toEqual(buildBoard({ ...input, people: [...people].reverse() }));
  });
});

describe("picks", () => {
  it("returns three different activities with truthful labels", () => {
    const [a, b, c] = [activity({ name: "Big", cost: 800 }), activity({ name: "Cheap", cost: 300 }), activity({ name: "Loved", cost: 1200 })];
    const ev = event({ activities: [a, b, c] });
    const people = crowd(6, (i) => person(ev, { ratings: { [b.id]: i === 0 ? "no" : "ok", [c.id]: i < 2 ? "no" : "love" } }));
    const { plans } = ready(buildBoard({ event: ev, people, joined: 6 }));
    expect(plans.map((p) => [p.label, p.name])).toEqual([["Best overall", "Big"], ["Most affordable", "Cheap"], ["Most popular", "Loved"]]);
  });
  it("doesn't call something the most affordable when the best plan is cheaper", () => {
    const [a, b] = [activity({ name: "Best", cost: 300 }), activity({ name: "Pricey", cost: 900 })];
    const ev = event({ activities: [a, b] });
    const { plans } = ready(buildBoard({ event: ev, people: crowd(4, () => person(ev, { ratings: { [a.id]: "love" } })), joined: 4 }));
    expect(plans[0]!.kinds).toContain("affordable");
    expect(plans[1]!.label).toBe("Cheapest alternative");
  });
  it("skips a cheap plan that would lose more than half the group", () => {
    const [a, b] = [activity({ name: "Full" }), activity({ name: "Empty", cost: 100 })];
    const ev = event({ activities: [a, b], minAttendance: 1 });
    const people = crowd(6, (i) => person(ev, { ratings: { [b.id]: i < 2 ? "ok" : "no" } }));
    expect(ready(buildBoard({ event: ev, people, joined: 6 })).plans.map((p) => p.name)).toEqual(["Full"]);
  });
  it("offers other days, never duplicates, when there is a single activity", () => {
    const ev = event({ dates: [FRI, SAT, SUN] });
    const evals = generateCandidates(ev).map((c) => evaluate(crowd(3, () => person(ev)), c, ev.windows)).sort(compare);
    const picks = choosePicks(evals);
    expect(new Set(picks.map((p) => p.ev.candidate.date)).size).toBe(3);
    const oneSlot = event();
    expect(ready(buildBoard({ event: oneSlot, people: crowd(3, () => person(oneSlot)), joined: 3 })).plans).toHaveLength(1);
  });
  it("keeps a voted plan on the board", () => {
    const ev = event({ dates: [FRI, SAT] });
    const key = generateCandidates(ev).at(-1)!.key;
    const { plans } = ready(buildBoard({ event: ev, people: crowd(3, () => person(ev)), joined: 3, votedKeys: [key] }));
    expect(plans.find((p) => p.key === key)?.kinds).toEqual(["voted"]);
  });
});

describe("missing replies and impossible plans", () => {
  it(`says nothing before ${MIN_REPLIES} replies`, () => {
    const ev = event();
    expect(buildBoard({ event: ev, people: [], joined: 1 })).toEqual({ state: "waiting", needed: 3 });
    expect(buildBoard({ event: ev, people: crowd(2, () => person(ev)), joined: 9 })).toEqual({ state: "waiting", needed: 1 });
  });
  it("lowers confidence when people haven't replied", () => {
    const ev = event();
    const conf = (joined: number, n = 5) => ready(buildBoard({ event: ev, people: crowd(n, () => person(ev)), joined })).plans[0]!.confidence;
    expect([conf(5), conf(8), conf(20), conf(3, 3)]).toEqual(["high", "medium", "low", "medium"]);
  });
  it("marks an early read when replies are below the minimum", () => {
    const ev = event({ minAttendance: 6 });
    expect(ready(buildBoard({ event: ev, people: crowd(3, () => person(ev)), joined: 8 })).belowMinimum).toBe(true);
  });
  it("reports impossible with the closest plan instead of recommending it", () => {
    const ev = event({ minAttendance: 4 });
    const people = crowd(6, (i) => person(ev, { free: { [FRI]: i < 2 ? "yes" : "no" } }));
    const b = buildBoard({ event: ev, people, joined: 6 });
    expect(b).toMatchObject({ state: "impossible", closest: { label: "Closest so far", attendance: { low: 1, high: 2, of: 6 } } });
  });
  it("has no closest plan when nobody can make anything", () => {
    const ev = event();
    expect(buildBoard({ event: ev, people: crowd(3, () => person(ev, { free: {} })), joined: 3 })).toEqual({ state: "impossible", closest: null, suggestions: [] });
    expect(buildBoard({ event: event({ dates: [] }), people: crowd(3, () => person(ev)), joined: 3 })).toEqual({ state: "no-options" });
  });
});

describe("counterfactuals", () => {
  it("suggests a better day for a voted plan, from real numbers", () => {
    const ev = event({ dates: [FRI, SUN] });
    const people = crowd(6, (i) => person(ev, { free: { [FRI]: i < 3 ? "yes" : "no", [SUN]: "yes" } }));
    const friday = generateCandidates(ev).find((c) => c.date === FRI)!.key;
    const s = ready(buildBoard({ event: ev, people, joined: 6, votedKeys: [friday] })).suggestions.find((x) => x.planKey === friday)!;
    expect(s).toMatchObject({ type: "date", before: { high: 4 }, after: { low: 5, high: 6 } });
    expect(s.text).toContain("Sun, Jan 10");
  });
  it("suggests an earlier start when end times get in the way", () => {
    const ev = event({ windows: [EVENING, LATE] });
    const people = crowd(6, (i) => person(ev, { latestEnd: { at: i < 4 ? 1260 : null, hard: true } }));
    const late = generateCandidates(ev).find((c) => c.start === 1200)!.key;
    const s = ready(buildBoard({ event: ev, people, joined: 6, votedKeys: [late] })).suggestions;
    expect(s.find((x) => x.planKey === late && x.type === "time")?.text).toMatch(/Starting .* at 6 PM instead of 8 PM/);
  });
  it("suggests a price only when it opens the plan to three or more people", () => {
    const pricey = activity({ name: "Golf", cost: 1500 });
    const ev = event({ activities: [activity({ cost: 300 }), pricey] });
    const build = (short: number) => ready(buildBoard({
      event: ev, joined: 8, people: crowd(8, (i) => person(ev, { budget: { max: i < short ? 1000 : null, hard: true } })),
    })).suggestions.filter((s) => s.type === "price");
    expect(build(3)[0]?.text).toContain("₱750");
    expect(build(2)).toEqual([]);
  });
});

describe("aggregate privacy", () => {
  it("uses fixed two-person bands from the top", () => {
    expect([8, 7, 6, 5, 1, 0].map((c) => band(c, 8)).map((b) => [b.low, b.high])).toEqual([[7, 8], [7, 8], [5, 6], [5, 6], [1, 2], [0, 0]]);
    expect([3, 2, 1, 0].map((c) => band(c, 3)).map((b) => [b.low, b.high])).toEqual([[2, 3], [2, 3], [0, 1], [0, 1]]);
  });
  it("never names money, distance, curfew or needs unless three of five or more are affected", () => {
    const a = activity({ cost: 1500 });
    const ev = event({ activities: [a], minAttendance: 1 });
    const trade = (n: number, short: number) => {
      const b = buildBoard({ event: ev, joined: n, people: crowd(n, (i) => person(ev, { budget: { max: i < short ? 500 : null, hard: true } })) });
      return ready(b).plans[0]!.tradeoffs.join(" ");
    };
    expect(trade(3, 2)).toBe("Doesn't fit everyone's limits");
    expect(trade(4, 3)).toBe("Doesn't fit everyone's limits");
    expect(trade(8, 2)).toBe("Doesn't fit everyone's limits");
    expect(trade(8, 3)).toContain("price");
  });
  it("gives the identical board whether one person's firm budget is 500 or 1,000 against a 1,500 plan", () => {
    const ev = event({ activities: [activity({ cost: 1500 })] });
    const with_ = (max: 500 | 1000) => buildBoard({ event: ev, joined: 4, people: crowd(4, (i) => person(ev, { budget: { max: i ? null : max, hard: true } })) });
    expect(with_(500)).toEqual(with_(1000));
  });
  it("doesn't reveal through wording that exactly one person is priced out", () => {
    const ev = event({ activities: [activity({ cost: 1500 })] });
    const board = (max: 500 | null) => ready(buildBoard({ event: ev, joined: 8, people: crowd(8, (i) => person(ev, { budget: { max: i ? null : max, hard: true } })) }));
    expect(board(500).plans[0]!.tradeoffs).toEqual(board(null).plans[0]!.tradeoffs);
    expect(board(500).plans[0]!.attendance).toEqual(board(null).plans[0]!.attendance);
  });
  it("sends no exact counts or score parts", () => {
    const ev = event();
    const json = JSON.stringify(buildBoard({ event: ev, joined: 5, people: crowd(5, () => person(ev, { budget: { max: 750, hard: true } })) }));
    for (const word of ["feasible", "expected", "blockedBy", "soleBlocker", "stretched", "budget", "750"]) expect(json).not.toContain(word);
  });
});

describe("availability map", () => {
  const ev = event({ dates: [FRI, SAT], windows: [EVENING, LATE] });
  const people = (sharing: number, total = 4) => crowd(total, (i) =>
    person(ev, { showMyAvailability: i < sharing, free: { [FRI]: ["yes", "maybe"], [SAT]: i ? "yes" : "no" } }),
  ).map((p, i) => ({ ...p, id: `p${i}`, name: `P${i}`, avatar: { id: AVATAR_IDS[i]!, color: "lime" as const } }));

  it("counts free and maybe and marks the best window", () => {
    const m = buildHeatmap(ev.dates, ev.windows, people(0), true)!;
    expect(m.cells.map((c) => [c.free, c.maybe, c.best])).toEqual([[4, 0, true], [0, 4, false], [3, 0, false], [3, 0, false]]);
  });
  it("stays empty before three replies", () => expect(buildHeatmap(ev.dates, ev.windows, people(2, 2), true)).toBeNull());
  it("names only people who opted in, needs the host's setting, and won't let anyone subtract their way to a private answer", () => {
    const names = (sharing: number, allow = true, total = 5) => buildHeatmap(ev.dates, ev.windows, people(sharing, total), allow)!.cells[0]!.people.map((p) => p.name);
    expect(names(2)).toEqual(["P0", "P1"]);
    expect(names(5)).toHaveLength(5);
    // One hidden person is exposed to everybody, two are exposed to each other.
    expect(names(4)).toEqual([]);
    expect(names(3)).toEqual([]);
    expect(names(1, true, 3)).toEqual([]);
    expect(names(2, false)).toEqual([]);
  });
});

describe("start times and moving parts", () => {
  it("skips starts that already passed, but keeps later ones and last night's late hours", () => {
    const ev = event({ dates: [FRI, SAT], windows: [EVENING, LATE] });
    const at = (iso: string) => generateCandidates({ ...ev, after: new Date(iso) });
    // Friday 7 PM in Manila.
    expect(at("2027-01-08T11:00:00Z")[0]).toMatchObject({ date: FRI, start: 1170 });
    // Saturday 12:10 AM: Friday's range still has a 12:30 AM start.
    const night = at("2027-01-08T16:10:00Z").filter((c) => c.date === FRI);
    expect(night.map((c) => c.start)).toEqual([]);
    const short = generateCandidates({ ...ev, activities: [activity({ durationMin: 60 })], after: new Date("2027-01-08T16:10:00Z") });
    expect(short[0]).toMatchObject({ date: FRI, start: 1470 });
    expect(at("2027-01-10T00:00:00Z")).toEqual([]);
  });
  it("only says later starts lose people when every later start does", () => {
    const morning = win("Morning", 480, 720), noon = win("Noon", 720, 840), later = win("Later", 840, 1080);
    const ev = event({ windows: [morning, noon, later], activities: [activity({ durationMin: 120 })] });
    const texts = (free: ("yes" | "no")[]) => {
      const b = buildBoard({ event: ev, joined: 6, people: crowd(6, (i) => person(ev, i < 4 ? { free: { [FRI]: free } } : {})) });
      return b.state === "ready" ? b.suggestions.map((s) => s.text).join(" ") : "";
    };
    expect(texts(["yes", "no", "yes"])).not.toContain("From then on");
    expect(texts(["yes", "no", "no"])).toContain("From then on");
  });
});
