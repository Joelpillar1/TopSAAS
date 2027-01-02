import React, { useState, useEffect, useCallback, Fragment } from 'react';
import { User } from '@supabase/supabase-js';
import { INITIAL_PRODUCTS } from './data/initialProducts';
import { INITIAL_SUBMISSIONS } from './data/initialSubmissions';
import { Category, Product, WebsiteSubmission, Comment, SubmitProductDetails, Sponsor, SponsorDraft, PaidOrder } from './types';
import { HeroClaimBanner } from './components/HeroClaimBanner';
import { BorderBeam } from './components/BorderBeam';
import { HomeHero } from './components/HomeHero';
import { NewYearGiftPromo } from './components/NewYearGiftPromo';
import { CHRISTMAS_SALE_END_TIMESTAMP } from './utils/verifiedLaunchPricing';
import { SiteReviewWidget } from './components/SiteReviewWidget';
import { Pagination } from './components/Pagination';
import { RichFooter } from './components/RichFooter';
import { NewsletterCard, NewsletterFloatingCard } from './components/NewsletterCard';
import { Header, DirectoryTab } from './components/Header';
import { LegalTab } from './components/LegalModal';
import { playSound } from './utils/sound';
import { supabase } from './utils/supabase';
import { loadProducts, loadProductById, loadSubmissions, loadPublicFeedFromEdge, SUBMISSION_QUEUE_COLUMNS, invalidateCache, saveAllProducts, saveProductRanksDirect, debouncedSyncProducts, toggleUpvote, getUserUpvotes, getUpvoteStats, checkIsAdmin, getGlobalFeaturedProduct, setGlobalFeaturedProduct, setGlobalFeaturedProducts, setProductFeaturedPosition, LOCAL_FEATURED_PRODUCTS_KEY, LOCAL_FEATURED_POSITIONS_MAP_KEY, insertProductDirect, updateProductDirect, fetchComments, addComment, getCachedCommentsSync, submissionToProduct, publishedProductId, isProductUpvoted, getGuestUpvotes, saveGuestUpvotes, incrementProductUpvotesDirect, loadSponsors, createSponsor, updateSponsor, endSponsor, endSponsorsForProduct, toggleSponsorPause, incrementSponsorClicks, sponsorToDisplayProduct, isLiveSponsor, getSponsorRailsEnabled, setSponsorRailsEnabled, LOCAL_SPONSOR_RAILS_KEY, getSponsorOrder, setSponsorOrder, sortSponsorsByOrder, LOCAL_SPONSOR_ORDER_KEY, getFeaturedPosition, setFeaturedPosition, LOCAL_FEATURED_POSITION_KEY, loadSubmissionById, isSponsorOnlyProduct, getProductSlug, matchesProductIdentifier, LOCAL_SAAS_IDEAS_FEATURED_PRODUCT_KEY, LOCAL_SAAS_IDEAS_FEATURED_EXPIRY_KEY, getSaaSIdeasFeaturedConfig, setSaaSIdeasFeaturedProduct, loadPaidOrders, updatePaidOrderStatus, deletePaidOrder, cacheProductsSnapshot } from './utils/db';
import { trackGoal } from './utils/trackkit';
import { isInWeek, getWeekInfo, getWeekNumber, getWeekByNumber, getMonthKey, isInMonth, formatMonthLabel, formatWeekDateRange, WeekInfo, getActiveVerifiedCategoryPins } from './utils/weeks';
import { getWebsiteFavicon } from './utils/logo';
import { uploadScreenshotToStorage } from './utils/storage';
import { sendEmailNotification } from './utils/email';
import { notifyTelegramNewSubmission } from './utils/telegram';
import { Trophy, X, Plus, ShieldCheck, Loader2, Star, MessageCircle, Flame, Search, ArrowUpRight } from 'lucide-react';

// Lazy-load heavy modals and standalone routes so they stay out of the homepage bundle
const HowItWorksModal = React.lazy(() => import('./components/HowItWorksModal').then((m) => ({ default: m.HowItWorksModal })));
const ShareModal = React.lazy(() => import('./components/ShareModal').then((m) => ({ default: m.ShareModal })));
const SignInModal = React.lazy(() => import('./components/SignInModal').then((m) => ({ default: m.SignInModal })));
const FeaturedSpotModal = React.lazy(() => import('./components/FeaturedSpotModal').then((m) => ({ default: m.FeaturedSpotModal })));
const SaaSIdeasSponsorModal = React.lazy(() => import('./components/SaaSIdeasSponsorModal').then((m) => ({ default: m.SaaSIdeasSponsorModal })));
const VerifiedLaunchModal = React.lazy(() => import('./components/VerifiedLaunchModal').then((m) => ({ default: m.VerifiedLaunchModal })));
const ProductPage = React.lazy(() => import('./components/ProductPage').then((m) => ({ default: m.ProductPage })));
const BadgeRoute = React.lazy(() => import('./components/BadgeRoute').then((m) => ({ default: m.BadgeRoute })));

// Preloadable lazy-route loaders so idle/hover prefetching eliminates navigation wait
const loadAdminAcceptPage = () => import('./components/AdminAcceptPage');
const loadProfilePage = () => import('./components/ProfilePage');
const loadPaymentSuccess = () => import('./components/PaymentSuccess');
const loadSubmitPage = () => import('./components/SubmitPage');
const loadSaaSIdeas = () => import('./components/SaaSIdeas');
const loadTrendingPage = () => import('./components/TrendingPage');
const loadGuidesListPage = () => import('./components/GuidesListPage');
const loadGuideDetailPage = () => import('./components/GuideDetailPage');
const loadDirectoriesListPage = () => import('./components/DirectoriesListPage');
const loadDirectoryDetailPage = () => import('./components/DirectoryDetailPage');
const loadMrrCalculatorPage = () => import('./components/MrrCalculatorPage');
const loadLlmsTxtGeneratorPage = () => import('./components/LlmsTxtGeneratorPage');
const loadDirectorySubmissionPage = () => import('./components/DirectorySubmissionPage');
const loadDirectorySubmissionCheckoutPage = () => import('./components/DirectorySubmissionCheckoutPage');
const loadDirectorySubmissionSuccessPage = () => import('./components/DirectorySubmissionSuccessPage');
const loadDirectorySubmissionDashboardPage = () => import('./components/DirectorySubmissionDashboardPage');
const loadAnalyticsPage = () => import('./components/AnalyticsPage');
const loadBlogListPage = () => import('./components/BlogListPage');
const loadBlogDetailPage = () => import('./components/BlogDetailPage');
const loadAlternativesListPage = () => import('./components/AlternativesListPage');
const loadAlternativesDetailPage = () => import('./components/AlternativesDetailPage');
const loadLegalPage = () => import('./components/LegalPage');
const loadPricingPage = () => import('./components/PricingPage');
const loadRepoDetailPage = () => import('./components/RepoDetailPage');
const loadOpenSourceBentoPdfPage = () => import('./components/OpenSourceBentoPdfPage');
const loadCategoriesPage = () => import('./components/CategoriesPage');

// Lazy-load secondary pages to keep the initial homepage bundle ultra-lightweight
const AdminAcceptPage = React.lazy(() => loadAdminAcceptPage().then((m) => ({ default: m.AdminAcceptPage })));
const ProfilePage = React.lazy(() => loadProfilePage().then((m) => ({ default: m.ProfilePage })));
const PaymentSuccess = React.lazy(() => loadPaymentSuccess().then((m) => ({ default: m.PaymentSuccess })));
const SubmitPage = React.lazy(() => loadSubmitPage().then((m) => ({ default: m.SubmitPage })));
const SaaSIdeas = React.lazy(() => loadSaaSIdeas().then((m) => ({ default: m.SaaSIdeas })));
const TrendingPage = React.lazy(() => loadTrendingPage().then((m) => ({ default: m.TrendingPage })));
const GuidesListPage = React.lazy(() => loadGuidesListPage().then((m) => ({ default: m.GuidesListPage })));
const GuideDetailPage = React.lazy(() => loadGuideDetailPage().then((m) => ({ default: m.GuideDetailPage })));
const DirectoriesListPage = React.lazy(() => loadDirectoriesListPage().then((m) => ({ default: m.DirectoriesListPage })));
const DirectoryDetailPage = React.lazy(() => loadDirectoryDetailPage().then((m) => ({ default: m.DirectoryDetailPage })));
const MrrCalculatorPage = React.lazy(() => loadMrrCalculatorPage().then((m) => ({ default: m.MrrCalculatorPage })));
const LlmsTxtGeneratorPage = React.lazy(() => loadLlmsTxtGeneratorPage().then((m) => ({ default: m.LlmsTxtGeneratorPage })));
const DirectorySubmissionPage = React.lazy(() => loadDirectorySubmissionPage().then((m) => ({ default: m.DirectorySubmissionPage })));
const DirectorySubmissionCheckoutPage = React.lazy(() => loadDirectorySubmissionCheckoutPage().then((m) => ({ default: m.DirectorySubmissionCheckoutPage })));
const DirectorySubmissionSuccessPage = React.lazy(() => loadDirectorySubmissionSuccessPage().then((m) => ({ default: m.DirectorySubmissionSuccessPage })));
const DirectorySubmissionDashboardPage = React.lazy(() => loadDirectorySubmissionDashboardPage().then((m) => ({ default: m.DirectorySubmissionDashboardPage })));
const AnalyticsPage = React.lazy(() => loadAnalyticsPage().then((m) => ({ default: m.AnalyticsPage })));
const BlogListPage = React.lazy(() => loadBlogListPage().then((m) => ({ default: m.BlogListPage })));
const BlogDetailPage = React.lazy(() => loadBlogDetailPage().then((m) => ({ default: m.BlogDetailPage })));
const AlternativesListPage = React.lazy(() => loadAlternativesListPage().then((m) => ({ default: m.AlternativesListPage })));
const AlternativesDetailPage = React.lazy(() => loadAlternativesDetailPage().then((m) => ({ default: m.AlternativesDetailPage })));
const LegalPage = React.lazy(() => loadLegalPage().then((m) => ({ default: m.LegalPage })));
const PricingPage = React.lazy(() => loadPricingPage().then((m) => ({ default: m.PricingPage })));
const RepoDetailPage = React.lazy(() => loadRepoDetailPage().then((m) => ({ default: m.RepoDetailPage })));
const OpenSourceBentoPdfPage = React.lazy(() => loadOpenSourceBentoPdfPage().then((m) => ({ default: m.OpenSourceBentoPdfPage })));
const CategoriesPage = React.lazy(() => loadCategoriesPage().then((m) => ({ default: m.CategoriesPage })));
import { type CuratedRepo } from './data/curatedRepos';
import { IdeasSponsorCard, IDEAS_SPONSOR_SLOTS } from './components/IdeasSponsorCard';
import { SaaSIdeasMobileSponsor } from './components/SaaSIdeasMobileSponsor';
import { SaaSOpportunityCard } from './components/SaaSOpportunityCard';
import { FEATURED_SIDEBAR_OPPORTUNITIES } from './data/saasOpportunities';
import { isDirectoryHubSlug } from './data/directoryHubSlugs';
import { LATEST_BLOG_PREVIEWS } from './data/blogPreviewIndex';
import { ProductRow, timeAgo } from './components/ProductRow';
import { SponsorTile } from './components/SponsorTile';
import { HeroSponsorRails, DIRECTORY_MOBILE_SLOTS } from './components/HeroSponsorRails';
import { SideNavRail } from './components/SideNavRail';
import { ProductSearchModal, openProductSearchModal } from './components/ProductSearchModal';
import { useSmartStickyTop } from './utils/useSmartStickyTop';
import { WeeklyLaunchView } from './components/WeeklyLaunchView';
import { CenterWeekTopBar } from './components/CenterWeekTopBar';
import { BestOfSection } from './components/BestOfSection';
import { ProductLogo } from './components/ProductLogo';
import { SkeletonRows, SkeletonGrid, SkeletonTile } from './components/SkeletonCard';
import { SkeletonTable } from './components/SkeletonTable';
import { SkeletonProductPage } from './components/SkeletonProductPage';
import { SkeletonSaaSIdeas } from './components/SkeletonSaaSIdeas';
import { SkeletonRepoDetail } from './components/SkeletonRepoDetail';
import {
  SkeletonCategories,
  SkeletonBlogList,
  SkeletonArticleDetail,
  SkeletonMrrCalculator,
  SkeletonDirectoryList,
  SkeletonProfile,
} from './components/RouteSkeletons';
import { AdminLoginGate } from './components/AdminLoginGate';
import { isAdminSessionActive, clearAdminSession } from './utils/adminAuth';

// Map a Supabase DB row to our WebsiteSubmission type
const mapDbSubmission = (row: Record<string, unknown>): WebsiteSubmission => ({
  id: row.id as string,
  name: row.name as string,
  tagline: row.tagline as string,
  url: row.url as string,
  logoUrl: (row.logo_url as string) || undefined,
  screenshots: (row.screenshots as string[]) || undefined,
  demoVideoUrl: (row.demo_video_url as string) || undefined,
  twitterHandle: (row.twitter_handle as string) || undefined,
  socials: (row.socials as WebsiteSubmission['socials']) || undefined,
  creatorName: (row.creator_name as string) || undefined,
  creatorUsername: (row.creator_username as string) || undefined,
  creatorXHandle: (row.creator_x_handle as string) || undefined,
  creatorAvatar: (row.creator_avatar as string) || undefined,
  creatorRole: (row.creator_role as string) || undefined,
  category: row.category as Category,
  backerName: (row.backer_name as string) || 'Creator',
  backerEmail: (row.backer_email as string) || undefined,
  status: (row.status as WebsiteSubmission['status']) || 'under_review',
  submittedAt: typeof row.submitted_at === 'number' ? row.submitted_at : Number(row.submitted_at) || Date.now(),
  reviewedAt: typeof row.reviewed_at === 'number' ? row.reviewed_at : (row.reviewed_at ? Number(row.reviewed_at) : undefined),
  rejectionReason: (row.rejection_reason as string) || undefined,
  targetAudience: (row.target_audience as string) || undefined,
  pricingModel: (row.pricing_model as string) || undefined,
  submittedBy: (row.submitted_by as string) || undefined,
  offerDiscount: (row.offer_discount as string) || undefined,
  offerCode: (row.offer_code as string) || undefined,
  offerUrl: (row.offer_url as string) || undefined,
  offerDetails: (row.offer_details as string) || undefined,
  description: (row.description as string) || undefined,
  problemItSolves: (row.problem_it_solves as string) || undefined,
  solution: (row.solution as string) || undefined,
  uniqueSellingPoint: (row.unique_selling_point as string) || undefined,
  autoRelaunch: Boolean(row.auto_relaunch ?? row.autoRelaunch) || undefined,
  autoRelaunchPaid: Boolean(row.auto_relaunch_paid ?? row.autoRelaunchPaid) || undefined,
  autoRelaunchPaidAt: (row.auto_relaunch_paid_at as number) || undefined,
  verified: Boolean(row.verified) || false,
  scheduledLaunchWeek: row.scheduled_launch_week != null ? Number(row.scheduled_launch_week) : (row.scheduledLaunchWeek != null ? Number(row.scheduledLaunchWeek) : undefined),
  scheduledLaunchDate: row.scheduled_launch_date != null ? Number(row.scheduled_launch_date) : (row.scheduledLaunchDate != null ? Number(row.scheduledLaunchDate) : undefined),
  pendingPlan: (row.pending_plan as WebsiteSubmission['pendingPlan']) || 'free',
  relaunchWeeks: (row.relaunch_weeks as number[]) || (row.relaunchWeeks as number[]) || undefined,
  isRelaunched: Boolean(row.is_relaunched ?? row.isRelaunched) || undefined,
  lastRelaunchedAt: (row.last_relaunched_at as number) || (row.lastRelaunchedAt as number) || undefined,
});

// Map a WebsiteSubmission to Supabase insert/update format
const toDbSubmission = (sub: WebsiteSubmission) => {
  const isUuid = sub.submittedBy && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sub.submittedBy);
  return {
    id: sub.id,
    name: sub.name,
    tagline: sub.tagline,
    url: sub.url,
    logo_url: sub.logoUrl || null,
    screenshots: sub.screenshots || null,
    demo_video_url: sub.demoVideoUrl || null,
    twitter_handle: sub.twitterHandle || null,
    socials: sub.socials || null,
    creator_name: sub.creatorName || null,
    creator_username: sub.creatorUsername || null,
    creator_x_handle: sub.creatorXHandle || null,
    creator_avatar: sub.creatorAvatar || null,
    creator_role: sub.creatorRole || null,
    category: sub.category,
    backer_name: sub.backerName || 'Creator',
    backer_email: sub.backerEmail || null,
    status: sub.status || 'under_review',
    submitted_at: sub.submittedAt || Date.now(),
    reviewed_at: sub.reviewedAt || null,
    rejection_reason: sub.rejectionReason || null,
    target_audience: sub.targetAudience || null,
    pricing_model: sub.pricingModel || null,
    submitted_by: isUuid ? sub.submittedBy : null,
    offer_discount: sub.offerDiscount || null,
    offer_code: sub.offerCode || null,
    offer_url: sub.offerUrl || null,
    offer_details: sub.offerDetails || null,
    description: sub.description || null,
    problem_it_solves: sub.problemItSolves || null,
    solution: sub.solution || null,
    unique_selling_point: sub.uniqueSellingPoint || null,
    auto_relaunch: sub.autoRelaunch || false,
    auto_relaunch_paid: sub.autoRelaunchPaid || false,
    auto_relaunch_paid_at: sub.autoRelaunchPaidAt || null,
    verified: sub.verified || false,
    scheduled_launch_week: sub.scheduledLaunchWeek != null ? Number(sub.scheduledLaunchWeek) : null,
    scheduled_launch_date: sub.scheduledLaunchDate != null ? Number(sub.scheduledLaunchDate) : null,
    pending_plan: sub.pendingPlan || 'free',
  };
};

let idCounter = 0;
const generateUniqueId = (prefix: string = 'id') => {
  idCounter += 1;
  return `${prefix}-${Date.now()}-${idCounter}-${Math.random().toString(36).slice(2, 8)}`;
};

interface FeedEvent {
  id: string;
  productId: string;
  name: string;
  kind: 'visit' | 'listing';
  time: number;
}

const STORAGE_KEYS = {
  PRODUCTS: 'directory_free_products_v5',
  SOUND: 'directory_sound_enabled',
  SUBMISSIONS: 'directory_pending_submissions_v1',
  DELETED_SUBMISSIONS: 'directory_deleted_submissions_v1',
  VIEW_LAYOUT: 'directory_view_layout',
};

/** Load the set of submission IDs that were explicitly deleted via the UI */
function getDeletedSubmissionIds(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DELETED_SUBMISSIONS);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr);
    }
  } catch { }
  return new Set();
}

/** Record a submission ID as permanently deleted so the merge won't re-add it */
function markSubmissionDeleted(id: string) {
  try {
    const deleted = getDeletedSubmissionIds();
    deleted.add(id);
    deleted.add(id.toLowerCase().replace(/\/$/, ''));
    localStorage.setItem(STORAGE_KEYS.DELETED_SUBMISSIONS, JSON.stringify([...deleted]));
  } catch { }
}

/** Clear deleted state when a submission is created or resubmitted */
function unmarkSubmissionDeleted(idOrUrl: string) {
  try {
    const deleted = getDeletedSubmissionIds();
    const key = idOrUrl.toLowerCase().replace(/\/$/, '');
    let changed = false;
    if (deleted.has(idOrUrl)) {
      deleted.delete(idOrUrl);
      changed = true;
    }
    if (deleted.has(key)) {
      deleted.delete(key);
      changed = true;
    }
    if (changed) {
      localStorage.setItem(STORAGE_KEYS.DELETED_SUBMISSIONS, JSON.stringify([...deleted]));
    }
  } catch { }
}

