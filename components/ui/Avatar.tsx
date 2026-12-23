import clsx from "clsx";
import { AVATARS, type AvatarColor, type AvatarId } from "@/lib/shared/catalog";
import type { Avatar as AvatarValue } from "@/lib/shared/schemas";

export const AVATAR_HEX: Record<AvatarColor, string> = {
  orange: "#FF6B2C", purple: "#8B4BE8", lime: "#C8F031", pink: "#FF8FB8", sky: "#7CC8FF", mango: "#FFC53D",
};
const INK = "#2B0F3A";

/** The same friendly face on every character. */
const Face = ({ y = 54, ink = INK, gap = 11 }: { y?: number; ink?: string; gap?: number }) => (
  <g>
    <circle cx={50 - gap} cy={y} r="3.6" fill={ink} />
    <circle cx={50 + gap} cy={y} r="3.6" fill={ink} />
    <path d={`M${44} ${y + 6}q6 7 12 0`} stroke={ink} strokeWidth="3.2" strokeLinecap="round" fill="none" />
    <circle cx={50 - gap - 7} cy={y + 6} r="3.6" fill="#FF6B6B" opacity=".5" />
    <circle cx={50 + gap + 7} cy={y + 6} r="3.6" fill="#FF6B6B" opacity=".5" />
  </g>
);

const CHARACTERS: Record<AvatarId, React.ReactNode> = {
  mangga: (<><path d="M22 58c0-24 18-38 36-34 20 4 26 24 18 40-9 18-54 24-54-6Z" fill="#FFB51F" stroke={INK} strokeWidth="3" /><path d="M58 24q2-10 16-12-2 12-16 12Z" fill="#2F9E5B" stroke={INK} strokeWidth="3" /><Face /></>),
  siopao: (<><path d="M18 64c0-22 16-36 32-36s32 14 32 36c0 12-64 12-64 0Z" fill="#FFFDF7" stroke={INK} strokeWidth="3" /><path d="M50 28q-10 4-12 12M50 28q0 6 0 12M50 28q10 4 12 12" stroke="#CDB9A0" strokeWidth="3" fill="none" strokeLinecap="round" /><Face y={56} /></>),
  pandesal: (<><rect x="20" y="32" width="60" height="44" rx="20" fill="#D98A3D" stroke={INK} strokeWidth="3" /><path d="M32 40q18-8 36 0" stroke="#F6C98B" strokeWidth="5" strokeLinecap="round" fill="none" /><Face y={56} /></>),
  calamansi: (<><circle cx="50" cy="54" r="29" fill="#2F9E5B" stroke={INK} strokeWidth="3" /><circle cx="50" cy="54" r="22" fill="#E6F78A" /><path d="M50 25q6-12 20-10-4 12-20 10Z" fill="#1F7F48" stroke={INK} strokeWidth="3" /><Face /></>),
  ube: (<><path d="M50 18c18 4 28 20 26 38-2 16-12 26-26 26S26 72 24 56c-2-18 8-34 26-38Z" fill="#7B2FD6" stroke={INK} strokeWidth="3" /><path d="M36 34q4-6 8-7M62 72q6-3 7-8" stroke="#B98AF5" strokeWidth="4" strokeLinecap="round" fill="none" /><Face ink="#FFFDF7" y={52} /></>),
  taho: (<><path d="M28 32h44l-6 48q-1 4-5 4H39q-4 0-5-4Z" fill="#FFFDF7" stroke={INK} strokeWidth="3" /><path d="M28 32h44l-2 14q-8 6-16 0-8 6-16 0-4 2-8 0Z" fill="#9A4F1E" /><path d="M56 32l8-20" stroke="#FF6B2C" strokeWidth="6" strokeLinecap="round" /><circle cx="42" cy="38" r="3.5" fill="#FFE3D1" /><circle cx="54" cy="40" r="3.5" fill="#FFE3D1" /><Face y={62} /></>),
  halohalo: (<><path d="M26 44h48l-8 34q-1 6-7 6H41q-6 0-7-6Z" fill="#FFD6E5" stroke={INK} strokeWidth="3" /><path d="M26 44q2-22 24-22t24 22Z" fill="#FFFDF7" stroke={INK} strokeWidth="3" /><circle cx="42" cy="30" r="10" fill="#7B2FD6" stroke={INK} strokeWidth="3" /><rect x="56" y="20" width="14" height="14" rx="3" fill="#FFC53D" stroke={INK} strokeWidth="3" /><Face y={58} /></>),
  sorbetes: (<><path d="M32 52h36L50 88Z" fill="#E8A857" stroke={INK} strokeWidth="3" strokeLinejoin="round" /><circle cx="50" cy="40" r="25" fill="#C8F031" stroke={INK} strokeWidth="3" /><path d="M25 46q6 12 12 2 6 10 13 1 7 9 13-1 6 10 12-2" fill="#C8F031" stroke={INK} strokeWidth="3" /><Face y={36} /></>),
  parol: (<><path d="M50 12l10 24 26 2-20 17 7 26-23-14-23 14 7-26-20-17 26-2Z" fill="#FF6B2C" stroke={INK} strokeWidth="3" strokeLinejoin="round" /><path d="M27 81l-5 12M73 81l5 12" stroke="#6A1FD0" strokeWidth="5" strokeLinecap="round" /><circle cx="50" cy="52" r="17" fill="#FFE08A" /><Face y={50} gap={7} /></>),
  kalabaw: (<><path d="M30 38Q8 36 10 18q14 14 28 10M70 38q22-2 20-20-14 14-28 10" fill="#F2E3C6" stroke={INK} strokeWidth="3" strokeLinejoin="round" /><path d="M28 44q0-20 22-20t22 20l-4 26q-2 14-18 14T32 70Z" fill="#7C7392" stroke={INK} strokeWidth="3" /><ellipse cx="50" cy="71" rx="17" ry="11" fill="#B5AEC6" /><circle cx="44" cy="70" r="2.6" fill={INK} /><circle cx="56" cy="70" r="2.6" fill={INK} /><circle cx="40" cy="50" r="3.8" fill={INK} /><circle cx="60" cy="50" r="3.8" fill={INK} /></>),
  tarsier: (<><path d="M22 42q-10-16 4-22 12 2 14 14M78 42q10-16-4-22-12 2-14 14" fill="#C98B5E" stroke={INK} strokeWidth="3" /><circle cx="50" cy="54" r="29" fill="#B87445" stroke={INK} strokeWidth="3" /><circle cx="38" cy="50" r="12" fill="#FFF4DF" stroke={INK} strokeWidth="3" /><circle cx="62" cy="50" r="12" fill="#FFF4DF" stroke={INK} strokeWidth="3" /><circle cx="39" cy="51" r="5" fill={INK} /><circle cx="61" cy="51" r="5" fill={INK} /><path d="M45 69q5 5 10 0" stroke={INK} strokeWidth="3.2" strokeLinecap="round" fill="none" /></>),
  itlog: (<><path d="M18 56q-4-22 16-24 8-16 26-8 22-2 22 20 10 18-10 26-12 14-28 6-22 4-26-20Z" fill="#FFFDF7" stroke={INK} strokeWidth="3" /><circle cx="50" cy="52" r="20" fill="#FFB51F" /><Face y={49} gap={8} /></>),
};

