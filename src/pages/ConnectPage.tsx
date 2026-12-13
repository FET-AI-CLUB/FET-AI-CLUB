import { useState, type FormEvent } from 'react';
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
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const backendReady = clubDataService.isBackendConnected();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusNotice(null);
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      setErrorMsg('Please provide your full name, email, and a password of at least 6 characters.');
      return;
    }

    setSubmitting(true);
    const res = await clubDataService.signUpMember({
      fullName: fullName.trim(),
      email: email.trim(),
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
    setFullName('');
    setEmail('');
    setPassword('');
    setGoals('');
  };

  const mcpEndpoint = 'https://mcp.fetaiclub.org/mcp (via Supabase Edge Functions)';

  const copyEndpoint = async () => {
    try {
      await navigator.clipboard.writeText('https://mcp.fetaiclub.org/mcp');
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      setCopiedUrl(false);
    }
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
          <div className="society-archive-status" style={{ marginBottom: 28 }}>
            <strong>
              Supabase connection required for registration
              <span>Configure .env</span>
            </strong>
            <p>
              Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to{' '}
              <code>.env</code> and run <code>supabase/schema.sql</code> in Supabase SQL Editor to
              enable live account sign-up.
            </p>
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
                <div style={{ marginTop: 14 }}>
                  <Link className="society-button" to="/portal/">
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

              <button type="submit" className="society-button" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit registration'} <ArrowRightIcon />
              </button>
            </form>
          </div>

          <div>
            <h2 style={{ marginBottom: 16 }}>The club, in your AI</h2>
            <p>
              Connect ChatGPT, Claude, or Gemini to FET AI Club’s public read-only MCP endpoint
              powered by Supabase Edge Functions to query tutorials and campus events.
            </p>

            <div className="address-box">
              <code>{mcpEndpoint}</code>
              <button type="button" onClick={copyEndpoint}>
                {copiedUrl ? 'Copied' : 'Copy URL'}
              </button>
            </div>

            <div className="provenance-box" style={{ marginTop: 32 }}>
              <p>
                <strong>Backend status:</strong>{' '}
                {backendReady
                  ? 'Connected to Supabase Auth & PostgreSQL'
                  : 'Waiting for Supabase credentials in .env'}
              </p>
              <p>
                Questions or partnership enquiries? Reach the Core Team at{' '}
                <a
                  href={`mailto:${CLUB_INFO.email}`}
                  style={{ color: 'var(--soc-accent)', textDecoration: 'underline' }}
                >
                  {CLUB_INFO.email}
                </a>
                .
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
