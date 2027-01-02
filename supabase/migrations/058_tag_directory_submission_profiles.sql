-- ==============================================================================
-- Migration 058: Separate & tag users coming from Directory Submission pages
-- ==============================================================================
-- Run this in your Supabase SQL Editor: https://supabase.com/dashboard/project/_/sql/new
--
-- Adds:
--   1. public.profiles.account_source (text) and public.profiles.tags (text[])
--      so directory submission customers are tagged 'directory_submission'
--      and never mixed up with general TopSAAS users.
--   2. public.directory_submission_orders.user_id (nullable uuid) to link
--      orders directly to the signed-in Google account as well as email.
--   3. public.tag_directory_submission_user() RPC (idempotent, never wipes
--      existing tags or overwrites an existing account_source).

alter table public.profiles
  add column if not exists account_source text,
  add column if not exists tags text[] not null default '{}';

create index if not exists profiles_account_source_idx
  on public.profiles (account_source);

create index if not exists profiles_tags_gin_idx
  on public.profiles using gin (tags);

alter table public.directory_submission_orders
  add column if not exists user_id uuid references auth.users(id) on delete set null;

create index if not exists directory_submission_orders_user_id_idx
  on public.directory_submission_orders (user_id);

-- Backfill tags for any existing profile whose email already placed a directory submission order.
update public.profiles pr
set
  tags = case
    when 'directory_submission' = any(coalesce(pr.tags, '{}')) then pr.tags
    else array_append(coalesce(pr.tags, '{}'), 'directory_submission')
  end,
  account_source = coalesce(pr.account_source, 'directory_submission'),
  updated_at = now()
where exists (
  select 1
  from public.directory_submission_orders o
  where lower(btrim(o.email)) = lower(btrim(coalesce(pr.email, '')))
);

-- Link existing orders to matching auth/profile accounts by email.
update public.directory_submission_orders o
set user_id = pr.id
from public.profiles pr
where o.user_id is null
  and lower(btrim(o.email)) = lower(btrim(coalesce(pr.email, '')));

create or replace function public.tag_directory_submission_user()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return;
  end if;

  update public.profiles
  set
    tags = case
      when 'directory_submission' = any(coalesce(tags, '{}')) then tags
      else array_append(coalesce(tags, '{}'), 'directory_submission')
    end,
    account_source = coalesce(account_source, 'directory_submission'),
    updated_at = now()
  where id = v_uid;
end;
$$;

grant execute on function public.tag_directory_submission_user() to authenticated;

notify pgrst, 'reload schema';
