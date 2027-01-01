import { createClient } from '@supabase/supabase-js';

// Safe URL validator to prevent open-redirect vulnerabilities
function sanitizeTargetUrl(urlStr: string): URL | null {
  if (!urlStr || typeof urlStr !== 'string') return null;
  let trimmed = urlStr.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface ReferralResolveInput {
  rawUrl?: string;
  slug?: string;
  productId?: string;
  campaign?: string;
  refTag?: string;
  supabaseUrl?: string;
  supabaseKey?: string;
}

export async function resolveReferralRedirect(
  input: ReferralResolveInput
): Promise<{ location: string; resolvedProductId: string; isFallback: boolean }> {
  const rawUrl = input.rawUrl || '';
  const slug = input.slug || '';
  const productId = input.productId || '';
  const campaign = input.campaign || 'topsaas_listing';
  const refTag = input.refTag || 'topsaas';
  const supabaseUrl = input.supabaseUrl || '';
  const supabaseKey = input.supabaseKey || '';

  let destinationUrl: URL | null = null;
  let resolvedProductId = productId;

  if (rawUrl) {
    destinationUrl = sanitizeTargetUrl(rawUrl);
  }

  if (!destinationUrl && (slug || productId)) {
    const targetIdentifier = slug || productId;
    if (supabaseUrl && supabaseKey && supabaseUrl !== 'https://placeholder.supabase.co') {
      try {
        const supabase = createClient(supabaseUrl, supabaseKey);
        const altId = targetIdentifier.startsWith('prod-')
          ? targetIdentifier.replace(/^prod-/, '')
          : `prod-${targetIdentifier}`;

        const { data } = await supabase
          .from('products')
          .select('id, url, name')
          .or(`id.eq.${targetIdentifier},id.eq.${altId},name.ilike.${targetIdentifier}`)
          .maybeSingle();

        if (data?.url) {
          destinationUrl = sanitizeTargetUrl(data.url);
          if (data.id) resolvedProductId = data.id;
        }
      } catch (err) {
        console.error('Error resolving product in /r:', err);
      }
    }
  }

  if (!destinationUrl) {
    return {
      location: 'https://www.topsaas.space/',
      resolvedProductId: '',
      isFallback: true,
    };
  }

  if (!destinationUrl.searchParams.has('ref')) {
    destinationUrl.searchParams.set('ref', refTag);
  }
  if (!destinationUrl.searchParams.has('utm_source')) {
    destinationUrl.searchParams.set('utm_source', 'topsaas');
  }
  if (!destinationUrl.searchParams.has('utm_medium')) {
    destinationUrl.searchParams.set('utm_medium', 'directory');
  }
  if (!destinationUrl.searchParams.has('utm_campaign')) {
    destinationUrl.searchParams.set('utm_campaign', campaign);
  }

  return {
    location: destinationUrl.toString(),
    resolvedProductId,
    isFallback: false,
  };
}

export async function recordReferralClick(
  productId: string,
  supabaseUrl: string,
  supabaseKey: string
): Promise<void> {
  // Sponsor clicks (spn_...) are tracked in the sponsors table, not products.
  if (
    !productId ||
    productId.startsWith('spn_') ||
    !supabaseUrl ||
    !supabaseKey ||
    supabaseUrl === 'https://placeholder.supabase.co'
  ) {
    return;
  }
  try {
    const supabase = createClient(supabaseUrl, supabaseKey);
    await supabase.rpc('increment_product_clicks', { p_product_id: productId });
  } catch {
    // Non-blocking — never delay redirect
  }
}

export default async function handler(req: any, res: any) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  const supabaseUrl =
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    '';
  const supabaseKey =
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    '';

  const resolved = await resolveReferralRedirect({
    rawUrl: (req.query?.url as string) || '',
    slug: (req.query?.slug as string) || '',
    productId: (req.query?.id as string) || (req.query?.productId as string) || '',
    campaign: (req.query?.campaign as string) || 'topsaas_listing',
    refTag: (req.query?.ref as string) || 'topsaas',
    supabaseUrl,
    supabaseKey,
  });

  if (resolved.isFallback) {
    res.setHeader('Location', resolved.location);
    res.statusCode = 302;
    return res.end();
  }

  if (resolved.resolvedProductId) {
    recordReferralClick(resolved.resolvedProductId, supabaseUrl, supabaseKey).catch(() => {});
  }

  res.setHeader('Location', resolved.location);
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.statusCode = 302;
  return res.end();
}

