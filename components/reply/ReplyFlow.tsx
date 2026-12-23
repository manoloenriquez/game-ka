"use client";
import clsx from "clsx";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, messageOf } from "@/lib/client";
import { AREA_IDS, AREAS, BUDGET_STEPS, CATEGORIES, CATEGORY_IDS, NEEDS, NEED_IDS, TRAVEL_STEPS, areaName, travelMinutes, type AreaId } from "@/lib/shared/catalog";
import type { Prefs, TimeWindow } from "@/lib/shared/schemas";
import { clock, clockRange, dayLong, durationLabel, monthDay, peso, weekdayShort, type Day } from "@/lib/shared/time";
import type { ActivityView } from "@/lib/shared/view";
import { AreaSelect } from "../create/ActivityEditor";
import { Flow } from "../ui/Flow";
import { Button, Chip, Field, Segmented, Slider, Toggle } from "../ui/ui";
import { useToast } from "../ui/toast";

type Props = { slug: string; title: string; hostName: string; dates: Day[]; windows: TimeWindow[]; activities: ActivityView[]; allowNames: boolean; saved: Prefs | null };
type Slot = "yes" | "maybe" | "no";
const NEXT: Record<Slot, Slot> = { no: "yes", yes: "maybe", maybe: "no" };
const SLOT = { yes: { text: "Free", look: "bg-purple text-white" }, maybe: { text: "Maybe", look: "bg-mango text-ink" }, no: { text: "No", look: "bg-paper text-soft border-2 border-line" } };
const RATING = [{ value: "love", label: "Love it" }, { value: "ok", label: "G lang" }, { value: "meh", label: "Meh" }, { value: "no", label: "No way" }] as const;
const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
const travelText = (m: number) => (m < 120 ? `${m} minutes` : durationLabel(m));

const fresh = (p: Props): Prefs => ({
  availability: {},
  budget: { max: 1000, hard: true },
  likedCategories: [],
  ratings: {},
  travel: { from: null, maxMin: null, hard: false, preferredAreas: [] },
  latestEnd: { at: null, hard: false },
  needs: { tags: [], note: "", hard: false, shareAnonymously: false },
  commitment: "likely",
  showMyAvailability: false,
  ...p.saved,
});

const Lock = ({ children }: { children: React.ReactNode }) => (
  <p className="flex items-center gap-3 rounded-field bg-purple-soft px-4 py-3 font-semibold">
    <svg width="22" height="26" viewBox="0 0 22 26" aria-hidden className="shrink-0"><path d="M5 11V8a6 6 0 0 1 12 0v3" fill="none" stroke="#2B0F3A" strokeWidth="3" /><rect x="1" y="11" width="20" height="14" rx="5" fill="#6A1FD0" /><circle cx="11" cy="18" r="2.5" fill="#C8F031" /></svg>
    <span>{children}</span>
  </p>
);

/** Shared by budget, travel and end time: is this a firm limit or a preference? */
const Firmness = ({ hard, onChange, firm, flexible }: { hard: boolean; onChange: (hard: boolean) => void; firm: string; flexible: string }) => (
  <div>
    <Segmented hideLabel label="How strict is this?" value={hard ? "firm" : "flex"} onChange={(v) => onChange(v === "firm")} options={[{ value: "firm", label: "Firm limit" }, { value: "flex", label: "Flexible" }]} />
    <p className="mt-2 text-[15px] text-soft">{hard ? firm : flexible}</p>
  </div>
);

