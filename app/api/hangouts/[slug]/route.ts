import { getDb } from "@/lib/server/db";
import { getView, leave } from "@/lib/server/hangouts";
import { handler, readBody } from "@/lib/server/http";
import { currentSession } from "@/lib/server/session";
import { z } from "zod";

type Ctx = RouteContext<"/api/hangouts/[slug]">;

export const GET = handler<Ctx>(async (_req, ctx) => getView(await getDb(), (await ctx.params).slug, await currentSession()));

export const DELETE = handler<Ctx>(async (req, ctx) => {
  await readBody(req, z.strictObject({}));
  await leave(await getDb(), (await ctx.params).slug, await currentSession());
});
