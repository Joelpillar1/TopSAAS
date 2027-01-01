import React, { useRef, useState, useEffect } from 'react';
import { Plus, ArrowUpRight } from 'lucide-react';
import { Product } from '../types';
import { playSound } from '../utils/sound';
import { VerifiedBadge } from './VerifiedBadge';
import { ProductLogo } from './ProductLogo';
import { getWebsiteFavicon } from '../utils/logo';
import { openOutboundUrl } from '../utils/referral';

import { SaaSIdeasMobileSponsor, MobileSponsorSlotDef } from './SaaSIdeasMobileSponsor';
import { LastWeekTopThreeCard, LaunchProductRailCard } from './RightRailCards';

export const DIRECTORY_MOBILE_SLOTS: MobileSponsorSlotDef[] = [
  { id: 'dir-1', title: 'Advertise your product', subtitle: 'Your product on a Sponsor card across the site.' },
  { id: 'dir-2', title: 'Advertise your product', subtitle: 'Your product on a Sponsor card across the site.' },
  { id: 'dir-3', title: 'Advertise your product', subtitle: 'Your product on a Sponsor card across the site.' },
  { id: 'dir-4', title: 'Advertise your product', subtitle: 'Your product on a Sponsor card across the site.' },
  { id: 'dir-5', title: 'Advertise your product', subtitle: 'Your product on a Sponsor card across the site.' },
  { id: 'dir-6', title: 'Advertise your product', subtitle: 'Your product on a Sponsor card across the site.' },
];

interface HeroSponsorRailsProps {
  sponsors?: Product[];
  lastWeeksTop3?: Product[];
  lastWeekLabel?: string;
  soundEnabled: boolean;
  isLoading?: boolean;
  onTrackClick?: (productId: string, url: string) => void;
  onOpenProduct?: (product: Product) => void;
  onOpenFeaturedSpotModal?: () => void;
  onNavigateToDirectory?: () => void;
  /** Opens the profile's My Launches tab where a product can be chosen for Verified Launch. */
  onGoToMyLaunches?: () => void;
  unverifiedStartup?: { name: string; logoUrl?: string; url?: string } | null;
  onSeeListing?: () => void;
  onNavigateToBlog?: () => void;
  onOpenPricing?: () => void;
  children: React.ReactNode; // The HomeHero and leaderboard components in the center
  footer?: React.ReactNode;
  enabled?: boolean;
  fixedRails?: boolean;
  hideMobileSponsor?: boolean;
  /** Custom left navigation rail node (replaces the old left sponsor rail on xl+) */
  navRail?: React.ReactNode;
}

/** Skeleton loader for ad cards matching the exact dimensions and spacing */
export const SkeletonAdCard: React.FC = () => (
  <div className="flex-none flex min-h-[104px] w-full flex-col justify-between rounded-2xl border border-neutral-200/80 bg-surface p-2.5 text-left shadow-2xs overflow-hidden">
    <div className="flex items-center gap-2">
      <div
        className="h-6 w-6 xl:h-7 xl:w-7 shrink-0 rounded-lg animate-pulse bg-gradient-to-r from-neutral-200 via-neutral-100 to-neutral-200 bg-[length:200%_100%]"
        style={{ animation: 'shimmer 1.5s infinite linear' }}
      />
      <div
        className="h-3 w-24 xl:w-28 rounded animate-pulse bg-gradient-to-r from-neutral-200 via-neutral-100 to-neutral-200 bg-[length:200%_100%]"
        style={{ animation: 'shimmer 1.5s infinite linear' }}
      />
    </div>

    <div className="mt-1 space-y-1">
      <div
        className="h-2 w-full rounded animate-pulse bg-gradient-to-r from-neutral-200 via-neutral-100 to-neutral-200 bg-[length:200%_100%]"
        style={{ animation: 'shimmer 1.5s infinite linear' }}
      />
      <div
        className="h-2 w-3/4 rounded animate-pulse bg-gradient-to-r from-neutral-200 via-neutral-100 to-neutral-200 bg-[length:200%_100%]"
        style={{ animation: 'shimmer 1.5s infinite linear' }}
      />
    </div>

    <div className="mt-1 flex items-center justify-between">
      <div
        className="h-4 w-16 rounded-md animate-pulse bg-gradient-to-r from-neutral-200 via-neutral-100 to-neutral-200 bg-[length:200%_100%]"
        style={{ animation: 'shimmer 1.5s infinite linear' }}
      />
      <div
        className="h-2.5 w-12 rounded animate-pulse bg-gradient-to-r from-neutral-200 via-neutral-100 to-neutral-200 bg-[length:200%_100%]"
        style={{ animation: 'shimmer 1.5s infinite linear' }}
      />
    </div>
  </div>
);

