"use client";
import { useState } from "react";
import { WINDOW_PRESETS } from "@/lib/shared/catalog";
import { clock, clockRange } from "@/lib/shared/time";
import { Button, Chip } from "../ui/ui";

export type Range = { label: string; start: number; end: number };
const same = (a: Range, b: Range) => a.start === b.start && a.end === b.end;
const overlaps = (a: Range, b: Range) => a.start < b.end && b.start < a.end;
const HALF_HOURS = (from: number, to: number) => Array.from({ length: (to - from) / 30 + 1 }, (_, i) => from + i * 30);

export function WindowPicker({ value, onChange }: { value: Range[]; onChange: (v: Range[]) => void }) {
  const [custom, setCustom] = useState<Range | null>(null);
  const add = (r: Range) => onChange([...value, r].sort((a, b) => a.start - b.start));
  const extra = value.filter((v) => !WINDOW_PRESETS.some((p) => same(p, v)));
  const clash = custom && value.find((v) => overlaps(v, custom));
  return (
    <div>
      <div className="grid gap-2 sm:grid-cols-2">
        {[...WINDOW_PRESETS, ...extra].map((p) => {
          const on = value.some((v) => same(v, p));
          const blocked = !on && value.some((v) => overlaps(v, p));
          return (
            <Chip key={`${p.start}-${p.end}`} on={on} disabled={blocked || (!on && value.length >= 6)} className="min-h-14! justify-between! rounded-field! px-5 disabled:opacity-40"
              onClick={() => (on ? onChange(value.filter((v) => !same(v, p))) : add({ label: p.label, start: p.start, end: p.end }))}>
              <span>{p.label}</span><span className="font-medium opacity-80">{clockRange(p.start, p.end)}</span>
            </Chip>
          );
        })}
      </div>
      {custom ? (
        <div className="mt-3 rounded-field bg-paper p-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="font-bold">Starts
              <select className="field mt-1 font-normal" value={custom.start} onChange={(e) => { const start = Number(e.target.value); setCustom({ ...custom, start, end: Math.max(custom.end, start + 60) }); }}>
                {HALF_HOURS(300, 1380).map((m) => <option key={m} value={m}>{clock(m)}</option>)}
              </select>
            </label>
            <label className="font-bold">Ends
              <select className="field mt-1 font-normal" value={custom.end} onChange={(e) => setCustom({ ...custom, end: Number(e.target.value) })}>
                {HALF_HOURS(custom.start + 60, Math.min(1800, custom.start + 1440)).map((m) => <option key={m} value={m}>{clock(m)}{m >= 1440 ? " next day" : ""}</option>)}
              </select>
            </label>
          </div>
          {clash && <p className="mt-3 text-[15px] font-semibold text-danger">This overlaps {clash.label.toLowerCase()}. Turn that off first or change the times.</p>}
          <div className="mt-4 flex gap-2">
            <Button tone="ink" disabled={Boolean(clash)} onClick={() => { add({ ...custom, label: "Custom time" }); setCustom(null); }}>Add this time</Button>
            <Button tone="ghost" onClick={() => setCustom(null)}>Never mind</Button>
          </div>
        </div>
      ) : (
        value.length < 6 && <Button tone="ghost" className="mt-2 px-1!" onClick={() => setCustom({ label: "Custom time", start: 1140, end: 1380 })}>Add a different time</Button>
      )}
    </div>
  );
}
