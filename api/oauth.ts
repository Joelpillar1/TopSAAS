// ---------------------------------------------------------------------------
// Vercel Serverless Function: OAuth 2.1 for the TopSAAS MCP server
// ---------------------------------------------------------------------------
// Routes (see vercel.json and vite.config.ts):
//   GET  /.well-known/oauth-protected-resource
//   GET  /.well-known/oauth-authorization-server
//   POST /api/oauth/register   (dynamic client registration)
//   POST /api/oauth/token      (authorization_code + refresh_token, PKCE)
//
// The browser consent page lives at /mcp/authorize. It calls the
// create_mcp_oauth_code RPC as the signed-in user.
//
// Only SHA-256 hashes of codes, access tokens, and refresh tokens are stored.
// ---------------------------------------------------------------------------

import { createHash, randomBytes } from 'node:crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const ACCESS_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
const REFRESH_TTL_SECONDS = 60 * 60 * 24 * 90; // 90 days

function getSupabase(): SupabaseClient | null {
  const url =
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    '';
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    '';
  if (!url || !key || url.includes('placeholder.supabase.co') || key === 'placeholder-key') {
    return null;
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function hashSecret(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function newToken(prefix: string): string {
  return `${prefix}${randomBytes(24).toString('hex')}`;
}

function corsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept, MCP-Protocol-Version',
    'Access-Control-Max-Age': '86400',
  };
}

function jsonResponse(status: number, body: unknown, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...corsHeaders(),
      ...extraHeaders,
    },
  });
}

function oauthError(status: number, error: string, description?: string): Response {
  return jsonResponse(status, description ? { error, error_description: description } : { error });
}

function describeDbError(message: string): string {
  if (/invalid_redirect_uri/i.test(message)) return 'redirect_uri is not allowed.';
  if (/redirect_uris_required/i.test(message)) return 'redirect_uris is required.';
  if (/too_many_redirect_uris/i.test(message)) return 'Too many redirect_uris (max 10).';
  if (/invalid_grant/i.test(message)) return 'The code is invalid, expired, or does not match.';
  if (/does not exist|register_mcp_oauth_client|exchange_mcp_oauth_code|refresh_mcp_oauth_token/i.test(message)) {
    return 'OAuth is not set up in the database yet. Run migration 047 in Supabase.';
  }
  return message;
}

function resolveAction(request: Request): string | null {
  const url = new URL(request.url);
  const action = url.searchParams.get('action');
  if (action) return action;
  const path = url.pathname.replace(/\/+$/, '');
  if (path.includes('oauth-protected-resource')) return 'protected-resource';
  if (path.includes('oauth-authorization-server')) return 'authorization-server';
  if (path.endsWith('/api/oauth/register')) return 'register';
  if (path.endsWith('/api/oauth/token')) return 'token';
  return null;
}

async function parseWebBody(request: Request): Promise<Record<string, any>> {
  const raw = await request.text();
  if (!raw) return {};
  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('application/x-www-form-urlencoded')) {
    return Object.fromEntries(new URLSearchParams(raw).entries());
  }
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    // Some clients send form data without the matching content type.
    return Object.fromEntries(new URLSearchParams(raw).entries());
  }
}

async function handleRegister(request: Request, client: SupabaseClient | null): Promise<Response> {
  if (request.method !== 'POST') return oauthError(405, 'method_not_allowed');
  if (!client) return oauthError(503, 'temporarily_unavailable', 'The database is not configured.');
  const body = await parseWebBody(request);
  const redirectUris = Array.isArray(body.redirect_uris)
    ? body.redirect_uris.map((v: unknown) => String(v)).filter(Boolean)
    : [];
  const clientName = String(body.client_name || 'MCP client').trim().slice(0, 100) || 'MCP client';

  const { data, error } = await client.rpc('register_mcp_oauth_client', {
    p_client_name: clientName,
    p_redirect_uris: redirectUris,
  });

  if (error) {
    console.error('MCP OAuth register failed:', error.message);
    return oauthError(400, 'invalid_client_metadata', describeDbError(error.message));
  }

  return jsonResponse(201, {
    client_id: String(data),
    client_name: clientName,
    redirect_uris: redirectUris,
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none',
  });
}

function tokenPayload(
  accessToken: string,
  refreshToken: string,
  scope: string
): Record<string, unknown> {
  return {
    access_token: accessToken,
    token_type: 'Bearer',
    expires_in: ACCESS_TTL_SECONDS,
    refresh_token: refreshToken,
    scope: scope || 'mcp',
  };
}

