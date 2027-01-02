import { createClient } from '@supabase/supabase-js';
import {
  BROWSER_HEADERS,
  extractPageInfo,
  isBlockedHost,
  processAutofillWithOpenAI,
} from '../api/autofill-submission';
import { verifyBadgeUrl } from '../api/verify-badge';
import {
  BadgeStyle,
  BadgeTheme,
  fetchBadgeRank,
  generateBadgeSvg,
} from '../api/badge/[...slug]';
import { recordReferralClick, resolveReferralRedirect } from '../api/r';
import { handleMcpRequest } from '../api/mcp';
import { handleOAuthRequest } from '../api/oauth';
import { resolveVercelRedirect } from './redirects';

interface WorkerAssetsBinding {
  fetch(input: Request | string, init?: RequestInit): Promise<Response>;
}

export interface Env {
  ASSETS: WorkerAssetsBinding;
  OPENAI_API_KEY?: string;
  AHREFS_API_KEY?: string;
  PUBLIC_SITE_URL?: string;
  SITE_URL?: string;
  SUPABASE_URL?: string;
  VITE_SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_ANON_KEY?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
}

interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

const AI_BOT_RE =
  /chatgpt-user|gptbot|claudebot|claude-web|perplexitybot|google-extended|deepseek|bytespider|applebot/i;

const NOINDEX_PATH_RE =
  /^\/(accept(\/.*)?|profile|analytics|payment-success|payment\/success|mcp\/authorize|directory-submission\/(dashboard|checkout(\/success)?)|badge(\/.*)?)$/;

const SPA_REWRITE_PATHS = new Set([
  '/profile',
  '/analytics',
  '/payment-success',
  '/payment/success',
  '/accept',
  '/mcp/authorize',
  '/directory-submission/dashboard',
  '/directory-submission/checkout',
  '/directory-submission/checkout/success',
]);

function getSupabaseConfig(env: Env): {
  url: string;
  anonKey: string;
  serviceOrAnonKey: string;
} {
  const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || '';
  const anonKey =
    env.SUPABASE_ANON_KEY ||
    env.VITE_SUPABASE_ANON_KEY ||
    env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    '';
  const serviceOrAnonKey = env.SUPABASE_SERVICE_ROLE_KEY || anonKey;
  return { url, anonKey, serviceOrAnonKey };
}

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

function applySecurityAndSeoHeaders(
  res: Response,
  pathname: string,
  robotsOverride?: string
): Response {
  const headers = new Headers(res.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'SAMEORIGIN');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), browsing-topics=()'
  );
  headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  headers.set('Content-Security-Policy', "frame-ancestors 'self';");

  if (robotsOverride) {
    headers.set('X-Robots-Tag', robotsOverride);
  } else if (NOINDEX_PATH_RE.test(pathname)) {
    headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
  }

  if (pathname.startsWith('/assets/')) {
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  } else if (!headers.has('Cache-Control')) {
    headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  }

  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

function syncEnvToProcessEnv(env: Env): void {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  if (!proc?.env) return;
  const keys: (keyof Env)[] = [
    'OPENAI_API_KEY',
    'AHREFS_API_KEY',
    'PUBLIC_SITE_URL',
    'SITE_URL',
    'SUPABASE_URL',
    'VITE_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_ANON_KEY',
    'VITE_SUPABASE_ANON_KEY',
    'VITE_SUPABASE_PUBLISHABLE_KEY',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  ];
  for (const key of keys) {
    const val = env[key];
    if (typeof val === 'string' && val.length > 0 && !proc.env[key]) {
      proc.env[key] = val;
    }
  }
}