export function Avatar({ value, size = 48, name, className }: { value: AvatarValue; size?: number; name?: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100" width={size} height={size}
      className={clsx("shrink-0 rounded-full", className)}
      style={{ background: AVATAR_HEX[value.color] }}
      role={name ? "img" : undefined} aria-label={name} aria-hidden={name ? undefined : true}
    >
      <g transform="translate(8 8) scale(.84)">{CHARACTERS[value.id]}</g>
    </svg>
  );
}

export function AvatarStack({ people, max = 6, size = 40, ring = "ring-cream" }: {
  people: { id: string; name: string; avatar: AvatarValue }[]; max?: number; size?: number; ring?: string;
}) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <div className="flex items-center" role="group" aria-label={people.map((p) => p.name).join(", ")}>
      {shown.map((p) => (
        <span key={p.id} title={p.name} className={clsx("-ml-2.5 rounded-full ring-3 first:ml-0", ring)}>
          <Avatar value={p.avatar} size={size} />
        </span>
      ))}
      {rest > 0 && (
        <span className={clsx("-ml-2.5 grid place-items-center rounded-full bg-ink text-sm font-bold text-cream ring-3", ring)} style={{ width: size, height: size }}>
          +{rest}
        </span>
      )}
    </div>
  );
}

export const avatarName = (id: AvatarId) => AVATARS[id];
