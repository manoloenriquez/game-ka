import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Manage } from "@/components/manage/Manage";
import { loadPage } from "@/lib/server/page";

export const metadata: Metadata = { title: "Manage", robots: { index: false } };
export default async function ManagePage({ params }: PageProps<"/h/[slug]/manage">) {
  const view = await loadPage((await params).slug);
  if (!view.organizer) redirect(`/h/${view.slug}`);
  return <Manage initial={view} />;
}
