import {
  DEFAULT_DARK_SOULS_CONTROLS,
  type DarkSoulsControlsConfig,
  type DifficultyId,
} from './difficulty';
import type { InputSourceId } from './gamepad';
import { isValidMusicPreference } from './musicCatalog';
import { isThemedUniverseMode } from './themedUniverses';
import type {
  FighterColorId,
  LocalRecords,
  LocalRunEntry,
  MegaSonicHeroId,
  MusicPreference,
  RunSummary,
  SouthParkBoyId,
  ThemedUniverseId,
} from './types';
import type {
  MeleeWeaponId,
  RangedWeaponId,
  SouthParkMeleeId,
  SouthParkRangedId,
} from './weapons';

const STORAGE_KEY = 'strikevector_records_v1';
const LOCAL_RUNS_KEY = 'strikevector_local_runs_v1';
const MAX_LOCAL_RUNS = 100;

const DEFAULT_PLAYER_COLORS: FighterColorId[] = ['cyan', 'red', 'green', 'yellow'];
const DEFAULT_PLAYER_INPUTS: InputSourceId[] = ['keyboard_p1', 'keyboard_p2', 'gamepad:1', 'gamepad:2'];
const DEFAULT_MELEE_WEAPONS: MeleeWeaponId[] = ['sword', 'staff', 'umbrella', 'dual_daggers'];
const DEFAULT_RANGED_WEAPONS: RangedWeaponId[] = ['dual_handguns', 'machine_gun', 'fast_shotgun', 'dual_handguns'];

const DEFAULT_RECORDS: LocalRecords = {
  survivalBestTime: 0,
  survivalBestKills: 0,
  survivalBestWave: 0,
  survivalBestScore: 0,
  storyBestStage: 0,
  storyBestKills: 0,
  storyBestScore: 0,
  roguelikeBestStage: 0,
  roguelikeBestLevel: 0,
  roguelikeBestScore: 0,
  darkSoulsBestFloor: 0,
  darkSoulsBestScore: 0,
  darkSoulsClears: 0,
  southParkBestStage: 0,
  southParkBestKills: 0,
  southParkBestScore: 0,
  themedBestStages: {},
  themedBestScores: {},
  themedBestKills: {},
  themedHeroSelections: {},
  vampireSurvivorsBestTime: 0,
  vampireSurvivorsBestKills: 0,
  vampireSurvivorsBestLevel: 0,
  megaSonicHero: 'mega',
  megaSonicBestStage: 0,
  megaSonicBestLevel: 0,
  megaSonicBestScore: 0,
  megaSonicBestKills: 0,
  megaSonicFastestClearSec: 0,
  megaSonicFastestRunSec: 0,
  bestCombo: 0,
  lifetimeKills: 0,
  muted: false,
  reducedFlashing: false,
  difficulty: 'easy',
  darkSoulsControls: { ...DEFAULT_DARK_SOULS_CONTROLS },
  southParkBoy: 'stan',
  southParkMelee: 'sp_sword_truths',
  southParkRanged: 'sp_boomstick',
  southParkAutoLoadout: true,
  musicPreference: 'arcade',
  musicTrackIndex: 0,
  p1Color: 'cyan',
  p2Color: 'red',
  playerColors: [...DEFAULT_PLAYER_COLORS],
  playerInputs: [...DEFAULT_PLAYER_INPUTS],
  playerMeleeWeapons: [...DEFAULT_MELEE_WEAPONS],
  playerRangedWeapons: [...DEFAULT_RANGED_WEAPONS],
};

export function loadRecords(): LocalRecords {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_RECORDS };
    const parsed = JSON.parse(raw) as Partial<LocalRecords>;
    const playerColors = Array.isArray(parsed.playerColors) && parsed.playerColors.length >= 4
      ? parsed.playerColors.slice(0, 4)
      : [
          parsed.p1Color ?? 'cyan',
          parsed.p2Color && parsed.p2Color !== parsed.p1Color ? parsed.p2Color : 'red',
          'green' as FighterColorId,
          'yellow' as FighterColorId,
        ];
    const playerInputs = Array.isArray(parsed.playerInputs) && parsed.playerInputs.length >= 4
      ? parsed.playerInputs.slice(0, 4)
      : [...DEFAULT_PLAYER_INPUTS];
    const playerMeleeWeapons =
      Array.isArray(parsed.playerMeleeWeapons) && parsed.playerMeleeWeapons.length >= 4
        ? parsed.playerMeleeWeapons.slice(0, 4)
        : [...DEFAULT_MELEE_WEAPONS];
    const playerRangedWeapons =
      Array.isArray(parsed.playerRangedWeapons) && parsed.playerRangedWeapons.length >= 4
        ? parsed.playerRangedWeapons.slice(0, 4)
        : [...DEFAULT_RANGED_WEAPONS];
    return {
      ...DEFAULT_RECORDS,
      ...parsed,
      musicPreference:
        typeof parsed.musicPreference === 'string' && isValidMusicPreference(parsed.musicPreference)
          ? parsed.musicPreference
          : DEFAULT_RECORDS.musicPreference,
      darkSoulsControls: {
        ...DEFAULT_DARK_SOULS_CONTROLS,
        ...(parsed.darkSoulsControls ?? {}),
      },
      themedBestStages: { ...(parsed.themedBestStages ?? {}) },
      themedBestScores: { ...(parsed.themedBestScores ?? {}) },
      themedBestKills: { ...(parsed.themedBestKills ?? {}) },
      themedHeroSelections: { ...(parsed.themedHeroSelections ?? {}) },
      playerColors,
      playerInputs,
      playerMeleeWeapons,
      playerRangedWeapons,
    };
  } catch {
    return { ...DEFAULT_RECORDS };
  }
}

