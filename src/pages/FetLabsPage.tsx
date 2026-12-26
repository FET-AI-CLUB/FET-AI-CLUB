import { ArrowRightIcon } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import { LAB_DOMAINS } from '../data/clubData';
import { Link } from '../router/Router';

const SPRINT_STAGES = [
  {
    step: 'Phase 01 · Weeks 1–2',
    title: 'Form a Squad & Scope a Dataset',
    body: 'Match with 3–5 engineers across Computer, Electrical, or Software Engineering, choose a domain problem, and lock in a clean evaluation metric.',
  },
  {
    step: 'Phase 02 · Weeks 3–8',
    title: 'Iterate on Baselines & Benchmarks',
    body: 'Ship a simple classical ML baseline first, run weekly ablation reviews with club facilitators, and refine model architecture or feature pipelines.',
  },
  {
    step: 'Phase 03 · Weeks 9–10',
    title: 'Publish Code & Present at Demo Day',
    body: 'Package reproducible notebooks, document failure cases honestly, and demo working prototypes live to peers and faculty mentors at FET.',
  },
];

const SQUAD_ROLES = [
  {
    badge: 'Entry Friendly',
    accent: 'teal',
    title: 'First-Time Builder',
    summary:
      'Ideal for Year 1–2 students getting comfortable with Python, NumPy, Pandas, and scikit-learn while contributing data cleaning and baseline experiments.',
  },
  {
    badge: 'Modeling Core',
    accent: 'cobalt',
    title: 'Model & Training Engineer',
    summary:
      'Focus on feature pipelines, PyTorch training loops, hyperparameter sweeps, and squeezing higher validation accuracy under real compute budgets.',
  },
  {
    badge: 'Systems & Evals',
    accent: 'gold',
    title: 'Deployment & Eval Lead',
    summary:
      'Own quantisation, edge inference speed, reproducible repositories, automated test harnesses, and clean demo interfaces for showcase day.',
  },
];

export function FetLabsPage() {
  return (
    <main className="society-page">
      <header className="society-hero">
        <OrbitalField compact />
        <div className="society-hero__copy">
          <h1>FET Labs</h1>
          <p>
            Small student engineering squads tackling practical Machine Learning problems across five
            applied domains — from raw campus datasets to benchmarked prototypes.
          </p>
          <div className="society-actions">
            <a className="society-button" href="#domains">
              Explore 5 build domains <ArrowRightIcon />
            </a>
            <Link className="society-button society-button--secondary" to="/connect/">
              Join a squad <ArrowRightIcon />
            </Link>
          </div>
        </div>
      </header>

      <div className="society-deadline society-deadline--accented">
        <p>
          <strong>FET Labs · 2026/27 Cohort</strong>
          <span>
            Ten-week collaborative build sprint inside the Faculty of Engineering &amp; Technology.
          </span>
        </p>
      </div>

      <section id="domains" className="society-section">
        <div className="society-section__intro">
          <h2>Five applied build domains.</h2>
          <p>Pick the problem area where your squad wants to train, test, and ship this semester.</p>
        </div>

        <div className="fet-domain-grid">
          {LAB_DOMAINS.map((domain) => (
            <article
              key={domain.code}
              className={`fet-domain-card fet-domain-card--${domain.accent}`}
            >
              <span className="fet-domain-card__code">{domain.code}</span>
              <h3>{domain.title}</h3>
              <p>{domain.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="society-section">
        <div className="society-section__intro">
          <h2>How a ten-week lab cycle runs.</h2>
          <p>Every team moves through three structured engineering milestones together.</p>
        </div>

        <div className="fet-sprint-steps">
          {SPRINT_STAGES.map((stage) => (
            <article key={stage.step} className="fet-sprint-card">
              <span className="fet-sprint-card__step">{stage.step}</span>
              <h3>{stage.title}</h3>
              <p>{stage.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="society-section">
        <div className="society-section__intro">
          <h2>Three roles inside every squad.</h2>
          <p>
            No matter your current semester or experience level, every team combines complementary
            skills for Demo Day.
          </p>
        </div>

        <div className="fet-roles-grid">
          {SQUAD_ROLES.map((role) => (
            <article key={role.title} className={`fet-role-card fet-role-card--${role.accent}`}>
              <span className="fet-role-card__tag">{role.badge}</span>
              <h3>{role.title}</h3>
              <p>{role.summary}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
