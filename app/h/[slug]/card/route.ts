import { getDb } from "@/lib/server/db";
import { AppError } from "@/lib/server/errors";
import { getPublicSummary } from "@/lib/server/hangouts";
import { handler } from "@/lib/server/http";
import { eventCard } from "@/lib/server/images";
import { clientIp, rateLimit } from "@/lib/server/session";

export const GET = handler<RouteContext<"/h/[slug]/card">>(async (_req, ctx) => {
  await rateLimit(`card:${await clientIp()}`, 60, 600);
  const s = await getPublicSummary(await getDb(), (await ctx.params).slug);
  if (!s.final) throw new AppError("not_found", "The event card is ready once a plan is final.");
  return eventCard({ ...s, final: s.final });
});