export function saveRecords(records: LocalRecords): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

export function commitRunRecords(
  summary: Omit<RunSummary, 'isNewBestScore' | 'isNewBestProgress'>,
): {
  records: LocalRecords;
  isNewBestScore: boolean;
  isNewBestProgress: boolean;
} {
  const prev = loadRecords();
  let isNewBestScore = false;
  let isNewBestProgress = false;

  const next: LocalRecords = {
    ...prev,
    lifetimeKills: prev.lifetimeKills + summary.kills,
    bestCombo: Math.max(prev.bestCombo, summary.maxCombo),
  };

  if (summary.mode === 'survival' || summary.mode === 'coop_survival') {
    if (summary.score > prev.survivalBestScore) {
      next.survivalBestScore = summary.score;
      isNewBestScore = true;
    }
    if (summary.waveOrStage > prev.survivalBestWave) {
      next.survivalBestWave = summary.waveOrStage;
      isNewBestProgress = true;
    }
    next.survivalBestKills = Math.max(prev.survivalBestKills, summary.kills);
    next.survivalBestTime = Math.max(prev.survivalBestTime, summary.elapsedSeconds);
  } else if (summary.mode === 'roguelike' || summary.mode === 'coop_roguelike') {
    if (summary.score > prev.roguelikeBestScore) {
      next.roguelikeBestScore = summary.score;
      isNewBestScore = true;
    }
    if (summary.waveOrStage > prev.roguelikeBestStage) {
      next.roguelikeBestStage = summary.waveOrStage;
      isNewBestProgress = true;
    }
    next.roguelikeBestLevel = Math.max(prev.roguelikeBestLevel, summary.finalLevel ?? 1);
  } else if (summary.mode === 'story' || summary.mode === 'coop_story') {
    if (summary.score > prev.storyBestScore) {
      next.storyBestScore = summary.score;
      isNewBestScore = true;
    }
    if (summary.waveOrStage > prev.storyBestStage) {
      next.storyBestStage = summary.waveOrStage;
      isNewBestProgress = true;
    }
    next.storyBestKills = Math.max(prev.storyBestKills, summary.kills);
  } else if (summary.mode === 'dark_souls') {
    if (summary.score > prev.darkSoulsBestScore) {
      next.darkSoulsBestScore = summary.score;
      isNewBestScore = true;
    }
    if (summary.waveOrStage > prev.darkSoulsBestFloor) {
      next.darkSoulsBestFloor = summary.waveOrStage;
      isNewBestProgress = true;
    }
    if (summary.victory) {
      next.darkSoulsClears = (prev.darkSoulsClears ?? 0) + 1;
    }
  } else if (summary.mode === 'south_park') {
    if (summary.score > prev.southParkBestScore) {
      next.southParkBestScore = summary.score;
      isNewBestScore = true;
    }
    if (summary.waveOrStage > prev.southParkBestStage) {
      next.southParkBestStage = summary.waveOrStage;
      isNewBestProgress = true;
    }
    next.southParkBestKills = Math.max(prev.southParkBestKills ?? 0, summary.kills);
  } else if (isThemedUniverseMode(summary.mode)) {
    const uId = summary.mode;
    const prevBestScore = prev.themedBestScores?.[uId] ?? 0;
    const prevBestStage = prev.themedBestStages?.[uId] ?? 0;
    const prevBestKills = prev.themedBestKills?.[uId] ?? 0;
    next.themedBestScores = { ...(prev.themedBestScores ?? {}) };
    next.themedBestStages = { ...(prev.themedBestStages ?? {}) };
    next.themedBestKills = { ...(prev.themedBestKills ?? {}) };
    if (summary.score > prevBestScore) {
      next.themedBestScores[uId] = summary.score;
      isNewBestScore = true;
    }
    if (summary.waveOrStage > prevBestStage) {
      next.themedBestStages[uId] = summary.waveOrStage;
      isNewBestProgress = true;
    }
    next.themedBestKills[uId] = Math.max(prevBestKills, summary.kills);
  } else if (summary.mode === 'vampire_survivors') {
    if (summary.elapsedSeconds > (prev.vampireSurvivorsBestTime ?? 0)) {
      next.vampireSurvivorsBestTime = summary.elapsedSeconds;
      isNewBestProgress = true;
    }
    if (summary.kills > (prev.vampireSurvivorsBestKills ?? 0)) {
      next.vampireSurvivorsBestKills = summary.kills;
      isNewBestScore = true;
    }
    next.vampireSurvivorsBestLevel = Math.max(
      prev.vampireSurvivorsBestLevel ?? 0,
      summary.finalLevel ?? 1,
    );
  } else if (summary.mode === 'mega_sonic') {
    if (summary.score > (prev.megaSonicBestScore ?? 0)) {
      next.megaSonicBestScore = summary.score;
      isNewBestScore = true;
    }
    if (summary.waveOrStage > (prev.megaSonicBestStage ?? 0)) {
      next.megaSonicBestStage = summary.waveOrStage;
      isNewBestProgress = true;
    }
    next.megaSonicBestLevel = Math.max(
      prev.megaSonicBestLevel ?? 0,
      summary.finalLevel ?? 1,
    );
    next.megaSonicBestKills = Math.max(prev.megaSonicBestKills ?? 0, summary.kills);
    const runSec = summary.runTimeSec ?? summary.elapsedSeconds;
    if (summary.victory && runSec > 0) {
      const prevBestRun = prev.megaSonicFastestRunSec ?? 0;
      next.megaSonicFastestRunSec =
        prevBestRun <= 0 ? runSec : Math.min(prevBestRun, runSec);
    }
  }

  saveRecords(next);
  return { records: next, isNewBestScore, isNewBestProgress };
}

