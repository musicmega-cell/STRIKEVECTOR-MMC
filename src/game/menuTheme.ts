export interface MenuThemeConfig {
  panelBg: string;
  panelOpacity: number;
  cardBg: string;
  insetBg: string;
  borderColor: string;
  headingColor: string;
  bodyTextColor: string;
  mutedTextColor: string;
  primaryAccent: string;
  primaryButtonText: string;
  secondaryAccent: string;
  activeTabBg: string;
  activeTabText: string;
  controlBg: string;
  controlText: string;
}

export interface MenuThemePreset {
  id: string;
  name: string;
  theme: MenuThemeConfig;
}

export const DEFAULT_MENU_THEME: MenuThemeConfig = {
  panelBg: '#0e1118',
  panelOpacity: 0.88,
  cardBg: '#0f172a',
  insetBg: '#020617',
  borderColor: '#1e293b',
  headingColor: '#ffffff',
  bodyTextColor: '#cbd5e1',
  mutedTextColor: '#94a3b8',
  primaryAccent: '#38bdf8',
  primaryButtonText: '#020617',
  secondaryAccent: '#f43f5e',
  activeTabBg: '#1e293b',
  activeTabText: '#ffffff',
  controlBg: '#0f172a',
  controlText: '#e2e8f0',
};

export const MENU_THEME_PRESETS: MenuThemePreset[] = [
  {
    id: 'midnight_vector',
    name: 'Midnight Vector',
    theme: { ...DEFAULT_MENU_THEME },
  },
  {
    id: 'obsidian_crimson',
    name: 'Obsidian Crimson',
    theme: {
      panelBg: '#120a0d',
      panelOpacity: 0.9,
      cardBg: '#1b0f14',
      insetBg: '#0b0508',
      borderColor: '#3f1d28',
      headingColor: '#fff1f2',
      bodyTextColor: '#e2c7cd',
      mutedTextColor: '#a8848e',
      primaryAccent: '#f43f5e',
      primaryButtonText: '#ffffff',
      secondaryAccent: '#f59e0b',
      activeTabBg: '#4c1121',
      activeTabText: '#ffe4e6',
      controlBg: '#1f1016',
      controlText: '#fce7f3',
    },
  },
  {
    id: 'cyber_violet',
    name: 'Cyber Violet',
    theme: {
      panelBg: '#0d0b1a',
      panelOpacity: 0.88,
      cardBg: '#16122b',
      insetBg: '#090714',
      borderColor: '#31255a',
      headingColor: '#f5f3ff',
      bodyTextColor: '#d8cef5',
      mutedTextColor: '#9d8ec7',
      primaryAccent: '#a855f7',
      primaryButtonText: '#ffffff',
      secondaryAccent: '#22d3ee',
      activeTabBg: '#3b1f6e',
      activeTabText: '#f5f3ff',
      controlBg: '#191333',
      controlText: '#ede9fe',
    },
  },
  {
    id: 'emerald_synth',
    name: 'Emerald Synth',
    theme: {
      panelBg: '#071310',
      panelOpacity: 0.89,
      cardBg: '#0c1f1a',
      insetBg: '#040b09',
      borderColor: '#1b4337',
      headingColor: '#ecfdf5',
      bodyTextColor: '#bde7d8',
      mutedTextColor: '#7fb3a0',
      primaryAccent: '#10b981',
      primaryButtonText: '#022c22',
      secondaryAccent: '#fbbf24',
      activeTabBg: '#11382d',
      activeTabText: '#ecfdf5',
      controlBg: '#0e241e',
      controlText: '#d1fae5',
    },
  },
  {
    id: 'amber_terminal',
    name: 'Amber Terminal',
    theme: {
      panelBg: '#120e07',
      panelOpacity: 0.9,
      cardBg: '#1c160b',
      insetBg: '#0b0803',
      borderColor: '#453214',
      headingColor: '#fffbeb',
      bodyTextColor: '#ebd7a7',
      mutedTextColor: '#b09661',
      primaryAccent: '#f59e0b',
      primaryButtonText: '#1c1202',
      secondaryAccent: '#fb7185',
      activeTabBg: '#422c0c',
      activeTabText: '#fef3c7',
      controlBg: '#21190c',
      controlText: '#fef3c7',
    },
  },
  {
    id: 'glacier_slate',
    name: 'Glacier Slate',
    theme: {
      panelBg: '#0b1420',
      panelOpacity: 0.86,
      cardBg: '#111e2e',
      insetBg: '#060c14',
      borderColor: '#253b54',
      headingColor: '#f0f9ff',
      bodyTextColor: '#cbe1f4',
      mutedTextColor: '#88aac7',
      primaryAccent: '#22d3ee',
      primaryButtonText: '#041c24',
      secondaryAccent: '#818cf8',
      activeTabBg: '#1a3652',
      activeTabText: '#e0f2fe',
      controlBg: '#132336',
      controlText: '#e0f2fe',
    },
  },
  {
    id: 'parchment_daylight',
    name: 'Parchment Daylight',
    theme: {
      panelBg: '#f4f1ea',
      panelOpacity: 0.94,
      cardBg: '#ebe6dc',
      insetBg: '#ffffff',
      borderColor: '#cfc7b8',
      headingColor: '#18181b',
      bodyTextColor: '#3f3f46',
      mutedTextColor: '#71717a',
      primaryAccent: '#0284c7',
      primaryButtonText: '#ffffff',
      secondaryAccent: '#dc2626',
      activeTabBg: '#18181b',
      activeTabText: '#fafafa',
      controlBg: '#ffffff',
      controlText: '#18181b',
    },
  },
];

