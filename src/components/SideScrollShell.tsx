import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Shield,
  SkipForward,
  Skull,
  Sparkles,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import type { AudioEngine } from '../game/audio';
import type { DifficultyId } from '../game/difficulty';
import {
  SideScrollEngine,
  type SideScrollHudSnapshot,
} from '../game/sideScrollEngine';
import { formatSpeedrunTime } from '../game/sideScrollLogic';
import type { MegaSonicHeroId } from '../game/types';

interface SideScrollShellProps {
  heroId: MegaSonicHeroId;
  difficulty: DifficultyId;
  startStage: number;
  audio: AudioEngine | null;
  muted: boolean;
  onToggleMute: () => void;
  onNextTrack: () => void;
  onBossCompendiumUpdated?: () => void;
  onExitToMenu: () => void;
}

export function SideScrollShell({
  heroId,
  difficulty,
  startStage,
  audio,
  muted,
  onToggleMute,
  onNextTrack,
  onBossCompendiumUpdated,
  onExitToMenu,
}: SideScrollShellProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SideScrollEngine | null>(null);
  const [runNonce, setRunNonce] = useState(0);
  const [hud, setHud] = useState<SideScrollHudSnapshot | null>(null);

  const audioRef = useRef<AudioEngine | null>(audio);
  const onBossUpdatedRef = useRef(onBossCompendiumUpdated);
  audioRef.current = audio;
  onBossUpdatedRef.current = onBossCompendiumUpdated;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new SideScrollEngine({
      canvas,
      heroId,
      difficulty,
      startStage,
      audio: audioRef.current,
      onHudUpdate: (nextHud) => {
        setHud(nextHud);
      },
      onBossCompendiumUpdated: () => {
        onBossUpdatedRef.current?.();
      },
    });
    engineRef.current = engine;
    document.body.dataset.state = 'playing';

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [runNonce, heroId, difficulty, startStage]);

  // Mirror simulation state onto body dataset for state parity
  useEffect(() => {
    if (!hud) {
      document.body.dataset.state = 'playing';
      return;
    }
    if (hud.state === 'PAUSED') {
      document.body.dataset.state = 'paused';
    } else if (hud.state === 'STAGE_CLEAR' || hud.state === 'GAME_OVER' || hud.state === 'VICTORY') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [hud?.state]);

  const hpPct = hud ? Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100)) : 100;
  const fuelPct = hud
    ? Math.max(0, Math.min(100, (hud.flightFuel / Math.max(0.1, hud.maxFlightFuel)) * 100))
    : 100;
  const chargePct = hud ? Math.round(hud.chargeRatio * 100) : 0;
  const bossPct = hud?.bossHud
    ? Math.max(0, Math.min(100, (hud.bossHud.hp / Math.max(1, hud.bossHud.maxHp)) * 100))
    : 0;
  const parDiff = hud ? hud.stageElapsedSec - hud.parTimeSec : 0;

  return (
    <div
      className="fixed inset-0 z-40 bg-[#070b14] text-slate-100 select-none overflow-hidden font-sans"
      data-testid="mega-sonic-shell"
    >
      <canvas
        ref={canvasRef}
        data-testid="mega-sonic-canvas"
        className="w-full h-full block touch-none"
      />

      {/* Cinematic letterbox framing during Boss Section intro pause */}
      {hud?.bossIntroActive && (
        <>
          <div className="pointer-events-none fixed inset-x-0 top-0 h-3 bg-black/85 z-10" />
          <div className="pointer-events-none fixed inset-x-0 bottom-0 h-3 bg-black/85 z-10" />
        </>
      )}

      {/* Perimeter HUD — Keeps >= 85% central gameplay unobstructed */}
      {hud && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 md:p-4">
          <div className="flex items-start justify-between gap-3 w-full">
            {/* Top-Left: Hero Vitals, Upgrade Level, Hold-Jump Flight Gauge & DBZ Ascension Tier */}
            <div
              className="w-72 sm:w-80 rounded-xl bg-[#0b1120]/90 border px-3.5 py-2.5 shadow-xl space-y-1.5"
              style={{ borderColor: `${hud.accentHex}88` }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: hud.hero.primaryColor }}
                    />
                    <span className="font-display text-sm font-extrabold text-white truncate">
                      {hud.hero.name}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-sky-300 truncate">
                    {hud.weaponTitle}
                  </div>
                </div>
                <span
                  className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-bold uppercase tracking-wider shrink-0"
                  style={{ color: hud.transformTier > 1 ? '#facc15' : '#cbd5e1' }}
                >
                  {hud.transformName}
                </span>
              </div>

              {/* HP Bar */}
              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-300">
                  <span className="font-semibold text-emerald-300">HP</span>
                  <span>
                    {hud.hp} / {hud.maxHp}
                  </span>
                </div>
                <div className="h-2 w-full rounded bg-slate-950 border border-slate-800 overflow-hidden">
                  <div
                    className="h-full transition-[width] duration-100"
                    style={{
                      width: `${hpPct}%`,
                      backgroundColor: hpPct > 35 ? '#22c55e' : '#ef4444',
                    }}
                  />
                </div>
              </div>

              {/* Hold-Jump Flight Fuel + Charge Bar */}
              <div className="grid grid-cols-1 gap-1">
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-400">
                    <span className="flex items-center gap-1 text-sky-300 font-semibold">
                      <Wind className="w-3 h-3" />
                      Hold Jump Flight
                    </span>
                    <span>{hud.isFlying ? 'HOVERING' : `${Math.round(fuelPct)}%`}</span>
                  </div>
                  <div className="h-1.5 w-full rounded bg-slate-950 border border-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-sky-400 transition-[width] duration-75"
                      style={{ width: `${fuelPct}%` }}
                    />
                  </div>
                </div>

                {hud.hero.id === 'mega' && chargePct > 0 && (
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between text-[10px] font-mono-num text-amber-300">
                      <span className="flex items-center gap-1 font-semibold">
                        <Zap className="w-3 h-3" />
                        Buster Charge
                      </span>
                      <span>{chargePct >= 100 ? 'MAX CHARGE!' : `${chargePct}%`}</span>
                    </div>
                    <div className="h-1.5 w-full rounded bg-slate-950 border border-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-[width] duration-75"
                        style={{ width: `${chargePct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Top-Center: Active Boss HP Bar OR Stage Banner */}
            <div className="flex-1 max-w-md flex flex-col items-center gap-2 min-w-0">
              {hud.bossHud ? (
                <div
                  className="w-full rounded-xl bg-[#110a12]/92 border-2 px-3.5 py-2 shadow-2xl"
                  style={{ borderColor: hud.bossHud.accentHex }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-display font-extrabold text-white truncate flex items-center gap-1.5">
                      <Skull className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      {hud.bossHud.name}
                    </span>
                    <span className="font-mono-num text-[11px] text-rose-200 shrink-0">
                      {hud.bossHud.hp} / {hud.bossHud.maxHp}
                    </span>
                  </div>
                  <div className="mt-1 h-2.5 w-full rounded bg-slate-950 border border-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-rose-600 to-amber-400 transition-[width] duration-75"
                      style={{ width: `${bossPct}%` }}
                    />
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400 truncate">
                    {hud.bossHud.subtitle}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg bg-[#0b1120]/85 border border-slate-700/80 px-3 py-1.5 text-center shadow-lg">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    Act {hud.stageNumber} / {hud.totalStages} · {hud.stageTitle}
                  </div>
                  <div className="text-[11px] text-slate-300 truncate">{hud.stageSubtitle}</div>
                </div>
              )}

              {hud.banner && (
                <div
                  className="rounded-lg bg-slate-950/92 border px-4 py-1.5 text-center shadow-xl"
                  style={{ borderColor: hud.banner.color }}
                >
                  <div className="font-display text-sm font-extrabold text-white">
                    {hud.banner.title}
                  </div>
                  <div className="text-[11px] text-slate-300">{hud.banner.subtitle}</div>
                </div>
              )}
            </div>

            {/* Top-Right: Speedrunner Timers, Score, Kills & Quick Utility Buttons */}
            <div className="flex flex-col items-end gap-1.5">
              <div className="w-64 sm:w-72 rounded-xl bg-[#0b1120]/90 border border-slate-700/90 px-3.5 py-2.5 shadow-xl">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Timer className="w-3 h-3 text-sky-400" />
                    Speedrun Timer
                  </span>
                  <span
                    data-testid="mega-sonic-run-timer"
                    className="font-mono-num text-lg font-extrabold text-white leading-none"
                  >
                    {formatSpeedrunTime(hud.runElapsedSec)}
                  </span>
                </div>

                <div className="mt-1 flex items-center justify-between text-[11px] font-mono-num text-slate-300">
                  <span>Split: {formatSpeedrunTime(hud.stageElapsedSec)}</span>
                  <span className={parDiff <= 0 ? 'text-emerald-300 font-semibold' : 'text-amber-300'}>
                    Par {hud.parTimeSec}s ({parDiff <= 0 ? '' : '+'}
                    {parDiff.toFixed(1)}s)
                  </span>
                </div>

                <div className="mt-1.5 pt-1.5 border-t border-slate-800 grid grid-cols-3 gap-1 text-center font-mono-num">
                  <div>
                    <div className="text-[9px] uppercase text-slate-400">Score</div>
                    <div className="text-xs font-bold text-amber-300">
                      {hud.score.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] uppercase text-slate-400">Kills</div>
                    <div className="text-xs font-bold text-white">{hud.kills}</div>
                  </div>
                  <div>
                    <div className="text-[9px] uppercase text-slate-400">Combo</div>
                    <div className="text-xs font-bold text-sky-300">{hud.combo}x</div>
                  </div>
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleMute();
                  }}
                  aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
                  title={muted ? 'Unmute Audio' : 'Mute Audio'}
                  className="h-8 w-8 flex items-center justify-center rounded-lg bg-[#0b1120]/90 border border-slate-700 hover:border-sky-400 text-slate-200 cursor-pointer"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onNextTrack();
                  }}
                  aria-label="Next Music Track"
                  title={`Now Playing: ${hud.musicTrackTitle} (Next Track)`}
                  className="h-8 px-2 flex items-center gap-1 rounded-lg bg-[#0b1120]/90 border border-slate-700 hover:border-sky-400 text-[11px] font-semibold text-sky-200 cursor-pointer max-w-[165px]"
                >
                  <SkipForward className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{hud.musicTrackTitle}</span>
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    engineRef.current?.togglePause();
                  }}
                  aria-label="Pause Game"
                  title="Pause (Esc / P)"
                  className="h-8 w-8 flex items-center justify-center rounded-lg bg-[#0b1120]/90 border border-slate-700 hover:border-amber-400 text-slate-200 cursor-pointer"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Safe Margin Control Hint */}
          <div className="flex items-center justify-between text-[11px] text-slate-300/90 px-1">
            <div className="bg-[#0b1120]/75 border border-slate-800/90 rounded-md px-2.5 py-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <span>A/D or Arrows Move</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span>Hold Space/W Fly &amp; Hover</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span>
                {hud.hero.id === 'mega'
                  ? 'J / F Buster (Hold Charge)'
                  : 'J / F Spin-Homing · Jump Stomp'}
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span>Shift Dash</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span>Esc / P Pause</span>
            </div>
            <div className="bg-[#0b1120]/75 border border-slate-800/90 rounded-md px-2.5 py-1 font-mono-num text-amber-200 flex items-center gap-2.5">
              <span>Coins: {hud.coinsCollected}</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span>Bosses Slain: {hud.bossesSlain} / {hud.totalStages}</span>
            </div>
          </div>
        </div>
      )}

      {/* STAGE CLEAR SPEEDRUN SPLIT MODAL */}
      {hud?.state === 'STAGE_CLEAR' && hud.lastClear && (
        <div
          data-sv-menu-overlay="true"
          className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75"
        >
          <div className="w-full max-w-lg rounded-xl bg-[#0e1526] border border-sky-500/60 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-sky-400">
                  Act {hud.lastClear.stageNumber} / {hud.totalStages} Cleared
                </p>
                <h2 className="font-display text-2xl font-extrabold text-white mt-0.5">
                  {hud.lastClear.bossName} Defeated!
                </h2>
              </div>
              <div className="px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/70 text-center">
                <div className="text-[10px] uppercase text-amber-200 font-bold">Rank</div>
                <div className="font-display text-2xl font-black text-amber-300 leading-none">
                  {hud.lastClear.rank}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-3">
                <div className="text-[10px] uppercase text-slate-400">Stage Split</div>
                <div className="font-mono-num text-lg font-extrabold text-white mt-0.5">
                  {formatSpeedrunTime(hud.lastClear.clearTimeSec)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-3">
                <div className="text-[10px] uppercase text-slate-400">Par Delta</div>
                <div
                  className={`font-mono-num text-lg font-extrabold mt-0.5 ${
                    hud.lastClear.parDeltaSec <= 0 ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {hud.lastClear.parDeltaSec <= 0 ? '' : '+'}
                  {hud.lastClear.parDeltaSec.toFixed(2)}s
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-3">
                <div className="text-[10px] uppercase text-slate-400">Stage Bonus</div>
                <div className="font-mono-num text-lg font-extrabold text-sky-300 mt-0.5">
                  +{hud.lastClear.scoreEarned.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg bg-slate-950/85 border border-slate-800 px-3 py-2 text-xs">
              <span className="text-sky-300 font-semibold">{hud.weaponTitle}</span>
              <span className="font-mono-num text-emerald-300 font-semibold">
                HP {hud.hp} / {hud.maxHp}
              </span>
            </div>

            {hud.recentSplits.length > 0 && (
              <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-3 space-y-1.5 max-h-36 overflow-y-auto">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Recent Speedrun Splits
                </div>
                {hud.recentSplits.slice(0, 5).map((sp) => (
                  <div
                    key={sp.stageNumber}
                    className="flex items-center justify-between text-xs font-mono-num text-slate-300"
                  >
                    <span className="truncate pr-2">
                      Act {String(sp.stageNumber).padStart(3, '0')} · {sp.bossName}
                    </span>
                    <span className="shrink-0 flex items-center gap-2">
                      <span>{formatSpeedrunTime(sp.clearTimeSec)}</span>
                      <span className="text-amber-300 font-bold">{sp.rank}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              data-start="true"
              onClick={() => engineRef.current?.advanceToNextStage()}
              className="w-full py-3 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4" />
              <span>Next Boss Stage (Act {hud.stageNumber + 1}) · Space / Enter</span>
            </button>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud?.state === 'PAUSED' && (
        <div
          data-sv-menu-overlay="true"
          className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75"
        >
          <div className="w-full max-w-sm rounded-xl bg-[#0e1526] border border-slate-700 p-6 shadow-2xl space-y-4">
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-sky-400">
                Mega &amp; Sonic Boss Rush
              </p>
              <h2 className="font-display text-2xl font-extrabold text-white mt-0.5">
                Run Paused
              </h2>
              <p className="text-xs text-slate-400 mt-1 font-mono-num">
                Act {hud.stageNumber}/{hud.totalStages} · {formatSpeedrunTime(hud.runElapsedSec)} ·{' '}
                {hud.score.toLocaleString()} PTS
              </p>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="w-full py-2.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                <span>Resume Run (Esc / P)</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.restartRun()}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart Speedrun (Act 1)</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{muted ? 'Unmute' : 'Mute'}</span>
                </button>
                <button
                  type="button"
                  onClick={onNextTrack}
                  className="py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-sky-200 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>Next Track</span>
                </button>
              </div>
              <button
                type="button"
                onClick={onExitToMenu}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-950 hover:bg-slate-900 border border-slate-800 text-slate-300 font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Quit to Main Menu</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER / VICTORY SPEEDRUN SUMMARY MODAL */}
      {(hud?.state === 'GAME_OVER' || hud?.state === 'VICTORY') && (
        <div
          data-sv-menu-overlay="true"
          className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/80"
        >
          <div
            className="w-full max-w-lg rounded-xl bg-[#0e1526] border p-6 shadow-2xl space-y-4"
            style={{ borderColor: hud.victory ? '#facc15' : '#ef4444' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p
                  className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                    hud.victory ? 'text-amber-300' : 'text-rose-400'
                  }`}
                >
                  {hud.victory ? <Trophy className="w-3.5 h-3.5" /> : <Flame className="w-3.5 h-3.5" />}
                  {hud.victory ? 'All 203 Boss Stages Conquered!' : 'Speedrun Terminated'}
                </p>
                <h2 className="font-display text-3xl font-extrabold text-white mt-0.5">
                  {hud.victory ? 'BOSS RUSH VICTORY' : 'RUN OVER'}
                </h2>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-slate-950 border border-slate-700 text-xs font-semibold text-amber-300 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                {hud.transformName}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-3">
                <div className="text-[10px] uppercase text-slate-400">Act Reached</div>
                <div className="font-mono-num text-lg font-extrabold text-white">
                  {hud.stageNumber} / {hud.totalStages}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-3">
                <div className="text-[10px] uppercase text-slate-400">Total Time</div>
                <div className="font-mono-num text-lg font-extrabold text-sky-300">
                  {formatSpeedrunTime(hud.runElapsedSec)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-3">
                <div className="text-[10px] uppercase text-slate-400">Final Score</div>
                <div className="font-mono-num text-lg font-extrabold text-amber-300">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-3">
                <div className="text-[10px] uppercase text-slate-400">Slimes / Bosses</div>
                <div className="font-mono-num text-lg font-extrabold text-emerald-300">
                  {hud.kills} / {hud.bossesSlain}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 font-mono-num bg-slate-950/75 border border-slate-800 rounded-lg px-3 py-2">
              <span>Best Act: {hud.bestStage} / {hud.totalStages}</span>
              <span>Highest Lv.: {hud.bestLevel}</span>
              <span>Coins: {hud.coinsCollected}</span>
              <span>Best Score: {hud.bestScore.toLocaleString()}</span>
              <span>
                Fastest Stage:{' '}
                {hud.fastestStageSec > 0 ? formatSpeedrunTime(hud.fastestStageSec) : '--'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={() => setRunNonce((n) => n + 1)}
                className="py-3 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Run Again</span>
              </button>
              <button
                type="button"
                onClick={onExitToMenu}
                className="py-3 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <Shield className="w-4 h-4" />
                <span>Return to Menu</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