const ActiveSponsorCard: React.FC<{
  product: Product;
  soundEnabled: boolean;
  onTrackClick?: (productId: string, url: string) => void;
  onOpenProduct?: (product: Product) => void;
}> = ({ product, soundEnabled, onTrackClick, onOpenProduct }) => {
  const logoSrc = product.logoUrl || (product.url ? getWebsiteFavicon(product.url) : '') || '';

  const handleClick = () => {
    playSound('click', soundEnabled);
    if (product.url) {
      openOutboundUrl(product.url, {
        productId: product.id,
        productName: product.name,
        campaign: 'side_sponsor_rail',
        onTrackClick,
      });
    } else {
      onOpenProduct?.(product);
    }
  };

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
      className="group flex w-full items-center gap-3 rounded-[20px] bg-surface px-3 py-3 text-left shadow-2xs card-tray-hover cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
    >
      <ProductLogo
        src={logoSrc}
        alt={product.name}
        width={44}
        height={44}
        containerClassName="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-neutral-200/70 bg-surface"
        iconClassName="h-5 w-5 text-neutral-400"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <h4 className="truncate text-[14px] font-bold tracking-tight text-neutral-950">
            {product.name}
          </h4>
          <VerifiedBadge
            variant="gold"
            className="h-3.5 w-3.5 shrink-0"
            title="Golden Verified Sponsor"
          />
        </div>
        {product.tagline && (
          <p className="mt-0.5 text-[12px] font-normal leading-snug text-neutral-500 line-clamp-2">
            {product.tagline}
          </p>
        )}
      </div>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 transition-colors group-hover:bg-neutral-200 group-hover:text-neutral-950">
        <ArrowUpRight className="h-3.5 w-3.5 stroke-[2]" />
      </span>
    </div>
  );
};

const RailOpenSlotCard: React.FC<{
  soundEnabled: boolean;
  onOpenModal?: () => void;
}> = ({ soundEnabled, onOpenModal }) => {
  const handleClick = () => {
    playSound('click', soundEnabled);
    onOpenModal?.();
  };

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
      className="group flex w-full items-center gap-3 rounded-[20px] px-3 py-3 text-left card-tray-hover cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface text-neutral-500 shadow-2xs transition-colors group-hover:text-neutral-950">
        <Plus className="h-5 w-5 stroke-[1.5]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-bold tracking-tight text-neutral-950">
          Your product here
        </span>
        <span className="block text-[12px] font-normal leading-snug text-neutral-500">
          Reach founders on every page.
        </span>
        <span className="mt-0.5 block text-[12px] font-semibold leading-snug text-neutral-900">
          From $10/week
        </span>
      </span>
      <ArrowUpRight className="h-4 w-4 shrink-0 text-neutral-700 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </div>
  );
};

interface TickerItem {
  id: string;
  type: 'sponsor' | 'cta';
  product?: Product;
  title?: string;
  badge?: string;
}

