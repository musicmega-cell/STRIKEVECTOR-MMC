import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Coins,
  Crown,
  Flame,
  Map as MapIcon,
  Pause,
  Play,
  RotateCcw,
  Search,
  Shield,
  SkipForward,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AudioEngine } from '../game/audio';
import { loadBossCompendium, type BossCompendiumState } from '../game/bossCatalog';
import {
  VS_META_POWERUPS,
  VS_PASSIVES,
  VS_STAGES,
  VS_WEAPONS,
  buildVsCharacters,
  getMetaPowerupCost,
  loadVsSave,
  purchaseVsCharacter,
  purchaseVsMetaUpgrade,
  refundAllVsMetaUpgrades,
  saveVsSave,
  type VsCharacterDef,
  type VsMetaPowerupDef,
  type VsSaveState,
  type VsStageDef,
} from '../game/vampireSurvivorsData';
import {
  VampireSurvivorsEngine,
  type VsHudSnapshot,
} from '../game/vampireSurvivorsEngine';
import { VsTacticalMap } from './VsTacticalMap';

type VsMenuScreen = 'home' | 'characters' | 'stages' | 'powerups' | 'grimoire';

interface VampireSurvivorsShellProps {
  audio: AudioEngine | null;
  muted: boolean;
  onToggleMute: () => void;
  musicTrackTitle?: string;
  onNextTrack: () => void;
  onBossCompendiumUpdated?: () => void;
  onExitToStickfighter: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function VampireSurvivorsShell({
  audio,
  muted,
  onToggleMute,
  musicTrackTitle,
  onNextTrack,
  onBossCompendiumUpdated,
  onExitToStickfighter,
}: VampireSurvivorsShellProps) {
  const [saveState, setSaveState] = useState<VsSaveState>(() => loadVsSave());
  const [compendium, setCompendium] = useState<BossCompendiumState>(() => loadBossCompendium());
  const [menuScreen, setMenuScreen] = useState<VsMenuScreen>('home');
  const [inRun, setInRun] = useState(false);
  const [runNonce, setRunNonce] = useState(0);
  const [charFilter, setCharFilter] = useState<string>('all');
  const [charQuery, setCharQuery] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<VampireSurvivorsEngine | null>(null);
  const [hud, setHud] = useState<VsHudSnapshot | null>(null);

  const selectedCharacterRef = useRef<VsCharacterDef>(null as unknown as VsCharacterDef);
  const selectedStageRef = useRef<VsStageDef>(null as unknown as VsStageDef);
  const audioRef = useRef<AudioEngine | null>(audio);
  const onBossCompendiumUpdatedRef = useRef(onBossCompendiumUpdated);
  audioRef.current = audio;
  onBossCompendiumUpdatedRef.current = onBossCompendiumUpdated;

  const characters = useMemo(() => buildVsCharacters(compendium), [compendium]);

  const selectedCharacter = useMemo(
    () =>
      characters.find((c) => c.id === saveState.selectedCharacterId) ??
      characters[0],
    [characters, saveState.selectedCharacterId],
  );
  selectedCharacterRef.current = selectedCharacter;

  const selectedStage = useMemo(
    () => VS_STAGES.find((s) => s.id === saveState.selectedStageId) ?? VS_STAGES[0],
    [saveState.selectedStageId],
  );
  selectedStageRef.current = selectedStage;

  const filteredCharacters = useMemo(() => {
    const q = charQuery.trim().toLowerCase();
    return characters.filter((c) => {
      if (charFilter !== 'all' && c.category !== charFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.sourceLabel.toLowerCase().includes(q)
      );
    });
  }, [characters, charFilter, charQuery]);

  const categoryTabs = useMemo(
    () => [
      { id: 'all', label: `All (${characters.length})` },
      { id: 'core', label: 'Core' },
      { id: 'south_park', label: 'South Park' },
      { id: 'cyberpunk', label: 'Cyberpunk 2077' },
      { id: 'one_piece', label: 'One Piece' },
      { id: 'sega', label: 'Sega' },
      { id: 'dragon_ball', label: 'Dragon Ball' },
      { id: 'matrix', label: 'Matrix' },
      { id: 'playstation', label: 'PlayStation' },
      { id: 'nintendo', label: 'Nintendo' },
      { id: 'xbox', label: 'Xbox' },
      { id: 'homestar', label: 'Homestar' },
      { id: 'jujutsu_kaisen', label: 'JJK' },
      { id: 'demon_slayer', label: 'Demon Slayer' },
      { id: 'chainsaw_man', label: 'Chainsaw Man' },
      { id: 'hazbin_hotel', label: 'Hazbin' },
      { id: 'hades', label: 'Hades' },
      { id: 'hollow_knight', label: 'Hollow Knight' },
      { id: 'jojo', label: 'JoJo' },
      { id: 'bleach', label: 'Bleach' },
      { id: 'arcane', label: 'Arcane' },
      { id: 'doom', label: 'Doom' },
      {
        id: 'unlocked_boss',
        label: `Boss Avatars (${characters.filter((c) => c.category === 'unlocked_boss').length})`,
      },
    ],
    [characters],
  );

  // Sync gothic OST when entering VS menu
  useEffect(() => {
    if (!inRun && audioRef.current) {
      audioRef.current.setBossThemeOverride(null);
      audioRef.current.setMusicTheme('vampire_survivors', 1);
    }
  }, [inRun]);

  // Mount & clean up Survivors 2D Engine during active runs — strictly bound to [inRun, runNonce]
  useEffect(() => {
    if (!inRun || !canvasRef.current) return;

    const engine = new VampireSurvivorsEngine({
      canvas: canvasRef.current,
      character: selectedCharacterRef.current,
      stage: selectedStageRef.current,
      audio: audioRef.current,
      onHudUpdate: (nextHud) => {
        setHud(nextHud);
        if (nextHud.state === 'GAME_OVER' || nextHud.state === 'VICTORY') {
          setSaveState(loadVsSave());
        }
      },
      onBossCompendiumUnlock: () => {
        setCompendium(loadBossCompendium());
        onBossCompendiumUpdatedRef.current?.();
      },
    });
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
      setSaveState(loadVsSave());
    };
  }, [inRun, runNonce]);

