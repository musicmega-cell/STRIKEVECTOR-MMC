export type MmtmMode = 'theater' | 'music' | 'vu';

export type MmtmTheaterStyle = 'Ambient Edge Wash' | 'Soft Radial Glow' | 'Solid Diffused';
export type MmtmOrientation = 'Normal' | 'Left of Main' | 'Right of Main' | 'Top' | 'Bottom';
export type MmtmSpiralPalette =
  | 'Classic B&W'
  | 'Rainbow'
  | 'Neon Synthwave'
  | 'Pastels'
  | 'Watercolor'
  | 'Fire & Ember'
  | 'Ocean Abyss'
  | 'Aurora Borealis'
  | 'Sunset Vapor'
  | 'Match Theater Color';

export type MmtmMusicPattern =
  | 'Random Bright Pulse'
  | 'Rainbow Wave'
  | 'Color Rain'
  | 'Solid Color Pulse'
  | 'Aurora Drift'
  | 'Beat Strobe Burst'
  | 'Plasma / Liquid Lava'
  | 'Kaleidoscope / Geometric Pulse'
  | 'Nebula / Starfield'
  | 'Ripple Waves'
  | 'Fireflies'
  | 'Floating Embers'
  | 'Fractal Blossom'
  | 'Sierpinski Echo'
  | 'Spiral Vortex'
  | 'Hypnotic Pinwheel Spiral'
  | 'Double Helix Spiral'
  | 'Logarithmic Ribbon Spiral'
  | 'Concentric Twist Tunnel'
  | 'Square Vortex Spiral';

export type MmtmVuStyle =
  | 'Segmented LED Bars'
  | 'Smooth Gradient Ribbon'
  | 'Center-Out Dual Bar'
  | 'Circular / Arc Meter'
  | 'VU Color Rain'
  | 'Hypnotic Pinwheel Spiral'
  | 'Double Helix Spiral'
  | 'Logarithmic Ribbon Spiral'
  | 'Concentric Twist Tunnel'
  | 'Square Vortex Spiral';

export type MmtmVuOrientation = 'Vertical' | 'Horizontal' | 'Mirrored Outward';
export type MmtmVuGradient =
  | 'Classic (Green→Yellow→Red)'
  | 'Neon Synthwave'
  | 'Ice Blue→White'
  | 'Monochrome Accent'
  | 'Match Theater Color';

export interface MmtmSettings {
  enabled: boolean;
  dynamicMode: boolean;
  mode: MmtmMode;
  theaterStyle: MmtmTheaterStyle;
  theaterColor: string;
  followStageColor: boolean;
  orientation: MmtmOrientation;
  mirrorOutward: boolean;
  nightWarmFilter: boolean;
  brightness: number;
  saturation: number;
  smoothing: number;
  overlayOpacity: number;
  musicPattern: MmtmMusicPattern;
  musicSensitivity: number;
  musicSolidColor: string;
  musicTheaterBg: boolean;
  spiralPalette: MmtmSpiralPalette;
  spiralSpeed: number;
  vuStyle: MmtmVuStyle;
  vuOrientation: MmtmVuOrientation;
  vuGradient: MmtmVuGradient;
  vuBarCount: number;
  vuBarGap: number;
  vuDecay: number;
  vuPeakHoldMs: number;
  vuNoiseGate: number;
  vuMirrorStereo: boolean;
  vuDarkBacking: boolean;
}

export const MMTM_THEATER_STYLES: MmtmTheaterStyle[] = [
  'Ambient Edge Wash',
  'Soft Radial Glow',
  'Solid Diffused',
];

export const MMTM_ORIENTATIONS: MmtmOrientation[] = [
  'Normal',
  'Left of Main',
  'Right of Main',
  'Top',
  'Bottom',
];

export const MMTM_SPIRAL_PALETTES: MmtmSpiralPalette[] = [
  'Classic B&W',
  'Rainbow',
  'Neon Synthwave',
  'Pastels',
  'Watercolor',
  'Fire & Ember',
  'Ocean Abyss',
  'Aurora Borealis',
  'Sunset Vapor',
  'Match Theater Color',
];

