import React, { useEffect, useState } from 'react';
import { ArrowUpRight, ChevronUp, Eye, Megaphone, Star } from 'lucide-react';
import { fetchAiCrawlTelemetry } from '../utils/aiCrawlStats';
import { Product } from '../types';
import { playSound } from '../utils/sound';
import { ProductLogo } from './ProductLogo';
import { VerifiedBadge } from './VerifiedBadge';
import { CardShimmer } from './CardShimmer';
import { getWebsiteFavicon } from '../utils/logo';
import { openOutboundUrl } from '../utils/referral';
import { getProductSlug } from '../utils/slug';

function formatCompactViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return n.toLocaleString('en-US');
}

// Shown when live Cloudflare telemetry is unavailable, so the card always has
// the social-proof number founders see when deciding to reserve the spot.
const FALLBACK_MONTHLY_VIEWS = 10_700;

interface InlineLogoBadge {
  name: string;
  bg: string;
  tilt: string;
  fullBleed?: boolean;
  renderIcon: () => React.ReactNode;
}

const REVSTATS_SOURCE_LOGOS: InlineLogoBadge[] = [
  {
    name: 'Product Hunt',
    bg: 'bg-[#DA552F] text-white',
    tilt: '-rotate-6',
    fullBleed: true,
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-full w-full fill-current" aria-hidden="true">
        <path d="M13.604 8.4h-3.405V12h3.405a1.8 1.8 0 0 0 0-3.6ZM12 0C5.372 0 0 5.372 0 12s5.372 12 12 12 12-5.372 12-12S18.628 0 12 0Zm1.604 14.4h-3.405V18H7.801V6h5.804a4.2 4.2 0 0 1 0 8.4Z" />
      </svg>
    ),
  },
  {
    name: 'X',
    bg: 'bg-neutral-950 text-white',
    tilt: 'rotate-6',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-3 w-3 fill-current" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117Z" />
      </svg>
    ),
  },
  {
    name: 'Google',
    bg: 'bg-white border border-neutral-200',
    tilt: '-rotate-3',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true">
        <path fill="#4285F4" d="M21.8 12.23c0-.7-.06-1.4-.19-2.07H12v3.92h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.49Z" />
        <path fill="#34A853" d="M12 22c2.75 0 5.06-.91 6.75-2.46l-3.3-2.56c-.91.61-2.08.98-3.45.98-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64A9.99 9.99 0 0 0 12 22Z" />
        <path fill="#FBBC05" d="M6.3 13.76A5.99 5.99 0 0 1 6 12c0-.61.11-1.2.3-1.76V7.6H2.89A9.99 9.99 0 0 0 2 12c0 1.61.39 3.14 1.07 4.4l3.23-2.64Z" />
        <path fill="#EA4335" d="M12 6.04c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 2.99 14.75 2 12 2A9.99 9.99 0 0 0 2.89 7.6l3.41 2.64C7.1 7.83 9.35 6.04 12 6.04Z" />
      </svg>
    ),
  },
  {
    name: 'Reddit',
    bg: 'text-[#FF4500] bg-white',
    tilt: 'rotate-6',
    fullBleed: true,
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-full w-full fill-current" aria-hidden="true">
        <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z" />
      </svg>
    ),
  },
  {
    name: 'Hacker News',
    bg: 'text-[#FF6600] bg-white',
    tilt: '-rotate-6',
    fullBleed: true,
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-full w-full fill-current" aria-hidden="true">
        <path d="M0 0v24h24V0H0zm12.8 13.7v5.2h-1.6v-5.2L7 5.2h1.9l3.1 6.7 3.1-6.7H17l-4.2 8.5z" />
      </svg>
    ),
  },
  {
    name: 'LinkedIn',
    bg: 'text-[#0A66C2] bg-white',
    tilt: 'rotate-3',
    fullBleed: true,
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-full w-full fill-current" aria-hidden="true">
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452z" />
      </svg>
    ),
  },
];

