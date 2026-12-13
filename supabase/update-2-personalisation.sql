-- ChinarNet update 2: personalisation (what you do, goals, district).
-- Paste into Supabase: SQL Editor -> New query -> Run. Safe to run again.
alter table public.profiles add column if not exists status text check (char_length(status) <= 40);
alter table public.profiles add column if not exists goals text[] not null default '{}';
alter table public.profiles add column if not exists district text check (char_length(district) <= 40);
alter table public.profiles add column if not exists onboarded_at timestamptz;
revoke update on public.profiles from authenticated;
grant update (display_name, topics, status, goals, district, onboarded_at) on public.profiles to authenticated;