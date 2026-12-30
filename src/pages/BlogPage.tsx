import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRightIcon } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import { BLOG_POSTS, type BlogPost } from '../data/clubData';
import { Link } from '../router/Router';
import {
  blogEngagementService,
  type BlogRatingSummary,
  type BlogReview,
} from '../services/blogEngagementService';
import { clubDataService } from '../services/clubDataService';

function StarDisplay({ rating }: { rating: number }) {
  const rounded = Math.round(rating);
  return (
    <span className="blog-stars" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= rounded ? 'blog-star-filled' : 'blog-star-empty'}>
          ★
        </span>
      ))}
    </span>
  );
}

function ArticleDetailView({ post }: { post: BlogPost }) {
  const viewLoggedRef = useRef<string | null>(null);
  const [reviews, setReviews] = useState<BlogReview[]>([]);
  const [summary, setSummary] = useState<BlogRatingSummary | null>(null);
  const [selectedStars, setSelectedStars] = useState<number>(0);
  const [hoverStars, setHoverStars] = useState<number>(0);
  const [reviewerName, setReviewerName] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    let active = true;

    if (viewLoggedRef.current !== post.slug) {
      viewLoggedRef.current = post.slug;
      void blogEngagementService.recordView(post.slug);
    }

    Promise.all([
      blogEngagementService.getReviews(post.slug),
      blogEngagementService.getRatingsSummary(),
    ]).then(([list, map]) => {
      if (!active) return;
      setReviews(list);
      setSummary(map[post.slug] ?? null);
    });

    return () => {
      active = false;
    };
  }, [post.slug]);

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedStars < 1) {
      setFeedback({ ok: false, message: 'Please tap a star rating (1 to 5) first.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    const res = await blogEngagementService.submitReview({
      slug: post.slug,
      rating: selectedStars,
      comment,
      reviewerName,
    });
    setSubmitting(false);

    if (!res.ok) {
      setFeedback({ ok: false, message: res.message });
      return;
    }

    setFeedback({ ok: true, message: res.message });
    if (res.avgRating !== undefined && res.reviewCount !== undefined) {
      setSummary({
        postSlug: post.slug,
        avgRating: res.avgRating,
        reviewCount: res.reviewCount,
      });
    }
    setReviews(await blogEngagementService.getReviews(post.slug));
    setComment('');
  };

  const activeStars = hoverStars || selectedStars;

  return (
    <main className="society-page society-document-page">
      <div className="society-document">
        <nav className="society-document__nav" aria-label="Breadcrumb">
          <Link to="/blog/">Blog</Link>
          <Link to={`/blog/${post.slug}/`}>{post.title}</Link>
        </nav>

        <article className="markdown">
          <h1>{post.title}</h1>
          <p className="blog-entry__meta">
            {post.date} · {post.readTime} · {post.author} ({post.role})
          </p>
          {summary && summary.reviewCount > 0 ? (
            <div className="blog-rating-pill" style={{ marginBottom: 18 }}>
              <StarDisplay rating={summary.avgRating} />
              <strong>{summary.avgRating.toFixed(1)}</strong>
              <span className="blog-rating-pill__count">
                ({summary.reviewCount} {summary.reviewCount === 1 ? 'review' : 'reviews'})
              </span>
            </div>
          ) : (
            <div className="blog-rating-pill blog-rating-pill--muted" style={{ marginBottom: 18 }}>
              <StarDisplay rating={0} />
              <span className="blog-rating-pill__count">No ratings yet — share yours below</span>
            </div>
          )}

          {post.body.map((paragraph, idx) => (
            <p key={idx}>{paragraph}</p>
          ))}
        </article>

        <section className="blog-reviews-section" aria-label="Reader reviews">
          <h2>Rate &amp; Review This Article</h2>
          <form className="blog-review-form" onSubmit={(e) => void handleSubmitReview(e)}>
            <div className="blog-star-picker" role="radiogroup" aria-label="Star rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={selectedStars === n}
                  aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}
                  className={`blog-star-btn${n <= activeStars ? ' blog-star-btn--active' : ''}`}
                  onMouseEnter={() => setHoverStars(n)}
                  onMouseLeave={() => setHoverStars(0)}
                  onClick={() => setSelectedStars(n)}
                >
                  ★
                </button>
              ))}
              {selectedStars > 0 && (
                <span className="blog-star-picker__label">{selectedStars} / 5</span>
              )}
            </div>

            <div className="blog-review-form__grid">
              <div className="form-field">
                <label htmlFor="blog-reviewer-name">Your name (optional)</label>
                <input
                  id="blog-reviewer-name"
                  type="text"
                  maxLength={80}
                  placeholder="e.g. Ndoh Brenda"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="blog-review-comment">Short review (optional)</label>
                <textarea
                  id="blog-review-comment"
                  rows={2}
                  maxLength={500}
                  placeholder="What did you find most useful or interesting?"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </div>
            </div>

            {feedback && (
              <div
                className={`portal-alert ${feedback.ok ? 'portal-alert--success' : 'portal-alert--error'}`}
              >
                {feedback.message}
              </div>
            )}

            <button
              type="submit"
              className="society-button"
              disabled={submitting}
              style={{ marginTop: 8 }}
            >
              {submitting ? 'Saving review...' : 'Submit Review'}
            </button>
          </form>

          {reviews.length > 0 && (
            <div className="blog-reviews-list">
              <h3>Reader Feedback ({reviews.length})</h3>
              {reviews.map((rev) => (
                <div key={rev.id} className="blog-review-card">
                  <div className="blog-review-card__top">
                    <span className="blog-review-card__author">{rev.reviewerName}</span>
                    <StarDisplay rating={rev.rating} />
                  </div>
                  {rev.comment && <p className="blog-review-card__comment">{rev.comment}</p>}
                  <span className="blog-review-card__date">
                    {new Date(rev.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <footer className="society-document__footer">
          <Link className="society-text-link" to="/blog/">
            All articles <ArrowRightIcon />
          </Link>
        </footer>
      </div>
    </main>
  );
}

export function BlogPage({ slug }: { slug?: string }) {
  const [posts, setPosts] = useState<BlogPost[]>(BLOG_POSTS);
  const [ratings, setRatings] = useState<Record<string, BlogRatingSummary>>({});

  useEffect(() => {
    let active = true;
    Promise.all([clubDataService.getBlogPosts(), blogEngagementService.getRatingsSummary()]).then(
      ([list, summaryMap]) => {
        if (!active) return;
        setPosts(list);
        setRatings(summaryMap);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  // Record impressions once per session for each visible article on the Blog index
  useEffect(() => {
    if (slug) return;
    for (const post of posts) {
      void blogEngagementService.recordImpression(post.slug);
    }
  }, [posts, slug]);

  if (slug) {
    const post = posts.find((p) => p.slug === slug);
    if (!post) {
      return (
        <main className="society-page society-document-page">
          <div className="society-document">
            <div className="markdown">
              <h1>Article not found</h1>
              <p>That essay could not be found.</p>
            </div>
            <footer className="society-document__footer">
              <Link className="society-text-link" to="/blog/">
                Back to Blog <ArrowRightIcon />
              </Link>
            </footer>
          </div>
        </main>
      );
    }

    return <ArticleDetailView post={post} />;
  }

  return (
    <main className="society-page">
      <header className="society-hero">
        <OrbitalField compact />
        <div className="society-hero__copy">
          <h1>Blog</h1>
          <p>
            Essays, technical notes and project reflections written by FET Artificial Intelligence
            Club members and Core Team.
          </p>
        </div>
      </header>

      <section className="society-section society-section--first">
        <div className="blog-list">
          {posts.map((post) => {
            const rating = ratings[post.slug];
            return (
              <article key={post.slug} className="blog-entry">
                <div className="blog-entry__meta">
                  {post.date} · {post.readTime} · {post.author} — {post.role}
                </div>
                <h2>
                  <Link to={`/blog/${post.slug}/`}>{post.title}</Link>
                </h2>
                <p>{post.excerpt}</p>
                <div className="blog-entry__footer">
                  <Link className="society-text-link" to={`/blog/${post.slug}/`}>
                    Read article <ArrowRightIcon />
                  </Link>
                  {rating && rating.reviewCount > 0 ? (
                    <span className="blog-rating-pill">
                      <StarDisplay rating={rating.avgRating} />
                      <strong>{rating.avgRating.toFixed(1)}</strong>
                      <span className="blog-rating-pill__count">({rating.reviewCount})</span>
                    </span>
                  ) : (
                    <span className="blog-rating-pill blog-rating-pill--muted">
                      <span className="blog-star-empty">★</span> Rate article
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
