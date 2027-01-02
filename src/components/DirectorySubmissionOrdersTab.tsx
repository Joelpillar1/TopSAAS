import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  ListChecks,
  Loader2,
  Mail,
  RefreshCw,
  Save,
  Search,
  User,
} from 'lucide-react';
import {
  loadDirectorySubmissionItems,
  loadDirectorySubmissionOrders,
  updateDirectorySubmissionOrderStatus,
  upsertDirectorySubmissionItem,
  type DirectorySubmissionItem,
  type DirectorySubmissionItemStatus,
  type DirectorySubmissionOrder,
  type DirectorySubmissionOrderStatus,
} from '../utils/db';
import { DIRECTORIES } from '../data/directories';
import { playSound } from '../utils/sound';

const DIRECTORY_NAMES = new Map(DIRECTORIES.map((d) => [d.slug, d.name]));

const TRACKER_STATUS_OPTIONS: { value: DirectorySubmissionItemStatus; label: string }[] = [
  { value: 'queued', label: 'Queued' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'in_review', label: 'In review' },
  { value: 'live', label: 'Live' },
  { value: 'declined', label: 'Declined' },
];

interface DraftItemState {
  status: DirectorySubmissionItemStatus;
  liveUrl: string;
  proofUrl: string;
  note: string;
}

