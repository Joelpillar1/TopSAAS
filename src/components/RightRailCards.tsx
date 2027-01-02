import React from 'react';
import {
  Trophy,
  Flame,
  ArrowRight,
  Check,
} from 'lucide-react';
import { Product } from '../types';
import { playSound } from '../utils/sound';
import { RankMedal } from './RankMedal';
import { VerifiedBadge } from './VerifiedBadge';
import { BorderBeam } from './BorderBeam';
import { ProductNameLink } from './ProductNameLink';
import { ProductLogo } from './ProductLogo';
import { getWebsiteFavicon } from '../utils/logo';
import { useVerifiedLaunchPriceLabel } from '../utils/verifiedLaunchPricing';

export interface LastWeekTopThreeCardProps {
  products: Product[];
  lastWeekLabel?: string;
  soundEnabled: boolean;
  onOpenProduct?: (product: Product) => void;
  isLoading?: boolean;
}

export const LastWeekTopThreeCard: React.FC<LastWeekTopThreeCardProps> = ({
  products = [],
  lastWeekLabel,
  soundEnabled,
  onOpenProduct,
  isLoading = false,
}) => {
  const topThree = products.slice(0, 3);

  return (
    <div className="w-full shrink-0 rounded-3xl bg-neutral-100 p-3 text-left select-none">
      {/* ── Top Header Bar ── */}
      <div className="flex items-center justify-between px-1.5 pt-0.5 pb-2.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="flex h-5 w-5 xl:h-5.5 xl:w-5.5 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500 shrink-0">
            <Trophy className="h-3 w-3 xl:h-3.5 xl:w-3.5 stroke-[2.4]" />
          </div>
          <h3 className="text-xs xl:text-[13px] font-black tracking-tight text-neutral-900 truncate">
            Last Week's Top 3
          </h3>
        </div>
        {lastWeekLabel && (
          <span className="text-[10px] font-bold text-neutral-500 bg-surface px-2 py-0.5 rounded-full shrink-0 shadow-2xs">
            {lastWeekLabel}
          </span>
        )}
      </div>

      {/* ── Products List ── */}
      <div className="flex flex-col gap-2.5">
        {isLoading ? (
          // Skeleton loading state
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-2.5 rounded-[18px] bg-surface px-3 py-2.5 shadow-2xs animate-pulse">
              <div className="h-6 w-6 rounded-full bg-neutral-200 shrink-0" />
              <div className="h-8 w-8 rounded-xl bg-neutral-200 shrink-0" />
              <div className="flex-1 space-y-1 min-w-0">
                <div className="h-3 w-20 rounded bg-neutral-200" />
                <div className="h-2 w-28 rounded bg-neutral-100" />
              </div>
            </div>
          ))
        ) : topThree.length === 0 ? (
          <div className="rounded-[18px] bg-surface px-3 py-4 text-center shadow-2xs">
            <p className="text-xs text-neutral-400 font-medium">
              No launches recorded last week.
            </p>
          </div>
        ) : (
          topThree.map((product, idx) => {
            const rankNum = (idx + 1) as 1 | 2 | 3;
            const rankGradient =
              rankNum === 1
                ? 'bg-gradient-to-r from-amber-100/90 via-yellow-50/70 to-surface hover:from-amber-200/80 hover:via-amber-100/70 hover:to-neutral-100'
                : rankNum === 2
                  ? 'bg-gradient-to-r from-slate-200/80 via-slate-100/60 to-surface hover:from-slate-300/75 hover:via-slate-200/70 hover:to-neutral-100 dark:from-slate-700/50 dark:via-slate-800/35 dark:hover:from-slate-600/60 dark:hover:via-slate-700/50 dark:hover:to-neutral-200/60'
                  : 'bg-gradient-to-r from-orange-100/85 via-amber-50/60 to-surface hover:from-orange-200/80 hover:via-orange-100/65 hover:to-neutral-100';

            return (
              <div
                key={product.id || idx}
                role="button"
                tabIndex={0}
                onClick={() => {
                  playSound('click', soundEnabled);
                  onOpenProduct?.(product);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    playSound('click', soundEnabled);
                    onOpenProduct?.(product);
                  }
                }}
                className={`group flex items-center gap-2 rounded-[18px] px-3 py-2.5 shadow-2xs card-podium-hover cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${rankGradient}`}
              >
                {/* Standard Ranking Coin Medal */}
                <RankMedal
                  rank={rankNum}
                  className="h-6 w-6 xl:h-6.5 xl:w-6.5"
                  variant="coin"
                />

                {/* Product Logo */}
                <div className="h-7 w-7 xl:h-7.5 xl:w-7.5 shrink-0 rounded-lg overflow-hidden border border-neutral-200/80 bg-surface p-0.5 shadow-2xs flex items-center justify-center">
                  {product.logoUrl ? (
                    <img
                      src={product.logoUrl}
                      alt={product.name}
                      width={28}
                      height={28}
                      className="h-full w-full object-contain rounded-md"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <span className="text-[11px] font-black text-neutral-400">
                      {product.name?.slice(0, 1) || 'P'}
                    </span>
                  )}
                </div>

                {/* Details */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <ProductNameLink
                      product={product}
                      soundEnabled={soundEnabled}
                      campaign="last_week_top3"
                      className="truncate text-xs font-bold text-neutral-900 hover:text-blue-gradient hover:underline transition-colors"
                      fallbackClassName="truncate text-xs font-bold text-neutral-900 group-hover:text-blue-gradient transition-colors"
                    />
                    <span className="text-[10px] font-bold text-neutral-500 shrink-0">
                      ▲ {product.upvotes || 0}
                    </span>
                  </div>
                  <p className="truncate text-[10px] xl:text-[10.5px] text-neutral-500 font-medium leading-tight mt-0.5">
                    {product.tagline || product.category || 'Trending SaaS'}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export interface DirectoryPromoRailCardProps {
  soundEnabled: boolean;
  onNavigateToDirectory?: () => void;
  /** Compact layout for the narrower left navigation rail */
  compact?: boolean;
}

export const DirectoryPromoRailCard: React.FC<DirectoryPromoRailCardProps> = ({
  soundEnabled,
  onNavigateToDirectory,
  compact = false,
}) => {
  const handleClick = () => {
    playSound('click', soundEnabled);
    if (onNavigateToDirectory) {
      onNavigateToDirectory();
    } else if (typeof window !== 'undefined') {
      window.location.href = '/product-directory';
    }
  };

  const directoryLogos = [
    { name: 'Product Hunt', domain: 'producthunt.com' },
    { name: 'Crunchbase', domain: 'crunchbase.com' },
    { name: 'G2', domain: 'g2.com' },
    { name: 'BetaList', domain: 'betalist.com' },
    { name: 'AlternativeTo', domain: 'alternativeto.net' },
  ];

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick();
        }
      }}
      className={`group relative shrink-0 flex flex-col justify-between rounded-2xl border border-neutral-200/90 bg-surface text-left shadow-2xs hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(0,0,0,0.07)] hover:border-neutral-300 transition-all duration-200 cursor-pointer select-none overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${compact ? 'p-3' : 'xl:rounded-3xl p-3 2xl:p-4'}`}
    >
      <div>
        {/* ── Top Row: Trending / Backlink Badge ── */}
        <div className={`flex items-center justify-between gap-2 ${compact ? 'flex-wrap gap-1.5' : ''}`}>
          <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">
            Directory Hub
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 text-[9.5px] font-black uppercase tracking-wider text-orange-600 ring-1 ring-inset ring-orange-200/80 shadow-2xs">
            <Flame className="h-2.5 w-2.5 fill-orange-500 text-orange-500" />
            HIGH-DR BACKLINKS
          </span>
        </div>

        {/* ── Main Heading ── */}
        <h4 className={`mt-1.5 font-black tracking-tight text-neutral-950 leading-snug group-hover:text-blue-gradient transition-colors ${compact ? 'text-[13px]' : 'text-[13px] 2xl:text-[14.5px]'}`}>
          Steal 100+ High-DR Backlinks
        </h4>

        {/* ── Description highlighting backlinks & high DR ── */}
        <p className={`mt-1 text-neutral-500 leading-relaxed font-normal ${compact ? 'text-[11px]' : 'text-[11px] 2xl:text-[11.5px]'}`}>
          Hand-verified startup platforms and launch boards sorted by Domain Rating. Fast-track your search rankings with 50+ free do-follow profiles.
        </p>

        {/* ── Overlapping Directory Favicons ── */}
        <div className="mt-2.5 flex items-center gap-2">
          <div className="flex -space-x-1.5 overflow-hidden py-0.5">
            {directoryLogos.map((d) => (
              <img
                key={d.domain}
                src={`https://www.google.com/s2/favicons?domain=${d.domain}&sz=64`}
                alt={d.name}
                width={20}
                height={20}
                className="h-5 w-5 xl:h-5.5 xl:w-5.5 rounded-full border-2 border-white bg-surface shadow-2xs object-contain p-0.5"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            ))}
          </div>
          <span className="text-[10.5px] xl:text-[11px] font-bold text-neutral-500">
            100+ more
          </span>
        </div>
      </div>

      {/* ── Bottom Action Button ── */}
      <div className={`mt-3 w-full flex items-center justify-center gap-1.5 rounded-xl bg-ink-950 group-hover:bg-ink-800 text-white py-2 px-3 font-bold shadow-2xs transition-all group-hover:scale-[1.01] ${compact ? 'gap-1 text-[10.5px] whitespace-nowrap' : 'text-xs 2xl:py-2.5'}`}>
        <span>Explore Backlink Directory</span>
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 shrink-0" />
      </div>
    </div>
  );
};

export interface LaunchProductRailCardProps {
  soundEnabled: boolean;
  /** Opens the user's profile on the My Launches tab so they can pick a product to verify. */
  onGoToMyLaunches?: () => void;
  onOpenPricing?: () => void;
  unverifiedStartup?: { name: string; logoUrl?: string; url?: string } | null;
}

/**
 * LaunchProductRailCard
 * --------------------
 * Sidebar card informing founders of what they receive as a premium verified user:
 * - 24h express approval, permanent dofollow backlink, verified badge,
 * - category top-3 placement, dedicated blog review, and AI search indexing.
 */
export const LaunchProductRailCard: React.FC<LaunchProductRailCardProps> = ({
  soundEnabled,
  onGoToMyLaunches,
  unverifiedStartup,
}) => {
  const verifiedPriceLabel = useVerifiedLaunchPriceLabel();

  return (
    <BorderBeam
      size="md"
      colorVariant="colorful"
      strength={0.9}
      borderRadius={12}
      className="w-full shrink-0 rounded-2xl xl:rounded-3xl"
    >
      <div className="w-full rounded-3xl bg-neutral-100 p-1.5 text-left select-none">
        <div className="w-full rounded-[20px] bg-surface p-3 2xl:p-3.5 shadow-2xs">
          {/* ── Title ── */}
          <div className="flex items-center gap-2.5">
            {unverifiedStartup && (
              <ProductLogo
                src={
                  unverifiedStartup.logoUrl ||
                  (unverifiedStartup.url ? getWebsiteFavicon(unverifiedStartup.url) : '') ||
                  ''
                }
                alt={unverifiedStartup.name}
                width={32}
                height={32}
                containerClassName="relative h-8 w-8 shrink-0 overflow-hidden rounded-xl border border-neutral-200/80 bg-surface shadow-2xs"
              />
            )}
            <h3 className="text-[15px] 2xl:text-base font-black tracking-tight text-neutral-950 truncate">
              {unverifiedStartup ? `Get ${unverifiedStartup.name} Verified` : 'Verified Launch'}
            </h3>
            <VerifiedBadge className="h-4 w-4 shrink-0" />
          </div>

          {/* ── Bold Price Row ── */}
          <div className="mt-2.5 rounded-2xl bg-neutral-100 px-3 py-2">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl 2xl:text-[26px] leading-none font-black text-neutral-950 tracking-tight">{verifiedPriceLabel}</span>
                <span className="text-xs 2xl:text-sm font-bold text-neutral-400 line-through">$15</span>
              </div>
              <span className="text-[10.5px] font-bold text-neutral-500">One-time · Lifetime</span>
            </div>
          </div>

          {/* ── Concise Features ── */}
          <ul className="mt-3 space-y-2 text-[11.5px] 2xl:text-[12px] text-neutral-800 font-medium">
            <li className="flex items-center gap-2.5">
              <Check className="h-3.5 w-3.5 text-neutral-900 stroke-[2.2] shrink-0" />
              <span><strong>Live in 24h</strong> (skip 14d queue)</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="h-3.5 w-3.5 text-neutral-900 stroke-[2.2] shrink-0" />
              <span><strong>Permanent DoFollow</strong> backlink</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="h-3.5 w-3.5 text-neutral-900 stroke-[2.2] shrink-0" />
              <span><strong>Pinned Top 3</strong> in category (7d)</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="h-3.5 w-3.5 text-neutral-900 stroke-[2.2] shrink-0" />
              <span><strong>Verified Badge</strong> + 1,500+ word /blog story</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="h-3.5 w-3.5 text-neutral-900 stroke-[2.2] shrink-0" />
              <span><strong>AI Search Indexing</strong> (/llms.txt)</span>
            </li>
          </ul>
        </div>

        {/* ── Bold CTA Button ── */}
        <button
          type="button"
          onClick={() => {
            playSound('click', soundEnabled);
            onGoToMyLaunches?.();
          }}
          className="btn-primary w-full mt-1.5 py-2.5 2xl:py-3 px-4 text-xs font-black rounded-[20px] flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/20 active:scale-[0.98] transition-all cursor-pointer"
        >
          <span>Launch Verified — {verifiedPriceLabel}</span>
          <ArrowRight className="h-3.5 w-3.5 stroke-[2.5]" />
        </button>
      </div>
    </BorderBeam>
  );
};