async function handleDomainRating(request: Request, env: Env): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);
  }

  const rawTarget = (new URL(request.url).searchParams.get('domain') || '').trim().toLowerCase();
  const withScheme = /^https?:\/\//i.test(rawTarget) ? rawTarget : `https://${rawTarget}`;
  let domain = '';
  try {
    const host = new URL(withScheme).hostname.replace(/^www\./, '');
    if (host && host.includes('.')) domain = host;
  } catch {
    domain = '';
  }

  if (!domain) {
    return jsonResponse({ error: 'A valid domain query parameter is required.' }, 400, corsHeaders);
  }

  const apiKey = env.AHREFS_API_KEY?.trim();
  if (!apiKey) {
    return jsonResponse(
      {
        configured: false,
        domain,
        dr: null,
        ahrefsRank: null,
        source: null,
        message: 'AHREFS_API_KEY is not configured yet.',
      },
      200,
      { ...corsHeaders, 'Cache-Control': 'no-store' }
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const ahrefsUrl = `https://api.ahrefs.com/v3/site-explorer/domain-rating?target=${encodeURIComponent(domain)}&date=${today}`;

  try {
    const response = await fetch(ahrefsUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      return jsonResponse(
        {
          configured: true,
          domain,
          dr: null,
          ahrefsRank: null,
          source: 'ahrefs',
          error: `Ahrefs API returned ${response.status}`,
          details: errorText.slice(0, 300),
        },
        response.status,
        corsHeaders
      );
    }

    const payload = (await response.json()) as {
      domain_rating?: { domain_rating?: number; ahrefs_rank?: number };
    };

    const dr =
      typeof payload?.domain_rating?.domain_rating === 'number'
        ? payload.domain_rating.domain_rating
        : null;
    const ahrefsRank =
      typeof payload?.domain_rating?.ahrefs_rank === 'number'
        ? payload.domain_rating.ahrefs_rank
        : null;

    return jsonResponse(
      {
        configured: true,
        domain,
        dr,
        ahrefsRank,
        source: 'ahrefs',
        checkedAt: new Date().toISOString(),
      },
      200,
      {
        ...corsHeaders,
        'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600',
      }
    );
  } catch (err) {
    return jsonResponse(
      {
        configured: true,
        domain,
        dr: null,
        ahrefsRank: null,
        source: 'ahrefs',
        error: err instanceof Error ? err.message : 'Failed to reach Ahrefs API',
      },
      502,
      corsHeaders
    );
  }
}

async function handleVerifyBadge(request: Request): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  let rawUrl = '';
  if (request.method === 'POST') {
    try {
      const body = (await request.json()) as { url?: string };
      rawUrl = (body?.url || '').trim();
    } catch {
      rawUrl = '';
    }
  } else if (request.method === 'GET') {
    rawUrl = (new URL(request.url).searchParams.get('url') || '').trim();
  }

  const result = await verifyBadgeUrl(rawUrl);
  return jsonResponse(result.body, result.status, corsHeaders);
}

