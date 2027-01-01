-- Allow admin (joelpillar88@gmail.com / role in ('admin', 'moderator')) to submit
-- any number of products without hitting:
--   - the 3 free product launches limit
--   - the 20/week global launch cap
--   - the 1 free launch per founder per week limit
--   - the MCP 5/hour submission rate limit
--
-- Duplicate-domain protection and valid launch-week normalization still apply.
-- Run in Supabase SQL Editor: https://supabase.com/dashboard/project/_/sql/new

-- Ensure joelpillar88@gmail.com has the admin role in profiles.
update public.profiles
set role = 'admin', updated_at = now()
where lower(btrim(email)) = 'joelpillar88@gmail.com'
  and coalesce(role, '') <> 'admin';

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
  is_admin_submitter boolean;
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

  is_admin_submitter := public.topsaas_is_admin_user(auth.uid());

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

  -- Admins and paid/relaunch submissions bypass free-launch caps & weekly caps.
  if not is_admin_submitter and not is_priority then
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

-- Also bypass rate limit & weekly/founder caps for admins submitting via MCP.
create or replace function public.mcp_submit_listing(
  p_token_hash text,
  p_id text,
  p_name text,
  p_tagline text,
  p_url text,
  p_category text,
  p_description text,
  p_pricing_model text,
  p_target_audience text,
  p_creator_name text,
  p_logo_url text,
  p_scheduled_launch_week integer default null
)
returns table (
  id text,
  status text,
  submitted_at bigint,
  scheduled_launch_week integer,
  scheduled_launch_date bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_email text;
  v_is_admin boolean;
  v_now bigint := (extract(epoch from now()) * 1000)::bigint;
  v_recent integer;
  v_current_week integer;
  v_target_week integer;
  v_weekly_cap integer;
  v_active_count integer;
  v_week_start bigint;
  v_tries integer := 0;
begin
  select t.user_id, t.email into v_user, v_email
  from public.mcp_oauth_tokens t
  where t.token_hash = p_token_hash
    and t.revoked_at is null
    and t.access_expires_at > now();
  if v_user is null then
    raise exception 'invalid_token';
  end if;

  v_is_admin := public.topsaas_is_admin_user(v_user)
    or lower(btrim(coalesce(v_email, ''))) = 'joelpillar88@gmail.com';

  if p_name is null or length(btrim(p_name)) < 2 or length(btrim(p_name)) > 60 then
    raise exception 'invalid_name';
  end if;
  if p_tagline is null or length(btrim(p_tagline)) < 3 or length(btrim(p_tagline)) > 80 then
    raise exception 'invalid_tagline';
  end if;
  if p_url is null or length(btrim(p_url)) < 8 then
    raise exception 'invalid_url';
  end if;
  if p_category is null or length(btrim(p_category)) = 0 then
    raise exception 'invalid_category';
  end if;
  if p_description is not null and length(p_description) > 2000 then
    raise exception 'description_too_long';
  end if;

  if exists (
    select 1 from public.submissions s
    where lower(s.url) = lower(btrim(p_url))
      and s.status in ('under_review', 'approved')
  ) then
    raise exception 'duplicate_listing';
  end if;

  if not v_is_admin then
    select count(*) into v_recent
    from public.submissions s
    where lower(s.backer_email) = lower(v_email)
      and s.submitted_at > v_now - 3600000;
    if v_recent >= 5 then
      raise exception 'rate_limited';
    end if;
  end if;

  v_current_week := public.topsaas_launch_week_for_ms(v_now);
  v_weekly_cap := 15;

  if p_scheduled_launch_week is not null then
    v_target_week := p_scheduled_launch_week;

    if v_target_week < v_current_week then
      raise exception 'launch_week_in_past';
    end if;

    if not v_is_admin then
      v_weekly_cap := case when v_target_week < 6 then 15 else 20 end;
      v_active_count := public.topsaas_weekly_launch_count(v_target_week);

      if v_active_count >= v_weekly_cap then
        raise exception 'launch_week_full';
      end if;

      if public.topsaas_founder_has_free_launch(v_user, v_email, v_target_week) then
        raise exception 'founder_limit';
      end if;
    end if;
  elsif v_is_admin then
    v_target_week := v_current_week;
  else
    v_target_week := null;
    while v_tries < 104 and v_target_week is null loop
      v_weekly_cap := case when v_current_week < 6 then 15 else 20 end;
      v_active_count := public.topsaas_weekly_launch_count(v_current_week);

      if v_active_count < v_weekly_cap
         and not public.topsaas_founder_has_free_launch(v_user, v_email, v_current_week) then
        v_target_week := v_current_week;
      else
        v_current_week := v_current_week + 1;
        v_tries := v_tries + 1;
      end if;
    end loop;

    if v_target_week is null then
      raise exception 'no_open_launch_week';
    end if;
  end if;

  v_week_start := public.topsaas_launch_week_start_ms(v_target_week);

  perform set_config('topsaas.mcp_submit', 'true', true);

  insert into public.submissions (
    id, name, tagline, url, logo_url, category, backer_name, backer_email,
    status, submitted_at, submitted_by, description, pricing_model,
    target_audience, creator_name, pending_plan, scheduled_launch_week,
    scheduled_launch_date
  )
  values (
    p_id,
    btrim(p_name),
    btrim(p_tagline),
    btrim(p_url),
    nullif(btrim(coalesce(p_logo_url, '')), ''),
    btrim(p_category),
    coalesce(nullif(btrim(coalesce(p_creator_name, '')), ''), split_part(v_email, '@', 1)),
    v_email,
    'under_review',
    v_now,
    v_user,
    nullif(btrim(coalesce(p_description, '')), ''),
    nullif(btrim(coalesce(p_pricing_model, '')), ''),
    nullif(btrim(coalesce(p_target_audience, '')), ''),
    nullif(btrim(coalesce(p_creator_name, '')), ''),
    'free',
    v_target_week,
    v_week_start
  );

  return query
    select p_id, 'under_review'::text, v_now, v_target_week, v_week_start;
end;
$$;

revoke all on function public.mcp_submit_listing(
  text, text, text, text, text, text, text, text, text, text, text, integer
) from public;
grant execute on function public.mcp_submit_listing(
  text, text, text, text, text, text, text, text, text, text, text, integer
) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
