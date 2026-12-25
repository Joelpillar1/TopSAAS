-- Migration 043: Directory submission orders
-- Stores each request from /directory-submission before payment is sent.

create table if not exists public.directory_submission_orders (
  id uuid primary key default gen_random_uuid(),
  product_url text not null,
  email text not null,
  directory_slugs text[] not null default '{}',
  directory_count integer not null default 0,
  unit_price_cents integer not null default 99,
  total_cents integer not null default 0,
  status text not null default 'pending_payment',
  created_at timestamptz not null default now()
);

create index if not exists directory_submission_orders_created_at_idx
  on public.directory_submission_orders (created_at desc);

alter table public.directory_submission_orders enable row level security;

drop policy if exists "Anyone can insert directory submission orders" on public.directory_submission_orders;
create policy "Anyone can insert directory submission orders"
  on public.directory_submission_orders for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Directory submission orders are viewable in admin" on public.directory_submission_orders;
create policy "Directory submission orders are viewable in admin"
  on public.directory_submission_orders for select
  to anon, authenticated
  using (true);

drop policy if exists "Directory submission orders are updatable in admin" on public.directory_submission_orders;
create policy "Directory submission orders are updatable in admin"
  on public.directory_submission_orders for update
  to anon, authenticated
  using (true);
