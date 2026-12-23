"use client";
import clsx from "clsx";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { copyText } from "@/lib/client";
import { areaName } from "@/lib/shared/catalog";
import { directionsUrl } from "@/lib/shared/ics";
import { clockRange, manilaInstant, peso, planDay } from "@/lib/shared/time";
import type { HangoutView } from "@/lib/shared/view";
import { AvatarStack } from "../ui/Avatar";
import { useToast } from "../ui/toast";
import { Button } from "../ui/ui";
import { buttonClass } from "../ui/button-class";

type Final = NonNullable<HangoutView["final"]>;

export function chatSummary(v: Pick<HangoutView, "title">, f: Final, url: string): string {
  return [
    `TULOY NA! ${v.title}`,
    f.name,
    `${planDay(f)}, ${clockRange(f.start, f.end)}`,
    [f.venue, areaName(f.area)].filter(Boolean).join(", "),
    f.cost ? `About ${peso(f.cost)} each` : "Free",
    f.going.length ? `Going: ${f.going.map((p) => p.name).join(", ")}` : null,
    f.note || null,
    `Confirm here: ${url}`,
  ].filter(Boolean).join("\n");
}

function Countdown({ final: f }: { final: Final }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the clock starts in the browser so server HTML matches
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return <div className="h-[76px]" />;
  const start = manilaInstant(f.date, f.start).getTime();
  const end = manilaInstant(f.date, f.end).getTime();
  if (now >= end) return <p className="font-display text-3xl">Sana all! Hope it was fun.</p>;
  if (now >= start) return <p className="font-display text-3xl">Happening now!</p>;
  const s = Math.floor((start - now) / 1000);
  const parts = [[Math.floor(s / 86400), "days"], [Math.floor((s % 86400) / 3600), "hours"], [Math.floor((s % 3600) / 60), "min"], [s % 60, "sec"]] as const;
  return (
    <div role="timer" aria-label={`${parts[0][0]} days and ${parts[1][0]} hours to go`} className="grid grid-cols-4 gap-2 text-center">
      {parts.map(([n, unit]) => <div key={unit} aria-hidden className="rounded-2xl bg-ink py-2.5 text-cream"><span className="block font-display text-3xl leading-none tabular-nums">{n}</span><span className="text-sm">{unit}</span></div>)}
    </div>
  );
}

const CONFETTI = ["#FF6B2C", "#6A1FD0", "#C8F031", "#FF8FB8", "#FFC53D", "#7CC8FF"];
/** Loose banderitas falling once, right after a plan becomes final. */
export function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40 overflow-hidden motion-reduce:hidden">
      {Array.from({ length: 42 }, (_, i) => {
        const r = (n: number) => ((Math.sin(i * 99.7 + n * 13.1) + 1) / 2);
        return (
          <motion.span key={i} className="absolute top-0 h-7 w-5" style={{ left: `${r(1) * 100}%`, background: CONFETTI[i % 6], clipPath: "polygon(0 0,100% 0,100% 70%,50% 100%,0 70%)" }}
            initial={{ y: "-10vh", rotate: r(2) * 360 }} animate={{ y: "110vh", x: (r(3) - 0.5) * 160, rotate: r(2) * 360 + (r(4) - 0.5) * 720 }}
            transition={{ duration: 2.4 + r(5) * 1.8, delay: r(6) * 0.7, ease: [0.3, 0.2, 0.6, 1] }} />
        );
      })}
    </div>
  );
}

export function FinalPlan({ view, onRsvp, busy }: { view: HangoutView; onRsvp: (s: "going" | "declined") => void; busy: boolean }) {
  const f = view.final!;
  const toast = useToast();
  const [canShare, setCanShare] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- browser capability
  useEffect(() => setCanShare(typeof navigator.share === "function"), []);
  const url = () => `${window.location.origin}/h/${view.slug}`;
  const rsvp = view.me?.rsvp;
  return (
    <section aria-label="Final plan" className="grid grid-cols-1 gap-5">
      <div className="overflow-hidden rounded-[36px] bg-lime">
        <div className="p-6 sm:p-9">
          <p className="inline-block -rotate-2 rounded-xl bg-ink px-3 py-1.5 font-display text-xl text-lime">Tuloy na tuloy!</p>
          <h2 className="mt-4 text-[clamp(2.6rem,11vw,4.6rem)]">{f.name}</h2>
          <dl className="mt-6 grid gap-4 text-xl leading-snug font-bold sm:grid-cols-2">
            <div><dt className="text-base font-medium">When</dt><dd>{planDay(f)}<br />{clockRange(f.start, f.end)}</dd></div>
            <div><dt className="text-base font-medium">Where</dt><dd>{f.venue || areaName(f.area)}{f.venue && <span className="block font-medium">{areaName(f.area)}</span>}</dd></div>
            <div><dt className="text-base font-medium">Cost each</dt><dd>{f.cost ? `About ${peso(f.cost)}` : "Free"}</dd></div>
            {f.note && <div><dt className="text-base font-medium">Note from {view.hostName}</dt><dd className="font-medium">{f.note}</dd></div>}
          </dl>
          <div className="mt-7"><Countdown final={f} /></div>
        </div>
      </div>

      {view.me && (
        <div className="rounded-[32px] bg-paper p-6">
          <h3 className="text-2xl">{rsvp === "going" ? "G ka! See you there" : rsvp === "declined" ? "Sayang! You're passing this time" : "Are you going?"}</h3>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button type="button" aria-pressed={rsvp === "going"} disabled={busy} onClick={() => onRsvp("going")} className={clsx("press min-h-14 rounded-full text-lg font-bold", rsvp === "going" ? "bg-ink text-cream" : "bg-orange text-ink")}>{rsvp === "going" ? "G ako! ✓" : "G ako!"}</button>
            <button type="button" aria-pressed={rsvp === "declined"} disabled={busy} onClick={() => onRsvp("declined")} className={clsx("press min-h-14 rounded-full border-2 text-lg font-bold", rsvp === "declined" ? "border-ink bg-ink text-cream" : "border-line")}>{rsvp === "declined" ? "Pass muna ✓" : "Pass muna"}</button>
          </div>
        </div>
      )}

      <div className="rounded-[32px] bg-paper p-6">
        <h3 className="text-2xl" data-testid="going">{f.going.length ? `${f.going.length} confirmed` : "No one's confirmed yet"}</h3>
        {f.going.length > 0 && <div className="mt-4"><AvatarStack people={f.going} size={44} max={6} ring="ring-paper" /><p className="mt-3 text-soft">{f.going.map((p) => p.name).join(", ")}</p></div>}
        {f.declined > 0 && <p className="mt-2 text-soft">{f.declined} can&apos;t make it</p>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <a href={`/api/hangouts/${view.slug}/calendar`} download="game-ka.ics" className={buttonClass("ink", "lg")}>Add to calendar</a>
        <a href={directionsUrl(f)} target="_blank" rel="noreferrer" className={buttonClass("paper", "lg")}>Get directions</a>
        <Button tone="paper" size="lg" onClick={async () => toast((await copyText(chatSummary(view, f, url()))) ? "Copied. Paste it in the group chat" : "Your browser blocked copying")}>Copy for the group chat</Button>
        <a href={`/h/${view.slug}/card`} download="game-ka-card.png" className={buttonClass("paper", "lg")}>Save event card</a>
        {canShare && <Button tone="orange" size="lg" className="sm:col-span-2" onClick={() => navigator.share({ title: view.title, text: chatSummary(view, f, url()) }).catch(() => {})}>Share</Button>}
      </div>
    </section>
  );
}
