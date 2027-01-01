import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BadgePill } from '../components/BadgePill';
import { CoreTeamStudio } from '../components/CoreTeamStudio';
import { ArrowRightIcon } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import { QrScannerBox } from '../components/QrScannerBox';
import { QuizStandingsCard } from '../components/QuizStandingsCard';
import { BADGE_TIERS } from '../data/clubData';
import { Link, useLocation, useNavigate } from '../router/Router';
import {
  clubDataService,
  type AttendanceRecord,
  type CheckInResult,
  type ClubMember,
} from '../services/clubDataService';

export function MemberPortalPage() {
  const { search, hash } = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(search);
  const qrCodeFromUrl = params.get('code') ?? '';
  const urlSetPasswordMode = params.get('mode') === 'set-password';
  const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  const urlAuthError = hashParams.get('error_description') || params.get('error_description');

  const [loading, setLoading] = useState(true);
  const [member, setMember] = useState<ClubMember | null>(null);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [completedTutorials, setCompletedTutorials] = useState(0);
  const [totalTutorials, setTotalTutorials] = useState(4);
  const [upcomingTitle, setUpcomingTitle] = useState('Check events calendar');
  const [upcomingCount, setUpcomingCount] = useState(0);

  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(urlAuthError);
  const [signingIn, setSigningIn] = useState(false);

  // Set / Reset password state (from approved invitation/recovery email link)
  const [recoveryMode, setRecoveryMode] = useState<boolean>(() =>
    clubDataService.isPasswordRecoveryActive()
  );
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordBanner, setPasswordBanner] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Request password setup / reset email from login screen
  const [showResetBox, setShowResetBox] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [sendingReset, setSendingReset] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<string | null>(null);

  const [checkInFeedback, setCheckInFeedback] = useState<CheckInResult | null>(null);
  const lastAutoCheckInKey = useRef<string>('');

  // Student Profile view / edit state
  const [editingProfile, setEditingProfile] = useState(false);
  const [profName, setProfName] = useState('');
  const [profWhatsapp, setProfWhatsapp] = useState('');
  const [profDept, setProfDept] = useState('Computer Engineering');
  const [profYear, setProfYear] = useState('Year 1');
  const [profTrack, setProfTrack] = useState('Tutorials & Workshops');
  const [profGoals, setProfGoals] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );

  const backendReady = clubDataService.isBackendConnected();

  const loadPortalData = async () => {
    setLoading(true);
    const profile = await clubDataService.getCurrentProfile();
    setMember(profile);
    if (profile) {
      const [att, done, tuts, events] = await Promise.all([
        clubDataService.getMyAttendance(),
        clubDataService.getCompletedTutorialSlugs(),
        clubDataService.getTutorials(),
        clubDataService.getEvents(),
      ]);
      setAttendance(att);
      setCompletedTutorials(done.length);
      setTotalTutorials(tuts.length);
      setUpcomingCount(events.length);
      if (events[0]) setUpcomingTitle(events[0].title);
    } else {
      setAttendance([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadPortalData();
    return clubDataService.onAuthChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryMode(true);
        void loadPortalData();
      } else if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
        void loadPortalData();
      }
    });
  }, []);

  useEffect(() => {
    if (!qrCodeFromUrl || !member || member.status !== 'approved') return;
    const key = `${member.id}:${qrCodeFromUrl}`;
    if (lastAutoCheckInKey.current === key) return;
    lastAutoCheckInKey.current = key;

    void clubDataService.checkInWithQrCode(qrCodeFromUrl).then(async (res) => {
      setCheckInFeedback(res);
      const att = await clubDataService.getMyAttendance();
      setAttendance(att);
    });
  }, [qrCodeFromUrl, member?.id, member?.status]);

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (!emailInput.trim() || !passwordInput) return;

    setSigningIn(true);
    const res = await clubDataService.signInWithPassword(emailInput, passwordInput);
    setSigningIn(false);

    if (!res.ok) {
      setLoginError(res.message);
      return;
    }
    setEmailInput('');
    setPasswordInput('');
    await loadPortalData();
  };

  const handleSignOut = async () => {
    await clubDataService.signOut();
    clubDataService.clearPasswordRecoveryFlag();
    setRecoveryMode(false);
    setMember(null);
    setAttendance([]);
    setCheckInFeedback(null);
  };

  const handleCheckIn = async (rawCode: string) => {
    const res = await clubDataService.checkInWithQrCode(rawCode);
    setCheckInFeedback(res);
    const att = await clubDataService.getMyAttendance();
    setAttendance(att);
  };

  const handleSetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordBanner(null);

    if (newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match. Please re-enter both fields.');
      return;
    }

    setSavingPassword(true);
    const res = await clubDataService.updateOwnPassword(newPassword);
    setSavingPassword(false);

    if (!res.ok) {
      setPasswordError(res.message);
      return;
    }

    setRecoveryMode(false);
    setNewPassword('');
    setConfirmPassword('');
    setPasswordBanner(res.message);
    if (urlSetPasswordMode) {
      navigate('/portal/');
    }
    await loadPortalData();
  };

  const handleRequestReset = async (e: FormEvent) => {
    e.preventDefault();
    setResetFeedback(null);
    if (!resetEmail.trim()) return;
    setSendingReset(true);
    const res = await clubDataService.sendPasswordSetupEmail(resetEmail);
    setSendingReset(false);
    setResetFeedback(res.message);
  };

  const openEditProfile = () => {
    if (!member) return;
    setProfName(member.fullName);
    setProfWhatsapp(member.whatsappNumber ?? '');
    setProfDept(member.department || 'Computer Engineering');
    setProfYear(member.yearOfStudy || 'Year 1');
    setProfTrack(member.trackInterest || 'Tutorials & Workshops');
    setProfGoals(member.goals ?? '');
    setProfileFeedback(null);
    setEditingProfile(true);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);
    setSavingProfile(true);
    const res = await clubDataService.updateOwnProfile({
      fullName: profName,
      whatsappNumber: profWhatsapp,
      department: profDept,
      yearOfStudy: profYear,
      trackInterest: profTrack,
      goals: profGoals,
    });
    setSavingProfile(false);
    setProfileFeedback(res);
    if (res.ok) {
      setEditingProfile(false);
      await loadPortalData();
    }
  };

  const showSetPasswordForm = Boolean(member && recoveryMode);

  const count = attendance.length;
  const badge = clubDataService.getBadgeMeta(count);
  const nextProgressPct = badge.nextThreshold
    ? Math.min(
        100,
        Math.round(
          ((count - badge.minSessions) / Math.max(1, badge.nextThreshold - badge.minSessions)) * 100
        )
      )
    : 100;

  return (
    <main className="society-page">
      <header className="society-hero">
        <OrbitalField compact />
        <div className="society-hero__copy">
          <h1>Member Portal</h1>
          <p>
            Your personal FET AI Club workspace: approval status, QR session check-in, attendance
            count, rank badges, and Core Team publishing tools.
          </p>
        </div>
      </header>

      <section className="society-section society-section--first">
        {!backendReady && (
          <div className="portal-alert portal-alert--error" style={{ marginBottom: 28 }} role="alert">
            Member Portal services are temporarily unavailable. Please try again shortly.
          </div>
        )}

        {loading ? (
          <p>Loading your Member Portal...</p>
        ) : !member ? (
          <div className="connect-grid">
            <div>
              <h2 style={{ marginBottom: 14 }}>Sign in to your portal</h2>
              <p style={{ marginBottom: 22 }}>
                Sign in with your FET Artificial Intelligence Club email and password.
              </p>

              {qrCodeFromUrl && (
                <div className="society-archive-status" style={{ marginBottom: 22 }}>
                  <strong>
                    Session QR detected: {qrCodeFromUrl}
                    <span>Sign in to record attendance</span>
                  </strong>
                  <p>Sign in with your member credentials below to mark yourself present.</p>
                </div>
              )}

              {loginError && (
                <div className="portal-alert portal-alert--error" role="alert">
                  {loginError}
                </div>
              )}

              <form onSubmit={(e) => void handleSignIn(e)}>
                <div className="form-field">
                  <label htmlFor="portal-email">Registered email</label>
                  <input
                    id="portal-email"
                    type="email"
                    required
                    placeholder="you@fet.edu"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="portal-password">Password</label>
                  <input
                    id="portal-password"
                    type="password"
                    required
                    placeholder="Your password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                  />
                </div>
                <div className="society-actions" style={{ marginTop: 12 }}>
                  <button type="submit" className="society-button" disabled={signingIn}>
                    {signingIn ? 'Signing in...' : 'Open Portal'} <ArrowRightIcon />
                  </button>
                </div>
              </form>

              <p style={{ marginTop: 22, fontSize: 14 }}>
                Forgot your password?{' '}
                <button
                  type="button"
                  onClick={() => setShowResetBox((v) => !v)}
                  style={{
                    background: 'transparent',
                    border: 0,
                    padding: 0,
                    color: 'var(--soc-accent)',
                    textDecoration: 'underline',
                    font: 'inherit',
                    cursor: 'pointer',
                  }}
                >
                  Send a password reset link
                </button>
              </p>

              {showResetBox && (
                <form
                  className="portal-card"
                  style={{ marginTop: 14 }}
                  onSubmit={(e) => void handleRequestReset(e)}
                >
                  <h3 style={{ fontSize: 18 }}>Reset Member Portal Password</h3>
                  <p style={{ fontSize: 13, marginTop: 6, marginBottom: 12 }}>
                    Enter your registered club email to receive a password reset link for your
                    Member Portal.
                  </p>
                  <div className="form-field">
                    <label htmlFor="reset-email">Registered email</label>
                    <input
                      id="reset-email"
                      type="email"
                      required
                      placeholder="you@fet.edu"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                    />
                  </div>
                  {resetFeedback && (
                    <p style={{ fontSize: 13, color: 'var(--soc-accent)', marginBottom: 12 }}>
                      {resetFeedback}
                    </p>
                  )}
                  <button
                    type="submit"
                    className="society-button society-button--secondary"
                    disabled={sendingReset}
                  >
                    {sendingReset ? 'Sending...' : 'Send Reset Link'} <ArrowRightIcon />
                  </button>
                </form>
              )}

              <p style={{ marginTop: 18, fontSize: 14 }}>
                New to FET AI Club?{' '}
                <Link
                  to="/connect/"
                  style={{ color: 'var(--soc-accent)', textDecoration: 'underline' }}
                >
                  Apply to join the club first
                </Link>
                .
              </p>
            </div>

            <div className="portal-card">
              <h3>Attendance Badge Tiers</h3>
              <p style={{ fontSize: 14, marginTop: 8 }}>
                Scan the session QR code each time you attend a workshop, lab, or reading session to
                unlock club badges:
              </p>
              <ul className="badge-tier-list">
                {BADGE_TIERS.map((tier) => (
                  <li key={tier.tier}>
                    <BadgePill tier={tier.tier} />
                    <span>
                      {tier.minSessions === 0 ? '0–1 sessions' : `${tier.minSessions}+ sessions`} —{' '}
                      {tier.tagline}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : showSetPasswordForm && member ? (
          <div style={{ maxWidth: 520 }}>
            <div className="portal-card">
              <span className="status-pill status-pill--approved">Membership Confirmed</span>
              <h2 style={{ marginTop: 14 }}>Set your Member Portal password</h2>
              <p style={{ marginTop: 10, marginBottom: 20, fontSize: 14 }}>
                Welcome, <strong>{member.fullName}</strong> ({member.email}). Choose a password for
                your FET AI Club account to activate your Member Portal.
              </p>

              {passwordError && (
                <div className="portal-alert portal-alert--error" role="alert">
                  {passwordError}
                </div>
              )}

              <form onSubmit={(e) => void handleSetPassword(e)}>
                <div className="form-field">
                  <label htmlFor="new-member-password">New password (minimum 6 characters)</label>
                  <input
                    id="new-member-password"
                    type="password"
                    required
                    minLength={6}
                    placeholder="Choose your password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="confirm-member-password">Confirm password</label>
                  <input
                    id="confirm-member-password"
                    type="password"
                    required
                    minLength={6}
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
                <button type="submit" className="society-button" disabled={savingPassword}>
                  {savingPassword ? 'Saving password...' : 'Save Password & Enter Portal'}{' '}
                  <ArrowRightIcon />
                </button>
              </form>
            </div>
          </div>
        ) : (
          <div>
            {passwordBanner && (
              <div className="portal-alert portal-alert--success" style={{ marginBottom: 20 }}>
                {passwordBanner}
              </div>
            )}
            {/* Signed-in Member Banner */}
            <div className="portal-header-bar">
              <div>
                <div className="portal-identity-row">
                  <h2>{member.fullName}</h2>
                  <span
                    className={`role-pill ${
                      member.role === 'core' || member.role === 'admin'
                        ? 'role-pill--core'
                        : 'role-pill--member'
                    }`}
                  >
                    {member.role === 'admin'
                      ? 'Administrator'
                      : member.role === 'core'
                        ? `Core Team${member.coreTitle ? ` · ${member.coreTitle}` : ''}`
                        : 'Member'}
                  </span>
                  <span className={`status-pill status-pill--${member.status}`}>
                    {member.status === 'approved'
                      ? 'Approved'
                      : member.status === 'pending'
                        ? 'Pending Admin Approval'
                        : 'Application Declined'}
                  </span>
                  {member.status === 'approved' && (
                    <BadgePill tier={badge.tier} count={count} showCount />
                  )}
                </div>
                <p style={{ marginTop: 8, fontSize: 14 }}>
                  {member.email}
                  {member.whatsappNumber ? ` · WhatsApp: ${member.whatsappNumber}` : ''} ·{' '}
                  {member.department} · {member.yearOfStudy} · {member.trackInterest}
                </p>
              </div>
              <button
                type="button"
                className="society-button society-button--secondary"
                onClick={() => void handleSignOut()}
              >
                Sign out
              </button>
            </div>

            {member.status === 'pending' && (
              <div className="society-archive-status" style={{ marginTop: 26 }}>
                <strong>
                  Your membership is awaiting administrator approval
                  <span>Submitted {new Date(member.submittedAt).toLocaleDateString()}</span>
                </strong>
                <p>
                  An administrator will review your registration and assign your role (Member or Core
                  Team). Once approved, QR attendance check-in and badge progression will unlock
                  here.
                </p>
              </div>
            )}

            {member.status === 'declined' && (
              <div className="portal-alert portal-alert--error" style={{ marginTop: 26 }}>
                Your registration was declined by an administrator. Please reach out to the Core
                Team if you believe this was a mistake.
              </div>
            )}

            {/* Main Member Grid */}
            <div className="portal-grid" style={{ marginTop: 32 }}>
              <section className="portal-card">
                <h3>QR Session Check-In</h3>
                <p style={{ fontSize: 14, marginTop: 8 }}>
                  Scan the QR code projected by the session administrator (or paste the session code
                  below) to mark yourself present.
                </p>

                {member.status === 'approved' ? (
                  <>
                    <div style={{ marginTop: 18 }}>
                      <QrScannerBox
                        initialCode={qrCodeFromUrl}
                        onDetected={(code) => void handleCheckIn(code)}
                      />
                    </div>
                    {checkInFeedback && (
                      <div
                        className={`portal-alert ${
                          checkInFeedback.ok ? 'portal-alert--success' : 'portal-alert--error'
                        }`}
                        style={{ marginTop: 16 }}
                      >
                        {checkInFeedback.message}
                      </div>
                    )}
                  </>
                ) : (
                  <p style={{ marginTop: 16, fontSize: 14, color: 'var(--soc-accent)' }}>
                    {qrCodeFromUrl
                      ? `Session QR "${qrCodeFromUrl}" detected — check-in unlocks automatically as soon as an admin approves your account.`
                      : 'Check-in is enabled automatically as soon as an admin approves your account.'}
                  </p>
                )}
              </section>

              <section className="portal-card">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <h3>Your Attendance Rank</h3>
                  <BadgePill tier={badge.tier} />
                </div>

                <div className="portal-stat-big">
                  <strong>{count}</strong>
                  <span>{count === 1 ? 'session attended' : 'sessions attended'}</span>
                </div>
                <p style={{ fontSize: 14 }}>{badge.tagline}</p>

                {badge.nextTier && badge.nextThreshold ? (
                  <div style={{ marginTop: 18 }}>
                    <div className="progress-banner__header">
                      <span>Next tier: {badge.nextTier}</span>
                      <span>
                        {Math.max(0, badge.nextThreshold - count)} more{' '}
                        {badge.nextThreshold - count === 1 ? 'session' : 'sessions'}
                      </span>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${nextProgressPct}%` }} />
                    </div>
                  </div>
                ) : (
                  <p style={{ marginTop: 14, fontSize: 13, color: 'var(--soc-accent)' }}>
                    Highest FET AI Club attendance tier unlocked!
                  </p>
                )}

                <ul className="badge-tier-list" style={{ marginTop: 20 }}>
                  {BADGE_TIERS.map((tier) => (
                    <li
                      key={tier.tier}
                      style={{
                        opacity: count >= tier.minSessions ? 1 : 0.48,
                      }}
                    >
                      <BadgePill tier={tier.tier} />
                      <span>
                        {tier.minSessions === 0 ? '0–1' : `${tier.minSessions}+`} sessions
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            {/* Student Profile (View & Edit) */}
            <section className="portal-card" style={{ marginTop: 28 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <h3>My Profile</h3>
                  <p style={{ fontSize: 13.5, marginTop: 4, color: 'var(--soc-muted)' }}>
                    View your registered student details and keep them up to date.
                  </p>
                </div>
                {!editingProfile && (
                  <button
                    type="button"
                    className="society-button society-button--secondary"
                    onClick={openEditProfile}
                  >
                    Edit Profile
                  </button>
                )}
              </div>

              {profileFeedback && (
                <div
                  className={`portal-alert ${
                    profileFeedback.ok ? 'portal-alert--success' : 'portal-alert--error'
                  }`}
                  style={{ marginTop: 14 }}
                >
                  {profileFeedback.message}
                </div>
              )}

              {!editingProfile ? (
                <div className="profile-details-grid">
                  <div className="profile-detail-item">
                    <span className="profile-detail-label">Full name</span>
                    <strong>{member.fullName}</strong>
                  </div>
                  <div className="profile-detail-item">
                    <span className="profile-detail-label">Email</span>
                    <strong>{member.email}</strong>
                  </div>
                  <div className="profile-detail-item">
                    <span className="profile-detail-label">WhatsApp</span>
                    <strong>{member.whatsappNumber || 'Not set'}</strong>
                  </div>
                  <div className="profile-detail-item">
                    <span className="profile-detail-label">Department</span>
                    <strong>{member.department}</strong>
                  </div>
                  <div className="profile-detail-item">
                    <span className="profile-detail-label">Level / Year</span>
                    <strong>{member.yearOfStudy}</strong>
                  </div>
                  <div className="profile-detail-item">
                    <span className="profile-detail-label">Primary interest</span>
                    <strong>{member.trackInterest}</strong>
                  </div>
                  <div className="profile-detail-item" style={{ gridColumn: '1 / -1' }}>
                    <span className="profile-detail-label">Goals / What you want to build</span>
                    <strong>{member.goals || 'Not added yet'}</strong>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleSaveProfile(e)}
                  style={{ marginTop: 18 }}
                >
                  <div className="profile-edit-grid">
                    <div className="form-field">
                      <label htmlFor="prof-name">Full name</label>
                      <input
                        id="prof-name"
                        type="text"
                        required
                        minLength={2}
                        maxLength={120}
                        value={profName}
                        onChange={(e) => setProfName(e.target.value)}
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="prof-whatsapp">WhatsApp number</label>
                      <input
                        id="prof-whatsapp"
                        type="tel"
                        maxLength={40}
                        placeholder="e.g. +237 670 000 000"
                        value={profWhatsapp}
                        onChange={(e) => setProfWhatsapp(e.target.value)}
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="prof-dept">Department</label>
                      <select
                        id="prof-dept"
                        value={profDept}
                        onChange={(e) => setProfDept(e.target.value)}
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
                      <label htmlFor="prof-year">Level / Year of study</label>
                      <select
                        id="prof-year"
                        value={profYear}
                        onChange={(e) => setProfYear(e.target.value)}
                      >
                        <option>Year 1</option>
                        <option>Year 2</option>
                        <option>Year 3</option>
                        <option>Year 4</option>
                        <option>Postgraduate / MSc / PhD</option>
                      </select>
                    </div>
                    <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                      <label htmlFor="prof-track">Primary interest</label>
                      <select
                        id="prof-track"
                        value={profTrack}
                        onChange={(e) => setProfTrack(e.target.value)}
                      >
                        <option>Tutorials &amp; Workshops</option>
                        <option>FET Labs (Research Squad)</option>
                        <option>FET HackAI (Hackathon)</option>
                        <option>Journal Club (Paper Reading)</option>
                      </select>
                    </div>
                    <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                      <label htmlFor="prof-goals">What would you like to learn or build?</label>
                      <textarea
                        id="prof-goals"
                        rows={3}
                        maxLength={500}
                        placeholder="Share your learning goals or project interests..."
                        value={profGoals}
                        onChange={(e) => setProfGoals(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="society-actions" style={{ marginTop: 10 }}>
                    <button type="submit" className="society-button" disabled={savingProfile}>
                      {savingProfile ? 'Saving...' : 'Save Changes'} <ArrowRightIcon />
                    </button>
                    <button
                      type="button"
                      className="society-button society-button--secondary"
                      onClick={() => {
                        setEditingProfile(false);
                        setProfileFeedback(null);
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </section>

            {/* Attendance History */}
            <section className="portal-card" style={{ marginTop: 28 }}>
              <h3>Attendance History ({attendance.length})</h3>
              {attendance.length === 0 ? (
                <p style={{ fontSize: 14, marginTop: 10 }}>
                  No sessions checked in yet. Scan an active session QR code at your next FET AI
                  Club workshop!
                </p>
              ) : (
                <ul className="material-list" style={{ marginTop: 14, marginBottom: 0 }}>
                  {attendance.map((rec) => (
                    <li key={rec.id} style={{ padding: '14px 0' }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: 16,
                          flexWrap: 'wrap',
                        }}
                      >
                        <strong style={{ color: 'var(--soc-accent)' }}>{rec.sessionTitle}</strong>
                        <span style={{ fontSize: 13, color: 'var(--soc-muted)' }}>
                          Present · {new Date(rec.checkedInAt).toLocaleString()}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Quiz Points & Monthly / Global Standings */}
            {member.status === 'approved' && (
              <QuizStandingsCard
                title="Quiz Points, Monthly & Global Standings"
                refreshKey={member.id}
              />
            )}

            {/* Core Team Studio (unlocked for Core Team and Admin accounts) */}
            {member.status === 'approved' &&
              (member.role === 'core' || member.role === 'admin') && (
                <CoreTeamStudio member={member} />
              )}

            {/* Club Resources */}
            <section style={{ marginTop: 42 }}>
              <h2 style={{ fontSize: 32, marginBottom: 18 }}>Your club workspace</h2>
              <div className="society-home-directory__pages">
                <Link to="/quiz/">
                  <div>
                    <h3>Live Quiz Arena</h3>
                    <p>Join host-led Classic, Gold Quest &amp; Crypto Hack quiz rounds by Game ID.</p>
                  </div>
                  <ArrowRightIcon />
                </Link>
                <Link to="/our-initiatives/tutorials/">
                  <div>
                    <h3>
                      Tutorials ({completedTutorials}/{totalTutorials} completed)
                    </h3>
                    <p>Continue self-study ML &amp; LLM slide decks and concept checks.</p>
                  </div>
                  <ArrowRightIcon />
                </Link>
                <Link to="/our-initiatives/fet-labs/">
                  <div>
                    <h3>FET Research Labs</h3>
                    <p>Explore our five applied build domains and student project squads.</p>
                  </div>
                  <ArrowRightIcon />
                </Link>
                <Link to="/our-initiatives/opportunities/">
                  <div>
                    <h3>Upcoming Sessions ({upcomingCount})</h3>
                    <p>Next: {upcomingTitle}</p>
                  </div>
                  <ArrowRightIcon />
                </Link>
                <Link to="/about-us/#core-team">
                  <div>
                    <h3>Meet the Core Team</h3>
                    <p>View club facilitators coordinating workshops and labs.</p>
                  </div>
                  <ArrowRightIcon />
                </Link>
              </div>
            </section>
          </div>
        )}
      </section>
    </main>
  );
}
