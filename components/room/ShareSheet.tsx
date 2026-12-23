"use client";
import { useEffect, useState } from "react";
import { copyText } from "@/lib/client";
import { Button, Sheet } from "../ui/ui";

export function CopyRow({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const [done, setDone] = useState(false);
  return (
    <div>
      <p className="font-bold">{label}</p>
      {hint && <p className="mb-2 text-[15px] text-soft">{hint}</p>}
      <div className="flex items-center gap-2 rounded-field border-2 border-line bg-paper p-1.5 pl-4">
        <input readOnly value={value} aria-label={label} onFocus={(e) => e.target.select()} className="min-w-0 flex-1 bg-transparent text-soft outline-none" />
        <Button tone="ink" className="min-h-11!" onClick={async () => { if (await copyText(value)) { setDone(true); setTimeout(() => setDone(false), 2000); } }}>{done ? "Copied" : "Copy"}</Button>
      </div>
      <span className="sr-only" aria-live="polite">{done ? "Copied" : ""}</span>
    </div>
  );
}

const keyStore = (slug: string) => `gk-organizer-${slug}`;
/** Only this tab remembers the key, so the host can still copy it until they close the tab. */
export function keepOrganizerKey(slug: string, key: string) {
  try { sessionStorage.setItem(keyStore(slug), key); } catch {}
}
export const organizerLink = (slug: string, key: string) => `${window.location.origin}/h/${slug}/organizer#k=${key}`;

export function ShareSheet({ open, onClose, slug, title, fresh }: { open: boolean; onClose: () => void; slug: string; title: string; fresh: boolean }) {
  const [key, setKey] = useState<string | null>(null);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only values
    setCanShare(typeof navigator.share === "function");
    try { setKey(sessionStorage.getItem(keyStore(slug))); } catch {}
  }, [open, slug]);
  if (!open) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;
  const url = `${window.location.origin}/h/${slug}`;
  const text = `Game ka? ${title}. Sagot ka dito, private ang answers mo:`;
  return (
    <Sheet open onClose={onClose} title={fresh ? "Ready na! Send it to the chat" : "Invite friends"}>
      <div className="grid gap-6">
        {canShare && <Button size="lg" onClick={() => navigator.share({ title, text, url }).catch(() => {})}>Share to the group chat</Button>}
        <CopyRow label="Invite link" value={url} hint="Anyone with this link can join." />
        {key && (
          <div className="rounded-card bg-purple-soft p-4">
            <CopyRow label="Your organizer link" value={organizerLink(slug, key)} hint="Keep this one to yourself. It lets you manage the hangout from another phone or browser. Save it now, it's gone once you close this tab." />
          </div>
        )}
        {fresh && <Button tone="paper" size="lg" onClick={onClose}>Go to the hangout</Button>}
      </div>
    </Sheet>
  );
}
