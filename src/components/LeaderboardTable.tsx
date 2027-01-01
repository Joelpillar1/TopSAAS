import React from 'react';
import { Share2, ExternalLink, ChevronUp, Megaphone, MessageCircle } from 'lucide-react';
import { VerifiedBadge } from './VerifiedBadge';
import { Product } from '../types';
import { playSound } from '../utils/sound';
import { isProductUpvoted } from '../utils/db';
import { ProductLogo } from './ProductLogo';
import { RankMedal } from './RankMedal';
import { HeroClaimBanner } from './HeroClaimBanner';
import { BorderBeam } from './BorderBeam';
import { openOutboundUrl } from '../utils/referral';
import { ProductNameLink } from './ProductNameLink';

interface LeaderboardTableProps {
  products: Product[];
  soundEnabled: boolean;
  featuredProductId?: string | null;
  onShareProduct: (product: Product) => void;
  onTrackClick: (productId: string, url: string) => void;
  /** When provided, clicking a row opens the in-app product page. */
  onOpenDetail?: (product: Product) => void;
  /** When provided the table shows upvote controls */
  onUpvote?: (product: Product) => void;
  upvotedIds?: Set<string>;
  startIndex?: number;
  commentCounts?: Record<string, number>;
  showSponsor?: boolean;
  sponsorProduct?: Product | null;
  onOpenFeaturedSpotModal?: () => void;
}

