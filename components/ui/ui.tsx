"use client";
import clsx from "clsx";
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { buttonClass, type Tone } from "./button-class";

export function Button({ tone, size, busy, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; size?: "md" | "lg"; busy?: boolean }) {
  return (
    <button type="button" {...rest} disabled={rest.disabled || busy} aria-busy={busy || undefined} className={buttonClass(tone, size, className)}>
      {children}
      {busy && <Dots />}
    </button>
  );
}

const Dots = () => (
  <span className="inline-flex gap-1" aria-hidden>
    {[0, 1, 2].map((i) => <span key={i} className="size-1.5 animate-bounce rounded-full bg-current" style={{ animationDelay: `${i * 90}ms` }} />)}
  </span>
);

export function Chip({ on, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { on: boolean }) {
  return (
    <button
      type="button" aria-pressed={on} {...rest}
      className={clsx(
        "press inline-flex min-h-11 items-center justify-center rounded-full border-2 px-4 text-[15px] font-semibold",
        on ? "border-ink bg-ink text-cream" : "border-line bg-paper text-ink hover:border-ink", className,
      )}
    >
      {children}
    </button>
  );
}

/** One choice out of a few, as real radio buttons so arrow keys work. */
export function Segmented<T extends string>({ label, value, options, onChange, hideLabel }: {
  label: string; value: T | null; options: { value: T; label: string }[]; onChange: (v: T) => void; hideLabel?: boolean;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className={hideLabel ? "sr-only" : "mb-2 font-bold"}>{label}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-full border-2 border-line bg-paper p-1">
        {options.map((o) => (
          <label key={o.value} className={clsx(
            "press grid min-h-11 place-items-center rounded-full px-1.5 text-center text-[15px] leading-tight font-semibold has-focus-visible:outline-3 has-focus-visible:outline-purple",
            value === o.value ? "bg-ink text-cream" : "text-soft hover:text-ink",
          )}>
            <input type="radio" name={name} className="sr-only" checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Toggle({ on, onChange, title, hint }: { on: boolean; onChange: (v: boolean) => void; title: string; hint?: string }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <div id={id} className="font-bold">{title}</div>
        {hint && <p id={`${id}h`} className="text-[15px] text-soft">{hint}</p>}
      </div>
      <button type="button" role="switch" aria-checked={on} aria-labelledby={id} aria-describedby={hint ? `${id}h` : undefined} onClick={() => onChange(!on)}
        className={clsx("press relative h-9 w-16 shrink-0 rounded-full before:absolute before:-inset-2", on ? "bg-purple" : "bg-line")}>
        <span className={clsx("absolute top-1 left-1 size-7 rounded-full bg-white transition-transform duration-200 ease-out-strong", on && "translate-x-7")} />
      </button>
    </div>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: (p: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode }) {
  const id = useId();
  const note = error || hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-bold">{label}</label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": note ? `${id}n` : undefined })}
      {note && <p id={`${id}n`} className={clsx("mt-1.5 text-[15px]", error ? "font-semibold text-danger" : "text-soft")}>{note}</p>}
    </div>
  );
}

export const ErrorNote = ({ children }: { children: ReactNode }) =>
  children ? <p role="alert" className="rounded-field bg-danger-soft px-4 py-3 font-semibold text-danger">{children}</p> : null;

/** Bottom sheet on phones, centered dialog on larger screens. Native <dialog> handles focus and Escape. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current!;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}
      className="sheet overflow-y-auto bg-cream p-0 text-ink">
      {open && (
        <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-7">
          <div className="mb-5 flex items-start justify-between gap-4">
            <h2 id={id} className="text-3xl">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="press grid size-11 shrink-0 place-items-center rounded-full bg-paper text-ink">
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function Slider({ label, value, steps, format, onChange, track }: {
  label: string; value: number; steps: readonly number[]; format: (n: number) => string; onChange: (n: number) => void; track?: string;
}) {
  const i = Math.max(0, steps.indexOf(value));
  return (
    <input
      type="range" className="slider" min={0} max={steps.length - 1} step={1} value={i}
      aria-label={label} aria-valuetext={format(value)} onChange={(e) => onChange(steps[Number(e.target.value)]!)}
      style={{ "--fill": `${(i / (steps.length - 1)) * 100}%`, "--track": track } as React.CSSProperties}
    />
  );
}
