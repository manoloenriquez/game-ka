"use client";

export class ApiError extends Error {
  constructor(readonly code: string, message: string, readonly field?: string) {
    super(message);
  }
}

/** Calls our API and turns every failure into a message worth showing. */
export async function api<T = unknown>(path: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError("offline", "You're offline. Check your connection, then try again.");
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(json?.error?.code ?? "server", json?.error?.message ?? "That didn't go through. Try again.", json?.error?.field);
  return json as T;
}

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : "That didn't go through. Try again.");

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Messenger's in-app browser and plain http often block the clipboard API.
    const el = Object.assign(document.createElement("textarea"), { value: text });
    el.style.cssText = "position:fixed;opacity:0";
    (document.querySelector("dialog[open]") ?? document.body).append(el);
    el.select();
    const ok = document.execCommand("copy");
    el.remove();
    return ok;
  }
}
