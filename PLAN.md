# Game Ka? — build plan

Status: built and checked on 2026-12-23. Updated to match what was built. How the engine works now lives in
`docs/RECOMMENDATIONS.md`, and that file wins where the two differ.

Mobile-first group planning for Filipino barkadas. An organizer shares one link; friends privately submit
constraints; a deterministic engine says which plan actually works; the group votes, the organizer finalizes,
people confirm.

## Assumptions made without asking

- Lives at `personal/game-ka`, port **4400**, pnpm 10, TypeScript 6.0.3 (typescript-eslint does not support 7 yet).
- The default has to run with no Docker and no keys, so the default
  database is **embedded Postgres (PGlite)** persisted to `.data/`. It is real Postgres, so the Supabase migration
  *is* the schema: the same SQL file and the same queries run on both. Setting `DATABASE_URL` switches to Supabase.
- Everyone who opens the link is in one group. There is no global account; an httpOnly cookie identifies the browser.
- Philippine time only (UTC+8, no DST). Dates are `YYYY-MM-DD` strings; times are minutes from midnight of the
  candidate date and may exceed 1440 (01:00 the next morning is 1500).

## Architecture

```
browser ── RSC page (first paint) ─┐
        ── /api route handlers ────┤→ lib/server/hangouts.ts → lib/server/db.ts → PGlite | Supabase Postgres
        ── SSE "version changed" ──┘        │                       └─ LISTEN/NOTIFY → SSE hub
                                            └→ lib/engine (pure, no IO)
```

- The browser never talks to the database. It receives a **view DTO built per viewer** (`getView` in `lib/server/hangouts.ts`).
- Every mutation runs in one transaction that locks the hangout row, checks state, writes, bumps `version`. A trigger
  does `pg_notify`. SSE sends only the version number; clients refetch their own view. Polling is the fallback.

## Data model (schema `gameka`)

| Table | Key points |
|---|---|
| `sessions` | sha-256 of the cookie token |
| `hangouts` | 128-bit `slug`, sha-256 `organizer_key_hash`, windows jsonb, status, `version` (any change), `plan_rev` (answers or options changed), `final_plan` snapshot |
| `organizers` | (hangout, session) grants; separate from participants; `is_creator` marks who made it |
| `candidate_dates`, `activities` | candidate options |
| `participants` | unique (hangout, session): one browser, one person |
| `responses` | PK participant: private JSON, only ever returned to its owner |
| `votes` | PK participant: one top pick; duplicates impossible |
| `interests` | PK (participant, plan_key) |
| `attendance` | PK participant; cleared when planning reopens |
| `rate_limits` | fixed-window counters |

RLS on everywhere; nothing granted to `anon`/`authenticated`; a `gameka_app` role has explicit policies.

## Permissions

- **Share link** (`/h/{slug}`) lets you see the invite and join.
- **Organizer link** (`/h/{slug}/organizer#k=…`): key sits in the URL fragment so it never reaches logs; POSTed once
  to grant the session organizer rights. Only the hash is stored. Only the creator can replace it, which revokes co-hosts.
- **Participant** rights come from the session cookie, never from names or public ids.

## Status

`open → closed → finalized`, plus `cancelled`. Votes allowed in open/closed. Responses allowed while open and before
the deadline. RSVP only when finalized. Reopen deletes RSVPs and the final plan and keeps responses and votes.

## Recommendation engine (`lib/engine`)

Candidates = activity × area × date × start time (30-minute grid) where `[start, start+duration]` is covered by the
candidate windows. For each candidate every respondent is evaluated:

- **Hard** (any failure means "can't come"): a "no" on any overlapped window, excluded activity, and budget / travel /
  end time / needs when the person marked them as a firm limit. Limits are inclusive.
- **Soft** (0..1 each): budget, activity, travel+area, time, needs.

Commitment (G 1.0, likely 0.8, maybe 0.5) and "maybe free" (×0.6) weight *expected* attendance.

Score = 50 attendance + 20 activity + 15 budget + 8 travel + 7 time. **Ranking is lexicographic: feasible headcount
first, then score, then cost, date, start, option order**, so preference can never outrank attendance and ties are stable.
Plans below minimum attendance are not recommended.

Picks: *best overall* = rank 1; *most affordable* = cheapest with at least half of the best headcount; *most popular* =
most "love it". Picks use distinct activities when alternatives exist, then distinct dates. If the runner-up is not the
true cheapest / most loved, its label says so ("cheapest alternative").

Counterfactuals re-run the evaluation with one thing changed: another date, an earlier start, a lower price.

## Aggregate privacy

1. No results until **3 replies**; the UI says why.
2. Attendance is shown as a **fixed pair band** ("5–6 of 8"), so single-person changes often do not show.
3. Score is rounded to 5. No component breakdown is sent.
4. Reasons involving budget, travel, end time or needs are only named when they affect **≥3 people** and **≥5 replied**; otherwise
   the generic "doesn't fit everyone's limits".
5. Price suggestions use two fixed rungs (75%, 50%) and need ≥3 people gained.
6. Once there are replies, added options are capped for good (6, in ₱50 steps), so an organizer cannot binary-search prices.
7. Votes are counts only. Availability names need the organizer setting **and** the person's opt-in, and are
   withheld when only one or two people kept theirs private.
8. Evaluations are only returned for board plans (top picks + already voted), not arbitrary combinations.

## Design direction

Cream, orange, purple, lime (from the brief). Signature: **banderitas**, fiesta bunting where each reply hangs a flag.
Avatars are Filipino merienda and street characters. Covers are original flat SVG scenes. Bagel Fat One for display,
Figtree for text.

## Work breakdown

1. Scaffold, schema, db layer, engine, unit tests
2. Service layer, routes, SSE, demo seed
3. UI: landing, create, join, reply, board, manage, final page, demo
4. OG/card image, ICS
5. Vitest + Playwright multi-context, visual QA on small phone and desktop
6. Independent review (Codex), fixes, docs, dev server

## Definition of done

`pnpm check` and `pnpm test:e2e` pass; the ten-step journey works in independent browser contexts; migration verified on
a real local Supabase Postgres.

## Review outcomes

Independent review by Codex, before and after building. Accepted and fixed: `plan_rev` for finalizing, creator role, lifetime
option cap, reply threshold for reasons, options added while someone is replying, names on the availability map, start
times that already passed, overnight dates, two organizers editing the schedule, database folder lock, deadline limits.

Not done, on purpose: releasing results in batches (the brief asks for live results), a minimum number of people before a
shared need reaches the host (one allergy has to get through), adding fare to the budget (the brief counts activity cost).
