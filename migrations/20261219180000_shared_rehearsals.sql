-- Shared rehearsals: a member can share a ready rehearsal brief with their team.
--
-- Access model
-- - A teammate does not read the shared row through the Data API: the select policy on
--   rehearsals stays "own rows only". Server code (src/lib/server/shared.ts) lists shared
--   rehearsals after it checks that the caller and the author are in the same team.
-- - To practise, a teammate gets their own copy of the brief and plan (source_id points at
--   the original). Sessions and feedback on the copy belong to that teammate, so nobody's
--   runs or scores are exposed by sharing.

alter table public.rehearsals
  add column shared_with_team boolean not null default false,
  add column shared_at timestamptz,
  add column source_id uuid references public.rehearsals(id) on delete set null;

-- The team's shared list.
create index rehearsals_team_shared_idx on public.rehearsals (team_id, shared_at desc)
  where shared_with_team;
-- One copy of a shared rehearsal for each person.
create unique index rehearsals_source_user_idx on public.rehearsals (source_id, user_id)
  where source_id is not null;
