-- GRWU schema: teams, rehearsals, sessions and feedback.
--
-- Access model
-- - teams, memberships, invites: RLS on and no grant to authenticated. Only server code
--   (service_role, src/lib/server/db.ts) reads and changes them, after it checks the caller's role.
-- - rehearsals, sessions, feedback: a signed-in user reads only their own rows through the
--   Data API. Server code writes them. A user can change only feedback.shared_with_owner.

create table public.teams (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 80),
  owner_id    text not null references auth."user"(id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index teams_owner_idx on public.teams (owner_id);
alter table public.teams enable row level security;

create table public.memberships (
  id            uuid primary key default gen_random_uuid(),
  team_id       uuid not null references public.teams(id) on delete cascade,
  user_id       text not null unique references auth."user"(id) on delete cascade, -- one team per person
  email         text not null,
  display_name  text,
  role          text not null check (role in ('OWNER', 'MEMBER')),
  created_at    timestamptz not null default now()
);
create index memberships_team_idx on public.memberships (team_id);
alter table public.memberships enable row level security;

create table public.invites (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null references public.teams(id) on delete cascade,
  token_hash  text not null unique,
  created_by  text not null,
  status      text not null default 'PENDING' check (status in ('PENDING', 'USED', 'REVOKED')),
  expires_at  timestamptz not null,
  used_by     text,
  created_at  timestamptz not null default now()
);
create index invites_team_idx on public.invites (team_id);
alter table public.invites enable row level security;

create table public.rehearsals (
  id             uuid primary key default gen_random_uuid(),
  team_id        uuid not null references public.teams(id) on delete cascade,
  user_id        text not null default auth.uid() references auth."user"(id) on delete cascade,
  title          text not null check (char_length(title) between 1 and 200),
  type           text not null check (type in ('PRESENTATION', 'CUSTOMER_CALL', 'CLIENT_DRY_RUN')),
  audience_role  text not null,
  concern        text,
  goal           text,
  key_messages   text[] not null default '{}',
  difficulty     int not null check (difficulty between 1 and 5),
  time_slot_min  int not null check (time_slot_min between 1 and 240),
  deck_key       text,
  plan_status    text not null default 'DRAFT' check (plan_status in ('DRAFT', 'PLANNING', 'READY', 'FAILED')),
  plan           jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index rehearsals_user_idx on public.rehearsals (user_id, created_at desc);
create index rehearsals_team_idx on public.rehearsals (team_id);
alter table public.rehearsals enable row level security;
create policy "rehearsals_select_own" on public.rehearsals for select
  to authenticated using ((select auth.uid()) = user_id);
grant select on public.rehearsals to authenticated;

create table public.sessions (
  id              uuid primary key default gen_random_uuid(),
  rehearsal_id    uuid not null references public.rehearsals(id) on delete cascade,
  team_id         uuid not null references public.teams(id) on delete cascade,
  user_id         text not null references auth."user"(id) on delete cascade,
  status          text not null default 'LIVE' check (status in ('LIVE', 'ANALYZING', 'DONE', 'FAILED')),
  started_at      timestamptz not null default now(),
  ended_at        timestamptz,
  duration_sec    int,
  transcript_key  text,
  created_at      timestamptz not null default now()
);
create index sessions_rehearsal_idx on public.sessions (rehearsal_id, started_at desc);
create index sessions_user_idx on public.sessions (user_id, started_at desc);
create index sessions_team_idx on public.sessions (team_id, started_at desc);
alter table public.sessions enable row level security;
create policy "sessions_select_own" on public.sessions for select
  to authenticated using ((select auth.uid()) = user_id);
grant select on public.sessions to authenticated;

create table public.feedback (
  id                 uuid primary key default gen_random_uuid(),
  session_id         uuid not null unique references public.sessions(id) on delete cascade,
  rehearsal_id       uuid not null references public.rehearsals(id) on delete cascade,
  team_id            uuid not null references public.teams(id) on delete cascade,
  user_id            text not null references auth."user"(id) on delete cascade,
  readiness          int not null check (readiness between 0 and 100),
  result             jsonb not null,
  shared_with_owner  boolean not null default false,
  created_at         timestamptz not null default now()
);
create index feedback_user_idx on public.feedback (user_id, created_at desc);
create index feedback_team_idx on public.feedback (team_id);
create index feedback_rehearsal_idx on public.feedback (rehearsal_id);
alter table public.feedback enable row level security;
create policy "feedback_select_own" on public.feedback for select
  to authenticated using ((select auth.uid()) = user_id);
create policy "feedback_update_own" on public.feedback for update
  to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select on public.feedback to authenticated;
-- The only column a user may change: whether their team owner can see this result.
grant update (shared_with_owner) on public.feedback to authenticated;
