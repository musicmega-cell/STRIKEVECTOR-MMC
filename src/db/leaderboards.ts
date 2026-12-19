import { desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { leaderboardRuns, users } from './schema.ts';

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

const SUBMISSIBLE_MODES = new Set<SubmittableMode>([
  'survival',
  'story',
  'roguelike',
  'coop_survival',
  'coop_story',
  'coop_roguelike',
]);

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

export interface PlayerProfileDto {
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
  if (cleaned.length < 2 || cleaned.length > 20) return null;
  if (!/^[a-zA-Z0-9 _-]+$/.test(cleaned)) return null;
  return cleaned;
}

function defaultNicknameFromUser(email: string, displayName?: string): string {
  const candidate = (displayName || email.split('@')[0] || 'VectorFighter')
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 20);
  return candidate.length >= 2 ? candidate : 'VectorFighter';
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

  // Server-side anti-cheat plausibility checks against elapsed fight time and kills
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

function mapUserToProfileDto(row: typeof users.$inferSelect): PlayerProfileDto {
  return {
    uid: row.uid,
    nickname: row.nickname,
    lifetimeKills: row.lifetimeKills,
    bestCombo: row.bestCombo,
    survivalBestTime: row.survivalBestTime,
    survivalBestKills: row.survivalBestKills,
    survivalBestWave: row.survivalBestWave,
    storyBestStage: row.storyBestStage,
    roguelikeBestStage: row.roguelikeBestStage,
    roguelikeBestLevel: row.roguelikeBestLevel,
  };
}

export async function upsertPlayerProfile(
  uid: string,
  email: string,
  displayName?: string,
): Promise<PlayerProfileDto> {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      const current = existing[0];
      if (email && current.email !== email) {
        const [updated] = await db
          .update(users)
          .set({ email, updatedAt: new Date() })
          .where(eq(users.id, current.id))
          .returning();
        return mapUserToProfileDto(updated);
      }
      return mapUserToProfileDto(current);
    }

    const nickname = defaultNicknameFromUser(email, displayName);
    const [inserted] = await db
      .insert(users)
      .values({
        uid,
        email: email || `${uid}@firebase.local`,
        nickname,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { updatedAt: new Date() },
      })
      .returning();

    return mapUserToProfileDto(inserted);
  } catch (err) {
    console.error('Failed to upsert player profile:', err);
    throw new Error('Unable to load player profile.', { cause: err });
  }
}

export async function updateNickname(
  uid: string,
  email: string,
  rawNickname: unknown,
  displayName?: string,
): Promise<{ ok: true; profile: PlayerProfileDto } | { ok: false; error: string }> {
  const nickname = sanitizeNickname(rawNickname);
  if (!nickname) {
    return {
      ok: false,
      error: 'Callsign must be 2–20 characters (letters, numbers, spaces, hyphens, or underscores).',
    };
  }

  try {
    const ensured = await upsertPlayerProfile(uid, email, displayName);
    const updatedProfile = await db.transaction(async (tx) => {
      const [updatedUser] = await tx
        .update(users)
        .set({ nickname, updatedAt: new Date() })
        .where(eq(users.uid, ensured.uid))
        .returning();

      await tx
        .update(leaderboardRuns)
        .set({ nickname })
        .where(eq(leaderboardRuns.userId, updatedUser.id));

      return mapUserToProfileDto(updatedUser);
    });

    return { ok: true, profile: updatedProfile };
  } catch (err) {
    console.error('Failed to update nickname:', err);
    throw new Error('Unable to update callsign.', { cause: err });
  }
}

