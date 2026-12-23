import { z } from "zod";
import { getDb } from "@/lib/server/db";
import { DEMOS, demoEnabled, ensureDemos, playAs } from "@/lib/server/demo";
import { AppError } from "@/lib/server/errors";
import { handler, readBody } from "@/lib/server/http";
import { clientIp, ensureSession, rateLimit } from "@/lib/server/session";

const schema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("reset") }),
  z.strictObject({ action: z.literal("playAs"), slug: z.enum(DEMOS.map((d) => d.slug)), participantId: z.uuid() }),
]);

export const POST = handler(async (req) => {
  const input = await readBody(req, schema);
  if (!demoEnabled()) throw new AppError("not_found", "The demo is turned off here.");
  await rateLimit(`demo:${await clientIp()}`, 60, 600);
  const db = await getDb();
  if (input.action === "reset") await ensureDemos(db, true);
  else await playAs(db, input.slug, await ensureSession(), input.participantId);
});
