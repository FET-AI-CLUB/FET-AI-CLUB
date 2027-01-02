import { useEffect, useState } from 'react';
import { clubDataService, type ClubMember } from '../services/clubDataService';
import { ArrowRightIcon } from './Icons';

type Audience = 'all_approved' | 'core' | 'members';

const TEMPLATES = [
  {
    id: 'general',
    label: 'General Info',
    subject: 'FET AI Club — Important Update',
    body: [
      'Hello FET AI Club Member,',
      '',
      '[Write your announcement here]',
      '',
      'Visit your Member Portal anytime: https://fet-ai-club.tech/portal/',
      '',
      'Best regards,',
      'FET Artificial Intelligence Club · University of Buea',
    ].join('\n'),
  },
  {
    id: 'reminder',
    label: 'Meeting Reminder',
    subject: 'Reminder: Upcoming FET AI Club Session',
    body: [
      'Hello FET AI Club Member,',
      '',
      'This is a friendly reminder about our upcoming session:',
      '• Topic: [Session Title]',
      '• Date & Time: [Date & Time]',
      '• Venue: [Hall / Room]',
      '',
      'Bring your laptop and check in using your Member Portal: https://fet-ai-club.tech/portal/',
      '',
      'See you there!',
      'FET Artificial Intelligence Club · University of Buea',
    ].join('\n'),
  },
  {
    id: 'opportunity',
    label: 'Opportunity / Event',
    subject: 'New Opportunity for FET AI Club Members',
    body: [
      'Hello FET AI Club Member,',
      '',
      'We are sharing a new learning/hackathon/scholarship opportunity:',
      '• Opportunity: [Title]',
      '• Deadline: [Date]',
      '• Link: [URL]',
      '',
      'Explore more events at https://fet-ai-club.tech/our-initiatives/opportunities/',
      '',
      'Best regards,',
      'FET Artificial Intelligence Club · University of Buea',
    ].join('\n'),
  },
] as const;

