-- Limit unpaid users to at most 3 free product launches across different weeks.
-- Paid users (who have at least 1 verified/relaunch/sponsored product or submission)
-- can submit additional products, while each product still pays separately for Verified Launch.

create or replace function public.topsaas_is_paid_founder(
  p_user_id uuid,
  p_email text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    exists (
      select 1
      from public.submissions s
      where (
          (p_user_id is not null and s.submitted_by = p_user_id)
          or (coalesce(btrim(p_email), '') <> '' and lower(btrim(s.backer_email)) = lower(btrim(p_email)))
        )
        and (
          coalesce(s.verified, false) = true
          or coalesce(s.auto_relaunch_paid, false) = true
          or coalesce(s.pending_plan, 'free') in ('verified', 'relaunch')
        )
    )
    or exists (
      select 1
      from public.products p
      where (
          (p_user_id is not null and p.submitted_by = p_user_id)
          or (coalesce(btrim(p_email), '') <> '' and lower(btrim(p.sponsor_contact_email)) = lower(btrim(p_email)))
        )
        and (
          coalesce(p.verified, false) = true
          or coalesce(p.auto_relaunch_paid, false) = true
          or coalesce(p.is_sponsored, false) = true
        )
    );
$$;

create or replace function public.topsaas_founder_free_launch_count(
  p_user_id uuid,
  p_email text
)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  with free_items as (
    select regexp_replace(s.id, '^prod-', '') as item_key
    from public.submissions s
    where coalesce(s.status, 'under_review') <> 'rejected'
      and coalesce(s.verified, false) = false
      and coalesce(s.auto_relaunch_paid, false) = false
      and coalesce(s.pending_plan, 'free') = 'free'
      and (
        (p_user_id is not null and s.submitted_by = p_user_id)
        or (coalesce(btrim(p_email), '') <> '' and lower(btrim(s.backer_email)) = lower(btrim(p_email)))
      )
    union
    select regexp_replace(p.id, '^prod-', '') as item_key
    from public.products p
    where coalesce(p.is_sponsor_only, false) = false
      and coalesce(p.verified, false) = false
      and coalesce(p.auto_relaunch_paid, false) = false
      and (
        (p_user_id is not null and p.submitted_by = p_user_id)
        or (coalesce(btrim(p_email), '') <> '' and lower(btrim(p.sponsor_contact_email)) = lower(btrim(p_email)))
      )
  )
  select count(*)::integer from free_items;
$$;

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
  is_relaunch_submission boolean;
  target_domain text;
  existing_name text;
begin
  if auth.role() = 'service_role'
     or current_setting('topsaas.mcp_submit', true) = 'true' then
    return new;
  end if;

  if new.submitted_by is null or new.submitted_by is distinct from auth.uid() then
    raise exception 'You must be signed in to submit a product.' using errcode = '42501';
  end if;

  new.status := 'under_review';
  new.verified := false;

  is_relaunch_submission := coalesce(new.pending_plan, 'free') = 'relaunch'
    or coalesce(new.auto_relaunch_paid, false);

  -- Block duplicate product domains unless this is a relaunch
  if not is_relaunch_submission then
    target_domain := public.topsaas_normalize_domain(new.url);
    if target_domain <> '' then
      select p.name
      into existing_name
      from public.products p
      where coalesce(p.is_sponsor_only, false) = false
        and public.topsaas_normalize_domain(p.url) = target_domain
      limit 1;

      if existing_name is null then
        select s.name
        into existing_name
        from public.submissions s
        where coalesce(s.status, 'under_review') <> 'rejected'
          and public.topsaas_normalize_domain(s.url) = target_domain
        limit 1;
      end if;

      if existing_name is not null then
        raise exception 'This product (%) is already submitted or listed on TopSAAS. You cannot submit it again unless you relaunch.', existing_name
          using errcode = '23505';
      end if;
    end if;
  end if;

  if new.scheduled_launch_week is null or btrim(new.scheduled_launch_week::text) = '' then
    raise exception 'Please choose a launch week before submitting.' using errcode = '22023';
  end if;

  current_week := public.topsaas_launch_week_for_ms((extract(epoch from now()) * 1000)::bigint);
  target_week := nullif(btrim(new.scheduled_launch_week::text), '')::integer;

  if target_week is null or target_week < current_week then
    raise exception 'Launch week must be the current week or later.' using errcode = '22023';
  end if;

  new.scheduled_launch_week := target_week::text;
  new.scheduled_launch_date := public.topsaas_launch_week_start_ms(target_week)::text;

  is_priority := coalesce(new.pending_plan, 'free') in ('verified', 'relaunch')
    or coalesce(new.auto_relaunch_paid, false);

  if not is_priority then
    if not public.topsaas_is_paid_founder(new.submitted_by, new.backer_email)
       and public.topsaas_founder_free_launch_count(new.submitted_by, new.backer_email) >= 3 then
      raise exception 'Free accounts are limited to 3 free product launches across different weeks. Upgrade to Verified Launch to submit more products.'
        using errcode = '23514';
    end if;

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

notify pgrst, 'reload schema';
