import type { Avatar, Prefs, TimeWindow } from "../shared/schemas";
import type { Day } from "../shared/time";
import { MIN_REPLIES, mayShowNames } from "./privacy";

export type HeatPerson = { id: string; name: string; avatar: Avatar; prefs: Prefs };
export type HeatCell = {
  date: Day;
  windowId: string;
  free: number;
  maybe: number;
  best: boolean;
  /** Only people who opted in, and only when that can't expose someone who didn't. */
  people: { id: string; name: string; avatar: Avatar }[];
};
export type Heatmap = { replies: number; cells: HeatCell[] } | null;

export function buildHeatmap(dates: Day[], windows: TimeWindow[], people: HeatPerson[], allowNames: boolean): Heatmap {
  if (people.length < MIN_REPLIES) return null;
  const sharing = people.filter((p) => p.prefs.showMyAvailability);
  const names = allowNames && mayShowNames(people.length, sharing.length);
  const cells: HeatCell[] = [];
  for (const date of dates)
    for (const w of windows) {
      const at = (p: HeatPerson) => p.prefs.availability[date]?.[w.id];
      cells.push({
        date,
        windowId: w.id,
        free: people.filter((p) => at(p) === "yes").length,
        maybe: people.filter((p) => at(p) === "maybe").length,
        best: false,
        people: names ? sharing.filter((p) => at(p) === "yes").map(({ id, name, avatar }) => ({ id, name, avatar })) : [],
      });
    }
  const value = (c: HeatCell) => c.free + c.maybe * 0.5;
  const top = Math.max(...cells.map(value));
  if (top > 0) for (const c of cells) c.best = value(c) === top;
  return { replies: people.length, cells };
}
