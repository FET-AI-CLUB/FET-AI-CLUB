import { useEffect, useState, type FormEvent } from 'react';
import { QUIZ_MODES, type QuizGameMode, type QuizQuestion, type QuizSet } from '../data/quizData';
import { quizService, type QuizGameRoom } from '../services/quizService';
import { ArrowRightIcon } from './Icons';
import { QrCodeSvg } from './QrCodeSvg';

function getRemainingSeconds(room: QuizGameRoom): number {
  if (room.status !== 'playing' || !room.startedAt) return room.durationSeconds;
  const elapsed = Math.floor((Date.now() - new Date(room.startedAt).getTime()) / 1000);
  return Math.max(0, room.durationSeconds - elapsed);
}

export function AdminQuizTab() {
  const [sets, setSets] = useState<QuizSet[]>([]);
  const [selectedSetId, setSelectedSetId] = useState<string>('');
  const [selectedMode, setSelectedMode] = useState<QuizGameMode>('gold-quest');
  const [durationSec, setDurationSec] = useState<number>(180);
  const [includeBots, setIncludeBots] = useState<boolean>(true);
  const [hostError, setHostError] = useState<string | null>(null);

  const [activeRoom, setActiveRoom] = useState<QuizGameRoom | undefined>(undefined);
  const [secondsLeft, setSecondsLeft] = useState<number>(180);
  const [copiedPin, setCopiedPin] = useState(false);

  // Create custom quiz set drawer
  const [creatingSet, setCreatingSet] = useState(false);
  const [newSetTitle, setNewSetTitle] = useState('');
  const [newSetTopic, setNewSetTopic] = useState('AI Engineering');
  const [qPrompt, setQPrompt] = useState('');
  const [opt0, setOpt0] = useState('');
  const [opt1, setOpt1] = useState('');
  const [opt2, setOpt2] = useState('');
  const [opt3, setOpt3] = useState('');
  const [correctIdx, setCorrectIdx] = useState<0 | 1 | 2 | 3>(0);
  const [draftQuestions, setDraftQuestions] = useState<Omit<QuizQuestion, 'id'>[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([quizService.getQuizSets(), quizService.getLatestOpenGame()]).then(
      ([loadedSets, openRoom]) => {
        if (!active) return;
        setSets(loadedSets);
        if (loadedSets[0]) setSelectedSetId(loadedSets[0].id);
        setActiveRoom(openRoom);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  // Subscribe to Supabase Realtime updates for the active hosted room
  useEffect(() => {
    if (!activeRoom?.pin) return;
    const unsub = quizService.subscribeToGame(activeRoom.pin, async () => {
      const updated = await quizService.getGameByPin(activeRoom.pin);
      if (updated) setActiveRoom(updated);
    });
    return unsub;
  }, [activeRoom?.pin]);

  // Countdown + optional bot ticks while playing
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'playing') return;

    setSecondsLeft(getRemainingSeconds(activeRoom));
    const timer = window.setInterval(async () => {
      const latest = await quizService.getGameByPin(activeRoom.pin);
      if (!latest || latest.status !== 'playing') return;
      const rem = getRemainingSeconds(latest);
      setSecondsLeft(rem);
      if (rem <= 0) {
        const ended = await quizService.finishGame(latest.pin);
        if (ended) setActiveRoom(ended);
      } else {
        await quizService.tickBots(latest.pin);
      }
    }, 2500);

    return () => window.clearInterval(timer);
  }, [activeRoom?.pin, activeRoom?.status]);

  const handleHostGame = async () => {
    setHostError(null);
    const res = await quizService.hostGame({
      setId: selectedSetId,
      mode: selectedMode,
      durationSeconds: durationSec,
      includeBots,
    });
    if (!res.ok || !res.room) {
      setHostError(res.error ?? 'Could not create live quiz game in Supabase.');
      return;
    }
    setActiveRoom(res.room);
    setSecondsLeft(res.room.durationSeconds);
  };

  const handleAddDraftQuestion = () => {
    if (!qPrompt.trim() || !opt0.trim() || !opt1.trim() || !opt2.trim() || !opt3.trim()) return;
    setDraftQuestions((prev) => [
      ...prev,
      {
        prompt: qPrompt.trim(),
        options: [opt0.trim(), opt1.trim(), opt2.trim(), opt3.trim()],
        correctIndex: correctIdx,
        explanation: 'Added by FET AI Club Host.',
      },
    ]);
    setQPrompt('');
    setOpt0('');
    setOpt1('');
    setOpt2('');
    setOpt3('');
    setCorrectIdx(0);
  };

  const handleSaveCustomSet = async (e: FormEvent) => {
    e.preventDefault();
    if (!newSetTitle.trim() || draftQuestions.length === 0) return;
    const res = await quizService.createQuizSet({
      title: newSetTitle,
      topic: newSetTopic,
      description: `Custom quiz with ${draftQuestions.length} questions.`,
      questions: draftQuestions,
    });
    if (!res.ok || !res.set) {
      setHostError(res.error ?? 'Failed to save custom quiz set.');
      return;
    }
    const updatedSets = await quizService.getQuizSets();
    setSets(updatedSets);
    setSelectedSetId(res.set.id);
    setCreatingSet(false);
    setNewSetTitle('');
    setDraftQuestions([]);
  };

  const modeMeta =
    QUIZ_MODES.find((m) => m.id === (activeRoom?.mode ?? selectedMode)) ?? QUIZ_MODES[0];
  const joinUrl = activeRoom ? `${window.location.origin}/quiz/?pin=${activeRoom.pin}` : '';
  const sortedPlayers = activeRoom
    ? [...activeRoom.players].sort((a, b) => b.score - a.score)
    : [];

  return (
    <div style={{ marginTop: 32 }}>
      {hostError && (
        <div className="portal-alert portal-alert--error" style={{ marginBottom: 20 }}>
          {hostError}
        </div>
      )}

      {!activeRoom ? (
        <div className="connect-grid">
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
                marginBottom: 14,
              }}
            >
              <h2 style={{ fontSize: 32 }}>Host a Live Quiz Game</h2>
              <button
                type="button"
                className="completion-btn"
                onClick={() => setCreatingSet((v) => !v)}
              >
                {creatingSet ? 'Back to Quiz Sets' : '+ Create Quiz Set'}
              </button>
            </div>
            <p style={{ fontSize: 14, marginBottom: 22 }}>
              Pick a question set and a Blooket-style quiz mode, then launch a live Game ID synced
              in real time via Supabase Realtime across every member’s phone or laptop.
            </p>

            {creatingSet ? (
              <form className="portal-card" onSubmit={(e) => void handleSaveCustomSet(e)}>
                <h3 style={{ marginBottom: 14 }}>New Quiz Set</h3>
                <div className="form-field">
                  <label htmlFor="qs-title">Quiz title</label>
                  <input
                    id="qs-title"
                    type="text"
                    required
                    placeholder="e.g. Computer Vision Sprint"
                    value={newSetTitle}
                    onChange={(e) => setNewSetTitle(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="qs-topic">Topic</label>
                  <input
                    id="qs-topic"
                    type="text"
                    value={newSetTopic}
                    onChange={(e) => setNewSetTopic(e.target.value)}
                  />
                </div>

                <div
                  style={{
                    borderTop: '1px solid var(--soc-line)',
                    paddingTop: 16,
                    marginTop: 16,
                  }}
                >
                  <h4>Add Question ({draftQuestions.length} added)</h4>
                  <div className="form-field" style={{ marginTop: 12 }}>
                    <label htmlFor="q-prompt">Question prompt</label>
                    <input
                      id="q-prompt"
                      type="text"
                      placeholder="What does CNN stand for?"
                      value={qPrompt}
                      onChange={(e) => setQPrompt(e.target.value)}
                    />
                  </div>
                  <div className="quiz-draft-options">
                    <input
                      type="text"
                      placeholder="Option 1"
                      value={opt0}
                      onChange={(e) => setOpt0(e.target.value)}
                    />
                    <input
                      type="text"
                      placeholder="Option 2"
                      value={opt1}
                      onChange={(e) => setOpt1(e.target.value)}
                    />
                    <input
                      type="text"
                      placeholder="Option 3"
                      value={opt2}
                      onChange={(e) => setOpt2(e.target.value)}
                    />
                    <input
                      type="text"
                      placeholder="Option 4"
                      value={opt3}
                      onChange={(e) => setOpt3(e.target.value)}
                    />
                  </div>
                  <div className="form-field" style={{ marginTop: 12 }}>
                    <label htmlFor="q-correct">Correct option</label>
                    <select
                      id="q-correct"
                      value={correctIdx}
                      onChange={(e) => setCorrectIdx(Number(e.target.value) as 0 | 1 | 2 | 3)}
                    >
                      <option value={0}>Option 1</option>
                      <option value={1}>Option 2</option>
                      <option value={2}>Option 3</option>
                      <option value={3}>Option 4</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    className="society-button society-button--secondary"
                    onClick={handleAddDraftQuestion}
                  >
                    + Add Question to Set
                  </button>
                </div>

                {draftQuestions.length > 0 && (
                  <div style={{ marginTop: 20 }}>
                    <button type="submit" className="society-button">
                      Save Quiz Set ({draftQuestions.length} Qs) <ArrowRightIcon />
                    </button>
                  </div>
                )}
              </form>
            ) : (
              <ul className="material-list" style={{ marginTop: 0 }}>
                {sets.map((s) => {
                  const selected = s.id === selectedSetId;
                  return (
                    <li key={s.id} style={{ padding: '14px 0' }}>
                      <button
                        type="button"
                        onClick={() => setSelectedSetId(s.id)}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          background: selected ? 'var(--soc-surface)' : 'transparent',
                          border: selected
                            ? '1px solid var(--soc-accent)'
                            : '1px solid transparent',
                          padding: '14px 16px',
                          cursor: 'pointer',
                          font: 'inherit',
                          color: 'inherit',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            gap: 12,
                            alignItems: 'center',
                          }}
                        >
                          <strong style={{ color: 'var(--soc-accent)', fontSize: 18 }}>
                            {s.title}
                          </strong>
                          <span className="status-pill status-pill--pending">
                            {s.questions.length} Qs · {s.topic}
                          </span>
                        </div>
                        <p style={{ fontSize: 13, marginTop: 6 }}>{s.description}</p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="portal-card" style={{ alignSelf: 'start' }}>
            <h3>Select Game Mode</h3>
            <div className="quiz-mode-grid" style={{ marginTop: 14 }}>
              {QUIZ_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`quiz-mode-card${
                    selectedMode === m.id ? ' quiz-mode-card--active' : ''
                  }`}
                  onClick={() => setSelectedMode(m.id)}
                >
                  <strong>{m.name}</strong>
                  <span>{m.summary}</span>
                </button>
              ))}
            </div>

            <div className="form-field" style={{ marginTop: 18 }}>
              <label htmlFor="quiz-dur">Game duration</label>
              <select
                id="quiz-dur"
                value={durationSec}
                onChange={(e) => setDurationSec(Number(e.target.value))}
              >
                <option value={120}>2 minutes (Quick Sprint)</option>
                <option value={180}>3 minutes (Standard)</option>
                <option value={300}>5 minutes (Full Match)</option>
              </select>
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontSize: 14,
                marginBottom: 20,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={includeBots}
                onChange={(e) => setIncludeBots(e.target.checked)}
              />
              <span>Include 3 AI Lab Bots (Ada-Bot, Turing-Bot, Tensor-Bot)</span>
            </label>

            <button
              type="button"
              className="society-button"
              onClick={() => void handleHostGame()}
            >
              Host Live Game <ArrowRightIcon />
            </button>
          </div>
        </div>
      ) : (
        <div>
          <div className="portal-header-bar">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <span className="status-pill status-pill--approved">
                  {activeRoom.status === 'waiting'
                    ? 'Waiting Lobby'
                    : activeRoom.status === 'playing'
                      ? `Live · ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')} left`
                      : 'Finished · Final Podium'}
                </span>
                <span className="status-pill status-pill--pending">{modeMeta.name}</span>
              </div>
              <h2 style={{ fontSize: 36, marginTop: 8 }}>{activeRoom.setTitle}</h2>
            </div>

            <div className="admin-row-actions">
              {activeRoom.status === 'waiting' && (
                <button
                  type="button"
                  className="society-button"
                  onClick={async () => {
                    const started = await quizService.startGame(activeRoom.pin);
                    if (started) setActiveRoom(started);
                  }}
                >
                  Start Game ({activeRoom.players.length} joined) <ArrowRightIcon />
                </button>
              )}
              {activeRoom.status === 'playing' && (
                <button
                  type="button"
                  className="society-button"
                  onClick={async () => {
                    const ended = await quizService.finishGame(activeRoom.pin);
                    if (ended) setActiveRoom(ended);
                  }}
                >
                  End Game Now
                </button>
              )}
              <button
                type="button"
                className="society-button society-button--secondary"
                onClick={() => setActiveRoom(undefined)}
              >
                Host Another Game
              </button>
            </div>
          </div>

          <div className="connect-grid" style={{ marginTop: 28 }}>
            <div className="portal-card">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 20,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <span style={{ fontSize: 12, textTransform: 'uppercase', color: 'var(--soc-muted)' }}>
                    Join at /quiz/ with Game ID
                  </span>
                  <div className="quiz-pin-display">{activeRoom.pin}</div>
                  <p style={{ fontSize: 13 }}>
                    Members open <strong>Quiz Arena</strong> on any device or scan the QR code.
                  </p>
                  <div className="society-actions" style={{ marginTop: 14 }}>
                    <button
                      type="button"
                      className="completion-btn"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(joinUrl);
                          setCopiedPin(true);
                          setTimeout(() => setCopiedPin(false), 1800);
                        } catch {
                          setCopiedPin(false);
                        }
                      }}
                    >
                      {copiedPin ? 'Copied Join URL' : 'Copy Join URL'}
                    </button>
                    <a
                      href={`/quiz/?pin=${activeRoom.pin}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="society-text-link"
                    >
                      Open Player Tab <ArrowRightIcon />
                    </a>
                  </div>
                </div>

                <QrCodeSvg value={joinUrl} size={172} />
              </div>

              <div style={{ marginTop: 24, borderTop: '1px solid var(--soc-line)', paddingTop: 16 }}>
                <h4>Live Activity Feed</h4>
                <ul className="quiz-feed-list">
                  {activeRoom.activityFeed.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="portal-card">
              <h3>
                {activeRoom.status === 'waiting'
                  ? `Lobby Players (${sortedPlayers.length})`
                  : `Live Standings (${sortedPlayers.length})`}
              </h3>
              {sortedPlayers.length === 0 ? (
                <p style={{ fontSize: 14, marginTop: 12 }}>
                  Waiting for members to enter Game ID <strong>{activeRoom.pin}</strong>...
                </p>
              ) : (
                <ul className="material-list" style={{ marginTop: 12, marginBottom: 0 }}>
                  {sortedPlayers.map((plr, rank) => (
                    <li key={plr.id} className="admin-member-row" style={{ padding: '12px 0' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <strong style={{ color: 'var(--soc-muted)', minWidth: 24 }}>
                          #{rank + 1}
                        </strong>
                        <span style={{ fontSize: 20 }}>{plr.avatar}</span>
                        <strong style={{ color: 'var(--soc-accent)' }}>{plr.nickname}</strong>
                        {plr.isBot && <span className="status-pill">Bot</span>}
                        {plr.shielded && (
                          <span className="status-pill status-pill--approved">Shield</span>
                        )}
                      </div>
                      <div
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 14,
                          color: 'var(--soc-accent)',
                        }}
                      >
                        {plr.score.toLocaleString()} {modeMeta.currency}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
