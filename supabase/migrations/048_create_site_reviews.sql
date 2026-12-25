-- Create site_reviews table for visitor reviews of TopSAAS
-- Run in Supabase SQL Editor: https://supabase.com/dashboard/project/_/sql/new

create table if not exists public.site_reviews (
  id uuid default gen_random_uuid() primary key,
  user_name text not null check (char_length(user_name) between 1 and 60),
  user_role text,
  user_email text,
  rating integer not null check (rating between 1 and 5),
  content text not null check (char_length(content) between 1 and 2000),
  published boolean not null default true,
  created_at bigint not null
);

create index if not exists site_reviews_created_at_idx
  on public.site_reviews (created_at desc);

alter table public.site_reviews enable row level security;

-- Everyone can read published reviews
drop policy if exists "Site reviews are viewable by everyone" on public.site_reviews;
create policy "Site reviews are viewable by everyone"
  on public.site_reviews for select using (published = true);

-- Anyone can submit a review (public by design; name is user-supplied)
drop policy if exists "Anyone can add a site review" on public.site_reviews;
create policy "Anyone can add a site review"
  on public.site_reviews for insert
  with check (true);
