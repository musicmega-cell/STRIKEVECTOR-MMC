import {
  DRUM_ANIME_OP_ROCK,
  DRUM_BAROQUE_GALLOP,
  DRUM_BREAKBEAT_90S,
  DRUM_GENESIS_FUNK,
  DRUM_GENESIS_SPEED,
  DRUM_LIBERATION_G5,
  DRUM_NES_DRIVE,
  DRUM_SNES_COZY,
  DRUM_SOULS_DIRGE,
  DRUM_SYMPHONIC_ROCK,
  chords,
  phrase,
  seq,
  transpose,
  type ArpStyle,
  type MusicVoiceProfile,
} from './musicArrangements';
import type { ArcadeTrackDef } from './musicTracks';

const STD_ARP = [0, 2, 1, 3, 2, 3, 1, 2, 0, 3, 2, 1, 3, 2, 1, 0];
const FAST_ARP = [0, 1, 2, 3, 1, 2, 3, 2, 0, 2, 1, 3, 2, 3, 3, 1];
const SHRED_ARP = [0, 3, 1, 3, 2, 3, 1, 3, 0, 2, 1, 3, 2, 1, 3, 2];

// =============================================================================
// 1. MAIN THEME — Inspired by the original 90s Pokémon TV Anime Opening
//    "Gotta Catch 'Em All" (E minor / G major, 145 BPM: Em-D-C-G -> Am-G-F-C -> C-D-E-B)
//    Used for Title / Start Screen and Vectormon Main Menus.
// =============================================================================
const MAIN_CHORDS = chords(['Em', 'D', 'C', 'G', 'Am', 'G', 'C', 'B'], 4);
export const VECTORMON_MAIN_THEME: ArcadeTrackDef = {
  id: 'vm_main_theme_anthem',
  title: 'Gotta Vector ’Em All! (Anime Main Theme)',
  theme: 'vectormon',
  voiceProfile: 'dragon_ball_rock',
  arpStyle: 'fast_chip',
  bpm: 145,
  feel: 'symphonic_rock',
  roots: MAIN_CHORDS.rootProgression.slice(0, 4) as [number, number, number, number],
  chords: MAIN_CHORDS.chordVoicings.slice(0, 4) as [number[], number[], number[], number[]],
  rootProgression: MAIN_CHORDS.rootProgression,
  chordVoicings: MAIN_CHORDS.chordVoicings,
  arpPattern: FAST_ARP,
  leadPattern: [0, 2, 3, 2, 1, 3, 2, 1, 0, 3, 2, 3, 1, 2, 3, -1],
  leadWave: 'square',
  bassWave: 'sawtooth',
  drumStyle: 'rock',
  drumPattern: DRUM_ANIME_OP_ROCK,
  hasVibratoVox: true,
  melodyNotes: seq(
    // Verse A: heroic rising E-minor anime hook ("I wanna be the very best...")
    phrase('E5 _ G5 A5 | B5 _ . G5 | F#5 _ A5 G5 | F#5 . D5 _'),
    phrase('E5 _ G5 B5 | C6 _ . B5 | G5 _ . . | . . D5 E5'),
    phrase('E5 _ G5 A5 | B5 _ . D6 | C6 _ B5 A5 | G5 _ . E5'),
    phrase('G5 _ B5 D6 | B5 _ A5 G5 | G5 _ . . | . . E5 G5'),
    // Pre-Chorus: climbing tension
    phrase('A5 _ . G5 | E5 _ A5 B5 | G5 _ . D5 | B4 _ D5 G5'),
    phrase('C6 _ . B5 | G5 _ E5 G5 | F#5 _ G5 A5 | B5 _ . .'),
    // Chorus B: anthemic fanfare leap ("Vectormon! Gotta catch 'em all!")
    phrase('E6 _ . D6 | C6 _ G5 C6 | D6 _ . C6 | B5 _ G5 B5'),
    phrase('E6 _ D6 B5 | G5 _ A5 B5 | B5 _ . . | . . . .'),
  ),
  counterNotes: seq(
    phrase('B4 . E5 . | G5 . E5 . | A4 . D5 . | F#5 . D5 .'),
    phrase('G4 . C5 . | E5 . C5 . | B4 . D5 . | G5 . D5 .'),
    phrase('C5 . E5 . | A5 . E5 . | B4 . D5 . | G5 . D5 .'),
    phrase('C5 . E5 . | G5 . E5 . | B4 . D#5 . | F#5 . D#5 .'),
    phrase('E5 . A5 . | C6 . A5 . | D5 . G5 . | B5 . G5 .'),
    phrase('E5 . G5 . | C6 . G5 . | D#5 . F#5 . | B5 . F#5 .'),
    phrase('G5 . C6 . | E6 . C6 . | F#5 . B5 . | D6 . B5 .'),
    phrase('G5 . B5 . | E6 . B5 . | F#5 . B5 . | D#6 . B5 .'),
  ),
  bassNotes: seq(
    phrase('E2 . E2 E3 | E2 . D2 . | D2 . D2 D3 | D2 . C2 .'),
    phrase('C2 . C2 C3 | C2 . G2 . | G2 . G2 G3 | G2 . B2 .'),
    phrase('A2 . A2 A3 | A2 . G2 . | G2 . G2 G3 | G2 . C2 .'),
    phrase('C2 . C2 C3 | C2 . B2 . | B2 . B2 B3 | B2 . F#2 .'),
    phrase('A2 E2 A2 E2 | A2 E2 A2 . | G2 D2 G2 D2 | G2 D2 G2 .'),
    phrase('C2 G2 C2 G2 | C2 G2 C2 . | B2 F#2 B2 F#2 | B2 . D#2 .'),
    phrase('C2 C3 C2 C3 | D2 D3 D2 D3 | E2 E3 E2 E3 | B2 B3 B2 B3'),
    phrase('C2 . D2 . | E2 . G2 . | B2 . B2 B2 | B2 . . .'),
  ),
};

