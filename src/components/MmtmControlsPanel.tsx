import {
  MMTM_MUSIC_PATTERNS,
  MMTM_ORIENTATIONS,
  MMTM_PRESETS,
  MMTM_SPIRAL_PALETTES,
  MMTM_THEATER_STYLES,
  MMTM_VU_GRADIENTS,
  MMTM_VU_ORIENTATIONS,
  MMTM_VU_STYLES,
  type MmtmMode,
  type MmtmMusicPattern,
  type MmtmOrientation,
  type MmtmSettings,
  type MmtmSpiralPalette,
  type MmtmTheaterStyle,
  type MmtmVuGradient,
  type MmtmVuOrientation,
  type MmtmVuStyle,
} from '../game/mmtm';

interface MmtmControlsPanelProps {
  settings: MmtmSettings;
  stageAccentHex: string;
  onChange: (next: MmtmSettings) => void;
  onReset: () => void;
}

function SliderRow({
  label,
  valueLabel,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-300 font-medium">{label}</span>
        <span className="font-mono-num text-sky-300 font-semibold">{valueLabel}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-400"
      />
    </div>
  );
}

export function MmtmControlsPanel({
  settings,
  stageAccentHex,
  onChange,
  onReset,
}: MmtmControlsPanelProps) {
  const patch = (partial: Partial<MmtmSettings>) => {
    onChange({ ...settings, ...partial });
  };

  const applyPreset = (presetPatch: Partial<MmtmSettings>) => {
    onChange({
      ...settings,
      ...presetPatch,
      enabled: true,
    });
  };

  const isMusicSpiral =
    settings.musicPattern === 'Hypnotic Pinwheel Spiral' ||
    settings.musicPattern === 'Double Helix Spiral' ||
    settings.musicPattern === 'Logarithmic Ribbon Spiral' ||
    settings.musicPattern === 'Concentric Twist Tunnel' ||
    settings.musicPattern === 'Square Vortex Spiral' ||
    settings.musicPattern === 'Spiral Vortex';

  const isVuSpiral =
    settings.vuStyle === 'Hypnotic Pinwheel Spiral' ||
    settings.vuStyle === 'Double Helix Spiral' ||
    settings.vuStyle === 'Logarithmic Ribbon Spiral' ||
    settings.vuStyle === 'Concentric Twist Tunnel' ||
    settings.vuStyle === 'Square Vortex Spiral';

  return (
    <div className="mt-4 space-y-4">
      {/* Top Status & Quick Presets */}
      <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => patch({ enabled: !settings.enabled })}
            className={`h-10 px-4 rounded-lg font-semibold text-xs border transition-all cursor-pointer whitespace-nowrap ${
              settings.enabled
                ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.35)]'
                : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
            }`}
          >
            {settings.enabled ? 'MMTM Diffusion: ON' : 'MMTM Diffusion: OFF'}
          </button>

          <button
            type="button"
            onClick={() =>
              patch({
                dynamicMode: !settings.dynamicMode,
                enabled: !settings.dynamicMode ? true : settings.enabled,
              })
            }
            title="Automatically cycles between Theater, Music, and VU effects every 2.5 minutes"
            className={`h-10 px-3.5 rounded-lg font-semibold text-xs border transition-colors cursor-pointer whitespace-nowrap ${
              settings.enabled && settings.dynamicMode
                ? 'bg-sky-500/20 text-sky-300 border-sky-400/70'
                : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
            }`}
          >
            Dynamic Cycle (2.5m): {settings.enabled && settings.dynamicMode ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => patch({ followStageColor: !settings.followStageColor })}
            className={`h-10 px-3.5 rounded-lg font-semibold text-xs border flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              settings.followStageColor
                ? 'bg-slate-800 text-white border-sky-500/70'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            <span
              className="w-3 h-3 rounded-xs shrink-0"
              style={{ backgroundColor: stageAccentHex }}
            />
            <span>Sync Story Stage Colors: {settings.followStageColor ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {MMTM_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              title={preset.description}
              onClick={() => applyPreset(preset.patch)}
              className="h-8 px-3 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-700 hover:border-sky-400/70 text-xs font-semibold text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              {preset.name}
            </button>
          ))}
          <button
            type="button"
            onClick={onReset}
            className="h-8 px-2.5 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Main Split Controls */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        {/* Left: Mode Switcher & Global Visual Calibration */}
        <div className="md:col-span-5 bg-slate-900/65 border border-slate-800 rounded-lg p-4 space-y-4">
          <div>
            <span className="text-xs font-semibold text-slate-300 block mb-1.5">
              Background Diffusion Mode
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'theater', label: 'Theater' },
                  { id: 'music', label: 'Music' },
                  { id: 'vu', label: 'VU Meter' },
                ] as { id: MmtmMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => patch({ mode: m.id, enabled: true })}
                  className={`py-2 px-2 rounded-md text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    settings.mode === m.id
                      ? 'bg-slate-800 border-sky-500/80 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-xs font-semibold text-slate-300 block mb-1">
                Base Color
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="MMTM Base Color"
                  value={settings.theaterColor}
                  onChange={(e) => patch({ theaterColor: e.target.value })}
                  className="w-9 h-8 rounded bg-slate-950 border border-slate-700 cursor-pointer"
                />
                <span className="font-mono-num text-xs text-slate-300">
                  {settings.followStageColor ? `Stage (${stageAccentHex})` : settings.theaterColor}
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="mmtm-orientation"
                className="text-xs font-semibold text-slate-300 block mb-1"
              >
                Orientation
              </label>
              <select
                id="mmtm-orientation"
                value={settings.orientation}
                onChange={(e) => patch({ orientation: e.target.value as MmtmOrientation })}
                className="w-full h-8 px-2 rounded bg-slate-950 border border-slate-700 text-xs text-slate-200 cursor-pointer"
              >
                {MMTM_ORIENTATIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2.5 pt-1 border-t border-slate-800/80">
            <SliderRow
              label="Brightness"
              valueLabel={`${Math.round(settings.brightness * 100)}%`}
              min={0.18}
              max={1.25}
              step={0.02}
              value={settings.brightness}
              onChange={(v) => patch({ brightness: v })}
            />
            <SliderRow
              label="Saturation"
              valueLabel={`${Math.round(settings.saturation * 100)}%`}
              min={0.2}
              max={1.6}
              step={0.05}
              value={settings.saturation}
              onChange={(v) => patch({ saturation: v })}
            />
            <SliderRow
              label="Color Smoothing"
              valueLabel={`${Math.round(settings.smoothing * 100)}%`}
              min={0.05}
              max={0.95}
              step={0.05}
              value={settings.smoothing}
              onChange={(v) => patch({ smoothing: v })}
            />
            <SliderRow
              label="Background Mix"
              valueLabel={`${Math.round(settings.overlayOpacity * 100)}%`}
              min={0.2}
              max={1.0}
              step={0.02}
              value={settings.overlayOpacity}
              onChange={(v) => patch({ overlayOpacity: v })}
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => patch({ mirrorOutward: !settings.mirrorOutward })}
              className={`flex-1 py-1.5 px-2.5 rounded text-xs font-medium border cursor-pointer whitespace-nowrap ${
                settings.mirrorOutward
                  ? 'bg-slate-800 border-sky-500/70 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              Mirror Outward: {settings.mirrorOutward ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => patch({ nightWarmFilter: !settings.nightWarmFilter })}
              className={`flex-1 py-1.5 px-2.5 rounded text-xs font-medium border cursor-pointer whitespace-nowrap ${
                settings.nightWarmFilter
                  ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              Warm Filter: {settings.nightWarmFilter ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        {/* Right: Mode-Specific Options */}
        <div className="md:col-span-7 bg-slate-900/65 border border-slate-800 rounded-lg p-4 space-y-4">
          {settings.mode === 'theater' && (
            <>
              <div>
                <h3 className="font-display text-xl font-bold text-white">
                  Theater Diffusion Options
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Soft atmospheric light wash behind all combat arenas. Story mode dynamically shifts palette color per stage.
                </p>
              </div>
              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-300 block">
                  Diffusion Style
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {MMTM_THEATER_STYLES.map((style) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => patch({ theaterStyle: style as MmtmTheaterStyle, enabled: true })}
                      className={`py-2.5 px-3 rounded-md text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                        settings.theaterStyle === style
                          ? 'bg-slate-800 border-sky-500/80 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {style}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {settings.mode === 'music' && (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-white">
                    Music Visualizer Patterns (20)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Reacts live to game sound effects, hits, music, and explosions.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => patch({ musicTheaterBg: !settings.musicTheaterBg })}
                  className={`px-2.5 py-1.5 rounded text-xs font-medium border cursor-pointer whitespace-nowrap shrink-0 ${
                    settings.musicTheaterBg
                      ? 'bg-slate-800 border-sky-500/70 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  Theater Backdrop: {settings.musicTheaterBg ? 'On' : 'Off'}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-h-44 overflow-y-auto pr-1">
                {MMTM_MUSIC_PATTERNS.map((pat) => (
                  <button
                    key={pat}
                    type="button"
                    onClick={() => patch({ musicPattern: pat as MmtmMusicPattern, enabled: true })}
                    className={`py-1.5 px-2 rounded text-[11px] font-medium border text-left truncate transition-colors cursor-pointer ${
                      settings.musicPattern === pat
                        ? 'bg-slate-800 border-sky-400 text-white'
                        : 'bg-slate-950 border-slate-800/90 text-slate-400 hover:text-slate-200'
                    }`}
                    title={pat}
                  >
                    {pat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800/80">
                <SliderRow
                  label="Audio Sensitivity"
                  valueLabel={`${settings.musicSensitivity.toFixed(2)}x`}
                  min={0.4}
                  max={3.0}
                  step={0.05}
                  value={settings.musicSensitivity}
                  onChange={(v) => patch({ musicSensitivity: v })}
                />
                {settings.musicPattern === 'Solid Color Pulse' ? (
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-300">Pulse Color</span>
                    <input
                      type="color"
                      value={settings.musicSolidColor}
                      onChange={(e) => patch({ musicSolidColor: e.target.value })}
                      className="w-10 h-8 rounded bg-slate-950 border border-slate-700 cursor-pointer"
                    />
                  </div>
                ) : (
                  <SliderRow
                    label={isMusicSpiral ? 'Spiral Speed' : 'Pattern Speed'}
                    valueLabel={`${settings.spiralSpeed.toFixed(2)}x`}
                    min={0.25}
                    max={2.6}
                    step={0.05}
                    value={settings.spiralSpeed}
                    onChange={(v) => patch({ spiralSpeed: v })}
                  />
                )}
              </div>

              {isMusicSpiral && (
                <div>
                  <label
                    htmlFor="mmtm-spiral-palette"
                    className="text-xs font-semibold text-slate-300 block mb-1"
                  >
                    Spiral Palette
                  </label>
                  <select
                    id="mmtm-spiral-palette"
                    value={settings.spiralPalette}
                    onChange={(e) => patch({ spiralPalette: e.target.value as MmtmSpiralPalette })}
                    className="w-full h-8 px-2 rounded bg-slate-950 border border-slate-700 text-xs text-slate-200 cursor-pointer"
                  >
                    {MMTM_SPIRAL_PALETTES.map((pal) => (
                      <option key={pal} value={pal}>
                        {pal}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}

          {settings.mode === 'vu' && (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-white">
                    VU Meter Mode (10 Styles)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Stereo peak-hold meters, arcs, rain, and audio-driven spirals.
                  </p>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => patch({ vuMirrorStereo: !settings.vuMirrorStereo })}
                    className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer whitespace-nowrap ${
                      settings.vuMirrorStereo
                        ? 'bg-slate-800 border-sky-500/70 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    Stereo: {settings.vuMirrorStereo ? 'Mirror' : 'Mono'}
                  </button>
                  <button
                    type="button"
                    onClick={() => patch({ vuDarkBacking: !settings.vuDarkBacking })}
                    className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer whitespace-nowrap ${
                      settings.vuDarkBacking
                        ? 'bg-slate-800 border-sky-500/70 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    Backing: {settings.vuDarkBacking ? 'Dark' : 'Clear'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-36 overflow-y-auto pr-1">
                {MMTM_VU_STYLES.map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => patch({ vuStyle: style as MmtmVuStyle, enabled: true })}
                    className={`py-1.5 px-2 rounded text-[11px] font-medium border text-left truncate transition-colors cursor-pointer ${
                      settings.vuStyle === style
                        ? 'bg-slate-800 border-sky-400 text-white'
                        : 'bg-slate-950 border-slate-800/90 text-slate-400 hover:text-slate-200'
                    }`}
                    title={style}
                  >
                    {style}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label
                    htmlFor="vu-orient"
                    className="text-xs font-semibold text-slate-300 block mb-1"
                  >
                    Meter Orientation
                  </label>
                  <select
                    id="vu-orient"
                    value={settings.vuOrientation}
                    onChange={(e) => patch({ vuOrientation: e.target.value as MmtmVuOrientation })}
                    className="w-full h-8 px-2 rounded bg-slate-950 border border-slate-700 text-xs text-slate-200 cursor-pointer"
                  >
                    {MMTM_VU_ORIENTATIONS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="vu-grad"
                    className="text-xs font-semibold text-slate-300 block mb-1"
                  >
                    {isVuSpiral ? 'Spiral Palette' : 'Meter Gradient'}
                  </label>
                  {isVuSpiral ? (
                    <select
                      id="vu-grad"
                      value={settings.spiralPalette}
                      onChange={(e) => patch({ spiralPalette: e.target.value as MmtmSpiralPalette })}
                      className="w-full h-8 px-2 rounded bg-slate-950 border border-slate-700 text-xs text-slate-200 cursor-pointer"
                    >
                      {MMTM_SPIRAL_PALETTES.map((pal) => (
                        <option key={pal} value={pal}>
                          {pal}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      id="vu-grad"
                      value={settings.vuGradient}
                      onChange={(e) => patch({ vuGradient: e.target.value as MmtmVuGradient })}
                      className="w-full h-8 px-2 rounded bg-slate-950 border border-slate-700 text-xs text-slate-200 cursor-pointer"
                    >
                      {MMTM_VU_GRADIENTS.map((gr) => (
                        <option key={gr} value={gr}>
                          {gr}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1 border-t border-slate-800/80">
                <SliderRow
                  label="Bars / Rings"
                  valueLabel={`${settings.vuBarCount}`}
                  min={6}
                  max={36}
                  step={1}
                  value={settings.vuBarCount}
                  onChange={(v) => patch({ vuBarCount: v })}
                />
                <SliderRow
                  label="Decay Rate"
                  valueLabel={settings.vuDecay.toFixed(2)}
                  min={0.1}
                  max={0.85}
                  step={0.05}
                  value={settings.vuDecay}
                  onChange={(v) => patch({ vuDecay: v })}
                />
                <SliderRow
                  label="Sensitivity"
                  valueLabel={`${settings.musicSensitivity.toFixed(2)}x`}
                  min={0.4}
                  max={3.0}
                  step={0.05}
                  value={settings.musicSensitivity}
                  onChange={(v) => patch({ musicSensitivity: v })}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
