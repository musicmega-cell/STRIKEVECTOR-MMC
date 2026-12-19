import { isThemedUniverseMode } from './themedUniverses';
import type { GameMode } from './types';

export type DailyChallengeMetric =
  | 'kills'
  | 'boss_kills'
  | 'max_combo'
  | 'score'
  | 'survival_wave'
  | 'story_stage'
  | 'dark_souls_floor'
  | 'south_park_stage';

export interface DailyChallengeItem {
  id: string;
  title: string;
  description: string;
  metric: DailyChallengeMetric;
  target: number;
  progress: number;
  basePoints: number;
  completed: boolean;
  claimed: boolean;
  claimedPoints?: number;
  claimedMultiplier?: number;
  claimedReels?: [string, string, string];
}

export interface DailyHistoryEntry {
  date: string;
  challenges: DailyChallengeItem[];
  totalPointsEarned: number;
  fullHouseClaimed: boolean;
}

export interface DailyChallengesState {
  dailyPoints: number;
  lifetimePointsEarned: number;
  currentDate: string;
  todayChallenges: DailyChallengeItem[];
  todayFullHouseClaimed: boolean;
  history: DailyHistoryEntry[];
}

export interface SlotClaimOutcome {
  reels: [string, string, string];
  multiplier: 1 | 1.5 | 2 | 3;
  tierLabel: string;
  awardedPoints: number;
  state: DailyChallengesState;
}

const STORAGE_KEY = 'strikevector_daily_challenges_v1';
const SLOT_SYMBOLS = ['7', '⚡', '★', '💎', '🔥', '👑'] as const;

interface ChallengeTemplate {
  key: string;
  title: string;
  description: (target: number) => string;
  metric: DailyChallengeMetric;
  targets: [number, number, number];
  basePoints: [number, number, number];
}

const CHALLENGE_POOL: ChallengeTemplate[] = [
  {
    key: 'slayer',
    title: 'Vector Reaper',
    description: (t) => `Defeat ${t} enemies across any game mode today.`,
    metric: 'kills',
    targets: [25, 45, 75],
    basePoints: [120, 180, 260],
  },
  {
    key: 'boss_hunter',
    title: 'Headliner Bounty',
    description: (t) => `Take down ${t} stage or creator bosses today.`,
    metric: 'boss_kills',
    targets: [1, 2, 3],
    basePoints: [160, 240, 340],
  },
  {
    key: 'combo_king',
    title: 'Chain Overclock',
    description: (t) => `Reach a ${t}x hit combo chain in a single run.`,
    metric: 'max_combo',
    targets: [20, 35, 50],
    basePoints: [130, 200, 290],
  },
  {
    key: 'high_roller',
    title: 'Arcade High Roller',
    description: (t) => `Post at least ${t.toLocaleString()} score in one run.`,
    metric: 'score',
    targets: [12000, 25000, 45000],
    basePoints: [140, 220, 320],
  },
  {
    key: 'survivor',
    title: 'Colosseum Anchor',
    description: (t) => `Reach Wave ${t} in Survival or Co-Op Survival.`,
    metric: 'survival_wave',
    targets: [5, 8, 12],
    basePoints: [150, 230, 340],
  },
  {
    key: 'story_ascend',
    title: 'Realm Breaker',
    description: (t) => `Reach Stage ${t} in Story or Roguelike mode.`,
    metric: 'story_stage',
    targets: [3, 5, 8],
    basePoints: [140, 210, 310],
  },
  {
    key: 'souls_walker',
    title: 'Abyss Challenger',
    description: (t) => `Climb to Floor ${t} in Dark Souls Gauntlet.`,
    metric: 'dark_souls_floor',
    targets: [5, 10, 15],
    basePoints: [170, 260, 380],
  },
  {
    key: 'south_park_kid',
    title: 'Mountain Town Scrapper',
    description: (t) => `Reach Stage ${t} in South Park Mode.`,
    metric: 'south_park_stage',
    targets: [3, 5, 7],
    basePoints: [150, 230, 330],
  },
];

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function generateDailyChallenges(dateKey: string): DailyChallengeItem[] {
  let seed = hashSeed(`strikevector:${dateKey}`);
  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const shuffled = [...CHALLENGE_POOL];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = tmp;
  }

  return shuffled.slice(0, 4).map((tpl, idx) => {
    const tier = idx === 0 ? 0 : idx === 3 ? 2 : Math.floor(nextRand() * 2);
    const target = tpl.targets[tier];
    const basePoints = tpl.basePoints[tier];
    return {
      id: `${dateKey}:${tpl.key}`,
      title: tpl.title,
      description: tpl.description(target),
      metric: tpl.metric,
      target,
      progress: 0,
      basePoints,
      completed: false,
      claimed: false,
    };
  });
}

