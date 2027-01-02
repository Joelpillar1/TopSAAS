import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { AlertCircle, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clock, Copy, ExternalLink, Loader2, Search, SlidersHorizontal, Video, X, Tag, Percent, Gift, Sparkles, Trash2, GripVertical, Star, ShieldCheck, CheckCircle2, Lock, Zap, Flame, Globe, Award, FileText, TrendingUp, ArrowRight } from 'lucide-react';
import { Category, PricingModel, Product, ProductSocial, SUBMISSION_CATEGORIES, SubmitProductDetails, WebsiteSubmission } from '../types';
import { getWebsiteFavicon } from '../utils/logo';
import { playSound } from '../utils/sound';
import { prepareRichText } from '../utils/richText';
import { uploadScreenshotToStorage, ensureUploadedToR2 } from '../utils/storage';
import { RichTextEditor } from './RichTextEditor';
import { LaunchWeekSelector } from './LaunchWeekSelector';
import { getWeekByNumber, getWeekInfo, getWeekNumber, getWeeklyLaunchCap, isProductInLaunchRound } from '../utils/weeks';
import { autofillWithOpenAI, formatAutofillErrorMessage } from '../utils/autofill';
import { redirectToCheckout, WHOP_LINKS } from '../utils/whop';
import { appendTrackkitParams } from '../utils/trackkit';
import { VerifiedBadge } from './VerifiedBadge';
import { BorderBeam } from './BorderBeam';
import { applyPageSeo } from '../utils/pageSeo';
import { submitSeo } from '../utils/coreSeo';
import { useChristmasPromoActive, useVerifiedLaunchPriceLabel } from '../utils/verifiedLaunchPricing';
import { ProductLogo } from './ProductLogo';
import { verifyBadgeViaEdge } from '../utils/badgeVerify';
import { navigateTo } from '../utils/nav';
import { fetchLiveWeeklyLaunchCounts, loadProducts, isProductUpvoted, isSponsorOnlyProduct } from '../utils/db';
import { supabase } from '../utils/supabase';
import {
  DRAFT_KEY,
  STEP_KEY,
  saveLaunchDraft,
  clearActiveDraft,
  deleteLaunchDraft,
} from '../utils/drafts';

const PRICING_OPTIONS: { value: PricingModel; hint: string }[] = [
  { value: 'Free', hint: 'No cost to use' },
  { value: 'Freemium', hint: 'Free tier + paid upgrade' },
  { value: 'Paid', hint: 'Requires payment' },
  { value: 'Open Source', hint: 'Source code available' },
];

const STEPS = ['Website', 'Media', 'Founder', 'Launch'] as const;

interface FormState {
  id?: string;
  url: string;
  name: string;
  tagline: string;
  description: string;
  category: Category | string;
  categories: Category[];
  logoDataUrl: string;
  screenshots: string[];
  demoVideoUrl: string;
  twitter: string;
  linkedin: string;
  youtube: string;
  appStore: string;
  playStore: string;
  chromeWebStore: string;
  productHunt: string;
  github: string;
  discord: string;
  pricingModel: PricingModel | '';
  targetAudience: string;
  problemItSolves: string;
  solution: string;
  uniqueSellingPoint: string;
  creatorName: string;
  creatorXHandle: string;
  creatorAvatar: string;
  creatorRole: string;
  offerDiscount: string;
  offerCode: string;
  offerUrl: string;
  offerDetails: string;
  scheduledLaunchWeek?: number;
  scheduledLaunchDate?: number;
}

type FieldKey = 'name' | 'tagline' | 'url' | 'category' | 'demoVideoUrl';

const EMPTY_FORM: FormState = {
  url: '',
  name: '',
  tagline: '',
  description: '',
  category: '',
  categories: [],
  logoDataUrl: '',
  screenshots: [],
  demoVideoUrl: '',
  twitter: '',
  linkedin: '',
  youtube: '',
  appStore: '',
  playStore: '',
  chromeWebStore: '',
  productHunt: '',
  github: '',
  discord: '',
  pricingModel: '',
  targetAudience: '',
  problemItSolves: '',
  solution: '',
  uniqueSellingPoint: '',
  creatorName: '',
  creatorXHandle: '',
  creatorAvatar: '',
  creatorRole: '',
  offerDiscount: '',
  offerCode: '',
  offerUrl: '',
  offerDetails: '',
};

function autoFormatUrl(raw: string): string {
  const v = raw.trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  return `https://${v}`;
}

function autoFormatHandle(raw: string): string {
  let v = raw.trim();
  if (!v) return '';
  v = v.replace(/^https?:\/\/(www\.)?(twitter|x)\.com\//i, '');
  v = v.replace(/\/.*$/, '');
  v = v.replace(/^@+/, '');
  return v ? `@${v}` : '';
}

function loadDraft(): Partial<FormState> | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FormState>;
    if (typeof parsed !== 'object' || parsed === null) return null;
    return parsed;
  } catch {
    return null;
  }
}

