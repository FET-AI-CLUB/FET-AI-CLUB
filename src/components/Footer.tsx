import { CLUB_INFO, INSTITUTION_SEALS } from '../data/clubData';
import { Link } from '../router/Router';
import { ArrowRightIcon, ExternalLinkIcon } from './Icons';

export function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="footer footer--signature">
      <div className="footer__inner">
        <div className="footer__top-grid">
          {/* Signature Brand & Institutional Identity Column */}
          <div className="footer__brand-col">
            <div className="footer__brand-head">
              <img
                src="/logo-mark-dark.png"
                alt="FET Artificial Intelligence Club Emblem"
                width={54}
                height={37}
                className="footer__club-logo"
              />
              <div>
                <div className="footer__brand-name">{CLUB_INFO.fullName}</div>
                <div className="footer__brand-sub">
                  {CLUB_INFO.faculty} · {CLUB_INFO.school}
                </div>
              </div>
            </div>

            <p className="footer__brand-desc">
              A student-led community under <strong>{CLUB_INFO.association}</strong> focused
              primarily on <strong>Machine Learning</strong> — turning mathematical foundations into
              reproducible models, student research, and real engineering tools in Buea.
            </p>

            <div className="footer__cta-row">
              <Link className="footer__cta-btn footer__cta-btn--primary" to="/connect/">
                Join ML Track <ArrowRightIcon />
              </Link>
              <Link className="footer__cta-btn" to="/portal/">
                Member Portal
              </Link>
            </div>

            <div className="footer__seals-block" aria-label="Affiliated university and student bodies">
              <span className="footer__seals-label">Affiliated With</span>
              <div className="footer__seals-row">
                {INSTITUTION_SEALS.map((seal) => (
                  <div key={seal.id} className="footer__seal-card" title={seal.name}>
                    <span className="footer__seal-frame">
                      <img src={seal.src} alt={seal.alt} width={34} height={34} />
                    </span>
                    <span className="footer__seal-abbr">{seal.abbr}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 3 Clean Navigation Columns */}
          <div className="footer__links">
            <div>
              <div className="footer__title">Machine Learning &amp; Labs</div>
              <ul className="footer__items">
                <li className="footer__item">
                  <Link className="footer__link-item" to="/our-initiatives/tutorials/">
                    ML Tutorials &amp; Decks
                  </Link>
                </li>
                <li className="footer__item">
                  <Link className="footer__link-item" to="/our-initiatives/fet-labs/">
                    FET Research Labs
                  </Link>
                </li>
                <li className="footer__item">
                  <Link className="footer__link-item" to="/our-initiatives/">
                    FET HackAI
                  </Link>
                </li>
                <li className="footer__item">
                  <Link className="footer__link-item" to="/our-initiatives/opportunities/">
                    Events &amp; Opportunities
                  </Link>
                </li>
                <li className="footer__item">
                  <Link className="footer__link-item" to="/our-initiatives/journal-club/">
                    Journal Club Archive
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="footer__title">Community &amp; Portal</div>
              <ul className="footer__items">
                <li className="footer__item">
                  <Link className="footer__link-item" to="/connect/">
                    Member Registration
                  </Link>
                </li>
                <li className="footer__item">
                  <Link className="footer__link-item" to="/portal/">
                    Member Portal &amp; QR Check-in
                  </Link>
                </li>
                <li className="footer__item">
                  <Link className="footer__link-item" to="/quiz/">
                    Live Quiz Arena
                  </Link>
                </li>
                <li className="footer__item">
                  <a
                    href={CLUB_INFO.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="footer__link-item"
                  >
                    GitHub <ExternalLinkIcon />
                  </a>
                </li>
                <li className="footer__item">
                  <a
                    href={CLUB_INFO.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="footer__link-item"
                  >
                    LinkedIn <ExternalLinkIcon />
                  </a>
                </li>
                <li className="footer__item">
                  <a href={`mailto:${CLUB_INFO.email}`} className="footer__link-item">
                    {CLUB_INFO.email} <ExternalLinkIcon />
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <div className="footer__title">Club &amp; Stories</div>
              <ul className="footer__items">
                <li className="footer__item">
                  <Link className="footer__link-item" to="/about-us/">
                    About FET AI Club
                  </Link>
                </li>
                <li className="footer__item">
                  <Link className="footer__link-item" to="/about-us/#core-team">
                    Core Team
                  </Link>
                </li>
                <li className="footer__item">
                  <Link className="footer__link-item" to="/about-us/#principles">
                    Club Principles
                  </Link>
                </li>
                <li className="footer__item">
                  <Link className="footer__link-item" to="/blog/">
                    Engineering Blog
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="footer__bottom footer__bottom--bar">
          <div className="footer__copyright">
            Copyright © {new Date().getFullYear()} {CLUB_INFO.fullName} · University of Buea (FET · FETSA)
          </div>
          <div className="footer__bottom-meta">
            <span className="footer__focus-pill">Primary Focus: Machine Learning</span>
            <button
              type="button"
              className="footer__top-btn"
              onClick={scrollToTop}
              aria-label="Scroll back to top"
            >
              Back to top ↑
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
