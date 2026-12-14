-- Sachkan Meragesh — initial schema (docs/PRODUCT_SPEC.md §11).
-- Principles: RLS on every table, default deny. The client never writes a
-- score: matches/rounds/guesses are written only by Edge Functions using the
-- service role. The players table (the answers) is never readable by clients.

create extension if not exists citext;

-- ── identity ────────────────────────────────────────────────────────────
create table public.profiles (
  id             uuid primary key references auth.users on delete cascade,
  username       citext unique not null
                 check (char_length(username) between 3 and 16
                        and username ~ '^[A-Za-z0-9_֐-׿]+$'),
  avatar         smallint not null default 1 check (avatar between 1 and 64),
  visibility     text not null default 'public' check (visibility in ('public','hidden')),
  xp             integer not null default 0,
  streak_days    integer not null default 0,
  last_daily     date,
  flagged        boolean not null default false,   -- suspected cheating: hidden from public boards
  banned_at      timestamptz,
  created_at     timestamptz not null default now(),
  username_changed_at timestamptz
);

-- ── football players (server only) ──────────────────────────────────────
create table public.players (
  id            smallint primary key,
  name_en       text not null,
  name_he       text not null,
  nationality   text not null,
  position      text not null,
  born          smallint not null,
  retired       smallint,
  career_start  smallint not null,
  career_end    smallint,
  shirt_num     smallint,
  fact          text not null,
  leagues       text[] not null,
  clubs         text[] not null,
  tier          smallint not null default 2 check (tier between 1 and 3),
  photo_url     text
);

-- ── matches, cards, guesses ─────────────────────────────────────────────
create table public.matches (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  mode         text not null check (mode in ('daily','classic','blitz')),
  era          text not null default 'all' check (era in ('90s','00s','10s','all')),
  seed         text not null,
  daily_date   date,
  status       text not null default 'active' check (status in ('active','finished','abandoned')),
  score        integer not null default 0,
  cards_won    smallint not null default 0,
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  check ((mode = 'daily') = (daily_date is not null))
);
create unique index one_daily_per_user on public.matches (user_id, daily_date) where mode = 'daily';
create index matches_board on public.matches (mode, era, finished_at desc) where status = 'finished';

create table public.rounds (
  id           uuid primary key default gen_random_uuid(),
  match_id     uuid not null references public.matches(id) on delete cascade,
  idx          smallint not null,
  player_id    smallint not null references public.players(id),
  clues_shown  smallint not null default 1,
  pot          smallint not null default 100,
  guessed      smallint[] not null default '{}',   -- wrong ids already charged
  shown_at     timestamptz not null default now(), -- server clock, for the speed bonus
  finished_at  timestamptz,
  outcome      text check (outcome in ('won','lost','gave_up','timeout')),
  score        integer not null default 0,
  unique (match_id, idx)
);

create table public.guesses (
  id             bigserial primary key,
  round_id       uuid not null references public.rounds(id) on delete cascade,
  player_id      integer not null,
  correct        boolean not null,
  at             timestamptz not null default now(),
  ms_since_shown integer not null
);

create table public.season_points (
  season   date not null,   -- first day of the month
  user_id  uuid not null references public.profiles(id) on delete cascade,
  points   integer not null default 0,
  primary key (season, user_id)
);

create table public.audit_log (
  id      bigserial primary key,
  actor   uuid,
  action  text not null,
  detail  jsonb,
  at      timestamptz not null default now()
);

-- ── row level security: default deny ────────────────────────────────────
alter table public.profiles      enable row level security;
alter table public.players       enable row level security;   -- no policies at all = no client access
alter table public.matches       enable row level security;
alter table public.rounds        enable row level security;
alter table public.guesses       enable row level security;
alter table public.season_points enable row level security;
alter table public.audit_log     enable row level security;

create policy "own profile: read"   on public.profiles for select using (auth.uid() = id);
create policy "own matches: read"   on public.matches  for select using (auth.uid() = user_id and status <> 'active');
create policy "own rounds: read"    on public.rounds   for select using (
  finished_at is not null and exists (select 1 from public.matches m where m.id = match_id and m.user_id = auth.uid()));

-- Users may change only safe profile fields; everything else is server-owned.
revoke update on public.profiles from anon, authenticated;
grant update (avatar, visibility) on public.profiles to authenticated;
create policy "own profile: update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- ── public leaderboards (views expose display columns only, never email) ─
create view public.leaderboard_daily with (security_invoker = false) as
  select m.daily_date, m.era, p.username, p.avatar, m.score, m.cards_won, m.finished_at,
         rank() over (partition by m.daily_date, m.era order by m.score desc, m.finished_at) as rank
  from public.matches m join public.profiles p on p.id = m.user_id
  where m.mode = 'daily' and m.status = 'finished'
    and p.visibility = 'public' and not p.flagged and p.banned_at is null;

create view public.leaderboard_season with (security_invoker = false) as
  select s.season, p.username, p.avatar, s.points,
         rank() over (partition by s.season order by s.points desc) as rank
  from public.season_points s join public.profiles p on p.id = s.user_id
  where p.visibility = 'public' and not p.flagged and p.banned_at is null;

revoke all on public.leaderboard_daily, public.leaderboard_season from anon;
grant select on public.leaderboard_daily, public.leaderboard_season to authenticated;
