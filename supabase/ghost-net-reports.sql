-- Ghost net spot reports (fun-dive sightings).
-- Run in Supabase SQL Editor after the base schema.
-- Any authenticated user (admin or visitor) can create, edit, and delete these.
-- Dive-log `activities` RLS stays admin-write only.

create extension if not exists "pgcrypto";

create table if not exists public.ghost_net_reports (
  id uuid primary key default gen_random_uuid(),
  lat double precision not null,
  lng double precision not null,
  date date not null,
  size text not null check (size in ('small', 'medium', 'large', 'huge')),
  notes text not null default '',
  photo_paths text[] not null default '{}'::text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ghost_net_photo_paths_max check (cardinality(photo_paths) <= 1)
);

create index if not exists ghost_net_reports_date_idx
  on public.ghost_net_reports (date desc);

drop trigger if exists ghost_net_reports_set_updated_at on public.ghost_net_reports;
create trigger ghost_net_reports_set_updated_at
  before update on public.ghost_net_reports
  for each row
  execute function public.set_updated_at();

alter table public.ghost_net_reports enable row level security;

drop policy if exists "ghost_net_select_authenticated" on public.ghost_net_reports;
create policy "ghost_net_select_authenticated"
  on public.ghost_net_reports
  for select
  to authenticated
  using (true);

drop policy if exists "ghost_net_insert_authenticated" on public.ghost_net_reports;
create policy "ghost_net_insert_authenticated"
  on public.ghost_net_reports
  for insert
  to authenticated
  with check (true);

drop policy if exists "ghost_net_update_authenticated" on public.ghost_net_reports;
create policy "ghost_net_update_authenticated"
  on public.ghost_net_reports
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "ghost_net_delete_authenticated" on public.ghost_net_reports;
create policy "ghost_net_delete_authenticated"
  on public.ghost_net_reports
  for delete
  to authenticated
  using (true);

-- Private photo bucket; any signed-in club member can upload/remove.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ghost-net-photos',
  'ghost-net-photos',
  false,
  5242880,
  array['image/jpeg', 'image/jpg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "ghost_net_photos_select_authenticated" on storage.objects;
create policy "ghost_net_photos_select_authenticated"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'ghost-net-photos');

drop policy if exists "ghost_net_photos_insert_authenticated" on storage.objects;
create policy "ghost_net_photos_insert_authenticated"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'ghost-net-photos');

drop policy if exists "ghost_net_photos_update_authenticated" on storage.objects;
create policy "ghost_net_photos_update_authenticated"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'ghost-net-photos')
  with check (bucket_id = 'ghost-net-photos');

drop policy if exists "ghost_net_photos_delete_authenticated" on storage.objects;
create policy "ghost_net_photos_delete_authenticated"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'ghost-net-photos');
