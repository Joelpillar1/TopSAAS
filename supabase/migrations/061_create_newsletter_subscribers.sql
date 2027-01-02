-- Migration 061: Create newsletter_subscribers table for TopSAAS Monday SaaS Digest
-- Stores opt-in email subscribers and tracks one-click unsubscribes cleanly.
-- Strictly locked down with RLS so only service_role (Cloudflare Worker / Edge Functions)
-- can read or modify subscriber email addresses.

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  source text not null default 'homepage',
  status text not null default 'active' check (status in ('active', 'unsubscribed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unsubscribed_at timestamptz
);

create index if not exists idx_newsletter_subscribers_status_created
  on public.newsletter_subscribers (status, created_at desc);

alter table public.newsletter_subscribers enable row level security;

-- Only admins can view subscriber rows from the dashboard; public/anon has zero access
drop policy if exists "Admins can read newsletter_subscribers" on public.newsletter_subscribers;
create policy "Admins can read newsletter_subscribers"
  on public.newsletter_subscribers for select
  using (
    auth.role() = 'authenticated' and
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );
