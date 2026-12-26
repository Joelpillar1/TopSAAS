// ---------------------------------------------------------------------------
// Vercel Serverless Function: /api/mcp
// Remote Model Context Protocol server (Streamable HTTP, stateless).
//
// Launching on TopSAAS is free. The agent researches products, prepares a
// listing, shows the preview to the user, and submits it to the TopSAAS
// review queue after the user approves it. No tool takes a payment.
//
// Auth: OAuth 2.1 bearer tokens issued by /api/oauth/token after the user
// signs in and approves access at /mcp/authorize. Missing or invalid tokens
// return 401 with WWW-Authenticate so MCP clients start the OAuth flow.
//
// Tools:
//   search_products               search listed products
//   get_submission_requirements   categories, field limits, and rules
//   prepare_listing               preview a listing from a URL and details
//   submit_listing                send the approved listing to review
//   list_my_listings              list the user's listings and statuses
//   who_am_i                      show the connected TopSAAS account
// ---------------------------------------------------------------------------

import { createHash, randomUUID } from 'node:crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { z } from 'zod';
import { slugify } from '../src/utils/slug';
import { SUBMISSION_CATEGORIES } from '../src/types';

const SERVER_NAME = 'topsaas';
const SERVER_VERSION = '2.0.0';
const PRICING_MODELS = ['Free', 'Freemium', 'Paid', 'Open Source'] as const;
const MAX_DESCRIPTION = 2000;
const MAX_ACTIVE_LISTINGS_PER_HOUR = 5;
// Launch weeks start Monday Nov 2, 2026 00:00 UTC (matches migration 050).
const LAUNCH_EPOCH_MS = Date.UTC(2026, 10, 2);
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function currentLaunchWeek(now = Date.now()): number {
  return Math.max(1, Math.floor((now - LAUNCH_EPOCH_MS) / WEEK_MS) + 1);
}

function launchWeekStartMs(week: number): number {
  return LAUNCH_EPOCH_MS + (Math.max(1, week) - 1) * WEEK_MS;
}

function weeklyCapForWeek(week: number): number {
  return week < 6 ? 15 : 20;
}

const SERVER_INSTRUCTIONS = [
  'TopSAAS is a curated SaaS and AI product directory. Launching a product on TopSAAS is free.',
  'Use search_products to explore listed products and get_submission_requirements to learn what a listing needs.',
  'To launch a product: call prepare_listing with the product URL and any details the user gives you. It reads the public homepage and returns a preview with anything missing.',
  'Show the preview to the user. Ask for changes. Wait for clear approval before you submit.',
  'Then call submit_listing with the approved details and confirmed=true. It sends the listing to the TopSAAS review queue under the connected account.',
  'Never call submit_listing without the user\'s approval. Never invent product details, and never promise a listing: the TopSAAS team reviews every submission.',
  'Use list_my_listings to check the status of the user\'s listings, and who_am_i to confirm which TopSAAS account is connected.',
  'There is no payment step. Do not ask the user to pay.',
].join(' ');

type AuthInfo = {
  userId: string;
  email: string;
  clientName: string;
  scope: string;
  tokenHash: string;
};

type ToolResult = {
  content: { type: 'text'; text: string }[];
  isError?: boolean;
};

type SiteMetadata = {
  title: string | null;
  description: string | null;
  site_name: string | null;
  image: string | null;
};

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

function hashKey(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function corsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers':
      'Content-Type, Authorization, x-api-key, Accept, Mcp-Session-Id, MCP-Protocol-Version',
    'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
  };
}

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders())) headers.set(key, value);
  if (!headers.has('Cache-Control')) headers.set('Cache-Control', 'no-store');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function siteOrigin(request: Request): string {
  const envSite = (process.env.PUBLIC_SITE_URL || process.env.SITE_URL || '').replace(/\/$/, '');
  if (envSite) return envSite;
  try {
    return new URL(request.url).origin.replace(/\/$/, '');
  } catch {
    return 'https://www.topsaas.space';
  }
}

function unauthorized(origin: string, hadToken: boolean): Response {
  const authParams = `realm="topsaas", resource_metadata="${origin}/.well-known/oauth-protected-resource"${
    hadToken ? ', error="invalid_token"' : ''
  }`;
  return new Response(
    JSON.stringify({
      jsonrpc: '2.0',
      error: { code: -32001, message: 'Sign in to TopSAAS to use this MCP server.' },
      id: null,
    }),
    {
      status: 401,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'WWW-Authenticate': `Bearer ${authParams}`,
        ...corsHeaders(),
      },
    }
  );
}

function isBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost')) return true;
  if (host === '::1' || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (host === '0.0.0.0') return true;

  const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const a = Number(v4[1]);
    const b = Number(v4[2]);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 169 && b === 254) return true;
  }
  return false;
}

function normalizeProductUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  let value = (raw || '').trim();
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return { ok: false, error: 'Add a valid product URL, like https://yourproduct.com.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'The product URL must start with http:// or https://.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Remove the user name and password from the product URL.' };
  }
  if (!parsed.hostname.includes('.')) {
    return { ok: false, error: 'The product URL must contain a full domain, like yourproduct.com.' };
  }
  if (isBlockedHost(parsed.hostname)) {
    return { ok: false, error: 'Local and private addresses are not allowed.' };
  }
  parsed.hash = '';
  const clean = parsed.toString().replace(/\/$/, '');
  return { ok: true, url: clean };
}

function canonicalCategory(raw: string | undefined | null): string | null {
  const value = (raw || '').trim().toLowerCase();
  if (!value) return null;
  const hit = SUBMISSION_CATEGORIES.find((c) => c.toLowerCase() === value);
  return hit ? String(hit) : null;
}

function canonicalPricing(raw: string | undefined | null): string | null {
  const value = (raw || '').trim().toLowerCase();
  if (!value) return null;
  const hit = PRICING_MODELS.find((p) => p.toLowerCase() === value);
  return hit || null;
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMeta(html: string): SiteMetadata {
  const metas = new Map<string, string>();
  const metaRe = /<meta\b[^>]*>/gi;
  let tag: RegExpExecArray | null;
  while ((tag = metaRe.exec(html))) {
    const chunk = tag[0];
    const keyMatch = chunk.match(/\b(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i);
    const contentMatch = chunk.match(/\bcontent\s*=\s*["']([^"']*)["']/i);
    if (keyMatch && contentMatch) {
      const key = keyMatch[1].trim().toLowerCase();
      if (!metas.has(key)) metas.set(key, decodeHtmlEntities(contentMatch[1]));
    }
  }
  const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = metas.get('og:title') || (titleTag ? decodeHtmlEntities(titleTag[1]) : '') || null;
  const description =
    metas.get('og:description') || metas.get('description') || metas.get('twitter:description') || null;
  const siteName = metas.get('og:site_name') || metas.get('application-name') || null;
  const image = metas.get('og:image') || metas.get('twitter:image') || null;
  return {
    title: title ? title.slice(0, 200) : null,
    description: description ? description.slice(0, 500) : null,
    site_name: siteName ? siteName.slice(0, 100) : null,
    image: image ? image.slice(0, 500) : null,
  };
}

async function fetchSiteMetadata(url: string): Promise<SiteMetadata | null> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(6000),
      headers: {
        Accept: 'text/html,application/xhtml+xml',
        'User-Agent': 'TopSAAS-MCP/2.0 (+https://www.topsaas.space/mcp)',
      },
    });
    if (!res.ok || !res.body) return null;
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (contentType && !contentType.includes('html') && !contentType.includes('xml')) return null;

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let html = '';
    while (html.length < 250_000) {
      const { done, value } = await reader.read();
      if (done) break;
      html += decoder.decode(value, { stream: true });
    }
    try {
      await reader.cancel();
    } catch {
      // Ignore stream cancel errors.
    }
    return extractMeta(html);
  } catch {
    return null;
  }
}

function shorten(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

function okJson(payload: unknown): ToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }] };
}

function toolError(message: string): ToolResult {
  return { isError: true, content: [{ type: 'text', text: message }] };
}

async function resolveAccessToken(client: SupabaseClient | null, token: string | null): Promise<AuthInfo | null> {
  if (!token || !client) return null;
  if (!token.startsWith('ts_at_')) return null;
  const tokenHash = hashKey(token);
  try {
    const { data, error } = await client.rpc('resolve_mcp_oauth_token', { p_token_hash: tokenHash });
    if (error) {
      console.error('MCP token lookup failed:', error.message);
      return null;
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row?.user_id || !row?.email) return null;
    return {
      userId: String(row.user_id),
      email: String(row.email),
      clientName: String(row.client_name || 'MCP client'),
      scope: String(row.scope || 'mcp'),
      tokenHash,
    };
  } catch (err) {
    console.error('MCP token lookup error:', err);
    return null;
  }
}

