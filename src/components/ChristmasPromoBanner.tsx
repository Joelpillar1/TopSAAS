import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Clock, Snowflake, X } from 'lucide-react';
import { playSound } from '../utils/sound';
import { ChristmasCap } from './TopSAASLogo';

interface ChristmasPromoBannerProps {
  onDismiss: () => void;
  onClaimOffer: () => void;
  soundEnabled: boolean;
}

// Christmas Promo ending on Christmas Day — Dec 25, 2026 23:59:59 UTC
export const CHRISTMAS_SALE_END_TIMESTAMP = Date.UTC(2026, 11, 25, 23, 59, 59);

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

function useChristmasCountdown() {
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

  const daysNum = Number(timeLeft.days);
  const countdownText = `${daysNum}d ${timeLeft.hours}h ${timeLeft.minutes}m ${timeLeft.seconds}s`;
  return { expired, timeLeft, daysNum, countdownText };
}

export const ChristmasPromoBanner: React.FC<ChristmasPromoBannerProps> = ({
  onDismiss,
  onClaimOffer,
  soundEnabled,
}) => {
  const { expired, timeLeft, daysNum, countdownText } = useChristmasCountdown();

  if (expired) return null;

  return (
    <>
      {/* ── Desktop: slim sticky promo bar above the top nav / whole page ── */}
      <div className="hidden md:block sticky top-0 z-50 h-10 w-full overflow-hidden bg-neutral-950 text-white shadow-[0_1px_0_rgba(255,255,255,0.08)]">
        <div className="relative mx-auto flex h-full w-full items-center justify-center gap-2.5 px-12 sm:gap-3.5 sm:px-14">
          <p className="truncate text-[12.5px] font-bold tracking-tight text-amber-300 sm:text-[13px]">
            Christmas Promo: 60% off Verified Launch — $5.99
          </p>
          <span className="hidden shrink-0 whitespace-nowrap text-[12px] font-medium text-neutral-400 sm:inline">
            ends in <span className="font-mono-num">{countdownText}</span>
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

      {/* ── Mobile: fixed bottom offer bar ── */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-[60] overflow-hidden border-t border-white/10 bg-neutral-950 text-white shadow-[0_-12px_36px_rgba(2,6,23,0.38)]">
        {/* Subtle ambient glows */}
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_140%_at_0%_0%,rgba(244,63,94,0.12),transparent_45%),radial-gradient(120%_140%_at_100%_0%,rgba(16,185,129,0.10),transparent_45%)]"
          aria-hidden="true"
        />
        <Snowflake className="pointer-events-none absolute -right-2 -top-3 h-16 w-16 text-white/[0.04]" aria-hidden="true" />

        <div className="relative flex items-center gap-2 px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] min-[380px]:gap-2.5 min-[380px]:px-3.5">
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-white via-sky-50 to-blue-100 shadow-[0_6px_16px_rgba(2,6,23,0.35)] ring-1 ring-white/25 min-[380px]:h-11 min-[380px]:w-11">
            <ChristmasCap className="left-1/2 top-1/2 h-7.5 w-8.5 -translate-x-1/2 -translate-y-1/2 min-[380px]:h-8 min-[380px]:w-9" />
          </span>

          <div className="min-w-0 flex-1">
            <p className="truncate text-[9.5px] font-extrabold uppercase leading-none tracking-[0.14em] text-amber-300">
              Christmas Promo
            </p>
            <div className="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
              <span className="text-[17px] font-black leading-none tracking-tight text-white min-[380px]:text-[18px]">$5.99</span>
              <span className="text-[10px] font-bold leading-none text-neutral-500 line-through">$15</span>
              <span className="truncate text-[10px] font-semibold leading-none text-neutral-300">Verified Launch</span>
            </div>
            <p className="mt-1.5 flex items-center gap-1 whitespace-nowrap text-[10px] font-semibold leading-none text-neutral-400">
              <Clock className="h-2.5 w-2.5 shrink-0 text-amber-300/80" />
              <span>
                Ends in{' '}
                <span className="font-mono-num font-bold text-neutral-200">
                  {daysNum}d {timeLeft.hours}h {timeLeft.minutes}m{' '}
                  <span className="text-amber-300">{timeLeft.seconds}s</span>
                </span>
              </span>
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-0.5 min-[380px]:gap-1">
            <button
              type="button"
              data-ml-goal="checkout_click"
              onClick={() => {
                playSound('click', soundEnabled);
                onClaimOffer();
              }}
              className="inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-2.5 text-[12px] font-black text-neutral-950 shadow-[0_4px_14px_rgba(251,191,36,0.25)] transition-all active:scale-[0.97] cursor-pointer min-[380px]:px-3"
            >
              <span>Claim</span>
              <ArrowUpRight className="h-3.5 w-3.5 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={() => {
                playSound('click', soundEnabled);
                onDismiss();
              }}
              aria-label="Dismiss Christmas promo"
              className="flex h-8 w-6.5 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-white/10 hover:text-white cursor-pointer min-[380px]:w-7"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

interface ChristmasPromoReopenButtonProps {
  onOpen: () => void;
  soundEnabled: boolean;
}

/** Compact always-available trigger shown after the promo is dismissed. */
export const ChristmasPromoReopenButton: React.FC<ChristmasPromoReopenButtonProps> = ({
  onOpen,
  soundEnabled,
}) => {
  const { expired, timeLeft, daysNum, countdownText } = useChristmasCountdown();
  if (expired) return null;

  return (
    <button
      type="button"
      onClick={() => {
        playSound('click', soundEnabled);
        onOpen();
      }}
      aria-label={`Show Christmas promo offer — 60% OFF, ends in ${countdownText}`}
      className="group fixed right-3.5 bottom-[max(0.875rem,calc(0.5rem+env(safe-area-inset-bottom)))] z-50 flex flex-col items-center rounded-2xl border border-amber-300/30 bg-neutral-950/95 px-2.5 pt-2 pb-1.5 text-amber-300 shadow-[0_10px_28px_rgba(2,6,23,0.42)] ring-1 ring-white/5 backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-amber-300/50 hover:bg-neutral-900 active:scale-[0.97] cursor-pointer sm:right-5 sm:bottom-5 sm:px-3"
    >
      <span className="inline-flex items-center justify-center gap-1.5 text-[11.5px] font-black leading-none tracking-tight text-amber-300">
        <span className="relative flex h-3.5 w-4 shrink-0 items-center justify-center">
          <ChristmasCap className="inset-0 h-full w-full" />
        </span>
        <span className="whitespace-nowrap">60% OFF</span>
      </span>

      <span className="mt-1.5 inline-flex items-center justify-center gap-1 rounded-lg bg-white/[0.07] px-2 py-0.5 ring-1 ring-inset ring-white/[0.08]">
        <Clock className="h-2.5 w-2.5 shrink-0 text-amber-300/80" />
        <span className="whitespace-nowrap font-mono-num text-[9.5px] font-bold leading-none tracking-tight text-neutral-200">
          {daysNum}d {timeLeft.hours}h {timeLeft.minutes}m{' '}
          <span className="text-amber-300">{timeLeft.seconds}s</span>
        </span>
      </span>
    </button>
  );
};
