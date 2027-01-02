-- ==============================================================================
-- Migration 057: Live per-directory tracking for Directory Submission orders
-- ==============================================================================
-- Run this in your Supabase SQL Editor: https://supabase.com/dashboard/project/_/sql/new
--
-- Adds:
--   1. public.directory_submission_items storing live status, live_url,
--      proof_url, and note for each directory in an order.
--   2. Safe RLS policies matching directory_submission_orders.
--   3. Supabase Realtime publication so buyer dashboards update live.

create table if not exists public.directory_submission_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.directory_submission_orders(id) on delete cascade,
  directory_slug text not null,
  status text not null default 'queued'
    check (status in ('queued', 'submitted', 'in_review', 'live', 'declined')),
  live_url text,
  proof_url text,
  note text,
  updated_at timestamptz not null default now(),
  unique (order_id, directory_slug)
);

create index if not exists directory_submission_items_order_id_idx
  on public.directory_submission_items (order_id);

create index if not exists directory_submission_items_status_idx
  on public.directory_submission_items (status);

alter table public.directory_submission_items enable row level security;

drop policy if exists "Directory submission items are viewable" on public.directory_submission_items;
create policy "Directory submission items are viewable"
  on public.directory_submission_items for select
  to anon, authenticated
  using (true);

drop policy if exists "Directory submission items are insertable" on public.directory_submission_items;
create policy "Directory submission items are insertable"
  on public.directory_submission_items for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Directory submission items are updatable" on public.directory_submission_items;
create policy "Directory submission items are updatable"
  on public.directory_submission_items for update
  to anon, authenticated
  using (true);

do $$
begin
  alter publication supabase_realtime add table public.directory_submission_items;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

notify pgrst, 'reload schema';
