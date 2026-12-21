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

/** Crisp SVG of Father Christmas riding a sleigh/chariot pulled by a reindeer. */
const SantaSleighIcon: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 88 40"
    className={`shrink-0 overflow-visible ${className}`}
  >
    {/* Reins */}
    <path
      d="M 41 21 Q 52 24 62 20"
      fill="none"
      stroke="#FCD34D"
      strokeWidth="1.2"
      strokeLinecap="round"
    />

    {/* Sleigh / Chariot runners */}
    <path
      d="M 6 33 L 35 33 Q 40 33 41 28"
      fill="none"
      stroke="#FBBF24"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <path d="M 13 33 L 13 29 M 29 33 L 29 29" stroke="#F59E0B" strokeWidth="1.6" strokeLinecap="round" />

    {/* Sleigh body */}
    <path
      d="M 7 22 Q 8 30 16 30 L 32 30 Q 37 30 38 22 L 31 22 Q 29 25 22 25 Q 15 25 12 19 Z"
      fill="#DC2626"
      stroke="#FCA5A5"
      strokeWidth="0.8"
      strokeLinejoin="round"
    />
    <path d="M 10 25 L 35 25" stroke="#FCD34D" strokeWidth="1.2" strokeLinecap="round" />

    {/* Father Christmas */}
    <circle cx="21" cy="18" r="4.5" fill="#DC2626" />
    <circle cx="21" cy="12" r="3.4" fill="#FDE68A" />
    {/* Beard */}
    <path d="M 17.8 13.2 Q 21 18.2 24.2 13.2 Z" fill="#FFFFFF" />
    {/* Santa Hat */}
    <path d="M 17.5 10.6 Q 21 4.5 25.5 9.2 Z" fill="#EF4444" />
    <rect x="17.2" y="9.8" width="7.4" height="2" rx="1" fill="#FFFFFF" />
    <circle cx="25.8" cy="9.4" r="1.4" fill="#FFFFFF" />

    {/* Reindeer */}
    <g>
      {/* Legs */}
      <path
        d="M 59 25 L 55 33 M 62 25 L 61 33 M 69 25 L 71 33 M 72 25 L 77 32"
        stroke="#92400E"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Body */}
      <ellipse cx="66" cy="22.5" rx="8" ry="4.5" fill="#B45309" />
      {/* Gold collar */}
      <path d="M 70 18.8 L 72.5 24" stroke="#FBBF24" strokeWidth="1.6" strokeLinecap="round" />
      {/* Neck & Head */}
      <path d="M 71 21 L 75 14 L 81 15.5 L 79 18.5 L 74 18 Z" fill="#B45309" />
      {/* Red nose */}
      <circle cx="81.2" cy="16" r="1.5" fill="#EF4444" />
      {/* Antlers */}
      <path
        d="M 75 14 L 74 8 M 74 11 L 71.5 9.5 M 76.5 14 L 78 8.5 M 77.5 11 L 80 9.5"
        stroke="#FDE68A"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </g>
  </svg>
);