function rollDateIfNeeded(state: DailyChallengesState, nowKey = getLocalDateKey()): DailyChallengesState {
  if (state.currentDate === nowKey) return state;

  const archivedTotal = state.todayChallenges.reduce(
    (acc, ch) => acc + (ch.claimedPoints ?? 0),
    0,
  );
  const prevEntry: DailyHistoryEntry = {
    date: state.currentDate,
    challenges: state.todayChallenges,
    totalPointsEarned: archivedTotal,
    fullHouseClaimed: state.todayFullHouseClaimed,
  };

  const mergedHistory = [
    prevEntry,
    ...state.history.filter((h) => h.date !== state.currentDate),
  ].slice(0, 60);

  return {
    dailyPoints: state.dailyPoints,
    lifetimePointsEarned: state.lifetimePointsEarned,
    currentDate: nowKey,
    todayChallenges: generateDailyChallenges(nowKey),
    todayFullHouseClaimed: false,
    history: mergedHistory,
  };
}

function saveState(state: DailyChallengesState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadDailyChallengesState(): DailyChallengesState {
  const today = getLocalDateKey();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DailyChallengesState>;
      if (parsed && typeof parsed.currentDate === 'string' && Array.isArray(parsed.todayChallenges)) {
        const base: DailyChallengesState = {
          dailyPoints: Math.max(0, Number(parsed.dailyPoints) || 0),
          lifetimePointsEarned: Math.max(0, Number(parsed.lifetimePointsEarned) || 0),
          currentDate: parsed.currentDate,
          todayChallenges: parsed.todayChallenges,
          todayFullHouseClaimed: Boolean(parsed.todayFullHouseClaimed),
          history: Array.isArray(parsed.history) ? parsed.history : [],
        };
        const rolled = rollDateIfNeeded(base, today);
        if (rolled !== base) {
          saveState(rolled);
        }
        return rolled;
      }
    }
  } catch {
    // Ignore corrupt local state
  }

  const fresh: DailyChallengesState = {
    dailyPoints: 0,
    lifetimePointsEarned: 0,
    currentDate: today,
    todayChallenges: generateDailyChallenges(today),
    todayFullHouseClaimed: false,
    history: [],
  };
  saveState(fresh);
  return fresh;
}

export function getUnclaimedDailyRewardCount(state = loadDailyChallengesState()): number {
  const todayReady = state.todayChallenges.filter((c) => c.completed && !c.claimed).length;
  const fullHouseReady =
    !state.todayFullHouseClaimed &&
    state.todayChallenges.length > 0 &&
    state.todayChallenges.every((c) => c.completed)
      ? 1
      : 0;
  const historyReady = state.history.reduce(
    (sum, day) => sum + day.challenges.filter((c) => c.completed && !c.claimed).length,
    0,
  );
  return todayReady + fullHouseReady + historyReady;
}

export interface DailyProgressUpdate {
  killsDelta?: number;
  bossKillsDelta?: number;
  maxCombo?: number;
  score?: number;
  mode?: GameMode;
  waveOrStage?: number;
}

export function recordDailyCombatStats(update: DailyProgressUpdate): DailyChallengesState {
  const state = loadDailyChallengesState();
  let changed = false;

  const nextChallenges = state.todayChallenges.map((ch) => {
    let nextProg = ch.progress;
    if (ch.metric === 'kills' && update.killsDelta && update.killsDelta > 0) {
      nextProg = Math.min(ch.target, ch.progress + update.killsDelta);
    } else if (ch.metric === 'boss_kills' && update.bossKillsDelta && update.bossKillsDelta > 0) {
      nextProg = Math.min(ch.target, ch.progress + update.bossKillsDelta);
    } else if (ch.metric === 'max_combo' && typeof update.maxCombo === 'number') {
      nextProg = Math.min(ch.target, Math.max(ch.progress, Math.floor(update.maxCombo)));
    } else if (ch.metric === 'score' && typeof update.score === 'number') {
      nextProg = Math.min(ch.target, Math.max(ch.progress, Math.floor(update.score)));
    } else if (
      ch.metric === 'survival_wave' &&
      (update.mode === 'survival' || update.mode === 'coop_survival') &&
      typeof update.waveOrStage === 'number'
    ) {
      nextProg = Math.min(ch.target, Math.max(ch.progress, update.waveOrStage));
    } else if (
      ch.metric === 'story_stage' &&
      (update.mode === 'story' ||
        update.mode === 'coop_story' ||
        update.mode === 'roguelike' ||
        update.mode === 'coop_roguelike' ||
        (update.mode ? isThemedUniverseMode(update.mode) : false)) &&
      typeof update.waveOrStage === 'number'
    ) {
      nextProg = Math.min(ch.target, Math.max(ch.progress, update.waveOrStage));
    } else if (
      ch.metric === 'dark_souls_floor' &&
      update.mode === 'dark_souls' &&
      typeof update.waveOrStage === 'number'
    ) {
      nextProg = Math.min(ch.target, Math.max(ch.progress, update.waveOrStage));
    } else if (
      ch.metric === 'south_park_stage' &&
      update.mode === 'south_park' &&
      typeof update.waveOrStage === 'number'
    ) {
      nextProg = Math.min(ch.target, Math.max(ch.progress, update.waveOrStage));
    }

    const completed = nextProg >= ch.target;
    if (nextProg !== ch.progress || completed !== ch.completed) {
      changed = true;
      return {
        ...ch,
        progress: nextProg,
        completed,
      };
    }
    return ch;
  });

  if (!changed) return state;
  const nextState: DailyChallengesState = {
    ...state,
    todayChallenges: nextChallenges,
  };
  saveState(nextState);
  return nextState;
}

