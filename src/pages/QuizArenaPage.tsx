import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRightIcon } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import { QuizStandingsCard } from '../components/QuizStandingsCard';
import { QUIZ_AVATARS, QUIZ_MODES } from '../data/quizData';
import { Link, useLocation } from '../router/Router';
import { clubDataService } from '../services/clubDataService';
import {
  getQuestionDurationSeconds,
  getQuestionRemainingSeconds,
  quizService,
  type ChestRewardOption,
  type PublicQuizSet,
  type QuizGameRoom,
} from '../services/quizService';

export function QuizArenaPage() {
  const { search } = useLocation();
  const urlPin = new URLSearchParams(search).get('pin') ?? '';

  const [pinInput, setPinInput] = useState(urlPin);
  const [nickname, setNickname] = useState('');
  const [avatar, setAvatar] = useState(QUIZ_AVATARS[0].icon);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const [session, setSession] = useState<{
    pin: string;
    playerId: string;
    playerSecret?: string;
  } | null>(null);
  const [room, setRoom] = useState<QuizGameRoom | undefined>(undefined);
  const [quizSet, setQuizSet] = useState<PublicQuizSet | undefined>(undefined);
  const [openGamePreview, setOpenGamePreview] = useState<QuizGameRoom | undefined>(undefined);

  // Per-question synchronized gameplay state
  const [answeredQuestionIdx, setAnsweredQuestionIdx] = useState<number | null>(null);
  const [phase, setPhase] = useState<'question' | 'chest' | 'crypto' | 'locked'>('question');
  const [wasCorrect, setWasCorrect] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState('');
  const [chests, setChests] = useState<ChestRewardOption[]>([]);
  const [qSecondsLeft, setQSecondsLeft] = useState(20);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const lastAdvanceAttemptRef = useRef<{ key: string; at: number }>({ key: '', at: 0 });

  const backendReady = quizService.isConfigured();

  // Pre-fill nickname from authenticated profile + check open game
  useEffect(() => {
    let active = true;
    Promise.all([
      clubDataService.getCurrentProfile(),
      quizService.getLatestOpenGame(),
    ]).then(([profile, openRoom]) => {
      if (!active) return;
      if (profile && !nickname) setNickname(profile.fullName);
      setOpenGamePreview(openRoom);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load public quiz set (stripped of correctIndex) when joining a room
  useEffect(() => {
    if (!room?.setId) return;
    let active = true;
    quizService.getPublicQuizSetById(room.setId).then((set) => {
      if (active) setQuizSet(set);
    });
    return () => {
      active = false;
    };
  }, [room?.setId]);

  // Subscribe to Supabase Realtime updates + safety sync polling for simultaneous multi-device play
  useEffect(() => {
    if (!session?.pin || room?.status === 'finished') return;
    const syncRoom = async () => {
      const latest = await quizService.getGameByPin(session.pin);
      if (latest) setRoom(latest);
    };
    const unsub = quizService.subscribeToGame(session.pin, () => {
      void syncRoom();
    });
    const pollTimer = window.setInterval(() => {
      void syncRoom();
    }, 2000);
    return () => {
      unsub();
      window.clearInterval(pollTimer);
    };
  }, [session?.pin, room?.status]);

  // Reset player answer UI whenever the host/timer advances to a new question index
  useEffect(() => {
    if (!room || room.status !== 'playing') return;
    if (answeredQuestionIdx !== room.currentQuestionIndex) {
      setPhase('question');
      setFeedbackBanner('');
      setWasCorrect(false);
      setChests([]);
    }
  }, [room?.currentQuestionIndex, room?.status, answeredQuestionIdx]);

  // Synchronized per-question countdown timer (triggers retry-safe advance at 0s)
  useEffect(() => {
    if (!room || room.status !== 'playing') return;
    const qIdx = room.currentQuestionIndex;
    const qObj = quizSet?.questions[qIdx];
    setQSecondsLeft(getQuestionRemainingSeconds(room, qObj));

    const timer = window.setInterval(async () => {
      const rem = getQuestionRemainingSeconds(room, qObj);
      setQSecondsLeft(rem);
      if (rem <= 0) {
        const lockKey = `${room.pin}:${qIdx}`;
        const nowMs = Date.now();
        if (
          lastAdvanceAttemptRef.current.key === lockKey &&
          nowMs - lastAdvanceAttemptRef.current.at < 950
        ) {
          return;
        }
        lastAdvanceAttemptRef.current = { key: lockKey, at: nowMs };

        const res = await quizService.advanceQuestion(room.pin, qIdx, false);
        if (res.room) setRoom(res.room);
      }
    }, 500);

    return () => window.clearInterval(timer);
  }, [room?.pin, room?.status, room?.currentQuestionIndex, room?.questionStartedAt, quizSet]);

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    setJoining(true);
    const res = await quizService.joinGame({
      pin: pinInput,
      nickname,
      avatar,
    });
    setJoining(false);

    if (!res.ok || !res.room || !res.player) {
      setJoinError(res.message);
      return;
    }
    lastAdvanceAttemptRef.current = { key: '', at: 0 };
    setSession({
      pin: res.room.pin,
      playerId: res.player.id,
      playerSecret: res.playerSecret,
    });
    setRoom(res.room);
    setAnsweredQuestionIdx(null);
    setPhase('question');
  };

  const leaveGame = () => {
    lastAdvanceAttemptRef.current = { key: '', at: 0 };
    setSession(null);
    setRoom(undefined);
    setQuizSet(undefined);
    setAnsweredQuestionIdx(null);
    setPhase('question');
  };

  const questions = quizSet?.questions ?? [];
  const currentQIndex = room?.currentQuestionIndex ?? 0;
  const currentQ = questions[currentQIndex];
  const me = room?.players.find((p) => p.id === session?.playerId);
  const sortedPlayers = room ? [...room.players].sort((a, b) => b.score - a.score) : [];
  const myRank = me ? sortedPlayers.findIndex((p) => p.id === me.id) + 1 : 0;
  const modeMeta = room ? QUIZ_MODES.find((m) => m.id === room.mode) ?? QUIZ_MODES[0] : QUIZ_MODES[0];

  const totalQuestionsCount = room
    ? Math.max(questions.length, room.questionCount, room.questionDurations.length, 1)
    : 1;
  const qTotalSeconds = room ? getQuestionDurationSeconds(room, currentQ) : 20;
  const qPct = Math.max(0, Math.min(100, Math.round((qSecondsLeft / qTotalSeconds) * 100)));

  const handleAnswer = async (chosenIdx: number) => {
    if (!room || !me || !currentQ || phase !== 'question' || submittingAnswer) return;
    if (answeredQuestionIdx === currentQIndex) return;

    setSubmittingAnswer(true);
    const { room: updated, result } = await quizService.submitQuestionAnswer({
      pin: room.pin,
      playerId: me.id,
      questionIndex: currentQIndex,
      chosenIndex: chosenIdx,
      playerSecret: session?.playerSecret,
    });
    setSubmittingAnswer(false);

    if (result.stale) {
      if (updated) setRoom(updated);
      return;
    }

    if (!result.ok) {
      setFeedbackBanner(result.message ?? 'Could not submit answer.');
      setPhase('locked');
      return;
    }

    if (updated) setRoom(updated);
    setAnsweredQuestionIdx(currentQIndex);
    setWasCorrect(result.isCorrect);

    if (!result.isCorrect) {
      const explainSuffix = result.explanation ? ` ${result.explanation}` : '';
      setFeedbackBanner(`Not quite — 0 pts.${explainSuffix}`);
      setPhase('locked');
      return;
    }

    const speedNote =
      result.correctOrder === 1
        ? '1st fastest!'
        : `#${result.correctOrder} fastest (${(result.elapsedMs / 1000).toFixed(1)}s)`;

    if (room.mode === 'classic') {
      const explainSuffix = result.explanation ? ` — ${result.explanation}` : '';
      setFeedbackBanner(`Correct! ${speedNote} · +${result.pointsAwarded} pts${explainSuffix}`);
      setPhase('locked');
    } else if (room.mode === 'gold-quest') {
      setFeedbackBanner(`Correct! ${speedNote} · +${result.pointsAwarded} speed bonus`);
      const chestPool = quizService.generateGoldChests(updated ?? room, me.id);
      setChests(chestPool);
      setPhase('chest');
    } else if (room.mode === 'crypto-hack') {
      setFeedbackBanner(`Correct! ${speedNote} · +${result.pointsAwarded} speed bonus`);
      setPhase('crypto');
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (room?.status !== 'playing' || phase !== 'question') return;
      if (['1', '2', '3', '4'].includes(e.key)) {
        void handleAnswer(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const rivals = sortedPlayers.filter((p) => p.id !== me?.id);
  const topRival = rivals[0];

  return (
    <main className="society-page">
      <header className="society-hero">
        <OrbitalField compact />
        <div className="society-hero__copy">
          <h1>FET Quiz Arena</h1>
          <p>
            Join a live timed quiz hosted by an FET AI Club administrator or Core Team facilitator.
            Each question runs on its allocated timer — answer faster than other members to earn top
            points and climb monthly and global standings.
          </p>
        </div>
      </header>

      <section className="society-section society-section--first">
        {!backendReady && (
          <div className="portal-alert portal-alert--error" style={{ marginBottom: 28 }} role="alert">
            Live quiz services are temporarily unavailable. Please try again shortly.
          </div>
        )}

        {!room || !me ? (
          <>
            <div className="connect-grid">
              <div>
                <h2 style={{ marginBottom: 14 }}>Join a Live Quiz</h2>
                {openGamePreview && (
                  <div className="society-archive-status" style={{ marginBottom: 20 }}>
                    <strong>
                      Live game open now: #{openGamePreview.pin}
                      <span>{openGamePreview.setTitle}</span>
                    </strong>
                    <p>
                      Mode: {QUIZ_MODES.find((m) => m.id === openGamePreview.mode)?.name} ·{' '}
                      {openGamePreview.players.length} players in room.
                    </p>
                    <button
                      type="button"
                      className="completion-btn"
                      style={{ marginTop: 10 }}
                      onClick={() => setPinInput(openGamePreview.pin)}
                    >
                      Use Game ID {openGamePreview.pin}
                    </button>
                  </div>
                )}

                {joinError && (
                  <div className="portal-alert portal-alert--error" role="alert">
                    {joinError}
                  </div>
                )}

                <form onSubmit={(e) => void handleJoin(e)}>
                  <div className="form-field">
                    <label htmlFor="quiz-pin">6-digit Game ID</label>
                    <input
                      id="quiz-pin"
                      type="text"
                      required
                      maxLength={8}
                      placeholder="e.g. 482910"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      style={{ fontFamily: 'var(--font-mono)', fontSize: 18, letterSpacing: '0.12em' }}
                    />
                  </div>

                  <div className="form-field">
                    <label htmlFor="quiz-nick">Nickname</label>
                    <input
                      id="quiz-nick"
                      type="text"
                      required
                      maxLength={20}
                      placeholder="Your display name"
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                    />
                  </div>

                  <div className="form-field">
                    <label>Choose your avatar</label>
                    <div className="quiz-avatar-grid">
                      {QUIZ_AVATARS.map((av) => (
                        <button
                          key={av.id}
                          type="button"
                          className={`quiz-avatar-btn${
                            avatar === av.icon ? ' quiz-avatar-btn--active' : ''
                          }`}
                          onClick={() => setAvatar(av.icon)}
                          title={av.label}
                        >
                          <span style={{ fontSize: 24 }}>{av.icon}</span>
                          <span style={{ fontSize: 11 }}>{av.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <button type="submit" className="society-button" disabled={joining}>
                    {joining ? 'Joining...' : 'Join Quiz Lobby'} <ArrowRightIcon />
                  </button>
                </form>
              </div>

              <div className="portal-card" style={{ alignSelf: 'start' }}>
                <h3>Speed Scoring &amp; Game Modes</h3>
                <p style={{ fontSize: 14, marginTop: 8 }}>
                  Every question has an administrator-set countdown in seconds. Faster correct
                  answers earn up to 1,200+ points; the slowest correct answer earns the lowest
                  score.
                </p>
                <ul className="material-list" style={{ marginTop: 14, marginBottom: 0 }}>
                  {QUIZ_MODES.map((m) => (
                    <li key={m.id} style={{ padding: '14px 0' }}>
                      <strong style={{ color: 'var(--soc-accent)' }}>{m.name}</strong>
                      <p style={{ fontSize: 13, marginTop: 6 }}>{m.summary}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <QuizStandingsCard title="Monthly & Global Quiz Standings" />
          </>
        ) : room.status === 'waiting' ? (
          <div className="portal-card">
            <div className="portal-header-bar">
              <div>
                <span className="status-pill status-pill--pending">
                  Waiting for Host to Start · Game #{room.pin}
                </span>
                <h2 style={{ marginTop: 10 }}>{room.setTitle}</h2>
                <p style={{ marginTop: 6, fontSize: 14 }}>
                  Mode: <strong>{modeMeta.name}</strong> · {totalQuestionsCount} timed questions ·
                  Joined as{' '}
                  <strong>
                    {me.avatar} {me.nickname}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                className="society-button society-button--secondary"
                onClick={leaveGame}
              >
                Leave Lobby
              </button>
            </div>

            <h3 style={{ marginTop: 24 }}>Players in Lobby ({room.players.length})</h3>
            <div className="quiz-lobby-chips">
              {room.players.map((p) => (
                <div key={p.id} className="quiz-lobby-chip">
                  <span>{p.avatar}</span>
                  <span>{p.nickname}</span>
                  {p.id === me.id && <small>(You)</small>}
                </div>
              ))}
            </div>
          </div>
        ) : room.status === 'playing' && currentQ ? (
          <div>
            <div className="quiz-hud">
              <div>
                <span style={{ fontSize: 12, color: 'var(--soc-muted)' }}>Player</span>
                <strong>
                  {me.avatar} {me.nickname}
                </strong>
              </div>
              <div>
                <span style={{ fontSize: 12, color: 'var(--soc-muted)' }}>Session Score</span>
                <strong>
                  {me.score.toLocaleString()} {modeMeta.currency}
                </strong>
              </div>
              <div>
                <span style={{ fontSize: 12, color: 'var(--soc-muted)' }}>Session Pos / Streak</span>
                <strong>
                  #{myRank} of {sortedPlayers.length} · {me.streak}🔥
                </strong>
              </div>
              <div>
                <span style={{ fontSize: 12, color: 'var(--soc-muted)' }}>
                  Q{currentQIndex + 1}/{totalQuestionsCount} Timer
                </span>
                <strong>{qSecondsLeft}s left</strong>
              </div>
            </div>

            <div className="progress-track" style={{ marginBottom: 20 }}>
              <div className="progress-fill" style={{ width: `${qPct}%` }} />
            </div>

            {phase === 'question' && (
              <div className="quiz-stage-card">
                <div className="slide-stage__kicker">
                  Question {currentQIndex + 1} of {totalQuestionsCount} · {qTotalSeconds}s timer ·
                  Press 1–4 or click
                </div>
                <h2>{currentQ.prompt}</h2>
                <div className="quiz-answer-grid">
                  {currentQ.options.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={submittingAnswer}
                      className={`quiz-answer-tile quiz-answer-tile--${idx}`}
                      onClick={() => void handleAnswer(idx)}
                    >
                      <span className="quiz-answer-key">{idx + 1}</span>
                      <span>{opt}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {phase === 'chest' && (
              <div className="quiz-stage-card">
                <div className="slide-stage__kicker">Gold Quest · {feedbackBanner}</div>
                <h2>Pick one mystery chest ({qSecondsLeft}s left)</h2>
                <div className="quiz-chest-grid">
                  {chests.map((c, idx) => (
                    <button
                      key={c.id}
                      type="button"
                      className="quiz-chest-card"
                      onClick={async () => {
                        const { room: updated, summary } = await quizService.applyGoldChest(
                          room.pin,
                          me.id,
                          currentQIndex,
                          c,
                          session?.playerSecret
                        );
                        if (updated) setRoom(updated);
                        setFeedbackBanner(`${feedbackBanner} — ${summary}`);
                        setPhase('locked');
                      }}
                    >
                      <span style={{ fontSize: 34 }}>🧰</span>
                      <strong>Chest {idx + 1}</strong>
                      <span style={{ fontSize: 12, color: 'var(--soc-muted)' }}>Open chest</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {phase === 'crypto' && (
              <div className="quiz-stage-card">
                <div className="slide-stage__kicker">Crypto Hack · {feedbackBanner}</div>
                <h2>Choose your terminal action ({qSecondsLeft}s left)</h2>
                <div className="quiz-chest-grid">
                  <button
                    type="button"
                    className="quiz-chest-card"
                    onClick={async () => {
                      const { room: updated, result } = await quizService.applyCryptoAction(
                        room.pin,
                        me.id,
                        currentQIndex,
                        'mine',
                        undefined,
                        session?.playerSecret
                      );
                      if (updated) setRoom(updated);
                      setFeedbackBanner(`${feedbackBanner} — ${result.message}`);
                      setPhase('locked');
                    }}
                  >
                    <span style={{ fontSize: 30 }}>⛏️</span>
                    <strong>Mine FET-Coin</strong>
                    <span style={{ fontSize: 12 }}>Guaranteed +180 FET-Coin</span>
                  </button>

                  <button
                    type="button"
                    className="quiz-chest-card"
                    onClick={async () => {
                      const { room: updated, result } = await quizService.applyCryptoAction(
                        room.pin,
                        me.id,
                        currentQIndex,
                        'shield',
                        undefined,
                        session?.playerSecret
                      );
                      if (updated) setRoom(updated);
                      setFeedbackBanner(`${feedbackBanner} — ${result.message}`);
                      setPhase('locked');
                    }}
                  >
                    <span style={{ fontSize: 30 }}>🛡️</span>
                    <strong>Upgrade Firewall</strong>
                    <span style={{ fontSize: 12 }}>Block next hack + 90 FET-Coin</span>
                  </button>

                  <button
                    type="button"
                    className="quiz-chest-card"
                    onClick={async () => {
                      const { room: updated, result } = await quizService.applyCryptoAction(
                        room.pin,
                        me.id,
                        currentQIndex,
                        'hack',
                        topRival?.id,
                        session?.playerSecret
                      );
                      if (updated) setRoom(updated);
                      setFeedbackBanner(`${feedbackBanner} — ${result.message}`);
                      setPhase('locked');
                    }}
                  >
                    <span style={{ fontSize: 30 }}>💻</span>
                    <strong>{topRival ? `Hack ${topRival.nickname}` : 'Hack Network'}</strong>
                    <span style={{ fontSize: 12 }}>Siphon 30% of rival balance</span>
                  </button>
                </div>
              </div>
            )}

            {phase === 'locked' && (
              <div className="quiz-stage-card">
                <div className="slide-stage__kicker">
                  {wasCorrect ? 'Answer Locked' : 'Answer Locked'} · Question {currentQIndex + 1} of{' '}
                  {totalQuestionsCount}
                </div>
                <h2>{feedbackBanner}</h2>
                <p style={{ marginTop: 14, fontSize: 14, color: 'var(--soc-muted)' }}>
                  Waiting for the question timer ({qSecondsLeft}s remaining) —{' '}
                  {currentQIndex + 1 >= totalQuestionsCount
                    ? 'final podium will lock automatically when time ends.'
                    : 'the next question begins automatically for everyone when time ends.'}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div>
            <div className="portal-card">
              <span className="status-pill status-pill--approved">
                Final Results · Game #{room.pin}
              </span>
              <h2 style={{ fontSize: 40, marginTop: 10 }}>Session Podium Standings</h2>
              <p style={{ marginTop: 8 }}>
                Session Position: <strong>#{myRank} of {sortedPlayers.length}</strong> · Session Score:{' '}
                <strong>
                  {me.score.toLocaleString()} {modeMeta.currency}
                </strong>{' '}
                ({me.correctCount}/{me.answeredCount} correct).
              </p>

              <div className="quiz-podium-grid">
                {sortedPlayers.slice(0, 3).map((plr, idx) => (
                  <div key={plr.id} className="quiz-podium-card">
                    <div className="quiz-podium-rank">#{idx + 1}</div>
                    <div style={{ fontSize: 36 }}>{plr.avatar}</div>
                    <strong>{plr.nickname}</strong>
                    <span>
                      {plr.score.toLocaleString()} {modeMeta.currency}
                    </span>
                  </div>
                ))}
              </div>

              <div className="society-actions" style={{ marginTop: 26 }}>
                <button type="button" className="society-button" onClick={leaveGame}>
                  Join Another Game <ArrowRightIcon />
                </button>
                <Link className="society-button society-button--secondary" to="/portal/">
                  Open Member Portal
                </Link>
              </div>
            </div>

            <QuizStandingsCard
              title="Your Accumulated Monthly & Global Standings"
              refreshKey={`${room.pin}-${room.status}`}
            />
          </div>
        )}
      </section>
    </main>
  );
}
