import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Trophy, Menu, X, User as UserIcon, Zap, Plus, Rocket, Folder, Settings, LogOut, Sparkles, House, LayoutGrid, Lightbulb, Calculator, Newspaper, Send, BarChart3, Tag, LogIn, Search } from 'lucide-react';
import { User } from '@supabase/supabase-js';
import { navigateTo } from '../utils/nav';
import { TopSAASLogo } from './TopSAASLogo';
import { NotificationBell } from './NotificationBell';
import { ThemeToggle } from './ThemeToggle';
import type { Product, Sponsor, WebsiteSubmission } from '../types';

export type DirectoryTab = 'directory' | 'categories' | 'product-directory' | 'saas-ideas' | 'mrr-calculator' | 'pricing' | 'blog' | 'directory-submission' | 'analytics';

export type ProfileMenuTab = 'overview' | 'live' | 'drafts' | 'pending' | 'profile';

interface HeaderProps {
  onGoHome?: () => void;
  onOpenSubmit?: () => void;
  onSignIn?: () => void;
  onGoToProfile?: (tab?: ProfileMenuTab) => void;
  onSignOut?: () => void;
  user?: User | null;
  products?: Product[];
  submissions?: WebsiteSubmission[];
  sponsors?: Sponsor[];
  /** Active top-nav section. Null means no section is active (home, detail pages, legal pages). */
  activeTab?: DirectoryTab | null;
  onTabChange?: (tab: DirectoryTab) => void;
  /** Opens the app search dialog (mobile drawer) */
  onOpenSearch?: () => void;
}

interface TabSwitcherProps {
  activeTab: DirectoryTab | null;
  onTabChange: (tab: DirectoryTab) => void;
}

// Top-level sections in the top bar with real URLs for copyable links & SEO
const TABS: { key: DirectoryTab; label: string; href: string }[] = [
  { key: 'directory', label: 'Directory', href: '/' },
  { key: 'categories', label: 'Categories', href: '/categories' },
  { key: 'saas-ideas', label: 'SaaS Ideas', href: '/ideas' },
  { key: 'mrr-calculator', label: 'MRR Calculator', href: '/mrr-calculator' },
  { key: 'blog', label: 'Blog', href: '/blog' },
];

// Mobile side-drawer items: mirrors the desktop left side rail
const MOBILE_NAV: { key: DirectoryTab; label: string; href: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'directory', label: 'Home', href: '/', icon: House },
  { key: 'categories', label: 'Categories', href: '/categories', icon: LayoutGrid },
  { key: 'saas-ideas', label: 'SaaS Ideas', href: '/ideas', icon: Lightbulb },
  { key: 'mrr-calculator', label: 'MRR Calculator', href: '/mrr-calculator', icon: Calculator },
  { key: 'blog', label: 'Blog', href: '/blog', icon: Newspaper },
  { key: 'directory-submission', label: 'Directory Submission', href: '/directory-submission', icon: Send },
  { key: 'analytics', label: 'Analytics', href: '/analytics', icon: BarChart3 },
  { key: 'pricing', label: 'Pricing', href: '/pricing', icon: Tag },
];

const TabSwitcher: React.FC<TabSwitcherProps> = ({ activeTab, onTabChange }) => {
  return (
    <nav className="flex items-center gap-3 lg:gap-4" aria-label="Browse sections">
      {TABS.map((t) => {
        const active = activeTab === t.key;
        return (
          <a
            key={t.key}
            href={t.href}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onTabChange(t.key);
            }}
            aria-current={active ? 'page' : undefined}
            className={`relative py-1 text-[13px] transition-colors cursor-pointer ${active
              ? 'font-bold text-neutral-950'
              : 'font-semibold text-neutral-500 hover:text-neutral-950'
              }`}
          >
            <span>{t.label}</span>
            <span
              aria-hidden="true"
              className={`absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-ink-950 transition-opacity ${active ? 'opacity-100' : 'opacity-0'
                }`}
            />
          </a>
        );
      })}
      <a
        href="/directory-submission"
        data-ml-goal="directory_submission_nav_click"
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          onTabChange('directory-submission');
        }}
        aria-current={activeTab === 'directory-submission' ? 'page' : undefined}
        aria-label="Directory Submission"
        title="Directory Submission"
        className="group relative inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink-950 px-2 py-1.5 text-[11.5px] font-black text-white shadow-2xs transition-all hover:bg-ink-800 hover:scale-[1.03] lg:px-3.5 lg:text-[12px]"
      >
        <Sparkles className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:rotate-12" />
        <span className="hidden lg:inline">Directory Submission</span>
      </a>
    </nav>
  );
};

