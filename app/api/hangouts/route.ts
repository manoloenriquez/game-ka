import { getDb } from "@/lib/server/db";
import { createHangout } from "@/lib/server/hangouts";
import { handler, readBody } from "@/lib/server/http";
import { clientIp, ensureSession, rateLimit } from "@/lib/server/session";
import { createHangoutSchema } from "@/lib/shared/schemas";

export const POST = handler(async (req) => {
  const input = await readBody(req, createHangoutSchema);
  await rateLimit(`create:${await clientIp()}`, 30, 3600);
  const { slug, organizerKey } = await createHangout(await getDb(), await ensureSession(), input);
  return { slug, organizerKey };
});
