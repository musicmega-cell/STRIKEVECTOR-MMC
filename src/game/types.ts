import type { DarkSoulsControlsConfig, DifficultyId } from './difficulty';
import type { InputSourceId } from './gamepad';
import type { MusicThemeId } from './musicTracks';
import type { DraftOption } from './perks';
import type {
  MeleeWeaponId,
  RangedWeaponId,
  SouthParkMeleeId,
  SouthParkRangedId,
} from './weapons';

export type ThemedUniverseId =
  | 'homestar'
  | 'dragon_ball'
  | 'matrix'
  | 'playstation'
  | 'nintendo'
  | 'xbox'
  | 'cyberpunk'
  | 'one_piece'
  | 'sega_genesis'
  | 'jujutsu_kaisen'
  | 'demon_slayer'
  | 'chainsaw_man'
  | 'hazbin_hotel'
  | 'hades'
  | 'hollow_knight'
  | 'jojo'
  | 'bleach'
  | 'arcane'
  | 'doom';

export type NonStandardGameModeId =
  | 'dark_souls'
  | 'south_park'
  | 'vampire_survivors'
  | 'mega_sonic'
  | 'vectormon'
  | ThemedUniverseId;

export type GameMode =
  | 'survival'
  | 'story'
  | 'roguelike'
  | 'dark_souls'
  | 'south_park'
  | 'vampire_survivors'
  | 'mega_sonic'
  | 'vectormon'
  | ThemedUniverseId
  | 'coop_survival'
  | 'coop_story'
  | 'coop_roguelike'
  | 'pvp';

export type MegaSonicHeroId = 'mega' | 'sonic';
export type SouthParkBoyId = 'stan' | 'kyle' | 'cartman' | 'kenny';
export type MusicPreference = 'all' | MusicThemeId;

export type FighterColorId = 'cyan' | 'red' | 'green' | 'yellow' | 'violet' | 'orange';

export interface FighterColorOption {
  id: FighterColorId;
  name: string;
  hex: string;
  primaryHex: number;
  neonHex: number;
  softHex: number;
}

export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'DRAFT_PICK'
  | 'STAGE_CLEAR'
  | 'ROUND_OVER'
  | 'GAME_OVER';

export type EnemyArchetype =
  | 'rusher'
  | 'brute'
  | 'striker'
  | 'boss'
  | 'hollow'
  | 'dread_knight'
  | 'gargoyle';

export type PickupType = 'heal' | 'maxhp' | 'dmg' | 'armor' | 'xp';

export type FighterAction =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'dash'
  | 'backstep'
  | 'roll'
  | 'flask'
  | 'block'
  | 'powerup'
  | 'light1'
  | 'light2'
  | 'light3'
  | 'heavy'
  | 'airSlam'
  | 'special'
  | 'riposte'
  | 'hitstun'
  | 'staggered'
  | 'windup'
  | 'downed';

export interface RunModifiers {
  damageFlat: number;
  damageMult: number;
  maxHpFlat: number;
  armorPct: number;
  armorFlat: number;
  moveSpeedMult: number;
  critChance: number;
  lifestealOnKill: number;
}

export interface MoveSpec {
  id: FighterAction;
  label: string;
  startup: number;
  active: number;
  recovery: number;
  damageMult: number;
  knockbackX: number;
  knockbackY: number;
  hitstop: number;
  rangeX: number;
  rangeY: number;
  offsetX: number;
  offsetY: number;
  lungeVx: number;
  launches?: boolean;
  isArea?: boolean;
  energyGain: number;
}

export interface PlatformDef {
  x: number;
  y: number;
  w: number;
  h: number;
  oneWay: boolean;
}

export interface HazardDef {
  x: number;
  y: number;
  w: number;
  damage: number;
  interval: number;
}

export interface StagePalette {
  name: string;
  bgTop: number;
  bgBottom: number;
  gridColor: number;
  pillarColor: number;
  floorColor: number;
  platformFill: number;
  platformStroke: number;
  accent: number;
  hazardColor: number;
}