const TickerItemPill: React.FC<{
  item: TickerItem;
  soundEnabled: boolean;
  onTrackClick?: (productId: string, url: string) => void;
  onOpenProduct?: (product: Product) => void;
  onOpenFeaturedSpotModal?: () => void;
}> = ({ item, soundEnabled, onTrackClick, onOpenProduct, onOpenFeaturedSpotModal }) => {
  if (item.type === 'sponsor' && item.product) {
    const p = item.product;
    const handleClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      playSound('click', soundEnabled);
      if (p.url) {
        openOutboundUrl(p.url, {
          productId: p.id,
          productName: p.name,
          campaign: 'mobile_ticker_sponsor',
          onTrackClick,
        });
      } else {
        onOpenProduct?.(p);
      }
    };

    return (
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-2 px-3.5 sm:px-4 h-9 sm:h-10 text-xs sm:text-[13px] font-semibold text-neutral-800 hover:text-black bg-surface rounded-xl border border-neutral-200/90 hover:border-blue-300 shadow-2xs hover:shadow-xs transition-all shrink-0 group cursor-pointer"
      >
        {p.logoUrl ? (
          <img
            src={p.logoUrl}
            alt={p.name}
            width={18}
            height={18}
            className="h-4.5 w-4.5 rounded-lg object-contain shrink-0 border border-neutral-200/80 bg-surface"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <span className="text-sm">🔥</span>
        )}
        <span className="font-bold text-neutral-900 group-hover:underline">
          {p.name}
        </span>
        <VerifiedBadge variant="gold" className="h-3.5 w-3.5 shrink-0" title="Golden Verified Sponsor" />
        {p.tagline && (
          <span className="text-[11px] sm:text-xs text-neutral-500 font-normal max-w-[150px] truncate hidden xs:inline">
            — {p.tagline}
          </span>
        )}
      </button>
    );
  }

  // CTA item - Dashed barricade frame matching the ad card border radius (rounded-xl)
  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    playSound('click', soundEnabled);
    onOpenFeaturedSpotModal?.();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 h-9 sm:h-10 text-xs sm:text-[13px] font-bold text-neutral-800 hover:text-blue-gradient bg-surface/90 hover:bg-blue-50/50 rounded-xl border border-dashed border-neutral-300 hover:border-blue-400 transition-all shrink-0 cursor-pointer group shadow-2xs"
    >
      <span className="text-neutral-700 group-hover:text-blue-gradient font-bold transition-colors">
        {item.badge || 'Claim spot'}
      </span>
    </button>
  );
};

function buildTickerItems(sponsors: Product[]): TickerItem[] {
  const active = (sponsors || []).filter(
    (p) => p.isSponsored && (p.sponsorExpiresAt ? p.sponsorExpiresAt > Date.now() : true)
  );

  const base: TickerItem[] = [];

  if (active.length > 0) {
    active.forEach((sp, i) => {
      base.push({ id: `sp-${sp.id}-${i}`, type: 'sponsor', product: sp });
    });
    base.push({ id: 'cta-1', type: 'cta', badge: 'Claim spot' });
    base.push({ id: 'cta-2', type: 'cta', badge: 'Claim spot' });
  } else {
    base.push({ id: 'cta-open-1', type: 'cta', badge: 'Claim spot' });
    base.push({ id: 'cta-open-2', type: 'cta', badge: 'Claim spot' });
    base.push({ id: 'cta-open-3', type: 'cta', badge: 'Claim spot' });
    base.push({ id: 'cta-open-4', type: 'cta', badge: 'Claim spot' });
  }

  // Repeat enough times for a seamless, continuous infinite loop
  const repeat = Math.max(3, Math.ceil(8 / Math.max(1, base.length)));
  return Array.from({ length: repeat }, () => base).flat();
}

/**
 * Upper infinite scrolling ticker for mobile (placed directly ABOVE the top nav bar)
 */
export const MobileTopSponsorTicker: React.FC<{
  sponsors?: Product[];
  soundEnabled: boolean;
  enabled?: boolean;
  onTrackClick?: (productId: string, url: string) => void;
  onOpenProduct?: (product: Product) => void;
  onOpenFeaturedSpotModal?: () => void;
}> = ({
  sponsors = [],
  soundEnabled,
  enabled = true,
  onTrackClick,
  onOpenProduct,
  onOpenFeaturedSpotModal,
}) => {
  if (enabled === false) return null;
  const items = React.useMemo(() => buildTickerItems(sponsors), [sponsors]);

  return (
    <div className="block lg:hidden w-full bg-surface/95 backdrop-blur-md border-b border-neutral-200/80 overflow-hidden relative select-none h-13 sm:h-14">
      {/* Edge gradient fade masks */}
      <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-surface via-surface/80 to-transparent z-10" />
      <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-surface via-surface/80 to-transparent z-10" />

      <div className="animate-marquee-infinite flex items-center h-full w-max gap-2.5 px-2">
        {items.map((item, idx) => (
          <TickerItemPill
            key={`top-${item.id}-${idx}`}
            item={item}
            soundEnabled={soundEnabled}
            onTrackClick={onTrackClick}
            onOpenProduct={onOpenProduct}
            onOpenFeaturedSpotModal={onOpenFeaturedSpotModal}
          />
        ))}
      </div>
    </div>
  );
};

