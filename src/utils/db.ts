import { supabase } from './supabase';
import { Product, Category, Comment, WebsiteSubmission, Sponsor, SponsorDraft, PaidOrder, PaidOrderCategory } from '../types';
import { getMonthKey, getWeekNumber, getWeekByNumber } from './weeks';
import { getCached, setCached, invalidateCache, CACHE_TTL } from './cache';
import { richTextToPlain } from './richText';
import { slugify, getProductSlug, matchesProductIdentifier } from './slug';

export { invalidateCache, CACHE_TTL, slugify, getProductSlug, matchesProductIdentifier };

// ── Submissions ──

/** Map a Supabase DB row to our WebsiteSubmission type */
export const mapDbSubmission = (row: Record<string, unknown>): WebsiteSubmission => ({
  id: row.id as string,
  name: row.name as string,
  tagline: row.tagline as string,
  url: row.url as string,
  logoUrl: (row.logo_url as string) || undefined,
  screenshots: (row.screenshots as string[]) || undefined,
  demoVideoUrl: (row.demo_video_url as string) || undefined,
  twitterHandle: (row.twitter_handle as string) || undefined,
  socials: (row.socials as WebsiteSubmission['socials']) || undefined,
  creatorName: (row.creator_name as string) || (row.backer_name as string) || undefined,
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
  whatItDoes: (row.what_it_does as string[]) || undefined,
  features: (row.features as WebsiteSubmission['features']) || undefined,
  useCases: (row.use_cases as WebsiteSubmission['useCases']) || undefined,
  keyHighlights: (row.key_highlights as WebsiteSubmission['keyHighlights']) || undefined,
  autoRelaunch: Boolean(row.auto_relaunch ?? row.autoRelaunch) || undefined,
  autoRelaunchPaid: Boolean(row.auto_relaunch_paid ?? row.autoRelaunchPaid) || undefined,
  autoRelaunchPaidAt: (row.auto_relaunch_paid_at as number) || undefined,
  verified: Boolean(row.verified) || false,
  scheduledLaunchWeek: row.scheduled_launch_week != null ? Number(row.scheduled_launch_week) : (row.scheduledLaunchWeek != null ? Number(row.scheduledLaunchWeek) : undefined),
  scheduledLaunchDate: row.scheduled_launch_date != null ? Number(row.scheduled_launch_date) : (row.scheduledLaunchDate != null ? Number(row.scheduledLaunchDate) : undefined),
  pendingPlan: (row.pending_plan as WebsiteSubmission['pendingPlan']) || 'free',
});

/** Map a WebsiteSubmission to Supabase insert/update format */
export const toDbSubmission = (sub: WebsiteSubmission) => {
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
    scheduled_launch_week: sub.scheduledLaunchWeek != null ? Number(sub.scheduledLaunchWeek) : null,
    scheduled_launch_date: sub.scheduledLaunchDate != null ? Number(sub.scheduledLaunchDate) : null,
    pending_plan: sub.pendingPlan || 'free',
  };
};

/**
 * Lightweight columns for the submissions queue list.
 * Excludes heavy base64 `screenshots` and long text to cut initial egress by ~95%.
 */
export const SUBMISSION_QUEUE_COLUMNS = [
  'id',
  'name',
  'tagline',
  'url',
  'logo_url',
  'category',
  'backer_name',
  'backer_email',
  'status',
  'submitted_at',
  'reviewed_at',
  'rejection_reason',
  'target_audience',
  'pricing_model',
  'submitted_by',
  'offer_discount',
  'offer_code',
  'offer_url',
  'offer_details',
  'auto_relaunch',
  'auto_relaunch_paid',
  'auto_relaunch_paid_at',
  'verified',
  'scheduled_launch_week',
  'scheduled_launch_date',
  'pending_plan',
].join(',');

/** Fetch full submission details on-demand with caching (e.g. when reviewing in admin modal) */
export async function loadSubmissionById(id: string, forceFresh = false): Promise<WebsiteSubmission | null> {
  const cacheKey = `submission_detail_${id}`;
  if (!forceFresh) {
    const cached = getCached<WebsiteSubmission>(cacheKey, CACHE_TTL.SUBMISSION_DETAIL);
    if (cached) return cached;
  }
  try {
    const { data, error } = await supabase
      .from('submissions')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error || !data) return getCached<WebsiteSubmission>(cacheKey, Infinity);
    const mapped = mapDbSubmission(data);
    setCached(cacheKey, mapped);
    return mapped;
  } catch {
    return getCached<WebsiteSubmission>(cacheKey, Infinity);
  }
}

/** Load submissions queue using lightweight columns and caching */
export async function loadSubmissions(forceFresh = false): Promise<WebsiteSubmission[] | null> {
  if (!forceFresh) {
    const cached = getCached<WebsiteSubmission[]>('submissions_queue', CACHE_TTL.SUBMISSIONS);
    if (cached) return cached;
  }
  try {
    await supabase.auth.getSession();
    const { data, error } = await supabase
      .from('submissions')
      .select(SUBMISSION_QUEUE_COLUMNS)
      .order('submitted_at', { ascending: false });
    if (error || !data) return getCached<WebsiteSubmission[]>('submissions_queue', Infinity);
    const mapped = (data as unknown as Record<string, unknown>[]).map(mapDbSubmission);
    setCached('submissions_queue', mapped);
    return mapped;
  } catch {
    return getCached<WebsiteSubmission[]>('submissions_queue', Infinity);
  }
}

// ── Products ──

/** Map a Supabase row to our Product type */
export const mapDbProduct = (row: Record<string, unknown>): Product => ({
  id: row.id as string,
  rank: row.rank as number,
  previousRank: (row.previous_rank as number) || undefined,
  name: row.name as string,
  tagline: row.tagline as string,
  url: row.url as string,
  logoUrl: (row.logo_url as string) || undefined,
  screenshots: (row.screenshots as string[]) || undefined,
  demoVideoUrl: (row.demo_video_url as string) || undefined,
  twitterHandle: (row.twitter_handle as string) || undefined,
  socials: (row.socials as Product['socials']) || undefined,
  creatorName: (row.creator_name as string) || (row.backer_name as string) || undefined,
  creatorUsername: (row.creator_username as string) || undefined,
  creatorXHandle: (row.creator_x_handle as string) || undefined,
  creatorAvatar: (row.creator_avatar as string) || undefined,
  creatorRole: (row.creator_role as string) || undefined,
  category: row.category as Category,
  upvotes: (row.upvotes as number) || 0,
  dinoScore: (row.dino_score as number) || 0,
  clicks: (row.clicks as number) || 0,
  createdAt: row.created_at as number,
  updatedAt: row.updated_at as number,
  isUserOwned: false,
  submittedBy: (row.submitted_by as string) || undefined,
  verified: (row.verified as boolean) || false,
  isSponsored: (row.is_sponsored as boolean) || false,
  isSponsorOnly: Boolean(row.is_sponsor_only) || (typeof row.id === 'string' && row.id.startsWith('prod_sp_')),
  sponsorTier: (row.sponsor_tier as Product['sponsorTier']) || undefined,
  sponsorStartedAt: (row.sponsor_started_at as number) || undefined,
  sponsorExpiresAt: (row.sponsor_expires_at as number) || undefined,
  sponsorClicks: (row.sponsor_clicks as number) || 0,
  sponsorContactEmail: (row.sponsor_contact_email as string) || undefined,
  description: (row.description as string) || undefined,
  problemItSolves: (row.problem_it_solves as string) || undefined,
  solution: (row.solution as string) || undefined,
  uniqueSellingPoint: (row.unique_selling_point as string) || undefined,
  whatItDoes: (row.what_it_does as string[]) || undefined,
  features: (row.features as Product['features']) || undefined,
  useCases: (row.use_cases as Product['useCases']) || undefined,
  targetAudience: (row.target_audience as string) || undefined,
  pricingModel: (row.pricing_model as string) || undefined,
  keyHighlights: (row.key_highlights as Product['keyHighlights']) || undefined,
  offerDiscount: (row.offer_discount as string) || undefined,
  offerCode: (row.offer_code as string) || undefined,
  offerUrl: (row.offer_url as string) || undefined,
  offerDetails: (row.offer_details as string) || undefined,
  autoRelaunch: Boolean(row.auto_relaunch ?? row.autoRelaunch) || undefined,
  autoRelaunchPaid: Boolean(row.auto_relaunch_paid ?? row.autoRelaunchPaid) || undefined,
  autoRelaunchPaidAt: (row.auto_relaunch_paid_at as number) || undefined,
  relaunchWeeks: (row.relaunch_weeks as number[]) || (row.relaunchWeeks as number[]) || undefined,
  isRelaunched: Boolean(row.is_relaunched ?? row.isRelaunched) || undefined,
  lastRelaunchedAt: (row.last_relaunched_at as number) || (row.lastRelaunchedAt as number) || undefined,
  scheduledLaunchWeek: row.scheduled_launch_week != null ? Number(row.scheduled_launch_week) : (row.scheduledLaunchWeek != null ? Number(row.scheduledLaunchWeek) : undefined),
  scheduledLaunchDate: row.scheduled_launch_date != null ? Number(row.scheduled_launch_date) : (row.scheduledLaunchDate != null ? Number(row.scheduledLaunchDate) : undefined),
});

/** Map a Product to Supabase insert/update format */
export const toDbProduct = (p: Product) => {
  const isUuid = p.submittedBy && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(p.submittedBy);
  return {
    id: p.id,
    rank: p.rank,
    previous_rank: p.previousRank || null,
    name: p.name,
    tagline: p.tagline,
    url: p.url,
    logo_url: p.logoUrl || null,
    screenshots: p.screenshots || null,
    demo_video_url: p.demoVideoUrl || null,
    twitter_handle: p.twitterHandle || null,
    socials: p.socials || null,
    creator_name: p.creatorName || null,
    creator_username: p.creatorUsername || null,
    creator_x_handle: p.creatorXHandle || null,
    creator_avatar: p.creatorAvatar || null,
    creator_role: p.creatorRole || null,
    category: p.category,
    upvotes: p.upvotes ?? 0,
    dino_score: p.dinoScore ?? 0,
    clicks: p.clicks ?? 0,
    created_at: p.createdAt || Date.now(),
    updated_at: p.updatedAt || Date.now(),
    is_user_owned: false,
    submitted_by: isUuid ? p.submittedBy : null,
    verified: p.verified || false,
    description: p.description || null,
    problem_it_solves: p.problemItSolves || null,
    solution: p.solution || null,
    unique_selling_point: p.uniqueSellingPoint || null,
    what_it_does: p.whatItDoes || null,
    features: p.features || null,
    use_cases: p.useCases || null,
    target_audience: p.targetAudience || null,
    pricing_model: p.pricingModel || null,
    key_highlights: p.keyHighlights || null,
    offer_discount: p.offerDiscount || null,
    offer_code: p.offerCode || null,
    offer_url: p.offerUrl || null,
    offer_details: p.offerDetails || null,
    is_sponsored: p.isSponsored || false,
    sponsor_expires_at: p.sponsorExpiresAt || null,
    auto_relaunch: p.autoRelaunch || false,
    relaunch_weeks: p.relaunchWeeks || [],
    last_relaunched_at: p.lastRelaunchedAt || null,
    scheduled_launch_week: p.scheduledLaunchWeek != null ? Number(p.scheduledLaunchWeek) : null,
    scheduled_launch_date: p.scheduledLaunchDate != null ? Number(p.scheduledLaunchDate) : null,
  };
};

/**
 * Determine if a product was added purely as an ad sponsor from the modal
 * rather than being a submitted/approved directory product.
 */
export function isSponsorOnlyProduct(p: { id?: string; isSponsorOnly?: boolean } | null | undefined): boolean {
  if (!p) return false;
  if (p.isSponsorOnly) return true;
  if (p.id && (p.id.startsWith('prod_sp_') || p.id.startsWith('sponsor_'))) return true;
  return false;
}

/**
 * Deterministic published-listing id: an approved submission always owns exactly
 * one product row, `prod-<submissionId>`. Both sides deliberate this id so no
 * URL matching or duplicate reconciliation is ever needed.
 */
export function publishedProductId(submissionId: string): string {
  if (!submissionId) return `prod-${Date.now()}`;
  return submissionId.startsWith('prod-') ? submissionId : `prod-${submissionId}`;
}