export const MMTM_MUSIC_PATTERNS: MmtmMusicPattern[] = [
  'Random Bright Pulse',
  'Rainbow Wave',
  'Color Rain',
  'Solid Color Pulse',
  'Aurora Drift',
  'Beat Strobe Burst',
  'Plasma / Liquid Lava',
  'Kaleidoscope / Geometric Pulse',
  'Nebula / Starfield',
  'Ripple Waves',
  'Fireflies',
  'Floating Embers',
  'Fractal Blossom',
  'Sierpinski Echo',
  'Spiral Vortex',
  'Hypnotic Pinwheel Spiral',
  'Double Helix Spiral',
  'Logarithmic Ribbon Spiral',
  'Concentric Twist Tunnel',
  'Square Vortex Spiral',
];

export const MMTM_VU_STYLES: MmtmVuStyle[] = [
  'Segmented LED Bars',
  'Smooth Gradient Ribbon',
  'Center-Out Dual Bar',
  'Circular / Arc Meter',
  'VU Color Rain',
  'Hypnotic Pinwheel Spiral',
  'Double Helix Spiral',
  'Logarithmic Ribbon Spiral',
  'Concentric Twist Tunnel',
  'Square Vortex Spiral',
];

export const MMTM_VU_ORIENTATIONS: MmtmVuOrientation[] = [
  'Vertical',
  'Horizontal',
  'Mirrored Outward',
];

export const MMTM_VU_GRADIENTS: MmtmVuGradient[] = [
  'Classic (Green→Yellow→Red)',
  'Neon Synthwave',
  'Ice Blue→White',
  'Monochrome Accent',
  'Match Theater Color',
];

export const DEFAULT_MMTM_SETTINGS: MmtmSettings = {
  enabled: false,
  dynamicMode: false,
  mode: 'music',
  theaterStyle: 'Soft Radial Glow',
  theaterColor: '#38bdf8',
  followStageColor: true,
  orientation: 'Normal',
  mirrorOutward: false,
  nightWarmFilter: false,
  brightness: 0.72,
  saturation: 1.05,
  smoothing: 0.45,
  overlayOpacity: 0.84,
  musicPattern: 'Aurora Drift',
  musicSensitivity: 1.45,
  musicSolidColor: '#38bdf8',
  musicTheaterBg: true,
  spiralPalette: 'Neon Synthwave',
  spiralSpeed: 1.0,
  vuStyle: 'Segmented LED Bars',
  vuOrientation: 'Mirrored Outward',
  vuGradient: 'Match Theater Color',
  vuBarCount: 16,
  vuBarGap: 4,
  vuDecay: 0.35,
  vuPeakHoldMs: 600,
  vuNoiseGate: 0.03,
  vuMirrorStereo: true,
  vuDarkBacking: true,
};

export interface MmtmPreset {
  id: 'gaming' | 'movies' | 'late_night' | 'party';
  name: string;
  description: string;
  patch: Partial<MmtmSettings>;
}

export const MMTM_PRESETS: MmtmPreset[] = [
  {
    id: 'gaming',
    name: 'Gaming',
    description: 'Vibrant radial theater glow & crisp stage-matched aura',
    patch: {
      mode: 'theater',
      theaterStyle: 'Soft Radial Glow',
      brightness: 0.85,
      saturation: 1.15,
      smoothing: 0.42,
      overlayOpacity: 0.82,
      nightWarmFilter: false,
      followStageColor: true,
    },
  },
  {
    id: 'movies',
    name: 'Movies',
    description: 'Soft ambient edge diffusion tuned for deep contrast',
    patch: {
      mode: 'theater',
      theaterStyle: 'Ambient Edge Wash',
      brightness: 0.52,
      saturation: 0.92,
      smoothing: 0.75,
      overlayOpacity: 0.72,
      nightWarmFilter: false,
      followStageColor: true,
    },
  },
  {
    id: 'late_night',
    name: 'Late Night',
    description: 'Warm amber eye-comfort filter with calming aurora drift',
    patch: {
      mode: 'music',
      musicPattern: 'Fireflies',
      brightness: 0.46,
      saturation: 0.82,
      smoothing: 0.78,
      overlayOpacity: 0.7,
      nightWarmFilter: true,
      musicTheaterBg: true,
    },
  },
  {
    id: 'party',
    name: 'Party',
    description: 'High-reactivity beat patterns & synthwave spirals',
    patch: {
      mode: 'music',
      musicPattern: 'Hypnotic Pinwheel Spiral',
      spiralPalette: 'Neon Synthwave',
      musicSensitivity: 1.85,
      spiralSpeed: 1.35,
      brightness: 0.95,
      saturation: 1.35,
      overlayOpacity: 0.9,
      nightWarmFilter: false,
    },
  },
];

