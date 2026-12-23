import "server-only";
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { uptime } from "node:os";
import path from "node:path";

/**
 * One small interface over two real Postgres engines:
 *  - embedded PGlite in ./.data (default, no setup)
 *  - any Postgres, e.g. Supabase, when DATABASE_URL is set
 */
export type Row = Record<string, unknown>;
export interface Tx {
  query<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
}
export interface Db extends Tx {
  tx<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
  listen(channel: string, onMessage: (payload: string) => void): Promise<void>;
  close(): Promise<void>;
}

const MIGRATIONS = path.join(/*turbopackIgnore: true*/ process.cwd(), "supabase", "migrations");
const DATE_OID = 1082;

/** Applies the same files `supabase db push` would, once each. */
async function migrate(exec: (sql: string) => Promise<unknown>, query: Tx["query"]) {
  await exec(`create schema if not exists gameka_meta; create table if not exists gameka_meta.migrations (name text primary key)`);
  const done = new Set((await query<{ name: string }>("select name from gameka_meta.migrations")).map((r) => r.name));
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(file)) continue;
    const sql = readFileSync(path.join(MIGRATIONS, file), "utf8");
    await exec(`begin;\n${sql}\ninsert into gameka_meta.migrations values ('${file}');\ncommit;`);
  }
}

/**
 * PGlite is single-process, and a second one on the same folder would corrupt it. Every process writes its own marker
 * first and only then looks for others. Two starting together may both back off, but can never both continue.
 */
export function claimFolder(dir: string, pid = process.pid) {
  mkdirSync(dir, { recursive: true });
  const parent = path.dirname(dir);
  const prefix = `${path.basename(dir)}.lock-`;
  const mine = path.join(parent, prefix + pid);
  writeFileSync(mine, "");
  const release = () => rmSync(mine, { force: true });
  const bootedAt = Date.now() - uptime() * 1000;
  for (const name of readdirSync(parent)) {
    const suffix = name.startsWith(prefix) ? name.slice(prefix.length) : "";
    if (!/^[1-9]\d*$/.test(suffix) || name === prefix + pid) continue;
    const other = Number(suffix);
    const file = path.join(parent, name);
    // Left behind by a crash, or by a process from before the last restart whose number was reused.
    const writtenAt = statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;
    if (!isRunning(other) || writtenAt < bootedAt - 60_000) {
      rmSync(file, { force: true });
      continue;
    }
    release();
    throw new Error(`The local database is already open in process ${other}. Stop that server first, or set GAMEKA_DATA_DIR to another folder.`);
  }
  process.once("exit", release);
}

function isRunning(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    // "Not allowed to signal it" still means it's there.
    return (e as NodeJS.ErrnoException).code !== "ESRCH";
  }
}

export async function openEmbedded(dir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dir) claimFolder(dir);
  const pg = await PGlite.create({ dataDir: dir, parsers: { [DATE_OID]: (v: string) => v } });
  const query: Tx["query"] = async <T,>(sql: string, params?: unknown[]) => (await pg.query<T>(sql, params)).rows;
  await migrate((sql) => pg.exec(sql), query);
  // From here on, run with the same limited rights as production.
  await pg.exec("set role gameka_app");
  return {
    query,
    tx: (fn) => pg.transaction((t) => fn({ query: async <T,>(sql: string, params?: unknown[]) => (await t.query<T>(sql, params)).rows })),
    listen: async (channel, onMessage) => void (await pg.listen(channel, onMessage)),
    close: () => pg.close(),
  };
}

export async function openPostgres(url: string, listenUrl = url): Promise<Db> {
  const { default: pg } = await import("pg");
  const types = {
    getTypeParser: ((oid: number, format?: "text" | "binary") =>
      oid === DATE_OID ? (v: string) => v : pg.types.getTypeParser(oid, format as "text")) as typeof pg.types.getTypeParser,
  };
  const pool = new pg.Pool({ connectionString: url, max: 10, types });
  pool.on("error", (e) => console.error("[db] idle connection failed", e.message));
  const query: Tx["query"] = async <T,>(sql: string, params?: unknown[]) => {
    const client = await pool.connect();
    try {
      return await withRole<T>(client, (q) => q(sql, params));
    } finally {
      client.release();
    }
  };
  type Client = import("pg").PoolClient;
  // `set local role` lasts one transaction, so it stays correct behind a transaction pooler too.
  async function withRole<T>(client: Client, fn: (q: (sql: string, params?: unknown[]) => Promise<T[]>) => Promise<T[]>): Promise<T[]> {
    return inTx(client, () => fn(async (sql, params) => (await client.query(sql, params)).rows as T[]));
  }
  async function inTx<R>(client: Client, fn: () => Promise<R>): Promise<R> {
    await client.query("begin; set local role gameka_app");
    try {
      const result = await fn();
      await client.query("commit");
      return result;
    } catch (e) {
      await client.query("rollback").catch(() => {});
      throw e;
    }
  }
  return {
    query,
    tx: async (fn) => {
      const client = await pool.connect();
      try {
        return await inTx(client, () =>
          fn({ query: async <T,>(sql: string, params?: unknown[]) => (await client.query(sql, params)).rows as T[] }));
      } finally {
        client.release();
      }
    },
    // LISTEN needs a direct or session-mode connection of its own; reconnects if it drops.
    listen: async (channel, onMessage) => {
      const start = async () => {
        const client = new pg.Client({ connectionString: listenUrl });
        let retried = false;
        const retry = () => {
          if (retried) return;
          retried = true;
          client.end().catch(() => {});
          setTimeout(() => void start().catch((e) => console.error("[db] listener", e.message)), 2000).unref();
        };
        client.on("error", retry);
        client.on("end", retry);
        client.on("notification", (m) => onMessage(m.payload ?? ""));
        try {
          await client.connect();
          await client.query(`listen ${channel}`);
        } catch (e) {
          console.error("[db] listener could not connect, retrying", (e as Error).message);
          retry();
        }
      };
      await start();
    },
    close: () => pool.end(),
  };
}

const holder = globalThis as unknown as { __gamekaDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  holder.__gamekaDb ??= (
    process.env.DATABASE_URL
      ? openPostgres(process.env.DATABASE_URL, process.env.DATABASE_LISTEN_URL || process.env.DATABASE_URL)
      : openEmbedded(path.resolve(/*turbopackIgnore: true*/ process.env.GAMEKA_DATA_DIR ?? ".data/pg"))
  ).catch((e) => {
    holder.__gamekaDb = undefined;
    throw e;
  });
  return holder.__gamekaDb;
}
