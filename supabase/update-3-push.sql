-- ChinarNet update 3: push notifications.
-- Run once in Supabase: SQL Editor -> New query -> paste all of this -> Run.
-- Stores only what a browser needs to receive alerts (an address and two keys), the
-- topics chosen and an optional district. No names or emails.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.push_subs (
  endpoint   text primary key,
  p256dh     text not null,
  auth       text not null,
  topics     text[] not null default '{alerts,jobs,top}',
  district   text,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
-- No policies on purpose: nobody can read or change the table directly.
revoke all on public.push_subs from anon, authenticated;

-- A phone or browser turns alerts on (or changes its topics).
create or replace function public.save_push_sub(p_endpoint text, p_p256dh text, p_auth text, p_topics text[], p_district text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_endpoint !~ '^https://' or length(p_endpoint) > 1000 or length(p_p256dh) > 200 or length(p_auth) > 100
     or coalesce(array_length(p_topics, 1), 0) > 10 then
    raise exception 'bad subscription';
  end if;
  insert into push_subs (endpoint, p256dh, auth, topics, district)
  values (p_endpoint, p_p256dh, p_auth, coalesce(p_topics, '{}'), left(p_district, 40))
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh, auth = excluded.auth, topics = excluded.topics, district = excluded.district;
end $$;

-- A phone or browser turns alerts off. Only someone who has the subscription address can do this.
create or replace function public.delete_push_sub(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from push_subs where endpoint = p_endpoint;
$$;

-- The 30-minute updater reads the list. It must present the secret kept in GitHub Secrets;
-- only its fingerprint is stored here.
create or replace function public.list_push_subs(p_key text)
returns setof public.push_subs language plpgsql security definer set search_path = public, extensions as $$
begin
  if encode(extensions.digest(coalesce(p_key, ''), 'sha256'), 'hex') <> '464e731ceedd43461be20271d5ef73c98255136a48920c094469159e65dbde80' then
    raise exception 'not allowed';
  end if;
  return query select * from push_subs;
end $$;

revoke all on function public.save_push_sub(text, text, text, text[], text) from public;
revoke all on function public.delete_push_sub(text) from public;
revoke all on function public.list_push_subs(text) from public;
grant execute on function public.save_push_sub(text, text, text, text[], text) to anon, authenticated;
grant execute on function public.delete_push_sub(text) to anon, authenticated;
grant execute on function public.list_push_subs(text) to anon;