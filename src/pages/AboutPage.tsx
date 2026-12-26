import { useEffect, useState } from 'react';
import { ArrowRightIcon, ClubEmblem } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import {
  CLUB_PRINCIPLES,
  CORE_TEAM_SEED,
  INSTITUTION_SEALS,
  type CoreTeamMember,
} from '../data/clubData';
import { Link } from '../router/Router';
import { clubDataService } from '../services/clubDataService';

export function AboutPage() {
  const [coreTeam, setCoreTeam] = useState<CoreTeamMember[]>(CORE_TEAM_SEED);

  useEffect(() => {
    let active = true;
    clubDataService.getCoreTeam().then((list) => {
      if (active) setCoreTeam(list);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="society-page">
      <header className="society-hero">
        <OrbitalField compact />
        <div className="society-hero__copy">
          <div style={{ marginBottom: 16 }}>
            <ClubEmblem width={72} />
          </div>
          <h1>About Us</h1>
          <p>
            A student community at the <strong>Faculty of Engineering &amp; Technology (FET)</strong>,{' '}
            <strong>University of Buea</strong> — under <strong>FETSA</strong> — focused on
            learning, researching, and building <strong>Machine Learning</strong> &amp; applied AI
            responsibly.
          </p>
          <div className="society-actions">
            <Link className="society-button" to="/connect/">
              Join FET AI Club <ArrowRightIcon />
            </Link>
            <Link className="society-button society-button--secondary" to="/portal/">
              Member Portal <ArrowRightIcon />
            </Link>
          </div>

          <div className="campus-strip campus-strip--left" aria-label="Official University & Student Association seals">
            {INSTITUTION_SEALS.map((seal) => (
              <span key={seal.id} className="campus-strip__item">
                <span className="campus-strip__logo">
                  <img src={seal.src} alt={seal.alt} width={28} height={28} />
                </span>
                <span>{seal.name}</span>
              </span>
            ))}
          </div>
        </div>
      </header>

      <section className="society-section society-about">
        <h2>Machine Learning from first principles at UB FET.</h2>
        <p className="society-about__statement" style={{ marginTop: 22 }}>
          FET Artificial Intelligence Club brings together University of Buea engineering students
          under FETSA who want to master Machine Learning from first principles, train reliable
          models, and solve practical engineering problems.
        </p>
        <p>
          We want AI systems to serve people reliably. That means asking not only how fast a model
          trains, but where it fails, how to verify its outputs, and who is affected when it is
          deployed in real engineering environments.
        </p>
        <p style={{ marginTop: 18 }}>
          Whether you are writing your first Python notebook or training models on embedded hardware,
          you can learn the foundations, join a research squad, or ship projects alongside peers.
        </p>
      </section>

      <section className="society-section">
        <h2>Our goals</h2>
        <div className="society-goals">
          <article>
            <h3>Make AI accessible</h3>
            <p>
              Give students across every engineering department a clear pathway to understand AI
              fundamentals and build practical skills.
            </p>
          </article>
          <article>
            <h3>Support student research</h3>
            <p>
              Help students find collaborators, run disciplined experiments, and share reproducible
              work with the wider academic community.
            </p>
          </article>
          <article>
            <h3>Open up opportunities</h3>
            <p>
              Connect builders with researchers, alumni engineers, hackathons and practical
              career-building projects.
            </p>
          </article>
        </div>
      </section>

      <section className="society-section" id="principles">
        <div className="society-section__intro">
          <h2>Safe and ethical AI</h2>
          <p>The eight engineering principles we stand by.</p>
        </div>
        <ol className="society-principles">
          {CLUB_PRINCIPLES.map((principle) => (
            <li key={principle}>{principle}</li>
          ))}
        </ol>
      </section>

      <section className="society-section" id="core-team">
        <div className="society-section__intro">
          <h2>Core Team</h2>
          <p>
            Student facilitators coordinating workshops, FET Labs, engineering infrastructure and
            events. Visible to everyone; managed by club administrators.
          </p>
        </div>
        <div className="society-member-grid">
          {coreTeam.map((member) => (
            <article key={member.id} className="society-member">
              <div className="society-member__avatar" aria-hidden="true">
                {member.initials}
              </div>
              <div>
                <h4>{member.name}</h4>
                <p>{member.role}</p>
                <p className="society-member__course">{member.department}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
