import React, { useEffect, useRef, useState } from 'react';
import {
  House,
  LayoutGrid,
  Lightbulb,
  Calculator,
  Newspaper,
  Send,
  Tag,
  User as UserIcon,
  Rocket,
  LogIn,
  Ellipsis,
  Folder,
  Settings,
  LogOut,
  BarChart3,
  Search,
} from 'lucide-react';
import { User } from '@supabase/supabase-js';
import { playSound } from '../utils/sound';
import { TopSAASLogo } from './TopSAASLogo';
import { NotificationBell } from './NotificationBell';
import { ThemeToggle } from './ThemeToggle';
import type { DirectoryTab, ProfileMenuTab } from './Header';
import type { Product, Sponsor, WebsiteSubmission } from '../types';

interface SideNavRailProps {
  activeTab: DirectoryTab | null;
  profileActive?: boolean;
  onTabChange: (tab: DirectoryTab) => void;
  user?: User | null;
  products?: Product[];
  submissions?: WebsiteSubmission[];
  sponsors?: Sponsor[];
  soundEnabled: boolean;
  onOpenSubmit: () => void;
  onSignIn?: () => void;
  onGoToProfile?: (tab?: ProfileMenuTab) => void;
  onSignOut?: () => void;
  onOpenHowItWorks?: () => void;
  onOpenPricing?: () => void;
  onOpenPrivacy?: () => void;
  onOpenTerms?: () => void;
  onNavigateToDirectory?: () => void;
  onOpenSearch?: () => void;
}

interface NavItem {
  key: string;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  tab?: DirectoryTab;
  action?: 'profile';
}

const NAV_ITEMS: NavItem[] = [
  { key: 'home', label: 'Home', href: '/', icon: House, tab: 'directory' },
  { key: 'categories', label: 'Categories', href: '/categories', icon: LayoutGrid, tab: 'categories' },
  { key: 'ideas', label: 'SaaS Ideas', href: '/ideas', icon: Lightbulb, tab: 'saas-ideas' },
  { key: 'mrr', label: 'MRR Calculator', href: '/mrr-calculator', icon: Calculator, tab: 'mrr-calculator' },
  { key: 'blog', label: 'Blog', href: '/blog', icon: Newspaper, tab: 'blog' },
  { key: 'directory-submission', label: 'Directory Submission', href: '/directory-submission', icon: Send, tab: 'directory-submission' },
  { key: 'analytics', label: 'Analytics', href: '/analytics', icon: BarChart3, tab: 'analytics' },
  { key: 'pricing', label: 'Pricing', href: '/pricing', icon: Tag, tab: 'pricing' },
  { key: 'profile', label: 'Profile', href: '/profile', icon: UserIcon, action: 'profile' },
];

