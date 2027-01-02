import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Home,
  Link2,
  List,
  Loader2,
  Menu,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { supabase } from '../utils/supabase';
import {
  loadDirectorySubmissionItems,
  loadDirectorySubmissionOrder,
  loadDirectorySubmissionOrdersByEmail,
  type DirectorySubmissionItem,
  type DirectorySubmissionItemStatus,
  type DirectorySubmissionOrder,
} from '../utils/db';
import {
  DIRECTORIES,
  DIRECTORY_KIND_LABELS,
  DIRECTORY_LINK_LABELS,
  DIRECTORY_PRICE_LABELS,
  formatMonthlyVisits,
  type DirectoryEntry,
  type DirectoryKind,
} from '../data/directories';
import { getWebsiteFavicon } from '../utils/logo';
import { navigateTo } from '../utils/nav';
import { playSound } from '../utils/sound';
import { TopSAASLogo } from './TopSAASLogo';

interface DirectorySubmissionDashboardPageProps {
  soundEnabled: boolean;
  authLoaded: boolean;
  userEmail?: string | null;
  isAdmin?: boolean;
  onSignInRequest: () => void;
}

type DashboardView = 'overview' | 'directories' | 'library' | 'live' | 'screenshots' | 'order';

const DIRECTORY_BY_SLUG = new Map<string, DirectoryEntry>(
  DIRECTORIES.map((d) => [d.slug, d])
);

const STATUS_META: Record<
  DirectorySubmissionItemStatus,
  { label: string; dot: string; badge: string }
> = {
  queued: {
    label: 'Queued',
    dot: 'bg-neutral-400',
    badge: 'text-neutral-600 bg-neutral-100',
  },
  submitted: {
    label: 'Submitted',
    dot: 'bg-blue-500',
    badge: 'text-blue-700 bg-blue-50',
  },
  in_review: {
    label: 'In review',
    dot: 'bg-amber-500',
    badge: 'text-amber-700 bg-amber-50',
  },
  live: {
    label: 'Live',
    dot: 'bg-emerald-500',
    badge: 'text-emerald-700 bg-emerald-50',
  },
  declined: {
    label: 'Declined',
    dot: 'bg-red-500',
    badge: 'text-red-700 bg-red-50',
  },
};

const ALL_STATUSES: DirectorySubmissionItemStatus[] = [
  'queued',
  'submitted',
  'in_review',
  'live',
  'declined',
];

const NAV_ITEMS: { key: DashboardView; label: string; icon: typeof Home }[] = [
  { key: 'overview', label: 'Overview', icon: Home },
  { key: 'directories', label: 'Order queue', icon: List },
  { key: 'library', label: 'Directory list', icon: Globe },
  { key: 'live', label: 'Live links', icon: Link2 },
  { key: 'screenshots', label: 'Screenshots', icon: Camera },
  { key: 'order', label: 'Order', icon: FileText },
];

const formatPlanLabel = (order: DirectorySubmissionOrder): string => {
  if (order.totalCents >= 34900 || order.directoryCount >= 150) return 'Priority (150)';
  if (order.totalCents >= 17900 || order.directoryCount >= 100) return 'Growth (100)';
  if (order.totalCents >= 9900 || order.directoryCount >= 50) return 'Starter (50)';
  return `${order.directoryCount} dirs`;
};

const formatDate = (ms: number): string =>
  new Date(ms).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

const formatRelative = (ms: number): string => {
  const sec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (sec < 60) return 'just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(ms);
};

const hostOnly = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