function rollCasinoReels(): {
  reels: [string, string, string];
  multiplier: 1 | 1.5 | 2 | 3;
  tierLabel: string;
} {
  const r = Math.random();
  if (r < 0.14) {
    return {
      reels: ['7', '7', '7'],
      multiplier: 3,
      tierLabel: 'TRIPLE 777 JACKPOT (3x)!',
    };
  }
  if (r < 0.36) {
    const sym = SLOT_SYMBOLS[1 + Math.floor(Math.random() * 4)];
    return {
      reels: [sym, sym, sym],
      multiplier: 2,
      tierLabel: 'MEGA MATCH BONUS (2x)!',
    };
  }
  if (r < 0.68) {
    const sym = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
    const other = SLOT_SYMBOLS.find((s) => s !== sym) ?? '⚡';
    return {
      reels: [sym, sym, other],
      multiplier: 1.5,
      tierLabel: 'DOUBLE PAIR BOOST (1.5x)!',
    };
  }
  const s1 = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
  const s2 = SLOT_SYMBOLS.find((s) => s !== s1) ?? '⚡';
  const s3 = SLOT_SYMBOLS.find((s) => s !== s1 && s !== s2) ?? '★';
  return {
    reels: [s1, s2, s3],
    multiplier: 1,
    tierLabel: 'DAILY PAYOUT (1x)',
  };
}

export function claimDailyChallenge(
  dateKey: string,
  challengeId: string,
): SlotClaimOutcome | null {
  const state = loadDailyChallengesState();
  const spin = rollCasinoReels();

  if (dateKey === state.currentDate) {
    const target = state.todayChallenges.find((c) => c.id === challengeId);
    if (!target || !target.completed || target.claimed) return null;
    const awardedPoints = Math.round(target.basePoints * spin.multiplier);
    const nextChallenges = state.todayChallenges.map((c) =>
      c.id === challengeId
        ? {
            ...c,
            claimed: true,
            claimedPoints: awardedPoints,
            claimedMultiplier: spin.multiplier,
            claimedReels: spin.reels,
          }
        : c,
    );
    const nextState: DailyChallengesState = {
      ...state,
      dailyPoints: state.dailyPoints + awardedPoints,
      lifetimePointsEarned: state.lifetimePointsEarned + awardedPoints,
      todayChallenges: nextChallenges,
    };
    saveState(nextState);
    return { ...spin, awardedPoints, state: nextState };
  }

  const histEntry = state.history.find((h) => h.date === dateKey);
  const target = histEntry?.challenges.find((c) => c.id === challengeId);
  if (!histEntry || !target || !target.completed || target.claimed) return null;

  const awardedPoints = Math.round(target.basePoints * spin.multiplier);
  const nextHistory = state.history.map((h) => {
    if (h.date !== dateKey) return h;
    return {
      ...h,
      totalPointsEarned: h.totalPointsEarned + awardedPoints,
      challenges: h.challenges.map((c) =>
        c.id === challengeId
          ? {
              ...c,
              claimed: true,
              claimedPoints: awardedPoints,
              claimedMultiplier: spin.multiplier,
              claimedReels: spin.reels,
            }
          : c,
      ),
    };
  });

  const nextState: DailyChallengesState = {
    ...state,
    dailyPoints: state.dailyPoints + awardedPoints,
    lifetimePointsEarned: state.lifetimePointsEarned + awardedPoints,
    history: nextHistory,
  };
  saveState(nextState);
  return { ...spin, awardedPoints, state: nextState };
}

export function spinDailyFullHouseBonus(): SlotClaimOutcome | null {
  const state = loadDailyChallengesState();
  if (
    state.todayFullHouseClaimed ||
    state.todayChallenges.length === 0 ||
    !state.todayChallenges.every((c) => c.completed)
  ) {
    return null;
  }

  const spin = rollCasinoReels();
  const baseJackpot = 350;
  const awardedPoints = Math.round(baseJackpot * spin.multiplier);
  const nextState: DailyChallengesState = {
    ...state,
    dailyPoints: state.dailyPoints + awardedPoints,
    lifetimePointsEarned: state.lifetimePointsEarned + awardedPoints,
    todayFullHouseClaimed: true,
  };
  saveState(nextState);
  return {
    ...spin,
    tierLabel: `FULL HOUSE · ${spin.tierLabel}`,
    awardedPoints,
    state: nextState,
  };
}
