import { getDb } from "@/lib/server/db";
import { AppError } from "@/lib/server/errors";
import { getPublicSummary } from "@/lib/server/hangouts";
import { handler } from "@/lib/server/http";
import { siteOrigin } from "@/lib/server/origin";
import { buildIcs } from "@/lib/shared/ics";

export const GET = handler<RouteContext<"/api/hangouts/[slug]/calendar">>(async (_req, ctx) => {
  const { slug, title, final } = await getPublicSummary(await getDb(), (await ctx.params).slug);
  if (!final) throw new AppError("not_found", "There's no final plan to add to a calendar yet.");
  return new Response(buildIcs({ slug, title, final, url: `${await siteOrigin()}/h/${slug}` }), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="game-ka.ics"',
      "Cache-Control": "private, no-store",
    },
  });
});
