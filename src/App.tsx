import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  Calendar,
  Check,
  ChevronDown,
  Copy,
  Crown,
  EyeOff,
  Flame,
  Frame,
  Gamepad2,
  Globe,
  Layers,
  LogIn,
  Music,
  Palette,
  Pause,
  Play,
  Power,
  RefreshCw,
  RotateCcw,
  Shield,
  Shuffle,
  SkipForward,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AboutEasterEggModal } from './components/AboutEasterEggModal';
import { ArcadeRewardOverlay } from './components/ArcadeRewardOverlay';
import { BossAvatarModal } from './components/BossAvatarModal';
import { BossGalleryModal } from './components/BossGalleryModal';
import { BossStatsModal } from './components/BossStatsModal';
import { DailyChallengesModal } from './components/DailyChallengesModal';
import { LeaderboardModal, type LeaderboardTabId } from './components/LeaderboardModal';
import { MenuThemeModal } from './components/MenuThemeModal';
import { MusicJukeboxModal } from './components/MusicJukeboxModal';
import { MmtmBackground } from './components/MmtmBackground';
import { MmtmControlsPanel } from './components/MmtmControlsPanel';
import { SideScrollShell } from './components/SideScrollShell';
import { VampireSurvivorsShell } from './components/VampireSurvivorsShell';
import { VectormonShell } from './components/VectormonShell';
import {
  BOSS_CATALOG,
  getBossCatalogEntry,
  getTotalBossKillCount,
  getUnlockedAvatarCount,
  getUnlockedBossCount,
  loadBossCompendium,
  recordMenuEasterEggFound,
  setSelectedBossAvatar,
  type BossCompendiumState,
} from './game/bossCatalog';
import { getBossGalleryPrimaryMode } from './game/bossPortraits';
import { FIGHTER_COLORS } from './game/colors';
import { StickFighterEngine } from './game/engine';
import {
  formatInputSourceLabel,
  listConnectedGamepads,
  parseGamepadIndex,
  type ConnectedGamepadInfo,
  type InputSourceId,
} from './game/gamepad';
import {
  ALL_MUSIC_CATALOG,
  MUSIC_BANK_META,
  MUSIC_BANK_META_BY_ID,
} from './game/musicCatalog';
import {
  DEFAULT_MMTM_SETTINGS,
  loadMmtmSettings,
  saveMmtmSettings,
  type MmtmMode,
  type MmtmSettings,
} from './game/mmtm';
import {
  hexToRgba,
  loadMenuTheme,
  saveMenuTheme,
  type MenuThemeConfig,
} from './game/menuTheme';
import {
  getUnclaimedDailyRewardCount,
  loadDailyChallengesState,
  type DailyChallengesState,
} from './game/dailyChallenges';
import { SOUTH_PARK_BOYS } from './game/southPark';
import { STAGE_THEMES } from './game/stages';
import {
  NON_STANDARD_MODE_OPTIONS,
  THEMED_UNIVERSES,
  getUniverseHero,
  isThemedUniverseMode,
} from './game/themedUniverses';
import { RARITY_COLORS } from './game/stats';
import {
  DIFFICULTY_CONFIGS,
  getDifficultyConfig,
  type DarkSoulsControlsConfig,
  type DifficultyId,
} from './game/difficulty';
import {
  clearSyncedLocalRuns,
  deleteLocalRun,
  loadLocalRuns,
  loadRecords,
  recordLocalRun,
  setDarkSoulsControlsPreference,
  setDifficultyPreference,
  setFighterColorsPreference,
  setMegaSonicHeroPreference,
  setMusicPreference,
  setMusicTrackIndexPreference,
  setMutedPreference,
  setPlayerInputsPreference,
  setPlayerWeaponsPreference,
  setReducedFlashingPreference,
  setSouthParkAutoLoadoutPreference,
  setSouthParkBoyPreference,
  setSouthParkWeaponsPreference,
  setThemedHeroPreference,
  updateLocalRunSyncState,
} from './game/storage';
import {
  MEGA_SONIC_HEROES,
  buildMegaSonicStages,
  formatSpeedrunTime,
} from './game/sideScrollLogic';
import type {
  FighterColorId,
  GameMode,
  GameState,
  HudSnapshot,
  LocalRecords,
  LocalRunEntry,
  MegaSonicHeroId,
  MusicPreference,
  PlayerHudInfo,
  PlayerSlot,
  RunSummary,
  SouthParkBoyId,
  ThemedUniverseId,
} from './game/types';
import {
  SOUTH_PARK_BOY_SIGNATURE_LOADOUTS,
  SOUTH_PARK_MELEE_WEAPONS,
  SOUTH_PARK_RANGED_WEAPONS,
  getMeleeWeaponDef,
  getRangedWeaponDef,
  getSouthParkMeleeDef,
  getSouthParkRangedDef,
  MELEE_WEAPONS,
  RANGED_WEAPONS,
  type MeleeWeaponId,
  type RangedWeaponId,
  type SouthParkMeleeId,
  type SouthParkRangedId,
} from './game/weapons';
import {
  fetchProfile,
  fetchServerHealth,
  requestServerShutdown,
  submitRunToLeaderboard,
  type PlayerProfile,
} from './lib/api';
import { auth, logOut, signInWithGoogle } from './lib/firebase';
import { useGamepadMenuController } from './lib/gamepadMenuNav';
import { fetchPublicRooms, OnlineClient, type ConnectionStatus } from './lib/multiplayer';
import {
  onlineModeToGameMode,
  type OnlineMode,
  type OnlineRoomPublicState,
  type PublicRoomSummary,
} from './shared/multiplayer-types';

const IS_STATIC_ITCH = import.meta.env.VITE_ITCH_STATIC === 'true';

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatOnlineModeLabel(mode: OnlineMode): string {
  switch (mode) {
    case 'online_pvp':
      return 'Online PvP 1v1';
    case 'online_coop_roguelike':
      return 'Online Co-Op Roguelike';
    case 'online_coop_survival':
      return 'Online Co-Op Survival';
    case 'online_coop_story':
      return 'Online Co-Op Story';
  }
}

function shortInputLabel(source?: InputSourceId): string {
  if (!source) return '';
  if (source === 'keyboard_p1' || source === 'auto') return 'KB WASD';
  if (source === 'keyboard_p2') return 'KB Arrows';
  const idx = parseGamepadIndex(source);
  return idx !== null ? `Pad #${idx + 1}` : '';
}

type MenuTab =
  | 'survival'
  | 'story'
  | 'roguelike'
  | 'dark_souls'
  | 'south_park'
  | 'vampire_survivors'
  | 'mega_sonic'
  | 'vectormon'
  | ThemedUniverseId
  | 'coop'
  | 'pvp'
  | 'online'
  | 'mmtm';

function isLocalOnlyMode(mode: GameMode): boolean {
  return (
    mode === 'dark_souls' ||
    mode === 'south_park' ||
    mode === 'vampire_survivors' ||
    mode === 'mega_sonic' ||
    mode === 'vectormon' ||
    isThemedUniverseMode(mode)
  );
}

function getEffectiveMenuTheme(menuTab: MenuTab, baseTheme: MenuThemeConfig): MenuThemeConfig {
  if (menuTab === 'dark_souls') {
    return {
      ...baseTheme,
      panelBg: '#14090d',
      cardBg: '#1d0d13',
      insetBg: '#0c0508',
      borderColor: '#b91c1c',
      primaryAccent: '#ef4444',
      primaryButtonText: '#ffffff',
      secondaryAccent: '#f59e0b',
      activeTabBg: '#b91c1c',
      activeTabText: '#ffffff',
    };
  }
  if (menuTab === 'south_park') {
    return {
      ...baseTheme,
      panelBg: '#111b2d',
      cardBg: '#18263e',
      insetBg: '#0b1220',
      borderColor: '#38bdf8',
      primaryAccent: '#facc15',
      primaryButtonText: '#09090b',
      secondaryAccent: '#38bdf8',
      activeTabBg: '#38bdf8',
      activeTabText: '#09090b',
    };
  }
  if (menuTab === 'mega_sonic' || menuTab === 'vectormon') {
    return baseTheme;
  }
  if (isThemedUniverseMode(menuTab)) {
    const ms = THEMED_UNIVERSES[menuTab].menuStyle;
    return {
      ...baseTheme,
      panelBg: ms.panelBg,
      cardBg: '#0e1320',
      insetBg: '#080b13',
      borderColor: ms.borderColor,
      primaryAccent: ms.accentHex,
      primaryButtonText: '#09090b',
      secondaryAccent: ms.secondaryHex,
      activeTabBg: ms.accentHex,
      activeTabText: '#09090b',
    };
  }
  return baseTheme;
}

const INITIAL_HUD: HudSnapshot = {
  gameState: 'TITLE_MENU',
  mode: 'survival',
  players: [
    {
      slot: 1,
      inputSource: 'keyboard_p1',
      colorHex: '#38bdf8',
      colorName: 'Neon Blue',
      meleeWeapon: 'sword',
      rangedWeapon: 'dual_handguns',
      hp: 100,
      maxHp: 100,
      shield: 0,
      maxShield: 0,
      energy: 35,
      maxEnergy: 100,
      baseDamage: 18,
      armorPct: 0,
      evasionPct: 0,
      critChancePct: 12,
      cursePct: 0,
      downed: false,
      pvpEliminated: false,
      bleedoutRemaining: 0,
      reviveProgress: 0,
      pvpWins: 0,
      lastPickupLabel: null,
      perkCount: 0,
    },
  ],
  combo: 0,
  comboTimerRatio: 0,
  maxCombo: 0,
  kills: 0,
  score: 0,
  scoreMultiplier: 1,
  jackpotMeter: 0,
  stageAccentHex: '#ef4444',
  stageBgHex: '#0b0d12',
  activeReward: null,
  elapsedSeconds: 0,
  waveOrStage: 1,
  stageTitle: 'Ash Ink Dojo',
  enemiesRemaining: 0,
  boss: null,
  pvpRound: 1,
  pvpRoundsToWin: 2,
  roundWinnerSlot: null,
  xp: 0,
  xpToNext: 60,
  level: 1,
  draftPrompt: null,
};

