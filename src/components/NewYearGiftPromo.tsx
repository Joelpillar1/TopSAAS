import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { X } from 'lucide-react';
import { playSound } from '../utils/sound';
import {
  CHRISTMAS_SALE_END_TIMESTAMP,
  useVerifiedLaunchPriceLabel,
} from '../utils/verifiedLaunchPricing';

const DISMISS_STORAGE_KEY = 'topsaas_ny_gift_dismissed';

/** Isometric closed blue-and-gold gift box SVG with soft floating shadow */
const ClosedGiftBoxSvg: React.FC<{ className?: string }> = ({ className = 'h-16 w-16' }) => (
  <svg viewBox="0 0 120 130" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    {/* Ground shadow */}
    <ellipse cx="60" cy="116" rx="34" ry="7" fill="#0f172a" fillOpacity="0.16" />

    {/* Gift box body — left face */}
    <path d="M24 58 L60 76 L60 110 L24 92 Z" fill="url(#gift-left)" />
    {/* Gift box body — right face */}
    <path d="M96 58 L60 76 L60 110 L96 92 Z" fill="url(#gift-right)" />

    {/* Vertical gold ribbon — left face */}
    <path d="M38 65 L46 69 L46 103 L38 99 Z" fill="url(#ribbon-gold-left)" />
    {/* Vertical gold ribbon — right face */}
    <path d="M82 65 L74 69 L74 103 L82 99 Z" fill="url(#ribbon-gold-right)" />

    {/* Lid — left rim */}
    <path d="M20 46 L60 66 L60 77 L20 57 Z" fill="#3B82F6" />
    {/* Lid — right rim */}
    <path d="M100 46 L60 66 L60 77 L100 57 Z" fill="#2563EB" />
    {/* Lid — top */}
    <path d="M60 27 L100 46 L60 66 L20 46 Z" fill="url(#gift-lid-top)" />

    {/* Ribbon on lid rim — left */}
    <path d="M36 54 L44 58 L44 69 L36 65 Z" fill="url(#ribbon-gold-left)" />
    {/* Ribbon on lid rim — right */}
    <path d="M84 54 L76 58 L76 69 L84 65 Z" fill="url(#ribbon-gold-right)" />

    {/* Ribbon across lid top (back-left to front-right) */}
    <path d="M40 36.5 L48 32.5 L84 54 L76 58 Z" fill="url(#ribbon-gold-top)" />
    {/* Ribbon across lid top (back-right to front-left) */}
    <path d="M80 36.5 L72 32.5 L36 54 L44 58 Z" fill="url(#ribbon-gold-top)" />

    {/* Bow tails */}
    <path d="M56 39 L44 53 L52 54 L59 42 Z" fill="#F59E0B" />
    <path d="M64 39 L76 53 L68 54 L61 42 Z" fill="#FBBF24" />

    {/* Bow left loop */}
    <path
      d="M58 38 C46 18 22 14 25 31 C27 42 46 43 58 39 Z"
      fill="url(#bow-gold)"
      stroke="#F59E0B"
      strokeWidth="0.75"
    />
    <path d="M54 36 C46 25 32 23 33 31 C34 36 46 37 54 36 Z" fill="#F59E0B" fillOpacity="0.4" />

    {/* Bow right loop */}
    <path
      d="M62 38 C74 18 98 14 95 31 C93 42 74 43 62 39 Z"
      fill="url(#bow-gold)"
      stroke="#F59E0B"
      strokeWidth="0.75"
    />
    <path d="M66 36 C74 25 88 23 87 31 C86 36 74 37 66 36 Z" fill="#F59E0B" fillOpacity="0.4" />

    {/* Bow center knot */}
    <circle cx="60" cy="36" r="7.5" fill="url(#knot-gold)" />

    <defs>
      <linearGradient id="gift-left" x1="24" y1="58" x2="60" y2="110" gradientUnits="userSpaceOnUse">
        <stop stopColor="#2563EB" />
        <stop offset="1" stopColor="#1D4ED8" />
      </linearGradient>
      <linearGradient id="gift-right" x1="96" y1="58" x2="60" y2="110" gradientUnits="userSpaceOnUse">
        <stop stopColor="#3B82F6" />
        <stop offset="1" stopColor="#1E40AF" />
      </linearGradient>
      <linearGradient id="gift-lid-top" x1="20" y1="27" x2="100" y2="66" gradientUnits="userSpaceOnUse">
        <stop stopColor="#93C5FD" />
        <stop offset="1" stopColor="#60A5FA" />
      </linearGradient>
      <linearGradient id="ribbon-gold-left" x1="38" y1="65" x2="46" y2="103" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FBBF24" />
        <stop offset="1" stopColor="#D97706" />
      </linearGradient>
      <linearGradient id="ribbon-gold-right" x1="82" y1="65" x2="74" y2="103" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FCD34D" />
        <stop offset="1" stopColor="#F59E0B" />
      </linearGradient>
      <linearGradient id="ribbon-gold-top" x1="36" y1="32" x2="84" y2="58" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FDE68A" />
        <stop offset="1" stopColor="#F59E0B" />
      </linearGradient>
      <linearGradient id="bow-gold" x1="25" y1="16" x2="95" y2="42" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FDE68A" />
        <stop offset="0.5" stopColor="#FCD34D" />
        <stop offset="1" stopColor="#F59E0B" />
      </linearGradient>
      <radialGradient id="knot-gold" cx="0.35" cy="0.3" r="0.7">
        <stop stopColor="#FEF08A" />
        <stop offset="0.6" stopColor="#FBBF24" />
        <stop offset="1" stopColor="#D97706" />
      </radialGradient>
    </defs>
  </svg>
);