// =============================================================================
// 2. BOSS BATTLE THEME — Fast 176 BPM Red/Blue Gym Leader × Anime Main Theme
//    Quoting the E minor anthem hook at blazing battle tempo with rapid ostinato.
// =============================================================================
const BOSS_CHORDS = chords(['Em', 'C', 'D', 'Bm', 'Am', 'F', 'G', 'B'], 4);
export const VECTORMON_BOSS_THEME: ArcadeTrackDef = {
  id: 'vm_boss_theme_anthem',
  title: 'Gotta Vector ’Em All! (Gym & Boss Showdown)',
  theme: 'vectormon',
  voiceProfile: 'dragon_ball_rock',
  arpStyle: 'fast_chip',
  bpm: 176,
  feel: 'chiptune_16',
  roots: BOSS_CHORDS.rootProgression.slice(0, 4) as [number, number, number, number],
  chords: BOSS_CHORDS.chordVoicings.slice(0, 4) as [number[], number[], number[], number[]],
  rootProgression: BOSS_CHORDS.rootProgression,
  chordVoicings: BOSS_CHORDS.chordVoicings,
  arpPattern: SHRED_ARP,
  leadPattern: [3, 2, 3, 0, 3, 2, 1, 2, 3, 2, 3, 1, 2, 3, 0, -1],
  leadWave: 'square',
  bassWave: 'sawtooth',
  drumStyle: 'rock',
  drumPattern: DRUM_ANIME_OP_ROCK,
  hasVibratoVox: true,
  melodyNotes: seq(
    // Iconic Red/Blue Gym-intro chromatic stab into anime hook!
    phrase('E5 E5 G5 B5 | E6 _ D6 B5 | C6 _ B5 G5 | E5 _ G5 B5'),
    phrase('D6 _ C6 A5 | F#5 _ A5 D6 | B5 _ A5 F#5 | D#5 _ F#5 B5'),
    phrase('E5 G5 B5 E6 | _ . D6 B5 | C6 B5 A5 G5 | E5 G5 B5 _'),
    phrase('F#5 A5 D6 F#6 | _ . E6 D6 | B5 _ D#6 F#6 | E6 _ . .'),
    // Main-theme chorus duel section
    phrase('A5 _ C6 E6 | _ . D6 C6 | F5 _ A5 C6 | _ . E6 F6'),
    phrase('G5 _ B5 D6 | _ . C6 B5 | F#5 _ B5 D#6 | _ . E6 F#6'),
    phrase('E6 _ D6 C6 | G5 C6 E6 G6 | D6 _ C6 B5 | G5 B5 D6 _'),
    phrase('E6 _ B5 G5 | E5 _ B5 E6 | D#6 _ B5 F#5 | B5 _ . .'),
  ),
  counterNotes: seq(
    phrase('B4 E5 G5 B4 | E5 G5 B5 E5 | G4 C5 E5 G4 | C5 E5 G5 C5'),
    phrase('A4 D5 F#5 A4 | D5 F#5 A5 D5 | F#4 B4 D5 F#4 | B4 D5 F#5 B4'),
    phrase('E5 B4 G4 B4 | E5 B4 G4 B4 | C5 G4 E4 G4 | C5 G4 E4 G4'),
    phrase('D5 A4 F#4 A4 | D5 A4 F#4 A4 | D#5 B4 F#4 B4 | E5 . . .'),
    phrase('C5 E5 A5 C5 | E5 A5 C6 E5 | A4 C5 F5 A4 | C5 F5 A5 C5'),
    phrase('B4 D5 G5 B4 | D5 G5 B5 D5 | D#5 F#5 B5 D#5 | F#5 B5 D#6 F#5'),
    phrase('G5 C6 E6 G5 | C6 E6 G6 C6 | G5 B5 D6 G5 | B5 D6 G6 B5'),
    phrase('B5 G5 E5 B4 | G5 E5 B4 G4 | F#5 D#5 B4 F#4 | B4 . . .'),
  ),
  bassNotes: seq(
    phrase('E2 E2 E3 E2 | E2 E2 E3 E2 | C2 C2 C3 C2 | C2 C2 C3 C2'),
    phrase('D2 D2 D3 D2 | D2 D2 D3 D2 | B1 B1 B2 B1 | B1 B1 B2 B1'),
    phrase('E2 E3 E2 E3 | E2 E3 D2 C2 | C2 C3 C2 C3 | C2 C3 D2 E2'),
    phrase('D2 D3 D2 D3 | D2 D3 E2 F#2 | B1 B2 B1 B2 | B1 D#2 F#2 B2'),
    phrase('A1 A2 A1 A2 | A1 A2 B1 C2 | F1 F2 F1 F2 | F1 F2 G1 A1'),
    phrase('G1 G2 G1 G2 | G1 G2 A1 B1 | B1 B2 B1 B2 | B1 D#2 F#2 B2'),
    phrase('C2 C3 C2 C3 | C2 D2 E2 G2 | G2 G3 G2 G3 | G2 F#2 E2 D2'),
    phrase('E2 E3 E2 E3 | E2 G2 B2 E3 | B1 B2 B1 B2 | B1 . . .'),
  ),
};

// =============================================================================
// 3. TOWN PLAYLISTS (10 Towns × 10 Unique Tracks = 100 Tracks Total!)
//    Each town preserves its authentic Pokémon Red/Blue Game Boy key & tempo
//    and blends classic anime TV motifs across 10 distinct musical roles.
// =============================================================================

interface TownMusicBlueprint {
  index: number;
  name: string;
  keyOffset: number; // semitone transpose relative to C major / A minor templates
  baseBpm: number;
  majorProg: [string, string, string, string, string, string, string, string];
  minorProg: [string, string, string, string, string, string, string, string];
  brightVoice: MusicVoiceProfile;
  cozyVoice: MusicVoiceProfile;
  tenseVoice: MusicVoiceProfile;
  anthemVoice: MusicVoiceProfile;
  sourceTitles: [
    string, // 0: Town Theme
    string, // 1: Route Adventure
    string, // 2: Vectormon Center
    string, // 3: Gym Challenger
    string, // 4: Anime TV Interlude
    string, // 5: Bicycle / Turbo Dash
    string, // 6: Rival / Trainer Clash
    string, // 7: Mart / Bazaar Swing
    string, // 8: Twilight / Landmark
    string, // 9: Town Victory Parade
  ];
}

// 10 distinct, richly composed 8-bar (128-step) role templates in C major / A minor.
// Transposed per town's authentic Red/Blue key and varied deterministically by town index
// so every single one of the 100 tracks has a distinct melody, harmony, bass, and groove.
interface RoleTemplate {
  suffix: string;
  isMinor: boolean;
  bpmDelta: number;
  feel: ArcadeTrackDef['feel'];
  arpStyle: ArpStyle;
  drumPattern: number[];
  drumStyle: ArcadeTrackDef['drumStyle'];
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  arpPattern: number[];
  leadPattern: number[];
  swing?: number;
  sidechain?: boolean;
  hasVibratoVox?: boolean;
  melody: Array<number | null>;
  counter: Array<number | null>;
  bass: Array<number | null>;
}