async function handleAutofill(request: Request, env: Env): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-openai-key',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method Not Allowed' }, 405, corsHeaders);
  }

  let rawUrl = '';
  try {
    const body = (await request.json()) as { url?: string };
    rawUrl = (body?.url || '').trim();
  } catch {
    rawUrl = '';
  }

  if (!rawUrl) {
    return jsonResponse({ ok: false, error: 'Missing website URL' }, 400, corsHeaders);
  }

  if (!/^https?:\/\//i.test(rawUrl)) {
    rawUrl = `https://${rawUrl}`;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid URL format' }, 400, corsHeaders);
  }

  if (
    parsedUrl.hostname.includes('..') ||
    parsedUrl.hostname.startsWith('.') ||
    parsedUrl.hostname.endsWith('.')
  ) {
    return jsonResponse(
      {
        ok: false,
        error:
          'The website address contains an invalid domain or extra dots. Please check the URL for typos and try again.',
      },
      200,
      corsHeaders
    );
  }

  if (isBlockedHost(parsedUrl.hostname)) {
    return jsonResponse({ ok: false, error: 'Private or local IP not allowed' }, 400, corsHeaders);
  }

  let effectiveApiKey = env.OPENAI_API_KEY || '';
  if (!effectiveApiKey) {
    const { url: supabaseUrl, serviceOrAnonKey } = getSupabaseConfig(env);
    if (supabaseUrl && serviceOrAnonKey) {
      try {
        const supabase = createClient(supabaseUrl, serviceOrAnonKey);
        const { data } = await supabase
          .from('app_secrets')
          .select('value')
          .eq('key', 'openai_api_key')
          .maybeSingle();
        if (data?.value && data.value.trim().length > 0) {
          effectiveApiKey = data.value.trim();
        }
      } catch (err) {
        console.error('Failed to query Supabase app_secrets:', err);
      }
    }
  }

  if (!effectiveApiKey) {
    return jsonResponse(
      {
        ok: false,
        code: 'NO_API_KEY',
        error:
          'OpenAI API key is not configured in Supabase. Please set OPENAI_API_KEY in Worker secrets or in the app_secrets table.',
      },
      200,
      corsHeaders
    );
  }

  let html = '';
  let finalUrl = parsedUrl.href;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    const response = await fetch(parsedUrl.href, {
      method: 'GET',
      headers: BROWSER_HEADERS,
      redirect: 'follow',
      signal: controller.signal,
    });
    clearTimeout(timeout);
    finalUrl = response.url || parsedUrl.href;
    if (!response.ok && response.status >= 500) {
      return jsonResponse(
        { ok: false, error: `Target website returned server error: HTTP ${response.status}` },
        200,
        corsHeaders
      );
    }
    html = await response.text();
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : 'Connection timed out';
    const lower = String(rawMsg).toLowerCase();
    let cleanMsg = 'Could not connect to the website server. The site may be unreachable.';
    if (lower.includes('fqdn') || lower.includes('empty label') || lower.includes('invalid host')) {
      cleanMsg =
        'The website address contains an invalid domain or extra dots. Please check the URL for typos and try again.';
    } else if (
      lower.includes('dns') ||
      lower.includes('name not resolved') ||
      lower.includes('getaddrinfo') ||
      lower.includes('not found')
    ) {
      cleanMsg =
        'Could not locate this domain. Please verify that the domain name is active and spelled correctly.';
    } else if (
      lower.includes('timeout') ||
      lower.includes('timed out') ||
      lower.includes('aborterror')
    ) {
      cleanMsg = 'The website took too long to respond. The server might be slow or temporarily down.';
    } else if (
      lower.includes('refused') ||
      lower.includes('reset') ||
      lower.includes('failed to connect')
    ) {
      cleanMsg = 'The website server refused the connection or is currently unreachable.';
    } else if (lower.includes('ssl') || lower.includes('cert')) {
      cleanMsg = 'Could not establish a secure connection (SSL/TLS certificate error) to this website.';
    }
    return jsonResponse({ ok: false, error: cleanMsg }, 200, corsHeaders);
  }

  const pageInfo = extractPageInfo(html, finalUrl);
  try {
    const result = await processAutofillWithOpenAI(pageInfo, effectiveApiKey);
    return jsonResponse({ ok: true, data: result }, 200, corsHeaders);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return jsonResponse({ ok: false, error: `OpenAI auto-fill failed: ${msg}` }, 500, corsHeaders);
  }
}

