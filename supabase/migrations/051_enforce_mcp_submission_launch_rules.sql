-- Enforce launch-week / weekly-cap / 1-free-launch-per-founder rules for MCP
-- submissions, matching migration 050's browser-submission trigger.
-- Run migration 050 first (it defines the shared helper functions).
--
-- Run in Supabase SQL Editor: https://supabase.com/dashboard/project/_/sql/new

drop function if exists public.mcp_submit_listing(
  text, text, text, text, text, text, text, text, text, text, text
);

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

  select count(*) into v_recent
  from public.submissions s
  where lower(s.backer_email) = lower(v_email)
    and s.submitted_at > v_now - 3600000;
  if v_recent >= 5 then
    raise exception 'rate_limited';
  end if;

  v_current_week := public.topsaas_launch_week_for_ms(v_now);
  v_weekly_cap := 15; -- cap for weeks < 6; updated below for later weeks

  if p_scheduled_launch_week is not null then
    v_target_week := p_scheduled_launch_week;

    if v_target_week < v_current_week then
      raise exception 'launch_week_in_past';
    end if;

    v_weekly_cap := case when v_target_week < 6 then 15 else 20 end;
    v_active_count := public.topsaas_weekly_launch_count(v_target_week);

    if v_active_count >= v_weekly_cap then
      raise exception 'launch_week_full';
    end if;

    if public.topsaas_founder_has_free_launch(v_user, v_email, v_target_week) then
      raise exception 'founder_limit';
    end if;
  else
    -- Auto-assign the earliest current/future week with room and no free launch
    -- from this founder/email. Search up to two years ahead.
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

-- Include the scheduled launch week in list_my_listings output.
drop function if exists public.mcp_my_submissions(text);

create or replace function public.mcp_my_submissions(p_token_hash text)
returns table (
  id text,
  name text,
  url text,
  tagline text,
  category text,
  status text,
  submitted_at bigint,
  reviewed_at bigint,
  rejection_reason text,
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
begin
  select t.user_id, t.email into v_user, v_email
  from public.mcp_oauth_tokens t
  where t.token_hash = p_token_hash
    and t.revoked_at is null
    and t.access_expires_at > now();
  if v_user is null then
    raise exception 'invalid_token';
  end if;

  return query
  select s.id, s.name, s.url, s.tagline, s.category, s.status,
         s.submitted_at, s.reviewed_at, s.rejection_reason,
         nullif(s.scheduled_launch_week::text, '')::integer,
         s.scheduled_launch_date
  from public.submissions s
  where s.submitted_by = v_user
     or (s.backer_email is not null and lower(s.backer_email) = lower(v_email))
  order by s.submitted_at desc
  limit 25;
end;
$$;

revoke all on function public.mcp_submit_listing(
  text, text, text, text, text, text, text, text, text, text, text, integer
) from public;
revoke all on function public.mcp_my_submissions(text) from public;

grant execute on function public.mcp_submit_listing(
  text, text, text, text, text, text, text, text, text, text, text, integer
) to anon, authenticated, service_role;
grant execute on function public.mcp_my_submissions(text) to anon, authenticated, service_role;
