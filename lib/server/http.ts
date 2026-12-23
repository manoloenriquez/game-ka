import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError } from "./errors";

const NO_STORE = { "Cache-Control": "private, no-store" };
const MAX_BODY = 64 * 1024;

/** Cookies are SameSite=Lax; checking Origin as well stops cross-site writes from odd browsers. */
function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (req.headers.get("sec-fetch-site") === "cross-site" || (origin && new URL(origin).host !== host)) {
    throw new AppError("bad_origin", "This request came from another site.");
  }
}

export async function readBody<S extends z.ZodType>(req: Request, schema: S): Promise<z.output<S>> {
  assertSameOrigin(req);
  const raw = await req.text();
  if (raw.length > MAX_BODY) throw new AppError("invalid", "That's too much text to save.");
  let json: unknown;
  try {
    json = raw ? JSON.parse(raw) : {};
  } catch {
    throw new AppError("invalid", "We couldn't read that request.");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    throw new AppError("invalid", issue.message, issue.path.join("."));
  }
  return parsed.data;
}

export function handler<C>(fn: (req: Request, ctx: C) => Promise<unknown>) {
  return async (req: Request, ctx: C) => {
    try {
      const result = await fn(req, ctx);
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true }, { headers: NO_STORE });
    } catch (e) {
      if (e instanceof AppError) {
        return NextResponse.json({ error: { code: e.code, message: e.message, field: e.field } }, { status: e.status, headers: NO_STORE });
      }
      // Log the message only: query parameters may hold private answers.
      console.error("[api]", req.method, new URL(req.url).pathname, e instanceof Error ? e.message : "unknown error");
      return NextResponse.json(
        { error: { code: "server", message: "Something broke on our side. Your last change wasn't saved, so try again." } },
        { status: 500, headers: NO_STORE },
      );
    }
  };
}