const ROLE_TEMPLATES: RoleTemplate[] = [
  // 0: Town Morning Theme (Pallet / Vermilion / Cerulean gentle Game Boy pulse)
  {
    suffix: 'Town Theme',
    isMinor: false,
    bpmDelta: 0,
    feel: 'chiptune_8',
    arpStyle: 'psg_square',
    drumPattern: DRUM_SNES_COZY,
    drumStyle: 'chiptune',
    leadWave: 'square',
    bassWave: 'triangle',
    arpPattern: STD_ARP,
    leadPattern: [0, 1, 2, -1, 3, 2, 1, -1, 2, 1, 0, -1, 1, 2, 3, -1],
    melody: seq(
      phrase('C5 . D5 E5 | G5 _ . E5 | D5 _ . C5 | D5 _ . .'),
      phrase('E5 . F5 G5 | A5 _ . G5 | F5 _ E5 D5 | E5 _ . .'),
      phrase('G5 . E5 C5 | D5 _ . F5 | E5 _ C5 A4 | G4 _ . .'),
      phrase('C5 _ E5 G5 | A5 _ G5 E5 | D5 _ F5 D5 | C5 _ . .'),
      phrase('E5 _ G5 C6 | B5 _ A5 G5 | A5 _ F5 C5 | D5 _ . .'),
      phrase('G5 _ F5 E5 | D5 _ E5 F5 | E5 _ G5 E5 | D5 _ . .'),
      phrase('C5 . E5 G5 | A5 _ . C6 | G5 _ E5 C5 | F5 _ E5 D5'),
      phrase('C5 _ D5 E5 | G5 _ F5 D5 | C5 _ . . | . . . .'),
    ),
    counter: seq(
      phrase('E4 . . G4 | . . E4 . | F4 . . A4 | . . F4 .'),
      phrase('G4 . . B4 | . . G4 . | E4 . . G4 | . . E4 .'),
      phrase('A4 . . C5 | . . A4 . | F4 . . A4 | . . F4 .'),
      phrase('G4 . . B4 | . . G4 . | E4 . . G4 | . . C4 .'),
      phrase('G4 . C5 . | E5 . C5 . | F4 . A4 . | C5 . A4 .'),
      phrase('G4 . B4 . | D5 . B4 . | C5 . E5 . | G4 . B4 .'),
      phrase('E4 . G4 . | F4 . A4 . | E4 . G4 . | D4 . F4 .'),
      phrase('E4 . G4 . | F4 . D4 . | E4 _ . . | . . . .'),
    ),
    bass: seq(
      phrase('C3 . . G2 | C3 . . . | F2 . . C3 | F2 . . .'),
      phrase('G2 . . D3 | G2 . . . | C3 . . G2 | C3 . . .'),
      phrase('A2 . . E3 | A2 . . . | F2 . . C3 | F2 . . .'),
      phrase('G2 . . D3 | G2 . . . | C3 . G2 . | C3 . . .'),
      phrase('C3 . G2 . | E3 . G2 . | F2 . C3 . | A2 . C3 .'),
      phrase('G2 . D3 . | B2 . D3 . | C3 . G2 . | G2 . . .'),
      phrase('A2 . E3 . | F2 . C3 . | C3 . G2 . | G2 . D3 .'),
      phrase('C3 . G2 . | G2 . B2 . | C3 _ . . | . . . .'),
    ),
  },
  // 1: Route Adventure March (Route 1 / Route 3 / Route 11 cheerful march)
  {
    suffix: 'Route March',
    isMinor: false,
    bpmDelta: 12,
    feel: 'chiptune_8',
    arpStyle: 'fast_chip',
    drumPattern: DRUM_NES_DRIVE,
    drumStyle: 'chiptune',
    leadWave: 'square',
    bassWave: 'square',
    arpPattern: FAST_ARP,
    leadPattern: [3, 2, 1, 2, 3, -1, 0, 2, 3, 2, 1, 0, 2, -1, 1, -1],
    melody: seq(
      phrase('G4 C5 D5 E5 | G5 _ E5 C5 | F5 _ E5 D5 | E5 _ . .'),
      phrase('G4 C5 D5 E5 | A5 _ G5 F5 | E5 _ D5 C5 | D5 _ . .'),
      phrase('E5 _ G5 C6 | B5 _ G5 E5 | A5 _ F5 C5 | G5 _ . .'),
      phrase('F5 _ E5 D5 | C5 _ D5 E5 | D5 _ G4 B4 | C5 _ . .'),
      phrase('C5 . G5 E5 | C6 . G5 E5 | A5 . F5 C5 | F5 . A5 C6'),
      phrase('G5 . D5 B4 | G4 . B4 D5 | C5 . E5 G5 | G5 . . .'),
      phrase('E5 _ F5 G5 | A5 _ G5 F5 | E5 _ C5 E5 | D5 _ G4 .'),
      phrase('C5 . D5 E5 | F5 . G5 A5 | G5 _ E5 D5 | C5 _ . .'),
    ),
    counter: seq(
      phrase('E4 . G4 . | C5 . G4 . | A4 . C5 . | G4 . E4 .'),
      phrase('E4 . G4 . | C5 . A4 . | G4 . E4 . | F4 . D4 .'),
      phrase('G4 . C5 . | E5 . C5 . | C5 . A4 . | B4 . G4 .'),
      phrase('A4 . F4 . | E4 . G4 . | F4 . D4 . | E4 . . .'),
      phrase('G4 . E4 . | G4 . E4 . | F4 . C4 . | F4 . A4 .'),
      phrase('B4 . G4 . | B4 . G4 . | E4 . G4 . | D5 . B4 .'),
      phrase('C5 . D5 . | C5 . A4 . | G4 . E4 . | F4 . D4 .'),
      phrase('E4 . F4 . | A4 . C5 . | B4 . G4 . | E4 _ . .'),
    ),
    bass: seq(
      phrase('C3 . G2 . | C3 . G2 . | F2 . C3 . | C3 . G2 .'),
      phrase('C3 . G2 . | F2 . C3 . | G2 . D3 . | G2 . B2 .'),
      phrase('C3 . G2 . | E3 . G2 . | F2 . C3 . | G2 . D3 .'),
      phrase('F2 . C3 . | C3 . G2 . | G2 . D3 . | C3 . . .'),
      phrase('C3 G2 C3 G2 | E3 G2 C3 G2 | F2 C3 F2 C3 | F2 A2 C3 A2'),
      phrase('G2 D3 G2 D3 | G2 B2 D3 B2 | C3 G2 C3 G2 | G2 D3 G2 .'),
      phrase('C3 . G2 . | F2 . C3 . | C3 . G2 . | G2 . D3 .'),
      phrase('C3 . G2 . | F2 . D2 . | G2 . B2 . | C3 _ . .'),
    ),
  },
  // 2: Vectormon Center Lullaby (warm bell / music-box healing rest)
  {
    suffix: 'V-Center Lullaby',
    isMinor: false,
    bpmDelta: -14,
    feel: 'chiptune_16',
    arpStyle: 'bell',
    drumPattern: DRUM_SNES_COZY,
    drumStyle: 'chiptune',
    leadWave: 'triangle',
    bassWave: 'triangle',
    arpPattern: STD_ARP,
    leadPattern: [2, -1, 3, -1, 2, -1, 1, -1, 0, -1, 1, -1, 2, -1, -1, -1],
    melody: seq(
      phrase('G5 _ . C5 | G5 _ . A5 | F5 _ . . | . . E5 D5'),
      phrase('E5 _ . C5 | G5 _ . E5 | D5 _ . . | . . . .'),
      phrase('G5 _ . C5 | E5 _ . G5 | F5 _ . A5 | G5 _ . .'),
      phrase('A5 _ . G5 | F5 _ . E5 | D5 _ . B4 | C5 _ . .'),
      phrase('E5 _ F5 G5 | A5 _ . G5 | F5 _ E5 D5 | E5 _ . .'),
      phrase('C5 _ D5 E5 | F5 _ . E5 | D5 _ C5 B4 | D5 _ . .'),
      phrase('G5 _ . E5 | C6 _ . A5 | G5 _ . F5 | E5 _ . .'),
      phrase('F5 _ . E5 | D5 _ . B4 | C5 _ . . | . . . .'),
    ),
    counter: seq(
      phrase('E5 . . . | C5 . . . | A4 . . . | F4 . . .'),
      phrase('G4 . . . | E4 . . . | B4 . . . | G4 . . .'),
      phrase('C5 . . . | E5 . . . | C5 . . . | B4 . . .'),
      phrase('C5 . . . | A4 . . . | G4 . . . | E4 . . .'),
      phrase('G4 . . . | C5 . . . | A4 . . . | G4 . . .'),
      phrase('E4 . . . | A4 . . . | F4 . . . | G4 . . .'),
      phrase('C5 . . . | E5 . . . | D5 . . . | C5 . . .'),
      phrase('A4 . . . | G4 . . . | E4 _ . . | . . . .'),
    ),
    bass: seq(
      phrase('C3 . . . | C3 . . . | F2 . . . | F2 . . .'),
      phrase('G2 . . . | G2 . . . | C3 . . . | G2 . . .'),
      phrase('C3 . . . | E3 . . . | F2 . . . | G2 . . .'),
      phrase('F2 . . . | C3 . . . | G2 . . . | C3 . . .'),
      phrase('C3 . . . | A2 . . . | F2 . . . | C3 . . .'),
      phrase('A2 . . . | F2 . . . | G2 . . . | G2 . . .'),
      phrase('C3 . . . | A2 . . . | F2 . . . | C3 . . .'),
      phrase('F2 . . . | G2 . . . | C3 _ . . | . . . .'),
    ),
  },
  // 3: Gym Challenger Tension (inside Gym hall before facing the Leader)
  {
    suffix: 'Gym Hall Theme',
    isMinor: true,
    bpmDelta: 16,
    feel: 'symphonic_rock',
    arpStyle: 'harpsichord',
    drumPattern: DRUM_SYMPHONIC_ROCK,
    drumStyle: 'rock',
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    arpPattern: SHRED_ARP,
    leadPattern: [0, 3, 2, 3, 1, 3, 2, 3, 0, 2, 3, 1, 2, 3, 2, -1],
    melody: seq(
      phrase('A4 _ C5 E5 | A5 _ . G5 | F5 _ . E5 | D5 _ . .'),
      phrase('E5 _ G5 B5 | E6 _ . D6 | C6 _ B5 A5 | G#5 _ . .'),
      phrase('A5 . E5 C5 | A4 . C5 E5 | F5 . C5 A4 | F4 . A4 C5'),
      phrase('D5 . F5 A5 | D6 . A5 F5 | E5 _ . G#5 | A5 _ . .'),
      phrase('C6 _ B5 A5 | G5 _ F5 E5 | F5 _ G5 A5 | E5 _ . .'),
      phrase('D5 _ E5 F5 | G5 _ A5 B5 | C6 _ B5 A5 | B5 _ . .'),
      phrase('A5 _ . E5 | C6 _ . A5 | G5 _ . F5 | E5 _ . .'),
      phrase('F5 _ E5 D5 | E5 _ G#5 B5 | A5 _ . . | . . . .'),
    ),
    counter: seq(
      phrase('C5 . E5 . | A5 . E5 . | A4 . C5 . | F5 . C5 .'),
      phrase('B4 . E5 . | G5 . E5 . | E5 . A5 . | B4 . E5 .'),
      phrase('E5 . C5 . | A4 . E5 . | C5 . A4 . | F4 . C5 .'),
      phrase('A4 . D5 . | F5 . D5 . | B4 . D5 . | C5 . E5 .'),
      phrase('E5 . A5 . | B4 . E5 . | C5 . F5 . | B4 . E5 .'),
      phrase('A4 . D5 . | B4 . G5 . | E5 . A5 . | D5 . G#5 .'),
      phrase('C5 . E5 . | E5 . A5 . | B4 . D5 . | B4 . E5 .'),
      phrase('A4 . C5 . | B4 . D5 . | C5 _ . . | . . . .'),
    ),
    bass: seq(
      phrase('A1 A2 A1 A2 | A1 A2 G1 F1 | F1 F2 F1 F2 | D1 D2 D1 D2'),
      phrase('E1 E2 E1 E2 | E1 E2 D1 C1 | A1 A2 A1 A2 | E1 E2 G#1 B1'),
      phrase('A1 . A2 . | A1 . E2 . | F1 . F2 . | F1 . C2 .'),
      phrase('D1 . D2 . | D1 . A2 . | E1 . E2 . | A1 . . .'),
      phrase('A1 A2 G1 G2 | F1 F2 E1 E2 | F1 F2 F1 F2 | E1 E2 E1 .'),
      phrase('D1 D2 D1 D2 | G1 G2 G1 G2 | A1 A2 A1 A2 | E1 E2 G#1 B1'),
      phrase('A1 . E2 . | A1 . C2 . | G1 . F1 . | E1 . . .'),
      phrase('D1 . F1 . | E1 . G#1 . | A1 _ . . | . . . .'),
    ),
  },
  // 4: Anime TV Interlude ("Who's That Vectormon?" bouncy 90s TV pop hook)
  {
    suffix: 'TV Interlude',
    isMinor: false,
    bpmDelta: 10,
    feel: 'chiptune_16',
    arpStyle: 'sparkle',
    drumPattern: DRUM_BREAKBEAT_90S,
    drumStyle: 'breakbeat',
    leadWave: 'square',
    bassWave: 'triangle',
    arpPattern: FAST_ARP,
    leadPattern: [3, 3, -1, 2, 3, -1, 1, 2, 3, -1, 2, 1, 3, -1, 2, -1],
    melody: seq(
      phrase('C5 . E5 . | G5 . . E5 | A5 . G5 . | F5 . . .'),
      phrase('D5 . F5 . | A5 . . F5 | G5 . F5 . | E5 . . .'),
      phrase('C5 E5 G5 C6 | . G5 E5 C5 | F5 . A5 . | C6 . . .'),
      phrase('G5 . F5 E5 | D5 . G5 . | C5 _ . . | . . . .'),
      phrase('E5 . G5 . | A5 . G5 E5 | F5 . A5 . | B5 . . .'),
      phrase('C6 . B5 A5 | G5 . E5 C5 | D5 . F5 A5 | G5 . . .'),
      phrase('G5 A5 B5 C6 | . A5 G5 E5 | F5 . E5 D5 | E5 . . .'),
      phrase('G5 . C6 . | B5 . G5 . | C6 _ . . | . . . .'),
    ),
    counter: seq(
      phrase('E4 . G4 . | C5 . . G4 | C5 . E5 . | A4 . . .'),
      phrase('F4 . A4 . | D5 . . A4 | B4 . D5 . | G4 . . .'),
      phrase('G4 . C5 . | E5 . C5 . | A4 . C5 . | F5 . . .'),
      phrase('B4 . D5 . | F4 . B4 . | E4 _ . . | . . . .'),
      phrase('G4 . C5 . | C5 . E5 . | A4 . C5 . | D5 . . .'),
      phrase('E5 . G5 . | C5 . G4 . | F4 . A4 . | B4 . . .'),
      phrase('B4 . D5 . | C5 . E5 . | A4 . G4 . | G4 . . .'),
      phrase('E5 . G5 . | D5 . B4 . | E5 _ . . | . . . .'),
    ),
    bass: seq(
      phrase('C3 . G2 . | C3 . E2 . | F2 . C3 . | F2 . A2 .'),
      phrase('D2 . A2 . | D2 . F2 . | G2 . D3 . | G2 . B2 .'),
      phrase('C3 . G2 . | E3 . G2 . | F2 . C3 . | F2 . . .'),
      phrase('G2 . D3 . | G2 . B2 . | C3 _ . . | . . . .'),
      phrase('C3 . E3 . | A2 . C3 . | F2 . A2 . | G2 . B2 .'),
      phrase('C3 . G2 . | E3 . C3 . | D2 . A2 . | G2 . . .'),
      phrase('G2 . B2 . | A2 . E3 . | F2 . G2 . | C3 . . .'),
      phrase('C3 . E3 . | G2 . B2 . | C3 _ . . | . . . .'),
    ),
  },
  // 5: Bicycle / Turbo Dash (iconic brisk Kanto Bike theme momentum!)
  {
    suffix: 'Cycle Dash',
    isMinor: false,
    bpmDelta: 26,
    feel: 'chiptune_16',
    arpStyle: 'fast_chip',
    drumPattern: DRUM_GENESIS_SPEED,
    drumStyle: 'chiptune',
    leadWave: 'square',
    bassWave: 'sawtooth',
    arpPattern: SHRED_ARP,
    leadPattern: [0, 2, 3, 2, 1, 2, 3, 0, 2, 3, 1, 2, 3, 2, 0, -1],
    melody: seq(
      phrase('C5 E5 G5 C6 | B5 G5 E5 G5 | A5 F5 C5 F5 | G5 E5 C5 .'),
      phrase('D5 F5 A5 D6 | C6 A5 F5 A5 | G5 B5 D6 B5 | G5 . . .'),
      phrase('C6 G5 E5 C5 | D5 F5 A5 C6 | B5 G5 D5 G5 | C6 . G5 .'),
      phrase('A5 F5 C5 F5 | G5 E5 C5 E5 | F5 D5 B4 D5 | C5 . . .'),
      phrase('E5 G5 C6 E6 | D6 C6 B5 A5 | F5 A5 C6 F6 | E6 D6 C6 .'),
      phrase('G5 B5 D6 G6 | F6 E6 D6 C6 | B5 D6 G6 F6 | E6 . . .'),
      phrase('C6 . B5 . | A5 . G5 . | F5 . G5 . | A5 . B5 .'),
      phrase('C6 G5 E5 G5 | F5 D5 G5 B5 | C6 _ . . | . . . .'),
    ),
    counter: seq(
      phrase('E4 G4 C5 E5 | G4 B4 D5 G5 | F4 A4 C5 F5 | E4 G4 C5 .'),
      phrase('F4 A4 D5 F5 | A4 C5 F5 A5 | B4 D5 G5 B5 | D5 . . .'),
      phrase('E5 C5 G4 E4 | F4 A4 C5 F5 | G4 B4 D5 G5 | E5 . C5 .'),
      phrase('C5 A4 F4 C4 | G4 E4 C4 G4 | D5 B4 G4 D4 | E4 . . .'),
      phrase('G4 C5 E5 G5 | G4 B4 D5 G5 | A4 C5 F5 A5 | G4 C5 E5 .'),
      phrase('B4 D5 G5 B5 | A4 C5 F5 A5 | G4 B4 D5 G5 | C5 . . .'),
      phrase('E5 . D5 . | C5 . B4 . | A4 . B4 . | C5 . D5 .'),
      phrase('E5 C5 G4 C5 | A4 F4 B4 D5 | E5 _ . . | . . . .'),
    ),
    bass: seq(
      phrase('C3 G2 C3 G2 | E3 G2 E3 G2 | F2 C3 F2 C3 | C3 G2 C3 .'),
      phrase('D2 A2 D2 A2 | F2 C3 F2 C3 | G2 D3 G2 D3 | G2 B2 D3 .'),
      phrase('C3 G2 C3 G2 | F2 C3 F2 C3 | G2 D3 G2 D3 | C3 G2 C3 .'),
      phrase('F2 C3 F2 C3 | C3 G2 C3 G2 | G2 D3 G2 D3 | C3 G2 C3 .'),
      phrase('C3 C2 C3 C2 | G2 G1 G2 G1 | F2 F1 F2 F1 | C3 C2 C3 .'),
      phrase('G2 G1 G2 G1 | F2 F1 F2 F1 | G2 G1 G2 G1 | C3 C2 C3 .'),
      phrase('C3 . G2 . | F2 . E2 . | D2 . E2 . | F2 . G2 .'),
      phrase('C3 G2 C3 G2 | F2 D2 G2 B2 | C3 _ . . | . . . .'),
    ),
  },
  // 6: Rival & Trainer Skirmish (fast 16-bit anime action cue!)
  {
    suffix: 'Rival Clash',
    isMinor: true,
    bpmDelta: 30,
    feel: 'chiptune_16',
    arpStyle: 'fast_chip',
    drumPattern: DRUM_ANIME_OP_ROCK,
    drumStyle: 'rock',
    leadWave: 'square',
    bassWave: 'sawtooth',
    arpPattern: SHRED_ARP,
    leadPattern: [3, 2, 3, 1, 2, -1, 3, 2, 0, 1, 2, 3, 2, -1, 3, -1],
    hasVibratoVox: true,
    melody: seq(
      phrase('A5 E5 A5 B5 | C6 _ B5 A5 | G5 D5 G5 A5 | B5 _ . .'),
      phrase('F5 C5 F5 G5 | A5 _ G5 F5 | E5 _ G#5 B5 | E6 _ . .'),
      phrase('C6 B5 A5 G5 | F5 G5 A5 B5 | C6 _ A5 E5 | A5 _ . .'),
      phrase('D6 C6 B5 A5 | G5 F5 E5 D5 | E5 _ B5 G#5 | A5 _ . .'),
      phrase('E6 _ . D6 | C6 _ B5 A5 | G5 _ . F5 | E5 _ . .'),
      phrase('F5 _ G5 A5 | G5 _ A5 B5 | C6 _ D6 E6 | B5 _ . .'),
      phrase('A5 . C6 E6 | F6 . E6 D6 | E6 . C6 A5 | B5 . G#5 E5'),
      phrase('A5 _ E5 C5 | B4 _ G#4 E4 | A4 _ . . | . . . .'),
    ),
    counter: seq(
      phrase('E5 C5 E5 G5 | A5 . G5 E5 | D5 B4 D5 F5 | G5 . . .'),
      phrase('C5 A4 C5 E5 | F5 . E5 C5 | B4 . E5 G#5 | B5 . . .'),
      phrase('A5 G5 F5 E5 | D5 E5 F5 G5 | A5 . E5 C5 | E5 . . .'),
      phrase('B5 A5 G5 F5 | E5 D5 C5 B4 | B4 . G#5 E5 | E5 . . .'),
      phrase('C6 . . B5 | A5 . G5 F5 | E5 . . D5 | B4 . . .'),
      phrase('C5 . E5 F5 | D5 . F5 G5 | E5 . A5 C6 | G#5 . . .'),
      phrase('E5 . A5 C6 | D6 . C6 B5 | C6 . A5 E5 | G#5 . E5 B4'),
      phrase('E5 . C5 A4 | G#4 . E4 B3 | C4 _ . . | . . . .'),
    ),
    bass: seq(
      phrase('A1 A2 A1 A2 | A1 A2 A1 A2 | G1 G2 G1 G2 | G1 G2 G1 G2'),
      phrase('F1 F2 F1 F2 | F1 F2 F1 F2 | E1 E2 E1 E2 | E1 G#1 B1 E2'),
      phrase('A1 A2 G1 G2 | F1 F2 G1 G2 | A1 A2 E2 E1 | A1 A2 A1 .'),
      phrase('D1 D2 D1 D2 | G1 G2 G1 G2 | E1 E2 G#1 B1 | A1 A2 A1 .'),
      phrase('A1 A1 A2 A1 | A1 G1 F1 E1 | G1 G1 G2 G1 | E1 E2 E1 .'),
      phrase('F1 F2 F1 F2 | G1 G2 G1 G2 | A1 A2 A1 A2 | E1 E2 G#1 B1'),
      phrase('A1 A2 A1 A2 | D1 D2 D1 D2 | E1 E2 E1 E2 | E1 E2 G#1 B1'),
      phrase('A1 . E2 . | E1 . G#1 . | A1 _ . . | . . . .'),
    ),
  },
  // 7: Mart & Market Groove (playful swung chip jazz like Celadon/Game Corner!)
  {
    suffix: 'Mart Groove',
    isMinor: false,
    bpmDelta: 6,
    feel: 'chiptune_16',
    arpStyle: 'sparkle',
    drumPattern: DRUM_GENESIS_FUNK,
    drumStyle: 'chiptune',
    leadWave: 'triangle',
    bassWave: 'square',
    arpPattern: STD_ARP,
    leadPattern: [0, 2, 1, 3, 2, -1, 1, 0, 2, 3, 1, -1, 0, 2, 1, -1],
    swing: 0.14,
    melody: seq(
      phrase('E5 . G5 A5 | G5 . E5 C5 | D5 . F5 A5 | G5 . . .'),
      phrase('C5 . E5 G5 | B5 . A5 G5 | F5 . D5 B4 | C5 . . .'),
      phrase('A5 . F5 C5 | G5 . E5 C5 | F5 . A5 C6 | B5 . . .'),
      phrase('G5 . F5 E5 | D5 . F5 G5 | E5 . C5 E5 | G5 . . .'),
      phrase('C6 . A5 G5 | F5 . A5 C6 | B5 . G5 D5 | G5 . . .'),
      phrase('E5 . C5 E5 | F5 . A5 F5 | G5 . B5 D6 | C6 . . .'),
      phrase('G5 . E5 C5 | A5 . F5 D5 | G5 . E5 C5 | B4 . D5 G5'),
      phrase('C5 . E5 G5 | D5 . F5 G5 | C5 _ . . | . . . .'),
    ),
    counter: seq(
      phrase('C5 . . . | E5 . . . | A4 . . . | B4 . . .'),
      phrase('G4 . . . | C5 . . . | A4 . . . | G4 . . .'),
      phrase('C5 . . . | G4 . . . | A4 . . . | D5 . . .'),
      phrase('B4 . . . | A4 . . . | G4 . . . | B4 . . .'),
      phrase('E5 . . . | C5 . . . | D5 . . . | B4 . . .'),
      phrase('G4 . . . | A4 . . . | B4 . . . | E5 . . .'),
      phrase('E4 . . . | F4 . . . | E4 . . . | D4 . . .'),
      phrase('G4 . . . | F4 . . . | E4 _ . . | . . . .'),
    ),
    bass: seq(
      phrase('C3 . E2 . | G2 . A2 . | F2 . A2 . | G2 . B2 .'),
      phrase('C3 . E2 . | G2 . E2 . | F2 . G2 . | C3 . G2 .'),
      phrase('F2 . C3 . | C3 . G2 . | F2 . D2 . | G2 . D3 .'),
      phrase('G2 . B2 . | F2 . G2 . | C3 . E2 . | G2 . . .'),
      phrase('A2 . E3 . | F2 . C3 . | G2 . D3 . | G2 . B2 .'),
      phrase('C3 . G2 . | F2 . C3 . | G2 . B2 . | C3 . . .'),
      phrase('C3 . G2 . | F2 . D2 . | C3 . E2 . | G2 . B2 .'),
      phrase('C3 . G2 . | G2 . B2 . | C3 _ . . | . . . .'),
    ),
  },
  // 8: Twilight / Hidden Landmark (Lavender Town / Cave / Shrine eerie minor pulse)
  {
    suffix: 'Twilight Echo',
    isMinor: true,
    bpmDelta: -6,
    feel: 'orchestral',
    arpStyle: 'music_box',
    drumPattern: DRUM_SOULS_DIRGE,
    drumStyle: 'chiptune',
    leadWave: 'triangle',
    bassWave: 'triangle',
    arpPattern: STD_ARP,
    leadPattern: [0, -1, 3, -1, 2, -1, 1, -1, 0, -1, 2, -1, 1, -1, -1, -1],
    hasVibratoVox: true,
    melody: seq(
      phrase('A4 . E5 . | C5 . B4 . | A4 _ . . | . . G4 F4'),
      phrase('E4 . B4 . | G4 . F4 . | E4 _ . . | . . . .'),
      phrase('A4 . E5 . | F5 . E5 . | D5 _ . . | . . C5 B4'),
      phrase('C5 . E5 . | B4 . G#4 . | A4 _ . . | . . . .'),
      phrase('C5 . G5 . | F5 . E5 . | D5 _ . . | . . F5 E5'),
      phrase('D5 . A5 . | G5 . F5 . | E5 _ . . | . . . .'),
      phrase('E5 . C5 . | A4 . C5 . | D5 . B4 . | G#4 . B4 .'),
      phrase('A4 _ . . | . . E4 . | A4 _ . . | . . . .'),
    ),
    counter: seq(
      phrase('E5 . C5 . | E5 . C5 . | E5 . C5 . | E5 . C5 .'),
      phrase('B4 . G4 . | B4 . G4 . | B4 . G4 . | B4 . G4 .'),
      phrase('A4 . F4 . | A4 . F4 . | A4 . F4 . | A4 . F4 .'),
      phrase('B4 . G#4 . | B4 . G#4 . | C5 . A4 . | C5 . A4 .'),
      phrase('G5 . E5 . | G5 . E5 . | F5 . D5 . | F5 . D5 .'),
      phrase('F5 . D5 . | F5 . D5 . | E5 . B4 . | E5 . B4 .'),
      phrase('C5 . A4 . | C5 . A4 . | B4 . G#4 . | B4 . G#4 .'),
      phrase('C5 . A4 . | B4 . G#4 . | C5 _ . . | . . . .'),
    ),
    bass: seq(
      phrase('A2 . . . | . . E2 . | A2 . . . | . . . .'),
      phrase('E2 . . . | . . B1 . | E2 . . . | . . . .'),
      phrase('F2 . . . | . . C2 . | D2 . . . | . . . .'),
      phrase('E2 . . . | . . G#1 . | A2 . . . | . . . .'),
      phrase('C2 . . . | . . G2 . | D2 . . . | . . . .'),
      phrase('F2 . . . | . . D2 . | E2 . . . | . . . .'),
      phrase('A2 . . . | F2 . . . | D2 . . . | E2 . . .'),
      phrase('A2 . . . | E2 . . . | A2 _ . . | . . . .'),
    ),
  },
  // 9: Town Victory Parade (Indigo Plateau / Hall of Fame uplifting finale)
  {
    suffix: 'League Fanfare',
    isMinor: false,
    bpmDelta: 20,
    feel: 'symphonic_rock',
    arpStyle: 'bell',
    drumPattern: DRUM_LIBERATION_G5,
    drumStyle: 'rock',
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    arpPattern: FAST_ARP,
    leadPattern: [3, -1, 2, -1, 1, 2, 3, -1, 2, -1, 1, -1, 2, -1, 3, -1],
    hasVibratoVox: true,
    melody: seq(
      phrase('C5 _ E5 G5 | C6 _ . B5 | A5 _ G5 F5 | G5 _ . .'),
      phrase('F5 _ A5 C6 | G5 _ B5 D6 | E6 _ D6 C6 | B5 _ . .'),
      phrase('C6 _ . G5 | A5 _ . E5 | F5 _ G5 A5 | G5 _ . .'),
      phrase('E5 _ G5 C6 | D6 _ B5 G5 | C6 _ . . | . . . .'),
      phrase('A5 _ C6 F6 | E6 _ D6 C6 | B5 _ D6 G6 | F6 _ . .'),
      phrase('E6 _ C6 G5 | F6 _ D6 A5 | G6 _ E6 C6 | D6 _ . .'),
      phrase('C6 _ D6 E6 | F6 _ E6 D6 | E6 _ C6 G5 | B5 _ D6 G6'),
      phrase('C6 _ . G5 | E5 _ G5 B5 | C6 _ . . | . . . .'),
    ),
    counter: seq(
      phrase('E4 . G4 . | E5 . G4 . | C5 . F5 . | B4 . G4 .'),
      phrase('A4 . C5 . | B4 . D5 . | G5 . E5 . | D5 . B4 .'),
      phrase('E5 . C5 . | C5 . A4 . | A4 . C5 . | B4 . G4 .'),
      phrase('G4 . C5 . | B4 . D5 . | E5 _ . . | . . . .'),
      phrase('C5 . F5 . | G5 . E5 . | D5 . G5 . | A5 . F5 .'),
      phrase('G5 . E5 . | A5 . F5 . | B5 . G5 . | F5 . D5 .'),
      phrase('E5 . G5 . | A5 . F5 . | G5 . E5 . | D5 . G5 .'),
      phrase('E5 . C5 . | G4 . B4 . | E5 _ . . | . . . .'),
    ),
    bass: seq(
      phrase('C2 C3 C2 C3 | C2 E2 G2 C3 | F1 F2 F1 F2 | G1 G2 G1 G2'),
      phrase('F1 F2 F1 F2 | G1 G2 G1 G2 | C2 C3 C2 C3 | G1 G2 B1 D2'),
      phrase('C2 C3 C2 C3 | A1 A2 A1 A2 | F1 F2 F1 F2 | G1 G2 G1 G2'),
      phrase('C2 C3 C2 C3 | G1 G2 B1 D2 | C2 _ . . | . . . .'),
      phrase('F1 F2 F1 F2 | C2 C3 C2 C3 | G1 G2 G1 G2 | D1 D2 D1 D2'),
      phrase('C2 C3 C2 C3 | F1 F2 F1 F2 | G1 G2 G1 G2 | G1 G2 F1 D1'),
      phrase('C2 C3 C2 C3 | F1 F2 F1 F2 | C2 C3 E2 G2 | G1 G2 B1 D2'),
      phrase('C2 . G1 . | G1 . B1 . | C2 _ . . | . . . .'),
    ),
  },
];

