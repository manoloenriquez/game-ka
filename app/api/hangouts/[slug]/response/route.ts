import { getDb } from "@/lib/server/db";
import { saveResponse } from "@/lib/server/hangouts";
import { handler, readBody } from "@/lib/server/http";
import { currentSession, rateLimit } from "@/lib/server/session";
import { prefsSchema } from "@/lib/shared/schemas";

export const POST = handler<RouteContext<"/api/hangouts/[slug]/response">>(async (req, ctx) => {
  const input = await readBody(req, prefsSchema);
  const { slug } = await ctx.params;
  const session = await currentSession();
  await rateLimit(`response:${session}`, 12, 60);
  await saveResponse(await getDb(), slug, session, input);
});
