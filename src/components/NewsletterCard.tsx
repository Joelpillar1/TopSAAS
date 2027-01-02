import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Loader2, X } from 'lucide-react';
import { playSound } from '../utils/sound';

const SUBSCRIBED_STORAGE_KEY = 'topsaas_newsletter_subscribed_v1';
const POPUP_DISMISSED_AT_KEY = 'topsaas_newsletter_popup_dismissed_at_v1';
const POPUP_DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

interface NewsletterCardProps {
  source?: string;
  soundEnabled?: boolean;
  className?: string;
  onClose?: () => void;
  onSubscribed?: () => void;
}

export const NewsletterCard: React.FC<NewsletterCardProps> = ({
  source = 'homepage',
  soundEnabled = true,
  className = '',
  onClose,
  onSubscribed,
}) => {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    try {
      if (localStorage.getItem(SUBSCRIBED_STORAGE_KEY) === 'true') {
        setStatus('success');
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned)) {
      setErrorMessage('Please enter a valid email address.');
      setStatus('error');
      return;
    }

    playSound('click', soundEnabled);
    setStatus('loading');
    setErrorMessage('');

    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleaned, source }),
      });

      const payload = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || 'Could not subscribe right now. Please try again.');
      }

      setStatus('success');
      setEmail('');
      try {
        localStorage.setItem(SUBSCRIBED_STORAGE_KEY, 'true');
      } catch {
        // ignore storage errors
      }
      onSubscribed?.();
    } catch (err) {
      setStatus('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      );
    }
  };

  return (
    <section
      aria-label="Monday SaaS Digest newsletter"
      className={`relative text-left hyphens-none rounded-[26px] border border-neutral-200/90 bg-surface p-2.5 sm:p-3 shadow-[0_2px_20px_rgba(15,23,42,0.04)] ${className}`}
    >
      {onClose && (
        <button
          type="button"
          onClick={() => {
            playSound('click', soundEnabled);
            onClose();
          }}
          aria-label="Close newsletter popup"
          className="absolute right-3.5 top-3.5 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-neutral-100 text-neutral-500 transition-colors hover:bg-neutral-200 hover:text-neutral-900 cursor-pointer"
        >
          <X className="h-3.5 w-3.5 stroke-[2.25]" />
        </button>
      )}

      <div className="grid grid-cols-1 md:grid-cols-[200px_minmax(0,1fr)] lg:grid-cols-[224px_minmax(0,1fr)] items-stretch gap-5 sm:gap-7">
        {/* Left editorial artwork tile */}
        <div
          aria-hidden="true"
          className="relative overflow-hidden rounded-[18px] min-h-[152px] md:min-h-[208px] flex items-center justify-center select-none"
          style={{
            background:
              'radial-gradient(circle at 18% 18%, #60a5fa 0%, #2563eb 36%, #1e3a8a 70%, #0b1120 100%)',
          }}
        >
          {/* Soft painterly atmosphere orbs */}
          <div
            className="pointer-events-none absolute -top-8 -left-6 h-36 w-36 rounded-full blur-2xl opacity-70"
            style={{ background: 'radial-gradient(circle, #93c5fd 0%, transparent 72%)' }}
          />
          <div
            className="pointer-events-none absolute -bottom-10 -right-6 h-40 w-40 rounded-full blur-2xl opacity-55"
            style={{ background: 'radial-gradient(circle, #38bdf8 0%, transparent 72%)' }}
          />

          {/* Frosted glowing envelope silhouette */}
          <svg
            viewBox="0 0 128 100"
            width="108"
            height="84"
            className="relative z-10 drop-shadow-[0_10px_28px_rgba(255,255,255,0.28)]"
          >
            <defs>
              <linearGradient id={`nl-env-body-${source}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
                <stop offset="58%" stopColor="#eff6ff" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#bfdbfe" stopOpacity="0.82" />
              </linearGradient>
              <linearGradient id={`nl-env-flap-${source}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
                <stop offset="100%" stopColor="#dbeafe" stopOpacity="0.86" />
              </linearGradient>
            </defs>
            {/* Top flap */}
            <path
              d="M18 14 H110 C116 14 119 19 114 23 L69 54 C66 56.5 62 56.5 59 54 L14 23 C9 19 12 14 18 14 Z"
              fill={`url(#nl-env-flap-${source})`}
            />
            {/* Main body */}
            <path
              d="M11 32 C11 29.5 14 28 16 29.6 L57.5 58.8 C61.4 61.5 66.6 61.5 70.5 58.8 L112 29.6 C114 28 117 29.5 117 32 V72 C117 82 109 89 99 89 H29 C19 89 11 82 11 72 V32 Z"
              fill={`url(#nl-env-body-${source})`}
            />
          </svg>
        </div>

        {/* Right editorial copy + integrated pill input */}
        <div className="flex flex-col justify-center px-2.5 pb-3 pt-1 md:py-4 md:pl-0 md:pr-7">
          <h3 className="text-[22px] sm:text-[26px] font-medium tracking-[-0.025em] leading-[1.16] text-neutral-950 pr-6 md:pr-2">
            Get the{' '}
            <span className="font-serif italic font-normal text-blue-gradient pr-0.5">
              Monday Digest
            </span>
            <br className="hidden sm:inline" /> directly to your inbox
          </h3>

          <p className="mt-2.5 text-[13px] leading-relaxed text-neutral-500 max-w-md">
            Top-voted SaaS launches, rising AI tools, and verified founder deals every Monday. No noise.
          </p>

          <div className="mt-5 max-w-[430px] w-full">
            {status === 'success' ? (
              <div className="inline-flex items-center gap-2.5 rounded-full border border-emerald-200 bg-emerald-50/80 px-4 py-2.5 text-xs sm:text-[13px] font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>You&apos;re in. Watch your inbox Monday morning.</span>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="flex items-center rounded-full border border-neutral-200/80 bg-neutral-100/90 p-1.5 pl-4 transition-all focus-within:border-neutral-300 focus-within:bg-surface focus-within:shadow-xs"
              >
                <label htmlFor={`newsletter-email-${source}`} className="sr-only">
                  Email address
                </label>
                <input
                  id={`newsletter-email-${source}`}
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (status === 'error') {
                      setStatus('idle');
                      setErrorMessage('');
                    }
                  }}
                  placeholder="Type your email..."
                  className="min-w-0 flex-1 bg-transparent pr-2 text-[13px] text-neutral-950 placeholder:text-neutral-400 focus:outline-hidden"
                />
                <button
                  type="submit"
                  disabled={status === 'loading'}
                  className="inline-flex shrink-0 items-center justify-center rounded-full bg-neutral-950 px-5 py-2.5 text-[12.5px] font-semibold text-neutral-50 transition-opacity hover:opacity-90 cursor-pointer disabled:opacity-60"
                >
                  {status === 'loading' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <span>Subscribe</span>
                  )}
                </button>
              </form>
            )}
            {status === 'error' && errorMessage && (
              <p className="mt-2 pl-3 text-[11.5px] font-medium text-red-600" role="alert">
                {errorMessage}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

interface NewsletterFloatingCardProps {
  soundEnabled?: boolean;
  /** Suppress showing when another modal is active or on private/checkout routes */
  suppress?: boolean;
  delayMs?: number;
}

export const NewsletterFloatingCard: React.FC<NewsletterFloatingCardProps> = ({
  soundEnabled = true,
  suppress = false,
  delayMs = 2500,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const shouldOfferCard = useCallback((): boolean => {
    try {
      if (localStorage.getItem(SUBSCRIBED_STORAGE_KEY) === 'true') return false;
      const dismissedAtRaw = localStorage.getItem(POPUP_DISMISSED_AT_KEY);
      if (dismissedAtRaw) {
        const dismissedAt = Number(dismissedAtRaw);
        if (Number.isFinite(dismissedAt) && Date.now() - dismissedAt < POPUP_DISMISS_COOLDOWN_MS) {
          return false;
        }
      }
      return true;
    } catch {
      return true;
    }
  }, []);

  useEffect(() => {
    if (suppress || isOpen) return;
    if (!shouldOfferCard()) return;

    const timer = window.setTimeout(() => {
      if (shouldOfferCard()) {
        setIsOpen(true);
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [suppress, isOpen, delayMs, shouldOfferCard]);

  const handleClose = useCallback(() => {
    playSound('click', soundEnabled);
    setIsOpen(false);
    try {
      localStorage.setItem(POPUP_DISMISSED_AT_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
  }, [soundEnabled]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned)) {
      setErrorMessage('Please enter a valid email address.');
      setStatus('error');
      return;
    }

    playSound('click', soundEnabled);
    setStatus('loading');
    setErrorMessage('');

    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleaned, source: 'floating_card' }),
      });

      const payload = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || 'Could not subscribe right now.');
      }

      setStatus('success');
      setEmail('');
      try {
        localStorage.setItem(SUBSCRIBED_STORAGE_KEY, 'true');
      } catch {
        // ignore storage errors
      }
      window.setTimeout(() => {
        setIsOpen(false);
      }, 1800);
    } catch (err) {
      setStatus('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      );
    }
  };

  if (!isOpen || suppress) return null;

  return (
    <aside
      aria-label="Monday SaaS Digest signup"
      className="fixed bottom-3 left-3 right-3 sm:right-auto sm:bottom-5 sm:left-5 z-[55] sm:w-[444px] max-w-[calc(100vw-1.5rem)] animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="relative text-left hyphens-none rounded-[22px] border border-neutral-200/90 bg-surface p-2.5 shadow-[0_14px_42px_rgba(15,23,42,0.16)]">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close newsletter card"
          title="Close"
          className="absolute right-2.5 top-2.5 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-neutral-100 text-neutral-500 transition-colors hover:bg-neutral-200 hover:text-neutral-900 cursor-pointer"
        >
          <X className="h-3.5 w-3.5 stroke-[2.25]" />
        </button>

        <div className="flex items-stretch gap-3.5">
          {/* Desktop/tablet editorial artwork tile */}
          <div
            aria-hidden="true"
            className="hidden sm:flex relative w-[112px] shrink-0 overflow-hidden rounded-[15px] items-center justify-center select-none"
            style={{
              background:
                'radial-gradient(circle at 20% 20%, #60a5fa 0%, #2563eb 38%, #1e3a8a 72%, #0b1120 100%)',
            }}
          >
            <div
              className="pointer-events-none absolute -top-5 -left-4 h-24 w-24 rounded-full blur-xl opacity-70"
              style={{ background: 'radial-gradient(circle, #93c5fd 0%, transparent 72%)' }}
            />
            <div
              className="pointer-events-none absolute -bottom-6 -right-4 h-24 w-24 rounded-full blur-xl opacity-55"
              style={{ background: 'radial-gradient(circle, #38bdf8 0%, transparent 72%)' }}
            />
            <svg
              viewBox="0 0 128 100"
              width="66"
              height="52"
              className="relative z-10 drop-shadow-[0_6px_16px_rgba(255,255,255,0.28)]"
            >
              <defs>
                <linearGradient id="nl-float-body" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
                  <stop offset="60%" stopColor="#eff6ff" stopOpacity="0.88" />
                  <stop offset="100%" stopColor="#bfdbfe" stopOpacity="0.82" />
                </linearGradient>
                <linearGradient id="nl-float-flap" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
                  <stop offset="100%" stopColor="#dbeafe" stopOpacity="0.86" />
                </linearGradient>
              </defs>
              <path
                d="M18 14 H110 C116 14 119 19 114 23 L69 54 C66 56.5 62 56.5 59 54 L14 23 C9 19 12 14 18 14 Z"
                fill="url(#nl-float-flap)"
              />
              <path
                d="M11 32 C11 29.5 14 28 16 29.6 L57.5 58.8 C61.4 61.5 66.6 61.5 70.5 58.8 L112 29.6 C114 28 117 29.5 117 32 V72 C117 82 109 89 99 89 H29 C19 89 11 82 11 72 V32 Z"
                fill="url(#nl-float-body)"
              />
            </svg>
          </div>

          {/* Right compact editorial copy + integrated pill input */}
          <div className="min-w-0 flex-1 py-1 pl-1 pr-2 sm:pl-0 sm:pr-2">
            <div className="flex items-center gap-2 pr-6">
              {/* Mobile mini glowing envelope tile */}
              <span
                aria-hidden="true"
                className="flex sm:hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                style={{
                  background:
                    'radial-gradient(circle at 20% 20%, #60a5fa 0%, #2563eb 45%, #172554 100%)',
                }}
              >
                <svg viewBox="0 0 128 100" width="18" height="14">
                  <path
                    d="M18 14 H110 C116 14 119 19 114 23 L69 54 C66 56.5 62 56.5 59 54 L14 23 C9 19 12 14 18 14 Z"
                    fill="#ffffff"
                    fillOpacity="0.95"
                  />
                  <path
                    d="M11 32 C11 29.5 14 28 16 29.6 L57.5 58.8 C61.4 61.5 66.6 61.5 70.5 58.8 L112 29.6 C114 28 117 29.5 117 32 V72 C117 82 109 89 99 89 H29 C19 89 11 82 11 72 V32 Z"
                    fill="#eff6ff"
                    fillOpacity="0.92"
                  />
                </svg>
              </span>
              <h3 className="text-[16px] sm:text-[17px] font-medium tracking-[-0.02em] leading-[1.2] text-neutral-950">
                Get the{' '}
                <span className="font-serif italic font-normal text-blue-gradient">
                  Monday Digest
                </span>
              </h3>
            </div>

            <p className="mt-1 text-[12px] leading-snug text-neutral-500">
              Top SaaS launches and founder deals every Monday. No noise.
            </p>

            <div className="mt-3">
              {status === 'success' ? (
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/80 px-3 py-1.5 text-[11.5px] font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>You&apos;re in. See you Monday.</span>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="flex items-center rounded-full border border-neutral-200/80 bg-neutral-100/90 p-1 pl-3.5 transition-all focus-within:border-neutral-300 focus-within:bg-surface"
                >
                  <label htmlFor="newsletter-floating-email" className="sr-only">
                    Email address
                  </label>
                  <input
                    id="newsletter-floating-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (status === 'error') {
                        setStatus('idle');
                        setErrorMessage('');
                      }
                    }}
                    placeholder="Type your email..."
                    className="min-w-0 flex-1 bg-transparent pr-1.5 text-[12px] text-neutral-950 placeholder:text-neutral-400 focus:outline-hidden"
                  />
                  <button
                    type="submit"
                    disabled={status === 'loading'}
                    className="inline-flex shrink-0 items-center justify-center rounded-full bg-neutral-950 px-3.5 py-1.5 text-[11.5px] font-semibold text-neutral-50 transition-opacity hover:opacity-90 cursor-pointer disabled:opacity-60"
                  >
                    {status === 'loading' ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <span>Subscribe</span>
                    )}
                  </button>
                </form>
              )}
              {status === 'error' && errorMessage && (
                <p className="mt-1 pl-2 text-[11px] font-medium text-red-600" role="alert">
                  {errorMessage}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
