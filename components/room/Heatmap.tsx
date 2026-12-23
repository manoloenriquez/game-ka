"use client";
import clsx from "clsx";
import { useState } from "react";
import type { Heatmap as Data } from "@/lib/engine/heatmap";
import type { TimeWindow } from "@/lib/shared/schemas";
import { clockRange, dayLong, monthDay, weekdayShort, type Day } from "@/lib/shared/time";
import { AvatarStack } from "../ui/Avatar";

/** Light to dark purple in five steps, so it reads without color vision too. */
const STEPS = ["bg-paper text-soft", "bg-[#e9dbff] text-ink", "bg-[#cdaef9] text-ink", "bg-[#9a5fee] text-white", "bg-purple text-white"];
const step = (n: number, of: number) => (n === 0 ? 0 : Math.max(1, Math.ceil((n / of) * 4)));

export function Heatmap({ dates, windows, data, joined }: { dates: Day[]; windows: TimeWindow[]; data: NonNullable<Data>; joined: number }) {
  const best = data.cells.find((c) => c.best);
  const [picked, setPicked] = useState<string | null>(null);
  const id = (date: Day, w: string) => `${date} ${w}`;
  const cell = data.cells.find((c) => id(c.date, c.windowId) === picked) ?? best ?? data.cells[0]!;
  const win = windows.find((w) => w.id === cell.windowId)!;
  return (
    <div>
      <div className="no-scrollbar -mx-5 overflow-x-auto px-5 py-1">
        <table className="w-full table-fixed border-separate border-spacing-1.5 text-center" style={{ minWidth: windows.length * 74 + 70 }}>
          <caption className="sr-only">How many people are free on each date and time</caption>
          <thead>
            <tr>
              <td className="w-16" />
              {windows.map((w) => <th key={w.id} scope="col" className="pb-1 text-sm leading-tight font-bold">{w.label}<span className="block text-xs font-medium text-soft">{clockRange(w.start, w.end)}</span></th>)}
            </tr>
          </thead>
          <tbody>
            {dates.map((d) => (
              <tr key={d}>
                <th scope="row" className="pr-1 text-left leading-tight"><span className="block font-bold">{weekdayShort(d)}</span><span className="text-sm font-medium whitespace-nowrap text-soft">{monthDay(d)}</span></th>
                {windows.map((w) => {
                  const c = data.cells.find((x) => x.date === d && x.windowId === w.id)!;
                  const on = c === cell;
                  return (
                    <td key={w.id} className="p-0">
                      <button type="button" onClick={() => setPicked(id(d, w.id))} aria-pressed={on}
                        aria-label={`${dayLong(d)}, ${w.label}: ${c.free} free${c.maybe ? `, ${c.maybe} maybe` : ""} of ${data.replies}${c.best ? ". Best time" : ""}`}
                        className={clsx("press relative grid h-14 w-full place-items-center rounded-2xl transition-colors duration-500", STEPS[step(c.free + c.maybe * 0.5, data.replies)], on && "outline-3 outline-offset-1 outline-ink")}>
                        <span className="font-display text-xl leading-none">{c.free}</span>
                        {c.maybe > 0 && <span className="absolute right-2 bottom-1 text-xs font-bold">+{c.maybe}</span>}
                        {c.best && <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-lime text-ink" aria-hidden><svg width="12" height="12" viewBox="0 0 24 24"><path d="M12 2l3 7 7.500.600-5.700 4.900 1.800 7.300L12 18l-6.600 3.800 1.800-7.300L1.500 9.600 9 9Z" fill="currentColor" /></svg></span>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 rounded-card bg-paper p-5" aria-live="polite">
        <p className="font-bold">{dayLong(cell.date)}, {clockRange(win.start, win.end)}{cell.best && <span className="ml-2 inline-block rounded-full bg-lime px-2.5 py-0.5 text-sm">Best time</span>}</p>
        <p className="mt-1">{cell.free} of {data.replies} free{cell.maybe ? `, ${cell.maybe} maybe` : ""}</p>
        {cell.people.length > 0 && <div className="mt-3"><AvatarStack people={cell.people} size={36} ring="ring-paper" /><p className="mt-2 text-[15px] text-soft">Only showing people who chose to share their name.</p></div>}
      </div>
      <p className="mt-3 text-[15px] text-soft">{data.replies} of {joined} people replied. Small +numbers are maybes. Philippine time.</p>
    </div>
  );
}
