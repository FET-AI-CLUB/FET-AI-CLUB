import { CLUB_INFO } from '../data/clubData';
import { Link } from '../router/Router';
import { ArrowRightIcon, ExternalLinkIcon } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';

interface PartnerEntry {
  id: string;
  name: string;
  category: string;
  logo: string;
  alt: string;
  description: string;
  url?: string;
  urlLabel?: string;
}

const PARTNERS: PartnerEntry[] = [
  {
    id: 'kwifon',
    name: 'Kwifon',
    category: 'AI Safety Partner',
    logo: '/logo-kwifon.png',
    alt: 'Kwifon official logo',
    description:
      'Kwifon builds bilingual (English & French) university-based AI safety study groups across Africa — helping students learn how AI systems fail, how to make them safe, and how to govern them responsibly through structured reading groups and supervised research.',
    url: 'https://kwifon.com/',
    urlLabel: 'Visit kwifon.com',
  },
  {
    id: 'ub',
    name: 'University of Buea',
    category: 'Host University',
    logo: '/logo-ub.png',
    alt: 'University of Buea official crest',
    description:
      'Our host institution in Buea, Cameroon, providing the academic community where students across departments collaborate on machine learning education, applied research, and open-source engineering.',
  },
  {
    id: 'fet',
    name: 'Faculty of Engineering & Technology (FET)',
    category: 'Host Faculty',
    logo: '/logo-fet.png',
    alt: 'Faculty of Engineering and Technology official seal',
    description:
      'The Faculty of Engineering and Technology at the University of Buea — home to our weekly workshops, student labs, hardware experiments, and engineering hackathons.',
  },
  {
    id: 'fetsa',
    name: 'FET Students Association (FETSA)',
    category: 'Student Ecosystem',
    logo: '/logo-fetsa.png',
    alt: 'FET Students Association official seal',
    description:
      'Collaborating within the vibrant FET student community to connect aspiring engineers, promote peer mentorship, and amplify student-led technical initiatives on campus.',
  },
];

export function PartnersPage() {
  return (
    <main className="society-page">
      <header className="society-hero">
        <OrbitalField compact />
        <div className="society-hero__copy">
          <h1>Partners</h1>
          <p>
            The institutions, research communities, and student ecosystems working alongside the FET
            Artificial Intelligence Club to advance Machine Learning and responsible AI in Buea and
            across Africa.
          </p>
        </div>
      </header>

      <section className="society-section society-section--first">
        <div className="partners-grid">
          {PARTNERS.map((partner) => (
            <article key={partner.id} className="partner-card">
              <div className="partner-card__head">
                <div className="partner-card__logo-wrap">
                  <img
                    src={partner.logo}
                    alt={partner.alt}
                    className="partner-card__logo"
                    loading="lazy"
                  />
                </div>
                <div>
                  <span className="partner-card__category">{partner.category}</span>
                  <h2 className="partner-card__name">{partner.name}</h2>
                </div>
              </div>
              <p className="partner-card__desc">{partner.description}</p>
              {partner.url && (
                <div className="partner-card__actions">
                  <a
                    href={partner.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="society-text-link"
                  >
                    {partner.urlLabel ?? 'Learn more'} <ExternalLinkIcon />
                  </a>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="society-section">
        <div className="portal-card partner-cta-card">
          <h2>Partner with FET AI Club</h2>
          <p>
            Interested in sponsoring a workshop, co-hosting a hackathon, providing compute credits,
            or collaborating on student AI research? Reach out to our team.
          </p>
          <div className="footer__cta-row" style={{ marginTop: 16 }}>
            <a className="society-button" href={`mailto:${CLUB_INFO.email}`}>
              Contact Us <ArrowRightIcon />
            </a>
            <Link className="society-button society-button--secondary" to="/donate/">
              Support &amp; Contribute
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
