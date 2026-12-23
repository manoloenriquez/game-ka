import { describe, expect, it } from "vitest";
import { buildIcs, directionsUrl } from "@/lib/shared/ics";
import { createHangoutSchema, datesSchema, joinSchema, prefsSchema, windowsSchema } from "@/lib/shared/schemas";
import { addDays, clock, clockRange, dayLong, dayShort, isValidDay, manilaDay, manilaInstant, nextWeekday, planDay, weekday } from "@/lib/shared/time";
import type { FinalPlan } from "@/lib/shared/view";

describe("Philippine time", () => {
  it("runs under a different machine timezone, so mixups would show", () => expect(new Date(2027, 0, 1).getTimezoneOffset()).toBe(480));
  it("knows the day in Manila on both sides of midnight", () => {
    expect(manilaDay(new Date("2026-12-23T15:59:59Z"))).toBe("2026-12-23");
    expect(manilaDay(new Date("2026-12-23T16:00:00Z"))).toBe("2026-12-24");
  });
  it("keeps a day the same day when shown", () => {
    expect(dayLong("2027-01-08")).toBe("Friday, January 8");
    expect(dayShort("2027-03-01")).toBe("Mon, Mar 1");
    expect(weekday("2027-01-10")).toBe(0);
  });
  it("handles times past midnight, months and leap days", () => {
    expect(manilaInstant("2027-01-08", 19 * 60).toISOString()).toBe("2027-01-08T11:00:00.000Z");
    expect(manilaInstant("2027-01-08", 60).toISOString()).toBe("2027-01-07T17:00:00.000Z");
    expect(manilaInstant("2027-01-31", 1500).toISOString()).toBe("2027-01-31T17:00:00.000Z");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(isValidDay("2027-02-29")).toBe(false);
  });
  it("shows a start after midnight on the day it really happens", () => {
    expect(planDay({ date: "2027-01-08", start: 1410 })).toBe("Friday, January 8");
    expect(planDay({ date: "2027-01-08", start: 1500 }, "short")).toBe("Sat, Jan 9 (Friday night)");
  });
  it("finds the next weekday, never today", () => {
    expect(nextWeekday("2027-01-07", 5)).toBe("2027-01-08");
    expect(nextWeekday("2027-01-08", 5)).toBe("2027-01-15");
  });
  it("writes readable clocks", () => {
    expect([clock(0), clock(720), clock(1170), clock(1500)]).toEqual(["12 AM", "12 PM", "7:30 PM", "1 AM"]);
    expect(clockRange(1080, 1320)).toBe("6 to 10 PM");
    expect(clockRange(1320, 1560)).toBe("10 PM to 2 AM");
  });
});

const final: FinalPlan = {
  key: "k", name: "Karaoke, food; fun", category: "karaoke", cost: 750, area: "qc", venue: "Tomas Morato", note: "Line one\nLine two",
  date: "2027-01-08", start: 1320, end: 1500, finalizedAt: "2027-01-02T03:04:05.678Z",
};
describe("calendar export", () => {
  const ics = buildIcs({ slug: "abc", title: "Friday Night with the Barkada ñ 🎤".repeat(2), final, url: "https://x.test/h/abc" });
  it("uses the right instants, across midnight", () => {
    expect(ics).toContain("DTSTART:20270108T140000Z\r\n");
    expect(ics).toContain("DTEND:20270108T170000Z\r\n");
    expect(ics).toContain("DTSTAMP:20270102T030405Z");
  });
  it("escapes text and folds long lines", () => {
    const unfolded = ics.replace(/\r\n /g, "");
    expect(unfolded).toContain("Karaoke\\, food\\; fun");
    expect(unfolded).toContain("Line one\\nLine two");
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  it("can't be broken by a user's text", () => {
    const evil = buildIcs({ slug: "a", title: "x\r\nATTENDEE:evil", final, url: "u" });
    expect(evil).not.toMatch(/^ATTENDEE/m);
  });
  it("builds directions", () => expect(directionsUrl(final)).toContain("destination=Tomas+Morato%2C+Quezon+City%2C+Philippines"));
});

describe("validation", () => {
  it("rejects overlapping ranges, allows touching ones and derives ids from times", () => {
    const w = (start: number, end: number) => ({ label: "x", start, end });
    expect(windowsSchema.safeParse([w(600, 720), w(690, 800)]).success).toBe(false);
    expect(windowsSchema.parse([w(720, 840), w(600, 720)]).map((x) => x.id)).toEqual(["t600x720", "t720x840"]);
  });
  it("sorts and dedupes dates, and rejects bad ones", () => {
    expect(datesSchema.parse(["2027-01-09", "2027-01-08", "2027-01-09"])).toEqual(["2027-01-08", "2027-01-09"]);
    expect(datesSchema.safeParse(["2027-13-01"]).success).toBe(false);
  });
  it("cleans hidden characters from names and refuses blanks", () => {
    const avatar = { id: "ube", color: "lime" };
    expect(joinSchema.parse({ name: "  Be\u202Ea\u0000 ", avatar }).name).toBe("Bea");
    expect(joinSchema.safeParse({ name: "   ", avatar }).success).toBe(false);
  });
  it("refuses unknown fields and off-list budgets", () => {
    expect(createHangoutSchema.safeParse({ isDemo: true }).success).toBe(false);
    expect(prefsSchema.safeParse({ budget: { max: 937, hard: true } }).success).toBe(false);
  });
});
