-- ==============================================================================
-- Migration 059: Lock down RLS on Directory Submission orders & tracking items
-- ==============================================================================
-- Run this in your Supabase SQL Editor: https://supabase.com/dashboard/project/_/sql/new
--
-- Enforces real database-level privacy:
--   1. directory_submission_orders:
--        - SELECT: ONLY admin OR the buyer matching user_id / verified email
--        - INSERT: allowed for checkout (pending_payment only)
--        - UPDATE / DELETE: admin only
--   2. directory_submission_items:
--        - SELECT: ONLY admin OR owner of the parent order
--        - INSERT / UPDATE / DELETE: admin only
--   3. Narrow SECURITY DEFINER RPCs keep checkout & Whop return page working
--      for signed-out buyers without exposing SELECT on anyone else's orders.

-- Ensure admin helper exists (matches migration 055).
create or replace function public.topsaas_is_admin_user(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_user_id is not null and exists (
    select 1
    from public.profiles pr
    where pr.id = p_user_id
      and (
        pr.role in ('admin', 'moderator')
        or lower(btrim(coalesce(pr.email, ''))) = 'joelpillar88@gmail.com'
      )
  );
$$;

-- Helper: returns true when the signed-in user owns the given order.
create or replace function public.topsaas_owns_directory_order(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.directory_submission_orders o
    where o.id = p_order_id
      and (
        o.user_id = auth.uid()
        or lower(btrim(coalesce(o.email, ''))) = lower(btrim(coalesce(auth.jwt() ->> 'email', '')))
      )
  );
$$;

-- ── 1. Lock down public.directory_submission_orders ──────────────────────────
alter table public.directory_submission_orders enable row level security;

drop policy if exists "Anyone can insert directory submission orders" on public.directory_submission_orders;
drop policy if exists "Directory submission orders are viewable in admin" on public.directory_submission_orders;
drop policy if exists "Directory submission orders are updatable in admin" on public.directory_submission_orders;
drop policy if exists "dir_orders_insert_pending" on public.directory_submission_orders;
drop policy if exists "dir_orders_select_owner_or_admin" on public.directory_submission_orders;
drop policy if exists "dir_orders_update_admin_only" on public.directory_submission_orders;
drop policy if exists "dir_orders_delete_admin_only" on public.directory_submission_orders;

-- Anyone may start a checkout order, strictly in pending_payment status.
create policy "dir_orders_insert_pending"
  on public.directory_submission_orders for insert
  to anon, authenticated
  with check (status = 'pending_payment');

-- Only the signed-in owner (by user_id or verified JWT email) or an admin can read orders.
create policy "dir_orders_select_owner_or_admin"
  on public.directory_submission_orders for select
  to authenticated
  using (
    public.topsaas_is_admin_user(auth.uid())
    or user_id = auth.uid()
    or lower(btrim(coalesce(email, ''))) = lower(btrim(coalesce(auth.jwt() ->> 'email', '')))
  );

-- Only admins can modify or delete orders directly.
create policy "dir_orders_update_admin_only"
  on public.directory_submission_orders for update
  to authenticated
  using (public.topsaas_is_admin_user(auth.uid()))
  with check (public.topsaas_is_admin_user(auth.uid()));

create policy "dir_orders_delete_admin_only"
  on public.directory_submission_orders for delete
  to authenticated
  using (public.topsaas_is_admin_user(auth.uid()));

-- ── 2. Lock down public.directory_submission_items ───────────────────────────
alter table public.directory_submission_items enable row level security;

drop policy if exists "Directory submission items are viewable" on public.directory_submission_items;
drop policy if exists "Directory submission items are insertable" on public.directory_submission_items;
drop policy if exists "Directory submission items are updatable" on public.directory_submission_items;
drop policy if exists "dir_items_select_owner_or_admin" on public.directory_submission_items;
drop policy if exists "dir_items_insert_admin_only" on public.directory_submission_items;
drop policy if exists "dir_items_update_admin_only" on public.directory_submission_items;
drop policy if exists "dir_items_delete_admin_only" on public.directory_submission_items;

create policy "dir_items_select_owner_or_admin"
  on public.directory_submission_items for select
  to authenticated
  using (
    public.topsaas_is_admin_user(auth.uid())
    or public.topsaas_owns_directory_order(order_id)
  );

create policy "dir_items_insert_admin_only"
  on public.directory_submission_items for insert
  to authenticated
  with check (public.topsaas_is_admin_user(auth.uid()));

create policy "dir_items_update_admin_only"
  on public.directory_submission_items for update
  to authenticated
  using (public.topsaas_is_admin_user(auth.uid()))
  with check (public.topsaas_is_admin_user(auth.uid()));

create policy "dir_items_delete_admin_only"
  on public.directory_submission_items for delete
  to authenticated
  using (public.topsaas_is_admin_user(auth.uid()));

-- ── 3. Safe narrow RPCs for checkout & Whop return page ──────────────────────

-- Creates a pending order and returns ONLY its generated UUID (safe for anon checkout).
create or replace function public.create_directory_submission_order(
  p_product_url text,
  p_product_name text,
  p_contact_name text,
  p_email text,
  p_tagline text,
  p_description text,
  p_website_permission boolean,
  p_directory_slugs text[],
  p_unit_price_cents integer,
  p_total_cents integer
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if p_product_url is null or btrim(p_product_url) = '' then
    raise exception 'product_url is required' using errcode = '22023';
  end if;
  if p_email is null or position('@' in p_email) = 0 then
    raise exception 'valid email is required' using errcode = '22023';
  end if;

  insert into public.directory_submission_orders (
    product_url,
    product_name,
    contact_name,
    email,
    tagline,
    description,
    website_permission,
    directory_slugs,
    directory_count,
    unit_price_cents,
    total_cents,
    status,
    user_id
  )
  values (
    btrim(p_product_url),
    nullif(btrim(coalesce(p_product_name, '')), ''),
    nullif(btrim(coalesce(p_contact_name, '')), ''),
    lower(btrim(p_email)),
    nullif(btrim(coalesce(p_tagline, '')), ''),
    nullif(btrim(coalesce(p_description, '')), ''),
    coalesce(p_website_permission, false),
    coalesce(p_directory_slugs, '{}'),
    coalesce(array_length(p_directory_slugs, 1), 0),
    greatest(0, coalesce(p_unit_price_cents, 0)),
    greatest(0, coalesce(p_total_cents, 0)),
    'pending_payment',
    auth.uid()
  )
  returning id into v_id;

  return v_id;
end;
$$;

grant execute on function public.create_directory_submission_order(
  text, text, text, text, text, text, boolean, text[], integer, integer
) to anon, authenticated;

-- Marks a pending order paid when returning from Whop and returns a minimal receipt.
-- Requires knowledge of the exact random UUID order id.
create or replace function public.confirm_directory_submission_order_paid(p_order_id uuid)
returns table (
  id uuid,
  product_url text,
  product_name text,
  email text,
  directory_count integer,
  total_cents integer,
  status text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.directory_submission_orders o
  set status = 'paid'
  where o.id = p_order_id
    and o.status = 'pending_payment';

  return query
    select
      o.id,
      o.product_url,
      o.product_name,
      o.email,
      o.directory_count,
      o.total_cents,
      o.status
    from public.directory_submission_orders o
    where o.id = p_order_id;
end;
$$;

grant execute on function public.confirm_directory_submission_order_paid(uuid)
  to anon, authenticated;

notify pgrst, 'reload schema';
