import {
  INITIAL_QUIZ_SETS,
  type QuizGameMode,
  type QuizQuestion,
  type QuizSet,
} from '../data/quizData';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export type GameStatus = 'waiting' | 'playing' | 'finished';

export interface QuizPlayer {
  id: string;
  nickname: string;
  avatar: string;
  userId?: string;
  score: number;
  correctCount: number;
  answeredCount: number;
  streak: number;
  shielded: boolean;
  isBot?: boolean;
  joinedAt: string;
}

export interface QuizGameRoom {
  pin: string;
  setId: string;
  setTitle: string;
  mode: QuizGameMode;
  durationSeconds: number;
  currentQuestionIndex: number;
  questionStartedAt?: string;
  questionCount: number;
  questionDurations: number[];
  status: GameStatus;
  hostName: string;
  createdAt: string;
  startedAt?: string;
  endedAt?: string;
  players: QuizPlayer[];
  activityFeed: string[];
}

export interface QuizMonthOption {
  month: string;
  label: string;
}

export interface QuizStandingSummary {
  points: number;
  rank: number | null;
  totalMembers: number;
  gamesPlayed: number;
}

export interface QuizLeaderboardRow {
  userId: string;
  name: string;
  points: number;
  gamesPlayed: number;
  rank: number;
  isMe: boolean;
}

export interface QuizSessionHistoryRow {
  pin: string;
  setTitle: string;
  mode: QuizGameMode;
  playedAt: string;
  monthKey: string;
  sessionPoints: number;
  sessionRank: number;
  sessionTotalPlayers: number;
  correctCount: number;
  answeredCount: number;
}

export interface MemberQuizStandings {
  month: string;
  monthLabel: string;
  availableMonths: QuizMonthOption[];
  global: QuizStandingSummary;
  monthly: QuizStandingSummary;
  globalLeaderboard: QuizLeaderboardRow[];
  monthLeaderboard: QuizLeaderboardRow[];
  sessions: QuizSessionHistoryRow[];
}

export interface PublicQuizQuestion {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  timeLimitSeconds: number;
}

export interface PublicQuizSet {
  id: string;
  title: string;
  topic: string;
  description: string;
  questions: PublicQuizQuestion[];
}

export interface QuizAnswerResult {
  ok: boolean;
  alreadyAnswered?: boolean;
  stale?: boolean;
  isCorrect: boolean;
  correctIndex: number;
  explanation: string;
  pointsAwarded: number;
  answerOrder: number;
  correctOrder: number;
  elapsedMs: number;
  message?: string;
}

export interface ChestRewardOption {
  id: string;
  label: string;
  detail: string;
  type: 'gain' | 'double' | 'steal' | 'swap' | 'nothing';
  amount?: number;
}

export interface CryptoActionResult {
  message: string;
  delta: number;
}

const BOT_SEEDS = [
  { nickname: 'Ada-Bot', avatar: '🧠' },
  { nickname: 'Turing-Bot', avatar: '⚡' },
  { nickname: 'Tensor-Bot', avatar: '🛰️' },
];

function mapPlayerRow(r: Record<string, unknown>): QuizPlayer {
  return {
    id: String(r.id),
    nickname: String(r.nickname),
    avatar: String(r.avatar),
    userId: r.user_id ? String(r.user_id) : undefined,
    score: Number(r.score ?? 0),
    correctCount: Number(r.correct_count ?? 0),
    answeredCount: Number(r.answered_count ?? 0),
    streak: Number(r.streak ?? 0),
    shielded: Boolean(r.shielded),
    isBot: Boolean(r.is_bot),
    joinedAt: String(r.joined_at ?? new Date().toISOString()),
  };
}

function mapRoomRow(r: Record<string, unknown>, players: QuizPlayer[]): QuizGameRoom {
  const rawDurations = Array.isArray(r.question_durations)
    ? (r.question_durations as unknown[]).map((v) => Math.max(5, Number(v) || 20))
    : [];
  return {
    pin: String(r.pin),
    setId: String(r.set_id ?? ''),
    setTitle: String(r.set_title ?? ''),
    mode: r.mode as QuizGameMode,
    durationSeconds: Number(r.duration_seconds ?? 180),
    currentQuestionIndex: Number(r.current_question_index ?? 0),
    questionStartedAt: r.question_started_at ? String(r.question_started_at) : undefined,
    questionCount: Number(r.question_count ?? rawDurations.length),
    questionDurations: rawDurations,
    status: r.status as GameStatus,
    hostName: String(r.host_name ?? 'FET Host'),
    createdAt: String(r.created_at ?? new Date().toISOString()),
    startedAt: r.started_at ? String(r.started_at) : undefined,
    endedAt: r.ended_at ? String(r.ended_at) : undefined,
    players,
    activityFeed: Array.isArray(r.activity_feed) ? (r.activity_feed as string[]) : [],
  };
}