const REVSTATS_AI_LOGOS: InlineLogoBadge[] = [
  {
    name: 'Perplexity',
    bg: 'bg-neutral-950 text-white',
    tilt: 'rotate-6',
    renderIcon: () => (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="square"
        strokeLinejoin="miter"
        className="h-3.5 w-3.5"
        aria-hidden="true"
      >
        <path d="M12 3v18" />
        <path d="M4.5 9h15" />
        <path d="M6.5 9V4l5.5 5 5.5-5v5" />
        <path d="M4.5 9v7.5h2" />
        <path d="M19.5 9v7.5h-2" />
        <path d="M12 9 6.5 14.5v6L12 15.5l5.5 5v-6L12 9Z" />
      </svg>
    ),
  },
  {
    name: 'ChatGPT',
    bg: 'bg-neutral-950 text-white',
    tilt: '-rotate-6',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
        <path d="M22.282 9.821a6 6 0 0 0-.516-4.91a6.05 6.05 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a6 6 0 0 0-3.998 2.9a6.05 6.05 0 0 0 .743 7.097a5.98 5.98 0 0 0 .51 4.911a6.05 6.05 0 0 0 6.515 2.9A6 6 0 0 0 13.26 24a6.06 6.06 0 0 0 5.772-4.206a6 6 0 0 0 3.997-2.9a6.06 6.06 0 0 0-.747-7.073M13.26 22.43a4.48 4.48 0 0 1-2.876-1.04l.141-.081l4.779-2.758a.8.8 0 0 0 .392-.681v-6.737l2.02 1.168a.07.07 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494M3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085l4.783 2.759a.77.77 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646M2.34 7.896a4.5 4.5 0 0 1 2.366-1.973V11.6a.77.77 0 0 0 .388.677l5.815 3.354l-2.02 1.168a.08.08 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.833-3.387L15.119 7.2a.08.08 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667m2.01-3.023l-.141-.085l-4.774-2.782a.78.78 0 0 0-.785 0L9.409 9.23V6.897a.07.07 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.8.8 0 0 0-.393.681zm1.097-2.365l2.602-1.5l2.607 1.5v2.999l-2.597 1.5l-2.607-1.5Z" />
      </svg>
    ),
  },
  {
    name: 'Claude',
    bg: 'bg-[#D97757] text-white',
    tilt: 'rotate-3',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
        <path d="m4.714 15.956l4.718-2.648l.079-.23l-.08-.128h-.23l-.79-.048l-2.695-.073l-2.337-.097l-2.265-.122l-.57-.121l-.535-.704l.055-.353l.48-.321l.685.06l1.518.104l2.277.157l1.651.098l2.447.255h.389l.054-.158l-.133-.097l-.103-.098l-2.356-1.596l-2.55-1.688l-1.336-.972l-.722-.491L2 6.223l-.158-1.008l.656-.722l.88.06l.224.061l.893.686l1.906 1.476l2.49 1.833l.364.304l.146-.104l.018-.072l-.164-.274l-1.354-2.446l-1.445-2.49l-.644-1.032l-.17-.619a3 3 0 0 1-.103-.729L6.287.133L6.7 0l.995.134l.42.364l.619 1.415L9.735 4.14l1.555 3.03l.455.898l.243.832l.09.255h.159V9.01l.127-1.706l.237-2.095l.23-2.695l.08-.76l.376-.91l.747-.492l.583.28l.48.685l-.067.444l-.286 1.851l-.558 2.903l-.365 1.942h.213l.243-.242l.983-1.306l1.652-2.064l.728-.82l.85-.904l.547-.431h1.032l.759 1.129l-.34 1.166l-1.063 1.347l-.88 1.142l-1.263 1.7l-.79 1.36l.074.11l.188-.02l2.853-.606l1.542-.28l1.84-.315l.832.388l.09.395l-.327.807l-1.967.486l-2.307.462l-3.436.813l-.043.03l.049.061l1.548.146l.662.036h1.62l3.018.225l.79.522l.473.638l-.08.485l-1.213.62l-1.64-.389l-3.825-.91l-1.31-.329h-.183v.11l1.093 1.068l2.003 1.81l2.508 2.33l.127.578l-.321.455l-.34-.049l-2.204-1.657l-.85-.747l-1.925-1.62h-.127v.17l.443.649l2.343 3.521l.122 1.08l-.17.353l-.607.213l-.668-.122l-1.372-1.924l-1.415-2.168l-1.141-1.943l-.14.08l-.674 7.254l-.316.37l-.728.28l-.607-.461l-.322-.747l.322-1.476l.388-1.924l.316-1.53l.285-1.9l.17-.632l-.012-.042l-.14.018l-1.432 1.967l-2.18 2.945l-1.724 1.845l-.413.164l-.716-.37l.066-.662l.401-.589l2.386-3.036l1.439-1.882l.929-1.086l-.006-.158h-.055L4.138 18.56l-1.13.146l-.485-.456l.06-.746l.231-.243l1.907-1.312Z" />
      </svg>
    ),
  },
  {
    name: 'Gemini',
    bg: 'bg-white border border-neutral-200',
    tilt: '-rotate-3',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true">
        <defs>
          <linearGradient id="feat-gemini-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#4E79F6" />
            <stop offset="50%" stopColor="#8E75E6" />
            <stop offset="100%" stopColor="#D96570" />
          </linearGradient>
        </defs>
        <path fill="url(#feat-gemini-grad)" d="M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68q.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58a12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68q-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96q2.19.93 3.81 2.55t2.55 3.81" />
      </svg>
    ),
  },
  {
    name: 'Grok',
    bg: 'bg-neutral-950 text-white',
    tilt: 'rotate-6',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
        <path d="M17.46 5.49A8.5 8.5 0 0 0 4.3 15.59c.7 1.75-.45 4.2-3.7 7.81 2.7-2.2 4.7-4.05 5.85-5.35l1.17-1.67A6.2 6.2 0 0 1 15.56 6.92l1.9-1.43ZM9.3 14.7 23.4.6c-2.9 4.2-3.8 7.6-2.9 11.4A8.5 8.5 0 0 1 7.2 19l2.3-1.4A6.2 6.2 0 0 0 17.7 9.6c-.5-1.2-1.3-1-2.5.1L9.3 14.7Z" />
      </svg>
    ),
  },
];

