import React, { useState, useEffect, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { GridPattern } from '@/components/ui/grid-pattern';
import { Product } from '../types';
import { HERO_FOUNDERS, HeroFounderEntry } from '../data/heroFounders';
import { playSound } from '../utils/sound';
import grokPng from '../assets/llms/grok.png';
import claudePng from '../assets/llms/claude.png';
import chatgptPng from '../assets/llms/chatgpt.png';
import geminiPng from '../assets/llms/gemini.png';
import googlePng from '../assets/llms/google.png';
import bingPng from '../assets/llms/bing.png';
import perplexityPng from '../assets/llms/perplexity.png';

const AI_LOGOS = [
  { name: 'Grok', src: grokPng, isSquircle: true },
  { name: 'Claude', src: claudePng },
  { name: 'ChatGPT', src: chatgptPng },
  { name: 'Gemini', src: geminiPng },
  { name: 'Google', src: googlePng },
  { name: 'Bing', src: bingPng },
  { name: 'Perplexity', src: perplexityPng },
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
  const [activeLogoIdx, setActiveLogoIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveLogoIdx((prev) => (prev + 1) % AI_LOGOS.length);
    }, 1800);
    return () => clearInterval(timer);
  }, []);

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

  const rawCommunityCount = Math.max(194, totalProducts);
  const roundedCount = `${Math.floor(rawCommunityCount / 10) * 10}+`;

  return (
    <section
      className={cn(
        "relative overflow-hidden px-1 mt-0 sm:mt-5 pt-0 sm:pt-6 pb-1",
        className
      )}
      aria-label="Find the best SaaS"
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
      <div className="relative z-10 mx-auto flex max-w-2xl flex-col items-center text-center">
        {/* Top AI & Search Models Badge */}
        <div className="mb-3 sm:mb-4 inline-flex items-center gap-1.5 sm:gap-2.5 rounded-full border border-neutral-200/90 bg-white/95 px-2.5 sm:px-3.5 py-1 sm:py-1.5 shadow-2xs backdrop-blur-xs max-w-full">
          <span className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] font-semibold text-neutral-500 tracking-tight shrink-0">
            <span className="relative flex h-1.5 w-1.5 sm:h-2 sm:w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 sm:h-2 sm:w-2 bg-emerald-500"></span>
            </span>
            Get cited by
          </span>
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {AI_LOGOS.map((logo, idx) => {
              const isActive = activeLogoIdx === idx;
              return (
                <img
                  key={logo.name}
                  src={logo.src}
                  alt={logo.name}
                  title={logo.name}
                  width={18}
                  height={18}
                  className={cn(
                    'h-[14px] w-[14px] sm:h-[18px] sm:w-[18px] object-contain transition-all duration-500',
                    logo.isSquircle && 'rounded-[2px] sm:rounded-[3px]',
                    isActive
                      ? 'scale-125 -translate-y-0.5 drop-shadow-[0_2px_8px_rgba(37,99,235,0.4)] brightness-110'
                      : 'opacity-80 hover:opacity-100 hover:scale-110'
                  )}
                />
              );
            })}
          </div>
        </div>

        {/* Headline: strictly 2 lines on mobile and desktop */}
        <h1 className="text-[25px] min-[390px]:text-[28px] sm:text-5xl font-black leading-[1.14] sm:leading-[1.08] tracking-tight text-neutral-950">
          <span className="block">The Launchpad Built</span>
          {' '}
          <span className="block whitespace-nowrap shimmer-text-ai">For Humans &amp; AI Search.</span>
        </h1>

        <p className="mt-3.5 text-xs sm:text-sm font-medium text-neutral-500 max-w-lg">
          Get your startup discovered by early adopters and indexed by Google, Bing, AI search, and LLMs.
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
                  idx >= 11 && 'hidden sm:block'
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
