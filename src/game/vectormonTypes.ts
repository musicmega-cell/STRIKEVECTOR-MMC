export type VectormonElement =
  | 'STRIKE'
  | 'BLAZE'
  | 'VOLT'
  | 'FROST'
  | 'CYBER'
  | 'SHADOW'
  | 'STEEL'
  | 'SPIRIT'
  | 'WILD';

export type VectormonStatus = 'PSN' | 'BRN' | 'PRZ';

export type VectormonTextSpeed = 'slow' | 'mid' | 'fast';

export interface VectormonOptions {
  textSpeed: VectormonTextSpeed;
  battleAnim: boolean;
  lowEncounters: boolean;
}

export interface VectormonMove {
  id: string;
  name: string;
  type: VectormonElement;
  power: number;
  accuracy: number;
  maxPp: number;
  effect?: 'heal' | 'buff_atk' | 'buff_def' | 'debuff_def' | 'status_psn' | 'status_brn' | 'status_prz';
  effectLabel?: string;
}

export interface VectormonMoveSlot {
  moveId: string;
  pp: number;
  maxPp: number;
}

export interface VectormonSpecies {
  id: string;
  dexNo: number;
  name: string;
  title: string;
  sourceLabel: string;
  type: VectormonElement;
  secondaryType?: VectormonElement;
  primaryColor: string;
  secondaryColor: string;
  accentHex: string;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  baseSpd: number;
  catchRate: number;
  movePool: string[];
  quote: string;
  callouts: string[];
  spriteShape: 'armored' | 'horned' | 'winged' | 'cyber' | 'mystic' | 'agile';
  bossKind: 'creator' | 'dark_souls' | 'south_park' | 'themed' | 'easter_egg';
}

export interface VectormonInstance {
  uid: string;
  speciesId: string;
  nickname: string;
  level: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  atkStage: number;
  defStage: number;
  status?: VectormonStatus | null;
  xp: number;
  xpToNext: number;
  moves: VectormonMoveSlot[];
  shiny?: boolean;
}

export type VectormonItemId =
  | 'vector_ball'
  | 'ultra_ball'
  | 'potion'
  | 'super_potion'
  | 'revive';

export interface VectormonBag {
  vector_ball: number;
  ultra_ball: number;
  potion: number;
  super_potion: number;
  revive: number;
  money: number;
}

export interface VectormonItemDef {
  id: VectormonItemId;
  name: string;
  shortName: string;
  price: number;
  description: string;
  category: 'ball' | 'heal';
  minBadges?: number;
}

export type VectormonTile =
  | 'grass'
  | 'tall_grass'
  | 'path'
  | 'water'
  | 'sand'
  | 'snow'
  | 'stone'
  | 'tree'
  | 'pine'
  | 'rock'
  | 'fence'
  | 'ledge'
  | 'wall'
  | 'roof_home'
  | 'roof_lab'
  | 'roof_center'
  | 'roof_gym'
  | 'roof_house'
  | 'door'
  | 'sign'
  | 'flowers'
  | 'floor_wood'
  | 'floor_lab'
  | 'floor_center'
  | 'floor_gym'
  | 'rug'
  | 'counter'
  | 'heal_pad'
  | 'bed'
  | 'pc'
  | 'table'
  | 'ball_stand'
  | 'stairs_up'
  | 'stairs_down'
  | 'statue'
  | 'bridge'
  | 'lava'
  | 'void_tile'
  | 'lamp';

export interface MapWarp {
  x: number;
  y: number;
  toMap: string;
  toX: number;
  toY: number;
  facing?: FacingDir;
}

export type FacingDir = 'up' | 'down' | 'left' | 'right';

export type NpcRole =
  | 'mom'
  | 'prof_mon'
  | 'rival'
  | 'nurse'
  | 'mart'
  | 'trainer'
  | 'gym_leader'
  | 'townsfolk'
  | 'starter_ball'
  | 'item_ball'
  | 'sign_npc';

