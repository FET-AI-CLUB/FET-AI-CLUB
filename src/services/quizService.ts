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
  status: GameStatus;
  hostName: string;
  createdAt: string;
  startedAt?: string;
  endedAt?: string;
  players: QuizPlayer[];
  activityFeed: string[];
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
  return {
    pin: String(r.pin),
    setId: String(r.set_id ?? ''),
    setTitle: String(r.set_title ?? ''),
    mode: r.mode as QuizGameMode,
    durationSeconds: Number(r.duration_seconds ?? 180),
    status: r.status as GameStatus,
    hostName: String(r.host_name ?? 'FET Host'),
    createdAt: String(r.created_at ?? new Date().toISOString()),
    startedAt: r.started_at ? String(r.started_at) : undefined,
    endedAt: r.ended_at ? String(r.ended_at) : undefined,
    players,
    activityFeed: Array.isArray(r.activity_feed) ? (r.activity_feed as string[]) : [],
  };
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
      questions: (r.questions as QuizQuestion[]) ?? [],
    }));
  },

  async getQuizSetById(setId: string): Promise<QuizSet | undefined> {
    const sets = await this.getQuizSets();
    return sets.find((s) => s.id === setId);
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

  // ---------- Live Game Rooms ----------
  async getGameByPin(pin: string): Promise<QuizGameRoom | undefined> {
    if (!supabase) return undefined;
    const clean = pin.trim();
    if (!clean) return undefined;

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
    durationSeconds: number;
    includeBots?: boolean;
  }): Promise<{ ok: boolean; room?: QuizGameRoom; error?: string }> {
    if (!supabase) return { ok: false, error: 'Quiz service is temporarily unavailable.' };
    const set = await this.getQuizSetById(params.setId);
    if (!set) return { ok: false, error: 'Selected quiz set was not found.' };

    const { data: userData } = await supabase.auth.getUser();
    const pin = String(Math.floor(100000 + Math.random() * 900000));

    const { error } = await supabase.from('quiz_games').insert({
      pin,
      set_id: set.id,
      set_title: set.title,
      mode: params.mode,
      duration_seconds: params.durationSeconds,
      status: 'waiting',
      host_id: userData.user?.id ?? null,
      host_name: 'FET Host',
      activity_feed: [`Game #${pin} created (${set.title})`],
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
  }): Promise<{ ok: boolean; message: string; room?: QuizGameRoom; player?: QuizPlayer }> {
    if (!supabase) return { ok: false, message: 'Supabase not configured.' };
    const room = await this.getGameByPin(params.pin);
    if (!room) {
      return { ok: false, message: `No live quiz game found with Game ID “${params.pin}”.` };
    }
    if (room.status === 'finished') {
      return { ok: false, message: `Game #${room.pin} has already ended.` };
    }

    const cleanNick = params.nickname.trim();
    if (!cleanNick) {
      return { ok: false, message: 'Please enter a nickname to join.' };
    }

    const existing = room.players.find(
      (p) => p.nickname.toLowerCase() === cleanNick.toLowerCase()
    );
    if (existing) {
      return {
        ok: true,
        message: `Rejoined Game #${room.pin} as ${existing.nickname}.`,
        room,
        player: existing,
      };
    }

    const { data: userData } = await supabase.auth.getUser();
    const { data: inserted, error } = await supabase
      .from('quiz_players')
      .insert({
        pin: room.pin,
        user_id: userData.user?.id ?? null,
        nickname: cleanNick,
        avatar: params.avatar,
      })
      .select()
      .single();

    if (error || !inserted) {
      return { ok: false, message: error?.message ?? 'Unable to join game lobby.' };
    }

    const player = mapPlayerRow(inserted as Record<string, unknown>);
    const nextFeed = [`${player.avatar} ${player.nickname} joined the lobby`, ...room.activityFeed].slice(0, 14);
    await supabase.from('quiz_games').update({ activity_feed: nextFeed }).eq('pin', room.pin);

    const updatedRoom = await this.getGameByPin(room.pin);
    return { ok: true, message: `Joined Game #${room.pin}!`, room: updatedRoom, player };
  },

  async startGame(pin: string): Promise<QuizGameRoom | undefined> {
    if (!supabase) return undefined;
    const room = await this.getGameByPin(pin);
    if (!room) return undefined;
    await supabase
      .from('quiz_games')
      .update({
        status: 'playing',
        started_at: new Date().toISOString(),
        activity_feed: ['Game started!', ...room.activityFeed].slice(0, 14),
      })
      .eq('pin', pin);
    return this.getGameByPin(pin);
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

  async tickBots(pin: string): Promise<void> {
    if (!supabase) return;
    const room = await this.getGameByPin(pin);
    if (!room || room.status !== 'playing') return;
    const bots = room.players.filter((p) => p.isBot);
    if (bots.length === 0) return;

    const picked = bots[Math.floor(Math.random() * bots.length)];
    const correct = Math.random() > 0.28;
    const delta = correct ? (room.mode === 'classic' ? 120 : 140) : 0;

    await supabase
      .from('quiz_players')
      .update({
        answered_count: picked.answeredCount + 1,
        correct_count: picked.correctCount + (correct ? 1 : 0),
        streak: correct ? picked.streak + 1 : 0,
        score: picked.score + delta,
      })
      .eq('id', picked.id);
  },

  async recordQuestionAttempt(params: {
    pin: string;
    playerId: string;
    isCorrect: boolean;
    fastBonus?: boolean;
  }): Promise<{ room?: QuizGameRoom; earnedPoints: number }> {
    if (!supabase) return { earnedPoints: 0 };
    const room = await this.getGameByPin(params.pin);
    if (!room) return { earnedPoints: 0 };
    const me = room.players.find((p) => p.id === params.playerId);
    if (!me) return { room, earnedPoints: 0 };

    const nextStreak = params.isCorrect ? me.streak + 1 : 0;
    let earned = 0;
    if (params.isCorrect && room.mode === 'classic') {
      const mult = nextStreak >= 3 ? 2 : nextStreak === 2 ? 1.5 : 1;
      earned = Math.round((100 + (params.fastBonus ? 40 : 0)) * mult);
    }

    await supabase
      .from('quiz_players')
      .update({
        answered_count: me.answeredCount + 1,
        correct_count: me.correctCount + (params.isCorrect ? 1 : 0),
        streak: nextStreak,
        score: me.score + earned,
      })
      .eq('id', me.id);

    const updated = await this.getGameByPin(params.pin);
    return { room: updated, earnedPoints: earned };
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
    chest: ChestRewardOption
  ): Promise<{ room?: QuizGameRoom; summary: string }> {
    if (!supabase) return { summary: '' };
    const room = await this.getGameByPin(pin);
    if (!room) return { summary: '' };
    const me = room.players.find((p) => p.id === playerId);
    if (!me) return { room, summary: '' };

    let summary = chest.detail;
    let feedMsg = '';

    if (chest.type === 'gain') {
      const amt = chest.amount ?? 150;
      await supabase.from('quiz_players').update({ score: me.score + amt }).eq('id', me.id);
      feedMsg = `${me.avatar} ${me.nickname} found +${amt} gold`;
    } else if (chest.type === 'double') {
      const next = Math.max(200, me.score * 2);
      await supabase.from('quiz_players').update({ score: next }).eq('id', me.id);
      feedMsg = `${me.avatar} ${me.nickname} doubled their gold!`;
    } else if (chest.type === 'steal') {
      const target = [...room.players]
        .filter((p) => p.id !== playerId && p.score > 0)
        .sort((a, b) => b.score - a.score)[0];
      if (target) {
        const stolen = Math.max(50, Math.round(target.score * 0.25));
        await supabase.from('quiz_players').update({ score: me.score + stolen }).eq('id', me.id);
        await supabase
          .from('quiz_players')
          .update({ score: Math.max(0, target.score - stolen) })
          .eq('id', target.id);
        summary = `Stole ${stolen} gold from ${target.nickname}!`;
        feedMsg = `${me.avatar} ${me.nickname} stole ${stolen} gold from ${target.nickname}`;
      }
    } else if (chest.type === 'swap') {
      const target = [...room.players]
        .filter((p) => p.id !== playerId)
        .sort((a, b) => b.score - a.score)[0];
      if (target) {
        await supabase.from('quiz_players').update({ score: target.score }).eq('id', me.id);
        await supabase.from('quiz_players').update({ score: me.score }).eq('id', target.id);
        summary = `Swapped gold totals with ${target.nickname}!`;
        feedMsg = `${me.avatar} ${me.nickname} swapped gold with ${target.nickname}!`;
      }
    } else {
      feedMsg = `${me.avatar} ${me.nickname} opened an empty chest`;
    }

    if (feedMsg) {
      await supabase
        .from('quiz_games')
        .update({ activity_feed: [feedMsg, ...room.activityFeed].slice(0, 14) })
        .eq('pin', pin);
    }

    const updated = await this.getGameByPin(pin);
    return { room: updated, summary };
  },

  async applyCryptoAction(
    pin: string,
    playerId: string,
    action: 'mine' | 'shield' | 'hack',
    targetPlayerId?: string
  ): Promise<{ room?: QuizGameRoom; result: CryptoActionResult }> {
    if (!supabase) return { result: { message: 'Supabase not configured.', delta: 0 } };
    const room = await this.getGameByPin(pin);
    if (!room) return { result: { message: 'Room closed', delta: 0 } };
    const me = room.players.find((p) => p.id === playerId);
    if (!me) return { room, result: { message: 'Player missing', delta: 0 } };

    let message = '';
    let delta = 0;
    let feedMsg = '';

    if (action === 'mine') {
      delta = 180;
      await supabase.from('quiz_players').update({ score: me.score + delta }).eq('id', me.id);
      message = 'Mined +180 FET-Coin!';
      feedMsg = `${me.avatar} ${me.nickname} mined +180 FET-Coin`;
    } else if (action === 'shield') {
      delta = 90;
      await supabase
        .from('quiz_players')
        .update({ score: me.score + delta, shielded: true })
        .eq('id', me.id);
      message = 'Firewall Shield activated (+90 FET-Coin bonus)!';
      feedMsg = `${me.avatar} ${me.nickname} upgraded their Firewall`;
    } else if (action === 'hack') {
      const target =
        room.players.find((p) => p.id === targetPlayerId) ??
        [...room.players]
          .filter((p) => p.id !== playerId && p.score > 0)
          .sort((a, b) => b.score - a.score)[0];

      if (!target || target.score <= 0) {
        delta = 140;
        await supabase.from('quiz_players').update({ score: me.score + delta }).eq('id', me.id);
        message = 'No targets with coins yet — mined +140 FET-Coin instead!';
      } else if (target.shielded) {
        delta = 60;
        await supabase.from('quiz_players').update({ shielded: false }).eq('id', target.id);
        await supabase.from('quiz_players').update({ score: me.score + delta }).eq('id', me.id);
        message = `${target.nickname}'s Firewall blocked the full hack! Consolation +60 FET-Coin.`;
        feedMsg = `${target.nickname}'s Firewall blocked ${me.nickname}'s hack`;
      } else {
        delta = Math.max(60, Math.round(target.score * 0.3));
        await supabase.from('quiz_players').update({ score: me.score + delta }).eq('id', me.id);
        await supabase
          .from('quiz_players')
          .update({ score: Math.max(0, target.score - delta) })
          .eq('id', target.id);
        message = `Hacked ${target.nickname} for +${delta} FET-Coin!`;
        feedMsg = `${me.avatar} ${me.nickname} hacked ${target.nickname} (+${delta})`;
      }
    }

    if (feedMsg) {
      await supabase
        .from('quiz_games')
        .update({ activity_feed: [feedMsg, ...room.activityFeed].slice(0, 14) })
        .eq('pin', pin);
    }

    const updated = await this.getGameByPin(pin);
    return { room: updated, result: { message, delta } };
  },
};
