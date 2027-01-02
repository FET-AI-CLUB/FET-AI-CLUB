import { useEffect, useState, type FormEvent } from 'react';
import { Link } from '../router/Router';
import {
  clubDataService,
  type AttendanceDriveExportResult,
  type AttendanceRecord,
  type ClubSession,
} from '../services/clubDataService';
import { BadgePill } from './BadgePill';
import { ConfirmDialog } from './ConfirmDialog';
import { ArrowRightIcon } from './Icons';
import { QrCodeSvg } from './QrCodeSvg';

interface QrAttendanceManagerProps {
  sessions: ClubSession[];
  attendanceCounts?: Record<string, number>;
  onSessionsChanged: () => Promise<void>;
  onEventsChanged?: () => Promise<void>;
}

export function QrAttendanceManager({
  sessions,
  attendanceCounts = {},
  onSessionsChanged,
  onEventsChanged,
}: QrAttendanceManagerProps) {
  const [selectedSessionId, setSelectedSessionId] = useState<string>(sessions[0]?.id ?? '');
  const [attendees, setAttendees] = useState<AttendanceRecord[]>([]);
  const [copiedCheckinUrl, setCopiedCheckinUrl] = useState(false);
  const [closingOrExporting, setClosingOrExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<AttendanceDriveExportResult | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; message: string } | null>(null);

  // Create session form
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newTime, setNewTime] = useState('13:00');
  const [newLocation, setNewLocation] = useState('FET Innovation Hub');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  // Email modal
  const [loadingEmailId, setLoadingEmailId] = useState<string | null>(null);
  const [emailModal, setEmailModal] = useState<{
    sessionTitle: string;
    emails: string[];
    subject: string;
    body: string;
    copiedField?: 'emails' | 'body' | null;
  } | null>(null);

  // Confirm dialog
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    action: () => Promise<void>;
  } | null>(null);

  const activeSession = sessions.find((s) => s.id === selectedSessionId) ?? sessions[0] ?? null;

  useEffect(() => {
    if (!activeSession) {
      setAttendees([]);
      return;
    }
    let active = true;
    clubDataService.getSessionAttendanceForAdmin(activeSession.id).then((list) => {
      if (active) setAttendees(list);
    });
    return () => {
      active = false;
    };
  }, [activeSession?.id, sessions.length]);

  const checkinUrl = activeSession
    ? `${window.location.origin}/checkin/?code=${encodeURIComponent(activeSession.qrToken)}`
    : '';

  const openSessionEmailModal = async (session: ClubSession) => {
    setNotice(null);
    setLoadingEmailId(session.id);
    const members = await clubDataService.getApprovedMemberEmailsForTeam();
    setLoadingEmailId(null);
    const emails = members.map((m) => m.email).filter(Boolean);
    if (emails.length === 0) {
      setNotice({ ok: false, message: 'No approved member emails found yet.' });
      return;
    }

    const portalUrl = `${window.location.origin}/checkin/?code=${encodeURIComponent(session.qrToken)}`;
    const subject = `FET AI Club Session: ${session.title} (${session.dateLabel})`;
    const body = [
      'Hello FET AI Club Member,',
      '',
      'A new workshop session has been scheduled:',
      `• Session: ${session.title}`,
      `• Date & Time: ${session.dateLabel}`,
      `• Location: ${session.location}`,
      `• Session Code: ${session.qrToken}`,
      '',
      `Check in during the session at: ${portalUrl}`,
      '',
      'See you there!',
      'FET Artificial Intelligence Club · University of Buea',
    ].join('\n');

    setEmailModal({
      sessionTitle: session.title,
      emails,
      subject,
      body,
      copiedField: null,
    });
  };

  const handleCreateSession = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDate || !newTime) return;
    setNotice(null);
    setCreating(true);

    const parsed = new Date(`${newDate}T${newTime}`);
    const dateLabel = Number.isNaN(parsed.getTime())
      ? `${newDate} · ${newTime}`
      : parsed.toLocaleString(undefined, {
          weekday: 'short',
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });

    const res = await clubDataService.createSession({
      title: newTitle,
      dateLabel,
      location: newLocation,
    });

    if (!res.ok) {
      setCreating(false);
      setNotice({ ok: false, message: res.error ?? 'Could not create session.' });
      return;
    }

    await clubDataService.addEvent({
      title: newTitle,
      date: dateLabel,
      location: newLocation,
      track: 'Workshop Session',
      description:
        newDesc.trim() ||
        `Hands-on FET AI Club session at ${newLocation}. Check in using the session QR code in your Member Portal.`,
    });

    await onSessionsChanged();
    if (onEventsChanged) await onEventsChanged();
    setCreating(false);
    setNotice({
      ok: true,
      message: `Session "${newTitle}" created (${dateLabel}) and added to the Events page! Click "Email All Members" to notify everyone.`,
    });
    setNewTitle('');
    setNewDesc('');
  };

  return (
    <div style={{ marginTop: 28 }} className="connect-grid">
      <div>
        <h2 style={{ fontSize: 32, marginBottom: 14 }}>Session QR Code Generator</h2>
        <p style={{ fontSize: 14, marginBottom: 20 }}>
          Project a scannable QR code on screen so approved members can check in, notify everyone,
          rotate codes, or close and export attendance to Google Drive.
        </p>

        {notice && (
          <div
            className={`portal-alert ${notice.ok ? 'portal-alert--success' : 'portal-alert--error'}`}
            style={{ marginBottom: 18 }}
          >
            {notice.message}
          </div>
        )}

        {activeSession ? (
          <div className="portal-card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 16,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <span
                  className={`status-pill ${
                    activeSession.active ? 'status-pill--approved' : 'status-pill--declined'
                  }`}
                >
                  {activeSession.active ? 'Check-in Open' : 'Check-in Closed'}
                </span>
                <h3 style={{ marginTop: 10 }}>{activeSession.title}</h3>
                <p style={{ fontSize: 13, marginTop: 4 }}>
                  {activeSession.dateLabel} · {activeSession.location}
                </p>
              </div>
              <QrCodeSvg value={checkinUrl} size={196} />
            </div>

            <div className="address-box" style={{ marginTop: 18 }}>
              <code>{activeSession.qrToken}</code>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(checkinUrl);
                    setCopiedCheckinUrl(true);
                    setTimeout(() => setCopiedCheckinUrl(false), 1800);
                  } catch {
                    setCopiedCheckinUrl(false);
                  }
                }}
              >
                {copiedCheckinUrl ? 'Copied link' : 'Copy scan link'}
              </button>
            </div>

            <div className="society-actions" style={{ marginTop: 18, flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                className="society-button society-button--secondary"
                disabled={closingOrExporting}
                onClick={async () => {
                  const wasOpen = activeSession.active;
                  setClosingOrExporting(true);
                  setExportNotice(null);
                  await clubDataService.toggleSessionActive(activeSession.id, wasOpen);
                  if (wasOpen) {
                    const freshAttendees = await clubDataService.getSessionAttendanceForAdmin(
                      activeSession.id
                    );
                    setAttendees(freshAttendees);
                    const exportRes = await clubDataService.exportSessionAttendanceToDrive(
                      { ...activeSession, active: false },
                      freshAttendees
                    );
                    setExportNotice(exportRes);
                  }
                  setClosingOrExporting(false);
                  await onSessionsChanged();
                }}
              >
                {closingOrExporting
                  ? 'Closing & Exporting...'
                  : activeSession.active
                    ? 'Close Check-in & Save Excel to Drive'
                    : 'Reopen Check-in'}
              </button>

              <button
                type="button"
                className="completion-btn"
                disabled={closingOrExporting}
                onClick={async () => {
                  setClosingOrExporting(true);
                  const freshAttendees = await clubDataService.getSessionAttendanceForAdmin(
                    activeSession.id
                  );
                  setAttendees(freshAttendees);
                  const exportRes = await clubDataService.exportSessionAttendanceToDrive(
                    activeSession,
                    freshAttendees,
                    { alsoDownloadLocally: true }
                  );
                  setExportNotice(exportRes);
                  setClosingOrExporting(false);
                }}
              >
                Export Excel (.xlsx) &amp; Save to Drive
              </button>

              <button
                type="button"
                className="society-button society-button--secondary"
                onClick={() => {
                  setConfirmState({
                    title: 'Rotate QR Code?',
                    message: `Generate a new QR token for "${activeSession.title}"? Anyone scanning the old printed/projected code will need the new one.`,
                    confirmLabel: 'Rotate Code',
                    action: async () => {
                      await clubDataService.regenerateSessionToken(
                        activeSession.id,
                        activeSession.qrToken
                      );
                      setNotice({ ok: true, message: 'Session QR code rotated.' });
                      await onSessionsChanged();
                    },
                  });
                }}
              >
                Rotate QR Code
              </button>

              <button
                type="button"
                className="society-button"
                disabled={loadingEmailId === activeSession.id}
                onClick={() => void openSessionEmailModal(activeSession)}
              >
                {loadingEmailId === activeSession.id ? 'Loading...' : 'Email All Members'}
              </button>

              <button
                type="button"
                className="completion-btn completion-btn--danger"
                onClick={() => {
                  setConfirmState({
                    title: 'Delete workshop session?',
                    message: `Delete "${activeSession.title}" and its matching Events page listing?`,
                    confirmLabel: 'Delete Session',
                    danger: true,
                    action: async () => {
                      const res = await clubDataService.deleteSession({
                        id: activeSession.id,
                        title: activeSession.title,
                        dateLabel: activeSession.dateLabel,
                      });
                      if (!res.ok) {
                        setNotice({ ok: false, message: res.error ?? 'Could not delete session.' });
                        return;
                      }
                      setNotice({
                        ok: true,
                        message: `Deleted session "${activeSession.title}" and its matching event.`,
                      });
                      await onSessionsChanged();
                      if (onEventsChanged) await onEventsChanged();
                    },
                  });
                }}
              >
                Delete Session
              </button>

              <Link
                className="society-text-link"
                to={`/checkin/?code=${encodeURIComponent(activeSession.qrToken)}`}
              >
                Test scan in Member Portal <ArrowRightIcon />
              </Link>
            </div>

            {exportNotice && (
              <div
                className={`portal-alert ${
                  exportNotice.ok ? 'portal-alert--success' : 'portal-alert--error'
                }`}
                role="status"
                style={{ marginTop: 14 }}
              >
                <p style={{ margin: 0 }}>{exportNotice.message}</p>
                <p style={{ margin: '6px 0 0', fontSize: 13 }}>
                  <a
                    href={exportNotice.fileUrl || exportNotice.folderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--soc-accent)', fontWeight: 600 }}
                  >
                    {exportNotice.uploadedToDrive
                      ? 'Open saved Excel file in Google Drive →'
                      : 'Open Session Attendance 2026-2027 Drive Folder →'}
                  </a>
                </p>
              </div>
            )}

            <div
              style={{
                marginTop: 26,
                borderTop: '1px solid var(--soc-line)',
                paddingTop: 18,
              }}
            >
              <h4>Marked Present ({attendees.length})</h4>
              {attendees.length === 0 ? (
                <p style={{ fontSize: 13, marginTop: 8 }}>
                  No check-ins recorded for this session yet.
                </p>
              ) : (
                <ul className="material-list" style={{ marginTop: 10, marginBottom: 0 }}>
                  {attendees.map((rec) => {
                    const count = attendanceCounts[rec.memberId] ?? 1;
                    const badge = clubDataService.getBadgeMeta(count);
                    return (
                      <li key={rec.id} style={{ padding: '12px 0' }}>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 12,
                            flexWrap: 'wrap',
                          }}
                        >
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 10,
                            }}
                          >
                            <strong style={{ color: 'var(--soc-accent)' }}>
                              {rec.memberName}
                            </strong>
                            <BadgePill tier={badge.tier} count={count} showCount />
                          </span>
                          <span style={{ fontSize: 12, color: 'var(--soc-muted)' }}>
                            {new Date(rec.checkedInAt).toLocaleTimeString()}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        ) : (
          <div className="portal-card">
            <p style={{ fontSize: 14, color: 'var(--soc-muted)', margin: 0 }}>
              No sessions created yet. Use the form on the right to start one.
            </p>
          </div>
        )}
      </div>

      <div>
        <div className="portal-card" style={{ marginBottom: 24 }}>
          <h3>Create New Session &amp; QR</h3>
          <p style={{ fontSize: 13.5, marginTop: 6, color: 'var(--soc-muted)' }}>
            Creates a live QR attendance session and automatically publishes it to the Events page.
          </p>
          <form onSubmit={(e) => void handleCreateSession(e)} style={{ marginTop: 14 }}>
            <div className="form-field">
              <label htmlFor="qr-sess-title">Session title</label>
              <input
                id="qr-sess-title"
                type="text"
                required
                placeholder="e.g. Transformers & Attention Lab"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="form-field">
                <label htmlFor="qr-sess-date">Date</label>
                <input
                  id="qr-sess-date"
                  type="date"
                  required
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="qr-sess-time">Time</label>
                <input
                  id="qr-sess-time"
                  type="time"
                  required
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                />
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="qr-sess-loc">Room / location</label>
              <input
                id="qr-sess-loc"
                type="text"
                required
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="qr-sess-desc">Short description for Events page (optional)</label>
              <textarea
                id="qr-sess-desc"
                rows={2}
                placeholder="What will participants learn or bring?"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
              />
            </div>
            <button type="submit" className="society-button" disabled={creating}>
              {creating ? 'Creating...' : 'Create, Add to Events & Show QR'} <ArrowRightIcon />
            </button>
          </form>
        </div>

        <div className="portal-card">
          <h3>All Sessions ({sessions.length})</h3>
          {sessions.length === 0 ? (
            <p style={{ fontSize: 13.5, marginTop: 10, color: 'var(--soc-muted)' }}>
              No sessions yet.
            </p>
          ) : (
            <ul className="material-list" style={{ marginTop: 12, marginBottom: 0 }}>
              {sessions.map((s) => {
                const isSelected = s.id === activeSession?.id;
                return (
                  <li key={s.id} style={{ padding: '10px 0' }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        flexWrap: 'wrap',
                        padding: '10px 12px',
                        borderRadius: 8,
                        background: isSelected ? 'var(--soc-surface)' : 'transparent',
                        border: isSelected
                          ? '1px solid var(--soc-accent)'
                          : '1px solid var(--soc-border)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedSessionId(s.id)}
                        style={{
                          flex: 1,
                          minWidth: 160,
                          textAlign: 'left',
                          background: 'transparent',
                          border: 0,
                          padding: 0,
                          cursor: 'pointer',
                          font: 'inherit',
                          color: 'inherit',
                        }}
                      >
                        <strong style={{ color: 'var(--soc-accent)', display: 'block' }}>
                          {s.title}
                        </strong>
                        <span style={{ fontSize: 12, color: 'var(--soc-muted)' }}>
                          {s.dateLabel} · {s.qrToken}
                        </span>
                      </button>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="completion-btn"
                          style={{ padding: '5px 10px', fontSize: 12 }}
                          disabled={loadingEmailId === s.id}
                          onClick={() => void openSessionEmailModal(s)}
                        >
                          Email
                        </button>
                        <button
                          type="button"
                          className="completion-btn completion-btn--danger"
                          style={{ padding: '5px 10px', fontSize: 12 }}
                          onClick={() => {
                            setConfirmState({
                              title: 'Delete workshop session?',
                              message: `Delete "${s.title}" and its matching Events page listing?`,
                              confirmLabel: 'Delete',
                              danger: true,
                              action: async () => {
                                const res = await clubDataService.deleteSession({
                                  id: s.id,
                                  title: s.title,
                                  dateLabel: s.dateLabel,
                                });
                                if (!res.ok) {
                                  setNotice({
                                    ok: false,
                                    message: res.error ?? 'Could not delete session.',
                                  });
                                  return;
                                }
                                setNotice({ ok: true, message: `Deleted session "${s.title}".` });
                                await onSessionsChanged();
                                if (onEventsChanged) await onEventsChanged();
                              },
                            });
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {emailModal && (
        <div
          className="portal-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Email all members"
          onClick={() => setEmailModal(null)}
        >
          <div
            className="portal-modal"
            style={{ maxWidth: 560, padding: '24px 26px', maxHeight: '88vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: 0, fontSize: 20 }}>
              Email All Members ({emailModal.emails.length})
            </h3>
            <p style={{ fontSize: 13.5, color: 'var(--soc-muted)', marginTop: 6 }}>
              Send this announcement for <strong>{emailModal.sessionTitle}</strong> via Gmail, your
              default mail app, or copy the BCC list &amp; message directly.
            </p>

            <div style={{ marginTop: 14 }}>
              <strong style={{ fontSize: 12, textTransform: 'uppercase', color: 'var(--soc-muted)' }}>
                Recipients (BCC — privacy protected)
              </strong>
              <div className="email-compose-box" style={{ marginTop: 6, maxHeight: 90 }}>
                {emailModal.emails.join(', ')}
              </div>
            </div>

            <div style={{ marginTop: 14 }}>
              <strong style={{ fontSize: 12, textTransform: 'uppercase', color: 'var(--soc-muted)' }}>
                Subject
              </strong>
              <div className="email-compose-box" style={{ marginTop: 6 }}>
                {emailModal.subject}
              </div>
            </div>

            <div style={{ marginTop: 14 }}>
              <strong style={{ fontSize: 12, textTransform: 'uppercase', color: 'var(--soc-muted)' }}>
                Message
              </strong>
              <div className="email-compose-box" style={{ marginTop: 6 }}>
                {emailModal.body}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 18 }}>
              <a
                className="society-button"
                style={{ padding: '8px 14px', fontSize: 13, textDecoration: 'none' }}
                target="_blank"
                rel="noopener noreferrer"
                href={`https://mail.google.com/mail/?view=cm&fs=1&bcc=${encodeURIComponent(
                  emailModal.emails.join(',')
                )}&su=${encodeURIComponent(emailModal.subject)}&body=${encodeURIComponent(
                  emailModal.body
                )}`}
              >
                Open in Gmail <ArrowRightIcon />
              </a>
              <a
                className="society-button society-button--secondary"
                style={{ padding: '8px 14px', fontSize: 13, textDecoration: 'none' }}
                href={`mailto:?bcc=${encodeURIComponent(
                  emailModal.emails.join(',')
                )}&subject=${encodeURIComponent(emailModal.subject)}&body=${encodeURIComponent(
                  emailModal.body
                )}`}
              >
                Open Mail App
              </a>
              <button
                type="button"
                className="completion-btn"
                onClick={async () => {
                  await navigator.clipboard.writeText(emailModal.emails.join(', '));
                  setEmailModal((prev) => (prev ? { ...prev, copiedField: 'emails' } : prev));
                }}
              >
                {emailModal.copiedField === 'emails' ? 'Copied Emails ✓' : 'Copy Emails'}
              </button>
              <button
                type="button"
                className="completion-btn"
                onClick={async () => {
                  await navigator.clipboard.writeText(emailModal.body);
                  setEmailModal((prev) => (prev ? { ...prev, copiedField: 'body' } : prev));
                }}
              >
                {emailModal.copiedField === 'body' ? 'Copied Message ✓' : 'Copy Message'}
              </button>
              <button
                type="button"
                className="completion-btn"
                style={{ marginLeft: 'auto' }}
                onClick={() => setEmailModal(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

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
    </div>
  );
}
