import { getDb } from "@/lib/server/db";
import { getVersion } from "@/lib/server/hangouts";
import { handler } from "@/lib/server/http";
import { subscribe } from "@/lib/server/live";

export const dynamic = "force-dynamic";
/** Serverless hosts cut a response off at this many seconds. Finish cleanly just before; browsers reconnect by themselves. */
export const maxDuration = 300;
const CLOSE_AFTER_MS = 280_000;

/** Server-sent events that say "version N is out". Browsers then fetch their own private view. */
export const GET = handler<RouteContext<"/api/hangouts/[slug]/events">>(async (req, ctx) => {
  const { slug } = await ctx.params;
  const db = await getDb();
  const { id } = await getVersion(db, slug);
  const encoder = new TextEncoder();
  let stop = () => {};

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      let sent = 0;
      const send = (chunk: string) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          stop();
        }
      };
      const announce = (version: number) => {
        if (version <= sent) return;
        sent = version;
        send(`event: version\ndata: ${version}\n\n`);
      };
      let unsubscribe = () => {};
      const beat = setInterval(() => send(": hi\n\n"), 20_000);
      const end = setTimeout(() => stop(), CLOSE_AFTER_MS);
      stop = () => {
        if (!open) return;
        open = false;
        clearInterval(beat);
        clearTimeout(end);
        unsubscribe();
        try {
          controller.close();
        } catch {}
      };
      req.signal.addEventListener("abort", () => stop());
      send("retry: 2000\n\n");
      // Subscribe first, then read the version: nothing can slip through in between.
      unsubscribe = await subscribe(id, announce);
      if (!open) return unsubscribe();
      announce((await getVersion(db, slug)).version);
    },
    cancel: () => stop(),
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" },
  });
});
