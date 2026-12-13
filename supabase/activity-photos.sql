-- Activity photos: column + Storage bucket policies.
-- Run in Supabase SQL Editor after the base schema.
-- Admin email must match VITE_SITE_EMAIL / is_activities_admin().

alter table public.activities
  add column if not exists photo_paths text[] not null default '{}'::text[];

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'activities_photo_paths_max'
  ) then
    alter table public.activities
      add constraint activities_photo_paths_max
      check (cardinality(photo_paths) <= 3);
  end if;
end $$;

-- Private bucket; app uses signed URLs for viewing.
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
