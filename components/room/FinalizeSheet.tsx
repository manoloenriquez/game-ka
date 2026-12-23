"use client";
import { useState } from "react";
import { api, messageOf } from "@/lib/client";
import { areaName, type AreaId } from "@/lib/shared/catalog";
import { clockRange, peso, planDay, type Day } from "@/lib/shared/time";
import { Button, ErrorNote, Field, Sheet } from "../ui/ui";

export type FinalizeTarget = { key: string; name: string; area: AreaId; venue: string; date: Day; start: number; end: number; cost: number };

export function FinalizeSheet({ target, slug, planRev, onClose, onDone }: {
  target: FinalizeTarget | null; slug: string; planRev: number; onClose: () => void; onDone: () => Promise<void>;
}) {
  return (
    <Sheet open={target !== null} onClose={onClose} title="Make it final?">
      {target && <Body key={target.key} target={target} slug={slug} planRev={planRev} onClose={onClose} onDone={onDone} />}
    </Sheet>
  );
}

function Body({ target, slug, planRev, onClose, onDone }: { target: FinalizeTarget; slug: string; planRev: number; onClose: () => void; onDone: () => Promise<void> }) {
  // What the organizer read when they opened this sheet, not whatever arrives while they type.
  const [rev] = useState(planRev);
  const [venue, setVenue] = useState(target.venue);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form className="grid gap-5" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      try {
        await api(`/hangouts/${slug}/manage`, { action: "finalize", planKey: target.key, venue, note, planRev: rev });
        onClose();
      } catch (err) {
        setError(messageOf(err));
      } finally {
        await onDone().catch(() => {});
        setBusy(false);
      }
    }}>
      <div className="rounded-card bg-purple p-5 text-cream">
        <p className="font-display text-3xl leading-none">{target.name}</p>
        <p className="mt-2 text-lg">{planDay(target)}<br />{clockRange(target.start, target.end)}, {areaName(target.area)}<br />{target.cost ? `About ${peso(target.cost)} each` : "Free"}</p>
      </div>
      <Field label="Venue or meeting place" hint="Used for directions and the calendar invite.">{(p) => <input {...p} className="field" maxLength={120} value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="Meet at the main entrance" />}</Field>
      <Field label="Note to the group (optional)">{(p) => <textarea {...p} className="field" rows={2} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Bring extra socks" />}</Field>
      <p className="text-soft">Voting and replies stop, and everyone gets asked to confirm. You can reopen planning later.</p>
      <ErrorNote>{error}</ErrorNote>
      {error ? <Button tone="ink" size="lg" onClick={onClose}>Check the plans again</Button> : <Button type="submit" size="lg" busy={busy}>Tuloy na tuloy!</Button>}
    </form>
  );
}
