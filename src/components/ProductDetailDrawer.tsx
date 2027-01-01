import React from 'react';
import { X, Crown, ExternalLink, Share2, Trophy, ChevronUp } from 'lucide-react';
import { VerifiedBadge } from './VerifiedBadge';
import { Product } from '../types';
import { playSound } from '../utils/sound';
import { ProductLogo } from './ProductLogo';
import { RichText } from './RichText';
import { sanitizeRichText } from '../utils/richText';
import { formatOutboundUrl, trackOutboundClick } from '../utils/referral';

interface ProductDetailDrawerProps {
  product: Product | null;
  topProduct?: Product | null;
  onClose: () => void;
  onShare: (product: Product) => void;
  onTrackClick: (productId: string, url: string) => void;
  soundEnabled: boolean;
}

export const ProductDetailDrawer: React.FC<ProductDetailDrawerProps> = ({
  product,
  onClose,
  onShare,
  onTrackClick,
  soundEnabled,
}) => {
  if (!product) return null;

  const isRankOne = product.rank === 1;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 font-sans">
      <div className="relative h-full w-full max-w-md bg-surface border-l border-neutral-200 p-6 shadow-2xl flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right duration-200 text-black">
        {/* Top Header */}
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
            <div className="flex items-center gap-2">
              <span className="font-mono-num text-xs font-black  text-black">
                Product Profile
              </span>
              <span className="text-neutral-300">•</span>
              <span className="text-xs font-bold text-neutral-600">Ranked #{product.rank}</span>
            </div>
            <button
              onClick={onClose}
              className="rounded-xl p-2 text-neutral-400 hover:bg-neutral-100 hover:text-black transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Product Header */}
          <div className="mt-5 flex items-start gap-3.5">
            <ProductLogo
              src={product.logoUrl}
              alt={product.name}
              containerClassName="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-2xs"
              iconClassName="h-6 w-6 text-black shrink-0"
              badge={
                isRankOne ? (
                  <div className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black text-white shadow-2xs z-20">
                    <Crown className="h-3 w-3 fill-white" />
                  </div>
                ) : null
              }
            />

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-black text-black tracking-tight truncate">
                  {product.name}
                </h3>
                {(product.featured || product.isSponsored) ? (
                  <VerifiedBadge
                    variant="gold"
                    className="h-4 w-4 shrink-0"
                    title={product.isSponsored ? 'Golden Verified Sponsor' : 'Featured Verified'}
                  />
                ) : (
                  product.verified && (
                    <VerifiedBadge className="h-4 w-4 shrink-0" title="Verified Startup" />
                  )
                )}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
          <a
            href={formatOutboundUrl(product.url, {
              campaign: 'product_drawer_link',
              productId: product.id,
              productName: product.name,
            })}
            target="_blank"
            rel="noopener"
            onClick={() => trackOutboundClick(product.id, product.url, product.name, onTrackClick)}
            className="inline-flex items-center gap-1 text-xs font-bold text-black hover:underline"
          >
                  <span>{product.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                {product.twitterHandle && (
                  <span className="text-xs text-neutral-400 font-medium">
                    {product.twitterHandle}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Tagline */}
          <p className="mt-3 text-xs text-neutral-600 font-medium leading-relaxed">
            {product.tagline}
          </p>

          {/* Key Metrics Grid */}
          <div className="mt-5 grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 shadow-2xs">
              <div className="text-[10px] font-bold  text-neutral-500 truncate">
                Upvotes
              </div>
              <div className="font-mono-num text-base font-black text-black mt-0.5 flex items-center gap-1">
                <ChevronUp className="h-3.5 w-3.5 text-blue-gradient shrink-0" />
                <span>{(product.upvotes ?? 0).toLocaleString()}</span>
              </div>
            </div>

            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 shadow-2xs">
              <div className="text-[10px] font-bold  text-neutral-500 truncate">
                Rank
              </div>
              <div className="font-mono-num text-base font-black text-black mt-0.5 flex items-center gap-1">
                <Trophy className="h-3.5 w-3.5 text-black shrink-0" />
                <span>#{product.rank}</span>
              </div>
            </div>

            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 shadow-2xs">
              <div className="text-[10px] font-bold  text-neutral-500 truncate">
                Category
              </div>
              <div className="text-xs font-black text-black mt-1 truncate">
                {product.category}
              </div>
            </div>
          </div>

          {/* About */}
          {(() => {
            const cleanDesc = sanitizeRichText(product.description);
            const isBoilerplate = !cleanDesc || /is a high-quality product in the .* ecosystem/i.test(cleanDesc);
            if (!isBoilerplate && cleanDesc) {
              return (
                <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-1">
                  <h4 className="text-xs font-bold text-neutral-800">About</h4>
                  <RichText html={cleanDesc} className="text-xs text-neutral-600 leading-relaxed font-normal" />
                </div>
              );
            }
            return null;
          })()}

          {/* Problem */}
          {Boolean(sanitizeRichText(product.problemItSolves)) && (
            <div className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-1">
              <h4 className="text-xs font-bold text-neutral-800">Problem It Solves</h4>
              <RichText html={product.problemItSolves} className="text-xs text-neutral-600 leading-relaxed font-normal" />
            </div>
          )}

          {/* Solution */}
          {Boolean(sanitizeRichText(product.solution)) && (
            <div className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-1">
              <h4 className="text-xs font-bold text-neutral-800">The Solution</h4>
              <RichText html={product.solution} className="text-xs text-neutral-600 leading-relaxed font-normal" />
            </div>
          )}

          {/* Why Different */}
          {Boolean(sanitizeRichText(product.uniqueSellingPoint)) && (
            <div className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-1">
              <h4 className="text-xs font-bold text-neutral-800">Why It's Different</h4>
              <RichText html={product.uniqueSellingPoint} className="text-xs text-neutral-600 leading-relaxed font-normal" />
            </div>
          )}
        </div>

        {/* Bottom CTAs */}
        <div className="pt-4 border-t border-neutral-200 mt-4 space-y-2">
          <a
            href={formatOutboundUrl(product.url, {
              campaign: 'product_drawer_cta',
              productId: product.id,
              productName: product.name,
            })}
            target="_blank"
            rel="noopener"
            onClick={() => {
              playSound('click', soundEnabled);
              trackOutboundClick(product.id, product.url, product.name, onTrackClick);
            }}
            className="btn-primary w-full flex items-center justify-center gap-2 rounded-xl py-3 text-xs font-black text-white cursor-pointer min-h-[44px]"
          >
            <span>Visit Website</span>
            <ExternalLink className="h-4 w-4" />
          </a>

          <button
            onClick={() => {
              playSound('click', soundEnabled);
              onShare(product);
            }}
            className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-surface py-2.5 text-xs font-bold text-black hover:bg-neutral-100 cursor-pointer min-h-[40px]"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Share Profile</span>
          </button>
        </div>
      </div>
    </div>
  );
};
