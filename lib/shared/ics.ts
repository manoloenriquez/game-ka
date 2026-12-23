import { areaName } from "./catalog";
import { manilaInstant, peso } from "./time";
import type { FinalPlan } from "./view";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** RFC 5545: lines are at most 75 bytes, continued with a leading space, without splitting a character. */
function fold(line: string): string {
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const size = new TextEncoder().encode(ch).length;
    if (bytes + size > 75) {
      out.push(current);
      current = " ";
      bytes = 1;
    }
    current += ch;
    bytes += size;
  }
  return [...out, current].join("\r\n");
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export const placeLine = (f: { venue: string; area: FinalPlan["area"] }) => [f.venue, areaName(f.area)].filter(Boolean).join(", ");

/** Times are written in UTC, so every calendar app lands on the right Manila hour. */
export function buildIcs(e: { slug: string; title: string; final: FinalPlan; url: string }): string {
  const { final: f } = e;
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Game Ka//Hangouts//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${e.slug}@gameka.app`,
    `DTSTAMP:${stamp(new Date(f.finalizedAt))}`,
    `DTSTART:${stamp(manilaInstant(f.date, f.start))}`,
    `DTEND:${stamp(manilaInstant(f.date, f.end))}`,
    `SUMMARY:${esc(`${e.title}: ${f.name}`)}`,
    `LOCATION:${esc(placeLine(f))}`,
    `DESCRIPTION:${esc([`${f.name}, about ${peso(f.cost)} each.`, f.note, e.url].filter(Boolean).join("\n"))}`,
    `URL:${e.url}`,
    "STATUS:CONFIRMED",
    "BEGIN:VALARM", "TRIGGER:-PT3H", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].map(fold).join("\r\n") + "\r\n";
}

export function directionsUrl(f: { venue: string; area: FinalPlan["area"] }): string {
  return `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination: `${placeLine(f)}, Philippines` })}`;
}
