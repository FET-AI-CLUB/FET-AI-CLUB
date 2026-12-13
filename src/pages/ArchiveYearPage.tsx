import { ArrowRightIcon, ExternalLinkIcon } from '../components/Icons';
import { Link } from '../router/Router';
import { clubDataService } from '../services/clubDataService';

export function ArchiveYearPage({ yearSlug }: { yearSlug: string }) {
  const archive = clubDataService.getArchiveBySlug(yearSlug);

  if (!archive) {
    return (
      <main className="society-page society-document-page">
        <div className="society-document">
          <div className="markdown">
            <h1>Archive not found</h1>
            <p>We could not find tutorial records for academic year “{yearSlug}”.</p>
          </div>
          <footer className="society-document__footer">
            <Link className="society-text-link" to="/our-initiatives/tutorials/">
              Back to tutorials <ArrowRightIcon />
            </Link>
          </footer>
        </div>
      </main>
    );
  }

  return (
    <main className="society-page society-document-page">
      <div className="society-document">
        <nav className="society-document__nav" aria-label="Resource navigation">
          <Link to="/our-initiatives/">Our Initiatives</Link>
          <Link to="/our-initiatives/tutorials/">Tutorials</Link>
          <Link to={`/our-initiatives/tutorials/${archive.slug}/`}>
            Archived material {archive.label}
          </Link>
        </nav>

        <div className="society-archive-status">
          <strong>
            Past sessions · {archive.label}
            <span>Self-study archive</span>
          </strong>
          <p>Dates, team roles and external links are preserved for historical reference.</p>
        </div>

        <article>
          <div className="markdown">
            <h1>Machine learning tutorials {archive.label}</h1>
            <p>{archive.description}</p>

            <h2>Session materials</h2>
            <ul className="material-list">
              {archive.sessions.map((session) => (
                <li key={session.number}>
                  <div className="material-link" style={{ cursor: 'default' }}>
                    <span>
                      <strong>
                        {session.number}: {session.title}
                      </strong>
                      <span className="material-metadata">
                        {session.topic} — {session.notesSummary}
                      </span>
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            <p>
              <a href={archive.repoUrl} target="_blank" rel="noopener noreferrer">
                View the original notebook repository <ExternalLinkIcon size={11} />
              </a>
            </p>
          </div>
        </article>

        <footer className="society-document__footer">
          <Link className="society-text-link" to="/our-initiatives/tutorials/">
            Back to tutorials <ArrowRightIcon />
          </Link>
        </footer>
      </div>
    </main>
  );
}
