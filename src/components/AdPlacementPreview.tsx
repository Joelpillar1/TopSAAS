import React from 'react';
import { Monitor, Smartphone, MapPin } from 'lucide-react';
import { VerifiedBadge } from './VerifiedBadge';

interface AdPlacementPreviewProps {
  variant: 'featured' | 'sponsored';
}

/**
 * Minimalist Desktop + Mobile wireframe preview showing buyers exactly
 * where Featured and Sponsored placements appear across TopSAAS.
 */
export const AdPlacementPreview: React.FC<AdPlacementPreviewProps> = ({ variant }) => {
  const isFeatured = variant === 'featured';

  return (
    <div className="max-w-3xl mx-auto mb-7 space-y-2.5">
      {/* Eyebrow matching Availability bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
          <MapPin className="h-3.5 w-3.5 text-neutral-400" />
          <span>Where your ad appears</span>
        </div>
        <span className="text-[11px] font-semibold text-neutral-400">
          Desktop &amp; Mobile
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
        {/* ── DESKTOP PREVIEW ── */}
        <div className="md:col-span-7 rounded-2xl border border-neutral-200/90 bg-surface p-3.5 sm:p-4 shadow-2xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-900">
              <Monitor className="h-3.5 w-3.5 text-neutral-500" />
              <span>Desktop</span>
            </div>
            <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-neutral-600">
              {isFeatured ? 'Pinned above #1 in feed' : 'Right sticky rail · 1 of 5 slots'}
            </span>
          </div>

          {/* Wireframe canvas */}
          <div className="flex-1 rounded-xl bg-neutral-100/90 border border-neutral-200/70 p-3.5 sm:p-4 flex flex-col justify-center">
            {isFeatured ? (
              <div className="flex items-stretch gap-2.5">
                {/* Left rail skeleton */}
                <div className="hidden sm:flex w-[18%] flex-col gap-1.5 pt-1">
                  <div className="h-1.5 w-10 mx-auto rounded-full bg-neutral-200/90" />
                  <div className="h-7 rounded-lg bg-neutral-200/70" />
                  <div className="h-7 rounded-lg bg-neutral-200/70" />
                  <div className="h-7 rounded-lg bg-neutral-200/70" />
                </div>

                {/* Center feed with highlighted Featured card */}
                <div className="flex-1 min-w-0 space-y-2">
                  {/* Hero skeleton */}
                  <div className="space-y-1 pb-1">
                    <div className="h-2 w-24 mx-auto rounded-full bg-neutral-200" />
                    <div className="h-1.5 w-36 mx-auto rounded-full bg-neutral-200/75" />
                  </div>

                  {/* Highlighted Featured Card */}
                  <div className="rounded-xl border border-blue-200/90 bg-surface px-3 py-2.5 shadow-sm ring-1 ring-blue-500/10">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[9px] font-semibold text-neutral-400 tracking-tight">
                        topsaas featured &nearr;
                      </span>
                      <span className="rounded-md border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold text-blue-gradient">
                        Featured
                      </span>
                    </div>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-neutral-200 bg-neutral-50 text-[9px] font-bold text-neutral-500">
                        Ad
                      </span>
                      <p className="truncate text-[11.5px] text-neutral-500 flex items-center gap-1 min-w-0">
                        <strong className="font-bold text-neutral-900">Your brand</strong>
                        <VerifiedBadge variant="gold" className="h-3 w-3 shrink-0" title="Featured Verified" />
                        <span className="mx-0.5 text-neutral-300">&middot;</span>
                        <span className="truncate">Your one-line pitch</span>
                      </p>
                    </div>
                  </div>

                  {/* Organic product rows below */}
                  <div className="space-y-1.5 pt-0.5">
                    {[1, 2, 3].map((row) => (
                      <div
                        key={row}
                        className="flex items-center gap-2 rounded-lg bg-surface/55 border border-neutral-200/50 px-2.5 py-1.5"
                      >
                        <div className="h-3.5 w-3.5 rounded bg-neutral-200/90 shrink-0" />
                        <div className="h-1.5 flex-1 rounded-full bg-neutral-200/90" />
                        <div className="h-3 w-7 rounded bg-neutral-200/70 shrink-0" />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right rail skeleton */}
                <div className="hidden sm:flex w-[18%] flex-col gap-1.5 pt-1">
                  <div className="h-12 rounded-lg bg-neutral-200/70" />
                  <div className="h-14 rounded-lg bg-neutral-200/70" />
                </div>
              </div>
            ) : (
              <div className="flex items-stretch gap-2.5">
                {/* Left nav rail skeleton */}
                <div className="hidden sm:flex w-[18%] flex-col gap-1.5 pt-1">
                  <div className="h-1.5 w-10 mx-auto rounded-full bg-neutral-200/90" />
                  <div className="h-7 rounded-lg bg-neutral-200/70" />
                  <div className="h-7 rounded-lg bg-neutral-200/70" />
                  <div className="h-7 rounded-lg bg-neutral-200/70" />
                </div>

                {/* Center feed skeleton */}
                <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5 py-1">
                  <div className="space-y-1 pb-1">
                    <div className="h-2 w-20 mx-auto rounded-full bg-neutral-200" />
                    <div className="h-1.5 w-28 mx-auto rounded-full bg-neutral-200/75" />
                  </div>
                  {[1, 2, 3, 4].map((row) => (
                    <div
                      key={row}
                      className="flex items-center gap-1.5 rounded-lg bg-surface/55 border border-neutral-200/50 px-2 py-1.5"
                    >
                      <div className="h-3 w-3 rounded bg-neutral-200/90 shrink-0" />
                      <div className="h-1.5 flex-1 rounded-full bg-neutral-200/90" />
                    </div>
                  ))}
                </div>

                {/* Right sticky rail with highlighted Sponsor card */}
                <div className="w-[46%] sm:w-[42%] shrink-0 rounded-xl border border-neutral-200/80 bg-surface/65 p-2 flex flex-col gap-1.5">
                  <div className="text-center">
                    <span className="inline-block rounded-full border border-neutral-200 bg-surface px-2 py-0.5 text-[8px] font-bold uppercase tracking-wider text-neutral-400">
                      Sponsored
                    </span>
                  </div>

                  {/* Active Sponsor Card */}
                  <div className="rounded-lg border border-blue-200/90 bg-surface px-2 py-2 shadow-sm ring-1 ring-blue-500/10">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border border-neutral-200 bg-neutral-50 text-[8px] font-bold text-neutral-500">
                        Ad
                      </span>
                      <span className="truncate text-[10.5px] font-bold text-neutral-900">
                        Your brand
                      </span>
                      <VerifiedBadge variant="gold" className="h-3 w-3 shrink-0" title="Golden Verified Sponsor" />
                    </div>
                    <p className="mt-1 truncate text-[9.5px] text-neutral-500">
                      Your one-line pitch
                    </p>
                  </div>

                  {/* Remaining 4 sponsor slots */}
                  {[1, 2, 3].map((slot) => (
                    <div
                      key={slot}
                      className="rounded-lg border border-dashed border-neutral-200/90 bg-neutral-50/70 px-2 py-1.5 space-y-1"
                    >
                      <div className="h-1.5 w-14 rounded-full bg-neutral-200/90" />
                      <div className="h-1.5 w-20 rounded-full bg-neutral-200/60" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <p className="text-[11.5px] text-neutral-500 leading-snug">
            {isFeatured
              ? 'Appears at the very top of the main directory above #1 and category filters.'
              : 'Sticky right-rail placement visible 24/7 across Homepage, Categories & Product pages.'}
          </p>
        </div>

        {/* ── MOBILE PREVIEW ── */}
        <div className="md:col-span-5 rounded-2xl border border-neutral-200/90 bg-surface p-3.5 sm:p-4 shadow-2xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-900">
              <Smartphone className="h-3.5 w-3.5 text-neutral-500" />
              <span>Mobile</span>
            </div>
            <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-neutral-600">
              {isFeatured ? 'Full-width feed top' : 'Top banner + sticky'}
            </span>
          </div>

          {/* Wireframe phone canvas */}
          <div className="flex-1 rounded-xl bg-neutral-100/90 border border-neutral-200/70 p-3.5 sm:p-4 flex items-center justify-center">
            <div className="w-full max-w-[230px] rounded-2xl border border-neutral-200/90 bg-surface/75 p-2.5 shadow-2xs space-y-2">
              {/* Top mobile nav bar skeleton */}
              <div className="flex items-center justify-between pb-1 border-b border-neutral-200/60">
                <div className="flex items-center gap-1.5">
                  <div className="h-3 w-3 rounded bg-neutral-300" />
                  <div className="h-1.5 w-10 rounded-full bg-neutral-300" />
                </div>
                <div className="h-2.5 w-8 rounded-full bg-neutral-200" />
              </div>

              {isFeatured ? (
                <>
                  {/* Hero skeleton */}
                  <div className="space-y-1 pt-0.5">
                    <div className="h-2 w-24 mx-auto rounded-full bg-neutral-200" />
                    <div className="h-1.5 w-32 mx-auto rounded-full bg-neutral-200/75" />
                  </div>

                  {/* Highlighted Mobile Featured Card */}
                  <div className="rounded-xl border border-blue-200/90 bg-surface p-2 shadow-sm ring-1 ring-blue-500/10">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-[8.5px] font-semibold text-neutral-400">
                        topsaas featured &nearr;
                      </span>
                      <span className="rounded bg-blue-50 border border-blue-200 px-1 py-0.5 text-[8px] font-bold text-blue-gradient leading-none">
                        Featured
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border border-neutral-200 bg-neutral-50 text-[8px] font-bold text-neutral-500">
                        Ad
                      </span>
                      <p className="truncate text-[10.5px] text-neutral-500 flex items-center gap-1 min-w-0">
                        <strong className="font-bold text-neutral-900">Your brand</strong>
                        <VerifiedBadge variant="gold" className="h-2.5 w-2.5 shrink-0" title="Featured Verified" />
                        <span className="mx-0.5 text-neutral-300">&middot;</span>
                        <span className="truncate">One-line pitch</span>
                      </p>
                    </div>
                  </div>

                  {/* Organic rows below */}
                  <div className="space-y-1">
                    {[1, 2].map((row) => (
                      <div
                        key={row}
                        className="flex items-center gap-1.5 rounded-lg bg-surface/60 border border-neutral-200/50 px-2 py-1.5"
                      >
                        <div className="h-3 w-3 rounded bg-neutral-200/90 shrink-0" />
                        <div className="h-1.5 flex-1 rounded-full bg-neutral-200/90" />
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  {/* Highlighted Mobile Sponsor Banner (matches SaaSIdeasMobileSponsor) */}
                  <div className="rounded-xl border border-blue-200/90 bg-surface px-2 py-1.5 shadow-sm ring-1 ring-blue-500/10 flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border border-neutral-200 bg-blue-50 text-[8px] font-bold text-blue-gradient">
                        Logo
                      </span>
                      <p className="truncate text-[10px] text-neutral-500 flex items-center gap-1 min-w-0">
                        <strong className="font-bold text-neutral-900">Your brand</strong>
                        <VerifiedBadge variant="gold" className="h-2.5 w-2.5 shrink-0" title="Golden Verified Sponsor" />
                        <span className="mx-0.5 text-neutral-300">&ndash;</span>
                        <span className="truncate">One-line pitch</span>
                      </p>
                    </div>
                    <span className="shrink-0 rounded border border-neutral-200 bg-neutral-50 px-1 py-0.5 text-[8px] font-semibold text-neutral-400 leading-none">
                      Ad
                    </span>
                  </div>

                  {/* Hero + list skeleton below */}
                  <div className="space-y-1 pt-0.5">
                    <div className="h-1.5 w-24 mx-auto rounded-full bg-neutral-200" />
                    <div className="h-1.5 w-32 mx-auto rounded-full bg-neutral-200/75" />
                  </div>
                  <div className="space-y-1">
                    {[1, 2].map((row) => (
                      <div
                        key={row}
                        className="flex items-center gap-1.5 rounded-lg bg-surface/60 border border-neutral-200/50 px-2 py-1.5"
                      >
                        <div className="h-3 w-3 rounded bg-neutral-200/90 shrink-0" />
                        <div className="h-1.5 flex-1 rounded-full bg-neutral-200/90" />
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          <p className="text-[11.5px] text-neutral-500 leading-snug">
            {isFeatured
              ? 'Full-width spotlight card pinned above organic listings on mobile.'
              : 'Top hero banner that stays pinned below the mobile navbar as users scroll.'}
          </p>
        </div>
      </div>
    </div>
  );
};