export const Header: React.FC<HeaderProps> = ({
  onGoHome,
  onOpenSubmit,
  onSignIn,
  onGoToProfile,
  onSignOut,
  user,
  products,
  submissions,
  sponsors,
  activeTab = null,
  onTabChange,
  onOpenSearch,
}) => {
  // Mobile hamburger menu & desktop profile dropdown state
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const handleSubmitClick = () => {
    if (onOpenSubmit) {
      onOpenSubmit();
    } else {
      navigateTo('/submit');
    }
  };

  // Close menus on outside click or Escape
  useEffect(() => {
    if (!menuOpen && !profileMenuOpen) return;
    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      const inNotificationPopover =
        target instanceof Element && Boolean(target.closest('[data-notification-popover="true"]'));
      if (
        menuOpen &&
        menuRef.current &&
        !menuRef.current.contains(target) &&
        !drawerRef.current?.contains(target) &&
        !inNotificationPopover
      ) {
        setMenuOpen(false);
      }
      if (profileMenuOpen && profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen, profileMenuOpen]);

  const closeMenu = () => setMenuOpen(false);

  // Lock page scroll while the mobile side drawer is open
  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  return (
    <header id="main-header" className="w-full border-b border-neutral-200 bg-surface/90 backdrop-blur-md">
      <div className="mx-auto max-w-[1320px] 2xl:max-w-[1440px] px-4 py-2.5 sm:px-8 xl:px-16 2xl:px-24">
        <div className="flex items-center justify-between gap-3">
          {/* Left: Logo */}
          <a
            href="/"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onGoHome?.();
            }}
            className="flex items-center gap-2.5 cursor-pointer group shrink-0"
          >
            <TopSAASLogo
              size={32}
              className="transition-transform group-hover:scale-105"
              imgClassName="rounded-lg"
            />
            <span className="font-black text-lg sm:text-xl tracking-tight text-neutral-950 whitespace-nowrap inline-block shrink-0">
              TopSAAS
            </span>
          </a>

          {/* Center: Top-nav sections (desktop only — mobile lives in the hamburger menu) */}
          {onTabChange && (
            <div className="hidden flex-1 items-center justify-center gap-5 md:flex">
              <TabSwitcher activeTab={activeTab} onTabChange={onTabChange} />
            </div>
          )}

          {/* Right: Actions */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="hidden md:block">
              <ThemeToggle />
            </div>

            {/* Submit Button - always takes founder directly to /submit */}
            <a
              href="/submit"
              data-ml-goal="submit_nav_click"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                handleSubmitClick();
              }}
              className="btn-primary flex items-center gap-1.5 rounded-lg px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Submit</span>
            </a>

            {/* Auth: Sign in or Notification Bell + User Avatar Dropdown (desktop only — mobile lives in the hamburger menu) */}
            <div className="hidden md:flex items-center gap-2">
              {user ? (
                <>
                  <NotificationBell
                    user={user}
                    products={products}
                    submissions={submissions}
                    sponsors={sponsors}
                    onOpenProfileTab={(tab) => onGoToProfile?.(tab)}
                    placement="bottom-right"
                  />
                  <div ref={profileMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((v) => !v)}
                    aria-expanded={profileMenuOpen}
                    aria-haspopup="menu"
                    className="flex items-center justify-center rounded-full border border-neutral-200 bg-surface p-0.5 shadow-2xs hover:border-neutral-300 transition-all cursor-pointer"
                    title={user.user_metadata?.full_name ? `Profile (${user.user_metadata.full_name})` : 'My profile'}
                    aria-label="Open profile menu"
                  >
                    {user.user_metadata?.avatar_url ? (
                      <img
                        src={user.user_metadata.avatar_url}
                        alt={user.user_metadata?.full_name || 'User'}
                        width={32}
                        height={32}
                        className="h-8 w-8 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-gradient text-white text-xs font-black">
                        {(user.email?.[0] || 'U').toUpperCase()}
                      </div>
                    )}
                  </button>

                  {profileMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 top-full mt-2.5 w-64 rounded-2xl border border-neutral-200/90 bg-surface py-2 shadow-[0_12px_36px_rgba(15,23,42,0.12)] z-50"
                    >
                      {/* User Header */}
                      <div className="flex items-center gap-3 px-4 py-2.5 border-b border-neutral-100">
                        {user.user_metadata?.avatar_url ? (
                          <img
                            src={user.user_metadata.avatar_url}
                            alt={user.user_metadata?.full_name || 'User'}
                            width={40}
                            height={40}
                            className="h-10 w-10 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-gradient text-white text-sm font-black shrink-0">
                            {(user.email?.[0] || 'U').toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-neutral-950 truncate">
                            {user.user_metadata?.full_name || user.email?.split('@')[0] || 'Founder'}
                          </p>
                          <p className="text-xs text-neutral-500 truncate">
                            {user.email}
                          </p>
                        </div>
                      </div>

                      {/* Navigation Items */}
                      <div className="py-1.5 px-1.5 space-y-0.5">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            onGoToProfile?.('live');
                          }}
                          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950 transition-colors cursor-pointer"
                        >
                          <Rocket className="h-4 w-4 text-neutral-400 shrink-0" />
                          <span>My Launches</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            onGoToProfile?.('pending');
                          }}
                          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950 transition-colors cursor-pointer"
                        >
                          <Folder className="h-4 w-4 text-neutral-400 shrink-0" />
                          <span>Directory Submissions</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            onGoToProfile?.('overview');
                          }}
                          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950 transition-colors cursor-pointer"
                        >
                          <UserIcon className="h-4 w-4 text-neutral-400 shrink-0" />
                          <span>My Profile</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            onGoToProfile?.('profile');
                          }}
                          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950 transition-colors cursor-pointer"
                        >
                          <Settings className="h-4 w-4 text-neutral-400 shrink-0" />
                          <span>Settings</span>
                        </button>
                      </div>

                      {/* Sign Out */}
                      <div className="border-t border-neutral-100 mt-1 pt-1.5 px-1.5">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            onSignOut?.();
                          }}
                          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <LogOut className="h-4 w-4 text-red-500 shrink-0" />
                          <span>Sign out</span>
                        </button>
                      </div>
                    </div>
                  )}
                  </div>
                </>
              ) : (
                /* Sign in */
                <button
                  type="button"
                  data-ml-signup
                  data-ml-goal="signup_click"
                  onClick={onSignIn}
                  className="btn-secondary flex items-center gap-2 rounded-lg border border-neutral-200 bg-surface px-3.5 py-2 text-xs font-bold text-neutral-800 hover:border-neutral-300 hover:bg-neutral-50 transition-all cursor-pointer shadow-2xs active:scale-[0.98]"
                >
                  {/* Google "G" logo */}
                  <svg className="h-4 w-4" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                  </svg>
                  <span>Sign in</span>
                </button>
              )}
            </div>

            {/* Mobile: Hamburger menu (theme + notifications live inside the drawer) */}
            <div className="flex items-center gap-1.5 md:hidden">
              <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-controls="mobile-nav-menu"
                aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-surface text-neutral-800 shadow-2xs hover:border-neutral-300 hover:bg-neutral-50 transition-all cursor-pointer active:scale-[0.98]"
              >
                {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>

              {/* Side drawer panel (portaled to body so the header blur does not trap it) */}
              {menuOpen && typeof document !== 'undefined' && createPortal(
                <div className="fixed inset-0 z-[70] md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
                  <div
                    className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
                    onClick={closeMenu}
                    aria-hidden="true"
                  />
                  <aside
                    ref={drawerRef}
                    id="mobile-nav-menu"
                    className="animate-drawer-in absolute right-0 top-0 flex h-full w-[min(86vw,320px)] flex-col border-l border-neutral-200 bg-surface shadow-2xl"
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3">
                      <a
                        href="/"
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                          e.preventDefault();
                          onGoHome?.();
                          closeMenu();
                        }}
                        className="flex items-center gap-2.5 cursor-pointer group shrink-0"
                      >
                        <TopSAASLogo
                          size={30}
                          className="transition-transform group-hover:scale-105"
                          imgClassName="rounded-lg"
                        />
                        <span className="font-black text-lg tracking-tight text-neutral-950 whitespace-nowrap">
                          TopSAAS
                        </span>
                      </a>
                      <button
                        type="button"
                        onClick={closeMenu}
                        aria-label="Close navigation menu"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-surface text-neutral-700 shadow-2xs transition-colors hover:border-neutral-300 hover:bg-neutral-50 cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Search + quick preferences: easy to reach at the top of the drawer */}
                    <div className="flex items-center gap-2 border-b border-neutral-200 p-3">
                      {onOpenSearch && (
                        <button
                          type="button"
                          onClick={() => {
                            onOpenSearch();
                            closeMenu();
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-neutral-200 bg-surface px-3 py-2.5 text-left text-[14px] font-semibold text-neutral-500 transition-colors hover:border-neutral-300 hover:text-neutral-950 cursor-pointer"
                        >
                          <Search className="h-[18px] w-[18px] shrink-0 text-neutral-400" />
                          <span className="truncate">Search apps</span>
                        </button>
                      )}
                      <div className="ml-auto flex shrink-0 items-center gap-2">
                        {user && (
                          <NotificationBell
                            user={user}
                            products={products}
                            submissions={submissions}
                            sponsors={sponsors}
                            onOpenProfileTab={(tab) => {
                              closeMenu();
                              onGoToProfile?.(tab);
                            }}
                            placement="bottom-right"
                            buttonClassName="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-surface text-neutral-700 shadow-2xs transition-colors hover:border-neutral-300 hover:bg-neutral-50 cursor-pointer"
                          />
                        )}
                        <ThemeToggle />
                      </div>
                    </div>

                    <nav aria-label="Navigation" className="flex-1 overflow-y-auto p-3">
                      <div className="flex flex-col gap-0.5">
                        {MOBILE_NAV.map((item) => {
                          const Icon = item.icon;
                          const active = activeTab === item.key;
                          const isSubmission = item.key === 'directory-submission';
                          return (
                            <a
                              key={item.key}
                              href={item.href}
                              aria-current={active ? 'page' : undefined}
                              onClick={(e) => {
                                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                                e.preventDefault();
                                if (onTabChange) onTabChange(item.key);
                                else navigateTo(item.href);
                                closeMenu();
                              }}
                              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] transition-all cursor-pointer ${active
                                ? 'bg-neutral-200 font-bold text-neutral-950 shadow-2xs'
                                : isSubmission
                                  ? 'font-bold text-white bg-ink-800 hover:bg-neutral-700 shadow-xs'
                                  : 'font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950'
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
                        <button
                          type="button"
                          onClick={() => {
                            if (user) onGoToProfile?.('overview');
                            else onSignIn?.();
                            closeMenu();
                          }}
                          className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] font-semibold text-neutral-600 transition-all hover:bg-neutral-100 hover:text-neutral-950 cursor-pointer"
                        >
                          <UserIcon className="h-[18px] w-[18px] shrink-0 text-neutral-400 group-hover:text-neutral-700" />
                          <span className="truncate">Profile</span>
                        </button>
                      </div>
                    </nav>

                    {/* Bottom actions: Launch button + Sign in / account */}
                    <div className="space-y-2.5 border-t border-neutral-200 p-3">
                      <a
                        href="/submit"
                        data-ml-goal="submit_nav_click"
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                          e.preventDefault();
                          handleSubmitClick();
                          closeMenu();
                        }}
                        className="btn-primary w-full min-h-[48px] px-4 py-3.5 text-sm font-extrabold"
                      >
                        <span>Launch your startup</span>
                        <Rocket className="h-4 w-4 shrink-0" />
                      </a>

                      {user ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onGoToProfile?.('overview');
                              closeMenu();
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-2 text-left transition-colors hover:bg-neutral-100 cursor-pointer"
                          >
                            {user.user_metadata?.avatar_url ? (
                              <img
                                src={user.user_metadata.avatar_url}
                                alt={user.user_metadata?.full_name || 'User'}
                                width={36}
                                height={36}
                                className="h-9 w-9 rounded-full object-cover shrink-0"
                              />
                            ) : (
                              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-gradient text-white text-sm font-black shrink-0">
                                {(user.email?.[0] || 'U').toUpperCase()}
                              </span>
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] font-bold text-neutral-950">
                                {user.user_metadata?.full_name || user.email?.split('@')[0] || 'Founder'}
                              </span>
                              <span className="block truncate text-[11px] text-neutral-500">{user.email}</span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSignOut?.();
                              closeMenu();
                            }}
                            aria-label="Sign out"
                            title="Sign out"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-red-500 transition-colors hover:bg-red-50 cursor-pointer"
                          >
                            <LogOut className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-ml-signup
                  data-ml-goal="signup_click"
                          onClick={() => {
                            onSignIn?.();
                            closeMenu();
                          }}
                          className="btn-secondary w-full px-4 py-2.5 text-sm font-bold"
                        >
                          <LogIn className="h-4 w-4" />
                          <span>Sign in</span>
                        </button>
                      )}
                    </div>
                  </aside>
                </div>,
                document.body
              )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
