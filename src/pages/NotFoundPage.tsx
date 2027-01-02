import { ArrowRightIcon } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import { Link, useLocation } from '../router/Router';

export function NotFoundPage() {
  const { pathname } = useLocation();

  return (
    <main className="society-page">
      <section
        className="society-home-hero"
        style={{ minHeight: '62vh', justifyContent: 'center' }}
        aria-labelledby="not-found-title"
      >
        <OrbitalField compact />
        <p
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 15,
            fontWeight: 700,
            letterSpacing: '0.12em',
            color: 'var(--soc-accent)',
            textTransform: 'uppercase',
            marginBottom: 10,
          }}
        >
          Error 404
        </p>
        <h1 id="not-found-title">Page not found</h1>
        <p style={{ maxWidth: 540 }}>
          The page <code style={{ fontFamily: 'var(--font-mono)' }}>{pathname}</code> does not
          exist or has been moved.
        </p>
        <div className="society-actions" style={{ marginTop: 24 }}>
          <Link className="society-button" to="/">
            Back to Home <ArrowRightIcon />
          </Link>
          <Link className="society-button society-button--secondary" to="/our-initiatives/tutorials/">
            Browse Tutorials <ArrowRightIcon />
          </Link>
        </div>
      </section>
    </main>
  );
}
