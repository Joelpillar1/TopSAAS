-- ==============================================================================
-- Migration 056: Listing page visit tracking + atomic sponsor ad click RPC
-- ==============================================================================
-- Run this in your Supabase SQL Editor: https://supabase.com/dashboard/project/_/sql/new
--
-- Adds:
--   1. products.views running counter + public.product_views dated event table
--   2. increment_product_views(p_product_id text) RPC
--   3. increment_sponsor_clicks(p_sponsor_id text) RPC (atomic ad click counter)

alter table public.products
  add column if not exists views integer not null default 0;

create table if not exists public.product_views (
  id bigint generated always as identity primary key,
  product_id text not null,
  created_at timestamptz not null default now()
);

create index if not exists product_views_created_at_idx
  on public.product_views (created_at desc);

create index if not exists product_views_product_id_idx
  on public.product_views (product_id);

alter table public.product_views enable row level security;

drop policy if exists "Product views are viewable" on public.product_views;
create policy "Product views are viewable"
  on public.product_views for select
  to anon, authenticated
  using (true);

create or replace function public.increment_product_views(p_product_id text)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_views int;
  v_product_id text;
begin
  update public.products
  set views = coalesce(views, 0) + 1
  where id = p_product_id
  returning views, id into v_new_views, v_product_id;

  if not found then
    if p_product_id like 'prod-%' then
      update public.products
      set views = coalesce(views, 0) + 1
      where id = substring(p_product_id from 6)
      returning views, id into v_new_views, v_product_id;
    else
      update public.products
      set views = coalesce(views, 0) + 1
      where id = 'prod-' || p_product_id
      returning views, id into v_new_views, v_product_id;
    end if;
  end if;

  if v_product_id is not null then
    insert into public.product_views (product_id) values (v_product_id);
  end if;

  return coalesce(v_new_views, 0);
end;
$$;

grant execute on function public.increment_product_views(text) to anon, authenticated, service_role;

-- Atomic sponsor ad click counter so concurrent clicks never overwrite each other.
create or replace function public.increment_sponsor_clicks(p_sponsor_id text)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_clicks int;
begin
  update public.sponsors
  set clicks = coalesce(clicks, 0) + 1,
      updated_at = extract(epoch from now()) * 1000
  where id = p_sponsor_id
  returning clicks into v_new_clicks;

  return coalesce(v_new_clicks, 0);
end;
$$;

grant execute on function public.increment_sponsor_clicks(text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
