import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Compass, ArrowRight, Share2, Trash2 } from 'lucide-react';
import { ProductLogo } from './ProductLogo';
import { getWebsiteFavicon } from '../utils/logo';
import { WEEK_MS, getWeekByNumber, getWeekByOffset } from '../utils/weeks';
import { getProductSlug } from '../utils/slug';
import { navigateTo } from '../utils/nav';
import { playSound } from '../utils/sound';
import { useChristmasPromoActive, useVerifiedLaunchPriceLabel } from '../utils/verifiedLaunchPricing';

export interface ComingSoonLaunchViewProps {
  id: string;
  name: string;
  tagline: string;
  url: string;
  logoUrl?: string;
  scheduledLaunchWeek?: number;
  scheduledLaunchDate?: number;
  soundEnabled?: boolean;
  onExploreLive?: () => void;
  onUpgrade?: () => void;
  isUpgrading?: boolean;
  onWithdraw?: () => void;
  isWithdrawing?: boolean;
  onOpenDetails?: () => void;
  compact?: boolean;
}

interface CountdownParts {
  days: string;
  hours: string;
  mins: string;
  secs: string;
}

function computeCountdown(targetMs: number, nowMs: number): CountdownParts {
  const diff = Math.max(0, targetMs - nowMs);
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    mins: String(mins).padStart(2, '0'),
    secs: String(secs).padStart(2, '0'),
  };
}

function formatUtcLaunchDate(ts: number): string {
  const d = new Date(ts);
  const weekday = d.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
  const month = d.toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' });
  const day = d.toLocaleDateString('en-US', { day: 'numeric', timeZone: 'UTC' });
  const year = d.toLocaleDateString('en-US', { year: 'numeric', timeZone: 'UTC' });
  return `${weekday}, ${month} ${day}, ${year}`;
}

