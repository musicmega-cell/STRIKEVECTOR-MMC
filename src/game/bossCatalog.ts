import { CORE_BOSS_CATCHPHRASES } from './bossCatchphrasesCore';
import { FANDOMS_A_BOSS_CATCHPHRASES } from './bossCatchphrasesFandomsA';
import { FANDOMS_B_BOSS_CATCHPHRASES } from './bossCatchphrasesFandomsB';
import { SOUTH_PARK_BOSS_CATCHPHRASES } from './bossCatchphrasesSouthPark';
import { THEMED_BOSS_CATCHPHRASES } from './bossCatchphrasesThemed';
import { CREATOR_BOSSES, DARK_SOULS_CHAPTERS, type BossProfileDef } from './bosses';
import { SOUTH_PARK_BOSSES, type SouthParkCharacterSpec } from './southPark';
import {
  THEMED_UNIVERSES,
  isThemedUniverseMode,
  type UniverseCharacterSpec,
} from './themedUniverses';
import type { GameMode, ThemedUniverseId } from './types';

const BOSS_EXTRA_CATCHPHRASES: Record<string, readonly string[]> = {
  ...CORE_BOSS_CATCHPHRASES,
  ...SOUTH_PARK_BOSS_CATCHPHRASES,
  ...THEMED_BOSS_CATCHPHRASES,
  ...FANDOMS_A_BOSS_CATCHPHRASES,
  ...FANDOMS_B_BOSS_CATCHPHRASES,
};

export type BossGameModeCategory =
  | 'story'
  | 'survival'
  | 'roguelike'
  | 'dark_souls'
  | 'south_park'
  | ThemedUniverseId;

export interface BossCatalogEntry {
  id: string;
  name: string;
  subtitle: string;
  sourceLabel: string;
  kind: 'creator' | 'dark_souls' | 'south_park' | 'themed' | 'easter_egg';
  themedUniverseId?: ThemedUniverseId;
  weaponLock?: 'broom_umbrella_only';
  accentHex: string;
  primaryColor: number;
  glowColor: number;
  modes: BossGameModeCategory[];
  creatorProfile?: BossProfileDef;
  southParkSpec?: SouthParkCharacterSpec;
  universeSpec?: UniverseCharacterSpec;
}

export interface BossKillRecord {
  kills: number;
  modes: Partial<Record<BossGameModeCategory, number>>;
  firstDefeatedAt: string;
  lastDefeatedAt: string;
}

export const MENU_EASTER_EGG_IDS = ['about_title'] as const;
export type MenuEasterEggId = (typeof MENU_EASTER_EGG_IDS)[number];

export interface BossCompendiumState {
  selectedAvatarBossId: string | null;
  defeated: Record<string, BossKillRecord>;
  menuEasterEggs?: MenuEasterEggId[];
}

const STORAGE_KEY = 'strikevector_boss_compendium_v1';

function toHexColor(num: number): string {
  return '#' + (num & 0xffffff).toString(16).padStart(6, '0');
}

const THEMED_UNIVERSE_BOSS_ENTRIES: BossCatalogEntry[] = Object.values(THEMED_UNIVERSES).flatMap(
  (universe) =>
    universe.bosses.map((boss): BossCatalogEntry => ({
      id: boss.id,
      name: boss.name,
      subtitle: boss.seriesTag,
      sourceLabel: `${universe.shortLabel} Boss`,
      kind: 'themed',
      themedUniverseId: universe.id,
      accentHex: boss.accentHex,
      primaryColor: boss.primaryColor,
      glowColor: boss.accentColor,
      modes: [universe.id],
      universeSpec: boss,
    })),
);

