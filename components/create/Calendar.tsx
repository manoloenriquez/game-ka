"use client";
import clsx from "clsx";
import { useState } from "react";
import { addDays, dayLong, manilaDay, monthYear, weekday, type Day } from "@/lib/shared/time";

/** Month grid built from plain day strings, so no date ever passes through the browser's timezone. */
export function Calendar({ value, onChange, max = 10, min }: { value: Day[]; onChange: (days: Day[]) => void; max?: number; min?: Day }) {
  const today = min ?? manilaDay();
  const [month, setMonth] = useState(() => (value[0] ?? today).slice(0, 7));
  const first = `${month}-01`;
  const next = addDays(first, 32).slice(0, 7);
  const prev = addDays(first, -1).slice(0, 7);
  const days: Day[] = [];
  for (let d = first; d.startsWith(month); d = addDays(d, 1)) days.push(d);
  const toggle = (d: Day) => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d].sort());

  return (
    <div className="rounded-card bg-paper p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <NavButton label={`Go to ${monthYear(`${prev}-01`)}`} disabled={month <= today.slice(0, 7)} onClick={() => setMonth(prev)} flip />
        <p className="font-display text-xl" aria-live="polite">{monthYear(first)}</p>
        <NavButton label={`Go to ${monthYear(`${next}-01`)}`} disabled={next > addDays(today, 366).slice(0, 7)} onClick={() => setMonth(next)} />
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => <span key={d} aria-hidden className="pb-1 text-sm font-semibold text-soft">{d}</span>)}
        {days.map((d, i) => {
          const on = value.includes(d);
          const off = !on && (d < today || value.length >= max);
          return (
            <button key={d} type="button" disabled={off} aria-pressed={on} aria-label={dayLong(d)} onClick={() => toggle(d)}
              style={i === 0 ? { gridColumnStart: weekday(d) + 1 } : undefined}
              className={clsx("press grid aspect-square min-h-10 w-full place-items-center rounded-2xl text-lg font-semibold",
                on ? "bg-orange text-ink" : off ? "text-soft/45" : "hover:bg-orange-soft", d === manilaDay() && !on && "ring-2 ring-line ring-inset")}>
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const NavButton = ({ label, flip, ...rest }: { label: string; flip?: boolean; disabled: boolean; onClick: () => void }) => (
  <button type="button" aria-label={label} {...rest} className="press grid size-11 place-items-center rounded-full bg-cream disabled:opacity-30">
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden className={flip ? "rotate-180" : ""}><path d="M6 2l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
  </button>
);
