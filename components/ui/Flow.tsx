"use client";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, ErrorNote } from "./ui";

/** Full-screen step-by-step frame shared by creating and replying. */
export function Flow({ step, total, title, intro, exitHref, onBack, onNext, nextLabel = "Next", busy, error, children }: {
  step: number; total: number; title: string; intro?: ReactNode; exitHref: string;
  onBack?: () => void; onNext?: () => void; nextLabel?: string; busy?: boolean; error?: string | null; children: ReactNode;
}) {
  // Only steps reached by moving take focus, not the one the page opened on.
  const [last, setLast] = useState(step);
  const [moved, setMoved] = useState(false);
  if (step !== last) {
    setLast(step);
    setMoved(true);
  }
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5">
      <header className="sticky top-0 z-20 -mx-5 flex items-center gap-4 bg-cream px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
        <div className="flex flex-1 gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step + 1} aria-label={`Step ${step + 1} of ${total}`}>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className="h-3 flex-1 overflow-hidden rounded-full bg-line">
              <motion.span className="block h-full origin-left rounded-full bg-purple" initial={false} animate={{ scaleX: i <= step ? 1 : 0 }} transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }} />
            </span>
          ))}
        </div>
        <Link href={exitHref} aria-label="Close" className="press grid size-11 place-items-center rounded-full bg-paper">
          <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
        </Link>
      </header>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} className="flex-1 pt-5 pb-8" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}>
          <Heading focus={moved}>{title}</Heading>
          {intro && <div className="mt-3 text-lg text-soft">{intro}</div>}
          <div className="mt-7">{children}</div>
        </motion.div>
      </AnimatePresence>
      <footer className="sticky bottom-0 z-20 -mx-5 grid gap-3 bg-cream px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <ErrorNote>{error}</ErrorNote>
        {onNext && (
          <div className="flex gap-3">
            {onBack && <Button tone="paper" size="lg" onClick={onBack}>Back</Button>}
            <Button size="lg" className="flex-1" onClick={onNext} busy={busy}>{nextLabel}</Button>
          </div>
        )}
      </footer>
    </div>
  );
}

/** Moves to the top and takes focus when a new step appears, so keyboards and screen readers follow along. */
function Heading({ focus, children }: { focus?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const shouldFocus = useRef(focus);
  useEffect(() => {
    if (!shouldFocus.current) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    ref.current?.focus({ preventScroll: true });
  }, []);
  return <h1 ref={ref} tabIndex={-1} className="text-[clamp(2.2rem,9vw,3.2rem)] outline-none">{children}</h1>;
}
