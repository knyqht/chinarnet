-- ChinarNet database setup for Supabase.
-- Paste all of this into Supabase: SQL Editor -> New query -> Run. Safe to run again.
-- What it creates:
--   profiles        one row per signed-in person (viewer, agency or admin)
--   saved           stories each viewer saves, synced across devices
--   agencies        news agency registrations, waiting for your verification
--   agency_reports  reports from verified, paid-up agencies, waiting for your approval
--   storage         private folder for agency documents, public folder for report photos
-- Row Level Security is on everywhere: people can only see and change their own rows,
-- and only an admin (you) can verify agencies or publish their reports.

create extension if not exists pgcrypto;

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  topics text[] not null default '{}',
  status text check (char_length(status) <= 40),
  goals text[] not null default '{}',
  district text check (char_length(district) <= 40),
  onboarded_at timestamptz,
  role text not null default 'viewer' check (role in ('viewer','agency','admin')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

drop policy if exists "own profile read" on public.profiles;
create policy "own profile read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
-- People may change their name and topics, never their role.
revoke update on public.profiles from authenticated;
grant update (display_name, topics, status, goals, district, onboarded_at) on public.profiles to authenticated;

-- ---------- saved stories ----------
create table if not exists public.saved (
  user_id uuid not null references auth.users on delete cascade,
  link text not null check (char_length(link) <= 2000),
  story jsonb not null,
  saved_at timestamptz not null default now(),
  primary key (user_id, link)
);
alter table public.saved enable row level security;
drop policy if exists "own saved" on public.saved;
create policy "own saved" on public.saved for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- agencies ----------
create table if not exists public.agencies (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null unique references auth.users on delete cascade,
  legal_name text not null check (char_length(legal_name) between 2 and 160),
  entity_type text not null check (entity_type in ('Proprietorship','Partnership','LLP','Private Limited','Public Limited','Trust or Society','Other')),
  registration_no text not null check (char_length(registration_no) between 3 and 60),
  gstin text check (gstin is null or gstin ~ '^[0-9]{2}[A-Z0-9]{13}$'),
  publication_reg text check (char_length(publication_reg) <= 80),
  address text not null check (char_length(address) <= 400),
  district text check (char_length(district) <= 60),
  phone text not null check (char_length(phone) between 8 and 20),
  website text check (char_length(website) <= 200),
  docs text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending','verified','rejected','suspended')),
  paid_until date,
  review_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.agencies enable row level security;
drop policy if exists "agency owner read" on public.agencies;
create policy "agency owner read" on public.agencies for select to authenticated
  using (owner = auth.uid() or public.is_admin());
drop policy if exists "agency register" on public.agencies;
create policy "agency register" on public.agencies for insert to authenticated
  with check (owner = auth.uid() and status = 'pending' and paid_until is null and review_note is null and reviewed_at is null);
drop policy if exists "agency edit while pending" on public.agencies;
create policy "agency edit while pending" on public.agencies for update to authenticated
  using (owner = auth.uid() and status in ('pending','rejected'))
  with check (owner = auth.uid());
-- Agencies may correct their details; only the admin function below changes status or payment.
revoke update on public.agencies from authenticated;
grant update (legal_name, entity_type, registration_no, gstin, publication_reg, address, district, phone, website, docs) on public.agencies to authenticated;

-- Admin decision on an agency: verified, rejected or suspended, with a note and paid-until date.
create or replace function public.review_agency(agency uuid, new_status text, note text, paid date)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only an admin can review agencies'; end if;
  if new_status not in ('pending','verified','rejected','suspended') then raise exception 'Unknown status'; end if;
  update public.agencies set status = new_status, review_note = note, paid_until = paid, reviewed_at = now() where id = agency;
  update public.profiles set role = case when new_status = 'verified' then 'agency' else 'viewer' end
    where id = (select owner from public.agencies where id = agency) and role <> 'admin';
end $$;
revoke all on function public.review_agency(uuid, text, text, date) from public, anon;
grant execute on function public.review_agency(uuid, text, text, date) to authenticated;

-- An agency may post only when verified and paid up.
create or replace function public.my_agency_can_post() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.agencies where owner = auth.uid() and status = 'verified' and paid_until >= current_date);
$$;

-- ---------- agency reports ----------
create table if not exists public.agency_reports (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies on delete cascade,
  title text not null check (char_length(title) between 10 and 200),
  body text not null check (char_length(body) between 40 and 6000),
  cat text not null default 'news' check (cat in ('news','weather','roads','agri','education','employment','life')),
  place text check (char_length(place) <= 60),
  image_path text check (char_length(image_path) <= 300),
  status text not null default 'pending' check (status in ('pending','published','rejected')),
  review_note text,
  created_at timestamptz not null default now(),
  published_at timestamptz
);
alter table public.agency_reports enable row level security;
drop policy if exists "published reports are public" on public.agency_reports;
create policy "published reports are public" on public.agency_reports for select to anon, authenticated
  using (status = 'published' or public.is_admin()
         or agency_id in (select id from public.agencies where owner = auth.uid()));
drop policy if exists "verified agency submits" on public.agency_reports;
create policy "verified agency submits" on public.agency_reports for insert to authenticated
  with check (public.my_agency_can_post() and status = 'pending' and published_at is null and review_note is null
              and agency_id in (select id from public.agencies where owner = auth.uid()));

create or replace function public.moderate_report(report uuid, new_status text, note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only an admin can moderate reports'; end if;
  if new_status not in ('pending','published','rejected') then raise exception 'Unknown status'; end if;
  update public.agency_reports set status = new_status, review_note = note,
    published_at = case when new_status = 'published' then now() else null end where id = report;
end $$;
revoke all on function public.moderate_report(uuid, text, text) from public, anon;
grant execute on function public.moderate_report(uuid, text, text) to authenticated;

-- Agency names shown next to published reports (no private details).
create or replace view public.published_reports with (security_invoker = false) as
  select r.id, r.title, r.body, r.cat, r.place, r.image_path, r.published_at, a.legal_name as agency
  from public.agency_reports r join public.agencies a on a.id = r.agency_id
  where r.status = 'published' and a.status = 'verified';
grant select on public.published_reports to anon, authenticated;

-- ---------- file storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('agency-docs', 'agency-docs', false, 5242880, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-images', 'report-images', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- Agency documents: each person uploads into a folder named after their own user id.
drop policy if exists "agency docs upload" on storage.objects;
create policy "agency docs upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'agency-docs' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "agency docs read" on storage.objects;
create policy "agency docs read" on storage.objects for select to authenticated
  using (bucket_id = 'agency-docs' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
-- Report photos: only agencies allowed to post may upload; anyone may view.
drop policy if exists "report images upload" on storage.objects;
create policy "report images upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'report-images' and (storage.foldername(name))[1] = auth.uid()::text and public.my_agency_can_post());

-- ---------- table permissions for signed-in people (Row Level Security above still limits rows) ----------
grant usage on schema public to anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.saved to authenticated;
grant select, insert on public.agencies to authenticated;
grant select, insert on public.agency_reports to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.my_agency_can_post() to authenticated;

-- ---------- make yourself the admin ----------
-- After you have signed in on the website once, run this line with your own email:
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR-EMAIL-HERE');
