import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  formatWeekDateRange,
  getWeekByNumber,
  getWeekInfo,
  WeekInfo,
} from '../utils/weeks';
import { playSound } from '../utils/sound';

interface CenterWeekTopBarProps {
  selectedWeek: WeekInfo | null;
  onSelectWeek: (week: WeekInfo | null) => void;
  launchCount?: number;
  soundEnabled: boolean;
  className?: string;
}

interface CountdownParts {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
}

function getCountdownParts(ms: number): CountdownParts {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    days: String(days),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}

export const CenterWeekTopBar: React.FC<CenterWeekTopBarProps> = ({
  selectedWeek,
  onSelectWeek,
  soundEnabled,
  className = '',
}) => {
  const [now, setNow] = useState(() => Date.now());
  const currentWeek = useMemo(() => getWeekInfo(now), [Math.floor(now / 60000)]);
  const [windowStartWeek, setWindowStartWeek] = useState(() =>
    Math.max(1, getWeekInfo().weekNumber - 2)
  );

  useEffect(() => {
    if (!selectedWeek?.isCurrent) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [selectedWeek?.isCurrent]);

  const visibleWeeks = useMemo(() => {
    const list: WeekInfo[] = [];
    for (let i = 0; i < 4; i++) {
      list.push(getWeekByNumber(windowStartWeek + i));
    }
    return list;
  }, [windowStartWeek]);

  const remainingMs = selectedWeek?.isCurrent ? Math.max(0, selectedWeek.end - now) : 0;
  const parts = getCountdownParts(remainingMs);
  const mobileLabel = selectedWeek
    ? selectedWeek.isCurrent
      ? `This Week · ${formatWeekDateRange(selectedWeek, '–')}`
      : `${selectedWeek.label} · ${formatWeekDateRange(selectedWeek, '–')}`
    : 'All-Time Leaderboard';

  return (
    <div
      className={`w-auto -mx-4 sm:mx-0 sm:w-full xl:w-auto xl:-mx-5 xl:-mt-2 xl:sticky xl:top-[var(--promo-banner-offset,0px)] z-30 rounded-none sm:rounded-2xl xl:rounded-none border-y sm:border border-neutral-200/80 xl:border-x-0 xl:border-t-0 bg-surface/80 backdrop-blur-xl supports-[backdrop-filter]:bg-surface/70 shadow-none sm:shadow-2xs xl:shadow-none ${className}`}
    >
      {/* Mobile-only top status row: active round + countdown */}
      <div className="flex sm:hidden items-center justify-between gap-2 px-3 pt-2 pb-1.5 border-b border-neutral-100">
        <div className="flex items-center gap-1.5 min-w-0">
          {selectedWeek?.isCurrent && (
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
          )}
          <span className="truncate text-[11.5px] font-extrabold text-neutral-900">
            {mobileLabel}
          </span>
        </div>

        {selectedWeek?.isCurrent && (
          <div
            className="inline-flex items-center gap-1 rounded-full border border-neutral-200/80 bg-neutral-100/80 px-2 py-0.5 shrink-0"
            aria-label={`Round ends in ${parts.days}d ${parts.hours}h ${parts.minutes}m ${parts.seconds}s`}
          >
            <span className="text-[9px] font-bold uppercase tracking-wider text-neutral-500">
              Ends
            </span>
            <span className="font-mono-num text-[10.5px] font-extrabold text-neutral-900 tabular-nums">
              {parts.days}d:{parts.hours}h:{parts.minutes}m:
              <span className="text-blue-600">{parts.seconds}s</span>
            </span>
          </div>
        )}
      </div>

      {/* Main row: 1-click week pills (+ desktop countdown) */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 sm:px-3 xl:px-4">
        <div className="flex items-center gap-1 min-w-0 flex-1 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              setWindowStartWeek((prev) => Math.max(1, prev - 1));
            }}
            disabled={windowStartWeek <= 1}
            aria-label="Previous weeks"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-200/60 hover:text-neutral-900 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              onSelectWeek(null);
            }}
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
              selectedWeek === null
                ? 'bg-ink-950 text-white shadow-2xs'
                : 'text-neutral-600 hover:bg-neutral-200/60 hover:text-neutral-950'
            }`}
          >
            All-Time
          </button>

          {visibleWeeks.map((week) => {
            const isSelected = selectedWeek?.weekNumber === week.weekNumber;
            const isFuture = week.weekNumber > currentWeek.weekNumber;
            const isCurrent = week.weekNumber === currentWeek.weekNumber;

            return (
              <button
                key={week.key}
                type="button"
                disabled={isFuture}
                aria-disabled={isFuture}
                onClick={() => {
                  if (isFuture) return;
                  playSound('click', soundEnabled);
                  onSelectWeek(week);
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold transition-all whitespace-nowrap ${
                  isSelected
                    ? 'bg-ink-950 text-white shadow-2xs cursor-pointer'
                    : isFuture
                      ? 'border border-dashed border-neutral-300/80 text-neutral-400 cursor-default'
                      : 'text-neutral-600 hover:bg-neutral-200/60 hover:text-neutral-950 cursor-pointer'
                }`}
                title={
                  isFuture
                    ? `${week.label} (${formatWeekDateRange(week, '–')}) · Upcoming`
                    : `${week.label} (${formatWeekDateRange(week, '–')})`
                }
              >
                {isCurrent && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                      isSelected ? 'bg-emerald-400' : 'bg-emerald-500'
                    }`}
                  />
                )}
                <span>{isCurrent ? 'This Week' : week.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              setWindowStartWeek((prev) => prev + 1);
            }}
            aria-label="Next weeks"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-200/60 hover:text-neutral-900 cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Desktop/tablet countdown */}
        {selectedWeek?.isCurrent && (
          <div
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-neutral-200/80 bg-neutral-100/70 px-2.5 py-1 backdrop-blur-xs shrink-0"
            aria-label={`Round ends in ${parts.days}d ${parts.hours}h ${parts.minutes}m ${parts.seconds}s`}
            title={`Ends ${formatWeekDateRange(selectedWeek, '–')}`}
          >
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-neutral-500">
              Ends
            </span>
            <span className="font-mono-num text-[11px] font-extrabold text-neutral-900 tabular-nums">
              {parts.days}d:{parts.hours}h:{parts.minutes}m:
              <span className="text-blue-600">{parts.seconds}s</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