export const BOSS_CATALOG: BossCatalogEntry[] = [
  ...CREATOR_BOSSES.map((b): BossCatalogEntry => ({
    id: b.id,
    name: b.name,
    subtitle: b.title,
    sourceLabel: `Creator Boss · ${b.platformTag}`,
    kind: 'creator',
    accentHex: b.accentHex,
    primaryColor: b.primaryColor,
    glowColor: b.glowColor,
    modes: ['story', 'survival', 'roguelike'],
    creatorProfile: b,
  })),
  ...DARK_SOULS_CHAPTERS.map((ch): BossCatalogEntry => {
    const b = ch.boss;
    return {
      id: b.id,
      name: b.name,
      subtitle: `${ch.realmName} · ${b.title}`,
      sourceLabel: b.platformTag,
      kind: 'dark_souls',
      accentHex: b.accentHex,
      primaryColor: b.primaryColor,
      glowColor: b.glowColor,
      modes: ['dark_souls'],
      creatorProfile: b,
    };
  }),
  ...SOUTH_PARK_BOSSES.map((sp): BossCatalogEntry => ({
    id: sp.id,
    name: sp.name,
    subtitle: sp.seasonTag,
    sourceLabel: 'South Park Boss',
    kind: 'south_park',
    accentHex: toHexColor(sp.accentColor),
    primaryColor: sp.coatColor,
    glowColor: sp.accentColor,
    modes: ['south_park', 'survival'],
    southParkSpec: sp,
  })),
  ...THEMED_UNIVERSE_BOSS_ENTRIES,
];

export const SECRET_AVATAR_ENTRIES: BossCatalogEntry[] = [
  {
    id: 'easter_egg_architect',
    name: 'ASTRAL ARCHITECT',
    subtitle: 'Hidden Transmission · Astral Broom',
    sourceLabel: 'Menu Secret · Broom Only',
    kind: 'easter_egg',
    weaponLock: 'broom_umbrella_only',
    accentHex: '#fde68a',
    primaryColor: 0x3b82f6,
    glowColor: 0xfde68a,
    modes: [],
    creatorProfile: {
      id: 'easter_egg_architect',
      name: 'ASTRAL ARCHITECT',
      title: 'Hidden Transmission · Astral Broom',
      platformTag: 'Secret',
      primaryColor: 0x3b82f6,
      glowColor: 0xfde68a,
      accentHex: '#fde68a',
      scale: 1.24,
      accessory: 'astral_architect',
      specialCallout: 'ASTRAL SWEEP OVERDRIVE!',
      spawnQuote: 'DRAWN IN STARLIGHT. ARMED WITH A BROOM.',
      specialStyle: 'blitz_slash',
    },
  },
];

const ALL_AVATAR_ENTRIES: BossCatalogEntry[] = [...BOSS_CATALOG, ...SECRET_AVATAR_ENTRIES];
const CATALOG_MAP = new Map<string, BossCatalogEntry>(ALL_AVATAR_ENTRIES.map((e) => [e.id, e]));

function isAvatarEntryUnlocked(entry: BossCatalogEntry, state: BossCompendiumState): boolean {
  if (entry.kind === 'easter_egg') {
    return Array.isArray(state.menuEasterEggs) && state.menuEasterEggs.includes('about_title');
  }
  return (state.defeated[entry.id]?.kills ?? 0) > 0;
}

