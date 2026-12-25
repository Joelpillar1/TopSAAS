import { supabase } from './supabase';

export interface SiteReview {
  id: string;
  userName: string;
  userRole?: string;
  userEmail?: string;
  rating: number;
  content: string;
  createdAt: number;
  published?: boolean;
}

export interface SiteReviewInput {
  userName: string;
  userRole?: string;
  userEmail?: string;
  rating: number;
  content: string;
}

const REVIEWS_CACHE_KEY = 'topsaas_site_reviews_v1';

function normalizeReview(raw: Partial<SiteReview> | null | undefined): SiteReview | null {
  if (!raw) return null;
  const userName = String(raw.userName || '').trim();
  const content = String(raw.content || '').trim();
  const rating = Number(raw.rating);
  if (!userName || !content || !Number.isFinite(rating)) return null;
  return {
    id: String(raw.id || `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
    userName: userName.slice(0, 60),
    userRole: raw.userRole ? String(raw.userRole).trim().slice(0, 80) || undefined : undefined,
    userEmail: raw.userEmail ? String(raw.userEmail).trim() || undefined : undefined,
    rating: Math.min(5, Math.max(1, Math.round(rating))),
    content: content.slice(0, 2000),
    createdAt: Number(raw.createdAt) || Date.now(),
    published: raw.published === undefined ? undefined : Boolean(raw.published),
  };
}

function readLocalReviews(): SiteReview[] {
  try {
    const raw = localStorage.getItem(REVIEWS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeReview).filter((r): r is SiteReview => Boolean(r));
  } catch {
    return [];
  }
}

function writeLocalReviews(reviews: SiteReview[]): void {
  try {
    localStorage.setItem(REVIEWS_CACHE_KEY, JSON.stringify(reviews.slice(0, 100)));
  } catch { }
}

function mergeReviews(...lists: SiteReview[][]): SiteReview[] {
  const byId = new Map<string, SiteReview>();
  for (const list of lists) {
    for (const review of list) {
      if (!byId.has(review.id)) byId.set(review.id, review);
    }
  }
  return [...byId.values()].sort((a, b) => b.createdAt - a.createdAt);
}

export function getCachedSiteReviews(): SiteReview[] {
  return readLocalReviews();
}

/** Load published site reviews from Supabase, falling back to local cache. */
export async function fetchSiteReviews(): Promise<SiteReview[]> {
  const local = readLocalReviews();
  try {
    const { data, error } = await supabase
      .from('site_reviews')
      .select('id, user_name, user_role, rating, content, created_at')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error || !Array.isArray(data)) {
      return local;
    }

    const remote = data
      .map((row) =>
        normalizeReview({
          id: row.id as string,
          userName: row.user_name as string,
          userRole: (row.user_role as string) || undefined,
          rating: Number(row.rating),
          content: row.content as string,
          createdAt: Number(row.created_at) || Date.now(),
        })
      )
      .filter((r): r is SiteReview => Boolean(r));

    const merged = mergeReviews(remote, local.filter((r) => r.id.startsWith('local-')));
    writeLocalReviews(merged);
    return merged;
  } catch {
    return local;
  }
}

/** Save a site review to Supabase; always falls back to local cache so nothing is lost. */
export async function submitSiteReview(input: SiteReviewInput): Promise<{ review: SiteReview; persisted: boolean }> {
  const now = Date.now();
  const normalized = normalizeReview({
    id: `local-${now}-${Math.random().toString(36).slice(2, 7)}`,
    userName: input.userName,
    userRole: input.userRole,
    userEmail: input.userEmail,
    rating: input.rating,
    content: input.content,
    createdAt: now,
  });

  if (!normalized) {
    throw new Error('Please add your name, a rating, and a short review.');
  }

  let persisted = false;
  let saved: SiteReview = normalized;

  try {
    const { data, error } = await supabase
      .from('site_reviews')
      .insert({
        user_name: normalized.userName,
        user_role: normalized.userRole || null,
        user_email: normalized.userEmail || null,
        rating: normalized.rating,
        content: normalized.content,
        created_at: now,
      })
      .select('id, user_name, user_role, rating, content, created_at')
      .single();

    if (!error && data) {
      persisted = true;
      saved =
        normalizeReview({
          id: data.id as string,
          userName: data.user_name as string,
          userRole: (data.user_role as string) || undefined,
          userEmail: normalized.userEmail,
          rating: Number(data.rating),
          content: data.content as string,
          createdAt: Number(data.created_at) || now,
        }) || normalized;
    }
  } catch {
    persisted = false;
  }

  const local = readLocalReviews();
  const next = mergeReviews([saved], local.filter((r) => r.id !== normalized.id || saved.id === normalized.id));
  writeLocalReviews(next);
  return { review: saved, persisted };
}

function mapAdminRow(row: Record<string, unknown>): SiteReview | null {
  return normalizeReview({
    id: row.id as string,
    userName: row.user_name as string,
    userRole: (row.user_role as string) || undefined,
    userEmail: (row.user_email as string) || undefined,
    rating: Number(row.rating),
    content: row.content as string,
    createdAt: Number(row.created_at) || Date.now(),
    published: row.published === undefined ? true : Boolean(row.published),
  });
}

/** Admin listing: fetch every site review (including unpublished) straight from Supabase. */
export async function fetchAdminSiteReviews(): Promise<{ reviews: SiteReview[]; error: string | null }> {
  try {
    const { data, error } = await supabase
      .from('site_reviews')
      .select('id, user_name, user_role, user_email, rating, content, published, created_at')
      .order('created_at', { ascending: false });

    if (error) {
      return { reviews: [], error: error.message || 'Could not load reviews.' };
    }

    const reviews = (Array.isArray(data) ? data : [])
      .map((row) => mapAdminRow(row as Record<string, unknown>))
      .filter((r): r is SiteReview => Boolean(r));
    return { reviews, error: null };
  } catch (err) {
    return { reviews: [], error: err instanceof Error ? err.message : 'Could not load reviews.' };
  }
}

export async function deleteSiteReview(id: string): Promise<boolean> {
  if (id.startsWith('local-')) {
    const next = readLocalReviews().filter((r) => r.id !== id);
    writeLocalReviews(next);
    return true;
  }
  try {
    const { error } = await supabase.from('site_reviews').delete().eq('id', id);
    if (error) return false;
    const next = readLocalReviews().filter((r) => r.id !== id);
    writeLocalReviews(next);
    return true;
  } catch {
    return false;
  }
}

export async function setSiteReviewPublished(id: string, published: boolean): Promise<boolean> {
  if (id.startsWith('local-')) return false;
  try {
    const { error } = await supabase.from('site_reviews').update({ published }).eq('id', id);
    return !error;
  } catch {
    return false;
  }
}
