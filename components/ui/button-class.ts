import clsx from "clsx";

/** Lives outside the client bundle so server pages can style links as buttons. */
export type Tone = "orange" | "ink" | "lime" | "paper" | "ghost" | "danger";
const TONES: Record<Tone, string> = {
  orange: "bg-orange text-ink hover:bg-[#ff7d45]",
  ink: "bg-ink text-cream hover:bg-[#3d1852]",
  lime: "bg-lime text-ink hover:bg-[#d4f65a]",
  paper: "bg-paper text-ink border-2 border-line hover:border-ink",
  ghost: "text-ink underline decoration-2 underline-offset-4 decoration-orange hover:decoration-ink",
  danger: "bg-danger-soft text-danger hover:bg-[#ffd2ca]",
};
export const buttonClass = (tone: Tone = "orange", size: "md" | "lg" = "md", className?: string) =>
  clsx(
    "press inline-flex items-center justify-center gap-2 rounded-full text-center font-bold disabled:opacity-45",
    size === "lg" ? "min-h-14 px-7 text-lg" : "min-h-12 px-5",
    TONES[tone], className,
  );