function PlayerVitalCard({
  player,
  isPvp,
  isRoguelike,
  isDarkSouls,
  isOnline,
  isMultiPlayer,
  compact,
  roundsToWin,
}: {
  player: PlayerHudInfo;
  isPvp: boolean;
  isRoguelike: boolean;
  isDarkSouls?: boolean;
  isOnline: boolean;
  isMultiPlayer: boolean;
  compact?: boolean;
  roundsToWin: number;
}) {
  const hpPct = Math.max(0, Math.min(100, (player.hp / Math.max(1, player.maxHp)) * 100));
  const shieldPct =
    player.maxShield > 0
      ? Math.max(0, Math.min(100, (player.shield / player.maxShield) * 100))
      : 0;
  const energyPct = Math.max(0, Math.min(100, (player.energy / Math.max(1, player.maxEnergy)) * 100));
  const staminaPct = Math.max(
    0,
    Math.min(100, ((player.stamina ?? 0) / Math.max(1, player.maxStamina ?? 100)) * 100),
  );
  const surgeReady = player.energy >= player.maxEnergy;
  const isPad = parseGamepadIndex(player.inputSource ?? 'keyboard_p1') !== null;
  const surgeKey = isPad ? 'RT' : !isOnline && player.inputSource === 'keyboard_p2' ? 'KP3' : 'L';
  const inputTag = isMultiPlayer && !isOnline ? shortInputLabel(player.inputSource) : '';

  return (
    <div
      className={`${
        compact
          ? 'w-72 md:w-[325px] p-3.5'
          : 'w-80 lg:w-[380px] xl:w-[408px] p-4'
      } bg-[#0e1118]/86 backdrop-blur-sm border border-slate-800/90 rounded-xl shadow-xl ${
        player.pvpEliminated ? 'opacity-55' : ''
      }`}
    >
      <div className="flex items-center justify-between mb-2 gap-2">
        <span
          className={`${
            compact ? 'text-xs' : 'text-sm'
          } font-bold tracking-wide flex items-center gap-1.5 truncate`}
          style={{ color: player.bossAvatarAccentHex ?? player.colorHex }}
        >
          <span>P{player.slot}</span>
          <span className="text-slate-300 font-medium truncate">
            ·{' '}
            {player.bossAvatarName
              ? player.bossAvatarName
              : player.themedHeroName
                ? player.themedHeroName
                : player.southParkBoy
                  ? SOUTH_PARK_BOYS[player.southParkBoy].name
                  : player.nickname || inputTag || player.colorName}
          </span>
        </span>
        {player.pvpEliminated ? (
          <span className={`font-mono-num ${compact ? 'text-xs' : 'text-sm'} font-bold text-rose-400 shrink-0`}>
            KO
          </span>
        ) : player.downed ? (
          <span className={`font-mono-num ${compact ? 'text-xs' : 'text-sm'} font-bold text-rose-400 shrink-0`}>
            DOWN ({player.bleedoutRemaining}s)
          </span>
        ) : (
          <span className={`font-mono-num ${compact ? 'text-xs' : 'text-sm'} font-extrabold text-white shrink-0`}>
            {player.hp} / {player.maxHp} HP
          </span>
        )}
      </div>

      <div
        className={`${
          compact ? 'h-3' : 'h-4'
        } w-full bg-slate-900 rounded-sm overflow-hidden border border-slate-800 relative`}
      >
        <div
          className="h-full transition-[width] duration-100 ease-out"
          style={{
            width: `${player.downed || player.pvpEliminated ? 0 : hpPct}%`,
            backgroundColor: hpPct > 30 ? player.colorHex : '#ef4444',
          }}
        />
      </div>

      {player.maxShield > 0 && (
        <div className="mt-1.5 flex items-center gap-2">
          <div className={`${compact ? 'h-1.5' : 'h-2'} flex-1 bg-slate-900 rounded-sm overflow-hidden`}>
            <div
              className="h-full bg-sky-300 transition-[width] duration-100"
              style={{ width: `${shieldPct}%` }}
            />
          </div>
          <span className="font-mono-num text-xs font-semibold text-sky-300">
            SHD {player.shield}
          </span>
        </div>
      )}

      {player.downed && (
        <div className="mt-1.5 text-xs text-emerald-300 font-medium">
          {player.reviveProgress > 0
            ? `Reviving... ${Math.round(player.reviveProgress * 100)}%`
            : 'Stand nearby to revive'}
        </div>
      )}

      {isDarkSouls ? (
        <>
          <div className="flex items-baseline justify-between mt-2.5 mb-1">
            <span className={`${compact ? 'text-xs' : 'text-sm'} text-emerald-300/90 font-medium`}>
              Stamina
            </span>
            <span className="font-mono-num text-xs font-bold text-amber-300">
              {player.flaskCharges ?? 0}/{player.maxFlaskCharges ?? 3} Estus · {(player.souls ?? 0).toLocaleString()} Souls
            </span>
          </div>
          <div className="h-2.5 w-full bg-slate-900 rounded-sm overflow-hidden border border-slate-800">
            <div
              className="h-full transition-[width] duration-75 ease-out bg-emerald-400"
              style={{ width: `${staminaPct}%` }}
            />
          </div>
        </>
      ) : (
        <>
          <div className="flex items-baseline justify-between mt-2.5 mb-1">
            <span className={`${compact ? 'text-xs' : 'text-sm'} text-slate-300 font-medium`}>
              {player.surgeLabel ?? (player.southParkBoy ? 'City Surge' : 'Vector Surge')}
            </span>
            <span
              className={`font-mono-num ${compact ? 'text-xs' : 'text-sm'} font-bold`}
              style={{ color: surgeReady ? player.colorHex : '#94a3b8' }}
            >
              {surgeReady
                ? `${player.southParkBoy ? 'ORDER READY' : 'READY'} [${surgeKey}]`
                : `${player.energy}%`}
            </span>
          </div>
          <div
            className={`${
              compact ? 'h-2' : 'h-2.5'
            } w-full bg-slate-900 rounded-sm overflow-hidden border border-slate-800`}
          >
            <div
              className="h-full transition-[width] duration-100 ease-out"
              style={{
                width: `${energyPct}%`,
                backgroundColor: player.colorHex,
                opacity: surgeReady ? 1 : 0.72,
              }}
            />
          </div>
        </>
      )}

      {isPvp ? (
        <div className="mt-2.5 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-xs md:text-sm text-slate-200">
          <span>Rounds</span>
          <div className="flex items-center gap-2 font-mono-num">
            {Array.from({ length: roundsToWin }).map((_, idx) => (
              <span
                key={idx}
                className="w-4 h-2.5 rounded-xs border border-slate-700"
                style={{
                  backgroundColor: idx < player.pvpWins ? player.colorHex : 'transparent',
                }}
              />
            ))}
          </div>
        </div>
      ) : (
        <div
          className={`mt-2.5 pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-x-2 ${
            compact ? 'text-xs' : 'text-sm'
          } text-slate-200 font-mono-num`}
        >
          <span>DMG {player.baseDamage}</span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span>ARM {player.armorPct}%</span>
          {(isRoguelike || !compact) && (
            <>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span>CRIT {player.critChancePct}%</span>
            </>
          )}
          <span className={`w-full mt-1 ${compact ? 'text-[11px]' : 'text-xs'} text-sky-300/95 font-sans font-medium truncate`}>
            {player.isBroomOnly ? (
              <>
                Astral Broom · Umbrella Moveset · Broom Only
                {(player.transformTier ?? 0) > 1 && player.transformName
                  ? ` · ${player.transformName}`
                  : ''}
              </>
            ) : player.southParkBoy ? (
              <>
                {SOUTH_PARK_BOYS[player.southParkBoy].shortName} ·{' '}
                {getSouthParkMeleeDef(player.southParkMelee ?? 'sp_sword_truths').shortLabel} ·{' '}
                {getSouthParkRangedDef(player.southParkRanged ?? 'sp_boomstick').shortLabel}
              </>
            ) : player.themedHeroName ? (
              <>
                {player.themedHeroName} ·{' '}
                {getMeleeWeaponDef(player.meleeWeapon ?? 'sword').shortLabel} ·{' '}
                {getRangedWeaponDef(player.rangedWeapon ?? 'dual_handguns').shortLabel}
              </>
            ) : (
              <>
                {getMeleeWeaponDef(player.meleeWeapon).shortLabel} ·{' '}
                {isDarkSouls || !player.rangedWeapon
                  ? 'Ranged Locked'
                  : getRangedWeaponDef(player.rangedWeapon).shortLabel}
                {(player.transformTier ?? 0) > 1 && player.transformName
                  ? ` · ${player.transformName}`
                  : ''}
              </>
            )}
          </span>
          {player.lastPickupLabel && (
            <span className="w-full mt-0.5 text-xs md:text-sm text-amber-300 font-semibold truncate">
              + {player.lastPickupLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function ColorSwatchPicker({
  label,
  selected,
  disabledColor,
  disabledColors,
  compact,
  onSelect,
}: {
  label?: string;
  selected: FighterColorId;
  disabledColor?: FighterColorId;
  disabledColors?: FighterColorId[];
  compact?: boolean;
  onSelect: (id: FighterColorId) => void;
}) {
  return (
    <div>
      {label && (
        <div className="flex items-baseline justify-between mb-1.5">
          <span className="text-xs font-semibold text-slate-200">{label}</span>
          <span className="text-xs text-slate-400">
            {FIGHTER_COLORS.find((c) => c.id === selected)?.name}
          </span>
        </div>
      )}
      <div className={`grid grid-cols-6 ${compact ? 'gap-1.5' : 'gap-2'}`}>
        {FIGHTER_COLORS.map((col) => {
          const isSelected = col.id === selected;
          const isTaken =
            disabledColor === col.id || Boolean(disabledColors?.includes(col.id));
          return (
            <button
              key={col.id}
              type="button"
              disabled={isTaken}
              onClick={() => onSelect(col.id)}
              title={isTaken ? `${col.name} (In Use)` : col.name}
              aria-label={`${label ?? 'Color'}: ${col.name}`}
              className={`${
                compact ? 'h-8' : 'h-10'
              } rounded-md border flex items-center justify-center transition-all cursor-pointer ${
                isSelected
                  ? 'border-white bg-slate-800 scale-[1.03]'
                  : isTaken
                    ? 'border-slate-800 bg-slate-900/40 opacity-30 cursor-not-allowed'
                    : 'border-slate-800 bg-slate-900/80 hover:border-slate-600'
              }`}
            >
              <span
                className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} rounded-xs`}
                style={{
                  backgroundColor: col.hex,
                  boxShadow: isSelected ? `0 0 12px ${col.hex}` : 'none',
                }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

const INPUT_OPTIONS: InputSourceId[] = [
  'keyboard_p1',
  'keyboard_p2',
  'gamepad:0',
  'gamepad:1',
  'gamepad:2',
  'gamepad:3',
];

function ControllerSlotSelector({
  slotIndex,
  value,
  colorHex,
  colorName,
  connectedPads,
  detectingSlot,
  onStartDetect,
  onCancelDetect,
  onChange,
  showKeyboardOptions = true,
  allowAuto = false,
}: {
  slotIndex: number;
  value: InputSourceId;
  colorHex: string;
  colorName: string;
  connectedPads: ConnectedGamepadInfo[];
  detectingSlot: number | null;
  onStartDetect: (slotIndex: number) => void;
  onCancelDetect: () => void;
  onChange: (source: InputSourceId) => void;
  showKeyboardOptions?: boolean;
  allowAuto?: boolean;
}) {
  const isDetecting = detectingSlot === slotIndex;
  const padIdx = parseGamepadIndex(value);
  const matchedPad = padIdx !== null ? connectedPads.find((p) => p.index === padIdx) : null;

  const options = INPUT_OPTIONS.filter((opt) => {
    if (!showKeyboardOptions && (opt === 'keyboard_p1' || opt === 'keyboard_p2')) return false;
    return true;
  });

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="w-2.5 h-2.5 rounded-xs shrink-0"
          style={{ backgroundColor: colorHex }}
        />
        <span className="text-xs font-semibold text-white">P{slotIndex + 1}</span>
        <span className="text-xs text-slate-400 truncate">· {colorName}</span>
        {matchedPad && (
          <span
            className={`text-[11px] truncate ${
              matchedPad.isActiveNow ? 'text-emerald-400 font-semibold' : 'text-sky-400'
            }`}
          >
            · {matchedPad.displayName}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <select
          aria-label={`Player ${slotIndex + 1} Input Controller`}
          value={value}
          onChange={(e) => onChange(e.target.value as InputSourceId)}
          className="h-7 px-2 rounded bg-slate-950 border border-slate-700 focus:border-sky-400 focus:outline-none text-xs text-slate-200 cursor-pointer"
        >
          {allowAuto && <option value="auto">Keyboard + Pad #1</option>}
          {options.map((opt) => {
            const pIdx = parseGamepadIndex(opt);
            const pad = pIdx !== null ? connectedPads.find((g) => g.index === pIdx) : null;
            const suffix =
              pIdx !== null ? (pad ? ` · Connected` : ` · Ready`) : '';
            return (
              <option key={opt} value={opt}>
                {formatInputSourceLabel(opt)}
                {suffix}
              </option>
            );
          })}
        </select>

        {isDetecting ? (
          <button
            type="button"
            onClick={onCancelDetect}
            className="h-7 px-2.5 rounded bg-amber-500 text-slate-950 text-[11px] font-bold animate-pulse cursor-pointer whitespace-nowrap"
          >
            Press Any Button…
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onStartDetect(slotIndex)}
            title="Press any button on an XInput controller to assign it to this player"
            className="h-7 px-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-medium text-slate-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Gamepad2 className="w-3 h-3 text-sky-400" />
            <span>Detect</span>
          </button>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StickFighterEngine | null>(null);
  const mmtmCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [records, setRecords] = useState<LocalRecords>(() => loadRecords());
  const [localRuns, setLocalRuns] = useState<LocalRunEntry[]>(() => loadLocalRuns());
  const [dbAvailable, setDbAvailable] = useState<boolean>(false);
  const dbAvailableRef = useRef(false);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [draftCursor, setDraftCursor] = useState<0 | 1 | 2>(0);
  const draftCursorRef = useRef<0 | 1 | 2>(0);

  const [menuTab, setMenuTab] = useState<MenuTab>('survival');
  const [coopSubMode, setCoopSubMode] = useState<
    'coop_survival' | 'coop_story' | 'coop_roguelike'
  >('coop_roguelike');
  const [localPlayerCount, setLocalPlayerCount] = useState<2 | 3 | 4>(2);

  const [playerColors, setPlayerColors] = useState<
    [FighterColorId, FighterColorId, FighterColorId, FighterColorId]
  >(() => {
    const rec = loadRecords();
    const base = rec.playerColors;
    if (base && base.length >= 4) {
      return [base[0], base[1], base[2], base[3]];
    }
    const c1 = rec.p1Color;
    const c2 = rec.p2Color === c1 ? 'red' : rec.p2Color;
    const unused = FIGHTER_COLORS.map((c) => c.id).filter((id) => id !== c1 && id !== c2);
    return [c1, c2, unused[0] ?? 'green', unused[1] ?? 'yellow'];
  });

  const [playerInputs, setPlayerInputs] = useState<
    [InputSourceId, InputSourceId, InputSourceId, InputSourceId]
  >(() => {
    const rec = loadRecords();
    const saved = rec.playerInputs;
    if (saved && saved.length >= 4) {
      return [saved[0], saved[1], saved[2], saved[3]];
    }
    return ['keyboard_p1', 'keyboard_p2', 'gamepad:1', 'gamepad:2'];
  });

  const [playerMeleeWeapons, setPlayerMeleeWeapons] = useState<
    [MeleeWeaponId, MeleeWeaponId, MeleeWeaponId, MeleeWeaponId]
  >(() => {
    const rec = loadRecords();
    const saved = rec.playerMeleeWeapons;
    if (saved && saved.length >= 4) {
      return [saved[0], saved[1], saved[2], saved[3]];
    }
    return ['sword', 'staff', 'umbrella', 'dual_daggers'];
  });

  const [playerRangedWeapons, setPlayerRangedWeapons] = useState<
    [RangedWeaponId, RangedWeaponId, RangedWeaponId, RangedWeaponId]
  >(() => {
    const rec = loadRecords();
    const saved = rec.playerRangedWeapons;
    if (saved && saved.length >= 4) {
      return [saved[0], saved[1], saved[2], saved[3]];
    }
    return ['dual_handguns', 'machine_gun', 'fast_shotgun', 'dual_handguns'];
  });

  const [mmtmSettings, setMmtmSettings] = useState<MmtmSettings>(() => loadMmtmSettings());
  const [effectiveMmtmMode, setEffectiveMmtmMode] = useState<MmtmMode>(
    () => loadMmtmSettings().mode,
  );
  const [menuTheme, setMenuTheme] = useState<MenuThemeConfig>(() => loadMenuTheme());
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [shutdownConfirmOpen, setShutdownConfirmOpen] = useState(false);
  const [shuttingDown, setShuttingDown] = useState(false);
  const [shutdownComplete, setShutdownComplete] = useState<{
    serverStopped: boolean;
    detail: string;
  } | null>(null);
  const [difficulty, setDifficulty] = useState<DifficultyId>(() => loadRecords().difficulty);
  const [darkSoulsControls, setDarkSoulsControls] = useState<DarkSoulsControlsConfig>(
    () => loadRecords().darkSoulsControls,
  );
  const [southParkBoy, setSouthParkBoy] = useState<SouthParkBoyId>(
    () => loadRecords().southParkBoy,
  );
  const [southParkMelee, setSouthParkMelee] = useState<SouthParkMeleeId>(
    () => loadRecords().southParkMelee,
  );
  const [southParkRanged, setSouthParkRanged] = useState<SouthParkRangedId>(
    () => loadRecords().southParkRanged,
  );
  const [southParkAutoLoadout, setSouthParkAutoLoadout] = useState<boolean>(
    () => loadRecords().southParkAutoLoadout,
  );
  const [musicPreference, setMusicPreferenceState] = useState<MusicPreference>(
    () => loadRecords().musicPreference,
  );
  const [musicTrackIndex, setMusicTrackIndex] = useState<number>(
    () => loadRecords().musicTrackIndex ?? 0,
  );
  const [musicJukeboxOpen, setMusicJukeboxOpen] = useState(false);
  const [themedHeroSelections, setThemedHeroSelections] = useState<
    Partial<Record<ThemedUniverseId, string>>
  >(() => loadRecords().themedHeroSelections ?? {});
  const [megaSonicHero, setMegaSonicHero] = useState<MegaSonicHeroId>(
    () => loadRecords().megaSonicHero ?? 'mega',
  );
  const [megaSonicStartStage, setMegaSonicStartStage] = useState<number>(1);
  const [megaSonicActive, setMegaSonicActive] = useState<boolean>(false);
  const [vectormonActive, setVectormonActive] = useState<boolean>(false);
  const [dailyModalOpen, setDailyModalOpen] = useState(false);
  const [dailyState, setDailyState] = useState<DailyChallengesState>(
    () => loadDailyChallengesState(),
  );
  const [bossCompendium, setBossCompendium] = useState<BossCompendiumState>(
    () => loadBossCompendium(),
  );
  const [bossAvatarModalOpen, setBossAvatarModalOpen] = useState(false);
  const [bossStatsModalOpen, setBossStatsModalOpen] = useState(false);
  const [bossGalleryModalOpen, setBossGalleryModalOpen] = useState(false);
  const [galleryPlayingBossId, setGalleryPlayingBossId] = useState<string | null>(null);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const aboutClickRef = useRef<{ count: number; timer: number | null }>({
    count: 0,
    timer: null,
  });
  const handleTitleSecretClick = () => {
    const state = aboutClickRef.current;
    if (state.timer !== null) {
      window.clearTimeout(state.timer);
    }
    state.count += 1;
    if (state.count >= 7) {
      state.count = 0;
      state.timer = null;
      setBossCompendium(recordMenuEasterEggFound('about_title'));
      setAboutModalOpen(true);
      return;
    }
    state.timer = window.setTimeout(() => {
      aboutClickRef.current.count = 0;
      aboutClickRef.current.timer = null;
    }, 3500);
  };
  const [displayScore, setDisplayScore] = useState(0);
  const [scoreFlash, setScoreFlash] = useState(false);

  const [connectedPads, setConnectedPads] = useState<ConnectedGamepadInfo[]>(() =>
    listConnectedGamepads(),
  );
  const [detectingSlot, setDetectingSlot] = useState<number | null>(null);

  const [pvpRoundsToWin, setPvpRoundsToWin] = useState<2 | 3>(2);
  const [pvpThemeIndex, setPvpThemeIndex] = useState<number>(0);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [leaderboardCategory, setLeaderboardCategory] =
    useState<LeaderboardTabId>('survival_time');
  const [submissionState, setSubmissionState] = useState<
    'idle' | 'submitting' | 'submitted' | 'error'
  >('idle');
  const [submissionMessage, setSubmissionMessage] = useState<string | null>(null);
  const [lastLocalRunId, setLastLocalRunId] = useState<string | null>(null);
  const [submittingRunId, setSubmittingRunId] = useState<string | null>(null);
  const [submittingAll, setSubmittingAll] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Online Multiplayer state
  const onlineClientRef = useRef<OnlineClient | null>(null);
  const activeOnlineMatchRef = useRef(false);
  const [onlineStatus, setOnlineStatus] = useState<ConnectionStatus>('disconnected');
  const [onlineClientId, setOnlineClientId] = useState<string | null>(null);
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomPublicState | null>(null);
  const [onlineLatencyMs, setOnlineLatencyMs] = useState<number | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onlineMode, setOnlineMode] = useState<OnlineMode>('online_pvp');
  const [onlineIsPublic, setOnlineIsPublic] = useState(true);
  const [onlineNickname, setOnlineNickname] = useState(() => {
    try {
      return localStorage.getItem('strikevector_callsign') || 'VectorFighter';
    } catch {
      return 'VectorFighter';
    }
  });
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const p1Color = playerColors[0];
  const p2Color = playerColors[1];

  useEffect(() => {
    draftCursorRef.current = draftCursor;
  }, [draftCursor]);

  useEffect(() => {
    setDraftCursor(0);
  }, [gameState, hud.draftPrompt?.playerSlot, hud.level]);

  useEffect(() => {
    dbAvailableRef.current = dbAvailable;
  }, [dbAvailable]);

  // Check backend database availability once on startup
  useEffect(() => {
    if (IS_STATIC_ITCH) {
      setDbAvailable(false);
      return;
    }
    fetchServerHealth().then((health) => {
      if (health) {
        setDbAvailable(health.databaseConfigured);
      } else {
        setDbAvailable(false);
      }
    });
  }, []);

  // Poll connected XInput controllers & listen for connect/disconnect while in Title Menu
  useEffect(() => {
    if (gameState !== 'TITLE_MENU') {
      setDetectingSlot(null);
      return;
    }

    const refreshPads = () => {
      const pads = listConnectedGamepads();
      setConnectedPads(pads);

      if (detectingSlot !== null) {
        const active = pads.find((p) => p.isActiveNow);
        if (active) {
          const targetSource = `gamepad:${active.index}` as InputSourceId;
          setPlayerInputs((prev) => {
            const next: [InputSourceId, InputSourceId, InputSourceId, InputSourceId] = [
              ...prev,
            ] as [InputSourceId, InputSourceId, InputSourceId, InputSourceId];
            const existingIdx = next.findIndex((s, i) => i !== detectingSlot && s === targetSource);
            if (existingIdx !== -1) {
              next[existingIdx] = next[detectingSlot];
            }
            next[detectingSlot] = targetSource;
            setRecords(setPlayerInputsPreference(next));
            return next;
          });
          setDetectingSlot(null);
        }
      }
    };

    refreshPads();
    const timer = setInterval(refreshPads, detectingSlot !== null ? 70 : 280);
    window.addEventListener('gamepadconnected', refreshPads);
    window.addEventListener('gamepaddisconnected', refreshPads);
    return () => {
      clearInterval(timer);
      window.removeEventListener('gamepadconnected', refreshPads);
      window.removeEventListener('gamepaddisconnected', refreshPads);
    };
  }, [gameState, detectingSlot]);

  // Sync P1 preferred controller for Online mode as well
  useEffect(() => {
    const p1Input = playerInputs[0];
    engineRef.current?.setOnlineInputSource(p1Input === 'keyboard_p1' ? 'auto' : p1Input);
  }, [playerInputs]);

  const anyModalOpen =
    shutdownConfirmOpen ||
    aboutModalOpen ||
    bossStatsModalOpen ||
    bossAvatarModalOpen ||
    leaderboardOpen ||
    dailyModalOpen ||
    themeModalOpen;

  // Close topmost open modal on Escape (including synthetic Escape from controller Start/B)
  useEffect(() => {
    if (!anyModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Escape' && e.key !== 'Escape') return;
      if (shutdownConfirmOpen) {
        if (!shuttingDown) setShutdownConfirmOpen(false);
      } else if (aboutModalOpen) {
        setAboutModalOpen(false);
      } else if (bossStatsModalOpen) {
        setBossStatsModalOpen(false);
      } else if (bossAvatarModalOpen) {
        setBossAvatarModalOpen(false);
      } else if (leaderboardOpen) {
        setLeaderboardOpen(false);
      } else if (dailyModalOpen) {
        setDailyModalOpen(false);
      } else if (themeModalOpen) {
        setThemeModalOpen(false);
      }
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    anyModalOpen,
    shutdownConfirmOpen,
    shuttingDown,
    aboutModalOpen,
    bossStatsModalOpen,
    bossAvatarModalOpen,
    leaderboardOpen,
    dailyModalOpen,
    themeModalOpen,
  ]);

  useGamepadMenuController({
    preferredPadIndex: parseGamepadIndex(playerInputs[0]),
    anyModalOpen,
    inMegaSonic: megaSonicActive || vectormonActive,
    inVampireMode: gameState === 'TITLE_MENU' && menuTab === 'vampire_survivors',
    gameState,
    disableSpatialNav: gameState === 'DRAFT_PICK' && !anyModalOpen,
    suspend: Boolean(shutdownComplete) || detectingSlot !== null,
  });

  // Sync MMTM visual state & overlay opacity into Pixi middle layer (disabled when Reduced Flashing or South Park is active)
  useEffect(() => {
    const southParkActive =
      gameState === 'TITLE_MENU' ? menuTab === 'south_park' : hud.mode === 'south_park';
    const activeMode = mmtmSettings.dynamicMode ? effectiveMmtmMode : mmtmSettings.mode;
    engineRef.current?.setMmtmVisualState(
      mmtmSettings.enabled && !records.reducedFlashing && !southParkActive,
      activeMode,
      mmtmSettings.overlayOpacity,
    );
  }, [
    mmtmSettings.enabled,
    mmtmSettings.mode,
    mmtmSettings.dynamicMode,
    effectiveMmtmMode,
    mmtmSettings.overlayOpacity,
    records.reducedFlashing,
    gameState,
    menuTab,
    hud.mode,
  ]);

  // Animated rolling arcade score counter
  useEffect(() => {
    if (hud.score === 0) {
      setDisplayScore(0);
      setScoreFlash(false);
      return;
    }
    if (displayScore === hud.score) {
      const clearTimer = window.setTimeout(() => setScoreFlash(false), 240);
      return () => window.clearTimeout(clearTimer);
    }

    setScoreFlash(true);
    const timer = window.setInterval(() => {
      setDisplayScore((prev) => {
        if (prev >= hud.score) return hud.score;
        const diff = hud.score - prev;
        const step = Math.max(1, Math.ceil(diff * 0.28));
        return prev + step >= hud.score ? hud.score : prev + step;
      });
    }, 24);
    return () => window.clearInterval(timer);
  }, [hud.score, displayScore]);

  const submitQueuedRun = useCallback(async (runEntry: LocalRunEntry) => {
    if (!auth.currentUser) return null;
    const res = await submitRunToLeaderboard(runEntry);
    updateLocalRunSyncState(runEntry.id, true);
    setLocalRuns(loadLocalRuns());
    setProfile(res.profile);
    return res.profile;
  }, []);

  const handleSubmitRun = async (runSummary: RunSummary, localRunId?: string | null) => {
    if (
      runSummary.mode === 'pvp' ||
      isLocalOnlyMode(runSummary.mode) ||
      !auth.currentUser
    )
      return;
    setSubmissionState('submitting');
    setSubmissionMessage(null);
    try {
      const res = await submitRunToLeaderboard(runSummary);
      setProfile(res.profile);
      if (localRunId) {
        updateLocalRunSyncState(localRunId, true);
        setLocalRuns(loadLocalRuns());
      }
      setDbAvailable(true);
      setSubmissionState('submitted');
      setSubmissionMessage('Run verified and posted to global leaderboards.');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to post run to global leaderboards.';
      if (localRunId) {
        updateLocalRunSyncState(localRunId, false, msg);
        setLocalRuns(loadLocalRuns());
      }
      setSubmissionState('error');
      setSubmissionMessage(
        `${msg} Saved locally — submit later from Leaderboards.`,
      );
    }
  };

  const handleSubmitLocalRun = async (runId: string) => {
    const entry = loadLocalRuns().find((r) => r.id === runId);
    if (!entry || entry.synced || !auth.currentUser) return;
    setSubmittingRunId(runId);
    setSyncError(null);
    try {
      await submitQueuedRun(entry);
      setDbAvailable(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit run.';
      updateLocalRunSyncState(runId, false, msg);
      setLocalRuns(loadLocalRuns());
      setSyncError(msg);
    } finally {
      setSubmittingRunId(null);
    }
  };

  const handleSubmitAllPending = async () => {
    if (!auth.currentUser) return;
    const pending = loadLocalRuns().filter(
      (r) => !r.synced && !isLocalOnlyMode(r.mode),
    );
    if (pending.length === 0) return;

    setSubmittingAll(true);
    setSyncError(null);
    try {
      for (const entry of pending) {
        try {
          await submitQueuedRun(entry);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Submission paused on server error.';
          updateLocalRunSyncState(entry.id, false, msg);
          setLocalRuns(loadLocalRuns());
          setSyncError(msg);
          break;
        }
      }
    } finally {
      setSubmittingAll(false);
    }
  };

  const handleDeleteLocalRun = (runId: string) => {
    setLocalRuns(deleteLocalRun(runId));
  };

  const handleClearSyncedRuns = () => {
    setLocalRuns(clearSyncedLocalRuns());
  };

  const refreshPublicRooms = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const list = await fetchPublicRooms();
      setPublicRooms(list);
    } catch {
      // Ignore transient network errors
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    if (IS_STATIC_ITCH) {
      return;
    }
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        try {
          const synced = await fetchProfile();
          setProfile(synced);
          setOnlineNickname((prev) =>
            prev === 'VectorFighter' ? synced.nickname : prev,
          );
        } catch {
          setProfile(null);
        }
      } else {
        setProfile(null);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const initialRecords = loadRecords();
    const engine = new StickFighterEngine(
      host,
      {
        onHudUpdate: (snap) => setHud(snap),
        onStateChange: (st) => setGameState(st),
        onDraftGamepadNav: (action) => {
          if (action === 'left') {
            setDraftCursor((c) => ((c + 2) % 3) as 0 | 1 | 2);
          } else if (action === 'right') {
            setDraftCursor((c) => ((c + 1) % 3) as 0 | 1 | 2);
          } else if (action === 'confirm') {
            engineRef.current?.selectDraftChoice(draftCursorRef.current);
          }
        },
        onGameOver: (runSummary) => {
          setSummary(runSummary);
          setRecords(loadRecords());
          setDailyState(loadDailyChallengesState());
          setBossCompendium(loadBossCompendium());
          setSubmissionState('idle');
          setSubmissionMessage(null);
          setLastLocalRunId(null);

          if (runSummary.mode !== 'pvp') {
            const saved = recordLocalRun(runSummary);
            setLocalRuns(loadLocalRuns());
            setLastLocalRunId(saved?.id ?? null);

            if (runSummary.mode === 'dark_souls') {
              setSubmissionMessage(
                'Dark Souls Gauntlet tracked locally on this device.',
              );
            } else if (runSummary.mode === 'south_park') {
              setSubmissionMessage(
                'South Park Mode tracked locally on this device.',
              );
            } else if (isThemedUniverseMode(runSummary.mode)) {
              setSubmissionMessage(
                `${THEMED_UNIVERSES[runSummary.mode].name} tracked locally on this device.`,
              );
            } else if (IS_STATIC_ITCH) {
              setSubmissionMessage('Score saved locally on this device.');
            } else if (auth.currentUser && dbAvailableRef.current) {
              void handleSubmitRun(runSummary, saved?.id ?? null);
            } else if (!dbAvailableRef.current) {
              setSubmissionMessage(
                'Online leaderboard unavailable — score saved locally for later submission.',
              );
            } else {
              setSubmissionMessage(
                'Score saved locally on this device. Sign in anytime to submit queued runs.',
              );
            }
          }
        },
      },
      initialRecords.muted,
      initialRecords.p1Color,
      initialRecords.p2Color,
    );

    engineRef.current = engine;
    const initMmtm = loadMmtmSettings();
    engine.setDifficulty(initialRecords.difficulty);
    engine.setDarkSoulsControls(initialRecords.darkSoulsControls);
    engine.setMusicPreference(initialRecords.musicPreference);
    engine.setMusicTrackIndex(initialRecords.musicTrackIndex ?? 0);
    engine.setReducedFlashing(initialRecords.reducedFlashing);
    engine.setMmtmVisualState(
      initMmtm.enabled && !initialRecords.reducedFlashing,
      initMmtm.mode,
      initMmtm.overlayOpacity,
    );
    if (mmtmCanvasRef.current) {
      engine.setMmtmCanvas(mmtmCanvasRef.current);
    }
    void engine.init().catch((err) => {
      console.error('Failed to initialize graphics renderer:', err);
    });

    let onlineClient: OnlineClient | null = null;
    if (!IS_STATIC_ITCH) {
      onlineClient = new OnlineClient({
        onStatusChange: (status) => setOnlineStatus(status),
        onWelcome: (id) => setOnlineClientId(id),
        onRoomChange: (room) => {
          setOnlineRoom(room);
          setOnlineError(null);
        },
        onLatency: (ms) => setOnlineLatencyMs(ms),
        onError: (msg) => setOnlineError(msg),
        onMatchSnapshot: (snap) => {
          engineRef.current?.applyOnlineSnapshot(snap);
        },
        onMatchEvents: (events) => {
          engineRef.current?.applyOnlineEvents(events);
        },
      });
      onlineClientRef.current = onlineClient;
      onlineClient.connect();
    }

    return () => {
      onlineClient?.destroy();
      onlineClientRef.current = null;
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Transition engine into/out of online match playback when room status changes
  useEffect(() => {
    const engine = engineRef.current;
    const client = onlineClientRef.current;
    if (!engine || !client) return;

    if (onlineRoom?.status === 'IN_MATCH') {
      if (!activeOnlineMatchRef.current) {
        activeOnlineMatchRef.current = true;
        setSummary(null);
        setSubmissionState('idle');
        setSubmissionMessage(null);
        engine.startOnlineMatch(
          onlineModeToGameMode(onlineRoom.mode),
          onlineRoom.pvpThemeIndex,
          (payload) => client.sendInput(payload),
          (idx) => client.sendDraftPick(idx),
        );
      }
    } else if (activeOnlineMatchRef.current) {
      activeOnlineMatchRef.current = false;
      setSummary(null);
      engine.stopOnlineMatch();
    }
  }, [onlineRoom?.status, onlineRoom?.mode, onlineRoom?.pvpThemeIndex]);

  // Periodically refresh open public rooms while browsing Online tab
  useEffect(() => {
    if (menuTab !== 'online' || onlineRoom || gameState !== 'TITLE_MENU') return;
    void refreshPublicRooms();
    const timer = setInterval(() => {
      void refreshPublicRooms();
    }, 5000);
    return () => clearInterval(timer);
  }, [menuTab, onlineRoom, gameState, refreshPublicRooms]);

  useEffect(() => {
    setBossCompendium(loadBossCompendium());
  }, [hud.unlockedBossCount, gameState]);

  // Support deep link ?mode=mega_sonic|vampire_survivors|vectormon & ?autostart=1
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get('mode');
    if (modeParam === 'mega_sonic' || modeParam === 'vampire_survivors' || modeParam === 'vectormon') {
      setMenuTab(modeParam);
    }
    if (params.get('autostart') === '1' && modeParam === 'mega_sonic') {
      setMegaSonicActive(true);
    }
    if (params.get('autostart') === '1' && modeParam === 'vectormon') {
      setVectormonActive(true);
    }
  }, []);

  // Mirror outer game state onto body.dataset.state when SideScrollShell/Vectormon isn't overriding it
  useEffect(() => {
    if (megaSonicActive || vectormonActive) return;
    if (gameState === 'TITLE_MENU') {
      document.body.dataset.state = menuTab === 'vampire_survivors' ? 'playing' : 'title';
    } else if (gameState === 'PAUSED') {
      document.body.dataset.state = 'paused';
    } else if (gameState === 'GAME_OVER') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [gameState, menuTab, megaSonicActive, vectormonActive]);

  useEffect(() => {
    if (gameState !== 'TITLE_MENU') return;
    const isLocalMulti = menuTab === 'coop' || menuTab === 'pvp';
    const isTwoOnline = menuTab === 'online';
    const previewCount = (isLocalMulti ? localPlayerCount : isTwoOnline ? 2 : 1) as PlayerSlot;
    const previewTheme =
      menuTab === 'pvp'
        ? pvpThemeIndex
        : menuTab === 'online'
          ? (onlineRoom?.pvpThemeIndex ?? (onlineMode === 'online_pvp' ? pvpThemeIndex : 0))
          : 0;
    const previewP1 = onlineRoom?.players[0]?.color ?? playerColors[0];
    const previewP2 = onlineRoom?.players[1]?.color ?? playerColors[1];
    const previewColors = isTwoOnline
      ? [previewP1, previewP2, playerColors[2], playerColors[3]]
      : [...playerColors];

    const activeThemedHeroId = isThemedUniverseMode(menuTab)
      ? getUniverseHero(menuTab, themedHeroSelections[menuTab]).id
      : undefined;
    const isBroomAvatarSelected =
      getBossCatalogEntry(bossCompendium.selectedAvatarBossId)?.weaponLock === 'broom_umbrella_only';
    const previewMelees: MeleeWeaponId[] = isBroomAvatarSelected
      ? ['umbrella', ...playerMeleeWeapons.slice(1)]
      : playerMeleeWeapons;

    engineRef.current?.setPreviewAppearance(
      previewP1,
      previewP2,
      isLocalMulti || isTwoOnline,
      previewTheme,
      previewColors,
      previewCount,
      previewMelees,
      playerRangedWeapons,
      menuTab === 'south_park' ? southParkBoy : undefined,
      menuTab === 'south_park' ? southParkMelee : undefined,
      menuTab === 'south_park' ? southParkRanged : undefined,
      bossCompendium.selectedAvatarBossId,
      isThemedUniverseMode(menuTab)
        ? { mode: menuTab, heroId: activeThemedHeroId }
        : null,
    );
    engineRef.current?.setMenuMusicMode(menuTab);
  }, [
    gameState,
    menuTab,
    localPlayerCount,
    playerColors,
    playerMeleeWeapons,
    playerRangedWeapons,
    pvpThemeIndex,
    southParkBoy,
    southParkMelee,
    southParkRanged,
    themedHeroSelections,
    bossCompendium.selectedAvatarBossId,
    musicPreference,
    onlineMode,
    onlineRoom,
  ]);

  const persistCallsign = (name: string) => {
    setOnlineNickname(name);
    try {
      localStorage.setItem('strikevector_callsign', name);
    } catch {
      // ignore storage errors
    }
  };

  const handleUpdateMmtm = (next: MmtmSettings) => {
    saveMmtmSettings(next);
    setMmtmSettings(next);
    if (!next.dynamicMode) {
      setEffectiveMmtmMode(next.mode);
    }
    engineRef.current?.setMmtmVisualState(
      next.enabled && !records.reducedFlashing,
      next.dynamicMode ? effectiveMmtmMode : next.mode,
      next.overlayOpacity,
    );
  };

  const handleToggleMmtm = () => {
    handleUpdateMmtm({ ...mmtmSettings, enabled: !mmtmSettings.enabled });
  };

  const handleToggleMmtmDynamic = () => {
    const nextDynamic = !mmtmSettings.dynamicMode;
    handleUpdateMmtm({
      ...mmtmSettings,
      dynamicMode: nextDynamic,
      enabled: nextDynamic ? true : mmtmSettings.enabled,
    });
  };

  const handleResetMmtm = () => {
    const next = { ...DEFAULT_MMTM_SETTINGS, enabled: mmtmSettings.enabled };
    saveMmtmSettings(next);
    setMmtmSettings(next);
    setEffectiveMmtmMode(next.mode);
    engineRef.current?.setMmtmVisualState(
      next.enabled && !records.reducedFlashing,
      next.mode,
      next.overlayOpacity,
    );
  };

  const handleToggleReducedFlashing = () => {
    const next = !records.reducedFlashing;
    const updated = setReducedFlashingPreference(next);
    setRecords(updated);
    engineRef.current?.setReducedFlashing(next);
    const activeMode = mmtmSettings.dynamicMode ? effectiveMmtmMode : mmtmSettings.mode;
    engineRef.current?.setMmtmVisualState(
      mmtmSettings.enabled && !next,
      activeMode,
      mmtmSettings.overlayOpacity,
    );
  };

  const handleSelectDifficulty = (id: DifficultyId) => {
    setDifficulty(id);
    setRecords(setDifficultyPreference(id));
    engineRef.current?.setDifficulty(id);
  };

  const handleUpdateDarkSoulsControls = (next: DarkSoulsControlsConfig) => {
    setDarkSoulsControls(next);
    setRecords(setDarkSoulsControlsPreference(next));
    engineRef.current?.setDarkSoulsControls(next);
  };

  const handleUpdateMenuTheme = (next: MenuThemeConfig) => {
    setMenuTheme(next);
    saveMenuTheme(next);
  };

  const handleSelectPlayerColor = (slotIndex: number, id: FighterColorId) => {
    setPlayerColors((prev) => {
      const next: [FighterColorId, FighterColorId, FighterColorId, FighterColorId] = [...prev] as [
        FighterColorId,
        FighterColorId,
        FighterColorId,
        FighterColorId,
      ];
      const existingOwner = next.findIndex((c, idx) => idx !== slotIndex && c === id);
      if (existingOwner !== -1) {
        next[existingOwner] = next[slotIndex];
      }
      next[slotIndex] = id;
      setRecords(setFighterColorsPreference(next[0], next[1], next));
      return next;
    });
  };

  const handleSelectPlayerInput = (slotIndex: number, source: InputSourceId) => {
    setPlayerInputs((prev) => {
      const next: [InputSourceId, InputSourceId, InputSourceId, InputSourceId] = [...prev] as [
        InputSourceId,
        InputSourceId,
        InputSourceId,
        InputSourceId,
      ];
      if (source !== 'auto') {
        const conflict = next.findIndex((s, i) => i !== slotIndex && s === source);
        if (conflict !== -1) {
          next[conflict] = next[slotIndex];
        }
      }
      next[slotIndex] = source;
      setRecords(setPlayerInputsPreference(next));
      return next;
    });
  };

  const handleSelectPlayerMelee = (slotIndex: number, weaponId: MeleeWeaponId) => {
    setPlayerMeleeWeapons((prev) => {
      const next: [MeleeWeaponId, MeleeWeaponId, MeleeWeaponId, MeleeWeaponId] = [...prev] as [
        MeleeWeaponId,
        MeleeWeaponId,
        MeleeWeaponId,
        MeleeWeaponId,
      ];
      next[slotIndex] = weaponId;
      setRecords(setPlayerWeaponsPreference(next, playerRangedWeapons));
      return next;
    });
  };

  const handleSelectPlayerRanged = (slotIndex: number, weaponId: RangedWeaponId) => {
    setPlayerRangedWeapons((prev) => {
      const next: [RangedWeaponId, RangedWeaponId, RangedWeaponId, RangedWeaponId] = [...prev] as [
        RangedWeaponId,
        RangedWeaponId,
        RangedWeaponId,
        RangedWeaponId,
      ];
      next[slotIndex] = weaponId;
      setRecords(setPlayerWeaponsPreference(playerMeleeWeapons, next));
      return next;
    });
  };

  const handleSelectSouthParkBoy = (boyId: SouthParkBoyId) => {
    setSouthParkBoy(boyId);
    let nextRecords = setSouthParkBoyPreference(boyId);
    if (southParkAutoLoadout) {
      const sig = SOUTH_PARK_BOY_SIGNATURE_LOADOUTS[boyId];
      setSouthParkMelee(sig.melee);
      setSouthParkRanged(sig.ranged);
      nextRecords = setSouthParkWeaponsPreference(sig.melee, sig.ranged);
    }
    setRecords(nextRecords);
  };

  const handleSelectSouthParkMelee = (weaponId: SouthParkMeleeId) => {
    setSouthParkMelee(weaponId);
    setRecords(setSouthParkWeaponsPreference(weaponId, southParkRanged));
  };

  const handleSelectSouthParkRanged = (weaponId: SouthParkRangedId) => {
    setSouthParkRanged(weaponId);
    setRecords(setSouthParkWeaponsPreference(southParkMelee, weaponId));
  };

  const handleToggleSouthParkAutoLoadout = () => {
    const next = !southParkAutoLoadout;
    setSouthParkAutoLoadout(next);
    let nextRecords = setSouthParkAutoLoadoutPreference(next);
    if (next) {
      const sig = SOUTH_PARK_BOY_SIGNATURE_LOADOUTS[southParkBoy];
      setSouthParkMelee(sig.melee);
      setSouthParkRanged(sig.ranged);
      nextRecords = setSouthParkWeaponsPreference(sig.melee, sig.ranged);
    }
    setRecords(nextRecords);
  };

  const handleSelectThemedHero = (universeId: ThemedUniverseId, heroId: string) => {
    setThemedHeroSelections((prev) => ({ ...prev, [universeId]: heroId }));
    setRecords(setThemedHeroPreference(universeId, heroId));
    const hero = getUniverseHero(universeId, heroId);
    if (hero.melee) {
      handleSelectPlayerMelee(0, hero.melee);
    }
    if (hero.ranged) {
      handleSelectPlayerRanged(0, hero.ranged);
    }
  };

  const handleSelectMegaSonicHero = (heroId: MegaSonicHeroId) => {
    setMegaSonicHero(heroId);
    setRecords(setMegaSonicHeroPreference(heroId));
  };

  const handleOpenMusicJukebox = () => {
    engineRef.current?.audio.unlock();
    setMusicJukeboxOpen(true);
  };

  const handleNextMusicTrack = () => {
    engineRef.current?.audio.unlock();
    const onMainMenu =
      gameState === 'TITLE_MENU' &&
      menuTab !== 'vampire_survivors' &&
      !megaSonicActive &&
      !vectormonActive;
    if (onMainMenu) {
      engineRef.current?.skipCatalogTrack(1, true);
      return;
    }
    const usesArcadeMp3 =
      !isNonStandardMenuTab &&
      musicPreference === 'arcade' &&
      hud.mode !== 'dark_souls' &&
      hud.mode !== 'south_park' &&
      !isThemedUniverseMode(hud.mode);
    if (usesArcadeMp3 || vectormonActive || megaSonicActive || menuTab === 'vampire_survivors') {
      engineRef.current?.nextMusicTrack();
      return;
    }
    const nextIdx = musicTrackIndex + 1;
    setMusicTrackIndex(nextIdx);
    setRecords(setMusicTrackIndexPreference(nextIdx));
    engineRef.current?.setMusicTrackIndex(nextIdx);
  };

  const handleStartSelectedMode = () => {
    if (menuTab === 'vampire_survivors') return;
    if (menuTab === 'mega_sonic') {
      engineRef.current?.audio.unlock();
      setMegaSonicActive(true);
      return;
    }
    if (menuTab === 'vectormon') {
      engineRef.current?.audio.unlock();
      setVectormonActive(true);
      return;
    }
    let mode: GameMode = 'survival';
    let themedHeroId: string | undefined;
    if (menuTab === 'story') mode = 'story';
    else if (menuTab === 'roguelike') mode = 'roguelike';
    else if (menuTab === 'dark_souls') mode = 'dark_souls';
    else if (menuTab === 'south_park') mode = 'south_park';
    else if (isThemedUniverseMode(menuTab)) {
      mode = menuTab;
      themedHeroId = getUniverseHero(menuTab, themedHeroSelections[menuTab]).id;
    } else if (menuTab === 'coop') mode = coopSubMode;
    else if (menuTab === 'pvp') mode = 'pvp';

    const isMulti = menuTab === 'coop' || menuTab === 'pvp';
    const playerCount = isMulti ? localPlayerCount : 1;
    const isBroomAvatarSelected =
      getBossCatalogEntry(bossCompendium.selectedAvatarBossId)?.weaponLock === 'broom_umbrella_only';
    const startMelees: MeleeWeaponId[] = isBroomAvatarSelected
      ? ['umbrella', ...playerMeleeWeapons.slice(1)]
      : [...playerMeleeWeapons];

    setSummary(null);
    setDisplayScore(0);
    engineRef.current?.startRun({
      mode,
      playerCount,
      p1Color: playerColors[0],
      p2Color: playerColors[1],
      playerColors: [...playerColors],
      playerInputs: [...playerInputs],
      playerMeleeWeapons: startMelees,
      playerRangedWeapons: [...playerRangedWeapons],
      pvpRoundsToWin,
      pvpThemeIndex,
      difficulty,
      darkSoulsControls,
      southParkBoy,
      southParkMelee,
      southParkRanged,
      themedUniverseHeroId: themedHeroId,
      bossAvatarId: bossCompendium.selectedAvatarBossId,
      musicPreference,
      musicTrackIndex,
    });
  };

  const handleSelectBossAvatar = (bossId: string | null) => {
    const next = setSelectedBossAvatar(bossId);
    setBossCompendium(next);
  };

  const handleCreateOnlineRoom = () => {
    setOnlineError(null);
    engineRef.current?.audio.unlock();
    onlineClientRef.current?.createRoom({
      mode: onlineMode,
      nickname: onlineNickname.trim() || 'VectorFighter',
      color: p1Color,
      pvpRoundsToWin,
      pvpThemeIndex,
      isPublic: onlineIsPublic,
    });
  };

  const handleJoinOnlineRoom = (code: string) => {
    const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) {
      setOnlineError('Enter a 6-character room code to join.');
      return;
    }
    setOnlineError(null);
    engineRef.current?.audio.unlock();
    onlineClientRef.current?.joinRoom(
      clean,
      onlineNickname.trim() || 'VectorFighter',
      p1Color,
    );
  };

  const handleLeaveOnlineRoom = () => {
    onlineClientRef.current?.leaveRoom();
    setOnlineRoom(null);
    if (activeOnlineMatchRef.current) {
      activeOnlineMatchRef.current = false;
      setSummary(null);
      engineRef.current?.stopOnlineMatch();
    }
  };

  const handleCopyRoomCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handlePlayAgain = () => {
    if (isOnlineSession) {
      setSummary(null);
      onlineClientRef.current?.rematch();
      return;
    }
    setSummary(null);
    engineRef.current?.restartLastRun();
  };

  const handleToggleMute = () => {
    const nextMuted = !records.muted;
    const updated = setMutedPreference(nextMuted);
    setRecords(updated);
    engineRef.current?.setMuted(nextMuted);
    if (!nextMuted) {
      engineRef.current?.audio.unlock();
    }
  };

  const handleTogglePause = () => {
    engineRef.current?.togglePause();
  };

  const handleReturnTitle = () => {
    if (isOnlineSession) {
      handleLeaveOnlineRoom();
      return;
    }
    setSummary(null);
    setSubmissionState('idle');
    setSubmissionMessage(null);
    setLastLocalRunId(null);
    setRecords(loadRecords());
    setDailyState(loadDailyChallengesState());
    engineRef.current?.returnToTitle();
  };

  const categoryForMode = (mode?: GameMode): LeaderboardTabId => {
    if (mode === 'story' || mode === 'coop_story') return 'story_stage';
    if (mode === 'roguelike' || mode === 'coop_roguelike') return 'roguelike_stage';
    if (mode === 'mega_sonic') return 'mega_sonic';
    if (mode === 'vampire_survivors') return 'vampire_survivors';
    return 'survival_time';
  };

  const handleOpenLeaderboards = (category?: LeaderboardTabId) => {
    setLocalRuns(loadLocalRuns());
    setRecords(loadRecords());
    const targetCategory =
      category ??
      (menuTab === 'story'
        ? 'story_stage'
        : menuTab === 'roguelike'
          ? 'roguelike_stage'
          : menuTab === 'mega_sonic'
            ? 'mega_sonic'
            : menuTab === 'vampire_survivors'
              ? 'vampire_survivors'
              : menuTab === 'coop'
                ? categoryForMode(coopSubMode)
                : menuTab === 'online'
                  ? categoryForMode(onlineModeToGameMode(onlineMode))
                  : 'survival_time');
    setLeaderboardCategory(targetCategory);
    setLeaderboardOpen(true);
  };

  const handleSignIn = async (
    submitAfterSummary?: RunSummary | null,
    localId?: string | null,
  ) => {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
      const synced = await fetchProfile();
      setProfile(synced);
      if (
        submitAfterSummary &&
        submitAfterSummary.mode !== 'pvp' &&
        !isLocalOnlyMode(submitAfterSummary.mode)
      ) {
        await handleSubmitRun(submitAfterSummary, localId);
      }
    } catch {
      // Popup closed or cancelled by user
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await logOut();
      setProfile(null);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleConfirmShutdown = async () => {
    if (shuttingDown) return;
    setShuttingDown(true);
    setThemeModalOpen(false);
    setLeaderboardOpen(false);

    saveMenuTheme(menuTheme);
    saveMmtmSettings(mmtmSettings);

    if (onlineClientRef.current) {
      try {
        onlineClientRef.current.leaveRoom();
      } catch {
        // Ignore leave errors on shutdown
      }
      onlineClientRef.current.destroy();
      onlineClientRef.current = null;
    }
    setOnlineRoom(null);
    activeOnlineMatchRef.current = false;

    if (engineRef.current) {
      engineRef.current.destroy();
      engineRef.current = null;
    }

    const result = await requestServerShutdown();
    setShutdownConfirmOpen(false);
    setShuttingDown(false);
    setShutdownComplete({
      serverStopped: result.serverStopped,
      detail: result.message,
    });
  };

  const isOnlineSession = onlineRoom?.status === 'IN_MATCH';
  const myOnlineMember = onlineRoom?.players.find((m) => m.clientId === onlineClientId) ?? null;
  const partnerOnlineMember =
    onlineRoom?.players.find((m) => m.clientId !== onlineClientId) ?? null;
  const isOnlineHost = Boolean(onlineRoom && onlineRoom.hostClientId === onlineClientId);

  const isMultiPlayerHud = hud.players.length > 1;
  const isCompactHud = hud.players.length >= 3;
  const isPvpHud = hud.mode === 'pvp';
  const isDarkSoulsHud = hud.mode === 'dark_souls';
  const isSouthParkHud = hud.mode === 'south_park';
  const isThemedUniverseHud = isThemedUniverseMode(hud.mode);
  const activeHudUniverse = isThemedUniverseMode(hud.mode) ? THEMED_UNIVERSES[hud.mode] : null;
  const isRoguelikeHud = hud.mode === 'roguelike' || hud.mode === 'coop_roguelike';
  const isReducedFlashing = records.reducedFlashing;
  const suppressMmtmForSouthPark =
    gameState === 'TITLE_MENU' ? menuTab === 'south_park' : isSouthParkHud;
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const pendingCount = localRuns.filter(
    (r) => !r.synced && !isLocalOnlyMode(r.mode),
  ).length;
  const unclaimedDailyCount = getUnclaimedDailyRewardCount(dailyState);
  const unlockedBossCount = Math.max(
    getUnlockedBossCount(bossCompendium),
    hud.unlockedBossCount ?? 0,
  );
  const unlockedAvatarCount = Math.max(unlockedBossCount, getUnlockedAvatarCount(bossCompendium));
  const totalBossKills = getTotalBossKillCount(bossCompendium);
  const selectedBossEntry = getBossCatalogEntry(bossCompendium.selectedAvatarBossId);
  const isBroomAvatarEquipped = selectedBossEntry?.weaponLock === 'broom_umbrella_only';
  const effectiveMenuTheme = getEffectiveMenuTheme(menuTab, menuTheme);
  const activeMenuUniverse = isThemedUniverseMode(menuTab) ? THEMED_UNIVERSES[menuTab] : null;
  const isNonStandardMenuTab =
    menuTab === 'dark_souls' ||
    menuTab === 'south_park' ||
    menuTab === 'vampire_survivors' ||
    menuTab === 'mega_sonic' ||
    isThemedUniverseMode(menuTab);
  const selectedThemedHero = activeMenuUniverse
    ? getUniverseHero(activeMenuUniverse.id, themedHeroSelections[activeMenuUniverse.id])
    : null;
  const effectiveMmtmSettings =
    isReducedFlashing || suppressMmtmForSouthPark
      ? { ...mmtmSettings, enabled: false }
      : mmtmSettings;
  const difficultyLabel = getDifficultyConfig(hud.difficulty ?? difficulty).label;
  const flaskKeyShort =
    darkSoulsControls.flaskKey === 'KeyQ'
      ? 'Q'
      : darkSoulsControls.flaskKey === 'KeyR'
        ? 'R'
        : 'U';

  return (
    <div
      className={`relative w-screen h-screen overflow-hidden bg-[#07090f] text-slate-100 ${
        isReducedFlashing ? 'brightness-90 saturate-75' : ''
      }`}
    >
      {!shutdownComplete && (
        <MmtmBackground
          settings={effectiveMmtmSettings}
          audio={engineRef.current?.audio ?? null}
          stageAccentHex={hud.stageAccentHex ?? '#38bdf8'}
          stageBgHex={hud.stageBgHex ?? '#0b0d12'}
          onCanvasReady={(canvas) => {
            mmtmCanvasRef.current = canvas;
            engineRef.current?.setMmtmCanvas(canvas);
          }}
          onEffectiveModeChange={setEffectiveMmtmMode}
        />
      )}

      <div ref={canvasHostRef} className="relative z-10 w-full h-full" />

      {/* Active Gameplay HUD — Wide & Evenly Distributed Arcade Header */}
      {!shutdownComplete && gameState !== 'TITLE_MENU' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 md:p-5">
          <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1.1fr_1.15fr] items-start gap-3.5 w-full">
            {/* Left Column: P1 & P3 Vital Cards */}
            <div className="flex flex-col gap-2">
              {hud.players[0] && (
                <PlayerVitalCard
                  player={hud.players[0]}
                  isPvp={isPvpHud}
                  isRoguelike={isRoguelikeHud}
                  isDarkSouls={isDarkSoulsHud}
                  isOnline={isOnlineSession}
                  isMultiPlayer={isMultiPlayerHud}
                  compact={isCompactHud}
                  roundsToWin={hud.pvpRoundsToWin}
                />
              )}
              {hud.players[2] && (
                <PlayerVitalCard
                  player={hud.players[2]}
                  isPvp={isPvpHud}
                  isRoguelike={isRoguelikeHud}
                  isDarkSouls={isDarkSoulsHud}
                  isOnline={isOnlineSession}
                  isMultiPlayer={isMultiPlayerHud}
                  compact={isCompactHud}
                  roundsToWin={hud.pvpRoundsToWin}
                />
              )}
            </div>

            {/* Center Wide Scoreboard & Stage Marquee */}
            <div className="flex flex-col items-center gap-2 w-full">
              <div
                className="w-full bg-[#0b0f18]/86 backdrop-blur-md border-2 rounded-xl px-4 py-2.5 shadow-2xl transition-all duration-150"
                style={{
                  borderColor:
                    scoreFlash && !isReducedFlashing
                      ? '#facc15'
                      : (hud.jackpotMeter ?? 0) >= 80 && !isReducedFlashing && !isDarkSoulsHud
                        ? '#f59e0b'
                        : 'rgba(51, 65, 85, 0.9)',
                  boxShadow:
                    scoreFlash && !isReducedFlashing
                      ? '0 0 28px rgba(250, 204, 21, 0.35)'
                      : `0 0 24px ${(hud.stageAccentHex ?? '#38bdf8')}1f`,
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold tracking-wide text-slate-300 border-b border-slate-800/90 pb-1.5">
                  <span className="text-white font-display text-sm tracking-wide">
                    {isPvpHud
                      ? `${isOnlineSession ? 'Online' : hud.players.length > 2 ? `${hud.players.length}P ` : 'Local'} PvP · Round ${hud.pvpRound} (First to ${hud.pvpRoundsToWin})`
                      : isDarkSoulsHud
                        ? `Dark Souls · Floor ${hud.waveOrStage}/${hud.darkSoulsMaxFloors ?? 30}`
                        : isSouthParkHud
                          ? `South Park · Episode ${hud.waveOrStage}`
                          : activeHudUniverse
                            ? `${activeHudUniverse.shortLabel} · Stage ${hud.waveOrStage}`
                            : isRoguelikeHud
                              ? `${isOnlineSession ? 'Online Co-Op ' : isMultiPlayerHud ? `${hud.players.length}P Co-Op ` : ''}Roguelike · Stage ${hud.waveOrStage}`
                              : hud.mode === 'survival' || hud.mode === 'coop_survival'
                                ? `${isOnlineSession ? 'Online Co-Op ' : isMultiPlayerHud ? `${hud.players.length}P Co-Op ` : ''}Survival · Wave ${hud.waveOrStage}`
                                : `${isOnlineSession ? 'Online Co-Op ' : isMultiPlayerHud ? `${hud.players.length}P Co-Op ` : ''}Story · Stage ${hud.waveOrStage}`}
                    {!isPvpHud && (
                      <span className="ml-2 text-xs font-sans font-semibold text-amber-300">
                        · {difficultyLabel}
                        {(hud.threatTier ?? 0) > 0 ? ` · Threat +${hud.threatTier}` : ''}
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-2.5">
                    <span
                      className="font-semibold"
                      style={{ color: hud.stageAccentHex ?? '#38bdf8' }}
                    >
                      {hud.stageTitle}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="font-mono-num text-sm text-sky-300 font-bold">
                      {formatTime(hud.elapsedSeconds)}
                    </span>
                    {isOnlineSession && onlineLatencyMs !== null && (
                      <>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="font-mono-num text-emerald-400">
                          {onlineLatencyMs}ms
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {!isPvpHud && (
                  <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-3 items-center text-center">
                    <div className="bg-slate-950/75 border border-slate-800/90 rounded-lg px-2.5 py-1.5">
                      <div className="text-[10px] uppercase tracking-widest text-slate-400 flex items-center justify-center gap-1.5">
                        <span>Score</span>
                        <span className="font-mono-num text-amber-300 font-bold">
                          x{(hud.scoreMultiplier ?? 1).toFixed(2)}
                        </span>
                      </div>
                      <div
                        className={`font-display text-2xl md:text-3xl font-black font-mono-num leading-tight transition-transform duration-100 ${
                          scoreFlash ? 'text-amber-300 scale-105' : 'text-white'
                        }`}
                      >
                        {displayScore.toLocaleString()}
                      </div>
                    </div>

                    <div className="bg-slate-950/75 border border-slate-800/90 rounded-lg px-2.5 py-1.5">
                      <div className="text-[10px] uppercase tracking-widest text-slate-400">
                        Combo Chain
                      </div>
                      <div
                        className={`font-display text-2xl md:text-3xl font-black font-mono-num leading-tight ${
                          hud.combo >= 15
                            ? 'text-amber-300'
                            : hud.combo >= 5
                              ? 'text-sky-300'
                              : 'text-slate-200'
                        }`}
                      >
                        {hud.combo}x
                      </div>
                      <div className="mt-1 h-1 w-full bg-slate-900 rounded-sm overflow-hidden">
                        <div
                          className="h-full bg-amber-400 transition-[width] duration-75"
                          style={{ width: `${hud.comboTimerRatio * 100}%` }}
                        />
                      </div>
                    </div>

                    <div className="bg-slate-950/75 border border-slate-800/90 rounded-lg px-2.5 py-1.5">
                      <div className="text-[10px] uppercase tracking-widest text-slate-400">
                        Kills · Foes
                      </div>
                      <div className="font-display text-xl md:text-2xl font-black font-mono-num text-emerald-300 leading-tight">
                        {hud.kills}
                        <span className="text-slate-500 mx-1 text-base">/</span>
                        <span className="text-rose-300 text-lg">{hud.enemiesRemaining}</span>
                      </div>
                    </div>

                    {isDarkSoulsHud ? (
                      <div className="bg-slate-950/75 border border-slate-800/90 rounded-lg px-2.5 py-1.5">
                        <div className="flex items-center justify-between text-[10px] uppercase tracking-widest">
                          <span className="text-rose-300 font-bold">Estus</span>
                          <span className="font-mono-num text-amber-300 font-bold">
                            {hud.players[0]?.flaskCharges ?? 0}/{hud.players[0]?.maxFlaskCharges ?? 3}
                          </span>
                        </div>
                        <div className="font-display text-lg font-black font-mono-num text-amber-200 leading-tight mt-0.5">
                          {(hud.players[0]?.souls ?? 0).toLocaleString()} Souls
                        </div>
                      </div>
                    ) : (
                      <div className="bg-slate-950/75 border border-slate-800/90 rounded-lg px-2.5 py-1.5">
                        <div className="flex items-center justify-between text-[10px] uppercase tracking-widest">
                          <span
                            className={
                              (hud.jackpotMeter ?? 0) >= 80 && !isReducedFlashing
                                ? 'text-amber-300 font-bold animate-pulse'
                                : 'text-slate-400'
                            }
                          >
                            {(hud.jackpotMeter ?? 0) >= 80 ? 'Spin Ready!' : 'Jackpot'}
                          </span>
                          <span className="font-mono-num text-amber-300 font-bold">
                            {Math.round(hud.jackpotMeter ?? 0)}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-2.5 w-full bg-slate-900 rounded-sm overflow-hidden border border-slate-800">
                          <div
                            className="h-full transition-[width] duration-150"
                            style={{
                              width: `${Math.min(100, Math.max(0, hud.jackpotMeter ?? 0))}%`,
                              background:
                                'linear-gradient(90deg, #f59e0b 0%, #fde047 65%, #ffffff 100%)',
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {isRoguelikeHud && (
                  <div className="mt-2 pt-1.5 border-t border-slate-800/80">
                    <div className="flex items-center justify-between text-xs font-mono-num mb-1">
                      <span className="text-sky-300 font-bold">LEVEL {hud.level}</span>
                      <span className="text-slate-300">
                        {hud.xp} / {hud.xpToNext} XP
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-900 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-sky-400 transition-[width] duration-100"
                        style={{ width: `${xpPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {hud.boss && (
                <div
                  className="w-80 md:w-[460px] bg-[#0e1118]/92 backdrop-blur-sm border-2 rounded-lg px-4 py-2 shadow-2xl"
                  style={{
                    borderColor: hud.boss.isShielded ? '#38bdf8' : (hud.boss.accentHex ?? '#f43f5e'),
                    boxShadow: hud.boss.isShielded
                      ? '0 0 28px rgba(56, 189, 248, 0.45)'
                      : `0 0 24px ${(hud.boss.accentHex ?? '#f43f5e')}40`,
                  }}
                >
                  <div className="flex items-baseline justify-between gap-2 mb-1">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="font-display text-base font-bold tracking-wide uppercase block truncate"
                          style={{ color: hud.boss.accentHex ?? '#fda4af' }}
                        >
                          {hud.boss.name}
                        </span>
                        {hud.boss.isShielded && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/70 text-[10px] font-bold uppercase tracking-wider text-sky-200 shrink-0">
                            <Shield className="w-3 h-3" />
                            <span>Shielded</span>
                          </span>
                        )}
                      </div>
                      {hud.boss.subtitle && (
                        <span className="text-[11px] text-slate-300 block truncate">
                          {hud.boss.subtitle}
                        </span>
                      )}
                    </div>
                    <span className="font-mono-num text-xs font-bold text-slate-100 shrink-0">
                      {hud.boss.hp} / {hud.boss.maxHp}
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-900 rounded-sm overflow-hidden">
                    <div
                      className="h-full transition-[width] duration-75"
                      style={{
                        width: `${Math.max(0, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100)}%`,
                        backgroundColor: hud.boss.accentHex ?? '#f43f5e',
                      }}
                    />
                  </div>
                  {hud.boss.isShielded && (hud.boss.shieldRatio ?? 0) > 0 && (
                    <div className="mt-1 h-1.5 w-full bg-slate-950 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-sky-400 transition-[width] duration-75"
                        style={{
                          width: `${Math.min(100, Math.max(0, (hud.boss.shieldRatio ?? 0) * 100))}%`,
                        }}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Column: P2/P4 Cards (or Enlarged Solo Peak Telemetry) + Quick Controls */}
            <div className="flex items-start justify-end gap-3">
              {isMultiPlayerHud && hud.players[1] ? (
                <div className="flex flex-col gap-2">
                  <PlayerVitalCard
                    player={hud.players[1]}
                    isPvp={isPvpHud}
                    isRoguelike={isRoguelikeHud}
                    isOnline={isOnlineSession}
                    isMultiPlayer={isMultiPlayerHud}
                    compact={isCompactHud}
                    roundsToWin={hud.pvpRoundsToWin}
                  />
                  {hud.players[3] && (
                    <PlayerVitalCard
                      player={hud.players[3]}
                      isPvp={isPvpHud}
                      isRoguelike={isRoguelikeHud}
                      isOnline={isOnlineSession}
                      isMultiPlayer={isMultiPlayerHud}
                      compact={isCompactHud}
                      roundsToWin={hud.pvpRoundsToWin}
                    />
                  )}
                </div>
              ) : (
                <div className="hidden sm:block w-64 md:w-[290px] bg-[#0e1118]/86 backdrop-blur-sm border border-slate-800/90 rounded-xl p-4 text-right shadow-xl">
                  <div className="text-xs uppercase tracking-wider font-semibold text-slate-400">
                    Run Peak &amp; Telemetry
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-end gap-2.5 font-mono-num">
                    <span className="text-sm text-slate-300">Max Combo</span>
                    <span className="font-display text-3xl font-black text-amber-300 leading-none">
                      {hud.maxCombo}x
                    </span>
                  </div>
                  <div className="mt-2.5 pt-2.5 border-t border-slate-800/80 grid grid-cols-2 gap-x-3 gap-y-1 text-sm text-slate-200 font-mono-num">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 text-xs">DMG</span>
                      <span className="font-bold">{hud.players[0]?.baseDamage ?? 12}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 text-xs">ARM</span>
                      <span className="font-bold">{hud.players[0]?.armorPct ?? 0}%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 text-xs">CRIT</span>
                      <span className="font-bold text-amber-300">{hud.players[0]?.critChancePct ?? 12}%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 text-xs">PERKS</span>
                      <span className="font-bold text-sky-300">{hud.players[0]?.perkCount ?? 0}</span>
                    </div>
                  </div>
                  {hud.players[0] && (
                    <div className="mt-2 text-xs text-sky-300/95 font-medium truncate">
                      {hud.players[0].isBroomOnly ? (
                        <>Astral Broom · Umbrella Moveset · Broom Only</>
                      ) : hud.players[0].southParkBoy ? (
                        <>
                          {SOUTH_PARK_BOYS[hud.players[0].southParkBoy].shortName} ·{' '}
                          {getSouthParkMeleeDef(hud.players[0].southParkMelee ?? 'sp_sword_truths').shortLabel} ·{' '}
                          {getSouthParkRangedDef(hud.players[0].southParkRanged ?? 'sp_boomstick').shortLabel}
                        </>
                      ) : hud.players[0].themedHeroName ? (
                        <>
                          {hud.players[0].themedHeroName} ·{' '}
                          {getMeleeWeaponDef(hud.players[0].meleeWeapon).shortLabel} ·{' '}
                          {getRangedWeaponDef(hud.players[0].rangedWeapon ?? 'dual_handguns').shortLabel}
                        </>
                      ) : (
                        <>
                          {getMeleeWeaponDef(hud.players[0].meleeWeapon).shortLabel} ·{' '}
                          {isDarkSoulsHud || !hud.players[0].rangedWeapon
                            ? 'Ranged Locked'
                            : getRangedWeaponDef(hud.players[0].rangedWeapon).shortLabel}
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="pointer-events-auto flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleTogglePause}
                  aria-label="Pause Game"
                  className="h-11 w-11 flex items-center justify-center rounded-xl bg-[#0e1118]/86 border border-slate-800 hover:border-slate-600 text-slate-200 hover:text-white transition-colors cursor-pointer"
                >
                  {gameState === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={records.muted ? 'Unmute Audio' : 'Mute Audio'}
                  className="h-11 w-11 flex items-center justify-center rounded-xl bg-[#0e1118]/86 border border-slate-800 hover:border-slate-600 text-slate-200 hover:text-white transition-colors cursor-pointer"
                >
                  {records.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                {!isSouthParkHud && (
                  <>
                    <button
                      type="button"
                      disabled={isReducedFlashing}
                      onClick={handleToggleMmtm}
                      title={
                        isReducedFlashing
                          ? 'Disabled while Reduced Flashing is active'
                          : mmtmSettings.enabled
                            ? 'Disable MMTM Background'
                            : 'Enable MMTM Background'
                      }
                      aria-label={mmtmSettings.enabled ? 'Disable MMTM Background' : 'Enable MMTM Background'}
                      className={`h-11 w-11 flex items-center justify-center rounded-xl border transition-colors ${
                        isReducedFlashing
                          ? 'bg-[#0e1118]/60 border-slate-800 text-slate-600 cursor-not-allowed'
                          : mmtmSettings.enabled
                            ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300 hover:bg-emerald-500/30 cursor-pointer'
                            : 'bg-[#0e1118]/86 border-slate-800 text-slate-400 hover:text-white hover:border-slate-600 cursor-pointer'
                      }`}
                    >
                      <Sparkles className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isReducedFlashing}
                      onClick={handleToggleMmtmDynamic}
                      title={
                        isReducedFlashing
                          ? 'Disabled while Reduced Flashing is active'
                          : mmtmSettings.enabled && mmtmSettings.dynamicMode
                            ? 'Dynamic MMTM Cycle Active (2.5m) — Click to disable'
                            : 'Enable Dynamic MMTM Cycle (rotates effects every 2.5m)'
                      }
                      aria-label="Toggle Dynamic MMTM Mode"
                      className={`h-11 w-11 flex items-center justify-center rounded-xl border transition-colors ${
                        isReducedFlashing
                          ? 'bg-[#0e1118]/60 border-slate-800 text-slate-600 cursor-not-allowed'
                          : mmtmSettings.enabled && mmtmSettings.dynamicMode
                            ? 'bg-sky-500/20 border-sky-400/70 text-sky-300 hover:bg-sky-500/30 cursor-pointer'
                            : 'bg-[#0e1118]/86 border-slate-800 text-slate-400 hover:text-white hover:border-slate-600 cursor-pointer'
                      }`}
                    >
                      <Shuffle className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-center">
            {isMultiPlayerHud && !isOnlineSession ? (
              <div className="bg-[#0e1118]/78 backdrop-blur-sm border border-slate-800/80 rounded-md px-4 py-1.5 text-xs text-slate-400 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                {hud.players.map((pl) => (
                  <span key={pl.slot}>
                    <strong style={{ color: pl.colorHex }}>P{pl.slot}:</strong>{' '}
                    {shortInputLabel(pl.inputSource)}
                  </span>
                ))}
                <span className="text-slate-700" aria-hidden="true">|</span>
                <span>
                  XInput: L-Stick Move · A Jump · X Light · Y Heavy · RB Shoot · B Dash · LB/LT Block ·{' '}
                  {hud.mode === 'south_park' ? 'RT City Surge' : 'RT Surge'}
                </span>
              </div>
            ) : isDarkSoulsHud ? (
              <div className="bg-[#0e1118]/85 backdrop-blur-sm border border-rose-900/60 rounded-md px-4 py-1.5 text-xs text-slate-300 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                <span className="text-rose-300 font-semibold">Dark Souls Controls</span>
                <span className="text-slate-700" aria-hidden="true">·</span>
                <span>Move: A/D or L-Stick</span>
                <span className="text-slate-700" aria-hidden="true">·</span>
                <span>Jump: W/Space/A</span>
                <span className="text-slate-700" aria-hidden="true">·</span>
                <span>Guard+Parry: S/LB</span>
                <span className="text-slate-700" aria-hidden="true">·</span>
                <span>
                  {darkSoulsControls.dodgeStyle === 'backstep_and_roll'
                    ? 'Backstep/Roll: Shift/B'
                    : 'Jump Back: Shift/B'}
                </span>
                <span className="text-slate-700" aria-hidden="true">·</span>
                <span>
                  {darkSoulsControls.scheme === 'souls_shoulder'
                    ? 'Light: J/RB · Heavy+Riposte: K/RT'
                    : 'Light: J/X · Heavy+Riposte: K/Y'}
                </span>
                <span className="text-slate-700" aria-hidden="true">·</span>
                <span className="text-amber-300 font-semibold">
                  Estus Flask: {flaskKeyShort}/{darkSoulsControls.scheme === 'souls_shoulder' ? 'X' : 'Y'}
                </span>
              </div>
            ) : (
              <div className="bg-[#0e1118]/78 backdrop-blur-sm border border-slate-800/80 rounded-md px-4 py-1.5 text-xs text-slate-400 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                {isOnlineSession && myOnlineMember && (
                  <>
                    <span className="font-semibold text-sky-300">
                      Controlling P{myOnlineMember.slot} ({myOnlineMember.nickname})
                    </span>
                    <span className="text-slate-700" aria-hidden="true">·</span>
                  </>
                )}
                <span>Move: A/D or L-Stick</span>
                <span className="text-slate-700" aria-hidden="true">·</span>
                <span>Jump: W/Space/A</span>
                <span className="text-slate-700" aria-hidden="true">·</span>
                <span>Block: S/LB/LT</span>
                <span className="text-slate-700" aria-hidden="true">·</span>
                <span>Dash: Shift/B</span>
                <span className="text-slate-700" aria-hidden="true">·</span>
                <span>Light: J/X</span>
                <span className="text-slate-700" aria-hidden="true">·</span>
                <span>Heavy: K/Y</span>
                <span className="text-slate-700" aria-hidden="true">·</span>
                <span>Shoot: F/U/KP4/RB</span>
                <span className="text-slate-700" aria-hidden="true">·</span>
                <span>
                  {hud.players[0]?.surgeLabel
                    ? `${hud.players[0].surgeLabel}: L/RT`
                    : hud.mode === 'south_park'
                      ? 'City Surge: L/RT'
                      : 'Surge: L/RT'}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full-Screen / Central Slot-Machine Celebration Overlay */}
      {!shutdownComplete && gameState !== 'TITLE_MENU' && (
        <ArcadeRewardOverlay
          reward={hud.activeReward ?? null}
          audio={engineRef.current?.audio ?? null}
          reducedFlashing={isReducedFlashing}
        />
      )}

      {/* Full Layout Swap for True 1:1 Vampire Survivors Mode */}
      {!shutdownComplete && gameState === 'TITLE_MENU' && menuTab === 'vampire_survivors' && (
        <VampireSurvivorsShell
          audio={engineRef.current?.audio ?? null}
          muted={records.muted}
          onToggleMute={handleToggleMute}
          musicTrackTitle={hud.musicTrackTitle}
          onNextTrack={handleNextMusicTrack}
          onBossCompendiumUpdated={() => setBossCompendium(loadBossCompendium())}
          onExitToStickfighter={() => {
            setRecords(loadRecords());
            setLocalRuns(loadLocalRuns());
            setBossCompendium(loadBossCompendium());
            setMenuTab('survival');
            engineRef.current?.setMenuMusicMode('survival');
          }}
        />
      )}

      {/* Full Side-Scroller Boss Rush Mode (Mega Man & Sonic) */}
      {!shutdownComplete && megaSonicActive && (
        <SideScrollShell
          heroId={megaSonicHero}
          difficulty={difficulty}
          startStage={megaSonicStartStage}
          audio={engineRef.current?.audio ?? null}
          muted={records.muted}
          onToggleMute={handleToggleMute}
          onNextTrack={handleNextMusicTrack}
          onBossCompendiumUpdated={() => setBossCompendium(loadBossCompendium())}
          onExitToMenu={() => {
            setMegaSonicActive(false);
            setRecords(loadRecords());
            setLocalRuns(loadLocalRuns());
            setBossCompendium(loadBossCompendium());
            engineRef.current?.setMenuMusicMode('mega_sonic');
          }}
        />
      )}

      {/* Full Handheld Color RPG Mode (Vectormon) */}
      {!shutdownComplete && vectormonActive && (
        <VectormonShell
          audio={engineRef.current?.audio ?? null}
          muted={records.muted}
          onToggleMute={handleToggleMute}
          onNextTrack={handleNextMusicTrack}
          onExitToMenu={() => {
            setVectormonActive(false);
            setRecords(loadRecords());
            engineRef.current?.setMenuMusicMode('vectormon');
          }}
        />
      )}

      {/* Title Screen & Character Select */}
      {!shutdownComplete && gameState === 'TITLE_MENU' && menuTab !== 'vampire_survivors' && !megaSonicActive && !vectormonActive && (
        <div
          data-sv-menu-overlay="true"
          className={`fixed inset-0 z-20 flex items-center justify-center p-4 md:p-6 overflow-y-auto ${
            mmtmSettings.enabled
              ? 'bg-[#07090f]/16'
              : 'bg-gradient-to-t from-[#0b0d12]/84 via-[#0b0d12]/50 to-[#0b0d12]/30'
          }`}
        >
          <div
            className="sv-menu-themed w-full max-w-5xl backdrop-blur-md border rounded-xl p-5 md:p-6 shadow-2xl my-auto transition-colors"
            style={
              {
                backgroundColor: hexToRgba(
                  effectiveMenuTheme.panelBg,
                  mmtmSettings.enabled && menuTab === 'mmtm'
                    ? Math.max(0.55, effectiveMenuTheme.panelOpacity - 0.1)
                    : effectiveMenuTheme.panelOpacity,
                ),
                borderColor: effectiveMenuTheme.borderColor,
                '--sv-panel-bg': effectiveMenuTheme.panelBg,
                '--sv-card-bg': effectiveMenuTheme.cardBg,
                '--sv-inset-bg': effectiveMenuTheme.insetBg,
                '--sv-border': effectiveMenuTheme.borderColor,
                '--sv-heading': effectiveMenuTheme.headingColor,
                '--sv-body': effectiveMenuTheme.bodyTextColor,
                '--sv-muted': effectiveMenuTheme.mutedTextColor,
                '--sv-accent': effectiveMenuTheme.primaryAccent,
                '--sv-cta-text': effectiveMenuTheme.primaryButtonText,
                '--sv-secondary': effectiveMenuTheme.secondaryAccent,
                '--sv-tab-active-bg': effectiveMenuTheme.activeTabBg,
                '--sv-tab-active-text': effectiveMenuTheme.activeTabText,
                '--sv-control-bg': effectiveMenuTheme.controlBg,
                '--sv-control-text': effectiveMenuTheme.controlText,
              } as CSSProperties
            }
          >
            <div className="border-b border-slate-800/90 pb-4 space-y-3.5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p
                    className="text-xs font-semibold tracking-wider uppercase"
                    style={{
                      color: activeMenuUniverse
                        ? activeMenuUniverse.menuStyle.accentHex
                        : menuTab === 'dark_souls'
                          ? '#fca5a5'
                          : menuTab === 'south_park'
                            ? '#fde047'
                            : '#38bdf8',
                    }}
                  >
                    {activeMenuUniverse
                      ? activeMenuUniverse.menuStyle.kickerLabel
                      : menuTab === 'dark_souls'
                        ? 'ABYSSAL SOULSLIKE GAUNTLET · 10 CHAPTER BOSSES'
                        : menuTab === 'south_park'
                          ? 'SOUTH PARK, COLORADO · CONSTRUCTION-PAPER BRAWL'
                          : menuTab === 'mega_sonic'
                            ? 'SIDE-SCROLLING PLATFORMER · 323 BOSS STAGES · SPEEDRUN EDITION'
                            : menuTab === 'vectormon'
                              ? 'FULL-COLOR HANDHELD RPG · 10 TOWNS · 323 BOSS VECTORMON'
                              : 'WebGL2 Procedural Vector Stick Fighter'}
                  </p>
                  <h1 className="font-display text-4xl md:text-5xl font-extrabold tracking-tight text-white mt-0.5 leading-none select-none cursor-default">
                    <button
                      type="button"
                      onClick={handleTitleSecretClick}
                      className="text-left bg-transparent border-0 p-0 text-inherit font-inherit tracking-inherit leading-inherit cursor-default select-none focus:outline-none"
                    >
                      {activeMenuUniverse
                        ? `STRIKEVECTOR · ${activeMenuUniverse.shortLabel.toUpperCase()}`
                        : menuTab === 'dark_souls'
                          ? 'STRIKEVECTOR · ABYSS'
                          : menuTab === 'south_park'
                            ? 'STRIKEVECTOR · SOUTH PARK'
                            : menuTab === 'mega_sonic'
                              ? 'STRIKEVECTOR · MEGA & SONIC'
                              : menuTab === 'vectormon'
                                ? 'STRIKEVECTOR · VECTORMON'
                                : 'STRIKEVECTOR'}
                    </button>
                  </h1>
                </div>
                {!IS_STATIC_ITCH && (
                  <button
                    type="button"
                    onClick={() => setShutdownConfirmOpen(true)}
                    aria-label="Exit and Shut Down"
                    title="Save preferences, stop renderer & audio, and shut down cleanly"
                    className="w-14 h-14 flex flex-col items-center justify-center gap-1 rounded-xl bg-slate-900 border border-slate-700 hover:!border-rose-400/80 hover:!text-rose-300 text-slate-200 transition-colors shrink-0 cursor-pointer"
                  >
                    <Power className="w-5 h-5" />
                    <span className="text-[10px] font-semibold tracking-wider uppercase leading-none">
                      Exit
                    </span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleReducedFlashing}
                  title="Accessibility: Disables upward particles, MMTM backdrop overlays, strobing bursts, and softens color intensity"
                  className={`h-10 px-3 flex items-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
                    isReducedFlashing
                      ? 'bg-amber-500/20 border-amber-400/70 text-amber-200 hover:bg-amber-500/30'
                      : 'bg-slate-900 border-slate-700 hover:border-slate-500 text-slate-300'
                  }`}
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>Flash: {isReducedFlashing ? 'Reduced' : 'Full'}</span>
                </button>
                <button
                  type="button"
                  disabled={isReducedFlashing}
                  onClick={handleToggleMmtm}
                  title={
                    isReducedFlashing
                      ? 'MMTM is disabled while Reduced Flashing is ON'
                      : 'Toggle MMTM diffused color backdrop'
                  }
                  className={`h-10 px-3.5 flex items-center gap-2 rounded-lg border text-xs font-semibold transition-colors shrink-0 whitespace-nowrap ${
                    isReducedFlashing
                      ? 'bg-slate-900/60 border-slate-800 text-slate-500 cursor-not-allowed'
                      : mmtmSettings.enabled
                        ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300 hover:bg-emerald-500/30 cursor-pointer'
                        : 'bg-slate-900 border-slate-700 hover:border-slate-500 text-slate-300 cursor-pointer'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>MMTM: {mmtmSettings.enabled && !isReducedFlashing ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  disabled={isReducedFlashing}
                  onClick={handleToggleMmtmDynamic}
                  title={
                    isReducedFlashing
                      ? 'Dynamic MMTM is disabled while Reduced Flashing is ON'
                      : 'Automatically cycle through MMTM visual effects every 2–3 minutes'
                  }
                  className={`h-10 px-3 flex items-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors shrink-0 whitespace-nowrap ${
                    isReducedFlashing
                      ? 'bg-slate-900/60 border-slate-800 text-slate-500 cursor-not-allowed'
                      : mmtmSettings.enabled && mmtmSettings.dynamicMode
                        ? 'bg-sky-500/20 border-sky-400/70 text-sky-300 hover:bg-sky-500/30 cursor-pointer'
                        : 'bg-slate-900 border-slate-700 hover:border-slate-500 text-slate-300 cursor-pointer'
                  }`}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>
                    Dynamic: {mmtmSettings.enabled && mmtmSettings.dynamicMode && !isReducedFlashing ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenLeaderboards()}
                  className="h-10 px-3.5 flex items-center gap-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-amber-400/70 text-xs font-semibold text-amber-300 transition-colors shrink-0 whitespace-nowrap cursor-pointer"
                >
                  <Trophy className="w-4 h-4" />
                  <span>
                    {IS_STATIC_ITCH
                      ? 'Records'
                      : `Leaderboards${pendingCount > 0 ? ` · ${pendingCount} Pending` : ''}`}
                  </span>
                </button>
                {!IS_STATIC_ITCH && (
                  authUser && profile ? (
                    <button
                      type="button"
                      onClick={() => handleOpenLeaderboards()}
                      className="h-10 px-3.5 flex items-center gap-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-sky-400/70 text-xs font-semibold text-sky-300 transition-colors shrink-0 whitespace-nowrap cursor-pointer"
                    >
                      <span>{profile.nickname}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void handleSignIn()}
                      className="h-10 px-3.5 flex items-center gap-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 transition-colors shrink-0 whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>{authBusy ? 'Signing In...' : 'Sign In'}</span>
                    </button>
                  )
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDailyState(loadDailyChallengesState());
                    setDailyModalOpen(true);
                  }}
                  title="Track daily challenges, claim Casino/Gacha Daily Points, and view past days"
                  className="h-10 px-3.5 flex items-center gap-2 rounded-lg bg-slate-900 border border-amber-500/50 hover:border-amber-400 text-xs font-semibold text-amber-200 transition-colors shrink-0 whitespace-nowrap cursor-pointer"
                >
                  <Calendar className="w-4 h-4 text-amber-300" />
                  <span>Daily ·</span>
                  <span className="font-mono-num text-amber-300 font-bold">
                    {dailyState.dailyPoints.toLocaleString()} PTS
                  </span>
                  {unclaimedDailyCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/70 text-[10px] font-mono-num text-emerald-200">
                      {unclaimedDailyCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleOpenMusicJukebox}
                  title={`Open Music Jukebox — Browse & play all ${ALL_MUSIC_CATALOG.length} tracks across ${MUSIC_BANK_META.length} game soundtracks`}
                  className={`h-10 px-3.5 flex items-center gap-2 rounded-lg border text-xs font-semibold transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
                    musicPreference === 'ironmouse'
                      ? 'bg-fuchsia-500/20 border-fuchsia-400/70 text-fuchsia-200 hover:bg-fuchsia-500/30'
                      : musicPreference === 'arcade_rock'
                        ? 'bg-amber-500/20 border-amber-400/70 text-amber-200 hover:bg-amber-500/30'
                        : musicPreference === 'all'
                          ? 'bg-sky-500/20 border-sky-400/70 text-sky-200 hover:bg-sky-500/30'
                          : 'bg-slate-900 border-slate-700 hover:border-slate-500 text-slate-200'
                  }`}
                >
                  <Music className="w-4 h-4" />
                  <span>
                    {musicPreference === 'all'
                      ? `Music · All (${ALL_MUSIC_CATALOG.length})`
                      : `Music: ${MUSIC_BANK_META_BY_ID[musicPreference]?.shortLabel ?? 'Arcade'}`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleNextMusicTrack}
                  title={
                    hud.musicTrackTitle
                      ? `Now Playing: ${hud.musicTrackTitle} — Click to skip through all ${ALL_MUSIC_CATALOG.length} game tracks`
                      : `Cycle through all ${ALL_MUSIC_CATALOG.length} game tracks`
                  }
                  className="h-10 px-3 flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-sky-400/70 text-xs font-semibold text-sky-200 transition-colors shrink-0 whitespace-nowrap cursor-pointer max-w-[230px]"
                >
                  <SkipForward className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{hud.musicTrackTitle ?? 'Next Track'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={records.muted ? 'Unmute Audio' : 'Mute Audio'}
                  className="h-10 px-3.5 flex items-center gap-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 transition-colors shrink-0 whitespace-nowrap cursor-pointer"
                >
                  {records.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  <span>{records.muted ? 'Muted' : 'Audio On'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.audio.unlock();
                    setBossGalleryModalOpen(true);
                  }}
                  title="Open Boss Gallery — Museum of defeated bosses, commissioned portraits, theme music, and catchphrases"
                  className={`h-10 px-3.5 flex items-center gap-2 rounded-lg border text-xs font-semibold transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
                    bossGalleryModalOpen
                      ? 'bg-amber-200/20 border-amber-200/60 text-amber-100'
                      : 'bg-slate-900 border-slate-700 hover:border-amber-200/60 text-amber-100/90'
                  }`}
                >
                  <Frame className="w-4 h-4 text-amber-200" />
                  <span>Gallery</span>
                </button>
                <button
                  type="button"
                  onClick={() => setThemeModalOpen(true)}
                  title="Customize core menu UI colors"
                  className={`h-10 px-3.5 flex items-center gap-2 rounded-lg border text-xs font-semibold transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
                    themeModalOpen
                      ? 'sv-tab-active'
                      : 'bg-slate-900 border-slate-700 hover:border-sky-400/70 text-slate-200'
                  }`}
                >
                  <Palette className="w-4 h-4" />
                  <span>Theme</span>
                </button>
              </div>
            </div>

            {/* Core Modes + Non-Standard / Themed Worlds Dropdown */}
            <div className="mt-4 flex flex-col lg:flex-row items-stretch gap-2">
              <div
                className={`flex-1 grid grid-cols-2 sm:grid-cols-3 gap-1.5 p-1 bg-slate-900/90 border border-slate-800 rounded-lg ${
                  IS_STATIC_ITCH ? 'lg:grid-cols-6' : 'lg:grid-cols-7'
                }`}
              >
                {(
                  [
                    { id: 'survival', label: 'Survival (1P)' },
                    { id: 'story', label: 'Story (1P)' },
                    { id: 'roguelike', label: 'Roguelike (1P)' },
                    { id: 'coop', label: 'Local Co-Op' },
                    { id: 'pvp', label: 'Local PvP' },
                    ...(!IS_STATIC_ITCH ? [{ id: 'online' as MenuTab, label: 'Online (2P)' }] : []),
                    { id: 'mmtm', label: 'MMTM Visuals' },
                  ] as { id: MenuTab; label: string }[]
                ).map((tab) => {
                  const active = menuTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMenuTab(tab.id)}
                      className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? tab.id === 'mmtm'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/60'
                            : 'sv-tab-active border'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Non-Standard & Themed Game Modes Dropdown */}
              <div className="relative lg:w-[320px] shrink-0 flex items-center">
                <Layers
                  className="w-4 h-4 absolute left-3 pointer-events-none"
                  style={{
                    color: isNonStandardMenuTab
                      ? (activeMenuUniverse?.menuStyle.accentHex ??
                          (menuTab === 'dark_souls' ? '#f87171' : '#facc15'))
                      : '#94a3b8',
                  }}
                />
                <select
                  aria-label="Themed and Special Game Modes"
                  value={isNonStandardMenuTab ? menuTab : ''}
                  onChange={(e) => {
                    const val = e.target.value as MenuTab | '';
                    if (val) setMenuTab(val);
                  }}
                  className={`w-full h-full min-h-[42px] pl-9 pr-8 rounded-lg border text-xs font-bold appearance-none cursor-pointer transition-colors ${
                    isNonStandardMenuTab
                      ? 'bg-slate-800 text-white border-amber-400/75'
                      : 'bg-slate-900/95 text-slate-200 border-slate-700 hover:border-slate-500'
                  }`}
                  style={{
                    borderColor: isNonStandardMenuTab
                      ? (activeMenuUniverse?.menuStyle.accentHex ??
                          (menuTab === 'dark_souls' ? '#ef4444' : '#38bdf8'))
                      : undefined,
                  }}
                >
                  <option value="" disabled>
                    Themed &amp; Special Modes ({NON_STANDARD_MODE_OPTIONS.length})...
                  </option>
                  {NON_STANDARD_MODE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id} className="bg-slate-950 text-slate-100">
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 pointer-events-none" />
              </div>
            </div>

            {menuTab === 'mmtm' ? (
              <MmtmControlsPanel
                settings={mmtmSettings}
                stageAccentHex={hud.stageAccentHex ?? '#38bdf8'}
                onChange={handleUpdateMmtm}
                onReset={handleResetMmtm}
              />
            ) : menuTab === 'online' ? (
              <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                {onlineRoom ? (
                  <>
                    <div className="md:col-span-5 space-y-4">
                      <div className="bg-slate-900/65 border border-slate-800 rounded-lg p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-xs font-medium text-slate-400">
                              Online Room Code
                            </span>
                            <div className="font-mono-num text-3xl font-extrabold tracking-widest text-sky-400 mt-0.5">
                              {onlineRoom.code}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCopyRoomCode(onlineRoom.code)}
                            className="h-9 px-3 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            {copiedCode ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                        <p className="mt-2 text-xs text-slate-400">
                          {onlineRoom.isPublic ? 'Public Lobby' : 'Private Invite'} ·{' '}
                          {formatOnlineModeLabel(onlineRoom.mode)}
                          {onlineLatencyMs !== null ? ` · ${onlineLatencyMs}ms` : ''}
                        </p>
                      </div>

                      {isOnlineHost ? (
                        <div className="space-y-3">
                          <div>
                            <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                              Online Mode
                            </span>
                            <div className="grid grid-cols-2 gap-1.5">
                              {(
                                [
                                  { id: 'online_pvp', label: 'PvP 1v1' },
                                  { id: 'online_coop_roguelike', label: 'Co-Op Roguelike' },
                                  { id: 'online_coop_survival', label: 'Co-Op Survival' },
                                  { id: 'online_coop_story', label: 'Co-Op Story' },
                                ] as { id: OnlineMode; label: string }[]
                              ).map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() =>
                                    onlineClientRef.current?.updateLobby({ mode: opt.id })
                                  }
                                  className={`py-2 px-2 rounded-md text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                                    onlineRoom.mode === opt.id
                                      ? 'bg-slate-800 border-sky-500/70 text-white'
                                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          {onlineRoom.mode === 'online_pvp' && (
                            <div className="space-y-2.5">
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onlineClientRef.current?.updateLobby({ pvpRoundsToWin: 2 })
                                  }
                                  className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                                    onlineRoom.pvpRoundsToWin === 2
                                      ? 'bg-slate-800 border-sky-500/70 text-white'
                                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                                  }`}
                                >
                                  Best of 3
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onlineClientRef.current?.updateLobby({ pvpRoundsToWin: 3 })
                                  }
                                  className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                                    onlineRoom.pvpRoundsToWin === 3
                                      ? 'bg-slate-800 border-sky-500/70 text-white'
                                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                                  }`}
                                >
                                  Best of 5
                                </button>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {STAGE_THEMES.map((theme, idx) => (
                                  <button
                                    key={theme.name}
                                    type="button"
                                    onClick={() =>
                                      onlineClientRef.current?.updateLobby({ pvpThemeIndex: idx })
                                    }
                                    className={`py-1.5 px-2.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                                      onlineRoom.pvpThemeIndex === idx
                                        ? 'bg-slate-800 border-white/60 text-white'
                                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                                    }`}
                                  >
                                    {theme.name}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="bg-slate-900/50 border border-slate-800 rounded-lg p-3.5 text-xs text-slate-300 space-y-1">
                          <div className="font-semibold text-white">
                            {formatOnlineModeLabel(onlineRoom.mode)}
                          </div>
                          {onlineRoom.mode === 'online_pvp' && (
                            <div className="text-slate-400">
                              First to {onlineRoom.pvpRoundsToWin} ·{' '}
                              {STAGE_THEMES[onlineRoom.pvpThemeIndex]?.name}
                            </div>
                          )}
                          <div className="text-slate-400">
                            Host controls arena settings and match start.
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="md:col-span-7 bg-slate-900/65 border border-slate-800 rounded-lg p-5 space-y-4">
                      <div className="space-y-2">
                        <span className="text-xs font-semibold text-slate-300 block">
                          Fighters ({onlineRoom.players.length}/2)
                        </span>
                        {[1, 2].map((slotNum) => {
                          const member = onlineRoom.players.find((m) => m.slot === slotNum);
                          const colorObj = member
                            ? FIGHTER_COLORS.find((c) => c.id === member.color)
                            : null;
                          return (
                            <div
                              key={slotNum}
                              className="flex items-center justify-between px-3.5 py-2.5 rounded-md bg-slate-950/75 border border-slate-800"
                            >
                              {member ? (
                                <>
                                  <div className="flex items-center gap-2.5">
                                    <span
                                      className="w-3.5 h-3.5 rounded-xs shrink-0"
                                      style={{ backgroundColor: colorObj?.hex ?? '#38bdf8' }}
                                    />
                                    <span className="text-sm font-semibold text-white">
                                      {member.nickname}
                                    </span>
                                    <span className="text-xs text-slate-400">
                                      · P{member.slot} ({colorObj?.name})
                                    </span>
                                  </div>
                                  <span
                                    className={`text-xs font-semibold ${
                                      member.isHost
                                        ? 'text-amber-300'
                                        : member.ready
                                          ? 'text-emerald-400'
                                          : 'text-slate-400'
                                    }`}
                                  >
                                    {member.isHost
                                      ? 'Host'
                                      : member.ready
                                        ? 'Ready'
                                        : 'Not Ready'}
                                  </span>
                                </>
                              ) : (
                                <span className="text-xs text-slate-500">
                                  Slot 2 · Waiting for another player to join...
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {myOnlineMember && (
                        <ColorSwatchPicker
                          label="Your Neon Color"
                          selected={myOnlineMember.color}
                          disabledColor={partnerOnlineMember?.color}
                          onSelect={(col) =>
                            onlineClientRef.current?.updateLobby({ color: col })
                          }
                        />
                      )}

                      {onlineError && (
                        <p className="text-xs text-rose-400 font-medium">{onlineError}</p>
                      )}

                      <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                        {isOnlineHost ? (
                          <button
                            type="button"
                            disabled={
                              onlineRoom.players.length < 2 ||
                              !partnerOnlineMember?.ready
                            }
                            onClick={() => onlineClientRef.current?.startMatch()}
                            className="flex-1 py-3 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {onlineRoom.players.length < 2
                              ? 'Waiting for Player 2...'
                              : !partnerOnlineMember?.ready
                                ? 'Waiting for Partner Ready...'
                                : 'Start Online Match'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              onlineClientRef.current?.updateLobby({
                                ready: !myOnlineMember?.ready,
                              })
                            }
                            className={`flex-1 py-3 px-4 rounded-lg font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap ${
                              myOnlineMember?.ready
                                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                                : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                            }`}
                          >
                            {myOnlineMember?.ready ? 'Ready (Click to Cancel)' : 'Ready Up'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleLeaveOnlineRoom}
                          className="py-3 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Leave Room
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="md:col-span-5 space-y-4">
                      <div>
                        <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                          <Globe className="w-5 h-5 text-sky-400" />
                          <span>Online Arena Lobby (2P)</span>
                        </h2>
                        <p className="mt-1 text-sm text-slate-300 leading-relaxed">
                          Host a 2-player room or join with a 6-character code for 60Hz server-authoritative PvP or Co-Op across devices.
                        </p>
                      </div>

                      <div>
                        <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                          Host Format
                        </span>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(
                            [
                              { id: 'online_pvp', label: 'PvP 1v1' },
                              { id: 'online_coop_roguelike', label: 'Co-Op Roguelike' },
                              { id: 'online_coop_survival', label: 'Co-Op Survival' },
                              { id: 'online_coop_story', label: 'Co-Op Story' },
                            ] as { id: OnlineMode; label: string }[]
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setOnlineMode(opt.id)}
                              className={`py-2 px-2 rounded-md text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                                onlineMode === opt.id
                                  ? 'bg-slate-800 border-sky-500/70 text-white'
                                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {onlineMode === 'online_pvp' && (
                        <div className="space-y-2.5">
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setPvpRoundsToWin(2)}
                              className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                                pvpRoundsToWin === 2
                                  ? 'bg-slate-800 border-sky-500/70 text-white'
                                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              Best of 3
                            </button>
                            <button
                              type="button"
                              onClick={() => setPvpRoundsToWin(3)}
                              className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                                pvpRoundsToWin === 3
                                  ? 'bg-slate-800 border-sky-500/70 text-white'
                                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              Best of 5
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {STAGE_THEMES.map((theme, idx) => (
                              <button
                                key={theme.name}
                                type="button"
                                onClick={() => setPvpThemeIndex(idx)}
                                className={`py-1.5 px-2.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                                  pvpThemeIndex === idx
                                    ? 'bg-slate-800 border-white/60 text-white'
                                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {theme.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div>
                        <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                          Room Visibility
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setOnlineIsPublic(true)}
                            className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                              onlineIsPublic
                                ? 'bg-slate-800 border-sky-500/70 text-white'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            Public Room
                          </button>
                          <button
                            type="button"
                            onClick={() => setOnlineIsPublic(false)}
                            className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                              !onlineIsPublic
                                ? 'bg-slate-800 border-sky-500/70 text-white'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            Private Code
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="md:col-span-7 bg-slate-900/65 border border-slate-800 rounded-lg p-5 space-y-4">
                      <div>
                        <label
                          htmlFor="online-callsign"
                          className="text-xs font-semibold text-slate-200 block mb-1.5"
                        >
                          Callsign
                        </label>
                        <input
                          id="online-callsign"
                          type="text"
                          maxLength={20}
                          value={onlineNickname}
                          onChange={(e) => persistCallsign(e.target.value)}
                          placeholder="VectorFighter"
                          className="w-full h-10 px-3 rounded-md bg-slate-950 border border-slate-800 focus:border-sky-500 focus:outline-none text-sm text-white"
                        />
                      </div>

                      <ColorSwatchPicker
                        label="Fighter Neon Color"
                        selected={p1Color}
                        onSelect={(id) => handleSelectPlayerColor(0, id)}
                      />

                      <div className="pt-2 border-t border-slate-800/80">
                        <ControllerSlotSelector
                          slotIndex={0}
                          value={playerInputs[0]}
                          colorHex={FIGHTER_COLORS.find((c) => c.id === p1Color)?.hex ?? '#38bdf8'}
                          colorName={FIGHTER_COLORS.find((c) => c.id === p1Color)?.name ?? 'Neon Blue'}
                          connectedPads={connectedPads}
                          detectingSlot={detectingSlot}
                          onStartDetect={setDetectingSlot}
                          onCancelDetect={() => setDetectingSlot(null)}
                          onChange={(src) => handleSelectPlayerInput(0, src)}
                          showKeyboardOptions={true}
                          allowAuto={true}
                        />
                      </div>

                      <button
                        type="button"
                        disabled={onlineStatus !== 'connected'}
                        onClick={handleCreateOnlineRoom}
                        className="w-full py-2.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {onlineStatus === 'connected'
                          ? 'Create Online Room'
                          : 'Connecting to Server...'}
                      </button>

                      <div className="pt-3 border-t border-slate-800/90 space-y-3">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            maxLength={8}
                            value={joinCodeInput}
                            onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleJoinOnlineRoom(joinCodeInput);
                            }}
                            placeholder="Room Code (e.g. X7K9MP)"
                            className="flex-1 h-9 px-3 rounded-md bg-slate-950 border border-slate-800 focus:border-sky-500 focus:outline-none text-xs font-mono-num tracking-widest uppercase text-white"
                          />
                          <button
                            type="button"
                            disabled={onlineStatus !== 'connected'}
                            onClick={() => handleJoinOnlineRoom(joinCodeInput)}
                            className="h-9 px-4 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Join Code
                          </button>
                        </div>

                        {onlineError && (
                          <p className="text-xs text-rose-400 font-medium">{onlineError}</p>
                        )}

                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5 text-slate-400" />
                              <span>Open Public Rooms</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => void refreshPublicRooms()}
                              className="text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
                            >
                              <RefreshCw className={`w-3 h-3 ${loadingRooms ? 'animate-spin' : ''}`} />
                              <span>Refresh</span>
                            </button>
                          </div>

                          <div className="max-h-28 overflow-y-auto space-y-1.5 pr-1">
                            {publicRooms.length === 0 ? (
                              <div className="py-3 px-3 rounded-md bg-slate-950/50 border border-slate-800/80 text-xs text-slate-500">
                                No open public rooms yet — create one or join with a code.
                              </div>
                            ) : (
                              publicRooms.map((r) => (
                                <div
                                  key={r.code}
                                  className="flex items-center justify-between px-3 py-2 rounded-md bg-slate-950/75 border border-slate-800 text-xs"
                                >
                                  <div className="truncate">
                                    <span className="font-mono-num font-bold text-sky-400 mr-2">
                                      {r.code}
                                    </span>
                                    <span className="font-medium text-white">
                                      {r.hostNickname}
                                    </span>
                                    <span className="text-slate-400 ml-2">
                                      · {formatOnlineModeLabel(r.mode)}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={onlineStatus !== 'connected'}
                                    onClick={() => handleJoinOnlineRoom(r.code)}
                                    className="ml-2 py-1 px-2.5 rounded bg-sky-500/20 border border-sky-500/50 hover:bg-sky-500 hover:text-slate-950 text-sky-300 font-semibold transition-colors cursor-pointer shrink-0"
                                  >
                                    Join
                                  </button>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                <div className="md:col-span-5 flex flex-col justify-between">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                      {menuTab === 'dark_souls' && <Flame className="w-5 h-5 text-rose-400" />}
                      <span>
                        {menuTab === 'survival' && 'Survival Mode'}
                        {menuTab === 'story' && 'Story Endless Stages'}
                        {menuTab === 'roguelike' && 'Roguelike Ascent'}
                        {menuTab === 'dark_souls' && 'Dark Souls Gauntlet (10 Bosses)'}
                        {menuTab === 'south_park' && 'South Park Mode'}
                        {menuTab === 'mega_sonic' && 'Mega & Sonic Boss Rush'}
                        {menuTab === 'vectormon' && 'Vectormon · Full-Color Handheld RPG'}
                        {activeMenuUniverse && activeMenuUniverse.menuStyle.titleText}
                        {menuTab === 'coop' && `Local ${localPlayerCount}-Player Co-Op`}
                        {menuTab === 'pvp' &&
                          (localPlayerCount === 2
                            ? 'Local 1v1 PvP'
                            : `Local ${localPlayerCount}P Free-For-All`)}
                      </span>
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                      {menuTab === 'survival' &&
                        'Endless escalating waves in the Vector Colosseum. Collect stat cores and battle creator stage bosses every 5th wave.'}
                      {menuTab === 'story' &&
                        'Battle larger escalating waves across themed arenas with floor hazards and creator-inspired stage bosses every 3rd stage.'}
                      {menuTab === 'roguelike' &&
                        'Gather XP orbs to level up and draft Tomes, Relics, Techniques, and Cursed Perks. Unlock 10 glowing Vector Transformations as your power surges.'}
                      {menuTab === 'dark_souls' &&
                        'A brutal stick-fighter Souls gauntlet across 30 Diablo-style gothic floors organized into 10 Abyssal Chapters. Each chapter pits you against realm minions, a mini-boss (Floors 2, 5, 8...), and an iconic Abyssal Boss (Floors 3, 6, 9...30) leading to Lord Malakor.'}
                      {menuTab === 'south_park' &&
                        'Play as Stan, Kyle, Cartman, or Kenny in construction-paper style across 10 Colorado, Purgatory Plane & 200-Compound stages. Battle 58 named townsfolk & students, 24 Celebrity Mini-Bosses every stage, plus 42 Bosses (Townsfolk, Faculty, Monsters & Celebrities) every 2 stages!'}
                      {menuTab === 'mega_sonic' &&
                        `Side-scrolling platformer & boss-rush speedrun across all ${BOSS_CATALOG.length} themed Boss Stages! Choose Mega Striker (upgrading Arm Buster) or Sonic Dasher (bounce-stomp Power Spin-Shoes), hold Jump to hover/fly, defeat bouncing Slimes for drops, awaken 10 DBZ Ascension forms, and chase S+ stage splits.`}
                      {menuTab === 'vectormon' &&
                        `Classic Red/Blue-style RPG inside a full-color virtual handheld! Wake up in your bedroom, greet Mom downstairs, visit Prof. Mon’s Lab for your Blaze/Volt/Frost boss starter, battle Rival Kai, heal & shop at Vectormon-Centers, catch all ${BOSS_CATALOG.length} wild boss Vectormon across 9 routes, and conquer 10 themed Gyms for Badges!`}
                      {activeMenuUniverse && activeMenuUniverse.menuStyle.description}
                      {menuTab === 'coop' &&
                        'Fight side-by-side locally using keyboard splits and XInput controllers with shared zoom, individual drafts, and ally revives.'}
                      {menuTab === 'pvp' &&
                        (localPlayerCount === 2
                          ? 'Head-to-head local duel with keyboard or XInput gamepads. Land launchers, slams, and parries to win.'
                          : `Free-for-all local arena brawl for ${localPlayerCount} players. Last standing fighter wins each round.`)}
                    </p>

                    {menuTab !== 'pvp' && (
                      <div className="mt-4">
                        <div className="flex items-baseline justify-between mb-1.5">
                          <span className="text-xs font-semibold text-slate-300">
                            Difficulty Tier
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {getDifficultyConfig(difficulty).tagline}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {DIFFICULTY_CONFIGS.map((cfg) => {
                            const selected = difficulty === cfg.id;
                            return (
                              <button
                                key={cfg.id}
                                type="button"
                                onClick={() => handleSelectDifficulty(cfg.id)}
                                className={`py-1.5 px-2 rounded-md text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                                  selected
                                    ? 'bg-slate-800 text-white'
                                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                                }`}
                                style={{
                                  borderColor: selected ? cfg.accentHex : undefined,
                                  color: selected ? cfg.accentHex : undefined,
                                }}
                              >
                                {cfg.label}
                              </button>
                            );
                          })}
                        </div>
                        <p className="mt-1.5 text-[11px] text-slate-400">
                          Every 5 &amp; 8 stages alternating: enemies gain +5% HP &amp; +7% DMG (no speed bump).
                        </p>
                      </div>
                    )}

                    {(menuTab === 'coop' || menuTab === 'pvp') && (
                      <div className="mt-4">
                        <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                          Local Players (2P Keyboard + XInput Gamepads for 3–4P)
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {([2, 3, 4] as const).map((cnt) => (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() => setLocalPlayerCount(cnt)}
                              className={`py-2 px-2 rounded-md text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                                localPlayerCount === cnt
                                  ? 'bg-slate-800 border-sky-500/70 text-white'
                                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {cnt} Players
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {menuTab === 'coop' && (
                      <div className="mt-4">
                        <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                          Co-Op Format
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setCoopSubMode('coop_roguelike')}
                            className={`py-2 px-2 rounded-md text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                              coopSubMode === 'coop_roguelike'
                                ? 'bg-slate-800 border-sky-500/70 text-white'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            Roguelike
                          </button>
                          <button
                            type="button"
                            onClick={() => setCoopSubMode('coop_survival')}
                            className={`py-2 px-2 rounded-md text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                              coopSubMode === 'coop_survival'
                                ? 'bg-slate-800 border-sky-500/70 text-white'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            Survival
                          </button>
                          <button
                            type="button"
                            onClick={() => setCoopSubMode('coop_story')}
                            className={`py-2 px-2 rounded-md text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                              coopSubMode === 'coop_story'
                                ? 'bg-slate-800 border-sky-500/70 text-white'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            Story
                          </button>
                        </div>
                      </div>
                    )}

                    {menuTab === 'pvp' && (
                      <div className="mt-4 space-y-3">
                        <div>
                          <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                            Match Length
                          </span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setPvpRoundsToWin(2)}
                              className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                                pvpRoundsToWin === 2
                                  ? 'bg-slate-800 border-sky-500/70 text-white'
                                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              First to 2
                            </button>
                            <button
                              type="button"
                              onClick={() => setPvpRoundsToWin(3)}
                              className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                                pvpRoundsToWin === 3
                                  ? 'bg-slate-800 border-sky-500/70 text-white'
                                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              First to 3
                            </button>
                          </div>
                        </div>

                        <div>
                          <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                            Arena Theme
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {STAGE_THEMES.map((theme, idx) => (
                              <button
                                key={theme.name}
                                type="button"
                                onClick={() => setPvpThemeIndex(idx)}
                                className={`py-1.5 px-2.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                                  pvpThemeIndex === idx
                                    ? 'bg-slate-800 border-white/60 text-white'
                                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {theme.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {menuTab === 'mega_sonic' && (records.megaSonicBestStage ?? 1) > 1 && (
                      <div className="mt-4">
                        <div className="flex items-baseline justify-between mb-1.5">
                          <label
                            htmlFor="mega-sonic-start-stage"
                            className="text-xs font-semibold text-slate-300"
                          >
                            Starting Boss Stage
                          </label>
                          <span className="text-[11px] text-sky-300 font-mono-num">
                            Unlocked Acts 1–{Math.min(BOSS_CATALOG.length, records.megaSonicBestStage ?? 1)}
                          </span>
                        </div>
                        <select
                          id="mega-sonic-start-stage"
                          value={megaSonicStartStage}
                          onChange={(e) => setMegaSonicStartStage(Number(e.target.value))}
                          className="w-full h-9 px-3 rounded-md bg-slate-950 border border-slate-700 text-xs font-semibold text-white cursor-pointer"
                        >
                          {buildMegaSonicStages()
                            .slice(0, Math.min(BOSS_CATALOG.length, records.megaSonicBestStage ?? 1))
                            .map((st) => (
                              <option key={st.stageNumber} value={st.stageNumber}>
                                Act {st.stageNumber} · {st.boss.name}
                              </option>
                            ))}
                        </select>
                      </div>
                    )}

                    {(menuTab === 'survival' || menuTab === 'story' || menuTab === 'roguelike' || menuTab === 'dark_souls' || menuTab === 'south_park' || menuTab === 'mega_sonic' || isThemedUniverseMode(menuTab)) && (
                      <div className="mt-4 text-xs text-slate-400 font-mono-num flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        {menuTab === 'survival' && (
                          <>
                            <span>Best Wave: {records.survivalBestWave}</span>
                            <span aria-hidden="true">·</span>
                            <span>Best Time: {formatTime(records.survivalBestTime)}</span>
                            <span aria-hidden="true">·</span>
                            <span>Best Kills: {records.survivalBestKills}</span>
                          </>
                        )}
                        {menuTab === 'story' && (
                          <>
                            <span>Highest Stage: {records.storyBestStage}</span>
                            <span aria-hidden="true">·</span>
                            <span>Best Kills: {records.storyBestKills}</span>
                            <span aria-hidden="true">·</span>
                            <span>Best Score: {records.storyBestScore.toLocaleString()}</span>
                          </>
                        )}
                        {menuTab === 'roguelike' && (
                          <>
                            <span>Best Stage: {records.roguelikeBestStage}</span>
                            <span aria-hidden="true">·</span>
                            <span>Best Level: {records.roguelikeBestLevel}</span>
                            <span aria-hidden="true">·</span>
                            <span>Best Score: {records.roguelikeBestScore.toLocaleString()}</span>
                          </>
                        )}
                        {menuTab === 'dark_souls' && (
                          <>
                            <span>Best Floor: {records.darkSoulsBestFloor} / 30</span>
                            <span aria-hidden="true">·</span>
                            <span>Clears: {records.darkSoulsClears}</span>
                            <span aria-hidden="true">·</span>
                            <span>Best Score: {records.darkSoulsBestScore.toLocaleString()}</span>
                          </>
                        )}
                        {menuTab === 'south_park' && (
                          <>
                            <span>Best Episode: {records.southParkBestStage}</span>
                            <span aria-hidden="true">·</span>
                            <span>Best Kills: {records.southParkBestKills}</span>
                            <span aria-hidden="true">·</span>
                            <span>Best Score: {records.southParkBestScore.toLocaleString()}</span>
                          </>
                        )}
                        {menuTab === 'mega_sonic' && (
                          <>
                            <span>Best Act: {records.megaSonicBestStage ?? 0} / {BOSS_CATALOG.length}</span>
                            <span aria-hidden="true">·</span>
                            <span>Highest Level: Lv.{records.megaSonicBestLevel ?? 0}</span>
                            <span aria-hidden="true">·</span>
                            <span>Best Score: {(records.megaSonicBestScore ?? 0).toLocaleString()}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              Fastest Split:{' '}
                              {(records.megaSonicFastestClearSec ?? 0) > 0
                                ? formatSpeedrunTime(records.megaSonicFastestClearSec ?? 0)
                                : '--'}
                            </span>
                          </>
                        )}
                        {activeMenuUniverse && (
                          <>
                            <span>Best Stage: {records.themedBestStages?.[activeMenuUniverse.id] ?? 0}</span>
                            <span aria-hidden="true">·</span>
                            <span>Best Kills: {records.themedBestKills?.[activeMenuUniverse.id] ?? 0}</span>
                            <span aria-hidden="true">·</span>
                            <span>Best Score: {(records.themedBestScores?.[activeMenuUniverse.id] ?? 0).toLocaleString()}</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="md:col-span-7 bg-slate-900/65 border border-slate-800 rounded-lg p-5 space-y-3.5">
                  {menuTab === 'coop' || menuTab === 'pvp' ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80 text-xs">
                        <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                          <Gamepad2 className="w-3.5 h-3.5 text-sky-400" />
                          <span>
                            XInput Gamepads Active:{' '}
                            <strong className="font-mono-num text-white">
                              {connectedPads.length}
                            </strong>
                          </span>
                        </span>
                        <span className="text-slate-400">
                          Press any controller button to wake it, or click Detect
                        </span>
                      </div>

                      <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                        {Array.from({ length: localPlayerCount }).map((_, idx) => {
                          const colorId = playerColors[idx];
                          const colorObj =
                            FIGHTER_COLORS.find((c) => c.id === colorId) ?? FIGHTER_COLORS[0];
                          const otherUsedColors = playerColors
                            .slice(0, localPlayerCount)
                            .filter((__, cIdx) => cIdx !== idx);
                          return (
                            <div
                              key={idx}
                              className="p-2.5 rounded-md bg-slate-950/60 border border-slate-800/90 space-y-2"
                            >
                              <ControllerSlotSelector
                                slotIndex={idx}
                                value={playerInputs[idx]}
                                colorHex={colorObj.hex}
                                colorName={colorObj.name}
                                connectedPads={connectedPads}
                                detectingSlot={detectingSlot}
                                onStartDetect={setDetectingSlot}
                                onCancelDetect={() => setDetectingSlot(null)}
                                onChange={(src) => handleSelectPlayerInput(idx, src)}
                                showKeyboardOptions={true}
                              />
                              <ColorSwatchPicker
                                selected={colorId}
                                disabledColors={otherUsedColors}
                                compact={true}
                                onSelect={(id) => handleSelectPlayerColor(idx, id)}
                              />
                              <div className="grid grid-cols-2 gap-2 pt-1">
                                <select
                                  aria-label={`Player ${idx + 1} Melee Weapon`}
                                  value={playerMeleeWeapons[idx]}
                                  onChange={(e) =>
                                    handleSelectPlayerMelee(idx, e.target.value as MeleeWeaponId)
                                  }
                                  className="h-7 px-2 rounded bg-slate-950 border border-slate-700 text-[11px] text-slate-200 cursor-pointer"
                                >
                                  {MELEE_WEAPONS.map((w) => (
                                    <option key={w.id} value={w.id}>
                                      Melee: {w.shortLabel}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  aria-label={`Player ${idx + 1} Ranged Weapon`}
                                  value={playerRangedWeapons[idx]}
                                  onChange={(e) =>
                                    handleSelectPlayerRanged(idx, e.target.value as RangedWeaponId)
                                  }
                                  className="h-7 px-2 rounded bg-slate-950 border border-slate-700 text-[11px] text-slate-200 cursor-pointer"
                                >
                                  {RANGED_WEAPONS.map((w) => (
                                    <option key={w.id} value={w.id}>
                                      Gun: {w.shortLabel}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <>
                      {menuTab === 'mega_sonic' ? (
                        <div className="space-y-3">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-200">
                              Basic Player Select (Signature Gear Only)
                            </span>
                            <span className="text-[11px] font-medium text-sky-300">
                              {MEGA_SONIC_HEROES[megaSonicHero].subtitle}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {(['mega', 'sonic'] as MegaSonicHeroId[]).map((heroId) => {
                              const hero = MEGA_SONIC_HEROES[heroId];
                              const selected = megaSonicHero === heroId;
                              return (
                                <button
                                  key={heroId}
                                  type="button"
                                  onClick={() => handleSelectMegaSonicHero(heroId)}
                                  className={`p-3 rounded-lg border text-left transition-all cursor-pointer space-y-1.5 ${
                                    selected
                                      ? 'bg-slate-800/95 text-white shadow-lg'
                                      : 'bg-slate-950/75 border-slate-800 text-slate-300 hover:border-slate-600'
                                  }`}
                                  style={{
                                    borderColor: selected ? hero.accentColor : undefined,
                                  }}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span
                                        className="w-3.5 h-3.5 rounded-xs border border-black/60 shrink-0"
                                        style={{
                                          background: `linear-gradient(135deg, ${hero.primaryColor} 0%, ${hero.accentColor} 100%)`,
                                        }}
                                      />
                                      <span className="font-display text-sm font-bold truncate">
                                        {hero.name}
                                      </span>
                                    </div>
                                    <span className="text-[10px] font-mono-num text-amber-300 shrink-0">
                                      {hero.baseHp} HP
                                    </span>
                                  </div>
                                  <div className="text-[11px] font-semibold text-sky-300">
                                    {hero.weaponTitle}
                                  </div>
                                  <p className="text-[11px] text-slate-400 leading-snug">
                                    {hero.weaponSummary}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                          <div className="rounded-md bg-slate-950/75 border border-slate-800 px-3 py-2 text-[11px] text-slate-300 flex items-center justify-between gap-2">
                            <span>
                              Hold <strong className="text-sky-300">Jump</strong> to fly/hover · Slimes drop upgrades &amp; Bosses always drop multi-upgrades!
                            </span>
                            <span className="text-amber-300 font-semibold shrink-0">
                              Lv.1–8 Auto-Gear
                            </span>
                          </div>
                        </div>
                      ) : menuTab === 'south_park' ? (
                        <div className="space-y-2">
                          <div className="flex items-baseline justify-between">
                            <span className="text-xs font-semibold text-slate-200">
                              Choose Your Kid (Construction-Paper Fighter)
                            </span>
                            <span className="text-[11px] text-amber-300 font-medium">
                              {SOUTH_PARK_BOYS[southParkBoy].tagline}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {(['stan', 'kyle', 'cartman', 'kenny'] as SouthParkBoyId[]).map((boyId) => {
                              const boy = SOUTH_PARK_BOYS[boyId];
                              const selected = southParkBoy === boyId;
                              return (
                                <button
                                  key={boyId}
                                  type="button"
                                  onClick={() => handleSelectSouthParkBoy(boyId)}
                                  className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                                    selected
                                      ? 'bg-slate-800/95 text-white shadow-lg'
                                      : 'bg-slate-950/75 border-slate-800 text-slate-300 hover:border-slate-600'
                                  }`}
                                  style={{
                                    borderColor: selected ? boy.accentHex : undefined,
                                  }}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span
                                        className="w-3.5 h-3.5 rounded-xs border border-black/60 shrink-0"
                                        style={{
                                          background: `linear-gradient(135deg, ${boy.hatHex} 0%, ${boy.coatHex} 100%)`,
                                        }}
                                      />
                                      <span className="font-display text-sm font-bold truncate">
                                        {boy.shortName}
                                      </span>
                                    </div>
                                    <span className="text-[10px] font-mono-num text-slate-400 shrink-0">
                                      {boyId === 'cartman'
                                        ? '+35 HP · +14% DMG'
                                        : boyId === 'kenny'
                                          ? '+18% SPD · +18% CRIT'
                                          : boyId === 'kyle'
                                            ? '+10% DMG · Balanced'
                                            : '+5% Balanced'}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-[11px] text-slate-400 truncate">
                                    &ldquo;{boy.quote}&rdquo;
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : activeMenuUniverse && selectedThemedHero ? (
                        <div className="space-y-2">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-200">
                              {activeMenuUniverse.menuStyle.heroSectionTitle}
                            </span>
                            <span
                              className="text-[11px] font-medium truncate"
                              style={{ color: activeMenuUniverse.menuStyle.accentHex }}
                            >
                              {selectedThemedHero.seriesTag}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                            {activeMenuUniverse.heroes.map((hero) => {
                              const selected = selectedThemedHero.id === hero.id;
                              const statTags: string[] = [];
                              if (hero.hpBonus) statTags.push(`+${hero.hpBonus} HP`);
                              if (hero.dmgMult && hero.dmgMult > 1) {
                                statTags.push(`+${Math.round((hero.dmgMult - 1) * 100)}% DMG`);
                              }
                              if (hero.speedMult && hero.speedMult > 1) {
                                statTags.push(`+${Math.round((hero.speedMult - 1) * 100)}% SPD`);
                              }
                              if (hero.critBonus) {
                                statTags.push(`+${Math.round(hero.critBonus * 100)}% CRIT`);
                              }
                              return (
                                <button
                                  key={hero.id}
                                  type="button"
                                  onClick={() => handleSelectThemedHero(activeMenuUniverse.id, hero.id)}
                                  className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                                    selected
                                      ? 'bg-slate-800/95 text-white shadow-lg'
                                      : 'bg-slate-950/75 border-slate-800 text-slate-300 hover:border-slate-600'
                                  }`}
                                  style={{
                                    borderColor: selected ? hero.accentHex : undefined,
                                  }}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span
                                        className="w-3 h-3 rounded-xs border border-black/60 shrink-0"
                                        style={{ backgroundColor: hero.accentHex }}
                                      />
                                      <span className="font-display text-sm font-bold truncate">
                                        {hero.name}
                                      </span>
                                    </div>
                                    {statTags.length > 0 && (
                                      <span className="text-[10px] font-mono-num text-slate-400 shrink-0">
                                        {statTags[0]}
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-1 text-[11px] text-slate-400 truncate">
                                    &ldquo;{hero.quote}&rdquo;
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : menuTab === 'vectormon' ? (
                        <div className="space-y-2.5 rounded-lg border border-amber-400/35 bg-slate-950/75 p-3.5">
                          <div className="text-xs font-semibold text-amber-300">
                            Prof. Mon&apos;s Starter Vector Balls
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-xs">
                            <div className="rounded-md border border-rose-500/40 bg-rose-950/25 p-2 text-center">
                              <div className="font-bold text-rose-300">BOWSER</div>
                              <div className="text-[10px] text-slate-400">Blaze</div>
                            </div>
                            <div className="rounded-md border border-amber-400/40 bg-amber-950/25 p-2 text-center">
                              <div className="font-bold text-amber-300">METAL SONIC</div>
                              <div className="text-[10px] text-slate-400">Volt</div>
                            </div>
                            <div className="rounded-md border border-sky-400/40 bg-sky-950/25 p-2 text-center">
                              <div className="font-bold text-sky-300">HOLLOW K.</div>
                              <div className="text-[10px] text-slate-400">Frost</div>
                            </div>
                          </div>
                          <div className="text-[11px] text-slate-400 leading-relaxed">
                            10 themed towns · 9 wild routes · Vectormon-Centers &amp; Marts · Auto-save in browser · Wide &amp; Classic handheld shells.
                          </div>
                        </div>
                      ) : (
                        <ColorSwatchPicker
                          label="Fighter Neon Color"
                          selected={p1Color}
                          onSelect={(id) => handleSelectPlayerColor(0, id)}
                        />
                      )}

                      {unlockedAvatarCount > 0 && menuTab !== 'mega_sonic' && menuTab !== 'vectormon' && (
                        <div className="pt-2 border-t border-slate-800/80 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
                              <Crown className="w-3.5 h-3.5 text-amber-300" />
                              Boss Vault Unlocked
                            </span>
                            <span className="text-[11px] font-mono-num text-slate-400">
                              {unlockedBossCount} / {BOSS_CATALOG.length} Bosses
                              {unlockedAvatarCount > unlockedBossCount
                                ? ` + ${unlockedAvatarCount - unlockedBossCount} Secret`
                                : ''} · {totalBossKills} Kills
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <button
                              type="button"
                              onClick={() => setBossAvatarModalOpen(true)}
                              className="px-3 py-2 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-amber-500/45 hover:border-amber-400 text-left transition-colors cursor-pointer flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                                  <Crown className="w-3.5 h-3.5 shrink-0" />
                                  Boss Avatar
                                </div>
                                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                  {selectedBossEntry ? `Equipped: ${selectedBossEntry.name}` : 'Default Fighter Model'}
                                </div>
                              </div>
                              <span
                                className="w-2.5 h-6 rounded-xs shrink-0 border border-black/40"
                                style={{
                                  backgroundColor: selectedBossEntry ? selectedBossEntry.accentHex : '#38bdf8',
                                }}
                              />
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                engineRef.current?.audio.unlock();
                                setBossGalleryModalOpen(true);
                              }}
                              className="px-3 py-2 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-stone-500/50 hover:border-amber-200/70 text-left transition-colors cursor-pointer flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-stone-100 flex items-center gap-1.5">
                                  <Frame className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                                  Gallery
                                </div>
                                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                  {unlockedBossCount} Exhibited Portraits
                                </div>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => setBossStatsModalOpen(true)}
                              className="px-3 py-2 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-emerald-500/45 hover:border-emerald-400 text-left transition-colors cursor-pointer flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-emerald-200 flex items-center gap-1.5">
                                  <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                                  Boss Kill Stats
                                </div>
                                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                  {unlockedBossCount} / {BOSS_CATALOG.length} Bosses Defeated
                                </div>
                              </div>
                            </button>
                          </div>
                        </div>
                      )}

                      {menuTab === 'mega_sonic' || menuTab === 'vectormon' ? null : isBroomAvatarEquipped ? (
                        <div className="pt-2 border-t border-slate-800/80 space-y-2">
                          <div className="rounded-lg bg-amber-950/25 border border-amber-400/45 px-3 py-2.5 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                                Astral Broom (Locked Loadout)
                              </span>
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                                Broom Only · No Firearms
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-300 leading-relaxed">
                              Astral Architect fights exclusively with the Astral Broom using the full Storm Parasol (Umbrella) moveset.
                            </p>
                            <div className="text-[11px] text-slate-400 bg-slate-950/75 border border-slate-800/80 rounded px-2.5 py-1.5 space-y-0.5">
                              {getMeleeWeaponDef('umbrella').comboSummary.map((line) => (
                                <div key={line} className="truncate">
                                  {line}
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      ) : menuTab === 'south_park' ? (
                        <>
                          <div className="pt-2 border-t border-slate-800/80 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-amber-200">
                                South Park Episode Melee
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={handleToggleSouthParkAutoLoadout}
                                  className={`px-2 py-0.5 rounded border text-[10px] font-semibold transition-colors cursor-pointer ${
                                    southParkAutoLoadout
                                      ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                                      : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-slate-500'
                                  }`}
                                >
                                  {southParkAutoLoadout ? 'Signature per Boy: ON' : 'Mix & Match: ON'}
                                </button>
                              </div>
                            </div>
                            <div className="flex items-baseline justify-between">
                              <span className="text-[11px] font-medium text-sky-300">
                                {getSouthParkMeleeDef(southParkMelee).name}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {getSouthParkMeleeDef(southParkMelee).episodeRef}
                              </span>
                            </div>
                            <div className="relative">
                              <select
                                aria-label="South Park Episode Melee Weapon"
                                value={southParkMelee}
                                onChange={(e) => handleSelectSouthParkMelee(e.target.value as SouthParkMeleeId)}
                                className="w-full h-9 pl-3 pr-8 rounded-md bg-slate-950 border border-slate-700 hover:border-amber-400/70 text-xs font-semibold text-white appearance-none cursor-pointer transition-colors"
                              >
                                {SOUTH_PARK_MELEE_WEAPONS.map((w) => {
                                  const isBoysSignature =
                                    SOUTH_PARK_BOY_SIGNATURE_LOADOUTS[southParkBoy].melee === w.id;
                                  return (
                                    <option key={w.id} value={w.id} className="bg-slate-950 text-slate-100">
                                      {w.name}
                                      {isBoysSignature ? ` (${SOUTH_PARK_BOYS[southParkBoy].shortName} Signature)` : ''}
                                    </option>
                                  );
                                })}
                              </select>
                              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
                            </div>
                            <div className="text-[11px] text-slate-400 bg-slate-950/60 border border-slate-800/80 rounded px-2.5 py-1.5 space-y-0.5">
                              {getSouthParkMeleeDef(southParkMelee).comboSummary.map((line) => (
                                <div key={line} className="truncate">
                                  {line}
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-800/80 space-y-2">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-xs font-semibold text-amber-200">
                                South Park Ranged (F / KP4 / RB)
                              </span>
                              <span className="text-[10px] text-slate-400 truncate">
                                {getSouthParkRangedDef(southParkRanged).episodeRef}
                              </span>
                            </div>
                            <div className="relative">
                              <select
                                aria-label="South Park Ranged Weapon"
                                value={southParkRanged}
                                onChange={(e) => handleSelectSouthParkRanged(e.target.value as SouthParkRangedId)}
                                className="w-full h-9 pl-3 pr-8 rounded-md bg-slate-950 border border-slate-700 hover:border-sky-400/70 text-xs font-semibold text-white appearance-none cursor-pointer transition-colors"
                              >
                                {SOUTH_PARK_RANGED_WEAPONS.map((w) => {
                                  const isBoysSignature =
                                    SOUTH_PARK_BOY_SIGNATURE_LOADOUTS[southParkBoy].ranged === w.id;
                                  return (
                                    <option key={w.id} value={w.id} className="bg-slate-950 text-slate-100">
                                      {w.name}
                                      {isBoysSignature ? ` (${SOUTH_PARK_BOYS[southParkBoy].shortName} Signature)` : ''}
                                    </option>
                                  );
                                })}
                              </select>
                              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
                            </div>
                            <p className="text-[11px] text-slate-400 truncate">
                              {getSouthParkRangedDef(southParkRanged).tagline}
                            </p>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="pt-2 border-t border-slate-800/80 space-y-2">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-200">
                                Melee Weapon ({MELEE_WEAPONS.length} Styles)
                              </span>
                              <span className="text-[11px] text-sky-300 truncate">
                                {getMeleeWeaponDef(playerMeleeWeapons[0]).shortLabel}
                              </span>
                            </div>
                            <div className="relative">
                              <select
                                aria-label="Select Melee Weapon"
                                value={playerMeleeWeapons[0]}
                                onChange={(e) =>
                                  handleSelectPlayerMelee(0, e.target.value as MeleeWeaponId)
                                }
                                className="w-full h-9 pl-3 pr-8 rounded-md bg-slate-950 border border-slate-700 hover:border-sky-400/70 text-xs font-semibold text-white appearance-none cursor-pointer transition-colors"
                              >
                                {MELEE_WEAPONS.map((w) => (
                                  <option key={w.id} value={w.id} className="bg-slate-950 text-slate-100">
                                    {w.name} — {w.tagline}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
                            </div>
                            <div className="text-[11px] text-slate-400 bg-slate-950/60 border border-slate-800/80 rounded px-2.5 py-1.5 space-y-0.5">
                              {getMeleeWeaponDef(playerMeleeWeapons[0]).comboSummary.map((line) => (
                                <div key={line} className="truncate">
                                  {line}
                                </div>
                              ))}
                            </div>
                          </div>

                          {menuTab === 'dark_souls' ? (
                            <div className="pt-2 border-t border-slate-800/80 space-y-2.5">
                              <div className="rounded-md bg-rose-950/35 border border-rose-500/40 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                                <span className="font-semibold text-rose-200 flex items-center gap-1.5">
                                  <Shield className="w-3.5 h-3.5 text-rose-400" />
                                  <span>Ranged Firearms Disabled in Dark Souls Mode</span>
                                </span>
                                <span className="text-[11px] text-rose-300/90">
                                  Melee · Parry · Riposte
                                </span>
                              </div>

                              <div className="rounded-md bg-slate-950/70 border border-slate-800 p-3 space-y-2.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-semibold text-slate-200">
                                    Dark Souls Custom Controls
                                  </span>
                                  <span className="text-[11px] text-amber-300">
                                    Dash = Jump Back
                                  </span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                  <div>
                                    <span className="text-[11px] text-slate-400 block mb-1">
                                      Gamepad / Attack Scheme
                                    </span>
                                    <div className="grid grid-cols-2 gap-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleUpdateDarkSoulsControls({
                                            ...darkSoulsControls,
                                            scheme: 'souls_shoulder',
                                          })
                                        }
                                        className={`py-1.5 px-2 rounded border text-[11px] font-semibold cursor-pointer ${
                                          darkSoulsControls.scheme === 'souls_shoulder'
                                            ? 'bg-slate-800 border-rose-400/70 text-white'
                                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                                        }`}
                                      >
                                        Souls RB/RT
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleUpdateDarkSoulsControls({
                                            ...darkSoulsControls,
                                            scheme: 'classic_backstep',
                                          })
                                        }
                                        className={`py-1.5 px-2 rounded border text-[11px] font-semibold cursor-pointer ${
                                          darkSoulsControls.scheme === 'classic_backstep'
                                            ? 'bg-slate-800 border-rose-400/70 text-white'
                                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                                        }`}
                                      >
                                        Classic X/Y
                                      </button>
                                    </div>
                                  </div>

                                  <div>
                                    <span className="text-[11px] text-slate-400 block mb-1">
                                      Evade Input (Shift / B)
                                    </span>
                                    <div className="grid grid-cols-2 gap-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleUpdateDarkSoulsControls({
                                            ...darkSoulsControls,
                                            dodgeStyle: 'jump_back_only',
                                          })
                                        }
                                        className={`py-1.5 px-2 rounded border text-[11px] font-semibold cursor-pointer ${
                                          darkSoulsControls.dodgeStyle === 'jump_back_only'
                                            ? 'bg-slate-800 border-rose-400/70 text-white'
                                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                                        }`}
                                      >
                                        Jump Back Only
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleUpdateDarkSoulsControls({
                                            ...darkSoulsControls,
                                            dodgeStyle: 'backstep_and_roll',
                                          })
                                        }
                                        className={`py-1.5 px-2 rounded border text-[11px] font-semibold cursor-pointer ${
                                          darkSoulsControls.dodgeStyle === 'backstep_and_roll'
                                            ? 'bg-slate-800 border-rose-400/70 text-white'
                                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                                        }`}
                                      >
                                        Backstep + Roll
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-slate-400">Estus Key:</span>
                                    {(
                                      [
                                        { id: 'KeyQ', label: 'Q' },
                                        { id: 'KeyR', label: 'R' },
                                        { id: 'KeyU', label: 'U' },
                                      ] as const
                                    ).map((k) => (
                                      <button
                                        key={k.id}
                                        type="button"
                                        onClick={() =>
                                          handleUpdateDarkSoulsControls({
                                            ...darkSoulsControls,
                                            flaskKey: k.id,
                                          })
                                        }
                                        className={`px-2 py-1 rounded border font-mono-num font-bold cursor-pointer ${
                                          darkSoulsControls.flaskKey === k.id
                                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                                        }`}
                                      >
                                        {k.label}
                                      </button>
                                    ))}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateDarkSoulsControls({
                                        ...darkSoulsControls,
                                        autoFaceEnemy: !darkSoulsControls.autoFaceEnemy,
                                      })
                                    }
                                    className={`px-2.5 py-1 rounded border font-semibold cursor-pointer ${
                                      darkSoulsControls.autoFaceEnemy
                                        ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                                    }`}
                                  >
                                    Auto-Face Lock: {darkSoulsControls.autoFaceEnemy ? 'ON' : 'OFF'}
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="pt-2 border-t border-slate-800/80 space-y-2">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-200">
                                  Ranged Weapon ({RANGED_WEAPONS.length} Firearms · F / KP4 / RB)
                                </span>
                                <span className="text-[11px] text-amber-300 truncate">
                                  {getRangedWeaponDef(playerRangedWeapons[0]).shortLabel}
                                </span>
                              </div>
                              <div className="relative">
                                <select
                                  aria-label="Select Ranged Weapon"
                                  value={playerRangedWeapons[0]}
                                  onChange={(e) =>
                                    handleSelectPlayerRanged(0, e.target.value as RangedWeaponId)
                                  }
                                  className="w-full h-9 pl-3 pr-8 rounded-md bg-slate-950 border border-slate-700 hover:border-amber-400/70 text-xs font-semibold text-white appearance-none cursor-pointer transition-colors"
                                >
                                  {RANGED_WEAPONS.map((w) => (
                                    <option key={w.id} value={w.id} className="bg-slate-950 text-slate-100">
                                      {w.name} — {w.tagline}
                                    </option>
                                  ))}
                                </select>
                                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
                              </div>
                              <p className="text-[11px] text-slate-400 truncate">
                                {getRangedWeaponDef(playerRangedWeapons[0]).tagline}
                              </p>
                            </div>
                          )}
                        </>
                      )}

                      <div className="pt-2 border-t border-slate-800/80">
                        <ControllerSlotSelector
                          slotIndex={0}
                          value={playerInputs[0]}
                          colorHex={
                            menuTab === 'mega_sonic'
                              ? MEGA_SONIC_HEROES[megaSonicHero].primaryColor
                              : selectedBossEntry
                                ? selectedBossEntry.accentHex
                                : selectedThemedHero
                                  ? selectedThemedHero.accentHex
                                  : menuTab === 'south_park'
                                    ? SOUTH_PARK_BOYS[southParkBoy].accentHex
                                    : (FIGHTER_COLORS.find((c) => c.id === p1Color)?.hex ?? '#38bdf8')
                          }
                          colorName={
                            menuTab === 'mega_sonic'
                              ? MEGA_SONIC_HEROES[megaSonicHero].name
                              : selectedBossEntry
                                ? selectedBossEntry.name
                                : selectedThemedHero
                                  ? selectedThemedHero.name
                                  : menuTab === 'south_park'
                                    ? SOUTH_PARK_BOYS[southParkBoy].name
                                    : (FIGHTER_COLORS.find((c) => c.id === p1Color)?.name ?? 'Neon Blue')
                          }
                          connectedPads={connectedPads}
                          detectingSlot={detectingSlot}
                          onStartDetect={setDetectingSlot}
                          onCancelDetect={() => setDetectingSlot(null)}
                          onChange={(src) => handleSelectPlayerInput(0, src)}
                          showKeyboardOptions={true}
                          allowAuto={true}
                        />
                      </div>
                    </>
                  )}

                  <button
                    type="button"
                    data-start="true"
                    onClick={handleStartSelectedMode}
                    className={`w-full py-3 px-4 rounded-lg font-semibold text-sm transition-all cursor-pointer whitespace-nowrap ${
                      menuTab === 'dark_souls' ? 'sv-cta-secondary' : 'sv-cta-primary'
                    }`}
                  >
                    {menuTab === 'survival' && 'Start Survival'}
                    {menuTab === 'story' && 'Start Story Stages'}
                    {menuTab === 'roguelike' && 'Start Roguelike Run'}
                    {menuTab === 'dark_souls' && 'Enter the Abyss (30 Floors · 10 Bosses)'}
                    {menuTab === 'south_park' && `Enter South Park (${SOUTH_PARK_BOYS[southParkBoy].shortName})`}
                    {menuTab === 'mega_sonic' &&
                      `Start ${MEGA_SONIC_HEROES[megaSonicHero].name} (Act ${megaSonicStartStage})`}
                    {menuTab === 'vectormon' && 'Launch Vectormon Handheld'}
                    {activeMenuUniverse &&
                      `Enter ${activeMenuUniverse.shortLabel} (${selectedThemedHero?.name ?? activeMenuUniverse.heroes[0].name})`}
                    {menuTab === 'coop' &&
                      (coopSubMode === 'coop_roguelike'
                        ? `Start ${localPlayerCount}P Co-Op Roguelike`
                        : coopSubMode === 'coop_survival'
                          ? `Start ${localPlayerCount}P Co-Op Survival`
                          : `Start ${localPlayerCount}P Co-Op Story`)}
                    {menuTab === 'pvp' &&
                      (localPlayerCount === 2
                        ? 'Start PvP Match'
                        : `Start ${localPlayerCount}P PvP Brawl`)}
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 pt-3.5 border-t border-slate-800/90 flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs text-slate-400">
              {menuTab === 'coop' || menuTab === 'pvp' ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>
                    <strong className="text-slate-200">KB WASD:</strong> Move · Space · L-Shift Dash · J/K/L Atk · F/U Shoot
                  </span>
                  <span>
                    <strong className="text-slate-200">KB Arrows:</strong> Move/Jump/Block · Numpad 0/1/2/3/4
                  </span>
                  <span>
                    <strong className="text-slate-200">XInput:</strong> L-Stick · A Jump · X/Y/RT Atk · RB Shoot · B Dash · LB/LT Block
                  </span>
                </div>
              ) : menuTab === 'dark_souls' ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-rose-300 font-medium">Dark Souls Controls:</span>
                  <span>A/D Move</span>
                  <span>W/Space/A Jump</span>
                  <span>Shift/B Jump Back</span>
                  <span>S/LB Guard+Parry</span>
                  <span>{darkSoulsControls.scheme === 'souls_shoulder' ? 'J/RB Light · K/RT Heavy' : 'J/X Light · K/Y Heavy'}</span>
                  <span>{flaskKeyShort}/X Estus Flask</span>
                </div>
              ) : menuTab === 'mega_sonic' ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-sky-300 font-medium">Mega &amp; Sonic Controls:</span>
                  <span>A/D or Arrows Move</span>
                  <span>Hold Space/W Jump &amp; Fly</span>
                  <span>
                    {megaSonicHero === 'mega'
                      ? 'J/F Buster (Hold Charge)'
                      : 'J/F Spin-Homing · Jump Stomp'}
                  </span>
                  <span>Shift Dash</span>
                  <span>Esc / P Pause</span>
                </div>
              ) : menuTab === 'vectormon' ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-amber-300 font-medium">Vectormon Controls:</span>
                  <span>WASD / Arrows Move</span>
                  <span>Z / Enter / Space A (Confirm)</span>
                  <span>X / Backspace B (Back)</span>
                  <span>Esc / Tab Start Menu</span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-slate-200 font-medium">Controls:</span>
                  <span>A/D / L-Stick Move</span>
                  <span>W/Space/A Jump</span>
                  <span>Shift/B Dash</span>
                  <span>S/LB Block</span>
                  <span>J/X Light</span>
                  <span>K/Y Heavy</span>
                  <span>F/KP4/RB Shoot</span>
                  <span>
                    {menuTab === 'south_park'
                      ? 'L/RT City Surge'
                      : activeMenuUniverse
                        ? `L/RT ${activeMenuUniverse.menuStyle.surgeLabel}`
                        : 'L/RT Surge'}
                  </span>
                </div>
              )}
              <div className="font-mono-num text-slate-300 shrink-0">
                Lifetime Kills: {records.lifetimeKills.toLocaleString()} · Max Combo: {records.bestCombo}x
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Roguelike Level-Up Draft Modal (or Waiting for Online Partner) */}
      {gameState === 'DRAFT_PICK' && !hud.draftPrompt && hud.draftWaitingSlot && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-6 bg-black/65 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#0e1118] border border-slate-800 rounded-xl p-6 text-center shadow-2xl">
            <p className="text-xs font-semibold text-sky-400">
              Level {hud.level} Upgrade
            </p>
            <h2 className="font-display text-3xl font-extrabold text-white mt-1">
              Player {hud.draftWaitingSlot} Selecting Upgrade
            </h2>
            <p className="mt-2 text-xs text-slate-400">
              Combat resumes once your partner picks a Tome, Relic, or Technique.
            </p>
          </div>
        </div>
      )}

      {gameState === 'DRAFT_PICK' && hud.draftPrompt && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-6 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-3xl bg-[#0e1118] border border-slate-800 rounded-xl p-6 md:p-7 shadow-2xl">
            <div className="flex items-baseline justify-between border-b border-slate-800 pb-4">
              <div>
                <p
                  className="text-xs font-semibold tracking-wide"
                  style={{ color: hud.draftPrompt.playerColorHex }}
                >
                  Player {hud.draftPrompt.playerSlot} ({hud.draftPrompt.playerColorName}) · Level {hud.draftPrompt.level}
                </p>
                <h2 className="font-display text-3xl font-extrabold text-white mt-0.5">
                  Choose an Upgrade
                </h2>
              </div>
              <span className="text-xs text-slate-400 font-mono-num">
                Press 1, 2, 3, D-Pad + A, or click
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
              {hud.draftPrompt.options.map((opt, idx) => {
                const rarityCol = RARITY_COLORS[opt.rarity];
                const isFocused = draftCursor === idx;
                return (
                  <button
                    key={opt.perk.id}
                    type="button"
                    onMouseEnter={() => setDraftCursor(idx as 0 | 1 | 2)}
                    onClick={() => engineRef.current?.selectDraftChoice(idx)}
                    className={`text-left bg-slate-900/85 hover:bg-slate-800/90 border rounded-lg p-4 flex flex-col justify-between transition-all cursor-pointer ${
                      isFocused ? 'ring-2 ring-white/80 bg-slate-800/90' : ''
                    }`}
                    style={{ borderColor: rarityCol }}
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider mb-2">
                        <span style={{ color: rarityCol }}>{opt.rarity}</span>
                        <span className="text-slate-400">
                          {opt.perk.category} · Lv.{opt.nextLevel}
                        </span>
                      </div>
                      <h3 className="font-display text-xl font-bold text-white leading-tight">
                        {opt.perk.name}
                      </h3>
                      <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                        {opt.formattedDescription}
                      </p>
                    </div>
                    <div className="mt-4 pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs font-mono-num">
                      <span className="text-slate-400">[{idx + 1}] Select</span>
                      <span style={{ color: rarityCol }}>Equip</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Stage Clear Banner */}
      {gameState === 'STAGE_CLEAR' && !hud.activeReward && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
          <div className="bg-[#0e1118]/90 backdrop-blur-md border border-emerald-500/50 rounded-xl px-8 py-5 text-center shadow-2xl">
            <p className="text-xs font-semibold tracking-wider text-emerald-400">
              {isDarkSoulsHud
                ? `Abyss Floor ${hud.waveOrStage} / ${hud.darkSoulsMaxFloors ?? 30} Complete`
                : isSouthParkHud
                  ? `Episode ${hud.waveOrStage} Complete`
                  : `Stage ${hud.waveOrStage} Complete`}
            </p>
            <h2 className="font-display text-4xl font-extrabold text-white mt-0.5">
              {hud.stageTitle} Cleared
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              {isDarkSoulsHud
                ? `Descending to Floor ${hud.waveOrStage + 1} · Stamina & Vitality Steadied`
                : isSouthParkHud
                  ? `Next Up: Episode ${hud.waveOrStage + 1} · +20% Vitality Restored`
                  : `Advancing to Stage ${hud.waveOrStage + 1} · +20% Vitality Restored`}
            </p>
          </div>
        </div>
      )}

      {/* PvP Round Over Banner */}
      {gameState === 'ROUND_OVER' && hud.roundWinnerSlot && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
          <div className="bg-[#0e1118]/90 backdrop-blur-md border border-slate-700 rounded-xl px-8 py-5 text-center shadow-2xl">
            <p className="text-xs font-semibold tracking-wider text-slate-400">
              Round {hud.pvpRound} Knockout
            </p>
            <h2
              className="font-display text-4xl font-extrabold mt-0.5"
              style={{ color: hud.players[hud.roundWinnerSlot - 1]?.colorHex ?? '#ffffff' }}
            >
              Player {hud.roundWinnerSlot} Wins Round
            </h2>
            <p className="text-xs text-slate-300 mt-1 font-mono-num">
              {hud.players.map((pl) => `P${pl.slot}: ${pl.pvpWins}`).join(' · ')}
            </p>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {gameState === 'PAUSED' && (
        <div
          data-sv-menu-overlay="true"
          className="fixed inset-0 z-30 flex items-center justify-center p-6 bg-black/65 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm bg-[#0e1118] border border-slate-800 rounded-xl p-6 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-bold text-white">
              {isOnlineSession ? 'Online Match Menu' : 'Game Paused'}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {isPvpHud
                ? `${isOnlineSession ? 'Online' : 'Local'} PvP · Round ${hud.pvpRound}`
                : isDarkSoulsHud
                  ? `Dark Souls · Floor ${hud.waveOrStage}/${hud.darkSoulsMaxFloors ?? 30} (${difficultyLabel})`
                  : isSouthParkHud
                    ? `South Park · Episode ${hud.waveOrStage} (${difficultyLabel})`
                    : activeHudUniverse
                      ? `${activeHudUniverse.shortLabel} · Stage ${hud.waveOrStage} (${difficultyLabel})`
                      : isRoguelikeHud
                        ? `Roguelike · Stage ${hud.waveOrStage} (Lv.${hud.level})`
                        : hud.mode === 'survival' || hud.mode === 'coop_survival'
                          ? `Survival · Wave ${hud.waveOrStage}`
                          : `Story · Stage ${hud.waveOrStage}`}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleTogglePause}
                className="w-full py-2.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
              >
                {isOnlineSession ? 'Resume View' : 'Resume Fight'}
              </button>
              {!isSouthParkHud && (
                <button
                  type="button"
                  disabled={isReducedFlashing}
                  onClick={handleToggleMmtm}
                  className="w-full py-2 px-4 rounded-lg bg-slate-900 border border-slate-700 hover:border-emerald-400/70 disabled:opacity-50 disabled:cursor-not-allowed text-slate-200 font-medium text-xs transition-colors cursor-pointer"
                >
                  {isReducedFlashing
                    ? 'MMTM Background: Disabled (Reduced Flashing)'
                    : `MMTM Background: ${mmtmSettings.enabled ? 'ON' : 'OFF'}`}
                </button>
              )}
              {isOnlineSession ? (
                <>
                  {isOnlineHost && (
                    <button
                      type="button"
                      onClick={() => onlineClientRef.current?.returnLobby()}
                      className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm transition-colors cursor-pointer"
                    >
                      Return Both to Lobby
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleLeaveOnlineRoom}
                    className="w-full py-2.5 px-4 rounded-lg bg-transparent border border-slate-700 hover:border-slate-500 text-slate-300 font-medium text-sm transition-colors cursor-pointer"
                  >
                    Leave Room
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handlePlayAgain}
                    className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm transition-colors cursor-pointer"
                  >
                    Restart Match
                  </button>
                  <button
                    type="button"
                    onClick={handleReturnTitle}
                    className="w-full py-2.5 px-4 rounded-lg bg-transparent border border-slate-700 hover:border-slate-500 text-slate-300 font-medium text-sm transition-colors cursor-pointer"
                  >
                    Main Menu
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Game Over / Match Summary Modal */}
      {gameState === 'GAME_OVER' && summary && (
        <div
          data-sv-menu-overlay="true"
          className="fixed inset-0 z-30 flex items-center justify-center p-6 bg-black/75 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg bg-[#0e1118] border border-slate-800 rounded-xl p-6 md:p-8 shadow-2xl">
            {summary.mode === 'pvp' && summary.pvpWinnerSlot ? (
              <>
                <div className="border-b border-slate-800 pb-4">
                  <p className="text-xs font-medium text-slate-400">
                    Local {summary.playerCount && summary.playerCount > 2 ? `${summary.playerCount}P Free-For-All` : 'PvP'} · {summary.stageTitle}
                  </p>
                  <h2
                    className="font-display text-4xl font-extrabold mt-0.5"
                    style={{
                      color: hud.players[summary.pvpWinnerSlot - 1]?.colorHex ?? '#38bdf8',
                    }}
                  >
                    Player {summary.pvpWinnerSlot} Wins Match
                  </h2>
                </div>

                {summary.pvpStandings && summary.pvpStandings.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-5 border-b border-slate-800 font-mono-num">
                    {summary.pvpStandings.map((st) => (
                      <div key={st.slot}>
                        <div className="text-xs text-slate-400 flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-xs shrink-0"
                            style={{ backgroundColor: st.colorHex }}
                          />
                          <span>P{st.slot} ({st.colorName})</span>
                        </div>
                        <div className="text-2xl font-bold text-white mt-0.5">
                          {st.wins} {st.wins === 1 ? 'Win' : 'Wins'}
                        </div>
                      </div>
                    ))}
                    <div>
                      <div className="text-xs text-slate-400">Match Time</div>
                      <div className="text-2xl font-bold text-sky-400 mt-0.5">
                        {formatTime(summary.elapsedSeconds)}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-4 py-5 border-b border-slate-800 font-mono-num">
                    <div>
                      <div className="text-xs text-slate-400">P1 ({summary.p1ColorName})</div>
                      <div className="text-2xl font-bold text-white mt-0.5">
                        {summary.pvpWins?.[0] ?? 0} Wins
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">P2 ({summary.p2ColorName})</div>
                      <div className="text-2xl font-bold text-white mt-0.5">
                        {summary.pvpWins?.[1] ?? 0} Wins
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Match Time</div>
                      <div className="text-2xl font-bold text-sky-400 mt-0.5">
                        {formatTime(summary.elapsedSeconds)}
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : summary.mode === 'dark_souls' ? (
              <>
                <div className="border-b border-slate-800 pb-4">
                  <p className="text-xs font-medium text-rose-400">
                    Dark Souls Gauntlet · {getDifficultyConfig(summary.difficulty ?? difficulty).label} · Floor {summary.waveOrStage}/30 ({summary.stageTitle})
                  </p>
                  <h2
                    className={`font-display text-4xl font-extrabold mt-0.5 ${
                      summary.victory ? 'text-amber-300' : 'text-rose-400'
                    }`}
                  >
                    {summary.victory ? 'ABYSS CONQUERED' : 'YOU DIED'}
                  </h2>
                  {summary.victory ? (
                    <div className="mt-3 rounded-lg bg-amber-950/30 border border-amber-500/40 px-3.5 py-2.5 text-xs text-amber-100 leading-relaxed">
                      <strong className="text-amber-300 block mb-0.5">
                        Lord Malakor Vanquished — 30/30 Floors Cleared
                      </strong>
                      The First Abyssal Gauntlet is broken. More Bosses, Deeper Realms &amp; Chapters Coming Soon!
                    </div>
                  ) : (
                    (summary.isNewBestScore || summary.isNewBestProgress) && (
                      <p className="mt-1.5 text-xs font-semibold text-amber-400">
                        New Personal Abyss Record Achieved
                      </p>
                    )
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-5 border-b border-slate-800 font-mono-num">
                  <div>
                    <div className="text-xs text-slate-400">Floor Reached</div>
                    <div className="text-xl font-bold text-white mt-0.5">
                      {summary.waveOrStage} / 30
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Souls Claimed</div>
                    <div className="text-xl font-bold text-amber-300 mt-0.5">
                      {(summary.soulsCollected ?? 0).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Final Score</div>
                    <div className="text-xl font-bold text-white mt-0.5">
                      {summary.score.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Time</div>
                    <div className="text-xl font-bold text-sky-400 mt-0.5">
                      {formatTime(summary.elapsedSeconds)}
                    </div>
                  </div>
                </div>

                <div className="py-4 text-xs text-slate-400 font-mono-num flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span>End Build:</span>
                  <span className="text-slate-200">{summary.finalMaxHp} Max HP</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-200">{summary.finalDamage} DMG</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-200">{summary.flasksUsed ?? 0} Flasks Used</span>
                  {(summary.transformTier ?? 0) > 1 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-300">Mode {summary.transformTier}</span>
                    </>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="border-b border-slate-800 pb-4">
                  <p className="text-xs font-medium text-rose-400">
                    {summary.mode === 'south_park'
                      ? `South Park · Episode ${summary.waveOrStage} (${summary.stageTitle})${
                          summary.southParkBoy
                            ? ` · ${SOUTH_PARK_BOYS[summary.southParkBoy].shortName}`
                            : ''
                        }`
                      : isThemedUniverseMode(summary.mode)
                        ? `${THEMED_UNIVERSES[summary.mode].shortLabel} · Stage ${summary.waveOrStage} (${summary.stageTitle})`
                        : summary.mode === 'roguelike' || summary.mode === 'coop_roguelike'
                          ? `${summary.mode === 'coop_roguelike' ? `${summary.playerCount ?? 2}P Co-Op ` : ''}Roguelike · Stage ${summary.waveOrStage} (Lv.${summary.finalLevel ?? 1})`
                          : summary.mode === 'survival' || summary.mode === 'coop_survival'
                            ? `${summary.mode === 'coop_survival' ? `${summary.playerCount ?? 2}P Co-Op ` : ''}Survival · Wave ${summary.waveOrStage}`
                            : `${summary.mode === 'coop_story' ? `${summary.playerCount ?? 2}P Co-Op ` : ''}Story · Stage ${summary.waveOrStage} (${summary.stageTitle})`}
                    {summary.difficulty ? ` · ${getDifficultyConfig(summary.difficulty).label}` : ''}
                  </p>
                  <h2 className="font-display text-4xl font-extrabold text-white mt-0.5">
                    {summary.mode === 'south_park' && summary.southParkBoy === 'kenny'
                      ? 'OMG! They Killed Kenny!'
                      : summary.mode === 'south_park'
                        ? 'Respect My Authoritah!'
                        : isThemedUniverseMode(summary.mode)
                          ? `${THEMED_UNIVERSES[summary.mode].shortLabel} Run Complete`
                          : 'Fighter Down'}
                  </h2>
                  {(summary.isNewBestScore || summary.isNewBestProgress) && (
                    <p className="mt-1.5 text-xs font-semibold text-amber-400">
                      New Personal Record Achieved
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-5 border-b border-slate-800 font-mono-num">
                  <div>
                    <div className="text-xs text-slate-400">Final Score</div>
                    <div className="text-xl font-bold text-white mt-0.5">
                      {summary.score.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Enemies Defeated</div>
                    <div className="text-xl font-bold text-white mt-0.5">{summary.kills}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Max Combo</div>
                    <div className="text-xl font-bold text-amber-400 mt-0.5">{summary.maxCombo}x</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Time Survived</div>
                    <div className="text-xl font-bold text-sky-400 mt-0.5">
                      {formatTime(summary.elapsedSeconds)}
                    </div>
                  </div>
                </div>

                <div className="py-4 text-xs text-slate-400 font-mono-num flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span>End Build:</span>
                  <span className="text-slate-200">{summary.finalMaxHp} Max HP</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-200">{summary.finalDamage} DMG</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-200">{summary.finalArmorPct}% Armor</span>
                  {summary.mode !== 'south_park' && (summary.transformTier ?? 0) > 1 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-300">Mode {summary.transformTier}</span>
                    </>
                  )}
                </div>
              </>
            )}

            {isLocalOnlyMode(summary.mode) ? (
              <div className="mt-2 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-400">
                  Tracked locally on this device.
                </span>
                <button
                  type="button"
                  onClick={() => handleOpenLeaderboards('survival_time')}
                  className="py-1.5 px-3 rounded-md bg-slate-900 border border-slate-700 hover:border-amber-400/70 text-amber-300 font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Records</span>
                </button>
              </div>
            ) : summary.mode !== 'pvp' && (
              <div className="mt-2 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span
                  className={
                    submissionState === 'submitted'
                      ? 'text-emerald-400 font-medium'
                      : submissionState === 'error'
                        ? 'text-rose-400'
                        : 'text-slate-400'
                  }
                >
                  {submissionState === 'submitting'
                    ? 'Verifying & posting run to global leaderboard...'
                    : submissionMessage ||
                      (authUser
                        ? 'Ready to post run.'
                        : 'Saved locally on this device. Sign in anytime to post.')}
                </span>

                <div className="flex items-center gap-2">
                  {!authUser && dbAvailable && (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void handleSignIn(summary, lastLocalRunId)}
                      className="py-1.5 px-3 rounded-md bg-slate-800 hover:bg-slate-700 text-sky-300 font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      {authBusy ? 'Signing In...' : 'Sign In & Post'}
                    </button>
                  )}
                  {authUser && submissionState === 'error' && (
                    <button
                      type="button"
                      onClick={() => void handleSubmitRun(summary, lastLocalRunId)}
                      className="py-1.5 px-3 rounded-md bg-slate-800 hover:bg-slate-700 text-sky-300 font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Retry Post
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleOpenLeaderboards(categoryForMode(summary.mode))}
                    className="py-1.5 px-3 rounded-md bg-slate-900 border border-slate-700 hover:border-amber-400/70 text-amber-300 font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    <span>Rankings</span>
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-col sm:flex-row gap-3">
              {isOnlineSession ? (
                <>
                  {isOnlineHost ? (
                    <>
                      <button
                        type="button"
                        onClick={handlePlayAgain}
                        className="flex-1 py-2.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Rematch</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onlineClientRef.current?.returnLobby()}
                        className="py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Room Lobby
                      </button>
                    </>
                  ) : (
                    <div className="flex-1 py-2.5 px-4 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 text-xs flex items-center justify-center">
                      Waiting for host to rematch or return to lobby...
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleLeaveOnlineRoom}
                    className="py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Leave Room
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handlePlayAgain}
                    className="flex-1 py-2.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Play Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReturnTitle}
                    className="py-2.5 px-5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Main Menu
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <LeaderboardModal
        open={leaderboardOpen}
        initialCategory={leaderboardCategory}
        isSignedIn={Boolean(authUser)}
        profile={profile}
        authBusy={authBusy}
        dbAvailable={dbAvailable}
        localRuns={localRuns}
        localRecords={records}
        submittingRunId={submittingRunId}
        submittingAll={submittingAll}
        syncError={syncError}
        onClose={() => setLeaderboardOpen(false)}
        onSignIn={() =>
          void handleSignIn(gameState === 'GAME_OVER' ? summary : null, lastLocalRunId)
        }
        onSignOut={() => void handleSignOut()}
        onProfileUpdated={(updated) => setProfile(updated)}
        onSubmitLocalRun={(runId) => void handleSubmitLocalRun(runId)}
        onSubmitAllPending={() => void handleSubmitAllPending()}
        onDeleteLocalRun={handleDeleteLocalRun}
        onClearSyncedRuns={handleClearSyncedRuns}
        onDbStatusDetected={(available) => setDbAvailable(available)}
      />

      <MenuThemeModal
        open={!shutdownComplete && themeModalOpen && gameState === 'TITLE_MENU'}
        theme={menuTheme}
        onChange={handleUpdateMenuTheme}
        onClose={() => setThemeModalOpen(false)}
      />

      <MusicJukeboxModal
        open={!shutdownComplete && musicJukeboxOpen && gameState === 'TITLE_MENU'}
        muted={records.muted}
        selectedBank={musicPreference}
        activeTheme={hud.musicTheme ?? 'arcade'}
        activeTrackIndex={hud.musicTrackIndex ?? 0}
        nowPlayingTitle={hud.musicTrackTitle ?? 'Arcade · Game Music 001'}
        onSelectTrack={(entry, lockToBank) => {
          engineRef.current?.audio.unlock();
          setMusicPreferenceState(lockToBank);
          setRecords(setMusicPreference(lockToBank));
          setMusicTrackIndex(entry.trackIndex);
          setRecords(setMusicTrackIndexPreference(entry.trackIndex));
          engineRef.current?.selectCatalogTrack(entry.theme, entry.trackIndex);
        }}
        onSelectBankPreference={(pref) => {
          engineRef.current?.audio.unlock();
          setMusicPreferenceState(pref);
          setRecords(setMusicPreference(pref));
          engineRef.current?.setMusicPreference(pref);
        }}
        onStepTrack={(delta) => {
          engineRef.current?.audio.unlock();
          engineRef.current?.skipCatalogTrack(delta, true);
        }}
        onToggleMute={handleToggleMute}
        onResetAutoMode={() => {
          setMusicPreferenceState('arcade');
          setRecords(setMusicPreference('arcade'));
          engineRef.current?.clearMenuJukeboxOverride(menuTab);
        }}
        onClose={() => setMusicJukeboxOpen(false)}
      />

      <DailyChallengesModal
        open={!shutdownComplete && dailyModalOpen && gameState === 'TITLE_MENU'}
        audio={engineRef.current?.audio ?? null}
        reducedFlashing={isReducedFlashing}
        onClose={() => {
          setDailyModalOpen(false);
          setDailyState(loadDailyChallengesState());
        }}
        onStateUpdated={setDailyState}
      />

      <BossAvatarModal
        open={!shutdownComplete && bossAvatarModalOpen && gameState === 'TITLE_MENU'}
        compendium={bossCompendium}
        onSelectBoss={handleSelectBossAvatar}
        onClose={() => setBossAvatarModalOpen(false)}
      />

      <BossStatsModal
        open={!shutdownComplete && bossStatsModalOpen && gameState === 'TITLE_MENU'}
        compendium={bossCompendium}
        onClose={() => setBossStatsModalOpen(false)}
      />

      <BossGalleryModal
        open={!shutdownComplete && bossGalleryModalOpen && gameState === 'TITLE_MENU'}
        muted={records.muted}
        compendium={bossCompendium}
        playingBossId={galleryPlayingBossId}
        nowPlayingTitle={hud.musicTrackTitle ?? 'Boss Theme'}
        onPlayBossTheme={(entry) => {
          engineRef.current?.audio.unlock();
          const primaryMode = getBossGalleryPrimaryMode(entry);
          engineRef.current?.previewBossTheme(entry.id, primaryMode, entry.name);
          setGalleryPlayingBossId(entry.id);
        }}
        onStopBossTheme={() => {
          setGalleryPlayingBossId(null);
          engineRef.current?.clearBossThemePreview(menuTab);
        }}
        onPlayShoutChime={() => {
          engineRef.current?.audio.unlock();
          engineRef.current?.audio.playSlotTick();
        }}
        onToggleMute={handleToggleMute}
        onClose={() => {
          setBossGalleryModalOpen(false);
          if (galleryPlayingBossId) {
            setGalleryPlayingBossId(null);
            engineRef.current?.clearBossThemePreview(menuTab);
          }
        }}
      />

      <AboutEasterEggModal
        open={!shutdownComplete && aboutModalOpen && gameState === 'TITLE_MENU'}
        audio={engineRef.current?.audio ?? null}
        reducedFlashing={isReducedFlashing}
        onClose={() => setAboutModalOpen(false)}
      />

      {!shutdownComplete && shutdownConfirmOpen && gameState === 'TITLE_MENU' && (
        <div
          data-sv-menu-overlay="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-xl bg-[#0e1118] border border-slate-700 p-6 shadow-2xl text-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
                <Power className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-white leading-tight">
                  Shut Down STRIKEVECTOR?
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Clean exit &amp; resource teardown
                </p>
              </div>
            </div>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed">
              This will save your settings, disconnect active rooms, stop the audio and WebGL2 engine, and cleanly shut down the local server process.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={shuttingDown}
                onClick={() => setShutdownConfirmOpen(false)}
                className="h-10 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={shuttingDown}
                onClick={() => void handleConfirmShutdown()}
                className="h-10 px-4 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Power className="w-4 h-4" />
                <span>{shuttingDown ? 'Shutting Down...' : 'Confirm Shutdown'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {shutdownComplete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-[#07090f]">
          <div className="w-full max-w-md rounded-xl bg-[#0e1118] border border-slate-800 p-7 shadow-2xl text-center">
            <div className="mx-auto w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Power className="w-6 h-6" />
            </div>
            <h1 className="font-display text-3xl font-extrabold text-white mt-4">
              STRIKEVECTOR Shut Down
            </h1>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              {shutdownComplete.detail}
            </p>
            <div className="mt-4 rounded-lg bg-slate-950/80 border border-slate-800 p-3 text-left text-xs text-slate-400 space-y-1">
              <div>• Preferences &amp; local records saved</div>
              <div>• WebGL2 renderer, audio engine &amp; sockets closed</div>
              <div>
                •{' '}
                {shutdownComplete.serverStopped
                  ? 'Local host server exited cleanly (port 3000 released)'
                  : 'Remote host kept running; local client session stopped'}
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-4">
              You can safely close this browser window or tab now.
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => window.close()}
                className="h-10 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold transition-colors cursor-pointer"
              >
                Close Tab
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="h-10 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Reload</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
