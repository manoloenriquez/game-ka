import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { getDb, type Tx } from "./db";
import { AppError } from "./errors";

const COOKIE = "gk_session";
const YEAR = 60 * 60 * 24 * 365;

export const newToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** The database id behind this browser's cookie, or null for a first-time visitor. */
export async function currentSession(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const db = await getDb();
  const rows = await db.query<{ id: string }>("select id from gameka.sessions where token_hash = $1", [hashToken(token)]);
  return rows[0]?.id ?? null;
}

export async function createSessionRow(db: Tx): Promise<{ id: string; token: string }> {
  const token = newToken();
  const [row] = await db.query<{ id: string }>("insert into gameka.sessions (token_hash) values ($1) returning id", [hashToken(token)]);
  return { id: row!.id, token };
}

/** Only call from a route handler: it may set the cookie. */
export async function ensureSession(): Promise<string> {
  const existing = await currentSession();
  if (existing) return existing;
  await rateLimit(`session:${await clientIp()}`, 300, 3600);
  const { id, token } = await createSessionRow(await getDb());
  await setSessionCookie(token);
  return id;
}

export async function setSessionCookie(token: string) {
  const proto = (await headers()).get("x-forwarded-proto");
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: proto === "https", path: "/", maxAge: YEAR });
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

/** Fixed-window counter in the database, so it holds across several server instances. */
export async function rateLimit(key: string, max: number, windowSeconds: number) {
  const db = await getDb();
  const [row] = await db.query<{ hits: number }>(
    `insert into gameka.rate_limits as r (key) values ($1)
     on conflict (key) do update set
       hits = case when r.window_start < now() - make_interval(secs => $2) then 1 else r.hits + 1 end,
       window_start = case when r.window_start < now() - make_interval(secs => $2) then now() else r.window_start end
     returning hits`,
    [key, windowSeconds],
  );
  if (row!.hits > max) throw new AppError("rate_limited", "That's a lot of changes at once. Wait a minute, then try again.");
}
