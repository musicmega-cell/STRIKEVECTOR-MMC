import type { RunSummary } from '../game/types';

export type LeaderboardCategory =
  | 'survival_time'
  | 'survival_kills'
  | 'story_stage'
  | 'roguelike_stage'
  | 'lifetime_kills'
  | 'highest_combo';

export const VALID_LEADERBOARD_CATEGORIES: LeaderboardCategory[] = [
  'survival_time',
  'survival_kills',
  'story_stage',
  'roguelike_stage',
  'lifetime_kills',
  'highest_combo',
];

export type SubmittableMode =
  | 'survival'
  | 'story'
  | 'roguelike'
  | 'coop_survival'
  | 'coop_story'
  | 'coop_roguelike';

export const SUBMISSIBLE_MODES = new Set<SubmittableMode>([
  'survival',
  'story',
  'roguelike',
  'coop_survival',
  'coop_story',
  'coop_roguelike',
]);

export type RunCollectionName = 'survivalRuns' | 'storyRuns' | 'roguelikeRuns';

export const NICKNAME_PATTERN = /^[a-zA-Z0-9 _-]+$/;
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const NICKNAME_MIN_LENGTH = 2;
export const NICKNAME_MAX_LENGTH = 20;

export interface ValidatedRunSubmission {
  mode: SubmittableMode;
  score: number;
  kills: number;
  maxCombo: number;
  elapsedSeconds: number;
  waveOrStage: number;
  level: number;
  finalDamage: number;
  finalMaxHp: number;
  finalArmorPct: number;
}

export interface PlayerProfile {
  uid: string;
  nickname: string;
  lifetimeKills: number;
  bestCombo: number;
  survivalBestTime: number;
  survivalBestKills: number;
  survivalBestWave: number;
  storyBestStage: number;
  roguelikeBestStage: number;
  roguelikeBestLevel: number;
}

export interface PublicLeaderboardEntry {
  rank: number;
  nickname: string;
  mode: string;
  score: number;
  kills: number;
  maxCombo: number;
  elapsedSeconds: number;
  waveOrStage: number;
  level: number;
  createdAt: string;
}

export function sanitizeNickname(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (cleaned.length < NICKNAME_MIN_LENGTH || cleaned.length > NICKNAME_MAX_LENGTH) {
    return null;
  }
  if (!NICKNAME_PATTERN.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function defaultNicknameFromUser(email?: string | null, displayName?: string | null): string {
  const raw = (displayName || (email ? email.split('@')[0] : '') || 'VectorFighter')
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, NICKNAME_MAX_LENGTH);
  return raw.length >= NICKNAME_MIN_LENGTH ? raw : 'VectorFighter';
}

function toFiniteInt(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.round(value);
}

export function validateRunSubmission(
  payload: unknown,
): { ok: true; data: ValidatedRunSubmission } | { ok: false; error: string } {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, error: 'Invalid run payload.' };
  }

  const body = payload as Record<string, unknown>;
  const mode = body.mode;
  if (typeof mode !== 'string' || !SUBMISSIBLE_MODES.has(mode as SubmittableMode)) {
    return { ok: false, error: 'Unsupported mode for global leaderboard submission.' };
  }

  const score = toFiniteInt(body.score);
  const kills = toFiniteInt(body.kills);
  const maxCombo = toFiniteInt(body.maxCombo);
  const elapsedSeconds = toFiniteInt(body.elapsedSeconds);
  const waveOrStage = toFiniteInt(body.waveOrStage);
  const level = toFiniteInt(body.finalLevel ?? body.level ?? 1);
  const finalDamage = toFiniteInt(body.finalDamage);
  const finalMaxHp = toFiniteInt(body.finalMaxHp);
  const finalArmorPct = toFiniteInt(body.finalArmorPct);

  if (
    score === null ||
    kills === null ||
    maxCombo === null ||
    elapsedSeconds === null ||
    waveOrStage === null ||
    level === null ||
    finalDamage === null ||
    finalMaxHp === null ||
    finalArmorPct === null
  ) {
    return { ok: false, error: 'Missing or non-numeric run telemetry fields.' };
  }

  if (
    score < 0 ||
    score > 50_000_000 ||
    kills < 0 ||
    kills > 50_000 ||
    maxCombo < 0 ||
    maxCombo > 10_000 ||
    elapsedSeconds < 1 ||
    elapsedSeconds > 86_400 ||
    waveOrStage < 1 ||
    waveOrStage > 2_000 ||
    level < 1 ||
    level > 500 ||
    finalDamage < 1 ||
    finalDamage > 50_000 ||
    finalMaxHp < 50 ||
    finalMaxHp > 200_000 ||
    finalArmorPct < 0 ||
    finalArmorPct > 95
  ) {
    return { ok: false, error: 'Run values are outside valid bounds.' };
  }

  if (kills > elapsedSeconds * 8 + 12) {
    return { ok: false, error: 'Run rejected: kill rate exceeds plausible combat limits.' };
  }

  if (score > kills * 18_000 + waveOrStage * 6_000 + 2_500) {
    return { ok: false, error: 'Run rejected: score exceeds plausible combat scaling.' };
  }

  if (maxCombo > kills * 45 + 60) {
    return { ok: false, error: 'Run rejected: combo count inconsistent with enemies defeated.' };
  }

  if (waveOrStage > Math.max(3, Math.ceil(elapsedSeconds / 3) + 3)) {
    return { ok: false, error: 'Run rejected: stage progression exceeds plausible clear speed.' };
  }

  return {
    ok: true,
    data: {
      mode: mode as SubmittableMode,
      score,
      kills,
      maxCombo,
      elapsedSeconds,
      waveOrStage,
      level,
      finalDamage,
      finalMaxHp,
      finalArmorPct,
    },
  };
}