/** Convert a WebsiteSubmission to a live Product object */
export function submissionToProduct(sub: WebsiteSubmission, rank: number = 1): Product {
  const domain = sub.url.replace(/^https?:\/\//i, '').split('/')[0];
  const favicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
  const prodId = publishedProductId(sub.id);

  const plainProblem = richTextToPlain(sub.problemItSolves).trim();
  const plainSolution = richTextToPlain(sub.solution).trim();
  const plainUsp = richTextToPlain(sub.uniqueSellingPoint).trim();

  const whatItDoesList: string[] = [];
  if (plainProblem) whatItDoesList.push(`Problem: ${plainProblem}`);
  if (plainSolution) whatItDoesList.push(`Solution: ${plainSolution}`);
  if (plainUsp) whatItDoesList.push(`Difference: ${plainUsp}`);

  const featuresList = [];
  if (sub.solution) {
    featuresList.push({ title: 'Core Solution', description: plainSolution || sub.solution, tag: 'Superpower' });
  }
  if (sub.uniqueSellingPoint) {
    featuresList.push({ title: 'Key Advantage', description: plainUsp || sub.uniqueSellingPoint, tag: 'Differentiator' });
  }
  if (sub.problemItSolves) {
    featuresList.push({ title: 'Problem Solved', description: plainProblem || sub.problemItSolves, tag: 'Value' });
  }

  const scheduledWeek = sub.scheduledLaunchWeek != null ? Number(sub.scheduledLaunchWeek) : undefined;
  const scheduledDate = scheduledWeek != null
    ? getWeekByNumber(scheduledWeek).start
    : (sub.scheduledLaunchDate != null ? Number(sub.scheduledLaunchDate) : undefined);

  return {
    id: prodId,
    rank,
    previousRank: rank,
    name: sub.name,
    tagline: sub.tagline,
    url: sub.url,
    logoUrl: sub.logoUrl || favicon,
    screenshots: sub.screenshots && sub.screenshots.length > 0 ? sub.screenshots : undefined,
    demoVideoUrl: sub.demoVideoUrl || undefined,
    twitterHandle: sub.twitterHandle || undefined,
    socials: sub.socials && sub.socials.length > 0 ? sub.socials : undefined,
    creatorName: sub.creatorName || sub.backerName || undefined,
    creatorUsername: sub.creatorUsername || undefined,
    creatorXHandle: sub.creatorXHandle || undefined,
    creatorAvatar: sub.creatorAvatar || undefined,
    creatorRole: sub.creatorRole || undefined,
    category: sub.category,
    dinoScore: 0,
    upvotes: 0,
    clicks: 0,
    createdAt: scheduledDate || (sub.submittedAt ? Number(sub.submittedAt) : Date.now()),
    updatedAt: Date.now(),
    verified: Boolean(sub.verified) || false,
    submissionStatus: sub.status,
    autoRelaunch: sub.autoRelaunch || undefined,
    autoRelaunchPaid: sub.autoRelaunchPaid || undefined,
    autoRelaunchPaidAt: sub.autoRelaunchPaidAt || undefined,
    isUserOwned: false,
    submittedBy: sub.submittedBy,
    scheduledLaunchWeek: scheduledWeek,
    scheduledLaunchDate: scheduledDate,
    description: sub.description || undefined,
    problemItSolves: sub.problemItSolves || undefined,
    solution: sub.solution || undefined,
    uniqueSellingPoint: sub.uniqueSellingPoint || undefined,
    whatItDoes: whatItDoesList,
    features: featuresList.length > 0 ? featuresList : undefined,
    useCases: sub.targetAudience ? [
      { title: 'Target Audience & Use Case', description: `Specially crafted for ${sub.targetAudience}`, audience: sub.targetAudience }
    ] : undefined,
    targetAudience: sub.targetAudience || undefined,
    pricingModel: sub.pricingModel || undefined,
    offerDiscount: sub.offerDiscount || undefined,
    offerCode: sub.offerCode || undefined,
    offerUrl: sub.offerUrl || undefined,
    offerDetails: sub.offerDetails || undefined,
    keyHighlights: [
      { label: 'Submitted By', value: sub.backerName || 'Community Creator' },
      { label: 'Status', value: 'Live on Directory' }
    ],
    relaunchWeeks: sub.relaunchWeeks,
    isRelaunched: sub.isRelaunched,
    lastRelaunchedAt: sub.lastRelaunchedAt,
  };
}

/**
 * Products are written through the single `toDbProduct` mapper above. A submission
 * is published exactly once, with every column present, so there is no schema
 * probing or field-stripping to do before a write.
 */

/**
 * Lightweight columns for directory & leaderboard listings.
 * Excludes heavy `screenshots` (which can contain megabytes of base64 data)
 * as well as rarely-needed raw arrays, saving ~99% of Supabase bandwidth on directory loads.
 */
export const PRODUCT_DIRECTORY_COLUMNS = [
  'id',
  'rank',
  'previous_rank',
  'name',
  'tagline',
  'url',
  'logo_url',
  'demo_video_url',
  'twitter_handle',
  'socials',
  'creator_name',
  'creator_username',
  'creator_x_handle',
  'creator_avatar',
  'creator_role',
  'category',
  'upvotes',
  'dino_score',
  'clicks',
  'created_at',
  'updated_at',
  'submitted_by',
  'verified',
  'is_sponsored',
  'sponsor_tier',
  'sponsor_started_at',
  'sponsor_expires_at',
  'sponsor_clicks',
  'pricing_model',
  'target_audience',
  'offer_discount',
  'offer_code',
  'offer_url',
  'offer_details',
  'auto_relaunch',
  'relaunch_weeks',
  'is_relaunched',
  'last_relaunched_at',
  'scheduled_launch_week',
  'scheduled_launch_date',
].join(',');

/** Load all products for the directory/homepage using lightweight columns with caching */
/** Store a product list in the shared cache so non-admin pages reuse it */
export function cacheProductsSnapshot(list: Product[]): void {
  setCached('products_list', list);
}

export async function loadProducts(forceFresh = false): Promise<Product[] | null> {
  if (!forceFresh) {
    const cached = getCached<Product[]>('products_list', CACHE_TTL.PRODUCTS);
    if (cached && cached.length > 0) return cached;
  }

  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_DIRECTORY_COLUMNS)
    .order('rank', { ascending: true });
  if (error || !data) {
    return getCached<Product[]>('products_list', Infinity) || null;
  }
  const mapped = (data as unknown as Record<string, unknown>[]).map(mapDbProduct);
  setCached('products_list', mapped);
  return mapped;
}

/** Fetch full product details on-demand with caching (including screenshots, features, rich description) */
export async function loadProductById(id: string, forceFresh = false): Promise<Product | null> {
  const cacheKey = `product_${id}`;
  if (!forceFresh) {
    const cached = getCached<Product>(cacheKey, CACHE_TTL.PRODUCT_DETAIL);
    if (cached && cached.description && cached.problemItSolves) return cached;
  }

  try {
    const bare = id.startsWith('prod-') ? id.replace(/^prod-/, '') : id;
    const canonical = id.startsWith('prod-') ? id : `prod-${id}`;

    let data: Record<string, unknown> | null = null;
    try {
      const { data: idMatch } = await supabase
        .from('products')
        .select('*')
        .or(`id.eq.${id},id.eq.${canonical},id.eq.${bare}`)
        .limit(1)
        .maybeSingle();
      if (idMatch) data = idMatch as Record<string, unknown>;
    } catch { }

    // If not found by direct ID, find by name or slug across ALL products
    if (!data) {
      try {
        const cleanTerm = id.replace(/-/g, ' ').trim();
        const { data: nameCandidates } = await supabase
          .from('products')
          .select('*')
          .or(`name.ilike.${id},name.ilike.${cleanTerm},name.ilike.%${cleanTerm}%`)
          .limit(15);

        if (nameCandidates && nameCandidates.length > 0) {
          data = (nameCandidates.find((row) => matchesProductIdentifier({ id: row.id as string, name: row.name as string }, id)) || nameCandidates[0]) as Record<string, unknown>;
        }
      } catch { }
    }

    if (!data) {
      // Fallback: Check submissions table if not found in products
      let sub = await loadSubmissionById(bare, forceFresh) || (bare !== id ? await loadSubmissionById(id, forceFresh) : null);
      if (!sub) {
        try {
          const cleanTerm = id.replace(/-/g, ' ').trim();
          const { data: subCandidates } = await supabase
            .from('submissions')
            .select('*')
            .or(`name.ilike.${id},name.ilike.${cleanTerm}`)
            .limit(10);
          if (subCandidates && subCandidates.length > 0) {
            const bestSub = subCandidates.find((s) => matchesProductIdentifier({ id: s.id as string, name: s.name as string }, id)) || subCandidates[0];
            sub = mapDbSubmission(bestSub as unknown as Record<string, unknown>);
          }
        } catch { }
      }

      if (sub) {
        const prodFromSub = submissionToProduct(sub);
        setCached(cacheKey, prodFromSub);
        return prodFromSub;
      }
      return getCached<Product>(cacheKey, Infinity);
    }
    const mapped = mapDbProduct(data);

    // Fetch authoritative upvote count directly from upvotes table so details page always matches directory cards
    try {
      const { count: realCount, error: countErr } = await supabase
        .from('upvotes')
        .select('*', { count: 'exact', head: true })
        .or(`product_id.eq.${mapped.id},product_id.eq.${bare},product_id.eq.${canonical}`);
      if (!countErr && typeof realCount === 'number') {
        mapped.upvotes = realCount;
      }
    } catch { }

    const isBoilerplate = (d?: string | null) => !d || /is a high-quality product in the/i.test(d);
    const hasMissingArray = (arr?: unknown[] | null) => !arr || arr.length === 0;
    // If rich fields or screenshots were missing from products table row, hydrate from submissions
    if (
      !mapped.problemItSolves ||
      !mapped.solution ||
      !mapped.uniqueSellingPoint ||
      isBoilerplate(mapped.description) ||
      hasMissingArray(mapped.screenshots) ||
      hasMissingArray(mapped.features) ||
      hasMissingArray(mapped.whatItDoes) ||
      hasMissingArray(mapped.keyHighlights)
    ) {
      try {
        const subId = mapped.id.startsWith('prod-') ? mapped.id.replace(/^prod-/, '') : mapped.id;
        let sub = await loadSubmissionById(subId, forceFresh);
        if (!sub && bare !== subId) {
          sub = await loadSubmissionById(bare, forceFresh);
        }
        if (!sub && mapped.name) {
          const { data: subByName } = await supabase
            .from('submissions')
            .select('*')
            .ilike('name', mapped.name.trim())
            .limit(1)
            .maybeSingle();
          if (subByName) sub = mapDbSubmission(subByName as unknown as Record<string, unknown>);
        }
        if (sub) {
          if (sub.description && (isBoilerplate(mapped.description) || !mapped.description)) {
            mapped.description = sub.description;
          }
          if (!mapped.problemItSolves && sub.problemItSolves) mapped.problemItSolves = sub.problemItSolves;
          if (!mapped.solution && sub.solution) mapped.solution = sub.solution;
          if (!mapped.uniqueSellingPoint && sub.uniqueSellingPoint) mapped.uniqueSellingPoint = sub.uniqueSellingPoint;
          if (!mapped.targetAudience && sub.targetAudience) mapped.targetAudience = sub.targetAudience;
          if (hasMissingArray(mapped.screenshots) && !hasMissingArray(sub.screenshots)) {
            mapped.screenshots = sub.screenshots;
          }
          if (!mapped.demoVideoUrl && sub.demoVideoUrl) mapped.demoVideoUrl = sub.demoVideoUrl;
          if (hasMissingArray(mapped.features) && !hasMissingArray(sub.features)) {
            mapped.features = sub.features;
          }
          if (hasMissingArray(mapped.useCases) && !hasMissingArray(sub.useCases)) {
            mapped.useCases = sub.useCases;
          }
          if (hasMissingArray(mapped.whatItDoes) && !hasMissingArray(sub.whatItDoes)) {
            mapped.whatItDoes = sub.whatItDoes;
          }
          if (hasMissingArray(mapped.keyHighlights) && !hasMissingArray(sub.keyHighlights)) {
            mapped.keyHighlights = sub.keyHighlights;
          }
          if (hasMissingArray(mapped.socials) && !hasMissingArray(sub.socials)) {
            mapped.socials = sub.socials;
          }
          if (!mapped.twitterHandle && sub.twitterHandle) mapped.twitterHandle = sub.twitterHandle;
          if (!mapped.creatorAvatar && sub.creatorAvatar) mapped.creatorAvatar = sub.creatorAvatar;
          if (!mapped.creatorRole && sub.creatorRole) mapped.creatorRole = sub.creatorRole;
          if (!mapped.offerDiscount && sub.offerDiscount) mapped.offerDiscount = sub.offerDiscount;
          if (!mapped.offerCode && sub.offerCode) mapped.offerCode = sub.offerCode;
          if (!mapped.offerUrl && sub.offerUrl) mapped.offerUrl = sub.offerUrl;
          if (!mapped.offerDetails && sub.offerDetails) mapped.offerDetails = sub.offerDetails;
        }
      } catch { }
    }
    setCached(cacheKey, mapped);
    if (canonical !== id) setCached(`product_${canonical}`, mapped);
    if (bare !== id) setCached(`product_${bare}`, mapped);
    const slug = slugify(mapped.name);
    if (slug && slug !== id) setCached(`product_${slug}`, mapped);
    return mapped;
  } catch {
    return getCached<Product>(cacheKey, Infinity);
  }
}

/** Guaranteed single-request batched rank updates in Supabase — only touches rank columns */
export async function saveProductRanksDirect(products: Product[]): Promise<void> {
  if (products.length === 0) return;
  try {
    invalidateCache('products_list');
    // Keep the real DB upvote counts — never write stale client zeros over them
    const rankRows = products.map((p) => ({ id: p.id, upvotes: p.upvotes ?? 0 }));
    await preserveExistingCounters(rankRows);
    // Use individual UPDATEs so we never overwrite rich columns (problem, solution, offers, etc.)
    await Promise.all(
      products.map((p, i) =>
        supabase
          .from('products')
          .update({
            rank: p.rank,
            previous_rank: p.previousRank || p.rank,
            upvotes: rankRows[i].upvotes,
            updated_at: Date.now()
          })
          .eq('id', p.id)
      )
    );
  } catch (err) {
    console.warn('saveProductRanksDirect note:', err);
  }
}

/** Save product ranks/directory changes without ever overwriting rich detail columns (description, screenshots, etc.) with null */
export async function saveAllProducts(products: Product[]): Promise<void> {
  if (products.length === 0) return;
  try {
    invalidateCache('products_list');
    invalidateCache('product_');
    await saveProductRanksDirect(products);
  } catch (err) {
    console.warn('saveAllProducts note:', err);
  }
}

/** Insert a single product into Supabase with robust fallback */
export async function insertProductDirect(p: Product): Promise<boolean> {
  try {
    invalidateCache('products_list');
    invalidateCache(`product_${p.id}`);
    const row = toDbProduct(p);
    // Never clobber existing engagement counters (upvotes, clicks)
    await preserveExistingCounters([row]);
    let { error } = await supabase.from('products').upsert(row, { onConflict: 'id' });
    if (!error) return true;

    // If error was foreign key on submitted_by, try upserting row with submitted_by: null
    if (error && (error.code === '23503' || String(error.message).includes('submitted_by'))) {
      const rowNoFk = { ...row, submitted_by: null };
      const retry = await supabase.from('products').upsert(rowNoFk, { onConflict: 'id' });
      if (!retry.error) return true;
      error = retry.error;
    }

    // Fallback: insert with all possible rich fields (skip columns that don't exist yet)
    console.warn('insertProductDirect primary insert failed, retrying minimal:', error.message);
    const minimal: Record<string, unknown> = {
      id: p.id,
      rank: p.rank,
      name: p.name,
      tagline: p.tagline,
      url: p.url,
      category: p.category,
      upvotes: p.upvotes ?? 0,
      dino_score: p.dinoScore ?? 0,
      clicks: p.clicks ?? 0,
      created_at: p.createdAt || Date.now(),
      updated_at: p.updatedAt || Date.now(),
      verified: Boolean(p.verified) || false,
      is_user_owned: false,
    };
    if (p.logoUrl && !p.logoUrl.startsWith('data:image')) minimal.logo_url = p.logoUrl;
    if (p.screenshots && Array.isArray(p.screenshots) && p.screenshots.length > 0) {
      minimal.screenshots = p.screenshots;
    }
    if (p.twitterHandle) minimal.twitter_handle = p.twitterHandle;
    if (p.description) minimal.description = p.description;
    if (p.problemItSolves) minimal.problem_it_solves = p.problemItSolves;
    if (p.solution) minimal.solution = p.solution;
    if (p.uniqueSellingPoint) minimal.unique_selling_point = p.uniqueSellingPoint;
    if (p.targetAudience) minimal.target_audience = p.targetAudience;
    if (p.pricingModel) minimal.pricing_model = p.pricingModel;
    if (p.offerDiscount) minimal.offer_discount = p.offerDiscount;
    if (p.offerCode) minimal.offer_code = p.offerCode;
    if (p.offerUrl) minimal.offer_url = p.offerUrl;
    if (p.offerDetails) minimal.offer_details = p.offerDetails;
    if (p.creatorName) minimal.creator_name = p.creatorName;
    if (p.creatorXHandle) minimal.creator_x_handle = p.creatorXHandle;
    if (p.creatorAvatar) minimal.creator_avatar = p.creatorAvatar;
    if (p.creatorRole) minimal.creator_role = p.creatorRole;
    if (p.scheduledLaunchWeek) minimal.scheduled_launch_week = p.scheduledLaunchWeek;
    if (p.scheduledLaunchDate) minimal.scheduled_launch_date = p.scheduledLaunchDate;
    if (p.demoVideoUrl) minimal.demo_video_url = p.demoVideoUrl;

    await preserveExistingCounters([minimal]);
    const { error: fallbackError } = await supabase.from('products').upsert(minimal, { onConflict: 'id' });
    return !fallbackError;
  } catch (err) {
    console.error('insertProductDirect failed:', err);
    return false;
  }
}

