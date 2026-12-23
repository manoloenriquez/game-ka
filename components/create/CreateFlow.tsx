"use client";
import clsx from "clsx";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, messageOf } from "@/lib/client";
import { COVERS, COVER_IDS, areaName, type AreaId, type CoverId, type TemplateId } from "@/lib/shared/catalog";
import type { ActivityInput, Avatar as A } from "@/lib/shared/schemas";
import { TEMPLATES, templateById } from "@/lib/shared/templates";
import { addDays, dayShort, durationLabel, manilaDay, peso, type Day } from "@/lib/shared/time";
import { longestStretch } from "@/lib/engine/evaluate";
import { keepOrganizerKey } from "../room/ShareSheet";
import { Avatar } from "../ui/Avatar";
import { AvatarPicker, randomAvatar } from "../ui/AvatarPicker";
import { Flow } from "../ui/Flow";
import { Button, Chip, Field, Sheet, Toggle } from "../ui/ui";
import { ActivityEditor, AreaSelect } from "./ActivityEditor";
import { Calendar } from "./Calendar";
import { WindowPicker, type Range } from "./WindowPicker";

type Draft = {
  step: number; template: TemplateId; title: string; description: string; cover: CoverId; area: AreaId;
  name: string; avatar: A; dates: Day[]; windows: Range[]; activities: ActivityInput[];
  minAttendance: number; deadlineDay: Day | null; allowNames: boolean;
};
const KEY = "gk-draft";

