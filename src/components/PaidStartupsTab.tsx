import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  ExternalLink,
  Mail,
  Megaphone,
  Power,
  Rocket,
  Search,
  Sparkles,
  Trash2,
  AlertTriangle,
  X,
} from 'lucide-react';
import {
  PaidOrder,
  PaidOrderCategory,
  Product,
  Sponsor,
  WebsiteSubmission,
} from '../types';
import { ProductLogo } from './ProductLogo';
import { getWebsiteFavicon } from '../utils/logo';
import { getCountdown } from '../utils/countdown';
import { playSound } from '../utils/sound';
import { publishedProductId } from '../utils/db';

interface PaidStartupsTabProps {
  products: Product[];
  submissions: WebsiteSubmission[];
  sponsors: Sponsor[];
  paidOrders: PaidOrder[];
  featuredProductIds: string[];
  featuredExpiresAt?: number | null;
  soundEnabled: boolean;
  onSetFeaturedProducts?: (productIds: string[], mode?: 'active' | 'default' | 'empty') => void;
  onSetFeatured: (productId: string | null) => void;
  onToggleVerified?: (id: string, verified: boolean) => void;
  onToggleAutoRelaunch?: (id: string, enabled: boolean) => void;
  onAcceptSubmission: (submission: WebsiteSubmission) => void;
  onDeleteSubmission: (submissionId: string) => void;
  onDelistProduct: (productId: string) => void;
  onPauseSponsor: (sponsorId: string) => Promise<void> | void;
  onUpdateSponsor: (sponsor: Sponsor) => Promise<void> | void;
  onEndSponsor: (sponsorId: string) => Promise<void> | void;
  onUpdatePaidOrderStatus: (orderId: string, status: 'active' | 'paused' | 'ended') => Promise<void> | void;
  onDeletePaidOrder: (orderId: string) => Promise<void> | void;
  onInspectSubmission?: (sub: WebsiteSubmission) => void;
}

type CategoryFilter = 'all' | 'one_off' | 'featured' | 'sponsor' | 'relaunch';
type StatusFilter = 'all' | 'on' | 'off';

interface UnifiedPaidRow {
  rowKey: string;
  category: Exclude<PaidOrderCategory, 'other'>;
  name: string;
  url: string;
  logoUrl?: string;
  tagline?: string;
  email?: string;
  planLabel: string;
  isOn: boolean;
  statusLabel: string;
  expiresAt?: number;
  createdAt: number;
  isPendingSubmission: boolean;
  alsoFeaturedAccidentally: boolean;
  product?: Product;
  submission?: WebsiteSubmission;
  sponsor?: Sponsor;
  order?: PaidOrder;
  targetId?: string;
}

const stripPrefix = (id?: string) => (id ? id.replace(/^prod-/, '') : '');

const idsMatch = (a?: string, b?: string) => {
  if (!a || !b) return false;
  return a === b || stripPrefix(a) === stripPrefix(b);
};

const formatCleanDomain = (url?: string) => {
  if (!url) return '';
  return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
};

const formatPlanLabel = (category: UnifiedPaidRow['category'], rawPlan?: string, durationDays?: number) => {
  const p = String(rawPlan || '').toLowerCase();
  if (category === 'one_off') return 'One-Off Verified ($9)';
  if (category === 'relaunch') return 'Weekly Relaunch ($5/wk)';
  if (category === 'featured') {
    if (p.includes('1wk') || durationDays === 7) return 'Featured (1 Week · $15)';
    if (p.includes('1mo') || durationDays === 30) return 'Featured (1 Month · $39)';
    return 'Featured Spotlight';
  }
  if (p === 'saas_ideas_monthly' || p.includes('ideas')) return 'SaaS Ideas Sponsor ($99/mo)';
  if (p === '1yr' || durationDays === 365) return 'Partner Sponsor (1 Year · $199)';
  if (p === '3mo' || durationDays === 90) return 'Sponsor (3 Months · $69)';
  if (p.includes('1wk') || p === 'paid' || durationDays === 7) return 'Sidebar Sponsor (1 Week · $10)';
  if (p.includes('1mo') || durationDays === 30) return 'Sidebar Sponsor (1 Month · $29)';
  return 'Sidebar Sponsor';
};

