import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { playSound } from '../utils/sound';
import {
  deleteSiteReview,
  fetchAdminSiteReviews,
  setSiteReviewPublished,
  SiteReview,
} from '../utils/reviews';

interface AdminReviewsTabProps {
  soundEnabled: boolean;
}

const formatDate = (ms: number) =>
  new Date(ms).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

const StarRow: React.FC<{ rating: number; size?: string }> = ({ rating, size = 'h-4 w-4' }) => (
  <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Star
        key={n}
        className={`${size} ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-neutral-300'}`}
        aria-hidden="true"
      />
    ))}
  </span>
);

export const AdminReviewsTab: React.FC<AdminReviewsTabProps> = ({ soundEnabled }) => {
  const [reviews, setReviews] = useState<SiteReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [ratingFilter, setRatingFilter] = useState<'all' | 1 | 2 | 3 | 4 | 5>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (forceFresh: boolean) => {
    if (forceFresh) setRefreshing(true);
    setError(null);
    const { reviews: rows, error: loadError } = await fetchAdminSiteReviews();
    setReviews(rows);
    if (loadError) setError(loadError);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  const stats = useMemo(() => {
    const total = reviews.length;
    const avg = total > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / total : 0;
    const fiveStar = reviews.filter((r) => r.rating === 5).length;
    const published = reviews.filter((r) => r.published !== false).length;
    return { total, avg, fiveStar, published };
  }, [reviews]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reviews.filter((review) => {
      if (ratingFilter !== 'all' && review.rating !== ratingFilter) return false;
      if (!q) return true;
      return [review.userName, review.userRole, review.userEmail, review.content]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [reviews, query, ratingFilter]);

  const handleDelete = async (review: SiteReview) => {
    if (busyId) return;
    const ok = window.confirm(`Delete the review from ${review.userName}? This cannot be undone.`);
    if (!ok) return;
    setBusyId(review.id);
    setError(null);
    playSound('click', soundEnabled);
    const success = await deleteSiteReview(review.id);
    setBusyId(null);
    if (!success) {
      setError('Could not delete the review. Make sure the admin review policy migration has been run.');
      return;
    }
    setReviews((prev) => prev.filter((r) => r.id !== review.id));
    playSound('success', soundEnabled);
  };

  const handleTogglePublished = async (review: SiteReview) => {
    if (busyId) return;
    const next = review.published === false;
    setBusyId(review.id);
    setError(null);
    playSound('click', soundEnabled);
    const success = await setSiteReviewPublished(review.id, next);
    setBusyId(null);
    if (!success) {
      setError('Could not update the review visibility. Make sure the admin review policy migration has been run.');
      return;
    }
    setReviews((prev) => prev.map((r) => (r.id === review.id ? { ...r, published: next } : r)));
    playSound('success', soundEnabled);
  };

  return (
    <div className="space-y-4">
      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-neutral-200 bg-surface p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">Total reviews</p>
          <p className="mt-1 text-2xl font-black tracking-tight text-neutral-950 font-mono-num">{stats.total}</p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-surface p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">Average rating</p>
          <p className="mt-1 flex items-baseline gap-1.5 text-2xl font-black tracking-tight text-neutral-950 font-mono-num">
            {stats.avg > 0 ? stats.avg.toFixed(1) : '—'}
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-surface p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">5-star reviews</p>
          <p className="mt-1 text-2xl font-black tracking-tight text-neutral-950 font-mono-num">{stats.fiveStar}</p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-surface p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">Published</p>
          <p className="mt-1 text-2xl font-black tracking-tight text-neutral-950 font-mono-num">{stats.published}</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 5, 4, 3, 2, 1] as const).map((key) => (
            <button
              key={String(key)}
              type="button"
              onClick={() => setRatingFilter(key)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                ratingFilter === key
                  ? 'border-neutral-950 bg-ink-950 text-white'
                  : 'border-neutral-200 bg-surface text-neutral-600 hover:bg-neutral-50'
              }`}
            >
              {key === 'all' ? `All (${reviews.length})` : `${key}★`}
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
              placeholder="Search reviews..."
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
        <div className="flex items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-surface p-8 text-xs text-neutral-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading reviews...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 bg-surface p-8 text-center text-xs text-neutral-500">
          {reviews.length === 0
            ? 'No reviews yet. Visitor reviews submitted through the floating review button will appear here.'
            : 'No reviews match this filter.'}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((review) => {
            const isPublished = review.published !== false;
            return (
              <article key={review.id} className="rounded-xl border border-neutral-200 bg-surface p-4 shadow-2xs">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold tracking-tight text-neutral-950">{review.userName}</h3>
                      {review.userRole && (
                        <span className="rounded-lg border border-neutral-200 bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-700">
                          {review.userRole}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          isPublished ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-200 text-neutral-700'
                        }`}
                      >
                        {isPublished ? <CheckCircle2 className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                        {isPublished ? 'Published' : 'Hidden'}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <StarRow rating={review.rating} />
                      <span className="text-[11px] font-medium text-neutral-400">
                        <Clock className="mr-1 inline h-3 w-3 -translate-y-px" aria-hidden="true" />
                        {formatDate(review.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === review.id || review.id.startsWith('local-')}
                      onClick={() => handleTogglePublished(review)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 cursor-pointer disabled:opacity-50"
                    >
                      {isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      <span>{isPublished ? 'Hide' : 'Publish'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === review.id}
                      onClick={() => handleDelete(review)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-red-600 transition-colors hover:bg-red-50 cursor-pointer disabled:opacity-50"
                    >
                      {busyId === review.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      <span>Delete</span>
                    </button>
                  </div>
                </div>

                <p className="mt-3 whitespace-pre-wrap break-words border-t border-neutral-100 pt-3 text-[13px] leading-relaxed text-neutral-700">
                  {review.content}
                </p>

                {review.userEmail && (
                  <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-neutral-500">
                    <Mail className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
                    <a href={`mailto:${review.userEmail}`} className="break-all hover:underline">
                      {review.userEmail}
                    </a>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
