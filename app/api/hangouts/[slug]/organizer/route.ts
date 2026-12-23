import { z } from "zod";
import { getDb } from "@/lib/server/db";
import { claimOrganizer } from "@/lib/server/hangouts";
import { handler, readBody } from "@/lib/server/http";
import { clientIp, ensureSession, rateLimit } from "@/lib/server/session";

export const POST = handler<RouteContext<"/api/hangouts/[slug]/organizer">>(async (req, ctx) => {
  const { key } = await readBody(req, z.strictObject({ key: z.string().min(20).max(100) }));
  await rateLimit(`claim:${await clientIp()}`, 20, 600);
  await claimOrganizer(await getDb(), (await ctx.params).slug, await ensureSession(), key);
});
