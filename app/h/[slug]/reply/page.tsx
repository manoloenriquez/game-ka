import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ReplyFlow } from "@/components/reply/ReplyFlow";
import { loadPage } from "@/lib/server/page";

export const metadata: Metadata = { title: "Your answers", robots: { index: false } };
export default async function ReplyPage({ params }: PageProps<"/h/[slug]/reply">) {
  const view = await loadPage((await params).slug);
  if (!view.me || !view.repliesOpen) redirect(`/h/${view.slug}`);
  return (
    <main>
      <ReplyFlow slug={view.slug} title={view.title} hostName={view.hostName} dates={view.dates} windows={view.windows} activities={view.activities}
        allowNames={view.allowNames} saved={view.me.prefs} />
    </main>
  );
}
