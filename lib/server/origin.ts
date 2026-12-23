import "server-only";
import { headers } from "next/headers";

export async function siteOrigin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:4400";
  return `${h.get("x-forwarded-proto") ?? "http"}://${host}`;
}
