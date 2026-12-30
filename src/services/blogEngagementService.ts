import { supabase } from '../lib/supabase';

export interface BlogRatingSummary {
  postSlug: string;
  avgRating: number;
  reviewCount: number;
}

export interface BlogReview {
  id: string;
  postSlug: string;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface BlogAnalyticsRow {
  postSlug: string;
  impressions: number;
  views: number;
  uniqueVisitors: number;
  avgRating: number;
  reviewCount: number;
  updatedAt?: string;
}

const VISITOR_STORAGE_KEY = 'fet_ai_blog_visitor_id';
const IMPRESSION_SESSION_PREFIX = 'fet_ai_blog_imp_';

function getOrCreateVisitorKey(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (existing && existing.length >= 16) return existing;
    const generated =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? `v_${crypto.randomUUID().replace(/-/g, '')}`
        : `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(VISITOR_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `v_ephemeral_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export const blogEngagementService = {
  async recordImpression(slug: string): Promise<void> {
    if (!supabase || !slug) return;
    const sessionKey = `${IMPRESSION_SESSION_PREFIX}${slug}`;
    try {
      if (window.sessionStorage.getItem(sessionKey)) return;
      window.sessionStorage.setItem(sessionKey, '1');
    } catch {
      // Ignore storage errors
    }
    const visitorKey = getOrCreateVisitorKey();
    await supabase.rpc('record_blog_event', {
      p_slug: slug,
      p_visitor_key: visitorKey,
      p_event: 'impression',
    });
  },

  async recordView(slug: string): Promise<void> {
    if (!supabase || !slug) return;
    const visitorKey = getOrCreateVisitorKey();
    await supabase.rpc('record_blog_event', {
      p_slug: slug,
      p_visitor_key: visitorKey,
      p_event: 'view',
    });
  },

  async getRatingsSummary(): Promise<Record<string, BlogRatingSummary>> {
    if (!supabase) return {};
    const { data, error } = await supabase.rpc('get_blog_ratings_summary');
    if (error || !Array.isArray(data)) return {};
    const map: Record<string, BlogRatingSummary> = {};
    for (const row of data as Array<Record<string, unknown>>) {
      const slug = String(row.post_slug ?? '');
      if (!slug) continue;
      map[slug] = {
        postSlug: slug,
        avgRating: Number(row.avg_rating ?? 0),
        reviewCount: Number(row.review_count ?? 0),
      };
    }
    return map;
  },

  async getReviews(slug: string): Promise<BlogReview[]> {
    if (!supabase || !slug) return [];
    const { data, error } = await supabase.rpc('get_blog_reviews', { p_slug: slug });
    if (error || !Array.isArray(data)) return [];
    return (data as Array<Record<string, unknown>>).map((row) => ({
      id: String(row.id ?? ''),
      postSlug: String(row.post_slug ?? slug),
      reviewerName: String(row.reviewer_name ?? 'Reader'),
      rating: Number(row.rating ?? 0),
      comment: String(row.comment ?? ''),
      createdAt: String(row.created_at ?? new Date().toISOString()),
    }));
  },

  async submitReview(input: {
    slug: string;
    rating: number;
    comment?: string;
    reviewerName?: string;
  }): Promise<{ ok: boolean; avgRating?: number; reviewCount?: number; message: string }> {
    if (!supabase) {
      return { ok: false, message: 'Review service is temporarily unavailable.' };
    }
    const visitorKey = getOrCreateVisitorKey();
    const { data, error } = await supabase.rpc('submit_blog_review', {
      p_slug: input.slug,
      p_visitor_key: visitorKey,
      p_rating: input.rating,
      p_comment: input.comment?.trim() ?? '',
      p_reviewer_name: input.reviewerName?.trim() || 'Reader',
    });

    if (error) {
      return { ok: false, message: error.message || 'Could not save your review.' };
    }

    const res = data as {
      ok?: boolean;
      avgRating?: number;
      reviewCount?: number;
      message?: string;
    } | null;

    return {
      ok: Boolean(res?.ok),
      avgRating: res?.avgRating !== undefined ? Number(res.avgRating) : undefined,
      reviewCount: res?.reviewCount !== undefined ? Number(res.reviewCount) : undefined,
      message: res?.message ?? 'Thank you for your review!',
    };
  },

  async getTeamAnalytics(): Promise<BlogAnalyticsRow[]> {
    if (!supabase) return [];
    const { data, error } = await supabase.rpc('get_blog_analytics_for_team');
    if (error || !Array.isArray(data)) return [];
    return (data as Array<Record<string, unknown>>).map((row) => ({
      postSlug: String(row.post_slug ?? ''),
      impressions: Number(row.impressions ?? 0),
      views: Number(row.views ?? 0),
      uniqueVisitors: Number(row.unique_visitors ?? 0),
      avgRating: Number(row.avg_rating ?? 0),
      reviewCount: Number(row.review_count ?? 0),
      updatedAt: row.updated_at ? String(row.updated_at) : undefined,
    }));
  },
};
