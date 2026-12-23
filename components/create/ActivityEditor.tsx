"use client";
import { useState } from "react";
import { AREAS, AREA_IDS, CATEGORIES, CATEGORY_IDS, NEEDS, NEED_IDS, type AreaId, type Category, type Need } from "@/lib/shared/catalog";
import { activityInputSchema, type ActivityInput } from "@/lib/shared/schemas";
import { durationLabel } from "@/lib/shared/time";
import { Button, Chip, Field } from "../ui/ui";

const DURATIONS = [60, 90, 120, 150, 180, 210, 240, 300, 360, 480, 540, 600, 660, 720];

export function AreaSelect({ value, onChange, id, empty }: { value: AreaId | ""; onChange: (v: AreaId) => void; id?: string; empty?: string }) {
  return (
    <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value as AreaId)}>
      {empty && <option value="" disabled>{empty}</option>}
      <optgroup label="Metro Manila">{AREA_IDS.filter((a) => AREAS[a].metro && a !== "tbd").map((a) => <option key={a} value={a}>{AREAS[a].name}</option>)}</optgroup>
      <optgroup label="Out of town">{AREA_IDS.filter((a) => !AREAS[a].metro).map((a) => <option key={a} value={a}>{AREAS[a].name}</option>)}</optgroup>
      <option value="tbd">Location to follow</option>
    </select>
  );
}

export function ActivityEditor({ initial, defaultArea, onSave, busy, saveLabel = "Save activity" }: {
  initial?: ActivityInput; defaultArea: AreaId; onSave: (a: ActivityInput) => void; busy?: boolean; saveLabel?: string;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState<Category>(initial?.category ?? "food");
  const [cost, setCost] = useState(initial ? String(initial.cost) : "");
  const [durationMin, setDuration] = useState(initial?.durationMin ?? 120);
  const [areas, setAreas] = useState<AreaId[]>(initial?.areas ?? [defaultArea]);
  const [venue, setVenue] = useState(initial?.venue ?? "");
  const [supports, setSupports] = useState<Need[]>(initial?.supports ?? []);
  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  const err = (f: string) => (error?.field === f ? error.message : null);

  const submit = () => {
    const parsed = activityInputSchema.safeParse({ name, category, cost: cost.trim() === "" ? NaN : Number(cost), durationMin, areas, venue, supports });
    if (parsed.success) return onSave(parsed.data);
    const issue = parsed.error.issues[0]!;
    setError({ field: String(issue.path[0]), message: cost.trim() === "" && issue.path[0] === "cost" ? "Add a rough cost, or 0 if it's free" : issue.message });
  };

  return (
    <form className="grid gap-5" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <Field label="What's the activity?" error={err("name")}>
        {(p) => <input {...p} className="field" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Bowling and dinner" autoComplete="off" />}
      </Field>
      <div className="grid grid-cols-2 items-start gap-3">
        <Field label="Cost each (₱)" error={err("cost")}>
          {(p) => <input {...p} className="field" inputMode="numeric" value={cost} onChange={(e) => setCost(e.target.value.replace(/[^\d]/g, "").slice(0, 6))} placeholder="900" />}
        </Field>
        <Field label="How long?" error={err("durationMin")}>
          {(p) => <select {...p} className="field" value={durationMin} onChange={(e) => setDuration(Number(e.target.value))}>{DURATIONS.map((d) => <option key={d} value={d}>{durationLabel(d)}</option>)}</select>}
        </Field>
      </div>
      <Field label="Type">
        {(p) => <select {...p} className="field" value={category} onChange={(e) => setCategory(e.target.value as Category)}>{CATEGORY_IDS.map((c) => <option key={c} value={c}>{CATEGORIES[c]}</option>)}</select>}
      </Field>
      <div>
        <Field label="Where?" hint="Add up to three areas and the best one gets picked." error={err("areas")}>
          {(p) => <AreaSelect id={p.id} value={areas[0] ?? ""} onChange={(a) => setAreas([a, ...areas.slice(1).filter((x) => x !== a)])} />}
        </Field>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {areas.slice(1).map((a) => <Chip key={a} on aria-label={`Remove ${AREAS[a].name}`} onClick={() => setAreas(areas.filter((x) => x !== a))}>{AREAS[a].name} ×</Chip>)}
          {areas.length < 3 && (
            <select aria-label="Add another area" className="press min-h-11 rounded-full border-2 border-dashed border-line bg-transparent px-4 font-semibold" value="" onChange={(e) => setAreas([...areas, e.target.value as AreaId])}>
              <option value="" disabled>Add another area</option>
              {AREA_IDS.filter((a) => !areas.includes(a) && a !== "tbd").map((a) => <option key={a} value={a}>{AREAS[a].name}</option>)}
            </select>
          )}
        </div>
      </div>
      <details className="rounded-field bg-paper px-4 py-3" open={Boolean(venue || supports.length)}>
        <summary className="min-h-8 content-center font-bold">Venue and what it offers (optional)</summary>
        <div className="grid gap-4 pt-3 pb-1">
          <Field label="Venue" error={err("venue")}>{(p) => <input {...p} className="field" maxLength={120} value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="Name or address" />}</Field>
          <fieldset>
            <legend className="mb-2 font-bold">Confirmed there</legend>
            <div className="flex flex-wrap gap-2">
              {NEED_IDS.map((n) => <Chip key={n} on={supports.includes(n)} onClick={() => setSupports(supports.includes(n) ? supports.filter((x) => x !== n) : [...supports, n])}>{NEEDS[n]}</Chip>)}
            </div>
          </fieldset>
        </div>
      </details>
      <Button type="submit" tone="ink" size="lg" busy={busy}>{saveLabel}</Button>
    </form>
  );
}
