import { useEffect, useState } from 'react';
import { ArrowRightIcon, ClubEmblem } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import {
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
          <h1>Who We Are</h1>
          <p>
            An independent, student-run engineering collective at the{' '}
            <strong>Faculty of Engineering &amp; Technology (FET), University of Buea</strong>. We
            turn lectures in maths, code, and hardware into working machine learning projects,
            hands-on labs, and weekly technical meetups.
          </p>
          <div className="society-actions">
            <Link className="society-button" to="/connect/">
              Apply to join <ArrowRightIcon />
            </Link>
            <a className="society-button society-button--secondary" href="#core-team">
              Meet the Core Team <ArrowRightIcon />
            </a>
          </div>

          <div className="campus-strip campus-strip--left" aria-label="University of Buea and FET">
            {INSTITUTION_SEALS.filter((seal) => seal.id !== 'fetsa').map((seal) => (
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
        <h2>Engineering intelligence from the ground up.</h2>
        <p className="society-about__statement" style={{ marginTop: 22 }}>
          FET Artificial Intelligence Club brings together University of Buea engineering students
          who want to move beyond buzzwords — writing clean models from scratch, measuring real
          failure modes, and shipping tools that hold up outside slide decks.
        </p>
        <p>
          Rather than treating models as black boxes, our workshops inspect the maths, the data
          pipelines, and the hardware constraints underneath them. Whether you join from Software,
          Computer, Electrical, or Mechanical Engineering, you learn alongside peers building real
          systems.
        </p>
      </section>

      <section className="society-section">
        <h2>How we create value at FET</h2>
        <div className="society-goals">
          <article>
            <h3>Hands-on curriculum</h3>
            <p>
              Weekly interactive sessions turn probability, linear algebra, and PyTorch into
              working code across every level of study.
            </p>
          </article>
          <article>
            <h3>Reproducible squad projects</h3>
            <p>
              Student teams collaborate across five engineering domains, run structured benchmarks,
              and present working demos each semester.
            </p>
          </article>
          <article>
            <h3>Industry &amp; peer network</h3>
            <p>
              Connect campus builders with alumni mentors, live coding quizzes, hackathons, and
              shared technical portfolios on GitHub.
            </p>
          </article>
        </div>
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
