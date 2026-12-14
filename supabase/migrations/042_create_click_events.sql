-- ==============================================================================
-- Migration 042: One row per outbound click, so clicks can be charted over time
-- ==============================================================================
-- Run this in your Supabase SQL Editor: https://supabase.com/dashboard/project/_/sql/new
--
-- Before this, a product kept only a running `clicks` counter, so the admin
-- chart could not show clicks per day. Now every outbound click also writes a
-- dated row here.

create table if not exists public.click_events (
  id bigint generated always as identity primary key,
  product_id text not null,
  created_at timestamptz not null default now()
);

create index if not exists click_events_created_at_idx
  on public.click_events (created_at desc);

create index if not exists click_events_product_id_idx
  on public.click_events (product_id);

alter table public.click_events enable row level security;

-- The admin analytics reads these rows with the public (anon) key.
-- A row holds only a product id and a time, so there is no personal data.
drop policy if exists "Click events are viewable" on public.click_events;
create policy "Click events are viewable"
  on public.click_events for select
  to anon, authenticated
  using (true);

-- The click counter now also writes one dated row. Every caller of this
-- function (the /r redirect bridge and the app) records a click event.
-- `security definer` lets the function write past row level security.
create or replace function public.increment_product_clicks(p_product_id text)
returns int
language plpgsql
security definer
as $$
declare
  v_new_clicks int;
  v_product_id text;
begin
  update public.products
  set clicks = coalesce(clicks, 0) + 1,
      updated_at = extract(epoch from now()) * 1000
  where id = p_product_id
  returning clicks, id into v_new_clicks, v_product_id;

  if not found then
    if p_product_id like 'prod-%' then
      update public.products
      set clicks = coalesce(clicks, 0) + 1,
          updated_at = extract(epoch from now()) * 1000
      where id = substring(p_product_id from 6)
      returning clicks, id into v_new_clicks, v_product_id;
    else
      update public.products
      set clicks = coalesce(clicks, 0) + 1,
          updated_at = extract(epoch from now()) * 1000
      where id = 'prod-' || p_product_id
      returning clicks, id into v_new_clicks, v_product_id;
    end if;
  end if;

  if v_product_id is not null then
    insert into public.click_events (product_id) values (v_product_id);
  end if;

  return coalesce(v_new_clicks, 0);
end;
$$;

grant execute on function public.increment_product_clicks(text) to anon, authenticated, service_role;

-- Optional: keep the table small by deleting old rows now and then.
-- delete from public.click_events where created_at < now() - interval '180 days';