export async function submitVerifiedRun(
  uid: string,
  email: string,
  displayName: string | undefined,
  run: ValidatedRunSubmission,
): Promise<{ runId: number; profile: PlayerProfileDto }> {
  try {
    await upsertPlayerProfile(uid, email, displayName);

    return await db.transaction(async (tx) => {
      const [userRow] = await tx.select().from(users).where(eq(users.uid, uid)).limit(1);
      if (!userRow) {
        throw new Error('Player profile missing during run submission.');
      }

      const [insertedRun] = await tx
        .insert(leaderboardRuns)
        .values({
          userId: userRow.id,
          nickname: userRow.nickname,
          mode: run.mode,
          score: run.score,
          kills: run.kills,
          maxCombo: run.maxCombo,
          elapsedSeconds: run.elapsedSeconds,
          waveOrStage: run.waveOrStage,
          level: run.level,
          finalDamage: run.finalDamage,
          finalMaxHp: run.finalMaxHp,
          finalArmorPct: run.finalArmorPct,
          verified: true,
        })
        .returning({ id: leaderboardRuns.id });

      const isSurvival = run.mode === 'survival' || run.mode === 'coop_survival';
      const isStory = run.mode === 'story' || run.mode === 'coop_story';
      const isRoguelike = run.mode === 'roguelike' || run.mode === 'coop_roguelike';

      const [updatedUser] = await tx
        .update(users)
        .set({
          lifetimeKills: sql`${users.lifetimeKills} + ${run.kills}`,
          bestCombo: Math.max(userRow.bestCombo, run.maxCombo),
          survivalBestTime: isSurvival
            ? Math.max(userRow.survivalBestTime, run.elapsedSeconds)
            : userRow.survivalBestTime,
          survivalBestKills: isSurvival
            ? Math.max(userRow.survivalBestKills, run.kills)
            : userRow.survivalBestKills,
          survivalBestWave: isSurvival
            ? Math.max(userRow.survivalBestWave, run.waveOrStage)
            : userRow.survivalBestWave,
          storyBestStage: isStory
            ? Math.max(userRow.storyBestStage, run.waveOrStage)
            : userRow.storyBestStage,
          roguelikeBestStage: isRoguelike
            ? Math.max(userRow.roguelikeBestStage, run.waveOrStage)
            : userRow.roguelikeBestStage,
          roguelikeBestLevel: isRoguelike
            ? Math.max(userRow.roguelikeBestLevel, run.level)
            : userRow.roguelikeBestLevel,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userRow.id))
        .returning();

      return {
        runId: insertedRun.id,
        profile: mapUserToProfileDto(updatedUser),
      };
    });
  } catch (err) {
    console.error('Failed to submit verified run:', err);
    throw new Error('Unable to record run on leaderboard.', { cause: err });
  }
}

