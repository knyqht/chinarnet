-- ChinarNet update 6: limits, so nobody can fill the free database or file storage.
-- The owner runs this once in Supabase: SQL Editor > New query > paste > Run, after update 5. Safe to run again.
-- Before this, one account could save any number of stories of any size, and upload any number of documents.
-- What is stored already stays as it is.

alter table public.saved drop constraint if exists saved_story_size;
alter table public.saved add constraint saved_story_size check (pg_column_size(story) < 20000) not valid;
alter table public.profiles drop constraint if exists profiles_lists_size;
alter table public.profiles add constraint profiles_lists_size check (pg_column_size(topics) < 4000 and pg_column_size(goals) < 4000) not valid;
alter table public.agencies drop constraint if exists agencies_docs_size;
alter table public.agencies add constraint agencies_docs_size check (cardinality(docs) <= 30 and pg_column_size(docs) < 10000) not valid;

-- At most 1,000 saved stories per person.
create or replace function public.saved_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from saved where user_id = new.user_id and link = new.link)
     and (select count(*) from saved where user_id = new.user_id) >= 1000 then
    raise exception 'You have saved 1,000 stories. Remove some to save more.';
  end if;
  return new;
end $$;
drop trigger if exists saved_limit on public.saved;
create trigger saved_limit before insert on public.saved for each row execute function public.saved_limit();

-- At most 20 registration documents per person.
create or replace function public.my_docs_count() returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects where bucket_id = 'agency-docs' and (storage.foldername(name))[1] = auth.uid()::text;
$$;
revoke all on function public.my_docs_count() from public, anon;
grant execute on function public.my_docs_count() to authenticated;
drop policy if exists "agency docs upload" on storage.objects;
create policy "agency docs upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'agency-docs' and (storage.foldername(name))[1] = auth.uid()::text and public.my_docs_count() < 20);
