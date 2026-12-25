-- Let admins read every site review (including hidden ones), hide/publish them, and delete them.
-- Run in Supabase SQL Editor: https://supabase.com/dashboard/project/_/sql/new

drop policy if exists "Admins can manage site reviews" on public.site_reviews;
create policy "Admins can manage site reviews"
  on public.site_reviews for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
