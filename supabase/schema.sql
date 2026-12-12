-- Ghost Diving activities schema
-- Run this in Supabase Dashboard → SQL Editor → New query → Run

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
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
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

-- Only signed-in users (shared team account) can read/write.
-- Anon visitors with no session cannot access rows.

drop policy if exists "activities_select_authenticated" on public.activities;
create policy "activities_select_authenticated"
  on public.activities
  for select
  to authenticated
  using (true);

drop policy if exists "activities_insert_authenticated" on public.activities;
create policy "activities_insert_authenticated"
  on public.activities
  for insert
  to authenticated
  with check (true);

drop policy if exists "activities_update_authenticated" on public.activities;
create policy "activities_update_authenticated"
  on public.activities
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "activities_delete_authenticated" on public.activities;
create policy "activities_delete_authenticated"
  on public.activities
  for delete
  to authenticated
  using (true);