export const ChristmasPromoBanner: React.FC<ChristmasPromoBannerProps> = ({
  onDismiss,
  onClaimOffer,
  soundEnabled,
}) => {
  const { expired, timeLeft, daysNum } = useChristmasCountdown();

  if (expired) return null;

  return (
    <>
      {/* ── Desktop: festive deep-crimson sticky promo bar with Santa sleigh ── */}
      <div className="hidden md:block sticky top-0 z-50 h-10 w-full overflow-hidden border-b border-red-950/60 bg-gradient-to-r from-[#5c0a12] via-[#83111d] to-[#5c0a12] text-white shadow-[0_2px_10px_rgba(92,10,18,0.35)]">
        {/* Subtle snow dust dots */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-55"
          style={{
            backgroundImage:
              'radial-gradient(circle at 8% 30%, rgba(255,255,255,0.75) 1.2px, transparent 1.4px), radial-gradient(circle at 18% 75%, rgba(255,255,255,0.5) 1px, transparent 1.2px), radial-gradient(circle at 29% 22%, rgba(255,255,255,0.65) 1.2px, transparent 1.4px), radial-gradient(circle at 42% 80%, rgba(255,255,255,0.45) 1px, transparent 1.2px), radial-gradient(circle at 58% 20%, rgba(255,255,255,0.6) 1.2px, transparent 1.4px), radial-gradient(circle at 71% 72%, rgba(255,255,255,0.5) 1px, transparent 1.2px), radial-gradient(circle at 84% 28%, rgba(255,255,255,0.7) 1.2px, transparent 1.4px), radial-gradient(circle at 93% 68%, rgba(255,255,255,0.55) 1px, transparent 1.2px)',
            backgroundSize: '420px 44px',
          }}
        />

        <div className="relative mx-auto flex h-full w-full items-center justify-center gap-3 px-12 sm:px-14">
          {/* Father Christmas riding up & down on his chariot */}
          <span className="inline-flex items-center gap-1.5 shrink-0">
            <SantaSleighIcon className="h-7 w-14 animate-santa-ride drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]" />
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.12em] text-white/95">
              <span className="h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.9)]" />
              Christmas
            </span>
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
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white px-3.5 py-1 text-[12px] font-black text-[#7f131f] shadow-[0_2px_8px_rgba(0,0,0,0.2)] transition-all hover:bg-amber-50 hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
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
            aria-label="Dismiss Christmas promo"
            className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-white/70 transition-colors hover:bg-white/15 hover:text-white cursor-pointer sm:right-5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* ── Mobile: fixed bottom offer bar ── */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-[60] overflow-hidden border-t border-red-950/60 bg-gradient-to-r from-[#5c0a12] via-[#83111d] to-[#5c0a12] text-white shadow-[0_-12px_36px_rgba(92,10,18,0.42)]">
        {/* Subtle snow dust + ambient glow */}
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{
            backgroundImage:
              'radial-gradient(circle at 12% 28%, rgba(255,255,255,0.7) 1.1px, transparent 1.3px), radial-gradient(circle at 35% 78%, rgba(255,255,255,0.45) 1px, transparent 1.2px), radial-gradient(circle at 64% 24%, rgba(255,255,255,0.6) 1.1px, transparent 1.3px), radial-gradient(circle at 88% 72%, rgba(255,255,255,0.5) 1px, transparent 1.2px)',
            backgroundSize: '260px 64px',
          }}
          aria-hidden="true"
        />
        <Snowflake className="pointer-events-none absolute -right-2 -top-3 h-16 w-16 text-white/[0.08]" aria-hidden="true" />

        <div className="relative flex items-center gap-2 px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] min-[380px]:gap-2.5 min-[380px]:px-3.5">
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-white via-rose-50 to-amber-50 shadow-[0_6px_16px_rgba(40,4,10,0.38)] ring-1 ring-white/30 min-[380px]:h-11 min-[380px]:w-11">
            <ChristmasCap className="left-1/2 top-1/2 h-7.5 w-8.5 -translate-x-1/2 -translate-y-1/2 min-[380px]:h-8 min-[380px]:w-9" />
          </span>

          <div className="min-w-0 flex-1">
            <p className="truncate text-[9.5px] font-extrabold uppercase leading-none tracking-[0.14em] text-amber-300">
              Christmas Promo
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
              className="inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-white px-2.5 text-[12px] font-black text-[#7f131f] shadow-[0_4px_14px_rgba(0,0,0,0.22)] transition-all hover:bg-amber-50 active:scale-[0.97] cursor-pointer min-[380px]:px-3"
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
      aria-label={`Show Christmas promo offer — 60% OFF, ends in ${countdownText}`}
      className="group fixed right-3.5 bottom-[max(0.875rem,calc(0.5rem+env(safe-area-inset-bottom)))] z-50 flex flex-col items-center rounded-2xl border border-amber-300/40 bg-gradient-to-b from-[#83111d] to-[#5c0a12] px-2.5 pt-2 pb-1.5 text-amber-300 shadow-[0_10px_28px_rgba(92,10,18,0.45)] ring-1 ring-white/10 backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-amber-300/65 hover:brightness-110 active:scale-[0.97] cursor-pointer sm:right-5 sm:bottom-5 sm:px-3"
    >
      <span className="inline-flex items-center justify-center gap-1.5 text-[11.5px] font-black leading-none tracking-tight text-amber-300">
        <span className="relative flex h-3.5 w-4 shrink-0 items-center justify-center">
          <ChristmasCap className="inset-0 h-full w-full" />
        </span>
        <span className="whitespace-nowrap">60% OFF</span>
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
