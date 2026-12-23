"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/client";
import type { HangoutView } from "@/lib/shared/view";

export type Link = "live" | "connecting" | "retrying" | "offline";

/**
 * Keeps one hangout in sync. The server pushes "version N" and we fetch our own view of it.
 * If the push channel drops, polling takes over until it's back.
 */
export function useHangout(initial: HangoutView, onChange?: (prev: HangoutView, next: HangoutView) => void) {
  const [view, setView] = useState(initial);
  const [link, setLink] = useState<Link>("connecting");
  const latest = useRef(initial);
  const changed = useRef(onChange);
  useEffect(() => { changed.current = onChange; });
  const inFlight = useRef<Promise<void> | null>(null);
  const again = useRef(false);
  const path = `/hangouts/${initial.slug}`;

  const refresh = useCallback((): Promise<void> => {
    // One request at a time. Anything asked for meanwhile triggers exactly one more.
    if (inFlight.current) {
      again.current = true;
      return inFlight.current;
    }
    const run = async () => {
      do {
        again.current = false;
        const next = await api<HangoutView>(path);
        const prev = latest.current;
        latest.current = next;
        setView(next);
        if (next.version > prev.version) changed.current?.(prev, next);
      } while (again.current);
    };
    inFlight.current = run().finally(() => { inFlight.current = null; });
    return inFlight.current;
  }, [path]);

  useEffect(() => {
    let source: EventSource | null = null;
    let hidden: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const quietly = () => refresh().catch((e) => { if (e instanceof ApiError && e.code === "offline") setLink("offline"); });

    const open = () => {
      if (stopped || source) return;
      source = new EventSource(`/api${path}/events`);
      source.onopen = () => setLink("live");
      source.addEventListener("version", (e) => {
        setLink("live");
        if (Number((e as MessageEvent<string>).data) > latest.current.version) void quietly();
      });
      source.onerror = () => {
        setLink(navigator.onLine ? "retrying" : "offline");
        // The browser retries by itself unless the server refused outright.
        if (source?.readyState === EventSource.CLOSED) {
          source = null;
          setTimeout(open, 4000);
        }
      };
    };
    const close = () => { source?.close(); source = null; };

    open();
    // Safety net: fast while disconnected, slow while live.
    let ticks = 0;
    const poll = setInterval(() => {
      if (document.hidden) return;
      ticks++;
      if (source?.readyState !== EventSource.OPEN || ticks % 12 === 0) void quietly();
    }, 5000);

    const onVisible = () => {
      clearTimeout(hidden);
      // Browsers allow about six open connections per site, so background tabs give theirs back.
      if (document.hidden) hidden = setTimeout(close, 30_000);
      else { open(); void quietly(); }
    };
    const onOnline = () => { close(); setLink("connecting"); open(); void quietly(); };
    const onOffline = () => setLink("offline");
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      stopped = true;
      close();
      clearInterval(poll);
      clearTimeout(hidden);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [path, refresh]);

  return { view, link, refresh };
}