const Favicon: React.FC<{ url?: string; name: string }> = ({ url, name }) => {
  const [err, setErr] = useState(false);
  const src = url ? getWebsiteFavicon(url) : '';
  if (!src || err) {
    return (
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-neutral-200 bg-neutral-100 text-[10px] font-semibold text-neutral-500">
        {name.slice(0, 1).toUpperCase()}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      width={24}
      height={24}
      onError={() => setErr(true)}
      className="h-6 w-6 shrink-0 rounded border border-neutral-200 bg-surface object-contain p-0.5"
    />
  );
};

const StatusBadge: React.FC<{ status: DirectorySubmissionItemStatus }> = ({ status }) => {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${meta.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
};

export const DirectorySubmissionDashboardPage: React.FC<
  DirectorySubmissionDashboardPageProps
> = ({ soundEnabled, authLoaded, userEmail, isAdmin = false, onSignInRequest }) => {
  const [view, setView] = useState<DashboardView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [orders, setOrders] = useState<DirectorySubmissionOrder[]>([]);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [itemsBySlug, setItemsBySlug] = useState<Map<string, DirectorySubmissionItem>>(
    () => new Map()
  );
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [loadingItems, setLoadingItems] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | DirectorySubmissionItemStatus>('all');
  const [query, setQuery] = useState('');
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [accessDeniedOrder, setAccessDeniedOrder] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);

  // Live Ahrefs DR state for the active project domain
  const [liveDr, setLiveDr] = useState<{
    loading: boolean;
    configured: boolean;
    dr: number | null;
    ahrefsRank: number | null;
  }>({ loading: false, configured: false, dr: null, ahrefsRank: null });

  // Directory library (catalog of all submit targets) filter state
  const [libQuery, setLibQuery] = useState('');
  const [libLinkFilter, setLibLinkFilter] = useState<'all' | 'dofollow' | 'nofollow'>('all');
  const [libPriceFilter, setLibPriceFilter] = useState<'all' | 'free' | 'freemium' | 'paid'>('all');
  const [libKindFilter, setLibKindFilter] = useState<'all' | DirectoryKind>('all');
  const [libSort, setLibSort] = useState<'dr' | 'visits' | 'name'>('dr');

  const normalizedEmail = (userEmail || '').trim().toLowerCase();
  const isPortalHost =
    typeof window !== 'undefined' &&
    window.location.hostname.toLowerCase() === 'portal.topsaas.space';
  const mainSiteUrl = isPortalHost ? 'https://www.topsaas.space' : '';
  const backHomeHref = mainSiteUrl ? `${mainSiteUrl}/` : '/';
  const dirSubHref = mainSiteUrl ? `${mainSiteUrl}/directory-submission` : '/directory-submission';

  const goMainSite = (path: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (isPortalHost) return; // Let browser navigate across subdomain to www.topsaas.space
    e.preventDefault();
    navigateTo(path);
  };

  useEffect(() => {
    const prev = document.title;
    document.title = 'Submissions · TopSAAS Portal';
    let robotsMeta = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    const created = !robotsMeta;
    const prevContent = robotsMeta?.content || '';
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.name = 'robots';
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.content = 'noindex, nofollow, noarchive';
    return () => {
      document.title = prev;
      if (created && robotsMeta) robotsMeta.remove();
      else if (robotsMeta) robotsMeta.content = prevContent;
    };
  }, []);

  const activeOrder = useMemo(
    () => orders.find((o) => o.id === activeOrderId) ?? orders[0] ?? null,
    [orders, activeOrderId]
  );

  const fetchItems = useCallback(async (orderId: string, showSpinner = true) => {
    if (showSpinner) setLoadingItems(true);
    const res = await loadDirectorySubmissionItems(orderId);
    setItemsBySlug(new Map(res.items.map((i) => [i.directorySlug, i])));
    setLastUpdated(Date.now());
    setLoadingItems(false);
    setRefreshing(false);
  }, []);

  // Load strictly orders matching signed-in email (or any ?order= for admin)
  useEffect(() => {
    if (!authLoaded || !normalizedEmail) {
      setOrders([]);
      setActiveOrderId(null);
      setAccessDeniedOrder(false);
      return;
    }

    let alive = true;
    const paramOrderId = new URLSearchParams(window.location.search).get('order')?.trim() || '';

    (async () => {
      setLoadingOrders(true);
      setAccessDeniedOrder(false);
      const found: DirectorySubmissionOrder[] = [];
      const seen = new Set<string>();
      const push = (o: DirectorySubmissionOrder) => {
        if (!seen.has(o.id)) {
          seen.add(o.id);
          found.push(o);
        }
      };

      const owned = await loadDirectorySubmissionOrdersByEmail(normalizedEmail);
      owned.forEach(push);

      if (paramOrderId) {
        const direct = await loadDirectorySubmissionOrder(paramOrderId);
        if (direct) {
          if (direct.email.trim().toLowerCase() === normalizedEmail || isAdmin) {
            push(direct);
          } else if (alive) {
            setAccessDeniedOrder(true);
          }
        }
      }

      if (!alive) return;
      setOrders(found);
      if (paramOrderId && found.some((o) => o.id === paramOrderId)) {
        setActiveOrderId(paramOrderId);
      } else {
        setActiveOrderId(found[0]?.id ?? null);
      }
      setLoadingOrders(false);
    })();

    return () => {
      alive = false;
    };
  }, [authLoaded, normalizedEmail, isAdmin]);

  // Realtime sync on active order
  useEffect(() => {
    if (!activeOrder?.id) {
      setItemsBySlug(new Map());
      return;
    }

    fetchItems(activeOrder.id, true);

    const channel = supabase
      .channel(`dir-items-${activeOrder.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'directory_submission_items',
          filter: `order_id=eq.${activeOrder.id}`,
        },
        (payload) => {
          const row = payload.new as Record<string, unknown> | null;
          if (!row || !row.directory_slug) return;
          const slug = String(row.directory_slug);
          const rawStatus = String(row.status || 'queued') as DirectorySubmissionItemStatus;
          setItemsBySlug((prev) => {
            const next = new Map(prev);
            next.set(slug, {
              id: row.id ? String(row.id) : undefined,
              orderId: String(row.order_id || activeOrder.id),
              directorySlug: slug,
              status: ALL_STATUSES.includes(rawStatus) ? rawStatus : 'queued',
              liveUrl: (row.live_url as string) || undefined,
              proofUrl: (row.proof_url as string) || undefined,
              note: (row.note as string) || undefined,
              updatedAt: row.updated_at ? new Date(String(row.updated_at)).getTime() : Date.now(),
            });
            return next;
          });
          setLastUpdated(Date.now());
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeOrder?.id, fetchItems]);

  const rows = useMemo(() => {
    if (!activeOrder) return [];
    const slugs =
      activeOrder.directorySlugs.length > 0
        ? activeOrder.directorySlugs
        : Array.from(itemsBySlug.keys());
    return slugs.map((slug) => {
      const dir = DIRECTORY_BY_SLUG.get(slug);
      const item = itemsBySlug.get(slug);
      return {
        slug,
        name: dir?.name || slug,
        siteUrl: dir?.siteUrl,
        kindLabel: dir ? DIRECTORY_KIND_LABELS[dir.kind] : 'Directory',
        dr: dir?.dr ?? null,
        status: (item?.status ?? 'queued') as DirectorySubmissionItemStatus,
        liveUrl: item?.liveUrl,
        proofUrl: item?.proofUrl,
        note: item?.note,
        updatedAt: item?.updatedAt ?? activeOrder.createdAt,
        hasUpdate: Boolean(item),
      };
    });
  }, [activeOrder, itemsBySlug]);

  const counts = useMemo(() => {
    const c: Record<DirectorySubmissionItemStatus, number> = {
      queued: 0,
      submitted: 0,
      in_review: 0,
      live: 0,
      declined: 0,
    };
    for (const r of rows) c[r.status] += 1;
    return c;
  }, [rows]);

  const liveRows = useMemo(() => rows.filter((r) => r.status === 'live' || Boolean(r.liveUrl)), [rows]);
  const proofRows = useMemo(() => rows.filter((r) => Boolean(r.proofUrl)), [rows]);
  const doneCount = rows.length - counts.queued;
  const pct = rows.length > 0 ? Math.round((doneCount / rows.length) * 100) : 0;

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.kindLabel.toLowerCase().includes(q) ||
        (r.note && r.note.toLowerCase().includes(q))
      );
    });
  }, [rows, statusFilter, query]);

  const recentUpdates = useMemo(
    () =>
      rows
        .filter((r) => r.hasUpdate)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 6),
    [rows]
  );

  const orderSlugSet = useMemo(
    () => new Set(activeOrder?.directorySlugs ?? []),
    [activeOrder?.directorySlugs]
  );

  // Fetch live Ahrefs DR via /api/domain-rating when AHREFS_API_KEY is configured
  useEffect(() => {
    const productUrl = activeOrder?.productUrl;
    if (!productUrl) {
      setLiveDr({ loading: false, configured: false, dr: null, ahrefsRank: null });
      return;
    }
    let alive = true;
    const domain = hostOnly(productUrl);
    setLiveDr({ loading: true, configured: false, dr: null, ahrefsRank: null });
    fetch(`/api/domain-rating?domain=${encodeURIComponent(domain)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive) return;
        setLiveDr({
          loading: false,
          configured: Boolean(data?.configured),
          dr: typeof data?.dr === 'number' ? data.dr : null,
          ahrefsRank: typeof data?.ahrefsRank === 'number' ? data.ahrefsRank : null,
        });
      })
      .catch(() => {
        if (!alive) return;
        setLiveDr({ loading: false, configured: false, dr: null, ahrefsRank: null });
      });
    return () => {
      alive = false;
    };
  }, [activeOrder?.productUrl]);

  const libraryDirectories = useMemo(() => {
    const q = libQuery.trim().toLowerCase();
    const filtered = DIRECTORIES.filter((d) => {
      if (libLinkFilter !== 'all' && d.link !== libLinkFilter) return false;
      if (libPriceFilter !== 'all' && d.price !== libPriceFilter) return false;
      if (libKindFilter !== 'all' && d.kind !== libKindFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.siteUrl.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q)
      );
    });
    return filtered.sort((a, b) => {
      if (libSort === 'visits') return (b.monthlyVisits || 0) - (a.monthlyVisits || 0);
      if (libSort === 'name') return a.name.localeCompare(b.name);
      return b.dr - a.dr;
    });
  }, [libQuery, libLinkFilter, libPriceFilter, libKindFilter, libSort]);

  const handleExportLibraryCsv = () => {
    playSound('click', soundEnabled);
    const header = ['Name', 'Submit URL', 'Website', 'DR', 'Link Type', 'Pricing', 'Category', 'Monthly Visits', 'Requires Badge'];
    const escapeCsv = (val: string | number | boolean) =>
      `"${String(val ?? '').replace(/"/g, '""')}"`;
    const body = libraryDirectories.map((d) =>
      [
        d.name,
        d.submitUrl,
        d.siteUrl,
        d.dr,
        d.link,
        d.price,
        DIRECTORY_KIND_LABELS[d.kind],
        d.monthlyVisits || 0,
        d.requiresBadge ? 'Yes' : 'No',
      ]
        .map(escapeCsv)
        .join(',')
    );
    const blob = new Blob([[header.join(','), ...body].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `topsaas-directories-${libraryDirectories.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async (url: string) => {
    playSound('click', soundEnabled);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      window.setTimeout(() => setCopiedUrl((v) => (v === url ? null : v)), 1500);
    } catch {}
  };

  if (!authLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <Loader2 className="h-5 w-5 animate-spin text-neutral-400" />
      </div>
    );
  }

  // Signed-out gate: minimal, plain, private
  if (!normalizedEmail) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 py-12">
        <div className="w-full max-w-sm rounded-xl border border-neutral-200 bg-surface p-7">
          <TopSAASLogo className="h-5 w-auto" />
          <h1 className="mt-5 text-lg font-semibold tracking-tight text-neutral-950">
            Sign in to your submissions
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-neutral-500">
            Use the email address you entered at checkout to view your order status, screenshots, and live links.
          </p>
          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              onSignInRequest();
            }}
            className="mt-5 inline-flex h-9 w-full items-center justify-center rounded-lg bg-neutral-950 px-4 text-[13px] font-medium text-neutral-50 transition-colors hover:bg-neutral-800 cursor-pointer"
          >
            Sign in
          </button>
          <a
            href={dirSubHref}
            onClick={goMainSite('/directory-submission')}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to directory submission</span>
          </a>
        </div>
      </div>
    );
  }

  const sidebar = (
    <div className="flex h-full flex-col justify-between">
      <div className="p-3">
        <div className="flex items-center justify-between px-2 py-2">
          <a
            href={backHomeHref}
            onClick={goMainSite('/')}
            className="flex items-center gap-2 focus:outline-none"
          >
            <TopSAASLogo className="h-4.5 w-auto" />
          </a>
        </div>

        {orders.length > 1 && (
          <div className="mt-3 px-2">
            <label className="block text-[11px] font-medium text-neutral-400">
              Project
            </label>
            <select
              value={activeOrder?.id || ''}
              onChange={(e) => {
                setActiveOrderId(e.target.value);
                setStatusFilter('all');
                setMobileMenuOpen(false);
              }}
              className="mt-1 h-8 w-full rounded-md border border-neutral-200 bg-surface px-2 text-xs font-medium text-neutral-900 focus:border-neutral-400 focus:outline-none"
            >
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.productName || hostOnly(o.productUrl)}
                </option>
              ))}
            </select>
          </div>
        )}

        <nav aria-label="Dashboard navigation" className="mt-4 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.key;
            const count =
              item.key === 'directories'
                ? rows.length
                : item.key === 'library'
                  ? DIRECTORIES.length
                  : item.key === 'live'
                    ? liveRows.length
                    : item.key === 'screenshots'
                      ? proofRows.length
                      : null;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  setView(item.key);
                  setMobileMenuOpen(false);
                }}
                className={`flex h-8 w-full items-center justify-between rounded-md px-2 text-[13px] transition-colors cursor-pointer ${
                  active
                    ? 'bg-neutral-100 font-medium text-neutral-950'
                    : 'font-normal text-neutral-600 hover:bg-neutral-100/70 hover:text-neutral-950'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon className="h-3.5 w-3.5 text-neutral-500" />
                  <span>{item.label}</span>
                </span>
                {count !== null && (item.key === 'library' || rows.length > 0) && (
                  <span className="font-mono-num text-[11px] text-neutral-400">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-5 border-t border-neutral-200/80 pt-4">
          <a
            href={`${dirSubHref}#pricing`}
            onClick={goMainSite('/directory-submission')}
            className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-[13px] text-neutral-600 transition-colors hover:bg-neutral-100/70 hover:text-neutral-950"
          >
            <Plus className="h-3.5 w-3.5 text-neutral-500" />
            <span>New order</span>
          </a>
          <a
            href={backHomeHref}
            onClick={goMainSite('/')}
            className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-[13px] text-neutral-600 transition-colors hover:bg-neutral-100/70 hover:text-neutral-950"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-neutral-500" />
            <span>Back to TopSAAS</span>
          </a>
        </div>
      </div>

      <div className="border-t border-neutral-200/80 px-4 py-3">
        <p className="truncate text-xs font-medium text-neutral-800">{normalizedEmail}</p>
        <p className="text-[11px] text-neutral-400">
          {isAdmin ? 'Admin' : 'Client account'}
        </p>
      </div>
    </div>
  );

  const pageTitle = NAV_ITEMS.find((n) => n.key === view)?.label || 'Overview';

  return (
    <div className="flex min-h-screen bg-surface text-neutral-900">
      {/* Desktop sidebar */}
      <aside className="hidden w-56 shrink-0 border-r border-neutral-200 bg-surface lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebar}
      </aside>

      {/* Mobile sidebar drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-black/30" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] border-r border-neutral-200 bg-surface">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-3 rounded-md p-1 text-neutral-500 hover:bg-neutral-100"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-3 border-b border-neutral-200 bg-surface px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-neutral-200 text-neutral-600 lg:hidden"
            >
              <Menu className="h-3.5 w-3.5" />
            </button>
            <span className="truncate text-[13px] font-semibold text-neutral-950">{pageTitle}</span>
            {activeOrder && (
              <>
                <span className="hidden text-neutral-300 sm:inline">/</span>
                <span className="hidden truncate text-[13px] text-neutral-500 sm:inline">
                  {activeOrder.productName || hostOnly(activeOrder.productUrl)}
                </span>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {lastUpdated && (
              <span className="hidden text-[11px] text-neutral-400 sm:inline">
                Synced {formatRelative(lastUpdated)}
              </span>
            )}
            {activeOrder && (
              <button
                type="button"
                disabled={refreshing}
                onClick={() => {
                  playSound('click', soundEnabled);
                  setRefreshing(true);
                  fetchItems(activeOrder.id, false);
                }}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-neutral-200 bg-surface px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {accessDeniedOrder && (
            <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              That link belongs to a different account. Showing orders for {normalizedEmail}.
            </div>
          )}

          {loadingOrders ? (
            <div className="flex min-h-[280px] items-center justify-center gap-2 text-xs text-neutral-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading orders...</span>
            </div>
          ) : !activeOrder && view !== 'library' ? (
            <div className="rounded-xl border border-neutral-200 bg-surface px-6 py-12 text-center">
              <p className="text-sm font-semibold text-neutral-950">No orders found</p>
              <p className="mt-1 text-xs text-neutral-500">
                No directory submission orders are linked to {normalizedEmail}.
              </p>
              <a
                href={`${dirSubHref}#pricing`}
                onClick={goMainSite('/directory-submission')}
                className="mt-4 inline-flex h-8 items-center rounded-lg bg-neutral-950 px-3.5 text-xs font-medium text-neutral-50 hover:bg-neutral-800"
              >
                Place an order
              </a>
            </div>
          ) : (
            <div className="space-y-6">
              {/* ── OVERVIEW ── */}
              {view === 'overview' && (
                <>
                  {/* Clean flat header */}
                  <div className="flex flex-col gap-1 border-b border-neutral-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h1 className="text-xl font-semibold tracking-tight text-neutral-950">
                        {activeOrder.productName || hostOnly(activeOrder.productUrl)}
                      </h1>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500">
                        <a
                          href={activeOrder.productUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 hover:text-neutral-900 hover:underline"
                        >
                          {hostOnly(activeOrder.productUrl)}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <span>·</span>
                        <span>{formatPlanLabel(activeOrder)}</span>
                        <span>·</span>
                        <span>Ordered {formatDate(activeOrder.createdAt)}</span>
                      </div>
                    </div>
                    <span className="inline-flex w-fit items-center gap-1.5 rounded-md border border-neutral-200 px-2 py-0.5 text-[11px] font-medium text-neutral-700">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          activeOrder.status === 'paid' ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                      />
                      {activeOrder.status === 'paid' ? 'Paid' : 'Pending payment'}
                    </span>
                  </div>

                  {/* Flat 4-column metrics row */}
                  <div className="grid grid-cols-2 divide-neutral-200 overflow-hidden rounded-lg border border-neutral-200 sm:grid-cols-5 sm:divide-x">
                    {[
                      { label: 'Total', value: rows.length },
                      { label: 'Submitted / review', value: counts.submitted + counts.in_review },
                      { label: 'Live', value: counts.live },
                      { label: 'Queued', value: counts.queued },
                      {
                        label: 'Domain Rating',
                        value: liveDr.loading
                          ? '...'
                          : liveDr.dr !== null
                            ? liveDr.dr.toFixed(liveDr.dr % 1 === 0 ? 0 : 1)
                            : '-',
                      },
                    ].map((stat) => (
                      <div key={stat.label} className="bg-surface p-4">
                        <p className="text-xs text-neutral-500">{stat.label}</p>
                        <p className="mt-1 font-mono-num text-2xl font-semibold tracking-tight text-neutral-950">
                          {stat.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Minimal progress bar */}
                  <div className="rounded-lg border border-neutral-200 p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-neutral-700">Progress</span>
                      <span className="font-mono-num text-neutral-500">
                        {doneCount} of {rows.length} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                      <div
                        className="h-full rounded-full bg-neutral-900 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Two-column activity & live links */}
                  <div className="grid gap-5 lg:grid-cols-2">
                    <section className="rounded-lg border border-neutral-200">
                      <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-2.5">
                        <h2 className="text-xs font-semibold text-neutral-900">Recent updates</h2>
                        <button
                          type="button"
                          onClick={() => setView('directories')}
                          className="text-xs text-neutral-500 hover:text-neutral-950 cursor-pointer"
                        >
                          View all
                        </button>
                      </div>
                      {recentUpdates.length === 0 ? (
                        <p className="px-4 py-8 text-xs text-neutral-500">
                          No updates yet. New submissions appear here as they are filed.
                        </p>
                      ) : (
                        <ul className="divide-y divide-neutral-100">
                          {recentUpdates.map((item) => (
                            <li key={item.slug} className="flex items-start justify-between gap-3 px-4 py-2.5 text-xs">
                              <div className="min-w-0">
                                <p className="truncate font-medium text-neutral-900">{item.name}</p>
                                {item.note && (
                                  <p className="mt-0.5 truncate text-[11px] text-neutral-500">{item.note}</p>
                                )}
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <StatusBadge status={item.status} />
                                <span className="hidden text-[11px] text-neutral-400 sm:inline">
                                  {formatRelative(item.updatedAt)}
                                </span>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>

                    <section className="rounded-lg border border-neutral-200">
                      <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-2.5">
                        <h2 className="text-xs font-semibold text-neutral-900">Live links</h2>
                        <button
                          type="button"
                          onClick={() => setView('live')}
                          className="text-xs text-neutral-500 hover:text-neutral-950 cursor-pointer"
                        >
                          View all
                        </button>
                      </div>
                      {liveRows.length === 0 ? (
                        <p className="px-4 py-8 text-xs text-neutral-500">
                          Approved listings will appear here once directories publish them.
                        </p>
                      ) : (
                        <ul className="divide-y divide-neutral-100">
                          {liveRows.slice(0, 5).map((r) => (
                            <li key={r.slug} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                              <div className="flex min-w-0 items-center gap-2">
                                <Favicon url={r.siteUrl} name={r.name} />
                                <span className="truncate font-medium text-neutral-900">{r.name}</span>
                              </div>
                              {r.liveUrl ? (
                                <a
                                  href={r.liveUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex shrink-0 items-center gap-1 text-neutral-600 hover:text-neutral-950"
                                >
                                  <span>Open</span>
                                  <ArrowUpRight className="h-3 w-3" />
                                </a>
                              ) : (
                                <span className="text-neutral-400">Live</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  </div>
                </>
              )}

              {/* ── DIRECTORIES TABLE ── */}
              {view === 'directories' && (
                <section className="overflow-hidden rounded-lg border border-neutral-200">
                  <div className="flex flex-col gap-2.5 border-b border-neutral-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setStatusFilter('all')}
                        className={`rounded-md px-2 py-1 text-xs transition-colors cursor-pointer ${
                          statusFilter === 'all'
                            ? 'bg-neutral-100 font-medium text-neutral-950'
                            : 'text-neutral-500 hover:text-neutral-900'
                        }`}
                      >
                        All {rows.length}
                      </button>
                      {ALL_STATUSES.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setStatusFilter(s)}
                          className={`rounded-md px-2 py-1 text-xs transition-colors cursor-pointer ${
                            statusFilter === s
                              ? 'bg-neutral-100 font-medium text-neutral-950'
                              : 'text-neutral-500 hover:text-neutral-900'
                          }`}
                        >
                          {STATUS_META[s].label} {counts[s]}
                        </button>
                      ))}
                    </div>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search..."
                        className="h-7 w-full rounded-md border border-neutral-200 bg-surface pl-8 pr-2.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none sm:w-44"
                      />
                    </div>
                  </div>

                  {loadingItems ? (
                    <div className="flex items-center justify-center gap-2 py-12 text-xs text-neutral-500">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Loading...</span>
                    </div>
                  ) : filteredRows.length === 0 ? (
                    <p className="py-12 text-center text-xs text-neutral-500">
                      No matching directories.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[600px] text-left text-xs">
                        <thead className="border-b border-neutral-200 bg-neutral-100/40 text-[11px] font-medium text-neutral-500">
                          <tr>
                            <th className="px-4 py-2 font-medium">Directory</th>
                            <th className="px-4 py-2 font-medium">DR</th>
                            <th className="px-4 py-2 font-medium">Status</th>
                            <th className="px-4 py-2 font-medium">Note</th>
                            <th className="px-4 py-2 text-right font-medium">Links</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                          {filteredRows.map((r) => (
                            <tr key={r.slug} className="hover:bg-neutral-100/35">
                              <td className="px-4 py-2.5">
                                <div className="flex items-center gap-2.5">
                                  <Favicon url={r.siteUrl} name={r.name} />
                                  <div className="min-w-0">
                                    <p className="truncate font-medium text-neutral-950">{r.name}</p>
                                    <p className="text-[11px] text-neutral-400">{r.kindLabel}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-2.5 font-mono-num text-neutral-600">
                                {r.dr ?? '-'}
                              </td>
                              <td className="px-4 py-2.5">
                                <StatusBadge status={r.status} />
                              </td>
                              <td className="max-w-[220px] px-4 py-2.5 text-neutral-600">
                                <span className="line-clamp-1">{r.note || '-'}</span>
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                <div className="inline-flex items-center gap-3">
                                  {r.proofUrl && (
                                    <a
                                      href={r.proofUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-neutral-600 hover:text-neutral-950 hover:underline"
                                    >
                                      Proof
                                    </a>
                                  )}
                                  {r.liveUrl && (
                                    <a
                                      href={r.liveUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-0.5 font-medium text-neutral-900 hover:underline"
                                    >
                                      <span>Open</span>
                                      <ArrowUpRight className="h-3 w-3" />
                                    </a>
                                  )}
                                  {!r.proofUrl && !r.liveUrl && (
                                    <span className="text-neutral-300">-</span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {/* ── DIRECTORY LIST (FULL CATALOG) ── */}
              {view === 'library' && (
                <section className="overflow-hidden rounded-lg border border-neutral-200">
                  <div className="flex flex-col gap-3 border-b border-neutral-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-xs font-semibold text-neutral-950">
                        Submission directories ({libraryDirectories.length})
                      </h2>
                      <p className="mt-0.5 text-[11px] text-neutral-500">
                        Curated catalog of SaaS, startup, AI, and launch sites with DR, pricing, and direct submit links.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleExportLibraryCsv}
                      className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-neutral-200 bg-surface px-2.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                    >
                      <Download className="h-3 w-3" />
                      <span>Export CSV</span>
                    </button>
                  </div>

                  {/* Filters bar */}
                  <div className="flex flex-wrap items-center gap-2 border-b border-neutral-200 bg-neutral-100/35 px-4 py-2.5">
                    <div className="relative min-w-[180px] flex-1 sm:max-w-[240px]">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                      <input
                        type="text"
                        value={libQuery}
                        onChange={(e) => setLibQuery(e.target.value)}
                        placeholder="Search directories..."
                        className="h-7 w-full rounded-md border border-neutral-200 bg-surface pl-8 pr-2.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
                      />
                    </div>
                    <select
                      value={libLinkFilter}
                      onChange={(e) => setLibLinkFilter(e.target.value as typeof libLinkFilter)}
                      className="h-7 rounded-md border border-neutral-200 bg-surface px-2 text-xs text-neutral-700"
                    >
                      <option value="all">All link types</option>
                      <option value="dofollow">Dofollow</option>
                      <option value="nofollow">Nofollow</option>
                    </select>
                    <select
                      value={libPriceFilter}
                      onChange={(e) => setLibPriceFilter(e.target.value as typeof libPriceFilter)}
                      className="h-7 rounded-md border border-neutral-200 bg-surface px-2 text-xs text-neutral-700"
                    >
                      <option value="all">All pricing</option>
                      <option value="free">Free</option>
                      <option value="freemium">Freemium</option>
                      <option value="paid">Paid</option>
                    </select>
                    <select
                      value={libKindFilter}
                      onChange={(e) => setLibKindFilter(e.target.value as typeof libKindFilter)}
                      className="h-7 rounded-md border border-neutral-200 bg-surface px-2 text-xs text-neutral-700"
                    >
                      <option value="all">All categories</option>
                      <option value="saas">SaaS</option>
                      <option value="startup">Startup</option>
                      <option value="ai">AI</option>
                      <option value="launch">Launch</option>
                    </select>
                    <select
                      value={libSort}
                      onChange={(e) => setLibSort(e.target.value as typeof libSort)}
                      className="h-7 rounded-md border border-neutral-200 bg-surface px-2 text-xs text-neutral-700"
                    >
                      <option value="dr">Sort: DR</option>
                      <option value="visits">Sort: Traffic</option>
                      <option value="name">Sort: Name</option>
                    </select>
                  </div>

                  {libraryDirectories.length === 0 ? (
                    <p className="py-12 text-center text-xs text-neutral-500">
                      No directories match your filters.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[700px] text-left text-xs">
                        <thead className="border-b border-neutral-200 bg-neutral-100/40 text-[11px] font-medium text-neutral-500">
                          <tr>
                            <th className="px-4 py-2 font-medium">Directory</th>
                            <th className="px-4 py-2 font-medium">DR</th>
                            <th className="px-4 py-2 font-medium">Link</th>
                            <th className="px-4 py-2 font-medium">Price</th>
                            <th className="px-4 py-2 font-medium">Traffic</th>
                            <th className="px-4 py-2 text-right font-medium">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                          {libraryDirectories.map((d) => {
                            const inOrder = orderSlugSet.has(d.slug);
                            return (
                              <tr key={d.slug} className="hover:bg-neutral-100/35">
                                <td className="px-4 py-2.5">
                                  <div className="flex items-center gap-2.5">
                                    <Favicon url={d.siteUrl} name={d.name} />
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5">
                                        <p className="truncate font-medium text-neutral-950">{d.name}</p>
                                        {inOrder && (
                                          <span className="rounded bg-neutral-100 px-1.5 py-px text-[10px] font-medium text-neutral-600">
                                            In order
                                          </span>
                                        )}
                                      </div>
                                      <p className="truncate text-[11px] text-neutral-400">
                                        {hostOnly(d.siteUrl)} · {DIRECTORY_KIND_LABELS[d.kind]}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-2.5 font-mono-num font-medium text-neutral-900">
                                  {d.dr}
                                </td>
                                <td className="px-4 py-2.5 text-neutral-600">
                                  {DIRECTORY_LINK_LABELS[d.link]}
                                </td>
                                <td className="px-4 py-2.5 text-neutral-600">
                                  {DIRECTORY_PRICE_LABELS[d.price]}
                                </td>
                                <td className="px-4 py-2.5 font-mono-num text-neutral-600">
                                  {formatMonthlyVisits(d.monthlyVisits)}
                                </td>
                                <td className="px-4 py-2.5 text-right">
                                  <a
                                    href={d.submitUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-medium text-neutral-800 hover:text-neutral-950 hover:underline"
                                  >
                                    <span>Submit</span>
                                    <ArrowUpRight className="h-3 w-3" />
                                  </a>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {/* ── LIVE LINKS ── */}
              {view === 'live' && (
                <section className="rounded-lg border border-neutral-200">
                  <div className="border-b border-neutral-200 px-4 py-2.5">
                    <h2 className="text-xs font-semibold text-neutral-900">
                      Live links ({liveRows.length})
                    </h2>
                  </div>
                  {liveRows.length === 0 ? (
                    <p className="px-4 py-10 text-center text-xs text-neutral-500">
                      No live links yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-neutral-100">
                      {liveRows.map((r) => (
                        <li
                          key={r.slug}
                          className="flex flex-col gap-2 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Favicon url={r.siteUrl} name={r.name} />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-neutral-950">{r.name}</p>
                              <p className="truncate text-[11px] text-neutral-500">
                                {r.liveUrl || 'Marked live'}
                              </p>
                            </div>
                          </div>
                          {r.liveUrl && (
                            <div className="flex shrink-0 items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleCopy(r.liveUrl!)}
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-neutral-200 px-2.5 text-[11px] font-medium text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                              >
                                {copiedUrl === r.liveUrl ? (
                                  <Check className="h-3 w-3 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                <span>{copiedUrl === r.liveUrl ? 'Copied' : 'Copy'}</span>
                              </button>
                              <a
                                href={r.liveUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-neutral-200 px-2.5 text-[11px] font-medium text-neutral-900 hover:bg-neutral-100"
                              >
                                <span>Open</span>
                                <ArrowUpRight className="h-3 w-3" />
                              </a>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}

              {/* ── SCREENSHOTS ── */}
              {view === 'screenshots' && (
                <section className="rounded-lg border border-neutral-200">
                  <div className="border-b border-neutral-200 px-4 py-2.5">
                    <h2 className="text-xs font-semibold text-neutral-900">
                      Screenshots ({proofRows.length})
                    </h2>
                  </div>
                  {proofRows.length === 0 ? (
                    <p className="px-4 py-10 text-center text-xs text-neutral-500">
                      No screenshots uploaded yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-neutral-100">
                      {proofRows.map((r) => (
                        <li key={r.slug} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Favicon url={r.siteUrl} name={r.name} />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-neutral-950">{r.name}</p>
                              <p className="text-[11px] text-neutral-400">
                                {formatRelative(r.updatedAt)}
                              </p>
                            </div>
                          </div>
                          <a
                            href={r.proofUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-neutral-200 px-2.5 text-[11px] font-medium text-neutral-700 hover:bg-neutral-100"
                          >
                            <Camera className="h-3 w-3" />
                            <span>View</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}

              {/* ── ORDER DETAILS ── */}
              {view === 'order' && (
                <section className="overflow-hidden rounded-lg border border-neutral-200">
                  <div className="border-b border-neutral-200 px-4 py-2.5">
                    <h2 className="text-xs font-semibold text-neutral-900">Order details</h2>
                  </div>
                  <dl className="divide-y divide-neutral-100 text-xs">
                    {[
                      { label: 'Order ID', value: activeOrder.id, mono: true },
                      {
                        label: 'Status',
                        value: `${activeOrder.status === 'paid' ? 'Paid' : 'Pending payment'} ($${(
                          activeOrder.totalCents / 100
                        ).toFixed(0)})`,
                      },
                      { label: 'Plan', value: formatPlanLabel(activeOrder) },
                      { label: 'Product URL', value: activeOrder.productUrl, link: activeOrder.productUrl },
                      { label: 'Email', value: activeOrder.email },
                      { label: 'Date', value: formatDate(activeOrder.createdAt) },
                      { label: 'Tagline', value: activeOrder.tagline || '-' },
                      { label: 'Description', value: activeOrder.description || '-' },
                    ].map((row) => (
                      <div key={row.label} className="grid gap-1 px-4 py-3 sm:grid-cols-[160px_1fr]">
                        <dt className="text-neutral-500">{row.label}</dt>
                        <dd
                          className={`break-words text-neutral-900 ${
                            row.mono ? 'font-mono-num' : 'whitespace-pre-wrap'
                          }`}
                        >
                          {row.link ? (
                            <a
                              href={row.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 hover:underline"
                            >
                              {row.value}
                              <ExternalLink className="h-3 w-3 text-neutral-400" />
                            </a>
                          ) : (
                            row.value
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
