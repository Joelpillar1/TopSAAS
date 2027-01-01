import React from 'react';
import { ExternalLink } from 'lucide-react';
import { VerifiedBadge } from './VerifiedBadge';
import { Product } from '../types';
import { playSound } from '../utils/sound';
import { ProductLogo } from './ProductLogo';
import { formatOutboundUrl, trackOutboundClick } from '../utils/referral';

interface HeroClaimBannerProps {
  topProduct?: Product;
  soundEnabled: boolean;
  onTrackClick: (productId: string, url: string) => void;
}

export const HeroClaimBanner: React.FC<HeroClaimBannerProps> = ({
  topProduct,
  soundEnabled,
  onTrackClick,
}) => {
  if (!topProduct) return null;

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    playSound('click', soundEnabled);
    trackOutboundClick(topProduct.id, topProduct.url, topProduct.name, onTrackClick);
  };

  return (
    <a
      id="hero-claim-banner"
      href={formatOutboundUrl(topProduct.url, {
        campaign: 'hero_claim_banner',
        productId: topProduct.id,
        productName: topProduct.name,
      })}
      target="_blank"
      rel="noopener"
      onClick={handleClick}
        className="group relative flex items-center justify-between overflow-hidden rounded-xl border border-neutral-200 bg-surface px-3.5 py-3 sm:px-4 sm:py-3 hover:-translate-y-0.5 hover:bg-neutral-100/80 hover:border-blue-300/80 hover:shadow-md transition-all duration-200 cursor-pointer text-left block w-full"
      >
      {/* Left: Featured Product Info */}
      <div className="flex items-center gap-3 min-w-0 flex-1">

        {/* Favicon / Avatar */}
        <ProductLogo
          src={topProduct.logoUrl}
          alt={topProduct.name}
          containerClassName="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-neutral-200 bg-neutral-100 shadow-2xs group-hover:border-neutral-300 transition-all relative"
          iconClassName="h-4 w-4 text-neutral-500 shrink-0"
        />

        {/* Name & Tagline */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs sm:text-sm font-black tracking-tight text-neutral-950 group-hover:underline">
              {topProduct.name}
            </span>
            {(topProduct.featured || topProduct.isSponsored) ? (
              <VerifiedBadge
                variant="gold"
                className="h-3.5 w-3.5 shrink-0"
                title={topProduct.isSponsored ? 'Golden Verified Sponsor' : 'Featured Verified'}
              />
            ) : (
              topProduct.verified && (
                <VerifiedBadge className="h-3.5 w-3.5 shrink-0" title="Verified Startup" />
              )
            )}
            <span className="text-[11px] text-neutral-500 hidden sm:inline truncate max-w-md">
              — {topProduct.tagline}
            </span>
          </div>
          <p className="text-[11px] font-medium text-neutral-500 line-clamp-1 sm:hidden">
            {topProduct.tagline}
          </p>
        </div>
      </div>

      {/* Right: Category & Subtle External Link Icon */}
      <div className="flex items-center gap-2 shrink-0 pl-2">
        {topProduct.category && (
          <span className="hidden md:inline-block rounded-md border border-neutral-200 bg-neutral-100 px-2 py-0.5 text-[10px] font-bold text-neutral-600">
            {topProduct.category}
          </span>
        )}
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-100 text-neutral-600 group-hover:bg-ink-950 group-hover:text-white transition-all">
          <ExternalLink className="h-3.5 w-3.5" />
        </div>
      </div>
    </a>
  );
};
