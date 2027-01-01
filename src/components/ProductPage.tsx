import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Product, Comment } from '../types';
import { 
  ExternalLink, 
  Layers, 
  Sparkles, 
  ChevronRight, 
  ChevronLeft, 
  X, 
  MessageSquareQuote, 
  MessageCircle, 
  MessageSquare,
  Send,
  Target,
  Users,
  CheckCircle2,
  LogIn,
  User as UserIcon,
  Video,
  Play,
  ChevronUp,
  Tag,
  Copy,
  Check,
  Flame,
  Compass,
  Calendar,
  TrendingUp,
  CornerDownRight,
  Heart,
  Share2,
  AlertCircle,
  Zap,
  Info,
  RotateCw,
  Rocket,
  Loader2,
  Clock,
  BarChart3,
  Lock,
  MousePointerClick,
  Award,
  Download,
  ArrowUpRight,
  Triangle,
  Eye,
} from 'lucide-react';
import { playSound } from '../utils/sound';
import { ProductLogo } from './ProductLogo';
import { ComingSoonLaunchView } from './ComingSoonLaunchView';
import { BorderBeam } from './BorderBeam';
import { RichText } from './RichText';
import { ProductAskAi } from './ProductAskAi';
import { sanitizeRichText, richTextToPlain } from '../utils/richText';
import { VerifiedBadge } from './VerifiedBadge';
import { ProductRow, timeAgo } from './ProductRow';
import { applyPageSeo } from '../utils/pageSeo';
import { stripMarkup } from '../utils/plainCopy';
import { productSeo, SITE_URL } from '../utils/coreSeo';
import { formatOutboundUrl, trackOutboundClick } from '../utils/referral';
import { redirectToCheckout } from '../utils/whop';
import { getWeekInfo, getWeekByNumber, isInWeek } from '../utils/weeks';
import { navigateTo, scrollMainToTop } from '../utils/nav';
import {
  fetchClickEvents,
  fetchProductViewCount,
  fetchUpvoteEvents,
  fetchViewEvents,
  incrementProductViewsDirect,
} from '../utils/db';
import type { ClickEvent, UpvoteEvent, ViewEvent } from '../utils/db';

function getVideoEmbedUrl(url?: string): { type: 'iframe' | 'video' | 'link'; embedUrl: string } | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  // YouTube: watch?v=ID or youtu.be/ID or youtube.com/embed/ID or shorts/ID
  const ytMatch = trimmed.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/|youtube\.com\/shorts\/)([^"&?\/ ]{11})/i);
  if (ytMatch && ytMatch[1]) {
    return { type: 'iframe', embedUrl: `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?autoplay=0&rel=0` };
  }

  // Loom: loom.com/share/ID or loom.com/embed/ID
  const loomMatch = trimmed.match(/loom\.com\/(?:share|embed)\/([a-zA-Z0-9]+)/i);
  if (loomMatch && loomMatch[1]) {
    return { type: 'iframe', embedUrl: `https://www.loom.com/embed/${loomMatch[1]}` };
  }

  // Vimeo: vimeo.com/ID
  const vimeoMatch = trimmed.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^\/]*)\/videos\/|album\/(\d+)\/video\/|)(\d+)/i);
  if (vimeoMatch && (vimeoMatch[3] || vimeoMatch[2])) {
    const id = vimeoMatch[3] || vimeoMatch[2];
    return { type: 'iframe', embedUrl: `https://player.vimeo.com/video/${id}` };
  }

  // Direct MP4 / WebM video
  if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(trimmed)) {
    return { type: 'video', embedUrl: trimmed };
  }

  return { type: 'link', embedUrl: trimmed };
}

const AVATAR_GRADIENTS = [
  'bg-blue-gradient',
  'bg-gradient-to-tr from-violet-600 to-purple-600',
  'bg-gradient-to-tr from-indigo-500 to-blue-600',
  'bg-gradient-to-tr from-sky-500 to-blue-700',
  'bg-gradient-to-tr from-blue-700 to-slate-800',
];

function parsePersonas(text?: string): string[] {
  if (!text) return [];
  const cleaned = text
    .replace(/^(specially crafted for|crafted for|ideal for|built for|designed for|for)\s+/i, '')
    .replace(/\.$/, '')
    .trim();
  const rawParts = cleaned.split(/,\s*(?:and\s+)?|;\s*|\s+and\s+/i);
  return rawParts
    .map((p) => p.trim())
    .filter((p) => p.length > 1 && p.length < 60)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1));
}

const escapeHtmlText = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

interface DescriptionParts {
  /** Short first sentence shown larger, above the body text. */
  lead: string;
  /** Sanitized HTML for the body paragraphs. */
  bodyHtml: string;
}

/**
 * Listings often store the whole description as one long paragraph (or as plain
 * text with <br>). That reads as a wall of text, so this breaks the single-block
 * case into short paragraphs and lifts the first sentence into a lead line.
 * Descriptions that already have paragraphs, headings or lists are left as-is.
 */
function describeProductDescription(cleanHtml: string): DescriptionParts {
  if (!cleanHtml) return { lead: '', bodyHtml: '' };

  const hasBlocks = /<(ul|ol|h2|h3|h4|blockquote|pre)[\s>]/i.test(cleanHtml);
  const paragraphCount = (cleanHtml.match(/<p[\s>]/gi) || []).length;
  if (hasBlocks || paragraphCount > 1) return { lead: '', bodyHtml: cleanHtml };

  // Turn line breaks into spaces first, so words and sentences keep their gap.
  const spaced = cleanHtml
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|li|h2|h3|h4|blockquote|pre)>/gi, ' ');
  const plain = richTextToPlain(spaced).replace(/\s+/g, ' ').trim();
  if (!plain) return { lead: '', bodyHtml: cleanHtml };
  if (plain.length < 420) return { lead: '', bodyHtml: cleanHtml };

  const sentences = (plain.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) || [])
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  if (sentences.length < 4) return { lead: '', bodyHtml: cleanHtml };

  // Pack sentences into paragraphs of about 3 sentences / 320 characters.
  const pack = (list: string[]): string[] => {
    const out: string[] = [];
    let current = '';
    let count = 0;
    for (const sentence of list) {
      const next = current ? `${current} ${sentence}` : sentence;
      if (current && (next.length > 320 || count >= 3)) {
        out.push(current);
        current = sentence;
        count = 1;
      } else {
        current = next;
        count += 1;
      }
    }
    if (current) out.push(current);
    return out;
  };

  let lead = '';
  let bodySentences = sentences;
  if (sentences[0].length >= 30 && sentences[0].length <= 200) {
    lead = sentences[0];
    bodySentences = sentences.slice(1);
  }

  const paragraphs = pack(bodySentences);
  if (paragraphs.length === 0) return { lead: '', bodyHtml: cleanHtml };

  return {
    lead,
    bodyHtml: paragraphs.map((paragraph) => `<p>${escapeHtmlText(paragraph)}</p>`).join(''),
  };
}

const CommentAvatar: React.FC<{
  avatarUrl?: string;
  name?: string;
  className?: string;
  fallbackClassName?: string;
}> = ({
  avatarUrl,
  name = 'User',
  className = 'h-8 w-8 shrink-0 rounded-full object-cover border border-neutral-200/80 bg-neutral-100 shadow-2xs',
  fallbackClassName,
}) => {
  const [hasError, setHasError] = useState(false);
  const initial = (name || 'U').trim().slice(0, 1).toUpperCase() || 'U';
  const charCode = initial.charCodeAt(0) || 0;
  const gradientClass = AVATAR_GRADIENTS[charCode % AVATAR_GRADIENTS.length];

  if (avatarUrl && !hasError) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        width={40}
        height={40}
        className={className}
        onError={() => setHasError(true)}
      />
    );
  }

  return (
    <div
      className={
        fallbackClassName ||
        `flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${gradientClass} text-[11px] font-black text-white shadow-2xs select-none`
      }
    >
      {initial}
    </div>
  );
};

interface ProductPageProps {
  product: Product;
  topProduct: Product;
  allProducts: Product[];
  sponsors?: Product[];
  comments: Comment[];
  soundEnabled: boolean;
  isSignedIn?: boolean;
  isAdmin?: boolean;
  userName?: string;
  userEmail?: string;
  userAvatar?: string;
  userId?: string;
  isOwner?: boolean;
  onOpenSignIn?: () => void;
  onBack: () => void;
  onSelectProduct: (product: Product) => void;
  onShare: (product: Product) => void;
  onTrackClick: (productId: string, url: string) => void;
  onAddComment: (productId: string, content: string, userName: string, userEmail?: string, userAvatar?: string) => void;
  onUpvote?: (product: Product) => void;
  isUpvoted?: boolean;
  commentCounts?: Record<string, number>;
  isProductUpvotedFn?: (productId: string) => boolean;
  onOpenFeaturedSpotModal?: () => void;
}