/**
 * Sticky bottom infinite scrolling ticker for mobile (fixed at bottom of screen)
 */
export const MobileBottomStickySponsorTicker: React.FC<{
  sponsors?: Product[];
  soundEnabled: boolean;
  enabled?: boolean;
  onTrackClick?: (productId: string, url: string) => void;
  onOpenProduct?: (product: Product) => void;
  onOpenFeaturedSpotModal?: () => void;
}> = ({
  sponsors = [],
  soundEnabled,
  enabled = true,
  onTrackClick,
  onOpenProduct,
  onOpenFeaturedSpotModal,
}) => {
  if (enabled === false) return null;
  const items = React.useMemo(() => buildTickerItems(sponsors), [sponsors]);

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 block lg:hidden w-full bg-surface/95 backdrop-blur-md border-t border-neutral-200/90 shadow-xs overflow-hidden select-none h-13 sm:h-14">
      {/* Edge gradient fade masks */}
      <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-surface via-surface/80 to-transparent z-10" />
      <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-surface via-surface/80 to-transparent z-10" />

      <div className="animate-marquee-reverse flex items-center h-full w-max gap-2.5 px-2">
        {items.map((item, idx) => (
          <TickerItemPill
            key={`bot-${item.id}-${idx}`}
            item={item}
            soundEnabled={soundEnabled}
            onTrackClick={onTrackClick}
            onOpenProduct={onOpenProduct}
            onOpenFeaturedSpotModal={onOpenFeaturedSpotModal}
          />
        ))}
      </div>
    </div>
  );
};