function loadSavedStep(): number {
  try {
    const raw = localStorage.getItem(STEP_KEY);
    if (!raw) return 0;
    const parsed = parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 && parsed <= 3 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveDraft(state: FormState, currentStep?: number, userId?: string) {
  try {
    saveLaunchDraft(state, typeof currentStep === 'number' ? currentStep : 0, userId);
  } catch {
    /* ignore storage errors */
  }
}

function clearDraft(draftId?: string, userId?: string) {
  clearActiveDraft();
  if (draftId && userId) {
    deleteLaunchDraft(draftId, userId);
  }
}

function normalizeTwitterHandle(raw: string): string {
  let v = raw.trim();
  if (!v) return '';
  return v
    .replace(/^https?:\/\//i, '')
    .replace(/^(www\.)?(twitter\.com|x\.com)\/?/i, '')
    .replace(/^@/, '')
    .split(/[/?#]/)[0];
}

function normalizeUrl(raw: string): { ok: boolean; value: string; error?: string } {
  let u = raw.trim();
  if (!u) return { ok: false, value: u, error: 'Enter your website URL' };
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  try {
    const parsed = new URL(u);
    if (!parsed.hostname.includes('.')) {
      return { ok: false, value: u, error: 'That does not look like a website address' };
    }
    if (parsed.hostname.includes('..') || parsed.hostname.startsWith('.') || parsed.hostname.endsWith('.')) {
      return { ok: false, value: u, error: 'Please enter a valid website domain without extra dots or spaces' };
    }
    return { ok: true, value: u };
  } catch {
    return { ok: false, value: u, error: 'Enter a valid URL, e.g. https://yourproduct.com' };
  }
}

/**
 * Domain-only key used to detect a website that is already listed.
 * Ignores protocol, "www.", path, query, hash, casing and trailing slash so
 * https://www.Example.com/ and http://example.com both resolve to "example.com".
 */
function websiteDomainKey(raw: string): string {
  let value = raw.trim().toLowerCase();
  if (!value) return '';
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  try {
    return new URL(value).hostname.replace(/^www\./, '');
  } catch {
    return value
      .replace(/^https?:\/\//i, '')
      .replace(/^www\./, '')
      .split(/[/?#]/)[0];
  }
}

const duplicateListingMessage = (name?: string) =>
  name
    ? `"${name}" is already submitted or listed on TopSAAS. You cannot submit the same product twice unless you relaunch it.`
    : 'This website is already submitted or listed on TopSAAS. You cannot submit the same product twice unless you relaunch it.';

interface SubmitPageProps {
  isSignedIn: boolean;
  isAdmin?: boolean;
  userId?: string;
  userEmail?: string;
  defaultCreatorName?: string;
  defaultCreatorAvatar?: string;
  onBack: () => void;
  onSignInRequest: () => void;
  onSubmit: (details: SubmitProductDetails) => Promise<string | null | undefined>;
  onViewListing: (productId: string) => void;
  soundEnabled: boolean;
  products?: Product[];
  submissions?: WebsiteSubmission[];
  onUpvote?: (product: Product) => void;
  userUpvotes?: Set<string>;
}

const inputClass = (invalid: boolean) =>
  `w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 transition-shadow ${invalid
    ? 'border-red-500/70 focus:border-red-500 focus:ring-red-500/25'
    : 'border-neutral-300 focus:border-neutral-900 focus:ring-neutral-900/10'
  }`;

const labelClass = 'mb-1.5 block text-xs font-bold text-neutral-900';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-red-600">
      <AlertCircle className="h-3 w-3 shrink-0" />
      {message}
    </p>
  );
}

export const SubmitPage: React.FC<SubmitPageProps> = ({
  isSignedIn,
  isAdmin = false,
  userId,
  userEmail,
  defaultCreatorName = '',
  defaultCreatorAvatar = '',
  onBack,
  onSignInRequest,
  onSubmit,
  onViewListing,
  soundEnabled,
  products = [],
  submissions = [],
  onUpvote,
  userUpvotes = new Set<string>(),
}) => {
  const promoActive = useChristmasPromoActive();
  const verifiedPriceLabel = useVerifiedLaunchPriceLabel();
  const isAdminUser = Boolean(
    isAdmin || userEmail?.trim().toLowerCase() === 'joelpillar88@gmail.com'
  );

  useEffect(() => {
    return applyPageSeo({
      ...submitSeo(),
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Submit Your SaaS — TopSAAS Launchpad',
        description: 'Submit your software for verification, community upvoting, and featured promotion on TopSAAS.',
        url: 'https://www.topsaas.space/submit',
      },
      jsonLdId: 'submit-jsonld',
    });
  }, []);

  const [form, setForm] = useState<FormState>(() => {
    // Only load cached draft if the user is authenticated; logged out users get a completely clean form
    const draft = isSignedIn ? loadDraft() : null;
    if (!isSignedIn) {
      clearDraft();
    }
    const initial: FormState = {
      ...EMPTY_FORM,
      id: draft?.id || (userId ? `draft_${userId}_launch` : 'draft_active'),
      creatorName: isSignedIn ? (defaultCreatorName || '') : '',
      creatorAvatar: isSignedIn ? (defaultCreatorAvatar || '') : '',
      ...(draft || {}),
    };
    if (!initial.id) {
      initial.id = userId ? `draft_${userId}_launch` : 'draft_active';
    }
    if (draft?.categories && draft.categories.length > 0) {
      const single = draft.categories[0];
      initial.categories = [single];
      initial.category = single;
    } else if (draft?.category) {
      const first = draft.category.split(',')[0]?.trim() as Category;
      if (first) {
        initial.categories = [first];
        initial.category = first;
      }
    }

    try {
      const prefillUrl = localStorage.getItem('topsaas_submit_initial_url');
      if (prefillUrl) {
        localStorage.removeItem('topsaas_submit_initial_url');
        initial.url = autoFormatUrl(prefillUrl);
      }
    } catch { }

    return initial;
  });
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [banner, setBanner] = useState<string | null>(null);

  // A website can only be submitted/listed once (unless relaunching). Match the entered
  // domain against both live directory products and non-rejected submissions.
  const duplicateListing = useMemo(() => {
    const key = websiteDomainKey(form.url);
    if (!key) return null;
    const matchProd = products.find(
      (p) => !isSponsorOnlyProduct(p) && websiteDomainKey(p.url) === key
    );
    if (matchProd) return { id: matchProd.id, name: matchProd.name };
    const matchSub = submissions.find(
      (s) => s.status !== 'rejected' && websiteDomainKey(s.url) === key
    );
    return matchSub ? { id: matchSub.id, name: matchSub.name } : null;
  }, [form.url, products, submissions]);

  const [step, setStep] = useState<number>(() => (isSignedIn ? loadSavedStep() : 0));
  const [autoRelaunch, setAutoRelaunch] = useState<boolean>(() => {
    try {
      const fromPricing = localStorage.getItem('topsaas_submit_auto_relaunch');
      if (fromPricing === 'true') {
        localStorage.removeItem('topsaas_submit_auto_relaunch');
        return true;
      }
    } catch { }
    return false;
  });
  const [autoRelaunchPaid, setAutoRelaunchPaid] = useState<boolean>(false);
  const [isAutoRelaunchModalOpen, setIsAutoRelaunchModalOpen] = useState(false);
  const [isUpvoteModalOpen, setIsUpvoteModalOpen] = useState(false);
  const [isPayingRelaunch, setIsPayingRelaunch] = useState(false);
  const [relaunchEmail, setRelaunchEmail] = useState('');

  // Automatically persist form inputs and active step on every change ONLY when signed in
  useEffect(() => {
    if (!isSignedIn) {
      clearDraft();
      return;
    }
    if (form.name || form.url || form.tagline) {
      saveDraft(form, step, userId);
    }
  }, [form, step, isSignedIn, userId]);

  // When authentication status changes: if logged out, wipe any cached drafts and reset form
  useEffect(() => {
    if (!isSignedIn) {
      clearDraft();
      setForm({
        ...EMPTY_FORM,
        creatorName: '',
        creatorAvatar: '',
      });
      setStep(0);
    } else {
      const draft = loadDraft();
      if (draft) {
        setForm((prev) => ({
          ...prev,
          creatorName: prev.creatorName || draft.creatorName || defaultCreatorName || '',
          creatorAvatar: prev.creatorAvatar || draft.creatorAvatar || defaultCreatorAvatar || '',
          ...draft,
          logoDataUrl: prev.logoDataUrl || draft.logoDataUrl || '',
          screenshots: prev.screenshots.length > 0 ? prev.screenshots : (draft.screenshots || []),
        }));
        setStep(loadSavedStep());
      } else if (defaultCreatorName || defaultCreatorAvatar) {
        setForm((prev) => ({
          ...prev,
          creatorName: prev.creatorName || defaultCreatorName || '',
          creatorAvatar: prev.creatorAvatar || defaultCreatorAvatar || '',
        }));
      }
    }
  }, [isSignedIn, defaultCreatorName, defaultCreatorAvatar]);

  // Ensure prefilled URL from localStorage (e.g. from HomeHero "Launch Now") is loaded
  useEffect(() => {
    try {
      const prefillUrl = localStorage.getItem('topsaas_submit_initial_url');
      if (prefillUrl) {
        localStorage.removeItem('topsaas_submit_initial_url');
        setForm((prev) => ({ ...prev, url: autoFormatUrl(prefillUrl) }));
        setStep(0);
      }
      const fromPricing = localStorage.getItem('topsaas_submit_auto_relaunch');
      if (fromPricing === 'true') {
        localStorage.removeItem('topsaas_submit_auto_relaunch');
        setAutoRelaunch(true);
      }
    } catch { }
  }, []);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCategoryOpen, setIsCategoryOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');
  const [isDraggingLogo, setIsDraggingLogo] = useState(false);
  const [isAddingShots, setIsAddingShots] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);

  const [launched, setLaunched] = useState<{ id: string; name: string; url?: string } | null>(null);
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [badgeVerified, setBadgeVerified] = useState(false);
  const [isCheckingBadge, setIsCheckingBadge] = useState(false);
  const [badgeCheckMessage, setBadgeCheckMessage] = useState<string | null>(null);
  const [badgeSnippetCopied, setBadgeSnippetCopied] = useState(false);

  // Reset badge verification whenever the product URL changes
  useEffect(() => {
    setBadgeVerified(false);
    setBadgeCheckMessage(null);
  }, [form.url]);

  const BADGE_EMBED_SNIPPET =
    '<a href="https://www.topsaas.space" target="_blank" rel="noopener"><img src="https://www.topsaas.space/Share%20Badge/TopSAAS%20Type%202%20-%20light.png" alt="Featured on TopSAAS" width="200" height="49" /></a>';

  const handleCopyBadgeSnippet = () => {
    try {
      navigator.clipboard.writeText(BADGE_EMBED_SNIPPET);
      setBadgeSnippetCopied(true);
      playSound('click', soundEnabled);
      setTimeout(() => setBadgeSnippetCopied(false), 2200);
    } catch { }
  };

  const handleVerifyLiveBadge = async () => {
    const check = normalizeUrl(form.url);
    if (!check.ok) {
      setBadgeCheckMessage('Enter a valid website URL on Step 1 first.');
      return;
    }
    setIsCheckingBadge(true);
    setBadgeCheckMessage(null);
    playSound('click', soundEnabled);
    try {
      const result = await verifyBadgeViaEdge(check.value);
      if (result.verified) {
        setBadgeVerified(true);
        setBadgeCheckMessage('TopSAAS badge verified on your site! Community upvote gate unlocked.');
        playSound('success', soundEnabled);
      } else {
        setBadgeVerified(false);
        setBadgeCheckMessage(
          result.reason || 'TopSAAS badge was not detected yet. Deploy the snippet to your homepage and try again.'
        );
        playSound('error', soundEnabled);
      }
    } catch {
      setBadgeVerified(false);
      setBadgeCheckMessage('Could not reach your site right now. Make sure it is live and publicly accessible.');
    } finally {
      setIsCheckingBadge(false);
    }
  };
  const [showAdvancedDetails, setShowAdvancedDetails] = useState<boolean>(() => {
    return Boolean(form.problemItSolves || form.solution || form.uniqueSellingPoint);
  });
  const [fallbackProducts, setFallbackProducts] = useState<Product[]>([]);

  useEffect(() => {
    if (!products || products.length === 0) {
      loadProducts().then((res) => {
        if (res && res.length > 0) setFallbackProducts(res);
      }).catch(() => { });
    }
  }, [products]);

  const allAvailableProducts = useMemo(() => {
    if (products && products.length > 0) return products;
    return fallbackProducts;
  }, [products, fallbackProducts]);

  // ── Public Live Directory Products (Excludes sponsors & queued future launches) ──
  const livePublicProducts = useMemo(() => {
    const now = Date.now();
    return allAvailableProducts.filter((p) => {
      if (isSponsorOnlyProduct(p)) return false;
      // Exclude products queued for future launch weeks
      if (p.scheduledLaunchWeek != null) {
        const weekStart = getWeekByNumber(Number(p.scheduledLaunchWeek)).start;
        if (weekStart > now) return false;
      }
      // Exclude products queued for future launch dates
      if (p.scheduledLaunchDate != null) {
        if (Number(p.scheduledLaunchDate) > now) return false;
      }
      // Exclude future createdAt
      if (p.createdAt && Number(p.createdAt) > now) {
        return false;
      }
      return true;
    });
  }, [allAvailableProducts]);

  // Snapshot IDs the user had already upvoted prior to this session
  const priorUpvotedIdsRef = useRef<Set<string> | null>(null);
  if (priorUpvotedIdsRef.current === null && userUpvotes && userUpvotes.size > 0) {
    priorUpvotedIdsRef.current = new Set(userUpvotes);
  }

  // Candidate products: Only show products the user has NOT upvoted in prior sessions.
  // Rule: Only show present week launches for people to upvote; don't show past weeks
  // except if there are no launches this week to show.
  const { candidateProducts, isShowingCurrentWeekOnly } = useMemo(() => {
    const priorSet = priorUpvotedIdsRef.current;
    const unvotedLive = livePublicProducts.filter((p) => {
      if (priorSet && isProductUpvoted(p.id, priorSet)) return false;
      return true;
    });

    const nowMs = Date.now();
    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
    const getProductRecencyMs = (p: Product): number =>
      Math.max(p.lastRelaunchedAt ?? 0, p.scheduledLaunchDate ?? 0, p.createdAt ?? 0);

    const isRevstats = (p: Product): boolean => {
      const id = (p.id || '').toLowerCase();
      const name = (p.name || '').trim().toLowerCase();
      const url = (p.url || '').toLowerCase();
      return (
        id === 'prod-sub-1798793924333-1-4kswgp' ||
        name === 'revstats' ||
        url.includes('revstats.space')
      );
    };

    const currentWeek = getWeekInfo(nowMs);
    const isCurrentWeekOrRecentVerified = (p: Product): boolean =>
      isProductInLaunchRound(p, currentWeek) ||
      (Boolean(p.verified) && nowMs - getProductRecencyMs(p) <= SEVEN_DAYS_MS);

    const isCurrent = unvotedLive.some(isCurrentWeekOrRecentVerified);
    const candidates = isCurrent
      ? unvotedLive.filter((p) => isRevstats(p) || isCurrentWeekOrRecentVerified(p))
      : unvotedLive;

    const sorted = [...candidates].sort((a, b) => {
      // Always pin Revstats at the very top of the /submit upvote list
      const aRevstats = isRevstats(a);
      const bRevstats = isRevstats(b);
      if (aRevstats !== bRevstats) return aRevstats ? -1 : 1;

      // For any week with verified launches, verified startups always appear
      // at the top (newest verified startup first)
      const aVerified = Boolean(a.verified);
      const bVerified = Boolean(b.verified);
      if (aVerified !== bVerified) return aVerified ? -1 : 1;
      if (aVerified && bVerified) {
        const recencyDiff = getProductRecencyMs(b) - getProductRecencyMs(a);
        if (recencyDiff !== 0) return recencyDiff;
      }
      const rankA = a.rank ?? 9999;
      const rankB = b.rank ?? 9999;
      if (rankA !== rankB) return rankA - rankB;
      return (b.upvotes ?? 0) - (a.upvotes ?? 0);
    });

    return {
      candidateProducts: sorted,
      isShowingCurrentWeekOnly: isCurrent,
    };
  }, [livePublicProducts]);

  // Total eligible unvoted products available on the platform for this user
  const totalEligibleCount = candidateProducts.length;

  // Number of candidate products upvoted in this session
  const sessionUpvotedCount = useMemo(() => {
    if (candidateProducts.length === 0) return 0;
    return candidateProducts.filter((p) => isProductUpvoted(p.id, userUpvotes)).length;
  }, [candidateProducts, userUpvotes]);

  // Target requirement: upvote 5 products, or all available if fewer than 5 exist on the platform
  const requiredUpvotes = Math.min(5, totalEligibleCount);
  const isUpvoteRequirementMet = isAdminUser || sessionUpvotedCount >= requiredUpvotes;

  // ── Launch Tier & Verification States ──
  const [submissionPlan, setSubmissionPlan] = useState<'free' | 'paid_19'>(() => {
    try {
      const fromStorage = localStorage.getItem('topsaas_submit_plan');
      if (fromStorage === 'paid_19' || fromStorage === 'verified') return 'paid_19';
    } catch { }
    return 'free';
  });
  const [showAllVerifiedFeatures, setShowAllVerifiedFeatures] = useState(false);
  const [showAllStarterFeatures, setShowAllStarterFeatures] = useState(false);
  const hasCustomWeekPickRef = useRef(false);

  const selectFreePlan = () => {
    playSound('click', soundEnabled);
    hasCustomWeekPickRef.current = false;
    setSubmissionPlan('free');
  };

  const selectPaidPlan = () => {
    playSound('click', soundEnabled);
    setSubmissionPlan('paid_19');
    setAutoRelaunch(false);
    if (!hasCustomWeekPickRef.current) {
      const currentWeek = getWeekInfo();
      setForm((prev) => ({
        ...prev,
        scheduledLaunchWeek: currentWeek.weekNumber,
        scheduledLaunchDate: currentWeek.start,
      }));
    }
  };

  // ── OpenAI Auto-fill States ──
  const [isAutofilling, setIsAutofilling] = useState(false);
  const [autofillSuccess, setAutofillSuccess] = useState(false);

  const categoryRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const screenshotsInputRef = useRef<HTMLInputElement | null>(null);
  const founderPhotoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (categoryRef.current && !categoryRef.current.contains(e.target as Node)) {
        setIsCategoryOpen(false);
      }
    };
    if (isCategoryOpen) document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [isCategoryOpen]);

  const handleAutofill = async () => {
    const rawUrl = form.url.trim();
    if (!rawUrl) {
      setErrors((prev) => ({ ...prev, url: 'Enter your website URL first to auto-fill.' }));
      setBanner('Please enter your website URL before clicking Auto-fill.');
      playSound('click', soundEnabled);
      return;
    }

    const check = normalizeUrl(rawUrl);
    if (!check.ok) {
      setErrors((prev) => ({ ...prev, url: check.error || 'Enter a valid website URL.' }));
      setBanner(check.error || 'Please enter a valid website URL before auto-filling.');
      playSound('click', soundEnabled);
      return;
    }

    if (duplicateListing) {
      const message = duplicateListingMessage(duplicateListing.name);
      setErrors((prev) => ({ ...prev, url: message }));
      setBanner(message);
      playSound('error', soundEnabled);
      return;
    }

    const targetUrl = check.value;
    setIsAutofilling(true);
    setBanner(null);
    setErrors((prev) => ({ ...prev, url: undefined }));

    try {
      const res = await autofillWithOpenAI(targetUrl);

      if (!res.ok || !res.data) {
        setIsAutofilling(false);
        setBanner(formatAutofillErrorMessage(res.error, targetUrl) || 'Failed to auto-fill details from website.');
        return;
      }

      const d = res.data;
      setForm((prev) => {
        const primaryCat = (d.category || (d.categories && d.categories[0]) || prev.categories[0]) as Category | undefined;
        const nextCats = primaryCat ? [primaryCat] : [];

        return {
          ...prev,
          url: targetUrl,
          name: d.name || prev.name,
          tagline: d.tagline || prev.tagline,
          description: d.description || prev.description,
          category: primaryCat || prev.category,
          categories: nextCats,
          pricingModel: d.pricingModel || prev.pricingModel,
          targetAudience: d.targetAudience || prev.targetAudience,
          problemItSolves: d.problemItSolves || prev.problemItSolves,
          solution: d.solution || prev.solution,
          uniqueSellingPoint: d.uniqueSellingPoint || prev.uniqueSellingPoint,
          twitter: d.twitter ? autoFormatHandle(d.twitter) : prev.twitter,
          github: d.github || prev.github,
          linkedin: d.linkedin || prev.linkedin,
          discord: d.discord || prev.discord,
          youtube: d.youtube || prev.youtube,
          productHunt: d.productHunt || prev.productHunt,
        };
      });

      // Clear any validation errors for auto-filled fields
      setErrors({});
      setBanner(null);
      setIsAutofilling(false);
      setAutofillSuccess(true);
      playSound('success', soundEnabled);

      try {
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.4 } });
      } catch { }

      setTimeout(() => setAutofillSuccess(false), 3000);
    } catch (err: any) {
      setIsAutofilling(false);
      setBanner(formatAutofillErrorMessage(err?.message, targetUrl) || 'Something went wrong while auto-filling.');
    }
  };

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if ((key === 'name' || key === 'tagline' || key === 'url' || key === 'category') && value) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const toggleCategory = (cat: Category) => {
    playSound('click', soundEnabled);
    setForm((prev) => {
      const exists = prev.categories.includes(cat);
      const nextCats: Category[] = exists ? [] : [cat];
      setErrors((errs) => ({ ...errs, category: undefined }));
      return {
        ...prev,
        categories: nextCats,
        category: nextCats[0] || '',
      };
    });
    setIsCategoryOpen(false);
  };

  // ── Per-step validation ──
  const validateStep = (i: number): Partial<Record<FieldKey, string>> => {
    const out: Partial<Record<FieldKey, string>> = {};
    if (i === 0) {
      if (!form.url.trim()) {
        out.url = 'Enter your website URL.';
      } else {
        const check = normalizeUrl(form.url);
        if (!check.ok) {
          out.url = check.error || 'Enter a valid website URL, e.g. https://yourproduct.com';
        } else if (duplicateListing) {
          out.url = duplicateListingMessage(duplicateListing.name);
        }
      }

      if (!form.name.trim()) {
        out.name = 'Enter your product name.';
      } else if (form.name.trim().length < 2) {
        out.name = 'Product name must be at least 2 characters.';
      } else if (form.name.trim().length > 60) {
        out.name = 'Keep the name under 60 characters.';
      }

      if (!form.tagline.trim()) {
        out.tagline = 'Add a one-line tagline for your product.';
      } else if (form.tagline.trim().length < 3) {
        out.tagline = 'Tagline must be at least 3 characters.';
      } else if (form.tagline.trim().length > 80) {
        out.tagline = 'Taglines are capped at 80 characters.';
      }

      if (form.categories.length === 0 && !form.category.trim()) {
        out.category = 'Choose a category for your listing.';
      }
    } else if (i === 1) {
      if (form.demoVideoUrl.trim()) {
        const check = normalizeUrl(form.demoVideoUrl);
        if (!check.ok) out.demoVideoUrl = 'Enter a valid video URL or clear this field.';
      }
    }
    return out;
  };

  const isStepComplete = (i: number): boolean => {
    const errs = validateStep(i);
    if (Object.keys(errs).length > 0) return false;
    if (i === 0) {
      return (
        form.name.trim().length >= 2 &&
        form.tagline.trim().length >= 3 &&
        normalizeUrl(form.url).ok &&
        (form.categories.length > 0 || !!form.category.trim())
      );
    }
    if (i === 1) {
      return isStepComplete(0);
    }
    if (i === 2) {
      return isStepComplete(1);
    }
    if (i === 3) {
      return isStepComplete(2);
    }
    return false;
  };

  const handleTabClick = (targetStep: number) => {
    if (targetStep === step) return;
    if (targetStep < step) {
      playSound('click', soundEnabled);
      setStep(targetStep);
      setErrors({});
      setBanner(null);
      requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      return;
    }
    // Moving forwards: validate all prior steps up to targetStep
    for (let s = 0; s < targetStep; s++) {
      const stepErrors = validateStep(s);
      if (Object.keys(stepErrors).length > 0 || !isStepComplete(s)) {
        setStep(s);
        setErrors(stepErrors);
        setBanner(
          s === 0 && duplicateListing
            ? duplicateListingMessage(duplicateListing.name)
            : 'Please fill in the required fields before proceeding to the next step.'
        );
        playSound('click', soundEnabled);
        requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
        return;
      }
    }
    playSound('click', soundEnabled);
    setStep(targetStep);
    setErrors({});
    setBanner(null);
    requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const handleNext = () => {
    const stepErrors = validateStep(step);
    if (Object.keys(stepErrors).length > 0 || !isStepComplete(step)) {
      setErrors(stepErrors);
      setBanner(
        step === 0 && duplicateListing
          ? duplicateListingMessage(duplicateListing.name)
          : 'Please complete the required fields to continue.'
      );
      playSound('click', soundEnabled);
      return;
    }
    setErrors({});
    setBanner(null);
    playSound('click', soundEnabled);
    const next = Math.min(step + 1, STEPS.length - 1);
    setStep(next);
    requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  // ── Logo ──
  const applyLogoFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setBanner('Choose an image file — PNG, JPG, SVG or WebP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setBanner('Logo must be smaller than 5 MB.');
      return;
    }
    try {
      const cleanPrefix = (form.name || 'product').toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 24) || 'product';
      const cdnUrl = await uploadScreenshotToStorage(file, `${cleanPrefix}-logo`);
      if (!cdnUrl) {
        setBanner('Could not upload logo to Cloudflare R2. Please sign in and try again.');
        playSound('error', soundEnabled);
        return;
      }
      set('logoDataUrl', cdnUrl);
      playSound('click', soundEnabled);
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Could not process that image.');
    }
  };

  // ── Feature screenshots (up to 4) ──
  const applyScreenshotFiles = async (files: FileList | File[]) => {
    const remaining = 4 - form.screenshots.length;
    if (remaining <= 0) {
      setBanner('You can add up to 4 screenshots.');
      return;
    }
    setIsAddingShots(true);
    const added: string[] = [];
    try {
      for (const file of Array.from(files).slice(0, remaining)) {
        if (!file.type.startsWith('image/')) {
          setBanner('Choose an image file — PNG, JPG, SVG or WebP.');
          break;
        }
        if (file.size > 8 * 1024 * 1024) {
          setBanner('Each screenshot must be smaller than 8 MB.');
          break;
        }
        try {
          const storageUrl = await uploadScreenshotToStorage(file, form.name || 'product');
          if (!storageUrl) {
            setBanner('Could not upload screenshot to Cloudflare R2. Please sign in and try again.');
            playSound('error', soundEnabled);
            break;
          }
          added.push(storageUrl);
        } catch (err) {
          setBanner(err instanceof Error ? err.message : 'Could not process that screenshot.');
          break;
        }
      }
      if (added.length > 0) {
        set('screenshots', [...form.screenshots, ...added].slice(0, 4));
        playSound('click', soundEnabled);
      }
    } finally {
      setIsAddingShots(false);
    }
  };

  const [draggedScreenshotIndex, setDraggedScreenshotIndex] = useState<number | null>(null);
  const [dragOverScreenshotIndex, setDragOverScreenshotIndex] = useState<number | null>(null);

  const moveScreenshot = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= form.screenshots.length || fromIndex === toIndex) return;
    setForm((prev) => {
      const updated = [...prev.screenshots];
      const [moved] = updated.splice(fromIndex, 1);
      updated.splice(toIndex, 0, moved);
      return { ...prev, screenshots: updated };
    });
    playSound('click', soundEnabled);
  };

  const removeScreenshot = (index: number) => {
    set('screenshots', form.screenshots.filter((_, i) => i !== index));
    playSound('click', soundEnabled);
  };

  // ── Founder Photo ──
  const applyFounderPhoto = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setBanner('Choose an image file — PNG, JPG, SVG or WebP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setBanner('Founder photo must be smaller than 5 MB.');
      return;
    }
    try {
      const cdnUrl = await uploadScreenshotToStorage(file, `founder-avatar-${userId || 'user'}`);
      if (!cdnUrl) {
        setBanner('Could not upload photo to Cloudflare R2. Please sign in and try again.');
        playSound('error', soundEnabled);
        return;
      }
      set('creatorAvatar', cdnUrl);
      playSound('click', soundEnabled);
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Could not process photo.');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingLogo(false);
    const file = e.dataTransfer.files?.[0];
    if (file) applyLogoFile(file);
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const file = e.clipboardData?.files?.[0];
    if (file) {
      e.preventDefault();
      applyLogoFile(file);
    }
  };

  // ── Launch ──
  const handleLaunch = async () => {
    // A live listing cannot be submitted again, regardless of which step the user is on.
    if (duplicateListing) {
      const message = duplicateListingMessage(duplicateListing.name);
      setErrors((prev) => ({ ...prev, url: message }));
      setBanner(message);
      setStep(0);
      playSound('error', soundEnabled);
      requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      return;
    }

    // Validate every step; jump to the first one with a problem
    const missing: number[] = [];
    for (let i = 0; i < STEPS.length; i++) {
      if (Object.keys(validateStep(i)).length > 0 || !isStepComplete(i)) missing.push(i);
    }
    if (missing.length > 0) {
      const first = missing[0];
      setErrors(validateStep(first));
      setBanner('Some required fields are still empty — they are marked below.');
      setStep(first);
      requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      return;
    }

    if (submissionPlan === 'free' && !isUpvoteRequirementMet && !badgeVerified) {
      playSound('click', soundEnabled);
      setIsUpvoteModalOpen(true);
      return;
    }

    if (submissionPlan === 'paid_19') {
      setIsSubmitting(true);
      try {
        // Submit payload without triggering success UI/confetti beforehand
        const newId = await executeSubmission(undefined, undefined, true);
        if (newId) {
          localStorage.setItem('topsaas_pending_paid_submission', JSON.stringify({
            id: newId,
            name: form.name.trim(),
            url: form.url.trim(),
            email: userEmail || undefined,
            plan: 'onetime',
          }));

          await redirectToCheckout({
            planType: 'onetime',
            productName: form.name.trim(),
            targetProductId: newId,
            customerEmail: userEmail || undefined,
            placement: 'verified',
          });
        }
      } catch (err: any) {
        console.error('Fast-Track checkout error:', err);
        setBanner(err?.message || 'Failed to start checkout. Please try again.');
        setIsSubmitting(false);
      }
      return;
    }

    // When users toggle the $5, it does nothing till they click submit
    // Once they click on submit, show the modal so they can pay from there
    if (autoRelaunch && !autoRelaunchPaid) {
      setIsAutoRelaunchModalOpen(true);
      return;
    }

    await executeSubmission();
  };

  const executeSubmission = async (
    overrideAutoRelaunch?: boolean,
    overridePaid?: boolean,
    skipSuccessUi?: boolean
  ): Promise<string | undefined> => {
    // Final guard: never create a submission for a website that is already live.
    if (duplicateListing) {
      const message = duplicateListingMessage(duplicateListing.name);
      setErrors((prev) => ({ ...prev, url: message }));
      setBanner(message);
      setStep(0);
      playSound('error', soundEnabled);
      return undefined;
    }

    setIsSubmitting(true);
    setBanner(null);
    try {
      const check = normalizeUrl(form.url);

      const cleanUrl = (raw: string): string => {
        let u = raw.trim();
        if (!u) return '';
        if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
        return u;
      };

      const socials: ProductSocial[] = [];
      if (form.twitter.trim()) {
        const handle = normalizeTwitterHandle(form.twitter);
        socials.push({ platform: 'x', url: `https://x.com/${handle}` });
      }
      if (form.linkedin.trim()) socials.push({ platform: 'linkedin', url: cleanUrl(form.linkedin) });
      if (form.youtube.trim()) socials.push({ platform: 'youtube', url: cleanUrl(form.youtube) });
      if (form.productHunt.trim()) socials.push({ platform: 'product_hunt', url: cleanUrl(form.productHunt) });
      if (form.github.trim()) socials.push({ platform: 'github', url: cleanUrl(form.github) });
      if (form.discord.trim()) socials.push({ platform: 'discord', url: cleanUrl(form.discord) });
      if (form.appStore.trim()) socials.push({ platform: 'app_store', url: cleanUrl(form.appStore) });
      if (form.playStore.trim()) socials.push({ platform: 'play_store', url: cleanUrl(form.playStore) });
      if (form.chromeWebStore.trim()) socials.push({ platform: 'chrome_web_store', url: cleanUrl(form.chromeWebStore) });
      const finalCategory = (form.categories[0] || form.category.split(',')[0]?.trim() || '') as Category;

      const isRelaunch = overrideAutoRelaunch !== undefined ? overrideAutoRelaunch : autoRelaunch;
      const isPaid = overridePaid !== undefined ? overridePaid : autoRelaunchPaid;

      // 1) Duplicate product/domain guard (applies to ALL non-relaunch submissions, free or paid)
      if (!isRelaunch) {
        const targetDomainKey = websiteDomainKey(check.value);
        const dupSub = submissions.find(
          (s) => s.status !== 'rejected' && websiteDomainKey(s.url) === targetDomainKey
        );
        const dupProd = products.find(
          (p) => !isSponsorOnlyProduct(p) && websiteDomainKey(p.url) === targetDomainKey
        );

        let liveDupName: string | null = dupProd?.name || dupSub?.name || null;
        if (!liveDupName && targetDomainKey) {
          try {
            const [{ data: liveProds }, { data: liveSubs }] = await Promise.all([
              supabase.from('products').select('name, url, is_sponsor_only'),
              supabase.from('submissions').select('name, url, status').neq('status', 'rejected'),
            ]);
            const liveProdMatch = (liveProds || []).find(
              (p) => !p.is_sponsor_only && websiteDomainKey(p.url) === targetDomainKey
            );
            const liveSubMatch = (liveSubs || []).find(
              (s) => websiteDomainKey(s.url) === targetDomainKey
            );
            liveDupName = liveProdMatch?.name || liveSubMatch?.name || null;
          } catch {
            // Fall back to in-memory check + DB trigger
          }
        }

        if (liveDupName) {
          setBanner(duplicateListingMessage(liveDupName));
          playSound('error', soundEnabled);
          setIsSubmitting(false);
          return undefined;
        }
      }

      // Hard-gate free submissions (admins bypass all quantity and weekly caps):
      // 2) Global 20/week cap
      // 3) Per-founder cap: 1 free launch per week (paid Verified Launch / Auto Relaunch bypasses)
      if (!isAdminUser && submissionPlan !== 'paid_19' && !isRelaunch) {

        const liveCounts = await fetchLiveWeeklyLaunchCounts();
        const currentWeekNum = getWeekNumber(Date.now());

        // Gather weeks where this founder already has a free submission/product,
        // plus total free launches & whether the founder has any paid/verified history.
        const founderFreeWeeks = new Set<number>();
        const founderFreeItemKeys = new Set<string>();
        let isPaidUser = false;
        const cleanUserEmail = userEmail?.trim().toLowerCase() || '';

        const recordWeekIfFree = (
          itemId: string | undefined,
          weekVal: number | string | null | undefined,
          createdTs: number | string | null | undefined,
          verified?: boolean,
          paid?: boolean,
          pendingPlan?: string | null
        ) => {
          if (verified || paid || pendingPlan === 'verified' || pendingPlan === 'relaunch') {
            isPaidUser = true;
            return;
          }
          if (itemId) {
            founderFreeItemKeys.add(itemId.replace(/^prod-/, ''));
          }
          const w = weekVal != null ? Number(weekVal) : (createdTs != null ? getWeekNumber(Number(createdTs)) : null);
          if (w && Number.isFinite(w)) founderFreeWeeks.add(w);
        };

        for (const s of submissions) {
          if (s.status === 'rejected') continue;
          const isOwner =
            (userId && s.submittedBy === userId) ||
            (cleanUserEmail && s.backerEmail?.trim().toLowerCase() === cleanUserEmail);
          if (isOwner) {
            recordWeekIfFree(s.id, s.scheduledLaunchWeek, s.submittedAt, s.verified, s.autoRelaunchPaid);
          }
        }
        for (const p of products) {
          if (isSponsorOnlyProduct(p)) continue;
          const isOwner =
            (userId && p.submittedBy === userId) ||
            (cleanUserEmail && p.sponsorContactEmail?.trim().toLowerCase() === cleanUserEmail);
          if (isOwner) {
            if (p.isSponsored) isPaidUser = true;
            recordWeekIfFree(p.id, p.scheduledLaunchWeek, p.createdAt, p.verified, p.autoRelaunchPaid);
          }
        }

        // Also check live Supabase submissions & products tables in case props are stale
        if (userId || cleanUserEmail) {
          try {
            const filters: string[] = [];
            if (userId) filters.push(`submitted_by.eq.${userId}`);
            if (cleanUserEmail) filters.push(`backer_email.ilike.${cleanUserEmail}`);
            const [{ data: liveOwnerSubs }, { data: liveOwnerProds }] = await Promise.all([
              supabase
                .from('submissions')
                .select('id, status, verified, auto_relaunch_paid, pending_plan, scheduled_launch_week, submitted_at')
                .or(filters.join(',')),
              userId
                ? supabase
                    .from('products')
                    .select('id, verified, auto_relaunch_paid, is_sponsored, is_sponsor_only, scheduled_launch_week, created_at')
                    .eq('submitted_by', userId)
                : Promise.resolve({ data: [] }),
            ]);
            for (const row of liveOwnerSubs || []) {
              if (row.status === 'rejected') continue;
              recordWeekIfFree(
                row.id,
                row.scheduled_launch_week,
                row.submitted_at,
                Boolean(row.verified),
                Boolean(row.auto_relaunch_paid),
                row.pending_plan
              );
            }
            for (const row of liveOwnerProds || []) {
              if (row.is_sponsor_only) continue;
              if (row.is_sponsored) isPaidUser = true;
              recordWeekIfFree(
                row.id,
                row.scheduled_launch_week,
                row.created_at,
                Boolean(row.verified),
                Boolean(row.auto_relaunch_paid)
              );
            }
          } catch { }
        }

        // Enforce 3-free-product cap across all weeks for unpaid accounts
        if (!isPaidUser && founderFreeItemKeys.size >= 3) {
          setBanner(
            `Free accounts are limited to 3 free product launches across different weeks (${founderFreeItemKeys.size}/3 used). Upgrade to Verified Launch (${verifiedPriceLabel}) to submit more products.`
          );
          playSound('error', soundEnabled);
          setIsSubmitting(false);
          return undefined;
        }

        const findFirstOpenWeek = (excludeFounderWeeks: boolean) => {
          for (let offset = 0; offset < 52; offset++) {
            const w = currentWeekNum + offset;
            if ((liveCounts[w] || 0) >= getWeeklyLaunchCap(w)) continue;
            if (excludeFounderWeeks && founderFreeWeeks.has(w)) continue;
            return w;
          }
          return currentWeekNum;
        };

        const targetWeek = form.scheduledLaunchWeek;
        const targetCount = targetWeek != null ? (liveCounts[targetWeek] || 0) : Infinity;
        const targetCap = targetWeek != null ? getWeeklyLaunchCap(targetWeek) : 20;

        if (targetWeek != null && founderFreeWeeks.has(targetWeek)) {
          const nextFounderWeek = findFirstOpenWeek(true);
          const nextInfo = getWeekByNumber(nextFounderWeek);
          hasCustomWeekPickRef.current = false;
          setForm((prev) => ({
            ...prev,
            scheduledLaunchWeek: nextFounderWeek,
            scheduledLaunchDate: nextInfo.start,
          }));
          setBanner(
            `Free launches are limited to 1 product per founder per week (you already have a free launch in Week ${targetWeek}). We moved your free slot to Week ${nextFounderWeek}, or choose Verified Launch (${verifiedPriceLabel}) to launch multiple products in the same week.`
          );
          playSound('error', soundEnabled);
          setIsSubmitting(false);
          return undefined;
        }

        if (targetWeek == null || targetWeek < currentWeekNum || targetCount >= targetCap) {
          const nextOpenWeek = findFirstOpenWeek(true);
          const nextInfo = getWeekByNumber(nextOpenWeek);
          hasCustomWeekPickRef.current = false;
          setForm((prev) => ({
            ...prev,
            scheduledLaunchWeek: nextOpenWeek,
            scheduledLaunchDate: nextInfo.start,
          }));
          setBanner(
            targetWeek != null && targetWeek >= currentWeekNum
              ? `Week ${targetWeek} is full (${targetCount}/${targetCap} launches). Free launches are capped at ${targetCap} per week—we selected Week ${nextOpenWeek} for you, or choose Verified Launch to launch any week.`
              : `Please select an open launch week (Week ${nextOpenWeek} is available), or choose Verified Launch to launch any week.`
          );
          playSound('error', soundEnabled);
          setIsSubmitting(false);
          return undefined;
        }
      }

      // Ensure any legacy base64 drafts are uploaded to Cloudflare R2 before persisting.
      const cleanPrefix = (form.name || 'product').toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 24) || 'product';
      const resolvedLogoUrl = await ensureUploadedToR2(form.logoDataUrl, `${cleanPrefix}-logo`);
      if (resolvedLogoUrl === null) {
        setBanner('Could not upload your logo to Cloudflare R2. Please re-upload it and try again.');
        playSound('error', soundEnabled);
        setIsSubmitting(false);
        return undefined;
      }

      const resolvedCreatorAvatar = await ensureUploadedToR2(
        form.creatorAvatar,
        `founder-avatar-${userId || 'user'}`
      );
      if (resolvedCreatorAvatar === null) {
        setBanner('Could not upload your founder photo to Cloudflare R2. Please re-upload it and try again.');
        playSound('error', soundEnabled);
        setIsSubmitting(false);
        return undefined;
      }

      const resolvedScreenshots: string[] = [];
      for (const shot of form.screenshots.slice(0, 4)) {
        const uploadedShot = await ensureUploadedToR2(shot, cleanPrefix);
        if (uploadedShot === null) {
          setBanner('Could not upload one of your screenshots to Cloudflare R2. Please re-upload it and try again.');
          playSound('error', soundEnabled);
          setIsSubmitting(false);
          return undefined;
        }
        if (uploadedShot) resolvedScreenshots.push(uploadedShot);
      }

      const newId = await onSubmit({
        name: form.name.trim(),
        tagline: form.tagline.trim(),
        url: check.value,
        category: finalCategory,
        description: prepareRichText(form.description) || undefined,
        logoUrl: resolvedLogoUrl,
        screenshots: resolvedScreenshots.length > 0 ? resolvedScreenshots : undefined,
        demoVideoUrl: form.demoVideoUrl ? autoFormatUrl(form.demoVideoUrl) : undefined,
        twitterHandle: normalizeTwitterHandle(form.twitter) || undefined,
        socials: socials.length > 0 ? socials : undefined,
        creatorName: form.creatorName.trim() || defaultCreatorName || undefined,
        creatorXHandle: normalizeTwitterHandle(form.creatorXHandle) || undefined,
        creatorAvatar: resolvedCreatorAvatar || defaultCreatorAvatar || undefined,
        creatorRole: form.creatorRole.trim() || undefined,
        targetAudience: form.targetAudience.trim() || undefined,
        pricingModel: form.pricingModel || undefined,
        problemItSolves: prepareRichText(form.problemItSolves) || undefined,
        solution: prepareRichText(form.solution) || undefined,
        uniqueSellingPoint: prepareRichText(form.uniqueSellingPoint) || undefined,
        offerDiscount: form.offerDiscount.trim() || undefined,
        offerCode: form.offerCode.trim() || undefined,
        offerUrl: form.offerUrl.trim() ? autoFormatUrl(form.offerUrl) : undefined,
        offerDetails: form.offerDetails.trim() || undefined,
        autoRelaunch: isRelaunch || undefined,
        autoRelaunchPaid: (isRelaunch && isPaid) || undefined,
        scheduledLaunchWeek: form.scheduledLaunchWeek,
        scheduledLaunchDate: form.scheduledLaunchDate,
        pendingPlan: submissionPlan === 'paid_19' ? 'verified' : isRelaunch ? 'relaunch' : 'free',
      });

      if (!newId) {
        setBanner('Something went wrong while submitting. Please try again.');
        setIsSubmitting(false);
        return undefined;
      }

      // If skipping success UI (e.g. redirecting to paid checkout first), exit cleanly
      if (skipSuccessUi) {
        return newId;
      }

      playSound('success', soundEnabled);
      try {
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.55 }, colors: ['#ffffff', '#66cc88', '#9aa5b1'] });
      } catch { }
      clearDraft((form as any).id, userId);
      setLaunched({ id: newId, name: form.name.trim(), url: check.value });
      return newId;
    } catch {
      setBanner('Something went wrong while submitting. Please try again.');
      setIsSubmitting(false);
      return undefined;
    }
  };

  const handleSaveDraft = () => {
    if (!isSignedIn) {
      playSound('click', soundEnabled);
      onSignInRequest();
      return;
    }
    saveDraft(form, step, userId);
    setDraftSaved(true);
    playSound('click', soundEnabled);
    setTimeout(() => setDraftSaved(false), 2600);
  };

  const handleStartOver = () => {
    clearDraft(form.id, userId);
    setForm({
      ...EMPTY_FORM,
      id: userId ? `draft_${userId}_launch` : 'draft_active',
      creatorName: isSignedIn ? (defaultCreatorName || '') : '',
      creatorAvatar: isSignedIn ? (defaultCreatorAvatar || '') : '',
    });
    setErrors({});
    setBanner(null);
    setLaunched(null);
    setStep(0);
    requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  useEffect(() => {
    if (launched) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  }, [launched]);

  const handleUpgradeToVerified = async () => {
    if (!launched) return;
    setIsUpgrading(true);
    playSound('click', soundEnabled);
    try {
      localStorage.setItem(
        'topsaas_pending_paid_submission',
        JSON.stringify({
          id: launched.id,
          name: launched.name,
          url: form.url.trim(),
          email: userEmail || undefined,
          plan: 'onetime',
        })
      );

      await redirectToCheckout({
        planType: 'onetime',
        productName: launched.name,
        targetProductId: launched.id,
        customerEmail: userEmail || undefined,
        placement: 'verified',
      });
    } catch (err: any) {
      console.error('Fast-Track upgrade checkout error:', err);
      setBanner(err?.message || 'Failed to start checkout. Please try again.');
      setIsUpgrading(false);
    }
  };

  // ── Success (Under Review & Verified Launch Upsell) ──
  if (launched) {
    return (
      <div className="min-h-screen bg-neutral-50/50 text-neutral-900 font-sans py-6 sm:py-10 px-3.5 sm:px-6 flex items-center justify-center">
        <div className="w-full max-w-3xl">
          {/* ── 1. Compact Reassurance Header ── */}
          <div className="text-center space-y-1 mb-5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200/90 px-3 py-0.5 text-[11px] font-bold text-emerald-700 shadow-2xs">
              <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Submission Received · Free Queue</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-neutral-950">
              {launched.name} is submitted!
            </h1>
            <p className="max-w-md mx-auto text-xs text-neutral-500 leading-relaxed">
              Your free launch is queued for community review. Upgrade below to skip the backlog and get verified day-one traction.
            </p>
          </div>

          {/* ── 2. The Premium Verified Launch Upsell Card ── */}
          <div className="relative rounded-3xl border border-blue-600 pricing-gradient-card bg-gradient-to-b from-blue-50/60 via-slate-50/40 to-surface p-5 sm:p-6 shadow-xl shadow-blue-500/10 ring-2 ring-blue-600">
            {/* Overlapping Top Badge */}
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-600 bg-blue-gradient px-3.5 py-0.5 text-[10px] font-bold text-white shadow-sm shadow-blue-600/25">
                <Sparkles className="h-3 w-3 fill-white/20" />
                <span>{promoActive ? '2027 Offer · $5.99 Fast-Track Offer' : 'Verified Launch · Fast-Track Offer'}</span>
              </span>
            </div>

            {/* Header: Title & Pricing */}
            <div className="flex items-start justify-between gap-3 pt-1 pb-3.5 border-b border-blue-100/80">
              <div className="flex items-start gap-2.5 min-w-0">
                {form.name.trim() && (
                  <ProductLogo
                    src={form.logoDataUrl || (form.url.trim() ? getWebsiteFavicon(autoFormatUrl(form.url)) : '')}
                    alt={form.name.trim()}
                    width={36}
                    height={36}
                    containerClassName="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-blue-200/80 bg-surface shadow-2xs mt-0.5"
                  />
                )}
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-lg sm:text-xl font-black text-neutral-950 tracking-tight truncate">
                      {form.name.trim() ? `Launch ${form.name.trim()} verified` : 'Verified Launch'}
                    </h2>
                    <VerifiedBadge className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
                  </div>
                  <p className="text-[11px] sm:text-xs text-neutral-600">
                    Skip the free backlog, unlock permanent SEO &amp; launch live in &lt; 24h.
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="flex items-baseline gap-1.5 justify-end">
                  {promoActive && (
                    <span className="text-sm sm:text-base font-bold text-neutral-400 line-through font-sans">$15</span>
                  )}
                  <span className="text-2xl sm:text-3xl font-black text-neutral-950 tracking-tight font-sans">{verifiedPriceLabel}</span>
                  <span className="text-[11px] font-bold text-neutral-500 font-sans">one-time</span>
                </div>
                <p className="text-[10px] font-bold text-emerald-700">{promoActive ? '2027 Offer · Lifetime listing' : 'Lifetime listing'}</p>
              </div>
            </div>

            {/* Compact 2-Column Perks List (Directly on Gradient, All Theme Color SVGs) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 py-3.5 border-b border-blue-100/80">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 border border-blue-200/90 text-blue-gradient">
                  <Clock className="h-3 w-3 stroke-[2.5]" />
                </div>
                <span className="text-xs text-neutral-800 leading-tight">
                  <strong className="text-neutral-950 font-bold">Live in &lt; 24 hours</strong> (skip 14d queue)
                </span>
              </div>

              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 border border-blue-200/90 text-blue-gradient">
                  <Globe className="h-3 w-3 stroke-[2.5]" />
                </div>
                <span className="text-xs text-neutral-800 leading-tight">
                  <strong className="text-neutral-950 font-bold">DoFollow Backlink</strong> (permanent SEO)
                </span>
              </div>

              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 border border-blue-200/90 text-blue-gradient">
                  <ShieldCheck className="h-3 w-3 stroke-[2.5]" />
                </div>
                <span className="text-xs text-neutral-800 leading-tight">
                  <strong className="text-neutral-950 font-bold">Verified Mint Badge</strong> on card &amp; profile
                </span>
              </div>

              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 border border-blue-200/90 text-blue-gradient">
                  <Award className="h-3 w-3 stroke-[2.5]" />
                </div>
                <span className="text-xs text-neutral-800 leading-tight">
                  <strong className="text-neutral-950 font-bold">Category Top 3</strong> spotlight (7 days)
                </span>
              </div>

              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 border border-blue-200/90 text-blue-gradient">
                  <Sparkles className="h-3 w-3 stroke-[2.5]" />
                </div>
                <span className="text-xs text-neutral-800 leading-tight">
                  <strong className="text-neutral-950 font-bold">1,500+ Word Blog Story</strong> (featured on /blog)
                </span>
              </div>

              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 border border-blue-200/90 text-blue-gradient">
                  <Sparkles className="h-3 w-3 stroke-[2.5]" />
                </div>
                <span className="text-xs text-neutral-800 leading-tight">
                  <strong className="text-neutral-950 font-bold">AI Search Indexed</strong> (/llms.txt &amp; Schema)
                </span>
              </div>

              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 border border-blue-200/90 text-blue-gradient">
                  <Check className="h-3 w-3 stroke-[3]" />
                </div>
                <span className="text-xs text-neutral-800 leading-tight">
                  <strong className="text-neutral-950 font-bold">Skip Upvote Requirement</strong> (instant)
                </span>
              </div>

              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 border border-blue-200/90 text-blue-gradient">
                  <Check className="h-3 w-3 stroke-[3]" />
                </div>
                <span className="text-xs text-neutral-800 leading-tight">
                  <strong className="text-neutral-950 font-bold">Lifetime Listing</strong> (zero recurring)
                </span>
              </div>
            </div>

            {/* 1-Click Upgrade CTA */}
            <div className="pt-3.5 space-y-2">
              <button
                type="button"
                onClick={handleUpgradeToVerified}
                disabled={isUpgrading}
                className="btn-primary w-full py-3 px-5 rounded-2xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-md shadow-blue-600/25 active:scale-[0.98] transition-all cursor-pointer group"
              >
                {isUpgrading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Connecting to checkout…</span>
                  </>
                ) : (
                  <>
                    <span>Upgrade {launched.name} to Verified — {verifiedPriceLabel}</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-2 text-[10px] sm:text-[11px] text-neutral-500 font-medium">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3 text-blue-gradient shrink-0" />
                  1-Click instant checkout
                </span>
                <span>·</span>
                <span>Details prefilled</span>
                <span>·</span>
                <span>Zero recurring fees</span>
              </div>
            </div>
          </div>

          {/* ── 2.5 Done-For-You Directory Submission Order Bump ── */}
          <div className="mt-4 rounded-2xl border border-neutral-200 bg-surface p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200/80 px-2.5 py-0.5 text-[10px] font-bold text-blue-gradient">
                <Globe className="h-3 w-3" />
                <span>Done-For-You Backlinks</span>
              </div>
              <h3 className="text-sm sm:text-base font-black text-neutral-950 tracking-tight">
                Want 50–150 high-DR backlinks for {launched.name} while you wait?
              </h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Skip filling forms by hand. Our team manually submits {launched.name} to 50, 100, or 150 curated dofollow directories with live screenshot proof in your private portal.
              </p>
            </div>
            <a
              href={`/directory-submission/checkout?plan=growth${launched.url ? `&url=${encodeURIComponent(launched.url)}` : ''}`}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                playSound('click', soundEnabled);
                navigateTo(
                  `/directory-submission/checkout?plan=growth${launched.url ? `&url=${encodeURIComponent(launched.url)}` : ''}`
                );
              }}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-ink-950 px-4 py-2.5 text-xs font-bold text-white hover:bg-ink-800 transition-colors cursor-pointer"
            >
              <span>Explore Directory Plans</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* ── 3. Secondary Navigation Links ── */}
          <div className="mt-4 flex items-center justify-center gap-3 text-xs">
            <button
              type="button"
              onClick={onBack}
              className="text-neutral-500 hover:text-neutral-900 font-bold py-1.5 px-3 transition-colors cursor-pointer"
            >
              Keep Free & Return to Directory →
            </button>
            <span className="text-neutral-300">·</span>
            <button
              type="button"
              onClick={handleStartOver}
              className="text-neutral-500 hover:text-neutral-900 font-bold py-1.5 px-3 transition-colors cursor-pointer"
            >
              Submit another website
            </button>
          </div>
        </div>
      </div>
    );
  }

  const showNameError = step === 0 && !!errors.name;
  const showTaglineError = step === 0 && !!errors.tagline;
  const showUrlError = step === 0 && !!errors.url && !duplicateListing;
  const showCategoryError = step === 0 && !!errors.category;

  const autoLogoPreview = !form.logoDataUrl && normalizeUrl(form.url).ok ? getWebsiteFavicon(form.url, 128) : '';

  const visibleCategories = SUBMISSION_CATEGORIES.filter((c) =>
    c.toLowerCase().includes(categorySearch.toLowerCase().trim())
  );

  return (
    <div className="bg-surface text-neutral-900 font-sans flex flex-col flex-1">
      <main className="mx-auto w-full max-w-5xl flex-1 px-2 sm:px-4 pb-12 pt-4 sm:pt-6">
        <div ref={panelRef}>
          {/* ── Intro ── */}
          <div className="mb-5 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-neutral-950">Submit your website</h1>
              <span className="inline-flex items-center gap-1 rounded-full border border-blue-200/90 bg-blue-50/80 px-2.5 py-0.5 text-[11px] font-bold text-blue-gradient">
                <Zap className="h-3 w-3 shrink-0" />
                Takes ~60 sec
              </span>
            </div>
            <p className="mt-1 text-[13px] sm:text-sm font-medium text-neutral-500">
              Paste your URL to auto-fill details in seconds, then jump straight to Launch — Media &amp; Founder steps are optional.
            </p>
          </div>

          {/* ── Signed-out notice ── */}
          {!isSignedIn && (
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3">
              <p className="text-xs font-medium leading-relaxed text-neutral-600">
                You&apos;re not signed in. Sign in with Google before submitting so the listing is
                linked to your profile — then you can manage it from there.
              </p>
            </div>
          )}

          {/* ── Banner ── */}
          {banner && (
            <div className="mb-5 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3">
              <p className="flex items-center gap-2 text-xs font-semibold text-red-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {banner}
              </p>
            </div>
          )}

          {/* ── Step tabs ── */}
          <div className="mb-5 grid grid-cols-4 gap-1 rounded-2xl border border-neutral-200 bg-surface p-1 shadow-2xs" role="tablist" aria-label="Submission steps">
            {STEPS.map((label, i) => {
              const active = step === i;
              const isCompleted = isStepComplete(i) && step > i;
              return (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleTabClick(i)}
                  className={`flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-1.5 sm:px-2 py-2.5 text-xs font-bold transition-all cursor-pointer ${active
                    ? 'bg-ink-950 text-white shadow-2xs'
                    : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950'
                    }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black shrink-0 ${active
                      ? 'bg-blue-gradient text-white'
                      : isCompleted
                        ? 'bg-mint-500/20 text-blue-gradient border border-mint-500/40'
                        : 'bg-neutral-100 text-neutral-600 border border-neutral-200'
                      }`}
                  >
                    {isCompleted ? <Check className="h-3 w-3" strokeWidth={3.5} /> : i + 1}
                  </span>
                  <span className="hidden xs:inline sm:inline truncate">
                    {label}
                    {(i === 1 || i === 2) && (
                      <span className={`hidden md:inline ml-1 text-[10px] font-semibold ${active ? 'text-white/70' : 'text-neutral-400'}`}>
                        (Opt)
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {/* ── Step panels ── */}
          {step === 0 && (
            <section className="rounded-2xl border border-neutral-200 bg-surface p-4 sm:p-6 shadow-xs space-y-4">
              <div>
                <label className={labelClass}>
                  Website URL <span className="text-red-400">*</span>
                </label>

                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={form.url}
                      onChange={(e) => {
                        set('url', e.target.value);
                        if (draftSaved) setDraftSaved(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAutofill();
                        }
                      }}
                      placeholder="https://yourproduct.com"
                      className={inputClass(!!showUrlError)}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAutofill()}
                    disabled={isAutofilling || !form.url.trim()}
                    className={`btn-primary rounded-xl px-4 py-2.5 text-xs font-bold shrink-0 cursor-pointer ${autofillSuccess ? '!bg-emerald-600 !border-emerald-700' : ''
                      }`}
                  >
                    {isAutofilling ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Analyzing site...</span>
                      </>
                    ) : autofillSuccess ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>Filled with AI!</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Fill with AI</span>
                      </>
                    )}
                  </button>
                </div>
                <FieldError message={showUrlError ? errors.url : undefined} />
                {duplicateListing && (
                  <div className="mt-2 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <div className="space-y-0.5">
                      <p className="text-[11px] font-bold text-amber-900">
                        Already listed
                      </p>
                      <p className="text-[11px] font-medium leading-relaxed text-amber-800">
                        {duplicateListingMessage(duplicateListing.name)}
                      </p>
                    </div>
                  </div>
                )}
              </div>


              <div className="border-t border-neutral-200 pt-4">
                <label className={labelClass}>
                  Product name <span className="text-red-400">*</span>
                  <span className="float-right font-mono-num text-[10px] font-semibold text-neutral-500">
                    {form.name.length}/60
                  </span>
                </label>
                <input
                  type="text"
                  value={form.name}
                  maxLength={60}
                  onChange={(e) => {
                    set('name', e.target.value);
                    if (draftSaved) setDraftSaved(false);
                  }}
                  placeholder="e.g. TopSAAS"
                  className={inputClass(!!showNameError)}
                />
                <FieldError message={showNameError ? errors.name : undefined} />
              </div>

              <div>
                <label className={labelClass}>
                  Tagline <span className="text-red-400">*</span>
                  <span className="float-right font-mono-num text-[10px] font-semibold text-neutral-500">
                    {form.tagline.length}/80
                  </span>
                </label>
                <input
                  type="text"
                  value={form.tagline}
                  maxLength={80}
                  onChange={(e) => {
                    set('tagline', e.target.value);
                    if (draftSaved) setDraftSaved(false);
                  }}
                  placeholder="A one-line description of what it does"
                  className={inputClass(!!showTaglineError)}
                />
                <FieldError message={showTaglineError ? errors.tagline : undefined} />
              </div>

              <div>
                <label className={labelClass}>Description</label>
                <RichTextEditor
                  value={form.description}
                  onChange={(html) => {
                    set('description', html);
                    if (draftSaved) setDraftSaved(false);
                  }}
                  placeholder="What does it do, and who is it for? Use the toolbar to add bold, lists, links and more."
                  maxLength={2000}
                  minHeightClass="min-h-[150px]"
                  ariaLabel="Description"
                />
              </div>

              {/* Target Audience */}
              <div>
                <label className={labelClass}>
                  Target audience
                  <span className="float-right font-mono-num text-[10px] font-semibold text-neutral-500">
                    {form.targetAudience.length}/120
                  </span>
                </label>
                <input
                  type="text"
                  value={form.targetAudience}
                  maxLength={120}
                  onChange={(e) => {
                    set('targetAudience', e.target.value);
                    if (draftSaved) setDraftSaved(false);
                  }}
                  placeholder="e.g. Indie hackers, developers, small teams, marketers"
                  className={inputClass(false)}
                />
                <p className="mt-1 text-[11px] font-medium text-neutral-500">
                  Who is this product built for? Helps people find you in search and category filters.
                </p>
              </div>

              {/* Multi-Category Selection */}
              <div className="border-t border-neutral-200 pt-4">
                <div className="flex items-center justify-between mb-1.5">
                  <label className={labelClass}>
                    Category <span className="text-red-400">*</span>
                  </label>
                  <span className="font-mono-num text-[11px] font-bold text-neutral-700 bg-neutral-50 px-2 py-0.5 rounded-md border border-neutral-200">
                    {form.categories.length > 0 ? '1 selected' : 'Pick 1'}
                  </span>
                </div>

                {/* Selected category pill tag */}
                {form.categories.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-3 p-2.5 rounded-xl border border-neutral-200 bg-surface">
                    {form.categories.slice(0, 1).map((cat) => (
                      <span
                        key={cat}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-mint-500/15 border border-mint-500/40 px-2.5 py-1 text-xs font-bold text-blue-gradient shadow-2xs"
                      >
                        <span>{cat}</span>
                        <button
                          type="button"
                          onClick={() => toggleCategory(cat)}
                          className="flex h-4 w-4 items-center justify-center rounded-full hover:bg-mint-500/30 text-blue-gradient hover:text-white transition-colors cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div ref={categoryRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click', soundEnabled);
                      setIsCategoryOpen((o) => !o);
                      setCategorySearch('');
                    }}
                    className={`w-full flex items-center justify-between rounded-xl border bg-surface px-3.5 py-2.5 text-sm font-semibold text-neutral-900 transition-all cursor-pointer text-left ${showCategoryError
                      ? 'border-red-500/70'
                      : isCategoryOpen
                        ? 'border-neutral-900 ring-2 ring-neutral-900/10'
                        : 'border-neutral-300 hover:border-neutral-400'
                      }`}
                  >
                    <span className="text-neutral-700 font-medium">
                      {form.categories.length > 0
                        ? `${form.categories[0]} — click to change`
                        : 'Choose 1 category...'}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-neutral-500 transition-transform duration-200 ${isCategoryOpen ? 'rotate-180' : ''
                        }`}
                    />
                  </button>

                  {isCategoryOpen && (
                    <div className="absolute left-0 right-0 top-full z-30 mt-1.5 rounded-xl border border-neutral-200 bg-surface p-2 shadow-2xl space-y-2">
                      <div className="relative">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-500" />
                        <input
                          type="text"
                          autoFocus
                          value={categorySearch}
                          onChange={(e) => setCategorySearch(e.target.value)}
                          placeholder="Search 25+ categories..."
                          className="w-full rounded-lg border border-neutral-200 bg-neutral-50 pl-8 pr-3 py-1.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none"
                        />
                      </div>
                      <div className="max-h-56 overflow-y-auto space-y-0.5 pr-0.5">
                        {visibleCategories.length === 0 ? (
                          <div className="p-3 text-center text-xs text-neutral-500">No matching categories</div>
                        ) : (
                          visibleCategories.map((cat) => {
                            const selected = form.categories.includes(cat);
                            return (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => toggleCategory(cat)}
                                className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${selected
                                  ? 'bg-mint-500/20 font-bold text-blue-gradient'
                                  : 'font-medium text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950'
                                  }`}
                              >
                                <span className="truncate">{cat}</span>
                                {selected && <Check className="h-3.5 w-3.5 shrink-0 text-blue-gradient stroke-[3]" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <FieldError message={showCategoryError ? errors.category : undefined} />
              </div>

              {/* Pricing */}
              <div className="border-t border-neutral-200 pt-4">
                <label className={labelClass}>Pricing model</label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {PRICING_OPTIONS.map((opt) => {
                    const selected = form.pricingModel === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          playSound('click', soundEnabled);
                          set('pricingModel', selected ? '' : opt.value);
                        }}
                        className={`rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer ${selected
                          ? 'border-neutral-950 bg-ink-950 text-white'
                          : 'border-neutral-200 bg-surface hover:border-neutral-400 text-neutral-900'
                          }`}
                      >
                        <span className={`block text-xs font-bold ${selected ? 'text-white' : 'text-neutral-900'}`}>
                          {opt.value}
                        </span>
                        <span className={`block text-[10px] font-medium ${selected ? 'text-neutral-300' : 'text-neutral-500'}`}>
                          {opt.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ── Collapsible Advanced Details (Problem, Solution, Different) ── */}
              <div className="border-t border-neutral-200 pt-4">
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50/60 p-4 transition-all">
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click', soundEnabled);
                      setShowAdvancedDetails((prev) => !prev);
                    }}
                    className="flex w-full items-center justify-between text-left cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-surface border border-neutral-200 shadow-2xs text-neutral-900 shrink-0">
                        <SlidersHorizontal className="h-3.5 w-3.5 text-neutral-800" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-neutral-950">
                            Add Advanced Details
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-surface border border-neutral-200 text-neutral-600 shadow-2xs">
                            Optional
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-500 mt-0.5">
                          Problem, solution, what makes it different, and special offers
                        </p>
                      </div>
                    </div>
                    <div className="h-6 w-6 rounded-lg border border-neutral-200 flex items-center justify-center bg-surface shadow-2xs shrink-0">
                      <ChevronDown
                        className={`h-3.5 w-3.5 text-neutral-700 transition-transform duration-200 ${
                          showAdvancedDetails ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {showAdvancedDetails && (
                    <div className="mt-4 pt-4 border-t border-neutral-200 space-y-4 animate-in fade-in-50 duration-150">
                      <div>
                        <label className={labelClass}>Problem it solves</label>
                        <RichTextEditor
                          value={form.problemItSolves}
                          onChange={(html) => set('problemItSolves', html)}
                          placeholder="What pain point does it address?"
                          maxLength={600}
                          minHeightClass="min-h-[96px]"
                          ariaLabel="Problem it solves"
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Your solution</label>
                        <RichTextEditor
                          value={form.solution}
                          onChange={(html) => set('solution', html)}
                          placeholder="How does it solve that problem?"
                          maxLength={600}
                          minHeightClass="min-h-[96px]"
                          ariaLabel="Your solution"
                        />
                      </div>
                      <div>
                        <label className={labelClass}>What makes it different</label>
                        <RichTextEditor
                          value={form.uniqueSellingPoint}
                          onChange={(html) => set('uniqueSellingPoint', html)}
                          placeholder="What sets it apart from alternatives?"
                          maxLength={600}
                          minHeightClass="min-h-[96px]"
                          ariaLabel="What makes it different"
                        />
                      </div>

                      {/* Special Offer & Viewer Discount */}
                      <div className="border-t border-neutral-200 pt-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-mint-500/15 text-blue-gradient border border-mint-500/30">
                              <Tag className="h-3.5 w-3.5" />
                            </div>
                            <h3 className="text-xs font-bold text-neutral-950 flex items-center gap-1.5">
                              <span>Special Offer & Discount</span>
                              <span className="rounded bg-mint-500/15 border border-mint-500/30 px-1.5 py-0.5 text-[9px] font-black text-blue-gradient">
                                Boosts Clicks
                              </span>
                            </h3>
                          </div>
                          <span className="text-[10px] font-semibold text-neutral-500">
                            Optional
                          </span>
                        </div>

                        <div className="rounded-xl border border-neutral-200 bg-surface p-3.5 sm:p-4 space-y-3.5">
                          {/* Preset chips for quick fill */}
                          <div>
                            <div className="text-[10px] font-bold text-neutral-600 mb-1.5">
                              Quick Discount Presets:
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {['10% OFF', '20% OFF', '30% OFF', '50% OFF', 'Free Trial', 'Lifetime Deal'].map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => {
                                    playSound('click', soundEnabled);
                                    set('offerDiscount', preset);
                                    if (!form.offerCode) {
                                      const num = preset.match(/\d+/)?.[0] || 'DEAL';
                                      set('offerCode', `TOPSAAS${num}`);
                                    }
                                  }}
                                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all cursor-pointer ${form.offerDiscount === preset
                                    ? 'bg-blue-gradient text-white border border-mint-400 shadow-2xs'
                                    : 'bg-surface text-neutral-700 border border-neutral-200 hover:border-neutral-400 hover:bg-neutral-50 hover:text-neutral-950'
                                    }`}
                                >
                                  {preset}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className={labelClass}>
                                Discount / Offer Headline
                              </label>
                              <input
                                type="text"
                                value={form.offerDiscount}
                                maxLength={50}
                                onChange={(e) => set('offerDiscount', e.target.value)}
                                placeholder="e.g. 20% OFF or 50% Lifetime"
                                className={inputClass(false)}
                              />
                            </div>

                            <div>
                              <label className={labelClass}>
                                Promo / Coupon Code
                              </label>
                              <input
                                type="text"
                                value={form.offerCode}
                                maxLength={30}
                                onChange={(e) => set('offerCode', e.target.value.toUpperCase())}
                                placeholder="e.g. TOPSAAS20"
                                className={`${inputClass(false)} font-mono font-bold tracking-wider`}
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <div>
                              <label className={labelClass}>
                                Offer Redemption URL
                              </label>
                              <input
                                type="url"
                                value={form.offerUrl}
                                onChange={(e) => set('offerUrl', e.target.value)}
                                onBlur={(e) => {
                                  const formatted = autoFormatUrl(e.target.value);
                                  if (formatted !== e.target.value) set('offerUrl', formatted);
                                }}
                                placeholder="e.g. https://yoursite.com/deal or checkout link"
                                className={inputClass(false)}
                              />
                            </div>

                            <div>
                              <label className={labelClass}>
                                Offer Details / Terms
                              </label>
                              <input
                                type="text"
                                value={form.offerDetails}
                                maxLength={100}
                                onChange={(e) => set('offerDetails', e.target.value)}
                                placeholder="e.g. Valid on first year of annual plans"
                                className={inputClass(false)}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {step === 1 && (
            <section className="rounded-2xl border border-neutral-200 bg-surface p-4 sm:p-6 shadow-xs">
              <div className="flex flex-col sm:flex-row items-start gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-neutral-200 bg-surface">
                  {form.logoDataUrl ? (
                    <img src={form.logoDataUrl} alt="Logo preview" className="h-full w-full object-contain" />
                  ) : autoLogoPreview ? (
                    <img src={autoLogoPreview} alt="Site favicon preview" className="h-8 w-8 object-contain" />
                  ) : (
                    <span className="text-[10px] font-bold  text-neutral-600">Logo</span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => fileInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    onPaste={handlePaste}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingLogo(true);
                    }}
                    onDragLeave={() => setIsDraggingLogo(false)}
                    onDrop={handleDrop}
                    className={`flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-4 text-center transition-colors outline-none ${isDraggingLogo
                      ? 'border-neutral-900 bg-neutral-50'
                      : 'border-neutral-300 bg-surface hover:border-neutral-500 hover:bg-neutral-50/50'
                      }`}
                  >
                    {form.logoDataUrl ? (
                      <>
                        <p className="text-xs font-bold text-neutral-900">Logo uploaded</p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            set('logoDataUrl', '');
                          }}
                          className="rounded-lg border border-neutral-200 bg-neutral-100 px-2.5 py-1 text-[11px] font-bold text-neutral-700 hover:border-neutral-300 hover:text-neutral-950 hover:bg-neutral-50 transition-colors cursor-pointer"
                        >
                          Remove and upload another
                        </button>
                      </>
                    ) : (
                      <p className="text-xs font-bold text-neutral-900">Upload logo</p>
                    )}
                    <p className="text-[10px] font-medium text-neutral-500">
                      Click, drop, or paste a square image — large files are compressed automatically
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) applyLogoFile(file);
                      e.target.value = '';
                    }}
                  />
                  <p className="mt-2 text-[11px] font-medium text-neutral-500">
                    {form.logoDataUrl
                      ? 'Your logo is used on directory cards and your listing page.'
                      : autoLogoPreview
                        ? 'No logo needed — your website favicon will be used automatically.'
                        : 'The logo is used on directory cards. Leave it empty to use the favicon of your website.'}
                  </p>
                </div>
              </div>

              {/* Feature screenshots gallery (up to 4) */}
              <div className="mt-6 border-t border-neutral-200 pt-6">
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <div>
                    <label className="text-sm font-bold text-neutral-900">Feature screenshots</label>
                    <p className="text-[11px] text-neutral-500 mt-0.5">
                      Drag to reorder or use the arrow buttons. The first image (#1) is your primary listing cover.
                    </p>
                  </div>
                  <span className="font-mono-num text-[11px] font-bold text-neutral-700 bg-neutral-50 px-2 py-0.5 rounded-md border border-neutral-200 shrink-0">
                    {form.screenshots.length}/4
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-3">
                  {form.screenshots.map((src, i) => {
                    const isFirst = i === 0;
                    const isLast = i === form.screenshots.length - 1;
                    const isDragging = draggedScreenshotIndex === i;
                    const isDragOver = dragOverScreenshotIndex === i;

                    return (
                      <div
                        key={i}
                        draggable
                        onDragStart={(e) => {
                          setDraggedScreenshotIndex(i);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', String(i));
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                          if (dragOverScreenshotIndex !== i) {
                            setDragOverScreenshotIndex(i);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (draggedScreenshotIndex !== null && draggedScreenshotIndex !== i) {
                            moveScreenshot(draggedScreenshotIndex, i);
                          }
                          setDraggedScreenshotIndex(null);
                          setDragOverScreenshotIndex(null);
                        }}
                        onDragEnd={() => {
                          setDraggedScreenshotIndex(null);
                          setDragOverScreenshotIndex(null);
                        }}
                        className={`group relative aspect-video overflow-hidden rounded-xl border bg-[#1f1f1f] shadow-sm transition-all duration-150 cursor-grab active:cursor-grabbing ${isDragOver
                          ? 'border-mint-500 ring-2 ring-mint-500/50 scale-[1.03] z-10'
                          : isDragging
                            ? 'opacity-40 border-neutral-600'
                            : isFirst
                              ? 'border-mint-500/50 hover:border-mint-500/80'
                              : 'border-neutral-200 hover:border-neutral-500'
                          }`}
                      >
                        <img
                          src={src}
                          alt={`Screenshot ${i + 1} of ${form.name || 'your product'}`}
                          className="h-full w-full object-cover pointer-events-none select-none"
                        />

                        {/* Order / Cover Badge */}
                        <div className="absolute left-2 top-2 z-10">
                          {isFirst ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-blue-gradient px-2 py-0.5 text-[10px] font-black text-white shadow-md">
                              <Star className="h-3 w-3 fill-white" />
                              <span>#1 Cover</span>
                            </span>
                          ) : (
                            <span className="rounded-md bg-black/80 backdrop-blur-xs border border-neutral-200/60 px-1.5 py-0.5 text-[10px] font-mono font-bold text-neutral-200 shadow-md">
                              #{i + 1}
                            </span>
                          )}
                        </div>

                        {/* Delete Button (Top Right) */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeScreenshot(i);
                          }}
                          aria-label={`Remove screenshot ${i + 1}`}
                          className="absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-lg bg-black/80 text-neutral-300 hover:bg-red-600 hover:text-white border border-neutral-200/60 hover:border-red-500 transition-all cursor-pointer shadow-md"
                          title="Delete screenshot"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>

                        {/* Bottom Overlay Controls: Move Left, Make Cover, Move Right */}
                        <div className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between p-1.5 bg-gradient-to-t from-black/90 via-black/60 to-transparent">
                          {/* Move Left Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveScreenshot(i, i - 1);
                            }}
                            disabled={isFirst}
                            aria-label="Move left"
                            className="flex h-6 w-6 items-center justify-center rounded-md bg-ink-800/90 border border-neutral-200/60 text-white hover:bg-[linear-gradient(180deg,#3b82f6_0%,#2563eb_100%)] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                            title="Move earlier in gallery"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                          </button>

                          {/* Quick 'Set as Cover' button for non-cover images */}
                          {!isFirst && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                moveScreenshot(i, 0);
                              }}
                              className="rounded-md bg-ink-800/90 border border-neutral-200/60 px-2 py-0.5 text-[9px] font-bold text-neutral-300 hover:text-blue-gradient hover:border-mint-500/60 transition-all cursor-pointer"
                              title="Set this screenshot as main cover (#1)"
                            >
                              Set as Cover
                            </button>
                          )}

                          {/* Move Right Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveScreenshot(i, i + 1);
                            }}
                            disabled={isLast}
                            aria-label="Move right"
                            className="flex h-6 w-6 items-center justify-center rounded-md bg-ink-800/90 border border-neutral-200/60 text-white hover:bg-[linear-gradient(180deg,#3b82f6_0%,#2563eb_100%)] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                            title="Move later in gallery"
                          >
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {form.screenshots.length < 4 && (
                    <button
                      type="button"
                      onClick={() => screenshotsInputRef.current?.click()}
                      disabled={isAddingShots}
                      className="flex aspect-video cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-neutral-200 bg-surface text-neutral-500 transition-colors hover:border-neutral-400 hover:text-neutral-950 disabled:opacity-60"
                    >
                      {isAddingShots ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span className="text-[10px] font-semibold">Adding…</span>
                        </>
                      ) : (
                        <>
                          <span className="text-base font-black leading-none">+</span>
                          <span className="text-[10px] font-semibold">Add screenshot</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <input
                  ref={screenshotsInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) applyScreenshotFiles(files);
                    e.target.value = '';
                  }}
                />
              </div>

              {/* Demo Video URL Input */}
              <div className="mt-6 border-t border-neutral-200 pt-6">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label className="text-sm font-bold text-neutral-900 flex items-center gap-1.5">
                    <Video className="h-4 w-4 text-blue-gradient" />
                    <span>Demo Video URL</span>
                  </label>
                  <span className="text-[10px] font-semibold text-neutral-500">
                    Optional
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="url"
                    value={form.demoVideoUrl}
                    onChange={(e) => {
                      set('demoVideoUrl', e.target.value);
                      if (draftSaved) setDraftSaved(false);
                    }}
                    onBlur={(e) => {
                      const formatted = autoFormatUrl(e.target.value);
                      if (formatted !== e.target.value) set('demoVideoUrl', formatted);
                    }}
                    placeholder="https://www.youtube.com/watch?v=... or Loom / Vimeo link"
                    className={inputClass(false)}
                  />
                  {form.demoVideoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        set('demoVideoUrl', '');
                        if (draftSaved) setDraftSaved(false);
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-500 hover:text-neutral-950 transition-colors cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-[11px] font-medium text-neutral-500">
                  Add a YouTube, Loom, Vimeo, or video link demonstrating your product. It will be showcased on your listing page.
                </p>
              </div>

              {/* Social & Distribution Links */}
              <div className="mt-6 border-t border-neutral-200 pt-6 space-y-4">
                <div>
                  <h2 className="text-[11px] font-bold text-neutral-700">
                    Social & Distribution Links
                  </h2>
                  <p className="mt-1 text-xs text-neutral-500">
                    Add links to your community, repositories, and app store listings (optional).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* X / Twitter */}
                  <div>
                    <label className={labelClass}>X (Twitter)</label>
                    <input
                      type="text"
                      value={form.twitter}
                      maxLength={120}
                      onChange={(e) => set('twitter', e.target.value)}
                      placeholder="https://x.com/yourproduct or @yourproduct"
                      className={inputClass(false)}
                    />
                  </div>

                  {/* LinkedIn */}
                  <div>
                    <label className={labelClass}>LinkedIn</label>
                    <input
                      type="text"
                      value={form.linkedin}
                      maxLength={160}
                      onChange={(e) => set('linkedin', e.target.value)}
                      placeholder="https://linkedin.com/company/yourproduct"
                      className={inputClass(false)}
                    />
                  </div>

                  {/* YouTube */}
                  <div>
                    <label className={labelClass}>YouTube</label>
                    <input
                      type="text"
                      value={form.youtube}
                      maxLength={160}
                      onChange={(e) => set('youtube', e.target.value)}
                      placeholder="https://youtube.com/@yourchannel or video"
                      className={inputClass(false)}
                    />
                  </div>

                  {/* Product Hunt */}
                  <div>
                    <label className={labelClass}>Product Hunt</label>
                    <input
                      type="text"
                      value={form.productHunt}
                      maxLength={160}
                      onChange={(e) => set('productHunt', e.target.value)}
                      placeholder="https://producthunt.com/products/yourproduct"
                      className={inputClass(false)}
                    />
                  </div>

                  {/* GitHub */}
                  <div>
                    <label className={labelClass}>GitHub</label>
                    <input
                      type="text"
                      value={form.github}
                      maxLength={160}
                      onChange={(e) => set('github', e.target.value)}
                      placeholder="https://github.com/yourusername/yourrepo"
                      className={inputClass(false)}
                    />
                  </div>

                  {/* Discord */}
                  <div>
                    <label className={labelClass}>Discord</label>
                    <input
                      type="text"
                      value={form.discord}
                      maxLength={160}
                      onChange={(e) => set('discord', e.target.value)}
                      placeholder="https://discord.gg/yourserver"
                      className={inputClass(false)}
                    />
                  </div>

                  {/* Apple App Store */}
                  <div>
                    <label className={labelClass}>Apple App Store</label>
                    <input
                      type="text"
                      value={form.appStore}
                      maxLength={200}
                      onChange={(e) => set('appStore', e.target.value)}
                      placeholder="https://apps.apple.com/app/id..."
                      className={inputClass(false)}
                    />
                  </div>

                  {/* Google Play Store */}
                  <div>
                    <label className={labelClass}>Google Play Store</label>
                    <input
                      type="text"
                      value={form.playStore}
                      maxLength={200}
                      onChange={(e) => set('playStore', e.target.value)}
                      placeholder="https://play.google.com/store/apps/details?id=..."
                      className={inputClass(false)}
                    />
                  </div>

                  {/* Chrome Extension */}
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Chrome Web Store Extension</label>
                    <input
                      type="text"
                      value={form.chromeWebStore}
                      maxLength={200}
                      onChange={(e) => set('chromeWebStore', e.target.value)}
                      placeholder="https://chromewebstore.google.com/detail/..."
                      className={inputClass(false)}
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="rounded-2xl border border-neutral-200 bg-surface p-4 sm:p-6 shadow-xs space-y-6">
              {/* Founder Profile Picture */}
              <div>
                <label className={labelClass}>Founder profile picture</label>
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 p-4 rounded-xl border border-neutral-200 bg-surface">
                  {/* Photo Preview */}
                  <div className="relative h-20 w-20 shrink-0 rounded-full overflow-hidden border-2 border-neutral-200 bg-surface flex items-center justify-center shadow-md">
                    {form.creatorAvatar ? (
                      <img src={form.creatorAvatar} alt="Founder preview" className="h-full w-full object-cover" />
                    ) : defaultCreatorAvatar ? (
                      <img src={defaultCreatorAvatar} alt="Account avatar" className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-xl font-black text-blue-gradient">
                        {(form.creatorName || defaultCreatorName || 'F').slice(0, 1).toUpperCase()}
                      </span>
                    )}
                  </div>

                  {/* Actions & info */}
                  <div className="flex-1 space-y-2 text-center sm:text-left">
                    <p className="text-xs font-bold text-neutral-950">
                      {form.creatorAvatar
                        ? 'Custom photo selected'
                        : defaultCreatorAvatar
                          ? 'Showing photo from your signed-in account'
                          : 'No photo selected (initial badge will be used)'}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      Square JPG or PNG, auto-compressed for quick loading.
                    </p>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => founderPhotoInputRef.current?.click()}
                        className="rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-1.5 text-xs font-bold text-neutral-700 hover:border-neutral-300 hover:text-neutral-950 hover:bg-neutral-50 transition-colors cursor-pointer"
                      >
                        {form.creatorAvatar ? 'Change photo' : 'Upload custom photo'}
                      </button>
                      {form.creatorAvatar && defaultCreatorAvatar && form.creatorAvatar !== defaultCreatorAvatar && (
                        <button
                          type="button"
                          onClick={() => set('creatorAvatar', defaultCreatorAvatar)}
                          className="rounded-lg border border-neutral-200 bg-transparent px-2.5 py-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-950 transition-colors cursor-pointer"
                        >
                          Use Google photo
                        </button>
                      )}
                      {form.creatorAvatar && (
                        <button
                          type="button"
                          onClick={() => set('creatorAvatar', '')}
                          className="rounded-lg border border-neutral-200 bg-transparent px-2.5 py-1.5 text-xs font-semibold text-red-400 hover:text-red-300 transition-colors cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <input
                      ref={founderPhotoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) applyFounderPhoto(file);
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Founder Name */}
              <div className="border-t border-neutral-200 pt-5">
                <label className={labelClass}>Founder / Maker name</label>
                <input
                  type="text"
                  value={form.creatorName}
                  maxLength={60}
                  onChange={(e) => set('creatorName', e.target.value)}
                  placeholder="e.g. Alex Rivera"
                  className={inputClass(false)}
                />
                <p className="mt-1.5 text-[11px] font-medium text-neutral-500">
                  Your display name shown next to your listing.
                </p>
              </div>

              {/* Personal X Handle */}
              <div className="border-t border-neutral-200 pt-5">
                <label className={labelClass}>Personal X (Twitter) profile</label>
                <input
                  type="text"
                  value={form.creatorXHandle}
                  maxLength={80}
                  onChange={(e) => set('creatorXHandle', e.target.value)}
                  onBlur={(e) => {
                    const formatted = autoFormatHandle(e.target.value);
                    if (formatted !== e.target.value) set('creatorXHandle', formatted);
                  }}
                  placeholder="@alexrivera or https://x.com/alexrivera"
                  className={inputClass(false)}
                />
                <p className="mt-1.5 text-[11px] font-medium text-neutral-500">
                  Allows visitors to follow your maker journey directly on X.
                </p>
              </div>

              {/* Role / Title */}
              <div className="border-t border-neutral-200 pt-5">
                <label className={labelClass}>Role or title</label>
                <input
                  type="text"
                  value={form.creatorRole}
                  maxLength={50}
                  onChange={(e) => set('creatorRole', e.target.value)}
                  placeholder="e.g. Founder & Solo Maker"
                  className={inputClass(false)}
                />
                {/* Quick Role Pills */}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {['Solo Founder', 'Founder & CEO', 'Creator & Maker', 'Lead Engineer', 'Indie Builder'].map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => set('creatorRole', role)}
                      className={`rounded-lg px-2 py-1 text-[10px] font-bold transition-colors cursor-pointer ${form.creatorRole === role
                        ? 'bg-mint-500/15 text-blue-gradient border border-mint-500/40'
                        : 'bg-surface text-neutral-700 border border-neutral-200 hover:text-neutral-950 hover:border-neutral-400 hover:bg-neutral-50'
                        }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* ── Step 3: Launch Options & Pricing Plan ── */}
          {step === 3 && (
            <section className="space-y-6 animate-in fade-in-50 duration-200">
              {/* 1. Choose Your Launch Plan */}
              <div className="space-y-3">
                <div>
                  <h3 className="text-xs font-bold text-neutral-700">1. Choose Your Launch Plan</h3>
                  <p className="text-xs text-neutral-500 mt-0.5">Select how you want to launch your product on TopSAAS.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 items-stretch pt-3">
                  {/* Option 1: Starter (Free Forever) */}
                  <div
                    onClick={selectFreePlan}
                    className={`relative rounded-3xl border transition-all cursor-pointer flex flex-col justify-between p-5 sm:p-6 ${submissionPlan === 'free'
                      ? 'border-neutral-900 bg-surface shadow-xl shadow-neutral-900/5 ring-2 ring-neutral-950'
                      : 'border-neutral-200/90 bg-surface hover:border-neutral-300 hover:shadow-md'
                      }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-lg sm:text-2xl font-black text-neutral-950 tracking-tight whitespace-nowrap">Starter</h4>
                        <span className={`shrink-0 whitespace-nowrap text-[10px] font-bold px-2.5 py-0.5 rounded-full ${submissionPlan === 'free'
                          ? 'border border-emerald-300 bg-emerald-50 text-emerald-700'
                          : 'border border-neutral-200 bg-neutral-100 text-neutral-600'
                          }`}>
                          {submissionPlan === 'free' ? 'Selected' : 'Free Forever'}
                        </span>
                      </div>

                      <p className="text-xs text-neutral-500 leading-relaxed mt-1 mb-2">
                        Your launch partner. Unlock directory visibility with a free submission.
                      </p>

                      <div className="flex items-baseline gap-2 my-1.5">
                        <span className="text-3xl sm:text-4xl font-extrabold text-neutral-950 tracking-tight font-sans">Free Plan</span>
                      </div>

                      <div className="pt-2 mb-4 space-y-2.5">
                        <p className="text-[11px] font-bold text-neutral-500">
                          Get started with:
                        </p>
                        <ul className="space-y-2.5 text-xs sm:text-[13px] text-neutral-700 font-medium">
                          <li className="flex items-start gap-2.5 leading-snug">
                            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-gradient border border-blue-500/40 text-white mt-0.5">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </div>
                            <span><strong>Support {requiredUpvotes > 0 ? requiredUpvotes : 5} launches</strong> to unlock</span>
                          </li>
                          <li className="flex items-start gap-2.5 leading-snug">
                            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-gradient border border-blue-500/40 text-white mt-0.5">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </div>
                            <span>Public SaaS directory listing</span>
                          </li>
                          <li className="flex items-start gap-2.5 leading-snug">
                            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-gradient border border-blue-500/40 text-white mt-0.5">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </div>
                            <span>Community upvote ranking & discovery</span>
                          </li>
                          <li className="flex items-start gap-2.5 leading-snug">
                            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-gradient border border-blue-500/40 text-white mt-0.5">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </div>
                            <span>Dedicated product profile page</span>
                          </li>

                          {/* Expandable Starter Details */}
                          {showAllStarterFeatures && (
                            <>
                              <li className="flex items-start gap-2.5 leading-snug animate-in fade-in-50 duration-150">
                                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-gradient border border-blue-500/40 text-white mt-0.5">
                                  <Check className="h-3 w-3 stroke-[3]" />
                                </div>
                                <span>Standard community review queue</span>
                              </li>
                              <li className="flex items-start gap-2.5 text-neutral-400 leading-snug animate-in fade-in-50 duration-150">
                                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-neutral-100 border border-neutral-200 text-neutral-400 mt-0.5">
                                  <X className="h-3 w-3 stroke-[2.5]" />
                                </div>
                                <span>nofollow link only</span>
                              </li>
                              <li className="flex items-start gap-2.5 text-neutral-400 leading-snug animate-in fade-in-50 duration-150">
                                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-neutral-100 border border-neutral-200 text-neutral-400 mt-0.5">
                                  <X className="h-3 w-3 stroke-[2.5]" />
                                </div>
                                <span>No verified badge</span>
                              </li>
                            </>
                          )}
                        </ul>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            playSound('click', soundEnabled);
                            setShowAllStarterFeatures((prev) => !prev);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-500 hover:text-neutral-900 transition-colors cursor-pointer py-1"
                        >
                          <span>{showAllStarterFeatures ? 'Show fewer details' : '+ 3 more details'}</span>
                          <ChevronDown className={`h-3 w-3 transition-transform duration-200 ${showAllStarterFeatures ? 'rotate-180' : ''}`} />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        selectFreePlan();
                      }}
                      className={`w-full rounded-2xl py-3 px-4 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${submissionPlan === 'free'
                        ? 'border border-neutral-900 bg-ink-950 text-white shadow-xs'
                        : 'border border-neutral-200 bg-surface hover:bg-neutral-50 text-neutral-800 shadow-2xs'
                        }`}
                    >
                      <span>{submissionPlan === 'free' ? 'Selected ✓' : 'Select Starter →'}</span>
                    </button>
                  </div>

                  {/* Option 2: Verified Launch ($9 / Product · One-time) with Overlapping Tag */}
                  <div
                    onClick={selectPaidPlan}
                    className={`relative rounded-3xl border transition-all cursor-pointer flex flex-col justify-between p-5 sm:p-6 pricing-gradient-card bg-gradient-to-b from-blue-50/60 via-slate-50/40 to-surface ${submissionPlan === 'paid_19'
                      ? 'border-blue-600 shadow-xl shadow-blue-500/10 ring-2 ring-blue-600'
                      : 'border-slate-200/90 hover:border-blue-300 hover:shadow-md'
                      }`}
                  >
                    {/* Overlapping Most Popular Tag */}
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-600 bg-blue-gradient px-3.5 py-0.5 text-[10px] font-bold text-white shadow-sm shadow-blue-600/25">
                        <Sparkles className="h-3 w-3 fill-white/20" />
                        <span>Most Popular</span>
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-2 min-w-0">
                          {form.name.trim() && (
                            <ProductLogo
                              src={form.logoDataUrl || (form.url.trim() ? getWebsiteFavicon(autoFormatUrl(form.url)) : '')}
                              alt={form.name.trim()}
                              width={28}
                              height={28}
                              containerClassName="relative h-7 w-7 shrink-0 overflow-hidden rounded-lg border border-blue-200/80 bg-surface shadow-2xs"
                            />
                          )}
                          <h4 className="text-lg sm:text-2xl font-black text-neutral-950 tracking-tight truncate">
                            {form.name.trim() ? `Launch ${form.name.trim()} verified` : 'Verified Launch'}
                          </h4>
                          <VerifiedBadge className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
                        </div>
                        {submissionPlan === 'paid_19' && (
                          <span className="shrink-0 whitespace-nowrap text-[10px] font-bold px-2.5 py-0.5 rounded-full border border-blue-200 bg-blue-50 text-blue-gradient">
                            Selected
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-neutral-600 leading-relaxed mt-1 mb-2">
                        Fast-track 24h approval, 1,500+ word /blog feature article, top-3 category spot (7 days), dofollow backlink, and verified badge.
                      </p>

                      <div className="my-1.5">
                        <div className="flex items-baseline gap-2 whitespace-nowrap">
                          {promoActive && (
                            <span className="text-lg sm:text-xl font-bold text-neutral-400 line-through font-sans">$15</span>
                          )}
                          <span className="text-3xl sm:text-4xl font-extrabold text-neutral-950 tracking-tight font-sans">{verifiedPriceLabel}</span>
                          <span className="text-[11px] sm:text-xs font-semibold text-neutral-500 font-sans">/Product (One-time)</span>
                        </div>
                        {promoActive && (
                          <div className="mt-1.5">
                            <span className="inline-flex items-center whitespace-nowrap text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200">
                              2027 Offer
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="pt-2 mb-4 space-y-2.5">
                        <p className="text-[11px] font-bold text-neutral-700">
                          Everything in Starter, plus:
                        </p>
                        <ul className="space-y-2.5 text-xs sm:text-[13px] text-neutral-800 font-medium">
                          <li className="flex items-start gap-2.5 leading-snug">
                            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-gradient border border-blue-500/40 text-white mt-0.5">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </div>
                            <span><strong>Live within 24 hours</strong> (skip 14-day queue)</span>
                          </li>
                          <li className="flex items-start gap-2.5 leading-snug">
                            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-gradient border border-blue-500/40 text-white mt-0.5">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </div>
                            <span><strong>Permanent High-Authority DoFollow backlink</strong></span>
                          </li>
                          <li className="flex items-start gap-2.5 leading-snug">
                            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-gradient border border-blue-500/40 text-white mt-0.5">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </div>
                            <span><strong>Official Verified Mint Badge</strong> on card & profile</span>
                          </li>
                          <li className="flex items-start gap-2.5 leading-snug">
                            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-gradient border border-blue-500/40 text-white mt-0.5">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </div>
                            <span><strong>Pinned Top 3</strong> in your primary category (7 Days)</span>
                          </li>
                          <li className="flex items-start gap-2.5 leading-snug">
                            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-gradient border border-blue-500/40 text-white mt-0.5">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </div>
                            <span><strong>1,500+ word SEO feature article</strong> published on /blog</span>
                          </li>
                          <li className="flex items-start gap-2.5 leading-snug">
                            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-gradient border border-blue-500/40 text-white mt-0.5">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </div>
                            <span><strong>No badge or upvote gate</strong> required</span>
                          </li>
                          <li className="flex items-start gap-2.5 leading-snug">
                            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-gradient border border-blue-500/40 text-white mt-0.5">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </div>
                            <span>Indexed in <strong>/llms.txt &amp; Schema.org</strong> for AI search (ChatGPT, Perplexity &amp; Claude)</span>
                          </li>
                          <li className="flex items-start gap-2.5 leading-snug">
                            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-gradient border border-blue-500/40 text-white mt-0.5">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </div>
                            <span>Lifetime listing — <strong>zero recurring subscription fees</strong></span>
                          </li>
                        </ul>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        selectPaidPlan();
                      }}
                      className="btn-primary w-full rounded-2xl py-3 px-4 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>{submissionPlan === 'paid_19' ? 'Selected ✓' : `Get Verified Launch — ${verifiedPriceLabel} →`}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Target Launch Round / Date Picker */}
              <div className="rounded-2xl border border-neutral-200 bg-surface p-4 sm:p-5 shadow-2xs">
                <LaunchWeekSelector
                  selectedWeekNumber={form.scheduledLaunchWeek}
                  allowAnyWeek={isAdminUser || submissionPlan === 'paid_19' || autoRelaunch}
                  onSelectWeek={(weekNum, weekStartDate, isUserInteraction) => {
                    if (isUserInteraction) {
                      hasCustomWeekPickRef.current = true;
                    }
                    setForm((prev) => ({
                      ...prev,
                      scheduledLaunchWeek: weekNum,
                      scheduledLaunchDate: weekStartDate,
                    }));
                  }}
                  products={products}
                  submissions={submissions}
                  soundEnabled={soundEnabled}
                />
              </div>

              {/* Optional DR Fast-Track: Embed & Verify TopSAAS Badge (for Free plan) */}
              {submissionPlan === 'free' && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-blue-gradient shrink-0" />
                        <span className="text-xs sm:text-sm font-bold text-neutral-950">
                          Optional: Embed TopSAAS badge to skip the upvote gate
                        </span>
                      </div>
                      <p className="text-[11px] sm:text-xs text-neutral-600">
                        Paste this badge anywhere on your homepage, then click Verify to unlock instant free submission without supporting 5 launches.
                      </p>
                    </div>
                    {badgeVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        Badge Verified
                      </span>
                    )}
                  </div>

                  <div className="rounded-xl border border-neutral-200 bg-surface p-2.5 flex items-center justify-between gap-2">
                    <code className="text-[11px] font-mono text-neutral-700 truncate select-all">
                      {BADGE_EMBED_SNIPPET}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyBadgeSnippet}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-[11px] font-bold text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
                    >
                      {badgeSnippetCopied ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy HTML</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleVerifyLiveBadge}
                      disabled={isCheckingBadge || !form.url.trim()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-surface px-3.5 py-2 text-xs font-bold text-neutral-900 hover:border-blue-400 hover:text-blue-gradient transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {isCheckingBadge ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Checking site...</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>{badgeVerified ? 'Re-verify badge' : 'Verify badge on my site'}</span>
                        </>
                      )}
                    </button>
                    {badgeCheckMessage && (
                      <p className={`text-[11px] font-semibold ${badgeVerified ? 'text-emerald-700' : 'text-amber-700'}`}>
                        {badgeCheckMessage}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* ── Actions ── */}
        <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-surface px-4 py-3 shadow-2xs">
          <button
            type="button"
            onClick={handleSaveDraft}
            className="text-[11px] font-bold text-neutral-500 hover:text-neutral-950 transition-colors cursor-pointer"
          >
            {draftSaved ? 'Draft saved' : 'Save draft'}
          </button>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => handleTabClick(step - 1)}
                className="btn-secondary px-4 py-2.5 text-xs font-bold"
              >
                Back
              </button>
            )}

            {step < STEPS.length - 1 ? (
              <>
                {isStepComplete(0) && (
                  <button
                    type="button"
                    onClick={() => handleTabClick(STEPS.length - 1)}
                    className="btn-secondary inline-flex items-center gap-1 px-3.5 py-2.5 text-xs font-bold text-blue-gradient border-blue-200/90 hover:border-blue-400 cursor-pointer"
                  >
                    <span>Skip to Launch</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleNext}
                  className="btn-primary px-5 py-2.5 text-xs font-bold"
                >
                  Continue
                </button>
              </>
            ) : isSignedIn ? (
              submissionPlan === 'paid_19' ? (
                <button
                  type="button"
                  data-ml-goal="checkout_click"
                  data-ml-goal-plan="verified_launch"
                  onClick={handleLaunch}
                  disabled={isSubmitting}
                  className="btn-primary inline-flex items-center gap-2 px-6 py-2.5 text-xs font-black cursor-pointer shadow-md shadow-blue-600/20 active:scale-95"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Submitting & Redirecting…</span>
                    </>
                  ) : (
                    <>
                      <span>⚡</span>
                      <span>Launch Now - {verifiedPriceLabel}</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  data-ml-goal={autoRelaunch ? 'checkout_click' : 'submit_free_launch'}
                  data-ml-goal-plan={autoRelaunch ? 'weekly_relaunch' : 'free'}
                  onClick={handleLaunch}
                  disabled={isSubmitting}
                  className={`px-5 py-2.5 text-xs font-black transition-all rounded-xl select-none ${isSubmitting
                    ? 'btn-primary opacity-80 cursor-wait'
                    : autoRelaunch
                      ? 'btn-primary bg-blue-gradient bg-blue-gradient-hover shadow-blue-500/25 cursor-pointer'
                      : 'btn-primary cursor-pointer'
                    }`}
                  title={
                    autoRelaunch
                      ? 'Submit website with Weekly Relaunch ($5/week)'
                      : 'Submit website for review'
                  }
                >
                  {isSubmitting ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Submitting…
                    </span>
                  ) : autoRelaunch ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span>🚀</span>
                      <span>Submit with Weekly Relaunch — $5 (Paid)</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-white/90" />
                      <span>Submit</span>
                    </span>
                  )}
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={onSignInRequest}
                className="btn-primary px-5 py-2.5 text-xs font-black"
              >
                Sign in to submit
              </button>
            )}
          </div>
        </div>

        {/* ── Upvote Requirement Modal (shown on Free Submit) ── */}
        {isUpvoteModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
            <div className="relative w-full max-w-lg rounded-3xl border border-neutral-200 bg-surface p-5 sm:p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150">
              <button
                type="button"
                onClick={() => {
                  setIsUpvoteModalOpen(false);
                  playSound('click', soundEnabled);
                }}
                className="absolute top-4 right-4 rounded-full p-2 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>

              <div className="pr-8">
                <h3 className="text-lg font-black text-neutral-950">Support Community Launches</h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Upvote {requiredUpvotes} launch{requiredUpvotes === 1 ? '' : 'es'} to unlock your free submission.
                </p>
              </div>

              {/* Progress Tracker Card */}
              <div className="rounded-2xl border border-neutral-200/90 bg-neutral-50/80 p-3.5 sm:p-4 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2 text-xs">
                  <span className="font-bold text-neutral-900 text-xs sm:text-sm">
                    {requiredUpvotes === 0 ? 'Upvote Progress' : `Upvote ${requiredUpvotes} Launch${requiredUpvotes === 1 ? '' : 'es'}`}
                  </span>
                  {requiredUpvotes === 0 ? (
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] self-start sm:self-auto whitespace-nowrap">
                      <Check className="h-3 w-3 stroke-[3]" />
                      All Products Upvoted — Free Launch Unlocked!
                    </span>
                  ) : isUpvoteRequirementMet ? (
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] self-start sm:self-auto whitespace-nowrap">
                      <Check className="h-3 w-3 stroke-[3]" />
                      {requiredUpvotes}/{requiredUpvotes} upvoted — Free Launch Unlocked!
                    </span>
                  ) : (
                    <span className="font-bold text-neutral-700 text-[10px] sm:text-[11px] bg-surface border border-neutral-200 px-2.5 py-0.5 rounded-full shadow-2xs self-start sm:self-auto whitespace-nowrap">
                      {sessionUpvotedCount}/{requiredUpvotes} upvoted ·{' '}
                      <span className="text-blue-gradient font-extrabold">{Math.max(0, requiredUpvotes - sessionUpvotedCount)} left</span>
                    </span>
                  )}
                </div>

                <div className="w-full bg-neutral-200 rounded-full h-2.5 overflow-hidden mt-2.5">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isUpvoteRequirementMet ? 'bg-emerald-500' : 'bg-blue-gradient'
                    }`}
                    style={{
                      width: `${requiredUpvotes > 0 ? Math.min(100, Math.round((sessionUpvotedCount / requiredUpvotes) * 100)) : 100}%`
                    }}
                  />
                </div>

                <p className="text-[11px] text-neutral-500 mt-2 leading-relaxed">
                  {requiredUpvotes === 0
                    ? "You've already supported all active launches on TopSAAS! Free launch unlocked below."
                    : isUpvoteRequirementMet
                      ? `Great job! You have upvoted ${requiredUpvotes === 5 ? '5' : `all ${requiredUpvotes}`} available launch${requiredUpvotes === 1 ? '' : 'es'}. Click Submit below to finish.`
                      : `Click the ▲ button on ${requiredUpvotes === 5 ? 'any 5 launches' : `all ${requiredUpvotes} available launch${requiredUpvotes === 1 ? '' : 'es'}`} ${isShowingCurrentWeekOnly ? "from this week's round " : ""}below to unlock your free launch.`}
                </p>
              </div>

              {/* Live Directory Products List */}
              <div className="border border-neutral-200 rounded-2xl overflow-hidden shadow-2xs bg-surface">
                <div className="bg-neutral-100/70 border-b border-neutral-200 px-3.5 py-2 text-[11px] font-bold text-neutral-600 flex items-center justify-between gap-2">
                  <span>{isShowingCurrentWeekOnly ? "This week's launches" : "Active launches"}</span>
                  <span>Click ▲ to upvote</span>
                </div>

                <div className="max-h-[300px] overflow-y-auto divide-y divide-neutral-100">
                  {candidateProducts.length === 0 ? (
                    <div className="p-8 text-center text-xs text-neutral-500 space-y-1">
                      <p className="font-bold text-neutral-800">You've upvoted all available products!</p>
                      <p className="text-[11px] text-neutral-400">There are no more unvoted products in the directory. Free launch pass granted ✓</p>
                    </div>
                  ) : (
                    candidateProducts.map((prod, index) => {
                      const upvoted = isProductUpvoted(prod.id, userUpvotes);
                      const logoSrc = prod.logoUrl || getWebsiteFavicon(prod.url);

                      return (
                        <div
                          key={prod.id}
                          className={`flex items-center gap-3 p-3 transition-colors ${
                            upvoted ? 'bg-mint-50/25' : 'hover:bg-neutral-50/70'
                          }`}
                        >
                          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-[11px] font-black text-neutral-600 font-mono-num">
                            #{index + 1}
                          </div>

                          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-neutral-200 bg-surface shadow-2xs">
                            <ProductLogo
                              src={logoSrc}
                              alt={prod.name}
                              containerClassName="h-full w-full flex items-center justify-center"
                              iconClassName="h-4 w-4 text-neutral-400"
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-xs sm:text-sm text-neutral-950 truncate">
                                {prod.name}
                              </span>
                              {prod.url && (
                                <a
                                  href={prod.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-neutral-400 hover:text-neutral-700 transition-colors p-0.5"
                                  title="Visit website"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                              {prod.category && (
                                <span className="hidden sm:inline-flex text-[9px] font-semibold px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 border border-neutral-200/60 truncate max-w-[100px]">
                                  {prod.category.split(',')[0].trim()}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-neutral-500 truncate mt-0.5">
                              {prod.tagline}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              onUpvote?.(prod);
                            }}
                            title={upvoted ? 'Remove upvote' : 'Upvote this product'}
                            className={`flex flex-col items-center justify-center rounded-xl border py-1 px-2.5 min-w-[46px] transition-all cursor-pointer active:scale-95 shrink-0 ${
                              upvoted
                                ? 'border-mint-500 bg-blue-gradient text-white shadow-2xs'
                                : 'border-neutral-200 bg-surface text-neutral-800 hover:border-neutral-400 hover:bg-neutral-50 shadow-2xs'
                            }`}
                          >
                            <ChevronUp
                              className={`h-4 w-4 ${
                                upvoted ? 'text-white' : 'text-neutral-900 fill-neutral-900'
                              }`}
                            />
                            <span className="text-[10px] font-mono-num font-bold">
                              {prod.upvotes ?? 0}
                            </span>
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsUpvoteModalOpen(false);
                    playSound('click', soundEnabled);
                  }}
                  className="btn-secondary px-4 py-2.5 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!isUpvoteRequirementMet || isSubmitting}
                  onClick={async () => {
                    setIsUpvoteModalOpen(false);
                    await handleLaunch();
                  }}
                  className={`px-5 py-2.5 text-xs font-black rounded-xl transition-all ${
                    !isUpvoteRequirementMet || isSubmitting
                      ? 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
                      : 'btn-primary cursor-pointer'
                  }`}
                >
                  {isSubmitting
                    ? 'Submitting…'
                    : isUpvoteRequirementMet
                      ? autoRelaunch && !autoRelaunchPaid
                        ? 'Continue to Weekly Relaunch →'
                        : 'Submit Launch'
                      : `Upvote ${Math.max(0, requiredUpvotes - sessionUpvotedCount)} more to submit`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Auto Weekly Relaunch Checkout Modal ── */}
        {isAutoRelaunchModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
            <div className="relative w-full max-w-lg rounded-3xl border border-neutral-200 bg-surface p-6 sm:p-7 shadow-2xl space-y-5 animate-in zoom-in-95 duration-150">
              <button
                type="button"
                onClick={() => {
                  setIsAutoRelaunchModalOpen(false);
                  playSound('click', soundEnabled);
                }}
                className="absolute top-4 right-4 rounded-full p-2 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>

              {/* Modal Header */}
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-gradient text-2xl shadow-lg shadow-blue-500/25">
                  🚀
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-black text-neutral-950">Auto Weekly Relaunch</h3>
                    <span className="rounded-full bg-blue-100 border border-blue-200 px-2.5 py-0.5 text-[11px] font-black text-blue-gradient">
                      Add-on
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Automate your product traction with continuous weekly round re-entry
                  </p>
                </div>
              </div>

              {/* Pricing Box */}
              <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 sm:p-5">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="text-3xl sm:text-4xl font-black text-neutral-950">$5</span>
                    <span className="text-xs font-bold text-neutral-600"> / week</span>
                  </div>
                  <span className="rounded-full bg-blue-gradient px-3 py-1 text-[11px] font-bold text-white shadow-xs">
                    Cancel anytime
                  </span>
                </div>
                <p className="mt-2 text-xs text-blue-gradient leading-relaxed font-medium">
                  Every Sunday at 00:00, your SaaS is automatically relaunched into the active voting round. Your weekly votes reset, giving your product 52 high-traffic chances per year to win top rosettes and rank #1.
                </p>
              </div>

              {/* What you get */}
              <div className="space-y-2.5 text-xs text-neutral-700">
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </div>
                  <div>
                    <strong className="text-neutral-950">Automated Weekly Rounds:</strong> Hands-free re-entry every Sunday at 00:00 without lifting a finger.
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </div>
                  <div>
                    <strong className="text-neutral-950">Podium & Rosette Contender:</strong> Continuous eligibility for Top 3 Product of the Week accolades.
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </div>
                  <div>
                    <strong className="text-neutral-950">Live /accept Admin Monitoring:</strong> Tagged with VIP Auto-Relaunch monitoring on the administrator dashboard.
                  </div>
                </div>
              </div>

              {/* Email Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-neutral-800">
                  Billing Email
                </label>
                <input
                  type="email"
                  value={relaunchEmail}
                  onChange={(e) => setRelaunchEmail(e.target.value)}
                  placeholder="your@email.com"
                  className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-xs text-neutral-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600/30"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    setAutoRelaunch(false);
                    setAutoRelaunchPaid(false);
                    setIsAutoRelaunchModalOpen(false);
                    playSound('click', soundEnabled);
                    await executeSubmission(false, false);
                  }}
                  className="w-full sm:w-auto text-xs font-bold text-neutral-500 hover:text-neutral-900 transition-colors py-2 text-center cursor-pointer"
                >
                  Submit Free (Skip Relaunch)
                </button>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAutoRelaunchModalOpen(false);
                      playSound('click', soundEnabled);
                    }}
                    className="rounded-xl border border-neutral-200 px-4 py-2.5 text-xs font-bold text-neutral-600 hover:bg-neutral-100 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isPayingRelaunch}
                    onClick={async () => {
                      setIsPayingRelaunch(true);
                      playSound('click', soundEnabled);
                      try {
                        const newId = await executeSubmission(true, true);
                        const returnUrl = encodeURIComponent(
                          `${window.location.origin}/payment-success?plan=weekly_relaunch&product=${encodeURIComponent(form.name.trim())}${newId ? `&target_product_id=${encodeURIComponent(newId)}` : ''
                          }`
                        );
                        const emailParam = relaunchEmail.trim() ? `&email=${encodeURIComponent(relaunchEmail.trim())}` : '';
                        const whopUrl = appendTrackkitParams(`https://whop.com/checkout/plan_81SmEHd2w16EG?redirect_url=${returnUrl}${emailParam}`);
                        window.location.href = whopUrl;
                      } catch (err) {
                        console.error('Whop checkout error:', err);
                        setIsPayingRelaunch(false);
                      }
                    }}
                    data-ml-goal="checkout_click"
                    data-ml-goal-plan="weekly_relaunch"
                    className="btn-primary flex items-center justify-center gap-2 rounded-xl bg-blue-gradient bg-blue-gradient-hover px-5 py-2.5 text-xs font-black text-white shadow-md shadow-blue-600/25 cursor-pointer flex-1 sm:flex-none"
                  >
                    {isPayingRelaunch ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Redirecting…</span>
                      </>
                    ) : (
                      <>
                        <span>🚀</span>
                        <span>Launch Now - $5</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default SubmitPage;