/** Isometric popped-open blue-and-gold gift box SVG with warm inner glow */
const OpenGiftBoxSvg: React.FC<{ className?: string }> = ({ className = 'h-32 w-32' }) => (
  <svg viewBox="0 0 140 140" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    {/* Warm ambient glow */}
    <ellipse cx="64" cy="70" rx="46" ry="32" fill="url(#open-glow)" />

    {/* Base box — inside opening */}
    <path d="M62 56 L98 73 L62 91 L26 73 Z" fill="url(#inside-glow)" />
    {/* Inner left wall */}
    <path d="M26 73 L62 56 L62 72 L40 82 Z" fill="#94A3B8" fillOpacity="0.45" />
    {/* Inner right wall */}
    <path d="M98 73 L62 56 L62 72 L84 82 Z" fill="#CBD5E1" fillOpacity="0.45" />

    {/* Base box — left front face */}
    <path d="M26 73 L62 91 L62 124 L26 106 Z" fill="url(#open-left)" />
    {/* Base box — right front face */}
    <path d="M98 73 L62 91 L62 124 L98 106 Z" fill="url(#open-right)" />

    {/* Gold vertical ribbons on base */}
    <path d="M40 80 L48 84 L48 117 L40 113 Z" fill="url(#open-ribbon-l)" />
    <path d="M84 80 L76 84 L76 117 L84 113 Z" fill="url(#open-ribbon-r)" />

    {/* Tilted open lid group (gentle animated pop/bob) */}
    <g className="gift-lid-bob">
      <g transform="rotate(14 86 42)">
      {/* Lid side faces */}
      <path d="M52 44 L88 60 L88 69 L52 53 Z" fill="#2563EB" />
      <path d="M124 44 L88 60 L88 69 L124 53 Z" fill="#1D4ED8" />
      {/* Lid top */}
      <path d="M88 28 L124 44 L88 60 L52 44 Z" fill="url(#open-lid-top)" />

      {/* Lid ribbons */}
      <path d="M66 50 L74 54 L74 63 L66 59 Z" fill="#F59E0B" />
      <path d="M110 50 L102 54 L102 63 L110 59 Z" fill="#FBBF24" />
      <path d="M70 35 L77 32 L110 50 L102 54 Z" fill="#FCD34D" />
      <path d="M106 35 L99 32 L66 50 L74 54 Z" fill="#FCD34D" />

      {/* Bow tails */}
      <path d="M85 37 L74 49 L81 50 L87 39 Z" fill="#F59E0B" />
      <path d="M91 37 L102 49 L95 50 L89 39 Z" fill="#FBBF24" />

      {/* Bow loops */}
      <path d="M87 36 C77 18 56 15 58 29 C60 39 76 40 87 37 Z" fill="url(#open-bow-gold)" />
      <path d="M90 36 C100 18 121 15 119 29 C117 39 101 40 90 37 Z" fill="url(#open-bow-gold)" />
      <circle cx="88.5" cy="34.5" r="6.5" fill="url(#open-knot-gold)" />
      </g>
    </g>

    <defs>
      <radialGradient id="open-glow" cx="0.5" cy="0.5" r="0.5">
        <stop stopColor="#FDE68A" stopOpacity="0.65" />
        <stop offset="0.55" stopColor="#DBEAFE" stopOpacity="0.3" />
        <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="inside-glow" cx="0.5" cy="0.5" r="0.6">
        <stop stopColor="#FFFFFF" />
        <stop offset="1" stopColor="#94A3B8" />
      </radialGradient>
      <linearGradient id="open-left" x1="26" y1="73" x2="62" y2="124" gradientUnits="userSpaceOnUse">
        <stop stopColor="#2563EB" />
        <stop offset="1" stopColor="#1D4ED8" />
      </linearGradient>
      <linearGradient id="open-right" x1="98" y1="73" x2="62" y2="124" gradientUnits="userSpaceOnUse">
        <stop stopColor="#3B82F6" />
        <stop offset="1" stopColor="#1E40AF" />
      </linearGradient>
      <linearGradient id="open-lid-top" x1="52" y1="28" x2="124" y2="60" gradientUnits="userSpaceOnUse">
        <stop stopColor="#93C5FD" />
        <stop offset="1" stopColor="#60A5FA" />
      </linearGradient>
      <linearGradient id="open-ribbon-l" x1="40" y1="80" x2="48" y2="117" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FBBF24" />
        <stop offset="1" stopColor="#D97706" />
      </linearGradient>
      <linearGradient id="open-ribbon-r" x1="84" y1="80" x2="76" y2="117" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FCD34D" />
        <stop offset="1" stopColor="#F59E0B" />
      </linearGradient>
      <linearGradient id="open-bow-gold" x1="58" y1="16" x2="119" y2="40" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FDE68A" />
        <stop offset="0.5" stopColor="#FCD34D" />
        <stop offset="1" stopColor="#F59E0B" />
      </linearGradient>
      <radialGradient id="open-knot-gold" cx="0.35" cy="0.3" r="0.7">
        <stop stopColor="#FEF08A" />
        <stop offset="0.6" stopColor="#FBBF24" />
        <stop offset="1" stopColor="#D97706" />
      </radialGradient>
    </defs>
  </svg>
);

