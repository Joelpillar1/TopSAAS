-- =============================================================================
-- Migration 047: MCP OAuth sign-in and free listing tools
-- =============================================================================
-- Run this in your Supabase SQL Editor:
--   https://supabase.com/dashboard/project/_/sql/new
--
-- The TopSAAS MCP server (/api/mcp) uses a standard OAuth 2.1 sign-in flow:
--   1. The AI client registers itself (dynamic client registration) or uses a
--      Client ID Metadata Document URL as its client_id.
--   2. The browser opens /mcp/authorize. The signed-in user approves access.
--   3. The client swaps the code and PKCE verifier for an access token at
--      /api/oauth/token.
--   4. /api/mcp accepts that token as "Authorization: Bearer <token>".
--
-- Only SHA-256 hashes of codes and tokens are stored. All tables are closed by
-- RLS; the API reaches them through the security definer functions below.
-- =============================================================================

-- 1. Dynamic client registration -------------------------------------------------

create table if not exists public.mcp_oauth_clients (
  client_id text primary key,
  client_name text not null default 'MCP client',
  redirect_uris text[] not null default '{}',
  created_at timestamptz not null default now()
);

alter table public.mcp_oauth_clients enable row level security;

-- 2. Short-lived authorization codes --------------------------------------------

create table if not exists public.mcp_oauth_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  client_id text not null,
  redirect_uri text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  code_challenge text not null,
  scope text not null default 'mcp',
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists mcp_oauth_codes_user_id_idx on public.mcp_oauth_codes (user_id);
alter table public.mcp_oauth_codes enable row level security;

-- 3. Access and refresh tokens ---------------------------------------------------

