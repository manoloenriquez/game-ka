import type { Band } from "./types";

/** Nothing about the group is shown before this many people have replied. */
export const MIN_REPLIES = 3;
/** A sensitive reason (budget, travel, end time, needs) is only named when it affects at least this many people. */
export const MIN_GROUP = 3;
/** ...and never in a group smaller than this, where the rest could be worked out. */
export const MIN_REPLIES_FOR_REASONS = 5;

/**
 * Attendance as a fixed two-person band counted down from the full group: 8 replies gives 7-8, 5-6, 3-4, 1-2, 0.
 * The band never depends on who asks or how often, so repeating a query teaches nothing new.
 */
export function band(count: number, of: number): Band {
  const steps = Math.floor((of - count) / 2);
  const high = of - steps * 2;
  return { low: Math.max(0, high - 1), high, of };
}

export const sameBand = (a: Band, b: Band) => a.low === b.low && a.high === b.high && a.of === b.of;

/** Rounded to 5 so one person's change rarely shows. */
export const publicScore = (score: number) => Math.min(100, Math.round(score / 5) * 5);

/**
 * Names on the availability map are opt-in. Subtracting the visible names from a total, and then your own answer, must
 * still leave at least two people it could be. So either everyone shares, or at least three don't.
 */
export function mayShowNames(replies: number, sharing: number): boolean {
  const hidden = replies - sharing;
  return sharing > 0 && (hidden === 0 || hidden >= MIN_GROUP);
}