export const ProductPage: React.FC<ProductPageProps> = ({
  product,
  allProducts,
  sponsors,
  comments,
  soundEnabled,
  isSignedIn = false,
  isAdmin = false,
  userName,
  userEmail,
  userAvatar,
  userId,
  isOwner: isOwnerProp,
  onOpenSignIn,
  onBack,
  onSelectProduct,
  onShare,
  onTrackClick,
  onAddComment,
  onUpvote,
  isUpvoted = false,
  commentCounts,
  isProductUpvotedFn,
  onOpenFeaturedSpotModal,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'discussion' | 'analytics'>('overview');
  const isAdminViewer = Boolean(
    isAdmin || userEmail?.trim().toLowerCase() === 'joelpillar88@gmail.com'
  );
  const [analyticsRange, setAnalyticsRange] = useState<7 | 30 | 90>(30);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [viewTotal, setViewTotal] = useState<number | null>(null);
  const [viewEvents, setViewEvents] = useState<ViewEvent[]>([]);
  const [upvoteEvents, setUpvoteEvents] = useState<UpvoteEvent[]>([]);
  const [clickEvents, setClickEvents] = useState<ClickEvent[]>([]);

  // Record one listing page visit per session (no-op before migration 056 runs)
  useEffect(() => {
    if (!product?.id || product.id.startsWith('spn_')) return;
    const key = `topsaas_viewed_${product.id}`;
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(key)) return;
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, '1');
    } catch {}
    incrementProductViewsDirect(product.id).then((count) => {
      if (typeof count === 'number') setViewTotal(count);
    }).catch(() => {});
  }, [product?.id]);

  // Load startup-specific analytics events only for admin viewing the Analytics tab
  useEffect(() => {
    if (!isAdminViewer || activeTab !== 'analytics' || !product?.id) return;
    let alive = true;
    setAnalyticsLoading(true);
    Promise.all([
      fetchProductViewCount(product.id),
      fetchViewEvents([product.id], true),
      fetchUpvoteEvents([product.id], true),
      fetchClickEvents([product.id], true),
    ])
      .then(([totalViews, vRows, uRows, cRows]) => {
        if (!alive) return;
        setViewTotal(totalViews);
        setViewEvents(vRows);
        setUpvoteEvents(uRows);
        setClickEvents(cRows);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setAnalyticsLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [isAdminViewer, activeTab, product?.id]);

  const adminStartupAnalytics = useMemo(() => {
    const dayMs = 86_400_000;
    const now = Date.now();
    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);
    const startMs = todayStart.getTime() - (analyticsRange - 1) * dayMs;

    const inRange = (ts: number) => ts >= startMs && ts <= now + dayMs;
    const rangeViews = viewEvents.filter((e) => inRange(e.createdAt));
    const rangeUpvotes = upvoteEvents.filter((e) => inRange(e.createdAt));
    const rangeClicks = clickEvents.filter((e) => inRange(e.createdAt));

    const buckets = Array.from({ length: analyticsRange }, (_, i) => {
      const bucketStart = startMs + i * dayMs;
      const bucketEnd = bucketStart + dayMs;
      const label = new Date(bucketStart).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      });
      return {
        label,
        views: rangeViews.filter((e) => e.createdAt >= bucketStart && e.createdAt < bucketEnd).length,
        upvotes: rangeUpvotes.filter((e) => e.createdAt >= bucketStart && e.createdAt < bucketEnd).length,
        clicks: rangeClicks.filter((e) => e.createdAt >= bucketStart && e.createdAt < bucketEnd).length,
      };
    });

    const maxBucketTotal = Math.max(
      1,
      ...buckets.map((b) => b.views + b.upvotes + b.clicks)
    );

    const totalUpvotes = product.upvotes ?? 0;
    const totalClicks = product.clicks ?? 0;
    const resolvedTotalViews =
      typeof viewTotal === 'number' ? viewTotal : viewEvents.length;
    const ctr =
      resolvedTotalViews > 0
        ? `${((totalClicks / resolvedTotalViews) * 100).toFixed(1)}%`
        : '—';
    const clicksPerUpvote =
      totalUpvotes > 0 ? `${(totalClicks / totalUpvotes).toFixed(2)}x` : '—';

    const rankedAll = [...allProducts].sort((a, b) => (b.upvotes ?? 0) - (a.upvotes ?? 0));
    const overallRank = rankedAll.findIndex((p) => p.id === product.id) + 1;
    const primaryCat = (product.category || '').split(',')[0]?.trim();
    const catPeers = primaryCat
      ? rankedAll.filter((p) => (p.category || '').toLowerCase().includes(primaryCat.toLowerCase()))
      : [];
    const categoryRank = primaryCat
      ? catPeers.findIndex((p) => p.id === product.id) + 1
      : 0;

    return {
      resolvedTotalViews,
      totalUpvotes,
      totalClicks,
      periodViews: rangeViews.length,
      periodUpvotes: rangeUpvotes.length,
      periodClicks: rangeClicks.length,
      ctr,
      clicksPerUpvote,
      buckets,
      maxBucketTotal,
      overallRank,
      totalListed: rankedAll.length,
      categoryRank,
      categoryTotal: catPeers.length,
      primaryCat,
    };
  }, [allProducts, analyticsRange, clickEvents, product.category, product.clicks, product.id, product.upvotes, upvoteEvents, viewEvents, viewTotal]);
  const [commentText, setCommentText] = useState('');
  const [commentUpvotes, setCommentUpvotes] = useState<Record<string, number>>({});
  const [likedComments, setLikedComments] = useState<Record<string, boolean>>({});
  const commentInputRef = useRef<HTMLTextAreaElement>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [copiedOffer, setCopiedOffer] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const handleCopyLink = () => {
    playSound('click', soundEnabled);
    try {
      if (typeof window !== 'undefined') {
        navigator.clipboard.writeText(window.location.href);
        setLinkCopied(true);
        setTimeout(() => setLinkCopied(false), 2000);
      }
    } catch {}
    onShare(product);
  };

  const primaryCategory = useMemo(() => {
    if (!product.category) return 'SaaS';
    return product.category.split(',')[0].trim() || 'SaaS';
  }, [product.category]);

  const launchWeekInfo = useMemo(() => {
    return product.scheduledLaunchWeek
      ? getWeekByNumber(product.scheduledLaunchWeek)
      : getWeekInfo(product.createdAt);
  }, [product.scheduledLaunchWeek, product.createdAt]);

  // Owner verification: only the owner of this product sees the relaunch control
  const isOwner = Boolean(
    isOwnerProp ||
    product.isUserOwned ||
    (userId && product.submittedBy === userId) ||
    (userEmail && product.submittedBy && product.submittedBy.toLowerCase() === userEmail.toLowerCase())
  );

  // Launch Week Window: rounds reset Sunday 23:59:59 / Monday 00:00.
  // The relaunch prompt activates as we approach another launch week (Friday 00:00 through Sunday 23:59:59 - last 72h).
  const currentWeek = useMemo(() => getWeekInfo(Date.now()), []);
  const nowMs = Date.now();
  const isRelaunchWindow = nowMs >= currentWeek.end - 3 * 86400000;
  const msUntilNextRound = Math.max(0, currentWeek.end - nowMs);
  const daysUntilNextRound = Math.max(1, Math.ceil(msUntilNextRound / 86400000));
  const nextWeekNumber = currentWeek.weekNumber + 1;

  // Did this product launch in the current active calendar week?
  const isLaunchedInCurrentRound = useMemo(() => {
    if (product.scheduledLaunchWeek != null) {
      return Number(product.scheduledLaunchWeek) === currentWeek.weekNumber;
    }
    if (product.createdAt && isInWeek(product.createdAt, currentWeek)) return true;
    if (product.lastRelaunchedAt && isInWeek(product.lastRelaunchedAt, currentWeek)) return true;
    return false;
  }, [product.scheduledLaunchWeek, product.createdAt, product.lastRelaunchedAt, currentWeek]);

  // Natural timing flow:
  // Only shows when it's approaching another launch week (Friday 00:00 through Sunday 23:59:59 - last 72h),
  // OR when the product is from an older week and inactive, OR when already auto-relaunching.
  const shouldShowRelaunchBanner = isOwner && (
    product.autoRelaunch ||
    !isLaunchedInCurrentRound ||
    isRelaunchWindow
  );

  useEffect(() => {
    setActiveTab('overview');
  }, [product.id]);

  const [isRelaunchModalOpen, setIsRelaunchModalOpen] = useState(false);
  const [isStartingRelaunch, setIsStartingRelaunch] = useState(false);
  const [relaunchEmail, setRelaunchEmail] = useState(userEmail || '');

  // Keep relaunch email in sync if userEmail loads
  useEffect(() => {
    if (userEmail && !relaunchEmail) {
      setRelaunchEmail(userEmail);
    }
  }, [userEmail]);

  const handleStartRelaunchCheckout = async () => {
    setIsStartingRelaunch(true);
    playSound('click', soundEnabled);
    try {
      await redirectToCheckout({
        planType: 'weekly_relaunch',
        productName: product.name,
        targetProductId: product.id,
        customerEmail: relaunchEmail.trim() || userEmail || undefined,
      });
    } catch (err) {
      console.error('Relaunch checkout error:', err);
      const returnUrl = encodeURIComponent(
        `${window.location.origin}/payment-success?plan=weekly_relaunch&product=${encodeURIComponent(product.name)}&target_product_id=${encodeURIComponent(product.id)}`
      );
      const email = relaunchEmail.trim() || userEmail || '';
      const emailParam = email ? `&email=${encodeURIComponent(email)}` : '';
      window.location.href = `https://whop.com/checkout/plan_81SmEHd2w16EG?redirect_url=${returnUrl}${emailParam}`;
    }
  };

  // Dynamic SEO & SoftwareApplication JSON-LD schema for AEO / GEO
  useEffect(() => {
    // Schema.org SoftwareApplication JSON-LD
    const app: Record<string, unknown> = {
      '@type': ['Product', 'SoftwareApplication'],
      name: product.name,
      description:
        stripMarkup(product.description || '') ||
        stripMarkup(product.tagline || '') ||
        `Discover ${product.name} on TopSAAS`,
      url: product.url,
      applicationCategory: product.category || 'BusinessApplication',
      operatingSystem: 'All',
      brand: {
        '@type': 'Brand',
        name: product.name,
      },
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
        category: product.pricingModel || 'Freemium',
        availability: 'https://schema.org/InStock',
      },
    };

    if (product.logoUrl) {
      app.image = product.logoUrl;
    }
    if (product.screenshots && product.screenshots.length > 0) {
      app.screenshot = product.screenshots[0];
    }
    if (product.creatorName) {
      app.author = {
        '@type': 'Person',
        name: product.creatorName,
      };
    }
    if (typeof product.upvotes === 'number' && product.upvotes > 0) {
      app.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: '4.8',
        reviewCount: Math.max(1, product.upvotes),
        bestRating: '5',
        worstRating: '1',
      };
    }

    const seo = productSeo(product);

    return applyPageSeo({
      ...seo,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          app,
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Directory', item: `${SITE_URL}/` },
              { '@type': 'ListItem', position: 2, name: product.name, item: seo.canonical },
            ],
          },
        ],
      },
      jsonLdId: `product-jsonld-${product.id}`,
    });
  }, [product]);

  const hasLinks = /(https?:\/\/|www\.|\.[a-z]{2,}\/)/i.test(commentText);

  const handlePostComment = () => {
    if (!commentText.trim()) return;
    if (hasLinks) return;
    if (!isSignedIn) {
      playSound('click', soundEnabled);
      onOpenSignIn?.();
      return;
    }
    const authorName = userName || userEmail?.split('@')[0] || 'User';
    playSound('click', soundEnabled);
    onAddComment(product.id, commentText.trim(), authorName, userEmail, userAvatar);
    setCommentText('');
  };

  const handleToggleCommentLike = (commentId: string) => {
    playSound('click', soundEnabled);
    setLikedComments((prev) => {
      const isCurrentlyLiked = Boolean(prev[commentId]);
      setCommentUpvotes((curr) => ({
        ...curr,
        [commentId]: Math.max(0, (curr[commentId] || 0) + (isCurrentlyLiked ? -1 : 1)),
      }));
      return {
        ...prev,
        [commentId]: !isCurrentlyLiked,
      };
    });
  };

  const handleReplyTo = (author: string) => {
    playSound('click', soundEnabled);
    setCommentText((prev) => (prev ? `${prev.trim()} @${author} ` : `@${author} `));
    commentInputRef.current?.focus();
  };

  const handleCopyOfferCode = (code: string) => {
    playSound('click', soundEnabled);
    try {
      navigator.clipboard.writeText(code);
    } catch {}
    setCopiedOffer(true);
    setTimeout(() => setCopiedOffer(false), 2000);
  };

  // Up to 10 relevant launches: exact category matches first, then semantic/keyword similarity, then top directory fallbacks
  const relatedProducts = useMemo(() => {
    const LIMIT = 10;
    const candidates = allProducts.filter(
      (p) => p.id !== product.id && !p.isSponsorOnly
    );
    if (candidates.length === 0) return [];

    const productCats = (product.category || '')
      .split(',')
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean);
    const primaryLower = primaryCategory.toLowerCase();

    const exactCategoryMatches = candidates
      .filter((p) => {
        if (productCats.length === 0 || !p.category) return false;
        const pCats = p.category.split(',').map((c) => c.trim().toLowerCase());
        return pCats.some((c) => productCats.includes(c));
      })
      .sort((a, b) => {
        const upvoteDiff = (b.upvotes ?? 0) - (a.upvotes ?? 0);
        if (upvoteDiff !== 0) return upvoteDiff;
        const aPrimary = a.category?.split(',').map((c) => c.trim().toLowerCase()).includes(primaryLower) ? 0 : 1;
        const bPrimary = b.category?.split(',').map((c) => c.trim().toLowerCase()).includes(primaryLower) ? 0 : 1;
        if (aPrimary !== bPrimary) return aPrimary - bPrimary;
        return (a.rank ?? 9999) - (b.rank ?? 9999);
      });

    if (exactCategoryMatches.length >= LIMIT) {
      return exactCategoryMatches.slice(0, LIMIT);
    }

    const chosenIds = new Set(exactCategoryMatches.map((p) => p.id));
    const stopWords = new Set([
      'the', 'and', 'for', 'with', 'your', 'that', 'this', 'from', 'into',
      'you', 'are', 'app', 'tool', 'tools', 'saas', 'platform', 'software',
      'free', 'one', 'all', 'more', 'most', 'online', 'web', 'best',
    ]);
    const sourceTokens = new Set(
      `${product.name} ${product.tagline || ''} ${product.category || ''} ${product.targetAudience || ''}`
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length > 2 && !stopWords.has(t))
    );

    const remaining = candidates.filter((p) => !chosenIds.has(p.id));
    const semanticScored = remaining
      .map((p) => {
        const text = `${p.name} ${p.tagline || ''} ${p.category || ''}`
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, ' ');
        const words = new Set(text.split(/\s+/).filter(Boolean));
        let overlap = 0;
        for (const tok of sourceTokens) {
          if (words.has(tok)) overlap += 1;
        }
        return { product: p, overlap };
      })
      .sort((a, b) => {
        if (b.overlap !== a.overlap) return b.overlap - a.overlap;
        const upvoteDiff = (b.product.upvotes ?? 0) - (a.product.upvotes ?? 0);
        if (upvoteDiff !== 0) return upvoteDiff;
        return (a.product.rank ?? 9999) - (b.product.rank ?? 9999);
      })
      .map((item) => item.product);

    return [...exactCategoryMatches, ...semanticScored].slice(0, LIMIT);
  }, [allProducts, product.id, product.name, product.tagline, product.category, product.targetAudience, primaryCategory]);

  // Media gallery (demo video + screenshots unified horizontally)
  const galleryRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);

  const videoData = useMemo(() => getVideoEmbedUrl(product.demoVideoUrl), [product.demoVideoUrl]);
  const screenshots = product.screenshots || [];
  const totalMediaCount = (videoData ? 1 : 0) + screenshots.length;

  const updateScrollState = () => {
    if (!galleryRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = galleryRef.current;
    setCanScrollLeft(scrollLeft > 10);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);

    const itemWidth = clientWidth * 0.85;
    if (itemWidth > 0) {
      const idx = Math.round(scrollLeft / itemWidth);
      setActiveMediaIndex(Math.max(0, Math.min(idx, totalMediaCount - 1)));
    }
  };

  useEffect(() => {
    updateScrollState();
    const el = galleryRef.current;
    if (el) {
      el.addEventListener('scroll', updateScrollState, { passive: true });
      window.addEventListener('resize', updateScrollState);
      return () => {
        el.removeEventListener('scroll', updateScrollState);
        window.removeEventListener('resize', updateScrollState);
      };
    }
  }, [totalMediaCount]);

  const handleScrollMedia = (direction: 'left' | 'right') => {
    playSound('click', soundEnabled);
    if (!galleryRef.current) return;
    const container = galleryRef.current;
    const scrollAmount = container.clientWidth * 0.85;
    container.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  const scrollToMediaIndex = (index: number) => {
    playSound('click', soundEnabled);
    if (!galleryRef.current) return;
    const container = galleryRef.current;
    const items = container.querySelectorAll<HTMLElement>('[data-media-item]');
    if (items[index]) {
      items[index].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      setActiveMediaIndex(index);
    }
  };

  const isPendingLaunch =
    product.submissionStatus === 'under_review' ||
    (product.scheduledLaunchDate != null && Number(product.scheduledLaunchDate) > Date.now());

  if (isPendingLaunch) {
    return (
      <ComingSoonLaunchView
        id={product.id}
        name={product.name}
        tagline={product.tagline}
        url={product.url}
        logoUrl={product.logoUrl}
        scheduledLaunchWeek={product.scheduledLaunchWeek}
        scheduledLaunchDate={product.scheduledLaunchDate}
        soundEnabled={soundEnabled}
        onExploreLive={() => navigateTo('/')}
      />
    );
  }

  return (
    <div className="w-full space-y-4 sm:space-y-5 min-w-0 font-sans pb-6">
      {/* Top Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-neutral-500 py-1">
        <button
          type="button"
          onClick={() => {
            playSound('click', soundEnabled);
            navigateTo('/');
          }}
          className="hover:text-neutral-950 transition-colors cursor-pointer font-normal"
        >
          Home
        </button>
        <span className="text-neutral-300 select-none">/</span>
        <button
          type="button"
          onClick={() => {
            playSound('click', soundEnabled);
            navigateTo('/categories');
          }}
          className="hover:text-neutral-950 transition-colors cursor-pointer font-normal"
        >
          Categories
        </button>
        <span className="text-neutral-300 select-none">/</span>
        <button
          type="button"
          onClick={() => {
            playSound('click', soundEnabled);
            navigateTo(`/?category=${encodeURIComponent(primaryCategory)}`);
          }}
          className="hover:text-neutral-950 transition-colors cursor-pointer font-normal"
        >
          {primaryCategory}
        </button>
        <span className="text-neutral-300 select-none">/</span>
        <span className="text-neutral-950 font-bold truncate max-w-[160px] sm:max-w-md">
          {product.name}
        </span>
      </nav>

      {/* Main Single-Column Document Flow */}
      <div className="w-full space-y-5 sm:space-y-6 min-w-0">
        {/* Header Hero Section */}
        <div className="pt-2 sm:pt-3">
          <div className="flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-5">
            {/* Logo */}
            <div className="relative h-18 w-18 sm:h-20 sm:w-20 shrink-0 overflow-hidden rounded-2xl border border-neutral-200/90 bg-surface p-2.5 shadow-2xs flex items-center justify-center">
              <ProductLogo
                src={product.logoUrl}
                alt={product.name}
                containerClassName="flex h-full w-full items-center justify-center bg-transparent relative"
                iconClassName="h-8 w-8 sm:h-10 sm:w-10 text-neutral-500 shrink-0"
              />
            </div>

            {/* Titles, Tagline, Metadata & Actions */}
            <div className="space-y-1.5 sm:space-y-2 min-w-0 flex-1">
              {/* Product Name & Badges */}
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950 truncate">
                  {product.name}
                </h1>
                {(product.featured || product.isSponsored) ? (
                  <VerifiedBadge
                    variant="gold"
                    className="h-5 w-5 sm:h-6 sm:w-6 shrink-0"
                    title={product.isSponsored ? 'Golden Verified Sponsor' : 'Featured Verified'}
                  />
                ) : (
                  product.verified && (
                    <VerifiedBadge className="h-5 w-5 sm:h-6 sm:w-6 shrink-0" title="Verified Startup" />
                  )
                )}
                {product.featured && !product.isSponsored && (
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-bold tracking-tight text-amber-800 select-none">
                    <span>Featured</span>
                  </span>
                )}
                {product.isSponsored && (
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-ink-900 px-2 py-0.5 text-xs font-bold tracking-tight text-white shadow-xs select-none">
                    <span>Sponsored</span>
                  </span>
                )}
                {(product.autoRelaunch || product.isRelaunched) && !product.isSponsored && (
                  <span
                    className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-neutral-400 select-none"
                    title="Relaunched tool in this weekly round"
                  >
                    <Rocket className="h-3.5 w-3.5 text-neutral-400/80 shrink-0" />
                    <span>Relaunched</span>
                  </span>
                )}
                {product.offerDiscount && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-2 py-0.5 text-xs font-black tracking-tight text-white shadow-xs shadow-orange-500/25 select-none">
                    <Flame className="h-3 w-3 fill-white stroke-white shrink-0" />
                    <span>{product.offerDiscount}</span>
                  </span>
                )}
              </div>

              {/* Tagline */}
              <p className="text-sm sm:text-base font-normal text-neutral-600 max-w-2xl leading-relaxed">
                {product.tagline}
              </p>

              {/* Metadata Line: Paid · SaaS · Week 48 */}
              <div className="flex items-center flex-wrap gap-2 text-xs sm:text-sm text-neutral-500 font-normal pt-0.5">
                <span>{product.pricingModel || 'Paid'}</span>
                <span className="text-neutral-300 select-none">·</span>
                <span>{primaryCategory}</span>
                <span className="text-neutral-300 select-none">·</span>
                <span>Week {launchWeekInfo.weekNumber}</span>

                {/* Built By Founder Hero Badge */}
                {product.creatorName && (
                  <>
                    <span className="text-neutral-300 select-none">·</span>
                    <span className="inline-flex items-center gap-1.5 text-neutral-600 font-medium">
                      {product.creatorAvatar && (
                        <CommentAvatar
                          avatarUrl={product.creatorAvatar}
                          name={product.creatorName}
                          className="h-4 w-4 shrink-0 rounded-full object-cover border border-neutral-200"
                          fallbackClassName="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-gradient text-[8px] font-black text-white"
                        />
                      )}
                      <span className="text-neutral-400">Built by</span>
                      {product.creatorXHandle ? (
                        <a
                          href={`https://x.com/${product.creatorXHandle.replace('@', '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-neutral-900 hover:text-blue-gradient hover:underline transition-colors"
                          title={`Follow @${product.creatorXHandle.replace('@', '')} on X`}
                        >
                          {product.creatorName}
                        </a>
                      ) : (
                        <span className="font-semibold text-neutral-900">{product.creatorName}</span>
                      )}
                      {product.creatorRole && (
                        <span className="text-[9px] font-semibold text-blue-gradient bg-mint-500/10 border border-mint-500/25 px-1.5 py-0.2 rounded whitespace-nowrap">
                          {product.creatorRole}
                        </span>
                      )}
                    </span>
                  </>
                )}
              </div>

              {/* Social Links (if any) */}
              {(product.twitterHandle || (product.socials && product.socials.length > 0)) && (
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                  {product.twitterHandle && !product.socials?.some((s) => s.platform === 'x') && (
                    <a
                      href={`https://x.com/${product.twitterHandle.replace('@', '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[11px] font-semibold text-neutral-700 hover:border-neutral-300 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
                    >
                      <span>X {product.twitterHandle.startsWith('@') ? product.twitterHandle : `@${product.twitterHandle}`}</span>
                    </a>
                  )}

                  {product.socials?.map((s, idx) => {
                    const name = (() => {
                      switch (s.platform) {
                        case 'x': return 'X (Twitter)';
                        case 'linkedin': return 'LinkedIn';
                        case 'youtube': return 'YouTube';
                        case 'reddit': return 'Reddit';
                        case 'product_hunt': return 'Product Hunt';
                        case 'github': return 'GitHub';
                        case 'discord': return 'Discord';
                        case 'app_store': return 'App Store';
                        case 'play_store': return 'Google Play';
                        case 'chrome_web_store': return 'Chrome Extension';
                        default: return s.platform;
                      }
                    })();
                    return (
                      <a
                        key={`${s.platform}-${idx}`}
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[11px] font-semibold text-neutral-700 hover:border-neutral-300 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
                      >
                        <span>{name}</span>
                        <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                      </a>
                    );
                  })}
                </div>
              )}

              {/* Action Buttons Row */}
              <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2.5 pt-3">
                {/* Visit website */}
                <a
                  href={formatOutboundUrl(product.url, {
                    campaign: 'product_page',
                    productId: product.id,
                    productName: product.name,
                  })}
                  target="_blank"
                  rel="noopener"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    trackOutboundClick(product.id, product.url, product.name, onTrackClick);
                  }}
                  className="btn-primary inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-xl px-3 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs cursor-pointer min-h-[38px] sm:min-h-[42px] whitespace-nowrap shrink-0"
                >
                  <span>Visit website</span>
                  <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </a>

                {/* Upvote button */}
                {onUpvote ? (
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click', soundEnabled);
                      onUpvote(product);
                    }}
                    className={`inline-flex items-center gap-1.5 sm:gap-2 rounded-xl px-2.5 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-bold transition-all cursor-pointer active:scale-95 border min-h-[38px] sm:min-h-[42px] shadow-2xs whitespace-nowrap shrink-0 ${
                      isUpvoted
                        ? 'bg-blue-gradient border-mint-400 text-white'
                        : 'bg-surface border-neutral-200 text-neutral-800 hover:border-neutral-300 hover:bg-neutral-50'
                    }`}
                    title={!isSignedIn ? 'Sign in to upvote' : (isUpvoted ? 'Remove upvote' : 'Upvote product')}
                  >
                    <Triangle className={`h-3 w-3 fill-current ${isUpvoted ? 'text-white' : 'text-neutral-700'}`} />
                    <span className="font-mono-num font-black">{(product.upvotes ?? 0).toLocaleString()}</span>
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl border border-neutral-200 bg-surface px-2.5 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-neutral-900 min-h-[38px] sm:min-h-[42px] shadow-2xs whitespace-nowrap shrink-0">
                    <Triangle className="h-3 w-3 fill-current text-neutral-700" />
                    <span className="font-mono-num font-black">{(product.upvotes ?? 0).toLocaleString()}</span>
                  </div>
                )}

                {/* Share button */}
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="relative inline-flex items-center justify-center h-[38px] w-[38px] sm:h-[42px] sm:w-[42px] shrink-0 rounded-xl border border-neutral-200 bg-surface text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50 transition-all cursor-pointer shadow-2xs"
                  title={linkCopied ? 'Link copied to clipboard!' : 'Share product & copy link'}
                  aria-label={linkCopied ? 'Link copied to clipboard!' : 'Share product & copy link'}
                >
                  {linkCopied ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Share2 className="h-4 w-4 text-neutral-600" />
                  )}
                </button>

                {/* Jump to comments button */}
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    setActiveTab('discussion');
                    setTimeout(() => {
                      const el = document.getElementById('product-discussion-section');
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 40);
                  }}
                  className="inline-flex items-center gap-1 sm:gap-1.5 h-[38px] sm:h-[42px] shrink-0 rounded-xl border border-neutral-200 bg-surface px-2.5 sm:px-3 text-xs sm:text-sm font-bold text-neutral-700 hover:border-neutral-300 hover:text-neutral-950 hover:bg-neutral-50 transition-all cursor-pointer shadow-2xs whitespace-nowrap"
                  title="Jump to discussion"
                >
                  <MessageCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-blue-gradient" />
                  <span className="font-mono-num font-black">{comments.length.toLocaleString()}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Divider line like in image 1 */}
          <div className="border-b border-neutral-200/90 pt-5 sm:pt-6" />
        </div>

        {/* Exclusive Offer / Viewer Deal Banner */}
        {(product.offerDiscount || product.offerCode) && (
          <div className="relative overflow-hidden rounded-2xl border border-mint-500/40 bg-mint-50/70 p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-gradient text-white">
                  <Tag className="h-5 w-5 fill-white stroke-white" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="rounded-full bg-blue-gradient text-white px-2 py-0.5 text-[10px] font-bold">
                      Exclusive TopSAAS deal
                    </span>
                    {product.offerDiscount && (
                      <span className="text-sm sm:text-base font-black text-blue-gradient">
                        {product.offerDiscount}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-700 mt-1 font-medium">
                    {product.offerDetails || `Special discount available for TopSAAS viewers.`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                {product.offerCode && (
                  <button
                    type="button"
                    onClick={() => handleCopyOfferCode(product.offerCode!)}
                    className="flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl border border-dashed border-mint-500/60 bg-surface px-3.5 py-2.5 text-xs font-mono font-bold text-blue-gradient hover:bg-mint-500/10 hover:border-mint-400 transition-all cursor-pointer min-h-[40px]"
                    title="Click to copy promo code"
                  >
                    <span>{product.offerCode}</span>
                    {copiedOffer ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-sans font-black text-blue-gradient bg-mint-500/15 px-1.5 py-0.5 rounded">
                        <Check className="h-3 w-3" /> Copied!
                      </span>
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-neutral-500" />
                    )}
                  </button>
                )}

                <a
                  href={formatOutboundUrl(product.offerUrl || product.url, {
                    campaign: 'product_deal',
                    productId: product.id,
                    productName: product.name,
                  })}
                  target="_blank"
                  rel="noopener"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    trackOutboundClick(product.id, product.offerUrl || product.url, product.name, onTrackClick);
                  }}
                  className="flex-1 sm:flex-initial btn-primary px-4 py-2 text-xs font-bold min-h-[40px]"
                >
                  <span>Redeem Deal</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        )}

            {/* Product Details Tabs: Overview & Discussion */}
            <div className="flex items-center gap-6 border-b border-neutral-200" role="tablist" aria-label="Product sections">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'overview'}
                onClick={() => {
                  playSound('click', soundEnabled);
                  setActiveTab('overview');
                }}
                className={`inline-flex items-center gap-1.5 border-b-2 -mb-px pb-2.5 text-sm transition-colors cursor-pointer ${
                  activeTab === 'overview'
                    ? 'border-neutral-950 text-neutral-950 font-semibold'
                    : 'border-transparent text-neutral-500 hover:text-neutral-800 font-medium'
                }`}
              >
                <span>Overview</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'discussion'}
                onClick={() => {
                  playSound('click', soundEnabled);
                  setActiveTab('discussion');
                }}
                className={`inline-flex items-center gap-1.5 border-b-2 -mb-px pb-2.5 text-sm transition-colors cursor-pointer ${
                  activeTab === 'discussion'
                    ? 'border-neutral-950 text-neutral-950 font-semibold'
                    : 'border-transparent text-neutral-500 hover:text-neutral-800 font-medium'
                }`}
              >
                <span>Discussion</span>
                <span className="text-neutral-400 font-normal font-mono-num">{comments.length}</span>
              </button>

              {isAdminViewer && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'analytics'}
                  onClick={() => {
                    playSound('click', soundEnabled);
                    setActiveTab('analytics');
                  }}
                  className={`inline-flex items-center gap-1.5 border-b-2 -mb-px pb-2.5 text-sm transition-colors cursor-pointer ${
                    activeTab === 'analytics'
                      ? 'border-neutral-950 text-neutral-950 font-semibold'
                      : 'border-transparent text-neutral-500 hover:text-neutral-800 font-medium'
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  <span>Analytics</span>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-neutral-100 border border-neutral-200 px-1.5 py-0.5 text-[10px] font-bold text-neutral-500">
                    <Lock className="h-2.5 w-2.5" />
                    Admin
                  </span>
                </button>
              )}

            </div>

            {activeTab === 'overview' && (
              <>
            {/* Founder Relaunch Banner (Owner only — shown when approaching next week or inactive) */}
            {shouldShowRelaunchBanner && (
              <BorderBeam size="md" colorVariant="colorful" strength={0.85} className="w-full rounded-2xl">
                <div className="rounded-2xl border border-neutral-200 bg-surface p-3.5 sm:p-5 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                    <div className="flex items-center gap-3 min-w-0 w-full sm:w-auto">
                      <div className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-900 text-white shadow-2xs">
                        <Rocket className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 w-full space-y-1">
                        <div className="flex items-center justify-between sm:justify-start gap-2">
                          <span className="text-sm font-bold text-neutral-900 whitespace-nowrap">
                            {product.autoRelaunch
                              ? 'Auto-Relaunch Active'
                              : `Relaunch for Week ${nextWeekNumber}`}
                          </span>
                          {product.autoRelaunch ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold shrink-0">
                              <Check className="h-3 w-3" /> $5/wk
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 text-[10px] font-bold shrink-0">
                              <Clock className="h-3 w-3" /> Round closes in {daysUntilNextRound === 1 ? '< 24h' : `${daysUntilNextRound}d`}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-neutral-500 leading-normal">
                          {product.autoRelaunch
                            ? 'Automatically re-enters the weekly leaderboard on Sunday at midnight.'
                            : 'Re-enter the weekly leaderboard with fresh upvotes for $5.'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playSound('click', soundEnabled);
                        setIsRelaunchModalOpen(true);
                      }}
                      className="btn-primary w-full sm:w-auto px-4 py-2.5 text-xs font-bold shrink-0 justify-center"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                      <span>
                        {product.autoRelaunch
                          ? 'Manage Relaunch'
                          : `Queue for Week ${nextWeekNumber} ($5)`}
                      </span>
                    </button>
                  </div>
                </div>
              </BorderBeam>
            )}

            {/* Product Media Gallery: Demo Video and Screenshots (from Step 1 of /submit) */}
            {totalMediaCount > 0 && (
              <section className="rounded-2xl border border-neutral-200 bg-surface p-4 sm:p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <Layers className="h-5 w-5 text-neutral-900 shrink-0" />
                    <h2 className="text-lg sm:text-xl font-bold text-neutral-950">
                      Product Preview & Demo
                    </h2>
                  </div>
                </div>

                {/* Horizontal Scroll Track with Floating Arrow Buttons */}
                <div className="relative group/gallery">
                  {/* Floating Prev Arrow */}
                  {totalMediaCount > 1 && canScrollLeft && (
                    <button
                      type="button"
                      onClick={() => handleScrollMedia('left')}
                      className="absolute left-3 top-1/2 -translate-y-1/2 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-surface/95 border border-neutral-200 text-neutral-800 shadow-xl hover:bg-surface hover:scale-110 active:scale-95 transition-all cursor-pointer"
                      aria-label="Previous preview"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                  )}

                  {/* Floating Next Arrow */}
                  {totalMediaCount > 1 && canScrollRight && (
                    <button
                      type="button"
                      onClick={() => handleScrollMedia('right')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-surface/95 border border-neutral-200 text-neutral-800 shadow-xl hover:bg-surface hover:scale-110 active:scale-95 transition-all cursor-pointer"
                      aria-label="Next preview"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  )}

                  {/* Horizontal Scroll Track */}
                  <div
                    ref={galleryRef}
                    className="flex gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory no-scrollbar pb-1 pt-0.5"
                    style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                  >
                    {/* 1. Demo Video (if available, first in horizontal line) */}
                    {videoData && (
                      <div
                        data-media-item
                        className={`${
                          totalMediaCount === 1
                            ? 'w-full'
                            : 'w-[88%] sm:w-[90%] md:w-[640px]'
                        } shrink-0 snap-center aspect-video rounded-2xl border border-neutral-200 bg-black overflow-hidden relative shadow-sm`}
                      >
                        {videoData.type === 'iframe' && (
                          <iframe
                            src={videoData.embedUrl}
                            title={`${product.name} demo video`}
                            className="h-full w-full border-0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                          />
                        )}
                        {videoData.type === 'video' && (
                          <video
                            src={videoData.embedUrl}
                            controls
                            className="h-full w-full object-cover"
                            poster={screenshots[0]}
                          >
                            Your browser does not support the video tag.
                          </video>
                        )}
                        {videoData.type === 'link' && (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center text-white bg-ink-900">
                            <Play className="h-10 w-10 text-blue-gradient" />
                            <p className="text-sm text-neutral-300">Watch the product demo video:</p>
                            <a
                              href={videoData.embedUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 rounded-xl bg-blue-gradient px-4 py-2 text-xs font-black text-white bg-blue-gradient-hover"
                            >
                              <Play className="h-4 w-4 fill-current" />
                              Watch on external site
                            </a>
                          </div>
                        )}
                        <div className="absolute top-3 left-3 pointer-events-none">
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-black/70 backdrop-blur-md px-2.5 py-1 text-[11px] font-bold text-white border border-white/20">
                            <Video className="h-3 w-3 text-blue-gradient" />
                            Demo Video
                          </span>
                        </div>
                      </div>
                    )}

                    {/* 2. Screenshots (on the same horizontal line) */}
                    {screenshots.map((src, i) => (
                      <div
                        key={i}
                        data-media-item
                        onClick={() => {
                          playSound('click', soundEnabled);
                          setLightboxIndex(i);
                        }}
                        className={`${
                          totalMediaCount === 1
                            ? 'w-full'
                            : 'w-[88%] sm:w-[90%] md:w-[640px]'
                        } shrink-0 snap-center aspect-video rounded-2xl border border-neutral-200 bg-neutral-100 overflow-hidden relative shadow-sm cursor-pointer group`}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            playSound('click', soundEnabled);
                            setLightboxIndex(i);
                          }
                        }}
                        aria-label={`View screenshot ${i + 1}`}
                      >
                        <img
                          src={src}
                          alt={`${product.name} screenshot ${i + 1}`}
                          width={1280}
                          height={720}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors flex items-center justify-center">
                          <div className="opacity-0 group-hover:opacity-100 transition-all transform scale-90 group-hover:scale-100 bg-surface/95 text-neutral-900 rounded-xl px-3.5 py-2 text-xs font-bold shadow-lg border border-neutral-200 flex items-center gap-1.5">
                            <ExternalLink className="h-3.5 w-3.5 text-blue-gradient" />
                            <span>Click to expand</span>
                          </div>
                        </div>
                        <div className="absolute top-3 left-3 pointer-events-none">
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-black/60 backdrop-blur-md px-2.5 py-1 text-[11px] font-bold text-white border border-white/10">
                            <span>Screenshot {i + 1}</span>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Thumbnails / Slide Dots below if multiple items */}
                {totalMediaCount > 1 && (
                  <div className="flex items-center justify-center gap-1.5 pt-2">
                    {Array.from({ length: totalMediaCount }).map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => scrollToMediaIndex(idx)}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          activeMediaIndex === idx
                            ? 'w-6 bg-blue-gradient'
                            : 'w-2 bg-neutral-200 hover:bg-neutral-300'
                        }`}
                        aria-label={`Go to item ${idx + 1}`}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* 1. About Section (from Step 0 of /submit: Description) */}
            {(() => {
              const isBoilerplateDesc = (desc?: string | null): boolean => {
                if (!desc) return true;
                const trimmed = desc.trim();
                if (!trimmed) return true;
                if (/is a high-quality product in the .* ecosystem/i.test(trimmed)) return true;
                return false;
              };

              const cleanDesc = sanitizeRichText(product.description);
              const displayDescription = isBoilerplateDesc(cleanDesc) ? null : cleanDesc;

              if (!displayDescription && !product.featuredQuote) {
                return null;
              }

              const { lead, bodyHtml } = describeProductDescription(displayDescription || '');

              const whatItDoes = (product.whatItDoes || [])
                .filter((item) => typeof item === 'string' && item.trim().length > 0)
                .slice(0, 6);
              const highlightSource: { title: string; detail?: string }[] = whatItDoes.length > 0
                ? whatItDoes.map((title) => ({ title: title.trim() }))
                : (product.features || [])
                  .filter((feature) => feature && feature.title && feature.title.trim())
                  .slice(0, 4)
                  .map((feature) => ({ title: feature.title.trim(), detail: feature.description?.trim() }));

              // Some submissions store the problem / solution / difference lines in
              // whatItDoes. Those already render as their own sections below the About
              // card, so repeating them here would only add noise.
              const normalizeSectionText = (value?: string | null): string =>
                richTextToPlain(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
              const sectionTexts = [product.problemItSolves, product.solution, product.uniqueSellingPoint]
                .map((value) => normalizeSectionText(value))
                .filter(Boolean);
              const isRepeatedSection = (title: string): boolean => {
                const normalized = normalizeSectionText(title);
                const bare = normalized.replace(/^(problem|solution|difference|why different)\s+/, '');
                return sectionTexts.some(
                  (section) =>
                    section === normalized ||
                    section === bare ||
                    (bare.length > 25 && section.includes(bare))
                );
              };
              const seenHighlightTitles = new Set<string>();
              const highlights = highlightSource.filter((item) => {
                const key = item.title.toLowerCase();
                if (seenHighlightTitles.has(key) || isRepeatedSection(item.title)) return false;
                seenHighlightTitles.add(key);
                return true;
              });

              return (
                <div className="pt-6 border-t border-neutral-200/80 space-y-3">
                  <h2 className="text-base sm:text-lg font-bold text-neutral-950">
                    About {product.name}
                  </h2>

                  <div className="max-w-[68ch] space-y-4 pt-1">
                    {lead && (
                      <p className="text-base sm:text-lg font-medium leading-snug text-neutral-900">
                        {lead}
                      </p>
                    )}

                    {bodyHtml && (
                      <RichText
                        html={bodyHtml}
                        className="text-[15px] sm:text-base leading-7 text-neutral-700 font-normal text-justify hyphens-auto"
                      />
                    )}

                    {highlights.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-neutral-500">
                          Highlights
                        </h3>
                        <ul className="space-y-2">
                          {highlights.map((item) => (
                            <li key={item.title} className="flex items-start gap-2 text-sm leading-relaxed text-neutral-700">
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-gradient" aria-hidden="true" />
                              <span>
                                <span className="font-semibold text-neutral-900">{item.title}</span>
                                {item.detail ? <span> — {item.detail}</span> : null}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {product.featuredQuote && (
                    <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 flex items-start gap-3">
                      <MessageSquareQuote className="h-5 w-5 text-blue-gradient shrink-0 mt-0.5" />
                      <div className="text-xs font-semibold text-neutral-700 italic">
                        "{product.featuredQuote}"
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* 2. Problem Section (from Step 2 of /submit: Problem it solves) */}
            {Boolean(sanitizeRichText(product.problemItSolves)) && (
              <div className="pt-6 border-t border-neutral-200/80 space-y-3">
                <h2 className="text-base sm:text-lg font-bold text-neutral-950">
                  Problem It Solves
                </h2>

                <div className="pt-1">
                  <RichText
                    html={product.problemItSolves}
                    className="text-sm sm:text-base leading-relaxed text-neutral-700 font-normal text-justify hyphens-auto"
                  />
                </div>
              </div>
            )}

            {/* 3. Solution Section (from Step 2 of /submit: Your solution) */}
            {Boolean(sanitizeRichText(product.solution)) && (
              <div className="pt-6 border-t border-neutral-200/80 space-y-3">
                <h2 className="text-base sm:text-lg font-bold text-neutral-950">
                  The Solution
                </h2>

                <div className="pt-1">
                  <RichText
                    html={product.solution}
                    className="text-sm sm:text-base leading-relaxed text-neutral-700 font-normal text-justify hyphens-auto"
                  />
                </div>
              </div>
            )}

            {/* 4. Why Different Section (from Step 2 of /submit: What makes it different) */}
            {Boolean(sanitizeRichText(product.uniqueSellingPoint)) && (
              <div className="pt-6 border-t border-neutral-200/80 space-y-3">
                <h2 className="text-base sm:text-lg font-bold text-neutral-950">
                  Why {product.name} is Different
                </h2>

                <div className="pt-1">
                  <RichText
                    html={product.uniqueSellingPoint}
                    className="text-sm sm:text-base leading-relaxed text-neutral-700 font-normal text-justify hyphens-auto"
                  />
                </div>
              </div>
            )}

            {/* 5. Target Audience Section (if provided in Step 2) */}
            {Boolean(product.targetAudience && product.targetAudience.trim()) && (
              <div className="pt-6 border-t border-neutral-200/80 space-y-3">
                <h2 className="text-base sm:text-lg font-bold text-neutral-950">
                  Target Audience
                </h2>

                <div className="space-y-2 pt-1">
                  <p className="text-xs sm:text-sm text-neutral-700 leading-relaxed font-normal text-justify hyphens-auto">
                    {product.targetAudience}
                  </p>
                  {parsePersonas(product.targetAudience).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {parsePersonas(product.targetAudience).map((persona) => (
                        <span
                          key={persona}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-semibold text-neutral-800 shadow-2xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          <span>{persona}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Real-World Use Cases (if custom use cases were provided) */}
            {product.useCases && product.useCases.length > 0 && product.useCases.some((uc) => uc.description && uc.description !== product.targetAudience && !uc.description.includes(product.targetAudience || '___')) && (
              <div className="pt-6 border-t border-neutral-200/80 space-y-3">
                <h2 className="text-base sm:text-lg font-bold text-neutral-950">
                  Who uses it and real-world use cases
                </h2>

                <div className="space-y-3">
                  {product.useCases.map((uc, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-neutral-200/90 bg-neutral-50/50 p-4 sm:p-5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs sm:text-sm font-bold text-neutral-950">
                          {uc.title}
                        </h3>
                        {uc.audience && (
                          <span className="text-[11px] font-semibold text-neutral-700 bg-surface border border-neutral-200 px-2.5 py-0.5 rounded-full shadow-2xs">
                            {uc.audience}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-neutral-700 leading-relaxed font-normal text-justify hyphens-auto">
                        {uc.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Ask AI about this product */}
            <ProductAskAi
              productName={product.name}
              tagline={product.tagline}
              description={product.description}
              category={product.category}
              pricingModel={product.pricingModel}
              websiteUrl={product.url}
              canonicalUrl={productSeo(product).canonical}
              soundEnabled={soundEnabled}
            />

            {/* Relevant Launches (category matches + smart fallback across all details pages) */}
            {relatedProducts.length > 0 && (
              <div className="pt-6 border-t border-neutral-200/80 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-neutral-950">
                    Relevant Launches
                  </h2>
                  <button
                    onClick={onBack}
                    className="text-xs font-bold text-neutral-500 hover:text-neutral-950 flex items-center gap-1 cursor-pointer"
                  >
                    <span>Back to Home</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="-mx-4 sm:mx-0 xl:-mx-5 divide-y divide-neutral-200/70 border-y border-neutral-200/90">
                  {relatedProducts.map((rel, idx) => (
                    <ProductRow
                      key={rel.id}
                      product={rel}
                      rank={idx + 1}
                      joined
                      blueGradient={idx < 3}
                      showRankMedals={false}
                      soundEnabled={soundEnabled}
                      showVerified
                      commentCount={commentCounts?.[rel.id] ?? 0}
                      onOpen={(p) => {
                        onSelectProduct(p);
                        scrollMainToTop('smooth');
                      }}
                      onUpvote={onUpvote}
                      upvoted={isProductUpvotedFn ? isProductUpvotedFn(rel.id) : false}
                      onTrackClick={onTrackClick}
                    />
                  ))}
                </div>
              </div>
            )}
              </>
            )}

            {activeTab === 'discussion' && (
            <div id="product-discussion-section" className="pt-2 space-y-6">
              {/* Composer Box (Clean avatar + grey textarea + Cancel / Post pill) */}
              <div className="flex items-start gap-3">
                <CommentAvatar
                  avatarUrl={userAvatar}
                  name={userName || userEmail?.split('@')[0] || (isSignedIn ? 'User' : 'Guest')}
                  className="h-9 w-9 shrink-0 rounded-full object-cover border border-neutral-200 mt-0.5"
                  fallbackClassName="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#00897b] text-sm font-bold text-white select-none mt-0.5"
                />

                <div className="flex-1 min-w-0 space-y-2.5">
                  <textarea
                    ref={commentInputRef}
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                        e.preventDefault();
                        if (commentText.trim() && !hasLinks) {
                          handlePostComment();
                        }
                      }
                    }}
                    onClick={() => {
                      if (!isSignedIn) {
                        playSound('click', soundEnabled);
                        onOpenSignIn?.();
                      }
                    }}
                    placeholder={`What do you think of ${product.name}${product.creatorName ? ` by ${product.creatorName}` : ''}? Ask a question or share feedback...`}
                    rows={3}
                    maxLength={2000}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50/70 px-4 py-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:bg-surface focus:border-neutral-300 focus:outline-none resize-none min-h-[86px] leading-relaxed transition-colors"
                  />

                  {/* Bottom Row: Helper Text & Cancel / Post Actions */}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-neutral-400">
                      {hasLinks ? (
                        <span className="text-rose-500 font-medium">Links aren't allowed in comments.</span>
                      ) : commentText.trim().length < 15 ? (
                        `${15 - commentText.trim().length} more to count as a real comment`
                      ) : (
                        `${commentText.length}/2000`
                      )}
                    </span>

                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          playSound('click', soundEnabled);
                          setCommentText('');
                        }}
                        className="text-xs font-medium text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>

                      <button
                        type="button"
                        onClick={handlePostComment}
                        disabled={!commentText.trim() || hasLinks}
                        className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition-all ${
                          commentText.trim() && !hasLinks
                            ? 'bg-ink-950 hover:bg-ink-800 text-white cursor-pointer active:scale-95'
                            : 'bg-neutral-100 text-neutral-400 cursor-not-allowed'
                        }`}
                      >
                        Post
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Comments List */}
              <div className="space-y-3 pt-1">
                {comments.length === 0 ? (
                  <div className="rounded-xl border border-neutral-200/70 bg-neutral-50/50 p-8 text-center">
                    <p className="text-sm font-bold text-neutral-700">No comments yet</p>
                    <p className="text-xs text-neutral-400 mt-1">
                      Be the first to ask a question or leave feedback about {product.name}!
                    </p>
                  </div>
                ) : (
                  [...comments]
                    .sort((a, b) => b.createdAt - a.createdAt)
                    .map((c) => {
                      const isMaker = Boolean(
                        (product.creatorName && c.userName && c.userName.toLowerCase() === product.creatorName.toLowerCase()) ||
                        (product.creatorUsername && c.userName && c.userName.toLowerCase() === product.creatorUsername.toLowerCase())
                      );
                      const displayBody = c.content.replace(/^\[[1-5]★ Review\]\s*/i, '');
                      const isLiked = Boolean(likedComments[c.id]);
                      const upvotes = (commentUpvotes[c.id] || 0) + (isLiked ? 1 : 0);

                      return (
                        <div
                          key={c.id}
                          className="rounded-xl border border-neutral-200/90 bg-surface p-4 sm:p-5 transition-all hover:border-neutral-300"
                        >
                          <div className="flex items-start gap-3">
                            <CommentAvatar
                              avatarUrl={c.userAvatar}
                              name={c.userName}
                              className="h-10 w-10 shrink-0 rounded-full object-cover border border-neutral-200 shadow-2xs"
                              fallbackClassName="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#00897b] text-base font-bold text-white shadow-2xs select-none"
                            />
                            <div className="min-w-0 flex-1 space-y-1.5">
                              {/* Header: Name + Timestamp + Maker badge */}
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-bold text-neutral-900">
                                  {c.userName}
                                </span>
                                {isMaker && (
                                  <span className="inline-flex items-center rounded-full bg-blue-50 border border-blue-200/80 px-2 py-0.5 text-[10px] font-bold text-blue-gradient">
                                    Maker
                                  </span>
                                )}
                                <span className="text-xs text-neutral-400 font-normal">
                                  {timeAgo(c.createdAt)}
                                </span>
                              </div>

                              {/* Comment Content */}
                              <p className="text-sm text-neutral-700 leading-relaxed break-words whitespace-pre-wrap font-normal">
                                {displayBody}
                              </p>

                              {/* Actions: Helpful & Reply */}
                              <div className="flex items-center gap-4 pt-1 text-xs">
                                <button
                                  type="button"
                                  onClick={() => handleToggleCommentLike(c.id)}
                                  className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                                    isLiked ? 'text-rose-600 font-bold' : 'text-neutral-400 hover:text-neutral-700'
                                  }`}
                                >
                                  <Heart className={`h-3.5 w-3.5 ${isLiked ? 'fill-rose-600 text-rose-600' : 'text-neutral-400'}`} />
                                  <span>{upvotes > 0 ? upvotes : 'Helpful'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleReplyTo(c.userName)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-400 hover:text-neutral-700 transition-colors cursor-pointer"
                                >
                                  <CornerDownRight className="h-3.5 w-3.5" />
                                  <span>Reply</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            </div>
            )}

            {/* Admin-Only Startup Analytics Tab */}
            {isAdminViewer && activeTab === 'analytics' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-2 text-base font-black text-neutral-950">
                      <span>{product.name} analytics</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 border border-neutral-200 px-2 py-0.5 text-[10px] font-bold text-neutral-500">
                        <Lock className="h-2.5 w-2.5" />
                        Admin only
                      </span>
                    </h2>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Listing visits, upvotes, and outbound clicks{analyticsLoading ? ' · loading…' : ''}.
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 bg-neutral-50 p-1">
                    {([7, 30, 90] as const).map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => {
                          playSound('click', soundEnabled);
                          setAnalyticsRange(days);
                        }}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                          analyticsRange === days
                            ? 'bg-surface text-neutral-950 shadow-2xs'
                            : 'text-neutral-500 hover:text-neutral-900'
                        }`}
                      >
                        {days}d
                      </button>
                    ))}
                  </div>
                </div>

                {/* KPI Tiles */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-neutral-200 bg-surface p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-500">
                      <span>Visits</span>
                      <Eye className="h-3.5 w-3.5 text-sky-500" />
                    </div>
                    <div className="mt-1.5 font-mono-num text-2xl font-black text-neutral-950">
                      {viewTotal === null && viewEvents.length === 0
                        ? '—'
                        : adminStartupAnalytics.resolvedTotalViews.toLocaleString()}
                    </div>
                    <div className="mt-0.5 text-[11px] text-neutral-400">
                      {viewTotal === null && viewEvents.length === 0
                        ? 'Run migration 056'
                        : `${adminStartupAnalytics.periodViews} in last ${analyticsRange}d`}
                    </div>
                  </div>

                  <div className="rounded-xl border border-neutral-200 bg-surface p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-500">
                      <span>Upvotes</span>
                      <ChevronUp className="h-3.5 w-3.5 text-emerald-600" />
                    </div>
                    <div className="mt-1.5 font-mono-num text-2xl font-black text-neutral-950">
                      {adminStartupAnalytics.totalUpvotes.toLocaleString()}
                    </div>
                    <div className="mt-0.5 text-[11px] text-neutral-400">
                      {adminStartupAnalytics.periodUpvotes} in last {analyticsRange}d
                    </div>
                  </div>

                  <div className="rounded-xl border border-neutral-200 bg-surface p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-500">
                      <span>Outbound clicks</span>
                      <MousePointerClick className="h-3.5 w-3.5 text-violet-600" />
                    </div>
                    <div className="mt-1.5 font-mono-num text-2xl font-black text-neutral-950">
                      {adminStartupAnalytics.totalClicks.toLocaleString()}
                    </div>
                    <div className="mt-0.5 text-[11px] text-neutral-400">
                      {adminStartupAnalytics.periodClicks} in last {analyticsRange}d
                    </div>
                  </div>

                  <div className="rounded-xl border border-neutral-200 bg-surface p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-500">
                      <span>Click rate</span>
                      <TrendingUp className="h-3.5 w-3.5 text-blue-600" />
                    </div>
                    <div className="mt-1.5 font-mono-num text-2xl font-black text-neutral-950">
                      {adminStartupAnalytics.ctr}
                    </div>
                    <div className="mt-0.5 text-[11px] text-neutral-400">
                      {adminStartupAnalytics.clicksPerUpvote} clicks/upvote
                    </div>
                  </div>
                </div>

                {/* Daily Activity Stacked Bar Chart */}
                <div className="rounded-xl border border-neutral-200 bg-surface p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className="text-xs font-bold text-neutral-900">
                      Daily trend (last {analyticsRange} days)
                    </h3>
                    <div className="flex items-center gap-3 text-[11px] font-medium text-neutral-500">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-sky-500" />
                        Visits
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        Upvotes
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-violet-500" />
                        Clicks
                      </span>
                    </div>
                  </div>

                  <div className="flex h-36 items-end gap-[2px] sm:gap-1 pt-2 border-b border-neutral-200">
                    {adminStartupAnalytics.buckets.map((bucket) => {
                      const total = bucket.views + bucket.upvotes + bucket.clicks;
                      const heightPct = total > 0 ? Math.max(6, Math.round((total / adminStartupAnalytics.maxBucketTotal) * 100)) : 2;
                      const vShare = total > 0 ? (bucket.views / total) * 100 : 0;
                      const uShare = total > 0 ? (bucket.upvotes / total) * 100 : 0;
                      const cShare = total > 0 ? (bucket.clicks / total) * 100 : 0;
                      return (
                        <div
                          key={bucket.label}
                          title={`${bucket.label}: ${bucket.views} visits · ${bucket.upvotes} upvotes · ${bucket.clicks} clicks`}
                          className="group relative flex flex-1 flex-col justify-end h-full min-w-0"
                        >
                          <div
                            className={`w-full overflow-hidden rounded-t-sm flex flex-col justify-end transition-opacity ${
                              total > 0 ? 'opacity-90 group-hover:opacity-100' : 'bg-neutral-100'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          >
                            {bucket.clicks > 0 && (
                              <div className="w-full bg-violet-500" style={{ height: `${cShare}%` }} />
                            )}
                            {bucket.upvotes > 0 && (
                              <div className="w-full bg-emerald-500" style={{ height: `${uShare}%` }} />
                            )}
                            {bucket.views > 0 && (
                              <div className="w-full bg-sky-500" style={{ height: `${vShare}%` }} />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] font-medium text-neutral-400">
                    <span>{adminStartupAnalytics.buckets[0]?.label}</span>
                    <span>{adminStartupAnalytics.buckets[adminStartupAnalytics.buckets.length - 1]?.label}</span>
                  </div>
                </div>

                {/* Snapshot Metadata */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 px-3 py-2.5">
                    <div className="text-[10.5px] font-medium text-neutral-500">Overall rank</div>
                    <div className="font-mono-num font-bold text-neutral-950 mt-0.5">
                      {adminStartupAnalytics.overallRank > 0
                        ? `#${adminStartupAnalytics.overallRank} / ${adminStartupAnalytics.totalListed}`
                        : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 px-3 py-2.5">
                    <div className="text-[10.5px] font-medium text-neutral-500">
                      {adminStartupAnalytics.primaryCat ? `${adminStartupAnalytics.primaryCat} rank` : 'Category rank'}
                    </div>
                    <div className="font-mono-num font-bold text-neutral-950 mt-0.5">
                      {adminStartupAnalytics.categoryRank > 0
                        ? `#${adminStartupAnalytics.categoryRank} / ${adminStartupAnalytics.categoryTotal}`
                        : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 px-3 py-2.5">
                    <div className="text-[10.5px] font-medium text-neutral-500">Comments</div>
                    <div className="font-mono-num font-bold text-neutral-950 mt-0.5">
                      {comments.length}
                    </div>
                  </div>
                  <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 px-3 py-2.5">
                    <div className="text-[10.5px] font-medium text-neutral-500">Sponsor ad clicks</div>
                    <div className="font-mono-num font-bold text-neutral-950 mt-0.5">
                      {(product.sponsorClicks ?? 0).toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 2. Quick Access Shortcuts */}
            <div className="pt-5 border-t border-neutral-200/80 space-y-3">
              <h3 className="text-sm sm:text-base font-black text-neutral-950 pb-1">
                Quick Access
              </h3>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    onBack();
                  }}
                  className="w-full flex items-center justify-between p-2 rounded-xl text-xs font-semibold text-neutral-700 hover:bg-neutral-50 hover:text-blue-gradient transition-colors cursor-pointer text-left"
                >
                  <span className="flex items-center gap-2">
                    <Compass className="h-3.5 w-3.5 text-neutral-400" />
                    <span>Live Directory</span>
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    onBack();
                  }}
                  className="w-full flex items-center justify-between p-2 rounded-xl text-xs font-semibold text-neutral-700 hover:bg-neutral-50 hover:text-blue-gradient transition-colors cursor-pointer text-left"
                >
                  <span className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-neutral-400" />
                    <span>This Week's Launches</span>
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    onBack();
                  }}
                  className="w-full flex items-center justify-between p-2 rounded-xl text-xs font-semibold text-neutral-700 hover:bg-neutral-50 hover:text-blue-gradient transition-colors cursor-pointer text-left"
                >
                  <span className="flex items-center gap-2">
                    <TrendingUp className="h-3.5 w-3.5 text-neutral-400" />
                    <span>Trending Now</span>
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
                </button>
              </div>
            </div>

      </div>

      {/* Screenshots lightbox */}
      {lightboxIndex !== null && product.screenshots && product.screenshots.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxIndex(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Screenshot viewer"
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 bg-ink-900/80 text-white hover:bg-ink-900 cursor-pointer"
            aria-label="Close viewer"
          >
            <X className="h-5 w-5" />
          </button>

          {lightboxIndex > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                playSound('click', soundEnabled);
                setLightboxIndex(lightboxIndex - 1);
              }}
              className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 bg-ink-900/80 text-white hover:bg-ink-900 cursor-pointer"
              aria-label="Previous screenshot"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}
          {lightboxIndex < product.screenshots.length - 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                playSound('click', soundEnabled);
                setLightboxIndex(lightboxIndex + 1);
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 bg-ink-900/80 text-white hover:bg-ink-900 cursor-pointer"
              aria-label="Next screenshot"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          )}

          <img
            src={product.screenshots[lightboxIndex]}
            alt={`${product.name} screenshot ${lightboxIndex + 1}`}
            onClick={(e) => e.stopPropagation()}
            className="mx-auto max-h-[85vh] max-w-full rounded-2xl border border-neutral-200 object-contain shadow-2xl"
          />
          <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-lg border border-neutral-200 bg-surface px-3 py-1 text-xs font-bold text-neutral-700">
            {lightboxIndex + 1} / {product.screenshots.length}
          </span>
        </div>
      )}

      {/* Relaunch Modal (Owner only) */}
      {isOwner && isRelaunchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-md rounded-3xl border border-neutral-200 bg-surface p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-gradient text-white shadow-xs">
                  <Rocket className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-neutral-950">Auto Weekly Relaunch</h3>
                  <p className="text-xs text-neutral-500">{product.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRelaunchModalOpen(false)}
                className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-2xl border border-blue-200/80 bg-blue-50/60 p-4 space-y-1.5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-bold text-blue-gradient">Weekly Relaunch Plan</span>
                <span className="text-lg font-black text-blue-gradient font-mono-num">$5 <span className="text-xs font-semibold text-neutral-500">/ week</span></span>
              </div>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Every Sunday at 00:00 UTC, {product.name} is automatically relaunched into the active voting round.
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-start gap-2 text-neutral-700">
                <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span><strong>Fresh weekly voting:</strong> Upvotes reset every round, giving you 52 high-traffic chances per year to rank #1.</span>
              </div>
              <div className="flex items-start gap-2 text-neutral-700">
                <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span><strong>Directory boost:</strong> Tagged with VIP Auto-Relaunch active on the live directory.</span>
              </div>
              <div className="flex items-start gap-2 text-neutral-700">
                <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span><strong>Cancel anytime:</strong> Manage or cancel with 1 click anytime directly in your customer portal.</span>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="text-[11px] font-bold text-neutral-700 block">
                Billing Email
              </label>
              <input
                type="email"
                value={relaunchEmail}
                onChange={(e) => setRelaunchEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs font-medium text-neutral-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsRelaunchModalOpen(false)}
                className="w-1/3 rounded-xl border border-neutral-200 bg-surface py-2.5 text-xs font-bold text-neutral-700 hover:bg-neutral-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isStartingRelaunch}
                onClick={handleStartRelaunchCheckout}
                className="w-2/3 flex items-center justify-center gap-2 rounded-xl bg-blue-gradient bg-blue-gradient-hover py-2.5 text-xs font-black text-white shadow-xs shadow-blue-600/25 transition-all cursor-pointer disabled:opacity-60"
              >
                {isStartingRelaunch ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Redirecting…</span>
                  </>
                ) : (
                  <>
                    <Rocket className="h-3.5 w-3.5" />
                    <span>Relaunch with $5 weekly</span>
                  </>
                )}
              </button>
            </div>

            <p className="text-[10px] text-center text-neutral-400">
              Secured by Whop · Merchant of Record · Cancel anytime
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
