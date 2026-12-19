import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { RunSummary } from '../game/types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  buildRunPayloadFromSummary,
  computeNextPlayerStats,
  defaultNicknameFromUser,
  getRunCollectionForMode,
  sanitizeNickname,
  sortLeaderboardEntries,
  validateRunSubmission,
  type LeaderboardCategory,
  type PlayerProfile,
  type PublicLeaderboardEntry,
  type RunCollectionName,
} from './leaderboardLogic';

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (value && typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    return (value.toDate() as Date).toISOString();
  }
  return new Date().toISOString();
}

function mapDocToProfile(uid: string, data: Record<string, unknown>): PlayerProfile {
  return {
    uid: typeof data.uid === 'string' ? data.uid : uid,
    nickname: typeof data.nickname === 'string' ? data.nickname : 'VectorFighter',
    lifetimeKills: typeof data.lifetimeKills === 'number' ? data.lifetimeKills : 0,
    bestCombo: typeof data.bestCombo === 'number' ? data.bestCombo : 0,
    survivalBestTime: typeof data.survivalBestTime === 'number' ? data.survivalBestTime : 0,
    survivalBestKills: typeof data.survivalBestKills === 'number' ? data.survivalBestKills : 0,
    survivalBestWave: typeof data.survivalBestWave === 'number' ? data.survivalBestWave : 0,
    storyBestStage: typeof data.storyBestStage === 'number' ? data.storyBestStage : 0,
    roguelikeBestStage: typeof data.roguelikeBestStage === 'number' ? data.roguelikeBestStage : 0,
    roguelikeBestLevel: typeof data.roguelikeBestLevel === 'number' ? data.roguelikeBestLevel : 0,
  };
}

function createSafeRunId(uid: string): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'player';
  const rand = Math.random().toString(36).slice(2, 10);
  return `${safeUid}_${Date.now()}_${rand}`;
}