export interface MapNpc {
  id: string;
  name: string;
  role: NpcRole;
  x: number;
  y: number;
  facing: FacingDir;
  spriteColor: string;
  hairColor?: string;
  skinColor?: string;
  dialog: string[];
  defeatedDialog?: string[];
  starterIndex?: 0 | 1 | 2;
  itemReward?: { itemId: VectormonItemId; qty: number };
  trainerTeam?: { speciesId: string; level: number }[];
  prizeMoney?: number;
  badgeId?: string;
  badgeName?: string;
  badgeColor?: string;
  accentHex?: string;
  sightRange?: number;
  blocksUntilFlag?: string;
  hideIfFlag?: string;
  showIfFlag?: string;
}

export interface TownThemePalette {
  grass: string;
  grassAlt: string;
  tallGrass: string;
  tallGrassTip: string;
  path: string;
  pathEdge: string;
  water: string;
  waterSpark: string;
  treeLeaf: string;
  treeDark: string;
  roofAccent: string;
  gymColor: string;
  centerColor: string;
  label: string;
}

export interface VectormonMapDef {
  id: string;
  name: string;
  subtitle: string;
  kind: 'interior' | 'town' | 'route' | 'center' | 'gym';
  townIndex?: number; // 1..10
  width: number;
  height: number;
  tiles: VectormonTile[][];
  warps: MapWarp[];
  npcs: MapNpc[];
  palette: TownThemePalette;
  wildPool?: string[]; // boss speciesIds
  wildMinLv?: number;
  wildMaxLv?: number;
  encounterRate?: number; // 0..1 per tall_grass step
  musicHint: 'town' | 'route' | 'center' | 'gym' | 'lab';
}

export interface TownMeta {
  index: number; // 1..10
  mapId: string;
  name: string;
  tagline: string;
  badgeId: string;
  badgeName: string;
  badgeColor: string;
  leaderBossId: string;
  leaderName: string;
  leaderTitle: string;
  specialty: VectormonElement;
  gymLevel: number;
  palette: TownThemePalette;
}

export interface WorldMapNode {
  mapId: string;
  kind: 'town' | 'route';
  label: string;
  shortLabel: string;
  subtitle: string;
  townIndex: number;
  /** Canvas pixel coordinates inside the 320x288 map viewport */
  x: number;
  y: number;
  color: string;
  neighbors: string[];
}

export interface VectormonSaveData {
  version: 1;
  playerName: string;
  trainerId?: number;
  mapId: string;
  playerX: number;
  playerY: number;
  facing: FacingDir;
  lastCenterMap: string;
  lastCenterX: number;
  lastCenterY: number;
  starterIndex: 0 | 1 | 2 | null;
  party: VectormonInstance[];
  box: VectormonInstance[];
  bag: VectormonBag;
  badges: string[];
  visitedTowns: string[];
  visitedRoutes?: string[];
  pickedItems?: string[];
  waypointMapId?: string | null;
  options?: VectormonOptions;
  seenDex: string[];
  caughtDex: string[];
  defeatedTrainers: string[];
  flags: Record<string, boolean>;
  battlesWon: number;
  stepsTaken: number;
  playTimeSec: number;
  savedAt: string;
}

export type VectormonModeScreen =
  | 'title'
  | 'overworld'
  | 'dialog'
  | 'shop'
  | 'menu'
  | 'party'
  | 'bag'
  | 'dex'
  | 'map'
  | 'card'
  | 'options'
  | 'pc'
  | 'battle'
  | 'hall_of_fame';

export interface VectormonHudSnapshot {
  screen: VectormonModeScreen;
  mapName: string;
  mapId: string;
  townIndex?: number;
  playerName: string;
  money: number;
  badgeCount: number;
  badges: string[];
  partyCount: number;
  boxCount: number;
  leadName: string;
  leadLv: number;
  leadHp: number;
  leadMaxHp: number;
  seenCount: number;
  caughtCount: number;
  totalSpecies: number;
  hasStarter: boolean;
  visitedTowns: string[];
  battlesWon: number;
  musicHint: 'title' | 'town' | 'route' | 'center' | 'gym' | 'lab' | 'battle' | 'gym_battle';
  saveExists: boolean;
  starterSelectedName?: string;
  nextObjective: string;
  waypointName: string | null;
  waypointHops: number;
  waypointDir: FacingDir | null;
}