const OrderTrackerEditor: React.FC<{
  order: DirectorySubmissionOrder;
  soundEnabled: boolean;
}> = ({ order, soundEnabled }) => {
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState<Record<string, DraftItemState>>({});
  const [savingSlug, setSavingSlug] = useState<string | null>(null);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      const res = await loadDirectorySubmissionItems(order.id);
      if (!alive) return;
      const bySlug = new Map<string, DirectorySubmissionItem>(
        res.items.map((i) => [i.directorySlug, i])
      );
      const initial: Record<string, DraftItemState> = {};
      for (const slug of order.directorySlugs) {
        const existing = bySlug.get(slug);
        initial[slug] = {
          status: existing?.status ?? 'queued',
          liveUrl: existing?.liveUrl ?? '',
          proofUrl: existing?.proofUrl ?? '',
          note: existing?.note ?? '',
        };
      }
      setDrafts(initial);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [order.id, order.directorySlugs]);

  const updateField = (slug: string, patch: Partial<DraftItemState>) => {
    setDrafts((prev) => ({
      ...prev,
      [slug]: {
        ...(prev[slug] ?? { status: 'queued', liveUrl: '', proofUrl: '', note: '' }),
        ...patch,
      },
    }));
  };

  const handleSave = async (slug: string) => {
    const draft = drafts[slug];
    if (!draft) return;
    setSavingSlug(slug);
    setEditorError(null);
    playSound('click', soundEnabled);
    const res = await upsertDirectorySubmissionItem({
      orderId: order.id,
      directorySlug: slug,
      status: draft.status,
      liveUrl: draft.liveUrl,
      proofUrl: draft.proofUrl,
      note: draft.note,
    });
    setSavingSlug(null);
    if (!res.ok) {
      setEditorError(res.error || 'Could not save update. Please check your connection and try again.');
      return;
    }
    setSavedSlug(slug);
    window.setTimeout(() => setSavedSlug((s) => (s === slug ? null : s)), 1600);
    playSound('success', soundEnabled);
  };

  if (loading) {
    return (
      <div className="mt-3 flex items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-4 text-xs text-neutral-500">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        <span>Loading tracker items...</span>
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-2.5 rounded-xl border border-neutral-200 bg-neutral-100/50 p-3">
      {editorError && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">
          {editorError}
        </p>
      )}
      {order.directorySlugs.length === 0 ? (
        <p className="text-xs text-neutral-500">No directories attached to this order.</p>
      ) : (
        <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
          {order.directorySlugs.map((slug) => {
            const draft = drafts[slug] ?? { status: 'queued', liveUrl: '', proofUrl: '', note: '' };
            const isSaving = savingSlug === slug;
            const isSaved = savedSlug === slug;
            return (
              <div
                key={slug}
                className="grid gap-2 rounded-lg border border-neutral-200 bg-surface p-2.5 sm:grid-cols-12 sm:items-center"
              >
                <div className="min-w-0 sm:col-span-2">
                  <p className="truncate text-xs font-bold text-neutral-950">
                    {DIRECTORY_NAMES.get(slug) || slug}
                  </p>
                </div>
                <select
                  value={draft.status}
                  onChange={(e) =>
                    updateField(slug, { status: e.target.value as DirectorySubmissionItemStatus })
                  }
                  className="h-8 rounded-lg border border-neutral-200 bg-surface px-2 text-[11px] font-semibold text-neutral-800 sm:col-span-2"
                >
                  {TRACKER_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <input
                  type="url"
                  value={draft.liveUrl}
                  onChange={(e) => updateField(slug, { liveUrl: e.target.value })}
                  placeholder="Live listing URL"
                  className="h-8 rounded-lg border border-neutral-200 bg-surface px-2 text-[11px] text-neutral-900 placeholder:text-neutral-400 sm:col-span-3"
                />
                <input
                  type="url"
                  value={draft.proofUrl}
                  onChange={(e) => updateField(slug, { proofUrl: e.target.value })}
                  placeholder="Screenshot proof URL"
                  className="h-8 rounded-lg border border-neutral-200 bg-surface px-2 text-[11px] text-neutral-900 placeholder:text-neutral-400 sm:col-span-2"
                />
                <input
                  type="text"
                  value={draft.note}
                  onChange={(e) => updateField(slug, { note: e.target.value })}
                  placeholder="Note for buyer"
                  className="h-8 rounded-lg border border-neutral-200 bg-surface px-2 text-[11px] text-neutral-900 placeholder:text-neutral-400 sm:col-span-2"
                />
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleSave(slug)}
                  className="inline-flex h-8 items-center justify-center gap-1 rounded-lg bg-ink-950 px-2.5 text-[11px] font-bold text-white transition-colors hover:bg-ink-800 cursor-pointer disabled:opacity-50 sm:col-span-1"
                >
                  {isSaving ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : isSaved ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Save className="h-3 w-3" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface DirectorySubmissionOrdersTabProps {
  soundEnabled: boolean;
}

const formatPrice = (cents: number) => `$${(cents / 100).toFixed(0)}`;

const planLabel = (order: DirectorySubmissionOrder): string => {
  if (order.totalCents >= 34900 || order.directoryCount >= 150) return 'Priority · 150 directories';
  if (order.totalCents >= 17900 || order.directoryCount >= 100) return 'Growth · 100 directories';
  if (order.totalCents >= 9900 || order.directoryCount >= 50) return 'Starter · 50 directories';
  return `${order.directoryCount} directories`;
};

const formatDate = (ms: number) =>
  new Date(ms).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

const orderToText = (order: DirectorySubmissionOrder): string =>
  [
    `Founder name: ${order.contactName || '—'}`,
    `Email: ${order.email}`,
    `Product: ${order.productName || '—'}`,
    `URL: ${order.productUrl}`,
    `Short description: ${order.tagline || '—'}`,
    `Full description: ${order.description || '—'}`,
    `Website permission: ${order.websitePermission ? 'Yes' : 'No'}`,
    `Plan: ${planLabel(order)} (${formatPrice(order.totalCents)})`,
  ].join('\n');

export const DirectorySubmissionOrdersTab: React.FC<DirectorySubmissionOrdersTabProps> = ({ soundEnabled }) => {
  const [orders, setOrders] = useState<DirectorySubmissionOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | DirectorySubmissionOrderStatus>('all');
  const [query, setQuery] = useState('');

  const load = useCallback(async (forceFresh: boolean) => {
    if (forceFresh) setRefreshing(true);
    try {
      const rows = await loadDirectorySubmissionOrders(forceFresh);
      setOrders(rows);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  const pendingCount = useMemo(() => orders.filter((o) => o.status === 'pending_payment').length, [orders]);
  const paidCount = useMemo(() => orders.filter((o) => o.status === 'paid').length, [orders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (filter !== 'all' && order.status !== filter) return false;
      if (!q) return true;
      return [
        order.contactName,
        order.email,
        order.productName,
        order.productUrl,
        order.tagline,
        order.description,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [orders, filter, query]);

  const handleStatus = async (order: DirectorySubmissionOrder, status: DirectorySubmissionOrderStatus) => {
    if (busyId) return;
    setBusyId(order.id);
    setError(null);
    playSound('click', soundEnabled);
    const ok = await updateDirectorySubmissionOrderStatus(order.id, status);
    setBusyId(null);
    if (!ok) {
      setError('Could not update the order status. Check your connection and try again.');
      return;
    }
    setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status } : o)));
    playSound('success', soundEnabled);
  };

  const handleCopy = async (order: DirectorySubmissionOrder) => {
    try {
      await navigator.clipboard.writeText(orderToText(order));
      setCopiedId(order.id);
      window.setTimeout(() => setCopiedId((id) => (id === order.id ? null : id)), 1600);
      playSound('click', soundEnabled);
    } catch {
      setError('Could not copy the details to your clipboard.');
    }
  };

  const handleCopyClientLink = async (order: DirectorySubmissionOrder) => {
    const isLocal =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const link = isLocal
      ? `${window.location.origin}/directory-submission/dashboard?order=${order.id}`
      : `https://portal.topsaas.space/?order=${order.id}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLinkId(order.id);
      window.setTimeout(() => setCopiedLinkId((id) => (id === order.id ? null : id)), 1600);
      playSound('click', soundEnabled);
    } catch {
      setError('Could not copy the tracking link.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'all', label: `All (${orders.length})` },
              { key: 'pending_payment', label: `Pending payment (${pendingCount})` },
              { key: 'paid', label: `Paid (${paidCount})` },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                filter === item.key
                  ? 'border-neutral-950 bg-ink-950 text-white'
                  : 'border-neutral-200 bg-surface text-neutral-600 hover:bg-neutral-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search orders..."
              className="h-8 w-full rounded-lg border border-neutral-200 bg-surface pl-8 pr-2.5 text-xs font-medium text-neutral-900 outline-none transition-colors placeholder:text-neutral-400 focus:border-neutral-950 sm:w-56"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              load(true);
            }}
            disabled={refreshing}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-3 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-neutral-500 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <div className="rounded-xl border border-neutral-200 bg-surface p-8 text-center text-xs text-neutral-500">
          Loading directory submission orders...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 bg-surface p-8 text-center text-xs text-neutral-500">
          {orders.length === 0
            ? 'No directory submission orders yet. They show up here when buyers proceed from the checkout page.'
            : 'No orders match this filter.'}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => {
            const paid = order.status === 'paid';
            return (
              <article
                key={order.id}
                className="rounded-xl border border-neutral-200 bg-surface p-4 shadow-2xs"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold tracking-tight text-neutral-950">
                        {order.productName || 'Untitled product'}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold font-mono-num ${
                          paid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {paid ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                        {paid ? 'Paid' : 'Pending payment'}
                      </span>
                      {order.source === 'mcp' && (
                        <span className="inline-flex items-center rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                          MCP
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] font-medium text-neutral-400">
                      {formatDate(order.createdAt)} · Order {order.id.slice(0, 8)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyClientLink(order)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 cursor-pointer"
                    >
                      {copiedLinkId === order.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedLinkId === order.id ? 'Link copied' : 'Client link'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playSound('click', soundEnabled);
                        setExpandedOrderId((prev) => (prev === order.id ? null : order.id));
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 cursor-pointer"
                    >
                      <ListChecks className="h-3.5 w-3.5" />
                      <span>Manage tracker</span>
                      {expandedOrderId === order.id ? (
                        <ChevronUp className="h-3 w-3" />
                      ) : (
                        <ChevronDown className="h-3 w-3" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(order)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 cursor-pointer"
                    >
                      {copiedId === order.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedId === order.id ? 'Copied' : 'Copy details'}</span>
                    </button>
                    {paid ? (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => handleStatus(order, 'pending_payment')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-neutral-600 transition-colors hover:bg-neutral-50 cursor-pointer disabled:opacity-50"
                      >
                        <span>Mark unpaid</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => handleStatus(order, 'paid')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-ink-950 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-ink-800 cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{busyId === order.id ? 'Saving...' : 'Mark as paid'}</span>
                      </button>
                    )}
                  </div>
                </div>

                <dl className="mt-3 grid gap-2.5 border-t border-neutral-100 pt-3 text-xs sm:grid-cols-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <User className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400" />
                    <div className="min-w-0">
                      <dt className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">Founder name</dt>
                      <dd className="font-medium text-neutral-800 break-words">{order.contactName || '—'}</dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 min-w-0">
                    <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400" />
                    <div className="min-w-0">
                      <dt className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">Email</dt>
                      <dd className="font-medium text-neutral-800 break-all">
                        <a href={`mailto:${order.email}`} className="hover:underline">
                          {order.email}
                        </a>
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 min-w-0">
                    <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400" />
                    <div className="min-w-0">
                      <dt className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">Product URL</dt>
                      <dd className="font-medium text-neutral-800 break-all">
                        <a
                          href={order.productUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 hover:underline"
                        >
                          <span>{order.productUrl}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 text-neutral-400" />
                        </a>
                      </dd>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">Plan</dt>
                    <dd className="font-medium text-neutral-800">
                      {planLabel(order)} · <span className="font-mono-num font-bold">{formatPrice(order.totalCents)}</span>
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">Website permission</dt>
                    <dd className="font-medium text-neutral-800">{order.websitePermission ? 'Yes' : 'No'}</dd>
                  </div>
                  <div className="min-w-0 sm:col-span-2">
                    <dt className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">Short description</dt>
                    <dd className="font-medium text-neutral-800 break-words">{order.tagline || '—'}</dd>
                  </div>
                  <div className="min-w-0 sm:col-span-2">
                    <dt className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">Full description</dt>
                    <dd className="whitespace-pre-wrap font-medium text-neutral-800 break-words">
                      {order.description || '—'}
                    </dd>
                  </div>
                </dl>
                {expandedOrderId === order.id && (
                  <OrderTrackerEditor order={order} soundEnabled={soundEnabled} />
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
