import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Gift, Snowflake, X, Zap } from 'lucide-react';
import { playSound } from '../utils/sound';

interface ChristmasPromoBannerProps {
  onDismiss: () => void;
  onClaimOffer: () => void;
  onSeePricing?: () => void;
  soundEnabled: boolean;
}

// 5-day Christmas Promo ending Dec 23, 2026 23:59:59 UTC
export const CHRISTMAS_SALE_END_TIMESTAMP = Date.UTC(2026, 11, 23, 23, 59, 59);

export function getChristmasOfferDeadline(): number {
  return CHRISTMAS_SALE_END_TIMESTAMP;
}

export function getRemainingTime(targetMs: number) {
  const diff = Math.max(0, targetMs - Date.now());
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}

export const ChristmasPromoBanner: React.FC<ChristmasPromoBannerProps> = ({
  onDismiss,
  onClaimOffer,
  onSeePricing,
  soundEnabled,
}) => {
  const [targetMs] = useState<number>(() => getChristmasOfferDeadline());
  const [timeLeft, setTimeLeft] = useState(() => getRemainingTime(targetMs));
  const [expired, setExpired] = useState(() => Date.now() >= targetMs);

  useEffect(() => {
    if (expired) return;
    const update = () => {
      const remaining = targetMs - Date.now();
      if (remaining <= 0) {
        setExpired(true);
        return;
      }
      setTimeLeft(getRemainingTime(targetMs));
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [expired, targetMs]);

  if (expired) return null;

  const countdownText = `${timeLeft.days}d ${timeLeft.hours}h ${timeLeft.minutes}m ${timeLeft.seconds}s`;

  return (
    <>
      {/* ── Desktop: top banner above the top nav ── */}
      <div className="hidden md:block w-full relative z-50 overflow-hidden border-b border-red-200/70 bg-gradient-to-r from-red-50 via-white to-emerald-50/70 text-neutral-950">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(239,68,68,0.10),transparent_60%)]" aria-hidden="true" />
        <div className="relative mx-auto flex w-full max-w-[1440px] 2xl:max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6 xl:px-10 2xl:px-16 py-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-red-600">
              <Gift className="h-3 w-3 shrink-0" />
              Christmas Promo
            </span>
            <p className="truncate text-[13px] font-bold text-neutral-900">
              60% off Verified Launch —{' '}
              <span className="text-neutral-950">$5.99</span>{' '}
              <span className="text-neutral-400 line-through">$15</span>
            </p>
            <span className="hidden xl:inline-flex shrink-0 items-center gap-1.5 text-[11.5px] font-semibold text-neutral-500">
              <Zap className="h-3.5 w-3.5 text-blue-600 fill-blue-600/20" />
              Live in 24h · DoFollow · AI indexing
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white/90 px-2.5 py-1 font-mono-num text-[11.5px] font-black text-neutral-900 shadow-2xs">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-400">Ends in</span>
              <span>{countdownText}</span>
            </span>
            {onSeePricing && (
              <button
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  onSeePricing();
                }}
                className="hidden xl:inline text-xs font-bold text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer"
              >
                See pricing
              </button>
            )}
            <button
              type="button"
              data-ml-goal="checkout_click"
              onClick={() => {
                playSound('click', soundEnabled);
                onClaimOffer();
              }}
              className="btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-black shadow-md shadow-blue-600/20 active:scale-[0.98] transition-all cursor-pointer"
            >
              <span>Claim 60% off</span>
              <ArrowUpRight className="h-3.5 w-3.5 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={() => {
                playSound('click', soundEnabled);
                onDismiss();
              }}
              aria-label="Dismiss Christmas promo"
              className="flex h-7 w-7 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* ── Mobile: fixed bottom bar styled like a native bottom navigation bar ── */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-[60] overflow-hidden border-t border-white/10 bg-neutral-950 text-white shadow-[0_-8px_24px_rgba(15,23,42,0.28)]">
        {/* Festive red → gold → green accent */}
        <div className="h-[2px] w-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-500" aria-hidden="true" />
        {/* Subtle snowflake decorations */}
        <Snowflake className="pointer-events-none absolute -right-1 top-2 h-14 w-14 text-white/[0.06]" aria-hidden="true" />
        <Snowflake className="pointer-events-none absolute right-20 bottom-1 h-8 w-8 text-white/[0.05]" aria-hidden="true" />
        <div className="relative flex items-center justify-between gap-3 px-3.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-red-500 to-emerald-600 text-white shadow-sm">
              <Gift className="h-4 w-4" />
              <Snowflake className="absolute -right-1 -top-1 h-3 w-3 text-white/90" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[9.5px] font-extrabold uppercase tracking-wider leading-tight text-amber-300">
                🎄 Christmas Promo
              </p>
              <p className="truncate text-xs font-bold leading-tight text-white">
                60% off Verified Launch
              </p>
              <p className="truncate text-[10px] font-semibold leading-tight text-neutral-400">
                <span className="font-black text-white">$5.99</span>{' '}
                <span className="text-neutral-500 line-through">$15</span>
                <span className="mx-1 text-neutral-700">·</span>
                <span className="font-mono-num">Ends in {countdownText}</span>
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              data-ml-goal="checkout_click"
              onClick={() => {
                playSound('click', soundEnabled);
                onClaimOffer();
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-gradient px-3 py-2 text-[11px] font-extrabold text-white shadow-sm active:scale-[0.98] transition-all cursor-pointer"
            >
              <span>Claim</span>
              <ArrowUpRight className="h-3 w-3 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={() => {
                playSound('click', soundEnabled);
                onDismiss();
              }}
              aria-label="Dismiss Christmas promo"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
