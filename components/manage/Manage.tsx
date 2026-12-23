"use client";
import Link from "next/link";
import { useState } from "react";
import { api, messageOf } from "@/lib/client";
import { longestStretch } from "@/lib/engine/evaluate";
import { areaName, type AreaId } from "@/lib/shared/catalog";
import { scheduleKey, type ManageInput } from "@/lib/shared/schemas";
import { addDays, clock, dayShort, durationLabel, formatInstant, manilaDay, manilaInstant, type Day } from "@/lib/shared/time";
import type { HangoutView } from "@/lib/shared/view";
import { ActivityEditor } from "../create/ActivityEditor";
import { Calendar } from "../create/Calendar";
import { ActivityList } from "../create/CreateFlow";
import { WindowPicker, type Range } from "../create/WindowPicker";
import { FinalizeSheet, type FinalizeTarget } from "../room/FinalizeSheet";
import { LiveBadge } from "../room/LiveBadge";
import { CopyRow, keepOrganizerKey, organizerLink } from "../room/ShareSheet";
import { useHangout } from "../room/useHangout";
import { Avatar } from "../ui/Avatar";
import { useToast } from "../ui/toast";
import { Button, Chip, Field, Sheet } from "../ui/ui";
import { buttonClass } from "../ui/button-class";

const STATUS = {
  open: ["Taking replies", "Friends can join, answer and vote."],
  closed: ["Voting only", "Answers are locked. People can still vote."],
  finalized: ["Final", "People are confirming attendance."],
  cancelled: ["Cancelled", "Nobody can join or reply."],
} as const;