export function setMutedPreference(muted: boolean): LocalRecords {
  const records = loadRecords();
  records.muted = muted;
  saveRecords(records);
  return records;
}

export function setReducedFlashingPreference(reducedFlashing: boolean): LocalRecords {
  const records = loadRecords();
  records.reducedFlashing = reducedFlashing;
  saveRecords(records);
  return records;
}

export function setDifficultyPreference(difficulty: DifficultyId): LocalRecords {
  const records = loadRecords();
  records.difficulty = difficulty;
  saveRecords(records);
  return records;
}

export function setDarkSoulsControlsPreference(controls: DarkSoulsControlsConfig): LocalRecords {
  const records = loadRecords();
  records.darkSoulsControls = { ...controls };
  saveRecords(records);
  return records;
}

export function setSouthParkBoyPreference(boy: SouthParkBoyId): LocalRecords {
  const records = loadRecords();
  records.southParkBoy = boy;
  saveRecords(records);
  return records;
}

export function setSouthParkWeaponsPreference(
  melee: SouthParkMeleeId,
  ranged: SouthParkRangedId,
): LocalRecords {
  const records = loadRecords();
  records.southParkMelee = melee;
  records.southParkRanged = ranged;
  saveRecords(records);
  return records;
}

export function setMegaSonicHeroPreference(hero: MegaSonicHeroId): LocalRecords {
  const records = loadRecords();
  records.megaSonicHero = hero;
  saveRecords(records);
  return records;
}

export function recordMegaSonicFastestStage(stageSeconds: number): LocalRecords {
  const records = loadRecords();
  if (stageSeconds > 0) {
    const prev = records.megaSonicFastestClearSec ?? 0;
    records.megaSonicFastestClearSec = prev <= 0 ? stageSeconds : Math.min(prev, stageSeconds);
    saveRecords(records);
  }
  return records;
}

export function recordMegaSonicBestProgress(
  stageNumber: number,
  weaponLevel: number,
): LocalRecords {
  const records = loadRecords();
  let changed = false;
  if (stageNumber > (records.megaSonicBestStage ?? 0)) {
    records.megaSonicBestStage = stageNumber;
    changed = true;
  }
  if (weaponLevel > (records.megaSonicBestLevel ?? 0)) {
    records.megaSonicBestLevel = weaponLevel;
    changed = true;
  }
  if (changed) {
    saveRecords(records);
  }
  return records;
}

export function setSouthParkAutoLoadoutPreference(auto: boolean): LocalRecords {
  const records = loadRecords();
  records.southParkAutoLoadout = auto;
  saveRecords(records);
  return records;
}

export function setMusicPreference(pref: MusicPreference): LocalRecords {
  const records = loadRecords();
  records.musicPreference = pref;
  saveRecords(records);
  return records;
}

export function setMusicTrackIndexPreference(trackIndex: number): LocalRecords {
  const records = loadRecords();
  records.musicTrackIndex = Math.max(0, Math.floor(trackIndex));
  saveRecords(records);
  return records;
}

