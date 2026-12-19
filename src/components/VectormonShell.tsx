import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Save,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AudioEngine } from '../game/audio';
import {
  VECTORMON_BOSS_THEME_INDEX,
  VECTORMON_MAIN_THEME_INDEX,
  getVectormonTownTrackIndex,
} from '../game/musicVectormon';
import { VECTORMON_TOWNS } from '../game/vectormonData';
import {
  VectormonEngine,
  type HandheldButton,
} from '../game/vectormonEngine';
import { formatDirArrow } from '../game/vectormonLogic';
import type { FacingDir, VectormonHudSnapshot } from '../game/vectormonTypes';

type HandheldStyle = 'gamegear' | 'gameboy';
type ShellColorId = 'carbon' | 'berry' | 'teal' | 'amber';

const SHELL_COLORS: Record<
  ShellColorId,
  { label: string; body: string; border: string; accent: string; dpad: string }
> = {
  carbon: {
    label: 'Carbon',
    body: '#1e2430',
    border: '#334155',
    accent: '#38bdf8',
    dpad: '#0b0f18',
  },
  berry: {
    label: 'Berry',
    body: '#6e1938',
    border: '#9d2852',
    accent: '#fb7185',
    dpad: '#180c12',
  },
  teal: {
    label: 'Teal',
    body: '#0f4c5c',
    border: '#1d7488',
    accent: '#2dd4bf',
    dpad: '#081b21',
  },
  amber: {
    label: 'Amber',
    body: '#78350f',
    border: '#b45309',
    accent: '#facc15',
    dpad: '#1c0f06',
  },
};

interface VectormonShellProps {
  audio: AudioEngine | null;
  muted: boolean;
  onToggleMute: () => void;
  onNextTrack: () => void;
  onExitToMenu: () => void;
}

