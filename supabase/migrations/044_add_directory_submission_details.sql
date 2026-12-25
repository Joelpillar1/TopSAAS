-- Migration 044: Collect submission details on directory submission orders
-- Adds the product details the buyer enters on the checkout page.

alter table public.directory_submission_orders
  add column if not exists product_name text,
  add column if not exists contact_name text,
  add column if not exists tagline text,
  add column if not exists description text;
