import { getDb } from "@/lib/server/db";
import { rsvp } from "@/lib/server/hangouts";
import { handler, readBody } from "@/lib/server/http";
import { currentSession, rateLimit } from "@/lib/server/session";
import { rsvpSchema } from "@/lib/shared/schemas";

export const POST = handler<RouteContext<"/api/hangouts/[slug]/rsvp">>(async (req, ctx) => {
  const input = await readBody(req, rsvpSchema);
  const { slug } = await ctx.params;
  const session = await currentSession();
  await rateLimit(`rsvp:${session}`, 30, 60);
  await rsvp(await getDb(), slug, session, input);
});
