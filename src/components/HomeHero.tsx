import React, { useState, useEffect, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { GridPattern } from '@/components/ui/grid-pattern';
import { Product } from '../types';
import { HERO_FOUNDERS, HeroFounderEntry } from '../data/heroFounders';
import { playSound } from '../utils/sound';

interface RotatingAiEngine {
  name: string;
  renderIcon: (className?: string) => React.ReactNode;
}

const AI_ENGINES: RotatingAiEngine[] = [
  {
    name: 'Google',
    renderIcon: (className) => (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path fill="#4285F4" d="M21.8 12.23c0-.7-.06-1.4-.19-2.07H12v3.92h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.49Z" />
        <path fill="#34A853" d="M12 22c2.75 0 5.06-.91 6.75-2.46l-3.3-2.56c-.91.61-2.08.98-3.45.98-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64A9.99 9.99 0 0 0 12 22Z" />
        <path fill="#FBBC05" d="M6.3 13.76A5.99 5.99 0 0 1 6 12c0-.61.11-1.2.3-1.76V7.6H2.89A9.99 9.99 0 0 0 2 12c0 1.61.39 3.14 1.07 4.4l3.23-2.64Z" />
        <path fill="#EA4335" d="M12 6.04c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 2.99 14.75 2 12 2A9.99 9.99 0 0 0 2.89 7.6l3.41 2.64C7.1 7.83 9.35 6.04 12 6.04Z" />
      </svg>
    ),
  },
  {
    name: 'Bing',
    renderIcon: (className) => (
      <svg viewBox="0 0 24 24" fill="#00809D" className={className} aria-hidden="true">
        <path d="M5 3v16.5l4.2 2.5 9.8-5.6v-4.3l-6.6-2.3 2.1 5.1-5.3 3V5.4L5 3Z" />
      </svg>
    ),
  },
  {
    name: 'ChatGPT',
    renderIcon: (className) => (
      <svg viewBox="0 0 24 24" fill="#111827" className={className} aria-hidden="true">
        <path d="M22.28 9.82a5.98 5.98 0 0 0-.51-4.91 6.05 6.05 0 0 0-6.51-2.9A6.07 6.07 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9 5.98 5.98 0 0 0 4.5 2.01 6.06 6.06 0 0 0 5.77-4.21 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.73-7.07Zm-9.02 12.6a4.47 4.47 0 0 1-2.87-1.04l.14-.08 4.77-2.75a.8.8 0 0 0 .39-.68v-6.74l2.02 1.17a.07.07 0 0 1 .04.05v5.58a4.5 4.5 0 0 1-4.49 4.49Zm-9.66-4.13a4.47 4.47 0 0 1-.54-3.01l.14.09 4.78 2.75a.77.77 0 0 0 .78 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06L9.74 19.95a4.5 4.5 0 0 1-6.14-1.66ZM2.34 7.9A4.49 4.49 0 0 1 4.7 5.93V11.6a.77.77 0 0 0 .39.68l5.82 3.36-2.02 1.17a.08.08 0 0 1-.07 0l-4.83-2.79A4.5 4.5 0 0 1 2.34 7.9Zm16.6 3.86-5.83-3.39L15.13 7.2a.08.08 0 0 1 .07 0l4.83 2.79a4.49 4.49 0 0 1-.68 8.1v-5.67a.8.8 0 0 0-.4-.66Zm2.01-3.02-.14-.09-4.77-2.78a.78.78 0 0 0-.79 0L9.41 9.23V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.66ZM8.31 12.86l-2.02-1.16a.08.08 0 0 1-.04-.06V6.07a4.5 4.5 0 0 1 7.38-3.45l-.14.08L8.7 5.45a.8.8 0 0 0-.39.68l-.01 6.73Zm1.1-2.36 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5v-3Z" />
      </svg>
    ),
  },
  {
    name: 'Claude',
    renderIcon: (className) => (
      <svg viewBox="0 0 24 24" fill="#D97757" className={className} aria-hidden="true">
        <path d="M5.71 16.57 10.4 13.9l.08-.23-.08-.13h-.23l-.78-.05-2.66-.07-2.31-.1-2.24-.12-.56-.12L1.09 12l.05-.34.47-.32.68.06 1.5.1 2.25.16 1.63.1 2.42.25h.38l.05-.16-.13-.09-.1-.1-2.31-1.56-2.5-1.66-1.3-.95-.71-.48-.35-.45-.16-.99.64-.7.86.06.22.06.87.67 1.87 1.44 2.44 1.8.36.3.14-.1.02-.07-.16-.27-1.33-2.4-1.42-2.44-.63-1.01-.17-.61c-.06-.25-.1-.46-.1-.72l.74-1 .4-.13.98.13.41.36.61 1.4.98 2.18 1.53 2.98.45.88.24.82.09.25h.15v-.14l.13-1.67.23-2.07.23-2.67.08-.75.37-.9.74-.49.58.28.48.68-.07.44-.29 1.85-.55 2.86-.36 1.92h.21l.24-.24.97-1.29 1.63-2.04.72-.81.84-.9.54-.42h1.02l.75 1.11-.33 1.15-1.05 1.33-.87 1.13-1.25 1.68-.78 1.35.07.11.19-.02 2.84-.6 1.54-.28 1.83-.31.83.39.09.39-.32.8-1.97.49-2.32.47-3.45.81-.04.03.05.06 1.55.15.66.03h1.63l3.03.23.79.52.47.64-.08.49-1.22.62-1.64-.39-3.83-.91-1.32-.33h-.18v.11l1.1 1.07 2.01 1.82 2.52 2.34.13.58-.32.46-.34-.05-2.21-1.67-.85-.75-1.93-1.63h-.13v.17l.45.65 2.35 3.53.12 1.08-.17.35-.61.22-.67-.13-1.38-1.93-1.42-2.18-1.15-1.95-.14.08-.68 7.3-.32.38-.73.28-.61-.46-.32-.75.32-1.49.39-1.93.32-1.54.29-1.92.17-.64-.01-.04-.14.02-1.44 1.98-2.2 2.97-1.74 1.86-.42.16-.72-.38.07-.67.4-.59 2.4-3.05 1.45-1.89.94-1.1-.01-.15h-.05l-6.36 4.13-1.13.14-.49-.45.06-.75.23-.24 1.91-1.31.11-.08Z" />
      </svg>
    ),
  },
  {
    name: 'Perplexity',
    renderIcon: (className) => (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="#20808D"
        strokeWidth="1.65"
        strokeLinecap="square"
        strokeLinejoin="miter"
        className={className}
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
    name: 'Gemini',
    renderIcon: (className) => (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="hero-gemini-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#4E79F6" />
            <stop offset="50%" stopColor="#8E75E6" />
            <stop offset="100%" stopColor="#D96570" />
          </linearGradient>
        </defs>
        <path fill="url(#hero-gemini-grad)" d="M12 2c.5 5.2 4.8 9.5 10 10-5.2.5-9.5 4.8-10 10-.5-5.2-4.8-9.5-10-10 5.2-.5 9.5-4.8 10-10Z" />
      </svg>
    ),
  },
  {
    name: 'Grok',
    renderIcon: (className) => (
      <svg viewBox="0 0 24 24" fill="#111827" className={className} aria-hidden="true">
        <path d="M17.46 5.49A8.5 8.5 0 0 0 4.3 15.59c.7 1.75-.45 4.2-3.7 7.81 2.7-2.2 4.7-4.05 5.85-5.35l1.17-1.67A6.2 6.2 0 0 1 15.56 6.92l1.9-1.43ZM9.3 14.7 23.4.6c-2.9 4.2-3.8 7.6-2.9 11.4A8.5 8.5 0 0 1 7.2 19l2.3-1.4A6.2 6.2 0 0 0 17.7 9.6c-.5-1.2-1.3-1-2.5.1L9.3 14.7Z" />
      </svg>
    ),
  },
];

interface HomeHeroProps {
  totalProducts: number;
  totalCategories: number;
  products?: Product[];
  onSelectProduct?: (product: Product) => void;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  onOpenSubmit?: (initialUrl?: string) => void;
  soundEnabled?: boolean;
  dealsCount?: number;
  stealsOnly?: boolean;
  onToggleSteals?: () => void;
  className?: string;
}

export const HomeHero: React.FC<HomeHeroProps> = ({
  totalProducts,
  products = [],
  onSelectProduct,
  soundEnabled = false,
  className,
}) => {
  const [activeEngineIdx, setActiveEngineIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveEngineIdx((prev) => (prev + 1) % AI_ENGINES.length);
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  const activeEngine = AI_ENGINES[activeEngineIdx];

  const displayAvatars = useMemo(() => {
    const byId = new Map<string, Product>();
    const byName = new Map<string, Product>();
    for (const p of products) {
      byId.set(p.id, p);
      byName.set(p.name.toLowerCase(), p);
    }

    return HERO_FOUNDERS.map((founder: HeroFounderEntry) => {
      const product =
        byId.get(founder.productId) || byName.get(founder.productName.toLowerCase());
      return {
        ...founder,
        product,
        href: `/products/${founder.slug}`,
      };
    });
  }, [products]);

  const rawCommunityCount = Math.max(500, totalProducts);
  const roundedCount = `${Math.floor(rawCommunityCount / 10) * 10}+`;

  return (
    <section
      className={cn(
        "relative overflow-hidden px-1 mt-0 sm:mt-5 pt-0 sm:pt-6 pb-1",
        className
      )}
      aria-label="Get Your SaaS Recommended by AI"
    >
      {/* Background: subtle grid pattern */}
      <GridPattern
        width={32}
        height={32}
        x={-1}
        y={-1}
        strokeDasharray="3 3"
        squares={[
          [4, 4],
          [5, 1],
          [8, 2],
          [5, 3],
          [5, 5],
          [10, 10],
          [12, 15],
        ]}
        className={cn(
          '[mask-image:radial-gradient(560px_circle_at_center,white,transparent)]',
          'inset-x-0 inset-y-[-30%] h-[200%] skew-y-12',
          'fill-neutral-300/30 stroke-neutral-300/40',
        )}
      />
      <div className="relative z-10 mx-auto flex max-w-2xl sm:max-w-4xl flex-col items-center text-center">
        {/* Headline: 2 lines on desktop, cleanly stacked on mobile */}
        <h1 className="max-w-full text-[26px] min-[390px]:text-[30px] sm:text-[32px] xl:text-[31px] 2xl:text-[40px] font-black leading-[1.12] sm:leading-[1.12] tracking-tight text-neutral-950">
          <span className="block">Get Your SaaS</span>
          <span className="block sm:inline-flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-x-2">
            <span className="block sm:inline">Recommended by</span>{' '}
            <span
              key={activeEngine.name}
              className="hero-rotate-in mt-1 sm:mt-0 inline-flex items-center justify-center gap-2 align-baseline"
            >
              {activeEngine.renderIcon(
                'hero-logo-pop h-6 w-6 sm:h-7 sm:w-7 xl:h-7 xl:w-7 2xl:h-8 2xl:w-8 shrink-0 self-center'
              )}
              <span className="hero-blue-shimmer">{activeEngine.name}.</span>
            </span>
          </span>
        </h1>
        <style>{`
          @keyframes heroRotateIn {
            0% { opacity: 0; transform: translateY(10px) scale(0.96); }
            100% { opacity: 1; transform: translateY(0) scale(1); }
          }
          @keyframes heroLogoPop {
            0% { opacity: 0; transform: scale(0.75) rotate(-6deg); }
            65% { opacity: 1; transform: scale(1.1) rotate(2deg); }
            100% { opacity: 1; transform: scale(1) rotate(0deg); }
          }
          @keyframes heroBlueShimmer {
            0% { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
          }
          .hero-rotate-in {
            animation: heroRotateIn 380ms cubic-bezier(0.22, 1, 0.36, 1) both;
          }
          .hero-logo-pop {
            animation: heroLogoPop 450ms cubic-bezier(0.22, 1, 0.36, 1) both;
          }
          .hero-blue-shimmer {
            background: linear-gradient(110deg, #2563eb 28%, #60a5fa 46%, #38bdf8 50%, #60a5fa 54%, #2563eb 72%);
            background-size: 240% 100%;
            -webkit-background-clip: text;
            background-clip: text;
            -webkit-text-fill-color: transparent;
            animation: heroBlueShimmer 2.8s linear infinite;
          }
        `}</style>

        <p className="mt-3 text-xs sm:text-sm font-medium text-neutral-500 max-w-lg">
          Launch your SaaS to early adopters, earn high-DR backlinks, and get recommended across Google, Bing, ChatGPT, and Perplexity.
        </p>

        {/* Community avatar stack + trust line */}
        <div className="mt-5 flex flex-col items-center justify-center">
          <div
            className="flex items-center justify-center -space-x-2 sm:-space-x-2.5"
            aria-label="TopSAAS founders and makers"
          >
            {displayAvatars.map((avatar, idx) => (
              <a
                key={avatar.productId}
                href={avatar.href}
                title={`${avatar.founderName} — ${avatar.productName}`}
                aria-label={`View ${avatar.productName} by ${avatar.founderName}`}
                onClick={(e) => {
                  if (
                    e.metaKey ||
                    e.ctrlKey ||
                    e.shiftKey ||
                    e.altKey ||
                    e.button !== 0 ||
                    !avatar.product ||
                    !onSelectProduct
                  ) {
                    return;
                  }
                  e.preventDefault();
                  playSound('click', soundEnabled);
                  onSelectProduct(avatar.product);
                }}
                className={cn(
                  'relative block h-8 w-8 sm:h-10 sm:w-10 rounded-full ring-2 ring-white bg-neutral-100 overflow-hidden shrink-0 shadow-2xs transition-transform duration-150 hover:z-20 hover:scale-110 cursor-pointer focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-blue-600',
                  idx >= 10 && idx < displayAvatars.length - 1 && 'hidden sm:block'
                )}
              >
                <img
                  src={avatar.avatarUrl}
                  alt={`${avatar.founderName} — ${avatar.productName}`}
                  width={40}
                  height={40}
                  loading="eager"
                  className="h-full w-full object-cover"
                />
              </a>
            ))}
          </div>
          <p className="mt-2.5 text-xs sm:text-sm font-medium text-neutral-500">
            Trusted by{' '}
            <span className="font-bold text-neutral-950">
              {roundedCount} founders &amp; makers
            </span>{' '}
            worldwide
          </p>
        </div>
      </div>
    </section>
  );
};
