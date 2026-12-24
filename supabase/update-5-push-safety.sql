-- ChinarNet update 5: phone alerts accept only real browser push addresses.
-- The owner runs this once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.
-- Before this, anyone could register any web address and the updater would send requests to it.

create or replace function public.save_push_sub(p_endpoint text, p_p256dh text, p_auth text, p_topics text[], p_district text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_endpoint is null or p_p256dh is null or p_auth is null
     or p_endpoint !~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com|([a-z0-9-]+\.)*push\.apple\.com)/'
     or length(p_endpoint) > 1000 or length(p_p256dh) > 200 or length(p_auth) > 100
     or coalesce(array_length(p_topics, 1), 0) > 10 then
    raise exception 'bad subscription';
  end if;
  -- a ceiling, so nobody can fill the free database with made-up addresses
  if not exists (select 1 from push_subs where endpoint = p_endpoint) and (select count(*) from push_subs) >= 20000 then
    raise exception 'list is full';
  end if;
  insert into push_subs (endpoint, p256dh, auth, topics, district)
  values (p_endpoint, p_p256dh, p_auth, coalesce(p_topics, '{}'), left(p_district, 40))
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh, auth = excluded.auth, topics = excluded.topics, district = excluded.district;
end $$;

revoke all on function public.save_push_sub(text, text, text, text[], text) from public;
grant execute on function public.save_push_sub(text, text, text, text[], text) to anon, authenticated;