function tokenFromRequest(request: Request): string | null {
  const auth = request.headers.get('authorization') || '';
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

function describeListingRpcError(message: string): string {
  if (/duplicate_listing/i.test(message)) {
    return 'A TopSAAS listing for this URL already exists or is under review. Use list_my_listings to check your listings.';
  }
  if (/rate_limited/i.test(message)) {
    return `This account reached the limit of ${MAX_ACTIVE_LISTINGS_PER_HOUR} listing submissions per hour. Try again later.`;
  }
  if (/invalid_name/i.test(message)) return 'The product name must be 2 to 60 characters.';
  if (/invalid_tagline/i.test(message)) return 'The tagline must be 3 to 80 characters.';
  if (/invalid_url/i.test(message)) return 'Add a valid product URL.';
  if (/invalid_category/i.test(message)) return 'Choose a category from the list.';
  if (/description_too_long/i.test(message)) return `Keep the description at ${MAX_DESCRIPTION} characters or fewer.`;
  if (/invalid_token/i.test(message)) return 'The TopSAAS sign-in expired. Reconnect the MCP server and try again.';
  if (/launch_week_in_past/i.test(message)) {
    return 'That launch week is already over. Choose the current week or later.';
  }
  if (/launch_week_full/i.test(message)) {
    return 'That launch week is full. Choose another week or omit scheduled_launch_week to auto-assign the next open week.';
  }
  if (/founder_limit/i.test(message)) {
    return 'Free launches are limited to 1 product per founder per week. Choose another week or omit scheduled_launch_week to auto-assign the next open week.';
  }
  if (/no_open_launch_week/i.test(message)) {
    return 'No open launch week was found. Please try again later.';
  }
  if (/mcp_submit_listing|mcp_my_submissions|does not exist/i.test(message)) {
    return 'The MCP database update is not applied yet. Run migration 051 in Supabase.';
  }
  return message;
}

function createMcpServer(client: SupabaseClient | null, auth: AuthInfo, origin: string): McpServer {
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { capabilities: { tools: {} }, instructions: SERVER_INSTRUCTIONS }
  );

  server.registerTool(
    'who_am_i',
    {
      title: 'Show the connected TopSAAS account',
      description: 'Return the TopSAAS account (email) that this MCP connection is signed in to.',
      inputSchema: {},
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async () =>
      okJson({
        connected: true,
        email: auth.email,
        client: auth.clientName,
        launching: 'free',
        account_url: `${origin}/profile`,
      })
  );

  server.registerTool(
    'search_products',
    {
      title: 'Search TopSAAS products',
      description:
        'Search products listed on the TopSAAS directory. Filter by a text query and/or category. Returns real listing data and the canonical TopSAAS page URL for each product.',
      inputSchema: {
        query: z.string().max(80).optional().describe('Text to match in the product name or tagline.'),
        category: z.string().max(60).optional().describe('Exact category name, such as "AI Tools".'),
        limit: z.number().int().min(1).max(20).optional().describe('How many products to return (1-20). Default 8.'),
      },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ query, category, limit }) => {
      if (!client) return toolError('The TopSAAS database is not configured right now.');
      const take = Math.min(20, Math.max(1, limit ?? 8));
      try {
        let request = client
          .from('products')
          .select('*', { count: 'exact' })
          .order('upvotes', { ascending: false })
          .limit(take);

        const q = (query || '').replace(/[%,()*]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
        if (q) request = request.or(`name.ilike.%${q}%,tagline.ilike.%${q}%`);
        const cat = (category || '').trim().slice(0, 60);
        if (cat) request = request.ilike('category', cat);

        const { data, error, count } = await request;
        if (error) return toolError(`Could not search products: ${error.message}`);

        const products = (data || []).map((row: Record<string, any>) => {
          const slug =
            slugify(String(row.name || '')) ||
            String(row.slug || '').trim() ||
            String(row.id || '').replace(/^prod-/, '');
          return {
            id: String(row.id || ''),
            name: String(row.name || ''),
            tagline: String(row.tagline || ''),
            page_url: slug ? `${origin}/products/${encodeURIComponent(slug)}` : null,
            website_url: String(row.url || ''),
            category: String(row.category || ''),
            pricing_model: row.pricing_model || null,
            upvotes: typeof row.upvotes === 'number' ? row.upvotes : 0,
            verified: Boolean(row.verified),
          };
        });

        return okJson({
          total_matching_or_listed: typeof count === 'number' ? count : products.length,
          returned: products.length,
          products,
        });
      } catch (err) {
        return toolError(`Could not search products: ${err instanceof Error ? err.message : 'unknown error'}`);
      }
    }
  );

  server.registerTool(
    'get_submission_requirements',
    {
      title: 'Get listing requirements',
      description:
        'Get the categories, required and optional fields, field limits, and rules for submitting a product to the TopSAAS directory. Launching on TopSAAS is free.',
      inputSchema: {},
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async () =>
      okJson({
        platform: 'TopSAAS',
        free: true,
        payment_required: false,
        review: 'The TopSAAS team checks every submission by hand. Most reviews finish within a few days.',
        categories: SUBMISSION_CATEGORIES,
        required_fields: [
          { name: 'name', limit: '2 to 60 characters', note: 'The product name.' },
          {
            name: 'tagline',
            limit: '3 to 80 characters',
            note: 'One line that says what the product does and who it is for.',
          },
          { name: 'url', limit: 'Public https URL', note: 'The product homepage.' },
          { name: 'category', limit: 'One value from categories', note: 'The best fit category.' },
        ],
        optional_fields: [
          { name: 'description', limit: 'Up to 2000 characters', note: 'What it does, who it is for, key features.' },
          { name: 'pricing_model', limit: 'Free, Freemium, Paid, or Open Source' },
          { name: 'target_audience', limit: 'Up to 120 characters' },
          { name: 'founder_name', limit: 'Up to 60 characters', note: 'Public maker name. Defaults to the account name.' },
          {
            name: 'scheduled_launch_week',
            limit: `Integer, current week ${currentLaunchWeek()} or later`,
            note: 'Optional. If omitted, the earliest open week is assigned automatically.',
          },
        ],
        launch_schedule: {
          current_week: currentLaunchWeek(),
          weeks_start: 'Monday Nov 2, 2026 00:00 UTC is week 1.',
          weekly_cap: '15 launches before week 6, 20 from week 6 onward.',
          founder_limit: '1 free launch per founder per week.',
          auto_assignment:
            'When scheduled_launch_week is omitted, the earliest current/future week with room and no free launch from this founder is assigned.',
        },
        rules: [
          'Launching on TopSAAS is free. There is no payment step.',
          'One listing per product URL. A product that is already listed or under review is not added again.',
          'The agent must show the preview and wait for the user\'s approval before calling submit_listing.',
          'The listing is tied to the connected TopSAAS account email.',
          'Each account can submit up to 5 listings per hour.',
          'A launch week is required: either pass a current/future scheduled_launch_week or omit it to auto-assign the earliest open week.',
          'Weekly capacity is 15 launches before week 6 and 20 from week 6 onward. Free launches are limited to 1 product per founder per week.',
          'The TopSAAS team decides whether to list a product. A listing is not guaranteed.',
        ],
        flow: [
          '1. Call prepare_listing with the product URL and any details you have. It reads the public homepage and shows a preview.',
          '2. Show the preview to the user. Ask for changes. Wait for clear approval.',
          '3. Call submit_listing with the approved details and confirmed=true. The listing enters the review queue.',
          '4. Use list_my_listings to check the status: under_review, approved, or rejected.',
        ],
      })
  );

  server.registerTool(
    'prepare_listing',
    {
      title: 'Preview a TopSAAS listing',
      description:
        'Build a preview of a new TopSAAS listing from the product URL and the details supplied. Reads the public homepage title and description to fill gaps. Nothing is saved. Show the preview to the user and wait for their approval before calling submit_listing.',
      inputSchema: {
        product_url: z.string().min(4).max(500).describe('The public product homepage URL.'),
        name: z.string().max(120).optional().describe('Product name (2 to 60 characters).'),
        tagline: z.string().max(200).optional().describe('One-line tagline (3 to 80 characters).'),
        description: z.string().max(4000).optional().describe('Full description (up to 2000 characters).'),
        category: z.string().max(60).optional().describe('One category from get_submission_requirements.'),
        pricing_model: z.string().max(30).optional().describe('Free, Freemium, Paid, or Open Source.'),
        target_audience: z.string().max(200).optional().describe('Who the product is for (up to 120 characters).'),
        founder_name: z.string().max(120).optional().describe('Public maker name (up to 60 characters).'),
        scheduled_launch_week: z
          .number()
          .int()
          .min(1)
          .max(200)
          .optional()
          .describe('Optional launch week number (current week or later). Omit to auto-assign the earliest open week.'),
      },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async (args) => {
      const urlCheck = normalizeProductUrl(args.product_url);
      if ('error' in urlCheck) return toolError(urlCheck.error);
      const url = urlCheck.url;

      const site = await fetchSiteMetadata(url);

      const name = (args.name || site?.title || site?.site_name || '').trim();
      const taglineSource = (args.tagline || site?.description || '').trim();
      const tagline = taglineSource ? shorten(taglineSource, 80) : '';
      const categoryRaw = (args.category || '').trim();
      const category = canonicalCategory(categoryRaw);
      const pricingRaw = (args.pricing_model || '').trim();
      const pricing = canonicalPricing(pricingRaw);
      const description = (args.description || '').trim();
      const targetAudience = (args.target_audience || '').trim();
      const founderName = (args.founder_name || '').trim();
      const requestedWeek = args.scheduled_launch_week ?? null;
      const nowWeek = currentLaunchWeek();

      const missing: string[] = [];
      if (!name) missing.push('name: product name (2 to 60 characters).');
      else if (name.length < 2 || name.length > 60) missing.push('name: must be 2 to 60 characters.');
      if (!tagline) missing.push('tagline: one line, 3 to 80 characters.');
      else if (tagline.length < 3 || tagline.length > 80) missing.push('tagline: must be 3 to 80 characters.');
      if (!categoryRaw) {
        missing.push('category: choose one category from the list.');
      } else if (!category) {
        missing.push(`category: "${categoryRaw}" is not in the list. Choose one of the categories.`);
      }
      if (description.length > MAX_DESCRIPTION) {
        missing.push(`description: must be ${MAX_DESCRIPTION} characters or fewer.`);
      }
      if (pricingRaw && !pricing) {
        missing.push('pricing_model: use Free, Freemium, Paid, or Open Source.');
      }
      if (targetAudience.length > 120) missing.push('target_audience: must be 120 characters or fewer.');
      if (founderName.length > 60) missing.push('founder_name: must be 60 characters or fewer.');
      if (requestedWeek !== null && requestedWeek < nowWeek) {
        missing.push(
          `scheduled_launch_week: week ${requestedWeek} is in the past. Use week ${nowWeek} or later, or omit it to auto-assign.`
        );
      }

      return okJson({
        saved: false,
        ready_to_submit: missing.length === 0,
        preview: {
          name: name ? shorten(name, 60) : null,
          tagline: tagline || null,
          url,
          category: category || categoryRaw || null,
          description: description || null,
          pricing_model: pricing || pricingRaw || null,
          target_audience: targetAudience || null,
          founder_name: founderName || null,
          scheduled_launch_week: requestedWeek,
          scheduled_launch_date: requestedWeek ? launchWeekStartMs(requestedWeek) : null,
          launch_assignment: requestedWeek
            ? `Week ${requestedWeek} (cap ${weeklyCapForWeek(requestedWeek)})`
            : 'Auto-assign the earliest open week on submit',
        },
        current_launch_week: nowWeek,
        launch_rules: {
          weekly_cap: '15 before week 6; 20 from week 6 onward',
          founder_limit: '1 free launch per founder per week',
          past_weeks_allowed: false,
        },
        scraped_from_site: site,
        missing,
        next_step: missing.length
          ? 'Fill the missing fields. You can ask the user for details the site does not show. Then show the finished preview and wait for approval.'
          : 'Show this preview to the user. Ask for changes and get clear approval. Then call submit_listing with the same details and confirmed=true.',
      });
    }
  );

  server.registerTool(
    'submit_listing',
    {
      title: 'Submit a TopSAAS listing for review',
      description:
        'Submit the approved listing to the TopSAAS review queue. Launching is free. Call this only after the user has seen the preview and approved it, with confirmed=true.',
      inputSchema: {
        product_url: z.string().min(4).max(500).describe('The public product homepage URL.'),
        name: z.string().min(1).max(120).describe('Product name (2 to 60 characters).'),
        tagline: z.string().min(1).max(200).describe('One-line tagline (3 to 80 characters).'),
        category: z.string().min(1).max(60).describe('One category from get_submission_requirements.'),
        description: z.string().max(4000).optional().describe('Full description (up to 2000 characters).'),
        pricing_model: z.string().max(30).optional().describe('Free, Freemium, Paid, or Open Source.'),
        target_audience: z.string().max(200).optional().describe('Who the product is for (up to 120 characters).'),
        founder_name: z.string().max(120).optional().describe('Public maker name (up to 60 characters).'),
        scheduled_launch_week: z
          .number()
          .int()
          .min(1)
          .max(200)
          .optional()
          .describe('Optional launch week number (current week or later). Omit to auto-assign the earliest open week.'),
        confirmed: z
          .boolean()
          .describe('Set to true only after the user saw the preview and approved the listing.'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async (args) => {
      if (!client) return toolError('The TopSAAS database is not configured right now.');
      if (args.confirmed !== true) {
        return toolError(
          'Show the finished preview to the user and wait for their approval. Then call submit_listing again with confirmed=true.'
        );
      }

      const urlCheck = normalizeProductUrl(args.product_url);
      if ('error' in urlCheck) return toolError(urlCheck.error);
      const url = urlCheck.url;

      const name = args.name.trim();
      const tagline = args.tagline.trim();
      const category = canonicalCategory(args.category);
      const description = (args.description || '').trim();
      const pricingRaw = (args.pricing_model || '').trim();
      const pricing = canonicalPricing(pricingRaw);
      const targetAudience = (args.target_audience || '').trim();
      const founderName = (args.founder_name || '').trim();

      if (name.length < 2 || name.length > 60) return toolError('The product name must be 2 to 60 characters.');
      if (tagline.length < 3 || tagline.length > 80) return toolError('The tagline must be 3 to 80 characters.');
      if (!category) {
        return toolError(
          `Choose a category from this list: ${SUBMISSION_CATEGORIES.join(', ')}.`
        );
      }
      if (description.length > MAX_DESCRIPTION) {
        return toolError(`Keep the description at ${MAX_DESCRIPTION} characters or fewer.`);
      }
      if (pricingRaw && !pricing) return toolError('pricing_model must be Free, Freemium, Paid, or Open Source.');
      if (targetAudience.length > 120) return toolError('Keep target_audience at 120 characters or fewer.');
      if (founderName.length > 60) return toolError('Keep founder_name at 60 characters or fewer.');
      const requestedWeek = args.scheduled_launch_week ?? null;
      if (requestedWeek !== null && requestedWeek < currentLaunchWeek()) {
        return toolError(
          `That launch week is already over. Choose week ${currentLaunchWeek()} or later, or omit scheduled_launch_week to auto-assign the earliest open week.`
        );
      }

      const host = new URL(url).hostname;
      const logoUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
      const listingId = `sub-${randomUUID()}`;

      try {
        const { data, error } = await client.rpc('mcp_submit_listing', {
          p_token_hash: auth.tokenHash,
          p_id: listingId,
          p_name: name,
          p_tagline: tagline,
          p_url: url,
          p_category: category,
          p_description: description || null,
          p_pricing_model: pricing || null,
          p_target_audience: targetAudience || null,
          p_creator_name: founderName || null,
          p_logo_url: logoUrl,
          p_scheduled_launch_week: requestedWeek,
        });
        if (error) {
          console.error('MCP submit_listing failed:', error.message);
          return toolError(describeListingRpcError(error.message));
        }
        const row = Array.isArray(data) ? data[0] : data;
        const scheduledWeek =
          row?.scheduled_launch_week != null ? Number(row.scheduled_launch_week) : requestedWeek;
        const scheduledDate =
          row?.scheduled_launch_date != null ? Number(row.scheduled_launch_date) : null;
        const autoAssigned = requestedWeek === null && scheduledWeek !== null;
        return okJson({
          ok: true,
          listing_id: String(row?.id || listingId),
          status: 'under_review',
          name,
          url,
          category,
          price: 'Free',
          submitted_at: row?.submitted_at ?? Date.now(),
          scheduled_launch_week: scheduledWeek,
          scheduled_launch_date: scheduledDate,
          scheduled_launch_week_start: scheduledDate ? new Date(scheduledDate).toISOString() : null,
          launch_assignment: autoAssigned
            ? `Auto-assigned to launch week ${scheduledWeek} (the earliest open week).`
            : scheduledWeek
              ? `Scheduled for launch week ${scheduledWeek}.`
              : null,
          account_url: `${origin}/profile`,
          message:
            'Sent to the TopSAAS review queue. The TopSAAS team checks every submission. The user gets an email when the listing goes live. No payment is needed.',
        });
      } catch (err) {
        return toolError(`Could not submit the listing: ${err instanceof Error ? err.message : 'unknown error'}`);
      }
    }
  );

  server.registerTool(
    'list_my_listings',
    {
      title: 'List your TopSAAS listings',
      description:
        'List the TopSAAS listings tied to the connected account, newest first. Shows status: under_review, approved, or rejected, plus any rejection reason. Optionally filter by listing_id.',
      inputSchema: {
        listing_id: z.string().max(80).optional().describe('Optional listing id returned by submit_listing.'),
      },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ listing_id }) => {
      if (!client) return toolError('The TopSAAS database is not configured right now.');
      try {
        const { data, error } = await client.rpc('mcp_my_submissions', { p_token_hash: auth.tokenHash });
        if (error) {
          console.error('MCP list_my_listings failed:', error.message);
          return toolError(describeListingRpcError(error.message));
        }
        const wantedId = (listing_id || '').trim();
        const rows = (Array.isArray(data) ? data : []).filter(
          (row: Record<string, any>) => !wantedId || String(row.id) === wantedId
        );
        const statusText: Record<string, string> = {
          under_review: 'In the review queue. The TopSAAS team checks it by hand.',
          approved: 'Live on TopSAAS.',
          rejected: 'Not accepted. See the rejection reason.',
        };
        const listings = rows.map((row: Record<string, any>) => ({
          listing_id: String(row.id || ''),
          name: row.name || null,
          url: row.url || null,
          tagline: row.tagline || null,
          category: row.category || null,
          status: row.status,
          status_note: statusText[String(row.status)] || '',
          scheduled_launch_week:
            row.scheduled_launch_week != null ? Number(row.scheduled_launch_week) : null,
          scheduled_launch_date:
            row.scheduled_launch_date != null ? Number(row.scheduled_launch_date) : null,
          submitted_at: row.submitted_at != null ? Number(row.submitted_at) : null,
          reviewed_at: row.reviewed_at != null ? Number(row.reviewed_at) : null,
          rejection_reason: row.rejection_reason || null,
        }));
        return okJson({
          email: auth.email,
          count: listings.length,
          listings,
          account_url: `${origin}/profile`,
        });
      } catch (err) {
        return toolError(`Could not load listings: ${err instanceof Error ? err.message : 'unknown error'}`);
      }
    }
  );

  return server;
}

export async function handleMcpRequest(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }

  const origin = siteOrigin(request);
  const token = tokenFromRequest(request);
  if (!token) return unauthorized(origin, false);

  const client = getSupabase();
  if (!client) {
    return new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        error: { code: -32002, message: 'The TopSAAS database is not configured right now.' },
        id: null,
      }),
      { status: 503, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...corsHeaders() } }
    );
  }

  const auth = await resolveAccessToken(client, token);
  if (!auth) return unauthorized(origin, true);

  const server = createMcpServer(client, auth, origin);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  const response = await transport.handleRequest(request);
  return withCors(response);
}

async function readNodeBody(req: any): Promise<string | undefined> {
  if (req.body === undefined || req.body === null) {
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
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  try {
    return JSON.stringify(req.body);
  } catch {
    return undefined;
  }
}

async function toWebRequest(req: any): Promise<Request> {
  const forwardedProto = String(req.headers?.['x-forwarded-proto'] || '').split(',')[0].trim();
  const forwardedHost = String(req.headers?.['x-forwarded-host'] || '').split(',')[0].trim();
  const host = forwardedHost || req.headers?.host || 'localhost:3000';
  const proto = forwardedProto || (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  const url = `${proto}://${host}${req.url || '/api/mcp'}`;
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
    const response = await handleMcpRequest(request);
    res.statusCode = response.status;
    response.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'HEAD' || response.status === 204) {
      res.end();
      return;
    }
    const text = await response.text();
    res.end(text);
  } catch (err) {
    console.error('MCP handler error:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'Internal server error' },
        id: null,
      })
    );
  }
}
