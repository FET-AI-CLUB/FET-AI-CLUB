import { useEffect, useState, type FormEvent } from 'react';
import { AdminAnnouncementsTab } from '../components/AdminAnnouncementsTab';
import { AdminAuditLogsTab } from '../components/AdminAuditLogsTab';
import { AdminDonationsTab } from '../components/AdminDonationsTab';
import { AdminQuizTab } from '../components/AdminQuizTab';
import { BadgePill } from '../components/BadgePill';
import { BlogAnalyticsPanel } from '../components/BlogAnalyticsPanel';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ArrowRightIcon } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import { QrAttendanceManager } from '../components/QrAttendanceManager';
import type { BlogPost, CoreTeamMember } from '../data/clubData';
import { Link } from '../router/Router';
import {
  clubDataService,
  type ClubMember,
  type ClubSession,
  type MemberRole,
  type MembershipRequest,
} from '../services/clubDataService';

type AdminTab =
  | 'members'
  | 'attendance'
  | 'core-team'
  | 'blog-analytics'
  | 'quizzes'
  | 'donations'
  | 'announcements'
  | 'audit-logs';

export function AdminPage() {
  const [loading, setLoading] = useState(true);
  const [adminProfile, setAdminProfile] = useState<ClubMember | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>('members');
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [membershipRequests, setMembershipRequests] = useState<MembershipRequest[]>([]);
  const [approvalNotice, setApprovalNotice] = useState<string | null>(null);
  const [approvalNoticeType, setApprovalNoticeType] = useState<'success' | 'error'>('success');
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [sendingEmailId, setSendingEmailId] = useState<string | null>(null);
  const [emailRowFeedback, setEmailRowFeedback] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});
  const [attendanceCounts, setAttendanceCounts] = useState<Record<string, number>>({});
  const [coreTeam, setCoreTeam] = useState<CoreTeamMember[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [sessions, setSessions] = useState<ClubSession[]>([]);

  // Member filters & manual add form
  const [memberSearch, setMemberSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'declined'>(
    'all'
  );
  const [pendingCoreTitles, setPendingCoreTitles] = useState<Record<string, string>>({});
  const [editingCoreRoles, setEditingCoreRoles] = useState<Record<string, string>>({});
  const [savingCoreId, setSavingCoreId] = useState<string | null>(null);
  const [coreNotice, setCoreNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    action: () => Promise<void>;
  } | null>(null);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newWhatsapp, setNewWhatsapp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newDept, setNewDept] = useState('Computer Engineering');
  const [newYear, setNewYear] = useState('Year 2');
  const [newTrack, setNewTrack] = useState('Tutorials & Workshops');
  const [newRole, setNewRole] = useState<'member' | 'core'>('member');
  const [newCoreTitle, setNewCoreTitle] = useState('Workshop Facilitator');
  const [addMemberNotice, setAddMemberNotice] = useState<string | null>(null);

  // Core Team standalone form
  const [ctName, setCtName] = useState('');
  const [ctRole, setCtRole] = useState('');
  const [ctDept, setCtDept] = useState('Computer Engineering');
  const [ctInitials, setCtInitials] = useState('');

  const backendReady = clubDataService.isBackendConnected();

  const refreshAll = async () => {
    const [mList, reqList, counts, ct, sess, blogs] = await Promise.all([
      clubDataService.getAllMembersForAdmin(),
      clubDataService.getMembershipRequestsForAdmin(),
      clubDataService.getAllMemberAttendanceCountsForAdmin(),
      clubDataService.getCoreTeam(),
      clubDataService.getSessions(),
      clubDataService.getBlogPosts(),
    ]);
    setMembers(mList);
    setMembershipRequests(reqList);
    setAttendanceCounts(counts);
    setCoreTeam(ct);
    setSessions(sess);
    setBlogPosts(blogs);
  };

  useEffect(() => {
    let active = true;
    clubDataService.getCurrentProfile().then(async (prof) => {
      if (!active) return;
      if (prof && prof.status === 'approved' && prof.role === 'admin') {
        setAdminProfile(prof);
        await refreshAll();
      } else {
        setAdminProfile(prof);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (tab !== 'members' || !adminProfile || adminProfile.role !== 'admin') return;
    const timer = window.setInterval(() => {
      void refreshAll();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [tab, adminProfile]);

  const handleAdminLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSigningIn(true);
    const res = await clubDataService.signInWithPassword(emailInput, passwordInput);
    setSigningIn(false);

    if (!res.ok || !res.member) {
      setAuthError(res.message);
      return;
    }

    if (res.member.role !== 'admin' || res.member.status !== 'approved') {
      setAuthError(
        'Signed in, but this account does not have Administrator privileges (role = "admin").'
      );
      setAdminProfile(res.member);
      return;
    }

    setAdminProfile(res.member);
    setEmailInput('');
    setPasswordInput('');
    await refreshAll();
  };

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault();
    setAddMemberNotice(null);
    if (!newName.trim() || !newEmail.trim() || newPassword.length < 6) {
      setAddMemberNotice('Please provide name, email, and a password of at least 6 characters.');
      return;
    }
    const res = await clubDataService.adminCreateAccount({
      fullName: newName,
      email: newEmail,
      whatsappNumber: newWhatsapp,
      password: newPassword,
      department: newDept,
      yearOfStudy: newYear,
      trackInterest: newTrack,
      role: newRole,
      coreTitle: newRole === 'core' ? newCoreTitle : undefined,
    });
    setAddMemberNotice(res.message);
    if (res.ok) {
      setNewName('');
      setNewEmail('');
      setNewWhatsapp('');
      setNewPassword('');
      await refreshAll();
    }
  };

  const handleAddCoreTeam = async (e: FormEvent) => {
    e.preventDefault();
    if (!ctName.trim() || !ctRole.trim()) return;
    await clubDataService.addCoreTeamMember({
      name: ctName,
      role: ctRole,
      department: ctDept,
      initials: ctInitials,
    });
    setCtName('');
    setCtRole('');
    setCtInitials('');
    setCoreTeam(await clubDataService.getCoreTeam());
  };

  const isAuthorizedAdmin =
    Boolean(adminProfile && adminProfile.status === 'approved' && adminProfile.role === 'admin');

  const pendingRequests = membershipRequests.filter((r) => r.status === 'pending');
  const pendingMembers = members.filter((m) => m.status === 'pending');
  const totalPendingCount = pendingRequests.length + pendingMembers.length;
  const filteredMembers = members.filter((m) => {
    const statusOk = statusFilter === 'all' || m.status === statusFilter;
    const q = memberSearch.trim().toLowerCase();
    const searchOk =
      !q ||
      m.fullName.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.whatsappNumber.toLowerCase().includes(q) ||
      m.department.toLowerCase().includes(q) ||
      m.role.toLowerCase().includes(q);
    return statusOk && searchOk;
  });

  const totalCheckins = Object.values(attendanceCounts).reduce((sum, n) => sum + n, 0);

  return (
    <main className="society-page">
      <header className="society-hero">
        <OrbitalField compact />
        <div className="society-hero__copy">
          <h1>Admin Console</h1>
          <p>
            Approve registrations as Member or Core Team, manage the private club directory, appoint
            facilitators, generate QR session codes, and host live Blooket-style quizzes.
          </p>
        </div>
      </header>

      <section className="society-section society-section--first">
        {!backendReady && (
          <div className="portal-alert portal-alert--error" style={{ marginBottom: 28 }} role="alert">
            Admin services are temporarily unavailable. Please try again shortly.
          </div>
        )}

        {loading ? (
          <p>Checking administrator session...</p>
        ) : !isAuthorizedAdmin ? (
          <div style={{ maxWidth: 540 }}>
            <h2 style={{ marginBottom: 14 }}>Administrator sign in</h2>
            <p style={{ marginBottom: 22 }}>
              Sign in with an approved administrator account.
            </p>

            {authError && (
              <div className="portal-alert portal-alert--error" role="alert">
                {authError}
              </div>
            )}

            <form onSubmit={(e) => void handleAdminLogin(e)}>
              <div className="form-field">
                <label htmlFor="admin-email">Admin email</label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  placeholder="admin@fet.edu"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="admin-password">Password</label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  placeholder="Enter password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                />
              </div>

              <div className="society-actions" style={{ marginTop: 12 }}>
                <button type="submit" className="society-button" disabled={signingIn}>
                  {signingIn ? 'Signing in...' : 'Unlock Admin Console'} <ArrowRightIcon />
                </button>
              </div>
            </form>

            <div className="provenance-box" style={{ marginTop: 28 }}>
              <p>
                <strong>Administrator access:</strong> Club administrator accounts are provisioned
                directly by the club lead.
              </p>
            </div>
          </div>
        ) : (
          <div>
            {/* Top summary & sign out */}
            <div className="portal-header-bar">
              <div className="tutorial-filter-pills" role="tablist" aria-label="Admin sections">
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'members'}
                  className={`filter-pill${tab === 'members' ? ' filter-pill--active' : ''}`}
                  onClick={() => setTab('members')}
                >
                  Members &amp; Approvals ({members.length})
                  {totalPendingCount > 0 ? ` · ${totalPendingCount} pending` : ''}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'attendance'}
                  className={`filter-pill${tab === 'attendance' ? ' filter-pill--active' : ''}`}
                  onClick={() => setTab('attendance')}
                >
                  QR Attendance ({sessions.length} sessions)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'core-team'}
                  className={`filter-pill${tab === 'core-team' ? ' filter-pill--active' : ''}`}
                  onClick={() => setTab('core-team')}
                >
                  Core Team Facilitators ({coreTeam.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'blog-analytics'}
                  className={`filter-pill${tab === 'blog-analytics' ? ' filter-pill--active' : ''}`}
                  onClick={() => setTab('blog-analytics')}
                >
                  Blog Analytics
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'quizzes'}
                  className={`filter-pill${tab === 'quizzes' ? ' filter-pill--active' : ''}`}
                  onClick={() => setTab('quizzes')}
                >
                  Quiz Games (Host)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'donations'}
                  className={`filter-pill${tab === 'donations' ? ' filter-pill--active' : ''}`}
                  onClick={() => setTab('donations')}
                >
                  Donations (Private)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'announcements'}
                  className={`filter-pill${tab === 'announcements' ? ' filter-pill--active' : ''}`}
                  onClick={() => setTab('announcements')}
                >
                  Announcements
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'audit-logs'}
                  className={`filter-pill${tab === 'audit-logs' ? ' filter-pill--active' : ''}`}
                  onClick={() => setTab('audit-logs')}
                >
                  Audit Logs
                </button>
              </div>

              <button
                type="button"
                className="society-button society-button--secondary"
                onClick={async () => {
                  await clubDataService.signOut();
                  setAdminProfile(null);
                }}
              >
                Sign out Admin
              </button>
            </div>

            {/* Admin KPI strip */}
            <div className="pulse-metrics" style={{ marginTop: 24 }}>
              <div className="pulse-metric">
                <div className="pulse-metric__value">{members.length}</div>
                <div className="pulse-metric__label">Total accounts (admin-only)</div>
              </div>
              <div className="pulse-metric">
                <div className="pulse-metric__value">{totalPendingCount}</div>
                <div className="pulse-metric__label">Pending approvals</div>
              </div>
              <div className="pulse-metric">
                <div className="pulse-metric__value">{coreTeam.length}</div>
                <div className="pulse-metric__label">Public Core Team facilitators</div>
              </div>
              <div className="pulse-metric">
                <div className="pulse-metric__value">{totalCheckins}</div>
                <div className="pulse-metric__label">Total QR check-ins logged</div>
              </div>
            </div>

            {/* TAB 1: MEMBERS & APPROVALS */}
            {tab === 'members' && (
              <div style={{ marginTop: 32 }}>
                {approvalNotice && (
                  <div
                    className={`portal-alert ${
                      approvalNoticeType === 'error'
                        ? 'portal-alert--error'
                        : 'portal-alert--success'
                    }`}
                    role={approvalNoticeType === 'error' ? 'alert' : 'status'}
                    style={{ marginBottom: 22 }}
                  >
                    {approvalNotice}
                  </div>
                )}

                <div className="portal-card" style={{ marginBottom: 32 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <h3>Pending Registration Approvals ({totalPendingCount})</h3>
                    <button
                      type="button"
                      className="completion-btn"
                      onClick={() => void refreshAll()}
                    >
                      Refresh list
                    </button>
                  </div>
                  <p style={{ fontSize: 13, marginTop: 6 }}>
                    Validating an applicant approves them as <strong>Member</strong> or{' '}
                    <strong>Core Team</strong> and sends them a confirmation email so they can
                    sign in to the Member Portal, scan QR codes, and join live quizzes.
                  </p>
                  {totalPendingCount === 0 ? (
                    <p style={{ fontSize: 14, color: 'var(--soc-muted)', marginTop: 14 }}>
                      No pending membership confirmations right now — new student registrations
                      appear here automatically.
                    </p>
                  ) : (
                    <ul className="material-list" style={{ marginTop: 14, marginBottom: 0 }}>
                      {pendingRequests.map((req) => (
                        <li key={req.id} className="admin-member-row">
                          <div style={{ flex: 1, minWidth: 220 }}>
                            <strong style={{ color: 'var(--soc-accent)' }}>{req.fullName}</strong>
                            <span className="material-metadata">
                              {req.email}
                              {req.whatsappNumber ? ` · WhatsApp: ${req.whatsappNumber}` : ''} ·{' '}
                              {req.department} · {req.yearOfStudy} · {req.trackInterest}
                            </span>
                            {req.goals && (
                              <p style={{ fontSize: 13, marginTop: 6 }}>Goal: {req.goals}</p>
                            )}
                            <div style={{ marginTop: 10 }}>
                              <input
                                type="text"
                                aria-label={`Optional Core Team title for ${req.fullName}`}
                                placeholder="Core Team title if promoted (e.g. Workshop Lead)"
                                value={pendingCoreTitles[req.id] ?? ''}
                                onChange={(e) =>
                                  setPendingCoreTitles((prev) => ({
                                    ...prev,
                                    [req.id]: e.target.value,
                                  }))
                                }
                                style={{
                                  background: 'var(--soc-bg)',
                                  border: '1px solid var(--soc-line)',
                                  color: 'var(--soc-text)',
                                  fontFamily: 'inherit',
                                  fontSize: 13,
                                  padding: '7px 10px',
                                  width: 'min(100%, 340px)',
                                }}
                              />
                            </div>
                          </div>
                          <div className="admin-row-actions" style={{ flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="society-button"
                              disabled={approvingId === req.id}
                              style={{ minHeight: 38, padding: '8px 14px' }}
                              onClick={async () => {
                                setApprovingId(req.id);
                                const res = await clubDataService.approveMembershipRequest(
                                  req,
                                  'member'
                                );
                                setApprovalNotice(res.message);
                                setApprovingId(null);
                                await refreshAll();
                              }}
                            >
                              {approvingId === req.id ? 'Approving...' : 'Approve as Member'}
                            </button>
                            <button
                              type="button"
                              className="society-button society-button--secondary"
                              disabled={approvingId === req.id}
                              style={{
                                minHeight: 38,
                                padding: '8px 14px',
                                borderColor: 'var(--soc-accent)',
                              }}
                              onClick={async () => {
                                setApprovingId(req.id);
                                const res = await clubDataService.approveMembershipRequest(
                                  req,
                                  'core',
                                  pendingCoreTitles[req.id] || 'Core Team Facilitator'
                                );
                                setApprovalNotice(res.message);
                                setApprovingId(null);
                                await refreshAll();
                              }}
                            >
                              Approve as Core Team
                            </button>
                            <button
                              type="button"
                              className="completion-btn"
                              disabled={approvingId === req.id}
                              onClick={async () => {
                                await clubDataService.declineMembershipRequest(req.id);
                                setApprovalNotice(`Declined membership request from ${req.fullName}.`);
                                await refreshAll();
                              }}
                            >
                              Decline
                            </button>
                          </div>
                        </li>
                      ))}
                      {pendingMembers.map((m) => (
                        <li key={m.id} className="admin-member-row">
                          <div style={{ flex: 1, minWidth: 220 }}>
                            <strong style={{ color: 'var(--soc-accent)' }}>{m.fullName}</strong>
                            <span className="material-metadata">
                              {m.email}
                              {m.whatsappNumber ? ` · WhatsApp: ${m.whatsappNumber}` : ''} ·{' '}
                              {m.department} · {m.yearOfStudy} · {m.trackInterest}
                            </span>
                            {m.goals && (
                              <p style={{ fontSize: 13, marginTop: 6 }}>Goal: {m.goals}</p>
                            )}
                            <div style={{ marginTop: 10 }}>
                              <input
                                type="text"
                                aria-label={`Optional Core Team title for ${m.fullName}`}
                                placeholder="Core Team title if promoted (e.g. Workshop Lead)"
                                value={pendingCoreTitles[m.id] ?? ''}
                                onChange={(e) =>
                                  setPendingCoreTitles((prev) => ({
                                    ...prev,
                                    [m.id]: e.target.value,
                                  }))
                                }
                                style={{
                                  background: 'var(--soc-bg)',
                                  border: '1px solid var(--soc-line)',
                                  color: 'var(--soc-text)',
                                  fontFamily: 'inherit',
                                  fontSize: 13,
                                  padding: '7px 10px',
                                  width: 'min(100%, 340px)',
                                }}
                              />
                            </div>
                          </div>
                          <div className="admin-row-actions" style={{ flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="society-button"
                              disabled={approvingId === m.id}
                              style={{ minHeight: 38, padding: '8px 14px' }}
                              onClick={async () => {
                                setApprovingId(m.id);
                                const res = await clubDataService.approveMemberProfile(
                                  m.id,
                                  'member'
                                );
                                setApprovalNotice(res.message);
                                setApprovingId(null);
                                await refreshAll();
                              }}
                            >
                              {approvingId === m.id ? 'Approving...' : 'Approve as Member'}
                            </button>
                            <button
                              type="button"
                              className="society-button society-button--secondary"
                              disabled={approvingId === m.id}
                              style={{
                                minHeight: 38,
                                padding: '8px 14px',
                                borderColor: 'var(--soc-accent)',
                              }}
                              onClick={async () => {
                                setApprovingId(m.id);
                                const res = await clubDataService.approveMemberProfile(
                                  m.id,
                                  'core',
                                  pendingCoreTitles[m.id] || 'Core Team Facilitator'
                                );
                                setApprovalNotice(res.message);
                                setApprovingId(null);
                                await refreshAll();
                              }}
                            >
                              Approve as Core Team
                            </button>
                            <button
                              type="button"
                              className="completion-btn"
                              disabled={approvingId === m.id}
                              onClick={async () => {
                                await clubDataService.updateMemberStatus(m.id, 'declined');
                                setApprovalNotice(`Declined registration for ${m.fullName}.`);
                                await refreshAll();
                              }}
                            >
                              Decline
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="connect-grid">
                  <div>
                    <h2 style={{ fontSize: 32, marginBottom: 14 }}>All Club Accounts</h2>
                    <p style={{ fontSize: 14, marginBottom: 18 }}>
                      Visible exclusively to club administrators. Manage Member vs Core Team roles,
                      attendance counts, and rank badges.
                    </p>

                    <div className="tutorial-filter-bar" style={{ marginTop: 0 }}>
                      <div className="tutorial-filter-pills">
                        {(['all', 'approved', 'pending', 'declined'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            className={`filter-pill${
                              statusFilter === st ? ' filter-pill--active' : ''
                            }`}
                            onClick={() => setStatusFilter(st)}
                          >
                            {st[0].toUpperCase() + st.slice(1)}
                          </button>
                        ))}
                      </div>
                      <input
                        type="search"
                        className="tutorial-search-input"
                        placeholder="Search accounts..."
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                      />
                    </div>

                    <ul className="material-list">
                      {filteredMembers.map((m) => {
                        const count = attendanceCounts[m.id] ?? 0;
                        const badge = clubDataService.getBadgeMeta(count);
                        return (
                          <li
                            key={m.id}
                            className="admin-member-row admin-member-card"
                          >
                            <div className="admin-member-card__top">
                              <div className="admin-member-card__info">
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    gap: 8,
                                  }}
                                >
                                  <strong style={{ color: 'var(--soc-accent)' }}>
                                    {m.fullName}
                                  </strong>
                                  <span
                                    className={`role-pill ${
                                      m.role === 'core' || m.role === 'admin'
                                        ? 'role-pill--core'
                                        : 'role-pill--member'
                                    }`}
                                  >
                                    {m.role === 'admin'
                                      ? 'Admin'
                                      : m.role === 'core'
                                        ? `Core Team${m.coreTitle ? ` · ${m.coreTitle}` : ''}`
                                        : 'Member'}
                                  </span>
                                  <span className={`status-pill status-pill--${m.status}`}>
                                    {m.status}
                                  </span>
                                  <BadgePill tier={badge.tier} count={count} showCount />
                                </div>
                                <span className="material-metadata">
                                  {m.email}
                                  {m.whatsappNumber ? ` · WhatsApp: ${m.whatsappNumber}` : ''} ·{' '}
                                  {m.department} · {m.yearOfStudy} · {m.trackInterest}
                                </span>
                                {emailRowFeedback[m.id] && (
                                  <p
                                    role={emailRowFeedback[m.id].ok ? 'status' : 'alert'}
                                    style={{
                                      fontSize: 12.5,
                                      marginTop: 6,
                                      color: emailRowFeedback[m.id].ok
                                        ? 'var(--soc-pixel-green)'
                                        : '#b83b5e',
                                    }}
                                  >
                                    {emailRowFeedback[m.id].message}
                                  </p>
                                )}
                              </div>

                              <div className="admin-member-card__actions">
                                {m.status !== 'approved' && (
                                  <button
                                    type="button"
                                    className="completion-btn"
                                    disabled={approvingId === m.id}
                                    onClick={async () => {
                                      setApprovingId(m.id);
                                      const res = await clubDataService.approveMemberProfile(
                                        m.id,
                                        m.role === 'core' ? 'core' : 'member',
                                        m.coreTitle
                                      );
                                      setApprovalNoticeType(res.ok ? 'success' : 'error');
                                      setApprovalNotice(res.message);
                                      setApprovingId(null);
                                      await refreshAll();
                                    }}
                                  >
                                    Approve
                                  </button>
                                )}
                                {m.status === 'approved' && m.role !== 'admin' && (
                                  <button
                                    type="button"
                                    className="completion-btn"
                                    onClick={() => {
                                      const nextRole: MemberRole =
                                        m.role === 'core' ? 'member' : 'core';
                                      setConfirmState({
                                        title:
                                          nextRole === 'core'
                                            ? 'Promote to Core Team?'
                                            : 'Move to regular Member?',
                                        message:
                                          nextRole === 'core'
                                            ? `Promote ${m.fullName} to Core Team? They will gain Core Team Studio access and appear on the public Core Team page.`
                                            : `Change ${m.fullName} from Core Team back to regular Member? They will lose Core Team Studio access.`,
                                        confirmLabel:
                                          nextRole === 'core' ? 'Promote' : 'Set as Member',
                                        danger: nextRole !== 'core',
                                        action: async () => {
                                          await clubDataService.updateMemberRole(
                                            m.id,
                                            nextRole,
                                            nextRole === 'core'
                                              ? 'Core Team Facilitator'
                                              : undefined
                                          );
                                          setApprovalNoticeType('success');
                                          setApprovalNotice(
                                            nextRole === 'core'
                                              ? `${m.fullName} promoted to Core Team.`
                                              : `${m.fullName} set as regular Member.`
                                          );
                                          await refreshAll();
                                        },
                                      });
                                    }}
                                  >
                                    {m.role === 'core' ? 'Set as Member' : 'Promote to Core Team'}
                                  </button>
                                )}
                                {m.status === 'approved' && m.role !== 'admin' && (
                                  <button
                                    type="button"
                                    className="completion-btn"
                                    disabled={sendingEmailId === m.id}
                                    onClick={async () => {
                                      setSendingEmailId(m.id);
                                      setEmailRowFeedback((prev) => {
                                        const next = { ...prev };
                                        delete next[m.id];
                                        return next;
                                      });
                                      const res =
                                        await clubDataService.sendApprovalConfirmationEmail(
                                          m.email
                                        );
                                      setSendingEmailId(null);
                                      setApprovalNoticeType(res.ok ? 'success' : 'error');
                                      setApprovalNotice(res.message);
                                      setEmailRowFeedback((prev) => ({
                                        ...prev,
                                        [m.id]: { ok: res.ok, message: res.message },
                                      }));
                                    }}
                                  >
                                    {sendingEmailId === m.id
                                      ? 'Sending...'
                                      : 'Send Email'}
                                  </button>
                                )}
                                {m.role !== 'admin' && (
                                  <button
                                    type="button"
                                    className="completion-btn completion-btn--danger"
                                    onClick={() => {
                                      setConfirmState({
                                        title: 'Remove member?',
                                        message: `Are you sure you want to permanently remove ${m.fullName} (${m.email}) from FET AI Club? This action cannot be undone.`,
                                        confirmLabel: 'Remove Member',
                                        danger: true,
                                        action: async () => {
                                          await clubDataService.removeMemberProfile(m.id);
                                          setApprovalNoticeType('success');
                                          setApprovalNotice(`Removed ${m.fullName} from the club.`);
                                          await refreshAll();
                                        },
                                      });
                                    }}
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                            </div>

                            {m.status === 'approved' && m.role === 'core' && (
                              <div className="admin-role-bar">
                                <span className="admin-role-bar__label">Core Role / Title</span>
                                <input
                                  type="text"
                                  aria-label={`Core role for ${m.fullName}`}
                                  placeholder="e.g. Programs Director, Program Facilitator"
                                  value={pendingCoreTitles[m.id] ?? m.coreTitle ?? ''}
                                  onChange={(e) =>
                                    setPendingCoreTitles((prev) => ({
                                      ...prev,
                                      [m.id]: e.target.value,
                                    }))
                                  }
                                />
                                <button
                                  type="button"
                                  className="society-button society-button--secondary"
                                  disabled={
                                    savingCoreId === m.id ||
                                    (pendingCoreTitles[m.id] ?? m.coreTitle ?? '').trim() ===
                                      (m.coreTitle ?? '').trim()
                                  }
                                  style={{ padding: '7px 14px', fontSize: 12.5, whiteSpace: 'nowrap' }}
                                  onClick={async () => {
                                    const nextTitle = (
                                      pendingCoreTitles[m.id] ??
                                      m.coreTitle ??
                                      ''
                                    ).trim();
                                    if (!nextTitle) return;
                                    setSavingCoreId(m.id);
                                    await clubDataService.updateMemberRole(
                                      m.id,
                                      'core',
                                      nextTitle
                                    );
                                    setSavingCoreId(null);
                                    setApprovalNoticeType('success');
                                    setApprovalNotice(`Saved role "${nextTitle}" for ${m.fullName}.`);
                                    await refreshAll();
                                  }}
                                >
                                  {savingCoreId === m.id ? 'Saving...' : 'Save Role'}
                                </button>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Create Account Directly */}
                  <div className="portal-card" style={{ alignSelf: 'start' }}>
                    <h3>Create Account Directly</h3>
                    <p style={{ fontSize: 14, marginTop: 8, marginBottom: 18 }}>
                      Creates a new club user account &amp; profile immediately as{' '}
                      <strong>Member</strong> or <strong>Core Team</strong>.
                    </p>

                    {addMemberNotice && (
                      <div className="portal-alert portal-alert--success" style={{ marginBottom: 16 }}>
                        {addMemberNotice}
                      </div>
                    )}

                    <form onSubmit={(e) => void handleAddMember(e)}>
                      <div className="form-field">
                        <label htmlFor="adm-mem-role">Account Role</label>
                        <select
                          id="adm-mem-role"
                          value={newRole}
                          onChange={(e) => setNewRole(e.target.value as 'member' | 'core')}
                        >
                          <option value="member">Member (Portal, QR Attendance, Quiz Arena)</option>
                          <option value="core">
                            Core Team (Full Member access + Core Team Studio)
                          </option>
                        </select>
                      </div>

                      {newRole === 'core' && (
                        <div className="form-field">
                          <label htmlFor="adm-core-title">Core Team Title</label>
                          <input
                            id="adm-core-title"
                            type="text"
                            required
                            placeholder="e.g. Workshop Facilitator / Content Lead"
                            value={newCoreTitle}
                            onChange={(e) => setNewCoreTitle(e.target.value)}
                          />
                        </div>
                      )}

                      <div className="form-field">
                        <label htmlFor="adm-mem-name">Full name</label>
                        <input
                          id="adm-mem-name"
                          type="text"
                          required
                          placeholder="e.g. Chidi O."
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="adm-mem-email">Email</label>
                        <input
                          id="adm-mem-email"
                          type="email"
                          required
                          placeholder="chidi@fet.edu"
                          value={newEmail}
                          onChange={(e) => setNewEmail(e.target.value)}
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="adm-mem-wa">WhatsApp number (optional)</label>
                        <input
                          id="adm-mem-wa"
                          type="tel"
                          placeholder="+237 670 000 000"
                          value={newWhatsapp}
                          onChange={(e) => setNewWhatsapp(e.target.value)}
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="adm-mem-pw">Initial password (min 6 chars)</label>
                        <input
                          id="adm-mem-pw"
                          type="password"
                          required
                          minLength={6}
                          placeholder="Temporary password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="adm-mem-dept">Department</label>
                        <select
                          id="adm-mem-dept"
                          value={newDept}
                          onChange={(e) => setNewDept(e.target.value)}
                        >
                          <option>Computer Engineering</option>
                          <option>Software Engineering</option>
                          <option>Electrical &amp; Electronic Engineering</option>
                          <option>Mechanical &amp; Industrial Engineering</option>
                          <option>Other / Interdisciplinary</option>
                        </select>
                      </div>
                      <div className="form-field">
                        <label htmlFor="adm-mem-year">Year of study</label>
                        <select
                          id="adm-mem-year"
                          value={newYear}
                          onChange={(e) => setNewYear(e.target.value)}
                        >
                          <option>Year 1</option>
                          <option>Year 2</option>
                          <option>Year 3</option>
                          <option>Year 4</option>
                          <option>Postgraduate / MSc / PhD</option>
                        </select>
                      </div>
                      <div className="form-field">
                        <label htmlFor="adm-mem-track">Primary track</label>
                        <select
                          id="adm-mem-track"
                          value={newTrack}
                          onChange={(e) => setNewTrack(e.target.value)}
                        >
                          <option>Tutorials &amp; Workshops</option>
                          <option>FET Labs (Research Squad)</option>
                          <option>FET HackAI (Hackathon)</option>
                          <option>Journal Club (Paper Reading)</option>
                        </select>
                      </div>
                      <button type="submit" className="society-button">
                        Create &amp; Approve Account <ArrowRightIcon />
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: ATTENDANCE & QR CODE GENERATOR (Harmonized shared component) */}
            {tab === 'attendance' && (
              <QrAttendanceManager
                sessions={sessions}
                attendanceCounts={attendanceCounts}
                onSessionsChanged={refreshAll}
              />
            )}

            {/* TAB 3: CORE TEAM FACILITATORS */}
            {tab === 'core-team' && (
              <div style={{ marginTop: 32 }} className="connect-grid">
                <div>
                  <h2 style={{ fontSize: 32, marginBottom: 14 }}>Public Core Team Facilitators</h2>
                  <p style={{ fontSize: 14, marginBottom: 16 }}>
                    Only real <strong>Core Team</strong> database accounts appear here and on{' '}
                    <Link
                      to="/about-us/#core-team"
                      style={{ color: 'var(--soc-accent)', textDecoration: 'underline' }}
                    >
                      About Us → Core Team
                    </Link>
                    . Edit each member&rsquo;s title below and click <strong>Save</strong>.
                  </p>

                  {coreNotice && (
                    <div
                      className={`portal-alert ${
                        coreNotice.ok ? 'portal-alert--success' : 'portal-alert--error'
                      }`}
                      style={{ marginBottom: 16 }}
                    >
                      {coreNotice.message}
                    </div>
                  )}

                  <ul className="material-list">
                    {coreTeam.map((member) => {
                      const draftRole = editingCoreRoles[member.id] ?? member.role;
                      const isDirty = draftRole.trim() !== member.role.trim();
                      return (
                        <li
                          key={member.id}
                          className="admin-member-row"
                          style={{ flexDirection: 'column', alignItems: 'stretch', gap: 12 }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 14,
                              flexWrap: 'wrap',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                              <div
                                className="society-member__avatar"
                                style={{ width: 48, height: 54, fontSize: 18 }}
                              >
                                {member.initials}
                              </div>
                              <div>
                                <strong style={{ color: 'var(--soc-accent)' }}>{member.name}</strong>
                                <span className="material-metadata">
                                  {member.role} · {member.department}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              className="completion-btn completion-btn--danger"
                              onClick={() => {
                                setConfirmState({
                                  title: 'Remove from Core Team?',
                                  message: `Remove ${member.name} from the public Core Team? If linked to an account, they will be moved back to regular Member.`,
                                  confirmLabel: 'Remove',
                                  danger: true,
                                  action: async () => {
                                    await clubDataService.removeCoreTeamMember(member.id);
                                    setCoreNotice({
                                      ok: true,
                                      message: `Removed ${member.name} from Core Team.`,
                                    });
                                    await refreshAll();
                                  },
                                });
                              }}
                            >
                              Remove
                            </button>
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              gap: 8,
                              alignItems: 'center',
                              flexWrap: 'wrap',
                            }}
                          >
                            <input
                              type="text"
                              aria-label={`Role for ${member.name}`}
                              value={draftRole}
                              onChange={(e) =>
                                setEditingCoreRoles((prev) => ({
                                  ...prev,
                                  [member.id]: e.target.value,
                                }))
                              }
                              placeholder="Assign role / title..."
                              style={{
                                flex: 1,
                                minWidth: 210,
                                padding: '8px 12px',
                                borderRadius: 8,
                                border: '1px solid var(--soc-border)',
                                background: 'var(--soc-bg)',
                                color: 'var(--soc-ink)',
                                fontSize: 13.5,
                              }}
                            />
                            <button
                              type="button"
                              className="society-button society-button--secondary"
                              disabled={!isDirty || savingCoreId === member.id}
                              style={{ padding: '7px 14px', fontSize: 13 }}
                              onClick={async () => {
                                setCoreNotice(null);
                                setSavingCoreId(member.id);
                                const res = await clubDataService.updateCoreTeamMemberRole(
                                  member.id,
                                  draftRole
                                );
                                setSavingCoreId(null);
                                if (!res.ok) {
                                  setCoreNotice({
                                    ok: false,
                                    message: res.error ?? 'Could not save role.',
                                  });
                                  return;
                                }
                                setCoreNotice({
                                  ok: true,
                                  message: `Updated role for ${member.name}.`,
                                });
                                await refreshAll();
                              }}
                            >
                              {savingCoreId === member.id ? 'Saving...' : 'Save Role'}
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="portal-card" style={{ alignSelf: 'start' }}>
                  <h3>Add Core Team Profile Entry</h3>
                  <form onSubmit={(e) => void handleAddCoreTeam(e)} style={{ marginTop: 14 }}>
                    <div className="form-field">
                      <label htmlFor="ct-name">Facilitator name</label>
                      <input
                        id="ct-name"
                        type="text"
                        required
                        placeholder="e.g. Grace O."
                        value={ctName}
                        onChange={(e) => setCtName(e.target.value)}
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="ct-role">Role / Title</label>
                      <input
                        id="ct-role"
                        type="text"
                        required
                        placeholder="e.g. Robotics & Edge AI Facilitator"
                        value={ctRole}
                        onChange={(e) => setCtRole(e.target.value)}
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="ct-dept">Department</label>
                      <input
                        id="ct-dept"
                        type="text"
                        required
                        value={ctDept}
                        onChange={(e) => setCtDept(e.target.value)}
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="ct-initials">Monogram initials (optional)</label>
                      <input
                        id="ct-initials"
                        type="text"
                        maxLength={3}
                        placeholder="Auto-generated if left blank"
                        value={ctInitials}
                        onChange={(e) => setCtInitials(e.target.value)}
                      />
                    </div>
                    <button type="submit" className="society-button">
                      Add to Core Team <ArrowRightIcon />
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* TAB 4: BLOG ANALYTICS */}
            {tab === 'blog-analytics' && <BlogAnalyticsPanel posts={blogPosts} />}

            {/* TAB 5: LIVE QUIZ HOST */}
            {tab === 'quizzes' && <AdminQuizTab />}

            {/* TAB 5: PRIVATE DONATIONS & CONTRIBUTIONS */}
            {tab === 'donations' && <AdminDonationsTab />}

            {/* TAB 6: MEMBER ANNOUNCEMENTS & EMAIL BROADCAST */}
            {tab === 'announcements' && <AdminAnnouncementsTab />}

            {/* TAB 7: PRIVATE ACTIVITY & AUDIT LOGS */}
            {tab === 'audit-logs' && <AdminAuditLogsTab />}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        message={confirmState?.message ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        danger={confirmState?.danger}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          const action = confirmState?.action;
          setConfirmState(null);
          if (action) void action();
        }}
      />
    </main>
  );
}