export const ComingSoonLaunchView: React.FC<ComingSoonLaunchViewProps> = ({
  id,
  name,
  tagline,
  url,
  logoUrl,
  scheduledLaunchWeek,
  scheduledLaunchDate,
  soundEnabled = false,
  onExploreLive,
  onUpgrade,
  isUpgrading = false,
  onWithdraw,
  isWithdrawing = false,
  onOpenDetails,
  compact = false,
}) => {
  const promoActive = useChristmasPromoActive();
  const verifiedPriceLabel = useVerifiedLaunchPriceLabel();

  const targetTimestamp = useMemo(() => {
    if (scheduledLaunchDate && Number(scheduledLaunchDate) > 0) {
      return Number(scheduledLaunchDate);
    }
    if (scheduledLaunchWeek != null && Number(scheduledLaunchWeek) > 0) {
      return getWeekByNumber(Number(scheduledLaunchWeek)).start;
    }
    return getWeekByOffset(1).start;
  }, [scheduledLaunchDate, scheduledLaunchWeek]);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // If the scheduled launch slot has already started (e.g. a submission queued
  // for the current week), roll the target forward to the next launch day so the
  // countdown keeps ticking instead of freezing at 00:00:00:00.
  const effectiveTarget = useMemo(() => {
    if (targetTimestamp > nowMs) return targetTimestamp;
    const missedWeeks = Math.floor((nowMs - targetTimestamp) / WEEK_MS) + 1;
    return targetTimestamp + missedWeeks * WEEK_MS;
  }, [targetTimestamp, nowMs]);

  const countdown = useMemo(
    () => computeCountdown(effectiveTarget, nowMs),
    [effectiveTarget, nowMs]
  );

  const formattedLaunchDate = useMemo(
    () => formatUtcLaunchDate(effectiveTarget),
    [effectiveTarget]
  );

  const handleShareLaunch = async () => {
    playSound('click', soundEnabled);
    const slug = getProductSlug({ id, name });
    const shareUrl = `${window.location.origin}/products/${slug}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `${name} — Launching on TopSAAS`,
          text: `${name} is launching on ${formattedLaunchDate} (00:00 UTC) on TopSAAS!`,
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or share failed; fall back to clipboard copy
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // Ignore clipboard errors in restricted contexts
    }
  };

  const handleExploreLive = () => {
    playSound('click', soundEnabled);
    if (onExploreLive) {
      onExploreLive();
      return;
    }
    navigateTo('/');
  };

  return (
    <div
      className={
        compact
          ? 'rounded-2xl border border-neutral-200 bg-surface px-4 py-7 sm:px-8 sm:py-9 shadow-xs'
          : 'mx-auto max-w-lg px-4 py-8 sm:py-12'
      }
    >
      <div className="mx-auto flex max-w-md flex-col items-center text-center">
        {/* Status Pill */}
        <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200/90 bg-orange-50 px-3.5 py-1 text-[11px] font-extrabold tracking-wider text-orange-600 uppercase">
          <span className="h-2 w-2 rounded-full bg-orange-500 animate-pulse" />
          Coming Soon
        </span>

        {/* Product Logo */}
        <div
          onClick={onOpenDetails}
          role={onOpenDetails ? 'button' : undefined}
          tabIndex={onOpenDetails ? 0 : undefined}
          onKeyDown={(e) => {
            if (onOpenDetails && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              onOpenDetails();
            }
          }}
          className={`mt-6 rounded-[22px] border border-neutral-200/80 bg-surface p-2 shadow-[0_10px_30px_rgba(15,23,42,0.08)] ${
            onOpenDetails ? 'cursor-pointer transition-transform hover:scale-[1.03]' : ''
          }`}
        >
          <ProductLogo
            src={logoUrl || getWebsiteFavicon(url)}
            alt={name}
            containerClassName="h-16 w-16 sm:h-[72px] sm:w-[72px] rounded-2xl overflow-hidden bg-neutral-50 flex items-center justify-center"
            iconClassName="h-8 w-8 text-neutral-400"
          />
        </div>

        {/* Product Name & Tagline */}
        <h2
          onClick={onOpenDetails}
          className={`mt-5 text-2xl sm:text-[28px] font-black tracking-tight text-neutral-950 ${
            onOpenDetails ? 'cursor-pointer hover:text-orange-600 transition-colors' : ''
          }`}
        >
          {name}
        </h2>
        <p className="mt-1.5 text-sm text-neutral-500 max-w-sm leading-relaxed">
          {tagline}
        </p>

        {/* Launch Date Pill */}
        <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-surface px-4 py-1.5 text-xs sm:text-[13px] text-neutral-600 shadow-2xs">
          <Calendar className="h-3.5 w-3.5 text-orange-500 shrink-0" />
          <span>
            Launching on{' '}
            <strong className="font-bold text-neutral-900">{formattedLaunchDate}</strong>{' '}
            <span className="text-neutral-400">(00:00 UTC)</span>
          </span>
        </div>

        {/* 4-Box Countdown Timer */}
        <div className="mt-6 flex w-full items-center justify-center gap-1.5 sm:gap-2.5">
          {[
            { label: 'DAYS', value: countdown.days, accent: false },
            { label: 'HOURS', value: countdown.hours, accent: false },
            { label: 'MINS', value: countdown.mins, accent: false },
            { label: 'SECS', value: countdown.secs, accent: true },
          ].map((unit, idx) => (
            <React.Fragment key={unit.label}>
              <div className="flex min-w-[64px] sm:min-w-[78px] flex-1 max-w-[84px] flex-col items-center justify-center rounded-2xl border border-neutral-200/90 bg-surface py-3 sm:py-3.5 shadow-2xs">
                <span
                  className={`text-xl sm:text-2xl font-black tabular-nums tracking-tight ${
                    unit.accent ? 'text-orange-500' : 'text-neutral-950'
                  }`}
                >
                  {unit.value}
                </span>
                <span
                  className={`mt-1 text-[9px] sm:text-[10px] font-extrabold tracking-widest uppercase ${
                    unit.accent ? 'text-orange-500' : 'text-neutral-400'
                  }`}
                >
                  {unit.label}
                </span>
              </div>
              {idx < 3 && (
                <span className="text-sm sm:text-base font-bold text-neutral-300 select-none">
                  :
                </span>
              )}
            </React.Fragment>
          ))}
        </div>

        {/* Optional Per-Product $9 Upgrade Banner */}
        {onUpgrade && (
          <div className="mt-6 flex w-full flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200/90 bg-amber-50/70 px-4 py-3 text-left">
            <div className="min-w-0">
              <p className="text-xs sm:text-[13px] font-bold text-neutral-950">
                Want to launch today?
              </p>
              <p className="text-[11px] sm:text-xs text-neutral-500 mt-0.5">
                Upgrade {name} for{' '}
                {promoActive && (
                  <span className="line-through text-neutral-400">$15</span>
                )}{' '}
                <strong>{verifiedPriceLabel}</strong> and skip the waiting period.
              </p>
            </div>
            <button
              type="button"
              onClick={onUpgrade}
              disabled={isUpgrading}
              className="shrink-0 rounded-xl bg-ink-950 px-4 py-2.5 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-ink-800 cursor-pointer disabled:opacity-60"
            >
              {isUpgrading ? 'Redirecting…' : 'Upgrade & Launch Today'}
            </button>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-6 flex w-full flex-col gap-2.5">
          <button
            type="button"
            onClick={handleShareLaunch}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-surface px-4 py-3 text-xs sm:text-sm font-bold text-neutral-800 shadow-2xs transition-colors hover:bg-neutral-50 cursor-pointer"
          >
            {copiedShare ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                <span>Launch Link Copied!</span>
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4 text-neutral-500" />
                <span>Share Launch</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExploreLive}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ink-950 px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-xs transition-colors hover:bg-ink-800 cursor-pointer"
          >
            <Compass className="h-4 w-4" />
            <span>Explore Live Launches</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Optional Withdraw Link (for founder's own pending tab) */}
        {onWithdraw && (
          <button
            type="button"
            onClick={onWithdraw}
            disabled={isWithdrawing}
            className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-semibold text-neutral-400 hover:text-red-600 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="h-3 w-3" />
            <span>{isWithdrawing ? 'Withdrawing...' : 'Withdraw Submission'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
