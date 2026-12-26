import { useEffect, useRef, useState, type FormEvent } from 'react';
import { QUIZ_MODES, type QuizGameMode, type QuizQuestion, type QuizSet } from '../data/quizData';
import {
  getQuestionDurationSeconds,
  getQuestionRemainingSeconds,
  quizService,
  type QuizGameRoom,
} from '../services/quizService';
import { ArrowRightIcon } from './Icons';
import { QrCodeSvg } from './QrCodeSvg';

export function AdminQuizTab() {
  const [sets, setSets] = useState<QuizSet[]>([]);
  const [selectedSetId, setSelectedSetId] = useState<string>('');
  const [selectedMode, setSelectedMode] = useState<QuizGameMode>('classic');
  const [includeBots, setIncludeBots] = useState<boolean>(true);
  const [hostError, setHostError] = useState<string | null>(null);

  const [activeRoom, setActiveRoom] = useState<QuizGameRoom | undefined>(undefined);
  const [activeSet, setActiveSet] = useState<QuizSet | undefined>(undefined);
  const [questionSecondsLeft, setQuestionSecondsLeft] = useState<number>(20);
  const [answeredOnCurrentQ, setAnsweredOnCurrentQ] = useState<number>(0);
  const [copiedPin, setCopiedPin] = useState(false);
  const lastAdvanceAttemptRef = useRef<{ key: string; at: number }>({ key: '', at: 0 });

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
  const [qSeconds, setQSeconds] = useState<number>(20);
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

  // Keep selected activeSet loaded when hosting
  useEffect(() => {
    if (!activeRoom?.setId) {
      setActiveSet(undefined);
      return;
    }
    let active = true;
    quizService.getQuizSetById(activeRoom.setId).then((s) => {
      if (active) setActiveSet(s);
    });
    return () => {
      active = false;
    };
  }, [activeRoom?.setId]);

  // Subscribe to Supabase Realtime updates + safety sync polling for active hosted room
  useEffect(() => {
    if (!activeRoom?.pin || activeRoom.status === 'finished') return;
    const syncRoom = async () => {
      const updated = await quizService.getGameByPin(activeRoom.pin);
      if (updated) {
        setActiveRoom(updated);
        const cnt = await quizService.getQuestionAnswerCount(
          updated.pin,
          updated.currentQuestionIndex
        );
        setAnsweredOnCurrentQ(cnt);
      }
    };
    const unsub = quizService.subscribeToGame(activeRoom.pin, () => {
      void syncRoom();
    });
    const pollTimer = window.setInterval(() => {
      void syncRoom();
    }, 2000);
    return () => {
      unsub();
      window.clearInterval(pollTimer);
    };
  }, [activeRoom?.pin, activeRoom?.status]);

  // Per-question countdown + retry-safe auto-advance to next question (or finish after last question)
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'playing') return;

    const qIdx = activeRoom.currentQuestionIndex;
    const qObj = activeSet?.questions[qIdx];
    setQuestionSecondsLeft(getQuestionRemainingSeconds(activeRoom, qObj));

    const timer = window.setInterval(async () => {
      const rem = getQuestionRemainingSeconds(activeRoom, qObj);
      setQuestionSecondsLeft(rem);

      const cnt = await quizService.getQuestionAnswerCount(activeRoom.pin, qIdx);
      setAnsweredOnCurrentQ(cnt);

      if (rem <= 0) {
        const lockKey = `${activeRoom.pin}:${qIdx}`;
        const nowMs = Date.now();
        if (
          lastAdvanceAttemptRef.current.key === lockKey &&
          nowMs - lastAdvanceAttemptRef.current.at < 950
        ) {
          return;
        }
        lastAdvanceAttemptRef.current = { key: lockKey, at: nowMs };

        const res = await quizService.advanceQuestion(activeRoom.pin, qIdx, false);
        if (res.room) setActiveRoom(res.room);
      } else {
        await quizService.tickBots(activeRoom.pin);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    activeRoom?.pin,
    activeRoom?.status,
    activeRoom?.currentQuestionIndex,
    activeRoom?.questionStartedAt,
    activeSet,
  ]);

  const selectedSet = sets.find((s) => s.id === selectedSetId);
  const selectedTotalSeconds = selectedSet
    ? selectedSet.questions.reduce((sum, q) => sum + (q.timeLimitSeconds || 20), 0)
    : 0;

  const handleUpdateSelectedSetQuestionTime = async (qIdx: number, seconds: number) => {
    if (!selectedSet) return;
    const clamped = Math.max(5, Math.min(180, Math.round(seconds) || 20));
    const nextQuestions = selectedSet.questions.map((q, idx) =>
      idx === qIdx ? { ...q, timeLimitSeconds: clamped } : q
    );
    setSets((prev) =>
      prev.map((s) => (s.id === selectedSet.id ? { ...s, questions: nextQuestions } : s))
    );
    await quizService.updateQuizSetQuestions(selectedSet.id, nextQuestions);
  };

  const handleHostGame = async () => {
    if (!selectedSet) return;
    setHostError(null);
    const res = await quizService.hostGame({
      setId: selectedSet.id,
      mode: selectedMode,
      questionDurations: selectedSet.questions.map((q) => Math.max(5, q.timeLimitSeconds || 20)),
      includeBots,
    });
    if (!res.ok || !res.room) {
      setHostError(res.error ?? 'Could not create live quiz game.');
      return;
    }
    lastAdvanceAttemptRef.current = { key: '', at: 0 };
    setAnsweredOnCurrentQ(0);
    setActiveRoom(res.room);
    setQuestionSecondsLeft(getQuestionDurationSeconds(res.room, selectedSet.questions[0]));
  };

  const handleAddDraftQuestion = () => {
    if (!qPrompt.trim() || !opt0.trim() || !opt1.trim() || !opt2.trim() || !opt3.trim()) return;
    const clampedSec = Math.max(5, Math.min(180, Math.round(qSeconds) || 20));
    setDraftQuestions((prev) => [
      ...prev,
      {
        prompt: qPrompt.trim(),
        options: [opt0.trim(), opt1.trim(), opt2.trim(), opt3.trim()],
        correctIndex: correctIdx,
        explanation: 'Added by FET AI Club Host.',
        timeLimitSeconds: clampedSec,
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
      description: `Custom quiz with ${draftQuestions.length} timed questions.`,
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
  const totalQ = activeRoom
    ? Math.max(activeRoom.questionCount, activeRoom.questionDurations.length, activeSet?.questions.length ?? 0, 1)
    : 1;
  const activeQuestionObj = activeRoom ? activeSet?.questions[activeRoom.currentQuestionIndex] : undefined;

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
              Set an exact time limit in seconds for each question. Every question ends automatically
              when its timer hits zero, faster responders earn more points, and the match finishes
              after the final question.
            </p>

            {creatingSet ? (
              <form className="portal-card" onSubmit={(e) => void handleSaveCustomSet(e)}>
                <h3 style={{ marginBottom: 14 }}>New Timed Quiz Set</h3>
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

                  <div className="quiz-draft-options" style={{ marginTop: 12 }}>
                    <div className="form-field" style={{ marginBottom: 0 }}>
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
                    <div className="form-field" style={{ marginBottom: 0 }}>
                      <label htmlFor="q-seconds">Time for this question (seconds)</label>
                      <input
                        id="q-seconds"
                        type="number"
                        min={5}
                        max={180}
                        value={qSeconds}
                        onChange={(e) => setQSeconds(Number(e.target.value))}
                      />
                    </div>
                  </div>

                  <div className="tutorial-filter-pills" style={{ marginTop: 10, marginBottom: 14 }}>
                    {[10, 15, 20, 30, 45, 60].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        className={`filter-pill${qSeconds === sec ? ' filter-pill--active' : ''}`}
                        onClick={() => setQSeconds(sec)}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    className="society-button society-button--secondary"
                    onClick={handleAddDraftQuestion}
                  >
                    + Add Question ({Math.max(5, Math.min(180, Math.round(qSeconds) || 20))}s)
                  </button>
                </div>

                {draftQuestions.length > 0 && (
                  <div style={{ marginTop: 18, borderTop: '1px solid var(--soc-line)', paddingTop: 14 }}>
                    <h4>Drafted Questions</h4>
                    <ul className="material-list" style={{ marginTop: 8, marginBottom: 14 }}>
                      {draftQuestions.map((dq, i) => (
                        <li key={i} className="admin-member-row" style={{ padding: '10px 0' }}>
                          <div>
                            <strong style={{ color: 'var(--soc-accent)' }}>
                              Q{i + 1}: {dq.prompt}
                            </strong>
                            <span className="material-metadata">
                              {dq.timeLimitSeconds}s · Correct: Option {dq.correctIndex + 1}
                            </span>
                          </div>
                          <button
                            type="button"
                            className="completion-btn"
                            onClick={() =>
                              setDraftQuestions((prev) => prev.filter((_, idx) => idx !== i))
                            }
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button type="submit" className="society-button">
                      Save Quiz Set ({draftQuestions.length} Qs) <ArrowRightIcon />
                    </button>
                  </div>
                )}
              </form>
            ) : (
              <>
                <ul className="material-list" style={{ marginTop: 0 }}>
                  {sets.map((s) => {
                    const selected = s.id === selectedSetId;
                    const totalSec = s.questions.reduce(
                      (sum, q) => sum + (q.timeLimitSeconds || 20),
                      0
                    );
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
                              flexWrap: 'wrap',
                            }}
                          >
                            <strong style={{ color: 'var(--soc-accent)', fontSize: 18 }}>
                              {s.title}
                            </strong>
                            <span className="status-pill status-pill--pending">
                              {s.questions.length} Qs · {totalSec}s total · {s.topic}
                            </span>
                          </div>
                          <p style={{ fontSize: 13, marginTop: 6 }}>{s.description}</p>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                {selectedSet && (
                  <div className="portal-card" style={{ marginTop: 18 }}>
                    <h4>Per-Question Timers ({selectedSet.title})</h4>
                    <p style={{ fontSize: 13, marginTop: 4, marginBottom: 12 }}>
                      Adjust the exact seconds allocated to each question before launching:
                    </p>
                    <ul className="material-list" style={{ margin: 0 }}>
                      {selectedSet.questions.map((q, idx) => (
                        <li key={q.id} className="admin-member-row" style={{ padding: '10px 0' }}>
                          <div style={{ flex: 1, minWidth: 200 }}>
                            <strong style={{ color: 'var(--soc-accent)', fontSize: 14 }}>
                              Q{idx + 1}. {q.prompt}
                            </strong>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <input
                              type="number"
                              min={5}
                              max={180}
                              aria-label={`Seconds for question ${idx + 1}`}
                              value={q.timeLimitSeconds || 20}
                              onChange={(e) =>
                                void handleUpdateSelectedSetQuestionTime(
                                  idx,
                                  Number(e.target.value)
                                )
                              }
                              style={{
                                width: 74,
                                background: 'var(--soc-bg)',
                                border: '1px solid var(--soc-line)',
                                color: 'var(--soc-text)',
                                fontFamily: 'var(--font-mono)',
                                fontSize: 13,
                                padding: '6px 8px',
                              }}
                            />
                            <span style={{ fontSize: 12, color: 'var(--soc-muted)' }}>sec</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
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

            {selectedSet && (
              <div
                style={{
                  marginTop: 18,
                  padding: '12px 14px',
                  border: '1px solid var(--soc-line)',
                  background: 'var(--soc-surface)',
                  fontSize: 13,
                }}
              >
                <strong>Quiz Schedule:</strong> {selectedSet.questions.length} questions ·{' '}
                <strong>{selectedTotalSeconds}s</strong> total allocated across questions.
              </div>
            )}

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontSize: 14,
                marginTop: 18,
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
              disabled={!selectedSet}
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
                    ? `Waiting Lobby · ${totalQ} Questions`
                    : activeRoom.status === 'playing'
                      ? `Q${activeRoom.currentQuestionIndex + 1}/${totalQ} · ${questionSecondsLeft}s left`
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
                    lastAdvanceAttemptRef.current = { key: '', at: 0 };
                    const started = await quizService.startGame(activeRoom.pin);
                    if (started) setActiveRoom(started);
                  }}
                >
                  Start Game ({activeRoom.players.length} joined) <ArrowRightIcon />
                </button>
              )}
              {activeRoom.status === 'playing' && (
                <>
                  <button
                    type="button"
                    className="society-button"
                    onClick={async () => {
                      const res = await quizService.advanceQuestion(
                        activeRoom.pin,
                        activeRoom.currentQuestionIndex,
                        true
                      );
                      if (res.room) setActiveRoom(res.room);
                    }}
                  >
                    {activeRoom.currentQuestionIndex + 1 >= totalQ
                      ? 'Finish Game & Lock Podium'
                      : 'Next Question Now'}
                  </button>
                  <button
                    type="button"
                    className="completion-btn"
                    onClick={async () => {
                      const ended = await quizService.finishGame(activeRoom.pin);
                      if (ended) setActiveRoom(ended);
                    }}
                  >
                    End Now
                  </button>
                </>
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

          {activeRoom.status === 'playing' && activeQuestionObj && (
            <div className="portal-card" style={{ marginTop: 22 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <span className="slide-stage__kicker">
                  Active Question {activeRoom.currentQuestionIndex + 1} of {totalQ} ·{' '}
                  {getQuestionDurationSeconds(activeRoom, activeQuestionObj)}s allocated
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }}>
                  {answeredOnCurrentQ} / {activeRoom.players.length} answered ·{' '}
                  <strong>{questionSecondsLeft}s</strong> remaining
                </span>
              </div>
              <h3 style={{ marginTop: 8 }}>{activeQuestionObj.prompt}</h3>
            </div>
          )}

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