export const MODE_STATS_META: {
  id: BossGameModeCategory;
  label: string;
  description: string;
}[] = [
  {
    id: 'story',
    label: 'Story & Co-Op Story',
    description: 'Twitch, Kick & YouTube Creator Bosses (Stage 3, 6, 9...)',
  },
  {
    id: 'survival',
    label: 'Survival & Co-Op Survival',
    description: 'Creator Bosses & South Park Crossover Bosses (Wave 5, 10, 15...)',
  },
  {
    id: 'roguelike',
    label: 'Roguelike & Co-Op Roguelike',
    description: 'Twitch, Kick & YouTube Creator Bosses',
  },
  {
    id: 'dark_souls',
    label: 'Dark Souls Gauntlet (10 Chapters)',
    description: 'Abyssal Guardians on Floors 3, 6, 9, 12, 15, 18, 21, 24, 27 & 30',
  },
  {
    id: 'south_park',
    label: 'South Park Mode',
    description: 'Townsfolk, Kaiju & Celebrity Bosses',
  },
  {
    id: 'homestar',
    label: 'Homestar Runner Mode',
    description: 'Free Country USA Rivals & Trogdor the Burninator',
  },
  {
    id: 'dragon_ball',
    label: 'Dragon Ball Universe',
    description: '22 Iconic Rivals & Villains across DB, Z, Super, GT & Heroes',
  },
  {
    id: 'matrix',
    label: 'The Matrix Movies Mode',
    description: 'Agents, Programs, Sentinels & Machine City Overlords',
  },
  {
    id: 'playstation',
    label: 'Sony PlayStation Classics',
    description: 'Platform-Exclusive PlayStation Antagonists & Titans',
  },
  {
    id: 'nintendo',
    label: 'Nintendo Classics Mode',
    description: 'Platform-Exclusive Nintendo Villains & Rivals',
  },
  {
    id: 'xbox',
    label: 'Xbox Classics Mode',
    description: 'Platform-Exclusive Xbox Covenant, Locust & Fable Bosses',
  },
  {
    id: 'cyberpunk',
    label: 'Cyberpunk 2077 · Edgerunners',
    description: 'Night City Legends, Edgerunners S1/S2 & Arasaka Bosses',
  },
  {
    id: 'one_piece',
    label: 'One Piece Grand Line Mode',
    description: 'Warlords, Cipher Pol, Admirals & Four Emperors of the Sea',
  },
  {
    id: 'sega_genesis',
    label: 'Sega Genesis Classics',
    description: 'Dr. Eggman, Metal Sonic, Mr. X, Death Adder & Mega Drive Bosses',
  },
  {
    id: 'jujutsu_kaisen',
    label: 'Jujutsu Kaisen · Culling Game',
    description: '12 Special Grade Curses, Sorcerers & Shibuya Antagonists',
  },
  {
    id: 'demon_slayer',
    label: 'Demon Slayer · Infinity Castle',
    description: '12 Upper Moon Demons, Progenitor & Legendary Hashira Duels',
  },
  {
    id: 'chainsaw_man',
    label: 'Chainsaw Man · Public Safety',
    description: '12 Weapon Hybrids, Horsemen & Primal Devil Showdowns',
  },
  {
    id: 'hazbin_hotel',
    label: 'Hazbin Hotel · Helluva Boss',
    description: '12 Overlords, Exorcists, Vees & Deadly Sin Showdowns',
  },
  {
    id: 'hades',
    label: 'Hades I & II · Underworld Ascent',
    description: '12 Underworld Guardians, Titans & Mythic Arena Bosses',
  },
  {
    id: 'hollow_knight',
    label: 'Hollow Knight · Silksong',
    description: '12 Dream Gods, Troupe Masters, Vessels & Citadel Sentinels',
  },
  {
    id: 'jojo',
    label: 'JoJo’s Bizarre Adventure',
    description: '12 Time-Bending Stand Users, Pillar Men & Calamity Rivals',
  },
  {
    id: 'bleach',
    label: 'Bleach: Thousand-Year Blood War',
    description: '12 Quincy Sternritter, Espada & Gotei 13 Legend Bosses',
  },
  {
    id: 'arcane',
    label: 'Arcane · Piltover & Zaun',
    description: '12 Chem-Barons, Hextech Visionaries & Noxian Warlords',
  },
  {
    id: 'doom',
    label: 'Doom · Eternal & Dark Ages',
    description: '12 Hell Titans, Maykr Rulers, Marauders & Siege Beasts',
  },
];

export function normalizeBossModeCategory(mode: GameMode): BossGameModeCategory {
  if (mode === 'coop_story') return 'story';
  if (mode === 'coop_survival') return 'survival';
  if (mode === 'coop_roguelike') return 'roguelike';
  if (mode === 'dark_souls') return 'dark_souls';
  if (mode === 'south_park') return 'south_park';
  if (isThemedUniverseMode(mode)) return mode;
  if (mode === 'survival') return 'survival';
  if (mode === 'roguelike') return 'roguelike';
  return 'story';
}

export function getBossCatalogEntry(id: string | null | undefined): BossCatalogEntry | undefined {
  if (!id) return undefined;
  return CATALOG_MAP.get(id);
}

export function getModeBossPool(mode: BossGameModeCategory): BossCatalogEntry[] {
  return BOSS_CATALOG.filter((e) => e.modes.includes(mode));
}

