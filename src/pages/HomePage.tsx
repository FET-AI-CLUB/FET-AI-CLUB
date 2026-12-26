import { useEffect, useState } from 'react';
import { ArrowRightIcon, ClubEmblem } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import { CLUB_INFO, INSTITUTION_SEALS } from '../data/clubData';
import { Link } from '../router/Router';
import { clubDataService } from '../services/clubDataService';

const TERM_TRACKS = [
  {
    id: 'labs',
    label: 'Weekly ML Labs',
    title: 'Hands-on Machine Learning & AI Sessions',
    detail:
      'Thursdays at 17:30 · Build regression & classification baselines, neural networks from scratch, and applied ML pipelines in live guided notebooks.',
    ctaLabel: 'Open ML tutorials',
    to: '/our-initiatives/tutorials/',
  },
  {
    id: 'research',
    label: 'FET Labs Squads',
    title: '10-Week Applied Research Sprints',
    detail:
      'Form 3–5 person interdisciplinary teams across Edge AI, Safety & Interpretability, and Engineering Systems.',
    ctaLabel: 'Explore FET Labs',
    to: '/our-initiatives/fet-labs/',
  },
  {
    id: 'hack',
    label: 'FET HackAI',
    title: '48-Hour Student AI Hackathon',
    detail:
      'Prototype grounded campus and engineering tools with peer mentors, evaluation harnesses, and showcase demos.',
    ctaLabel: 'View schedule',
    to: '/our-initiatives/opportunities/',
  },
] as const;

export function HomePage() {
  const [activeTrack, setActiveTrack] = useState<'labs' | 'research' | 'hack'>('labs');
  const [completedCount, setCompletedCount] = useState(0);
  const [totalTutorials, setTotalTutorials] = useState(4);

  useEffect(() => {
    let active = true;
    Promise.all([
      clubDataService.getTutorials(),
      clubDataService.getCompletedTutorialSlugs(),
    ]).then(([tuts, done]) => {
      if (!active) return;
      setTotalTutorials(tuts.length);
      setCompletedCount(done.length);
    });
    return () => {
      active = false;
    };
  }, []);

  const current = TERM_TRACKS.find((t) => t.id === activeTrack) ?? TERM_TRACKS[0];

  return (
    <main className="society-page">
      <header className="society-home-hero">
        <OrbitalField />
        <span className="society-emblem-wrap">
          <ClubEmblem width={118} />
        </span>
        <h1>
          FET Artificial
          <br />
          Intelligence Club
        </h1>
        <p>{CLUB_INFO.tagline}</p>
        <div className="society-actions">
          <Link className="society-button" to="/our-initiatives/tutorials/">
            Explore tutorials &amp; notes <ArrowRightIcon />
          </Link>
          <Link
            className="society-button society-button--secondary"
            to="/our-initiatives/opportunities/"
          >
            Events &amp; opportunities <ArrowRightIcon />
          </Link>
          <Link className="society-text-link" to="/connect/">
            Join the club <ArrowRightIcon />
          </Link>
        </div>

        <div className="campus-strip" aria-label="University of Buea, FET and FETSA affiliations">
          {INSTITUTION_SEALS.map((seal) => (
            <span key={seal.id} className="campus-strip__item" title={seal.name}>
              <span className="campus-strip__logo">
                <img src={seal.src} alt={seal.alt} width={26} height={26} />
              </span>
              <span>{seal.abbr}</span>
            </span>
          ))}
          <span className="campus-strip__ml-tag">Focus: Machine Learning</span>
        </div>
      </header>

      <section className="society-quote society-section" aria-label="Club motto">
        <blockquote>
          <p>{CLUB_INFO.quote.text}</p>
          <footer>
            {CLUB_INFO.quote.author}
            <span>{CLUB_INFO.quote.role}</span>
          </footer>
        </blockquote>
      </section>

      <section className="society-section pulse-strip" aria-label="Active this term at FET">
        <div className="pulse-metrics">
          <div className="pulse-metric">
            <div className="pulse-metric__value">4</div>
            <div className="pulse-metric__label">Engineering research pillars</div>
          </div>
          <div className="pulse-metric">
            <div className="pulse-metric__value">{totalTutorials}+</div>
            <div className="pulse-metric__label">Interactive tutorial decks</div>
          </div>
          <div className="pulse-metric">
            <div className="pulse-metric__value">Weekly</div>
            <div className="pulse-metric__label">Campus build &amp; paper labs</div>
          </div>
          <div className="pulse-metric">
            <div className="pulse-metric__value">
              {completedCount}/{totalTutorials}
            </div>
            <div className="pulse-metric__label">Your tutorials completed</div>
          </div>
        </div>

        <div className="pulse-tabs">
          <h2 style={{ fontSize: 30 }}>Active this term</h2>
          <div className="tutorial-filter-pills" role="tablist" aria-label="Club tracks">
            {TERM_TRACKS.map((track) => (
              <button
                key={track.id}
                type="button"
                role="tab"
                aria-selected={activeTrack === track.id}
                className={`filter-pill${activeTrack === track.id ? ' filter-pill--active' : ''}`}
                onClick={() => setActiveTrack(track.id)}
              >
                {track.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pulse-tab-panel" role="tabpanel">
          <div>
            <h3>{current.title}</h3>
            <p>{current.detail}</p>
          </div>
          <Link className="society-text-link" to={current.to}>
            {current.ctaLabel} <ArrowRightIcon />
          </Link>
        </div>
      </section>

      <nav
        className="society-section society-home-directory"
        aria-labelledby="home-directory-title"
      >
        <h2 id="home-directory-title">Explore the club</h2>
        <div className="society-home-directory__pages">
          <Link to="/our-initiatives/tutorials/">
            <div>
              <h3>Machine Learning Tutorials</h3>
              <p>Core ML notebooks, regression, deep learning decks and self-study checks.</p>
            </div>
            <ArrowRightIcon />
          </Link>
          <Link to="/our-initiatives/">
            <div>
              <h3>Our Initiatives</h3>
              <p>Research with FET Labs. Build together at FET HackAI.</p>
            </div>
            <ArrowRightIcon />
          </Link>
          <Link to="/our-initiatives/opportunities/">
            <div>
              <h3>Events &amp; opportunities</h3>
              <p>Our campus calendar, workshops and engineering fellowships.</p>
            </div>
            <ArrowRightIcon />
          </Link>
          <Link to="/about-us/">
            <div>
              <h3>About Us</h3>
              <p>Our goals, ethical principles and the students leading the club.</p>
            </div>
            <ArrowRightIcon />
          </Link>
        </div>
      </nav>

      <aside className="society-section society-home-news" aria-label="FET Research Labs">
        <div>
          <h2>FET Research Labs · 2026/27 ML Cohort</h2>
          <p>
            Join an interdisciplinary University of Buea student squad working on machine learning
            foundations, edge vision, and applied engineering systems.
          </p>
        </div>
        <Link className="society-text-link" to="/our-initiatives/fet-labs/">
          Explore FET Labs <ArrowRightIcon />
        </Link>
      </aside>
    </main>
  );
}
