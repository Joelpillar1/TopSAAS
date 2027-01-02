import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle,
  Crown,
  ExternalLink,
  Megaphone,
  Rocket,
  Sparkles,
} from 'lucide-react';
import { playSound } from '../utils/sound';
import { setGlobalFeaturedProduct, insertProductDirect, createSponsor, loadProductById, setSaaSIdeasFeaturedProduct, recordPaidOrder, classifyPlanCategory } from '../utils/db';
import { SponsorDraft } from '../types';
import { supabase } from '../utils/supabase';
import { getVerifiedLaunchPriceLabel } from '../utils/verifiedLaunchPricing';

interface PaymentSuccessProps {
  onBackToDirectory: () => void;
  soundEnabled: boolean;
  onActivateFeatured?: (productId: string) => void;
}

export const PaymentSuccess: React.FC<PaymentSuccessProps> = ({
  onBackToDirectory,
  soundEnabled,
  onActivateFeatured,
}) => {
  const [params, setParams] = useState<{
    plan: string | null;
    product: string | null;
    paymentId: string | null;
    status: string | null;
  }>({ plan: null, product: null, paymentId: null, status: null });

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const planParam = searchParams.get('plan');
    const productParam = searchParams.get('product');
    const paymentIdParam =
      searchParams.get('payment_id') ||
      searchParams.get('checkout_id') ||
      searchParams.get('id');
    const statusParam = searchParams.get('status') || 'succeeded';
    const targetProductId = searchParams.get('target_product_id');
    const normalizedPlan = String(planParam || '').toLowerCase();
    const isVerifiedLaunchPlan =
      normalizedPlan === 'onetime' ||
      normalizedPlan === 'verified_launch' ||
      normalizedPlan === 'per_product_pass' ||
      normalizedPlan === 'lifetime';
    const isFeaturedPlan =
      normalizedPlan === 'featured' || normalizedPlan.startsWith('featured');
    const isWeeklyRelaunchPlan =
      normalizedPlan === 'weekly_relaunch' || normalizedPlan === 'relaunch' || normalizedPlan === 'weekly-relaunch';
    const isSponsorPlanFromUrl =
      normalizedPlan.startsWith('sponsor') ||
      normalizedPlan === '3mo' ||
      normalizedPlan === '1yr' ||
      normalizedPlan === '1mo' ||
      normalizedPlan === '7days' ||
      normalizedPlan === '30days' ||
      normalizedPlan === 'saas_ideas_monthly' ||
      normalizedPlan === 'ideas_sponsor' ||
      normalizedPlan === 'ideas_monthly';

    setParams({
      plan: planParam,
      product: productParam,
      paymentId: paymentIdParam,
      status: statusParam,
    });
    playSound('success', soundEnabled);
    try {
      window.revstats?.('goal', 'payment_success', {
        plan: planParam || undefined,
        product: productParam || undefined,
      });
    } catch {}

    let resolvedPaidSubMeta: { id?: string; name?: string; url?: string; email?: string } | null = null;
    try {
      const pendingPaidSubRaw = localStorage.getItem('topsaas_pending_paid_submission');
      if (pendingPaidSubRaw) {
        resolvedPaidSubMeta = JSON.parse(pendingPaidSubRaw);
      }
      const finalSubId = targetProductId || resolvedPaidSubMeta?.id || null;
      if (isVerifiedLaunchPlan || resolvedPaidSubMeta) {
        if (finalSubId) {
          const rawId = finalSubId.replace(/^prod-/, '');
          const ids = Array.from(new Set([finalSubId, rawId, `prod-${rawId}`]));
          supabase.from('submissions').update({ verified: true }).in('id', ids).then(() => {});
          supabase.from('products').update({ verified: true }).in('id', ids).then(() => {});
        } else if (productParam) {
          supabase.from('submissions').update({ verified: true }).ilike('name', productParam).then(() => {});
          supabase.from('products').update({ verified: true }).ilike('name', productParam).then(() => {});
        }
        localStorage.removeItem('topsaas_pending_paid_submission');
        localStorage.removeItem('topsaas_launch_draft_v1');
        localStorage.removeItem('topsaas_launch_step_v1');
        localStorage.removeItem('topsaas_submit_plan');
      }
    } catch (e) {
      console.warn('Error confirming verified launch status:', e);
    }

    // Restore a paid sponsor from local storage. The webhook and this return
    // page both upsert the same sponsor id, so one payment creates one row.
    const pendingSponsorJson = localStorage.getItem('topsaas_pending_sponsor');
    let restoredSponsorId: string | undefined;
    let restoredSponsorEmail: string | undefined;
    let restoredSponsorUrl: string | undefined;
    if (pendingSponsorJson) {
      try {
        const draft = JSON.parse(pendingSponsorJson) as SponsorDraft;
        restoredSponsorId = draft.id;
        restoredSponsorEmail = draft.contactEmail;
        restoredSponsorUrl = draft.url;
        createSponsor({
          ...draft,
          whopPaymentId: paymentIdParam || draft.whopPaymentId,
          planType: planParam || draft.planType,
          source: 'whop',
        });
        if (planParam === 'saas_ideas_monthly') {
          setSaaSIdeasFeaturedProduct(draft.id, 30);
        }
      } catch (err) {
        console.warn('Error saving pending sponsor on payment success:', err);
      }
      localStorage.removeItem('topsaas_pending_sponsor');
    }

    // Restore a newly created featured listing from local storage (only for explicit Featured plans).
    const pendingNewProdJson = localStorage.getItem('topsaas_featured_pending_new_product');
    if (pendingNewProdJson) {
      try {
        const parsed = JSON.parse(pendingNewProdJson);
        if (isFeaturedPlan) {
          parsed.isSponsorOnly = false;
          parsed.isSponsored = false;
          insertProductDirect(parsed);
        }
      } catch (err) {
        console.warn('Error saving pending new product on payment success:', err);
      }
      localStorage.removeItem('topsaas_featured_pending_new_product');
      localStorage.removeItem('topsaas_featured_pending_new_product_days');
    }

    // Immediate local activation for weekly relaunch
    if (isWeeklyRelaunchPlan && targetProductId) {
      const nowMs = Date.now();
      const rawId = targetProductId.replace(/^prod-/, '');
      const ids = Array.from(new Set([targetProductId, rawId, `prod-${rawId}`]));
      const relaunchPayload = {
        auto_relaunch: true,
        auto_relaunch_paid: true,
        auto_relaunch_paid_at: nowMs,
        is_relaunched: true,
        last_relaunched_at: nowMs,
      };
      supabase.from('products').update(relaunchPayload).in('id', ids).then(() => {});
      supabase.from('submissions').update(relaunchPayload).in('id', ids).then(() => {});
    }

    // Only activate Featured Spotlight when the purchased plan is explicitly a Featured plan.
    const pendingProductId = targetProductId || localStorage.getItem('topsaas_featured_pending');
    const pendingPlan = planParam || localStorage.getItem('topsaas_featured_pending_plan');
    const normalizedPendingPlan = String(pendingPlan || '').toLowerCase();
    const isPendingFeatured =
      normalizedPendingPlan === 'featured' || normalizedPendingPlan.startsWith('featured');
    const isPendingSponsor =
      isSponsorPlanFromUrl ||
      normalizedPendingPlan.startsWith('sponsor') ||
      normalizedPendingPlan === '3mo' ||
      normalizedPendingPlan === '1yr' ||
      normalizedPendingPlan === '1mo' ||
      normalizedPendingPlan === '7days';

    let computedDurationDays = 0;
    if (isPendingFeatured || isPendingSponsor) {
      computedDurationDays = 30;
      if (normalizedPendingPlan === '3mo') computedDurationDays = 90;
      else if (normalizedPendingPlan === '1yr') computedDurationDays = 365;
      else if (
        normalizedPendingPlan === '7days' ||
        normalizedPendingPlan === 'sponsor_1wk' ||
        normalizedPendingPlan === 'featured_1wk'
      ) {
        computedDurationDays = 7;
      }
    }

    if (pendingProductId) {
      if (isPendingSponsor && !pendingSponsorJson) {
        // Fallback for a direct checkout link with no staged sponsor. Build the
        // sponsor from the linked product snapshot instead of writing products.
        loadProductById(pendingProductId).then((product) => {
          if (!product) return;
          const tier =
            normalizedPendingPlan === '3mo'
              ? '3mo'
              : normalizedPendingPlan === '1yr'
                ? '1yr'
                : 'paid';
          const expiresAt = Date.now() + computedDurationDays * 86400 * 1000;
          createSponsor({
            productId: product.id,
            name: product.name,
            tagline: product.tagline,
            url: product.url,
            logoUrl: product.logoUrl,
            category: product.category,
            contactEmail: product.sponsorContactEmail,
            tier,
            status: 'active',
            startedAt: Date.now(),
            expiresAt,
            source: 'whop',
            whopPaymentId: paymentIdParam || undefined,
            planType: pendingPlan || undefined,
          });
        }).catch((err) => console.warn('Could not create fallback sponsor:', err));
      } else if (isPendingFeatured) {
        setGlobalFeaturedProduct(pendingProductId, computedDurationDays || 7);
        onActivateFeatured?.(pendingProductId);
      }
    }

    localStorage.removeItem('topsaas_featured_pending');
    localStorage.removeItem('topsaas_featured_pending_plan');

    // Record paid order fallback for admin Paid Startups ledger (deduped)
    if (planParam || resolvedPaidSubMeta) {
      const dedupeKey = `topsaas_recorded_order_${paymentIdParam || `${planParam || 'paid'}_${targetProductId || resolvedPaidSubMeta?.id || productParam || ''}`}`;
      let alreadyRecorded = false;
      try {
        alreadyRecorded = Boolean(sessionStorage.getItem(dedupeKey));
      } catch {}
      if (!alreadyRecorded) {
        try {
          sessionStorage.setItem(dedupeKey, '1');
        } catch {}
        const effectivePlan = planParam || (resolvedPaidSubMeta ? 'onetime' : '');
        void recordPaidOrder({
          whopPaymentId: paymentIdParam || undefined,
          customerEmail: restoredSponsorEmail || resolvedPaidSubMeta?.email || undefined,
          planType: effectivePlan || undefined,
          placementCategory: classifyPlanCategory(effectivePlan),
          durationDays: computedDurationDays,
          productId: targetProductId || resolvedPaidSubMeta?.id || undefined,
          productName: productParam || resolvedPaidSubMeta?.name || undefined,
          productUrl: restoredSponsorUrl || resolvedPaidSubMeta?.url || undefined,
          sponsorId: restoredSponsorId,
        });
      }
    }
  }, []);

  interface PlanDisplayConfig {
    kind: 'one_off' | 'featured' | 'sponsor' | 'ideas' | 'relaunch' | 'generic';
    name: string;
    price: string;
    cadence: string;
    badgeLabel: string;
    title: string;
    subtitle: string;
    steps: string[];
    iconBgClass: string;
    badgeClass: string;
    cardAccentClass: string;
    Icon: React.FC<{ className?: string }>;
    secondaryHref?: string;
    secondaryLabel?: string;
    primaryLabel: string;
  }

  const planConfig: PlanDisplayConfig = (() => {
    const p = String(params.plan || '').toLowerCase();

    if (
      p === 'onetime' ||
      p === 'one-time' ||
      p === 'verified_launch' ||
      p === 'per_product_pass' ||
      p === 'lifetime'
    ) {
      return {
        kind: 'one_off',
        name: 'Verified Launch',
        price: getVerifiedLaunchPriceLabel(),
        cadence: 'One-time · Lifetime listing',
        badgeLabel: 'Verified Launch · Fast-Track',
        title: 'Verified Launch Confirmed!',
        subtitle:
          'Your startup has skipped the 7–14 day standard queue and unlocked permanent Verified status on TopSAAS.',
        steps: [
          'Priority under 24-hour review: your launch is prioritized at the front of the queue (or already verified live).',
          'Your Official Verified Mint Badge, permanent dofollow SEO backlink, and Top 3 category pin (7 days) are enabled.',
          'Your dedicated 1,500+ word SEO feature article on /blog is queued for editorial publishing.',
          'Your product is indexed in /llms.txt and Schema.org structured data for AI search engines (ChatGPT, Perplexity & Claude).',
        ],
        iconBgClass: 'bg-emerald-100 border-emerald-300 text-emerald-600',
        badgeClass: 'bg-emerald-50 border-emerald-200 text-emerald-700',
        cardAccentClass: 'border-emerald-200/80',
        Icon: BadgeCheck,
        secondaryHref: '/profile',
        secondaryLabel: 'Track Launch in Profile',
        primaryLabel: 'Back to Directory',
      };
    }

    if (p === 'weekly_relaunch' || p === 'weekly-relaunch' || p === 'relaunch') {
      return {
        kind: 'relaunch',
        name: 'Auto Weekly Relaunch',
        price: '$5/week',
        cadence: 'Recurring weekly · Every Sunday',
        badgeLabel: 'Weekly Relaunch · Auto Re-Entry',
        title: 'Auto Weekly Relaunch Active!',
        subtitle:
          'Your startup will automatically re-enter the weekly leaderboard every Sunday at 00:00 UTC for fresh traction.',
        steps: [
          'Automated Sunday leaderboard re-entry is enabled for your product.',
          'Your listing stays eligible every week for Top 3 Product of the Week podium awards.',
          'Track weekly upvotes, rank climbs, and outbound clicks from your listing and Profile.',
        ],
        iconBgClass: 'bg-violet-100 border-violet-300 text-violet-600',
        badgeClass: 'bg-violet-50 border-violet-200 text-violet-700',
        cardAccentClass: 'border-violet-200/80',
        Icon: Rocket,
        secondaryHref: '/profile',
        secondaryLabel: 'View Launch in Profile',
        primaryLabel: 'Back to Directory',
      };
    }

    if (p === 'saas_ideas_monthly' || p === 'ideas_monthly' || p === 'ideas_sponsor') {
      return {
        kind: 'ideas',
        name: 'SaaS Ideas Sponsor',
        price: '$99/month',
        cadence: '30 days · SaaS Ideas & Repos Rail',
        badgeLabel: 'SaaS Ideas & Repos Rail Sponsor',
        title: 'SaaS Ideas Sponsor Spot Active!',
        subtitle:
          'Your startup is now pinned on the dedicated SaaS Ideas & Curated Repositories sidebar rail for high-intent builders.',
        steps: [
          'Your sponsor card is live on the /ideas discovery & open-source repos sidebar rail.',
          'Indie hackers and SaaS founders browsing validated ideas see your product 24/7.',
          'Outbound click tracking and attribution are live inside your Profile dashboard.',
        ],
        iconBgClass: 'bg-indigo-100 border-indigo-300 text-blue-gradient',
        badgeClass: 'bg-indigo-50 border-indigo-200 text-blue-gradient',
        cardAccentClass: 'border-indigo-200/80',
        Icon: Sparkles,
        secondaryHref: '/ideas',
        secondaryLabel: 'Open SaaS Ideas Rail',
        primaryLabel: 'Back to Directory',
      };
    }

    if (p === 'featured' || p.startsWith('featured')) {
      const isWeekly = p.includes('1wk') || p.includes('week') || p === '7days';
      return {
        kind: 'featured',
        name: isWeekly ? '1-Week Featured Spotlight' : '1-Month Featured Spotlight',
        price: isWeekly ? '$15/week' : '$39/month',
        cadence: isWeekly ? '7 days · Pinned Top Banner' : '30 days · Pinned Top Banner',
        badgeLabel: 'Featured Spotlight · Top Feed Pin',
        title: 'Featured Spotlight is Live!',
        subtitle:
          'Your product is now pinned prominently above the main directory feed for maximum homepage visibility and upvotes.',
        steps: [
          'Your full-width Featured Spotlight card is active at the top of the directory feed.',
          'Visitors see your highlighted badge, tagline, and direct CTA on desktop & mobile.',
          'Monitor real-time upvotes and outbound clicks from your listing and Profile.',
        ],
        iconBgClass: 'bg-amber-100 border-amber-300 text-amber-600',
        badgeClass: 'bg-amber-50 border-amber-200 text-amber-800',
        cardAccentClass: 'border-amber-200/80',
        Icon: Crown,
        secondaryHref: '/profile',
        secondaryLabel: 'View Stats in Profile',
        primaryLabel: 'See Live Spotlight',
      };
    }

    if (
      p.startsWith('sponsor') ||
      p === '1mo' ||
      p === '30days' ||
      p === '7days' ||
      p === '3mo' ||
      p === '1yr'
    ) {
      const is1Wk = p.includes('1wk') || p === '7days';
      const is3Mo = p === '3mo';
      const is1Yr = p === '1yr';
      return {
        kind: 'sponsor',
        name: is1Yr
          ? '1-Year Partner Sponsor'
          : is3Mo
            ? '3-Month Sidebar Sponsor'
            : is1Wk
              ? '1-Week Sidebar Sponsor'
              : '1-Month Sidebar Sponsor',
        price: is1Yr ? '$199/year' : is3Mo ? '$69 / 3 mo' : is1Wk ? '$10/week' : '$29/month',
        cadence: is1Yr
          ? '365 days · Sticky Sidebar Rails'
          : is3Mo
            ? '90 days · Sticky Sidebar Rails'
            : is1Wk
              ? '7 days · Sticky Sidebar Rails'
              : '30 days · Sticky Sidebar Rails',
        badgeLabel: '24/7 Sticky Sidebar Sponsor',
        title: 'Sidebar Sponsorship Activated!',
        subtitle:
          'Your startup is now live on the 24/7 sticky sidebar sponsor rails across the homepage and product pages.',
        steps: [
          'Your sponsor card is live on the sticky left & right sidebar rails across TopSAAS.',
          'Verified Sponsor styling and direct outbound click tracking are active now.',
          'View placement status and outbound clicks anytime from your Profile.',
        ],
        iconBgClass: 'bg-blue-100 border-blue-300 text-blue-gradient',
        badgeClass: 'bg-blue-50 border-blue-200 text-blue-gradient',
        cardAccentClass: 'border-blue-200/80',
        Icon: Megaphone,
        secondaryHref: '/profile',
        secondaryLabel: 'View Sponsor Stats in Profile',
        primaryLabel: 'See Live Sidebar Rail',
      };
    }

    return {
      kind: 'generic',
      name: 'TopSAAS Order',
      price: 'Confirmed',
      cadence: 'Active',
      badgeLabel: 'Payment Confirmed',
      title: 'Payment Successful!',
      subtitle: 'Thank you for supporting TopSAAS. Your purchase has been recorded and activated.',
      steps: [
        'Your payment confirmation has been logged to your account.',
        'Your purchased listing perks or placement are now being applied.',
        'You can inspect your startup and launch status from your Profile or the directory.',
      ],
      iconBgClass: 'bg-emerald-100 border-emerald-300 text-emerald-600',
      badgeClass: 'bg-emerald-50 border-emerald-200 text-emerald-700',
      cardAccentClass: 'border-neutral-200',
      Icon: CheckCircle,
      secondaryHref: '/profile',
      secondaryLabel: 'Go to Profile',
      primaryLabel: 'Back to Home',
    };
  })();

  const PlanIcon = planConfig.Icon;

  return (
    <div className="min-h-screen bg-surface text-neutral-900 flex items-center justify-center font-sans px-4 py-10">
      <div className="w-full max-w-md">
        <div className={`rounded-2xl border bg-surface p-6 sm:p-8 shadow-lg text-center ${planConfig.cardAccentClass}`}>
          {/* Plan-Specific Icon */}
          <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full border mb-3 ${planConfig.iconBgClass}`}>
            <PlanIcon className="h-8 w-8" />
          </div>

          {/* Plan Pill */}
          <div className="mb-3 flex justify-center">
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-bold ${planConfig.badgeClass}`}>
              <PlanIcon className="h-3 w-3" />
              <span>{planConfig.badgeLabel}</span>
            </span>
          </div>

          {/* Title & Subtitle */}
          <h1 className="text-xl font-black text-neutral-950 tracking-tight mb-2">
            {planConfig.title}
          </h1>
          <p className="text-sm text-neutral-600 mb-6 leading-relaxed">
            {planConfig.subtitle}
          </p>

          {/* Order Details */}
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 mb-4 text-left">
            <div className="flex items-center gap-2 mb-3">
              <PlanIcon className="h-4 w-4 text-neutral-700" />
              <span className="text-xs font-bold text-neutral-950">Order Details</span>
            </div>
            <div className="space-y-2">
              {params.product && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-neutral-500">Product</span>
                  <span className="font-bold text-neutral-950 truncate max-w-[220px]">
                    {decodeURIComponent(params.product)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-neutral-500">Plan</span>
                <span className="font-bold text-neutral-950">{planConfig.name}</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-neutral-500">Coverage</span>
                <span className="font-semibold text-neutral-700">{planConfig.cadence}</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-neutral-500">Amount Paid</span>
                <span className="font-bold text-neutral-950 font-mono-num">{planConfig.price}</span>
              </div>
              {params.paymentId && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-neutral-500">Payment ID</span>
                  <span className="font-mono text-[10px] text-neutral-600 truncate max-w-[180px]">{params.paymentId}</span>
                </div>
              )}
              {params.status && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-neutral-500">Status</span>
                  <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                    <CheckCircle className="h-3 w-3 text-emerald-500" />
                    {params.status === 'succeeded' ? 'Succeeded' : params.status}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Plan-Specific What's Next */}
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 mb-6 text-left">
            <h3 className="text-xs font-bold text-neutral-950 mb-2">What happens next?</h3>
            <ul className="space-y-1.5">
              {planConfig.steps.map((stepText, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs text-neutral-600">
                  <span className="font-bold text-neutral-950">{idx + 1}.</span>
                  <span>{stepText}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2.5">
            {planConfig.secondaryHref && planConfig.secondaryLabel && (
              <a
                href={planConfig.secondaryHref}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-surface hover:bg-neutral-50 py-2.5 px-4 text-xs font-bold text-neutral-800 transition-all text-center"
              >
                <span>{planConfig.secondaryLabel}</span>
                <ExternalLink className="h-3.5 w-3.5 text-neutral-500" />
              </a>
            )}

            <button
              type="button"
              onClick={() => {
                playSound('click', soundEnabled);
                onBackToDirectory();
              }}
              className="btn-primary w-full flex items-center justify-center gap-2 rounded-xl py-3 px-4 text-sm font-bold text-white cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{planConfig.primaryLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
