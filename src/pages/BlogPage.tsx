import { useEffect, useState } from 'react';
import { ArrowRightIcon } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import { BLOG_POSTS, type BlogPost } from '../data/clubData';
import { Link } from '../router/Router';
import { clubDataService } from '../services/clubDataService';

export function BlogPage({ slug }: { slug?: string }) {
  const [posts, setPosts] = useState<BlogPost[]>(BLOG_POSTS);

  useEffect(() => {
    let active = true;
    clubDataService.getBlogPosts().then((list) => {
      if (active) setPosts(list);
    });
    return () => {
      active = false;
    };
  }, []);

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
            {post.body.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </article>

          <footer className="society-document__footer">
            <Link className="society-text-link" to="/blog/">
              All articles <ArrowRightIcon />
            </Link>
          </footer>
        </div>
      </main>
    );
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
          {posts.map((post) => (
            <article key={post.slug} className="blog-entry">
              <div className="blog-entry__meta">
                {post.date} · {post.readTime} · {post.author} — {post.role}
              </div>
              <h2>
                <Link to={`/blog/${post.slug}/`}>{post.title}</Link>
              </h2>
              <p>{post.excerpt}</p>
              <div>
                <Link className="society-text-link" to={`/blog/${post.slug}/`}>
                  Read article <ArrowRightIcon />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
