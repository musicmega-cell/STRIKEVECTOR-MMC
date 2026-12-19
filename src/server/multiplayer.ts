import crypto from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { FIGHTER_COLORS, getFighterColor } from '../game/colors';
import { PLAYER_MOVES, isAttackAction } from '../game/combat';
import {
  PERK_DATABASE,
  rollDraftChoices,
  type TriggerEffect,
  type TriggerEvent,
} from '../game/perks';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  buildPvpStage,
  buildStoryStage,
  buildSurvivalStage,
  STAGE_THEMES,
} from '../game/stages';
import { StatsManager } from '../game/stats';
import type {
  DraftPromptState,
  EnemyArchetype,
  FighterAction,
  FighterColorId,
  FighterColorOption,
  GameMode,
  GameState,
  MoveSpec,
  PickupType,
  RunSummary,
  StageConfig,
} from '../game/types';
import {
  onlineModeToGameMode,
  type ClientToServerMessage,
  type OnlineLobbyMember,
  type OnlineMatchEvent,
  type OnlineMatchSnapshot,
  type OnlineMode,
  type OnlinePlayerInputPayload,
  type OnlineRoomPublicState,
  type PublicRoomSummary,
  type ServerToClientMessage,
} from '../shared/multiplayer-types';

const VALID_COLORS = new Set<FighterColorId>(FIGHTER_COLORS.map((c) => c.id));
const VALID_MODES = new Set<OnlineMode>([
  'online_pvp',
  'online_coop_roguelike',
  'online_coop_survival',
  'online_coop_story',
]);

const BOSS_NAMES = [
  'Kurogane the Iron Fang',
  'Vexis of the Storm',
  'Crimson Sovereign',
  'Obsidian Executioner',
];

interface ClientConnection {
  id: string;
  ws: WebSocket;
  roomCode: string | null;
}

interface ServerPlayerEntity {
  clientId: string;
  slot: 1 | 2;
  id: number;
  nickname: string;
  colorOption: FighterColorOption;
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
  dashTimer: number;
  dashCooldown: number;
  invulnTimer: number;
  parryWindowTimer: number;
  parryFlashTimer: number;
  hitstunTimer: number;
  flashWhiteTimer: number;
  dropThroughTimer: number;
  runPhase: number;
  blockHeld: boolean;
  downed: boolean;
  bleedoutTimer: number;
  reviveProgress: number;
  pvpWins: number;
  lastPickupLabel: string | null;
  lastPickupTimer: number;
  heldLeft: boolean;
  heldRight: boolean;
  heldDown: boolean;
  jumpBuffer: number;
  dashBuffer: number;
  lightBuffer: number;
  heavyBuffer: number;
  specialBuffer: number;
}

interface ServerEnemyEntity {
  id: number;
  archetype: EnemyArchetype;
  name: string;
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
  flashWhiteTimer: number;
  didHitPlayerThisSwing: boolean;
  runPhase: number;
}

interface ServerPickup {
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

interface ServerEnemyProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  color: number;
  life: number;
  radius: number;
}

interface ServerPlayerProjectile {
  ownerSlot: 1 | 2;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  color: number;
  life: number;
  radius: number;
  bouncesLeft: number;
  hitIds: Set<number>;
}

function sanitizeRoomNickname(raw: unknown): string {
  if (typeof raw !== 'string') return 'VectorFighter';
  const cleaned = raw.replace(/[^a-zA-Z0-9 _-]/g, '').trim().replace(/\s+/g, ' ').slice(0, 20);
  return cleaned.length >= 2 ? cleaned : 'VectorFighter';
}

function sanitizeColor(raw: unknown, fallback: FighterColorId = 'cyan'): FighterColorId {
  if (typeof raw === 'string' && VALID_COLORS.has(raw as FighterColorId)) {
    return raw as FighterColorId;
  }
  return fallback;
}

function pickAlternateColor(taken: FighterColorId): FighterColorId {
  return FIGHTER_COLORS.find((c) => c.id !== taken)?.id ?? 'red';
}

class OnlineRoom {
  public readonly code: string;
  public onlineMode: OnlineMode;
  public status: 'LOBBY' | 'IN_MATCH' = 'LOBBY';
  public isPublic: boolean;
  public pvpRoundsToWin: 2 | 3;
  public pvpThemeIndex: number;
  public hostClientId: string;
  public members: OnlineLobbyMember[] = [];
  public lastActivityAt = Date.now();

  private connections = new Map<string, ClientConnection>();
  private tickInterval: ReturnType<typeof setInterval> | null = null;
  private lastTickAt = Date.now();
  private tickCounter = 0;

  // Match simulation state
  private gameState: GameState = 'PLAYING';
  private mode: GameMode = 'pvp';
  private stage: StageConfig = buildPvpStage(0);
  private worldTime = 0;
  private elapsedSeconds = 0;
  private hazardPhase = 0;
  private kills = 0;
  private score = 0;
  private combo = 0;
  private comboTimer = 0;
  private readonly maxComboDuration = 2.8;
  private maxCombo = 0;
  private xp = 0;
  private xpToNext = 60;
  private level = 1;
  private draftQueue: DraftPromptState[] = [];
  private waveNumber = 1;
  private waveSpawnQueue: EnemyArchetype[] = [];
  private waveSpawnTimer = 0;
  private stageClearTimer = 0;
  private pvpRound = 1;
  private roundOverTimer = 0;
  private roundWinnerSlot: 1 | 2 | null = null;
  private hitstopTimer = 0;
  private slowMoTimer = 0;
  private timeScale = 1;
  private nextEntityId = 1;
  private finalSummary: RunSummary | null = null;

  private players: ServerPlayerEntity[] = [];
  private enemies: ServerEnemyEntity[] = [];
  private pickups: ServerPickup[] = [];
  private enemyProjectiles: ServerEnemyProjectile[] = [];
  private playerProjectiles: ServerPlayerProjectile[] = [];
  private pendingEvents: OnlineMatchEvent[] = [];

  constructor(
    code: string,
    hostConn: ClientConnection,
    nickname: string,
    color: FighterColorId,
    mode: OnlineMode,
    pvpRoundsToWin: 2 | 3,
    pvpThemeIndex: number,
    isPublic: boolean,
  ) {
    this.code = code;
    this.onlineMode = mode;
    this.pvpRoundsToWin = pvpRoundsToWin;
    this.pvpThemeIndex = Math.max(0, Math.min(STAGE_THEMES.length - 1, pvpThemeIndex));
    this.isPublic = isPublic;
    this.hostClientId = hostConn.id;

    this.connections.set(hostConn.id, hostConn);
    this.members.push({
      clientId: hostConn.id,
      slot: 1,
      nickname,
      color,
      ready: true,
      isHost: true,
    });
  }

  public getPublicState(): OnlineRoomPublicState {
    return {
      code: this.code,
      mode: this.onlineMode,
      status: this.status,
      isPublic: this.isPublic,
      pvpRoundsToWin: this.pvpRoundsToWin,
      pvpThemeIndex: this.pvpThemeIndex,
      hostClientId: this.hostClientId,
      players: this.members.map((m) => ({ ...m })),
    };
  }

  public broadcastRoomState(): void {
    this.broadcast({ type: 'room_state', room: this.getPublicState() });
  }

  public addGuest(conn: ClientConnection, nickname: string, requestedColor: FighterColorId): boolean {
    if (this.status !== 'LOBBY' || this.members.length >= 2) {
      return false;
    }
    this.lastActivityAt = Date.now();
    const hostColor = this.members[0]?.color ?? 'cyan';
    const assignedColor = requestedColor === hostColor ? pickAlternateColor(hostColor) : requestedColor;

    this.connections.set(conn.id, conn);
    this.members.push({
      clientId: conn.id,
      slot: 2,
      nickname,
      color: assignedColor,
      ready: true,
      isHost: false,
    });
    this.broadcastRoomState();
    return true;
  }

  public removeMember(clientId: string): boolean {
    this.lastActivityAt = Date.now();
    this.connections.delete(clientId);
    const idx = this.members.findIndex((m) => m.clientId === clientId);
    if (idx === -1) return this.members.length === 0;

    const removed = this.members[idx];
    this.members.splice(idx, 1);

    if (this.members.length === 0) {
      this.stopLoop();
      return true;
    }

    // Reassign host if host left
    if (removed.isHost && this.members[0]) {
      this.hostClientId = this.members[0].clientId;
      this.members[0].isHost = true;
      this.members[0].slot = 1;
      this.members[0].ready = true;
    }

    if (this.status === 'IN_MATCH') {
      this.stopLoop();
      this.status = 'LOBBY';
      this.broadcast({
        type: 'error',
        message: `${removed.nickname} disconnected. Returned to room lobby.`,
      });
    }

    this.broadcastRoomState();
    return false;
  }

  public updateLobby(clientId: string, msg: Extract<ClientToServerMessage, { type: 'update_lobby' }>): void {
    if (this.status !== 'LOBBY') return;
    this.lastActivityAt = Date.now();
    const member = this.members.find((m) => m.clientId === clientId);
    if (!member) return;

    if (msg.color !== undefined) {
      const nextColor = sanitizeColor(msg.color, member.color);
      const otherHasColor = this.members.some((m) => m.clientId !== clientId && m.color === nextColor);
      if (!otherHasColor) {
        member.color = nextColor;
      }
    }

    if (typeof msg.ready === 'boolean' && !member.isHost) {
      member.ready = msg.ready;
    }

    if (member.isHost) {
      if (msg.mode && VALID_MODES.has(msg.mode)) {
        this.onlineMode = msg.mode;
      }
      if (msg.pvpRoundsToWin === 2 || msg.pvpRoundsToWin === 3) {
        this.pvpRoundsToWin = msg.pvpRoundsToWin;
      }
      if (typeof msg.pvpThemeIndex === 'number' && Number.isFinite(msg.pvpThemeIndex)) {
        this.pvpThemeIndex = ((Math.floor(msg.pvpThemeIndex) % STAGE_THEMES.length) + STAGE_THEMES.length) % STAGE_THEMES.length;
      }
      if (typeof msg.isPublic === 'boolean') {
        this.isPublic = msg.isPublic;
      }
    }

    this.broadcastRoomState();
  }

