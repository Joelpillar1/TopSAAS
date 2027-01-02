import { createClient } from '@supabase/supabase-js';

// ---------------------------------------------------------------------------
// Inline badge-SVG generation — zero client / Node.js dependencies
// ---------------------------------------------------------------------------

export type BadgeStyle = 'featured' | 'classic' | 'rank' | 'winner';
export type BadgeTheme = 'light' | 'dark';

export function generateBadgeSvg(
  rank: number,
  style: BadgeStyle,
  theme: BadgeTheme,
  week?: number
): string {
  const safeRank = Number.isFinite(rank) && rank >= 1 ? Math.min(999, Math.round(rank)) : 1;
  const safeWeek = week && Number.isFinite(week) && week >= 1 ? Math.min(999, Math.round(week)) : undefined;
  const isDark = theme === 'dark';
  const isWinner = style === 'winner';
  const width = isWinner ? 268 : 250;
  const height = 54;
  const rx = 14;

  const bgColor = isDark ? '#161616' : '#ffffff';
  const borderColor = isDark ? '#333338' : '#e2e8f0';
  const brandTextColor = isDark ? '#ffffff' : '#161616';

  // Accent palette: medal tones for weekly winners, mint brand accent for standard badges
  let accentPrimary = isDark ? '#66cc88' : '#47b46e';
  let accentRing = isDark ? '#79d79f' : '#66cc88';
  let gradStart = isDark ? '#79d79f' : '#66cc88';
  let gradEnd = isDark ? '#47b46e' : '#369359';
  let accentLightBg = isDark ? 'rgba(102, 204, 136, 0.16)' : '#effbf3';
  let subtextColor = isDark ? '#79d79f' : '#369359';
  let emblemIconColor = '#161616';

  if (isWinner) {
    if (safeRank === 1) {
      accentPrimary = isDark ? '#fbbf24' : '#d97706';
      accentRing = isDark ? '#fcd34d' : '#f59e0b';
      gradStart = '#fcd34d';
      gradEnd = '#d97706';
      accentLightBg = isDark ? 'rgba(251, 191, 36, 0.16)' : '#fffbeb';
      subtextColor = isDark ? '#fcd34d' : '#b45309';
    } else if (safeRank === 2) {
      accentPrimary = isDark ? '#cbd5e1' : '#475569';
      accentRing = isDark ? '#e2e8f0' : '#94a3b8';
      gradStart = '#e2e8f0';
      gradEnd = '#94a3b8';
      accentLightBg = isDark ? 'rgba(203, 213, 225, 0.16)' : '#f8fafc';
      subtextColor = isDark ? '#cbd5e1' : '#475569';
    } else if (safeRank === 3) {
      accentPrimary = isDark ? '#fb923c' : '#c2410c';
      accentRing = isDark ? '#fdba74' : '#ea580c';
      gradStart = '#fdba74';
      gradEnd = '#c2410c';
      accentLightBg = isDark ? 'rgba(251, 146, 60, 0.16)' : '#fff7ed';
      subtextColor = isDark ? '#fdba74' : '#c2410c';
    } else {
      accentPrimary = isDark ? '#60a5fa' : '#2563eb';
      accentRing = isDark ? '#93c5fd' : '#3b82f6';
      gradStart = '#60a5fa';
      gradEnd = '#2563eb';
      accentLightBg = isDark ? 'rgba(59, 130, 246, 0.16)' : '#eff6ff';
      subtextColor = isDark ? '#93c5fd' : '#1d4ed8';
      emblemIconColor = '#ffffff';
    }
  }

  const shadowColor = isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.06)';

  let subtitle = 'FEATURED ON';
  if (style === 'rank') {
    subtitle = `RANKED #${safeRank} ON`;
  } else if (isWinner) {
    subtitle = safeWeek
      ? `WEEK ${safeWeek} · #${safeRank} WINNER`
      : `#${safeRank} PRODUCT OF THE WEEK`;
  }

  let rightContent = '';
  if (style === 'rank' || isWinner) {
    const rightX = width - 52;
    rightContent = `<g transform="translate(${rightX}, 10)"><rect width="38" height="34" rx="8" fill="${accentLightBg}" stroke="${accentPrimary}" stroke-width="1.5"/><path d="M 13 18 L 19 12.5 L 25 18" fill="none" stroke="${accentPrimary}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><text x="19" y="30" fill="${accentPrimary}" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif" font-size="10" font-weight="900" text-anchor="middle">#${safeRank}</text></g>`;
  } else if (style === 'featured') {
    rightContent = `<g transform="translate(202, 10)"><rect width="34" height="34" rx="8" fill="${accentLightBg}" stroke="${accentPrimary}" stroke-width="1.5"/><path d="M 12 20.5 L 17 14.5 L 22 20.5" fill="none" stroke="${accentPrimary}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  }

  const textX = 58;
  const brandFontSize = style === 'classic' ? '21' : '20';
  const subFontSize = isWinner ? '8' : '8.5';
  const subLetterSpacing = isWinner ? '1.1px' : '1.8px';
  const filterId = `s${style}${theme}${safeRank}`;
  const gradId = `g${style}${theme}${safeRank}`;
  const ariaLabel = isWinner
    ? `Ranked #${safeRank} Product of the Week on TopSAAS`
    : 'Featured on TopSAAS';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${ariaLabel}">
<defs>
<filter id="${filterId}" x="-5%" y="-10%" width="110%" height="130%"><feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="${shadowColor}"/></filter>
<linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${gradStart}"/><stop offset="100%" stop-color="${gradEnd}"/></linearGradient>
</defs>
<rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="${rx}" fill="${bgColor}" stroke="${borderColor}" stroke-width="1.5" filter="url(#${filterId})"/>
<g transform="translate(13, 9)">
<circle cx="18" cy="18" r="17.25" fill="none" stroke="${accentRing}" stroke-width="1.5"/>
<circle cx="18" cy="18" r="14.5" fill="url(#${gradId})"/>
<g transform="translate(10, 10) scale(0.67)">
<path d="M 6 9 H 4.5 C 3.1 9 2 7.9 2 6.5 C 2 5.1 3.1 4 4.5 4 H 6" fill="none" stroke="${emblemIconColor}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M 18 9 H 19.5 C 20.9 9 22 7.9 22 6.5 C 22 5.1 20.9 4 19.5 4 H 18" fill="none" stroke="${emblemIconColor}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M 4 22 H 20" stroke="${emblemIconColor}" stroke-width="2.4" stroke-linecap="round"/>
<path d="M 10 14.66 V 17 C 10 17.55 9.53 17.98 9.03 18.21 C 7.85 18.75 7 20.24 7 22" fill="none" stroke="${emblemIconColor}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M 14 14.66 V 17 C 14 17.55 14.47 17.98 14.97 18.21 C 16.15 18.75 17 20.24 17 22" fill="none" stroke="${emblemIconColor}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M 18 2 H 6 V 9 C 6 12.3 8.7 15 12 15 C 15.3 15 18 12.3 18 9 V 2 Z" fill="${emblemIconColor}" stroke="${emblemIconColor}" stroke-width="1.6" stroke-linejoin="round"/>
<circle cx="12" cy="7" r="1.5" fill="${gradStart}"/>
</g>
</g>
<g transform="translate(${textX}, 0)">
<text x="0" y="21" fill="${subtextColor}" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif" font-size="${subFontSize}" font-weight="800" letter-spacing="${subLetterSpacing}">${subtitle}</text>
<text x="0" y="41" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif" font-size="${brandFontSize}" font-weight="900" letter-spacing="-0.6px"><tspan fill="${brandTextColor}">Top</tspan><tspan fill="${accentPrimary}">SAAS</tspan></text>
</g>
${rightContent}
</svg>`;
}

// ---------------------------------------------------------------------------
// Vercel Serverless Handler — uses only standard Request / Response APIs
// ---------------------------------------------------------------------------

export async function fetchBadgeRank(
  productId: string,
  supabaseUrl: string,
  supabaseKey: string
): Promise<number> {
  let rank = 1;
  if (supabaseUrl && supabaseKey && supabaseUrl !== 'https://placeholder.supabase.co') {
    try {
      const supabase = createClient(supabaseUrl, supabaseKey);
      const cleanId = productId.trim();
      const altId = cleanId.startsWith('prod-') ? cleanId.replace(/^prod-/, '') : `prod-${cleanId}`;
      const { data } = await supabase
        .from('products')
        .select('rank')
        .or(`slug.eq.${cleanId},id.eq.${cleanId},id.eq.${altId},name.ilike.${cleanId}`)
        .limit(1)
        .maybeSingle();
      if (data?.rank) rank = data.rank;
    } catch {
      // Serve default badge — still valid
    }
  }
  return rank;
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  // Extract product id from path: /badge/<id> → slug = ["<id>"]
  const slug: string[] = Array.isArray(req.query?.slug)
    ? req.query.slug
    : typeof req.query?.slug === 'string'
    ? [req.query.slug]
    : [];
  const productId = decodeURIComponent(slug.filter(Boolean).join('/'));

  if (!productId) {
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
    res.statusCode = 200;
    return res.end(generateBadgeSvg(1, 'featured', 'light'));
  }

  // Query params
  const style: BadgeStyle = ((req.query?.style as string) || 'featured') as BadgeStyle;
  const theme: BadgeTheme = ((req.query?.theme as string) || 'light') as BadgeTheme;
  const rankParam = Number(req.query?.rank);
  const weekParam = Number(req.query?.week);
  const week = Number.isInteger(weekParam) && weekParam >= 1 && weekParam <= 999 ? weekParam : undefined;

  let rank: number;
  if (Number.isInteger(rankParam) && rankParam >= 1 && rankParam <= 999) {
    rank = rankParam;
  } else {
    // Fetch product rank from Supabase (fall back to rank 1)
    const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
    rank = await fetchBadgeRank(productId, supabaseUrl, supabaseKey);
  }

  const svg = generateBadgeSvg(rank, style, theme, week);
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.statusCode = 200;
  return res.end(svg);
}
