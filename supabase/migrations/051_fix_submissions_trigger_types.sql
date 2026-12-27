-- Fix type mismatch in 050_harden_submissions_inserts.sql:
-- `submissions.scheduled_launch_date` is TEXT while `submitted_at` is BIGINT,
-- so `coalesce(s.scheduled_launch_date, s.submitted_at)` threw:
-- "COALESCE types text and bigint cannot be matched" on every non-priority insert.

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
        public.topsaas_launch_week_for_ms(nullif(p.created_at::text, '')::bigint)
      ) = p_week
    union
    select 'sub:' || s.id as item_id
    from public.submissions s
    where s.status in ('approved', 'under_review')
      and coalesce(
        nullif(s.scheduled_launch_week::text, '')::integer,
        public.topsaas_launch_week_for_ms(
          coalesce(nullif(s.scheduled_launch_date::text, '')::bigint, s.submitted_at)
        )
      ) = p_week
      and not exists (
        select 1 from public.products p2
        where p2.id = case when s.id like 'prod-%' then s.id else 'prod-' || s.id end
      )
  ) items;
$$;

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
        public.topsaas_launch_week_for_ms(
          coalesce(nullif(s.scheduled_launch_date::text, '')::bigint, s.submitted_at)
        )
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
        public.topsaas_launch_week_for_ms(nullif(p.created_at::text, '')::bigint)
      ) = p_week
  );
$$;

notify pgrst, 'reload schema';
