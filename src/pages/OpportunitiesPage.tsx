import { useEffect, useState } from 'react';
import { ArrowRightIcon } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import { UPCOMING_EVENTS, type ClubEvent } from '../data/clubData';
import { Link } from '../router/Router';
import { clubDataService } from '../services/clubDataService';

export function OpportunitiesPage() {
  const [events, setEvents] = useState<ClubEvent[]>(UPCOMING_EVENTS);

  useEffect(() => {
    let active = true;
    clubDataService.getEvents().then((list) => {
      if (active) setEvents(list);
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
          <h1>Events &amp; opportunities</h1>
          <p>
            Find club workshops, engineering talks, hackathons and industry career pathways at FET.
          </p>
        </div>
      </header>

      <section className="society-section society-section--first">
        <nav className="society-page-links" aria-label="On this page">
          <a href="#events">Events calendar</a>
          <a href="#career">Career opportunities</a>
        </nav>

        <div id="events" style={{ paddingTop: 36 }}>
          <h2>Our events calendar</h2>
          <p style={{ marginTop: 18, maxWidth: '72ch' }}>
            Weekly practical workshops, paper reading sessions and campus hackathons hosted by FET
            Artificial Intelligence Club.
          </p>

          <ul className="material-list" style={{ marginTop: 28 }}>
            {events.map((ev) => (
              <li key={ev.id}>
                <div className="material-link" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <strong>{ev.title}</strong>
                    <span className="material-metadata">
                      {ev.date} · {ev.location} · {ev.track}
                    </span>
                    <p style={{ marginTop: 10, fontSize: 14 }}>{ev.description}</p>
                  </div>
                  <Link className="society-text-link" to="/connect/" style={{ flexShrink: 0 }}>
                    RSVP <ArrowRightIcon />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="career" className="society-section">
        <h2>Career opportunities</h2>

        <div className="society-partner">
          <div className="society-partner__name">
            <h3>FET BuildSprint</h3>
            <span>Engineering Experience</span>
          </div>
          <div>
            <h4>Ship real AI systems on campus &amp; startup projects.</h4>
            <p>
              Gain hands-on software and ML engineering experience through mentored 6-week micro-
              internships with partner engineering labs and early-stage tech teams.
            </p>
            <Link className="society-text-link" to="/connect/">
              Apply for BuildSprint <ArrowRightIcon />
            </Link>
          </div>
        </div>

        <div className="society-partner">
          <div className="society-partner__name">
            <h3>ML Interview Prep</h3>
            <span>Eight weeks. Free for FET members.</span>
          </div>
          <div>
            <h4>Technical systems &amp; applied ML career readiness.</h4>
            <p>
              An eight-week peer and alumni-led track covering Python engineering, PyTorch
              debugging, system design, and portfolio walkthroughs for internships.
            </p>
            <Link className="society-text-link" to="/our-initiatives/tutorials/">
              Start with tutorials <ArrowRightIcon />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