export function VectormonShell({
  audio,
  muted,
  onToggleMute,
  onNextTrack,
  onExitToMenu,
}: VectormonShellProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<VectormonEngine | null>(null);
  const audioRef = useRef<AudioEngine | null>(audio);
  audioRef.current = audio;

  const [hud, setHud] = useState<VectormonHudSnapshot | null>(null);
  const [style, setStyle] = useState<HandheldStyle>('gamegear');
  const [shellColor, setShellColor] = useState<ShellColorId>('carbon');
  const [activeNote, setActiveNote] = useState<string>('');
  const [nowPlaying, setNowPlaying] = useState<string>('');

  const palette = SHELL_COLORS[shellColor];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new VectormonEngine({
      canvas,
      muted,
      onHudUpdate: (nextHud) => setHud(nextHud),
      onMusicHint: (hint, townIndex = 1) => {
        const a = audioRef.current;
        if (!a) return;
        a.setBossThemeOverride(null);
        if (hint === 'title') {
          a.setVectormonTownScope(null);
          a.setMusicTheme('vectormon', 1, VECTORMON_MAIN_THEME_INDEX, true);
        } else if (hint === 'battle' || hint === 'gym_battle') {
          a.setVectormonTownScope(null);
          a.setMusicTheme('vectormon', 1, VECTORMON_BOSS_THEME_INDEX, true);
        } else {
          const slotByHint: Record<'town' | 'lab' | 'route' | 'center' | 'gym', number> = {
            town: 0,
            lab: 0,
            route: 1,
            center: 2,
            gym: 3,
          };
          const safeTown = Math.max(1, Math.min(10, townIndex));
          const trackIdx = getVectormonTownTrackIndex(safeTown, slotByHint[hint] ?? 0);
          a.setVectormonTownScope(safeTown);
          a.setMusicTheme('vectormon', safeTown, trackIdx, false);
        }
        setNowPlaying(a.getCurrentTrackTitle());
      },
    });
    engineRef.current = engine;
    document.body.dataset.state = 'playing';

    if (audioRef.current) {
      audioRef.current.setBossThemeOverride(null);
      audioRef.current.setVectormonTownScope(null);
      audioRef.current.setMusicTheme('vectormon', 1, VECTORMON_MAIN_THEME_INDEX, true);
      setNowPlaying(audioRef.current.getCurrentTrackTitle());
    }

    return () => {
      audioRef.current?.setVectormonTownScope(null);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setMuted(muted);
  }, [muted]);

  const handleBtn = (btn: HandheldButton) => {
    engineRef.current?.pressButton(btn);
  };

  const handleDirDown = (dir: FacingDir) => {
    engineRef.current?.holdDir(dir, true);
  };

  const handleDirUp = (dir: FacingDir) => {
    engineRef.current?.holdDir(dir, false);
  };

  const handleQuickSave = () => {
    engineRef.current?.quickHealAndSave();
    setActiveNote('Party healed & saved');
    window.setTimeout(() => setActiveNote(''), 2000);
  };

  const isWide = style === 'gamegear';

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col bg-[#090d16] text-slate-100 select-none overflow-y-auto"
      data-testid="vectormon-shell"
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-4 px-4 sm:px-6 py-2 border-b border-slate-800/90 bg-[#0b101b]/95 shrink-0">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={onExitToMenu}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-200 bg-slate-800/90 hover:bg-slate-700 border border-slate-700 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Menu
          </button>
          <div className="text-sm sm:text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            STRIKEVECTOR · Vectormon
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-1 p-0.5 rounded-lg bg-slate-900 border border-slate-800">
            <button
              type="button"
              onClick={() => setStyle('gamegear')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap transition-colors ${
                style === 'gamegear'
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Wide
            </button>
            <button
              type="button"
              onClick={() => setStyle('gameboy')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap transition-colors ${
                style === 'gameboy'
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Classic
            </button>
          </div>

          <button
            type="button"
            onClick={handleQuickSave}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
            title="Heal party & save progress"
          >
            <Save className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Save</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onNextTrack();
              if (audioRef.current) setNowPlaying(audioRef.current.getCurrentTrackTitle());
            }}
            aria-label="Next music track"
            title="Next track in this town's 10-track playlist"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer shrink-0"
          >
            <SkipForward className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-sky-300" />}
          </button>
        </div>
      </header>

      {/* Main Handheld Stage */}
      <main className="flex-1 flex flex-col lg:flex-row items-center justify-center gap-4 lg:gap-6 px-3 sm:px-5 py-3 min-h-0">
        {/* Virtual Handheld Console Chassis */}
        <div
          className={`relative border-2 shadow-2xl transition-all duration-200 ${
            isWide
              ? 'w-full lg:w-auto lg:flex-1 max-w-[1260px] rounded-[2.2rem] px-4 sm:px-6 py-3 sm:py-4 flex flex-col sm:flex-row items-center justify-between gap-4 sm:gap-5'
              : 'w-full max-w-[min(660px,calc((100vh-290px)*1.1111+56px))] min-w-[300px] rounded-[1.8rem] rounded-br-[4rem] px-5 py-4 flex flex-col items-center gap-4'
          }`}
          style={{
            backgroundColor: palette.body,
            borderColor: palette.border,
          }}
        >
          {/* Left Controls (GameGear horizontal) */}
          {isWide && (
            <div className="flex flex-col items-center gap-3.5 shrink-0 order-2 sm:order-1">
              <DPad onDown={handleDirDown} onUp={handleDirUp} color={palette.dpad} />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleBtn('select')}
                  className="px-3.5 py-1.5 rounded-md bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold tracking-wider text-slate-200 cursor-pointer"
                >
                  MAP
                </button>
              </div>
            </div>
          )}

          {/* Recessed Color LCD Screen Bezel */}
          <div
            className={`flex flex-col items-center order-1 sm:order-2 min-w-0 ${
              isWide
                ? 'flex-1 w-full max-w-[min(860px,calc((100vh-132px)*1.1111))]'
                : 'w-full max-w-[min(600px,calc((100vh-290px)*1.1111))]'
            }`}
          >
            <div className="w-full rounded-2xl bg-[#0b0e14] border-2 border-slate-800 p-2 sm:p-2.5 shadow-inner">
              <div className="flex items-center justify-between px-1 pb-1 text-[10px] font-semibold tracking-wider text-slate-400">
                <span className="flex items-center gap-1.5">
                  <span
                    className="inline-block w-2 h-2 rounded-full"
                    style={{ backgroundColor: palette.accent }}
                  />
                  COLOR
                </span>
                <span>VECTORMON</span>
                <span className="tabular-nums">
                  {hud ? `${hud.badgeCount}/10 BADGES` : '0/10'}
                </span>
              </div>
              <div className="relative w-full aspect-[320/288] rounded-md overflow-hidden bg-[#0a0f1c] border border-slate-900">
                <canvas
                  ref={canvasRef}
                  data-testid="vectormon-canvas"
                  className="w-full h-full block [image-rendering:pixelated]"
                />
              </div>
            </div>
          </div>

          {/* Right Controls (GameGear horizontal) */}
          {isWide && (
            <div className="flex flex-col items-center gap-4 shrink-0 order-3">
              <div className="flex items-center gap-3 -rotate-12">
                <button
                  type="button"
                  onClick={() => handleBtn('b')}
                  className="w-12 h-12 rounded-full bg-rose-700 hover:bg-rose-600 active:translate-y-0.5 border-b-4 border-rose-950 text-sm font-bold text-white shadow-lg cursor-pointer"
                >
                  B
                </button>
                <button
                  type="button"
                  onClick={() => handleBtn('a')}
                  className="w-12 h-12 -mt-6 rounded-full bg-rose-600 hover:bg-rose-500 active:translate-y-0.5 border-b-4 border-rose-950 text-sm font-bold text-white shadow-lg cursor-pointer"
                >
                  A
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleBtn('start')}
                className="px-3.5 py-1.5 rounded-md bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold tracking-wider text-slate-200 cursor-pointer"
              >
                START
              </button>
            </div>
          )}

          {/* Classic GameBoy Vertical Lower Deck */}
          {!isWide && (
            <div className="w-full flex flex-col gap-3.5 px-2">
              <div className="flex items-center justify-between gap-4">
                <DPad onDown={handleDirDown} onUp={handleDirUp} color={palette.dpad} />
                <div className="flex items-center gap-3 -rotate-12">
                  <button
                    type="button"
                    onClick={() => handleBtn('b')}
                    className="w-12 h-12 rounded-full bg-rose-700 hover:bg-rose-600 active:translate-y-0.5 border-b-4 border-rose-950 text-sm font-bold text-white shadow-lg cursor-pointer"
                  >
                    B
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBtn('a')}
                    className="w-12 h-12 -mt-5 rounded-full bg-rose-600 hover:bg-rose-500 active:translate-y-0.5 border-b-4 border-rose-950 text-sm font-bold text-white shadow-lg cursor-pointer"
                  >
                    A
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={() => handleBtn('select')}
                  className="px-4 py-1.5 rounded-md bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold tracking-wider text-slate-200 cursor-pointer"
                >
                  MAP
                </button>
                <button
                  type="button"
                  onClick={() => handleBtn('start')}
                  className="px-4 py-1.5 rounded-md bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold tracking-wider text-slate-200 cursor-pointer"
                >
                  START
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Companion Info Panel (Compact flat typography to maximize game screen area) */}
        <aside className="w-full lg:w-[236px] xl:w-[264px] shrink-0 space-y-4 text-sm">
          <div className="border-b border-slate-800 pb-4 space-y-1">
            <div className="text-xs text-slate-400">
              {hud?.mapName ?? 'New Vector Town'}
              {hud?.townIndex ? ` · Town ${hud.townIndex} of 10` : ''}
            </div>
            <div className="text-lg font-bold text-white tabular-nums">
              {hud?.hasStarter ? `${hud.leadName} · Lv.${hud.leadLv}` : 'Choose Your Starter'}
            </div>
            <div className="text-xs text-slate-400 tabular-nums">
              Money ${hud?.money ?? 1000} · Team {hud?.partyCount ?? 0}/6 · Box {hud?.boxCount ?? 0} · Wins {hud?.battlesWon ?? 0}
            </div>
            {hud?.nextObjective && (
              <div className="text-xs text-sky-300 pt-1 leading-snug">
                {hud.nextObjective}
              </div>
            )}
            {hud?.waypointName && (
              <div className="text-xs font-medium text-amber-300 pt-0.5 tabular-nums">
                Waypoint: {formatDirArrow(hud.waypointDir)} {hud.waypointName}
                {hud.waypointHops > 0 ? ` (${hud.waypointHops} hops)` : ' (Arrived)'}
              </div>
            )}
            {activeNote && (
              <div className="text-xs font-medium text-emerald-400 pt-1">{activeNote}</div>
            )}
            {nowPlaying && (
              <div className="text-[11px] text-slate-400 pt-1 leading-snug truncate" title={nowPlaying}>
                ♪ {nowPlaying}
              </div>
            )}
          </div>

          {/* VectorDex Progress */}
          <div className="border-b border-slate-800 pb-4 space-y-1">
            <div className="text-xs font-semibold text-slate-300">VectorDex</div>
            <div className="text-sm text-white tabular-nums">
              {hud?.caughtCount ?? 0} caught · {hud?.seenCount ?? 0} seen · {hud?.totalSpecies ?? 323} total bosses
            </div>
          </div>

          {/* 10 Gym Badges */}
          <div className="border-b border-slate-800 pb-4 space-y-2">
            <div className="text-xs font-semibold text-slate-300">
              Gym Badges ({hud?.badgeCount ?? 0} / 10)
            </div>
            <div className="grid grid-cols-5 gap-2">
              {VECTORMON_TOWNS.map((t) => {
                const earned = hud?.badges.includes(t.badgeId) ?? false;
                return (
                  <div
                    key={t.badgeId}
                    title={`${t.index}. ${t.name} — ${t.badgeName} (${t.leaderName})`}
                    className="h-9 rounded-md border flex flex-col items-center justify-center text-[10px] font-bold tabular-nums"
                    style={{
                      borderColor: earned ? t.badgeColor : '#1e293b',
                      backgroundColor: earned ? `${t.badgeColor}22` : '#0f172a',
                      color: earned ? t.badgeColor : '#475569',
                    }}
                  >
                    {t.index}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Shell Color Selector */}
          <div className="border-b border-slate-800 pb-4 space-y-2">
            <div className="text-xs font-semibold text-slate-300">Shell Finish</div>
            <div className="flex items-center gap-2">
              {(Object.keys(SHELL_COLORS) as ShellColorId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setShellColor(id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer transition-colors whitespace-nowrap ${
                    shellColor === id
                      ? 'bg-slate-800 text-white border-slate-500'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {SHELL_COLORS[id].label}
                </button>
              ))}
            </div>
          </div>

          {/* Controls */}
          <div className="text-xs text-slate-400 space-y-1 leading-relaxed">
            <div className="font-semibold text-slate-300">Controls</div>
            <div>WASD / Arrows — Move &amp; Navigate</div>
            <div>Z / Enter / Space — A (Confirm / Talk)</div>
            <div>X / Backspace — B (Back / Cancel)</div>
            <div>M / MAP — World Map &amp; Waypoints</div>
            <div>Esc / Tab — Start Menu (Dex, Card, Opt)</div>
          </div>
        </aside>
      </main>
    </div>
  );
}

function DPad({
  onDown,
  onUp,
  color,
}: {
  onDown: (d: FacingDir) => void;
  onUp: (d: FacingDir) => void;
  color: string;
}) {
  const bind = (dir: FacingDir) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onDown(dir);
    },
    onPointerUp: () => onUp(dir),
    onPointerLeave: () => onUp(dir),
    onPointerCancel: () => onUp(dir),
  });

  return (
    <div className="relative w-28 h-28 shrink-0">
      <button
        type="button"
        aria-label="Move Up"
        {...bind('up')}
        className="absolute left-9 top-0 w-10 h-10 rounded-t-md border border-slate-700/80 active:brightness-125 cursor-pointer"
        style={{ backgroundColor: color }}
      />
      <button
        type="button"
        aria-label="Move Down"
        {...bind('down')}
        className="absolute left-9 bottom-0 w-10 h-10 rounded-b-md border border-slate-700/80 active:brightness-125 cursor-pointer"
        style={{ backgroundColor: color }}
      />
      <button
        type="button"
        aria-label="Move Left"
        {...bind('left')}
        className="absolute left-0 top-9 w-10 h-10 rounded-l-md border border-slate-700/80 active:brightness-125 cursor-pointer"
        style={{ backgroundColor: color }}
      />
      <button
        type="button"
        aria-label="Move Right"
        {...bind('right')}
        className="absolute right-0 top-9 w-10 h-10 rounded-r-md border border-slate-700/80 active:brightness-125 cursor-pointer"
        style={{ backgroundColor: color }}
      />
      <div
        className="absolute left-9 top-9 w-10 h-10 pointer-events-none"
        style={{ backgroundColor: color }}
      />
    </div>
  );
}
