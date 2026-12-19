import {
  STARTER_SPECIES,
  VECTORMON_DEX,
  VECTORMON_ITEMS,
  VECTORMON_MOVES,
  VECTORMON_SPECIES_MAP,
  VECTORMON_TOWNS,
  WORLD_MAP_NODES,
  WORLD_MAP_NODE_BY_ID,
} from './vectormonData';
import {
  ELEMENT_COLORS,
  STRUGGLE_MOVE,
  attemptCatch,
  calculateMoveDamage,
  computeBadgeMultiplier,
  computeBattleXpYield,
  computeBlackoutMoneyLoss,
  computeEffectiveSpeed,
  computeRunEscapeChance,
  computeStatusChipDamage,
  createVectormonInstance,
  findWaypointRoute,
  formatDirArrow,
  grantXpToInstance,
  healPartyFull,
} from './vectormonLogic';
import type {
  FacingDir,
  MapNpc,
  VectormonHudSnapshot,
  VectormonInstance,
  VectormonItemId,
  VectormonMapDef,
  VectormonModeScreen,
  VectormonOptions,
  VectormonSaveData,
  VectormonSpecies,
  VectormonStatus,
  VectormonTile,
} from './vectormonTypes';
import { VECTORMON_MAPS, isLedgeTile, isSolidTile } from './vectormonWorld';

const SAVE_KEY = 'strikevector_vectormon_save_v1';
const VIEW_W = 320;
const VIEW_H = 288;
const TILE = 24;

export type HandheldButton = 'up' | 'down' | 'left' | 'right' | 'a' | 'b' | 'start' | 'select';

interface BattleState {
  isTrainer: boolean;
  isGymLeader: boolean;
  trainerNpcId?: string;
  trainerName: string;
  trainerTitle?: string;
  prizeMoney: number;
  badgeId?: string;
  badgeName?: string;
  badgeColor?: string;
  enemyTeam: VectormonInstance[];
  enemyIndex: number;
  playerIndex: number;
  phase:
    | 'intro'
    | 'menu'
    | 'moves'
    | 'bag'
    | 'party'
    | 'anim'
    | 'message'
    | 'end';
  cursor: number;
  moveCursor: number;
  bagCursor: number;
  partyCursor: number;
  messageQueue: string[];
  messageText: string;
  messageAfter?: () => void;
  playerLunge: number;
  enemyLunge: number;
  playerFlash: number;
  enemyFlash: number;
  enemyAlpha: number;
  playerAlpha: number;
  ballThrow: number; // 0 = off, >0 anim timer
  ballShakes: number;
  ballCaught: boolean;
  runAttempts: number;
  forcedSwap: boolean;
  lastBallId?: VectormonItemId;
  introSlide: number; // 1 -> 0 smooth slide-in from screen edges
  displayPlayerHp: number;
  displayEnemyHp: number;
  lowHpBeepTimer: number;
}

class RetroSfx {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        try {
          this.ctx = new AC();
        } catch {
          return null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public tone(freq: number, dur = 0.08, type: OscillatorType = 'square', gain = 0.08, endFreq?: number): void {
    const ctx = this.ensure();
    if (!ctx) return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + dur);
      }
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // ignore audio glitches
    }
  }

  public blip(): void { this.tone(660, 0.05, 'square', 0.05, 880); }
  public confirm(): void { this.tone(523, 0.06, 'square', 0.06); setTimeout(() => this.tone(784, 0.08, 'square', 0.06), 55); }
  public cancel(): void { this.tone(360, 0.07, 'triangle', 0.06, 220); }
  public bump(): void { this.tone(110, 0.07, 'square', 0.06, 65); }
  public hit(): void { this.tone(180, 0.12, 'sawtooth', 0.09, 60); }
  public crit(): void { this.tone(240, 0.16, 'sawtooth', 0.11, 45); setTimeout(() => this.tone(920, 0.09, 'square', 0.07, 480), 40); }
  public ballShake(): void { this.tone(420, 0.06, 'square', 0.06, 300); }
  public heal(): void {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => setTimeout(() => this.tone(n, 0.13, 'triangle', 0.07), i * 110));
  }
  public lowHpBeep(): void {
    this.tone(880, 0.06, 'square', 0.032, 740);
  }
  public alert(): void {
    this.tone(920, 0.08, 'square', 0.07, 1180);
  }
  public catchFanfare(): void {
    const notes = [523, 659, 784, 659, 1046];
    notes.forEach((n, i) => setTimeout(() => this.tone(n, 0.12, 'square', 0.065), i * 95));
  }
  public badgeFanfare(): void {
    const notes = [440, 554, 659, 880, 784, 1046];
    notes.forEach((n, i) => setTimeout(() => this.tone(n, 0.15, 'square', 0.07), i * 105));
  }
  public battleStart(): void {
    const notes = [330, 294, 262, 392, 523];
    notes.forEach((n, i) => setTimeout(() => this.tone(n, 0.07, 'square', 0.065), i * 65));
  }
  public ledgeHop(): void {
    this.tone(330, 0.06, 'triangle', 0.07, 520);
    setTimeout(() => this.tone(240, 0.05, 'triangle', 0.05, 180), 80);
  }
  public waypointSet(): void {
    this.tone(587, 0.05, 'square', 0.05);
    setTimeout(() => this.tone(880, 0.07, 'square', 0.05), 50);
  }
  public waypointArrive(): void {
    const notes = [523, 659, 988];
    notes.forEach((n, i) => setTimeout(() => this.tone(n, 0.1, 'triangle', 0.07), i * 85));
  }
  public faint(): void {
    this.tone(260, 0.22, 'sawtooth', 0.07, 75);
  }
  public hpTick(): void {
    this.tone(520, 0.018, 'square', 0.022, 420);
  }
  public destroy(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export function loadVectormonSave(): VectormonSaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as VectormonSaveData;
    if (parsed && parsed.version === 1 && parsed.mapId && VECTORMON_MAPS[parsed.mapId]) {
      return parsed;
    }
  } catch {
    // ignore corrupt save
  }
  return null;
}

function writeVectormonSave(save: VectormonSaveData): void {
  try {
    save.savedAt = new Date().toISOString();
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage quota errors
  }
}

export function clearVectormonSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

const DEFAULT_OPTIONS: VectormonOptions = {
  textSpeed: 'fast',
  battleAnim: true,
  lowEncounters: false,
};

function createFreshSave(): VectormonSaveData {
  return {
    version: 1,
    playerName: 'STRIKER',
    trainerId: Math.floor(10000 + Math.random() * 55000),
    mapId: 'bedroom',
    playerX: 4,
    playerY: 4,
    facing: 'down',
    lastCenterMap: 'home_downstairs',
    lastCenterX: 5,
    lastCenterY: 4,
    starterIndex: null,
    party: [],
    box: [],
    bag: {
      vector_ball: 0,
      ultra_ball: 0,
      potion: 0,
      super_potion: 0,
      revive: 0,
      money: 1000,
    },
    badges: [],
    visitedTowns: ['town_1'],
    visitedRoutes: [],
    pickedItems: [],
    waypointMapId: null,
    options: { ...DEFAULT_OPTIONS },
    seenDex: [],
    caughtDex: [],
    defeatedTrainers: [],
    flags: {},
    battlesWon: 0,
    stepsTaken: 0,
    playTimeSec: 0,
    savedAt: new Date().toISOString(),
  };
}

export interface VectormonEngineOptions {
  canvas: HTMLCanvasElement;
  muted: boolean;
  onHudUpdate: (snapshot: VectormonHudSnapshot) => void;
  onMusicHint?: (hint: VectormonHudSnapshot['musicHint'], townIndex?: number) => void;
}

