import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import { buttonClass } from "@/components/ui/button-class";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-content-center justify-items-center px-5 text-center">
      <Avatar value={{ id: "tarsier", color: "mango" }} size={120} />
      <h1 className="mt-5 text-5xl">Wala dito</h1>
      <p className="mt-3 text-lg text-soft">We couldn&apos;t find that hangout. The link may be cut off, so ask your friend to send it again.</p>
      <Link href="/" className={buttonClass("orange", "lg", "mt-6")}>Go home</Link>
    </main>
  );
}
