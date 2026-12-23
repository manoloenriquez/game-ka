import clsx from "clsx";
import type { Link } from "./useHangout";

const TEXT: Record<Link, string> = {
  live: "Live", connecting: "Connecting", retrying: "Reconnecting. Still checking for updates", offline: "You're offline. We'll catch up when you're back",
};
export function LiveBadge({ link }: { link: Link }) {
  return (
    <span role="status" data-link={link} className={clsx("inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold", link === "live" ? "bg-paper" : link === "offline" ? "bg-danger-soft text-danger" : "bg-mango")}>
      <span className={clsx("size-2.5 rounded-full", link === "live" ? "bg-[#2f9e5b]" : link === "offline" ? "bg-danger" : "animate-pulse bg-ink")} aria-hidden />
      {TEXT[link]}
    </span>
  );
}
