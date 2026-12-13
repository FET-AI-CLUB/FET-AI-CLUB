import { useEffect, useState } from 'react';
import { ArrowRightIcon } from '../components/Icons';
import { JOURNAL_CLUB_ARCHIVE, type JournalEntry } from '../data/clubData';
import { Link } from '../router/Router';
import { clubDataService } from '../services/clubDataService';

export function JournalClubPage() {
  const [entries, setEntries] = useState<JournalEntry[]>(JOURNAL_CLUB_ARCHIVE);

  useEffect(() => {
    let active = true;
    clubDataService.getJournalEntries().then((list) => {
      if (active) setEntries(list);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="society-page society-document-page">
      <div className="society-document">
        <nav className="society-document__nav" aria-label="Resource navigation">
          <Link to="/our-initiatives/">Our Initiatives</Link>
          <Link to="/our-initiatives/journal-club/">Journal Club</Link>
        </nav>

        <article>
          <div className="markdown">
            <h1>Journal Club archive</h1>
            <p>
              Notes, critical discussions and reading guides from FET AI Club’s paper reading
              sessions.
            </p>

            <ul className="material-list">
              {entries.map((entry) => (
                <li key={entry.id}>
                  <div className="material-link" style={{ alignItems: 'flex-start' }}>
                    <div>
                      <strong>{entry.title}</strong>
                      <span className="material-metadata">
                        {entry.paper} · {entry.date} · {entry.presenter}
                      </span>
                      <p style={{ marginTop: 10, fontSize: 15 }}>{entry.summary}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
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