async function handleBadge(request: Request, env: Env, slugParam: string): Promise<Response> {
  const baseHeaders: Record<string, string> = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: baseHeaders });
  }

  const url = new URL(request.url);
  const rawSlug = slugParam || url.searchParams.get('slug') || '';
  const productId = decodeURIComponent(rawSlug.replace(/^\/+|\/+$/g, ''));

  if (!productId) {
    return new Response(generateBadgeSvg(1, 'featured', 'light'), {
      status: 200,
      headers: {
        ...baseHeaders,
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=300, s-maxage=300',
      },
    });
  }

  const style = (url.searchParams.get('style') || 'featured') as BadgeStyle;
  const theme = (url.searchParams.get('theme') || 'light') as BadgeTheme;
  const rankParam = Number(url.searchParams.get('rank'));
  const weekParam = Number(url.searchParams.get('week'));
  const week =
    Number.isInteger(weekParam) && weekParam >= 1 && weekParam <= 999 ? weekParam : undefined;

  let rank: number;
  if (Number.isInteger(rankParam) && rankParam >= 1 && rankParam <= 999) {
    rank = rankParam;
  } else {
    const { url: supabaseUrl, anonKey } = getSupabaseConfig(env);
    rank = await fetchBadgeRank(productId, supabaseUrl, anonKey);
  }

  return new Response(generateBadgeSvg(rank, style, theme, week), {
    status: 200,
    headers: {
      ...baseHeaders,
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function handleNewsletterSubscribe(
  request: Request,
  env: Env,
  ctx: WorkerExecutionContext
): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }

  let email = '';
  let source = 'homepage';
  try {
    const body = (await request.json()) as { email?: string; source?: string };
    email = String(body?.email || '').trim().toLowerCase();
    const rawSource = String(body?.source || 'homepage').trim().toLowerCase();
    if (rawSource) {
      source = rawSource.replace(/[^a-z0-9_-]/g, '').slice(0, 48) || 'homepage';
    }
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400, corsHeaders);
  }

  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return jsonResponse({ ok: false, error: 'Please enter a valid email address.' }, 400, corsHeaders);
  }

  const { url: supabaseUrl, serviceOrAnonKey } = getSupabaseConfig(env);
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY || '';
  const nowIso = new Date().toISOString();

  if (supabaseUrl && serviceRoleKey) {
    try {
      const supabase = createClient(supabaseUrl, serviceRoleKey);
      const { error } = await supabase.from('newsletter_subscribers').upsert(
        {
          email,
          source,
          status: 'active',
          updated_at: nowIso,
          unsubscribed_at: null,
        },
        { onConflict: 'email' }
      );
      if (error) {
        console.warn('newsletter_subscribers upsert warning:', error.message);
      }
    } catch (err) {
      console.warn('newsletter_subscribers upsert error:', err);
    }
  }

  // Sync into Systeme.io asynchronously so buyer subscribers never block the UI response
  if (supabaseUrl && (serviceRoleKey || serviceOrAnonKey)) {
    const authKey = serviceRoleKey || serviceOrAnonKey;
    ctx.waitUntil(
      fetch(`${supabaseUrl.replace(/\/$/, '')}/functions/v1/sync-systeme-contact`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, action: 'newsletter' }),
      }).catch(() => {})
    );
  }

  return jsonResponse({ ok: true, email }, 200, {
    ...corsHeaders,
    'Cache-Control': 'no-store',
  });
}

async function handleNewsletterUnsubscribe(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const email = (url.searchParams.get('email') || '').trim().toLowerCase();
  const isValid = Boolean(email && email.length <= 254 && EMAIL_RE.test(email));

  if (isValid) {
    const { url: supabaseUrl } = getSupabaseConfig(env);
    const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY || '';
    if (supabaseUrl && serviceRoleKey) {
      try {
        const supabase = createClient(supabaseUrl, serviceRoleKey);
        const nowIso = new Date().toISOString();
        await supabase.from('newsletter_subscribers').upsert(
          {
            email,
            source: 'unsubscribe',
            status: 'unsubscribed',
            updated_at: nowIso,
            unsubscribed_at: nowIso,
          },
          { onConflict: 'email' }
        );
      } catch (err) {
        console.warn('newsletter unsubscribe error:', err);
      }
    }
  }

  const safeEmail = email
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="robots" content="noindex,nofollow" />
  <title>Unsubscribed | TopSAAS</title>
</head>
<body style="margin:0;padding:48px 16px;background:#f8fafc;color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:460px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:32px;text-align:center;">
    <h1 style="margin:0 0 10px;font-size:20px;font-weight:800;letter-spacing:-0.02em;">${
      isValid ? "You're unsubscribed" : 'Invalid unsubscribe link'
    }</h1>
    <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#475569;">${
      isValid
        ? `<strong>${safeEmail}</strong> will no longer receive TopSAAS Monday Digests. Transactional launch notifications are unaffected.`
        : 'We could not recognize the email address in this link. Reply to hello@topsaas.space and we will remove you immediately.'
    }</p>
    <a href="https://www.topsaas.space" style="display:inline-block;background:#0f172a;color:#fff;text-decoration:none;font-weight:700;font-size:13px;padding:11px 18px;border-radius:10px;">Back to TopSAAS</a>
  </div>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Robots-Tag': 'noindex, nofollow',
      'Cache-Control': 'no-store',
    },
  });
}

