"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, messageOf } from "@/lib/client";
import { Avatar } from "../ui/Avatar";
import { buttonClass } from "../ui/button-class";

/** The key arrives in the URL fragment, which browsers never send to servers. We post it once, then wipe it. */
export function ClaimOrganizer({ slug }: { slug: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const key = new URLSearchParams(window.location.hash.slice(1)).get("k");
    window.history.replaceState(null, "", window.location.pathname);
    const claim = async () => {
      if (!key) throw new Error("This link is missing its key. Copy the whole organizer link and open it again.");
      await api(`/hangouts/${slug}/organizer`, { key });
      router.replace(`/h/${slug}`);
    };
    claim().catch((e) => setError(messageOf(e)));
  }, [router, slug]);
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-content-center justify-items-center px-5 text-center">
      <Avatar value={{ id: "kalabaw", color: "lime" }} size={110} />
      <h1 className="mt-5 text-4xl">{error ? "That link didn't work" : "Checking your organizer link"}</h1>
      {error && <><p role="alert" className="mt-3 text-lg text-soft">{error}</p><Link href={`/h/${slug}`} className={buttonClass("orange", "lg", "mt-6")}>Open the hangout</Link></>}
    </main>
  );
}
