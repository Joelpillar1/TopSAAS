import React from 'react';
import { Flame, ChevronUp, Rocket, Tag, ExternalLink } from 'lucide-react';
import { VerifiedBadge } from './VerifiedBadge';
import { RankMedal } from './RankMedal';
import { BorderBeam } from './BorderBeam';
import { Product } from '../types';
import { playSound } from '../utils/sound';
import { ProductLogo } from './ProductLogo';
import { ChristmasCap } from './TopSAASLogo';
import { CardShimmer } from './CardShimmer';
import { getProductSlug } from '../utils/slug';
import { ProductNameLink } from './ProductNameLink';
import { formatOutboundUrl, trackOutboundClick } from '../utils/referral';

interface ProductRowProps {
  product: Product;
  rank: number;
  soundEnabled: boolean;
  showVerified?: boolean;
  /** Comment count shown in the row actions */
  commentCount?: number;
  /** Highlights the row with the featured gradient frame (used for top 3) */
  featuredFrame?: boolean;
  /** Applies a light blue gradient background (used for Best Of top 3) */
  blueGradient?: boolean;
  /** Gradient color variant for highlighting top ranks ('blue' | 'amber' | 'purple') */
  gradientVariant?: 'none' | 'blue' | 'amber' | 'purple';
  /** Show 1st/2nd/3rd medal badges for top 3 ranks (default: true) */
  showRankMedals?: boolean;
  /** Show a festive Christmas cap on the product logo (top 3 of This Week's Launches) */
  showChristmasCap?: boolean;
  /** Wraps the row with a border beam effect (default: false) */
  borderBeam?: boolean;
  /** Flush list row: no own border/radius/shadow, joins edge to edge with sibling rows */
  joined?: boolean;
  onOpen: (product: Product) => void;
  /** When provided the row shows an upvote control */
  onUpvote?: (product: Product) => void;
  upvoted?: boolean;
  onTrackClick?: (productId: string, url: string) => void;
}

export function timeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

