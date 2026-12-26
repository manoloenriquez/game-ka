# Game Ka?: agent guide

**Purpose:** mobile-first group planning for Filipino friend groups. Runs locally with no external services; hosted at
https://game-ka.vercel.app. This repo is public, so keep hosting specifics out of it.
**Stack:** Next.js 16 (App Router), React 19, TypeScript 6 strict, Tailwind 4, Motion, zod 4, Postgres (embedded PGlite or
Supabase). pnpm 10, port 4400.

First command: `pnpm dev`. Before finishing: `pnpm check && pnpm test:e2e`. Setup and testing notes: `README.md`.

## Where things are

- `lib/engine`: recommendation logic and the privacy thresholds. Pure functions. `buildBoard` and `buildHeatmap` are the
  only outputs meant for clients.
- `lib/server/hangouts.ts`: every read and write, with its permission checks. `lib/server/db.ts`: both databases.
- `lib/shared`: zod schemas, Manila time helpers, areas and catalog, the `HangoutView` sent to browsers.
- `components/{create,reply,room,manage,ui}`, `app/api/hangouts`, `supabase/migrations`, `tests/{unit,e2e}`.

## Rules

- Never return another person's `prefs`, and never send an `Evaluation` to a client. Read `docs/RECOMMENDATIONS.md` before
  touching anything that shows group results.
- Organizer rights come from the `organizers` table only. Not from names, participant ids or the invite link.
- Options can be added or removed, not edited, so votes never end up on a different deal.
- Days are `YYYY-MM-DD` strings and times are minutes from that day's midnight in Manila, going past 1440 after midnight.
  Show a plan's day with `planDay`, never the raw `date`.
- Write SQL that runs on both PGlite and Supabase. The first migration is live, so add new ones instead of editing it.
- One process per `.data/pg` folder. Set `GAMEKA_DATA_DIR` to run a second server.
- `localhost` and `127.0.0.1` count as two different people.
- Image fonts are in `assets/`. Characters they lack must be filtered by `printable()`, or the renderer downloads fonts.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