export function Manage({ initial }: { initial: HangoutView }) {
  const { view: v, link, refresh } = useHangout(initial);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<"activity" | "schedule" | "pick" | "cancel" | null>(null);
  const [target, setTarget] = useState<FinalizeTarget | null>(null);
  const [newLink, setNewLink] = useState<string | null>(null);

  const run = async (body: ManageInput, done: string): Promise<{ organizerKey?: string } | null> => {
    setBusy(true);
    let result: { organizerKey?: string } | null = null;
    try {
      result = await api<{ organizerKey?: string }>(`/hangouts/${v.slug}/manage`, body);
      toast(done, "lime");
      setSheet(null);
    } catch (e) {
      toast(messageOf(e), "danger");
    }
    await refresh().catch(() => {});
    setBusy(false);
    return result;
  };
  if (!v.organizer) {
    return <main className="mx-auto max-w-md px-5 pt-24 text-center"><h1 className="text-4xl">You&apos;re no longer an organizer here</h1><Link href={`/h/${v.slug}`} className={buttonClass("orange", "lg", "mt-6")}>Back to the hangout</Link></main>;
  }
  const planning = v.status === "open" || v.status === "closed";
  const today = manilaDay();
  const last = v.dates.at(-1) ?? today;
  const deadlines = [...new Set([today, addDays(today, 1), addDays(today, 3), addDays(v.dates[0] ?? today, -1), v.dates[0] ?? today])].filter((d) => d >= today && d <= last).sort();
  const [title, hint] = v.status === "open" && !v.repliesOpen ? ["Deadline passed", "Answers are locked until you move the deadline."] : STATUS[v.status];

  return (
    <main className="mx-auto max-w-2xl px-5 pt-5 pb-24">
      <div className="flex items-center justify-between"><Link href={`/h/${v.slug}`} className={buttonClass("paper")}>Back to hangout</Link><LiveBadge link={link} /></div>
      <h1 className="mt-8 text-[clamp(2.4rem,10vw,3.6rem)]">Manage {v.title}</h1>

      <section className="mt-7 rounded-[32px] bg-purple p-6 text-cream">
        <h2 className="text-3xl">{title}</h2>
        <p className="mt-1 text-lg">{hint} {v.replies} of {v.people.length} replied.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          {v.status === "open" && v.repliesOpen && <Button tone="lime" busy={busy} onClick={() => run({ action: "close" }, "Replies closed")}>Close replies</Button>}
          {(v.status !== "open" || !v.repliesOpen) && <Button tone="lime" busy={busy} onClick={() => run({ action: "reopen" }, "Planning is open again")}>Reopen planning</Button>}
          {planning && <Button tone="paper" onClick={() => setSheet("pick")}>Pick the plan myself</Button>}
        </div>
        {v.status === "finalized" && <p className="mt-3">Reopening clears the {v.final!.going.length + v.final!.declined} confirmations so far. Answers and votes stay.</p>}
      </section>

      {planning && (
        <>
          <section className="mt-10" aria-labelledby="acts">
            <h2 id="acts" className="text-3xl">Activities</h2>
            <p className="mt-1 mb-4 text-soft">To change a price, remove the activity and add it again. That way nobody&apos;s vote ends up on a different deal.</p>
            <ActivityList activities={v.activities} onRemove={(i) => !busy && run({ action: "removeActivity", activityId: v.activities[i]!.id }, "Activity removed")} />
            <Button tone="lime" size="lg" className="mt-3 w-full" onClick={() => setSheet("activity")}>Add an activity</Button>
          </section>
          <section className="mt-10" aria-labelledby="dates">
            <h2 id="dates" className="text-3xl">Dates and times</h2>
            <p className="mt-2 text-lg">{v.dates.map(dayShort).join(", ")}</p>
            <p className="text-soft">{v.windows.map((w) => `${w.label} (${clock(w.start)} to ${clock(w.end)})`).join(", ")}</p>
            <Button tone="paper" className="mt-3" onClick={() => setSheet("schedule")}>Edit dates and times</Button>
          </section>
          <section className="mt-10" aria-labelledby="deadline">
            <h2 id="deadline" className="text-3xl">Reply deadline</h2>
            <p className="mt-2 mb-3 text-soft">{v.deadlineAt ? `Closes ${formatInstant(v.deadlineAt)}` : "No deadline set"}</p>
            <div className="flex flex-wrap gap-2">
              <Chip on={!v.deadlineAt} disabled={busy} onClick={() => run({ action: "setDeadline", deadlineDay: null }, "Deadline removed")}>No deadline</Chip>
              {deadlines.map((d) => <Chip key={d} disabled={busy} on={v.deadlineAt ? manilaDay(new Date(v.deadlineAt)) === d : false} onClick={() => run({ action: "setDeadline", deadlineDay: d }, `Replies close ${dayShort(d)}`)}>{d === today ? "Tonight" : dayShort(d)}</Chip>)}
            </div>
          </section>
        </>
      )}

      <section className="mt-10" aria-labelledby="people">
        <h2 id="people" className="text-3xl">People</h2>
        <ul className="mt-3 divide-y-2 divide-line">
          {v.people.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2.5"><Avatar value={p.avatar} size={44} /><span className="mr-auto font-bold">{p.name}</span>
              {p.isOrganizer ? <span className="text-soft">Host</span> : <ConfirmButton label="Remove" confirm="Tap to confirm" name={p.name} disabled={busy} onConfirm={() => run({ action: "removeParticipant", participantId: p.id }, `${p.name} was removed`)} />}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[15px] text-soft">Removing someone also deletes their answers and vote.</p>
      </section>

      {v.organizer.isCreator && (
        <section className="mt-10 rounded-[32px] bg-paper p-6" aria-labelledby="key">
          <h2 id="key" className="text-2xl">Organizer link</h2>
          <p className="mt-1 mb-4 text-soft">Opens these controls on another phone or for a co-host. Making a new one switches off the old link and any co-hosts.</p>
          {newLink ? <CopyRow label="New organizer link" value={newLink} hint="Save it now. It's gone once you close this tab." /> : (
            <Button tone="ink" busy={busy} onClick={async () => { const r = await run({ action: "rotateOrganizerKey" }, "New link ready"); if (r?.organizerKey) { keepOrganizerKey(v.slug, r.organizerKey); setNewLink(organizerLink(v.slug, r.organizerKey)); } }}>Make a new organizer link</Button>
          )}
        </section>
      )}
      {v.status !== "cancelled" && <Button tone="danger" className="mt-10 w-full" size="lg" onClick={() => setSheet("cancel")}>Cancel this hangout</Button>}

      <Sheet open={sheet === "activity"} onClose={() => setSheet(null)} title="New activity">
        <p className="mb-4 text-soft">People who already replied will be asked about it.</p>
        <ActivityEditor defaultArea={v.area} busy={busy} saveLabel="Add activity" onSave={(activity) => run({ action: "addActivity", activity }, `${activity.name} added`)} />
      </Sheet>
      <Sheet open={sheet === "schedule"} onClose={() => setSheet(null)} title="Dates and times">
        <ScheduleEditor view={v} busy={busy} onSave={(dates, windows, basedOn) => run({ action: "setSchedule", dates, windows, basedOn }, "Schedule updated")} />
      </Sheet>
      <Sheet open={sheet === "pick"} onClose={() => setSheet(null)} title="Pick the plan yourself">
        <ManualPick view={v} onPick={(t) => { setSheet(null); setTarget(t); }} />
      </Sheet>
      <Sheet open={sheet === "cancel"} onClose={() => setSheet(null)} title="Cancel this hangout?">
        <p className="text-lg">Everyone will see that it&apos;s cancelled. Confirmations are cleared. You can reopen it later.</p>
        <div className="mt-6 grid gap-3"><Button tone="danger" size="lg" busy={busy} onClick={() => run({ action: "cancel" }, "Hangout cancelled")}>Yes, cancel it</Button><Button tone="paper" size="lg" onClick={() => setSheet(null)}>Keep it going</Button></div>
      </Sheet>
      <FinalizeSheet target={target} slug={v.slug} planRev={v.planRev} onClose={() => setTarget(null)} onDone={refresh} />
    </main>
  );
}

/** Asks for a second tap instead of a browser popup, which Messenger's in-app browser can block. */
function ConfirmButton({ label, confirm, name, disabled, onConfirm }: { label: string; confirm: string; name: string; disabled: boolean; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  return <Button tone={armed ? "danger" : "ghost"} className="min-h-11!" aria-label={`${armed ? confirm : label} ${name}`} disabled={disabled} onBlur={() => setArmed(false)} onClick={() => (armed ? onConfirm() : setArmed(true))}>{armed ? confirm : label}</Button>;
}

function ScheduleEditor({ view, busy, onSave }: { view: HangoutView; busy: boolean; onSave: (d: Day[], w: Range[], basedOn: string) => void }) {
  const theirs = () => view.windows.map(({ label, start, end }) => ({ label, start, end }));
  const upcoming = () => view.dates.filter((d) => d >= manilaDay());
  const latest = scheduleKey(view.dates, view.windows);
  const [basedOn, setBasedOn] = useState(latest);
  const [dates, setDates] = useState(upcoming);
  const [windows, setWindows] = useState<Range[]>(theirs);
  const longest = longestStretch(windows.map((w) => ({ id: "", ...w })));
  const tooLong = view.activities.find((a) => a.durationMin > longest);
  return (
    <div className="grid gap-6">
      <Calendar value={dates} onChange={setDates} />
      <WindowPicker value={windows} onChange={setWindows} />
      <p className="text-soft">Answers for dates and times you keep stay as they are. People will be asked about anything new.</p>
      {windows.length > 0 && tooLong && <p className="font-semibold text-danger">{tooLong.name} takes {durationLabel(tooLong.durationMin)} and won&apos;t fit these times.</p>}
      {basedOn !== latest && (
        <div role="alert" className="grid gap-3 rounded-card bg-mango p-5">
          <p className="font-bold">Another organizer just changed these</p>
          <p>Now: {view.dates.map(dayShort).join(", ")}. {view.windows.map((w) => `${w.label} (${clock(w.start)} to ${clock(w.end)})`).join(", ")}.</p>
          <div className="flex flex-wrap gap-2">
            <Button tone="ink" onClick={() => { setDates(upcoming()); setWindows(theirs()); setBasedOn(latest); }}>Start from theirs</Button>
            <Button tone="paper" onClick={() => setBasedOn(latest)}>Keep mine</Button>
          </div>
        </div>
      )}
      <Button size="lg" tone="ink" busy={busy} disabled={basedOn !== latest || !dates.length || !windows.length || Boolean(tooLong)} onClick={() => onSave(dates, windows, basedOn)}>Save dates and times</Button>
    </div>
  );
}

function ManualPick({ view, onPick }: { view: HangoutView; onPick: (t: FinalizeTarget) => void }) {
  const [now] = useState(() => new Date());
  const [id, setId] = useState(view.activities[0]!.id);
  const [picked, setDate] = useState<Day | null>(null);
  const activity = view.activities.find((a) => a.id === id) ?? view.activities[0]!;
  const [area, setArea] = useState<AreaId>(activity.areas[0]!);
  // Same half-hour grid the recommendations use.
  const grid: number[] = [];
  const sorted = view.windows;
  for (const w of sorted) for (let s = w.start; s < w.end; s += 30) {
    let end = w.end;
    for (const n of sorted) if (n.start === end) end = n.end;
    if (s + activity.durationMin <= end) grid.push(s);
  }
  const startsOn = (d: Day) => grid.filter((s) => manilaInstant(d, s) > now);
  const dates = view.dates.filter((d) => startsOn(d).length);
  const date = picked && dates.includes(picked) ? picked : (dates[0] ?? "");
  const starts = date ? startsOn(date) : [];
  const [start, setStart] = useState(-1);
  const realStart = starts.includes(start) ? start : (starts[0] ?? 0);
  const realArea = activity.areas.includes(area) ? area : activity.areas[0]!;
  if (!dates.length) return <p className="text-lg">All the dates have passed. Add new ones first.</p>;
  return (
    <div className="grid gap-5">
      <p className="text-soft">For when the group already agreed somewhere else.</p>
      <Field label="Activity">{(p) => <select {...p} className="field" value={activity.id} onChange={(e) => setId(e.target.value)}>{view.activities.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>}</Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date">{(p) => <select {...p} className="field" value={date} onChange={(e) => setDate(e.target.value)}>{dates.map((d) => <option key={d} value={d}>{dayShort(d)}</option>)}</select>}</Field>
        <Field label="Start">{(p) => <select {...p} className="field" value={realStart} onChange={(e) => setStart(Number(e.target.value))}>{starts.map((s) => <option key={s} value={s}>{clock(s)}{s >= 1440 && " (next day)"}</option>)}</select>}</Field>
      </div>
      {activity.areas.length > 1 && <Field label="Area">{(p) => <select {...p} className="field" value={realArea} onChange={(e) => setArea(e.target.value as AreaId)}>{activity.areas.map((a) => <option key={a} value={a}>{areaName(a)}</option>)}</select>}</Field>}
      <Button size="lg" onClick={() => onPick({ key: `${activity.id}~${realArea}~${date}~${realStart}`, name: activity.name, area: realArea, venue: activity.venue, date, start: realStart, end: realStart + activity.durationMin, cost: activity.cost })}>Continue</Button>
    </div>
  );
}
