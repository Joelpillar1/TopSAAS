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
    blue: 'bg-gradient-to-r from-blue-100/70 via-sky-50/50 to-surface hover:from-blue-100/90 hover:via-sky-50/70',
    amber: 'bg-gradient-to-r from-amber-100/70 via-yellow-50/50 to-surface hover:from-amber-100/90 hover:via-amber-50/70',
    purple: 'bg-gradient-to-r from-purple-100/70 via-violet-50/50 to-surface hover:from-purple-100/90 hover:via-violet-50/70',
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
      className={`group relative flex w-full flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4 text-left duration-200 ease-out cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
        isTopThree ? 'overflow-visible' : 'overflow-hidden'
      } ${
        joined
          ? `px-4 py-4 transition-colors sm:px-6 ${
              effectiveGradient !== 'none'
                ? joinedGradientStyles[effectiveGradient]
                : 'bg-surface hover:bg-neutral-50/80'
            }`
          : `rounded-2xl border p-3.5 sm:p-4 transition-all ${
              effectiveGradient !== 'none'
                ? gradientStyles[effectiveGradient]
                : featuredFrame
                ? 'border-neutral-300/80 bg-gradient-to-r from-neutral-200/65 via-neutral-100/35 to-surface/95 shadow-[0_2px_12px_rgba(0,0,0,0.05)] hover:-translate-y-0.5 hover:border-neutral-400 hover:from-neutral-200/90 hover:via-neutral-100/70 hover:shadow-[0_10px_28px_rgba(0,0,0,0.09)]'
                : 'border-neutral-200/80 bg-surface shadow-2xs hover:-translate-y-0.5 hover:border-blue-300/80 hover:bg-neutral-100/80 hover:shadow-[0_10px_28px_-6px_rgba(37,99,235,0.12),0_4px_12px_-2px_rgba(0,0,0,0.05)]'
            }`
      }`}
    >
      {/* Top 3, Featured & Sponsored Left-to-Right Interval Shimmer */}
      {isShimmerTarget && (
        <CardShimmer delay={rank === 1 ? 1 : rank === 2 ? 2 : rank === 3 ? 3 : 'sponsor'} />
      )}

      {/* ─── MOBILE VIEW (< sm): Stacked layout with 100% full-width tagline ─── */}
      <div className="flex sm:hidden flex-col w-full gap-2">
        {/* Top bar: Rank + Logo + Name + Upvote */}
        <div className="flex items-center justify-between gap-2 min-w-0 w-full">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {/* Rank medal / number */}
            {rank !== undefined && rank > 0 && (
              <div className="flex shrink-0 items-center justify-center">
                {showRankMedals && (rank === 1 || rank === 2 || rank === 3) ? (
                  <RankMedal rank={rank as 1 | 2 | 3} className="h-7 w-7" variant="coin" />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full border border-neutral-200/90 bg-neutral-100/90 font-mono-num text-[11px] font-black text-neutral-500 shadow-2xs transition-colors group-hover:border-neutral-300 group-hover:bg-surface group-hover:text-neutral-800">
                    {rank}
                  </div>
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
                  iconClassName="h-4 w-4 text-neutral-400 shrink-0"
                />
              </div>
              {showChristmasCap && (
                <ChristmasCap className="z-20 -top-[28%] -left-[22%] h-[72%] w-[86%]" />
              )}
            </div>

            {/* Product Name & Badges */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="truncate text-sm font-bold tracking-tight text-neutral-950 group-hover:text-blue-gradient transition-colors">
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
                  <span
                    className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-medium text-neutral-400 select-none"
                    title="Relaunched tool in this weekly round"
                  >
                    <Rocket className="h-2.5 w-2.5 text-neutral-400/80 shrink-0" />
                    <span>Relaunched</span>
                  </span>
                )}

                {product.offerDiscount && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-1.5 py-0.5 text-[9px] font-black text-white shadow-xs select-none">
                    <Flame className="h-2 w-2 fill-white stroke-white shrink-0" />
                    <span>{product.offerDiscount}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Visit Link + Upvote Button (Mobile Top-Right) */}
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
                className="flex h-8 w-8 items-center justify-center rounded-xl text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 transition-colors cursor-pointer"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            )}
            {onUpvote && (
              <button
                type="button"
                onClick={handleUpvote}
                title={upvoted ? 'Remove your upvote' : 'Upvote this product'}
                className={`flex flex-col items-center justify-center rounded-xl border py-1 w-10 shrink-0 transition-all cursor-pointer active:scale-95 ${
                  upvoted
                    ? 'border-mint-500 bg-blue-gradient text-white shadow-2xs'
                    : 'border-neutral-200 bg-surface text-neutral-800 hover:border-neutral-400 shadow-2xs'
                }`}
              >
                <ChevronUp className={`h-3.5 w-3.5 ${upvoted ? 'text-white' : 'text-neutral-900 fill-neutral-900'}`} />
                <span className="text-[11px] font-black font-mono-num leading-tight">{product.upvotes ?? 0}</span>
              </button>
            )}
          </div>
        </div>

        {/* Full-width Tagline on Mobile (2 lines max, never truncated to 2-3 words) */}
        <p className="text-[12px] font-medium leading-relaxed text-neutral-600 line-clamp-2 pt-0.5">
          {product.tagline}
        </p>

        {/* Bottom Metadata: Category + Founder */}
        <div className="flex items-center gap-2.5 text-xs text-neutral-500 pt-0.5 min-w-0">
          {primaryCategory && (
            <span className="inline-flex shrink-0 items-center gap-1 text-neutral-600 font-medium text-[11.5px]">
              <Tag className="h-3 w-3 text-neutral-400 shrink-0" />
              <span className="truncate max-w-[120px]">{primaryCategory}</span>
            </span>
          )}
          {founderName && (
            <span className="inline-flex items-center gap-1.5 min-w-0 text-neutral-600 font-medium text-[11.5px]">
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
              <span className="truncate max-w-[120px]">{founderName}</span>
            </span>
          )}
        </div>
      </div>

      {/* ─── DESKTOP VIEW (sm:): Clean horizontal 1-row layout ─── */}
      <div className="hidden sm:flex sm:items-center sm:gap-4 sm:w-full sm:min-w-0">
        {/* Rank medal / number */}
        {rank !== undefined && rank > 0 && (
          <div className="flex shrink-0 items-center justify-center">
            {showRankMedals && (rank === 1 || rank === 2 || rank === 3) ? (
              <RankMedal rank={rank as 1 | 2 | 3} className="h-8 w-8 sm:h-9 sm:w-9" variant="coin" />
            ) : (
              <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-neutral-200/90 bg-neutral-100/90 font-mono-num text-[11px] sm:text-xs font-black text-neutral-500 shadow-2xs transition-colors group-hover:border-neutral-300 group-hover:bg-surface group-hover:text-neutral-800">
                {rank}
              </div>
            )}
          </div>
        )}

        {/* Icon tile */}
        <div className="relative flex h-12 w-12 shrink-0 sm:h-14 sm:w-14">
          <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border border-neutral-100 bg-surface transition-all duration-200 group-hover:scale-105 group-hover:border-neutral-300 group-hover:shadow-xs shadow-2xs">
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
        <div className="min-w-0 flex-1 py-0.5">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-[15px] font-bold tracking-tight text-neutral-950 sm:text-base group-hover:text-blue-gradient transition-colors">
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
          <p className="mt-1 truncate text-[12.5px] font-medium leading-relaxed text-neutral-600 sm:text-[13px]">
            {product.tagline}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-neutral-500">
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
              className="flex h-9 w-9 items-center justify-center rounded-xl text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 transition-colors cursor-pointer"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
          {onUpvote && (
            <button
              type="button"
              onClick={handleUpvote}
              title={upvoted ? 'Remove your upvote' : 'Upvote this product'}
              className={`flex flex-col items-center justify-center rounded-xl sm:rounded-2xl border py-1 sm:py-1.5 w-11 transition-all cursor-pointer active:scale-95 ${upvoted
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
