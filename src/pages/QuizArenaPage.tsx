import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRightIcon } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import { QUIZ_AVATARS, QUIZ_MODES, type QuizSet } from '../data/quizData';
import { Link, useLocation } from '../router/Router';
import { clubDataService } from '../services/clubDataService';
import {
  quizService,
  type ChestRewardOption,
  type QuizGameRoom,
} from '../services/quizService';

function getRemainingSeconds(room: QuizGameRoom): number {
  if (room.status !== 'playing' || !room.startedAt) return room.durationSeconds;
  const elapsed = Math.floor((Date.now() - new Date(room.startedAt).getTime()) / 1000);
  return Math.max(0, room.durationSeconds - elapsed);
}

export function QuizArenaPage() {
  const { search } = useLocation();
  const urlPin = new URLSearchParams(search).get('pin') ?? '';

  const [pinInput, setPinInput] = useState(urlPin);
  const [nickname, setNickname] = useState('');
  const [avatar, setAvatar] = useState(QUIZ_AVATARS[0].icon);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const [session, setSession] = useState<{ pin: string; playerId: string } | null>(null);
  const [room, setRoom] = useState<QuizGameRoom | undefined>(undefined);
  const [quizSet, setQuizSet] = useState<QuizSet | undefined>(undefined);
  const [openGamePreview, setOpenGamePreview] = useState<QuizGameRoom | undefined>(undefined);

  // Gameplay state
  const [questionIdx, setQuestionIdx] = useState(0);
  const [phase, setPhase] = useState<'question' | 'feedback' | 'chest' | 'crypto'>('question');
  const [wasCorrect, setWasCorrect] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState('');
  const [chests, setChests] = useState<ChestRewardOption[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const backendReady = quizService.isConfigured();

  // Pre-fill nickname from authenticated Supabase profile + check open game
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

  // Load quiz set when joining a room
  useEffect(() => {
    if (!room?.setId) return;
    let active = true;
    quizService.getQuizSetById(room.setId).then((set) => {
      if (active) setQuizSet(set);
    });
    return () => {
      active = false;
    };
  }, [room?.setId]);

  // Subscribe to Supabase Realtime updates for the joined room
  useEffect(() => {
    if (!session?.pin) return;
    const unsub = quizService.subscribeToGame(session.pin, async () => {
      const latest = await quizService.getGameByPin(session.pin);
      if (latest) setRoom(latest);
    });
    return unsub;
  }, [session?.pin]);

  // Live countdown timer during active game
  useEffect(() => {
    if (!room || room.status !== 'playing') return;
    setSecondsLeft(getRemainingSeconds(room));
    const timer = window.setInterval(async () => {
      const rem = getRemainingSeconds(room);
      setSecondsLeft(rem);
      if (rem <= 0) {
        const ended = await quizService.finishGame(room.pin);
        if (ended) setRoom(ended);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [room?.pin, room?.status, room?.startedAt]);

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
    setSession({ pin: res.room.pin, playerId: res.player.id });
    setRoom(res.room);
    setQuestionIdx(0);
    setPhase('question');
  };

  const leaveGame = () => {
    setSession(null);
    setRoom(undefined);
    setQuizSet(undefined);
    setPhase('question');
  };

  const questions = quizSet?.questions ?? [];
  const currentQ = questions.length > 0 ? questions[questionIdx % questions.length] : undefined;
  const me = room?.players.find((p) => p.id === session?.playerId);
  const sortedPlayers = room ? [...room.players].sort((a, b) => b.score - a.score) : [];
  const myRank = me ? sortedPlayers.findIndex((p) => p.id === me.id) + 1 : 0;
  const modeMeta = room ? QUIZ_MODES.find((m) => m.id === room.mode) ?? QUIZ_MODES[0] : QUIZ_MODES[0];

  const handleAnswer = async (chosenIdx: number) => {
    if (!room || !me || !currentQ || phase !== 'question') return;
    const isCorrect = chosenIdx === currentQ.correctIndex;
    const { room: updated, earnedPoints } = await quizService.recordQuestionAttempt({
      pin: room.pin,
      playerId: me.id,
      isCorrect,
      fastBonus: true,
    });
    if (updated) setRoom(updated);
    setWasCorrect(isCorrect);

    if (!isCorrect) {
      setFeedbackBanner(`Not quite — ${currentQ.explanation}`);
      setPhase('feedback');
      return;
    }

    if (room.mode === 'classic') {
      setFeedbackBanner(`Correct! +${earnedPoints} pts (${currentQ.explanation})`);
      setPhase('feedback');
    } else if (room.mode === 'gold-quest') {
      const chestPool = quizService.generateGoldChests(updated ?? room, me.id);
      setChests(chestPool);
      setPhase('chest');
    } else if (room.mode === 'crypto-hack') {
      setPhase('crypto');
    }
  };

  const advanceQuestion = () => {
    setQuestionIdx((i) => i + 1);
    setFeedbackBanner('');
    setPhase('question');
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
            Join a live quiz hosted by an FET AI Club administrator or Core Team facilitator. Enter
            the 6-digit Game ID, pick your avatar, and compete in Classic, Gold Quest, or Crypto
            Hack rounds.
          </p>
        </div>
      </header>

      <section className="society-section society-section--first">
        {!backendReady && (
          <div className="society-archive-status" style={{ marginBottom: 28 }}>
            <strong>
              Supabase connection required for live multiplayer quizzes
              <span>Configure .env</span>
            </strong>
            <p>
              Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to{' '}
              <code>.env</code> and run <code>supabase/schema.sql</code> to enable live quiz lobbies
              across devices.
            </p>
          </div>
        )}

        {!room || !me ? (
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
              <h3>Quiz Game Modes</h3>
              <p style={{ fontSize: 14, marginTop: 8 }}>
                Each live match is configured and launched by an administrator or Core Team
                facilitator:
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
        ) : room.status === 'waiting' ? (
          <div className="portal-card">
            <div className="portal-header-bar">
              <div>
                <span className="status-pill status-pill--pending">
                  Waiting for Host to Start · Game #{room.pin}
                </span>
                <h2 style={{ marginTop: 10 }}>{room.setTitle}</h2>
                <p style={{ marginTop: 6, fontSize: 14 }}>
                  Mode: <strong>{modeMeta.name}</strong> · Joined as{' '}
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
                <span style={{ fontSize: 12, color: 'var(--soc-muted)' }}>{modeMeta.name}</span>
                <strong>
                  {me.score.toLocaleString()} {modeMeta.currency}
                </strong>
              </div>
              <div>
                <span style={{ fontSize: 12, color: 'var(--soc-muted)' }}>Rank / Streak</span>
                <strong>
                  #{myRank} of {sortedPlayers.length} · {me.streak}🔥
                </strong>
              </div>
              <div>
                <span style={{ fontSize: 12, color: 'var(--soc-muted)' }}>Time left</span>
                <strong>
                  {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
                </strong>
              </div>
            </div>

            {phase === 'question' && (
              <div className="quiz-stage-card">
                <div className="slide-stage__kicker">
                  Question {(questionIdx % questions.length) + 1} · Press 1–4 or click
                </div>
                <h2>{currentQ.prompt}</h2>
                <div className="quiz-answer-grid">
                  {currentQ.options.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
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
                <div className="slide-stage__kicker">Gold Quest · Correct Answer!</div>
                <h2>Pick one mystery chest</h2>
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
                          c
                        );
                        if (updated) setRoom(updated);
                        setFeedbackBanner(summary);
                        setPhase('feedback');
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
                <div className="slide-stage__kicker">Crypto Hack · Correct Answer!</div>
                <h2>Choose your terminal action</h2>
                <div className="quiz-chest-grid">
                  <button
                    type="button"
                    className="quiz-chest-card"
                    onClick={async () => {
                      const { room: updated, result } = await quizService.applyCryptoAction(
                        room.pin,
                        me.id,
                        'mine'
                      );
                      if (updated) setRoom(updated);
                      setFeedbackBanner(result.message);
                      setPhase('feedback');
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
                        'shield'
                      );
                      if (updated) setRoom(updated);
                      setFeedbackBanner(result.message);
                      setPhase('feedback');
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
                        'hack',
                        topRival?.id
                      );
                      if (updated) setRoom(updated);
                      setFeedbackBanner(result.message);
                      setPhase('feedback');
                    }}
                  >
                    <span style={{ fontSize: 30 }}>💻</span>
                    <strong>{topRival ? `Hack ${topRival.nickname}` : 'Hack Network'}</strong>
                    <span style={{ fontSize: 12 }}>Siphon 30% of rival balance</span>
                  </button>
                </div>
              </div>
            )}

            {phase === 'feedback' && (
              <div className="quiz-stage-card">
                <div className="slide-stage__kicker">{wasCorrect ? 'Nice work' : 'Keep going'}</div>
                <h2>{feedbackBanner}</h2>
                <div style={{ marginTop: 22 }}>
                  <button type="button" className="society-button" onClick={advanceQuestion}>
                    Next Question <ArrowRightIcon />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="portal-card">
            <span className="status-pill status-pill--approved">
              Final Results · Game #{room.pin}
            </span>
            <h2 style={{ fontSize: 40, marginTop: 10 }}>Podium Standings</h2>
            <p style={{ marginTop: 8 }}>
              You finished <strong>#{myRank}</strong> with{' '}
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
                Back to Member Portal
              </Link>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