  public startMatch(clientId: string): { ok: true } | { ok: false; error: string } {
    if (clientId !== this.hostClientId) {
      return { ok: false, error: 'Only the room host can start the match.' };
    }
    if (this.onlineMode === 'online_pvp' && this.members.length < 2) {
      return { ok: false, error: 'Online PvP requires 2 players in the room.' };
    }
    if (this.members.some((m) => !m.ready)) {
      return { ok: false, error: 'Waiting for all players to ready up.' };
    }

    this.lastActivityAt = Date.now();
    this.status = 'IN_MATCH';
    this.initializeMatchState();
    this.broadcastRoomState();
    this.broadcastSnapshot(true);
    this.startLoop();
    return { ok: true };
  }

  public returnToLobby(clientId: string): void {
    if (clientId !== this.hostClientId) return;
    this.stopLoop();
    this.status = 'LOBBY';
    this.finalSummary = null;
    this.broadcastRoomState();
  }

  public handleInput(clientId: string, payload: OnlinePlayerInputPayload): void {
    if (this.status !== 'IN_MATCH' || this.gameState !== 'PLAYING') return;
    const p = this.players.find((pl) => pl.clientId === clientId);
    if (!p || p.downed) return;

    this.lastActivityAt = Date.now();
    p.heldLeft = Boolean(payload.left);
    p.heldRight = Boolean(payload.right);
    const nextDown = Boolean(payload.down);
    if (nextDown && !p.heldDown) {
      p.parryWindowTimer = 0.19;
    }
    p.heldDown = nextDown;

    if (Array.isArray(payload.actions)) {
      for (const act of payload.actions.slice(0, 6)) {
        if (act === 'jump') p.jumpBuffer = 0.14;
        else if (act === 'dash') p.dashBuffer = 0.14;
        else if (act === 'light') p.lightBuffer = 0.16;
        else if (act === 'heavy') p.heavyBuffer = 0.16;
        else if (act === 'special') p.specialBuffer = 0.16;
      }
    }
  }

