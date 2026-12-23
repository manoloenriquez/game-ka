import { getDb } from "@/lib/server/db";
import { join } from "@/lib/server/hangouts";
import { handler, readBody } from "@/lib/server/http";
import { ensureSession, rateLimit } from "@/lib/server/session";
import { joinSchema } from "@/lib/shared/schemas";

export const POST = handler<RouteContext<"/api/hangouts/[slug]/join">>(async (req, ctx) => {
  const input = await readBody(req, joinSchema);
  const { slug } = await ctx.params;
  // Per hangout as well as per person: slows down anyone stuffing a group with fake friends.
  await rateLimit(`join:${slug}`, 60, 600);
  return join(await getDb(), slug, await ensureSession(), input);
});
