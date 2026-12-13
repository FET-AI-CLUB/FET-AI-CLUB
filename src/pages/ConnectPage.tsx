import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRightIcon } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import { CLUB_INFO } from '../data/clubData';
import { Link } from '../router/Router';
import { clubDataService, type ClubMember } from '../services/clubDataService';

export function ConnectPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState('Computer Engineering');
  const [yearOfStudy, setYearOfStudy] = useState('Year 2');
  const [trackInterest, setTrackInterest] = useState('Tutorials & Workshops');
  const [goals, setGoals] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedMember, setSubmittedMember] = useState<ClubMember | null>(null);
  const [submittedInfo, setSubmittedInfo] = useState<{
    name: string;
    email: string;
    department: string;
    needsEmailConfirm: boolean;
  } | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);

  const backendReady = clubDataService.isBackendConnected();

  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showModal]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusNotice(null);
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      setErrorMsg('Please provide your full name, email, and a password of at least 6 characters.');
      return;
    }

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    setSubmitting(true);
    const res = await clubDataService.signUpMember({
      fullName: trimmedName,
      email: trimmedEmail,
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
    if (res.member) setSubmittedMember(res.member);
    setSubmittedInfo({
      name: res.member?.fullName ?? trimmedName,
      email: res.member?.email ?? trimmedEmail,
      department: res.member?.department ?? department,
      needsEmailConfirm: Boolean(res.needsEmailConfirm),
    });
    setShowModal(true);
    setFullName('');
    setEmail('');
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
            Create your FET Artificial Intelligence Club account. Once approved by an administrator
            as a Member or Core Team facilitator, your Member Portal unlocks QR attendance, rank
            badges, and live quiz games.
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
              Already registered?{' '}
              <Link
                to="/portal/"
                style={{ color: 'var(--soc-accent)', textDecoration: 'underline' }}
              >
                Sign in to your Member Portal
              </Link>{' '}
              to check your approval status or scan session attendance QR codes.
            </p>

            {errorMsg && (
              <div className="portal-alert portal-alert--error" role="alert">
                {errorMsg}
              </div>
            )}

            {statusNotice && (
              <div className="society-archive-status" style={{ marginBottom: 28 }}>
                <strong>
                  {submittedMember
                    ? `Registration received for ${submittedMember.fullName}`
                    : 'Registration submitted'}
                  <span>Status: {submittedMember?.status.toUpperCase() ?? 'PENDING'}</span>
                </strong>
                <p>{statusNotice}</p>
                <p style={{ marginTop: 8, fontSize: 13 }}>
                  <strong>Next step:</strong> Please wait for administrator approval before full
                  member features unlock.
                </p>
                <div className="society-actions" style={{ marginTop: 14 }}>
                  <Link className="society-button" to="/">
                    Back to Home <ArrowRightIcon />
                  </Link>
                  <Link className="society-button society-button--secondary" to="/portal/">
                    Open Member Portal <ArrowRightIcon />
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
                {submitting ? 'Submitting application...' : 'Submit registration'} <ArrowRightIcon />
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
              <h3>From sign-up to active member</h3>
              <ul className="badge-tier-list">
                <li>
                  <strong>1. Register</strong>
                  <span>Submit your profile with your department, level, and AI track interest.</span>
                </li>
                <li>
                  <strong>2. Approval</strong>
                  <span>
                    A club administrator reviews applications and assigns your{' '}
                    <strong>Member</strong> or <strong>Core Team</strong> role.
                  </span>
                </li>
                <li>
                  <strong>3. Participate</strong>
                  <span>
                    Sign in to the Member Portal to check in with session QR codes, earn attendance
                    badges, and compete in live quiz rounds.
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
              <span className="status-pill status-pill--pending">Pending Admin Approval</span>
              <button
                type="button"
                className="portal-modal__close"
                aria-label="Close confirmation dialog"
                onClick={() => setShowModal(false)}
              >
                ×
              </button>
            </div>

            <h2 id="reg-modal-title">
              {submittedInfo.needsEmailConfirm
                ? 'Application received — wait for admin approval'
                : 'Application received!'}
            </h2>

            <p style={{ marginTop: 12 }}>{statusNotice}</p>
            <p style={{ marginTop: 10, fontSize: 14 }}>
              Please wait for a club administrator to review and approve your registration before
              scanning session QR codes or unlocking member badges.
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
                <span>Department</span>
                <strong>{submittedInfo.department}</strong>
              </div>
              <div>
                <span>Account status</span>
                <strong>Pending Admin Approval</strong>
              </div>
            </div>

            <div className="portal-modal__actions">
              <Link className="society-button" to="/" onClick={() => setShowModal(false)}>
                Back to Home <ArrowRightIcon />
              </Link>
              <Link
                className="society-button society-button--secondary"
                to="/portal/"
                onClick={() => setShowModal(false)}
              >
                Open Member Portal <ArrowRightIcon />
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
