import { getDb } from "@/lib/server/db";
import { setInterest } from "@/lib/server/hangouts";
import { handler, readBody } from "@/lib/server/http";
import { currentSession, rateLimit } from "@/lib/server/session";
import { interestSchema } from "@/lib/shared/schemas";

export const POST = handler<RouteContext<"/api/hangouts/[slug]/interest">>(async (req, ctx) => {
  const input = await readBody(req, interestSchema);
  const { slug } = await ctx.params;
  const session = await currentSession();
  await rateLimit(`interest:${session}`, 60, 60);
  await setInterest(await getDb(), slug, session, input.planKey, input.interested);
});
