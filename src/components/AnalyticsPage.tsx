import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronUp,
  Copy,
  Eye,
  Hash,
  MessageSquare,
  MousePointerClick,
  Rocket,
  Share2,
  TrendingUp,
} from 'lucide-react';
import { User } from '@supabase/supabase-js';
import { Product, Sponsor } from '../types';
import {
  AreaSparkline,
  DualAxisChart,
  DualAxisPoint,
  KpiTile,
  MiniBars,
  MiniPoint,
  RankBar,
} from './AnalyticsCharts';
import { ProductLogo } from './ProductLogo';
import { getWebsiteFavicon } from '../utils/logo';
import { playSound } from '../utils/sound';
import { getWeekByNumber, getWeekInfo, formatWeekDateRange } from '../utils/weeks';
import { supabase } from '../utils/supabase';
import {
  fetchClickEvents,
  fetchProductViewCount,
  fetchUpvoteEvents,
  fetchViewEvents,
  isSponsorOnlyProduct,
} from '../utils/db';
import type { ClickEvent, UpvoteEvent, ViewEvent } from '../utils/db';

interface AnalyticsPageProps {
  user: User | null;
  ownedProducts: Product[];
  allProducts: Product[];
  commentCounts: Record<string, number>;
  sponsors: Sponsor[];
  isPaidProduct: (product: Product) => boolean;
  onOpenSignIn: () => void;
  onOpenPricing: () => void;
  onOpenSubmit: () => void;
  onOpenDirectorySubmission?: () => void;
  onOpenProduct?: (product: Product) => void;
  onShareProduct?: (product: Product) => void;
  soundEnabled: boolean;
}

type AnalyticsPeriod = 'daily' | 'weekly';

const PERIOD_OPTIONS: { id: AnalyticsPeriod; label: string }[] = [
  { id: 'daily', label: '30d' },
  { id: 'weekly', label: '8w' },
];

const DAY_MS = 86400000;

const normalizeId = (id: string) => id.replace(/^prod-/, '');

interface TimeBucket {
  start: number;
  end: number;
  shortLabel: string;
  tooltipLabel: string;
}

/** Daily buckets cover the last 30 days; weekly buckets cover the last 8 weeks. */
function buildBuckets(period: AnalyticsPeriod): TimeBucket[] {
  const count = period === 'daily' ? 30 : 8;
  const step = period === 'daily' ? DAY_MS : 7 * DAY_MS;
  const now = new Date();
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const fmtDay = (ts: number) =>
    new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return Array.from({ length: count }, (_, i) => {
    const end = endOfToday - (count - 1 - i) * step;
    const start = end - step;
    const label = fmtDay(start);
    return {
      start,
      end,
      shortLabel: label,
      tooltipLabel: period === 'weekly' ? `Week of ${label}` : label,
    };
  });
}

function countInBuckets(timestamps: number[], buckets: TimeBucket[]): number[] {
  const counts = buckets.map(() => 0);
  timestamps.forEach((ts) => {
    const idx = buckets.findIndex((b) => ts >= b.start && ts < b.end);
    if (idx >= 0) counts[idx] += 1;
  });
  return counts;
}

