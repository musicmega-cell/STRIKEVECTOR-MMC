import { authFetch, isFirestoreConfigured } from './firebase';
import {
  fetchFirestoreLeaderboard,
  fetchOrCreateFirestoreProfile,
  saveFirestoreNickname,
  submitRunToFirestore,
} from './firestoreLeaderboard';
import type {
  LeaderboardCategory,
  PlayerProfile,
  PublicLeaderboardEntry,
} from './leaderboardLogic';
import type { RunSummary } from '../game/types';

export type { LeaderboardCategory, PlayerProfile, PublicLeaderboardEntry };

const IS_STATIC_ITCH = import.meta.env.VITE_ITCH_STATIC === 'true';
const EXPLICIT_GLOBAL_LEADERBOARD =
  import.meta.env.VITE_ENABLE_GLOBAL_LEADERBOARD === 'true';

export function isGlobalLeaderboardExplicitlyConfigured(): boolean {
  return !IS_STATIC_ITCH && EXPLICIT_GLOBAL_LEADERBOARD && isFirestoreConfigured();
}

function useFirestoreBackend(): boolean {
  return isGlobalLeaderboardExplicitlyConfigured();
}

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    return data.error || fallback;
  } catch {
    return fallback;
  }
}

export interface LeaderboardResponse {
  entries: PublicLeaderboardEntry[];
  databaseConfigured: boolean;
}

export async function fetchLeaderboardWithStatus(
  category: LeaderboardCategory,
  limit = 25,
): Promise<LeaderboardResponse> {
  if (useFirestoreBackend()) {
    const entries = await fetchFirestoreLeaderboard(category, limit);
    return {
      entries,
      databaseConfigured: true,
    };
  }

  const params = new URLSearchParams({
    category,
    limit: String(limit),
  });
  const res = await fetch(`/api/leaderboards?${params.toString()}`);
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to load leaderboard.'));
  }
  const data = (await res.json()) as {
    entries: PublicLeaderboardEntry[];
    databaseConfigured?: boolean;
  };
  return {
    entries: data.entries ?? [],
    databaseConfigured: Boolean(data.databaseConfigured),
  };
}

export async function fetchLeaderboard(
  category: LeaderboardCategory,
  limit = 25,
): Promise<PublicLeaderboardEntry[]> {
  const data = await fetchLeaderboardWithStatus(category, limit);
  return data.entries;
}

export async function fetchServerHealth(): Promise<{
  ok: boolean;
  databaseConfigured: boolean;
}> {
  if (useFirestoreBackend()) {
    return {
      ok: true,
      databaseConfigured: true,
    };
  }

  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new Error('Server health check failed.');
  }
  const data = (await res.json()) as { ok: boolean; databaseConfigured?: boolean };
  return {
    ok: Boolean(data.ok),
    databaseConfigured: Boolean(data.databaseConfigured),
  };
}

export async function fetchProfile(): Promise<PlayerProfile> {
  if (useFirestoreBackend()) {
    return fetchOrCreateFirestoreProfile();
  }

  const res = await authFetch('/api/profile');
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to load profile.'));
  }
  const data = (await res.json()) as { profile: PlayerProfile };
  return data.profile;
}

export async function saveNickname(nickname: string): Promise<PlayerProfile> {
  if (useFirestoreBackend()) {
    return saveFirestoreNickname(nickname);
  }

  const res = await authFetch('/api/profile/nickname', {
    method: 'PATCH',
    body: JSON.stringify({ nickname }),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to update callsign.'));
  }
  const data = (await res.json()) as { profile: PlayerProfile };
  return data.profile;
}

export async function submitRunToLeaderboard(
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
): Promise<{ runId: number; profile: PlayerProfile }> {
  if (useFirestoreBackend()) {
    return submitRunToFirestore(summary);
  }

  const res = await authFetch('/api/runs', {
    method: 'POST',
    body: JSON.stringify({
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
    }),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to submit run.'));
  }
  return (await res.json()) as { runId: number; profile: PlayerProfile };
}

export interface ShutdownResponse {
  ok: boolean;
  serverStopped: boolean;
  message: string;
}

export async function requestServerShutdown(): Promise<ShutdownResponse> {
  try {
    const res = await fetch('/api/shutdown', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StrikeVector',
      },
      body: JSON.stringify({}),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      serverStopped?: boolean;
      message?: string;
      error?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        serverStopped: false,
        message: data.error || 'Client session shut down cleanly.',
      };
    }
    return {
      ok: Boolean(data.ok),
      serverStopped: Boolean(data.serverStopped),
      message: data.message || 'STRIKEVECTOR server stopped cleanly.',
    };
  } catch {
    return {
      ok: true,
      serverStopped: true,
      message: 'STRIKEVECTOR server connection closed cleanly.',
    };
  }
}