export async function getLeaderboard(
  category: LeaderboardCategory,
  limit = 25,
): Promise<PublicLeaderboardEntry[]> {
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));

  try {
    if (category === 'lifetime_kills' || category === 'highest_combo') {
      const orderCol =
        category === 'lifetime_kills' ? desc(users.lifetimeKills) : desc(users.bestCombo);
      const rows = await db
        .select({
          nickname: users.nickname,
          lifetimeKills: users.lifetimeKills,
          bestCombo: users.bestCombo,
          survivalBestWave: users.survivalBestWave,
          storyBestStage: users.storyBestStage,
          roguelikeBestStage: users.roguelikeBestStage,
          updatedAt: users.updatedAt,
        })
        .from(users)
        .orderBy(orderCol, desc(users.updatedAt))
        .limit(safeLimit);

      return rows
        .filter((r) => (category === 'lifetime_kills' ? r.lifetimeKills > 0 : r.bestCombo > 0))
        .map((r, index) => ({
          rank: index + 1,
          nickname: r.nickname,
          mode: 'career',
          score: 0,
          kills: r.lifetimeKills,
          maxCombo: r.bestCombo,
          elapsedSeconds: 0,
          waveOrStage: Math.max(r.survivalBestWave, r.storyBestStage, r.roguelikeBestStage),
          level: 1,
          createdAt: r.updatedAt.toISOString(),
        }));
    }

    if (category === 'survival_time' || category === 'survival_kills') {
      const orderExpr =
        category === 'survival_time'
          ? [desc(leaderboardRuns.elapsedSeconds), desc(leaderboardRuns.score)]
          : [desc(leaderboardRuns.kills), desc(leaderboardRuns.score)];

      const rows = await db
        .select({
          nickname: leaderboardRuns.nickname,
          mode: leaderboardRuns.mode,
          score: leaderboardRuns.score,
          kills: leaderboardRuns.kills,
          maxCombo: leaderboardRuns.maxCombo,
          elapsedSeconds: leaderboardRuns.elapsedSeconds,
          waveOrStage: leaderboardRuns.waveOrStage,
          level: leaderboardRuns.level,
          createdAt: leaderboardRuns.createdAt,
        })
        .from(leaderboardRuns)
        .where(inArray(leaderboardRuns.mode, ['survival', 'coop_survival']))
        .orderBy(...orderExpr)
        .limit(safeLimit);

      return rows.map((r, index) => ({
        rank: index + 1,
        nickname: r.nickname,
        mode: r.mode,
        score: r.score,
        kills: r.kills,
        maxCombo: r.maxCombo,
        elapsedSeconds: r.elapsedSeconds,
        waveOrStage: r.waveOrStage,
        level: r.level,
        createdAt: r.createdAt.toISOString(),
      }));
    }

    if (category === 'story_stage') {
      const rows = await db
        .select({
          nickname: leaderboardRuns.nickname,
          mode: leaderboardRuns.mode,
          score: leaderboardRuns.score,
          kills: leaderboardRuns.kills,
          maxCombo: leaderboardRuns.maxCombo,
          elapsedSeconds: leaderboardRuns.elapsedSeconds,
          waveOrStage: leaderboardRuns.waveOrStage,
          level: leaderboardRuns.level,
          createdAt: leaderboardRuns.createdAt,
        })
        .from(leaderboardRuns)
        .where(inArray(leaderboardRuns.mode, ['story', 'coop_story']))
        .orderBy(desc(leaderboardRuns.waveOrStage), desc(leaderboardRuns.score))
        .limit(safeLimit);

      return rows.map((r, index) => ({
        rank: index + 1,
        nickname: r.nickname,
        mode: r.mode,
        score: r.score,
        kills: r.kills,
        maxCombo: r.maxCombo,
        elapsedSeconds: r.elapsedSeconds,
        waveOrStage: r.waveOrStage,
        level: r.level,
        createdAt: r.createdAt.toISOString(),
      }));
    }

    const rows = await db
      .select({
        nickname: leaderboardRuns.nickname,
        mode: leaderboardRuns.mode,
        score: leaderboardRuns.score,
        kills: leaderboardRuns.kills,
        maxCombo: leaderboardRuns.maxCombo,
        elapsedSeconds: leaderboardRuns.elapsedSeconds,
        waveOrStage: leaderboardRuns.waveOrStage,
        level: leaderboardRuns.level,
        createdAt: leaderboardRuns.createdAt,
      })
      .from(leaderboardRuns)
      .where(inArray(leaderboardRuns.mode, ['roguelike', 'coop_roguelike']))
      .orderBy(
        desc(leaderboardRuns.waveOrStage),
        desc(leaderboardRuns.level),
        desc(leaderboardRuns.score),
      )
      .limit(safeLimit);

    return rows.map((r, index) => ({
      rank: index + 1,
      nickname: r.nickname,
      mode: r.mode,
      score: r.score,
      kills: r.kills,
      maxCombo: r.maxCombo,
      elapsedSeconds: r.elapsedSeconds,
      waveOrStage: r.waveOrStage,
      level: r.level,
      createdAt: r.createdAt.toISOString(),
    }));
  } catch (err) {
    console.error('Failed to query leaderboard:', err);
    throw new Error('Unable to fetch leaderboard entries.', { cause: err });
  }
}