async function handleReferral(
  request: Request,
  env: Env,
  ctx: WorkerExecutionContext,
  slugParam: string
): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  const url = new URL(request.url);
  const { url: supabaseUrl, anonKey } = getSupabaseConfig(env);
  const resolved = await resolveReferralRedirect({
    rawUrl: url.searchParams.get('url') || '',
    slug: slugParam || url.searchParams.get('slug') || '',
    productId: url.searchParams.get('id') || url.searchParams.get('productId') || '',
    campaign: url.searchParams.get('campaign') || 'topsaas_listing',
    refTag: url.searchParams.get('ref') || 'topsaas',
    supabaseUrl,
    supabaseKey: anonKey,
  });

  if (resolved.isFallback) {
    return Response.redirect(resolved.location, 302);
  }

  if (resolved.resolvedProductId) {
    ctx.waitUntil(recordReferralClick(resolved.resolvedProductId, supabaseUrl, anonKey));
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: resolved.location,
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Robots-Tag': 'noindex, nofollow',
      'Cache-Control': 'no-cache, no-store, must-revalidate, max-age=0',
      Pragma: 'no-cache',
    },
  });
}

async function handlePublicFeed(
  request: Request,
  env: Env,
  ctx: WorkerExecutionContext
): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);
  }

  const edgeCache = (caches as unknown as { default?: Cache }).default;
  const cacheKey = new Request(new URL('/api/public-feed', request.url).toString(), {
    method: 'GET',
  });

  if (edgeCache) {
    const cached = await edgeCache.match(cacheKey);
    if (cached) return cached;
  }

  const { url: supabaseUrl, anonKey } = getSupabaseConfig(env);
  if (!supabaseUrl || !anonKey) {
    return jsonResponse({ error: 'Supabase config missing' }, 500, corsHeaders);
  }

  const supabase = createClient(supabaseUrl, anonKey);
  const directoryCols = [
    'id', 'rank', 'previous_rank', 'name', 'tagline', 'url', 'logo_url',
    'demo_video_url', 'twitter_handle', 'socials', 'creator_name',
    'creator_username', 'creator_x_handle', 'creator_avatar', 'creator_role',
    'category', 'upvotes', 'dino_score', 'clicks', 'created_at', 'updated_at',
    'submitted_by', 'verified', 'is_sponsored', 'sponsor_tier',
    'sponsor_started_at', 'sponsor_expires_at', 'sponsor_clicks',
    'pricing_model', 'target_audience', 'offer_discount', 'offer_code',
    'offer_url', 'offer_details', 'auto_relaunch', 'relaunch_weeks',
    'is_relaunched', 'last_relaunched_at', 'scheduled_launch_week',
    'scheduled_launch_date',
  ].join(',');

  const sponsorCols = [
    'id', 'product_id', 'name', 'tagline', 'url', 'logo_url', 'category',
    'tier', 'status', 'started_at', 'expires_at', 'paused_remaining_ms',
    'clicks', 'source', 'whop_payment_id', 'plan_type', 'created_at', 'updated_at',
  ].join(',');

  const fetchAllUpvotes = async () => {
    const rows: { product_id: string; created_at: string | null }[] = [];
    const PAGE = 1000;
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from('upvotes')
        .select('product_id, created_at')
        .order('id', { ascending: true })
        .range(from, from + PAGE - 1);
      if (error || !data || data.length === 0) break;
      rows.push(...(data as { product_id: string; created_at: string | null }[]));
      if (data.length < PAGE) break;
    }
    return rows;
  };

  const [prodRes, sponRes, upvotesRows, commRes, railRes] = await Promise.all([
    supabase.from('products').select(directoryCols).order('rank', { ascending: true }),
    supabase.from('sponsors').select(sponsorCols).order('created_at', { ascending: true }),
    fetchAllUpvotes(),
    supabase
      .from('comments')
      .select('id, product_id, user_name, user_avatar, content, created_at')
      .order('created_at', { ascending: true }),
    supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'sponsor_rails_enabled')
      .maybeSingle(),
  ]);

  let fallbackProducts: unknown[] | undefined;
  if (prodRes.error || !prodRes.data) {
    try {
      const staticRes = await env.ASSETS.fetch(
        new Request(new URL('/products.json', request.url).toString())
      );
      if (staticRes.ok) {
        const parsed = await staticRes.json();
        if (Array.isArray(parsed)) fallbackProducts = parsed;
      }
    } catch { }
  }

  const responseBody: Record<string, unknown> = {
    products: !prodRes.error && prodRes.data ? prodRes.data : undefined,
    fallbackProducts,
    sponsors: !sponRes.error && sponRes.data ? sponRes.data : [],
    upvotes: upvotesRows,
    comments: !commRes.error && commRes.data ? commRes.data : [],
    sponsorRailsEnabled: railRes.data?.value === 'true',
    cachedAt: Date.now(),
  };

  const res = new Response(JSON.stringify(responseBody), {
    status: 200,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=600, s-maxage=1800, stale-while-revalidate=86400',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });

  if (edgeCache && responseBody.products) {
    ctx.waitUntil(edgeCache.put(cacheKey, res.clone()));
  }

  return res;
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: WorkerExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);

    // Canonicalize apex topsaas.space -> www.topsaas.space (matching Vercel primary domain)
    if (url.hostname === 'topsaas.space') {
      const canonical = new URL(request.url);
      canonical.hostname = 'www.topsaas.space';
      return Response.redirect(canonical.toString(), 308);
    }

    const ua = request.headers.get('user-agent') || '';
    if (AI_BOT_RE.test(ua)) {
      ctx.waitUntil(
        fetch('https://revstats.space/api/sites/5y6c5l0e536b6o6v/bot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'User-Agent': ua },
          body: JSON.stringify({ path: url.pathname }),
        }).catch(() => {})
      );
    }

    const { pathname } = url;

    // 1. Exact & prefix 308 redirects preserved from vercel.json
    const redirectTarget = resolveVercelRedirect(pathname);
    if (redirectTarget) {
      const targetUrl = new URL(redirectTarget, url.origin);
      return Response.redirect(targetUrl.toString(), 308);
    }

    // 2. API & dynamic endpoints
    if (pathname === '/api/public-feed') {
      return handlePublicFeed(request, env, ctx);
    }
    if (pathname === '/api/newsletter') {
      return handleNewsletterSubscribe(request, env, ctx);
    }
    if (pathname === '/api/newsletter/unsubscribe') {
      return handleNewsletterUnsubscribe(request, env);
    }
    if (pathname === '/api/verify-badge') {
      return handleVerifyBadge(request);
    }
    if (pathname === '/api/domain-rating') {
      return handleDomainRating(request, env);
    }
    if (pathname === '/api/mcp') {
      syncEnvToProcessEnv(env);
      return handleMcpRequest(request);
    }
    if (
      pathname.startsWith('/api/oauth') ||
      pathname.startsWith('/.well-known/oauth-')
    ) {
      syncEnvToProcessEnv(env);
      return handleOAuthRequest(request);
    }
    if (pathname === '/api/autofill-submission') {
      return handleAutofill(request, env);
    }
    if (pathname === '/api/badge' || pathname === '/badge') {
      return handleBadge(request, env, '');
    }
    if (pathname.startsWith('/api/badge/')) {
      return handleBadge(request, env, pathname.slice('/api/badge/'.length));
    }
    if (pathname.startsWith('/badge/')) {
      return handleBadge(request, env, pathname.slice('/badge/'.length));
    }
    if (pathname === '/r' || pathname === '/api/r') {
      return handleReferral(request, env, ctx, '');
    }
    if (pathname.startsWith('/r/')) {
      return handleReferral(request, env, ctx, pathname.slice('/r/'.length));
    }

    // Unknown /api/* paths should return 404 directly
    if (pathname.startsWith('/api/')) {
      return applySecurityAndSeoHeaders(
        new Response('Not Found', { status: 404 }),
        pathname
      );
    }

    // 2.5 Dedicated client portal subdomain (portal.topsaas.space)
    // Serve the SPA shell for every non-asset/non-API path with strict noindex.
    if (url.hostname === 'portal.topsaas.space') {
      const rootReq = new Request(new URL('/', url.origin), request);
      const assetRes = await env.ASSETS.fetch(rootReq);
      return applySecurityAndSeoHeaders(assetRes, pathname, 'noindex, nofollow, noarchive, nosnippet');
    }

    // 3. SPA client-only routes rewritten to root index.html (200 OK, noindex)
    if (SPA_REWRITE_PATHS.has(pathname) || pathname.startsWith('/accept/')) {
      const rootReq = new Request(new URL('/', url.origin), request);
      const assetRes = await env.ASSETS.fetch(rootReq);
      return applySecurityAndSeoHeaders(assetRes, pathname);
    }

    // 4. /opensource root alias
    if (pathname === '/opensource') {
      const openSourceReq = new Request(
        new URL('/opensource/bentopdf', url.origin),
        request
      );
      const assetRes = await env.ASSETS.fetch(openSourceReq);
      return applySecurityAndSeoHeaders(assetRes, pathname);
    }

    // 5. Static assets & prerendered pages
    // - Dynamic /products/:slug (newly approved listings) fall back to SPA index.html.
    // - Non-curated /repo/* pages still work interactively for humans via SPA index.html
    //   but emit `X-Robots-Tag: noindex, follow` so thin GitHub shells don't dilute crawl budget.
    const assetRes = await env.ASSETS.fetch(request);
    if (assetRes.status === 404 && pathname.startsWith('/products/')) {
      const rootReq = new Request(new URL('/', url.origin), request);
      const spaRes = await env.ASSETS.fetch(rootReq);
      return applySecurityAndSeoHeaders(spaRes, pathname);
    }
    if (assetRes.status === 404 && pathname.startsWith('/repo/')) {
      const rootReq = new Request(new URL('/', url.origin), request);
      const spaRes = await env.ASSETS.fetch(rootReq);
      return applySecurityAndSeoHeaders(spaRes, pathname, 'noindex, follow');
    }
    return applySecurityAndSeoHeaders(assetRes, pathname);
  },

  async scheduled(
    controller: { cron: string; scheduledTime: number },
    env: Env,
    ctx: WorkerExecutionContext
  ): Promise<void> {
    const supabaseUrl =
      env.SUPABASE_URL || env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || '';
    const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY || '';
    if (!supabaseUrl || !serviceKey) {
      console.warn('Scheduled email-digest skipped: Supabase URL or service role key missing');
      return;
    }

    const scheduledDate = new Date(controller.scheduledTime || Date.now());
    // Run weekly digests across Monday 08:00-14:00 UTC; idempotency keys + per-run batch caps
    // ensure every winner, founder, and newsletter subscriber is delivered with zero duplicates or timeouts.
    const isMondayDigestWindow =
      scheduledDate.getUTCDay() === 1 &&
      scheduledDate.getUTCHours() >= 8 &&
      scheduledDate.getUTCHours() <= 14;
    const mode = isMondayDigestWindow ? 'all' : 'daily';

    ctx.waitUntil(
      fetch(`${supabaseUrl.replace(/\/$/, '')}/functions/v1/email-digest`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ mode }),
      }).then((res) => {
        if (!res.ok) {
          console.warn(`Scheduled email-digest failed with status ${res.status}`);
        }
      }).catch((err) => {
        console.warn('Scheduled email-digest error:', err);
      })
    );
  },
};