/** Update an existing product in Supabase without nulling out omitted lazy-loaded detail fields */
export async function updateProductDirect(p: Product): Promise<boolean> {
  try {
    invalidateCache('products_list');
    invalidateCache(`product_${p.id}`);
    const row = toDbProduct(p) as Record<string, unknown>;
    // Omit null/empty rich fields so lightweight Product objects never overwrite full DB details
    const preserveIfEmptyKeys = [
      'screenshots',
      'description',
      'problem_it_solves',
      'solution',
      'unique_selling_point',
      'what_it_does',
      'features',
      'use_cases',
      'key_highlights',
      'socials',
      'demo_video_url',
      'creator_avatar',
    ];
    for (const k of preserveIfEmptyKeys) {
      const val = row[k];
      if (val == null || (Array.isArray(val) && val.length === 0)) {
        delete row[k];
      }
    }
    let { error } = await supabase.from('products').update(row).eq('id', p.id);
    if (error && (error.code === '23503' || String(error.message).includes('submitted_by'))) {
      const rowNoFk = { ...row, submitted_by: null };
      const retry = await supabase.from('products').update(rowNoFk).eq('id', p.id);
      error = retry.error;
    }
    return !error;
  } catch {
    return false;
  }
}

/** Delete a product from Supabase */
export async function deleteProduct(productId: string): Promise<void> {
  invalidateCache('products_list');
  invalidateCache(`product_${productId}`);
  await supabase.from('products').delete().eq('id', productId);
}

// ── Game Scoring Anti-Cheat ──

/** Submit a verified game score to Supabase with real-time velocity validation (No maximum caps) */
export async function submitVerifiedGameScore(
  productId: string,
  score: number,
  durationMs: number
): Promise<{ success: boolean; score_added?: number; new_total_score?: number; error?: string }> {
  try {
    const { data, error } = await supabase.rpc('submit_verified_game_score', {
      p_product_id: productId,
      p_score: Math.floor(score),
      p_duration_ms: Math.floor(durationMs),
    });

    if (error || !data) {
      return { success: false, error: error?.message };
    }

    return data as { success: boolean; score_added?: number; new_total_score?: number; error?: string };
  } catch (err: unknown) {
    return { success: false, error: (err as Error)?.message || 'Network error' };
  }
}

// ── Upvotes ──

/** Toggle upvote via Supabase RPC with direct DB fallback (returns true if upvoted, false if un-upvoted) */
export async function toggleUpvote(productId: string): Promise<boolean | null> {
  const canonicalId = productId.startsWith('prod-') ? productId : `prod-${productId}`;
  const bareId = productId.startsWith('prod-') ? productId.replace(/^prod-/, '') : productId;

  invalidateCache('upvote_');
  invalidateCache('products_list');
  invalidateUpvoteStatsCache();
  invalidateCache(`product_${productId}`);
  invalidateCache(`product_${canonicalId}`);
  invalidateCache(`product_${bareId}`);

  // 1. Ensure user has a valid authenticated session before proceeding
  let userId: string | undefined;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    userId = sessionData?.session?.user?.id;
  } catch { }

  if (!userId) {
    return null;
  }

  // 2. Try Supabase RPC first with canonical ID, then bare ID
  try {
    const { data, error } = await supabase.rpc('toggle_upvote', { p_product_id: canonicalId });
    if (!error && typeof data === 'boolean') {
      return data;
    }
    if (error) {
      const retry = await supabase.rpc('toggle_upvote', { p_product_id: bareId });
      if (!retry.error && typeof retry.data === 'boolean') {
        return retry.data;
      }
    }
  } catch { }

  // 3. Fallback: Direct table operations with RLS
  try {
    const { data: existing, error: selErr } = await supabase
      .from('upvotes')
      .select('id, product_id')
      .eq('user_id', userId)
      .or(`product_id.eq.${canonicalId},product_id.eq.${bareId}`)
      .limit(1)
      .maybeSingle();

    if (!selErr && existing) {
      // Remove existing upvote
      const { error: delErr } = await supabase
        .from('upvotes')
        .delete()
        .eq('id', existing.id);
      if (!delErr) {
        await incrementProductUpvotesDirect(canonicalId, -1);
        return false;
      }
    } else if (!selErr && !existing) {
      // Insert new upvote (try canonical ID first)
      const { error: insErr } = await supabase
        .from('upvotes')
        .insert({ user_id: userId, product_id: canonicalId });
      if (!insErr) {
        await incrementProductUpvotesDirect(canonicalId, 1);
        return true;
      }
      // If foreign key failed, retry with bare ID
      const { error: insBareErr } = await supabase
        .from('upvotes')
        .insert({ user_id: userId, product_id: bareId });
      if (!insBareErr) {
        await incrementProductUpvotesDirect(bareId, 1);
        return true;
      }
    }
  } catch { }

  return null;
}

/** Get current user's upvoted product IDs */
export async function getUserUpvotes(): Promise<Set<string>> {
  const set = new Set<string>();
  const addId = (id: string) => {
    set.add(id);
    if (id.startsWith('prod-')) {
      set.add(id.replace(/^prod-/, ''));
    } else {
      set.add(`prod-${id}`);
    }
  };

  // Read the `upvotes` table directly first. It is the source of truth and does
  // not depend on the `get_user_upvotes()` RPC being deployed to the project.
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData?.session?.user?.id;
    if (userId) {
      const { data, error } = await supabase
        .from('upvotes')
        .select('product_id')
        .eq('user_id', userId);
      if (!error && data) {
        for (const row of data as { product_id?: string }[]) {
          if (row.product_id) addId(row.product_id);
        }
        return set;
      }
    }
  } catch {
    // Fall through to the RPC below.
  }

  // Fallback: RPC for databases where the table is not directly readable.
  const { data, error } = await supabase.rpc('get_user_upvotes');
  if (error || !data) return set;
  for (const id of data as string[]) addId(id);
  return set;
}

/** Check if a product is upvoted, taking into account potential 'prod-' prefix variations */
export function isProductUpvoted(productId?: string | null, upvotedSet?: Set<string> | null): boolean {
  if (!upvotedSet || !productId) return false;
  if (upvotedSet.has(productId)) return true;
  if (productId.startsWith('prod-') && upvotedSet.has(productId.replace(/^prod-/, ''))) return true;
  if (!productId.startsWith('prod-') && upvotedSet.has(`prod-${productId}`)) return true;
  return false;
}

/**
 * Real upvote counts per product with caching, derived from the `upvotes` table.
 * Cached to prevent hitting the database on every page navigation.
 */
export async function getUpvoteCounts(forceFresh = false): Promise<Map<string, number>> {
  if (!forceFresh) {
    const cached = getCached<[string, number][]>('upvote_counts', CACHE_TTL.UPVOTE_COUNTS);
    if (cached) return new Map(cached);
  }

  const counts = new Map<string, number>();
  try {
    const { data, error } = await supabase.from('upvotes').select('product_id');
    if (error || !data) {
      const fallback = getCached<[string, number][]>('upvote_counts', Infinity);
      return fallback ? new Map(fallback) : counts;
    }
    for (const row of data) {
      const pid = (row as { product_id?: string }).product_id;
      if (!pid) continue;
      const n = (counts.get(pid) ?? 0) + 1;
      counts.set(pid, n);
      const alt = pid.startsWith('prod-') ? pid.replace(/^prod-/, '') : `prod-${pid}`;
      counts.set(alt, n);
    }
    setCached('upvote_counts', Array.from(counts.entries()));
  } catch {
    const fallback = getCached<[string, number][]>('upvote_counts', Infinity);
    if (fallback) return new Map(fallback);
  }
  return counts;
}

export interface UpvoteEvent {
  productId: string;
  createdAt: number;
}

export interface ClickEvent {
  productId: string;
  createdAt: number;
}

/** The admin chart shows 8 weeks at most, so 60 days of rows is enough. */
const EVENT_WINDOW_DAYS = 60;

function parseEventTime(value: string | number | null | undefined): number {
  if (typeof value === 'number') return value;
  const raw = String(value || '');
  if (/^\d+$/.test(raw)) return Number(raw);
  return new Date(raw).getTime() || 0;
}

const EVENT_CACHE_TTL_MS = 5 * 60 * 1000;
const eventRowsMemoryCache = new Map<string, { fetchedAt: number; rows: { productId: string; createdAt: number }[] }>();

function expandEventProductIds(productIds?: string[]): string[] | null {
  if (!productIds || productIds.length === 0) return null;
  const set = new Set<string>();
  for (const raw of productIds) {
    if (!raw) continue;
    const bare = raw.replace(/^prod-/, '');
    set.add(raw);
    set.add(bare);
    set.add(`prod-${bare}`);
  }
  return set.size > 0 ? Array.from(set) : null;
}

/** Read dated rows from an event table, newest window only, cached for 5 minutes. */
async function fetchEventRows(
  table: 'upvotes' | 'click_events' | 'product_views',
  productIds?: string[],
  forceFresh = false
): Promise<{ productId: string; createdAt: number }[]> {
  const expandedIds = expandEventProductIds(productIds);
  const scopeKey = expandedIds ? [...expandedIds].sort().join(',') : 'all';
  const cacheKey = `events_${table}_${scopeKey}`;

  if (!forceFresh) {
    const mem = eventRowsMemoryCache.get(cacheKey);
    if (mem && Date.now() - mem.fetchedAt < EVENT_CACHE_TTL_MS) {
      return mem.rows;
    }
    const persisted = getCached<{ productId: string; createdAt: number }[]>(cacheKey, EVENT_CACHE_TTL_MS);
    if (persisted) {
      eventRowsMemoryCache.set(cacheKey, { fetchedAt: Date.now(), rows: persisted });
      return persisted;
    }
  }

  const since = new Date(Date.now() - EVENT_WINDOW_DAYS * 86400000).toISOString();
  const rows: { product_id?: string; created_at?: string | number }[] = [];
  const PAGE = 1000;
  for (let from = 0; ; from += PAGE) {
    let query = supabase
      .from(table)
      .select('product_id, created_at')
      .gte('created_at', since)
      .order('created_at', { ascending: true })
      .range(from, from + PAGE - 1);
    if (expandedIds) {
      query = query.in('product_id', expandedIds);
    }
    const { data, error } = await query;
    if (error || !data || data.length === 0) break;
    rows.push(...(data as { product_id?: string; created_at?: string | number }[]));
    if (data.length < PAGE) break;
  }
  const parsed = rows
    .filter((row) => row.product_id)
    .map((row) => ({
      productId: String(row.product_id),
      createdAt: parseEventTime(row.created_at),
    }))
    .filter((row) => row.createdAt > 0);

  eventRowsMemoryCache.set(cacheKey, { fetchedAt: Date.now(), rows: parsed });
  setCached(cacheKey, parsed);
  return parsed;
}

/**
 * Raw upvote rows with their timestamps, so analytics views can group
 * real upvotes over time instead of estimating.
 */
export async function fetchUpvoteEvents(productIds?: string[], forceFresh = false): Promise<UpvoteEvent[]> {
  try {
    return await fetchEventRows('upvotes', productIds, forceFresh);
  } catch {
    return [];
  }
}

/**
 * Raw outbound click rows with their timestamps. The table is created by
 * migration 042; before it runs the query fails and the chart shows no clicks.
 */
export async function fetchClickEvents(productIds?: string[], forceFresh = false): Promise<ClickEvent[]> {
  try {
    return await fetchEventRows('click_events', productIds, forceFresh);
  } catch {
    return [];
  }
}

export interface ViewEvent {
  productId: string;
  createdAt: number;
}

/**
 * Raw listing page view rows with their timestamps. Created by migration 056;
 * before it runs the query fails cleanly and returns an empty array.
 */
export async function fetchViewEvents(productIds?: string[], forceFresh = false): Promise<ViewEvent[]> {
  try {
    return await fetchEventRows('product_views', productIds, forceFresh);
  } catch {
    return [];
  }
}

/** Record a listing page visit atomically via RPC (no-op before migration 056 runs). */
export async function incrementProductViewsDirect(productId: string): Promise<number | null> {
  if (!productId || productId.startsWith('spn_')) return null;
  try {
    const { data, error } = await supabase.rpc('increment_product_views', {
      p_product_id: productId,
    });
    if (!error && typeof data === 'number') return data;
    return null;
  } catch {
    return null;
  }
}

/** Read lifetime listing views for a product (returns null before migration 056 runs). */
export async function fetchProductViewCount(productId: string): Promise<number | null> {
  if (!productId || productId.startsWith('spn_')) return null;
  try {
    const altId = productId.startsWith('prod-')
      ? productId.replace(/^prod-/, '')
      : `prod-${productId}`;
    const { data, error } = await supabase
      .from('products')
      .select('views')
      .or(`id.eq.${productId},id.eq.${altId}`)
      .limit(1)
      .maybeSingle();
    if (!error && data && typeof (data as { views?: number }).views === 'number') {
      return (data as { views: number }).views;
    }
    return null;
  } catch {
    return null;
  }
}

export interface ProductUpvoteStats {
  /** Cumulative upvotes per product (both raw and 'prod-' prefixed keys) */
  total: Map<string, number>;
  /** Upvotes cast per launch week: weekNumber -> productId -> count */
  byWeek: Record<number, Record<string, number>>;
  /** Upvotes cast per calendar month: 'YYYY-MM' -> productId -> count */
  byMonth: Record<string, Record<string, number>>;
}

interface SerializedUpvoteStats {
  total: [string, number][];
  byWeek: Record<number, Record<string, number>>;
  byMonth: Record<string, Record<string, number>>;
}

let cachedUpvoteStats: { data: ProductUpvoteStats; expiresAt: number } | null = null;

export function invalidateUpvoteStatsCache() {
  cachedUpvoteStats = null;
  invalidateCache('upvote_stats');
  invalidateCache('upvote_counts');
}

/**
 * Cumulative and per-week upvote stats derived from the `upvotes` table.
 * Weekly counts use the upvote's own `created_at`, so a product's weekly
 * ranking reflects only the votes it earned during that launch week.
 */
