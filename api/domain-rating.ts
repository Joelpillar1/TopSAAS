// Real Ahrefs Domain Rating (DR) lookup via the official Ahrefs API v3.
// Set AHREFS_API_KEY in your deployment environment variables to enable live DR.
// Endpoint docs: https://docs.ahrefs.com/docs/api/site-explorer/operations/list-domain-rating

type ApiRequest = {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
};

type ApiResponse = {
  status: (code: number) => ApiResponse;
  setHeader: (name: string, value: string) => void;
  json: (body: unknown) => void;
  end: () => void;
};

function normalizeDomain(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const host = new URL(withScheme).hostname.replace(/^www\./, '');
    if (!host || !host.includes('.')) return null;
    return host;
  } catch {
    return null;
  }
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const rawTarget = Array.isArray(req.query?.domain) ? req.query?.domain[0] : req.query?.domain;
  const domain = rawTarget ? normalizeDomain(String(rawTarget)) : null;

  if (!domain) {
    res.status(400).json({ error: 'A valid domain query parameter is required.' });
    return;
  }

  const apiKey = process.env.AHREFS_API_KEY?.trim();
  if (!apiKey) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      configured: false,
      domain,
      dr: null,
      ahrefsRank: null,
      source: null,
      message: 'AHREFS_API_KEY is not configured yet.',
    });
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const url = `https://api.ahrefs.com/v3/site-explorer/domain-rating?target=${encodeURIComponent(domain)}&date=${today}`;

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      res.status(response.status).json({
        configured: true,
        domain,
        dr: null,
        ahrefsRank: null,
        source: 'ahrefs',
        error: `Ahrefs API returned ${response.status}`,
        details: errorText.slice(0, 300),
      });
      return;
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

    // Cache valid DR readings at the edge for 24 hours to conserve API units.
    res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=3600');
    res.status(200).json({
      configured: true,
      domain,
      dr,
      ahrefsRank,
      source: 'ahrefs',
      checkedAt: new Date().toISOString(),
    });
  } catch (err) {
    res.status(502).json({
      configured: true,
      domain,
      dr: null,
      ahrefsRank: null,
      source: 'ahrefs',
      error: err instanceof Error ? err.message : 'Failed to reach Ahrefs API',
    });
  }
}