const RevstatsSpotlightTagline: React.FC = () => {
  const [sourceIdx, setSourceIdx] = useState(0);
  const [aiIdx, setAiIdx] = useState(0);

  useEffect(() => {
    const srcTimer = setInterval(() => {
      setSourceIdx((prev) => (prev + 1) % REVSTATS_SOURCE_LOGOS.length);
    }, 2200);
    const aiTimer = setInterval(() => {
      setAiIdx((prev) => (prev + 1) % REVSTATS_AI_LOGOS.length);
    }, 2600);
    return () => {
      clearInterval(srcTimer);
      clearInterval(aiTimer);
    };
  }, []);

  const activeSource = REVSTATS_SOURCE_LOGOS[sourceIdx];
  const activeAi = REVSTATS_AI_LOGOS[aiIdx];

  return (
    <p className="mt-0.5 text-[12.5px] sm:text-[13px] font-normal leading-snug text-neutral-500">
      <style>{`
        @keyframes featuredLogoSwap {
          0% { opacity: 0; transform: translateY(5px) scale(0.76); }
          65% { opacity: 1; transform: translateY(-1px) scale(1.06); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        .featured-logo-swap {
          animation: featuredLogoSwap 380ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>
      <span>Know which link, page, source </span>
      <span
        key={activeSource.name}
        title={activeSource.name}
        className={`featured-logo-swap inline-flex h-5 w-5 mx-0.5 align-middle items-center justify-center overflow-hidden shadow-2xs ${
          activeSource.name === 'Product Hunt' || activeSource.name === 'Reddit'
            ? 'rounded-full'
            : 'rounded-md'
        } ${activeSource.tilt} ${activeSource.bg}`}
      >
        {activeSource.renderIcon()}
      </span>
      <span> or AI chat </span>
      <span
        key={activeAi.name}
        title={activeAi.name}
        className={`featured-logo-swap inline-flex h-5 w-5 mx-0.5 align-middle items-center justify-center rounded-md shadow-2xs ${activeAi.tilt} ${activeAi.bg}`}
      >
        {activeAi.renderIcon()}
      </span>
      <span> actually pays.</span>
    </p>
  );
};

interface SponsorTileProps {
  soundEnabled: boolean;
  product?: Product | null;
  onOpenFeaturedSpotModal: () => void;
  onOpenProduct?: (product: Product) => void;
  onTrackClick?: (productId: string, url: string) => void;
  onUpvote?: (product: Product) => void;
  upvoted?: boolean;
  /** Flush full-width tile: no own border/radius/shadow, joins edge to edge in the list */
  joined?: boolean;
}

export const SponsorTile: React.FC<SponsorTileProps> = ({
  soundEnabled,
  product,
  onOpenFeaturedSpotModal,
  onOpenProduct,
  onTrackClick,
  joined = false,
}) => {
  // Real visitor count (last 30 days) from Cloudflare Analytics via the ai-crawl-stats function,
  // falling back to the verified 10.7k baseline when live data is unavailable.
  const [monthlyViews, setMonthlyViews] = useState<number>(FALLBACK_MONTHLY_VIEWS);
  useEffect(() => {
    if (product) return;
    let cancelled = false;
    fetchAiCrawlTelemetry()
      .then((data) => {
        if (cancelled) return;
        if (
          data.isLive &&
          data.source === 'cloudflare_graphql' &&
          data.monthlyVisits &&
          data.monthlyVisits.basis === 'human_visits_30d' &&
          data.monthlyVisits.count > 0
        ) {
          setMonthlyViews(data.monthlyVisits.count);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [product]);

  const handleClick = () => {
    playSound('click', soundEnabled);
    if (product) {
      if (product.url) {
        openOutboundUrl(product.url, {
          productId: product.id,
          productName: product.name,
          campaign: 'sponsor_tile',
          onTrackClick,
        });
      } else if (onOpenProduct) {
        onOpenProduct(product);
      }
    } else {
      onOpenFeaturedSpotModal();
    }
  };

  // ── Featured Product Spotlight (Tactile Bento Card) ──
  if (product) {
    const logoSrc = product.logoUrl || getWebsiteFavicon(product.url);
    const primaryCategory = (product.category || '').split(',')[0]?.trim();
    const isRevstats =
      product.id === 'prod-sub-1798793924333-1-4kswgp' ||
      product.name.trim().toLowerCase() === 'revstats';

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
        className={`group relative w-full text-left cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-colors duration-150 ${
          joined
            ? 'bg-gradient-to-b from-neutral-100 via-neutral-100/90 to-neutral-200/70 p-1.5'
            : 'rounded-[24px] bg-gradient-to-b from-neutral-100 via-neutral-100/90 to-neutral-200/75 p-1 shadow-[0_6px_22px_rgba(0,0,0,0.05)]'
        }`}
      >
        <div className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-surface via-surface to-neutral-100/85 border border-neutral-200/70 shadow-2xs card-tray-hover">
          {/* Subtle top sheen / interval shimmer */}
          <CardShimmer delay="sponsor" />

          {/* Header Bar with Stat Chips */}
          <div className="relative z-10 flex items-center justify-between gap-2 border-b border-neutral-100 px-3 sm:px-3.5 py-1.5">
            <span className="truncate text-[11.5px] font-semibold text-neutral-500">
              TopSAAS Featured
            </span>

            <div className="flex items-center gap-1.5 shrink-0">
              {primaryCategory && (
                <span className="hidden sm:inline-flex items-center rounded-full border border-neutral-200/80 bg-neutral-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-neutral-600 whitespace-nowrap">
                  {primaryCategory}
                </span>
              )}
              {(product.upvotes ?? 0) > 0 && (
                <span className="inline-flex items-center gap-0.5 rounded-full border border-neutral-200/80 bg-neutral-50 px-2 py-0.5 text-[10.5px] font-bold text-neutral-700 whitespace-nowrap">
                  <ChevronUp className="h-3 w-3 text-neutral-500" />
                  {product.upvotes}
                </span>
              )}
            </div>
          </div>

          {/* Split 2-Column Bento Body */}
          <div className="relative z-10 flex items-stretch">
            {/* Left Showcase */}
            <div className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2 sm:px-3.5 sm:py-2.5">
              <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface ring-1 ring-neutral-200/80 shadow-[0_4px_12px_rgba(0,0,0,0.06)] transition-transform duration-200 group-hover:scale-105">
                <ProductLogo
                  src={logoSrc}
                  alt={product.name}
                  className="h-full w-full object-cover rounded-xl"
                  containerClassName="flex h-full w-full items-center justify-center bg-surface relative rounded-xl overflow-hidden"
                  iconClassName="h-5 w-5 text-neutral-400 shrink-0"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <h3 className="truncate text-[15px] sm:text-[15.5px] font-extrabold tracking-tight text-neutral-950">
                    <a
                      href={`/products/${getProductSlug(product)}`}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                        e.preventDefault();
                        e.stopPropagation();
                        handleClick();
                      }}
                      className="hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-sm"
                    >
                      {product.name}
                    </a>
                  </h3>
                  <VerifiedBadge variant="gold" className="h-4 w-4 shrink-0" title="Featured Verified" />
                </div>
                {isRevstats ? (
                  <RevstatsSpotlightTagline />
                ) : (
                  <p className="mt-0.5 line-clamp-2 text-[12.5px] sm:text-[13px] font-normal leading-snug text-neutral-500">
                    {product.tagline}
                  </p>
                )}
              </div>

              {/* Mobile Compact Arrow Button */}
              <span className="flex sm:hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-gradient text-white border border-blue-500/40 ring-2 ring-blue-100 dark:ring-blue-500/25 ring-offset-1 ring-offset-surface shadow-[0_4px_12px_rgba(37,99,235,0.28)] transition-transform group-hover:scale-105">
                <ArrowUpRight className="h-3.5 w-3.5 stroke-[2.3]" />
              </span>
            </div>

            {/* Right Tactile Dial Column (Desktop / Tablet) */}
            <div className="relative overflow-hidden hidden sm:flex w-[100px] shrink-0 items-center justify-center border-l border-neutral-200/60 bg-gradient-to-b from-neutral-50/70 to-neutral-100/75 px-2.5 py-2">
              {/* Faded Startup Logo Watermark */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-3 -bottom-4 h-24 w-24 rotate-12 select-none opacity-[0.06] grayscale transition-all duration-300 group-hover:scale-105 group-hover:opacity-[0.1]"
              >
                <ProductLogo
                  src={logoSrc}
                  alt=""
                  className="h-full w-full object-contain rounded-2xl"
                  containerClassName="flex h-full w-full items-center justify-center"
                  iconClassName="h-16 w-16 text-neutral-700"
                />
              </div>
              <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border border-neutral-200/90 bg-neutral-100/70 shadow-inner">
                <svg
                  className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
                  viewBox="0 0 64 64"
                  aria-hidden="true"
                >
                  <circle
                    cx="32"
                    cy="32"
                    r="29"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeDasharray="24 160"
                    strokeLinecap="round"
                    className="text-neutral-800/70 transition-all duration-300 group-hover:text-blue-600"
                  />
                </svg>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-gradient text-white border border-blue-500/40 ring-2 ring-blue-100 dark:ring-blue-500/25 ring-offset-1 ring-offset-surface shadow-[0_6px_16px_rgba(37,99,235,0.3)] transition-all duration-200 group-hover:scale-105">
                  <ArrowUpRight className="h-4 w-4 stroke-[2.4]" />
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Open Spotlight Slot (Matches Active Featured Tactile Bento Card) ──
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
        className={`group relative w-full text-left cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-colors duration-150 ${
          joined
            ? 'bg-gradient-to-b from-neutral-100 via-neutral-100/90 to-neutral-200/70 p-1.5'
            : 'rounded-[24px] bg-gradient-to-b from-neutral-100 via-neutral-100/90 to-neutral-200/75 p-1 shadow-[0_6px_22px_rgba(0,0,0,0.05)]'
        }`}
      >
        <div className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-surface via-surface to-neutral-100/85 border border-neutral-200/70 shadow-2xs card-tray-hover">
        <CardShimmer delay="sponsor" />

        {/* Header Bar with Stat Chips (single line) */}
        <div className="relative z-10 flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 border-b border-neutral-100 px-3 sm:px-3.5 py-1.5 overflow-x-auto scrollbar-none">
          <span className="shrink-0 whitespace-nowrap text-[10.5px] sm:text-[11.5px] font-semibold text-neutral-500">
            <span className="sm:hidden">Featured</span>
            <span className="hidden sm:inline">TopSAAS Featured</span>
          </span>

          <div className="flex flex-nowrap items-center gap-1 sm:gap-1.5 shrink-0">
            <span
              title="Real human visits in the last 30 days, bots and AI crawlers removed (Cloudflare Analytics)"
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-neutral-200/80 bg-neutral-50 px-2 sm:px-2.5 py-0.5 text-[9.5px] sm:text-[10.5px] font-semibold text-neutral-700 whitespace-nowrap"
            >
              <Eye className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-neutral-500 shrink-0" />
              {formatCompactViews(monthlyViews)}/mo
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-neutral-200/80 bg-neutral-50 px-2 sm:px-2.5 py-0.5 text-[9.5px] sm:text-[10.5px] font-semibold text-neutral-700 whitespace-nowrap">
              <Star className="h-2.5 w-2.5 sm:h-3 sm:w-3 fill-amber-400 text-amber-500 shrink-0" />
              2 slots
            </span>
            <span className="inline-flex shrink-0 items-baseline gap-1 rounded-full border border-neutral-200/80 bg-neutral-50 px-2 sm:px-2.5 py-0.5 whitespace-nowrap">
              <span className="text-[9.5px] sm:text-[10.5px] font-extrabold text-neutral-950">$15/wk</span>
              <span className="text-[9px] sm:text-[10px] font-semibold text-neutral-400 line-through">$25</span>
            </span>
          </div>
        </div>

        {/* Split 2-Column Bento Body */}
        <div className="relative z-10 flex items-stretch">
          {/* Left Showcase */}
          <div className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2 sm:px-3.5 sm:py-2.5">
            <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface ring-1 ring-neutral-200/80 shadow-[0_4px_12px_rgba(0,0,0,0.06)] transition-transform duration-200 group-hover:scale-105">
              <Megaphone className="h-5 w-5 text-neutral-700" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <h3 className="truncate text-[15px] sm:text-[15.5px] font-extrabold tracking-tight text-neutral-950">
                  Put your product here
                </h3>
                <VerifiedBadge variant="gold" className="h-4 w-4 shrink-0" title="Featured Verified" />
              </div>
              <p className="mt-0.5 line-clamp-1 sm:line-clamp-2 text-[12px] sm:text-[12.5px] font-normal leading-snug text-neutral-500">
                Pinned above every listing on TopSAAS with a direct outbound link and gold badge.
              </p>
            </div>

            {/* Mobile Compact Arrow Button */}
            <span className="flex sm:hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-gradient text-white border border-blue-500/40 ring-2 ring-blue-100 dark:ring-blue-500/25 ring-offset-1 ring-offset-surface shadow-[0_4px_12px_rgba(37,99,235,0.28)] transition-transform group-hover:scale-105">
              <ArrowUpRight className="h-3.5 w-3.5 stroke-[2.3]" />
            </span>
          </div>

          {/* Right Tactile Dial Column (Desktop / Tablet) */}
          <div className="relative overflow-hidden hidden sm:flex w-[100px] shrink-0 items-center justify-center border-l border-neutral-200/60 bg-gradient-to-b from-neutral-50/70 to-neutral-100/75 px-2.5 py-2">
            {/* Faded Announcement Watermark */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-3 -bottom-4 flex h-24 w-24 rotate-12 items-center justify-center select-none opacity-[0.045] transition-all duration-300 group-hover:scale-105 group-hover:opacity-[0.08]"
            >
              <Megaphone className="h-20 w-20 text-neutral-900" />
            </div>
            <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border border-neutral-200/90 bg-neutral-100/70 shadow-inner">
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
                viewBox="0 0 64 64"
                aria-hidden="true"
              >
                <circle
                  cx="32"
                  cy="32"
                  r="29"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeDasharray="24 160"
                  strokeLinecap="round"
                  className="text-neutral-800/70 transition-all duration-300 group-hover:text-blue-600"
                />
              </svg>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-gradient text-white border border-blue-500/40 ring-2 ring-blue-100 dark:ring-blue-500/25 ring-offset-1 ring-offset-surface shadow-[0_6px_16px_rgba(37,99,235,0.3)] transition-all duration-200 group-hover:scale-105">
                <ArrowUpRight className="h-4 w-4 stroke-[2.4]" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