export const LeaderboardTable: React.FC<LeaderboardTableProps> = ({
  products,
  soundEnabled,
  featuredProductId,
  onShareProduct,
  onTrackClick,
  onOpenDetail,
  onUpvote,
  upvotedIds,
  startIndex = 0,
  commentCounts,
  showSponsor = false,
  sponsorProduct,
  onOpenFeaturedSpotModal,
}) => {
  return (
    <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-xs transition-all">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="border-b border-neutral-200 bg-neutral-100/70 text-[11px] font-bold text-neutral-600">
              <th className="py-3 pl-4 pr-2 w-16 text-center">Rank</th>
              <th className="py-3 px-4">Product</th>
              {onUpvote && <th className="py-3 px-4 text-center w-28">Upvotes</th>}
              <th className="py-3 px-4 text-center hidden md:table-cell w-36">Category</th>
              <th className="py-3 px-4 text-center hidden lg:table-cell w-24">Feedback</th>
              <th className="py-3 pr-4 pl-2 text-right w-28">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {/* Sponsor Spotlight inside the list on Page 1 (Matches SaaS Ideas page style) */}
            {startIndex === 0 && showSponsor && (
              <tr className="border-b border-neutral-200 bg-neutral-50/70">
                <td colSpan={6} className="p-2 sm:p-2.5">
                  {sponsorProduct ? (
                    <HeroClaimBanner
                      topProduct={sponsorProduct}
                      soundEnabled={soundEnabled}
                      onTrackClick={onTrackClick}
                    />
                  ) : (
                    <BorderBeam size="md" colorVariant="colorful" strength={0.7} className="w-full rounded-[22px]">
                      <div className="rounded-[22px] bg-gradient-to-b from-neutral-100 via-neutral-100/90 to-neutral-200/75 p-1">
                        <button
                          type="button"
                          onClick={() => {
                            playSound('click', soundEnabled);
                            onOpenFeaturedSpotModal?.();
                          }}
                          className="group flex w-full items-center justify-between gap-3 rounded-[18px] border border-neutral-200/70 bg-gradient-to-br from-surface via-surface to-neutral-100/85 px-3.5 py-2.5 sm:px-4 text-left transition-all shadow-2xs hover:shadow-sm cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface ring-1 ring-neutral-200/80 shadow-2xs">
                              <Megaphone className="h-4 w-4 text-neutral-700" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1 min-w-0">
                                <p className="truncate text-xs font-extrabold tracking-tight text-neutral-950">
                                  Put your product here
                                </p>
                                <VerifiedBadge variant="gold" className="h-3.5 w-3.5 shrink-0" title="Featured Verified" />
                              </div>
                              <p className="text-[11px] text-neutral-500 font-normal truncate">
                                Pinned above every listing · From $15/wk
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full border border-neutral-200/80 bg-surface px-3 py-1 text-[11px] font-bold text-neutral-800 group-hover:text-blue-600 shadow-2xs transition-colors">
                            Reserve ↗
                          </span>
                        </button>
                      </div>
                    </BorderBeam>
                  )}
                </td>
              </tr>
            )}

            {/* Standard Products */}
            {products.map((product, index) => {
              const rank = startIndex + index + 1;

              const handleRowClick = () => {
                if (onOpenDetail) {
                  playSound('click', soundEnabled);
                  onOpenDetail(product);
                  return;
                }
                playSound('click', soundEnabled);
                openOutboundUrl(product.url, {
                  productId: product.id,
                  productName: product.name,
                  campaign: 'leaderboard_table',
                  onTrackClick,
                });
              };

              const handleVisit = (e: React.MouseEvent) => {
                e.stopPropagation();
                playSound('click', soundEnabled);
                openOutboundUrl(product.url, {
                  productId: product.id,
                  productName: product.name,
                  campaign: 'leaderboard_table',
                  onTrackClick,
                });
              };

              const isUpvoted = isProductUpvoted(product.id, upvotedIds);

              const rowHighlightClass = (() => {
                if (rank === 1) return 'bg-[#FDF7F4] card-menu-hover';
                if (rank === 2) return 'bg-neutral-50/70 card-menu-hover';
                if (rank === 3) return 'bg-neutral-50/40 card-menu-hover';
                return 'card-menu-hover';
              })();

              return (
                <tr
                  key={product.id}
                  id={`product-row-${product.id}`}
                  onClick={(e) => {
                    const target = e.target as HTMLElement;
                    if (target.closest('button') || target.closest('a')) return;
                    handleRowClick();
                  }}
                  className={`group transition-all duration-200 cursor-pointer relative ${rowHighlightClass}`}
                >
                  {/* Rank Column */}
                  <td className="py-3.5 pl-4 pr-2 text-center align-middle relative">
                    <div className="flex justify-center items-center">
                      {rank === 1 || rank === 2 || rank === 3 ? (
                        <RankMedal rank={rank as 1 | 2 | 3} className="h-6 w-6" />
                      ) : (
                        <span className="font-mono-num text-xs font-bold text-neutral-400 group-hover:text-neutral-700 transition-colors">
                          #{rank}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Product Column */}
                  <td className="py-3.5 px-4 align-middle">
                    <div className="flex items-center gap-3">
                      <ProductLogo
                        src={product.logoUrl}
                        alt={product.name}
                        containerClassName="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-neutral-200 bg-neutral-100 shadow-2xs group-hover:border-neutral-300 group-hover:scale-105 transition-all"
                        iconClassName="h-5 w-5 text-neutral-500 group-hover:text-neutral-700 shrink-0 transition-colors"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <ProductNameLink
                            product={product}
                            soundEnabled={soundEnabled}
                            campaign="leaderboard_table"
                            onTrackClick={onTrackClick}
                            className="font-bold text-neutral-950 hover:text-blue-gradient hover:underline transition-colors text-sm truncate"
                            fallbackClassName="font-bold text-neutral-950 group-hover:text-blue-gradient transition-colors text-sm truncate"
                          />
                          {(product.featured || product.isSponsored) ? (
                            <VerifiedBadge
                              variant="gold"
                              className="h-3.5 w-3.5"
                              title={product.isSponsored ? 'Golden Verified Sponsor' : 'Featured Verified'}
                            />
                          ) : (
                            product.verified && (
                              <VerifiedBadge className="h-3.5 w-3.5" title="Verified Startup" />
                            )
                          )}
                          {product.offerDiscount && (
                            <span className="rounded bg-mint-50 border border-mint-200 px-1.5 py-px text-[9px] font-black text-blue-gradient shrink-0">
                              {product.offerDiscount}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-neutral-600 line-clamp-1 max-w-lg mt-0.5 font-normal group-hover:text-neutral-800 transition-colors">
                          {product.tagline}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* Upvotes Column */}
                  {onUpvote && (
                    <td className="py-3.5 px-4 text-center align-middle">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpvote(product);
                        }}
                        title={isUpvoted ? 'Remove your upvote' : 'Upvote this product'}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                          isUpvoted
                            ? 'border-mint-500 bg-blue-gradient text-white shadow-xs'
                            : 'border-neutral-200 bg-surface text-neutral-700 hover:border-mint-500/60 hover:text-blue-gradient hover:bg-mint-50'
                        }`}
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                        <span className="font-mono-num">{product.upvotes ?? 0}</span>
                      </button>
                    </td>
                  )}

                  {/* Category Column */}
                  <td className="py-3.5 px-4 text-center hidden md:table-cell align-middle">
                    <span className="rounded-md border border-neutral-200 bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-600 group-hover:border-neutral-300 group-hover:text-neutral-900 transition-colors">
                      {product.category}
                    </span>
                  </td>

                  {/* Feedback / Comments Column */}
                  <td className="py-3.5 px-4 text-center hidden lg:table-cell align-middle">
                    <span className="inline-flex items-center gap-1 text-xs text-neutral-500 group-hover:text-neutral-700">
                      <MessageCircle className="h-3.5 w-3.5 text-neutral-400 group-hover:text-neutral-600 transition-colors" />
                      <span className="font-mono-num">{commentCounts?.[product.id] ?? 0}</span>
                    </span>
                  </td>

                  {/* Actions Column */}
                  <td className="py-3.5 pr-4 pl-2 text-right align-middle">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onShareProduct(product);
                        }}
                        title="Share launch banner & details"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-neutral-200 bg-surface text-neutral-500 hover:text-neutral-950 hover:border-neutral-300 hover:bg-neutral-100 transition-colors cursor-pointer"
                      >
                        <Share2 className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={handleVisit}
                        title="Visit website"
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700 hover:bg-ink-950 hover:text-white transition-all cursor-pointer"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
