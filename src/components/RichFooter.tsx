import React, { useRef, useState } from 'react';
import {
  ShieldCheck,
  Trophy,
  FileText,
  TrendingUp,
  BookOpen,
} from 'lucide-react';
import { Category } from '../types';
import { playSound } from '../utils/sound';
import { navigateTo } from '../utils/nav';
import { AiAgentsSection } from './AiAgentsSection';
import { TopSAASLogo } from './TopSAASLogo';
import { ALTERNATIVE_GUIDES } from '../data/alternatives';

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

  const footerClassName = ['mt-10 border-t border-neutral-200 bg-white overflow-hidden', extraClasses]
    .filter(Boolean)
    .join(' ');

  return (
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
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-neutral-900 text-[9px] font-bold text-white shrink-0">
                    JP
                  </span>
                )}
                <span className="group-hover:underline">Joel Pillar</span>
              </a>
            </div>

            {/* Seamless Infinite Marquee Badges (Constrained to ~2 badges at a time) */}
            <div className="relative w-full max-w-[270px] overflow-hidden pt-1.5">
              <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-6 bg-gradient-to-r from-white to-transparent z-10" />
              <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-6 bg-gradient-to-l from-white to-transparent z-10" />
              <div className="flex w-max items-center gap-4 animate-marquee-infinite py-1">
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
                    className="h-8 w-auto"
                    loading="lazy"
                  />
                </a>
                <a
                  href="https://spacerrapps.com/apps/topsaas?utm_source=badge&utm_medium=referral&utm_campaign=featured"
                  target="_blank"
                  rel="noopener"
                  className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                >
                  <img
                    src="https://spacerrapps.com/badge/topsaas.svg?v=2&theme=light"
                    alt="TopSAAS is featured on Spacerr"
                    width={234}
                    height={54}
                    className="h-7.5 w-auto"
                    loading="lazy"
                    onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                      className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
                    loading="lazy"
                    onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                  />
                </a>
                <div className="inline-flex items-center shrink-0 transition-opacity hover:opacity-80 [&_img]:h-8 [&_img]:w-auto [&_img]:max-w-full">
                  <a href="https://daniellaunches.com" target="_blank">
                    <img src="https://daniellaunches.com/badge-light.svg" alt="Featured on DanielLaunches" width="220" height="48" />
                  </a>
                </div>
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-8 w-auto"
                    loading="lazy"
                  />
                </a>
                <a
                  href="https://spacerrapps.com/apps/topsaas?utm_source=badge&utm_medium=referral&utm_campaign=featured"
                  target="_blank"
                  rel="noopener"
                  className="transition-opacity hover:opacity-80 inline-flex items-center shrink-0"
                >
                  <img
                    src="https://spacerrapps.com/badge/topsaas.svg?v=2&theme=light"
                    alt="TopSAAS is featured on Spacerr"
                    width={234}
                    height={54}
                    className="h-7.5 w-auto"
                    loading="lazy"
                    onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                      className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
                    loading="lazy"
                    onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                  />
                </a>
                <div className="inline-flex items-center shrink-0 transition-opacity hover:opacity-80 [&_img]:h-8 [&_img]:w-auto [&_img]:max-w-full">
                  <a href="https://daniellaunches.com" target="_blank">
                    <img src="https://daniellaunches.com/badge-light.svg" alt="Featured on DanielLaunches" width="220" height="48" />
                  </a>
                </div>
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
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
                    className="h-7.5 w-auto"
                    loading="lazy"
                  />
                </a>
              </div>
            </div>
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
            {ALTERNATIVE_GUIDES.map((guide) => (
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
  );
};