export interface StageConfig {
  stageNumber: number;
  themeIndex: number;
  title: string;
  palette: StagePalette;
  arenaWidth: number;
  arenaHeight: number;
  floorY: number;
  platforms: PlatformDef[];
  hazards: HazardDef[];
  enemyCount: number;
  hasBoss: boolean;
  isDarkSouls?: boolean;
  isBonfireFloor?: boolean;
  isSouthPark?: boolean;
  hasSnow?: boolean;
  hasDigitalRain?: boolean;
  southParkThemeId?: string;
  themedUniverseId?: ThemedUniverseId;
  diabloSeed?: number;
}

export type PlayerSlot = 1 | 2 | 3 | 4;

export interface BossHudInfo {
  name: string;
  subtitle?: string;
  hp: number;
  maxHp: number;
  accentHex?: string;
  isShielded?: boolean;
  shieldRatio?: number;
}

export type RewardEventKind = 'wave' | 'stage' | 'level' | 'boss' | 'jackpot' | 'streak' | 'milestone';

export interface RewardEventPayload {
  id: number;
  kind: RewardEventKind;
  title: string;
  subtitle: string;
  bonusScore: number;
  reels: [string, string, string];
  rewardEffect?: string;
  accentHex: string;
  fullScreen: boolean;
  rainColors?: string[];
}

export interface PlayerHudInfo {
  slot: PlayerSlot;
  nickname?: string;
  inputSource?: InputSourceId;
  colorHex: string;
  colorName: string;
  meleeWeapon?: MeleeWeaponId;
  rangedWeapon?: RangedWeaponId;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  energy: number;
  maxEnergy: number;
  baseDamage: number;
  armorPct: number;
  evasionPct: number;
  critChancePct: number;
  cursePct: number;
  downed: boolean;
  pvpEliminated?: boolean;
  bleedoutRemaining: number;
  reviveProgress: number;
  pvpWins: number;
  lastPickupLabel: string | null;
  perkCount: number;
  stamina?: number;
  maxStamina?: number;
  flaskCharges?: number;
  maxFlaskCharges?: number;
  transformTier?: number;
  transformName?: string;
  souls?: number;
  southParkBoy?: SouthParkBoyId;
  southParkMelee?: SouthParkMeleeId;
  southParkRanged?: SouthParkRangedId;
  themedUniverseHeroId?: string;
  themedHeroName?: string;
  surgeLabel?: string;
  bossAvatarName?: string;
  bossAvatarAccentHex?: string;
  isBroomOnly?: boolean;
}

export interface DraftPromptState {
  playerSlot: PlayerSlot;
  playerColorHex: string;
  playerColorName: string;
  level: number;
  options: DraftOption[];
}

export interface RunOptions {
  mode: GameMode;
  difficulty?: DifficultyId;
  darkSoulsControls?: DarkSoulsControlsConfig;
  southParkBoy?: SouthParkBoyId;
  southParkMelee?: SouthParkMeleeId;
  southParkRanged?: SouthParkRangedId;
  themedUniverseHeroId?: string;
  bossAvatarId?: string | null;
  musicPreference?: MusicPreference;
  musicTrackIndex?: number;
  playerCount?: PlayerSlot;
  p1Color: FighterColorId;
  p2Color: FighterColorId;
  playerColors?: FighterColorId[];
  playerInputs?: InputSourceId[];
  playerMeleeWeapons?: MeleeWeaponId[];
  playerRangedWeapons?: RangedWeaponId[];
  pvpRoundsToWin: number;
  pvpThemeIndex: number;
}

export interface HudSnapshot {
  gameState: GameState;
  mode: GameMode;
  difficulty?: DifficultyId;
  threatTier?: number;
  darkSoulsMaxFloors?: number;
  darkSoulsVictory?: boolean;
  players: PlayerHudInfo[];
  combo: number;
  comboTimerRatio: number;
  maxCombo: number;
  kills: number;
  score: number;
  scoreMultiplier?: number;
  jackpotMeter?: number;
  stageAccentHex?: string;
  stageBgHex?: string;
  activeReward?: RewardEventPayload | null;
  elapsedSeconds: number;
  waveOrStage: number;
  stageTitle: string;
  enemiesRemaining: number;
  boss: BossHudInfo | null;
  pvpRound: number;
  pvpRoundsToWin: number;
  roundWinnerSlot: PlayerSlot | null;
  xp: number;
  xpToNext: number;
  level: number;
  draftPrompt: DraftPromptState | null;
  draftWaitingSlot?: PlayerSlot | null;
  unlockedBossCount?: number;
  musicTrackTitle?: string;
  musicTheme?: MusicThemeId;
  musicTrackIndex?: number;
}

