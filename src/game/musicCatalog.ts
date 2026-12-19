import {
  THEMED_MUSIC_BANKS,
  type MusicThemeId,
  type ProceduralMusicTheme,
} from './musicTracks';

export interface MusicBankMeta {
  id: MusicThemeId;
  label: string;
  shortLabel: string;
  category: 'Core' | 'Special Modes' | 'Themed Universes' | 'Fandoms';
  count: number;
}

export interface MusicCatalogEntry {
  theme: MusicThemeId;
  trackIndex: number;
  id: string;
  title: string;
  bankLabel: string;
  bpm?: number;
}

/**
 * Matches BGM_TRACKS order in src/game/audio.ts 1:1.
 */
export const ARCADE_MP3_TITLES = [
  'Arcade · Game Music 001',
  'Arcade · Game Music 002',
  'Arcade · Neon Brawler',
  'Arcade · Cyber Dojo',
  'Arcade · Boss Overdrive',
  'Arcade · Starlight Stage',
  'Arcade · Crimson Gauntlet',
  'Arcade · Hyper Combo',
] as const;

const ORDERED_BANK_DEFS: Array<{
  id: MusicThemeId;
  label: string;
  shortLabel: string;
  category: MusicBankMeta['category'];
}> = [
  // Core
  { id: 'arcade', label: 'Synthwave Arcade (MP3)', shortLabel: 'Arcade', category: 'Core' },
  { id: 'arcade_rock', label: '16-Bit Symphonic Rock', shortLabel: '16-Bit Rock', category: 'Core' },
  { id: 'ironmouse', label: 'Gothic Opera (Ironmouse)', shortLabel: 'Gothic Opera', category: 'Core' },
  { id: 'symphonic', label: 'Dark Souls Symphonic', shortLabel: 'Dark Souls', category: 'Core' },
  // Special Modes
  { id: 'vectormon', label: 'Vectormon (Red/Blue + Anime)', shortLabel: 'Vectormon', category: 'Special Modes' },
  { id: 'south_park', label: 'South Park Mode', shortLabel: 'South Park', category: 'Special Modes' },
  { id: 'vampire_survivors', label: 'Vampire Survivors Mode', shortLabel: 'Survivors', category: 'Special Modes' },
  { id: 'mega_sonic', label: 'Mega & Sonic Boss Rush', shortLabel: 'Mega & Sonic', category: 'Special Modes' },
  // Themed Universes
  { id: 'cyberpunk', label: 'Cyberpunk 2077 & Edgerunners', shortLabel: 'Cyberpunk', category: 'Themed Universes' },
  { id: 'dragon_ball', label: 'Dragon Ball Universe', shortLabel: 'Dragon Ball', category: 'Themed Universes' },
  { id: 'one_piece', label: 'One Piece Grand Line', shortLabel: 'One Piece', category: 'Themed Universes' },
  { id: 'sega_genesis', label: 'Sega Genesis Classics', shortLabel: 'Sega Genesis', category: 'Themed Universes' },
  { id: 'nintendo', label: 'Nintendo Classics', shortLabel: 'Nintendo', category: 'Themed Universes' },
  { id: 'playstation', label: 'PlayStation Classics', shortLabel: 'PlayStation', category: 'Themed Universes' },
  { id: 'xbox', label: 'Xbox Classics', shortLabel: 'Xbox', category: 'Themed Universes' },
  { id: 'matrix', label: 'The Matrix Movies', shortLabel: 'Matrix', category: 'Themed Universes' },
  { id: 'homestar', label: 'Homestar Runner', shortLabel: 'Homestar', category: 'Themed Universes' },
  // Fandom Expansions
  { id: 'jujutsu_kaisen', label: 'Jujutsu Kaisen', shortLabel: 'JJK', category: 'Fandoms' },
  { id: 'demon_slayer', label: 'Demon Slayer', shortLabel: 'Demon Slayer', category: 'Fandoms' },
  { id: 'chainsaw_man', label: 'Chainsaw Man', shortLabel: 'Chainsaw Man', category: 'Fandoms' },
  { id: 'hazbin_hotel', label: 'Hazbin Hotel', shortLabel: 'Hazbin Hotel', category: 'Fandoms' },
  { id: 'hades', label: 'Hades', shortLabel: 'Hades', category: 'Fandoms' },
  { id: 'hollow_knight', label: 'Hollow Knight', shortLabel: 'Hollow Knight', category: 'Fandoms' },
  { id: 'jojo', label: "JoJo's Bizarre Adventure", shortLabel: 'JoJo', category: 'Fandoms' },
  { id: 'bleach', label: 'Bleach', shortLabel: 'Bleach', category: 'Fandoms' },
  { id: 'arcane', label: 'Arcane', shortLabel: 'Arcane', category: 'Fandoms' },
  { id: 'doom', label: 'DOOM', shortLabel: 'DOOM', category: 'Fandoms' },
];