export const HeroSponsorRails: React.FC<HeroSponsorRailsProps> = ({
  sponsors = [],
  lastWeeksTop3 = [],
  lastWeekLabel,
  soundEnabled,
  isLoading = false,
  onTrackClick,
  onOpenProduct,
  onOpenFeaturedSpotModal,
  onNavigateToDirectory,
  onGoToMyLaunches,
  unverifiedStartup,
  onSeeListing,
  onNavigateToBlog,
  onOpenPricing,
  children,
  footer,
  enabled = true,
  fixedRails = false,
  hideMobileSponsor = false,
  navRail,
}) => {
  if (!enabled) {
    return (
      <div className="relative w-full">
        <div className="flex flex-col xl:flex-row items-center xl:items-start justify-between gap-4 xl:gap-0 w-full">
          {navRail && (
            <aside
              aria-label="Main navigation"
              className="hidden xl:block w-[232px] min-[1380px]:w-[244px] 2xl:w-[264px] shrink-0 sticky top-[var(--promo-banner-offset,0px)] -mt-2 self-start h-[calc(100vh-var(--promo-banner-offset,0px))] xl:bg-surface"
            >
              {navRail}
            </aside>
          )}
          <div className="flex-1 w-full max-w-2xl xl:max-w-none mx-auto min-w-0 flex flex-col gap-4 pb-16 lg:pb-6 pt-1 xl:-mt-2 xl:pt-2 xl:px-5 xl:bg-surface xl:border-x xl:border-neutral-200/90">
            {children}
            {footer}
          </div>
          {navRail && (
            <div aria-hidden="true" className="hidden xl:block shrink-0 w-[280px] min-[1380px]:w-[300px] 2xl:w-[340px] xl:bg-surface" />
          )}
        </div>
      </div>
    );
  }

  // Filter active sponsors that have not expired
  const activeSponsors = (sponsors || []).filter(
    (p) => p.isSponsored && (p.sponsorExpiresAt ? p.sponsorExpiresAt > Date.now() : true)
  );

  const heroBannerRef = useRef<HTMLDivElement | null>(null);
  const [isStickySponsorVisible, setIsStickySponsorVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (!heroBannerRef.current) return;
      const rect = heroBannerRef.current.getBoundingClientRect();
      setIsStickySponsorVisible(rect.bottom < 52);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  void fixedRails;

  return (
    <div className="relative w-full">
      {/* Mobile Floating Sticky Sponsor under Top Nav when scrolled down */}
      {!hideMobileSponsor && isStickySponsorVisible && (
        <div className="fixed top-[calc(62px+var(--promo-banner-offset,0px))] left-3.5 right-3.5 sm:left-6 sm:right-6 z-30 xl:hidden pointer-events-none flex justify-center animate-fadeIn">
          <div className="pointer-events-auto w-full max-w-xl">
            <SaaSIdeasMobileSponsor
              slots={DIRECTORY_MOBILE_SLOTS}
              sponsors={activeSponsors}
              soundEnabled={soundEnabled}
              onTrackClick={onTrackClick}
              onOpenProduct={onOpenProduct}
              onOpenFeaturedSpotModal={onOpenFeaturedSpotModal}
              isFloating
            />
          </div>
        </div>
      )}

      <div className="flex flex-col xl:flex-row items-center xl:items-start justify-between gap-4 xl:gap-0 w-full">
        {/* Left Side: main navigation rail (pinned to the viewport) */}
        {navRail && (
          <aside
            aria-label="Main navigation"
            className="hidden xl:block w-[232px] min-[1380px]:w-[244px] 2xl:w-[264px] shrink-0 sticky top-[var(--promo-banner-offset,0px)] -mt-2 self-start h-[calc(100vh-var(--promo-banner-offset,0px))] xl:bg-surface"
          >
            {navRail}
          </aside>
        )}

        {/* Center Hero + Directory List + Footer */}
        <div className="flex-1 w-full max-w-2xl xl:max-w-none mx-auto min-w-0 space-y-4 pb-16 lg:pb-6 xl:-mt-2 xl:pt-2 xl:px-5 xl:bg-surface xl:border-x xl:border-neutral-200/90">
          {/* Mobile-only Rotating Sponsor Banner at the top (Page Load) */}
          {!hideMobileSponsor && (
            <div
              ref={heroBannerRef}
              className={`w-full mb-2.5 sm:mb-3 xl:hidden px-2 sm:px-3 transition-opacity duration-150 ${
                isStickySponsorVisible ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              <SaaSIdeasMobileSponsor
                slots={DIRECTORY_MOBILE_SLOTS}
                sponsors={activeSponsors}
                soundEnabled={soundEnabled}
                onTrackClick={onTrackClick}
                onOpenProduct={onOpenProduct}
                onOpenFeaturedSpotModal={onOpenFeaturedSpotModal}
              />
            </div>
          )}

          {children}

          {footer}
        </div>

        {/* Right Side Rail: launch card, sponsor ads, highlights (pinned to the viewport) */}
        <aside
          aria-label="Launch offer, sponsors and highlights"
          className="hidden xl:flex flex-col w-[280px] min-[1380px]:w-[300px] 2xl:w-[340px] shrink-0 sticky top-[var(--promo-banner-offset,0px)] -mt-2 self-start h-[calc(100vh-var(--promo-banner-offset,0px))] xl:bg-surface"
        >
          <div className="flex flex-1 min-h-0 flex-col gap-3 overflow-y-auto scrollbar-none py-4 pl-4 pr-4">
            {isLoading ? (
              <SkeletonAdCard />
            ) : (
              <div className="flex flex-col gap-1.5 rounded-3xl bg-neutral-100 p-1.5">
                {activeSponsors.slice(0, 3).map((sponsor) => (
                  <ActiveSponsorCard
                    key={`rail-sponsor-${sponsor.id}`}
                    product={sponsor}
                    soundEnabled={soundEnabled}
                    onTrackClick={onTrackClick}
                    onOpenProduct={onOpenProduct}
                  />
                ))}
                {activeSponsors.length < 3 && (
                  <RailOpenSlotCard
                    soundEnabled={soundEnabled}
                    onOpenModal={onOpenFeaturedSpotModal}
                  />
                )}
              </div>
            )}

            <LastWeekTopThreeCard
              products={lastWeeksTop3}
              lastWeekLabel={lastWeekLabel}
              soundEnabled={soundEnabled}
              onOpenProduct={onOpenProduct}
              isLoading={isLoading}
            />

            <LaunchProductRailCard
              soundEnabled={soundEnabled}
              onGoToMyLaunches={onGoToMyLaunches}
              onOpenPricing={onOpenPricing}
              unverifiedStartup={unverifiedStartup}
            />
          </div>
        </aside>
      </div>
    </div>
  );
};