export async function getUpvoteStats(forceFresh = false): Promise<ProductUpvoteStats> {
  if (!forceFresh && cachedUpvoteStats && Date.now() < cachedUpvoteStats.expiresAt) {
    return cachedUpvoteStats.data;
  }
  if (!forceFresh) {
    const persisted = getCached<SerializedUpvoteStats>('upvote_stats', CACHE_TTL.UPVOTE_COUNTS);
    if (persisted) {
      const hydrated: ProductUpvoteStats = {
        total: new Map(persisted.total),
        byWeek: persisted.byWeek || {},
        byMonth: persisted.byMonth || {},
      };
      cachedUpvoteStats = { data: hydrated, expiresAt: Date.now() + CACHE_TTL.UPVOTE_COUNTS };
      return hydrated;
    }
  }
  const total = new Map<string, number>();
  const byWeek: Record<number, Record<string, number>> = {};
  const byMonth: Record<string, Record<string, number>> = {};
  const PAGE_SIZE = 1000;
  try {
    // Page through all rows so weekly counts stay correct past the default limit
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await supabase
        .from('upvotes')
        .select('product_id, created_at')
        .order('id', { ascending: true })
        .range(from, from + PAGE_SIZE - 1);
      if (error || !data || data.length === 0) break;

      for (const row of data as { product_id?: string; created_at?: string | null }[]) {
        const pid = row.product_id;
        if (!pid) continue;
        const alt = pid.startsWith('prod-') ? pid.replace(/^prod-/, '') : `prod-${pid}`;

        const totalCount = (total.get(pid) ?? 0) + 1;
        total.set(pid, totalCount);
        total.set(alt, totalCount);

        if (!row.created_at) continue;
        const ts = new Date(row.created_at).getTime();
        if (!Number.isFinite(ts)) continue;

        const week = getWeekNumber(ts);
        const weekMap = (byWeek[week] ??= {});
        const weekCount = (weekMap[pid] ?? 0) + 1;
        weekMap[pid] = weekCount;
        weekMap[alt] = weekCount;

        const month = getMonthKey(ts);
        const monthMap = (byMonth[month] ??= {});
        const monthCount = (monthMap[pid] ?? 0) + 1;
        monthMap[pid] = monthCount;
        monthMap[alt] = monthCount;
      }

      if (data.length < PAGE_SIZE) break;
    }
  } catch { }
  const result = { total, byWeek, byMonth };
  cachedUpvoteStats = { data: result, expiresAt: Date.now() + CACHE_TTL.UPVOTE_COUNTS };
  if (total.size > 0) {
    setCached<SerializedUpvoteStats>('upvote_stats', {
      total: Array.from(total.entries()),
      byWeek,
      byMonth,
    });
  }
  return result;
}

/**
 * Preserve existing DB counters (upvotes, clicks, dino_score) when
 * upserting product rows, so stale client state can never wipe real engagement
 * data. Uses max() because these counters only ever grow in the DB via their
 * RPC paths — decrements (un-upvotes) are applied directly by toggle_upvote.
 */
async function preserveExistingCounters(rows: Record<string, unknown>[]): Promise<void> {
  if (rows.length === 0) return;
  const ids = rows.map((r) => r.id as string).filter(Boolean);
  if (ids.length === 0) return;
  try {
    const { data, error } = await supabase
      .from('products')
      .select('id, upvotes, clicks, dino_score')
      .in('id', ids);
    if (error || !data) return;
    const existing = new Map<string, Record<string, unknown>>();
    for (const r of data) existing.set(r.id as string, r);
    for (const row of rows) {
      const cur = existing.get(row.id as string);
      if (!cur) continue;
      row.upvotes = Math.max((cur.upvotes as number) ?? 0, (row.upvotes as number) ?? 0);
      row.clicks = Math.max((cur.clicks as number) ?? 0, (row.clicks as number) ?? 0);
      row.dino_score = Math.max((cur.dino_score as number) ?? 0, (row.dino_score as number) ?? 0);
    }
  } catch { }
}

const GUEST_UPVOTES_KEY = 'topsaas_guest_upvotes';

/** Retrieve guest upvotes from localStorage */
export function getGuestUpvotes(): Set<string> {
  try {
    const raw = localStorage.getItem(GUEST_UPVOTES_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) {
      const set = new Set<string>();
      for (const id of arr) {
        if (typeof id === 'string') {
          set.add(id);
          if (id.startsWith('prod-')) {
            set.add(id.replace(/^prod-/, ''));
          } else {
            set.add(`prod-${id}`);
          }
        }
      }
      return set;
    }
  } catch { }
  return new Set();
}

/** Persist guest upvotes to localStorage */
export function saveGuestUpvotes(upvotes: Set<string>): void {
  try {
    const list = Array.from(upvotes);
    localStorage.setItem(GUEST_UPVOTES_KEY, JSON.stringify(list));
  } catch { }
}

/** Direct increment or decrement of product upvotes in Supabase (fallback or guest) */
export async function incrementProductUpvotesDirect(productId: string, delta: number): Promise<boolean> {
  try {
    const { error: rpcError } = await supabase.rpc('increment_product_upvotes', {
      p_product_id: productId,
      p_delta: delta
    });
    if (!rpcError) return true;

    // Fallback: fetch current upvotes and update directly
    const { data: current } = await supabase
      .from('products')
      .select('id, upvotes')
      .or(`id.eq.${productId},id.eq.prod-${productId}`)
      .limit(1)
      .maybeSingle();

    if (current) {
      const nextCount = Math.max(0, (current.upvotes ?? 0) + delta);
      const { error: updateError } = await supabase
        .from('products')
        .update({ upvotes: nextCount, updated_at: Date.now() })
        .eq('id', current.id);
      return !updateError;
    }
    return false;
  } catch {
    return false;
  }
}

/** Direct atomic increment of product outbound clicks in Supabase */
export async function incrementProductClicksDirect(productId: string): Promise<number | null> {
  try {
    const { data, error } = await supabase.rpc('increment_product_clicks', {
      p_product_id: productId,
    });
    if (!error && typeof data === 'number') {
      return data;
    }

    // Graceful fallback: update table directly if RPC not yet applied in remote database
    const { data: current } = await supabase
      .from('products')
      .select('id, clicks')
      .or(`id.eq.${productId},id.eq.prod-${productId}`)
      .limit(1)
      .maybeSingle();

    if (current) {
      const nextClicks = (current.clicks || 0) + 1;
      await supabase
        .from('products')
        .update({ clicks: nextClicks, updated_at: Date.now() })
        .eq('id', current.id);
      return nextClicks;
    }
    return null;
  } catch {
    return null;
  }
}

// ── Comments (with Caching & DB Sync) ──

const COMMENTS_CACHE_KEY = 'topsaas_comments_cache_v2';
const COMMENTS_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes cache validity

let commentsMemoryCache: { timestamp: number; data: Comment[] } | null = null;

function getStoredCommentsCache(): { timestamp: number; data: Comment[] } | null {
  if (commentsMemoryCache) return commentsMemoryCache;
  try {
    const raw = localStorage.getItem(COMMENTS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.data)) {
      commentsMemoryCache = parsed;
      return parsed;
    }
  } catch { }
  return null;
}

function persistCommentsCache(comments: Comment[]): void {
  const cacheObj = { timestamp: Date.now(), data: comments };
  commentsMemoryCache = cacheObj;
  try {
    localStorage.setItem(COMMENTS_CACHE_KEY, JSON.stringify(cacheObj));
  } catch { }
}

/** Get currently cached comments synchronously without network roundtrip */
export function getCachedCommentsSync(): Comment[] {
  const cache = getStoredCommentsCache();
  return cache ? cache.data : [];
}

/** Load comments from cache if fresh, otherwise fetch from Supabase and update cache */
export async function fetchComments(forceFresh = false): Promise<Comment[]> {
  const cache = getStoredCommentsCache();
  const isFresh = cache && Date.now() - cache.timestamp < COMMENTS_CACHE_TTL_MS;

  if (!forceFresh && isFresh && cache.data.length > 0) {
    return cache.data;
  }

  try {
    const { data, error } = await supabase
      .from('comments')
      .select('id, product_id, user_name, user_avatar, content, created_at')
      .order('created_at', { ascending: true });

    if (error || !data) {
      // Fallback to cache if network fails
      return cache ? cache.data : [];
    }

    const mapped: Comment[] = (data || []).map((row) => ({
      id: row.id as string,
      productId: row.product_id as string,
      userName: row.user_name as string,
      userAvatar: (row.user_avatar as string) || undefined,
      content: row.content as string,
      createdAt: Number(row.created_at) || Date.now(),
    }));

    // Merge remote comments with any local/cached comments
    const localComments = cache ? cache.data : [];
    const merged = [...mapped];
    for (const loc of localComments) {
      if (!merged.some((m) => m.id === loc.id)) {
        merged.push(loc);
      }
    }

    persistCommentsCache(merged);
    return merged;
  } catch {
    return cache ? cache.data : [];
  }
}

/** Post a comment; saves to Supabase and immediately updates local cache */
export async function addComment(input: {
  productId: string;
  userName: string;
  userEmail?: string;
  userAvatar?: string;
  content: string;
}): Promise<Comment | null> {
  const now = Date.now();

  // Try inserting with user_avatar first
  let payload: Record<string, unknown> = {
    product_id: input.productId,
    user_name: input.userName,
    user_email: input.userEmail || null,
    user_avatar: input.userAvatar || null,
    content: input.content,
    created_at: now,
  };

  let { data, error } = await supabase
    .from('comments')
    .insert(payload)
    .select()
    .single();

  // If column doesn't exist yet in Supabase schema, fall back without user_avatar
  if (error && (error.message?.includes('user_avatar') || error.code === 'PGRST204')) {
    payload = {
      product_id: input.productId,
      user_name: input.userName,
      user_email: input.userEmail || null,
      content: input.content,
      created_at: now,
    };
    const retry = await supabase
      .from('comments')
      .insert(payload)
      .select()
      .single();
    data = retry.data;
    error = retry.error;
  }

  const savedComment: Comment = data
    ? {
      id: data.id as string,
      productId: data.product_id as string,
      userName: data.user_name as string,
      userEmail: (data.user_email as string) || undefined,
      userAvatar: (data.user_avatar as string) || input.userAvatar || undefined,
      content: data.content as string,
      createdAt: Number(data.created_at) || now,
    }
    : {
      id: `local-${now}-${Math.random().toString(36).slice(2, 7)}`,
      productId: input.productId,
      userName: input.userName,
      userEmail: input.userEmail,
      userAvatar: input.userAvatar,
      content: input.content,
      createdAt: now,
    };

  // Update memory and localStorage cache immediately
  const existing = getStoredCommentsCache()?.data || [];
  const updatedList = [...existing.filter((c) => c.id !== savedComment.id), savedComment];
  persistCommentsCache(updatedList);

  if (error && !data) {
    console.warn('Could not persist comment to Supabase, stored locally in cache', error);
  }

  return savedComment;
}

// ── Admin ──

/** Check if current user is admin or moderator */
export async function checkIsAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_admin');
  if (error) return false;
  return data as boolean;
}

// ── Debounced sync ──

let productsSyncTimeout: ReturnType<typeof setTimeout> | null = null;

/** Debounced full sync of products to Supabase */
export function debouncedSyncProducts(products: Product[]): void {
  if (productsSyncTimeout) clearTimeout(productsSyncTimeout);
  productsSyncTimeout = setTimeout(() => {
    saveAllProducts(products).catch(() => { });
  }, 2000);
}

// ── Global Featured Spot Settings ──

export interface FeaturedProductConfig {
  productId: string | null;
  productIds: string[];
  positions: Record<string, number>;
  expiresAt: number | null;
  position?: number;
}

export const FEATURED_POSITION_KEY = 'featured_position';
export const LOCAL_FEATURED_POSITION_KEY = 'topsaas_featured_position';
export const FEATURED_PRODUCTS_KEY = 'featured_product_ids';
export const LOCAL_FEATURED_PRODUCTS_KEY = 'topsaas_featured_product_ids';
export const FEATURED_POSITIONS_MAP_KEY = 'featured_product_positions';
export const LOCAL_FEATURED_POSITIONS_MAP_KEY = 'topsaas_featured_product_positions';
export const SPONSOR_ORDER_KEY = 'sponsor_order_ids';
export const LOCAL_SPONSOR_ORDER_KEY = 'topsaas_sponsor_order_ids';

/** Get custom display order of active sponsors on the sidebar rails */
export async function getSponsorOrder(): Promise<string[]> {
  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', SPONSOR_ORDER_KEY)
      .maybeSingle();

    if (!error && data && data.value) {
      const parsed = JSON.parse(data.value);
      if (Array.isArray(parsed)) {
        const ids = parsed.filter((id): id is string => typeof id === 'string');
        try {
          localStorage.setItem(LOCAL_SPONSOR_ORDER_KEY, JSON.stringify(ids));
        } catch { }
        return ids;
      }
    }
  } catch { }

  try {
    const local = localStorage.getItem(LOCAL_SPONSOR_ORDER_KEY);
    if (local) {
      const parsed = JSON.parse(local);
      if (Array.isArray(parsed)) return parsed.filter((id): id is string => typeof id === 'string');
    }
  } catch { }

  return [];
}

