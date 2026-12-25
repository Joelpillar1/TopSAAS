-- Migration 046: MCP API keys and order source
-- Lets signed-in users create API keys for the TopSAAS MCP server (/api/mcp).
-- Only a SHA-256 hash of each key is stored. The key itself is shown once.

create table if not exists public.mcp_api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  name text not null default 'MCP key',
  key_prefix text not null,
  key_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

create index if not exists mcp_api_keys_user_id_idx
  on public.mcp_api_keys (user_id);

alter table public.mcp_api_keys enable row level security;

-- Users can read only their own keys (never the hash is returned by the app).
drop policy if exists "Users can read their own MCP keys" on public.mcp_api_keys;
create policy "Users can read their own MCP keys"
  on public.mcp_api_keys for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own MCP keys" on public.mcp_api_keys;
create policy "Users can create their own MCP keys"
  on public.mcp_api_keys for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can revoke their own MCP keys" on public.mcp_api_keys;
create policy "Users can revoke their own MCP keys"
  on public.mcp_api_keys for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Server-side key check for the MCP endpoint. It takes the SHA-256 hash of the
-- bearer token, so a caller cannot use it to read keys. Security definer lets
-- the endpoint validate keys without needing the service role key.
create or replace function public.resolve_mcp_api_key(p_key_hash text)
returns table (id uuid, user_id uuid, email text, name text)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
    update public.mcp_api_keys k
    set last_used_at = now()
    where k.key_hash = p_key_hash
      and k.revoked_at is null
    returning k.id, k.user_id, k.email, k.name;
end;
$$;

grant execute on function public.resolve_mcp_api_key(text) to anon, authenticated, service_role;

-- Mark which orders came from the MCP server instead of the web checkout.
alter table public.directory_submission_orders
  add column if not exists source text not null default 'web';