export const SideNavRail: React.FC<SideNavRailProps> = ({
  activeTab,
  profileActive = false,
  onTabChange,
  user,
  products,
  submissions,
  sponsors,
  soundEnabled,
  onOpenSubmit,
  onSignIn,
  onGoToProfile,
  onSignOut,
  onOpenHowItWorks,
  onOpenPricing,
  onOpenPrivacy,
  onOpenTerms,
  onNavigateToDirectory,
  onOpenSearch,
}) => {
  const displayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split('@')[0] ||
    'Founder';
  const avatarUrl = user?.user_metadata?.avatar_url || user?.user_metadata?.picture || '';

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [accountMenuOpen]);

  const goToProfileTab = (tab: ProfileMenuTab) => {
    setAccountMenuOpen(false);
    playSound('click', soundEnabled);
    onGoToProfile?.(tab);
  };

  const isModifiedClick = (e: React.MouseEvent) =>
    e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;

  return (
    <div className="flex h-screen flex-col justify-between overflow-y-auto scrollbar-none py-5 px-4">
      <div>
        {/* Brand */}
        <a
          href="/"
          onClick={(e) => {
            if (isModifiedClick(e)) return;
            e.preventDefault();
            onTabChange('directory');
          }}
          className="flex items-center gap-2.5 px-3 pt-1 cursor-pointer group shrink-0"
        >
          <TopSAASLogo
            size={32}
            className="transition-transform group-hover:scale-105"
            imgClassName="rounded-lg"
          />
          <span className="font-black text-xl tracking-tight text-neutral-950 whitespace-nowrap">
            TopSAAS
          </span>
        </a>

        {/* Search: opens the app search dialog */}
        {onOpenSearch && (
          <button
            type="button"
            onClick={() => {
              onOpenSearch();
              // Let the search dialog paint before touching Web Audio, which
              // can block on first-time AudioContext creation.
              window.setTimeout(() => playSound('click', soundEnabled), 60);
            }}
            className="mt-6 flex w-full items-center gap-3 rounded-xl border border-neutral-200 bg-surface px-3 py-2.5 text-[14px] font-semibold text-neutral-500 transition-all cursor-pointer hover:border-neutral-300 hover:text-neutral-950 hover:shadow-2xs"
          >
            <Search className="h-[18px] w-[18px] shrink-0 text-neutral-400" />
            <span className="truncate">Search apps</span>
          </button>
        )}

        {/* Main navigation */}
        <nav className={`${onOpenSearch ? 'mt-2' : 'mt-7'} flex flex-col gap-0.5`} aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = Boolean(
              (item.tab && activeTab === item.tab) ||
              (item.action === 'profile' && profileActive)
            );
            const isSubmission = item.key === 'directory-submission';
            return (
              <a
                key={item.key}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                onClick={(e) => {
                  if (isModifiedClick(e)) return;
                  e.preventDefault();
                  if (item.action === 'profile') {
                    playSound('click', soundEnabled);
                    if (user) {
                      onGoToProfile?.();
                    } else {
                      onSignIn?.();
                    }
                    return;
                  }
                  if (item.tab) onTabChange(item.tab);
                }}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] transition-all cursor-pointer ${active
                  ? 'bg-neutral-200 font-bold text-neutral-950 shadow-2xs'
                  : isSubmission
                    ? 'font-bold text-white bg-ink-800 hover:bg-neutral-700 shadow-xs'
                    : 'font-semibold text-neutral-600 hover:bg-surface hover:text-neutral-950 hover:shadow-2xs'
                  }`}
              >
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 transition-colors ${active ? 'text-neutral-900' : isSubmission ? 'text-white' : 'text-neutral-400 group-hover:text-neutral-700'
                    }`}
                />
                <span className="truncate">{item.label}</span>
              </a>
            );
          })}
        </nav>

        {/* Launch button */}
        <a
          href="/submit"
          onClick={(e) => {
            if (isModifiedClick(e)) return;
            e.preventDefault();
            onOpenSubmit();
          }}
          className="btn-primary mt-4 w-full px-4 py-2.5 text-sm font-extrabold"
        >
          <span>Launch your startup</span>
          <Rocket className="h-4 w-4 shrink-0" />
        </a>
      </div>

      {/* Bottom: account + small links */}
      <div className="relative pt-6" ref={accountMenuRef}>
        {user ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                playSound('click', soundEnabled);
                onGoToProfile?.();
              }}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-2 text-left transition-colors hover:bg-neutral-50 cursor-pointer"
              title="Open profile"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  width={36}
                  height={36}
                  className="h-9 w-9 rounded-full object-cover shrink-0"
                />
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-gradient text-white text-sm font-black shrink-0">
                  {(displayName[0] || 'U').toUpperCase()}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-bold text-neutral-950">{displayName}</span>
                <span className="block truncate text-[11px] text-neutral-500">{user.email}</span>
              </span>
            </button>

            {/* Three-dot account menu: profile sections, theme and sign out */}
            <div className="shrink-0">
              <button
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  setAccountMenuOpen((open) => !open);
                }}
                aria-haspopup="menu"
                aria-expanded={accountMenuOpen}
                aria-label="Account menu"
                title="Account menu"
                className={`flex h-9 w-8 shrink-0 items-center justify-center rounded-xl transition-colors cursor-pointer ${accountMenuOpen
                  ? 'bg-neutral-100 text-neutral-950'
                  : 'text-neutral-400 hover:bg-neutral-50 hover:text-neutral-700'
                  }`}
              >
                <Ellipsis className="h-4 w-4" />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  className="absolute bottom-full left-0 right-0 mb-2 z-50 rounded-2xl border border-neutral-200/90 bg-surface py-2 shadow-[0_12px_36px_rgba(0,0,0,0.18)]"
                >
                  <div className="px-1.5 space-y-0.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => goToProfileTab('live')}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950 transition-colors cursor-pointer"
                    >
                      <Rocket className="h-4 w-4 text-neutral-400 shrink-0" />
                      <span>My Launches</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => goToProfileTab('pending')}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950 transition-colors cursor-pointer"
                    >
                      <Folder className="h-4 w-4 text-neutral-400 shrink-0" />
                      <span>Directory Submissions</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => goToProfileTab('overview')}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950 transition-colors cursor-pointer"
                    >
                      <UserIcon className="h-4 w-4 text-neutral-400 shrink-0" />
                      <span>My Profile</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => goToProfileTab('profile')}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950 transition-colors cursor-pointer"
                    >
                      <Settings className="h-4 w-4 text-neutral-400 shrink-0" />
                      <span>Settings</span>
                    </button>
                  </div>

                  {/* Light / dark mode switch */}
                  <div className="mt-1.5 border-t border-neutral-100 px-3 pb-1 pt-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium text-neutral-700">Appearance</span>
                      <ThemeToggle />
                    </div>
                  </div>

                  {onSignOut && (
                    <div className="mt-1.5 border-t border-neutral-100 px-1.5 pt-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onSignOut();
                        }}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        <LogOut className="h-4 w-4 text-red-500 shrink-0" />
                        <span>Sign out</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <NotificationBell
              user={user}
              products={products}
              submissions={submissions}
              sponsors={sponsors}
              onOpenProfileTab={(tab) => onGoToProfile?.(tab)}
              placement="top-left"
              buttonClassName="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-surface text-neutral-600 shadow-2xs transition-colors hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-950 cursor-pointer"
            />
          </div>
        ) : (
          <button
            type="button"
            data-ml-signup
            data-ml-goal="signup_click"
            onClick={() => {
              playSound('click', soundEnabled);
              onSignIn?.();
            }}
            className="btn-secondary w-full px-4 py-2.5 text-xs font-bold"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>Sign in</span>
          </button>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 px-3 text-[11px] font-semibold text-neutral-500">
          <button type="button" onClick={onOpenHowItWorks} className="hover:text-neutral-950 cursor-pointer">
            How it works
          </button>
          <span className="text-neutral-300">·</span>
          <button type="button" onClick={onOpenPricing} className="hover:text-neutral-950 cursor-pointer">
            Pricing
          </button>
          <span className="text-neutral-300">·</span>
          <button type="button" onClick={onOpenPrivacy} className="hover:text-neutral-950 cursor-pointer">
            Privacy
          </button>
          <span className="text-neutral-300">·</span>
          <button type="button" onClick={onOpenTerms} className="hover:text-neutral-950 cursor-pointer">
            Terms
          </button>
        </div>
        <p className="mt-2 px-3 text-[10.5px] font-medium text-neutral-400">© 2026 TopSAAS</p>
      </div>
    </div>
  );
};
