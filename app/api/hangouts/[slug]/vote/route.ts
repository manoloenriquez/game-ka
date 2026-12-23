import { getDb } from "@/lib/server/db";
import { vote } from "@/lib/server/hangouts";
import { handler, readBody } from "@/lib/server/http";
import { currentSession, rateLimit } from "@/lib/server/session";
import { voteSchema } from "@/lib/shared/schemas";

export const POST = handler<RouteContext<"/api/hangouts/[slug]/vote">>(async (req, ctx) => {
  const input = await readBody(req, voteSchema);
  const { slug } = await ctx.params;
  const session = await currentSession();
  await rateLimit(`vote:${session}`, 40, 60);
  await vote(await getDb(), slug, session, input.planKey);
});