create table if not exists public.mcp_oauth_tokens (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  refresh_hash text not null unique,
  client_id text not null,
  client_name text not null default 'MCP client',
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  scope text not null default 'mcp',
  access_expires_at timestamptz not null,
  refresh_expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists mcp_oauth_tokens_user_id_idx on public.mcp_oauth_tokens (user_id);
alter table public.mcp_oauth_tokens enable row level security;

-- Signed-in users can see their connected apps and revoke them.
drop policy if exists "Users can read their own MCP connections" on public.mcp_oauth_tokens;
create policy "Users can read their own MCP connections"
  on public.mcp_oauth_tokens for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can revoke their own MCP connections" on public.mcp_oauth_tokens;
create policy "Users can revoke their own MCP connections"
  on public.mcp_oauth_tokens for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Helper: is this redirect URI allowed? ---------------------------------------

create or replace function public.mcp_redirect_uri_allowed(p_redirect_uri text)
returns boolean
language sql
immutable
as $$
  select
    p_redirect_uri is not null
    and length(p_redirect_uri) between 8 and 500
    and (
      p_redirect_uri ~* '^https://[^/\s]+'
      or p_redirect_uri ~* '^http://(localhost|127\.0\.0\.1)(:[0-9]+)?(/|$)'
    );
$$;

-- 5. Dynamic client registration -------------------------------------------------

create or replace function public.register_mcp_oauth_client(
  p_client_name text,
  p_redirect_uris text[]
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id text := 'tsc_' || replace(gen_random_uuid()::text, '-', '');
  v_name text := left(nullif(btrim(coalesce(p_client_name, '')), ''), 100);
  v_uri text;
  v_clean text[] := '{}';
begin
  if p_redirect_uris is null or array_length(p_redirect_uris, 1) is null then
    raise exception 'redirect_uris_required';
  end if;
  if array_length(p_redirect_uris, 1) > 10 then
    raise exception 'too_many_redirect_uris';
  end if;

  foreach v_uri in array p_redirect_uris loop
    if not public.mcp_redirect_uri_allowed(v_uri) then
      raise exception 'invalid_redirect_uri';
    end if;
    v_clean := array_append(v_clean, v_uri);
  end loop;

  insert into public.mcp_oauth_clients (client_id, client_name, redirect_uris)
  values (v_id, coalesce(v_name, 'MCP client'), v_clean);

  return v_id;
end;
$$;

-- 6. Client lookup for the consent page ------------------------------------------

create or replace function public.get_mcp_oauth_client(p_client_id text)
returns table (client_name text, redirect_uris text[])
language sql
stable
security definer
set search_path = public
as $$
  select c.client_name, c.redirect_uris
  from public.mcp_oauth_clients c
  where c.client_id = p_client_id;
$$;

-- 7. Create an authorization code (called by the signed-in consent page) ---------

create or replace function public.create_mcp_oauth_code(
  p_client_id text,
  p_redirect_uri text,
  p_code_challenge text,
  p_scope text default 'mcp'
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(nullif(auth.jwt() ->> 'email', ''));
  v_uris text[];
  v_code text;
begin
  if v_uid is null or v_email is null then
    raise exception 'not_authenticated';
  end if;
  if p_client_id is null or length(p_client_id) > 500 then
    raise exception 'invalid_client';
  end if;
  if p_code_challenge is null or p_code_challenge !~ '^[A-Za-z0-9_-]{43,128}$' then
    raise exception 'invalid_code_challenge';
  end if;

  select c.redirect_uris into v_uris
  from public.mcp_oauth_clients c
  where c.client_id = p_client_id;

  if v_uris is not null then
    if not (p_redirect_uri = any(v_uris)) then
      raise exception 'invalid_redirect_uri';
    end if;
  else
    -- Client ID Metadata Document clients use an HTTPS URL as their client_id.
    if p_client_id !~* '^https://' then
      raise exception 'invalid_client';
    end if;
    if not public.mcp_redirect_uri_allowed(p_redirect_uri) then
      raise exception 'invalid_redirect_uri';
    end if;
  end if;

  v_code := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');

  insert into public.mcp_oauth_codes (
    code_hash, client_id, redirect_uri, user_id, email, code_challenge, scope, expires_at
  )
  values (
    encode(sha256(convert_to(v_code, 'UTF8')), 'hex'),
    p_client_id,
    p_redirect_uri,
    v_uid,
    v_email,
    p_code_challenge,
    coalesce(nullif(left(btrim(coalesce(p_scope, '')), 40), ''), 'mcp'),
    now() + interval '10 minutes'
  );

  return v_code;
end;
$$;

-- 8. Exchange an authorization code for tokens (PKCE required) -------------------

create or replace function public.exchange_mcp_oauth_code(
  p_code_hash text,
  p_client_id text,
  p_redirect_uri text,
  p_code_verifier text,
  p_token_hash text,
  p_refresh_hash text,
  p_access_expires_at timestamptz,
  p_refresh_expires_at timestamptz
)
returns table (user_id uuid, email text, client_id text, client_name text, scope text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code public.mcp_oauth_codes;
  v_challenge text;
  v_name text;
begin
  select * into v_code
  from public.mcp_oauth_codes c
  where c.code_hash = p_code_hash
  for update;

  if not found
     or v_code.used_at is not null
     or v_code.expires_at < now()
     or (p_client_id is not null and v_code.client_id <> p_client_id)
     or v_code.redirect_uri <> p_redirect_uri then
    raise exception 'invalid_grant';
  end if;

  v_challenge := translate(
    rtrim(encode(sha256(convert_to(coalesce(p_code_verifier, ''), 'UTF8')), 'base64'), '='),
    '+/',
    '-_'
  );
  if v_challenge <> v_code.code_challenge then
    raise exception 'invalid_grant';
  end if;

  update public.mcp_oauth_codes c
  set used_at = now()
  where c.id = v_code.id;

  select c.client_name into v_name from public.mcp_oauth_clients c where c.client_id = v_code.client_id;

  insert into public.mcp_oauth_tokens (
    token_hash, refresh_hash, client_id, client_name, user_id, email, scope,
    access_expires_at, refresh_expires_at, last_used_at
  )
  values (
    p_token_hash, p_refresh_hash, v_code.client_id, coalesce(v_name, v_code.client_id),
    v_code.user_id, v_code.email, v_code.scope,
    p_access_expires_at, p_refresh_expires_at, now()
  );

  return query
  select v_code.user_id, v_code.email, v_code.client_id, coalesce(v_name, v_code.client_id), v_code.scope;
end;
$$;

-- 9. Resolve an access token (called on every /api/mcp request) -------------------

create or replace function public.resolve_mcp_oauth_token(p_token_hash text)
returns table (user_id uuid, email text, client_id text, client_name text, scope text)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  update public.mcp_oauth_tokens t
  set last_used_at = now()
  where t.token_hash = p_token_hash
    and t.revoked_at is null
    and t.access_expires_at > now()
  returning t.user_id, t.email, t.client_id, t.client_name, t.scope;
end;
$$;

-- 10. Refresh an access token (rotates both tokens) -------------------------------

create or replace function public.refresh_mcp_oauth_token(
  p_refresh_hash text,
  p_new_token_hash text,
  p_new_refresh_hash text,
  p_access_expires_at timestamptz,
  p_refresh_expires_at timestamptz
)
returns table (user_id uuid, email text, client_id text, client_name text, scope text)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  update public.mcp_oauth_tokens t
  set token_hash = p_new_token_hash,
      refresh_hash = p_new_refresh_hash,
      access_expires_at = p_access_expires_at,
      refresh_expires_at = p_refresh_expires_at,
      last_used_at = now()
  where t.refresh_hash = p_refresh_hash
    and t.revoked_at is null
    and t.refresh_expires_at > now()
  returning t.user_id, t.email, t.client_id, t.client_name, t.scope;
end;
$$;

-- 11. Submissions for the MCP tools ----------------------------------------------
-- These functions take the SHA-256 hash of the bearer token, so a caller
-- without a valid token cannot read or write anything. The API server hashes
-- the token it received.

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
  rejection_reason text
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
         s.submitted_at, s.reviewed_at, s.rejection_reason
  from public.submissions s
  where s.submitted_by = v_user
     or (s.backer_email is not null and lower(s.backer_email) = lower(v_email))
  order by s.submitted_at desc
  limit 25;
end;
$$;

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
  p_logo_url text
)
returns table (id text, status text, submitted_at bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_email text;
  v_now bigint := (extract(epoch from now()) * 1000)::bigint;
  v_recent integer;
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

  insert into public.submissions (
    id, name, tagline, url, logo_url, category, backer_name, backer_email,
    status, submitted_at, submitted_by, description, pricing_model,
    target_audience, creator_name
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
    nullif(btrim(coalesce(p_creator_name, '')), '')
  );

  return query select p_id, 'under_review'::text, v_now;
end;
$$;

-- 12. Permissions ----------------------------------------------------------------

revoke all on function public.mcp_redirect_uri_allowed(text) from public;
revoke all on function public.register_mcp_oauth_client(text, text[]) from public;
revoke all on function public.get_mcp_oauth_client(text) from public;
revoke all on function public.create_mcp_oauth_code(text, text, text, text) from public;
revoke all on function public.exchange_mcp_oauth_code(text, text, text, text, text, text, timestamptz, timestamptz) from public;
revoke all on function public.resolve_mcp_oauth_token(text) from public;
revoke all on function public.refresh_mcp_oauth_token(text, text, text, timestamptz, timestamptz) from public;
revoke all on function public.mcp_my_submissions(text) from public;
revoke all on function public.mcp_submit_listing(text, text, text, text, text, text, text, text, text, text, text) from public;

grant execute on function public.mcp_redirect_uri_allowed(text) to anon, authenticated, service_role;
grant execute on function public.register_mcp_oauth_client(text, text[]) to anon, authenticated, service_role;
grant execute on function public.get_mcp_oauth_client(text) to anon, authenticated, service_role;
grant execute on function public.create_mcp_oauth_code(text, text, text, text) to authenticated;
grant execute on function public.exchange_mcp_oauth_code(text, text, text, text, text, text, timestamptz, timestamptz) to anon, authenticated, service_role;
grant execute on function public.resolve_mcp_oauth_token(text) to anon, authenticated, service_role;
grant execute on function public.refresh_mcp_oauth_token(text, text, text, timestamptz, timestamptz) to anon, authenticated, service_role;
grant execute on function public.mcp_my_submissions(text) to anon, authenticated, service_role;
grant execute on function public.mcp_submit_listing(text, text, text, text, text, text, text, text, text, text, text) to anon, authenticated, service_role;