export class VectormonEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sfx = new RetroSfx();
  private onHudUpdate: (snapshot: VectormonHudSnapshot) => void;
  private onMusicHint?: (hint: VectormonHudSnapshot['musicHint'], townIndex?: number) => void;

  private rafId = 0;
  private lastTs = 0;
  private time = 0;
  private destroyed = false;

  private save: VectormonSaveData;
  private hasExistingSave = false;
  private screen: VectormonModeScreen = 'title';
  private titleCursor = 0;

  // Player smooth movement
  private moving = false;
  private moveFromX = 0;
  private moveFromY = 0;
  private moveToX = 0;
  private moveToY = 0;
  private moveProgress = 0;
  private moveIsHop = false;
  private grassGraceSteps = 0;
  private walkFrame = 0;
  private bumpCooldown = 0;
  private heldDirs = new Set<FacingDir>();

  // Transition flash
  private flashTimer = 0;
  private fadeTimer = 0;

  // Dialog
  private dialogSpeaker = '';
  private dialogQueue: string[] = [];
  private dialogText = '';
  private dialogCharIdx = 0;
  private dialogAfter?: () => void;

  // Menus
  private menuCursor = 0;
  private partyCursor = 0;
  private bagCursor = 0;
  private shopCursor = 0;
  private shopQty = 1;
  private mapCursor = 0;
  private mapActionOpen = false;
  private mapActionCursor = 0;
  private optionsCursor = 0;
  private dexScroll = 0;
  private dexSelected = 0;
  private dexDetailOpen = false;
  private pcMode: 'deposit' | 'withdraw' = 'withdraw';
  private pcCursor = 0;
  private lastMusicHint: VectormonHudSnapshot['musicHint'] = 'title';
  private lastMusicTown = 0;

  // Overworld juice
  private alertNpcId: string | null = null;
  private alertTimer = 0;
  private healAnimTimer = 0;
  private waypointBanner = '';
  private waypointBannerTimer = 0;
  private hpTickTimer = 0;

  // Starter confirm dialog
  private pendingStarterIdx: 0 | 1 | 2 | null = null;

  // Battle
  private battle: BattleState | null = null;

  constructor(opts: VectormonEngineOptions) {
    this.canvas = opts.canvas;
    this.canvas.width = VIEW_W;
    this.canvas.height = VIEW_H;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize Vectormon 2D canvas context');
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;
    this.sfx.muted = opts.muted;
    this.onHudUpdate = opts.onHudUpdate;
    this.onMusicHint = opts.onMusicHint;

    const existing = loadVectormonSave();
    this.hasExistingSave = existing !== null;
    this.save = existing
      ? {
          ...createFreshSave(),
          ...existing,
          visitedRoutes: existing.visitedRoutes ?? [],
          pickedItems: existing.pickedItems ?? [],
          waypointMapId: existing.waypointMapId ?? null,
          options: { ...DEFAULT_OPTIONS, ...(existing.options ?? {}) },
          trainerId: existing.trainerId ?? Math.floor(10000 + Math.random() * 55000),
        }
      : createFreshSave();
    this.titleCursor = 0;

    window.addEventListener('keydown', this.handleKeyDown, { capture: true });
    window.addEventListener('keyup', this.handleKeyUp, { capture: true });

    this.pushHud();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public setMuted(muted: boolean): void {
    this.sfx.muted = muted;
  }

  public startNewGame(): void {
    this.save = createFreshSave();
    this.hasExistingSave = false;
    this.screen = 'overworld';
    this.fadeTimer = 0.35;
    this.sfx.confirm();
    this.openDialog(
      'MOM',
      [
        'Wake up! Prof. Mon called for you today!',
        'Check your bedroom PC for a Potion, then head downstairs to Mom!',
      ],
      undefined,
    );
    this.emitMusic();
    this.pushHud();
  }

  public continueGame(): void {
    const existing = loadVectormonSave();
    if (!existing) {
      this.startNewGame();
      return;
    }
    this.save = {
      ...createFreshSave(),
      ...existing,
      visitedRoutes: existing.visitedRoutes ?? [],
      pickedItems: existing.pickedItems ?? [],
      waypointMapId: existing.waypointMapId ?? null,
      options: { ...DEFAULT_OPTIONS, ...(existing.options ?? {}) },
      trainerId: existing.trainerId ?? Math.floor(10000 + Math.random() * 55000),
    };
    this.screen = 'overworld';
    this.fadeTimer = 0.25;
    this.sfx.confirm();
    this.emitMusic();
    this.pushHud();
  }

  public toggleStartMenu(): void {
    if (this.screen === 'overworld') {
      this.screen = 'menu';
      this.menuCursor = 0;
      this.sfx.blip();
      this.pushHud();
    } else if (
      this.screen === 'menu' ||
      this.screen === 'party' ||
      this.screen === 'bag' ||
      this.screen === 'dex' ||
      this.screen === 'map' ||
      this.screen === 'card' ||
      this.screen === 'options' ||
      this.screen === 'pc' ||
      this.screen === 'shop'
    ) {
      this.mapActionOpen = false;
      this.dexDetailOpen = false;
      this.screen = 'overworld';
      this.sfx.cancel();
      this.pushHud();
    }
  }

  public openWorldMap(): void {
    if (this.screen === 'overworld' || this.screen === 'menu') {
      this.mapActionOpen = false;
      this.mapCursor = this.getCurrentWorldNodeIndex();
      this.screen = 'map';
      this.sfx.blip();
      this.pushHud();
    } else if (this.screen === 'map') {
      this.mapActionOpen = false;
      this.screen = 'overworld';
      this.sfx.cancel();
      this.pushHud();
    }
  }

  private getCurrentWorldNodeIndex(): number {
    const map = this.getCurrentMap();
    const direct = WORLD_MAP_NODES.findIndex((n) => n.mapId === map.id);
    if (direct >= 0) return direct;
    if (map.townIndex) {
      const byTown = WORLD_MAP_NODES.findIndex(
        (n) => n.kind === 'town' && n.townIndex === map.townIndex,
      );
      if (byTown >= 0) return byTown;
    }
    return 0;
  }

  public quickHealAndSave(): void {
    if (this.save.party.length > 0) {
      healPartyFull(this.save.party);
      this.sfx.heal();
    }
    writeVectormonSave(this.save);
    this.hasExistingSave = true;
    this.pushHud();
  }

  public destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.handleKeyDown, { capture: true });
    window.removeEventListener('keyup', this.handleKeyUp, { capture: true });
    this.sfx.destroy();
  }

  // ---------------------------------------------------------------------------
  // INPUT HANDLING (Keyboard + Virtual Handheld Buttons)
  // ---------------------------------------------------------------------------
  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    const isGameKey =
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'KeyZ' ||
      code === 'KeyX' ||
      code === 'KeyM' ||
      code === 'Enter' ||
      code === 'Space' ||
      code === 'Backspace' ||
      code === 'Tab' ||
      code === 'Escape';

    if (!isGameKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();

    if (
      e.repeat &&
      (code === 'Enter' ||
        code === 'Space' ||
        code === 'KeyZ' ||
        code === 'KeyX' ||
        code === 'KeyM' ||
        code === 'Escape' ||
        code === 'Tab')
    ) {
      return;
    }

    if (code === 'ArrowUp' || code === 'KeyW') {
      this.heldDirs.add('up');
      this.onDirTap('up');
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.heldDirs.add('down');
      this.onDirTap('down');
    } else if (code === 'ArrowLeft' || code === 'KeyA') {
      this.heldDirs.add('left');
      this.onDirTap('left');
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      this.heldDirs.add('right');
      this.onDirTap('right');
    } else if (code === 'KeyZ' || code === 'Enter' || code === 'Space') {
      this.pressA();
    } else if (code === 'KeyX' || code === 'Backspace') {
      this.pressB();
    } else if (code === 'KeyM') {
      this.openWorldMap();
    } else if (code === 'Escape' || code === 'Tab') {
      this.pressStart();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    if (code === 'ArrowUp' || code === 'KeyW') this.heldDirs.delete('up');
    if (code === 'ArrowDown' || code === 'KeyS') this.heldDirs.delete('down');
    if (code === 'ArrowLeft' || code === 'KeyA') this.heldDirs.delete('left');
    if (code === 'ArrowRight' || code === 'KeyD') this.heldDirs.delete('right');
  };

  public pressButton(btn: HandheldButton): void {
    if (btn === 'up' || btn === 'down' || btn === 'left' || btn === 'right') {
      this.onDirTap(btn);
      if (this.screen === 'overworld') {
        this.tryStep(btn);
      }
    } else if (btn === 'a') {
      this.pressA();
    } else if (btn === 'b') {
      this.pressB();
    } else if (btn === 'start') {
      this.pressStart();
    } else if (btn === 'select') {
      this.openWorldMap();
    }
  }

  public holdDir(dir: FacingDir, active: boolean): void {
    if (active) {
      this.heldDirs.add(dir);
      this.onDirTap(dir);
    } else {
      this.heldDirs.delete(dir);
    }
  }

  private getMapActionOptions(): string[] {
    const node = WORLD_MAP_NODES[this.mapCursor];
    if (!node) return ['CANCEL'];
    const visitedTown = node.kind === 'town' && this.save.visitedTowns.includes(node.mapId);
    const isWaypoint = this.save.waypointMapId === node.mapId;
    const opts: string[] = [];
    opts.push(isWaypoint ? 'CLEAR WP' : 'SET WAYPOINT');
    if (visitedTown) opts.push('FLY HERE');
    opts.push('CANCEL');
    return opts;
  }

  private onDirTap(dir: FacingDir): void {
    if (this.screen === 'title') {
      if (this.hasExistingSave && (dir === 'up' || dir === 'down')) {
        this.titleCursor = this.titleCursor === 0 ? 1 : 0;
        this.sfx.blip();
      }
      return;
    }

    if (this.screen === 'menu') {
      const count = 7;
      if (dir === 'up') this.menuCursor = (this.menuCursor + count - 1) % count;
      if (dir === 'down') this.menuCursor = (this.menuCursor + 1) % count;
      this.sfx.blip();
      return;
    }

    if (this.screen === 'party') {
      const len = Math.max(1, this.save.party.length);
      if (dir === 'up') this.partyCursor = (this.partyCursor + len - 1) % len;
      if (dir === 'down') this.partyCursor = (this.partyCursor + 1) % len;
      this.sfx.blip();
      return;
    }

    if (this.screen === 'bag') {
      const items = this.getItemIds();
      if (dir === 'up') this.bagCursor = (this.bagCursor + items.length - 1) % items.length;
      if (dir === 'down') this.bagCursor = (this.bagCursor + 1) % items.length;
      this.sfx.blip();
      return;
    }

    if (this.screen === 'shop') {
      const items = this.getItemIds();
      if (dir === 'up') {
        this.shopCursor = (this.shopCursor + items.length - 1) % items.length;
        this.shopQty = 1;
      } else if (dir === 'down') {
        this.shopCursor = (this.shopCursor + 1) % items.length;
        this.shopQty = 1;
      } else if (dir === 'left') {
        this.shopQty = Math.max(1, this.shopQty - 1);
      } else if (dir === 'right') {
        this.shopQty = Math.min(9, this.shopQty + 1);
      }
      this.sfx.blip();
      return;
    }

    if (this.screen === 'map') {
      if (this.mapActionOpen) {
        const opts = this.getMapActionOptions();
        if (dir === 'up') this.mapActionCursor = (this.mapActionCursor + opts.length - 1) % opts.length;
        if (dir === 'down') this.mapActionCursor = (this.mapActionCursor + 1) % opts.length;
        this.sfx.blip();
        return;
      }
      const total = WORLD_MAP_NODES.length;
      if (dir === 'left' || dir === 'down') this.mapCursor = (this.mapCursor + total - 1) % total;
      if (dir === 'right' || dir === 'up') this.mapCursor = (this.mapCursor + 1) % total;
      this.sfx.blip();
      return;
    }

    if (this.screen === 'options') {
      const opts = this.save.options ?? DEFAULT_OPTIONS;
      if (dir === 'up') this.optionsCursor = (this.optionsCursor + 3) % 4;
      else if (dir === 'down') this.optionsCursor = (this.optionsCursor + 1) % 4;
      else if (dir === 'left' || dir === 'right') {
        if (this.optionsCursor === 0) {
          const speeds: VectormonOptions['textSpeed'][] = ['slow', 'mid', 'fast'];
          const idx = speeds.indexOf(opts.textSpeed);
          const next = dir === 'right' ? (idx + 1) % 3 : (idx + 2) % 3;
          this.save.options = { ...opts, textSpeed: speeds[next] };
          writeVectormonSave(this.save);
        } else if (this.optionsCursor === 1) {
          this.save.options = { ...opts, battleAnim: !opts.battleAnim };
          writeVectormonSave(this.save);
        } else if (this.optionsCursor === 2) {
          this.save.options = { ...opts, lowEncounters: !opts.lowEncounters };
          writeVectormonSave(this.save);
        }
      }
      this.sfx.blip();
      return;
    }

    if (this.screen === 'dex') {
      if (this.dexDetailOpen) {
        if (dir === 'up' || dir === 'left') {
          this.dexSelected = Math.max(0, this.dexSelected - 1);
        } else if (dir === 'down' || dir === 'right') {
          this.dexSelected = Math.min(VECTORMON_DEX.length - 1, this.dexSelected + 1);
        }
        this.dexScroll = Math.max(0, Math.min(VECTORMON_DEX.length - 9, this.dexSelected - 4));
        this.sfx.blip();
        return;
      }
      if (dir === 'up') this.dexSelected = Math.max(0, this.dexSelected - 1);
      if (dir === 'down') this.dexSelected = Math.min(VECTORMON_DEX.length - 1, this.dexSelected + 1);
      if (dir === 'left') this.dexSelected = Math.max(0, this.dexSelected - 10);
      if (dir === 'right') this.dexSelected = Math.min(VECTORMON_DEX.length - 1, this.dexSelected + 10);
      if (this.dexSelected < this.dexScroll) this.dexScroll = this.dexSelected;
      if (this.dexSelected >= this.dexScroll + 9) this.dexScroll = this.dexSelected - 8;
      this.sfx.blip();
      return;
    }

    if (this.screen === 'pc') {
      if (dir === 'left' || dir === 'right') {
        this.pcMode = this.pcMode === 'withdraw' ? 'deposit' : 'withdraw';
        this.pcCursor = 0;
        this.sfx.blip();
        return;
      }
      const listLen = Math.max(1, this.pcMode === 'withdraw' ? this.save.box.length : this.save.party.length);
      if (dir === 'up') this.pcCursor = (this.pcCursor + listLen - 1) % listLen;
      if (dir === 'down') this.pcCursor = (this.pcCursor + 1) % listLen;
      this.sfx.blip();
      return;
    }

    if (this.screen === 'battle' && this.battle) {
      const b = this.battle;
      if (b.phase === 'menu') {
        if (dir === 'left' || dir === 'right') b.cursor ^= 1;
        if (dir === 'up' || dir === 'down') b.cursor ^= 2;
        this.sfx.blip();
      } else if (b.phase === 'moves') {
        const len = Math.max(1, this.getPlayerLead().moves.length);
        if (dir === 'up' || dir === 'left') b.moveCursor = (b.moveCursor + len - 1) % len;
        if (dir === 'down' || dir === 'right') b.moveCursor = (b.moveCursor + 1) % len;
        this.sfx.blip();
      } else if (b.phase === 'bag') {
        const items = this.getItemIds();
        if (dir === 'up') b.bagCursor = (b.bagCursor + items.length - 1) % items.length;
        if (dir === 'down') b.bagCursor = (b.bagCursor + 1) % items.length;
        this.sfx.blip();
      } else if (b.phase === 'party') {
        const len = Math.max(1, this.save.party.length);
        if (dir === 'up') b.partyCursor = (b.partyCursor + len - 1) % len;
        if (dir === 'down') b.partyCursor = (b.partyCursor + 1) % len;
        this.sfx.blip();
      }
    }
  }

  private pressStart(): void {
    if (this.screen === 'title') {
      if (this.hasExistingSave && this.titleCursor === 0) this.continueGame();
      else this.startNewGame();
      return;
    }
    this.toggleStartMenu();
  }

  private pressB(): void {
    if (this.screen === 'dialog') {
      this.advanceDialog();
      return;
    }
    if (this.screen === 'dex' && this.dexDetailOpen) {
      this.dexDetailOpen = false;
      this.sfx.cancel();
      return;
    }
    if (this.screen === 'map' && this.mapActionOpen) {
      this.mapActionOpen = false;
      this.sfx.cancel();
      return;
    }
    if (
      this.screen === 'menu' ||
      this.screen === 'party' ||
      this.screen === 'bag' ||
      this.screen === 'dex' ||
      this.screen === 'map' ||
      this.screen === 'card' ||
      this.screen === 'options' ||
      this.screen === 'pc' ||
      this.screen === 'shop'
    ) {
      this.screen =
        this.screen === 'party' ||
        this.screen === 'bag' ||
        this.screen === 'dex' ||
        this.screen === 'map' ||
        this.screen === 'card' ||
        this.screen === 'options'
          ? 'menu'
          : 'overworld';
      this.sfx.cancel();
      this.pushHud();
      return;
    }
    if (this.screen === 'battle' && this.battle) {
      if (this.battle.phase === 'moves' || this.battle.phase === 'bag' || (this.battle.phase === 'party' && !this.battle.forcedSwap)) {
        this.battle.phase = 'menu';
        this.sfx.cancel();
      }
    }
  }

  private pressA(): void {
    if (this.screen === 'title') {
      if (this.hasExistingSave && this.titleCursor === 0) this.continueGame();
      else this.startNewGame();
      return;
    }

    if (this.screen === 'hall_of_fame') {
      this.screen = 'overworld';
      this.sfx.confirm();
      this.pushHud();
      return;
    }

    if (this.screen === 'dialog') {
      this.advanceDialog();
      return;
    }

    if (this.screen === 'overworld') {
      if (!this.moving) this.interactAhead();
      return;
    }

    if (this.screen === 'menu') {
      this.sfx.confirm();
      if (this.menuCursor === 0) {
        this.dexDetailOpen = false;
        this.screen = 'dex';
      } else if (this.menuCursor === 1) {
        this.partyCursor = 0;
        this.screen = 'party';
      } else if (this.menuCursor === 2) {
        this.bagCursor = 0;
        this.screen = 'bag';
      } else if (this.menuCursor === 3) {
        this.screen = 'card';
      } else if (this.menuCursor === 4) {
        this.mapActionOpen = false;
        this.mapCursor = this.getCurrentWorldNodeIndex();
        this.screen = 'map';
      } else if (this.menuCursor === 5) {
        writeVectormonSave(this.save);
        this.hasExistingSave = true;
        const mins = Math.floor(this.save.playTimeSec / 60);
        this.openDialog(
          'SAVE',
          [
            `${this.save.playerName} saved the game!`,
            `Badges: ${this.save.badges.length}/10 · Dex: ${this.save.caughtDex.length} · Time: ${Math.floor(mins / 60)}h ${mins % 60}m`,
          ],
          () => {
            this.screen = 'overworld';
          },
        );
      } else {
        this.optionsCursor = 0;
        this.screen = 'options';
      }
      this.pushHud();
      return;
    }

    if (this.screen === 'dex') {
      const sp = VECTORMON_DEX[this.dexSelected];
      if (sp && this.save.seenDex.includes(sp.id)) {
        this.dexDetailOpen = !this.dexDetailOpen;
        this.sfx.confirm();
      } else {
        this.sfx.bump();
      }
      return;
    }

    if (this.screen === 'options') {
      const opts = this.save.options ?? DEFAULT_OPTIONS;
      if (this.optionsCursor === 0) {
        const speeds: VectormonOptions['textSpeed'][] = ['slow', 'mid', 'fast'];
        this.save.options = { ...opts, textSpeed: speeds[(speeds.indexOf(opts.textSpeed) + 1) % 3] };
        this.sfx.blip();
      } else if (this.optionsCursor === 1) {
        this.save.options = { ...opts, battleAnim: !opts.battleAnim };
        this.sfx.blip();
      } else if (this.optionsCursor === 2) {
        this.save.options = { ...opts, lowEncounters: !opts.lowEncounters };
        this.sfx.blip();
      } else {
        this.save.waypointMapId = null;
        this.waypointBanner = 'Waypoint cleared';
        this.waypointBannerTimer = 1.6;
        this.sfx.cancel();
      }
      writeVectormonSave(this.save);
      this.pushHud();
      return;
    }

    if (this.screen === 'party') {
      if (this.save.party.length > 1 && this.partyCursor > 0) {
        const chosen = this.save.party[this.partyCursor];
        if (chosen.hp > 0) {
          this.save.party.splice(this.partyCursor, 1);
          this.save.party.unshift(chosen);
          this.partyCursor = 0;
          this.sfx.confirm();
        } else {
          this.sfx.bump();
        }
      }
      this.pushHud();
      return;
    }

    if (this.screen === 'bag') {
      const id = this.getItemIds()[this.bagCursor];
      this.useBagItemOverworld(id);
      return;
    }

    if (this.screen === 'shop') {
      const id = this.getItemIds()[this.shopCursor];
      const def = VECTORMON_ITEMS[id];
      const req = def.minBadges ?? 0;
      if (this.save.badges.length < req) {
        this.sfx.bump();
        return;
      }
      const total = def.price * this.shopQty;
      if (this.save.bag.money >= total) {
        this.save.bag.money -= total;
        this.save.bag[id] += this.shopQty;
        this.sfx.confirm();
        writeVectormonSave(this.save);
        this.pushHud();
      } else {
        this.sfx.bump();
      }
      return;
    }

    if (this.screen === 'map') {
      const node = WORLD_MAP_NODES[this.mapCursor];
      if (!node) return;
      if (!this.mapActionOpen) {
        this.mapActionOpen = true;
        this.mapActionCursor = 0;
        this.sfx.blip();
        return;
      }
      const opts = this.getMapActionOptions();
      const chosen = opts[this.mapActionCursor];
      if (chosen === 'SET WAYPOINT') {
        this.save.waypointMapId = node.mapId;
        this.waypointBanner = `Waypoint: ${node.label}`;
        this.waypointBannerTimer = 2.2;
        this.mapActionOpen = false;
        this.sfx.waypointSet();
        writeVectormonSave(this.save);
        this.pushHud();
      } else if (chosen === 'CLEAR WP') {
        this.save.waypointMapId = null;
        this.waypointBanner = 'Waypoint cleared';
        this.waypointBannerTimer = 1.6;
        this.mapActionOpen = false;
        this.sfx.cancel();
        writeVectormonSave(this.save);
        this.pushHud();
      } else if (chosen === 'FLY HERE') {
        const town = VECTORMON_TOWNS.find((t) => t.mapId === node.mapId);
        if (town) {
          this.mapActionOpen = false;
          this.warpTo(town.mapId, 4, town.index === 1 ? 13 : 6, 'down');
          this.screen = 'overworld';
          this.sfx.confirm();
        }
      } else {
        this.mapActionOpen = false;
        this.sfx.cancel();
      }
      return;
    }

    if (this.screen === 'pc') {
      this.handlePcBoxAction();
      return;
    }

    if (this.screen === 'battle' && this.battle) {
      this.handleBattleConfirm();
    }
  }

  private handlePcBoxAction(): void {
    if (this.pcMode === 'withdraw') {
      if (this.save.box.length === 0 || this.save.party.length >= 6) {
        this.sfx.bump();
        return;
      }
      const idx = Math.max(0, Math.min(this.save.box.length - 1, this.pcCursor));
      const [mon] = this.save.box.splice(idx, 1);
      if (mon) {
        mon.hp = mon.maxHp;
        mon.atkStage = 0;
        mon.defStage = 0;
        mon.status = null;
        for (const s of mon.moves) s.pp = s.maxPp;
        this.save.party.push(mon);
        this.pcCursor = Math.min(idx, Math.max(0, this.save.box.length - 1));
        this.sfx.confirm();
        writeVectormonSave(this.save);
        this.pushHud();
      }
    } else {
      if (this.save.party.length <= 1) {
        this.sfx.bump();
        return;
      }
      const idx = Math.max(0, Math.min(this.save.party.length - 1, this.pcCursor));
      const [mon] = this.save.party.splice(idx, 1);
      if (mon) {
        mon.hp = mon.maxHp;
        mon.atkStage = 0;
        mon.defStage = 0;
        mon.status = null;
        for (const s of mon.moves) s.pp = s.maxPp;
        this.save.box.push(mon);
        this.pcCursor = Math.min(idx, Math.max(0, this.save.party.length - 1));
        this.sfx.confirm();
        writeVectormonSave(this.save);
        this.pushHud();
      }
    }
  }

  private getItemIds(): VectormonItemId[] {
    return ['vector_ball', 'ultra_ball', 'potion', 'super_potion', 'revive'];
  }

  private useBagItemOverworld(id: VectormonItemId): void {
    const def = VECTORMON_ITEMS[id];
    if (def.category === 'ball') {
      this.sfx.bump();
      this.openDialog('BAG', ['Vector Balls can only be thrown at wild Vectormon in battle!'], () => {
        this.screen = 'bag';
      });
      return;
    }
    if (this.save.bag[id] <= 0 || this.save.party.length === 0) {
      this.sfx.bump();
      return;
    }
    const target =
      id === 'revive'
        ? this.save.party.find((m) => m.hp <= 0)
        : this.save.party.find((m) => m.hp > 0 && m.hp < m.maxHp);
    if (!target) {
      this.sfx.bump();
      this.openDialog('BAG', ['No Vectormon needs that item right now!'], () => {
        this.screen = 'bag';
      });
      return;
    }
    this.save.bag[id] -= 1;
    if (id === 'revive') {
      target.hp = Math.max(1, Math.floor(target.maxHp * 0.5));
    } else if (id === 'super_potion') {
      target.hp = Math.min(target.maxHp, target.hp + 85);
    } else {
      target.hp = Math.min(target.maxHp, target.hp + 35);
    }
    this.sfx.heal();
    this.openDialog('BAG', [`Used ${def.name} on ${target.nickname}!`], () => {
      this.screen = 'overworld';
    });
    this.pushHud();
  }

  // ---------------------------------------------------------------------------
  // DIALOG
  // ---------------------------------------------------------------------------
  private openDialog(speaker: string, lines: string[], after?: () => void): void {
    this.screen = 'dialog';
    this.dialogSpeaker = speaker;
    this.dialogQueue = lines.slice();
    this.dialogText = this.dialogQueue.shift() ?? '';
    this.dialogCharIdx = 0;
    this.dialogAfter = after;
    this.pushHud();
  }

  private advanceDialog(): void {
    if (this.dialogCharIdx < this.dialogText.length) {
      this.dialogCharIdx = this.dialogText.length;
      return;
    }
    if (this.dialogQueue.length > 0) {
      this.dialogText = this.dialogQueue.shift() ?? '';
      this.dialogCharIdx = 0;
      this.sfx.blip();
      return;
    }
    const after = this.dialogAfter;
    this.dialogAfter = undefined;
    if (after) {
      after();
    } else {
      this.screen = 'overworld';
    }
    this.pushHud();
  }

  // ---------------------------------------------------------------------------
  // OVERWORLD MOVEMENT & INTERACTIONS
  // ---------------------------------------------------------------------------
  private getCurrentMap(): VectormonMapDef {
    return VECTORMON_MAPS[this.save.mapId] ?? VECTORMON_MAPS.bedroom;
  }

  private isNpcVisible(npc: MapNpc): boolean {
    if (npc.role === 'item_ball' && this.save.pickedItems?.includes(npc.id)) return false;
    if (npc.hideIfFlag && this.save.flags[npc.hideIfFlag]) return false;
    if (npc.showIfFlag && !this.save.flags[npc.showIfFlag]) return false;
    return true;
  }

  private getNpcAt(map: VectormonMapDef, x: number, y: number): MapNpc | undefined {
    return map.npcs.find((n) => n.x === x && n.y === y && this.isNpcVisible(n));
  }

  private dirOffset(dir: FacingDir): [number, number] {
    if (dir === 'up') return [0, -1];
    if (dir === 'down') return [0, 1];
    if (dir === 'left') return [-1, 0];
    return [1, 0];
  }

  private tryStep(dir: FacingDir): void {
    if (this.moving || this.screen !== 'overworld') return;
    this.save.facing = dir;
    const map = this.getCurrentMap();
    const [dx, dy] = this.dirOffset(dir);
    const nx = this.save.playerX + dx;
    const ny = this.save.playerY + dy;

    if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) {
      this.bump();
      return;
    }

    // Check blocker NPC
    const npc = this.getNpcAt(map, nx, ny);
    if (npc) {
      this.bump();
      if (npc.blocksUntilFlag && !this.save.flags[npc.blocksUntilFlag]) {
        if (map.id === 'town_1' && npc.id === 't1_guard') {
          this.triggerProfMonInterception();
        } else {
          this.openDialog(npc.name, npc.dialog);
        }
      }
      return;
    }

    // Classic Red/Blue one-way cliff ledge hop (southward only!)
    const tile = map.tiles[ny][nx];
    if (isLedgeTile(tile)) {
      const landY = ny + 1;
      if (
        dir === 'down' &&
        landY < map.height &&
        !isSolidTile(map.tiles[landY][nx]) &&
        !this.getNpcAt(map, nx, landY)
      ) {
        this.moving = true;
        this.moveIsHop = true;
        this.moveFromX = this.save.playerX;
        this.moveFromY = this.save.playerY;
        this.moveToX = nx;
        this.moveToY = landY;
        this.moveProgress = 0;
        this.sfx.ledgeHop();
        return;
      }
      this.bump();
      return;
    }

    // Allow stepping directly onto door/warp tiles
    const warp = map.warps.find((w) => w.x === nx && w.y === ny);
    if (isSolidTile(tile) && !warp) {
      this.bump();
      return;
    }

    this.moving = true;
    this.moveIsHop = false;
    this.moveFromX = this.save.playerX;
    this.moveFromY = this.save.playerY;
    this.moveToX = nx;
    this.moveToY = ny;
    this.moveProgress = 0;
  }

  private bump(): void {
    if (this.bumpCooldown <= 0) {
      this.sfx.bump();
      this.bumpCooldown = 0.25;
    }
  }

  private completeStep(): void {
    this.moving = false;
    this.moveIsHop = false;
    this.save.playerX = this.moveToX;
    this.save.playerY = this.moveToY;
    this.save.stepsTaken += 1;
    this.walkFrame ^= 1;
    if (this.grassGraceSteps > 0) this.grassGraceSteps -= 1;

    const map = this.getCurrentMap();
    const warp = map.warps.find((w) => w.x === this.save.playerX && w.y === this.save.playerY);
    if (warp) {
      this.warpTo(warp.toMap, warp.toX, warp.toY, warp.facing ?? this.save.facing);
      return;
    }

    // Classic Red/Blue Route 1 Prof. Mon interception if trying to leave Town 1 without a starter!
    if (
      map.id === 'town_1' &&
      !this.save.flags.got_starter &&
      this.save.playerX >= 16 &&
      (this.save.playerY === 7 || this.save.playerY === 8)
    ) {
      this.triggerProfMonInterception();
      return;
    }

    // Rival Kai ambush inside Prof. Mon's Lab after getting starter!
    if (
      map.id === 'prof_lab' &&
      this.save.flags.got_starter &&
      !this.save.flags.beat_rival_lab &&
      this.save.playerY >= 7
    ) {
      const kai = map.npcs.find((n) => n.id === 'rival_kai');
      if (kai) {
        this.showNpcAlert(kai.id, () => this.startRivalBattle(kai));
        return;
      }
    }

    // Trainer line-of-sight challenge on routes/gyms
    for (const npc of map.npcs) {
      if ((npc.role === 'trainer' || npc.role === 'gym_leader') && this.isNpcVisible(npc)) {
        if (this.save.defeatedTrainers.includes(npc.id)) continue;
        const range = npc.sightRange ?? 2;
        const dx = this.save.playerX - npc.x;
        const dy = this.save.playerY - npc.y;
        const inFront =
          (npc.facing === 'down' && dx === 0 && dy > 0 && dy <= range) ||
          (npc.facing === 'up' && dx === 0 && dy < 0 && dy >= -range) ||
          (npc.facing === 'left' && dy === 0 && dx < 0 && dx >= -range) ||
          (npc.facing === 'right' && dy === 0 && dx > 0 && dx <= range);
        if (inFront && this.save.party.some((m) => m.hp > 0)) {
          this.showNpcAlert(npc.id, () => this.triggerTrainerNpc(npc));
          return;
        }
      }
    }

    // Wild grass encounters (with brief post-battle grace & Options multiplier!)
    const tile = map.tiles[this.save.playerY][this.save.playerX];
    const baseRate = map.encounterRate ?? 0.18;
    const rate = this.save.options?.lowEncounters ? baseRate * 0.45 : baseRate;
    if (
      this.grassGraceSteps <= 0 &&
      tile === 'tall_grass' &&
      map.wildPool &&
      map.wildPool.length > 0 &&
      this.save.party.some((m) => m.hp > 0) &&
      Math.random() < rate
    ) {
      this.startWildBattle(map);
    }
  }

  private warpTo(mapId: string, x: number, y: number, facing: FacingDir): void {
    const dest = VECTORMON_MAPS[mapId];
    if (!dest) return;
    this.save.mapId = mapId;
    this.save.playerX = x;
    this.save.playerY = y;
    this.save.facing = facing;
    this.fadeTimer = 0.22;
    this.moving = false;
    this.moveIsHop = false;

    if (dest.kind === 'town' && !this.save.visitedTowns.includes(dest.id)) {
      this.save.visitedTowns.push(dest.id);
      writeVectormonSave(this.save);
    }
    if (dest.kind === 'route') {
      if (!this.save.visitedRoutes) this.save.visitedRoutes = [];
      if (!this.save.visitedRoutes.includes(dest.id)) {
        this.save.visitedRoutes.push(dest.id);
        writeVectormonSave(this.save);
      }
    }
    if (dest.kind === 'center') {
      this.save.lastCenterMap = dest.id;
      this.save.lastCenterX = 5;
      this.save.lastCenterY = 4;
    }

    // Waypoint arrival check!
    if (this.save.waypointMapId && this.save.waypointMapId === dest.id) {
      const node = WORLD_MAP_NODE_BY_ID[dest.id];
      this.save.waypointMapId = null;
      this.waypointBanner = `Arrived: ${node?.label ?? dest.name}!`;
      this.waypointBannerTimer = 2.6;
      this.sfx.waypointArrive();
      writeVectormonSave(this.save);
    }

    this.emitMusic();
    this.pushHud();
  }

  private interactAhead(): void {
    const map = this.getCurrentMap();
    const [dx, dy] = this.dirOffset(this.save.facing);
    let tx = this.save.playerX + dx;
    let ty = this.save.playerY + dy;

    let npc = this.getNpcAt(map, tx, ty);
    // Allow talking to Nurse Joy / Mart Clerk across a counter!
    if (!npc && map.tiles[ty]?.[tx] === 'counter') {
      tx += dx;
      ty += dy;
      npc = this.getNpcAt(map, tx, ty);
    }

    // Check Bedroom PC (classic free Potion withdrawal + PC box access)
    const lookTile = map.tiles[this.save.playerY + dy]?.[this.save.playerX + dx];
    if (lookTile === 'pc') {
      if (map.id === 'bedroom' && !this.save.flags.pc_potion_taken) {
        this.save.flags.pc_potion_taken = true;
        this.save.bag.potion += 1;
        this.sfx.catchFanfare();
        writeVectormonSave(this.save);
        this.openDialog('VECTOR PC', [
          'STRIKER turned on the PC!',
          'Withdrew 1x Potion from item storage!',
        ]);
        return;
      }
      if (this.save.party.length > 0) {
        this.pcMode = this.save.box.length > 0 ? 'withdraw' : 'deposit';
        this.pcCursor = 0;
        this.screen = 'pc';
        this.sfx.confirm();
        this.pushHud();
      } else {
        this.openDialog('VECTOR PC', [
          `VectorDex Network: ${VECTORMON_DEX.length} Boss Vectormon registered!`,
          'Pick a starter at Prof. Mon’s Lab to unlock Box Storage.',
        ]);
      }
      return;
    }

    if (!npc) {
      return;
    }

    // Ground Item Ball pickup!
    if (npc.role === 'item_ball' && npc.itemReward) {
      if (!this.save.pickedItems) this.save.pickedItems = [];
      this.save.pickedItems.push(npc.id);
      const { itemId, qty } = npc.itemReward;
      this.save.bag[itemId] += qty;
      const def = VECTORMON_ITEMS[itemId];
      this.sfx.catchFanfare();
      writeVectormonSave(this.save);
      this.openDialog('ITEM FOUND', [
        `${this.save.playerName} found ${qty}x ${def.name}!`,
        `${this.save.playerName} put the ${def.name} in the BAG.`,
      ]);
      return;
    }

    if (npc.role === 'mom') {
      if (this.save.party.length > 0) {
        healPartyFull(this.save.party);
        this.sfx.heal();
        writeVectormonSave(this.save);
        this.openDialog('MOM', [
          'Welcome home! Take a quick nap—your team looks tired!',
          'All your Vectormon are back at full health. Be safe out there!',
        ]);
      } else {
        this.openDialog('MOM', npc.dialog);
      }
      return;
    }

    if (npc.role === 'prof_mon') {
      const lines = this.save.flags.got_starter && npc.defeatedDialog ? npc.defeatedDialog : npc.dialog;
      this.openDialog(npc.name, lines);
      return;
    }

    if (npc.role === 'starter_ball' && npc.starterIndex !== undefined) {
      if (this.save.flags.got_starter) {
        this.openDialog('PROF. MON', ['Yuh already got a strong starter, bredrin!']);
        return;
      }
      const sp = STARTER_SPECIES[npc.starterIndex];
      this.pendingStarterIdx = npc.starterIndex;
      this.openDialog(
        'PROF. MON',
        [
          `Ah, ${sp.name} [${sp.type}]! "${sp.quote}"`,
          `Press A again to choose ${sp.name} as your first Vectormon!`,
        ],
        () => {
          this.confirmStarterChoice();
        },
      );
      return;
    }

    if (npc.role === 'rival') {
      if (!this.save.flags.got_starter) {
        this.openDialog('RIVAL KAI', ['Hurry up and pick your starter so we can battle!']);
      } else if (!this.save.flags.beat_rival_lab) {
        this.startRivalBattle(npc);
      } else {
        this.openDialog('RIVAL KAI', npc.defeatedDialog ?? npc.dialog);
      }
      return;
    }

    if (npc.role === 'nurse') {
      this.openDialog('NURSE JOY', npc.dialog, () => {
        if (this.save.party.length > 0) {
          healPartyFull(this.save.party);
          this.healAnimTimer = 1.45;
          this.sfx.heal();
        }
        this.save.lastCenterMap = map.id;
        this.save.lastCenterX = 5;
        this.save.lastCenterY = 4;
        writeVectormonSave(this.save);
        this.openDialog('NURSE JOY', ['All healed up! We hope to see you again!']);
      });
      return;
    }

    if (npc.role === 'mart') {
      this.sfx.blip();
      this.shopCursor = 0;
      this.screen = 'shop';
      this.pushHud();
      return;
    }

    if (npc.role === 'trainer' || npc.role === 'gym_leader') {
      if (this.save.defeatedTrainers.includes(npc.id)) {
        this.openDialog(npc.name, npc.defeatedDialog ?? npc.dialog);
      } else if (this.save.party.some((m) => m.hp > 0)) {
        this.triggerTrainerNpc(npc);
      } else {
        this.openDialog(npc.name, ['Heal your Vectormon at the V-Center first!']);
      }
      return;
    }

    const lines = npc.blocksUntilFlag && this.save.flags[npc.blocksUntilFlag] && npc.defeatedDialog
      ? npc.defeatedDialog
      : npc.dialog;
    this.openDialog(npc.name, lines);
  }

  private triggerProfMonInterception(): void {
    this.sfx.alert();
    this.alertNpcId = 't1_guard';
    this.alertTimer = 0.5;
    this.openDialog(
      'PROF. MON',
      [
        'Hey! Wait! Don’t go out dere yet!',
        'Wild STRIKEVECTOR bosses live in di tall grass—it’s unsafe without a Vectormon!',
        'Come with me to mi Lab, bredrin!',
      ],
      () => {
        this.warpTo('prof_lab', 5, 6, 'up');
        this.openDialog('PROF. MON', [
          'Pick one of dem three Vector Balls on di table pon di right!',
          'Each starter hold a legendary boss ready fi battle!',
        ]);
      },
    );
  }

  private showNpcAlert(npcId: string, after: () => void): void {
    this.sfx.alert();
    this.alertNpcId = npcId;
    this.alertTimer = 0.45;
    window.setTimeout(() => {
      if (this.destroyed) return;
      this.alertNpcId = null;
      after();
    }, 360);
  }

  private confirmStarterChoice(): void {
    const idx = this.pendingStarterIdx;
    this.pendingStarterIdx = null;
    if (idx === null || this.save.flags.got_starter) return;

    const sp = STARTER_SPECIES[idx];
    const starterMon = createVectormonInstance(sp, 6, VECTORMON_MOVES);
    this.save.starterIndex = idx;
    this.save.party = [starterMon];
    this.save.flags.got_starter = true;
    // Actually grant Prof. Mon's starter kit just like Oak's Poké Balls + VectorDex!
    this.save.bag.vector_ball += 8;
    this.save.bag.ultra_ball += 2;
    this.save.bag.potion += 4;
    this.save.bag.super_potion += 1;
    this.save.bag.revive += 1;
    this.markSeen(sp.id, true);
    this.sfx.catchFanfare();
    writeVectormonSave(this.save);
    this.hasExistingSave = true;

    this.openDialog('PROF. MON', [
      `Big up! You received ${sp.name} (Lv.6)!`,
      'Take dis VectorDex, 8 Vector Balls, 2 Ultra V-Balls, Potions & a Revive—One Love!',
      'Try heading south and Rival Kai gonna challenge yuh!',
    ]);
    this.pushHud();
  }

  private startRivalBattle(kai: MapNpc): void {
    const playerIdx = this.save.starterIndex ?? 0;
    const counterIdx = ((playerIdx + 1) % 3) as 0 | 1 | 2;
    const sp = STARTER_SPECIES[counterIdx];
    this.openDialog(kai.name, kai.dialog, () => {
      this.beginBattle({
        isTrainer: true,
        isGymLeader: false,
        trainerNpcId: kai.id,
        trainerName: kai.name,
        prizeMoney: kai.prizeMoney ?? 350,
        enemyTeam: [createVectormonInstance(sp, 5, VECTORMON_MOVES)],
      });
    });
  }

  private triggerTrainerNpc(npc: MapNpc): void {
    if (!npc.trainerTeam || npc.trainerTeam.length === 0) return;
    const team = npc.trainerTeam
      .map((slot) => {
        const sp = VECTORMON_SPECIES_MAP[slot.speciesId] ?? VECTORMON_DEX[0];
        return createVectormonInstance(sp, slot.level, VECTORMON_MOVES);
      });
    this.openDialog(npc.name, npc.dialog, () => {
      this.beginBattle({
        isTrainer: true,
        isGymLeader: npc.role === 'gym_leader',
        trainerNpcId: npc.id,
        trainerName: npc.name,
        prizeMoney: npc.prizeMoney ?? 400,
        badgeId: npc.badgeId,
        badgeName: npc.badgeName,
        badgeColor: npc.badgeColor,
        enemyTeam: team,
      });
    });
  }

  private startWildBattle(map: VectormonMapDef): void {
    const pool = map.wildPool ?? [];
    if (pool.length === 0) return;
    const pickedId = pool[Math.floor(Math.random() * pool.length)];
    const sp = VECTORMON_SPECIES_MAP[pickedId] ?? VECTORMON_DEX[0];
    const minLv = map.wildMinLv ?? 3;
    const maxLv = map.wildMaxLv ?? 6;
    const lv = minLv + Math.floor(Math.random() * (maxLv - minLv + 1));
    const shiny = Math.random() < 0.03;

    this.beginBattle({
      isTrainer: false,
      isGymLeader: false,
      trainerName: 'WILD',
      prizeMoney: 0,
      enemyTeam: [createVectormonInstance(sp, lv, VECTORMON_MOVES, undefined, shiny)],
    });
  }

  private markSeen(speciesId: string, caught: boolean): void {
    if (!this.save.seenDex.includes(speciesId)) this.save.seenDex.push(speciesId);
    if (caught && !this.save.caughtDex.includes(speciesId)) this.save.caughtDex.push(speciesId);
  }

  // ---------------------------------------------------------------------------
  // BATTLE ENGINE (Red/Blue Classic Loop)
  // ---------------------------------------------------------------------------
  private beginBattle(opts: {
    isTrainer: boolean;
    isGymLeader: boolean;
    trainerNpcId?: string;
    trainerName: string;
    prizeMoney: number;
    badgeId?: string;
    badgeName?: string;
    badgeColor?: string;
    enemyTeam: VectormonInstance[];
  }): void {
    const firstAlive = this.save.party.findIndex((m) => m.hp > 0);
    if (firstAlive < 0) return;

    this.flashTimer = 0.45;
    this.sfx.battleStart();
    for (const m of this.save.party) {
      m.atkStage = 0;
      m.defStage = 0;
    }

    const foe = opts.enemyTeam[0];
    this.markSeen(foe.speciesId, false);
    const foeSp = VECTORMON_SPECIES_MAP[foe.speciesId];

    this.battle = {
      ...opts,
      enemyIndex: 0,
      playerIndex: firstAlive,
      phase: 'message',
      cursor: 0,
      moveCursor: 0,
      bagCursor: 0,
      partyCursor: firstAlive,
      messageQueue: [],
      messageText: opts.isTrainer
        ? `${opts.trainerName} sent out ${foe.nickname}!`
        : `Wild ${foe.nickname}${foe.shiny ? ' ★' : ''} appeared!`,
      messageAfter: () => {
        if (this.battle) this.battle.phase = 'menu';
      },
      playerLunge: 0,
      enemyLunge: 0,
      playerFlash: 0,
      enemyFlash: 0,
      enemyAlpha: 1,
      playerAlpha: 1,
      ballThrow: 0,
      ballShakes: 0,
      ballCaught: false,
      runAttempts: 0,
      forcedSwap: false,
      introSlide: 1,
      displayPlayerHp: this.save.party[firstAlive].hp,
      displayEnemyHp: foe.hp,
      lowHpBeepTimer: 0,
    };

    if (foeSp && !opts.isTrainer) {
      this.battle.messageQueue.push(`${foe.nickname}: "${foeSp.quote}"`);
    } else if (foeSp && opts.isGymLeader) {
      this.battle.messageQueue.push(`${opts.trainerName}: "${foeSp.quote}"`);
    }

    this.screen = 'battle';
    this.emitMusic();
    this.pushHud();
  }

  private getPlayerLead(): VectormonInstance {
    const b = this.battle;
    return this.save.party[b ? b.playerIndex : 0] ?? this.save.party[0];
  }

  private getEnemyLead(): VectormonInstance {
    const b = this.battle!;
    return b.enemyTeam[b.enemyIndex];
  }

  private battleSay(lines: string[], after?: () => void): void {
    if (!this.battle) return;
    this.battle.phase = 'message';
    this.battle.messageQueue = lines.slice();
    this.battle.messageText = this.battle.messageQueue.shift() ?? '';
    this.battle.messageAfter = after;
  }

  private handleBattleConfirm(): void {
    const b = this.battle;
    if (!b) return;

    if (b.phase === 'message') {
      if (b.messageQueue.length > 0) {
        b.messageText = b.messageQueue.shift() ?? '';
        this.sfx.blip();
      } else {
        const after = b.messageAfter;
        b.messageAfter = undefined;
        if (after) after();
        else b.phase = 'menu';
      }
      return;
    }

    if (b.phase === 'menu') {
      this.sfx.confirm();
      if (b.cursor === 0) {
        b.moveCursor = 0;
        b.phase = 'moves';
      } else if (b.cursor === 1) {
        b.bagCursor = 0;
        b.phase = 'bag';
      } else if (b.cursor === 2) {
        b.partyCursor = b.playerIndex;
        b.forcedSwap = false;
        b.phase = 'party';
      } else {
        this.tryRun();
      }
      return;
    }

    if (b.phase === 'moves') {
      const lead = this.getPlayerLead();
      const anyPpLeft = lead.moves.some((m) => m.pp > 0);
      if (!anyPpLeft) {
        this.executeBattleTurn(STRUGGLE_MOVE.id);
        return;
      }
      const slot = lead.moves[b.moveCursor];
      if (!slot || slot.pp <= 0) {
        this.sfx.bump();
        return;
      }
      this.executeBattleTurn(slot.moveId);
      return;
    }

    if (b.phase === 'bag') {
      const itemId = this.getItemIds()[b.bagCursor];
      this.useBattleItem(itemId);
      return;
    }

    if (b.phase === 'party') {
      const chosen = this.save.party[b.partyCursor];
      if (!chosen || chosen.hp <= 0 || b.partyCursor === b.playerIndex) {
        this.sfx.bump();
        return;
      }
      b.playerIndex = b.partyCursor;
      b.displayPlayerHp = chosen.hp;
      b.forcedSwap = false;
      this.sfx.confirm();
      this.battleSay([`Go! ${chosen.nickname}!`], () => {
        if (!this.battle) return;
        if (this.battle.enemyTeam[this.battle.enemyIndex].hp > 0) {
          this.performEnemyAttack(() => {
            this.finishTurnCheck();
          });
        } else {
          this.battle.phase = 'menu';
        }
      });
    }
  }

  private tryRun(): void {
    const b = this.battle!;
    if (b.isTrainer) {
      this.sfx.bump();
      this.battleSay(['No running from a trainer battle!'], () => {
        if (this.battle) this.battle.phase = 'menu';
      });
      return;
    }
    const p = this.getPlayerLead();
    const e = this.getEnemyLead();
    const chance = computeRunEscapeChance(p.spd, e.spd, b.runAttempts);
    b.runAttempts += 1;
    if (Math.random() < chance) {
      this.sfx.cancel();
      this.battleSay(['Got away safely!'], () => {
        this.endBattle(false);
      });
    } else {
      this.sfx.bump();
      this.battleSay(['Couldn’t escape!'], () => {
        this.performEnemyAttack(() => this.finishTurnCheck());
      });
    }
  }

  private useBattleItem(itemId: VectormonItemId): void {
    const b = this.battle!;
    const def = VECTORMON_ITEMS[itemId];
    if (this.save.bag[itemId] <= 0) {
      this.sfx.bump();
      return;
    }
    if (def.category === 'ball') {
      if (b.isTrainer) {
        this.sfx.bump();
        this.battleSay(['You can’t catch another trainer’s Vectormon!'], () => {
          if (this.battle) this.battle.phase = 'menu';
        });
        return;
      }
      this.save.bag[itemId] -= 1;
      const foe = this.getEnemyLead();
      const foeSp = VECTORMON_SPECIES_MAP[foe.speciesId];
      const mult = itemId === 'ultra_ball' ? 2.0 : 1.0;
      const result = attemptCatch(foe, foeSp, mult);
      b.ballThrow = 1.65;
      b.ballShakes = result.shakes;
      b.ballCaught = result.caught;
      b.lastBallId = itemId;
      b.phase = 'anim';
      this.sfx.ballShake();
      setTimeout(() => {
        if (this.destroyed || !this.battle) return;
        if (result.caught) {
          this.sfx.catchFanfare();
          this.markSeen(foe.speciesId, true);
          let storageNote = `${foe.nickname} joined your party!`;
          if (this.save.party.length < 6) {
            this.save.party.push({ ...foe, atkStage: 0, defStage: 0 });
          } else {
            this.save.box.push({ ...foe, atkStage: 0, defStage: 0 });
            storageNote = `${foe.nickname} was sent to your Vector PC!`;
          }
          writeVectormonSave(this.save);
          this.battleSay(
            [
              `Gotcha! ${foe.nickname} was caught!`,
              storageNote,
            ],
            () => this.endBattle(true),
          );
        } else {
          this.battle.enemyAlpha = 1;
          this.battleSay(
            [
              result.shakes >= 2
                ? `Aargh! Almost had ${foe.nickname}!`
                : `${foe.nickname} broke free!`,
            ],
            () => this.performEnemyAttack(() => this.finishTurnCheck()),
          );
        }
      }, 1150);
      return;
    }

    // Healing item
    const target =
      itemId === 'revive'
        ? this.save.party.find((m) => m.hp <= 0)
        : this.getPlayerLead();
    if (!target || (itemId === 'revive' && target.hp > 0) || (itemId !== 'revive' && target.hp >= target.maxHp)) {
      this.sfx.bump();
      this.battleSay(['It won’t have any effect!'], () => {
        if (this.battle) this.battle.phase = 'bag';
      });
      return;
    }
    this.save.bag[itemId] -= 1;
    if (itemId === 'revive') target.hp = Math.max(1, Math.floor(target.maxHp * 0.5));
    else if (itemId === 'super_potion') target.hp = Math.min(target.maxHp, target.hp + 85);
    else target.hp = Math.min(target.maxHp, target.hp + 35);
    this.sfx.heal();
    this.battleSay([`Used ${def.name} on ${target.nickname}!`], () => {
      this.performEnemyAttack(() => this.finishTurnCheck());
    });
  }

  private executeBattleTurn(playerMoveId: string): void {
    const p = this.getPlayerLead();
    const e = this.getEnemyLead();

    const slot = p.moves.find((m) => m.moveId === playerMoveId);
    if (slot) slot.pp = Math.max(0, slot.pp - 1);

    const pSpd = computeEffectiveSpeed(p);
    const eSpd = computeEffectiveSpeed(e);
    const playerFirst = pSpd === eSpd ? Math.random() < 0.5 : pSpd > eSpd;
    if (playerFirst) {
      this.performPlayerAttack(playerMoveId, () => {
        if (!this.battle) return;
        if (e.hp <= 0) {
          this.handleEnemyFaint();
        } else {
          this.performEnemyAttack(() => this.applyEndOfTurnStatus());
        }
      });
    } else {
      this.performEnemyAttack(() => {
        if (!this.battle) return;
        if (p.hp <= 0) {
          this.finishTurnCheck();
        } else {
          this.performPlayerAttack(playerMoveId, () => {
            if (!this.battle) return;
            if (e.hp <= 0) this.handleEnemyFaint();
            else this.applyEndOfTurnStatus();
          });
        }
      });
    }
  }

  private applyStatusEffectMove(
    target: VectormonInstance,
    effect: 'status_psn' | 'status_brn' | 'status_prz',
    label: string,
    msgs: string[],
  ): void {
    const statusMap: Record<'status_psn' | 'status_brn' | 'status_prz', VectormonStatus> = {
      status_psn: 'PSN',
      status_brn: 'BRN',
      status_prz: 'PRZ',
    };
    if (target.status) {
      msgs.push('But it failed!');
    } else {
      target.status = statusMap[effect];
      msgs.push(`${target.nickname} ${label}`);
    }
    this.sfx.blip();
  }

  private applyEndOfTurnStatus(): void {
    const b = this.battle;
    if (!b) return;
    const p = this.getPlayerLead();
    const e = this.getEnemyLead();
    const msgs: string[] = [];

    const pChip = computeStatusChipDamage(p);
    if (p.hp > 0 && pChip > 0) {
      p.hp = Math.max(0, p.hp - pChip);
      msgs.push(`${p.nickname} is hurt by ${p.status === 'BRN' ? 'burn' : 'poison'}!`);
    }
    const eChip = computeStatusChipDamage(e);
    if (e.hp > 0 && eChip > 0) {
      e.hp = Math.max(0, e.hp - eChip);
      msgs.push(`${e.nickname} is hurt by ${e.status === 'BRN' ? 'burn' : 'poison'}!`);
    }

    if (msgs.length > 0) {
      this.sfx.hit();
      this.battleSay(msgs, () => this.finishTurnCheck());
    } else {
      this.finishTurnCheck();
    }
  }

  private performPlayerAttack(moveId: string, done: () => void): void {
    const b = this.battle!;
    const p = this.getPlayerLead();
    const e = this.getEnemyLead();
    const pSp = VECTORMON_SPECIES_MAP[p.speciesId];
    const eSp = VECTORMON_SPECIES_MAP[e.speciesId];

    // Classic Red/Blue 25% full paralysis skip!
    if (p.status === 'PRZ' && Math.random() < 0.25) {
      this.sfx.bump();
      this.battleSay([`${p.nickname} is fully paralyzed!`, 'It can’t move!'], done);
      return;
    }

    const move =
      moveId === STRUGGLE_MOVE.id
        ? STRUGGLE_MOVE
        : (VECTORMON_MOVES[moveId] ?? VECTORMON_MOVES.vector_jab);

    const msgs: string[] = [`${p.nickname} used ${move.name}!`];
    b.playerLunge = this.save.options?.battleAnim === false ? 0 : 1;

    if (move.effect) {
      if (move.effect === 'heal') {
        p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.4));
        this.sfx.heal();
        msgs.push(move.effectLabel ?? 'Recovered HP!');
      } else if (move.effect === 'buff_atk') {
        p.atkStage = Math.min(6, p.atkStage + 1);
        this.sfx.blip();
        msgs.push(move.effectLabel ?? 'ATK rose!');
      } else if (move.effect === 'buff_def') {
        p.defStage = Math.min(6, p.defStage + 1);
        this.sfx.blip();
        msgs.push(move.effectLabel ?? 'DEF rose!');
      } else if (move.effect === 'debuff_def') {
        e.defStage = Math.max(-6, e.defStage - 1);
        this.sfx.blip();
        msgs.push(move.effectLabel ?? 'Foe DEF fell!');
      } else if (
        move.effect === 'status_psn' ||
        move.effect === 'status_brn' ||
        move.effect === 'status_prz'
      ) {
        this.applyStatusEffectMove(e, move.effect, move.effectLabel ?? 'was afflicted!', msgs);
      }
    } else {
      const badgeBoost = computeBadgeMultiplier(this.save.badges.length);
      const res = calculateMoveDamage(p, pSp, e, eSp, move, Math.random, badgeBoost);
      if (!res.hit) {
        msgs.push('But it missed!');
      } else {
        e.hp = Math.max(0, e.hp - res.damage);
        b.enemyFlash = this.save.options?.battleAnim === false ? 0 : 0.25;
        if (res.critical) {
          this.sfx.crit();
          msgs.push('A critical hit!');
        } else {
          this.sfx.hit();
        }
        if (move.id === STRUGGLE_MOVE.id) {
          const recoil = Math.max(1, Math.round(p.maxHp * 0.25));
          p.hp = Math.max(0, p.hp - recoil);
          msgs.push(`${p.nickname} is hit with recoil!`);
        } else if (res.effectiveness > 1.2) {
          msgs.push('It’s super effective!');
        } else if (res.effectiveness < 0.85) {
          msgs.push('Not very effective...');
        }
      }
    }
    this.battleSay(msgs, done);
  }

  private performEnemyAttack(done: () => void): void {
    const b = this.battle!;
    const p = this.getPlayerLead();
    const e = this.getEnemyLead();
    const pSp = VECTORMON_SPECIES_MAP[p.speciesId];
    const eSp = VECTORMON_SPECIES_MAP[e.speciesId];

    if (e.status === 'PRZ' && Math.random() < 0.25) {
      this.sfx.bump();
      this.battleSay([`${e.nickname} is fully paralyzed!`, 'It can’t move!'], done);
      return;
    }

    const pick = e.moves[Math.floor(Math.random() * e.moves.length)] ?? e.moves[0];
    const move = VECTORMON_MOVES[pick.moveId] ?? VECTORMON_MOVES.vector_jab;

    const msgs: string[] = [`${e.nickname} used ${move.name}!`];
    b.enemyLunge = this.save.options?.battleAnim === false ? 0 : 1;

    if (move.effect) {
      if (move.effect === 'heal') {
        e.hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * 0.35));
        msgs.push(move.effectLabel ?? 'Recovered HP!');
        this.sfx.blip();
      } else if (move.effect === 'buff_atk') {
        e.atkStage = Math.min(6, e.atkStage + 1);
        msgs.push(move.effectLabel ?? 'ATK rose!');
        this.sfx.blip();
      } else if (move.effect === 'buff_def') {
        e.defStage = Math.min(6, e.defStage + 1);
        msgs.push(move.effectLabel ?? 'DEF rose!');
        this.sfx.blip();
      } else if (move.effect === 'debuff_def') {
        p.defStage = Math.max(-6, p.defStage - 1);
        msgs.push(move.effectLabel ?? 'Foe DEF fell!');
        this.sfx.blip();
      } else if (
        move.effect === 'status_psn' ||
        move.effect === 'status_brn' ||
        move.effect === 'status_prz'
      ) {
        this.applyStatusEffectMove(p, move.effect, move.effectLabel ?? 'was afflicted!', msgs);
      }
    } else {
      const res = calculateMoveDamage(e, eSp, p, pSp, move);
      if (!res.hit) {
        msgs.push('But it missed!');
      } else {
        p.hp = Math.max(0, p.hp - res.damage);
        b.playerFlash = this.save.options?.battleAnim === false ? 0 : 0.25;
        if (res.critical) {
          this.sfx.crit();
          msgs.push('A critical hit!');
        } else {
          this.sfx.hit();
        }
        if (res.effectiveness > 1.2) msgs.push('It’s super effective!');
        else if (res.effectiveness < 0.85) msgs.push('Not very effective...');
      }
    }
    this.battleSay(msgs, done);
  }

  private handleEnemyFaint(): void {
    const b = this.battle!;
    const e = this.getEnemyLead();
    const p = this.getPlayerLead();
    const pSp = VECTORMON_SPECIES_MAP[p.speciesId];
    b.enemyAlpha = 0.2;
    this.sfx.faint();

    const xp = computeBattleXpYield(e, b.isTrainer);
    const lvRes = grantXpToInstance(p, pSp, xp);
    const lines = [
      `${e.nickname} fainted!`,
      `${p.nickname} gained ${xp} XP!`,
    ];
    if (lvRes.leveledUp > 0) {
      this.sfx.catchFanfare();
      lines.push(`${p.nickname} grew to Lv.${lvRes.newLevel}! (+${lvRes.hpGain} HP)`);
    }

    // Next enemy in trainer team?
    const nextIdx = b.enemyIndex + 1;
    if (nextIdx < b.enemyTeam.length) {
      this.battleSay(lines, () => {
        if (!this.battle) return;
        this.battle.enemyIndex = nextIdx;
        this.battle.enemyAlpha = 1;
        this.battle.introSlide = this.save.options?.battleAnim === false ? 0 : 0.7;
        const nextFoe = this.battle.enemyTeam[nextIdx];
        this.battle.displayEnemyHp = nextFoe.hp;
        this.markSeen(nextFoe.speciesId, false);
        this.battleSay([`${this.battle.trainerName} sent out ${nextFoe.nickname}!`], () => {
          if (this.battle) this.battle.phase = 'menu';
        });
      });
      return;
    }

    // Victory!
    this.save.battlesWon += 1;
    if (b.isTrainer && b.trainerNpcId) {
      if (!this.save.defeatedTrainers.includes(b.trainerNpcId)) {
        this.save.defeatedTrainers.push(b.trainerNpcId);
      }
      if (b.trainerNpcId === 'rival_kai') {
        this.save.flags.beat_rival_lab = true;
      }
      const reward = b.prizeMoney;
      this.save.bag.money += reward;
      lines.push(`Defeated ${b.trainerName}! Won $${reward}!`);

      if (b.badgeId && !this.save.badges.includes(b.badgeId)) {
        this.save.badges.push(b.badgeId);
        this.sfx.badgeFanfare();
        lines.push(`Earned the ${b.badgeName ?? 'Gym Badge'}!`);
      }
    }

    const wonChampion = b.badgeId === 'badge_crown';
    writeVectormonSave(this.save);
    this.battleSay(lines, () => {
      this.endBattle(true, wonChampion);
    });
  }

  private finishTurnCheck(): void {
    const b = this.battle;
    if (!b) return;
    const p = this.getPlayerLead();
    const e = this.getEnemyLead();

    if (e.hp <= 0) {
      this.handleEnemyFaint();
      return;
    }
    if (p.hp <= 0) {
      this.sfx.faint();
      const nextAlive = this.save.party.findIndex((m) => m.hp > 0);
      if (nextAlive < 0) {
        const dropped = computeBlackoutMoneyLoss(this.save.bag.money);
        this.save.bag.money = Math.max(0, this.save.bag.money - dropped);
        const lines = [`${p.nickname} fainted!`, `${this.save.playerName} is out of usable Vectormon!`, `${this.save.playerName} blacked out!`];
        if (dropped > 0) lines.push(`${this.save.playerName} dropped $${dropped}!`);
        lines.push('Returning to the last Vectormon-Center...');
        this.battleSay(lines, () => {
          healPartyFull(this.save.party);
          this.warpTo(
            this.save.lastCenterMap,
            this.save.lastCenterX,
            this.save.lastCenterY,
            'up',
          );
          this.endBattle(false);
        });
      } else {
        this.battleSay([`${p.nickname} fainted! Choose another Vectormon!`], () => {
          if (!this.battle) return;
          this.battle.forcedSwap = true;
          this.battle.partyCursor = nextAlive;
          this.battle.phase = 'party';
        });
      }
      return;
    }
    b.phase = 'menu';
  }

  private endBattle(_won: boolean, hallOfFame = false): void {
    this.battle = null;
    this.grassGraceSteps = 2;
    this.screen = hallOfFame ? 'hall_of_fame' : 'overworld';
    this.fadeTimer = 0.25;
    writeVectormonSave(this.save);
    this.emitMusic();
    this.pushHud();
  }

  // ---------------------------------------------------------------------------
  // HUD & MUSIC SYNC
  // ---------------------------------------------------------------------------
  private emitMusic(): void {
    const map = this.getCurrentMap();
    let hint: VectormonHudSnapshot['musicHint'] = map.musicHint;
    if (this.screen === 'title' || this.screen === 'hall_of_fame') {
      hint = 'title';
    } else if (this.screen === 'battle' && this.battle) {
      hint = this.battle.isGymLeader ? 'gym_battle' : 'battle';
    }
    const townIdx = map.townIndex ?? 1;
    if (hint !== this.lastMusicHint || townIdx !== this.lastMusicTown) {
      this.lastMusicHint = hint;
      this.lastMusicTown = townIdx;
      this.onMusicHint?.(hint, townIdx);
    }
  }

  private getActiveWaypointGuidance(): {
    name: string | null;
    shortName: string | null;
    hops: number;
    direction: FacingDir | null;
    nextMapId: string | null;
    nextWarp: { x: number; y: number } | null;
    path: string[];
  } {
    const wpId = this.save.waypointMapId;
    if (!wpId || !VECTORMON_MAPS[wpId]) {
      return {
        name: null,
        shortName: null,
        hops: 0,
        direction: null,
        nextMapId: null,
        nextWarp: null,
        path: [],
      };
    }
    const route = findWaypointRoute(this.save.mapId, wpId, VECTORMON_MAPS);
    const node = WORLD_MAP_NODE_BY_ID[wpId];
    return {
      name: node?.label ?? VECTORMON_MAPS[wpId].name,
      shortName: node?.shortLabel ?? VECTORMON_MAPS[wpId].name.slice(0, 6),
      hops: route?.hops ?? 0,
      direction: route?.direction ?? null,
      nextMapId: route?.nextMapId ?? null,
      nextWarp: route?.nextWarp ? { x: route.nextWarp.x, y: route.nextWarp.y } : null,
      path: route?.path ?? [],
    };
  }

  private computeNextObjective(): string {
    if (!this.save.flags.got_starter) {
      if (this.save.mapId === 'bedroom' && !this.save.flags.pc_potion_taken) {
        return 'Check bedroom PC for a Potion, then go downstairs';
      }
      if (this.save.mapId === 'bedroom' || this.save.mapId === 'home_downstairs') {
        return 'Say hi to Mom & exit south to New Vector Town';
      }
      return 'Visit Prof. Mon’s Lab (NE) to pick your starter';
    }
    if (!this.save.flags.beat_rival_lab) {
      return 'Battle Rival Kai inside Prof. Mon’s Lab';
    }
    const nextTown = VECTORMON_TOWNS.find((t) => !this.save.badges.includes(t.badgeId));
    if (!nextTown) {
      return 'All 10 Badges earned! Complete the 323-Boss VectorDex';
    }
    return `Next Badge: ${nextTown.badgeName} (${nextTown.name} · ${nextTown.leaderName})`;
  }

  private pushHud(): void {
    const map = this.getCurrentMap();
    const lead = this.save.party[0];
    const wp = this.getActiveWaypointGuidance();
    this.onHudUpdate({
      screen: this.screen,
      mapName: map.name,
      mapId: map.id,
      townIndex: map.townIndex,
      playerName: this.save.playerName,
      money: this.save.bag.money,
      badgeCount: this.save.badges.length,
      badges: [...this.save.badges],
      partyCount: this.save.party.length,
      boxCount: this.save.box.length,
      leadName: lead?.nickname ?? 'No Starter',
      leadLv: lead?.level ?? 0,
      leadHp: lead?.hp ?? 0,
      leadMaxHp: lead?.maxHp ?? 0,
      seenCount: this.save.seenDex.length,
      caughtCount: this.save.caughtDex.length,
      totalSpecies: VECTORMON_DEX.length,
      hasStarter: Boolean(this.save.flags.got_starter),
      visitedTowns: [...this.save.visitedTowns],
      battlesWon: this.save.battlesWon,
      musicHint: this.lastMusicHint,
      saveExists: this.hasExistingSave,
      starterSelectedName:
        this.save.starterIndex !== null ? STARTER_SPECIES[this.save.starterIndex]?.name : undefined,
      nextObjective: this.computeNextObjective(),
      waypointName: wp.name,
      waypointHops: wp.hops,
      waypointDir: wp.direction,
    });
  }

  // ---------------------------------------------------------------------------
  // MAIN LOOP (requestAnimationFrame)
  // ---------------------------------------------------------------------------
  private loop = (ts: number): void => {
    if (this.destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.time += dt;

    if (this.screen !== 'title') {
      this.save.playTimeSec += dt;
    }
    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.fadeTimer > 0) this.fadeTimer -= dt;
    if (this.alertTimer > 0) this.alertTimer = Math.max(0, this.alertTimer - dt);
    if (this.healAnimTimer > 0) this.healAnimTimer = Math.max(0, this.healAnimTimer - dt);
    if (this.waypointBannerTimer > 0) {
      this.waypointBannerTimer = Math.max(0, this.waypointBannerTimer - dt);
    }

    // Dialog typewriter honoring Red/Blue Text Speed option!
    if (this.screen === 'dialog' && this.dialogCharIdx < this.dialogText.length) {
      const spdOpt = this.save.options?.textSpeed ?? 'fast';
      const cps = spdOpt === 'slow' ? 28 : spdOpt === 'mid' ? 54 : 98;
      this.dialogCharIdx = Math.min(this.dialogText.length, this.dialogCharIdx + dt * cps);
    }

    // Overworld smooth stepping / ledge hopping
    if (this.screen === 'overworld') {
      if (this.moving) {
        this.moveProgress += dt * (this.moveIsHop ? 3.8 : 5.8);
        if (this.moveProgress >= 1) {
          this.completeStep();
        }
      } else if (this.heldDirs.size > 0) {
        const dirs = Array.from(this.heldDirs);
        this.tryStep(dirs[dirs.length - 1]);
      }
    }

    // Battle anim decay + smooth Red/Blue HP drain + tick & low-HP chime
    if (this.battle) {
      const b = this.battle;
      b.introSlide =
        this.save.options?.battleAnim === false ? 0 : Math.max(0, b.introSlide - dt * 2.1);
      b.playerLunge = Math.max(0, b.playerLunge - dt * 5);
      b.enemyLunge = Math.max(0, b.enemyLunge - dt * 5);
      b.playerFlash = Math.max(0, b.playerFlash - dt);
      b.enemyFlash = Math.max(0, b.enemyFlash - dt);
      if (b.ballThrow > 0) {
        b.ballThrow = Math.max(0, b.ballThrow - dt);
        b.enemyAlpha = b.ballThrow > 0.35 ? 0 : b.ballCaught ? 0 : 1;
      }

      const pLead = this.getPlayerLead();
      const eLead = this.getEnemyLead();
      let draining = false;
      const drainSpeed = Math.max(24, pLead.maxHp * 0.9) * dt;
      if (Math.abs(b.displayPlayerHp - pLead.hp) <= drainSpeed) b.displayPlayerHp = pLead.hp;
      else {
        b.displayPlayerHp += b.displayPlayerHp < pLead.hp ? drainSpeed : -drainSpeed;
        draining = true;
      }

      const eDrain = Math.max(24, eLead.maxHp * 0.9) * dt;
      if (Math.abs(b.displayEnemyHp - eLead.hp) <= eDrain) b.displayEnemyHp = eLead.hp;
      else {
        b.displayEnemyHp += b.displayEnemyHp < eLead.hp ? eDrain : -eDrain;
        draining = true;
      }

      if (draining) {
        this.hpTickTimer -= dt;
        if (this.hpTickTimer <= 0) {
          this.sfx.hpTick();
          this.hpTickTimer = 0.085;
        }
      }

      if (b.phase === 'menu' && pLead.hp > 0 && pLead.hp / Math.max(1, pLead.maxHp) < 0.22) {
        b.lowHpBeepTimer -= dt;
        if (b.lowHpBeepTimer <= 0) {
          this.sfx.lowHpBeep();
          b.lowHpBeepTimer = 1.05;
        }
      } else {
        b.lowHpBeepTimer = 0.25;
      }
    }

    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  // ---------------------------------------------------------------------------
  // RENDERING (Crisp Full-Color 320x288 GBC / Game Gear Pixel Art)
  // ---------------------------------------------------------------------------
  private render(): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    if (this.screen === 'title') {
      this.renderTitleScreen(ctx);
      return;
    }

    if (this.screen === 'battle' && this.battle) {
      this.renderBattle(ctx, this.battle);
      return;
    }

    if (this.screen === 'hall_of_fame') {
      this.renderHallOfFame(ctx);
      return;
    }

    this.renderOverworld(ctx);

    if (this.screen === 'dialog') this.renderDialogBox(ctx);
    else if (this.screen === 'menu') this.renderStartMenu(ctx);
    else if (this.screen === 'party') this.renderPartyScreen(ctx);
    else if (this.screen === 'bag') this.renderBagScreen(ctx, false);
    else if (this.screen === 'shop') this.renderBagScreen(ctx, true);
    else if (this.screen === 'dex') this.renderDexScreen(ctx);
    else if (this.screen === 'map') this.renderMapScreen(ctx);
    else if (this.screen === 'card') this.renderTrainerCard(ctx);
    else if (this.screen === 'options') this.renderOptionsScreen(ctx);
    else if (this.screen === 'pc') this.renderPcBoxScreen(ctx);

    if (this.fadeTimer > 0) {
      ctx.fillStyle = `rgba(6, 10, 18, ${Math.min(1, this.fadeTimer * 4)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (this.flashTimer > 0) {
      // Classic Red/Blue alternating horizontal curtain bars
      const bars = 12;
      const barH = Math.ceil(VIEW_H / bars);
      const prog = Math.max(0, Math.min(1, this.flashTimer / 0.45));
      ctx.fillStyle = Math.sin(this.flashTimer * 42) > 0 ? 'rgba(255,255,255,0.8)' : '#0f172a';
      for (let i = 0; i < bars; i += 1) {
        const w = Math.round(VIEW_W * (1 - prog * 0.45));
        const x = i % 2 === 0 ? 0 : VIEW_W - w;
        ctx.fillRect(x, i * barH, w, barH);
      }
    }
  }

  private renderTitleScreen(ctx: CanvasRenderingContext2D): void {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, '#102042');
    grad.addColorStop(0.55, '#1b3668');
    grad.addColorStop(1, '#09111f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Subtle retro scanlines
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    for (let y = 0; y < VIEW_H; y += 4) ctx.fillRect(0, y, VIEW_W, 1);

    // Title Banner
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 30px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('VECTORMON', VIEW_W / 2, 54);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(42, 62, 114, 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(164, 62, 114, 4);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('FULL COLOR HANDHELD EDITION · 323 BOSSES', VIEW_W / 2, 79);

    // Cycle starter showcase sprites!
    const showcaseIdx = Math.floor(this.time * 0.65) % 3;
    const sp = STARTER_SPECIES[showcaseIdx];
    const bob = Math.sin(this.time * 4) * 4;
    this.drawVectormonSprite(ctx, sp, VIEW_W / 2, 146 + bob, 1.35, false, false);

    ctx.fillStyle = ELEMENT_COLORS[sp.type];
    ctx.font = 'bold 11px monospace';
    ctx.fillText(`${sp.name} · ${sp.type}`, VIEW_W / 2, 198);

    // Menu box
    const boxY = 212;
    this.drawBox(ctx, 74, boxY, 172, this.hasExistingSave ? 54 : 38);
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px monospace';
    if (this.hasExistingSave) {
      ctx.fillStyle = '#0f172a';
      ctx.fillText(`${this.titleCursor === 0 ? '▶ ' : '  '}CONTINUE`, 94, boxY + 21);
      ctx.fillText(`${this.titleCursor === 1 ? '▶ ' : '  '}NEW GAME`, 94, boxY + 41);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillText('▶ START ADVENTURE', 90, boxY + 24);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '9px monospace';
    ctx.fillText('PRESS A / ENTER TO BEGIN', VIEW_W / 2, 280);
  }

  private renderOverworld(ctx: CanvasRenderingContext2D): void {
    const map = this.getCurrentMap();
    const px = this.moving
      ? this.moveFromX + (this.moveToX - this.moveFromX) * this.moveProgress
      : this.save.playerX;
    const py = this.moving
      ? this.moveFromY + (this.moveToY - this.moveFromY) * this.moveProgress
      : this.save.playerY;

    const camX = px * TILE - VIEW_W / 2 + TILE / 2;
    const camY = py * TILE - VIEW_H / 2 + TILE / 2;

    ctx.fillStyle = map.palette.treeDark;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Draw visible tiles
    for (let row = 0; row < map.height; row += 1) {
      for (let col = 0; col < map.width; col += 1) {
        const sx = Math.round(col * TILE - camX);
        const sy = Math.round(row * TILE - camY);
        if (sx < -TILE || sy < -TILE || sx > VIEW_W || sy > VIEW_H) continue;
        this.drawTile(ctx, map.tiles[row][col], sx, sy, col, row, map.palette);
      }
    }

    // Building Labels in Towns
    if (map.kind === 'town') {
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      if (map.id === 'town_1') {
        this.drawSignLabel(ctx, 4 * TILE - camX + 12, 2 * TILE - camY + 6, 'HOME', '#0f172a', '#fde047');
        this.drawSignLabel(ctx, 14.5 * TILE - camX + 12, 2 * TILE - camY + 6, 'LAB', '#0f172a', '#38bdf8');
        this.drawSignLabel(ctx, 4 * TILE - camX + 12, 9 * TILE - camY + 6, 'V-CTR', '#fff', '#dc2626');
        this.drawSignLabel(ctx, 14 * TILE - camX + 12, 9 * TILE - camY + 6, 'GYM 1', '#0f172a', '#facc15');
      } else {
        const gymLabelY = map.townIndex === 4 ? 10 : 2;
        this.drawSignLabel(ctx, 4 * TILE - camX + 12, 2 * TILE - camY + 6, 'V-CTR', '#fff', '#dc2626');
        this.drawSignLabel(ctx, 14 * TILE - camX + 12, gymLabelY * TILE - camY + 6, `GYM ${map.townIndex}`, '#0f172a', '#facc15');
      }
    }

    // Active waypoint exit chevron on the current map
    const wp = this.getActiveWaypointGuidance();
    if (wp.nextWarp && wp.hops > 0) {
      const wx = Math.round(wp.nextWarp.x * TILE - camX + TILE / 2);
      const wy = Math.round(wp.nextWarp.y * TILE - camY + TILE / 2);
      const bob = Math.sin(this.time * 6) * 3;
      const clampedX = Math.max(14, Math.min(VIEW_W - 14, wx));
      const clampedY = Math.max(28, Math.min(VIEW_H - 18, wy + bob));
      ctx.save();
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (wp.direction === 'right') {
        ctx.moveTo(clampedX + 8, clampedY);
        ctx.lineTo(clampedX - 4, clampedY - 7);
        ctx.lineTo(clampedX - 4, clampedY + 7);
      } else if (wp.direction === 'left') {
        ctx.moveTo(clampedX - 8, clampedY);
        ctx.lineTo(clampedX + 4, clampedY - 7);
        ctx.lineTo(clampedX + 4, clampedY + 7);
      } else if (wp.direction === 'up') {
        ctx.moveTo(clampedX, clampedY - 8);
        ctx.lineTo(clampedX - 7, clampedY + 4);
        ctx.lineTo(clampedX + 7, clampedY + 4);
      } else {
        ctx.moveTo(clampedX, clampedY + 8);
        ctx.lineTo(clampedX - 7, clampedY - 4);
        ctx.lineTo(clampedX + 7, clampedY - 4);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Draw NPCs
    for (const npc of map.npcs) {
      if (!this.isNpcVisible(npc)) continue;
      const sx = Math.round(npc.x * TILE - camX);
      const sy = Math.round(npc.y * TILE - camY);
      if (npc.role === 'starter_ball') {
        this.drawVectorBallTile(ctx, sx + 12, sy + 11, npc.spriteColor);
      } else if (npc.role === 'item_ball') {
        const bob = Math.sin(this.time * 4 + npc.x) * 1.5;
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(sx + 12, sy + 18, 6, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        this.drawVectorBallTile(ctx, sx + 12, sy + 12 + bob, '#f59e0b');
      } else if (npc.role === 'sign_npc') {
        // wooden sign already drawn on tile
        continue;
      } else {
        this.drawCharacterSprite(
          ctx,
          sx,
          sy,
          npc.facing,
          0,
          npc.spriteColor,
          npc.hairColor ?? '#1e293b',
          npc.skinColor ?? '#f5c6a5',
          npc.role === 'prof_mon',
          npc.role === 'gym_leader',
        );
      }

      // Classic Red/Blue overhead exclamation alert (!)
      if (this.alertNpcId === npc.id && this.alertTimer > 0) {
        this.drawBox(ctx, sx + 2, sy - 20, 20, 18);
        ctx.fillStyle = '#dc2626';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('!', sx + 12, sy - 7);
      }
    }

    // Pulsing Vector Balls on V-Center healing machine during Nurse Joy restore
    if (this.healAnimTimer > 0 && map.kind === 'center') {
      const padX = Math.round(6 * TILE - camX);
      const padY = Math.round(1 * TILE - camY);
      const pulse = Math.sin(this.time * 24) > 0 ? '#fde047' : '#ef4444';
      const count = Math.min(6, Math.max(1, this.save.party.length));
      for (let i = 0; i < count; i += 1) {
        const bx = padX + 5 + (i % 3) * 7;
        const by = padY + 6 + Math.floor(i / 3) * 9;
        ctx.fillStyle = pulse;
        ctx.beginPath();
        ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw Player (with parabolic arc when hopping down a one-way cliff ledge!)
    const psx = Math.round(px * TILE - camX);
    const hopArc = this.moving && this.moveIsHop ? Math.sin(this.moveProgress * Math.PI) * 11 : 0;
    const psy = Math.round(py * TILE - camY - hopArc);
    if (this.moving && this.moveIsHop) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(psx + 12, Math.round(py * TILE - camY) + 21, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    this.drawCharacterSprite(
      ctx,
      psx,
      psy,
      this.save.facing,
      this.moving ? (this.moveProgress > 0.5 ? 1 : 0) : 0,
      '#ef4444',
      '#0f172a',
      '#f5c6a5',
      false,
      false,
      true,
    );

    // Subtle town/route header bar (compact top-left, high contrast)
    ctx.fillStyle = 'rgba(8, 12, 22, 0.84)';
    ctx.fillRect(4, 4, 152, 16);
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'left';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(map.name.slice(0, 22), 9, 15);

    // Active Waypoint Compass Strip (top-right)
    if (wp.shortName && wp.hops > 0) {
      const wpLabel = `${formatDirArrow(wp.direction)} ${wp.shortName} · ${wp.hops}`;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(VIEW_W - 114, 4, 110, 16);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1;
      ctx.strokeRect(VIEW_W - 114, 4, 110, 16);
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'right';
      ctx.font = 'bold 8px monospace';
      ctx.fillText(wpLabel, VIEW_W - 9, 15);
    }

    // Transient waypoint toast banner
    if (this.waypointBannerTimer > 0 && this.waypointBanner && this.screen === 'overworld') {
      const alpha = Math.min(1, this.waypointBannerTimer * 2);
      ctx.save();
      ctx.globalAlpha = alpha;
      this.drawBox(ctx, 36, VIEW_H - 42, VIEW_W - 72, 28);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 9px monospace';
      ctx.fillText(this.waypointBanner.slice(0, 32), VIEW_W / 2, VIEW_H - 25);
      ctx.restore();
    }
  }

  private drawSignLabel(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    text: string,
    fg: string,
    bg: string,
  ): void {
    ctx.fillStyle = bg;
    ctx.fillRect(cx - 18, cy - 5, 36, 9);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - 18, cy - 5, 36, 9);
    ctx.fillStyle = fg;
    ctx.fillText(text, cx, cy + 2);
  }

  private drawTile(
    ctx: CanvasRenderingContext2D,
    tile: VectormonTile,
    x: number,
    y: number,
    col: number,
    row: number,
    pal: VectormonMapDef['palette'],
  ): void {
    const alt = (col + row) % 2 === 0;
    switch (tile) {
      case 'grass':
        ctx.fillStyle = alt ? pal.grass : pal.grassAlt;
        ctx.fillRect(x, y, TILE, TILE);
        if ((col * 7 + row * 13) % 9 === 0) {
          ctx.fillStyle = pal.tallGrass;
          ctx.fillRect(x + 6, y + 10, 2, 3);
          ctx.fillRect(x + 15, y + 16, 2, 3);
        }
        break;
      case 'tall_grass':
        ctx.fillStyle = pal.grass;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = pal.tallGrass;
        ctx.fillRect(x + 1, y + 2, TILE - 2, TILE - 3);
        ctx.fillStyle = pal.tallGrassTip;
        const sway = Math.sin(this.time * 3 + col) > 0 ? 1 : 0;
        for (let i = 0; i < 3; i += 1) {
          const bx = x + 4 + i * 6 + sway;
          ctx.fillRect(bx, y + 4, 2, 6);
          ctx.fillRect(bx - 1, y + 14, 2, 6);
        }
        break;
      case 'path':
        ctx.fillStyle = pal.path;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = pal.pathEdge;
        ctx.fillRect(x + 3, y + 5, 2, 2);
        ctx.fillRect(x + 16, y + 15, 2, 2);
        break;
      case 'water': {
        ctx.fillStyle = pal.water;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = pal.waterSpark;
        const off = Math.floor(this.time * 2 + col + row) % 2;
        ctx.fillRect(x + 3 + off * 3, y + 6, 8, 2);
        ctx.fillRect(x + 11 - off * 2, y + 16, 7, 2);
        break;
      }
      case 'lava': {
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = Math.sin(this.time * 4 + col) > 0 ? '#facc15' : '#f97316';
        ctx.fillRect(x + 4, y + 6, 10, 3);
        ctx.fillRect(x + 9, y + 16, 10, 3);
        break;
      }
      case 'tree':
      case 'pine':
        ctx.fillStyle = pal.grass;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#5c3a21';
        ctx.fillRect(x + 9, y + 16, 6, 8);
        ctx.fillStyle = pal.treeDark;
        ctx.fillRect(x + 2, y + 4, 20, 14);
        ctx.fillStyle = pal.treeLeaf;
        ctx.fillRect(x + 4, y + 2, 16, 12);
        ctx.fillRect(x + 7, y + 0, 10, 6);
        break;
      case 'rock':
        ctx.fillStyle = pal.grass;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#475569';
        ctx.fillRect(x + 3, y + 7, 18, 13);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(x + 5, y + 8, 12, 6);
        break;
      case 'flowers':
        ctx.fillStyle = pal.grass;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x + 5, y + 5, 4, 4);
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(x + 14, y + 12, 4, 4);
        ctx.fillStyle = '#fff';
        ctx.fillRect(x + 6, y + 15, 3, 3);
        break;
      case 'wall':
        ctx.fillStyle = '#475569';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(x, y + 2, TILE, 8);
        ctx.fillStyle = '#334155';
        ctx.fillRect(x, y + 18, TILE, 6);
        break;
      case 'roof_home':
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(x, y + 4, TILE, 4);
        ctx.fillRect(x, y + 14, TILE, 3);
        break;
      case 'roof_lab':
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(x, y + 6, TILE, 4);
        ctx.fillRect(x, y + 16, TILE, 2);
        break;
      case 'roof_center':
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#fecaca';
        ctx.fillRect(x, y + 5, TILE, 3);
        break;
      case 'roof_gym':
        ctx.fillStyle = pal.gymColor;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(x, y + 6, TILE, 3);
        break;
      case 'roof_house':
        ctx.fillStyle = '#6b21a8';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(x, y + 6, TILE, 3);
        break;
      case 'door':
        ctx.fillStyle = '#334155';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(x + 4, y + 3, 16, 21);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(x + 16, y + 13, 3, 3);
        break;
      case 'sign':
        ctx.fillStyle = pal.grass;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#5c3a21';
        ctx.fillRect(x + 10, y + 13, 4, 11);
        ctx.fillStyle = '#d4a373';
        ctx.fillRect(x + 3, y + 4, 18, 11);
        ctx.fillStyle = '#5c3a21';
        ctx.fillRect(x + 6, y + 7, 12, 2);
        ctx.fillRect(x + 6, y + 11, 9, 2);
        break;
      case 'floor_wood':
        ctx.fillStyle = '#d4a373';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#bc8a5f';
        ctx.fillRect(x, y + 11, TILE, 1);
        ctx.fillRect(x, y + 23, TILE, 1);
        break;
      case 'floor_lab':
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(x, y + 23, TILE, 1);
        ctx.fillRect(x + 23, y, 1, TILE);
        break;
      case 'floor_center':
        ctx.fillStyle = '#ffe4e6';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#fecdd3';
        ctx.fillRect(x, y + 22, TILE, 2);
        break;
      case 'floor_gym':
        ctx.fillStyle = alt ? '#334155' : '#3f4f63';
        ctx.fillRect(x, y, TILE, TILE);
        break;
      case 'rug':
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#fca5a5';
        ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(x + 5, y + 5, TILE - 10, TILE - 10);
        break;
      case 'counter':
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x, y + 2, TILE, 10);
        break;
      case 'bed':
        ctx.fillStyle = '#d4a373';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(x + 2, y + 2, 20, 20);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x + 4, y + 3, 16, 7);
        break;
      case 'pc':
        ctx.fillStyle = '#334155';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(x + 4, y + 3, 16, 12);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(x + 6, y + 5, 12, 8);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(x + 4, y + 17, 16, 4);
        break;
      case 'table':
      case 'ball_stand':
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(x + 1, y + 4, TILE - 2, 16);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(x + 2, y + 5, TILE - 4, 8);
        break;
      case 'stairs_down':
      case 'stairs_up':
        ctx.fillStyle = '#334155';
        ctx.fillRect(x, y, TILE, TILE);
        for (let i = 0; i < 4; i += 1) {
          ctx.fillStyle = i % 2 === 0 ? '#94a3b8' : '#64748b';
          ctx.fillRect(x + 2, y + 2 + i * 5, 20, 4);
        }
        break;
      case 'statue':
        ctx.fillStyle = '#334155';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(x + 5, y + 3, 14, 18);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(x + 8, y + 6, 8, 5);
        break;
      case 'lamp':
        ctx.fillStyle = pal.grass;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x + 10, y + 8, 4, 14);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(x + 7, y + 2, 10, 7);
        break;
      case 'heal_pad':
        ctx.fillStyle = '#ffe4e6';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(x + 5, y + 5, 14, 14);
        ctx.fillStyle = '#fff';
        ctx.fillRect(x + 10, y + 7, 4, 10);
        ctx.fillRect(x + 7, y + 10, 10, 4);
        break;
      case 'ledge':
        ctx.fillStyle = pal.grass;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(x, y + 10, TILE, 11);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(x, y + 8, TILE, 4);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(x + 10, y + 14, 4, 2);
        ctx.fillRect(x + 11, y + 16, 2, 2);
        ctx.fillStyle = '#451a03';
        ctx.fillRect(x, y + 20, TILE, 4);
        break;
      case 'bridge':
        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#d97706';
        for (let i = 0; i < 4; i += 1) {
          ctx.fillRect(x + i * 6 + 1, y + 2, 4, TILE - 4);
        }
        ctx.fillStyle = '#451a03';
        ctx.fillRect(x, y, TILE, 2);
        ctx.fillRect(x, y + TILE - 2, TILE, 2);
        break;
      case 'sand':
        ctx.fillStyle = alt ? '#fde68a' : '#fcd34d';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#d97706';
        if ((col + row * 3) % 4 === 0) {
          ctx.fillRect(x + 5, y + 8, 3, 2);
          ctx.fillRect(x + 15, y + 16, 2, 2);
        }
        break;
      case 'snow':
        ctx.fillStyle = alt ? '#f8fafc' : '#e0f2fe';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#bae6fd';
        if ((col * 5 + row) % 5 === 0) {
          ctx.fillRect(x + 4, y + 10, 4, 2);
          ctx.fillRect(x + 14, y + 17, 3, 2);
        }
        break;
      case 'stone':
        ctx.fillStyle = alt ? '#64748b' : '#475569';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(x + 2, y + 2, 9, 9);
        ctx.fillRect(x + 13, y + 13, 9, 9);
        break;
      case 'fence':
        ctx.fillStyle = pal.grass;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(x + 3, y + 7, 4, 15);
        ctx.fillRect(x + 17, y + 7, 4, 15);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(x, y + 10, TILE, 3);
        ctx.fillRect(x, y + 16, TILE, 3);
        break;
      default:
        ctx.fillStyle = pal.grass;
        ctx.fillRect(x, y, TILE, TILE);
    }
  }

  private drawVectorBallTile(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string): void {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, 5.5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(cx, cy, 5.5, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - 6, cy - 1, 12, 2);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3);
  }

  private drawCharacterSprite(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    facing: FacingDir,
    step: number,
    coat: string,
    hair: string,
    skin: string,
    isProfMon = false,
    isGym = false,
    isPlayer = false,
  ): void {
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(x + 12, y + 21, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boots / animated legs
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x + 7, y + 17 - (step === 1 ? 2 : 0), 4, 5);
    ctx.fillRect(x + 13, y + 17 - (step === 0 ? 1 : 0), 4, 5);

    // Coat / torso
    ctx.fillStyle = coat;
    ctx.fillRect(x + 6, y + 11, 12, 8);
    if (isProfMon) {
      // Iconic Jamaican Rasta tie stripe!
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(x + 11, y + 12, 2, 2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + 11, y + 14, 2, 2);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x + 11, y + 16, 2, 2);
    }

    // Head
    ctx.fillStyle = skin;
    ctx.fillRect(x + 7, y + 4, 10, 8);

    // Hair / Hat / Dreads
    ctx.fillStyle = hair;
    if (isProfMon) {
      // Rasta tam + flowing dreads
      ctx.fillRect(x + 5, y + 4, 3, 9);
      ctx.fillRect(x + 16, y + 4, 3, 9);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(x + 6, y + 1, 12, 2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + 6, y + 3, 12, 2);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x + 6, y + 4, 12, 1);
    } else if (isPlayer) {
      // Cap
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(x + 6, y + 1, 12, 5);
      ctx.fillStyle = '#fff';
      ctx.fillRect(x + 9, y + 2, 6, 2);
      if (facing === 'left') ctx.fillRect(x + 4, y + 4, 4, 2);
      if (facing === 'right') ctx.fillRect(x + 16, y + 4, 4, 2);
    } else {
      ctx.fillRect(x + 6, y + 2, 12, 4);
      if (isGym) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(x + 9, y + 1, 6, 2);
      }
    }

    // Eyes (unless facing up)
    if (facing !== 'up') {
      ctx.fillStyle = '#0f172a';
      const eyeShift = facing === 'left' ? -1 : facing === 'right' ? 1 : 0;
      ctx.fillRect(x + 9 + eyeShift, y + 7, 2, 2);
      ctx.fillRect(x + 13 + eyeShift, y + 7, 2, 2);
    }
  }

  private drawVectormonSprite(
    ctx: CanvasRenderingContext2D,
    sp: VectormonSpecies,
    cx: number,
    cy: number,
    scale: number,
    isBack: boolean,
    shiny: boolean,
  ): void {
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));
    ctx.scale(scale, scale);

    const pColor = shiny ? '#fde047' : sp.primaryColor;
    const sColor = shiny ? '#38bdf8' : sp.secondaryColor;
    const accent = sp.accentHex;

    // Ground aura shadow
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.beginPath();
    ctx.ellipse(0, 26, 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wings / back gear
    if (sp.spriteShape === 'winged') {
      ctx.fillStyle = sColor;
      ctx.fillRect(-30, -10, 14, 18);
      ctx.fillRect(16, -10, 14, 18);
      ctx.fillStyle = accent;
      ctx.fillRect(-26, -6, 6, 10);
      ctx.fillRect(20, -6, 6, 10);
    } else if (sp.spriteShape === 'cyber') {
      ctx.fillStyle = accent;
      ctx.fillRect(-22, -4, 6, 18);
      ctx.fillRect(16, -4, 6, 18);
    }

    // Main silhouette body
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-17, -14, 34, 36);
    ctx.fillStyle = pColor;
    ctx.fillRect(-15, -12, 30, 32);

    // Chest plate / trim
    ctx.fillStyle = sColor;
    ctx.fillRect(-10, -2, 20, 16);
    ctx.fillStyle = accent;
    ctx.fillRect(-6, 3, 12, 5);

    // Head
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-13, -28, 26, 18);
    ctx.fillStyle = pColor;
    ctx.fillRect(-11, -26, 22, 14);

    // Horns / crown / ears
    if (sp.spriteShape === 'horned') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-14, -34, 5, 10);
      ctx.fillRect(9, -34, 5, 10);
    } else if (sp.spriteShape === 'mystic') {
      ctx.fillStyle = accent;
      ctx.fillRect(-8, -33, 16, 5);
    } else if (sp.spriteShape === 'armored') {
      ctx.fillStyle = sColor;
      ctx.fillRect(-15, -26, 5, 12);
      ctx.fillRect(10, -26, 5, 12);
    }

    // Eyes (front only)
    if (!isBack) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-8, -21, 5, 4);
      ctx.fillRect(3, -21, 5, 4);
      ctx.fillStyle = accent;
      ctx.fillRect(-6, -20, 3, 3);
      ctx.fillRect(5, -20, 3, 3);
    } else {
      ctx.fillStyle = accent;
      ctx.fillRect(-9, -22, 18, 4);
    }

    // Type emblem spark
    if (shiny) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(16, -28, 4, 4);
      ctx.fillRect(-22, -22, 3, 3);
    }

    ctx.restore();
  }

  private renderBattle(ctx: CanvasRenderingContext2D, b: BattleState): void {
    const map = this.getCurrentMap();
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 186);
    bgGrad.addColorStop(0, b.isGymLeader ? '#3b1530' : '#bae6fd');
    bgGrad.addColorStop(1, b.isGymLeader ? '#1e293b' : map.palette.grassAlt);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, VIEW_W, 190);

    // Arena pads
    ctx.fillStyle = b.isGymLeader ? '#475569' : '#95d5b2';
    ctx.beginPath();
    ctx.ellipse(234, 108, 62, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(86, 174, 70, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    const p = this.getPlayerLead();
    const e = this.getEnemyLead();
    const pSp = VECTORMON_SPECIES_MAP[p.speciesId];
    const eSp = VECTORMON_SPECIES_MAP[e.speciesId];

    // Enemy sprite (slides in from right on encounter start!)
    const slideE = b.introSlide * 110;
    const slideP = b.introSlide * 110;
    if (b.enemyAlpha > 0.05 && (b.enemyFlash <= 0 || Math.floor(this.time * 24) % 2 === 0)) {
      ctx.save();
      ctx.globalAlpha = b.enemyAlpha;
      this.drawVectormonSprite(
        ctx,
        eSp,
        234 + slideE - b.enemyLunge * 24,
        82 + Math.sin(this.time * 3) * 2,
        1.15,
        false,
        Boolean(e.shiny),
      );
      ctx.restore();
    }

    // Ball throw animation!
    if (b.ballThrow > 0) {
      const shake = b.ballThrow < 1.0 ? Math.sin(this.time * 28) * 5 : 0;
      const by = b.ballThrow > 1.2 ? 150 - (1.65 - b.ballThrow) * 160 : 88;
      this.drawVectorBallTile(
        ctx,
        234 + shake,
        by,
        b.lastBallId === 'ultra_ball' ? '#facc15' : '#ef4444',
      );
    }

    // Player sprite (back view, slides in from left!)
    if (b.playerFlash <= 0 || Math.floor(this.time * 24) % 2 === 0) {
      this.drawVectormonSprite(
        ctx,
        pSp,
        86 - slideP + b.playerLunge * 24,
        142 + Math.sin(this.time * 2.5) * 2,
        1.25,
        true,
        Boolean(p.shiny),
      );
    }

    // Enemy HP card (top-left) — numeric HP hidden just like Red/Blue!
    this.drawBox(ctx, 8, 10, 146, 44);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(e.nickname.slice(0, 12), 16, 24);
    ctx.textAlign = 'right';
    ctx.fillText(`:L${e.level}`, 146, 24);
    this.drawHpBar(ctx, 16, 30, 128, b.displayEnemyHp / Math.max(1, e.maxHp));
    ctx.textAlign = 'left';
    if (e.status) {
      this.drawStatusBadge(ctx, 16, 39, e.status);
    } else {
      ctx.fillStyle = ELEMENT_COLORS[eSp.type];
      ctx.font = 'bold 8px monospace';
      ctx.fillText(eSp.type, 16, 47);
    }
    if (b.isTrainer) {
      this.drawBallRow(ctx, 90, 44, b.enemyTeam);
    }

    // Player HP card (bottom-right above dialog)
    this.drawBox(ctx, 164, 122, 148, 56);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(p.nickname.slice(0, 12), 172, 136);
    ctx.textAlign = 'right';
    ctx.fillText(`:L${p.level}`, 304, 136);
    this.drawHpBar(ctx, 172, 142, 130, b.displayPlayerHp / Math.max(1, p.maxHp));
    if (p.status) {
      this.drawStatusBadge(ctx, 226, 151, p.status);
    }
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.max(0, Math.round(b.displayPlayerHp))}/${p.maxHp}`, 304, 160);
    ctx.textAlign = 'left';
    this.drawBallRow(ctx, 172, 157, this.save.party);
    // XP bar
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(172, 167, 130, 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(172, 167, Math.round(130 * (p.xp / Math.max(1, p.xpToNext))), 4);

    // Classic horizontal curtain wipe on battle entry
    if (this.flashTimer > 0) {
      const bars = 12;
      const barH = Math.ceil(VIEW_H / bars);
      const frac = Math.min(1, this.flashTimer / 0.45);
      ctx.fillStyle = '#0f172a';
      for (let i = 0; i < bars; i += 1) {
        const w = Math.round(VIEW_W * frac);
        ctx.fillRect(i % 2 === 0 ? 0 : VIEW_W - w, i * barH, w, barH);
      }
    }

    // Bottom Battle Panel
    this.drawBox(ctx, 4, 184, VIEW_W - 8, 100);
    if (b.phase === 'message' || b.phase === 'anim') {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11px monospace';
      this.drawWrappedText(ctx, b.messageText, 16, 206, 286, 16);
      if (b.phase === 'message') {
        ctx.fillStyle = '#dc2626';
        ctx.fillText('▼', 298, 274);
      }
    } else if (b.phase === 'menu') {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`What will ${p.nickname}`, 16, 210);
      ctx.fillText('do next?', 16, 226);

      const opts = ['FIGHT', 'BAG', 'TEAM', 'RUN'];
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(162, 192, 146, 84);
      ctx.strokeStyle = '#0f172a';
      ctx.strokeRect(162, 192, 146, 84);
      ctx.font = 'bold 11px monospace';
      opts.forEach((lbl, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        ctx.fillStyle = '#0f172a';
        ctx.fillText(`${b.cursor === i ? '▶' : ' '}${lbl}`, 172 + col * 70, 222 + row * 32);
      });
    } else if (b.phase === 'moves') {
      // Classic Red/Blue split move selector + TYPE / PP / PWR box
      const moves = p.moves;
      const anyPp = moves.some((m) => m.pp > 0);
      if (!anyPp) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 11px monospace';
        ctx.fillText('▶ STRUGGLE (0 PP left!)', 18, 224);
        ctx.fillStyle = '#64748b';
        ctx.font = '9px monospace';
        ctx.fillText('Press A to use Struggle (25% recoil)', 18, 246);
      } else {
        ctx.textAlign = 'left';
        moves.forEach((slot, i) => {
          const mv = VECTORMON_MOVES[slot.moveId];
          const my = 205 + i * 19;
          ctx.fillStyle = slot.pp <= 0 ? '#94a3b8' : '#0f172a';
          ctx.font = 'bold 10px monospace';
          ctx.fillText(`${b.moveCursor === i ? '▶ ' : '  '}${mv.name}`, 12, my);
        });
        const selSlot = moves[b.moveCursor] ?? moves[0];
        const selMv = VECTORMON_MOVES[selSlot.moveId];
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(184, 192, 122, 82);
        ctx.strokeStyle = '#0f172a';
        ctx.strokeRect(184, 192, 122, 82);
        ctx.fillStyle = '#334155';
        ctx.font = 'bold 8px monospace';
        ctx.fillText('TYPE/', 192, 208);
        ctx.fillStyle = ELEMENT_COLORS[selMv.type];
        ctx.font = 'bold 10px monospace';
        ctx.fillText(selMv.type, 196, 222);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 9px monospace';
        ctx.fillText(`PP ${selSlot.pp}/${selSlot.maxPp}`, 192, 244);
        ctx.fillStyle = '#475569';
        ctx.fillText(selMv.power > 0 ? `PWR ${selMv.power}` : 'STATUS', 192, 260);
        ctx.fillStyle = '#64748b';
        ctx.font = '8px monospace';
        ctx.fillText('B:BACK', 266, 268);
      }
    } else if (b.phase === 'bag') {
      const ids = this.getItemIds();
      ctx.font = 'bold 10px monospace';
      ids.forEach((id, i) => {
        const item = VECTORMON_ITEMS[id];
        ctx.fillStyle = '#0f172a';
        ctx.fillText(
          `${b.bagCursor === i ? '▶' : ' '}${item.shortName.padEnd(7)} x${this.save.bag[id]}`,
          16,
          204 + i * 16,
        );
      });
      ctx.fillStyle = '#334155';
      ctx.font = '9px monospace';
      const curDef = VECTORMON_ITEMS[ids[b.bagCursor]];
      this.drawWrappedText(ctx, curDef.description, 154, 210, 150, 13);
      ctx.fillStyle = '#64748b';
      ctx.fillText('A: USE  B: BACK', 154, 272);
    } else if (b.phase === 'party') {
      ctx.font = 'bold 10px monospace';
      this.save.party.slice(0, 6).forEach((m, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const mx = 14 + col * 150;
        const my = 206 + row * 24;
        ctx.fillStyle = m.hp <= 0 ? '#94a3b8' : '#0f172a';
        ctx.fillText(
          `${b.partyCursor === i ? '▶' : ' '}${m.nickname.slice(0, 8)} ${m.hp}/${m.maxHp}`,
          mx,
          my,
        );
      });
    }
  }

  private renderDialogBox(ctx: CanvasRenderingContext2D): void {
    this.drawBox(ctx, 6, 200, VIEW_W - 12, 82);
    ctx.textAlign = 'left';
    if (this.dialogSpeaker) {
      ctx.fillStyle = '#dc2626';
      ctx.font = 'bold 9px monospace';
      ctx.fillText(this.dialogSpeaker, 16, 216);
    }
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 10px monospace';
    const visible = this.dialogText.slice(0, Math.floor(this.dialogCharIdx));
    this.drawWrappedText(ctx, visible, 16, 234, VIEW_W - 36, 15);
    if (this.dialogCharIdx >= this.dialogText.length) {
      ctx.fillStyle = '#dc2626';
      ctx.fillText('▼', VIEW_W - 24, 272);
    }
  }

  private renderStartMenu(ctx: CanvasRenderingContext2D): void {
    const items = ['DEX', 'TEAM', 'BAG', 'CARD', 'MAP', 'SAVE', 'OPT'];
    this.drawBox(ctx, 198, 12, 114, 178);
    ctx.textAlign = 'left';
    ctx.font = 'bold 11px monospace';
    items.forEach((lbl, i) => {
      ctx.fillStyle = this.menuCursor === i ? '#0284c7' : '#0f172a';
      ctx.fillText(`${this.menuCursor === i ? '▶ ' : '  '}${lbl}`, 210, 35 + i * 22);
    });
  }

  private renderPartyScreen(ctx: CanvasRenderingContext2D): void {
    this.drawBox(ctx, 8, 12, VIEW_W - 16, VIEW_H - 24);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('TEAM · A:SET LEAD  B:BACK', 18, 30);
    if (this.save.party.length === 0) {
      ctx.fillStyle = '#475569';
      ctx.font = '10px monospace';
      ctx.fillText('Visit Prof. Mon’s Lab for a starter!', 22, 80);
      return;
    }
    this.save.party.forEach((m, i) => {
      const y = 52 + i * 36;
      const sp = VECTORMON_SPECIES_MAP[m.speciesId];
      ctx.fillStyle = i === this.partyCursor ? '#e0f2fe' : '#f1f5f9';
      ctx.fillRect(16, y - 13, 174, 30);
      ctx.strokeStyle = i === this.partyCursor ? '#0284c7' : '#cbd5e1';
      ctx.strokeRect(16, y - 13, 174, 30);
      ctx.fillStyle = m.hp <= 0 ? '#94a3b8' : '#0f172a';
      ctx.font = 'bold 9px monospace';
      ctx.fillText(`${i === this.partyCursor ? '▶' : ' '}${m.nickname.slice(0, 9)} L${m.level}`, 20, y - 1);
      if (m.status) {
        this.drawStatusBadge(ctx, 152, y - 9, m.status);
      }
      ctx.fillStyle = ELEMENT_COLORS[sp.type];
      ctx.font = 'bold 8px monospace';
      ctx.fillText(`${m.hp}/${m.maxHp}`, 142, y + 11);
      this.drawHpBar(ctx, 24, y + 4, 110, m.hp / Math.max(1, m.maxHp));
    });

    // Classic Red/Blue Summary Card for highlighted Vectormon
    const sel = this.save.party[this.partyCursor] ?? this.save.party[0];
    const selSp = VECTORMON_SPECIES_MAP[sel.speciesId];
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(196, 39, 108, 224);
    ctx.strokeStyle = '#475569';
    ctx.strokeRect(196, 39, 108, 224);
    this.drawVectormonSprite(ctx, selSp, 250, 74, 0.72, false, Boolean(sel.shiny));
    ctx.textAlign = 'center';
    ctx.fillStyle = ELEMENT_COLORS[selSp.type];
    ctx.font = 'bold 9px monospace';
    ctx.fillText(selSp.type, 250, 110);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 8px monospace';
    ctx.fillText(`ATK ${sel.atk}`, 204, 126);
    ctx.fillText(`DEF ${sel.def}`, 204, 138);
    ctx.fillText(`SPD ${sel.spd}`, 204, 150);
    ctx.fillText(`XP ${sel.xp}/${sel.xpToNext}`, 204, 162);
    ctx.fillStyle = '#475569';
    ctx.fillText('MOVES:', 204, 180);
    sel.moves.forEach((sl, idx) => {
      const mv = VECTORMON_MOVES[sl.moveId];
      ctx.fillStyle = '#0f172a';
      ctx.font = '8px monospace';
      ctx.fillText(mv.name.slice(0, 12), 204, 194 + idx * 17);
      ctx.fillStyle = '#64748b';
      ctx.fillText(`PP ${sl.pp}/${sl.maxPp}`, 204, 202 + idx * 17);
    });
  }

  private renderPcBoxScreen(ctx: CanvasRenderingContext2D): void {
    this.drawBox(ctx, 10, 14, VIEW_W - 20, VIEW_H - 28);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      `VECTOR PC · TEAM ${this.save.party.length}/6 · BOX ${this.save.box.length}`,
      20,
      32,
    );
    ctx.fillStyle = this.pcMode === 'withdraw' ? '#0284c7' : '#64748b';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(`[${this.pcMode === 'withdraw' ? '●' : ' '}] WITHDRAW`, 22, 50);
    ctx.fillStyle = this.pcMode === 'deposit' ? '#0284c7' : '#64748b';
    ctx.fillText(`[${this.pcMode === 'deposit' ? '●' : ' '}] DEPOSIT`, 164, 50);

    const list = this.pcMode === 'withdraw' ? this.save.box : this.save.party;
    if (list.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.font = '10px monospace';
      ctx.fillText(
        this.pcMode === 'withdraw' ? 'Box is empty. Catch more bosses!' : 'No Vectormon available.',
        22,
        104,
      );
    } else {
      const start = Math.max(0, this.pcCursor - 6);
      list.slice(start, start + 8).forEach((m, idx) => {
        const realIdx = start + idx;
        const y = 78 + idx * 22;
        const sp = VECTORMON_SPECIES_MAP[m.speciesId];
        ctx.fillStyle = realIdx === this.pcCursor ? '#e0f2fe' : '#f8fafc';
        ctx.fillRect(18, y - 13, VIEW_W - 36, 19);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 9px monospace';
        ctx.fillText(`${realIdx === this.pcCursor ? '▶' : ' '}${m.nickname} Lv.${m.level}`, 24, y);
        ctx.fillStyle = ELEMENT_COLORS[sp.type];
        ctx.textAlign = 'right';
        ctx.fillText(sp.type, VIEW_W - 24, y);
        ctx.textAlign = 'left';
      });
    }
    ctx.fillStyle = '#475569';
    ctx.font = '8px monospace';
    ctx.fillText('←/→: MODE · ↑/↓: SELECT · A: MOVE · B: EXIT', 20, 262);
  }

  private drawBallRow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    team: VectormonInstance[],
  ): void {
    for (let i = 0; i < 6; i += 1) {
      const mon = team[i];
      ctx.beginPath();
      ctx.arc(x + i * 9, y, 3, 0, Math.PI * 2);
      if (!mon) {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (mon.hp > 0) {
        ctx.fillStyle = '#ef4444';
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#475569';
        ctx.fill();
      }
    }
  }

  private renderBagScreen(ctx: CanvasRenderingContext2D, isShop: boolean): void {
    this.drawBox(ctx, 10, 14, VIEW_W - 20, VIEW_H - 28);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(isShop ? `VECTOR MART   $${this.save.bag.money}` : `BAG   $${this.save.bag.money}`, 20, 34);

    const ids = this.getItemIds();
    const cur = isShop ? this.shopCursor : this.bagCursor;
    ids.forEach((id, i) => {
      const item = VECTORMON_ITEMS[id];
      const y = 62 + i * 32;
      const reqBadges = item.minBadges ?? 0;
      const locked = isShop && this.save.badges.length < reqBadges;
      ctx.fillStyle = cur === i ? '#fef9c3' : '#f8fafc';
      ctx.fillRect(18, y - 14, VIEW_W - 36, 26);
      ctx.fillStyle = locked ? '#94a3b8' : '#0f172a';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`${cur === i ? '▶ ' : '  '}${item.name}`, 24, y);
      ctx.textAlign = 'right';
      if (isShop) {
        if (locked) {
          ctx.fillStyle = '#dc2626';
          ctx.fillText(`LOCKED (${reqBadges} BADGE${reqBadges === 1 ? '' : 'S'})`, VIEW_W - 24, y);
        } else if (cur === i) {
          const total = item.price * this.shopQty;
          ctx.fillStyle = total > this.save.bag.money ? '#dc2626' : '#0284c7';
          ctx.fillText(`×${this.shopQty} = $${total}`, VIEW_W - 24, y);
        } else {
          ctx.fillStyle = '#475569';
          ctx.fillText(`$${item.price} (${this.save.bag[id]})`, VIEW_W - 24, y);
        }
      } else {
        ctx.fillText(`x${this.save.bag[id]}`, VIEW_W - 24, y);
      }
      ctx.textAlign = 'left';
    });

    const selected = VECTORMON_ITEMS[ids[cur]];
    ctx.fillStyle = '#334155';
    ctx.font = '10px monospace';
    this.drawWrappedText(ctx, selected.description, 22, 232, VIEW_W - 44, 14);
    ctx.fillStyle = '#0284c7';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(isShop ? '←/→: QTY  A: BUY  B: EXIT' : 'A: USE   B: BACK', 22, 262);
  }

  private renderDexScreen(ctx: CanvasRenderingContext2D): void {
    this.drawBox(ctx, 10, 14, VIEW_W - 20, VIEW_H - 28);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      `VECTORDEX  SEEN:${this.save.seenDex.length}  CAUGHT:${this.save.caughtDex.length}/${VECTORMON_DEX.length}`,
      20,
      32,
    );

    if (this.dexDetailOpen) {
      const sp = VECTORMON_DEX[this.dexSelected];
      if (sp) {
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(18, 42, VIEW_W - 36, 198);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1;
        ctx.strokeRect(18, 42, VIEW_W - 36, 198);

        this.drawVectormonSprite(ctx, sp, 72, 106, 1.0, false, false);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 9px monospace';
        ctx.fillText(`NO.${String(sp.dexNo).padStart(3, '0')}`, 124, 62);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(sp.name.slice(0, 15), 124, 78);
        ctx.fillStyle = ELEMENT_COLORS[sp.type];
        ctx.font = 'bold 9px monospace';
        ctx.fillText(`${sp.type}${sp.secondaryType ? ` / ${sp.secondaryType}` : ''}`, 124, 92);
        ctx.fillStyle = '#475569';
        ctx.font = '8px monospace';
        ctx.fillText(sp.sourceLabel.slice(0, 22), 124, 106);

        // Base stats
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 8px monospace';
        ctx.fillText(`HP  ${sp.baseHp}`, 124, 124);
        ctx.fillText(`ATK ${sp.baseAtk}`, 196, 124);
        ctx.fillText(`DEF ${sp.baseDef}`, 124, 138);
        ctx.fillText(`SPD ${sp.baseSpd}`, 196, 138);

        // Quote
        ctx.fillStyle = '#334155';
        ctx.font = '9px monospace';
        this.drawWrappedText(ctx, `"${sp.quote}"`, 28, 166, VIEW_W - 56, 13);

        ctx.fillStyle = this.save.caughtDex.includes(sp.id) ? '#15803d' : '#0284c7';
        ctx.font = 'bold 9px monospace';
        ctx.fillText(
          this.save.caughtDex.includes(sp.id) ? '● CAUGHT DATA RECORDED' : '○ SEEN IN BATTLE',
          28,
          228,
        );
      }
      ctx.fillStyle = '#64748b';
      ctx.font = '9px monospace';
      ctx.fillText('A / B: BACK TO LIST', 22, 262);
      return;
    }

    const slice = VECTORMON_DEX.slice(this.dexScroll, this.dexScroll + 9);
    slice.forEach((sp, i) => {
      const idx = this.dexScroll + i;
      const y = 56 + i * 22;
      const seen = this.save.seenDex.includes(sp.id);
      const caught = this.save.caughtDex.includes(sp.id);
      const selected = idx === this.dexSelected;
      if (selected) {
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(16, y - 13, VIEW_W - 32, 19);
      }
      ctx.fillStyle = seen ? '#0f172a' : '#94a3b8';
      ctx.font = 'bold 10px monospace';
      const label = seen ? sp.name.slice(0, 14) : '????????';
      ctx.fillText(
        `${selected ? '▶' : ' '}#${String(sp.dexNo).padStart(3, '0')} ${caught ? '●' : seen ? '○' : ' '} ${label}`,
        18,
        y,
      );
      if (seen) {
        ctx.fillStyle = ELEMENT_COLORS[sp.type];
        ctx.textAlign = 'right';
        ctx.fillText(sp.type, VIEW_W - 22, y);
        ctx.textAlign = 'left';
      }
    });
    ctx.fillStyle = '#64748b';
    ctx.font = '8px monospace';
    ctx.fillText('↑/↓: SELECT  ←/→: ±10  A: DATA  B: BACK', 20, 262);
  }

  private renderMapScreen(ctx: CanvasRenderingContext2D): void {
    // Ocean backdrop
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#0369a1';
    for (let y = 16; y < 198; y += 16) {
      const shift = Math.floor(this.time * 4 + y) % 12;
      for (let x = shift; x < VIEW_W; x += 28) {
        ctx.fillRect(x, y, 8, 2);
      }
    }

    // Kanto-inspired island continent silhouette
    ctx.fillStyle = '#fde68a'; // sandy shore
    ctx.beginPath();
    ctx.roundRect(22, 30, 276, 166, 26);
    ctx.fill();
    ctx.fillStyle = '#4ade80'; // mainland meadow
    ctx.beginPath();
    ctx.roundRect(28, 36, 264, 154, 22);
    ctx.fill();

    // Regional biome patches
    ctx.fillStyle = '#bbf7d0'; // pine forest NW
    ctx.fillRect(34, 42, 74, 52);
    ctx.fillStyle = '#fcd34d'; // Amber Mesa desert SW-center
    ctx.fillRect(108, 128, 66, 56);
    ctx.fillStyle = '#e0f2fe'; // Frost Glacier peak
    ctx.fillRect(184, 38, 64, 50);
    ctx.fillStyle = '#fca5a5'; // Magma Foundry volcano zone
    ctx.fillRect(226, 98, 62, 66);

    // Header strip
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(0, 0, VIEW_W, 24);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('VECTORMON WORLD MAP', 10, 15);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 8px monospace';
    ctx.fillText(`BADGES ${this.save.badges.length}/10`, VIEW_W - 10, 15);

    // Compute active waypoint route path for golden glowing line
    const wp = this.getActiveWaypointGuidance();
    const wpPathSet = new Set<string>(wp.path);

    // Draw connecting route edges
    const drawnEdges = new Set<string>();
    for (const node of WORLD_MAP_NODES) {
      for (const nbId of node.neighbors) {
        const key = node.mapId < nbId ? `${node.mapId}|${nbId}` : `${nbId}|${node.mapId}`;
        if (drawnEdges.has(key)) continue;
        drawnEdges.add(key);
        const nb = WORLD_MAP_NODE_BY_ID[nbId];
        if (!nb) continue;
        const onWpPath = wpPathSet.has(node.mapId) && wpPathSet.has(nbId);
        ctx.strokeStyle = onWpPath ? '#facc15' : '#fef9c3';
        ctx.lineWidth = onWpPath ? 5 : 3;
        ctx.beginPath();
        ctx.moveTo(node.x, node.y);
        ctx.lineTo(nb.x, nb.y);
        ctx.stroke();
        if (!onWpPath) {
          ctx.strokeStyle = '#92400e';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }

    // Current player node mapping (interiors map to their town)
    const curNodeId = WORLD_MAP_NODE_BY_ID[this.save.mapId]
      ? this.save.mapId
      : `town_${this.getCurrentMap().townIndex ?? 1}`;
    const selectedNode = WORLD_MAP_NODES[this.mapCursor] ?? WORLD_MAP_NODES[0];

    // Draw nodes (Routes small diamonds, Towns bright framed squares)
    for (const node of WORLD_MAP_NODES) {
      const isSelected = node.mapId === selectedNode.mapId;
      const isPlayerHere = node.mapId === curNodeId;
      const isWaypoint = node.mapId === this.save.waypointMapId;
      const visited =
        node.kind === 'town'
          ? this.save.visitedTowns.includes(node.mapId)
          : (this.save.visitedRoutes ?? []).includes(node.mapId);
      const townMeta = node.kind === 'town' ? VECTORMON_TOWNS.find((t) => t.mapId === node.mapId) : null;
      const hasBadge = townMeta ? this.save.badges.includes(townMeta.badgeId) : false;

      if (node.kind === 'route') {
        ctx.fillStyle = visited ? '#f59e0b' : '#cbd5e1';
        ctx.strokeStyle = isSelected ? '#0284c7' : '#0f172a';
        ctx.lineWidth = isSelected ? 2 : 1;
        ctx.fillRect(node.x - 4, node.y - 4, 8, 8);
        ctx.strokeRect(node.x - 4, node.y - 4, 8, 8);
      } else {
        ctx.fillStyle = hasBadge ? node.color : visited ? '#f8fafc' : '#94a3b8';
        ctx.strokeStyle = isSelected ? '#0284c7' : '#0f172a';
        ctx.lineWidth = isSelected ? 2.5 : 1.5;
        ctx.fillRect(node.x - 7, node.y - 7, 14, 14);
        ctx.strokeRect(node.x - 7, node.y - 7, 14, 14);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 6px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(node.townIndex), node.x, node.y + 2);
      }

      // Pulsing golden waypoint pin
      if (isWaypoint) {
        const pulse = 9 + Math.sin(this.time * 8) * 2;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(node.x, node.y, pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('★', node.x, node.y - 10);
      }

      // Blinking red player marker
      if (isPlayerHere && Math.floor(this.time * 4) % 2 === 0) {
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(node.x, node.y - 10, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Selected node info card (bottom)
    this.drawBox(ctx, 6, 198, VIEW_W - 12, 84);
    const selTown =
      selectedNode.kind === 'town' ? VECTORMON_TOWNS.find((t) => t.mapId === selectedNode.mapId) : null;
    const selBadge = selTown ? this.save.badges.includes(selTown.badgeId) : false;
    const selVisited =
      selectedNode.kind === 'town'
        ? this.save.visitedTowns.includes(selectedNode.mapId)
        : (this.save.visitedRoutes ?? []).includes(selectedNode.mapId);
    const distRoute = findWaypointRoute(this.save.mapId, selectedNode.mapId, VECTORMON_MAPS);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(selectedNode.label, 16, 217);
    ctx.fillStyle = '#475569';
    ctx.font = '9px monospace';
    ctx.fillText(selectedNode.subtitle.slice(0, 36), 16, 232);

    ctx.font = 'bold 8px monospace';
    ctx.fillStyle = selBadge ? '#15803d' : selVisited ? '#0284c7' : '#64748b';
    const statusText = selTown
      ? selBadge
        ? `★ ${selTown.badgeName} EARNED`
        : `${selVisited ? 'VISITED' : 'UNVISITED'} · ${selTown.leaderName}`
      : selVisited
        ? 'ROUTE EXPLORED'
        : 'WILD ROUTE';
    ctx.fillText(statusText, 16, 248);

    if (distRoute) {
      ctx.fillStyle = '#b45309';
      ctx.textAlign = 'right';
      ctx.fillText(distRoute.hops === 0 ? 'HERE' : `${distRoute.hops} HOPS`, VIEW_W - 18, 217);
      ctx.textAlign = 'left';
    }

    ctx.fillStyle = '#334155';
    ctx.font = '8px monospace';
    ctx.fillText('←/→/↑/↓: SELECT  A: OPTIONS  B: CLOSE', 16, 269);

    // Action popup when player presses A on a node
    if (this.mapActionOpen) {
      const opts = this.getMapActionOptions();
      const boxH = opts.length * 19 + 18;
      const boxY = 190 - boxH;
      this.drawBox(ctx, 184, boxY, 126, boxH);
      ctx.textAlign = 'left';
      ctx.font = 'bold 9px monospace';
      opts.forEach((lbl, idx) => {
        ctx.fillStyle = idx === this.mapActionCursor ? '#0284c7' : '#0f172a';
        ctx.fillText(`${idx === this.mapActionCursor ? '▶ ' : '  '}${lbl}`, 194, boxY + 18 + idx * 19);
      });
    }
  }

  private renderTrainerCard(ctx: CanvasRenderingContext2D): void {
    this.drawBox(ctx, 10, 14, VIEW_W - 20, VIEW_H - 28);
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(16, 20, VIEW_W - 32, 28);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('TRAINER CARD', 26, 38);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(`IDNo.${String(this.save.trainerId ?? 42069).padStart(5, '0')}`, VIEW_W - 24, 38);

    // Avatar box
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(218, 60, 74, 82);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(218, 60, 74, 82);
    this.drawCharacterSprite(ctx, 243, 88, 'down', 0, '#ef4444', '#0f172a', '#f5c6a5', false, false, true);

    const mins = Math.floor(this.save.playTimeSec / 60);
    const hrs = Math.floor(mins / 60);
    const remM = mins % 60;
    const wp = this.getActiveWaypointGuidance();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(`NAME:  ${this.save.playerName}`, 24, 72);
    ctx.fillText(`MONEY: $${this.save.bag.money}`, 24, 92);
    ctx.fillText(`TIME:  ${hrs}:${String(remM).padStart(2, '0')}`, 24, 112);
    ctx.fillText(`DEX:   ${this.save.caughtDex.length}/${VECTORMON_DEX.length}`, 24, 132);
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 8px monospace';
    ctx.fillText(`WP: ${wp.name ? wp.name.slice(0, 22) : 'None'}`, 24, 152);

    // 10 Badges grid
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(`BADGES (${this.save.badges.length}/10)`, 24, 174);
    VECTORMON_TOWNS.forEach((t, i) => {
      const col = i % 5;
      const row = Math.floor(i / 5);
      const bx = 24 + col * 54;
      const by = 182 + row * 34;
      const earned = this.save.badges.includes(t.badgeId);
      ctx.fillStyle = earned ? `${t.badgeColor}` : '#e2e8f0';
      ctx.fillRect(bx, by, 46, 26);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, 46, 26);
      ctx.fillStyle = earned ? '#0f172a' : '#94a3b8';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(earned ? `★${t.index}` : `${t.index}`, bx + 23, by + 16);
    });

    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = '8px monospace';
    ctx.fillText('B: BACK TO MENU', 24, 264);
  }

  private renderOptionsScreen(ctx: CanvasRenderingContext2D): void {
    this.drawBox(ctx, 10, 14, VIEW_W - 20, VIEW_H - 28);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('OPTION', 22, 36);

    const opts = this.save.options ?? DEFAULT_OPTIONS;
    const rows: { label: string; value: string }[] = [
      { label: 'TEXT SPEED', value: opts.textSpeed.toUpperCase() },
      { label: 'BATTLE ANIM', value: opts.battleAnim ? 'ON' : 'OFF' },
      { label: 'WILD ENCOUNTERS', value: opts.lowEncounters ? 'REDUCED' : 'NORMAL' },
      { label: 'ACTIVE WAYPOINT', value: this.save.waypointMapId ? 'CLEAR' : 'NONE' },
    ];

    rows.forEach((row, i) => {
      const y = 74 + i * 40;
      ctx.fillStyle = this.optionsCursor === i ? '#e0f2fe' : '#f8fafc';
      ctx.fillRect(20, y - 16, VIEW_W - 40, 30);
      ctx.strokeStyle = this.optionsCursor === i ? '#0284c7' : '#cbd5e1';
      ctx.strokeRect(20, y - 16, VIEW_W - 40, 30);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`${this.optionsCursor === i ? '▶ ' : '  '}${row.label}`, 28, y + 3);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0284c7';
      ctx.fillText(row.value, VIEW_W - 30, y + 3);
      ctx.textAlign = 'left';
    });

    ctx.fillStyle = '#64748b';
    ctx.font = '8px monospace';
    ctx.fillText('↑/↓: SELECT  A/←/→: TOGGLE  B: BACK', 22, 260);
  }

  private drawStatusBadge(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    status: VectormonStatus,
  ): void {
    const color =
      status === 'PSN' ? '#9333ea' : status === 'BRN' ? '#ea580c' : '#ca8a04';
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 24, 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(status, x + 12, y + 8);
    ctx.textAlign = 'left';
  }

  private renderHallOfFame(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('HALL OF FAME!', VIEW_W / 2, 46);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '10px monospace';
    ctx.fillText('ALL 10 GYM BADGES EARNED!', VIEW_W / 2, 68);

    const lead = this.save.party[0];
    if (lead) {
      const sp = VECTORMON_SPECIES_MAP[lead.speciesId];
      this.drawVectormonSprite(ctx, sp, VIEW_W / 2, 136, 1.35, false, Boolean(lead.shiny));
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(`${lead.nickname} · Lv.${lead.level}`, VIEW_W / 2, 194);
    }

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '10px monospace';
    ctx.fillText(`Caught: ${this.save.caughtDex.length} / ${VECTORMON_DEX.length}`, VIEW_W / 2, 224);
    ctx.fillText(`Battles Won: ${this.save.battlesWon}`, VIEW_W / 2, 240);
    ctx.fillStyle = '#fde047';
    ctx.fillText('PRESS A TO CONTINUE EXPLORING', VIEW_W / 2, 270);
  }

  private drawBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 4.5, y + 4.5, w - 9, h - 9);
  }

  private drawHpBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, ratio: number): void {
    const r = Math.max(0, Math.min(1, ratio));
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x, y, w, 7);
    ctx.fillStyle = r > 0.5 ? '#22c55e' : r > 0.22 ? '#facc15' : '#ef4444';
    ctx.fillRect(x + 1, y + 1, Math.round((w - 2) * r), 5);
  }

  private drawWrappedText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxW: number,
    lineH: number,
  ): void {
    const words = text.split(' ');
    let line = '';
    let cy = y;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, cy);
        line = w;
        cy += lineH;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, cy);
  }
}
