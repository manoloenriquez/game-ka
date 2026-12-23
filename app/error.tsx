"use client";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-content-center justify-items-center px-5 text-center">
      <Avatar value={{ id: "itlog", color: "pink" }} size={120} />
      <h1 className="mt-5 text-5xl">That page broke</h1>
      <p className="mt-3 text-lg text-soft">Your saved answers are safe. Load it again to keep going.</p>
      <Button size="lg" className="mt-6" onClick={reset}>Load it again</Button>
    </main>
  );
}