function saveBossCompendium(state: BossCompendiumState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadBossCompendium(): BossCompendiumState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BossCompendiumState>;
      if (parsed && typeof parsed === 'object') {
        const defeated =
          typeof parsed.defeated === 'object' && parsed.defeated !== null
            ? parsed.defeated
            : {};
        const menuEasterEggs = Array.isArray(parsed.menuEasterEggs)
          ? Array.from(
              new Set(
                parsed.menuEasterEggs.filter((id): id is MenuEasterEggId =>
                  MENU_EASTER_EGG_IDS.includes(id as MenuEasterEggId),
                ),
              ),
            )
          : [];
        const selectedEntry =
          typeof parsed.selectedAvatarBossId === 'string'
            ? CATALOG_MAP.get(parsed.selectedAvatarBossId)
            : undefined;
        const selectedAvatarBossId =
          selectedEntry &&
          (selectedEntry.kind === 'easter_egg'
            ? menuEasterEggs.includes('about_title')
            : Boolean(defeated[selectedEntry.id]))
            ? selectedEntry.id
            : null;
        return {
          selectedAvatarBossId,
          defeated,
          menuEasterEggs,
        };
      }
    }
  } catch {
    // Ignore corrupt local state
  }
  return {
    selectedAvatarBossId: null,
    defeated: {},
    menuEasterEggs: [],
  };
}

export function recordBossDefeat(
  bossId: string,
  mode: GameMode,
): { state: BossCompendiumState; newlyUnlocked: boolean } {
  const entry = CATALOG_MAP.get(bossId);
  const state = loadBossCompendium();
  if (!entry) {
    return { state, newlyUnlocked: false };
  }

  const modeCat = normalizeBossModeCategory(mode);
  const now = new Date().toISOString();
  const prevRec = state.defeated[bossId];
  const newlyUnlocked = !prevRec || prevRec.kills <= 0;

  const nextRec: BossKillRecord = {
    kills: (prevRec?.kills ?? 0) + 1,
    modes: {
      ...(prevRec?.modes ?? {}),
      [modeCat]: (prevRec?.modes?.[modeCat] ?? 0) + 1,
    },
    firstDefeatedAt: prevRec?.firstDefeatedAt ?? now,
    lastDefeatedAt: now,
  };

  const nextState: BossCompendiumState = {
    ...state,
    defeated: {
      ...state.defeated,
      [bossId]: nextRec,
    },
  };
  saveBossCompendium(nextState);
  return { state: nextState, newlyUnlocked };
}

export function setSelectedBossAvatar(bossId: string | null): BossCompendiumState {
  const state = loadBossCompendium();
  const entry = bossId ? CATALOG_MAP.get(bossId) : undefined;
  const validId = entry && isAvatarEntryUnlocked(entry, state) ? entry.id : null;
  const nextState: BossCompendiumState = {
    ...state,
    selectedAvatarBossId: validId,
  };
  saveBossCompendium(nextState);
  return nextState;
}

export function getUnlockedBossCount(state = loadBossCompendium()): number {
  return BOSS_CATALOG.filter((e) => (state.defeated[e.id]?.kills ?? 0) > 0).length;
}

export function getUnlockedAvatarCount(state = loadBossCompendium()): number {
  return ALL_AVATAR_ENTRIES.filter((e) => isAvatarEntryUnlocked(e, state)).length;
}

export function getUnlockedBossEntries(state = loadBossCompendium()): BossCatalogEntry[] {
  return ALL_AVATAR_ENTRIES.filter((e) => isAvatarEntryUnlocked(e, state));
}

export function getTotalBossKillCount(state = loadBossCompendium()): number {
  return Object.values(state.defeated).reduce((sum, rec) => sum + (rec?.kills ?? 0), 0);
}

export function getMenuEasterEggCount(state = loadBossCompendium()): number {
  return Array.isArray(state.menuEasterEggs)
    ? state.menuEasterEggs.filter((id) => MENU_EASTER_EGG_IDS.includes(id)).length
    : 0;
}

export function recordMenuEasterEggFound(id: MenuEasterEggId): BossCompendiumState {
  const state = loadBossCompendium();
  const prev = Array.isArray(state.menuEasterEggs) ? state.menuEasterEggs : [];
  if (prev.includes(id)) {
    return state;
  }
  const nextState: BossCompendiumState = {
    ...state,
    menuEasterEggs: [...prev, id],
  };
  saveBossCompendium(nextState);
  return nextState;
}

export interface ModeBossSlot {
  slotIndex: number;
  unlockedInMode: boolean;
  modeKills: number;
  entry?: BossCatalogEntry; // Only populated when unlockedInMode is true — never leaks unkilled names
}

export interface ModeBossStatsSummary {
  mode: BossGameModeCategory;
  label: string;
  description: string;
  defeatedCount: number;
  maxCount: number;
  totalKillsInMode: number;
  slots: ModeBossSlot[];
}

