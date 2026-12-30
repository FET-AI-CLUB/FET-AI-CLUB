import { useEffect, useState } from 'react';
import type { BlogPost } from '../data/clubData';
import { Link } from '../router/Router';
import {
  blogEngagementService,
  type BlogAnalyticsRow,
} from '../services/blogEngagementService';

export function BlogAnalyticsPanel({ posts }: { posts: BlogPost[] }) {
  const [rows, setRows] = useState<BlogAnalyticsRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const data = await blogEngagementService.getTeamAnalytics();
    setRows(data);
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    blogEngagementService.getTeamAnalytics().then((data) => {
      if (!active) return;
      setRows(data);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const titleBySlug = new Map(posts.map((p) => [p.slug, p.title]));

  // Merge any published post that doesn't have an analytics row yet
  const mergedMap = new Map<string, BlogAnalyticsRow>();
  for (const r of rows) {
    mergedMap.set(r.postSlug, r);
  }
  for (const p of posts) {
    if (!mergedMap.has(p.slug)) {
      mergedMap.set(p.slug, {
        postSlug: p.slug,
        impressions: 0,
        views: 0,
        uniqueVisitors: 0,
        avgRating: 0,
        reviewCount: 0,
      });
    }
  }
  const merged = Array.from(mergedMap.values()).sort(
    (a, b) => b.views - a.views || b.impressions - a.impressions
  );

  const totalImpressions = merged.reduce((sum, r) => sum + r.impressions, 0);
  const totalViews = merged.reduce((sum, r) => sum + r.views, 0);
  const totalVisitors = merged.reduce((sum, r) => sum + r.uniqueVisitors, 0);
  const totalReviews = merged.reduce((sum, r) => sum + r.reviewCount, 0);
  const weightedSum = merged.reduce((sum, r) => sum + r.avgRating * r.reviewCount, 0);
  const overallRating = totalReviews > 0 ? (weightedSum / totalReviews).toFixed(1) : '—';

  return (
    <div className="portal-card" style={{ marginTop: 24 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h3 style={{ marginBottom: 4 }}>Blog Performance (Admin &amp; Core Team)</h3>
          <p className="portal-card__sub" style={{ margin: 0 }}>
            Live impressions, article views, unique visitors, and reader star ratings.
          </p>
        </div>
        <button
          type="button"
          className="society-button society-button--secondary"
          onClick={() => void load()}
          disabled={loading}
        >
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <div className="pulse-metrics" style={{ marginTop: 18 }}>
        <div className="pulse-metric">
          <div className="pulse-metric__value">{totalImpressions.toLocaleString()}</div>
          <div className="pulse-metric__label">Total impressions</div>
        </div>
        <div className="pulse-metric">
          <div className="pulse-metric__value">{totalViews.toLocaleString()}</div>
          <div className="pulse-metric__label">Article views</div>
        </div>
        <div className="pulse-metric">
          <div className="pulse-metric__value">{totalVisitors.toLocaleString()}</div>
          <div className="pulse-metric__label">Unique visitors</div>
        </div>
        <div className="pulse-metric">
          <div className="pulse-metric__value">
            {overallRating === '—' ? '—' : `★ ${overallRating}`}
          </div>
          <div className="pulse-metric__label">
            Avg rating ({totalReviews} {totalReviews === 1 ? 'review' : 'reviews'})
          </div>
        </div>
      </div>

      <div className="blog-analytics-table-wrap" style={{ marginTop: 18 }}>
        <table className="blog-analytics-table">
          <thead>
            <tr>
              <th>Article</th>
              <th style={{ textAlign: 'right' }}>Impressions</th>
              <th style={{ textAlign: 'right' }}>Views</th>
              <th style={{ textAlign: 'right' }}>Visitors</th>
              <th style={{ textAlign: 'right' }}>Rating</th>
            </tr>
          </thead>
          <tbody>
            {merged.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', opacity: 0.7 }}>
                  No articles tracked yet.
                </td>
              </tr>
            ) : (
              merged.map((row) => {
                const label = titleBySlug.get(row.postSlug) ?? row.postSlug;
                return (
                  <tr key={row.postSlug}>
                    <td>
                      <Link
                        to={`/blog/${row.postSlug}/`}
                        style={{ textDecoration: 'underline', fontWeight: 500 }}
                      >
                        {label}
                      </Link>
                    </td>
                    <td style={{ textAlign: 'right' }}>{row.impressions.toLocaleString()}</td>
                    <td style={{ textAlign: 'right' }}>{row.views.toLocaleString()}</td>
                    <td style={{ textAlign: 'right' }}>{row.uniqueVisitors.toLocaleString()}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {row.reviewCount > 0 ? (
                        <span>
                          <span className="blog-star-filled">★</span> {row.avgRating.toFixed(1)}{' '}
                          <span style={{ opacity: 0.65 }}>({row.reviewCount})</span>
                        </span>
                      ) : (
                        <span style={{ opacity: 0.55 }}>No ratings</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
