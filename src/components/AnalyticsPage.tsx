import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronUp,
  ExternalLink,
  Eye,
  Hash,
  Megaphone,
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
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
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
  <div className="inline-flex shrink-0 items-center rounded-lg border border-neutral-200 bg-neutral-100 p-0.5">
    {PERIOD_OPTIONS.map((option) => (
      <button
        key={option.id}
        type="button"
        onClick={() => onChange(option.id)}
        className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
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

const STATUS_STYLE: Record<Sponsor['status'], string> = {
  active: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  paused: 'border-amber-200 bg-amber-50 text-amber-700',
  expired: 'border-neutral-200 bg-neutral-100 text-neutral-500',
  ended: 'border-neutral-200 bg-neutral-100 text-neutral-500',
};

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

  // Keep selected product valid when resolvedOwnedProducts loads asynchronously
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

  // Dated click, upvote, and listing-view rows give the charts real counts (last 60 days, scoped to owned products).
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
  const userSponsors = useMemo(
    () =>
      userEmail
        ? sponsors.filter((s) => s.contactEmail?.trim().toLowerCase() === userEmail)
        : [],
    [sponsors, userEmail]
  );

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
    const activeSponsors = userSponsors.filter((s) => s.status === 'active' && s.expiresAt > now);
    const trackedImpressions = userSponsors.filter((s) => typeof s.impressions === 'number');
    const hasImpressions = trackedImpressions.length > 0;
    const impressions = trackedImpressions.reduce((sum, s) => sum + (s.impressions || 0), 0);
    return {
      clicks,
      active: activeSponsors.length,
      impressions,
      hasImpressions,
      impressionsTracked: trackedImpressions.length,
    };
  }, [userSponsors]);

  if (!user) {
    return (
      <div className="py-8 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-neutral-950">Analytics</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Track listing views, outbound clicks, upvotes, and sponsor performance for your launches.
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-surface p-10 text-center shadow-2xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-700">
            <BarChart3 className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-bold text-neutral-950">Sign in to view your launch analytics</h2>
          <p className="mt-1.5 mx-auto max-w-md text-xs sm:text-sm text-neutral-500 leading-relaxed">
            See real-time views, clicks, upvote trends, and directory rank for every product you have launched on TopSAAS.
          </p>
          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              onOpenSignIn();
            }}
            className="btn-primary mt-5 inline-flex items-center rounded-xl px-5 py-2.5 text-xs font-bold cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-neutral-950">Analytics</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Live views, outbound clicks, upvotes, and sponsor results across your TopSAAS launches.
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
                className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  selectedProduct?.id === p.id
                    ? 'bg-ink-950 text-white'
                    : 'bg-surface border border-neutral-200 text-neutral-600 hover:text-neutral-950'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {!selectedProduct || !productStats ? (
        <div className="rounded-2xl border border-neutral-200 bg-surface p-10 text-center shadow-2xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-600">
            <Rocket className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-base font-bold text-neutral-950">No live launches under this account yet</h2>
          <p className="mt-1 mx-auto max-w-md text-xs sm:text-sm text-neutral-500 leading-relaxed">
            Submit your SaaS to start tracking listing views, outbound visits, upvotes, and weekly leaderboard rank.
          </p>
          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              onOpenSubmit();
            }}
            className="btn-primary mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold cursor-pointer"
          >
            <Rocket className="h-3.5 w-3.5" />
            Launch your startup
          </button>
        </div>
      ) : (
        <>
          {/* Selected launch summary bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-surface px-4 py-3 shadow-2xs">
            <div className="min-w-0 flex items-center gap-2.5 flex-wrap">
              <span className="text-sm font-black text-neutral-950 truncate">{selectedProduct.name}</span>
              <span className="inline-flex items-center rounded-md border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[11px] font-semibold text-neutral-600">
                {productStats.launchLabel}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500">
                <MessageSquare className="h-3.5 w-3.5 text-neutral-400" />
                {productStats.comments} {productStats.comments === 1 ? 'comment' : 'comments'}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onShareProduct && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    onShareProduct(selectedProduct);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-surface px-3 py-1.5 text-xs font-bold text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950 transition-colors cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5 text-neutral-500" />
                  <span>Launch Kit</span>
                </button>
              )}
              {onOpenProduct && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    onOpenProduct(selectedProduct);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 bg-surface px-3 py-1.5 text-xs font-bold text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950 transition-colors cursor-pointer"
                >
                  <span>View listing</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-neutral-500" />
                </button>
              )}
            </div>
          </div>

          {/* Unblurred Live KPI strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiTile
              icon={MousePointerClick}
              label="Outbound clicks"
              value={productStats.clicks.toLocaleString()}
              suffix={
                productStats.clicks30 > 0
                  ? `/ +${productStats.clicks30.toLocaleString()} last 30d`
                  : '/ all time'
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
                  ? `/ ${productStats.ctr}% CTR`
                  : productStats.views30 > 0
                    ? `/ +${productStats.views30.toLocaleString()} last 30d`
                    : '/ page visits'
              }
            >
              <AreaSparkline data={productStats.dailyViewPoints} unit="views" />
            </KpiTile>

            <KpiTile
              icon={ChevronUp}
              label="Community upvotes"
              value={productStats.upvotes.toLocaleString()}
              suffix={
                productStats.upvotes30 > 0
                  ? `/ +${productStats.upvotes30.toLocaleString()} last 30d`
                  : '/ all time'
              }
            >
              <MiniBars data={productStats.dailyUpvotePoints} unit="upvotes" />
            </KpiTile>

            <KpiTile
              icon={Hash}
              label="Directory rank"
              value={`#${productStats.rank}`}
              suffix={`/ ${directoryTotal.toLocaleString()} listed`}
            >
              <RankBar rank={productStats.rank} total={directoryTotal} />
            </KpiTile>
          </div>

          {/* Main trend chart */}
          <div className="rounded-2xl border border-neutral-200 bg-surface p-4 shadow-2xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-neutral-950">Clicks and upvotes</h2>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  Hover or drag across bars to inspect each {period === 'daily' ? 'day' : 'week'}.
                </p>
              </div>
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
                emptyMessage="No dated clicks or upvotes recorded in this window yet. Share your Launch Kit to drive new traffic."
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

          {/* Editorial growth showcase card */}
          <div className="text-left hyphens-none rounded-[26px] border border-neutral-200/90 bg-surface p-5 sm:p-7 shadow-[0_2px_20px_rgba(15,23,42,0.04)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-8">
              {/* Left: editorial hierarchy + clean inline actions */}
              <div className="lg:col-span-6 space-y-3.5">
                <div className="inline-flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                    <TrendingUp className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-[13px] font-semibold text-neutral-900">TopSAAS Growth</span>
                  <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10.5px] font-medium text-neutral-500">
                    {productStats.paid ? '50–150+ dirs' : 'Verified'}
                  </span>
                </div>

                <h3 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.025em] leading-[1.15] text-neutral-950">
                  {productStats.paid
                    ? `Multiply ${selectedProduct.name}'s backlinks and AI citations`
                    : `Turn views into steady clicks for ${selectedProduct.name}`}
                </h3>

                <p className="text-[13px] leading-relaxed text-neutral-500 max-w-md">
                  {productStats.paid
                    ? 'Let our team manually submit your startup to 50 to 150+ vetted directories with screenshot proof and live portal tracking.'
                    : 'Unlock a permanent dofollow backlink and priority placement with Verified Launch, or let us handle 50 to 150+ manual directory submissions.'}
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  {!productStats.paid ? (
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
                  ) : (
                    onOpenDirectorySubmission && (
                      <button
                        type="button"
                        onClick={() => {
                          playSound('click', soundEnabled);
                          onOpenDirectorySubmission();
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-semibold text-neutral-50 transition-opacity hover:opacity-90 cursor-pointer"
                      >
                        <span>Submit to 50+ directories</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )
                  )}

                  {!productStats.paid && onOpenDirectorySubmission && (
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

              {/* Right: soft tinted showcase stage with floating mini UI preview */}
              <div className="lg:col-span-6">
                <div className="relative overflow-hidden rounded-[20px] bg-blue-50/90 p-5 sm:p-6">
                  {/* Subtle decorative rhythm bars in background */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-3 flex items-center gap-1.5 opacity-45"
                  >
                    <span className="h-14 w-1.5 rounded-full bg-blue-200" />
                    <span className="h-24 w-1.5 rounded-full bg-blue-200" />
                    <span className="h-10 w-1.5 rounded-full bg-blue-200" />
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-3 flex items-center gap-1.5 opacity-45"
                  >
                    <span className="h-20 w-1.5 rounded-full bg-blue-200" />
                    <span className="h-12 w-1.5 rounded-full bg-blue-200" />
                    <span className="h-16 w-1.5 rounded-full bg-blue-200" />
                  </div>

                  {/* Floating mini preview card */}
                  <div className="relative z-10 mx-auto max-w-[330px] rounded-2xl border border-neutral-200/80 bg-surface p-4 shadow-[0_12px_32px_rgba(15,23,42,0.08)] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-xs font-black text-blue-600">
                          {(selectedProduct.name[0] || 'T').toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-neutral-950">
                            {selectedProduct.name}
                          </p>
                          <p className="text-[10.5px] text-neutral-400">Growth checklist</p>
                        </div>
                      </div>
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 shrink-0">
                        Dofollow
                      </span>
                    </div>

                    <div className="space-y-2 border-t border-neutral-100 pt-2.5">
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-neutral-100/70 px-3 py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                          <span className="truncate text-[11.5px] font-semibold text-neutral-800">
                            Verified listing &amp; /llms.txt
                          </span>
                        </div>
                        <span className="text-[10px] font-medium text-neutral-400 shrink-0">24h</span>
                      </div>

                      <div className="flex items-center justify-between gap-2 rounded-xl bg-neutral-100/70 px-3 py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                          <span className="truncate text-[11.5px] font-semibold text-neutral-800">
                            Manual directory submissions
                          </span>
                        </div>
                        <span className="text-[10px] font-semibold text-blue-600 shrink-0">50–150+</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Sponsor campaigns: recorded numbers only */}
      {userSponsors.length > 0 && (
        <section className="space-y-4 pt-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-black text-neutral-950">Sponsor campaigns</h2>
            <button
              type="button"
              onClick={() => {
                playSound('click', soundEnabled);
                onOpenPricing();
              }}
              className="text-xs font-bold text-blue-gradient hover:underline cursor-pointer"
            >
              Book another spot →
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiTile
              icon={MousePointerClick}
              label="Sponsor clicks"
              value={sponsorStats.clicks.toLocaleString()}
              suffix="/ all campaigns"
            />
            <KpiTile
              icon={Megaphone}
              label="Active campaigns"
              value={String(sponsorStats.active)}
              suffix={`/ ${userSponsors.length} total`}
            />
            {sponsorStats.hasImpressions && (
              <KpiTile
                icon={Eye}
                label="Impressions"
                value={sponsorStats.impressions.toLocaleString()}
                suffix={`/ ${sponsorStats.impressionsTracked} of ${userSponsors.length} tracked`}
              />
            )}
          </div>

          <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-2xs">
            {userSponsors.map((s) => (
              <a
                key={s.id}
                href={sponsorHref(s.url)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-neutral-50"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-bold text-neutral-950">{s.name}</span>
                    <span
                      className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold capitalize ${STATUS_STYLE[s.status]}`}
                    >
                      {s.status}
                    </span>
                    <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10px] font-bold capitalize text-neutral-600">
                      {s.tier}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] font-medium text-neutral-500">
                    {s.status === 'ended'
                      ? `Ended ${formatDate(s.expiresAt)}`
                      : s.status === 'expired'
                        ? `Expired ${formatDate(s.expiresAt)}`
                        : `Expires ${formatDate(s.expiresAt)}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono-num text-sm font-black text-neutral-950">
                    {(s.clicks || 0).toLocaleString()}
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-400">
                    Clicks
                  </p>
                </div>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