  const menuScreenRef = useRef<VsMenuScreen>(menuScreen);
  menuScreenRef.current = menuScreen;

  useEffect(() => {
    if (inRun) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Escape' && e.key !== 'Escape') return;
      if (menuScreenRef.current !== 'home') {
        setMenuScreen('home');
      } else {
        onExitToStickfighter();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inRun, onExitToStickfighter]);

  const handleSelectOrBuyCharacter = (c: VsCharacterDef) => {
    const isUnlocked =
      c.starterUnlocked || saveState.unlockedCharacterIds.includes(c.id);
    if (isUnlocked) {
      const next = { ...saveState, selectedCharacterId: c.id };
      saveVsSave(next);
      setSaveState(next);
      audio?.playPickup('xp');
      return;
    }
    if (saveState.gold >= c.unlockCostGold) {
      const next = purchaseVsCharacter(c);
      setSaveState(next);
      audio?.playJackpotFanfare('bonus');
    }
  };

  const handleSelectStage = (stage: VsStageDef) => {
    const next = { ...saveState, selectedStageId: stage.id };
    saveVsSave(next);
    setSaveState(next);
    audio?.playPickup('xp');
  };

  const handleBuyMeta = (id: VsMetaPowerupDef['id']) => {
    const next = purchaseVsMetaUpgrade(id);
    setSaveState(next);
    audio?.playPickup('maxhp');
  };

  const handleRefundMeta = () => {
    const next = refundAllVsMetaUpgrades();
    setSaveState(next);
    audio?.playPickup('dmg');
  };

  const handleStartRun = () => {
    audio?.unlock();
    setHud(null);
    setRunNonce((n) => n + 1);
    setInRun(true);
  };

  const handleLeaveRunToVsMenu = () => {
    setInRun(false);
    setHud(null);
    setSaveState(loadVsSave());
    setCompendium(loadBossCompendium());
  };

  // ==================== IN-RUN GAMEPLAY UI ====================
  if (inRun) {
    const xpPct = hud
      ? Math.min(100, Math.round((hud.xp / Math.max(1, hud.xpToNext)) * 100))
      : 0;
    const isEnded = hud?.state === 'GAME_OVER' || hud?.state === 'VICTORY';

    return (
      <div className="fixed inset-0 z-40 bg-[#0b070a] text-slate-100 select-none overflow-hidden font-sans">
        <canvas ref={canvasRef} className="w-full h-full block touch-none cursor-crosshair" />

        {/* Classic Vampire Survivors Top Full-Width XP Bar */}
        <div className="fixed top-0 inset-x-0 z-20 pointer-events-none">
          <div className="h-3.5 w-full bg-[#121629] border-b border-amber-400/50 relative overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-600 via-cyan-400 to-sky-300 transition-[width] duration-100"
              style={{ width: `${xpPct}%` }}
            />
          </div>
          <div className="flex items-start justify-between px-3 pt-2 gap-3">
            {/* Top-Left 6 Weapons + 6 Passives Grid */}
            <div className="pointer-events-auto flex flex-col gap-1 bg-black/75 border border-amber-500/40 rounded-md p-1.5 backdrop-blur-sm">
              <div className="flex items-center gap-1">
                {Array.from({ length: 6 }).map((_, idx) => {
                  const slot = hud?.weapons[idx];
                  return (
                    <div
                      key={`w-${idx}`}
                      title={
                        slot
                          ? `${slot.evolved ? slot.def.evolvedName : slot.def.name} Lv.${slot.level}`
                          : 'Empty Weapon Slot'
                      }
                      className="w-9 h-9 rounded border flex flex-col items-center justify-center relative"
                      style={{
                        backgroundColor: slot ? 'rgba(24, 15, 22, 0.95)' : 'rgba(15, 11, 18, 0.7)',
                        borderColor: slot
                          ? slot.evolved
                            ? '#facc15'
                            : slot.def.color
                          : '#3f2e3a',
                      }}
                    >
                      {slot && (
                        <>
                          <span
                            className="text-[9px] font-black tracking-tighter leading-none"
                            style={{ color: slot.evolved ? '#fde047' : slot.def.color }}
                          >
                            {slot.def.iconText}
                          </span>
                          <span className="text-[9px] font-mono-num text-slate-200 leading-none mt-0.5">
                            {slot.evolved ? 'EVO' : `L${slot.level}`}
                          </span>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-1">
                {Array.from({ length: 6 }).map((_, idx) => {
                  const slot = hud?.passives[idx];
                  return (
                    <div
                      key={`p-${idx}`}
                      title={
                        slot ? `${slot.def.name} Lv.${slot.level}` : 'Empty Passive Slot'
                      }
                      className="w-9 h-7 rounded border flex flex-col items-center justify-center"
                      style={{
                        backgroundColor: slot ? 'rgba(18, 20, 32, 0.95)' : 'rgba(15, 11, 18, 0.7)',
                        borderColor: slot ? slot.def.color : '#3f2e3a',
                      }}
                    >
                      {slot && (
                        <>
                          <span
                            className="text-[8px] font-bold leading-none"
                            style={{ color: slot.def.color }}
                          >
                            {slot.def.iconText}
                          </span>
                          <span className="text-[8px] font-mono-num text-slate-300 leading-none mt-0.5">
                            L{slot.level}
                          </span>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
              {hud && hud.transformTier > 1 && (
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-black/80 border border-amber-400/50 text-[10px] font-bold text-amber-200 tracking-wide">
                  <Sparkles className="w-3 h-3 text-amber-300" />
                  <span>{hud.transformName}</span>
                </div>
              )}
            </div>

            {/* Top-Center Timer & Major Boss HP Bar */}
            <div className="flex flex-col items-center">
              <div className="px-4 py-1 rounded bg-black/75 border border-amber-500/40 backdrop-blur-sm text-center">
                <div className="font-mono-num text-2xl font-black tracking-wider text-white leading-none">
                  {formatClock(hud?.elapsedSeconds ?? 0)}
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-widest text-amber-300/90 mt-0.5">
                  Goal {formatClock(hud?.durationSeconds ?? 900)} · LV {hud?.level ?? 1} · T{hud?.threatLevel ?? 1}
                </div>
              </div>

              {hud?.activeBoss && (
                <div className="mt-2 w-72 sm:w-96 bg-black/85 border border-rose-500/70 rounded px-3 py-1.5 backdrop-blur-sm">
                  <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                    <span className="text-rose-300 truncate">
                      {hud.activeBoss.name}
                      {(hud.activeBossCount ?? 0) > 1 ? ` (+${hud.activeBossCount - 1})` : ''}
                    </span>
                    <span className="text-[10px] text-amber-300 uppercase shrink-0 ml-2">
                      {hud.activeBoss.sourceLabel}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-900 rounded-sm overflow-hidden border border-slate-700">
                    <div
                      className="h-full transition-[width] duration-75"
                      style={{
                        width: `${Math.max(0, Math.min(100, (hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100))}%`,
                        backgroundColor: hud.activeBoss.glowColor,
                      }}
                    />
                  </div>
                </div>
              )}

              {hud?.banner && (
                <div
                  className={`mt-2 px-4 py-1.5 rounded bg-black/90 border text-center shadow-lg ${
                    hud.banner.title === 'SWARM!' ? 'animate-pulse px-7 py-2.5 border-2' : ''
                  }`}
                  style={{ borderColor: hud.banner.color }}
                >
                  <div
                    className={`${
                      hud.banner.title === 'SWARM!'
                        ? 'text-xl font-black tracking-[0.25em]'
                        : 'text-xs font-extrabold tracking-wider'
                    } uppercase`}
                    style={{ color: hud.banner.color }}
                  >
                    {hud.banner.title}
                  </div>
                  <div className="text-[11px] text-slate-200">{hud.banner.subtitle}</div>
                </div>
              )}
            </div>

            {/* Top-Right Stats & Quick Actions */}
            <div className="pointer-events-auto flex flex-col items-end gap-1.5">
              <div className="flex items-center gap-3 px-3 py-1.5 rounded bg-black/75 border border-amber-500/40 backdrop-blur-sm text-xs font-mono-num">
                <span className="flex items-center gap-1 text-rose-300 font-bold">
                  <Skull className="w-3.5 h-3.5" />
                  {(hud?.kills ?? 0).toLocaleString()}
                </span>
                <span className="flex items-center gap-1 text-amber-300 font-bold">
                  <Coins className="w-3.5 h-3.5" />
                  {(hud?.goldEarned ?? 0).toLocaleString()}
                </span>
                <span className="text-emerald-300 font-bold">
                  HP {hud?.hp ?? 0}/{hud?.maxHp ?? 100}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={onNextTrack}
                  title="Skip Music Track"
                  className="h-8 px-2.5 rounded bg-black/80 border border-slate-700 hover:border-amber-400 text-[11px] text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline max-w-[120px] truncate">
                    {musicTrackTitle ?? 'Track'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="h-8 w-8 rounded bg-black/80 border border-slate-700 hover:border-amber-400 text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  className="h-8 px-2.5 rounded bg-black/80 border border-amber-500/60 hover:bg-amber-500/20 text-xs font-bold text-amber-200 flex items-center gap-1 cursor-pointer"
                >
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause</span>
                </button>
                <button
                  type="button"
                  onClick={handleLeaveRunToVsMenu}
                  className="h-8 px-2.5 rounded bg-black/80 border border-rose-500/60 hover:bg-rose-500/25 text-xs font-bold text-rose-200 cursor-pointer"
                >
                  VS Menu
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleLeaveRunToVsMenu();
                    onExitToStickfighter();
                  }}
                  className="h-8 px-2.5 rounded bg-slate-900/95 border border-slate-600 hover:border-amber-400 text-xs font-bold text-slate-100 flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Stickfighter</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom-Left Controls Hint */}
        <div className="fixed bottom-3 left-3 z-20 pointer-events-none px-2.5 py-1 rounded bg-black/65 border border-slate-800 text-[11px] text-slate-300">
          Move: WASD / Arrows / Drag · Weapons Fire Automatically · Esc: Pause
        </div>

        {/* LEVEL-UP DRAFT MODAL */}
        {hud?.state === 'LEVEL_UP' && (
          <div
            data-sv-menu-overlay="true"
            className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          >
            <div className="w-full max-w-2xl bg-[#161019] border-2 border-amber-400/80 rounded-lg p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-amber-500/30 pb-3 mb-4">
                <div>
                  <h2 className="font-display text-2xl font-black tracking-wide text-amber-300 uppercase">
                    Level Up · Level {hud.level}
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Select a weapon or passive upgrade ({hud.weapons.length}/6 Weapons ·{' '}
                    {hud.passives.length}/6 Passives)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={hud.rerollsLeft <= 0}
                    onClick={() => engineRef.current?.rerollDraft()}
                    className="h-8 px-3 rounded border border-sky-400/60 bg-sky-500/15 hover:bg-sky-500/30 disabled:opacity-40 text-xs font-bold text-sky-200 cursor-pointer"
                  >
                    Reroll ({hud.rerollsLeft})
                  </button>
                  <button
                    type="button"
                    disabled={hud.skipsLeft <= 0}
                    onClick={() => engineRef.current?.skipDraft()}
                    className="h-8 px-3 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-bold text-slate-200 cursor-pointer"
                  >
                    Skip ({hud.skipsLeft})
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {hud.draftOptions.map((opt, idx) => (
                  <button
                    key={`${opt.title}-${idx}`}
                    type="button"
                    onClick={() => engineRef.current?.pickDraftOption(idx)}
                    className="w-full text-left p-3.5 rounded-md bg-[#201725] hover:bg-[#2a1e32] border border-amber-500/35 hover:border-amber-300 transition-colors flex items-start gap-3.5 cursor-pointer group"
                  >
                    <div
                      className="w-12 h-12 rounded border-2 flex flex-col items-center justify-center shrink-0 font-black text-xs"
                      style={{
                        borderColor: opt.color,
                        backgroundColor: 'rgba(10, 7, 13, 0.9)',
                        color: opt.color,
                      }}
                    >
                      <span>{opt.iconText}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-extrabold text-white group-hover:text-amber-200">
                          [{idx + 1}] {opt.title}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded text-[11px] font-black uppercase tracking-wider shrink-0"
                          style={{
                            backgroundColor: 'rgba(250, 204, 21, 0.16)',
                            color: opt.badge === 'NEW!' ? '#fde047' : opt.color,
                            border: `1px solid ${opt.color}`,
                          }}
                        >
                          {opt.badge}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-amber-300/90 mt-0.5">
                        {opt.subtitle}
                      </div>
                      <p className="text-xs text-slate-300 mt-1">{opt.description}</p>
                      {opt.catalystName && (
                        <div className="text-[11px] text-fuchsia-300 mt-1">
                          Evolution Catalyst: {opt.catalystName}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TREASURE CHEST OVERLAY */}
        {hud?.state === 'CHEST_OPENING' && (
          <div
            data-sv-menu-overlay="true"
            className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          >
            <div className="w-full max-w-lg bg-[#1c1317] border-2 border-amber-400 rounded-lg p-6 shadow-2xl text-center">
              <div className="inline-flex items-center gap-2 text-amber-300 text-xs font-extrabold tracking-widest uppercase mb-1">
                <Trophy className="w-4 h-4" />
                <span>
                  {hud.chestTier === 5
                    ? 'Penta Jackpot Treasure Chest!'
                    : hud.chestTier === 3
                      ? 'Triple Arcana Treasure Chest!'
                      : 'Treasure Chest Found!'}
                </span>
              </div>
              <h2 className="font-display text-3xl font-black text-white mb-4">
                BOSS SPOILS UNLOCKED
              </h2>

              <div className="space-y-2.5 text-left mb-5">
                {hud.chestRewards.map((r, i) => (
                  <div
                    key={i}
                    className={`p-3 rounded border flex items-center gap-3 ${
                      r.kind === 'evolution'
                        ? 'bg-gradient-to-r from-amber-950/80 to-rose-950/80 border-amber-300'
                        : 'bg-black/45 border-amber-500/40'
                    }`}
                  >
                    <div
                      className="w-11 h-11 rounded border-2 flex items-center justify-center font-black text-xs shrink-0"
                      style={{ borderColor: r.color, color: r.color }}
                    >
                      {r.iconText}
                    </div>
                    <div>
                      <div className="font-extrabold text-sm text-white">{r.title}</div>
                      <div className="text-xs font-semibold" style={{ color: r.color }}>
                        {r.subtitle}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => engineRef.current?.closeChestModal()}
                className="w-full h-11 rounded bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-sm uppercase tracking-wider cursor-pointer"
              >
                Collect Rewards (Space / Enter)
              </button>
            </div>
          </div>
        )}

        {/* PAUSE SCREEN WITH LIVE STATS, TACTICAL RADAR MAP & WEAPON BREAKDOWN */}
        {hud?.state === 'PAUSED' && (
          <div
            data-sv-menu-overlay="true"
            className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto"
          >
            <div className="w-full max-w-6xl bg-[#140e16] border-2 border-amber-500/60 rounded-lg p-4 sm:p-5 shadow-2xl grid grid-cols-1 lg:grid-cols-12 gap-5 my-auto">
              <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-amber-500/25 pb-4 lg:pb-0 lg:pr-4">
                <h3 className="font-display text-lg font-black text-amber-300 uppercase mb-1">
                  {hud.character.name} · Stats
                </h3>
                {hud.transformTier > 1 && (
                  <div className="text-[11px] font-bold text-fuchsia-300 mb-3 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>{hud.transformName}</span>
                  </div>
                )}
                {hud.transformTier <= 1 && <div className="mb-2" />}
                <div className="grid grid-cols-2 gap-y-1.5 text-xs font-mono-num">
                  <span className="text-slate-400">Might</span>
                  <span className="text-right text-white font-bold">
                    {Math.round(hud.stats.might * 100)}%
                  </span>
                  <span className="text-slate-400">Area</span>
                  <span className="text-right text-white font-bold">
                    {Math.round(hud.stats.area * 100)}%
                  </span>
                  <span className="text-slate-400">Cooldown</span>
                  <span className="text-right text-white font-bold">
                    {Math.round(hud.stats.cooldown * 100)}%
                  </span>
                  <span className="text-slate-400">Move Speed</span>
                  <span className="text-right text-white font-bold">
                    {Math.round((hud.stats.moveSpeed / 178) * 100)}%
                  </span>
                  <span className="text-slate-400">Armor</span>
                  <span className="text-right text-white font-bold">+{hud.stats.armor}</span>
                  <span className="text-slate-400">Recovery</span>
                  <span className="text-right text-white font-bold">
                    {hud.stats.recovery.toFixed(1)}/s
                  </span>
                  <span className="text-slate-400">Amount</span>
                  <span className="text-right text-white font-bold">+{hud.stats.amount}</span>
                  <span className="text-slate-400">Luck</span>
                  <span className="text-right text-white font-bold">
                    {Math.round(hud.stats.luck * 100)}%
                  </span>
                  <span className="text-slate-400">Growth</span>
                  <span className="text-right text-white font-bold">
                    {Math.round(hud.stats.growth * 100)}%
                  </span>
                  <span className="text-slate-400">Greed</span>
                  <span className="text-right text-white font-bold">
                    {Math.round(hud.stats.greed * 100)}%
                  </span>
                  <span className="text-slate-400">Curse</span>
                  <span className="text-right text-rose-300 font-bold">
                    {Math.round(hud.stats.curse * 100)}%
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-amber-500/25 pb-4 lg:pb-0 lg:pr-4">
                <VsTacticalMap minimap={hud.minimap} stage={hud.stage} />
              </div>

              <div className="lg:col-span-4 flex flex-col justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-black text-white uppercase mb-2">
                    Weapon Damage Breakdown
                  </h3>
                  <div className="space-y-2">
                    {hud.weapons.map((w) => (
                      <div key={w.def.id} className="text-xs">
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="font-bold" style={{ color: w.evolved ? '#fde047' : w.def.color }}>
                            {w.evolved ? w.def.evolvedName : w.def.name} (Lv.{w.level})
                          </span>
                          <span className="font-mono-num text-slate-300">
                            {w.totalDamage.toLocaleString()} DMG · {w.dps}/s
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.togglePause()}
                    className="w-full h-10 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm uppercase cursor-pointer"
                  >
                    Resume Run
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.quitRunToSummary()}
                      className="h-9 rounded bg-rose-950/70 hover:bg-rose-900 border border-rose-500/60 text-xs font-bold text-rose-200 cursor-pointer"
                    >
                      End Run & Bank Gold
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInRun(false);
                        onExitToStickfighter();
                      }}
                      className="h-9 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
                    >
                      Return to Stickfighter
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* END OF RUN SUMMARY OVERLAY */}
        {isEnded && hud?.summary && (
          <div
            data-sv-menu-overlay="true"
            className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
          >
            <div className="w-full max-w-2xl bg-[#140d13] border-2 border-amber-400/80 rounded-lg p-6 shadow-2xl">
              <div className="text-center border-b border-amber-500/30 pb-4 mb-4">
                <div
                  className={`text-xs font-black tracking-widest uppercase ${
                    hud.summary.victory ? 'text-amber-300' : 'text-rose-400'
                  }`}
                >
                  {hud.stage.name}
                </div>
                <h2
                  className={`font-display text-4xl font-black mt-1 ${
                    hud.summary.victory ? 'text-amber-300' : 'text-rose-500'
                  }`}
                >
                  {hud.summary.victory ? 'STAGE COMPLETED' : 'GAME OVER'}
                </h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 font-mono-num">
                <div className="p-3 rounded bg-black/50 border border-slate-800">
                  <div className="text-[11px] text-slate-400 uppercase font-sans">Time</div>
                  <div className="text-xl font-black text-white">
                    {formatClock(hud.summary.elapsedSeconds)}
                  </div>
                  {hud.summary.isNewBestTime && (
                    <div className="text-[10px] text-amber-300 font-bold">NEW RECORD</div>
                  )}
                </div>
                <div className="p-3 rounded bg-black/50 border border-slate-800">
                  <div className="text-[11px] text-slate-400 uppercase font-sans">Kills</div>
                  <div className="text-xl font-black text-rose-300">
                    {hud.summary.kills.toLocaleString()}
                  </div>
                  {hud.summary.isNewBestKills && (
                    <div className="text-[10px] text-amber-300 font-bold">NEW RECORD</div>
                  )}
                </div>
                <div className="p-3 rounded bg-black/50 border border-slate-800">
                  <div className="text-[11px] text-slate-400 uppercase font-sans">Gold Banked</div>
                  <div className="text-xl font-black text-amber-300">
                    +{hud.summary.goldEarned.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded bg-black/50 border border-slate-800">
                  <div className="text-[11px] text-slate-400 uppercase font-sans">Bosses Slain</div>
                  <div className="text-xl font-black text-fuchsia-300">
                    {hud.summary.bossesSlain}
                  </div>
                </div>
              </div>

              {hud.newlyUnlockedBosses.length > 0 && (
                <div className="mb-4 p-3 rounded bg-amber-950/50 border border-amber-400/70 text-xs text-amber-200">
                  <strong>Unlocked New Boss Avatars:</strong> {hud.newlyUnlockedBosses.join(', ')}
                </div>
              )}

              <div className="bg-black/45 border border-slate-800 rounded p-3 mb-5 max-h-44 overflow-y-auto">
                <div className="text-xs font-bold uppercase text-slate-400 mb-2">
                  Weapon Damage Report ({hud.character.name} · Lv.{hud.summary.finalLevel})
                </div>
                <div className="space-y-1.5">
                  {hud.summary.weaponBreakdown.map((w) => (
                    <div key={w.def.id} className="flex items-center justify-between text-xs font-mono-num">
                      <span className="font-sans font-bold" style={{ color: w.evolved ? '#fde047' : w.def.color }}>
                        {w.evolved ? w.def.evolvedName : w.def.name} · Lv.{w.level}
                      </span>
                      <span className="text-slate-200">
                        {w.totalDamage.toLocaleString()} DMG ({w.dps}/s)
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={handleStartRun}
                  className="h-11 rounded bg-gradient-to-r from-red-600 to-amber-500 hover:from-red-500 hover:to-amber-400 text-white font-black text-sm uppercase cursor-pointer"
                >
                  Run Again
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleLeaveRunToVsMenu();
                    setMenuScreen('powerups');
                  }}
                  className="h-11 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/70 text-amber-200 font-bold text-sm uppercase cursor-pointer"
                >
                  PowerUps Shop
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleLeaveRunToVsMenu();
                    onExitToStickfighter();
                  }}
                  className="h-11 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-sm cursor-pointer"
                >
                  ← Stickfighter
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== FULL VAMPIRE SURVIVORS MENU LAYOUT ====================
  const unlockedCharCount = characters.filter(
    (c) => c.starterUnlocked || saveState.unlockedCharacterIds.includes(c.id),
  ).length;
  const startingWeaponDef = VS_WEAPONS[selectedCharacter.startingWeapon];

  return (
    <div
      data-sv-menu-overlay="true"
      className="fixed inset-0 z-30 bg-[#0d080c] text-slate-100 overflow-y-auto flex flex-col"
    >
      {/* Gothic Top Header Bar with Go Back Button */}
      <header className="border-b border-amber-500/35 bg-[#150d13]/95 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onExitToStickfighter}
              className="h-10 px-3.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-amber-400/60 text-xs font-extrabold text-amber-200 flex items-center gap-2 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Stickfighter</span>
            </button>
            <div className="hidden sm:block">
              <div className="text-[10px] font-black tracking-widest text-rose-400 uppercase">
                1:1 Endless Auto-Battler Mode
              </div>
              <div className="font-display text-lg font-black tracking-tight text-white leading-none">
                VAMPIRE SURVIVORS × STRIKEVECTOR
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono-num">
            <div className="h-9 px-3 rounded bg-black/60 border border-amber-500/50 flex items-center gap-1.5 text-sm font-black text-amber-300">
              <Coins className="w-4 h-4 text-amber-400" />
              <span>{saveState.gold.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onNextTrack}
              className="h-9 px-3 rounded bg-black/60 border border-slate-700 hover:border-amber-400/70 text-xs font-sans font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer max-w-[200px]"
            >
              <SkipForward className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="truncate">{musicTrackTitle ?? 'Gothic OST'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="h-9 w-9 rounded bg-black/60 border border-slate-700 hover:border-amber-400/70 text-slate-200 flex items-center justify-center cursor-pointer"
              aria-label="Toggle Audio"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 flex flex-col">
        {/* Sub-Nav Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-6">
          {(
            [
              { id: 'home', label: 'Survivors Hub', icon: Flame },
              { id: 'characters', label: `Heroes (${unlockedCharCount}/${characters.length})`, icon: Users },
              { id: 'stages', label: 'Stages (5)', icon: MapIcon },
              { id: 'powerups', label: 'PowerUps Shop', icon: Sparkles },
              { id: 'grimoire', label: 'Evolutions', icon: BookOpen },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = menuScreen === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMenuScreen(tab.id)}
                className={`h-11 px-3 rounded-md border text-xs font-extrabold uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  active
                    ? 'bg-gradient-to-b from-red-700/80 to-rose-950 border-amber-400 text-amber-200'
                    : 'bg-[#171018] hover:bg-[#221623] border-slate-800 text-slate-300'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* SCREEN 1: HOME HUB */}
        {menuScreen === 'home' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 bg-gradient-to-br from-[#1d1016] via-[#130b11] to-[#0b070c] border-2 border-amber-500/60 rounded-lg p-6 flex flex-col justify-between shadow-2xl">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-rose-400 mb-2">
                  <Crown className="w-4 h-4 text-amber-400" />
                  <span>All-Universe Horde Survival</span>
                </div>
                <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight text-white leading-none">
                  BE THE BULLET HELL
                </h1>
                <p className="text-sm text-slate-300 mt-3 max-w-xl leading-relaxed">
                  Control any unlocked STRIKEVECTOR Hero, South Park Boy, Themed Legend, or Boss
                  Avatar. Your weapons fire automatically as minions, celebrity mini-bosses, and
                  all 203 bosses across every game mode close in from every edge.
                </p>

                <div className="grid grid-cols-3 gap-3 mt-5 font-mono-num">
                  <div className="p-3 rounded bg-black/50 border border-amber-500/30">
                    <div className="text-[11px] font-sans text-slate-400 uppercase">Best Time</div>
                    <div className="text-xl font-black text-amber-300">
                      {formatClock(saveState.bestSurvivalSeconds)}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-black/50 border border-amber-500/30">
                    <div className="text-[11px] font-sans text-slate-400 uppercase">Best Kills</div>
                    <div className="text-xl font-black text-rose-300">
                      {saveState.bestKills.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-black/50 border border-amber-500/30">
                    <div className="text-[11px] font-sans text-slate-400 uppercase">Total Kills</div>
                    <div className="text-xl font-black text-slate-100">
                      {saveState.totalKills.toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleStartRun}
                  className="flex-1 h-14 rounded-md bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 hover:from-red-500 hover:to-amber-400 border-2 border-amber-300 text-white font-black text-lg tracking-wider uppercase flex items-center justify-center gap-3 shadow-lg cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>Start Survivors Run</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-4">
              {/* Selected Hero Summary Card */}
              <div className="bg-[#171018] border border-amber-500/45 rounded-lg p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                      Selected Hero
                    </span>
                    <button
                      type="button"
                      onClick={() => setMenuScreen('characters')}
                      className="text-xs font-bold text-sky-300 hover:text-sky-200 cursor-pointer"
                    >
                      Change Hero →
                    </button>
                  </div>
                  <div className="flex items-center gap-3">
                    <div
                      className="w-12 h-12 rounded-md border-2 flex items-center justify-center font-black text-sm shrink-0"
                      style={{
                        borderColor: selectedCharacter.primaryColor,
                        backgroundColor: 'rgba(0,0,0,0.65)',
                        color: selectedCharacter.primaryColor,
                      }}
                    >
                      {selectedCharacter.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-lg font-black text-white leading-tight">
                        {selectedCharacter.name}
                      </div>
                      <div className="text-xs text-slate-400">
                        {selectedCharacter.sourceLabel} · {selectedCharacter.title}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 p-2.5 rounded bg-black/45 border border-slate-800 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Starting Weapon:</span>
                      <span className="font-bold" style={{ color: startingWeaponDef.color }}>
                        {startingWeaponDef.name}
                      </span>
                    </div>
                    <div className="text-emerald-300 font-semibold mt-1">
                      {selectedCharacter.perkSummary}
                    </div>
                  </div>
                </div>
              </div>

              {/* Selected Stage Summary Card */}
              <div className="bg-[#171018] border border-amber-500/45 rounded-lg p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-rose-300">
                      Selected Stage
                    </span>
                    <button
                      type="button"
                      onClick={() => setMenuScreen('stages')}
                      className="text-xs font-bold text-sky-300 hover:text-sky-200 cursor-pointer"
                    >
                      Select Stage →
                    </button>
                  </div>
                  <div className="text-lg font-black text-white">{selectedStage.name}</div>
                  <div className="text-xs font-semibold mt-0.5" style={{ color: selectedStage.accentColor }}>
                    {selectedStage.subtitle}
                  </div>
                  <p className="text-xs text-slate-300 mt-2">{selectedStage.description}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SCREEN 2: CHARACTER SELECT */}
        {menuScreen === 'characters' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={charQuery}
                  onChange={(e) => setCharQuery(e.target.value)}
                  placeholder="Search heroes or boss avatars..."
                  className="w-full h-10 pl-9 pr-3 rounded-md bg-[#171018] border border-slate-700 focus:border-amber-400 focus:outline-none text-xs text-white"
                />
              </div>
              <button
                type="button"
                onClick={handleStartRun}
                className="h-10 px-5 rounded bg-red-600 hover:bg-red-500 border border-amber-300 text-xs font-black uppercase text-white cursor-pointer shrink-0"
              >
                Launch with {selectedCharacter.name} →
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {categoryTabs.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCharFilter(cat.id)}
                  className={`px-2.5 py-1.5 rounded text-xs font-bold border cursor-pointer ${
                    charFilter === cat.id
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-[#171018] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredCharacters.map((c) => {
                const isUnlocked =
                  c.starterUnlocked || saveState.unlockedCharacterIds.includes(c.id);
                const isSelected = saveState.selectedCharacterId === c.id;
                const wep = VS_WEAPONS[c.startingWeapon];
                const canAfford = saveState.gold >= c.unlockCostGold;

                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectOrBuyCharacter(c)}
                    className={`text-left p-3.5 rounded-md border transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#2a1722] border-amber-400 ring-1 ring-amber-400/50'
                        : isUnlocked
                          ? 'bg-[#171018] hover:bg-[#221623] border-slate-800 hover:border-amber-500/50'
                          : 'bg-[#120d13] border-slate-800/80 opacity-85 hover:opacity-100'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-black text-sm text-white">{c.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {c.sourceLabel} · {c.title}
                          </div>
                        </div>
                        <span
                          className="w-3 h-3 rounded-full shrink-0 mt-1"
                          style={{ backgroundColor: c.primaryColor }}
                        />
                      </div>
                      <div className="mt-2 text-xs font-semibold text-emerald-300">
                        {c.perkSummary}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-300">
                        Weapon:{' '}
                        <span className="font-bold" style={{ color: wep.color }}>
                          {wep.name}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs font-bold">
                      {isSelected ? (
                        <span className="text-amber-300 uppercase">Selected</span>
                      ) : isUnlocked ? (
                        <span className="text-emerald-400 uppercase">Unlocked · Select</span>
                      ) : (
                        <span className={canAfford ? 'text-amber-300' : 'text-rose-400'}>
                          Unlock: {c.unlockCostGold} Gold
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* SCREEN 3: STAGE SELECT */}
        {menuScreen === 'stages' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {VS_STAGES.map((st) => {
              const active = saveState.selectedStageId === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleSelectStage(st)}
                  className={`text-left p-5 rounded-lg border-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#261620] border-amber-400'
                      : 'bg-[#171018] hover:bg-[#211522] border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display text-xl font-black text-white">{st.name}</div>
                      <div className="text-xs font-bold mt-0.5" style={{ color: st.accentColor }}>
                        {st.subtitle}
                      </div>
                    </div>
                    {active && (
                      <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                        Selected
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 mt-3 leading-relaxed">{st.description}</p>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-[11px] font-mono-num text-slate-300">
                    <div className="p-2 rounded bg-black/45 border border-slate-800">
                      Timer: <strong className="text-white">{st.durationMinutes}:00</strong>
                    </div>
                    <div className="p-2 rounded bg-black/45 border border-slate-800">
                      Gold Bonus: <strong className="text-amber-300">+{st.goldBonusPct}%</strong>
                    </div>
                    <div className="p-2 rounded bg-black/45 border border-slate-800">
                      Boss Cadence: <strong className="text-rose-300">{st.bossFrequencySec}s → {st.id === 'boss_pantheon' ? '14s' : '18s'}</strong>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* SCREEN 4: PERMANENT POWERUPS SHOP */}
        {menuScreen === 'powerups' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#171018] border border-amber-500/40 rounded-lg p-4">
              <div>
                <h2 className="font-display text-xl font-black text-amber-300 uppercase">
                  Permanent Meta PowerUps
                </h2>
                <p className="text-xs text-slate-300">
                  All upgrades apply permanently across every Vampire Survivors character and stage.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRefundMeta}
                className="h-9 px-3.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-600 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Refund All Gold</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {VS_META_POWERUPS.map((pu) => {
                const rank = saveState.metaRanks[pu.id] ?? 0;
                const maxed = rank >= pu.maxRank;
                const cost = getMetaPowerupCost(pu, rank);
                const canBuy = !maxed && saveState.gold >= cost;

                return (
                  <div
                    key={pu.id}
                    className="p-4 rounded-md bg-[#171018] border border-slate-800 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-sm text-white">{pu.name}</span>
                        <span
                          className="text-xs font-mono-num font-bold"
                          style={{ color: pu.color }}
                        >
                          Rank {rank}/{pu.maxRank}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-amber-300 mt-0.5">
                        {pu.perRankLabel}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{pu.description}</p>
                      <div className="flex gap-1 mt-2.5">
                        {Array.from({ length: pu.maxRank }).map((_, idx) => (
                          <span
                            key={idx}
                            className="h-2 flex-1 rounded-sm"
                            style={{
                              backgroundColor: idx < rank ? pu.color : '#291d2b',
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={() => handleBuyMeta(pu.id)}
                      className={`h-9 rounded text-xs font-black uppercase cursor-pointer transition-colors ${
                        maxed
                          ? 'bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 cursor-default'
                          : canBuy
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            : 'bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {maxed ? 'MAXED OUT' : `Upgrade · ${cost} Gold`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* SCREEN 5: WEAPON EVOLUTION GRIMOIRE */}
        {menuScreen === 'grimoire' && (
          <div className="bg-[#171018] border border-amber-500/45 rounded-lg p-5">
            <div className="flex items-center gap-2 mb-3">
              <Swords className="w-5 h-5 text-amber-300" />
              <h2 className="font-display text-xl font-black text-white uppercase">
                Weapon Evolutions & Passive Synergies
              </h2>
            </div>
            <p className="text-xs text-slate-300 mb-4">
              Level any base weapon to Lv.8 and own at least Lv.1 of its matching Catalyst Passive,
              then open any Mini-Boss or Boss Treasure Chest to trigger its Evolved Form.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {Object.values(VS_WEAPONS).map((w) => {
                const cat = VS_PASSIVES[w.catalystPassive];
                return (
                  <div
                    key={w.id}
                    className="p-3 rounded bg-black/45 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold" style={{ color: w.color }}>
                        {w.name} <span className="text-slate-500">+</span>{' '}
                        <span style={{ color: cat.color }}>{cat.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {w.evolvedDescription}
                      </div>
                    </div>
                    <div
                      className="px-2.5 py-1 rounded font-black text-right shrink-0 border"
                      style={{
                        borderColor: w.evolvedColor,
                        color: w.evolvedColor,
                        backgroundColor: 'rgba(0,0,0,0.6)',
                      }}
                    >
                      <Shield className="w-3 h-3 inline mr-1" />
                      {w.evolvedName}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
