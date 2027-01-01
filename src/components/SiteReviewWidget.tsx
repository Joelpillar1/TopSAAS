import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Loader2, MessageCircle, Star, X } from 'lucide-react';
import { User } from '@supabase/supabase-js';
import { playSound } from '../utils/sound';
import { SiteReview, submitSiteReview } from '../utils/reviews';

interface SiteReviewWidgetProps {
  user?: User | null;
  soundEnabled: boolean;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Needs work',
  2: 'Could be better',
  3: 'Good',
  4: 'Great',
  5: 'Loved it!',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('');
}

function getUserDisplayName(user?: User | null): string {
  if (!user) return '';
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const fullName = meta.full_name || meta.name || meta.display_name;
  if (typeof fullName === 'string' && fullName.trim()) return fullName.trim();
  if (user.email) return user.email.split('@')[0];
  return '';
}

const StarRatingDisplay: React.FC<{ rating: number; className?: string }> = ({ rating, className = 'h-3.5 w-3.5' }) => (
  <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Star
        key={n}
        className={`${className} ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-neutral-300'}`}
        aria-hidden="true"
      />
    ))}
  </span>
);

export const SiteReviewWidget: React.FC<SiteReviewWidgetProps> = ({ user, soundEnabled }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedReview, setSubmittedReview] = useState<SiteReview | null>(null);
  const [submittedPersisted, setSubmittedPersisted] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const userDisplayName = useMemo(() => getUserDisplayName(user), [user]);
  const userEmail = user?.email || '';

  const resetForm = useCallback(() => {
    setRating(0);
    setHoverRating(0);
    setName(userDisplayName);
    setRole('');
    setContent('');
    setError(null);
    setSubmittedReview(null);
    setSubmittedPersisted(false);
  }, [userDisplayName]);

  useEffect(() => {
    if (!isOpen) return;
    resetForm();
  }, [isOpen, resetForm]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const openModal = () => {
    playSound('click', soundEnabled);
    setIsOpen(true);
  };

  const closeModal = () => {
    setIsOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedContent = content.trim();

    if (rating < 1) {
      setError('Please pick a star rating first.');
      return;
    }
    if (trimmedName.length < 2) {
      setError('Please add your name so we know who to thank.');
      return;
    }
    if (trimmedContent.length < 10) {
      setError('Please write a little more — at least 10 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const { review, persisted } = await submitSiteReview({
        userName: trimmedName,
        userRole: role.trim() || undefined,
        userEmail: userEmail || undefined,
        rating,
        content: trimmedContent,
      });
      setSubmittedReview(review);
      setSubmittedPersisted(persisted);
      playSound('success', soundEnabled);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      playSound('error', soundEnabled);
    } finally {
      setSubmitting(false);
    }
  };

  const canPortal = typeof document !== 'undefined';

  const widget = (
    <>
      {/* Floating trigger */}
      <div className="fixed right-3 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-[55] md:right-5 md:bottom-5">
        <button
          type="button"
          onClick={openModal}
          aria-label="Write a review"
          className="group relative flex h-14 w-14 items-center justify-center rounded-full border border-neutral-200 bg-surface text-neutral-950 shadow-[0_10px_28px_rgba(0,0,0,0.14)] ring-1 ring-neutral-950/5 transition-all duration-200 hover:scale-[1.05] hover:bg-neutral-100 hover:border-neutral-300 active:scale-[0.97] cursor-pointer"
        >
          <MessageCircle className="h-6 w-6 stroke-[1.8]" aria-hidden="true" />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-full mr-3 hidden translate-x-1 items-center whitespace-nowrap rounded-lg border border-neutral-200 bg-surface px-3 py-1.5 text-[11px] font-bold text-neutral-950 opacity-0 shadow-lg transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 sm:flex"
          >
            Write a review
          </span>
        </button>
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="site-review-title"
            className="relative flex max-h-[92vh] w-full max-w-[500px] animate-in fade-in slide-in-from-bottom-4 flex-col overflow-hidden rounded-t-3xl border border-neutral-200 bg-surface text-neutral-900 shadow-2xl duration-200 sm:rounded-3xl sm:zoom-in-95"
          >
            {/* Header */}
            <div className="relative shrink-0 border-b border-neutral-100 px-5 pb-4 pt-5 sm:px-6 sm:pt-6">
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close review form"
                className="absolute right-4 top-4 rounded-xl p-2 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-gradient">
                <span>Review, comment or complaint</span>
              </div>
              <h2 id="site-review-title" className="mt-1 pr-8 text-xl font-black tracking-tight text-neutral-950 sm:text-2xl">
                {submittedReview ? 'Thanks for your review!' : 'How is your TopSAAS experience?'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-neutral-500 sm:text-[13px]">
                {submittedReview
                  ? 'Your feedback helps founders and makers discover the best new tools.'
                  : 'Tell founders what you love, what helped you launch, or what we can improve.'}
              </p>
            </div>

            {/* Scrollable body */}
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
              {submittedReview ? (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-800">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white">
                        <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" />
                      </span>
                      {submittedPersisted ? 'Review posted' : 'Review saved'}
                    </div>
                    <div className="mt-3 rounded-xl border border-neutral-200 bg-surface p-3.5">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-[11px] font-black text-neutral-50">
                          {getInitials(submittedReview.userName)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-bold text-neutral-900">{submittedReview.userName}</p>
                          <StarRatingDisplay rating={submittedReview.rating} className="h-3 w-3" />
                        </div>
                      </div>
                      <p className="mt-2.5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-neutral-700">
                        {submittedReview.content}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl px-4 py-3 text-sm font-bold cursor-pointer"
                    >
                      Done
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playSound('click', soundEnabled);
                        resetForm();
                      }}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-neutral-200 bg-surface px-4 py-3 text-sm font-bold text-neutral-800 transition-colors hover:bg-neutral-50 hover:border-neutral-300 cursor-pointer"
                    >
                      Write another
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  {/* Star rating */}
                  <div>
                    <label className="text-xs font-bold text-neutral-800">
                      Your rating <span className="text-red-500">*</span>
                    </label>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="flex items-center gap-1" onMouseLeave={() => setHoverRating(0)}>
                        {[1, 2, 3, 4, 5].map((n) => {
                          const active = n <= (hoverRating || rating);
                          return (
                            <button
                              key={n}
                              type="button"
                              aria-label={`Rate ${n} star${n === 1 ? '' : 's'}`}
                              aria-pressed={rating === n}
                              onMouseEnter={() => setHoverRating(n)}
                              onFocus={() => setHoverRating(n)}
                              onBlur={() => setHoverRating(0)}
                              onClick={() => {
                                setRating(n);
                                setError(null);
                              }}
                              className="rounded-md p-0.5 transition-transform hover:scale-110 active:scale-95 cursor-pointer"
                            >
                              <Star
                                className={`h-7 w-7 transition-colors ${active ? 'fill-amber-400 text-amber-400' : 'text-neutral-300'}`}
                                aria-hidden="true"
                              />
                            </button>
                          );
                        })}
                      </div>
                      <span className="min-w-[70px] text-[11px] font-bold text-neutral-500">
                        {(hoverRating || rating) > 0 ? RATING_LABELS[hoverRating || rating] : ''}
                      </span>
                    </div>
                  </div>

                  {/* Name + role */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="site-review-name" className="text-xs font-bold text-neutral-800">
                        Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="site-review-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        maxLength={60}
                        placeholder="Your name"
                        autoComplete="name"
                        className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-neutral-50/80 px-3.5 py-2.5 text-[13px] text-neutral-900 placeholder:text-neutral-400 transition-all focus:border-blue-500 focus:bg-surface focus:outline-hidden focus:ring-2 focus:ring-blue-100"
                      />
                    </div>
                    <div>
                      <label htmlFor="site-review-role" className="text-xs font-bold text-neutral-800">
                        Role <span className="font-medium text-neutral-400">(optional)</span>
                      </label>
                      <input
                        id="site-review-role"
                        type="text"
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        maxLength={80}
                        placeholder="Founder, Indie hacker..."
                        className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-neutral-50/80 px-3.5 py-2.5 text-[13px] text-neutral-900 placeholder:text-neutral-400 transition-all focus:border-blue-500 focus:bg-surface focus:outline-hidden focus:ring-2 focus:ring-blue-100"
                      />
                    </div>
                  </div>

                  {/* Review text */}
                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="site-review-content" className="text-xs font-bold text-neutral-800">
                        Your review <span className="text-red-500">*</span>
                      </label>
                      <span className="text-[10px] font-semibold text-neutral-400">{content.length}/1000</span>
                    </div>
                    <textarea
                      ref={textareaRef}
                      id="site-review-content"
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      rows={4}
                      maxLength={1000}
                      placeholder="What do you like about TopSAAS? Did a launch or listing help you?"
                      className="mt-1.5 w-full resize-none rounded-xl border border-neutral-200 bg-neutral-50/80 px-3.5 py-2.5 text-[13px] leading-relaxed text-neutral-900 placeholder:text-neutral-400 transition-all focus:border-blue-500 focus:bg-surface focus:outline-hidden focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  {error && (
                    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-primary inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Posting review...</span>
                      </>
                    ) : (
                      <>
                        <Star className="h-4 w-4 fill-current" aria-hidden="true" />
                        <span>Post review</span>
                      </>
                    )}
                  </button>
                  <p className="text-center text-[10.5px] leading-relaxed text-neutral-400">
                    Reviews are public. Please keep it respectful and helpful.
                  </p>
                </form>
              )}

            </div>
          </div>
        </div>
      )}
    </>
  );

  return canPortal ? createPortal(widget, document.body) : null;
};

export default SiteReviewWidget;
