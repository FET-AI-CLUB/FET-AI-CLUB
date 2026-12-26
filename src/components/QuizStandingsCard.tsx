import { useEffect, useState } from 'react';
import { QUIZ_MODES } from '../data/quizData';
import { quizService, type MemberQuizStandings } from '../services/quizService';

interface QuizStandingsCardProps {
  title?: string;
  refreshKey?: string | number;
}

export function QuizStandingsCard({
  title = 'Quiz Points & Standings',
  refreshKey,
}: QuizStandingsCardProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [standings, setStandings] = useState<MemberQuizStandings | null>(null);
  const [loading, setLoading] = useState(true);
  const [boardTab, setBoardTab] = useState<'monthly' | 'global'>('monthly');

  useEffect(() => {
    let active = true;
    setLoading(true);
    quizService.getMyQuizStandings(selectedMonth || undefined).then((res) => {
      if (!active) return;
      setStandings(res);
      if (!selectedMonth && res?.month) {
        setSelectedMonth(res.month);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [selectedMonth, refreshKey]);

  if (!quizService.isConfigured()) return null;

  return (
    <section className="portal-card" style={{ marginTop: 28 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h3>{title}</h3>
          <p style={{ fontSize: 13, marginTop: 4 }}>
            Points accumulate across finished quiz sessions — track your monthly rank, global rank,
            and position in each session.
          </p>
        </div>

        {standings && standings.availableMonths.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <label htmlFor="quiz-month-select" style={{ fontSize: 13, color: 'var(--soc-muted)' }}>
              Month:
            </label>
            <select
              id="quiz-month-select"
              value={selectedMonth || standings.month}
              onChange={(e) => setSelectedMonth(e.target.value)}
              style={{
                background: 'var(--soc-bg)',
                border: '1px solid var(--soc-line)',
                color: 'var(--soc-text)',
                fontFamily: 'inherit',
                fontSize: 13,
                padding: '8px 12px',
              }}
            >
              {standings.availableMonths.map((m) => (
                <option key={m.month} value={m.month}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {loading && !standings ? (
        <p style={{ fontSize: 14, marginTop: 14 }}>Loading quiz standings...</p>
      ) : !standings ? (
        <p style={{ fontSize: 14, marginTop: 14 }}>Standings will appear once quiz data loads.</p>
      ) : (
        <>
          <div className="pulse-metrics" style={{ marginTop: 18 }}>
            <div className="pulse-metric">
              <div className="pulse-metric__value">{standings.monthly.points.toLocaleString()}</div>
              <div className="pulse-metric__label">
                {standings.monthLabel} points ({standings.monthly.gamesPlayed}{' '}
                {standings.monthly.gamesPlayed === 1 ? 'session' : 'sessions'})
              </div>
            </div>
            <div className="pulse-metric">
              <div className="pulse-metric__value">
                {standings.monthly.rank ? `#${standings.monthly.rank}` : '—'}
              </div>
              <div className="pulse-metric__label">
                {standings.monthLabel} position
                {standings.monthly.totalMembers > 0
                  ? ` of ${standings.monthly.totalMembers} members`
                  : ''}
              </div>
            </div>
            <div className="pulse-metric">
              <div className="pulse-metric__value">{standings.global.points.toLocaleString()}</div>
              <div className="pulse-metric__label">
                Global accumulated points ({standings.global.gamesPlayed} total)
              </div>
            </div>
            <div className="pulse-metric">
              <div className="pulse-metric__value">
                {standings.global.rank ? `#${standings.global.rank}` : '—'}
              </div>
              <div className="pulse-metric__label">
                Global position
                {standings.global.totalMembers > 0
                  ? ` of ${standings.global.totalMembers} members`
                  : ''}
              </div>
            </div>
          </div>

          <div className="connect-grid" style={{ marginTop: 24 }}>
            <div>
              <h4 style={{ marginBottom: 10 }}>
                Your Sessions in {standings.monthLabel} ({standings.sessions.length})
              </h4>
              {standings.sessions.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--soc-muted)' }}>
                  No finished quiz sessions recorded for {standings.monthLabel} yet. Sign in and
                  join a live quiz on Quiz Arena to earn monthly and global points.
                </p>
              ) : (
                <ul className="material-list" style={{ marginTop: 6, marginBottom: 0 }}>
                  {standings.sessions.map((s) => {
                    const modeLabel = QUIZ_MODES.find((m) => m.id === s.mode)?.name ?? s.mode;
                    return (
                      <li key={s.pin} style={{ padding: '12px 0' }}>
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
                            <strong style={{ color: 'var(--soc-accent)' }}>{s.setTitle}</strong>
                            <span className="material-metadata">
                              Game #{s.pin} · {modeLabel} ·{' '}
                              {new Date(s.playedAt).toLocaleDateString()} · {s.correctCount}/
                              {s.answeredCount} correct
                            </span>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <span className="status-pill status-pill--approved">
                              Session #{s.sessionRank} of {s.sessionTotalPlayers}
                            </span>
                            <div
                              style={{
                                fontFamily: 'var(--font-mono)',
                                fontSize: 13,
                                color: 'var(--soc-accent)',
                                marginTop: 4,
                              }}
                            >
                              {s.sessionPoints.toLocaleString()} pts
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  marginBottom: 10,
                }}
              >
                <h4>
                  {boardTab === 'monthly'
                    ? `${standings.monthLabel} Leaderboard`
                    : 'Global Leaderboard'}
                </h4>
                <div className="tutorial-filter-pills">
                  <button
                    type="button"
                    className={`filter-pill${boardTab === 'monthly' ? ' filter-pill--active' : ''}`}
                    onClick={() => setBoardTab('monthly')}
                  >
                    This Month
                  </button>
                  <button
                    type="button"
                    className={`filter-pill${boardTab === 'global' ? ' filter-pill--active' : ''}`}
                    onClick={() => setBoardTab('global')}
                  >
                    Global All-Time
                  </button>
                </div>
              </div>

              {(boardTab === 'monthly'
                ? standings.monthLeaderboard
                : standings.globalLeaderboard
              ).length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--soc-muted)' }}>
                  No ranked members yet for this period.
                </p>
              ) : (
                <ul className="material-list" style={{ marginTop: 6, marginBottom: 0 }}>
                  {(boardTab === 'monthly'
                    ? standings.monthLeaderboard
                    : standings.globalLeaderboard
                  ).map((row) => (
                    <li
                      key={row.userId}
                      className="admin-member-row"
                      style={{
                        padding: '10px 12px',
                        background: row.isMe ? 'var(--soc-surface)' : 'transparent',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <strong style={{ color: 'var(--soc-muted)', minWidth: 26 }}>
                          #{row.rank}
                        </strong>
                        <strong style={{ color: 'var(--soc-accent)' }}>
                          {row.name}
                          {row.isMe ? ' (You)' : ''}
                        </strong>
                        <span style={{ fontSize: 12, color: 'var(--soc-muted)' }}>
                          · {row.gamesPlayed} {row.gamesPlayed === 1 ? 'game' : 'games'}
                        </span>
                      </div>
                      <div
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 14,
                          color: 'var(--soc-accent)',
                        }}
                      >
                        {row.points.toLocaleString()} pts
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
