-- Migration 043: Add paid relaunch columns to products
-- The submissions table already has these columns, but products only had auto_relaunch,
-- so relaunch writes targeting products failed as a whole.

alter table public.products
  add column if not exists auto_relaunch_paid boolean default false,
  add column if not exists auto_relaunch_paid_at bigint;

notify pgrst, 'reload schema';
