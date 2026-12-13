import { CLUB_INFO } from '../data/clubData';
import { Link } from '../router/Router';
import { ExternalLinkIcon } from './Icons';

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer__inner">
        <div className="footer__links">
          <div>
            <div className="footer__title">Our Initiatives</div>
            <ul className="footer__items">
              <li className="footer__item">
                <Link className="footer__link-item" to="/our-initiatives/tutorials/">
                  Tutorials
                </Link>
              </li>
              <li className="footer__item">
                <Link className="footer__link-item" to="/our-initiatives/fet-labs/">
                  FET Labs
                </Link>
              </li>
              <li className="footer__item">
                <Link className="footer__link-item" to="/our-initiatives/">
                  FET HackAI
                </Link>
              </li>
              <li className="footer__item">
                <Link className="footer__link-item" to="/our-initiatives/opportunities/">
                  Opportunities
                </Link>
              </li>
              <li className="footer__item">
                <Link className="footer__link-item" to="/our-initiatives/journal-club/">
                  Journal Club archive
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <div className="footer__title">Community</div>
            <ul className="footer__items">
              <li className="footer__item">
                <Link className="footer__link-item" to="/connect/">
                  Member Registration
                </Link>
              </li>
              <li className="footer__item">
                <Link className="footer__link-item" to="/portal/">
                  Member Portal &amp; Check-in
                </Link>
              </li>
              <li className="footer__item">
                <Link className="footer__link-item" to="/quiz/">
                  Quiz Arena
                </Link>
              </li>
              <li className="footer__item">
                <Link className="footer__link-item" to="/our-initiatives/opportunities/">
                  Events calendar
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
                  Email Core Team <ExternalLinkIcon />
                </a>
              </li>
            </ul>
          </div>

          <div>
            <div className="footer__title">More</div>
            <ul className="footer__items">
              <li className="footer__item">
                <Link className="footer__link-item" to="/about-us/">
                  About Us &amp; Core Team
                </Link>
              </li>
              <li className="footer__item">
                <Link className="footer__link-item" to="/blog/">
                  Blog
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer__bottom">
          <div className="footer__copyright">
            Copyright © {new Date().getFullYear()} {CLUB_INFO.fullName}
          </div>
        </div>
      </div>
    </footer>
  );
}