export const ProductRow: React.FC<ProductRowProps> = ({
  product,
  rank,
  soundEnabled,
  showVerified = false,
  commentCount,
  featuredFrame = false,
  blueGradient = false,
  gradientVariant = 'none',
  showRankMedals = true,
  showChristmasCap = false,
  borderBeam = false,
  joined = false,
  onOpen,
  onUpvote,
  upvoted = false,
  onTrackClick,
}: ProductRowProps) => {
  const handleOpen = () => {
    playSound('click', soundEnabled);
    onOpen(product);
  };

  const handleUpvote = (e: React.MouseEvent) => {
    e.stopPropagation();
    onUpvote?.(product);
  };

  const handleComments = (e: React.MouseEvent) => {
    e.stopPropagation();
    handleOpen();
  };

  // Founder name and picture shown next to the category
  const handle = product.creatorXHandle || product.creatorUsername;
  const founderName = product.creatorName || (handle ? handle.replace(/^@/, '') : null);
  const founderInitial = founderName ? founderName.trim().charAt(0).toUpperCase() : '';

  // Categories: on mobile show only one category; on desktop show all
  const categories = React.useMemo(() => {
    if (!product.category) return [];
    return product.category.split(',').map((c) => c.trim()).filter(Boolean);
  }, [product.category]);
  const primaryCategory = categories[0] || product.category;

  const effectiveGradient: 'none' | 'blue' | 'amber' | 'purple' =
    gradientVariant !== 'none'
      ? gradientVariant
      : blueGradient
      ? 'blue'
      : 'none';

  const gradientStyles: Record<'blue' | 'amber' | 'purple', string> = {
    blue: 'border-blue-200/90 bg-gradient-to-r from-blue-100/70 via-sky-50/50 to-surface/95 shadow-[0_2px_12px_rgba(59,130,246,0.06)] hover:-translate-y-0.5 hover:border-blue-400/80 hover:from-blue-200/65 hover:via-sky-50/90 hover:shadow-[0_10px_28px_rgba(59,130,246,0.16)]',
    amber: 'border-amber-200/90 bg-gradient-to-r from-amber-100/70 via-yellow-50/50 to-surface/95 shadow-[0_2px_12px_rgba(245,158,11,0.06)] hover:-translate-y-0.5 hover:border-amber-400/80 hover:from-amber-200/65 hover:via-amber-50/90 hover:shadow-[0_10px_28px_rgba(245,158,11,0.16)]',
    purple: 'border-purple-200/90 bg-gradient-to-r from-purple-100/70 via-violet-50/50 to-surface/95 shadow-[0_2px_12px_rgba(168,85,247,0.06)] hover:-translate-y-0.5 hover:border-purple-400/80 hover:from-purple-200/65 hover:via-violet-50/90 hover:shadow-[0_10px_28px_rgba(168,85,247,0.16)]',
  };

  const joinedGradientStyles: Record<'blue' | 'amber' | 'purple', string> = {
    blue: 'bg-gradient-to-r from-blue-100/70 via-sky-50/50 to-surface hover:from-blue-200/70 hover:via-sky-100/70 hover:to-neutral-100',
    amber: 'bg-gradient-to-r from-amber-100/70 via-yellow-50/50 to-surface hover:from-amber-200/75 hover:via-amber-100/70 hover:to-neutral-100',
    purple: 'bg-gradient-to-r from-purple-100/70 via-violet-50/50 to-surface hover:from-purple-200/70 hover:via-violet-100/70 hover:to-neutral-100',
  };

  const isGoldBadge = Boolean(product.featured || product.isSponsored);
  const goldBadgeTitle = product.isSponsored ? 'Golden Verified Sponsor' : 'Featured Verified';
  const isTopThree = rank >= 1 && rank <= 3;
  const isShimmerTarget = isTopThree || featuredFrame || !!product.featured || !!product.isSponsored;
  const fallbackHref = `/products/${getProductSlug(product)}`;

  const outboundHref = product.url
    ? formatOutboundUrl(product.url, {
        campaign: 'product_row_visit',
        productId: product.id,
        productName: product.name,
      })
    : '';

  const row = (
    <div
      role="button"
      tabIndex={0}
      onClick={handleOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleOpen();
        }
      }}
      data-winter-top-card={isTopThree ? product.id : undefined}
      className={`group relative flex w-full flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
        isTopThree ? 'overflow-visible' : 'overflow-hidden'
      } ${
        joined
          ? `px-3.5 py-2.5 sm:px-5 sm:py-2.5 ${
              effectiveGradient !== 'none'
                ? `${joinedGradientStyles[effectiveGradient]} card-podium-hover`
                : 'bg-surface card-menu-hover'
            }`
          : `rounded-2xl border p-2.5 sm:p-3 ${
              effectiveGradient !== 'none'
                ? `${gradientStyles[effectiveGradient]} card-podium-hover`
                : featuredFrame
                ? 'border-neutral-300/80 bg-gradient-to-r from-neutral-200/65 via-neutral-100/35 to-surface/95 shadow-[0_2px_12px_rgba(0,0,0,0.05)] hover:border-neutral-400 card-tray-hover'
                : 'border-neutral-200/80 bg-surface shadow-2xs hover:border-neutral-300 card-menu-hover'
            }`
      }`}
    >
      {/* Top 3, Featured & Sponsored Left-to-Right Interval Shimmer */}
      {isShimmerTarget && (
        <CardShimmer delay={rank === 1 ? 1 : rank === 2 ? 2 : rank === 3 ? 3 : 'sponsor'} />
      )}

      {/* ─── MOBILE VIEW (< sm): Horizontal Rank + Logo + Info + Upvote layout ─── */}
      <div className="flex sm:hidden items-center gap-2.5 w-full min-w-0">
        {/* Rank medal / number */}
        {rank !== undefined && rank > 0 && (
          <div className="flex w-6 shrink-0 items-center justify-center">
            {showRankMedals && (rank === 1 || rank === 2 || rank === 3) ? (
              <RankMedal rank={rank as 1 | 2 | 3} className="h-6 w-6" variant="coin" />
            ) : (
              <span className="font-mono-num text-xs font-semibold text-neutral-500">
                {rank}
              </span>
            )}
          </div>
        )}

        {/* Logo */}
        <div className="relative flex h-10 w-10 shrink-0">
          <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-neutral-100 bg-surface shadow-2xs transition-all duration-200 group-hover:scale-105 group-hover:border-neutral-300 group-hover:shadow-xs">
            <ProductLogo
              src={product.logoUrl}
              alt={product.name}
              containerClassName="flex h-full w-full items-center justify-center bg-transparent relative"
              iconClassName="h-5 w-5 text-neutral-400 shrink-0"
            />
          </div>
          {showChristmasCap && (
            <ChristmasCap className="z-20 -top-[28%] -left-[22%] h-[72%] w-[86%]" />
          )}
        </div>

        {/* Center Info: Name + Tagline + Metadata */}
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <h3 className="truncate text-[14.5px] font-bold tracking-tight text-neutral-950 group-hover:text-blue-gradient transition-colors">
              <ProductNameLink
                product={product}
                soundEnabled={soundEnabled}
                campaign="product_row"
                onTrackClick={onTrackClick}
                fallbackHref={fallbackHref}
                onFallbackClick={handleOpen}
                className="hover:underline hover:text-blue-gradient transition-colors"
              />
            </h3>
            {isGoldBadge ? (
              <VerifiedBadge variant="gold" className="h-3.5 w-3.5 shrink-0" title={goldBadgeTitle} />
            ) : (
              showVerified && product.verified && (
                <VerifiedBadge className="h-3.5 w-3.5 shrink-0" title="Verified Startup" />
              )
            )}
            {(product.autoRelaunch || product.isRelaunched) && !product.isSponsored && (
              <Rocket
                className="h-3 w-3 text-neutral-400 shrink-0"
                aria-label="Relaunched tool in this weekly round"
              />
            )}
            {product.offerDiscount && (
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-1.5 py-0.5 text-[9px] font-black text-white shadow-xs select-none">
                <Flame className="h-2 w-2 fill-white stroke-white shrink-0" />
                <span>{product.offerDiscount}</span>
              </span>
            )}
          </div>

          <p className="text-[12px] font-normal leading-tight text-neutral-600 line-clamp-1">
            {product.tagline}
          </p>

          <div className="flex items-center gap-2 text-[10.5px] text-neutral-500 min-w-0">
            {primaryCategory && (
              <span className="inline-flex items-center gap-1 text-neutral-500 font-medium min-w-0">
                <Tag className="h-3 w-3 text-neutral-400 shrink-0" />
                <span className="truncate max-w-[105px]">{primaryCategory}</span>
              </span>
            )}
            {founderName && (
              <span className="inline-flex items-center gap-1 min-w-0 text-neutral-500 font-medium">
                {product.creatorAvatar ? (
                  <img
                    src={product.creatorAvatar}
                    alt={founderName}
                    className="h-3.5 w-3.5 shrink-0 rounded-full object-cover border border-neutral-200"
                  />
                ) : (
                  <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-neutral-200 text-[7.5px] font-bold text-neutral-600">
                    {founderInitial}
                  </span>
                )}
                <span className="truncate max-w-[90px]">{founderName}</span>
              </span>
            )}
          </div>
        </div>

        {/* Right: Direct Visit + Upvote */}
        <div className="flex items-center gap-1.5 shrink-0">
          {outboundHref && (
            <a
              href={outboundHref}
              target="_blank"
              rel="noopener"
              onClick={(e) => {
                e.stopPropagation();
                playSound('click', soundEnabled);
                trackOutboundClick(product.id, product.url, product.name, onTrackClick);
              }}
              onKeyDown={(e) => e.stopPropagation()}
              title={`Visit ${product.name}`}
              aria-label={`Visit ${product.name}`}
              className="flex h-10 w-9 items-center justify-center rounded-xl border border-neutral-200 bg-surface text-neutral-500 hover:border-blue-300 hover:text-blue-gradient transition-colors cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          {onUpvote && (
            <button
              type="button"
              onClick={handleUpvote}
              title={upvoted ? 'Remove your upvote' : 'Upvote this product'}
              className={`flex flex-col items-center justify-center rounded-xl border py-2 w-12 shrink-0 transition-all cursor-pointer active:scale-95 ${
                upvoted
                  ? 'border-mint-500 bg-blue-gradient text-white shadow-2xs'
                  : 'border-neutral-200 bg-surface text-neutral-800 hover:border-neutral-400 shadow-2xs'
              }`}
            >
              <ChevronUp className={`h-4 w-4 ${upvoted ? 'text-white' : 'text-neutral-900 fill-neutral-900'}`} />
              <span className="text-xs font-black font-mono-num leading-tight">{product.upvotes ?? 0}</span>
            </button>
          )}
        </div>
      </div>

      {/* ─── DESKTOP VIEW (sm:): Clean horizontal 1-row layout ─── */}
      <div className="hidden sm:flex sm:items-center sm:gap-3 sm:w-full sm:min-w-0">
        {/* Rank medal / number */}
        {rank !== undefined && rank > 0 && (
          <div className="flex shrink-0 items-center justify-center">
            {showRankMedals && (rank === 1 || rank === 2 || rank === 3) ? (
              <RankMedal rank={rank as 1 | 2 | 3} className="h-7 w-7 sm:h-8 sm:w-8" variant="coin" />
            ) : (
              <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full border border-neutral-200/90 bg-neutral-100/90 font-mono-num text-[11px] font-black text-neutral-500 shadow-2xs transition-colors group-hover:border-neutral-300 group-hover:bg-surface group-hover:text-neutral-800">
                {rank}
              </div>
            )}
          </div>
        )}

        {/* Icon tile */}
        <div className="relative flex h-10 w-10 shrink-0 sm:h-11 sm:w-11">
          <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-neutral-100 bg-surface transition-all duration-200 group-hover:scale-105 group-hover:border-neutral-300 group-hover:shadow-xs shadow-2xs">
            <ProductLogo
              src={product.logoUrl}
              alt={product.name}
              containerClassName="flex h-full w-full items-center justify-center bg-transparent relative"
              iconClassName="h-5 w-5 text-neutral-400 shrink-0"
            />
          </div>
          {showChristmasCap && (
            <ChristmasCap className="z-20 -top-[28%] -left-[22%] h-[72%] w-[86%]" />
          )}
        </div>

        {/* Copy — name, byline, tagline */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-[14.5px] font-bold tracking-tight text-neutral-950 sm:text-[15px] group-hover:text-blue-gradient transition-colors">
              <ProductNameLink
                product={product}
                soundEnabled={soundEnabled}
                campaign="product_row"
                onTrackClick={onTrackClick}
                fallbackHref={fallbackHref}
                onFallbackClick={handleOpen}
                className="hover:underline hover:text-blue-gradient focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 rounded-sm transition-colors"
              />
            </h3>
            {isGoldBadge ? (
              <VerifiedBadge variant="gold" className="h-4 w-4 shrink-0" title={goldBadgeTitle} />
            ) : (
              showVerified && product.verified && (
                <VerifiedBadge className="h-4 w-4 shrink-0" title="Verified Startup" />
              )
            )}
            {product.isSponsored && (
              <span
                className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-neutral-400 select-none"
                title="Golden Verified Sponsor"
              >
                <span>Sponsored</span>
              </span>
            )}
            {(product.autoRelaunch || product.isRelaunched) && !product.isSponsored && (
              <span
                className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-neutral-400 select-none"
                title="Relaunched tool in this weekly round"
              >
                <Rocket className="h-3 w-3 text-neutral-400/80 shrink-0" />
                <span>Relaunched</span>
              </span>
            )}
            {product.offerDiscount && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-2 py-0.5 text-[10px] font-black tracking-tight text-white shadow-xs shadow-orange-500/25 transition-transform hover:scale-105 select-none">
                <Flame className="h-2.5 w-2.5 fill-white stroke-white shrink-0" />
                <span>{product.offerDiscount}</span>
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-[12px] font-medium leading-snug text-neutral-600 sm:text-[12.5px]">
            {product.tagline}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-neutral-500">
            {primaryCategory && (
              <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-medium text-neutral-600">
                <Tag className="h-3 w-3 text-neutral-400 shrink-0" />
                {primaryCategory}
              </span>
            )}
            {founderName && (
              <span className="inline-flex items-center gap-1.5 min-w-0 text-[11.5px] font-medium text-neutral-600">
                {product.creatorAvatar ? (
                  <img
                    src={product.creatorAvatar}
                    alt={founderName}
                    className="h-4 w-4 shrink-0 rounded-full object-cover border border-neutral-200"
                  />
                ) : (
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-neutral-200 text-[8px] font-bold text-neutral-600">
                    {founderInitial}
                  </span>
                )}
                <span className="truncate max-w-[140px]">{founderName}</span>
              </span>
            )}
          </div>
        </div>

        {/* Actions: visit link + upvote */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 self-center">
          {outboundHref && (
            <a
              href={outboundHref}
              target="_blank"
              rel="noopener"
              onClick={(e) => {
                e.stopPropagation();
                playSound('click', soundEnabled);
                trackOutboundClick(product.id, product.url, product.name, onTrackClick);
              }}
              onKeyDown={(e) => e.stopPropagation()}
              title={`Visit ${product.name}`}
              aria-label={`Visit ${product.name}`}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200/90 bg-surface text-neutral-500 shadow-2xs group-hover:border-blue-300/80 group-hover:text-blue-gradient hover:bg-blue-50/70 transition-colors cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          {onUpvote && (
            <button
              type="button"
              onClick={handleUpvote}
              title={upvoted ? 'Remove your upvote' : 'Upvote this product'}
              className={`flex flex-col items-center justify-center rounded-xl sm:rounded-2xl border py-2 w-12 transition-all cursor-pointer active:scale-95 ${upvoted
                ? 'border-mint-500 bg-blue-gradient text-white shadow-2xs'
                : 'border-neutral-200 bg-surface text-neutral-800 hover:border-neutral-400 shadow-2xs'
                }`}
            >
              <ChevronUp className={`h-4 w-4 ${upvoted ? 'text-white' : 'text-neutral-900 fill-neutral-900'}`} />
              <span className="text-xs font-black font-mono-num leading-tight">{product.upvotes ?? 0}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (!borderBeam) return row;

  return (
    <BorderBeam size="md" colorVariant="colorful" strength={0.8} className="w-full rounded-2xl">
      {row}
    </BorderBeam>
  );
};
