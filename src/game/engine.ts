import {
  Application,
  BlurFilter,
  CanvasSource,
  Container,
  Graphics,
  Sprite,
  Text,
  Texture,
} from 'pixi.js';
import { AudioEngine } from './audio';
import {
  stepBankCatalog,
  stepGlobalCatalog,
} from './musicCatalog';
import type { MusicThemeId } from './musicTracks';
import {
  CREATOR_BOSSES,
  getDarkSoulsChapterForFloor,
  type BossProfileDef,
} from './bosses';
import {
  getBossCatalogEntry,
  getUnlockedBossCount,
  loadBossCompendium,
  pickRandomBossShoutLine,
  recordBossDefeat,
} from './bossCatalog';
import { getFighterColor } from './colors';
import { PLAYER_MOVES, isAttackAction } from './combat';
import {
  DEFAULT_DARK_SOULS_CONTROLS,
  getDifficultyConfig,
  getThreatTierCount,
  getThreatTierMultipliers,
  isThreatTierMilestone,
  type DarkSoulsControlsConfig,
  type DifficultyId,
} from './difficulty';
import { GamepadPoller, parseGamepadIndex, type InputSourceId } from './gamepad';
import { recordDailyCombatStats } from './dailyChallenges';
import { getBossThemeTrack } from './musicTracks';
import { numberToHex } from './mmtm';
import {
  PERK_DATABASE,
  rollDraftChoices,
  rollSoulsDraftChoices,
  type DraftOption,
  type TriggerEffect,
  type TriggerEvent,
} from './perks';
import {
  VerletRagdoll,
  createInitialRigState,
  updateRigAndDraw,
  type RigState,
  type StickAppearance,
} from './rig';
import {
  SOUTH_PARK_BOSSES,
  SOUTH_PARK_BOYS,
  SOUTH_PARK_CELEBRITY_MINI_BOSSES,
  pickRandomSouthParkEnemy,
  type SouthParkCharacterSpec,
} from './southPark';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  DARK_SOULS_MAX_FLOORS,
  buildDarkSoulsStage,
  buildPvpStage,
  buildSouthParkStage,
  buildStoryStage,
  buildSurvivalStage,
  buildThemedUniverseStage,
} from './stages';
import {
  THEMED_UNIVERSES,
  getThemedUniverse,
  getUniverseHero,
  isThemedUniverseMode,
  type UniverseCharacterSpec,
} from './themedUniverses';
import { StatsManager } from './stats';
import { commitRunRecords } from './storage';
import {
  computePlayerPowerScore,
  getTransformSpecByTier,
  resolveTransformTierFromPower,
} from './transformations';
import {
  SOUTH_PARK_BOY_SIGNATURE_LOADOUTS,
  getRangedWeaponDef,
  getSouthParkRangedDef,
  resolvePlayerMove,
  resolveSouthParkPlayerMove,
  type MeleeWeaponId,
  type RangedWeaponId,
  type SouthParkMeleeId,
  type SouthParkRangedId,
} from './weapons';
import type {
  NetEnemySnapshot,
  NetPlayerSnapshot,
  OnlineActionTap,
  OnlineMatchEvent,
  OnlineMatchSnapshot,
  OnlinePlayerInputPayload,
} from '../shared/multiplayer-types';
import type {
  DraftPromptState,
  EnemyArchetype,
  FighterAction,
  FighterColorId,
  FighterColorOption,
  GameMode,
  GameState,
  HudSnapshot,
  MoveSpec,
  MusicPreference,
  PickupType,
  PlayerSlot,
  PvpStanding,
  RewardEventKind,
  RewardEventPayload,
  RunOptions,
  RunSummary,
  SouthParkBoyId,
  StageConfig,
  ThemedUniverseId,
} from './types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: number;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'spark' | 'dust' | 'ink' | 'ring';
  ringMaxRadius?: number;
}

interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  hueOffset: number;
}

function hsvToHex(h: number, s = 0.9, v = 1): number {
  const hh = ((h % 1) + 1) % 1;
  const i = Math.floor(hh * 6);
  const f = hh * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  let r = 0;
  let g = 0;
  let b = 0;
  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
  }
  return ((Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255)) >>> 0;
}

interface ColorRainParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: number;
  life: number;
  maxLife: number;
  flutterPhase: number;
  rot: number;
  vRot: number;
  kind: 'burst' | 'rain';
}

interface LightningBolt {
  points: { x: number; y: number }[];
  color: number;
  life: number;
  maxLife: number;
}

interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  life: number;
  maxLife: number;
  color: number;
}

interface Pickup {
  id: number;
  type: PickupType;
  value: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
}

interface EnemyProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  color: number;
  life: number;
  radius: number;
}

interface PlayerSlashProjectile {
  ownerSlot: PlayerSlot;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  color: number;
  life: number;
  radius: number;
  bouncesLeft: number;
  pierceAll: boolean;
  isRanged: boolean;
  knockbackX: number;
  kind:
    | 'slash'
    | 'bullet'
    | 'pellet'
    | 'rail'
    | 'plasma'
    | 'shuriken'
    | 'flame'
    | 'laser'
    | 'kunai'
    | 'needle'
    | 'sp_ike'
    | 'sp_poof'
    | 'sp_shuriken'
    | 'sp_truth_wave';
  splashRadius?: number;
  burnOnHit?: boolean;
  chainZap?: boolean;
  hitIds: Set<number>;
}

interface FloatingLabel {
  node: Text;
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface PlayerInputBuffer {
  jumpBuffer: number;
  dashBuffer: number;
  lightBuffer: number;
  heavyBuffer: number;
  specialBuffer: number;
  shootBuffer: number;
  flaskBuffer: number;
}

interface PlayerEntity {
  slot: PlayerSlot;
  id: number;
  inputSource: InputSourceId;
  colorOption: FighterColorOption;
  meleeWeapon: MeleeWeaponId;
  rangedWeapon: RangedWeaponId;
  southParkMelee?: SouthParkMeleeId;
  southParkRanged?: SouthParkRangedId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  jumpsLeft: number;
  hp: number;
  shield: number;
  timeSinceDamage: number;
  energy: number;
  maxEnergy: number;
  stamina: number;
  maxStamina: number;
  staminaRegenDelay: number;
  flaskCharges: number;
  maxFlaskCharges: number;
  souls: number;
  transformTier: number;
  backstepCooldown: number;
  stats: StatsManager;
  ownedPerks: Record<string, number>;
  triggers: TriggerEffect[];
  triggerCooldowns: Map<string, number>;
  action: FighterAction;
  actionTimer: number;
  actionDuration: number;
  currentMove: MoveSpec | null;
  moveHitIds: Set<number>;
  comboQueue: 'light2' | 'light3' | null;
  twinStrikePending: boolean;
  dashTimer: number;
  dashCooldown: number;
  shootCooldown: number;
  gunFlashTimer: number;
  lowGravityTimer: number;
  overdriveTimer: number;
  shotCounter: number;
  invulnTimer: number;
  parryWindowTimer: number;
  parryFlashTimer: number;
  hitstunTimer: number;
  flashWhiteTimer: number;
  dropThroughTimer: number;
  runPhase: number;
  blockHeld: boolean;
  downed: boolean;
  pvpEliminated: boolean;
  bleedoutTimer: number;
  reviveProgress: number;
  pvpWins: number;
  lastPickupLabel: string | null;
  lastPickupTimer: number;
  southParkSpec?: SouthParkCharacterSpec;
  themedSpec?: UniverseCharacterSpec;
  themedHeroId?: string;
  bossAvatarId?: string | null;
  bossAvatarName?: string;
  bossAvatarAccentHex?: string;
  bossAvatarProfile?: BossProfileDef;
  bossShoutTimer?: number;
  lastBossShout?: string;
  input: PlayerInputBuffer;
  rig: RigState;
}

interface EnemyEntity {
  id: number;
  archetype: EnemyArchetype;
  name: string;
  catalogBossId?: string;
  bossProfile?: BossProfileDef;
  southParkSpec?: SouthParkCharacterSpec;
  themedSpec?: UniverseCharacterSpec;
  spawnShieldTimer: number;
  spawnShieldMax: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  poise: number;
  scale: number;
  color: number;
  glowColor: number;
  action: FighterAction;
  actionTimer: number;
  actionDuration: number;
  windupTimer: number;
  windupDuration: number;
  pendingAttack: 'melee' | 'heavy' | 'lunge' | 'bolt' | 'bossSlam' | 'bossCombo' | null;
  attackCooldown: number;
  hitstunTimer: number;
  staggerTimer: number;
  flashWhiteTimer: number;
  didHitPlayerThisSwing: boolean;
  bleedTimer: number;
  bleedDps: number;
  burnTimer: number;
  burnDps: number;
  dotTickAccum: number;
  lastAttackerSlot: PlayerSlot;
  runPhase: number;
  rig: RigState;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (summary: RunSummary) => void;
  onStateChange: (state: GameState) => void;
  onDraftGamepadNav?: (action: 'left' | 'right' | 'confirm') => void;
}

const BOSS_NAMES = [
  'Kurogane the Iron Fang',
  'Vexis of the Storm',
  'Crimson Sovereign',
  'Obsidian Executioner',
];

export class StickFighterEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  public audio: AudioEngine;

  private app: Application | null = null;
  private destroyed = false;

  // Scene graph layers (back-to-front: backdropContainer -> mmtmSprite -> worldContainer -> foregroundRainGraphics)
  private backdropContainer = new Container();
  private bgGraphics = new Graphics();
  private mmtmSprite = new Sprite();
  private mmtmCanvas: HTMLCanvasElement | null = null;
  private mmtmTexture: Texture | null = null;
  private mmtmMode: string = 'theater';
  private mmtmOverlayOpacity = 0.72;

  private worldContainer = new Container();
  private platformGraphics = new Graphics();
  private hazardGraphics = new Graphics();
  private glowBlurContainer = new Container();
  private glowBlurGraphics = new Graphics();
  private trailGraphics = new Graphics();
  private fighterGraphics = new Graphics();
  private pickupGraphics = new Graphics();
  private fxGraphics = new Graphics();
  private worldTextContainer = new Container();
  private foregroundRainGraphics = new Graphics();

  private floatingLabels: FloatingLabel[] = [];

  // Simulation state
  private mmtmEnabled = false;
  private reducedFlashing = false;
  private difficulty: DifficultyId = 'easy';
  private darkSoulsControls: DarkSoulsControlsConfig = { ...DEFAULT_DARK_SOULS_CONTROLS };
  private bossCounter = 0;
  private creatorBossDeck: BossProfileDef[] = [];
  private southParkBossDeck: SouthParkCharacterSpec[] = [];
  private southParkMiniBossDeck: SouthParkCharacterSpec[] = [];
  private themedBossDeck: UniverseCharacterSpec[] = [];
  private themedMiniBossDeck: UniverseCharacterSpec[] = [];
  private lastSpawnedCreatorBossId: string | null = null;
  private lastSpawnedSouthParkBossId: string | null = null;
  private lastSpawnedThemedBossId: string | null = null;
  private bossAvatarId: string | null = loadBossCompendium().selectedAvatarBossId;
  private unlockedBossCount: number = getUnlockedBossCount();
  private transformCutsceneTimer = 0;
  private transformCutsceneDuration = 2.1;
  private transformFocusPlayer: PlayerEntity | null = null;
  private bossIntroCutsceneTimer = 0;
  private bossIntroCutsceneDuration = 2.05;
  private bossFocusEnemy: EnemyEntity | null = null;
  private southParkBoy: SouthParkBoyId = 'stan';
  private southParkMelee: SouthParkMeleeId = 'sp_sword_truths';
  private southParkRanged: SouthParkRangedId = 'sp_boomstick';
  private themedHeroId = '';
  private musicPreference: MusicPreference = 'arcade';
  private musicTrackIndex = 0;
  private menuJukeboxActive = false;
  private bossMusicOverrideActive = false;
  private cyberpunkIntroPlayed = false;
  private dragonBallIntroPlayed = false;
  private southParkIntroPlayed = false;
  private shieldDeflectSfxCooldown = 0;
  private snowParticles: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    alpha: number;
    phase: number;
  }[] = [];
  private digitalRainColumns: {
    x: number;
    y: number;
    speed: number;
    len: number;
    alpha: number;
  }[] = [];
  private darkSoulsVictory = false;
  private flasksUsed = 0;
  private soulsCollected = 0;
  private gameState: GameState = 'TITLE_MENU';
  private mode: GameMode = 'survival';
  private lastRunOptions: RunOptions = {
    mode: 'survival',
    difficulty: 'easy',
    darkSoulsControls: { ...DEFAULT_DARK_SOULS_CONTROLS },
    playerCount: 1,
    p1Color: 'cyan',
    p2Color: 'red',
    playerColors: ['cyan', 'red', 'green', 'yellow'],
    playerInputs: ['keyboard_p1', 'keyboard_p2', 'gamepad:1', 'gamepad:2'],
    playerMeleeWeapons: ['sword', 'staff', 'umbrella', 'dual_daggers'],
    playerRangedWeapons: ['dual_handguns', 'machine_gun', 'fast_shotgun', 'dual_handguns'],
    pvpRoundsToWin: 2,
    pvpThemeIndex: 0,
    southParkBoy: 'stan',
    southParkMelee: 'sp_sword_truths',
    southParkRanged: 'sp_boomstick',
    musicPreference: 'arcade',
  };
  private stage: StageConfig = buildSurvivalStage();
  private elapsedSeconds = 0;
  private worldTime = 0;
  private kills = 0;
  private score = 0;
  private combo = 0;
  private comboTimer = 0;
  private readonly maxComboDuration = 2.8;
  private maxCombo = 0;

  // Arcade Jackpot & Reward Feedback
  private scoreMultiplier = 1.0;
  private jackpotMeter = 0;
  private activeReward: RewardEventPayload | null = null;
  private rewardTimer = 0;
  private rewardIdSeq = 1;
  private lastStreakMilestone = 0;
  private milestoneCooldownTimer = 0;
  private triggeredMilestones = new Set<string>();
  private colorRainParticles: ColorRainParticle[] = [];
  private ambientParticles: AmbientParticle[] = [];

  // Roguelike XP & Draft state
  private xp = 0;
  private xpToNext = 60;
  private level = 1;
  private draftQueue: DraftPromptState[] = [];

  // Wave / Stage / PvP progression
  private waveNumber = 1;
  private waveSpawnQueue: EnemyArchetype[] = [];
  private waveSpawnTimer = 0;
  private stageClearTimer = 0;
  private hazardPhase = 0;
  private pvpRound = 1;
  private pvpRoundsToWin = 2;
  private roundOverTimer = 0;
  private roundWinnerSlot: PlayerSlot | null = null;

  // Juice timers & shared-screen camera
  private hitstopTimer = 0;
  private slowMoTimer = 0;
  private timeScale = 1;
  private shakeX = 0;
  private shakeY = 0;
  private shakeMag = 0;
  private camOffsetX = 0;
  private camOffsetY = 0;
  private camZoom = 1;

  // Entities
  private players: PlayerEntity[] = [];
  private enemies: EnemyEntity[] = [];
  private ragdolls: VerletRagdoll[] = [];
  private particles: Particle[] = [];
  private lightningBolts: LightningBolt[] = [];
  private afterimages: Afterimage[] = [];
  private pickups: Pickup[] = [];
  private enemyProjectiles: EnemyProjectile[] = [];
  private playerProjectiles: PlayerSlashProjectile[] = [];
  private nextEntityId = 1;
  private hudSyncAccumulator = 0;

  // Input state
  private keysDown = new Set<string>();
  private gamepadPoller = new GamepadPoller();
  private onlineInputSource: InputSourceId = 'auto';

  // Online multiplayer playback state
  private isOnlineMode = false;
  private onlineInputCallback: ((payload: OnlinePlayerInputPayload) => void) | null = null;
  private onlineDraftPickCallback: ((choiceIndex: number) => void) | null = null;
  private onlineLastSnapshot: OnlineMatchSnapshot | null = null;
  private onlinePlayers = new Map<
    number,
    {
      snap: NetPlayerSnapshot;
      renderX: number;
      renderY: number;
      rig: RigState;
      runPhase: number;
      colorOption: FighterColorOption;
    }
  >();
  private onlineEnemies = new Map<
    number,
    {
      snap: NetEnemySnapshot;
      renderX: number;
      renderY: number;
      rig: RigState;
      runPhase: number;
    }
  >();
  private onlinePrevHeld = { left: false, right: false, down: false };
  private onlinePendingActions: OnlineActionTap[] = [];
  private onlineInputSendTimer = 0;
  private onlinePrevGameState: GameState = 'TITLE_MENU';
  private onlineSummaryEmitted = false;
  private onlineLocalPaused = false;

  constructor(
    container: HTMLElement,
    callbacks: EngineCallbacks,
    initialMuted = false,
    initialP1Color: FighterColorId = 'cyan',
    initialP2Color: FighterColorId = 'red',
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.audio = new AudioEngine(initialMuted);
    this.lastRunOptions.p1Color = initialP1Color;
    this.lastRunOptions.p2Color = initialP2Color;
    this.players = [
      this.createPlayer(1, initialP1Color, ARENA_WIDTH * 0.5, 1, 'keyboard_p1', 'sword', 'dual_handguns'),
    ];
  }

  public setMmtmEnabled(enabled: boolean): void {
    this.mmtmEnabled = enabled;
    this.mmtmSprite.visible = !this.reducedFlashing && enabled && Boolean(this.mmtmCanvas);
  }

  public setMmtmVisualState(enabled: boolean, mode: string, overlayOpacity: number): void {
    this.mmtmEnabled = enabled;
    this.mmtmMode = mode;
    this.mmtmOverlayOpacity = overlayOpacity;
    this.mmtmSprite.visible = !this.reducedFlashing && enabled && Boolean(this.mmtmCanvas);
  }

  public setReducedFlashing(enabled: boolean): void {
    this.reducedFlashing = enabled;
    if (enabled) {
      this.ambientParticles = [];
      this.colorRainParticles = [];
    } else if (this.ambientParticles.length === 0) {
      this.seedAmbientParticles();
    }
    this.mmtmSprite.visible = !enabled && this.mmtmEnabled && Boolean(this.mmtmCanvas);
    if (this.app) {
      this.app.canvas.style.filter = enabled ? 'brightness(0.76) saturate(0.72)' : '';
      this.drawStaticArena();
    }
  }

  public setDifficulty(difficulty: DifficultyId): void {
    this.difficulty = difficulty;
  }

  public setDarkSoulsControls(controls: DarkSoulsControlsConfig): void {
    this.darkSoulsControls = { ...controls };
  }

  private getBaseStandardMusicTheme(): MusicThemeId {
    if (this.musicPreference === 'all') {
      return this.audio.getMusicTheme();
    }
    return this.musicPreference;
  }

  public setMusicPreference(pref: MusicPreference): void {
    this.musicPreference = pref;
    this.lastRunOptions.musicPreference = pref;
    if (
      this.gameState === 'TITLE_MENU' ||
      (this.mode !== 'dark_souls' &&
        this.mode !== 'south_park' &&
        !isThemedUniverseMode(this.mode) &&
        !this.bossMusicOverrideActive)
    ) {
      if (pref === 'all') {
        this.menuJukeboxActive = true;
        this.audio.unlockMenuMusic();
        this.pushHudSnapshot();
        return;
      }
      this.menuJukeboxActive = pref !== 'arcade' && pref !== 'arcade_rock' && pref !== 'ironmouse';
      this.audio.setBossThemeOverride(null);
      this.audio.setVectormonTownScope(null);
      if (pref === 'arcade') {
        this.audio.playArcadeTrackAtIndex(this.musicTrackIndex);
      } else {
        this.audio.setMusicTheme(pref, 1, 0, false);
      }
      this.pushHudSnapshot();
    }
  }

  public selectCatalogTrack(theme: MusicThemeId, trackIndex: number): string {
    this.menuJukeboxActive = this.gameState === 'TITLE_MENU';
    this.musicTrackIndex = Math.max(0, Math.floor(trackIndex));
    this.lastRunOptions.musicTrackIndex = this.musicTrackIndex;
    this.audio.setBossThemeOverride(null);
    this.audio.setVectormonTownScope(null);
    let title: string;
    if (theme === 'arcade') {
      title = this.audio.playArcadeTrackAtIndex(this.musicTrackIndex);
    } else {
      this.audio.setMusicTheme(theme, 1, this.musicTrackIndex, false);
      title = this.audio.getCurrentTrackTitle();
    }
    this.pushHudSnapshot();
    return title;
  }

  public skipCatalogTrack(delta: 1 | -1, cycleAll: boolean): string {
    this.audio.unlockMenuMusic();
    this.audio.setBossThemeOverride(null);
    this.audio.setVectormonTownScope(null);
    const curTheme = this.audio.getMusicTheme();
    const curIdx = this.audio.getMusicTrackIndex();
    const target = cycleAll
      ? stepGlobalCatalog(curTheme, curIdx, delta)
      : stepBankCatalog(curTheme, curIdx, delta);
    this.menuJukeboxActive = this.gameState === 'TITLE_MENU';
    this.musicTrackIndex = target.trackIndex;
    this.lastRunOptions.musicTrackIndex = target.trackIndex;
    let title: string;
    if (target.theme === 'arcade') {
      title = this.audio.playArcadeTrackAtIndex(target.trackIndex);
    } else {
      this.audio.setMusicTheme(target.theme, 1, target.trackIndex, false);
      title = this.audio.getCurrentTrackTitle();
    }
    this.pushHudSnapshot();
    return title;
  }

  public clearMenuJukeboxOverride(menuTab: string): void {
    this.menuJukeboxActive = false;
    this.setMenuMusicMode(menuTab);
  }

  public previewBossTheme(bossId: string, mode: GameMode, bossName: string): string {
    this.audio.unlockMenuMusic();
    this.menuJukeboxActive = true;
    const bossTheme = getBossThemeTrack(bossId, mode, bossName);
    this.audio.setBossThemeOverride(bossTheme);
    this.pushHudSnapshot();
    return bossTheme?.title ?? this.audio.getCurrentTrackTitle();
  }

  public clearBossThemePreview(menuTab: string): void {
    this.audio.setBossThemeOverride(null);
    this.menuJukeboxActive = false;
    this.setMenuMusicMode(menuTab);
  }

  public setMusicTrackIndex(index: number): string {
    this.musicTrackIndex = Math.max(0, Math.floor(index));
    this.lastRunOptions.musicTrackIndex = this.musicTrackIndex;
    const title = this.audio.setMusicTrackIndex(this.musicTrackIndex);
    this.pushHudSnapshot();
    return title;
  }

  public nextMusicTrack(): string {
    const title = this.audio.nextMusicTrack();
    this.pushHudSnapshot();
    return title;
  }

  public getCurrentTrackTitle(): string {
    return this.audio.getCurrentTrackTitle();
  }

  public setMenuMusicMode(menuTab: string): void {
    if (this.gameState !== 'TITLE_MENU') return;
    if (this.menuJukeboxActive) return;
    this.audio.setBossThemeOverride(null);
    if (menuTab === 'dark_souls') {
      this.audio.setMusicTheme('symphonic', 1, this.musicTrackIndex);
    } else if (menuTab === 'south_park') {
      this.audio.setMusicTheme('south_park', 1, 0, false);
    } else if (menuTab === 'dragon_ball') {
      this.audio.setMusicTheme('dragon_ball', 1, 0, false);
    } else if (menuTab === 'cyberpunk') {
      // Cyberpunk 2077 menu always plays "I Really Want to Stay at Your House"
      this.audio.setMusicTheme('cyberpunk', 1, 0, true);
    } else if (menuTab === 'vampire_survivors') {
      this.audio.setMusicTheme('vampire_survivors', 1, this.musicTrackIndex);
    } else if (menuTab === 'mega_sonic') {
      this.audio.setMusicTheme('mega_sonic', 1, this.musicTrackIndex);
    } else if (menuTab === 'vectormon') {
      this.audio.setVectormonTownScope(null);
      this.audio.setMusicTheme('vectormon', 1, 0, true);
    } else if (isThemedUniverseMode(menuTab)) {
      this.audio.setMusicTheme(menuTab, 1, this.musicTrackIndex);
    } else {
      this.audio.setMusicTheme(
        this.getBaseStandardMusicTheme(),
        1,
        this.musicTrackIndex,
      );
    }
    this.pushHudSnapshot();
  }

  private applyBaseMusicForMode(): void {
    this.menuJukeboxActive = false;
    this.audio.setBossThemeOverride(null);
    if (this.mode === 'dark_souls') {
      this.audio.setMusicTheme('symphonic', this.waveNumber, this.musicTrackIndex);
    } else if (this.mode === 'south_park') {
      if (!this.southParkIntroPlayed) {
        this.southParkIntroPlayed = true;
        this.audio.setMusicTheme('south_park', this.waveNumber, 0, false);
      } else {
        this.audio.setMusicTheme('south_park', this.waveNumber, undefined, false);
      }
    } else if (this.mode === 'dragon_ball') {
      if (!this.dragonBallIntroPlayed) {
        this.dragonBallIntroPlayed = true;
        this.audio.setMusicTheme('dragon_ball', this.waveNumber, 0, false);
      } else {
        this.audio.setMusicTheme('dragon_ball', this.waveNumber, undefined, false);
      }
    } else if (this.mode === 'cyberpunk') {
      if (!this.cyberpunkIntroPlayed) {
        this.cyberpunkIntroPlayed = true;
        this.audio.setMusicTheme('cyberpunk', this.waveNumber, 0, false);
      } else {
        this.audio.setMusicTheme('cyberpunk', this.waveNumber, undefined, false);
      }
    } else if (isThemedUniverseMode(this.mode)) {
      this.audio.setMusicTheme(this.mode, this.waveNumber, this.musicTrackIndex);
    } else {
      this.audio.setMusicTheme(
        this.getBaseStandardMusicTheme(),
        1,
        this.musicTrackIndex,
      );
    }
  }

  public setMmtmCanvas(canvas: HTMLCanvasElement | null): void {
    if (this.mmtmCanvas === canvas) return;
    this.mmtmCanvas = canvas;
    if (this.mmtmTexture) {
      this.mmtmTexture.destroy(false);
      this.mmtmTexture = null;
    }
    if (canvas) {
      const cw = Math.max(1, canvas.width);
      const ch = Math.max(1, canvas.height);
      const source = new CanvasSource({
        resource: canvas,
        width: cw,
        height: ch,
        resolution: 1,
        autoDensity: false,
        transparent: true,
      });
      this.mmtmTexture = new Texture({ source, dynamic: true });
      this.mmtmSprite.texture = this.mmtmTexture;
      this.mmtmSprite.visible = this.mmtmEnabled;
    } else {
      this.mmtmSprite.texture = Texture.EMPTY;
      this.mmtmSprite.visible = false;
    }
  }

  public async init(): Promise<void> {
    const app = new Application();
    const baseInitOptions = {
      resizeTo: this.container,
      backgroundAlpha: 1,
      backgroundColor: 0x0b0d12,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
    };

    try {
      await app.init({
        ...baseInitOptions,
        preference: 'webgl',
      });
    } catch {
      await app.init(baseInitOptions);
    }

    if (this.destroyed) {
      app.destroy(true, { children: true });
      return;
    }

    this.app = app;
    app.canvas.style.display = 'block';
    app.canvas.style.width = '100%';
    app.canvas.style.height = '100%';
    if (this.reducedFlashing) {
      app.canvas.style.filter = 'brightness(0.76) saturate(0.72)';
    }
    this.container.appendChild(app.canvas);

    this.glowBlurContainer.blendMode = 'add';
    this.glowBlurContainer.filters = [new BlurFilter({ strength: 9, quality: 3 })];
    this.glowBlurContainer.addChild(this.glowBlurGraphics);

    this.trailGraphics.blendMode = 'add';
    this.fxGraphics.blendMode = 'add';
    this.foregroundRainGraphics.blendMode = 'add';

    this.mmtmSprite.visible = !this.reducedFlashing && this.mmtmEnabled && Boolean(this.mmtmCanvas);

    this.backdropContainer.addChild(this.bgGraphics);
    this.worldContainer.addChild(
      this.platformGraphics,
      this.hazardGraphics,
      this.glowBlurContainer,
      this.trailGraphics,
      this.fighterGraphics,
      this.pickupGraphics,
      this.fxGraphics,
      this.worldTextContainer,
    );
    app.stage.addChild(
      this.backdropContainer,
      this.mmtmSprite,
      this.worldContainer,
      this.foregroundRainGraphics,
    );

    for (let i = 0; i < 44; i++) {
      const node = new Text({
        text: '',
        style: {
          fontFamily: 'Barlow Condensed, sans-serif',
          fontSize: 26,
          fontWeight: '800',
          fill: 0xffffff,
          stroke: { color: 0x090b10, width: 4 },
        },
      });
      node.anchor.set(0.5);
      node.visible = false;
      this.worldTextContainer.addChild(node);
      this.floatingLabels.push({
        node,
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 0.7,
      });
    }

    if (!this.reducedFlashing) {
      this.seedAmbientParticles();
    }

    this.bindEvents();
    this.drawStaticArena();

    app.ticker.add((ticker) => {
      const rawDt = Math.min(0.05, ticker.deltaMS / 1000);
      this.tick(rawDt);
    });

    this.pushHudSnapshot();
  }

  public destroy(): void {
    this.destroyed = true;
    this.unbindEvents();
    this.audio.destroy();
    if (this.mmtmTexture) {
      this.mmtmTexture.destroy(false);
      this.mmtmTexture = null;
    }
    if (this.app) {
      this.app.destroy(true, { children: true });
      this.app = null;
    }
  }

  private isRoguelikeMode(): boolean {
    return this.mode === 'roguelike' || this.mode === 'coop_roguelike';
  }

  private getPvpSpawns(count: number): { x: number; facing: 1 | -1 }[] {
    if (count === 4) {
      return [
        { x: ARENA_WIDTH * 0.16, facing: 1 },
        { x: ARENA_WIDTH * 0.38, facing: 1 },
        { x: ARENA_WIDTH * 0.62, facing: -1 },
        { x: ARENA_WIDTH * 0.84, facing: -1 },
      ];
    }
    if (count === 3) {
      return [
        { x: ARENA_WIDTH * 0.18, facing: 1 },
        { x: ARENA_WIDTH * 0.5, facing: 1 },
        { x: ARENA_WIDTH * 0.82, facing: -1 },
      ];
    }
    return [
      { x: ARENA_WIDTH * 0.24, facing: 1 },
      { x: ARENA_WIDTH * 0.76, facing: -1 },
    ];
  }

  private getSurvivalSpawns(count: number): { x: number; facing: 1 | -1 }[] {
    if (count === 4) {
      return [
        { x: ARENA_WIDTH * 0.32, facing: 1 },
        { x: ARENA_WIDTH * 0.44, facing: 1 },
        { x: ARENA_WIDTH * 0.56, facing: -1 },
        { x: ARENA_WIDTH * 0.68, facing: -1 },
      ];
    }
    if (count === 3) {
      return [
        { x: ARENA_WIDTH * 0.36, facing: 1 },
        { x: ARENA_WIDTH * 0.5, facing: 1 },
        { x: ARENA_WIDTH * 0.64, facing: -1 },
      ];
    }
    if (count === 2) {
      return [
        { x: ARENA_WIDTH * 0.42, facing: 1 },
        { x: ARENA_WIDTH * 0.58, facing: -1 },
      ];
    }
    return [{ x: ARENA_WIDTH * 0.5, facing: 1 }];
  }

  private getStorySpawns(count: number): { x: number; facing: 1 | -1 }[] {
    if (count === 4) {
      return [
        { x: ARENA_WIDTH * 0.14, facing: 1 },
        { x: ARENA_WIDTH * 0.22, facing: 1 },
        { x: ARENA_WIDTH * 0.3, facing: 1 },
        { x: ARENA_WIDTH * 0.38, facing: 1 },
      ];
    }
    if (count === 3) {
      return [
        { x: ARENA_WIDTH * 0.18, facing: 1 },
        { x: ARENA_WIDTH * 0.26, facing: 1 },
        { x: ARENA_WIDTH * 0.34, facing: 1 },
      ];
    }
    if (count === 2) {
      return [
        { x: ARENA_WIDTH * 0.22, facing: 1 },
        { x: ARENA_WIDTH * 0.32, facing: 1 },
      ];
    }
    return [{ x: ARENA_WIDTH * 0.25, facing: 1 }];
  }

  public setOnlineInputSource(source: InputSourceId): void {
    this.onlineInputSource = source;
  }

  public setPreviewAppearance(
    p1Color: FighterColorId,
    p2Color: FighterColorId,
    isTwoPlayer: boolean,
    themeIndex = 0,
    playerColors?: FighterColorId[],
    playerCount?: PlayerSlot,
    playerMeleeWeapons?: MeleeWeaponId[],
    playerRangedWeapons?: RangedWeaponId[],
    southParkBoy?: SouthParkBoyId,
    southParkMelee?: SouthParkMeleeId,
    southParkRanged?: SouthParkRangedId,
    bossAvatarId?: string | null,
    themedPreview?: { mode: string; heroId?: string } | null,
  ): void {
    this.lastRunOptions.p1Color = p1Color;
    this.lastRunOptions.p2Color = p2Color;
    if (playerColors) {
      this.lastRunOptions.playerColors = playerColors.slice(0, 4);
    }
    if (playerMeleeWeapons) {
      this.lastRunOptions.playerMeleeWeapons = playerMeleeWeapons.slice(0, 4);
    }
    if (playerRangedWeapons) {
      this.lastRunOptions.playerRangedWeapons = playerRangedWeapons.slice(0, 4);
    }
    if (southParkBoy) {
      this.southParkBoy = southParkBoy;
      this.lastRunOptions.southParkBoy = southParkBoy;
    }
    if (southParkMelee) {
      this.southParkMelee = southParkMelee;
      this.lastRunOptions.southParkMelee = southParkMelee;
    }
    if (southParkRanged) {
      this.southParkRanged = southParkRanged;
      this.lastRunOptions.southParkRanged = southParkRanged;
    }
    if (themedPreview && isThemedUniverseMode(themedPreview.mode)) {
      this.themedHeroId = themedPreview.heroId ?? '';
      this.lastRunOptions.themedUniverseHeroId = this.themedHeroId;
    }
    if (bossAvatarId !== undefined) {
      this.bossAvatarId = bossAvatarId;
      this.lastRunOptions.bossAvatarId = bossAvatarId;
    }
    this.lastRunOptions.pvpThemeIndex = themeIndex;

    if (this.gameState !== 'TITLE_MENU') return;

    if (themedPreview && isThemedUniverseMode(themedPreview.mode)) {
      this.stage = buildThemedUniverseStage(themedPreview.mode, 1);
      if (this.stage.hasSnow) {
        this.seedSnowParticles();
      } else {
        this.snowParticles = [];
      }
      if (this.stage.hasDigitalRain) {
        this.seedDigitalRain();
      } else {
        this.digitalRainColumns = [];
      }
    } else if (southParkBoy) {
      this.stage = buildSouthParkStage(1);
      this.digitalRainColumns = [];
      if (this.stage.hasSnow) {
        this.seedSnowParticles();
      } else {
        this.snowParticles = [];
      }
    } else {
      this.stage = buildPvpStage(themeIndex);
      this.snowParticles = [];
      this.digitalRainColumns = [];
    }
    this.drawStaticArena();

    const count: PlayerSlot = playerCount ?? (isTwoPlayer ? 2 : 1);
    const colors: FighterColorId[] = playerColors && playerColors.length >= count
      ? playerColors.slice(0, count)
      : [p1Color, p2Color, 'green', 'yellow'];

    const spawns = count === 1 ? [{ x: ARENA_WIDTH * 0.5, facing: 1 as const }] : this.getPvpSpawns(count);
    const fallbackInputs: InputSourceId[] = [
      'keyboard_p1',
      'keyboard_p2',
      'gamepad:1',
      'gamepad:2',
    ];
    this.players = spawns.map((sp, idx) => {
      const pl = this.createPlayer(
        (idx + 1) as PlayerSlot,
        colors[idx] ?? 'cyan',
        sp.x,
        sp.facing,
        this.lastRunOptions.playerInputs?.[idx] ?? fallbackInputs[idx] ?? 'keyboard_p1',
        this.lastRunOptions.playerMeleeWeapons?.[idx] ?? 'sword',
        this.lastRunOptions.playerRangedWeapons?.[idx] ?? 'dual_handguns',
      );
      if (themedPreview && isThemedUniverseMode(themedPreview.mode) && idx === 0) {
        const hero = getUniverseHero(themedPreview.mode, themedPreview.heroId);
        pl.themedSpec = hero;
        pl.themedHeroId = hero.id;
      } else if (southParkBoy && idx === 0) {
        pl.southParkSpec = SOUTH_PARK_BOYS[southParkBoy];
        pl.southParkMelee = southParkMelee ?? this.southParkMelee;
        pl.southParkRanged = southParkRanged ?? this.southParkRanged;
      }
      if (idx === 0) {
        this.applyBossAvatarToPlayer(pl, this.bossAvatarId);
      }
      return pl;
    });
  }

  public startRun(options: RunOptions): void {
    this.audio.unlock();
    const isSoloMode =
      options.mode === 'survival' ||
      options.mode === 'story' ||
      options.mode === 'roguelike' ||
      options.mode === 'dark_souls' ||
      options.mode === 'south_park' ||
      isThemedUniverseMode(options.mode);
    const playerCount: PlayerSlot = isSoloMode
      ? 1
      : (Math.max(2, Math.min(4, options.playerCount ?? 2)) as PlayerSlot);
    const colors: FighterColorId[] =
      options.playerColors && options.playerColors.length >= playerCount
        ? options.playerColors.slice(0, playerCount)
        : [options.p1Color, options.p2Color, 'green', 'yellow'];
    const inputs: InputSourceId[] =
      options.playerInputs && options.playerInputs.length >= playerCount
        ? options.playerInputs.slice(0, playerCount)
        : ['keyboard_p1', 'keyboard_p2', 'gamepad:1', 'gamepad:2'];
    const melees: MeleeWeaponId[] =
      options.playerMeleeWeapons && options.playerMeleeWeapons.length >= playerCount
        ? options.playerMeleeWeapons.slice(0, playerCount)
        : ['sword', 'staff', 'umbrella', 'dual_daggers'];
    const rangeds: RangedWeaponId[] =
      options.playerRangedWeapons && options.playerRangedWeapons.length >= playerCount
        ? options.playerRangedWeapons.slice(0, playerCount)
        : ['dual_handguns', 'machine_gun', 'fast_shotgun', 'dual_handguns'];

    if (options.difficulty) {
      this.difficulty = options.difficulty;
    }
    if (options.darkSoulsControls) {
      this.darkSoulsControls = { ...options.darkSoulsControls };
    }
    if (options.southParkBoy) {
      this.southParkBoy = options.southParkBoy;
    }
    const defaultBoyLoadout = SOUTH_PARK_BOY_SIGNATURE_LOADOUTS[this.southParkBoy];
    this.southParkMelee = options.southParkMelee ?? defaultBoyLoadout.melee;
    this.southParkRanged = options.southParkRanged ?? defaultBoyLoadout.ranged;
    if (typeof options.musicTrackIndex === 'number' && Number.isFinite(options.musicTrackIndex)) {
      this.musicTrackIndex = Math.max(0, Math.floor(options.musicTrackIndex));
    }
    if (options.bossAvatarId !== undefined) {
      this.bossAvatarId = options.bossAvatarId;
    } else {
      this.bossAvatarId = loadBossCompendium().selectedAvatarBossId;
    }
    this.unlockedBossCount = getUnlockedBossCount();
    if (options.musicPreference) {
      this.musicPreference = options.musicPreference;
    }

    this.lastRunOptions = {
      ...options,
      difficulty: this.difficulty,
      darkSoulsControls: { ...this.darkSoulsControls },
      southParkBoy: this.southParkBoy,
      southParkMelee: this.southParkMelee,
      southParkRanged: this.southParkRanged,
      bossAvatarId: this.bossAvatarId,
      musicPreference: this.musicPreference,
      playerCount,
      playerColors: colors,
      playerInputs: inputs,
      playerMeleeWeapons: melees,
      playerRangedWeapons: rangeds,
    };
    this.mode = options.mode;
    this.gameState = 'PLAYING';
    this.elapsedSeconds = 0;
    this.kills = 0;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.scoreMultiplier = getDifficultyConfig(this.difficulty).scoreMult;
    this.jackpotMeter = 0;
    this.activeReward = null;
    this.rewardTimer = 0;
    this.lastStreakMilestone = 0;
    this.milestoneCooldownTimer = 0;
    this.triggeredMilestones.clear();
    this.colorRainParticles = [];
    this.bossCounter = 0;
    this.creatorBossDeck = [];
    this.southParkBossDeck = [];
    this.southParkMiniBossDeck = [];
    this.lastSpawnedCreatorBossId = null;
    this.lastSpawnedSouthParkBossId = null;
    this.transformCutsceneTimer = 0;
    this.transformFocusPlayer = null;
    this.bossIntroCutsceneTimer = 0;
    this.bossFocusEnemy = null;
    this.bossMusicOverrideActive = false;
    this.cyberpunkIntroPlayed = false;
    this.dragonBallIntroPlayed = false;
    this.southParkIntroPlayed = false;
    this.audio.setBossThemeOverride(null);
    this.shieldDeflectSfxCooldown = 0;
    this.snowParticles = [];
    this.darkSoulsVictory = false;
    this.flasksUsed = 0;
    this.soulsCollected = 0;
    this.xp = 0;
    this.xpToNext = 60;
    this.level = 1;
    this.draftQueue = [];
    this.waveNumber = 1;
    this.pvpRound = 1;
    this.pvpRoundsToWin = options.pvpRoundsToWin;
    this.roundWinnerSlot = null;
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.timeScale = 1;
    this.shakeMag = 0;
    this.camZoom = 1;

    this.enemies = [];
    this.ragdolls = [];
    this.particles = [];
    if (!this.reducedFlashing && this.ambientParticles.length === 0) {
      this.seedAmbientParticles();
    }
    this.lightningBolts = [];
    this.afterimages = [];
    this.pickups = [];
    this.enemyProjectiles = [];
    this.playerProjectiles = [];
    this.keysDown.clear();
    this.gamepadPoller.reset();
    for (const fl of this.floatingLabels) {
      fl.active = false;
      fl.node.visible = false;
    }

    if (options.mode === 'dark_souls') {
      this.stage = buildDarkSoulsStage(1);
      const p1 = this.createPlayer(
        1,
        colors[0] ?? 'cyan',
        ARENA_WIDTH * 0.22,
        1,
        inputs[0] ?? 'keyboard_p1',
        melees[0] ?? 'sword',
        rangeds[0] ?? 'dual_handguns',
      );
      this.applyBossAvatarToPlayer(p1, this.bossAvatarId);
      this.players = [p1];
      this.applyBaseMusicForMode();
      this.drawStaticArena();
      this.setupDarkSoulsFloor(1);
    } else if (options.mode === 'south_park') {
      this.stage = buildSouthParkStage(1);
      const boyDef = SOUTH_PARK_BOYS[this.southParkBoy];
      const p1 = this.createPlayer(
        1,
        colors[0] ?? 'cyan',
        ARENA_WIDTH * 0.25,
        1,
        inputs[0] ?? 'keyboard_p1',
        melees[0] ?? 'sword',
        rangeds[0] ?? 'dual_handguns',
      );
      p1.southParkSpec = boyDef;
      p1.southParkMelee = this.southParkMelee;
      p1.southParkRanged = this.southParkRanged;
      if (this.southParkBoy === 'cartman') {
        p1.stats.addModifier({ stat: 'maxHp', op: 'flatAdd', value: 35 }, 'common');
        p1.stats.addModifier({ stat: 'moveSpeed', op: 'percentAdd', value: -0.12 }, 'common');
        p1.stats.addModifier({ stat: 'damage', op: 'percentAdd', value: 0.14 }, 'common');
      } else if (this.southParkBoy === 'kenny') {
        p1.stats.addModifier({ stat: 'maxHp', op: 'flatAdd', value: -10 }, 'common');
        p1.stats.addModifier({ stat: 'moveSpeed', op: 'percentAdd', value: 0.18 }, 'common');
        p1.stats.addModifier({ stat: 'critChance', op: 'flatAdd', value: 0.09 }, 'common');
      } else if (this.southParkBoy === 'kyle') {
        p1.stats.addModifier({ stat: 'damage', op: 'percentAdd', value: 0.08 }, 'common');
        p1.stats.addModifier({ stat: 'critDamage', op: 'flatAdd', value: 0.2 }, 'common');
      } else {
        p1.stats.addModifier({ stat: 'maxHp', op: 'flatAdd', value: 12 }, 'common');
        p1.stats.addModifier({ stat: 'attackSpeed', op: 'percentAdd', value: 0.08 }, 'common');
        p1.stats.addModifier({ stat: 'armor', op: 'flatAdd', value: 5 }, 'common');
      }
      this.applyBossAvatarToPlayer(p1, this.bossAvatarId);
      p1.hp = p1.stats.getStat('maxHp');
      this.players = [p1];
      this.applyBaseMusicForMode();
      this.drawStaticArena();
      this.setupSouthParkStage(1);
    } else if (isThemedUniverseMode(options.mode)) {
      const uId = options.mode;
      this.themedBossDeck = [];
      this.themedMiniBossDeck = [];
      this.lastSpawnedThemedBossId = null;
      const hero = getUniverseHero(uId, options.themedUniverseHeroId);
      this.themedHeroId = hero.id;
      this.stage = buildThemedUniverseStage(uId, 1);
      const p1 = this.createPlayer(
        1,
        colors[0] ?? 'cyan',
        ARENA_WIDTH * 0.25,
        1,
        inputs[0] ?? 'keyboard_p1',
        hero.melee ?? melees[0] ?? 'sword',
        hero.ranged ?? rangeds[0] ?? 'dual_handguns',
      );
      p1.themedSpec = hero;
      p1.themedHeroId = hero.id;
      if (hero.hpBonus) {
        p1.stats.addModifier({ stat: 'maxHp', op: 'flatAdd', value: hero.hpBonus }, 'common');
      }
      if (hero.dmgMult && hero.dmgMult !== 1) {
        p1.stats.addModifier({ stat: 'damage', op: 'percentAdd', value: hero.dmgMult - 1 }, 'common');
      }
      if (hero.speedMult && hero.speedMult !== 1) {
        p1.stats.addModifier({ stat: 'moveSpeed', op: 'percentAdd', value: hero.speedMult - 1 }, 'common');
      }
      if (hero.critBonus) {
        p1.stats.addModifier({ stat: 'critChance', op: 'flatAdd', value: hero.critBonus }, 'common');
      }
      this.applyBossAvatarToPlayer(p1, this.bossAvatarId);
      p1.hp = p1.stats.getStat('maxHp');
      this.players = [p1];
      this.applyBaseMusicForMode();
      this.drawStaticArena();
      this.setupThemedUniverseStage(uId, 1);
    } else if (options.mode === 'pvp') {
      this.applyBaseMusicForMode();
      this.stage = buildPvpStage(options.pvpThemeIndex);
      const spawns = this.getPvpSpawns(playerCount);
      this.players = spawns.map((sp, idx) => {
        const pl = this.createPlayer(
          (idx + 1) as PlayerSlot,
          colors[idx] ?? 'cyan',
          sp.x,
          sp.facing,
          inputs[idx] ?? 'keyboard_p1',
          melees[idx] ?? 'sword',
          rangeds[idx] ?? 'dual_handguns',
        );
        if (idx === 0) this.applyBossAvatarToPlayer(pl, this.bossAvatarId);
        return pl;
      });
      this.drawStaticArena();
      this.spawnFloatingText(ARENA_WIDTH * 0.5, ARENA_HEIGHT * 0.34, 'ROUND 1 · FIGHT', this.stage.palette.accent, 38);
    } else if (options.mode === 'survival' || options.mode === 'coop_survival') {
      this.applyBaseMusicForMode();
      this.stage = buildSurvivalStage();
      const spawns = this.getSurvivalSpawns(playerCount);
      this.players = spawns.map((sp, idx) => {
        const pl = this.createPlayer(
          (idx + 1) as PlayerSlot,
          colors[idx] ?? 'cyan',
          sp.x,
          sp.facing,
          inputs[idx] ?? 'keyboard_p1',
          melees[idx] ?? 'sword',
          rangeds[idx] ?? 'dual_handguns',
        );
        if (idx === 0) this.applyBossAvatarToPlayer(pl, this.bossAvatarId);
        return pl;
      });
      this.drawStaticArena();
      this.setupSurvivalWave(1);
    } else {
      // Story or Roguelike (1P or Co-Op 2-4P)
      this.applyBaseMusicForMode();
      this.stage = buildStoryStage(1);
      const spawns = this.getStorySpawns(playerCount);
      this.players = spawns.map((sp, idx) => {
        const pl = this.createPlayer(
          (idx + 1) as PlayerSlot,
          colors[idx] ?? 'cyan',
          sp.x,
          sp.facing,
          inputs[idx] ?? 'keyboard_p1',
          melees[idx] ?? 'sword',
          rangeds[idx] ?? 'dual_handguns',
        );
        if (idx === 0) this.applyBossAvatarToPlayer(pl, this.bossAvatarId);
        return pl;
      });
      this.drawStaticArena();
      this.setupStoryStage(1);
    }

    this.callbacks.onStateChange('PLAYING');
    this.pushHudSnapshot();
  }

  public restartLastRun(): void {
    this.startRun(this.lastRunOptions);
  }

  public startOnlineMatch(
    mode: GameMode,
    themeIndex: number,
    onInput: (payload: OnlinePlayerInputPayload) => void,
    onDraftPick: (choiceIndex: number) => void,
  ): void {
    this.audio.unlock();
    this.isOnlineMode = true;
    this.onlineInputCallback = onInput;
    this.onlineDraftPickCallback = onDraftPick;
    this.onlineLastSnapshot = null;
    this.onlinePlayers.clear();
    this.onlineEnemies.clear();
    this.onlinePrevHeld = { left: false, right: false, down: false };
    this.onlinePendingActions = [];
    this.onlineInputSendTimer = 0;
    this.onlinePrevGameState = 'PLAYING';
    this.onlineSummaryEmitted = false;
    this.onlineLocalPaused = false;

    this.mode = mode;
    this.gameState = 'PLAYING';
    this.elapsedSeconds = 0;
    this.kills = 0;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.xp = 0;
    this.xpToNext = 60;
    this.level = 1;
    this.waveNumber = 1;
    this.pvpRound = 1;
    this.roundWinnerSlot = null;
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.timeScale = 1;
    this.shakeMag = 0;
    this.camZoom = 1;

    this.enemies = [];
    this.ragdolls = [];
    this.particles = [];
    if (this.ambientParticles.length === 0) {
      this.seedAmbientParticles();
    }
    this.lightningBolts = [];
    this.afterimages = [];
    this.pickups = [];
    this.enemyProjectiles = [];
    this.playerProjectiles = [];
    this.keysDown.clear();
    for (const fl of this.floatingLabels) {
      fl.active = false;
      fl.node.visible = false;
    }

    this.stage =
      mode === 'pvp'
        ? buildPvpStage(themeIndex)
        : mode === 'coop_survival' || mode === 'survival'
          ? buildSurvivalStage()
          : buildStoryStage(1);
    this.drawStaticArena();

    this.callbacks.onStateChange('PLAYING');
    this.pushHudSnapshot();
  }

  public stopOnlineMatch(): void {
    this.isOnlineMode = false;
    this.onlineInputCallback = null;
    this.onlineDraftPickCallback = null;
    this.onlineLastSnapshot = null;
    this.onlinePlayers.clear();
    this.onlineEnemies.clear();
    this.onlinePendingActions = [];
    this.onlineLocalPaused = false;
    this.returnToTitle();
  }

  public applyOnlineSnapshot(snapshot: OnlineMatchSnapshot): void {
    if (!this.isOnlineMode) return;

    const prevSnap = this.onlineLastSnapshot;
    const stageChanged =
      !prevSnap ||
      prevSnap.mode !== snapshot.mode ||
      prevSnap.waveOrStage !== snapshot.waveOrStage ||
      prevSnap.themeIndex !== snapshot.themeIndex;

    if (stageChanged) {
      if (snapshot.mode === 'pvp') {
        this.stage = buildPvpStage(snapshot.themeIndex);
      } else if (snapshot.mode === 'survival' || snapshot.mode === 'coop_survival') {
        this.stage = buildSurvivalStage();
      } else {
        this.stage = buildStoryStage(snapshot.waveOrStage);
      }
      this.drawStaticArena();
    }

    this.onlineLastSnapshot = snapshot;
    this.mode = snapshot.mode;
    this.gameState = snapshot.gameState;
    this.waveNumber = snapshot.waveOrStage;
    this.elapsedSeconds = snapshot.elapsedSeconds;
    this.kills = snapshot.kills;
    this.score = snapshot.score;
    this.combo = snapshot.combo;
    this.maxCombo = snapshot.maxCombo;
    this.hazardPhase = snapshot.hazardPhase;
    this.pvpRound = snapshot.pvpRound;
    this.pvpRoundsToWin = snapshot.pvpRoundsToWin;
    this.roundWinnerSlot = snapshot.roundWinnerSlot;
    this.xp = snapshot.xp;
    this.xpToNext = snapshot.xpToNext;
    this.level = snapshot.level;

    const activeSlots = new Set<number>();
    for (const ps of snapshot.players) {
      activeSlots.add(ps.slot);
      const existing = this.onlinePlayers.get(ps.slot);
      const col = getFighterColor(ps.colorId);
      if (existing) {
        const jumpDist = Math.hypot(ps.x - existing.renderX, ps.y - existing.renderY);
        existing.snap = ps;
        existing.colorOption = col;
        if (jumpDist > 180) {
          existing.renderX = ps.x;
          existing.renderY = ps.y;
          existing.rig = createInitialRigState(ps.x, ps.y);
        }
      } else {
        this.onlinePlayers.set(ps.slot, {
          snap: ps,
          renderX: ps.x,
          renderY: ps.y,
          rig: createInitialRigState(ps.x, ps.y),
          runPhase: 0,
          colorOption: col,
        });
      }
    }
    for (const slot of [...this.onlinePlayers.keys()]) {
      if (!activeSlots.has(slot)) {
        this.onlinePlayers.delete(slot);
      }
    }

    const activeEnemyIds = new Set<number>();
    for (const es of snapshot.enemies) {
      activeEnemyIds.add(es.id);
      const existing = this.onlineEnemies.get(es.id);
      if (existing) {
        existing.snap = es;
      } else {
        this.onlineEnemies.set(es.id, {
          snap: es,
          renderX: es.x,
          renderY: es.y,
          rig: createInitialRigState(es.x, es.y),
          runPhase: Math.random() * Math.PI * 2,
        });
      }
    }
    for (const eid of [...this.onlineEnemies.keys()]) {
      if (!activeEnemyIds.has(eid)) {
        this.onlineEnemies.delete(eid);
      }
    }

    if (snapshot.gameState !== 'GAME_OVER') {
      this.onlineSummaryEmitted = false;
    }

    if (snapshot.gameState !== this.onlinePrevGameState) {
      this.onlinePrevGameState = snapshot.gameState;
      this.onlineLocalPaused = false;
      this.callbacks.onStateChange(snapshot.gameState);
    }

    if (snapshot.gameState === 'GAME_OVER' && snapshot.summary && !this.onlineSummaryEmitted) {
      this.onlineSummaryEmitted = true;
      this.callbacks.onGameOver(snapshot.summary);
    }

    this.pushOnlineHudSnapshot(snapshot);
  }

  public applyOnlineEvents(events: OnlineMatchEvent[]): void {
    if (!this.isOnlineMode) return;
    for (const ev of events) {
      if (ev.kind === 'sfx') {
        switch (ev.sound) {
          case 'whoosh':
            this.audio.playWhoosh(ev.pitch ?? 1, 0.25);
            break;
          case 'impact':
            this.audio.playImpact(Boolean(ev.heavy), Boolean(ev.crit));
            break;
          case 'parry':
            this.audio.playParry();
            break;
          case 'block':
            this.audio.playBlock();
            break;
          case 'jump':
            this.audio.playJump(Boolean(ev.isDouble));
            break;
          case 'dash':
            this.audio.playDash();
            break;
          case 'land':
            this.audio.playLand();
            break;
          case 'special':
            this.audio.playSpecial();
            break;
          case 'pickup':
            this.audio.playPickup(ev.pickupType ?? 'heal');
            break;
          case 'stageClear':
            this.audio.playStageClear();
            break;
          case 'levelUp':
            this.audio.playLevelUp();
            break;
          case 'zap':
            this.audio.playZap();
            break;
        }
      } else if (ev.kind === 'ring') {
        this.emitRing(ev.x, ev.y, ev.color, ev.radius);
      } else if (ev.kind === 'sparks') {
        this.emitSparks(ev.x, ev.y, ev.color, ev.count, ev.speed);
      } else if (ev.kind === 'ink') {
        this.emitInk(ev.x, ev.y, ev.color, ev.count);
      } else if (ev.kind === 'dust') {
        this.emitDust(ev.x, ev.y, ev.dir);
      } else if (ev.kind === 'lightning') {
        this.lightningBolts.push({
          points: ev.points,
          color: ev.color,
          life: 0.16,
          maxLife: 0.16,
        });
      } else if (ev.kind === 'afterimage') {
        this.afterimages.push({
          x: ev.x,
          y: ev.y,
          facing: ev.facing,
          life: 0.18,
          maxLife: 0.18,
          color: ev.color,
        });
      } else if (ev.kind === 'text') {
        this.spawnFloatingText(ev.x, ev.y, ev.text, ev.color, ev.size);
      } else if (ev.kind === 'shake') {
        this.addCameraShake(ev.dx, ev.dy);
      } else if (ev.kind === 'ragdoll') {
        this.ragdolls.push(
          new VerletRagdoll(
            createInitialRigState(ev.x, ev.y),
            ev.vx,
            ev.vy,
            ev.color,
            ev.lineWidth,
            ev.scale,
          ),
        );
      }
    }
  }

  public selectDraftChoice(index: number): void {
    if (this.isOnlineMode) {
      if (this.gameState === 'DRAFT_PICK' && this.onlineLastSnapshot?.draftPrompt) {
        this.onlineDraftPickCallback?.(index);
      }
      return;
    }

    if (this.gameState !== 'DRAFT_PICK' || this.draftQueue.length === 0) return;
    const current = this.draftQueue[0];
    const chosen = current.options[index];
    if (!chosen) return;

    const player = this.players.find((p) => p.slot === current.playerSlot);
    if (player) {
      const prevMaxHp = player.stats.getStat('maxHp');
      const prevShield = player.stats.getStat('shield');

      player.ownedPerks[chosen.perk.id] = chosen.nextLevel;
      player.stats.addModifiers(chosen.perk.modifiers, chosen.rarity);
      if (chosen.perk.triggers) {
        for (const trig of chosen.perk.triggers) {
          player.triggers.push(trig);
        }
      }

      if (chosen.perk.id === 'souls_estus') {
        player.maxFlaskCharges = Math.min(8, player.maxFlaskCharges + 1);
        player.flaskCharges = player.maxFlaskCharges;
      } else if (chosen.perk.id === 'souls_vigor') {
        player.hp = Math.min(player.stats.getStat('maxHp'), player.hp + 40);
      } else if (chosen.perk.id === 'souls_endurance') {
        player.maxStamina = Math.round(player.maxStamina + 14);
        player.stamina = player.maxStamina;
      }

      const newMaxHp = player.stats.getStat('maxHp');
      const newShield = player.stats.getStat('shield');
      if (newMaxHp > prevMaxHp) {
        player.hp = Math.min(newMaxHp, player.hp + (newMaxHp - prevMaxHp));
      }
      if (newShield > prevShield) {
        player.shield = Math.min(newShield, player.shield + (newShield - prevShield));
      }

      player.lastPickupLabel = chosen.perk.name;
      player.lastPickupTimer = 2.4;
      this.emitRing(player.x, player.y - 36, player.colorOption.neonHex, 95);
      this.spawnFloatingText(
        player.x,
        player.y - 84,
        `${chosen.perk.name.toUpperCase()} LV.${chosen.nextLevel}`,
        player.colorOption.neonHex,
        26,
      );
      this.audio.playPickup('maxhp');
      this.checkStatAndKillMilestones(player);
      this.evaluatePlayerTransformations(player);
    }

    this.draftQueue.shift();
    if (this.draftQueue.length === 0) {
      this.gameState = 'PLAYING';
      this.callbacks.onStateChange('PLAYING');
    }
    this.pushHudSnapshot();
  }

  public togglePause(): void {
    if (this.isOnlineMode) {
      if (this.gameState === 'PLAYING' || this.onlineLocalPaused) {
        this.onlineLocalPaused = !this.onlineLocalPaused;
        this.keysDown.clear();
        this.callbacks.onStateChange(this.onlineLocalPaused ? 'PAUSED' : this.gameState);
      }
      return;
    }

    if (this.gameState === 'PLAYING') {
      this.gameState = 'PAUSED';
      this.keysDown.clear();
      for (const p of this.players) p.blockHeld = false;
      this.callbacks.onStateChange('PAUSED');
      this.pushHudSnapshot();
    } else if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.callbacks.onStateChange('PLAYING');
      this.pushHudSnapshot();
    }
  }

  public returnToTitle(): void {
    this.isOnlineMode = false;
    this.onlineLocalPaused = false;
    this.onlineLastSnapshot = null;
    this.onlinePlayers.clear();
    this.onlineEnemies.clear();
    this.bossMusicOverrideActive = false;
    this.bossIntroCutsceneTimer = 0;
    this.bossFocusEnemy = null;
    this.shieldDeflectSfxCooldown = 0;
    this.snowParticles = [];
    this.digitalRainColumns = [];
    this.audio.setBossThemeOverride(null);
    this.audio.setMusicTheme(this.getBaseStandardMusicTheme(), 1, this.musicTrackIndex);
    this.gameState = 'TITLE_MENU';
    this.transformCutsceneTimer = 0;
    this.transformFocusPlayer = null;
    this.enemies = [];
    this.ragdolls = [];
    this.pickups = [];
    this.enemyProjectiles = [];
    this.playerProjectiles = [];
    this.lightningBolts = [];
    this.afterimages = [];
    this.draftQueue = [];
    this.activeReward = null;
    this.rewardTimer = 0;
    this.keysDown.clear();
    const isMultiPlayer =
      this.lastRunOptions.mode === 'coop_survival' ||
      this.lastRunOptions.mode === 'coop_story' ||
      this.lastRunOptions.mode === 'coop_roguelike' ||
      this.lastRunOptions.mode === 'pvp';
    const previewCount = (isMultiPlayer ? (this.lastRunOptions.playerCount ?? 2) : 1) as PlayerSlot;
    this.setPreviewAppearance(
      this.lastRunOptions.p1Color,
      this.lastRunOptions.p2Color,
      isMultiPlayer,
      this.lastRunOptions.pvpThemeIndex,
      this.lastRunOptions.playerColors,
      previewCount,
      this.lastRunOptions.playerMeleeWeapons,
      this.lastRunOptions.playerRangedWeapons,
    );
    this.callbacks.onStateChange('TITLE_MENU');
    this.pushHudSnapshot();
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  private createPlayer(
    slot: PlayerSlot,
    colorId: FighterColorId,
    startX: number,
    facing: 1 | -1,
    inputSource: InputSourceId = 'keyboard_p1',
    meleeWeapon: MeleeWeaponId = 'sword',
    rangedWeapon: RangedWeaponId = 'dual_handguns',
  ): PlayerEntity {
    const startY = this.stage.floorY;
    const isPvp = this.mode === 'pvp';
    const isSouls = this.mode === 'dark_souls';
    const stats = new StatsManager(isPvp);
    if (isSouls) {
      stats.addModifier({ stat: 'maxHp', op: 'flatAdd', value: 45 }, 'common');
      stats.addModifier({ stat: 'damage', op: 'flatAdd', value: 6 }, 'common');
    }
    const maxHp = stats.getStat('maxHp');
    return {
      slot,
      id: -slot,
      inputSource,
      colorOption: getFighterColor(colorId),
      meleeWeapon,
      rangedWeapon,
      x: startX,
      y: startY,
      vx: 0,
      vy: 0,
      facing,
      grounded: true,
      jumpsLeft: 1 + Math.floor(stats.getStat('extraJumps')),
      hp: maxHp,
      shield: stats.getStat('shield'),
      timeSinceDamage: 5,
      energy: isPvp ? 0 : 35,
      maxEnergy: 100,
      stamina: 100,
      maxStamina: 100,
      staminaRegenDelay: 0,
      flaskCharges: isSouls ? 3 : 0,
      maxFlaskCharges: isSouls ? 3 : 0,
      souls: 0,
      transformTier: 1,
      backstepCooldown: 0,
      stats,
      ownedPerks: {},
      triggers: [],
      triggerCooldowns: new Map<string, number>(),
      action: 'idle',
      actionTimer: 0,
      actionDuration: 0,
      currentMove: null,
      moveHitIds: new Set<number>(),
      comboQueue: null,
      twinStrikePending: false,
      dashTimer: 0,
      dashCooldown: 0,
      shootCooldown: 0,
      gunFlashTimer: 0,
      lowGravityTimer: 0,
      overdriveTimer: 0,
      shotCounter: 0,
      invulnTimer: 0,
      parryWindowTimer: 0,
      parryFlashTimer: 0,
      hitstunTimer: 0,
      flashWhiteTimer: 0,
      dropThroughTimer: 0,
      runPhase: 0,
      blockHeld: false,
      downed: false,
      pvpEliminated: false,
      bleedoutTimer: 12,
      reviveProgress: 0,
      pvpWins: 0,
      lastPickupLabel: null,
      lastPickupTimer: 0,
      input: {
        jumpBuffer: 0,
        dashBuffer: 0,
        lightBuffer: 0,
        heavyBuffer: 0,
        specialBuffer: 0,
        shootBuffer: 0,
        flaskBuffer: 0,
      },
      rig: createInitialRigState(startX, startY),
    };
  }

  private resetPlayerForPvpRound(p: PlayerEntity, startX: number, facing: 1 | -1): void {
    const startY = this.stage.floorY;
    p.x = startX;
    p.y = startY;
    p.vx = 0;
    p.vy = 0;
    p.facing = facing;
    p.grounded = true;
    p.jumpsLeft = 1 + Math.floor(p.stats.getStat('extraJumps'));
    p.hp = p.stats.getStat('maxHp');
    p.shield = p.stats.getStat('shield');
    p.energy = 0;
    p.stamina = p.maxStamina;
    p.staminaRegenDelay = 0;
    p.backstepCooldown = 0;
    p.action = 'idle';
    p.actionTimer = 0;
    p.actionDuration = 0;
    p.currentMove = null;
    p.moveHitIds.clear();
    p.comboQueue = null;
    p.twinStrikePending = false;
    p.dashTimer = 0;
    p.dashCooldown = 0;
    p.shootCooldown = 0;
    p.gunFlashTimer = 0;
    p.lowGravityTimer = 0;
    p.invulnTimer = 0.5;
    p.parryWindowTimer = 0;
    p.parryFlashTimer = 0;
    p.hitstunTimer = 0;
    p.flashWhiteTimer = 0;
    p.blockHeld = false;
    p.downed = false;
    p.pvpEliminated = false;
    p.bleedoutTimer = 12;
    p.reviveProgress = 0;
    p.input = {
      jumpBuffer: 0,
      dashBuffer: 0,
      lightBuffer: 0,
      heavyBuffer: 0,
      specialBuffer: 0,
      shootBuffer: 0,
      flaskBuffer: 0,
    };
    p.rig = createInitialRigState(startX, startY);
  }

  private getTeamCurse(): number {
    return this.players.reduce((acc, p) => acc + p.stats.getStat('curse'), 0);
  }

  private emitRewardEvent(
    kind: RewardEventKind,
    title: string,
    subtitle: string,
    bonusScore: number,
    reels: [string, string, string],
    rewardEffect: string | undefined,
    accentHex: string,
    fullScreen: boolean,
  ): void {
    if (bonusScore > 0) {
      this.score += bonusScore;
    }
    this.activeReward = {
      id: this.rewardIdSeq++,
      kind,
      title,
      subtitle,
      bonusScore,
      reels,
      rewardEffect,
      accentHex,
      fullScreen: this.reducedFlashing ? false : fullScreen,
    };
    this.rewardTimer = this.reducedFlashing ? 1.55 : fullScreen ? 2.4 : 1.9;
    if (!this.reducedFlashing) {
      this.audio.triggerVisualPulse(fullScreen ? 1.0 : 0.72);
    }
    for (const p of this.players) {
      if (!p.downed && !p.pvpEliminated) {
        this.emitRing(p.x, p.y - 36, Number.parseInt(accentHex.replace('#', ''), 16) || p.colorOption.neonHex, fullScreen ? 140 : 88);
      }
    }
    this.pushHudSnapshot();
  }

  private grantAutoUpgradeBoon(p: PlayerEntity): string {
    const options = rollDraftChoices(p.ownedPerks, p.stats.getStat('luck') + 0.35, 1);
    const chosen = options[0];
    if (!chosen) {
      p.hp = Math.min(p.stats.getStat('maxHp'), p.hp + 25);
      return '+25 VITALITY';
    }
    const prevMaxHp = p.stats.getStat('maxHp');
    p.ownedPerks[chosen.perk.id] = chosen.nextLevel;
    p.stats.addModifiers(chosen.perk.modifiers, chosen.rarity);
    if (chosen.perk.triggers) {
      for (const trig of chosen.perk.triggers) {
        p.triggers.push(trig);
      }
    }
    const newMaxHp = p.stats.getStat('maxHp');
    if (newMaxHp > prevMaxHp) {
      p.hp = Math.min(newMaxHp, p.hp + (newMaxHp - prevMaxHp));
    }
    p.lastPickupLabel = `${chosen.perk.name} Lv.${chosen.nextLevel}`;
    p.lastPickupTimer = 2.6;
    return `${chosen.perk.name.toUpperCase()} LV.${chosen.nextLevel}`;
  }

  private triggerJackpotSpin(sourcePlayer: PlayerEntity): void {
    this.jackpotMeter = 0;
    const roll = Math.random();
    if (roll < 0.24) {
      for (const p of this.players) {
        p.overdriveTimer = Math.max(p.overdriveTimer, 8.5);
        p.energy = p.maxEnergy;
      }
      this.scoreMultiplier = Math.max(this.scoreMultiplier, 2.5);
      this.audio.playJackpotFanfare('jackpot');
      this.triggerColorExplosionRain(sourcePlayer.x, sourcePlayer.y - 45, [0xfacc15, 0x38bdf8, 0xf43f5e, 0xa855f7, 0x10b981], 1.25);
      const themedTitle =
        this.mode === 'south_park'
          ? '777 CITY WOK JACKPOT!'
          : isThemedUniverseMode(this.mode)
            ? `777 ${getThemedUniverse(this.mode).menuStyle.surgeLabel.toUpperCase()} JACKPOT!`
            : '777 SUPER JACKPOT!';
      const themedSub =
        this.mode === 'south_park'
          ? 'TRIPLE CITY OVERDRIVE ENGAGED'
          : isThemedUniverseMode(this.mode)
            ? `${getThemedUniverse(this.mode).shortLabel.toUpperCase()} OVERDRIVE ENGAGED`
            : 'TRIPLE OVERDRIVE ENGAGED';
      const themedEffect =
        this.mode === 'south_park'
          ? '2.5x SCORE · +45% FIRE RATE · FULL CITY SURGE'
          : isThemedUniverseMode(this.mode)
            ? `2.5x SCORE · +45% FIRE RATE · FULL ${getThemedUniverse(this.mode).menuStyle.surgeLabel.toUpperCase()}`
            : '2.5x SCORE · +45% FIRE RATE · FULL SURGE';
      this.emitRewardEvent(
        'jackpot',
        themedTitle,
        themedSub,
        2500,
        ['7', '7', '7'],
        themedEffect,
        '#facc15',
        true,
      );
    } else if (roll < 0.5) {
      const gainedName = this.grantAutoUpgradeBoon(sourcePlayer);
      this.audio.playJackpotFanfare('mega');
      this.triggerColorExplosionRain(sourcePlayer.x, sourcePlayer.y - 45, [0x38bdf8, 0x22d3ee, 0xfacc15, 0xffffff], 1.05);
      this.emitRewardEvent(
        'jackpot',
        'ARSENAL JACKPOT!',
        'AUTOMATIC WEAPON MODULE EQUIPPED',
        1500,
        ['💎', '💎', '💎'],
        gainedName,
        '#38bdf8',
        true,
      );
    } else if (roll < 0.76) {
      for (const p of this.players) {
        p.energy = p.maxEnergy;
        p.overdriveTimer = Math.max(p.overdriveTimer, 6.0);
        p.stats.addModifier({ stat: 'fireRate', op: 'percentAdd', value: 0.1 }, 'uncommon');
      }
      this.audio.playJackpotFanfare('mega');
      this.triggerColorExplosionRain(sourcePlayer.x, sourcePlayer.y - 45, [0xa855f7, 0xf43f5e, 0x38bdf8, 0xfacc15], 1.05);
      const feverLabel =
        this.mode === 'south_park'
          ? 'CITY SURGE'
          : isThemedUniverseMode(this.mode)
            ? getThemedUniverse(this.mode).menuStyle.surgeLabel.toUpperCase()
            : 'SURGE';
      this.emitRewardEvent(
        'jackpot',
        this.mode === 'south_park'
          ? 'CITY SURGE FEVER!'
          : isThemedUniverseMode(this.mode)
            ? `${feverLabel} FEVER!`
            : 'HYPER SURGE FEVER!',
        `PERMANENT +10% FIRE RATE & FULL ${feverLabel}`,
        1250,
        ['⚡', '⚡', '⚡'],
        'BARRELS OVERCLOCKED',
        '#a855f7',
        true,
      );
    } else {
      for (const p of this.players) {
        if (!p.downed) {
          p.hp = p.stats.getStat('maxHp');
          p.shield = p.stats.getStat('shield');
        }
      }
      this.audio.playJackpotFanfare('bonus');
      this.triggerColorExplosionRain(sourcePlayer.x, sourcePlayer.y - 45, [0x10b981, 0x34d399, 0xfacc15, 0x38bdf8], 1.05);
      this.emitRewardEvent(
        'jackpot',
        'GOLDEN RECOVERY!',
        'FULL VITALITY + BONUS CACHE',
        1800,
        ['★', '★', '★'],
        '100% HP RESTORED',
        '#10b981',
        true,
      );
    }
  }

  private triggerColorExplosionRain(
    arenaX: number,
    arenaY: number,
    palette: number[],
    intensity = 1,
  ): void {
    if (this.reducedFlashing) return;
    const vw = this.app?.screen.width ?? window.innerWidth;
    const vh = this.app?.screen.height ?? window.innerHeight;
    const scale = this.worldContainer.scale.x || 1;
    const ox = this.worldContainer.x + arenaX * scale;
    const oy = this.worldContainer.y + arenaY * scale;
    const isSp = this.mode === 'south_park' || this.stage.isSouthPark;
    const activePalette = isSp ? [0xffffff, 0xf8fafc, 0xf1f5f9] : palette;

    // 1) Central radial color explosion shards (or crisp white snow flurry in South Park)
    const burstCount = Math.min(48, Math.round(32 * intensity));
    for (let i = 0; i < burstCount; i++) {
      const ang = (i / burstCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const spd = (240 + Math.random() * 440) * Math.sqrt(intensity);
      const col = activePalette[i % activePalette.length];
      this.colorRainParticles.push({
        x: ox,
        y: oy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 110,
        w: isSp ? 4.5 + Math.random() * 3.5 : 5 + Math.random() * 5,
        h: isSp ? 4.5 + Math.random() * 3.5 : 12 + Math.random() * 14,
        color: col,
        life: 1.5 + Math.random() * 0.85,
        maxLife: 2.35,
        flutterPhase: Math.random() * Math.PI * 2,
        rot: ang,
        vRot: (Math.random() - 0.5) * 9,
        kind: 'burst',
      });
    }

    // 2) Wide canopy color rain (or snow flurry in South Park) falling across the foreground
    const rainCount = Math.min(90, Math.round(64 * intensity));
    for (let i = 0; i < rainCount; i++) {
      const col = activePalette[Math.floor(Math.random() * activePalette.length)];
      this.colorRainParticles.push({
        x: Math.random() * vw,
        y: -25 - Math.random() * vh * 0.45,
        vx: (Math.random() - 0.5) * 75,
        vy: isSp ? 95 + Math.random() * 120 : 150 + Math.random() * 210,
        w: isSp ? 4 + Math.random() * 3.5 : 4 + Math.random() * 4,
        h: isSp ? 4 + Math.random() * 3.5 : 14 + Math.random() * 18,
        color: col,
        life: 3.1 + Math.random() * 1.4,
        maxLife: 4.5,
        flutterPhase: Math.random() * Math.PI * 2,
        rot: (Math.random() - 0.5) * 0.6,
        vRot: (Math.random() - 0.5) * 4.5,
        kind: 'rain',
      });
    }

    // Cap max particle pool to keep rendering crisp
    if (this.colorRainParticles.length > 220) {
      this.colorRainParticles.splice(0, this.colorRainParticles.length - 220);
    }
  }

  private checkStatAndKillMilestones(p: PlayerEntity): void {
    if (this.mode === 'pvp' || this.milestoneCooldownTimer > 0 || this.rewardTimer > 0) {
      return;
    }

    const triggerMilestone = (
      key: string,
      title: string,
      subtitle: string,
      bonusScore: number,
      reels: [string, string, string],
      effectLabel: string,
      accentHex: string,
      palette: number[],
      applyBoon: () => void,
    ): boolean => {
      if (this.triggeredMilestones.has(key)) return false;
      this.triggeredMilestones.add(key);
      this.milestoneCooldownTimer = 18;
      applyBoon();
      this.audio.playJackpotFanfare('bonus');
      this.triggerColorExplosionRain(p.x, p.y - 40, palette, 1.15);
      this.emitRewardEvent(
        'milestone',
        title,
        subtitle,
        bonusScore,
        reels,
        effectLabel,
        accentHex,
        true,
      );
      return true;
    };

    const killGates = [10, 25, 50, 80, 120, 175, 250];
    for (const kg of killGates) {
      if (this.kills >= kg && !this.triggeredMilestones.has(`kills_${kg}`)) {
        if (
          triggerMilestone(
            `kills_${kg}`,
            `${kg} KILLS MILESTONE!`,
            'SLOT REWARD TRIGGERED · BATTLE FRENZY',
            450 + kg * 15,
            ['⚔', '★', '⚔'],
            '+8% ATTACK & FULL ENERGY',
            '#facc15',
            [0xfacc15, 0xf43f5e, 0x38bdf8, 0xa855f7],
            () => {
              p.stats.addModifier({ stat: 'damage', op: 'percentAdd', value: 0.08 }, 'uncommon');
              p.energy = p.maxEnergy;
            },
          )
        ) {
          return;
        }
      }
    }

    const maxHp = Math.round(p.stats.getStat('maxHp'));
    for (const hpGate of [140, 200, 280, 360]) {
      if (maxHp >= hpGate && !this.triggeredMilestones.has(`hp_${hpGate}`)) {
        if (
          triggerMilestone(
            `hp_${hpGate}`,
            `${hpGate} VITALITY MILESTONE!`,
            'TITAN HEART SLOT BONUS',
            650,
            ['🔥', '★', '🔥'],
            '+35% HEAL & +15 BONUS SHIELD',
            '#10b981',
            [0x10b981, 0x34d399, 0xfacc15, 0x38bdf8],
            () => {
              p.hp = Math.min(p.stats.getStat('maxHp'), p.hp + Math.round(maxHp * 0.35));
              p.stats.addModifier({ stat: 'shield', op: 'flatAdd', value: 15 }, 'uncommon');
              p.shield = Math.min(p.stats.getStat('shield'), p.shield + 15);
            },
          )
        ) {
          return;
        }
      }
    }

    const armorPct = Math.round(p.stats.getDamageReduction() * 100);
    for (const armGate of [15, 28, 42]) {
      if (armorPct >= armGate && !this.triggeredMilestones.has(`armor_${armGate}`)) {
        if (
          triggerMilestone(
            `armor_${armGate}`,
            `${armGate}% ARMOR MILESTONE!`,
            'AEGIS FORTIFICATION JACKPOT',
            700,
            ['💎', '⚡', '💎'],
            '+6% ARMOR & OVERDRIVE SHELL',
            '#38bdf8',
            [0x38bdf8, 0x22d3ee, 0xffffff, 0xfacc15],
            () => {
              p.stats.addModifier({ stat: 'armor', op: 'flatAdd', value: 6 }, 'rare');
              p.overdriveTimer = Math.max(p.overdriveTimer, 6.0);
            },
          )
        ) {
          return;
        }
      }
    }

    const critPct = Math.round(p.stats.getStat('critChance') * 100);
    for (const critGate of [25, 42, 60]) {
      if (critPct >= critGate && !this.triggeredMilestones.has(`crit_${critGate}`)) {
        if (
          triggerMilestone(
            `crit_${critGate}`,
            `${critGate}% CRIT MILESTONE!`,
            'PRECISION HYPER-SLOT',
            750,
            ['⚡', '7', '⚡'],
            '+20% CRIT DAMAGE & +12% FIRE RATE',
            '#a855f7',
            [0xa855f7, 0xf43f5e, 0xfacc15, 0x38bdf8],
            () => {
              p.stats.addModifier({ stat: 'critDamage', op: 'flatAdd', value: 0.2 }, 'rare');
              p.stats.addModifier({ stat: 'fireRate', op: 'percentAdd', value: 0.12 }, 'uncommon');
            },
          )
        ) {
          return;
        }
      }
    }
  }

  private evaluatePlayerTransformations(p: PlayerEntity): void {
    if (this.mode === 'pvp' || this.mode === 'south_park') return;
    const perkCount = Object.values(p.ownedPerks).reduce((a, b) => a + b, 0);
    const power = computePlayerPowerScore({
      runLevel: this.level,
      waveOrStage: this.waveNumber,
      kills: this.kills,
      perkCount,
      damageStat: p.stats.getStat('damage'),
      maxHpStat: p.stats.getStat('maxHp'),
      critChance: p.stats.getStat('critChance'),
    });
    const spec = resolveTransformTierFromPower(power);
    if (spec.tier > p.transformTier) {
      p.transformTier = spec.tier;
      this.audio.playTransformationAwaken(spec.tier);
      this.transformCutsceneDuration = this.reducedFlashing ? 0.65 : 2.1;
      this.transformCutsceneTimer = this.transformCutsceneDuration;
      this.transformFocusPlayer = p;
      p.invulnTimer = Math.max(p.invulnTimer, this.transformCutsceneDuration + 0.35);
      p.energy = Math.min(p.maxEnergy, p.energy + 45);
      this.addCameraShake(0, 12);
      this.emitRing(p.x, p.y - 38, p.colorOption.neonHex, 195);
      this.emitSparks(p.x, p.y - 38, p.colorOption.neonHex, this.reducedFlashing ? 10 : 28, 380);
      this.spawnFloatingText(
        p.x,
        p.y - 106,
        `ASCENSION MODE ${spec.roman}: ${spec.name.toUpperCase()}!`,
        p.colorOption.neonHex,
        34,
      );
      this.pushHudSnapshot();
    }
  }

  private setupSurvivalWave(wave: number): void {
    this.waveNumber = wave;
    if (wave > 1) {
      this.drawStaticArena();
    }
    const diffCfg = getDifficultyConfig(this.difficulty);
    const playerCount = Math.max(1, this.players.length);
    const curseMult = 1 + this.getTeamCurse();
    const queue: EnemyArchetype[] = [];
    const baseTotal = 4 + Math.floor(wave * 1.8);
    const countScale = 1 + (playerCount - 1) * 0.38;
    const total = Math.round(baseTotal * countScale * curseMult);

    for (let i = 0; i < total; i++) {
      const r = Math.random();
      if (wave >= 3 && r < 0.22 + diffCfg.eliteBias * 0.5) {
        queue.push('striker');
      } else if (wave >= 2 && r < 0.44 + diffCfg.eliteBias) {
        queue.push('brute');
      } else {
        queue.push('rusher');
      }
    }

    const isBossWave = wave % 5 === 0;
    if (isBossWave) {
      queue.push('boss');
    }

    this.waveSpawnQueue = queue;
    this.waveSpawnTimer = 0.4;
    this.reviveDownedAllies(0.4);
    for (const p of this.players) {
      this.evaluatePlayerTransformations(p);
    }

    if (wave > 1 && isThreatTierMilestone(wave)) {
      this.spawnFloatingText(
        ARENA_WIDTH * 0.5,
        ARENA_HEIGHT * 0.22,
        'THREAT TIER UP (+5% HP / +7% DMG)',
        0xf59e0b,
        30,
      );
    }

    // Every non-initial wave triggers a flashy Survival level-up / slot-machine reward
    if (wave > 1) {
      this.audio.playWaveTransition(isBossWave);
      let waveBoon: string | undefined;
      if (wave % 2 === 1 && this.players[0]) {
        waveBoon = this.grantAutoUpgradeBoon(this.players[0]);
      }
      const bonus = wave * 350;
      this.emitRewardEvent(
        isBossWave ? 'boss' : 'wave',
        isBossWave ? `WAVE ${wave} · BOSS ALERT` : `WAVE ${wave} ENGAGED`,
        isBossWave ? 'HIGH-THREAT CHALLENGER APPROACHING' : `WAVE ${wave - 1} CLEARED · ESCALATION MULTIPLIER UP`,
        bonus,
        isBossWave ? ['🔥', '⚔', '🔥'] : ['⚡', '★', '⚡'],
        waveBoon ?? `SURVIVAL BONUS x${this.scoreMultiplier.toFixed(1)}`,
        isBossWave ? '#f43f5e' : '#38bdf8',
        wave % 3 === 0 || isBossWave,
      );
    }

    this.spawnFloatingText(
      ARENA_WIDTH * 0.5,
      ARENA_HEIGHT * 0.34,
      isBossWave ? `WAVE ${wave} · BOSS` : `WAVE ${wave}`,
      isBossWave ? 0xf43f5e : 0x38bdf8,
      40,
    );
  }

  private setupStoryStage(stageNum: number): void {
    this.waveNumber = stageNum;
    this.stage = buildStoryStage(stageNum);
    this.drawStaticArena();

    const diffCfg = getDifficultyConfig(this.difficulty);
    const playerCount = Math.max(1, this.players.length);
    const curseMult = 1 + this.getTeamCurse() * 0.6;
    const countScale = 1 + (playerCount - 1) * 0.35;
    const count = Math.round(this.stage.enemyCount * countScale * curseMult);

    const queue: EnemyArchetype[] = [];
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      if (stageNum >= 2 && r < 0.26 + diffCfg.eliteBias * 0.5) {
        queue.push('striker');
      } else if (r < 0.48 + diffCfg.eliteBias) {
        queue.push('brute');
      } else {
        queue.push('rusher');
      }
    }
    if (this.stage.hasBoss) {
      queue.push('boss');
    }

    this.waveSpawnQueue = queue;
    this.waveSpawnTimer = 0.4;
    this.reviveDownedAllies(0.45);

    const spawns = this.getStorySpawns(playerCount);
    this.players.forEach((p, idx) => {
      const sp = spawns[idx] ?? spawns[0];
      p.x = sp.x;
      p.y = this.stage.floorY;
      p.vx = 0;
      p.vy = 0;
      p.facing = sp.facing;
      p.rig = createInitialRigState(p.x, p.y);
      this.evaluatePlayerTransformations(p);
    });

    if (stageNum > 1 && isThreatTierMilestone(stageNum)) {
      this.spawnFloatingText(
        ARENA_WIDTH * 0.5,
        ARENA_HEIGHT * 0.22,
        'THREAT TIER UP (+5% HP / +7% DMG)',
        0xf59e0b,
        30,
      );
    }

    if (stageNum > 1) {
      this.audio.playWaveTransition(this.stage.hasBoss);
      const accentHex = numberToHex(this.stage.palette.accent);
      const boon = !this.isRoguelikeMode() && this.players[0] ? this.grantAutoUpgradeBoon(this.players[0]) : undefined;
      this.emitRewardEvent(
        this.stage.hasBoss ? 'boss' : 'stage',
        `STAGE ${stageNum} · ${this.stage.title.toUpperCase()}`,
        this.stage.hasBoss ? 'ARENA COLOR SHIFT · BOSS ENCOUNTER' : 'NEW REALM COLOR SYNCED',
        stageNum * 450,
        this.stage.hasBoss ? ['⚔', '7', '⚔'] : ['★', '💎', '★'],
        boon ?? 'STAGE TRANSITION BONUS',
        accentHex,
        true,
      );
    }

    this.spawnFloatingText(
      ARENA_WIDTH * 0.5,
      ARENA_HEIGHT * 0.32,
      `STAGE ${stageNum} · ${this.stage.title.toUpperCase()}`,
      this.stage.palette.accent,
      36,
    );
  }

  private setupDarkSoulsFloor(floorNum: number): void {
    this.waveNumber = floorNum;
    const chapter = getDarkSoulsChapterForFloor(floorNum);
    this.stage = buildDarkSoulsStage(floorNum);
    this.audio.setMusicTheme('symphonic', floorNum, this.musicTrackIndex);
    this.drawStaticArena();

    const p = this.players[0];
    if (p) {
      p.x = ARENA_WIDTH * 0.22;
      p.y = this.stage.floorY;
      p.vx = 0;
      p.vy = 0;
      p.facing = 1;
      p.stamina = p.maxStamina;
      p.rig = createInitialRigState(p.x, p.y);

      if (this.stage.isBonfireFloor) {
        p.hp = p.stats.getStat('maxHp');
        p.flaskCharges = p.maxFlaskCharges;
        this.audio.playFlaskDrink();
        this.emitRing(ARENA_WIDTH * 0.5, this.stage.floorY - 26, 0xf59e0b, 160);
        this.spawnFloatingText(
          ARENA_WIDTH * 0.5,
          ARENA_HEIGHT * 0.28,
          `BONFIRE KINDLED · ${chapter.realmName.toUpperCase()}`,
          0xf59e0b,
          30,
        );
      } else if (floorNum > 1) {
        const healAmt = Math.round(p.stats.getStat('maxHp') * 0.22);
        p.hp = Math.min(p.stats.getStat('maxHp'), p.hp + healAmt);
        p.flaskCharges = Math.min(p.maxFlaskCharges, p.flaskCharges + 1);
      }
      this.evaluatePlayerTransformations(p);
    }

    const floorInChapter = ((floorNum - 1) % 3) + 1;
    const queue: EnemyArchetype[] = [];
    if (this.stage.hasBoss) {
      queue.push('boss');
    } else if (floorInChapter === 2) {
      const minionCount = Math.max(1, this.stage.enemyCount - 1);
      for (let i = 0; i < minionCount; i++) {
        queue.push(floorNum >= 14 && i % 2 === 1 ? 'gargoyle' : 'hollow');
      }
      queue.push('dread_knight');
    } else {
      for (let i = 0; i < this.stage.enemyCount; i++) {
        queue.push(floorNum >= 13 && i === 1 ? 'gargoyle' : 'hollow');
      }
    }

    this.waveSpawnQueue = queue;
    this.waveSpawnTimer = 0.45;

    if (floorNum > 1 && isThreatTierMilestone(floorNum)) {
      this.spawnFloatingText(
        ARENA_WIDTH * 0.5,
        ARENA_HEIGHT * 0.2,
        'THREAT TIER UP (+5% HP / +7% DMG)',
        0xf59e0b,
        28,
      );
    }

    const floorTitle = this.stage.hasBoss
      ? `CH.${chapter.chapter}/10 · ${chapter.boss.name.toUpperCase()}`
      : floorInChapter === 2
        ? `${chapter.realmName.toUpperCase()} · MINI-BOSS: ${chapter.miniBossName.toUpperCase()}`
        : `FLOOR ${floorNum}/${DARK_SOULS_MAX_FLOORS} · ${chapter.realmName.toUpperCase()}`;
    this.spawnFloatingText(
      ARENA_WIDTH * 0.5,
      ARENA_HEIGHT * 0.32,
      floorTitle,
      this.stage.palette.accent,
      32,
    );

    // On Bonfire floors (start of each new chapter), present a Souls Blessing draft
    if (this.stage.isBonfireFloor && p) {
      const choices = rollSoulsDraftChoices(p.ownedPerks, floorNum, 3);
      if (choices.length > 0) {
        this.draftQueue = [
          {
            playerSlot: p.slot,
            playerColorHex: p.colorOption.hex,
            playerColorName: p.colorOption.name,
            level: floorNum,
            options: choices,
          },
        ];
        this.gameState = 'DRAFT_PICK';
        this.keysDown.clear();
        this.callbacks.onStateChange('DRAFT_PICK');
        this.pushHudSnapshot();
      }
    }
  }

  private setupSouthParkStage(stageNum: number): void {
    this.waveNumber = stageNum;
    this.stage = buildSouthParkStage(stageNum);
    this.drawStaticArena();
    if (this.stage.hasSnow) {
      this.seedSnowParticles();
    } else {
      this.snowParticles = [];
    }

    const diffCfg = getDifficultyConfig(this.difficulty);
    const count = Math.round((6 + stageNum * 2) * (1 + diffCfg.eliteBias * 0.25));
    const queue: EnemyArchetype[] = [];
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      if (r < 0.28 + diffCfg.eliteBias * 0.35) {
        queue.push('striker');
      } else if (r < 0.56 + diffCfg.eliteBias * 0.5) {
        queue.push('brute');
      } else {
        queue.push('rusher');
      }
    }
    // Insert Celebrity Mini-Bosses (Dead Celebrities Plane, 200/201 Mob & Cameos) on every stage
    const midIdx = Math.max(1, Math.floor(queue.length * 0.55));
    queue.splice(midIdx, 0, 'dread_knight');
    if (stageNum >= 3) {
      queue.push('dread_knight');
    }
    if (this.stage.hasBoss) {
      queue.push('boss');
    }

    this.waveSpawnQueue = queue;
    this.waveSpawnTimer = 0.45;

    const p1 = this.players[0];
    if (p1) {
      p1.x = ARENA_WIDTH * 0.25;
      p1.y = this.stage.floorY;
      p1.vx = 0;
      p1.vy = 0;
      p1.facing = 1;
      p1.rig = createInitialRigState(p1.x, p1.y);
      if (stageNum > 1) {
        const healAmt = Math.round(p1.stats.getStat('maxHp') * 0.25);
        p1.hp = Math.min(p1.stats.getStat('maxHp'), p1.hp + healAmt);
      }
    }

    if (stageNum > 1) {
      this.audio.playWaveTransition(this.stage.hasBoss);
    }

    this.spawnFloatingText(
      ARENA_WIDTH * 0.5,
      ARENA_HEIGHT * 0.32,
      `EPISODE ${stageNum} · ${this.stage.title.toUpperCase()}`,
      this.stage.palette.accent,
      34,
    );
  }

  private setupThemedUniverseStage(universeId: ThemedUniverseId, stageNum: number): void {
    this.waveNumber = stageNum;
    const universe = getThemedUniverse(universeId);
    this.stage = buildThemedUniverseStage(universeId, stageNum);
    this.drawStaticArena();
    if (this.stage.hasSnow) {
      this.seedSnowParticles();
    } else {
      this.snowParticles = [];
    }
    if (this.stage.hasDigitalRain) {
      this.seedDigitalRain();
    } else {
      this.digitalRainColumns = [];
    }

    const diffCfg = getDifficultyConfig(this.difficulty);
    const baseCount = universeId === 'dragon_ball' ? 7 + stageNum * 2 : 6 + stageNum * 2;
    const count = Math.round(baseCount * (1 + diffCfg.eliteBias * 0.25));
    const queue: EnemyArchetype[] = [];
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      if (r < 0.3 + diffCfg.eliteBias * 0.35) {
        queue.push('striker');
      } else if (r < 0.58 + diffCfg.eliteBias * 0.45) {
        queue.push('brute');
      } else {
        queue.push('rusher');
      }
    }
    if (universe.hasMiniBossEveryStage && universe.miniBosses.length > 0) {
      const midIdx = Math.max(1, Math.floor(queue.length * 0.52));
      queue.splice(midIdx, 0, 'dread_knight');
      if (stageNum >= 3) {
        queue.push('dread_knight');
      }
    }
    if (this.stage.hasBoss) {
      queue.push('boss');
    }

    this.waveSpawnQueue = queue;
    this.waveSpawnTimer = 0.45;

    const p1 = this.players[0];
    if (p1) {
      p1.x = ARENA_WIDTH * 0.25;
      p1.y = this.stage.floorY;
      p1.vx = 0;
      p1.vy = 0;
      p1.facing = 1;
      p1.rig = createInitialRigState(p1.x, p1.y);
      if (stageNum > 1) {
        const healAmt = Math.round(p1.stats.getStat('maxHp') * 0.25);
        p1.hp = Math.min(p1.stats.getStat('maxHp'), p1.hp + healAmt);
      }
    }

    if (stageNum > 1) {
      this.audio.playWaveTransition(this.stage.hasBoss);
      if (universeId === 'cyberpunk' && !this.bossMusicOverrideActive) {
        this.audio.nextMusicTrack();
      }
    }

    this.spawnFloatingText(
      ARENA_WIDTH * 0.5,
      ARENA_HEIGHT * 0.32,
      `${universe.shortLabel.toUpperCase()} · STAGE ${stageNum} · ${this.stage.title.toUpperCase()}`,
      this.stage.palette.accent,
      30,
    );
  }

  private reviveDownedAllies(hpRatio: number): void {
    for (const p of this.players) {
      if (p.downed) {
        p.downed = false;
        p.reviveProgress = 0;
        p.bleedoutTimer = 12;
        p.hp = Math.max(1, Math.round(p.stats.getStat('maxHp') * hpRatio));
        p.action = 'idle';
        p.invulnTimer = 1.0;
        this.emitRing(p.x, p.y - 30, p.colorOption.neonHex, 60);
      }
    }
  }

  private shuffleList<T>(items: readonly T[]): T[] {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  private drawNextCreatorBoss(): BossProfileDef {
    if (this.creatorBossDeck.length === 0) {
      this.creatorBossDeck = this.shuffleList(CREATOR_BOSSES);
      if (
        this.creatorBossDeck.length > 1 &&
        this.lastSpawnedCreatorBossId &&
        this.creatorBossDeck[this.creatorBossDeck.length - 1]?.id === this.lastSpawnedCreatorBossId
      ) {
        const first = this.creatorBossDeck[0];
        this.creatorBossDeck[0] = this.creatorBossDeck[this.creatorBossDeck.length - 1];
        this.creatorBossDeck[this.creatorBossDeck.length - 1] = first;
      }
    }
    const picked = this.creatorBossDeck.pop() ?? CREATOR_BOSSES[0];
    this.lastSpawnedCreatorBossId = picked.id;
    this.bossCounter += 1;
    return picked;
  }

  private drawNextSouthParkBoss(): SouthParkCharacterSpec {
    if (this.southParkBossDeck.length === 0) {
      this.southParkBossDeck = this.shuffleList(SOUTH_PARK_BOSSES);
      if (
        this.southParkBossDeck.length > 1 &&
        this.lastSpawnedSouthParkBossId &&
        this.southParkBossDeck[this.southParkBossDeck.length - 1]?.id === this.lastSpawnedSouthParkBossId
      ) {
        const first = this.southParkBossDeck[0];
        this.southParkBossDeck[0] = this.southParkBossDeck[this.southParkBossDeck.length - 1];
        this.southParkBossDeck[this.southParkBossDeck.length - 1] = first;
      }
    }
    const picked = this.southParkBossDeck.pop() ?? SOUTH_PARK_BOSSES[0];
    this.lastSpawnedSouthParkBossId = picked.id;
    this.bossCounter += 1;
    return picked;
  }

  private drawNextSouthParkMiniBoss(): SouthParkCharacterSpec {
    if (this.southParkMiniBossDeck.length === 0) {
      this.southParkMiniBossDeck = this.shuffleList(SOUTH_PARK_CELEBRITY_MINI_BOSSES);
    }
    return this.southParkMiniBossDeck.pop() ?? SOUTH_PARK_CELEBRITY_MINI_BOSSES[0];
  }

  private drawNextThemedBoss(universeId: ThemedUniverseId): UniverseCharacterSpec {
    const pool = THEMED_UNIVERSES[universeId].bosses;
    if (this.themedBossDeck.length === 0) {
      // Dragon Ball follows saga order roughly or shuffles after full pass; shuffle deck for fresh replayability
      this.themedBossDeck = universeId === 'dragon_ball' ? [...pool].reverse() : this.shuffleList(pool);
      if (
        universeId !== 'dragon_ball' &&
        this.themedBossDeck.length > 1 &&
        this.lastSpawnedThemedBossId &&
        this.themedBossDeck[this.themedBossDeck.length - 1]?.id === this.lastSpawnedThemedBossId
      ) {
        const first = this.themedBossDeck[0];
        this.themedBossDeck[0] = this.themedBossDeck[this.themedBossDeck.length - 1];
        this.themedBossDeck[this.themedBossDeck.length - 1] = first;
      }
    }
    const picked = this.themedBossDeck.pop() ?? pool[0];
    this.lastSpawnedThemedBossId = picked.id;
    this.bossCounter += 1;
    return picked;
  }

  private drawNextThemedMiniBoss(universeId: ThemedUniverseId): UniverseCharacterSpec {
    const pool = THEMED_UNIVERSES[universeId].miniBosses;
    if (this.themedMiniBossDeck.length === 0) {
      this.themedMiniBossDeck = this.shuffleList(pool);
    }
    return this.themedMiniBossDeck.pop() ?? pool[0];
  }

  private isBroomOnlyAvatar(p: PlayerEntity): boolean {
    return p.bossAvatarId === 'easter_egg_architect';
  }

  private applyBossAvatarToPlayer(p: PlayerEntity, bossId: string | null | undefined): void {
    if (!bossId) {
      p.bossAvatarId = null;
      p.bossAvatarName = undefined;
      p.bossAvatarAccentHex = undefined;
      p.bossAvatarProfile = undefined;
      p.bossShoutTimer = undefined;
      p.lastBossShout = undefined;
      return;
    }
    const entry = getBossCatalogEntry(bossId);
    if (!entry) {
      p.bossAvatarId = null;
      p.bossAvatarName = undefined;
      p.bossAvatarAccentHex = undefined;
      p.bossAvatarProfile = undefined;
      p.bossShoutTimer = undefined;
      p.lastBossShout = undefined;
      return;
    }
    p.bossAvatarId = entry.id;
    p.bossAvatarName = entry.name;
    p.bossAvatarAccentHex = entry.accentHex;
    p.bossShoutTimer = 1.6 + Math.random() * 1.4;
    p.lastBossShout = undefined;
    if (entry.southParkSpec) {
      p.southParkSpec = entry.southParkSpec;
      p.themedSpec = undefined;
      p.bossAvatarProfile = undefined;
    } else if (entry.universeSpec) {
      p.themedSpec = entry.universeSpec;
      p.southParkSpec = undefined;
      p.bossAvatarProfile = undefined;
    } else if (entry.creatorProfile) {
      p.southParkSpec = undefined;
      p.themedSpec = undefined;
      p.bossAvatarProfile = entry.creatorProfile;
      if (entry.weaponLock === 'broom_umbrella_only') {
        p.meleeWeapon = 'umbrella';
      }
    }
  }

  private spawnEnemy(archetype: EnemyArchetype): void {
    const coopScale = 1 + Math.max(0, this.players.length - 1) * 0.24;
    const curse = this.getTeamCurse();
    const diffCfg = getDifficultyConfig(this.difficulty);
    const threat = getThreatTierMultipliers(this.waveNumber);
    const scaleFactor =
      (1 + (this.waveNumber - 1) * 0.14) *
      coopScale *
      (1 + curse * 0.5) *
      diffCfg.enemyHpMult *
      threat.hpMult;
    const dmgScale =
      (1 + (this.waveNumber - 1) * 0.085) *
      diffCfg.enemyDmgMult *
      threat.dmgMult;
    // Threat tier scaling gives +5% HP & +7% DMG with ZERO speed bump
    const speedCurse = 1 + Math.min(0.45, curse * 0.25);

    const side = Math.random() < 0.5 ? -1 : 1;
    const spawnX =
      this.mode === 'dark_souls'
        ? ARENA_WIDTH * 0.72 + Math.random() * 140
        : side < 0
          ? 70 + Math.random() * 140
          : ARENA_WIDTH - 70 - Math.random() * 140;
    const spawnY =
      this.mode === 'dark_souls'
        ? this.stage.floorY
        : this.stage.floorY - (Math.random() < 0.3 ? 190 : 0);

    let maxHp = 48;
    let damage = 10;
    let speed = 250;
    let poise = 0;
    let scale = 1;
    let color = 0xf87171;
    let glowColor = 0xef4444;
    let name = 'Rusher';
    let bossProfile: BossProfileDef | undefined;
    let southParkSpec: SouthParkCharacterSpec | undefined;
    let themedSpec: UniverseCharacterSpec | undefined;
    let spSpawnQuote: string | undefined;
    let catalogBossId: string | undefined;

    if (isThemedUniverseMode(this.mode)) {
      const universe = getThemedUniverse(this.mode);
      if (archetype === 'boss') {
        const uBoss = this.drawNextThemedBoss(this.mode);
        themedSpec = uBoss;
        spSpawnQuote = uBoss.quote;
        catalogBossId = uBoss.id;
        bossProfile = {
          id: 'themed_boss',
          name: uBoss.name,
          title: uBoss.seriesTag,
          platformTag: universe.shortLabel,
          accentHex: uBoss.accentHex,
          primaryColor: uBoss.primaryColor,
          glowColor: uBoss.accentColor,
          scale: Math.max(1.26, uBoss.scale),
          accessory: 'cash_crown',
          specialStyle: this.mode === 'dragon_ball' ? 'laser_sweep' : this.mode === 'matrix' ? 'blitz_slash' : 'sonic_nova',
          spawnQuote: uBoss.quote,
          specialCallout: uBoss.taunt ?? `${uBoss.name} OVERDRIVE!`,
        };
        maxHp = Math.round((460 + this.waveNumber * 125) * scaleFactor * 0.82);
        damage = Math.round((24 + this.waveNumber * 3.4) * dmgScale * 0.9);
        speed = 200 * speedCurse;
        poise = 2;
        scale = Math.max(1.26, uBoss.scale);
        color = uBoss.primaryColor;
        glowColor = uBoss.accentColor;
        name = uBoss.name;
      } else if (archetype === 'dread_knight' && universe.miniBosses.length > 0) {
        const uMini = this.drawNextThemedMiniBoss(this.mode);
        themedSpec = uMini;
        spSpawnQuote = uMini.quote;
        maxHp = Math.round((195 + this.waveNumber * 38) * scaleFactor * 0.86);
        damage = Math.round((17 + this.waveNumber * 2.2) * dmgScale);
        speed = 212 * speedCurse;
        poise = 1;
        scale = Math.max(1.16, uMini.scale);
        color = uMini.primaryColor;
        glowColor = uMini.accentColor;
        name = uMini.name;
      } else {
        const pool = universe.minions;
        const uMinion = pool[Math.floor(Math.random() * pool.length)];
        themedSpec = uMinion;
        spSpawnQuote = Math.random() < 0.35 ? uMinion.quote : undefined;
        const isBrute = archetype === 'brute' || uMinion.silhouette === 'armored_titan';
        maxHp = Math.round((isBrute ? 78 : 50) * uMinion.scale * scaleFactor);
        damage = Math.round((isBrute ? 15 : 11) * uMinion.scale * dmgScale);
        speed = (isBrute ? 182 : 238) * speedCurse;
        poise = isBrute ? 1 : 0;
        scale = Math.max(0.86, uMinion.scale);
        color = uMinion.primaryColor;
        glowColor = uMinion.accentColor;
        name = uMinion.name;
      }
    } else if (this.mode === 'south_park') {
      if (archetype === 'boss') {
        const spBoss = this.drawNextSouthParkBoss();
        southParkSpec = spBoss;
        spSpawnQuote = spBoss.quote;
        catalogBossId = spBoss.id;
        const bossScale = Math.max(1.3, spBoss.heightMult);
        const bossAccentHex = '#' + spBoss.accentColor.toString(16).padStart(6, '0');
        bossProfile = {
          id: 'south_park_boss',
          name: spBoss.name,
          title: spBoss.seasonTag,
          platformTag: 'South Park',
          accentHex: bossAccentHex,
          primaryColor: spBoss.coatColor,
          glowColor: spBoss.accentColor,
          scale: bossScale,
          accessory: 'cash_crown',
          specialStyle: 'goober_bombs',
          spawnQuote: spBoss.quote,
          specialCallout: spBoss.taunt,
        };
        maxHp = Math.round((440 + this.waveNumber * 120) * scaleFactor * 0.78);
        damage = Math.round((24 + this.waveNumber * 3.5) * dmgScale * 0.88);
        speed = 185 * speedCurse;
        poise = 2;
        scale = bossScale;
        color = spBoss.coatColor;
        glowColor = spBoss.accentColor;
        name = spBoss.name;
      } else if (archetype === 'dread_knight') {
        const spMini = this.drawNextSouthParkMiniBoss();
        southParkSpec = spMini;
        spSpawnQuote = spMini.quote;
        const miniScale = Math.max(1.22, spMini.heightMult);
        maxHp = Math.round((190 + this.waveNumber * 36) * scaleFactor * 0.84);
        damage = Math.round((16 + this.waveNumber * 2.1) * dmgScale);
        speed = 205 * speedCurse;
        poise = 1;
        scale = miniScale;
        color = spMini.coatColor;
        glowColor = spMini.accentColor;
        name = spMini.name;
      } else {
        const spEnemy = pickRandomSouthParkEnemy(this.waveNumber);
        southParkSpec = spEnemy;
        spSpawnQuote = Math.random() < 0.42 ? spEnemy.quote : undefined;
        const isBrute = archetype === 'brute' || spEnemy.widthMult >= 1.25;
        maxHp = Math.round((isBrute ? 74 : 46) * spEnemy.heightMult * scaleFactor);
        damage = Math.round((isBrute ? 14 : 10) * spEnemy.heightMult * dmgScale);
        speed = (isBrute ? 175 : 230) * speedCurse;
        poise = isBrute ? 1 : 0;
        scale = Math.max(0.82, spEnemy.heightMult);
        color = spEnemy.coatColor;
        glowColor = spEnemy.accentColor;
        name = spEnemy.name;
      }
    } else if (archetype === 'hollow') {
      const dsChapter = this.mode === 'dark_souls' ? getDarkSoulsChapterForFloor(this.waveNumber) : null;
      maxHp = Math.round((135 + this.waveNumber * 12) * diffCfg.enemyHpMult * threat.hpMult);
      damage = Math.round((20 + this.waveNumber * 1.4) * diffCfg.enemyDmgMult * threat.dmgMult);
      speed = 205;
      poise = 1;
      scale = 1.08;
      color = dsChapter?.minionColor ?? 0x94a3b8;
      glowColor = dsChapter?.minionGlow ?? 0xf97316;
      name = dsChapter?.minionName ?? 'Ashen Hollow';
    } else if (archetype === 'dread_knight') {
      const dsChapter = this.mode === 'dark_souls' ? getDarkSoulsChapterForFloor(this.waveNumber) : null;
      maxHp = Math.round((215 + this.waveNumber * 18) * diffCfg.enemyHpMult * threat.hpMult);
      damage = Math.round((28 + this.waveNumber * 1.8) * diffCfg.enemyDmgMult * threat.dmgMult);
      speed = 185;
      poise = 2;
      scale = 1.24;
      color = dsChapter?.miniBossColor ?? 0xdc2626;
      glowColor = dsChapter?.miniBossGlow ?? 0x991b1b;
      name = dsChapter?.miniBossName ?? 'Dread Knight';
    } else if (archetype === 'gargoyle') {
      maxHp = Math.round((180 + this.waveNumber * 16) * diffCfg.enemyHpMult * threat.hpMult);
      damage = Math.round((25 + this.waveNumber * 1.7) * diffCfg.enemyDmgMult * threat.dmgMult);
      speed = 230;
      poise = 1;
      scale = 1.18;
      color = 0xa855f7;
      glowColor = 0x7e22ce;
      name = 'Abyss Gargoyle';
    } else if (archetype === 'rusher') {
      maxHp = Math.round(44 * scaleFactor);
      damage = Math.round(9 * dmgScale);
      speed = (295 + Math.min(90, this.waveNumber * 5)) * speedCurse;
      color = 0xfb7185;
      glowColor = 0xf43f5e;
      name = 'Rusher';
    } else if (archetype === 'brute') {
      maxHp = Math.round(105 * scaleFactor);
      damage = Math.round(18 * dmgScale);
      speed = 165 * speedCurse;
      poise = 1;
      scale = 1.24;
      color = 0xfbbf24;
      glowColor = 0xf59e0b;
      name = 'Brute';
    } else if (archetype === 'striker') {
      maxHp = Math.round(58 * scaleFactor);
      damage = Math.round(13 * dmgScale);
      speed = 240 * speedCurse;
      scale = 1.02;
      color = 0xc084fc;
      glowColor = 0xa855f7;
      name = 'Striker';
    } else if (archetype === 'boss') {
      if (this.mode === 'dark_souls') {
        const chapter = getDarkSoulsChapterForFloor(this.waveNumber);
        bossProfile = chapter.boss;
        catalogBossId = bossProfile.id;
        const ch = chapter.chapter;
        const baseBossHp = 340 + ch * 82;
        const baseBossDmg = 25 + ch * 2.4;
        maxHp = Math.round(baseBossHp * diffCfg.enemyHpMult * threat.hpMult);
        damage = Math.round(baseBossDmg * diffCfg.enemyDmgMult * threat.dmgMult);
        speed = ch >= 9 ? 222 : 192 + ch * 2.5;
        poise = ch >= 6 ? 3 : 2;
      } else if (
        (this.mode === 'survival' || this.mode === 'coop_survival') &&
        Math.random() < 0.38
      ) {
        const spBoss = this.drawNextSouthParkBoss();
        southParkSpec = spBoss;
        spSpawnQuote = spBoss.quote;
        catalogBossId = spBoss.id;
        const bossScale = Math.max(1.28, spBoss.heightMult);
        const bossAccentHex = '#' + spBoss.accentColor.toString(16).padStart(6, '0');
        bossProfile = {
          id: 'south_park_boss',
          name: spBoss.name,
          title: spBoss.seasonTag,
          platformTag: 'South Park Crossover',
          accentHex: bossAccentHex,
          primaryColor: spBoss.coatColor,
          glowColor: spBoss.accentColor,
          scale: bossScale,
          accessory: 'cash_crown',
          specialStyle: 'goober_bombs',
          spawnQuote: spBoss.quote,
          specialCallout: spBoss.taunt,
        };
        maxHp = Math.round(415 * scaleFactor);
        damage = Math.round(25 * dmgScale);
        speed = 205 * speedCurse;
        poise = 2;
      } else {
        bossProfile = this.drawNextCreatorBoss();
        catalogBossId = bossProfile.id;
        maxHp = Math.round(385 * scaleFactor);
        damage = Math.round(24 * dmgScale);
        speed = 225 * speedCurse;
        poise = 2;
      }
      scale = bossProfile.scale;
      color = bossProfile.primaryColor;
      glowColor = bossProfile.glowColor;
      name = bossProfile.name;
    }

    const isBoss = archetype === 'boss';
    const isSpMiniBoss =
      (this.mode === 'south_park' || isThemedUniverseMode(this.mode)) && archetype === 'dread_knight';
    const spawnShieldDuration = isBoss ? 4.0 : isSpMiniBoss ? 1.6 : 0;

    const target = this.getNearestActivePlayer(spawnX, spawnY) ?? this.players[0];
    const enemy: EnemyEntity = {
      id: this.nextEntityId++,
      archetype,
      name,
      catalogBossId,
      bossProfile,
      southParkSpec,
      themedSpec,
      spawnShieldTimer: spawnShieldDuration,
      spawnShieldMax: spawnShieldDuration,
      x: spawnX,
      y: spawnY,
      vx: 0,
      vy: 0,
      facing: spawnX < target.x ? 1 : -1,
      grounded: false,
      hp: maxHp,
      maxHp,
      damage,
      speed,
      poise,
      scale,
      color,
      glowColor,
      action: 'idle',
      actionTimer: 0,
      actionDuration: 0,
      windupTimer: 0,
      windupDuration: 0,
      pendingAttack: null,
      attackCooldown: (0.5 + Math.random() * 0.4) / diffCfg.enemyTempoMult,
      hitstunTimer: 0,
      staggerTimer: 0,
      flashWhiteTimer: 0,
      didHitPlayerThisSwing: false,
      bleedTimer: 0,
      bleedDps: 0,
      burnTimer: 0,
      burnDps: 0,
      dotTickAccum: 0,
      lastAttackerSlot: 1,
      runPhase: Math.random() * Math.PI * 2,
      rig: createInitialRigState(spawnX, spawnY),
    };

    this.enemies.push(enemy);
    this.emitSparks(spawnX, spawnY - 30, glowColor, 10, 180);

    if (isBoss) {
      this.bossIntroCutsceneDuration = this.reducedFlashing ? 0.65 : 2.05;
      this.bossIntroCutsceneTimer = this.bossIntroCutsceneDuration;
      this.bossFocusEnemy = enemy;
      this.audio.playBossEntrance();
      this.addCameraShake(0, 10);
      this.emitRing(spawnX, spawnY - 38, glowColor, 175);

      if ((bossProfile?.id === 'ironmouse' || catalogBossId === 'ironmouse') && this.mode !== 'south_park') {
        this.bossMusicOverrideActive = true;
        this.audio.setBossThemeOverride(null);
        this.audio.setMusicTheme('ironmouse', 1);
      } else {
        const bossThemeId = catalogBossId ?? bossProfile?.id ?? (archetype === 'boss' ? `boss_${name.toLowerCase()}` : undefined);
        const bossTheme = getBossThemeTrack(bossThemeId, this.mode, bossProfile?.name ?? name);
        if (bossTheme) {
          this.bossMusicOverrideActive = true;
          this.audio.setBossThemeOverride(bossTheme);
        }
      }

      if (bossProfile) {
        const tag = bossProfile.platformTag ? `[${bossProfile.platformTag}] ` : '';
        this.spawnFloatingText(
          spawnX,
          spawnY - 115 * scale,
          `${tag}${bossProfile.name.toUpperCase()}`,
          bossProfile.glowColor,
          30,
        );
        this.spawnFloatingText(
          ARENA_WIDTH * 0.5,
          ARENA_HEIGHT * 0.4,
          `"${bossProfile.spawnQuote}"`,
          0xfef08a,
          26,
        );
      }
    } else if (isSpMiniBoss && (southParkSpec || themedSpec)) {
      this.emitRing(spawnX, spawnY - 38, glowColor, 130);
      const miniName = southParkSpec?.name ?? themedSpec?.name ?? name;
      const miniLabel = southParkSpec ? 'CELEBRITY MINI-BOSS' : 'STAGE MINI-BOSS';
      this.spawnFloatingText(
        spawnX,
        spawnY - 108 * scale,
        `★ ${miniLabel}: ${miniName.toUpperCase()}`,
        0xfacc15,
        22,
      );
      if (spSpawnQuote) {
        this.spawnFloatingText(
          spawnX,
          spawnY - 76 * scale,
          `"${spSpawnQuote}"`,
          0xf8fafc,
          17,
        );
      }
    } else if (spSpawnQuote) {
      this.spawnFloatingText(
        spawnX,
        spawnY - 82 * scale,
        `${name}: "${spSpawnQuote}"`,
        glowColor,
        20,
      );
    }
  }

  private getNearestActivePlayer(x: number, y: number): PlayerEntity | null {
    let best: PlayerEntity | null = null;
    let bestDist = Infinity;
    for (const p of this.players) {
      if (p.downed || p.pvpEliminated || p.hp <= 0) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('pointerdown', this.handleWindowPointerDown);
    window.addEventListener('blur', this.handleWindowBlur);
    this.app?.canvas.addEventListener('mousedown', this.handleMouseDown);
    this.app?.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  private unbindEvents(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointerdown', this.handleWindowPointerDown);
    window.removeEventListener('blur', this.handleWindowBlur);
    this.app?.canvas.removeEventListener('mousedown', this.handleMouseDown);
    this.app?.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  private handleWindowPointerDown = (): void => {
    this.audio.unlock();
  };

  private handleWindowBlur = (): void => {
    this.keysDown.clear();
    for (const p of this.players) p.blockHeld = false;
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleMouseDown = (e: MouseEvent): void => {
    this.audio.unlock();
    if (this.isOnlineMode) {
      if (this.gameState !== 'PLAYING' || this.onlineLocalPaused) return;
      if (e.button === 0) {
        this.onlinePendingActions.push('light');
        this.flushOnlineInput(true);
      } else if (e.button === 2) {
        this.onlinePendingActions.push('heavy');
        this.flushOnlineInput(true);
      }
      return;
    }

    if (this.gameState !== 'PLAYING' || this.players.length > 1) return;
    const p1 = this.players[0];
    if (!p1 || p1.pvpEliminated) return;
    if (e.button === 0) {
      p1.input.lightBuffer = 0.16;
    } else if (e.button === 2) {
      p1.input.heavyBuffer = 0.16;
    }
  };

  private getEffectivePadIndex(source: InputSourceId, slot: PlayerSlot): number | null {
    const explicit = parseGamepadIndex(source);
    if (explicit !== null) return explicit;
    if (source === 'auto' && slot === 1) return 0;
    return null;
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    const code = e.code;

    if (this.gameState === 'DRAFT_PICK') {
      if (code === 'Digit1' || code === 'Numpad1') {
        this.selectDraftChoice(0);
      } else if (code === 'Digit2' || code === 'Numpad2') {
        this.selectDraftChoice(1);
      } else if (code === 'Digit3' || code === 'Numpad3') {
        this.selectDraftChoice(2);
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.gameState === 'PLAYING' || this.gameState === 'PAUSED' || this.onlineLocalPaused) {
        e.preventDefault();
        this.togglePause();
        return;
      }
    }

    if (this.gameState !== 'PLAYING') return;

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    const wasDown = this.keysDown.has(code);
    this.keysDown.add(code);
    if (wasDown) return;

    if (this.isOnlineMode) {
      if (this.onlineLocalPaused) return;
      if (code === 'KeyW' || code === 'ArrowUp' || code === 'Space') this.onlinePendingActions.push('jump');
      if (code === 'ShiftLeft' || code === 'ShiftRight') this.onlinePendingActions.push('dash');
      if (code === 'KeyJ' || code === 'KeyZ') this.onlinePendingActions.push('light');
      if (code === 'KeyK' || code === 'KeyX') this.onlinePendingActions.push('heavy');
      if (code === 'KeyL' || code === 'KeyC' || code === 'KeyE') this.onlinePendingActions.push('special');
      this.flushOnlineInput(true);
      return;
    }

    const isSolo = this.players.length === 1;
    if (isSolo) {
      const p1 = this.players[0];
      if (!p1) return;
      if (code === 'KeyW' || code === 'ArrowUp' || code === 'Space') p1.input.jumpBuffer = 0.14;
      if (code === 'ShiftLeft' || code === 'ShiftRight') p1.input.dashBuffer = 0.14;
      if (code === 'KeyJ' || code === 'KeyZ') p1.input.lightBuffer = 0.16;
      if (code === 'KeyK' || code === 'KeyX') p1.input.heavyBuffer = 0.16;
      if (code === 'KeyL' || code === 'KeyC' || code === 'KeyE') p1.input.specialBuffer = 0.16;
      if (this.mode === 'dark_souls' && code === this.darkSoulsControls.flaskKey) {
        p1.input.flaskBuffer = 0.18;
      } else if (code === 'KeyF' || code === 'KeyU' || code === 'Numpad4') {
        p1.input.shootBuffer = 0.14;
      }
      if (code === 'KeyS' || code === 'ArrowDown') p1.parryWindowTimer = this.mode === 'dark_souls' ? 0.21 : 0.19;
      return;
    }

    // Local 2-4 Player Multiplayer: route WASD and Arrow keys to whichever player slot(s) own them
    for (const p of this.players) {
      if (p.pvpEliminated) continue;
      if (p.inputSource === 'keyboard_p1' || p.inputSource === 'auto') {
        if (code === 'KeyW' || code === 'Space') p.input.jumpBuffer = 0.14;
        if (code === 'ShiftLeft') p.input.dashBuffer = 0.14;
        if (code === 'KeyJ' || code === 'KeyZ') p.input.lightBuffer = 0.16;
        if (code === 'KeyK' || code === 'KeyX') p.input.heavyBuffer = 0.16;
        if (code === 'KeyL' || code === 'KeyC' || code === 'KeyE') p.input.specialBuffer = 0.16;
        if (code === 'KeyF' || code === 'KeyU') p.input.shootBuffer = 0.14;
        if (code === 'KeyS') p.parryWindowTimer = 0.19;
      } else if (p.inputSource === 'keyboard_p2') {
        if (code === 'ArrowUp') p.input.jumpBuffer = 0.14;
        if (code === 'Numpad0' || code === 'ShiftRight' || code === 'NumpadDecimal') {
          p.input.dashBuffer = 0.14;
        }
        if (code === 'Numpad1' || code === 'NumpadEnd') p.input.lightBuffer = 0.16;
        if (code === 'Numpad2' || code === 'NumpadArrowDown') p.input.heavyBuffer = 0.16;
        if (code === 'Numpad3' || code === 'NumpadPageDown') p.input.specialBuffer = 0.16;
        if (code === 'Numpad4' || code === 'NumpadAdd' || code === 'Slash') p.input.shootBuffer = 0.14;
        if (code === 'ArrowDown') p.parryWindowTimer = 0.19;
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
    if (this.isOnlineMode && this.gameState === 'PLAYING') {
      this.flushOnlineInput(false);
    }
  };

  private isPlayerShootHeld(p: PlayerEntity): boolean {
    if (this.players.length === 1) {
      const padIdx = this.getEffectivePadIndex(p.inputSource, p.slot);
      const pad = padIdx !== null ? this.gamepadPoller.getPadFrame(padIdx) : null;
      return (
        this.keysDown.has('KeyF') ||
        this.keysDown.has('KeyU') ||
        this.keysDown.has('Numpad4') ||
        Boolean(pad?.shootHeld)
      );
    }
    if (p.inputSource === 'keyboard_p1' || p.inputSource === 'auto') {
      const pad = p.inputSource === 'auto' ? this.gamepadPoller.getPadFrame(0) : null;
      return this.keysDown.has('KeyF') || this.keysDown.has('KeyU') || Boolean(pad?.shootHeld);
    }
    if (p.inputSource === 'keyboard_p2') {
      return (
        this.keysDown.has('Numpad4') ||
        this.keysDown.has('NumpadAdd') ||
        this.keysDown.has('Slash')
      );
    }
    const padIdx = parseGamepadIndex(p.inputSource);
    const pad = padIdx !== null ? this.gamepadPoller.getPadFrame(padIdx) : null;
    return Boolean(pad?.shootHeld);
  }

  private getPlayerMoveKeys(slot: PlayerSlot): { left: boolean; right: boolean; down: boolean } {
    if (this.isOnlineMode) {
      const padIdx = this.getEffectivePadIndex(this.onlineInputSource, 1);
      const pad = padIdx !== null ? this.gamepadPoller.getPadFrame(padIdx) : null;
      return {
        left: this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft') || Boolean(pad?.left),
        right: this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight') || Boolean(pad?.right),
        down: this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown') || Boolean(pad?.down),
      };
    }

    const p = this.players.find((pl) => pl.slot === slot);
    if (this.players.length === 1) {
      const padIdx = p ? this.getEffectivePadIndex(p.inputSource, p.slot) : 0;
      const pad = padIdx !== null ? this.gamepadPoller.getPadFrame(padIdx) : null;
      const shoulderBlock =
        this.mode === 'dark_souls' &&
        this.darkSoulsControls.scheme === 'souls_shoulder' &&
        Boolean(pad?.lbHeld);
      return {
        left: this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft') || Boolean(pad?.left),
        right: this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight') || Boolean(pad?.right),
        down:
          this.keysDown.has('KeyS') ||
          this.keysDown.has('ArrowDown') ||
          Boolean(pad?.down) ||
          shoulderBlock,
      };
    }

    if (!p) {
      return { left: false, right: false, down: false };
    }

    if (p.inputSource === 'keyboard_p1' || p.inputSource === 'auto') {
      const pad = p.inputSource === 'auto' ? this.gamepadPoller.getPadFrame(0) : null;
      return {
        left: this.keysDown.has('KeyA') || Boolean(pad?.left),
        right: this.keysDown.has('KeyD') || Boolean(pad?.right),
        down: this.keysDown.has('KeyS') || Boolean(pad?.down),
      };
    }
    if (p.inputSource === 'keyboard_p2') {
      return {
        left: this.keysDown.has('ArrowLeft'),
        right: this.keysDown.has('ArrowRight'),
        down: this.keysDown.has('ArrowDown'),
      };
    }

    const padIdx = parseGamepadIndex(p.inputSource);
    const pad = padIdx !== null ? this.gamepadPoller.getPadFrame(padIdx) : null;
    return {
      left: Boolean(pad?.left),
      right: Boolean(pad?.right),
      down: Boolean(pad?.down),
    };
  }

  private pollLocalGamepadInputs(): void {
    this.gamepadPoller.pollAll();

    if (this.gameState === 'PAUSED') {
      for (const p of this.players) {
        const padIdx = this.getEffectivePadIndex(p.inputSource, p.slot);
        const pad = padIdx !== null ? this.gamepadPoller.getPadFrame(padIdx) : null;
        if (pad?.pausePressed) {
          this.togglePause();
          return;
        }
      }
      return;
    }

    if (this.gameState === 'DRAFT_PICK') {
      const currentDraft = this.draftQueue[0];
      const draftPlayer = currentDraft
        ? this.players.find((pl) => pl.slot === currentDraft.playerSlot)
        : undefined;
      if (draftPlayer) {
        const padIdx = this.getEffectivePadIndex(draftPlayer.inputSource, draftPlayer.slot) ?? 0;
        const pad = this.gamepadPoller.getPadFrame(padIdx);
        if (pad) {
          if (pad.navLeftPressed) this.callbacks.onDraftGamepadNav?.('left');
          if (pad.navRightPressed) this.callbacks.onDraftGamepadNav?.('right');
          if (pad.confirmPressed) this.callbacks.onDraftGamepadNav?.('confirm');
        }
      }
      return;
    }

    if (this.gameState !== 'PLAYING') return;

    for (const p of this.players) {
      const padIdx = this.getEffectivePadIndex(p.inputSource, p.slot);
      if (padIdx === null) continue;
      const pad = this.gamepadPoller.getPadFrame(padIdx);
      if (!pad) continue;

      if (pad.pausePressed) {
        this.togglePause();
        return;
      }

      if (p.pvpEliminated || p.downed) continue;

      if (this.mode === 'dark_souls') {
        if (this.darkSoulsControls.scheme === 'souls_shoulder') {
          if (pad.rbPressed) p.input.lightBuffer = 0.16;
          if (pad.rtPressed) p.input.heavyBuffer = 0.16;
          if (pad.bPressed) p.input.dashBuffer = 0.14;
          if (pad.aPressed) p.input.jumpBuffer = 0.14;
          if (pad.xPressed || pad.dpadUpPressed) p.input.flaskBuffer = 0.18;
          if (pad.lbEdgePressed || pad.ltEdgePressed) p.parryWindowTimer = 0.21;
        } else {
          if (pad.jumpPressed) p.input.jumpBuffer = 0.14;
          if (pad.dashPressed) p.input.dashBuffer = 0.14;
          if (pad.lightPressed) p.input.lightBuffer = 0.16;
          if (pad.heavyPressed) p.input.heavyBuffer = 0.16;
          if (pad.dpadUpPressed || pad.specialPressed) p.input.flaskBuffer = 0.18;
          if (pad.blockEdgePressed) p.parryWindowTimer = 0.21;
        }
      } else {
        if (pad.jumpPressed) p.input.jumpBuffer = 0.14;
        if (pad.dashPressed) p.input.dashBuffer = 0.14;
        if (pad.lightPressed) p.input.lightBuffer = 0.16;
        if (pad.heavyPressed) p.input.heavyBuffer = 0.16;
        if (pad.specialPressed) p.input.specialBuffer = 0.16;
        if (pad.shootPressed) p.input.shootBuffer = 0.14;
        if (pad.blockEdgePressed) p.parryWindowTimer = 0.19;
      }
    }
  }

  private tick(rawDt: number): void {
    this.worldTime += rawDt;
    if (this.shieldDeflectSfxCooldown > 0) {
      this.shieldDeflectSfxCooldown = Math.max(0, this.shieldDeflectSfxCooldown - rawDt);
    }

    if (this.isOnlineMode) {
      this.tickOnline(rawDt);
      return;
    }

    if (this.stage.hasSnow) {
      this.updateSnowParticles(rawDt);
    } else if (this.snowParticles.length > 0) {
      this.snowParticles = [];
    }

    if (this.stage.hasDigitalRain) {
      this.updateDigitalRain(rawDt);
    } else if (this.digitalRainColumns.length > 0) {
      this.digitalRainColumns = [];
    }

    if (this.gameState === 'TITLE_MENU') {
      this.tickTitleBackdrop(rawDt);
      if (!this.reducedFlashing) {
        this.updateAmbientParticles(rawDt);
        this.updateColorRain(rawDt);
      } else {
        this.ambientParticles = [];
        this.colorRainParticles = [];
      }
      this.renderFrame(rawDt);
      return;
    }

    this.pollLocalGamepadInputs();
    if (!this.reducedFlashing) {
      this.updateAmbientParticles(rawDt);
      this.updateColorRain(rawDt);
    } else {
      this.ambientParticles = [];
      this.colorRainParticles = [];
    }

    if (this.rewardTimer > 0) {
      this.rewardTimer -= rawDt;
      if (this.rewardTimer <= 0) {
        this.activeReward = null;
      }
    }

    if (
      this.gameState === 'PAUSED' ||
      this.gameState === 'GAME_OVER' ||
      this.gameState === 'DRAFT_PICK'
    ) {
      this.renderFrame(0);
      return;
    }

    if (this.transformCutsceneTimer > 0) {
      this.transformCutsceneTimer -= rawDt;
      if (this.transformFocusPlayer && !this.reducedFlashing && Math.random() < rawDt * 24) {
        const fxP = this.transformFocusPlayer;
        this.emitSparks(fxP.x + (Math.random() - 0.5) * 44, fxP.y - 20 - Math.random() * 80, fxP.colorOption.neonHex, 2, 180);
      }
      if (this.transformCutsceneTimer <= 0) {
        this.transformFocusPlayer = null;
      }
      this.updateParticles(rawDt * 0.45);
      this.updateFloatingLabels(rawDt * 0.6);
      this.updateCamera(rawDt);
      this.renderFrame(rawDt * 0.15);
      return;
    }

    if (this.bossIntroCutsceneTimer > 0) {
      this.bossIntroCutsceneTimer -= rawDt;
      if (this.bossFocusEnemy && !this.reducedFlashing && Math.random() < rawDt * 24) {
        const fxB = this.bossFocusEnemy;
        this.emitSparks(fxB.x + (Math.random() - 0.5) * 56, fxB.y - 25 - Math.random() * 95, fxB.glowColor, 2, 190);
      }
      if (this.bossIntroCutsceneTimer <= 0) {
        this.bossFocusEnemy = null;
      }
      this.updateParticles(rawDt * 0.45);
      this.updateFloatingLabels(rawDt * 0.6);
      this.updateCamera(rawDt);
      this.renderFrame(rawDt * 0.15);
      return;
    }

    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= rawDt;
      this.timeScale = 0.26;
    } else {
      this.timeScale += (1 - this.timeScale) * Math.min(1, rawDt * 12);
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this.updateCamera(rawDt);
      this.renderFrame(0);
      return;
    }

    const dt = rawDt * this.timeScale;
    this.elapsedSeconds += dt;
    this.hazardPhase += dt;
    if (this.milestoneCooldownTimer > 0) {
      this.milestoneCooldownTimer = Math.max(0, this.milestoneCooldownTimer - dt);
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.lastStreakMilestone = 0;
        this.scoreMultiplier = 1.0;
      }
    }

    if (this.gameState === 'ROUND_OVER') {
      this.roundOverTimer -= rawDt;
      this.updateRagdolls(dt);
      this.updateParticles(dt);
      this.updateLightningBolts(dt);
      this.updateFloatingLabels(dt);
      this.updateCamera(rawDt);
      this.renderFrame(dt);

      if (this.roundOverTimer <= 0) {
        const matchWon = this.players.some((p) => p.pvpWins >= this.pvpRoundsToWin);
        if (matchWon) {
          this.finishPvpMatch();
        } else {
          this.pvpRound += 1;
          this.roundWinnerSlot = null;
          this.gameState = 'PLAYING';
          this.ragdolls = [];
          this.enemyProjectiles = [];
          this.playerProjectiles = [];
          const spawns = this.getPvpSpawns(this.players.length);
          this.players.forEach((p, idx) => {
            const sp = spawns[idx] ?? spawns[0];
            this.resetPlayerForPvpRound(p, sp.x, sp.facing);
          });
          this.callbacks.onStateChange('PLAYING');
          this.spawnFloatingText(
            ARENA_WIDTH * 0.5,
            ARENA_HEIGHT * 0.34,
            `ROUND ${this.pvpRound} · FIGHT`,
            this.stage.palette.accent,
            38,
          );
          this.pushHudSnapshot();
        }
      }
      return;
    }

    if (this.gameState === 'STAGE_CLEAR') {
      this.stageClearTimer -= rawDt;
      this.updateParticles(dt);
      this.updateLightningBolts(dt);
      this.updateRagdolls(dt);
      this.updateFloatingLabels(dt);
      this.updateCamera(rawDt);
      this.renderFrame(dt);
      if (this.stageClearTimer <= 0) {
        this.gameState = 'PLAYING';
        this.callbacks.onStateChange('PLAYING');
        if (this.mode === 'dark_souls') {
          this.setupDarkSoulsFloor(this.waveNumber + 1);
        } else if (this.mode === 'south_park') {
          this.setupSouthParkStage(this.waveNumber + 1);
        } else if (isThemedUniverseMode(this.mode)) {
          this.setupThemedUniverseStage(this.mode, this.waveNumber + 1);
        } else {
          this.setupStoryStage(this.waveNumber + 1);
        }
      }
      this.hudSyncAccumulator += rawDt;
      if (this.hudSyncAccumulator >= 0.05) {
        this.hudSyncAccumulator = 0;
        this.pushHudSnapshot();
      }
      return;
    }

    if (this.mode !== 'pvp') {
      this.updateSpawning(dt);
    }
    for (const p of this.players) {
      this.updatePlayer(p, dt);
    }
    if (this.players.length > 1 && this.mode !== 'pvp') {
      this.updateCoopRevive(dt);
    }
    this.updateEnemies(dt);
    this.updateEnemyProjectiles(dt);
    this.updatePlayerProjectiles(dt);
    this.updateHazards(dt);
    this.updatePickups(dt);
    this.updateRagdolls(dt);
    this.updateParticles(dt);
    this.updateLightningBolts(dt);
    this.updateAfterimages(dt);
    this.updateFloatingLabels(dt);
    this.updateCamera(rawDt);

    this.renderFrame(dt);

    this.hudSyncAccumulator += rawDt;
    if (this.hudSyncAccumulator >= 0.05) {
      this.hudSyncAccumulator = 0;
      this.pushHudSnapshot();
    }
  }

  private seedAmbientParticles(): void {
    const vw = this.app?.screen.width ?? window.innerWidth;
    const vh = Math.max(200, this.app?.screen.height ?? window.innerHeight);
    this.ambientParticles = [];
    for (let i = 0; i < 32; i++) {
      const vy = -46 - Math.random() * 64;
      const maxLife = ((vh + 40) / Math.abs(vy)) * (0.95 + Math.random() * 0.2);
      const y = Math.random() * vh;
      this.ambientParticles.push({
        x: Math.random() * vw,
        y,
        vx: (Math.random() - 0.5) * 28,
        vy,
        size: 1.8 + Math.random() * 2.4,
        life: Math.min(maxLife, Math.max(0.4, (y + 24) / Math.abs(vy))),
        maxLife,
        hueOffset: Math.random(),
      });
    }
  }

  private spawnAmbientRisingParticles(dt: number): void {
    const vw = this.app?.screen.width ?? window.innerWidth;
    const vh = Math.max(200, this.app?.screen.height ?? window.innerHeight);
    if (Math.random() < dt * 11) {
      const vy = -48 - Math.random() * 68;
      const maxLife = ((vh + 40) / Math.abs(vy)) * (0.95 + Math.random() * 0.2);
      this.ambientParticles.push({
        x: Math.random() * vw,
        y: vh + 6,
        vx: (Math.random() - 0.5) * 32,
        vy,
        size: 1.8 + Math.random() * 2.4,
        life: maxLife,
        maxLife,
        hueOffset: Math.random(),
      });
    }
    if (this.ambientParticles.length > 110) {
      this.ambientParticles.splice(0, this.ambientParticles.length - 110);
    }
  }

  private updateAmbientParticles(dt: number): void {
    this.spawnAmbientRisingParticles(dt);
    const vw = this.app?.screen.width ?? window.innerWidth;
    for (let i = this.ambientParticles.length - 1; i >= 0; i--) {
      const pt = this.ambientParticles[i];
      pt.life -= dt;
      if (pt.life <= 0 || pt.y < -24) {
        this.ambientParticles.splice(i, 1);
        continue;
      }
      pt.vx += Math.sin(this.worldTime * 2.1 + pt.hueOffset * 12) * 18 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.x < -12) pt.x = vw + 12;
      else if (pt.x > vw + 12) pt.x = -12;
    }
  }

  private tickTitleBackdrop(dt: number): void {
    this.updateParticles(dt);
    this.updateCamera(dt);
  }

  private updateSpawning(dt: number): void {
    if (this.waveSpawnQueue.length > 0) {
      this.waveSpawnTimer -= dt;
      const curse = this.getTeamCurse();
      const playerBonus = Math.max(0, this.players.length - 1);
      const maxActive =
        this.mode === 'dark_souls'
          ? 2
          : Math.min(16, 4 + playerBonus + Math.floor(this.waveNumber * 0.8 + curse * 2));
      if (this.waveSpawnTimer <= 0 && this.enemies.length < maxActive) {
        const nextType = this.waveSpawnQueue.shift()!;
        this.spawnEnemy(nextType);
        this.waveSpawnTimer =
          this.mode === 'dark_souls'
            ? 0.65
            : nextType === 'boss'
              ? 1.15
              : Math.max(0.24, 0.92 - this.waveNumber * 0.032 - playerBonus * 0.05);
      }
      return;
    }

    if (this.enemies.length === 0) {
      if (this.mode === 'survival' || this.mode === 'coop_survival') {
        this.setupSurvivalWave(this.waveNumber + 1);
      } else if (this.mode === 'dark_souls' && this.gameState === 'PLAYING') {
        if (this.waveNumber >= DARK_SOULS_MAX_FLOORS) {
          this.darkSoulsVictory = true;
          this.score += 12000;
          this.audio.playSymphonicVictory();
          this.triggerGameOver(true);
          return;
        }
        this.gameState = 'STAGE_CLEAR';
        this.stageClearTimer = 1.9;
        this.audio.playStageClear();
        this.callbacks.onStateChange('STAGE_CLEAR');
        this.score += 500 + this.waveNumber * 120;
        this.spawnFloatingText(
          ARENA_WIDTH * 0.5,
          ARENA_HEIGHT * 0.4,
          `FLOOR ${this.waveNumber} CLEARED`,
          0xf59e0b,
          34,
        );
        this.pushHudSnapshot();
      } else if (this.gameState === 'PLAYING') {
        this.gameState = 'STAGE_CLEAR';
        this.stageClearTimer = 2.15;
        this.audio.playStageClear();
        this.audio.playWaveTransition(false);
        this.callbacks.onStateChange('STAGE_CLEAR');
        this.reviveDownedAllies(0.45);
        for (const p of this.players) {
          const maxHp = p.stats.getStat('maxHp');
          const healAmt = Math.round(maxHp * 0.2);
          p.hp = Math.min(maxHp, p.hp + healAmt);
          this.fireTriggers(p, 'onStageClear', p.x, p.y - 34);
        }
        this.emitRewardEvent(
          'stage',
          `STAGE ${this.waveNumber} CLEARED!`,
          `${this.stage.title.toUpperCase()} CONQUERED`,
          800 + this.waveNumber * 250,
          ['★', '💎', '★'],
          '+20% VITALITY RESTORED · ADVANCING',
          '#10b981',
          true,
        );
        this.spawnFloatingText(ARENA_WIDTH * 0.5, ARENA_HEIGHT * 0.42, 'STAGE CLEAR +20% HP', 0x10b981, 32);
        this.pushHudSnapshot();
      }
    }
  }

  private updateCoopRevive(dt: number): void {
    for (const downedP of this.players) {
      if (!downedP.downed) continue;

      downedP.bleedoutTimer -= dt;
      const hasStandingHelper = this.players.some(
        (helper) =>
          helper.id !== downedP.id &&
          !helper.downed &&
          helper.hp > 0 &&
          Math.hypot(helper.x - downedP.x, helper.y - downedP.y) < 82,
      );

      if (hasStandingHelper) {
        downedP.reviveProgress += dt / 1.5;
        if (downedP.reviveProgress >= 1) {
          downedP.downed = false;
          downedP.reviveProgress = 0;
          downedP.bleedoutTimer = 12;
          downedP.hp = Math.round(downedP.stats.getStat('maxHp') * 0.45);
          downedP.action = 'idle';
          downedP.invulnTimer = 1.2;
          this.audio.playPickup('maxhp');
          this.emitRing(downedP.x, downedP.y - 26, downedP.colorOption.neonHex, 78);
          this.spawnFloatingText(downedP.x, downedP.y - 72, `P${downedP.slot} REVIVED!`, downedP.colorOption.neonHex, 28);
        }
      } else {
        downedP.reviveProgress = Math.max(0, downedP.reviveProgress - dt * 0.4);
      }

      if (downedP.bleedoutTimer <= 0) {
        this.triggerGameOver();
        return;
      }
    }
  }

  private updatePlayer(p: PlayerEntity, dt: number): void {
    if (p.pvpEliminated) return;
    if (p.lastPickupTimer > 0) {
      p.lastPickupTimer -= dt;
      if (p.lastPickupTimer <= 0) p.lastPickupLabel = null;
    }

    if (p.downed) {
      p.action = 'downed';
      p.vx *= Math.pow(0.01, dt);
      p.blockHeld = false;
      this.applyPhysics(p, dt, false);
      return;
    }

    // Passive HP Regen & Shield Buffer Recharge
    const maxHp = p.stats.getStat('maxHp');
    const regen = p.stats.getStat('hpRegen');
    if (regen > 0 && p.hp < maxHp) {
      p.hp = Math.min(maxHp, p.hp + regen * dt);
    }

    p.timeSinceDamage += dt;
    const maxShield = p.stats.getStat('shield');
    if (maxShield > 0 && p.timeSinceDamage >= 3.2 && p.shield < maxShield) {
      p.shield = Math.min(maxShield, p.shield + Math.max(8, maxShield * 0.25) * dt);
    }

    if (p.input.jumpBuffer > 0) p.input.jumpBuffer -= dt;
    if (p.input.dashBuffer > 0) p.input.dashBuffer -= dt;
    if (p.input.lightBuffer > 0) p.input.lightBuffer -= dt;
    if (p.input.heavyBuffer > 0) p.input.heavyBuffer -= dt;
    if (p.input.specialBuffer > 0) p.input.specialBuffer -= dt;
    if (p.input.shootBuffer > 0) p.input.shootBuffer -= dt;
    if (p.input.flaskBuffer > 0) p.input.flaskBuffer -= dt;
    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (p.backstepCooldown > 0) p.backstepCooldown -= dt;
    if (p.staminaRegenDelay > 0) p.staminaRegenDelay -= dt;
    if (p.shootCooldown > 0) p.shootCooldown -= dt;
    if (p.gunFlashTimer > 0) p.gunFlashTimer -= dt;
    if (p.lowGravityTimer > 0) p.lowGravityTimer -= dt;
    if (p.overdriveTimer > 0) p.overdriveTimer -= dt;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.parryWindowTimer > 0) p.parryWindowTimer -= dt;
    if (p.parryFlashTimer > 0) p.parryFlashTimer -= dt;
    if (p.flashWhiteTimer > 0) p.flashWhiteTimer -= dt;
    if (p.dropThroughTimer > 0) p.dropThroughTimer -= dt;

    // Periodic random catchphrase shouts when playing as an unlocked boss avatar
    if (
      p.bossAvatarId &&
      this.gameState === 'PLAYING' &&
      (this.enemies.length > 0 || this.mode === 'pvp')
    ) {
      if (p.bossShoutTimer === undefined) {
        p.bossShoutTimer = 1.6 + Math.random() * 1.4;
      } else {
        p.bossShoutTimer -= dt;
        if (p.bossShoutTimer <= 0) {
          const shout = pickRandomBossShoutLine(p.bossAvatarId, {
            lastText: p.lastBossShout,
          });
          if (shout) {
            p.lastBossShout = shout.text;
            this.spawnFloatingText(
              p.x,
              p.y - 104,
              shout.text,
              shout.color,
              shout.kind === 'quote' ? 24 : 22,
            );
          }
          p.bossShoutTimer = 7.5 + Math.random() * 5.5;
        }
      }
    }

    if (this.mode === 'dark_souls' && p.staminaRegenDelay <= 0 && !isAttackAction(p.action) && p.action !== 'backstep' && p.action !== 'roll') {
      const regenRate = p.blockHeld ? 16 : 38;
      p.stamina = Math.min(p.maxStamina, p.stamina + regenRate * dt);
    }

    const moveKeys = this.getPlayerMoveKeys(p.slot);
    const moveDir = (moveKeys.right ? 1 : 0) - (moveKeys.left ? 1 : 0);
    const downHeld = moveKeys.down;

    if (p.hitstunTimer > 0) {
      p.hitstunTimer -= dt;
      p.action = 'hitstun';
      p.blockHeld = false;
      this.applyPhysics(p, dt, false);
      return;
    }

    const moveSpeed = p.stats.getStat('moveSpeed') * (p.overdriveTimer > 0 ? 1.18 : 1.0);
    const atkSpeed = Math.max(0.5, p.stats.getStat('attackSpeed') * (p.overdriveTimer > 0 ? 1.25 : 1.0));

    // Dark Souls auto-face lock-on convenience
    if (
      this.mode === 'dark_souls' &&
      this.darkSoulsControls.autoFaceEnemy &&
      !isAttackAction(p.action) &&
      p.action !== 'backstep' &&
      p.action !== 'roll' &&
      p.action !== 'flask' &&
      this.enemies.length > 0 &&
      moveDir === 0
    ) {
      const nearestEnemy = this.enemies[0];
      if (nearestEnemy && Math.abs(nearestEnemy.x - p.x) > 12) {
        p.facing = nearestEnemy.x >= p.x ? 1 : -1;
      }
    }

    // Dedicated Ranged Fire (Disabled in Dark Souls mode and for Broom-only Astral Architect)
    if (this.isBroomOnlyAvatar(p)) {
      p.input.shootBuffer = 0;
    }
    const wantShoot =
      this.mode !== 'dark_souls' &&
      !this.isBroomOnlyAvatar(p) &&
      (this.isPlayerShootHeld(p) || p.input.shootBuffer > 0);
    if (wantShoot && p.shootCooldown <= 0 && p.action !== 'dash' && p.action !== 'special') {
      p.input.shootBuffer = 0;
      if (moveDir !== 0 && !isAttackAction(p.action)) {
        p.facing = moveDir as 1 | -1;
      }
      this.fireRangedWeapon(p);
    }

    // Crimson Estus Flask (Dark Souls healing charge)
    if (
      this.mode === 'dark_souls' &&
      p.input.flaskBuffer > 0 &&
      p.flaskCharges > 0 &&
      p.action !== 'flask' &&
      p.action !== 'backstep' &&
      p.action !== 'roll' &&
      p.action !== 'riposte'
    ) {
      p.input.flaskBuffer = 0;
      p.flaskCharges -= 1;
      this.flasksUsed += 1;
      p.action = 'flask';
      p.actionTimer = 0;
      p.actionDuration = 0.44;
      p.currentMove = null;
      p.comboQueue = null;
      p.blockHeld = false;
      p.vx *= 0.25;
      const healAmt = Math.round(maxHp * 0.55);
      p.hp = Math.min(maxHp, p.hp + healAmt);
      this.audio.playFlaskDrink();
      this.emitRing(p.x, p.y - 34, 0xf59e0b, 85);
      this.emitSparks(p.x, p.y - 34, 0xfef08a, 14, 210);
      this.spawnFloatingText(p.x, p.y - 84, `ESTUS +${healAmt} HP`, 0xf59e0b, 26);
    }

    if (p.action === 'flask') {
      p.actionTimer += dt;
      p.vx *= Math.pow(0.02, dt);
      if (p.actionTimer >= p.actionDuration) {
        p.action = p.grounded ? 'idle' : 'fall';
      }
      this.applyPhysics(p, dt, false);
      return;
    }

    // Dash (or Jump Back / Roll in Dark Souls Mode)
    if (
      p.input.dashBuffer > 0 &&
      p.dashCooldown <= 0 &&
      p.backstepCooldown <= 0 &&
      p.action !== 'dash' &&
      p.action !== 'backstep' &&
      p.action !== 'roll' &&
      p.action !== 'special' &&
      p.action !== 'riposte'
    ) {
      if (this.mode === 'dark_souls') {
        const useRoll = this.darkSoulsControls.dodgeStyle === 'backstep_and_roll' && moveDir !== 0;
        const stamCost = useRoll ? 22 : 18;
        if (p.stamina >= stamCost) {
          p.input.dashBuffer = 0;
          p.stamina = Math.max(0, p.stamina - stamCost);
          p.staminaRegenDelay = 0.52;
          p.currentMove = null;
          p.comboQueue = null;
          p.blockHeld = false;
          p.backstepCooldown = 0.36;
          p.dashCooldown = 0.36;
          if (useRoll) {
            const rollDir = moveDir as 1 | -1;
            p.facing = rollDir;
            p.action = 'roll';
            p.actionTimer = 0;
            p.actionDuration = 0.26;
            p.invulnTimer = 0.28;
            p.vx = rollDir * 520;
            p.vy = 0;
          } else {
            p.action = 'backstep';
            p.actionTimer = 0;
            p.actionDuration = 0.24;
            p.invulnTimer = 0.24;
            p.vx = -p.facing * 445;
            p.vy = -175;
            p.grounded = false;
          }
          this.audio.playDash();
          this.emitDust(p.x, p.y, p.facing);
        } else {
          p.input.dashBuffer = 0;
          this.spawnFloatingText(p.x, p.y - 78, 'LOW STAMINA', 0x94a3b8, 20);
        }
      } else {
        p.input.dashBuffer = 0;
        const dir = moveDir !== 0 ? (moveDir as 1 | -1) : p.facing;
        p.facing = dir;
        p.action = 'dash';
        p.actionTimer = 0;
        p.actionDuration = 0.19;
        p.dashTimer = 0.19;
        p.dashCooldown = 0.42;
        p.invulnTimer = 0.21;
        p.currentMove = null;
        p.comboQueue = null;
        p.blockHeld = false;
        p.vx = dir * (moveSpeed * 2.13);
        p.vy = 0;
        this.audio.playDash();
        this.emitDust(p.x, p.y, -dir);
        this.fireTriggers(p, 'onDash', p.x, p.y - 32);
      }
    }

    if (p.action === 'dash' || p.action === 'backstep' || p.action === 'roll') {
      p.actionTimer += dt;
      if (Math.random() < 0.75) {
        this.afterimages.push({
          x: p.x,
          y: p.y,
          facing: p.facing,
          life: 0.18,
          maxLife: 0.18,
          color: p.colorOption.neonHex,
        });
      }
      if (p.actionTimer >= p.actionDuration) {
        p.action = p.grounded ? 'idle' : 'fall';
        p.vx *= 0.45;
      }
      this.applyPhysics(p, dt, false);
      return;
    }

    // Special Attack (Disabled in Dark Souls mode)
    if (
      this.mode !== 'dark_souls' &&
      p.input.specialBuffer > 0 &&
      p.energy >= p.maxEnergy &&
      p.action !== 'special'
    ) {
      p.input.specialBuffer = 0;
      p.energy = 0;
      p.blockHeld = false;
      this.startPlayerAttack(p, 'special');
      p.invulnTimer = 0.45;
      p.vx = 0;
      p.vy = Math.min(0, p.vy);
      this.audio.playSpecial();
      const sizeScale = p.stats.getStat('size');
      this.emitRing(p.x, p.y - 36, p.colorOption.neonHex, 255 * sizeScale);
      this.emitSparks(p.x, p.y - 36, p.colorOption.softHex, 24, 420);
      this.addCameraShake(0, 12);
      const bossShout = p.bossAvatarId
        ? pickRandomBossShoutLine(p.bossAvatarId, {
            lastText: p.lastBossShout,
            preferKind: 'callout',
          })
        : null;
      if (bossShout) {
        p.lastBossShout = bossShout.text;
        p.bossShoutTimer = 7.5 + Math.random() * 5.5;
        this.spawnFloatingText(
          p.x,
          p.y - 96,
          bossShout.text,
          bossShout.color,
          22,
        );
      } else if (this.mode === 'south_park') {
        const cityLines = [
          'CITY SURGE! TAKE YOUR ORDER PREEZE!',
          'WELCOME TO CITY WOK!',
          'SHITTY CHICKEN OVERDRIVE!',
          'GODDAMN MONGORIANS!!',
          'CITY AIRLINES! WE KNOW YOU HAVE CHOICE!',
        ];
        const shout = cityLines[Math.floor(Math.random() * cityLines.length)];
        this.spawnFloatingText(p.x, p.y - 96, shout, 0xfacc15, 22);
      } else if (isThemedUniverseMode(this.mode)) {
        const lines = getThemedUniverse(this.mode).menuStyle.surgeShoutouts;
        const shout = lines[Math.floor(Math.random() * lines.length)];
        this.spawnFloatingText(p.x, p.y - 96, shout, 0xfacc15, 22);
      }
      this.spawnPlayerProjectiles(p, 1.5, true);
    }

    // Dark Souls Lethal Riposte against staggered enemies
    if (
      this.mode === 'dark_souls' &&
      (p.input.lightBuffer > 0 || p.input.heavyBuffer > 0) &&
      p.action !== 'riposte'
    ) {
      const staggeredTarget = this.enemies.find(
        (e) =>
          e.hp > 0 &&
          e.staggerTimer > 0 &&
          Math.abs(e.x - p.x) < 110 &&
          Math.abs(e.y - p.y) < 85,
      );
      if (staggeredTarget) {
        p.input.lightBuffer = 0;
        p.input.heavyBuffer = 0;
        p.facing = staggeredTarget.x >= p.x ? 1 : -1;
        p.x = staggeredTarget.x - p.facing * 42;
        p.vx = 0;
        p.action = 'riposte';
        p.actionTimer = 0;
        p.actionDuration = 0.42;
        p.invulnTimer = 0.48;
        p.currentMove = null;
        p.comboQueue = null;
        p.blockHeld = false;
        staggeredTarget.staggerTimer = 0;
        staggeredTarget.hitstunTimer = 0.65;
        const riposteDmg = Math.round(p.stats.getStat('damage') * 2.8 * (staggeredTarget.archetype === 'boss' ? p.stats.getStat('eliteDamage') : 1));
        staggeredTarget.hp -= riposteDmg;
        staggeredTarget.flashWhiteTimer = 0.16;
        staggeredTarget.vx = p.facing * 260;
        this.hitstopTimer = 0.12;
        this.addCameraShake(p.facing * 12, 8);
        this.audio.playSoulsRiposte();
        this.emitRing(staggeredTarget.x, staggeredTarget.y - 36, 0xfbbf24, 130);
        this.emitSparks(staggeredTarget.x, staggeredTarget.y - 36, 0xfef08a, 24, 380);
        this.spawnFloatingText(staggeredTarget.x, staggeredTarget.y - 90, `RIPOSTE ${riposteDmg}!!`, 0xfbbf24, 34);
        if (staggeredTarget.hp <= 0) {
          this.killEnemy(p, staggeredTarget, p.facing * 320, -200);
        }
        this.applyPhysics(p, dt, false);
        return;
      }
    }

    if (p.action === 'riposte') {
      p.actionTimer += dt;
      if (p.actionTimer >= p.actionDuration) {
        p.action = p.grounded ? 'idle' : 'fall';
      }
      this.applyPhysics(p, dt, false);
      return;
    }

    // Air Slam
    const wantAirSlam =
      !p.grounded &&
      p.action !== 'airSlam' &&
      p.action !== 'special' &&
      (p.input.heavyBuffer > 0 || (downHeld && p.input.lightBuffer > 0));

    if (wantAirSlam) {
      if (this.mode === 'dark_souls' && p.stamina < 18) {
        p.input.heavyBuffer = 0;
        p.input.lightBuffer = 0;
      } else {
        if (this.mode === 'dark_souls') {
          p.stamina = Math.max(0, p.stamina - 18);
          p.staminaRegenDelay = 0.52;
        }
        p.input.heavyBuffer = 0;
        p.input.lightBuffer = 0;
        p.blockHeld = false;
        this.startPlayerAttack(p, 'airSlam');
        p.vx *= 0.35;
        p.vy = 940;
        this.audio.playWhoosh(0.85, 0.32);
      }
    }

    // Heavy Launcher
    if (
      p.input.heavyBuffer > 0 &&
      p.grounded &&
      p.action !== 'heavy' &&
      p.action !== 'special'
    ) {
      if (this.mode === 'dark_souls' && p.stamina < 24) {
        p.input.heavyBuffer = 0;
        this.spawnFloatingText(p.x, p.y - 78, 'LOW STAMINA', 0x94a3b8, 20);
      } else {
        if (this.mode === 'dark_souls') {
          p.stamina = Math.max(0, p.stamina - 24);
          p.staminaRegenDelay = 0.58;
        }
        p.input.heavyBuffer = 0;
        p.blockHeld = false;
        if (moveDir !== 0) p.facing = moveDir as 1 | -1;
        this.startPlayerAttack(p, 'heavy');
        this.audio.playWhoosh(0.8, 0.3);
        if (this.mode !== 'dark_souls') {
          this.spawnPlayerProjectiles(p, 1.0, p.stats.getStat('pierceAll') >= 1);
        }
      }
    }

    // Light 3-hit Combo (Weapon-Differentiated)
    if (p.input.lightBuffer > 0 && p.action !== 'special' && p.action !== 'airSlam') {
      const startupScaled = (p.currentMove?.startup ?? 0.06) / atkSpeed;
      if (!isAttackAction(p.action)) {
        if (this.mode === 'dark_souls' && p.stamina < 14) {
          p.input.lightBuffer = 0;
          this.spawnFloatingText(p.x, p.y - 78, 'LOW STAMINA', 0x94a3b8, 20);
        } else {
          if (this.mode === 'dark_souls') {
            p.stamina = Math.max(0, p.stamina - 14);
            p.staminaRegenDelay = 0.48;
          }
          p.input.lightBuffer = 0;
          p.blockHeld = false;
          if (moveDir !== 0) p.facing = moveDir as 1 | -1;
          this.startPlayerAttack(p, 'light1');
          this.audio.playWhoosh(1.2, 0.24);
        }
      } else if (p.action === 'light1' && p.actionTimer > startupScaled) {
        if (this.mode !== 'dark_souls' || p.stamina >= 12) {
          if (this.mode === 'dark_souls') {
            p.stamina = Math.max(0, p.stamina - 12);
            p.staminaRegenDelay = 0.48;
          }
          p.input.lightBuffer = 0;
          p.comboQueue = 'light2';
        }
      } else if (p.action === 'light2' && p.actionTimer > startupScaled) {
        if (this.mode !== 'dark_souls' || p.stamina >= 14) {
          if (this.mode === 'dark_souls') {
            p.stamina = Math.max(0, p.stamina - 14);
            p.staminaRegenDelay = 0.52;
          }
          p.input.lightBuffer = 0;
          p.comboQueue = 'light3';
        }
      }
    }

    // Active attack execution
    if (isAttackAction(p.action) && p.currentMove) {
      const m = p.currentMove;
      p.actionTimer += dt;

      if (p.action === 'airSlam') {
        p.vy = 960;
        this.afterimages.push({
          x: p.x,
          y: p.y,
          facing: p.facing,
          life: 0.12,
          maxLife: 0.12,
          color: p.colorOption.neonHex,
        });
        if (p.grounded) {
          this.performMoveHitbox(p, m, true);
          this.emitRing(p.x, p.y - 6, p.colorOption.neonHex, 175 * p.stats.getStat('size'));
          this.emitDust(p.x, p.y, 1);
          this.emitDust(p.x, p.y, -1);
          this.addCameraShake(0, 10);
          this.audio.playImpact(true, false);
          this.spawnPlayerProjectiles(p, 1.1, p.stats.getStat('pierceAll') >= 1);
          p.action = 'idle';
          p.currentMove = null;
        } else {
          this.applyPhysics(p, dt, false, p.lowGravityTimer > 0 ? 0.34 : 1);
          return;
        }
      } else {
        const activeStart = m.startup / atkSpeed;
        const activeEnd = (m.startup + m.active) / atkSpeed;

        if (p.actionTimer >= activeStart && p.actionTimer <= activeEnd) {
          this.performMoveHitbox(p, m, false);

          // Dual Daggers / Mysterion Sai twin-cross rapid double hit mid-swing
          if (
            (p.meleeWeapon === 'dual_daggers' || (this.mode === 'south_park' && p.southParkMelee === 'sp_ninja_sai')) &&
            p.action === 'light1' &&
            p.twinStrikePending &&
            p.actionTimer >= (activeStart + activeEnd) * 0.55
          ) {
            p.twinStrikePending = false;
            p.moveHitIds.clear();
            this.performMoveHitbox(p, m, false);
          }

          // Umbrella / Astral Broom Bash (light1) deflects / destroys incoming enemy projectiles
          const hasUmbrellaDeflect =
            this.isBroomOnlyAvatar(p) ||
            (this.mode !== 'south_park' && p.meleeWeapon === 'umbrella');
          if (hasUmbrellaDeflect && p.action === 'light1') {
            for (let pi = this.enemyProjectiles.length - 1; pi >= 0; pi--) {
              const ep = this.enemyProjectiles[pi];
              if (Math.hypot(ep.x - (p.x + p.facing * 26), ep.y - (p.y - 34)) < 110) {
                this.emitSparks(ep.x, ep.y, 0x38bdf8, 10, 260);
                p.energy = Math.min(p.maxEnergy, p.energy + 8);
                this.enemyProjectiles.splice(pi, 1);
              }
            }
          }
        }

        if (p.actionTimer < activeStart + 0.04) {
          p.vx = p.facing * m.lungeVx;
        } else {
          p.vx *= Math.pow(0.02, dt);
        }

        if (p.actionTimer >= activeEnd && p.comboQueue) {
          const next = p.comboQueue;
          p.comboQueue = null;
          if (moveDir !== 0) p.facing = moveDir as 1 | -1;
          this.startPlayerAttack(p, next);
          this.audio.playWhoosh(next === 'light3' ? 0.92 : 1.15, 0.28);
          if (next === 'light3') {
            this.fireMeleeFinisherEffect(p);
          }
          this.applyPhysics(p, dt, false, p.lowGravityTimer > 0 ? 0.34 : 1);
          return;
        }

        if (p.actionTimer >= p.actionDuration) {
          p.action = p.grounded ? 'idle' : 'fall';
          p.currentMove = null;
          p.comboQueue = null;
        } else {
          this.applyPhysics(p, dt, false, p.lowGravityTimer > 0 ? 0.34 : 1);
          return;
        }
      }
    }

    // Block / Parry
    p.blockHeld = downHeld && p.grounded;
    if (p.blockHeld) {
      p.action = 'block';
      p.vx *= Math.pow(0.005, dt);
      if (p.input.jumpBuffer > 0 && p.y < this.stage.floorY - 8) {
        p.input.jumpBuffer = 0;
        p.dropThroughTimer = 0.22;
        p.grounded = false;
        p.y += 4;
      }
      this.applyPhysics(p, dt, true);
      return;
    }

    // Horizontal Movement
    const targetVx = moveDir * moveSpeed;
    const accel = p.grounded ? 26 : 16;
    p.vx += (targetVx - p.vx) * Math.min(1, dt * accel);
    if (moveDir !== 0) {
      p.facing = moveDir as 1 | -1;
    }

    // Jump / Double-Jump / Extra Jumps
    if (p.input.jumpBuffer > 0 && p.jumpsLeft > 0) {
      const isAirJump = !p.grounded;
      p.input.jumpBuffer = 0;
      p.vy = isAirJump ? -620 : -670;
      p.grounded = false;
      p.jumpsLeft -= 1;
      this.audio.playJump(isAirJump);
      this.emitDust(p.x, p.y, 1);
      this.emitDust(p.x, p.y, -1);
      if (isAirJump) {
        this.emitRing(p.x, p.y, p.colorOption.neonHex, 42);
      }
    }

    const wasGrounded = p.grounded;
    this.applyPhysics(p, dt, downHeld, p.lowGravityTimer > 0 ? 0.34 : 1);
    if (!wasGrounded && p.grounded) {
      this.audio.playLand();
      this.emitDust(p.x, p.y, 1);
      this.emitDust(p.x, p.y, -1);
    }

    if (!p.grounded) {
      p.action = p.vy < 0 ? 'jump' : 'fall';
    } else if (Math.abs(p.vx) > 35 && moveDir !== 0) {
      p.action = 'run';
      p.runPhase += dt * (Math.abs(p.vx) / 36);
    } else {
      p.action = 'idle';
    }
  }

  private startPlayerAttack(
    p: PlayerEntity,
    id: 'light1' | 'light2' | 'light3' | 'heavy' | 'airSlam' | 'special',
  ): void {
    const useBroomUmbrella = this.isBroomOnlyAvatar(p);
    const move = useBroomUmbrella
      ? resolvePlayerMove(PLAYER_MOVES[id], 'umbrella')
      : this.mode === 'south_park'
        ? resolveSouthParkPlayerMove(PLAYER_MOVES[id], p.southParkMelee ?? 'sp_sword_truths')
        : resolvePlayerMove(PLAYER_MOVES[id], p.meleeWeapon);
    const atkSpeed = Math.max(0.5, p.stats.getStat('attackSpeed') * (p.overdriveTimer > 0 ? 1.25 : 1.0));
    p.action = id;
    p.actionTimer = 0;
    p.actionDuration = (move.startup + move.active + move.recovery) / atkSpeed;
    p.currentMove = move;
    p.moveHitIds.clear();
    p.comboQueue = null;
    p.twinStrikePending = useBroomUmbrella
      ? false
      : this.mode === 'south_park'
        ? p.southParkMelee === 'sp_ninja_sai' && id === 'light1'
        : p.meleeWeapon === 'dual_daggers' && id === 'light1';

    if (useBroomUmbrella && id === 'light2') {
      p.lowGravityTimer = 0.72;
      if (!p.grounded) {
        p.vy = Math.min(p.vy, -190);
      }
    } else if (this.mode === 'south_park') {
      if (id === 'light2' && p.southParkMelee === 'sp_elf_staff') {
        p.vy = Math.min(p.vy, -245);
        p.grounded = false;
      }
    } else if (id === 'light2' && p.meleeWeapon === 'staff') {
      p.vy = Math.min(p.vy, -255);
      p.grounded = false;
    } else if (id === 'light2' && p.meleeWeapon === 'umbrella') {
      p.lowGravityTimer = 0.72;
      if (!p.grounded) {
        p.vy = Math.min(p.vy, -190);
      }
    }

    // Directional piercing wave if Vector Rail-Pierce is active on basic strikes
    if (this.mode !== 'dark_souls' && p.stats.getStat('pierceAll') >= 1 && (id === 'light1' || id === 'light2')) {
      this.spawnDirectionalPiercingBeam(
        p,
        0.55,
        this.mode === 'south_park' && !useBroomUmbrella ? 'sp_truth_wave' : 'slash',
      );
    }
  }

  private fireMeleeFinisherEffect(p: PlayerEntity): void {
    if (this.mode === 'dark_souls') return;
    if (this.mode === 'south_park' && !this.isBroomOnlyAvatar(p)) {
      const spMelee = p.southParkMelee ?? 'sp_sword_truths';
      const bounces = Math.floor(p.stats.getStat('projectileBounces'));
      if (spMelee === 'sp_sword_truths') {
        this.spawnDirectionalPiercingBeam(p, 1.12, 'sp_truth_wave');
        this.emitSparks(p.x + p.facing * 26, p.y - 36, 0x38bdf8, 8, 280);
      } else if (spMelee === 'sp_elf_staff') {
        this.emitRing(p.x, p.y - 34, 0x22c55e, 150 * p.stats.getStat('size'));
        this.spawnDirectionalPiercingBeam(p, 0.88, 'sp_truth_wave');
      } else if (spMelee === 'sp_nightstick') {
        this.emitRing(p.x + p.facing * 22, p.y - 34, 0x3b82f6, 170 * p.stats.getStat('size'));
        this.emitSparks(p.x + p.facing * 28, p.y - 34, 0xfacc15, 10, 320);
        if (Math.random() < 0.45) {
          this.spawnFloatingText(p.x, p.y - 84, 'AUTHORITAH!', 0xfacc15, 16);
        }
      } else if (spMelee === 'sp_ninja_sai') {
        const baseDmg = Math.max(5, Math.round(p.stats.getStat('damage') * 0.72));
        for (let i = 0; i < 2; i++) {
          const ang = i === 0 ? -0.07 : 0.07;
          this.playerProjectiles.push({
            ownerSlot: p.slot,
            x: p.x + p.facing * 24,
            y: p.y - 34 + (i === 0 ? -6 : 6),
            vx: Math.cos(ang) * 940 * p.facing,
            vy: Math.sin(ang) * 940,
            damage: baseDmg,
            color: 0x94a3b8,
            life: 1.0,
            radius: 8,
            bouncesLeft: bounces,
            pierceAll: true,
            isRanged: false,
            knockbackX: 120,
            kind: 'sp_shuriken',
            hitIds: new Set<number>(),
          });
        }
      }
      return;
    }

    this.spawnPlayerProjectiles(p, 0.9, p.stats.getStat('pierceAll') >= 1);

    const activeMelee = this.isBroomOnlyAvatar(p) ? 'umbrella' : p.meleeWeapon;
    if (activeMelee === 'sword') {
      this.spawnDirectionalPiercingBeam(p, 1.05, 'slash');
    } else if (activeMelee === 'staff') {
      this.emitRing(p.x, p.y - 34, p.colorOption.neonHex, 145 * p.stats.getStat('size'));
      this.spawnDirectionalPiercingBeam(p, 0.85, 'slash');
    } else if (activeMelee === 'umbrella') {
      const bounces = Math.floor(p.stats.getStat('projectileBounces'));
      const baseDmg = Math.max(5, Math.round(p.stats.getStat('damage') * 0.62));
      for (let i = -1; i <= 1; i++) {
        const ang = i * 0.16;
        this.playerProjectiles.push({
          ownerSlot: p.slot,
          x: p.x + p.facing * 24,
          y: p.y - 36,
          vx: Math.cos(ang) * 860 * p.facing,
          vy: Math.sin(ang) * 860,
          damage: baseDmg,
          color: p.colorOption.neonHex,
          life: 1.05,
          radius: 7,
          bouncesLeft: bounces,
          pierceAll: true,
          isRanged: false,
          knockbackX: 120,
          kind: 'needle',
          hitIds: new Set<number>(),
        });
      }
    } else if (activeMelee === 'dual_daggers') {
      const bounces = Math.floor(p.stats.getStat('projectileBounces'));
      const baseDmg = Math.max(5, Math.round(p.stats.getStat('damage') * 0.72));
      for (let i = 0; i < 2; i++) {
        const ang = (i === 0 ? -0.07 : 0.07);
        this.playerProjectiles.push({
          ownerSlot: p.slot,
          x: p.x + p.facing * 24,
          y: p.y - 34 + (i === 0 ? -6 : 6),
          vx: Math.cos(ang) * 940 * p.facing,
          vy: Math.sin(ang) * 940,
          damage: baseDmg,
          color: p.colorOption.neonHex,
          life: 1.0,
          radius: 7,
          bouncesLeft: bounces,
          pierceAll: true,
          isRanged: false,
          knockbackX: 110,
          kind: 'kunai',
          hitIds: new Set<number>(),
        });
      }
    } else if (activeMelee === 'greatsword') {
      this.emitRing(p.x + p.facing * 36, p.y - 34, p.colorOption.neonHex, 160 * p.stats.getStat('size'));
      this.emitSparks(p.x + p.facing * 40, p.y - 34, 0xfacc15, 12, 340);
      this.spawnDirectionalPiercingBeam(p, 1.38, 'slash');
    } else if (activeMelee === 'chain_whip') {
      this.emitRing(p.x, p.y - 34, p.colorOption.neonHex, 168 * p.stats.getStat('size'));
      const bounces = Math.floor(p.stats.getStat('projectileBounces'));
      const baseDmg = Math.max(5, Math.round(p.stats.getStat('damage') * 0.78));
      for (const ang of [-0.14, 0.14]) {
        this.playerProjectiles.push({
          ownerSlot: p.slot,
          x: p.x + p.facing * 26,
          y: p.y - 34,
          vx: Math.cos(ang) * 920 * p.facing,
          vy: Math.sin(ang) * 920,
          damage: baseDmg,
          color: p.colorOption.neonHex,
          life: 1.0,
          radius: 11 * p.stats.getStat('size'),
          bouncesLeft: bounces,
          pierceAll: true,
          isRanged: false,
          knockbackX: 160,
          kind: 'slash',
          hitIds: new Set<number>(),
        });
      }
    } else if (activeMelee === 'hammer') {
      this.emitRing(p.x, p.y - 24, 0xfacc15, 200 * p.stats.getStat('size'));
      this.emitSparks(p.x, p.y - 16, 0xfbbf24, 16, 360);
      this.addCameraShake(0, 8.5);
    } else if (activeMelee === 'scythe') {
      this.emitRing(p.x, p.y - 34, 0xf43f5e, 158 * p.stats.getStat('size'));
      this.spawnDirectionalPiercingBeam(p, 1.08, 'slash');
    } else if (activeMelee === 'gauntlets') {
      this.emitRing(p.x + p.facing * 32, p.y - 34, 0xf97316, 150 * p.stats.getStat('size'));
      this.emitSparks(p.x + p.facing * 34, p.y - 34, 0xfef08a, 14, 380);
      this.spawnDirectionalPiercingBeam(p, 0.96, 'flame');
    }
  }

  private spawnDirectionalPiercingBeam(
    p: PlayerEntity,
    dmgMult: number,
    kind: PlayerSlashProjectile['kind'],
  ): void {
    const speed = Math.max(820, p.stats.getStat('projectileSpeed'));
    const bounces = Math.floor(p.stats.getStat('projectileBounces'));
    const sizeMult = p.stats.getStat('size');
    const baseDmg = Math.max(5, Math.round(p.stats.getStat('damage') * 0.8 * dmgMult));
    this.playerProjectiles.push({
      ownerSlot: p.slot,
      x: p.x + p.facing * 28,
      y: p.y - 36,
      vx: speed * p.facing,
      vy: 0,
      damage: baseDmg,
      color: kind === 'sp_truth_wave' ? 0x60a5fa : p.colorOption.neonHex,
      life: 1.35 * p.stats.getStat('duration'),
      radius: 17 * sizeMult,
      bouncesLeft: bounces,
      pierceAll: true,
      isRanged: false,
      knockbackX: 190,
      kind,
      hitIds: new Set<number>(),
    });
  }

  private fireRangedWeapon(p: PlayerEntity): void {
    if (this.mode === 'south_park') {
      const spDef = getSouthParkRangedDef(p.southParkRanged ?? 'sp_boomstick');
      const fireRateMult = Math.max(
        0.45,
        p.stats.getStat('fireRate') * (p.overdriveTimer > 0 ? 1.42 : 1.0),
      );
      p.shootCooldown = spDef.fireCooldown / fireRateMult;
      p.gunFlashTimer = 0.095;
      p.shotCounter += 1;

      const multishotBonus = Math.max(0, Math.floor(p.stats.getStat('multishot')));
      const totalShots = spDef.projectilesPerShot + multishotBonus;
      const speed = spDef.projectileSpeed * (p.stats.getStat('projectileSpeed') / 640);
      const bounces = Math.floor(p.stats.getStat('projectileBounces'));
      const pierceAll = p.stats.getStat('pierceAll') >= 1;
      const rangedDmgMult = p.stats.getStat('rangedDamage');
      const sizeMult = p.stats.getStat('size');
      const dmg = Math.max(2, Math.round(p.stats.getStat('damage') * spDef.damageRatio * rangedDmgMult));
      const projKind: PlayerSlashProjectile['kind'] =
        spDef.id === 'sp_boomstick'
          ? 'pellet'
          : spDef.id === 'sp_ike_cannon'
            ? 'sp_ike'
            : spDef.id === 'sp_cheesy_poofs'
              ? 'sp_poof'
              : 'sp_shuriken';
      const projColor =
        spDef.id === 'sp_cheesy_poofs'
          ? 0xea580c
          : spDef.id === 'sp_ike_cannon'
            ? 0x2563eb
            : spDef.id === 'sp_shurikens'
              ? 0x94a3b8
              : 0x334155;

      for (let i = 0; i < totalShots; i++) {
        const spread =
          totalShots === 1
            ? (Math.random() - 0.5) * spDef.spreadRadians
            : ((i / (totalShots - 1)) - 0.5) * spDef.spreadRadians + (Math.random() - 0.5) * 0.035;
        const yOffset = spDef.id === 'sp_shurikens' ? (i % 2 === 0 ? -42 : -30) : -36;
        const xOffset = p.facing * 26;
        this.playerProjectiles.push({
          ownerSlot: p.slot,
          x: p.x + xOffset,
          y: p.y + yOffset,
          vx: Math.cos(spread) * speed * p.facing,
          vy: Math.sin(spread) * speed,
          damage: dmg,
          color: projColor,
          life: spDef.life * p.stats.getStat('duration'),
          radius: spDef.radius * Math.min(1.45, sizeMult),
          bouncesLeft: bounces,
          pierceAll,
          isRanged: true,
          knockbackX: spDef.knockbackX,
          kind: projKind,
          hitIds: new Set<number>(),
        });
      }

      const mappedAudio =
        spDef.id === 'sp_boomstick'
          ? 'fast_shotgun'
          : spDef.id === 'sp_cheesy_poofs'
            ? 'machine_gun'
            : 'dual_handguns';
      this.audio.playGunshot(mappedAudio);
      this.emitSparks(p.x + p.facing * 28, p.y - 36, 0xffffff, spDef.id === 'sp_boomstick' ? 8 : 5, 220);
      if (spDef.id === 'sp_boomstick' && p.shotCounter % 6 === 1) {
        this.spawnFloatingText(p.x, p.y - 84, "IT'S COMING RIGHT FOR US!", 0xfbbf24, 15);
      } else if (spDef.id === 'sp_ike_cannon' && p.shotCounter % 5 === 1) {
        this.spawnFloatingText(p.x, p.y - 84, "DON'T KICK THE BABY!", 0x38bdf8, 15);
      }
      return;
    }

    const def = getRangedWeaponDef(p.rangedWeapon);
    const fireRateMult = Math.max(
      0.45,
      p.stats.getStat('fireRate') * (p.overdriveTimer > 0 ? 1.42 : 1.0),
    );
    p.shootCooldown = def.fireCooldown / fireRateMult;
    p.gunFlashTimer = 0.095;
    p.shotCounter += 1;

    const multishotBonus = Math.max(0, Math.floor(p.stats.getStat('multishot')));
    const totalShots = def.projectilesPerShot + multishotBonus;
    const speed = def.projectileSpeed * (p.stats.getStat('projectileSpeed') / 640);
    const bounces = Math.floor(p.stats.getStat('projectileBounces')) + (def.bonusBounces ?? 0);
    const pierceAll = Boolean(def.pierceByWeapon) || p.stats.getStat('pierceAll') >= 1;
    const rangedDmgMult = p.stats.getStat('rangedDamage');
    const sizeMult = p.stats.getStat('size');
    const rawDmg = p.stats.getStat('damage') * def.damageRatio * rangedDmgMult;
    const dmg = Math.max(2, Math.round(rawDmg));
    const projKind: PlayerSlashProjectile['kind'] =
      def.id === 'fast_shotgun'
        ? 'pellet'
        : def.id === 'railgun'
          ? 'rail'
          : def.id === 'plasma_cannon'
            ? 'plasma'
            : def.id === 'shuriken_fan'
              ? 'shuriken'
              : def.id === 'flamethrower'
                ? 'flame'
                : def.id === 'beam_laser'
                  ? 'laser'
                  : 'bullet';
    const projColor = def.projColorHex ?? p.colorOption.neonHex;

    for (let i = 0; i < totalShots; i++) {
      const spread =
        totalShots === 1
          ? (Math.random() - 0.5) * def.spreadRadians
          : ((i / (totalShots - 1)) - 0.5) * def.spreadRadians + (Math.random() - 0.5) * 0.035;
      const yOffset = def.akimboAlternating ? (i % 2 === 0 ? -42 : -30) : -36;
      const xOffset = p.facing * (def.id === 'machine_gun' || def.id === 'railgun' || def.id === 'beam_laser' ? 30 : 24);
      this.playerProjectiles.push({
        ownerSlot: p.slot,
        x: p.x + xOffset,
        y: p.y + yOffset,
        vx: Math.cos(spread) * speed * p.facing,
        vy: Math.sin(spread) * speed,
        damage: dmg,
        color: projColor,
        life: def.life * p.stats.getStat('duration'),
        radius: def.radius * Math.min(1.45, sizeMult),
        bouncesLeft: bounces,
        pierceAll,
        isRanged: true,
        knockbackX: def.knockbackX,
        kind: projKind,
        splashRadius: def.splashRadius ? def.splashRadius * Math.min(1.4, sizeMult) : undefined,
        burnOnHit: def.burnOnHit,
        chainZap: def.chainZap,
        hitIds: new Set<number>(),
      });
    }

    this.audio.playGunshot(def.id);
    this.emitSparks(
      p.x + p.facing * 28,
      p.y - 36,
      def.id === 'plasma_cannon' ? 0xe879f9 : def.id === 'flamethrower' ? 0xf97316 : def.id === 'railgun' ? 0x38bdf8 : 0xfef08a,
      def.id === 'fast_shotgun' || def.id === 'flamethrower' ? 8 : 4,
      240,
    );
  }

  private spawnPlayerProjectiles(p: PlayerEntity, dmgMult: number, forcePierce = false): void {
    const count = Math.floor(p.stats.getStat('projectileCount'));
    if (count <= 0) return;

    const speed = p.stats.getStat('projectileSpeed');
    const bounces = Math.floor(p.stats.getStat('projectileBounces'));
    const sizeMult = p.stats.getStat('size');
    const pierceAll = forcePierce || p.stats.getStat('pierceAll') >= 1;
    const baseDmg = Math.max(4, Math.round(p.stats.getStat('damage') * 0.72 * dmgMult));

    for (let i = 0; i < count; i++) {
      const spreadAngle = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * 0.36;
      const dir = p.facing;
      this.playerProjectiles.push({
        ownerSlot: p.slot,
        x: p.x + dir * 26,
        y: p.y - 36,
        vx: Math.cos(spreadAngle) * speed * dir,
        vy: Math.sin(spreadAngle) * speed,
        damage: baseDmg,
        color: p.colorOption.neonHex,
        life: 1.5 * p.stats.getStat('duration'),
        radius: 14 * sizeMult,
        bouncesLeft: bounces,
        pierceAll,
        isRanged: false,
        knockbackX: 170,
        kind: 'slash',
        hitIds: new Set<number>(),
      });
    }
  }

  private performMoveHitbox(attacker: PlayerEntity, move: MoveSpec, forceArea: boolean): void {
    const sizeScale = attacker.stats.getStat('size');
    const reachScale = attacker.stats.getStat('meleeReach');
    const hitCenterX =
      attacker.x +
      (move.isArea || forceArea ? 0 : attacker.facing * move.offsetX * sizeScale * reachScale);
    const hitCenterY = attacker.y + move.offsetY;
    const rx = move.rangeX * sizeScale * reachScale;
    const ry = move.rangeY * sizeScale;

    if (this.mode === 'pvp') {
      for (const defender of this.players) {
        if (
          defender.id === attacker.id ||
          defender.pvpEliminated ||
          defender.hp <= 0 ||
          attacker.moveHitIds.has(defender.id)
        ) {
          continue;
        }
        const dx = Math.abs(defender.x - hitCenterX);
        const dy = Math.abs((defender.y - 34) - hitCenterY);
        if (dx <= rx + 20 && dy <= ry + 26) {
          attacker.moveHitIds.add(defender.id);
          this.applyHitToPvpPlayer(attacker, defender, move);
        }
      }
      return;
    }

    for (const e of [...this.enemies]) {
      if (e.hp <= 0 || attacker.moveHitIds.has(e.id)) continue;
      const dx = Math.abs(e.x - hitCenterX);
      const dy = Math.abs((e.y - 34 * e.scale) - hitCenterY);
      if (dx <= rx + 20 * e.scale && dy <= ry + 26 * e.scale) {
        attacker.moveHitIds.add(e.id);
        this.applyHitToEnemy(attacker, e, move);
      }
    }
  }

  private applyHitToPvpPlayer(attacker: PlayerEntity, defender: PlayerEntity, move: MoveSpec): void {
    if (
      defender.invulnTimer > 0 ||
      defender.pvpEliminated ||
      defender.hp <= 0 ||
      this.gameState !== 'PLAYING'
    ) {
      return;
    }

    const dir = defender.x >= attacker.x ? 1 : -1;

    if (defender.parryWindowTimer > 0) {
      defender.parryWindowTimer = 0;
      defender.parryFlashTimer = 0.35;
      defender.invulnTimer = 0.32;
      defender.energy = Math.min(defender.maxEnergy, defender.energy + 35);

      attacker.hitstunTimer = 0.72;
      attacker.action = 'hitstun';
      attacker.currentMove = null;
      attacker.vx = -dir * 260;

      this.hitstopTimer = 0.085;
      this.audio.playParry();
      this.emitRing(defender.x + defender.facing * 18, defender.y - 36, 0xfbbf24, 95);
      this.emitSparks(defender.x + defender.facing * 18, defender.y - 36, 0xfef08a, 18, 360);
      this.spawnFloatingText(defender.x, defender.y - 84, 'PARRY!', 0xfbbf24, 32);
      return;
    }

    const { damage, isCrit, isOvercrit } = attacker.stats.rollCrit(move.damageMult);
    const blocked = defender.blockHeld;
    const dr = defender.stats.getDamageReduction();
    let finalDmg = damage * (1 - dr);
    if (blocked) finalDmg *= 0.25;
    finalDmg = Math.max(1, Math.round(finalDmg));

    defender.hp = Math.max(0, defender.hp - finalDmg);
    defender.flashWhiteTimer = 0.095;
    attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + move.energyGain);
    defender.energy = Math.min(defender.maxEnergy, defender.energy + 6);

    const impactX = (attacker.x + defender.x) * 0.5;
    const impactY = defender.y - 36;

    if (blocked) {
      this.audio.playBlock();
      defender.vx = dir * move.knockbackX * 0.45;
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.025);
      this.emitSparks(impactX, impactY, defender.colorOption.neonHex, 8, 210);
      this.spawnFloatingText(defender.x, defender.y - 76, `BLOCK -${finalDmg}`, defender.colorOption.softHex, 22);
    } else {
      const isHeavy = move.damageMult >= 1.4 || isCrit;
      this.hitstopTimer = Math.max(this.hitstopTimer, isCrit ? move.hitstop * 1.2 : move.hitstop);
      this.audio.playImpact(isHeavy, isCrit);
      this.addCameraShake(dir * (isHeavy ? 9 : 4.5), isHeavy ? 5 : 2.5);

      const kbMult = attacker.stats.getStat('knockback');
      defender.vx = dir * move.knockbackX * 0.85 * kbMult;
      defender.vy = move.knockbackY * 0.85;
      if (defender.vy < -80) defender.grounded = false;
      defender.hitstunTimer = move.launches ? 0.4 : 0.24;
      defender.action = 'hitstun';
      defender.currentMove = null;

      this.emitSparks(impactX, impactY, isCrit ? 0xfbbf24 : attacker.colorOption.neonHex, isHeavy ? 14 : 8, isHeavy ? 340 : 220);
      this.emitInk(impactX, impactY, defender.colorOption.neonHex, isHeavy ? 9 : 5);
      if (isHeavy) {
        this.emitRing(impactX, impactY, isCrit ? 0xfbbf24 : attacker.colorOption.neonHex, 56);
      }
      this.spawnFloatingText(
        defender.x,
        defender.y - 74,
        isOvercrit ? `${finalDmg}!!` : isCrit ? `${finalDmg}!` : `${finalDmg}`,
        isCrit ? 0xfbbf24 : attacker.colorOption.softHex,
        isCrit ? 30 : 24,
      );
    }

    if (defender.hp <= 0) {
      defender.pvpEliminated = true;
      defender.blockHeld = false;
      defender.currentMove = null;
      const alivePlayers = this.players.filter((pl) => !pl.pvpEliminated && pl.hp > 0);
      if (alivePlayers.length <= 1) {
        const roundWinner = alivePlayers[0] ?? attacker;
        this.handlePvpRoundKO(
          roundWinner,
          defender,
          dir * move.knockbackX * 1.15,
          move.knockbackY - 140,
        );
      } else {
        this.ragdolls.push(
          new VerletRagdoll(
            defender.rig,
            dir * move.knockbackX * 1.1,
            move.knockbackY - 140,
            defender.colorOption.neonHex,
            3.4,
            1,
          ),
        );
        this.emitRing(defender.x, defender.y - 34, defender.colorOption.neonHex, 110);
        this.emitInk(defender.x, defender.y - 34, defender.colorOption.neonHex, 16);
        this.spawnFloatingText(
          defender.x,
          defender.y - 84,
          `P${defender.slot} KO!`,
          defender.colorOption.neonHex,
          32,
        );
        this.audio.playImpact(true, true);
      }
    }
  }

  private handlePvpRoundKO(
    winner: PlayerEntity,
    loser: PlayerEntity,
    impulseVx: number,
    impulseVy: number,
  ): void {
    winner.pvpWins += 1;
    this.roundWinnerSlot = winner.slot;
    this.gameState = 'ROUND_OVER';
    this.roundOverTimer = 2.2;
    this.slowMoTimer = 0.65;
    this.addCameraShake(impulseVx > 0 ? 14 : -14, 9);

    this.ragdolls.push(
      new VerletRagdoll(loser.rig, impulseVx, impulseVy, loser.colorOption.neonHex, 3.4, 1),
    );
    this.emitRing(loser.x, loser.y - 34, winner.colorOption.neonHex, 145);
    this.emitInk(loser.x, loser.y - 34, loser.colorOption.neonHex, 18);
    this.audio.playStageClear();

    this.callbacks.onStateChange('ROUND_OVER');
    this.pushHudSnapshot();
  }

  private finishPvpMatch(): void {
    this.gameState = 'GAME_OVER';
    const sorted = [...this.players].sort((a, b) => {
      if (b.pvpWins !== a.pvpWins) return b.pvpWins - a.pvpWins;
      if (b.hp !== a.hp) return b.hp - a.hp;
      return a.slot - b.slot;
    });
    const winner = sorted[0] ?? this.players[0];
    const p1 = this.players[0];
    const p2 = this.players[1] ?? p1;
    const standings: PvpStanding[] = sorted.map((pl) => ({
      slot: pl.slot,
      colorHex: pl.colorOption.hex,
      colorName: pl.colorOption.name,
      wins: pl.pvpWins,
    }));

    this.callbacks.onStateChange('GAME_OVER');
    this.pushHudSnapshot();
    this.callbacks.onGameOver({
      mode: 'pvp',
      playerCount: this.players.length,
      kills: 0,
      score: winner.pvpWins,
      maxCombo: 0,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      waveOrStage: this.pvpRound,
      stageTitle: this.stage.title,
      finalDamage: Math.round(winner.stats.getStat('damage')),
      finalMaxHp: Math.round(winner.stats.getStat('maxHp')),
      finalArmorPct: Math.round(winner.stats.getDamageReduction() * 100),
      isNewBestScore: false,
      isNewBestProgress: false,
      pvpWinnerSlot: winner.slot,
      pvpWins: this.players.map((pl) => pl.pvpWins),
      pvpStandings: standings,
      p1ColorName: p1.colorOption.name,
      p2ColorName: p2.colorOption.name,
    });
  }

  private isEnemyShielded(e: EnemyEntity, hitX: number, hitY: number): boolean {
    if (e.spawnShieldTimer <= 0) return false;
    this.emitSparks(hitX, hitY, 0x7dd3fc, 6, 170);
    if (this.shieldDeflectSfxCooldown <= 0) {
      this.shieldDeflectSfxCooldown = 0.22;
      this.audio.playShieldDeflect();
      this.emitRing(e.x, e.y - 36 * e.scale, 0x38bdf8, 68 * e.scale);
      this.spawnFloatingText(e.x, e.y - 84 * e.scale, 'SHIELDED!', 0x7dd3fc, 22);
    }
    return true;
  }

  private applyHitToEnemy(attacker: PlayerEntity, e: EnemyEntity, move: MoveSpec): void {
    const impactX = (attacker.x + e.x) * 0.5;
    const impactY = e.y - 36 * e.scale;
    if (this.isEnemyShielded(e, impactX, impactY)) {
      return;
    }

    const { damage: rawDmg, isCrit, isOvercrit } = attacker.stats.rollCrit(move.damageMult);
    const isElite = e.archetype === 'brute' || e.archetype === 'boss';
    const eliteMult = isElite ? attacker.stats.getStat('eliteDamage') : 1;
    const damage = Math.max(1, Math.round(rawDmg * eliteMult));

    e.hp -= damage;
    e.flashWhiteTimer = 0.085;

    // Lifesteal roll & Crimson War Scythe finisher siphon
    const lsHeal = attacker.stats.rollLifestealHeal();
    const scytheSiphon =
      attacker.meleeWeapon === 'scythe' && move.id === 'light3'
        ? Math.max(2, Math.round(attacker.stats.getStat('maxHp') * 0.03))
        : 0;
    if (lsHeal + scytheSiphon > 0) {
      attacker.hp = Math.min(attacker.stats.getStat('maxHp'), attacker.hp + lsHeal + scytheSiphon);
    }

    const dir = e.x >= attacker.x ? 1 : -1;
    const kbMult = attacker.stats.getStat('knockback');
    const kbScale = (e.archetype === 'boss' ? 0.35 : e.archetype === 'brute' ? 0.55 : 1) * kbMult;
    const distToAttacker = Math.abs(e.x - attacker.x);
    e.vx =
      move.knockbackX < 0 && distToAttacker < 54
        ? 0
        : dir * move.knockbackX * kbScale;

    if (move.launches || e.poise === 0) {
      e.vy = move.knockbackY * (e.archetype === 'boss' ? 0.45 : 1);
      if (e.vy < -100) e.grounded = false;
      e.hitstunTimer = (move.launches ? 0.42 : 0.28) * attacker.stats.getStat('duration');
      e.windupTimer = 0;
      e.pendingAttack = null;
      e.action = 'hitstun';
    }

    attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + move.energyGain);
    this.combo += 1;
    this.comboTimer = this.maxComboDuration;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.scoreMultiplier = Math.max(this.scoreMultiplier, 1 + Math.floor(this.combo / 10) * 0.25);
    this.score += Math.round(damage * (1 + this.combo * 0.08) * this.scoreMultiplier);
    e.lastAttackerSlot = attacker.slot;

    // Bleed / Burn DoTs from weapon combos & upgrades
    const bleedStat = attacker.stats.getStat('bleedPower');
    const isDaggerBleed =
      (attacker.meleeWeapon === 'dual_daggers' ||
        attacker.meleeWeapon === 'scythe' ||
        (this.mode === 'south_park' && attacker.southParkMelee === 'sp_ninja_sai')) &&
      move.id === 'light2';
    if (bleedStat > 0 || isDaggerBleed) {
      const dps = Math.max(8, bleedStat + (isDaggerBleed ? damage * 0.25 : 0));
      e.bleedTimer = 3.2;
      e.bleedDps = Math.max(e.bleedDps, dps);
    }

    this.checkComboStreakReward(attacker);

    const isHeavy = move.damageMult >= 1.4 || isCrit;
    this.hitstopTimer = Math.max(this.hitstopTimer, isCrit ? move.hitstop * 1.25 : move.hitstop);
    if (this.mode === 'south_park') {
      this.audio.playSouthParkHit(isHeavy, isCrit);
    } else {
      this.audio.playImpact(isHeavy, isCrit);
    }
    this.addCameraShake(dir * (isHeavy ? 9 : 4.5), isHeavy ? 5 : 2.5);

    this.emitSparks(impactX, impactY, isCrit ? 0xfbbf24 : attacker.colorOption.neonHex, isHeavy ? 14 : 8, isHeavy ? 340 : 220);
    this.emitInk(impactX, impactY, e.color, isHeavy ? 9 : 5);
    if (isHeavy) {
      this.emitRing(impactX, impactY, isCrit ? 0xfbbf24 : 0xffffff, 52 * attacker.stats.getStat('size'));
    }

    this.spawnFloatingText(
      e.x + (Math.random() - 0.5) * 18,
      e.y - 68 * e.scale,
      isOvercrit ? `${damage}!!` : isCrit ? `${damage}!` : `${damage}`,
      isCrit ? 0xfbbf24 : 0xffffff,
      isOvercrit ? 34 : isCrit ? 30 : 23,
    );

    this.fireTriggers(attacker, 'onHit', e.x, e.y - 36, e);
    if (isCrit) {
      this.fireTriggers(attacker, 'onCrit', e.x, e.y - 36, e);
    }

    if (e.hp <= 0) {
      this.killEnemy(attacker, e, dir * move.knockbackX * 1.1, move.knockbackY - 120);
    }
  }

  private checkComboStreakReward(attacker: PlayerEntity): void {
    const milestones = [15, 30, 50, 75, 100];
    for (const m of milestones) {
      if (this.combo >= m && this.lastStreakMilestone < m) {
        this.lastStreakMilestone = m;
        this.scoreMultiplier = Math.max(this.scoreMultiplier, 1 + m * 0.03);
        this.audio.playJackpotFanfare(m >= 50 ? 'mega' : 'bonus');
        this.emitRewardEvent(
          'streak',
          `${m}X STREAK FEVER!`,
          `COMBO MULTIPLIER LOCKED AT x${this.scoreMultiplier.toFixed(1)}`,
          m * 45,
          m >= 50 ? ['7', '🔥', '7'] : ['⚡', '★', '⚡'],
          'KEEP THE CHAIN ALIVE!',
          attacker.colorOption.hex,
          m >= 50,
        );
        break;
      }
    }
  }

  private fireTriggers(
    p: PlayerEntity,
    event: TriggerEvent,
    originX: number,
    originY: number,
    primaryTarget?: EnemyEntity,
  ): void {
    if (p.triggers.length === 0 || this.mode === 'pvp') return;
    const luck = p.stats.getStat('luck');
    const sizeScale = p.stats.getStat('size');

    for (let i = 0; i < p.triggers.length; i++) {
      const trig = p.triggers[i];
      if (trig.event !== event) continue;

      const key = `${event}_${trig.actionId}_${i}`;
      const readyAt = p.triggerCooldowns.get(key) ?? 0;
      if (this.worldTime * 1000 < readyAt) continue;

      const effectiveChance = trig.luckyProc
        ? Math.min(1, trig.chance * (1 + luck * 0.5))
        : trig.chance;
      if (Math.random() > effectiveChance) continue;

      p.triggerCooldowns.set(key, this.worldTime * 1000 + (trig.cooldownMs ?? 120));

      if (trig.actionId === 'spawn_shockwave') {
        const radius = (trig.params.radius ?? 140) * sizeScale;
        const dmg = Math.max(4, Math.round(p.stats.getStat('damage') * (trig.params.damageRatio ?? 1.0)));
        this.emitRing(originX, originY, p.colorOption.neonHex, radius);
        this.audio.playImpact(true, false);
        for (const e of [...this.enemies]) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - originX, (e.y - 32) - originY) <= radius) {
            if (this.isEnemyShielded(e, e.x, e.y - 32)) continue;
            e.hp -= dmg;
            e.flashWhiteTimer = 0.08;
            e.vx = (e.x >= originX ? 1 : -1) * 260;
            this.spawnFloatingText(e.x, e.y - 70, `${dmg}`, p.colorOption.softHex, 22);
            if (e.hp <= 0) {
              this.killEnemy(p, e, e.vx, -180);
            }
          }
        }
      } else if (trig.actionId === 'chain_lightning') {
        const bounces = Math.floor(trig.params.bounces ?? 3);
        const dmg = Math.max(4, Math.round(p.stats.getStat('damage') * (trig.params.damageRatio ?? 0.65)));
        this.audio.playZap();
        const hitSet = new Set<number>();
        if (primaryTarget) hitSet.add(primaryTarget.id);
        let curX = originX;
        let curY = originY;

        for (let b = 0; b < bounces; b++) {
          let nearest: EnemyEntity | null = null;
          let bestD = 340 * sizeScale;
          for (const e of this.enemies) {
            if (hitSet.has(e.id) || e.hp <= 0) continue;
            const d = Math.hypot(e.x - curX, (e.y - 34) - curY);
            if (d < bestD) {
              bestD = d;
              nearest = e;
            }
          }
          if (!nearest) break;

          hitSet.add(nearest.id);
          const nx = nearest.x;
          const ny = nearest.y - 34;
          this.emitLightningBolt(curX, curY, nx, ny, 0x38bdf8);
          if (!this.isEnemyShielded(nearest, nx, ny)) {
            nearest.hp -= dmg;
            nearest.flashWhiteTimer = 0.08;
            this.emitSparks(nx, ny, 0x38bdf8, 6, 200);
            this.spawnFloatingText(nx, ny - 34, `${dmg}`, 0x7dd3fc, 22);
            if (nearest.hp <= 0) {
              this.killEnemy(p, nearest, (nx >= curX ? 1 : -1) * 220, -140);
            }
          }
          curX = nx;
          curY = ny;
        }
      } else if (trig.actionId === 'burst_nova') {
        const radius = (trig.params.radius ?? 115) * sizeScale;
        const dmg = Math.max(4, Math.round(p.stats.getStat('damage') * (trig.params.damageRatio ?? 0.8)));
        const eg = trig.params.energyGain ?? 10;
        p.energy = Math.min(p.maxEnergy, p.energy + eg);
        this.emitRing(originX, originY, 0xf43f5e, radius);
        this.emitSparks(originX, originY, 0xf43f5e, 12, 260);
        for (const e of [...this.enemies]) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - originX, (e.y - 32) - originY) <= radius) {
            if (this.isEnemyShielded(e, e.x, e.y - 32)) continue;
            e.hp -= dmg;
            e.flashWhiteTimer = 0.08;
            this.spawnFloatingText(e.x, e.y - 68, `${dmg}`, 0xfda4af, 22);
            if (e.hp <= 0) {
              this.killEnemy(p, e, 160, -160);
            }
          }
        }
      }
    }
  }

  private emitLightningBolt(x1: number, y1: number, x2: number, y2: number, color: number): void {
    const pts: { x: number; y: number }[] = [{ x: x1, y: y1 }];
    const steps = 5;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 26,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 26,
      });
    }
    pts.push({ x: x2, y: y2 });
    this.lightningBolts.push({ points: pts, color, life: 0.16, maxLife: 0.16 });
  }

  private killEnemy(killer: PlayerEntity, e: EnemyEntity, impulseVx: number, impulseVy: number): void {
    const idx = this.enemies.indexOf(e);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);

    this.kills += 1;
    recordDailyCombatStats({
      killsDelta: 1,
      bossKillsDelta: e.archetype === 'boss' ? 1 : 0,
      maxCombo: this.maxCombo,
      score: this.score,
      mode: this.mode,
      waveOrStage: this.waveNumber,
    });
    const isSouls = this.mode === 'dark_souls';
    const killBonus =
      e.archetype === 'boss'
        ? 1200
        : e.archetype === 'dread_knight'
          ? 420
          : e.archetype === 'gargoyle'
            ? 360
            : e.archetype === 'hollow'
              ? 240
              : e.archetype === 'brute'
                ? 280
                : e.archetype === 'striker'
                  ? 200
                  : 120;
    this.score += Math.round(killBonus * (1 + this.getTeamCurse() * 0.4) * this.scoreMultiplier);

    if (isSouls) {
      const gainedSouls = e.archetype === 'boss' ? 2500 : 280 + this.waveNumber * 25;
      killer.souls += gainedSouls;
      this.soulsCollected += gainedSouls;
      this.spawnFloatingText(e.x, e.y - 68 * e.scale, `+${gainedSouls} SOULS`, 0xf59e0b, 22);
    } else {
      const jackpotGain = e.archetype === 'boss' ? 50 : e.archetype === 'brute' ? 18 : 11;
      this.jackpotMeter = Math.min(100, this.jackpotMeter + jackpotGain);
      if (this.jackpotMeter >= 100 && this.mode !== 'pvp') {
        this.triggerJackpotSpin(killer);
      }
    }

    if (this.mode === 'south_park') {
      this.emitSparks(e.x, e.y - 32 * e.scale, 0xffffff, e.archetype === 'boss' ? 24 : 14, 240);
      this.emitRing(e.x, e.y - 32 * e.scale, 0xffffff, e.archetype === 'boss' ? 120 : 54);
    } else {
      this.ragdolls.push(
        new VerletRagdoll(e.rig, impulseVx, impulseVy, e.color, e.archetype === 'brute' ? 4.5 : 3.2, e.scale),
      );

      this.emitInk(e.x, e.y - 32 * e.scale, e.glowColor, e.archetype === 'boss' ? 22 : 12);
      this.emitRing(e.x, e.y - 32 * e.scale, e.glowColor, e.archetype === 'boss' ? 145 : 64);
    }

    this.fireTriggers(killer, 'onKill', e.x, e.y - 32 * e.scale);

    const isFinalStoryKill =
      (this.mode === 'story' ||
        this.mode === 'coop_story' ||
        this.mode === 'south_park' ||
        isThemedUniverseMode(this.mode) ||
        this.isRoguelikeMode()) &&
      this.enemies.length === 0 &&
      this.waveSpawnQueue.length === 0;
    if (e.archetype === 'boss' || isFinalStoryKill) {
      this.slowMoTimer = 0.48;
      this.addCameraShake(impulseVx > 0 ? 12 : -12, 8);
      if (e.archetype === 'boss') {
        const catalogId = e.catalogBossId ?? e.bossProfile?.id ?? '';
        const { state: nextComp, newlyUnlocked } = recordBossDefeat(catalogId, this.mode);
        this.unlockedBossCount = getUnlockedBossCount(nextComp);
        if (this.bossMusicOverrideActive) {
          this.bossMusicOverrideActive = false;
          this.audio.setBossThemeOverride(null);
          this.applyBaseMusicForMode();
        }
        if (newlyUnlocked) {
          this.spawnFloatingText(
            ARENA_WIDTH * 0.5,
            ARENA_HEIGHT * 0.24,
            `BOSS AVATAR UNLOCKED: ${e.name.toUpperCase()}`,
            0xfacc15,
            26,
          );
        }
        if (isSouls) {
          this.audio.playStageClear();
          this.spawnFloatingText(
            ARENA_WIDTH * 0.5,
            ARENA_HEIGHT * 0.34,
            `HEIR OF FIRE DESTROYED · ${e.name}`,
            0xf59e0b,
            34,
          );
        } else {
          this.audio.playJackpotFanfare('jackpot');
          if (!this.reducedFlashing) {
            this.triggerColorExplosionRain(e.x, e.y - 40, [0xf43f5e, 0xfacc15, 0x38bdf8, 0xffffff], 1.35);
          }
          this.emitRewardEvent(
            'boss',
            newlyUnlocked ? 'BOSS AVATAR UNLOCKED!' : 'BOSS ANNIHILATED!',
            `${e.name.toUpperCase()} DEFEATED`,
            2000,
            ['7', '⚔', '7'],
            newlyUnlocked ? 'EQUIP IN PLAYER SELECT · BOSS AVATAR' : 'JACKPOT BOON UNLOCKED',
            '#f43f5e',
            true,
          );
        }
      }
    } else if (!isSouls) {
      this.checkStatAndKillMilestones(killer);
    }

    this.evaluatePlayerTransformations(killer);
    this.maybeSpawnDrop(e);
  }

  private maybeSpawnDrop(e: EnemyEntity): void {
    if (this.mode === 'dark_souls') {
      if (e.archetype !== 'boss' && Math.random() < 0.24) {
        this.spawnPickup('heal', e.x, e.y - 26, 0);
      }
      return;
    }

    // In Roguelike mode, every enemy drops XP orbs!
    if (this.isRoguelikeMode() && this.mode !== 'south_park') {
      const xpOrbCount = e.archetype === 'boss' ? 5 : e.archetype === 'brute' ? 2 : 1;
      const xpPerOrb = e.archetype === 'boss' ? 35 : e.archetype === 'brute' ? 22 : 16;
      for (let i = 0; i < xpOrbCount; i++) {
        this.spawnPickup('xp', e.x + (Math.random() - 0.5) * 32, e.y - 24, xpPerOrb);
      }
    }

    if (e.archetype === 'boss') {
      this.spawnPickup('maxhp', e.x - 24, e.y - 26, 15);
      this.spawnPickup('dmg', e.x + 24, e.y - 26, 3);
      this.spawnPickup('heal', e.x, e.y - 42, 0.28);
      return;
    }

    const dropChance = e.archetype === 'brute' ? 0.85 : e.archetype === 'striker' ? 0.45 : 0.32;
    if (Math.random() > dropChance) return;

    const anyLowHp = this.players.some((p) => !p.downed && p.hp < p.stats.getStat('maxHp') * 0.45);
    const lowHpBias = anyLowHp ? 0.46 : 0.28;
    const roll = Math.random();
    let type: PickupType = 'heal';
    if (roll < lowHpBias) {
      type = 'heal';
    } else if (roll < lowHpBias + 0.24) {
      type = 'dmg';
    } else if (roll < lowHpBias + 0.48) {
      type = 'armor';
    } else {
      type = 'maxhp';
    }

    this.spawnPickup(type, e.x, e.y - 26, 0);
  }

  private spawnPickup(type: PickupType, x: number, y: number, value = 0): void {
    this.pickups.push({
      id: this.nextEntityId++,
      type,
      value,
      x,
      y,
      vx: (Math.random() - 0.5) * 120,
      vy: -240 - Math.random() * 80,
      age: 0,
      life: 16,
    });
  }

  private updateEnemies(dt: number): void {
    const tempoMult = getDifficultyConfig(this.difficulty).enemyTempoMult;

    for (const e of [...this.enemies]) {
      if (e.hp <= 0) continue;
      if (e.spawnShieldTimer > 0) e.spawnShieldTimer = Math.max(0, e.spawnShieldTimer - dt);
      if (e.flashWhiteTimer > 0) e.flashWhiteTimer -= dt;
      if (e.attackCooldown > 0) e.attackCooldown -= dt;

      if (e.staggerTimer > 0) {
        e.staggerTimer -= dt;
        e.action = 'staggered';
        e.windupTimer = 0;
        e.pendingAttack = null;
        e.vx *= Math.pow(0.02, dt);
        this.applyPhysics(e, dt, false);
        continue;
      }

      // Burn & Bleed DoT Ticks
      if (e.burnTimer > 0 || e.bleedTimer > 0) {
        if (e.burnTimer > 0) e.burnTimer -= dt;
        if (e.bleedTimer > 0) e.bleedTimer -= dt;
        e.dotTickAccum += dt;
        if (e.dotTickAccum >= 0.35) {
          e.dotTickAccum -= 0.35;
          const tickDmg = Math.max(1, Math.round(((e.burnTimer > 0 ? e.burnDps : 0) + (e.bleedTimer > 0 ? e.bleedDps : 0)) * 0.35));
          e.hp -= tickDmg;
          e.flashWhiteTimer = 0.05;
          const dotColor = e.burnTimer > 0 ? 0xf97316 : 0xf43f5e;
          this.emitSparks(e.x, e.y - 32 * e.scale, dotColor, 3, 95);
          this.spawnFloatingText(e.x + (Math.random() - 0.5) * 14, e.y - 54 * e.scale, `${tickDmg}`, dotColor, 18);
          if (e.hp <= 0) {
            const killer = this.players.find((pl) => pl.slot === e.lastAttackerSlot) ?? this.players[0];
            this.killEnemy(killer, e, e.facing * 120, -140);
            continue;
          }
        }
      }

      if (e.hitstunTimer > 0) {
        e.hitstunTimer -= dt;
        e.action = 'hitstun';
        this.applyPhysics(e, dt, false);
        continue;
      }

      const target = this.getNearestActivePlayer(e.x, e.y);
      if (!target) {
        e.action = 'idle';
        e.vx *= Math.pow(0.05, dt);
        this.applyPhysics(e, dt, false);
        continue;
      }

      const dx = target.x - e.x;
      const dy = target.y - e.y;
      const absDx = Math.abs(dx);
      const dirToPlayer: 1 | -1 = dx >= 0 ? 1 : -1;

      if (e.windupTimer > 0 && e.pendingAttack) {
        e.windupTimer -= dt;
        e.action = 'windup';
        e.vx *= Math.pow(0.02, dt);

        if (e.windupTimer <= 0) {
          const atk = e.pendingAttack;
          e.pendingAttack = null;
          e.didHitPlayerThisSwing = false;

          if (atk === 'bolt') {
            this.enemyProjectiles.push({
              x: e.x + e.facing * 26,
              y: e.y - 36,
              vx: e.facing * 560,
              vy: 0,
              damage: e.damage,
              color: e.glowColor,
              life: 2.0,
              radius: 7,
            });
            this.audio.playWhoosh(1.5, 0.2);
            e.action = 'light2';
            e.actionTimer = 0;
            e.actionDuration = 0.28;
            e.attackCooldown = 1.45 / tempoMult;
          } else if (atk === 'lunge') {
            e.vx = e.facing * 620;
            e.action = 'light2';
            e.actionTimer = 0;
            e.actionDuration = 0.32;
            e.attackCooldown = 1.3 / tempoMult;
            this.audio.playDash();
          } else if (atk === 'bossSlam') {
            e.vy = -260;
            e.vx = e.facing * 240;
            e.action = 'heavy';
            e.actionTimer = 0;
            e.actionDuration = 0.45;
            e.attackCooldown = 1.38 / tempoMult;
            this.emitRing(e.x, e.y - 8, e.glowColor, 165);
            this.addCameraShake(0, 8);
            this.audio.playImpact(true, false);

            if (e.bossProfile) {
              this.spawnFloatingText(
                e.x,
                e.y - 104 * e.scale,
                e.bossProfile.specialCallout,
                e.glowColor,
                22,
              );
              const style = e.bossProfile.specialStyle;
              if (style === 'sonic_nova' || style === 'heist_burst' || style === 'goober_bombs') {
                const count = style === 'goober_bombs' ? 4 : 3;
                for (let bi = 0; bi < count; bi++) {
                  const spread = ((bi / Math.max(1, count - 1)) - 0.5) * 0.6;
                  this.enemyProjectiles.push({
                    x: e.x + e.facing * 24,
                    y: e.y - 44,
                    vx: Math.cos(spread) * e.facing * 430,
                    vy: Math.sin(spread) * 260 - 70,
                    damage: Math.round(e.damage * 0.78),
                    color: e.glowColor,
                    life: 1.8,
                    radius: 9,
                  });
                }
              } else if (style === 'blitz_slash' || style === 'laser_sweep' || style === 'tidal_wave') {
                for (const dirSign of [-1, 1] as const) {
                  this.enemyProjectiles.push({
                    x: e.x + dirSign * 26,
                    y: e.y - 34,
                    vx: dirSign * 520,
                    vy: 0,
                    damage: Math.round(e.damage * 0.85),
                    color: e.glowColor,
                    life: 1.65,
                    radius: 10,
                  });
                }
              } else if (style === 'abyss_hellfire' || style === 'greatsword_quake') {
                for (let bi = -2; bi <= 2; bi++) {
                  if (bi === 0) continue;
                  this.enemyProjectiles.push({
                    x: e.x + bi * 22,
                    y: e.y - 26,
                    vx: bi * 180,
                    vy: -180,
                    damage: Math.round(e.damage * 0.82),
                    color: e.glowColor,
                    life: 1.5,
                    radius: 9,
                  });
                }
              }
            }

            for (const p of this.players) {
              if (!p.downed && Math.hypot(p.x - e.x, p.y - e.y) < 160) {
                this.damagePlayer(p, e.damage * 1.25, e, dirToPlayer * 420);
              }
            }
          } else {
            e.vx = e.facing * (atk === 'heavy' ? 190 : 140);
            e.action = atk === 'heavy' ? 'heavy' : 'light1';
            e.actionTimer = 0;
            e.actionDuration = atk === 'heavy' ? 0.42 : 0.3;
            e.attackCooldown = (atk === 'heavy' ? 1.4 : 0.95) / tempoMult;
            this.audio.playWhoosh(atk === 'heavy' ? 0.75 : 1.1, 0.22);
          }
        }

        this.applyPhysics(e, dt, false);
        continue;
      }

      if (
        (e.action === 'light1' || e.action === 'light2' || e.action === 'heavy') &&
        e.actionTimer < e.actionDuration
      ) {
        e.actionTimer += dt;
        const activeWindow = e.actionTimer > 0.04 && e.actionTimer < e.actionDuration * 0.7;
        if (activeWindow && !e.didHitPlayerThisSwing) {
          const reachX = e.action === 'heavy' ? 92 * e.scale : 74 * e.scale;
          const reachY = 66 * e.scale;
          for (const p of this.players) {
            if (p.downed) continue;
            if (Math.abs(p.x - (e.x + e.facing * 32)) <= reachX && Math.abs(p.y - e.y) <= reachY) {
              e.didHitPlayerThisSwing = true;
              this.damagePlayer(
                p,
                e.action === 'heavy' ? Math.round(e.damage * 1.3) : e.damage,
                e,
                e.facing * (e.action === 'heavy' ? 420 : 240),
              );
              break;
            }
          }
        }
        if (e.actionTimer >= e.actionDuration) {
          e.action = 'idle';
        }
        e.vx *= Math.pow(0.05, dt);
        this.applyPhysics(e, dt, false);
        continue;
      }

      e.facing = dirToPlayer;
      if (e.archetype === 'striker') {
        if (absDx < 150) {
          e.vx += (-dirToPlayer * e.speed * 0.9 - e.vx) * Math.min(1, dt * 10);
        } else if (absDx > 360) {
          e.vx += (dirToPlayer * e.speed - e.vx) * Math.min(1, dt * 10);
        } else {
          e.vx *= Math.pow(0.02, dt);
          if (e.attackCooldown <= 0 && Math.abs(dy) < 90) {
            e.pendingAttack = Math.random() < 0.65 ? 'bolt' : 'lunge';
            e.windupDuration = 0.42 / tempoMult;
            e.windupTimer = e.windupDuration;
          }
        }
      } else {
        const engageRange =
          e.archetype === 'boss'
            ? 114
            : e.archetype === 'dread_knight'
              ? 94
              : e.archetype === 'brute'
                ? 88
                : e.archetype === 'gargoyle'
                  ? 84
                  : 68;
        if (absDx > engageRange) {
          e.vx += (dirToPlayer * e.speed - e.vx) * Math.min(1, dt * 10);
          if (dy < -95 && e.grounded && Math.random() < dt * 2.4) {
            e.vy = -660;
            e.grounded = false;
          }
        } else {
          e.vx *= Math.pow(0.02, dt);
          if (e.attackCooldown <= 0 && Math.abs(dy) < 75) {
            if (e.archetype === 'boss') {
              e.pendingAttack = Math.random() < 0.42 ? 'bossSlam' : 'heavy';
              e.windupDuration = (this.mode === 'dark_souls' ? 0.58 : 0.44) / tempoMult;
              e.windupTimer = e.windupDuration;
            } else if (e.archetype === 'dread_knight' || e.archetype === 'brute') {
              e.pendingAttack = 'heavy';
              e.windupDuration = (e.archetype === 'dread_knight' ? 0.64 : 0.52) / tempoMult;
              e.windupTimer = e.windupDuration;
            } else if (e.archetype === 'gargoyle') {
              e.pendingAttack = Math.random() < 0.4 ? 'lunge' : 'melee';
              e.windupDuration = 0.54 / tempoMult;
              e.windupTimer = e.windupDuration;
            } else if (e.archetype === 'hollow') {
              e.pendingAttack = 'melee';
              e.windupDuration = 0.56 / tempoMult;
              e.windupTimer = e.windupDuration;
            } else {
              e.pendingAttack = 'melee';
              e.windupDuration = 0.34 / tempoMult;
              e.windupTimer = e.windupDuration;
            }
          }
        }
      }

      this.applyPhysics(e, dt, false);

      if (!e.grounded) {
        e.action = e.vy < 0 ? 'jump' : 'fall';
      } else if (Math.abs(e.vx) > 35) {
        e.action = 'run';
        e.runPhase += dt * (Math.abs(e.vx) / 36);
      } else {
        e.action = 'idle';
      }
    }
  }

  private damagePlayer(
    p: PlayerEntity,
    rawDamage: number,
    attacker: EnemyEntity | null,
    knockbackX: number,
  ): void {
    if (p.invulnTimer > 0 || p.downed || this.gameState !== 'PLAYING') return;

    // Perfect Parry
    if (p.parryWindowTimer > 0) {
      p.parryWindowTimer = 0;
      p.parryFlashTimer = 0.38;
      p.invulnTimer = 0.34;
      p.energy = Math.min(p.maxEnergy, p.energy + 35);
      this.score += 250;
      this.hitstopTimer = 0.085;
      if (this.mode === 'dark_souls') {
        this.audio.playSoulsParry();
      } else {
        this.audio.playParry();
      }
      this.emitRing(p.x + p.facing * 20, p.y - 36, 0xfbbf24, 105);
      this.emitSparks(p.x + p.facing * 20, p.y - 36, 0xfef08a, 18, 360);
      this.spawnFloatingText(
        p.x,
        p.y - 84,
        this.mode === 'dark_souls' ? 'PARRY! RIPOSTE!' : 'PARRY!',
        0xfbbf24,
        32,
      );

      if (attacker) {
        if (this.mode === 'dark_souls') {
          attacker.staggerTimer = 2.6;
          attacker.action = 'staggered';
        } else {
          attacker.hitstunTimer = 1.1;
          attacker.action = 'hitstun';
        }
        attacker.windupTimer = 0;
        attacker.pendingAttack = null;
        attacker.vx = -p.facing * 220;
      }
      this.fireTriggers(p, 'onParry', p.x, p.y - 34);
      return;
    }

    // Evasion Dodge Roll
    if (Math.random() < p.stats.getDodgeChance()) {
      p.invulnTimer = 0.28;
      this.audio.playWhoosh(1.6, 0.2);
      this.spawnFloatingText(p.x, p.y - 78, 'DODGE!', 0x38bdf8, 24);
      return;
    }

    const blocked = p.blockHeld;
    const dr = p.stats.getDamageReduction();
    let dmg = rawDamage * (1 - dr);
    if (blocked) dmg *= this.mode === 'dark_souls' ? 0.15 : 0.25;
    dmg = Math.max(1, Math.round(dmg));

    p.timeSinceDamage = 0;

    // Thorns reflection onto melee attacker
    const thorns = Math.round(p.stats.getStat('thorns'));
    if (thorns > 0 && attacker && !this.isEnemyShielded(attacker, attacker.x, attacker.y - 34)) {
      attacker.hp -= thorns;
      attacker.flashWhiteTimer = 0.08;
      this.spawnFloatingText(attacker.x, attacker.y - 68, `${thorns}`, 0xfbbf24, 20);
      if (attacker.hp <= 0) {
        this.killEnemy(p, attacker, -p.facing * 220, -140);
      }
    }

    // Shield absorbs first!
    let remainingDmg = dmg;
    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, remainingDmg);
      p.shield -= absorbed;
      remainingDmg -= absorbed;
    }

    p.hp = Math.max(0, p.hp - remainingDmg);
    p.flashWhiteTimer = 0.1;

    if (blocked) {
      this.audio.playBlock();
      p.vx = knockbackX * 0.45;
      p.energy = Math.min(p.maxEnergy, p.energy + 10);
      if (this.mode === 'dark_souls') {
        const stamLoss = Math.max(8, Math.round(rawDamage * 0.55));
        p.stamina = Math.max(0, p.stamina - stamLoss);
        p.staminaRegenDelay = 0.48;
        if (p.stamina <= 0) {
          p.blockHeld = false;
          p.hitstunTimer = 0.36;
          this.spawnFloatingText(p.x, p.y - 84, 'GUARD BROKEN!', 0xef4444, 24);
        }
      }
      this.emitSparks(p.x + p.facing * 18, p.y - 34, p.colorOption.neonHex, 8, 210);
      this.spawnFloatingText(p.x, p.y - 76, `BLOCK -${dmg}`, p.colorOption.softHex, 22);
    } else {
      this.audio.playImpact(false, false);
      p.invulnTimer = 0.32;
      p.hitstunTimer = 0.18;
      p.vx = knockbackX;
      p.vy = -160;
      p.grounded = false;
      this.combo = 0;
      this.comboTimer = 0;
      this.addCameraShake(knockbackX > 0 ? 8 : -8, 6);
      this.emitInk(p.x, p.y - 34, 0xef4444, 9);
      this.spawnFloatingText(p.x, p.y - 76, `-${dmg}`, 0xef4444, 26);
      this.fireTriggers(p, 'onTakeDamage', p.x, p.y - 34);
    }

    if (p.hp <= 0) {
      if (this.players.length > 1) {
        const standingAlly = this.players.find(
          (other) => other.id !== p.id && !other.downed && other.hp > 0,
        );
        if (standingAlly) {
          p.downed = true;
          p.bleedoutTimer = 12;
          p.reviveProgress = 0;
          p.action = 'downed';
          this.spawnFloatingText(p.x, p.y - 72, `P${p.slot} DOWNED!`, 0xf43f5e, 28);
          return;
        }
      }
      this.triggerGameOver(false);
    }
  }

  private triggerGameOver(victory = false): void {
    this.gameState = 'GAME_OVER';
    this.darkSoulsVictory = victory;
    this.bossMusicOverrideActive = false;
    this.audio.setBossThemeOverride(null);
    if (!victory) {
      for (const p of this.players) {
        if (this.mode === 'south_park') {
          this.emitSparks(p.x, p.y - 36, 0xffffff, 18, 240);
        } else {
          this.ragdolls.push(new VerletRagdoll(p.rig, p.vx, -240, p.colorOption.neonHex, 3.4, 1));
          this.emitInk(p.x, p.y - 36, p.colorOption.neonHex, 14);
        }
      }
      if (this.mode === 'south_park' && this.southParkBoy === 'kenny') {
        this.audio.playKennyMuffle();
        this.spawnFloatingText(
          ARENA_WIDTH * 0.5,
          ARENA_HEIGHT * 0.35,
          'OH MY GOD, THEY KILLED KENNY!',
          0xf97316,
          34,
        );
      } else {
        this.audio.playImpact(true, false);
      }
    }

    recordDailyCombatStats({
      maxCombo: this.maxCombo,
      score: this.score,
      mode: this.mode,
      waveOrStage: this.waveNumber,
    });

    const p1 = this.players[0];
    const baseSummary = {
      mode: this.mode,
      difficulty: this.difficulty,
      victory,
      playerCount: this.players.length,
      kills: this.kills,
      score: this.score,
      maxCombo: this.maxCombo,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      waveOrStage: this.waveNumber,
      stageTitle: this.stage.title,
      finalDamage: Math.round(p1.stats.getStat('damage')),
      finalMaxHp: Math.round(p1.stats.getStat('maxHp')),
      finalArmorPct: Math.round(p1.stats.getDamageReduction() * 100),
      finalLevel: this.level,
      transformTier: p1.transformTier,
      soulsCollected: this.soulsCollected,
      flasksUsed: this.flasksUsed,
      southParkBoy: this.mode === 'south_park' ? this.southParkBoy : undefined,
    };

    const { isNewBestScore, isNewBestProgress } = commitRunRecords(baseSummary);
    this.callbacks.onStateChange('GAME_OVER');
    this.pushHudSnapshot();
    this.callbacks.onGameOver({
      ...baseSummary,
      isNewBestScore,
      isNewBestProgress,
    });
  }

  private updateEnemyProjectiles(dt: number): void {
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const proj = this.enemyProjectiles[i];
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.life -= dt;

      if (proj.life <= 0 || proj.x < 0 || proj.x > ARENA_WIDTH) {
        this.enemyProjectiles.splice(i, 1);
        continue;
      }

      for (const p of this.players) {
        if (p.downed) continue;
        if (Math.abs(proj.x - p.x) < 22 && Math.abs(proj.y - (p.y - 34)) < 34) {
          this.damagePlayer(p, proj.damage, null, proj.vx > 0 ? 220 : -220);
          this.emitSparks(proj.x, proj.y, proj.color, 8, 180);
          this.enemyProjectiles.splice(i, 1);
          break;
        }
      }
    }
  }

  private updatePlayerProjectiles(dt: number): void {
    for (let i = this.playerProjectiles.length - 1; i >= 0; i--) {
      const proj = this.playerProjectiles[i];
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.life -= dt;

      // Ricochet off walls & floor
      let bounced = false;
      if (proj.x < 24 || proj.x > ARENA_WIDTH - 24) {
        if (proj.bouncesLeft > 0) {
          proj.vx = -proj.vx;
          proj.x = Math.max(24, Math.min(ARENA_WIDTH - 24, proj.x));
          proj.bouncesLeft -= 1;
          proj.hitIds.clear();
          bounced = true;
        }
      }
      if (proj.y > this.stage.floorY - 12 || proj.y < 30) {
        if (proj.bouncesLeft > 0) {
          proj.vy = -proj.vy;
          proj.y = Math.max(30, Math.min(this.stage.floorY - 12, proj.y));
          proj.bouncesLeft -= 1;
          proj.hitIds.clear();
          bounced = true;
        }
      }

      if (proj.life <= 0 || (!bounced && (proj.x < 0 || proj.x > ARENA_WIDTH || proj.y > this.stage.floorY + 20))) {
        this.playerProjectiles.splice(i, 1);
        continue;
      }

      const owner = this.players.find((pl) => pl.slot === proj.ownerSlot) ?? this.players[0];

      if (this.mode === 'pvp') {
        for (const opp of this.players) {
          if (
            opp.slot === proj.ownerSlot ||
            opp.pvpEliminated ||
            opp.hp <= 0 ||
            proj.hitIds.has(opp.id)
          ) {
            continue;
          }
          if (Math.hypot(opp.x - proj.x, (opp.y - 34) - proj.y) < proj.radius + 22) {
            proj.hitIds.add(opp.id);
            this.applyHitToPvpPlayer(owner, opp, PLAYER_MOVES.light2);
            this.emitSparks(proj.x, proj.y, proj.color, 8, 220);
            if (!proj.pierceAll && proj.isRanged) {
              this.playerProjectiles.splice(i, 1);
              break;
            }
          }
        }
      } else {
        let consumed = false;
        for (const e of [...this.enemies]) {
          if (e.hp <= 0 || proj.hitIds.has(e.id)) continue;
          if (Math.hypot(e.x - proj.x, (e.y - 34 * e.scale) - proj.y) < proj.radius + 24 * e.scale) {
            proj.hitIds.add(e.id);
            if (this.isEnemyShielded(e, proj.x, proj.y)) {
              if (!proj.pierceAll && proj.isRanged) {
                consumed = true;
                break;
              }
              continue;
            }
            const critRoll = Math.random() < owner.stats.getStat('critChance');
            const critMult = critRoll ? owner.stats.getStat('critDamage') : 1;
            const dealt = Math.max(1, Math.round(proj.damage * critMult));
            e.hp -= dealt;
            e.flashWhiteTimer = 0.08;
            e.lastAttackerSlot = owner.slot;
            const dir = proj.vx >= 0 ? 1 : -1;
            e.vx = dir * proj.knockbackX * (e.archetype === 'boss' ? 0.25 : 0.7);
            if (e.poise === 0) {
              e.hitstunTimer = Math.max(e.hitstunTimer, 0.14);
            }

            // Burn DoT from Tracer Ignition or Thermal Flamethrower
            const burnPow = owner.stats.getStat('burnPower');
            if ((burnPow > 0 && proj.isRanged) || proj.burnOnHit) {
              e.burnTimer = 3.0;
              e.burnDps = Math.max(e.burnDps, burnPow, proj.burnOnHit ? Math.max(10, dealt * 0.85) : 0);
            }

            owner.energy = Math.min(owner.maxEnergy, owner.energy + (proj.isRanged ? 2.5 : 5));
            this.combo += 1;
            this.comboTimer = this.maxComboDuration;
            this.maxCombo = Math.max(this.maxCombo, this.combo);
            this.scoreMultiplier = Math.max(this.scoreMultiplier, 1 + Math.floor(this.combo / 10) * 0.25);
            this.score += Math.round(dealt * (1 + this.combo * 0.06) * this.scoreMultiplier);
            this.checkComboStreakReward(owner);

            this.emitSparks(proj.x, proj.y, proj.pierceAll ? 0xfacc15 : proj.color, proj.pierceAll ? 10 : 6, 210);
            this.spawnFloatingText(
              e.x,
              e.y - 68 * e.scale,
              proj.pierceAll ? `${dealt}>>` : critRoll ? `${dealt}!` : `${dealt}`,
              critRoll ? 0xfbbf24 : proj.color,
              critRoll ? 26 : 21,
            );

            // Plasma Cannon AoE blast on impact
            if (proj.splashRadius && proj.splashRadius > 0) {
              const splashDmg = Math.max(3, Math.round(dealt * 0.65));
              this.emitRing(proj.x, proj.y, proj.color, proj.splashRadius);
              this.emitSparks(proj.x, proj.y, 0xe879f9, 12, 270);
              for (const near of [...this.enemies]) {
                if (near.id === e.id || near.hp <= 0) continue;
                if (Math.hypot(near.x - proj.x, (near.y - 34 * near.scale) - proj.y) <= proj.splashRadius) {
                  if (this.isEnemyShielded(near, near.x, near.y - 34 * near.scale)) continue;
                  near.hp -= splashDmg;
                  near.flashWhiteTimer = 0.07;
                  this.spawnFloatingText(near.x, near.y - 64 * near.scale, `${splashDmg}`, 0xe879f9, 20);
                  if (near.hp <= 0) {
                    this.killEnemy(owner, near, (near.x >= proj.x ? 1 : -1) * 200, -140);
                  }
                }
              }
            }

            // Arc Particle Laser chain lightning on impact
            if (proj.chainZap) {
              const chainDmg = Math.max(3, Math.round(dealt * 0.55));
              const chained = new Set<number>([e.id]);
              let cx = e.x;
              let cy = e.y - 34 * e.scale;
              for (let c = 0; c < 2; c++) {
                let best: EnemyEntity | null = null;
                let bestD = 220;
                for (const cand of this.enemies) {
                  if (cand.hp <= 0 || chained.has(cand.id)) continue;
                  const d = Math.hypot(cand.x - cx, (cand.y - 34 * cand.scale) - cy);
                  if (d < bestD) {
                    bestD = d;
                    best = cand;
                  }
                }
                if (!best) break;
                chained.add(best.id);
                const bx = best.x;
                const by = best.y - 34 * best.scale;
                this.emitLightningBolt(cx, cy, bx, by, 0xfef08a);
                if (!this.isEnemyShielded(best, bx, by)) {
                  best.hp -= chainDmg;
                  best.flashWhiteTimer = 0.07;
                  this.spawnFloatingText(bx, by - 32, `${chainDmg}`, 0xfef08a, 19);
                  if (best.hp <= 0) {
                    this.killEnemy(owner, best, (bx >= cx ? 1 : -1) * 160, -120);
                  }
                }
                cx = bx;
                cy = by;
              }
            }

            if (e.hp <= 0) {
              this.killEnemy(owner, e, dir * 240, -150);
            }
            if (!proj.pierceAll && proj.isRanged) {
              consumed = true;
              break;
            }
          }
        }
        if (consumed) {
          this.playerProjectiles.splice(i, 1);
        }
      }
    }
  }

  private updateHazards(dt: number): void {
    if (this.stage.hazards.length === 0) return;

    for (const h of this.stage.hazards) {
      const cycle = this.hazardPhase % h.interval;
      const active = cycle > h.interval - 0.9;
      if (!active) continue;
      for (const p of this.players) {
        if (
          !p.downed &&
          !p.pvpEliminated &&
          p.hp > 0 &&
          p.grounded &&
          p.invulnTimer <= 0 &&
          p.x >= h.x &&
          p.x <= h.x + h.w &&
          Math.abs(p.y - h.y) < 12
        ) {
          this.damagePlayer(p, h.damage, null, (Math.random() < 0.5 ? -1 : 1) * 200);
          p.vy = -340;
          p.grounded = false;
        }
      }
    }
  }

  private updatePickups(dt: number): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.age += dt;
      pk.life -= dt;
      if (pk.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }

      pk.vy += 980 * dt;
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      pk.vx *= Math.pow(0.15, dt);

      if (pk.y >= this.stage.floorY - 14) {
        pk.y = this.stage.floorY - 14;
        if (Math.abs(pk.vy) > 60) {
          pk.vy = -pk.vy * 0.42;
        } else {
          pk.vy = 0;
        }
      }

      const target = this.getNearestActivePlayer(pk.x, pk.y);
      if (!target) continue;

      const magnetRange = target.stats.getStat('pickupRange');
      const dx = target.x - pk.x;
      const dy = (target.y - 30) - pk.y;
      const dist = Math.hypot(dx, dy);
      if (dist < magnetRange) {
        const pull = (1 - dist / magnetRange) * 740;
        pk.x += (dx / Math.max(1, dist)) * pull * dt;
        pk.y += (dy / Math.max(1, dist)) * pull * dt;
      }

      if (dist < 34) {
        this.applyPickup(target, pk);
        this.pickups.splice(i, 1);
      }
    }
  }

  private applyPickup(p: PlayerEntity, pk: Pickup): void {
    if (pk.type === 'xp') {
      const xpGain = p.stats.getStat('xpGain');
      const gained = Math.max(1, Math.round((pk.value || 15) * xpGain));
      this.xp += gained;
      this.audio.playPickup('xp');
      this.emitSparks(pk.x, pk.y, 0x38bdf8, 6, 150);

      if (this.xp >= this.xpToNext) {
        this.triggerLevelUpDraft();
      }
      return;
    }

    this.audio.playPickup(pk.type);

    let label = '';
    let color = 0x10b981;
    const maxHp = p.stats.getStat('maxHp');

    if (pk.type === 'heal') {
      const heal = Math.round(maxHp * 0.28);
      p.hp = Math.min(maxHp, p.hp + heal);
      label = `+${heal} HP`;
      color = 0x10b981;
    } else if (pk.type === 'maxhp') {
      const perk = PERK_DATABASE.find((d) => d.id === 'drop_maxhp_core');
      if (perk) p.stats.addModifiers(perk.modifiers, 'common');
      p.hp = Math.min(p.stats.getStat('maxHp'), p.hp + 15);
      label = '+15 MAX HP';
      color = 0xf43f5e;
    } else if (pk.type === 'dmg') {
      const perk = PERK_DATABASE.find((d) => d.id === 'drop_power_shard');
      if (perk) p.stats.addModifiers(perk.modifiers, 'common');
      label = '+3 DMG';
      color = 0xf59e0b;
    } else if (pk.type === 'armor') {
      const perk = PERK_DATABASE.find((d) => d.id === 'drop_shield_plating');
      if (perk) p.stats.addModifiers(perk.modifiers, 'common');
      label = '+ARMOR';
      color = 0x38bdf8;
    }

    this.score += 75;
    p.lastPickupLabel = label;
    p.lastPickupTimer = 2.0;

    this.emitRing(pk.x, pk.y, color, 46);
    this.emitSparks(pk.x, pk.y, color, 10, 200);
    this.spawnFloatingText(p.x, p.y - 84, label, color, 26);
    this.evaluatePlayerTransformations(p);
    if (this.mode !== 'dark_souls') {
      this.checkStatAndKillMilestones(p);
    }
  }

  private triggerLevelUpDraft(): void {
    this.xp -= this.xpToNext;
    this.level += 1;
    this.xpToNext = Math.round(this.xpToNext * 1.32 + 24);
    this.audio.playLevelUp();
    this.audio.playWaveTransition(false);
    this.score += this.level * 250;
    this.drawStaticArena();
    for (const p of this.players) {
      this.evaluatePlayerTransformations(p);
    }

    this.draftQueue = [];
    for (const p of this.players) {
      const options = rollDraftChoices(p.ownedPerks, p.stats.getStat('luck'), 3);
      if (options.length > 0) {
        this.draftQueue.push({
          playerSlot: p.slot,
          playerColorHex: p.colorOption.hex,
          playerColorName: p.colorOption.name,
          level: this.level,
          options,
        });
      }
    }

    if (this.draftQueue.length > 0) {
      this.gameState = 'DRAFT_PICK';
      this.keysDown.clear();
      for (const p of this.players) p.blockHeld = false;
      this.callbacks.onStateChange('DRAFT_PICK');
      this.pushHudSnapshot();
    }
  }

  private applyPhysics(
    ent: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      grounded: boolean;
      jumpsLeft?: number;
      dropThroughTimer?: number;
      stats?: StatsManager;
    },
    dt: number,
    downHeld: boolean,
    gravityMult = 1,
  ): void {
    const prevY = ent.y;
    const gravity = 1750 * gravityMult;
    ent.vy += gravity * dt;
    ent.x += ent.vx * dt;
    ent.y += ent.vy * dt;

    if (ent.x < 30) {
      ent.x = 30;
      if (ent.vx < 0) ent.vx = 0;
    } else if (ent.x > ARENA_WIDTH - 30) {
      ent.x = ARENA_WIDTH - 30;
      if (ent.vx > 0) ent.vx = 0;
    }

    let landed = false;
    const skipDrop = (ent.dropThroughTimer ?? 0) > 0 || (downHeld && ent.vy >= 0 && ent.jumpsLeft !== undefined);
    if (!skipDrop && ent.vy >= 0) {
      for (const plat of this.stage.platforms) {
        if (
          ent.x >= plat.x - 10 &&
          ent.x <= plat.x + plat.w + 10 &&
          prevY <= plat.y + 4 &&
          ent.y >= plat.y
        ) {
          ent.y = plat.y;
          ent.vy = 0;
          landed = true;
          break;
        }
      }
    }

    if (ent.y >= this.stage.floorY) {
      ent.y = this.stage.floorY;
      ent.vy = 0;
      landed = true;
    }

    ent.grounded = landed;
    if (landed && ent.jumpsLeft !== undefined) {
      const extra = ent.stats ? Math.floor(ent.stats.getStat('extraJumps')) : 1;
      ent.jumpsLeft = 1 + extra;
    }
  }

  private updateRagdolls(dt: number): void {
    for (let i = this.ragdolls.length - 1; i >= 0; i--) {
      const alive = this.ragdolls[i].update(dt, this.stage.floorY, ARENA_WIDTH);
      if (!alive) this.ragdolls.splice(i, 1);
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'ink' && pt.y > this.stage.floorY) {
        pt.y = this.stage.floorY;
        pt.vx *= 0.4;
        pt.vy = 0;
      }
    }
  }

  private updateColorRain(dt: number): void {
    if (this.colorRainParticles.length === 0) return;
    const vh = this.app?.screen.height ?? window.innerHeight;
    for (let i = this.colorRainParticles.length - 1; i >= 0; i--) {
      const pt = this.colorRainParticles[i];
      pt.life -= dt;
      if (pt.life <= 0 || pt.y > vh + 50) {
        this.colorRainParticles.splice(i, 1);
        continue;
      }
      if (pt.kind === 'burst') {
        pt.vx *= Math.pow(0.24, dt);
        pt.vy += 420 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      } else {
        pt.x += (pt.vx + Math.sin(this.worldTime * 4.5 + pt.flutterPhase) * 38) * dt;
        pt.y += pt.vy * dt;
      }
      pt.rot += pt.vRot * dt;
    }
  }

  private syncMmtmLayer(): void {
    if (!this.app) return;
    const showMmtm =
      !this.reducedFlashing &&
      this.mode !== 'south_park' &&
      !this.stage.isSouthPark &&
      this.mmtmEnabled &&
      Boolean(this.mmtmCanvas) &&
      Boolean(this.mmtmTexture);
    this.mmtmSprite.visible = showMmtm;
    if (!showMmtm || !this.mmtmCanvas || !this.mmtmTexture) return;

    const cw = Math.max(1, this.mmtmCanvas.width);
    const ch = Math.max(1, this.mmtmCanvas.height);
    const src = this.mmtmTexture.source;
    if (src.pixelWidth !== cw || src.pixelHeight !== ch) {
      src.resize(cw, ch, 1);
      this.mmtmTexture.update();
    }
    src.update();

    const vw = this.app.screen.width;
    const vh = this.app.screen.height;
    const groundScreenY = Math.max(
      1,
      Math.min(vh, this.worldContainer.y + this.stage.floorY * this.worldContainer.scale.y),
    );
    const texW = Math.max(1, this.mmtmTexture.orig.width);
    const texH = Math.max(1, this.mmtmTexture.orig.height);

    this.mmtmSprite.position.set(0, 0);
    this.mmtmSprite.scale.set(vw / texW, groundScreenY / texH);
    const modeScale = this.mmtmMode === 'theater' ? 0.65 : 0.72;
    this.mmtmSprite.alpha = Math.max(0.28, Math.min(0.78, this.mmtmOverlayOpacity * modeScale));
    this.mmtmSprite.filters = [];
  }

  private renderColorRainOverlay(): void {
    const g = this.foregroundRainGraphics;
    g.clear();
    if (this.reducedFlashing) return;
    const isSp = this.mode === 'south_park' || this.stage.isSouthPark;

    if (!isSp) {
      for (const pt of this.ambientParticles) {
        const t = pt.life / pt.maxLife;
        const fade = Math.min(1, t * 2.6) * Math.min(1, (1 - t) * 5 + 0.15);
        const shiftCol = hsvToHex(pt.hueOffset + this.worldTime * 0.18, 0.92, 1);
        g.circle(pt.x, pt.y, pt.size * 2.6).fill({ color: shiftCol, alpha: fade * 0.36 });
        g.moveTo(pt.x, pt.y).lineTo(pt.x - pt.vx * 0.045, pt.y - pt.vy * 0.045);
        g.stroke({ width: pt.size, color: shiftCol, alpha: fade * 0.88, cap: 'round' });
      }
    }
    if (this.colorRainParticles.length === 0) return;
    for (const pt of this.colorRainParticles) {
      const alpha = Math.min(1, pt.life / Math.max(0.25, pt.maxLife * 0.35));
      if (isSp) {
        // White 6-point snowflake flurry
        const r = Math.max(2.6, pt.w * 0.7);
        for (let k = 0; k < 3; k++) {
          const ang = pt.rot + (k * Math.PI) / 3;
          const dx = Math.cos(ang) * r;
          const dy = Math.sin(ang) * r;
          g.moveTo(pt.x - dx, pt.y - dy).lineTo(pt.x + dx, pt.y + dy);
        }
        g.stroke({ width: 1.5, color: 0xffffff, alpha: alpha * 0.9, cap: 'round' });
      } else {
        const cos = Math.cos(pt.rot);
        const sin = Math.sin(pt.rot);
        const hw = pt.w * 0.5;
        const hh = pt.h * 0.5;
        g.poly([
          pt.x + (-hw * cos - -hh * sin),
          pt.y + (-hw * sin + -hh * cos),
          pt.x + (hw * cos - -hh * sin),
          pt.y + (hw * sin + -hh * cos),
          pt.x + (hw * cos - hh * sin),
          pt.y + (hw * sin + hh * cos),
          pt.x + (-hw * cos - hh * sin),
          pt.y + (-hw * sin + hh * cos),
        ]).fill({ color: pt.color, alpha: alpha * 0.92 });
      }
    }
  }

  private updateLightningBolts(dt: number): void {
    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      this.lightningBolts[i].life -= dt;
      if (this.lightningBolts[i].life <= 0) {
        this.lightningBolts.splice(i, 1);
      }
    }
  }

  private updateAfterimages(dt: number): void {
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) {
        this.afterimages.splice(i, 1);
      }
    }
  }

  private updateFloatingLabels(dt: number): void {
    for (const fl of this.floatingLabels) {
      if (!fl.active) continue;
      fl.life -= dt;
      if (fl.life <= 0) {
        fl.active = false;
        fl.node.visible = false;
        continue;
      }
      fl.x += fl.vx * dt;
      fl.y += fl.vy * dt;
      fl.vy *= Math.pow(0.18, dt);
      fl.node.x = fl.x;
      fl.node.y = fl.y;
      fl.node.alpha = Math.min(1, fl.life / (fl.maxLife * 0.45));
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: number, size = 26): void {
    const slot = this.floatingLabels.find((f) => !f.active);
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = (Math.random() - 0.5) * 28;
    slot.vy = -85;
    slot.life = 0.78;
    slot.maxLife = 0.78;
    slot.node.text = text;
    slot.node.style.fill = color;
    slot.node.style.fontSize = size;
    slot.node.x = x;
    slot.node.y = y;
    slot.node.alpha = 1;
    slot.node.visible = true;
  }

  private emitSparks(x: number, y: number, color: number, count: number, speed: number): void {
    const isSp = this.mode === 'south_park' || this.stage.isSouthPark;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8) * (isSp ? 0.65 : 1);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: isSp ? 2.2 + Math.random() * 2.2 : 2 + Math.random() * 2.5,
        color: isSp ? 0xffffff : color,
        life: isSp ? 0.3 + Math.random() * 0.25 : 0.22 + Math.random() * 0.24,
        maxLife: isSp ? 0.55 : 0.46,
        gravity: isSp ? 160 : 520,
        kind: 'spark',
      });
    }
  }

  private emitInk(x: number, y: number, color: number, count: number): void {
    const isSp = this.mode === 'south_park' || this.stage.isSouthPark;
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8;
      const spd = (120 + Math.random() * 260) * (isSp ? 0.7 : 1);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: isSp ? 2.4 + Math.random() * 2.8 : 3 + Math.random() * 4,
        color: isSp ? 0xffffff : color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        gravity: isSp ? 240 : 980,
        kind: 'ink',
      });
    }
  }

  private emitDust(x: number, y: number, dir: number): void {
    const isSp = this.mode === 'south_park' || this.stage.isSouthPark;
    for (let i = 0; i < 4; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y - 3,
        vx: dir * (35 + Math.random() * 70),
        vy: -20 - Math.random() * 45,
        size: 3 + Math.random() * 4,
        color: isSp ? 0xf8fafc : 0x94a3b8,
        life: 0.24 + Math.random() * 0.16,
        maxLife: 0.4,
        gravity: -40,
        kind: 'dust',
      });
    }
  }

  private emitRing(x: number, y: number, color: number, maxRadius: number): void {
    const isSp = this.mode === 'south_park' || this.stage.isSouthPark;
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 6,
      color: isSp ? 0xffffff : color,
      life: 0.28,
      maxLife: 0.28,
      gravity: 0,
      kind: 'ring',
      ringMaxRadius: maxRadius,
    });
  }

  private addCameraShake(dx: number, dy: number): void {
    this.shakeX += dx;
    this.shakeY += dy;
    this.shakeMag = Math.min(20, this.shakeMag + Math.hypot(dx, dy) * 0.65);
  }

  private updateCamera(dt: number): void {
    if (!this.app) return;
    const vw = this.app.screen.width;
    const vh = this.app.screen.height;
    const baseFit = Math.min(vw / ARENA_WIDTH, vh / ARENA_HEIGHT);

    let minX = ARENA_WIDTH * 0.5;
    let maxX = ARENA_WIDTH * 0.5;
    let avgY = this.stage.floorY;

    const trackedEntities = this.isOnlineMode
      ? [...this.onlinePlayers.values()].map((p) => ({ x: p.renderX, y: p.renderY }))
      : this.gameState === 'TITLE_MENU'
        ? this.players
        : this.players.filter((p) => !p.pvpEliminated && (p.hp > 0 || p.downed));

    if (trackedEntities.length > 0) {
      minX = Math.min(...trackedEntities.map((p) => p.x));
      maxX = Math.max(...trackedEntities.map((p) => p.x));
      avgY = trackedEntities.reduce((sum, p) => sum + p.y, 0) / trackedEntities.length;
    }

    const cutsceneTarget =
      this.transformCutsceneTimer > 0 && this.transformFocusPlayer
        ? this.transformFocusPlayer
        : this.bossIntroCutsceneTimer > 0 && this.bossFocusEnemy
          ? this.bossFocusEnemy
          : null;

    if (cutsceneTarget) {
      const targetZoom = 1.24;
      this.camZoom += (targetZoom - this.camZoom) * Math.min(1, dt * 8);
      const effectiveScale = baseFit * this.camZoom;
      const focusOffsetX = (ARENA_WIDTH * 0.5 - cutsceneTarget.x) * 0.36;
      const focusOffsetY = (this.stage.floorY - cutsceneTarget.y) * 0.18 + 30;
      this.camOffsetX += (focusOffsetX - this.camOffsetX) * Math.min(1, dt * 9);
      this.camOffsetY += (focusOffsetY - this.camOffsetY) * Math.min(1, dt * 9);

      this.shakeX *= Math.pow(0.001, dt);
      this.shakeY *= Math.pow(0.001, dt);
      this.shakeMag *= Math.pow(0.001, dt);
      const jx = (Math.random() - 0.5) * this.shakeMag;
      const jy = (Math.random() - 0.5) * this.shakeMag;

      this.worldContainer.scale.set(effectiveScale);
      this.worldContainer.x =
        (vw - ARENA_WIDTH * effectiveScale) * 0.5 + (this.camOffsetX + this.shakeX + jx) * effectiveScale;
      this.worldContainer.y =
        (vh - ARENA_HEIGHT * effectiveScale) * 0.5 + (this.camOffsetY + this.shakeY + jy) * effectiveScale;

      this.backdropContainer.scale.set(effectiveScale);
      this.backdropContainer.x = this.worldContainer.x;
      this.backdropContainer.y = this.worldContainer.y;
      return;
    }

    const midX = (minX + maxX) * 0.5;
    const spanX = maxX - minX;
    const minZoom = trackedEntities.length >= 3 ? 0.78 : 0.84;
    const targetZoom =
      trackedEntities.length > 1 && this.gameState !== 'TITLE_MENU'
        ? Math.max(minZoom, Math.min(1.06, 1.08 - (spanX / ARENA_WIDTH) * 0.28))
        : 1;
    this.camZoom += (targetZoom - this.camZoom) * Math.min(1, dt * 5);

    const effectiveScale = baseFit * this.camZoom;
    const targetOffsetX = (ARENA_WIDTH * 0.5 - midX) * (trackedEntities.length > 1 ? 0.14 : 0.06);
    const targetOffsetY = (this.stage.floorY - avgY) * 0.04;
    this.camOffsetX += (targetOffsetX - this.camOffsetX) * Math.min(1, dt * 6);
    this.camOffsetY += (targetOffsetY - this.camOffsetY) * Math.min(1, dt * 6);

    this.shakeX *= Math.pow(0.001, dt);
    this.shakeY *= Math.pow(0.001, dt);
    this.shakeMag *= Math.pow(0.001, dt);
    const jx = (Math.random() - 0.5) * this.shakeMag;
    const jy = (Math.random() - 0.5) * this.shakeMag;

    this.worldContainer.scale.set(effectiveScale);
    this.worldContainer.x =
      (vw - ARENA_WIDTH * effectiveScale) * 0.5 + (this.camOffsetX + this.shakeX + jx) * effectiveScale;
    this.worldContainer.y =
      (vh - ARENA_HEIGHT * effectiveScale) * 0.5 + (this.camOffsetY + this.shakeY + jy) * effectiveScale;

    this.backdropContainer.scale.set(effectiveScale);
    this.backdropContainer.x = this.worldContainer.x;
    this.backdropContainer.y = this.worldContainer.y;
  }

  private drawGraffitiBackdrop(bg: Graphics, pal: StageConfig['palette']): void {
    // Deterministic seeded PRNG per wave / stage / level so graffiti stays steady on the wall and changes on transitions
    let seed =
      ((this.stage.stageNumber * 73856093) ^
        (this.waveNumber * 19349663) ^
        (this.level * 83492791) ^
        ((this.stage.themeIndex + 1) * 2971215073)) >>>
      0;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const sprayPalette = [
      pal.accent,
      pal.hazardColor,
      pal.platformStroke,
      0x38bdf8,
      0xfacc15,
      0xf43f5e,
      0xa855f7,
      0x10b981,
    ];
    const floorY = this.stage.floorY;

    // 1. Wide spray-paint mist clouds + vertical paint drips (purely abstract)
    const cloudCount = 7;
    for (let i = 0; i < cloudCount; i++) {
      const cx = 130 + rand() * (ARENA_WIDTH - 260);
      const cy = 110 + rand() * (floorY - 210);
      const col = sprayPalette[Math.floor(rand() * sprayPalette.length)];
      const baseR = 48 + rand() * 78;

      bg.circle(cx, cy, baseR).fill({ color: col, alpha: 0.08 });
      bg.circle(cx + (rand() - 0.5) * 30, cy + (rand() - 0.5) * 24, baseR * 0.56).fill({
        color: col,
        alpha: 0.13,
      });

      // Spray satellite dots + paint drips
      for (let d = 0; d < 10; d++) {
        const ang = rand() * Math.PI * 2;
        const dist = baseR * (0.45 + rand() * 0.75);
        bg.circle(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, 2.2 + rand() * 4.5).fill({
          color: col,
          alpha: 0.24,
        });
      }
      const dripCount = 2 + Math.floor(rand() * 3);
      for (let dr = 0; dr < dripCount; dr++) {
        const dx = cx + (rand() - 0.5) * baseR * 0.9;
        const dy = cy + baseR * 0.3;
        const dLen = 30 + rand() * 85;
        bg.moveTo(dx, dy).lineTo(dx, Math.min(floorY - 12, dy + dLen));
        bg.stroke({ width: 2.5 + rand() * 2.5, color: col, alpha: 0.28, cap: 'round' });
      }
    }

    // 2. Geometric wildstyle stencil emblems (broken concentric targets, stars, diamonds — zero words)
    const motifCount = 4;
    for (let m = 0; m < motifCount; m++) {
      const mx = 190 + ((m + 0.35 + rand() * 0.4) / motifCount) * (ARENA_WIDTH - 380);
      const my = 150 + rand() * (floorY - 270);
      const sz = 42 + rand() * 52;
      const col = sprayPalette[(m + Math.floor(rand() * 3)) % sprayPalette.length];
      const kind = Math.floor(rand() * 4);

      if (kind === 0) {
        // Broken concentric target rings + crosshairs
        const startA = rand() * Math.PI;
        bg.beginPath().arc(mx, my, sz, startA, startA + Math.PI * 1.45);
        bg.stroke({ width: 6, color: col, alpha: 0.26, cap: 'round' });
        bg.beginPath().arc(mx, my, sz * 0.62, startA + 1.2, startA + 1.2 + Math.PI * 1.35);
        bg.stroke({ width: 3.5, color: 0xffffff, alpha: 0.2, cap: 'round' });
      } else if (kind === 1) {
        // Jagged wildstyle lightning / chevron ribbon
        const dir = rand() < 0.5 ? 1 : -1;
        bg.moveTo(mx - sz * dir, my + sz * 0.45)
          .lineTo(mx - sz * 0.15 * dir, my - sz * 0.5)
          .lineTo(mx + sz * 0.2 * dir, my + sz * 0.12)
          .lineTo(mx + sz * dir, my - sz * 0.48);
        bg.stroke({ width: 9, color: 0x05070c, alpha: 0.55, cap: 'round', join: 'round' });
        bg.moveTo(mx - sz * dir, my + sz * 0.45)
          .lineTo(mx - sz * 0.15 * dir, my - sz * 0.5)
          .lineTo(mx + sz * 0.2 * dir, my + sz * 0.12)
          .lineTo(mx + sz * dir, my - sz * 0.48);
        bg.stroke({ width: 4.5, color: col, alpha: 0.36, cap: 'round', join: 'round' });
      } else if (kind === 2) {
        // Abstract tilted 5-point crown / geometric polygon
        const pts: number[] = [];
        const sides = 5 + Math.floor(rand() * 3);
        const rot = rand() * Math.PI * 2;
        for (let k = 0; k < sides; k++) {
          const r = k % 2 === 0 ? sz : sz * 0.52;
          const a = rot + (k * Math.PI * 2) / sides;
          pts.push(mx + Math.cos(a) * r, my + Math.sin(a) * r);
        }
        bg.poly(pts).fill({ color: col, alpha: 0.12 });
        bg.poly(pts).stroke({ width: 3.5, color: col, alpha: 0.32 });
      } else {
        // Diagonal spray-hatch stripes + halftone corner dots
        for (let s = -2; s <= 2; s++) {
          const off = s * 16;
          bg.moveTo(mx - sz * 0.7 + off, my + sz * 0.55).lineTo(
            mx + sz * 0.2 + off,
            my - sz * 0.65,
          );
        }
        bg.stroke({ width: 5, color: col, alpha: 0.24, cap: 'round' });
      }
    }

    // 3. Sweeping abstract spray-arc swoosh across the back wall
    const swooshCol = sprayPalette[Math.floor(rand() * sprayPalette.length)];
    const yLeft = 170 + rand() * 210;
    const yMid = 120 + rand() * 260;
    const yRight = 180 + rand() * 220;
    bg.moveTo(90, yLeft).quadraticCurveTo(ARENA_WIDTH * 0.5, yMid, ARENA_WIDTH - 90, yRight);
    bg.stroke({ width: 10, color: swooshCol, alpha: 0.16, cap: 'round' });
    bg.moveTo(140, yLeft + 18).quadraticCurveTo(ARENA_WIDTH * 0.5, yMid + 22, ARENA_WIDTH - 140, yRight + 16);
    bg.stroke({ width: 3, color: 0xffffff, alpha: 0.15, cap: 'round' });
  }

  private drawDiabloBackdrop(bg: Graphics, pal: StageConfig['palette']): void {
    const floorY = this.stage.floorY;
    let seed = (this.stage.diabloSeed ?? (this.waveNumber * 2654435761)) >>> 0;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Gothic cathedral stone blocks
    for (let y = 80; y < floorY; y += 72) {
      bg.moveTo(0, y).lineTo(ARENA_WIDTH, y);
    }
    bg.stroke({ width: 1, color: pal.gridColor, alpha: 0.45 });

    // Pointed gothic arches between pillars
    const arches = [295, 680, 1065];
    for (const ax of arches) {
      bg.beginPath().arc(ax, 250, 115, Math.PI, 0).stroke({ width: 4, color: pal.gridColor, alpha: 0.52 });
      bg.beginPath().arc(ax, 250, 96, Math.PI, 0).stroke({ width: 2, color: pal.accent, alpha: 0.16 });
    }

    // Hanging iron chains
    for (let c = 0; c < 6; c++) {
      const cx = 180 + rand() * (ARENA_WIDTH - 360);
      const len = 110 + rand() * 190;
      for (let cy = 18; cy < len; cy += 16) {
        bg.ellipse(cx, cy, 4, 7).stroke({ width: 1.5, color: 0x475569, alpha: 0.55 });
      }
    }

    // Wall sconces
    const torchXs = [210, 480, 880, 1150];
    for (const tx of torchXs) {
      bg.rect(tx - 4, 240, 8, 28).fill({ color: 0x334155 });
      bg.poly([tx - 9, 240, tx + 9, 240, tx + 5, 250, tx - 5, 250]).fill({ color: 0x475569 });
    }

    // Bonfire hearth if Safe Bonfire floor
    if (this.stage.isBonfireFloor) {
      const bx = ARENA_WIDTH * 0.5;
      bg.ellipse(bx, floorY - 4, 34, 9).fill({ color: 0x292524 });
      bg.moveTo(bx, floorY - 6).lineTo(bx + 8, floorY - 62);
      bg.stroke({ width: 4, color: 0x94a3b8 });
      bg.moveTo(bx - 10, floorY - 46).lineTo(bx + 16, floorY - 50);
      bg.stroke({ width: 3.5, color: 0x64748b });
    }
  }

  private seedSnowParticles(): void {
    this.snowParticles = [];
    const count = this.reducedFlashing ? 28 : 74;
    for (let i = 0; i < count; i++) {
      this.snowParticles.push({
        x: Math.random() * ARENA_WIDTH,
        y: Math.random() * this.stage.floorY,
        vx: -18 - Math.random() * 24,
        vy: 38 + Math.random() * 58,
        r: 2 + Math.random() * 2.8,
        alpha: 0.45 + Math.random() * 0.48,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private updateSnowParticles(dt: number): void {
    if (this.snowParticles.length === 0) {
      this.seedSnowParticles();
    }
    const floorY = this.stage.floorY;
    for (const s of this.snowParticles) {
      s.x += (s.vx + Math.sin(this.worldTime * 1.9 + s.phase) * 20) * dt;
      s.y += s.vy * dt;
      if (s.y > floorY) {
        s.y = -12;
        s.x = Math.random() * (ARENA_WIDTH + 120);
      }
      if (s.x < -30) {
        s.x = ARENA_WIDTH + 20;
      }
    }
  }

  private seedDigitalRain(): void {
    this.digitalRainColumns = [];
    const cols = this.reducedFlashing ? 22 : 46;
    for (let i = 0; i < cols; i++) {
      this.digitalRainColumns.push({
        x: (i + 0.5) * (ARENA_WIDTH / cols) + (Math.random() - 0.5) * 14,
        y: Math.random() * this.stage.floorY,
        speed: 115 + Math.random() * 145,
        len: 42 + Math.random() * 78,
        alpha: 0.22 + Math.random() * 0.36,
      });
    }
  }

  private updateDigitalRain(dt: number): void {
    if (this.digitalRainColumns.length === 0) {
      this.seedDigitalRain();
    }
    const floorY = this.stage.floorY;
    for (const c of this.digitalRainColumns) {
      c.y += c.speed * dt;
      if (c.y - c.len > floorY) {
        c.y = -Math.random() * 90;
        c.speed = 115 + Math.random() * 145;
      }
    }
  }

  private drawSouthParkBackdrop(bg: Graphics, pal: StageConfig['palette']): void {
    const floorY = this.stage.floorY;
    const theme = this.stage.southParkThemeId ?? 'bus_stop';

    // Distant Rockies paper-cutout mountain range
    const farPeaks = [
      -120, floorY,
      110, 175,
      330, floorY,
      260, floorY,
      540, 130,
      810, floorY,
      710, floorY,
      980, 165,
      1260, floorY,
      1140, floorY,
      1380, 190,
      1540, floorY,
    ];
    bg.poly(farPeaks).fill({ color: pal.pillarColor });
    bg.poly(farPeaks).stroke({ width: 2, color: 0x0f172a, alpha: 0.45 });

    // Jagged snow caps
    const caps = [
      [110, 175, 58, 250, 92, 240, 114, 256, 138, 240, 165, 250],
      [540, 130, 472, 224, 512, 212, 540, 232, 574, 212, 608, 224],
      [980, 165, 922, 242, 954, 232, 982, 250, 1012, 234, 1042, 244],
    ];
    for (const c of caps) {
      bg.poly(c).fill({ color: 0xf8fafc, alpha: 0.92 });
    }

    // Construction-paper clouds
    const clouds = [
      { x: 240, y: 95, r: 28 },
      { x: 760, y: 80, r: 32 },
      { x: 1120, y: 108, r: 26 },
    ];
    for (const cl of clouds) {
      bg.circle(cl.x, cl.y, cl.r).fill({ color: 0xffffff, alpha: 0.85 });
      bg.circle(cl.x - cl.r * 0.75, cl.y + 6, cl.r * 0.72).fill({ color: 0xffffff, alpha: 0.85 });
      bg.circle(cl.x + cl.r * 0.78, cl.y + 6, cl.r * 0.68).fill({ color: 0xffffff, alpha: 0.85 });
    }

    // Stylized construction-paper pine trees along the horizon
    const treeXs = [130, 260, 410, 940, 1090, 1240];
    for (let i = 0; i < treeXs.length; i++) {
      const tx = treeXs[i];
      const h = 115 + (i % 3) * 26;
      bg.rect(tx - 6, floorY - 28, 12, 28).fill({ color: 0x78350f });
      bg.poly([tx, floorY - h, tx - 38, floorY - 22, tx + 38, floorY - 22]).fill({ color: 0x166534 });
      bg.poly([tx, floorY - h - 18, tx - 28, floorY - 56, tx + 28, floorY - 56]).fill({ color: 0x15803d });
      if (this.stage.hasSnow) {
        bg.poly([tx, floorY - h - 18, tx - 14, floorY - h + 12, tx + 14, floorY - h + 12]).fill({
          color: 0xffffff,
          alpha: 0.9,
        });
      }
    }

    // Stage landmark props
    if (theme === 'bus_stop') {
      bg.rect(305, floorY - 148, 7, 148).fill({ color: 0x64748b });
      bg.roundRect(274, floorY - 182, 68, 42, 4).fill({ color: 0xfacc15 }).stroke({ width: 2.5, color: 0x1e293b });
      bg.rect(288, floorY - 168, 40, 12).fill({ color: 0x1e293b });
      bg.rect(190, floorY - 14, 90, 14).fill({ color: 0xe2e8f0 });
    } else if (theme === 'starks_pond') {
      bg.ellipse(ARENA_WIDTH * 0.5, floorY + 26, 360, 22).fill({ color: 0x7dd3fc, alpha: 0.6 });
    } else if (theme === 'elementary') {
      bg.rect(470, floorY - 210, 420, 210).fill({ color: 0xb91c1c, alpha: 0.85 }).stroke({ width: 3, color: 0x450a0a });
      bg.poly([455, floorY - 210, 680, floorY - 270, 905, floorY - 210]).fill({ color: 0x7f1d1d });
      bg.rect(646, floorY - 96, 68, 96).fill({ color: 0x78350f }).stroke({ width: 2, color: 0x451a03 });
      bg.circle(680, floorY - 165, 22).fill({ color: 0xfef3c7 }).stroke({ width: 3, color: 0x1e293b });
    } else if (theme === 'city_wok') {
      bg.rect(450, floorY - 180, 460, 180).fill({ color: 0xdc2626, alpha: 0.82 });
      bg.poly([420, floorY - 180, 680, floorY - 245, 940, floorY - 180]).fill({ color: 0xfacc15 });
      bg.rect(630, floorY - 95, 100, 95).fill({ color: 0xfef08a, alpha: 0.65 });
    } else if (theme === 'tegridy') {
      bg.rect(470, floorY - 190, 420, 190).fill({ color: 0xb91c1c, alpha: 0.88 }).stroke({ width: 3, color: 0x450a0a });
      bg.poly([450, floorY - 190, 680, floorY - 265, 910, floorY - 190]).fill({ color: 0x7f1d1d });
      bg.moveTo(620, floorY - 140).lineTo(740, floorY - 40).moveTo(740, floorY - 140).lineTo(620, floorY - 40);
      bg.stroke({ width: 5, color: 0xffffff, alpha: 0.85 });
    } else {
      // Casa Bonita pink adobe tower + diver cliff
      bg.rect(460, floorY - 230, 440, 230).fill({ color: 0xf472b6, alpha: 0.85 });
      bg.rect(620, floorY - 310, 120, 80).fill({ color: 0xfb7185, alpha: 0.9 });
      bg.rect(665, floorY - 230, 42, 230).fill({ color: 0x38bdf8, alpha: 0.72 });
    }
  }

  private drawStaticArena(): void {
    const pal = this.stage.palette;
    const bg = this.bgGraphics;
    bg.clear();

    bg.rect(-300, -300, ARENA_WIDTH + 600, ARENA_HEIGHT + 600).fill({ color: pal.bgTop });
    bg.rect(-300, ARENA_HEIGHT * 0.42, ARENA_WIDTH + 600, ARENA_HEIGHT).fill({
      color: pal.bgBottom,
      alpha: this.stage.isDarkSouls ? 0.85 : this.stage.isSouthPark ? 0.55 : 0.72,
    });

    if (this.stage.isSouthPark) {
      this.drawSouthParkBackdrop(bg, pal);
    } else if (this.stage.isDarkSouls) {
      const pillarXs = [150, 440, 920, 1210];
      for (const px of pillarXs) {
        bg.rect(px - 26, 20, 52, this.stage.floorY - 20).fill({
          color: pal.pillarColor,
          alpha: 0.9,
        });
        bg.moveTo(px - 26, 20).lineTo(px - 26, this.stage.floorY);
        bg.moveTo(px + 26, 20).lineTo(px + 26, this.stage.floorY);
        bg.stroke({ width: 2, color: pal.gridColor, alpha: 0.8 });
      }
      this.drawDiabloBackdrop(bg, pal);
    } else {
      for (let x = 80; x < ARENA_WIDTH; x += 120) {
        bg.moveTo(x, 0).lineTo(x, this.stage.floorY);
      }
      for (let y = 120; y < this.stage.floorY; y += 120) {
        bg.moveTo(0, y).lineTo(ARENA_WIDTH, y);
      }
      bg.stroke({ width: 1, color: pal.gridColor, alpha: this.reducedFlashing ? 0.22 : 0.36 });

      const pillarXs = [150, 440, 920, 1210];
      for (const px of pillarXs) {
        bg.rect(px - 22, 40, 44, this.stage.floorY - 40).fill({
          color: pal.pillarColor,
          alpha: 0.68,
        });
        bg.moveTo(px - 22, 40).lineTo(px - 22, this.stage.floorY);
        bg.moveTo(px + 22, 40).lineTo(px + 22, this.stage.floorY);
        bg.stroke({ width: 1.5, color: pal.gridColor, alpha: 0.62 });
      }

      bg.moveTo(0, this.stage.floorY - 120).lineTo(ARENA_WIDTH, this.stage.floorY - 120);
      bg.stroke({ width: 1, color: pal.accent, alpha: 0.18 });

      // Random abstract street-art graffiti per level/stage/wave (no text/words)
      if (!this.reducedFlashing) {
        this.drawGraffitiBackdrop(bg, pal);
      }
    }

    const pg = this.platformGraphics;
    pg.clear();
    pg.rect(-1200, this.stage.floorY, ARENA_WIDTH + 2400, 1200).fill({ color: pal.floorColor });
    pg.moveTo(-1200, this.stage.floorY).lineTo(ARENA_WIDTH + 1200, this.stage.floorY);
    pg.stroke({ width: 2.5, color: pal.platformStroke, alpha: 0.9 });

    for (const plat of this.stage.platforms) {
      pg.roundRect(plat.x, plat.y, plat.w, plat.h, 3).fill({ color: pal.platformFill });
      pg.moveTo(plat.x, plat.y).lineTo(plat.x + plat.w, plat.y);
      pg.stroke({ width: 2.5, color: pal.platformStroke, alpha: 0.9 });
    }
  }

  private renderFrame(dt: number): void {
    this.syncMmtmLayer();
    this.renderColorRainOverlay();

    const g = this.fighterGraphics;
    const glow = this.glowBlurGraphics;
    const trail = this.trailGraphics;
    const pkG = this.pickupGraphics;
    const fx = this.fxGraphics;
    const hz = this.hazardGraphics;

    g.clear();
    glow.clear();
    trail.clear();
    pkG.clear();
    fx.clear();
    hz.clear();

    const isSp = this.mode === 'south_park' || this.stage.isSouthPark;

    for (const h of this.stage.hazards) {
      const cycle = this.hazardPhase % h.interval;
      const telegraph = cycle > h.interval - 1.8 && cycle <= h.interval - 0.9;
      const active = cycle > h.interval - 0.9;

      hz.rect(h.x, h.y - 3, h.w, 6).fill({
        color: this.stage.palette.hazardColor,
        alpha: active ? 0.95 : telegraph ? 0.45 + Math.sin(this.worldTime * 28) * 0.3 : 0.22,
      });

      if (active) {
        if (!isSp) {
          glow.rect(h.x, h.y - 38, h.w, 38).fill({ color: this.stage.palette.hazardColor, alpha: 0.55 });
        }
        fx.rect(h.x + 6, h.y - 28, h.w - 12, 28).fill({ color: 0xffffff, alpha: isSp ? 0.45 : 0.25 });
      }
    }

    if (!isSp) {
      for (const img of this.afterimages) {
        const alpha = (img.life / img.maxLife) * 0.42;
        trail.circle(img.x, img.y - 62, 7.5).fill({ color: img.color, alpha });
        trail.moveTo(img.x, img.y - 54).lineTo(img.x - img.facing * 12, img.y - 28);
        trail.stroke({ width: 3.5, color: img.color, alpha, cap: 'round' });
      }
    }

    const drawShadow = (x: number, y: number, scale: number) => {
      const dist = Math.max(0, this.stage.floorY - y);
      const shrink = Math.max(0.35, 1 - dist / 420);
      g.ellipse(x, this.stage.floorY + 3, 18 * scale * shrink, 4 * shrink).fill({
        color: 0x000000,
        alpha: 0.45 * shrink,
      });
    };

    for (const rag of this.ragdolls) {
      rag.draw(g);
    }

    for (const pk of this.pickups) {
      const bob = Math.sin(pk.age * 5) * 4;
      const py = pk.y + bob;
      const rot = pk.age * 2.2;
      const col =
        pk.type === 'xp'
          ? 0x38bdf8
          : pk.type === 'heal'
            ? 0x10b981
            : pk.type === 'maxhp'
              ? 0xf43f5e
              : pk.type === 'dmg'
                ? 0xf59e0b
                : 0x38bdf8;

      if (pk.type === 'xp') {
        if (!isSp) {
          glow.circle(pk.x, py, 10).fill({ color: 0x38bdf8, alpha: 0.55 });
        }
        pkG.circle(pk.x, py, 4.5).fill({ color: isSp ? 0x60a5fa : 0xe0f2fe });
        continue;
      }

      if (!isSp) {
        glow.circle(pk.x, py, 16).fill({ color: col, alpha: 0.45 });
      }
      pkG.circle(pk.x, py, 11).stroke({ width: 2, color: col, alpha: 0.95 });

      if (pk.type === 'heal') {
        pkG.moveTo(pk.x - 5, py).lineTo(pk.x + 5, py);
        pkG.moveTo(pk.x, py - 5).lineTo(pk.x, py + 5);
        pkG.stroke({ width: 2.8, color: 0xffffff, cap: 'round' });
      } else if (pk.type === 'maxhp') {
        const r = 6;
        pkG.poly([pk.x, py - r, pk.x + r, py, pk.x, py + r, pk.x - r, py]).fill({ color: col });
      } else if (pk.type === 'dmg') {
        const r = 7;
        pkG
          .poly([
            pk.x + Math.cos(rot) * r,
            py + Math.sin(rot) * r,
            pk.x + Math.cos(rot + 2.1) * r,
            py + Math.sin(rot + 2.1) * r,
            pk.x + Math.cos(rot + 4.2) * r,
            py + Math.sin(rot + 4.2) * r,
          ])
          .fill({ color: 0xfef3c7 });
      } else {
        pkG
          .poly([
            pk.x - 5,
            py - 5,
            pk.x + 5,
            py - 5,
            pk.x + 6,
            py + 1,
            pk.x,
            py + 7,
            pk.x - 6,
            py + 1,
          ])
          .stroke({ width: 2.2, color: 0xe0f2fe });
      }
    }

    if (this.stage.isDarkSouls) {
      const torchXs = [210, 480, 880, 1150];
      for (let i = 0; i < torchXs.length; i++) {
        const tx = torchXs[i];
        const flicker = this.reducedFlashing ? 1 : 0.85 + Math.sin(this.worldTime * 11 + i * 2.1) * 0.15;
        glow.circle(tx, 230, 56 * flicker).fill({ color: 0xf97316, alpha: 0.16 * flicker });
        fx.poly([tx - 6, 238, tx, 214 - flicker * 8, tx + 6, 238]).fill({
          color: 0xfacc15,
          alpha: 0.78,
        });
      }
      if (this.stage.isBonfireFloor) {
        const bx = ARENA_WIDTH * 0.5;
        const fy = this.stage.floorY - 10;
        const bf = this.reducedFlashing ? 1 : 0.9 + Math.sin(this.worldTime * 9) * 0.12;
        glow.circle(bx, fy - 18, 86 * bf).fill({ color: 0xf59e0b, alpha: 0.28 * bf });
        fx.poly([bx - 14, fy, bx, fy - 42 * bf, bx + 14, fy]).fill({ color: 0xf97316, alpha: 0.86 });
        fx.poly([bx - 7, fy, bx, fy - 24 * bf, bx + 7, fy]).fill({ color: 0xfef08a, alpha: 0.95 });
      }
    }

    for (const e of this.enemies) {
      drawShadow(e.x, e.y, e.scale);

      if (e.staggerTimer > 0) {
        const pulse = 0.65 + Math.sin(this.worldTime * 12) * 0.25;
        if (isSp) {
          fx.circle(e.x, e.y - 36 * e.scale, 34 * e.scale).stroke({
            width: 2.5,
            color: 0xeab308,
            alpha: pulse,
          });
        } else {
          glow.circle(e.x, e.y - 36 * e.scale, 38 * e.scale).stroke({
            width: 3,
            color: 0xfbbf24,
            alpha: pulse,
          });
        }
      }

      if (!isSp && e.windupTimer > 0 && (e.pendingAttack === 'bolt' || e.pendingAttack === 'lunge')) {
        const alpha = 0.25 + (1 - e.windupTimer / Math.max(0.01, e.windupDuration)) * 0.65;
        trail.moveTo(e.x + e.facing * 20, e.y - 36);
        trail.lineTo(e.x + e.facing * 420, e.y - 36);
        trail.stroke({ width: 1.8, color: e.glowColor, alpha });
      }

      const isBossSpotlight =
        this.bossIntroCutsceneTimer > 0 && this.bossFocusEnemy?.id === e.id;
      const effectiveAction: FighterAction = isBossSpotlight ? 'powerup' : e.action;
      const progress = e.actionDuration > 0 ? Math.min(1, e.actionTimer / e.actionDuration) : 0;
      const app: StickAppearance = {
        primaryColor: e.color,
        glowColor: e.glowColor,
        lineWidth: e.archetype === 'brute' || e.archetype === 'dread_knight' ? 4.3 : 3.2,
        scale: e.scale,
        archetype: e.archetype,
        bossAccessory: e.bossProfile?.accessory,
        isDarkSouls: this.mode === 'dark_souls',
        reducedFlashing: this.reducedFlashing,
        southParkSpec: e.southParkSpec,
        themedSpec: e.themedSpec,
      };

      updateRigAndDraw(
        g,
        trail,
        e.rig,
        e.x,
        e.y,
        e.facing,
        effectiveAction,
        progress,
        e.runPhase,
        e.vy,
        this.worldTime,
        dt,
        app,
        e.flashWhiteTimer > 0,
        false,
        e.windupTimer > 0,
      );

      if (e.spawnShieldTimer > 0) {
        const shieldR = 46 * e.scale;
        const pulse = this.reducedFlashing ? 0.6 : 0.52 + Math.sin(this.worldTime * 11) * 0.18;
        if (isSp) {
          fx.circle(e.x, e.y - 36 * e.scale, shieldR).stroke({
            width: 2.2,
            color: 0xe2e8f0,
            alpha: pulse * 0.8,
          });
        } else {
          glow.circle(e.x, e.y - 36 * e.scale, shieldR).fill({ color: 0x38bdf8, alpha: 0.14 });
          fx.circle(e.x, e.y - 36 * e.scale, shieldR).stroke({
            width: 3,
            color: 0x7dd3fc,
            alpha: pulse,
          });
          fx.circle(e.x, e.y - 36 * e.scale, shieldR - 6).stroke({
            width: 1.4,
            color: 0xffffff,
            alpha: pulse * 0.65,
          });
        }
      }

      if (e.hp < e.maxHp && e.archetype !== 'boss') {
        const bw = 38 * e.scale;
        const bx = e.x - bw * 0.5;
        const by = e.y - 84 * e.scale;
        g.rect(bx, by, bw, 4).fill({ color: 0x0f172a, alpha: 0.85 });
        g.rect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4).fill({ color: isSp ? 0xdc2626 : e.glowColor });
      }
    }

    for (const p of this.players) {
      if (p.pvpEliminated || (p.hp <= 0 && !p.downed && this.gameState !== 'TITLE_MENU')) continue;
      drawShadow(p.x, p.y, 1);

      if (p.downed) {
        const pulse = 0.45 + Math.sin(this.worldTime * 8) * 0.25;
        if (!isSp) {
          glow.circle(p.x, p.y - 16, 46).stroke({ width: 4, color: p.colorOption.neonHex, alpha: pulse });
        } else {
          fx.circle(p.x, p.y - 16, 46).stroke({ width: 2.5, color: 0xf8fafc, alpha: pulse });
        }
        if (p.reviveProgress > 0) {
          fx.beginPath().arc(p.x, p.y - 16, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.reviveProgress);
          fx.stroke({ width: 4, color: 0x10b981, alpha: 0.95, cap: 'round' });
        }
      }

      const isTransformSpotlight =
        this.transformCutsceneTimer > 0 && this.transformFocusPlayer?.id === p.id;
      const effectiveAction: FighterAction = isTransformSpotlight ? 'powerup' : p.action;
      const progress = p.actionDuration > 0 ? Math.min(1, p.actionTimer / p.actionDuration) : 0;
      const avatarScale = p.bossAvatarProfile
        ? Math.min(1.22, Math.max(1.06, p.bossAvatarProfile.scale * 0.8))
        : p.southParkSpec && p.bossAvatarId
          ? Math.min(1.0, 1.12 / Math.max(1, p.southParkSpec.heightMult || 1))
          : 1;
      const playerApp: StickAppearance = {
        primaryColor: p.bossAvatarProfile
          ? p.bossAvatarProfile.primaryColor
          : p.themedSpec
            ? p.themedSpec.primaryColor
            : p.colorOption.primaryHex,
        glowColor:
          p.parryFlashTimer > 0
            ? 0xfbbf24
            : p.bossAvatarProfile
              ? p.bossAvatarProfile.glowColor
              : p.themedSpec
                ? p.themedSpec.accentColor
                : p.colorOption.neonHex,
        lineWidth: 3.4,
        scale: avatarScale,
        archetype: 'player',
        bossAccessory: p.bossAvatarProfile?.accessory,
        meleeWeapon: this.isBroomOnlyAvatar(p) ? 'umbrella' : p.meleeWeapon,
        rangedWeapon:
          this.mode === 'dark_souls' || this.isBroomOnlyAvatar(p) ? undefined : p.rangedWeapon,
        southParkMelee: p.southParkSpec ? p.southParkMelee : undefined,
        gunFlashTimer:
          this.mode === 'dark_souls' || this.isBroomOnlyAvatar(p) ? 0 : p.gunFlashTimer,
        transformTier: p.southParkSpec ? 1 : p.transformTier,
        isDarkSouls: this.mode === 'dark_souls',
        isBroom: this.isBroomOnlyAvatar(p),
        reducedFlashing: this.reducedFlashing,
        southParkSpec: p.southParkSpec,
        themedSpec: p.themedSpec,
      };

      updateRigAndDraw(
        g,
        trail,
        p.rig,
        p.x,
        p.y,
        p.facing,
        effectiveAction,
        progress,
        p.runPhase,
        p.vy,
        this.worldTime,
        dt,
        playerApp,
        p.flashWhiteTimer > 0,
        p.blockHeld || p.parryFlashTimer > 0,
        false,
      );

      if (!p.southParkSpec) {
        glow.circle(p.x, p.y - 38, 18).fill({ color: p.colorOption.neonHex, alpha: 0.14 });
        if (p.action === 'special' || p.action === 'heavy' || p.action === 'light3' || p.action === 'riposte') {
          glow.circle(p.x, p.y - 34, 26).fill({ color: p.colorOption.neonHex, alpha: 0.34 });
        }
      }

      if (this.players.length > 1) {
        const my = p.rig.worldJoints.head.y - 20;
        const mx = p.rig.worldJoints.head.x;
        g.poly([mx - 5, my - 5, mx + 5, my - 5, mx, my + 2]).fill({
          color: p.colorOption.neonHex,
          alpha: 0.92,
        });
      }
    }

    // Player energy slashes, piercing beams, bullets, pellets, kunai, needles & South Park projectiles
    for (const proj of this.playerProjectiles) {
      const ang = Math.atan2(proj.vy, proj.vx);
      if (proj.kind === 'sp_ike') {
        // Construction-paper Canadian Ike baby (flat colors, zero neon glow)
        const spin = this.worldTime * 14 * Math.sign(proj.vx || 1);
        const ix = proj.x;
        const iy = proj.y;
        fx.roundRect(ix - 7, iy + 2, 14, 10, 3).fill({ color: 0x1d4ed8 }).stroke({ width: 1.5, color: 0x09090b });
        fx.circle(ix + Math.cos(spin) * 1.5, iy - 5, 7.5).fill({ color: 0xfad3b4 }).stroke({ width: 1.5, color: 0x09090b });
        fx.circle(ix - 2.2, iy - 6, 1.5).fill({ color: 0x09090b });
        fx.circle(ix + 2.2, iy - 6, 1.5).fill({ color: 0x09090b });
      } else if (proj.kind === 'sp_poof') {
        // Matte orange Cheesy Poof puff (zero neon glow)
        fx.ellipse(proj.x, proj.y, 7.5, 4.5).fill({ color: 0xea580c }).stroke({ width: 1.5, color: 0x7c2d12 });
      } else if (proj.kind === 'sp_shuriken') {
        // Matte steel 4-point Ninja Throwing Star (zero neon glow)
        const spin = this.worldTime * 22;
        const rOut = 9.5;
        const pts: number[] = [];
        for (let k = 0; k < 8; k++) {
          const a = spin + (k * Math.PI) / 4;
          const r = k % 2 === 0 ? rOut : 3.2;
          pts.push(proj.x + Math.cos(a) * r, proj.y + Math.sin(a) * r);
        }
        fx.poly(pts).fill({ color: 0x94a3b8 }).stroke({ width: 1.5, color: 0x09090b });
      } else if (proj.kind === 'sp_truth_wave') {
        // Crisp construction-paper Sword of a Thousand Truths wave (no heavy neon blur)
        fx.beginPath().arc(proj.x, proj.y, proj.radius, ang - 1.05, ang + 1.05);
        fx.stroke({ width: 4.2, color: 0x60a5fa, alpha: 0.92, cap: 'round' });
        fx.beginPath().arc(proj.x, proj.y, proj.radius * 0.78, ang - 0.88, ang + 0.88);
        fx.stroke({ width: 2.2, color: 0xffffff, alpha: 0.95, cap: 'round' });
      } else if (proj.kind === 'rail' || proj.kind === 'laser') {
        const tailLen = proj.kind === 'rail' ? 0.036 : 0.03;
        glow.moveTo(proj.x - proj.vx * tailLen, proj.y - proj.vy * tailLen).lineTo(proj.x, proj.y);
        glow.stroke({ width: proj.kind === 'rail' ? 10 : 7.5, color: proj.color, alpha: 0.72, cap: 'round' });
        fx.moveTo(proj.x - proj.vx * tailLen, proj.y - proj.vy * tailLen).lineTo(proj.x, proj.y);
        fx.stroke({ width: proj.kind === 'rail' ? 4.5 : 3.2, color: 0xffffff, alpha: 0.98, cap: 'round' });
      } else if (proj.kind === 'plasma') {
        glow.circle(proj.x, proj.y, proj.radius * 2.1).fill({ color: proj.color, alpha: 0.62 });
        fx.circle(proj.x, proj.y, proj.radius * 0.88).fill({ color: 0xf5d0fe }).stroke({ width: 2, color: proj.color });
      } else if (proj.kind === 'flame') {
        glow.circle(proj.x, proj.y, proj.radius * 1.85).fill({ color: 0xf97316, alpha: 0.56 });
        fx.circle(proj.x, proj.y, proj.radius * 0.78).fill({ color: 0xfef08a, alpha: 0.9 });
      } else if (proj.kind === 'shuriken') {
        const spin = this.worldTime * 24;
        const rOut = Math.max(8, proj.radius);
        const pts: number[] = [];
        for (let k = 0; k < 8; k++) {
          const a = spin + (k * Math.PI) / 4;
          const r = k % 2 === 0 ? rOut : rOut * 0.36;
          pts.push(proj.x + Math.cos(a) * r, proj.y + Math.sin(a) * r);
        }
        glow.circle(proj.x, proj.y, rOut * 1.5).fill({ color: proj.color, alpha: 0.48 });
        fx.poly(pts).fill({ color: 0xf8fafc }).stroke({ width: 1.5, color: proj.color });
      } else if (proj.kind === 'bullet' || proj.kind === 'pellet') {
        if (isSp) {
          // Flat matte lead buckshot pellet with crisp dark outline (Jimbo's Boomstick)
          fx.circle(proj.x, proj.y, 3.3).fill({ color: 0x334155 }).stroke({ width: 1.2, color: 0x09090b });
        } else {
          const tailLen = proj.kind === 'pellet' ? 0.018 : 0.024;
          glow.circle(proj.x, proj.y, proj.radius * (proj.pierceAll ? 2.4 : 1.7)).fill({
            color: proj.pierceAll ? 0xfacc15 : proj.color,
            alpha: 0.55,
          });
          fx.moveTo(proj.x - proj.vx * tailLen, proj.y - proj.vy * tailLen).lineTo(proj.x, proj.y);
          fx.stroke({
            width: proj.kind === 'pellet' ? 3.2 : 3.8,
            color: proj.pierceAll ? 0xfef08a : 0xffffff,
            alpha: 0.96,
            cap: 'round',
          });
        }
      } else if (proj.kind === 'kunai' || proj.kind === 'needle') {
        if (!isSp) {
          glow.circle(proj.x, proj.y, proj.radius * 1.9).fill({ color: proj.color, alpha: 0.55 });
        }
        fx.moveTo(proj.x - Math.cos(ang) * 14, proj.y - Math.sin(ang) * 14).lineTo(proj.x + Math.cos(ang) * 10, proj.y + Math.sin(ang) * 10);
        fx.stroke({ width: 3.2, color: isSp ? 0x64748b : 0xffffff, alpha: 0.98, cap: 'round' });
      } else {
        if (!isSp) {
          glow.circle(proj.x, proj.y, proj.radius * (proj.pierceAll ? 1.7 : 1.4)).fill({
            color: proj.pierceAll ? 0xfacc15 : proj.color,
            alpha: 0.48,
          });
        }
        fx.beginPath().arc(proj.x, proj.y, proj.radius, ang - 0.95, ang + 0.95);
        fx.stroke({ width: proj.pierceAll ? 4.4 : 3.5, color: 0xffffff, alpha: 0.96, cap: 'round' });
      }
    }

    // Enemy projectiles
    for (const proj of this.enemyProjectiles) {
      if (isSp) {
        fx.circle(proj.x, proj.y, Math.max(4.5, proj.radius * 0.9)).fill({ color: 0xf8fafc }).stroke({ width: 1.6, color: 0x09090b });
      } else {
        glow.circle(proj.x, proj.y, proj.radius * 2.2).fill({ color: proj.color, alpha: 0.65 });
        fx.moveTo(proj.x - proj.vx * 0.03, proj.y).lineTo(proj.x + proj.vx * 0.01, proj.y);
        fx.stroke({ width: 4, color: 0xffffff, cap: 'round' });
      }
    }

    // Chain lightning bolts
    for (const bolt of this.lightningBolts) {
      const alpha = bolt.life / bolt.maxLife;
      if (!isSp) {
        glow.moveTo(bolt.points[0].x, bolt.points[0].y);
        for (let i = 1; i < bolt.points.length; i++) {
          glow.lineTo(bolt.points[i].x, bolt.points[i].y);
        }
        glow.stroke({ width: 7, color: bolt.color, alpha: alpha * 0.7, cap: 'round' });
      }
      fx.moveTo(bolt.points[0].x, bolt.points[0].y);
      for (let i = 1; i < bolt.points.length; i++) {
        fx.lineTo(bolt.points[i].x, bolt.points[i].y);
      }
      fx.stroke({ width: 2.5, color: 0xffffff, alpha, cap: 'round' });
    }

    for (const pt of this.particles) {
      const t = pt.life / pt.maxLife;
      if (isSp) {
        if (pt.kind === 'ring') {
          const progress = 1 - t;
          const r = Math.max(2, (pt.ringMaxRadius ?? 60) * progress);
          fx.circle(pt.x, pt.y, r).stroke({ width: 1.8 * t, color: 0xffffff, alpha: t * 0.72 });
        } else if (pt.kind === 'spark') {
          const fr = Math.max(2.4, pt.size * 1.45);
          const rot = (pt.x + pt.y) * 0.05;
          for (let k = 0; k < 3; k++) {
            const ang = rot + (k * Math.PI) / 3;
            const dx = Math.cos(ang) * fr;
            const dy = Math.sin(ang) * fr;
            fx.moveTo(pt.x - dx, pt.y - dy).lineTo(pt.x + dx, pt.y + dy);
          }
          fx.stroke({ width: 1.5, color: 0xffffff, alpha: Math.min(1, t * 1.15), cap: 'round' });
        } else if (pt.kind === 'ink') {
          g.circle(pt.x, pt.y, pt.size * (0.4 + t * 0.6)).fill({ color: 0xffffff, alpha: t * 0.9 });
        } else {
          g.circle(pt.x, pt.y, pt.size * (1.2 - t * 0.4)).fill({ color: 0xf8fafc, alpha: t * 0.55 });
        }
      } else {
        if (pt.kind === 'ring') {
          const progress = 1 - t;
          const r = Math.max(2, (pt.ringMaxRadius ?? 60) * progress);
          glow.circle(pt.x, pt.y, r).stroke({ width: 6 * t, color: pt.color, alpha: t * 0.7 });
          fx.circle(pt.x, pt.y, r).stroke({ width: 2.2 * t, color: 0xffffff, alpha: t * 0.9 });
        } else if (pt.kind === 'spark') {
          glow.circle(pt.x, pt.y, pt.size * 2.2).fill({ color: pt.color, alpha: t * 0.55 });
          fx.moveTo(pt.x, pt.y).lineTo(pt.x - pt.vx * 0.025, pt.y - pt.vy * 0.025);
          fx.stroke({ width: pt.size, color: 0xffffff, alpha: t, cap: 'round' });
        } else if (pt.kind === 'ink') {
          g.circle(pt.x, pt.y, pt.size * (0.4 + t * 0.6)).fill({ color: pt.color, alpha: t * 0.9 });
        } else {
          g.circle(pt.x, pt.y, pt.size * (1.2 - t * 0.4)).fill({ color: pt.color, alpha: t * 0.4 });
        }
      }
    }

    if (this.stage.hasSnow) {
      for (const s of this.snowParticles) {
        g.circle(s.x, s.y, s.r).fill({ color: 0xffffff, alpha: s.alpha });
      }
    }

    if (this.stage.hasDigitalRain) {
      for (const col of this.digitalRainColumns) {
        const y0 = Math.max(0, col.y - col.len);
        const y1 = Math.min(this.stage.floorY, col.y);
        if (y1 > y0) {
          g.moveTo(col.x, y0).lineTo(col.x, y1).stroke({ width: 2.2, color: 0x16a34a, alpha: col.alpha });
          g.circle(col.x, y1, 2.2).fill({ color: 0x86efac, alpha: Math.min(0.95, col.alpha * 1.8) });
        }
      }
    }

    if (this.transformCutsceneTimer > 0 && this.transformFocusPlayer) {
      this.renderSkyBeamCutscene(
        fx,
        glow,
        this.transformFocusPlayer.x,
        this.transformFocusPlayer.y,
        this.transformFocusPlayer.colorOption.neonHex,
        this.transformCutsceneTimer,
        this.transformCutsceneDuration,
      );
    } else if (this.bossIntroCutsceneTimer > 0 && this.bossFocusEnemy) {
      this.renderSkyBeamCutscene(
        fx,
        glow,
        this.bossFocusEnemy.x,
        this.bossFocusEnemy.y,
        this.bossFocusEnemy.glowColor,
        this.bossIntroCutsceneTimer,
        this.bossIntroCutsceneDuration,
      );
    }
  }

  private renderSkyBeamCutscene(
    fx: Graphics,
    glow: Graphics,
    focusX: number,
    focusY: number,
    color: number,
    remaining: number,
    duration: number,
  ): void {
    const elapsed = Math.max(0, duration - remaining);
    const descendRatio = Math.min(1, elapsed / Math.max(0.18, duration * 0.25));
    const fadeRatio = Math.min(1, remaining / Math.max(0.2, duration * 0.22));
    const pulse = this.reducedFlashing ? 1 : 0.88 + Math.sin(this.worldTime * 24) * 0.14;
    const beamTop = -240;
    const beamBottom = beamTop + (focusY + 6 - beamTop) * descendRatio;
    const beamWidth = 76 * pulse;

    glow.rect(focusX - beamWidth * 0.8, beamTop, beamWidth * 1.6, beamBottom - beamTop).fill({
      color,
      alpha: 0.28 * fadeRatio,
    });
    fx.rect(focusX - beamWidth * 0.42, beamTop, beamWidth * 0.84, beamBottom - beamTop).fill({
      color,
      alpha: 0.42 * fadeRatio,
    });
    fx.rect(focusX - beamWidth * 0.16, beamTop, beamWidth * 0.32, beamBottom - beamTop).fill({
      color: 0xffffff,
      alpha: 0.78 * fadeRatio,
    });

    if (descendRatio >= 0.82) {
      const groundR = 64 + Math.sin(this.worldTime * 18) * 14;
      glow.ellipse(focusX, focusY - 2, groundR * 1.25, 16).fill({
        color,
        alpha: 0.42 * fadeRatio,
      });
      fx.ellipse(focusX, focusY - 2, groundR * 0.72, 9).fill({
        color: 0xffffff,
        alpha: 0.65 * fadeRatio,
      });
    }
  }

  private pushHudSnapshot(): void {
    const bossEntity = this.enemies.find((e) => e.archetype === 'boss') ?? null;
    const activeUniverse = isThemedUniverseMode(this.mode)
      ? getThemedUniverse(this.mode)
      : null;

    this.callbacks.onHudUpdate({
      gameState: this.gameState,
      mode: this.mode,
      difficulty: this.difficulty,
      threatTier: getThreatTierCount(this.waveNumber),
      darkSoulsMaxFloors: DARK_SOULS_MAX_FLOORS,
      darkSoulsVictory: this.darkSoulsVictory,
      players: this.players.map((p) => {
        const tSpec = getTransformSpecByTier(p.transformTier);
        const spBoy =
          this.mode === 'south_park'
            ? SOUTH_PARK_BOYS[this.southParkBoy]
            : undefined;
        const themedSpec = activeUniverse ? p.themedSpec : undefined;
        const surgeLabel =
          this.mode === 'south_park'
            ? 'City Surge'
            : activeUniverse
              ? activeUniverse.menuStyle.surgeLabel
              : 'Vector Surge';
        return {
          slot: p.slot,
          inputSource: p.inputSource,
          colorHex:
            p.bossAvatarAccentHex ??
            (themedSpec
              ? themedSpec.accentHex
              : spBoy
                ? spBoy.accentHex
                : p.colorOption.hex),
          colorName:
            p.bossAvatarName ??
            (themedSpec
              ? themedSpec.name
              : spBoy
                ? spBoy.name
                : p.colorOption.name),
          meleeWeapon: this.isBroomOnlyAvatar(p) ? 'umbrella' : p.meleeWeapon,
          rangedWeapon:
            this.mode === 'dark_souls' || this.isBroomOnlyAvatar(p) ? undefined : p.rangedWeapon,
          hp: Math.ceil(p.hp),
          maxHp: Math.round(p.stats.getStat('maxHp')),
          shield: Math.ceil(p.shield),
          maxShield: Math.round(p.stats.getStat('shield')),
          energy: Math.floor(p.energy),
          maxEnergy: p.maxEnergy,
          baseDamage: Math.round(p.stats.getStat('damage')),
          armorPct: Math.round(p.stats.getDamageReduction() * 100),
          evasionPct: Math.round(p.stats.getDodgeChance() * 100),
          critChancePct: Math.round(p.stats.getStat('critChance') * 100),
          cursePct: Math.round(p.stats.getStat('curse') * 100),
          downed: p.downed,
          pvpEliminated: p.pvpEliminated,
          bleedoutRemaining: Math.max(0, Math.ceil(p.bleedoutTimer)),
          reviveProgress: p.reviveProgress,
          pvpWins: p.pvpWins,
          lastPickupLabel: p.lastPickupLabel,
          perkCount: Object.values(p.ownedPerks).reduce((a, b) => a + b, 0),
          stamina: Math.round(p.stamina),
          maxStamina: Math.round(p.maxStamina),
          flaskCharges: p.flaskCharges,
          maxFlaskCharges: p.maxFlaskCharges,
          transformTier: p.transformTier,
          transformName: `Mode ${tSpec.roman} · ${tSpec.name}`,
          souls: p.souls,
          southParkBoy: p.southParkSpec ? this.southParkBoy : undefined,
          southParkMelee: p.southParkSpec ? p.southParkMelee : undefined,
          southParkRanged: p.southParkSpec ? p.southParkRanged : undefined,
          themedUniverseHeroId: activeUniverse && !p.bossAvatarProfile ? p.themedHeroId : undefined,
          themedHeroName: !p.bossAvatarProfile ? themedSpec?.name : undefined,
          surgeLabel,
          bossAvatarName: p.bossAvatarName,
          bossAvatarAccentHex: p.bossAvatarAccentHex,
          isBroomOnly: this.isBroomOnlyAvatar(p),
        };
      }),
      combo: this.combo,
      comboTimerRatio: Math.max(0, this.comboTimer / this.maxComboDuration),
      maxCombo: this.maxCombo,
      kills: this.kills,
      score: this.score,
      scoreMultiplier: this.scoreMultiplier,
      jackpotMeter: this.jackpotMeter,
      stageAccentHex: numberToHex(this.stage.palette.accent),
      stageBgHex: numberToHex(this.stage.palette.bgTop),
      activeReward: this.activeReward,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      waveOrStage: this.waveNumber,
      stageTitle: this.stage.title,
      enemiesRemaining: this.enemies.length + this.waveSpawnQueue.length,
      boss: bossEntity
        ? {
            name: bossEntity.name,
            subtitle: bossEntity.bossProfile?.title,
            hp: Math.max(0, Math.ceil(bossEntity.hp)),
            maxHp: bossEntity.maxHp,
            accentHex: bossEntity.bossProfile?.accentHex,
            isShielded: bossEntity.spawnShieldTimer > 0,
            shieldRatio:
              bossEntity.spawnShieldMax > 0
                ? Math.max(0, Math.min(1, bossEntity.spawnShieldTimer / bossEntity.spawnShieldMax))
                : 0,
          }
        : null,
      pvpRound: this.pvpRound,
      pvpRoundsToWin: this.pvpRoundsToWin,
      roundWinnerSlot: this.roundWinnerSlot,
      xp: this.xp,
      xpToNext: this.xpToNext,
      level: this.level,
      draftPrompt: this.draftQueue[0] ?? null,
      unlockedBossCount: this.unlockedBossCount,
      musicTrackTitle: this.audio.getCurrentTrackTitle(),
      musicTheme: this.audio.getMusicTheme(),
      musicTrackIndex: this.audio.getMusicTrackIndex(),
    });
  }

  private flushOnlineInput(forceImmediate: boolean): void {
    if (!this.isOnlineMode || !this.onlineInputCallback) return;
    if (this.gameState !== 'PLAYING' || this.onlineLocalPaused) {
      if (this.onlinePrevHeld.left || this.onlinePrevHeld.right || this.onlinePrevHeld.down) {
        this.onlinePrevHeld = { left: false, right: false, down: false };
        this.onlineInputCallback({ left: false, right: false, down: false, actions: [] });
      }
      this.onlinePendingActions = [];
      return;
    }

    const held = this.getPlayerMoveKeys(1);
    const heldChanged =
      held.left !== this.onlinePrevHeld.left ||
      held.right !== this.onlinePrevHeld.right ||
      held.down !== this.onlinePrevHeld.down;

    if (!forceImmediate && !heldChanged && this.onlinePendingActions.length === 0) {
      return;
    }

    this.onlinePrevHeld = held;
    const actions = this.onlinePendingActions.splice(0, this.onlinePendingActions.length);
    this.onlineInputCallback({
      left: held.left,
      right: held.right,
      down: held.down,
      actions,
    });
  }

  private tickOnline(rawDt: number): void {
    this.gamepadPoller.pollAll();
    const padIdx = this.getEffectivePadIndex(this.onlineInputSource, 1) ?? 0;
    const pad = this.gamepadPoller.getPadFrame(padIdx);
    if (pad) {
      if (pad.pausePressed && (this.gameState === 'PLAYING' || this.onlineLocalPaused)) {
        this.togglePause();
      } else if (this.gameState === 'DRAFT_PICK' && this.onlineLastSnapshot?.draftPrompt) {
        if (pad.navLeftPressed) this.callbacks.onDraftGamepadNav?.('left');
        if (pad.navRightPressed) this.callbacks.onDraftGamepadNav?.('right');
        if (pad.confirmPressed) this.callbacks.onDraftGamepadNav?.('confirm');
      } else if (this.gameState === 'PLAYING' && !this.onlineLocalPaused) {
        if (pad.jumpPressed) this.onlinePendingActions.push('jump');
        if (pad.dashPressed) this.onlinePendingActions.push('dash');
        if (pad.lightPressed) this.onlinePendingActions.push('light');
        if (pad.heavyPressed) this.onlinePendingActions.push('heavy');
        if (pad.specialPressed) this.onlinePendingActions.push('special');
      }
    }

    this.onlineInputSendTimer += rawDt;
    if (this.onlineInputSendTimer >= 1 / 30) {
      this.onlineInputSendTimer = 0;
      const held = this.getPlayerMoveKeys(1);
      if (
        this.gameState === 'PLAYING' &&
        !this.onlineLocalPaused &&
        (held.left !== this.onlinePrevHeld.left ||
          held.right !== this.onlinePrevHeld.right ||
          held.down !== this.onlinePrevHeld.down ||
          this.onlinePendingActions.length > 0 ||
          held.left ||
          held.right ||
          held.down)
      ) {
        this.onlinePrevHeld = held;
        const actions = this.onlinePendingActions.splice(0, this.onlinePendingActions.length);
        this.onlineInputCallback?.({
          left: held.left,
          right: held.right,
          down: held.down,
          actions,
        });
      }
    }

    const smoothAlpha = 1 - Math.exp(-26 * rawDt);
    for (const p of this.onlinePlayers.values()) {
      p.renderX += (p.snap.x - p.renderX) * smoothAlpha;
      p.renderY += (p.snap.y - p.renderY) * smoothAlpha;
      if (p.snap.action === 'run') {
        p.runPhase += rawDt * (Math.max(120, Math.abs(p.snap.vx)) / 36);
      }
    }
    for (const e of this.onlineEnemies.values()) {
      e.renderX += (e.snap.x - e.renderX) * smoothAlpha;
      e.renderY += (e.snap.y - e.renderY) * smoothAlpha;
      if (e.snap.action === 'run') {
        e.runPhase += rawDt * (Math.max(110, Math.abs(e.snap.vx)) / 36);
      }
    }

    this.updateAmbientParticles(rawDt);
    this.updateRagdolls(rawDt);
    this.updateParticles(rawDt);
    this.updateColorRain(rawDt);
    this.updateLightningBolts(rawDt);
    this.updateAfterimages(rawDt);
    this.updateFloatingLabels(rawDt);
    this.updateCamera(rawDt);
    this.renderOnlineFrame(rawDt);
  }

  private renderOnlineFrame(dt: number): void {
    this.syncMmtmLayer();
    this.renderColorRainOverlay();

    const g = this.fighterGraphics;
    const glow = this.glowBlurGraphics;
    const trail = this.trailGraphics;
    const pkG = this.pickupGraphics;
    const fx = this.fxGraphics;
    const hz = this.hazardGraphics;

    g.clear();
    glow.clear();
    trail.clear();
    pkG.clear();
    fx.clear();
    hz.clear();

    for (const h of this.stage.hazards) {
      const cycle = this.hazardPhase % h.interval;
      const telegraph = cycle > h.interval - 1.8 && cycle <= h.interval - 0.9;
      const active = cycle > h.interval - 0.9;

      hz.rect(h.x, h.y - 3, h.w, 6).fill({
        color: this.stage.palette.hazardColor,
        alpha: active ? 0.95 : telegraph ? 0.45 + Math.sin(this.worldTime * 28) * 0.3 : 0.22,
      });

      if (active) {
        glow.rect(h.x, h.y - 38, h.w, 38).fill({ color: this.stage.palette.hazardColor, alpha: 0.55 });
        fx.rect(h.x + 6, h.y - 28, h.w - 12, 28).fill({ color: 0xffffff, alpha: 0.25 });
      }
    }

    for (const img of this.afterimages) {
      const alpha = (img.life / img.maxLife) * 0.42;
      trail.circle(img.x, img.y - 62, 7.5).fill({ color: img.color, alpha });
      trail.moveTo(img.x, img.y - 54).lineTo(img.x - img.facing * 12, img.y - 28);
      trail.stroke({ width: 3.5, color: img.color, alpha, cap: 'round' });
    }

    const drawShadow = (x: number, y: number, scale: number) => {
      const dist = Math.max(0, this.stage.floorY - y);
      const shrink = Math.max(0.35, 1 - dist / 420);
      g.ellipse(x, this.stage.floorY + 3, 18 * scale * shrink, 4 * shrink).fill({
        color: 0x000000,
        alpha: 0.45 * shrink,
      });
    };

    for (const rag of this.ragdolls) {
      rag.draw(g);
    }

    const snap = this.onlineLastSnapshot;
    if (snap) {
      for (const pk of snap.pickups) {
        const bob = Math.sin(pk.age * 5) * 4;
        const py = pk.y + bob;
        const rot = pk.age * 2.2;
        const col =
          pk.type === 'xp'
            ? 0x38bdf8
            : pk.type === 'heal'
              ? 0x10b981
              : pk.type === 'maxhp'
                ? 0xf43f5e
                : pk.type === 'dmg'
                  ? 0xf59e0b
                  : 0x38bdf8;

        if (pk.type === 'xp') {
          glow.circle(pk.x, py, 10).fill({ color: 0x38bdf8, alpha: 0.55 });
          pkG.circle(pk.x, py, 4.5).fill({ color: 0xe0f2fe });
          continue;
        }

        glow.circle(pk.x, py, 16).fill({ color: col, alpha: 0.45 });
        pkG.circle(pk.x, py, 11).stroke({ width: 2, color: col, alpha: 0.95 });

        if (pk.type === 'heal') {
          pkG.moveTo(pk.x - 5, py).lineTo(pk.x + 5, py);
          pkG.moveTo(pk.x, py - 5).lineTo(pk.x, py + 5);
          pkG.stroke({ width: 2.8, color: 0xffffff, cap: 'round' });
        } else if (pk.type === 'maxhp') {
          const r = 6;
          pkG.poly([pk.x, py - r, pk.x + r, py, pk.x, py + r, pk.x - r, py]).fill({ color: col });
        } else if (pk.type === 'dmg') {
          const r = 7;
          pkG
            .poly([
              pk.x + Math.cos(rot) * r,
              py + Math.sin(rot) * r,
              pk.x + Math.cos(rot + 2.1) * r,
              py + Math.sin(rot + 2.1) * r,
              pk.x + Math.cos(rot + 4.2) * r,
              py + Math.sin(rot + 4.2) * r,
            ])
            .fill({ color: 0xfef3c7 });
        } else {
          pkG
            .poly([
              pk.x - 5,
              py - 5,
              pk.x + 5,
              py - 5,
              pk.x + 6,
              py + 1,
              pk.x,
              py + 7,
              pk.x - 6,
              py + 1,
            ])
            .stroke({ width: 2.2, color: 0xe0f2fe });
        }
      }
    }

    for (const eWrap of this.onlineEnemies.values()) {
      const e = eWrap.snap;
      drawShadow(eWrap.renderX, eWrap.renderY, e.scale);

      if (e.windupTimer > 0 && (e.pendingAttack === 'bolt' || e.pendingAttack === 'lunge')) {
        const alpha = 0.25 + (1 - e.windupTimer / Math.max(0.01, e.windupDuration)) * 0.65;
        trail.moveTo(eWrap.renderX + e.facing * 20, eWrap.renderY - 36);
        trail.lineTo(eWrap.renderX + e.facing * 420, eWrap.renderY - 36);
        trail.stroke({ width: 1.8, color: e.glowColor, alpha });
      }

      const progress = e.actionDuration > 0 ? Math.min(1, e.actionTimer / e.actionDuration) : 0;
      const app: StickAppearance = {
        primaryColor: e.color,
        glowColor: e.glowColor,
        lineWidth: e.archetype === 'brute' ? 4.3 : 3.2,
        scale: e.scale,
        archetype: e.archetype,
      };

      updateRigAndDraw(
        g,
        trail,
        eWrap.rig,
        eWrap.renderX,
        eWrap.renderY,
        e.facing,
        e.action,
        progress,
        eWrap.runPhase,
        e.vy,
        this.worldTime,
        dt,
        app,
        e.flashWhite,
        false,
        e.windupTimer > 0,
      );

      if (e.hp < e.maxHp && e.archetype !== 'boss') {
        const bw = 38 * e.scale;
        const bx = eWrap.renderX - bw * 0.5;
        const by = eWrap.renderY - 84 * e.scale;
        g.rect(bx, by, bw, 4).fill({ color: 0x0f172a, alpha: 0.85 });
        g.rect(bx, by, bw * Math.max(0, e.hp / Math.max(1, e.maxHp)), 4).fill({ color: e.glowColor });
      }
    }

    for (const pWrap of this.onlinePlayers.values()) {
      const p = pWrap.snap;
      if (p.hp <= 0 && !p.downed) continue;
      drawShadow(pWrap.renderX, pWrap.renderY, 1);

      if (p.downed) {
        const pulse = 0.45 + Math.sin(this.worldTime * 8) * 0.25;
        glow.circle(pWrap.renderX, pWrap.renderY - 16, 46).stroke({
          width: 4,
          color: pWrap.colorOption.neonHex,
          alpha: pulse,
        });
        if (p.reviveProgress > 0) {
          fx.beginPath().arc(
            pWrap.renderX,
            pWrap.renderY - 16,
            46,
            -Math.PI / 2,
            -Math.PI / 2 + Math.PI * 2 * p.reviveProgress,
          );
          fx.stroke({ width: 4, color: 0x10b981, alpha: 0.95, cap: 'round' });
        }
      }

      const progress = p.actionDuration > 0 ? Math.min(1, p.actionTimer / p.actionDuration) : 0;
      const playerApp: StickAppearance = {
        primaryColor: pWrap.colorOption.primaryHex,
        glowColor: p.parryFlash ? 0xfbbf24 : pWrap.colorOption.neonHex,
        lineWidth: 3.4,
        scale: 1,
        archetype: 'player',
      };

      updateRigAndDraw(
        g,
        trail,
        pWrap.rig,
        pWrap.renderX,
        pWrap.renderY,
        p.facing,
        p.action,
        progress,
        pWrap.runPhase,
        p.vy,
        this.worldTime,
        dt,
        playerApp,
        p.flashWhite,
        p.blockHeld || p.parryFlash,
        false,
      );

      glow.circle(pWrap.renderX, pWrap.renderY - 38, 18).fill({ color: pWrap.colorOption.neonHex, alpha: 0.14 });
      if (p.action === 'special' || p.action === 'heavy' || p.action === 'light3') {
        glow.circle(pWrap.renderX, pWrap.renderY - 34, 26).fill({ color: pWrap.colorOption.neonHex, alpha: 0.34 });
      }

      if (this.onlinePlayers.size > 1) {
        const my = pWrap.rig.worldJoints.head.y - 20;
        const mx = pWrap.rig.worldJoints.head.x;
        g.poly([mx - 5, my - 5, mx + 5, my - 5, mx, my + 2]).fill({
          color: pWrap.colorOption.neonHex,
          alpha: 0.92,
        });
      }
    }

    if (snap) {
      for (const proj of snap.playerProjectiles) {
        const ang = Math.atan2(proj.vy, proj.vx);
        glow.circle(proj.x, proj.y, proj.radius * 1.4).fill({ color: proj.color, alpha: 0.45 });
        fx.beginPath().arc(proj.x, proj.y, proj.radius, ang - 0.9, ang + 0.9);
        fx.stroke({ width: 3.5, color: 0xffffff, alpha: 0.95, cap: 'round' });
      }

      for (const proj of snap.enemyProjectiles) {
        glow.circle(proj.x, proj.y, proj.radius * 2.2).fill({ color: proj.color, alpha: 0.65 });
        fx.moveTo(proj.x - proj.vx * 0.03, proj.y).lineTo(proj.x + proj.vx * 0.01, proj.y);
        fx.stroke({ width: 4, color: 0xffffff, cap: 'round' });
      }
    }

    for (const bolt of this.lightningBolts) {
      const alpha = bolt.life / bolt.maxLife;
      glow.moveTo(bolt.points[0].x, bolt.points[0].y);
      fx.moveTo(bolt.points[0].x, bolt.points[0].y);
      for (let i = 1; i < bolt.points.length; i++) {
        glow.lineTo(bolt.points[i].x, bolt.points[i].y);
        fx.lineTo(bolt.points[i].x, bolt.points[i].y);
      }
      glow.stroke({ width: 7, color: bolt.color, alpha: alpha * 0.7, cap: 'round' });
      fx.stroke({ width: 2.5, color: 0xffffff, alpha, cap: 'round' });
    }

    for (const pt of this.particles) {
      const t = pt.life / pt.maxLife;
      if (pt.kind === 'ring') {
        const progress = 1 - t;
        const r = Math.max(2, (pt.ringMaxRadius ?? 60) * progress);
        glow.circle(pt.x, pt.y, r).stroke({ width: 6 * t, color: pt.color, alpha: t * 0.7 });
        fx.circle(pt.x, pt.y, r).stroke({ width: 2.2 * t, color: 0xffffff, alpha: t * 0.9 });
      } else if (pt.kind === 'spark') {
        glow.circle(pt.x, pt.y, pt.size * 2.2).fill({ color: pt.color, alpha: t * 0.55 });
        fx.moveTo(pt.x, pt.y).lineTo(pt.x - pt.vx * 0.025, pt.y - pt.vy * 0.025);
        fx.stroke({ width: pt.size, color: 0xffffff, alpha: t, cap: 'round' });
      } else if (pt.kind === 'ink') {
        g.circle(pt.x, pt.y, pt.size * (0.4 + t * 0.6)).fill({ color: pt.color, alpha: t * 0.9 });
      } else {
        g.circle(pt.x, pt.y, pt.size * (1.2 - t * 0.4)).fill({ color: pt.color, alpha: t * 0.4 });
      }
    }
  }

  private pushOnlineHudSnapshot(snap: OnlineMatchSnapshot): void {
    const bossEntity = snap.enemies.find((e) => e.archetype === 'boss') ?? null;
    const scoreMultiplier = Number((1 + Math.min(4.0, Math.floor(snap.combo / 5) * 0.25)).toFixed(2));

    this.callbacks.onHudUpdate({
      gameState: this.onlineLocalPaused ? 'PAUSED' : snap.gameState,
      mode: snap.mode,
      players: snap.players.map((p) => {
        const col = getFighterColor(p.colorId);
        return {
          slot: p.slot,
          nickname: p.nickname,
          colorHex: col.hex,
          colorName: col.name,
          meleeWeapon: 'sword',
          rangedWeapon: 'dual_handguns',
          hp: p.hp,
          maxHp: p.maxHp,
          shield: p.shield,
          maxShield: p.maxShield,
          energy: p.energy,
          maxEnergy: p.maxEnergy,
          baseDamage: p.baseDamage,
          armorPct: p.armorPct,
          evasionPct: p.evasionPct,
          critChancePct: p.critChancePct,
          cursePct: p.cursePct,
          downed: p.downed,
          bleedoutRemaining: p.bleedoutRemaining,
          reviveProgress: p.reviveProgress,
          pvpWins: p.pvpWins,
          lastPickupLabel: p.lastPickupLabel,
          perkCount: p.perkCount,
        };
      }),
      combo: snap.combo,
      comboTimerRatio: snap.comboTimerRatio,
      maxCombo: snap.maxCombo,
      kills: snap.kills,
      score: snap.score,
      scoreMultiplier,
      jackpotMeter: 0,
      stageAccentHex: numberToHex(this.stage.palette.accent),
      stageBgHex: numberToHex(this.stage.palette.bgTop),
      activeReward: null,
      elapsedSeconds: snap.elapsedSeconds,
      waveOrStage: snap.waveOrStage,
      stageTitle: snap.stageTitle,
      enemiesRemaining: snap.enemiesRemaining,
      boss: bossEntity
        ? {
            name: bossEntity.name,
            hp: bossEntity.hp,
            maxHp: bossEntity.maxHp,
          }
        : null,
      pvpRound: snap.pvpRound,
      pvpRoundsToWin: snap.pvpRoundsToWin,
      roundWinnerSlot: snap.roundWinnerSlot,
      xp: snap.xp,
      xpToNext: snap.xpToNext,
      level: snap.level,
      draftPrompt: snap.draftPrompt,
      draftWaitingSlot: snap.draftWaitingSlot,
    });
  }
}
