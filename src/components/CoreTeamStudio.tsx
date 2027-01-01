import { useEffect, useState, type FormEvent } from 'react';
import type { BlogPost, ClubEvent, JournalEntry, TutorialItem } from '../data/clubData';
import { Link } from '../router/Router';
import {
  clubDataService,
  type ClubMember,
  type ClubSession,
} from '../services/clubDataService';
import { AdminQuizTab } from './AdminQuizTab';
import { BlogAnalyticsPanel } from './BlogAnalyticsPanel';
import { ConfirmDialog } from './ConfirmDialog';
import { ArrowRightIcon } from './Icons';
import { QrCodeSvg } from './QrCodeSvg';

type StudioTab = 'blog' | 'tutorials' | 'events' | 'quizzes' | 'qr';

export function CoreTeamStudio({ member }: { member: ClubMember }) {
  const [studioTab, setStudioTab] = useState<StudioTab>('blog');

  // Blog state
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [blogTitle, setBlogTitle] = useState('');
  const [blogReadTime, setBlogReadTime] = useState('5 min read');
  const [blogExcerpt, setBlogExcerpt] = useState('');
  const [blogBody, setBlogBody] = useState('');
  const [blogNotice, setBlogNotice] = useState<string | null>(null);

  // Tutorial state
  const [tutorials, setTutorials] = useState<TutorialItem[]>([]);
  const [tutTitle, setTutTitle] = useState('');
  const [tutCategory, setTutCategory] = useState<TutorialItem['category']>('Foundations');
  const [tutSeries, setTutSeries] = useState('2026/27 Workshop Series');
  const [tutSummary, setTutSummary] = useState('');
  const [tutSlideHeading, setTutSlideHeading] = useState('');
  const [tutSlideBody, setTutSlideBody] = useState('');
  const [tutCode, setTutCode] = useState('');
  const [tutQuestion, setTutQuestion] = useState('');
  const [tutOpt0, setTutOpt0] = useState('');
  const [tutOpt1, setTutOpt1] = useState('');
  const [tutOpt2, setTutOpt2] = useState('');
  const [tutCorrect, setTutCorrect] = useState(0);
  const [tutNotice, setTutNotice] = useState<string | null>(null);

  // Events & Journal Club state
  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState('Thursday · 17:30 WAT');
  const [evLocation, setEvLocation] = useState('FET Engineering Hall B');
  const [evTrack, setEvTrack] = useState('Hands-on Workshop');
  const [evDesc, setEvDesc] = useState('');
  const [jcTitle, setJcTitle] = useState('');
  const [jcPaper, setJcPaper] = useState('');
  const [jcSummary, setJcSummary] = useState('');
  const [evNotice, setEvNotice] = useState<string | null>(null);

  // Session QR launcher for workshops
  const [sessions, setSessions] = useState<ClubSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [newSessTitle, setNewSessTitle] = useState('');
  const [newSessDate, setNewSessDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newSessTime, setNewSessTime] = useState('13:00');
  const [newSessLoc, setNewSessLoc] = useState('FET Innovation Hub');
  const [newSessDesc, setNewSessDesc] = useState('');
  const [sessNotice, setSessNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const [sendingSessEmailId, setSendingSessEmailId] = useState<string | null>(null);
  const [emailModal, setEmailModal] = useState<{
    sessionTitle: string;
    emails: string[];
    subject: string;
    body: string;
    copiedField?: 'emails' | 'body' | null;
  } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    action: () => Promise<void>;
  } | null>(null);

  const openSessionEmailModal = async (session: ClubSession) => {
    setSessNotice(null);
    setSendingSessEmailId(session.id);
    const members = await clubDataService.getApprovedMemberEmailsForTeam();
    setSendingSessEmailId(null);
    const emails = members.map((m) => m.email).filter(Boolean);
    if (emails.length === 0) {
      setSessNotice({ ok: false, message: 'No approved member emails found yet.' });
      return;
    }
    const portalUrl = `${window.location.origin}/portal/?code=${encodeURIComponent(session.qrToken)}`;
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

  const refreshStudio = async () => {
    const [b, t, e, j, s] = await Promise.all([
      clubDataService.getBlogPosts(),
      clubDataService.getTutorials(),
      clubDataService.getEvents(),
      clubDataService.getJournalEntries(),
      clubDataService.getSessions(),
    ]);
    setPosts(b);
    setTutorials(t);
    setEvents(e);
    setJournals(j);
    setSessions(s);
    if (!selectedSessionId && s[0]) setSelectedSessionId(s[0].id);
  };

  useEffect(() => {
    void refreshStudio();
  }, []);

  const handlePublishBlog = async (e: FormEvent) => {
    e.preventDefault();
    if (!blogTitle.trim() || !blogExcerpt.trim() || !blogBody.trim()) return;
    const res = await clubDataService.addBlogPost({
      title: blogTitle,
      author: member.fullName,
      role: member.coreTitle || 'Core Team Facilitator',
      readTime: blogReadTime,
      excerpt: blogExcerpt,
      bodyText: blogBody,
    });
    if (!res.ok) {
      setBlogNotice(res.error ?? 'Failed to publish blog post.');
      return;
    }
    setPosts(await clubDataService.getBlogPosts());
    setBlogTitle('');
    setBlogExcerpt('');
    setBlogBody('');
    setBlogNotice('Blog article published!');
  };

  const handlePublishTutorial = async (e: FormEvent) => {
    e.preventDefault();
    if (!tutTitle.trim() || !tutSummary.trim() || !tutSlideBody.trim()) return;
    const res = await clubDataService.addTutorial({
      title: tutTitle,
      category: tutCategory,
      series: tutSeries,
      summary: tutSummary,
      slideHeading: tutSlideHeading || tutTitle,
      slideBody: tutSlideBody,
      codeSnippet: tutCode,
      question: tutQuestion || `Key takeaway from ${tutTitle}?`,
      options: [
        tutOpt0 || 'Measure on held-out validation data',
        tutOpt1 || 'Skip evaluation baselines',
        tutOpt2 || 'Hardcode outputs manually',
      ],
      correctIndex: tutCorrect,
      explanation: 'Published by FET AI Club Core Team.',
    });
    if (!res.ok) {
      setTutNotice(res.error ?? 'Failed to publish tutorial.');
      return;
    }
    setTutorials(await clubDataService.getTutorials());
    setTutTitle('');
    setTutSummary('');
    setTutSlideHeading('');
    setTutSlideBody('');
    setTutCode('');
    setTutQuestion('');
    setTutOpt0('');
    setTutOpt1('');
    setTutOpt2('');
    setTutNotice('Tutorial module published!');
  };

  const handleAddEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim() || !evDesc.trim()) return;
    const res = await clubDataService.addEvent({
      title: evTitle,
      date: evDate,
      location: evLocation,
      track: evTrack,
      description: evDesc,
    });
    if (!res.ok) {
      setEvNotice(res.error ?? 'Failed to add event.');
      return;
    }
    setEvents(await clubDataService.getEvents());
    setEvTitle('');
    setEvDesc('');
    setEvNotice('Event added to Opportunities & Events calendar.');
  };

  const handleAddJournal = async (e: FormEvent) => {
    e.preventDefault();
    if (!jcTitle.trim() || !jcPaper.trim() || !jcSummary.trim()) return;
    const res = await clubDataService.addJournalEntry({
      title: jcTitle,
      paper: jcPaper,
      date: 'Current Term',
      presenter: member.fullName,
      summary: jcSummary,
    });
    if (!res.ok) {
      setEvNotice(res.error ?? 'Failed to add paper.');
      return;
    }
    setJournals(await clubDataService.getJournalEntries());
    setJcTitle('');
    setJcPaper('');
    setJcSummary('');
    setEvNotice('Paper breakdown added to Journal Club archive.');
  };

  const activeSession = sessions.find((s) => s.id === selectedSessionId) ?? sessions[0];
  const checkinUrl = activeSession
    ? `${window.location.origin}/checkin/?code=${encodeURIComponent(activeSession.qrToken)}`
    : '';

  return (
    <section className="core-studio" aria-label="Core Team Studio">
      <div className="core-studio__header">
        <div>
          <span className="role-pill role-pill--core">
            Core Team Studio · {member.coreTitle || 'Facilitator'}
          </span>
          <h2 style={{ fontSize: 34, marginTop: 10 }}>Facilitator Privileges &amp; Publishing</h2>
          <p style={{ fontSize: 14, marginTop: 6 }}>
            As a Core Team member, you can publish club blog articles, create interactive tutorials,
            post events &amp; Journal Club notes, host live Blooket-style quizzes, and run session
            QR check-ins.
          </p>
        </div>
      </div>

      <div className="tutorial-filter-pills" role="tablist" style={{ marginTop: 20 }}>
        <button
          type="button"
          role="tab"
          aria-selected={studioTab === 'blog'}
          className={`filter-pill${studioTab === 'blog' ? ' filter-pill--active' : ''}`}
          onClick={() => setStudioTab('blog')}
        >
          Write Blog ({posts.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={studioTab === 'tutorials'}
          className={`filter-pill${studioTab === 'tutorials' ? ' filter-pill--active' : ''}`}
          onClick={() => setStudioTab('tutorials')}
        >
          Add Tutorial ({tutorials.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={studioTab === 'events'}
          className={`filter-pill${studioTab === 'events' ? ' filter-pill--active' : ''}`}
          onClick={() => setStudioTab('events')}
        >
          Events &amp; Journal Club
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={studioTab === 'quizzes'}
          className={`filter-pill${studioTab === 'quizzes' ? ' filter-pill--active' : ''}`}
          onClick={() => setStudioTab('quizzes')}
        >
          Host Quiz Game
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={studioTab === 'qr'}
          className={`filter-pill${studioTab === 'qr' ? ' filter-pill--active' : ''}`}
          onClick={() => setStudioTab('qr')}
        >
          Workshop QR Check-in
        </button>
      </div>

      {/* STUDIO TAB 1: BLOG */}
      {studioTab === 'blog' && (
        <>
          <BlogAnalyticsPanel posts={posts} />
          <div className="connect-grid" style={{ marginTop: 24 }}>
          <form className="portal-card" onSubmit={(e) => void handlePublishBlog(e)}>
            <h3>Publish New Blog Article</h3>
            {blogNotice && (
              <div className="portal-alert portal-alert--success" style={{ marginTop: 12 }}>
                {blogNotice}{' '}
                <Link to="/blog/" style={{ textDecoration: 'underline' }}>
                  View Blog →
                </Link>
              </div>
            )}
            <div className="form-field" style={{ marginTop: 14 }}>
              <label htmlFor="ct-blog-title">Article title</label>
              <input
                id="ct-blog-title"
                type="text"
                required
                placeholder="e.g. Fine-Tuning Small Vision Models at FET"
                value={blogTitle}
                onChange={(e) => setBlogTitle(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="ct-blog-rt">Read time</label>
              <input
                id="ct-blog-rt"
                type="text"
                value={blogReadTime}
                onChange={(e) => setBlogReadTime(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="ct-blog-ex">Short excerpt</label>
              <input
                id="ct-blog-ex"
                type="text"
                required
                placeholder="One-sentence summary shown on the Blog index..."
                value={blogExcerpt}
                onChange={(e) => setBlogExcerpt(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="ct-blog-body">Article body (separate paragraphs with a blank line)</label>
              <textarea
                id="ct-blog-body"
                rows={5}
                required
                placeholder="Write your essay or technical field note here..."
                value={blogBody}
                onChange={(e) => setBlogBody(e.target.value)}
              />
            </div>
            <button type="submit" className="society-button">
              Publish to Blog <ArrowRightIcon />
            </button>
          </form>

          <div className="portal-card" style={{ alignSelf: 'start' }}>
            <h3>Published Articles ({posts.length})</h3>
            <ul className="material-list" style={{ marginTop: 12, marginBottom: 0 }}>
              {posts.map((p) => (
                <li key={p.slug} className="admin-member-row" style={{ padding: '12px 0' }}>
                  <div>
                    <Link to={`/blog/${p.slug}/`} style={{ color: 'var(--soc-accent)', fontWeight: 600 }}>
                      {p.title}
                    </Link>
                    <span className="material-metadata">
                      {p.date} · {p.author}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="completion-btn completion-btn--danger"
                    onClick={() => {
                      setConfirmState({
                        title: 'Delete blog article?',
                        message: `Are you sure you want to delete "${p.title}"? This action cannot be undone.`,
                        confirmLabel: 'Delete Article',
                        danger: true,
                        action: async () => {
                          await clubDataService.deleteBlogPost(p.slug);
                          setPosts(await clubDataService.getBlogPosts());
                          setBlogNotice(`Deleted "${p.title}".`);
                        },
                      });
                    }}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
        </>
      )}

      {/* STUDIO TAB 2: TUTORIALS */}
      {studioTab === 'tutorials' && (
        <div className="connect-grid" style={{ marginTop: 24 }}>
          <form className="portal-card" onSubmit={(e) => void handlePublishTutorial(e)}>
            <h3>Add Tutorial Module</h3>
            {tutNotice && (
              <div className="portal-alert portal-alert--success" style={{ marginTop: 12 }}>
                {tutNotice}{' '}
                <Link to="/our-initiatives/tutorials/" style={{ textDecoration: 'underline' }}>
                  View Tutorials →
                </Link>
              </div>
            )}
            <div className="form-field" style={{ marginTop: 14 }}>
              <label htmlFor="ct-tut-title">Tutorial title</label>
              <input
                id="ct-tut-title"
                type="text"
                required
                placeholder="e.g. Convolutional Neural Networks for Edge Devices"
                value={tutTitle}
                onChange={(e) => setTutTitle(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="ct-tut-cat">Category</label>
              <select
                id="ct-tut-cat"
                value={tutCategory}
                onChange={(e) => setTutCategory(e.target.value as TutorialItem['category'])}
              >
                <option value="Foundations">Foundations</option>
                <option value="Deep Learning">Deep Learning</option>
                <option value="LLMs & Agents">LLMs &amp; Agents</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="ct-tut-series">Series label</label>
              <input
                id="ct-tut-series"
                type="text"
                value={tutSeries}
                onChange={(e) => setTutSeries(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="ct-tut-sum">Summary</label>
              <input
                id="ct-tut-sum"
                type="text"
                required
                placeholder="What will members learn in this session?"
                value={tutSummary}
                onChange={(e) => setTutSummary(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="ct-tut-sh">Main slide heading</label>
              <input
                id="ct-tut-sh"
                type="text"
                placeholder="Core intuition..."
                value={tutSlideHeading}
                onChange={(e) => setTutSlideHeading(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="ct-tut-sb">Slide notes</label>
              <textarea
                id="ct-tut-sb"
                rows={4}
                required
                placeholder="Explain the key ideas line by line..."
                value={tutSlideBody}
                onChange={(e) => setTutSlideBody(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="ct-tut-code">Python snippet (optional)</label>
              <textarea
                id="ct-tut-code"
                rows={3}
                placeholder="import torch..."
                value={tutCode}
                onChange={(e) => setTutCode(e.target.value)}
                style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }}
              />
            </div>
            <div className="form-field">
              <label htmlFor="ct-tut-q">Concept check question (optional)</label>
              <input
                id="ct-tut-q"
                type="text"
                placeholder="Quick self-check question for members..."
                value={tutQuestion}
                onChange={(e) => setTutQuestion(e.target.value)}
              />
            </div>
            {tutQuestion.trim() && (
              <div style={{ display: 'grid', gap: 8, marginBottom: 16 }}>
                <input
                  type="text"
                  placeholder="Choice 1"
                  value={tutOpt0}
                  onChange={(e) => setTutOpt0(e.target.value)}
                />
                <input
                  type="text"
                  placeholder="Choice 2"
                  value={tutOpt1}
                  onChange={(e) => setTutOpt1(e.target.value)}
                />
                <input
                  type="text"
                  placeholder="Choice 3"
                  value={tutOpt2}
                  onChange={(e) => setTutOpt2(e.target.value)}
                />
                <select
                  value={tutCorrect}
                  onChange={(e) => setTutCorrect(Number(e.target.value))}
                >
                  <option value={0}>Correct: Choice 1</option>
                  <option value={1}>Correct: Choice 2</option>
                  <option value={2}>Correct: Choice 3</option>
                </select>
              </div>
            )}
            <button type="submit" className="society-button">
              Publish Tutorial <ArrowRightIcon />
            </button>
          </form>

          <div className="portal-card" style={{ alignSelf: 'start' }}>
            <h3>Live Tutorials Catalog ({tutorials.length})</h3>
            <ul className="material-list" style={{ marginTop: 12, marginBottom: 0 }}>
              {tutorials.map((t) => (
                <li key={t.slug} style={{ padding: '12px 0' }}>
                  <Link
                    to={`/learn/tutorials/${t.slug}/`}
                    style={{ color: 'var(--soc-accent)', fontWeight: 600 }}
                  >
                    {t.title}
                  </Link>
                  <span className="material-metadata">
                    {t.metadata} · {t.category}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* STUDIO TAB 3: EVENTS & JOURNAL CLUB */}
      {studioTab === 'events' && (
        <div style={{ marginTop: 24 }}>
          {evNotice && (
            <div className="portal-alert portal-alert--success" style={{ marginBottom: 20 }}>
              {evNotice}
            </div>
          )}
          <div className="connect-grid">
            <form className="portal-card" onSubmit={(e) => void handleAddEvent(e)}>
              <h3>Post Upcoming Event ({events.length})</h3>
              <div className="form-field" style={{ marginTop: 14 }}>
                <label htmlFor="ct-ev-title">Event title</label>
                <input
                  id="ct-ev-title"
                  type="text"
                  required
                  placeholder="e.g. PyTorch Debugging Clinic"
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="ct-ev-date">Date &amp; time</label>
                <input
                  id="ct-ev-date"
                  type="text"
                  required
                  value={evDate}
                  onChange={(e) => setEvDate(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="ct-ev-loc">Location</label>
                <input
                  id="ct-ev-loc"
                  type="text"
                  required
                  value={evLocation}
                  onChange={(e) => setEvLocation(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="ct-ev-track">Track</label>
                <input
                  id="ct-ev-track"
                  type="text"
                  value={evTrack}
                  onChange={(e) => setEvTrack(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="ct-ev-desc">Description</label>
                <textarea
                  id="ct-ev-desc"
                  rows={3}
                  required
                  value={evDesc}
                  onChange={(e) => setEvDesc(e.target.value)}
                />
              </div>
              <button type="submit" className="society-button">
                Publish Event <ArrowRightIcon />
              </button>
            </form>

            <form className="portal-card" onSubmit={(e) => void handleAddJournal(e)}>
              <h3>Add Journal Club Paper ({journals.length})</h3>
              <div className="form-field" style={{ marginTop: 14 }}>
                <label htmlFor="ct-jc-title">Discussion title</label>
                <input
                  id="ct-jc-title"
                  type="text"
                  required
                  placeholder="e.g. LoRA: Low-Rank Adaptation of LLMs"
                  value={jcTitle}
                  onChange={(e) => setJcTitle(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="ct-jc-paper">Paper citation</label>
                <input
                  id="ct-jc-paper"
                  type="text"
                  required
                  placeholder="Hu et al. (2021)"
                  value={jcPaper}
                  onChange={(e) => setJcPaper(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="ct-jc-sum">Takeaways summary</label>
                <textarea
                  id="ct-jc-sum"
                  rows={4}
                  required
                  value={jcSummary}
                  onChange={(e) => setJcSummary(e.target.value)}
                />
              </div>
              <button type="submit" className="society-button">
                Post to Journal Club <ArrowRightIcon />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* STUDIO TAB 4: HOST LIVE QUIZ */}
      {studioTab === 'quizzes' && <AdminQuizTab />}

      {/* STUDIO TAB 5: FACILITATOR QR CHECK-IN */}
      {studioTab === 'qr' && (
        <div style={{ marginTop: 24 }}>
          {sessNotice && (
            <div
              className={`portal-alert ${
                sessNotice.ok ? 'portal-alert--success' : 'portal-alert--error'
              }`}
              style={{ marginBottom: 18 }}
            >
              {sessNotice.message}
            </div>
          )}

          <div className="connect-grid">
            <div className="portal-card">
              <h3>Project Session Attendance QR</h3>
              <p style={{ fontSize: 14, marginTop: 6, marginBottom: 16 }}>
                Facilitators can display the active session QR code during workshops, email all
                approved members, or delete past sessions.
              </p>
              {activeSession ? (
                <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
                  <QrCodeSvg value={checkinUrl} size={184} />
                  <div>
                    <strong style={{ color: 'var(--soc-accent)', fontSize: 18 }}>
                      {activeSession.title}
                    </strong>
                    <p style={{ fontSize: 13, marginTop: 6 }}>
                      {activeSession.dateLabel} · {activeSession.location}
                    </p>
                    <p style={{ fontFamily: 'var(--font-mono)', fontSize: 13, marginTop: 10 }}>
                      Code: {activeSession.qrToken}
                    </p>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
                      <button
                        type="button"
                        className="society-button"
                        style={{ padding: '7px 14px', fontSize: 13 }}
                        disabled={sendingSessEmailId === activeSession.id}
                        onClick={() => void openSessionEmailModal(activeSession)}
                      >
                        {sendingSessEmailId === activeSession.id
                          ? 'Loading members...'
                          : 'Email All Members'}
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
                                setSessNotice({
                                  ok: false,
                                  message: res.error ?? 'Could not delete session.',
                                });
                                return;
                              }
                              const updated = await clubDataService.getSessions();
                              setSessions(updated);
                              setEvents(await clubDataService.getEvents());
                              setSelectedSessionId(updated[0]?.id ?? '');
                              setSessNotice({
                                ok: true,
                                message: `Deleted session "${activeSession.title}" and its matching event.`,
                              });
                            },
                          });
                        }}
                      >
                        Delete Session
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <p style={{ fontSize: 14, color: 'var(--soc-muted)' }}>
                  No sessions created yet. Use the form to start one.
                </p>
              )}

              {sessions.length > 0 && (
                <ul className="material-list" style={{ marginTop: 20, marginBottom: 0 }}>
                  {sessions.map((s) => (
                    <li
                      key={s.id}
                      className="admin-member-row"
                      style={{ padding: '10px 0', gap: 10, flexWrap: 'wrap' }}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedSessionId(s.id)}
                        style={{
                          background: 'transparent',
                          border: 0,
                          padding: 0,
                          textAlign: 'left',
                          cursor: 'pointer',
                          flex: 1,
                        }}
                      >
                        <strong
                          style={{
                            color:
                              s.id === activeSession?.id ? 'var(--soc-accent)' : 'var(--soc-ink)',
                            fontSize: 14.5,
                          }}
                        >
                          {s.title}
                        </strong>
                        <span className="material-metadata">
                          {s.dateLabel} · {s.location} · {s.qrToken}
                        </span>
                      </button>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="society-button society-button--secondary"
                          style={{ padding: '5px 10px', fontSize: 12 }}
                          disabled={sendingSessEmailId === s.id}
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
                              confirmLabel: 'Delete Session',
                              danger: true,
                              action: async () => {
                                const res = await clubDataService.deleteSession({
                                  id: s.id,
                                  title: s.title,
                                  dateLabel: s.dateLabel,
                                });
                                if (!res.ok) {
                                  setSessNotice({
                                    ok: false,
                                    message: res.error ?? 'Could not delete session.',
                                  });
                                  return;
                                }
                                const updated = await clubDataService.getSessions();
                                setSessions(updated);
                                setEvents(await clubDataService.getEvents());
                                if (selectedSessionId === s.id) {
                                  setSelectedSessionId(updated[0]?.id ?? '');
                                }
                                setSessNotice({
                                  ok: true,
                                  message: `Deleted session "${s.title}".`,
                                });
                              },
                            });
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <form
              className="portal-card"
              style={{ alignSelf: 'start' }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newSessTitle.trim() || !newSessDate || !newSessTime) return;
                setSessNotice(null);
                const parsed = new Date(`${newSessDate}T${newSessTime}`);
                const dateLabel = Number.isNaN(parsed.getTime())
                  ? `${newSessDate} · ${newSessTime}`
                  : parsed.toLocaleString(undefined, {
                      weekday: 'short',
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    });

                const res = await clubDataService.createSession({
                  title: newSessTitle,
                  dateLabel,
                  location: newSessLoc,
                });
                if (!res.ok) {
                  setSessNotice({ ok: false, message: res.error ?? 'Could not create session.' });
                  return;
                }

                // Automatically publish the same session on the Events page
                await clubDataService.addEvent({
                  title: newSessTitle,
                  date: dateLabel,
                  location: newSessLoc,
                  track: 'Workshop Session',
                  description:
                    newSessDesc.trim() ||
                    `Hands-on FET AI Club session at ${newSessLoc}. Check in using the session QR code in your Member Portal.`,
                });

                const [updatedSessions, updatedEvents] = await Promise.all([
                  clubDataService.getSessions(),
                  clubDataService.getEvents(),
                ]);
                setSessions(updatedSessions);
                setEvents(updatedEvents);
                if (updatedSessions[0]) setSelectedSessionId(updatedSessions[0].id);
                setSessNotice({
                  ok: true,
                  message: `Session "${newSessTitle}" created (${dateLabel}) and added to the Events page! Click "Email All Members" to notify everyone.`,
                });
                setNewSessTitle('');
                setNewSessDesc('');
              }}
            >
              <h3>Start Quick Workshop Session</h3>
              <p style={{ fontSize: 13.5, marginTop: 6, color: 'var(--soc-muted)' }}>
                Creates a live QR attendance session and automatically publishes it to the Events
                page.
              </p>
              <div className="form-field" style={{ marginTop: 14 }}>
                <label htmlFor="ct-sess-t">Session title</label>
                <input
                  id="ct-sess-t"
                  type="text"
                  required
                  placeholder="e.g. Prompt Eval Clinic"
                  value={newSessTitle}
                  onChange={(e) => setNewSessTitle(e.target.value)}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label htmlFor="ct-sess-date">Date</label>
                  <input
                    id="ct-sess-date"
                    type="date"
                    required
                    value={newSessDate}
                    onChange={(e) => setNewSessDate(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="ct-sess-time">Time</label>
                  <input
                    id="ct-sess-time"
                    type="time"
                    required
                    value={newSessTime}
                    onChange={(e) => setNewSessTime(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-field">
                <label htmlFor="ct-sess-l">Room / Location</label>
                <input
                  id="ct-sess-l"
                  type="text"
                  required
                  value={newSessLoc}
                  onChange={(e) => setNewSessLoc(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="ct-sess-desc">Short description for Events page (optional)</label>
                <textarea
                  id="ct-sess-desc"
                  rows={2}
                  placeholder="What will participants learn or bring?"
                  value={newSessDesc}
                  onChange={(e) => setNewSessDesc(e.target.value)}
                />
              </div>
              <button type="submit" className="society-button">
                Create, Add to Events &amp; Show QR <ArrowRightIcon />
              </button>
            </form>
          </div>
        </div>
      )}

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
    </section>
  );
}
