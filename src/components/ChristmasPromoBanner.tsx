import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Gift, Snowflake, X } from 'lucide-react';
import { playSound } from '../utils/sound';

interface ChristmasPromoBannerProps {
  onDismiss: () => void;
  onClaimOffer: () => void;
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
  const desktopCountdownText = `${timeLeft.days}d ${timeLeft.hours}h ${timeLeft.minutes}m`;

  return (
    <>
      {/* ── Desktop: slim sticky promo bar above the top nav / whole page ── */}
      <div className="hidden md:block sticky top-0 z-50 h-10 w-full overflow-hidden bg-neutral-950 text-white shadow-[0_1px_0_rgba(255,255,255,0.08)]">
        <div className="relative mx-auto flex h-full w-full items-center justify-center gap-2.5 px-12 sm:gap-3.5 sm:px-14">
          <p className="truncate text-[12.5px] font-bold tracking-tight text-amber-300 sm:text-[13px]">
            Christmas Promo: 60% off Verified Launch — $5.99
          </p>
          <span className="hidden shrink-0 whitespace-nowrap text-[12px] font-medium text-neutral-400 sm:inline">
            ends in <span className="font-mono-num">{desktopCountdownText}</span>
          </span>
          <button
            type="button"
            data-ml-goal="checkout_click"
            onClick={() => {
              playSound('click', soundEnabled);
              onClaimOffer();
            }}
            className="shrink-0 whitespace-nowrap text-[12.5px] font-semibold text-white underline decoration-white/80 underline-offset-4 transition-colors hover:text-amber-300 hover:decoration-amber-300 cursor-pointer"
          >
            Claim offer
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              onDismiss();
            }}
            aria-label="Dismiss Christmas promo"
            className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-neutral-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer sm:right-5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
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