// Authentic Pokémon Red/Blue keys & tempos mapped onto all 10 STRIKEVECTOR Vectormon Towns
const TOWN_BLUEPRINTS: TownMusicBlueprint[] = [
  {
    index: 1,
    name: 'New Vector Town',
    keyOffset: -5, // G Major (Pallet Town!)
    baseBpm: 121,
    majorProg: ['G', 'C', 'D', 'G', 'Em', 'C', 'D', 'G'],
    minorProg: ['Em', 'C', 'D', 'B', 'Am', 'C', 'B', 'Em'],
    brightVoice: 'nes_2a03',
    cozyVoice: 'snes_spc700',
    tenseVoice: 'dragon_ball_rock',
    anthemVoice: 'one_piece_brass',
    sourceTitles: [
      'Pallet Breeze · Morning Hill',
      'Route 1 · Tall Grass Step',
      'Lab Lullaby · Prof. Mon’s Care',
      'Gadget Gym · First Badge Trial',
      'Who’s That Vectormon? (Pallet)',
      'Starter Sprint · Meadow Dash',
      'Rival Kai · Lab Showdown',
      'Mom’s Tea · Porch Swing',
      'Twilight Hill · Stars Over Home',
      'First Horizon · Journey Begins',
    ],
  },
  {
    index: 2,
    name: 'Neon Harbor',
    keyOffset: -3, // A Major (Vermilion City!)
    baseBpm: 124,
    majorProg: ['A', 'D', 'E', 'A', 'F#m', 'D', 'E', 'A'],
    minorProg: ['F#m', 'D', 'E', 'C#', 'Bm', 'D', 'C#', 'F#m'],
    brightVoice: 'nes_2a03',
    cozyVoice: 'snes_spc700',
    tenseVoice: 'cyberpunk_synth',
    anthemVoice: 'one_piece_brass',
    sourceTitles: [
      'Vermilion Docks · Tideline',
      'Coastal Route · Salt Air March',
      'Harbor V-Center · Anchor Rest',
      'Surge Pier · Volt Gym Entry',
      'S.S. Anne Fanfare (TV Mix)',
      'Boardwalk Bike · Neon Sprint',
      'Jinx Spark · Dockside Duel',
      'Sailor’s Mart · Wharf Groove',
      'Lighthouse Fog · Sea Echo',
      'Harbor Parade · Surge Victory',
    ],
  },
  {
    index: 3,
    name: 'Timber Ridge',
    keyOffset: 4, // E Major (Viridian / Pewter City!)
    baseBpm: 134,
    majorProg: ['E', 'A', 'B', 'E', 'C#m', 'A', 'B', 'E'],
    minorProg: ['C#m', 'A', 'B', 'G#', 'F#m', 'A', 'G#', 'C#m'],
    brightVoice: 'snes_spc700',
    cozyVoice: 'nes_2a03',
    tenseVoice: 'dark_souls_organ',
    anthemVoice: 'one_piece_brass',
    sourceTitles: [
      'Viridian Pine · Timber Dawn',
      'Deep Woods · Leaf Trail March',
      'Ranger Lodge · Hearth Healing',
      'Ironwood Gym · Stone Pillars',
      'Campfire Crew (TV Interlude)',
      'Canopy Trail · Ridge Cycle',
      'Artorias Oath · Forest Clash',
      'Woodland Mart · Acorn Swing',
      'Mt. Moon Whisper · Cave Echo',
      'Timber Anthem · Badge March',
    ],
  },
  {
    index: 4,
    name: 'Amber Mesa',
    keyOffset: 2, // D Major / D Minor (Cerulean desert remix)
    baseBpm: 130,
    majorProg: ['D', 'G', 'A', 'D', 'Bm', 'G', 'A', 'D'],
    minorProg: ['Bm', 'G', 'A', 'F#', 'Em', 'G', 'F#', 'Bm'],
    brightVoice: 'one_piece_brass',
    cozyVoice: 'snes_spc700',
    tenseVoice: 'dragon_ball_rock',
    anthemVoice: 'dragon_ball_rock',
    sourceTitles: [
      'Mesa Oasis · Canyon Morning',
      'Sandstone Route · Caravan Beat',
      'Oasis V-Center · Shade Rest',
      'Blast Furnace · Mesa Gym',
      'Sunburst Break (TV Cut)',
      'Canyon Bike · Dune Velocity',
      'Cyberdemon Roar · Mesa Clash',
      'Dust Market · Spice Groove',
      'Rock Tunnel · Amber Echo',
      'Ember Crown · Sunset Parade',
    ],
  },
  {
    index: 5,
    name: 'Frostveil Village',
    keyOffset: -7, // F Major (Seafoam / Aurora Peaks)
    baseBpm: 122,
    majorProg: ['F', 'Bb', 'C', 'F', 'Dm', 'Bb', 'C', 'F'],
    minorProg: ['Dm', 'Bb', 'C', 'A', 'Gm', 'Bb', 'A', 'Dm'],
    brightVoice: 'snes_spc700',
    cozyVoice: 'ironmouse_opera',
    tenseVoice: 'vampire_baroque',
    anthemVoice: 'ps1_spu',
    sourceTitles: [
      'Aurora Snow · Frostveil Air',
      'Glacier Pass · Powder March',
      'Ice Cabin · Warm Hearth Song',
      'Thunder Peak · Frost Gym',
      'Snowball Jig (TV Interlude)',
      'Sled Sprint · Glacier Dash',
      'Thor Storm · Blizzard Clash',
      'Cocoa Mart · Frost Groove',
      'Seafoam Cave · Crystal Echo',
      'Frost Anthem · Northern Crown',
    ],
  },
  {
    index: 6,
    name: 'Sunken Citadel',
    keyOffset: -5, // G Major / E Minor (Lavender Town!)
    baseBpm: 126,
    majorProg: ['G', 'D', 'Em', 'C', 'G', 'C', 'D', 'G'],
    minorProg: ['Em', 'C', 'D', 'B', 'Am', 'C', 'B', 'Em'],
    brightVoice: 'vampire_baroque',
    cozyVoice: 'ironmouse_opera',
    tenseVoice: 'dark_souls_organ',
    anthemVoice: 'ps1_spu',
    sourceTitles: [
      'Lavender Mist · Citadel Bells',
      'Ruined Causeway · Fog March',
      'Lantern Haven · Quiet Restore',
      'Spirit Sanctum · Phantom Gym',
      'Haunted Tune (TV Interlude)',
      'Crypt Rush · Shadow Cycle',
      'Hades Verdict · Abyssal Clash',
      'Relic Stall · Dusk Groove',
      'Bell Tower · Lavender Echo',
      'Phantom Rising · Dawn Fanfare',
    ],
  },
  {
    index: 7,
    name: 'Starforge City',
    keyOffset: 4, // E Major (Saffron City!)
    baseBpm: 134,
    majorProg: ['E', 'B', 'C#m', 'A', 'E', 'A', 'B', 'E'],
    minorProg: ['C#m', 'A', 'B', 'G#', 'F#m', 'A', 'G#', 'C#m'],
    brightVoice: 'ym2612_fm',
    cozyVoice: 'cyberpunk_synth',
    tenseVoice: 'matrix_acid',
    anthemVoice: 'xbox_soundstorm',
    sourceTitles: [
      'Saffron Steel · Starforge Day',
      'Magnet Rail · Foundry March',
      'Dynamo Center · Chrome Rest',
      'Alloy Arena · Forge Gym',
      'Silph Co. Jingle (TV Mix)',
      'Turbo Highway · Alloy Dash',
      'Kaido Surge · Iron Clash',
      'Parts Mart · Factory Groove',
      'Power Plant · Volt Echo',
      'Forge Parade · Steel Anthem',
    ],
  },
  {
    index: 8,
    name: 'Crimson Grove',
    keyOffset: -5, // G Major (Celadon / Fuchsia Safari!)
    baseBpm: 134,
    majorProg: ['G', 'Am', 'D', 'G', 'Em', 'Am', 'D', 'G'],
    minorProg: ['Em', 'Am', 'B', 'Em', 'C', 'Am', 'B', 'Em'],
    brightVoice: 'snes_spc700',
    cozyVoice: 'ironmouse_opera',
    tenseVoice: 'vampire_baroque',
    anthemVoice: 'one_piece_brass',
    sourceTitles: [
      'Celadon Maple · Crimson Dawn',
      'Safari Path · Lantern March',
      'Lotus Center · Shrine Healing',
      'Scarlet Gate · Lotus Gym',
      'Game Corner Pop (TV Mix)',
      'Petal Sprint · Shrine Cycle',
      'Muzan Waltz · Blood Moon Clash',
      'Tea Market · Silk Groove',
      'Torii Dusk · Maple Echo',
      'Crimson Blossom · Festival',
    ],
  },
  {
    index: 9,
    name: 'Obsidian Spire',
    keyOffset: -2, // Bb Major / G Minor (Cinnabar Volcano!)
    baseBpm: 136,
    majorProg: ['Bb', 'Eb', 'F', 'Bb', 'Gm', 'Eb', 'F', 'Bb'],
    minorProg: ['Gm', 'Eb', 'F', 'D', 'Cm', 'Eb', 'D', 'Gm'],
    brightVoice: 'dragon_ball_rock',
    cozyVoice: 'ps1_spu',
    tenseVoice: 'dark_souls_organ',
    anthemVoice: 'xbox_soundstorm',
    sourceTitles: [
      'Cinnabar Ridge · Spire Ember',
      'Basalt Road · Magma March',
      'Hearth Vault · Ash Healing',
      'Domain Hall · Eclipse Gym',
      'Prepare For Trouble (TV Cut)',
      'Volcano Dash · Lava Cycle',
      'Sukuna Shrine · Inferno Clash',
      'Forge Bazaar · Cinder Groove',
      'Mansion Crypt · Obsidian Echo',
      'Victory Road · Ember Fanfare',
    ],
  },
  {
    index: 10,
    name: 'Apex Sanctum',
    keyOffset: -7, // F Major (Indigo Plateau!)
    baseBpm: 146,
    majorProg: ['F', 'C', 'Dm', 'Bb', 'F', 'Bb', 'C', 'F'],
    minorProg: ['Dm', 'Bb', 'C', 'A', 'Gm', 'Bb', 'A', 'Dm'],
    brightVoice: 'ps1_spu',
    cozyVoice: 'snes_spc700',
    tenseVoice: 'dark_souls_organ',
    anthemVoice: 'one_piece_brass',
    sourceTitles: [
      'Indigo Plateau · Summit Air',
      'Champion Road · Apex March',
      'Sanctum Suite · Final Rest',
      'League Chamber · Crown Gym',
      'Pokérap Hype (TV Interlude)',
      'Skybridge Dash · Summit Cycle',
      'Aizen Final · Champion Clash',
      'Crown Mart · Royal Groove',
      'Hall of Heroes · Star Echo',
      'Hall of Fame · Grand Finale',
    ],
  },
];

