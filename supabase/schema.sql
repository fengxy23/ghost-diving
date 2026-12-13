-- Ghost Diving activities schema
-- Run this in Supabase Dashboard → SQL Editor → New query → Run
--
-- If you already ran an older version, re-run from the RLS section downward
-- (policies + is_activities_admin) to apply the admin / viewer split.

create extension if not exists "pgcrypto";

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  lat double precision not null,
  lng double precision not null,
  date date not null,
  people text not null default '',
  water_temp_c double precision,
  current text not null default '',
  visibility_m double precision,
  weather text not null default '',
  net_kg double precision not null default 0,
  debris_kg double precision not null default 0,
  notes text not null default '',
  photo_paths text[] not null default '{}'::text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint activities_photo_paths_max check (cardinality(photo_paths) <= 3)
);

create index if not exists activities_date_idx on public.activities (date desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists activities_set_updated_at on public.activities;
create trigger activities_set_updated_at
  before update on public.activities
  for each row
  execute function public.set_updated_at();

alter table public.activities enable row level security;

-- ---------------------------------------------------------------------------
-- Roles
-- - Any authenticated user can SELECT (view / search logs)
-- - Only the admin email can INSERT / UPDATE / DELETE
-- Keep this email in sync with VITE_SITE_EMAIL (or VITE_ADMIN_EMAIL) in the app.
-- ---------------------------------------------------------------------------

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

-- ---------------------------------------------------------------------------
-- Activity photos (Storage). For existing projects, prefer activity-photos.sql.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'activity-photos',
  'activity-photos',
  false,
  5242880,
  array['image/jpeg', 'image/jpg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "activity_photos_select_authenticated" on storage.objects;
create policy "activity_photos_select_authenticated"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'activity-photos');

drop policy if exists "activity_photos_insert_admin" on storage.objects;
create policy "activity_photos_insert_admin"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'activity-photos'
    and public.is_activities_admin()
  );

drop policy if exists "activity_photos_update_admin" on storage.objects;
create policy "activity_photos_update_admin"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'activity-photos'
    and public.is_activities_admin()
  )
  with check (
    bucket_id = 'activity-photos'
    and public.is_activities_admin()
  );

drop policy if exists "activity_photos_delete_admin" on storage.objects;
create policy "activity_photos_delete_admin"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'activity-photos'
    and public.is_activities_admin()
  );
