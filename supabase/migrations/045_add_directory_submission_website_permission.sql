-- Migration 045: Website permission checkbox on directory submission orders
-- Records whether the founder gave TopSAAS permission to explore their website.

alter table public.directory_submission_orders
  add column if not exists website_permission boolean not null default false;
