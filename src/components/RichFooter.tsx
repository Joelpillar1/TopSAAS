import React, { useMemo, useRef, useState } from 'react';
import {
  ShieldCheck,
  Trophy,
  FileText,
  TrendingUp,
  BookOpen,
} from 'lucide-react';
import { Category, Product, SUBMISSION_CATEGORIES } from '../types';
import { playSound } from '../utils/sound';
import { navigateTo } from '../utils/nav';
import { AiAgentsSection } from './AiAgentsSection';
import { TopSAASLogo } from './TopSAASLogo';
import { ALTERNATIVES_FOOTER_LINKS } from '../data/alternativesNav';

/** Machine-readable endpoints shown as their own footer column. */
const MACHINE_FILES = [
  { label: 'llms.txt', href: '/llms.txt', title: 'Machine-readable overview for LLMs (AEO/GEO standard)' },
  { label: 'llms-full.txt', href: '/llms-full.txt', title: 'Comprehensive LLM documentation & directory schema' },
  { label: 'ai.txt', href: '/ai.txt', title: 'AI agent crawler directives and citations' },
  { label: 'ai-snapshot.json', href: '/ai-snapshot.json', title: 'Real-time JSON metadata snapshot' },
  { label: 'catalog.md', href: '/catalog.md', title: 'Clean markdown directory table for LLM context' },
  { label: 'openapi.json', href: '/openapi.json', title: 'OpenAPI 3.1 REST API specification' },
  { label: 'products.json', href: '/products.json', title: 'Public REST feed of directory products' },
  { label: 'robots.txt', href: '/robots.txt', title: 'Crawler access directives' },
];

interface RichFooterProps {
  totalProducts: number;
  products?: Product[];
  soundEnabled: boolean;
  onOpenSubmit: () => void;
  onOpenHowItWorks: () => void;
  onSelectCategory: (cat: Category) => void;
  onOpenPrivacy?: () => void;
  onOpenTerms?: () => void;
  onOpenPricing?: () => void;
  className?: string;
}