async function handleToken(request: Request, client: SupabaseClient | null): Promise<Response> {
  if (request.method !== 'POST') return oauthError(405, 'method_not_allowed');
  if (!client) return oauthError(503, 'temporarily_unavailable', 'The database is not configured.');

  const body = await parseWebBody(request);
  const grantType = String(body.grant_type || '');
  const now = Date.now();
  const accessExpiresAt = new Date(now + ACCESS_TTL_SECONDS * 1000).toISOString();
  const refreshExpiresAt = new Date(now + REFRESH_TTL_SECONDS * 1000).toISOString();

  if (grantType === 'authorization_code') {
    const code = String(body.code || '');
    const redirectUri = String(body.redirect_uri || '');
    const verifier = String(body.code_verifier || '');
    const clientId = body.client_id ? String(body.client_id) : null;
    if (!code || !redirectUri || !verifier) {
      return oauthError(400, 'invalid_request', 'code, redirect_uri, and code_verifier are required.');
    }

    const accessToken = newToken('ts_at_');
    const refreshToken = newToken('ts_rt_');
    const { data, error } = await client.rpc('exchange_mcp_oauth_code', {
      p_code_hash: hashSecret(code),
      p_client_id: clientId,
      p_redirect_uri: redirectUri,
      p_code_verifier: verifier,
      p_token_hash: hashSecret(accessToken),
      p_refresh_hash: hashSecret(refreshToken),
      p_access_expires_at: accessExpiresAt,
      p_refresh_expires_at: refreshExpiresAt,
    });

    if (error) {
      console.error('MCP OAuth token exchange failed:', error.message);
      return oauthError(400, 'invalid_grant', describeDbError(error.message));
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row?.user_id) return oauthError(400, 'invalid_grant', 'The code is invalid or expired.');
    return jsonResponse(200, tokenPayload(accessToken, refreshToken, String(row.scope || 'mcp')));
  }

  if (grantType === 'refresh_token') {
    const refreshToken = String(body.refresh_token || '');
    if (!refreshToken) {
      return oauthError(400, 'invalid_request', 'refresh_token is required.');
    }
    const accessToken = newToken('ts_at_');
    const nextRefreshToken = newToken('ts_rt_');
    const { data, error } = await client.rpc('refresh_mcp_oauth_token', {
      p_refresh_hash: hashSecret(refreshToken),
      p_new_token_hash: hashSecret(accessToken),
      p_new_refresh_hash: hashSecret(nextRefreshToken),
      p_access_expires_at: accessExpiresAt,
      p_refresh_expires_at: refreshExpiresAt,
    });
    if (error) {
      console.error('MCP OAuth refresh failed:', error.message);
      return oauthError(400, 'invalid_grant', describeDbError(error.message));
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row?.user_id) return oauthError(400, 'invalid_grant', 'The refresh token is invalid or expired.');
    return jsonResponse(200, tokenPayload(accessToken, nextRefreshToken, String(row.scope || 'mcp')));
  }

  return oauthError(400, 'unsupported_grant_type', 'Use authorization_code or refresh_token.');
}

export async function handleOAuthRequest(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }

  const origin = new URL(request.url).origin.replace(/\/$/, '');
  const action = resolveAction(request);
  const client = getSupabase();

  if (action === 'protected-resource') {
    if (request.method !== 'GET' && request.method !== 'HEAD') return oauthError(405, 'method_not_allowed');
    return jsonResponse(200, {
      resource: `${origin}/api/mcp`,
      authorization_servers: [origin],
      scopes_supported: ['mcp'],
      bearer_methods_supported: ['header'],
      resource_name: 'TopSAAS MCP Server',
    });
  }

  if (action === 'authorization-server') {
    if (request.method !== 'GET' && request.method !== 'HEAD') return oauthError(405, 'method_not_allowed');
    return jsonResponse(200, {
      issuer: origin,
      authorization_endpoint: `${origin}/mcp/authorize`,
      token_endpoint: `${origin}/api/oauth/token`,
      registration_endpoint: `${origin}/api/oauth/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: ['mcp'],
    });
  }

  if (action === 'register') return handleRegister(request, client);
  if (action === 'token') return handleToken(request, client);

  return oauthError(404, 'not_found', 'Unknown OAuth endpoint.');
}

function parseNodeBody(req: any): string | undefined {
  if (req.body === undefined || req.body === null) return undefined;
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  const contentType = String(req.headers?.['content-type'] || '').toLowerCase();
  if (typeof req.body === 'object') {
    if (contentType.includes('application/x-www-form-urlencoded')) {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(req.body)) {
        if (value !== undefined && value !== null) params.set(key, String(value));
      }
      return params.toString();
    }
    try {
      return JSON.stringify(req.body);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

async function readNodeBody(req: any): Promise<string | undefined> {
  const parsed = parseNodeBody(req);
  if (parsed !== undefined) return parsed;
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  try {
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    }
    return chunks.length > 0 ? Buffer.concat(chunks).toString('utf8') : undefined;
  } catch {
    return undefined;
  }
}

async function toWebRequest(req: any): Promise<Request> {
  const forwardedProto = String(req.headers?.['x-forwarded-proto'] || '').split(',')[0].trim();
  const forwardedHost = String(req.headers?.['x-forwarded-host'] || '').split(',')[0].trim();
  const host = forwardedHost || req.headers?.host || 'localhost:3000';
  const proto = forwardedProto || (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  const url = `${proto}://${host}${req.url || '/api/oauth'}`;
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers || {})) {
    if (key.toLowerCase() === 'content-length') continue;
    if (typeof value === 'string') headers.set(key, value);
    else if (Array.isArray(value)) headers.set(key, value.join(', '));
  }
  const method = (req.method || 'GET').toUpperCase();
  const body = method === 'GET' || method === 'HEAD' ? undefined : await readNodeBody(req);
  return new Request(url, { method, headers, body });
}

export default async function handler(req: any, res: any) {
  try {
    const request = await toWebRequest(req);
    const response = await handleOAuthRequest(request);
    res.statusCode = response.status;
    response.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'HEAD' || response.status === 204) {
      res.end();
      return;
    }
    res.end(await response.text());
  } catch (err) {
    console.error('OAuth handler error:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'server_error', error_description: 'Internal server error.' }));
  }
}
