-- Replace enforce_submission_launch_rules() with explicit text/bigint casts
-- so free-tier inserts (pending_plan = 'free') never hit SQLSTATE 42804
-- ("COALESCE types text and bigint cannot be matched").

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
  if auth.role() = 'service_role'
     or current_setting('topsaas.mcp_submit', true) = 'true' then
    return new;
  end if;

  if new.submitted_by is null or new.submitted_by is distinct from auth.uid() then
    raise exception 'You must be signed in to submit a product.' using errcode = '42501';
  end if;

  new.status := 'under_review';
  new.verified := false;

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