export const RichFooter: React.FC<RichFooterProps> = ({
  totalProducts,
  products = [],
  soundEnabled,
  onOpenSubmit,
  onOpenHowItWorks,
  onSelectCategory,
  onOpenPrivacy,
  onOpenTerms,
  onOpenPricing,
  className,
}) => {
  const currentYear = new Date().getFullYear();
  const [avatarError, setAvatarError] = useState(false);
  const wordmarkRef = useRef<HTMLDivElement | null>(null);
  const [isWordmarkHovered, setIsWordmarkHovered] = useState(false);

  const handleWordmarkMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = wordmarkRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    el.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  // The footer is always white site-wide. Drop any background utility passed in
  // by a page so it can never paint a different footer color.
  const extraClasses = (className ?? '')
    .split(/\s+/)
    .filter((token) => token && !/(^|:)bg-/.test(token))
    .join(' ');

  const popularCategories = useMemo(() => {
    const counts = new Map<Category, number>();
    for (const cat of SUBMISSION_CATEGORIES) {
      counts.set(cat, 0);
    }
    for (const p of products) {
      const parts = String(p.category || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      for (const part of parts) {
        if (counts.has(part as Category)) {
          counts.set(part as Category, (counts.get(part as Category) || 0) + 1);
        }
      }
    }
    return SUBMISSION_CATEGORIES.map((category) => ({
      category,
      count: counts.get(category) || 0,
    }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  }, [products]);

  const footerClassName = ['mt-10 -mx-4 px-4 sm:mx-0 sm:px-0 xl:-mx-5 xl:px-5 border-t border-neutral-200 bg-surface overflow-hidden', extraClasses]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      {popularCategories.length > 0 && (
        <section
          aria-label="Popular categories"
          className="mx-auto w-full xl:w-auto xl:-mx-5 xl:px-5 xl:border-t xl:border-neutral-200/90 max-w-7xl px-4 sm:px-6 pt-8 pb-2"
        >
          <h3 className="text-xs sm:text-sm font-bold text-neutral-900 mb-4">
            Popular categories:
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-2.5">
            {popularCategories.map(({ category, count }) => (
              <a
                key={category}
                href={`/?category=${encodeURIComponent(category)}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  playSound('click', soundEnabled);
                  onSelectCategory(category);
                  if (typeof window !== 'undefined' && window.location.pathname !== '/') {
                    navigateTo(`/?category=${encodeURIComponent(category)}`);
                  } else {
                    const board = document.getElementById('leaderboard-section');
                    if (board) board.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    else window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                className="group flex items-center gap-3 text-xs sm:text-[13px] text-neutral-500 hover:text-neutral-950 transition-colors"
              >
                <span className="truncate font-normal group-hover:underline">
                  {category}
                </span>
                <span className="h-px flex-1 bg-neutral-200/80 group-hover:bg-neutral-300 transition-colors" />
                <span className="shrink-0 font-mono-num text-neutral-500 group-hover:text-neutral-900">
                  {count}
                </span>
              </a>
            ))}
          </div>
        </section>
      )}

{/* Featured-on badge strip: sits right below Popular categories */}
<section aria-label="Featured on" className="mt-6 w-full overflow-hidden border-y border-neutral-200/70 bg-neutral-50 py-3">
  <div className="relative w-full overflow-hidden">
    <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-12 sm:w-24 bg-gradient-to-r from-neutral-50 to-transparent z-10" />
    <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-12 sm:w-24 bg-gradient-to-l from-neutral-50 to-transparent z-10" />
                  <div className="flex w-max items-center gap-3 sm:gap-4 animate-marquee-infinite py-0.5">
                    {/* Set 1 */}
                    <a
                      href="https://www.topsaas.space/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-85 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://www.topsaas.space/Share%20Badge/TopSAAS%20Type%202%20-%20light.png"
                        alt="Featured on TopSAAS"
                        width={624}
                        height={153}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                      />
                    </a>
                    <a
                      href="https://launchit.fast"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://launchit.fast/img/launching.svg"
                        alt="Featured on LaunchIt"
                        width={200}
                        height={54}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://verifieddr.com/website/topsaas-space"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://verifieddr.com/badge/topsaas-space.svg?metric=truedr"
                        alt="Verified DR - Verified Domain Rating for topsaas.space"
                        width={220}
                        height={68}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <span
                      style={{
                        display: 'inline-block',
                        textAlign: 'center',
                        fontFamily: 'system-ui,sans-serif',
                        lineHeight: 1,
                      }}
                      className="transition-opacity hover:opacity-85 inline-flex flex-col items-center shrink-0"
                    >
                      <a
                        href="https://tools.launchllama.co/products/topsaas?utm_source=badge&utm_medium=referral"
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ display: 'block', lineHeight: 0 }}
                      >
                        <img
                          src="https://tools.launchllama.co/featured-badge.png?v=2"
                          alt="Launch Llama Tools"
                          width={200}
                          height={52}
                          className="h-8 w-auto sm:h-9"
                          style={{ display: 'block', border: 0 }}
                          loading="lazy"
                          onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                        />
                      </a>
                      <a
                        href="https://mcpshelf.co/?utm_source=badge&utm_medium=referral"
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'block',
                          marginTop: -2,
                          paddingTop: 0,
                          fontSize: 7,
                          fontWeight: 600,
                          color: '#888',
                          textDecoration: 'none',
                          lineHeight: 1,
                          letterSpacing: '0.02em',
                        }}
                      >
                        Launch your MCP
                      </a>
                    </span>
                    <a
                      href="https://smollaunch.com"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://smollaunch.com/badges/featured.svg"
                        alt="TopSAAS — Featured on Smol Launch"
                        loading="lazy"
                        width={250}
                        height={60}
                        className="h-8 w-auto sm:h-9"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://showmebest.ai"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://showmebest.ai/badge/feature-badge-white.webp"
                        alt="Featured on ShowMeBestAI"
                        width={220}
                        height={60}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://findstack.com/products/topsaas/reviews"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://findstack.com/badges/topsaas.svg"
                        alt="TopSAAS on Findstack"
                        width={180}
                        height={56}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://www.directree.io"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://www.directree.io/badge/directree-badge-lightmode.svg"
                        alt="Verified on directree"
                        width={200}
                        height={37}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://toolroots.com/p/topsaas"
                      target="_blank"
                      rel="noopener"
                      title="Featured on ToolRoots"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://toolroots.com/badge.svg"
                        alt="Featured on ToolRoots"
                        width={181}
                        height={32}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://findly.tools/topsaas?utm_source=topsaas&utm_medium=badge"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://findly.tools/badges/findly-tools-badge-light.svg"
                        alt="Featured on Findly.tools"
                        width={175}
                        height={55}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://foundrlist.com/product/topsaas?utm_source=badge&utm_medium=embed"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://foundrlist.com/api/badge/topsaas"
                        alt="Featured on FoundrList"
                        width={150}
                        height={48}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://capylaunch.com/tools/topsaas"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://capylaunch.com/badge.svg?site=9d026d72-cf7d-4f61-8bce-0e015ff8a9a4"
                        alt="TopSAAS - Featured on CapyLaunch"
                        width={200}
                        height={48}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://getbannerbid.com/directory"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://getbannerbid.com/badges/listed-dark.svg"
                        alt="Listed on GetBannerBid"
                        width={200}
                        height={54}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://alterbase.co/"
                      target="_blank"
                      rel="noopener"
                      title="Listed on AlterBase"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://alterbase.co/badge/alterbase-v1-light.svg"
                        alt="Listed on AlterBase"
                        width={200}
                        height={50}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://larklaunch.com/?ref=badge"
                      target="_blank"
                      rel="noopener"
                      title="Featured on LarkLaunch"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://larklaunch.com/badge/light.svg"
                        alt="Featured on LarkLaunch"
                        width={180}
                        height={52}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <div className="inline-flex items-center shrink-0 transition-opacity hover:opacity-80 [&_img]:h-8 sm:[&_img]:h-9 [&_img]:w-auto [&_img]:max-w-full">
                      <a href="https://daniellaunches.com" target="_blank" rel="noopener noreferrer">
                        <img src="https://daniellaunches.com/badge-light.svg" alt="Featured on DanielLaunches" width="220" height="48" loading="lazy" decoding="async" />
                      </a>
                    </div>
                    <a
                      href="https://www.aidirectori.es/ai-tools/topsaas"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://cdn.aidirectori.es/ai-tools/badges/dark-mode.png"
                        alt="AI Directories Badge"
                        width={180}
                        height={54}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://twelve.tools"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://twelve.tools/badge3-white.svg"
                        alt="Featured on Twelve Tools"
                        width={148}
                        height={40}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://startupfa.me/s/topsaas?utm_source=topsaas.space"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://startupfa.me/badges/featured-badge.webp"
                        alt="TopSAAS - Featured on Startup Fame"
                        width={171}
                        height={54}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://fazier.com/launches/topsaas.space"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://fazier.com/api/v1//public/badges/launch_badges.svg?badge_type=featured&theme=neutral"
                        alt="Fazier badge"
                        width={182}
                        height={43}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://www.showmysites.com"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://www.showmysites.com/static/backlink/gray_border.webp"
                        alt="ShowMySites Badge"
                        width={200}
                        height={60}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://www.toolpilot.ai"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="/badges/toolpilot.png"
                        alt="Featured on ToolPilot"
                        width={300}
                        height={83}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://turbo0.com/item/topsaas"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://img.turbo0.com/badge-listed-light.svg"
                        alt="Listed on Turbo0"
                        width={482}
                        height={161}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://auraplusplus.com/projects/topsaas"
                      target="_blank"
                      rel="noopener noreferrer"
                      title="View this project on Aura++"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://auraplusplus.com/images/badges/featured-on-light.svg"
                        alt="Featured on Aura++"
                        width={265}
                        height={58}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://www.codehype.ai/product/topsaas?utm_source=codehype_badge"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://www.codehype.ai/badges/topsaas.svg?variant=find-us&v=20"
                        alt="Featured on CodeHype"
                        width={180}
                        height={65}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        decoding="async"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://nicklaunches.com/products/topsaas/"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://nicklaunches.com/badges/featured.png"
                        alt="TopSAAS on Nick Launches"
                        width={244}
                        height={56}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://usefulshelf.co/?utm_source=topsaas.space&utm_medium=referral&utm_campaign=badge&utm_content=lime"
                      target="_blank"
                      rel="nofollow noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://usefulshelf.co/badge/usefulshelf.svg?theme=lime"
                        alt="Featured on UsefulShelf"
                        width={248}
                        height={66}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://aiagentsdirectory.com/agent/topsaas"
                      target="_blank"
                      rel="noopener"
                      title="Discover TopSAAS on AI Agents Directory"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://aiagentsdirectory.com/featured-badge.svg?v=2024"
                        alt="TopSAAS - Featured on AI Agents Directory"
                        width={200}
                        height={50}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                      />
                    </a>
                    <a
                      href="https://marketingdb.live"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://marketingdb.live/badge.svg"
                        alt="Launched on MarketingDB"
                        width={190}
                        height={44}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                      />
                    </a>

                    {/* Set 2 (for seamless infinite loop) */}
                    <a
                      href="https://www.topsaas.space/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-85 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://www.topsaas.space/Share%20Badge/TopSAAS%20Type%202%20-%20light.png"
                        alt="Featured on TopSAAS"
                        width={624}
                        height={153}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                      />
                    </a>
                    <a
                      href="https://launchit.fast"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://launchit.fast/img/launching.svg"
                        alt="Featured on LaunchIt"
                        width={200}
                        height={54}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://verifieddr.com/website/topsaas-space"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://verifieddr.com/badge/topsaas-space.svg?metric=truedr"
                        alt="Verified DR - Verified Domain Rating for topsaas.space"
                        width={220}
                        height={68}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <span
                      style={{
                        display: 'inline-block',
                        textAlign: 'center',
                        fontFamily: 'system-ui,sans-serif',
                        lineHeight: 1,
                      }}
                      className="transition-opacity hover:opacity-85 inline-flex flex-col items-center shrink-0"
                    >
                      <a
                        href="https://tools.launchllama.co/products/topsaas?utm_source=badge&utm_medium=referral"
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ display: 'block', lineHeight: 0 }}
                      >
                        <img
                          src="https://tools.launchllama.co/featured-badge.png?v=2"
                          alt="Launch Llama Tools"
                          width={200}
                          height={52}
                          className="h-8 w-auto sm:h-9"
                          style={{ display: 'block', border: 0 }}
                          loading="lazy"
                          onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                        />
                      </a>
                      <a
                        href="https://mcpshelf.co/?utm_source=badge&utm_medium=referral"
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'block',
                          marginTop: -2,
                          paddingTop: 0,
                          fontSize: 7,
                          fontWeight: 600,
                          color: '#888',
                          textDecoration: 'none',
                          lineHeight: 1,
                          letterSpacing: '0.02em',
                        }}
                      >
                        Launch your MCP
                      </a>
                    </span>
                    <a
                      href="https://smollaunch.com"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://smollaunch.com/badges/featured.svg"
                        alt="TopSAAS — Featured on Smol Launch"
                        loading="lazy"
                        width={250}
                        height={60}
                        className="h-8 w-auto sm:h-9"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://showmebest.ai"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://showmebest.ai/badge/feature-badge-white.webp"
                        alt="Featured on ShowMeBestAI"
                        width={220}
                        height={60}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://findstack.com/products/topsaas/reviews"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://findstack.com/badges/topsaas.svg"
                        alt="TopSAAS on Findstack"
                        width={180}
                        height={56}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://www.directree.io"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://www.directree.io/badge/directree-badge-lightmode.svg"
                        alt="Verified on directree"
                        width={200}
                        height={37}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://toolroots.com/p/topsaas"
                      target="_blank"
                      rel="noopener"
                      title="Featured on ToolRoots"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://toolroots.com/badge.svg"
                        alt="Featured on ToolRoots"
                        width={181}
                        height={32}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://findly.tools/topsaas?utm_source=topsaas&utm_medium=badge"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://findly.tools/badges/findly-tools-badge-light.svg"
                        alt="Featured on Findly.tools"
                        width={175}
                        height={55}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://foundrlist.com/product/topsaas?utm_source=badge&utm_medium=embed"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://foundrlist.com/api/badge/topsaas"
                        alt="Featured on FoundrList"
                        width={150}
                        height={48}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://capylaunch.com/tools/topsaas"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://capylaunch.com/badge.svg?site=9d026d72-cf7d-4f61-8bce-0e015ff8a9a4"
                        alt="TopSAAS - Featured on CapyLaunch"
                        width={200}
                        height={48}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://getbannerbid.com/directory"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://getbannerbid.com/badges/listed-dark.svg"
                        alt="Listed on GetBannerBid"
                        width={200}
                        height={54}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://alterbase.co/"
                      target="_blank"
                      rel="noopener"
                      title="Listed on AlterBase"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://alterbase.co/badge/alterbase-v1-light.svg"
                        alt="Listed on AlterBase"
                        width={200}
                        height={50}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://larklaunch.com/?ref=badge"
                      target="_blank"
                      rel="noopener"
                      title="Featured on LarkLaunch"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://larklaunch.com/badge/light.svg"
                        alt="Featured on LarkLaunch"
                        width={180}
                        height={52}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <div className="inline-flex items-center shrink-0 transition-opacity hover:opacity-80 [&_img]:h-8 sm:[&_img]:h-9 [&_img]:w-auto [&_img]:max-w-full">
                      <a href="https://daniellaunches.com" target="_blank" rel="noopener noreferrer">
                        <img src="https://daniellaunches.com/badge-light.svg" alt="Featured on DanielLaunches" width="220" height="48" loading="lazy" decoding="async" />
                      </a>
                    </div>
                    <a
                      href="https://www.aidirectori.es/ai-tools/topsaas"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://cdn.aidirectori.es/ai-tools/badges/dark-mode.png"
                        alt="AI Directories Badge"
                        width={180}
                        height={54}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://twelve.tools"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://twelve.tools/badge3-white.svg"
                        alt="Featured on Twelve Tools"
                        width={148}
                        height={40}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://startupfa.me/s/topsaas?utm_source=topsaas.space"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://startupfa.me/badges/featured-badge.webp"
                        alt="TopSAAS - Featured on Startup Fame"
                        width={171}
                        height={54}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://fazier.com/launches/topsaas.space"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://fazier.com/api/v1//public/badges/launch_badges.svg?badge_type=featured&theme=neutral"
                        alt="Fazier badge"
                        width={182}
                        height={43}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://www.showmysites.com"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://www.showmysites.com/static/backlink/gray_border.webp"
                        alt="ShowMySites Badge"
                        width={200}
                        height={60}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://www.toolpilot.ai"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="/badges/toolpilot.png"
                        alt="Featured on ToolPilot"
                        width={300}
                        height={83}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://turbo0.com/item/topsaas"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://img.turbo0.com/badge-listed-light.svg"
                        alt="Listed on Turbo0"
                        width={482}
                        height={161}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://auraplusplus.com/projects/topsaas"
                      target="_blank"
                      rel="noopener noreferrer"
                      title="View this project on Aura++"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://auraplusplus.com/images/badges/featured-on-light.svg"
                        alt="Featured on Aura++"
                        width={265}
                        height={58}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://www.codehype.ai/product/topsaas?utm_source=codehype_badge"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://www.codehype.ai/badges/topsaas.svg?variant=find-us&v=20"
                        alt="Featured on CodeHype"
                        width={180}
                        height={65}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        decoding="async"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://nicklaunches.com/products/topsaas/"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://nicklaunches.com/badges/featured.png"
                        alt="TopSAAS on Nick Launches"
                        width={244}
                        height={56}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://usefulshelf.co/?utm_source=topsaas.space&utm_medium=referral&utm_campaign=badge&utm_content=lime"
                      target="_blank"
                      rel="nofollow noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://usefulshelf.co/badge/usefulshelf.svg?theme=lime"
                        alt="Featured on UsefulShelf"
                        width={248}
                        height={66}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </a>
                    <a
                      href="https://aiagentsdirectory.com/agent/topsaas"
                      target="_blank"
                      rel="noopener"
                      title="Discover TopSAAS on AI Agents Directory"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://aiagentsdirectory.com/featured-badge.svg?v=2024"
                        alt="TopSAAS - Featured on AI Agents Directory"
                        width={200}
                        height={50}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                      />
                    </a>
                    <a
                      href="https://marketingdb.live"
                      target="_blank"
                      rel="noopener"
                      className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                    >
                      <img
                        src="https://marketingdb.live/badge.svg"
                        alt="Launched on MarketingDB"
                        width={190}
                        height={44}
                        className="h-8 w-auto sm:h-9"
                        loading="lazy"
                      />
                    </a>
                  </div>
  </div>
</section>

      <footer className={footerClassName}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-12 pb-8">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-8 lg:gap-6">
          {/* Brand Column */}
          <div className="col-span-2 sm:col-span-3 lg:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <TopSAASLogo size={36} imgClassName="rounded-xl" />
              <span className="font-black text-xl text-neutral-950 tracking-tight">TopSAAS</span>
            </div>
            <p className="text-xs text-neutral-600 leading-relaxed max-w-xs">
              The curated directory of the internet&apos;s best SaaS products. Founders list their
              software, real people discover it, and the best rise to the top.
            </p>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-neutral-500 font-medium">Built by</span>
              <a
                href="https://x.com/joelpillar1"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => playSound('click', soundEnabled)}
                aria-label="Built by Joel Pillar (@joelpillar1 on X)"
                className="group inline-flex items-center gap-1.5 font-bold text-neutral-950 hover:text-neutral-700 transition-colors"
              >
                {!avatarError ? (
                  <img
                    src="https://unavatar.io/x/joelpillar1"
                    alt="Joel Pillar"
                    width={20}
                    height={20}
                    onError={() => setAvatarError(true)}
                    className="h-5 w-5 rounded-full object-cover border border-neutral-200 shrink-0"
                    loading="lazy"
                  />
                ) : (
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-ink-900 text-[9px] font-bold text-white shrink-0">
                    JP
                  </span>
                )}
                                <span className="group-hover:underline">Joel Pillar</span>
              </a>
            </div>

            {/* Google favourites button */}
            <a
              href="https://www.google.com/preferences/favorites?q=topsaas.space"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => playSound('click', soundEnabled)}
              aria-label="Add TopSAAS to your favorites on Google"
              className="inline-flex items-center gap-2.5 rounded-xl border border-neutral-200 bg-surface px-3 py-2 shadow-2xs transition-colors hover:border-neutral-300 hover:bg-neutral-50"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              <span className="text-xs font-bold text-neutral-950">Add to favorites</span>
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-neutral-100 text-neutral-500" aria-hidden="true">
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                </svg>
              </span>
            </a>
          </div>

          {/* Product Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-neutral-900">Product</h4>
            <ul className="space-y-2.5">
              <li>
                <button
                  type="button"
                  onClick={() => { playSound('click', soundEnabled); onOpenHowItWorks(); }}
                  className="text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer"
                >
                  How It Works
                </button>
              </li>
              <li>
                <a
                  href="/categories"
                  onClick={(e) => {
                    e.preventDefault();
                    playSound('click', soundEnabled);
                    navigateTo('/categories');
                  }}
                  className="text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  Categories
                </a>
              </li>
              <li>
                <a
                  href="/pricing"
                  onClick={(e) => {
                    e.preventDefault();
                    playSound('click', soundEnabled);
                    if (onOpenPricing) onOpenPricing();
                    else navigateTo('/pricing');
                  }}
                  className="text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  Pricing
                </a>
              </li>
              <li>
                <a
                  href="/ideas"
                  onClick={(e) => {
                    e.preventDefault();
                    playSound('click', soundEnabled);
                    navigateTo('/ideas');
                  }}
                  className="text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  SaaS Ideas
                </a>
              </li>
              <li>
                <a
                  href="/opensource/bentopdf"
                  onClick={(e) => {
                    e.preventDefault();
                    playSound('click', soundEnabled);
                    navigateTo('/opensource/bentopdf');
                  }}
                  className="text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  BentoPDF Teardown
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => { playSound('click', soundEnabled); navigateTo('/trending'); }}
                  className="text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  Trending
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => { playSound('click', soundEnabled); navigateTo('/guides'); }}
                  className="text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  Build Guides
                </button>
              </li>
              <li>
                <a
                  href="/product-directory"
                  onClick={(e) => { e.preventDefault(); playSound('click', soundEnabled); navigateTo('/product-directory'); }}
                  className="text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  Product Directory
                </a>
              </li>
              <li>
                <a
                  href="/blog"
                  onClick={(e) => { e.preventDefault(); playSound('click', soundEnabled); navigateTo('/blog'); }}
                  className="text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  Founder Blog
                </a>
              </li>
              <li>
                <a
                  href="/llms-txt-generator"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    playSound('click', soundEnabled);
                    navigateTo('/llms-txt-generator');
                  }}
                  className="text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  llms.txt Generator
                </a>
              </li>
              <li>
                <a
                  href="/mrr-calculator"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    playSound('click', soundEnabled);
                    navigateTo('/mrr-calculator');
                  }}
                  className="text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  MRR Calculator
                </a>
              </li>
              <li>
                <a
                  href="/analytics"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    playSound('click', soundEnabled);
                    navigateTo('/analytics');
                  }}
                  className="text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  AI Crawl Analytics
                </a>
              </li>
              <li>
                <a
                  href="/directory-submission"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    playSound('click', soundEnabled);
                    navigateTo('/directory-submission');
                  }}
                  className="text-xs font-semibold text-blue-gradient hover:underline transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  Directory Submission Service
                </a>
              </li>
            </ul>
          </div>

          {/* Resources Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-neutral-900">Resources</h4>
            <ul className="space-y-2.5">
              <li>
                <a
                  href="https://x.com/ads4apps/status/2077469507543498836?s=46"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer"
                >
                  $10K in 90 Days App Marketing
                </a>
              </li>
              <li>
                <a
                  href="https://x.com/ErnestoSOFTWARE/status/2014110519913857122?s=46"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer"
                >
                  $800K/y App Guide
                </a>
              </li>
              <li>
                <a
                  href="https://www.post-bridge.com/growth-guide"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer"
                >
                  Growth Hack by Jack Friks
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => { playSound('click', soundEnabled); onOpenPrivacy?.(); }}
                  className="text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => { playSound('click', soundEnabled); onOpenTerms?.(); }}
                  className="text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  Terms of Service
                </button>
              </li>
            </ul>
          </div>

          {/* Machine-readable Files Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-neutral-900">Machine-readable</h4>
            <ul className="space-y-2.5">
              {MACHINE_FILES.map((file) => (
                <li key={file.label}>
                  <a
                    href={file.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={file.title}
                    onClick={() => playSound('click', soundEnabled)}
                    className="text-xs font-mono text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer"
                  >
                    {file.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Alternatives Directory Row */}
        <div className="mt-8 border-t border-neutral-100 pt-6">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h4 className="text-xs font-bold text-neutral-900">Alternatives</h4>
            <a
              href="/alternatives"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                playSound('click', soundEnabled);
                navigateTo('/alternatives');
              }}
              className="text-xs font-semibold text-neutral-700 hover:text-neutral-950 hover:underline transition-colors cursor-pointer"
            >
              All alternatives →
            </a>
          </div>
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-2">
            {ALTERNATIVES_FOOTER_LINKS.map((guide) => (
              <li key={guide.slug} className="min-w-0">
                <a
                  href={`/alternatives/${guide.slug}`}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    playSound('click', soundEnabled);
                    navigateTo(`/alternatives/${guide.slug}`);
                  }}
                  className="block truncate text-xs text-neutral-600 hover:text-neutral-950 hover:underline transition-colors cursor-pointer"
                >
                  {guide.footerLabel}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* AI & Agents Machine-Readable Hub */}
        <AiAgentsSection soundEnabled={soundEnabled} />
      </div>

      {/* Bottom Bar */}
      <div className="border-t border-neutral-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 text-[11px] text-neutral-500">
            <span>© {currentYear} TopSAAS.</span>
            <span>All rights reserved.</span>
            <a
              href="/pricing"
              onClick={(e) => {
                e.preventDefault();
                playSound('click', soundEnabled);
                if (onOpenPricing) onOpenPricing();
                else navigateTo('/pricing');
              }}
              className="hover:text-neutral-900 hover:underline transition-colors cursor-pointer"
            >
              Pricing
            </a>
            <span className="text-neutral-400">•</span>
            <button
              type="button"
              onClick={() => { playSound('click', soundEnabled); onOpenPrivacy?.(); }}
              className="hover:text-neutral-900 hover:underline transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <span className="text-neutral-400">•</span>
            <button
              type="button"
              onClick={() => { playSound('click', soundEnabled); onOpenTerms?.(); }}
              className="hover:text-neutral-900 hover:underline transition-colors cursor-pointer"
            >
              Terms of Service
            </button>
          </div>

        </div>
      </div>

      {/* Giant Bottom TopSAAS Wordmark with Smooth Hover Gradient Reaction */}
      <div
        onMouseEnter={(e) => {
          handleWordmarkMouseMove(e);
          setIsWordmarkHovered(true);
        }}
        onMouseMove={handleWordmarkMouseMove}
        onMouseLeave={() => setIsWordmarkHovered(false)}
        style={{ containerType: 'inline-size' }}
        className="mx-auto w-full max-w-7xl px-4 sm:px-6 pt-3 sm:pt-5 pb-0 select-none overflow-hidden"
      >
        <div
          ref={wordmarkRef}
          className="relative w-fit mx-auto leading-[0.8] translate-y-[8%]"
        >
          <span
            style={{ fontSize: 'clamp(3.25rem, 19.5cqw, 12.25rem)' }}
            className="block font-black tracking-[-0.04em] bg-gradient-to-b from-slate-300/75 via-slate-200/55 to-slate-100/20 bg-clip-text text-transparent"
          >
            TopSAAS
          </span>

          <span
            aria-hidden="true"
            style={{ fontSize: 'clamp(3.25rem, 19.5cqw, 12.25rem)' }}
            className={`pointer-events-none absolute inset-0 block font-black tracking-[-0.04em] bg-gradient-to-r from-blue-600/35 via-sky-500/45 to-indigo-600/35 bg-clip-text text-transparent transition-opacity duration-500 ease-out ${
              isWordmarkHovered ? 'opacity-100' : 'opacity-0'
            }`}
          >
            TopSAAS
          </span>

          <span
            aria-hidden="true"
            style={{
              fontSize: 'clamp(3.25rem, 19.5cqw, 12.25rem)',
              backgroundImage:
                'radial-gradient(240px circle at var(--mx, 50%) var(--my, 50%), #1d4ed8 0%, #2563eb 25%, #0ea5e9 52%, rgba(96, 165, 250, 0.35) 78%, transparent 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
            }}
            className={`pointer-events-none absolute inset-0 block font-black tracking-[-0.04em] text-transparent transition-opacity duration-500 ease-out ${
              isWordmarkHovered ? 'opacity-100' : 'opacity-0'
            }`}
          >
            TopSAAS
          </span>
        </div>
      </div>
    </footer>
    </>
  );
};
