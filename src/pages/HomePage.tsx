import { useEffect, useState } from 'react';
import { ArrowRightIcon, ClubEmblem, ExternalLinkIcon } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import { CLUB_INFO, INSTITUTION_SEALS } from '../data/clubData';
import { Link } from '../router/Router';
import { clubDataService } from '../services/clubDataService';

const LINKEDIN_HIGHLIGHT_URL =
  'https://www.linkedin.com/posts/fet-ai-club-university-of-buea_buildingai-safety-governance-activity-7536351526819352577-3Vep';

const TERM_TRACKS = [
  {
    id: 'labs',
    label: 'Weekly ML Labs',
    title: 'Hands-on Machine Learning & AI Sessions',
    detail:
      'Build Python & NumPy foundations, regression & classification baselines, and applied ML pipelines in live guided notebooks.',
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

interface GalleryItem {
  src: string;
  title: string;
  caption: string;
  tag: string;
  href?: string;
}

const COMMUNITY_GALLERY: GalleryItem[] = [
  {
    src: '/gallery/kwifon-group-photo.jpg',
    title: 'Building AI Safety & Governance',
    caption:
      'FET AI Club members with the Kwifon AI Safety team at the University of Buea after a joint session on safe, accountable AI.',
    tag: 'AI Safety · Kwifon',
    href: LINKEDIN_HIGHLIGHT_URL,
  },
  {
    src: '/gallery/kwifon-session-speakers.jpg',
    title: 'Kwifon Guest Facilitators',
    caption:
      'Speakers sharing practical perspectives on AI safety, governance, and opportunities for African student researchers.',
    tag: 'Guest Session',
    href: LINKEDIN_HIGHLIGHT_URL,
  },
  {
    src: '/gallery/numpy-workshop-presenter.jpg',
    title: 'Live NumPy & Python Lab',
    caption:
      'Walking through array operations and scientific computing live on the projector during our hands-on weekly workshop.',
    tag: 'Hands-on Lab',
  },
  {
    src: '/gallery/hands-on-coding-room.jpg',
    title: 'Code Together, Build Together',
    caption:
      'Engineering students writing and debugging Python & ML code side by side with peer facilitators at FET.',
    tag: 'Workshop',
  },
  {
    src: '/gallery/session-audience.jpg',
    title: 'Engaged FET Community',
    caption:
      'Packed hall of curious students from across the Faculty of Engineering & Technology learning and asking sharp questions.',
    tag: 'Campus Meetup',
  },
  {
    src: '/gallery/peer-mentoring-session.jpg',
    title: 'Peer Mentoring on Campus',
    caption:
      'One-on-one support and live explanations so beginners with no prior AI experience can catch up fast.',
    tag: 'Mentorship',
  },
  {
    src: '/gallery/guest-speaker-lukong.jpg',
    title: 'Guest Speaker · Engr Lukong Isaac',
    caption:
      'Software Engineer (10+ years experience, FET Alumnus 2011 Batch) — Wednesday, 2 December 2026 at 1:00 PM, BFF Hall 2.',
    tag: 'Tech Talk',
  },
  {
    src: '/gallery/first-meeting-flyer.jpg',
    title: 'First General Meeting',
    caption:
      'Launch meetup on Wednesday, 18th November 2026 at 1:00 PM — open to all FET students, no prior AI experience required.',
    tag: 'Milestone',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    num: '01',
    title: 'Request Membership',
    detail:
      'Submit your name, department, email, and WhatsApp in under a minute on the Join page.',
    to: '/connect/',
    cta: 'Join now',
  },
  {
    num: '02',
    title: 'Get Approved & Access Portal',
    detail:
      'Once an admin verifies your request, you receive an email unlocking QR attendance and your personal profile.',
    to: '/portal/',
    cta: 'Open portal',
  },
  {
    num: '03',
    title: 'Learn, Build & Compete',
    detail:
      'Attend hands-on ML labs, join FET Labs project squads, and climb the monthly Quiz Arena leaderboard.',
    to: '/quiz/',
    cta: 'Play Quiz Arena',
  },
] as const;

const ML_APPLICATIONS = [
  {
    title: 'Computer Vision & Edge AI',
    detail: 'Image classification, object detection, and efficient models on constrained hardware.',
  },
  {
    title: 'LLMs & Intelligent Tools',
    detail: 'Retrieval-augmented apps, grounding, evaluation harnesses, and student-built assistants.',
  },
  {
    title: 'Data Science & Forecasting',
    detail: 'Classical ML baselines, feature engineering, predictive maintenance, and campus analytics.',
  },
  {
    title: 'AI Safety & Governance',
    detail: 'Understanding model failure modes, interpretability, and responsible deployment with Kwifon.',
  },
] as const;

const HOME_FAQS = [
  {
    q: 'Do I need prior AI or Machine Learning experience to join?',
    a: 'No. We welcome students from all FET departments and levels. Our workshops start from Python and NumPy fundamentals before moving into neural networks and applied projects.',
  },
  {
    q: 'How does membership approval work?',
    a: 'After you submit the registration form at /connect/, an admin reviews your request. You receive a confirmation email once approved, which unlocks your Member Portal, QR check-in, and Quiz Arena.',
  },
  {
    q: 'How do QR attendance and the Quiz Arena leaderboard work?',
    a: 'During sessions, facilitators display a session QR code (or session ID) that approved members scan in the portal to log attendance. Live Quiz Arena rounds award speed-based points tracked monthly and globally.',
  },
  {
    q: 'Can external organizations or alumni support or partner with the club?',
    a: 'Yes! Visit our Partners page (/partners/) to see current collaborators like Kwifon, or our Support page (/donate/) to contribute equipment, mentorship, talks, or funding.',
  },
] as const;

export function HomePage() {
  const [activeTrack, setActiveTrack] = useState<'labs' | 'research' | 'hack'>('labs');
  const [completedCount, setCompletedCount] = useState(0);
  const [totalTutorials, setTotalTutorials] = useState(4);
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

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
          <Link className="society-button" to="/connect/">
            Join the club <ArrowRightIcon />
          </Link>
          <Link
            className="society-button society-button--secondary"
            to="/our-initiatives/tutorials/"
          >
            Explore tutorials <ArrowRightIcon />
          </Link>
          <Link className="society-text-link" to="/our-initiatives/opportunities/">
            Events &amp; schedule <ArrowRightIcon />
          </Link>
        </div>

        <div className="campus-strip" aria-label="Partners and Institutions">
          {INSTITUTION_SEALS.map((seal) => (
            <Link
              key={seal.id}
              to="/partners/"
              className="campus-strip__item"
              title={seal.name}
              style={{ textDecoration: 'none' }}
            >
              <span className="campus-strip__logo">
                <img src={seal.src} alt={seal.alt} width={26} height={26} />
              </span>
              <span>{seal.abbr}</span>
            </Link>
          ))}
        </div>
      </header>

      <section className="society-section pulse-strip" aria-label="Active this term at FET">
        <div className="pulse-metrics">
          <div className="pulse-metric pulse-metric--gold">
            <div className="pulse-metric__value">5</div>
            <div className="pulse-metric__label">Applied build domains</div>
          </div>
          <div className="pulse-metric pulse-metric--teal">
            <div className="pulse-metric__value">{totalTutorials}+</div>
            <div className="pulse-metric__label">Interactive tutorial decks</div>
          </div>
          <div className="pulse-metric pulse-metric--cobalt">
            <div className="pulse-metric__value">Weekly</div>
            <div className="pulse-metric__label">Hands-on campus labs</div>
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

      {/* How It Works — 3-step onboarding strip inspired by Python Cameroon */}
      <section className="society-section home-steps-section" aria-labelledby="how-it-works-title">
        <div className="home-section-head">
          <h2 id="how-it-works-title">How to get started</h2>
          <p>Three simple steps from visitor to active FET AI Club builder.</p>
        </div>
        <div className="home-steps-grid">
          {HOW_IT_WORKS_STEPS.map((step) => (
            <div key={step.num} className="home-step-card">
              <span className="home-step-card__num">{step.num}</span>
              <h3>{step.title}</h3>
              <p>{step.detail}</p>
              <Link to={step.to} className="society-text-link">
                {step.cta} <ArrowRightIcon />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Applied ML Focus Grid */}
      <section className="society-section home-apps-section" aria-labelledby="ml-apps-title">
        <div className="home-section-head">
          <h2 id="ml-apps-title">What we build with ML &amp; AI</h2>
          <p>Hands-on focus areas guiding our weekly labs, tutorials, and FET Labs squads.</p>
        </div>
        <div className="home-apps-grid">
          {ML_APPLICATIONS.map((app) => (
            <div key={app.title} className="home-app-card">
              <h3>{app.title}</h3>
              <p>{app.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Community Moments (Python Cameroon-inspired energetic community proof) */}
      <section className="society-section home-gallery-section" aria-labelledby="gallery-title">
        <div className="home-gallery-head">
          <div>
            <h2 id="gallery-title">Inside FET AI Club</h2>
            <p>
              Real sessions, workshops, guest talks, and our joint AI safety event with{' '}
              <Link to="/partners/" style={{ textDecoration: 'underline' }}>
                Kwifon
              </Link>{' '}
              at the University of Buea.
            </p>
          </div>
          <a
            href={LINKEDIN_HIGHLIGHT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="society-text-link"
          >
            View LinkedIn post <ExternalLinkIcon />
          </a>
        </div>

        <div className="home-gallery-grid">
          {COMMUNITY_GALLERY.map((item) => (
            <figure key={item.src} className="home-gallery-card">
              <button
                type="button"
                className="home-gallery-card__media"
                onClick={() => setLightboxItem(item)}
                aria-label={`Open photo: ${item.title}`}
              >
                <img src={item.src} alt={item.caption} loading="lazy" />
                <span className="home-gallery-card__tag">{item.tag}</span>
              </button>
              <figcaption className="home-gallery-card__body">
                <h3>{item.title}</h3>
                <p>{item.caption}</p>
                {item.href && (
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="home-gallery-card__link"
                  >
                    Read post on LinkedIn <ExternalLinkIcon />
                  </a>
                )}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="society-quote society-section" aria-label="Club motto">
        <blockquote>
          <p>{CLUB_INFO.quote.text}</p>
          <footer>
            {CLUB_INFO.quote.author}
            <span>{CLUB_INFO.quote.role}</span>
          </footer>
        </blockquote>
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
          <Link to="/partners/">
            <div>
              <h3>Partners &amp; Ecosystem</h3>
              <p>Meet Kwifon, UB, FET, and FETSA collaborating with our student community.</p>
            </div>
            <ArrowRightIcon />
          </Link>
        </div>
      </nav>

      {/* Interactive FAQ Accordion */}
      <section className="society-section home-faq-section" aria-labelledby="home-faq-title">
        <div className="home-section-head">
          <h2 id="home-faq-title">Frequently asked questions</h2>
          <p>Everything you need to know about joining and contributing to our community.</p>
        </div>
        <div className="home-faq-list">
          {HOME_FAQS.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div key={item.q} className={`home-faq-item${isOpen ? ' home-faq-item--open' : ''}`}>
                <button
                  type="button"
                  className="home-faq-item__q"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                >
                  <span>{item.q}</span>
                  <span className="home-faq-item__icon" aria-hidden="true">
                    {isOpen ? '−' : '+'}
                  </span>
                </button>
                {isOpen && <p className="home-faq-item__a">{item.a}</p>}
              </div>
            );
          })}
        </div>
      </section>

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

      {lightboxItem && (
        <div
          className="home-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title}
          onClick={() => setLightboxItem(null)}
        >
          <div className="home-lightbox__content" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="home-lightbox__close"
              onClick={() => setLightboxItem(null)}
              aria-label="Close photo preview"
            >
              ×
            </button>
            <img src={lightboxItem.src} alt={lightboxItem.caption} />
            <div className="home-lightbox__caption">
              <h3>{lightboxItem.title}</h3>
              <p>{lightboxItem.caption}</p>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