export const MMTM_DYNAMIC_INTERVAL_MS = 150_000; // 2.5 minutes between automatic effect switches

export interface MmtmDynamicCycleEntry {
  label: string;
  patch: Partial<MmtmSettings>;
}

export const MMTM_DYNAMIC_PRESETS: MmtmDynamicCycleEntry[] = [
  {
    label: 'Aurora Drift',
    patch: { mode: 'music', musicPattern: 'Aurora Drift', musicTheaterBg: true },
  },
  {
    label: 'Neon Synthwave Pinwheel',
    patch: { mode: 'music', musicPattern: 'Hypnotic Pinwheel Spiral', spiralPalette: 'Neon Synthwave', spiralSpeed: 1.15 },
  },
  {
    label: 'VU Color Rain',
    patch: { mode: 'vu', vuStyle: 'VU Color Rain', vuGradient: 'Neon Synthwave', vuDarkBacking: true },
  },
  {
    label: 'Soft Radial Theater Glow',
    patch: { mode: 'theater', theaterStyle: 'Soft Radial Glow' },
  },
  {
    label: 'Nebula Starfield',
    patch: { mode: 'music', musicPattern: 'Nebula / Starfield', musicTheaterBg: true },
  },
  {
    label: 'Double Helix (Rainbow)',
    patch: { mode: 'music', musicPattern: 'Double Helix Spiral', spiralPalette: 'Rainbow', spiralSpeed: 1.0 },
  },
  {
    label: 'Center-Out Dual VU',
    patch: { mode: 'vu', vuStyle: 'Center-Out Dual Bar', vuOrientation: 'Horizontal', vuGradient: 'Classic (Green→Yellow→Red)' },
  },
  {
    label: 'Plasma Liquid Lava',
    patch: { mode: 'music', musicPattern: 'Plasma / Liquid Lava', musicTheaterBg: false },
  },
  {
    label: 'Kaleidoscope Pulse',
    patch: { mode: 'music', musicPattern: 'Kaleidoscope / Geometric Pulse', spiralPalette: 'Aurora Borealis' },
  },
  {
    label: 'Circular Arc VU',
    patch: { mode: 'vu', vuStyle: 'Circular / Arc Meter', vuGradient: 'Neon Synthwave', vuBarCount: 20 },
  },
  {
    label: 'Fractal Blossom',
    patch: { mode: 'music', musicPattern: 'Fractal Blossom', spiralPalette: 'Sunset Vapor' },
  },
  {
    label: 'Concentric Twist Tunnel',
    patch: { mode: 'vu', vuStyle: 'Concentric Twist Tunnel', spiralPalette: 'Fire & Ember', spiralSpeed: 1.05 },
  },
  {
    label: 'Ambient Edge Theater',
    patch: { mode: 'theater', theaterStyle: 'Ambient Edge Wash' },
  },
  {
    label: 'Segmented LED Bars',
    patch: { mode: 'vu', vuStyle: 'Segmented LED Bars', vuOrientation: 'Mirrored Outward', vuGradient: 'Match Theater Color' },
  },
];

const MMTM_STORAGE_KEY = 'strikevector_mmtm_v1';