/** Save custom display order of active sponsors to Supabase site_settings & localStorage */
export async function setSponsorOrder(ids: string[]): Promise<void> {
  const clean = ids.filter((id): id is string => typeof id === 'string');
  try {
    localStorage.setItem(LOCAL_SPONSOR_ORDER_KEY, JSON.stringify(clean));
  } catch { }

  try {
    await supabase.from('site_settings').upsert({
      key: SPONSOR_ORDER_KEY,
      value: JSON.stringify(clean),
      description: 'Ordered array of sponsor IDs for sidebar sponsor rails',
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('setSponsorOrder note:', err);
  }
}

/** Sort sponsors by custom order array (unlisted sponsors follow in first-come-first-served chronological order) */
export function sortSponsorsByOrder<T extends { id: string; createdAt?: number; startedAt?: number }>(
  list: T[],
  orderIds: string[]
): T[] {
  const orderMap = new Map((orderIds || []).map((id, idx) => [id, idx]));
  return [...list].sort((a, b) => {
    const idxA = orderMap.get(a.id);
    const idxB = orderMap.get(b.id);
    if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
    if (idxA !== undefined) return -1;
    if (idxB !== undefined) return 1;
    const timeA = a.createdAt ?? a.startedAt ?? 0;
    const timeB = b.createdAt ?? b.startedAt ?? 0;
    return timeA - timeB;
  });
}

/** Get whether a custom position is set for the featured card in the listing (default: 0 = top above #1) */
export async function getFeaturedPosition(): Promise<number> {
  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', FEATURED_POSITION_KEY)
      .maybeSingle();

    if (!error && data && data.value !== undefined && data.value !== null) {
      const parsed = parseInt(data.value, 10);
      if (!isNaN(parsed) && parsed >= 0) {
        try {
          localStorage.setItem(LOCAL_FEATURED_POSITION_KEY, parsed.toString());
        } catch { }
        return parsed;
      }
    }
  } catch { }

  try {
    const local = localStorage.getItem(LOCAL_FEATURED_POSITION_KEY);
    if (local !== null) {
      const parsed = parseInt(local, 10);
      if (!isNaN(parsed) && parsed >= 0) return parsed;
    }
  } catch { }

  return 0; // Default: 0 (top, above rank 1)
}

/** Set position for the featured card in the directory listing */
export async function setFeaturedPosition(position: number): Promise<void> {
  const pos = Math.max(0, position);
  invalidateCache('featured_config');
  try {
    localStorage.setItem(LOCAL_FEATURED_POSITION_KEY, pos.toString());
  } catch { }

  try {
    await supabase.from('site_settings').upsert({
      key: FEATURED_POSITION_KEY,
      value: pos.toString(),
      description: 'Position index of the featured spotlight card in the listing (0 = top, N = after rank N)',
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('setFeaturedPosition note:', err);
  }
}

/** Get global featured product from Supabase (with fallback to cache & localStorage) */
export async function getGlobalFeaturedProduct(forceFresh = false): Promise<FeaturedProductConfig> {
  if (!forceFresh) {
    const cached = getCached<FeaturedProductConfig>('featured_config', CACHE_TTL.FEATURED);
    if (cached) return cached;
  }

  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('key, value')
      .in('key', [
        'featured_product_id',
        'featured_product',
        'featured_expires_at',
        'featured_expiry',
        FEATURED_POSITION_KEY,
        FEATURED_PRODUCTS_KEY,
        'featured_products',
        FEATURED_POSITIONS_MAP_KEY,
      ]);

    if (!error && data && data.length > 0) {
      const idRow = data.find((r) => r.key === 'featured_product_id') || data.find((r) => r.key === 'featured_product');
      const expRow = data.find((r) => r.key === 'featured_expires_at') || data.find((r) => r.key === 'featured_expiry');
      const posRow = data.find((r) => r.key === FEATURED_POSITION_KEY);
      const idsRow = data.find((r) => r.key === FEATURED_PRODUCTS_KEY) || data.find((r) => r.key === 'featured_products');
      const positionsRow = data.find((r) => r.key === FEATURED_POSITIONS_MAP_KEY);

      const rawVal = idRow?.value;
      const parsedExp = expRow?.value ? parseInt(expRow.value, 10) : NaN;
      const expiresAt = Number.isFinite(parsedExp) && parsedExp > 0 ? parsedExp : null;
      const posVal = posRow?.value ? parseInt(posRow.value, 10) : 0;
      const position = !isNaN(posVal) && posVal >= 0 ? posVal : 0;

      let productIds: string[] = [];
      if (idsRow?.value) {
        try {
          const parsed = JSON.parse(idsRow.value);
          if (Array.isArray(parsed)) {
            productIds = parsed.filter((id) => typeof id === 'string' && id.trim().length > 0);
          }
        } catch { }
      }

      let positions: Record<string, number> = {};
      if (positionsRow?.value) {
        try {
          const parsed = JSON.parse(positionsRow.value);
          if (parsed && typeof parsed === 'object') {
            positions = parsed;
          }
        } catch { }
      }

      if (posRow?.value) {
        try { localStorage.setItem(LOCAL_FEATURED_POSITION_KEY, position.toString()); } catch { }
      }
      if (idsRow?.value) {
        try { localStorage.setItem(LOCAL_FEATURED_PRODUCTS_KEY, JSON.stringify(productIds)); } catch { }
      }
      if (positionsRow?.value) {
        try { localStorage.setItem(LOCAL_FEATURED_POSITIONS_MAP_KEY, JSON.stringify(positions)); } catch { }
      }

      if (rawVal === 'empty' || rawVal === '') {
        return { productId: 'empty', productIds: [], positions, expiresAt: null, position };
      }
      if (rawVal === 'default' || !rawVal) {
        if (productIds.length > 0) {
          return { productId: productIds[0], productIds, positions, expiresAt: null, position };
        }
        return { productId: null, productIds: [], positions, expiresAt: null, position };
      }

      // If expired, clear it
      if (expiresAt && expiresAt < Date.now()) {
        return { productId: null, productIds: [], positions, expiresAt: null, position };
      }

      if (productIds.length === 0 && rawVal) {
        productIds = [rawVal];
      }

      return { productId: rawVal, productIds, positions, expiresAt, position };
    }
  } catch { }

  // Fallback to local storage
  try {
    const localId = localStorage.getItem('topsaas_featured_product');
    const localExp = localStorage.getItem('topsaas_featured_expiry');
    const localPos = localStorage.getItem(LOCAL_FEATURED_POSITION_KEY);
    const localIdsRaw = localStorage.getItem(LOCAL_FEATURED_PRODUCTS_KEY);
    const localPositionsRaw = localStorage.getItem(LOCAL_FEATURED_POSITIONS_MAP_KEY);
    const exp = localExp ? parseInt(localExp, 10) : null;
    const pos = localPos ? parseInt(localPos, 10) : 0;
    const position = !isNaN(pos) && pos >= 0 ? pos : 0;

    let productIds: string[] = [];
    if (localIdsRaw) {
      try {
        const parsed = JSON.parse(localIdsRaw);
        if (Array.isArray(parsed)) {
          productIds = parsed.filter((id) => typeof id === 'string' && id.trim().length > 0);
        }
      } catch { }
    }

    let positions: Record<string, number> = {};
    if (localPositionsRaw) {
      try {
        const parsed = JSON.parse(localPositionsRaw);
        if (parsed && typeof parsed === 'object') {
          positions = parsed;
        }
      } catch { }
    }

    if (localId === 'empty' || localId === '') {
      return { productId: 'empty', productIds: [], positions, expiresAt: null, position };
    }
    if (localId === 'default' || !localId) {
      if (productIds.length > 0) {
        return { productId: productIds[0], productIds, positions, expiresAt: null, position };
      }
      return { productId: null, productIds: [], positions, expiresAt: null, position };
    }

    if (exp && exp < Date.now()) {
      localStorage.removeItem('topsaas_featured_product');
      localStorage.removeItem('topsaas_featured_expiry');
      return { productId: null, productIds: [], positions, expiresAt: null, position };
    }

    if (productIds.length === 0 && localId) {
      productIds = [localId];
    }

    return { productId: localId, productIds, positions, expiresAt: exp, position };
  } catch {
    return { productId: null, productIds: [], positions: {}, expiresAt: null, position: 0 };
  }
}

/** Set global featured products (multiple) in Supabase and localStorage */
export async function setGlobalFeaturedProducts(
  productIds: string[],
  mode: 'active' | 'default' | 'empty' = 'active',
  positions?: Record<string, number>
): Promise<void> {
  invalidateCache('featured_config');
  const normalizedIds = Array.from(new Set(productIds.filter(Boolean)));
  const primaryId = normalizedIds.length > 0
    ? normalizedIds[0]
    : (mode === 'empty' ? 'empty' : 'default');

  // 1. Sync to local storage (always clear any stale expiry when admin sets featured products)
  try {
    localStorage.setItem(LOCAL_FEATURED_PRODUCTS_KEY, JSON.stringify(normalizedIds));
    localStorage.removeItem('topsaas_featured_expiry');
    if (positions) {
      localStorage.setItem(LOCAL_FEATURED_POSITIONS_MAP_KEY, JSON.stringify(positions));
    }
    if (primaryId === 'default') {
      localStorage.removeItem('topsaas_featured_product');
    } else {
      localStorage.setItem('topsaas_featured_product', primaryId);
    }
  } catch { }

  // 2. Sync to Supabase site_settings (reset stale featured_expires_at to 0 so new picks persist)
  try {
    const nowIso = new Date().toISOString();
    const upserts: Array<{ key: string; value: string; description?: string; updated_at?: string }> = [
      { key: FEATURED_PRODUCTS_KEY, value: JSON.stringify(normalizedIds), description: 'List of featured product IDs in priority order', updated_at: nowIso },
      { key: 'featured_product_id', value: primaryId, description: 'Primary featured product ID or default/empty', updated_at: nowIso },
      { key: 'featured_expires_at', value: '0', description: 'Featured product expiry timestamp (0 = no expiry)', updated_at: nowIso },
    ];
    if (positions) {
      upserts.push({
        key: FEATURED_POSITIONS_MAP_KEY,
        value: JSON.stringify(positions),
        description: 'Per-product listing position map for featured cards',
        updated_at: nowIso,
      });
    }
    const { error } = await supabase.from('site_settings').upsert(upserts);
    if (error) {
      console.warn('setGlobalFeaturedProducts upsert error:', error.message || error);
    }
  } catch (err) {
    console.warn('setGlobalFeaturedProducts error:', err);
  }
}

/** Set per-product listing position for a featured product */
export async function setProductFeaturedPosition(
  productId: string,
  position: number
): Promise<Record<string, number>> {
  let positions: Record<string, number> = {};
  try {
    const raw = localStorage.getItem(LOCAL_FEATURED_POSITIONS_MAP_KEY);
    if (raw) positions = JSON.parse(raw);
  } catch { }
  positions[productId] = Math.max(0, position);
  try {
    localStorage.setItem(LOCAL_FEATURED_POSITIONS_MAP_KEY, JSON.stringify(positions));
    await supabase.from('site_settings').upsert({
      key: FEATURED_POSITIONS_MAP_KEY,
      value: JSON.stringify(positions),
      description: 'Per-product listing position for featured cards',
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('setProductFeaturedPosition note:', err);
  }
  return positions;
}

/** Set global featured product in Supabase and localStorage */
export async function setGlobalFeaturedProduct(
  productId: string | null,
  durationDays: number = 30
): Promise<void> {
  invalidateCache('featured_config');
  const normalizedId = (!productId || productId === 'default')
    ? 'default'
    : (productId === 'empty' || productId === '')
      ? 'empty'
      : productId;

  const isCustomProduct = normalizedId !== 'default' && normalizedId !== 'empty';
  const expiresAt = isCustomProduct ? Date.now() + durationDays * 86400000 : 0;
  const productIds = isCustomProduct ? [normalizedId] : [];

  // 1. Sync to local storage
  try {
    localStorage.setItem(LOCAL_FEATURED_PRODUCTS_KEY, JSON.stringify(productIds));
    if (normalizedId === 'default') {
      localStorage.removeItem('topsaas_featured_product');
      localStorage.removeItem('topsaas_featured_expiry');
    } else {
      localStorage.setItem('topsaas_featured_product', normalizedId);
      localStorage.setItem('topsaas_featured_expiry', expiresAt.toString());
    }
  } catch { }

  // 2. Sync to Supabase site_settings
  try {
    await supabase.from('site_settings').upsert([
      { key: FEATURED_PRODUCTS_KEY, value: JSON.stringify(productIds), description: 'List of featured product IDs' },
      { key: 'featured_product_id', value: normalizedId },
      { key: 'featured_expires_at', value: expiresAt.toString() },
    ]);
  } catch { }
}

// ── Dedicated SaaS Ideas Featured Product ──

export const LOCAL_SAAS_IDEAS_FEATURED_PRODUCT_KEY = 'topsaas_saas_ideas_featured_product';
export const LOCAL_SAAS_IDEAS_FEATURED_EXPIRY_KEY = 'topsaas_saas_ideas_featured_expiry';

export interface SaaSIdeasFeaturedConfig {
  productId: string | null;
  expiresAt: number | null;
}

/** Get dedicated SaaS Ideas featured product from Supabase or localStorage */
export async function getSaaSIdeasFeaturedConfig(forceFresh = false): Promise<SaaSIdeasFeaturedConfig> {
  if (!forceFresh) {
    const cached = getCached<SaaSIdeasFeaturedConfig>('saas_ideas_featured_config', CACHE_TTL.FEATURED);
    if (cached) return cached;
  }

  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('key, value')
      .in('key', ['saas_ideas_featured_product', 'saas_ideas_featured_expiry']);

    if (!error && data && data.length > 0) {
      const idRow = data.find((r) => r.key === 'saas_ideas_featured_product');
      const expRow = data.find((r) => r.key === 'saas_ideas_featured_expiry');

      const rawId = idRow?.value?.trim() || null;
      const productId = rawId && rawId !== 'default' && rawId !== 'empty' ? rawId : (rawId === 'empty' ? 'empty' : null);
      const expiresAt = expRow?.value ? parseInt(expRow.value, 10) : null;

      if (productId) {
        try { localStorage.setItem(LOCAL_SAAS_IDEAS_FEATURED_PRODUCT_KEY, productId); } catch {}
      } else {
        try { localStorage.removeItem(LOCAL_SAAS_IDEAS_FEATURED_PRODUCT_KEY); } catch {}
      }
      if (expiresAt) {
        try { localStorage.setItem(LOCAL_SAAS_IDEAS_FEATURED_EXPIRY_KEY, expiresAt.toString()); } catch {}
      } else {
        try { localStorage.removeItem(LOCAL_SAAS_IDEAS_FEATURED_EXPIRY_KEY); } catch {}
      }

      const result: SaaSIdeasFeaturedConfig = { productId, expiresAt };
      setCached('saas_ideas_featured_config', result);
      return result;
    }
  } catch (err) {
    console.debug('getSaaSIdeasFeaturedConfig note:', err);
  }

  // Fallback to local storage
  try {
    const rawId = localStorage.getItem(LOCAL_SAAS_IDEAS_FEATURED_PRODUCT_KEY);
    const rawExp = localStorage.getItem(LOCAL_SAAS_IDEAS_FEATURED_EXPIRY_KEY);
    const expiresAt = rawExp ? parseInt(rawExp, 10) : null;

    if (expiresAt && Date.now() > expiresAt) {
      localStorage.removeItem(LOCAL_SAAS_IDEAS_FEATURED_PRODUCT_KEY);
      localStorage.removeItem(LOCAL_SAAS_IDEAS_FEATURED_EXPIRY_KEY);
      return { productId: null, expiresAt: null };
    }

    const productId = rawId && rawId !== 'default' && rawId !== 'empty' ? rawId : (rawId === 'empty' ? 'empty' : null);
    return { productId, expiresAt };
  } catch {
    return { productId: null, expiresAt: null };
  }
}

/** Set dedicated SaaS Ideas featured product in Supabase and localStorage */
export async function setSaaSIdeasFeaturedProduct(
  productId: string | null,
  durationDays: number = 30
): Promise<void> {
  const normalizedId = (!productId || productId === 'default')
    ? 'default'
    : (productId === 'empty' || productId === '')
      ? 'empty'
      : productId;

  const isCustomProduct = normalizedId !== 'default' && normalizedId !== 'empty';
  const expiresAt = isCustomProduct ? Date.now() + durationDays * 86400000 : 0;

  try {
    if (normalizedId === 'default' || !isCustomProduct) {
      localStorage.removeItem(LOCAL_SAAS_IDEAS_FEATURED_PRODUCT_KEY);
      localStorage.removeItem(LOCAL_SAAS_IDEAS_FEATURED_EXPIRY_KEY);
    } else {
      localStorage.setItem(LOCAL_SAAS_IDEAS_FEATURED_PRODUCT_KEY, normalizedId);
      localStorage.setItem(LOCAL_SAAS_IDEAS_FEATURED_EXPIRY_KEY, expiresAt.toString());
    }
  } catch { }

  try {
    await supabase.from('site_settings').upsert([
      { key: 'saas_ideas_featured_product', value: normalizedId, description: 'Dedicated featured product for SaaS Ideas feed' },
      { key: 'saas_ideas_featured_expiry', value: expiresAt.toString(), description: 'Expiry timestamp for SaaS Ideas featured spot' },
    ]);
    invalidateCache('saas_ideas_featured_config');
  } catch (err) {
    console.warn('setSaaSIdeasFeaturedProduct error:', err);
  }
}

// ── Global Sponsor Rails Enabled Toggle ──

export const SPONSOR_RAILS_ENABLED_KEY = 'sponsor_rails_enabled';
export const LOCAL_SPONSOR_RAILS_KEY = 'topsaas_sponsor_rails_enabled';

/** Get whether homepage side sponsor rails are enabled (default: false) */
export async function getSponsorRailsEnabled(forceFresh = false): Promise<boolean> {
  if (!forceFresh) {
    const cached = getCached<boolean>('sponsor_rails_enabled', CACHE_TTL.SPONSOR_RAILS);
    if (cached !== null) return cached;
  }
  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', SPONSOR_RAILS_ENABLED_KEY)
      .maybeSingle();

    if (!error && data && data.value !== undefined && data.value !== null) {
      const isEnabled = data.value === 'true';
      try {
        localStorage.setItem(LOCAL_SPONSOR_RAILS_KEY, isEnabled ? 'true' : 'false');
      } catch { }
      setCached('sponsor_rails_enabled', isEnabled);
      return isEnabled;
    }
  } catch { }

  try {
    const local = localStorage.getItem(LOCAL_SPONSOR_RAILS_KEY);
    if (local !== null) {
      return local === 'true';
    }
  } catch { }

  return false; // Default OFF so it never flashes open ad spots when disabled
}

/** Set whether homepage side sponsor rails are enabled */
export async function setSponsorRailsEnabled(enabled: boolean): Promise<void> {
  invalidateCache('sponsor_rails_enabled');
  try {
    localStorage.setItem(LOCAL_SPONSOR_RAILS_KEY, enabled ? 'true' : 'false');
  } catch { }

  try {
    await supabase.from('site_settings').upsert({
      key: SPONSOR_RAILS_ENABLED_KEY,
      value: enabled ? 'true' : 'false',
      description: 'Master toggle to enable or disable homepage side sponsor rails',
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('setSponsorRailsEnabled note:', err);
  }
}

// ── Global Sponsor Settings (Persisted via site_settings) ──

export interface ActiveSponsorConfig {
  productId: string;
  tier: 'trial' | 'paid' | '1mo' | '3mo' | '1yr' | 'none';
  startedAt: number;
  expiresAt: number;
  contactEmail?: string;
  clicks?: number;
  ended?: boolean;
  isPaused?: boolean;
  pausedRemainingMs?: number;
}

export const ACTIVE_SPONSORS_KEY = 'active_sponsors_v1';
export const LOCAL_SPONSORS_KEY = 'topsaas_active_sponsors_v1';

/** Fetch active sponsors from Supabase site_settings, falling back to localStorage */
export async function getActiveSponsors(forceFresh = false): Promise<ActiveSponsorConfig[]> {
  if (!forceFresh) {
    const cached = getCached<ActiveSponsorConfig[]>('active_sponsors', CACHE_TTL.SPONSORS);
    if (cached) return cached;
  }
  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', ACTIVE_SPONSORS_KEY)
      .maybeSingle();

    if (!error && data && data.value) {
      const parsed = JSON.parse(data.value) as ActiveSponsorConfig[];
      if (Array.isArray(parsed)) {
        try {
          localStorage.setItem(LOCAL_SPONSORS_KEY, JSON.stringify(parsed));
        } catch { }
        setCached('active_sponsors', parsed);
        return parsed;
      }
    }
  } catch (err) {
    console.warn('getActiveSponsors note:', err);
  }

  // Fallback to local storage
  try {
    const raw = localStorage.getItem(LOCAL_SPONSORS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch { }

  return [];
}

/** Save active sponsors list to Supabase site_settings and localStorage */
export async function saveActiveSponsors(sponsors: ActiveSponsorConfig[]): Promise<void> {
  // Sync to local storage first for instant responsiveness
  try {
    localStorage.setItem(LOCAL_SPONSORS_KEY, JSON.stringify(sponsors));
  } catch { }

  invalidateCache('active_sponsors');
  invalidateCache('products_list');
  // Sync to Supabase site_settings
  try {
    await supabase.from('site_settings').upsert({
      key: ACTIVE_SPONSORS_KEY,
      value: JSON.stringify(sponsors),
      description: 'Active and tracked sponsors',
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('saveActiveSponsors note:', err);
  }
}

/** Update or add a sponsor configuration into site_settings */
export async function recordSponsorUpdate(config: ActiveSponsorConfig): Promise<ActiveSponsorConfig[]> {
  const current = await getActiveSponsors();
  const index = current.findIndex(
    (s) => s.productId === config.productId ||
      s.productId === `prod-${config.productId}` ||
      `prod-${s.productId}` === config.productId
  );

  let next: ActiveSponsorConfig[];
  if (index >= 0) {
    next = [...current];
    next[index] = {
      ...next[index],
      ...config,
      ended: false,
    };
  } else {
    next = [config, ...current];
  }

  await saveActiveSponsors(next);
  return next;
}

/** Remove or end a sponsor configuration in site_settings */
export async function recordSponsorEnd(productId: string): Promise<ActiveSponsorConfig[]> {
  const current = await getActiveSponsors();
  const cleanId = (id: string) => id.replace(/^prod-/, '');
  const targetClean = cleanId(productId);
  const next = current.filter((s) => cleanId(s.productId) !== targetClean);
  await saveActiveSponsors(next);
  return next;
}

/** Toggle pause/resume on a sponsor configuration in site_settings */
export async function recordSponsorPauseToggle(productId: string): Promise<{ sponsors: ActiveSponsorConfig[]; updatedProduct?: Partial<Product> }> {
  const current = await getActiveSponsors();
  const cleanId = (id: string) => id.replace(/^prod-/, '');
  const targetClean = cleanId(productId);
  const now = Date.now();
  let updatedPartial: Partial<Product> = {};

  const next = current.map((s) => {
    if (cleanId(s.productId) === targetClean) {
      if (s.isPaused) {
        // Resume sponsor placement
        const remaining = s.pausedRemainingMs && s.pausedRemainingMs > 0 ? s.pausedRemainingMs : 7 * 86400 * 1000;
        const newExpiresAt = now + remaining;
        updatedPartial = {
          isSponsored: true,
          isSponsorPaused: false,
          sponsorStartedAt: now,
          sponsorExpiresAt: newExpiresAt,
          sponsorPausedRemainingMs: undefined,
        };
        return {
          ...s,
          isPaused: false,
          expiresAt: newExpiresAt,
          pausedRemainingMs: undefined,
        };
      } else {
        // Pause sponsor placement
        const remaining = Math.max(0, s.expiresAt - now);
        updatedPartial = {
          isSponsored: false,
          isSponsorPaused: true,
          sponsorPausedRemainingMs: remaining,
        };
        return {
          ...s,
          isPaused: true,
          pausedRemainingMs: remaining,
        };
      }
    }
    return s;
  });

  await saveActiveSponsors(next);
  return { sponsors: next, updatedProduct: updatedPartial };
}

/** Merge active sponsors configs into loaded products */
export function mergeSponsorsIntoProducts(products: Product[], sponsors: ActiveSponsorConfig[]): Product[] {
  const now = Date.now();
  const sponsorMap = new Map<string, ActiveSponsorConfig>();
  for (const s of sponsors || []) {
    if (s.ended) continue;
    // Skip if not paused and already expired
    if (!s.isPaused && s.expiresAt && s.expiresAt <= now) continue;
    sponsorMap.set(s.productId, s);
    if (!s.productId.startsWith('prod-')) {
      sponsorMap.set(`prod-${s.productId}`, s);
    } else {
      sponsorMap.set(s.productId.replace(/^prod-/, ''), s);
    }
  }

  return products.map((p) => {
    const s = sponsorMap.get(p.id);
    if (s) {
      const isLive = !s.isPaused && s.expiresAt > now;
      return {
        ...p,
        isSponsored: isLive,
        isSponsorPaused: Boolean(s.isPaused),
        sponsorPausedRemainingMs: s.pausedRemainingMs,
        sponsorTier: s.tier,
        sponsorStartedAt: s.startedAt,
        sponsorExpiresAt: s.expiresAt,
        sponsorContactEmail: s.contactEmail || p.sponsorContactEmail,
        sponsorClicks: s.clicks !== undefined ? s.clicks : (p.sponsorClicks || 0),
        autoRelaunch: p.autoRelaunch,
      };
    }

    // If the product is already marked sponsored in DB and has not expired, preserve it
    if (p.isSponsored && (!p.sponsorExpiresAt || p.sponsorExpiresAt > now)) {
      return p;
    }

    // Not in active sponsors list — ensure sponsor flags are completely cleared
    return {
      ...p,
      isSponsored: false,
      isSponsorPaused: false,
      sponsorPausedRemainingMs: undefined,
      sponsorTier: undefined,
      sponsorStartedAt: undefined,
      sponsorExpiresAt: undefined,
    };
  });
}

/** Helper to set or remove sponsorship on a product with automatic cloud sync */
export async function setProductSponsorship(
  product: Product,
  isSponsored: boolean,
  tier: 'trial' | 'paid' | '1mo' | '3mo' | '1yr' | 'none' = '1mo',
  durationDays: number = 30,
  email?: string
): Promise<Product> {
  const now = Date.now();
  const expiresAt = now + durationDays * 86400 * 1000;

  if (isSponsored) {
    await recordSponsorUpdate({
      productId: product.id,
      tier,
      startedAt: now,
      expiresAt,
      contactEmail: email || product.sponsorContactEmail,
      clicks: product.sponsorClicks || 0,
      ended: false,
    });
  } else {
    await recordSponsorEnd(product.id);
  }

  return {
    ...product,
    isSponsored,
    sponsorTier: isSponsored ? tier : product.sponsorTier,
    sponsorStartedAt: isSponsored ? now : product.sponsorStartedAt,
    sponsorExpiresAt: isSponsored ? expiresAt : (now - 1000),
    sponsorContactEmail: email || product.sponsorContactEmail,
    autoRelaunch: product.autoRelaunch,
  };
}

// ── Sponsors (dedicated table) ──

const SPONSOR_COLUMNS = [
  'id',
  'product_id',
  'name',
  'tagline',
  'url',
  'logo_url',
  'category',
  'contact_email',
  'tier',
  'status',
  'started_at',
  'expires_at',
  'paused_remaining_ms',
  'clicks',
  'source',
  'whop_payment_id',
  'plan_type',
  'created_at',
  'updated_at',
].join(',');

/** Map a Supabase sponsors row to our Sponsor type */
export const mapDbSponsor = (row: Record<string, unknown>): Sponsor => ({
  id: row.id as string,
  productId: (row.product_id as string) || undefined,
  name: (row.name as string) || 'Sponsor',
  tagline: (row.tagline as string) || '',
  url: (row.url as string) || '',
  logoUrl: (row.logo_url as string) || undefined,
  category: ((row.category as Category) || 'SaaS') as Category,
  contactEmail: (row.contact_email as string) || undefined,
  tier: ((row.tier as Sponsor['tier']) || 'paid') as Sponsor['tier'],
  status: ((row.status as Sponsor['status']) || 'active') as Sponsor['status'],
  startedAt: Number(row.started_at) || Date.now(),
  expiresAt: Number(row.expires_at) || Date.now(),
  pausedRemainingMs: row.paused_remaining_ms != null ? Number(row.paused_remaining_ms) : undefined,
  clicks: Number(row.clicks) || 0,
  impressions: row.impressions != null ? Number(row.impressions) : undefined,
  source: ((row.source as Sponsor['source']) || 'admin_grant') as Sponsor['source'],
  whopPaymentId: (row.whop_payment_id as string) || undefined,
  planType: (row.plan_type as string) || undefined,
  createdAt: Number(row.created_at) || Date.now(),
  updatedAt: Number(row.updated_at) || Date.now(),
});

/** Map a Sponsor to Supabase insert/update format */
export const toDbSponsor = (sponsor: Sponsor) => ({
  id: sponsor.id,
  product_id: sponsor.productId || null,
  name: sponsor.name,
  tagline: sponsor.tagline || '',
  url: sponsor.url,
  logo_url: sponsor.logoUrl || null,
  category: sponsor.category || 'SaaS',
  contact_email: sponsor.contactEmail || null,
  tier: sponsor.tier || 'paid',
  status: sponsor.status || 'active',
  started_at: sponsor.startedAt || Date.now(),
  expires_at: sponsor.expiresAt || Date.now(),
  paused_remaining_ms: sponsor.pausedRemainingMs ?? null,
  clicks: sponsor.clicks ?? 0,
  source: sponsor.source || 'admin_grant',
  whop_payment_id: sponsor.whopPaymentId || null,
  plan_type: sponsor.planType || null,
  created_at: sponsor.createdAt || Date.now(),
  updated_at: sponsor.updatedAt || Date.now(),
});

/** True when a sponsor is currently visible on public rails. */
export function isLiveSponsor(sponsor: Sponsor | null | undefined, now = Date.now()): boolean {
  if (!sponsor) return false;
  const cleanName = (sponsor.name || '').trim().toLowerCase();
  const cleanUrl = (sponsor.url || '').trim();
  // Never display placeholder webhook rows with no product URL or real name
  if (!cleanUrl && (!cleanName || cleanName === 'sponsor')) return false;
  return sponsor.status === 'active' && sponsor.expiresAt > now;
}

/** Load every sponsor row, oldest first (first-come, first-served). */
export async function loadSponsors(forceFresh = false): Promise<Sponsor[]> {
  if (!forceFresh) {
    const cached = getCached<Sponsor[]>('sponsors_list', CACHE_TTL.SPONSORS);
    if (cached) return cached;
  }

  try {
    const { data, error } = await supabase
      .from('sponsors')
      .select(SPONSOR_COLUMNS)
      .order('created_at', { ascending: true });
    if (error || !data) {
      return getCached<Sponsor[]>('sponsors_list', Infinity) || [];
    }
    const mapped = (data as unknown as Record<string, unknown>[]).map(mapDbSponsor);
    setCached('sponsors_list', mapped);
    return mapped;
  } catch {
    return getCached<Sponsor[]>('sponsors_list', Infinity) || [];
  }
}

/** Load a single sponsor by id. */
export async function loadSponsorById(id: string, forceFresh = false): Promise<Sponsor | null> {
  const cacheKey = `sponsor_${id}`;
  if (!forceFresh) {
    const cached = getCached<Sponsor>(cacheKey, CACHE_TTL.SPONSORS);
    if (cached) return cached;
  }
  try {
    const { data, error } = await supabase
      .from('sponsors')
      .select(SPONSOR_COLUMNS)
      .eq('id', id)
      .maybeSingle();
    if (error || !data) return getCached<Sponsor>(cacheKey, Infinity);
    const mapped = mapDbSponsor(data as unknown as Record<string, unknown>);
    setCached(cacheKey, mapped);
    return mapped;
  } catch {
    return getCached<Sponsor>(cacheKey, Infinity);
  }
}

/**
 * Create or update a sponsor. Re-using the same id is intentional: the webhook
 * and the /payment-success return page can both call this for one payment.
 */
export async function createSponsor(draft: SponsorDraft): Promise<Sponsor | null> {
  const now = Date.now();
  // Prefer the Whop payment id when no explicit id is supplied, so the webhook
  // and the return page converge on the same row for direct checkouts.
  const id =
    draft.id ||
    (draft.whopPaymentId ? `spn_${draft.whopPaymentId}` : `spn_${now}_${Math.random().toString(36).slice(2, 8)}`);
  const existing = await loadSponsorById(id, true);

  const sponsor: Sponsor = {
    id,
    productId: draft.productId || existing?.productId,
    name: draft.name || existing?.name || 'Sponsor',
    tagline: draft.tagline ?? existing?.tagline ?? '',
    url: draft.url || existing?.url || '',
    logoUrl: draft.logoUrl || existing?.logoUrl,
    category: draft.category || existing?.category || 'SaaS',
    contactEmail: draft.contactEmail || existing?.contactEmail,
    tier: draft.tier || existing?.tier || 'paid',
    status: draft.status || existing?.status || 'active',
    startedAt: draft.startedAt || existing?.startedAt || now,
    expiresAt: draft.expiresAt || existing?.expiresAt || now + 30 * 86400 * 1000,
    pausedRemainingMs: draft.pausedRemainingMs ?? existing?.pausedRemainingMs,
    clicks: Math.max(existing?.clicks ?? 0, draft.clicks ?? 0),
    source: draft.source || existing?.source || 'admin_grant',
    whopPaymentId: draft.whopPaymentId || existing?.whopPaymentId,
    planType: draft.planType || existing?.planType,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  invalidateCache('sponsors');
  invalidateCache(`sponsor_${id}`);
  try {
    const { data, error } = await supabase
      .from('sponsors')
      .upsert(toDbSponsor(sponsor), { onConflict: 'id' })
      .select(SPONSOR_COLUMNS)
      .maybeSingle();
    if (error) {
      console.warn('createSponsor note:', error.message);
      return null;
    }
    const mapped = data
      ? mapDbSponsor(data as unknown as Record<string, unknown>)
      : sponsor;
    setCached(`sponsor_${id}`, mapped);
    return mapped;
  } catch (err) {
    console.warn('createSponsor note:', err);
    return null;
  }
}

/** Persist changes to an existing sponsor row. */
export async function updateSponsor(sponsor: Sponsor): Promise<boolean> {
  invalidateCache('sponsors');
  invalidateCache(`sponsor_${sponsor.id}`);
  try {
    const { error } = await supabase
      .from('sponsors')
      .update(toDbSponsor({ ...sponsor, updatedAt: Date.now() }))
      .eq('id', sponsor.id);
    if (error) {
      console.warn('updateSponsor note:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('updateSponsor note:', err);
    return false;
  }
}

/** Mark a sponsor as ended without deleting its history. */
export async function endSponsor(sponsorId: string): Promise<boolean> {
  invalidateCache('sponsors');
  invalidateCache(`sponsor_${sponsorId}`);
  try {
    const { error } = await supabase
      .from('sponsors')
      .update({ status: 'ended', updated_at: Date.now() })
      .eq('id', sponsorId);
    return !error;
  } catch {
    return false;
  }
}

/** End every sponsor linked to a product (used when a product is delisted or featured). */
export async function endSponsorsForProduct(productId: string): Promise<void> {
  invalidateCache('sponsors');
  try {
    await supabase
      .from('sponsors')
      .update({ status: 'ended', updated_at: Date.now() })
      .or(`product_id.eq.${productId},id.eq.${productId}`);
  } catch { }
}

/** Pause a live sponsor or resume a paused one, freezing the remaining time. */
export async function toggleSponsorPause(sponsorId: string): Promise<Sponsor | null> {
  const current = await loadSponsorById(sponsorId, true);
  if (!current) return null;

  const now = Date.now();
  const next: Sponsor = current.status === 'paused'
    ? {
      ...current,
      status: 'active',
      startedAt: now,
      expiresAt: now + (current.pausedRemainingMs && current.pausedRemainingMs > 0
        ? current.pausedRemainingMs
        : 7 * 86400 * 1000),
      pausedRemainingMs: undefined,
      updatedAt: now,
    }
    : {
      ...current,
      status: 'paused',
      pausedRemainingMs: Math.max(0, current.expiresAt - now),
      updatedAt: now,
    };

  const ok = await updateSponsor(next);
  return ok ? next : null;
}

/** Increment outbound clicks for a sponsor atomically (with table fallback). */
export async function incrementSponsorClicks(sponsorId: string): Promise<number | null> {
  invalidateCache('sponsors');
  invalidateCache(`sponsor_${sponsorId}`);
  try {
    const { data: rpcClicks, error: rpcError } = await supabase.rpc('increment_sponsor_clicks', {
      p_sponsor_id: sponsorId,
    });
    if (!rpcError && typeof rpcClicks === 'number') {
      return rpcClicks;
    }

    const current = await loadSponsorById(sponsorId, true);
    if (!current) return null;
    const nextClicks = (current.clicks || 0) + 1;
    const { error } = await supabase
      .from('sponsors')
      .update({ clicks: nextClicks, updated_at: Date.now() })
      .eq('id', sponsorId);
    return error ? null : nextClicks;
  } catch {
    return null;
  }
}

/**
 * Adapter for the existing sponsor rail UI, which renders Product cards.
 * The returned object is display-only and is never written to `products`.
 */
export function sponsorToDisplayProduct(sponsor: Sponsor): Product {
  return {
    id: sponsor.id,
    rank: 0,
    name: sponsor.name,
    tagline: sponsor.tagline,
    url: sponsor.url,
    logoUrl: sponsor.logoUrl,
    category: sponsor.category,
    upvotes: 0,
    clicks: sponsor.clicks,
    createdAt: sponsor.startedAt,
    updatedAt: sponsor.updatedAt,
    verified: true,
    isSponsored: true,
    sponsorTier: sponsor.tier,
    sponsorStartedAt: sponsor.startedAt,
    sponsorExpiresAt: sponsor.expiresAt,
    sponsorClicks: sponsor.clicks,
    sponsorContactEmail: sponsor.contactEmail,
    isSponsorPaused: sponsor.status === 'paused',
    sponsorPausedRemainingMs: sponsor.pausedRemainingMs,
  };
}

/**
 * Fetch the public homepage bootstrap bundle from Cloudflare's edge cache
 * (`/api/public-feed`, cached for 5 minutes across all visitors) and seed
 * local caches in one request so every visitor does NOT query Supabase directly.
 * Falls back cleanly to `false` in local dev (`vite dev`) or if unavailable.
 */
export async function loadPublicFeedFromEdge(): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  const hasFreshProducts = Boolean(getCached<Product[]>('products_list', CACHE_TTL.PRODUCTS)?.length);
  const hasFreshSponsors = Boolean(getCached<Sponsor[]>('sponsors_list', CACHE_TTL.SPONSORS));
  const hasFreshUpvotes = Boolean(getCached<SerializedUpvoteStats>('upvote_stats', CACHE_TTL.UPVOTE_COUNTS));
  const hasFreshRails = getCached<boolean>('sponsor_rails_enabled', CACHE_TTL.SPONSOR_RAILS) !== null;
  if (hasFreshProducts && hasFreshSponsors && hasFreshUpvotes && hasFreshRails) {
    return true;
  }

  try {
    const res = await fetch('/api/public-feed', { headers: { Accept: 'application/json' } });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) return false;

    const payload = (await res.json()) as {
      products?: Record<string, unknown>[];
      sponsors?: Record<string, unknown>[];
      upvotes?: { product_id?: string; created_at?: string | null }[];
      comments?: Record<string, unknown>[];
      sponsorRailsEnabled?: boolean;
      fallbackProducts?: Product[];
    };

    if (Array.isArray(payload.products) && payload.products.length > 0) {
      const mappedProducts = payload.products.map(mapDbProduct);
      setCached('products_list', mappedProducts);
    } else if (Array.isArray(payload.fallbackProducts) && payload.fallbackProducts.length > 0) {
      setCached('products_list', payload.fallbackProducts);
    }

    if (Array.isArray(payload.sponsors)) {
      setCached('sponsors_list', payload.sponsors.map(mapDbSponsor));
    }

    if (Array.isArray(payload.upvotes)) {
      const total = new Map<string, number>();
      const byWeek: Record<number, Record<string, number>> = {};
      const byMonth: Record<string, Record<string, number>> = {};

      for (const row of payload.upvotes) {
        const pid = row.product_id;
        if (!pid) continue;
        const alt = pid.startsWith('prod-') ? pid.replace(/^prod-/, '') : `prod-${pid}`;
        const totalCount = (total.get(pid) ?? 0) + 1;
        total.set(pid, totalCount);
        total.set(alt, totalCount);

        if (!row.created_at) continue;
        const ts = new Date(row.created_at).getTime();
        if (!Number.isFinite(ts)) continue;

        const week = getWeekNumber(ts);
        const weekMap = (byWeek[week] ??= {});
        const weekCount = (weekMap[pid] ?? 0) + 1;
        weekMap[pid] = weekCount;
        weekMap[alt] = weekCount;

        const month = getMonthKey(ts);
        const monthMap = (byMonth[month] ??= {});
        const monthCount = (monthMap[pid] ?? 0) + 1;
        monthMap[pid] = monthCount;
        monthMap[alt] = monthCount;
      }

      const stats: ProductUpvoteStats = { total, byWeek, byMonth };
      cachedUpvoteStats = { data: stats, expiresAt: Date.now() + CACHE_TTL.UPVOTE_COUNTS };
      setCached<SerializedUpvoteStats>('upvote_stats', {
        total: Array.from(total.entries()),
        byWeek,
        byMonth,
      });
    }

    if (Array.isArray(payload.comments)) {
      const mappedComments: Comment[] = payload.comments.map((row) => ({
        id: row.id as string,
        productId: row.product_id as string,
        userName: row.user_name as string,
        userAvatar: (row.user_avatar as string) || undefined,
        content: row.content as string,
        createdAt: Number(row.created_at) || Date.now(),
      }));
      persistCommentsCache(mappedComments);
    }

    if (typeof payload.sponsorRailsEnabled === 'boolean') {
      setCached('sponsor_rails_enabled', payload.sponsorRailsEnabled);
      try {
        localStorage.setItem(LOCAL_SPONSOR_RAILS_KEY, payload.sponsorRailsEnabled ? 'true' : 'false');
      } catch { }
    }

    return true;
  } catch {
    return false;
  }
}

// ── Paid Orders (sponsor_orders table: one-off, featured, sponsor, relaunch) ──

const PAID_ORDER_COLUMNS = [
  'id',
  'provider',
  'event_action',
  'whop_payment_id',
  'customer_email',
  'plan_type',
  'placement_category',
  'duration_days',
  'amount_cents',
  'currency',
  'product_id',
  'product_name',
  'product_url',
  'sponsor_id',
  'status',
  'created_at',
  'updated_at',
].join(',');

export function classifyPlanCategory(planType?: string | null): PaidOrderCategory {
  const p = String(planType || '').toLowerCase();
  if (!p) return 'other';
  if (p.startsWith('featured')) return 'featured';
  if (
    p === 'onetime' ||
    p === 'one-time' ||
    p === 'one-time-fe' ||
    p === 'verified_launch' ||
    p === 'per_product_pass' ||
    p === 'lifetime' ||
    p === 'paid_19'
  ) {
    return 'one_off';
  }
  if (p === 'weekly_relaunch' || p === 'weekly-relaunch' || p === 'relaunch') {
    return 'relaunch';
  }
  if (
    p.startsWith('sponsor') ||
    p === '1wk' ||
    p === '7days' ||
    p === '1mo' ||
    p === '30days' ||
    p === '3mo' ||
    p === '1yr' ||
    p === 'saas_ideas_monthly' ||
    p === 'ideas_sponsor' ||
    p === 'ideas_monthly' ||
    p === 'paid'
  ) {
    return 'sponsor';
  }
  return 'other';
}

const mapDbPaidOrder = (row: Record<string, unknown>): PaidOrder => {
  const planType = (row.plan_type as string) || undefined;
  const rawCategory = (row.placement_category as PaidOrderCategory) || classifyPlanCategory(planType);
  const rawStatus = String(row.status || 'active').toLowerCase();
  const status: PaidOrder['status'] =
    rawStatus === 'paused' ? 'paused' : rawStatus === 'ended' ? 'ended' : 'active';
  return {
    id: String(row.id),
    provider: String(row.provider || 'whop'),
    eventAction: (row.event_action as string) || undefined,
    whopPaymentId: (row.whop_payment_id as string) || undefined,
    customerEmail: (row.customer_email as string) || undefined,
    planType,
    placementCategory: rawCategory,
    durationDays: Number(row.duration_days) || 0,
    amountCents: row.amount_cents != null ? Number(row.amount_cents) : undefined,
    currency: (row.currency as string) || 'usd',
    productId: (row.product_id as string) || undefined,
    productName: (row.product_name as string) || undefined,
    productUrl: (row.product_url as string) || undefined,
    sponsorId: (row.sponsor_id as string) || undefined,
    status,
    createdAt: row.created_at ? new Date(String(row.created_at)).getTime() : Date.now(),
    updatedAt: row.updated_at ? new Date(String(row.updated_at)).getTime() : Date.now(),
  };
};

export async function loadPaidOrders(forceFresh = false): Promise<PaidOrder[]> {
  if (!forceFresh) {
    const cached = getCached<PaidOrder[]>('paid_orders_list', CACHE_TTL.SPONSORS);
    if (cached) return cached;
  }
  try {
    const { data, error } = await supabase
      .from('sponsor_orders')
      .select(PAID_ORDER_COLUMNS)
      .order('created_at', { ascending: false });
    if (error || !data) {
      return getCached<PaidOrder[]>('paid_orders_list', Infinity) || [];
    }
    const mapped = (data as unknown as Record<string, unknown>[]).map(mapDbPaidOrder);
    setCached('paid_orders_list', mapped);
    return mapped;
  } catch {
    return getCached<PaidOrder[]>('paid_orders_list', Infinity) || [];
  }
}

export async function recordPaidOrder(input: {
  whopPaymentId?: string;
  customerEmail?: string;
  planType?: string;
  placementCategory?: PaidOrderCategory;
  durationDays?: number;
  amountCents?: number;
  productId?: string;
  productName?: string;
  productUrl?: string;
  sponsorId?: string;
}): Promise<void> {
  invalidateCache('paid_orders_list');
  const category = input.placementCategory || classifyPlanCategory(input.planType);
  const row: Record<string, unknown> = {
    provider: 'whop',
    event_action: 'client.payment_success',
    whop_payment_id: input.whopPaymentId || null,
    customer_email: input.customerEmail || null,
    plan_type: input.planType || null,
    placement_category: category,
    duration_days: input.durationDays ?? 0,
    amount_cents: input.amountCents ?? null,
    product_id: input.productId || null,
    product_name: input.productName || null,
    product_url: input.productUrl || null,
    sponsor_id: input.sponsorId || null,
    status: 'active',
    updated_at: new Date().toISOString(),
  };
  try {
    if (input.whopPaymentId) {
      await supabase.from('sponsor_orders').upsert(row, { onConflict: 'whop_payment_id' });
    } else {
      await supabase.from('sponsor_orders').insert(row);
    }
  } catch (err) {
    console.warn('recordPaidOrder note:', err);
  }
}

export async function updatePaidOrderStatus(
  orderId: string,
  status: 'active' | 'paused' | 'ended'
): Promise<boolean> {
  invalidateCache('paid_orders_list');
  try {
    const { error } = await supabase
      .from('sponsor_orders')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', orderId);
    return !error;
  } catch {
    return false;
  }
}

export async function deletePaidOrder(orderId: string): Promise<boolean> {
  invalidateCache('paid_orders_list');
  try {
    const { error } = await supabase.from('sponsor_orders').delete().eq('id', orderId);
    return !error;
  } catch {
    return false;
  }
}

export type DirectorySubmissionOrderStatus = 'pending_payment' | 'paid';

export interface DirectorySubmissionOrder {
  id: string;
  productUrl: string;
  productName?: string;
  contactName?: string;
  email: string;
  tagline?: string;
  description?: string;
  websitePermission: boolean;
  directorySlugs: string[];
  directoryCount: number;
  unitPriceCents: number;
  totalCents: number;
  status: DirectorySubmissionOrderStatus;
  source: 'web' | 'mcp';
  createdAt: number;
}

const mapDirectorySubmissionOrder = (row: Record<string, unknown>): DirectorySubmissionOrder => ({
  id: String(row.id),
  productUrl: String(row.product_url || ''),
  productName: (row.product_name as string) || undefined,
  contactName: (row.contact_name as string) || undefined,
  email: String(row.email || ''),
  tagline: (row.tagline as string) || undefined,
  description: (row.description as string) || undefined,
  websitePermission: Boolean(row.website_permission),
  directorySlugs: Array.isArray(row.directory_slugs) ? (row.directory_slugs as string[]) : [],
  directoryCount: Number(row.directory_count) || 0,
  unitPriceCents: Number(row.unit_price_cents) || 0,
  totalCents: Number(row.total_cents) || 0,
  status: row.status === 'paid' ? 'paid' : 'pending_payment',
  source: row.source === 'mcp' ? 'mcp' : 'web',
  createdAt: row.created_at ? new Date(String(row.created_at)).getTime() : Date.now(),
});

export async function loadDirectorySubmissionOrders(forceFresh = false): Promise<DirectorySubmissionOrder[]> {
  if (!forceFresh) {
    const cached = getCached<DirectorySubmissionOrder[]>('directory_submission_orders', CACHE_TTL.SPONSORS);
    if (cached) return cached;
  }
  try {
    const { data, error } = await supabase
      .from('directory_submission_orders')
      .select('*')
      .order('created_at', { ascending: false });
    if (error || !data) {
      return getCached<DirectorySubmissionOrder[]>('directory_submission_orders', Infinity) || [];
    }
    const mapped = (data as unknown as Record<string, unknown>[]).map(mapDirectorySubmissionOrder);
    setCached('directory_submission_orders', mapped);
    return mapped;
  } catch {
    return getCached<DirectorySubmissionOrder[]>('directory_submission_orders', Infinity) || [];
  }
}

export async function loadDirectorySubmissionOrder(id: string): Promise<DirectorySubmissionOrder | null> {
  try {
    const { data, error } = await supabase
      .from('directory_submission_orders')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error || !data) return null;
    return mapDirectorySubmissionOrder(data as unknown as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function loadDirectorySubmissionOrdersByEmail(
  email: string
): Promise<DirectorySubmissionOrder[]> {
  const clean = email.trim().toLowerCase();
  if (!clean) return [];
  try {
    const { data, error } = await supabase
      .from('directory_submission_orders')
      .select('*')
      .ilike('email', clean)
      .order('created_at', { ascending: false });
    if (error || !data) return [];
    return (data as unknown as Record<string, unknown>[]).map(mapDirectorySubmissionOrder);
  } catch {
    return [];
  }
}

export type DirectorySubmissionItemStatus =
  | 'queued'
  | 'submitted'
  | 'in_review'
  | 'live'
  | 'declined';

export interface DirectorySubmissionItem {
  id?: string;
  orderId: string;
  directorySlug: string;
  status: DirectorySubmissionItemStatus;
  liveUrl?: string;
  proofUrl?: string;
  note?: string;
  updatedAt: number;
}

const VALID_ITEM_STATUSES = new Set<DirectorySubmissionItemStatus>([
  'queued',
  'submitted',
  'in_review',
  'live',
  'declined',
]);

const mapDirectorySubmissionItem = (row: Record<string, unknown>): DirectorySubmissionItem => {
  const rawStatus = String(row.status || 'queued') as DirectorySubmissionItemStatus;
  return {
    id: row.id ? String(row.id) : undefined,
    orderId: String(row.order_id || ''),
    directorySlug: String(row.directory_slug || ''),
    status: VALID_ITEM_STATUSES.has(rawStatus) ? rawStatus : 'queued',
    liveUrl: (row.live_url as string) || undefined,
    proofUrl: (row.proof_url as string) || undefined,
    note: (row.note as string) || undefined,
    updatedAt: row.updated_at ? new Date(String(row.updated_at)).getTime() : Date.now(),
  };
};

export async function loadDirectorySubmissionItems(
  orderId: string
): Promise<{ items: DirectorySubmissionItem[]; tableReady: boolean }> {
  try {
    const { data, error } = await supabase
      .from('directory_submission_items')
      .select('*')
      .eq('order_id', orderId);
    if (error) {
      return { items: [], tableReady: false };
    }
    const items = ((data || []) as unknown as Record<string, unknown>[]).map(
      mapDirectorySubmissionItem
    );
    return { items, tableReady: true };
  } catch {
    return { items: [], tableReady: false };
  }
}

export async function upsertDirectorySubmissionItem(item: {
  orderId: string;
  directorySlug: string;
  status: DirectorySubmissionItemStatus;
  liveUrl?: string;
  proofUrl?: string;
  note?: string;
}): Promise<{ ok: boolean; error?: string; item?: DirectorySubmissionItem }> {
  try {
    const payload = {
      order_id: item.orderId,
      directory_slug: item.directorySlug,
      status: item.status,
      live_url: item.liveUrl?.trim() || null,
      proof_url: item.proofUrl?.trim() || null,
      note: item.note?.trim() || null,
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await supabase
      .from('directory_submission_items')
      .upsert(payload, { onConflict: 'order_id,directory_slug' })
      .select('*')
      .single();
    if (error) return { ok: false, error: error.message };
    return {
      ok: true,
      item: data ? mapDirectorySubmissionItem(data as unknown as Record<string, unknown>) : undefined,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Unknown error' };
  }
}

export async function updateDirectorySubmissionOrderStatus(
  orderId: string,
  status: DirectorySubmissionOrderStatus
): Promise<boolean> {
  invalidateCache('directory_submission_orders');
  try {
    const { error } = await supabase
      .from('directory_submission_orders')
      .update({ status })
      .eq('id', orderId);
    return !error;
  } catch {
    return false;
  }
}

export async function confirmDirectorySubmissionOrderPaid(
  orderId: string
): Promise<{
  id: string;
  productUrl: string;
  productName?: string;
  email: string;
  directoryCount: number;
  totalCents: number;
  status: DirectorySubmissionOrderStatus;
} | null> {
  invalidateCache('directory_submission_orders');
  try {
    const { data, error } = await supabase.rpc('confirm_directory_submission_order_paid', {
      p_order_id: orderId,
    });
    if (!error && Array.isArray(data) && data[0]) {
      const row = data[0] as Record<string, unknown>;
      return {
        id: String(row.id),
        productUrl: String(row.product_url || ''),
        productName: (row.product_name as string) || undefined,
        email: String(row.email || ''),
        directoryCount: Number(row.directory_count) || 0,
        totalCents: Number(row.total_cents) || 0,
        status: row.status === 'paid' ? 'paid' : 'pending_payment',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function createDirectorySubmissionOrder(order: {
  productUrl: string;
  productName?: string;
  contactName?: string;
  email: string;
  tagline?: string;
  description?: string;
  websitePermission?: boolean;
  directorySlugs: string[];
  unitPriceCents: number;
  totalCents: number;
}): Promise<{ ok: boolean; orderId?: string; error?: string }> {
  try {
    // Preferred path (works under strict RLS even for guest checkout).
    const rpcRes = await supabase.rpc('create_directory_submission_order', {
      p_product_url: order.productUrl,
      p_product_name: order.productName || null,
      p_contact_name: order.contactName || null,
      p_email: order.email,
      p_tagline: order.tagline || null,
      p_description: order.description || null,
      p_website_permission: Boolean(order.websitePermission),
      p_directory_slugs: order.directorySlugs,
      p_unit_price_cents: order.unitPriceCents,
      p_total_cents: order.totalCents,
    });

    if (!rpcRes.error && rpcRes.data) {
      invalidateCache('directory_submission_orders');
      return { ok: true, orderId: String(rpcRes.data) };
    }

    // Fallback before migration 059 is applied.
    const { data, error } = await supabase
      .from('directory_submission_orders')
      .insert({
        product_url: order.productUrl,
        product_name: order.productName || null,
        contact_name: order.contactName || null,
        email: order.email,
        tagline: order.tagline || null,
        description: order.description || null,
        website_permission: Boolean(order.websitePermission),
        directory_slugs: order.directorySlugs,
        directory_count: order.directorySlugs.length,
        unit_price_cents: order.unitPriceCents,
        total_cents: order.totalCents,
        status: 'pending_payment',
      })
      .select('id')
      .single();
    if (error) return { ok: false, error: error.message };
    invalidateCache('directory_submission_orders');
    return { ok: true, orderId: data?.id ? String(data.id) : undefined };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Unknown error' };
  }
}

/** Update an unpaid draft order (for example a draft made by the MCP server) before checkout. */
export async function updateDirectorySubmissionOrderDetails(
  orderId: string,
  order: {
    productUrl: string;
    productName?: string;
    contactName?: string;
    email: string;
    tagline?: string;
    description?: string;
    websitePermission?: boolean;
    directorySlugs: string[];
    unitPriceCents: number;
    totalCents: number;
  }
): Promise<boolean> {
  invalidateCache('directory_submission_orders');
  try {
    const { error } = await supabase
      .from('directory_submission_orders')
      .update({
        product_url: order.productUrl,
        product_name: order.productName || null,
        contact_name: order.contactName || null,
        email: order.email,
        tagline: order.tagline || null,
        description: order.description || null,
        website_permission: Boolean(order.websitePermission),
        directory_slugs: order.directorySlugs,
        directory_count: order.directorySlugs.length,
        unit_price_cents: order.unitPriceCents,
        total_cents: order.totalCents,
      })
      .eq('id', orderId)
      .eq('status', 'pending_payment');
    return !error;
  } catch {
    return false;
  }
}

/**
 * Fetch fresh per-week launch counts directly from Supabase (`products` +
 * `submissions`), deduplicated by published product ID and excluding rejected
 * or sponsor-only rows. Used by `/submit` and `LaunchWeekSelector` so free
 * submissions can never exceed the weekly launch cap even if client caches
 * don't hold other users' pending submissions.
 */
export async function fetchLiveWeeklyLaunchCounts(): Promise<Record<number, number>> {
  const counts: Record<number, number> = {};
  const byWeekIds = new Map<number, Set<string>>();

  const addForWeek = (weekNum: number, id: string) => {
    if (!Number.isFinite(weekNum) || weekNum < 1) return;
    let set = byWeekIds.get(weekNum);
    if (!set) {
      set = new Set<string>();
      byWeekIds.set(weekNum, set);
    }
    set.add(id);
  };

  try {
    const [prodRes, subRes] = await Promise.all([
      supabase
        .from('products')
        .select('id, scheduled_launch_week, created_at, is_sponsor_only')
        .limit(2000),
      supabase
        .from('submissions')
        .select('id, status, scheduled_launch_week, scheduled_launch_date, submitted_at')
        .limit(2000),
    ]);

    const rejectedIds = new Set<string>();
    const subs = (subRes.data || []) as Array<{
      id: string;
      status?: string | null;
      scheduled_launch_week?: number | null;
      scheduled_launch_date?: number | string | null;
      submitted_at?: number | string | null;
    }>;

    for (const s of subs) {
      if (s.status === 'rejected') {
        rejectedIds.add(s.id);
        rejectedIds.add(`prod-${s.id}`);
      }
    }

    const prods = (prodRes.data || []) as Array<{
      id: string;
      scheduled_launch_week?: number | null;
      created_at?: number | string | null;
      is_sponsor_only?: boolean | null;
    }>;

    const prodIdsInWeek = new Map<number, Set<string>>();
    for (const p of prods) {
      if (p.is_sponsor_only || String(p.id).startsWith('prod_sp_') || rejectedIds.has(p.id)) {
        continue;
      }
      const weekNum =
        p.scheduled_launch_week != null
          ? Number(p.scheduled_launch_week)
          : getWeekNumber(parseEventTime(p.created_at) || Date.now());
      addForWeek(weekNum, p.id);
      let s = prodIdsInWeek.get(weekNum);
      if (!s) {
        s = new Set<string>();
        prodIdsInWeek.set(weekNum, s);
      }
      s.add(p.id);
    }

    for (const s of subs) {
      if (s.status !== 'approved' && s.status !== 'under_review') continue;
      const weekNum =
        s.scheduled_launch_week != null
          ? Number(s.scheduled_launch_week)
          : getWeekNumber(
              parseEventTime(s.scheduled_launch_date) ||
                parseEventTime(s.submitted_at) ||
                Date.now()
            );
      const prodId = `prod-${s.id}`;
      const weekProds = prodIdsInWeek.get(weekNum);
      if (weekProds && (weekProds.has(prodId) || weekProds.has(s.id))) continue;
      addForWeek(weekNum, s.id);
    }

    for (const [weekNum, set] of byWeekIds.entries()) {
      counts[weekNum] = set.size;
    }
  } catch {
    // Fall back to empty map so callers can use local props
  }

  return counts;
}
