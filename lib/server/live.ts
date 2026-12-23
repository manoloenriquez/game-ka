import "server-only";
import { getDb } from "./db";

/** Fans database notifications out to the browsers watching a hangout. Carries version numbers only. */
type Listener = (version: number) => void;
type Hub = { listeners: Map<string, Set<Listener>>; ready: Promise<void> };
const holder = globalThis as unknown as { __gamekaHub?: Hub };

function hub(): Hub {
  if (!holder.__gamekaHub) {
    const listeners: Hub["listeners"] = new Map();
    const ready = getDb().then((db) =>
      db.listen("gameka", (payload) => {
        const [id, version] = payload.split(":");
        for (const fn of listeners.get(id ?? "") ?? []) fn(Number(version));
      }),
    );
    holder.__gamekaHub = { listeners, ready };
    ready.catch(() => (holder.__gamekaHub = undefined));
  }
  return holder.__gamekaHub;
}

export async function subscribe(hangoutId: string, fn: Listener): Promise<() => void> {
  const h = hub();
  await h.ready;
  const set = h.listeners.get(hangoutId) ?? new Set();
  h.listeners.set(hangoutId, set.add(fn));
  return () => {
    set.delete(fn);
    if (!set.size) h.listeners.delete(hangoutId);
  };
}