export function loadMmtmSettings(): MmtmSettings {
  try {
    const raw = window.localStorage.getItem(MMTM_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MMTM_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<MmtmSettings>;
    return { ...DEFAULT_MMTM_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_MMTM_SETTINGS };
  }
}

export function saveMmtmSettings(settings: MmtmSettings): void {
  try {
    window.localStorage.setItem(MMTM_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / private mode
  }
}

export interface RGB {
  r: number;
  g: number;
  b: number;
  a?: number;
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  const num = Number.parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (!Number.isFinite(num)) return { r: 56, g: 189, b: 248 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function numberToHex(color: number): string {
  return `#${Math.max(0, Math.min(0xffffff, Math.round(color))).toString(16).padStart(6, '0')}`;
}

export function rgbToCss(c: RGB, alphaOverride?: number): string {
  const a = alphaOverride !== undefined ? alphaOverride : c.a !== undefined ? c.a : 1;
  return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${Math.max(0, Math.min(1, a))})`;
}

export function hsvToRgb(h: number, s: number, v: number, a = 1): RGB {
  const hh = ((h % 1) + 1) % 1;
  const ss = Math.max(0, Math.min(1, s));
  const vv = Math.max(0, Math.min(1, v));
  const i = Math.floor(hh * 6);
  const f = hh * 6 - i;
  const p = vv * (1 - ss);
  const q = vv * (1 - f * ss);
  const t = vv * (1 - (1 - f) * ss);
  let r = 0;
  let g = 0;
  let b = 0;
  switch (i % 6) {
    case 0:
      r = vv; g = t; b = p;
      break;
    case 1:
      r = q; g = vv; b = p;
      break;
    case 2:
      r = p; g = vv; b = t;
      break;
    case 3:
      r = p; g = q; b = vv;
      break;
    case 4:
      r = t; g = p; b = vv;
      break;
    case 5:
      r = vv; g = p; b = q;
      break;
  }
  return { r: r * 255, g: g * 255, b: b * 255, a };
}

export function rgbToHsv(c: RGB): { h: number; s: number; v: number } {
  const r = c.r / 255;
  const g = c.g / 255;
  const b = c.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
    if (h < 0) h += 1;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

export function adjustColor(c: RGB, factor: number): RGB {
  return {
    r: Math.max(0, Math.min(255, c.r * factor)),
    g: Math.max(0, Math.min(255, c.g * factor)),
    b: Math.max(0, Math.min(255, c.b * factor)),
    a: c.a,
  };
}

export function applyGrade(c: RGB, brightness: number, saturation: number, warm: boolean): RGB {
  const { h, s, v } = rgbToHsv(c);
  const out = hsvToRgb(h, Math.min(1, s * saturation), Math.min(1, v * brightness), c.a ?? 1);
  if (!warm) return out;
  return {
    r: Math.min(255, out.r * 1.06),
    g: out.g * 0.9,
    b: out.b * 0.68,
    a: out.a,
  };
}

export function lerpRgb(c1: RGB, c2: RGB, t: number, alpha?: number): RGB {
  const f = Math.max(0, Math.min(1, t));
  return {
    r: c1.r + (c2.r - c1.r) * f,
    g: c1.g + (c2.g - c1.g) * f,
    b: c1.b + (c2.b - c1.b) * f,
    a: alpha !== undefined ? alpha : ((c1.a ?? 1) + ((c2.a ?? 1) - (c1.a ?? 1)) * f),
  };
}

export function getPaletteStops(palette: MmtmSpiralPalette, theaterRgb: RGB): RGB[] {
  switch (palette) {
    case 'Rainbow':
      return [0, 1, 2, 3, 4, 5].map((i) => hsvToRgb(i / 6, 0.94, 0.98));
    case 'Neon Synthwave':
      return [
        { r: 0, g: 245, b: 255 },
        { r: 110, g: 60, b: 255 },
        { r: 255, g: 0, b: 180 },
        { r: 255, g: 110, b: 0 },
      ];
    case 'Pastels':
      return [
        { r: 255, g: 186, b: 210 },
        { r: 255, g: 224, b: 178 },
        { r: 186, g: 242, b: 216 },
        { r: 184, g: 216, b: 255 },
        { r: 216, g: 192, b: 255 },
      ];
    case 'Watercolor':
      return [
        { r: 84, g: 178, b: 192, a: 0.84 },
        { r: 232, g: 152, b: 168, a: 0.82 },
        { r: 242, g: 206, b: 134, a: 0.82 },
        { r: 138, g: 156, b: 224, a: 0.84 },
        { r: 126, g: 202, b: 172, a: 0.82 },
      ];
    case 'Fire & Ember':
      return [
        { r: 255, g: 238, b: 110 },
        { r: 255, g: 140, b: 24 },
        { r: 220, g: 38, b: 28 },
        { r: 95, g: 14, b: 18 },
      ];
    case 'Ocean Abyss':
      return [
        { r: 130, g: 255, b: 245 },
        { r: 26, g: 170, b: 230 },
        { r: 18, g: 72, b: 165 },
        { r: 8, g: 22, b: 62 },
      ];
    case 'Aurora Borealis':
      return [
        { r: 46, g: 255, b: 175 },
        { r: 24, g: 210, b: 235 },
        { r: 150, g: 90, b: 255 },
        { r: 16, g: 48, b: 74 },
      ];
    case 'Sunset Vapor':
      return [
        { r: 255, g: 208, b: 118 },
        { r: 255, g: 112, b: 128 },
        { r: 210, g: 62, b: 178 },
        { r: 68, g: 32, b: 112 },
      ];
    case 'Match Theater Color':
      return [
        adjustColor(theaterRgb, 1.35),
        adjustColor(theaterRgb, 1.12),
        theaterRgb,
        adjustColor(theaterRgb, 0.42),
      ];
    case 'Classic B&W':
    default:
      return [
        { r: 248, g: 248, b: 250 },
        { r: 12, g: 12, b: 14 },
      ];
  }
}

export function spiralPaletteColor(
  t: number,
  palette: MmtmSpiralPalette,
  theaterRgb: RGB,
  hueShift: number,
  brightness: number,
  alpha = 1,
): RGB {
  const stops = getPaletteStops(palette, theaterRgb);
  if (palette === 'Classic B&W') {
    const col = Math.round(t) % 2 === 0 ? stops[0] : stops[1];
    if (col.r > 128) {
      const v = Math.max(180, Math.min(255, 225 + 30 * brightness));
      return { r: v, g: v, b: v, a: alpha };
    }
    return { r: 10, g: 10, b: 12, a: alpha };
  }
  const pos = (((t + hueShift) % 1) + 1) % 1;
  const scaled = pos * stops.length;
  const idx0 = Math.floor(scaled) % stops.length;
  const idx1 = (idx0 + 1) % stops.length;
  const frac = scaled - Math.floor(scaled);
  const col = lerpRgb(stops[idx0], stops[idx1], frac, alpha);
  const b = Math.max(0.32, Math.min(1.15, brightness));
  return {
    r: Math.max(0, Math.min(255, col.r * b)),
    g: Math.max(0, Math.min(255, col.g * b)),
    b: Math.max(0, Math.min(255, col.b * b)),
    a: Math.max(0, Math.min(1, (col.a ?? 1) * alpha)),
  };
}

export function vuRatingColor(
  fraction: number,
  gradient: MmtmVuGradient,
  theaterRgb: RGB,
): RGB {
  const f = Math.max(0, Math.min(1, fraction));
  if (gradient === 'Neon Synthwave') {
    return f < 0.5
      ? hsvToRgb(0.52 + f * 0.56, 0.95, 0.95)
      : hsvToRgb(0.8 + (f - 0.5) * 0.24, 0.95, 1.0);
  }
  if (gradient === 'Ice Blue→White') {
    return hsvToRgb(0.56 - f * 0.05, Math.max(0.05, 0.92 - f * 0.85), 0.72 + f * 0.28);
  }
  if (gradient === 'Monochrome Accent') {
    return hsvToRgb(0.58, 0.78, 0.35 + f * 0.65);
  }
  if (gradient === 'Match Theater Color') {
    const hsv = rgbToHsv(theaterRgb);
    return hsvToRgb(hsv.h, Math.max(0.35, hsv.s), Math.max(0.28, Math.min(1.0, 0.4 + 0.6 * f)));
  }
  if (f < 0.62) {
    return hsvToRgb(0.34 - (f / 0.62) * 0.18, 0.95, 0.88);
  }
  if (f < 0.84) {
    return hsvToRgb(0.16 - ((f - 0.62) / 0.22) * 0.11, 0.98, 0.98);
  }
  return hsvToRgb(0.02, 0.98, 1.0);
}
