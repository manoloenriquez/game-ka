import { generateCandidates, evaluate, type EngineActivity, type EngineEvent } from "@/lib/engine";
import { windowId, type Prefs, type TimeWindow } from "@/lib/shared/schemas";

export const win = (label: string, start: number, end: number): TimeWindow => ({ id: windowId(start, end), label, start, end });
export const EVENING = win("Evening", 1080, 1320);
export const LATE = win("Late", 1320, 1560);
export const FRI = "2027-01-08";
export const SAT = "2027-01-09";
export const SUN = "2027-01-10";

let n = 0;
export const activity = (over: Partial<EngineActivity> = {}): EngineActivity => ({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
  name: `Activity ${n}`, category: "food", cost: 500, durationMin: 120, areas: ["makati"], venue: "", supports: [], ...over,
});

export const event = (over: Partial<EngineEvent> = {}): EngineEvent => ({
  dates: [FRI], windows: [EVENING], activities: [activity()], minAttendance: 2, ...over,
});

type Answer = "yes" | "maybe" | "no";
/** Free everywhere and easygoing unless told otherwise. */
export function person(ev: EngineEvent, over: Partial<Omit<Prefs, "availability">> & { free?: Record<string, Answer | Answer[]> } = {}): { prefs: Prefs } {
  const { free, ...rest } = over;
  const availability = Object.fromEntries(ev.dates.map((d) => {
    const a = free ? (free[d] ?? "no") : "yes";
    return [d, Object.fromEntries(ev.windows.map((w, i) => [w.id, Array.isArray(a) ? (a[i] ?? "no") : a]))];
  }));
  return {
    prefs: {
      availability,
      budget: { max: null, hard: false },
      likedCategories: [],
      ratings: {},
      travel: { from: null, maxMin: null, hard: false, preferredAreas: [] },
      latestEnd: { at: null, hard: false },
      needs: { tags: [], note: "", hard: false, shareAnonymously: false },
      commitment: "g",
      showMyAvailability: false,
      ...rest,
    },
  };
}
export const crowd = (count: number, make: (i: number) => { prefs: Prefs }) => Array.from({ length: count }, (_, i) => make(i));
export const first = (ev: EngineEvent, people: { prefs: Prefs }[]) => evaluate(people, generateCandidates(ev)[0]!, ev.windows);
