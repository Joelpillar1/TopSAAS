-- Prevent duplicate product submissions (same domain) unless it is a relaunch.
-- Enforced in both public.topsaas_normalize_domain() and public.enforce_submission_launch_rules().

create or replace function public.topsaas_normalize_domain(raw_url text)
returns text
language plpgsql
immutable
as $$
declare
  cleaned text;
begin
  cleaned := lower(btrim(coalesce(raw_url, '')));
  if cleaned = '' then
    return '';
  end if;
  cleaned := regexp_replace(cleaned, '^https?://', '');
  cleaned := regexp_replace(cleaned, '^www\.', '');
  cleaned := split_part(cleaned, '/', 1);
  cleaned := split_part(cleaned, '?', 1);
  cleaned := split_part(cleaned, '#', 1);
  cleaned := split_part(cleaned, ':', 1);
  return cleaned;
end;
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