export default function App() {
  const isPortalHost =
    typeof window !== 'undefined' &&
    window.location.hostname.toLowerCase() === 'portal.topsaas.space';

  // Navigation / Route state (/ vs /accept)
  const [currentRoute, setCurrentRoute] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      if (window.location.hostname.toLowerCase() === 'portal.topsaas.space') {
        return '/directory-submission/dashboard';
      }
      const path = window.location.pathname;
      const hash = window.location.hash;
      if (/^\/opensource\//.test(path)) {
        return 'opensource';
      }
      if (/^\/repo\//.test(path)) {
        return 'repo';
      }
      if (/^\/(?:products?)\//.test(path)) {
        return 'product';
      }
      if (/^\/guides\//.test(path)) {
        return 'guide';
      }
      if (/^\/blog\//.test(path)) {
        return 'blog-post';
      }
      if (path === '/blog' || hash === '#blog' || hash === '#/blog') {
        return 'blog';
      }
      if (/^\/alternatives\//.test(path)) {
        return 'alternative-detail';
      }
      if (path === '/alternatives' || hash === '#alternatives' || hash === '#/alternatives') {
        return 'alternatives';
      }
      if (path === '/product-directory' || path === '/directories') {
        return '/product-directory';
      }
      if (path.startsWith('/product-directory/') || path.startsWith('/directories/')) {
        const directorySlug = decodeURIComponent(
          path.replace(/^\/(?:product-directory|directories)\//, '')
        );
        return isDirectoryHubSlug(directorySlug) ? '/product-directory' : '/product-directory-detail';
      }
      if (path === '/trending' || hash === '#trending' || hash === '#/trending') {
        return 'trending';
      }
      if (path === '/guides' || hash === '#guides' || hash === '#/guides') {
        return 'guides';
      }
      if (/^\/badge\//.test(path)) {
        return 'badge';
      }
      if (path === '/accept' || hash === '#accept' || hash === '#/accept') {
        return '/accept';
      }
      if (path === '/payment-success' || path === '/payment/success' || hash === '#payment-success' || hash === '#/payment-success') {
        return '/payment-success';
      }
      if (path === '/profile' || hash === '#profile' || hash === '#/profile') {
        return '/profile';
      }
      if (path === '/submit' || hash === '#submit' || hash === '#/submit') {
        return '/submit';
      }
      if (path === '/categories' || hash === '#categories' || hash === '#/categories') {
        return '/categories';
      }
      if (path === '/ideas' || path === '/saas-ideas' || hash === '#ideas' || hash === '#/ideas' || hash === '#saas-ideas' || hash === '#/saas-ideas') {
        return '/ideas';
      }
      if (path === '/pricing' || hash === '#pricing' || hash === '#/pricing') {
        return '/pricing';
      }
      if (path === '/mrr-calculator' || hash === '#mrr-calculator' || hash === '#/mrr-calculator') {
        return '/mrr-calculator';
      }
      if (path === '/llms-txt-generator' || hash === '#llms-txt-generator' || hash === '#/llms-txt-generator') {
        return '/llms-txt-generator';
      }
      if (
        path === '/directory-submission/dashboard' ||
        hash === '#/directory-submission/dashboard' ||
        hash === '#directory-submission/dashboard'
      ) {
        return '/directory-submission/dashboard';
      }
      if (
        path === '/directory-submission/checkout/success' ||
        hash === '#/directory-submission/checkout/success'
      ) {
        return '/directory-submission/checkout/success';
      }
      if (path === '/directory-submission/checkout' || hash === '#/directory-submission/checkout') {
        return '/directory-submission/checkout';
      }
      if (path === '/directory-submission' || hash === '#directory-submission' || hash === '#/directory-submission') {
        return '/directory-submission';
      }
      if (path === '/analytics' || hash === '#analytics' || hash === '#/analytics') {
        return '/analytics';
      }
      if (path === '/privacy' || hash === '#privacy' || hash === '#/privacy') {
        return '/privacy';
      }
      if (path === '/terms' || hash === '#terms' || hash === '#/terms') {
        return '/terms';
      }
    }
    return '/';
  });



  // Submissions queue (Pending Approval / Approved / Rejected)
  const [submissions, setSubmissions] = useState<WebsiteSubmission[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SUBMISSIONS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Filter out legacy dummy/sample items
          return parsed.filter(
            (s) =>
              s &&
              s.id &&
              !['midjourney.com', 'ollama.com', 'resend.com', 'ollama.ai'].some((d) => s.url?.toLowerCase().includes(d))
          );
        }
      }
    } catch { }
    return INITIAL_SUBMISSIONS;
  });
  const [submissionsLoaded, setSubmissionsLoaded] = useState(true);

  // Load persisted live products (sorted by rank)
  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PRODUCTS) || localStorage.getItem('topsaas_products_cache_v2');
      if (saved) {
        const parsed: Product[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed
            // Legacy sponsor-only rows are migrated into the sponsors table.
            .filter((p) => !isSponsorOnlyProduct(p) && !p.id.startsWith('spn_'))
            .sort((a, b) => (a.rank ?? 9999) - (b.rank ?? 9999))
            .map((p, idx) => {
              const initial = INITIAL_PRODUCTS.find((init) => init.id === p.id);
              const resolvedLogo = initial?.logoUrl || (!p.logoUrl || p.logoUrl.includes('unsplash.com') ? getWebsiteFavicon(p.url) : p.logoUrl);
              return {
                ...(initial || {}),
                ...p,
                rank: idx + 1,
                logoUrl: resolvedLogo,
              };
            });
        }
      }
    } catch { }

    // First-time visitor: instant paint from build-time initial products seed
    return INITIAL_PRODUCTS;
  });

  // Sponsors (paid + trial placements) live in their own table and are never
  // mixed into the products directory.
  const [sponsors, setSponsors] = useState<Sponsor[]>(() => {
    try {
      const saved = localStorage.getItem('topsaas_sponsors_cache');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch { }
    return [];
  });
  const [paidOrders, setPaidOrders] = useState<PaidOrder[]>([]);

  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminSessionUnlocked, setAdminSessionUnlocked] = useState<boolean>(() => isAdminSessionActive());
  const [userUpvotes, setUserUpvotes] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem('topsaas_user_upvotes');
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          const set = new Set<string>();
          for (const id of arr) {
            if (typeof id === 'string') {
              set.add(id);
              if (id.startsWith('prod-')) set.add(id.replace(/^prod-/, ''));
              else set.add(`prod-${id}`);
            }
          }
          return set;
        }
      }
    } catch { }
    return new Set();
  });

  const updateUserUpvotes = useCallback((updater: Set<string> | ((prev: Set<string>) => Set<string>)) => {
    setUserUpvotes((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try {
        localStorage.setItem('topsaas_user_upvotes', JSON.stringify(Array.from(next)));
      } catch { }
      return next;
    });
  }, []);
  // Initialize loaded immediately if we have cached or seed products (instant paint in 0ms)
  const [productsLoaded, setProductsLoaded] = useState<boolean>(() => products.length > 0);

  // Sync loaded state whenever products populate
  useEffect(() => {
    if (products.length > 0 && !productsLoaded) {
      setProductsLoaded(true);
    }
  }, [products.length, productsLoaded]);

  // Featured products (admin can set multiple products as featured, or user paid for it)
  const [featuredProductIds, setFeaturedProductIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_FEATURED_PRODUCTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((id) => typeof id === 'string' && id.trim().length > 0);
      }
      const single = localStorage.getItem('topsaas_featured_product');
      if (single && single !== 'default' && single !== 'empty') {
        return [single];
      }
    } catch { }
    return [];
  });

  // Per-product position map: { [productId]: positionNumber } (0 = top, N = after rank N)
  const [featuredPositions, setFeaturedPositions] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_FEATURED_POSITIONS_MAP_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch { }
    return {};
  });

  const [featuredExpiresAt, setFeaturedExpiresAt] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem('topsaas_featured_expiry');
      return raw ? parseInt(raw, 10) : null;
    } catch {
      return null;
    }
  });

  const repoLeftSticky = useSmartStickyTop<HTMLElement>(64, 16);

  const [featuredProductId, setFeaturedProductId] = useState<string | null>(() => {
    try {
      const id = localStorage.getItem('topsaas_featured_product');
      if (!id) return null;
      const expiry = localStorage.getItem('topsaas_featured_expiry');
      if (expiry && Date.now() > Number(expiry)) {
        // Featured spot has expired — clear it
        localStorage.removeItem('topsaas_featured_product');
        localStorage.removeItem('topsaas_featured_expiry');
        return null;
      }
      return id;
    } catch { return null; }
  });

  // Dedicated featured product for SaaS Ideas feed
  const [saasIdeasFeaturedProductId, setSaaSIdeasFeaturedProductId] = useState<string | null>(() => {
    try {
      const id = localStorage.getItem(LOCAL_SAAS_IDEAS_FEATURED_PRODUCT_KEY);
      if (!id || id === 'empty' || id === 'default') return null;
      const expiry = localStorage.getItem(LOCAL_SAAS_IDEAS_FEATURED_EXPIRY_KEY);
      if (expiry && Date.now() > Number(expiry)) {
        localStorage.removeItem(LOCAL_SAAS_IDEAS_FEATURED_PRODUCT_KEY);
        localStorage.removeItem(LOCAL_SAAS_IDEAS_FEATURED_EXPIRY_KEY);
        return null;
      }
      return id;
    } catch { return null; }
  });

  // Featured product position in the directory listing (0 = top/above #1, N = after rank N)
  const [featuredPosition, setFeaturedPositionState] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_FEATURED_POSITION_KEY);
      if (raw !== null) {
        const parsed = parseInt(raw, 10);
        if (!isNaN(parsed) && parsed >= 0) return parsed;
      }
      return 0;
    } catch {
      return 0;
    }
  });

  // Load global featured product & position from Supabase on mount and check periodically
  useEffect(() => {
    const syncFeatured = () => {
      getGlobalFeaturedProduct().then((config) => {
        if (config.productIds !== undefined) setFeaturedProductIds(config.productIds);
        if (config.positions !== undefined) setFeaturedPositions(config.positions);
        if (config.productId !== undefined) setFeaturedProductId(config.productId);
        if (config.position !== undefined) setFeaturedPositionState(config.position);
        if (config.expiresAt !== undefined) setFeaturedExpiresAt(config.expiresAt);
      });

      getSaaSIdeasFeaturedConfig().then(({ productId, expiresAt }) => {
        if (productId !== undefined) {
          if (expiresAt && Date.now() > expiresAt) {
            setSaaSIdeasFeaturedProductId(null);
          } else {
            setSaaSIdeasFeaturedProductId(productId && productId !== 'empty' && productId !== 'default' ? productId : null);
          }
        }
      });
    };

    syncFeatured();

    // Check periodically only when the tab is actively visible to eliminate background egress
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      syncFeatured();
    }, 180_000); // 3 minutes

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncFeatured();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const handleSetProductFeaturedPosition = async (productId: string, pos: number) => {
    const updated = { ...featuredPositions, [productId]: Math.max(0, pos) };
    setFeaturedPositions(updated);
    playSound('click', soundEnabled);
    await setProductFeaturedPosition(productId, pos);
  };

  const handleSetFeaturedPosition = async (pos: number) => {
    setFeaturedPositionState(pos);
    await setFeaturedPosition(pos);
  };

  // Master toggle for homepage side sponsor rails (persisted via site_settings and localStorage)
  const [sponsorRailsEnabled, setSponsorRailsEnabledState] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_SPONSOR_RAILS_KEY);
      if (raw !== null) return raw === 'true';
    } catch { }
    return true; // Default ON so the layout with left sponsors and right rail displays
  });

  // Load master sponsor rails state from Supabase on mount
  useEffect(() => {
    getSponsorRailsEnabled().then((enabled) => {
      setSponsorRailsEnabledState(enabled);
    });
  }, []);

  const handleToggleSponsorRails = async (enabled: boolean) => {
    setSponsorRailsEnabledState(enabled);
    await setSponsorRailsEnabled(enabled);
  };

  // Custom display order for sidebar sponsors (stored in site_settings + localStorage)
  const [sponsorOrderIds, setSponsorOrderIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_SPONSOR_ORDER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch { }
    return [];
  });

  useEffect(() => {
    getSponsorOrder().then((ids) => {
      if (ids.length > 0) setSponsorOrderIds(ids);
    });
  }, []);

  const handleSetSponsorOrder = async (ids: string[]) => {
    setSponsorOrderIds(ids);
    await setSponsorOrder(ids);
  };

  // Submitter name auto-filled from Google profile
  const submitterName = user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || '';

  // Global / UI Audio SFX toggle (under the game: OFF by default, independent)
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('topsaas_ui_sound');
      if (saved !== null) return saved === 'true';
    } catch { }
    return false; // OFF by default as requested
  });

  // Active tab: only routes that own a top-level section highlight a tab.
  // Repo, product, guides, trending, profile, submit, and legal pages return
  // null so no tab looks selected.
  const activeTab: DirectoryTab | null =
    currentRoute === '/'
      ? 'directory'
      : currentRoute === '/categories'
        ? 'categories'
        : currentRoute === '/product-directory' || currentRoute === '/product-directory-detail'
          ? 'product-directory'
          : currentRoute === '/ideas'
            ? 'saas-ideas'
            : currentRoute === '/mrr-calculator'
              ? 'mrr-calculator'
              : currentRoute === '/directory-submission' ||
                  currentRoute === '/directory-submission/dashboard' ||
                  currentRoute === '/directory-submission/checkout' ||
                  currentRoute === '/directory-submission/checkout/success'
                ? 'directory-submission'
                : currentRoute === '/analytics'
                  ? 'analytics'
                : currentRoute === '/pricing'
                  ? 'pricing'
                : currentRoute === 'blog' || currentRoute === '/blog' || currentRoute === 'blog-post' || currentRoute === '/blog-post'
                ? 'blog'
                : null;

  // View layout — single-column row list (the bento grid was retired)
  // Search and Category filtering state
  const [searchQuery, setSearchQuery] = useState<string>(() => {
    try {
      return new URLSearchParams(window.location.search).get('q') ?? '';
    } catch {
      return '';
    }
  });
  const [selectedCategory, setSelectedCategory] = useState<Category>(() => {
    try {
      return (new URLSearchParams(window.location.search).get('category') as Category) || 'All';
    } catch {
      return 'All';
    }
  });
  // One-Click Deals filter state ("Steals Only")
  const [stealsOnly, setStealsOnly] = useState<boolean>(false);

  // Pagination state for homepage (100 list per page)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize] = useState<number>(100);

  // Modals
  const [isSignInModalOpen, setIsSignInModalOpen] = useState(false);
  const [shareProduct, setShareProduct] = useState<Product | null>(null);
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(false);
  const [isFeaturedSpotModalOpen, setIsFeaturedSpotModalOpen] = useState(false);
  const [isSaaSIdeasSponsorModalOpen, setIsSaaSIdeasSponsorModalOpen] = useState(false);
  const [featuredModalMode, setFeaturedModalMode] = useState<'featured' | 'sponsor' | 'ideas_sponsor'>('featured');
  const [featuredInitialTier, setFeaturedInitialTier] = useState<'1wk' | '1mo' | '3mo' | '1yr' | 'trial'>('1mo');
  const [isLegalModalOpen, setIsLegalModalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab>('privacy');

  // Live activity feed shown in the directory side rails
  const [liveFeed, setLiveFeed] = useState<FeedEvent[]>([]);
  const lastClickFeedRef = React.useRef<Record<string, number>>({});

  // Weekly launch board state: selected week (defaults to current calendar week)
  const [selectedWeek, setSelectedWeek] = useState<WeekInfo | null>(() => getWeekInfo(Date.now()));

  // Upvotes earned per launch week (derived from upvotes.created_at)
  const [weeklyUpvotes, setWeeklyUpvotes] = useState<Record<number, Record<string, number>>>(() => {
    try {
      const saved = localStorage.getItem('topsaas_weekly_upvotes_cache');
      if (saved) return JSON.parse(saved);
    } catch { }
    return {};
  });
  // Upvotes earned per calendar month (derived from upvotes.created_at)
  const [monthlyUpvotes, setMonthlyUpvotes] = useState<Record<string, Record<string, number>>>(() => {
    try {
      const saved = localStorage.getItem('topsaas_monthly_upvotes_cache');
      if (saved) return JSON.parse(saved);
    } catch { }
    return {};
  });

  // Comments (discussion threads on product detail pages)
  const [comments, setComments] = useState<Comment[]>(() => {
    return getCachedCommentsSync();
  });
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>(() => {
    const cached = getCachedCommentsSync();
    const counts: Record<string, number> = {};
    for (const c of cached) {
      counts[c.productId] = (counts[c.productId] ?? 0) + 1;
    }
    return counts;
  });

  // Comments left during each launch week, indexed the same way as upvotes
  const weeklyCommentCounts = React.useMemo(() => {
    const byWeek: Record<number, Record<string, number>> = {};
    for (const c of comments) {
      if (typeof c.createdAt !== 'number' || !Number.isFinite(c.createdAt)) continue;
      const week = getWeekNumber(c.createdAt);
      const weekMap = (byWeek[week] ??= {});
      weekMap[c.productId] = (weekMap[c.productId] ?? 0) + 1;
      const alt = c.productId.startsWith('prod-')
        ? c.productId.replace(/^prod-/, '')
        : `prod-${c.productId}`;
      weekMap[alt] = weekMap[c.productId];
    }
    return byWeek;
  }, [comments]);

  // Comments left during each calendar month, indexed the same way as upvotes
  const monthlyCommentCounts = React.useMemo(() => {
    const byMonth: Record<string, Record<string, number>> = {};
    for (const c of comments) {
      if (typeof c.createdAt !== 'number' || !Number.isFinite(c.createdAt)) continue;
      const month = getMonthKey(c.createdAt);
      const monthMap = (byMonth[month] ??= {});
      monthMap[c.productId] = (monthMap[c.productId] ?? 0) + 1;
      const alt = c.productId.startsWith('prod-')
        ? c.productId.replace(/^prod-/, '')
        : `prod-${c.productId}`;
      monthMap[alt] = monthMap[c.productId];
    }
    return byMonth;
  }, [comments]);

  // Product detail route state — resolved from /products/:name, /product/:id, or /badge/:id
  const [productRouteId, setProductRouteId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const m = window.location.pathname.match(/^\/(?:products?|badge)\/(.+)$/);
      if (m) return decodeURIComponent(m[1]);
    }
    return null;
  });
  // Repo detail route state — resolved from /repo/:owner/:name
  const [repoRouteId, setRepoRouteId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const m = window.location.pathname.match(/^\/repo\/(.+)$/);
      if (m) return decodeURIComponent(m[1]);
    }
    return null;
  });
  // Open source teardown route state — resolved from /opensource/:slug
  const [openSourceSlug, setOpenSourceSlug] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const m = window.location.pathname.match(/^\/opensource\/(.+)$/);
      if (m) return decodeURIComponent(m[1]);
    }
    return null;
  });
  // Build guide route state — resolved from /guides/:slug
  const [guideSlug, setGuideSlug] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const m = window.location.pathname.match(/^\/guides\/(.+)$/);
      if (m) return decodeURIComponent(m[1]);
    }
    return null;
  });
  // Blog route state — resolved from /blog/:slug
  const [blogSlug, setBlogSlug] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const m = window.location.pathname.match(/^\/blog\/(.+)$/);
      if (m) return decodeURIComponent(m[1]);
    }
    return null;
  });
  // Alternatives route state — resolved from /alternatives/:slug
  const [alternativeSlug, setAlternativeSlug] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const m = window.location.pathname.match(/^\/alternatives\/(.+)$/);
      if (m) return decodeURIComponent(m[1]);
    }
    return null;
  });
  // Directory routes — /product-directory, /product-directory/:hub, and /product-directory/:slug
  const [directoryHubSlug, setDirectoryHubSlug] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const m = window.location.pathname.match(/^\/(?:product-directory|directories)\/([^/]+)$/);
      if (m) {
        const candidate = decodeURIComponent(m[1]);
        if (isDirectoryHubSlug(candidate)) return candidate;
      }
    }
    return null;
  });
  const [directorySlug, setDirectorySlug] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const m = window.location.pathname.match(/^\/(?:product-directory|directories)\/([^/]+)$/);
      if (m) {
        const candidate = decodeURIComponent(m[1]);
        if (!isDirectoryHubSlug(candidate)) return candidate;
      }
    }
    return null;
  });
  // User's submitted product ID tracking (persists even if not signed in)
  const [myProductId, setMyProductId] = useState<string | null>(() => {
    try {
      return localStorage.getItem('topsaas_my_product_id');
    } catch {
      return null;
    }
  });

  // Keep old /directories bookmarks working while the canonical slug is
  // /product-directory. The route state already resolves either path.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const path = window.location.pathname;
    if (path === '/directories' || path.startsWith('/directories/')) {
      const next = `/product-directory${path.slice('/directories'.length)}`;
      window.history.replaceState({}, document.title, `${next}${window.location.search}${window.location.hash}`);
    }
  }, []);

  // Hash change and browser history listener for SPA routing
  useEffect(() => {
    const handleRouteCheck = () => {
      const path = window.location.pathname;
      const hash = window.location.hash;

      const badgeMatch = path.match(/^\/badge\/(.+)$/);
      const openSourceMatch = path.match(/^\/opensource\/(.+)$/);
      const productMatch = path.match(/^\/(?:products?)\/(.+)$/);
      const repoMatch = path.match(/^\/repo\/(.+)$/);
      if (openSourceMatch) {
        setCurrentRoute('opensource');
        setOpenSourceSlug(decodeURIComponent(openSourceMatch[1]));
      } else if (badgeMatch) {
        setCurrentRoute('badge');
        setProductRouteId(decodeURIComponent(badgeMatch[1]));
      } else if (productMatch) {
        setCurrentRoute('product');
        setProductRouteId(decodeURIComponent(productMatch[1]));
      } else if (repoMatch) {
        setCurrentRoute('repo');
        setRepoRouteId(decodeURIComponent(repoMatch[1]));
      } else if (path === '/trending' || hash === '#trending' || hash === '#/trending') {
        setCurrentRoute('trending');
      } else if (path === '/guides' || hash === '#guides' || hash === '#/guides') {
        setCurrentRoute('guides');
      } else if (/^\/guides\//.test(path)) {
        const gm = path.match(/^\/guides\/(.+)$/);
        setCurrentRoute('guide');
        setGuideSlug(gm ? decodeURIComponent(gm[1]) : null);
      } else if (path === '/blog' || hash === '#blog' || hash === '#/blog') {
        setCurrentRoute('blog');
        setBlogSlug(null);
      } else if (/^\/blog\//.test(path)) {
        const bm = path.match(/^\/blog\/(.+)$/);
        setCurrentRoute('blog-post');
        setBlogSlug(bm ? decodeURIComponent(bm[1]) : null);
      } else if (path === '/alternatives' || hash === '#alternatives' || hash === '#/alternatives') {
        setCurrentRoute('alternatives');
        setAlternativeSlug(null);
      } else if (/^\/alternatives\//.test(path)) {
        const am = path.match(/^\/alternatives\/(.+)$/);
        setCurrentRoute('alternative-detail');
        setAlternativeSlug(am ? decodeURIComponent(am[1]) : null);
      } else if (path === '/product-directory' || path === '/directories' || hash === '#product-directory' || hash === '#/product-directory') {
        setCurrentRoute('/product-directory');
        setDirectoryHubSlug(null);
        setDirectorySlug(null);
      } else if (/^\/(?:product-directory|directories)\//.test(path)) {
        const dm = path.match(/^\/(?:product-directory|directories)\/([^/]+)$/);
        const candidate = dm ? decodeURIComponent(dm[1]) : null;
        if (candidate && isDirectoryHubSlug(candidate)) {
          setCurrentRoute('/product-directory');
          setDirectoryHubSlug(candidate);
          setDirectorySlug(null);
        } else {
          setCurrentRoute('/product-directory-detail');
          setDirectorySlug(candidate);
          setDirectoryHubSlug(null);
        }
      } else if (path === '/accept' || hash === '#accept' || hash === '#/accept') {
        setCurrentRoute('/accept');
      } else if (path === '/payment-success' || path === '/payment/success' || hash === '#payment-success' || hash === '#/payment-success') {
        setCurrentRoute('/payment-success');
      } else if (path === '/profile' || hash === '#profile' || hash === '#/profile') {
        setCurrentRoute('/profile');
      } else if (path === '/analytics' || hash === '#analytics' || hash === '#/analytics') {
        setCurrentRoute('/analytics');
      } else if (path === '/pricing' || hash === '#pricing' || hash === '#/pricing') {
        setCurrentRoute('/pricing');
      } else if (path === '/submit' || hash === '#submit' || hash === '#/submit') {
        setCurrentRoute('/submit');
      } else if (path === '/categories' || hash === '#categories' || hash === '#/categories') {
        setCurrentRoute('/categories');
      } else if (path === '/ideas' || path === '/saas-ideas' || hash === '#ideas' || hash === '#/ideas' || hash === '#saas-ideas' || hash === '#/saas-ideas') {
        setCurrentRoute('/ideas');
      } else if (path === '/mrr-calculator' || hash === '#mrr-calculator' || hash === '#/mrr-calculator') {
        setCurrentRoute('/mrr-calculator');
      } else if (path === '/llms-txt-generator' || hash === '#llms-txt-generator' || hash === '#/llms-txt-generator') {
        setCurrentRoute('/llms-txt-generator');
      } else if (
        path === '/directory-submission/dashboard' ||
        hash === '#/directory-submission/dashboard' ||
        hash === '#directory-submission/dashboard'
      ) {
        setCurrentRoute('/directory-submission/dashboard');
      } else if (
        path === '/directory-submission/checkout/success' ||
        hash === '#/directory-submission/checkout/success'
      ) {
        setCurrentRoute('/directory-submission/checkout/success');
      } else if (path === '/directory-submission/checkout' || hash === '#/directory-submission/checkout') {
        setCurrentRoute('/directory-submission/checkout');
      } else if (path === '/directory-submission' || hash === '#directory-submission' || hash === '#/directory-submission') {
        setCurrentRoute('/directory-submission');
      } else if (path === '/privacy' || hash === '#privacy' || hash === '#/privacy') {
        setCurrentRoute('/privacy');
      } else if (path === '/terms' || hash === '#terms' || hash === '#/terms') {
        setCurrentRoute('/terms');
      } else {
        setCurrentRoute('/');
        try {
          const params = new URLSearchParams(window.location.search);
          const cat = params.get('category') as Category | null;
          const q = params.get('q');
          if (cat) setSelectedCategory(cat);
          if (q !== null) setSearchQuery(q);
        } catch { }
      }
    };

    window.addEventListener('popstate', handleRouteCheck);
    window.addEventListener('hashchange', handleRouteCheck);
    return () => {
      window.removeEventListener('popstate', handleRouteCheck);
      window.removeEventListener('hashchange', handleRouteCheck);
    };
  }, []);

  // Snap to the top of the viewport whenever the active route or detail slug changes.
  // Using `instant` overrides <html class="scroll-smooth"> so lazy-loaded pages
  // never stall halfway up during a smooth scroll.
  const hasMountedRouteScrollRef = React.useRef(false);
  useEffect(() => {
    if (!hasMountedRouteScrollRef.current) {
      hasMountedRouteScrollRef.current = true;
      return;
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [
    currentRoute,
    productRouteId,
    repoRouteId,
    openSourceSlug,
    guideSlug,
    blogSlug,
    alternativeSlug,
    directorySlug,
    directoryHubSlug,
  ]);

  // Keep private and transactional routes out of search indexes. The matching
  // X-Robots-Tag headers in vercel.json cover crawlers that never run React.
  useEffect(() => {
    const noindex =
      currentRoute === '/accept' ||
      currentRoute === '/profile' ||
      currentRoute === '/analytics' ||
      currentRoute === '/payment-success' ||
      currentRoute === '/directory-submission/checkout' ||
      currentRoute === '/directory-submission/checkout/success' ||
      currentRoute === 'badge';
    let metaRobots = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (noindex) {
      if (!metaRobots) {
        metaRobots = document.createElement('meta');
        metaRobots.name = 'robots';
        document.head.appendChild(metaRobots);
      }
      metaRobots.content = 'noindex, nofollow, noarchive, nosnippet';
      if (currentRoute === '/accept') {
        document.title = 'Admin Portal · TopSAAS';
      }
    } else {
      if (metaRobots) {
        metaRobots.content = 'index, follow';
      }
    }
  }, [currentRoute]);

  // Dynamic Category & Homepage SEO on main directory
  useEffect(() => {
    if (currentRoute === '/') {
      // Every indexable route owns its canonical. Without this, leaving /ideas
      // or a repo page through the SPA leaves that page's canonical on /.
      const canonical = 'https://www.topsaas.space/';
      const canonicalEl = document.querySelector('link[rel="canonical"]');
      if (canonicalEl) canonicalEl.setAttribute('href', canonical);
      const ogUrlEl = document.querySelector('meta[property="og:url"]');
      if (ogUrlEl) ogUrlEl.setAttribute('content', canonical);
      const twitterUrlEl = document.querySelector('meta[name="twitter:url"]');
      if (twitterUrlEl) twitterUrlEl.setAttribute('content', canonical);

      let categoryJsonLdEl = document.getElementById('category-jsonld') as HTMLScriptElement | null;
      if (selectedCategory && selectedCategory !== 'All') {
        const title = `Top ${selectedCategory} & Software (2026) | TopSAAS`;
        const desc = `Discover the best ${selectedCategory} software, AI tools, and indie products. Real-time community upvotes and verified launches on TopSAAS.`;
        document.title = title;
        const metaDesc = document.querySelector('meta[name="description"]');
        if (metaDesc) metaDesc.setAttribute('content', desc);
        const ogTitle = document.querySelector('meta[property="og:title"]');
        if (ogTitle) ogTitle.setAttribute('content', title);
        const ogDesc = document.querySelector('meta[property="og:description"]');
        if (ogDesc) ogDesc.setAttribute('content', desc);

        const targetCat = selectedCategory.toLowerCase();
        const catProducts = products.filter((p) => {
          if (!p.category) return false;
          const parts = p.category.split(',').map((c) => c.trim().toLowerCase());
          return parts.includes(targetCat);
        });

        const catSchema = {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'CollectionPage',
              '@id': `https://www.topsaas.space/?category=${encodeURIComponent(selectedCategory)}#webpage`,
              url: `https://www.topsaas.space/?category=${encodeURIComponent(selectedCategory)}`,
              name: title,
              description: desc,
              inLanguage: 'en',
              isPartOf: {
                '@type': 'WebSite',
                name: 'TopSAAS',
                url: 'https://www.topsaas.space/',
              },
            },
            {
              '@type': 'ItemList',
              name: `Top ${selectedCategory} Software & Tools`,
              numberOfItems: catProducts.length,
              itemListElement: catProducts.slice(0, 50).map((p, idx) => ({
                '@type': 'ListItem',
                position: idx + 1,
                name: p.name,
                url: `https://www.topsaas.space/products/${getProductSlug(p)}`,
                item: `https://www.topsaas.space/products/${getProductSlug(p)}`,
              })),
            },
          ],
        };

        if (!categoryJsonLdEl) {
          categoryJsonLdEl = document.createElement('script');
          categoryJsonLdEl.type = 'application/ld+json';
          categoryJsonLdEl.id = 'category-jsonld';
          document.head.appendChild(categoryJsonLdEl);
        }
        categoryJsonLdEl.textContent = JSON.stringify(catSchema);
      } else {
        if (categoryJsonLdEl) categoryJsonLdEl.remove();
        document.title = 'TopSAAS — The Curated Directory of Modern SaaS & AI Tools';
        const defaultDesc = 'Discover modern SaaS products and AI tools on a community-ranked directory. Verified launches, weekly spotlights, and open-source starters.';
        const metaDesc = document.querySelector('meta[name="description"]');
        if (metaDesc) metaDesc.setAttribute('content', defaultDesc);
        const ogTitle = document.querySelector('meta[property="og:title"]');
        if (ogTitle) ogTitle.setAttribute('content', 'TopSAAS — The Curated Directory of Modern SaaS & AI Tools');
        const ogDesc = document.querySelector('meta[property="og:description"]');
        if (ogDesc) ogDesc.setAttribute('content', defaultDesc);
      }
    }

    return () => {
      const el = document.getElementById('category-jsonld');
      if (el) el.remove();
    };
  }, [currentRoute, activeTab, selectedCategory, products]);

  // Honor ?q= deep links (the SearchAction target advertised in the homepage
  // JSON-LD), so search-engine site-search results land with the query applied.
  useEffect(() => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const q = searchParams.get('q');
      if (q) setSearchQuery(q);

      // Inbound referral tracking (?ref=badge, ?utm_source=..., etc.)
      const ref = searchParams.get('ref');
      const utmSource = searchParams.get('utm_source');
      const utmMedium = searchParams.get('utm_medium');
      const utmCampaign = searchParams.get('utm_campaign');
      const referrer = typeof document !== 'undefined' ? document.referrer : '';

      if (ref === 'badge' || utmSource === 'badge') {
        trackGoal('badge_inbound_click', {
          referrer: referrer || undefined,
          path: window.location.pathname,
        });
      } else if (ref || utmSource) {
        trackGoal('inbound_referral', {
          ref: ref || undefined,
          utm_source: utmSource || undefined,
          utm_medium: utmMedium || undefined,
          utm_campaign: utmCampaign || undefined,
          referrer: referrer || undefined,
        });
      }
    } catch { }
  }, []);


  // Background-prefetch primary secondary routes once the browser is idle so
  // navigating to Blog, MRR Calculator, Categories, SaaS Ideas, or detail pages is instant.
  useEffect(() => {
    let cancelled = false;
    const prefetchAll = () => {
      if (cancelled) return;
      // Lightweight routes first
      void loadBlogListPage();
      void loadBlogDetailPage();
      void loadMrrCalculatorPage();
      void loadCategoriesPage();
      // Heavier catalog routes right after
      setTimeout(() => {
        if (cancelled) return;
        void loadSaaSIdeas();
        void loadRepoDetailPage();
      }, 600);
    };

    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof w.requestIdleCallback === 'function') {
      const idleId = w.requestIdleCallback(prefetchAll, { timeout: 2500 });
      return () => {
        cancelled = true;
        w.cancelIdleCallback?.(idleId);
      };
    }

    const timer = window.setTimeout(prefetchAll, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  // Navigation handlers
  const handleBackToLeaderboard = () => {
    setCurrentRoute('/');
    try {
      window.history.pushState('', document.title, '/');
    } catch { }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const [profileInitialTab, setProfileInitialTab] = useState<'overview' | 'live' | 'drafts' | 'pending' | 'profile'>('overview');
  const [profileTabRequest, setProfileTabRequest] = useState(0);

  const handleGoToProfile = (tab: 'overview' | 'live' | 'drafts' | 'pending' | 'profile' = 'overview') => {
    if (!user) {
      setIsSignInModalOpen(true);
      return;
    }
    const normalizedTab = tab === 'drafts' ? 'pending' : tab;
    const nextUrl = normalizedTab === 'overview' ? '/profile' : `/profile?tab=${normalizedTab}`;
    setProfileInitialTab(normalizedTab);
    setProfileTabRequest((n) => n + 1);
    setCurrentRoute('/profile');
    try {
      window.history.pushState({}, 'My Profile', nextUrl);
    } catch {
      window.location.hash = 'profile';
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // The right-rail "Launch Verified" card opens a picker modal listing the
  // signed-in user's startups so they can choose one and check out.
  const handleGoToVerifiedLaunch = () => {
    if (!user) {
      setIsSignInModalOpen(true);
      return;
    }
    setIsVerifiedLaunchModalOpen(true);
  };

  // Navigate to a repo's detail page (/repo/:owner/:name)
  const handleOpenRepo = (repo: CuratedRepo) => {
    setCurrentRoute('repo');
    setRepoRouteId(repo.full_name);
    try {
      window.history.pushState({}, repo.name, `/repo/${repo.full_name}`);
    } catch { }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  };

  // Navigate by "owner/name" without pulling the full curated dataset into the
  // initial bundle. RepoDetailPage resolves the metadata once its chunk loads.
  const handleOpenRepoByFullName = (fullName: string) => {
    setCurrentRoute('repo');
    setRepoRouteId(fullName);
    try {
      const name = fullName.split('/')[1] || fullName;
      window.history.pushState({}, name, `/repo/${fullName}`);
    } catch { }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  };

  // Warm the repo detail chunk while the browser is idle so opening a repo
  // does not wait for a fresh chunk download. Cheap: one request, no render.
  useEffect(() => {
    let cancelled = false;
    const prefetch = () => {
      if (!cancelled) void import('./components/RepoDetailPage');
    };
    const idleWindow = window as typeof window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof idleWindow.requestIdleCallback === 'function') {
      const id = idleWindow.requestIdleCallback(prefetch, { timeout: 4000 });
      return () => {
        cancelled = true;
        idleWindow.cancelIdleCallback?.(id);
      };
    }
    const timer = window.setTimeout(prefetch, 2500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  // Navigate to a product's detail page
  const handleOpenProduct = (product: Product) => {
    setCurrentRoute('product');
    const slug = getProductSlug(product);
    setProductRouteId(slug || product.id);
    try {
      window.history.pushState({}, product.name, `/products/${encodeURIComponent(slug || product.id)}`);
    } catch { }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Helper to safely persist submissions with quota-exceeded fallback
  const saveSubmissionsToStorage = (list: WebsiteSubmission[]) => {
    try {
      localStorage.setItem(STORAGE_KEYS.SUBMISSIONS, JSON.stringify(list));
    } catch {
      // Quota exceeded: retry saving without large base64 image data URLs
      try {
        const lightweight = list.map((s) => ({
          ...s,
          screenshots: s.screenshots?.filter((img) => !img.startsWith('data:image')),
          logoUrl: s.logoUrl?.startsWith('data:image') ? undefined : s.logoUrl,
        }));
        localStorage.setItem(STORAGE_KEYS.SUBMISSIONS, JSON.stringify(lightweight));
      } catch { }
    }
  };

  // Persist State Changes (products + sound + submissions to localStorage)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
      localStorage.setItem(STORAGE_KEYS.SOUND, soundEnabled.toString());
      saveSubmissionsToStorage(submissions);
    } catch { }
  }, [products, soundEnabled, submissions]);

  // Fetch fresh submissions, sponsors, and paid orders whenever admin enters /accept or unlocks session
  const refreshAdminSubmissions = async () => {
    invalidateCache('submissions_queue');
    invalidateCache('sponsors');
    invalidateCache('paid_orders_list');
    invalidateCache('products_list');
    invalidateCache('featured_config');
    try {
      const [fresh, freshSponsors, freshOrders, freshProducts, freshFeatured] = await Promise.all([
        loadSubmissions(true),
        loadSponsors(true),
        loadPaidOrders(true),
        loadProducts(true),
        getGlobalFeaturedProduct(true),
      ]);
      if (fresh) {
        setSubmissions(fresh);
        saveSubmissionsToStorage(fresh);
      }
      if (freshSponsors) {
        setSponsors(freshSponsors);
        try {
          localStorage.setItem('topsaas_sponsors_cache', JSON.stringify(freshSponsors));
        } catch { }
      }
      if (freshOrders) {
        setPaidOrders(freshOrders);
      }
      if (freshProducts) {
        const ranked = freshProducts
          .filter((p) => !isSponsorOnlyProduct(p) && !p.id.startsWith('spn_'))
          .map((p, idx) => ({ ...p, rank: idx + 1 }));
        setProducts(ranked);
        try {
          localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(ranked));
          localStorage.setItem('topsaas_products_cache_v2', JSON.stringify(ranked));
        } catch { }
      }
      if (freshFeatured) {
        if (freshFeatured.productIds !== undefined) setFeaturedProductIds(freshFeatured.productIds);
        if (freshFeatured.positions !== undefined) setFeaturedPositions(freshFeatured.positions);
        if (freshFeatured.productId !== undefined) setFeaturedProductId(freshFeatured.productId);
        if (freshFeatured.position !== undefined) setFeaturedPositionState(freshFeatured.position);
        if (freshFeatured.expiresAt !== undefined) setFeaturedExpiresAt(freshFeatured.expiresAt);
      }
    } catch { }
  };

  useEffect(() => {
    if ((currentRoute === '/accept' || currentRoute === 'accept') && adminSessionUnlocked) {
      refreshAdminSubmissions();
    }
  }, [currentRoute, adminSessionUnlocked]);

  // Subscribe to realtime changes on submissions table only when on admin accept review page
  useEffect(() => {
    if (!submissionsLoaded || (!isAdmin && !adminSessionUnlocked) || (currentRoute !== '/accept' && currentRoute !== 'accept')) return;
    const channel = supabase
      .channel('admin-submissions-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'submissions' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          const newRow = payload.new as Record<string, unknown>;
          setSubmissions((prev) => {
            const mapped = mapDbSubmission(newRow);
            if (prev.some((s) => s.id === mapped.id)) return prev;
            return [mapped, ...prev].sort((a, b) => (b.submittedAt ?? 0) - (a.submittedAt ?? 0));
          });
        } else if (payload.eventType === 'UPDATE') {
          const updated = payload.new as Record<string, unknown>;
          setSubmissions((prev) =>
            prev.map((s) => (s.id === updated.id ? mapDbSubmission(updated) : s))
          );
        } else if (payload.eventType === 'DELETE') {
          const deleted = payload.old as Record<string, unknown>;
          markSubmissionDeleted(deleted.id as string);
          setSubmissions((prev) => prev.filter((s) => s.id !== deleted.id));
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [submissionsLoaded, isAdmin, currentRoute]);

  // Lazy-load full product details (screenshots, features, useCases, long text)
  // only when navigating to a specific product's detail page.
  useEffect(() => {
    if (currentRoute !== 'product' || !productRouteId) return;
    const targetId = productRouteId;
    loadProductById(targetId).then((fullProd) => {
      if (!fullProd) return;
      setProducts((prev) => {
        const found = prev.some((p) => p.id === fullProd.id || matchesProductIdentifier(p, targetId));
        if (found) {
          return prev.map((p) => {
            if (p.id === fullProd.id || matchesProductIdentifier(p, targetId)) {
              // Maintain directory authoritative upvotes & rank so details page exactly matches directory cards
              return {
                ...fullProd,
                ...p,
                description: fullProd.description || p.description,
                problemItSolves: fullProd.problemItSolves || p.problemItSolves,
                solution: fullProd.solution || p.solution,
                uniqueSellingPoint: fullProd.uniqueSellingPoint || p.uniqueSellingPoint,
                screenshots: (fullProd.screenshots && fullProd.screenshots.length > 0) ? fullProd.screenshots : p.screenshots,
                features: (fullProd.features && fullProd.features.length > 0) ? fullProd.features : p.features,
                useCases: (fullProd.useCases && fullProd.useCases.length > 0) ? fullProd.useCases : p.useCases,
                whatItDoes: (fullProd.whatItDoes && fullProd.whatItDoes.length > 0) ? fullProd.whatItDoes : p.whatItDoes,
                targetAudience: fullProd.targetAudience || p.targetAudience,
                pricingModel: fullProd.pricingModel || p.pricingModel,
                keyHighlights: (fullProd.keyHighlights && fullProd.keyHighlights.length > 0) ? fullProd.keyHighlights : p.keyHighlights,
                socials: (fullProd.socials && fullProd.socials.length > 0) ? fullProd.socials : p.socials,
                twitterHandle: fullProd.twitterHandle || p.twitterHandle,
                creatorAvatar: fullProd.creatorAvatar || p.creatorAvatar,
                creatorRole: fullProd.creatorRole || p.creatorRole,
                offerDiscount: fullProd.offerDiscount || p.offerDiscount,
                offerCode: fullProd.offerCode || p.offerCode,
                offerUrl: fullProd.offerUrl || p.offerUrl,
                offerDetails: fullProd.offerDetails || p.offerDetails,
                demoVideoUrl: fullProd.demoVideoUrl || p.demoVideoUrl,
                upvotes: p.upvotes !== undefined ? p.upvotes : fullProd.upvotes,
                rank: p.rank || fullProd.rank,
              };
            }
            return p;
          });
        }
        return [...prev, fullProd];
      });
    });
  }, [currentRoute, productRouteId]);

  // Canonical app-name URL auto-sync: If user visits /product/xxx or /products/prod-sub-xxx,
  // smoothly replace URL address bar with /products/<name> (e.g. /products/cvarchitect)
  useEffect(() => {
    if (currentRoute !== 'product' || !productRouteId) return;
    const matched = products.find((p) => matchesProductIdentifier(p, productRouteId));
    if (matched) {
      const slug = getProductSlug(matched);
      if (slug && typeof window !== 'undefined') {
        const canonicalPath = `/products/${encodeURIComponent(slug)}`;
        if (window.location.pathname !== canonicalPath) {
          try {
            window.history.replaceState({}, matched.name, canonicalPath);
            setProductRouteId(slug);
          } catch { }
        }
      }
    }
  }, [currentRoute, productRouteId, products]);

  // Mark visitors arriving via any /directory-submission* page (or portal.topsaas.space)
  // so their account & Systeme.io contact get tagged 'directory_submission' separately.
  useEffect(() => {
    try {
      if (isPortalHost || currentRoute.startsWith('/directory-submission')) {
        localStorage.setItem('topsaas_signup_tag', 'directory_submission');
      }
    } catch { }
  }, [currentRoute, isPortalHost]);

  // Auth: listen for session changes, get initial session, and save profile
  useEffect(() => {
    const restoreAuthReturnRoute = () => {
      try {
        const returnTo = localStorage.getItem('topsaas_auth_return_to');
        if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
          localStorage.removeItem('topsaas_auth_return_to');
          const currentPath = window.location.pathname + window.location.search;
          if (currentPath !== returnTo) {
            window.history.replaceState(null, '', returnTo);
            window.dispatchEvent(new PopStateEvent('popstate'));
          }
        }
      } catch { }
    };

    const isDirectorySubmissionFlow = () => {
      try {
        return (
          window.location.hostname.toLowerCase() === 'portal.topsaas.space' ||
          window.location.pathname.startsWith('/directory-submission') ||
          localStorage.getItem('topsaas_signup_tag') === 'directory_submission'
        );
      } catch {
        return false;
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setAuthLoaded(true);
      if (session?.user) {
        restoreAuthReturnRoute();
        saveUserProfile(session.user);
        if (isDirectorySubmissionFlow()) {
          supabase.rpc('tag_directory_submission_user').then(
            () => {},
            () => {}
          );
        }
        window.revstats?.('signup', {
          user_id: session.user.id,
          email: session.user.email,
          name: session.user.user_metadata?.full_name || session.user.user_metadata?.name || '',
        });
      }
    }).catch(() => {
      setAuthLoaded(true);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      if (session?.user && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION')) {
        if (event === 'SIGNED_IN') {
          restoreAuthReturnRoute();
        }
        const fromDirSub = isDirectorySubmissionFlow();
        saveUserProfile(session.user);
        if (fromDirSub) {
          supabase.rpc('tag_directory_submission_user').then(
            () => {},
            () => {}
          );
        }
        window.revstats?.('signup', {
          user_id: session.user.id,
          email: session.user.email,
          name: session.user.user_metadata?.full_name || session.user.user_metadata?.name || '',
        });
        if (event === 'SIGNED_IN') {
          window.revstats?.('goal', 'signup_completed');
          const syncKey = fromDirSub
            ? `topsaas_systeme_dirsub_synced_${session.user.id}`
            : `topsaas_systeme_synced_${session.user.id}`;
          const alreadySynced = typeof window !== 'undefined' && localStorage.getItem(syncKey) === '1';
          const optedIn =
            typeof window === 'undefined' ||
            localStorage.getItem('topsaas_newsletter_opt_in') !== '0';
          if (!alreadySynced && (fromDirSub || optedIn) && session.user.email) {
            if (typeof window !== 'undefined') {
              try { localStorage.setItem(syncKey, '1'); } catch { }
            }
            supabase.functions
              .invoke('sync-systeme-contact', {
                body: {
                  action: fromDirSub ? 'directory_submission' : 'signup',
                  email: session.user.email,
                  fullName:
                    session.user.user_metadata?.full_name ||
                    session.user.user_metadata?.name ||
                    '',
                },
              })
              .catch(() => {
                if (typeof window !== 'undefined') {
                  try { localStorage.removeItem(syncKey); } catch { }
                }
              });
          }
        }
      }
      if (event === 'SIGNED_OUT' || !session?.user) {
        try {
          localStorage.removeItem('topsaas_launch_draft_v1');
          localStorage.removeItem('topsaas_launch_step_v1');
          localStorage.removeItem('topsaas_pending_paid_submission');
          localStorage.removeItem('topsaas_submit_plan');
          localStorage.removeItem('topsaas_submit_initial_url');
          localStorage.removeItem('topsaas_submit_auto_relaunch');
          localStorage.removeItem('topsaas_guest_upvotes');
        } catch { }
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // When user signs in after initiating a submission (e.g. from "Launch Now"),
  // automatically route them to /submit with their entered URL
  useEffect(() => {
    if (!user) return;
    try {
      const pendingRedirect = localStorage.getItem('topsaas_pending_submit_redirect');
      if (pendingRedirect === 'true') {
        localStorage.removeItem('topsaas_pending_submit_redirect');
        setCurrentRoute('/submit');
        try {
          window.history.pushState({}, 'Launch a product', '/submit');
        } catch { }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch { }
  }, [user]);

  // When user signs in, claim any matching submissions on the server once per user
  const claimedForUserRef = React.useRef<string | null>(null);
  useEffect(() => {
    if (!user?.id || claimedForUserRef.current === user.id) return;
    claimedForUserRef.current = user.id;
    supabase.rpc('claim_submissions').then(() => { }, () => { });
  }, [user?.id]);

  // Load products from Supabase on mount (preserving rank order)
  const productsLoadedRef = React.useRef(false);
  useEffect(() => {
    async function load() {
      if (productsLoadedRef.current) return;
      productsLoadedRef.current = true;
      await loadPublicFeedFromEdge();
      const [dbProducts, dbSponsors, upvoteStats, railsEnabled] = await Promise.all([
        loadProducts(),
        loadSponsors(),
        getUpvoteStats(),
        getSponsorRailsEnabled(),
      ]);
      setSponsors(dbSponsors);
      try {
        localStorage.setItem('topsaas_sponsors_cache', JSON.stringify(dbSponsors));
      } catch { }
      setSponsorRailsEnabledState(railsEnabled);
      setWeeklyUpvotes(upvoteStats.byWeek);
      setMonthlyUpvotes(upvoteStats.byMonth);
      try {
        localStorage.setItem('topsaas_weekly_upvotes_cache', JSON.stringify(upvoteStats.byWeek));
        localStorage.setItem('topsaas_monthly_upvotes_cache', JSON.stringify(upvoteStats.byMonth));
      } catch { }
      const upvoteCounts = upvoteStats.total;

      // The upvotes table is the authoritative record — display its count directly
      const applyRealUpvoteCounts = (list: Product[]): Product[] =>
        list.map((p) => {
          const real = upvoteCounts.get(p.id);
          return real !== undefined ? { ...p, upvotes: real } : p;
        });

      if (dbProducts !== null && dbProducts.length > 0) {
        // Products ARE the published listing and already carry every field from the
        // submission they were published from, so nothing is merged in here — the
        // submissions table is never consulted on this path.
        const filtered = dbProducts
          // Sponsors are not directory listings, even if a legacy row slipped in.
          .filter((p) => !isSponsorOnlyProduct(p) && !p.id.startsWith('spn_'));
        const withCounts = applyRealUpvoteCounts(filtered);
        const sorted = withCounts.sort((a, b) => {
          const upvoteDiff = (b.upvotes ?? 0) - (a.upvotes ?? 0);
          if (upvoteDiff !== 0) return upvoteDiff;
          const rA = a.rank ?? 9999;
          const rB = b.rank ?? 9999;
          if (rA !== rB) return rA - rB;
          return (a.createdAt ?? 0) - (b.createdAt ?? 0);
        });

        const ranked = sorted.map((p, idx) => ({ ...p, rank: idx + 1 }));
        setProducts(ranked);
        try {
          localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(ranked));
          localStorage.setItem('topsaas_products_cache_v2', JSON.stringify(ranked));
        } catch { }
      } else if (dbProducts !== null) {
        // Supabase is reachable but returned zero products — clear stale localStorage
        setProducts([]);
        try {
          localStorage.removeItem(STORAGE_KEYS.PRODUCTS);
          localStorage.removeItem('topsaas_products_cache_v2');
        } catch { }
      }
      // If dbProducts is null (network/RLS error), keep localStorage as fallback
      setProductsLoaded(true);
    }
    load();
  }, []);

  // Check admin status and load user upvotes when signed in
  useEffect(() => {
    if (!user) {
      setIsAdmin(false);
      updateUserUpvotes(new Set());
      try { localStorage.removeItem('topsaas_user_upvotes'); } catch { }
      try { localStorage.removeItem('topsaas_guest_upvotes'); } catch { }
      return;
    }
    checkIsAdmin().then((admin) => {
      setIsAdmin(admin);
      if (!admin) return;
      // Submissions are RLS-scoped (migration 025): a visitor who signs in after
      // mounting still holds the anonymous, approved-only view in state, so an
      // admin must refetch to populate the full moderation queue.
      supabase
        .from('submissions')
        .select(SUBMISSION_QUEUE_COLUMNS)
        .order('submitted_at', { ascending: false })
        .then(({ data, error }) => {
          if (error || !data) return;
          const rows = (data as unknown as Record<string, unknown>[]).map(mapDbSubmission);
          setSubmissions(rows);

          // Idempotent publish catch-up: an approved submission whose listing is
          // missing (for example its insert failed at approval time) is published
          // now. This is decided purely by the deterministic id, so it can never
          // create a duplicate listing.
          const deletedIds = getDeletedSubmissionIds();
          setProducts((prev) => {
            const publishedIds = new Set(prev.map((p) => p.id));
            const missing = rows.filter((s) => {
              if (s.status !== 'approved') return false;
              if (publishedIds.has(publishedProductId(s.id))) return false;
              const normalizedUrl = s.url.toLowerCase().replace(/\/$/, '');
              if (deletedIds.has(s.id) || deletedIds.has(s.url) || deletedIds.has(normalizedUrl)) return false;
              return true;
            });
            if (missing.length === 0) return prev;

            const additions = missing.map((s, i) => submissionToProduct(s, prev.length + i + 1));
            const next = [...prev, ...additions];
            // Hydrate full submission fields before persisting so rich details are never nulled
            missing.forEach((s, i) => {
              const rank = prev.length + i + 1;
              loadSubmissionById(s.id)
                .then((fullSub) => {
                  const fullProd = submissionToProduct(fullSub || s, rank);
                  return insertProductDirect(fullProd);
                })
                .catch(() => { });
            });
            saveAllProducts(next).catch(() => { });
            return next;
          });
        });
    });
    getUserUpvotes().then((dbVotes) => {
      updateUserUpvotes(dbVotes);
    });
  }, [user]);

  // Save user profile to Supabase profiles table
  const saveUserProfile = async (u: User) => {
    try {
      const meta = u.user_metadata || {};
      const payload: Record<string, any> = {
        id: u.id,
        email: u.email || null,
        full_name: meta.full_name || meta.name || null,
        avatar_url: meta.avatar_url || meta.picture || null,
        updated_at: new Date().toISOString(),
      };

      if (meta.username) payload.username = meta.username;
      if (meta.bio) payload.bio = meta.bio;
      if (Array.isArray(meta.looking_for)) payload.looking_for = meta.looking_for;
      if (meta.twitter_url) payload.twitter_url = meta.twitter_url;
      if (meta.linkedin_url) payload.linkedin_url = meta.linkedin_url;
      if (meta.website_url) payload.website_url = meta.website_url;
      if (meta.booking_url) payload.booking_url = meta.booking_url;

      const { error } = await supabase.from('profiles').upsert(payload, { onConflict: 'id' });
      if (error) console.error('Profile save error:', error.message);
    } catch (e) {
      console.error('Profile save failed:', e);
    }
  };

  // Auth: sign in with Google
  const handleSignIn = async (subscribeToUpdates = true) => {
    setIsSignInModalOpen(false);
    try {
      localStorage.setItem('topsaas_newsletter_opt_in', subscribeToUpdates ? '1' : '0');
      const returnPath = window.location.pathname + window.location.search;
      if (returnPath && returnPath !== '/') {
        localStorage.setItem('topsaas_auth_return_to', returnPath);
      }
      if (
        window.location.hostname.toLowerCase() === 'portal.topsaas.space' ||
        window.location.pathname.startsWith('/directory-submission')
      ) {
        localStorage.setItem('topsaas_signup_tag', 'directory_submission');
      }
    } catch { }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) console.error('Sign in error:', error.message);
  };

  // Top nav Submit button: always navigates directly to the /submit page on click
  const handleTopNavSubmit = () => {
    playSound('click', soundEnabled);
    setCurrentRoute('/submit');
    try {
      window.history.pushState({}, 'Launch a product', '/submit');
    } catch { }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Submit now lives on its own page — every "New Launch" CTA routes there
  const handleOpenSubmit = (initialUrl?: string) => {
    playSound('click', soundEnabled);
    const trimmed = initialUrl ? initialUrl.trim() : '';
    if (trimmed) {
      try {
        localStorage.setItem('topsaas_submit_initial_url', trimmed);
      } catch { }
    }
    if (!user) {
      try {
        localStorage.setItem('topsaas_pending_submit_redirect', 'true');
      } catch { }
      setIsSignInModalOpen(true);
      return;
    }
    setCurrentRoute('/submit');
    try {
      window.history.pushState({}, 'Launch a product', '/submit');
    } catch { }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Auth: sign out
  const handleSignOut = async () => {
    try {
      localStorage.removeItem('topsaas_launch_draft_v1');
      localStorage.removeItem('topsaas_launch_step_v1');
      localStorage.removeItem('topsaas_pending_paid_submission');
      localStorage.removeItem('topsaas_submit_plan');
      localStorage.removeItem('topsaas_submit_initial_url');
      localStorage.removeItem('topsaas_submit_auto_relaunch');
      localStorage.removeItem('topsaas_guest_upvotes');
    } catch { }
    const { error } = await supabase.auth.signOut();
    if (error) console.error('Sign out error:', error.message);
  };

  // Automatic ranking comparator: highest upvotes first (mandatory rule),
  // tie-broken by comments, assigned rank, then oldest first
  const compareProductsByRank = useCallback((a: Product, b: Product) => {
    const upvoteDiff = (b.upvotes ?? 0) - (a.upvotes ?? 0);
    if (upvoteDiff !== 0) return upvoteDiff;
    const commentDiff = (commentCounts[b.id] ?? 0) - (commentCounts[a.id] ?? 0);
    if (commentDiff !== 0) return commentDiff;
    const rankA = a.rank ?? 999999;
    const rankB = b.rank ?? 999999;
    if (rankA !== rankB) return rankA - rankB;
    return (a.createdAt ?? 0) - (b.createdAt ?? 0);
  }, [commentCounts]);

  // Weekly upvote/comment lookups (both 'prod-' prefixed and raw id forms)
  const getWeeklyUpvotes = useCallback(
    (productId: string, weekNumber: number) => {
      const weekMap = weeklyUpvotes[weekNumber];
      if (!weekMap) return 0;
      const alt = productId.startsWith('prod-')
        ? productId.replace(/^prod-/, '')
        : `prod-${productId}`;
      return weekMap[productId] ?? weekMap[alt] ?? 0;
    },
    [weeklyUpvotes]
  );

  const getWeeklyComments = useCallback(
    (productId: string, weekNumber: number) => {
      const weekMap = weeklyCommentCounts[weekNumber];
      if (!weekMap) return 0;
      const alt = productId.startsWith('prod-')
        ? productId.replace(/^prod-/, '')
        : `prod-${productId}`;
      return weekMap[productId] ?? weekMap[alt] ?? 0;
    },
    [weeklyCommentCounts]
  );

  // Upvotes belonging to a product in a launch week round.
  // For products launching in `weekNumber` for the first time, include any early
  // pre-launch upvotes cast before `week.start` (e.g. at approval/preview time)
  // so the leaderboard matches the product's displayed upvotes.
  const getRoundUpvotes = useCallback(
    (p: Product, week: WeekInfo): number => {
      const weekNumber = week.weekNumber;
      const initialWeek =
        p.scheduledLaunchWeek != null ? Number(p.scheduledLaunchWeek) : getWeekNumber(p.createdAt);

      if (initialWeek === weekNumber) {
        if (week.isCurrent) {
          return Math.max(getWeeklyUpvotes(p.id, weekNumber), p.upvotes ?? 0);
        }
        const weekKeys = Object.keys(weeklyUpvotes);
        if (weekKeys.length === 0) {
          return p.upvotes ?? 0;
        }
        let sumUpToWeek = 0;
        for (const key of weekKeys) {
          const w = Number(key);
          if (Number.isFinite(w) && w <= weekNumber) {
            sumUpToWeek += getWeeklyUpvotes(p.id, w);
          }
        }
        return sumUpToWeek;
      }

      return getWeeklyUpvotes(p.id, weekNumber);
    },
    [getWeeklyUpvotes, weeklyUpvotes]
  );

  // Weekly ranking: highest round upvotes first (mandatory rule), tie-broken by total upvotes, comments, launch time, then name.
  const compareProductsForWeek = useCallback(
    (week: WeekInfo) => (a: Product, b: Product) => {
      const aUp = getRoundUpvotes(a, week);
      const bUp = getRoundUpvotes(b, week);
      if (bUp !== aUp) return bUp - aUp;

      const totalUpDiff = (b.upvotes ?? 0) - (a.upvotes ?? 0);
      if (totalUpDiff !== 0) return totalUpDiff;

      const weekNumber = week.weekNumber;
      const aComments = getWeeklyComments(a.id, weekNumber);
      const bComments = getWeeklyComments(b.id, weekNumber);
      if (bComments !== aComments) return bComments - aComments;

      const totalCommentDiff = (commentCounts[b.id] ?? 0) - (commentCounts[a.id] ?? 0);
      if (totalCommentDiff !== 0) return totalCommentDiff;

      // No engagement yet: earliest launch in that round first, then name for stability.
      // Relaunches without a timestamp this round sort after genuinely new launches.
      const launchTime = (p: Product) => {
        if (p.scheduledLaunchWeek != null && Number(p.scheduledLaunchWeek) === week.weekNumber) {
          return p.scheduledLaunchDate ? Number(p.scheduledLaunchDate) : week.start;
        }
        if (isInWeek(p.createdAt, week)) return p.createdAt;
        if (p.lastRelaunchedAt && isInWeek(p.lastRelaunchedAt, week)) return p.lastRelaunchedAt;
        return week.end;
      };
      const createdDiff = launchTime(a) - launchTime(b);
      if (createdDiff !== 0) return createdDiff;
      return a.name.localeCompare(b.name);
    },
    [getRoundUpvotes, getWeeklyComments, commentCounts]
  );

  // Monthly upvote/comment lookups for "This Month's Best"
  const getMonthlyUpvotes = useCallback(
    (productId: string, monthKey: string) => {
      const monthMap = monthlyUpvotes[monthKey];
      if (!monthMap) return 0;
      const alt = productId.startsWith('prod-')
        ? productId.replace(/^prod-/, '')
        : `prod-${productId}`;
      return monthMap[productId] ?? monthMap[alt] ?? 0;
    },
    [monthlyUpvotes]
  );

  const getMonthlyComments = useCallback(
    (productId: string, monthKey: string) => {
      const monthMap = monthlyCommentCounts[monthKey];
      if (!monthMap) return 0;
      const alt = productId.startsWith('prod-')
        ? productId.replace(/^prod-/, '')
        : `prod-${productId}`;
      return monthMap[productId] ?? monthMap[alt] ?? 0;
    },
    [monthlyCommentCounts]
  );

  // Monthly ranking: highest upvotes first (matching displayed counts), tie-broken by monthly engagement, then oldest first.
  const compareProductsForMonth = useCallback(
    (monthKey: string) => (a: Product, b: Product) => {
      const totalUpDiff = (b.upvotes ?? 0) - (a.upvotes ?? 0);
      if (totalUpDiff !== 0) return totalUpDiff;

      const aUp = getMonthlyUpvotes(a.id, monthKey);
      const bUp = getMonthlyUpvotes(b.id, monthKey);
      if (bUp !== aUp) return bUp - aUp;

      const totalCommentDiff = (commentCounts[b.id] ?? 0) - (commentCounts[a.id] ?? 0);
      if (totalCommentDiff !== 0) return totalCommentDiff;

      const aComments = getMonthlyComments(a.id, monthKey);
      const bComments = getMonthlyComments(b.id, monthKey);
      if (bComments !== aComments) return bComments - aComments;

      const createdDiff = (a.createdAt ?? 0) - (b.createdAt ?? 0);
      if (createdDiff !== 0) return createdDiff;
      return a.name.localeCompare(b.name);
    },
    [getMonthlyUpvotes, getMonthlyComments, commentCounts]
  );

  // Upvote a product (requires an account)
  const handleUpvote = async (product: Product) => {
    if (!user) {
      playSound('click', soundEnabled);
      setIsSignInModalOpen(true);
      return;
    }

    playSound('upvote', soundEnabled);

    const canonicalId = product.id.startsWith('prod-') ? product.id : publishedProductId(product.id);
    const bareId = product.id.startsWith('prod-') ? product.id.replace(/^prod-/, '') : product.id;

    const currentlyUpvoted = isProductUpvoted(product.id, userUpvotes) || isProductUpvoted(canonicalId, userUpvotes);
    const willBeUpvoted = !currentlyUpvoted;
    const delta = willBeUpvoted ? 1 : -1;

    if (willBeUpvoted) {
      const oldUpvotes = Math.max(0, product.upvotes ?? 0);
      const newUpvotes = oldUpvotes + 1;
      const upvoteMilestones = [500, 250, 200, 150, 100, 75, 50, 25, 20, 15, 10, 5, 1];
      const hitMilestone = upvoteMilestones.find((m) => newUpvotes >= m && oldUpvotes < m);
      if (hitMilestone != null) {
        void sendEmailNotification({
          type: 'milestone',
          idempotencyKey: `milestone:upvotes:${canonicalId}:${hitMilestone}`,
          data: {
            productId: canonicalId,
            productName: product.name,
            slug: getProductSlug(product),
            milestoneType: 'upvotes',
            value: hitMilestone,
          },
        });
      }
    }

    // 1. Instant optimistic update for userUpvotes state (persisted immediately)
    updateUserUpvotes((prev) => {
      const next = new Set(prev);
      if (willBeUpvoted) {
        next.add(product.id);
        next.add(canonicalId);
        next.add(bareId);
      } else {
        next.delete(product.id);
        next.delete(canonicalId);
        next.delete(bareId);
      }
      return next;
    });

    // 2. Instant optimistic update of products count & live dynamic re-ranking
    // Weekly views re-sort from weekly engagement, so all-time ranks stay untouched there.
    let reRankedProducts: Product[] = [];
    setProducts((prev) => {
      const updated = prev.map((p) => {
        const isMatch = p.id === product.id || p.id === canonicalId || p.id === bareId;
        if (isMatch) {
          const nextUpvotes = Math.max(0, (p.upvotes ?? 0) + delta);
          return { ...p, upvotes: nextUpvotes, updatedAt: Date.now() };
        }
        return p;
      });

      const reRanked = selectedWeek
        ? updated
        : [...updated].sort(compareProductsByRank).map((p, idx) => ({
          ...p,
          previousRank: p.rank !== (idx + 1) ? (p.rank ?? (idx + 1)) : p.previousRank,
          rank: idx + 1,
        }));
      reRankedProducts = reRanked;

      try {
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(reRanked));
        localStorage.setItem('topsaas_products_cache_v2', JSON.stringify(reRanked));
      } catch { }

      return reRanked;
    });

    // Notify product owner when crossing key upvote or rank milestones (deduplicated server-side)
    if (willBeUpvoted) {
      const nextUpvotes = (product.upvotes ?? 0) + 1;
      const matchingSub = submissions.find((s) => publishedProductId(s.id) === canonicalId || s.id === canonicalId);
      const ownerEmail = matchingSub?.backerEmail || product.sponsorContactEmail;
      const isSelfUpvote =
        Boolean(user && product.submittedBy && user.id === product.submittedBy) ||
        Boolean(
          user?.email &&
            ownerEmail &&
            user.email.trim().toLowerCase() === ownerEmail.trim().toLowerCase()
        );

      const UPVOTE_MILESTONES = [1, 5, 10, 15, 20, 25, 50, 75, 100, 150, 200, 250, 500];
      if (UPVOTE_MILESTONES.includes(nextUpvotes) && ownerEmail && !isSelfUpvote) {
        void sendEmailNotification({
          type: 'milestone',
          to: ownerEmail,
          idempotencyKey: `milestone:upvotes:${canonicalId}:${nextUpvotes}`,
          data: {
            productName: product.name,
            slug: getProductSlug(product),
            milestoneType: 'upvotes',
            value: nextUpvotes,
          },
        });
      }

      if (ownerEmail && !isSelfUpvote && reRankedProducts.length > 0) {
        const productWeek = product.scheduledLaunchWeek ?? getWeekNumber(product.createdAt);
        const weekBoard = reRankedProducts
          .filter((p) => !p.isSponsorOnly && (p.scheduledLaunchWeek ?? getWeekNumber(p.createdAt)) === productWeek)
          .sort(compareProductsByRank);
        const weekRank = weekBoard.findIndex((p) => p.id === canonicalId) + 1;
        if (weekRank >= 1 && weekRank <= 3) {
          const targetRank = weekRank === 1 ? 1 : 3;
          void sendEmailNotification({
            type: 'milestone',
            to: ownerEmail,
            idempotencyKey: `milestone:rank:${canonicalId}:W${productWeek}:${targetRank}`,
            data: {
              productName: product.name,
              slug: getProductSlug(product),
              milestoneType: 'rank',
              value: weekRank,
            },
          });
        }
      }
    }

    // The vote just cast belongs to the current calendar week
    setWeeklyUpvotes((prev) => {
      const week = getWeekNumber(Date.now());
      const current = prev[week] ?? {};
      const nextCount = Math.max(
        0,
        (current[product.id] ?? current[canonicalId] ?? current[bareId] ?? 0) + delta
      );
      const nextWeek: Record<string, number> = {
        ...current,
        [product.id]: nextCount,
        [canonicalId]: nextCount,
        [bareId]: nextCount,
      };
      return { ...prev, [week]: nextWeek };
    });

    // ...and the current calendar month
    setMonthlyUpvotes((prev) => {
      const month = getMonthKey(Date.now());
      const current = prev[month] ?? {};
      const nextCount = Math.max(
        0,
        (current[product.id] ?? current[canonicalId] ?? current[bareId] ?? 0) + delta
      );
      const nextMonth: Record<string, number> = {
        ...current,
        [product.id]: nextCount,
        [canonicalId]: nextCount,
        [bareId]: nextCount,
      };
      return { ...prev, [month]: nextMonth };
    });

    // 3. Background persistence to Supabase via toggleUpvote RPC / direct table fallback
    toggleUpvote(canonicalId).then((rpcResult) => {
      if (rpcResult === null) {
        // Network/RPC failure: keep optimistic state and try direct increment fallback
        incrementProductUpvotesDirect(canonicalId, delta).catch(() => {
          debouncedSyncProducts(reRankedProducts);
        });
      } else if (rpcResult !== willBeUpvoted) {
        // Reconcile state only if remote server returned a definitive opposite result
        updateUserUpvotes((prev) => {
          const synced = new Set(prev);
          if (rpcResult) {
            synced.add(product.id);
            synced.add(canonicalId);
            synced.add(bareId);
          } else {
            synced.delete(product.id);
            synced.delete(canonicalId);
            synced.delete(bareId);
          }
          return synced;
        });
      }
    }).catch(() => {
      debouncedSyncProducts(reRankedProducts);
    });
  };

  // Keep the public founder profile in sync with the name/photo used on a
  // submission. The Submit page edits a per-launch copy, so without this the
  // profile page would keep showing the old values.
  const syncCreatorProfile = async (creatorName?: string, creatorAvatar?: string) => {
    if (!user) return;
    const meta = user.user_metadata || {};
    const currentName = (meta.full_name || meta.name || '').trim();
    const currentAvatar = meta.avatar_url || meta.picture || '';
    const nextName = (creatorName || '').trim() || currentName || user.email?.split('@')[0] || '';
    let nextAvatar = creatorAvatar || currentAvatar;

    // Drafts created before the R2 upload change may still hold a base64 data
    // URL. Upload it to Cloudflare R2 and never store raw base64 in auth metadata
    // or the profiles table.
    if (nextAvatar.startsWith('data:')) {
      try {
        const blob = await (await fetch(nextAvatar)).blob();
        const file = new File([blob], 'founder-avatar.png', { type: blob.type || 'image/png' });
        const uploadedUrl = await uploadScreenshotToStorage(file, `avatar-${user.id}`);
        nextAvatar = uploadedUrl || (currentAvatar && !currentAvatar.startsWith('data:') ? currentAvatar : '');
      } catch {
        nextAvatar = currentAvatar && !currentAvatar.startsWith('data:') ? currentAvatar : '';
      }
    }

    const nameChanged = Boolean(nextName && nextName !== currentName);
    const avatarChanged = Boolean(nextAvatar && nextAvatar !== currentAvatar);
    if (!nameChanged && !avatarChanged) return;

    try {
      await supabase.auth.updateUser({
        data: {
          ...(nameChanged ? { full_name: nextName } : {}),
          ...(avatarChanged ? { avatar_url: nextAvatar } : {}),
        },
      });
    } catch (err) {
      console.warn('Could not update auth profile metadata:', err);
    }

    try {
      const payload: Record<string, unknown> = {
        id: user.id,
        email: user.email,
        updated_at: new Date().toISOString(),
      };
      if (nextName) payload.full_name = nextName;
      if (nextAvatar) payload.avatar_url = nextAvatar;
      const { error } = await supabase.from('profiles').upsert(payload, { onConflict: 'id' });
      if (error) console.warn('Could not update profiles table:', error.message);
    } catch (err) {
      console.warn('Could not update profiles table:', err);
    }
  };

  // Handle User Submission — queued under review for admin approval
  const handleConfirmSubmit = async (details: SubmitProductDetails): Promise<string | undefined> => {
    const now = Date.now();
    const subId = generateUniqueId('sub');

    const { name, tagline, url, category } = details;
    const logoUrl = details.logoUrl || getWebsiteFavicon(url);
    const targetAudience = details.targetAudience?.trim() || undefined;

    // Create a submission record with status: 'under_review'
    const newSubmission: WebsiteSubmission = {
      id: subId,
      name,
      tagline,
      url,
      logoUrl,
      screenshots: details.screenshots && details.screenshots.length > 0 ? details.screenshots.slice(0, 4) : undefined,
      demoVideoUrl: details.demoVideoUrl?.trim() || undefined,
      twitterHandle: details.twitterHandle || undefined,
      socials: details.socials && details.socials.length > 0 ? details.socials : undefined,
      creatorName: details.creatorName || undefined,
      creatorUsername: details.creatorUsername || undefined,
      creatorXHandle: details.creatorXHandle || undefined,
      creatorAvatar: details.creatorAvatar || undefined,
      creatorRole: details.creatorRole || undefined,
      category,
      backerName: details.creatorName || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Creator',
      backerEmail: user?.email,
      status: 'under_review',
      submittedAt: now,
      targetAudience,
      pricingModel: details.pricingModel || undefined,
      submittedBy: user?.id || undefined,
      offerDiscount: details.offerDiscount?.trim() || undefined,
      offerCode: details.offerCode?.trim() || undefined,
      offerUrl: details.offerUrl?.trim() || undefined,
      offerDetails: details.offerDetails?.trim() || undefined,
      description: details.description?.trim() || undefined,
      problemItSolves: details.problemItSolves?.trim() || undefined,
      solution: details.solution?.trim() || undefined,
      uniqueSellingPoint: details.uniqueSellingPoint?.trim() || undefined,
      autoRelaunch: details.autoRelaunch || undefined,
      autoRelaunchPaid: details.autoRelaunchPaid || (details.autoRelaunch ? true : undefined),
      autoRelaunchPaidAt: details.autoRelaunch ? now : undefined,
      verified: false,
      scheduledLaunchWeek: details.scheduledLaunchWeek || undefined,
      scheduledLaunchDate: details.scheduledLaunchDate || undefined,
      pendingPlan: details.pendingPlan || 'free',
      lastRelaunchedAt: details.autoRelaunch ? now : undefined,
    };

    // Clear any previous deletion record for this URL or ID so it is completely fresh
    unmarkSubmissionDeleted(url);
    unmarkSubmissionDeleted(subId);

    setSubmissions((prev) => {
      const filtered = prev.filter(
        (s) => s.id !== subId && s.url.toLowerCase().replace(/\/$/, '') !== url.toLowerCase().replace(/\/$/, '')
      );
      const updated = [newSubmission, ...filtered].sort((a, b) => (b.submittedAt ?? 0) - (a.submittedAt ?? 0));
      saveSubmissionsToStorage(updated);
      return updated;
    });
    invalidateCache('submissions_queue');

    try {
      const payload = toDbSubmission(newSubmission);
      let { error } = await supabase.from('submissions').insert(payload);
      if (error && (error.code === '23503' || String(error.message).includes('submitted_by'))) {
        const payloadNoFk = { ...payload, submitted_by: null };
        const res = await supabase.from('submissions').insert(payloadNoFk);
        error = res.error;
      }
      if (error) {
        console.warn('Initial Supabase insert note, trying fallback insert:', error.message || error);
        // Fallback with minimal standard columns in case custom columns do not exist in remote DB table
        const minimal: Record<string, unknown> = {
          id: payload.id,
          name: payload.name,
          tagline: payload.tagline,
          url: payload.url,
          category: payload.category,
          backer_name: payload.backer_name,
          status: payload.status,
          submitted_at: payload.submitted_at,
        };
        if (payload.backer_email) minimal.backer_email = payload.backer_email;
        if (payload.submitted_by) minimal.submitted_by = payload.submitted_by;
        if (payload.logo_url) {
          minimal.logo_url = payload.logo_url;
        }
        if (payload.screenshots && Array.isArray(payload.screenshots) && payload.screenshots.length > 0) {
          minimal.screenshots = payload.screenshots;
        }
        if (payload.twitter_handle) minimal.twitter_handle = payload.twitter_handle;
        if (payload.creator_name) minimal.creator_name = payload.creator_name;
        if (payload.creator_username) minimal.creator_username = payload.creator_username;
        if (payload.creator_x_handle) minimal.creator_x_handle = payload.creator_x_handle;
        if (payload.creator_avatar) minimal.creator_avatar = payload.creator_avatar;
        if (payload.creator_role) minimal.creator_role = payload.creator_role;
        if (payload.demo_video_url) minimal.demo_video_url = payload.demo_video_url;
        if (payload.socials) minimal.socials = payload.socials;
        if (payload.target_audience) minimal.target_audience = payload.target_audience;
        if (payload.pricing_model) minimal.pricing_model = payload.pricing_model;
        if (payload.description) minimal.description = payload.description;
        if (payload.problem_it_solves) minimal.problem_it_solves = payload.problem_it_solves;
        if (payload.solution) minimal.solution = payload.solution;
        if (payload.unique_selling_point) minimal.unique_selling_point = payload.unique_selling_point;
        if (payload.offer_discount) minimal.offer_discount = payload.offer_discount;
        if (payload.offer_code) minimal.offer_code = payload.offer_code;
        if (payload.offer_url) minimal.offer_url = payload.offer_url;
        if (payload.offer_details) minimal.offer_details = payload.offer_details;
        if (payload.scheduled_launch_week) minimal.scheduled_launch_week = payload.scheduled_launch_week;
        if (payload.scheduled_launch_date) minimal.scheduled_launch_date = payload.scheduled_launch_date;
        if (payload.pending_plan) minimal.pending_plan = payload.pending_plan;
        const { error: fallbackErr } = await supabase.from('submissions').insert(minimal);
        if (fallbackErr) {
          console.error('Fallback Supabase submission insert failed:', fallbackErr.message || fallbackErr);
          throw fallbackErr;
        }
      }
    } catch (err) {
      setSubmissions((prev) => {
        const rolledBack = prev.filter((s) => s.id !== subId);
        saveSubmissionsToStorage(rolledBack);
        return rolledBack;
      });
      console.error('Error syncing submission to remote DB:', err);
      throw err;
    }

    // The founder name/photo edited on the Submit page should become the
    // account's public profile values too.
    await syncCreatorProfile(details.creatorName, details.creatorAvatar);

    // Notify admin via Telegram Bot (free, instant, uses 0 email quota)
    void notifyTelegramNewSubmission(subId);

    // Notify submitter that their product is in the review queue
    void sendEmailNotification({
      type: 'submission_received',
      to: newSubmission.backerEmail,
      idempotencyKey: `submission_received:${subId}`,
      data: {
        productName: newSubmission.name,
        isVerified: Boolean(newSubmission.verified),
        scheduledWeekLabel: newSubmission.scheduledLaunchWeek
          ? `Week ${newSubmission.scheduledLaunchWeek}`
          : undefined,
      },
    });

    return subId;
  };

  // Admin Acceptance Pipeline: publishes a submission as its live listing, exactly once.
  const handleAcceptSubmission = async (sub: WebsiteSubmission) => {
    // Ensure full submission details (including screenshots) are available if missing from memory
    let fullSub = sub;
    if (!fullSub.screenshots || fullSub.screenshots.length === 0) {
      try {
        const loaded = await loadSubmissionById(sub.id, true);
        if (loaded?.screenshots && loaded.screenshots.length > 0) {
          fullSub = { ...fullSub, screenshots: loaded.screenshots };
        }
      } catch { }
    }

    // 1. Mark the submission approved (queue + Supabase)
    const reviewedAt = Date.now();
    const approvedSub: WebsiteSubmission = { ...fullSub, status: 'approved', reviewedAt };

    setSubmissions((prev) => {
      const updated = prev.map((s) => (s.id === sub.id ? approvedSub : s));
      saveSubmissionsToStorage(updated);
      return updated;
    });
    invalidateCache('submissions_queue');
    invalidateCache('products_list');

    try {
      await supabase.from('submissions').update({ status: 'approved', reviewed_at: reviewedAt }).eq('id', sub.id);
    } catch { }

    // 2. Publish the listing at its deterministic id. The id alone decides create
    //    vs. refresh — no URL matching, no reconciliation against submissions.
    const listingId = publishedProductId(sub.id);
    let productToSync: Product | null = null;

    setProducts((prev) => {
      const existing = prev.find((p) => p.id === listingId);
      const fresh = submissionToProduct(approvedSub, existing?.rank ?? prev.length + 1);

      const nextProducts = existing
        ? prev.map((p) =>
          p.id === listingId
            ? {
              ...fresh,
              submittedBy: fresh.submittedBy || p.submittedBy || approvedSub.submittedBy,
              screenshots: (fresh.screenshots && fresh.screenshots.length > 0)
                ? fresh.screenshots
                : (p.screenshots && p.screenshots.length > 0 ? p.screenshots : undefined),
              // A republish must never reset engagement or the creation date.
              rank: p.rank,
              previousRank: p.previousRank ?? p.rank,
              upvotes: p.upvotes,
              clicks: p.clicks,
              createdAt: fresh.createdAt || p.createdAt,
              scheduledLaunchWeek: fresh.scheduledLaunchWeek ?? p.scheduledLaunchWeek,
              scheduledLaunchDate: fresh.scheduledLaunchDate ?? p.scheduledLaunchDate,
            }
            : p
        )
        : [...prev, fresh].map((p, idx) => ({ ...p, rank: idx + 1 }));

      productToSync = nextProducts.find((p) => p.id === listingId) ?? fresh;

      debouncedSyncProducts(nextProducts);
      saveAllProducts(nextProducts).catch(() => { });
      try {
        localStorage.setItem('topsaas_products_cache_v2', JSON.stringify(nextProducts));
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(nextProducts));
      } catch { }
      return nextProducts;
    });

    setLiveFeed((prev) =>
      [{ id: `listing-${Date.now()}`, productId: productToSync?.id || listingId, name: sub.name, kind: 'listing', time: Date.now() }, ...prev].slice(0, 14)
    );

    if (productToSync) {
      try {
        await insertProductDirect(productToSync);
      } catch { }
    }

    // Notify submitter that their listing is approved (and scheduled or live)
    if (fullSub.backerEmail) {
      const slug = getProductSlug(productToSync || { id: listingId, name: fullSub.name });
      void sendEmailNotification({
        type: 'submission_approved',
        to: fullSub.backerEmail,
        idempotencyKey: `submission_approved:${sub.id}`,
        data: {
          productName: fullSub.name,
          slug,
          isVerified: Boolean(productToSync?.verified ?? fullSub.verified),
          scheduledLaunchWeek: productToSync?.scheduledLaunchWeek ?? fullSub.scheduledLaunchWeek,
          scheduledLaunchDate: productToSync?.scheduledLaunchDate ?? fullSub.scheduledLaunchDate,
        },
      });
    }
  };

  // Admin Reject Pipeline
  const handleRejectSubmission = async (submissionId: string, reason?: string) => {
    const targetSub = submissions.find((s) => s.id === submissionId);
    const reviewedAt = Date.now();
    const rejectionReason = reason || 'Did not meet current directory guidelines';
    invalidateCache('submissions_queue');
    setSubmissions((prev) =>
      prev.map((s) =>
        s.id === submissionId ? { ...s, status: 'rejected', reviewedAt, rejectionReason } : s
      )
    );
    try {
      await supabase.from('submissions').update({ status: 'rejected', reviewed_at: reviewedAt, rejection_reason: rejectionReason }).eq('id', submissionId);
    } catch { }

    if (targetSub?.backerEmail) {
      void sendEmailNotification({
        type: 'submission_rejected',
        to: targetSub.backerEmail,
        idempotencyKey: `submission_rejected:${submissionId}:${reviewedAt}`,
        data: {
          productName: targetSub.name,
          reason: rejectionReason,
        },
      });
    }
  };

  // Admin Delete Permanent
  const handleDeleteSubmission = async (submissionId: string) => {
    const targetSub = submissions.find((s) => s.id === submissionId);
    markSubmissionDeleted(submissionId);
    invalidateCache('submissions_queue');
    invalidateCache('products_list');
    if (targetSub) {
      markSubmissionDeleted(targetSub.url);
      markSubmissionDeleted(targetSub.url.toLowerCase().replace(/\/$/, ''));
    }
    setSubmissions((prev) => {
      const updated = prev.filter((s) => {
        if (s.id === submissionId) return false;
        if (targetSub && s.url.toLowerCase().replace(/\/$/, '') === targetSub.url.toLowerCase().replace(/\/$/, '')) {
          return false;
        }
        return true;
      });
      saveSubmissionsToStorage(updated);
      return updated;
    });

    try {
      await supabase.from('submissions').delete().eq('id', submissionId);
      if (targetSub) {
        // Still sweep duplicate submissions that share this URL (moderation cleanup).
        await supabase.from('submissions').delete().eq('url', targetSub.url);
        // The listing id is deterministic — no need to hunt for it by URL.
        await supabase.from('products').delete().eq('id', publishedProductId(submissionId));
      }
    } catch (err) {
      console.error('Error deleting submission from DB:', err);
    }
  };

  // Admin Update Submission Details (and sync live Product if already approved)
  const handleUpdateSubmission = async (updated: WebsiteSubmission) => {
    invalidateCache('submissions_queue');
    setSubmissions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    try {
      await supabase.from('submissions').update(toDbSubmission(updated)).eq('id', updated.id);
    } catch { }

    if (updated.status === 'approved') {
      const targetProdId = publishedProductId(updated.id);
      const existingProduct = products.find((p) => p.id === targetProdId);
      if (existingProduct) {
        const syncedProduct: Product = {
          ...existingProduct,
          name: updated.name,
          tagline: updated.tagline,
          url: updated.url,
          category: updated.category,
          logoUrl: updated.logoUrl || existingProduct.logoUrl,
          screenshots: updated.screenshots,
          demoVideoUrl: updated.demoVideoUrl,
          twitterHandle: updated.twitterHandle,
          socials: updated.socials,
          creatorName: updated.creatorName,
          creatorRole: updated.creatorRole,
          creatorXHandle: updated.creatorXHandle,
          creatorAvatar: updated.creatorAvatar,
          description: updated.description,
          problemItSolves: updated.problemItSolves,
          solution: updated.solution,
          uniqueSellingPoint: updated.uniqueSellingPoint,
          targetAudience: updated.targetAudience,
          pricingModel: updated.pricingModel,
          offerDiscount: updated.offerDiscount,
          offerCode: updated.offerCode,
          offerUrl: updated.offerUrl,
          offerDetails: updated.offerDetails,
          updatedAt: Date.now(),
        };
        handleUpdateProduct(syncedProduct);
      }
    }
  };

  // Admin Restore Submission to Queue
  const handleRestoreSubmission = async (submissionId: string) => {
    setSubmissions((prev) =>
      prev.map((s) => (s.id === submissionId ? { ...s, status: 'under_review' } : s))
    );
    try {
      await supabase.from('submissions').update({ status: 'under_review', reviewed_at: null }).eq('id', submissionId);
    } catch { }
  };

  // Seed sample submissions for testing
  const handleSeedSampleSubmissions = async () => {
    setSubmissions(INITIAL_SUBMISSIONS);
    playSound('click', soundEnabled);
    try {
      await supabase.from('submissions').upsert(
        INITIAL_SUBMISSIONS.map(toDbSubmission),
        { onConflict: 'id' }
      );
    } catch { }
  };

  // Track click on a website (optimistic UI + live traffic feed + sponsor clicks).
  // Product DB clicks (`products.clicks` + `click_events`) are recorded once server-side
  // by `/r`, and the Revstats `outbound_click` goal is emitted once in `trackOutboundClick()`.
  const handleTrackClick = (productId: string, _url: string) => {
    const now = Date.now();

    // Sponsor cards use sponsor ids (spn_...). Their clicks are tracked on the
    // sponsors table, never on a product row.
    const sponsor = sponsors.find((s) => s.id === productId);
    if (sponsor) {
      incrementSponsorClicks(sponsor.id).catch(() => { });
      setSponsors((prev) =>
        prev.map((s) => (s.id === sponsor.id ? { ...s, clicks: (s.clicks || 0) + 1 } : s))
      );
    } else {
      // Optimistically update local UI state; `/r` persists the click once to Supabase.
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== productId) return p;
          return { ...p, clicks: (p.clicks || 0) + 1, updatedAt: now };
        })
      );
    }

    const last = lastClickFeedRef.current[productId] || 0;
    if (now - last < 60_000) return;
    lastClickFeedRef.current[productId] = now;
    const targetName = sponsor?.name || products.find((p) => p.id === productId)?.name;
    if (!targetName) return;
    setLiveFeed((prev) =>
      [{ id: `visit-${now}`, productId, name: targetName, kind: 'visit', time: now }, ...prev].slice(0, 14)
    );
  };

  // Update a single product in state and database. Sponsorship is separate and
  // must never be written through a product update.
  const handleUpdateProduct = (updatedProduct: Product) => {
    updateProductDirect(updatedProduct).catch(() => { });
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === updatedProduct.id);
      const next = exists
        ? prev.map((p) => (p.id === updatedProduct.id ? updatedProduct : p))
        : [...prev, updatedProduct];
      try {
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(next));
        localStorage.setItem('topsaas_products_cache_v2', JSON.stringify(next));
      } catch { }
      return next;
    });
  };

  // Activate a sponsor placement (7-day free trial or 1mo / 3mo / 1yr paid).
  // The sponsor is stored in its own table and is never added to products.
  const handleActivateSponsorTrial = async (
    draft: SponsorDraft,
    tier: 'trial' | 'paid' | '1mo' | '3mo' | '1yr',
    email?: string
  ) => {
    let durationDays = 30;
    if (tier === 'trial') durationDays = 7;
    else if (tier === '1mo' || tier === 'paid') durationDays = 30;
    else if (tier === '3mo') durationDays = 90;
    else if (tier === '1yr') durationDays = 365;

    const now = Date.now();
    const expiresAt = now + durationDays * 86400 * 1000;
    const contactEmail = email || draft.contactEmail || (user ? user.email : undefined);

    const created = await createSponsor({
      ...draft,
      tier,
      status: 'active',
      startedAt: now,
      expiresAt,
      contactEmail,
      source: draft.source || (tier === 'trial' ? 'trial' : 'whop'),
    });

    if (created) {
      setSponsors((prev) => {
        const exists = prev.some((s) => s.id === created.id);
        return exists ? prev.map((s) => (s.id === created.id ? created : s)) : [...prev, created];
      });
    }
  };

  // ── Sponsor admin handlers (dedicated sponsors table) ──
  const handleCreateSponsor = async (draft: SponsorDraft) => {
    const created = await createSponsor(draft);
    if (created) {
      setSponsors((prev) => {
        const exists = prev.some((s) => s.id === created.id);
        return exists ? prev.map((s) => (s.id === created.id ? created : s)) : [...prev, created];
      });
      if (created.contactEmail && created.status === 'active') {
        const durationDays = Math.max(1, Math.round((created.expiresAt - created.startedAt) / 86400000));
        void sendEmailNotification({
          type: 'sponsor_live',
          to: created.contactEmail,
          idempotencyKey: `sponsor_live:${created.id}`,
          data: {
            productName: created.name,
            durationDays,
          },
        });
      }
    }
  };

  const handleUpdateSponsor = async (sponsor: Sponsor) => {
    setSponsors((prev) => prev.map((s) => (s.id === sponsor.id ? sponsor : s)));
    await updateSponsor(sponsor);
  };

  const handleEndSponsor = async (sponsorId: string) => {
    setSponsors((prev) =>
      prev.map((s) => (s.id === sponsorId ? { ...s, status: 'ended' } : s))
    );
    await endSponsor(sponsorId);
  };

  const handlePauseSponsor = async (sponsorId: string) => {
    const updated = await toggleSponsorPause(sponsorId);
    if (updated) {
      setSponsors((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    }
  };

  // Activate featured spot in directory listing (above the product cards)
  const handleActivateFeatured = async (
    product: Product,
    durationDays: number = 7,
    email?: string
  ) => {
    // 1. Remove any sponsor placement for this product so it never appears in
    //    the side rails at the same time as the featured spot.
    await endSponsorsForProduct(product.id);
    setSponsors((prev) =>
      prev.map((s) =>
        s.productId === product.id || s.id === product.id ? { ...s, status: 'ended' } : s
      )
    );

    // 2. Add product to featuredProductIds (placed first in priority order)
    const nextFeaturedIds = [product.id, ...featuredProductIds.filter((id) => id !== product.id)];
    await handleSetFeaturedProducts(nextFeaturedIds, 'active');

    // 3. Ensure placement is Top (above #1 card)
    await handleSetProductFeaturedPosition(product.id, 0);
    setFeaturedPositionState(0);
    await setFeaturedPosition(0);

    // 4. Update product state so isSponsored is strictly false
    const updatedProduct: Product = {
      ...product,
      isSponsored: false,
      sponsorTier: undefined,
      sponsorExpiresAt: undefined,
    };
    handleUpdateProduct(updatedProduct);
  };

  // Rent the side rail sponsor ad card
  const openRentSpotlight = () => {
    playSound('click', soundEnabled);
    setFeaturedModalMode('sponsor');
    if (!user) {
      setIsSignInModalOpen(true);
    } else {
      setIsFeaturedSpotModalOpen(true);
    }
  };

  // Delist a product — permanently removes it from live directory and DB
  const handleDelistProduct = async (productId: string) => {
    const targetProduct = products.find((p) => p.id === productId);
    const rawDelistId = productId.replace(/^prod-/, '');
    markSubmissionDeleted(productId);
    markSubmissionDeleted(rawDelistId);
    if (targetProduct?.url) {
      markSubmissionDeleted(targetProduct.url);
      markSubmissionDeleted(targetProduct.url.toLowerCase().replace(/\/$/, ''));
    }
    invalidateCache('product');
    invalidateCache('submissions');

    // Any sponsor placement linked to this listing ends with it.
    await endSponsorsForProduct(productId);
    setSponsors((prev) =>
      prev.map((s) =>
        s.productId === productId || s.id === productId ? { ...s, status: 'ended' } : s
      )
    );

    setProducts((prev) => {
      const updated = prev
        .filter((p) => p.id !== productId)
        .map((p, idx) => ({
          ...p,
          rank: idx + 1,
        }));
      try {
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(updated));
        localStorage.setItem('topsaas_products_cache_v2', JSON.stringify(updated));
      } catch { }
      cacheProductsSnapshot(updated);
      saveProductRanksDirect(updated).catch(() => { });
      return updated;
    });

    if (featuredProductId === productId || featuredProductIds.includes(productId)) {
      const nextIds = featuredProductIds.filter((id) => id !== productId);
      handleSetFeaturedProducts(nextIds, nextIds.length === 0 ? 'default' : 'active');
    }

    try {
      const rawId = productId.replace(/^prod-/, '');
      setSubmissions((prev) => {
        const updated = prev.filter(
          (s) =>
            s.id !== productId &&
            s.id !== rawId &&
            (!targetProduct?.url || s.url.toLowerCase().replace(/\/$/, '') !== targetProduct.url.toLowerCase().replace(/\/$/, ''))
        );
        saveSubmissionsToStorage(updated);
        return updated;
      });
      await Promise.allSettled([
        supabase.from('products').delete().eq('id', productId),
        supabase.from('products').delete().eq('id', `prod-${rawId}`),
        supabase.from('products').delete().eq('id', rawId),
        supabase.from('submissions').delete().eq('id', productId),
        supabase.from('submissions').delete().eq('id', rawId),
        targetProduct?.name ? supabase.from('submissions').delete().ilike('name', targetProduct.name.trim()) : Promise.resolve(),
        supabase.from('upvotes').delete().eq('product_id', productId),
        supabase.from('upvotes').delete().eq('product_id', rawId),
        supabase.from('comments').delete().eq('product_id', productId),
        supabase.from('comments').delete().eq('product_id', rawId),
        supabase.from('sponsors').delete().eq('product_id', productId),
        supabase.from('sponsors').delete().eq('product_id', rawId),
      ]);
    } catch (err) {
      console.warn('Note deleting product from DB:', err);
    }
  };

  // Toggle verified badge status for any website / product / submission
  const handleToggleVerifiedProduct = async (targetId: string, verified: boolean) => {
    playSound('click', soundEnabled);
    const rawId = targetId.replace(/^prod-/, '');
    const candidateIds = Array.from(new Set([targetId, rawId, `prod-${rawId}`]));

    invalidateCache('product');
    invalidateCache('submissions');

    setProducts((prev) => {
      const updated = prev.map((p) => (candidateIds.includes(p.id) ? { ...p, verified } : p));
      try {
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(updated));
        localStorage.setItem('topsaas_products_cache_v2', JSON.stringify(updated));
      } catch { }
      cacheProductsSnapshot(updated);
      return updated;
    });

    setSubmissions((prev) => {
      const updated = prev.map((s) => (candidateIds.includes(s.id) ? { ...s, verified } : s));
      saveSubmissionsToStorage(updated);
      return updated;
    });

    try {
      await Promise.allSettled([
        supabase.from('products').update({ verified }).in('id', candidateIds),
        supabase.from('submissions').update({ verified }).in('id', candidateIds),
      ]);
    } catch (err) {
      console.error('Error toggling product verified status:', err);
    }
  };

  // Toggle Auto-Relaunch status on or off for any product / submission
  const handleToggleAutoRelaunch = async (targetId: string, enabled: boolean) => {
    playSound('click', soundEnabled);
    const rawId = targetId.replace(/^prod-/, '');
    const candidateIds = Array.from(new Set([targetId, rawId, `prod-${rawId}`]));
    const now = Date.now();

    // Turning relaunch off must also clear the relaunch markers, otherwise the
    // listing keeps its relaunch badge and stays in the current launch round.
    const applyRelaunch = <T extends { autoRelaunch?: boolean; autoRelaunchPaid?: boolean; isRelaunched?: boolean; lastRelaunchedAt?: number; relaunchWeeks?: number[] }>(item: T): T =>
      enabled
        ? { ...item, autoRelaunch: true, autoRelaunchPaid: true, isRelaunched: true, lastRelaunchedAt: now }
        : { ...item, autoRelaunch: false, autoRelaunchPaid: false, isRelaunched: false, lastRelaunchedAt: undefined, relaunchWeeks: undefined };

    invalidateCache('product');
    invalidateCache('submissions');

    setProducts((prev) => {
      const updated = prev.map((p) => (candidateIds.includes(p.id) ? applyRelaunch(p) : p));
      try {
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(updated));
        localStorage.setItem('topsaas_products_cache_v2', JSON.stringify(updated));
      } catch { }
      cacheProductsSnapshot(updated);
      return updated;
    });

    setSubmissions((prev) => {
      const updated = prev.map((s) => (candidateIds.includes(s.id) ? applyRelaunch(s) : s));
      saveSubmissionsToStorage(updated);
      return updated;
    });

    const relaunchMarkers = enabled
      ? { is_relaunched: true, last_relaunched_at: now }
      : { is_relaunched: false, last_relaunched_at: null, relaunch_weeks: null };
    const submissionPayload = { auto_relaunch: enabled, auto_relaunch_paid: enabled, ...relaunchMarkers };
    const productPayload = {
      auto_relaunch: enabled,
      auto_relaunch_paid: enabled,
      auto_relaunch_paid_at: enabled ? now : null,
      ...relaunchMarkers,
    };

    try {
      await Promise.allSettled([
        supabase.from('submissions').update(submissionPayload).in('id', candidateIds),
        (async () => {
          const { error } = await supabase.from('products').update(productPayload).in('id', candidateIds);
          if (error) {
            // Older products schemas lack auto_relaunch_paid columns. Still save the core toggle.
            await supabase.from('products').update({ auto_relaunch: enabled, ...relaunchMarkers }).in('id', candidateIds);
          }
        })(),
      ]);
    } catch (err) {
      console.error('Error toggling auto relaunch status:', err);
    }
  };

  const handleUpdatePaidOrderStatus = async (orderId: string, status: 'active' | 'paused' | 'ended') => {
    setPaidOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status, updatedAt: Date.now() } : o))
    );
    await updatePaidOrderStatus(orderId, status);
  };

  const handleDeletePaidOrder = async (orderId: string) => {
    setPaidOrders((prev) => prev.filter((o) => o.id !== orderId));
    await deletePaidOrder(orderId);
  };

  // Manually assign a product to a specific rank (1-based) and immediately persist
  const handleAssignRank = (productId: string, newRank: number) => {
    setProducts((prev) => {
      const clampedRank = Math.max(1, Math.min(newRank, prev.length));
      const target = prev.find((p) => p.id === productId);
      if (!target) return prev;

      // Sort by current rank, then move the target product to the desired position
      const sorted = [...prev].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
      const withoutTarget = sorted.filter((p) => p.id !== productId);
      const insertIndex = Math.max(0, Math.min(clampedRank - 1, withoutTarget.length));
      withoutTarget.splice(insertIndex, 0, target);

      // Reassign all ranks sequentially
      const ranked = withoutTarget.map((p, idx) => ({
        ...p,
        previousRank: p.rank !== (idx + 1) ? (p.rank ?? (idx + 1)) : p.previousRank,
        rank: idx + 1,
      }));

      // Immediately sync to both localStorage and Supabase
      try {
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(ranked));
        localStorage.setItem('topsaas_products_cache_v2', JSON.stringify(ranked));
      } catch { }
      saveProductRanksDirect(ranked).catch(() => { });

      return ranked;
    });
  };

  // Automatically re-rank all products sequentially based on current community upvotes & comments
  const handleAutoRankByUpvotes = () => {
    setProducts((prev) => {
      const sorted = [...prev].sort(compareProductsByRank);
      const ranked = sorted.map((p, idx) => ({
        ...p,
        previousRank: p.rank !== (idx + 1) ? (p.rank ?? (idx + 1)) : p.previousRank,
        rank: idx + 1,
      }));
      try {
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(ranked));
        localStorage.setItem('topsaas_products_cache_v2', JSON.stringify(ranked));
      } catch { }
      saveProductRanksDirect(ranked).catch(() => { });
      return ranked;
    });
  };

  // Reset directory — clears all products
  const handleResetBoard = () => {
    if (window.confirm('Clear all products from the directory?')) {
      setProducts([]);
      playSound('click', soundEnabled);
    }
  };

  // Admin: set multiple products as featured, or change mode ('active' | 'default' | 'empty')
  const handleSetFeaturedProducts = async (
    ids: string[],
    mode: 'active' | 'default' | 'empty' = 'active'
  ) => {
    setFeaturedProductIds(ids);
    const primary = ids.length > 0 ? ids[0] : (mode === 'empty' ? 'empty' : null);
    setFeaturedProductId(primary);
    setFeaturedExpiresAt(null);
    playSound('click', soundEnabled);
    await setGlobalFeaturedProducts(ids, mode);
  };

  // Admin: set any product as the featured product (backwards-compatible wrapper)
  const handleSetFeatured = (productId: string | null) => {
    if (!productId || productId === 'default') {
      handleSetFeaturedProducts([], 'default');
    } else if (productId === 'empty') {
      handleSetFeaturedProducts([], 'empty');
    } else {
      const nextIds = [productId, ...featuredProductIds.filter((id) => id !== productId)];
      handleSetFeaturedProducts(nextIds, 'active');
    }
  };

  // Save full products order to local storage and remote DB
  const handleSaveProductsOrder = async () => {
    try {
      const sorted = [...products].sort((a, b) => (a.rank ?? 9999) - (b.rank ?? 9999));
      const reNumbered = sorted.map((p, idx) => ({ ...p, rank: idx + 1, previousRank: p.rank ?? (idx + 1) }));
      setProducts(reNumbered);
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(reNumbered));
      localStorage.setItem('topsaas_products_cache_v2', JSON.stringify(reNumbered));
      await saveProductRanksDirect(reNumbered);
    } catch (err) {
      console.error('Error saving products order:', err);
    }
  };

  const isDefaultBannerId = (id: string) => id === 'default' || id.startsWith('default_banner_');

  const isDefaultFeatured = featuredProductId === null || featuredProductId === 'default';
  const isEmptyFeatured = featuredProductId === '' || featuredProductId === 'empty';
  const isFeaturedExpired = Boolean(featuredExpiresAt && Date.now() > featuredExpiresAt);

  type FeaturedFeedItem =
    | { kind: 'product'; id: string; product: Product }
    | { kind: 'banner'; id: string };

  // Resolved list of all active (non-expired) featured items (products + default banners) in order
  const resolvedFeaturedItems: FeaturedFeedItem[] = (() => {
    if (isEmptyFeatured || isFeaturedExpired) return [];
    const ids = featuredProductIds.length > 0
      ? featuredProductIds
      : (featuredProductId && !isDefaultFeatured ? [featuredProductId] : []);
    return ids
      .map((id): FeaturedFeedItem | null => {
        if (isDefaultBannerId(id)) {
          return { kind: 'banner', id };
        }
        const p = products.find((prod) => prod.id === id);
        const resolved = p || (() => {
          const sub = submissions.find((s) => s.id === id);
          return sub ? submissionToProduct(sub, 1) : undefined;
        })();
        if (!resolved) return null;
        if (resolved.sponsorExpiresAt && Date.now() > resolved.sponsorExpiresAt) return null;
        return { kind: 'product', id: resolved.id, product: { ...resolved, featured: true } };
      })
      .filter((item): item is FeaturedFeedItem => item !== null);
  })();

  const featuredProducts: Product[] = resolvedFeaturedItems
    .filter((item): item is { kind: 'product'; id: string; product: Product } => item.kind === 'product')
    .map((item) => item.product);

  const explicitFeaturedProduct = featuredProducts[0] || null;

  // Only submitted directory products whose scheduled launch has started belong in the public leaderboard/directory
  const isProductLaunched = (p: Product, now = Date.now()): boolean => {
    if (p.scheduledLaunchWeek != null) {
      return getWeekByNumber(Number(p.scheduledLaunchWeek)).start <= now;
    }
    if (p.scheduledLaunchDate != null) {
      return Number(p.scheduledLaunchDate) <= now;
    }
    if (p.createdAt && Number(p.createdAt) > now) {
      return false;
    }
    return true;
  };
  const directoryProducts = products.filter((p) => !isSponsorOnlyProduct(p) && isProductLaunched(p));
  const sortedByRankProducts = [...directoryProducts].sort(compareProductsByRank);
  const topProduct = explicitFeaturedProduct || sortedByRankProducts[0] || null;

  const activeFeaturedIdSet = new Set(featuredProducts.map((item) => item.id));
  if (
    saasIdeasFeaturedProductId &&
    saasIdeasFeaturedProductId !== 'default' &&
    saasIdeasFeaturedProductId !== 'empty'
  ) {
    activeFeaturedIdSet.add(saasIdeasFeaturedProductId);
  }
  const activeSponsorProductIdSet = new Set(
    sponsors
      .filter((s) => isLiveSponsor(s))
      .map((s) => s.productId || s.id)
      .filter(Boolean)
  );

  // Products belonging to paid subscribers (Verified Launch, paid relaunch,
  // featured spotlight or active paid sponsor placement). Search suggestions
  // always surface these ahead of free listings.
  const paidSubscriberProductIds = new Set<string>();
  for (const p of directoryProducts) {
    if (
      p.verified ||
      p.autoRelaunchPaid ||
      p.autoRelaunch ||
      p.isSponsored ||
      (p.sponsorTier && p.sponsorTier !== 'none' && p.sponsorTier !== 'trial') ||
      activeFeaturedIdSet.has(p.id) ||
      activeSponsorProductIdSet.has(p.id)
    ) {
      paidSubscriberProductIds.add(p.id);
    }
  }
  for (const sponsor of sponsors) {
    if (
      sponsor.tier !== 'none' &&
      sponsor.tier !== 'trial' &&
      sponsor.status !== 'ended'
    ) {
      if (sponsor.productId) paidSubscriberProductIds.add(sponsor.productId);
      paidSubscriberProductIds.add(sponsor.id);
    }
  }
  for (const sub of submissions) {
    if (sub.verified || sub.autoRelaunchPaid) {
      const publishedId = publishedProductId(sub.id);
      if (publishedId) paidSubscriberProductIds.add(publishedId);
      paidSubscriberProductIds.add(sub.id);
    }
  }

  // Compute isUserOwned and active featured/sponsored flags dynamically
  const markOwnership = (p: Product) => ({
    ...p,
    featured: Boolean(p.featured || activeFeaturedIdSet.has(p.id)),
    isSponsored: Boolean(p.isSponsored || activeSponsorProductIdSet.has(p.id)),
    isUserOwned: !!(
      (user && p.submittedBy && p.submittedBy === user.id) ||
      (myProductId && p.id === myProductId) ||
      p.isUserOwned
    ),
  });
  const topThreeProducts = sortedByRankProducts.slice(0, 3).map((p, idx) => ({
    ...markOwnership(p),
    rank: idx + 1,
  }));

  const pendingReviewCount = submissions.filter((s) => s.status === 'under_review').length;

  // Derived directory stats for the public homepage
  const newestListings = [...directoryProducts].sort((a, b) => b.createdAt - a.createdAt).slice(0, 9);

  // Load comments from Supabase once on mount and derive per-product counts
  useEffect(() => {
    fetchComments().then((all) => {
      setComments(all);
      const counts: Record<string, number> = {};
      for (const c of all) {
        counts[c.productId] = (counts[c.productId] ?? 0) + 1;
      }
      setCommentCounts(counts);
    });
  }, []);

  // Post a comment (optimistic locally, persisted to Supabase when available)
  const handleAddComment = (
    productId: string,
    content: string,
    userName: string,
    userEmail?: string,
    userAvatar?: string
  ) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    const comment: Comment = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      productId,
      userName: userName.trim() || 'Anonymous',
      userEmail,
      userAvatar,
      content: trimmed,
      createdAt: Date.now(),
    };
    setComments((prev) => [...prev, comment]);
    setCommentCounts((prev) => ({ ...prev, [productId]: (prev[productId] ?? 0) + 1 }));
    addComment({ productId, userName: comment.userName, userEmail, userAvatar, content: trimmed }).then((saved) => {
      if (saved) {
        setComments((prev) => prev.map((c) => (c.id === comment.id ? saved : c)));
      }
    });

    // Notify product owner of the new comment (skip if owner commented on their own product)
    const targetProduct = products.find((p) => p.id === productId);
    const matchingSub = submissions.find((s) => publishedProductId(s.id) === productId || s.id === productId);
    const ownerEmail = matchingSub?.backerEmail || targetProduct?.sponsorContactEmail;
    if (ownerEmail && (!userEmail || ownerEmail.toLowerCase() !== userEmail.toLowerCase())) {
      void sendEmailNotification({
        type: 'new_comment',
        to: ownerEmail,
        idempotencyKey: `new_comment:${productId}:${comment.createdAt}`,
        data: {
          productName: targetProduct?.name || matchingSub?.name || 'Your product',
          slug: targetProduct ? getProductSlug(targetProduct) : productId,
          commenterName: comment.userName,
          commentSnippet: trimmed,
        },
      });
    }
  };

  // Seed the traffic rail from stored products once data is loaded
  useEffect(() => {
    if (!productsLoaded || products.length === 0) return;
    setLiveFeed((prev) => {
      if (prev.length > 0) return prev;
      const seeded = [...products]
        .filter((p) => (p.clicks ?? 0) > 0)
        .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
        .slice(0, 8)
        .map((p) => ({
          id: `seed-${p.id}`,
          productId: p.id,
          name: p.name,
          kind: 'visit' as const,
          time: p.updatedAt ?? Date.now(),
        }));
      return seeded;
    });
  }, [productsLoaded, products.length]);
  // Count matching products for a category, handling comma-separated categories (e.g. "Developer Tools, SaaS & Indie")
  const getCategoryProductCount = React.useCallback(
    (cat: Category, list: Product[]): number => {
      if (cat === 'All') return list.length;
      const target = cat.trim().toLowerCase();
      return list.filter((p) => {
        if (!p.category) return false;
        if (p.category.trim().toLowerCase() === target) return true;
        const parts = p.category.split(',').map((c) => c.trim().toLowerCase());
        return parts.includes(target);
      }).length;
    },
    []
  );

  const directoryCategories = React.useMemo(() => {
    const seen = new Set<string>();
    const cats: string[] = [];
    for (const p of directoryProducts) {
      if (p.category) {
        const parts = p.category.split(',').map((c) => c.trim()).filter(Boolean);
        for (const cat of parts) {
          if (!seen.has(cat)) {
            seen.add(cat);
            cats.push(cat);
          }
        }
      }
    }
    if (cats.length > 0) {
      try {
        localStorage.setItem('topsaas_directory_categories_v1', JSON.stringify(cats));
      } catch { }
      return cats;
    }
    // Fallback on initial cold load before network request finishes
    try {
      const cached = localStorage.getItem('topsaas_directory_categories_v1');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch { }
    return [
      'Developer Tools',
      'SaaS & Indie',
      'Productivity',
      'Marketing & SEO',
      'AI Tools',
      'HR & Hiring',
      'Design & UI',
    ];
  }, [directoryProducts]);

  // Helper to determine if a product belongs to a launch week round
  const isProductInLaunchRound = useCallback((p: Product, week: WeekInfo): boolean => {
    // 1. Explicit scheduled launch week
    if (p.scheduledLaunchWeek != null) {
      const schedWeek = Number(p.scheduledLaunchWeek);
      if (schedWeek === week.weekNumber) return true;
      // Scheduled for a future week round - must never appear in earlier rounds
      if (schedWeek > week.weekNumber) return false;
    } else {
      if (isInWeek(p.createdAt, week)) return true;
    }

    // 2. Auto weekly relaunch (only on or after initial launch week)
    const initialWeek = p.scheduledLaunchWeek != null ? Number(p.scheduledLaunchWeek) : getWeekNumber(p.createdAt);
    if (p.autoRelaunch && week.weekNumber >= initialWeek) return true;

    // 3. Explicit relaunch weeks array
    if (p.relaunchWeeks && week.weekNumber && p.relaunchWeeks.map(Number).includes(week.weekNumber)) return true;

    // 4. Last relaunched timestamp
    if (p.lastRelaunchedAt && isInWeek(p.lastRelaunchedAt, week)) return true;

    return false;
  }, []);

  // Weekly launch rounds: scope products to the selected week, upvote-ranked
  const weekScopedProducts = selectedWeek
    ? directoryProducts.filter((p) => isProductInLaunchRound(p, selectedWeek))
    : directoryProducts;

  // Helper to determine if a product has an active deal/discount/promo code
  const isProductDeal = (p: Product) =>
    Boolean(
      (p.offerDiscount && p.offerDiscount.trim().length > 0) ||
      (p.offerCode && p.offerCode.trim().length > 0) ||
      (p.offerDetails && p.offerDetails.trim().length > 0)
    );

  // Total exclusive deals across all live products
  const totalDealsCount = React.useMemo(() => {
    return directoryProducts.filter(isProductDeal).length;
  }, [directoryProducts]);

  // Filter products by category, search query, and deals filter.
  // Weekly view ranks by engagement earned that week; All Time uses cumulative engagement.
  const weekComparator = selectedWeek
    ? compareProductsForWeek(selectedWeek)
    : compareProductsByRank;
  const filteredProducts = weekScopedProducts
    .filter((p) => {
      const productCats = p.category ? p.category.split(',').map((c) => c.trim().toLowerCase()) : [];
      const matchesCat =
        selectedCategory === 'All' ||
        p.category === selectedCategory ||
        productCats.includes(selectedCategory.toLowerCase());
      const query = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !query ||
        p.name.toLowerCase().includes(query) ||
        p.tagline.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query) ||
        (p.description && p.description.toLowerCase().includes(query));
      const matchesSteals = !stealsOnly || isProductDeal(p);
      return matchesCat && matchesQuery && matchesSteals;
    })
    .map(markOwnership)
    .sort(weekComparator);

  // Featured placements shown inside the ranked feed. When a visitor filters to
  // a category, only featured products in that category stay pinned. This is
  // what "top spot when visitors filter your category" means, and it keeps
  // off-category ads out of a filtered feed.
  const feedFeaturedProducts = selectedCategory === 'All'
    ? featuredProducts
    : featuredProducts.filter((p) => {
      const productCats = p.category ? p.category.split(',').map((c) => c.trim().toLowerCase()) : [];
      return p.category === selectedCategory || productCats.includes(selectedCategory.toLowerCase());
    });

  const feedFeaturedItems: FeaturedFeedItem[] = selectedCategory === 'All'
    ? resolvedFeaturedItems
    : resolvedFeaturedItems.filter((item) => {
      if (item.kind === 'banner') return false;
      const p = item.product;
      const productCats = p.category ? p.category.split(',').map((c) => c.trim().toLowerCase()) : [];
      return p.category === selectedCategory || productCats.includes(selectedCategory.toLowerCase());
    });

  // Promoted / featured product used in the rails and mid-board banner
  const promotedProduct = (!isFeaturedExpired && featuredProductId)
    ? products.find((p) => p.id === featuredProductId) || null
    : null;

  // Last week's best (previous completed launch round)
  const currentWeekInfo = getWeekInfo(Date.now());
  const lastWeekInfo = currentWeekInfo.weekNumber > 1
    ? getWeekByNumber(currentWeekInfo.weekNumber - 1)
    : null;
  const lastWeekBest = lastWeekInfo
    ? [...directoryProducts]
      .filter((p) => isProductInLaunchRound(p, lastWeekInfo))
      .sort(compareProductsForWeek(lastWeekInfo))
    : [];

  // Top 3 products from last week (or fallback gracefully to top products if previous week has fewer than 3)
  const topThreeLastWeek = React.useMemo((): Product[] => {
    if (lastWeekBest.length >= 3) return lastWeekBest.slice(0, 3);
    if (lastWeekBest.length > 0) {
      const remaining = directoryProducts.filter((p) => !lastWeekBest.some((b) => b.id === p.id));
      return [...lastWeekBest, ...remaining].slice(0, 3);
    }
    return directoryProducts.slice(0, 3);
  }, [lastWeekBest, directoryProducts]);

  // Last month's best (previous calendar month)
  const nowDate = new Date();
  const lastMonthReference = new Date(nowDate.getFullYear(), nowDate.getMonth() - 1, 15).getTime();
  const lastMonthKey = getMonthKey(lastMonthReference);
  const lastMonthLabel = formatMonthLabel(lastMonthReference);
  const lastMonthBest = [...directoryProducts]
    .filter((p) => isInMonth(p.createdAt, lastMonthReference))
    .sort(compareProductsForMonth(lastMonthKey));

  // Open share modal with weekly round ranking stats
  const handleOpenShare = useCallback((p: Product) => {
    const productRoundWeek = (selectedWeek && isProductInLaunchRound(p, selectedWeek))
      ? selectedWeek
      : (p.scheduledLaunchWeek != null
        ? getWeekByNumber(Number(p.scheduledLaunchWeek))
        : (isInWeek(p.createdAt, getWeekInfo(Date.now()))
          ? getWeekInfo(Date.now())
          : getWeekInfo(p.createdAt)));

    const roundScopedProducts = productRoundWeek
      ? directoryProducts
        .filter((item) => isProductInLaunchRound(item, productRoundWeek))
        .sort(compareProductsForWeek(productRoundWeek))
      : sortedByRankProducts;

    const rankIndex = roundScopedProducts.findIndex(
      (item) => item.id === p.id || matchesProductIdentifier(item, p.id)
    );
    const weeklyRank = rankIndex >= 0 ? rankIndex + 1 : (p.rank || 1);

    setShareProduct({
      ...p,
      rank: weeklyRank,
    });
  }, [selectedWeek, isProductInLaunchRound, directoryProducts, compareProductsForWeek, sortedByRankProducts]);

  // Reset page to 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCategory, stealsOnly]);

  const verifiedCategoryPins = React.useMemo(() => {
    if (selectedCategory === 'All') return [];
    const scopedPool = selectedWeek ? weekScopedProducts : directoryProducts;
    const pool = scopedPool.length > 0 ? scopedPool : directoryProducts;
    const candidates = pool.map(markOwnership);
    const matchesFromPool = getActiveVerifiedCategoryPins(candidates, selectedCategory, 3);
    if (matchesFromPool.length > 0) return matchesFromPool;
    return getActiveVerifiedCategoryPins(directoryProducts.map(markOwnership), selectedCategory, 3);
  }, [selectedCategory, selectedWeek, weekScopedProducts, directoryProducts, markOwnership]);

  const orderedFilteredProducts = React.useMemo(() => {
    if (selectedCategory === 'All' || verifiedCategoryPins.length === 0) {
      return filteredProducts;
    }
    const pinnedInFiltered = verifiedCategoryPins.filter((pin) =>
      filteredProducts.some((fp) => fp.id === pin.id)
    );
    if (pinnedInFiltered.length === 0) {
      return filteredProducts;
    }
    const activePinIds = new Set(pinnedInFiltered.map((p) => p.id));
    return [
      ...pinnedInFiltered,
      ...filteredProducts.filter((p) => !activePinIds.has(p.id)),
    ];
  }, [filteredProducts, selectedCategory, verifiedCategoryPins]);

  // Homepage Pagination (100 per page on filtered list)
  const totalPages = Math.max(1, Math.ceil(orderedFilteredProducts.length / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedProducts = orderedFilteredProducts.slice(startIndex, startIndex + pageSize);

  // Keep currentPage valid if products change
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [filteredProducts.length, totalPages, currentPage]);

  // Global top navigation — rendered above every route
  const handleTabChange = (tab: DirectoryTab) => {
    playSound('click', soundEnabled);
    const nextRoute =
      tab === 'directory'
        ? '/'
        : tab === 'categories'
          ? '/categories'
          : tab === 'product-directory'
            ? '/product-directory'
            : tab === 'saas-ideas'
              ? '/ideas'
              : tab === 'mrr-calculator'
                ? '/mrr-calculator'
                : tab === 'directory-submission'
                  ? '/directory-submission'
                  : tab === 'analytics'
                    ? '/analytics'
                  : tab === 'blog'
                  ? '/blog'
                  : '/pricing';
    const pageTitle =
      tab === 'directory'
        ? 'Directory'
        : tab === 'categories'
          ? 'Categories'
          : tab === 'product-directory'
            ? 'Product Directory'
            : tab === 'pricing'
              ? 'Pricing'
              : tab === 'blog'
                ? 'Blog'
                : tab === 'saas-ideas'
                  ? 'SaaS Ideas'
                  : tab === 'directory-submission'
                    ? 'Directory Submission'
                    : tab === 'analytics'
                      ? 'Analytics'
                      : 'SaaS MRR Calculator';
    if (tab === 'blog') {
      setBlogSlug(null);
      setCurrentRoute('blog');
    } else {
      setCurrentRoute(nextRoute);
    }
    try {
      window.history.pushState({}, pageTitle, nextRoute);
    } catch { }
    if (tab === 'directory') {
      setSelectedCategory('All');
    }
    if (tab === 'product-directory') {
      setDirectoryHubSlug(null);
      setDirectorySlug(null);
    }
    setCurrentPage(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPricing = () => {
    handleTabChange('pricing');
  };

  const handleNavigateLegal = (doc: 'privacy' | 'terms') => {
    setCurrentRoute(`/${doc}`);
    try { window.history.pushState('', document.title, `/${doc}`); } catch { }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Sponsors shown on the public rails are display-only adapters of live sponsor
  // rows, ordered by admin custom order (and allowed alongside Featured).
  const activeRailSponsors = sponsorRailsEnabled
    ? sortSponsorsByOrder(
      sponsors.filter((s) => isLiveSponsor(s)),
      sponsorOrderIds
    ).map(sponsorToDisplayProduct)
    : [];

  // Dedicated sponsor for first side rail: CVArchitect.app
  const cvArchitectSponsor = React.useMemo((): Product => {
    const existing = products.find(
      (p) =>
        p.name?.toLowerCase().includes('cvarchitect') ||
        p.url?.toLowerCase().includes('cvarchitect')
    );
    if (existing) {
      return {
        ...existing,
        name: 'CVArchitect',
        url: 'https://cvarchitect.app',
        logoUrl: existing.logoUrl || 'https://www.google.com/s2/favicons?domain=cvarchitect.app&sz=128',
        tagline: 'Stop submitting same resume to every role, tailor you resume to each job with cvarchitect',
        isSponsored: true,
      };
    }
    return {
      id: 'prod-cvarchitect-rail-sponsor',
      rank: 1,
      name: 'CVArchitect',
      tagline: 'Stop submitting same resume to every role, tailor you resume to each job with cvarchitect',
      url: 'https://cvarchitect.app',
      logoUrl: 'https://www.google.com/s2/favicons?domain=cvarchitect.app&sz=128',
      category: 'AI Tools, HR & Hiring',
      isSponsored: true,
      upvotes: 48,
      clicks: 19,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  }, [products]);

  const ideasSponsors = React.useMemo((): Product[] => {
    const liveOtherSponsors = sortSponsorsByOrder(
      sponsors.filter((s) => isLiveSponsor(s)),
      sponsorOrderIds
    )
      .map(sponsorToDisplayProduct)
      .filter(
        (p) =>
          !p.name?.toLowerCase().includes('cvarchitect') &&
          !p.url?.toLowerCase().includes('cvarchitect')
      );

    return [cvArchitectSponsor, ...liveOtherSponsors];
  }, [cvArchitectSponsor, sponsors, sponsorOrderIds]);

  // Dedicated featured product for the SaaS Ideas feed (completely separate from directory featured)
  const saasIdeasFeaturedProduct = React.useMemo((): Product | null => {
    if (!saasIdeasFeaturedProductId || saasIdeasFeaturedProductId === 'default' || saasIdeasFeaturedProductId === 'empty') {
      return null;
    }
    const foundProduct = products.find((p) => p.id === saasIdeasFeaturedProductId);
    if (foundProduct) return foundProduct;

    // Check submissions
    const foundSub = submissions.find((s) => s.id === saasIdeasFeaturedProductId);
    if (foundSub) return submissionToProduct(foundSub, 1);

    // Check active sponsors table
    const foundSponsor = sponsors.find(
      (s) => isLiveSponsor(s) && (s.id === saasIdeasFeaturedProductId || s.productId === saasIdeasFeaturedProductId)
    );
    if (foundSponsor) return sponsorToDisplayProduct(foundSponsor);

    return null;
  }, [saasIdeasFeaturedProductId, products, submissions, sponsors]);

  const isSubmitPage =
    currentRoute === '/submit' ||
    (typeof window !== 'undefined' &&
      (window.location.pathname === '/submit' ||
        window.location.pathname.startsWith('/submit/') ||
        window.location.hash.includes('submit')));

  const isSaaSIdeasSection =
    activeTab === 'saas-ideas' ||
    currentRoute === 'repo' ||
    currentRoute === 'trending' ||
    currentRoute === 'guides' ||
    currentRoute === 'guide' ||
    (typeof window !== 'undefined' &&
      (window.location.pathname === '/ideas' ||
        window.location.pathname.startsWith('/repo/') ||
        window.location.pathname === '/trending' ||
        window.location.pathname.startsWith('/guides')));

  const globalHeader = (
    <div className="sticky top-[var(--promo-banner-offset,0px)] z-40 w-full">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-ink-950 focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-white focus:shadow-xl focus:ring-2 focus:ring-mint-500"
      >
        Skip to main content
      </a>
      <Header
        onGoHome={handleBackToLeaderboard}
        onOpenSubmit={handleTopNavSubmit}
        onSignIn={() => setIsSignInModalOpen(true)}
        onGoToProfile={handleGoToProfile}
        onSignOut={handleSignOut}
        user={user}
        products={products}
        submissions={submissions}
        sponsors={sponsors}
        activeTab={activeTab}
        onOpenSearch={openProductSearchModal}
        onTabChange={handleTabChange}
      />
    </div>
  );

  // On xl+ the left navigation rail replaces the top bar. Pages that render the
  // rail only show the top header on smaller screens.
  // Sticky on the wrapper too: on mobile the xl:hidden wrapper is the header's
  // parent, so a sticky header inside it has no room to stick and scrolls away.
  const railHeader = (
    <div className="sticky top-[var(--promo-banner-offset,0px)] z-40 w-full xl:hidden">{globalHeader}</div>
  );

  const globalSideNav = (
    <SideNavRail
      activeTab={activeTab}
      profileActive={currentRoute === '/profile'}
      onTabChange={handleTabChange}
      user={user}
      products={products}
      submissions={submissions}
      sponsors={sponsors}
      soundEnabled={soundEnabled}
      onOpenSubmit={handleOpenSubmit}
      onSignIn={() => setIsSignInModalOpen(true)}
      onGoToProfile={(tab) => handleGoToProfile(tab || 'overview')}
      onSignOut={handleSignOut}
      onOpenHowItWorks={() => setIsHowItWorksOpen(true)}
      onOpenPricing={handleOpenPricing}
      onOpenPrivacy={() => handleNavigateLegal('privacy')}
      onOpenTerms={() => handleNavigateLegal('terms')}
      onNavigateToDirectory={() => handleTabChange('product-directory')}
      onOpenSearch={openProductSearchModal}
    />
  );

  // Shared modals for every route. The sponsor ticker lives in the header, so
  // every route that renders the header needs the modal mounted too. Without
  // this, "Claim spot" on routes like /profile or /trending flipped the state
  // but rendered nothing until the user navigated to a route that mounted it.
  const [isVerifiedLaunchModalOpen, setIsVerifiedLaunchModalOpen] = useState(false);

  const isChristmasPromoHiddenRoute =
    currentRoute === '/submit' ||
    currentRoute === '/accept' ||
    currentRoute === '/payment-success';

  const isChristmasPromoAvailable =
    !isChristmasPromoHiddenRoute &&
    typeof window !== 'undefined' &&
    Date.now() < CHRISTMAS_SALE_END_TIMESTAMP;

  const christmasPromoBanner = isChristmasPromoAvailable ? (
    <NewYearGiftPromo
      soundEnabled={soundEnabled}
      onClaimDeal={handleGoToVerifiedLaunch}
    />
  ) : null;

  // No top banner is rendered now, so sticky headers/rails need zero top offset.
  const promoRootClass = '';

  const isSiteReviewHiddenRoute =
    currentRoute === '/submit' ||
    currentRoute === '/accept' ||
    currentRoute === '/payment-success' ||
    currentRoute === '/directory-submission/checkout' ||
    currentRoute === '/directory-submission/checkout/success';
  const siteReviewWidget = isSiteReviewHiddenRoute ? null : (
    <SiteReviewWidget user={user} soundEnabled={soundEnabled} />
  );

  const isNewsletterPopupHiddenRoute =
    isPortalHost ||
    currentRoute === '/submit' ||
    currentRoute === '/accept' ||
    currentRoute === '/profile' ||
    currentRoute === '/analytics' ||
    currentRoute === '/payment-success' ||
    currentRoute === '/directory-submission/dashboard' ||
    currentRoute === '/directory-submission/checkout' ||
    currentRoute === '/directory-submission/checkout/success' ||
    currentRoute === 'badge';

  const hasAnotherModalOpen = Boolean(
    isSignInModalOpen ||
    isVerifiedLaunchModalOpen ||
    isFeaturedSpotModalOpen ||
    isSaaSIdeasSponsorModalOpen ||
    isHowItWorksOpen ||
    shareProduct
  );

  const newsletterFloatingPopup = isNewsletterPopupHiddenRoute ? null : (
    <NewsletterFloatingCard
      soundEnabled={soundEnabled}
      suppress={hasAnotherModalOpen}
      delayMs={2500}
    />
  );

  const globalModals = (
    <>
      {isSignInModalOpen && (
        <React.Suspense fallback={null}>
          <SignInModal
            isOpen={isSignInModalOpen}
            onClose={() => setIsSignInModalOpen(false)}
            onSignIn={handleSignIn}
          />
        </React.Suspense>
      )}
      {isFeaturedSpotModalOpen && (
        <React.Suspense fallback={null}>
          <FeaturedSpotModal
            isOpen={isFeaturedSpotModalOpen}
            onClose={() => setIsFeaturedSpotModalOpen(false)}
            products={products}
            user={user}
            mode={featuredModalMode}
            featuredProductIds={featuredProductIds}
            initialTier={featuredInitialTier}
            soundEnabled={soundEnabled}
            onActivateSponsor={handleActivateSponsorTrial}
            onActivateFeatured={handleActivateFeatured}
            onOpenSignInModal={() => {
              setIsFeaturedSpotModalOpen(false);
              setIsSignInModalOpen(true);
            }}
            onOpenSubmitModal={() => {
              setIsFeaturedSpotModalOpen(false);
              handleOpenSubmit();
            }}
          />
        </React.Suspense>
      )}
      {!!shareProduct && (
        <React.Suspense fallback={null}>
          <ShareModal
            product={shareProduct}
            isOpen={!!shareProduct}
            onClose={() => setShareProduct(null)}
            soundEnabled={soundEnabled}
          />
        </React.Suspense>
      )}
      {isVerifiedLaunchModalOpen && (
        <React.Suspense fallback={null}>
          <VerifiedLaunchModal
            isOpen={isVerifiedLaunchModalOpen}
            onClose={() => setIsVerifiedLaunchModalOpen(false)}
            user={user}
            allProducts={products}
            allSubmissions={submissions}
            soundEnabled={soundEnabled}
            onOpenSubmit={() => {
              setIsVerifiedLaunchModalOpen(false);
              handleOpenSubmit();
            }}
          />
        </React.Suspense>
      )}
      {siteReviewWidget}
      {newsletterFloatingPopup}
    </>
  );

  const unverifiedUserStartup = React.useMemo(() => {
    if (!user) return null;
    const email = user.email?.trim().toLowerCase();
    const isOwner = (submittedBy?: string, backerEmail?: string) =>
      Boolean((submittedBy && submittedBy === user.id) || (backerEmail && email && backerEmail.trim().toLowerCase() === email));

    const unverifiedProd = products.find((p) => !p.verified && isOwner(p.submittedBy));
    if (unverifiedProd) {
      return { name: unverifiedProd.name, logoUrl: unverifiedProd.logoUrl, url: unverifiedProd.url };
    }
    const unverifiedSub = submissions.find((s) => !s.verified && isOwner(s.submittedBy, s.backerEmail));
    if (unverifiedSub) {
      return { name: unverifiedSub.name, logoUrl: unverifiedSub.logoUrl, url: unverifiedSub.url };
    }
    return null;
  }, [user, products, submissions]);

  // Shared directory side-rail chrome (fixed left & right rails + scrollable center) used throughout the app
  const renderDirectoryRailsChrome = (
    page: React.ReactNode,
    fallback?: React.ReactNode,
    options?: { hideMobileSponsor?: boolean }
  ) => (
    <div className={`min-h-screen bg-surface text-neutral-900 flex flex-col justify-between selection:bg-mint-500/20 selection:text-neutral-900 font-sans pb-0 ${promoRootClass}`}>
      {christmasPromoBanner}
      {railHeader}
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1320px] 2xl:max-w-[1440px] px-4 sm:px-8 xl:px-16 2xl:px-24 flex-1 pt-1 sm:pt-2 pb-0 focus:outline-hidden">
        <HeroSponsorRails navRail={globalSideNav}
          hideMobileSponsor={options?.hideMobileSponsor}
          enabled={sponsorRailsEnabled}
          sponsors={activeRailSponsors}
          lastWeeksTop3={topThreeLastWeek}
          lastWeekLabel={lastWeekInfo?.label}
          onNavigateToDirectory={() => handleTabChange('product-directory')}
          onGoToMyLaunches={handleGoToVerifiedLaunch}
          unverifiedStartup={unverifiedUserStartup}
          soundEnabled={soundEnabled}
          isLoading={!productsLoaded}
          onTrackClick={handleTrackClick}
          onOpenProduct={handleOpenProduct}
          onOpenFeaturedSpotModal={() => {
            setFeaturedModalMode('sponsor');
            if (!user) {
              setIsSignInModalOpen(true);
            } else {
              setIsFeaturedSpotModalOpen(true);
            }
          }}
          onOpenSubmit={handleOpenSubmit}
          onSeeListing={() => {
            if (topThreeLastWeek && topThreeLastWeek.length > 0) {
              handleOpenProduct(topThreeLastWeek[0]);
            } else {
              handleTabChange('directory');
            }
          }}
          onNavigateToBlog={() => {
            setCurrentRoute('/blog');
            try { window.history.pushState('', document.title, '/blog'); } catch { }
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenPricing={handleOpenPricing}
          footer={
            <RichFooter
              totalProducts={directoryProducts.length}
              products={directoryProducts}
              soundEnabled={soundEnabled}
              onOpenSubmit={handleOpenSubmit}
              onSelectCategory={setSelectedCategory}
              onOpenHowItWorks={() => setIsHowItWorksOpen(true)}
              onOpenPrivacy={() => handleNavigateLegal('privacy')}
              onOpenTerms={() => handleNavigateLegal('terms')}
              onOpenPricing={handleOpenPricing}
            />
          }
        >
          <React.Suspense fallback={fallback ?? <SkeletonDirectoryList />}>
            {page}
          </React.Suspense>
        </HeroSponsorRails>
      </main>
      {globalModals}
    </div>
  );

  // Standalone landing page chrome (no left or right side rails)
  const renderStandaloneChrome = (
    page: React.ReactNode,
    fallback?: React.ReactNode
  ) => (
    <div className={`min-h-screen bg-surface text-neutral-900 flex flex-col justify-between selection:bg-mint-500/20 selection:text-neutral-900 font-sans pb-0 ${promoRootClass}`}>
      {christmasPromoBanner}
      {globalHeader}
      <div id="main-content" tabIndex={-1} className="w-full flex-1 focus:outline-hidden">
        <React.Suspense fallback={fallback ?? <SkeletonMrrCalculator />}>
          {page}
        </React.Suspense>
      </div>
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <RichFooter
          totalProducts={directoryProducts.length}
          products={directoryProducts}
          soundEnabled={soundEnabled}
          onOpenSubmit={handleOpenSubmit}
          onSelectCategory={setSelectedCategory}
          onOpenHowItWorks={() => setIsHowItWorksOpen(true)}
          onOpenPrivacy={() => handleNavigateLegal('privacy')}
          onOpenTerms={() => handleNavigateLegal('terms')}
          onOpenPricing={handleOpenPricing}
        />
      </div>
      {globalModals}
    </div>
  );

  // 0. PAYMENT SUCCESS ROUTE (/payment-success)
  if (currentRoute === '/payment-success') {
    return renderDirectoryRailsChrome(
      <PaymentSuccess
        onBackToDirectory={handleBackToLeaderboard}
        soundEnabled={soundEnabled}
        onActivateFeatured={(productId) => {
          setFeaturedProductId(productId);
        }}
      />
    );
  }

  // 0.2 PRICING PAGE ROUTE (/pricing)
  if (currentRoute === '/pricing') {
    return renderDirectoryRailsChrome(
      <PricingPage
        onOpenSubmit={(plan) => {
          try {
            if (plan === 'free_relaunch') {
              localStorage.setItem('topsaas_submit_auto_relaunch', 'true');
              localStorage.setItem('topsaas_submit_plan', 'free');
            } else if (plan === 'verified_launch' || plan === 'lifetime' || plan === 'monthly_pro') {
              localStorage.setItem('topsaas_submit_plan', 'paid_19');
              localStorage.removeItem('topsaas_submit_auto_relaunch');
            } else {
              localStorage.setItem('topsaas_submit_plan', 'free');
              localStorage.removeItem('topsaas_submit_auto_relaunch');
            }
          } catch { }
          handleOpenSubmit();
        }}
        onOpenSponsor={(tier) => {
          playSound('click', soundEnabled);
          setFeaturedModalMode('sponsor');
          if (tier) {
            setFeaturedInitialTier(tier);
          }
          setIsFeaturedSpotModalOpen(true);
        }}
        onOpenFeaturedSpot={(tier) => {
          playSound('click', soundEnabled);
          setFeaturedModalMode('featured');
          if (tier) {
            setFeaturedInitialTier(tier);
          }
          setIsFeaturedSpotModalOpen(true);
        }}
        onGoHome={handleBackToLeaderboard}
        soundEnabled={soundEnabled}
        activeFeaturedCount={featuredProducts.length}
        activeSponsorCount={activeRailSponsors.length}
      />,
      <div className="flex-1" />
    );
  }

  // 0.5 PROFILE PAGE ROUTE (/profile)
  if (currentRoute === '/profile') {
    if (!authLoaded) {
      return renderDirectoryRailsChrome(<SkeletonProfile />, <SkeletonProfile />);
    }
    if (!user) {
      setIsSignInModalOpen(true);
      setCurrentRoute('/');
      return null;
    }
    return renderDirectoryRailsChrome(
      <ProfilePage
        user={user}
        initialTab={profileInitialTab}
        tabRequest={profileTabRequest}
        allProducts={products}
        allSubmissions={submissions}
        onBack={handleBackToLeaderboard}
        onSignOut={handleSignOut}
        onOpenSubmit={handleOpenSubmit}
        onDeleteProduct={handleDelistProduct}
        onUpdateProduct={handleUpdateProduct}
        onSelectProduct={handleOpenProduct}
        onShareProduct={handleOpenShare}
        soundEnabled={soundEnabled}
      />,
      <SkeletonProfile />
    );
  }

  // 1.04 CLIENT-SIDE OUTBOUND REDIRECT FALLBACK (/r)
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/r')) {
    const params = new URLSearchParams(window.location.search);
    const targetUrl = params.get('url');
    if (targetUrl) {
      const sanitized = /^https?:\/\//i.test(targetUrl) ? targetUrl : `https://${targetUrl}`;
      window.location.replace(sanitized);
      return null;
    }
  }

  // 1.0 STANDALONE SVG BADGE ROUTE (/badge/:id)
  if (currentRoute === 'badge') {
    return (
      <React.Suspense fallback={null}>
        <BadgeRoute
          productId={productRouteId || ''}
          products={products}
          submissions={submissions}
        />
      </React.Suspense>
    );
  }

  // 1.5 PRODUCT DETAIL ROUTE (/products/:name or legacy /product/:id)
  if (currentRoute === 'product') {
    const routeId = productRouteId || '';

    // Listings are addressed by their app name or deterministic id. Both the published
    // `prod-<id>` form, bare id, and clean app name resolve, so old links keep working.
    let rawProduct = routeId
      ? products.find((p) => matchesProductIdentifier(p, routeId)) || null
      : null;

    // A submission with no published listing yet (for example an owner previewing
    // their own pending entry) renders straight from the submission, or enriches product details.
    const matchingSub = routeId ? submissions.find((s) => matchesProductIdentifier({ id: s.id, name: s.name }, routeId)) : null;
    if (!rawProduct && matchingSub) {
      rawProduct = submissionToProduct(matchingSub, products.length + 1);
    } else if (rawProduct && matchingSub) {
      const isBoilerplate = (d?: string | null) => !d || /is a high-quality product in the/i.test(d);
      const chosenDescription =
        (matchingSub.description && !isBoilerplate(matchingSub.description) ? matchingSub.description : undefined) ||
        (rawProduct.description && !isBoilerplate(rawProduct.description) ? rawProduct.description : undefined) ||
        matchingSub.description ||
        rawProduct.description;

      rawProduct = {
        ...rawProduct,
        description: chosenDescription,
        problemItSolves: matchingSub.problemItSolves || rawProduct.problemItSolves,
        solution: matchingSub.solution || rawProduct.solution,
        uniqueSellingPoint: matchingSub.uniqueSellingPoint || rawProduct.uniqueSellingPoint,
        targetAudience: matchingSub.targetAudience || rawProduct.targetAudience,
        screenshots: (rawProduct.screenshots && rawProduct.screenshots.length > 0)
          ? rawProduct.screenshots
          : (matchingSub.screenshots && matchingSub.screenshots.length > 0 ? matchingSub.screenshots : rawProduct.screenshots),
        demoVideoUrl: rawProduct.demoVideoUrl || matchingSub.demoVideoUrl,
      };
    }

    const productRoundWeek = rawProduct
      ? ((selectedWeek && isProductInLaunchRound(rawProduct, selectedWeek))
        ? selectedWeek
        : (rawProduct.scheduledLaunchWeek != null
          ? getWeekByNumber(Number(rawProduct.scheduledLaunchWeek))
          : (isInWeek(rawProduct.createdAt, getWeekInfo(Date.now()))
            ? getWeekInfo(Date.now())
            : getWeekInfo(rawProduct.createdAt))))
      : null;

    const roundScopedProducts = productRoundWeek
      ? directoryProducts
        .filter((p) => isProductInLaunchRound(p, productRoundWeek))
        .sort(compareProductsForWeek(productRoundWeek))
      : sortedByRankProducts;

    const rankIndex = rawProduct
      ? roundScopedProducts.findIndex(
        (p) => p.id === rawProduct!.id || matchesProductIdentifier(p, rawProduct!.id)
      )
      : -1;
    const dynamicRank = rawProduct ? (rankIndex >= 0 ? rankIndex + 1 : (rawProduct.rank || 1)) : 1;
    const product = rawProduct ? { ...rawProduct, rank: dynamicRank } : null;
    if (!product) {
      if (!productsLoaded) {
        return (
          <div className={`min-h-screen bg-surface text-neutral-900 flex flex-col justify-between font-sans pb-0 ${promoRootClass}`}>
            {christmasPromoBanner}
            {railHeader}
            <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1320px] 2xl:max-w-[1440px] px-4 sm:px-8 xl:px-16 2xl:px-24 flex-1 pt-1 sm:pt-2 pb-6 xl:pb-0 focus:outline-hidden">
              <HeroSponsorRails navRail={globalSideNav}
                enabled={sponsorRailsEnabled}
                sponsors={activeRailSponsors}
                lastWeeksTop3={topThreeLastWeek}
                lastWeekLabel={lastWeekInfo?.label}
                onNavigateToDirectory={() => handleTabChange('product-directory')}
                onGoToMyLaunches={handleGoToVerifiedLaunch}
                soundEnabled={soundEnabled}
                isLoading={!productsLoaded}
                onTrackClick={handleTrackClick}
                onOpenProduct={handleOpenProduct}
                onOpenFeaturedSpotModal={() => {
                  setFeaturedModalMode('sponsor');
                  setIsFeaturedSpotModalOpen(true);
                }}
              >
                <SkeletonProductPage onBack={handleBackToLeaderboard} />
              </HeroSponsorRails>
            </main>
            {globalModals}
          </div>
        );
      }
      return (
        <div className={`min-h-screen bg-surface text-neutral-900 flex flex-col justify-between font-sans pb-0 ${promoRootClass}`}>
          {christmasPromoBanner}
          {railHeader}
          <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1320px] 2xl:max-w-[1440px] px-4 sm:px-8 xl:px-16 2xl:px-24 flex-1 pt-1 sm:pt-2 pb-6 xl:pb-0 focus:outline-hidden">
            <HeroSponsorRails navRail={globalSideNav}
              enabled={sponsorRailsEnabled}
              sponsors={activeRailSponsors}
              lastWeeksTop3={topThreeLastWeek}
              lastWeekLabel={lastWeekInfo?.label}
              onNavigateToDirectory={() => handleTabChange('product-directory')}
              onGoToMyLaunches={handleGoToVerifiedLaunch}
              unverifiedStartup={unverifiedUserStartup}
              soundEnabled={soundEnabled}
              isLoading={!productsLoaded}
              onTrackClick={handleTrackClick}
              onOpenProduct={handleOpenProduct}
              onOpenFeaturedSpotModal={() => {
                setFeaturedModalMode('sponsor');
                setIsFeaturedSpotModalOpen(true);
              }}
            >
              <div className="min-h-[400px] flex items-center justify-center">
                <div className="text-center space-y-3">
                  <h2 className="text-lg font-bold">Product not found</h2>
                  <p className="text-sm text-neutral-400">This listing may have been removed.</p>
                  <button
                    onClick={() => {
                      setCurrentRoute('/');
                      try { window.history.pushState('', document.title, '/'); } catch { }
                    }}
                    className="mt-2 rounded-xl bg-ink-900 text-white px-4 py-2 text-xs font-bold cursor-pointer hover:bg-ink-800 transition-colors"
                  >
                    Back to Home
                  </button>
                </div>
              </div>
            </HeroSponsorRails>
          </main>
          {globalModals}
        </div>
      );
    }
    const ownedProduct = markOwnership(product);
    const isProductOwner = Boolean(
      ownedProduct.isUserOwned ||
      (user && product.submittedBy && (product.submittedBy === user.id || (user.email && product.submittedBy.toLowerCase() === user.email.toLowerCase())))
    );
    const isThisProductPaid = Boolean(
      product.verified ||
      product.autoRelaunchPaid ||
      product.autoRelaunch ||
      product.isSponsored ||
      (product.sponsorTier && product.sponsorTier !== 'none' && product.sponsorTier !== 'trial') ||
      featuredProductId === product.id ||
      featuredProductIds.includes(product.id) ||
      sponsors.some((s) =>
        s.productId === product.id &&
        s.tier !== 'none' &&
        s.tier !== 'trial' &&
        s.status !== 'ended'
      ) ||
      submissions.some((s) =>
        publishedProductId(s.id) === product.id &&
        Boolean(s.autoRelaunchPaid || s.verified)
      )
    );
    return (
      <div className={`min-h-screen bg-surface text-neutral-900 flex flex-col justify-between font-sans pb-0 ${promoRootClass}`}>
        {christmasPromoBanner}
        {railHeader}
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1320px] 2xl:max-w-[1440px] px-4 sm:px-8 xl:px-16 2xl:px-24 flex-1 pt-1 sm:pt-2 pb-6 xl:pb-0 focus:outline-hidden">
          <HeroSponsorRails navRail={globalSideNav}
            enabled={sponsorRailsEnabled}
            sponsors={activeRailSponsors}
            lastWeeksTop3={topThreeLastWeek}
            lastWeekLabel={lastWeekInfo?.label}
            onNavigateToDirectory={() => handleTabChange('product-directory')}
            onGoToMyLaunches={handleGoToVerifiedLaunch}
            unverifiedStartup={unverifiedUserStartup}
            soundEnabled={soundEnabled}
            isLoading={!productsLoaded}
            onTrackClick={handleTrackClick}
            onOpenProduct={handleOpenProduct}
            onOpenFeaturedSpotModal={() => {
              setFeaturedModalMode('sponsor');
              if (!user) {
                setIsSignInModalOpen(true);
              } else {
                setIsFeaturedSpotModalOpen(true);
              }
            }}
            onOpenSubmit={handleOpenSubmit}
            onSeeListing={() => {
              if (topThreeLastWeek && topThreeLastWeek.length > 0) {
                handleOpenProduct(topThreeLastWeek[0]);
              }
            }}
            onNavigateToBlog={() => {
              setCurrentRoute('/blog');
              try { window.history.pushState('', document.title, '/blog'); } catch { }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenPricing={handleOpenPricing}
            footer={
              <RichFooter
                totalProducts={directoryProducts.length}
                products={directoryProducts}
                soundEnabled={soundEnabled}
                onOpenSubmit={handleOpenSubmit}
                onOpenHowItWorks={() => setIsHowItWorksOpen(true)}
                onSelectCategory={setSelectedCategory}
                onOpenPrivacy={() => {
                  setCurrentRoute('/privacy');
                  try { window.history.pushState('', document.title, '/privacy'); } catch { }
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenTerms={() => {
                  setCurrentRoute('/terms');
                  try { window.history.pushState('', document.title, '/terms'); } catch { }
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenPricing={handleOpenPricing}
              />
            }
          >
            <React.Suspense fallback={<SkeletonProductPage />}>
              <ProductPage
                product={ownedProduct}
                topProduct={topProduct || product}
                allProducts={sortedByRankProducts.map((p, idx) => ({ ...markOwnership(p), rank: idx + 1 }))}
                sponsors={sortSponsorsByOrder(
                  sponsors.filter((s) => isLiveSponsor(s) && s.productId !== product.id),
                  sponsorOrderIds
                ).map(sponsorToDisplayProduct)}
                onOpenFeaturedSpotModal={() => {
                  setFeaturedModalMode('sponsor');
                  setIsFeaturedSpotModalOpen(true);
                }}
                comments={comments.filter((c) => c.productId === product.id)}
                soundEnabled={soundEnabled}
                isSignedIn={!!user}
                isAdmin={isAdmin}
                userId={user?.id}
                isOwner={isProductOwner}
                userName={submitterName}
                userEmail={user?.email}
                userAvatar={user?.user_metadata?.avatar_url || user?.user_metadata?.picture}
                onOpenSignIn={() => setIsSignInModalOpen(true)}
                onAddComment={handleAddComment}
                onBack={() => {
                  setCurrentRoute('/');
                  try { window.history.pushState('', document.title, '/'); } catch { }
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onSelectProduct={(p) => {
                  setCurrentRoute('product');
                  const slug = getProductSlug(p);
                  setProductRouteId(slug || p.id);
                  try { window.history.pushState({}, p.name, `/products/${encodeURIComponent(slug || p.id)}`); } catch { }
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onShare={handleOpenShare}
                onTrackClick={handleTrackClick}
                onUpvote={handleUpvote}
                isUpvoted={isProductUpvoted(product.id, userUpvotes)}
                commentCounts={commentCounts}
                isProductUpvotedFn={(id) => isProductUpvoted(id, userUpvotes)}
              />
            </React.Suspense>
          </HeroSponsorRails>
        </main>
        {globalModals}
      </div>
    );
  }

  // Shared persistent 3-column Ideas & Repo chrome for /repo/:id, /trending, /guides, /guides/:slug
  const renderRepoChrome = (content: React.ReactNode) => (
    <div className={`min-h-screen bg-surface text-neutral-900 flex flex-col font-sans ${promoRootClass}`}>
      {christmasPromoBanner}
      {globalHeader}
      {/* Mobile Floating Sticky Sponsor under top nav (SaaS Ideas sponsors) */}
      <div className="sticky top-[calc(60px+var(--promo-banner-offset,0px))] z-30 xl:hidden w-full px-3.5 sm:px-6 pt-2 pointer-events-none flex justify-center">
        <div className="pointer-events-auto w-full max-w-xl">
          <SaaSIdeasMobileSponsor
            slots={IDEAS_SPONSOR_SLOTS.slice(0, 5)}
            sponsors={ideasSponsors}
            soundEnabled={soundEnabled}
            onTrackClick={handleTrackClick}
            onOpenProduct={handleOpenProduct}
            onOpenFeaturedSpotModal={() => {
              setIsSaaSIdeasSponsorModalOpen(true);
            }}
            isFloating
          />
        </div>
      </div>
      {/* Persistent 3-col Ideas layout */}
      <div className="mx-auto w-full max-w-[1600px] px-3.5 sm:px-6 xl:px-10 2xl:px-16 flex flex-row items-start gap-4 xl:gap-6 pt-1 sm:pt-2 flex-1">

        {/* ── Left Side Rail (Desktop xl+, smart bottom-sticky) ── */}
        <aside
          ref={repoLeftSticky.ref}
          style={{ top: `calc(${repoLeftSticky.stickyTop}px + var(--promo-banner-offset, 0px))` }}
          className="hidden xl:flex flex-col w-[260px] min-[1380px]:w-[280px] 2xl:w-[320px] shrink-0 sticky self-start py-0.5"
          aria-label="Sponsor rail"
        >
          <div className="w-full min-h-[min(780px,calc(100vh-5.25rem))] rounded-2xl xl:rounded-3xl border border-neutral-200/90 bg-surface p-2.5 xl:p-3 shadow-xs flex flex-col justify-between">
            {/* Header: ─── SPONSORED ─── */}
            <div className="relative flex items-center justify-center my-0.5 shrink-0">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-neutral-200" />
              </div>
              <span className="relative bg-surface px-2.5 py-0.5 rounded-full border border-neutral-300 text-[10px] font-bold text-neutral-500 uppercase tracking-wider select-none">
                SPONSORED
              </span>
            </div>

            {/* 5 Cards adapting naturally without clipping */}
            <div className="flex flex-col flex-1 gap-1.5 xl:gap-2 my-1">
              {IDEAS_SPONSOR_SLOTS.slice(0, 5).map((slot, index) => (
                <IdeasSponsorCard
                  key={slot.id}
                  slot={slot}
                  product={ideasSponsors[index]}
                  soundEnabled={soundEnabled}
                  onTrackClick={handleTrackClick}
                  onOpenProduct={handleOpenProduct}
                  onOpenFeaturedSpotModal={() => {
                    setIsSaaSIdeasSponsorModalOpen(true);
                  }}
                />
              ))}
            </div>
          </div>
        </aside>

        {/* ── Center Column: Content + RichFooter ── */}
        <div className="flex-1 min-w-0 max-w-full flex flex-col gap-6 pb-16 xl:pb-6">
          {content}
          <RichFooter
            totalProducts={directoryProducts.length}
            products={directoryProducts}
            soundEnabled={soundEnabled}
            onOpenSubmit={handleOpenSubmit}
            onSelectCategory={setSelectedCategory}
            onOpenHowItWorks={() => setIsHowItWorksOpen(true)}
            onOpenPrivacy={() => {
              setCurrentRoute('/privacy');
              try { window.history.pushState('', document.title, '/privacy'); } catch { }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenTerms={() => {
              setCurrentRoute('/terms');
              try { window.history.pushState('', document.title, '/terms'); } catch { }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenPricing={handleOpenPricing}
          />
        </div>

        {/* ── Right Side Rail (Desktop xl+) ── */}
        <aside className="hidden xl:flex flex-col w-[280px] 2xl:w-[320px] shrink-0 xl:h-full xl:overflow-y-auto no-scrollbar py-0.5" aria-label="Top picks side rail">
          <div className="w-full rounded-3xl border border-neutral-200/90 bg-surface p-3 2xl:p-3.5 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100 px-1">
              <div className="flex items-center gap-1.5">
                <span className="flex h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                <h3 className="text-xs font-bold text-neutral-900">Top Pick For You</h3>
              </div>
              <span className="text-[10px] font-medium text-neutral-400">Curated ideas</span>
            </div>
            <div className="space-y-3">
              {FEATURED_SIDEBAR_OPPORTUNITIES.map((opp) => (
                <SaaSOpportunityCard
                  key={opp.id}
                  opportunity={opp}
                  soundEnabled={soundEnabled}
                  onOpenRepo={(fullName) => {
                    handleOpenRepoByFullName(fullName);
                  }}
                />
              ))}
            </div>
            <div className="pt-2 border-t border-neutral-100">
              <p className="text-[10.5px] text-neutral-500 leading-relaxed text-center font-medium">
                ⚡ Fork proven codebases to ship 4x faster without building auth &amp; plumbing from scratch.
              </p>
            </div>
          </div>
        </aside>

      </div>
      {globalModals}
    </div>
  );

  // 1.6 REPO DETAIL ROUTE (/repo/:owner/:name) — rendered inside persistent 3-col Ideas layout
  if (currentRoute === 'repo') {
    const repoId = repoRouteId || '';
    const backToSaaSIdeas = () => {
      setCurrentRoute('/ideas');
      setRepoRouteId(null);
      try {
        window.history.pushState({}, 'SaaS Ideas', '/ideas');
      } catch { }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    return renderDirectoryRailsChrome(
      <RepoDetailPage
        key={repoId}
        repoId={repoId}
        soundEnabled={soundEnabled}
        onBack={backToSaaSIdeas}
        onSelectRepo={handleOpenRepo}
        allProducts={sortedByRankProducts.map((p, idx) => ({ ...markOwnership(p), rank: idx + 1 }))}
        sponsors={sortSponsorsByOrder(
          sponsors.filter((s) => isLiveSponsor(s)),
          sponsorOrderIds
        ).map(sponsorToDisplayProduct)}
        onSelectProduct={handleOpenProduct}
        onTrackClick={handleTrackClick}
        onOpenFeaturedSpotModal={() => {
          setFeaturedModalMode('sponsor');
          setIsFeaturedSpotModalOpen(true);
        }}
        onOpenFeatured={() => {
          setFeaturedModalMode('featured');
          if (!user) {
            setIsSignInModalOpen(true);
          } else {
            setIsFeaturedSpotModalOpen(true);
          }
        }}
      />,
      <SkeletonRepoDetail />
    );
  }

  // 1.25 SUBMIT / LAUNCH A PRODUCT PAGE ROUTE (/submit)
  if (currentRoute === '/submit') {
    if (!authLoaded) {
      return renderDirectoryRailsChrome(
        <div className="min-h-[320px] flex items-center justify-center">
          <Loader2 className="h-6 w-6 text-neutral-400 animate-spin" />
        </div>,
        undefined,
        { hideMobileSponsor: true }
      );
    }
    return renderDirectoryRailsChrome(
      <SubmitPage
        isSignedIn={!!user}
        isAdmin={isAdmin}
        userId={user?.id}
        userEmail={user?.email || undefined}
        defaultCreatorName={submitterName}
        defaultCreatorAvatar={user?.user_metadata?.avatar_url || user?.user_metadata?.picture || ''}
        onBack={handleBackToLeaderboard}
        onSignInRequest={() => setIsSignInModalOpen(true)}
        onSubmit={handleConfirmSubmit}
        onViewListing={(productId) => {
          setCurrentRoute('product');
          const targetProd = products.find((p) => matchesProductIdentifier(p, productId));
          const slug = targetProd ? getProductSlug(targetProd) : productId;
          setProductRouteId(slug || productId);
          try {
            window.history.pushState({}, targetProd?.name || 'Product', `/products/${encodeURIComponent(slug || productId)}`);
          } catch { }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        soundEnabled={soundEnabled}
        products={products}
        submissions={submissions}
        onUpvote={handleUpvote}
        userUpvotes={userUpvotes}
      />,
      <div className="flex-1" />,
      { hideMobileSponsor: true }
    );
  }

  // 1. ADMIN ACCEPT PAGE ROUTE (/accept)
  if (currentRoute === '/accept') {
    // If admin session is not unlocked, show dedicated Admin Login Gate (no main site header)
    if (!adminSessionUnlocked) {
      return (
        <AdminLoginGate
          soundEnabled={soundEnabled}
          onSuccess={() => {
            setAdminSessionUnlocked(true);
            setIsAdmin(true);
            refreshAdminSubmissions();
          }}
          onBackToHome={handleBackToLeaderboard}
        />
      );
    }
    return (
      <div className="min-h-screen bg-surface text-neutral-900 flex flex-col justify-between font-sans">
        <React.Suspense fallback={<div className="mx-auto w-full max-w-7xl px-4 py-8"><SkeletonRows count={6} /></div>}>
          <AdminAcceptPage
            submissions={submissions}
            products={products}
            sponsors={sponsors}
            onCreateSponsor={handleCreateSponsor}
            onUpdateSponsor={handleUpdateSponsor}
            onEndSponsor={handleEndSponsor}
            onPauseSponsor={handlePauseSponsor}
            onRefreshSubmissions={refreshAdminSubmissions}
            onAcceptSubmission={handleAcceptSubmission}
            onRejectSubmission={handleRejectSubmission}
            onDeleteSubmission={handleDeleteSubmission}
            onUpdateSubmission={handleUpdateSubmission}
            onRestoreSubmission={handleRestoreSubmission}
            onDelistProduct={handleDelistProduct}
            onAssignRank={handleAssignRank}
            onAutoRankByUpvotes={handleAutoRankByUpvotes}
            onBackToDirectory={handleBackToLeaderboard}
            onOpenSubmitModal={handleOpenSubmit}
            onSeedSampleSubmissions={handleSeedSampleSubmissions}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled(!soundEnabled)}
            featuredProductId={featuredProductId}
            featuredExpiresAt={featuredExpiresAt}
            onSetFeatured={handleSetFeatured}
            featuredProductIds={featuredProductIds}
            onSetFeaturedProducts={handleSetFeaturedProducts}
            onSaveProductsOrder={handleSaveProductsOrder}
            onToggleVerified={handleToggleVerifiedProduct}
            onToggleAutoRelaunch={handleToggleAutoRelaunch}
            paidOrders={paidOrders}
            onUpdatePaidOrderStatus={handleUpdatePaidOrderStatus}
            onDeletePaidOrder={handleDeletePaidOrder}
            onUpdateProduct={handleUpdateProduct}
            sponsorRailsEnabled={sponsorRailsEnabled}
            onToggleSponsorRails={handleToggleSponsorRails}
            sponsorOrderIds={sponsorOrderIds}
            onSetSponsorOrder={handleSetSponsorOrder}
            featuredPosition={featuredPosition}
            onSetFeaturedPosition={handleSetFeaturedPosition}
            featuredPositions={featuredPositions}
            onSetProductFeaturedPosition={handleSetProductFeaturedPosition}
            onSignOutAdmin={() => {
              clearAdminSession();
              setAdminSessionUnlocked(false);
            }}
          />
        </React.Suspense>

        {isSignInModalOpen && (
          <React.Suspense fallback={null}>
            <SignInModal
              isOpen={isSignInModalOpen}
              onClose={() => setIsSignInModalOpen(false)}
              onSignIn={handleSignIn}
            />
          </React.Suspense>
        )}
      </div>
    );
  }

  // Legal Page Route (Privacy Policy & Terms of Service)
  if (currentRoute === '/privacy' || currentRoute === '/terms') {
    return renderDirectoryRailsChrome(
      <LegalPage
        initialDoc={currentRoute === '/terms' ? 'terms' : 'privacy'}
        onBack={handleBackToLeaderboard}
        onOpenSubmit={handleOpenSubmit}
        totalProducts={directoryProducts.length}
        soundEnabled={soundEnabled}
        onSelectCategory={setSelectedCategory}
        onOpenHowItWorks={() => setIsHowItWorksOpen(true)}
        onOpenPricing={handleOpenPricing}
      />,
      <div className="min-h-screen bg-surface" />
    );
  }

  // 1.7 TRENDING ROUTE (/trending)
  if (currentRoute === 'trending') {
    return renderDirectoryRailsChrome(
      <TrendingPage soundEnabled={soundEnabled} onOpenRepo={handleOpenRepo} />,
      <SkeletonDirectoryList />
    );
  }

  // 1.8 BUILD GUIDES LIST ROUTE (/guides)
  if (currentRoute === 'guides') {
    return renderDirectoryRailsChrome(
      <GuidesListPage soundEnabled={soundEnabled} />,
      <SkeletonDirectoryList />
    );
  }

  // 1.9 BUILD GUIDE DETAIL ROUTE (/guides/:slug)
  if (currentRoute === 'guide') {
    return renderDirectoryRailsChrome(
      <GuideDetailPage slug={guideSlug} soundEnabled={soundEnabled} onOpenRepo={handleOpenRepo} />,
      <SkeletonArticleDetail />
    );
  }

  // 1.9.1 PRODUCT DIRECTORY ROUTE (/product-directory and filter hubs)
  if (currentRoute === '/product-directory') {
    return renderDirectoryRailsChrome(
      <DirectoriesListPage
        soundEnabled={soundEnabled}
        onOpenSubmit={handleOpenSubmit}
        hubSlug={directoryHubSlug}
      />,
      <SkeletonDirectoryList />
    );
  }

  // 1.9.15 CATEGORIES DIRECTORY ROUTE (/categories)
  if (currentRoute === '/categories') {
    return renderDirectoryRailsChrome(
      <CategoriesPage
        products={directoryProducts.map(markOwnership)}
        soundEnabled={soundEnabled}
        onSelectCategory={(cat) => {
          setSelectedCategory(cat);
          setCurrentRoute('/');
          try { window.history.pushState({}, document.title, `/?category=${encodeURIComponent(cat)}`); } catch { }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectIdeaCategory={(ideaCat) => {
          setCurrentRoute('/ideas');
          try { window.history.pushState({}, document.title, `/ideas?category=${encodeURIComponent(ideaCat)}`); } catch { }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />,
      <SkeletonCategories />
    );
  }

  // 1.9.2 PRODUCT DIRECTORY DETAIL ROUTE (/product-directory/:slug)
  if (currentRoute === '/product-directory-detail') {
    return renderDirectoryRailsChrome(
      <DirectoryDetailPage
        slug={directorySlug}
        soundEnabled={soundEnabled}
        onOpenSubmit={handleOpenSubmit}
      />,
      <SkeletonArticleDetail />
    );
  }

  // 1.094 ANALYTICS PAGE ROUTE (/analytics)
  if (currentRoute === '/analytics') {
    if (!authLoaded || !productsLoaded) {
      return renderDirectoryRailsChrome(<SkeletonProfile />, <SkeletonProfile />);
    }
    const userEmailLower = user?.email?.trim().toLowerCase() || '';
    const ownedSubmissionIdSet = new Set<string>();
    if (user) {
      for (const s of submissions) {
        const subOwnerMatch =
          (s.submittedBy && (s.submittedBy === user.id || (userEmailLower && s.submittedBy.trim().toLowerCase() === userEmailLower))) ||
          (userEmailLower && s.backerEmail && s.backerEmail.trim().toLowerCase() === userEmailLower);
        if (subOwnerMatch) {
          ownedSubmissionIdSet.add(s.id);
          ownedSubmissionIdSet.add(publishedProductId(s.id));
        }
      }
    }
    const markedProducts = sortedByRankProducts.map((p, idx) => ({ ...markOwnership(p), rank: idx + 1 }));
    const ownedProducts = user
      ? markedProducts.filter((p) => {
          const bareId = p.id.replace(/^prod-/, '');
          return Boolean(
            p.isUserOwned ||
            (p.submittedBy && (p.submittedBy === user.id || (userEmailLower && p.submittedBy.trim().toLowerCase() === userEmailLower))) ||
            (userEmailLower && p.sponsorContactEmail && p.sponsorContactEmail.trim().toLowerCase() === userEmailLower) ||
            ownedSubmissionIdSet.has(p.id) ||
            ownedSubmissionIdSet.has(bareId)
          );
        })
      : [];
    return renderDirectoryRailsChrome(
      <AnalyticsPage
        user={user}
        ownedProducts={ownedProducts}
        allProducts={markedProducts}
        commentCounts={commentCounts}
        sponsors={sponsors}
        isPaidProduct={(p) =>
          Boolean(
            p.verified ||
            p.autoRelaunchPaid ||
            p.autoRelaunch ||
            p.isSponsored ||
            (p.sponsorTier && p.sponsorTier !== 'none' && p.sponsorTier !== 'trial') ||
            featuredProductId === p.id ||
            featuredProductIds.includes(p.id) ||
            sponsors.some(
              (s) => s.productId === p.id && s.tier !== 'none' && s.tier !== 'trial' && s.status !== 'ended'
            ) ||
            submissions.some(
              (s) => publishedProductId(s.id) === p.id && Boolean(s.autoRelaunchPaid || s.verified)
            )
          )
        }
        onOpenSignIn={() => setIsSignInModalOpen(true)}
        onOpenPricing={handleOpenPricing}
        onOpenSubmit={handleOpenSubmit}
        onOpenDirectorySubmission={() => handleTabChange('directory-submission')}
        onOpenProduct={handleOpenProduct}
        onShareProduct={handleOpenShare}
        soundEnabled={soundEnabled}
      />,
      <SkeletonProfile />
    );
  }

  // 1.093 DIRECTORY SUBMISSION CHECKOUT SUCCESS ROUTE (/directory-submission/checkout/success)
  if (isPortalHost || currentRoute === '/directory-submission/dashboard') {
    return (
      <>
        <React.Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-neutral-100/60">
              <Loader2 className="h-6 w-6 animate-spin text-neutral-400" />
            </div>
          }
        >
          <DirectorySubmissionDashboardPage
            soundEnabled={soundEnabled}
            authLoaded={authLoaded}
            userEmail={user?.email ?? null}
            isAdmin={isAdmin}
            onSignInRequest={() => setIsSignInModalOpen(true)}
          />
        </React.Suspense>
        {isSignInModalOpen && (
          <React.Suspense fallback={null}>
            <SignInModal
              isOpen={isSignInModalOpen}
              onClose={() => setIsSignInModalOpen(false)}
              onSignIn={handleSignIn}
            />
          </React.Suspense>
        )}
      </>
    );
  }

  if (currentRoute === '/directory-submission/checkout/success') {
    return renderStandaloneChrome(
      <DirectorySubmissionSuccessPage soundEnabled={soundEnabled} />,
      <SkeletonMrrCalculator />
    );
  }

  // 1.094 DIRECTORY SUBMISSION CHECKOUT ROUTE (/directory-submission/checkout)
  if (currentRoute === '/directory-submission/checkout') {
    return renderStandaloneChrome(
      <DirectorySubmissionCheckoutPage
        soundEnabled={soundEnabled}
        userEmail={user?.email ?? null}
        onSignInRequest={() => setIsSignInModalOpen(true)}
      />,
      <SkeletonMrrCalculator />
    );
  }

  // 1.095 DIRECTORY SUBMISSION SERVICE ROUTE (/directory-submission)
  if (currentRoute === '/directory-submission') {
    return renderStandaloneChrome(
      <DirectorySubmissionPage soundEnabled={soundEnabled} />,
      <SkeletonMrrCalculator />
    );
  }

  // 1.10 SAAS MRR CALCULATOR ROUTE (/mrr-calculator)
  if (currentRoute === '/mrr-calculator') {
    return renderDirectoryRailsChrome(
      <MrrCalculatorPage soundEnabled={soundEnabled} />,
      <SkeletonMrrCalculator />
    );
  }

  // 1.102 LLMS.TXT GENERATOR ROUTE (/llms-txt-generator)
  if (currentRoute === '/llms-txt-generator') {
    return renderDirectoryRailsChrome(
      <LlmsTxtGeneratorPage soundEnabled={soundEnabled} />,
      <SkeletonMrrCalculator />
    );
  }

  // 1.105 OPEN SOURCE TEARDOWN ROUTE (/opensource/:slug)
  if (currentRoute === 'opensource') {
    const backToSaaSIdeas = () => {
      setCurrentRoute('/ideas');
      try {
        window.history.pushState({}, 'SaaS Ideas', '/ideas');
      } catch { }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    return renderDirectoryRailsChrome(
      <OpenSourceBentoPdfPage
        soundEnabled={soundEnabled}
        onBack={backToSaaSIdeas}
        onSelectProduct={handleOpenProduct}
      />,
      <SkeletonArticleDetail />
    );
  }

  // 1.11 BLOG LIST ROUTE (/blog)
  if (currentRoute === 'blog' || currentRoute === '/blog') {
    return renderDirectoryRailsChrome(
      <BlogListPage soundEnabled={soundEnabled} />,
      <SkeletonBlogList />
    );
  }

  // 1.12 BLOG DETAIL ROUTE (/blog/:slug)
  if (currentRoute === 'blog-post' || currentRoute === '/blog-post') {
    return renderDirectoryRailsChrome(
      <BlogDetailPage slug={blogSlug} soundEnabled={soundEnabled} />,
      <SkeletonArticleDetail />
    );
  }

  // 1.13 ALTERNATIVES HUB ROUTE (/alternatives)
  if (currentRoute === 'alternatives' || currentRoute === '/alternatives') {
    return renderDirectoryRailsChrome(
      <AlternativesListPage soundEnabled={soundEnabled} />,
      <SkeletonBlogList />
    );
  }

  // 1.14 ALTERNATIVES DETAIL ROUTE (/alternatives/:slug)
  if (currentRoute === 'alternative-detail' || currentRoute === '/alternative-detail') {
    return renderDirectoryRailsChrome(
      <AlternativesDetailPage slug={alternativeSlug} soundEnabled={soundEnabled} />,
      <SkeletonArticleDetail />
    );
  }

  // 2. MAIN DIRECTORY HOMEPAGE ROUTE
  return (
    <div className={`min-h-screen bg-surface text-neutral-900 flex flex-col justify-between selection:bg-mint-500/20 selection:text-neutral-900 font-sans pb-16 lg:pb-0 xl:pb-0 ${promoRootClass}`}>
      {christmasPromoBanner}
      {railHeader}
      {/* Main Content Area */}
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1320px] 2xl:max-w-[1440px] px-4 sm:px-8 xl:px-16 2xl:px-24 flex-1 pt-1 sm:pt-2 pb-16 xl:pb-0 focus:outline-hidden">

        {activeTab === 'saas-ideas' ? (
          <HeroSponsorRails navRail={globalSideNav}
            enabled={sponsorRailsEnabled}
            sponsors={activeRailSponsors}
            lastWeeksTop3={topThreeLastWeek}
            lastWeekLabel={lastWeekInfo?.label}
            onNavigateToDirectory={() => handleTabChange('product-directory')}
            onGoToMyLaunches={handleGoToVerifiedLaunch}
            unverifiedStartup={unverifiedUserStartup}
            soundEnabled={soundEnabled}
            isLoading={!productsLoaded}
            onTrackClick={handleTrackClick}
            onOpenProduct={handleOpenProduct}
            onOpenFeaturedSpotModal={() => {
              setFeaturedModalMode('sponsor');
              if (!user) {
                setIsSignInModalOpen(true);
              } else {
                setIsFeaturedSpotModalOpen(true);
              }
            }}
            onOpenSubmit={handleOpenSubmit}
            onSeeListing={() => {
              if (topThreeLastWeek && topThreeLastWeek.length > 0) {
                handleOpenProduct(topThreeLastWeek[0]);
              } else {
                handleTabChange('directory');
              }
            }}
            onNavigateToBlog={() => {
              setCurrentRoute('/blog');
              try { window.history.pushState('', document.title, '/blog'); } catch { }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenPricing={handleOpenPricing}
            footer={
              <RichFooter
                totalProducts={directoryProducts.length}
                products={directoryProducts}
                soundEnabled={soundEnabled}
                onOpenSubmit={handleOpenSubmit}
                onOpenHowItWorks={() => setIsHowItWorksOpen(true)}
                onSelectCategory={setSelectedCategory}
                onOpenPrivacy={() => {
                  setCurrentRoute('/privacy');
                  try { window.history.pushState('', document.title, '/privacy'); } catch { }
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenTerms={() => {
                  setCurrentRoute('/terms');
                  try { window.history.pushState('', document.title, '/terms'); } catch { }
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenPricing={handleOpenPricing}
              />
            }
          >
            <React.Suspense fallback={<SkeletonSaaSIdeas />}>
              <SaaSIdeas
                soundEnabled={soundEnabled}
                sponsors={activeRailSponsors}
                topProducts={topThreeProducts}
                productsLoaded={productsLoaded}
                featuredProductId={saasIdeasFeaturedProductId}
                featuredProduct={saasIdeasFeaturedProduct}
                commentCounts={commentCounts}
                onOpenFeaturedSpotModal={() => {
                  setFeaturedModalMode('sponsor');
                  if (!user) {
                    setIsSignInModalOpen(true);
                  } else {
                    setIsFeaturedSpotModalOpen(true);
                  }
                }}
                onShareProduct={handleOpenShare}
                onTrackClick={handleTrackClick}
                onUpvote={handleUpvote}
                onOpenDetail={handleOpenProduct}
                onOpenRepo={handleOpenRepo}
                upvotedIds={userUpvotes}
              />
            </React.Suspense>
          </HeroSponsorRails>
        ) : (
          <>
            {/* ── Hero: brand statement + search ── */}
            <HeroSponsorRails navRail={globalSideNav}
              enabled={sponsorRailsEnabled}
              sponsors={activeRailSponsors}
              lastWeeksTop3={topThreeLastWeek}
              lastWeekLabel={lastWeekInfo?.label}
              onNavigateToDirectory={() => handleTabChange('product-directory')}
              onGoToMyLaunches={handleGoToVerifiedLaunch}
              unverifiedStartup={unverifiedUserStartup}
              soundEnabled={soundEnabled}
              isLoading={!productsLoaded}
              onTrackClick={handleTrackClick}
              onOpenProduct={handleOpenProduct}
              onOpenFeaturedSpotModal={() => {
                setFeaturedModalMode('sponsor');
                if (!user) {
                  setIsSignInModalOpen(true);
                } else {
                  setIsFeaturedSpotModalOpen(true);
                }
              }}
              onOpenSubmit={handleOpenSubmit}
              onSeeListing={() => {
                if (topThreeLastWeek && topThreeLastWeek.length > 0) {
                  handleOpenProduct(topThreeLastWeek[0]);
                } else {
                  const el = document.getElementById('leaderboard-section');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              onNavigateToBlog={() => {
                setCurrentRoute('/blog');
                try { window.history.pushState('', document.title, '/blog'); } catch { }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenPricing={() => {
                setCurrentRoute('/pricing');
                try { window.history.pushState('', document.title, '/pricing'); } catch { }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              footer={
                <RichFooter
                  totalProducts={directoryProducts.length}
                  products={directoryProducts}
                  soundEnabled={soundEnabled}
                  onOpenSubmit={handleOpenSubmit}
                  onOpenHowItWorks={() => setIsHowItWorksOpen(true)}
                  onSelectCategory={setSelectedCategory}
                  onOpenPrivacy={() => {
                    setCurrentRoute('/privacy');
                    try { window.history.pushState('', document.title, '/privacy'); } catch { }
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onOpenTerms={() => {
                    setCurrentRoute('/terms');
                    try { window.history.pushState('', document.title, '/terms'); } catch { }
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onOpenPricing={handleOpenPricing}
                />
              }
            >
              <CenterWeekTopBar
                selectedWeek={selectedWeek}
                onSelectWeek={(w) => {
                  setSelectedWeek(w);
                  setCurrentPage(1);
                }}
                launchCount={selectedWeek ? weekScopedProducts.length : undefined}
                soundEnabled={soundEnabled}
                className="hidden xl:block"
              />

              <HomeHero
                totalProducts={directoryProducts.length}
                totalCategories={directoryCategories.length}
                products={directoryProducts}
                onSelectProduct={handleOpenProduct}
                searchQuery={searchQuery}
                onSearchChange={(v) => {
                  setSearchQuery(v);
                  setCurrentPage(1);
                }}
                onOpenSubmit={handleOpenSubmit}
                soundEnabled={soundEnabled}
                dealsCount={totalDealsCount}
                stealsOnly={stealsOnly}
                onToggleSteals={() => {
                  playSound('click', soundEnabled);
                  setStealsOnly((prev) => !prev);
                  setCurrentPage(1);
                }}
              />

              {/* ── Directory board: centered ranked list within sponsor rails ── */}
              <section
                id="leaderboard-section"
                className="w-auto -mx-4 sm:mx-0 sm:w-full xl:w-auto overflow-hidden rounded-none sm:rounded-3xl border-y sm:border border-neutral-200/90 bg-surface p-3 sm:p-4 xl:px-5 xl:-mx-5 xl:rounded-none xl:border-x-0 xl:shadow-none shadow-none sm:shadow-xs mt-3"
              >
                <div className="w-full space-y-3">
                  <div className="xl:hidden pb-2 border-b border-neutral-100">
                    <h2 className="truncate text-sm sm:text-base font-extrabold tracking-tight text-neutral-950">
                      {selectedWeek
                        ? selectedWeek.isCurrent
                          ? "This Week's Launches"
                          : `${selectedWeek.label} Launches`
                        : 'All-Time Leaderboard'}
                    </h2>
                  </div>

                  {/* Category bar + Steals Only toggle on the same line (right-side edge) */}
                  <div className="flex items-center justify-between gap-2.5">
                    {/* Category chips */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none min-w-0 flex-1" role="navigation" aria-label="Browse by category">
                      {totalDealsCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            playSound('click', soundEnabled);
                            setStealsOnly((prev) => !prev);
                            setCurrentPage(1);
                          }}
                          className={`sm:hidden flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${stealsOnly
                            ? 'border-amber-400/70 bg-amber-50 text-amber-800 ring-1 ring-amber-400/40'
                            : 'border-neutral-200 bg-surface text-neutral-600 hover:border-amber-300'
                            }`}
                        >
                          <Flame className={`h-3 w-3 shrink-0 ${stealsOnly ? 'text-amber-500 fill-amber-500/30' : 'text-amber-500'}`} />
                          <span className="whitespace-nowrap">Deals</span>
                          <span className="rounded-md bg-amber-500/15 px-1 py-px text-[9px] font-black font-mono-num text-amber-700">
                            {totalDealsCount}
                          </span>
                        </button>
                      )}
                      {(['All', ...(selectedCategory !== 'All' && !directoryCategories.includes(selectedCategory) ? [selectedCategory] : []), ...directoryCategories] as Category[]).map((cat) => {
                        const count = getCategoryProductCount(cat, weekScopedProducts);
                        const active = selectedCategory === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              playSound('click', soundEnabled);
                              setSelectedCategory(cat);
                              setCurrentPage(1);
                            }}
                            className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${active
                              ? 'border-mint-500/60 bg-mint-500/15 text-blue-gradient'
                              : 'border-neutral-200 bg-surface text-neutral-600 hover:border-neutral-300 hover:text-neutral-950'
                              }`}
                          >
                            <span className="whitespace-nowrap">{cat}</span>
                            {productsLoaded && (
                              <span className={`rounded-md px-1.5 py-px text-[9px] font-black font-mono-num ${active ? 'bg-mint-500/20 text-blue-gradient' : 'bg-neutral-100 text-neutral-600'}`}>
                                {count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Controls on the right edge: Steals Only (hidden on mobile) */}
                    <div className="shrink-0 hidden sm:flex items-center gap-2 pl-1">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={stealsOnly}
                        onClick={(e) => {
                          playSound('click', soundEnabled);
                          if (!stealsOnly) {
                            try {
                              const rect = e.currentTarget.getBoundingClientRect();
                              const x = (rect.left + rect.width / 2) / window.innerWidth;
                              const y = (rect.top + rect.height / 2) / window.innerHeight;
                              void import('canvas-confetti')
                                .then(({ default: confetti }) => {
                                  confetti({
                                    particleCount: 24,
                                    spread: 50,
                                    origin: { x, y },
                                    colors: ['#66cc88', '#f59e0b', '#38bdf8', '#fbbf24'],
                                    ticks: 120,
                                    gravity: 1.1,
                                    scalar: 0.8,
                                    disableForReducedMotion: true,
                                  });
                                })
                                .catch(() => {});
                            } catch { }
                          }
                          setStealsOnly((prev) => !prev);
                          setCurrentPage(1);
                        }}
                        title={stealsOnly ? 'Turn off Steals Only filter' : 'Show only tools with exclusive discounts (50% OFF, lifetime deals, promo codes)'}
                        className={`group hidden sm:inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-bold transition-all cursor-pointer select-none ${stealsOnly
                          ? 'border-amber-400/70 bg-amber-50 text-amber-800 ring-1 ring-amber-400/40'
                          : 'border-neutral-200 bg-surface text-neutral-500 hover:border-neutral-300 hover:text-neutral-950'
                          }`}
                      >
                        <Flame
                          className={`h-3.5 w-3.5 transition-transform duration-200 ${stealsOnly ? 'text-amber-500 fill-amber-500/30 scale-110' : 'text-neutral-400 group-hover:text-amber-500'
                            }`}
                        />
                        <span className="text-[11px] font-bold tracking-tight whitespace-nowrap">
                          Steals Only
                        </span>
                        {totalDealsCount > 0 && (
                          <span
                            className={`rounded-full px-1.5 py-px text-[9px] font-black font-mono-num ${stealsOnly ? 'bg-amber-500/20 text-amber-800' : 'bg-neutral-100 text-neutral-600 group-hover:text-neutral-800'
                              }`}
                          >
                            {totalDealsCount}
                          </span>
                        )}

                        {/* Sliding switch track & knob */}
                        <span
                          className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ${stealsOnly ? 'bg-amber-400' : 'bg-neutral-300 group-hover:bg-neutral-400'
                            }`}
                        >
                          <span
                            className={`inline-block h-3 w-3 transform rounded-full bg-surface shadow-xs transition-transform duration-200 ease-out ${stealsOnly ? 'translate-x-3' : 'translate-x-0'
                              }`}
                          />
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Leaderboard Rendering */}
                  {!productsLoaded ? (
                    <div className="space-y-3">
                      {/* Top featured spot placeholder shimmer */}
                      <div className="h-[84px] sm:h-[88px] w-full rounded-2xl border border-neutral-200/80 bg-surface p-3.5 sm:p-4 flex items-center justify-between animate-pulse">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-neutral-200 shrink-0" />
                          <div className="space-y-2">
                            <div className="h-3.5 sm:h-4 w-32 sm:w-44 rounded bg-neutral-200" />
                            <div className="h-2.5 sm:h-3 w-48 sm:w-72 rounded bg-neutral-200" />
                          </div>
                        </div>
                        <div className="h-8 sm:h-9 w-20 sm:w-24 rounded-xl bg-neutral-200 shrink-0" />
                      </div>
                      <SkeletonRows count={8} />
                    </div>
                  ) : filteredProducts.length === 0 ? (
                    <div className="space-y-3">
                      {/* Active, not expired featured products / default banners keep showing even when there are no other products */}
                      {currentPage === 1 && !isEmptyFeatured && (
                        <div className="space-y-3">
                          {feedFeaturedItems.length > 0 ? (
                            feedFeaturedItems.map((item) => (
                              <SponsorTile
                                key={item.id}
                                soundEnabled={soundEnabled}
                                product={item.kind === 'product' ? item.product : null}
                                onOpenProduct={handleOpenProduct}
                                onTrackClick={handleTrackClick}
                                onUpvote={handleUpvote}
                                upvoted={item.kind === 'product' ? isProductUpvoted(item.product.id, userUpvotes) : false}
                                onOpenFeaturedSpotModal={() => {
                                  setFeaturedModalMode('featured');
                                  if (!user) {
                                    setIsSignInModalOpen(true);
                                  } else {
                                    setIsFeaturedSpotModalOpen(true);
                                  }
                                }}
                              />
                            ))
                          ) : (
                            <SponsorTile
                              soundEnabled={soundEnabled}
                              product={null}
                              onOpenProduct={handleOpenProduct}
                              onTrackClick={handleTrackClick}
                              onUpvote={handleUpvote}
                              upvoted={false}
                              onOpenFeaturedSpotModal={() => {
                                setFeaturedModalMode('featured');
                                if (!user) {
                                  setIsSignInModalOpen(true);
                                } else {
                                  setIsFeaturedSpotModalOpen(true);
                                }
                              }}
                            />
                          )}
                        </div>
                      )}

                      <div className="rounded-2xl border border-neutral-200 bg-surface p-6 sm:p-12 text-center">
                        {selectedWeek && weekScopedProducts.length === 0 ? (
                          <>
                            <Trophy className="mx-auto h-10 w-10 text-neutral-700 mb-3" />
                            <h3 className="text-lg font-bold text-neutral-950">
                              {selectedWeek.isCurrent
                                ? (feedFeaturedProducts.length > 0 ? 'No other launches this week yet' : 'No launches this week yet')
                                : (feedFeaturedProducts.length > 0 ? `No other launches in ${selectedWeek.label} yet` : `No launches in ${selectedWeek.label} yet`)}
                            </h3>
                            <p className="text-xs text-neutral-500 max-w-sm mx-auto mt-1 mb-5 font-medium">
                              The round is fresh. Be the first to launch your SaaS this week and take the #1 spot.
                            </p>
                            <div className="flex flex-wrap items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  playSound('click', soundEnabled);
                                  setSelectedWeek(null);
                                  setCurrentPage(1);
                                }}
                                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-neutral-200 bg-transparent px-3.5 py-2 text-xs font-bold text-neutral-700 hover:border-neutral-300 hover:text-neutral-950 hover:bg-neutral-50 transition-colors cursor-pointer"
                              >
                                <span className="sm:hidden">All launches</span>
                                <span className="hidden sm:inline">All-time launches</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  playSound('click', soundEnabled);
                                  handleOpenSubmit();
                                }}
                                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-surface px-4 py-2 text-xs font-bold text-black hover:bg-neutral-200 transition-colors cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5 shrink-0" />
                                <span className="sm:hidden">Launch</span>
                                <span className="hidden sm:inline">Launch your SaaS</span>
                              </button>
                            </div>
                          </>
                        ) : stealsOnly ? (
                          <>
                            <Flame className="mx-auto h-10 w-10 text-amber-400 mb-3 animate-pulse" />
                            <h3 className="text-lg font-bold text-neutral-950">No exclusive deals found</h3>
                            <p className="text-xs text-neutral-400 max-w-md mx-auto mt-1 mb-5 font-medium">
                              {searchQuery.trim()
                                ? `No tools with exclusive discounts match "${searchQuery}". Try searching for another term or turn off Steals Only.`
                                : selectedCategory !== 'All'
                                  ? `No tools in "${selectedCategory}" have active promo codes or discounts right now. Check back soon or turn off Steals Only.`
                                  : 'No tools with active discounts match your current filters.'}
                            </p>
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  playSound('click', soundEnabled);
                                  setStealsOnly(false);
                                  setCurrentPage(1);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
                              >
                                <span>Turn off Steals Only</span>
                              </button>
                              {(searchQuery || selectedCategory !== 'All') && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    playSound('click', soundEnabled);
                                    setSearchQuery('');
                                    setSelectedCategory('All');
                                    setCurrentPage(1);
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-transparent px-3.5 py-2 text-xs font-bold text-neutral-700 hover:border-neutral-300 hover:text-neutral-950 hover:bg-neutral-50 transition-colors cursor-pointer"
                                >
                                  <X className="h-3.5 w-3.5" />
                                  <span>Clear Filters</span>
                                </button>
                              )}
                            </div>
                          </>
                        ) : (
                          <>
                            <Trophy className="mx-auto h-10 w-10 text-neutral-700 mb-3" />
                            <h3 className="text-lg font-bold text-neutral-950">
                              {feedFeaturedProducts.length > 0 ? 'No other websites found' : 'No websites found'}
                            </h3>
                            <p className="text-xs text-neutral-500 max-w-sm mx-auto mt-1 mb-5 font-medium">
                              {searchQuery.trim()
                                ? (feedFeaturedProducts.length > 0 ? `No other tools match "${searchQuery}". Try searching for another term or clear filters.` : `No tools match "${searchQuery}". Try searching for another term or clear filters.`)
                                : (feedFeaturedProducts.length > 0 ? 'No other websites in this category yet. Be the first to submit!' : 'No websites in this category yet. Be the first to submit!')}
                            </p>
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  playSound('click', soundEnabled);
                                  setSearchQuery('');
                                  setSelectedCategory('All');
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-transparent px-3.5 py-2 text-xs font-bold text-neutral-700 hover:border-neutral-300 hover:text-neutral-950 hover:bg-neutral-50 transition-colors cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                                <span>Clear Filters</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  playSound('click', soundEnabled);
                                  handleOpenSubmit();
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-surface px-4 py-2 text-xs font-bold text-black hover:bg-neutral-200 transition-colors cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>New Launch</span>
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div>
                      {/* Featured sponsor(s) / default banner(s) placed at Top (position 0) or fallback reserve spot */}
                      {currentPage === 1 && !isEmptyFeatured && (
                        feedFeaturedItems.length > 0 ? (
                          feedFeaturedItems.filter((item) => (featuredPositions[item.id] !== undefined ? featuredPositions[item.id] : featuredPosition) === 0).length > 0 && (
                            <div className="-mx-3 divide-y divide-neutral-200/80 border-t border-neutral-200/90 sm:-mx-4 xl:-mx-5">
                              {feedFeaturedItems
                                .filter((item) => (featuredPositions[item.id] !== undefined ? featuredPositions[item.id] : featuredPosition) === 0)
                                .map((item) => (
                                  <SponsorTile
                                    key={item.id}
                                    joined
                                    soundEnabled={soundEnabled}
                                    product={item.kind === 'product' ? item.product : null}
                                    onOpenProduct={handleOpenProduct}
                                    onTrackClick={handleTrackClick}
                                    onUpvote={handleUpvote}
                                    upvoted={item.kind === 'product' ? isProductUpvoted(item.product.id, userUpvotes) : false}
                                    onOpenFeaturedSpotModal={() => {
                                      setFeaturedModalMode('featured');
                                      if (!user) {
                                        setIsSignInModalOpen(true);
                                      } else {
                                        setIsFeaturedSpotModalOpen(true);
                                      }
                                    }}
                                  />
                                ))}
                            </div>
                          )
                        ) : (
                          <div className="-mx-3 border-t border-neutral-200/90 sm:-mx-4 xl:-mx-5">
                            <SponsorTile
                              joined
                              soundEnabled={soundEnabled}
                              product={null}
                              onOpenProduct={handleOpenProduct}
                              onTrackClick={handleTrackClick}
                              onUpvote={handleUpvote}
                              upvoted={false}
                              onOpenFeaturedSpotModal={() => {
                                setFeaturedModalMode('featured');
                                if (!user) {
                                  setIsSignInModalOpen(true);
                                } else {
                                  setIsFeaturedSpotModalOpen(true);
                                }
                              }}
                            />
                          </div>
                        )
                      )}

                      {/* Single-column row list: joined edge-to-edge rows */}
                      {(() => {
                        type FeedRow = { product: (typeof paginatedProducts)[number]; rank: number };
                        type FeedBlock =
                          | { kind: 'rows'; rows: FeedRow[] }
                          | { kind: 'sponsors'; items: typeof feedFeaturedItems };
                        const blocks: FeedBlock[] = [];
                        paginatedProducts.forEach((p, index) => {
                          const currentRank = startIndex + index + 1;
                          const isLastItem = index === paginatedProducts.length - 1;
                          const featuredAfterThis = feedFeaturedItems.filter((item) => {
                            const pos = featuredPositions[item.id] !== undefined ? featuredPositions[item.id] : featuredPosition;
                            if (pos === currentRank) return true;
                            if (isLastItem && pos > currentRank) return true;
                            return false;
                          });
                          const lastBlock = blocks[blocks.length - 1];
                          if (lastBlock && lastBlock.kind === 'rows') {
                            lastBlock.rows.push({ product: p, rank: currentRank });
                          } else {
                            blocks.push({ kind: 'rows', rows: [{ product: p, rank: currentRank }] });
                          }
                          if (currentPage === 1 && !isEmptyFeatured && featuredAfterThis.length > 0) {
                            blocks.push({ kind: 'sponsors', items: featuredAfterThis });
                          }
                        });

                        return blocks.map((block, blockIndex) => {
                          const isLastBlock = blockIndex === blocks.length - 1;
                          const bleedClass = `-mx-3 border-t border-neutral-200/90 sm:-mx-4 xl:-mx-5 ${
                            isLastBlock && totalPages <= 1
                              ? '-mb-3 [&>*:last-child]:rounded-b-[23px] xl:[&>*:last-child]:rounded-b-none sm:-mb-4'
                              : ''
                          }`;

                          if (block.kind === 'sponsors') {
                            return (
                              <div key={`sponsors-${blockIndex}`} className={`${bleedClass} divide-y divide-neutral-200/80`}>
                                {block.items.map((item) => (
                                  <SponsorTile
                                    key={item.id}
                                    joined
                                    soundEnabled={soundEnabled}
                                    product={item.kind === 'product' ? item.product : null}
                                    onOpenProduct={handleOpenProduct}
                                    onTrackClick={handleTrackClick}
                                    onUpvote={handleUpvote}
                                    upvoted={item.kind === 'product' ? isProductUpvoted(item.product.id, userUpvotes) : false}
                                    onOpenFeaturedSpotModal={() => {
                                      setFeaturedModalMode('featured');
                                      if (!user) {
                                        setIsSignInModalOpen(true);
                                      } else {
                                        setIsFeaturedSpotModalOpen(true);
                                      }
                                    }}
                                  />
                                ))}
                              </div>
                            );
                          }

                          return (
                            <div
                              key={`rows-${blockIndex}`}
                              className={`${bleedClass} divide-y divide-neutral-200/70`}
                            >
                              {block.rows.map(({ product, rank }) => (
                                <ProductRow
                                  key={product.id}
                                  product={product}
                                  rank={rank}
                                  joined
                                  gradientVariant={
                                    rank <= 3
                                      ? selectedWeek?.isCurrent
                                        ? 'amber'
                                        : selectedWeek
                                          ? 'blue'
                                          : 'none'
                                      : 'none'
                                  }
                                  showChristmasCap={false}
                                  soundEnabled={soundEnabled}
                                  showVerified
                                  commentCount={commentCounts[product.id] ?? 0}
                                  onOpen={handleOpenProduct}
                                  onUpvote={handleUpvote}
                                  upvoted={isProductUpvoted(product.id, userUpvotes)}
                                  onTrackClick={handleTrackClick}
                                />
                              ))}
                            </div>
                          );
                        });
                      })()}

                      {/* Homepage Pagination */}
                      {totalPages > 1 && (
                        <div className="pt-3">
                        <Pagination
                          currentPage={currentPage}
                          totalPages={totalPages}
                          totalItems={filteredProducts.length}
                          pageSize={pageSize}
                          onPageChange={(page) => {
                            setCurrentPage(page);
                            const tableSection = document.getElementById('leaderboard-section');
                            if (tableSection) {
                              tableSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            } else {
                              window.scrollTo({ top: 380, behavior: 'smooth' });
                            }
                          }}
                          soundEnabled={soundEnabled}
                        />
                        </div>
                      )}
                    </div>
                  )}

                </div>
              </section>

              {/* ── Latest blog posts (horizontal) ── */}
              <section className="w-auto -mx-4 sm:mx-0 sm:w-full xl:w-auto overflow-hidden rounded-none sm:rounded-3xl xl:rounded-none border-y sm:border border-neutral-200/90 xl:border-x-0 bg-surface px-3 py-4 sm:p-6 xl:px-5 xl:-mx-5 shadow-none sm:shadow-xs xl:shadow-none mt-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-neutral-100">
                  <h2 className="text-sm font-extrabold tracking-tight text-neutral-950 sm:text-lg">
                    Latest from the blog
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click', soundEnabled);
                      setCurrentRoute('blog');
                      try { window.history.pushState('', document.title, '/blog'); } catch { }
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-xs font-bold text-blue-gradient hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
                  {LATEST_BLOG_PREVIEWS.map((post) => (
                    <article
                      key={post.slug}
                      onClick={() => {
                        playSound('click', soundEnabled);
                        setCurrentRoute('blog-post');
                        setBlogSlug(post.slug);
                        try { window.history.pushState('', document.title, `/blog/${post.slug}`); } catch { }
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="group cursor-pointer rounded-2xl border border-neutral-200/90 bg-surface overflow-hidden shadow-2xs transition-all duration-200 hover:bg-blue-50 hover:border-blue-400 hover:shadow-md"
                    >
                      {post.coverImage ? (
                        <div className="aspect-[16/10] w-full overflow-hidden bg-neutral-100">
                          <img
                            src={post.coverImage}
                            alt={post.title}
                            loading="lazy"
                            className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        </div>
                      ) : (
                        <div className="aspect-[16/10] w-full bg-gradient-to-br from-[#0c1222] via-[#0f1738] to-[#1a2580]/40 p-3 flex flex-col justify-between">
                          <p className="text-[11px] font-bold text-white leading-tight line-clamp-3 drop-shadow-xs">
                            {post.title}
                          </p>
                          <span className="text-[9px] font-medium text-blue-200/70">{post.readTime}</span>
                        </div>
                      )}
                      <div className="p-3.5">
                        <h3 className="text-sm font-bold tracking-tight text-neutral-950 group-hover:text-blue-gradient transition-colors leading-snug line-clamp-2">
                          {post.title}
                        </h3>
                        <p className="mt-1.5 text-xs text-neutral-600 leading-relaxed line-clamp-2">
                          {post.tagline}
                        </p>
                        <div className="mt-2 flex items-center gap-1.5 text-[10.5px] text-neutral-500 font-medium">
                          <span>{post.publishedAt}</span>
                          <span>·</span>
                          <span>{post.readTime}</span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              {/* ── Period highlights ── */}
              <div className="w-full space-y-6 pb-2 pt-6">
                <BestOfSection
                  id="last-week-best"
                  title="Last Week's Best"
                  subtitle={
                    lastWeekInfo
                      ? `${lastWeekInfo.label} · ${formatWeekDateRange(lastWeekInfo, 'to')} · ranked by engagement earned that week`
                      : 'The previous launch round'
                  }
                  products={lastWeekBest}
                  emptyMessage={
                    lastWeekInfo
                      ? `No launches were ranked in ${lastWeekInfo.label}.`
                      : "Last week's round hasn't wrapped yet. Winners will appear here when this launch week ends."
                  }
                  soundEnabled={soundEnabled}
                  commentCounts={commentCounts}
                  isLoading={!productsLoaded}
                  onOpenProduct={handleOpenProduct}
                  onUpvote={handleUpvote}
                  isUpvoted={(productId) => isProductUpvoted(productId, userUpvotes)}
                  onTrackClick={handleTrackClick}
                />

                {lastMonthBest.length > 0 && (
                  <BestOfSection
                    id="last-month-best"
                    title="Last Month's Best"
                    subtitle={`${lastMonthLabel} · ranked by upvotes`}
                    products={lastMonthBest}
                    emptyMessage="No launches were ranked last month."
                    soundEnabled={soundEnabled}
                    commentCounts={commentCounts}
                    isLoading={!productsLoaded}
                    onOpenProduct={handleOpenProduct}
                    onUpvote={handleUpvote}
                    isUpvoted={(productId) => isProductUpvoted(productId, userUpvotes)}
                    onTrackClick={handleTrackClick}
                  />
                )}

                <NewsletterCard source="homepage" soundEnabled={soundEnabled} />
              </div>
            </HeroSponsorRails>
          </>
        )}
      </main>

      {/* Footer (rendered for secondary pages; saas-ideas and homepage directory render RichFooter inside their center column) */}
      {activeTab !== 'saas-ideas' && currentRoute !== '/' && (
        <RichFooter
          totalProducts={directoryProducts.length}
          products={directoryProducts}
          soundEnabled={soundEnabled}
          onOpenSubmit={handleOpenSubmit}
          onOpenHowItWorks={() => setIsHowItWorksOpen(true)}
          onSelectCategory={setSelectedCategory}
          onOpenPrivacy={() => {
            setCurrentRoute('/privacy');
            try { window.history.pushState('', document.title, '/privacy'); } catch { }
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenTerms={() => {
            setCurrentRoute('/terms');
            try { window.history.pushState('', document.title, '/terms'); } catch { }
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenPricing={handleOpenPricing}
        />
      )}

      <ProductSearchModal
        products={directoryProducts}
        paidProductIds={paidSubscriberProductIds}
        onSelectProduct={handleOpenProduct}
      />

      {isSignInModalOpen && (
        <React.Suspense fallback={null}>
          <SignInModal
            isOpen={isSignInModalOpen}
            onClose={() => setIsSignInModalOpen(false)}
            onSignIn={handleSignIn}
          />
        </React.Suspense>
      )}

      {isVerifiedLaunchModalOpen && (
        <React.Suspense fallback={null}>
          <VerifiedLaunchModal
            isOpen={isVerifiedLaunchModalOpen}
            onClose={() => setIsVerifiedLaunchModalOpen(false)}
            user={user}
            allProducts={products}
            allSubmissions={submissions}
            soundEnabled={soundEnabled}
            onOpenSubmit={() => {
              setIsVerifiedLaunchModalOpen(false);
              handleOpenSubmit();
            }}
          />
        </React.Suspense>
      )}

      {/* Share Modal */}
      {!!shareProduct && (
        <React.Suspense fallback={null}>
          <ShareModal
            product={shareProduct}
            isOpen={!!shareProduct}
            onClose={() => setShareProduct(null)}
            soundEnabled={soundEnabled}
          />
        </React.Suspense>
      )}

      {/* How It Works Modal */}
      {isHowItWorksOpen && (
        <React.Suspense fallback={null}>
          <HowItWorksModal
            isOpen={isHowItWorksOpen}
            onClose={() => setIsHowItWorksOpen(false)}
            onOpenSubmit={() => {
              setIsHowItWorksOpen(false);
              handleOpenSubmit();
            }}
            soundEnabled={soundEnabled}
          />
        </React.Suspense>
      )}

      {/* Featured Spot Modal */}
      {isFeaturedSpotModalOpen && (
        <React.Suspense fallback={null}>
          <FeaturedSpotModal
            isOpen={isFeaturedSpotModalOpen}
            onClose={() => setIsFeaturedSpotModalOpen(false)}
            products={products}
            user={user}
            mode={featuredModalMode}
            featuredProductIds={featuredProductIds}
            initialTier={featuredInitialTier}
            soundEnabled={soundEnabled}
            onActivateSponsor={handleActivateSponsorTrial}
            onActivateFeatured={handleActivateFeatured}
            onOpenSignInModal={() => {
              setIsFeaturedSpotModalOpen(false);
              setIsSignInModalOpen(true);
            }}
            onOpenSubmitModal={() => {
              setIsFeaturedSpotModalOpen(false);
              handleOpenSubmit();
            }}
          />
        </React.Suspense>
      )}

      {/* Dedicated SaaS Ideas Sponsor Modal ($99/mo) */}
      {isSaaSIdeasSponsorModalOpen && (
        <React.Suspense fallback={null}>
          <SaaSIdeasSponsorModal
            isOpen={isSaaSIdeasSponsorModalOpen}
            onClose={() => setIsSaaSIdeasSponsorModalOpen(false)}
            soundEnabled={soundEnabled}
            defaultEmail={user?.email || ''}
            user={user}
            onRequireSignIn={() => setIsSignInModalOpen(true)}
          />
        </React.Suspense>
      )}

      {siteReviewWidget}
      {newsletterFloatingPopup}

    </div>
  );
}