export function getRunCollectionForMode(mode: SubmittableMode): RunCollectionName {
  if (mode === 'survival' || mode === 'coop_survival') return 'survivalRuns';
  if (mode === 'story' || mode === 'coop_story') return 'storyRuns';
  return 'roguelikeRuns';
}

export function computeNextPlayerStats(
  current: PlayerProfile | null,
  uid: string,
  nickname: string,
  run: ValidatedRunSubmission,
): PlayerProfile {
  const base: PlayerProfile = current ?? {
    uid,
    nickname,
    lifetimeKills: 0,
    bestCombo: 0,
    survivalBestTime: 0,
    survivalBestKills: 0,
    survivalBestWave: 0,
    storyBestStage: 0,
    roguelikeBestStage: 0,
    roguelikeBestLevel: 0,
  };

  const isSurvival = run.mode === 'survival' || run.mode === 'coop_survival';
  const isStory = run.mode === 'story' || run.mode === 'coop_story';
  const isRoguelike = run.mode === 'roguelike' || run.mode === 'coop_roguelike';

  return {
    uid,
    nickname: base.nickname,
    lifetimeKills: Math.min(100_000_000, base.lifetimeKills + run.kills),
    bestCombo: Math.max(base.bestCombo, run.maxCombo),
    survivalBestTime: isSurvival
      ? Math.max(base.survivalBestTime, run.elapsedSeconds)
      : base.survivalBestTime,
    survivalBestKills: isSurvival
      ? Math.max(base.survivalBestKills, run.kills)
      : base.survivalBestKills,
    survivalBestWave: isSurvival
      ? Math.max(base.survivalBestWave, run.waveOrStage)
      : base.survivalBestWave,
    storyBestStage: isStory
      ? Math.max(base.storyBestStage, run.waveOrStage)
      : base.storyBestStage,
    roguelikeBestStage: isRoguelike
      ? Math.max(base.roguelikeBestStage, run.waveOrStage)
      : base.roguelikeBestStage,
    roguelikeBestLevel: isRoguelike
      ? Math.max(base.roguelikeBestLevel, run.level)
      : base.roguelikeBestLevel,
  };
}

export function sortLeaderboardEntries(
  category: LeaderboardCategory,
  rows: Omit<PublicLeaderboardEntry, 'rank'>[],
  limit = 25,
): PublicLeaderboardEntry[] {
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
  const sorted = [...rows];

  if (category === 'survival_time') {
    sorted.sort((a, b) => b.elapsedSeconds - a.elapsedSeconds || b.score - a.score);
  } else if (category === 'survival_kills') {
    sorted.sort((a, b) => b.kills - a.kills || b.score - a.score);
  } else if (category === 'story_stage') {
    sorted.sort((a, b) => b.waveOrStage - a.waveOrStage || b.score - a.score);
  } else if (category === 'roguelike_stage') {
    sorted.sort(
      (a, b) => b.waveOrStage - a.waveOrStage || b.level - a.level || b.score - a.score,
    );
  } else if (category === 'lifetime_kills') {
    sorted.sort((a, b) => b.kills - a.kills || b.maxCombo - a.maxCombo);
  } else {
    sorted.sort((a, b) => b.maxCombo - a.maxCombo || b.kills - a.kills);
  }

  return sorted.slice(0, safeLimit).map((row, index) => ({
    ...row,
    rank: index + 1,
  }));
}

export function buildRunPayloadFromSummary(
  summary: Pick<
    RunSummary,
    | 'mode'
    | 'score'
    | 'kills'
    | 'maxCombo'
    | 'elapsedSeconds'
    | 'waveOrStage'
    | 'finalLevel'
    | 'finalDamage'
    | 'finalMaxHp'
    | 'finalArmorPct'
  >,
) {
  return {
    mode: summary.mode,
    score: summary.score,
    kills: summary.kills,
    maxCombo: summary.maxCombo,
    elapsedSeconds: Math.max(1, Math.round(summary.elapsedSeconds)),
    waveOrStage: summary.waveOrStage,
    finalLevel: summary.finalLevel ?? 1,
    finalDamage: summary.finalDamage,
    finalMaxHp: summary.finalMaxHp,
    finalArmorPct: summary.finalArmorPct,
  };
}