export interface PvpStanding {
  slot: PlayerSlot;
  colorName: string;
  colorHex: string;
  wins: number;
}

export interface RunSummary {
  mode: GameMode;
  difficulty?: DifficultyId;
  victory?: boolean;
  southParkBoy?: SouthParkBoyId;
  playerCount?: number;
  kills: number;
  score: number;
  maxCombo: number;
  elapsedSeconds: number;
  waveOrStage: number;
  stageTitle: string;
  finalDamage: number;
  finalMaxHp: number;
  finalArmorPct: number;
  finalLevel?: number;
  transformTier?: number;
  soulsCollected?: number;
  flasksUsed?: number;
  coinsCollected?: number;
  runTimeSec?: number;
  isNewBestScore: boolean;
  isNewBestProgress: boolean;
  pvpWinnerSlot?: PlayerSlot;
  pvpWins?: number[];
  pvpStandings?: PvpStanding[];
  p1ColorName?: string;
  p2ColorName?: string;
}

export interface LocalRunEntry {
  id: string;
  mode: Exclude<GameMode, 'pvp'>;
  difficulty?: DifficultyId;
  playerCount?: number;
  callsign: string;
  score: number;
  kills: number;
  maxCombo: number;
  elapsedSeconds: number;
  runTimeSec?: number;
  coinsCollected?: number;
  waveOrStage: number;
  finalLevel: number;
  finalDamage: number;
  finalMaxHp: number;
  finalArmorPct: number;
  createdAt: string;
  synced: boolean;
  lastError?: string | null;
}

export interface LocalRecords {
  survivalBestTime: number;
  survivalBestKills: number;
  survivalBestWave: number;
  survivalBestScore: number;
  storyBestStage: number;
  storyBestKills: number;
  storyBestScore: number;
  roguelikeBestStage: number;
  roguelikeBestLevel: number;
  roguelikeBestScore: number;
  darkSoulsBestFloor: number;
  darkSoulsBestScore: number;
  darkSoulsClears: number;
  southParkBestStage: number;
  southParkBestKills: number;
  southParkBestScore: number;
  themedBestStages?: Partial<Record<ThemedUniverseId, number>>;
  themedBestScores?: Partial<Record<ThemedUniverseId, number>>;
  themedBestKills?: Partial<Record<ThemedUniverseId, number>>;
  themedHeroSelections?: Partial<Record<ThemedUniverseId, string>>;
  vampireSurvivorsBestTime?: number;
  vampireSurvivorsBestKills?: number;
  vampireSurvivorsBestLevel?: number;
  megaSonicHero?: MegaSonicHeroId;
  megaSonicBestStage?: number;
  megaSonicBestLevel?: number;
  megaSonicBestScore?: number;
  megaSonicBestKills?: number;
  megaSonicFastestClearSec?: number;
  megaSonicFastestRunSec?: number;
  bestCombo: number;
  lifetimeKills: number;
  muted: boolean;
  reducedFlashing: boolean;
  difficulty: DifficultyId;
  darkSoulsControls: DarkSoulsControlsConfig;
  southParkBoy: SouthParkBoyId;
  southParkMelee: SouthParkMeleeId;
  southParkRanged: SouthParkRangedId;
  southParkAutoLoadout: boolean;
  musicPreference: MusicPreference;
  musicTrackIndex?: number;
  p1Color: FighterColorId;
  p2Color: FighterColorId;
  playerColors?: FighterColorId[];
  playerInputs?: InputSourceId[];
  playerMeleeWeapons?: MeleeWeaponId[];
  playerRangedWeapons?: RangedWeaponId[];
}
