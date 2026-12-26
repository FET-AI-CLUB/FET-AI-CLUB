import { ArrowRightIcon, ClubEmblem } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import { RESEARCH_PILLARS } from '../data/clubData';
import { Link } from '../router/Router';

export function InitiativesPage() {
  return (
    <main className="society-page">
      <header className="society-hero">
        <OrbitalField compact />
        <div className="society-hero__copy">
          <h1>Our Initiatives</h1>
          <p>
            Master Machine Learning in weekly workshops, join an applied FET Labs research squad,
            or build prototypes with peers at FET HackAI.
          </p>
        </div>
      </header>

      <section className="society-section society-section--first">
        <div className="society-programmes">
          <article className="society-nexus-feature">
            <div className="society-nexus-feature__copy">
              <h2>FET Labs</h2>
              <p>
                Our student research division. Find a squad and develop an applied AI or
                foundational research project with faculty and industry mentorship.
              </p>
              <Link className="society-text-link" to="/our-initiatives/fet-labs/">
                Explore FET Labs <ArrowRightIcon />
              </Link>
            </div>
            <div className="society-nexus-feature__details">
              <ul>
                {RESEARCH_PILLARS.map((p) => (
                  <li key={p.title}>{p.title}</li>
                ))}
              </ul>
              <p>Cohort 2026/27 · Open to FET undergraduates &amp; postgraduates</p>
            </div>
          </article>

          <article className="society-agentverse-feature">
            <div>
              <div className="society-agentverse-wordmark">FET HackAI</div>
              <p>
                Our flagship student AI &amp; agentic systems hackathon—48 hours of building real
                tools for engineering and campus impact.
              </p>
              <Link className="society-text-link" to="/our-initiatives/opportunities/">
                See hackathon dates <ArrowRightIcon />
              </Link>
            </div>
            <div className="hackai-orbital-badge" aria-hidden="true">
              <span className="hackai-tag">48H · BUILD SPRINT</span>
              <ClubEmblem width={72} />
            </div>
          </article>

          <Link
            className="society-resource society-resource--wide"
            to="/our-initiatives/opportunities/"
          >
            <div>
              <h2>Partnerships &amp; opportunities</h2>
              <p>
                Career support, technical bootcamps and startup micro-internships for FET AI Club
                members.
              </p>
            </div>
            <ArrowRightIcon />
          </Link>

          <Link className="society-resource" to="/our-initiatives/tutorials/">
            <div>
              <h2>Machine learning tutorials</h2>
              <p>
                Published tutorials, slide decks and code walkthroughs alongside archived series
                from earlier years.
              </p>
            </div>
            <ArrowRightIcon />
          </Link>

          <Link className="society-resource" to="/our-initiatives/journal-club/">
            <div>
              <h2>Journal Club</h2>
              <p>Reading group notes, classic paper breakdowns and seminar summaries.</p>
            </div>
            <ArrowRightIcon />
          </Link>
        </div>

        <div className="society-archive-links">
          <Link to="/connect/">
            <div>
              <h3>Join a working group</h3>
              <p>Register your technical interests and get matched with an active FET project.</p>
            </div>
            <ArrowRightIcon />
          </Link>
          <Link to="/blog/">
            <div>
              <h3>Engineering blog</h3>
              <p>Field notes on evaluations, local inference, and student research at FET.</p>
            </div>
            <ArrowRightIcon />
          </Link>
        </div>
      </section>
    </main>
  );
}
