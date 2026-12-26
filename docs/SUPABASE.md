# Moving to Supabase

The embedded database already runs `supabase/migrations/20261223000000_gameka.sql`, so this is a change of connection,
not a rewrite. Checked on a local Supabase (Postgres 17): the database tests and all browser tests pass there too.

## Steps

1. Create a project, then `supabase link` and `supabase db push`.
2. Set `DATABASE_URL` on the server. With the transaction pooler (port 6543), also set `DATABASE_LISTEN_URL` to the
   direct or session-mode address (port 5432), because live updates use `LISTEN`.
3. Set `NEXT_PUBLIC_SITE_URL` to the public address, and `GAMEKA_DEMO=off` if you don't want public demos.
4. Leave `gameka` out of **Exposed schemas** in the API settings.
5. Behind a proxy, make sure it overwrites `x-forwarded-for`, which rate limits rely on, and sends `x-forwarded-proto`,
   which turns on secure cookies.

Existing local data isn't copied. The app needs a host that allows long-lived responses for live updates. If a
connection is cut off, browsers reconnect, and they poll in between.

Don't point the app at a Supabase database that was filled by anything other than this migration.

## Hosting notes

- **Login:** give the server its own database login that can only switch to `gameka_app`, instead of using `postgres`.
- **Encryption:** end both addresses in `?sslmode=verify-full&sslrootcert=supabase/prod-ca-2021.crt`, Supabase's public
  certificate.
- **Live updates:** some hosts end responses after 300 seconds, so the stream closes itself at 280 and browsers reconnect.
- **Region:** run the server next to the database. `vercel.json` sets it for Vercel.
- **New migrations:** apply them before deploying. The app doesn't migrate a hosted database itself.
- **Testing a deployed site:** `E2E_BASE_URL=https://your-site pnpm exec playwright test`. This leaves test hangouts
  behind and resets the public demos.

## Schema (`gameka`)

| Table | Holds |
|---|---|
| `sessions` | One row per browser, storing only a hash of its cookie |
| `hangouts` | Details, time ranges, status, final plan, hash of the organizer key, version numbers |
| `organizers` | Which browsers may manage a hangout, and who created it |
| `candidate_dates`, `activities` | Options |
| `participants` | One per browser per hangout |
| `responses` | Private answers |
| `votes`, `attendance` | One per participant, enforced by the primary key |
| `interests` | One per participant and plan |
| `rate_limits` | Counters |

## Access policy

- Browsers never connect to the database, and no key is sent to them.
- Row level security is on for every table. `anon` and `authenticated` have no rights to the schema or its tables.
- The server switches to the `gameka_app` role in every transaction. That role can read and write rows in this schema and
  nothing else. Who may see or change what is decided in `lib/server/hangouts.ts`, and tested in
  `tests/unit/hangouts.test.ts`.

## If you later want Supabase Auth or Realtime

- **Auth:** store the `auth.uid()` of an anonymous sign-in on `sessions`, next to or instead of `token_hash`. Nothing else
  refers to cookies.
- **Realtime:** replace the listener in `lib/server/live.ts` with a broadcast of the same version number. Don't subscribe
  browsers to table changes, since those would carry private answers.
