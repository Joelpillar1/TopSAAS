import React, { useState, useEffect } from 'react';
import {
  ArrowLeft, ArrowUpDown, Check, X, Clock, ExternalLink, Search, Trash2, Eye, RotateCcw, Globe, Twitter, User, Calendar, CheckCircle2, XCircle, AlertCircle, Edit3, Plus, Trophy, Crown, ChevronUp, ChevronDown, Star, LayoutList, LayoutGrid, Mail, Tag, Play, Pause, Video, Copy, Image as ImageIcon, Sparkles, BadgeCheck, Megaphone, Award, LogOut, Rocket, Menu, PanelLeftClose, PanelLeftOpen, Upload, BarChart3, MessageSquare, MousePointerClick, ThumbsUp, ClipboardList
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { WebsiteSubmission, Category, Product, Sponsor, SponsorDraft, PaidOrder, ProductSocial, SocialPlatform, SUBMISSION_CATEGORIES, Comment } from '../types';
import { playSound } from '../utils/sound';
import { getWebsiteFavicon } from '../utils/logo';
import { publishedProductId, loadSubmissionById, isSponsorOnlyProduct, getProductSlug, submissionToProduct, fetchComments, fetchUpvoteEvents, fetchClickEvents } from '../utils/db';
import type { UpvoteEvent, ClickEvent } from '../utils/db';
import { getWeekByNumber, getWeekInfo, formatWeekDateRange, getWeekNumber, getWeeksRange } from '../utils/weeks';
import { getCountdown, formatRemainingMs } from '../utils/countdown';
import { RichText } from './RichText';
import { RichTextEditor } from './RichTextEditor';
import { prepareRichText } from '../utils/richText';
import { uploadScreenshotToStorage } from '../utils/storage';
import { ProductLogo } from './ProductLogo';
import { StackedBars } from './StackedBars';
import { RankMedal } from './RankMedal';
import { VerifiedBadge } from './VerifiedBadge';
import { SponsorTrackerTab } from './SponsorTrackerTab';
import { PaidStartupsTab } from './PaidStartupsTab';
import { DirectorySubmissionOrdersTab } from './DirectorySubmissionOrdersTab';
import { AdminReviewsTab } from './AdminReviewsTab';
import { TopSAASLogo } from './TopSAASLogo';
import {
  AdminCommandPalette,
  CategoryFilterPopover,
  ColumnsToggleMenu,
  CommandItem,
  OwnerBadge,
  StatusPill,
} from './admin/AdminPrimitives';

const ANALYTICS_CHART_SERIES = [
  { key: 'upvotes', label: 'Upvotes', color: '#10b981' },
  { key: 'comments', label: 'Comments', color: '#0ea5e9' },
  { key: 'clicks', label: 'Clicks', color: '#8b5cf6' },
];

const ADMIN_CATEGORIES = [
  'All',
  'AI Tools',
  'Developer Tools',
  'Productivity',
  'Design & UI',
  'SaaS & Indie',
  'Crypto & Web3',
] as const;

const formatCleanDomain = (url: string) =>
  (url || '').replace(/^https?:\/\/(www\.)?/i, '').replace(/\/.*$/, '');

const formatShortDate = (ms?: number) => {
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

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

interface AdminAcceptPageProps {
  submissions: WebsiteSubmission[];
  products: Product[];
  sponsors: Sponsor[];
  onCreateSponsor: (draft: SponsorDraft) => Promise<void> | void;
  onUpdateSponsor: (sponsor: Sponsor) => Promise<void> | void;
  onEndSponsor: (sponsorId: string) => Promise<void> | void;
  onPauseSponsor: (sponsorId: string) => Promise<void> | void;
  onAcceptSubmission: (submission: WebsiteSubmission) => void;
  onRejectSubmission: (submissionId: string, reason?: string) => void;
  onDeleteSubmission: (submissionId: string) => void;
  onUpdateSubmission: (updated: WebsiteSubmission) => void;
  onRestoreSubmission: (submissionId: string) => void;
  onDelistProduct: (productId: string) => void;
  onAssignRank?: (productId: string, newRank: number) => void;
  onAutoRankByUpvotes?: () => void;
  onSaveProductsOrder?: () => void;
  onBackToDirectory: () => void;
  onOpenSubmitModal: () => void;
  onSeedSampleSubmissions: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  featuredProductId: string | null;
  featuredExpiresAt?: number | null;
  onSetFeatured: (productId: string | null) => void;
  featuredProductIds?: string[];
  onSetFeaturedProducts?: (productIds: string[], mode?: 'active' | 'default' | 'empty') => void;
  onToggleVerified?: (productId: string, verified: boolean) => void;
  onUpdateProduct?: (product: Product) => void;
  sponsorRailsEnabled?: boolean;
  onToggleSponsorRails?: (enabled: boolean) => void;
  sponsorOrderIds?: string[];
  onSetSponsorOrder?: (ids: string[]) => void;
  featuredPosition?: number;
  onSetFeaturedPosition?: (position: number) => void;
  featuredPositions?: Record<string, number>;
  onSetProductFeaturedPosition?: (productId: string, position: number) => void;
  onSignOutAdmin?: () => void;
  onRefreshSubmissions?: () => Promise<void>;
  paidOrders?: PaidOrder[];
  onToggleAutoRelaunch?: (id: string, enabled: boolean) => void;
  onUpdatePaidOrderStatus?: (orderId: string, status: 'active' | 'paused' | 'ended') => Promise<void> | void;
  onDeletePaidOrder?: (orderId: string) => Promise<void> | void;
}

export const AdminAcceptPage: React.FC<AdminAcceptPageProps> = ({
  submissions,
  products,
  sponsors,
  onCreateSponsor,
  onUpdateSponsor,
  onEndSponsor,
  onPauseSponsor,
  onAcceptSubmission,
  onRejectSubmission,
  onDeleteSubmission,
  onUpdateSubmission,
  onRestoreSubmission,
  onDelistProduct,
  onAssignRank,
  onAutoRankByUpvotes,
  onBackToDirectory,
  onOpenSubmitModal,
  onSeedSampleSubmissions,
  soundEnabled,
  featuredProductId,
  featuredExpiresAt,
  onSetFeatured,
  featuredProductIds = [],
  onSetFeaturedProducts,
  onToggleVerified,
  onUpdateProduct,
  sponsorRailsEnabled = true,
  onToggleSponsorRails,
  sponsorOrderIds = [],
  onSetSponsorOrder,
  featuredPosition = 0,
  onSetFeaturedPosition,
  featuredPositions = {},
  onSetProductFeaturedPosition,
  onSignOutAdmin,
  onRefreshSubmissions,
  paidOrders = [],
  onToggleAutoRelaunch,
  onUpdatePaidOrderStatus,
  onDeletePaidOrder,
}) => {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleManualRefresh = async () => {
    if (isRefreshing || !onRefreshSubmissions) return;
    setIsRefreshing(true);
    playSound('click', soundEnabled);
    try {
      await onRefreshSubmissions();
      playSound('success', soundEnabled);
    } catch { }
    finally {
      setIsRefreshing(false);
    }
  };

  // Counts
  const pendingCount = submissions.filter((s) => (s.status || 'under_review') === 'under_review').length;
  const approvedCount = submissions.filter((s) => s.status === 'approved').length;
  const rejectedCount = submissions.filter((s) => s.status === 'rejected').length;

  // Launch state helpers: determine whether a project has launched live or is scheduled in the future
  const isLaunched = (p: { scheduledLaunchWeek?: number; scheduledLaunchDate?: number; createdAt?: number }, now = Date.now()): boolean => {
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

  const getTargetLaunchMs = (item: { scheduledLaunchWeek?: number; scheduledLaunchDate?: number; createdAt?: number }): number => {
    if (item.scheduledLaunchWeek != null) {
      return getWeekByNumber(Number(item.scheduledLaunchWeek)).start;
    }
    if (item.scheduledLaunchDate != null) {
      return Number(item.scheduledLaunchDate);
    }
    if (item.createdAt && Number(item.createdAt) > Date.now()) {
      return Number(item.createdAt);
    }
    return Date.now();
  };

  // Live products: directory products whose launch date/week has arrived
  const liveDirectoryProducts = products.filter((p) => !isSponsorOnlyProduct(p) && isLaunched(p));
  // Queued future products: directory products whose launch date/week is in the future
  const queuedDirectoryProducts = products.filter((p) => !isSponsorOnlyProduct(p) && !isLaunched(p));
  // Keep directoryProducts referencing liveDirectoryProducts so existing table logic only affects live products
  const directoryProducts = liveDirectoryProducts;

  const activeSponsorsCount = sponsors.filter(
    (s) => s.status === 'active' && s.expiresAt > Date.now()
  ).length;

  const paidStartupsCount = React.useMemo(() => {
    const keys = new Set<string>();
    const strip = (id?: string) => (id ? id.replace(/^prod-/, '') : '');
    paidOrders.filter((o) => o.status !== 'ended').forEach((o) => {
      keys.add(`${o.placementCategory}:${strip(o.productId) || o.sponsorId || o.id}`);
    });
    featuredProductIds.forEach((fid) => {
      if (fid !== 'default' && !fid.startsWith('default_banner_') && fid !== 'empty') {
        keys.add(`featured:${strip(fid)}`);
      }
    });
    sponsors.forEach((s) => {
      if (s.status !== 'ended' && (s.tier !== 'trial' || s.source === 'whop')) {
        keys.add(`sponsor:${strip(s.productId) || s.id}`);
      }
    });
    submissions.forEach((s) => {
      if (s.verified) keys.add(`one_off:${strip(s.id)}`);
      if (s.autoRelaunch || s.autoRelaunchPaid) keys.add(`relaunch:${strip(s.id)}`);
    });
    products.forEach((p) => {
      if (p.verified) keys.add(`one_off:${strip(p.id)}`);
      if (p.autoRelaunch || p.autoRelaunchPaid) keys.add(`relaunch:${strip(p.id)}`);
    });
    return keys.size;
  }, [paidOrders, featuredProductIds, sponsors, submissions, products]);

  // Active view tab: dashboard vs submissions queue vs future launches vs products management vs featured vs sponsors vs paid
  type AdminView = 'dashboard' | 'analytics' | 'submissions' | 'future' | 'products' | 'featured' | 'sponsors' | 'paid' | 'orders' | 'reviews';
  const [activeView, setActiveView] = useState<AdminView>('analytics');
  const mainPaneRef = React.useRef<HTMLDivElement>(null);
  const switchView = (view: AdminView) => {
    setActiveView(view);
    setMobileSidebarOpen(false);
    mainPaneRef.current?.scrollTo({ top: 0 });
  };

  // Comments for the Analytics view (upvote / comment / click totals)
  const [adminComments, setAdminComments] = useState<Comment[]>([]);
  const [adminUpvoteEvents, setAdminUpvoteEvents] = useState<UpvoteEvent[]>([]);
  const [adminClickEvents, setAdminClickEvents] = useState<ClickEvent[]>([]);
  const [adminCommentsLoading, setAdminCommentsLoading] = useState(false);
  useEffect(() => {
    if (activeView !== 'analytics') return;
    let alive = true;
    setAdminCommentsLoading(true);
    Promise.all([fetchComments(true), fetchUpvoteEvents(), fetchClickEvents()])
      .then(([comments, upvoteRows, clickRows]) => {
        if (!alive) return;
        setAdminComments(comments);
        setAdminUpvoteEvents(upvoteRows);
        setAdminClickEvents(clickRows);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setAdminCommentsLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [activeView]);

  // Engagement chart controls: day/week buckets, visible series and hovered bar
  const [analyticsRange, setAnalyticsRange] = useState<'day' | 'week'>('day');
  const [chartSeries, setChartSeries] = useState({ upvotes: true, comments: true, clicks: true });
  const [listingPeriod, setListingPeriod] = useState<'all' | 'day' | 'week' | 'month'>('all');
  const [listingCategory, setListingCategory] = useState('All');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileSidebarOpen]);
  const [submissionSort, setSubmissionSort] = useState<'newest' | 'oldest' | 'name'>('newest');
  const [visibleSubCols, setVisibleSubCols] = useState<Record<string, boolean>>({
    status: true,
    tier: true,
    category: true,
    owner: true,
    launch: true,
    created: true,
  });
  const [visibleFutureCols, setVisibleFutureCols] = useState<Record<string, boolean>>({
    status: true,
    launchWeek: true,
    countdown: true,
    category: true,
    owner: true,
  });
  const [visibleProductCols, setVisibleProductCols] = useState<Record<string, boolean>>({
    status: true,
    category: true,
    upvotes: true,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Unified future launches (products & submissions scheduled for future dates/weeks, arranged chronologically)
  const allFutureLaunches = React.useMemo(() => {
    const list: Array<{
      id: string;
      sourceType: 'product' | 'submission';
      productRef?: Product;
      submissionRef?: WebsiteSubmission;
      name: string;
      tagline: string;
      url: string;
      category: string;
      logoUrl?: string;
      scheduledLaunchWeek?: number;
      scheduledLaunchDate?: number;
      targetLaunchMs: number;
      targetWeekNumber: number;
      isApproved: boolean;
      status: 'scheduled' | 'under_review';
      pricingModel?: string;
      twitterHandle?: string;
      creatorName?: string;
      creatorUsername?: string;
      creatorAvatar?: string;
      submittedBy?: string;
      userEmail?: string;
      screenshots?: string[];
      demoVideoUrl?: string;
      offerDiscount?: string;
      offerCode?: string;
      autoRelaunch?: boolean;
      createdAt: number;
    }> = [];

    const seenIds = new Set<string>();
    const seenUrls = new Set<string>();

    // 1. Add queued directory products (approved products whose launch timestamp is in the future)
    for (const p of queuedDirectoryProducts) {
      const targetMs = getTargetLaunchMs(p);
      const targetWeek = p.scheduledLaunchWeek != null ? Number(p.scheduledLaunchWeek) : getWeekInfo(targetMs).weekNumber;
      list.push({
        id: p.id,
        sourceType: 'product',
        productRef: p,
        name: p.name,
        tagline: p.tagline,
        url: p.url,
        category: p.category,
        logoUrl: p.logoUrl,
        scheduledLaunchWeek: p.scheduledLaunchWeek,
        scheduledLaunchDate: p.scheduledLaunchDate,
        targetLaunchMs: targetMs,
        targetWeekNumber: targetWeek,
        isApproved: true,
        status: 'scheduled',
        pricingModel: p.pricingModel,
        twitterHandle: p.twitterHandle,
        creatorName: p.creatorName,
        creatorUsername: p.creatorUsername,
        creatorAvatar: p.creatorAvatar,
        submittedBy: p.submittedBy,
        screenshots: p.screenshots,
        demoVideoUrl: p.demoVideoUrl,
        offerDiscount: p.offerDiscount,
        offerCode: p.offerCode,
        autoRelaunch: p.autoRelaunch || p.autoRelaunchPaid,
        createdAt: p.createdAt || Date.now(),
      });
      seenIds.add(p.id);
      if (p.url) seenUrls.add(p.url.toLowerCase());
    }

    // 2. Add future launch submissions that are not already live or queued
    for (const s of submissions) {
      if (s.status === 'rejected') continue;
      const pubId = publishedProductId(s.id);
      const urlKey = (s.url || '').toLowerCase();

      // Check if already in live directory products
      const isLive = liveDirectoryProducts.some((p) => p.id === pubId || (p.url && p.url.toLowerCase() === urlKey));
      if (isLive) continue;

      if (seenIds.has(pubId) || seenIds.has(s.id) || (urlKey && seenUrls.has(urlKey))) {
        const match = list.find((it) => it.id === pubId || it.id === s.id || (urlKey && it.url.toLowerCase() === urlKey));
        if (match && !match.submissionRef) {
          match.submissionRef = s;
          match.userEmail = s.userEmail;
        }
        continue;
      }

      // Check if future scheduled
      if (!isLaunched(s)) {
        const targetMs = getTargetLaunchMs(s);
        const targetWeek = s.scheduledLaunchWeek != null ? Number(s.scheduledLaunchWeek) : getWeekInfo(targetMs).weekNumber;
        list.push({
          id: s.id,
          sourceType: 'submission',
          submissionRef: s,
          name: s.name,
          tagline: s.tagline,
          url: s.url,
          category: s.category,
          logoUrl: s.logoUrl,
          scheduledLaunchWeek: s.scheduledLaunchWeek,
          scheduledLaunchDate: s.scheduledLaunchDate,
          targetLaunchMs: targetMs,
          targetWeekNumber: targetWeek,
          isApproved: s.status === 'approved',
          status: s.status === 'approved' ? 'scheduled' : 'under_review',
          pricingModel: s.pricingModel,
          twitterHandle: s.twitterHandle,
          creatorName: s.creatorName || s.backerName,
          creatorUsername: s.creatorUsername,
          creatorAvatar: s.creatorAvatar,
          submittedBy: s.submittedBy,
          userEmail: s.userEmail,
          screenshots: s.screenshots,
          demoVideoUrl: s.demoVideoUrl,
          offerDiscount: s.offerDiscount,
          offerCode: s.offerCode,
          autoRelaunch: s.autoRelaunch || s.autoRelaunchPaid,
          createdAt: s.createdAt || Date.now(),
        });
        seenIds.add(s.id);
        seenIds.add(pubId);
        if (urlKey) seenUrls.add(urlKey);
      }
    }

    // Arranged chronologically by date: soonest launch first
    return list.sort((a, b) => a.targetLaunchMs - b.targetLaunchMs);
  }, [queuedDirectoryProducts, liveDirectoryProducts, submissions]);

  // Future Launches filter & sort state
  const [futureSearchQuery, setFutureSearchQuery] = useState('');
  const [futureCategoryFilter, setFutureCategoryFilter] = useState<string>('All');
  const [futureStatusFilter, setFutureStatusFilter] = useState<'all' | 'scheduled' | 'under_review'>('all');
  const [futureWeekFilter, setFutureWeekFilter] = useState<number | 'all'>('all');
  const [futureSortOrder, setFutureSortOrder] = useState<'date_asc' | 'date_desc' | 'name'>('date_asc');
  const [reschedulingItem, setReschedulingItem] = useState<(typeof allFutureLaunches)[0] | null>(null);
  const [rescheduleWeekChoice, setRescheduleWeekChoice] = useState<number | 'now' | null>(null);
  const [futureLaunchToast, setFutureLaunchToast] = useState<string | null>(null);

  const futureWeekBuckets = React.useMemo(() => {
    const map = new Map<number, { weekNumber: number; total: number; scheduled: number; pending: number }>();
    for (const item of allFutureLaunches) {
      if (futureStatusFilter === 'scheduled' && !item.isApproved) continue;
      if (futureStatusFilter === 'under_review' && item.isApproved) continue;
      const w = item.targetWeekNumber;
      const entry = map.get(w) || { weekNumber: w, total: 0, scheduled: 0, pending: 0 };
      entry.total += 1;
      if (item.isApproved) entry.scheduled += 1;
      else entry.pending += 1;
      map.set(w, entry);
    }
    return [...map.values()]
      .sort((a, b) => a.weekNumber - b.weekNumber)
      .map((entry) => {
        const info = getWeekByNumber(entry.weekNumber);
        return {
          ...entry,
          label: info.label,
          dateRange: formatWeekDateRange(info, '–'),
        };
      });
  }, [allFutureLaunches, futureStatusFilter]);

  const filteredFutureLaunches = React.useMemo(() => {
    return allFutureLaunches
      .filter((item) => {
        if (futureStatusFilter === 'scheduled' && !item.isApproved) return false;
        if (futureStatusFilter === 'under_review' && item.isApproved) return false;
        if (futureWeekFilter !== 'all' && item.targetWeekNumber !== futureWeekFilter) return false;
        if (futureCategoryFilter !== 'All' && item.category !== futureCategoryFilter) return false;
        if (futureSearchQuery.trim()) {
          const q = futureSearchQuery.toLowerCase();
          const matchName = item.name.toLowerCase().includes(q);
          const matchTagline = item.tagline.toLowerCase().includes(q);
          const matchCategory = item.category.toLowerCase().includes(q);
          const matchUrl = item.url.toLowerCase().includes(q);
          if (!matchName && !matchTagline && !matchCategory && !matchUrl) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (futureSortOrder === 'date_asc') return a.targetLaunchMs - b.targetLaunchMs;
        if (futureSortOrder === 'date_desc') return b.targetLaunchMs - a.targetLaunchMs;
        return a.name.localeCompare(b.name);
      });
  }, [allFutureLaunches, futureStatusFilter, futureWeekFilter, futureCategoryFilter, futureSearchQuery, futureSortOrder]);

  // Only auto-switch to submissions on initial mount if pending items exist
  const hasInitializedTab = React.useRef(false);
  React.useEffect(() => {
    if (!hasInitializedTab.current) {
      hasInitializedTab.current = true;
      if (pendingCount > 0) {
        setActiveView('submissions');
      }
    }
  }, [pendingCount]);

  // Submissions state
  const [statusFilter, setStatusFilter] = useState<'all' | 'under_review' | 'approved' | 'rejected'>('under_review');
  const [showOnlyAutoRelaunch, setShowOnlyAutoRelaunch] = useState(false);
  const autoRelaunchCount = submissions.filter((s) => s.autoRelaunch || s.autoRelaunchPaid).length;
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Products management state
  const [productSearchQuery, setProductSearchQuery] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('All');
  const [productVerifiedFilter, setProductVerifiedFilter] = useState<'all' | 'verified' | 'unverified' | 'relaunch'>('all');

  // Edit modal state (mirrors full submission details)
  const [editingSubmission, setEditingSubmission] = useState<WebsiteSubmission | null>(null);
  const [editName, setEditName] = useState('');
  const [editTagline, setEditTagline] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editLogoUrl, setEditLogoUrl] = useState('');
  const [editCategory, setEditCategory] = useState<Category>('Developer Tools');
  const [editTwitterHandle, setEditTwitterHandle] = useState('');
  const [editSocials, setEditSocials] = useState<ProductSocial[]>([]);
  const [editDemoVideoUrl, setEditDemoVideoUrl] = useState('');
  const [editScreenshots, setEditScreenshots] = useState<string[]>([]);
  const [newEditScreenshotUrl, setNewEditScreenshotUrl] = useState('');
  const [isLoadingEditDetails, setIsLoadingEditDetails] = useState(false);
  const [isUploadingEditAsset, setIsUploadingEditAsset] = useState(false);
  const [isRefetchingLogo, setIsRefetchingLogo] = useState(false);
  const [editDescription, setEditDescription] = useState('');
  const [editProblemItSolves, setEditProblemItSolves] = useState('');
  const [editSolution, setEditSolution] = useState('');
  const [editUniqueSellingPoint, setEditUniqueSellingPoint] = useState('');
  const [editTargetAudience, setEditTargetAudience] = useState('');
  const [editPricingModel, setEditPricingModel] = useState('');
  const [editCreatorName, setEditCreatorName] = useState('');
  const [editCreatorRole, setEditCreatorRole] = useState('');
  const [editCreatorXHandle, setEditCreatorXHandle] = useState('');
  const [editCreatorAvatar, setEditCreatorAvatar] = useState('');
  const [editBackerName, setEditBackerName] = useState('');
  const [editBackerEmail, setEditBackerEmail] = useState('');
  const [editOfferDiscount, setEditOfferDiscount] = useState('');
  const [editOfferCode, setEditOfferCode] = useState('');
  const [editOfferUrl, setEditOfferUrl] = useState('');
  const [editOfferDetails, setEditOfferDetails] = useState('');

  // Details modal state & Lightbox state
  const [viewingDetailsSubmission, setViewingDetailsSubmission] = useState<WebsiteSubmission | null>(null);
  const [copiedOfferCode, setCopiedOfferCode] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Lazy-load full submission details (including screenshots) when reviewing or editing a submission
  useEffect(() => {
    if (viewingDetailsSubmission?.id && (!viewingDetailsSubmission.screenshots || viewingDetailsSubmission.screenshots.length === 0)) {
      loadSubmissionById(viewingDetailsSubmission.id).then((fullSub) => {
        if (fullSub && fullSub.screenshots && fullSub.screenshots.length > 0) {
          setViewingDetailsSubmission((prev) => (prev?.id === fullSub.id ? { ...prev, ...fullSub } : prev));
        }
      });
    }
  }, [viewingDetailsSubmission?.id]);

  useEffect(() => {
    if (!editingSubmission?.id) return;
    if (editingSubmission.screenshots && editingSubmission.screenshots.length > 0) return;
    let active = true;
    setIsLoadingEditDetails(true);
    loadSubmissionById(editingSubmission.id)
      .then((fullSub) => {
        if (!active || !fullSub) return;
        setEditingSubmission((prev) => (prev?.id === fullSub.id ? { ...prev, ...fullSub } : prev));
        if (fullSub.screenshots && fullSub.screenshots.length > 0) {
          setEditScreenshots((prev) => (prev.length > 0 ? prev : fullSub.screenshots || []));
        }
        if (fullSub.description) setEditDescription((prev) => prev || fullSub.description || '');
        if (fullSub.problemItSolves) setEditProblemItSolves((prev) => prev || fullSub.problemItSolves || '');
        if (fullSub.solution) setEditSolution((prev) => prev || fullSub.solution || '');
        if (fullSub.uniqueSellingPoint) setEditUniqueSellingPoint((prev) => prev || fullSub.uniqueSellingPoint || '');
        if (fullSub.targetAudience) setEditTargetAudience((prev) => prev || fullSub.targetAudience || '');
        if (fullSub.pricingModel) setEditPricingModel((prev) => prev || fullSub.pricingModel || '');
        if (fullSub.demoVideoUrl) setEditDemoVideoUrl((prev) => prev || fullSub.demoVideoUrl || '');
        if (fullSub.socials && fullSub.socials.length > 0) {
          setEditSocials((prev) => (prev.length > 0 ? prev : fullSub.socials || []));
        }
      })
      .finally(() => {
        if (active) setIsLoadingEditDetails(false);
      });
    return () => {
      active = false;
    };
  }, [editingSubmission?.id]);

  const handleCopyOfferCode = (code: string) => {
    try {
      navigator.clipboard.writeText(code);
      setCopiedOfferCode(true);
      playSound('click', soundEnabled);
      setTimeout(() => setCopiedOfferCode(false), 2000);
    } catch { }
  };

  // Revoke confirmation modal state
  const [revokeTarget, setRevokeTarget] = useState<WebsiteSubmission | null>(null);

  // Filtered submissions
  const filteredSubmissions = submissions
    .filter((sub) => {
      if (showOnlyAutoRelaunch) {
        if (!sub.autoRelaunch && !sub.autoRelaunchPaid) return false;
      } else {
        const currentStatus = sub.status || 'under_review';
        if (statusFilter !== 'all' && currentStatus !== statusFilter) return false;
      }
      if (selectedCategory !== 'All' && !sub.category?.toLowerCase().includes(selectedCategory.toLowerCase())) return false;
      if (futureWeekFilter !== 'all') {
        const subWeek =
          sub.scheduledLaunchWeek != null
            ? Number(sub.scheduledLaunchWeek)
            : sub.scheduledLaunchDate != null
            ? getWeekNumber(Number(sub.scheduledLaunchDate))
            : getWeekNumber(sub.submittedAt);
        if (subWeek !== futureWeekFilter) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = (sub.name || '').toLowerCase().includes(q);
        const matchTagline = (sub.tagline || '').toLowerCase().includes(q);
        const matchUrl = (sub.url || '').toLowerCase().includes(q);
        const matchBacker = (sub.backerName || '').toLowerCase().includes(q);
        if (!matchName && !matchTagline && !matchUrl && !matchBacker) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (submissionSort === 'oldest') return (a.submittedAt ?? 0) - (b.submittedAt ?? 0);
      if (submissionSort === 'name') return (a.name || '').localeCompare(b.name || '');
      return (b.submittedAt ?? 0) - (a.submittedAt ?? 0);
    });

  // Sorted products for management (sponsors are not products)
  const sortedProducts = [...directoryProducts].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));

  // Read-only lookup: which live sponsor placement is linked to each product.
  // Sponsor grants and revokes only happen in the Sponsors tab.
  const sponsorByProductId = new Map<string, Sponsor>();
  sponsors.forEach((s) => {
    if (s.productId && s.status !== 'ended' && s.status !== 'expired') {
      sponsorByProductId.set(s.productId, s);
    }
  });

  // Filtered products
  const filteredProducts = sortedProducts.filter((p) => {
    if (productCategoryFilter !== 'All' && p.category !== productCategoryFilter) return false;
    if (productVerifiedFilter === 'verified' && !p.verified) return false;
    if (productVerifiedFilter === 'unverified' && p.verified) return false;
    if (productVerifiedFilter === 'relaunch' && !p.autoRelaunch && !p.autoRelaunchPaid) return false;
    if (futureWeekFilter !== 'all') {
      const prodWeek =
        p.scheduledLaunchWeek != null
          ? Number(p.scheduledLaunchWeek)
          : p.scheduledLaunchDate != null
          ? getWeekNumber(Number(p.scheduledLaunchDate))
          : getWeekNumber(p.createdAt);
      if (prodWeek !== futureWeekFilter) return false;
    }
    if (productSearchQuery.trim()) {
      const q = productSearchQuery.toLowerCase();
      const matchName = p.name.toLowerCase().includes(q);
      const matchTagline = p.tagline.toLowerCase().includes(q);
      const matchCategory = p.category.toLowerCase().includes(q);
      const matchUrl = p.url.toLowerCase().includes(q);
      if (!matchName && !matchTagline && !matchCategory && !matchUrl) return false;
    }
    return true;
  });

  const isDefaultBannerId = (id: string) => id === 'default' || id.startsWith('default_banner_');

  // Current featured items (multiple products + multiple default banners supported)
  const isDefaultFeatured = featuredProductId === null || featuredProductId === 'default';
  const isEmptyFeatured = featuredProductId === '' || featuredProductId === 'empty';

  const activeFeaturedIds = featuredProductIds.length > 0
    ? featuredProductIds
    : (!isDefaultFeatured && !isEmptyFeatured && featuredProductId ? [featuredProductId] : []);

  type ActiveFeaturedItem =
    | { kind: 'product'; id: string; product: Product }
    | { kind: 'banner'; id: string };

  const activeFeaturedItems: ActiveFeaturedItem[] = activeFeaturedIds
    .map((id): ActiveFeaturedItem | null => {
      if (isDefaultBannerId(id)) {
        return { kind: 'banner', id };
      }
      const strip = (val: string) => val.replace(/^prod-/, '');
      const prod = products.find((p) => p.id === id || strip(p.id) === strip(id));
      if (prod) return { kind: 'product', id, product: prod };

      const sub = submissions.find((s) => s.id === id || strip(s.id) === strip(id));
      if (sub) {
        return { kind: 'product', id, product: { ...submissionToProduct(sub, 1), id } };
      }

      // Fallback placeholder so stray featured IDs in site_settings are always visible & removable
      return {
        kind: 'product',
        id,
        product: {
          id,
          rank: 1,
          name: `Featured ID (${id})`,
          tagline: 'Unlisted or unapproved startup in Featured Spotlight — click Remove to clear.',
          url: '',
          category: 'SaaS',
          clicks: 0,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          verified: false,
        },
      };
    })
    .filter((item): item is ActiveFeaturedItem => item !== null);

  const activeFeaturedProducts: Product[] = activeFeaturedItems
    .filter((item): item is { kind: 'product'; id: string; product: Product } => item.kind === 'product')
    .map((item) => item.product);

  const activeBannerCount = activeFeaturedItems.filter((item) => item.kind === 'banner').length;

  const featuredProduct = activeFeaturedProducts[0] || null;

  // Search state for Add Featured Product dropdown
  const [featuredSearchQuery, setFeaturedSearchQuery] = useState('');
  const [isFeaturedSearchOpen, setIsFeaturedSearchOpen] = useState(false);

  // Quick Assign Sponsor modal state (from Live Products tab)
  const [sponsorAssignProduct, setSponsorAssignProduct] = useState<Product | null>(null);
  const [sponsorAssignTier, setSponsorAssignTier] = useState<'trial' | '1mo' | '3mo' | '1yr'>('1mo');
  const [sponsorAssignEmail, setSponsorAssignEmail] = useState('');
  const [isAssigningSponsor, setIsAssigningSponsor] = useState(false);

  const openAssignSponsorModal = (product: Product) => {
    playSound('click', soundEnabled);
    const matchingSub = submissions.find(
      (s) => publishedProductId(s.id) === product.id || s.id === product.id
    );
    setSponsorAssignEmail(product.sponsorContactEmail || matchingSub?.backerEmail || '');
    setSponsorAssignTier('1mo');
    setSponsorAssignProduct(product);
  };

  const handleConfirmAssignSponsor = async () => {
    if (!sponsorAssignProduct || isAssigningSponsor) return;
    setIsAssigningSponsor(true);
    const now = Date.now();
    const days =
      sponsorAssignTier === 'trial'
        ? 7
        : sponsorAssignTier === '3mo'
          ? 90
          : sponsorAssignTier === '1yr'
            ? 365
            : 30;
    const p = sponsorAssignProduct;
    await onCreateSponsor({
      id: `spn_${now}_${Math.random().toString(36).slice(2, 8)}`,
      productId: p.id,
      name: p.name,
      tagline: p.tagline,
      url: p.url,
      logoUrl: p.logoUrl,
      category: p.category,
      contactEmail: sponsorAssignEmail.trim() || undefined,
      tier: sponsorAssignTier,
      status: 'active',
      startedAt: now,
      expiresAt: now + days * 86400 * 1000,
      clicks: 0,
      source: 'admin_grant',
    });
    playSound('success', soundEnabled);
    try {
      confetti({ particleCount: 40, spread: 60, origin: { y: 0.6 } });
    } catch { }
    setIsAssigningSponsor(false);
    setSponsorAssignProduct(null);
  };

  const handleAddFeatured = (productId: string) => {
    if (activeFeaturedIds.includes(productId)) return;
    const nextIds = [...activeFeaturedIds, productId];
    if (onSetFeaturedProducts) {
      onSetFeaturedProducts(nextIds, 'active');
    } else {
      onSetFeatured(nextIds[0]);
    }
    playSound('success', soundEnabled);
    try {
      confetti({
        particleCount: 20,
        spread: 45,
        origin: { y: 0.6 },
      });
    } catch { }
  };

  const handleAddDefaultBanner = () => {
    const newBannerId = `default_banner_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const nextIds = [...activeFeaturedIds, newBannerId];
    if (onSetFeaturedProducts) {
      onSetFeaturedProducts(nextIds, 'active');
    }
    playSound('success', soundEnabled);
  };

  const handleRemoveFeatured = (productId: string) => {
    const nextIds = activeFeaturedIds.filter((id) => id !== productId);
    const nextMode = nextIds.length === 0 ? 'default' : 'active';
    if (onSetFeaturedProducts) {
      onSetFeaturedProducts(nextIds, nextMode);
    } else {
      onSetFeatured(nextIds.length > 0 ? nextIds[0] : null);
    }
    playSound('click', soundEnabled);
  };

  const handleMoveFeaturedUp = (index: number) => {
    if (index <= 0) return;
    const copy = [...activeFeaturedIds];
    const temp = copy[index - 1];
    copy[index - 1] = copy[index];
    copy[index] = temp;
    if (onSetFeaturedProducts) {
      onSetFeaturedProducts(copy, 'active');
    } else {
      onSetFeatured(copy[0]);
    }
    playSound('click', soundEnabled);
  };

  const handleMoveFeaturedDown = (index: number) => {
    if (index >= activeFeaturedIds.length - 1) return;
    const copy = [...activeFeaturedIds];
    const temp = copy[index + 1];
    copy[index + 1] = copy[index];
    copy[index] = temp;
    if (onSetFeaturedProducts) {
      onSetFeaturedProducts(copy, 'active');
    } else {
      onSetFeatured(copy[0]);
    }
    playSound('click', soundEnabled);
  };

  const handleSetFeaturedMode = (mode: 'default' | 'empty') => {
    if (onSetFeaturedProducts) {
      onSetFeaturedProducts([], mode);
    }
    onSetFeatured(mode);
    playSound('click', soundEnabled);
  };

  const handleMoveUp = (product: Product) => {
    if (!onAssignRank) return;
    const currentIndex = sortedProducts.findIndex((p) => p.id === product.id);
    if (currentIndex <= 0) return;
    playSound('click', soundEnabled);
    onAssignRank(product.id, currentIndex);
  };

  const handleMoveDown = (product: Product) => {
    if (!onAssignRank) return;
    const currentIndex = sortedProducts.findIndex((p) => p.id === product.id);
    if (currentIndex < 0 || currentIndex >= sortedProducts.length - 1) return;
    playSound('click', soundEnabled);
    onAssignRank(product.id, currentIndex + 2);
  };

  const handleAccept = (sub: WebsiteSubmission) => {
    playSound('success', soundEnabled);
    try {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#000000', '#22c55e', '#3b82f6', '#f59e0b'],
      });
    } catch { }

    const isFuture = !isLaunched(sub);
    onAcceptSubmission(sub);

    if (isFuture) {
      const targetMs = getTargetLaunchMs(sub);
      const targetWeek = sub.scheduledLaunchWeek != null ? `Week ${sub.scheduledLaunchWeek}` : new Date(targetMs).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      setFutureLaunchToast(`"${sub.name}" approved! It has been scheduled for ${targetWeek} and added to the Future Launches tab.`);
      setTimeout(() => setFutureLaunchToast(null), 6000);
    }
  };

  const handlePublishFutureItemLive = (item: (typeof allFutureLaunches)[0]) => {
    if (!window.confirm(`Publish "${item.name}" live to the public directory right now?`)) return;
    playSound('success', soundEnabled);
    try {
      confetti({
        particleCount: 60,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#000000', '#22c55e', '#3b82f6', '#f59e0b'],
      });
    } catch { }

    const now = Date.now();
    if (item.productRef) {
      const updated: Product = {
        ...item.productRef,
        scheduledLaunchWeek: undefined,
        scheduledLaunchDate: now,
        createdAt: now,
      };
      onUpdateProduct?.(updated);
    }
    if (item.submissionRef) {
      const updatedSub: WebsiteSubmission = {
        ...item.submissionRef,
        scheduledLaunchWeek: undefined,
        scheduledLaunchDate: now,
        status: 'approved',
      };
      onAcceptSubmission(updatedSub);
    }
    setFutureLaunchToast(`"${item.name}" is now published LIVE in the directory!`);
    setTimeout(() => setFutureLaunchToast(null), 5000);
  };

  const handleOpenReschedule = (item: (typeof allFutureLaunches)[0]) => {
    setReschedulingItem(item);
    setRescheduleWeekChoice(item.scheduledLaunchWeek != null ? item.scheduledLaunchWeek : getWeekNumber());
  };

  const handleConfirmReschedule = () => {
    if (!reschedulingItem || rescheduleWeekChoice === null) return;
    playSound('click', soundEnabled);

    if (rescheduleWeekChoice === 'now') {
      handlePublishFutureItemLive(reschedulingItem);
      setReschedulingItem(null);
      return;
    }

    const weekNum = Number(rescheduleWeekChoice);
    const weekStart = getWeekByNumber(weekNum).start;

    if (reschedulingItem.productRef) {
      const updated: Product = {
        ...reschedulingItem.productRef,
        scheduledLaunchWeek: weekNum,
        scheduledLaunchDate: weekStart,
      };
      onUpdateProduct?.(updated);
    }
    if (reschedulingItem.submissionRef) {
      const updatedSub: WebsiteSubmission = {
        ...reschedulingItem.submissionRef,
        scheduledLaunchWeek: weekNum,
        scheduledLaunchDate: weekStart,
      };
      onUpdateSubmission(updatedSub);
    }
    setFutureLaunchToast(`"${reschedulingItem.name}" rescheduled for Week ${weekNum}!`);
    setTimeout(() => setFutureLaunchToast(null), 4000);
    setReschedulingItem(null);
  };

  const handleDelistFutureItem = (item: (typeof allFutureLaunches)[0]) => {
    if (item.productRef) {
      handleDelist(item.productRef);
    } else if (item.submissionRef) {
      handleReject(item.submissionRef.id);
    }
  };

  const handleViewFutureDetails = (item: (typeof allFutureLaunches)[0]) => {
    if (item.submissionRef) {
      setViewingDetailsSubmission(item.submissionRef);
    } else if (item.productRef) {
      const p = item.productRef;
      const syntheticSub: WebsiteSubmission = {
        id: p.id,
        name: p.name,
        tagline: p.tagline,
        url: p.url,
        category: p.category as Category,
        logoUrl: p.logoUrl,
        problemItSolves: p.problemItSolves || '',
        solution: p.solution || '',
        uniqueSellingPoint: p.uniqueSellingPoint || '',
        screenshots: p.screenshots,
        demoVideoUrl: p.demoVideoUrl,
        twitterHandle: p.twitterHandle,
        socials: p.socials,
        creatorName: p.creatorName,
        creatorUsername: p.creatorUsername,
        creatorAvatar: p.creatorAvatar,
        backerName: p.creatorName || 'Creator',
        submittedBy: p.submittedBy,
        offerDiscount: p.offerDiscount,
        offerCode: p.offerCode,
        offerUrl: p.offerUrl,
        offerDetails: p.offerDetails,
        autoRelaunch: p.autoRelaunch,
        autoRelaunchPaid: p.autoRelaunchPaid,
        scheduledLaunchWeek: p.scheduledLaunchWeek,
        scheduledLaunchDate: p.scheduledLaunchDate,
        status: 'approved',
        submittedAt: p.createdAt || Date.now(),
      };
      setViewingDetailsSubmission(syntheticSub);
    }
  };

  const handleReject = (id: string) => {
    const target = submissions.find((s) => s.id === id);
    const targetName = target ? `"${target.name}"` : 'this submission';
    if (!window.confirm(`Are you sure you want to reject ${targetName}?`)) return;
    playSound('click', soundEnabled);
    onRejectSubmission(id);
  };

  const handleDeleteSubmission = (sub: WebsiteSubmission) => {
    if (!window.confirm(`Are you sure you want to permanently delete "${sub.name}"? This action cannot be undone.`)) return;
    playSound('click', soundEnabled);
    onDeleteSubmission(sub.id);
  };

  const handleOpenEdit = (sub: WebsiteSubmission) => {
    setEditingSubmission(sub);
    setEditName(sub.name);
    setEditTagline(sub.tagline);
    setEditUrl(sub.url);
    setEditLogoUrl(sub.logoUrl || '');
    setIsRefetchingLogo(false);
    setEditCategory(sub.category);
    setEditTwitterHandle(sub.twitterHandle || '');
    setEditSocials(sub.socials ? sub.socials.map((s) => ({ ...s })) : []);
    setEditDemoVideoUrl(sub.demoVideoUrl || '');
    setEditScreenshots(sub.screenshots ? [...sub.screenshots] : []);
    setNewEditScreenshotUrl('');
    setEditDescription(sub.description || '');
    setEditProblemItSolves(sub.problemItSolves || '');
    setEditSolution(sub.solution || '');
    setEditUniqueSellingPoint(sub.uniqueSellingPoint || '');
    setEditTargetAudience(sub.targetAudience || '');
    setEditPricingModel(sub.pricingModel || '');
    setEditCreatorName(sub.creatorName || '');
    setEditCreatorRole(sub.creatorRole || '');
    setEditCreatorXHandle(sub.creatorXHandle || '');
    setEditCreatorAvatar(sub.creatorAvatar || '');
    setEditBackerName(sub.backerName || '');
    setEditBackerEmail(sub.backerEmail || '');
    setEditOfferDiscount(sub.offerDiscount || '');
    setEditOfferCode(sub.offerCode || '');
    setEditOfferUrl(sub.offerUrl || '');
    setEditOfferDetails(sub.offerDetails || '');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubmission) return;
    const cleanUrl = editUrl.trim() || editingSubmission.url;
    const cleanSocials = editSocials
      .map((s) => ({ platform: s.platform, url: s.url.trim() }))
      .filter((s) => Boolean(s.url));
    const cleanScreenshots = editScreenshots.map((src) => src.trim()).filter(Boolean);

    const updated: WebsiteSubmission = {
      ...editingSubmission,
      name: editName.trim() || editingSubmission.name,
      tagline: editTagline.trim() || editingSubmission.tagline,
      url: cleanUrl,
      category: editCategory,
      logoUrl: editLogoUrl.trim() || getWebsiteFavicon(cleanUrl),
      twitterHandle: editTwitterHandle.trim().replace(/^@/, '') || undefined,
      socials: cleanSocials.length > 0 ? cleanSocials : undefined,
      demoVideoUrl: editDemoVideoUrl.trim() || undefined,
      screenshots: cleanScreenshots.length > 0 ? cleanScreenshots : undefined,
      description: prepareRichText(editDescription) || undefined,
      problemItSolves: prepareRichText(editProblemItSolves) || undefined,
      solution: prepareRichText(editSolution) || undefined,
      uniqueSellingPoint: prepareRichText(editUniqueSellingPoint) || undefined,
      targetAudience: editTargetAudience.trim() || undefined,
      pricingModel: editPricingModel.trim() || undefined,
      creatorName: editCreatorName.trim() || undefined,
      creatorRole: editCreatorRole.trim() || undefined,
      creatorXHandle: editCreatorXHandle.trim().replace(/^@/, '') || undefined,
      creatorAvatar: editCreatorAvatar.trim() || undefined,
      backerName: editBackerName.trim() || editingSubmission.backerName || 'Community Creator',
      backerEmail: editBackerEmail.trim() || undefined,
      offerDiscount: editOfferDiscount.trim() || undefined,
      offerCode: editOfferCode.trim().toUpperCase() || undefined,
      offerUrl: editOfferUrl.trim() || undefined,
      offerDetails: editOfferDetails.trim() || undefined,
    };
    onUpdateSubmission(updated);
    setViewingDetailsSubmission((prev) => (prev?.id === updated.id ? updated : prev));
    setEditingSubmission(null);
  };

  const handleDelist = (product: Product) => {
    if (window.confirm(`Permanently delist "${product.name}" from the directory?`)) {
      playSound('click', soundEnabled);
      onDelistProduct(product.id);
    }
  };

  const formatTimestamp = (time: number) => {
    const diffMs = Date.now() - time;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return new Date(time).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  // ── Analytics view: engagement totals, trends and leaderboards ──
  const analytics = React.useMemo(() => {
    const stripProd = (id: string) => (id || '').replace(/^prod-/, '');
    const commentsByListing = new Map<string, number>();
    for (const c of adminComments) {
      const key = stripProd(c.productId || '');
      commentsByListing.set(key, (commentsByListing.get(key) || 0) + 1);
    }
    const commentsFor = (p: Product) => commentsByListing.get(stripProd(p.id)) || 0;

    const listingCount = directoryProducts.length;
    const totalUpvotes = directoryProducts.reduce((sum, p) => sum + (p.upvotes ?? 0), 0);
    const totalClicks = directoryProducts.reduce((sum, p) => sum + (p.clicks ?? 0), 0);
    const totalComments = adminComments.length;
    const listingComments = directoryProducts.reduce((sum, p) => sum + commentsFor(p), 0);
    const avgUpvotes = listingCount > 0 ? Math.round(totalUpvotes / listingCount) : 0;
    const avgComments = listingCount > 0 ? (listingComments / listingCount).toFixed(1) : '0.0';
    const clicksPerUpvote = totalUpvotes > 0 ? (totalClicks / totalUpvotes).toFixed(2) : '0.00';
    const commentsPerHundredUpvotes =
      totalUpvotes > 0 ? ((listingComments / totalUpvotes) * 100).toFixed(1) : '0.0';
    const sponsorClicks = sponsors.reduce((sum, s) => sum + (s.clicks || 0), 0);

    const dayMs = 86400000;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const weekMode = analyticsRange === 'week';
    const currentLaunchWeek = getWeekInfo(Date.now());
    const trend = weekMode
      ? (() => {
          const totalWeeks = currentLaunchWeek.weekNumber;
          const startWeek = Math.max(1, totalWeeks - 11);
          return getWeeksRange(startWeek, totalWeeks - startWeek + 1).map((week) => {
            const inBucket = (time: number) => time >= week.start && time < week.end;
            return {
              label: week.key,
              caption: `${week.label} · ${formatWeekDateRange(week)}`,
              upvotes: adminUpvoteEvents.filter((event) => inBucket(event.createdAt)).length,
              comments: adminComments.filter((c) => inBucket(c.createdAt)).length,
              clicks: adminClickEvents.filter((event) => inBucket(event.createdAt)).length,
            };
          });
        })()
      : Array.from({ length: 14 }, (_, i) => {
          const start = todayStart.getTime() - (13 - i) * dayMs;
          const end = start + dayMs;
          const inBucket = (time: number) => time >= start && time < end;
          return {
            label: new Date(start).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            caption: new Date(start).toLocaleDateString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            }),
            upvotes: adminUpvoteEvents.filter((event) => inBucket(event.createdAt)).length,
            comments: adminComments.filter((c) => inBucket(c.createdAt)).length,
            clicks: adminClickEvents.filter((event) => inBucket(event.createdAt)).length,
          };
        });
    const trendMax = Math.max(
      1,
      ...trend.map((point) => point.upvotes + point.comments + point.clicks)
    );
    const trendUpvotes = trend.reduce((sum, point) => sum + point.upvotes, 0);
    const trendComments = trend.reduce((sum, point) => sum + point.comments, 0);
    const trendClicks = trend.reduce((sum, point) => sum + point.clicks, 0);
    const commentsLast14 = adminComments.filter(
      (c) => c.createdAt >= todayStart.getTime() - 13 * dayMs
    ).length;

    /* Top listings: filter by period (day, week, month, all time) and category */
    const categoryOf = (p: Product): string =>
      (p.category || 'Uncategorized').split(',')[0].trim() || 'Uncategorized';
    const periodStart = (() => {
      if (listingPeriod === 'all') return 0;
      if (listingPeriod === 'week') return currentLaunchWeek.start;
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      if (listingPeriod === 'month') start.setDate(1);
      return start.getTime();
    })();
    const periodLabel =
      listingPeriod === 'all'
        ? 'All time'
        : listingPeriod === 'day'
          ? 'Today'
          : listingPeriod === 'week'
            ? 'This week'
            : 'This month';
    const listingCategories: string[] = [];
    for (const product of directoryProducts) {
      const category = categoryOf(product);
      if (!listingCategories.includes(category)) listingCategories.push(category);
    }
    listingCategories.sort((a, b) => a.localeCompare(b));
    const listingPool =
      listingCategory === 'All'
        ? directoryProducts
        : directoryProducts.filter((p) => categoryOf(p) === listingCategory);
    const inPeriod = (time: number) => time >= periodStart;
    const upvotesInPeriod = (p: Product) => {
      if (listingPeriod === 'all') return p.upvotes ?? 0;
      const key = stripProd(p.id);
      return adminUpvoteEvents.filter(
        (event) => stripProd(event.productId) === key && inPeriod(event.createdAt)
      ).length;
    };
    const commentsInPeriod = (p: Product) => {
      if (listingPeriod === 'all') return commentsFor(p);
      const key = stripProd(p.id);
      return adminComments.filter(
        (c) => stripProd(c.productId || '') === key && inPeriod(c.createdAt)
      ).length;
    };
    const clicksInPeriod = (p: Product) => {
      if (listingPeriod === 'all') return p.clicks ?? 0;
      const key = stripProd(p.id);
      return adminClickEvents.filter(
        (event) => stripProd(event.productId) === key && inPeriod(event.createdAt)
      ).length;
    };
    const topListings = [...listingPool]
      .map((p) => ({
        id: p.id,
        name: p.name,
        logoUrl: p.logoUrl,
        category: categoryOf(p),
        upvotes: upvotesInPeriod(p),
        comments: commentsInPeriod(p),
        clicks: clicksInPeriod(p),
      }))
      .sort((a, b) => b.upvotes - a.upvotes || b.comments - a.comments)
      .slice(0, 8);

    const categoryMap = new Map<string, { listings: number; upvotes: number; comments: number; clicks: number }>();
    for (const p of directoryProducts) {
      const key = (p.category || 'Uncategorized').split(',')[0].trim() || 'Uncategorized';
      const row = categoryMap.get(key) || { listings: 0, upvotes: 0, comments: 0, clicks: 0 };
      row.listings += 1;
      row.upvotes += p.upvotes ?? 0;
      row.comments += commentsFor(p);
      row.clicks += p.clicks ?? 0;
      categoryMap.set(key, row);
    }
    const categories = [...categoryMap.entries()]
      .map(([name, row]) => ({ name, ...row }))
      .sort((a, b) => b.upvotes - a.upvotes)
      .slice(0, 8);

    const recentComments = [...adminComments]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 6)
      .map((c) => {
        const key = stripProd(c.productId || '');
        const product = directoryProducts.find((p) => stripProd(p.id) === key);
        return {
          id: c.id,
          userName: c.userName || 'Anonymous',
          content: c.content,
          createdAt: c.createdAt,
          productName: product?.name || 'Delisted listing',
        };
      });

    const totalSubmissions = submissions.length;
    const approvalRate = totalSubmissions > 0 ? Math.round((approvedCount / totalSubmissions) * 100) : 0;
    const submissionsLast7 = submissions.filter((s) => (s.submittedAt ?? 0) >= Date.now() - 7 * dayMs).length;

    return {
      listingCount,
      totalUpvotes,
      totalClicks,
      totalComments,
      listingComments,
      avgUpvotes,
      avgComments,
      clicksPerUpvote,
      commentsPerHundredUpvotes,
      sponsorClicks,
      trend,
      trendMax,
      trendUpvotes,
      trendComments,
      trendClicks,
      commentsLast14,
      topListings,
      listingCategories,
      listingPeriodLabel: periodLabel,
      categories,
      recentComments,
      totalSubmissions,
      approvalRate,
      submissionsLast7,
    };
  }, [
    directoryProducts,
    adminComments,
    adminUpvoteEvents,
    adminClickEvents,
    analyticsRange,
    listingPeriod,
    listingCategory,
    sponsors,
    submissions,
    approvedCount,
  ]);

  /* Bars for the analytics chart: real upvote and comment counts per bucket */
  const analyticsChartPoints = React.useMemo(
    () =>
      analytics.trend.map((point) => ({
        label: point.label,
        caption: point.caption,
        values: {
          upvotes: chartSeries.upvotes ? point.upvotes : 0,
          comments: chartSeries.comments ? point.comments : 0,
          clicks: chartSeries.clicks ? point.clicks : 0,
        },
      })),
    [analytics.trend, chartSeries.upvotes, chartSeries.comments, chartSeries.clicks]
  );

  const commandItems: CommandItem[] = [
    {
      id: 'nav-dashboard',
      label: 'Dashboard',
      subtitle: 'Directory overview and pending queue summary',
      group: 'Navigation',
      onSelect: () => setActiveView('dashboard'),
    },
    {
      id: 'nav-analytics',
      label: 'Analytics',
      subtitle: 'Upvotes, comments and outbound clicks across the directory',
      group: 'Navigation',
      onSelect: () => setActiveView('analytics'),
    },
    {
      id: 'nav-submissions',
      label: 'Submissions',
      subtitle: `${pendingCount} pending · ${submissions.length} total`,
      group: 'Navigation',
      badge: pendingCount > 0 ? `${pendingCount} pending` : undefined,
      onSelect: () => setActiveView('submissions'),
    },
    {
      id: 'nav-future',
      label: 'Future Launches',
      subtitle: `${allFutureLaunches.length} scheduled launches`,
      group: 'Navigation',
      onSelect: () => setActiveView('future'),
    },
    {
      id: 'nav-products',
      label: 'Live Products',
      subtitle: `${directoryProducts.length} live directory products`,
      group: 'Navigation',
      onSelect: () => setActiveView('products'),
    },
    {
      id: 'nav-featured',
      label: 'Featured Spotlight',
      subtitle: `${activeFeaturedProducts.length} active featured tools`,
      group: 'Navigation',
      onSelect: () => setActiveView('featured'),
    },
    {
      id: 'nav-sponsors',
      label: 'Sponsors & Trials',
      subtitle: `${activeSponsorsCount} active sidebar sponsors`,
      group: 'Navigation',
      onSelect: () => setActiveView('sponsors'),
    },
    {
      id: 'nav-paid',
      label: 'Paid Startups',
      subtitle: `${paidStartupsCount} paid placements (One-Off, Featured, Sponsored)`,
      group: 'Navigation',
      onSelect: () => setActiveView('paid'),
    },
    {
      id: 'nav-orders',
      label: 'Directory Orders',
      subtitle: 'Directory submission orders and buyer details',
      group: 'Navigation',
      onSelect: () => setActiveView('orders'),
    },
    {
      id: 'nav-reviews',
      label: 'Reviews',
      subtitle: 'Visitor reviews, ratings, and moderation',
      group: 'Navigation',
      onSelect: () => setActiveView('reviews'),
    },
    ...submissions.slice(0, 12).map((sub) => ({
      id: `sub-${sub.id}`,
      label: sub.name,
      subtitle: formatCleanDomain(sub.url),
      group: 'Submissions',
      badge: sub.status === 'approved' ? 'Approved' : sub.status === 'rejected' ? 'Rejected' : 'Pending',
      onSelect: () => {
        setActiveView('submissions');
        setViewingDetailsSubmission(sub);
      },
    })),
    ...sortedProducts.slice(0, 12).map((p) => ({
      id: `prod-${p.id}`,
      label: p.name,
      subtitle: formatCleanDomain(p.url),
      group: 'Live Products',
      badge: p.rank ? `#${p.rank}` : undefined,
      onSelect: () => {
        setActiveView('products');
        setProductSearchQuery(p.name);
      },
    })),
  ];

  const viewTitles: Record<typeof activeView, string> = {
    dashboard: 'Dashboard',
    analytics: 'Analytics',
    submissions: 'Submissions',
    future: 'Future Launches',
    products: 'Live Products',
    featured: 'Featured Spotlight',
    sponsors: 'Sponsors & Trials',
    paid: 'Paid Startups',
    orders: 'Directory Orders',
    reviews: 'Reviews',
  };

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-4">
        {/* Brand Row + Collapse Toggle */}
        <div className={`flex items-center pt-1 ${collapsed ? 'flex-col gap-2.5' : 'justify-between px-2'}`}>
          <button
            type="button"
            onClick={() => {
              switchView('dashboard');
            }}
            className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
            title="TopSAAS Admin Dashboard"
          >
            <TopSAASLogo size={26} imgClassName="rounded-md" />
            {!collapsed && (
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-sm font-bold tracking-tight text-neutral-950 truncate">
                  TopSAAS
                </span>
                <span className="rounded bg-neutral-200/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-neutral-600">
                  Admin
                </span>
              </div>
            )}
          </button>

          {/* Desktop Collapse / Expand Button */}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            className="hidden lg:inline-flex rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-200/60 hover:text-neutral-800 transition-colors cursor-pointer shrink-0"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>

          {/* Mobile Drawer Close Button */}
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-200/60 hover:text-neutral-700 lg:hidden cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Quick Search / Jump */}
        <button
          type="button"
          onClick={() => {
            setCommandPaletteOpen(true);
            setMobileSidebarOpen(false);
          }}
          title="Search or jump to (⌘K)"
          className={`flex items-center rounded-lg border border-neutral-200 bg-surface text-xs text-neutral-400 shadow-2xs hover:border-neutral-300 hover:text-neutral-600 transition-colors cursor-pointer ${
            collapsed ? 'mx-auto h-9 w-9 justify-center p-0' : 'w-full justify-between gap-2 px-2.5 py-1.5'
          }`}
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
            {!collapsed && <span className="truncate">Search or jump to...</span>}
          </span>
          {!collapsed && (
            <kbd className="rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-neutral-500 shrink-0">
              ⌘K
            </kbd>
          )}
        </button>

        {/* Primary Nav */}
        <nav className="space-y-4" aria-label="Admin sections">
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                switchView('dashboard');
                playSound('click', soundEnabled);
              }}
              title="Dashboard"
              className={`flex items-center rounded-lg text-xs transition-colors cursor-pointer ${
                collapsed ? 'mx-auto h-9 w-9 justify-center p-0' : 'w-full justify-between px-2.5 py-2'
              } ${
                activeView === 'dashboard'
                  ? 'bg-surface text-neutral-950 font-semibold shadow-2xs border border-neutral-200/80'
                  : 'text-neutral-600 font-medium hover:bg-neutral-200/50 hover:text-neutral-950 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <LayoutGrid className="h-4 w-4 text-neutral-500 shrink-0" />
                {!collapsed && <span>Dashboard</span>}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                switchView('analytics');
                playSound('click', soundEnabled);
              }}
              title="Analytics"
              className={`flex items-center rounded-lg text-xs transition-colors cursor-pointer ${
                collapsed ? 'mx-auto h-9 w-9 justify-center p-0' : 'w-full justify-between px-2.5 py-2'
              } ${
                activeView === 'analytics'
                  ? 'bg-surface text-neutral-950 font-semibold shadow-2xs border border-neutral-200/80'
                  : 'text-neutral-600 font-medium hover:bg-neutral-200/50 hover:text-neutral-950 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <BarChart3 className="h-4 w-4 text-neutral-500 shrink-0" />
                {!collapsed && <span>Analytics</span>}
              </span>
            </button>
          </div>

          <div className="space-y-1">
            {!collapsed && (
              <div className="px-2.5 text-[11px] font-medium text-neutral-400">
                Directory
              </div>
            )}
            <div className="space-y-0.5">
              {(
                [
                  {
                    key: 'submissions' as const,
                    label: 'Submissions',
                    icon: Clock,
                    count: pendingCount > 0 ? pendingCount : submissions.length,
                    highlight: pendingCount > 0,
                  },
                  {
                    key: 'future' as const,
                    label: 'Future Launches',
                    icon: Rocket,
                    count: allFutureLaunches.length,
                    highlight: false,
                  },
                  {
                    key: 'products' as const,
                    label: 'Live Products',
                    icon: LayoutList,
                    count: directoryProducts.length,
                    highlight: false,
                  },
                  {
                    key: 'featured' as const,
                    label: 'Featured',
                    icon: Crown,
                    count: activeFeaturedProducts.length,
                    highlight: false,
                  },
                  {
                    key: 'sponsors' as const,
                    label: 'Sponsors & Trials',
                    icon: Megaphone,
                    count: activeSponsorsCount,
                    highlight: false,
                  },
                  {
                    key: 'paid' as const,
                    label: 'Paid Startups',
                    icon: BadgeCheck,
                    count: paidStartupsCount,
                    highlight: false,
                  },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = activeView === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      switchView(item.key);
                      playSound('click', soundEnabled);
                    }}
                    title={`${item.label} (${item.count})`}
                    className={`relative flex items-center rounded-lg text-xs transition-colors cursor-pointer ${
                      collapsed ? 'mx-auto h-9 w-9 justify-center p-0' : 'w-full justify-between px-2.5 py-2'
                    } ${
                      active
                        ? 'bg-surface text-neutral-950 font-semibold shadow-2xs border border-neutral-200/80'
                        : 'text-neutral-600 font-medium hover:bg-neutral-200/50 hover:text-neutral-950 border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-neutral-900' : 'text-neutral-400'}`} />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!collapsed ? (
                      <span
                        className={`ml-2 rounded-md px-1.5 py-0.5 text-[10px] font-semibold font-mono-num shrink-0 ${
                          item.highlight
                            ? 'bg-amber-100 text-amber-800'
                            : active
                              ? 'bg-neutral-100 text-neutral-700'
                              : 'text-neutral-400'
                        }`}
                      >
                        {item.count}
                      </span>
                    ) : (
                      item.highlight && (
                        <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-[#FAFAFA]" />
                      )
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  switchView('orders');
                  playSound('click', soundEnabled);
                }}
                title="Directory Orders"
                className={`flex items-center rounded-lg text-xs transition-colors cursor-pointer ${
                  collapsed ? 'mx-auto h-9 w-9 justify-center p-0' : 'w-full justify-between px-2.5 py-2'
                } ${
                  activeView === 'orders'
                    ? 'bg-surface text-neutral-950 font-semibold shadow-2xs border border-neutral-200/80'
                    : 'text-neutral-600 font-medium hover:bg-neutral-200/50 hover:text-neutral-950 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <ClipboardList className={`h-4 w-4 shrink-0 ${activeView === 'orders' ? 'text-neutral-900' : 'text-neutral-400'}`} />
                  {!collapsed && <span className="truncate">Directory Orders</span>}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  switchView('reviews');
                  playSound('click', soundEnabled);
                }}
                title="Reviews"
                className={`flex items-center rounded-lg text-xs transition-colors cursor-pointer ${
                  collapsed ? 'mx-auto h-9 w-9 justify-center p-0' : 'w-full justify-between px-2.5 py-2'
                } ${
                  activeView === 'reviews'
                    ? 'bg-surface text-neutral-950 font-semibold shadow-2xs border border-neutral-200/80'
                    : 'text-neutral-600 font-medium hover:bg-neutral-200/50 hover:text-neutral-950 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Star className={`h-4 w-4 shrink-0 ${activeView === 'reviews' ? 'text-neutral-900' : 'text-neutral-400'}`} />
                  {!collapsed && <span className="truncate">Reviews</span>}
                </span>
              </button>
            </div>
          </div>
        </nav>
      </div>

      {/* Bottom Controls */}
      <div className="space-y-2 border-t border-neutral-200/80 pt-3">
        <button
          type="button"
          role="switch"
          aria-checked={sponsorRailsEnabled}
          onClick={() => {
            playSound('click', soundEnabled);
            onToggleSponsorRails?.(!sponsorRailsEnabled);
          }}
          className={`flex items-center rounded-lg border border-neutral-200/90 bg-surface text-xs font-medium text-neutral-700 hover:bg-neutral-50 transition-colors cursor-pointer ${
            collapsed ? 'mx-auto h-9 w-9 justify-center p-0' : 'w-full justify-between px-2.5 py-2'
          }`}
          title={`Side Sponsors: ${sponsorRailsEnabled ? 'ON' : 'OFF'}`}
        >
          <span className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                sponsorRailsEnabled ? 'bg-emerald-500' : 'bg-neutral-300'
              }`}
            />
            {!collapsed && <span>Side Sponsors</span>}
          </span>
          {!collapsed && (
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                sponsorRailsEnabled
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-neutral-100 text-neutral-500'
              }`}
            >
              {sponsorRailsEnabled ? 'ON' : 'OFF'}
            </span>
          )}
        </button>

        <div className={`flex items-center gap-1.5 ${collapsed ? 'flex-col' : ''}`}>
          <button
            type="button"
            onClick={onBackToDirectory}
            title="Back to Site"
            className={`flex items-center justify-center gap-1.5 rounded-lg border border-neutral-200 bg-surface text-xs font-medium text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950 transition-colors cursor-pointer ${
              collapsed ? 'h-9 w-9 p-0' : 'flex-1 px-2.5 py-1.5'
            }`}
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>Back to Site</span>}
          </button>

          {onSignOutAdmin && (
            <button
              type="button"
              onClick={onSignOutAdmin}
              title="Lock admin session and sign out"
              className={`flex items-center justify-center rounded-lg border border-red-200 bg-red-50/70 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors cursor-pointer ${
                collapsed ? 'h-9 w-9 p-0' : 'px-2.5 py-1.5'
              }`}
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div id="admin-accept-page" className="min-h-screen lg:h-screen lg:overflow-hidden flex bg-surface text-neutral-900">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`hidden lg:flex lg:shrink-0 lg:flex-col lg:h-full lg:overflow-y-auto border-r border-neutral-200 bg-[#FAFAFA] transition-[width] duration-200 ${
          sidebarCollapsed ? 'lg:w-[64px] p-2.5' : 'lg:w-60 p-3.5'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile & Tablet Slide-over Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-black/40 backdrop-blur-[1px]"
          onClick={() => setMobileSidebarOpen(false)}
        >
          <aside
            className="w-68 max-w-[82vw] h-full bg-[#FAFAFA] border-r border-neutral-200 p-4 shadow-xl overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area (independent scroll container so sidebar & window never shift) */}
      <div
        ref={mainPaneRef}
        className="flex-1 min-w-0 flex flex-col bg-surface lg:h-full lg:overflow-y-auto [scrollbar-gutter:stable]"
      >
        {/* Mobile Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-neutral-200 bg-surface/95 backdrop-blur-md px-4 py-2.5 lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="rounded-lg border border-neutral-200 bg-surface p-1.5 text-neutral-700 hover:bg-neutral-50 cursor-pointer"
              aria-label="Open admin menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <TopSAASLogo size={24} imgClassName="rounded-md" />
            <span className="text-sm font-bold text-neutral-950">{viewTitles[activeView]}</span>
          </div>
          <div className="flex items-center gap-2">
            {onRefreshSubmissions && (
              <button
                type="button"
                disabled={isRefreshing}
                onClick={handleManualRefresh}
                className="rounded-lg border border-neutral-200 bg-surface p-1.5 text-neutral-600 hover:bg-neutral-50 cursor-pointer disabled:opacity-50"
                aria-label="Refresh submissions"
              >
                <RotateCcw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSubmitModal}
              className="inline-flex items-center gap-1 rounded-lg bg-ink-950 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New</span>
            </button>
          </div>
        </header>

        <main className="w-full flex-1 px-4 py-5 sm:px-6 sm:py-5 space-y-4 pb-16">
          {/* Page Title & Top Right Actions (fixed top anchor across all views) */}
          <div className="flex items-center justify-between gap-4">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-950">
              {viewTitles[activeView]}
            </h1>

            <div className="hidden lg:flex items-center gap-2">
              {onRefreshSubmissions && (
                <button
                  type="button"
                  disabled={isRefreshing}
                  onClick={handleManualRefresh}
                  title="Fetch latest submissions from Supabase"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-3 text-xs font-medium text-neutral-700 hover:bg-neutral-50 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className={`h-3.5 w-3.5 text-neutral-500 ${isRefreshing ? 'animate-spin' : ''}`} />
                  <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenSubmitModal}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-ink-950 px-3.5 text-xs font-semibold text-white hover:bg-ink-800 transition-colors cursor-pointer shadow-2xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New submission</span>
              </button>
            </div>
          </div>

          {/* Future Launch Feedback Toast */}
          {futureLaunchToast && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-blue-gradient">
              <div className="flex items-center gap-2">
                <Rocket className="h-4 w-4 text-blue-gradient shrink-0" />
                <span className="font-medium">{futureLaunchToast}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {activeView !== 'future' && (
                  <button
                    type="button"
                    onClick={() => {
                      switchView('future');
                      setFutureLaunchToast(null);
                    }}
                    className="rounded-md bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-700 cursor-pointer"
                  >
                    View Future Launches
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFutureLaunchToast(null)}
                  className="text-blue-gradient hover:text-blue-gradient cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* DASHBOARD OVERVIEW VIEW */}
          {/* ============================================================ */}
          {activeView === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('submissions');
                    setStatusFilter('under_review');
                    setShowOnlyAutoRelaunch(false);
                  }}
                  className="rounded-xl border border-neutral-200 bg-surface p-4 text-left hover:border-neutral-300 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                    <span>Pending</span>
                    <Clock className="h-3.5 w-3.5 text-amber-500" />
                  </div>
                  <div className="mt-2 text-2xl font-bold tracking-tight text-neutral-950 font-mono-num">
                    {pendingCount}
                  </div>
                  <div className="mt-1 text-[11px] text-neutral-400">Awaiting review</div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('future')}
                  className="rounded-xl border border-neutral-200 bg-surface p-4 text-left hover:border-neutral-300 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                    <span>Scheduled</span>
                    <Rocket className="h-3.5 w-3.5 text-blue-gradient" />
                  </div>
                  <div className="mt-2 text-2xl font-bold tracking-tight text-neutral-950 font-mono-num">
                    {allFutureLaunches.length}
                  </div>
                  <div className="mt-1 text-[11px] text-neutral-400">Future queue</div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('products')}
                  className="rounded-xl border border-neutral-200 bg-surface p-4 text-left hover:border-neutral-300 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                    <span>Published</span>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  </div>
                  <div className="mt-2 text-2xl font-bold tracking-tight text-neutral-950 font-mono-num">
                    {directoryProducts.length}
                  </div>
                  <div className="mt-1 text-[11px] text-neutral-400">Live directory tools</div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('sponsors')}
                  className="rounded-xl border border-neutral-200 bg-surface p-4 text-left hover:border-neutral-300 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                    <span>Active Sponsors</span>
                    <Megaphone className="h-3.5 w-3.5 text-blue-gradient" />
                  </div>
                  <div className="mt-2 text-2xl font-bold tracking-tight text-neutral-950 font-mono-num">
                    {activeSponsorsCount}
                  </div>
                  <div className="mt-1 text-[11px] text-neutral-400">Sidebar placements</div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    switchView('paid');
                    playSound('click', soundEnabled);
                  }}
                  className="col-span-2 lg:col-span-1 rounded-xl border border-neutral-200 bg-surface p-4 text-left hover:border-neutral-300 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                    <span>Paid Startups</span>
                    <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" />
                  </div>
                  <div className="mt-2 text-2xl font-bold tracking-tight text-neutral-950 font-mono-num">
                    {paidStartupsCount}
                  </div>
                  <div className="mt-1 text-[11px] text-neutral-400">One-off, featured &amp; sponsored</div>
                </button>
              </div>

              {/* Recent Pending Queue Preview */}
              <div className="rounded-xl border border-neutral-200 bg-surface overflow-hidden">
                <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-neutral-950">Pending Review Queue</h2>
                    <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[11px] font-medium text-neutral-600">
                      {pendingCount}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('submissions');
                      setStatusFilter('under_review');
                      setShowOnlyAutoRelaunch(false);
                    }}
                    className="text-xs font-medium text-neutral-600 hover:text-neutral-950 cursor-pointer"
                  >
                    View all
                  </button>
                </div>

                {pendingCount === 0 ? (
                  <div className="p-8 text-center text-xs text-neutral-500">
                    All caught up — no pending submissions in the queue.
                  </div>
                ) : (
                  <div className="divide-y divide-neutral-100">
                    {submissions
                      .filter((s) => (s.status || 'under_review') === 'under_review')
                      .sort((a, b) => (b.submittedAt ?? 0) - (a.submittedAt ?? 0))
                      .slice(0, 6)
                      .map((sub) => {
                        const logoSrc = sub.logoUrl || getWebsiteFavicon(sub.url);
                        return (
                          <div
                            key={sub.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 hover:bg-neutral-50/70 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <ProductLogo
                                src={logoSrc}
                                alt={sub.name}
                                containerClassName="h-8 w-8 rounded-lg border border-neutral-200 bg-surface shrink-0 overflow-hidden flex items-center justify-center"
                                iconClassName="h-4 w-4 text-neutral-400"
                              />
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => setViewingDetailsSubmission(sub)}
                                  className="text-xs font-semibold text-neutral-950 hover:underline truncate block text-left cursor-pointer"
                                >
                                  {sub.name}
                                </button>
                                <div className="text-[11px] text-neutral-400 truncate">
                                  {formatCleanDomain(sub.url)} · {sub.category}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                              <button
                                type="button"
                                onClick={() => setViewingDetailsSubmission(sub)}
                                className="rounded-lg border border-neutral-200 bg-surface px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                              >
                                Details
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAccept(sub)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                              >
                                <Check className="h-3 w-3" />
                                <span>Approve</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* ANALYTICS VIEW */}
          {/* ============================================================ */}
          {activeView === 'analytics' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-neutral-500">
                  Engagement across {analytics.listingCount} live listings
                  {adminCommentsLoading ? ' · loading comments…' : ''}
                </p>
                <p className="text-[11px] text-neutral-400">
                  Tracks upvotes, comments, outbound clicks, and sponsor ad clicks.
                </p>
              </div>

              {/* KPI cards */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                {[
                  {
                    label: 'Total Upvotes',
                    value: analytics.totalUpvotes.toLocaleString(),
                    hint: `Avg ${analytics.avgUpvotes} per listing`,
                    icon: ThumbsUp,
                    tone: 'text-emerald-600',
                  },
                  {
                    label: 'Comments',
                    value: analytics.totalComments.toLocaleString(),
                    hint: `${analytics.commentsLast14} in the last 14 days`,
                    icon: MessageSquare,
                    tone: 'text-blue-gradient',
                  },
                  {
                    label: 'Outbound Clicks',
                    value: analytics.totalClicks.toLocaleString(),
                    hint: `${analytics.clicksPerUpvote} per upvote`,
                    icon: MousePointerClick,
                    tone: 'text-violet-600',
                  },
                  {
                    label: 'Ad Clicks',
                    value: analytics.sponsorClicks.toLocaleString(),
                    hint: `${activeSponsorsCount} active sponsor${activeSponsorsCount === 1 ? '' : 's'}`,
                    icon: Megaphone,
                    tone: 'text-amber-600',
                  },
                  {
                    label: 'Live Listings',
                    value: analytics.listingCount.toLocaleString(),
                    hint: `${analytics.avgComments} comments each`,
                    icon: LayoutList,
                    tone: 'text-neutral-500',
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.label}
                      className={`rounded-xl border border-neutral-200 bg-surface p-4 ${
                        card.label === 'Live Listings' ? 'col-span-2 lg:col-span-1' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                        <span>{card.label}</span>
                        <Icon className={`h-3.5 w-3.5 ${card.tone}`} />
                      </div>
                      <div className="mt-2 text-2xl font-bold tracking-tight text-neutral-950 font-mono-num">
                        {card.value}
                      </div>
                      <div className="mt-1 text-[11px] text-neutral-400">{card.hint}</div>
                    </div>
                  );
                })}
              </div>

              <div className="grid gap-3 lg:grid-cols-3">
                {/* Engagement activity across upvotes, comments and clicks */}
                <div className="rounded-xl border border-neutral-200 bg-surface p-4 lg:col-span-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-neutral-950">Engagement activity</h2>
                      <p className="mt-0.5 text-[11px] text-neutral-400">
                        Upvotes, comments and clicks per {analyticsRange === 'day' ? 'day' : 'week'}
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5 rounded-full border border-neutral-200 bg-neutral-50 p-0.5">
                      {(['day', 'week'] as const).map((range) => (
                        <button
                          key={range}
                          type="button"
                          onClick={() => setAnalyticsRange(range)}
                          className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                            analyticsRange === range
                              ? 'bg-ink-900 text-white'
                              : 'text-neutral-500 hover:text-neutral-900'
                          }`}
                        >
                          {range === 'day' ? 'Day' : 'Week'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {([
                      { key: 'upvotes', label: 'Upvotes', dot: 'bg-emerald-500', figure: analytics.trendUpvotes },
                      { key: 'comments', label: 'Comments', dot: 'bg-sky-500', figure: analytics.trendComments },
                      { key: 'clicks', label: 'Clicks', dot: 'bg-violet-500', figure: analytics.trendClicks },
                    ] as const).map((series) => {
                      const on = chartSeries[series.key];
                      return (
                        <button
                          key={series.key}
                          type="button"
                          onClick={() =>
                            setChartSeries((prev) => ({ ...prev, [series.key]: !prev[series.key] }))
                          }
                          title="Show or hide this series"
                          className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            on
                              ? 'border-neutral-300 bg-surface text-neutral-800'
                              : 'border-neutral-200 bg-neutral-50 text-neutral-400'
                          }`}
                        >
                          <span className={`h-2 w-2 rounded-full ${on ? series.dot : 'bg-neutral-300'}`} />
                          {series.label}
                          <span className="text-neutral-400 font-mono-num">
                            {series.figure.toLocaleString()}
                          </span>
                        </button>
                      );
                    })}
                    {analyticsRange === 'week' && (
                      <span className="text-[10px] text-neutral-400">Current week is partial</span>
                    )}
                  </div>

                  <div className="mt-3">
                    <StackedBars
                      series={ANALYTICS_CHART_SERIES}
                      points={analyticsChartPoints}
                      gap={6}
                      height={120}
                      unit="events"
                    />
                  </div>
                </div>

                {/* Engagement funnel */}
                <div className="rounded-xl border border-neutral-200 bg-surface p-4">
                  <h2 className="text-sm font-semibold text-neutral-950">Engagement funnel</h2>
                  <div className="mt-3 space-y-3">
                    {(() => {
                      const steps = [
                        { label: 'Live listings', value: analytics.listingCount, note: '100%' },
                        {
                          label: 'Upvotes',
                          value: analytics.totalUpvotes,
                          note: `${analytics.avgUpvotes} per listing`,
                        },
                        {
                          label: 'Comments',
                          value: analytics.listingComments,
                          note: `${analytics.commentsPerHundredUpvotes} per 100 upvotes`,
                        },
                        {
                          label: 'Outbound clicks',
                          value: analytics.totalClicks,
                          note: `${analytics.clicksPerUpvote} per upvote`,
                        },
                      ];
                      const max = Math.max(1, ...steps.map((step) => step.value));
                      return steps.map((step) => (
                        <div key={step.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-neutral-700">{step.label}</span>
                            <span className="font-semibold text-neutral-950 font-mono-num">
                              {step.value.toLocaleString()}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                            <div
                              className="h-full rounded-full bg-ink-900"
                              style={{ width: `${Math.max(2, (step.value / max) * 100)}%` }}
                            />
                          </div>
                          <div className="text-[10px] text-neutral-400">{step.note}</div>
                        </div>
                      ));
                    })()}
                  </div>
                </div>
              </div>

              <div className="grid gap-3 lg:grid-cols-3">
                {/* Top listings */}
                <div className="overflow-hidden rounded-xl border border-neutral-200 bg-surface lg:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 px-4 py-3">
                    <div>
                      <h2 className="text-sm font-semibold text-neutral-950">Top listings by upvotes</h2>
                      <p className="mt-0.5 text-[11px] text-neutral-400">
                        {analytics.listingPeriodLabel}
                        {listingCategory === 'All' ? ' · all categories' : ` · ${listingCategory}`}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="rounded-lg border border-neutral-200 bg-surface px-2 py-1">
                        <select
                          value={listingCategory}
                          onChange={(e) => setListingCategory(e.target.value)}
                          className="bg-transparent text-xs font-medium text-neutral-800 focus:outline-none cursor-pointer"
                          aria-label="Filter listings by category"
                        >
                          <option value="All">All categories</option>
                          {analytics.listingCategories.map((category) => (
                            <option key={category} value={category}>
                              {category}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-0.5 rounded-full border border-neutral-200 bg-neutral-50 p-0.5">
                        {([
                          { key: 'all', label: 'All' },
                          { key: 'day', label: 'Day' },
                          { key: 'week', label: 'Week' },
                          { key: 'month', label: 'Month' },
                        ] as const).map((period) => (
                          <button
                            key={period.key}
                            type="button"
                            onClick={() => setListingPeriod(period.key)}
                            className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              listingPeriod === period.key
                                ? 'bg-ink-900 text-white'
                                : 'text-neutral-500 hover:text-neutral-900'
                            }`}
                          >
                            {period.label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => switchView('products')}
                        className="text-xs font-medium text-neutral-600 hover:text-neutral-950 cursor-pointer"
                      >
                        View all
                      </button>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-neutral-50/70 text-[10px] uppercase tracking-[0.08em] text-neutral-500">
                        <tr>
                          <th className="px-4 py-2 font-semibold">Listing</th>
                          <th className="px-3 py-2 text-right font-semibold">Upvotes</th>
                          <th className="px-3 py-2 text-right font-semibold">Comments</th>
                          <th className="px-4 py-2 text-right font-semibold">Clicks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {analytics.topListings.map((item) => (
                          <tr key={item.id} className="hover:bg-neutral-50/70 transition-colors">
                            <td className="px-4 py-2.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveView('products');
                                  setProductSearchQuery(item.name);
                                }}
                                className="flex items-center gap-2 text-left cursor-pointer min-w-0"
                              >
                                <ProductLogo
                                  src={item.logoUrl || ''}
                                  alt={item.name}
                                  containerClassName="h-6 w-6 rounded border border-neutral-200 bg-surface shrink-0 overflow-hidden flex items-center justify-center"
                                  iconClassName="h-3 w-3 text-neutral-400"
                                />
                                <span className="min-w-0">
                                  <span className="block truncate font-semibold text-neutral-950 hover:underline">
                                    {item.name}
                                  </span>
                                  <span className="block truncate text-[10px] text-neutral-400">{item.category}</span>
                                </span>
                              </button>
                            </td>
                            <td className="px-3 py-2.5 text-right font-semibold text-neutral-950 font-mono-num">
                              {item.upvotes.toLocaleString()}
                            </td>
                            <td className="px-3 py-2.5 text-right text-neutral-700 font-mono-num">
                              {item.comments.toLocaleString()}
                            </td>
                            <td className="px-4 py-2.5 text-right text-neutral-700 font-mono-num">
                              {item.clicks.toLocaleString()}
                            </td>
                          </tr>
                        ))}
                        {analytics.topListings.length === 0 && (
                          <tr>
                            <td colSpan={4} className="px-4 py-8 text-center text-neutral-500">
                              No listings match this filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Recent comments */}
                <div className="rounded-xl border border-neutral-200 bg-surface">
                  <div className="border-b border-neutral-200 px-4 py-3">
                    <h2 className="text-sm font-semibold text-neutral-950">Latest comments</h2>
                  </div>
                  <div className="divide-y divide-neutral-100">
                    {analytics.recentComments.map((comment) => (
                      <div key={comment.id} className="px-4 py-3">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="truncate font-semibold text-neutral-900">{comment.userName}</span>
                          <span className="shrink-0 text-neutral-400">{formatTimestamp(comment.createdAt)}</span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] text-neutral-600">{comment.content}</p>
                        <div className="mt-0.5 truncate text-[10px] text-neutral-400">on {comment.productName}</div>
                      </div>
                    ))}
                    {analytics.recentComments.length === 0 && (
                      <div className="px-4 py-8 text-center text-xs text-neutral-500">No comments yet.</div>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid gap-3 lg:grid-cols-3">
                {/* Category leaderboard */}
                <div className="overflow-hidden rounded-xl border border-neutral-200 bg-surface lg:col-span-2">
                  <div className="border-b border-neutral-200 px-4 py-3">
                    <h2 className="text-sm font-semibold text-neutral-950">Categories by upvotes</h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-neutral-50/70 text-[10px] uppercase tracking-[0.08em] text-neutral-500">
                        <tr>
                          <th className="px-4 py-2 font-semibold">Category</th>
                          <th className="px-3 py-2 text-right font-semibold">Listings</th>
                          <th className="px-3 py-2 text-right font-semibold">Upvotes</th>
                          <th className="px-3 py-2 text-right font-semibold">Comments</th>
                          <th className="px-4 py-2 text-right font-semibold">Clicks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {analytics.categories.map((row) => (
                          <tr key={row.name} className="hover:bg-neutral-50/70 transition-colors">
                            <td className="px-4 py-2.5 font-medium text-neutral-900">{row.name}</td>
                            <td className="px-3 py-2.5 text-right text-neutral-700 font-mono-num">{row.listings}</td>
                            <td className="px-3 py-2.5 text-right font-semibold text-neutral-950 font-mono-num">
                              {row.upvotes.toLocaleString()}
                            </td>
                            <td className="px-3 py-2.5 text-right text-neutral-700 font-mono-num">
                              {row.comments.toLocaleString()}
                            </td>
                            <td className="px-4 py-2.5 text-right text-neutral-700 font-mono-num">
                              {row.clicks.toLocaleString()}
                            </td>
                          </tr>
                        ))}
                        {analytics.categories.length === 0 && (
                          <tr>
                            <td colSpan={5} className="px-4 py-8 text-center text-neutral-500">
                              No categories yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Submissions + sponsors health */}
                <div className="rounded-xl border border-neutral-200 bg-surface p-4">
                  <h2 className="text-sm font-semibold text-neutral-950">Submission health</h2>
                  <div className="mt-3 space-y-2 text-xs">
                    {[
                      { label: 'Total submissions', value: analytics.totalSubmissions, tone: 'text-neutral-950' },
                      { label: 'Pending review', value: pendingCount, tone: 'text-amber-600' },
                      { label: 'Approved', value: approvedCount, tone: 'text-emerald-600' },
                      { label: 'Rejected', value: rejectedCount, tone: 'text-red-600' },
                      { label: 'Received in last 7 days', value: analytics.submissionsLast7, tone: 'text-blue-gradient' },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between">
                        <span className="text-neutral-600">{row.label}</span>
                        <span className={`font-semibold font-mono-num ${row.tone}`}>{row.value}</span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between border-t border-neutral-100 pt-2">
                      <span className="text-neutral-600">Approval rate</span>
                      <span className="font-semibold text-neutral-950 font-mono-num">{analytics.approvalRate}%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-neutral-600">Active sponsors</span>
                      <span className="font-semibold text-neutral-950 font-mono-num">{activeSponsorsCount}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-neutral-600">Ad / sponsor clicks</span>
                      <span className="font-semibold text-neutral-950 font-mono-num">
                        {analytics.sponsorClicks.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Ad Clicks Breakdown by Sponsor */}
              <div className="rounded-xl border border-neutral-200 bg-surface overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 px-4 py-3">
                  <div>
                    <h3 className="text-sm font-bold text-neutral-950">Ad clicks by sponsor</h3>
                    <p className="text-xs text-neutral-500">
                      Live clicks on sponsor rail &amp; sidebar placements
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200/80 px-2.5 py-0.5 text-xs font-bold text-amber-800 font-mono-num">
                    <Megaphone className="h-3 w-3" />
                    {analytics.sponsorClicks.toLocaleString()} total
                  </span>
                </div>
                {sponsors.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-neutral-400">
                    No sponsors recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-neutral-100">
                    {[...sponsors]
                      .sort((a, b) => (b.clicks || 0) - (a.clicks || 0))
                      .map((sponsor) => (
                        <div
                          key={sponsor.id}
                          className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <ProductLogo
                              src={sponsor.logoUrl || (sponsor.url ? getWebsiteFavicon(sponsor.url) : '')}
                              alt={sponsor.name}
                              containerClassName="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-neutral-200 bg-surface"
                              iconClassName="h-3.5 w-3.5 text-neutral-400"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate font-semibold text-neutral-900">
                                  {sponsor.name}
                                </span>
                                <span
                                  className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                    sponsor.status === 'active'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : sponsor.status === 'paused'
                                        ? 'bg-amber-50 text-amber-700'
                                        : 'bg-neutral-100 text-neutral-500'
                                  }`}
                                >
                                  {sponsor.status}
                                </span>
                              </div>
                              <p className="truncate text-[11px] text-neutral-400">
                                {formatCleanDomain(sponsor.url)} · {sponsor.tier}
                              </p>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="font-mono-num text-sm font-bold text-neutral-950">
                              {(sponsor.clicks || 0).toLocaleString()}
                            </div>
                            <div className="text-[10px] text-neutral-400">clicks</div>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* SUBMISSIONS QUEUE & REVIEW VIEW */}
          {/* ============================================================ */}
          {activeView === 'submissions' && (
            <div className="space-y-4">
              {/* Underlined Status Tabs */}
              <div className="flex items-center gap-5 overflow-x-auto border-b border-neutral-200 scrollbar-none">
                {(
                  [
                    {
                      key: 'all',
                      label: 'All',
                      count: submissions.length,
                      active: statusFilter === 'all' && !showOnlyAutoRelaunch,
                      tone: 'neutral',
                      onClick: () => {
                        setShowOnlyAutoRelaunch(false);
                        setStatusFilter('all');
                      },
                    },
                    {
                      key: 'under_review',
                      label: 'Pending',
                      count: pendingCount,
                      active: statusFilter === 'under_review' && !showOnlyAutoRelaunch,
                      tone: pendingCount > 0 ? 'amber' : 'neutral',
                      onClick: () => {
                        setShowOnlyAutoRelaunch(false);
                        setStatusFilter('under_review');
                      },
                    },
                    {
                      key: 'approved',
                      label: 'Approved',
                      count: approvedCount,
                      active: statusFilter === 'approved' && !showOnlyAutoRelaunch,
                      tone: 'neutral',
                      onClick: () => {
                        setShowOnlyAutoRelaunch(false);
                        setStatusFilter('approved');
                      },
                    },
                    {
                      key: 'rejected',
                      label: 'Rejected',
                      count: rejectedCount,
                      active: statusFilter === 'rejected' && !showOnlyAutoRelaunch,
                      tone: 'neutral',
                      onClick: () => {
                        setShowOnlyAutoRelaunch(false);
                        setStatusFilter('rejected');
                      },
                    },
                    {
                      key: 'relaunch',
                      label: 'Paid / Auto-Relaunch',
                      count: autoRelaunchCount,
                      active: showOnlyAutoRelaunch,
                      tone: 'neutral',
                      onClick: () => {
                        setShowOnlyAutoRelaunch(true);
                        setStatusFilter('all');
                      },
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      tab.onClick();
                      playSound('click', soundEnabled);
                    }}
                    className={`relative flex items-center gap-2 pb-2.5 text-xs transition-colors whitespace-nowrap cursor-pointer border-b-2 -mb-px ${
                      tab.active
                        ? 'border-neutral-950 font-semibold text-neutral-950'
                        : 'border-transparent font-medium text-neutral-500 hover:text-neutral-900'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold font-mono-num ${
                        tab.tone === 'amber'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-neutral-100 text-neutral-600'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>

              {/* Week Breakdown Strip (products per future launch week) */}
            {futureWeekBuckets.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => {
                    setFutureWeekFilter('all');
                    playSound('click', soundEnabled);
                  }}
                  className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                    futureWeekFilter === 'all'
                      ? 'border-neutral-900 bg-ink-900 font-semibold text-white'
                      : 'border-neutral-200 bg-surface font-medium text-neutral-600 hover:border-neutral-300 hover:text-neutral-900'
                  }`}
                >
                  <span>All weeks</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold font-mono-num ${
                      futureWeekFilter === 'all' ? 'bg-white/20 text-white' : 'bg-neutral-100 text-neutral-700'
                    }`}
                  >
                    {futureWeekBuckets.reduce((sum, w) => sum + w.total, 0)}
                  </span>
                </button>
                {futureWeekBuckets.map((wb) => {
                  const active = futureWeekFilter === wb.weekNumber;
                  return (
                    <button
                      key={`fw-${wb.weekNumber}`}
                      type="button"
                      onClick={() => {
                        setFutureWeekFilter(active ? 'all' : wb.weekNumber);
                        playSound('click', soundEnabled);
                      }}
                      className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                        active
                          ? 'border-neutral-900 bg-ink-900 font-semibold text-white'
                          : 'border-neutral-200 bg-surface font-medium text-neutral-700 hover:border-neutral-300 hover:text-neutral-950'
                      }`}
                    >
                      <span>{wb.label}</span>
                      <span className={active ? 'text-white/70 text-[11px]' : 'text-neutral-400 text-[11px]'}>
                        {wb.dateRange}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold font-mono-num ${
                          active ? 'bg-white/20 text-white' : 'bg-sky-50 text-blue-gradient'
                        }`}
                      >
                        {wb.total}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Filter & Toolbar Row */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                  <div className="relative w-full sm:w-64">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Name or URL..."
                      className="h-8 w-full rounded-lg border border-neutral-200 bg-surface pl-8 pr-7 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>

                  <CategoryFilterPopover
                    value={selectedCategory}
                    options={ADMIN_CATEGORIES}
                    onChange={setSelectedCategory}
                  />

                  {(selectedCategory !== 'All' || searchQuery.trim()) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('All');
                        setSearchQuery('');
                      }}
                      className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-neutral-500 hover:text-neutral-900 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-2.5 text-xs text-neutral-700">
                    <ArrowUpDown className="h-3.5 w-3.5 text-neutral-400" />
                    <select
                      value={submissionSort}
                      onChange={(e) => setSubmissionSort(e.target.value as 'newest' | 'oldest' | 'name')}
                      className="bg-transparent text-xs font-medium text-neutral-800 focus:outline-none cursor-pointer"
                      aria-label="Sort submissions"
                    >
                      <option value="newest">Created (Newest)</option>
                      <option value="oldest">Created (Oldest)</option>
                      <option value="name">Name (A-Z)</option>
                    </select>
                  </div>

                  <div className="hidden md:block">
                    <ColumnsToggleMenu
                      columns={[
                        { key: 'status', label: 'Status' },
                        { key: 'tier', label: 'Tier' },
                        { key: 'category', label: 'Categories' },
                        { key: 'owner', label: 'Owner' },
                        { key: 'launch', label: 'Launch' },
                        { key: 'created', label: 'Created' },
                      ]}
                      visible={visibleSubCols}
                      onToggle={(key) =>
                        setVisibleSubCols((prev) => ({ ...prev, [key]: prev[key] === false }))
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Submissions Table */}
              {filteredSubmissions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-neutral-200 bg-surface p-10 text-center space-y-3">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-neutral-950">No submissions found</h3>
                    <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                      {submissions.length > 0
                        ? 'No submissions match your current status, category, or search filters.'
                        : 'All pending launches have been reviewed. New submissions will appear here.'}
                    </p>
                    {submissions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setStatusFilter('all');
                          setShowOnlyAutoRelaunch(false);
                          setSelectedCategory('All');
                          setSearchQuery('');
                        }}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-ink-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-ink-800 cursor-pointer"
                      >
                        Reset Filters ({submissions.length} total)
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {/* Mobile Card List (< md) */}
                  <div className="md:hidden divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-surface">
                    {filteredSubmissions.map((sub) => {
                      const logoSrc = sub.logoUrl || getWebsiteFavicon(sub.url);
                      const isUnderReview = (sub.status || 'under_review') === 'under_review';
                      const isApproved = sub.status === 'approved';
                      const isRejected = sub.status === 'rejected';
                      const liveProduct = products.find((p) => p.id === publishedProductId(sub.id));
                      const launched = isLaunched(sub);

                      return (
                        <div key={`m-${sub.id}`} className="p-3.5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setViewingDetailsSubmission(sub);
                                  playSound('click', soundEnabled);
                                }}
                                className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-neutral-200 bg-surface"
                              >
                                <ProductLogo
                                  src={logoSrc}
                                  alt={sub.name}
                                  containerClassName="h-full w-full flex items-center justify-center"
                                  iconClassName="h-4 w-4 text-neutral-400"
                                />
                              </button>
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setViewingDetailsSubmission(sub);
                                    playSound('click', soundEnabled);
                                  }}
                                  className="block truncate text-xs font-semibold text-neutral-950 text-left"
                                >
                                  {sub.name}
                                </button>
                                <div className="truncate text-[11px] text-neutral-400">
                                  {formatCleanDomain(sub.url)}
                                </div>
                              </div>
                            </div>
                            <div className="shrink-0">
                              {isUnderReview && <StatusPill label="Pending" tone="amber" />}
                              {isApproved &&
                                (launched ? (
                                  <StatusPill
                                    label={liveProduct?.rank ? `Live #${liveProduct.rank}` : 'Live'}
                                    tone="emerald"
                                  />
                                ) : (
                                  <StatusPill label="Scheduled" tone="sky" />
                                ))}
                              {isRejected && <StatusPill label="Rejected" tone="red" />}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-500">
                            <span>{sub.category}</span>
                            <span>·</span>
                            <span>{formatTimestamp(sub.submittedAt)}</span>
                            {(sub.autoRelaunch || sub.autoRelaunchPaid) && (
                              <span className="rounded bg-blue-50 border border-blue-200 px-1.5 py-0.5 text-[10px] font-semibold text-blue-gradient">
                                Auto-Relaunch
                              </span>
                            )}
                            {sub.verified && (
                              <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                Verified ($9)
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <button
                              type="button"
                              onClick={() => setViewingDetailsSubmission(sub)}
                              className="rounded-lg border border-neutral-200 bg-surface px-2.5 py-1 text-[11px] font-medium text-neutral-700"
                            >
                              Details
                            </button>
                            {isUnderReview && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleAccept(sub)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                                >
                                  <Check className="h-3 w-3" />
                                  <span>Approve</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(sub)}
                                  className="rounded-lg border border-neutral-200 bg-surface px-2.5 py-1 text-[11px] font-medium text-neutral-700"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReject(sub.id)}
                                  className="rounded-lg border border-red-200 bg-surface px-2.5 py-1 text-[11px] font-medium text-red-600"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {isApproved && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(sub)}
                                  className="rounded-lg border border-neutral-200 bg-surface px-2.5 py-1 text-[11px] font-medium text-neutral-700"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRevokeTarget(sub)}
                                  className="rounded-lg border border-red-200 bg-surface px-2.5 py-1 text-[11px] font-medium text-red-600"
                                >
                                  Revoke
                                </button>
                              </>
                            )}
                            {isRejected && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleAccept(sub)}
                                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700"
                                >
                                  Restore
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSubmission(sub)}
                                  className="rounded-lg border border-red-200 bg-surface px-2.5 py-1 text-[11px] font-medium text-red-600"
                                >
                                  Delete
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Table (>= md) */}
                  <div className="hidden md:block overflow-x-auto rounded-xl border border-neutral-200 bg-surface">
                    <table className="w-full min-w-[780px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-neutral-200 bg-neutral-50/60 text-[11px] font-medium text-neutral-500">
                        <th className="py-2.5 pl-4 pr-3 font-medium">Tool</th>
                        {visibleSubCols.status !== false && <th className="px-3 py-2.5 font-medium">Status</th>}
                        {visibleSubCols.tier !== false && <th className="px-3 py-2.5 font-medium">Tier</th>}
                        {visibleSubCols.category !== false && <th className="px-3 py-2.5 font-medium">Categories</th>}
                        {visibleSubCols.owner !== false && <th className="px-3 py-2.5 font-medium">Owner</th>}
                        {visibleSubCols.launch !== false && <th className="px-3 py-2.5 font-medium">Launch</th>}
                        {visibleSubCols.created !== false && <th className="px-3 py-2.5 font-medium">Created</th>}
                        <th className="py-2.5 pl-3 pr-4 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 text-xs">
                      {filteredSubmissions.map((sub) => {
                        const logoSrc = sub.logoUrl || getWebsiteFavicon(sub.url);
                        const isUnderReview = (sub.status || 'under_review') === 'under_review';
                        const isApproved = sub.status === 'approved';
                        const isRejected = sub.status === 'rejected';
                        const liveProduct = products.find((p) => p.id === publishedProductId(sub.id));
                        const launched = isLaunched(sub);
                        const weekInfo =
                          sub.scheduledLaunchWeek != null
                            ? getWeekByNumber(Number(sub.scheduledLaunchWeek))
                            : sub.scheduledLaunchDate != null
                              ? getWeekInfo(Number(sub.scheduledLaunchDate))
                              : null;

                        return (
                          <tr key={sub.id} className="group hover:bg-neutral-50/70 transition-colors">
                            {/* Tool */}
                            <td className="py-3 pl-4 pr-3 max-w-[320px] xl:max-w-[420px]">
                              <div className="flex items-center gap-3 min-w-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setViewingDetailsSubmission(sub);
                                    playSound('click', soundEnabled);
                                  }}
                                  className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-neutral-200 bg-surface shadow-2xs hover:border-neutral-300 cursor-pointer"
                                  title="Inspect submission details"
                                >
                                  <ProductLogo
                                    src={logoSrc}
                                    alt={sub.name}
                                    containerClassName="h-full w-full flex items-center justify-center"
                                    iconClassName="h-4 w-4 text-neutral-400"
                                  />
                                </button>
                                <div className="min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setViewingDetailsSubmission(sub);
                                      playSound('click', soundEnabled);
                                    }}
                                    className="block truncate font-semibold text-neutral-950 hover:text-blue-gradient text-left cursor-pointer"
                                  >
                                    {sub.name}
                                  </button>
                                  <a
                                    href={sub.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block truncate text-[11px] text-neutral-400 hover:text-neutral-600 hover:underline"
                                  >
                                    {formatCleanDomain(sub.url)}
                                  </a>
                                </div>
                              </div>
                            </td>

                            {/* Status */}
                            {visibleSubCols.status !== false && (
                              <td className="px-3 py-3 whitespace-nowrap">
                                {isUnderReview && <StatusPill label="Pending" tone="amber" />}
                                {isApproved &&
                                  (launched ? (
                                    <StatusPill
                                      label={liveProduct?.rank ? `Published #${liveProduct.rank}` : 'Published'}
                                      tone="emerald"
                                    />
                                  ) : (
                                    <StatusPill label="Scheduled" tone="sky" />
                                  ))}
                                {isRejected && <StatusPill label="Rejected" tone="red" />}
                              </td>
                            )}

                            {/* Tier */}
                            {visibleSubCols.tier !== false && (
                              <td className="px-3 py-3 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  {sub.verified ? (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                      <BadgeCheck className="h-3 w-3" />
                                      <span>Verified ($9)</span>
                                    </span>
                                  ) : sub.autoRelaunch || sub.autoRelaunchPaid ? (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 border border-blue-200/80 px-2 py-0.5 text-[11px] font-semibold text-blue-gradient">
                                      <Rocket className="h-3 w-3" />
                                      <span>Auto-Relaunch</span>
                                    </span>
                                  ) : (
                                    <span className="text-xs text-neutral-500">Free</span>
                                  )}
                                  {sub.offerDiscount && (
                                    <span
                                      className="inline-flex items-center gap-1 rounded-md bg-mint-50 border border-mint-200 px-1.5 py-0.5 text-[10px] font-semibold text-blue-gradient"
                                      title={sub.offerCode ? `Code: ${sub.offerCode}` : undefined}
                                    >
                                      {sub.offerDiscount}
                                    </span>
                                  )}
                                </div>
                              </td>
                            )}

                            {/* Categories */}
                            {visibleSubCols.category !== false && (
                              <td className="px-3 py-3 text-xs text-neutral-600 max-w-[160px] truncate">
                                {sub.category}
                              </td>
                            )}

                            {/* Owner */}
                            {visibleSubCols.owner !== false && (
                              <td className="px-3 py-3">
                                <OwnerBadge name={sub.backerName || sub.creatorName} email={sub.backerEmail} />
                              </td>
                            )}

                            {/* Launch */}
                            {visibleSubCols.launch !== false && (
                              <td className="px-3 py-3 whitespace-nowrap text-xs text-neutral-500">
                                {weekInfo ? (
                                  <span title={formatWeekDateRange(weekInfo, '–')}>
                                    {weekInfo.label} · {formatShortDate(weekInfo.start)}
                                  </span>
                                ) : (
                                  <span className="font-medium text-amber-600">No week set</span>
                                )}
                              </td>
                            )}

                            {/* Created */}
                            {visibleSubCols.created !== false && (
                              <td className="px-3 py-3 whitespace-nowrap text-xs text-neutral-500">
                                {formatTimestamp(sub.submittedAt)}
                              </td>
                            )}

                            {/* Actions */}
                            <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setViewingDetailsSubmission(sub);
                                    playSound('click', soundEnabled);
                                  }}
                                  className="rounded-lg border border-neutral-200 bg-surface px-2.5 py-1 text-[11px] font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                                  title="Inspect full details"
                                >
                                  Details
                                </button>

                                {isUnderReview && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleAccept(sub)}
                                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                                      title="Approve and publish"
                                    >
                                      <Check className="h-3 w-3" />
                                      <span>Approve</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEdit(sub)}
                                      className="rounded-lg border border-neutral-200 bg-surface p-1.5 text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900 cursor-pointer"
                                      title="Edit submission"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleReject(sub.id)}
                                      className="rounded-lg border border-neutral-200 bg-surface p-1.5 text-neutral-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                      title="Reject submission"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </>
                                )}

                                {isApproved && (
                                  <>
                                    <a
                                      href={`/products/${getProductSlug(liveProduct) || getProductSlug(sub) || liveProduct?.id || sub.id}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="rounded-lg border border-neutral-200 bg-surface p-1.5 text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900 cursor-pointer"
                                      title="View live product page"
                                    >
                                      <ExternalLink className="h-3.5 w-3.5" />
                                    </a>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEdit(sub)}
                                      className="rounded-lg border border-neutral-200 bg-surface p-1.5 text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900 cursor-pointer"
                                      title="Edit submission"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setRevokeTarget(sub)}
                                      className="rounded-lg border border-red-200 bg-surface px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                                    >
                                      Revoke
                                    </button>
                                  </>
                                )}

                                {isRejected && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleAccept(sub)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                                    >
                                      <RotateCcw className="h-3 w-3" />
                                      <span>Restore</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteSubmission(sub)}
                                      className="rounded-lg border border-neutral-200 bg-surface p-1.5 text-neutral-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                      title="Delete permanently"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                </>
              )}
            </div>
          )}

        {/* ============================================================ */}
        {/* FUTURE LAUNCHES VIEW */}
        {/* ============================================================ */}
        {activeView === 'future' && (
          <div className="space-y-4">
            {/* Underlined Status Tabs */}
            <div className="flex items-center gap-5 overflow-x-auto border-b border-neutral-200 scrollbar-none">
              {(
                [
                  { key: 'all' as const, label: 'All', count: allFutureLaunches.length },
                  {
                    key: 'scheduled' as const,
                    label: 'Scheduled',
                    count: allFutureLaunches.filter((x) => x.isApproved).length,
                  },
                  {
                    key: 'under_review' as const,
                    label: 'Under Review',
                    count: allFutureLaunches.filter((x) => !x.isApproved).length,
                  },
                ] as const
              ).map((tab) => {
                const active = futureStatusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setFutureStatusFilter(tab.key);
                      playSound('click', soundEnabled);
                    }}
                    className={`relative flex items-center gap-2 pb-2.5 text-xs transition-colors whitespace-nowrap cursor-pointer border-b-2 -mb-px ${
                      active
                        ? 'border-neutral-950 font-semibold text-neutral-950'
                        : 'border-transparent font-medium text-neutral-500 hover:text-neutral-900'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold font-mono-num text-neutral-600">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Week Breakdown Strip (products per future launch week) */}
            {futureWeekBuckets.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => {
                    setFutureWeekFilter('all');
                    playSound('click', soundEnabled);
                  }}
                  className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                    futureWeekFilter === 'all'
                      ? 'border-neutral-900 bg-ink-900 font-semibold text-white'
                      : 'border-neutral-200 bg-surface font-medium text-neutral-600 hover:border-neutral-300 hover:text-neutral-900'
                  }`}
                >
                  <span>All weeks</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold font-mono-num ${
                      futureWeekFilter === 'all' ? 'bg-white/20 text-white' : 'bg-neutral-100 text-neutral-700'
                    }`}
                  >
                    {futureWeekBuckets.reduce((sum, w) => sum + w.total, 0)}
                  </span>
                </button>
                {futureWeekBuckets.map((wb) => {
                  const active = futureWeekFilter === wb.weekNumber;
                  return (
                    <button
                      key={`fw-${wb.weekNumber}`}
                      type="button"
                      onClick={() => {
                        setFutureWeekFilter(active ? 'all' : wb.weekNumber);
                        playSound('click', soundEnabled);
                      }}
                      className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                        active
                          ? 'border-neutral-900 bg-ink-900 font-semibold text-white'
                          : 'border-neutral-200 bg-surface font-medium text-neutral-700 hover:border-neutral-300 hover:text-neutral-950'
                      }`}
                    >
                      <span>{wb.label}</span>
                      <span className={active ? 'text-white/70 text-[11px]' : 'text-neutral-400 text-[11px]'}>
                        {wb.dateRange}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold font-mono-num ${
                          active ? 'bg-white/20 text-white' : 'bg-sky-50 text-blue-gradient'
                        }`}
                      >
                        {wb.total}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Filter & Toolbar Row */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-400" />
                  <input
                    type="text"
                    value={futureSearchQuery}
                    onChange={(e) => setFutureSearchQuery(e.target.value)}
                    placeholder="Name or URL..."
                    className="h-8 w-full rounded-lg border border-neutral-200 bg-surface pl-8 pr-7 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
                  />
                  {futureSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setFutureSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <CategoryFilterPopover
                  value={futureCategoryFilter}
                  options={ADMIN_CATEGORIES}
                  onChange={setFutureCategoryFilter}
                />

                {(futureCategoryFilter !== 'All' || futureSearchQuery.trim() || futureWeekFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setFutureCategoryFilter('All');
                      setFutureSearchQuery('');
                      setFutureWeekFilter('all');
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-neutral-500 hover:text-neutral-900 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-2.5 text-xs text-neutral-700">
                  <ArrowUpDown className="h-3.5 w-3.5 text-neutral-400" />
                  <select
                    value={futureSortOrder}
                    onChange={(e) => setFutureSortOrder(e.target.value as 'date_asc' | 'date_desc' | 'name')}
                    className="bg-transparent text-xs font-medium text-neutral-800 focus:outline-none cursor-pointer"
                  >
                    <option value="date_asc">Launch (Soonest)</option>
                    <option value="date_desc">Launch (Furthest)</option>
                    <option value="name">Name (A-Z)</option>
                  </select>
                </div>

                <div className="hidden md:block">
                  <ColumnsToggleMenu
                    columns={[
                      { key: 'status', label: 'Status' },
                      { key: 'launchWeek', label: 'Launch Week' },
                      { key: 'countdown', label: 'Countdown' },
                      { key: 'category', label: 'Categories' },
                      { key: 'owner', label: 'Owner' },
                    ]}
                    visible={visibleFutureCols}
                    onToggle={(key) =>
                      setVisibleFutureCols((prev) => ({ ...prev, [key]: prev[key] === false }))
                    }
                  />
                </div>
              </div>
            </div>

            {/* Future Launches Table */}
            {filteredFutureLaunches.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-200 bg-surface p-10 text-center space-y-3">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-blue-gradient">
                  <Rocket className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-neutral-950">No future launches found</h3>
                  <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                    {allFutureLaunches.length > 0
                      ? 'No launches match your current filters. Try resetting search or category.'
                      : 'Approved submissions scheduled for future weeks appear here sorted by launch date.'}
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* Mobile Card List (< md) */}
                <div className="md:hidden divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-surface">
                  {filteredFutureLaunches.map((item, idx) => {
                    const logoSrc = item.logoUrl || getWebsiteFavicon(item.url);
                    const weekInfo = getWeekByNumber(item.targetWeekNumber);
                    const dateRangeStr = formatWeekDateRange(weekInfo, '–');
                    const remainingMs = Math.max(0, item.targetLaunchMs - Date.now());

                    return (
                      <div key={`mf-${item.id}`} className="p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono-num text-[11px] font-bold text-neutral-400 shrink-0 w-5">
                              #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleViewFutureDetails(item)}
                              className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-neutral-200 bg-surface"
                            >
                              <ProductLogo
                                src={logoSrc}
                                alt={item.name}
                                containerClassName="h-full w-full flex items-center justify-center"
                                iconClassName="h-4 w-4 text-neutral-400"
                              />
                            </button>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => handleViewFutureDetails(item)}
                                className="block truncate text-xs font-semibold text-neutral-950 text-left"
                              >
                                {item.name}
                              </button>
                              <div className="truncate text-[11px] text-neutral-400">
                                {formatCleanDomain(item.url)}
                              </div>
                            </div>
                          </div>
                          <div className="shrink-0">
                            {item.isApproved ? (
                              <StatusPill label="Scheduled" tone="sky" />
                            ) : (
                              <StatusPill label="Pending" tone="amber" />
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-500">
                          <span className="font-medium text-neutral-700">
                            Week {item.targetWeekNumber} ({dateRangeStr})
                          </span>
                          <span>·</span>
                          <span className="font-mono-num">in {formatRemainingMs(remainingMs)}</span>
                          <span>·</span>
                          <span>{item.category}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => handlePublishFutureItemLive(item)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            <Rocket className="h-3 w-3" />
                            <span>Publish Live</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenReschedule(item)}
                            className="rounded-lg border border-neutral-200 bg-surface px-2.5 py-1 text-[11px] font-medium text-neutral-700"
                          >
                            Reschedule
                          </button>
                          <button
                            type="button"
                            onClick={() => handleViewFutureDetails(item)}
                            className="rounded-lg border border-neutral-200 bg-surface px-2.5 py-1 text-[11px] font-medium text-neutral-700"
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelistFutureItem(item)}
                            className="rounded-lg border border-red-200 bg-surface px-2.5 py-1 text-[11px] font-medium text-red-600"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="hidden md:block overflow-x-auto rounded-xl border border-neutral-200 bg-surface">
                  <table className="w-full min-w-[760px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-neutral-200 bg-neutral-50/60 text-[11px] font-medium text-neutral-500">
                      <th className="py-2.5 pl-4 pr-2 font-medium w-10">#</th>
                      <th className="py-2.5 pl-2 pr-3 font-medium">Tool</th>
                      {visibleFutureCols.status !== false && <th className="px-3 py-2.5 font-medium">Status</th>}
                      {visibleFutureCols.launchWeek !== false && <th className="px-3 py-2.5 font-medium">Launch Week</th>}
                      {visibleFutureCols.countdown !== false && <th className="px-3 py-2.5 font-medium">Countdown</th>}
                      {visibleFutureCols.category !== false && <th className="px-3 py-2.5 font-medium">Categories</th>}
                      {visibleFutureCols.owner !== false && <th className="px-3 py-2.5 font-medium">Owner</th>}
                      <th className="py-2.5 pl-3 pr-4 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 text-xs">
                    {filteredFutureLaunches.map((item, idx) => {
                      const logoSrc = item.logoUrl || getWebsiteFavicon(item.url);
                      const weekInfo = getWeekByNumber(item.targetWeekNumber);
                      const dateRangeStr = formatWeekDateRange(weekInfo, '–');
                      const remainingMs = Math.max(0, item.targetLaunchMs - Date.now());

                      return (
                        <tr key={item.id} className="group hover:bg-neutral-50/70 transition-colors">
                          <td className="py-3 pl-4 pr-2 font-mono-num text-[11px] font-semibold text-neutral-400">
                            {idx + 1}
                          </td>
                          <td className="py-3 pl-2 pr-3 max-w-[320px] xl:max-w-[420px]">
                            <div className="flex items-center gap-3 min-w-0">
                              <button
                                type="button"
                                onClick={() => {
                                  handleViewFutureDetails(item);
                                  playSound('click', soundEnabled);
                                }}
                                className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-neutral-200 bg-surface shadow-2xs hover:border-neutral-300 cursor-pointer"
                              >
                                <ProductLogo
                                  src={logoSrc}
                                  alt={item.name}
                                  containerClassName="h-full w-full flex items-center justify-center"
                                  iconClassName="h-4 w-4 text-neutral-400"
                                />
                              </button>
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleViewFutureDetails(item);
                                    playSound('click', soundEnabled);
                                  }}
                                  className="block truncate font-semibold text-neutral-950 hover:text-blue-gradient text-left cursor-pointer"
                                >
                                  {item.name}
                                </button>
                                <a
                                  href={item.url.startsWith('http') ? item.url : `https://${item.url}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="block truncate text-[11px] text-neutral-400 hover:text-neutral-600 hover:underline"
                                >
                                  {formatCleanDomain(item.url)}
                                </a>
                              </div>
                            </div>
                          </td>

                          {visibleFutureCols.status !== false && (
                            <td className="px-3 py-3 whitespace-nowrap">
                              {item.isApproved ? (
                                <StatusPill label="Scheduled" tone="sky" />
                              ) : (
                                <StatusPill label="Pending" tone="amber" />
                              )}
                            </td>
                          )}

                          {visibleFutureCols.launchWeek !== false && (
                            <td className="px-3 py-3 whitespace-nowrap text-xs text-neutral-700 font-medium">
                              Week {item.targetWeekNumber} · {dateRangeStr}
                            </td>
                          )}

                          {visibleFutureCols.countdown !== false && (
                            <td className="px-3 py-3 whitespace-nowrap text-xs text-neutral-500 font-mono-num">
                              in {formatRemainingMs(remainingMs)}
                            </td>
                          )}

                          {visibleFutureCols.category !== false && (
                            <td className="px-3 py-3 text-xs text-neutral-600 max-w-[160px] truncate">
                              {item.category}
                            </td>
                          )}

                          {visibleFutureCols.owner !== false && (
                            <td className="px-3 py-3">
                              <OwnerBadge name={item.creatorName} email={item.userEmail} />
                            </td>
                          )}

                          <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handlePublishFutureItemLive(item)}
                                title="Publish live immediately"
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                              >
                                <Rocket className="h-3 w-3" />
                                <span>Publish Live</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenReschedule(item)}
                                title="Reschedule launch week"
                                className="rounded-lg border border-neutral-200 bg-surface px-2.5 py-1 text-[11px] font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                              >
                                Reschedule
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  handleViewFutureDetails(item);
                                  playSound('click', soundEnabled);
                                }}
                                title="View details"
                                className="rounded-lg border border-neutral-200 bg-surface p-1.5 text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900 cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelistFutureItem(item)}
                                title="Remove from queue"
                                className="rounded-lg border border-neutral-200 bg-surface p-1.5 text-neutral-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* LIVE PRODUCTS MANAGEMENT VIEW */}
        {/* ============================================================ */}
        {activeView === 'products' && (
          <div className="space-y-4">
            {/* Underlined Status Tabs */}
            <div className="flex items-center gap-5 overflow-x-auto border-b border-neutral-200 scrollbar-none">
              {(
                [
                  { key: 'all' as const, label: 'All', count: sortedProducts.length },
                  {
                    key: 'verified' as const,
                    label: 'Verified',
                    count: sortedProducts.filter((p) => p.verified).length,
                  },
                  {
                    key: 'unverified' as const,
                    label: 'Unverified',
                    count: sortedProducts.filter((p) => !p.verified).length,
                  },
                  {
                    key: 'relaunch' as const,
                    label: 'Auto-Relaunch',
                    count: sortedProducts.filter((p) => p.autoRelaunch || p.autoRelaunchPaid).length,
                  },
                ] as const
              ).map((tab) => {
                const active = productVerifiedFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setProductVerifiedFilter(tab.key);
                      playSound('click', soundEnabled);
                    }}
                    className={`relative flex items-center gap-2 pb-2.5 text-xs transition-colors whitespace-nowrap cursor-pointer border-b-2 -mb-px ${
                      active
                        ? 'border-neutral-950 font-semibold text-neutral-950'
                        : 'border-transparent font-medium text-neutral-500 hover:text-neutral-900'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold font-mono-num text-neutral-600">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Week Breakdown Strip (products per future launch week) */}
            {futureWeekBuckets.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => {
                    setFutureWeekFilter('all');
                    playSound('click', soundEnabled);
                  }}
                  className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                    futureWeekFilter === 'all'
                      ? 'border-neutral-900 bg-ink-900 font-semibold text-white'
                      : 'border-neutral-200 bg-surface font-medium text-neutral-600 hover:border-neutral-300 hover:text-neutral-900'
                  }`}
                >
                  <span>All weeks</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold font-mono-num ${
                      futureWeekFilter === 'all' ? 'bg-white/20 text-white' : 'bg-neutral-100 text-neutral-700'
                    }`}
                  >
                    {futureWeekBuckets.reduce((sum, w) => sum + w.total, 0)}
                  </span>
                </button>
                {futureWeekBuckets.map((wb) => {
                  const active = futureWeekFilter === wb.weekNumber;
                  return (
                    <button
                      key={`fw-${wb.weekNumber}`}
                      type="button"
                      onClick={() => {
                        setFutureWeekFilter(active ? 'all' : wb.weekNumber);
                        playSound('click', soundEnabled);
                      }}
                      className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                        active
                          ? 'border-neutral-900 bg-ink-900 font-semibold text-white'
                          : 'border-neutral-200 bg-surface font-medium text-neutral-700 hover:border-neutral-300 hover:text-neutral-950'
                      }`}
                    >
                      <span>{wb.label}</span>
                      <span className={active ? 'text-white/70 text-[11px]' : 'text-neutral-400 text-[11px]'}>
                        {wb.dateRange}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold font-mono-num ${
                          active ? 'bg-white/20 text-white' : 'bg-sky-50 text-blue-gradient'
                        }`}
                      >
                        {wb.total}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Filter & Toolbar Row */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-400" />
                  <input
                    type="text"
                    value={productSearchQuery}
                    onChange={(e) => setProductSearchQuery(e.target.value)}
                    placeholder="Name or URL..."
                    className="h-8 w-full rounded-lg border border-neutral-200 bg-surface pl-8 pr-7 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
                  />
                  {productSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setProductSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <CategoryFilterPopover
                  value={productCategoryFilter}
                  options={ADMIN_CATEGORIES}
                  onChange={setProductCategoryFilter}
                />

                {(productCategoryFilter !== 'All' || productSearchQuery.trim()) && (
                  <button
                    type="button"
                    onClick={() => {
                      setProductCategoryFilter('All');
                      setProductSearchQuery('');
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-neutral-500 hover:text-neutral-900 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {onAutoRankByUpvotes && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Re-rank all products sequentially based on community upvotes and comments?')) {
                        onAutoRankByUpvotes();
                      }
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-2.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                    title="Re-index all products by upvote standings"
                  >
                    <ArrowUpDown className="h-3.5 w-3.5 text-blue-gradient" />
                    <span>Auto-Rank</span>
                  </button>
                )}

                <div className="hidden md:block">
                  <ColumnsToggleMenu
                    columns={[
                      { key: 'status', label: 'Status' },
                      { key: 'category', label: 'Categories' },
                      { key: 'upvotes', label: 'Upvotes' },
                    ]}
                    visible={visibleProductCols}
                    onToggle={(key) =>
                      setVisibleProductCols((prev) => ({ ...prev, [key]: prev[key] === false }))
                    }
                  />
                </div>
              </div>
            </div>

            {/* Products Table */}
            {filteredProducts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-200 bg-surface p-10 text-center space-y-3">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500">
                  <AlertCircle className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-neutral-950">No products found</h3>
                  <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                    Try changing your search or category filter.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* Mobile Card List (< md) */}
                <div className="md:hidden divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-surface">
                  {filteredProducts.map((product) => {
                    const logoSrc = product.logoUrl || getWebsiteFavicon(product.url);
                    const currentIndex = sortedProducts.findIndex((p) => p.id === product.id);
                    const displayRank = product.rank || (currentIndex >= 0 ? currentIndex + 1 : 1);
                    const canMoveUp = currentIndex > 0;
                    const canMoveDown = currentIndex >= 0 && currentIndex < sortedProducts.length - 1;
                    const isFeat = activeFeaturedIds.includes(product.id);
                    const activeSponsor = sponsors.find(
                      (s) => s.productId === product.id && s.status === 'active' && s.expiresAt > Date.now()
                    );

                    return (
                      <div key={`mp-${product.id}`} className="p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-neutral-100 font-mono-num text-[11px] font-bold text-neutral-700">
                              #{displayRank}
                            </span>
                            <ProductLogo
                              src={logoSrc}
                              alt={product.name}
                              containerClassName="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-neutral-200 bg-surface"
                              iconClassName="h-4 w-4 text-neutral-400"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1">
                                <span className="truncate text-xs font-semibold text-neutral-950">
                                  {product.name}
                                </span>
                                {product.verified && <VerifiedBadge className="h-3.5 w-3.5 shrink-0" />}
                              </div>
                              <div className="truncate text-[11px] text-neutral-400">
                                {formatCleanDomain(product.url)}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <span className="inline-flex items-center gap-0.5 font-mono-num text-xs font-semibold text-neutral-700 mr-1">
                              <ChevronUp className="h-3.5 w-3.5 text-blue-gradient" />
                              {product.upvotes ?? 0}
                            </span>
                            {onAssignRank && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleMoveUp(product)}
                                  disabled={!canMoveUp}
                                  className="rounded border border-neutral-200 p-1 text-neutral-600 disabled:opacity-30"
                                >
                                  <ChevronUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveDown(product)}
                                  disabled={!canMoveDown}
                                  className="rounded border border-neutral-200 p-1 text-neutral-600 disabled:opacity-30"
                                >
                                  <ChevronDown className="h-3 w-3" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-500">
                          <span>{product.category}</span>
                          {isFeat && <StatusPill label="Featured" tone="amber" />}
                          {activeSponsor && <StatusPill label={`Sponsor (${activeSponsor.tier})`} tone="blue" />}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              isFeat ? handleRemoveFeatured(product.id) : handleAddFeatured(product.id)
                            }
                            className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
                              isFeat
                                ? 'border-amber-300 bg-amber-50 text-amber-800'
                                : 'border-neutral-200 bg-surface text-neutral-700'
                            }`}
                          >
                            {isFeat ? 'Featured' : 'Feature'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              activeSponsor ? onEndSponsor(activeSponsor.id) : openAssignSponsorModal(product)
                            }
                            className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
                              activeSponsor
                                ? 'border-blue-200 bg-blue-50 text-blue-gradient'
                                : 'border-neutral-200 bg-surface text-neutral-700'
                            }`}
                          >
                            {activeSponsor ? 'Sponsored' : 'Sponsor'}
                          </button>
                          {onToggleVerified && (
                            <button
                              type="button"
                              onClick={() => onToggleVerified(product.id, !product.verified)}
                              className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
                                product.verified
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-neutral-200 bg-surface text-neutral-700'
                              }`}
                            >
                              {product.verified ? 'Verified' : 'Verify'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelist(product)}
                            className="rounded-lg border border-red-200 bg-surface px-2 py-1 text-[11px] font-medium text-red-600"
                          >
                            Delist
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="hidden md:block overflow-x-auto rounded-xl border border-neutral-200 bg-surface">
                  <table className="w-full min-w-[780px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-neutral-200 bg-neutral-50/60 text-[11px] font-medium text-neutral-500">
                      <th className="py-2.5 pl-4 pr-2 font-medium w-24">Rank</th>
                      <th className="px-3 py-2.5 font-medium">Tool</th>
                      {visibleProductCols.status !== false && <th className="px-3 py-2.5 font-medium">Status</th>}
                      {visibleProductCols.category !== false && <th className="px-3 py-2.5 font-medium">Categories</th>}
                      {visibleProductCols.upvotes !== false && <th className="px-3 py-2.5 font-medium">Upvotes</th>}
                      <th className="py-2.5 pl-3 pr-4 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 text-xs">
                    {filteredProducts.map((product) => {
                      const logoSrc = product.logoUrl || getWebsiteFavicon(product.url);
                      const currentIndex = sortedProducts.findIndex((p) => p.id === product.id);
                      const displayRank = product.rank || (currentIndex >= 0 ? currentIndex + 1 : 1);
                      const canMoveUp = currentIndex > 0;
                      const canMoveDown = currentIndex >= 0 && currentIndex < sortedProducts.length - 1;
                      const linkedSponsor = sponsorByProductId.get(product.id);
                      const isFeat = activeFeaturedIds.includes(product.id);
                      const featRank = isFeat ? activeFeaturedIds.indexOf(product.id) + 1 : null;
                      const activeSponsor = sponsors.find(
                        (s) => s.productId === product.id && s.status === 'active' && s.expiresAt > Date.now()
                      );

                      return (
                        <tr key={product.id} className="group hover:bg-neutral-50/70 transition-colors">
                          {/* Rank */}
                          <td className="py-3 pl-4 pr-2 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              {displayRank === 1 || displayRank === 2 || displayRank === 3 ? (
                                <RankMedal rank={displayRank as 1 | 2 | 3} className="h-7 w-7" />
                              ) : (
                                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-100 font-mono-num text-[11px] font-bold text-neutral-600">
                                  #{displayRank}
                                </span>
                              )}

                              {onAssignRank && (
                                <div className="flex flex-col">
                                  <button
                                    type="button"
                                    onClick={() => handleMoveUp(product)}
                                    disabled={!canMoveUp}
                                    className={`rounded p-0.5 transition-colors ${
                                      !canMoveUp
                                        ? 'text-neutral-200 cursor-not-allowed'
                                        : 'text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer'
                                    }`}
                                    title="Move Up"
                                  >
                                    <ChevronUp className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleMoveDown(product)}
                                    disabled={!canMoveDown}
                                    className={`rounded p-0.5 transition-colors ${
                                      !canMoveDown
                                        ? 'text-neutral-200 cursor-not-allowed'
                                        : 'text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer'
                                    }`}
                                    title="Move Down"
                                  >
                                    <ChevronDown className="h-3 w-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>

                          {/* Tool */}
                          <td className="px-3 py-3 max-w-[340px] xl:max-w-[440px]">
                            <div className="flex items-center gap-3 min-w-0">
                              <ProductLogo
                                src={logoSrc}
                                alt={product.name}
                                containerClassName="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-neutral-200 bg-surface shadow-2xs"
                                iconClassName="h-4 w-4 text-neutral-400 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate font-semibold text-neutral-950">
                                    {product.name}
                                  </span>
                                  {product.verified && (
                                    <VerifiedBadge className="h-3.5 w-3.5 shrink-0" title="Verified Startup" />
                                  )}
                                </div>
                                <a
                                  href={product.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="block truncate text-[11px] text-neutral-400 hover:text-neutral-600 hover:underline"
                                >
                                  {formatCleanDomain(product.url)}
                                </a>
                              </div>
                            </div>
                          </td>

                          {/* Status / Placements */}
                          {visibleProductCols.status !== false && (
                            <td className="px-3 py-3 whitespace-nowrap">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {product.verified ? (
                                  <StatusPill label="Verified" tone="emerald" />
                                ) : (
                                  <StatusPill label="Published" tone="neutral" />
                                )}
                                {isFeat && (
                                  <StatusPill label={`Featured #${featRank}`} tone="amber" />
                                )}
                                {linkedSponsor && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playSound('click', soundEnabled);
                                      setActiveView('sponsors');
                                    }}
                                    className="cursor-pointer"
                                    title="Manage in Sponsors tab"
                                  >
                                    <StatusPill
                                      label={linkedSponsor.status === 'paused' ? 'Paused Sponsor' : `Sponsor (${linkedSponsor.tier})`}
                                      tone={linkedSponsor.status === 'paused' ? 'amber' : 'blue'}
                                    />
                                  </button>
                                )}
                              </div>
                            </td>
                          )}

                          {/* Categories */}
                          {visibleProductCols.category !== false && (
                            <td className="px-3 py-3 text-xs text-neutral-600 max-w-[160px] truncate">
                              {product.category}
                            </td>
                          )}

                          {/* Upvotes */}
                          {visibleProductCols.upvotes !== false && (
                            <td className="px-3 py-3 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 font-mono-num text-xs font-semibold text-neutral-700">
                                <ChevronUp className="h-3.5 w-3.5 text-blue-gradient" />
                                {product.upvotes ?? 0}
                              </span>
                            </td>
                          )}

                          {/* Actions */}
                          <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  isFeat ? handleRemoveFeatured(product.id) : handleAddFeatured(product.id)
                                }
                                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                                  isFeat
                                    ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                    : 'border-neutral-200 bg-surface text-neutral-700 hover:bg-neutral-50'
                                }`}
                              >
                                <Crown className={`h-3 w-3 ${isFeat ? 'text-amber-500 fill-amber-500' : 'text-neutral-400'}`} />
                                <span>{isFeat ? 'Featured' : 'Feature'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  if (activeSponsor) {
                                    playSound('click', soundEnabled);
                                    onEndSponsor(activeSponsor.id);
                                  } else {
                                    openAssignSponsorModal(product);
                                  }
                                }}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                                  activeSponsor
                                    ? 'border-blue-200 bg-blue-50 text-blue-gradient hover:bg-blue-100'
                                    : 'border-neutral-200 bg-surface text-neutral-700 hover:bg-neutral-50'
                                }`}
                              >
                                <Megaphone className={`h-3 w-3 ${activeSponsor ? 'text-blue-gradient' : 'text-neutral-400'}`} />
                                <span>{activeSponsor ? 'Sponsored' : 'Sponsor'}</span>
                              </button>

                              {onToggleVerified && (
                                <button
                                  type="button"
                                  onClick={() => onToggleVerified(product.id, !product.verified)}
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                                    product.verified
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                      : 'border-neutral-200 bg-surface text-neutral-700 hover:bg-neutral-50'
                                  }`}
                                >
                                  <BadgeCheck className={`h-3 w-3 ${product.verified ? 'text-emerald-600' : 'text-neutral-400'}`} />
                                  <span>{product.verified ? 'Verified' : 'Verify'}</span>
                                </button>
                              )}

                              <a
                                href={product.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg border border-neutral-200 bg-surface p-1.5 text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900 cursor-pointer"
                                title="Visit website"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>

                              <button
                                type="button"
                                onClick={() => handleDelist(product)}
                                className="rounded-lg border border-neutral-200 bg-surface p-1.5 text-neutral-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                title={`Delist "${product.name}"`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* FEATURED MANAGEMENT VIEW (MULTIPLE FEATURED PRODUCTS) */}
        {/* ============================================================ */}
        {activeView === 'featured' && (
          <div className="space-y-6">
            {/* Featured Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
              <div className="rounded-xl border border-neutral-200 bg-surface p-4 shadow-2xs">
                <div className="flex items-center justify-between text-xs font-bold text-amber-500 mb-1">
                  <span>Active Featured Tools</span>
                  <Crown className="h-4 w-4" />
                </div>
                <div className="text-2xl sm:text-3xl font-black text-neutral-950">
                  {activeFeaturedProducts.length}
                </div>
                <p className="text-[11px] text-neutral-500 mt-1">
                  {activeFeaturedProducts.length === 1
                    ? `1 tool featured: ${activeFeaturedProducts[0].name}`
                    : activeFeaturedProducts.length > 1
                      ? `${activeFeaturedProducts.length} tools featured in priority order`
                      : isEmptyFeatured
                        ? 'Featured spotlight is completely hidden'
                        : 'Showing default reserve spot banner'}
                </p>
              </div>

              <div className="rounded-xl border border-neutral-200 bg-surface p-4 shadow-2xs">
                <div className="flex items-center justify-between text-xs font-bold text-neutral-500 mb-1">
                  <span>Spotlight Status</span>
                  <Star className="h-4 w-4" />
                </div>
                <div className="text-2xl sm:text-3xl font-black text-neutral-950">
                  {activeFeaturedProducts.length > 0
                    ? `${activeFeaturedProducts.length} Active Website${activeFeaturedProducts.length > 1 ? 's' : ''}`
                    : isEmptyFeatured
                      ? 'Cleared / Empty'
                      : 'Default Placeholder'}
                </div>
                <p className="text-[11px] text-neutral-500 mt-1">
                  {activeFeaturedProducts.length > 0
                    ? 'Custom spotlight card(s) visible on directory'
                    : isEmptyFeatured
                      ? 'No featured cards displayed'
                      : 'Reserve spot card visible'}
                </p>
                {featuredExpiresAt && activeFeaturedProducts.length > 0 && (
                  <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                    <Clock className="h-3 w-3 text-amber-600" />
                    <span>Countdown: {getCountdown(featuredExpiresAt).formatted} left</span>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-neutral-200 bg-surface p-4 shadow-2xs">
                <div className="flex items-center justify-between text-xs font-bold text-neutral-500 mb-1">
                  <span>Directory Placement</span>
                  <ArrowUpDown className="h-4 w-4" />
                </div>
                <div className="text-xl sm:text-2xl font-black text-neutral-950 truncate">
                  {featuredPosition === 0 ? 'Top (Above #1)' : `After Rank #${featuredPosition}`}
                </div>
                <p className="text-[11px] text-neutral-500 mt-1">
                  Homepage directory placement location
                </p>
              </div>
            </div>

            {/* Add Featured Product Card */}
            <div className="rounded-xl border border-neutral-200 bg-surface p-4 sm:p-5 shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 border border-amber-300">
                    <Plus className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-neutral-950">Add Product to Featured Spotlight</h3>
                    <p className="text-xs text-neutral-500">Search and feature any product from your live directory</p>
                  </div>
                </div>

                {/* Quick Presets / Mode Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddDefaultBanner}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-gradient hover:bg-blue-100 transition-all cursor-pointer"
                    title="Add a default open spotlight banner (can add multiple, even alongside featured products)"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Default Banner{activeBannerCount > 0 ? ` (${activeBannerCount})` : ''}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetFeaturedMode('empty')}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${isEmptyFeatured
                      ? 'border-neutral-950 bg-ink-950 text-white'
                      : 'border-neutral-200 bg-surface text-neutral-700 hover:bg-neutral-50'
                      }`}
                    title="Hide featured spotlight cards completely from directory"
                  >
                    <span>Hide (Empty)</span>
                  </button>
                  {activeFeaturedItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Remove all items from the featured spotlight?')) {
                          handleSetFeaturedMode('default');
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-surface px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 transition-all cursor-pointer"
                      title="Clear all featured products and banners"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Clear All</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Search & Add Picker */}
              <div className="relative">
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                  <input
                    type="text"
                    value={featuredSearchQuery}
                    onChange={(e) => {
                      setFeaturedSearchQuery(e.target.value);
                      setIsFeaturedSearchOpen(true);
                    }}
                    onFocus={() => setIsFeaturedSearchOpen(true)}
                    placeholder="Search by name, category, or tagline to feature..."
                    className="w-full rounded-xl border border-neutral-200 bg-surface pl-10 pr-9 py-2.5 text-xs text-neutral-900 placeholder:text-neutral-400 outline-none focus:border-neutral-950 focus:ring-1 focus:ring-neutral-950/20"
                  />
                  {featuredSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setFeaturedSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Dropdown Results */}
                {isFeaturedSearchOpen && (
                  <div className="mt-2 max-h-72 w-full overflow-y-auto rounded-xl border border-neutral-200 bg-surface shadow-xl divide-y divide-neutral-100 z-20">
                    <div className="p-2 bg-neutral-50 text-[11px] font-bold text-neutral-500 flex items-center justify-between">
                      <span>Click any product to add to Featured Spotlight</span>
                      <button
                        type="button"
                        onClick={() => setIsFeaturedSearchOpen(false)}
                        className="text-neutral-400 hover:text-neutral-700"
                      >
                        Close
                      </button>
                    </div>

                    {products
                      .filter((p) => {
                        if (!featuredSearchQuery.trim()) return true;
                        const q = featuredSearchQuery.toLowerCase();
                        return (
                          p.name.toLowerCase().includes(q) ||
                          p.tagline.toLowerCase().includes(q) ||
                          p.category.toLowerCase().includes(q)
                        );
                      })
                      .slice(0, 20)
                      .map((p) => {
                        const isFeat = activeFeaturedIds.includes(p.id);
                        const featRank = isFeat ? activeFeaturedIds.indexOf(p.id) + 1 : null;

                        return (
                          <div
                            key={p.id}
                            className={`flex items-center justify-between gap-3 p-3 transition-colors ${isFeat ? 'bg-amber-50/50' : 'hover:bg-neutral-50 cursor-pointer'
                              }`}
                            onClick={() => {
                              if (!isFeat) {
                                handleAddFeatured(p.id);
                                setFeaturedSearchQuery('');
                              }
                            }}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <ProductLogo
                                src={p.logoUrl}
                                alt={p.name}
                                containerClassName="h-9 w-9 rounded-lg border border-neutral-200 bg-surface shrink-0 overflow-hidden relative flex items-center justify-center"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-bold text-neutral-950 truncate">{p.name}</span>
                                  {p.verified && <CheckCircle2 className="h-3.5 w-3.5 text-blue-gradient shrink-0" />}
                                  <span className="text-[10px] text-neutral-400 bg-neutral-100 px-1.5 py-0.5 rounded">
                                    {p.category}
                                  </span>
                                </div>
                                <p className="text-[11px] text-neutral-500 truncate">{p.tagline}</p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {isFeat ? (
                                <div className="flex items-center gap-1.5">
                                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                    <Crown className="h-3 w-3 text-amber-600" />
                                    <span>#{featRank} Featured</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRemoveFeatured(p.id);
                                    }}
                                    className="p-1 rounded text-neutral-400 hover:text-red-600 hover:bg-red-50"
                                    title="Remove from featured"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleAddFeatured(p.id);
                                    setFeaturedSearchQuery('');
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg bg-ink-950 px-2.5 py-1 text-xs font-bold text-white hover:bg-ink-800 transition-colors cursor-pointer"
                                >
                                  <Plus className="h-3 w-3" />
                                  <span>Feature</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            </div>

            {/* Active Featured Items List (Products + Default Banners) */}
            <div className="rounded-xl border border-neutral-200 bg-surface p-4 sm:p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Crown className="h-4 w-4 text-amber-500" />
                  <h3 className="text-sm font-black text-neutral-950">
                    Active Featured Spotlight ({activeFeaturedItems.length})
                  </h3>
                </div>
                {activeFeaturedItems.length > 1 && (
                  <span className="text-[11px] text-neutral-400">
                    Use arrows to reorder priority on homepage
                  </span>
                )}
              </div>

              {activeFeaturedItems.length === 0 ? (
                <div className="rounded-xl border border-dashed border-neutral-200 p-8 text-center bg-neutral-50/50">
                  <Crown className="mx-auto h-8 w-8 text-neutral-300 mb-2" />
                  <h4 className="text-xs font-bold text-neutral-700">No Custom Featured Items</h4>
                  <p className="text-[11px] text-neutral-400 mt-1 max-w-sm mx-auto">
                    {isEmptyFeatured
                      ? 'The featured spotlight is currently set to Empty (hidden from directory).'
                      : 'The homepage is displaying 1 default "Reserve Spot" banner. Click "Add Default Banner" or search for products above to add multiple.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {activeFeaturedItems.map((item, index) => {
                    const isFirst = index === 0;
                    const isLast = index === activeFeaturedItems.length - 1;

                    if (item.kind === 'banner') {
                      const curPos = featuredPositions[item.id] !== undefined ? featuredPositions[item.id] : featuredPosition;
                      return (
                        <div
                          key={item.id}
                          className="flex flex-col gap-3 rounded-xl border border-dashed border-blue-300 bg-blue-50/30 p-4 shadow-2xs transition-all hover:border-blue-400"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                            <div className="flex items-center gap-3 shrink-0">
                              <div className="flex items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 rounded-lg bg-blue-gradient px-2.5 py-1 text-xs font-black text-white shadow-xs">
                                  <Crown className="h-3 w-3" />
                                  <span>#{index + 1}</span>
                                </span>

                                <div className="flex flex-col gap-0.5">
                                  <button
                                    type="button"
                                    onClick={() => handleMoveFeaturedUp(index)}
                                    disabled={isFirst}
                                    className={`rounded p-1 text-xs transition-colors cursor-pointer ${isFirst ? 'text-neutral-300 cursor-not-allowed' : 'text-neutral-600 hover:bg-neutral-100 hover:text-black'}`}
                                    title={isFirst ? 'Already top priority' : 'Move Up in Priority'}
                                  >
                                    <ChevronUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleMoveFeaturedDown(index)}
                                    disabled={isLast}
                                    className={`rounded p-1 text-xs transition-colors cursor-pointer ${isLast ? 'text-neutral-300 cursor-not-allowed' : 'text-neutral-600 hover:bg-neutral-100 hover:text-black'}`}
                                    title={isLast ? 'Already lowest priority' : 'Move Down in Priority'}
                                  >
                                    <ChevronDown className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>

                              <div className="h-12 w-12 rounded-xl border border-dashed border-blue-300 bg-surface shrink-0 flex items-center justify-center text-blue-gradient shadow-2xs">
                                <Plus className="h-5 w-5" />
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <h4 className="text-sm font-black text-neutral-950 truncate">Default Open Spotlight Banner</h4>
                                  <span className="rounded-md bg-blue-100 border border-blue-200 px-1.5 py-0.5 text-[10px] font-bold text-blue-gradient">
                                    Open Spot CTA
                                  </span>
                                </div>
                                <p className="text-xs text-neutral-500 truncate mt-0.5">
                                  Shows the &ldquo;The featured spot is open · Reserve spot&rdquo; banner
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveFeatured(item.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-surface px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 hover:border-red-300 transition-all cursor-pointer"
                                title="Remove this default banner"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Remove</span>
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-blue-200/70">
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1 text-[11px] font-black text-neutral-800">
                                <ArrowUpDown className="h-3 w-3 text-blue-gradient" />
                                <span>Listing Position:</span>
                              </span>
                              <span className="rounded-md bg-blue-100 border border-blue-200 px-2 py-0.5 text-[10px] font-black text-blue-gradient shadow-2xs">
                                {curPos === 0 ? 'Top (Above #1)' : `After Rank #${curPos}`}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {[
                                { pos: 0, label: 'Top' },
                                { pos: 1, label: 'After #1' },
                                { pos: 2, label: 'After #2' },
                                { pos: 3, label: 'After #3' },
                                { pos: 4, label: 'After #4' },
                                { pos: 5, label: 'After #5' },
                                { pos: 10, label: 'After #10' },
                              ].map(({ pos, label }) => {
                                const isActive = curPos === pos;
                                return (
                                  <button
                                    key={pos}
                                    type="button"
                                    onClick={() => onSetProductFeaturedPosition?.(item.id, pos)}
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer border ${isActive
                                      ? 'bg-ink-950 border-neutral-950 text-white shadow-xs'
                                      : 'bg-surface border-neutral-200 text-neutral-700 hover:border-blue-400 hover:bg-blue-50/50'
                                      }`}
                                  >
                                    {label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    }

                    const p = item.product;

                    return (
                      <div
                        key={p.id}
                        className="flex flex-col gap-3 rounded-xl border border-amber-300/80 bg-gradient-to-r from-amber-50/40 via-amber-50/15 to-surface p-4 shadow-2xs transition-all hover:border-amber-400"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                          {/* Left: Priority Badge & Move Controls */}
                          <div className="flex items-center gap-3 shrink-0">
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-black text-white shadow-xs">
                                <Crown className="h-3 w-3" />
                                <span>#{index + 1}</span>
                              </span>

                              <div className="flex flex-col gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleMoveFeaturedUp(index)}
                                  disabled={isFirst}
                                  className={`rounded p-1 text-xs transition-colors cursor-pointer ${isFirst ? 'text-neutral-300 cursor-not-allowed' : 'text-neutral-600 hover:bg-neutral-100 hover:text-black'
                                    }`}
                                  title={isFirst ? 'Already top priority' : 'Move Up in Priority'}
                                >
                                  <ChevronUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveFeaturedDown(index)}
                                  disabled={isLast}
                                  className={`rounded p-1 text-xs transition-colors cursor-pointer ${isLast ? 'text-neutral-300 cursor-not-allowed' : 'text-neutral-600 hover:bg-neutral-100 hover:text-black'
                                    }`}
                                  title={isLast ? 'Already lowest priority' : 'Move Down in Priority'}
                                >
                                  <ChevronDown className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <ProductLogo
                              src={p.logoUrl}
                              alt={p.name}
                              containerClassName="h-12 w-12 rounded-xl border border-neutral-200 bg-surface shrink-0 overflow-hidden relative flex items-center justify-center shadow-2xs"
                            />

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <h4 className="text-sm font-black text-neutral-950 truncate">{p.name}</h4>
                                {p.verified && <CheckCircle2 className="h-3.5 w-3.5 text-blue-gradient shrink-0" />}
                                <span className="rounded-md bg-neutral-100 border border-neutral-200 px-1.5 py-0.5 text-[10px] font-bold text-neutral-600">
                                  {p.category}
                                </span>
                                {featuredExpiresAt && (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                                    <Clock className="h-3 w-3 text-amber-600" />
                                    <span>{getCountdown(featuredExpiresAt).formatted} left</span>
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-neutral-500 truncate mt-0.5">{p.tagline}</p>
                              <div className="flex items-center gap-3 mt-1 text-[11px] text-neutral-400">
                                <span className="font-bold text-neutral-600">{p.upvotes ?? 0} upvotes</span>
                                <a
                                  href={p.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-neutral-500 hover:text-black font-semibold hover:underline"
                                >
                                  <Globe className="h-3 w-3" />
                                  <span className="truncate max-w-[180px]">{p.url.replace(/^https?:\/\//, '')}</span>
                                  <ExternalLink className="h-2.5 w-2.5" />
                                </a>
                              </div>
                            </div>
                          </div>

                          {/* Right: Actions */}
                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                            <a
                              href={p.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-lg border border-neutral-200 bg-surface p-2 text-neutral-500 hover:border-neutral-400 hover:text-neutral-950 transition-all cursor-pointer"
                              title="Visit website"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleRemoveFeatured(p.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-surface px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 hover:border-red-300 transition-all cursor-pointer"
                              title="Remove from featured spotlight"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>

                        {/* Directory Position Controls on Card */}
                        {(() => {
                          const curPos = featuredPositions[p.id] !== undefined ? featuredPositions[p.id] : featuredPosition;
                          return (
                            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-amber-200/70">
                              <div className="flex items-center gap-2">
                                <span className="inline-flex items-center gap-1 text-[11px] font-black text-neutral-800">
                                  <ArrowUpDown className="h-3 w-3 text-amber-600" />
                                  <span>Listing Position:</span>
                                </span>

                                <span className="rounded-md bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-black text-amber-900 shadow-2xs">
                                  {curPos === 0 ? 'Top (Above #1)' : `After Rank #${curPos}`}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                {/* Quick Preset Buttons */}
                                {[
                                  { pos: 0, label: 'Top' },
                                  { pos: 1, label: 'After #1' },
                                  { pos: 2, label: 'After #2' },
                                  { pos: 3, label: 'After #3' },
                                  { pos: 4, label: 'After #4' },
                                  { pos: 5, label: 'After #5' },
                                  { pos: 10, label: 'After #10' },
                                ].map(({ pos, label }) => {
                                  const isActive = curPos === pos;
                                  return (
                                    <button
                                      key={pos}
                                      type="button"
                                      onClick={() => onSetProductFeaturedPosition?.(p.id, pos)}
                                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer border ${isActive
                                        ? 'bg-ink-950 border-neutral-950 text-white shadow-xs'
                                        : 'bg-surface border-neutral-200 text-neutral-700 hover:border-amber-400 hover:bg-amber-50/50'
                                        }`}
                                    >
                                      {label}
                                    </button>
                                  );
                                })}

                                {/* Stepper & Custom Rank Input */}
                                <div className="flex items-center gap-1 pl-1">
                                  <div className="flex items-center rounded-lg border border-neutral-200 bg-surface shadow-2xs overflow-hidden">
                                    <button
                                      type="button"
                                      onClick={() => onSetProductFeaturedPosition?.(p.id, Math.max(0, curPos - 1))}
                                      className="px-2 py-0.5 text-xs font-black text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                                      title="Decrease position"
                                    >
                                      -
                                    </button>
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      value={curPos}
                                      onChange={(e) => {
                                        const val = parseInt(e.target.value, 10);
                                        if (!isNaN(val) && val >= 0) {
                                          onSetProductFeaturedPosition?.(p.id, val);
                                        }
                                      }}
                                      className="w-10 text-center text-xs font-black text-neutral-900 outline-none py-0.5"
                                      title="Custom position index"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => onSetProductFeaturedPosition?.(p.id, curPos + 1)}
                                      className="px-2 py-0.5 text-xs font-black text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                                      title="Increase position"
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Featured Card Placement Position */}
            <div className="rounded-xl border border-neutral-200 bg-surface p-4 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <ArrowUpDown className="h-4 w-4 text-amber-500" />
                  <h3 className="text-sm font-black text-neutral-950">Featured Card Position in Listing</h3>
                </div>
                <span className="text-[11px] font-bold text-neutral-600 bg-neutral-100 border border-neutral-200 px-2.5 py-0.5 rounded-full self-start sm:self-auto">
                  Live on Homepage: {featuredPosition === 0 ? 'Top (Above #1)' : `After Rank #${featuredPosition}`}
                </span>
              </div>
              <p className="text-xs text-neutral-500 mb-3.5">
                Choose where the featured spotlight card(s) appear on the homepage directory listing.
              </p>

              <div className="space-y-3">
                {/* Preset Position Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { pos: 0, label: 'Top (Above #1)' },
                    { pos: 1, label: 'After #1' },
                    { pos: 2, label: 'After #2' },
                    { pos: 3, label: 'After #3' },
                    { pos: 4, label: 'After #4' },
                    { pos: 5, label: 'After #5' },
                    { pos: 10, label: 'After #10' },
                  ].map(({ pos, label }) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => {
                        playSound('click', soundEnabled);
                        onSetFeaturedPosition?.(pos);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${featuredPosition === pos
                        ? 'bg-ink-950 border-neutral-950 text-white shadow-xs'
                        : 'bg-surface border-neutral-200 text-neutral-700 hover:border-neutral-400 hover:bg-neutral-50'
                        }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Custom Rank Input */}
                <div className="flex flex-wrap items-center gap-3 pt-2.5 border-t border-neutral-100">
                  <span className="text-xs font-semibold text-neutral-600">
                    Or custom position (after rank #):
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={featuredPosition}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        if (!isNaN(val) && val >= 0) {
                          onSetFeaturedPosition?.(val);
                        }
                      }}
                      className="w-20 rounded-lg border border-neutral-200 bg-surface px-2.5 py-1 text-xs font-bold text-neutral-900 outline-none focus:border-neutral-950 focus:ring-1 focus:ring-neutral-950/20"
                    />
                    <span className="text-[11px] text-neutral-400">
                      (0 = Top/Above #1, 1 = After #1, 2 = After #2, etc.)
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* How Multiple Featured Works Guide */}
            <div className="rounded-xl border border-neutral-200 bg-surface p-4">
              <h4 className="text-xs font-bold text-neutral-950 mb-2">How Featured Spotlights Work</h4>
              <ul className="space-y-1.5 text-xs text-neutral-500">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-neutral-700">1.</span>
                  <span>You can feature multiple products simultaneously. Each appears as a full-width featured card on the directory listing.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-neutral-700">2.</span>
                  <span>Use the priority arrows (Up/Down) to reorder which featured card appears first, second, etc.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-neutral-700">3.</span>
                  <span>You can also feature or unfeature any product with one click from the Live Products tab using the &quot;Feature&quot; button.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-neutral-700">4.</span>
                  <span>Use &quot;Default Banner&quot; to show the open spotlight card, or &quot;Hide (Empty)&quot; to remove the spotlight section completely.</span>
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* SPONSORS & OUTREACH TRACKER VIEW */}
        {/* ============================================================ */}
        {activeView === 'sponsors' && (
          <SponsorTrackerTab
            sponsors={sponsors}
            products={directoryProducts}
            soundEnabled={soundEnabled}
            onCreateSponsor={onCreateSponsor}
            onUpdateSponsor={onUpdateSponsor}
            onEndSponsor={onEndSponsor}
            onPauseSponsor={onPauseSponsor}
            sponsorRailsEnabled={sponsorRailsEnabled}
            onToggleSponsorRails={onToggleSponsorRails}
            sponsorOrderIds={sponsorOrderIds}
            onSetSponsorOrder={onSetSponsorOrder}
          />
        )}

        {/* ============================================================ */}
        {/* DIRECTORY SUBMISSION ORDERS VIEW */}
        {/* ============================================================ */}
        {activeView === 'orders' && (
          <DirectorySubmissionOrdersTab soundEnabled={soundEnabled} />
        )}

        {/* ============================================================ */}
        {/* REVIEWS VIEW */}
        {/* ============================================================ */}
        {activeView === 'reviews' && (
          <AdminReviewsTab soundEnabled={soundEnabled} />
        )}

        {/* ============================================================ */}
        {/* PAID STARTUPS UNIFIED VIEW */}
        {/* ============================================================ */}
        {activeView === 'paid' && (
          <PaidStartupsTab
            products={products.filter((p) => !isSponsorOnlyProduct(p))}
            submissions={submissions}
            sponsors={sponsors}
            paidOrders={paidOrders}
            featuredProductIds={activeFeaturedIds}
            featuredExpiresAt={featuredExpiresAt}
            soundEnabled={soundEnabled}
            onSetFeaturedProducts={onSetFeaturedProducts}
            onSetFeatured={onSetFeatured}
            onToggleVerified={onToggleVerified}
            onToggleAutoRelaunch={onToggleAutoRelaunch}
            onAcceptSubmission={handleAccept}
            onDeleteSubmission={onDeleteSubmission}
            onDelistProduct={onDelistProduct}
            onPauseSponsor={onPauseSponsor}
            onUpdateSponsor={onUpdateSponsor}
            onEndSponsor={onEndSponsor}
            onUpdatePaidOrderStatus={onUpdatePaidOrderStatus || (async () => {})}
            onDeletePaidOrder={onDeletePaidOrder || (async () => {})}
            onInspectSubmission={(sub) => {
              setViewingDetailsSubmission(sub);
              playSound('click', soundEnabled);
            }}
          />
        )}
        </main>
      </div>

      {/* Command Palette (⌘K / Ctrl+K) */}
      <AdminCommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        items={commandItems}
      />

      {/* Edit Submission Modal (Full Details) */}
      {editingSubmission && (() => {
        const sub = editingSubmission;
        const previewLogo = editLogoUrl.trim() || getWebsiteFavicon(editUrl.trim() || sub.url);
        const categoryOptions: Category[] = SUBMISSION_CATEGORIES.includes(editCategory)
          ? SUBMISSION_CATEGORIES
          : [editCategory, ...SUBMISSION_CATEGORIES];

        const handleUploadAsset = async (
          file: File,
          onDone: (publicUrl: string) => void
        ) => {
          setIsUploadingEditAsset(true);
          try {
            const url = await uploadScreenshotToStorage(file, `admin-edit-${sub.id}`);
            if (url) {
              onDone(url);
            } else {
              window.alert('Could not upload image to Cloudflare R2. Please make sure you are signed in and try again.');
            }
          } finally {
            setIsUploadingEditAsset(false);
          }
        };

        const handleRefetchLogo = () => {
          const targetUrl = editUrl.trim() || sub.url;
          if (!targetUrl || isRefetchingLogo) return;
          playSound('click', soundEnabled);
          setIsRefetchingLogo(true);
          const faviconUrl = getWebsiteFavicon(targetUrl, 128);
          const refreshedUrl = `${faviconUrl}${faviconUrl.includes('?') ? '&' : '?'}v=${Date.now()}`;
          setEditLogoUrl(refreshedUrl);
          const probe = new Image();
          probe.onload = () => setIsRefetchingLogo(false);
          probe.onerror = () => setIsRefetchingLogo(false);
          probe.src = refreshedUrl;
        };

        return (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6 bg-black/55 backdrop-blur-xs overflow-y-auto font-sans"
            onClick={() => setEditingSubmission(null)}
          >
            <div
              className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-neutral-200 bg-surface shadow-2xl overflow-hidden text-neutral-900 animate-in fade-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-4 p-5 sm:p-6 border-b border-neutral-200 bg-neutral-50/70 shrink-0">
                <div className="flex items-center gap-3.5 min-w-0">
                  <ProductLogo
                    key={previewLogo}
                    src={previewLogo}
                    alt={editName || sub.name}
                    containerClassName="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-2xs"
                    iconClassName="h-6 w-6 text-neutral-400 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg font-bold text-neutral-950 truncate">
                        Edit Submission: {editName || sub.name}
                      </h3>
                      <span className="rounded-lg bg-neutral-100 border border-neutral-200 px-2 py-0.5 text-[11px] font-semibold text-neutral-700">
                        {editCategory}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Edit all listing, pitch, media, social, offer, and founder details
                      {isLoadingEditDetails && ' · Loading full record...'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingSubmission(null)}
                  className="rounded-xl border border-neutral-200 bg-surface p-2 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 transition-colors cursor-pointer shrink-0"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable Form Body */}
              <form onSubmit={handleSaveEdit} className="flex flex-col flex-1 min-h-0">
                <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
                  {/* 1. Core Identity */}
                  <div className="rounded-xl border border-neutral-200 bg-neutral-50/60 p-4 sm:p-5 space-y-3.5">
                    <div className="flex items-center gap-2 border-b border-neutral-200/70 pb-2.5">
                      <Globe className="h-4 w-4 text-blue-gradient" />
                      <h4 className="text-xs font-black text-neutral-950">Core Listing Info</h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1">Website Name</label>
                        <input
                          type="text"
                          required
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900/20"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1">Website URL</label>
                        <input
                          type="text"
                          required
                          value={editUrl}
                          onChange={(e) => setEditUrl(e.target.value)}
                          className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900/20"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1">Category</label>
                        <select
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value as Category)}
                          className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900/20"
                        >
                          {categoryOptions.map((cat) => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1">Logo URL</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="https://... or upload icon"
                            value={editLogoUrl}
                            onChange={(e) => setEditLogoUrl(e.target.value)}
                            className="min-w-0 w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900/20"
                          />
                          <button
                            type="button"
                            onClick={handleRefetchLogo}
                            disabled={isRefetchingLogo || !(editUrl.trim() || sub.url)}
                            title="Re-fetch logo from website"
                            aria-label="Re-fetch logo from website"
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-surface text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                          >
                            <RotateCcw className={`h-3.5 w-3.5 ${isRefetchingLogo ? 'animate-spin' : ''}`} />
                          </button>
                          <label className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-neutral-200 bg-surface px-2.5 py-2 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer">
                            <Upload className="h-3.5 w-3.5" />
                            <span>{isUploadingEditAsset ? '...' : 'Upload'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              disabled={isUploadingEditAsset}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) void handleUploadAsset(file, setEditLogoUrl);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Tagline</label>
                      <textarea
                        required
                        rows={2}
                        value={editTagline}
                        onChange={(e) => setEditTagline(e.target.value)}
                        className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900/20"
                      />
                    </div>
                  </div>

                  {/* 2. Pitch Copy & Specifications */}
                  <div className="rounded-xl border border-neutral-200 bg-neutral-50/60 p-4 sm:p-5 space-y-4">
                    <div className="flex items-center gap-2 border-b border-neutral-200/70 pb-2.5">
                      <Sparkles className="h-4 w-4 text-blue-gradient" />
                      <h4 className="text-xs font-black text-neutral-950">Pitch Copy & Specifications</h4>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Executive Description</label>
                      <RichTextEditor
                        value={editDescription}
                        onChange={setEditDescription}
                        placeholder="Describe what the product does and who it helps..."
                        maxLength={2500}
                        minHeightClass="min-h-[120px]"
                        ariaLabel="Executive description"
                      />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Problem It Solves</label>
                        <RichTextEditor
                          value={editProblemItSolves}
                          onChange={setEditProblemItSolves}
                          placeholder="What pain point does it address?"
                          maxLength={1000}
                          minHeightClass="min-h-[92px]"
                          ariaLabel="Problem it solves"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Solution Offered</label>
                        <RichTextEditor
                          value={editSolution}
                          onChange={setEditSolution}
                          placeholder="How does it solve that problem?"
                          maxLength={1000}
                          minHeightClass="min-h-[92px]"
                          ariaLabel="Solution offered"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Unique Selling Point (USP)</label>
                      <RichTextEditor
                        value={editUniqueSellingPoint}
                        onChange={setEditUniqueSellingPoint}
                        placeholder="What sets it apart from alternatives?"
                        maxLength={1000}
                        minHeightClass="min-h-[88px]"
                        ariaLabel="Unique selling point"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1">Target Audience</label>
                        <input
                          type="text"
                          placeholder="e.g. Indie hackers, SaaS founders, design teams"
                          value={editTargetAudience}
                          onChange={(e) => setEditTargetAudience(e.target.value)}
                          className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1">Pricing Model</label>
                        <input
                          type="text"
                          list="admin-pricing-models"
                          placeholder="Free, Freemium, Paid, or Open Source"
                          value={editPricingModel}
                          onChange={(e) => setEditPricingModel(e.target.value)}
                          className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none"
                        />
                        <datalist id="admin-pricing-models">
                          <option value="Free" />
                          <option value="Freemium" />
                          <option value="Paid" />
                          <option value="Open Source" />
                        </datalist>
                      </div>
                    </div>
                  </div>

                  {/* 3. Media (Demo Video & Screenshots) */}
                  <div className="rounded-xl border border-neutral-200 bg-neutral-50/60 p-4 sm:p-5 space-y-3.5">
                    <div className="flex items-center justify-between border-b border-neutral-200/70 pb-2.5">
                      <div className="flex items-center gap-2">
                        <ImageIcon className="h-4 w-4 text-blue-gradient" />
                        <h4 className="text-xs font-black text-neutral-950">Media: Demo Video & Screenshots</h4>
                      </div>
                      <span className="text-[11px] text-neutral-400 font-medium">
                        {editScreenshots.length} {editScreenshots.length === 1 ? 'screenshot' : 'screenshots'}
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Demo Video URL (YouTube, Loom, or MP4)</label>
                      <input
                        type="text"
                        placeholder="https://www.youtube.com/watch?v=... or https://www.loom.com/share/..."
                        value={editDemoVideoUrl}
                        onChange={(e) => setEditDemoVideoUrl(e.target.value)}
                        className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none"
                      />
                    </div>

                    {editScreenshots.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {editScreenshots.map((src, i) => (
                          <div key={`${src}-${i}`} className="group relative aspect-video overflow-hidden rounded-xl border border-neutral-200 bg-surface">
                            <img src={src} alt={`Screenshot ${i + 1}`} className="h-full w-full object-cover" />
                            <button
                              type="button"
                              onClick={() => setEditScreenshots((prev) => prev.filter((_, idx) => idx !== i))}
                              title="Remove screenshot"
                              className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white hover:bg-red-600 transition-colors cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        placeholder="Paste screenshot URL to add..."
                        value={newEditScreenshotUrl}
                        onChange={(e) => setNewEditScreenshotUrl(e.target.value)}
                        className="flex-1 rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const trimmed = newEditScreenshotUrl.trim();
                          if (!trimmed) return;
                          setEditScreenshots((prev) => [...prev, trimmed]);
                          setNewEditScreenshotUrl('');
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add URL</span>
                      </button>
                      <label className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer shrink-0">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{isUploadingEditAsset ? 'Uploading...' : 'Upload Image'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={isUploadingEditAsset}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void handleUploadAsset(file, (url) => setEditScreenshots((prev) => [...prev, url]));
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  {/* 4. Links & Distribution Channels */}
                  <div className="rounded-xl border border-neutral-200 bg-neutral-50/60 p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between border-b border-neutral-200/70 pb-2.5">
                      <div className="flex items-center gap-2">
                        <Twitter className="h-4 w-4 text-blue-gradient" />
                        <h4 className="text-xs font-black text-neutral-950">Links & Distribution Channels</h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditSocials((prev) => [...prev, { platform: 'x', url: '' }])}
                        className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-surface px-2.5 py-1 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Add Link</span>
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Product X / Twitter Handle</label>
                      <input
                        type="text"
                        placeholder="@producthandle"
                        value={editTwitterHandle}
                        onChange={(e) => setEditTwitterHandle(e.target.value)}
                        className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none"
                      />
                    </div>

                    {editSocials.length > 0 && (
                      <div className="space-y-2">
                        {editSocials.map((social, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <select
                              value={social.platform}
                              onChange={(e) => {
                                const platform = e.target.value as SocialPlatform;
                                setEditSocials((prev) => prev.map((item, i) => (i === idx ? { ...item, platform } : item)));
                              }}
                              className="w-40 shrink-0 rounded-xl border border-neutral-200 bg-surface px-2.5 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none"
                            >
                              <option value="x">X (Twitter)</option>
                              <option value="linkedin">LinkedIn</option>
                              <option value="github">GitHub</option>
                              <option value="product_hunt">Product Hunt</option>
                              <option value="youtube">YouTube</option>
                              <option value="discord">Discord</option>
                              <option value="reddit">Reddit</option>
                              <option value="app_store">Apple App Store</option>
                              <option value="play_store">Google Play Store</option>
                              <option value="chrome_web_store">Chrome Extension</option>
                            </select>
                            <input
                              type="text"
                              placeholder="https://..."
                              value={social.url}
                              onChange={(e) => {
                                const url = e.target.value;
                                setEditSocials((prev) => prev.map((item, i) => (i === idx ? { ...item, url } : item)));
                              }}
                              className="flex-1 rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setEditSocials((prev) => prev.filter((_, i) => i !== idx))}
                              title="Remove link"
                              className="rounded-xl border border-neutral-200 bg-surface p-2 text-neutral-400 hover:text-red-600 hover:border-red-200 cursor-pointer shrink-0"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 5. Exclusive Offer / Discount Details */}
                  <div className="rounded-xl border border-mint-200 bg-mint-50/40 p-4 sm:p-5 space-y-3">
                    <div className="flex items-center gap-2 border-b border-mint-200/70 pb-2.5">
                      <Tag className="h-4 w-4 text-blue-gradient" />
                      <h4 className="text-xs font-black text-blue-gradient">Offer / Discount Details (Optional)</h4>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Discount Offer</label>
                        <input
                          type="text"
                          placeholder="e.g. 20% OFF"
                          value={editOfferDiscount}
                          onChange={(e) => setEditOfferDiscount(e.target.value)}
                          className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Promo / Coupon Code</label>
                        <input
                          type="text"
                          placeholder="e.g. TOPSAAS20"
                          value={editOfferCode}
                          onChange={(e) => setEditOfferCode(e.target.value.toUpperCase())}
                          className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs font-mono text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Redeem URL (if different)</label>
                        <input
                          type="text"
                          placeholder="https://example.com/pricing?code=TOPSAAS"
                          value={editOfferUrl}
                          onChange={(e) => setEditOfferUrl(e.target.value)}
                          className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Offer Terms / Description</label>
                        <input
                          type="text"
                          placeholder="e.g. First 3 months for early adopters"
                          value={editOfferDetails}
                          onChange={(e) => setEditOfferDetails(e.target.value)}
                          className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 6. Founder & Submitter Details */}
                  <div className="rounded-xl border border-neutral-200 bg-neutral-50/60 p-4 sm:p-5 space-y-3.5">
                    <div className="flex items-center gap-2 border-b border-neutral-200/70 pb-2.5">
                      <User className="h-4 w-4 text-blue-gradient" />
                      <h4 className="text-xs font-black text-neutral-950">Founder & Submitter Details</h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Founder / Creator Name</label>
                        <input
                          type="text"
                          value={editCreatorName}
                          onChange={(e) => setEditCreatorName(e.target.value)}
                          className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Creator Role</label>
                        <input
                          type="text"
                          placeholder="e.g. Solo Founder"
                          value={editCreatorRole}
                          onChange={(e) => setEditCreatorRole(e.target.value)}
                          className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Creator X Handle</label>
                        <input
                          type="text"
                          placeholder="@founder"
                          value={editCreatorXHandle}
                          onChange={(e) => setEditCreatorXHandle(e.target.value)}
                          className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Creator Avatar URL</label>
                        <input
                          type="text"
                          value={editCreatorAvatar}
                          onChange={(e) => setEditCreatorAvatar(e.target.value)}
                          className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Submitter Backer Name</label>
                        <input
                          type="text"
                          value={editBackerName}
                          onChange={(e) => setEditBackerName(e.target.value)}
                          className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Contact Email</label>
                        <input
                          type="email"
                          value={editBackerEmail}
                          onChange={(e) => setEditBackerEmail(e.target.value)}
                          className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-950 focus:border-neutral-900 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-t border-neutral-200 bg-neutral-50 shrink-0">
                  <span className="text-[11px] text-neutral-500">
                    ID: <span className="font-mono text-neutral-700">{sub.id}</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingSubmission(null)}
                      className="rounded-xl border border-neutral-200 bg-surface px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isUploadingEditAsset}
                      className="rounded-xl bg-ink-950 px-5 py-2 text-xs font-semibold text-white hover:bg-ink-800 disabled:opacity-50 cursor-pointer"
                    >
                      Save Changes
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Revoke Confirmation Modal */}
      {revokeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs font-sans">
          <div className="relative w-full max-w-sm rounded-2xl border border-neutral-200 bg-surface shadow-2xl p-6 text-center animate-in fade-in zoom-in-95 duration-150 text-neutral-900">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 border border-red-200 mb-4">
              <XCircle className="h-6 w-6 text-red-600" />
            </div>
            <h3 className="text-base font-bold text-neutral-950 mb-1">Revoke Approval?</h3>
            <p className="text-xs text-neutral-500 mb-5">
              <span className="font-semibold text-neutral-900">{revokeTarget.name}</span> will be removed from the live directory. This action can be undone by restoring the submission.
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setRevokeTarget(null)}
                className="rounded-xl border border-neutral-200 bg-surface px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  handleReject(revokeTarget.id);
                  setRevokeTarget(null);
                }}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 transition-all cursor-pointer active:scale-[0.98]"
              >
                Yes, Revoke
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* SUBMISSION DETAILS MODAL (PREVIEW BEFORE & AFTER APPROVAL) */}
      {/* ============================================================ */}
      {viewingDetailsSubmission && (() => {
        const sub = viewingDetailsSubmission;
        const logoSrc = sub.logoUrl || getWebsiteFavicon(sub.url);
        const isUnderReview = (sub.status || 'under_review') === 'under_review';
        const isApproved = sub.status === 'approved';
        const isRejected = sub.status === 'rejected';
        const liveProduct = products.find((p) => p.id === publishedProductId(sub.id));
        const videoData = getVideoEmbedUrl(sub.demoVideoUrl);

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/55 backdrop-blur-xs overflow-y-auto font-sans"
            onClick={() => setViewingDetailsSubmission(null)}
          >
            <div
              className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-neutral-200 bg-surface shadow-2xl overflow-hidden text-neutral-900 animate-in fade-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-4 p-5 sm:p-6 border-b border-neutral-200 bg-neutral-50/70">
                <div className="flex items-start gap-4 min-w-0">
                  <ProductLogo
                    src={logoSrc}
                    alt={sub.name}
                    containerClassName="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-xs"
                    iconClassName="h-7 w-7 text-neutral-400 shrink-0"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl sm:text-2xl font-bold text-neutral-950 tracking-tight">{sub.name}</h2>

                      {isUnderReview && <StatusPill label="Pending Approval" tone="amber" />}
                      {isApproved && (
                        <StatusPill
                          label={`Approved & Live${liveProduct?.rank ? ` (#${liveProduct.rank})` : ''}`}
                          tone="emerald"
                        />
                      )}
                      {isRejected && <StatusPill label="Rejected" tone="red" />}

                      <span className="rounded-lg bg-neutral-100 border border-neutral-200 px-2.5 py-0.5 text-xs font-semibold text-neutral-700">
                        {sub.category}
                      </span>
                    </div>

                    <p className="text-sm text-neutral-600 font-medium">{sub.tagline}</p>

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-neutral-500">
                      <a
                        href={sub.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-gradient font-semibold hover:underline"
                      >
                        <Globe className="h-3.5 w-3.5 text-blue-gradient" />
                        <span>{sub.url}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <span>Submitted: {new Date(sub.submittedAt).toLocaleString()} ({formatTimestamp(sub.submittedAt)})</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setViewingDetailsSubmission(null)}
                  className="rounded-xl border border-neutral-200 bg-surface p-2 text-neutral-500 hover:text-neutral-950 hover:bg-neutral-100 transition-all cursor-pointer shrink-0"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Action Toolbar Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b border-neutral-200 bg-neutral-50">
                <span className="text-xs font-semibold text-neutral-500">
                  Admin Actions for this Launch:
                </span>

                <div className="flex items-center gap-2 flex-wrap">
                  {isUnderReview && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          handleAccept(sub);
                          setViewingDetailsSubmission({ ...sub, status: 'approved' });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-white hover:bg-emerald-400 active:scale-[0.98] transition-all cursor-pointer shadow-md"
                      >
                        <Check className="h-4 w-4 stroke-[3]" />
                        <span>Approve & Go Live</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleOpenEdit(sub);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-surface px-3.5 py-2 text-xs font-bold text-neutral-700 hover:border-neutral-300 hover:text-neutral-950 hover:bg-neutral-50 transition-all cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleReject(sub.id);
                          setViewingDetailsSubmission({ ...sub, status: 'rejected' });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-100 hover:border-red-300 transition-all cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>
                    </>
                  )}

                  {isApproved && (
                    <>
                      {liveProduct && onToggleVerified && (
                        <button
                          type="button"
                          onClick={() => onToggleVerified(liveProduct.id, !liveProduct.verified)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${liveProduct.verified
                            ? 'border-mint-500/50 bg-mint-500/10 text-blue-gradient hover:bg-mint-500/20 shadow-2xs'
                            : 'border-neutral-200 bg-surface text-neutral-700 hover:border-mint-500/50 hover:text-neutral-950'
                            }`}
                          title={liveProduct.verified ? 'Verified Startup — click to remove verification' : 'Click to mark as Verified Startup'}
                        >
                          {liveProduct.verified ? (
                            <>
                              <VerifiedBadge className="h-4 w-4 shrink-0" />
                              <span>Verified Startup</span>
                            </>
                          ) : (
                            <>
                              <BadgeCheck className="h-4 w-4 text-neutral-400 shrink-0" />
                              <span>Mark Verified</span>
                            </>
                          )}
                        </button>
                      )}
                      <a
                        href={`/products/${getProductSlug(liveProduct) || getProductSlug(sub) || liveProduct?.id || sub.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-gradient px-4 py-2 text-xs font-black text-white bg-blue-gradient-hover transition-all cursor-pointer shadow-md"
                      >
                        <ExternalLink className="h-4 w-4" />
                        <span>View Live Product Page</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          handleOpenEdit(sub);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-surface px-3.5 py-2 text-xs font-bold text-neutral-700 hover:border-neutral-300 hover:text-neutral-950 hover:bg-neutral-50 transition-all cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRevokeTarget(sub)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-100 hover:border-red-300 transition-all cursor-pointer"
                      >
                        Revoke Approval
                      </button>
                    </>
                  )}

                  {isRejected && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          handleAccept(sub);
                          setViewingDetailsSubmission({ ...sub, status: 'approved' });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-600 hover:text-white transition-all cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Restore & Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleDeleteSubmission(sub);
                          setViewingDetailsSubmission(null);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-surface px-3.5 py-2 text-xs font-bold text-red-400 hover:border-red-400 hover:bg-red-500/10 transition-all cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete Record</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Scrollable Body Details */}
              <div className="p-6 space-y-6 overflow-y-auto max-h-[calc(92vh-160px)]">
                {/* Auto-Relaunch Subscriber Card */}
                {(sub.autoRelaunch || sub.autoRelaunchPaid) && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 space-y-2 text-neutral-900">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Rocket className="h-4 w-4 text-blue-gradient" />
                        <span className="text-sm font-black text-blue-gradient">Auto Weekly Relaunch Subscribed</span>
                      </div>
                      <span className="rounded-full bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        Paid ($5 / mo)
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs text-neutral-700">
                      <div>
                        <span className="text-neutral-500 font-medium">Subscriber: </span>
                        <span className="font-bold text-neutral-900">{sub.backerName}</span>
                      </div>
                      <div>
                        <span className="text-neutral-500 font-medium">Billing Email: </span>
                        <span className="font-bold text-neutral-900">{sub.backerEmail || 'Not provided'}</span>
                      </div>
                      <div>
                        <span className="text-neutral-500 font-medium">Relaunch Schedule: </span>
                        <span className="font-bold text-blue-gradient">Every Sunday 00:00</span>
                      </div>
                    </div>
                  </div>
                )}
                {/* 1. All Links & Distribution Channels */}
                <div className="rounded-xl border border-neutral-200 bg-neutral-100 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-neutral-200/60 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-blue-gradient" />
                      <h3 className="text-xs font-black  text-neutral-950">All Submitted Links & Socials</h3>
                    </div>
                    <span className="text-[11px] text-neutral-400 font-medium">
                      {(sub.socials?.length || 0) + 1} distribution channels
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                    {/* Primary Website */}
                    <a
                      href={sub.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-surface px-3 py-2 text-xs font-semibold text-blue-gradient hover:border-mint-500 hover:text-blue-gradient transition-all group"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Globe className="h-3.5 w-3.5 text-neutral-400 group-hover:text-blue-gradient shrink-0" />
                        <span className="truncate">Website: {sub.url.replace(/^https?:\/\//, '')}</span>
                      </div>
                      <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
                    </a>

                    {/* Twitter Handle fallback */}
                    {sub.twitterHandle && !sub.socials?.some((s) => s.platform === 'x') && (
                      <a
                        href={`https://x.com/${sub.twitterHandle.replace('@', '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-surface px-3 py-2 text-xs font-semibold text-neutral-700 hover:border-neutral-300 hover:text-neutral-950 hover:bg-neutral-50 transition-all"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Twitter className="h-3.5 w-3.5 text-blue-gradient shrink-0" />
                          <span className="truncate">X: @{sub.twitterHandle.replace('@', '')}</span>
                        </div>
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
                      </a>
                    )}

                    {/* All Socials */}
                    {sub.socials?.map((s, idx) => {
                      const getLabel = (platform: string) => {
                        switch (platform) {
                          case 'x': return 'X (Twitter)';
                          case 'linkedin': return 'LinkedIn';
                          case 'youtube': return 'YouTube';
                          case 'reddit': return 'Reddit';
                          case 'product_hunt': return 'Product Hunt';
                          case 'github': return 'GitHub';
                          case 'discord': return 'Discord';
                          case 'app_store': return 'Apple App Store';
                          case 'play_store': return 'Google Play Store';
                          case 'chrome_web_store': return 'Chrome Extension';
                          default: return platform;
                        }
                      };

                      return (
                        <a
                          key={`${s.platform}-${idx}`}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-surface px-3 py-2 text-xs font-semibold text-neutral-700 hover:border-mint-500/60 hover:text-blue-gradient hover:bg-mint-50/30 transition-all group"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="h-2 w-2 rounded-full bg-blue-gradient shrink-0" />
                            <span className="truncate">{getLabel(s.platform)}</span>
                          </div>
                          <ExternalLink className="h-3 w-3 shrink-0 opacity-70 group-hover:opacity-100" />
                        </a>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Special Promo Offer / Discount Deal */}
                {(sub.offerDiscount || sub.offerCode || sub.offerUrl || sub.offerDetails) && (
                  <div className="rounded-xl border border-mint-200 bg-mint-50/50 p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between border-b border-mint-200/70 pb-2.5">
                      <div className="flex items-center gap-2">
                        <Tag className="h-4 w-4 text-blue-gradient" />
                        <h3 className="text-xs font-bold text-blue-gradient">Exclusive TopSAAS Offer</h3>
                      </div>
                      {sub.offerDiscount && (
                        <span className="rounded-full bg-blue-gradient-active text-white px-2.5 py-0.5 text-xs font-bold">
                          {sub.offerDiscount}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {sub.offerCode && (
                        <div>
                          <label className="block text-[10px] font-bold text-neutral-500 mb-1">Promo / Discount Code</label>
                          <button
                            type="button"
                            onClick={() => handleCopyOfferCode(sub.offerCode!)}
                            className="w-full flex items-center justify-between gap-2 rounded-lg border border-dashed border-mint-400 bg-surface px-3 py-2 text-xs font-mono font-bold text-blue-gradient hover:bg-mint-50 transition-all cursor-pointer"
                          >
                            <span>{sub.offerCode}</span>
                            {copiedOfferCode ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-sans font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
                                <Check className="h-3 w-3" /> Copied!
                              </span>
                            ) : (
                              <Copy className="h-3.5 w-3.5 text-neutral-400" />
                            )}
                          </button>
                        </div>
                      )}

                      {sub.offerUrl && (
                        <div>
                          <label className="block text-[10px] font-bold text-neutral-500 mb-1">Redeem Deal URL</label>
                          <a
                            href={sub.offerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-surface px-3 py-2 text-xs font-medium text-blue-gradient hover:underline"
                          >
                            <span className="truncate">{sub.offerUrl}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        </div>
                      )}
                    </div>

                    {sub.offerDetails && (
                      <div className="text-xs text-neutral-700 pt-1">
                        <span className="font-semibold text-neutral-900">Offer Terms: </span>
                        {sub.offerDetails}
                      </div>
                    )}
                  </div>
                )}

                {/* 3. Demo Video Player */}
                {videoData && (
                  <div className="rounded-xl border border-neutral-200 bg-neutral-100 p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between border-b border-neutral-200/60 pb-2.5">
                      <div className="flex items-center gap-2">
                        <Video className="h-4 w-4 text-blue-gradient" />
                        <h3 className="text-xs font-black  text-neutral-950">Product Demo Video</h3>
                      </div>
                      <a
                        href={sub.demoVideoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-gradient hover:text-blue-gradient"
                      >
                        <span>Open Video URL</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>

                    <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-neutral-200 bg-black">
                      {videoData.type === 'iframe' ? (
                        <iframe
                          src={videoData.embedUrl}
                          title={`${sub.name} Demo Video`}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                          className="h-full w-full border-0"
                        />
                      ) : videoData.type === 'video' ? (
                        <video
                          src={videoData.embedUrl}
                          controls
                          preload="metadata"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
                          <Play className="h-10 w-10 text-blue-gradient" />
                          <p className="text-xs text-neutral-300">Click below to watch the demo video.</p>
                          <a
                            href={videoData.embedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-gradient px-4 py-2 text-xs font-black text-white"
                          >
                            <span>Open Demo</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 4. Screenshots Gallery */}
                {sub.screenshots && sub.screenshots.length > 0 && (
                  <div className="rounded-xl border border-neutral-200 bg-neutral-100 p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between border-b border-neutral-200/60 pb-2.5">
                      <div className="flex items-center gap-2">
                        <ImageIcon className="h-4 w-4 text-blue-gradient" />
                        <h3 className="text-xs font-black  text-neutral-950">Product Screenshots</h3>
                      </div>
                      <span className="text-[11px] text-neutral-400 font-medium">
                        {sub.screenshots.length} {sub.screenshots.length === 1 ? 'image' : 'images'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {sub.screenshots.map((src, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setLightboxImage(src)}
                          className="group relative aspect-video overflow-hidden rounded-xl border border-neutral-200 bg-surface cursor-pointer hover:border-mint-500 transition-all"
                        >
                          <img
                            src={src}
                            alt={`${sub.name} preview ${i + 1}`}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 5. Pitch & Specifications */}
                <div className="rounded-xl border border-neutral-200 bg-neutral-100 p-4 sm:p-5 space-y-4">
                  <div className="flex items-center gap-2 border-b border-neutral-200/60 pb-2.5">
                    <Sparkles className="h-4 w-4 text-blue-gradient" />
                    <h3 className="text-xs font-black  text-neutral-950">Pitch Copy & Detailed Information</h3>
                  </div>

                  <div className="space-y-3 text-xs leading-relaxed">
                    {sub.description && (
                      <div>
                        <span className="block font-bold text-[10px] tracking-wider text-neutral-400 mb-1">Executive Description</span>
                        <div className="bg-surface p-3 rounded-lg border border-neutral-200">
                          <RichText html={sub.description} className="text-neutral-700 text-xs leading-relaxed" />
                        </div>
                      </div>
                    )}

                    {sub.problemItSolves && (
                      <div>
                        <span className="block font-bold text-[10px] tracking-wider text-neutral-400 mb-1">Problem It Solves</span>
                        <div className="bg-surface p-3 rounded-lg border border-neutral-200">
                          <RichText html={sub.problemItSolves} className="text-neutral-700 text-xs leading-relaxed" />
                        </div>
                      </div>
                    )}

                    {sub.solution && (
                      <div>
                        <span className="block font-bold text-[10px] tracking-wider text-neutral-400 mb-1">Solution Offered</span>
                        <div className="bg-surface p-3 rounded-lg border border-neutral-200">
                          <RichText html={sub.solution} className="text-neutral-700 text-xs leading-relaxed" />
                        </div>
                      </div>
                    )}

                    {sub.uniqueSellingPoint && (
                      <div>
                        <span className="block font-bold text-[10px] tracking-wider text-neutral-400 mb-1">Unique Selling Point (USP)</span>
                        <div className="bg-surface p-3 rounded-lg border border-neutral-200">
                          <RichText html={sub.uniqueSellingPoint} className="text-neutral-700 text-xs leading-relaxed" />
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {sub.targetAudience && (
                        <div>
                          <span className="block font-bold text-[10px] tracking-wider text-neutral-500 mb-1">Target Audience</span>
                          <p className="text-neutral-800 bg-surface p-2.5 rounded-lg border border-neutral-200">{sub.targetAudience}</p>
                        </div>
                      )}
                      {sub.pricingModel && (
                        <div>
                          <span className="block font-bold text-[10px] tracking-wider text-neutral-500 mb-1">Pricing Model</span>
                          <p className="text-neutral-800 bg-surface p-2.5 rounded-lg border border-neutral-200">{sub.pricingModel}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 6. Founder Profile & Submitter Metadata */}
                <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center gap-2 border-b border-neutral-200/60 pb-2.5">
                    <User className="h-4 w-4 text-blue-gradient" />
                    <h3 className="text-xs font-bold text-neutral-950">Founder & Submitter Details</h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="flex items-center gap-3 bg-surface p-3 rounded-lg border border-neutral-200">
                      {sub.creatorAvatar ? (
                        <img src={sub.creatorAvatar} alt={sub.creatorName || 'Founder'} className="h-10 w-10 rounded-full object-cover border border-neutral-200" />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-gradient text-white font-bold text-sm">
                          {(sub.creatorName || sub.backerName || 'F')[0].toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-semibold text-neutral-950 truncate">{sub.creatorName || sub.backerName || 'Maker'}</div>
                        <div className="text-[11px] text-neutral-500">{sub.creatorRole || 'Founder / Maker'}</div>
                        {sub.creatorXHandle && (
                          <div className="text-[10px] text-blue-gradient">@{sub.creatorXHandle.replace('@', '')}</div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1 bg-surface p-3 rounded-lg border border-neutral-200 text-neutral-700">
                      <div><span className="text-neutral-500">Submitter Backer:</span> {sub.backerName || 'Community Creator'}</div>
                      {sub.backerEmail && <div><span className="text-neutral-500">Contact Email:</span> {sub.backerEmail}</div>}
                      <div><span className="text-neutral-500">Submission ID:</span> <span className="font-mono text-[10px] text-neutral-600">{sub.id}</span></div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-between p-4 border-t border-neutral-200 bg-neutral-50">
                <span className="text-xs text-neutral-500">
                  Status: <span className="font-semibold text-neutral-900 capitalize">{(sub.status || 'under_review').replace('_', ' ')}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setViewingDetailsSubmission(null)}
                  className="rounded-xl border border-neutral-200 bg-surface px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 transition-all cursor-pointer"
                >
                  Close Preview
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Quick Assign Sponsor Modal */}
      {sponsorAssignProduct && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={() => setSponsorAssignProduct(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-neutral-200 bg-surface p-5 sm:p-6 shadow-2xl text-neutral-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 border border-blue-200 text-blue-gradient">
                  <Megaphone className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-black text-neutral-950 truncate">
                    Assign Sponsor: {sponsorAssignProduct.name}
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Place on the 24/7 sidebar sponsor rails
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSponsorAssignProduct(null)}
                className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                  Duration / Tier
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'trial', label: '7-Day Trial' },
                      { id: '1mo', label: '1 Month (30d)' },
                      { id: '3mo', label: '3 Months (90d)' },
                      { id: '1yr', label: '1 Year (365d)' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSponsorAssignTier(opt.id)}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition-all cursor-pointer ${sponsorAssignTier === opt.id
                        ? 'border-blue-600 bg-blue-50 text-blue-gradient shadow-2xs'
                        : 'border-neutral-200 bg-surface text-neutral-700 hover:bg-neutral-50'
                        }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                  Founder / Contact Email (optional)
                </label>
                <input
                  type="email"
                  value={sponsorAssignEmail}
                  onChange={(e) => setSponsorAssignEmail(e.target.value)}
                  placeholder="founder@company.com"
                  className="w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs text-neutral-900 focus:border-blue-500 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-neutral-500">
                  If provided, they&apos;ll automatically receive a Sponsor Live email.
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSponsorAssignProduct(null)}
                className="rounded-xl border border-neutral-200 bg-surface px-4 py-2 text-xs font-bold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAssignSponsor}
                disabled={isAssigningSponsor}
                className="rounded-xl bg-blue-gradient bg-blue-gradient-hover px-4 py-2 text-xs font-black text-white shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isAssigningSponsor ? 'Assigning...' : 'Activate Sponsor'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Future Launch Modal */}
      {reschedulingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setReschedulingItem(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-neutral-200 bg-surface p-5 sm:p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-100 text-blue-gradient">
                  <Calendar className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-neutral-900">
                    Reschedule Launch
                  </h3>
                  <p className="text-xs text-neutral-500">
                    {reschedulingItem.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReschedulingItem(null)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="rounded-xl bg-neutral-50 p-3 border border-neutral-200 text-xs text-neutral-600">
                <span className="font-bold text-neutral-900">Current Schedule: </span>
                Week {reschedulingItem.targetWeekNumber} ({formatWeekDateRange(getWeekByNumber(reschedulingItem.targetWeekNumber))})
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-800 mb-2">
                  Select New Launch Week / Timing:
                </label>
                <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                  {/* Immediate option */}
                  <button
                    type="button"
                    onClick={() => setRescheduleWeekChoice('now')}
                    className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all cursor-pointer ${rescheduleWeekChoice === 'now'
                      ? 'border-emerald-500 bg-emerald-50/50 text-emerald-950 font-bold ring-1 ring-emerald-500'
                      : 'border-neutral-200 bg-surface hover:bg-neutral-50 text-neutral-800'
                      }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Rocket className="h-4 w-4 text-emerald-600 shrink-0" />
                      <div>
                        <div className="text-xs font-bold">Publish Live Immediately</div>
                        <div className="text-[11px] text-neutral-500 font-normal">Go live right now today</div>
                      </div>
                    </div>
                    {rescheduleWeekChoice === 'now' && <Check className="h-4 w-4 text-emerald-600" />}
                  </button>

                  {/* Upcoming weeks range */}
                  {getWeeksRange(getWeekNumber(), 8).map((w) => {
                    const isSelected = rescheduleWeekChoice === w.weekNumber;
                    const isCurrent = w.isCurrent;
                    return (
                      <button
                        key={w.weekNumber}
                        type="button"
                        onClick={() => setRescheduleWeekChoice(w.weekNumber)}
                        className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all cursor-pointer ${isSelected
                          ? 'border-sky-500 bg-sky-50/50 text-blue-gradient font-bold ring-1 ring-sky-500'
                          : 'border-neutral-200 bg-surface hover:bg-neutral-50 text-neutral-800'
                          }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Calendar className="h-4 w-4 text-blue-gradient shrink-0" />
                          <div>
                            <div className="text-xs font-bold flex items-center gap-2">
                              <span>Week {w.weekNumber}</span>
                              {isCurrent && (
                                <span className="rounded bg-blue-gradient text-white text-[9px] px-1.5 py-0.2 font-black">
                                  Current Week
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-neutral-500 font-normal">
                              {formatWeekDateRange(w)}
                            </div>
                          </div>
                        </div>
                        {isSelected && <Check className="h-4 w-4 text-blue-gradient" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setReschedulingItem(null)}
                className="rounded-xl border border-neutral-200 bg-surface px-4 py-2 text-xs font-bold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReschedule}
                className="rounded-xl bg-sky-600 hover:bg-sky-700 px-4 py-2 text-xs font-black text-white shadow-xs cursor-pointer"
              >
                Save Schedule
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal for Screenshots */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md"
          onClick={() => setLightboxImage(null)}
        >
          <div className="relative max-w-5xl max-h-[90vh]">
            <img
              src={lightboxImage}
              alt="Screenshot Preview"
              className="max-h-[85vh] max-w-full rounded-xl object-contain shadow-2xl border border-neutral-200"
            />
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="absolute -top-3 -right-3 flex h-9 w-9 items-center justify-center rounded-full bg-ink-800 border border-neutral-600 text-white hover:bg-neutral-700 cursor-pointer shadow-lg"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