interface NewYearGiftPromoProps {
  soundEnabled: boolean;
  onClaimDeal: () => void;
}

export const NewYearGiftPromo: React.FC<NewYearGiftPromoProps> = ({
  soundEnabled,
  onClaimDeal,
}) => {
  const verifiedPriceLabel = useVerifiedLaunchPriceLabel();
  const [isOpen, setIsOpen] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [expired, setExpired] = useState(() => Date.now() >= CHRISTMAS_SALE_END_TIMESTAMP);

  useEffect(() => {
    if (expired) return;
    const remaining = CHRISTMAS_SALE_END_TIMESTAMP - Date.now();
    if (remaining <= 0) {
      setExpired(true);
      return;
    }
    const timer = setTimeout(() => setExpired(true), Math.min(remaining, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [expired]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    // Fire celebratory blue, gold & white confetti burst above the modal
    const colors = ['#2563EB', '#60A5FA', '#FBBF24', '#FDE68A', '#FFFFFF'];
    const burst = setTimeout(() => {
      try {
        confetti({
          particleCount: 55,
          spread: 72,
          startVelocity: 38,
          origin: { x: 0.5, y: 0.36 },
          colors,
          zIndex: 120,
        });
        confetti({
          particleCount: 28,
          angle: 60,
          spread: 55,
          origin: { x: 0.36, y: 0.42 },
          colors,
          zIndex: 120,
        });
        confetti({
          particleCount: 28,
          angle: 120,
          spread: 55,
          origin: { x: 0.64, y: 0.42 },
          colors,
          zIndex: 120,
        });
      } catch {}
    }, 90);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      clearTimeout(burst);
    };
  }, [isOpen]);

  if (expired || (dismissed && !isOpen)) return null;

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    playSound('click', soundEnabled);
    try {
      sessionStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } catch {}
    setDismissed(true);
  };

  const handleClaim = () => {
    playSound('click', soundEnabled);
    setIsOpen(false);
    onClaimDeal();
  };

  return (
    <>
      <style>{`
        @keyframes giftFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
        }
        @keyframes giftBoxPop {
          0% { opacity: 0; transform: scale(0.72) translateY(14px); }
          60% { opacity: 1; transform: scale(1.06) translateY(-4px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes giftLidBob {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(-4px) rotate(1.5deg); }
        }
        @keyframes giftModalIn {
          0% { opacity: 0; transform: scale(0.94) translateY(12px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes nyStreamIn {
          0% { opacity: 0; clip-path: inset(0 100% 0 0); transform: translateX(-8px); }
          20% { opacity: 1; }
          100% { opacity: 1; clip-path: inset(0 0 0 0); transform: translateX(0); }
        }
        @keyframes nyShimmer {
          0% { background-position: 200% 50%; }
          100% { background-position: -200% 50%; }
        }
        .gift-float {
          animation: giftFloat 2.8s ease-in-out infinite;
        }
        .gift-float:hover {
          animation: none;
          transform: translateY(-4px) scale(1.06);
        }
        .gift-box-pop {
          animation: giftBoxPop 560ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .gift-lid-bob {
          transform-box: fill-box;
          transform-origin: center;
          animation: giftLidBob 2.2s ease-in-out 560ms infinite;
        }
        .gift-modal-in {
          animation: giftModalIn 300ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .ny-stream-text {
          display: inline-block;
          background: linear-gradient(110deg, #0f172a 20%, #2563eb 42%, #f59e0b 52%, #0f172a 75%);
          background-size: 260% 100%;
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: nyStreamIn 950ms cubic-bezier(0.22, 1, 0.36, 1) both, nyShimmer 3.2s linear 950ms infinite;
        }
        html.dark .ny-stream-text {
          background: linear-gradient(110deg, #f8fafc 20%, #60a5fa 42%, #fbbf24 52%, #f8fafc 75%);
          background-size: 260% 100%;
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
        }
      `}</style>

      {/* Floating closed blue-and-gold gift button (mobile/tablet only — desktop uses right-rail card) */}
      {!dismissed && (
        <div className="fixed right-2 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-[56] xl:hidden md:right-3 md:bottom-20">
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss New Year offer"
            title="Dismiss"
            className="absolute -top-1 -right-1 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-neutral-200 bg-surface text-neutral-500 shadow-sm transition-colors hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer"
          >
            <X className="h-3 w-3 stroke-[2.5]" />
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              setIsOpen(true);
            }}
            aria-label="Open 60% off New Year deal"
            title={`60% OFF — Verified Launch ${verifiedPriceLabel}`}
            className="gift-float flex h-[72px] w-[72px] sm:h-20 sm:w-20 items-center justify-center rounded-2xl bg-transparent transition-transform duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <ClosedGiftBoxSvg className="h-full w-full drop-shadow-[0_6px_14px_rgba(37,99,235,0.28)]" />
          </button>
        </div>
      )}

      {/* Pop-up 60% OFF modal */}
      {isOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-year-gift-title"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="gift-modal-in flex w-full max-w-[340px] flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Detached Happy New Year card above the modal (streams in) */}
            <div className="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-white/60 bg-surface/95 px-5 py-3.5 text-[13.5px] font-black uppercase tracking-[0.12em] shadow-[0_10px_28px_rgba(15,23,42,0.22)] backdrop-blur-xs overflow-hidden">
              <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)] shrink-0" />
              <span className="ny-stream-text whitespace-nowrap">Happy New Year 2027</span>
              <span className="h-2 w-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.8)] shrink-0" />
            </div>

            <div className="relative w-full rounded-[28px] bg-gradient-to-b from-blue-50/90 via-surface to-surface px-7 pt-7 pb-7 text-center shadow-[0_24px_64px_rgba(15,23,42,0.28)] ring-1 ring-black/5">
              <button
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  setIsOpen(false);
                }}
                aria-label="Close offer modal"
                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 cursor-pointer"
              >
                <X className="h-4.5 w-4.5 stroke-[2]" />
              </button>

              {/* Open gift box artwork (pops in & lid bobs) */}
              <div className="gift-box-pop mx-auto flex items-center justify-center">
                <OpenGiftBoxSvg className="h-40 w-40" />
              </div>

            {/* Headline */}
            <h2
              id="new-year-gift-title"
              className="mt-1 text-[42px] font-black leading-[1.02] tracking-tight text-neutral-950"
            >
              60% OFF
            </h2>
            <p className="mt-1.5 text-[18px] font-extrabold uppercase tracking-[0.06em] text-neutral-900">
              VERIFIED LAUNCH
            </p>

            {/* Promo price box */}
            <div className="mt-5 flex w-full items-baseline justify-center gap-2.5 rounded-xl border border-dashed border-neutral-300 bg-surface px-4 py-3">
              <span className="font-mono-num text-[28px] font-black leading-none tracking-tight text-neutral-950">
                {verifiedPriceLabel}
              </span>
              <span className="font-mono-num text-[17px] font-bold leading-none text-neutral-400 line-through">
                $15
              </span>
            </div>

            <p className="mt-2.5 text-[11.5px] font-medium leading-snug text-neutral-500">
              Ends Jan 7 · 24h approval, DoFollow link &amp; Top-3 category pin
            </p>

            {/* Primary CTA */}
            <button
              type="button"
              data-ml-goal="checkout_click"
              onClick={handleClaim}
              className="btn-primary mt-4 w-full rounded-xl py-3.5 text-[14px] font-black uppercase tracking-[0.06em] text-white shadow-[0_8px_22px_rgba(37,99,235,0.3)] cursor-pointer"
            >
              Claim a deal
            </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