let serverClockOffsetMs = 0;

function syncServerClock(serverNow?: unknown) {
  if (!serverNow) return;
  const parsed = new Date(String(serverNow)).getTime();
  if (!Number.isNaN(parsed)) {
    serverClockOffsetMs = parsed - Date.now();
  }
}

export function getQuestionDurationSeconds(
  room: QuizGameRoom,
  question?: PublicQuizQuestion | QuizQuestion
): number {
  const fromRoom = room.questionDurations[room.currentQuestionIndex];
  const raw = fromRoom ?? question?.timeLimitSeconds ?? 20;
  return Math.max(5, Number(raw) || 20);
}

export function getQuestionRemainingSeconds(
  room: QuizGameRoom,
  question?: PublicQuizQuestion | QuizQuestion
): number {
  const total = getQuestionDurationSeconds(room, question);
  if (room.status !== 'playing') return total;
  const anchor = room.questionStartedAt ?? room.startedAt;
  if (!anchor) return total;
  const syncedNow = Date.now() + serverClockOffsetMs;
  const elapsed = Math.floor((syncedNow - new Date(anchor).getTime()) / 1000);
  return Math.max(0, total - elapsed);
}

/**
 * Pure Supabase + Supabase Realtime Quiz Service — zero localStorage database.
 */
