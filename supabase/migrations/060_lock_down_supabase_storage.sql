-- ==============================================================================
-- Migration 060: Lock down Supabase Storage bucket "screenshots"
-- ==============================================================================
-- All user uploads (logos, screenshots, avatars, covers) now go exclusively to
-- Cloudflare R2 (https://media.topsaas.space) via the upload Worker.
--
-- Run this in your Supabase SQL Editor to enforce at the database/storage level
-- that NO client can upload to or serve files from Supabase Storage again.

-- 1. Drop the legacy open upload & read policies from migration 029.
drop policy if exists "Anyone can upload screenshots" on storage.objects;
drop policy if exists "Screenshots are publicly readable" on storage.objects;
drop policy if exists "Authenticated users can delete screenshots" on storage.objects;

-- 2. Explicitly deny inserts into the screenshots bucket from anon/authenticated.
drop policy if exists "Block screenshots bucket uploads" on storage.objects;
create policy "Block screenshots bucket uploads"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id <> 'screenshots');

-- 3. Mark the bucket private so zero public egress can ever be served from it.
update storage.buckets
set public = false
where id = 'screenshots';
