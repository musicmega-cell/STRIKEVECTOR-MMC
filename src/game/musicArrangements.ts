export type MusicVoiceProfile =
  | 'ym2612_fm'
  | 'snes_spc700'
  | 'nes_2a03'
  | 'ps1_spu'
  | 'xbox_soundstorm'
  | 'cyberpunk_synth'
  | 'ironmouse_opera'
  | 'dark_souls_organ'
  | 'south_park_folk'
  | 'one_piece_brass'
  | 'dragon_ball_rock'
  | 'matrix_acid'
  | 'vampire_baroque';

export type ArpStyle =
  | 'music_box'
  | 'shimmer_chorus'
  | 'harpsichord'
  | 'banjo'
  | 'chug'
  | 'sparkle'
  | 'bell'
  | 'fast_chip'
  | 'psg_square'
  | 'none';

export interface MusicArrangementFields {
  voiceProfile: MusicVoiceProfile;
  arpStyle: ArpStyle;
  /** Real multi-bar MIDI melody (4 or 8 bars * 16 steps). null/-1 = rest, -2 = sustain previous note. */
  melodyNotes: Array<number | null>;
  /** Optional harmony / bell / counter-melody line (same step resolution). */
  counterNotes?: Array<number | null>;
  /** Optional custom MIDI bassline (same step resolution, or 16-step per-bar). */
  bassNotes?: Array<number | null>;
  /** Optional multi-bar chord voicings in Hz (1 chord per bar, typically 8 bars). */
  chordVoicings?: number[][];
  /** Optional multi-bar root Hz (1 root per bar, typically 8 bars). */
  rootProgression?: number[];
  /** Optional 16-step drum bitmask: 1=kick, 2=snare, 4=hat, 8=accent/crash/taiko/bell. */
  drumPattern?: number[];
  /** Sidechain-style ducking pulse on quarter-notes (synth-pop / electropop / house). */
  sidechain?: boolean;
  /** Subtle off-beat 16th-note swing ratio (0..0.28). */
  swing?: number;
}

const NOTE_OFFSETS: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Parses a readable 16th-note step phrase into MIDI note numbers.
 * Tokens: note names like `B4`, `D#5`, `Eb3`; `.` or `-` = rest (`null`); `_` = sustain previous (`-2`).
 */
