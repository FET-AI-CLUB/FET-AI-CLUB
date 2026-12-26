import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRightIcon } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import { CLUB_INFO } from '../data/clubData';
import { Link } from '../router/Router';
import { clubDataService } from '../services/clubDataService';

export function ConnectPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState('Computer Engineering');
  const [yearOfStudy, setYearOfStudy] = useState('Year 2');
  const [trackInterest, setTrackInterest] = useState('Tutorials & Workshops');
  const [goals, setGoals] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedInfo, setSubmittedInfo] = useState<{
    name: string;
    email: string;
    whatsapp: string;
    department: string;
    emailSent: boolean;
  } | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);

  const backendReady = clubDataService.isBackendConnected();

  useEffect(() => {
    if (!showModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showModal]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusNotice(null);
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedWhatsapp = whatsappNumber.trim();

    if (trimmedName.length < 2 || !trimmedEmail || !trimmedWhatsapp || password.length < 6) {
      setErrorMsg(
        'Please enter your full name, email, WhatsApp number, and a password of at least 6 characters.'
      );
      return;
    }

    setSubmitting(true);
    const res = await clubDataService.signUpMember({
      fullName: trimmedName,
      email: trimmedEmail,
      whatsappNumber: trimmedWhatsapp,
      password,
      department,
      yearOfStudy,
      trackInterest,
      goals: goals.trim(),
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setStatusNotice(res.message);
    setSubmittedInfo({
      name: trimmedName,
      email: trimmedEmail,
      whatsapp: trimmedWhatsapp,
      department,
      emailSent: res.emailSent,
    });
    setShowModal(true);
    setFullName('');
    setEmail('');
    setWhatsappNumber('');
    setPassword('');
    setGoals('');
  };

  return (
    <main className="society-page">
      <header className="society-hero">
        <OrbitalField compact />
        <div className="society-hero__copy">
          <h1>Join &amp; Connect</h1>
          <p>
            Apply to join the FET Artificial Intelligence Club. Fill in your profile and choose your
            password — once an administrator validates your request, you will receive a confirmation
            email unlocking your Member Portal, QR attendance, and live quizzes.
          </p>
        </div>
      </header>

      <section className="society-section society-section--first">
        {!backendReady && (
          <div className="portal-alert portal-alert--error" style={{ marginBottom: 28 }} role="alert">
            Registration services are temporarily unavailable. Please try again shortly.
          </div>
        )}

        <div className="connect-grid">
          <div>
            <h2 style={{ marginBottom: 16 }}>Become a member</h2>
            <p style={{ marginBottom: 24 }}>
              Already approved and have your password?{' '}
              <Link
                to="/portal/"
                style={{ color: 'var(--soc-accent)', textDecoration: 'underline' }}
              >
                Sign in to your Member Portal
              </Link>
              .
            </p>

            {errorMsg && (
              <div className="portal-alert portal-alert--error" role="alert">
                {errorMsg}
              </div>
            )}

            {statusNotice && submittedInfo && (
              <div className="society-archive-status" style={{ marginBottom: 28 }}>
                <strong>
                  Request sent for {submittedInfo.name}
                  <span>Being Processed by Admin</span>
                </strong>
                <p>
                  {statusNotice} You are not yet in the system — once an administrator validates
                  your request, another email will be sent to{' '}
                  <strong>{submittedInfo.email}</strong> confirming your access.
                </p>
                <div className="society-actions" style={{ marginTop: 14 }}>
                  <Link className="society-button" to="/">
                    Back to Home <ArrowRightIcon />
                  </Link>
                </div>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)}>
              <div className="form-field">
                <label htmlFor="full-name">Full name</label>
                <input
                  id="full-name"
                  type="text"
                  required
                  placeholder="e.g. Amara E."
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="student-email">University or personal email</label>
                <input
                  id="student-email"
                  type="email"
                  required
                  placeholder="you@fet.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="student-whatsapp">WhatsApp number</label>
                <input
                  id="student-whatsapp"
                  type="tel"
                  required
                  placeholder="e.g. +237 670 000 000"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="student-password">Password (minimum 6 characters)</label>
                <input
                  id="student-password"
                  type="password"
                  required
                  minLength={6}
                  placeholder="Choose a password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="department">Department</label>
                <select
                  id="department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                >
                  <option>Computer Engineering</option>
                  <option>Software Engineering</option>
                  <option>Electrical &amp; Electronic Engineering</option>
                  <option>Mechanical &amp; Industrial Engineering</option>
                  <option>Civil &amp; Structural Engineering</option>
                  <option>Other / Interdisciplinary</option>
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="year-study">Level / Year of study</label>
                <select
                  id="year-study"
                  value={yearOfStudy}
                  onChange={(e) => setYearOfStudy(e.target.value)}
                >
                  <option>Year 1</option>
                  <option>Year 2</option>
                  <option>Year 3</option>
                  <option>Year 4</option>
                  <option>Postgraduate / MSc / PhD</option>
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="track-interest">Primary interest</label>
                <select
                  id="track-interest"
                  value={trackInterest}
                  onChange={(e) => setTrackInterest(e.target.value)}
                >
                  <option>Tutorials &amp; Workshops</option>
                  <option>FET Labs (Research Squad)</option>
                  <option>FET HackAI (Hackathon)</option>
                  <option>Journal Club (Paper Reading)</option>
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="goals">What would you like to learn or build? (Optional)</label>
                <textarea
                  id="goals"
                  rows={3}
                  placeholder="Share any AI topics, tools, or project ideas..."
                  value={goals}
                  onChange={(e) => setGoals(e.target.value)}
                />
              </div>

              {errorMsg && (
                <div className="portal-alert portal-alert--error" role="alert" style={{ marginBottom: 18 }}>
                  {errorMsg}
                </div>
              )}

              <button type="submit" className="society-button" disabled={submitting}>
                {submitting ? 'Submitting request...' : 'Submit registration'} <ArrowRightIcon />
              </button>
            </form>
          </div>

          <div>
            <h2 style={{ marginBottom: 16 }}>How membership works</h2>
            <p>
              Whether you are in Year 1 exploring Python or researching deep learning in final
              year, FET AI Club welcomes engineers across every department at the University of
              Buea.
            </p>

            <div className="portal-card" style={{ marginTop: 22 }}>
              <h3>From application to active member</h3>
              <ul className="badge-tier-list">
                <li>
                  <strong>1. Register</strong>
                  <span>
                    Fill in your details and password — an email is sent confirming your request is
                    being processed.
                  </span>
                </li>
                <li>
                  <strong>2. Validation</strong>
                  <span>
                    An administrator validates your application and assigns your{' '}
                    <strong>Member</strong> or <strong>Core Team</strong> role.
                  </span>
                </li>
                <li>
                  <strong>3. Confirmed</strong>
                  <span>
                    You receive a confirmation email and can sign in to scan session QR codes, earn
                    badges, and compete in live quizzes.
                  </span>
                </li>
              </ul>
            </div>

            <div className="provenance-box" style={{ marginTop: 28 }}>
              <p>
                <strong>Official FET AI Club channels:</strong>{' '}
                <a
                  href={CLUB_INFO.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: 'var(--soc-accent)', textDecoration: 'underline' }}
                >
                  GitHub
                </a>
                {' · '}
                <a
                  href={CLUB_INFO.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: 'var(--soc-accent)', textDecoration: 'underline' }}
                >
                  LinkedIn
                </a>
                {' · '}
                <a
                  href={`mailto:${CLUB_INFO.email}`}
                  style={{ color: 'var(--soc-accent)', textDecoration: 'underline' }}
                >
                  {CLUB_INFO.email}
                </a>
              </p>
            </div>
          </div>
        </div>
      </section>

      {showModal && statusNotice && submittedInfo && (
        <div
          className="portal-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reg-modal-title"
          onClick={() => setShowModal(false)}
        >
          <div className="portal-modal" onClick={(e) => e.stopPropagation()}>
            <div className="portal-modal__header">
              <span className="status-pill status-pill--pending">Sent for Confirmation</span>
              <button
                type="button"
                className="portal-modal__close"
                aria-label="Close confirmation dialog"
                onClick={() => setShowModal(false)}
              >
                ×
              </button>
            </div>

            <h2 id="reg-modal-title">Request sent for confirmation</h2>

            <p style={{ marginTop: 12 }}>
              Your membership request has been sent and is currently being processed by a club
              administrator. An email has also been sent to <strong>{submittedInfo.email}</strong>.
            </p>
            <p style={{ marginTop: 10, fontSize: 14 }}>
              You are not yet into the system. Once an administrator confirms your request, another
              email will be sent telling you that your membership is confirmed so you can sign in to
              your Member Portal, check in via QR codes, and join live quizzes.
            </p>

            <div className="portal-modal__details">
              <div>
                <span>Applicant</span>
                <strong>{submittedInfo.name}</strong>
              </div>
              <div>
                <span>Email</span>
                <strong>{submittedInfo.email}</strong>
              </div>
              <div>
                <span>WhatsApp</span>
                <strong>{submittedInfo.whatsapp}</strong>
              </div>
              <div>
                <span>Department</span>
                <strong>{submittedInfo.department}</strong>
              </div>
              <div>
                <span>Status</span>
                <strong>Pending Admin Confirmation</strong>
              </div>
            </div>

            <p style={{ marginTop: 18, fontSize: 15, fontWeight: 550, color: 'var(--soc-accent)' }}>
              Would you like to go back to the Home page?
            </p>

            <div className="portal-modal__actions" style={{ marginTop: 14 }}>
              <Link className="society-button" to="/" onClick={() => setShowModal(false)}>
                Yes, Back to Home <ArrowRightIcon />
              </Link>
              <button
                type="button"
                className="society-button society-button--secondary"
                onClick={() => setShowModal(false)}
              >
                Stay on this page
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