// Subtle per-town rhythmic variation on melody/counter so no two towns ever sound identical
function varyMelody(
  notes: Array<number | null>,
  semitoneShift: number,
  townIdx: number,
  slotIdx: number,
): Array<number | null> {
  const shifted = transpose(notes, semitoneShift);
  // Keep notes comfortably inside MIDI 48..96
  return shifted.map((n, step) => {
    if (n === null || n < 0) return n;
    let v = n;
    while (v < 52) v += 12;
    while (v > 92) v -= 12;
    // Gentle melodic neighbor-step embellishment unique to (town, slot)
    if ((step + townIdx * 3 + slotIdx) % 19 === 0 && v <= 88) {
      return v + (slotIdx % 2 === 0 ? 2 : -2);
    }
    return v;
  });
}

function buildTownTracks(): {
  allTownTracks: ArcadeTrackDef[];
  byTown: Record<number, ArcadeTrackDef[]>;
} {
  const allTownTracks: ArcadeTrackDef[] = [];
  const byTown: Record<number, ArcadeTrackDef[]> = {};

  for (const town of TOWN_BLUEPRINTS) {
    const list: ArcadeTrackDef[] = [];
    for (let slot = 0; slot < 10; slot += 1) {
      const tpl = ROLE_TEMPLATES[slot];
      const prog = tpl.isMinor ? town.minorProg : town.majorProg;
      const chordSet = chords(prog, 4);
      const voiceProfile: MusicVoiceProfile =
        slot === 0 || slot === 1 || slot === 4 || slot === 5
          ? town.brightVoice
          : slot === 2 || slot === 7
            ? town.cozyVoice
            : slot === 3 || slot === 6 || slot === 8
              ? town.tenseVoice
              : town.anthemVoice;

      // Keep BPM tightly within authentic Red/Blue & anime range (106..182)
      const bpm = Math.max(106, Math.min(182, town.baseBpm + tpl.bpmDelta + (slot % 3) * 2));
      const drumPattern = slot === 8 && town.index >= 9 ? DRUM_BAROQUE_GALLOP : tpl.drumPattern;
      const shift = tpl.isMinor ? town.keyOffset : town.keyOffset;

      const track: ArcadeTrackDef = {
        id: `vm_t${town.index}_${String(slot + 1).padStart(2, '0')}`,
        title: `T${town.index} ${town.name} · ${town.sourceTitles[slot]}`,
        theme: 'vectormon',
        voiceProfile,
        arpStyle: tpl.arpStyle,
        bpm,
        feel: tpl.feel,
        roots: chordSet.rootProgression.slice(0, 4) as [number, number, number, number],
        chords: chordSet.chordVoicings.slice(0, 4) as [number[], number[], number[], number[]],
        rootProgression: chordSet.rootProgression,
        chordVoicings: chordSet.chordVoicings,
        arpPattern: tpl.arpPattern,
        leadPattern: tpl.leadPattern,
        leadWave: tpl.leadWave,
        bassWave: tpl.bassWave,
        drumStyle: tpl.drumStyle,
        drumPattern,
        swing: tpl.swing,
        sidechain: tpl.sidechain,
        hasVibratoVox: tpl.hasVibratoVox,
        melodyNotes: varyMelody(tpl.melody, shift, town.index, slot),
        counterNotes: varyMelody(tpl.counter, shift, town.index, slot + 3),
        bassNotes: transpose(tpl.bass, shift).map((n) => {
          if (n === null || n < 0) return n;
          let v = n;
          while (v < 33) v += 12;
          while (v > 55) v -= 12;
          return v;
        }),
      };

      list.push(track);
      allTownTracks.push(track);
    }
    byTown[town.index] = list;
  }

  return { allTownTracks, byTown };
}