const MENU_THEME_STORAGE_KEY = 'strikevector_menu_theme_v1';

export function normalizeHex(hex: string, fallback: string): string {
  const clean = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toLowerCase();
  return fallback;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = normalizeHex(hex, '#0e1118').slice(1);
  const num = Number.parseInt(clean, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const a = Math.max(0.1, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
}

export function loadMenuTheme(): MenuThemeConfig {
  try {
    const raw = window.localStorage.getItem(MENU_THEME_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MENU_THEME };
    const parsed = JSON.parse(raw) as Partial<MenuThemeConfig>;
    return {
      ...DEFAULT_MENU_THEME,
      ...parsed,
      panelOpacity:
        typeof parsed.panelOpacity === 'number'
          ? Math.max(0.55, Math.min(0.98, parsed.panelOpacity))
          : DEFAULT_MENU_THEME.panelOpacity,
    };
  } catch {
    return { ...DEFAULT_MENU_THEME };
  }
}

export function saveMenuTheme(theme: MenuThemeConfig): void {
  try {
    window.localStorage.setItem(MENU_THEME_STORAGE_KEY, JSON.stringify(theme));
  } catch {
    // Ignore storage quota / private mode
  }
}

function hslToHex(h: number, s: number, l: number): string {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(1, s));
  const ll = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ll - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hh < 60) {
    r = c; g = x;
  } else if (hh < 120) {
    r = x; g = c;
  } else if (hh < 180) {
    g = c; b = x;
  } else if (hh < 240) {
    g = x; b = c;
  } else if (hh < 300) {
    r = x; b = c;
  } else {
    r = c; b = x;
  }
  const toHex = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function generateRandomMenuTheme(): MenuThemeConfig {
  const hue = Math.floor(Math.random() * 360);
  const secondaryHue = (hue + 145) % 360;
  const lightMode = Math.random() < 0.2;
  if (lightMode) {
    return {
      panelBg: hslToHex(hue, 0.22, 0.94),
      panelOpacity: 0.94,
      cardBg: hslToHex(hue, 0.2, 0.89),
      insetBg: '#ffffff',
      borderColor: hslToHex(hue, 0.2, 0.76),
      headingColor: '#111827',
      bodyTextColor: '#374151',
      mutedTextColor: '#6b7280',
      primaryAccent: hslToHex(hue, 0.82, 0.44),
      primaryButtonText: '#ffffff',
      secondaryAccent: hslToHex(secondaryHue, 0.78, 0.48),
      activeTabBg: hslToHex(hue, 0.42, 0.2),
      activeTabText: '#ffffff',
      controlBg: '#ffffff',
      controlText: '#111827',
    };
  }
  return {
    panelBg: hslToHex(hue, 0.36, 0.08),
    panelOpacity: 0.9,
    cardBg: hslToHex(hue, 0.34, 0.12),
    insetBg: hslToHex(hue, 0.42, 0.05),
    borderColor: hslToHex(hue, 0.3, 0.24),
    headingColor: hslToHex(hue, 0.22, 0.96),
    bodyTextColor: hslToHex(hue, 0.16, 0.82),
    mutedTextColor: hslToHex(hue, 0.14, 0.62),
    primaryAccent: hslToHex(hue, 0.88, 0.58),
    primaryButtonText: '#040914',
    secondaryAccent: hslToHex(secondaryHue, 0.84, 0.6),
    activeTabBg: hslToHex(hue, 0.44, 0.24),
    activeTabText: '#ffffff',
    controlBg: hslToHex(hue, 0.32, 0.14),
    controlText: hslToHex(hue, 0.2, 0.92),
  };
}
