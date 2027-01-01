import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Clock, Megaphone, X } from 'lucide-react';
import { playSound } from '../utils/sound';
import { CHRISTMAS_SALE_END_TIMESTAMP } from '../utils/verifiedLaunchPricing';

interface ChristmasPromoBannerProps {
  onDismiss: () => void;
  onClaimOffer: () => void;
  soundEnabled: boolean;
}

// Christmas Promo ends on December 28, 2026 at 23:59:59 UTC (shared pricing deadline).
export { CHRISTMAS_SALE_END_TIMESTAMP } from '../utils/verifiedLaunchPricing';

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
    const timer = setInterval(() => {
      const remaining = targetMs - Date.now();
      if (remaining <= 0) {
        setExpired(true);
        return;
      }
      setTimeLeft(getRemainingTime(targetMs));
    }, 1000);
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
  const { expired, timeLeft, daysNum } = useChristmasCountdown();

  if (expired) return null;

  return (
    <>
      {/* ── Desktop: sleek 2027 New Year fixed top promo bar (instant show/hide) ── */}
      <div className="hidden md:block fixed inset-x-0 top-0 z-50 h-10 w-full overflow-hidden border-b border-blue-900/60 bg-gradient-to-r from-[#0b1120] via-[#172554] to-[#0b1120] text-white shadow-[0_2px_10px_rgba(11,17,32,0.35)]">
        {/* Subtle ambient sparkle dots */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{
            backgroundImage:
              'radial-gradient(circle at 8% 30%, rgba(251,191,36,0.75) 1.2px, transparent 1.4px), radial-gradient(circle at 18% 75%, rgba(147,197,253,0.55) 1px, transparent 1.2px), radial-gradient(circle at 29% 22%, rgba(255,255,255,0.65) 1.2px, transparent 1.4px), radial-gradient(circle at 42% 80%, rgba(251,191,36,0.45) 1px, transparent 1.2px), radial-gradient(circle at 58% 20%, rgba(147,197,253,0.65) 1.2px, transparent 1.4px), radial-gradient(circle at 71% 72%, rgba(255,255,255,0.5) 1px, transparent 1.2px), radial-gradient(circle at 84% 28%, rgba(251,191,36,0.7) 1.2px, transparent 1.4px), radial-gradient(circle at 93% 68%, rgba(147,197,253,0.55) 1px, transparent 1.2px)',
            backgroundSize: '420px 44px',
          }}
        />

        <div className="relative mx-auto flex h-full w-full items-center justify-center gap-3 px-12 sm:px-14">
          {/* 2027 Offer label */}
          <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.12em] text-amber-300">
            <Megaphone className="h-3 w-3 shrink-0" />
            2027 Offer
          </span>

          <span className="h-3.5 w-px bg-white/25 shrink-0" aria-hidden="true" />

          <p className="truncate text-[13px] font-extrabold tracking-tight text-white">
            60% off Verified Launch <span className="text-amber-300">— $5.99</span>{' '}
            <span className="text-[11px] font-semibold text-white/60 line-through">$15</span>
          </p>

          <span className="hidden lg:inline-block h-3.5 w-px bg-white/25 shrink-0" aria-hidden="true" />

          <span className="hidden lg:inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[12px] font-medium text-white/85">
            <span>Ends in</span>
            <span className="font-mono-num font-extrabold tracking-tight text-white">
              {daysNum}d {timeLeft.hours}h {timeLeft.minutes}m {timeLeft.seconds}s
            </span>
          </span>

          <span className="h-3.5 w-px bg-white/25 shrink-0" aria-hidden="true" />

          <button
            type="button"
            data-ml-goal="checkout_click"
            onClick={() => {
              playSound('click', soundEnabled);
              onClaimOffer();
            }}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white px-3.5 py-1 text-[12px] font-black text-[#0f172a] shadow-[0_2px_8px_rgba(0,0,0,0.2)] transition-all hover:bg-amber-50 hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
          >
            <span>Claim offer</span>
            <ArrowUpRight className="h-3.5 w-3.5 stroke-[2.5]" />
          </button>

          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              onDismiss();
            }}
            aria-label="Dismiss 2027 offer"
            className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-white/70 transition-colors hover:bg-white/15 hover:text-white cursor-pointer sm:right-5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* ── Mobile: fixed bottom offer bar ── */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-[60] overflow-hidden border-t border-blue-900/60 bg-gradient-to-r from-[#0b1120] via-[#172554] to-[#0b1120] text-white shadow-[0_-12px_36px_rgba(11,17,32,0.45)]">
        {/* Subtle ambient sparkle */}
        <div
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{
            backgroundImage:
              'radial-gradient(circle at 12% 28%, rgba(251,191,36,0.7) 1.1px, transparent 1.3px), radial-gradient(circle at 35% 78%, rgba(147,197,253,0.45) 1px, transparent 1.2px), radial-gradient(circle at 64% 24%, rgba(255,255,255,0.6) 1.1px, transparent 1.3px), radial-gradient(circle at 88% 72%, rgba(251,191,36,0.5) 1px, transparent 1.2px)',
            backgroundSize: '260px 64px',
          }}
          aria-hidden="true"
        />
        <Megaphone className="pointer-events-none absolute -right-2 -top-3 h-16 w-16 text-white/[0.06]" aria-hidden="true" />

        <div className="relative flex items-center gap-2 px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] min-[380px]:gap-2.5 min-[380px]:px-3.5">
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300/25 via-blue-500/25 to-blue-600/30 text-amber-300 shadow-[0_6px_16px_rgba(0,0,0,0.35)] ring-1 ring-amber-300/35 min-[380px]:h-11 min-[380px]:w-11">
            <Megaphone className="h-5 w-5" />
          </span>

          <div className="min-w-0 flex-1">
            <p className="truncate text-[9.5px] font-extrabold uppercase leading-none tracking-[0.14em] text-amber-300">
              New Year 2027 Offer
            </p>
            <div className="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
              <span className="text-[17px] font-black leading-none tracking-tight text-white min-[380px]:text-[18px]">$5.99</span>
              <span className="text-[10px] font-bold leading-none text-white/55 line-through">$15</span>
              <span className="truncate text-[10px] font-semibold leading-none text-white/90">Verified Launch</span>
            </div>
            <p className="mt-1.5 flex items-center gap-1 whitespace-nowrap text-[10px] font-semibold leading-none text-white/80">
              <Clock className="h-2.5 w-2.5 shrink-0 text-amber-300" />
              <span>
                Ends in{' '}
                <span className="font-mono-num font-bold text-white">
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
              className="inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-white px-2.5 text-[12px] font-black text-[#0f172a] shadow-[0_4px_14px_rgba(0,0,0,0.22)] transition-all hover:bg-amber-50 active:scale-[0.97] cursor-pointer min-[380px]:px-3"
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
              aria-label="Dismiss 2027 offer"
              className="flex h-8 w-6.5 items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/15 hover:text-white cursor-pointer min-[380px]:w-7"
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
      aria-label={`Show 2027 offer — $5.99 Verified Launch, ends in ${countdownText}`}
      className="group fixed right-3.5 bottom-[calc(9.25rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center rounded-2xl border border-amber-300/40 bg-gradient-to-b from-[#172554] to-[#0b1120] px-2.5 pt-2 pb-1.5 text-amber-300 shadow-[0_10px_28px_rgba(11,17,32,0.45)] ring-1 ring-white/10 backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-amber-300/65 hover:brightness-110 active:scale-[0.97] cursor-pointer sm:bottom-5 sm:right-[5.75rem] sm:px-3"
    >
      <span className="inline-flex items-center justify-center gap-1.5 text-[11.5px] font-black leading-none tracking-tight text-amber-300">
        <Megaphone className="h-3 w-3 shrink-0" />
        <span className="whitespace-nowrap">2027 · $5.99</span>
      </span>

      <span className="mt-1.5 inline-flex items-center justify-center gap-1 rounded-lg bg-black/25 px-2 py-0.5 ring-1 ring-inset ring-white/15">
        <Clock className="h-2.5 w-2.5 shrink-0 text-amber-300" />
        <span className="whitespace-nowrap font-mono-num text-[9.5px] font-bold leading-none tracking-tight text-white">
          {daysNum}d {timeLeft.hours}h {timeLeft.minutes}m{' '}
          <span className="text-amber-300">{timeLeft.seconds}s</span>
        </span>
      </span>
    </button>
  );
};
