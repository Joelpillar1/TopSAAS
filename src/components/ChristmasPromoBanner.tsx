import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Clock, Gift, Snowflake, Sparkles, X } from 'lucide-react';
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

  const shortCountdownText = `${Number(timeLeft.days)}d ${Number(timeLeft.hours)}h ${Number(timeLeft.minutes)}m`;

  return (
    <>
      {/* ── Desktop: slim sticky promo bar above the top nav / whole page ── */}
      <div className="hidden md:block sticky top-0 z-50 h-10 w-full overflow-hidden bg-neutral-950 text-white shadow-[0_1px_0_rgba(255,255,255,0.08)]">
        <div className="relative mx-auto flex h-full w-full items-center justify-center gap-2.5 px-12 sm:gap-3.5 sm:px-14">
          <p className="truncate text-[12.5px] font-bold tracking-tight text-amber-300 sm:text-[13px]">
            Christmas Promo: 60% off Verified Launch — $5.99
          </p>
          <span className="hidden shrink-0 whitespace-nowrap text-[12px] font-medium text-neutral-400 sm:inline">
            ends in <span className="font-mono-num">{shortCountdownText}</span>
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
        {/* Subtle festive top hairline + ambient glows */}
        <div className="h-[2px] w-full bg-gradient-to-r from-rose-500 via-amber-300 to-emerald-400" aria-hidden="true" />
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_140%_at_0%_0%,rgba(244,63,94,0.12),transparent_45%),radial-gradient(120%_140%_at_100%_0%,rgba(16,185,129,0.10),transparent_45%)]"
          aria-hidden="true"
        />
        <Snowflake className="pointer-events-none absolute -right-2 -top-3 h-16 w-16 text-white/[0.04]" aria-hidden="true" />

        <div className="relative flex items-center gap-2.5 px-3.5 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
          <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 via-red-500 to-amber-500 text-white shadow-[0_6px_16px_rgba(239,68,68,0.28)] ring-1 ring-white/15">
            <Gift className="h-5 w-5" strokeWidth={2.2} />
            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-300 text-neutral-950 ring-2 ring-neutral-950">
              <Sparkles className="h-2.5 w-2.5" />
            </span>
          </span>

          <div className="min-w-0 flex-1">
            <p className="truncate text-[9.5px] font-extrabold uppercase leading-none tracking-[0.14em] text-amber-300">
              Christmas Promo
            </p>
            <div className="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
              <span className="text-[18px] font-black leading-none tracking-tight text-white">$5.99</span>
              <span className="text-[10px] font-bold leading-none text-neutral-500 line-through">$15</span>
              <span className="truncate text-[10px] font-semibold leading-none text-neutral-300">Verified Launch</span>
            </div>
            <p className="mt-1.5 flex items-center gap-1 truncate text-[10px] font-semibold leading-none text-neutral-400">
              <Clock className="h-2.5 w-2.5 shrink-0 text-neutral-500" />
              <span>
                Ends in <span className="font-mono-num text-neutral-300">{shortCountdownText}</span>
              </span>
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              data-ml-goal="checkout_click"
              onClick={() => {
                playSound('click', soundEnabled);
                onClaimOffer();
              }}
              className="inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-3 text-[12px] font-black text-neutral-950 shadow-[0_4px_14px_rgba(251,191,36,0.25)] transition-all active:scale-[0.97] cursor-pointer"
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
              className="flex h-8 w-7 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
