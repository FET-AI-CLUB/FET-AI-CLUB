import { ArrowRightIcon } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import { RESEARCH_PILLARS } from '../data/clubData';
import { Link } from '../router/Router';

export function FetLabsPage() {
  return (
    <main className="society-page">
      <header className="society-hero">
        <OrbitalField compact />
        <div className="society-hero__copy">
          <h1>FET Labs</h1>
          <p>
            Find a team, refine a research question and build reproducible AI work with academic
            and industry feedback.
          </p>
          <div className="society-actions">
            <a className="society-button" href="#pillars">
              Explore pillars <ArrowRightIcon />
            </a>
            <Link className="society-button society-button--secondary" to="/connect/">
              Register interest <ArrowRightIcon />
            </Link>
          </div>
        </div>
      </header>

      <div className="society-deadline">
        <p>
          <strong>FET Labs 2026/27</strong>
          <span>Ten-week interdisciplinary engineering &amp; AI research cohort.</span>
        </p>
      </div>

      <section className="society-section">
        <div className="society-section__intro">
          <h2>From a question to a project.</h2>
          <p>
            FET Labs is the research division of FET Artificial Intelligence Club. We help
            students turn curiosity into clean experiments, codebases and technical posters.
          </p>
        </div>

        <div className="society-process">
          <article>
            <h3>Find your team</h3>
            <p>
              Tell us what technical questions excite you. We group students across Computer,
              Electrical and Software Engineering into focused 3–5 person squads.
            </p>
          </article>
          <article>
            <h3>Develop the work</h3>
            <p>
              Share weekly milestones through lab check-ins, architecture reviews and poster
              critiques with mentors and senior peers.
            </p>
          </article>
          <article>
            <h3>Share the results</h3>
            <p>
              Present working prototypes and ablation studies at the end-of-term FET AI Showcase,
              with support for open-source releases and workshop papers.
            </p>
          </article>
        </div>
      </section>

      <section id="pillars" className="society-section">
        <div className="society-section__intro">
          <h2>Four research pillars.</h2>
          <p>Choose the problem domain your squad wants to investigate this term.</p>
        </div>
        <div className="society-disclosures">
          {RESEARCH_PILLARS.map((pillar) => (
            <details key={pillar.title} open>
              <summary>{pillar.title}</summary>
              <div>
                <p>{pillar.description}</p>
              </div>
            </details>
          ))}
        </div>
      </section>

      <section className="society-section">
        <div className="society-section__intro">
          <h2>Two ways to research.</h2>
          <p>Both tracks participate in FET Labs check-ins and the final technical showcase.</p>
        </div>
        <div className="society-tracks">
          <article>
            <h3>Explorer Track</h3>
            <p>
              Designed for first- and second-year students building research fluency: reproduce a
              foundational paper, implement clean baselines, and run structured ablations.
            </p>
          </article>
          <article>
            <h3>Advanced Track</h3>
            <p>
              For students with solid ML/systems foundations aiming to investigate novel hypotheses,
              train custom models, or ship benchmarked research artifacts.
            </p>
          </article>
        </div>
      </section>
    </main>
  );
}
