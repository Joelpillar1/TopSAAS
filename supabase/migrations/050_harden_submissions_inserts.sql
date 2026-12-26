-- Harden submission creation:
-- 1) Only signed-in users can insert, and only as themselves with a pending status.
-- 2) A valid launch week is required; the server fills the week start date.
-- 3) The weekly cap and 1 free launch per founder per week are enforced in Postgres,
--    so they cannot be bypassed by calling the Supabase REST API directly.
--
-- Run in Supabase SQL Editor: https://supabase.com/dashboard/project/_/sql/new

alter table public.submissions
  add column if not exists pending_plan text not null default 'free';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'submissions_pending_plan_check'
      and conrelid = 'public.submissions'::regclass
  ) then
    alter table public.submissions
      add constraint submissions_pending_plan_check
      check (pending_plan in ('free', 'verified', 'relaunch'));
  end if;
end
$$;

-- Launch weeks start Monday Nov 2, 2026 00:00 UTC (matches src/utils/weeks.ts).
create or replace function public.topsaas_launch_week_for_ms(ms bigint)
returns integer
language sql
stable
as $$
  select greatest(
    1,
    floor(
      extract(epoch from (to_timestamp((ms / 1000.0)::double precision) - timestamptz '2026-11-02 00:00:00+00')) / 604800
    )::integer + 1
  );
$$;

create or replace function public.topsaas_launch_week_start_ms(week_number integer)
returns bigint
language sql
stable
as $$
  select floor(
    extract(epoch from (
      timestamptz '2026-11-02 00:00:00+00' + ((greatest(1, week_number) - 1) * interval '7 days')
    )) * 1000
  )::bigint;
$$;

-- Count active launches placed in a week (products + submissions not yet in products),
-- matching src/utils/db.ts fetchLiveWeeklyLaunchCounts.
create or replace function public.topsaas_weekly_launch_count(p_week integer)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from (
    select p.id::text as item_id
    from public.products p
    where coalesce(p.is_sponsor_only, false) = false
      and lower(coalesce(p.id, '')) not like 'prod_sp_%'
      and not exists (
        select 1 from public.submissions sr
        where sr.status = 'rejected'
          and (sr.id = p.id or 'prod-' || sr.id = p.id)
      )
      and coalesce(
        nullif(p.scheduled_launch_week::text, '')::integer,
        public.topsaas_launch_week_for_ms(p.created_at)
      ) = p_week
    union
    select 'sub:' || s.id as item_id
    from public.submissions s
    where s.status in ('approved', 'under_review')
      and coalesce(
        nullif(s.scheduled_launch_week::text, '')::integer,
        public.topsaas_launch_week_for_ms(coalesce(s.scheduled_launch_date, s.submitted_at))
      ) = p_week
      and not exists (
        select 1 from public.products p2
        where p2.id = case when s.id like 'prod-%' then s.id else 'prod-' || s.id end
      )
  ) items;
$$;

-- True when this founder already has a free (unverified, non-relaunch) launch in the week.
create or replace function public.topsaas_founder_has_free_launch(
  p_user uuid,
  p_email text,
  p_week integer
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.submissions s
    where s.status <> 'rejected'
      and coalesce(s.verified, false) = false
      and coalesce(s.auto_relaunch_paid, false) = false
      and coalesce(s.pending_plan, 'free') = 'free'
      and (
        (p_user is not null and s.submitted_by = p_user)
        or (p_email is not null and length(btrim(p_email)) > 0 and lower(s.backer_email) = lower(p_email))
      )
      and coalesce(
        nullif(s.scheduled_launch_week::text, '')::integer,
        public.topsaas_launch_week_for_ms(coalesce(s.scheduled_launch_date, s.submitted_at))
      ) = p_week
  ) or exists (
    select 1 from public.products p
    where coalesce(p.is_sponsor_only, false) = false
      and lower(coalesce(p.id, '')) not like 'prod_sp_%'
      and coalesce(p.verified, false) = false
      and coalesce(p.auto_relaunch_paid, false) = false
      and not exists (
        select 1 from public.submissions sr
        where sr.status = 'rejected'
          and (sr.id = p.id or 'prod-' || sr.id = p.id)
      )
      and (
        (p_user is not null and p.submitted_by = p_user)
        or (p_email is not null and length(btrim(p_email)) > 0 and lower(p.sponsor_contact_email) = lower(p_email))
      )
      and coalesce(
        nullif(p.scheduled_launch_week::text, '')::integer,
        public.topsaas_launch_week_for_ms(p.created_at)
      ) = p_week
  );
$$;

drop policy if exists "Anyone can submit" on public.submissions;
drop policy if exists "Authenticated users can submit" on public.submissions;
drop policy if exists "Anonymous can submit" on public.submissions;
drop policy if exists "Signed-in users submit pending listings" on public.submissions;

create policy "Signed-in users submit pending listings"
  on public.submissions for insert
  to authenticated
  with check (
    submitted_by = auth.uid()
    and status = 'under_review'
    and coalesce(verified, false) = false
    and (
      backer_email is null
      or lower(backer_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  );

create or replace function public.enforce_submission_launch_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  current_week integer;
  target_week integer;
  weekly_cap integer;
  active_count integer;
  is_priority boolean;
begin
  -- MCP submissions go through mcp_submit_listing, which enforces the same
  -- launch-week / weekly-cap / founder rules itself and marks the transaction.
  if auth.role() = 'service_role'
     or current_setting('topsaas.mcp_submit', true) = 'true' then
    return new;
  end if;

  if new.submitted_by is null or new.submitted_by is distinct from auth.uid() then
    raise exception 'You must be signed in to submit a product.' using errcode = '42501';
  end if;

  new.status := 'under_review';
  new.verified := false;

  if new.scheduled_launch_week is null then
    raise exception 'Please choose a launch week before submitting.' using errcode = '22023';
  end if;

  current_week := public.topsaas_launch_week_for_ms((extract(epoch from now()) * 1000)::bigint);
  target_week := new.scheduled_launch_week::integer;

  if target_week < current_week then
    raise exception 'Launch week must be the current week or later.' using errcode = '22023';
  end if;

  new.scheduled_launch_week := target_week;
  new.scheduled_launch_date := public.topsaas_launch_week_start_ms(target_week);

  is_priority := coalesce(new.pending_plan, 'free') in ('verified', 'relaunch')
    or coalesce(new.auto_relaunch_paid, false);

  if not is_priority then
    weekly_cap := case when target_week < 6 then 15 else 20 end;

    active_count := public.topsaas_weekly_launch_count(target_week);

    if active_count >= weekly_cap then
      raise exception 'That launch week is full (%/% launches). Please pick another week.', active_count, weekly_cap
        using errcode = '23514';
    end if;

    if public.topsaas_founder_has_free_launch(new.submitted_by, new.backer_email, target_week) then
      raise exception 'Free launches are limited to 1 product per founder per week. Pick another week or upgrade to Verified Launch.'
        using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists submissions_enforce_launch_rules on public.submissions;
create trigger submissions_enforce_launch_rules
  before insert on public.submissions
  for each row
  execute function public.enforce_submission_launch_rules();
