import type { DraftPromptState, EnemyArchetype, FighterAction, FighterColorId, GameMode, GameState, PickupType, RunSummary } from '../game/types';

export type OnlineMode = 'online_pvp' | 'online_coop_roguelike' | 'online_coop_survival' | 'online_coop_story';

export type OnlineActionTap = 'jump' | 'dash' | 'light' | 'heavy' | 'special';

export interface OnlinePlayerInputPayload {
  left: boolean;
  right: boolean;
  down: boolean;
  actions: OnlineActionTap[];
}

export interface OnlineLobbyMember {
  clientId: string;
  slot: 1 | 2;
  nickname: string;
  color: FighterColorId;
  ready: boolean;
  isHost: boolean;
}

export interface OnlineRoomPublicState {
  code: string;
  mode: OnlineMode;
  status: 'LOBBY' | 'IN_MATCH';
  isPublic: boolean;
  pvpRoundsToWin: 2 | 3;
  pvpThemeIndex: number;
  hostClientId: string;
  players: OnlineLobbyMember[];
}

export interface PublicRoomSummary {
  code: string;
  mode: OnlineMode;
  hostNickname: string;
  playerCount: number;
  maxPlayers: number;
  pvpThemeIndex: number;
}

export interface NetPlayerSnapshot {
  slot: 1 | 2;
  id: number;
  nickname: string;
  colorId: FighterColorId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  action: FighterAction;
  actionTimer: number;
  actionDuration: number;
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
  blockHeld: boolean;
  parryFlash: boolean;
  flashWhite: boolean;
  downed: boolean;
  bleedoutRemaining: number;
  reviveProgress: number;
  pvpWins: number;
  lastPickupLabel: string | null;
  perkCount: number;
}

export interface NetEnemySnapshot {
  id: number;
  archetype: EnemyArchetype;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  scale: number;
  color: number;
  glowColor: number;
  hp: number;
  maxHp: number;
  action: FighterAction;
  actionTimer: number;
  actionDuration: number;
  windupTimer: number;
  windupDuration: number;
  pendingAttack: 'melee' | 'heavy' | 'lunge' | 'bolt' | 'bossSlam' | 'bossCombo' | null;
  flashWhite: boolean;
}

export interface NetPickupSnapshot {
  id: number;
  type: PickupType;
  x: number;
  y: number;
  age: number;
}

export interface NetEnemyProjectileSnapshot {
  x: number;
  y: number;
  vx: number;
  color: number;
  radius: number;
}

export interface NetPlayerProjectileSnapshot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
  radius: number;
}

export interface OnlineMatchSnapshot {
  t: number;
  gameState: GameState;
  mode: GameMode;
  waveOrStage: number;
  stageTitle: string;
  themeIndex: number;
  elapsedSeconds: number;
  kills: number;
  score: number;
  combo: number;
  comboTimerRatio: number;
  maxCombo: number;
  enemiesRemaining: number;
  hazardPhase: number;
  pvpRound: number;
  pvpRoundsToWin: number;
  roundWinnerSlot: 1 | 2 | null;
  xp: number;
  xpToNext: number;
  level: number;
  players: NetPlayerSnapshot[];
  enemies: NetEnemySnapshot[];
  pickups: NetPickupSnapshot[];
  enemyProjectiles: NetEnemyProjectileSnapshot[];
  playerProjectiles: NetPlayerProjectileSnapshot[];
  draftPrompt: DraftPromptState | null;
  draftWaitingSlot: 1 | 2 | null;
  summary: RunSummary | null;
}

export type OnlineMatchEvent =
  | {
      kind: 'sfx';
      sound:
        | 'whoosh'
        | 'impact'
        | 'parry'
        | 'block'
        | 'jump'
        | 'dash'
        | 'land'
        | 'special'
        | 'pickup'
        | 'stageClear'
        | 'levelUp'
        | 'zap';
      pitch?: number;
      heavy?: boolean;
      crit?: boolean;
      isDouble?: boolean;
      pickupType?: PickupType;
    }
  | { kind: 'ring'; x: number; y: number; color: number; radius: number }
  | { kind: 'sparks'; x: number; y: number; color: number; count: number; speed: number }
  | { kind: 'ink'; x: number; y: number; color: number; count: number }
  | { kind: 'dust'; x: number; y: number; dir: number }
  | { kind: 'lightning'; points: { x: number; y: number }[]; color: number }
  | { kind: 'afterimage'; x: number; y: number; facing: 1 | -1; color: number }
  | { kind: 'text'; x: number; y: number; text: string; color: number; size: number }
  | { kind: 'shake'; dx: number; dy: number }
  | {
      kind: 'ragdoll';
      x: number;
      y: number;
      vx: number;
      vy: number;
      color: number;
      lineWidth: number;
      scale: number;
    };

export type ClientToServerMessage =
  | {
      type: 'create_room';
      mode: OnlineMode;
      nickname: string;
      color: FighterColorId;
      pvpRoundsToWin: 2 | 3;
      pvpThemeIndex: number;
      isPublic: boolean;
    }
  | {
      type: 'join_room';
      roomCode: string;
      nickname: string;
      color: FighterColorId;
    }
  | { type: 'leave_room' }
  | {
      type: 'update_lobby';
      color?: FighterColorId;
      mode?: OnlineMode;
      pvpRoundsToWin?: 2 | 3;
      pvpThemeIndex?: number;
      ready?: boolean;
      isPublic?: boolean;
    }
  | { type: 'start_match' }
  | { type: 'rematch' }
  | { type: 'return_lobby' }
  | { type: 'input'; payload: OnlinePlayerInputPayload }
  | { type: 'draft_pick'; choiceIndex: number }
  | { type: 'ping'; clientTime: number };

export type ServerToClientMessage =
  | { type: 'welcome'; clientId: string }
  | { type: 'room_state'; room: OnlineRoomPublicState | null }
  | { type: 'error'; message: string }
  | { type: 'match_snapshot'; snapshot: OnlineMatchSnapshot }
  | { type: 'match_events'; events: OnlineMatchEvent[] }
  | { type: 'pong'; clientTime: number; serverTime: number };

export function onlineModeToGameMode(mode: OnlineMode): GameMode {
  switch (mode) {
    case 'online_pvp':
      return 'pvp';
    case 'online_coop_survival':
      return 'coop_survival';
    case 'online_coop_story':
      return 'coop_story';
    case 'online_coop_roguelike':
      return 'coop_roguelike';
  }
}
