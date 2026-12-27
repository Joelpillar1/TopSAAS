import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BadgeCheck,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Globe,
  Linkedin,
  Loader2,
  Plus,
  Share2,
  Twitter,
  X,
} from 'lucide-react';
import { Product } from '../types';
import { supabase } from '../utils/supabase';
import { getWebsiteFavicon } from '../utils/logo';
import { getProductSlug } from '../utils/slug';

interface ProfileHeaderProps {
  displayName: string;
  username: string;
  bio: string;
  avatarSrc: string;
  coverUrl?: string;
  twitterUrl: string;
  linkedinUrl: string;
  websiteUrl: string;
  bookingUrl: string;
  joinedLabel: string;
  products: Product[];
  allProducts?: Product[];
  userId: string;
  userEmail?: string;
  onOpenCover?: () => void;
  onOpenSettings: () => void;
  onOpenSubmit: () => void;
}

const withProtocol = (url: string) => {
  const trimmed = url.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

const stripProtocol = (url: string) =>
  url.trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');

const xHandle = (url: string) => {
  const handle = url
    .trim()
    .replace(/^https?:\/\/(www\.)?(twitter\.com|x\.com)\//i, '')
    .replace(/^@/, '')
    .split(/[/?]/)[0];
  return handle ? `@${handle}` : '';
};

const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;

type ActivityKind = 'launch' | 'relaunch' | 'upvote' | 'comment';

interface ActivityEvent {
  id: string;
  ts: number;
  kind: ActivityKind;
  productName: string;
  productLogo?: string;
  productHref?: string;
}

interface ResolvedProduct {
  name: string;
  logo?: string;
  href: string;
}

const KIND_LABEL: Record<ActivityKind, string> = {
  launch: 'Launched',
  relaunch: 'Relaunched',
  upvote: 'Upvoted',
  comment: 'Commented on',
};

type ActivityView = 'day' | 'week' | 'month' | 'year';
const ACTIVITY_VIEWS: ActivityView[] = ['day', 'week', 'month', 'year'];

interface ActivityBucket {
  key: string;
  label: string;
  detailLabel: string;
  events: ActivityEvent[];
}

const LEVEL_CLASS = ['bg-neutral-100', 'bg-blue-100', 'bg-blue-200', 'bg-blue-400', 'bg-blue-600'];

const CELL = 13;
const GAP = 2;
const PITCH = CELL + GAP;
const PROJECT_START_MONTH = 10; // November (0-based month index)
const DAY_MS = 86400000;

const ProductLogoSquare: React.FC<{
  src?: string;
  name: string;
  className?: string;
  fontSize?: number;
}> = ({ src, name, className = 'h-full w-full', fontSize = 7 }) => {
  const [failed, setFailed] = useState(false);
  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';
  if (!src || failed) {
    return (
      <span
        className={`flex items-center justify-center bg-blue-gradient font-black text-white ${className}`}
        style={{ fontSize }}
      >
        {initial}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-surface ${className}`}
    />
  );
};

const ACTIVITY_CACHE_TTL_MS = 5 * 60 * 1000;
const ACTIVITY_CACHE_PREFIX = 'topsaas_profile_activity_v1:';
const activityMemoryCache = new Map<string, { fetchedAt: number; events: ActivityEvent[] }>();

function readActivityCache(userId?: string): { fetchedAt: number; events: ActivityEvent[] } | null {
  if (!userId) return null;
  const mem = activityMemoryCache.get(userId);
  if (mem) return mem;
  try {
    const raw = localStorage.getItem(`${ACTIVITY_CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { fetchedAt?: number; events?: ActivityEvent[] };
    if (typeof parsed?.fetchedAt === 'number' && Array.isArray(parsed?.events)) {
      const entry = { fetchedAt: parsed.fetchedAt, events: parsed.events };
      activityMemoryCache.set(userId, entry);
      return entry;
    }
  } catch {}
  return null;
}

function writeActivityCache(userId: string, events: ActivityEvent[]) {
  const entry = { fetchedAt: Date.now(), events };
  activityMemoryCache.set(userId, entry);
  try {
    localStorage.setItem(`${ACTIVITY_CACHE_PREFIX}${userId}`, JSON.stringify(entry));
  } catch {}
}

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({
  displayName,
  username,
  bio,
  avatarSrc,
  twitterUrl,
  linkedinUrl,
  websiteUrl,
  bookingUrl,
  joinedLabel,
  products,
  allProducts = [],
  userId,
  userEmail,
  onOpenSettings,
  onOpenSubmit,
}) => {
  const [copied, setCopied] = useState(false);
  const [interactionEvents, setInteractionEvents] = useState<ActivityEvent[]>(() => readActivityCache(userId)?.events ?? []);
  const [activityLoading, setActivityLoading] = useState(() => !readActivityCache(userId));
  const [hovered, setHovered] = useState<{ key: string; x: number; y: number } | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [view, setView] = useState<ActivityView>('day');
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleShare = () => {
    try {
      const url = `${window.location.origin}/profile?u=${encodeURIComponent(username || 'founder')}`;
      navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const totalUpvotes = products.reduce((sum, p) => sum + (p.upvotes ?? 0), 0);
  const totalClicks = products.reduce((sum, p) => sum + (p.clicks ?? 0), 0);
  const bestRank = products.reduce((min, p) => {
    const r = p.rank ?? 9999;
    return r > 0 && r < min ? r : min;
  }, 9999);

  // Resolve product info (name, logo, link) from directory data and the user's launches.
  const productIndex = useMemo(() => {
    const map = new Map<string, ResolvedProduct>();
    const add = (p: Product) => {
      const resolved: ResolvedProduct = {
        name: p.name,
        logo: p.logoUrl || getWebsiteFavicon(p.url),
        href: `/products/${encodeURIComponent(getProductSlug(p) || p.id)}`,
      };
      const bare = p.id.replace(/^prod-/, '');
      map.set(p.id, resolved);
      map.set(bare, resolved);
      map.set(`prod-${bare}`, resolved);
    };
    for (const p of allProducts) add(p);
    for (const p of products) add(p);
    return map;
  }, [allProducts, products]);

  const productIndexRef = useRef(productIndex);
  productIndexRef.current = productIndex;

  // Load dated interactions (upvotes + comments) for this user in the last year, cached for 5m.
  useEffect(() => {
    let active = true;
    if (!userId) {
      setActivityLoading(false);
      return;
    }

    const cached = readActivityCache(userId);
    if (cached) {
      setInteractionEvents(cached.events);
      setActivityLoading(false);
      if (Date.now() - cached.fetchedAt < ACTIVITY_CACHE_TTL_MS) {
        return;
      }
    } else {
      setActivityLoading(true);
    }

    const since = new Date(startTs).toISOString();

    const load = async () => {
      try {
        const [upvotesRes, commentsRes] = await Promise.all([
          supabase
            .from('upvotes')
            .select('product_id, created_at')
            .eq('user_id', userId)
            .gte('created_at', since)
            .order('created_at', { ascending: false })
            .limit(2000),
          userEmail
            ? supabase
                .from('comments')
                .select('product_id, created_at')
                .eq('user_email', userEmail)
                .gte('created_at', since)
                .order('created_at', { ascending: false })
                .limit(2000)
            : Promise.resolve({ data: null, error: null }),
        ]);

        const rows: { product_id?: string; created_at?: string | number; kind: ActivityKind }[] = [];
        if (!upvotesRes.error && Array.isArray(upvotesRes.data)) {
          for (const row of upvotesRes.data as { product_id?: string; created_at?: string | number }[]) {
            if (row.product_id && row.created_at) rows.push({ ...row, kind: 'upvote' });
          }
        }
        if (!commentsRes.error && Array.isArray(commentsRes.data)) {
          for (const row of commentsRes.data as { product_id?: string; created_at?: string | number }[]) {
            if (row.product_id && row.created_at) rows.push({ ...row, kind: 'comment' });
          }
        }

        const idx = productIndexRef.current;

        // Fetch any referenced products that are not in the loaded directory list.
        const missing = new Set<string>();
        for (const row of rows) {
          const pid = String(row.product_id);
          if (!idx.has(pid)) {
            missing.add(pid);
            const bare = pid.replace(/^prod-/, '');
            missing.add(bare);
            missing.add(`prod-${bare}`);
          }
        }
        const fetched = new Map<string, ResolvedProduct>();
        if (missing.size > 0) {
          try {
            const { data } = await supabase
              .from('products')
              .select('id, name, url, logo_url')
              .in('id', Array.from(missing).slice(0, 200));
            if (Array.isArray(data)) {
              for (const raw of data as { id?: string; name?: string; url?: string; logo_url?: string }[]) {
                if (!raw.id || !raw.name) continue;
                const resolved: ResolvedProduct = {
                  name: raw.name,
                  logo: raw.logo_url || (raw.url ? getWebsiteFavicon(raw.url) : undefined),
                  href: `/products/${encodeURIComponent(getProductSlug({ id: raw.id, name: raw.name }) || raw.id)}`,
                };
                const bare = raw.id.replace(/^prod-/, '');
                fetched.set(raw.id, resolved);
                fetched.set(bare, resolved);
                fetched.set(`prod-${bare}`, resolved);
              }
            }
          } catch {}
        }

        const events: ActivityEvent[] = [];
        for (const row of rows) {
          const pid = String(row.product_id);
          const ts =
            typeof row.created_at === 'number'
              ? row.created_at
              : new Date(String(row.created_at)).getTime();
          if (!Number.isFinite(ts) || ts <= 0) continue;
          const info = idx.get(pid) || fetched.get(pid);
          events.push({
            id: `${row.kind}-${pid}-${ts}`,
            ts,
            kind: row.kind,
            productName: info?.name || 'Startup',
            productLogo: info?.logo,
            productHref: info?.href,
          });
        }

        writeActivityCache(userId, events);
        if (active) setInteractionEvents(events);
      } catch {
        if (active && !cached) setInteractionEvents([]);
      } finally {
        if (active) setActivityLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [userId, userEmail]);

  // Own launches and relaunches are dated activity too.
  const allEvents = useMemo(() => {
    const events: ActivityEvent[] = [...interactionEvents];
    for (const p of products) {
      const info = productIndex.get(p.id);
      const base = {
        productName: info?.name || p.name,
        productLogo: info?.logo,
        productHref: info?.href,
      };
      if (p.createdAt) {
        events.push({
          id: `launch-${p.id}`,
          ts: p.createdAt,
          kind: 'launch',
          ...base,
        });
      }
      if (p.lastRelaunchedAt) {
        events.push({
          id: `relaunch-${p.id}-${p.lastRelaunchedAt}`,
          ts: p.lastRelaunchedAt,
          kind: 'relaunch',
          ...base,
        });
      }
    }
    return events;
  }, [interactionEvents, products, productIndex]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  // The project started in November, so the calendar starts there.
  const projectStart = new Date(today.getFullYear(), PROJECT_START_MONTH, 1);
  if (projectStart.getTime() > today.getTime()) {
    projectStart.setFullYear(projectStart.getFullYear() - 1);
  }
  const start = new Date(projectStart);
  start.setDate(projectStart.getDate() - projectStart.getDay());
  const startTs = start.getTime();
  const weekCount = Math.max(1, Math.ceil((today.getTime() - startTs + 1) / (7 * DAY_MS)));
  const endTs = today.getTime() + DAY_MS - 1;

  const eventsByDay = useMemo<Record<string, ActivityEvent[]>>(() => {
    const map: Record<string, ActivityEvent[]> = {};
    for (const ev of allEvents) {
      if (ev.ts < startTs || ev.ts > endTs) continue;
      const key = dayKey(new Date(ev.ts));
      (map[key] ??= []).push(ev);
    }
    for (const list of Object.values(map)) {
      list.sort((a, b) => b.ts - a.ts);
    }
    return map;
  }, [allEvents, startTs, endTs]);

  const dayLists = useMemo<ActivityEvent[][]>(
    () => Object.values(eventsByDay) as ActivityEvent[][],
    [eventsByDay]
  );

  const totalActivity = useMemo(
    () => dayLists.reduce((sum, list) => sum + list.length, 0),
    [dayLists]
  );

  const maxPerDay = useMemo(
    () => dayLists.reduce((max, list) => Math.max(max, list.length), 1),
    [dayLists]
  );

  const { weeks, monthLabels } = useMemo(() => {
    const result: {
      key: string;
      date: Date;
      future: boolean;
      events: ActivityEvent[];
      level: number;
      label: string;
    }[][] = [];
    const months: { index: number; label: string }[] = [];
    let lastMonth = -1;

    for (let w = 0; w < weekCount; w++) {
      const week: (typeof result)[number] = [];
      for (let d = 0; d < 7; d++) {
        const date = new Date(startTs);
        date.setDate(date.getDate() + w * 7 + d);
        const key = dayKey(date);
        const future = date.getTime() > today.getTime();
        const events = future ? [] : eventsByDay[key] || [];
        const count = events.length;
        const ratio = count / maxPerDay;
        const level = count === 0 ? 0 : ratio >= 0.75 ? 4 : ratio >= 0.5 ? 3 : ratio >= 0.25 ? 2 : 1;
        week.push({
          key,
          date,
          future,
          events,
          level,
          label: date.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }),
        });
      }
      const first = new Date(week[0].date);
      const month = first.getMonth();
      if (month !== lastMonth) {
        months.push({
          index: w,
          label: first.toLocaleDateString('en-US', { month: 'short' }),
        });
        lastMonth = month;
      }
      result.push(week);
    }
    return { weeks: result, monthLabels: months };
  }, [startTs, today.getTime(), weekCount, eventsByDay, maxPerDay]);

  const gridWidth = weekCount * CELL + (weekCount - 1) * GAP;

  // Buckets for the week, month, and year tabs.
  const buckets = useMemo<ActivityBucket[]>(() => {
    const inRange = (from: number, to: number) =>
      allEvents.filter((ev) => ev.ts >= from && ev.ts < to).sort((a, b) => b.ts - a.ts);

    if (view === 'day') {
      const dayEnd = new Date(today);
      dayEnd.setDate(today.getDate() + 1);
      return [
        {
          key: `day:${dayKey(today)}`,
          label: 'Today',
          detailLabel: `Today, ${today.toLocaleDateString('en-US', {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          })}`,
          events: inRange(today.getTime(), dayEnd.getTime()),
        },
      ];
    }

    if (view === 'week') {
      const weekStart = new Date(today);
      weekStart.setDate(today.getDate() - today.getDay());
      const list: ActivityBucket[] = [];
      const weeksSinceStart = Math.floor((weekStart.getTime() - startTs) / (7 * DAY_MS));
      const firstWeekOffset = Math.max(0, Math.min(11, weeksSinceStart));
      for (let i = firstWeekOffset; i >= 0; i--) {
        const ws = new Date(weekStart);
        ws.setDate(weekStart.getDate() - i * 7);
        const we = new Date(ws);
        we.setDate(ws.getDate() + 7);
        list.push({
          key: `week:${dayKey(ws)}`,
          label: ws.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          detailLabel: `Week of ${ws.toLocaleDateString('en-US', {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          })}`,
          events: inRange(ws.getTime(), we.getTime()),
        });
      }
      return list;
    }

    if (view === 'month') {
      const list: ActivityBucket[] = [];
      const monthsSinceStart =
        (today.getFullYear() - projectStart.getFullYear()) * 12 +
        (today.getMonth() - projectStart.getMonth());
      const firstMonthOffset = Math.max(0, Math.min(11, monthsSinceStart));
      for (let i = firstMonthOffset; i >= 0; i--) {
        const ms = new Date(today.getFullYear(), today.getMonth() - i, 1);
        const me = new Date(today.getFullYear(), today.getMonth() - i + 1, 1);
        list.push({
          key: `month:${ms.getFullYear()}-${String(ms.getMonth() + 1).padStart(2, '0')}`,
          label: ms.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
          detailLabel: ms.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
          events: inRange(ms.getTime(), me.getTime()),
        });
      }
      return list;
    }

    const years = new Set<number>([today.getFullYear()]);
    for (const ev of allEvents) years.add(new Date(ev.ts).getFullYear());
    return Array.from(years)
      .sort((a, b) => b - a)
      .map((year) => ({
        key: `year:${year}`,
        label: String(year),
        detailLabel: String(year),
        events: inRange(new Date(year, 0, 1).getTime(), new Date(year + 1, 0, 1).getTime()),
      }));
  }, [view, allEvents, today.getTime()]);

  const uniqueProductsFor = (events: ActivityEvent[]) => {
    const seen = new Set<string>();
    const result: { name: string; logo?: string }[] = [];
    for (const ev of events) {
      const id = `${ev.productName}|${ev.productLogo || ''}`;
      if (seen.has(id)) continue;
      seen.add(id);
      result.push({ name: ev.productName, logo: ev.productLogo });
    }
    return result;
  };

  const selectedInfo = useMemo(() => {
    if (!selectedKey) return null;
    if (!selectedKey.includes(':')) {
      const events = eventsByDay[selectedKey] || [];
      if (events.length === 0) return null;
      return {
        label: new Date(`${selectedKey}T00:00:00`).toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        }),
        events,
      };
    }
    const bucket = buckets.find((b) => b.key === selectedKey);
    if (!bucket || bucket.events.length === 0) return null;
    return { label: bucket.detailLabel, events: bucket.events };
  }, [selectedKey, eventsByDay, buckets]);

  const [showAllToday, setShowAllToday] = useState(false);

  const changeView = (next: ActivityView) => {
    setView(next);
    setSelectedKey(null);
    setHovered(null);
    setShowAllToday(false);
  };

  const renderBucketCard = (bucket: ActivityBucket) => {
    const count = bucket.events.length;
    const productList = uniqueProductsFor(bucket.events);
    const active = selectedKey === bucket.key;
    return (
      <button
        key={bucket.key}
        type="button"
        disabled={count === 0}
        aria-pressed={active}
        title={
          count > 0
            ? `${bucket.detailLabel}: ${count} activity`
            : `${bucket.detailLabel}: no activity`
        }
        onClick={() => setSelectedKey((prev) => (prev === bucket.key ? null : bucket.key))}
        className={`rounded-xl border p-2.5 text-left transition-colors ${
          count === 0
            ? 'border-neutral-100 bg-[#FAFAFB]'
            : active
              ? 'border-blue-500 bg-blue-50/50 cursor-pointer'
              : 'border-neutral-200 bg-surface hover:border-neutral-300 hover:bg-[#F6F7F9] cursor-pointer'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`truncate text-[11px] font-bold ${
              count > 0 ? 'text-neutral-900' : 'text-neutral-400'
            }`}
          >
            {bucket.label}
          </span>
          {count > 0 && (
            <span className="shrink-0 font-mono-num text-[10px] font-bold text-neutral-500">
              {count}
            </span>
          )}
        </div>
        <div className="mt-2 flex min-h-[20px] items-center gap-1">
          {productList.slice(0, 5).map((p, i) => (
            <span
              key={`${p.name}-${i}`}
              className="h-5 w-5 shrink-0 overflow-hidden rounded-md border border-neutral-200 bg-surface"
            >
              <ProductLogoSquare src={p.logo} name={p.name} fontSize={10} />
            </span>
          ))}
          {productList.length > 5 && (
            <span className="text-[10px] font-bold text-neutral-500">
              +{productList.length - 5}
            </span>
          )}
          {count === 0 && (
            <span className="text-[10px] font-medium text-neutral-400">No activity</span>
          )}
        </div>
      </button>
    );
  };

  const todayEvents = useMemo(() => {
    const dayEnd = new Date(today);
    dayEnd.setDate(today.getDate() + 1);
    return allEvents
      .filter((ev) => ev.ts >= today.getTime() && ev.ts < dayEnd.getTime())
      .sort((a, b) => b.ts - a.ts);
  }, [allEvents, today.getTime()]);

  const renderEventChip = (ev: ActivityEvent) => {
    const chip = (
      <>
        <span className="h-5 w-5 shrink-0 overflow-hidden rounded-[5px] border border-neutral-200 bg-surface">
          <ProductLogoSquare src={ev.productLogo} name={ev.productName} fontSize={10} />
        </span>
        <span className="text-xs text-neutral-500">{KIND_LABEL[ev.kind]}</span>
        <span className="text-xs font-bold text-neutral-900">{ev.productName}</span>
      </>
    );
    return ev.productHref ? (
      <a
        key={ev.id}
        href={ev.productHref}
        className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-surface py-1 pl-1 pr-2.5 transition-colors hover:border-neutral-300 hover:bg-neutral-50"
      >
        {chip}
      </a>
    ) : (
      <span
        key={ev.id}
        className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-surface py-1 pl-1 pr-2.5"
      >
        {chip}
      </span>
    );
  };

  const hoveredEvents = hovered ? eventsByDay[hovered.key] || [] : [];
  const hoveredLabel = hovered
    ? new Date(`${hovered.key}T00:00:00`).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : '';

  const showTooltip = (e: React.MouseEvent<HTMLElement> | React.FocusEvent<HTMLElement>, key: string) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(Math.max(rect.left + rect.width / 2, 140), window.innerWidth - 140);
    setHovered({ key, x, y: rect.top });
  };


  const links: { label: string; href: string; icon: React.ComponentType<{ className?: string }>; accent?: boolean }[] = [
    { label: stripProtocol(websiteUrl), href: withProtocol(websiteUrl), icon: Globe, accent: true },
    { label: xHandle(twitterUrl), href: withProtocol(twitterUrl), icon: Twitter },
    {
      label: linkedinUrl
        ? stripProtocol(linkedinUrl).replace(/^(www\.)?linkedin\.com\/in\//i, '').replace(/\/$/, '')
        : '',
      href: withProtocol(linkedinUrl),
      icon: Linkedin,
    },
    { label: bookingUrl ? 'Book a call' : '', href: withProtocol(bookingUrl), icon: Calendar },
  ].filter((link) => link.label && link.href && link.href !== 'https://');

  return (
    <div className="space-y-4">
      {/* Clean profile card */}
      <section className="overflow-hidden w-auto -mx-4 sm:mx-0 sm:w-full xl:w-auto rounded-none sm:rounded-2xl xl:rounded-none border-y sm:border border-neutral-200 xl:border-x-0 bg-surface shadow-none sm:shadow-xs xl:shadow-none xl:-mx-5 xl:px-5">
        <div className="p-4 sm:p-6">
          {/* Avatar + Identity + Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative shrink-0">
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={displayName || 'Profile photo'}
                    className="h-20 w-20 sm:h-24 sm:w-24 rounded-full object-cover ring-2 ring-neutral-100 shadow-sm bg-surface"
                  />
                ) : (
                  <div className="flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-full bg-blue-gradient text-2xl sm:text-3xl font-black text-white ring-2 ring-neutral-100 shadow-sm">
                    {(displayName?.[0] || 'U').toUpperCase()}
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="truncate text-xl sm:text-2xl font-black tracking-tight text-neutral-950">
                    {displayName || 'User'}
                  </h1>
                  <BadgeCheck className="h-4 w-4 shrink-0 text-blue-gradient" aria-label="Verified founder" />
                </div>
                <p className="mt-0.5 text-sm text-neutral-500">@{username || 'founder'}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenSubmit}
                className="btn-primary inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Launch</span>
              </button>
              <button
                type="button"
                onClick={handleShare}
                aria-label="Share profile"
                title="Copy profile link"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-surface text-neutral-600 hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-950 transition-all cursor-pointer"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center rounded-full border border-neutral-200 bg-surface px-4 py-1.5 text-xs font-bold text-neutral-800 hover:border-neutral-300 hover:bg-neutral-50 transition-all cursor-pointer"
              >
                Edit profile
              </button>
            </div>
          </div>

          {/* Bio & Links */}
          {(bio.trim() || links.length > 0) && (
            <div className="mt-4">
              {bio.trim() && (
                <p className="max-w-2xl text-sm leading-relaxed text-neutral-700">{bio}</p>
              )}

              {links.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                  {links.map((link) => (
                    <a
                      key={link.label}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1.5 font-semibold transition-colors ${
                        link.accent
                          ? 'text-blue-gradient hover:underline'
                          : 'text-neutral-600 hover:text-neutral-950'
                      }`}
                    >
                      <link.icon className="h-3.5 w-3.5" />
                      <span className="max-w-[200px] truncate">{link.label}</span>
                    </a>
                  ))}
                  <span className="inline-flex items-center gap-1.5 text-neutral-500 font-medium">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Joined {joinedLabel}</span>
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Stats */}
          <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-neutral-500">
            <span>
              <strong className="font-bold text-neutral-950 font-mono-num">{products.length}</strong>{' '}
              Launches
            </span>
            <span>
              <strong className="font-bold text-neutral-950 font-mono-num">
                {totalUpvotes.toLocaleString()}
              </strong>{' '}
              Upvotes
            </span>
            <span>
              <strong className="font-bold text-neutral-950 font-mono-num">
                {totalClicks.toLocaleString()}
              </strong>{' '}
              Clicks
            </span>
            {bestRank > 0 && bestRank < 9999 && (
              <span>
                <strong className="font-bold text-neutral-950 font-mono-num">
                  #{bestRank}
                </strong>{' '}
                Best Rank
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Activity calendar, GitHub-style */}
      <section className="w-auto -mx-4 sm:mx-0 sm:w-full xl:w-auto rounded-none sm:rounded-2xl xl:rounded-none border-y sm:border border-neutral-200 xl:border-x-0 bg-surface p-4 sm:p-5 xl:px-6 shadow-none sm:shadow-xs xl:shadow-none xl:-mx-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-neutral-950">
              {activityLoading && totalActivity === 0
                ? 'Loading activity…'
                : view === 'day'
                  ? todayEvents.length > 0
                    ? `${todayEvents.length} activity today`
                    : 'No activity today'
                  : totalActivity > 0
                    ? `${totalActivity.toLocaleString()} activity since November`
                    : 'No activity since November'}
            </h2>
            {activityLoading && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-400" aria-hidden="true" />
            )}
          </div>
          <div
            role="tablist"
            aria-label="Activity view"
            className="inline-flex items-center gap-0.5 rounded-full border border-neutral-200 bg-[#F6F7F9] p-0.5"
          >
            {ACTIVITY_VIEWS.map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                onClick={() => changeView(v)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold capitalize transition-colors cursor-pointer ${
                  view === v
                    ? 'border border-neutral-200 bg-surface text-neutral-950 shadow-2xs'
                    : 'border border-transparent text-neutral-500 hover:text-neutral-900'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        {view === 'day' && (
          <div className="mt-3 rounded-xl border border-neutral-200 bg-[#F6F7F9] p-3">
            {todayEvents.length > 0 ? (
              <>
                {/* Desktop / tablet: show all chips */}
                <div className="hidden sm:flex flex-wrap gap-2">{todayEvents.map(renderEventChip)}</div>

                {/* Mobile: truncate after 5 items with bottom fade + expand button */}
                <div className="sm:hidden">
                  {todayEvents.length > 5 && !showAllToday ? (
                    <div className="relative">
                      <div className="flex flex-wrap gap-2 pb-7">
                        {todayEvents.slice(0, 5).map(renderEventChip)}
                      </div>
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-center bg-gradient-to-t from-[#F6F7F9] via-[#F6F7F9]/90 to-transparent pt-10 pb-0.5">
                        <button
                          type="button"
                          onClick={() => setShowAllToday(true)}
                          className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-surface px-3.5 py-1.5 text-[11px] font-bold text-neutral-800 shadow-xs hover:border-neutral-300 hover:bg-neutral-50 transition-colors cursor-pointer"
                        >
                          <span>Show {todayEvents.length - 5} more</span>
                          <ChevronDown className="h-3.5 w-3.5 text-neutral-500" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap gap-2">{todayEvents.map(renderEventChip)}</div>
                      {todayEvents.length > 5 && (
                        <div className="mt-3 flex justify-center">
                          <button
                            type="button"
                            onClick={() => setShowAllToday(false)}
                            className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-surface px-3.5 py-1.5 text-[11px] font-bold text-neutral-700 shadow-xs hover:border-neutral-300 hover:bg-neutral-50 transition-colors cursor-pointer"
                          >
                            <span>Show less</span>
                            <ChevronUp className="h-3.5 w-3.5 text-neutral-500" />
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </>
            ) : (
              <p className="text-xs font-medium text-neutral-500">
                No activity yet today. Upvotes, comments, and launches will show here.
              </p>
            )}
          </div>
        )}

        {view === 'year' && (
        <div ref={scrollRef} className="mt-4 overflow-x-auto pb-1">
          <div className="inline-flex flex-col" style={{ minWidth: gridWidth }}>
            {/* Month labels, aligned to their week column */}
            <div className="relative mb-1.5 h-4" style={{ width: gridWidth }}>
              {monthLabels.map((m) => (
                <span
                  key={`${m.label}-${m.index}`}
                  className={`absolute top-0 text-[10px] font-medium leading-4 text-neutral-400 ${
                    m.index === 0 ? '' : 'pl-1'
                  }`}
                  style={m.index === 0 ? { left: 0 } : { left: m.index * PITCH }}
                >
                  {m.label}
                </span>
              ))}
            </div>

            {/* Grid: one column per week since the project start, each with 7 day cells */}
            <div className="flex" style={{ gap: GAP }}>
              {weeks.map((week, wi) => (
                <div key={wi} className="flex flex-col" style={{ gap: GAP }}>
                  {week.map((cell) => {
                    const hasActivity = cell.events.length > 0;
                    const selected = selectedKey === cell.key;
                    if (!hasActivity) {
                      return (
                        <div
                          key={cell.key}
                          aria-hidden="true"
                          title={cell.future ? undefined : `${cell.label}: no activity`}
                          className={`rounded-[3px] ${cell.future ? 'bg-transparent' : 'bg-neutral-100'}`}
                          style={{ height: CELL, width: CELL }}
                        />
                      );
                    }
                    const lead = cell.events[0];
                    return (
                      <button
                        key={cell.key}
                        type="button"
                        aria-label={`${cell.label}: ${cell.events.length} activity`}
                        aria-pressed={selected}
                        onMouseEnter={(e) => showTooltip(e, cell.key)}
                        onMouseLeave={() => setHovered(null)}
                        onFocus={(e) => showTooltip(e, cell.key)}
                        onBlur={() => setHovered(null)}
                        onClick={() => setSelectedKey((prev) => (prev === cell.key ? null : cell.key))}
                        className={`relative flex items-center justify-center rounded-[3px] cursor-pointer transition-transform hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                          LEVEL_CLASS[cell.level]
                        } ${selected ? 'ring-2 ring-blue-600 ring-offset-1' : ''}`}
                        style={{ height: CELL, width: CELL }}
                      >
                        <ProductLogoSquare
                          src={lead.productLogo}
                          name={lead.productName}
                          className="h-[10px] w-[10px] rounded-[2px]"
                          fontSize={7}
                        />
                        {cell.events.length > 1 && (
                          <span className="absolute -right-[3px] -top-[3px] flex h-[7px] min-w-[7px] items-center justify-center rounded-full bg-ink-950 px-[1px] text-[6px] font-bold leading-none text-white">
                            {cell.events.length > 9 ? '9' : cell.events.length}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Legend, right-aligned under the grid */}
            <div
              className="mt-2 flex items-center justify-end gap-1 text-[10px] font-medium text-neutral-400"
              style={{ width: gridWidth }}
            >
              <span className="mr-0.5">Less</span>
              {LEVEL_CLASS.map((cls) => (
                <span
                  key={cls}
                  className={`rounded-[3px] ${cls}`}
                  style={{ height: CELL, width: CELL }}
                />
              ))}
              <span className="ml-0.5">More</span>
            </div>
          </div>
        </div>
        )}

        {(view === 'week' || view === 'month') && (
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {buckets.map(renderBucketCard)}
          </div>
        )}

        {/* Selected activity detail panel */}
        {selectedInfo && (
          <div className="mt-3 rounded-xl border border-neutral-200 bg-[#F6F7F9] p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-neutral-950">
                {selectedInfo.label} · {selectedInfo.events.length} activity
              </p>
              <button
                type="button"
                aria-label="Close activity details"
                onClick={() => setSelectedKey(null)}
                className="flex h-5 w-5 items-center justify-center rounded-full text-neutral-500 hover:bg-surface hover:text-neutral-950 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {selectedInfo.events.map(renderEventChip)}
            </div>
          </div>
        )}

        {/* Hover tooltip */}
        {view === 'year' &&
          hovered &&
          hoveredEvents.length > 0 &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              className="pointer-events-none fixed z-[100] w-max max-w-[260px] rounded-xl border border-neutral-200 bg-surface px-2.5 py-2 shadow-lg"
              style={{ left: hovered.x, top: hovered.y - 8, transform: 'translate(-50%, -100%)' }}
            >
              <p className="text-[11px] font-bold text-neutral-950">
                {hoveredEvents.length} activity · {hoveredLabel}
              </p>
              <div className="mt-1.5 space-y-1">
                {hoveredEvents.slice(0, 5).map((ev) => (
                  <div key={ev.id} className="flex items-center gap-1.5">
                    <span className="h-4 w-4 shrink-0 overflow-hidden rounded-[4px] border border-neutral-200 bg-surface">
                      <ProductLogoSquare src={ev.productLogo} name={ev.productName} fontSize={9} />
                    </span>
                    <span className="text-[11px] text-neutral-600">
                      {KIND_LABEL[ev.kind]} <span className="font-semibold text-neutral-900">{ev.productName}</span>
                    </span>
                  </div>
                ))}
                {hoveredEvents.length > 5 && (
                  <p className="text-[10px] font-medium text-neutral-500">
                    +{hoveredEvents.length - 5} more — click to see all
                  </p>
                )}
              </div>
            </div>,
            document.body
          )}
      </section>
    </div>
  );
};
