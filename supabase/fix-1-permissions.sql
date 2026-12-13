-- ChinarNet fix 1: let signed-in people use the tables. Row Level Security still limits them to their own rows.
-- Paste into Supabase: SQL Editor -> New query -> Run.
grant usage on schema public to anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.saved to authenticated;
grant select, insert on public.agencies to authenticated;
grant select, insert on public.agency_reports to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.my_agency_can_post() to authenticated;