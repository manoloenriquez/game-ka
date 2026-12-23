"use client";
import clsx from "clsx";
import { AVATARS, AVATAR_COLORS, AVATAR_IDS } from "@/lib/shared/catalog";
import type { Avatar as A } from "@/lib/shared/schemas";
import { AVATAR_HEX, Avatar } from "./Avatar";
import { Button } from "./ui";

export const randomAvatar = (): A => ({
  id: AVATAR_IDS[Math.floor(Math.random() * AVATAR_IDS.length)]!,
  color: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)]!,
});

export function AvatarPicker({ value, onChange }: { value: A; onChange: (a: A) => void }) {
  return (
    <div>
      <div className="flex items-center gap-4">
        <Avatar value={value} size={92} />
        <div>
          <p className="font-display text-2xl">{AVATARS[value.id]}</p>
          <Button tone="paper" className="mt-2 min-h-11!" onClick={() => { let next = randomAvatar(); while (next.id === value.id) next = randomAvatar(); onChange(next); }}>Shuffle</Button>
        </div>
      </div>
      <div role="group" aria-label="Character" className="no-scrollbar -mx-5 mt-4 flex gap-2 overflow-x-auto px-5 py-1.5 sm:mx-0 sm:flex-wrap sm:px-0">
        {AVATAR_IDS.map((id) => (
          <button key={id} type="button" aria-pressed={id === value.id} aria-label={AVATARS[id]} onClick={() => onChange({ ...value, id })}
            className={clsx("press shrink-0 rounded-full", id === value.id && "ring-4 ring-ink")}><Avatar value={{ id, color: value.color }} size={52} /></button>
        ))}
      </div>
      <div role="group" aria-label="Color" className="mt-3 flex flex-wrap gap-2">
        {AVATAR_COLORS.map((c) => (
          <button key={c} type="button" aria-pressed={c === value.color} aria-label={c} onClick={() => onChange({ ...value, color: c })}
            className={clsx("press size-11 rounded-full", c === value.color && "ring-4 ring-ink ring-inset")} style={{ background: AVATAR_HEX[c] }} />
        ))}
      </div>
    </div>
  );
}