export function setThemedHeroPreference(universeId: ThemedUniverseId, heroId: string): LocalRecords {
  const records = loadRecords();
  records.themedHeroSelections = {
    ...(records.themedHeroSelections ?? {}),
    [universeId]: heroId,
  };
  saveRecords(records);
  return records;
}

export function setFighterColorsPreference(
  p1Color: FighterColorId,
  p2Color: FighterColorId,
  playerColors?: FighterColorId[],
): LocalRecords {
  const records = loadRecords();
  records.p1Color = p1Color;
  records.p2Color = p2Color;
  if (playerColors) {
    records.playerColors = playerColors.slice(0, 4);
  }
  saveRecords(records);
  return records;
}

export function setPlayerInputsPreference(playerInputs: InputSourceId[]): LocalRecords {
  const records = loadRecords();
  records.playerInputs = playerInputs.slice(0, 4);
  saveRecords(records);
  return records;
}

export function setPlayerWeaponsPreference(
  playerMeleeWeapons: MeleeWeaponId[],
  playerRangedWeapons: RangedWeaponId[],
): LocalRecords {
  const records = loadRecords();
  records.playerMeleeWeapons = playerMeleeWeapons.slice(0, 4);
  records.playerRangedWeapons = playerRangedWeapons.slice(0, 4);
  saveRecords(records);
  return records;
}

export function loadLocalRuns(): LocalRunEntry[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_RUNS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as LocalRunEntry[];
  } catch {
    return [];
  }
}

function saveLocalRuns(runs: LocalRunEntry[]): void {
  try {
    window.localStorage.setItem(LOCAL_RUNS_KEY, JSON.stringify(runs.slice(0, MAX_LOCAL_RUNS)));
  } catch {
    // Ignore quota errors
  }
}

export function recordLocalRun(
  summary: RunSummary,
  callsign?: string,
  synced = false,
): LocalRunEntry | null {
  if (summary.mode === 'pvp') return null;

  let storedName = 'Local Fighter';
  try {
    storedName = window.localStorage.getItem('strikevector_callsign') || 'Local Fighter';
  } catch {
    // ignore storage restrictions
  }

  const entry: LocalRunEntry = {
    id: `run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    mode: summary.mode,
    difficulty: summary.difficulty,
    playerCount: summary.playerCount,
    callsign: callsign?.trim() || storedName,
    score: Math.round(summary.score),
    kills: Math.round(summary.kills),
    maxCombo: Math.round(summary.maxCombo),
    elapsedSeconds: Math.max(1, Math.round(summary.elapsedSeconds)),
    runTimeSec:
      typeof summary.runTimeSec === 'number' && summary.runTimeSec > 0
        ? Number(summary.runTimeSec.toFixed(2))
        : undefined,
    coinsCollected:
      typeof summary.coinsCollected === 'number'
        ? Math.max(0, Math.round(summary.coinsCollected))
        : undefined,
    waveOrStage: Math.max(1, Math.round(summary.waveOrStage)),
    finalLevel: Math.max(1, Math.round(summary.finalLevel ?? 1)),
    finalDamage: Math.max(1, Math.round(summary.finalDamage)),
    finalMaxHp: Math.max(50, Math.round(summary.finalMaxHp)),
    finalArmorPct: Math.max(0, Math.min(95, Math.round(summary.finalArmorPct))),
    createdAt: new Date().toISOString(),
    synced,
    lastError: null,
  };

  const prev = loadLocalRuns();
  // Keep unsynced runs prioritized if trimming at MAX_LOCAL_RUNS
  const next = [entry, ...prev];
  if (next.length > MAX_LOCAL_RUNS) {
    const unsynced = next.filter((r) => !r.synced);
    const syncedRuns = next.filter((r) => r.synced);
    saveLocalRuns([...unsynced, ...syncedRuns].slice(0, MAX_LOCAL_RUNS));
  } else {
    saveLocalRuns(next);
  }

  return entry;
}

export function updateLocalRunSyncState(
  runId: string,
  synced: boolean,
  lastError: string | null = null,
  callsign?: string,
): LocalRunEntry[] {
  const runs = loadLocalRuns();
  const next = runs.map((r) =>
    r.id === runId
      ? {
          ...r,
          synced,
          lastError,
          callsign: callsign || r.callsign,
        }
      : r,
  );
  saveLocalRuns(next);
  return next;
}

export function deleteLocalRun(runId: string): LocalRunEntry[] {
  const next = loadLocalRuns().filter((r) => r.id !== runId);
  saveLocalRuns(next);
  return next;
}

export function clearSyncedLocalRuns(): LocalRunEntry[] {
  const next = loadLocalRuns().filter((r) => !r.synced);
  saveLocalRuns(next);
  return next;
}

