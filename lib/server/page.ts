import "server-only";
import { notFound } from "next/navigation";
import { getDb } from "./db";
import { AppError } from "./errors";
import { getView } from "./hangouts";
import { currentSession } from "./session";

/** A hangout for the person looking at it, or the not-found page. */
export async function loadPage(slug: string) {
  try {
    return await getView(await getDb(), slug, await currentSession());
  } catch (e) {
    if (e instanceof AppError && e.code === "not_found") notFound();
    throw e;
  }
}
