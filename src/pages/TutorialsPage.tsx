import { useEffect, useMemo, useState } from 'react';
import { ArrowRightIcon, CheckIcon, ExternalLinkIcon } from '../components/Icons';
import {
  EARLIER_GITHUB_SERIES,
  PUBLISHED_TUTORIALS,
  type TutorialItem,
} from '../data/clubData';
import { Link } from '../router/Router';
import { clubDataService } from '../services/clubDataService';

const CATEGORIES: Array<'All' | TutorialItem['category']> = [
  'All',
  'Foundations',
  'Deep Learning',
  'LLMs & Agents',
];

export function TutorialsPage() {
  const [tutorials, setTutorials] = useState<TutorialItem[]>(PUBLISHED_TUTORIALS);
  const archiveYears = clubDataService.getArchiveYears();

  const [selectedCategory, setSelectedCategory] = useState<'All' | TutorialItem['category']>('All');
  const [query, setQuery] = useState('');
  const [completedSlugs, setCompletedSlugs] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      clubDataService.getTutorials(),
      clubDataService.getCompletedTutorialSlugs(),
    ]).then(([list, done]) => {
      if (!active) return;
      setTutorials(list);
      setCompletedSlugs(done);
    });
    return () => {
      active = false;
    };
  }, []);

  const toggleDone = async (slug: string) => {
    const updated = await clubDataService.toggleTutorialCompleted(slug);
    setCompletedSlugs(updated);
  };

  const progressPct =
    tutorials.length > 0 ? Math.round((completedSlugs.length / tutorials.length) * 100) : 0;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tutorials.filter((item) => {
      const catMatch = selectedCategory === 'All' || item.category === selectedCategory;
      const qMatch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.metadata.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [tutorials, selectedCategory, query]);

  return (
    <main className="society-page society-document-page">
      <div className="society-document">
        <nav className="society-document__nav" aria-label="Resource navigation">
          <Link to="/our-initiatives/">Our Initiatives</Link>
          <Link to="/our-initiatives/tutorials/">Tutorials</Link>
        </nav>

        <article>
          <div className="markdown">
            <h1>Machine Learning tutorials &amp; learning materials</h1>
            <p>
              Explore FET Artificial Intelligence Club&apos;s Machine Learning curriculum—regression,
              classification, ensembles, neural networks, slide decks, and concept checks for
              self-study at the University of Buea.
            </p>

            <div className="progress-banner" aria-label="Self-study progress">
              <div className="progress-banner__header">
                <span>Self-study learning path</span>
                <span>
                  {completedSlugs.length} of {tutorials.length} modules completed ({progressPct}%)
                </span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
            </div>

            <div className="collection-block">
              <h2>Published tutorials</h2>
              <p>Interactive tutorial notes, slides, Python snippets and concept checks.</p>

              <div className="tutorial-filter-bar">
                <div className="tutorial-filter-pills" role="group" aria-label="Filter tutorials">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`filter-pill${selectedCategory === cat ? ' filter-pill--active' : ''
                        }`}
                      onClick={() => setSelectedCategory(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <input
                  type="search"
                  className="tutorial-search-input"
                  placeholder="Search tutorials..."
                  aria-label="Search tutorials"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>

              {filtered.length > 0 ? (
                <ul className="material-list">
                  {filtered.map((item) => {
                    const isDone = completedSlugs.includes(item.slug);
                    return (
                      <li key={item.slug} className="material-row">
                        <Link className="material-link" to={`/learn/tutorials/${item.slug}/`}>
                          <span>
                            <strong>{item.title}</strong>
                            <span className="material-metadata">
                              {item.metadata} · {item.category} · {item.slides.length} slides
                            </span>
                          </span>
                          <ArrowRightIcon />
                        </Link>
                        <button
                          type="button"
                          className={`completion-btn${isDone ? ' completion-btn--done' : ''}`}
                          onClick={() => void toggleDone(item.slug)}
                          aria-pressed={isDone}
                        >
                          {isDone && <CheckIcon size={12} />}
                          {isDone ? 'Completed' : 'Mark done'}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p style={{ marginTop: 24 }}>
                  No tutorials matched “{query}”. Try clearing the filter.
                </p>
              )}
            </div>

            <h2 id="earlier-tutorial-series">Academic year archives</h2>
            <p>Course packs and lecture notebooks organised by academic year.</p>

            <h2 id="browse-by-academic-year">Browse by academic year</h2>
            <div className="society-archive-directory">
              {archiveYears.map((yr) => (
                <Link
                  key={yr.slug}
                  className="archive-year-link"
                  to={`/our-initiatives/tutorials/${yr.slug}/`}
                >
                  <span>{yr.shortLabel}</span>
                  <ArrowRightIcon />
                </Link>
              ))}
            </div>

            <h2 id="earlier-series-on-github">Earlier series</h2>
            {EARLIER_GITHUB_SERIES.length > 0 ? (
              <ul>
                {EARLIER_GITHUB_SERIES.map((series) => (
                  <li key={series.label}>
                    <a href={series.url} target="_blank" rel="noopener noreferrer">
                      {series.label} <ExternalLinkIcon size={11} />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p style={{ color: 'var(--soc-muted)', fontSize: 14 }}>
                Earlier repository series will appear here once past seasons are archived.
              </p>
            )}
          </div>
        </article>

        <footer className="society-document__footer">
          <Link className="society-text-link" to="/our-initiatives/">
            Back to Our Initiatives <ArrowRightIcon />
          </Link>
        </footer>
      </div>
    </main>
  );
}
