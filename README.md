# Game Ka?

Group planning for barkadas. One person shares a link, friends privately say when they're free and what they can spend,
and the app works out which plan the most people can actually make. Then the group votes, the host makes it final, and
everyone confirms.

## Run it

```bash
pnpm install
pnpm dev        # http://localhost:4400
```

No accounts, keys or Docker needed. Data is kept in `.data/pg` and survives restarts. Needs Node 22.12+ and pnpm 10.

Open **http://localhost:4400/demo** for three filled-in hangouts. Pick a character to play, or reset them there.

## Try it as several people

Each browser cookie jar is one person. Tabs in the same window share a cookie, so use any of these:

- a normal window, a private window, and a second browser
- `http://localhost:4400` and `http://127.0.0.1:4400`, which keep separate cookies
- two demo characters in two windows: open the same demo in each and pick a different person

Recommendations appear after three people have replied. Changes show up in the other windows within about a second.

To test on a phone over Wi-Fi, use `pnpm build && pnpm start` and open `http://<your-computer's-ip>:4400`.

## Commands

| Command | What it does |
|---|---|
| `pnpm check` | Lint, types, unit tests, production build |
| `pnpm test` | Unit and database tests (about 3 seconds) |
| `pnpm test:e2e` | Builds, then runs Playwright with several independent browsers on port 4499 |
| `pnpm db:clear-local` | Deletes the embedded database (stop the app first) |
| `pnpm db:start` / `db:stop` | A local Supabase just for this project (needs Docker) |

First time running Playwright: `pnpm exec playwright install chromium`.

Run the same tests against a real Postgres, side by side with the default if you like:

```bash
TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:56322/postgres pnpm test
E2E_PORT=4498 E2E_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:56322/postgres pnpm test:e2e
```

## How it's built

```
page (server-rendered) ─┐
/api route handlers ────┤→ lib/server/hangouts.ts ─→ lib/server/db.ts ─→ embedded Postgres, or Supabase
SSE "version changed" ──┘            └→ lib/engine (pure functions, no I/O)
```

- **One view per person.** `getView` builds what a single viewer may see. Other people's answers never leave the server.
- **Live updates** carry only a version number. Each browser then fetches its own view, with polling as a fallback.
- **Every change** runs in one transaction that locks the hangout, so simultaneous votes, edits and finalizing line up.
- **Same SQL everywhere.** The embedded database is real Postgres (PGlite) and runs the Supabase migration unchanged.

More detail: [recommendations and privacy](docs/RECOMMENDATIONS.md), [Supabase and hosting](docs/SUPABASE.md), [plan](PLAN.md).
