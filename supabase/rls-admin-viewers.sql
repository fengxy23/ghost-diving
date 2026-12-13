-- Re-run this alone if the activities table already exists.
-- Updates RLS so only the admin can write; all signed-in users can read.
--
-- Must match VITE_SITE_EMAIL / VITE_ADMIN_EMAIL in the app.

create or replace function public.is_activities_admin()
returns boolean
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''))
    = lower('hkghostdiving@gmail.com');
$$;

drop policy if exists "activities_select_authenticated" on public.activities;
create policy "activities_select_authenticated"
  on public.activities
  for select
  to authenticated
  using (true);

drop policy if exists "activities_insert_authenticated" on public.activities;
drop policy if exists "activities_insert_admin" on public.activities;
create policy "activities_insert_admin"
  on public.activities
  for insert
  to authenticated
  with check (public.is_activities_admin());

drop policy if exists "activities_update_authenticated" on public.activities;
drop policy if exists "activities_update_admin" on public.activities;
create policy "activities_update_admin"
  on public.activities
  for update
  to authenticated
  using (public.is_activities_admin())
  with check (public.is_activities_admin());

drop policy if exists "activities_delete_authenticated" on public.activities;
drop policy if exists "activities_delete_admin" on public.activities;
create policy "activities_delete_admin"
  on public.activities
  for delete
  to authenticated
  using (public.is_activities_admin());
