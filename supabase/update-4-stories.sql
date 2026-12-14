-- ChinarNet update 4: watched stories, synced across a signed-in person's devices.
-- Run once in Supabase: SQL Editor -> New query -> paste all of this -> Run.
-- One row per person: which story slides they watched in the last few days (short codes
-- and times only, no story text). Each person can read and change only their own row.

create table if not exists public.story_seen (
  user_id    uuid primary key default auth.uid() references auth.users on delete cascade,
  seen       jsonb not null default '{}'::jsonb check (pg_column_size(seen) < 65536),
  updated_at timestamptz not null default now()
);
alter table public.story_seen enable row level security;
drop policy if exists "own story_seen" on public.story_seen;
create policy "own story_seen" on public.story_seen for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.story_seen to authenticated;
