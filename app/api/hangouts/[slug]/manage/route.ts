import { getDb } from "@/lib/server/db";
import { manage } from "@/lib/server/hangouts";
import { handler, readBody } from "@/lib/server/http";
import { currentSession, rateLimit } from "@/lib/server/session";
import { manageSchema } from "@/lib/shared/schemas";

export const POST = handler<RouteContext<"/api/hangouts/[slug]/manage">>(async (req, ctx) => {
  const input = await readBody(req, manageSchema);
  const { slug } = await ctx.params;
  const session = await currentSession();
  await rateLimit(`manage:${session}`, 40, 60);
  return manage(await getDb(), slug, session, input);
});
