import { useEffect, useState } from 'react';
import { ArrowRightIcon, CheckIcon } from '../components/Icons';
import type { TutorialItem } from '../data/clubData';
import { Link } from '../router/Router';
import { clubDataService } from '../services/clubDataService';

export function TutorialDetailPage({ slug }: { slug: string }) {
  const [tutorial, setTutorial] = useState<TutorialItem | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [slideIdx, setSlideIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [completedSlugs, setCompletedSlugs] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      clubDataService.getTutorialBySlug(slug),
      clubDataService.getCompletedTutorialSlugs(),
    ]).then(([item, done]) => {
      if (!active) return;
      setTutorial(item);
      setCompletedSlugs(done);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <main className="society-page resource-page">
        <p>Loading tutorial module...</p>
      </main>
    );
  }

  if (!tutorial) {
    return (
      <main className="society-page resource-page">
        <div className="resource-header">
          <Link className="society-text-link" to="/our-initiatives/tutorials/">
            Back to tutorials <ArrowRightIcon />
          </Link>
          <h1>Tutorial not found</h1>
          <p>The requested tutorial module does not exist in the current catalog.</p>
        </div>
      </main>
    );
  }

  const slide = tutorial.slides[slideIdx] ?? tutorial.slides[0];
  const total = tutorial.slides.length;
  const isCompleted = completedSlugs.includes(tutorial.slug);

  const toggleCompletion = async () => {
    const updated = await clubDataService.toggleTutorialCompleted(tutorial.slug);
    setCompletedSlugs(updated);
  };

  const copyCode = async () => {
    if (!slide?.code) return;
    try {
      await navigator.clipboard.writeText(slide.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="society-page resource-page">
      <nav className="society-document__nav" aria-label="Breadcrumb">
        <Link to="/our-initiatives/">Our Initiatives</Link>
        <Link to="/our-initiatives/tutorials/">Tutorials</Link>
        <Link to={`/learn/tutorials/${tutorial.slug}/`}>{tutorial.title}</Link>
      </nav>

      <header className="resource-header">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <p style={{ color: 'var(--soc-accent)', fontWeight: 500, margin: 0 }}>
            {tutorial.series} · {tutorial.sessionLabel}
          </p>
          <button
            type="button"
            className={`completion-btn${isCompleted ? ' completion-btn--done' : ''}`}
            onClick={() => void toggleCompletion()}
            aria-pressed={isCompleted}
          >
            {isCompleted && <CheckIcon size={12} />}
            {isCompleted ? 'Completed module' : 'Mark module completed'}
          </button>
        </div>
        <h1>{tutorial.title}</h1>
        <p>{tutorial.summary}</p>
      </header>

      {slide && (
        <section className="slide-viewer" aria-label="Interactive tutorial slide deck">
          <div className="slide-stage">
            <div className="slide-stage__kicker">{slide.kicker}</div>
            <h2>{slide.heading}</h2>
            {slide.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            {slide.code && (
              <div>
                <pre className="slide-stage__code">
                  <code>{slide.code}</code>
                </pre>
                <button
                  type="button"
                  className="society-button society-button--secondary"
                  style={{ marginTop: 12, minHeight: 38, padding: '8px 16px' }}
                  onClick={copyCode}
                >
                  {copied ? 'Copied snippet' : 'Copy Python snippet'}
                </button>
              </div>
            )}
          </div>

          <div className="slide-controls">
            <button
              type="button"
              disabled={slideIdx === 0}
              onClick={() => setSlideIdx((idx) => Math.max(0, idx - 1))}
            >
              Previous Slide
            </button>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
              <span>
                Slide {slideIdx + 1} of {total}
              </span>
              <select
                aria-label="Jump to slide"
                value={slideIdx}
                onChange={(e) => setSlideIdx(Number(e.target.value))}
              >
                {tutorial.slides.map((s, idx) => (
                  <option key={idx} value={idx}>
                    {idx + 1}. {s.heading}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              disabled={slideIdx >= total - 1}
              onClick={() => setSlideIdx((idx) => Math.min(total - 1, idx + 1))}
            >
              Next Slide
            </button>
          </div>
        </section>
      )}

      {tutorial.conceptCheck?.question && (
        <section className="concept-check" aria-label="Concept check">
          <h3>Concept check</h3>
          <p style={{ color: 'var(--soc-text)', fontWeight: 500 }}>{tutorial.conceptCheck.question}</p>

          <div className="concept-check__options">
            {tutorial.conceptCheck.options.map((opt, idx) => {
              const isPicked = selectedOption === idx;
              const isCorrect = idx === tutorial.conceptCheck.correctIndex;
              let extraClass = '';
              if (selectedOption !== null) {
                if (isCorrect) extraClass = ' quiz-option--correct';
                else if (isPicked) extraClass = ' quiz-option--wrong';
              }
              return (
                <button
                  key={idx}
                  type="button"
                  className={`quiz-option${extraClass}`}
                  onClick={() => setSelectedOption(idx)}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {selectedOption !== null && (
            <p style={{ marginTop: 14, fontSize: 14, color: 'var(--soc-accent)' }}>
              {selectedOption === tutorial.conceptCheck.correctIndex ? 'Correct — ' : 'Not quite — '}
              {tutorial.conceptCheck.explanation}
            </p>
          )}
        </section>
      )}

      <div className="provenance-box">
        <p>
          <strong>Metadata:</strong> {tutorial.metadata} · Category: {tutorial.category}
        </p>
        <p>
          Maintained by the FET Artificial Intelligence Club Curriculum Team via Supabase.
        </p>
      </div>

      <footer className="society-document__footer">
        <Link className="society-text-link" to="/our-initiatives/tutorials/">
          Back to tutorials <ArrowRightIcon />
        </Link>
      </footer>
    </main>
  );
}
