-- Migration 041: Create sponsor_orders table to track all paid Whop checkouts
-- (One-Off Verified Launches, Featured Spots, Sidebar Sponsors, Weekly Relaunch)

create table if not exists public.sponsor_orders (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'whop',
  event_action text,
  whop_payment_id text,
  customer_email text,
  plan_type text,
  placement_category text,
  duration_days integer not null default 0,
  amount_cents integer,
  currency text default 'usd',
  product_id text,
  product_name text,
  product_url text,
  sponsor_id text,
  status text not null default 'active',
  payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Ensure columns exist even if an older draft of sponsor_orders was created manually
alter table public.sponsor_orders
  add column if not exists placement_category text,
  add column if not exists amount_cents integer,
  add column if not exists currency text default 'usd',
  add column if not exists product_name text,
  add column if not exists product_url text,
  add column if not exists sponsor_id text,
  add column if not exists status text not null default 'active',
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists sponsor_orders_whop_payment_id_key
  on public.sponsor_orders (whop_payment_id)
  where whop_payment_id is not null;

create index if not exists sponsor_orders_created_at_idx
  on public.sponsor_orders (created_at desc);

create index if not exists sponsor_orders_product_id_idx
  on public.sponsor_orders (product_id);

create index if not exists sponsor_orders_placement_idx
  on public.sponsor_orders (placement_category, status);

alter table public.sponsor_orders enable row level security;

drop policy if exists "Sponsor orders are viewable in admin" on public.sponsor_orders;
create policy "Sponsor orders are viewable in admin"
  on public.sponsor_orders for select
  to anon, authenticated
  using (true);

drop policy if exists "Anyone can insert sponsor orders" on public.sponsor_orders;
create policy "Anyone can insert sponsor orders"
  on public.sponsor_orders for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Anyone can update sponsor orders" on public.sponsor_orders;
create policy "Anyone can update sponsor orders"
  on public.sponsor_orders for update
  to anon, authenticated
  using (true);

drop policy if exists "Anyone can delete sponsor orders" on public.sponsor_orders;
create policy "Anyone can delete sponsor orders"
  on public.sponsor_orders for delete
  to anon, authenticated
  using (true);