export function ReplyFlow(props: Props) {
  const { slug, dates, windows, activities, hostName } = props;
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Prefs>(() => fresh(props));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Prefs>) => { setError(null); setP((x) => ({ ...x, ...patch })); };
  const slot = (d: Day, w: string): Slot => p.availability[d]?.[w] ?? "no";
  const setSlots = (cells: [Day, string][], value: Slot) => {
    const availability = structuredClone(p.availability);
    for (const [d, w] of cells) (availability[d] ??= {})[w] = value;
    set({ availability });
  };
  const all = dates.flatMap((d) => windows.map((w) => [d, w.id] as [Day, string]));
  const noneFree = all.every(([d, w]) => slot(d, w) === "no");

  const submit = async () => {
    setBusy(true);
    try {
      await api(`/hangouts/${slug}/response`, {
        ...p,
        // Everything on this screen counts as answered. Options added while it was open don't.
        availability: Object.fromEntries(dates.map((d) => [d, Object.fromEntries(windows.map((w) => [w.id, slot(d, w.id)]))])),
        ratings: Object.fromEntries(activities.map((a) => [a.id, p.ratings[a.id] ?? "ok"])),
      });
      toast(props.saved ? "Answers updated" : "G! Your answers are in", "lime");
      router.push(`/h/${slug}`);
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  };
  const flow = {
    step, total: 5, exitHref: `/h/${slug}`, error, busy,
    onBack: step ? () => setStep(step - 1) : undefined,
    onNext: () => (step === 4 ? void submit() : setStep(step + 1)),
    nextLabel: step === 4 ? (props.saved ? "Save my answers" : "Send my answers") : step === 0 && noneFree ? "I can't make any of these" : "Next",
  };

  if (step === 0) {
    return (
      <Flow {...flow} title="When are you free?" intro="Tap to switch between free, maybe and no.">
        <Button tone="lime" className="mb-4 w-full" onClick={() => setSlots(all, all.every(([d, w]) => slot(d, w) === "yes") ? "no" : "yes")}>
          {all.every(([d, w]) => slot(d, w) === "yes") ? "Clear everything" : "I'm free for all of it"}
        </Button>
        <div className="grid gap-3">
          {dates.map((d) => {
            const row = windows.map((w) => [d, w.id] as [Day, string]);
            const full = row.every(([, w]) => slot(d, w) === "yes");
            return (
              <div key={d} role="group" aria-label={dayLong(d)} className="rounded-card bg-paper p-3">
                <div className="mb-2 flex items-center justify-between pl-2">
                  <p className="font-display text-xl">{weekdayShort(d)}, {monthDay(d)}</p>
                  {windows.length > 1 && <Button tone="ghost" className="min-h-11! px-2!" onClick={() => setSlots(row, full ? "no" : "yes")}>{full ? "Clear" : "All day"}</Button>}
                </div>
                <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${windows.length === 4 ? 2 : Math.min(windows.length, 3)}, minmax(0, 1fr))` }}>
                  {windows.map((w) => {
                    const v = slot(d, w.id);
                    return (
                      <button key={w.id} type="button" onClick={() => setSlots([[d, w.id]], NEXT[v])} aria-label={`${w.label}, ${clockRange(w.start, w.end)}: ${SLOT[v].text}`}
                        className={clsx("press min-h-[76px] rounded-2xl px-2 py-2 leading-tight", SLOT[v].look)}>
                        <span className="block text-sm font-semibold">{w.label}</span>
                        <span className="block text-xs opacity-85">{clockRange(w.start, w.end)}</span>
                        <motion.span key={v} initial={{ scale: 0.8 }} animate={{ scale: 1 }} transition={{ type: "spring", duration: 0.3, bounce: 0.4 }} className="mt-1 block font-display text-lg leading-none">{SLOT[v].text}</motion.span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Flow>
    );
  }
  if (step === 1) {
    const noLimit = p.budget.max === null;
    return (
      <Flow {...flow} title="What can you spend?" intro="For one person: food, fees, your share. Not counting your fare getting there.">
        <Lock>Nobody will see this, not even {hostName}. It only helps pick the plan.</Lock>
        <div className="mt-6 rounded-card bg-paper p-6 text-center">
          <output className="block font-display text-6xl leading-none" aria-live="polite">{noLimit ? "Any" : p.budget.max === 0 ? "₱0" : peso(p.budget.max!)}</output>
          <p className="mt-2 text-soft">{noLimit ? "Budget won't affect your plans" : p.budget.max === 0 ? "Free plans only" : "is comfortable for me"}</p>
          <div className={clsx("mt-4", noLimit && "pointer-events-none opacity-35")}>
            <Slider label="Most I'm comfortable spending" steps={BUDGET_STEPS} value={p.budget.max ?? 10000} format={(n) => (n ? peso(n) : "₱0")} onChange={(max) => set({ budget: { ...p.budget, max: max as Prefs["budget"]["max"] } })} />
            <div className="flex justify-between text-sm text-soft" aria-hidden><span>₱0</span><span>₱10,000</span></div>
          </div>
          <Chip on={noLimit} className="mt-3" onClick={() => set({ budget: { ...p.budget, max: noLimit ? 1000 : null } })}>No limit for this one</Chip>
        </div>
        {!noLimit && <div className="mt-5"><Firmness hard={p.budget.hard} onChange={(hard) => set({ budget: { ...p.budget, hard } })} firm="Count me out of anything over this." flexible="I could go a bit over if everyone's going." /></div>}
      </Flow>
    );
  }
  if (step === 2) {
    return (
      <Flow {...flow} title="What are you up for?" intro="Be honest. The group only sees totals, never who said what.">
        <ul className="grid gap-3">
          {activities.map((a) => (
            <li key={a.id} className="rounded-card bg-paper p-4">
              <div className="mb-3 px-1"><h2 className="text-2xl">{a.name}</h2><p className="text-soft">{CATEGORIES[a.category]}, {durationLabel(a.durationMin)}, {a.areas.map(areaName).join(" or ")}</p></div>
              <Segmented hideLabel label={`How do you feel about ${a.name}?`} value={p.ratings[a.id] ?? "ok"} options={[...RATING]} onChange={(r) => set({ ratings: { ...p.ratings, [a.id]: r } })} />
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[15px] text-soft">&ldquo;No way&rdquo; means you&apos;d skip it. The rest just nudge the ranking.</p>
        <fieldset className="mt-7">
          <legend className="font-display text-2xl">Things you usually enjoy</legend>
          <p className="mb-3 text-[15px] text-soft">Helps if the host adds something new later.</p>
          <div className="flex flex-wrap gap-2">{CATEGORY_IDS.map((c) => <Chip key={c} on={p.likedCategories.includes(c)} onClick={() => set({ likedCategories: toggle(p.likedCategories, c) })}>{CATEGORIES[c]}</Chip>)}</div>
        </fieldset>
      </Flow>
    );
  }
  if (step === 3) {
    const areas: AreaId[] = [...new Set(activities.flatMap((a) => a.areas))].filter((a) => a !== "tbd");
    const { from, maxMin } = p.travel;
    const ends = [1200, 1260, 1320, 1380, 1440, 1500, 1560].filter((m) => m > Math.min(...windows.map((w) => w.start)) + 60 && m < Math.max(...windows.map((w) => w.end)) + 30);
    const travel = (patch: Partial<Prefs["travel"]>) => set({ travel: { ...p.travel, ...patch } });
    return (
      <Flow {...flow} title="Getting there and home" intro="Skip anything that doesn't matter to you.">
        <div className="grid gap-8">
          <div className="grid gap-4">
            <Field label="Where are you coming from?" hint={from ? undefined : "Only used to estimate travel time. Nobody sees it."}>{(f) => <AreaSelect id={f.id} value={from ?? ""} empty="Choose an area" onChange={(a) => travel({ from: a === "tbd" ? null : a })} />}</Field>
            {from && areas.length > 0 && <p className="text-[15px] text-soft">Rough trip: {areas.map((a) => `${areaName(a)} ${travelText(travelMinutes(from, a) ?? 0)}`).join(", ")}.</p>}
            <div className="rounded-card bg-paper p-5">
              <div className="flex items-center justify-between gap-3"><p className="font-bold">Longest trip you&apos;d make</p><p className="font-display text-xl">{maxMin === null ? "Any" : travelText(maxMin)}</p></div>
              <div className={clsx(maxMin === null && "opacity-40")}><Slider label="Longest trip you'd make" steps={TRAVEL_STEPS} value={maxMin ?? 240} format={travelText} track="var(--color-purple)" onChange={(m) => travel({ maxMin: m as Prefs["travel"]["maxMin"] })} /></div>
              {maxMin === null ? <p className="text-[15px] text-soft">Move the slider to set a limit.</p> : <Button tone="ghost" className="min-h-11! px-0!" onClick={() => travel({ maxMin: null, hard: false })}>Remove limit</Button>}
              {maxMin !== null && !from && <p className="text-[15px] font-semibold">Choose where you&apos;re coming from so this can count.</p>}
            </div>
            {maxMin !== null && <Firmness hard={p.travel.hard} onChange={(hard) => travel({ hard })} firm="Count me out of anything farther." flexible="Farther is okay for a good plan." />}
          </div>
          {areas.length > 1 && (
            <fieldset><legend className="mb-3 font-bold">Areas you like</legend><div className="flex flex-wrap gap-2">{AREA_IDS.filter((a) => areas.includes(a)).map((a) => <Chip key={a} on={p.travel.preferredAreas.includes(a)} onClick={() => travel({ preferredAreas: toggle(p.travel.preferredAreas, a) })}>{AREAS[a].name}</Chip>)}</div></fieldset>
          )}
          {ends.length > 0 && (
            <div>
              <fieldset><legend className="mb-3 font-bold">Need to be done by</legend>
                <div className="flex flex-wrap gap-2">
                  <Chip on={p.latestEnd.at === null} onClick={() => set({ latestEnd: { at: null, hard: false } })}>No curfew</Chip>
                  {ends.map((m) => <Chip key={m} on={p.latestEnd.at === m} onClick={() => set({ latestEnd: { at: m, hard: p.latestEnd.at === null ? true : p.latestEnd.hard } })}>{clock(m) === "12 AM" ? "Midnight" : clock(m)}</Chip>)}
                </div>
              </fieldset>
              {p.latestEnd.at !== null && <div className="mt-4"><Firmness hard={p.latestEnd.hard} onChange={(hard) => set({ latestEnd: { ...p.latestEnd, hard } })} firm="Count me out of anything that ends later." flexible="A little later is fine." /></div>}
            </div>
          )}
        </div>
      </Flow>
    );
  }
  const needs = (patch: Partial<Prefs["needs"]>) => set({ needs: { ...p.needs, ...patch } });
  const hasNeeds = p.needs.tags.length > 0 || p.needs.note.trim() !== "";
  return (
    <Flow {...flow} title="How game are you?">
      <div className="grid gap-8">
        <div role="radiogroup" aria-label="Commitment" className="grid gap-2.5">
          {([["g", "G na G!", "Unless something big comes up, I'm there."], ["likely", "Most likely", "I want to go. Just need the details."], ["maybe", "Tingnan natin", "Interested, but don't count on me yet."]] as const).map(([v, t, h]) => (
            <label key={v} className={clsx("press flex items-center gap-4 rounded-card border-3 p-4 has-focus-visible:outline-3 has-focus-visible:outline-purple", p.commitment === v ? "border-ink bg-lime" : "border-transparent bg-paper")}>
              <input type="radio" name="commitment" className="sr-only" checked={p.commitment === v} onChange={() => set({ commitment: v })} />
              <span><span className="block font-display text-2xl leading-tight">{t}</span><span className={p.commitment === v ? "" : "text-soft"}>{h}</span></span>
            </label>
          ))}
        </div>
        <fieldset>
          <legend className="font-display text-2xl">Food or access needs</legend>
          <p className="mb-3 text-[15px] text-soft">Optional and private.</p>
          <div className="flex flex-wrap gap-2">{NEED_IDS.map((n) => <Chip key={n} on={p.needs.tags.includes(n)} onClick={() => needs({ tags: toggle(p.needs.tags, n) })}>{NEEDS[n]}</Chip>)}</div>
          <div className="mt-4"><Field label="Anything else?">{(f) => <input {...f} className="field" maxLength={200} value={p.needs.note} onChange={(e) => needs({ note: e.target.value })} placeholder="Allergic to peanuts" />}</Field></div>
          {hasNeeds && (
            <div className="mt-4 grid gap-5 rounded-card bg-paper p-5">
              {p.needs.tags.length > 0 && <Toggle on={p.needs.hard} onChange={(hard) => needs({ hard })} title="I can't go without these" hint="Skips places that haven't confirmed them." />}
              <Toggle on={p.needs.shareAnonymously} onChange={(shareAnonymously) => needs({ shareAnonymously })} title="Tell the organizers, without my name" hint={`So ${hostName} and any co-hosts can check with the venue. In a small group they might guess who it is.`} />
            </div>
          )}
        </fieldset>
        {props.allowNames && <div className="rounded-card bg-paper p-5"><Toggle on={p.showMyAvailability} onChange={(showMyAvailability) => set({ showMyAvailability })} title="Show my name on the availability map" hint="Only when you're free. Budget and everything else stay private." /></div>}
        <Lock>Only you can see these answers. The group sees totals.</Lock>
      </div>
    </Flow>
  );
}
