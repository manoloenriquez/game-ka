import { getDb } from "@/lib/server/db";
import { getPublicSummary } from "@/lib/server/hangouts";
import { linkPreview } from "@/lib/server/images";

export const alt = "Hangout invite";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  return linkPreview(await getPublicSummary(await getDb(), (await params).slug));
}