export function AdminAnnouncementsTab() {
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [audience, setAudience] = useState<Audience>('all_approved');
  const [subject, setSubject] = useState<string>(TEMPLATES[0].subject);
  const [body, setBody] = useState<string>(TEMPLATES[0].body);
  const [showRecipients, setShowRecipients] = useState(false);
  const [copied, setCopied] = useState<'emails' | 'subject' | 'body' | null>(null);

  useEffect(() => {
    let active = true;
    clubDataService.getAllMembersForAdmin().then((list) => {
      if (!active) return;
      setMembers(list);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const recipients = members.filter((m) => {
    if (m.status !== 'approved' || !m.email?.trim()) return false;
    if (audience === 'core') return m.role === 'core' || m.role === 'admin';
    if (audience === 'members') return m.role === 'member';
    return true;
  });

  const emails = recipients.map((r) => r.email.trim());
  const bccString = emails.join(',');

  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&bcc=${encodeURIComponent(
    bccString
  )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const mailtoUrl = `mailto:?bcc=${encodeURIComponent(bccString)}&subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;

  const copyText = async (text: string, field: 'emails' | 'subject' | 'body') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(field);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  };

  return (
    <div style={{ marginTop: 28 }}>
      <h2 style={{ fontSize: 30, marginBottom: 8 }}>Member Announcements</h2>
      <p style={{ fontSize: 14, color: 'var(--soc-muted)', marginBottom: 20 }}>
        Send information, reminders, or announcements to club members using BCC so everyone&rsquo;s
        email address stays private.
      </p>

      <div className="connect-grid">
        <div className="portal-card">
          <h3>Compose Notification</h3>

          <div style={{ marginTop: 14 }}>
            <span
              style={{
                display: 'block',
                fontSize: 12,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: 'var(--soc-muted)',
                marginBottom: 8,
              }}
            >
              Audience
            </span>
            <div className="tutorial-filter-pills" role="tablist" aria-label="Email audience">
              <button
                type="button"
                className={`filter-pill${audience === 'all_approved' ? ' filter-pill--active' : ''}`}
                onClick={() => setAudience('all_approved')}
              >
                All Approved ({members.filter((m) => m.status === 'approved' && m.email).length})
              </button>
              <button
                type="button"
                className={`filter-pill${audience === 'core' ? ' filter-pill--active' : ''}`}
                onClick={() => setAudience('core')}
              >
                Core Team ({members.filter((m) => m.status === 'approved' && (m.role === 'core' || m.role === 'admin')).length})
              </button>
              <button
                type="button"
                className={`filter-pill${audience === 'members' ? ' filter-pill--active' : ''}`}
                onClick={() => setAudience('members')}
              >
                Members Only ({members.filter((m) => m.status === 'approved' && m.role === 'member').length})
              </button>
            </div>
          </div>

          <div style={{ marginTop: 16 }}>
            <span
              style={{
                display: 'block',
                fontSize: 12,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: 'var(--soc-muted)',
                marginBottom: 8,
              }}
            >
              Starter Templates
            </span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  className="completion-btn"
                  style={{ fontSize: 12.5, padding: '5px 11px' }}
                  onClick={() => {
                    setSubject(tpl.subject);
                    setBody(tpl.body);
                  }}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="form-field" style={{ marginTop: 16 }}>
            <label htmlFor="ann-subject">Subject</label>
            <input
              id="ann-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Email subject line"
            />
          </div>

          <div className="form-field">
            <label htmlFor="ann-body">Message</label>
            <textarea
              id="ann-body"
              rows={8}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your message to members..."
            />
          </div>
        </div>

        <div className="portal-card" style={{ alignSelf: 'start' }}>
          <h3>Send Broadcast</h3>
          {loading ? (
            <p style={{ fontSize: 14, marginTop: 10 }}>Loading approved members...</p>
          ) : emails.length === 0 ? (
            <p style={{ fontSize: 14, marginTop: 10, color: 'var(--soc-muted)' }}>
              No approved email recipients found for this audience.
            </p>
          ) : (
            <>
              <div className="pulse-metric" style={{ marginTop: 14, borderRight: 0 }}>
                <div className="pulse-metric__value">{emails.length}</div>
                <div className="pulse-metric__label">
                  BCC recipient{emails.length === 1 ? '' : 's'} selected
                </div>
              </div>

              <div style={{ display: 'grid', gap: 10, marginTop: 18 }}>
                <a
                  className="society-button"
                  style={{ justifyContent: 'center', textDecoration: 'none' }}
                  target="_blank"
                  rel="noopener noreferrer"
                  href={gmailUrl}
                >
                  Open in Gmail ({emails.length} BCC) <ArrowRightIcon />
                </a>

                <a
                  className="society-button society-button--secondary"
                  style={{ justifyContent: 'center', textDecoration: 'none' }}
                  href={mailtoUrl}
                >
                  Open Default Mail App
                </a>

                <button
                  type="button"
                  className="completion-btn"
                  onClick={() => void copyText(emails.join(', '), 'emails')}
                >
                  {copied === 'emails' ? 'Copied All Emails ✓' : 'Copy All Emails (BCC)'}
                </button>

                <button
                  type="button"
                  className="completion-btn"
                  onClick={() => void copyText(subject, 'subject')}
                >
                  {copied === 'subject' ? 'Copied Subject ✓' : 'Copy Subject'}
                </button>

                <button
                  type="button"
                  className="completion-btn"
                  onClick={() => void copyText(body, 'body')}
                >
                  {copied === 'body' ? 'Copied Message ✓' : 'Copy Message'}
                </button>
              </div>

              <div style={{ marginTop: 18 }}>
                <button
                  type="button"
                  className="society-text-link"
                  style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}
                  onClick={() => setShowRecipients((v) => !v)}
                >
                  {showRecipients ? 'Hide recipient list' : 'Preview recipient emails'}
                </button>
                {showRecipients && (
                  <div className="email-compose-box" style={{ marginTop: 10 }}>
                    {emails.join(', ')}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