const BUILT = buildTownTracks();

/** All 100 per-town tracks (10 unique tracks per town × 10 towns). */
export const VECTORMON_TOWN_TRACKS: ArcadeTrackDef[] = BUILT.allTownTracks;

/** Map from townIndex (1..10) -> array of 10 unique tracks for that town. */
export const VECTORMON_TRACKS_BY_TOWN: Record<number, ArcadeTrackDef[]> = BUILT.byTown;

/**
 * Full Vectormon soundtrack bank (102 tracks total):
 *   [0]      = VECTORMON_MAIN_THEME (Start / Title / Menus)
 *   [1]      = VECTORMON_BOSS_THEME (Boss & Gym Leader Battles)
 *   [2..101] = 100 Town Tracks (10 per town × 10 towns)
 */
export const VECTORMON_MUSIC_BANK: ArcadeTrackDef[] = [
  VECTORMON_MAIN_THEME,
  VECTORMON_BOSS_THEME,
  ...VECTORMON_TOWN_TRACKS,
];

/** Returns the exact index inside `THEMED_MUSIC_BANKS.vectormon` for a town (1..10) and slot (0..9). */
export function getVectormonTownTrackIndex(townIndex: number, slot = 0): number {
  const safeTown = Math.max(1, Math.min(10, Math.floor(townIndex)));
  const safeSlot = ((Math.floor(slot) % 10) + 10) % 10;
  return 2 + (safeTown - 1) * 10 + safeSlot;
}

/** Returns the 10 track indices belonging to a given town (1..10). */
export function getVectormonTownTrackRange(townIndex: number): { start: number; end: number } {
  const safeTown = Math.max(1, Math.min(10, Math.floor(townIndex)));
  const start = 2 + (safeTown - 1) * 10;
  return { start, end: start + 10 };
}

export const VECTORMON_MAIN_THEME_INDEX = 0;
export const VECTORMON_BOSS_THEME_INDEX = 1;