export const quizService = {
  isConfigured(): boolean {
    return isSupabaseConfigured && supabase !== null;
  },

  subscribeToGame(pin: string, onUpdate: () => void): () => void {
    if (!supabase) return () => {};

    const channel = supabase
      .channel(`quiz-room-${pin}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quiz_games', filter: `pin=eq.${pin}` },
        () => onUpdate()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quiz_players', filter: `pin=eq.${pin}` },
        () => onUpdate()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quiz_answers', filter: `pin=eq.${pin}` },
        () => onUpdate()
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  },

  // ---------- Quiz Question Sets ----------
  async getQuizSets(): Promise<QuizSet[]> {
    if (!supabase) return INITIAL_QUIZ_SETS;
    const { data, error } = await supabase
      .from('quiz_sets')
      .select('*')
      .order('created_at', { ascending: false });
    if (error || !data || data.length === 0) return INITIAL_QUIZ_SETS;
    return (data as Array<Record<string, unknown>>).map((r) => ({
      id: String(r.id),
      title: String(r.title),
      topic: String(r.topic),
      description: String(r.description),
      questions: ((r.questions as QuizQuestion[]) ?? []).map((q) => ({
        ...q,
        timeLimitSeconds: Math.max(5, Number(q.timeLimitSeconds ?? 20)),
      })),
    }));
  },

  async getQuizSetById(setId: string): Promise<QuizSet | undefined> {
    const sets = await this.getQuizSets();
    return sets.find((s) => s.id === setId);
  },

  async getPublicQuizSetById(setId: string): Promise<PublicQuizSet | undefined> {
    if (!supabase) {
      const fallback = INITIAL_QUIZ_SETS.find((s) => s.id === setId);
      if (!fallback) return undefined;
      return {
        id: fallback.id,
        title: fallback.title,
        topic: fallback.topic,
        description: fallback.description,
        questions: fallback.questions.map((q) => ({
          id: q.id,
          prompt: q.prompt,
          options: q.options,
          timeLimitSeconds: q.timeLimitSeconds,
        })),
      };
    }

    const { data, error } = await supabase.rpc('get_public_quiz_sets');
    if (error || !data) return undefined;
    const rows = data as Array<Record<string, unknown>>;
    const found = rows.find((r) => String(r.id) === setId);
    if (!found) return undefined;
    const rawQs = Array.isArray(found.questions) ? (found.questions as Array<Record<string, unknown>>) : [];
    return {
      id: String(found.id),
      title: String(found.title),
      topic: String(found.topic),
      description: String(found.description),
      questions: rawQs.map((q) => ({
        id: String(q.id ?? ''),
        prompt: String(q.prompt ?? ''),
        options: (q.options as [string, string, string, string]) ?? ['', '', '', ''],
        timeLimitSeconds: Math.max(5, Number(q.timeLimitSeconds ?? 20)),
      })),
    };
  },

  async createQuizSet(input: {
    title: string;
    topic: string;
    description: string;
    questions: Omit<QuizQuestion, 'id'>[];
  }): Promise<{ ok: boolean; set?: QuizSet; error?: string }> {
    if (!supabase) return { ok: false, error: 'Supabase not configured.' };
    const { data: userData } = await supabase.auth.getUser();
    const formattedQuestions: QuizQuestion[] = input.questions.map((q, idx) => ({
      ...q,
      timeLimitSeconds: Math.max(5, Math.min(180, Number(q.timeLimitSeconds) || 20)),
      id: `q-${Date.now()}-${idx}`,
    }));

    const { data, error } = await supabase
      .from('quiz_sets')
      .insert({
        title: input.title.trim(),
        topic: input.topic.trim() || 'AI Quiz',
        description: input.description.trim() || 'Custom FET AI Club quiz set.',
        questions: formattedQuestions,
        created_by: userData.user?.id ?? null,
      })
      .select()
      .single();

    if (error || !data) {
      return { ok: false, error: error?.message ?? 'Failed to save quiz set.' };
    }
    const row = data as Record<string, unknown>;
    return {
      ok: true,
      set: {
        id: String(row.id),
        title: String(row.title),
        topic: String(row.topic),
        description: String(row.description),
        questions: (row.questions as QuizQuestion[]) ?? [],
      },
    };
  },

  async updateQuizSetQuestions(
    setId: string,
    questions: QuizQuestion[]
  ): Promise<{ ok: boolean; error?: string }> {
    if (!supabase) return { ok: false, error: 'Quiz service unavailable.' };
    const sanitized = questions.map((q) => ({
      ...q,
      timeLimitSeconds: Math.max(5, Math.min(180, Number(q.timeLimitSeconds) || 20)),
    }));
    const { error } = await supabase
      .from('quiz_sets')
      .update({ questions: sanitized })
      .eq('id', setId);
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  // ---------- Live Game Rooms ----------
  async getGameByPin(pin: string): Promise<QuizGameRoom | undefined> {
    if (!supabase) return undefined;
    const clean = pin.trim();
    if (!clean) return undefined;

    const { data: stateData, error: stateErr } = await supabase.rpc('get_quiz_room_state', {
      p_pin: clean,
    });

    if (!stateErr && stateData && typeof stateData === 'object') {
      const payload = stateData as {
        server_now?: string;
        game?: Record<string, unknown>;
        players?: Array<Record<string, unknown>>;
      };
      syncServerClock(payload.server_now);
      if (payload.game) {
        const players = (payload.players ?? []).map(mapPlayerRow);
        return mapRoomRow(payload.game, players);
      }
    }

    const { data: gameRow, error } = await supabase
      .from('quiz_games')
      .select('*')
      .eq('pin', clean)
      .maybeSingle();

    if (error || !gameRow) return undefined;

    const { data: playerRows } = await supabase
      .from('quiz_players')
      .select('*')
      .eq('pin', clean)
      .order('score', { ascending: false });

    const players = ((playerRows as Array<Record<string, unknown>>) ?? []).map(mapPlayerRow);
    return mapRoomRow(gameRow as Record<string, unknown>, players);
  },

  async getLatestOpenGame(): Promise<QuizGameRoom | undefined> {
    if (!supabase) return undefined;
    const { data: gameRow, error } = await supabase
      .from('quiz_games')
      .select('*')
      .in('status', ['waiting', 'playing'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !gameRow) return undefined;
    const pin = String((gameRow as Record<string, unknown>).pin);
    const { data: playerRows } = await supabase
      .from('quiz_players')
      .select('*')
      .eq('pin', pin)
      .order('score', { ascending: false });

    const players = ((playerRows as Array<Record<string, unknown>>) ?? []).map(mapPlayerRow);
    return mapRoomRow(gameRow as Record<string, unknown>, players);
  },

  async hostGame(params: {
    setId: string;
    mode: QuizGameMode;
    questionDurations?: number[];
    includeBots?: boolean;
  }): Promise<{ ok: boolean; room?: QuizGameRoom; error?: string }> {
    if (!supabase) return { ok: false, error: 'Quiz service is temporarily unavailable.' };
    const set = await this.getQuizSetById(params.setId);
    if (!set) return { ok: false, error: 'Selected quiz set was not found.' };
    if (set.questions.length === 0) {
      return { ok: false, error: 'Selected quiz set has no questions.' };
    }

    const durations = set.questions.map((q, i) =>
      Math.max(5, Math.min(180, Number(params.questionDurations?.[i] ?? q.timeLimitSeconds) || 20))
    );
    const totalSeconds = durations.reduce((sum, s) => sum + s, 0);

    const { data: userData } = await supabase.auth.getUser();
    const pin = String(Math.floor(100000 + Math.random() * 900000));

    const { error } = await supabase.from('quiz_games').insert({
      pin,
      set_id: set.id,
      set_title: set.title,
      mode: params.mode,
      duration_seconds: totalSeconds,
      current_question_index: 0,
      question_count: set.questions.length,
      question_durations: durations,
      status: 'waiting',
      host_id: userData.user?.id ?? null,
      host_name: 'FET Host',
      activity_feed: [`Game #${pin} created (${set.title} · ${set.questions.length} Qs)`],
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    if (params.includeBots) {
      await supabase.from('quiz_players').insert(
        BOT_SEEDS.map((b) => ({
          pin,
          nickname: b.nickname,
          avatar: b.avatar,
          is_bot: true,
        }))
      );
    }

    const room = await this.getGameByPin(pin);
    return { ok: true, room };
  },

  async joinGame(params: {
    pin: string;
    nickname: string;
    avatar: string;
    playerSecret?: string;
  }): Promise<{
    ok: boolean;
    message: string;
    room?: QuizGameRoom;
    player?: QuizPlayer;
    playerSecret?: string;
  }> {
    if (!supabase) return { ok: false, message: 'Quiz service unavailable.' };

    const { data, error } = await supabase.rpc('join_quiz_game', {
      p_pin: params.pin.trim(),
      p_nickname: params.nickname.trim(),
      p_avatar: params.avatar,
      p_player_secret: params.playerSecret ?? null,
    });

    if (error || !data) {
      return { ok: false, message: error?.message ?? 'Unable to join game lobby.' };
    }

    const res = data as {
      ok?: boolean;
      message?: string;
      player_id?: string;
      player_secret?: string;
    };

    if (!res.ok || !res.player_id) {
      return { ok: false, message: res.message ?? 'Unable to join game lobby.' };
    }

    const updatedRoom = await this.getGameByPin(params.pin.trim());
    const player = updatedRoom?.players.find((p) => p.id === res.player_id);
    return {
      ok: true,
      message: res.message ?? `Joined Game #${params.pin.trim()}!`,
      room: updatedRoom,
      player,
      playerSecret: res.player_secret,
    };
  },

  async startGame(pin: string): Promise<QuizGameRoom | undefined> {
    if (!supabase) return undefined;
    const { data } = await supabase.rpc('start_quiz_game', { p_pin: pin });
    if (data && typeof data === 'object') {
      syncServerClock((data as { server_now?: string }).server_now);
    }
    return this.getGameByPin(pin);
  },

  async advanceQuestion(
    pin: string,
    expectedIndex: number,
    force = false
  ): Promise<{ room?: QuizGameRoom; advanced: boolean; finished: boolean }> {
    if (!supabase) return { advanced: false, finished: false };
    const { data } = await supabase.rpc('advance_quiz_question', {
      p_pin: pin,
      p_expected_index: expectedIndex,
      p_force: force,
    });
    const res = (data ?? {}) as { advanced?: boolean; finished?: boolean; server_now?: string };
    syncServerClock(res.server_now);
    const room = await this.getGameByPin(pin);
    return {
      room,
      advanced: Boolean(res.advanced),
      finished: Boolean(res.finished),
    };
  },

  async finishGame(pin: string): Promise<QuizGameRoom | undefined> {
    if (!supabase) return undefined;
    const room = await this.getGameByPin(pin);
    if (!room) return undefined;
    await supabase
      .from('quiz_games')
      .update({
        status: 'finished',
        ended_at: new Date().toISOString(),
        activity_feed: ['Game finished — final podium locked!', ...room.activityFeed].slice(0, 14),
      })
      .eq('pin', pin);
    return this.getGameByPin(pin);
  },

  async getQuestionAnswerCount(pin: string, questionIndex: number): Promise<number> {
    if (!supabase) return 0;
    const { count } = await supabase
      .from('quiz_answers')
      .select('id', { count: 'exact', head: true })
      .eq('pin', pin)
      .eq('question_index', questionIndex);
    return count ?? 0;
  },

  async tickBots(pin: string): Promise<void> {
    if (!supabase) return;
    await supabase.rpc('tick_quiz_bots', { p_pin: pin });
  },

  async submitQuestionAnswer(params: {
    pin: string;
    playerId: string;
    questionIndex: number;
    chosenIndex: number;
    playerSecret?: string;
  }): Promise<{ room?: QuizGameRoom; result: QuizAnswerResult }> {
    if (!supabase) {
      return {
        result: {
          ok: false,
          isCorrect: false,
          correctIndex: 0,
          explanation: '',
          pointsAwarded: 0,
          answerOrder: 0,
          correctOrder: 0,
          elapsedMs: 0,
          message: 'Quiz service unavailable.',
        },
      };
    }

    const { data, error } = await supabase.rpc('submit_quiz_answer', {
      p_pin: params.pin,
      p_player_id: params.playerId,
      p_question_index: params.questionIndex,
      p_chosen_index: params.chosenIndex,
      p_player_secret: params.playerSecret ?? null,
    });

    if (error || !data) {
      return {
        result: {
          ok: false,
          isCorrect: false,
          correctIndex: 0,
          explanation: '',
          pointsAwarded: 0,
          answerOrder: 0,
          correctOrder: 0,
          elapsedMs: 0,
          message: error?.message ?? 'Could not submit answer.',
        },
      };
    }

    const d = data as Record<string, unknown>;
    const updated = await this.getGameByPin(params.pin);
    return {
      room: updated,
      result: {
        ok: Boolean(d.ok),
        alreadyAnswered: Boolean(d.already_answered),
        stale: Boolean(d.stale),
        isCorrect: Boolean(d.is_correct),
        correctIndex: Number(d.correct_index ?? 0),
        explanation: String(d.explanation ?? ''),
        pointsAwarded: Number(d.points_awarded ?? 0),
        answerOrder: Number(d.answer_order ?? 0),
        correctOrder: Number(d.correct_order ?? 0),
        elapsedMs: Number(d.elapsed_ms ?? 0),
        message: d.message ? String(d.message) : undefined,
      },
    };
  },

  async getMyQuizStandings(month?: string): Promise<MemberQuizStandings | null> {
    if (!supabase) return null;
    const { data, error } = await supabase.rpc('get_my_quiz_standings', {
      p_month: month ?? null,
    });
    if (error || !data) return null;
    const d = data as Record<string, unknown>;
    const g = (d.global ?? {}) as Record<string, unknown>;
    const m = (d.monthly ?? {}) as Record<string, unknown>;
    const mapBoard = (rows: unknown): QuizLeaderboardRow[] =>
      Array.isArray(rows)
        ? (rows as Array<Record<string, unknown>>).map((r) => ({
            userId: String(r.user_id),
            name: String(r.name ?? 'Member'),
            points: Number(r.points ?? 0),
            gamesPlayed: Number(r.games_played ?? 0),
            rank: Number(r.rank ?? 0),
            isMe: Boolean(r.is_me),
          }))
        : [];

    const mapSessions = (rows: unknown): QuizSessionHistoryRow[] =>
      Array.isArray(rows)
        ? (rows as Array<Record<string, unknown>>).map((s) => ({
            pin: String(s.pin),
            setTitle: String(s.set_title ?? ''),
            mode: (s.mode as QuizGameMode) ?? 'classic',
            playedAt: String(s.played_at ?? ''),
            monthKey: String(s.month_key ?? ''),
            sessionPoints: Number(s.session_points ?? 0),
            sessionRank: Number(s.session_rank ?? 0),
            sessionTotalPlayers: Number(s.session_total_players ?? 0),
            correctCount: Number(s.correct_count ?? 0),
            answeredCount: Number(s.answered_count ?? 0),
          }))
        : [];

    return {
      month: String(d.month ?? ''),
      monthLabel: String(d.month_label ?? ''),
      availableMonths: Array.isArray(d.available_months)
        ? (d.available_months as Array<Record<string, unknown>>).map((opt) => ({
            month: String(opt.month),
            label: String(opt.label),
          }))
        : [],
      global: {
        points: Number(g.points ?? 0),
        rank: g.rank !== null && g.rank !== undefined ? Number(g.rank) : null,
        totalMembers: Number(g.total_members ?? 0),
        gamesPlayed: Number(g.games_played ?? 0),
      },
      monthly: {
        points: Number(m.points ?? 0),
        rank: m.rank !== null && m.rank !== undefined ? Number(m.rank) : null,
        totalMembers: Number(m.total_members ?? 0),
        gamesPlayed: Number(m.games_played ?? 0),
      },
      globalLeaderboard: mapBoard(d.global_leaderboard),
      monthLeaderboard: mapBoard(d.month_leaderboard),
      sessions: mapSessions(d.sessions),
    };
  },

  generateGoldChests(room: QuizGameRoom, playerId: string): ChestRewardOption[] {
    const rivals = room.players.filter((p) => p.id !== playerId && p.score > 0);
    const leader = [...rivals].sort((a, b) => b.score - a.score)[0];

    const pool: ChestRewardOption[] = [
      { id: 'c1', label: '+150 Gold', detail: 'Found a hidden stash of 150 gold!', type: 'gain', amount: 150 },
      { id: 'c2', label: '+250 Gold', detail: 'Jackpot! Added 250 gold to your vault.', type: 'gain', amount: 250 },
      { id: 'c3', label: 'Double Gold (2×)', detail: 'Your gold stash doubled!', type: 'double' },
      leader
        ? {
            id: 'c4',
            label: `Steal 25% from ${leader.nickname}`,
            detail: `Took 25% of ${leader.nickname}'s gold!`,
            type: 'steal',
          }
        : { id: 'c4b', label: '+180 Gold', detail: 'Collected 180 gold coins!', type: 'gain', amount: 180 },
      leader
        ? {
            id: 'c5',
            label: `Swap Gold with ${leader.nickname}`,
            detail: `Swapped total gold with ${leader.nickname}!`,
            type: 'swap',
          }
        : { id: 'c5b', label: '+120 Gold', detail: 'Collected 120 gold coins!', type: 'gain', amount: 120 },
      { id: 'c6', label: 'Empty Chest', detail: 'Nothing inside this chest—keep answering!', type: 'nothing' },
    ];

    return [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
  },

  async applyGoldChest(
    pin: string,
    playerId: string,
    questionIndex: number,
    chest: ChestRewardOption,
    playerSecret?: string
  ): Promise<{ room?: QuizGameRoom; summary: string }> {
    if (!supabase) return { summary: '' };
    const { data, error } = await supabase.rpc('apply_quiz_bonus', {
      p_pin: pin,
      p_player_id: playerId,
      p_question_index: questionIndex,
      p_action: chest.type,
      p_amount: chest.amount ?? null,
      p_target_player_id: null,
      p_player_secret: playerSecret ?? null,
    });
    const updated = await this.getGameByPin(pin);
    if (error || !data) {
      return { room: updated, summary: error?.message ?? 'Could not open chest.' };
    }
    const res = data as { summary?: string };
    return { room: updated, summary: res.summary ?? chest.detail };
  },

  async applyCryptoAction(
    pin: string,
    playerId: string,
    questionIndex: number,
    action: 'mine' | 'shield' | 'hack',
    targetPlayerId?: string,
    playerSecret?: string
  ): Promise<{ room?: QuizGameRoom; result: CryptoActionResult }> {
    if (!supabase) return { result: { message: 'Quiz service unavailable.', delta: 0 } };
    const { data, error } = await supabase.rpc('apply_quiz_bonus', {
      p_pin: pin,
      p_player_id: playerId,
      p_question_index: questionIndex,
      p_action: action,
      p_amount: null,
      p_target_player_id: targetPlayerId ?? null,
      p_player_secret: playerSecret ?? null,
    });
    const updated = await this.getGameByPin(pin);
    if (error || !data) {
      return {
        room: updated,
        result: { message: error?.message ?? 'Action failed.', delta: 0 },
      };
    }
    const res = data as { summary?: string; delta?: number };
    return {
      room: updated,
      result: {
        message: res.summary ?? '',
        delta: Number(res.delta ?? 0),
      },
    };
  },
};