export const MUSIC_BANK_META: MusicBankMeta[] = ORDERED_BANK_DEFS.map((def) => ({
  ...def,
  count:
    def.id === 'arcade'
      ? ARCADE_MP3_TITLES.length
      : (THEMED_MUSIC_BANKS[def.id as ProceduralMusicTheme]?.length ?? 0),
}));

export const MUSIC_BANK_META_BY_ID: Record<MusicThemeId, MusicBankMeta> = Object.fromEntries(
  MUSIC_BANK_META.map((m) => [m.id, m]),
) as Record<MusicThemeId, MusicBankMeta>;

export function getBankTrackEntries(theme: MusicThemeId): MusicCatalogEntry[] {
  const bankLabel = MUSIC_BANK_META_BY_ID[theme]?.label ?? theme;
  if (theme === 'arcade') {
    return ARCADE_MP3_TITLES.map((title, idx) => ({
      theme: 'arcade',
      trackIndex: idx,
      id: `arcade_mp3_${idx}`,
      title,
      bankLabel,
    }));
  }
  const bank = THEMED_MUSIC_BANKS[theme] ?? [];
  return bank.map((track, idx) => ({
    theme,
    trackIndex: idx,
    id: track.id,
    title: track.title,
    bankLabel,
    bpm: track.bpm,
  }));
}

/** Flat ordered catalog containing EVERY track across Arcade MP3s + all 26 themed banks. */
export const ALL_MUSIC_CATALOG: MusicCatalogEntry[] = ORDERED_BANK_DEFS.flatMap((def) =>
  getBankTrackEntries(def.id),
);

export function findCatalogIndex(theme: MusicThemeId, trackIndex: number): number {
  const safeBank = theme === 'arcade' ? ARCADE_MP3_TITLES.length : (THEMED_MUSIC_BANKS[theme]?.length ?? 1);
  const safeIdx = ((Math.floor(trackIndex) % safeBank) + safeBank) % safeBank;
  const found = ALL_MUSIC_CATALOG.findIndex(
    (entry) => entry.theme === theme && entry.trackIndex === safeIdx,
  );
  return found >= 0 ? found : 0;
}

export function stepGlobalCatalog(
  currentTheme: MusicThemeId,
  currentTrackIndex: number,
  delta: 1 | -1,
): MusicCatalogEntry {
  const total = ALL_MUSIC_CATALOG.length;
  const curIdx = findCatalogIndex(currentTheme, currentTrackIndex);
  const nextIdx = (curIdx + delta + total) % total;
  return ALL_MUSIC_CATALOG[nextIdx];
}

export function stepBankCatalog(
  theme: MusicThemeId,
  currentTrackIndex: number,
  delta: 1 | -1,
): MusicCatalogEntry {
  const list = getBankTrackEntries(theme);
  if (list.length === 0) return ALL_MUSIC_CATALOG[0];
  const nextIdx = (Math.floor(currentTrackIndex) + delta + list.length) % list.length;
  return list[nextIdx];
}

export function isValidMusicPreference(value: string): value is MusicThemeId | 'all' {
  if (value === 'all') return true;
  return value in MUSIC_BANK_META_BY_ID;
}
