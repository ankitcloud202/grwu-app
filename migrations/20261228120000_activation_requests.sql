-- Activation requests: a deactivated person asks an admin to activate their account again.
--
-- Access model
-- - RLS on, no policy and no grant to browser roles. Only server code reads and changes this
--   table (src/lib/server/admin.ts), after it checks the person's password or the admin.
-- - One open request for each person. It is deleted when an admin activates or deactivates them.

create table public.activation_requests (
  user_id       text primary key references auth."user"(id) on delete cascade,
  requested_at  timestamptz not null default now()
);
alter table public.activation_requests enable row level security;