const PeriodToggle: React.FC<{
  value: AnalyticsPeriod;
  onChange: (period: AnalyticsPeriod) => void;
}> = ({ value, onChange }) => (
  <div className="inline-flex shrink-0 items-center rounded-lg border border-neutral-200/90 bg-neutral-100/80 p-0.5">
    {PERIOD_OPTIONS.map((option) => (
      <button
        key={option.id}
        type="button"
        onClick={() => onChange(option.id)}
        className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
          value === option.id
            ? 'bg-surface text-neutral-950 shadow-2xs'
            : 'text-neutral-500 hover:text-neutral-900'
        }`}
      >
        {option.label}
      </button>
    ))}
  </div>
);

const STATUS_META: Record<
  Sponsor['status'],
  { label: string; dot: string; badge: string; priority: number }
> = {
  active: {
    label: 'Active',
    dot: 'bg-emerald-500',
    badge: 'text-emerald-700 bg-emerald-50 border-emerald-200/80',
    priority: 0,
  },
  paused: {
    label: 'Paused',
    dot: 'bg-amber-500',
    badge: 'text-amber-700 bg-amber-50 border-amber-200/80',
    priority: 1,
  },
  expired: {
    label: 'Expired',
    dot: 'bg-neutral-400',
    badge: 'text-neutral-500 bg-neutral-100 border-neutral-200/80',
    priority: 2,
  },
  ended: {
    label: 'Ended',
    dot: 'bg-neutral-400',
    badge: 'text-neutral-500 bg-neutral-100 border-neutral-200/80',
    priority: 3,
  },
};

function formatSponsorPlan(tier: Sponsor['tier']): string {
  switch (tier) {
    case '1mo':
      return 'Monthly';
    case '3mo':
      return 'Quarterly';
    case '1yr':
      return 'Annual';
    case 'paid':
      return 'Weekly';
    case 'trial':
      return 'Trial';
    default:
      return 'Sponsor';
  }
}

const formatDate = (ts: number) =>
  new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

const sponsorHref = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({
  user,
  ownedProducts,
  allProducts,
  commentCounts,
  sponsors,
  isPaidProduct,
  onOpenSignIn,
  onOpenPricing,
  onOpenSubmit,
  onOpenDirectorySubmission,
  onOpenProduct,
  onShareProduct,
  soundEnabled,
}) => {
  const [extraOwnedIds, setExtraOwnedIds] = useState<string[]>([]);
  const [clickEvents, setClickEvents] = useState<ClickEvent[]>([]);
  const [upvoteEvents, setUpvoteEvents] = useState<UpvoteEvent[]>([]);
  const [viewEvents, setViewEvents] = useState<ViewEvent[]>([]);
  const [viewTotalsById, setViewTotalsById] = useState<Record<string, number>>({});
  const [copiedSponsorId, setCopiedSponsorId] = useState<string | null>(null);

  // Also check user's own submissions directly (covers launches matched by backer_email when loaded via edge cache)
  useEffect(() => {
    if (!user) {
      setExtraOwnedIds([]);
      return;
    }
    let alive = true;
    const email = user.email?.trim().toLowerCase();
    const filter = email
      ? `submitted_by.eq.${user.id},backer_email.ilike.${email}`
      : `submitted_by.eq.${user.id}`;
    Promise.resolve(
      supabase
        .from('submissions')
        .select('id')
        .or(filter)
    )
      .then(({ data }) => {
        if (!alive || !Array.isArray(data)) return;
        const ids: string[] = [];
        for (const row of data) {
          const id = String((row as { id?: string }).id || '').trim();
          if (id) {
            ids.push(id, `prod-${id.replace(/^prod-/, '')}`);
          }
        }
        setExtraOwnedIds(ids);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user]);

  const resolvedOwnedProducts = useMemo(() => {
    if (extraOwnedIds.length === 0) return ownedProducts;
    const ownedSet = new Set(ownedProducts.map((p) => p.id));
    const extraSet = new Set(extraOwnedIds);
    const additions = allProducts.filter((p) => {
      if (isSponsorOnlyProduct(p) || ownedSet.has(p.id)) return false;
      return extraSet.has(p.id) || extraSet.has(normalizeId(p.id));
    });
    return additions.length > 0 ? [...ownedProducts, ...additions] : ownedProducts;
  }, [ownedProducts, allProducts, extraOwnedIds]);

  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    resolvedOwnedProducts[0]?.id ?? null
  );
  const [period, setPeriod] = useState<AnalyticsPeriod>('daily');

  useEffect(() => {
    if (resolvedOwnedProducts.length === 0) {
      setSelectedProductId(null);
      return;
    }
    if (!selectedProductId || !resolvedOwnedProducts.some((p) => p.id === selectedProductId)) {
      setSelectedProductId(resolvedOwnedProducts[0].id);
    }
  }, [resolvedOwnedProducts, selectedProductId]);

  const ownedProductIdsKey = useMemo(
    () => resolvedOwnedProducts.map((p) => p.id).sort().join(','),
    [resolvedOwnedProducts]
  );

  useEffect(() => {
    if (!user || resolvedOwnedProducts.length === 0) return;
    let alive = true;
    const ids = resolvedOwnedProducts.map((p) => p.id);
    Promise.all([
      fetchClickEvents(ids),
      fetchUpvoteEvents(ids),
      fetchViewEvents(ids),
      Promise.all(
        ids.map(async (id) => ({
          id,
          views: await fetchProductViewCount(id),
        }))
      ),
    ])
      .then(([clickRows, upvoteRows, viewRows, viewCounts]) => {
        if (!alive) return;
        setClickEvents(clickRows);
        setUpvoteEvents(upvoteRows);
        setViewEvents(viewRows);
        const nextTotals: Record<string, number> = {};
        for (const item of viewCounts) {
          if (typeof item.views === 'number') {
            nextTotals[normalizeId(item.id)] = item.views;
          }
        }
        setViewTotalsById(nextTotals);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user, ownedProductIdsKey]);

  const selectedProduct = useMemo(
    () => resolvedOwnedProducts.find((p) => p.id === selectedProductId) || resolvedOwnedProducts[0] || null,
    [resolvedOwnedProducts, selectedProductId]
  );

  const userEmail = user?.email?.trim().toLowerCase();

  // Sort active sponsors first, then paused, then most recent past campaigns
  const userSponsors = useMemo(() => {
    if (!userEmail) return [];
    const now = Date.now();
    return sponsors
      .filter((s) => s.contactEmail?.trim().toLowerCase() === userEmail)
      .filter((s) => Boolean((s.url || '').trim() || (s.name && s.name !== 'Sponsor')))
      .sort((a, b) => {
        const aEffective: Sponsor['status'] =
          a.status === 'active' && a.expiresAt <= now ? 'expired' : a.status;
        const bEffective: Sponsor['status'] =
          b.status === 'active' && b.expiresAt <= now ? 'expired' : b.status;
        const pDiff = STATUS_META[aEffective].priority - STATUS_META[bEffective].priority;
        if (pDiff !== 0) return pDiff;
        return (b.expiresAt || b.createdAt || 0) - (a.expiresAt || a.createdAt || 0);
      });
  }, [sponsors, userEmail]);

  const directoryTotal = useMemo(
    () => allProducts.filter((p) => !isSponsorOnlyProduct(p)).length,
    [allProducts]
  );

  const productStats = useMemo(() => {
    const product = selectedProduct;
    if (!product) return null;
    const pid = normalizeId(product.id);
    const upvotes = product.upvotes ?? 0;
    const clicks = product.clicks ?? 0;
    const comments =
      commentCounts[product.id] ??
      commentCounts[pid] ??
      commentCounts[`prod-${pid}`] ??
      0;

    const sorted = [...allProducts]
      .filter((p) => !isSponsorOnlyProduct(p))
      .sort((a, b) => (b.upvotes ?? 0) - (a.upvotes ?? 0) || (b.clicks ?? 0) - (a.clicks ?? 0));
    const rank = sorted.findIndex((p) => p.id === product.id) + 1 || product.rank || 1;
    const launchWeek = product.scheduledLaunchWeek
      ? getWeekByNumber(product.scheduledLaunchWeek)
      : getWeekInfo(product.createdAt);

    const myClicks = clickEvents
      .filter((e) => normalizeId(e.productId) === pid)
      .map((e) => e.createdAt);
    const myUpvotes = upvoteEvents
      .filter((e) => normalizeId(e.productId) === pid)
      .map((e) => e.createdAt);
    const myViews = viewEvents
      .filter((e) => normalizeId(e.productId) === pid)
      .map((e) => e.createdAt);

    const dailyBuckets = buildBuckets('daily');
    const weeklyBuckets = buildBuckets('weekly');
    const dailyClicks = countInBuckets(myClicks, dailyBuckets);
    const dailyUpvotes = countInBuckets(myUpvotes, dailyBuckets);
    const dailyViews = countInBuckets(myViews, dailyBuckets);
    const weeklyClicks = countInBuckets(myClicks, weeklyBuckets);
    const weeklyUpvotes = countInBuckets(myUpvotes, weeklyBuckets);

    const activeBuckets = period === 'daily' ? dailyBuckets : weeklyBuckets;
    const activeClicks = period === 'daily' ? dailyClicks : weeklyClicks;
    const activeUpvotes = period === 'daily' ? dailyUpvotes : weeklyUpvotes;

    const points: DualAxisPoint[] = activeBuckets.map((bucket, i) => ({
      shortLabel: bucket.shortLabel,
      tooltipLabel: bucket.tooltipLabel,
      bar: activeClicks[i],
      line: activeUpvotes[i],
    }));

    const dailyClickPoints: MiniPoint[] = dailyBuckets.map((bucket, i) => ({
      label: bucket.shortLabel,
      value: dailyClicks[i],
    }));
    const dailyUpvotePoints: MiniPoint[] = dailyBuckets.map((bucket, i) => ({
      label: bucket.shortLabel,
      value: dailyUpvotes[i],
    }));
    const dailyViewPoints: MiniPoint[] = dailyBuckets.map((bucket, i) => ({
      label: bucket.shortLabel,
      value: dailyViews[i],
    }));

    const clicks30 = dailyClicks.reduce((sum, v) => sum + v, 0);
    const upvotes30 = dailyUpvotes.reduce((sum, v) => sum + v, 0);
    const views30 = dailyViews.reduce((sum, v) => sum + v, 0);
    const viewsTotal = Math.max(viewTotalsById[pid] ?? 0, views30);
    const ctr = viewsTotal > 0 ? Math.min(100, Math.round((clicks / viewsTotal) * 1000) / 10) : null;

    return {
      upvotes,
      clicks,
      viewsTotal,
      comments,
      rank,
      ctr,
      launchLabel: `${launchWeek.label} · ${formatWeekDateRange(launchWeek, 'to')}`,
      points,
      dailyClickPoints,
      dailyUpvotePoints,
      dailyViewPoints,
      clicks30,
      upvotes30,
      views30,
      paid: isPaidProduct(product),
    };
  }, [
    selectedProduct,
    allProducts,
    commentCounts,
    period,
    isPaidProduct,
    clickEvents,
    upvoteEvents,
    viewEvents,
    viewTotalsById,
  ]);

  const sponsorStats = useMemo(() => {
    const now = Date.now();
    const clicks = userSponsors.reduce((sum, s) => sum + (s.clicks || 0), 0);
    const activeList = userSponsors.filter((s) => s.status === 'active' && s.expiresAt > now);
    const trackedImpressions = userSponsors.filter((s) => typeof s.impressions === 'number');
    const impressions = trackedImpressions.reduce((sum, s) => sum + (s.impressions || 0), 0);
    const totalElapsedDays = userSponsors.reduce((sum, s) => {
      const start = s.startedAt || s.createdAt || now;
      const end = Math.min(now, s.expiresAt || now);
      return sum + Math.max(1, (end - start) / DAY_MS);
    }, 0);
    const avgClicksPerDay =
      userSponsors.length > 0 ? Math.round((clicks / Math.max(1, totalElapsedDays)) * 10) / 10 : 0;
    return {
      clicks,
      active: activeList.length,
      avgClicksPerDay,
      impressions,
      hasImpressions: trackedImpressions.length > 0,
    };
  }, [userSponsors]);

  const handleCopySponsorReport = async (s: Sponsor) => {
    const now = Date.now();
    const start = s.startedAt || s.createdAt || now;
    const totalDays = Math.max(1, Math.round(((s.expiresAt || now) - start) / DAY_MS));
    const elapsedDays = Math.max(
      1,
      Math.min(totalDays, Math.ceil((Math.min(now, s.expiresAt || now) - start) / DAY_MS))
    );
    const clicks = s.clicks || 0;
    const perDay = (clicks / elapsedDays).toFixed(1);
    const ctrLine =
      typeof s.impressions === 'number' && s.impressions > 0
        ? `\nImpressions: ${s.impressions.toLocaleString()} (${((clicks / s.impressions) * 100).toFixed(2)}% CTR)`
        : '';
    const summary = `TopSAAS Sponsor Summary: ${s.name}\nPlan: ${formatSponsorPlan(s.tier)} (${s.status})\nWindow: Day ${elapsedDays} of ${totalDays} (${formatDate(start)} to ${formatDate(s.expiresAt)})\nOutbound Clicks: ${clicks.toLocaleString()} (${perDay}/day)${ctrLine}\nURL: ${sponsorHref(s.url)}`;
    try {
      await navigator.clipboard.writeText(summary);
    } catch {
      // ignore clipboard errors
    }
    playSound('click', soundEnabled);
    setCopiedSponsorId(s.id);
    window.setTimeout(() => setCopiedSponsorId((prev) => (prev === s.id ? null : prev)), 2200);
  };

  if (!user) {
    return (
      <div className="py-8 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-neutral-950">Analytics</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Track listing views, outbound clicks, upvotes, and sponsor campaigns.
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200/90 bg-surface p-10 text-center shadow-2xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-700">
            <BarChart3 className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-bold text-neutral-950">Sign in to view your analytics</h2>
          <p className="mt-1.5 mx-auto max-w-sm text-xs sm:text-sm text-neutral-500 leading-relaxed">
            Real-time clicks, views, upvotes, and sponsor campaign performance for your TopSAAS launches.
          </p>
          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              onOpenSignIn();
            }}
            className="btn-primary mt-5 inline-flex items-center rounded-full px-5 py-2.5 text-xs font-semibold cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="py-6 space-y-8">
      {/* ── Page Header ── */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-black tracking-tight text-neutral-950">Analytics</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Performance across your launches and active sponsorships.
          </p>
        </div>
        {resolvedOwnedProducts.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {resolvedOwnedProducts.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  setSelectedProductId(p.id);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  selectedProduct?.id === p.id
                    ? 'bg-neutral-950 text-neutral-50'
                    : 'border border-neutral-200 bg-surface text-neutral-600 hover:border-neutral-300 hover:text-neutral-950'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Launch Analytics ── */}
      {!selectedProduct || !productStats ? (
        <div className="rounded-2xl border border-neutral-200/90 bg-surface p-10 text-center shadow-2xs">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-600">
            <Rocket className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-base font-bold text-neutral-950">No live launches yet</h2>
          <p className="mt-1 mx-auto max-w-sm text-xs sm:text-sm text-neutral-500 leading-relaxed">
            Submit your SaaS to start tracking listing views, outbound visits, upvotes, and leaderboard rank.
          </p>
          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              onOpenSubmit();
            }}
            className="btn-primary mt-4 inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold cursor-pointer"
          >
            <Rocket className="h-3.5 w-3.5" />
            Launch your startup
          </button>
        </div>
      ) : (
        <section className="space-y-4">
          {/* Minimal selected launch strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200/90 bg-surface px-4 py-3 shadow-2xs">
            <div className="flex min-w-0 items-center gap-3">
              <ProductLogo
                src={selectedProduct.logoUrl || getWebsiteFavicon(selectedProduct.url)}
                alt={selectedProduct.name}
                width={34}
                height={34}
                containerClassName="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-neutral-200/80 bg-surface"
                iconClassName="h-4 w-4 text-neutral-400"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-bold text-neutral-950">
                    {selectedProduct.name}
                  </span>
                  {productStats.comments > 0 && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500">
                      <MessageSquare className="h-3 w-3 text-neutral-400" />
                      {productStats.comments}
                    </span>
                  )}
                </div>
                <p className="truncate text-[11.5px] text-neutral-500">{productStats.launchLabel}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onShareProduct && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    onShareProduct(selectedProduct);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-surface px-3.5 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950 transition-colors cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5 text-neutral-500" />
                  <span>Share</span>
                </button>
              )}
              {onOpenProduct && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    onOpenProduct(selectedProduct);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-surface px-3.5 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950 transition-colors cursor-pointer"
                >
                  <span>View</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-neutral-500" />
                </button>
              )}
            </div>
          </div>

          {/* Balanced 2x2 KPI Grid — generous breathing room inside 3-column layout */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <KpiTile
              icon={MousePointerClick}
              label="Outbound clicks"
              value={productStats.clicks.toLocaleString()}
              suffix={
                productStats.clicks30 > 0
                  ? `+${productStats.clicks30.toLocaleString()} last 30d`
                  : 'all time'
              }
            >
              <AreaSparkline data={productStats.dailyClickPoints} unit="clicks" />
            </KpiTile>

            <KpiTile
              icon={Eye}
              label="Listing views"
              value={productStats.viewsTotal.toLocaleString()}
              suffix={
                productStats.ctr !== null
                  ? `${productStats.ctr}% CTR`
                  : productStats.views30 > 0
                    ? `+${productStats.views30.toLocaleString()} last 30d`
                    : 'page visits'
              }
            >
              <AreaSparkline data={productStats.dailyViewPoints} unit="views" />
            </KpiTile>

            <KpiTile
              icon={ChevronUp}
              label="Upvotes"
              value={productStats.upvotes.toLocaleString()}
              suffix={
                productStats.upvotes30 > 0
                  ? `+${productStats.upvotes30.toLocaleString()} last 30d`
                  : 'all time'
              }
            >
              <MiniBars data={productStats.dailyUpvotePoints} unit="upvotes" />
            </KpiTile>

            <KpiTile
              icon={Hash}
              label="Directory rank"
              value={`#${productStats.rank}`}
              suffix={`of ${directoryTotal.toLocaleString()} listed`}
            >
              <RankBar rank={productStats.rank} total={directoryTotal} />
            </KpiTile>
          </div>

          {/* Main Trend Chart */}
          <div className="rounded-2xl border border-neutral-200/90 bg-surface p-5 shadow-2xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-neutral-950">Clicks &amp; upvotes</h2>
              <PeriodToggle
                value={period}
                onChange={(next) => {
                  playSound('click', soundEnabled);
                  setPeriod(next);
                }}
              />
            </div>
            <div className="mt-5">
              <DualAxisChart
                points={productStats.points}
                barName="Clicks"
                lineName="Upvotes"
                emptyMessage="No clicks or upvotes recorded in this window yet."
              />
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-3 text-[11px] font-medium text-neutral-500">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-neutral-300" />
                  Clicks
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-[2px] w-4 rounded-full bg-blue-gradient" />
                  Upvotes
                </span>
              </div>
              <span>{productStats.launchLabel}</span>
            </div>
          </div>
        </section>
      )}

      {/* ── Sponsorships (clean unified executive strip + active-first rows) ── */}
      {userSponsors.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold tracking-tight text-neutral-950">Sponsorships</h2>
            <button
              type="button"
              onClick={() => {
                playSound('click', soundEnabled);
                onOpenPricing();
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-gradient hover:underline cursor-pointer"
            >
              <span>Book a spot</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Unified 3-column summary card (zero awkward grid holes or cramped boxes) */}
          <div className="overflow-hidden rounded-2xl border border-neutral-200/90 bg-surface shadow-2xs">
            <div className="grid grid-cols-1 divide-y divide-neutral-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="px-5 py-4">
                <p className="text-[12px] font-medium text-neutral-500">Outbound clicks</p>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="font-mono-num text-2xl font-extrabold tracking-tight text-neutral-950">
                    {sponsorStats.clicks.toLocaleString()}
                  </span>
                  <span className="text-[11.5px] font-medium text-neutral-400">verified</span>
                </div>
              </div>

              <div className="px-5 py-4">
                <p className="text-[12px] font-medium text-neutral-500">Active spots</p>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="font-mono-num text-2xl font-extrabold tracking-tight text-neutral-950">
                    {sponsorStats.active}
                  </span>
                  <span className="text-[11.5px] font-medium text-neutral-400">
                    of {userSponsors.length} {userSponsors.length === 1 ? 'campaign' : 'campaigns'}
                  </span>
                </div>
              </div>

              <div className="px-5 py-4">
                <p className="text-[12px] font-medium text-neutral-500">
                  {sponsorStats.hasImpressions ? 'Impressions' : 'Daily pace'}
                </p>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="font-mono-num text-2xl font-extrabold tracking-tight text-neutral-950">
                    {sponsorStats.hasImpressions
                      ? sponsorStats.impressions.toLocaleString()
                      : sponsorStats.avgClicksPerDay}
                  </span>
                  <span className="text-[11.5px] font-medium text-neutral-400">
                    {sponsorStats.hasImpressions ? 'tracked' : 'clicks / day'}
                  </span>
                </div>
              </div>
            </div>

            {/* Clean active-first campaign rows inside the same unified container */}
            <div className="divide-y divide-neutral-100 border-t border-neutral-100">
              {userSponsors.map((s) => {
                const now = Date.now();
                const effectiveStatus: Sponsor['status'] =
                  s.status === 'active' && s.expiresAt <= now ? 'expired' : s.status;
                const statusInfo = STATUS_META[effectiveStatus];
                const isActive = effectiveStatus === 'active';
                const start = s.startedAt || s.createdAt || now;
                const totalDays = Math.max(1, Math.round(((s.expiresAt || now) - start) / DAY_MS));
                const elapsedDays = Math.max(
                  1,
                  Math.min(totalDays, Math.ceil((Math.min(now, s.expiresAt || now) - start) / DAY_MS))
                );
                const pct = Math.max(3, Math.min(100, Math.round((elapsedDays / totalDays) * 100)));
                const clicks = s.clicks || 0;
                const copied = copiedSponsorId === s.id;
                const logoSrc = s.logoUrl || (s.url ? getWebsiteFavicon(s.url) : '') || '';

                return (
                  <div
                    key={s.id}
                    className={`flex flex-col gap-3.5 px-5 py-4 sm:flex-row sm:items-center sm:justify-between transition-colors ${
                      isActive ? 'bg-surface' : 'bg-neutral-50/40'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <ProductLogo
                        src={logoSrc}
                        alt={s.name}
                        width={36}
                        height={36}
                        containerClassName="relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-neutral-200/80 bg-surface"
                        iconClassName="h-4 w-4 text-neutral-400"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={sponsorHref(s.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 truncate text-sm font-bold text-neutral-950 hover:text-blue-gradient transition-colors"
                          >
                            <span className="truncate">{s.name}</span>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                          </a>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${statusInfo.badge}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
                            {statusInfo.label}
                          </span>
                          <span className="text-[11px] font-medium text-neutral-400">
                            {formatSponsorPlan(s.tier)}
                          </span>
                        </div>

                        <div className="mt-2 max-w-[320px]">
                          <div className="h-1 w-full overflow-hidden rounded-full bg-neutral-100">
                            <div
                              className={`h-full rounded-full transition-all ${
                                isActive ? 'bg-blue-gradient' : 'bg-neutral-300'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <p className="mt-1.5 text-[11.5px] text-neutral-500">
                            {isActive
                              ? `Day ${elapsedDays} of ${totalDays} · Ends ${formatDate(s.expiresAt)}`
                              : `${statusInfo.label} ${formatDate(s.expiresAt)}`}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 pl-12 sm:pl-0 sm:justify-end shrink-0">
                      <div className="text-left sm:text-right">
                        <span className="font-mono-num text-lg font-extrabold text-neutral-950">
                          {clicks.toLocaleString()}
                        </span>
                        <span className="ml-1.5 text-xs font-medium text-neutral-400">
                          {clicks === 1 ? 'click' : 'clicks'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopySponsorReport(s)}
                        title="Copy campaign summary"
                        className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-surface px-3 py-1.5 text-[11.5px] font-semibold text-neutral-600 hover:border-neutral-300 hover:text-neutral-950 transition-colors cursor-pointer"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600 stroke-[2.5]" />
                            <span className="text-emerald-700">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3 text-neutral-400" />
                            <span>Summary</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ── Editorial growth card: shown only for unverified free launches (keep paid dashboards ad-free) ── */}
      {selectedProduct && productStats && !productStats.paid && userSponsors.length === 0 && (
        <div className="text-left hyphens-none rounded-[26px] border border-neutral-200/90 bg-surface p-5 sm:p-7 shadow-[0_2px_20px_rgba(15,23,42,0.04)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-8">
            <div className="lg:col-span-6 space-y-3.5">
              <div className="inline-flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                  <TrendingUp className="h-3.5 w-3.5" />
                </span>
                <span className="text-[13px] font-semibold text-neutral-900">TopSAAS Growth</span>
              </div>

              <h3 className="text-[22px] sm:text-[25px] font-bold tracking-[-0.025em] leading-[1.15] text-neutral-950">
                Turn views into steady clicks for {selectedProduct.name}
              </h3>

              <p className="text-[13px] leading-relaxed text-neutral-500 max-w-md">
                Unlock a permanent dofollow backlink and 1,500+ word /blog feature with Verified Launch, or let us handle 50 to 150+ manual directory submissions.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    onOpenPricing();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-semibold text-neutral-50 transition-opacity hover:opacity-90 cursor-pointer"
                >
                  <span>Upgrade launch</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                {onOpenDirectorySubmission && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click', soundEnabled);
                      onOpenDirectorySubmission();
                    }}
                    className="inline-flex items-center gap-1.5 border-b border-neutral-900 pb-0.5 text-xs font-semibold text-neutral-900 transition-opacity hover:opacity-70 cursor-pointer"
                  >
                    <span>Submit to 50+ directories</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative overflow-hidden rounded-[20px] bg-blue-50/90 p-5 sm:p-6">
                <div className="relative z-10 mx-auto max-w-[320px] rounded-2xl border border-neutral-200/80 bg-surface p-4 shadow-[0_12px_32px_rgba(15,23,42,0.08)] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-neutral-950">{selectedProduct.name}</span>
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 shrink-0">
                      Dofollow
                    </span>
                  </div>
                  <div className="space-y-2 border-t border-neutral-100 pt-2.5">
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-neutral-100/70 px-3 py-2">
                      <span className="inline-flex items-center gap-2 text-[11.5px] font-semibold text-neutral-800">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                        Verified + 1,500+ word /blog
                      </span>
                      <span className="text-[10px] font-medium text-neutral-400">24h</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-neutral-100/70 px-3 py-2">
                      <span className="inline-flex items-center gap-2 text-[11.5px] font-semibold text-neutral-800">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                        Manual directory submissions
                      </span>
                      <span className="text-[10px] font-semibold text-blue-600">50–150+</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
