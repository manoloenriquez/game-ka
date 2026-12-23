import type { Metadata } from "next";
import { ClaimOrganizer } from "@/components/manage/ClaimOrganizer";

export const metadata: Metadata = { title: "Organizer link", robots: { index: false }, referrer: "no-referrer" };
export default async function OrganizerPage({ params }: PageProps<"/h/[slug]/organizer">) {
  return <ClaimOrganizer slug={(await params).slug} />;
}