export function CreateFlow({ avatar }: { avatar: A }) {
  const router = useRouter();
  const [d, setD] = useState<Draft>({
    step: 0, template: "custom", title: "", description: "", cover: "syudad", area: "makati", name: "", avatar,
    dates: [], windows: [], activities: [], minAttendance: 3, deadlineDay: null, allowNames: false,
  });
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [pickAvatar, setPickAvatar] = useState(false);

  // Unfinished drafts survive a refresh or Messenger closing the tab.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Draft | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- storage only exists in the browser
      if (saved) setD({ ...saved, dates: saved.dates.filter((x) => x >= manilaDay()) });
      else setD((x) => ({ ...x, avatar: randomAvatar() }));
    } catch {}
  }, []);
  const set = (patch: Partial<Draft>) => {
    setError(null);
    setD((prev) => {
      const next = { ...prev, ...patch };
      try { sessionStorage.setItem(KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const back = () => set({ step: d.step - 1 });
  const fail = (message: string, field?: string) => setError({ message, field });

  const next = () => {
    if (d.step === 1 && !d.title.trim()) return fail("Give your hangout a name", "title");
    if (d.step === 1 && !d.name.trim()) return fail("Tell your friends who's inviting", "name");
    if (d.step === 2 && !d.dates.length) return fail("Pick at least one date");
    if (d.step === 2 && !d.windows.length) return fail("Pick at least one time range");
    if (d.step === 3) {
      if (!d.activities.length) return fail("Add at least one activity");
      const longest = longestStretch(d.windows.map((w) => ({ id: "", ...w })));
      const bad = d.activities.find((a) => a.durationMin > longest);
      if (bad) return fail(`${bad.name} takes ${durationLabel(bad.durationMin)}, longer than the times you picked. Shorten it, or go back and add a time range.`);
    }
    if (d.step === 4) return void submit();
    // A deadline picked earlier may no longer make sense once dates change.
    set({ step: d.step + 1, deadlineDay: d.deadlineDay && d.deadlineDay <= d.dates.at(-1)! ? d.deadlineDay : null });
  };

  const submit = async () => {
    setBusy(true);
    try {
      const { slug, organizerKey } = await api<{ slug: string; organizerKey: string }>("/hangouts", {
        title: d.title, description: d.description, cover: d.cover, template: d.template, area: d.area,
        organizerName: d.name, organizerAvatar: d.avatar, dates: d.dates, windows: d.windows, activities: d.activities,
        minAttendance: d.minAttendance, deadlineDay: d.deadlineDay, allowNames: d.allowNames,
      });
      try {
        sessionStorage.removeItem(KEY);
      } catch {}
      keepOrganizerKey(slug, organizerKey);
      router.push(`/h/${slug}?new=1`);
    } catch (e) {
      setError({ message: messageOf(e) });
      setBusy(false);
    }
  };

  const chooseTemplate = (id: TemplateId) => {
    const t = templateById(id);
    set({ template: id, title: t.title, cover: t.cover, area: t.area, windows: t.windows, activities: t.activities, step: 1 });
  };
  const flow = { step: d.step, total: 5, exitHref: "/", onBack: d.step ? back : undefined, busy, error: error?.field ? null : error?.message };
  const err = (f: string) => (error?.field === f ? error.message : null);

  if (d.step === 0) {
    return (
      <Flow {...flow} title="Tara, plan tayo" intro="Pick a starting point. You can change everything after.">
        <div className="grid grid-cols-2 gap-3">
          {TEMPLATES.map((t) => (
            <button key={t.id} type="button" onClick={() => chooseTemplate(t.id)}
              className={clsx("press flex overflow-hidden rounded-card bg-paper text-left", t.id === "custom" ? "col-span-2 items-center" : "flex-col")}>
              <img src={`/covers/${t.cover}.svg`} alt="" className={clsx("object-cover", t.id === "custom" ? "h-24 w-32" : "aspect-4/3 w-full")} />
              <span className="block px-4 py-3 font-display text-lg leading-tight">{t.name}</span>
            </button>
          ))}
        </div>
      </Flow>
    );
  }
  if (d.step === 1) {
    return (
      <Flow {...flow} onNext={next} title="What's the plan called?">
        <div className="grid gap-6">
          <Field label="Hangout name" error={err("title")}>{(p) => <input {...p} className="field font-display text-2xl!" maxLength={80} value={d.title} onChange={(e) => set({ title: e.target.value })} placeholder="Friday night with the barkada" autoComplete="off" />}</Field>
          <fieldset>
            <legend className="mb-2 font-bold">Cover</legend>
            <img src={`/covers/${d.cover}.svg`} alt={COVERS[d.cover]} className="aspect-16/9 w-full rounded-card object-cover" />
            <div className="no-scrollbar -mx-5 mt-2 flex gap-2 overflow-x-auto px-5 py-1.5">
              {COVER_IDS.map((c) => (
                <button key={c} type="button" aria-pressed={c === d.cover} aria-label={COVERS[c]} onClick={() => set({ cover: c })}
                  className={clsx("press shrink-0 overflow-hidden rounded-2xl", c === d.cover && "ring-4 ring-ink")}><img src={`/covers/${c}.svg`} alt="" className="h-14 w-20 object-cover" /></button>
              ))}
            </div>
          </fieldset>
          <Field label="Message to the group (optional)">{(p) => <textarea {...p} className="field" rows={3} maxLength={600} value={d.description} onChange={(e) => set({ description: e.target.value })} placeholder="Matagal na tayong hindi kumpleto" />}</Field>
          <Field label="General area">{(p) => <AreaSelect id={p.id} value={d.area} onChange={(area) => set({ area })} />}</Field>
          <Field label="Your name" error={err("name")}>
            {(p) => (
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => setPickAvatar(true)} className="press rounded-full" aria-label="Change your avatar"><Avatar value={d.avatar} size={56} /></button>
                <input {...p} className="field" maxLength={30} value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="What the group calls you" autoComplete="nickname" />
              </div>
            )}
          </Field>
        </div>
        <Sheet open={pickAvatar} onClose={() => setPickAvatar(false)} title="Your avatar">
          <AvatarPicker value={d.avatar} onChange={(a) => set({ avatar: a })} />
          <Button tone="ink" size="lg" className="mt-6 w-full" onClick={() => setPickAvatar(false)}>Use this one</Button>
        </Sheet>
      </Flow>
    );
  }
  if (d.step === 2) {
    return (
      <Flow {...flow} onNext={next} title="When could it be?" intro="Offer a few dates. Everyone marks what works, in Philippine time.">
        <Calendar value={d.dates} onChange={(dates) => set({ dates })} />
        <p className="mt-3 min-h-6 text-soft" aria-live="polite">{d.dates.length ? d.dates.map(dayShort).join(", ") : "No dates yet"}</p>
        <h2 className="mt-7 mb-3 text-2xl">What time of day?</h2>
        <WindowPicker value={d.windows} onChange={(windows) => set({ windows })} />
      </Flow>
    );
  }
  if (d.step === 3) {
    return (
      <Flow {...flow} onNext={next} title="What could you do?" intro="Two to four options is a good number. Rough prices are fine.">
        <ActivityList activities={d.activities} onEdit={setEditing} onRemove={(i) => set({ activities: d.activities.filter((_, x) => x !== i) })} />
        {d.activities.length < 8 && <Button tone="lime" size="lg" className="mt-3 w-full" onClick={() => setEditing("new")}>Add an activity</Button>}
        <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "New activity" : "Edit activity"}>
          <ActivityEditor defaultArea={d.area} initial={typeof editing === "number" ? d.activities[editing] : undefined}
            onSave={(a) => { set({ activities: editing === "new" ? [...d.activities, a] : d.activities.map((x, i) => (i === editing ? a : x)) }); setEditing(null); }} />
        </Sheet>
      </Flow>
    );
  }
  const today = manilaDay();
  const first = d.dates[0]!;
  const deadlines = [...new Set([today, addDays(today, 2), addDays(first, -3), addDays(first, -1)])].filter((x) => x >= today && x <= first).sort();
  return (
    <Flow {...flow} onNext={next} nextLabel="Create the link" title="Last few details">
      <div className="grid gap-8">
        <div className="flex items-center justify-between gap-4">
          <div><h2 className="font-sans text-base font-bold!">Minimum people</h2><p className="text-[15px] text-soft">Plans that fewer people can join won&apos;t be recommended.</p></div>
          <div className="flex items-center gap-2">
            <Step label="Fewer" disabled={d.minAttendance <= 2} onClick={() => set({ minAttendance: d.minAttendance - 1 })}>−</Step>
            <output className="w-9 text-center font-display text-3xl" aria-live="polite">{d.minAttendance}</output>
            <Step label="More" disabled={d.minAttendance >= 50} onClick={() => set({ minAttendance: d.minAttendance + 1 })}>+</Step>
          </div>
        </div>
        <fieldset>
          <legend className="font-bold">Reply by</legend>
          <p className="mb-3 text-[15px] text-soft">Replies close at 11:59 PM that day. You can change it later.</p>
          <div className="flex flex-wrap gap-2">
            <Chip on={!d.deadlineDay} onClick={() => set({ deadlineDay: null })}>No deadline</Chip>
            {deadlines.map((x) => <Chip key={x} on={d.deadlineDay === x} onClick={() => set({ deadlineDay: x })}>{x === today ? "Today" : dayShort(x)}</Chip>)}
          </div>
        </fieldset>
        <div className="rounded-card bg-purple-soft p-5">
          <h2 className="mb-1 text-2xl">Privacy</h2>
          <p className="mb-4 text-[15px]">Budgets, travel, needs and exclusions are always private, even from you. That can&apos;t be turned off.</p>
          <Toggle on={d.allowNames} onChange={(allowNames) => set({ allowNames })} title="Allow names on the availability map" hint="Each friend still chooses whether to show theirs." />
        </div>
        <div className="flex items-center gap-4 rounded-card bg-paper p-3">
          <img src={`/covers/${d.cover}.svg`} alt="" className="size-24 rounded-2xl object-cover" />
          <div><p className="font-display text-xl leading-tight">{d.title}</p><p className="mt-1 text-soft">{d.dates.length} {d.dates.length === 1 ? "date" : "dates"}, {d.activities.length} {d.activities.length === 1 ? "activity" : "activities"}, hosted by {d.name}</p></div>
        </div>
      </div>
    </Flow>
  );
}

const Step = ({ label, children, ...rest }: { label: string; children: string; disabled: boolean; onClick: () => void }) => (
  <button type="button" aria-label={label} {...rest} className="press grid size-12 place-items-center rounded-full border-2 border-line bg-paper text-2xl font-bold disabled:opacity-40">{children}</button>
);

export function ActivityList({ activities, onEdit, onRemove }: { activities: ActivityInput[]; onEdit?: (i: number) => void; onRemove: (i: number) => void }) {
  if (!activities.length) return <p className="rounded-card border-2 border-dashed border-line p-6 text-center text-soft">Nothing here yet. Add the first idea.</p>;
  return (
    <ul className="grid gap-3">
      {activities.map((a, i) => (
        <li key={i} className="rounded-card bg-paper p-5">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-2xl">{a.name}</h3>
            <span className="shrink-0 rounded-full bg-lime px-3 py-1 font-bold">{peso(a.cost)}</span>
          </div>
          <p className="mt-1 text-soft">{durationLabel(a.durationMin)}, {a.areas.map(areaName).join(" or ")}</p>
          <div className="mt-2 flex gap-4">
            {onEdit && <Button tone="ghost" className="min-h-11! px-0!" aria-label={`Edit ${a.name}`} onClick={() => onEdit(i)}>Edit</Button>}
            <Button tone="ghost" className="min-h-11! px-0!" aria-label={`Remove ${a.name}`} onClick={() => onRemove(i)}>Remove</Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