export async function fetchOrCreateFirestoreProfile(): Promise<PlayerProfile> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required');
  }

  const path = `players/${user.uid}`;
  const playerRef = doc(db, 'players', user.uid);
  let snap;
  try {
    snap = await getDoc(playerRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (snap.exists()) {
    return mapDocToProfile(user.uid, snap.data() as Record<string, unknown>);
  }

  const initialProfile: PlayerProfile = {
    uid: user.uid,
    nickname: defaultNicknameFromUser(user.email, user.displayName),
    lifetimeKills: 0,
    bestCombo: 0,
    survivalBestTime: 0,
    survivalBestKills: 0,
    survivalBestWave: 0,
    storyBestStage: 0,
    roguelikeBestStage: 0,
    roguelikeBestLevel: 0,
  };

  try {
    await setDoc(playerRef, {
      ...initialProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return initialProfile;
}

export async function saveFirestoreNickname(rawNickname: string): Promise<PlayerProfile> {
  const nickname = sanitizeNickname(rawNickname);
  if (!nickname) {
    throw new Error(
      'Callsign must be 2–20 characters (letters, numbers, spaces, hyphens, or underscores).',
    );
  }

  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required');
  }

  const currentProfile = await fetchOrCreateFirestoreProfile();
  const playerRef = doc(db, 'players', user.uid);
  const batch = writeBatch(db);

  batch.update(playerRef, {
    nickname,
    updatedAt: serverTimestamp(),
  });

  const runCollections: RunCollectionName[] = ['survivalRuns', 'storyRuns', 'roguelikeRuns'];
  for (const colName of runCollections) {
    try {
      const q = query(
        collection(db, colName),
        where('uid', '==', user.uid),
        limit(50),
      );
      const runSnaps = await getDocs(q);
      for (const runDoc of runSnaps.docs) {
        batch.update(runDoc.ref, {
          nickname,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName);
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `players/${user.uid}`);
  }

  return {
    ...currentProfile,
    nickname,
  };
}

export async function submitRunToFirestore(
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
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required');
  }

  const validated = validateRunSubmission(buildRunPayloadFromSummary(summary));
  if (!validated.ok) {
    throw new Error(validated.error);
  }
  const run = validated.data;

  const playerPath = `players/${user.uid}`;
  const playerRef = doc(db, 'players', user.uid);
  let playerSnap;
  try {
    playerSnap = await getDoc(playerRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, playerPath);
  }

  const existingProfile = playerSnap.exists()
    ? mapDocToProfile(user.uid, playerSnap.data() as Record<string, unknown>)
    : null;
  const fallbackNickname = defaultNicknameFromUser(user.email, user.displayName);
  const nextProfile = computeNextPlayerStats(existingProfile, user.uid, fallbackNickname, run);

  const runCollection = getRunCollectionForMode(run.mode);
  const runDocId = createSafeRunId(user.uid);
  const runRef = doc(db, runCollection, runDocId);

  const batch = writeBatch(db);
  if (existingProfile) {
    batch.update(playerRef, {
      lifetimeKills: nextProfile.lifetimeKills,
      bestCombo: nextProfile.bestCombo,
      survivalBestTime: nextProfile.survivalBestTime,
      survivalBestKills: nextProfile.survivalBestKills,
      survivalBestWave: nextProfile.survivalBestWave,
      storyBestStage: nextProfile.storyBestStage,
      roguelikeBestStage: nextProfile.roguelikeBestStage,
      roguelikeBestLevel: nextProfile.roguelikeBestLevel,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(playerRef, {
      ...nextProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(runRef, {
    uid: user.uid,
    nickname: nextProfile.nickname,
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${runCollection}/${runDocId}`);
  }

  return {
    runId: Date.now(),
    profile: nextProfile,
  };
}

export async function fetchFirestoreLeaderboard(
  category: LeaderboardCategory,
  limitCount = 25,
): Promise<PublicLeaderboardEntry[]> {
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limitCount)));

  if (category === 'lifetime_kills' || category === 'highest_combo') {
    const orderField = category === 'lifetime_kills' ? 'lifetimeKills' : 'bestCombo';
    const q = query(
      collection(db, 'players'),
      orderBy(orderField, 'desc'),
      limit(safeLimit),
    );
    let snap;
    try {
      snap = await getDocs(q);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'players');
    }

    const rows = snap.docs
      .map((docSnap) => docSnap.data() as Record<string, unknown>)
      .filter((d) =>
        category === 'lifetime_kills'
          ? Number(d.lifetimeKills ?? 0) > 0
          : Number(d.bestCombo ?? 0) > 0,
      )
      .map((d) => ({
        nickname: typeof d.nickname === 'string' ? d.nickname : 'VectorFighter',
        mode: 'career',
        score: 0,
        kills: Number(d.lifetimeKills ?? 0),
        maxCombo: Number(d.bestCombo ?? 0),
        elapsedSeconds: 0,
        waveOrStage: Math.max(
          Number(d.survivalBestWave ?? 0),
          Number(d.storyBestStage ?? 0),
          Number(d.roguelikeBestStage ?? 0),
        ),
        level: 1,
        createdAt: timestampToIso(d.updatedAt),
      }));

    return sortLeaderboardEntries(category, rows, safeLimit);
  }

  const collectionName: RunCollectionName =
    category === 'survival_time' || category === 'survival_kills'
      ? 'survivalRuns'
      : category === 'story_stage'
        ? 'storyRuns'
        : 'roguelikeRuns';

  const orderField =
    category === 'survival_time'
      ? 'elapsedSeconds'
      : category === 'survival_kills'
        ? 'kills'
        : 'waveOrStage';

  const fetchLimit = Math.min(50, Math.max(safeLimit, 50));
  const q = query(
    collection(db, collectionName),
    orderBy(orderField, 'desc'),
    limit(fetchLimit),
  );

  let snap;
  try {
    snap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }

  const rows = snap.docs.map((docSnap) => {
    const d = docSnap.data() as Record<string, unknown>;
    return {
      nickname: typeof d.nickname === 'string' ? d.nickname : 'VectorFighter',
      mode: typeof d.mode === 'string' ? d.mode : 'survival',
      score: Number(d.score ?? 0),
      kills: Number(d.kills ?? 0),
      maxCombo: Number(d.maxCombo ?? 0),
      elapsedSeconds: Number(d.elapsedSeconds ?? 0),
      waveOrStage: Number(d.waveOrStage ?? 1),
      level: Number(d.level ?? 1),
      createdAt: timestampToIso(d.createdAt),
    };
  });

  return sortLeaderboardEntries(category, rows, safeLimit);
}