export function getModeBossStats(
  state: BossCompendiumState,
  mode: BossGameModeCategory,
): ModeBossStatsSummary {
  const meta = MODE_STATS_META.find((m) => m.id === mode) ?? MODE_STATS_META[0];
  const pool = getModeBossPool(mode);
  let defeatedCount = 0;
  let totalKillsInMode = 0;

  const unlockedSlots: ModeBossSlot[] = [];
  const lockedCountSlots: ModeBossSlot[] = [];

  for (const entry of pool) {
    const modeKills = state.defeated[entry.id]?.modes?.[mode] ?? 0;
    if (modeKills > 0) {
      defeatedCount += 1;
      totalKillsInMode += modeKills;
      unlockedSlots.push({
        slotIndex: 0,
        unlockedInMode: true,
        modeKills,
        entry,
      });
    } else {
      lockedCountSlots.push({
        slotIndex: 0,
        unlockedInMode: false,
        modeKills: 0,
      });
    }
  }

  // Unlocked entries first (sorted by kills desc), followed by masked ??? slots
  unlockedSlots.sort((a, b) => b.modeKills - a.modeKills);
  const combined = [...unlockedSlots, ...lockedCountSlots].map((s, idx) => ({
    ...s,
    slotIndex: idx + 1,
  }));

  return {
    mode,
    label: meta.label,
    description: meta.description,
    defeatedCount,
    maxCount: pool.length,
    totalKillsInMode,
    slots: combined,
  };
}

export interface BossShoutLine {
  text: string;
  kind: 'quote' | 'callout';
  color: number;
  accentHex: string;
}

/**
 * Returns the featured catchphrases (spawn quotes, taunts, and special callouts)
 * for any boss avatar entry, formatted exactly as they appear when fighting that boss.
 */
export function getBossAvatarShoutLines(bossId: string | null | undefined): BossShoutLine[] {
  if (!bossId) return [];
  const entry = getBossCatalogEntry(bossId);
  if (!entry) return [];

  const seen = new Set<string>();
  const lines: BossShoutLine[] = [];
  const push = (raw: string | undefined, kind: 'quote' | 'callout') => {
    const cleaned = raw?.trim();
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    lines.push({
      text: kind === 'quote' ? `"${cleaned}"` : cleaned,
      kind,
      color: kind === 'quote' ? 0xfef08a : entry.glowColor,
      accentHex: kind === 'quote' ? '#fef08a' : entry.accentHex,
    });
  };

  if (entry.creatorProfile) {
    push(entry.creatorProfile.spawnQuote, 'quote');
    push(entry.creatorProfile.specialCallout, 'callout');
  }
  if (entry.southParkSpec) {
    push(entry.southParkSpec.quote, 'quote');
    push(entry.southParkSpec.taunt, 'callout');
  }
  if (entry.universeSpec) {
    push(entry.universeSpec.quote, 'quote');
    push(entry.universeSpec.taunt, 'callout');
  }
  const extraPhrases = BOSS_EXTRA_CATCHPHRASES[entry.id];
  if (extraPhrases) {
    for (const phrase of extraPhrases) {
      push(phrase, 'quote');
    }
  }

  return lines;
}

/**
 * Picks a random shout line for a boss avatar, preferring a specific kind if requested
 * and avoiding repeating the previous line whenever multiple lines exist.
 */
export function pickRandomBossShoutLine(
  bossId: string | null | undefined,
  options?: { lastText?: string; preferKind?: 'quote' | 'callout'; rng?: () => number },
): BossShoutLine | null {
  const all = getBossAvatarShoutLines(bossId);
  if (all.length === 0) return null;

  const preferKind = options?.preferKind;
  const preferredPool = preferKind ? all.filter((l) => l.kind === preferKind) : all;
  const basePool = preferredPool.length > 0 ? preferredPool : all;
  const nonRepeat =
    basePool.length > 1 && options?.lastText
      ? basePool.filter((l) => l.text !== options.lastText)
      : basePool;
  const pool = nonRepeat.length > 0 ? nonRepeat : basePool;

  const rng = options?.rng ?? Math.random;
  const idx = Math.floor(rng() * pool.length) % pool.length;
  return pool[Math.max(0, idx)] ?? null;
}

