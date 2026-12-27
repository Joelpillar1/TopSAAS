import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  ChevronUp,
  ExternalLink,
  Eye,
  Hash,
  Lock,
  Megaphone,
  MessageSquare,
  MousePointerClick,
  Rocket,
} from 'lucide-react';
import { User } from '@supabase/supabase-js';
import { Product, Sponsor } from '../types';
import {
  AreaSparkline,
  CommentDots,
  DualAxisChart,
  DualAxisPoint,
  KpiTile,
  MiniBars,
  MiniPoint,
  RankBar,
} from './AnalyticsCharts';
import { playSound } from '../utils/sound';
import { getWeekByNumber, getWeekInfo, formatWeekDateRange } from '../utils/weeks';
import { fetchClickEvents, fetchUpvoteEvents, isSponsorOnlyProduct } from '../utils/db';
import type { ClickEvent, UpvoteEvent } from '../utils/db';

interface AnalyticsPageProps {
  user: User | null;
  ownedProducts: Product[];
  allProducts: Product[];
  commentCounts: Record<string, number>;
  sponsors: Sponsor[];
  canViewAnalytics: (product: Product) => boolean;
  onOpenSignIn: () => void;
  onOpenPricing: () => void;
  onOpenSubmit: () => void;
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
  disabled?: boolean;
  onDisabledClick?: () => void;
}> = ({ value, onChange, disabled = false, onDisabledClick }) => (
  <div className="inline-flex shrink-0 items-center rounded-lg border border-neutral-200 bg-neutral-100 p-0.5">
    {PERIOD_OPTIONS.map((option) => (
      <button
        key={option.id}
        type="button"
        onClick={() => {
          if (disabled) {
            onDisabledClick?.();
            return;
          }
          onChange(option.id);
        }}
        className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
          disabled
            ? 'text-neutral-400'
            : value === option.id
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
  canViewAnalytics,
  onOpenSignIn,
  onOpenPricing,
  onOpenSubmit,
  soundEnabled,
}) => {
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    ownedProducts[0]?.id ?? null
  );
  const [period, setPeriod] = useState<AnalyticsPeriod>('daily');
  const [clickEvents, setClickEvents] = useState<ClickEvent[]>([]);
  const [upvoteEvents, setUpvoteEvents] = useState<UpvoteEvent[]>([]);

  const ownedProductIdsKey = useMemo(
    () => ownedProducts.map((p) => p.id).sort().join(','),
    [ownedProducts]
  );

  // Dated click and upvote rows give the chart real counts (last 60 days, cached 5m & scoped to owned products).
  useEffect(() => {
    if (!user || ownedProducts.length === 0) return;
    let alive = true;
    const ids = ownedProducts.map((p) => p.id);
    Promise.all([fetchClickEvents(ids), fetchUpvoteEvents(ids)])
      .then(([clickRows, upvoteRows]) => {
        if (!alive) return;
        setClickEvents(clickRows);
        setUpvoteEvents(upvoteRows);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user, ownedProductIdsKey]);

  const selectedProduct = useMemo(
    () => ownedProducts.find((p) => p.id === selectedProductId) || ownedProducts[0] || null,
    [ownedProducts, selectedProductId]
  );

  const userEmail = user?.email?.trim().toLowerCase();
  const userSponsors = useMemo(
    () =>
      userEmail
        ? sponsors.filter((s) => s.contactEmail?.trim().toLowerCase() === userEmail)
        : [],
    [sponsors, userEmail]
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

    const dailyBuckets = buildBuckets('daily');
    const weeklyBuckets = buildBuckets('weekly');
    const dailyClicks = countInBuckets(myClicks, dailyBuckets);
    const dailyUpvotes = countInBuckets(myUpvotes, dailyBuckets);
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

    return {
      upvotes,
      clicks,
      comments,
      rank,
      launchLabel: `${launchWeek.label} · ${formatWeekDateRange(launchWeek, '–')}`,
      points,
      dailyClickPoints,
      dailyUpvotePoints,
      clicks30: dailyClicks.reduce((sum, v) => sum + v, 0),
      upvotes30: dailyUpvotes.reduce((sum, v) => sum + v, 0),
      paid: canViewAnalytics(product),
    };
  }, [selectedProduct, allProducts, commentCounts, period, canViewAnalytics, clickEvents, upvoteEvents]);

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
          <h1 className="text-2xl font-black tracking-tight text-neutral-950">Analytics</h1>
          <p className="mt-1 text-sm text-neutral-500">Sign in to see your analytics.</p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-surface p-10 text-center">
          <BarChart3 className="h-8 w-8 mx-auto text-blue-gradient" />
          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              onOpenSignIn();
            }}
            className="btn-primary mt-4 inline-flex items-center rounded-xl px-4 py-2.5 text-xs font-bold cursor-pointer"
          >
            Sign in
          </button>
        </div>
      </div>
    );
  }

  const paid = Boolean(productStats?.paid);
  const maskClass = paid ? '' : 'blur-[5px] select-none pointer-events-none opacity-60';
  const lockedPanel = !paid && (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-2xl bg-surface/40 p-4 text-center">
      <span className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 bg-surface px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-neutral-600">
        <Lock className="h-3 w-3" />
        Paid plan
      </span>
      <button
        type="button"
        onClick={() => {
          playSound('click', soundEnabled);
          onOpenPricing();
        }}
        className="text-xs font-bold text-neutral-950 underline cursor-pointer"
      >
        View plans
      </button>
    </div>
  );

  // Paid gating: show zeroed data under the blur layer.
  const chartPoints: DualAxisPoint[] = (productStats?.points ?? []).map((p) =>
    paid ? p : { ...p, bar: 0, line: 0 }
  );
  const dailyClickPoints = paid
    ? (productStats?.dailyClickPoints ?? [])
    : (productStats?.dailyClickPoints ?? []).map((p) => ({ ...p, value: 0 }));
  const dailyUpvotePoints = paid
    ? (productStats?.dailyUpvotePoints ?? [])
    : (productStats?.dailyUpvotePoints ?? []).map((p) => ({ ...p, value: 0 }));

  return (
    <div className="py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-neutral-950">Analytics</h1>
          <p className="mt-1 text-sm text-neutral-500">
            See how your launches and sponsor campaigns perform.
          </p>
        </div>
        {ownedProducts.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {ownedProducts.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  setSelectedProductId(p.id);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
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
        <div className="rounded-2xl border border-neutral-200 bg-surface p-10 text-center">
          <Rocket className="h-6 w-6 mx-auto text-neutral-400" />
          <p className="mt-2 text-sm font-semibold text-neutral-700">No launches yet.</p>
          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              onOpenSubmit();
            }}
            className="btn-primary mt-3 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer"
          >
            <Rocket className="h-3.5 w-3.5" />
            Launch your startup
          </button>
        </div>
      ) : (
        <>
          {/* KPI strip */}
          <div className="relative">
            <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 ${maskClass}`}>
              <KpiTile
                icon={MousePointerClick}
                label="Clicks, 30 days"
                value={paid ? productStats.clicks30.toLocaleString() : '0'}
                suffix={`/ ${paid ? productStats.clicks.toLocaleString() : '0'} all time`}
              >
                <AreaSparkline data={dailyClickPoints} unit="clicks" />
              </KpiTile>
              <KpiTile
                icon={ChevronUp}
                label="Upvotes, 30 days"
                value={paid ? productStats.upvotes30.toLocaleString() : '0'}
                suffix={`/ ${paid ? productStats.upvotes.toLocaleString() : '0'} all time`}
              >
                <MiniBars data={dailyUpvotePoints} unit="upvotes" />
              </KpiTile>
              <KpiTile
                icon={MessageSquare}
                label="Comments"
                value={paid ? productStats.comments.toLocaleString() : '0'}
                suffix="/ on this launch"
              >
                <CommentDots count={paid ? productStats.comments : 0} />
              </KpiTile>
              <KpiTile
                icon={Hash}
                label="Directory rank"
                value={paid ? `#${productStats.rank}` : '#—'}
                suffix={`/ ${allProducts.length.toLocaleString()} listed`}
              >
                <RankBar
                  rank={paid ? productStats.rank : allProducts.length}
                  total={allProducts.length}
                />
              </KpiTile>
            </div>
            {lockedPanel}
          </div>

          {/* Main chart */}
          <div className="relative">
            <div
              className={`rounded-2xl border border-neutral-200 bg-surface p-4 shadow-2xs sm:p-5 ${maskClass}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-neutral-950">Clicks and upvotes</h2>
                <PeriodToggle
                  value={period}
                  onChange={setPeriod}
                  disabled={!paid}
                  onDisabledClick={onOpenPricing}
                />
              </div>
              <div className="mt-5">
                <DualAxisChart
                  points={chartPoints}
                  barName="Clicks"
                  lineName="Upvotes"
                  emptyMessage="No clicks or upvotes in this period yet."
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
            {lockedPanel}
          </div>
        </>
      )}

      {/* Sponsor campaigns: recorded numbers only */}
      {userSponsors.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-base font-black text-neutral-950">Sponsor campaigns</h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiTile
              icon={MousePointerClick}
              label="Clicks"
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
