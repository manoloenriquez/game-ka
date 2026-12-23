/**
 * Philippine time helpers. The Philippines is UTC+8 all year, so a plain offset is exact.
 * Days are "YYYY-MM-DD" strings and times are minutes after midnight of that day; minutes may pass 1440
 * (25:00 = 1500 = 1 AM the next morning). Nothing here reads the machine's own timezone.
 */
export const MANILA_OFFSET_MIN = 8 * 60;
export const DAY_MIN = 1440;

export type Day = string;

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function dayToUtcMs(day: Day): number {
  const m = DAY_RE.exec(day);
  if (!m) throw new Error(`Invalid day: ${day}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function isValidDay(day: string): boolean {
  if (!DAY_RE.test(day)) return false;
  return utcMsToDay(dayToUtcMs(day)) === day;
}

function utcMsToDay(ms: number): Day {
  return new Date(ms).toISOString().slice(0, 10);
}

/** The calendar day it currently is in Manila. */
export function manilaDay(now: Date = new Date()): Day {
  return utcMsToDay(now.getTime() + MANILA_OFFSET_MIN * 60_000);
}

export function addDays(day: Day, n: number): Day {
  return utcMsToDay(dayToUtcMs(day) + n * 86_400_000);
}

/** 0 = Sunday. */
export function weekday(day: Day): number {
  return new Date(dayToUtcMs(day)).getUTCDay();
}

/** The first `target` weekday strictly after `from`. */
export function nextWeekday(from: Day, target: number, weeksAhead = 0): Day {
  const diff = (target - weekday(from) + 7) % 7 || 7;
  return addDays(from, diff + weeksAhead * 7);
}

/** Converts a Manila day + minutes to a real instant. */
export function manilaInstant(day: Day, minutes: number): Date {
  return new Date(dayToUtcMs(day) + (minutes - MANILA_OFFSET_MIN) * 60_000);
}

function fmt(day: Day, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(dayToUtcMs(day));
}

export const weekdayShort = (day: Day) => fmt(day, { weekday: "short" });
export const weekdayLong = (day: Day) => fmt(day, { weekday: "long" });
export const monthDay = (day: Day) => fmt(day, { month: "short", day: "numeric" });
export const monthYear = (day: Day) => fmt(day, { month: "long", year: "numeric" });
export const dayShort = (day: Day) => fmt(day, { weekday: "short", month: "short", day: "numeric" });
export const dayLong = (day: Day) => fmt(day, { weekday: "long", month: "long", day: "numeric" });

export function clock(minutes: number): string {
  const m = ((minutes % DAY_MIN) + DAY_MIN) % DAY_MIN;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h % 12 || 12}${mm ? `:${String(mm).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
}

export function clockRange(start: number, end: number): string {
  const a = clock(start);
  const b = clock(end);
  const samePeriod = a.slice(-2) === b.slice(-2) && end - start < 720;
  return `${samePeriod ? a.slice(0, -3) : a} to ${b}`;
}

/** The calendar day a plan really starts on: 1 AM in Friday's late-night range is already Saturday. */
export const startDay = (p: { date: Day; start: number }): Day => addDays(p.date, Math.floor(p.start / DAY_MIN));

/** A plan's day as people should read it, e.g. "Sat, Jan 9 (Friday night)" for a 1 AM start. */
export function planDay(p: { date: Day; start: number }, style: "short" | "long" = "long"): string {
  const day = (style === "short" ? dayShort : dayLong)(startDay(p));
  return p.start >= DAY_MIN ? `${day} (${weekdayLong(p.date)} night)` : day;
}

export function durationLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return `${h}${m === 30 ? ".5" : ""} ${h === 1 && !m ? "hour" : "hours"}`;
}

export function formatInstant(iso: string | Date): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export const peso = (n: number) => (n === 0 ? "Free" : `₱${n.toLocaleString("en-US")}`);
