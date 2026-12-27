import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Loader2, Rocket, X } from 'lucide-react';
import { User } from '@supabase/supabase-js';
import { Product, WebsiteSubmission } from '../types';
import { supabase } from '../utils/supabase';
import { mapDbProduct, mapDbSubmission } from '../utils/db';
import { getWebsiteFavicon } from '../utils/logo';
import { playSound } from '../utils/sound';
import { redirectToCheckout } from '../utils/whop';
import { useVerifiedLaunchPriceLabel } from '../utils/verifiedLaunchPricing';
import { ProductLogo } from './ProductLogo';
import { VerifiedBadge } from './VerifiedBadge';

interface VerifiedLaunchModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  allProducts?: Product[];
  allSubmissions?: WebsiteSubmission[];
  soundEnabled: boolean;
  onOpenSubmit?: () => void;
}

interface LaunchOption {
  id: string;
  name: string;
  tagline?: string;
  url?: string;
  logoUrl?: string;
  verified: boolean;
  kind: 'product' | 'submission';
}

export const VerifiedLaunchModal: React.FC<VerifiedLaunchModalProps> = ({
  isOpen,
  onClose,
  user,
  allProducts = [],
  allSubmissions = [],
  soundEnabled,
  onOpenSubmit,
}) => {
  const verifiedPriceLabel = useVerifiedLaunchPriceLabel();
  const [options, setOptions] = useState<LaunchOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Build the user's startups from whatever is already loaded so the modal opens instantly,
  // then reconcile with the database (authoritative ownership) while it is open.
  useEffect(() => {
    if (!isOpen || !user) return;
    let cancelled = false;
    const userEmail = user.email?.trim().toLowerCase();
    const isUserMatch = (submittedBy?: string, backerEmail?: string) => {
      if (submittedBy && submittedBy === user.id) return true;
      if (backerEmail && userEmail && backerEmail.trim().toLowerCase() === userEmail) return true;
      return false;
    };

    const buildOptions = (prods: Product[], subs: WebsiteSubmission[]): LaunchOption[] => {
      const ownedSubs = subs.filter((s) => isUserMatch(s.submittedBy, s.backerEmail));
      const ownedSubmissionIds = new Set(ownedSubs.map((s) => s.id));
      const ownedProds = prods.filter(
        (p) =>
          isUserMatch(p.submittedBy) ||
          ownedSubmissionIds.has(p.id) ||
          ownedSubmissionIds.has(p.id.replace(/^prod-/, ''))
      );

      const result: LaunchOption[] = [];
      const seenNames = new Set<string>();
      const seenIds = new Set<string>();

      const add = (option: LaunchOption) => {
        const idKey = option.id.toLowerCase();
        const nameKey = option.name.trim().toLowerCase();
        if (seenIds.has(idKey) || (nameKey && seenNames.has(nameKey))) return;
        seenIds.add(idKey);
        if (nameKey) seenNames.add(nameKey);
        result.push(option);
      };

      ownedProds.forEach((p) => {
        add({
          id: p.id,
          name: p.name,
          tagline: p.tagline,
          url: p.url,
          logoUrl: p.logoUrl,
          verified: Boolean(p.verified),
          kind: 'product',
        });
      });

      ownedSubs.forEach((s) => {
        add({
          id: s.id,
          name: s.name,
          tagline: s.tagline,
          url: s.url,
          logoUrl: s.logoUrl,
          verified: Boolean(s.verified),
          kind: 'submission',
        });
      });

      return result;
    };

    const localOptions = buildOptions(allProducts, allSubmissions);
    setOptions(localOptions);
    setError(null);
    setSubmittingId(null);
    setSelectedId(
      (prev) => {
        if (prev && localOptions.some((o) => o.id === prev && !o.verified)) return prev;
        return localOptions.find((o) => !o.verified)?.id ?? null;
      }
    );
    setLoading(true);

    const load = async () => {
      try {
        const subFilter = user.email
          ? `submitted_by.eq.${user.id},backer_email.eq.${user.email.trim().toLowerCase()}`
          : `submitted_by.eq.${user.id}`;

        const [prodRes, subRes] = await Promise.all([
          supabase
            .from('products')
            .select('*')
            .eq('submitted_by', user.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('submissions')
            .select('*')
            .or(subFilter)
            .order('submitted_at', { ascending: false }),
        ]);

        if (cancelled) return;

        if (!prodRes.error && !subRes.error) {
          const dbProds = (prodRes.data || []).map(mapDbProduct);
          const dbSubs = (subRes.data || []).map(mapDbSubmission);
          const dbOptions = buildOptions(dbProds, dbSubs);
          setOptions(dbOptions);
          setSelectedId((prev) => {
            if (prev && dbOptions.some((o) => o.id === prev && !o.verified)) return prev;
            return dbOptions.find((o) => !o.verified)?.id ?? null;
          });
        }
      } catch {
        // Keep the locally loaded list when the network request fails.
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [isOpen, user, allProducts, allSubmissions]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submittingId) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, submittingId]);

  const selected = useMemo(
    () => options.find((o) => o.id === selectedId) ?? null,
    [options, selectedId]
  );
  const hasUnverified = options.some((o) => !o.verified);

  if (!isOpen || !user) return null;

  const handleCheckout = async () => {
    if (!selected || selected.verified || submittingId) return;
    playSound('click', soundEnabled);
    setError(null);
    setSubmittingId(selected.id);
    try {
      await redirectToCheckout({
        planType: 'verified_launch',
        productName: selected.name,
        targetProductId: selected.id,
        customerEmail: user.email || undefined,
        placement: 'verified',
      });
    } catch (err) {
      console.error('Verified upgrade checkout failed:', err);
      setError(
        err instanceof Error ? err.message : 'Unable to start checkout. Please try again.'
      );
      setSubmittingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150"
      onClick={() => {
        if (!submittingId) {
          playSound('click', soundEnabled);
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="verified-launch-modal-title"
    >
      <div
        className="relative flex max-h-[85vh] w-full max-w-[480px] flex-col overflow-hidden rounded-3xl border border-neutral-200/90 bg-surface shadow-2xl shadow-neutral-950/15 animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative border-b border-neutral-100 px-6 pb-4 pt-6">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-blue-50/80 via-surface to-transparent" aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              if (submittingId) return;
              playSound('click', soundEnabled);
              onClose();
            }}
            aria-label="Close verified launch modal"
            className="absolute right-4 top-4 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-surface/90 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="relative z-10 pr-8">
            <div className="flex items-center gap-2">
              {selected && !selected.verified && (
                <ProductLogo
                  src={
                    selected.logoUrl ||
                    (selected.url ? getWebsiteFavicon(selected.url) : '') ||
                    ''
                  }
                  alt={selected.name}
                  width={28}
                  height={28}
                  containerClassName="relative h-7 w-7 shrink-0 overflow-hidden rounded-lg border border-neutral-200 bg-surface shadow-2xs"
                />
              )}
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-blue-700">
                <Rocket className="h-3 w-3" />
                Verified Launch
              </span>
            </div>
            <h2
              id="verified-launch-modal-title"
              className="mt-2 text-xl font-black tracking-tight text-neutral-950"
            >
              {selected && !selected.verified
                ? `Launch ${selected.name} verified`
                : 'Choose a startup to launch verified'}
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              {selected && !selected.verified
                ? `Fast-track ${selected.name} or pick another unverified startup for ${verifiedPriceLabel} (one-time).`
                : `Pick one of your listed startups and fast-track it for ${verifiedPriceLabel} (one-time).`}
            </p>
          </div>
        </div>

        {/* Startup list */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {loading && options.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm font-semibold text-neutral-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading your startups…
            </div>
          ) : options.length === 0 ? (
            <div className="py-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-400">
                <Rocket className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-bold text-neutral-900">No startups listed yet</p>
              <p className="mx-auto mt-1 max-w-xs text-xs text-neutral-500">
                List your startup first, then you can upgrade it with a Verified Launch.
              </p>
              {onOpenSubmit && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    onClose();
                    onOpenSubmit();
                  }}
                  className="btn-primary mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  <span>List your startup</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {options.map((option) => {
                const isSelected = option.id === selectedId;
                const isSubmitting = submittingId === option.id;
                const logo =
                  option.logoUrl ||
                  (option.url ? getWebsiteFavicon(option.url) : '') ||
                  '';
                return (
                  <button
                    key={`${option.kind}-${option.id}`}
                    type="button"
                    disabled={option.verified || Boolean(submittingId)}
                    onClick={() => {
                      playSound('click', soundEnabled);
                      setSelectedId(option.id);
                      setError(null);
                    }}
                    className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-all ${
                      option.verified
                        ? 'border-neutral-100 bg-neutral-50/70 opacity-70 cursor-not-allowed'
                        : isSelected
                          ? 'border-blue-300 bg-blue-50/50 ring-2 ring-blue-500/15 cursor-pointer'
                          : 'border-neutral-200 bg-surface hover:border-blue-200 hover:bg-blue-50/30 cursor-pointer'
                    }`}
                  >
                    <ProductLogo
                      src={logo}
                      alt={option.name}
                      width={44}
                      height={44}
                      containerClassName="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-surface"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-bold text-neutral-950">
                          {option.name}
                        </span>
                        {option.verified && <VerifiedBadge className="h-3.5 w-3.5 shrink-0" />}
                      </span>
                      <span className="block truncate text-[11px] font-medium text-neutral-500">
                        {option.verified
                          ? 'Already verified'
                          : option.kind === 'submission'
                            ? 'Pending launch'
                            : (option.tagline || 'Live listing')}
                      </span>
                    </span>
                    {option.verified ? (
                      <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        <Check className="h-3 w-3 stroke-[3]" />
                        Verified
                      </span>
                    ) : (
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          isSelected
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-neutral-300 bg-surface'
                        }`}
                      >
                        {isSubmitting ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : isSelected ? (
                          <Check className="h-3 w-3 stroke-[3]" />
                        ) : null}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer / Checkout */}
        {options.length > 0 && (
          <div className="border-t border-neutral-100 bg-neutral-50/60 px-6 py-4">
            {error && (
              <p className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-600">
                {error}
              </p>
            )}
            <button
              type="button"
              onClick={handleCheckout}
              disabled={!selected || !hasUnverified || Boolean(submittingId)}
              className="btn-primary flex w-full items-center justify-center gap-1.5 rounded-2xl px-5 py-3 text-sm font-black shadow-lg shadow-blue-600/20 transition-all active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submittingId ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Redirecting to checkout…</span>
                </>
              ) : (
                <>
                  <span>
                    {hasUnverified && selected
                      ? `Checkout — ${verifiedPriceLabel} for ${selected.name}`
                      : 'All startups verified'}
                  </span>
                  {hasUnverified && selected && <ArrowRight className="h-4 w-4 stroke-[2.5]" />}
                </>
              )}
            </button>
            <p className="mt-2 text-center text-[10.5px] font-medium text-neutral-400">
              Secure checkout powered by Whop · One-time payment per product
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
