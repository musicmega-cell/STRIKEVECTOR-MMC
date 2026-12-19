import { Palette, RotateCcw, Shuffle, X } from 'lucide-react';
import {
  DEFAULT_MENU_THEME,
  generateRandomMenuTheme,
  MENU_THEME_PRESETS,
  normalizeHex,
  type MenuThemeConfig,
} from '../game/menuTheme';

interface MenuThemeModalProps {
  open: boolean;
  theme: MenuThemeConfig;
  onChange: (next: MenuThemeConfig) => void;
  onClose: () => void;
}

type ColorFieldKey = Exclude<keyof MenuThemeConfig, 'panelOpacity'>;

interface ColorFieldDef {
  key: ColorFieldKey;
  label: string;
}

const THEME_GROUPS: { title: string; fields: ColorFieldDef[] }[] = [
  {
    title: 'Surfaces & Borders',
    fields: [
      { key: 'panelBg', label: 'Menu Shell' },
      { key: 'cardBg', label: 'Section Cards' },
      { key: 'insetBg', label: 'Inputs & Boxes' },
      { key: 'borderColor', label: 'Borders & Lines' },
    ],
  },
  {
    title: 'Typography',
    fields: [
      { key: 'headingColor', label: 'Headings' },
      { key: 'bodyTextColor', label: 'Body Labels' },
      { key: 'mutedTextColor', label: 'Muted Hints' },
    ],
  },
  {
    title: 'Accents & Actions',
    fields: [
      { key: 'primaryAccent', label: 'Primary Accent' },
      { key: 'primaryButtonText', label: 'Primary CTA Text' },
      { key: 'secondaryAccent', label: 'Secondary Accent' },
    ],
  },
  {
    title: 'Tabs & Controls',
    fields: [
      { key: 'activeTabBg', label: 'Active Tab Fill' },
      { key: 'activeTabText', label: 'Active Tab Text' },
      { key: 'controlBg', label: 'Control Fill' },
      { key: 'controlText', label: 'Control Text' },
    ],
  },
];

function ColorFieldRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  const safeHex = normalizeHex(value, '#38bdf8');
  return (
    <div className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-md border border-slate-800 bg-slate-950/75">
      <span className="text-xs font-medium text-slate-200 truncate">{label}</span>
      <div className="flex items-center gap-1.5 shrink-0">
        <input
          type="text"
          maxLength={7}
          aria-label={`${label} hex value`}
          value={value.toUpperCase()}
          onChange={(e) => {
            const raw = e.target.value;
            if (/^#?[0-9a-fA-F]{0,6}$/.test(raw)) {
              onChange(raw.startsWith('#') ? raw : `#${raw}`);
            }
          }}
          onBlur={() => onChange(safeHex)}
          className="w-[70px] h-7 px-1.5 rounded bg-slate-900 border border-slate-700 text-[11px] font-mono-num text-slate-200 uppercase focus:border-sky-400 focus:outline-none"
        />
        <label className="relative w-7 h-7 rounded border border-slate-600 overflow-hidden cursor-pointer shrink-0">
          <span
            className="block w-full h-full"
            style={{ backgroundColor: safeHex }}
          />
          <input
            type="color"
            aria-label={`${label} color picker`}
            value={safeHex}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
          />
        </label>
      </div>
    </div>
  );
}

export function MenuThemeModal({
  open,
  theme,
  onChange,
  onClose,
}: MenuThemeModalProps) {
  if (!open) return null;

  const setField = (key: ColorFieldKey, val: string) => {
    onChange({ ...theme, [key]: val });
  };

  return (
    <div
      data-sv-menu-overlay="true"
      className="fixed inset-0 z-40 flex items-center justify-end p-4 md:p-6 bg-black/35"
    >
      <div className="w-full max-w-md max-h-[92vh] flex flex-col bg-[#0e1118]/96 backdrop-blur-md border border-slate-700 rounded-xl shadow-2xl overflow-hidden text-slate-100">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Palette className="w-4 h-4 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold text-white leading-tight truncate">
                Menu Color Theme
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Live preview updates the main menu behind this panel
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Theme Editor"
            className="h-9 w-9 flex items-center justify-center rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Curated Presets */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-200">Quick Presets</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onChange(generateRandomMenuTheme())}
                  className="h-7 px-2.5 rounded bg-slate-900 border border-slate-700 hover:border-sky-400/70 text-[11px] font-semibold text-sky-300 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Shuffle className="w-3 h-3" />
                  <span>Randomize</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...DEFAULT_MENU_THEME })}
                  className="h-7 px-2.5 rounded bg-slate-900 border border-slate-700 hover:border-slate-500 text-[11px] font-semibold text-slate-300 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {MENU_THEME_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChange({ ...preset.theme })}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-md bg-slate-900/90 border border-slate-800 hover:border-slate-600 text-left text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                >
                  <span className="truncate">{preset.name}</span>
                  <span className="flex items-center gap-1 shrink-0">
                    <span
                      className="w-3 h-3 rounded-xs border border-black/30"
                      style={{ backgroundColor: preset.theme.panelBg }}
                    />
                    <span
                      className="w-3 h-3 rounded-xs border border-black/30"
                      style={{ backgroundColor: preset.theme.primaryAccent }}
                    />
                    <span
                      className="w-3 h-3 rounded-xs border border-black/30"
                      style={{ backgroundColor: preset.theme.secondaryAccent }}
                    />
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Panel Backdrop Opacity */}
          <div className="p-3 rounded-lg bg-slate-900/75 border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200">Menu Shell Opacity</span>
              <span className="font-mono-num text-sky-300 font-semibold">
                {Math.round(theme.panelOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.55}
              max={0.98}
              step={0.01}
              value={theme.panelOpacity}
              onChange={(e) =>
                onChange({ ...theme, panelOpacity: Number(e.target.value) })
              }
              className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-400"
            />
          </div>

          {/* Granular Color Controls */}
          {THEME_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-300 block">
                {group.title}
              </span>
              <div className="space-y-1.5">
                {group.fields.map((field) => (
                  <ColorFieldRow
                    key={field.key}
                    label={field.label}
                    value={theme[field.key]}
                    onChange={(hex) => setField(field.key, hex)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/75 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-400">Saved automatically</span>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