const CATEGORY_BADGES: Record<
  UnifiedPaidRow['category'],
  { label: string; className: string; icon: React.FC<{ className?: string }> }
> = {
  one_off: {
    label: 'One-Off',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: BadgeCheck,
  },
  featured: {
    label: 'Featured',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: Crown,
  },
  sponsor: {
    label: 'Sponsored',
    className: 'bg-blue-50 text-blue-gradient border-blue-200',
    icon: Megaphone,
  },
  relaunch: {
    label: 'Auto-Relaunch',
    className: 'bg-violet-50 text-violet-700 border-violet-200',
    icon: Rocket,
  },
};

export const PaidStartupsTab: React.FC<PaidStartupsTabProps> = ({
  products,
  submissions,
  sponsors,
  paidOrders,
  featuredProductIds,
  featuredExpiresAt,
  soundEnabled,
  onSetFeaturedProducts,
  onSetFeatured,
  onToggleVerified,
  onToggleAutoRelaunch,
  onAcceptSubmission,
  onDeleteSubmission,
  onDelistProduct,
  onPauseSponsor,
  onUpdateSponsor,
  onEndSponsor,
  onUpdatePaidOrderStatus,
  onDeletePaidOrder,
  onInspectSubmission,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<UnifiedPaidRow | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const now = Date.now();

  const findProductById = (id?: string) =>
    id ? products.find((p) => idsMatch(p.id, id)) : undefined;

  const findSubmissionById = (id?: string) =>
    id ? submissions.find((s) => idsMatch(s.id, id)) : undefined;

  const isFeaturedActiveForId = (id?: string) =>
    Boolean(id && featuredProductIds.some((fid) => idsMatch(fid, id)));

  const removeFromFeaturedById = (id: string) => {
    const nextIds = featuredProductIds.filter((fid) => !idsMatch(fid, id));
    const nextMode = nextIds.length === 0 ? 'default' : 'active';
    if (onSetFeaturedProducts) {
      onSetFeaturedProducts(nextIds, nextMode);
    } else {
      onSetFeatured(nextIds[0] || null);
    }
  };

  const addToFeaturedById = (id: string) => {
    if (isFeaturedActiveForId(id)) return;
    const nextIds = [id, ...featuredProductIds];
    if (onSetFeaturedProducts) {
      onSetFeaturedProducts(nextIds, 'active');
    } else {
      onSetFeatured(id);
    }
  };

  // Build unified paid rows across One-Off ($9), Featured, Sponsored, and Auto-Relaunch
  const allRows: UnifiedPaidRow[] = useMemo(() => {
    const rows: UnifiedPaidRow[] = [];
    const seenKeys = new Set<string>();

    const activeOrders = paidOrders.filter((o) => o.status !== 'ended');

    // 1. Track explicit Whop / ledger orders first (ensures even off/paused/unmatched orders remain manageable)
    for (const order of activeOrders) {
      const cat: UnifiedPaidRow['category'] =
        order.placementCategory === 'other' ? 'one_off' : order.placementCategory;

      const matchedSub = findSubmissionById(order.productId) ||
        (order.productName ? submissions.find((s) => s.name.toLowerCase() === order.productName!.toLowerCase()) : undefined);
      const matchedProd = findProductById(order.productId) ||
        (matchedSub ? findProductById(publishedProductId(matchedSub.id)) : undefined) ||
        (order.productName ? products.find((p) => p.name.toLowerCase() === order.productName!.toLowerCase()) : undefined);
      const matchedSponsor =
        (order.sponsorId ? sponsors.find((s) => s.id === order.sponsorId) : undefined) ||
        (order.productId ? sponsors.find((s) => idsMatch(s.productId, order.productId) && s.status !== 'ended') : undefined);

      const targetId = matchedProd?.id || matchedSub?.id || order.productId;
      const dedupeKey = `${cat}:${stripPrefix(targetId) || matchedSponsor?.id || order.id}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      let isOn = order.status === 'active';
      let statusLabel = isOn ? 'Active' : 'Paused';
      let expiresAt: number | undefined;

      if (cat === 'one_off') {
        const verifiedState = matchedProd?.verified ?? matchedSub?.verified ?? true;
        isOn = order.status === 'active' && verifiedState;
        statusLabel = !isOn
          ? 'Off / Unverified'
          : matchedSub && matchedSub.status !== 'approved'
            ? 'Paid · Pending Approval'
            : 'Verified Live';
      } else if (cat === 'featured') {
        isOn = order.status === 'active' && isFeaturedActiveForId(targetId);
        expiresAt = featuredExpiresAt || undefined;
        statusLabel = isOn ? 'Featured On' : 'Off';
      } else if (cat === 'sponsor') {
        if (matchedSponsor) {
          isOn = matchedSponsor.status === 'active' && matchedSponsor.expiresAt > now;
          expiresAt = matchedSponsor.expiresAt;
          statusLabel =
            matchedSponsor.status === 'paused'
              ? 'Paused'
              : matchedSponsor.expiresAt <= now
                ? 'Expired'
                : 'Active';
        }
      } else if (cat === 'relaunch') {
        const relaunchState = Boolean(
          matchedProd?.autoRelaunchPaid ||
          matchedProd?.autoRelaunch ||
          matchedSub?.autoRelaunchPaid ||
          matchedSub?.autoRelaunch
        );
        isOn = order.status === 'active' && relaunchState;
        statusLabel = isOn ? 'Relaunch On' : 'Off';
      }

      const name = matchedProd?.name || matchedSub?.name || matchedSponsor?.name || order.productName || 'Paid Startup';
      const url = matchedProd?.url || matchedSub?.url || matchedSponsor?.url || order.productUrl || '';

      rows.push({
        rowKey: dedupeKey,
        category: cat,
        name,
        url,
        logoUrl: matchedProd?.logoUrl || matchedSub?.logoUrl || matchedSponsor?.logoUrl,
        tagline: matchedProd?.tagline || matchedSub?.tagline || matchedSponsor?.tagline,
        email: order.customerEmail || matchedSponsor?.contactEmail || matchedSub?.backerEmail,
        planLabel: formatPlanLabel(cat, order.planType, order.durationDays),
        isOn,
        statusLabel,
        expiresAt,
        createdAt: order.createdAt,
        isPendingSubmission: Boolean(matchedSub && matchedSub.status !== 'approved' && !matchedProd),
        alsoFeaturedAccidentally: cat === 'one_off' && isFeaturedActiveForId(targetId),
        product: matchedProd,
        submission: matchedSub,
        sponsor: matchedSponsor,
        order,
        targetId,
      });
    }

    // 2. Active Featured items from site_settings (covers manual featured or items not in sponsor_orders)
    for (const fid of featuredProductIds) {
      if (fid === 'default' || fid.startsWith('default_banner_') || fid === 'empty') continue;
      const prod = findProductById(fid);
      const sub = findSubmissionById(fid);
      const targetId = prod?.id || sub?.id || fid;
      const dedupeKey = `featured:${stripPrefix(targetId)}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      rows.push({
        rowKey: dedupeKey,
        category: 'featured',
        name: prod?.name || sub?.name || `Featured (${fid})`,
        url: prod?.url || sub?.url || '',
        logoUrl: prod?.logoUrl || sub?.logoUrl,
        tagline: prod?.tagline || sub?.tagline,
        email: prod?.sponsorContactEmail || sub?.backerEmail,
        planLabel: 'Featured Spotlight',
        isOn: true,
        statusLabel: sub && !prod ? 'Featured (Unapproved Sub)' : 'Featured On',
        expiresAt: featuredExpiresAt || undefined,
        createdAt: prod?.createdAt || sub?.submittedAt || now,
        isPendingSubmission: Boolean(sub && sub.status !== 'approved' && !prod),
        alsoFeaturedAccidentally: false,
        product: prod,
        submission: sub,
        targetId,
      });
    }

    // 3. Paid Sponsors from `sponsors` table (excludes free trials unless sourced via Whop)
    for (const sp of sponsors) {
      if (sp.status === 'ended') continue;
      if (sp.tier === 'trial' && sp.source !== 'whop') continue;

      const linkedProd = findProductById(sp.productId);
      const dedupeKey = `sponsor:${stripPrefix(sp.productId) || sp.id}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const isOn = sp.status === 'active' && sp.expiresAt > now;
      rows.push({
        rowKey: dedupeKey,
        category: 'sponsor',
        name: sp.name,
        url: sp.url,
        logoUrl: sp.logoUrl || linkedProd?.logoUrl,
        tagline: sp.tagline || linkedProd?.tagline,
        email: sp.contactEmail,
        planLabel: formatPlanLabel('sponsor', sp.planType || sp.tier),
        isOn,
        statusLabel:
          sp.status === 'paused'
            ? 'Paused'
            : sp.expiresAt <= now
              ? 'Expired'
              : 'Active',
        expiresAt: sp.expiresAt,
        createdAt: sp.createdAt || sp.startedAt,
        isPendingSubmission: false,
        alsoFeaturedAccidentally: false,
        product: linkedProd,
        sponsor: sp,
        targetId: sp.productId || sp.id,
      });
    }

    // 4. Verified One-Off listings / submissions not yet represented in orders
    for (const sub of submissions) {
      if (!sub.verified) continue;
      const prod = findProductById(publishedProductId(sub.id)) || findProductById(sub.id);
      const targetId = prod?.id || sub.id;
      const dedupeKey = `one_off:${stripPrefix(targetId)}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      rows.push({
        rowKey: dedupeKey,
        category: 'one_off',
        name: prod?.name || sub.name,
        url: prod?.url || sub.url,
        logoUrl: prod?.logoUrl || sub.logoUrl,
        tagline: prod?.tagline || sub.tagline,
        email: sub.backerEmail,
        planLabel: 'One-Off Verified ($9)',
        isOn: Boolean(prod?.verified ?? sub.verified),
        statusLabel: sub.status === 'approved' ? 'Verified Live' : 'Paid · Pending Approval',
        createdAt: sub.submittedAt,
        isPendingSubmission: sub.status !== 'approved',
        alsoFeaturedAccidentally: isFeaturedActiveForId(targetId),
        product: prod,
        submission: sub,
        targetId,
      });
    }

    for (const prod of products) {
      if (!prod.verified) continue;
      const dedupeKey = `one_off:${stripPrefix(prod.id)}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      const sub = findSubmissionById(prod.id);

      rows.push({
        rowKey: dedupeKey,
        category: 'one_off',
        name: prod.name,
        url: prod.url,
        logoUrl: prod.logoUrl,
        tagline: prod.tagline,
        email: sub?.backerEmail || prod.sponsorContactEmail,
        planLabel: 'One-Off Verified ($9)',
        isOn: Boolean(prod.verified),
        statusLabel: 'Verified Live',
        createdAt: prod.createdAt,
        isPendingSubmission: false,
        alsoFeaturedAccidentally: isFeaturedActiveForId(prod.id),
        product: prod,
        submission: sub,
        targetId: prod.id,
      });
    }

    // 5. Auto-Relaunch ($5/wk) subscribers from submissions / products
    for (const sub of submissions) {
      if (!sub.autoRelaunch && !sub.autoRelaunchPaid) continue;
      const prod = findProductById(publishedProductId(sub.id)) || findProductById(sub.id);
      const targetId = prod?.id || sub.id;
      const dedupeKey = `relaunch:${stripPrefix(targetId)}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const isOn = Boolean(prod?.autoRelaunchPaid ?? prod?.autoRelaunch ?? sub.autoRelaunchPaid ?? sub.autoRelaunch);
      rows.push({
        rowKey: dedupeKey,
        category: 'relaunch',
        name: prod?.name || sub.name,
        url: prod?.url || sub.url,
        logoUrl: prod?.logoUrl || sub.logoUrl,
        tagline: prod?.tagline || sub.tagline,
        email: sub.backerEmail,
        planLabel: 'Weekly Relaunch ($5/wk)',
        isOn,
        statusLabel: isOn ? 'Relaunch On' : 'Off',
        createdAt: sub.autoRelaunchPaidAt || sub.submittedAt,
        isPendingSubmission: sub.status !== 'approved',
        alsoFeaturedAccidentally: false,
        product: prod,
        submission: sub,
        targetId,
      });
    }

    for (const prod of products) {
      if (!prod.autoRelaunch && !prod.autoRelaunchPaid) continue;
      const dedupeKey = `relaunch:${stripPrefix(prod.id)}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      const sub = findSubmissionById(prod.id);

      rows.push({
        rowKey: dedupeKey,
        category: 'relaunch',
        name: prod.name,
        url: prod.url,
        logoUrl: prod.logoUrl,
        tagline: prod.tagline,
        email: sub?.backerEmail,
        planLabel: 'Weekly Relaunch ($5/wk)',
        isOn: Boolean(prod.autoRelaunchPaid || prod.autoRelaunch),
        statusLabel: 'Relaunch On',
        createdAt: prod.autoRelaunchPaidAt || prod.createdAt,
        isPendingSubmission: false,
        alsoFeaturedAccidentally: false,
        product: prod,
        submission: sub,
        targetId: prod.id,
      });
    }

    return rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [products, submissions, sponsors, paidOrders, featuredProductIds, featuredExpiresAt, now]);

  const counts = useMemo(() => ({
    all: allRows.length,
    one_off: allRows.filter((r) => r.category === 'one_off').length,
    featured: allRows.filter((r) => r.category === 'featured').length,
    sponsor: allRows.filter((r) => r.category === 'sponsor').length,
    relaunch: allRows.filter((r) => r.category === 'relaunch').length,
    on: allRows.filter((r) => r.isOn).length,
    off: allRows.filter((r) => !r.isOn).length,
  }), [allRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRows.filter((row) => {
      if (categoryFilter !== 'all' && row.category !== categoryFilter) return false;
      if (statusFilter === 'on' && !row.isOn) return false;
      if (statusFilter === 'off' && row.isOn) return false;
      if (q) {
        const hay = `${row.name} ${row.url} ${row.email || ''} ${row.planLabel} ${row.tagline || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allRows, categoryFilter, statusFilter, searchQuery]);

  const handleToggleOnOff = async (row: UnifiedPaidRow) => {
    setBusyKey(row.rowKey);
    playSound('click', soundEnabled);
    const nextOn = !row.isOn;
    try {
      if (row.category === 'one_off') {
        if (row.targetId && onToggleVerified) {
          await onToggleVerified(row.targetId, nextOn);
        }
        if (row.order) {
          await onUpdatePaidOrderStatus(row.order.id, nextOn ? 'active' : 'paused');
        }
      } else if (row.category === 'featured') {
        const id = row.targetId || row.product?.id || row.submission?.id;
        if (id) {
          if (nextOn) {
            addToFeaturedById(id);
          } else {
            removeFromFeaturedById(id);
          }
        }
        if (row.order) {
          await onUpdatePaidOrderStatus(row.order.id, nextOn ? 'active' : 'paused');
        }
      } else if (row.category === 'sponsor') {
        if (row.sponsor) {
          if (nextOn && row.sponsor.expiresAt <= Date.now()) {
            const extendDays = row.sponsor.tier === '3mo' ? 90 : row.sponsor.tier === '1yr' ? 365 : 30;
            await onUpdateSponsor({
              ...row.sponsor,
              status: 'active',
              startedAt: Date.now(),
              expiresAt: Date.now() + extendDays * 86400 * 1000,
              pausedRemainingMs: undefined,
            });
          } else {
            await onPauseSponsor(row.sponsor.id);
          }
        }
        if (row.order) {
          await onUpdatePaidOrderStatus(row.order.id, nextOn ? 'active' : 'paused');
        }
      } else if (row.category === 'relaunch') {
        if (row.targetId && onToggleAutoRelaunch) {
          await onToggleAutoRelaunch(row.targetId, nextOn);
        }
        if (row.order) {
          await onUpdatePaidOrderStatus(row.order.id, nextOn ? 'active' : 'paused');
        }
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmDelete = async (mode: 'placement_only' | 'full_startup') => {
    if (!deleteTarget) return;
    const row = deleteTarget;
    setBusyKey(row.rowKey);
    playSound('click', soundEnabled);
    try {
      // 1. Always remove the paid placement / entitlement cleanly
      if (row.order) {
        await onDeletePaidOrder(row.order.id);
      }
      if (row.category === 'featured' && row.targetId) {
        removeFromFeaturedById(row.targetId);
      }
      if (row.category === 'sponsor' && row.sponsor) {
        await onEndSponsor(row.sponsor.id);
      }
      if (row.category === 'one_off' && row.targetId && onToggleVerified && mode === 'placement_only') {
        await onToggleVerified(row.targetId, false);
      }
      if (row.category === 'relaunch' && row.targetId && onToggleAutoRelaunch) {
        await onToggleAutoRelaunch(row.targetId, false);
      }

      // 2. Optionally delete the startup completely from directory & review queue
      if (mode === 'full_startup') {
        if (row.targetId && isFeaturedActiveForId(row.targetId)) {
          removeFromFeaturedById(row.targetId);
        }
        if (row.product) {
          onDelistProduct(row.product.id);
        }
        if (row.submission) {
          onDeleteSubmission(row.submission.id);
        }
      }
    } finally {
      setBusyKey(null);
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {[
          { label: 'Total Paid', value: counts.all, filter: 'all' as const, icon: Sparkles, accent: 'text-neutral-700' },
          { label: 'One-Off ($9)', value: counts.one_off, filter: 'one_off' as const, icon: BadgeCheck, accent: 'text-emerald-600' },
          { label: 'Featured', value: counts.featured, filter: 'featured' as const, icon: Crown, accent: 'text-amber-600' },
          { label: 'Sponsored', value: counts.sponsor, filter: 'sponsor' as const, icon: Megaphone, accent: 'text-blue-gradient' },
          { label: 'Auto-Relaunch', value: counts.relaunch, filter: 'relaunch' as const, icon: Rocket, accent: 'text-violet-600' },
        ].map((card) => {
          const Icon = card.icon;
          const active = categoryFilter === card.filter;
          return (
            <button
              key={card.filter}
              type="button"
              onClick={() => {
                setCategoryFilter(card.filter);
                playSound('click', soundEnabled);
              }}
              className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                active
                  ? 'border-neutral-950 bg-neutral-50/70 shadow-2xs'
                  : 'border-neutral-200 bg-surface hover:border-neutral-300'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-neutral-500">
                <span>{card.label}</span>
                <Icon className={`h-3.5 w-3.5 ${card.accent}`} />
              </div>
              <div className="mt-1.5 text-xl font-bold tracking-tight text-neutral-950 font-mono-num">
                {card.value}
              </div>
            </button>
          );
        })}
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-5 overflow-x-auto border-b border-neutral-200 scrollbar-none">
        {(
          [
            { key: 'all' as const, label: 'All Paid', count: counts.all },
            { key: 'one_off' as const, label: 'One-Off ($9)', count: counts.one_off },
            { key: 'featured' as const, label: 'Featured', count: counts.featured },
            { key: 'sponsor' as const, label: 'Sponsored', count: counts.sponsor },
            { key: 'relaunch' as const, label: 'Auto-Relaunch', count: counts.relaunch },
          ] as const
        ).map((tab) => {
          const active = categoryFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setCategoryFilter(tab.key);
                playSound('click', soundEnabled);
              }}
              className={`relative flex items-center gap-2 pb-2.5 text-xs transition-colors whitespace-nowrap cursor-pointer border-b-2 -mb-px ${
                active
                  ? 'border-neutral-950 font-semibold text-neutral-950'
                  : 'border-transparent font-medium text-neutral-500 hover:text-neutral-900'
              }`}
            >
              <span>{tab.label}</span>
              <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold font-mono-num text-neutral-600">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search + Status Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search startup, domain, or email..."
            className="h-8 w-full rounded-lg border border-neutral-200 bg-surface pl-8 pr-7 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-neutral-200 bg-neutral-50 p-0.5 text-[11px]">
          {(
            [
              { key: 'all' as const, label: `All (${counts.all})` },
              { key: 'on' as const, label: `On (${counts.on})` },
              { key: 'off' as const, label: `Off / Paused (${counts.off})` },
            ] as const
          ).map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => {
                setStatusFilter(s.key);
                playSound('click', soundEnabled);
              }}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                statusFilter === s.key
                  ? 'bg-surface text-neutral-950 shadow-2xs font-semibold'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filteredRows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-200 bg-surface p-10 text-center">
          <Sparkles className="mx-auto h-7 w-7 text-neutral-300 mb-2" />
          <p className="text-xs font-semibold text-neutral-800">No paid startups match this filter</p>
          <p className="text-[11px] text-neutral-400 mt-1">
            Paid One-Off ($9), Featured, Sponsored, and Auto-Relaunch startups appear here automatically.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-surface overflow-hidden">
            {filteredRows.map((row) => {
              const meta = CATEGORY_BADGES[row.category];
              const CatIcon = meta.icon;
              const logoSrc = row.logoUrl || (row.url ? getWebsiteFavicon(row.url) : '');
              const busy = busyKey === row.rowKey;

              return (
                <div key={row.rowKey} className="p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ProductLogo
                        src={logoSrc}
                        alt={row.name}
                        containerClassName="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-neutral-200 bg-surface"
                        iconClassName="h-4 w-4 text-neutral-400"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-neutral-950">{row.name}</div>
                        <div className="truncate text-[11px] text-neutral-400">
                          {formatCleanDomain(row.url) || row.email || 'No domain recorded'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleOnOff(row)}
                      className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border cursor-pointer transition-colors ${
                        row.isOn
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                      }`}
                    >
                      <Power className="h-3 w-3" />
                      <span>{row.isOn ? 'On' : 'Off'}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${meta.className}`}>
                      <CatIcon className="h-3 w-3" />
                      <span>{meta.label}</span>
                    </span>
                    <span className="text-neutral-500">{row.statusLabel}</span>
                    {row.email && (
                      <span className="inline-flex items-center gap-1 text-neutral-500">
                        <Mail className="h-3 w-3" />
                        {row.email}
                      </span>
                    )}
                  </div>

                  {row.alsoFeaturedAccidentally && row.targetId && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
                      <span className="flex items-center gap-1 font-medium">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        Currently stuck in Featured banner
                      </span>
                      <button
                        type="button"
                        onClick={() => removeFromFeaturedById(row.targetId!)}
                        className="rounded bg-amber-600 px-2 py-0.5 text-[10px] font-bold text-white cursor-pointer"
                      >
                        Remove Featured
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {row.isPendingSubmission && row.submission && (
                      <button
                        type="button"
                        onClick={() => onAcceptSubmission(row.submission!)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        <Check className="h-3 w-3" />
                        <span>Approve &amp; Publish</span>
                      </button>
                    )}
                    {row.submission && onInspectSubmission && (
                      <button
                        type="button"
                        onClick={() => onInspectSubmission(row.submission!)}
                        className="rounded-lg border border-neutral-200 bg-surface px-2.5 py-1 text-[11px] font-medium text-neutral-700 cursor-pointer"
                      >
                        Details
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(row)}
                      className="rounded-lg border border-red-200 bg-surface px-2.5 py-1 text-[11px] font-medium text-red-600 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-neutral-200 bg-surface">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50/70 text-[11px] font-medium text-neutral-500">
                  <th className="py-2.5 pl-4 pr-3 font-medium">Startup</th>
                  <th className="px-3 py-2.5 font-medium">Type &amp; Plan</th>
                  <th className="px-3 py-2.5 font-medium">Buyer / Contact</th>
                  <th className="px-3 py-2.5 font-medium">State</th>
                  <th className="px-3 py-2.5 font-medium">On / Off</th>
                  <th className="py-2.5 pl-3 pr-4 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-xs">
                {filteredRows.map((row) => {
                  const meta = CATEGORY_BADGES[row.category];
                  const CatIcon = meta.icon;
                  const logoSrc = row.logoUrl || (row.url ? getWebsiteFavicon(row.url) : '');
                  const busy = busyKey === row.rowKey;

                  return (
                    <tr key={row.rowKey} className="group hover:bg-neutral-50/70 transition-colors">
                      {/* Startup */}
                      <td className="py-3 pl-4 pr-3 max-w-[260px]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ProductLogo
                            src={logoSrc}
                            alt={row.name}
                            containerClassName="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-neutral-200 bg-surface"
                            iconClassName="h-4 w-4 text-neutral-400"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-semibold text-neutral-950">{row.name}</span>
                              {row.product?.verified && (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              )}
                            </div>
                            {row.url ? (
                              <a
                                href={row.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 truncate text-[11px] text-neutral-400 hover:text-neutral-700 hover:underline max-w-[210px]"
                              >
                                <span className="truncate">{formatCleanDomain(row.url)}</span>
                                <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                              </a>
                            ) : (
                              <span className="text-[11px] text-neutral-400">
                                {row.order?.whopPaymentId || 'Direct Whop Checkout'}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Type & Plan */}
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${meta.className}`}>
                            <CatIcon className="h-3 w-3" />
                            <span>{meta.label}</span>
                          </span>
                          <span className="text-[11px] text-neutral-500">{row.planLabel}</span>
                        </div>
                      </td>

                      {/* Buyer / Contact */}
                      <td className="px-3 py-3 max-w-[200px]">
                        <div className="space-y-0.5">
                          {row.email ? (
                            <div className="truncate text-xs text-neutral-700 font-medium">{row.email}</div>
                          ) : (
                            <span className="text-[11px] text-neutral-400">—</span>
                          )}
                          <div className="text-[10px] text-neutral-400">
                            {new Date(row.createdAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </div>
                        </div>
                      </td>

                      {/* State */}
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold border ${
                              row.isOn
                                ? row.isPendingSubmission
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                            }`}
                          >
                            {row.statusLabel}
                          </span>
                          {row.expiresAt && row.expiresAt > now && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-neutral-500">
                              <Clock className="h-3 w-3" />
                              {getCountdown(row.expiresAt).formatted} left
                            </span>
                          )}
                          {row.alsoFeaturedAccidentally && row.targetId && (
                            <button
                              type="button"
                              onClick={() => removeFromFeaturedById(row.targetId!)}
                              className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
                              title="This One-Off startup is currently in Featured Spotlight. Click to remove it from Featured."
                            >
                              <AlertTriangle className="h-3 w-3 text-amber-600" />
                              <span>Unfeature</span>
                            </button>
                          )}
                        </div>
                      </td>

                      {/* On / Off Switch */}
                      <td className="px-3 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleOnOff(row)}
                          role="switch"
                          aria-checked={row.isOn}
                          title={row.isOn ? 'Turn Off' : 'Turn On'}
                          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                            row.isOn ? 'bg-emerald-600' : 'bg-neutral-300'
                          } ${busy ? 'opacity-50' : ''}`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-surface shadow-xs transition-transform ${
                              row.isOn ? 'translate-x-4.5' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="py-3 pl-3 pr-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {row.isPendingSubmission && row.submission && (
                            <button
                              type="button"
                              onClick={() => {
                                playSound('success', soundEnabled);
                                onAcceptSubmission(row.submission!);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                              title="Approve and publish live to directory"
                            >
                              <Check className="h-3 w-3" />
                              <span>Approve</span>
                            </button>
                          )}
                          {row.submission && onInspectSubmission && (
                            <button
                              type="button"
                              onClick={() => onInspectSubmission(row.submission!)}
                              className="rounded-lg border border-neutral-200 bg-surface px-2.5 py-1 text-[11px] font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                            >
                              Details
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              playSound('click', soundEnabled);
                              setDeleteTarget(row);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-surface px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                            title="Delete paid startup / placement"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-surface p-5 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-neutral-950">
                  Remove {deleteTarget.name}?
                </h3>
                <p className="text-xs text-neutral-500 mt-1">
                  Choose whether to remove only the paid placement ({deleteTarget.planLabel}) or permanently delete the startup listing too.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={busyKey === deleteTarget.rowKey}
                onClick={() => handleConfirmDelete('placement_only')}
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-left text-xs font-semibold text-neutral-900 hover:bg-neutral-100 cursor-pointer"
              >
                Remove Paid Placement Only
                <span className="block text-[11px] font-normal text-neutral-500 mt-0.5">
                  Removes Featured / Sponsor / Verified badge &amp; deletes the order record, keeping the directory listing.
                </span>
              </button>

              {(deleteTarget.product || deleteTarget.submission) && (
                <button
                  type="button"
                  disabled={busyKey === deleteTarget.rowKey}
                  onClick={() => handleConfirmDelete('full_startup')}
                  className="w-full rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-left text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                >
                  Delete Startup &amp; Paid Placement Permanently
                  <span className="block text-[11px] font-normal text-red-600/80 mt-0.5">
                    Delists the product, deletes its submission, and removes all paid placements.
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="w-full rounded-xl border border-neutral-200 bg-surface px-3.5 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-50 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