  public handleDraftPick(clientId: string, choiceIndex: number): void {
    if (this.status !== 'IN_MATCH' || this.gameState !== 'DRAFT_PICK' || this.draftQueue.length === 0) {
      return;
    }
    const current = this.draftQueue[0];
    const player = this.players.find((p) => p.slot === current.playerSlot);
    if (!player || player.clientId !== clientId) return;

    const chosen = current.options[choiceIndex];
    if (!chosen) return;

    const prevMaxHp = player.stats.getStat('maxHp');
    const prevShield = player.stats.getStat('shield');

    player.ownedPerks[chosen.perk.id] = chosen.nextLevel;
    player.stats.addModifiers(chosen.perk.modifiers, chosen.rarity);
    if (chosen.perk.triggers) {
      for (const trig of chosen.perk.triggers) {
        player.triggers.push(trig);
      }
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
    this.pendingEvents.push({
      kind: 'ring',
      x: player.x,
      y: player.y - 36,
      color: player.colorOption.neonHex,
      radius: 95,
    });
    this.pendingEvents.push({
      kind: 'text',
      x: player.x,
      y: player.y - 84,
      text: `${chosen.perk.name.toUpperCase()} LV.${chosen.nextLevel}`,
      color: player.colorOption.neonHex,
      size: 26,
    });
    this.pendingEvents.push({ kind: 'sfx', sound: 'pickup', pickupType: 'maxhp' });

    this.draftQueue.shift();
    if (this.draftQueue.length === 0) {
      this.gameState = 'PLAYING';
    }
    this.flushEvents();
    this.broadcastSnapshot(true);
  }

  public destroy(): void {
    this.stopLoop();
    this.connections.clear();
    this.members = [];
  }

  private startLoop(): void {
    this.stopLoop();
    this.lastTickAt = Date.now();
    this.tickInterval = setInterval(() => {
      const now = Date.now();
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTickAt) / 1000));
      this.lastTickAt = now;
      this.tick(rawDt);
    }, 1000 / 60);
  }

  private stopLoop(): void {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
  }

  private isRoguelikeMode(): boolean {
    return this.mode === 'roguelike' || this.mode === 'coop_roguelike';
  }

  private initializeMatchState(): void {
    this.mode = onlineModeToGameMode(this.onlineMode);
    this.gameState = 'PLAYING';
    this.worldTime = 0;
    this.elapsedSeconds = 0;
    this.hazardPhase = 0;
    this.kills = 0;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.xp = 0;
    this.xpToNext = 60;
    this.level = 1;
    this.draftQueue = [];
    this.waveNumber = 1;
    this.waveSpawnQueue = [];
    this.waveSpawnTimer = 0;
    this.stageClearTimer = 0;
    this.pvpRound = 1;
    this.roundOverTimer = 0;
    this.roundWinnerSlot = null;
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.timeScale = 1;
    this.finalSummary = null;
    this.enemies = [];
    this.pickups = [];
    this.enemyProjectiles = [];
    this.playerProjectiles = [];
    this.pendingEvents = [];

    const m1 = this.members[0];
    const m2 = this.members[1];

    if (this.mode === 'pvp' && m1 && m2) {
      this.stage = buildPvpStage(this.pvpThemeIndex);
      this.players = [
        this.createPlayer(m1, ARENA_WIDTH * 0.24, 1),
        this.createPlayer(m2, ARENA_WIDTH * 0.76, -1),
      ];
      this.pendingEvents.push({
        kind: 'text',
        x: ARENA_WIDTH * 0.5,
        y: ARENA_HEIGHT * 0.34,
        text: 'ROUND 1 · FIGHT',
        color: this.stage.palette.accent,
        size: 38,
      });
    } else if (this.mode === 'coop_survival') {
      this.stage = buildSurvivalStage();
      this.players = m2
        ? [
            this.createPlayer(m1, ARENA_WIDTH * 0.42, 1),
            this.createPlayer(m2, ARENA_WIDTH * 0.58, -1),
          ]
        : [this.createPlayer(m1, ARENA_WIDTH * 0.5, 1)];
      this.setupSurvivalWave(1);
    } else {
      this.stage = buildStoryStage(1);
      this.players = m2
        ? [
            this.createPlayer(m1, ARENA_WIDTH * 0.22, 1),
            this.createPlayer(m2, ARENA_WIDTH * 0.32, 1),
          ]
        : [this.createPlayer(m1, ARENA_WIDTH * 0.25, 1)];
      this.setupStoryStage(1);
    }
  }

  private createPlayer(member: OnlineLobbyMember, startX: number, facing: 1 | -1): ServerPlayerEntity {
    const startY = this.stage.floorY;
    const isPvp = this.mode === 'pvp';
    const stats = new StatsManager(isPvp);
    return {
      clientId: member.clientId,
      slot: member.slot,
      id: -member.slot,
      nickname: member.nickname,
      colorOption: getFighterColor(member.color),
      x: startX,
      y: startY,
      vx: 0,
      vy: 0,
      facing,
      grounded: true,
      jumpsLeft: 1 + Math.floor(stats.getStat('extraJumps')),
      hp: stats.getStat('maxHp'),
      shield: stats.getStat('shield'),
      timeSinceDamage: 5,
      energy: isPvp ? 0 : 35,
      maxEnergy: 100,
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
      dashTimer: 0,
      dashCooldown: 0,
      invulnTimer: 0,
      parryWindowTimer: 0,
      parryFlashTimer: 0,
      hitstunTimer: 0,
      flashWhiteTimer: 0,
      dropThroughTimer: 0,
      runPhase: 0,
      blockHeld: false,
      downed: false,
      bleedoutTimer: 12,
      reviveProgress: 0,
      pvpWins: 0,
      lastPickupLabel: null,
      lastPickupTimer: 0,
      heldLeft: false,
      heldRight: false,
      heldDown: false,
      jumpBuffer: 0,
      dashBuffer: 0,
      lightBuffer: 0,
      heavyBuffer: 0,
      specialBuffer: 0,
    };
  }

  private resetPlayerForPvpRound(p: ServerPlayerEntity, startX: number, facing: 1 | -1): void {
    p.x = startX;
    p.y = this.stage.floorY;
    p.vx = 0;
    p.vy = 0;
    p.facing = facing;
    p.grounded = true;
    p.jumpsLeft = 1 + Math.floor(p.stats.getStat('extraJumps'));
    p.hp = p.stats.getStat('maxHp');
    p.shield = p.stats.getStat('shield');
    p.energy = 0;
    p.action = 'idle';
    p.actionTimer = 0;
    p.actionDuration = 0;
    p.currentMove = null;
    p.moveHitIds.clear();
    p.comboQueue = null;
    p.dashTimer = 0;
    p.dashCooldown = 0;
    p.invulnTimer = 0.5;
    p.parryWindowTimer = 0;
    p.parryFlashTimer = 0;
    p.hitstunTimer = 0;
    p.flashWhiteTimer = 0;
    p.blockHeld = false;
    p.downed = false;
    p.jumpBuffer = 0;
    p.dashBuffer = 0;
    p.lightBuffer = 0;
    p.heavyBuffer = 0;
    p.specialBuffer = 0;
  }

  private tick(rawDt: number): void {
    this.worldTime += rawDt;
    this.tickCounter += 1;

    if (this.gameState === 'GAME_OVER' || this.gameState === 'DRAFT_PICK') {
      if (this.tickCounter % 6 === 0) {
        this.broadcastSnapshot(false);
      }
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
      if (this.tickCounter % 2 === 0) this.broadcastSnapshot(false);
      return;
    }

    const dt = rawDt * this.timeScale;
    this.elapsedSeconds += dt;
    this.hazardPhase += dt;

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    if (this.gameState === 'ROUND_OVER') {
      this.roundOverTimer -= rawDt;
      if (this.roundOverTimer <= 0) {
        const p1 = this.players[0];
        const p2 = this.players[1];
        if (p1 && p2 && (p1.pvpWins >= this.pvpRoundsToWin || p2.pvpWins >= this.pvpRoundsToWin)) {
          this.finishPvpMatch();
        } else if (p1 && p2) {
          this.pvpRound += 1;
          this.roundWinnerSlot = null;
          this.gameState = 'PLAYING';
          this.enemyProjectiles = [];
          this.playerProjectiles = [];
          this.resetPlayerForPvpRound(p1, ARENA_WIDTH * 0.24, 1);
          this.resetPlayerForPvpRound(p2, ARENA_WIDTH * 0.76, -1);
          this.pendingEvents.push({
            kind: 'text',
            x: ARENA_WIDTH * 0.5,
            y: ARENA_HEIGHT * 0.34,
            text: `ROUND ${this.pvpRound} · FIGHT`,
            color: this.stage.palette.accent,
            size: 38,
          });
          this.flushEvents();
          this.broadcastSnapshot(true);
        }
      } else if (this.tickCounter % 2 === 0) {
        this.broadcastSnapshot(false);
      }
      return;
    }

    if (this.gameState === 'STAGE_CLEAR') {
      this.stageClearTimer -= rawDt;
      if (this.stageClearTimer <= 0) {
        this.gameState = 'PLAYING';
        this.setupStoryStage(this.waveNumber + 1);
        this.flushEvents();
        this.broadcastSnapshot(true);
      } else if (this.tickCounter % 2 === 0) {
        this.broadcastSnapshot(false);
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

    this.flushEvents();
    if (this.tickCounter % 2 === 0 || this.gameState !== 'PLAYING') {
      this.broadcastSnapshot(false);
    }
  }

  private getTeamCurse(): number {
    return this.players.reduce((acc, p) => acc + p.stats.getStat('curse'), 0);
  }

  private setupSurvivalWave(wave: number): void {
    this.waveNumber = wave;
    const isCoop = this.players.length > 1;
    const curseMult = 1 + this.getTeamCurse();
    const queue: EnemyArchetype[] = [];
    const total = Math.round(((isCoop ? 6 : 4) + Math.floor(wave * (isCoop ? 2.4 : 1.8))) * curseMult);

    for (let i = 0; i < total; i++) {
      const r = Math.random();
      if (wave >= 3 && r < 0.22) queue.push('striker');
      else if (wave >= 2 && r < 0.44) queue.push('brute');
      else queue.push('rusher');
    }
    if (wave % 5 === 0) queue.push('boss');

    this.waveSpawnQueue = queue;
    this.waveSpawnTimer = 0.4;
    this.reviveDownedAllies(0.4);
    this.pendingEvents.push({
      kind: 'text',
      x: ARENA_WIDTH * 0.5,
      y: ARENA_HEIGHT * 0.34,
      text: wave % 5 === 0 ? `WAVE ${wave} · BOSS` : `WAVE ${wave}`,
      color: wave % 5 === 0 ? 0xf43f5e : 0x38bdf8,
      size: 38,
    });
  }

  private setupStoryStage(stageNum: number): void {
    this.waveNumber = stageNum;
    this.stage = buildStoryStage(stageNum);

    const isCoop = this.players.length > 1;
    const curseMult = 1 + this.getTeamCurse() * 0.6;
    const count = Math.round((isCoop ? this.stage.enemyCount * 1.4 : this.stage.enemyCount) * curseMult);

    const queue: EnemyArchetype[] = [];
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      if (stageNum >= 2 && r < 0.26) queue.push('striker');
      else if (r < 0.48) queue.push('brute');
      else queue.push('rusher');
    }
    if (this.stage.hasBoss) queue.push('boss');

    this.waveSpawnQueue = queue;
    this.waveSpawnTimer = 0.45;
    this.reviveDownedAllies(0.45);

    this.players.forEach((p, idx) => {
      p.x = ARENA_WIDTH * (isCoop ? (idx === 0 ? 0.2 : 0.3) : 0.25);
      p.y = this.stage.floorY;
      p.vx = 0;
      p.vy = 0;
      p.facing = 1;
    });

    this.pendingEvents.push({
      kind: 'text',
      x: ARENA_WIDTH * 0.5,
      y: ARENA_HEIGHT * 0.32,
      text: `STAGE ${stageNum} · ${this.stage.title.toUpperCase()}`,
      color: this.stage.palette.accent,
      size: 34,
    });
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
        this.pendingEvents.push({ kind: 'ring', x: p.x, y: p.y - 30, color: p.colorOption.neonHex, radius: 60 });
      }
    }
  }

  private spawnEnemy(archetype: EnemyArchetype): void {
    const coopScale = this.players.length > 1 ? 1.25 : 1;
    const curse = this.getTeamCurse();
    const scaleFactor = (1 + (this.waveNumber - 1) * 0.14) * coopScale * (1 + curse * 0.5);
    const speedCurse = 1 + Math.min(0.45, curse * 0.25);

    const side = Math.random() < 0.5 ? -1 : 1;
    const spawnX = side < 0 ? 70 + Math.random() * 140 : ARENA_WIDTH - 70 - Math.random() * 140;
    const spawnY = this.stage.floorY - (Math.random() < 0.3 ? 190 : 0);

    let maxHp = 48;
    let damage = 10;
    let speed = 250;
    let poise = 0;
    let scale = 1;
    let color = 0xf87171;
    let glowColor = 0xef4444;
    let name = 'Rusher';

    if (archetype === 'rusher') {
      maxHp = Math.round(44 * scaleFactor);
      damage = Math.round(9 * (1 + (this.waveNumber - 1) * 0.08));
      speed = (295 + Math.min(90, this.waveNumber * 5)) * speedCurse;
      color = 0xfb7185;
      glowColor = 0xf43f5e;
      name = 'Rusher';
    } else if (archetype === 'brute') {
      maxHp = Math.round(105 * scaleFactor);
      damage = Math.round(18 * (1 + (this.waveNumber - 1) * 0.09));
      speed = 165 * speedCurse;
      poise = 1;
      scale = 1.24;
      color = 0xfbbf24;
      glowColor = 0xf59e0b;
      name = 'Brute';
    } else if (archetype === 'striker') {
      maxHp = Math.round(58 * scaleFactor);
      damage = Math.round(13 * (1 + (this.waveNumber - 1) * 0.08));
      speed = 240 * speedCurse;
      scale = 1.02;
      color = 0xc084fc;
      glowColor = 0xa855f7;
      name = 'Striker';
    } else if (archetype === 'boss') {
      maxHp = Math.round(360 * scaleFactor);
      damage = Math.round(24 * (1 + (this.waveNumber - 1) * 0.09));
      speed = 225 * speedCurse;
      poise = 2;
      scale = 1.42;
      color = 0xffffff;
      glowColor = 0xef4444;
      const bossIdx = Math.floor((this.waveNumber - 1) / 3) % BOSS_NAMES.length;
      name = BOSS_NAMES[bossIdx];
    }

    const target = this.getNearestActivePlayer(spawnX, spawnY) ?? this.players[0];
    this.enemies.push({
      id: this.nextEntityId++,
      archetype,
      name,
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
      attackCooldown: 0.5 + Math.random() * 0.4,
      hitstunTimer: 0,
      flashWhiteTimer: 0,
      didHitPlayerThisSwing: false,
      runPhase: Math.random() * Math.PI * 2,
    });
    this.pendingEvents.push({ kind: 'sparks', x: spawnX, y: spawnY - 30, color: glowColor, count: 8, speed: 160 });
  }

  private getNearestActivePlayer(x: number, y: number): ServerPlayerEntity | null {
    let best: ServerPlayerEntity | null = null;
    let bestDist = Infinity;
    for (const p of this.players) {
      if (p.downed || p.hp <= 0) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  private updateSpawning(dt: number): void {
    if (this.waveSpawnQueue.length > 0) {
      this.waveSpawnTimer -= dt;
      const curse = this.getTeamCurse();
      const maxActive = Math.min(12, (this.players.length > 1 ? 4 : 3) + Math.floor(this.waveNumber * 0.65 + curse * 2));
      if (this.waveSpawnTimer <= 0 && this.enemies.length < maxActive) {
        const nextType = this.waveSpawnQueue.shift()!;
        this.spawnEnemy(nextType);
        this.waveSpawnTimer = nextType === 'boss' ? 1.2 : Math.max(0.38, 1.0 - this.waveNumber * 0.03);
      }
      return;
    }

    if (this.enemies.length === 0) {
      if (this.mode === 'coop_survival') {
        this.setupSurvivalWave(this.waveNumber + 1);
      } else if (this.gameState === 'PLAYING') {
        this.gameState = 'STAGE_CLEAR';
        this.stageClearTimer = 1.9;
        this.pendingEvents.push({ kind: 'sfx', sound: 'stageClear' });
        this.reviveDownedAllies(0.45);
        for (const p of this.players) {
          const maxHp = p.stats.getStat('maxHp');
          p.hp = Math.min(maxHp, p.hp + Math.round(maxHp * 0.2));
          this.fireTriggers(p, 'onStageClear', p.x, p.y - 34);
        }
        this.pendingEvents.push({
          kind: 'text',
          x: ARENA_WIDTH * 0.5,
          y: ARENA_HEIGHT * 0.42,
          text: 'STAGE CLEAR +20% HP',
          color: 0x10b981,
          size: 30,
        });
      }
    }
  }

  private updateCoopRevive(dt: number): void {
    const p1 = this.players[0];
    const p2 = this.players[1];
    if (!p1 || !p2) return;

    for (const [downedP, helper] of [
      [p1, p2],
      [p2, p1],
    ] as [ServerPlayerEntity, ServerPlayerEntity][]) {
      if (!downedP.downed) continue;

      downedP.bleedoutTimer -= dt;
      if (!helper.downed && Math.hypot(helper.x - downedP.x, helper.y - downedP.y) < 82) {
        downedP.reviveProgress += dt / 1.5;
        if (downedP.reviveProgress >= 1) {
          downedP.downed = false;
          downedP.reviveProgress = 0;
          downedP.bleedoutTimer = 12;
          downedP.hp = Math.round(downedP.stats.getStat('maxHp') * 0.45);
          downedP.action = 'idle';
          downedP.invulnTimer = 1.2;
          this.pendingEvents.push({ kind: 'sfx', sound: 'pickup', pickupType: 'maxhp' });
          this.pendingEvents.push({
            kind: 'ring',
            x: downedP.x,
            y: downedP.y - 26,
            color: downedP.colorOption.neonHex,
            radius: 78,
          });
          this.pendingEvents.push({
            kind: 'text',
            x: downedP.x,
            y: downedP.y - 72,
            text: `P${downedP.slot} REVIVED!`,
            color: downedP.colorOption.neonHex,
            size: 28,
          });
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

  private updatePlayer(p: ServerPlayerEntity, dt: number): void {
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

    if (p.jumpBuffer > 0) p.jumpBuffer -= dt;
    if (p.dashBuffer > 0) p.dashBuffer -= dt;
    if (p.lightBuffer > 0) p.lightBuffer -= dt;
    if (p.heavyBuffer > 0) p.heavyBuffer -= dt;
    if (p.specialBuffer > 0) p.specialBuffer -= dt;
    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.parryWindowTimer > 0) p.parryWindowTimer -= dt;
    if (p.parryFlashTimer > 0) p.parryFlashTimer -= dt;
    if (p.flashWhiteTimer > 0) p.flashWhiteTimer -= dt;
    if (p.dropThroughTimer > 0) p.dropThroughTimer -= dt;

    const moveDir = (p.heldRight ? 1 : 0) - (p.heldLeft ? 1 : 0);
    const downHeld = p.heldDown;

    if (p.hitstunTimer > 0) {
      p.hitstunTimer -= dt;
      p.action = 'hitstun';
      p.blockHeld = false;
      this.applyPhysics(p, dt, false);
      return;
    }

    const moveSpeed = p.stats.getStat('moveSpeed');
    const atkSpeed = Math.max(0.5, p.stats.getStat('attackSpeed'));

    if (p.dashBuffer > 0 && p.dashCooldown <= 0 && p.action !== 'dash' && p.action !== 'special') {
      p.dashBuffer = 0;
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
      this.pendingEvents.push({ kind: 'sfx', sound: 'dash' });
      this.pendingEvents.push({ kind: 'dust', x: p.x, y: p.y, dir: -dir });
      this.fireTriggers(p, 'onDash', p.x, p.y - 32);
    }

    if (p.action === 'dash') {
      p.actionTimer += dt;
      if (Math.random() < 0.75) {
        this.pendingEvents.push({
          kind: 'afterimage',
          x: p.x,
          y: p.y,
          facing: p.facing,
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

    if (p.specialBuffer > 0 && p.energy >= p.maxEnergy && p.action !== 'special') {
      p.specialBuffer = 0;
      p.energy = 0;
      p.blockHeld = false;
      this.startPlayerAttack(p, 'special');
      p.invulnTimer = 0.45;
      p.vx = 0;
      p.vy = Math.min(0, p.vy);
      this.pendingEvents.push({ kind: 'sfx', sound: 'special' });
      const sizeScale = p.stats.getStat('size');
      this.pendingEvents.push({
        kind: 'ring',
        x: p.x,
        y: p.y - 36,
        color: p.colorOption.neonHex,
        radius: 255 * sizeScale,
      });
      this.pendingEvents.push({
        kind: 'sparks',
        x: p.x,
        y: p.y - 36,
        color: p.colorOption.softHex,
        count: 24,
        speed: 420,
      });
      this.pendingEvents.push({ kind: 'shake', dx: 0, dy: 12 });
      this.spawnPlayerProjectiles(p, 1.5);
    }

    const wantAirSlam =
      !p.grounded &&
      p.action !== 'airSlam' &&
      p.action !== 'special' &&
      (p.heavyBuffer > 0 || (downHeld && p.lightBuffer > 0));

    if (wantAirSlam) {
      p.heavyBuffer = 0;
      p.lightBuffer = 0;
      p.blockHeld = false;
      this.startPlayerAttack(p, 'airSlam');
      p.vx *= 0.35;
      p.vy = 940;
      this.pendingEvents.push({ kind: 'sfx', sound: 'whoosh', pitch: 0.85 });
    }

    if (p.heavyBuffer > 0 && p.grounded && p.action !== 'heavy' && p.action !== 'special') {
      p.heavyBuffer = 0;
      p.blockHeld = false;
      if (moveDir !== 0) p.facing = moveDir as 1 | -1;
      this.startPlayerAttack(p, 'heavy');
      this.pendingEvents.push({ kind: 'sfx', sound: 'whoosh', pitch: 0.8 });
      this.spawnPlayerProjectiles(p, 1.0);
    }

    if (p.lightBuffer > 0 && p.action !== 'special' && p.action !== 'airSlam') {
      const startupScaled = (p.currentMove?.startup ?? 0.06) / atkSpeed;
      if (!isAttackAction(p.action)) {
        p.lightBuffer = 0;
        p.blockHeld = false;
        if (moveDir !== 0) p.facing = moveDir as 1 | -1;
        this.startPlayerAttack(p, 'light1');
        this.pendingEvents.push({ kind: 'sfx', sound: 'whoosh', pitch: 1.2 });
      } else if (p.action === 'light1' && p.actionTimer > startupScaled) {
        p.lightBuffer = 0;
        p.comboQueue = 'light2';
      } else if (p.action === 'light2' && p.actionTimer > startupScaled) {
        p.lightBuffer = 0;
        p.comboQueue = 'light3';
      }
    }

    if (isAttackAction(p.action) && p.currentMove) {
      const m = p.currentMove;
      p.actionTimer += dt;

      if (p.action === 'airSlam') {
        p.vy = 960;
        this.pendingEvents.push({
          kind: 'afterimage',
          x: p.x,
          y: p.y,
          facing: p.facing,
          color: p.colorOption.neonHex,
        });
        if (p.grounded) {
          this.performMoveHitbox(p, m, true);
          this.pendingEvents.push({
            kind: 'ring',
            x: p.x,
            y: p.y - 6,
            color: p.colorOption.neonHex,
            radius: 175 * p.stats.getStat('size'),
          });
          this.pendingEvents.push({ kind: 'dust', x: p.x, y: p.y, dir: 1 });
          this.pendingEvents.push({ kind: 'dust', x: p.x, y: p.y, dir: -1 });
          this.pendingEvents.push({ kind: 'shake', dx: 0, dy: 10 });
          this.pendingEvents.push({ kind: 'sfx', sound: 'impact', heavy: true, crit: false });
          this.spawnPlayerProjectiles(p, 1.1);
          p.action = 'idle';
          p.currentMove = null;
        } else {
          this.applyPhysics(p, dt, false);
          return;
        }
      } else {
        const activeStart = m.startup / atkSpeed;
        const activeEnd = (m.startup + m.active) / atkSpeed;

        if (p.actionTimer >= activeStart && p.actionTimer <= activeEnd) {
          this.performMoveHitbox(p, m, false);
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
          this.pendingEvents.push({
            kind: 'sfx',
            sound: 'whoosh',
            pitch: next === 'light3' ? 0.92 : 1.15,
          });
          if (next === 'light3') {
            this.spawnPlayerProjectiles(p, 0.9);
          }
          this.applyPhysics(p, dt, false);
          return;
        }

        if (p.actionTimer >= p.actionDuration) {
          p.action = p.grounded ? 'idle' : 'fall';
          p.currentMove = null;
          p.comboQueue = null;
        } else {
          this.applyPhysics(p, dt, false);
          return;
        }
      }
    }

    p.blockHeld = downHeld && p.grounded;
    if (p.blockHeld) {
      p.action = 'block';
      p.vx *= Math.pow(0.005, dt);
      if (p.jumpBuffer > 0 && p.y < this.stage.floorY - 8) {
        p.jumpBuffer = 0;
        p.dropThroughTimer = 0.22;
        p.grounded = false;
        p.y += 4;
      }
      this.applyPhysics(p, dt, true);
      return;
    }

    const targetVx = moveDir * moveSpeed;
    const accel = p.grounded ? 26 : 16;
    p.vx += (targetVx - p.vx) * Math.min(1, dt * accel);
    if (moveDir !== 0) p.facing = moveDir as 1 | -1;

    if (p.jumpBuffer > 0 && p.jumpsLeft > 0) {
      const isAirJump = !p.grounded;
      p.jumpBuffer = 0;
      p.vy = isAirJump ? -620 : -670;
      p.grounded = false;
      p.jumpsLeft -= 1;
      this.pendingEvents.push({ kind: 'sfx', sound: 'jump', isDouble: isAirJump });
      this.pendingEvents.push({ kind: 'dust', x: p.x, y: p.y, dir: 1 });
      this.pendingEvents.push({ kind: 'dust', x: p.x, y: p.y, dir: -1 });
      if (isAirJump) {
        this.pendingEvents.push({
          kind: 'ring',
          x: p.x,
          y: p.y,
          color: p.colorOption.neonHex,
          radius: 42,
        });
      }
    }

    const wasGrounded = p.grounded;
    this.applyPhysics(p, dt, downHeld);
    if (!wasGrounded && p.grounded) {
      this.pendingEvents.push({ kind: 'sfx', sound: 'land' });
      this.pendingEvents.push({ kind: 'dust', x: p.x, y: p.y, dir: 1 });
      this.pendingEvents.push({ kind: 'dust', x: p.x, y: p.y, dir: -1 });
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
    p: ServerPlayerEntity,
    id: 'light1' | 'light2' | 'light3' | 'heavy' | 'airSlam' | 'special',
  ): void {
    const move = PLAYER_MOVES[id];
    const atkSpeed = Math.max(0.5, p.stats.getStat('attackSpeed'));
    p.action = id;
    p.actionTimer = 0;
    p.actionDuration = (move.startup + move.active + move.recovery) / atkSpeed;
    p.currentMove = move;
    p.moveHitIds.clear();
    p.comboQueue = null;
  }

  private spawnPlayerProjectiles(p: ServerPlayerEntity, dmgMult: number): void {
    const count = Math.floor(p.stats.getStat('projectileCount'));
    if (count <= 0) return;

    const speed = p.stats.getStat('projectileSpeed');
    const bounces = Math.floor(p.stats.getStat('projectileBounces'));
    const sizeMult = p.stats.getStat('size');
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
        hitIds: new Set<number>(),
      });
    }
  }

  private performMoveHitbox(attacker: ServerPlayerEntity, move: MoveSpec, forceArea: boolean): void {
    const sizeScale = attacker.stats.getStat('size');
    const hitCenterX = attacker.x + (move.isArea || forceArea ? 0 : attacker.facing * move.offsetX * sizeScale);
    const hitCenterY = attacker.y + move.offsetY;
    const rx = move.rangeX * sizeScale;
    const ry = move.rangeY * sizeScale;

    if (this.mode === 'pvp') {
      for (const defender of this.players) {
        if (defender.id === attacker.id || attacker.moveHitIds.has(defender.id)) continue;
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

  private applyHitToPvpPlayer(attacker: ServerPlayerEntity, defender: ServerPlayerEntity, move: MoveSpec): void {
    if (defender.invulnTimer > 0 || this.gameState !== 'PLAYING') return;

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
      this.pendingEvents.push({ kind: 'sfx', sound: 'parry' });
      this.pendingEvents.push({
        kind: 'ring',
        x: defender.x + defender.facing * 18,
        y: defender.y - 36,
        color: 0xfbbf24,
        radius: 95,
      });
      this.pendingEvents.push({
        kind: 'sparks',
        x: defender.x + defender.facing * 18,
        y: defender.y - 36,
        color: 0xfef08a,
        count: 18,
        speed: 360,
      });
      this.pendingEvents.push({ kind: 'text', x: defender.x, y: defender.y - 84, text: 'PARRY!', color: 0xfbbf24, size: 32 });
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
      this.pendingEvents.push({ kind: 'sfx', sound: 'block' });
      defender.vx = dir * move.knockbackX * 0.45;
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.025);
      this.pendingEvents.push({ kind: 'sparks', x: impactX, y: impactY, color: defender.colorOption.neonHex, count: 8, speed: 210 });
      this.pendingEvents.push({
        kind: 'text',
        x: defender.x,
        y: defender.y - 76,
        text: `BLOCK -${finalDmg}`,
        color: defender.colorOption.softHex,
        size: 22,
      });
    } else {
      const isHeavy = move.damageMult >= 1.4 || isCrit;
      this.hitstopTimer = Math.max(this.hitstopTimer, isCrit ? move.hitstop * 1.2 : move.hitstop);
      this.pendingEvents.push({ kind: 'sfx', sound: 'impact', heavy: isHeavy, crit: isCrit });
      this.pendingEvents.push({ kind: 'shake', dx: dir * (isHeavy ? 9 : 4.5), dy: isHeavy ? 5 : 2.5 });

      const kbMult = attacker.stats.getStat('knockback');
      defender.vx = dir * move.knockbackX * 0.85 * kbMult;
      defender.vy = move.knockbackY * 0.85;
      if (defender.vy < -80) defender.grounded = false;
      defender.hitstunTimer = move.launches ? 0.4 : 0.24;
      defender.action = 'hitstun';
      defender.currentMove = null;

      this.pendingEvents.push({
        kind: 'sparks',
        x: impactX,
        y: impactY,
        color: isCrit ? 0xfbbf24 : attacker.colorOption.neonHex,
        count: isHeavy ? 14 : 8,
        speed: isHeavy ? 340 : 220,
      });
      this.pendingEvents.push({
        kind: 'ink',
        x: impactX,
        y: impactY,
        color: defender.colorOption.neonHex,
        count: isHeavy ? 9 : 5,
      });
      if (isHeavy) {
        this.pendingEvents.push({
          kind: 'ring',
          x: impactX,
          y: impactY,
          color: isCrit ? 0xfbbf24 : attacker.colorOption.neonHex,
          radius: 56,
        });
      }
      this.pendingEvents.push({
        kind: 'text',
        x: defender.x,
        y: defender.y - 74,
        text: isOvercrit ? `${finalDmg}!!` : isCrit ? `${finalDmg}!` : `${finalDmg}`,
        color: isCrit ? 0xfbbf24 : attacker.colorOption.softHex,
        size: isCrit ? 30 : 24,
      });
    }

    if (defender.hp <= 0) {
      this.handlePvpRoundKO(attacker, defender, dir * move.knockbackX * 1.15, move.knockbackY - 140);
    }
  }

  private handlePvpRoundKO(
    winner: ServerPlayerEntity,
    loser: ServerPlayerEntity,
    impulseVx: number,
    impulseVy: number,
  ): void {
    winner.pvpWins += 1;
    this.roundWinnerSlot = winner.slot;
    this.gameState = 'ROUND_OVER';
    this.roundOverTimer = 2.2;
    this.slowMoTimer = 0.65;
    this.pendingEvents.push({ kind: 'shake', dx: impulseVx > 0 ? 14 : -14, dy: 9 });
    this.pendingEvents.push({
      kind: 'ragdoll',
      x: loser.x,
      y: loser.y,
      vx: impulseVx,
      vy: impulseVy,
      color: loser.colorOption.neonHex,
      lineWidth: 3.4,
      scale: 1,
    });
    this.pendingEvents.push({
      kind: 'ring',
      x: loser.x,
      y: loser.y - 34,
      color: winner.colorOption.neonHex,
      radius: 145,
    });
    this.pendingEvents.push({
      kind: 'ink',
      x: loser.x,
      y: loser.y - 34,
      color: loser.colorOption.neonHex,
      count: 18,
    });
    this.pendingEvents.push({ kind: 'sfx', sound: 'stageClear' });
    this.flushEvents();
    this.broadcastSnapshot(true);
  }

  private finishPvpMatch(): void {
    this.gameState = 'GAME_OVER';
    const p1 = this.players[0];
    const p2 = this.players[1];
    const winnerSlot: 1 | 2 = p1.pvpWins >= p2.pvpWins ? 1 : 2;
    this.finalSummary = {
      mode: 'pvp',
      kills: 0,
      score: Math.max(p1.pvpWins, p2.pvpWins),
      maxCombo: 0,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      waveOrStage: this.pvpRound,
      stageTitle: this.stage.title,
      finalDamage: Math.round(p1.stats.getStat('damage')),
      finalMaxHp: Math.round(p1.stats.getStat('maxHp')),
      finalArmorPct: Math.round(p1.stats.getDamageReduction() * 100),
      isNewBestScore: false,
      isNewBestProgress: false,
      pvpWinnerSlot: winnerSlot,
      pvpWins: [p1.pvpWins, p2.pvpWins],
      p1ColorName: p1.colorOption.name,
      p2ColorName: p2.colorOption.name,
    };
    this.stopLoop();
    this.broadcastSnapshot(true);
  }

  private applyHitToEnemy(attacker: ServerPlayerEntity, e: ServerEnemyEntity, move: MoveSpec): void {
    const { damage: rawDmg, isCrit, isOvercrit } = attacker.stats.rollCrit(move.damageMult);
    const isElite = e.archetype === 'brute' || e.archetype === 'boss';
    const eliteMult = isElite ? attacker.stats.getStat('eliteDamage') : 1;
    const damage = Math.max(1, Math.round(rawDmg * eliteMult));

    e.hp -= damage;
    e.flashWhiteTimer = 0.085;

    const lsHeal = attacker.stats.rollLifestealHeal();
    if (lsHeal > 0) {
      attacker.hp = Math.min(attacker.stats.getStat('maxHp'), attacker.hp + lsHeal);
    }

    const dir = e.x >= attacker.x ? 1 : -1;
    const kbMult = attacker.stats.getStat('knockback');
    const kbScale = (e.archetype === 'boss' ? 0.35 : e.archetype === 'brute' ? 0.55 : 1) * kbMult;
    e.vx = dir * move.knockbackX * kbScale;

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
    this.score += Math.round(damage * (1 + this.combo * 0.08));

    const isHeavy = move.damageMult >= 1.4 || isCrit;
    this.hitstopTimer = Math.max(this.hitstopTimer, isCrit ? move.hitstop * 1.25 : move.hitstop);
    this.pendingEvents.push({ kind: 'sfx', sound: 'impact', heavy: isHeavy, crit: isCrit });
    this.pendingEvents.push({ kind: 'shake', dx: dir * (isHeavy ? 9 : 4.5), dy: isHeavy ? 5 : 2.5 });

    const impactX = (attacker.x + e.x) * 0.5;
    const impactY = e.y - 36 * e.scale;
    this.pendingEvents.push({
      kind: 'sparks',
      x: impactX,
      y: impactY,
      color: isCrit ? 0xfbbf24 : attacker.colorOption.neonHex,
      count: isHeavy ? 14 : 8,
      speed: isHeavy ? 340 : 220,
    });
    this.pendingEvents.push({ kind: 'ink', x: impactX, y: impactY, color: e.color, count: isHeavy ? 9 : 5 });
    if (isHeavy) {
      this.pendingEvents.push({
        kind: 'ring',
        x: impactX,
        y: impactY,
        color: isCrit ? 0xfbbf24 : 0xffffff,
        radius: 52 * attacker.stats.getStat('size'),
      });
    }
    this.pendingEvents.push({
      kind: 'text',
      x: e.x + (Math.random() - 0.5) * 18,
      y: e.y - 68 * e.scale,
      text: isOvercrit ? `${damage}!!` : isCrit ? `${damage}!` : `${damage}`,
      color: isCrit ? 0xfbbf24 : 0xffffff,
      size: isOvercrit ? 34 : isCrit ? 30 : 23,
    });

    this.fireTriggers(attacker, 'onHit', e.x, e.y - 36, e);
    if (isCrit) {
      this.fireTriggers(attacker, 'onCrit', e.x, e.y - 36, e);
    }

    if (e.hp <= 0) {
      this.killEnemy(attacker, e, dir * move.knockbackX * 1.1, move.knockbackY - 120);
    }
  }

  private fireTriggers(
    p: ServerPlayerEntity,
    event: TriggerEvent,
    originX: number,
    originY: number,
    primaryTarget?: ServerEnemyEntity,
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
        this.pendingEvents.push({ kind: 'ring', x: originX, y: originY, color: p.colorOption.neonHex, radius });
        this.pendingEvents.push({ kind: 'sfx', sound: 'impact', heavy: true, crit: false });
        for (const e of [...this.enemies]) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - originX, (e.y - 32) - originY) <= radius) {
            e.hp -= dmg;
            e.flashWhiteTimer = 0.08;
            e.vx = (e.x >= originX ? 1 : -1) * 260;
            this.pendingEvents.push({ kind: 'text', x: e.x, y: e.y - 70, text: `${dmg}`, color: p.colorOption.softHex, size: 22 });
            if (e.hp <= 0) this.killEnemy(p, e, e.vx, -180);
          }
        }
      } else if (trig.actionId === 'chain_lightning') {
        const bounces = Math.floor(trig.params.bounces ?? 3);
        const dmg = Math.max(4, Math.round(p.stats.getStat('damage') * (trig.params.damageRatio ?? 0.65)));
        this.pendingEvents.push({ kind: 'sfx', sound: 'zap' });
        const hitSet = new Set<number>();
        if (primaryTarget) hitSet.add(primaryTarget.id);
        let curX = originX;
        let curY = originY;

        for (let b = 0; b < bounces; b++) {
          let nearest: ServerEnemyEntity | null = null;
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
          const pts: { x: number; y: number }[] = [{ x: curX, y: curY }];
          for (let s = 1; s < 5; s++) {
            const t = s / 5;
            pts.push({
              x: curX + (nx - curX) * t + (Math.random() - 0.5) * 26,
              y: curY + (ny - curY) * t + (Math.random() - 0.5) * 26,
            });
          }
          pts.push({ x: nx, y: ny });
          this.pendingEvents.push({ kind: 'lightning', points: pts, color: 0x38bdf8 });

          nearest.hp -= dmg;
          nearest.flashWhiteTimer = 0.08;
          this.pendingEvents.push({ kind: 'sparks', x: nx, y: ny, color: 0x38bdf8, count: 6, speed: 200 });
          this.pendingEvents.push({ kind: 'text', x: nx, y: ny - 34, text: `${dmg}`, color: 0x7dd3fc, size: 22 });
          if (nearest.hp <= 0) {
            this.killEnemy(p, nearest, (nx >= curX ? 1 : -1) * 220, -140);
          }
          curX = nx;
          curY = ny;
        }
      } else if (trig.actionId === 'burst_nova') {
        const radius = (trig.params.radius ?? 115) * sizeScale;
        const dmg = Math.max(4, Math.round(p.stats.getStat('damage') * (trig.params.damageRatio ?? 0.8)));
        p.energy = Math.min(p.maxEnergy, p.energy + (trig.params.energyGain ?? 10));
        this.pendingEvents.push({ kind: 'ring', x: originX, y: originY, color: 0xf43f5e, radius });
        this.pendingEvents.push({ kind: 'sparks', x: originX, y: originY, color: 0xf43f5e, count: 12, speed: 260 });
        for (const e of [...this.enemies]) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - originX, (e.y - 32) - originY) <= radius) {
            e.hp -= dmg;
            e.flashWhiteTimer = 0.08;
            this.pendingEvents.push({ kind: 'text', x: e.x, y: e.y - 68, text: `${dmg}`, color: 0xfda4af, size: 22 });
            if (e.hp <= 0) this.killEnemy(p, e, 160, -160);
          }
        }
      }
    }
  }

  private killEnemy(killer: ServerPlayerEntity, e: ServerEnemyEntity, impulseVx: number, impulseVy: number): void {
    const idx = this.enemies.indexOf(e);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);

    this.kills += 1;
    const killBonus =
      e.archetype === 'boss' ? 1200 : e.archetype === 'brute' ? 280 : e.archetype === 'striker' ? 200 : 120;
    this.score += Math.round(killBonus * (1 + this.getTeamCurse() * 0.4));

    this.pendingEvents.push({
      kind: 'ragdoll',
      x: e.x,
      y: e.y,
      vx: impulseVx,
      vy: impulseVy,
      color: e.color,
      lineWidth: e.archetype === 'brute' ? 4.5 : 3.2,
      scale: e.scale,
    });
    this.pendingEvents.push({
      kind: 'ink',
      x: e.x,
      y: e.y - 32 * e.scale,
      color: e.glowColor,
      count: e.archetype === 'boss' ? 22 : 12,
    });
    this.pendingEvents.push({
      kind: 'ring',
      x: e.x,
      y: e.y - 32 * e.scale,
      color: e.glowColor,
      radius: e.archetype === 'boss' ? 145 : 64,
    });

    this.fireTriggers(killer, 'onKill', e.x, e.y - 32 * e.scale);

    const isFinalStoryKill =
      (this.mode === 'coop_story' || this.isRoguelikeMode()) &&
      this.enemies.length === 0 &&
      this.waveSpawnQueue.length === 0;
    if (e.archetype === 'boss' || isFinalStoryKill) {
      this.slowMoTimer = 0.48;
      this.pendingEvents.push({ kind: 'shake', dx: impulseVx > 0 ? 12 : -12, dy: 8 });
    }

    this.maybeSpawnDrop(e);
  }

  private maybeSpawnDrop(e: ServerEnemyEntity): void {
    if (this.isRoguelikeMode()) {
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
    if (roll < lowHpBias) type = 'heal';
    else if (roll < lowHpBias + 0.24) type = 'dmg';
    else if (roll < lowHpBias + 0.48) type = 'armor';
    else type = 'maxhp';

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
    for (const e of [...this.enemies]) {
      if (e.hp <= 0) continue;
      if (e.flashWhiteTimer > 0) e.flashWhiteTimer -= dt;
      if (e.attackCooldown > 0) e.attackCooldown -= dt;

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
            this.pendingEvents.push({ kind: 'sfx', sound: 'whoosh', pitch: 1.5 });
            e.action = 'light2';
            e.actionTimer = 0;
            e.actionDuration = 0.28;
            e.attackCooldown = 1.45;
          } else if (atk === 'lunge') {
            e.vx = e.facing * 620;
            e.action = 'light2';
            e.actionTimer = 0;
            e.actionDuration = 0.32;
            e.attackCooldown = 1.3;
            this.pendingEvents.push({ kind: 'sfx', sound: 'dash' });
          } else if (atk === 'bossSlam') {
            e.vy = -260;
            e.vx = e.facing * 240;
            e.action = 'heavy';
            e.actionTimer = 0;
            e.actionDuration = 0.45;
            e.attackCooldown = 1.35;
            this.pendingEvents.push({ kind: 'ring', x: e.x, y: e.y - 8, color: 0xf43f5e, radius: 155 });
            this.pendingEvents.push({ kind: 'shake', dx: 0, dy: 8 });
            this.pendingEvents.push({ kind: 'sfx', sound: 'impact', heavy: true, crit: false });
            for (const p of this.players) {
              if (!p.downed && Math.hypot(p.x - e.x, p.y - e.y) < 155) {
                this.damagePlayer(p, e.damage * 1.25, e, dirToPlayer * 420);
              }
            }
          } else {
            e.vx = e.facing * (atk === 'heavy' ? 190 : 140);
            e.action = atk === 'heavy' ? 'heavy' : 'light1';
            e.actionTimer = 0;
            e.actionDuration = atk === 'heavy' ? 0.42 : 0.3;
            e.attackCooldown = atk === 'heavy' ? 1.4 : 0.95;
            this.pendingEvents.push({ kind: 'sfx', sound: 'whoosh', pitch: atk === 'heavy' ? 0.75 : 1.1 });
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
        if (e.actionTimer >= e.actionDuration) e.action = 'idle';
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
            e.windupDuration = 0.42;
            e.windupTimer = 0.42;
          }
        }
      } else {
        const engageRange = e.archetype === 'boss' ? 110 : e.archetype === 'brute' ? 88 : 68;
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
              e.pendingAttack = Math.random() < 0.4 ? 'bossSlam' : 'heavy';
              e.windupDuration = 0.44;
              e.windupTimer = 0.44;
            } else if (e.archetype === 'brute') {
              e.pendingAttack = 'heavy';
              e.windupDuration = 0.52;
              e.windupTimer = 0.52;
            } else {
              e.pendingAttack = 'melee';
              e.windupDuration = 0.34;
              e.windupTimer = 0.34;
            }
          }
        }
      }

      this.applyPhysics(e, dt, false);

      if (!e.grounded) e.action = e.vy < 0 ? 'jump' : 'fall';
      else if (Math.abs(e.vx) > 35) {
        e.action = 'run';
        e.runPhase += dt * (Math.abs(e.vx) / 36);
      } else {
        e.action = 'idle';
      }
    }
  }

  private damagePlayer(
    p: ServerPlayerEntity,
    rawDamage: number,
    attacker: ServerEnemyEntity | null,
    knockbackX: number,
  ): void {
    if (p.invulnTimer > 0 || p.downed || this.gameState !== 'PLAYING') return;

    if (p.parryWindowTimer > 0) {
      p.parryWindowTimer = 0;
      p.parryFlashTimer = 0.35;
      p.invulnTimer = 0.3;
      p.energy = Math.min(p.maxEnergy, p.energy + 35);
      this.score += 250;
      this.hitstopTimer = 0.085;
      this.pendingEvents.push({ kind: 'sfx', sound: 'parry' });
      this.pendingEvents.push({ kind: 'ring', x: p.x + p.facing * 20, y: p.y - 36, color: 0xfbbf24, radius: 95 });
      this.pendingEvents.push({ kind: 'sparks', x: p.x + p.facing * 20, y: p.y - 36, color: 0xfef08a, count: 18, speed: 360 });
      this.pendingEvents.push({ kind: 'text', x: p.x, y: p.y - 84, text: 'PARRY!', color: 0xfbbf24, size: 32 });

      if (attacker) {
        attacker.hitstunTimer = 1.1;
        attacker.windupTimer = 0;
        attacker.pendingAttack = null;
        attacker.vx = -p.facing * 280;
        attacker.action = 'hitstun';
      }
      this.fireTriggers(p, 'onParry', p.x, p.y - 34);
      return;
    }

    if (Math.random() < p.stats.getDodgeChance()) {
      p.invulnTimer = 0.28;
      this.pendingEvents.push({ kind: 'sfx', sound: 'whoosh', pitch: 1.6 });
      this.pendingEvents.push({ kind: 'text', x: p.x, y: p.y - 78, text: 'DODGE!', color: 0x38bdf8, size: 24 });
      return;
    }

    const blocked = p.blockHeld;
    const dr = p.stats.getDamageReduction();
    let dmg = rawDamage * (1 - dr);
    if (blocked) dmg *= 0.25;
    dmg = Math.max(1, Math.round(dmg));

    p.timeSinceDamage = 0;

    const thorns = Math.round(p.stats.getStat('thorns'));
    if (thorns > 0 && attacker) {
      attacker.hp -= thorns;
      attacker.flashWhiteTimer = 0.08;
      this.pendingEvents.push({ kind: 'text', x: attacker.x, y: attacker.y - 68, text: `${thorns}`, color: 0xfbbf24, size: 20 });
      if (attacker.hp <= 0) this.killEnemy(p, attacker, -p.facing * 220, -140);
    }

    let remainingDmg = dmg;
    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, remainingDmg);
      p.shield -= absorbed;
      remainingDmg -= absorbed;
    }

    p.hp = Math.max(0, p.hp - remainingDmg);
    p.flashWhiteTimer = 0.1;

    if (blocked) {
      this.pendingEvents.push({ kind: 'sfx', sound: 'block' });
      p.vx = knockbackX * 0.45;
      p.energy = Math.min(p.maxEnergy, p.energy + 10);
      this.pendingEvents.push({
        kind: 'sparks',
        x: p.x + p.facing * 18,
        y: p.y - 34,
        color: p.colorOption.neonHex,
        count: 8,
        speed: 210,
      });
      this.pendingEvents.push({
        kind: 'text',
        x: p.x,
        y: p.y - 76,
        text: `BLOCK -${dmg}`,
        color: p.colorOption.softHex,
        size: 22,
      });
    } else {
      this.pendingEvents.push({ kind: 'sfx', sound: 'impact', heavy: false, crit: false });
      p.invulnTimer = 0.32;
      p.hitstunTimer = 0.18;
      p.vx = knockbackX;
      p.vy = -160;
      p.grounded = false;
      this.combo = 0;
      this.comboTimer = 0;
      this.pendingEvents.push({ kind: 'shake', dx: knockbackX > 0 ? 8 : -8, dy: 6 });
      this.pendingEvents.push({ kind: 'ink', x: p.x, y: p.y - 34, color: 0xef4444, count: 9 });
      this.pendingEvents.push({ kind: 'text', x: p.x, y: p.y - 76, text: `-${dmg}`, color: 0xef4444, size: 26 });
      this.fireTriggers(p, 'onTakeDamage', p.x, p.y - 34);
    }

    if (p.hp <= 0) {
      if (this.players.length > 1) {
        const partner = this.players.find((other) => other.id !== p.id);
        if (partner && !partner.downed && partner.hp > 0) {
          p.downed = true;
          p.bleedoutTimer = 12;
          p.reviveProgress = 0;
          p.action = 'downed';
          this.pendingEvents.push({ kind: 'text', x: p.x, y: p.y - 72, text: `P${p.slot} DOWNED!`, color: 0xf43f5e, size: 28 });
          return;
        }
      }
      this.triggerGameOver();
    }
  }

  private triggerGameOver(): void {
    this.gameState = 'GAME_OVER';
    for (const p of this.players) {
      this.pendingEvents.push({
        kind: 'ragdoll',
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: -240,
        color: p.colorOption.neonHex,
        lineWidth: 3.4,
        scale: 1,
      });
      this.pendingEvents.push({ kind: 'ink', x: p.x, y: p.y - 36, color: p.colorOption.neonHex, count: 14 });
    }
    this.pendingEvents.push({ kind: 'sfx', sound: 'impact', heavy: true, crit: false });

    const p1 = this.players[0];
    this.finalSummary = {
      mode: this.mode,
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
      isNewBestScore: false,
      isNewBestProgress: false,
    };
    this.flushEvents();
    this.stopLoop();
    this.broadcastSnapshot(true);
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
          this.pendingEvents.push({ kind: 'sparks', x: proj.x, y: proj.y, color: proj.color, count: 8, speed: 180 });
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
        const opp = this.players.find((pl) => pl.slot !== proj.ownerSlot);
        if (opp && !proj.hitIds.has(opp.id) && Math.hypot(opp.x - proj.x, (opp.y - 34) - proj.y) < proj.radius + 22) {
          proj.hitIds.add(opp.id);
          this.applyHitToPvpPlayer(owner, opp, PLAYER_MOVES.light2);
          this.pendingEvents.push({ kind: 'sparks', x: proj.x, y: proj.y, color: proj.color, count: 8, speed: 220 });
        }
      } else {
        for (const e of [...this.enemies]) {
          if (e.hp <= 0 || proj.hitIds.has(e.id)) continue;
          if (Math.hypot(e.x - proj.x, (e.y - 34 * e.scale) - proj.y) < proj.radius + 24 * e.scale) {
            proj.hitIds.add(e.id);
            e.hp -= proj.damage;
            e.flashWhiteTimer = 0.08;
            e.vx = (proj.vx >= 0 ? 1 : -1) * 140;
            this.pendingEvents.push({ kind: 'sparks', x: proj.x, y: proj.y, color: proj.color, count: 7, speed: 210 });
            this.pendingEvents.push({ kind: 'text', x: e.x, y: e.y - 68 * e.scale, text: `${proj.damage}`, color: proj.color, size: 22 });
            if (e.hp <= 0) this.killEnemy(owner, e, e.vx * 1.4, -150);
          }
        }
      }
    }
  }

  private updateHazards(_dt: number): void {
    if (this.stage.hazards.length === 0) return;

    for (const h of this.stage.hazards) {
      const cycle = this.hazardPhase % h.interval;
      const active = cycle > h.interval - 0.9;
      if (!active) continue;
      for (const p of this.players) {
        if (
          !p.downed &&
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
        pk.vy = Math.abs(pk.vy) > 60 ? -pk.vy * 0.42 : 0;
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

  private applyPickup(p: ServerPlayerEntity, pk: ServerPickup): void {
    if (pk.type === 'xp') {
      const xpGain = p.stats.getStat('xpGain');
      const gained = Math.max(1, Math.round((pk.value || 15) * xpGain));
      this.xp += gained;
      this.pendingEvents.push({ kind: 'sfx', sound: 'pickup', pickupType: 'xp' });
      this.pendingEvents.push({ kind: 'sparks', x: pk.x, y: pk.y, color: 0x38bdf8, count: 6, speed: 150 });
      if (this.xp >= this.xpToNext) {
        this.triggerLevelUpDraft();
      }
      return;
    }

    this.pendingEvents.push({ kind: 'sfx', sound: 'pickup', pickupType: pk.type });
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
    this.pendingEvents.push({ kind: 'ring', x: pk.x, y: pk.y, color, radius: 46 });
    this.pendingEvents.push({ kind: 'sparks', x: pk.x, y: pk.y, color, count: 10, speed: 200 });
    this.pendingEvents.push({ kind: 'text', x: p.x, y: p.y - 84, text: label, color, size: 26 });
  }

  private triggerLevelUpDraft(): void {
    this.xp -= this.xpToNext;
    this.level += 1;
    this.xpToNext = Math.round(this.xpToNext * 1.32 + 24);
    this.pendingEvents.push({ kind: 'sfx', sound: 'levelUp' });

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
      for (const p of this.players) p.blockHeld = false;
      this.flushEvents();
      this.broadcastSnapshot(true);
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
  ): void {
    const prevY = ent.y;
    ent.vy += 1750 * dt;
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

  private flushEvents(): void {
    if (this.pendingEvents.length === 0) return;
    const events = this.pendingEvents;
    this.pendingEvents = [];
    this.broadcast({ type: 'match_events', events });
  }

  private broadcastSnapshot(_force: boolean): void {
    const activeDraft = this.draftQueue[0] ?? null;

    for (const [clientId, conn] of this.connections) {
      if (conn.ws.readyState !== WebSocket.OPEN) continue;
      const member = this.members.find((m) => m.clientId === clientId);
      const personalDraft =
        activeDraft && member && activeDraft.playerSlot === member.slot ? activeDraft : null;

      const snapshot: OnlineMatchSnapshot = {
        t: this.worldTime,
        gameState: this.gameState,
        mode: this.mode,
        waveOrStage: this.waveNumber,
        stageTitle: this.stage.title,
        themeIndex: this.stage.themeIndex,
        elapsedSeconds: Math.floor(this.elapsedSeconds),
        kills: this.kills,
        score: this.score,
        combo: this.combo,
        comboTimerRatio: Math.max(0, this.comboTimer / this.maxComboDuration),
        maxCombo: this.maxCombo,
        enemiesRemaining: this.enemies.length + this.waveSpawnQueue.length,
        hazardPhase: this.hazardPhase,
        pvpRound: this.pvpRound,
        pvpRoundsToWin: this.pvpRoundsToWin,
        roundWinnerSlot: this.roundWinnerSlot,
        xp: this.xp,
        xpToNext: this.xpToNext,
        level: this.level,
        players: this.players.map((p) => ({
          slot: p.slot,
          id: p.id,
          nickname: p.nickname,
          colorId: p.colorOption.id,
          x: Math.round(p.x * 10) / 10,
          y: Math.round(p.y * 10) / 10,
          vx: Math.round(p.vx),
          vy: Math.round(p.vy),
          facing: p.facing,
          action: p.action,
          actionTimer: p.actionTimer,
          actionDuration: p.actionDuration,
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
          blockHeld: p.blockHeld,
          parryFlash: p.parryFlashTimer > 0,
          flashWhite: p.flashWhiteTimer > 0,
          downed: p.downed,
          bleedoutRemaining: Math.max(0, Math.ceil(p.bleedoutTimer)),
          reviveProgress: p.reviveProgress,
          pvpWins: p.pvpWins,
          lastPickupLabel: p.lastPickupLabel,
          perkCount: Object.values(p.ownedPerks).reduce((a, b) => a + b, 0),
        })),
        enemies: this.enemies.map((e) => ({
          id: e.id,
          archetype: e.archetype,
          name: e.name,
          x: Math.round(e.x * 10) / 10,
          y: Math.round(e.y * 10) / 10,
          vx: Math.round(e.vx),
          vy: Math.round(e.vy),
          facing: e.facing,
          scale: e.scale,
          color: e.color,
          glowColor: e.glowColor,
          hp: Math.max(0, Math.ceil(e.hp)),
          maxHp: e.maxHp,
          action: e.action,
          actionTimer: e.actionTimer,
          actionDuration: e.actionDuration,
          windupTimer: e.windupTimer,
          windupDuration: e.windupDuration,
          pendingAttack: e.pendingAttack,
          flashWhite: e.flashWhiteTimer > 0,
        })),
        pickups: this.pickups.map((pk) => ({
          id: pk.id,
          type: pk.type,
          x: Math.round(pk.x),
          y: Math.round(pk.y),
          age: Math.round(pk.age * 100) / 100,
        })),
        enemyProjectiles: this.enemyProjectiles.map((ep) => ({
          x: Math.round(ep.x),
          y: Math.round(ep.y),
          vx: Math.round(ep.vx),
          color: ep.color,
          radius: ep.radius,
        })),
        playerProjectiles: this.playerProjectiles.map((pp) => ({
          x: Math.round(pp.x),
          y: Math.round(pp.y),
          vx: Math.round(pp.vx),
          vy: Math.round(pp.vy),
          color: pp.color,
          radius: pp.radius,
        })),
        draftPrompt: personalDraft,
        draftWaitingSlot:
          activeDraft && (activeDraft.playerSlot === 1 || activeDraft.playerSlot === 2)
            ? activeDraft.playerSlot
            : null,
        summary: this.finalSummary,
      };

      this.sendTo(conn.ws, { type: 'match_snapshot', snapshot });
    }
  }

  private broadcast(msg: ServerToClientMessage): void {
    const serialized = JSON.stringify(msg);
    for (const conn of this.connections.values()) {
      if (conn.ws.readyState === WebSocket.OPEN) {
        conn.ws.send(serialized);
      }
    }
  }

  private sendTo(ws: WebSocket, msg: ServerToClientMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }
}

const rooms = new Map<string, OnlineRoom>();
const clients = new Map<string, ClientConnection>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      code += chars[bytes[i] % chars.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

export function getPublicRooms(): PublicRoomSummary[] {
  const list: PublicRoomSummary[] = [];
  for (const room of rooms.values()) {
    if (room.status === 'LOBBY' && room.isPublic && room.members.length < 2) {
      list.push({
        code: room.code,
        mode: room.onlineMode,
        hostNickname: room.members[0]?.nickname ?? 'Host',
        playerCount: room.members.length,
        maxPlayers: 2,
        pvpThemeIndex: room.pvpThemeIndex,
      });
    }
  }
  return list;
}

export function getActiveRoomCount(): number {
  return rooms.size;
}

function sendJson(ws: WebSocket, msg: ServerToClientMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function leaveCurrentRoom(conn: ClientConnection): void {
  if (!conn.roomCode) return;
  const room = rooms.get(conn.roomCode);
  conn.roomCode = null;
  if (!room) return;
  const empty = room.removeMember(conn.id);
  if (empty) {
    room.destroy();
    rooms.delete(room.code);
  }
}

export interface MultiplayerServerHandle {
  close: () => Promise<void>;
}

export function attachMultiplayerServer(httpServer: HttpServer): MultiplayerServerHandle {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 16 * 1024,
  });

  httpServer.on('upgrade', (request, socket, head) => {
    const reqUrl = request.url || '/';
    const pathname = reqUrl.split('?')[0];
    if (pathname !== '/ws/multiplayer') {
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  // Clean up idle rooms older than 15 minutes
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - 15 * 60 * 1000;
    for (const [code, room] of rooms.entries()) {
      if (room.lastActivityAt < cutoff) {
        room.destroy();
        rooms.delete(code);
      }
    }
  }, 60 * 1000);
  cleanupTimer.unref();

  wss.on('connection', (ws) => {
    const clientId = crypto.randomUUID();
    const conn: ClientConnection = { id: clientId, ws, roomCode: null };
    clients.set(clientId, conn);

    sendJson(ws, { type: 'welcome', clientId });

    ws.on('message', (raw) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientToServerMessage;
      } catch {
        sendJson(ws, { type: 'error', message: 'Invalid message format.' });
        return;
      }

      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'ping') {
        sendJson(ws, {
          type: 'pong',
          clientTime: typeof msg.clientTime === 'number' ? msg.clientTime : Date.now(),
          serverTime: Date.now(),
        });
        return;
      }

      if (msg.type === 'create_room') {
        leaveCurrentRoom(conn);
        const mode: OnlineMode = VALID_MODES.has(msg.mode) ? msg.mode : 'online_pvp';
        const nickname = sanitizeRoomNickname(msg.nickname);
        const color = sanitizeColor(msg.color, 'cyan');
        const pvpRounds: 2 | 3 = msg.pvpRoundsToWin === 3 ? 3 : 2;
        const themeIdx =
          typeof msg.pvpThemeIndex === 'number' && Number.isFinite(msg.pvpThemeIndex)
            ? Math.max(0, Math.min(STAGE_THEMES.length - 1, Math.floor(msg.pvpThemeIndex)))
            : 0;
        const isPublic = Boolean(msg.isPublic);

        const code = generateRoomCode();
        const room = new OnlineRoom(code, conn, nickname, color, mode, pvpRounds, themeIdx, isPublic);
        rooms.set(code, room);
        conn.roomCode = code;
        room.broadcastRoomState();
        return;
      }

      if (msg.type === 'join_room') {
        const cleanCode =
          typeof msg.roomCode === 'string' ? msg.roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
        const target = rooms.get(cleanCode);
        if (!target) {
          sendJson(ws, { type: 'error', message: `Room "${cleanCode || 'UNKNOWN'}" not found.` });
          return;
        }
        if (target.status !== 'LOBBY') {
          sendJson(ws, { type: 'error', message: 'That match has already started.' });
          return;
        }
        if (target.members.length >= 2) {
          sendJson(ws, { type: 'error', message: 'That room is already full (2/2).' });
          return;
        }

        leaveCurrentRoom(conn);
        const nickname = sanitizeRoomNickname(msg.nickname);
        const color = sanitizeColor(msg.color, 'red');
        const joined = target.addGuest(conn, nickname, color);
        if (!joined) {
          sendJson(ws, { type: 'error', message: 'Unable to join room.' });
          return;
        }
        conn.roomCode = target.code;
        return;
      }

      if (msg.type === 'leave_room') {
        leaveCurrentRoom(conn);
        sendJson(ws, { type: 'room_state', room: null });
        return;
      }

      const room = conn.roomCode ? rooms.get(conn.roomCode) : null;
      if (!room) return;

      if (msg.type === 'update_lobby') {
        room.updateLobby(conn.id, msg);
      } else if (msg.type === 'start_match' || msg.type === 'rematch') {
        const res = room.startMatch(conn.id);
        if (!res.ok) {
          sendJson(ws, { type: 'error', message: res.error });
        }
      } else if (msg.type === 'return_lobby') {
        room.returnToLobby(conn.id);
      } else if (msg.type === 'input' && msg.payload) {
        room.handleInput(conn.id, msg.payload);
      } else if (msg.type === 'draft_pick' && typeof msg.choiceIndex === 'number') {
        room.handleDraftPick(conn.id, Math.floor(msg.choiceIndex));
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(conn);
      clients.delete(clientId);
    });
  });

  return {
    close: async () => {
      clearInterval(cleanupTimer);
      for (const room of rooms.values()) {
        room.destroy();
      }
      rooms.clear();

      for (const conn of clients.values()) {
        try {
          conn.ws.close(1001, 'Server shutting down');
        } catch {
          try {
            conn.ws.terminate();
          } catch {
            // ignore socket termination errors
          }
        }
      }
      clients.clear();

      await new Promise<void>((resolve) => {
        wss.close(() => resolve());
      });
    },
  };
}
