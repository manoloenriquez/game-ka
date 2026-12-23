import Link from "next/link";
import { ChatToPlan } from "@/components/ChatToPlan";
import { Avatar } from "@/components/ui/Avatar";
import { Logo } from "@/components/ui/Logo";
import { buttonClass } from "@/components/ui/button-class";
import { getDb } from "@/lib/server/db";
import { listMine } from "@/lib/server/hangouts";
import { currentSession } from "@/lib/server/session";

const STATUS = { open: "Planning", closed: "Voting", finalized: "Tuloy!", cancelled: "Cancelled" } as const;

export default async function Home() {
  const session = await currentSession();
  const mine = session ? await listMine(await getDb(), session) : [];
  return (
    <main className="mx-auto max-w-6xl px-5 pt-5 pb-20 sm:px-8">
      <header className="flex items-center justify-between">
        <Logo />
        <Link href="/demo" className={buttonClass("ghost", "md", "px-2!")}>See the demo</Link>
      </header>

      <section className="grid items-center gap-12 pt-12 lg:grid-cols-[1.1fr_1fr] lg:pt-20">
        <div>
          <h1 className="text-[clamp(3.2rem,14vw,6.4rem)]">Wag nang gawing drawing.</h1>
          <p className="mt-6 max-w-[34rem] text-xl leading-relaxed">
            Send one link to the group chat. Everyone privately says when they&apos;re free and what they can spend.
            You get the plan that works for the most people.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/new" className={buttonClass("orange", "lg")}>Plan a hangout</Link>
            <Link href="/demo" className={buttonClass("paper", "lg")}>Try the demo</Link>
          </div>
          <p className="mt-4 text-soft">Free. Your friends don&apos;t need an account or an app.</p>
        </div>
        <ChatToPlan />
      </section>

      {mine.length > 0 && (
        <section className="mt-20" aria-labelledby="mine">
          <h2 id="mine" className="text-4xl">Your hangouts</h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {mine.map((h) => (
              <li key={h.slug}>
                <Link href={`/h/${h.slug}`} className="press flex items-center gap-4 rounded-card bg-paper p-3 pr-5">
                  <img src={`/covers/${h.cover}.svg`} alt="" className="size-20 rounded-2xl object-cover" />
                  <span className="min-w-0">
                    <span className="block font-display text-xl leading-tight">{h.title}</span>
                    <span className="mt-1 block text-soft">{STATUS[h.status]}, {h.replies} of {h.people} replied{h.is_organizer ? ". You're hosting" : ""}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-24 grid gap-10 lg:grid-cols-3" aria-label="How it works">
        {([
          ["Add your options", "Pick a few dates, times and activities with rough prices. Templates get you there in a minute.", { id: "pandesal", color: "sky" }],
          ["Drop the link in the chat", "Friends open it, pick a name and answer five quick questions. Nobody sees anyone else's answers.", { id: "taho", color: "pink" }],
          ["Vote, then lock it in", "See which plans fit the group and why. Make one final and everybody gets the details.", { id: "parol", color: "purple" }],
        ] as const).map(([title, text, avatar], i) => (
          <div key={title}>
            <Avatar value={avatar} size={84} />
            <h2 className="mt-4 text-3xl">{i + 1}. {title}</h2>
            <p className="mt-2 max-w-sm text-lg text-soft">{text}</p>
          </div>
        ))}
      </section>

      <section className="mt-24 grid gap-8 rounded-[36px] bg-purple p-7 text-cream sm:p-12 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <h2 className="text-[clamp(2.4rem,8vw,4.2rem)]">Your budget stays yours</h2>
          <p className="mt-4 max-w-lg text-lg">
            Saying &ldquo;ang mahal naman&rdquo; in the group chat is awkward. Here you set a limit once. It&apos;s used to find the plan,
            and it&apos;s never shown to your friends or the host.
          </p>
        </div>
        <dl className="grid content-center gap-3 text-ink">
          <div className="rounded-3xl bg-cream p-5"><dt className="font-bold">You see</dt><dd>All your own answers</dd></div>
          <div className="rounded-3xl bg-lime p-5"><dt className="font-bold">The group sees</dt><dd>&ldquo;5 to 6 of 8 can make it&rdquo;, once at least 3 people reply</dd></div>
        </dl>
      </section>

      <section className="mt-24 text-center">
        <h2 className="text-[clamp(3rem,13vw,6rem)]">Game ka?</h2>
        <Link href="/new" className={buttonClass("orange", "lg", "mt-7")}>Plan a hangout</Link>
      </section>
    </main>
  );
}
