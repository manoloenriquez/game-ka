-- Game Ka? schema. Runs unchanged on Supabase Postgres and on the embedded PGlite database.
-- Everything lives in a private schema that PostgREST does not expose.

create schema if not exists gameka;

create table gameka.sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  created_at timestamptz not null default now()
);

create table gameka.hangouts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (length(slug) between 8 and 64),
  organizer_key_hash text not null,
  title text not null check (length(title) between 1 and 80),
  description text not null default '' check (length(description) <= 600),
  cover text not null,
  template text not null,
  area text not null,
  windows jsonb not null,
  min_attendance int not null default 2 check (min_attendance between 1 and 100),
  deadline_at timestamptz,
  allow_names boolean not null default false,
  status text not null default 'open' check (status in ('open', 'closed', 'finalized', 'cancelled')),
  final_plan jsonb,
  -- version moves on every change (live updates); plan_rev only when the answers or options behind the plans change.
  version int not null default 1,
  plan_rev int not null default 1,
  -- Lifetime count of options added after replies started, capped so prices can't be used to probe budgets.
  late_options int not null default 0,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'finalized') = (final_plan is not null))
);

create table gameka.organizers (
  hangout_id uuid not null references gameka.hangouts (id) on delete cascade,
  session_id uuid not null references gameka.sessions (id) on delete cascade,
  -- Only the creator can replace the organizer link, so a leaked link can't lock them out.
  is_creator boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (hangout_id, session_id)
);
create index organizers_session_idx on gameka.organizers (session_id);

create table gameka.candidate_dates (
  hangout_id uuid not null references gameka.hangouts (id) on delete cascade,
  day date not null,
  primary key (hangout_id, day)
);

create table gameka.activities (
  id uuid primary key default gen_random_uuid(),
  hangout_id uuid not null references gameka.hangouts (id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  category text not null,
  cost int not null check (cost between 0 and 100000),
  duration_min int not null check (duration_min between 30 and 1440),
  areas jsonb not null,
  venue text not null default '' check (length(venue) <= 120),
  supports jsonb not null default '[]',
  position int not null
);
create index activities_hangout_idx on gameka.activities (hangout_id, position);

create table gameka.participants (
  id uuid primary key default gen_random_uuid(),
  hangout_id uuid not null references gameka.hangouts (id) on delete cascade,
  session_id uuid not null references gameka.sessions (id) on delete cascade,
  name text not null check (length(name) between 1 and 30),
  avatar jsonb not null,
  is_organizer boolean not null default false,
  joined_at timestamptz not null default now(),
  -- One browser is one person: joining twice cannot create a second identity.
  unique (hangout_id, session_id)
);
create index participants_session_idx on gameka.participants (session_id);

-- Private answers. Read by the recommendation engine and returned only to their owner.
create table gameka.responses (
  participant_id uuid primary key references gameka.participants (id) on delete cascade,
  hangout_id uuid not null references gameka.hangouts (id) on delete cascade,
  prefs jsonb not null,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index responses_hangout_idx on gameka.responses (hangout_id);

-- Primary key on participant: a second vote replaces the first, it can never add up.
create table gameka.votes (
  participant_id uuid primary key references gameka.participants (id) on delete cascade,
  hangout_id uuid not null references gameka.hangouts (id) on delete cascade,
  plan_key text not null,
  updated_at timestamptz not null default now()
);
create index votes_hangout_idx on gameka.votes (hangout_id);

create table gameka.interests (
  participant_id uuid not null references gameka.participants (id) on delete cascade,
  hangout_id uuid not null references gameka.hangouts (id) on delete cascade,
  plan_key text not null,
  primary key (participant_id, plan_key)
);
create index interests_hangout_idx on gameka.interests (hangout_id);

create table gameka.attendance (
  participant_id uuid primary key references gameka.participants (id) on delete cascade,
  hangout_id uuid not null references gameka.hangouts (id) on delete cascade,
  status text not null check (status in ('going', 'declined')),
  updated_at timestamptz not null default now()
);
create index attendance_hangout_idx on gameka.attendance (hangout_id);

create table gameka.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits int not null default 1
);

-- Live updates: announce only "this hangout moved to version N", never data.
create function gameka.announce_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_catalog.pg_notify('gameka', new.id::text || ':' || new.version::text);
  return new;
end $$;

create trigger hangouts_announce after insert or update of version on gameka.hangouts
  for each row execute function gameka.announce_version();

-- Access control. The browser never talks to Postgres; the app server connects as (or sets role to) gameka_app.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'gameka_app') then
    create role gameka_app nologin noinherit;
  end if;
end $$;

grant usage on schema gameka to gameka_app;
grant select, insert, update, delete on all tables in schema gameka to gameka_app;
revoke all on function gameka.announce_version() from public;

do $$
declare t text;
begin
  foreach t in array array['sessions', 'hangouts', 'organizers', 'candidate_dates', 'activities', 'participants',
                           'responses', 'votes', 'interests', 'attendance', 'rate_limits']
  loop
    execute format('alter table gameka.%I enable row level security', t);
    execute format('create policy app_server_only on gameka.%I for all to gameka_app using (true) with check (true)', t);
  end loop;
end $$;

-- Lets the migration owner (postgres on Supabase) switch to the restricted role.
grant gameka_app to current_user;