export function phrase(text: string): Array<number | null> {
  const tokens = text
    .replace(/\|/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const out: Array<number | null> = [];
  for (const tok of tokens) {
    if (tok === '.' || tok === '-') {
      out.push(null);
      continue;
    }
    if (tok === '_' || tok === '~') {
      out.push(-2);
      continue;
    }
    const m = /^([A-G][#b]?)(-?\d)$/.exec(tok);
    if (!m) {
      out.push(null);
      continue;
    }
    const semi = NOTE_OFFSETS[m[1]];
    const oct = Number(m[2]);
    if (semi === undefined || !Number.isFinite(oct)) {
      out.push(null);
      continue;
    }
    out.push((oct + 1) * 12 + semi);
  }
  return out;
}

/** Repeats/concatenates multiple bar phrases cleanly. */
export function seq(...parts: Array<Array<number | null>>): Array<number | null> {
  const out: Array<number | null> = [];
  for (const p of parts) {
    for (const v of p) out.push(v);
  }
  return out;
}

/** Builds root Hz + 4-voice chord Hz arrays from chord symbols (e.g. `B`, `F#`, `D#m`, `C#7`, `Bmaj7`, `F#m7`). */
export function chords(symbols: string[], octave = 4): {
  rootProgression: number[];
  chordVoicings: number[][];
} {
  const rootProgression: number[] = [];
  const chordVoicings: number[][] = [];
  for (const raw of symbols) {
    const m = /^([A-G][#b]?)(maj7|m7|min7|7|dim|sus4|sus2|m|min|5)?$/.exec(raw.trim());
    if (!m) {
      rootProgression.push(midiToHz(48));
      chordVoicings.push([midiToHz(60), midiToHz(64), midiToHz(67), midiToHz(72)]);
      continue;
    }
    const semi = NOTE_OFFSETS[m[1]] ?? 0;
    const qual = m[2] ?? '';
    const bassMidi = 36 + semi; // C2..B2 range
    const baseMidi = (octave + 1) * 12 + semi;
    // Keep chord roots in a musical mid-register (roughly A3..G#4 -> 57..68)
    const voicedBase = baseMidi > 68 ? baseMidi - 12 : baseMidi < 55 ? baseMidi + 12 : baseMidi;

    let intervals: number[];
    switch (qual) {
      case 'm':
      case 'min':
        intervals = [0, 3, 7, 12];
        break;
      case 'm7':
      case 'min7':
        intervals = [0, 3, 7, 10];
        break;
      case 'maj7':
        intervals = [0, 4, 7, 11];
        break;
      case '7':
        intervals = [0, 4, 7, 10];
        break;
      case 'dim':
        intervals = [0, 3, 6, 12];
        break;
      case 'sus4':
        intervals = [0, 5, 7, 12];
        break;
      case 'sus2':
        intervals = [0, 2, 7, 12];
        break;
      case '5':
        intervals = [0, 7, 12, 19];
        break;
      default:
        intervals = [0, 4, 7, 12];
        break;
    }

    rootProgression.push(Number(midiToHz(bassMidi).toFixed(2)));
    chordVoicings.push(intervals.map((iv) => Number(midiToHz(voicedBase + iv).toFixed(2))));
  }
  return { rootProgression, chordVoicings };
}

/** Shifts a parsed phrase by semitones (great for harmonic echoes & octave doubles). */
export function transpose(notes: Array<number | null>, semitones: number): Array<number | null> {
  return notes.map((n) => (n !== null && n >= 0 ? n + semitones : n));
}

/** Helper building a punchy 4-on-the-floor / rock / breakbeat / folk drum pattern from 16 tokens (K/S/H/A/x). */
export function drums(pattern: string): number[] {
  const tokens = pattern.replace(/\|/g, ' ').trim().split(/\s+/).filter(Boolean);
  return tokens.map((tok) => {
    let mask = 0;
    if (tok.includes('K')) mask |= 1;
    if (tok.includes('S')) mask |= 2;
    if (tok.includes('H')) mask |= 4;
    if (tok.includes('A')) mask |= 8;
    return mask;
  });
}

// =============================================================================
// REUSABLE DRUM GROOVES (16 steps per bar)
// =============================================================================
export const DRUM_SYNTHPOP_4X4 = drums('KA . H . KS . H . K . H . KS . H A');
export const DRUM_GATED_BALLAD = drums('KA . H . KS . H . K . H . KS . HH .');
export const DRUM_ELECTROPOP = drums('K . H . KS . H . K . H . KS . HA H');
export const DRUM_OPERA_METAL = drums('KA K H K KS K H K K K H K KS K H A');
export const DRUM_SYMPHONIC_ROCK = drums('KA . H K KS . H . K K H . KS . H K');
export const DRUM_GENESIS_FUNK = drums('KA . H . S . H K . K H . S . H A');
export const DRUM_GENESIS_SPEED = drums('KA . H K KS . H . K . H K KS . HA .');
export const DRUM_NES_DRIVE = drums('K . H . S . H K K . H . S . H A');
export const DRUM_SNES_COZY = drums('K . . . S . H . K . H . S . H .');
export const DRUM_BREAKBEAT_90S = drums('KA . H . S . H K . K H . S . H S');
export const DRUM_MATRIX_AMEN = drums('KA . H K S . H . . K H S . . S A');
export const DRUM_XBOX_TAIKO = drums('KA . A . S . . K KA . A . S . K A');
export const DRUM_INDUSTRIAL_CHUG = drums('KA . H K KS . H . KA . K . KS . A .');
export const DRUM_BLUEGRASS_BOOM = drums('K . H A S . H . K . H A S . H A');
export const DRUM_LIBERATION_G5 = drums('KA . A K KS . A K KA . A . KS K A A');
export const DRUM_BAROQUE_GALLOP = drums('KA . H K S . H K K . H K S . H A');
export const DRUM_SOULS_DIRGE = drums('KA . . . . . . . S . . . K . A .');
export const DRUM_SOULS_BOSS = drums('KA . A K S . H K K . A K S . A K');
export const DRUM_ANIME_OP_ROCK = drums('KA . H K KS . H K K . H K KS . HA K');
export const DRUM_PRIMUS_SLAP = drums('KA . H A S . K . K A H . S . H A');

// =============================================================================
// MODE ARRANGEMENTS (8-bar / 128-step multi-section original compositions
// capturing each mode's real keys, BPMs, chord feels, and hardware synths)
// =============================================================================

const CYBER_STAY_CHORDS = chords(['B', 'F#', 'D#m', 'C#', 'B', 'F#', 'D#m', 'C#'], 4);
const CYBER_STAY_MEL = seq(
  // Verse A (bars 1-4): bittersweet suspended synth-pop vocal motif in D#m / F#maj
  phrase('F#5 _ . D#5 | _ . C#5 B4 | _ _ . . | . . B4 C#5'),
  phrase('D#5 _ . F#5 | _ . C#5 _ | A#4 _ . . | . . . .'),
  phrase('D#5 _ . F#5 | _ . G#5 F#5 | _ . D#5 _ | . . C#5 D#5'),
  phrase('C#5 _ . B4 | _ . A#4 _ | G#4 _ . . | . . B4 C#5'),
  // Chorus B (bars 5-8): soaring emotional night-drive hook
  phrase('B5 _ . A#5 | _ . F#5 _ | D#5 _ . F#5 | _ . G#5 _'),
  phrase('A#5 _ . F#5 | _ . C#5 _ | F#5 _ . . | . . D#5 F#5'),
  phrase('F#5 _ . D#5 | _ . B4 _ | G#5 _ . F#5 | _ . D#5 _'),
  phrase('F#5 _ . D#5 | _ . C#5 _ | C#5 _ . . | . . . .'),
);
const CYBER_STAY_COUNTER = seq(
  phrase('B5 . F#5 . | D#5 . F#5 . | B5 . F#5 . | D#5 . C#5 .'),
  phrase('A#5 . F#5 . | C#5 . F#5 . | A#5 . F#5 . | C#5 . A#4 .'),
  phrase('A#5 . F#5 . | D#5 . F#5 . | A#5 . D#5 . | F#5 . D#5 .'),
  phrase('G#5 . F#5 . | C#5 . F#5 . | G#5 . F#5 . | C#5 . . .'),
  phrase('D#6 . B5 . | F#5 . B5 . | D#6 . B5 . | F#5 . D#5 .'),
  phrase('C#6 . A#5 . | F#5 . A#5 . | C#6 . A#5 . | F#5 . C#5 .'),
  phrase('D#6 . A#5 . | F#5 . A#5 . | D#6 . A#5 . | F#5 . D#5 .'),
  phrase('C#6 . G#5 . | F#5 . G#5 . | C#6 . B5 . | A#5 . F#5 .'),
);
const CYBER_STAY_BASS = seq(
  phrase('B1 . B2 B1 | B1 . B2 . | B1 . B2 B1 | B1 . F#2 .'),
  phrase('F#1 . F#2 F#1 | F#1 . F#2 . | F#1 . F#2 F#1 | F#1 . C#2 .'),
  phrase('D#2 . D#3 D#2 | D#2 . D#3 . | D#2 . D#3 D#2 | D#2 . A#2 .'),
  phrase('C#2 . C#3 C#2 | C#2 . C#3 . | C#2 . B1 . | A#1 . C#2 .'),
  phrase('B1 B1 B2 B1 | B1 . B2 B1 | B1 B1 B2 B1 | B1 . F#2 .'),
  phrase('F#1 F#1 F#2 F#1 | F#1 . F#2 F#1 | F#1 F#1 F#2 F#1 | F#1 . C#2 .'),
  phrase('D#2 D#2 D#3 D#2 | D#2 . D#3 D#2 | D#2 D#2 D#3 D#2 | D#2 . A#2 .'),
  phrase('C#2 C#2 C#3 C#2 | C#2 . C#3 C#2 | C#2 . G#2 . | F#2 . C#2 .'),
);

export const MODE_ARRANGEMENTS: Record<string, MusicArrangementFields> = {
  // =========================================================================
  // CYBERPUNK 2077 + EDGERUNNERS (Juno Synth-Pop & Samurai Chrome Rock)
  // =========================================================================
  cp_stay_at_your_house: {
    voiceProfile: 'cyberpunk_synth',
    arpStyle: 'shimmer_chorus',
    melodyNotes: CYBER_STAY_MEL,
    counterNotes: CYBER_STAY_COUNTER,
    bassNotes: CYBER_STAY_BASS,
    ...CYBER_STAY_CHORDS,
    drumPattern: DRUM_GATED_BALLAD,
    sidechain: true,
  },
  cp_rebel_path: {
    voiceProfile: 'cyberpunk_synth',
    arpStyle: 'chug',
    ...chords(['Em', 'Em', 'D', 'C', 'Em', 'G', 'D', 'B'], 3),
    melodyNotes: seq(
      phrase('E4 _ . E4 | G4 _ B4 _ | E4 _ . G4 | A4 _ . .'),
      phrase('E4 _ . E4 | B4 _ A4 G4 | F#4 _ . . | . . E4 F#4'),
      phrase('D4 _ . F#4 | A4 _ D5 _ | C5 _ B4 A4 | G4 _ . .'),
      phrase('C4 _ . E4 | G4 _ C5 _ | B4 _ A4 G4 | F#4 _ . .'),
      phrase('E5 _ . E5 | D5 _ B4 _ | E5 _ . G5 | F#5 _ . .'),
      phrase('G5 _ . D5 | B4 _ G4 _ | D5 _ . B4 | A4 _ . .'),
      phrase('F#5 _ . D5 | A4 _ D5 _ | C5 _ . B4 | A4 _ . .'),
      phrase('B4 _ . D#5 | F#5 _ B5 _ | F#5 _ D#5 _ | B4 _ . .'),
    ),
    bassNotes: seq(
      phrase('E2 E2 . E2 | E2 . E2 G2 | E2 E2 . E2 | E2 . B1 .'),
      phrase('E2 E2 . E2 | E2 . E2 G2 | E2 E2 . D2 | C2 . B1 .'),
      phrase('D2 D2 . D2 | D2 . D2 F#2 | D2 D2 . D2 | D2 . A1 .'),
      phrase('C2 C2 . C2 | C2 . C2 E2 | C2 C2 . C2 | B1 . D2 .'),
      phrase('E2 E2 E3 E2 | E2 . E2 E2 | E2 E2 E3 E2 | E2 . G2 .'),
      phrase('G2 G2 G3 G2 | G2 . G2 G2 | G2 G2 G3 G2 | G2 . D2 .'),
      phrase('D2 D2 D3 D2 | D2 . D2 D2 | D2 D2 D3 D2 | D2 . A1 .'),
      phrase('B1 B1 B2 B1 | B1 . B1 B1 | B1 . D#2 . | F#2 . B1 .'),
    ),
    drumPattern: DRUM_INDUSTRIAL_CHUG,
  },
  cp_whos_ready: {
    voiceProfile: 'cyberpunk_synth',
    arpStyle: 'shimmer_chorus',
    ...chords(['Bbm', 'C', 'Dm', 'F', 'Bbm', 'C', 'Dm', 'A'], 4),
    melodyNotes: seq(
      phrase('F5 _ D5 . | Bb4 . D5 F5 | E5 _ C5 . | G4 . C5 E5'),
      phrase('F5 _ D5 . | A4 . D5 F5 | A5 _ F5 . | C5 . . .'),
      phrase('Bb5 _ F5 . | D5 . F5 Bb5 | G5 _ E5 . | C5 . E5 G5'),
      phrase('A5 _ F5 . | D5 . F5 A5 | E5 _ C#5 . | A4 . . .'),
      phrase('F5 . F5 D5 | . Bb4 D5 F5 | G5 . G5 E5 | . C5 E5 G5'),
      phrase('A5 . A5 F5 | . D5 F5 A5 | C6 . A5 F5 | . . . .'),
      phrase('Bb5 . F5 D5 | . Bb4 D5 F5 | G5 . E5 C5 | . C5 E5 G5'),
      phrase('A5 _ D5 . | F5 . D5 . | E5 _ C#5 . | A4 . . .'),
    ),
    drumPattern: DRUM_SYNTHPOP_4X4,
    sidechain: true,
  },
  cp_cyberpsycho: {
    voiceProfile: 'matrix_acid',
    arpStyle: 'chug',
    ...chords(['Am', 'Bb', 'Ab', 'A', 'Am', 'F', 'Bb', 'E'], 3),
    melodyNotes: seq(
      phrase('A4 . C5 Eb5 | A4 . C5 . | Bb4 . Db5 F5 | Bb4 . F5 .'),
      phrase('Ab4 . C5 Eb5 | Ab4 . C5 . | A4 . C#5 E5 | . . . .'),
      phrase('A5 . E5 C5 | A4 . Eb5 . | F5 . C5 A4 | . . . .'),
      phrase('Bb5 . F5 D5 | Bb4 . Ab4 . | E5 _ B4 . | G#4 . E4 .'),
      phrase('A4 A4 C5 Eb5 | A4 . Eb5 C5 | Bb4 Bb4 Db5 F5 | Bb4 . F5 Db5'),
      phrase('Ab4 Ab4 C5 Eb5 | Ab4 . Eb5 C5 | A4 . E5 C#5 | A4 . . .'),
      phrase('E5 . Eb5 D5 | C5 . B4 Bb4 | A4 . E5 . | C5 . . .'),
      phrase('F5 . E5 Eb5 | D5 . C#5 C5 | B4 _ E5 _ | . . . .'),
    ),
    drumPattern: DRUM_INDUSTRIAL_CHUG,
  },
  cp_chippin_in: {
    voiceProfile: 'dragon_ball_rock',
    arpStyle: 'chug',
    ...chords(['Em', 'G', 'D', 'C', 'Em', 'G', 'A', 'B'], 3),
    melodyNotes: seq(
      phrase('E4 E4 G4 . | B4 _ . . | G4 G4 B4 . | D5 _ . .'),
      phrase('D4 D4 F#4 . | A4 _ . . | C5 . B4 . | G4 _ . .'),
      phrase('E5 . D5 B4 | G4 . E4 . | G5 . F#5 D5 | B4 . G4 .'),
      phrase('A4 . C#5 E5 | A5 _ . . | B4 _ D#5 _ | F#5 _ . .'),
      phrase('E5 E5 G5 . | E5 . B4 . | G5 G5 A5 . | G5 . D5 .'),
      phrase('F#5 F#5 A5 . | F#5 . D5 . | E5 . D5 C5 | B4 . . .'),
      phrase('E5 . E5 G5 | B5 . G5 E5 | G5 . G5 A5 | B5 . A5 G5'),
      phrase('A5 . E5 C#5 | A4 . E5 . | B5 _ F#5 _ | B4 . . .'),
    ),
    drumPattern: DRUM_SYMPHONIC_ROCK,
  },
  cp_never_fade_away: {
    voiceProfile: 'cyberpunk_synth',
    arpStyle: 'shimmer_chorus',
    ...chords(['Dm', 'Bb', 'C', 'A', 'Dm', 'Bb', 'C', 'E'], 4),
    melodyNotes: seq(
      phrase('A5 _ . F5 | _ . D5 _ | F5 _ . D5 | _ . Bb4 _'),
      phrase('G5 _ . E5 | _ . C5 _ | E5 _ . . | . . A4 C#5'),
      phrase('D5 _ . F5 | _ . A5 _ | G5 _ . F5 | _ . D5 _'),
      phrase('E5 _ . C5 | _ . G4 _ | A4 _ . . | . . . .'),
      phrase('D6 _ . A5 | _ . F5 _ | Bb5 _ . F5 | _ . D5 _'),
      phrase('C6 _ . G5 | _ . E5 _ | E5 _ . C#5 | _ . A4 _'),
      phrase('F5 _ . A5 | _ . D6 _ | Bb5 _ . A5 | _ . F5 _'),
      phrase('G5 _ . E5 | _ . C5 _ | E5 _ . B4 | _ . . .'),
    ),
    drumPattern: DRUM_GATED_BALLAD,
    sidechain: true,
  },
  cp_night_city_rain: {
    voiceProfile: 'cyberpunk_synth',
    arpStyle: 'bell',
    ...chords(['F#m', 'D', 'A', 'E', 'F#m', 'D', 'Bm', 'C#'], 4),
    melodyNotes: seq(
      phrase('C#5 _ . A4 | _ . F#4 _ | D5 _ . A4 | _ . F#4 _'),
      phrase('E5 _ . C#5 | _ . A4 _ | B4 _ . G#4 | _ . E4 _'),
      phrase('F#5 _ . C#5 | _ . A4 _ | F#5 _ . D5 | _ . A4 _'),
      phrase('G#5 _ . E5 | _ . B4 _ | G#5 _ . C#5 | _ . . .'),
      phrase('A5 _ . F#5 | _ . C#5 _ | A5 _ . F#5 | _ . D5 _'),
      phrase('E5 _ . A5 | _ . C#6 _ | B5 _ . G#5 | _ . E5 _'),
      phrase('F#5 _ . D5 | _ . B4 _ | F#5 _ . D5 | _ . B4 _'),
      phrase('G#5 _ . F5 | _ . C#5 _ | F5 _ . . | . . . .'),
    ),
    drumPattern: DRUM_GATED_BALLAD,
    sidechain: true,
  },

  // =========================================================================
  // IRONMOUSE (Authentic Keys & BPMs — Music Box Opera & Electropop Idol)
  // =========================================================================
  im_music_box_of_fate: {
    // Authentic feel: 116 BPM, B minor — music-box celesta + soaring soprano vibrato + strings
    voiceProfile: 'ironmouse_opera',
    arpStyle: 'music_box',
    ...chords(['Bm', 'G', 'D', 'F#', 'Bm', 'Em', 'G', 'F#'], 4),
    melodyNotes: seq(
      phrase('F#5 _ . D5 | _ . B4 _ | D5 _ . E5 | _ . F#5 _'),
      phrase('B5 _ . A5 | _ . F#5 _ | G5 _ . F#5 | _ . D5 _'),
      phrase('A5 _ . F#5 | _ . D5 _ | E5 _ . F#5 | _ . A5 _'),
      phrase('G#5 _ . F#5 | _ . C#5 _ | F#5 _ . . | . . . .'),
      phrase('B5 _ . F#5 | _ . D5 _ | G5 _ . D5 | _ . B4 _'),
      phrase('E5 _ . G5 | _ . B5 _ | A5 _ . G5 | _ . E5 _'),
      phrase('B5 _ . G5 | _ . D5 _ | B5 _ . G5 | _ . D5 _'),
      phrase('C#6 _ . A#5 | _ . F#5 _ | F#5 _ . . | . . . .'),
    ),
    counterNotes: seq(
      phrase('F#6 . D6 . | B5 . D6 . | G6 . D6 . | B5 . D6 .'),
      phrase('A6 . F#6 . | D6 . F#6 . | F#6 . C#6 . | A#5 . C#6 .'),
      phrase('F#6 . D6 . | B5 . F#6 . | G6 . D6 . | B5 . G6 .'),
      phrase('A6 . F#6 . | D6 . A6 . | F#6 . C#6 . | A#5 . . .'),
      phrase('B6 . F#6 . | D6 . F#6 . | B6 . G6 . | D6 . G6 .'),
      phrase('B6 . G6 . | E6 . G6 . | G6 . D6 . | B5 . D6 .'),
      phrase('D6 . G6 . | B6 . G6 . | D6 . G6 . | B6 . D6 .'),
      phrase('F#6 . C#6 . | A#5 . C#6 . | F#6 . C#6 . | . . . .'),
    ),
    drumPattern: DRUM_GATED_BALLAD,
  },
  im_cry_for_me: {
    // Authentic feel: 124 BPM, A major — bright bouncy electropop / idol dance-pop!
    voiceProfile: 'ironmouse_opera',
    arpStyle: 'sparkle',
    ...chords(['A', 'E', 'F#m', 'D', 'A', 'E', 'D', 'E'], 4),
    melodyNotes: seq(
      phrase('C#5 . E5 A5 | . E5 C#5 . | B4 . E5 G#5 | . E5 B4 .'),
      phrase('A4 . C#5 F#5 | . C#5 A4 . | D5 . F#5 A5 | . F#5 D5 .'),
      phrase('E5 . E5 C#5 | A5 . G#5 E5 | F#5 . E5 C#5 | . B4 . .'),
      phrase('A5 . G#5 F#5 | E5 . C#5 . | D5 _ F#5 _ | E5 _ . .'),
      phrase('A5 . A5 . | C#6 . B5 A5 | G#5 . B5 . | E5 . . .'),
      phrase('F#5 . F#5 . | A5 . G#5 F#5 | E5 . A5 . | D5 . . .'),
      phrase('A5 . C#6 B5 | A5 . E5 . | G#5 . B5 A5 | G#5 . E5 .'),
      phrase('F#5 . A5 F#5 | D5 . F#5 . | E5 _ G#5 _ | B5 _ . .'),
    ),
    drumPattern: DRUM_ELECTROPOP,
    sidechain: true,
  },
  im_hell_again: {
    // Authentic feel: 135 BPM, A major — energetic J-pop / opera crossover!
    voiceProfile: 'ironmouse_opera',
    arpStyle: 'sparkle',
    ...chords(['A', 'B', 'C#m', 'E', 'A', 'B', 'C#m', 'G#'], 4),
    melodyNotes: seq(
      phrase('E5 . A5 C#6 | . B5 A5 . | F#5 . B5 D#6 | . C#6 B5 .'),
      phrase('G#5 . C#6 E6 | . D#6 C#6 . | B5 _ G#5 _ | E5 _ . .'),
      phrase('A5 . C#6 . | E5 . A5 . | B5 . D#6 . | F#5 . B5 .'),
      phrase('C#6 . G#5 . | E5 . G#5 . | E5 _ B4 _ | G#4 _ . .'),
      phrase('C#6 . B5 A5 | E5 . A5 C#6 | D#6 . C#6 B5 | F#5 . B5 D#6'),
      phrase('E6 . D#6 C#6 | G#5 . C#6 E6 | E6 _ B5 _ | G#5 _ . .'),
      phrase('A5 . B5 C#6 | E6 . C#6 A5 | B5 . C#6 D#6 | F#6 . D#6 B5'),
      phrase('E6 . C#6 G#5 | E5 . G#5 C#6 | D#6 _ C6 _ | G#5 _ . .'),
    ),
    drumPattern: DRUM_ELECTROPOP,
    sidechain: true,
  },
  im_devilicious_anarchy: {
    // Authentic feel: 115 BPM, C# major — bouncy candy hyper-pop!
    voiceProfile: 'ironmouse_opera',
    arpStyle: 'music_box',
    ...chords(['C#', 'Ab', 'Bbm', 'F#', 'C#', 'Ab', 'F#', 'Ab'], 4),
    melodyNotes: seq(
      phrase('F5 . Ab5 C#6 | . Bb5 Ab5 . | Eb5 . Ab5 C6 | . Ab5 Eb5 .'),
      phrase('F5 . Bb5 Db6 | . C6 Bb5 . | F#5 . Bb5 C#6 | . Ab5 F#5 .'),
      phrase('C#6 . Bb5 Ab5 | . F5 Ab5 . | Eb5 . F5 Ab5 | . C6 Eb6 .'),
      phrase('Db6 . C6 Bb5 | . F5 Bb5 . | Ab5 _ F#5 _ | F5 _ . .'),
      phrase('F6 . C#6 Ab5 | F5 . Ab5 C#6 | Eb6 . C6 Ab5 | Eb5 . Ab5 C6'),
      phrase('Db6 . Bb5 F5 | Db5 . F5 Bb5 | C#6 . Bb5 F#5 | C#5 . F#5 Bb5'),
      phrase('F6 . Eb6 C#6 | Bb5 . Ab5 F5 | Eb6 . C6 Ab5 | F5 . Ab5 .'),
      phrase('F#5 . Bb5 C#6 | F#6 . C#6 Bb5 | Eb6 _ C6 _ | Ab5 _ . .'),
    ),
    drumPattern: DRUM_SYNTHPOP_4X4,
    sidechain: true,
    swing: 0.08,
  },
  im_time_to_feast: {
    voiceProfile: 'ironmouse_opera',
    arpStyle: 'harpsichord',
    ...chords(['F#m', 'D', 'Bm', 'C#', 'F#m', 'E', 'D', 'C#'], 4),
    melodyNotes: seq(
      phrase('C#5 . A4 F#4 | C#5 . E5 D5 | D5 . B4 F#4 | A4 . D5 C#5'),
      phrase('B4 . D5 F#5 | D5 . B4 . | C#5 . F5 G#5 | F5 _ . .'),
      phrase('F#5 . E5 C#5 | A4 . C#5 F#5 | A5 . F#5 D5 | A4 . D5 F#5'),
      phrase('B5 . F#5 D5 | B4 . D5 F#5 | G#5 . F5 C#5 | G#4 . . .'),
      phrase('F#5 . C#5 A4 | F#5 . A5 G#5 | E5 . B4 G#4 | E5 . G#5 F#5'),
      phrase('D5 . A4 F#4 | D5 . F#5 E5 | C#5 . G#4 F4 | C#5 . F5 G#5'),
      phrase('A5 . F#5 C#5 | A5 . C#6 B5 | G#5 . E5 B4 | G#5 . B5 A5'),
      phrase('F#5 . D5 A4 | F#5 . A5 F#5 | G#5 _ F5 _ | C#5 _ . .'),
    ),
    drumPattern: DRUM_BAROQUE_GALLOP,
  },
  im_battery_gremlin: {
    voiceProfile: 'ironmouse_opera',
    arpStyle: 'music_box',
    ...chords(['Gm', 'Eb', 'F', 'D', 'Gm', 'Cm', 'Eb', 'D'], 4),
    melodyNotes: seq(
      phrase('D5 . Bb4 G4 | G5 . F5 D5 | Eb5 . Bb4 G4 | G5 . Eb5 Bb4'),
      phrase('F5 . C5 A4 | A5 . G5 F5 | F#5 _ D5 _ | A4 _ . .'),
      phrase('Bb5 . G5 D5 | Bb4 . D5 G5 | G5 . Eb5 Bb4 | G4 . Bb4 Eb5'),
      phrase('A5 . F5 C5 | A4 . C5 F5 | A5 . F#5 D5 | A4 . . .'),
      phrase('G5 . A5 Bb5 | D6 . Bb5 G5 | Eb5 . G5 Bb5 | G5 . Eb5 .'),
      phrase('C5 . Eb5 G5 | C6 . G5 Eb5 | Eb5 . G5 Bb5 | Eb6 . Bb5 .'),
      phrase('Bb5 . D6 Bb5 | G5 . Bb5 D6 | C6 . G5 Eb5 | C5 . Eb5 G5'),
      phrase('D6 . C6 Bb5 | A5 . G5 F#5 | G5 _ F#5 _ | D5 _ . .'),
    ),
    drumPattern: DRUM_ELECTROPOP,
  },
  im_devilicious_cathedral: {
    voiceProfile: 'ironmouse_opera',
    arpStyle: 'harpsichord',
    ...chords(['Dm', 'Bb', 'Gm', 'A', 'Dm', 'C', 'Bb', 'A'], 4),
    melodyNotes: seq(
      phrase('D5 . F5 A5 | D6 . C6 Bb5 | Bb5 . F5 D5 | Bb5 . A5 G5'),
      phrase('G5 . Bb5 D6 | C6 . Bb5 A5 | A5 _ E5 _ | C#5 _ . .'),
      phrase('D5 . A5 F5 | D5 . F5 A5 | Bb4 . F5 D5 | Bb4 . D5 F5'),
      phrase('G4 . D5 Bb4 | G4 . Bb4 D5 | A4 . E5 C#5 | A4 . C#5 E5'),
      phrase('D6 . A5 F5 | D6 . F6 E6 | C6 . G5 E5 | C6 . E6 D6'),
      phrase('Bb5 . F5 D5 | Bb5 . D6 C6 | A5 . E5 C#5 | A5 . C#6 E6'),
      phrase('F6 . D6 A5 | F5 . A5 D6 | E6 . C6 G5 | E5 . G5 C6'),
      phrase('D6 . Bb5 F5 | D5 . F5 Bb5 | C#6 _ A5 _ | E5 _ . .'),
    ),
    drumPattern: DRUM_OPERA_METAL,
  },
  im_starlight_soprano: {
    voiceProfile: 'ironmouse_opera',
    arpStyle: 'music_box',
    ...chords(['Ebm', 'B', 'F#', 'C#', 'Ebm', 'B', 'Abm', 'Bb'], 4),
    melodyNotes: seq(
      phrase('Bb5 _ . F#5 | _ . Eb5 _ | F#5 _ . B4 | _ . D#5 _'),
      phrase('A#5 _ . F#5 | _ . C#5 _ | G#5 _ . F5 | _ . C#5 _'),
      phrase('Eb5 _ . F#5 | _ . Bb5 _ | B5 _ . F#5 | _ . D#5 _'),
      phrase('A#5 _ . F#5 | _ . C#5 _ | F5 _ . . | . . . .'),
      phrase('Eb6 _ . Bb5 | _ . F#5 _ | D#6 _ . B5 | _ . F#5 _'),
      phrase('C#6 _ . A#5 | _ . F#5 _ | B5 _ . Ab5 | _ . Eb5 _'),
      phrase('Bb5 _ . D6 | _ . F6 _ | D6 _ . Bb5 | _ . F5 _'),
      phrase('F#5 _ . Eb5 | _ . B4 _ | Bb4 _ . . | . . . .'),
    ),
    drumPattern: DRUM_GATED_BALLAD,
    sidechain: true,
  },

  // =========================================================================
  // SEGA GENESIS (YM2612 2-Op FM Slap Bass, FM Brass & PSG Shimmer!)
  // =========================================================================
  sg_green_hill: {
    voiceProfile: 'ym2612_fm',
    arpStyle: 'psg_square',
    ...chords(['C', 'F', 'G', 'Am', 'C', 'F', 'G', 'C'], 4),
    melodyNotes: seq(
      phrase('G5 . E5 G5 | A5 . G5 E5 | F5 . A5 C6 | B5 . A5 F5'),
      phrase('G5 . B5 D6 | C6 . B5 A5 | G5 . E5 C5 | . . . .'),
      phrase('E5 . G5 C6 | B5 . G5 E5 | F5 . A5 C6 | A5 . F5 .'),
      phrase('G5 . D5 B4 | G4 . B4 D5 | E5 _ G5 _ | A5 _ . .'),
      phrase('C6 . B5 G5 | E5 . G5 C6 | A5 . G5 F5 | C5 . F5 A5'),
      phrase('B5 . G5 D5 | B4 . D5 G5 | C6 . A5 E5 | A4 . E5 A5'),
      phrase('G5 . E5 C5 | G5 . C6 E6 | F5 . A5 C6 | F6 . C6 A5'),
      phrase('G5 . B5 D6 | G6 . D6 B5 | C6 _ G5 _ | C5 _ . .'),
    ),
    bassNotes: seq(
      phrase('C2 . C3 C2 | . G2 C3 . | F2 . F3 F2 | . C3 F3 .'),
      phrase('G2 . G3 G2 | . D3 G3 . | A2 . A3 A2 | . E3 G2 .'),
      phrase('C2 . C3 C2 | . G2 E2 . | F2 . F3 F2 | . C3 A2 .'),
      phrase('G2 . G3 G2 | . D3 B2 . | C2 . G2 . | C3 . . .'),
      phrase('C2 C2 C3 C2 | . G2 C3 G2 | F2 F2 F3 F2 | . C3 F3 C3'),
      phrase('G2 G2 G3 G2 | . D3 G3 D3 | A2 A2 A3 A2 | . E3 A3 G2'),
      phrase('C2 C2 C3 C2 | . G2 E2 . | F2 F2 F3 F2 | . C3 A2 .'),
      phrase('G2 G2 G3 G2 | . D3 G3 . | C2 . G2 . | C3 . . .'),
    ),
    drumPattern: DRUM_GENESIS_SPEED,
  },
  sg_chemical_plant: {
    voiceProfile: 'ym2612_fm',
    arpStyle: 'fast_chip',
    ...chords(['Em', 'G', 'Dm', 'C', 'Em', 'Am', 'Dm', 'B'], 4),
    melodyNotes: seq(
      phrase('E5 . G5 B5 | . B5 G5 E5 | G5 . Bb5 D6 | . D6 Bb5 G5'),
      phrase('F5 . A5 D6 | . C6 A5 F5 | E5 . G5 C6 | . B5 G5 E5'),
      phrase('B5 . G5 E5 | B4 . E5 G5 | D6 . Bb5 G5 | D5 . G5 Bb5'),
      phrase('A5 . F5 D5 | A4 . D5 F5 | G5 . E5 C5 | G4 . . .'),
      phrase('E6 . B5 G5 | E5 . G5 B5 | C6 . A5 E5 | C5 . E5 A5'),
      phrase('D6 . A5 F5 | D5 . F5 A5 | B5 . F#5 D#5 | B4 . D#5 F#5'),
      phrase('G5 . E5 B4 | G5 . B5 E6 | A5 . E5 C5 | A5 . C6 E6'),
      phrase('F5 . D5 A4 | F5 . A5 D6 | F#5 . D#5 B4 | F#5 . B5 .'),
    ),
    drumPattern: DRUM_GENESIS_FUNK,
    swing: 0.06,
  },
  sg_streets_of_rage: {
    // Yuzo Koshiro club house / bare-knuckle FM funk bass
    voiceProfile: 'ym2612_fm',
    arpStyle: 'psg_square',
    ...chords(['Dm7', 'Bb', 'Cm7', 'A', 'Dm7', 'Gm7', 'Bb', 'A'], 3),
    melodyNotes: seq(
      phrase('A4 _ . C5 | . D5 F5 . | D5 _ . Bb4 | . F4 Bb4 .'),
      phrase('G4 _ . Bb4 | . C5 Eb5 . | C#5 _ . E5 | . A4 C#5 .'),
      phrase('D5 . F5 A5 | . G5 F5 D5 | Bb4 . D5 F5 | . D5 Bb4 .'),
      phrase('C5 . Eb5 G5 | . F5 Eb5 C5 | A4 _ C#5 _ | E5 _ . .'),
      phrase('F5 . D5 A4 | . D5 F5 A5 | G5 . D5 Bb4 | . D5 G5 Bb5'),
      phrase('F5 . D5 Bb4 | . Bb4 D5 F5 | E5 . C#5 A4 | . A4 C#5 E5'),
      phrase('A5 . F5 D5 | . A4 D5 F5 | Bb5 . F5 D5 | . Bb4 D5 F5'),
      phrase('G5 . Eb5 C5 | . G4 C5 Eb5 | A5 _ E5 _ | C#5 _ . .'),
    ),
    bassNotes: seq(
      phrase('D2 . D2 D3 | . C3 A2 D2 | Bb1 . Bb1 Bb2 | . A2 F2 Bb1'),
      phrase('C2 . C2 C3 | . Bb2 G2 C2 | A1 . A1 A2 | . G2 E2 A1'),
      phrase('D2 . D3 D2 | F2 . A2 D2 | Bb1 . Bb2 Bb1 | D2 . F2 Bb1'),
      phrase('C2 . C3 C2 | Eb2 . G2 C2 | A1 . A2 A1 | C#2 . E2 A1'),
      phrase('D2 D2 . D3 | . C3 A2 D2 | G1 G1 . G2 | . F2 D2 G1'),
      phrase('Bb1 Bb1 . Bb2 | . A2 F2 Bb1 | A1 A1 . A2 | . G2 E2 A1'),
      phrase('D2 . D3 D2 | F2 . G2 A2 | Bb1 . Bb2 Bb1 | D2 . F2 .'),
      phrase('G1 . G2 G1 | Bb1 . D2 G1 | A1 . E2 A2 | . . . .'),
    ),
    drumPattern: DRUM_GENESIS_FUNK,
    swing: 0.14,
  },
  sg_death_egg: {
    voiceProfile: 'ym2612_fm',
    arpStyle: 'fast_chip',
    ...chords(['Bm', 'D', 'C', 'Em', 'Bm', 'G', 'F#', 'Bm'], 4),
    melodyNotes: seq(
      phrase('B5 . F#5 D5 | B4 . D5 F#5 | A5 . F#5 D5 | A4 . D5 F#5'),
      phrase('G5 . E5 C5 | G4 . C5 E5 | B5 . G5 E5 | B4 . E5 G5'),
      phrase('F#5 . D5 B4 | F#5 . B5 D6 | A5 . F#5 D5 | A5 . D6 F#6'),
      phrase('G5 . E5 C5 | G5 . C6 E6 | B5 . G5 E5 | B5 . E6 .'),
      phrase('B5 . B5 A5 | F#5 . D5 B4 | G5 . G5 F#5 | D5 . B4 G4'),
      phrase('F#5 . A#5 C#6 | F#6 . C#6 A#5 | B5 _ F#5 _ | D5 _ . .'),
      phrase('D6 . B5 F#5 | B5 . F#5 D5 | C6 . G5 E5 | G5 . E5 C5'),
      phrase('B5 . G5 E5 | G5 . B5 E6 | F#5 _ A#5 _ | B5 _ . .'),
    ),
    drumPattern: DRUM_GENESIS_SPEED,
  },
  sg_golden_axe_march: {
    voiceProfile: 'ym2612_fm',
    arpStyle: 'bell',
    ...chords(['Dm', 'C', 'Bb', 'C', 'Dm', 'F', 'Gm', 'A'], 4),
    melodyNotes: seq(
      phrase('D5 _ . F5 | G5 _ A5 _ | C5 _ . E5 | G5 _ . .'),
      phrase('Bb4 _ . D5 | F5 _ G5 _ | E5 _ . C5 | G4 _ . .'),
      phrase('D5 . F5 A5 | D6 . C6 A5 | C5 . E5 G5 | C6 . Bb5 G5'),
      phrase('Bb4 . D5 F5 | Bb5 . A5 F5 | C5 . E5 G5 | C6 . . .'),
      phrase('D6 _ . A5 | F5 _ D5 _ | F6 _ . C6 | A5 _ F5 _'),
      phrase('G6 _ . D6 | Bb5 _ G5 _ | E6 _ . C#6 | A5 _ . .'),
      phrase('D6 . C6 Bb5 | A5 . G5 F5 | G5 . A5 Bb5 | C6 . Bb5 A5'),
      phrase('Bb5 _ G5 _ | D5 _ . . | A5 _ E5 _ | C#5 _ . .'),
    ),
    drumPattern: DRUM_SYMPHONIC_ROCK,
  },
  sg_shinobi_neon: {
    voiceProfile: 'ym2612_fm',
    arpStyle: 'psg_square',
    ...chords(['Em', 'F', 'Em', 'D', 'Em', 'F', 'G', 'B'], 4),
    melodyNotes: seq(
      phrase('E5 . B4 E5 | G5 . F5 E5 | F5 . C5 F5 | A5 . G5 F5'),
      phrase('E5 . B4 E5 | G5 . F5 E5 | D5 _ F#5 _ | A5 _ . .'),
      phrase('B5 . E5 G5 | B5 . A5 G5 | C6 . F5 A5 | C6 . B5 A5'),
      phrase('B5 . G5 E5 | G5 . B5 E6 | D#6 _ B5 _ | F#5 _ . .'),
      phrase('E5 . F5 E5 | B4 . E5 G5 | F5 . G5 F5 | C5 . F5 A5'),
      phrase('G5 . A5 G5 | D5 . G5 B5 | F#5 . A5 D#6 | B5 . F#5 .'),
      phrase('E6 . B5 G5 | E5 . G5 B5 | F6 . C6 A5 | F5 . A5 C6'),
      phrase('G6 . D6 B5 | G5 . B5 D6 | F#6 _ D#6 _ | B5 _ . .'),
    ),
    drumPattern: DRUM_GENESIS_FUNK,
  },

  // =========================================================================
  // NINTENDO (NES 2A03 8-Bit Pulse + SNES SPC700 Warm Sampled Harp/Flute)
  // =========================================================================
  nin_kingdom_8bit: {
    voiceProfile: 'nes_2a03',
    arpStyle: 'fast_chip',
    ...chords(['C', 'G', 'F', 'G', 'C', 'Am', 'F', 'G'], 4),
    melodyNotes: seq(
      phrase('E5 E5 . E5 | . C5 E5 . | G5 . . . | G4 . . .'),
      phrase('C5 . . G4 | . . E4 . | A4 . B4 . | Bb4 A4 . .'),
      phrase('G4 E5 G5 . | A5 . F5 G5 | . E5 . C5 | D5 B4 . .'),
      phrase('G5 F#5 F5 D#5 | . E5 . G4 | A4 C5 . A4 | C5 D5 . .'),
      phrase('C5 . G5 E5 | C5 . E5 G5 | A5 . E5 C5 | A4 . C5 E5'),
      phrase('F5 . C5 A4 | F5 . A5 F5 | G5 . D5 B4 | G5 . B5 G5'),
      phrase('C6 . G5 E5 | C6 . E6 C6 | A5 . F5 C5 | A5 . C6 A5'),
      phrase('G5 . B5 D6 | G6 . D6 B5 | C6 _ G5 _ | C5 _ . .'),
    ),
    drumPattern: DRUM_NES_DRIVE,
  },
  nin_hyrule_16bit: {
    // Warm SNES SPC700 fantasy harp & ocarina-like flute
    voiceProfile: 'snes_spc700',
    arpStyle: 'bell',
    ...chords(['Bb', 'F', 'Gm', 'Ab', 'Bb', 'Eb', 'F', 'Bb'], 4),
    melodyNotes: seq(
      phrase('Bb4 _ . F4 | _ . Bb4 . | Bb4 C5 D5 Eb5 | F5 _ . .'),
      phrase('F5 _ . F#5 | G#5 A#5 B5 _ | Bb5 _ . . | . . . .'),
      phrase('G5 _ . D5 | _ . Bb4 . | G5 F5 Eb5 D5 | Eb5 _ . .'),
      phrase('Ab5 _ . Eb5 | _ . C5 . | Ab5 G5 F5 Eb5 | F5 _ . .'),
      phrase('D5 _ . Bb4 | F4 . Bb4 D5 | Eb5 _ . G5 | Bb5 _ . .'),
      phrase('F5 _ . C5 | A4 . C5 F5 | G5 _ . F5 | Eb5 _ . .'),
      phrase('D5 . F5 Bb5 | D6 _ C6 Bb5 | Eb6 _ Bb5 G5 | Eb5 _ . .'),
      phrase('F5 . A5 C6 | F6 _ Eb6 C6 | Bb5 _ F5 _ | Bb4 _ . .'),
    ),
    drumPattern: DRUM_SNES_COZY,
  },
  nin_brinstar_fzero: {
    voiceProfile: 'snes_spc700',
    arpStyle: 'fast_chip',
    ...chords(['Em', 'G', 'A', 'B', 'Em', 'C', 'D', 'B'], 4),
    melodyNotes: seq(
      phrase('E5 . B4 E5 | G5 . B5 G5 | G5 . D5 G5 | B5 . D6 B5'),
      phrase('A5 . E5 A5 | C#6 . E6 C#6 | B5 . F#5 B5 | D#6 . B5 .'),
      phrase('E5 . G5 B5 | E6 . B5 G5 | G5 . B5 D6 | G6 . D6 B5'),
      phrase('A5 . C#6 E6 | A6 . E6 C#6 | B5 _ F#5 _ | B4 _ . .'),
      phrase('E6 . D6 B5 | G5 . B5 D6 | C6 . G5 E5 | C5 . E5 G5'),
      phrase('D6 . A5 F#5 | D5 . F#5 A5 | B5 . F#5 D#5 | B4 . D#5 F#5'),
      phrase('G5 . E5 B4 | G5 . B5 E6 | F#5 . D5 A4 | F#5 . A5 D6'),
      phrase('E6 . C6 G5 | E5 . G5 C6 | B5 _ D#6 _ | F#6 _ . .'),
    ),
    drumPattern: DRUM_SYMPHONIC_ROCK,
  },
  nin_rainbow_snes: {
    voiceProfile: 'snes_spc700',
    arpStyle: 'sparkle',
    ...chords(['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'], 4),
    melodyNotes: seq(
      phrase('A5 . C6 F6 | . C6 A5 . | B5 . D6 G6 | . D6 B5 .'),
      phrase('G5 . B5 E6 | . B5 G5 . | A5 . C6 E6 | . C6 A5 .'),
      phrase('F5 . A5 C6 | F6 . E6 C6 | G5 . B5 D6 | G6 . F6 D6'),
      phrase('E6 . B5 G5 | E5 . G5 B5 | C6 _ G5 _ | E5 _ . .'),
      phrase('F6 . E6 C6 | A5 . C6 F6 | G6 . F6 D6 | B5 . D6 G6'),
      phrase('E6 . D6 B5 | G5 . B5 E6 | A5 . C6 E6 | A6 . E6 C6'),
      phrase('F6 . C6 A5 | F5 . A5 C6 | G6 . D6 B5 | G5 . B5 D6'),
      phrase('C6 . G5 E5 | C5 . E5 G5 | C6 _ . . | . . . .'),
    ),
    drumPattern: DRUM_SNES_COZY,
  },
  nin_bowser_organ_16: {
    voiceProfile: 'vampire_baroque',
    arpStyle: 'harpsichord',
    ...chords(['Cm', 'Ab', 'Fm', 'G', 'Cm', 'Eb', 'Ab', 'G'], 4),
    melodyNotes: seq(
      phrase('C5 . Eb5 G5 | C6 . G5 Eb5 | Ab4 . C5 Eb5 | Ab5 . Eb5 C5'),
      phrase('F4 . Ab4 C5 | F5 . C5 Ab4 | G4 . B4 D5 | G5 . D5 B4'),
      phrase('C6 . B5 G5 | Eb5 . G5 C6 | Ab5 . G5 Eb5 | C5 . Eb5 Ab5'),
      phrase('F5 . Eb5 C5 | Ab4 . C5 F5 | G5 _ B5 _ | D6 _ . .'),
      phrase('Eb6 . C6 G5 | Eb5 . G5 C6 | Bb5 . G5 Eb5 | Bb4 . Eb5 G5'),
      phrase('Ab5 . Eb5 C5 | Ab4 . C5 Eb5 | G5 . D5 B4 | G4 . B4 D5'),
      phrase('C6 . G5 Eb5 | C5 . Eb5 G5 | Ab5 . C6 Eb6 | Ab6 . Eb6 C6'),
      phrase('F6 . C6 Ab5 | F5 . Ab5 C6 | G5 _ B4 _ | G4 _ . .'),
    ),
    drumPattern: DRUM_BAROQUE_GALLOP,
  },
  nin_starlight_fairy: {
    voiceProfile: 'snes_spc700',
    arpStyle: 'music_box',
    ...chords(['G', 'Em', 'C', 'D', 'G', 'Bm', 'C', 'D'], 4),
    melodyNotes: seq(
      phrase('B5 _ . G5 | _ . D5 _ | G5 _ . E5 | _ . B4 _'),
      phrase('E5 _ . C5 | _ . G4 _ | F#5 _ . D5 | _ . A4 _'),
      phrase('D5 _ . G5 | _ . B5 _ | B5 _ . G5 | _ . E5 _'),
      phrase('E5 _ . G5 | _ . C6 _ | A5 _ . F#5 | _ . D5 _'),
      phrase('B5 _ . D6 | _ . G6 _ | F#6 _ . D6 | _ . B5 _'),
      phrase('E6 _ . C6 | _ . G5 _ | D6 _ . A5 | _ . F#5 _'),
      phrase('G5 . B5 D6 | G6 _ D6 B5 | E6 _ C6 G5 | E5 _ . .'),
      phrase('F#5 . A5 D6 | F#6 _ D6 A5 | G5 _ B5 _ | D6 _ . .'),
    ),
    drumPattern: DRUM_SNES_COZY,
  },

  // =========================================================================
  // PLAYSTATION (PS1/PS2 SPU — ADPCM Strings, Choir, Breakbeat & Funk)
  // =========================================================================
  ps_spartan_fury: {
    voiceProfile: 'ps1_spu',
    arpStyle: 'bell',
    ...chords(['Dm', 'C', 'Bb', 'A', 'Dm', 'Gm', 'Bb', 'A'], 4),
    melodyNotes: seq(
      phrase('D5 _ . A4 | F5 _ . D5 | E5 _ . C5 | G5 _ . E5'),
      phrase('F5 _ . D5 | Bb4 _ . F5 | E5 _ . C#5 | A4 _ . .'),
      phrase('D6 _ . A5 | F5 _ . D5 | C6 _ . G5 | E5 _ . C5'),
      phrase('Bb5 _ . F5 | D5 _ . Bb4 | A5 _ . E5 | C#5 _ . .'),
      phrase('D5 . F5 A5 | D6 . A5 F5 | G5 . Bb5 D6 | G6 . D6 Bb5'),
      phrase('F5 . Bb5 D6 | Bb5 . F5 D5 | E5 . A5 C#6 | A5 . E5 C#5'),
      phrase('D6 . A5 F5 | D6 . F6 E6 | D6 . Bb5 F5 | Bb5 . D6 Bb5'),
      phrase('A5 _ E5 _ | C#5 _ . . | A5 _ . . | . . . .'),
    ),
    drumPattern: DRUM_SOULS_BOSS,
  },
  ps_metropolis_funk: {
    voiceProfile: 'ps1_spu',
    arpStyle: 'psg_square',
    ...chords(['Cm7', 'Eb', 'Fm7', 'G7', 'Cm7', 'Ab', 'Fm7', 'G7'], 4),
    melodyNotes: seq(
      phrase('G5 . Eb5 C5 | . G4 C5 Eb5 | Bb5 . G5 Eb5 | . Bb4 Eb5 G5'),
      phrase('Ab5 . F5 C5 | . Ab4 C5 F5 | G5 . F5 D5 | B4 . D5 G5'),
      phrase('C6 . Bb5 G5 | . Eb5 G5 C6 | Eb6 . C6 G5 | . Eb5 G5 Bb5'),
      phrase('Ab5 . F5 C5 | . F5 Ab5 C6 | B5 . G5 D5 | . G5 B5 D6'),
      phrase('C6 . G5 Eb5 | C5 . Eb5 G5 | Bb5 . G5 Eb5 | Bb4 . Eb5 G5'),
      phrase('Ab5 . Eb5 C5 | Ab4 . C5 Eb5 | F5 . C5 Ab4 | F4 . Ab4 C5'),
      phrase('G5 . D5 B4 | G4 . B4 D5 | C6 . G5 Eb5 | C5 . Eb5 G5'),
      phrase('F5 . C5 Ab4 | F4 . Ab4 C5 | G5 _ B5 _ | D6 _ . .'),
    ),
    drumPattern: DRUM_BREAKBEAT_90S,
    swing: 0.12,
  },
  ps_astro_dualsense: {
    voiceProfile: 'cyberpunk_synth',
    arpStyle: 'sparkle',
    ...chords(['Eb', 'Fm', 'Gm', 'Bb', 'Eb', 'Cm', 'Ab', 'Bb'], 4),
    melodyNotes: seq(
      phrase('G5 . Bb5 Eb6 | . Bb5 G5 . | F5 . Ab5 C6 | . Ab5 F5 .'),
      phrase('G5 . Bb5 D6 | . Bb5 G5 . | F5 _ D5 _ | Bb4 _ . .'),
      phrase('Eb5 . G5 Bb5 | Eb6 . Bb5 G5 | C5 . Eb5 G5 | C6 . G5 Eb5'),
      phrase('Ab5 . C6 Eb6 | Ab6 . Eb6 C6 | Bb5 _ F5 _ | D5 _ . .'),
      phrase('G5 . Bb5 G5 | Eb5 . G5 Bb5 | Ab5 . C6 Ab5 | F5 . Ab5 C6'),
      phrase('Bb5 . D6 Bb5 | G5 . Bb5 D6 | F5 . Bb5 D6 | F6 . D6 Bb5'),
      phrase('Eb6 . Bb5 G5 | Eb5 . G5 Bb5 | C6 . G5 Eb5 | C5 . Eb5 G5'),
      phrase('Ab5 . C6 Eb6 | Ab5 . Eb5 C5 | Bb5 _ D6 _ | F6 _ . .'),
    ),
    drumPattern: DRUM_ELECTROPOP,
    sidechain: true,
  },
  ps_nocturne_castle: {
    voiceProfile: 'vampire_baroque',
    arpStyle: 'harpsichord',
    ...chords(['Am', 'G', 'F', 'E', 'Am', 'Dm', 'F', 'E'], 4),
    melodyNotes: seq(
      phrase('E5 . A5 C6 | . B5 A5 . | D5 . G5 B5 | . A5 G5 .'),
      phrase('C5 . F5 A5 | . G5 F5 . | E5 _ G#5 _ | B5 _ . .'),
      phrase('A5 . E5 C5 | A4 . C5 E5 | G5 . D5 B4 | G4 . B4 D5'),
      phrase('F5 . C5 A4 | F4 . A4 C5 | E5 . G#5 B5 | E6 . B5 G#5'),
      phrase('C6 . A5 E5 | C5 . E5 A5 | D6 . A5 F5 | D5 . F5 A5'),
      phrase('F6 . C6 A5 | F5 . A5 C6 | E6 . B5 G#5 | E5 . G#5 B5'),
      phrase('A5 . B5 C6 | E6 . C6 A5 | F6 . C6 A5 | F5 . A5 C6'),
      phrase('D6 . A5 F5 | D5 . F5 A5 | E6 _ B5 _ | G#5 _ . .'),
    ),
    drumPattern: DRUM_BAROQUE_GALLOP,
  },
  ps_shadow_infiltration: {
    voiceProfile: 'ps1_spu',
    arpStyle: 'bell',
    ...chords(['Fm', 'Db', 'Eb', 'C', 'Fm', 'Bb', 'Db', 'C'], 4),
    melodyNotes: seq(
      phrase('C5 _ . Ab4 | _ . F4 _ | Db5 _ . Ab4 | _ . F4 _'),
      phrase('Eb5 _ . Bb4 | _ . G4 _ | E5 _ . C5 | _ . G4 _'),
      phrase('F5 . Ab5 C6 | . Ab5 F5 . | Db5 . F5 Ab5 | . F5 Db5 .'),
      phrase('Eb5 . G5 Bb5 | . G5 Eb5 . | E5 _ G5 _ | C6 _ . .'),
      phrase('Ab5 _ . F5 | _ . C5 _ | F5 _ . D5 | _ . Bb4 _'),
      phrase('Db5 _ . F5 | _ . Ab5 _ | G5 _ . E5 | _ . C5 _'),
      phrase('F5 . C6 Ab5 | F5 . Ab5 C6 | Db5 . Ab5 F5 | Db5 . F5 Ab5'),
      phrase('Eb5 . Bb5 G5 | Eb5 . G5 Bb5 | E5 _ C5 _ | G4 _ . .'),
    ),
    drumPattern: DRUM_BREAKBEAT_90S,
  },
  ps_ff_piano_battle: {
    voiceProfile: 'ps1_spu',
    arpStyle: 'sparkle',
    ...chords(['Em', 'D', 'C', 'B', 'Em', 'G', 'Am', 'B'], 4),
    melodyNotes: seq(
      phrase('E5 . G5 B5 | E6 . D6 B5 | D5 . F#5 A5 | D6 . C6 A5'),
      phrase('C5 . E5 G5 | C6 . B5 G5 | B4 . D#5 F#5 | B5 . A5 F#5'),
      phrase('B5 . G5 E5 | B5 . E6 D6 | A5 . F#5 D5 | A5 . D6 C6'),
      phrase('G5 . E5 C5 | G5 . C6 B5 | F#5 . D#5 B4 | F#5 . B5 D#6'),
      phrase('E6 . B5 G5 | E5 . G5 B5 | G6 . D6 B5 | G5 . B5 D6'),
      phrase('A6 . E6 C6 | A5 . C6 E6 | F#6 . D#6 B5 | F#5 . B5 D#6'),
      phrase('G6 . E6 B5 | G5 . B5 E6 | F#6 . D6 A5 | F#5 . A5 D6'),
      phrase('E6 . C6 G5 | E5 . G5 C6 | B5 _ D#6 _ | F#6 _ . .'),
    ),
    drumPattern: DRUM_SYMPHONIC_ROCK,
  },

  // =========================================================================
  // XBOX (SoundStorm — Gregorian Choir, Drop-Tuned Guitar & Taiko Drums)
  // =========================================================================
  xb_mjolnir_synth: {
    voiceProfile: 'xbox_soundstorm',
    arpStyle: 'chug',
    ...chords(['Em', 'D', 'F#m', 'G', 'Em', 'D', 'C', 'B'], 3),
    melodyNotes: seq(
      phrase('E4 _ . F#4 | G4 _ . . | A4 _ . G4 | F#4 _ E4 _'),
      phrase('D4 _ . E4 | F#4 _ . . | B4 _ . A4 | G4 _ F#4 _'),
      phrase('E4 _ . G4 | B4 _ . . | A4 _ . F#4 | D4 _ . .'),
      phrase('F#4 _ . A4 | C#5 _ . . | B4 _ . G4 | D4 _ . .'),
      phrase('E5 _ . F#5 | G5 _ . . | A5 _ . G5 | F#5 _ E5 _'),
      phrase('D5 _ . E5 | F#5 _ . . | E5 _ . C5 | G4 _ . .'),
      phrase('E5 _ . B4 | G4 _ . . | D5 _ . A4 | F#4 _ . .'),
      phrase('C5 _ . G4 | E4 _ . . | B4 _ F#4 _ | D#4 _ . .'),
    ),
    drumPattern: DRUM_XBOX_TAIKO,
  },
  xb_cog_chainsaw: {
    voiceProfile: 'xbox_soundstorm',
    arpStyle: 'chug',
    ...chords(['C#m', 'C#m', 'E', 'B', 'C#m', 'A', 'E', 'G#'], 3),
    melodyNotes: seq(
      phrase('C#4 C#4 . E4 | . C#4 G#4 . | C#4 C#4 . F#4 | . E4 C#4 .'),
      phrase('E4 E4 . G#4 | . E4 B4 . | B3 B3 . D#4 | . F#4 B4 .'),
      phrase('C#5 . B4 G#4 | C#4 . G#4 . | A4 . E4 C#4 | A3 . C#4 E4'),
      phrase('E5 . B4 G#4 | E4 . G#4 B4 | G#4 _ D#4 _ | C4 _ . .'),
      phrase('C#5 C#5 . E5 | C#5 . G#4 . | E5 E5 . G#5 | E5 . B4 .'),
      phrase('A4 A4 . C#5 | A4 . E4 . | B4 B4 . D#5 | B4 . F#4 .'),
      phrase('C#5 . E5 G#5 | C#6 . G#5 E5 | A4 . C#5 E5 | A5 . E5 C#5'),
      phrase('E5 . G#5 B5 | E6 . B5 G#5 | G#5 _ D#5 _ | C5 _ . .'),
    ),
    drumPattern: DRUM_INDUSTRIAL_CHUG,
  },
  xb_ultratech_groove: {
    voiceProfile: 'dragon_ball_rock',
    arpStyle: 'chug',
    ...chords(['Am', 'G', 'F', 'E', 'Am', 'C', 'F', 'E'], 3),
    melodyNotes: seq(
      phrase('A4 . C5 E5 | A5 . G5 E5 | G4 . B4 D5 | G5 . F5 D5'),
      phrase('F4 . A4 C5 | F5 . E5 C5 | E4 . G#4 B4 | E5 . D5 B4'),
      phrase('A5 . E5 C5 | A4 . C5 E5 | G5 . D5 B4 | G4 . B4 D5'),
      phrase('F5 . C5 A4 | F4 . A4 C5 | E5 . B4 G#4 | E4 . G#4 B4'),
      phrase('C6 . A5 E5 | C5 . E5 A5 | B5 . G5 D5 | B4 . D5 G5'),
      phrase('A5 . F5 C5 | A4 . C5 F5 | G#5 . E5 B4 | G#4 . B4 E5'),
      phrase('A5 . G5 F5 | E5 . D5 C5 | B4 . C5 D5 | E5 . F5 G5'),
      phrase('F5 . E5 D5 | C5 . B4 A4 | E5 _ G#5 _ | B5 _ . .'),
    ),
    drumPattern: DRUM_BREAKBEAT_90S,
  },
  xb_warthog_escape: {
    voiceProfile: 'xbox_soundstorm',
    arpStyle: 'chug',
    ...chords(['Em', 'C', 'D', 'Em', 'Em', 'G', 'D', 'C'], 3),
    melodyNotes: seq(
      phrase('E4 . E4 E4 | G4 . E4 . | C4 . C4 C4 | E4 . C4 .'),
      phrase('D4 . D4 D4 | F#4 . D4 . | E4 . G4 B4 | E5 _ . .'),
      phrase('E5 . D5 B4 | G4 . E4 . | C5 . B4 G4 | E4 . C4 .'),
      phrase('D5 . A4 F#4 | D4 . F#4 A4 | E5 . B4 G4 | E4 . . .'),
      phrase('G5 . E5 B4 | G4 . B4 E5 | C5 . G4 E4 | C4 . E4 G4'),
      phrase('D5 . A4 F#4 | D4 . F#4 A4 | E5 . G5 B5 | E6 _ . .'),
      phrase('E5 . E5 G5 | B5 . G5 E5 | G5 . G5 B5 | D6 . B5 G5'),
      phrase('F#5 . D5 A4 | F#4 . A4 D5 | E5 _ C5 _ | G4 _ . .'),
    ),
    drumPattern: DRUM_XBOX_TAIKO,
  },
  xb_albion_strings: {
    voiceProfile: 'snes_spc700',
    arpStyle: 'music_box',
    ...chords(['F', 'Dm', 'Bb', 'C', 'F', 'Am', 'Bb', 'C'], 4),
    melodyNotes: seq(
      phrase('C5 _ . F5 | _ . A5 _ | A5 _ . F5 | _ . D5 _'),
      phrase('D5 _ . F5 | _ . Bb5 _ | G5 _ . E5 | _ . C5 _'),
      phrase('F5 _ . C5 | _ . A4 _ | D5 _ . A4 | _ . F4 _'),
      phrase('Bb4 _ . D5 | _ . F5 _ | C5 _ . E5 | _ . G5 _'),
      phrase('A5 _ . F5 | _ . C5 _ | F5 _ . C5 | _ . A4 _'),
      phrase('Bb5 _ . F5 | _ . D5 _ | G5 _ . E5 | _ . C5 _'),
      phrase('F5 . A5 C6 | F6 _ C6 A5 | Bb5 _ F5 D5 | Bb4 _ . .'),
      phrase('G5 . Bb5 D6 | E6 _ C6 G5 | F5 _ C5 _ | A4 _ . .'),
    ),
    drumPattern: DRUM_SNES_COZY,
  },
  xb_cyber_frontier: {
    voiceProfile: 'xbox_soundstorm',
    arpStyle: 'chug',
    ...chords(['Dm', 'F', 'C', 'A', 'Dm', 'Bb', 'Gm', 'A'], 3),
    melodyNotes: seq(
      phrase('D4 _ . F4 | A4 _ . . | F4 _ . A4 | C5 _ . .'),
      phrase('C5 _ . G4 | E4 _ . . | E4 _ . C#4 | A3 _ . .'),
      phrase('D5 . A4 F4 | D4 . F4 A4 | F5 . C5 A4 | F4 . A4 C5'),
      phrase('E5 . C5 G4 | E4 . G4 C5 | A4 _ C#5 _ | E5 _ . .'),
      phrase('D5 . D5 F5 | A5 . F5 D5 | Bb4 . Bb4 D5 | F5 . D5 Bb4'),
      phrase('G4 . G4 Bb4 | D5 . Bb4 G4 | A4 . A4 C#5 | E5 . C#5 A4'),
      phrase('D5 . F5 A5 | D6 . A5 F5 | Bb5 . F5 D5 | Bb4 . D5 F5'),
      phrase('G5 . D5 Bb4 | G4 . Bb4 D5 | A5 _ E5 _ | C#5 _ . .'),
    ),
    drumPattern: DRUM_XBOX_TAIKO,
  },

  // =========================================================================
  // ONE PIECE (Adventure Brass, Shanty March & Gear 5 Drums of Liberation)
  // =========================================================================
  op_we_are: {
    voiceProfile: 'one_piece_brass',
    arpStyle: 'sparkle',
    ...chords(['G', 'D', 'Em', 'C', 'G', 'D', 'C', 'D'], 4),
    melodyNotes: seq(
      phrase('D5 . G5 B5 | D6 . B5 G5 | A5 . F#5 D5 | A4 . D5 F#5'),
      phrase('B5 . G5 E5 | B4 . E5 G5 | C6 . G5 E5 | C5 . E5 G5'),
      phrase('G5 . G5 A5 | B5 . A5 G5 | F#5 . F#5 G5 | A5 . F#5 D5'),
      phrase('E5 . E5 F#5 | G5 . E5 C5 | D5 _ F#5 _ | A5 _ . .'),
      phrase('B5 . G5 D5 | B4 . D5 G5 | A5 . F#5 D5 | A4 . D5 F#5'),
      phrase('G5 . E5 C5 | G4 . C5 E5 | A5 . F#5 D5 | A4 . D5 F#5'),
      phrase('G5 . B5 D6 | G6 . D6 B5 | F#6 . D6 A5 | F#5 . A5 D6'),
      phrase('E6 . C6 G5 | E5 . G5 C6 | D6 _ A5 _ | F#5 _ . .'),
    ),
    drumPattern: DRUM_SYMPHONIC_ROCK,
  },
  op_overtaken: {
    voiceProfile: 'one_piece_brass',
    arpStyle: 'chug',
    ...chords(['Dm', 'Cm', 'Bb', 'A', 'Dm', 'Cm', 'Bb', 'A'], 3),
    melodyNotes: seq(
      phrase('D4 _ . F4 | G4 _ A4 _ | C4 _ . Eb4 | F4 _ G4 _'),
      phrase('Bb3 _ . D4 | Eb4 _ F4 _ | A3 _ . C#4 | E4 _ . .'),
      phrase('D5 _ . A4 | F4 _ D4 _ | C5 _ . G4 | Eb4 _ C4 _'),
      phrase('Bb4 _ . F4 | D4 _ Bb3 _ | A4 _ . E4 | C#4 _ . .'),
      phrase('D5 . D5 F5 | A5 _ . . | C5 . C5 Eb5 | G5 _ . .'),
      phrase('Bb4 . Bb4 D5 | F5 _ . . | A4 . A4 C#5 | E5 _ . .'),
      phrase('F5 . D5 A4 | D5 _ . . | Eb5 . C5 G4 | C5 _ . .'),
      phrase('D5 . Bb4 F4 | Bb4 _ . . | C#5 _ A4 _ | E4 _ . .'),
    ),
    drumPattern: DRUM_XBOX_TAIKO,
  },
  op_drums_liberation: {
    voiceProfile: 'one_piece_brass',
    arpStyle: 'sparkle',
    ...chords(['G', 'Am', 'F', 'G', 'G', 'C', 'F', 'D'], 4),
    melodyNotes: seq(
      phrase('G5 . G5 B5 | D6 . B5 G5 | A5 . C6 E6 | C6 . A5 E5'),
      phrase('F5 . A5 C6 | A5 . F5 C5 | G5 . B5 D6 | B5 . G5 D5'),
      phrase('G5 . B5 D6 | G6 . D6 B5 | C6 . E6 G6 | E6 . C6 G5'),
      phrase('F5 . A5 C6 | F6 . C6 A5 | F#5 _ A5 _ | D6 _ . .'),
      phrase('B5 . D6 G6 | D6 . B5 G5 | C6 . E6 A6 | E6 . C6 A5'),
      phrase('A5 . C6 F6 | C6 . A5 F5 | B5 . D6 G6 | D6 . B5 G5'),
      phrase('G6 . D6 B5 | G5 . B5 D6 | E6 . C6 G5 | E5 . G5 C6'),
      phrase('F6 . C6 A5 | F5 . A5 C6 | D6 _ A5 _ | F#5 _ . .'),
    ),
    drumPattern: DRUM_LIBERATION_G5,
    swing: 0.1,
  },
  op_strongest: {
    voiceProfile: 'one_piece_brass',
    arpStyle: 'chug',
    ...chords(['Em', 'C', 'D', 'B', 'Em', 'G', 'C', 'B'], 3),
    melodyNotes: seq(
      phrase('E4 _ G4 . | B4 _ . . | C4 _ E4 . | G4 _ . .'),
      phrase('D4 _ F#4 . | A4 _ . . | B3 _ D#4 . | F#4 _ . .'),
      phrase('E5 . B4 G4 | E4 . G4 B4 | C5 . G4 E4 | C4 . E4 G4'),
      phrase('D5 . A4 F#4 | D4 . F#4 A4 | B4 _ D#5 _ | F#5 _ . .'),
      phrase('G5 _ . E5 | B4 _ . . | B5 _ . G5 | D5 _ . .'),
      phrase('C6 _ . G5 | E5 _ . . | B5 _ . F#5 | D#5 _ . .'),
      phrase('E5 . G5 B5 | E6 . B5 G5 | G5 . B5 D6 | G6 . D6 B5'),
      phrase('C6 . E6 G6 | E6 . C6 G5 | F#6 _ D#6 _ | B5 _ . .'),
    ),
    drumPattern: DRUM_XBOX_TAIKO,
  },
  op_binks_shanty: {
    voiceProfile: 'one_piece_brass',
    arpStyle: 'banjo',
    ...chords(['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G'], 4),
    melodyNotes: seq(
      phrase('C5 . E5 G5 | E5 . C5 . | D5 . G5 B5 | G5 . D5 .'),
      phrase('E5 . C5 A4 | E4 . A4 C5 | F5 . C5 A4 | F4 . A4 C5'),
      phrase('G5 . E5 C5 | G4 . C5 E5 | G5 . D5 B4 | G4 . B4 D5'),
      phrase('A5 . F5 C5 | A4 . C5 F5 | G5 _ B5 _ | D6 _ . .'),
      phrase('C6 . G5 E5 | C5 . E5 G5 | B5 . G5 D5 | B4 . D5 G5'),
      phrase('A5 . E5 C5 | A4 . C5 E5 | F5 . A5 C6 | F6 . C6 A5'),
      phrase('G5 . C6 E6 | G6 . E6 C6 | F6 . C6 A5 | F5 . A5 C6'),
      phrase('G5 . B5 D6 | G6 . D6 B5 | C6 _ G5 _ | E5 _ . .'),
    ),
    drumPattern: DRUM_BLUEGRASS_BOOM,
    swing: 0.16,
  },

  // =========================================================================
  // DRAGON BALL (8 Tracks — Overdriven Guitar, 1989 Anime Brass & Speed Rock)
  // =========================================================================
  db_chala_16bit: {
    voiceProfile: 'dragon_ball_rock',
    arpStyle: 'chug',
    ...chords(['E', 'D', 'C', 'G', 'D', 'G', 'A', 'Bm'], 4),
    melodyNotes: seq(
      // Intro/Verse A (bars 1-4): E -> D -> C -> G high-octane 1989 anime-rock riff
      phrase('E5 . G#5 B5 | E6 _ D6 _ | D6 . A5 F#5 | D6 _ C6 _'),
      phrase('C6 . G5 E5 | C6 _ B5 _ | G5 . B5 D6 | G6 _ . F#6'),
      phrase('E5 _ G#5 _ | B5 _ E6 D6 | D6 _ A5 _ | F#5 _ . .'),
      phrase('C6 . G5 E5 | D6 . A5 F#5 | G6 _ D6 _ | B5 _ . .'),
      // Chorus B (bars 5-8): soaring D -> G -> A -> Bm anthemic J-rock hook
      phrase('F#5 _ A5 _ | D6 _ . A5 | B5 _ D6 _ | G6 _ . D6'),
      phrase('E6 _ C#6 _ | A5 _ . C#6 | D6 _ F#6 _ | B5 _ . .'),
      phrase('A5 . D6 F#6 | A6 _ F#6 D6 | B5 . D6 G6 | B6 _ G6 D6'),
      phrase('C#6 . E6 A6 | E6 _ C#6 A5 | F#6 _ D6 _ | A5 _ . .'),
    ),
    counterNotes: seq(
      phrase('G#5 . B5 . | E6 . B5 . | F#5 . A5 . | D6 . A5 .'),
      phrase('E5 . G5 . | C6 . G5 . | B5 . D6 . | G6 . D6 .'),
      phrase('G#5 . E5 . | B5 . G#5 . | F#5 . D5 . | A5 . F#5 .'),
      phrase('E5 . C5 . | F#5 . D5 . | G5 . B5 . | D6 . B5 .'),
      phrase('A5 . D6 . | F#6 . D6 . | D6 . G6 . | B6 . G6 .'),
      phrase('C#6 . E6 . | A6 . E6 . | F#5 . B5 . | D6 . B5 .'),
      phrase('F#6 . D6 . | A5 . D6 . | G6 . D6 . | B5 . D6 .'),
      phrase('E6 . C#6 . | A5 . C#6 . | D6 . F#6 . | A6 . F#6 .'),
    ),
    bassNotes: seq(
      phrase('E2 . E2 E3 | E2 . E2 E3 | D2 . D2 D3 | D2 . D2 D3'),
      phrase('C2 . C2 C3 | C2 . C2 C3 | G1 . G1 G2 | G1 . B1 C#2'),
      phrase('E2 E2 E3 E2 | E2 . E3 B2 | D2 D2 D3 D2 | D2 . A2 F#2'),
      phrase('C2 C2 C3 C2 | D2 D2 D3 D2 | G1 . G2 G1 | G1 . A1 B1'),
      phrase('D2 D2 D3 D2 | D2 . A2 D3 | G1 G1 G2 G1 | G1 . D2 G2'),
      phrase('A1 A1 A2 A1 | A1 . E2 A2 | B1 B1 B2 B1 | B1 . F#2 B2'),
      phrase('D2 . D3 A2 | D2 . F#2 A2 | G1 . G2 D2 | G1 . B1 D2'),
      phrase('A1 . A2 E2 | A1 . C#2 E2 | D2 . A2 D3 | D2 . . .'),
    ),
    drumPattern: DRUM_ANIME_OP_ROCK,
  },
  db_zwarrior_shred: {
    voiceProfile: 'dragon_ball_rock',
    arpStyle: 'fast_chip',
    ...chords(['Dm', 'F', 'G', 'A', 'Dm', 'Bb', 'C', 'A'], 4),
    melodyNotes: seq(
      phrase('D5 . F5 A5 | D6 . C6 Bb5 | F5 . A5 C6 | F6 . E6 C6'),
      phrase('G5 . B5 D6 | G6 . F6 D6 | A5 . C#6 E6 | A6 . G6 E6'),
      phrase('D6 . A5 F5 | D5 . F5 A5 | Bb5 . F5 D5 | Bb4 . D5 F5'),
      phrase('C6 . G5 E5 | C5 . E5 G5 | A5 _ C#6 _ | E6 _ . .'),
      phrase('F6 . D6 A5 | F5 . A5 D6 | F6 . C6 A5 | F5 . A5 C6'),
      phrase('G6 . D6 B5 | G5 . B5 D6 | A6 . E6 C#6 | A5 . C#6 E6'),
      phrase('D6 . A5 F5 | D6 . F6 E6 | Bb5 . F5 D5 | Bb5 . D6 C6'),
      phrase('C6 . G5 E5 | C6 . E6 D6 | C#6 _ A5 _ | E5 _ . .'),
    ),
    counterNotes: seq(
      phrase('A5 . D6 . | F6 . D6 . | C6 . F6 . | A6 . F6 .'),
      phrase('D6 . G6 . | B6 . G6 . | E6 . A6 . | C#7 . A6 .'),
      phrase('F6 . D6 . | A5 . D6 . | D6 . Bb5 . | F5 . Bb5 .'),
      phrase('E6 . C6 . | G5 . C6 . | C#6 . E6 . | A6 . E6 .'),
      phrase('A5 . D6 . | F6 . D6 . | C6 . F6 . | A6 . F6 .'),
      phrase('B5 . D6 . | G6 . D6 . | C#6 . E6 . | A6 . E6 .'),
      phrase('F6 . D6 . | A5 . D6 . | F6 . D6 . | Bb5 . D6 .'),
      phrase('E6 . C6 . | G5 . C6 . | E6 . C#6 . | A5 . . .'),
    ),
    bassNotes: seq(
      phrase('D2 D2 D3 D2 | D2 . D3 D2 | F2 F2 F3 F2 | F2 . F3 F2'),
      phrase('G1 G1 G2 G1 | G1 . G2 G1 | A1 A1 A2 A1 | A1 . E2 A2'),
      phrase('D2 . D3 D2 | D2 . F2 A2 | Bb1 . Bb2 Bb1 | Bb1 . D2 F2'),
      phrase('C2 . C3 C2 | C2 . E2 G2 | A1 . A2 E2 | A1 . C#2 E2'),
      phrase('D2 D2 D3 D2 | D2 . F2 A2 | F2 F2 F3 F2 | F2 . C3 F3'),
      phrase('G1 G1 G2 G1 | G1 . B1 D2 | A1 A1 A2 A1 | A1 . C#2 E2'),
      phrase('D2 D2 D3 A2 | D2 . F2 A2 | Bb1 Bb1 Bb2 F2 | Bb1 . D2 F2'),
      phrase('C2 C2 C3 G2 | C2 . E2 G2 | A1 . E2 A2 | A1 . . .'),
    ),
    drumPattern: DRUM_OPERA_METAL,
  },
  db_ultra_instinct: {
    voiceProfile: 'dragon_ball_rock',
    arpStyle: 'sparkle',
    ...chords(['F#m', 'A', 'B', 'C#', 'F#m', 'D', 'E', 'C#'], 4),
    melodyNotes: seq(
      phrase('F#5 _ . A5 | C#6 _ . . | A5 _ . C#6 | E6 _ . .'),
      phrase('B5 _ . F#5 | D#5 _ . . | C#6 _ . G#5 | F5 _ . .'),
      phrase('F#5 . A5 C#6 | F#6 . C#6 A5 | D5 . F#5 A5 | D6 . A5 F#5'),
      phrase('E5 . G#5 B5 | E6 . B5 G#5 | F5 _ G#5 _ | C#6 _ . .'),
      phrase('F#6 . E6 C#6 | A5 . C#6 F#6 | A6 . F#6 C#6 | A5 . C#6 E6'),
      phrase('B6 . F#6 D#6 | B5 . D#6 F#6 | C#7 . G#6 F6 | C#6 . F6 G#6'),
      phrase('F#6 . C#6 A5 | F#5 . A5 C#6 | D6 . A5 F#5 | D5 . F#5 A5'),
      phrase('E6 . B5 G#5 | E5 . G#5 B5 | F6 _ C#6 _ | G#5 _ . .'),
    ),
    counterNotes: seq(
      phrase('C#6 . A5 . | F#5 . A5 . | E6 . C#6 . | A5 . C#6 .'),
      phrase('D#6 . B5 . | F#5 . B5 . | F6 . C#6 . | G#5 . C#6 .'),
      phrase('A5 . C#6 . | F#6 . C#6 . | F#5 . A5 . | D6 . A5 .'),
      phrase('G#5 . B5 . | E6 . B5 . | G#5 . C#6 . | F6 . C#6 .'),
      phrase('A5 . C#6 . | F#6 . C#6 . | C#6 . E6 . | A6 . E6 .'),
      phrase('D#6 . F#6 . | B6 . F#6 . | F6 . G#6 . | C#7 . G#6 .'),
      phrase('A5 . F#5 . | C#6 . A5 . | A5 . F#5 . | D6 . A5 .'),
      phrase('B5 . G#5 . | E6 . B5 . | C#6 . G#5 . | F6 . . .'),
    ),
    bassNotes: seq(
      phrase('F#1 . F#2 F#1 | F#1 . C#2 . | A1 . A2 A1 | A1 . E2 .'),
      phrase('B1 . B2 B1 | B1 . F#2 . | C#2 . C#3 C#2 | C#2 . G#2 .'),
      phrase('F#1 F#1 F#2 F#1 | F#1 . A1 C#2 | D2 D2 D3 D2 | D2 . F#2 A2'),
      phrase('E2 E2 E3 E2 | E2 . G#2 B2 | C#2 . G#2 C#3 | C#2 . . .'),
      phrase('F#1 . F#2 F#1 | C#2 . F#2 A2 | A1 . A2 A1 | E2 . A2 C#3'),
      phrase('B1 . B2 B1 | F#2 . B2 D#3 | C#2 . C#3 C#2 | G#2 . C#3 F3'),
      phrase('F#1 F#1 F#2 C#2 | F#1 . A1 C#2 | D2 D2 D3 A2 | D2 . F#2 A2'),
      phrase('E2 E2 E3 B2 | E2 . G#2 B2 | C#2 . G#2 C#3 | C#2 . . .'),
    ),
    drumPattern: DRUM_BREAKBEAT_90S,
  },
  db_gt_arcade: {
    voiceProfile: 'one_piece_brass',
    arpStyle: 'sparkle',
    ...chords(['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G'], 4),
    melodyNotes: seq(
      phrase('E5 _ . G5 | _ . C6 _ | D5 _ . G5 | _ . B5 _'),
      phrase('C5 _ . E5 | _ . A5 _ | A5 _ . F5 | _ . C5 _'),
      phrase('G5 . E5 C5 | G4 . C5 E5 | B5 . G5 D5 | B4 . D5 G5'),
      phrase('A5 . E5 C5 | A4 . C5 E5 | F5 . A5 C6 | F6 . C6 A5'),
      phrase('C6 . B5 G5 | E5 . G5 C6 | B5 . A5 G5 | D5 . G5 B5'),
      phrase('A5 . G5 E5 | C5 . E5 A5 | F5 . A5 C6 | F6 . C6 A5'),
      phrase('E6 . C6 G5 | E5 . G5 C6 | D6 . B5 G5 | D5 . G5 B5'),
      phrase('F6 . C6 A5 | F5 . A5 C6 | G5 _ B5 _ | D6 _ . .'),
    ),
    counterNotes: seq(
      phrase('G5 . C6 . | E6 . C6 . | G5 . B5 . | D6 . B5 .'),
      phrase('E5 . A5 . | C6 . A5 . | F5 . A5 . | C6 . A5 .'),
      phrase('E5 . G5 . | C6 . G5 . | D5 . G5 . | B5 . G5 .'),
      phrase('E5 . A5 . | C6 . A5 . | A5 . C6 . | F6 . C6 .'),
      phrase('G5 . C6 . | E6 . C6 . | G5 . B5 . | D6 . B5 .'),
      phrase('E5 . A5 . | C6 . A5 . | A5 . C6 . | F6 . C6 .'),
      phrase('C6 . E6 . | G6 . E6 . | B5 . D6 . | G6 . D6 .'),
      phrase('C6 . F6 . | A6 . F6 . | B5 . D6 . | G6 . . .'),
    ),
    bassNotes: seq(
      phrase('C2 . C3 C2 | C2 . G2 . | G1 . G2 G1 | G1 . D2 .'),
      phrase('A1 . A2 A1 | A1 . E2 . | F1 . F2 F1 | F1 . C2 .'),
      phrase('C2 C2 C3 G2 | C2 . E2 G2 | G1 G1 G2 D2 | G1 . B1 D2'),
      phrase('A1 A1 A2 E2 | A1 . C2 E2 | F1 F1 F2 C2 | F1 . A1 C2'),
      phrase('C2 . C3 C2 | E2 . G2 C3 | G1 . G2 G1 | B1 . D2 G2'),
      phrase('A1 . A2 A1 | C2 . E2 A2 | F1 . F2 F1 | A1 . C2 F2'),
      phrase('C2 C2 C3 G2 | C2 . E2 G2 | G1 G1 G2 D2 | G1 . B1 D2'),
      phrase('F1 F1 F2 C2 | F1 . A1 C2 | G1 . D2 G2 | G1 . . .'),
    ),
    drumPattern: DRUM_SYMPHONIC_ROCK,
  },
  db_spirit_bomb_anthem: {
    voiceProfile: 'xbox_soundstorm',
    arpStyle: 'bell',
    ...chords(['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E'], 4),
    melodyNotes: seq(
      phrase('A5 _ . E5 | _ . C5 _ | F5 _ . C5 | _ . A4 _'),
      phrase('G5 _ . E5 | _ . C5 _ | D5 _ . B4 | _ . G4 _'),
      phrase('A5 . C6 E6 | A6 . E6 C6 | F5 . A5 C6 | F6 . C6 A5'),
      phrase('C5 . E5 G5 | C6 . G5 E5 | G5 . B5 D6 | G6 . D6 B5'),
      phrase('E6 _ . C6 | _ . A5 _ | F6 _ . C6 | _ . A5 _'),
      phrase('D6 _ . A5 | _ . F5 _ | E6 _ . B5 | _ . G#5 _'),
      phrase('A5 . C6 E6 | A6 . E6 C6 | F5 . A5 C6 | F6 . C6 A5'),
      phrase('D5 . F5 A5 | D6 . A5 F5 | E6 _ B5 _ | G#5 _ . .'),
    ),
    counterNotes: seq(
      phrase('C6 . E6 . | A5 . E6 . | A5 . C6 . | F5 . C6 .'),
      phrase('G5 . C6 . | E5 . C6 . | B5 . D6 . | G5 . D6 .'),
      phrase('E6 . C6 . | A5 . C6 . | C6 . A5 . | F5 . A5 .'),
      phrase('E6 . C6 . | G5 . C6 . | D6 . B5 . | G5 . B5 .'),
      phrase('A5 . C6 . | E6 . C6 . | A5 . C6 . | F6 . C6 .'),
      phrase('A5 . D6 . | F6 . D6 . | B5 . E6 . | G#6 . E6 .'),
      phrase('C6 . E6 . | A6 . E6 . | C6 . A5 . | F6 . C6 .'),
      phrase('A5 . F5 . | D6 . A5 . | G#5 . B5 . | E6 . . .'),
    ),
    bassNotes: seq(
      phrase('A1 . . E2 | A1 . . . | F1 . . C2 | F1 . . .'),
      phrase('C2 . . G2 | C2 . . . | G1 . . D2 | G1 . . .'),
      phrase('A1 . A2 E2 | A1 . C2 E2 | F1 . F2 C2 | F1 . A1 C2'),
      phrase('C2 . C3 G2 | C2 . E2 G2 | G1 . G2 D2 | G1 . B1 D2'),
      phrase('A1 A1 A2 E2 | A1 . C2 E2 | F1 F1 F2 C2 | F1 . A1 C2'),
      phrase('D2 D2 D3 A2 | D2 . F2 A2 | E2 E2 E3 B2 | E2 . G#2 B2'),
      phrase('A1 . A2 E2 | A1 . C2 E2 | F1 . F2 C2 | F1 . A1 C2'),
      phrase('D2 . D3 A2 | D2 . F2 A2 | E2 . B2 E3 | E2 . . .'),
    ),
    drumPattern: DRUM_XBOX_TAIKO,
  },
  db_we_gotta_power: {
    voiceProfile: 'dragon_ball_rock',
    arpStyle: 'chug',
    ...chords(['Em', 'G', 'A', 'B', 'Em', 'C', 'D', 'B'], 4),
    melodyNotes: seq(
      phrase('E5 . E5 G5 | B5 _ E6 _ | G5 . B5 D6 | G6 _ D6 _'),
      phrase('A5 . C#6 E6 | A6 _ E6 _ | B5 . D#6 F#6 | B6 _ F#6 _'),
      phrase('E6 . B5 G5 | E5 . G5 B5 | C6 . G5 E5 | C5 . E5 G5'),
      phrase('D6 . A5 F#5 | D5 . F#5 A5 | B5 _ D#6 _ | F#6 _ . .'),
      phrase('G6 . E6 B5 | G5 . B5 E6 | C6 . E6 G6 | C7 . G6 E6'),
      phrase('D6 . F#6 A6 | D7 . A6 F#6 | B5 . D#6 F#6 | B6 . F#6 D#6'),
      phrase('E6 . B5 G5 | E6 . G6 F#6 | C6 . E6 G6 | C6 . G6 E6'),
      phrase('D6 . F#6 A6 | D6 . A6 F#6 | F#6 _ D#6 _ | B5 _ . .'),
    ),
    counterNotes: seq(
      phrase('B5 . G5 . | E5 . G5 . | D6 . B5 . | G5 . B5 .'),
      phrase('E6 . C#6 . | A5 . C#6 . | F#6 . D#6 . | B5 . D#6 .'),
      phrase('G5 . B5 . | E6 . B5 . | E5 . G5 . | C6 . G5 .'),
      phrase('F#5 . A5 . | D6 . A5 . | F#5 . B5 . | D#6 . B5 .'),
      phrase('B5 . E6 . | G6 . E6 . | G5 . C6 . | E6 . C6 .'),
      phrase('A5 . D6 . | F#6 . D6 . | D#6 . F#6 . | B6 . F#6 .'),
      phrase('G5 . B5 . | E6 . B5 . | E5 . G5 . | C6 . G5 .'),
      phrase('F#5 . A5 . | D6 . A5 . | D#6 . F#6 . | B6 . . .'),
    ),
    bassNotes: seq(
      phrase('E2 E2 E3 E2 | E2 . B2 E3 | G1 G1 G2 G1 | G1 . D2 G2'),
      phrase('A1 A1 A2 A1 | A1 . E2 A2 | B1 B1 B2 B1 | B1 . F#2 B2'),
      phrase('E2 E2 E3 B2 | E2 . G2 B2 | C2 C2 C3 G2 | C2 . E2 G2'),
      phrase('D2 D2 D3 A2 | D2 . F#2 A2 | B1 . F#2 B2 | B1 . D#2 F#2'),
      phrase('E2 . E3 E2 | E2 . G2 B2 | C2 . C3 C2 | C2 . E2 G2'),
      phrase('D2 . D3 D2 | D2 . F#2 A2 | B1 . B2 B1 | B1 . D#2 F#2'),
      phrase('E2 E2 E3 B2 | E2 . G2 B2 | C2 C2 C3 G2 | C2 . E2 G2'),
      phrase('D2 D2 D3 A2 | D2 . F#2 A2 | B1 . F#2 B2 | B1 . . .'),
    ),
    drumPattern: DRUM_ANIME_OP_ROCK,
  },
  db_vegeta_royal_pride: {
    voiceProfile: 'dragon_ball_rock',
    arpStyle: 'harpsichord',
    ...chords(['Cm', 'Ab', 'Fm', 'G', 'Cm', 'Eb', 'Ab', 'G'], 4),
    melodyNotes: seq(
      phrase('C5 _ . Eb5 | G5 _ . C6 | Ab5 _ . Eb5 | C5 _ . .'),
      phrase('F5 _ . Ab5 | C6 _ . Ab5 | G5 _ . D5 | B4 _ . .'),
      phrase('C6 . G5 Eb5 | C5 . Eb5 G5 | Eb6 . Bb5 G5 | Eb5 . G5 Bb5'),
      phrase('Ab5 . Eb5 C5 | Ab4 . C5 Eb5 | G5 _ B5 _ | D6 _ . .'),
      phrase('Eb6 . C6 G5 | Eb5 . G5 C6 | G6 . Eb6 Bb5 | G5 . Bb5 Eb6'),
      phrase('Ab6 . Eb6 C6 | Ab5 . C6 Eb6 | G6 . D6 B5 | G5 . B5 D6'),
      phrase('C6 . Eb6 G6 | C7 . G6 Eb6 | Ab5 . C6 Eb6 | Ab6 . Eb6 C6'),
      phrase('F5 . Ab5 C6 | F6 . C6 Ab5 | G6 _ D6 _ | B5 _ . .'),
    ),
    counterNotes: seq(
      phrase('Eb5 . G5 . | C6 . G5 . | C5 . Eb5 . | Ab5 . Eb5 .'),
      phrase('Ab5 . C6 . | F6 . C6 . | B5 . D6 . | G6 . D6 .'),
      phrase('G5 . C6 . | Eb6 . C6 . | Bb5 . Eb6 . | G6 . Eb6 .'),
      phrase('C6 . Eb6 . | Ab6 . Eb6 . | B5 . D6 . | G6 . D6 .'),
      phrase('G5 . C6 . | Eb6 . C6 . | Bb5 . Eb6 . | G6 . Eb6 .'),
      phrase('C6 . Eb6 . | Ab6 . Eb6 . | D6 . G6 . | B6 . G6 .'),
      phrase('Eb6 . C6 . | G5 . C6 . | C6 . Ab5 . | Eb5 . Ab5 .'),
      phrase('Ab5 . C6 . | F6 . C6 . | D6 . B5 . | G5 . . .'),
    ),
    bassNotes: seq(
      phrase('C2 . C3 C2 | C2 . G2 . | Ab1 . Ab2 Ab1 | Ab1 . Eb2 .'),
      phrase('F1 . F2 F1 | F1 . C2 . | G1 . G2 G1 | G1 . D2 .'),
      phrase('C2 C2 C3 G2 | C2 . Eb2 G2 | Eb2 Eb2 Eb3 Bb2 | Eb2 . G2 Bb2'),
      phrase('Ab1 Ab1 Ab2 Eb2 | Ab1 . C2 Eb2 | G1 . D2 G2 | G1 . B1 D2'),
      phrase('C2 . C3 G2 | C2 . Eb2 G2 | Eb2 . Eb3 Bb2 | Eb2 . G2 Bb2'),
      phrase('Ab1 . Ab2 Eb2 | Ab1 . C2 Eb2 | G1 . G2 D2 | G1 . B1 D2'),
      phrase('C2 C2 C3 G2 | C2 . Eb2 G2 | Ab1 Ab1 Ab2 Eb2 | Ab1 . C2 Eb2'),
      phrase('F1 F1 F2 C2 | F1 . Ab1 C2 | G1 . D2 G2 | G1 . . .'),
    ),
    drumPattern: DRUM_OPERA_METAL,
  },
  db_hyperbolic_tournament: {
    voiceProfile: 'dragon_ball_rock',
    arpStyle: 'sparkle',
    ...chords(['A', 'D', 'E', 'C#m', 'F#m', 'Bm', 'D', 'E'], 4),
    melodyNotes: seq(
      phrase('A5 . E5 C#5 | A5 . C#6 E6 | D6 . A5 F#5 | D5 . F#5 A5'),
      phrase('E6 . B5 G#5 | E5 . G#5 B5 | C#6 . G#5 E5 | C#5 . E5 G#5'),
      phrase('F#5 . A5 C#6 | F#6 . C#6 A5 | B5 . D6 F#6 | B6 . F#6 D6'),
      phrase('D6 . A5 F#5 | D5 . F#5 A5 | E6 _ B5 _ | G#5 _ . .'),
      phrase('C#6 . A5 E5 | A5 . C#6 E6 | D6 . F#6 A6 | D7 . A6 F#6'),
      phrase('E6 . G#6 B6 | E7 . B6 G#6 | C#6 . E6 G#6 | C#7 . G#6 E6'),
      phrase('A5 . C#6 E6 | A6 . E6 C#6 | B5 . D6 F#6 | B6 . F#6 D6'),
      phrase('D6 . F#6 A6 | D7 . A6 F#6 | E6 _ G#6 _ | B6 _ . .'),
    ),
    counterNotes: seq(
      phrase('C#6 . E6 . | A6 . E6 . | F#5 . A5 . | D6 . A5 .'),
      phrase('G#5 . B5 . | E6 . B5 . | E5 . G#5 . | C#6 . G#5 .'),
      phrase('A5 . C#6 . | F#6 . C#6 . | D6 . F#6 . | B6 . F#6 .'),
      phrase('F#5 . A5 . | D6 . A5 . | G#5 . B5 . | E6 . B5 .'),
      phrase('E6 . C#6 . | A5 . C#6 . | F#6 . D6 . | A5 . D6 .'),
      phrase('G#6 . E6 . | B5 . E6 . | E6 . C#6 . | G#5 . C#6 .'),
      phrase('C#6 . A5 . | E5 . A5 . | D6 . B5 . | F#5 . B5 .'),
      phrase('F#6 . D6 . | A5 . D6 . | G#6 . E6 . | B5 . . .'),
    ),
    bassNotes: seq(
      phrase('A1 . A2 E2 | A1 . C#2 E2 | D2 . D3 A2 | D2 . F#2 A2'),
      phrase('E2 . E3 B2 | E2 . G#2 B2 | C#2 . C#3 G#2 | C#2 . E2 G#2'),
      phrase('F#1 F#1 F#2 C#2 | F#1 . A1 C#2 | B1 B1 B2 F#2 | B1 . D2 F#2'),
      phrase('D2 D2 D3 A2 | D2 . F#2 A2 | E2 . B2 E3 | E2 . G#2 B2'),
      phrase('A1 A1 A2 E2 | A1 . C#2 E2 | D2 D2 D3 A2 | D2 . F#2 A2'),
      phrase('E2 E2 E3 B2 | E2 . G#2 B2 | C#2 C#2 C#3 G#2 | C#2 . E2 G#2'),
      phrase('F#1 . F#2 C#2 | F#1 . A1 C#2 | B1 . B2 F#2 | B1 . D2 F#2'),
      phrase('D2 . D3 A2 | D2 . F#2 A2 | E2 . B2 E3 | E2 . . .'),
    ),
    drumPattern: DRUM_ANIME_OP_ROCK,
    swing: 0.05,
  },

  // =========================================================================
  // THE MATRIX (TB-303 Acid Squelch + Amen Syncopated Breakbeat)
  // =========================================================================
  mx_construct_breakbeat: {
    voiceProfile: 'matrix_acid',
    arpStyle: 'chug',
    ...chords(['Em', 'Em', 'G', 'D', 'Em', 'C', 'Bm', 'Em'], 3),
    melodyNotes: seq(
      phrase('E4 . . G4 | . Bb4 B4 . | E4 . . G4 | . F#4 E4 .'),
      phrase('G4 . . B4 | . D5 B4 . | D4 . . F#4 | . A4 F#4 .'),
      phrase('E5 . B4 . | G4 . Bb4 . | B4 . G4 . | E4 . . .'),
      phrase('C5 . G4 . | E4 . G4 . | D5 . A4 . | F#4 . . .'),
      phrase('E5 . . G5 | B5 . Bb5 G5 | E5 . . G5 | F#5 . E5 .'),
      phrase('G5 . . B5 | D6 . B5 G5 | A5 . . F#5 | D5 . . .'),
      phrase('E5 . Bb4 B4 | E5 . Bb4 B4 | C5 . G4 E4 | C5 . . .'),
      phrase('B4 . F#4 D4 | B4 . F#4 D4 | E4 _ G4 _ | B4 _ . .'),
    ),
    drumPattern: DRUM_MATRIX_AMEN,
  },
  mx_lobby_acid: {
    voiceProfile: 'matrix_acid',
    arpStyle: 'fast_chip',
    ...chords(['Gm', 'Gm', 'Bb', 'F', 'Gm', 'Eb', 'F', 'D'], 3),
    melodyNotes: seq(
      phrase('G4 . Bb4 Db5 | D5 . Bb4 G4 | G4 . Db5 D5 | F5 . D5 Bb4'),
      phrase('Bb4 . D5 F5 | Bb5 . F5 D5 | F4 . A4 C5 | F5 . C5 A4'),
      phrase('G5 . F5 D5 | Db5 . Bb4 G4 | G5 . F5 D5 | Bb4 . . .'),
      phrase('Eb5 . Bb4 G4 | Eb4 . G4 Bb4 | F5 . C5 A4 | D5 . A4 F#4'),
      phrase('G4 G4 Bb4 G4 | Db5 . D5 Bb4 | G4 G4 Bb4 G4 | F5 . D5 Bb4'),
      phrase('Eb4 Eb4 G4 Eb4 | Bb4 . G4 Eb4 | F4 F4 A4 F4 | C5 . A4 F4'),
      phrase('G5 . Bb5 G5 | D5 . G5 Bb5 | Eb5 . G5 Eb5 | Bb4 . Eb5 G5'),
      phrase('F5 . A5 F5 | C5 . F5 A5 | F#5 _ D5 _ | A4 _ . .'),
    ),
    drumPattern: DRUM_MATRIX_AMEN,
  },
  mx_burly_brawl: {
    voiceProfile: 'matrix_acid',
    arpStyle: 'chug',
    ...chords(['Dm', 'Dm', 'F', 'E', 'Dm', 'Bb', 'G', 'A'], 3),
    melodyNotes: seq(
      phrase('D4 D4 . F4 | Ab4 . A4 F4 | D4 D4 . F4 | G4 . Ab4 A4'),
      phrase('F4 F4 . A4 | C5 . A4 F4 | E4 E4 . G#4 | B4 . G#4 E4'),
      phrase('D5 . A4 F4 | D4 . F4 A4 | Bb4 . F4 D4 | Bb3 . D4 F4'),
      phrase('G4 . B4 D5 | G5 . D5 B4 | A4 _ C#5 _ | E5 _ . .'),
      phrase('D5 . D5 F5 | Ab5 . A5 F5 | D5 . D5 F5 | C6 . A5 F5'),
      phrase('Bb5 . F5 D5 | Bb4 . D5 F5 | G5 . D5 B4 | G4 . B4 D5'),
      phrase('A5 . E5 C#5 | A4 . C#5 E5 | F5 . D5 A4 | F4 . A4 D5'),
      phrase('G5 . D5 B4 | G4 . B4 D5 | A5 _ E5 _ | C#5 _ . .'),
    ),
    drumPattern: DRUM_INDUSTRIAL_CHUG,
  },
  mx_zion_rave: {
    voiceProfile: 'matrix_acid',
    arpStyle: 'sparkle',
    ...chords(['Cm', 'Ab', 'Fm', 'G', 'Cm', 'Eb', 'Ab', 'G'], 3),
    melodyNotes: seq(
      phrase('C5 . Eb5 G5 | . Eb5 C5 . | Ab4 . C5 Eb5 | . C5 Ab4 .'),
      phrase('F4 . Ab4 C5 | . Ab4 F4 . | G4 . B4 D5 | . B4 G4 .'),
      phrase('C5 . G5 Eb5 | C5 . Eb5 G5 | Eb5 . Bb5 G5 | Eb5 . G5 Bb5'),
      phrase('Ab5 . Eb5 C5 | Ab4 . C5 Eb5 | G5 . D5 B4 | G4 . B4 D5'),
      phrase('C6 . G5 Eb5 | C5 . Eb5 G5 | Ab5 . Eb5 C5 | Ab4 . C5 Eb5'),
      phrase('F5 . C5 Ab4 | F4 . Ab4 C5 | G5 . D5 B4 | G4 . B4 D5'),
      phrase('C5 . Eb5 G5 | C6 . G5 Eb5 | Ab4 . C5 Eb5 | Ab5 . Eb5 C5'),
      phrase('F4 . Ab4 C5 | F5 . C5 Ab4 | G5 _ B5 _ | D6 _ . .'),
    ),
    drumPattern: DRUM_MATRIX_AMEN,
    sidechain: true,
  },

  // =========================================================================
  // SOUTH PARK (7 Tracks — Primus Slap-Bass Theme, Banjo Rolls & Broadway)
  // =========================================================================
  sp_mountain_banjo: {
    voiceProfile: 'south_park_folk',
    arpStyle: 'banjo',
    ...chords(['F#m', 'G', 'F#m', 'Em', 'F#m', 'G', 'C#', 'F#m'], 4),
    melodyNotes: seq(
      // Primus-inspired quirky F#m carnival riff + frantic bluegrass banjo bounce
      phrase('F#5 . A5 G5 | F#5 . C#5 . | G5 . B5 A5 | G5 . D5 .'),
      phrase('F#5 . C#6 B5 | A5 . G5 F#5 | E5 . G5 B5 | E6 . B5 G5'),
      phrase('F#5 . F#5 G5 | F#5 . C#5 E5 | G5 . G5 A5 | G5 . D5 F#5'),
      phrase('C#5 . F5 G#5 | C#6 . B5 G#5 | F#5 _ C#5 _ | F#4 _ . .'),
      // Quirky chromatic mountain chorus (fast alternating hook)
      phrase('C#6 . C6 B5 | A5 . F#5 C#5 | D6 . C#6 C6 | B5 . G5 D5'),
      phrase('F#5 . A5 C#6 | F#6 . E6 C#6 | G#5 . B5 C#6 | F6 . C#6 G#5'),
      phrase('F#5 . A5 G5 | F#5 . G5 A5 | G5 . B5 A5 | G5 . D5 B4'),
      phrase('F5 . G#5 C#6 | F6 . C#6 G#5 | F#5 _ A5 _ | C#6 _ . .'),
    ),
    counterNotes: seq(
      phrase('F#6 C#6 A5 F#5 | C#6 A5 F#5 C#6 | G6 D6 B5 G5 | D6 B5 G5 D6'),
      phrase('F#6 C#6 A5 F#5 | A5 C#6 F#6 C#6 | E6 B5 G5 E5 | B5 G5 E5 B5'),
      phrase('F#6 A5 C#6 A5 | F#6 A5 C#6 F#6 | G6 B5 D6 B5 | G6 B5 D6 G6'),
      phrase('F6 G#5 C#6 G#5 | F6 C#6 G#5 F6 | F#6 C#6 A5 F#5 | C#6 . . .'),
      phrase('A5 C#6 F#6 C#6 | A5 F#5 C#6 A5 | B5 D6 G6 D6 | B5 G5 D6 B5'),
      phrase('C#6 F#6 A6 F#6 | C#6 A5 F#6 C#6 | G#5 C#6 F6 C#6 | G#5 F5 C#6 G#5'),
      phrase('F#6 C#6 A5 F#5 | C#6 A5 F#5 C#6 | G6 D6 B5 G5 | D6 B5 G5 D6'),
      phrase('F6 C#6 G#5 F5 | C#6 G#5 F5 C#6 | F#6 . C#6 . | A5 . . .'),
    ),
    bassNotes: seq(
      phrase('F#1 . F#2 . | F#1 G1 F#1 . | G1 . G2 . | G1 F#1 G1 .'),
      phrase('F#1 . F#2 E2 | F#1 . C#2 . | E1 . E2 . | E1 . G1 B1'),
      phrase('F#1 F#1 . F#2 | F#1 . C#2 F#1 | G1 G1 . G2 | G1 . D2 G1'),
      phrase('C#2 . G#2 C#3 | C#2 . B1 G#1 | F#1 . C#2 F#2 | F#1 . . .'),
      phrase('F#1 . F#2 A1 | F#1 . C#2 F#1 | G1 . G2 B1 | G1 . D2 G1'),
      phrase('F#1 F#1 F#2 C#2 | F#1 . A1 C#2 | C#2 C#2 C#3 G#2 | C#2 . F2 G#2'),
      phrase('F#1 . F#2 . | G1 . F#1 . | G1 . G2 . | F#1 . E1 .'),
      phrase('C#2 . G#2 C#3 | C#2 . G#2 F2 | F#1 . C#2 F#2 | F#1 . . .'),
    ),
    drumPattern: DRUM_PRIMUS_SLAP,
    swing: 0.08,
  },
  sp_tegridy_hoedown: {
    voiceProfile: 'south_park_folk',
    arpStyle: 'banjo',
    ...chords(['A', 'D', 'E', 'A', 'A', 'D', 'E', 'A'], 4),
    melodyNotes: seq(
      phrase('A4 C#5 E5 A5 | E5 C#5 A4 . | D5 F#5 A5 D6 | A5 F#5 D5 .'),
      phrase('E5 G#5 B5 E6 | B5 G#5 E5 . | A5 E5 C#5 A4 | . . . .'),
      phrase('C#5 . E5 A5 | C#6 . A5 E5 | D5 . F#5 A5 | D6 . A5 F#5'),
      phrase('E5 . G#5 B5 | E6 . B5 G#5 | A5 _ E5 _ | C#5 _ . .'),
      phrase('A5 C#5 E5 A5 | B5 C#6 A5 E5 | D5 F#5 A5 D6 | C#6 B5 A5 F#5'),
      phrase('E5 G#5 B5 E6 | D6 C#6 B5 G#5 | A5 E5 C#5 A4 | . . . .'),
      phrase('E5 . A5 C#6 | E6 . C#6 A5 | F#5 . A5 D6 | F#6 . D6 A5'),
      phrase('G#5 . B5 E6 | G#6 . E6 B5 | A5 _ E5 _ | A4 _ . .'),
    ),
    counterNotes: seq(
      phrase('C#6 . E6 . | A5 . E6 . | F#6 . A5 . | D6 . A5 .'),
      phrase('G#5 . B5 . | E6 . B5 . | C#6 . E6 . | A5 . . .'),
      phrase('E6 . C#6 . | A5 . C#6 . | F#6 . D6 . | A5 . D6 .'),
      phrase('G#6 . E6 . | B5 . E6 . | C#6 . E6 . | A5 . . .'),
      phrase('E6 . A5 . | C#6 . A5 . | F#6 . D6 . | A5 . D6 .'),
      phrase('B5 . E6 . | G#6 . E6 . | E6 . C#6 . | A5 . . .'),
      phrase('C#6 . E6 . | A6 . E6 . | D6 . F#6 . | A6 . F#6 .'),
      phrase('B5 . E6 . | G#6 . E6 . | E6 . C#6 . | A5 . . .'),
    ),
    drumPattern: DRUM_BLUEGRASS_BOOM,
    swing: 0.14,
  },
  sp_coon_friends_march: {
    voiceProfile: 'one_piece_brass',
    arpStyle: 'banjo',
    ...chords(['C', 'F', 'G', 'C', 'C', 'Am', 'F', 'G'], 4),
    melodyNotes: seq(
      phrase('C5 . E5 G5 | C6 . G5 E5 | F5 . A5 C6 | F6 . C6 A5'),
      phrase('G5 . B5 D6 | G6 . D6 B5 | C6 _ G5 _ | E5 _ . .'),
      phrase('G5 . E5 C5 | G4 . C5 E5 | A5 . E5 C5 | A4 . C5 E5'),
      phrase('F5 . C5 A4 | F4 . A4 C5 | G5 _ B5 _ | D6 _ . .'),
      phrase('C6 . G5 E5 | C5 . E5 G5 | A5 . E5 C5 | A4 . C5 E5'),
      phrase('F5 . A5 C6 | F6 . C6 A5 | G5 . B5 D6 | G6 . D6 B5'),
      phrase('E6 . C6 G5 | E5 . G5 C6 | F6 . C6 A5 | F5 . A5 C6'),
      phrase('G6 . D6 B5 | G5 . B5 D6 | C6 _ G5 _ | C5 _ . .'),
    ),
    counterNotes: seq(
      phrase('G5 . C6 . | E6 . C6 . | C6 . F6 . | A6 . F6 .'),
      phrase('D6 . G6 . | B6 . G6 . | E6 . C6 . | G5 . . .'),
      phrase('C6 . G5 . | E5 . G5 . | C6 . A5 . | E5 . A5 .'),
      phrase('A5 . F5 . | C5 . F5 . | D6 . B5 . | G5 . . .'),
      phrase('E6 . C6 . | G5 . C6 . | C6 . A5 . | E5 . A5 .'),
      phrase('C6 . F6 . | A6 . F6 . | D6 . G6 . | B6 . G6 .'),
      phrase('G6 . E6 . | C6 . E6 . | A6 . F6 . | C6 . F6 .'),
      phrase('B6 . G6 . | D6 . G6 . | E6 . C6 . | G5 . . .'),
    ),
    drumPattern: DRUM_NES_DRIVE,
  },
  sp_snowy_town_waltz: {
    voiceProfile: 'south_park_folk',
    arpStyle: 'music_box',
    ...chords(['G', 'Em', 'C', 'D', 'G', 'Bm', 'C', 'D'], 4),
    melodyNotes: seq(
      phrase('B5 _ . D6 | _ . G6 _ | G6 _ . E6 | _ . B5 _'),
      phrase('E6 _ . C6 | _ . G5 _ | F#6 _ . D6 | _ . A5 _'),
      phrase('D6 _ . B5 | _ . G5 _ | B5 _ . F#5 | _ . D5 _'),
      phrase('E5 _ . G5 | _ . C6 _ | D6 _ . A5 | _ . F#5 _'),
      phrase('G5 . B5 D6 | G6 . D6 B5 | E6 . C6 G5 | E5 . G5 C6'),
      phrase('D6 . B5 G5 | D5 . G5 B5 | F#5 . A5 D6 | F#6 . D6 A5'),
      phrase('B5 . G5 D5 | B4 . D5 G5 | C6 . G5 E5 | C5 . E5 G5'),
      phrase('D6 . A5 F#5 | D5 . F#5 A5 | G5 _ B5 _ | D6 _ . .'),
    ),
    counterNotes: seq(
      phrase('G6 . D6 . | B5 . D6 . | E6 . B5 . | G5 . B5 .'),
      phrase('C6 . G5 . | E5 . G5 . | D6 . A5 . | F#5 . A5 .'),
      phrase('B5 . G5 . | D5 . G5 . | F#5 . D5 . | B4 . D5 .'),
      phrase('G5 . E5 . | C5 . E5 . | A5 . F#5 . | D5 . F#5 .'),
      phrase('B5 . D6 . | G6 . D6 . | G5 . C6 . | E6 . C6 .'),
      phrase('B5 . G5 . | D5 . G5 . | A5 . D6 . | F#6 . D6 .'),
      phrase('G5 . B5 . | D6 . B5 . | E5 . G5 . | C6 . G5 .'),
      phrase('F#5 . A5 . | D6 . A5 . | B5 . D6 . | G6 . . .'),
    ),
    drumPattern: DRUM_BLUEGRASS_BOOM,
    swing: 0.1,
  },
  sp_broadway_showtune: {
    voiceProfile: 'one_piece_brass',
    arpStyle: 'banjo',
    ...chords(['F', 'Dm', 'Gm', 'C7', 'F', 'Bb', 'C', 'F'], 4),
    melodyNotes: seq(
      phrase('F5 . A5 C6 | F6 . C6 A5 | D6 . A5 F5 | D5 . F5 A5'),
      phrase('G5 . Bb5 D6 | G6 . D6 Bb5 | C6 . E6 G6 | Bb5 . G5 E5'),
      phrase('F5 . C6 F6 | A6 . F6 C6 | Bb5 . D6 F6 | Bb6 . F6 D6'),
      phrase('C6 . G5 E5 | C5 . E5 G5 | F6 _ C6 _ | A5 _ . .'),
      phrase('A5 . C6 F6 | G5 . C6 E6 | F5 . A5 D6 | E5 . G5 C6'),
      phrase('D5 . F5 Bb5 | C5 . F5 A5 | G5 . Bb5 D6 | C6 . E6 G6'),
      phrase('F6 . A6 F6 | C6 . F6 A6 | Bb5 . D6 F6 | Bb6 . F6 D6'),
      phrase('C6 . E6 G6 | Bb6 . G6 E6 | F6 _ A5 _ | C6 _ . .'),
    ),
    counterNotes: seq(
      phrase('A5 . C6 . | F6 . C6 . | F5 . A5 . | D6 . A5 .'),
      phrase('Bb5 . D6 . | G6 . D6 . | E5 . G5 . | Bb5 . G5 .'),
      phrase('A5 . F5 . | C6 . F5 . | D6 . Bb5 . | F5 . Bb5 .'),
      phrase('E6 . C6 . | G5 . C6 . | C6 . A5 . | F5 . . .'),
      phrase('C6 . A5 . | G5 . C6 . | A5 . F5 . | G5 . C6 .'),
      phrase('F5 . Bb5 . | A5 . F5 . | D6 . Bb5 . | E6 . G6 .'),
      phrase('C6 . F6 . | A6 . F6 . | D6 . F6 . | Bb6 . F6 .'),
      phrase('E6 . G6 . | Bb6 . G6 . | A5 . C6 . | F6 . . .'),
    ),
    drumPattern: DRUM_BLUEGRASS_BOOM,
    swing: 0.14,
  },
  sp_city_wok_shred: {
    voiceProfile: 'south_park_folk',
    arpStyle: 'banjo',
    ...chords(['Em', 'D', 'Em', 'Bm', 'Em', 'G', 'D', 'Em'], 4),
    melodyNotes: seq(
      phrase('E5 . G5 A5 | B5 . D6 B5 | A5 . G5 E5 | D5 . E5 G5'),
      phrase('E5 . G5 B5 | E6 . D6 B5 | B5 . A5 F#5 | D5 . F#5 A5'),
      phrase('G5 . B5 D6 | G6 . E6 D6 | B5 . D6 E6 | G6 . E6 B5'),
      phrase('D6 . A5 F#5 | D5 . F#5 A5 | E6 _ B5 _ | G5 _ . .'),
      phrase('B5 E6 G6 E6 | D6 B5 A5 G5 | A5 D6 F#6 D6 | B5 A5 G5 E5'),
      phrase('G5 B5 D6 G6 | E6 D6 B5 G5 | F#5 A5 D6 F#6 | D6 B5 A5 F#5'),
      phrase('E6 . G6 B6 | A6 . G6 E6 | D6 . F#6 A6 | G6 . F#6 D6'),
      phrase('E6 . B5 G5 | D6 . A5 F#5 | E6 _ G5 _ | B5 _ . .'),
    ),
    counterNotes: seq(
      phrase('E6 B5 G5 E5 | B5 G5 E5 B5 | D6 A5 F#5 D5 | A5 F#5 D5 A5'),
      phrase('E6 B5 G5 E5 | B5 G5 E5 B5 | B5 F#5 D5 B4 | F#5 D5 B4 F#5'),
      phrase('G6 D6 B5 G5 | D6 B5 G5 D6 | E6 B5 G5 E5 | B5 G5 E5 B5'),
      phrase('D6 A5 F#5 D5 | A5 F#5 D5 A5 | E6 B5 G5 E5 | B5 . . .'),
      phrase('G6 E6 B5 G5 | E6 B5 G5 E6 | F#6 D6 A5 F#5 | D6 A5 F#5 D6'),
      phrase('G6 D6 B5 G5 | D6 B5 G5 D6 | A6 F#6 D6 A5 | F#6 D6 A5 F#6'),
      phrase('B6 G6 E6 B5 | G6 E6 B5 G6 | A6 F#6 D6 A5 | F#6 D6 A5 F#6'),
      phrase('G6 E6 B5 G5 | F#6 D6 A5 F#5 | E6 . B5 . | G5 . . .'),
    ),
    bassNotes: seq(
      phrase('E2 . E3 E2 | E2 . B2 G2 | D2 . D3 D2 | D2 . A2 F#2'),
      phrase('E2 E2 E3 B2 | E2 . G2 B2 | B1 B1 B2 F#2 | B1 . D2 F#2'),
      phrase('E2 . E3 G2 | E2 . B2 E3 | G1 . G2 B1 | G1 . D2 G2'),
      phrase('D2 . D3 A2 | D2 . F#2 A2 | E2 . B2 E3 | E2 . . .'),
      phrase('E2 E2 E3 E2 | G2 . E2 B1 | D2 D2 D3 D2 | F#2 . D2 A1'),
      phrase('G1 G1 G2 D2 | G1 . B1 D2 | D2 D2 D3 A2 | D2 . F#2 A2'),
      phrase('E2 . E3 B2 | E2 . G2 B2 | D2 . D3 A2 | D2 . F#2 A2'),
      phrase('E2 . B2 E3 | D2 . A2 D3 | E2 . B2 E3 | E2 . . .'),
    ),
    drumPattern: DRUM_PRIMUS_SLAP,
  },
  sp_casa_bonita_fiesta: {
    voiceProfile: 'one_piece_brass',
    arpStyle: 'banjo',
    ...chords(['Dm', 'A7', 'Gm', 'A', 'Dm', 'C', 'Bb', 'A'], 4),
    melodyNotes: seq(
      phrase('D5 . F5 A5 | D6 . C6 Bb5 | A5 . C#6 E6 | A6 . G6 E6'),
      phrase('G5 . Bb5 D6 | G6 . F6 D6 | A5 . C#6 E6 | A6 . E6 C#6'),
      phrase('D6 . A5 F5 | D5 . F5 A5 | C6 . G5 E5 | C5 . E5 G5'),
      phrase('Bb5 . F5 D5 | Bb4 . D5 F5 | A5 _ C#6 _ | E6 _ . .'),
      phrase('F6 . D6 A5 | F5 . A5 D6 | E6 . C6 G5 | E5 . G5 C6'),
      phrase('D6 . Bb5 F5 | D5 . F5 Bb5 | C#6 . A5 E5 | A5 . C#6 E6'),
      phrase('D6 . F6 A6 | D7 . A6 F6 | C6 . E6 G6 | C7 . G6 E6'),
      phrase('Bb5 . D6 F6 | Bb6 . F6 D6 | A6 _ E6 _ | C#6 _ . .'),
    ),
    counterNotes: seq(
      phrase('F5 . A5 . | D6 . A5 . | E5 . G5 . | C#6 . G5 .'),
      phrase('Bb5 . D6 . | G6 . D6 . | E5 . A5 . | C#6 . A5 .'),
      phrase('A5 . D6 . | F6 . D6 . | G5 . C6 . | E6 . C6 .'),
      phrase('F5 . Bb5 . | D6 . Bb5 . | E5 . A5 . | C#6 . . .'),
      phrase('A5 . D6 . | F6 . D6 . | G5 . C6 . | E6 . C6 .'),
      phrase('F5 . Bb5 . | D6 . Bb5 . | E5 . A5 . | C#6 . A5 .'),
      phrase('A5 . F5 . | D6 . A5 . | G5 . E5 . | C6 . G5 .'),
      phrase('F5 . D5 . | Bb5 . F5 . | C#6 . A5 . | E5 . . .'),
    ),
    drumPattern: DRUM_GENESIS_FUNK,
    swing: 0.06,
  },

  // =========================================================================
  // HOMESTAR RUNNER (Flash-Era 8-Bit Shred & Glowstick Techno!)
  // =========================================================================
  hs_trogdor_8bit: {
    voiceProfile: 'nes_2a03',
    arpStyle: 'fast_chip',
    ...chords(['Em', 'G', 'A', 'D', 'Em', 'G', 'A', 'B'], 4),
    melodyNotes: seq(
      phrase('E5 . E5 G5 | E5 . B4 E5 | G5 . G5 B5 | G5 . D5 G5'),
      phrase('A5 . A5 C#6 | A5 . E5 A5 | D5 . F#5 A5 | D6 . A5 F#5'),
      phrase('E6 . B5 G5 | E5 . G5 B5 | G6 . D6 B5 | G5 . B5 D6'),
      phrase('A6 . E6 C#6 | A5 . C#6 E6 | B5 _ F#5 _ | D#5 _ . .'),
      phrase('E5 E5 G5 B5 | E6 . B5 G5 | G5 G5 B5 D6 | G6 . D6 B5'),
      phrase('A5 A5 C#6 E6 | A6 . E6 C#6 | B5 B5 D#6 F#6 | B6 . F#6 D#6'),
      phrase('G5 . E5 B4 | G5 . B5 E6 | A5 . E5 C#5 | A5 . C#6 E6'),
      phrase('B5 . F#5 D#5 | B5 . D#6 F#6 | E6 _ B5 _ | G5 _ . .'),
    ),
    drumPattern: DRUM_NES_DRIVE,
  },
  hs_strong_badia_techno: {
    voiceProfile: 'matrix_acid',
    arpStyle: 'sparkle',
    ...chords(['Am', 'G', 'F', 'E', 'Am', 'G', 'F', 'E'], 4),
    melodyNotes: seq(
      phrase('A4 . . A4 | C5 . A4 . | G4 . . G4 | B4 . G4 .'),
      phrase('F4 . . F4 | A4 . F4 . | E4 . . E4 | G#4 . E4 .'),
      phrase('A5 . A5 . | E5 . C5 . | G5 . G5 . | D5 . B4 .'),
      phrase('F5 . F5 . | C5 . A4 . | E5 . E5 . | B4 . G#4 .'),
      phrase('A4 A5 . A4 | C5 . A4 A5 | G4 G5 . G4 | B4 . G4 G5'),
      phrase('F4 F5 . F4 | A4 . F4 F5 | E4 E5 . E4 | G#4 . E4 E5'),
      phrase('C6 . A5 E5 | C5 . E5 A5 | B5 . G5 D5 | B4 . D5 G5'),
      phrase('A5 . F5 C5 | A4 . C5 F5 | E5 _ G#5 _ | B5 _ . .'),
    ),
    drumPattern: DRUM_SYNTHPOP_4X4,
    sidechain: true,
  },
  hs_free_country_pop: {
    voiceProfile: 'nes_2a03',
    arpStyle: 'psg_square',
    ...chords(['F', 'C', 'Dm', 'G', 'F', 'C', 'Bb', 'C'], 4),
    melodyNotes: seq(
      phrase('A5 . F5 C5 | A4 . C5 F5 | G5 . E5 C5 | G4 . C5 E5'),
      phrase('F5 . D5 A4 | F4 . A4 D5 | G5 . D5 B4 | G4 . B4 D5'),
      phrase('C6 . A5 F5 | C5 . F5 A5 | G5 . E5 C5 | G4 . C5 E5'),
      phrase('Bb5 . F5 D5 | Bb4 . D5 F5 | C6 _ G5 _ | E5 _ . .'),
      phrase('F5 . A5 C6 | F6 . C6 A5 | E5 . G5 C6 | E6 . C6 G5'),
      phrase('D5 . F5 Bb5 | D6 . Bb5 F5 | E5 . G5 C6 | E6 . C6 G5'),
      phrase('F6 . C6 A5 | F5 . A5 C6 | Bb5 . F5 D5 | Bb4 . D5 F5'),
      phrase('C6 . G5 E5 | C5 . E5 G5 | C6 _ . . | . . . .'),
    ),
    drumPattern: DRUM_NES_DRIVE,
  },
  hs_email_checker_8bit: {
    voiceProfile: 'nes_2a03',
    arpStyle: 'fast_chip',
    ...chords(['D', 'G', 'A', 'D', 'Bm', 'G', 'A', 'D'], 4),
    melodyNotes: seq(
      phrase('F#5 . D5 A4 | F#4 . A4 D5 | G5 . D5 B4 | G4 . B4 D5'),
      phrase('A5 . E5 C#5 | A4 . C#5 E5 | D5 _ F#5 _ | A5 _ . .'),
      phrase('B5 . F#5 D5 | B4 . D5 F#5 | G5 . D5 B4 | G4 . B4 D5'),
      phrase('A5 . E5 C#5 | A4 . C#5 E5 | D6 _ A5 _ | F#5 _ . .'),
      phrase('D6 . A5 F#5 | D5 . F#5 A5 | B5 . G5 D5 | B4 . D5 G5'),
      phrase('C#6 . A5 E5 | C#5 . E5 A5 | D6 . A5 F#5 | D5 . F#5 A5'),
      phrase('G6 . D6 B5 | G5 . B5 D6 | F#6 . D6 A5 | F#5 . A5 D6'),
      phrase('E6 . C#6 A5 | E5 . A5 C#6 | D6 _ A5 _ | F#5 _ . .'),
    ),
    drumPattern: DRUM_NES_DRIVE,
  },

  // =========================================================================
  // DARK SOULS (Cathedral Pipe Organ, Mournful Cello & Timpani)
  // =========================================================================
  ds_firelink_ash: {
    voiceProfile: 'dark_souls_organ',
    arpStyle: 'bell',
    ...chords(['Dm', 'Bb', 'Gm', 'A', 'Dm', 'C', 'Bb', 'A'], 3),
    melodyNotes: seq(
      phrase('D5 _ . . | F5 _ . . | D5 _ . . | A4 _ . .'),
      phrase('Bb4 _ . . | D5 _ . . | A4 _ . . | E4 _ . .'),
      phrase('F5 _ . . | E5 _ D5 _ | C5 _ . . | G4 _ . .'),
      phrase('Bb4 _ . . | F4 _ . . | A4 _ . . | . . . .'),
      phrase('A5 _ . . | F5 _ D5 _ | G5 _ . . | D5 _ Bb4 _'),
      phrase('E5 _ . . | C5 _ G4 _ | C#5 _ . . | A4 _ . .'),
      phrase('D5 _ . F5 | A5 _ . . | Bb4 _ . D5 | F5 _ . .'),
      phrase('G4 _ . Bb4 | D5 _ . . | A4 _ C#5 _ | E5 _ . .'),
    ),
    drumPattern: DRUM_SOULS_DIRGE,
  },
  ds_cathedral_deep: {
    voiceProfile: 'dark_souls_organ',
    arpStyle: 'harpsichord',
    ...chords(['Cm', 'Ab', 'Fm', 'B', 'Cm', 'Eb', 'Ab', 'G'], 3),
    melodyNotes: seq(
      phrase('C5 _ . Eb5 | G5 _ . . | Ab4 _ . C5 | Eb5 _ . .'),
      phrase('F4 _ . Ab4 | C5 _ . . | B4 _ . D#5 | F#5 _ . .'),
      phrase('C5 . Eb5 G5 | C6 . G5 Eb5 | Eb5 . G5 Bb5 | Eb6 . Bb5 G5'),
      phrase('Ab5 . Eb5 C5 | Ab4 . C5 Eb5 | G5 _ D5 _ | B4 _ . .'),
      phrase('G5 _ . Eb5 | C5 _ . . | Ab5 _ . Eb5 | C5 _ . .'),
      phrase('F5 _ . C5 | Ab4 _ . . | G5 _ . D5 | B4 _ . .'),
      phrase('C6 . G5 Eb5 | C5 . Eb5 G5 | Ab5 . C6 Eb6 | Ab6 . Eb6 C6'),
      phrase('G6 . D6 B5 | G5 . B5 D6 | C6 _ G5 _ | Eb5 _ . .'),
    ),
    drumPattern: DRUM_SOULS_BOSS,
  },
  ds_kiln_first_flame: {
    voiceProfile: 'dark_souls_organ',
    arpStyle: 'bell',
    ...chords(['Em', 'C', 'Bb', 'B', 'Em', 'G', 'C', 'B'], 3),
    melodyNotes: seq(
      phrase('E5 _ . B4 | G4 _ . . | C5 _ . G4 | E4 _ . .'),
      phrase('Bb4 _ . F4 | D4 _ . . | B4 _ . F#4 | D#4 _ . .'),
      phrase('E5 . G5 B5 | E6 . B5 G5 | G5 . B5 D6 | G6 . D6 B5'),
      phrase('C6 . G5 E5 | C5 . E5 G5 | B5 _ F#5 _ | D#5 _ . .'),
      phrase('B5 _ . G5 | E5 _ . . | G5 _ . D5 | B4 _ . .'),
      phrase('C6 _ . G5 | E5 _ . . | B5 _ . F#5 | D#5 _ . .'),
      phrase('E6 . B5 G5 | E5 . G5 B5 | C6 . G5 E5 | C5 . E5 G5'),
      phrase('Bb5 . F5 D5 | Bb4 . D5 F5 | B5 _ D#6 _ | F#6 _ . .'),
    ),
    drumPattern: DRUM_SOULS_BOSS,
  },
  ds_abyss_requiem: {
    voiceProfile: 'dark_souls_organ',
    arpStyle: 'music_box',
    ...chords(['Am', 'F', 'Dm', 'E', 'Am', 'C', 'F', 'E'], 3),
    melodyNotes: seq(
      phrase('E5 _ . C5 | _ . A4 _ | F5 _ . C5 | _ . A4 _'),
      phrase('D5 _ . A4 | _ . F4 _ | E5 _ . B4 | _ . G#4 _'),
      phrase('A5 _ . E5 | _ . C5 _ | C6 _ . G5 | _ . E5 _'),
      phrase('F5 _ . C5 | _ . A4 _ | E5 _ . B4 | _ . G#4 _'),
      phrase('A5 . E5 C5 | A4 . C5 E5 | F5 . C5 A4 | F4 . A4 C5'),
      phrase('D5 . A4 F4 | D4 . F4 A4 | E5 . B4 G#4 | E4 . G#4 B4'),
      phrase('C6 . A5 E5 | C5 . E5 A5 | F6 . C6 A5 | F5 . A5 C6'),
      phrase('E6 . B5 G#5 | E5 . G#5 B5 | A5 _ E5 _ | C5 _ . .'),
    ),
    drumPattern: DRUM_SOULS_DIRGE,
  },

  // =========================================================================
  // VAMPIRE SURVIVORS (Baroque Gothic Harpsichord & Cathedral Organ)
  // =========================================================================
  vs_vampire_killer: {
    voiceProfile: 'vampire_baroque',
    arpStyle: 'harpsichord',
    ...chords(['Dm', 'Cm', 'Bb', 'A', 'Dm', 'Gm', 'Bb', 'A'], 4),
    melodyNotes: seq(
      phrase('D5 . A4 D5 | F5 . E5 D5 | C5 . G4 C5 | Eb5 . D5 C5'),
      phrase('Bb4 . F4 Bb4 | D5 . C5 Bb4 | A4 . C#5 E5 | A5 . G5 E5'),
      phrase('D6 . A5 F5 | D5 . F5 A5 | G5 . D5 Bb4 | G4 . Bb4 D5'),
      phrase('Bb5 . F5 D5 | Bb4 . D5 F5 | A5 _ E5 _ | C#5 _ . .'),
      phrase('D5 . F5 A5 | D6 . C6 Bb5 | C5 . Eb5 G5 | C6 . Bb5 A5'),
      phrase('Bb4 . D5 F5 | Bb5 . A5 G5 | A4 . C#5 E5 | A5 . G5 E5'),
      phrase('F6 . D6 A5 | F5 . A5 D6 | G6 . D6 Bb5 | G5 . Bb5 D6'),
      phrase('F6 . D6 Bb5 | F5 . Bb5 D6 | E6 _ C#6 _ | A5 _ . .'),
    ),
    drumPattern: DRUM_BAROQUE_GALLOP,
  },
  vs_bloody_tears: {
    voiceProfile: 'vampire_baroque',
    arpStyle: 'harpsichord',
    ...chords(['Em', 'C', 'D', 'B', 'Em', 'Am', 'C', 'B'], 4),
    melodyNotes: seq(
      phrase('B4 . E5 G5 | B5 . A5 G5 | C5 . E5 G5 | C6 . B5 G5'),
      phrase('D5 . F#5 A5 | D6 . C6 A5 | B4 . D#5 F#5 | B5 . A5 F#5'),
      phrase('E6 . B5 G5 | E5 . G5 B5 | A5 . E5 C5 | A4 . C5 E5'),
      phrase('C6 . G5 E5 | C5 . E5 G5 | B5 _ F#5 _ | D#5 _ . .'),
      phrase('E5 . G5 B5 | E6 . B5 G5 | A5 . C6 E6 | A6 . E6 C6'),
      phrase('C6 . E6 G6 | C7 . G6 E6 | B5 . D#6 F#6 | B6 . F#6 D#6'),
      phrase('G6 . E6 B5 | G5 . B5 E6 | F#6 . D6 A5 | F#5 . A5 D6'),
      phrase('E6 . C6 G5 | E5 . G5 C6 | D#6 _ B5 _ | F#5 _ . .'),
    ),
    drumPattern: DRUM_OPERA_METAL,
  },
  vs_mad_forest: {
    voiceProfile: 'vampire_baroque',
    arpStyle: 'harpsichord',
    ...chords(['Cm', 'Eb', 'Bb', 'A', 'Cm', 'Fm', 'Eb', 'G'], 4),
    melodyNotes: seq(
      phrase('C5 . Eb5 G5 | C6 . Bb5 G5 | Eb5 . G5 Bb5 | Eb6 . D6 Bb5'),
      phrase('Bb4 . D5 F5 | Bb5 . A5 F5 | A4 . C#5 E5 | A5 . G5 E5'),
      phrase('C6 . G5 Eb5 | C5 . Eb5 G5 | F5 . C5 Ab4 | F4 . Ab4 C5'),
      phrase('Eb5 . Bb4 G4 | Eb4 . G4 Bb4 | G5 _ B5 _ | D6 _ . .'),
      phrase('G5 . Eb5 C5 | G5 . C6 Eb6 | Ab5 . F5 C5 | Ab5 . C6 F6'),
      phrase('G5 . Eb5 Bb4 | G5 . Bb5 Eb6 | F5 . D5 B4 | F5 . B5 D6'),
      phrase('C6 . G5 Eb5 | C5 . Eb5 G5 | Bb5 . F5 D5 | Bb4 . D5 F5'),
      phrase('Ab5 . Eb5 C5 | Ab4 . C5 Eb5 | G5 _ B5 _ | D6 _ . .'),
    ),
    drumPattern: DRUM_BAROQUE_GALLOP,
  },
  vs_inlaid_library: {
    voiceProfile: 'vampire_baroque',
    arpStyle: 'music_box',
    ...chords(['Bm', 'D', 'C', 'Bb', 'Bm', 'Em', 'G', 'F#'], 4),
    melodyNotes: seq(
      phrase('F#5 _ . D5 | _ . B4 _ | A5 _ . F#5 | _ . D5 _'),
      phrase('G5 _ . E5 | _ . C5 _ | F5 _ . D5 | _ . Bb4 _'),
      phrase('B5 . F#5 D5 | B4 . D5 F#5 | E5 . B4 G4 | E4 . G4 B4'),
      phrase('G5 . D5 B4 | G4 . B4 D5 | F#5 _ A#5 _ | C#6 _ . .'),
      phrase('D6 _ . B5 | _ . F#5 _ | G5 _ . B5 | _ . E6 _'),
      phrase('B5 _ . G5 | _ . D5 _ | A#5 _ . F#5 | _ . C#5 _'),
      phrase('F#5 . B5 D6 | F#6 . D6 B5 | E5 . G5 B5 | E6 . B5 G5'),
      phrase('D5 . G5 B5 | D6 . B5 G5 | F#5 _ A#5 _ | C#6 _ . .'),
    ),
    drumPattern: DRUM_SNES_COZY,
  },
  vs_clock_tower_overdrive: {
    voiceProfile: 'vampire_baroque',
    arpStyle: 'bell',
    ...chords(['Gm', 'F', 'Eb', 'D', 'Gm', 'Cm', 'Eb', 'D'], 4),
    melodyNotes: seq(
      phrase('G5 . Bb5 D6 | G6 . F6 D6 | F5 . A5 C6 | F6 . Eb6 C6'),
      phrase('Eb5 . G5 Bb5 | Eb6 . D6 Bb5 | D5 . F#5 A5 | D6 . C6 A5'),
      phrase('Bb5 . G5 D5 | Bb4 . D5 G5 | C6 . G5 Eb5 | C5 . Eb5 G5'),
      phrase('Eb6 . Bb5 G5 | Eb5 . G5 Bb5 | D6 _ A5 _ | F#5 _ . .'),
      phrase('G6 . D6 Bb5 | G5 . Bb5 D6 | F6 . C6 A5 | F5 . A5 C6'),
      phrase('Eb6 . Bb5 G5 | Eb5 . G5 Bb5 | D6 . A5 F#5 | D5 . F#5 A5'),
      phrase('Bb5 . D6 G6 | Bb6 . G6 D6 | C6 . Eb6 G6 | C7 . G6 Eb6'),
      phrase('Eb6 . G6 Bb6 | Eb7 . Bb6 G6 | D6 _ F#6 _ | A6 _ . .'),
    ),
    drumPattern: DRUM_OPERA_METAL,
  },

  // =========================================================================
  // MEGA & SONIC BOSS RUSH (FM Slap-Bass + NES Pulse Speedrun Rock)
  // =========================================================================
  ms_cobalt_hill: {
    voiceProfile: 'ym2612_fm',
    arpStyle: 'psg_square',
    ...chords(['C', 'D', 'Em', 'G', 'C', 'D', 'Em', 'B'], 4),
    melodyNotes: seq(
      phrase('G5 . E5 C5 | G5 . C6 E6 | F#5 . D5 A4 | F#5 . A5 D6'),
      phrase('G5 . E5 B4 | G5 . B5 E6 | B5 . G5 D5 | B5 . D6 G6'),
      phrase('C6 . G5 E5 | C5 . E5 G5 | D6 . A5 F#5 | D5 . F#5 A5'),
      phrase('E6 . B5 G5 | E5 . G5 B5 | D#6 _ B5 _ | F#5 _ . .'),
      phrase('E6 . C6 G5 | E5 . G5 C6 | F#6 . D6 A5 | F#5 . A5 D6'),
      phrase('G6 . E6 B5 | G5 . B5 E6 | F#6 . D#6 B5 | F#5 . B5 D#6'),
      phrase('C6 . G5 E5 | C6 . E6 D6 | D6 . A5 F#5 | D6 . F#6 E6'),
      phrase('E6 . B5 G5 | E6 . G6 F#6 | B5 _ D#6 _ | F#6 _ . .'),
    ),
    drumPattern: DRUM_GENESIS_SPEED,
  },
  ms_wily_fortress: {
    voiceProfile: 'nes_2a03',
    arpStyle: 'fast_chip',
    ...chords(['Dm', 'Bb', 'C', 'A', 'Dm', 'Gm', 'C', 'A'], 4),
    melodyNotes: seq(
      phrase('D5 . D5 F5 | A5 . G5 F5 | Bb4 . Bb4 D5 | F5 . E5 D5'),
      phrase('C5 . C5 E5 | G5 . F5 E5 | A4 . C#5 E5 | A5 . G5 E5'),
      phrase('D6 . A5 F5 | D5 . F5 A5 | G5 . D5 Bb4 | G4 . Bb4 D5'),
      phrase('C6 . G5 E5 | C5 . E5 G5 | A5 _ C#6 _ | E6 _ . .'),
      phrase('F6 . D6 A5 | F5 . A5 D6 | G6 . D6 Bb5 | G5 . Bb5 D6'),
      phrase('E6 . C6 G5 | E5 . G5 C6 | A5 . C#6 E6 | A6 . E6 C#6'),
      phrase('D6 . F6 D6 | A5 . D6 F6 | Bb5 . D6 Bb5 | F5 . Bb5 D6'),
      phrase('C6 . E6 C6 | G5 . C6 E6 | C#6 _ A5 _ | E5 _ . .'),
    ),
    drumPattern: DRUM_NES_DRIVE,
  },
  ms_chemical_zone: {
    voiceProfile: 'ym2612_fm',
    arpStyle: 'fast_chip',
    ...chords(['Em', 'G', 'D', 'Bm', 'Em', 'C', 'D', 'B'], 4),
    melodyNotes: seq(
      phrase('E5 . G5 B5 | E6 . B5 G5 | G5 . B5 D6 | G6 . D6 B5'),
      phrase('F#5 . A5 D6 | F#6 . D6 A5 | B5 . F#5 D5 | B4 . D5 F#5'),
      phrase('E5 . B4 G4 | E5 . G5 B5 | C6 . G5 E5 | C5 . E5 G5'),
      phrase('D6 . A5 F#5 | D5 . F#5 A5 | B5 _ D#6 _ | F#6 _ . .'),
      phrase('G6 . E6 B5 | G5 . B5 E6 | C6 . G5 E5 | C5 . E5 G5'),
      phrase('D6 . A5 F#5 | D5 . F#5 A5 | B5 . F#5 D#5 | B4 . D#5 F#5'),
      phrase('E6 . G6 E6 | B5 . E6 G6 | C6 . E6 C6 | G5 . C6 E6'),
      phrase('D6 . F#6 D6 | A5 . D6 F#6 | F#6 _ D#6 _ | B5 _ . .'),
    ),
    drumPattern: DRUM_GENESIS_FUNK,
    swing: 0.06,
  },
  ms_sky_sanctuary_fm: {
    voiceProfile: 'ym2612_fm',
    arpStyle: 'bell',
    ...chords(['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'G'], 4),
    melodyNotes: seq(
      phrase('A5 _ . F5 | _ . C5 _ | B5 _ . G5 | _ . D5 _'),
      phrase('G5 _ . E5 | _ . B4 _ | A5 _ . E5 | _ . C5 _'),
      phrase('F5 . A5 C6 | F6 . C6 A5 | G5 . B5 D6 | G6 . D6 B5'),
      phrase('C6 . G5 E5 | C5 . E5 G5 | G5 . B5 D6 | G6 . D6 B5'),
      phrase('F6 . C6 A5 | F5 . A5 C6 | G6 . D6 B5 | G5 . B5 D6'),
      phrase('E6 . B5 G5 | E5 . G5 B5 | A6 . E6 C6 | A5 . C6 E6'),
      phrase('F6 . A6 F6 | C6 . F6 A6 | G6 . B6 G6 | D6 . G6 B6'),
      phrase('C7 _ G6 _ | E6 _ . . | B6 _ G6 _ | D6 _ . .'),
    ),
    drumPattern: DRUM_GENESIS_SPEED,
  },
  ms_proto_whistle_8bit: {
    voiceProfile: 'nes_2a03',
    arpStyle: 'fast_chip',
    ...chords(['Am', 'F', 'G', 'Am', 'Am', 'C', 'F', 'E'], 4),
    melodyNotes: seq(
      phrase('E5 _ . C5 | _ . A4 _ | F5 _ . C5 | _ . A4 _'),
      phrase('G5 _ . D5 | _ . B4 _ | E5 _ . C5 | _ . A4 _'),
      phrase('A5 . E5 C5 | A4 . C5 E5 | C6 . G5 E5 | C5 . E5 G5'),
      phrase('F5 . C5 A4 | F4 . A4 C5 | E5 _ G#5 _ | B5 _ . .'),
      phrase('E5 . A5 C6 | E6 . C6 A5 | C6 . E6 G6 | C7 . G6 E6'),
      phrase('F5 . A5 C6 | F6 . C6 A5 | E5 . G#5 B5 | E6 . B5 G#5'),
      phrase('A5 . C6 E6 | A6 . E6 C6 | F5 . A5 C6 | F6 . C6 A5'),
      phrase('D5 . F5 A5 | D6 . A5 F5 | E6 _ B5 _ | G#5 _ . .'),
    ),
    drumPattern: DRUM_NES_DRIVE,
  },
};

export const VOICE_PROFILE_BY_MODE: Record<string, MusicVoiceProfile> = {
  cyberpunk: 'cyberpunk_synth',
  ironmouse: 'ironmouse_opera',
  matrix: 'matrix_acid',
  one_piece: 'one_piece_brass',
  dragon_ball: 'dragon_ball_rock',
  sega_genesis: 'ym2612_fm',
  mega_sonic: 'ym2612_fm',
  vectormon: 'nes_2a03',
  nintendo: 'snes_spc700',
  homestar: 'nes_2a03',
  south_park: 'south_park_folk',
  playstation: 'ps1_spu',
  xbox: 'xbox_soundstorm',
  symphonic: 'dark_souls_organ',
  dark_souls: 'dark_souls_organ',
  vampire_survivors: 'vampire_baroque',
  arcade_rock: 'dragon_ball_rock',
  jujutsu_kaisen: 'dragon_ball_rock',
  demon_slayer: 'one_piece_brass',
  chainsaw_man: 'cyberpunk_synth',
  hazbin_hotel: 'ironmouse_opera',
  hades: 'ps1_spu',
  hollow_knight: 'vampire_baroque',
  jojo: 'one_piece_brass',
  bleach: 'dragon_ball_rock',
  arcane: 'cyberpunk_synth',
  doom: 'xbox_soundstorm',
};
