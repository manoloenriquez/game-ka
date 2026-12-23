"use client";
import { useState } from "react";
import { api, messageOf } from "@/lib/client";
import type { Avatar as A } from "@/lib/shared/schemas";
import { AvatarPicker } from "../ui/AvatarPicker";
import { Button, Field } from "../ui/ui";

export function JoinForm({ slug, name: initialName = "", avatar: initialAvatar, onDone, label = "G ako!" }: {
  slug: string; name?: string; avatar: A; onDone: () => void | Promise<void>; label?: string;
}) {
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState(initialAvatar);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form noValidate className="grid grid-cols-1 gap-5" onSubmit={async (e) => {
      e.preventDefault();
      if (!name.trim()) return setError("Add a name your friends will recognize");
      setBusy(true);
      try {
        await api(`/hangouts/${slug}/join`, { name, avatar });
        await onDone();
      } catch (err) {
        setError(messageOf(err));
      } finally {
        setBusy(false);
      }
    }}>
      <Field label="Your name" error={error}>
        {(p) => <input {...p} className="field text-lg!" maxLength={30} value={name} onChange={(e) => { setName(e.target.value); setError(null); }} placeholder="What the group calls you" autoComplete="nickname" enterKeyHint="go" />}
      </Field>
      <AvatarPicker value={avatar} onChange={setAvatar} />
      <Button type="submit" size="lg" busy={busy}>{label}</Button>
    </form>
  );
}
