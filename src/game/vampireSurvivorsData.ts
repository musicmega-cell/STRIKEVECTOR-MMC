import { CREATOR_BOSSES, DARK_SOULS_CHAPTERS } from './bosses';
import { BOSS_CATALOG, type BossCompendiumState, type BossGameModeCategory } from './bossCatalog';
import { FIGHTER_COLORS } from './colors';
import { SOUTH_PARK_BOYS, SOUTH_PARK_CELEBRITY_MINI_BOSSES, SOUTH_PARK_ENEMIES } from './southPark';
import { THEMED_UNIVERSES } from './themedUniverses';
import type { ThemedUniverseId } from './types';

export type VsWeaponId =
  | 'crimson_whip'
  | 'vector_wand'
  | 'mysterion_kunai'
  | 'spin_greatsword'
  | 'boom_cross'
  | 'king_shuriken'
  | 'hellfire_wand'
  | 'city_garlic'
  | 'lightning_fork'
  | 'runetracer_rail'
  | 'sandevistan_wire'
  | 'laurel_shield';

export type VsPassiveId =
  | 'spinach'
  | 'armor_plate'
  | 'crimson_heart'
  | 'pummarola'
  | 'empty_tome'
  | 'candelabrador'
  | 'bracer'
  | 'spellbinder'
  | 'duplicator'
  | 'wings'
  | 'attractorb'
  | 'clover'
  | 'skull_curse';

export interface VsWeaponDef {
  id: VsWeaponId;
  name: string;
  evolvedName: string;
  catalystPassive: VsPassiveId;
  iconText: string;
  color: string;
  evolvedColor: string;
  maxLevel: number;
  baseDamage: number;
  baseCooldown: number;
  baseArea: number;
  baseSpeed: number;
  baseAmount: number;
  baseDuration: number;
  pierce: number;
  description: string;
  levelNotes: string[];
  evolvedDescription: string;
}

export interface VsPassiveDef {
  id: VsPassiveId;
  name: string;
  perkOrigin: string;
  iconText: string;
  color: string;
  maxLevel: number;
  statKey:
    | 'might'
    | 'armor'
    | 'maxHpPct'
    | 'regen'
    | 'cooldown'
    | 'area'
    | 'projSpeed'
    | 'duration'
    | 'amount'
    | 'moveSpeed'
    | 'magnet'
    | 'luck'
    | 'curse';
  perLevel: number;
  description: string;
}

export interface VsCharacterDef {
  id: string;
  name: string;
  title: string;
  category: 'core' | 'south_park' | ThemedUniverseId | 'unlocked_boss';
  sourceLabel: string;
  startingWeapon: VsWeaponId;
  primaryColor: string;
  accentColor: string;
  unlockCostGold: number;
  starterUnlocked?: boolean;
  perkSummary: string;
  bonusMight?: number;
  bonusSpeed?: number;
  bonusMaxHp?: number;
  bonusArmor?: number;
  bonusArea?: number;
  bonusCooldown?: number;
  bonusAmount?: number;
  bonusMagnet?: number;
  bonusLuck?: number;
  quote: string;
}

export interface VsStageDef {
  id: 'mad_forest' | 'inlaid_library' | 'night_city' | 'abyss_kiln' | 'boss_pantheon';
  name: string;
  subtitle: string;
  description: string;
  floorColor: string;
  gridColor: string;
  accentColor: string;
  durationMinutes: number;
  goldBonusPct: number;
  xpBonusPct: number;
  enemyHpMult: number;
  enemySpeedMult: number;
  bossFrequencySec: number;
  isCorridor?: boolean;
  hasDigitalRain?: boolean;
}

export interface VsMetaPowerupDef {
  id:
    | 'might'
    | 'max_hp'
    | 'recovery'
    | 'armor'
    | 'move_speed'
    | 'area'
    | 'cooldown'
    | 'amount'
    | 'magnet'
    | 'luck'
    | 'growth'
    | 'greed'
    | 'revival';
  name: string;
  maxRank: number;
  baseCost: number;
  costStep: number;
  perRankLabel: string;
  description: string;
  color: string;
}

export interface VsEnemyTemplate {
  id: string;
  name: string;
  sourceLabel: string;
  color: string;
  glowColor: string;
  baseHp: number;
  baseSpeed: number;
  baseDamage: number;
  radius: number;
  xpValue: number;
  kind: 'minion' | 'miniboss' | 'boss';
  catalogId?: string;
  sourceMode?: BossGameModeCategory;
}

export interface VsSaveState {
  gold: number;
  selectedCharacterId: string;
  selectedStageId: VsStageDef['id'];
  unlockedCharacterIds: string[];
  metaRanks: Partial<Record<VsMetaPowerupDef['id'], number>>;
  bestSurvivalSeconds: number;
  bestKills: number;
  totalRuns: number;
  totalKills: number;
  victories: number;
}

const VS_SAVE_KEY = 'strikevector_vampire_survivors_v1';

export const VS_WEAPONS: Record<VsWeaponId, VsWeaponDef> = {
  crimson_whip: {
    id: 'crimson_whip',
    name: 'Crimson Whip',
    evolvedName: 'Bloody Tear',
    catalystPassive: 'crimson_heart',
    iconText: 'WHIP',
    color: '#ef4444',
    evolvedColor: '#fb7185',
    maxLevel: 8,
    baseDamage: 24,
    baseCooldown: 1.25,
    baseArea: 115,
    baseSpeed: 1,
    baseAmount: 1,
    baseDuration: 0.24,
    pierce: 99,
    description: 'Lashes horizontally across hordes in front of and behind you.',
    levelNotes: [
      'Passes through enemies horizontally.',
      'Fires +1 whip lash behind you.',
      '+8 Base Damage.',
      '+20% Lash Area.',
      '+8 Base Damage.',
      '+1 Additional Parallel Lash.',
      '+10 Base Damage.',
      '+25% Lash Area & -15% Cooldown.',
    ],
    evolvedDescription: 'CRITICAL LIFESTEAL · Sweeps twice with crimson crits that restore HP.',
  },
  vector_wand: {
    id: 'vector_wand',
    name: 'Vector Wand',
    evolvedName: 'Holy Vector Wand',
    catalystPassive: 'empty_tome',
    iconText: 'WAND',
    color: '#38bdf8',
    evolvedColor: '#bae6fd',
    maxLevel: 8,
    baseDamage: 18,
    baseCooldown: 1.05,
    baseArea: 12,
    baseSpeed: 460,
    baseAmount: 1,
    baseDuration: 1.4,
    pierce: 1,
    description: 'Fires arcane energy bolts automatically at the nearest enemy.',
    levelNotes: [
      'Locks onto nearest foe.',
      '+1 Bolt fired per volley.',
      '-15% Cooldown.',
      '+1 Bolt fired per volley.',
      '+8 Base Damage.',
      '+1 Pierce through targets.',
      '+1 Bolt fired per volley.',
      '+10 Base Damage & +20% Velocity.',
    ],
    evolvedDescription: 'RAPID STREAM · Fires an unbroken torrent of hyper-velocity vector bolts.',
  },
  mysterion_kunai: {
    id: 'mysterion_kunai',
    name: 'Mysterion Kunai',
    evolvedName: 'Thousand Edge',
    catalystPassive: 'bracer',
    iconText: 'KUNA',
    color: '#f97316',
    evolvedColor: '#fde047',
    maxLevel: 8,
    baseDamage: 15,
    baseCooldown: 0.9,
    baseArea: 10,
    baseSpeed: 560,
    baseAmount: 2,
    baseDuration: 1.1,
    pierce: 1,
    description: 'Throws rapid ninja knives in the direction you are moving.',
    levelNotes: [
      'Throws fast blades forward.',
      '+1 Kunai per burst.',
      '+5 Base Damage & +1 Pierce.',
      '+1 Kunai per burst.',
      '-15% Cooldown.',
      '+1 Kunai per burst.',
      '+7 Base Damage & +1 Pierce.',
      '+2 Kunai per burst.',
    ],
    evolvedDescription: 'NON-STOP BARRAGE · Continuously sprays piercing golden daggers forward.',
  },
  spin_greatsword: {
    id: 'spin_greatsword',
    name: 'Colossal Cleaver',
    evolvedName: 'Death Spiral',
    catalystPassive: 'candelabrador',
    iconText: 'AXE',
    color: '#f59e0b',
    evolvedColor: '#fef08a',
    maxLevel: 8,
    baseDamage: 34,
    baseCooldown: 1.95,
    baseArea: 28,
    baseSpeed: 360,
    baseAmount: 1,
    baseDuration: 1.6,
    pierce: 4,
    description: 'Hurls spinning colossal blades overhead in high-damage arcs.',
    levelNotes: [
      'High base damage, arcs upward.',
      '+1 Spinning Blade.',
      '+12 Base Damage.',
      '+2 Pierce.',
      '+1 Spinning Blade.',
      '+15% Blade Size.',
      '+14 Base Damage.',
      '+1 Spinning Blade & +2 Pierce.',
    ],
    evolvedDescription: 'RADIAL RING · Fires a 10-scythe full circle spiral tearing through crowds.',
  },
  boom_cross: {
    id: 'boom_cross',
    name: 'Boomstick Cross',
    evolvedName: 'Heaven Sword',
    catalystPassive: 'clover',
    iconText: 'CRSS',
    color: '#a855f7',
    evolvedColor: '#f472b6',
    maxLevel: 8,
    baseDamage: 26,
    baseCooldown: 1.7,
    baseArea: 22,
    baseSpeed: 390,
    baseAmount: 1,
    baseDuration: 2.0,
    pierce: 99,
    description: 'Launches at the closest foe then boomerangs backward through swarms.',
    levelNotes: [
      'Boomerangs through lines of foes.',
      '+10% Area.',
      '+10 Base Damage.',
      '+1 Cross thrown.',
      '+15% Velocity.',
      '+12 Base Damage.',
      '+1 Cross thrown.',
      '+20% Area & Crit Bonus.',
    ],
    evolvedDescription: 'CRIT SUPERNOVA · Huge radiant swords that can deal 2.5x critical strikes.',
  },
  king_shuriken: {
    id: 'king_shuriken',
    name: 'Orbital Grimoire',
    evolvedName: 'Unholy Vespers',
    catalystPassive: 'spellbinder',
    iconText: 'BOOK',
    color: '#c084fc',
    evolvedColor: '#e879f9',
    maxLevel: 8,
    baseDamage: 16,
    baseCooldown: 2.9,
    baseArea: 92,
    baseSpeed: 3.1,
    baseAmount: 2,
    baseDuration: 2.2,
    pierce: 99,
    description: 'Revolves protective energy tomes in a tight defensive orbit.',
    levelNotes: [
      'Orbits and knocks back threats.',
      '+1 Orbiting Tome.',
      '+15% Orbit Speed & Area.',
      '+8 Base Damage.',
      '+1 Orbiting Tome.',
      '+0.5s Orbit Duration.',
      '+1 Orbiting Tome.',
      '+10 Base Damage.',
    ],
    evolvedDescription: 'PERMANENT ORBIT · Tomes spin forever at high speed, forming a barrier.',
  },
  hellfire_wand: {
    id: 'hellfire_wand',
    name: 'Thermal Firewand',
    evolvedName: 'Hellfire Meteor',
    catalystPassive: 'spinach',
    iconText: 'FIRE',
    color: '#ea580c',
    evolvedColor: '#ef4444',
    maxLevel: 8,
    baseDamage: 38,
    baseCooldown: 2.1,
    baseArea: 22,
    baseSpeed: 340,
    baseAmount: 2,
    baseDuration: 1.5,
    pierce: 1,
    description: 'Fires explosive magma spheres at random enemy clusters.',
    levelNotes: [
      'Explodes on impact for AoE burn.',
      '+12 Base Damage.',
      '+1 Fireball.',
      '+20% Blast Radius.',
      '+14 Base Damage.',
      '+1 Fireball.',
      '-15% Cooldown.',
      '+16 Base Damage & +1 Fireball.',
    ],
    evolvedDescription: 'PIERCING METEORS · Huge blazing comets pierce every foe and detonate repeatedly.',
  },
  city_garlic: {
    id: 'city_garlic',
    name: 'City Aura Pulse',
    evolvedName: 'Soul Eater',
    catalystPassive: 'pummarola',
    iconText: 'AURA',
    color: '#22c55e',
    evolvedColor: '#a855f7',
    maxLevel: 8,
    baseDamage: 11,
    baseCooldown: 0.42,
    baseArea: 86,
    baseSpeed: 1,
    baseAmount: 1,
    baseDuration: 0.4,
    pierce: 99,
    description: 'Emits a pulsing shockfield that damages and weakens all nearby foes.',
    levelNotes: [
      'Constant close-range defense.',
      '+15% Aura Radius.',
      '+4 Base Damage.',
      '-15% Pulse Interval.',
      '+15% Aura Radius.',
      '+5 Base Damage.',
      '+15% Aura Radius.',
      '+6 Base Damage & Knockback.',
    ],
    evolvedDescription: 'SOUL SIPHON · Drains hearts on kills and ramps aura damage over time.',
  },
  lightning_fork: {
    id: 'lightning_fork',
    name: 'Kinetic Lightning',
    evolvedName: 'Thunder Loop',
    catalystPassive: 'duplicator',
    iconText: 'VOLT',
    color: '#facc15',
    evolvedColor: '#38bdf8',
    maxLevel: 8,
    baseDamage: 30,
    baseCooldown: 2.3,
    baseArea: 56,
    baseSpeed: 1,
    baseAmount: 2,
    baseDuration: 0.28,
    pierce: 99,
    description: 'Calls down shock bolts from the sky on random enemies in view.',
    levelNotes: [
      'Strikes random targets with AoE.',
      '+1 Lightning Strike.',
      '+15% Blast Area.',
      '+1 Lightning Strike.',
      '-15% Cooldown.',
      '+12 Base Damage.',
      '+1 Lightning Strike.',
      '+20% Area & +1 Strike.',
    ],
    evolvedDescription: 'DOUBLE STORM · Strikes twice at every target with massive electric shockwaves.',
  },
  runetracer_rail: {
    id: 'runetracer_rail',
    name: 'Ricochet Tracer',
    evolvedName: 'NO FUTURE',
    catalystPassive: 'armor_plate',
    iconText: 'RAIL',
    color: '#2dd4bf',
    evolvedColor: '#22d3ee',
    maxLevel: 8,
    baseDamage: 22,
    baseCooldown: 2.0,
    baseArea: 14,
    baseSpeed: 510,
    baseAmount: 1,
    baseDuration: 2.6,
    pierce: 99,
    description: 'Fires neon beams that bounce wildly off the screen edges.',
    levelNotes: [
      'Ricochets endlessly during lifetime.',
      '+1 Laser Beam.',
      '+20% Projectile Speed.',
      '+8 Base Damage.',
      '+0.5s Bounce Duration.',
      '+1 Laser Beam.',
      '+10 Base Damage.',
      '+1 Laser Beam & +0.5s Duration.',
    ],
    evolvedDescription: 'EXPLODING BOUNCES · Triggers bright shock explosions on every edge rebound.',
  },
  sandevistan_wire: {
    id: 'sandevistan_wire',
    name: 'Monowire Slice',
    evolvedName: 'MaxTac Overdrive',
    catalystPassive: 'wings',
    iconText: 'WIRE',
    color: '#ec4899',
    evolvedColor: '#facc15',
    maxLevel: 8,
    baseDamage: 24,
    baseCooldown: 1.4,
    baseArea: 120,
    baseSpeed: 1,
    baseAmount: 1,
    baseDuration: 0.25,
    pierce: 99,
    description: 'Snaps glowing monowire arcs in wide diagonal sweeps across enemies.',
    levelNotes: [
      'Wide sweeping cyberwire slash.',
      '+1 Diagonal Slash.',
      '-15% Cooldown.',
      '+20% Slash Reach.',
      '+10 Base Damage.',
      '+1 Slash Wave.',
      '+20% Crit Chance.',
      '+14 Base Damage & Faster Sweep.',
    ],
    evolvedDescription: 'SANDEVISTAN BLITZ · 4-angle hyper-speed monowire slashes with stun.',
  },
  laurel_shield: {
    id: 'laurel_shield',
    name: 'Vector Laurel',
    evolvedName: 'Crimson Shroud',
    catalystPassive: 'clover',
    iconText: 'SHLD',
    color: '#60a5fa',
    evolvedColor: '#f43f5e',
    maxLevel: 8,
    baseDamage: 28,
    baseCooldown: 4.5,
    baseArea: 145,
    baseSpeed: 1,
    baseAmount: 1,
    baseDuration: 0.5,
    pierce: 99,
    description: 'Generates periodic protective pulses that absorb hits and blast swarms.',
    levelNotes: [
      'Absorbs 1 hit periodically.',
      '-12% Shield Recharge.',
      '+25% Pulse Radius.',
      '-12% Shield Recharge.',
      '+18 Pulse Damage.',
      '-12% Shield Recharge.',
      '+25 Pulse Damage.',
      '+1 Shield Charge stored.',
    ],
    evolvedDescription: 'CAPPED DAMAGE & NOVA · Caps incoming hits at 10 DMG and retaliates with crimson novas.',
  },
};

export const VS_PASSIVES: Record<VsPassiveId, VsPassiveDef> = {
  spinach: {
    id: 'spinach',
    name: 'Power Shard Spinach',
    perkOrigin: 'Power Shard',
    iconText: 'MIGHT',
    color: '#22c55e',
    maxLevel: 5,
    statKey: 'might',
    perLevel: 0.12,
    description: 'Raises all weapon Might (damage) by +12% per level.',
  },
  armor_plate: {
    id: 'armor_plate',
    name: 'Shield Plating Armor',
    perkOrigin: 'Shield Plating',
    iconText: 'ARMOR',
    color: '#94a3b8',
    maxLevel: 5,
    statKey: 'armor',
    perLevel: 1,
    description: 'Reduces all incoming enemy damage by +1 flat point per level.',
  },
  crimson_heart: {
    id: 'crimson_heart',
    name: 'Hollow Crimson Heart',
    perkOrigin: 'Max HP Core',
    iconText: 'HP+',
    color: '#ef4444',
    maxLevel: 5,
    statKey: 'maxHpPct',
    perLevel: 0.2,
    description: 'Increases Max HP by +20% per level.',
  },
  pummarola: {
    id: 'pummarola',
    name: 'Ironbound Pummarola',
    perkOrigin: 'Ironbound Tome',
    iconText: 'REGEN',
    color: '#f43f5e',
    maxLevel: 5,
    statKey: 'regen',
    perLevel: 0.5,
    description: 'Restores +0.5 HP per second for each level.',
  },
  empty_tome: {
    id: 'empty_tome',
    name: 'Windwalker Empty Tome',
    perkOrigin: 'Windwalker Tome',
    iconText: 'CDR',
    color: '#38bdf8',
    maxLevel: 5,
    statKey: 'cooldown',
    perLevel: 0.08,
    description: 'Reduces all weapon firing cooldowns by -8% per level.',
  },
  candelabrador: {
    id: 'candelabrador',
    name: 'Titan Ink Candelabrador',
    perkOrigin: 'Titan Ink Tome',
    iconText: 'AREA',
    color: '#f59e0b',
    maxLevel: 5,
    statKey: 'area',
    perLevel: 0.12,
    description: 'Expands attack size and blast Area by +12% per level.',
  },
  bracer: {
    id: 'bracer',
    name: 'Velocity Bracer',
    perkOrigin: 'Overclocked Barrels',
    iconText: 'VEL',
    color: '#fb923c',
    maxLevel: 5,
    statKey: 'projSpeed',
    perLevel: 0.12,
    description: 'Boosts projectile travel speed by +12% per level.',
  },
  spellbinder: {
    id: 'spellbinder',
    name: 'Echo Spellbinder',
    perkOrigin: 'Horizon Slash Wave',
    iconText: 'DUR',
    color: '#a855f7',
    maxLevel: 5,
    statKey: 'duration',
    perLevel: 0.12,
    description: 'Extends weapon effect & orbit duration by +12% per level.',
  },
  duplicator: {
    id: 'duplicator',
    name: 'Tome of Echoes',
    perkOrigin: 'Tome of Echoes',
    iconText: 'AMT+',
    color: '#eab308',
    maxLevel: 2,
    statKey: 'amount',
    perLevel: 1,
    description: 'All weapons fire +1 additional projectile or wave per level.',
  },
  wings: {
    id: 'wings',
    name: 'Phantom Step Wings',
    perkOrigin: 'Phantom Step Tome',
    iconText: 'SPD',
    color: '#e2e8f0',
    maxLevel: 5,
    statKey: 'moveSpeed',
    perLevel: 0.1,
    description: 'Increases movement speed by +10% per level.',
  },
  attractorb: {
    id: 'attractorb',
    name: 'Attractorb Magnet',
    perkOrigin: 'Aegis Buffer Tome',
    iconText: 'MAG',
    color: '#2dd4bf',
    maxLevel: 5,
    statKey: 'magnet',
    perLevel: 0.35,
    description: 'Increases XP gem & Gold pickup radius by +35% per level.',
  },
  clover: {
    id: 'clover',
    name: 'Tome of Fortune Clover',
    perkOrigin: 'Tome of Fortune',
    iconText: 'LUCK',
    color: '#4ade80',
    maxLevel: 5,
    statKey: 'luck',
    perLevel: 0.12,
    description: 'Boosts Luck, Critical Hits, and XP Growth by +12% per level.',
  },
  skull_curse: {
    id: 'skull_curse',
    name: 'Cursed Blood Ink',
    perkOrigin: 'Cursed Blood Ink',
    iconText: 'CURSE',
    color: '#f43f5e',
    maxLevel: 5,
    statKey: 'curse',
    perLevel: 0.12,
    description: 'Raises enemy count & speed by +12%, rewarding more XP & Gold.',
  },
};

const HERO_WEAPON_MAP: Record<string, VsWeaponId> = {
  neon_blue: 'vector_wand',
  crimson: 'crimson_whip',
  viper: 'mysterion_kunai',
  solar: 'hellfire_wand',
  violet: 'king_shuriken',
  ember: 'spin_greatsword',
  sp_stan: 'crimson_whip',
  sp_kyle: 'hellfire_wand',
  sp_cartman: 'city_garlic',
  sp_kenny: 'mysterion_kunai',
  cp_v_male: 'sandevistan_wire',
  cp_v_female: 'sandevistan_wire',
  cp_david: 'runetracer_rail',
  cp_lucy: 'sandevistan_wire',
  cp_roman: 'crimson_whip',
  cp_talia: 'mysterion_kunai',
  op_luffy: 'crimson_whip',
  op_zoro: 'spin_greatsword',
  op_nami: 'lightning_fork',
  op_usopp: 'boom_cross',
  op_sanji: 'hellfire_wand',
  op_chopper: 'city_garlic',
  op_robin: 'king_shuriken',
  op_franky: 'runetracer_rail',
  op_brook: 'sandevistan_wire',
  op_jinbe: 'laurel_shield',
  sg_sonic: 'runetracer_rail',
  sg_tails: 'vector_wand',
  sg_knuckles: 'crimson_whip',
  db_goku: 'vector_wand',
  db_vegeta: 'hellfire_wand',
  db_gohan: 'lightning_fork',
  db_piccolo: 'runetracer_rail',
  db_trunks: 'spin_greatsword',
  db_broly: 'city_garlic',
  db_gogeta: 'king_shuriken',
  db_frieza: 'boom_cross',
  mx_neo: 'laurel_shield',
  mx_trinity: 'mysterion_kunai',
  mx_morpheus: 'spin_greatsword',
  ps_kratos: 'spin_greatsword',
  ps_astro: 'vector_wand',
  nin_mario: 'hellfire_wand',
  nin_link: 'boom_cross',
  nin_samus: 'runetracer_rail',
  nin_kirby: 'city_garlic',
  nin_pikachu: 'lightning_fork',
  xb_chief: 'vector_wand',
  xb_arbiter: 'sandevistan_wire',
  hs_homestar: 'boom_cross',
  hs_strongbad: 'crimson_whip',
};

function hashSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const ALL_WEAPON_KEYS = Object.keys(VS_WEAPONS) as VsWeaponId[];

function pickHeroWeapon(id: string): VsWeaponId {
  if (HERO_WEAPON_MAP[id]) return HERO_WEAPON_MAP[id];
  return ALL_WEAPON_KEYS[hashSeed(id) % ALL_WEAPON_KEYS.length];
}

export function buildVsCharacters(compendium?: BossCompendiumState): VsCharacterDef[] {
  const list: VsCharacterDef[] = [];

  // 1. Core Stickfighters (from FIGHTER_COLORS)
  const coreMeta: Record<string, { title: string; weapon: VsWeaponId; starter: boolean; cost: number; perk: string; might?: number; speed?: number; hp?: number; area?: number; magnet?: number; armor?: number }> = {
    cyan: {
      title: 'Vector Striker',
      weapon: 'vector_wand',
      starter: true,
      cost: 0,
      perk: '+10% Move Speed · +15% Magnet',
      speed: 0.1,
      magnet: 0.15,
    },
    red: {
      title: 'Crimson Vanguard',
      weapon: 'crimson_whip',
      starter: true,
      cost: 0,
      perk: '+15% Might · +20 Max HP',
      might: 0.15,
      hp: 20,
    },
    green: {
      title: 'Emerald Phantom',
      weapon: 'mysterion_kunai',
      starter: true,
      cost: 0,
      perk: '+15% Move Speed · +1 Amount',
      speed: 0.15,
    },
    yellow: {
      title: 'Solar Pyromancer',
      weapon: 'hellfire_wand',
      starter: true,
      cost: 0,
      perk: '+15% Area · +10% Might',
      area: 0.15,
      might: 0.1,
    },
    violet: {
      title: 'Astral Sage',
      weapon: 'king_shuriken',
      starter: false,
      cost: 250,
      perk: '-12% Cooldown · +20% Area',
      area: 0.2,
    },
    orange: {
      title: 'Ember Juggernaut',
      weapon: 'spin_greatsword',
      starter: false,
      cost: 300,
      perk: '+40 Max HP · +2 Armor',
      hp: 40,
      armor: 2,
    },
  };

  for (const fc of FIGHTER_COLORS) {
    const meta = coreMeta[fc.id] ?? coreMeta.cyan;
    list.push({
      id: `core_${fc.id}`,
      name: fc.name,
      title: meta.title,
      category: 'core',
      sourceLabel: 'Core Stickfighter',
      startingWeapon: meta.weapon,
      primaryColor: fc.hex,
      accentColor: fc.hex,
      unlockCostGold: meta.cost,
      starterUnlocked: meta.starter,
      perkSummary: meta.perk,
      bonusMight: meta.might,
      bonusSpeed: meta.speed,
      bonusMaxHp: meta.hp,
      bonusArea: meta.area,
      bonusMagnet: meta.magnet,
      bonusArmor: meta.armor,
      bonusAmount: fc.id === 'green' ? 1 : 0,
      bonusCooldown: fc.id === 'violet' ? 0.12 : 0,
      quote: `${fc.name} locked into endless horde overdrive.`,
    });
  }

  // 2. South Park Boys
  for (const [key, boy] of Object.entries(SOUTH_PARK_BOYS)) {
    const weaponId = pickHeroWeapon(`sp_${key}`);
    list.push({
      id: `sp_${key}`,
      name: boy.name,
      title: boy.tagline,
      category: 'south_park',
      sourceLabel: 'South Park',
      startingWeapon: weaponId,
      primaryColor: boy.accentHex,
      accentColor: boy.accentHex,
      unlockCostGold: key === 'stan' ? 200 : 350,
      perkSummary:
        key === 'cartman'
          ? '+50 Max HP · +2 Armor · +15% Area'
          : key === 'kenny'
            ? '+15% Move Speed · +25% Luck · +1 Amount'
            : key === 'kyle'
              ? '+15% Might · -10% Cooldown'
              : '+10% Might · +10% Move Speed · +20% Magnet',
      bonusMaxHp: key === 'cartman' ? 50 : 15,
      bonusArmor: key === 'cartman' ? 2 : 0,
      bonusArea: key === 'cartman' ? 0.15 : 0.08,
      bonusMight: key === 'kyle' ? 0.15 : 0.1,
      bonusSpeed: key === 'kenny' ? 0.15 : key === 'stan' ? 0.1 : 0.05,
      bonusAmount: key === 'kenny' ? 1 : 0,
      bonusLuck: key === 'kenny' ? 0.25 : 0.1,
      bonusCooldown: key === 'kyle' ? 0.1 : 0,
      bonusMagnet: key === 'stan' ? 0.2 : 0.1,
      quote: boy.quote,
    });
  }

  // 3. All 9 Themed Universes Heroes
  for (const universe of Object.values(THEMED_UNIVERSES)) {
    universe.heroes.forEach((hero, idx) => {
      const weaponId = pickHeroWeapon(hero.id);
      const hpBonus = hero.hpBonus ?? 20;
      const dmgMult = hero.dmgMult ?? 1.05;
      const speedMult = hero.speedMult ?? 1.05;
      const crit = hero.critBonus ?? 0;
      list.push({
        id: hero.id,
        name: hero.name,
        title: hero.seriesTag,
        category: universe.id,
        sourceLabel: universe.shortLabel,
        startingWeapon: weaponId,
        primaryColor: hero.accentHex,
        accentColor: hero.accentHex,
        unlockCostGold: 350 + idx * 120,
        perkSummary: `+${Math.max(10, Math.round((dmgMult - 1) * 100))}% Might · +${Math.max(5, Math.round((speedMult - 1) * 100))}% Speed · +${hpBonus} HP`,
        bonusMight: Math.max(0.08, dmgMult - 0.92),
        bonusSpeed: Math.max(0.05, speedMult - 0.95),
        bonusMaxHp: hpBonus,
        bonusLuck: crit,
        bonusArea: hero.scale > 1.08 ? 0.15 : 0.05,
        quote: hero.quote,
      });
    });
  }

  // 4. Unlocked Boss Avatars from STRIKEVECTOR's Boss Compendium!
  if (compendium) {
    for (const entry of BOSS_CATALOG) {
      if ((compendium.defeated[entry.id]?.kills ?? 0) > 0) {
        list.push({
          id: `boss_${entry.id}`,
          name: entry.name,
          title: `Boss Avatar · ${entry.subtitle}`,
          category: 'unlocked_boss',
          sourceLabel: entry.sourceLabel,
          startingWeapon: pickHeroWeapon(entry.id),
          primaryColor: entry.accentHex,
          accentColor: entry.accentHex,
          unlockCostGold: 0,
          starterUnlocked: true,
          perkSummary: '+25% Might · +60 Max HP · +15% Area',
          bonusMight: 0.25,
          bonusMaxHp: 60,
          bonusArea: 0.15,
          bonusArmor: 1,
          quote: entry.creatorProfile?.spawnQuote ?? entry.universeSpec?.quote ?? entry.southParkSpec?.quote ?? 'BOSS AVATAR UNLEASHED!',
        });
      }
    }
    if (compendium.menuEasterEggs?.includes('about_title')) {
      list.push({
        id: 'boss_easter_egg_architect',
        name: 'ASTRAL ARCHITECT',
        title: 'Secret Menu Form · Astral Broom',
        category: 'unlocked_boss',
        sourceLabel: 'Menu Secret Unlock',
        startingWeapon: 'crimson_whip',
        primaryColor: '#fde68a',
        accentColor: '#38bdf8',
        unlockCostGold: 0,
        starterUnlocked: true,
        perkSummary: '+30% Might · +20% Area · -15% Cooldown',
        bonusMight: 0.3,
        bonusArea: 0.2,
        bonusCooldown: 0.15,
        bonusMagnet: 0.25,
        quote: 'DRAWN IN STARLIGHT. SWEEPING THE HORDE WITH AN ASTRAL BROOM.',
      });
    }
  }

  return list;
}

export const VS_STAGES: VsStageDef[] = [
  {
    id: 'mad_forest',
    name: 'Mad Forest of All Worlds',
    subtitle: 'Classic Survivors · 15:00 Survival',
    description: 'Endless haunted woodland with escalating slime hordes, multi-mini-boss waves, and ramping multi-universe bosses (starting at 90s).',
    floorColor: '#131d16',
    gridColor: '#1d2f22',
    accentColor: '#4ade80',
    durationMinutes: 15,
    goldBonusPct: 0,
    xpBonusPct: 0,
    enemyHpMult: 1.0,
    enemySpeedMult: 1.0,
    bossFrequencySec: 90,
  },
  {
    id: 'inlaid_library',
    name: 'Inlaid Gothic Library',
    subtitle: 'Long Corridor · +25% XP Growth',
    description: 'Candlelit endless gothic hall packed with tight flanking swarms and elevated Tome & XP drops.',
    floorColor: '#1c1522',
    gridColor: '#2f2238',
    accentColor: '#c084fc',
    durationMinutes: 15,
    goldBonusPct: 15,
    xpBonusPct: 25,
    enemyHpMult: 1.12,
    enemySpeedMult: 1.05,
    bossFrequencySec: 85,
    isCorridor: true,
  },
  {
    id: 'night_city',
    name: 'Night City Megablock 2077',
    subtitle: 'Cybernetic Swarm · +40% Gold',
    description: 'Digital-rain asphalt grid swarming with Cyberpsychos, Matrix Agents, and Badniks for high-tempo gold farming.',
    floorColor: '#0e1420',
    gridColor: '#18263e',
    accentColor: '#facc15',
    durationMinutes: 15,
    goldBonusPct: 40,
    xpBonusPct: 15,
    enemyHpMult: 1.25,
    enemySpeedMult: 1.15,
    bossFrequencySec: 80,
    hasDigitalRain: true,
  },
  {
    id: 'abyss_kiln',
    name: 'Kiln of the Abyss',
    subtitle: 'Dark Souls Hyper · +75% Gold',
    description: 'Scorched ember wastelands crawling with Silver Knights, Abyssal Hollows, and relentless Demon Lords.',
    floorColor: '#1c1111',
    gridColor: '#361b1b',
    accentColor: '#ef4444',
    durationMinutes: 15,
    goldBonusPct: 75,
    xpBonusPct: 30,
    enemyHpMult: 1.45,
    enemySpeedMult: 1.2,
    bossFrequencySec: 70,
  },
  {
    id: 'boss_pantheon',
    name: 'All-Universe Boss Pantheon',
    subtitle: 'Boss Rush Chaos · +100% Gold & XP',
    description: 'Fastest escalation curve: mini-boss waves start at 20s and Major Bosses from all 203 STRIKEVECTOR legends ramp down from 45s to 14s!',
    floorColor: '#18141e',
    gridColor: '#312540',
    accentColor: '#f43f5e',
    durationMinutes: 10,
    goldBonusPct: 100,
    xpBonusPct: 60,
    enemyHpMult: 1.35,
    enemySpeedMult: 1.18,
    bossFrequencySec: 45,
  },
];

export const VS_META_POWERUPS: VsMetaPowerupDef[] = [
  {
    id: 'might',
    name: 'Might',
    maxRank: 5,
    baseCost: 150,
    costStep: 150,
    perRankLabel: '+5% Weapon Damage',
    description: 'Permanently boosts damage dealt by all auto-weapons.',
    color: '#ef4444',
  },
  {
    id: 'max_hp',
    name: 'Max Health',
    maxRank: 3,
    baseCost: 150,
    costStep: 150,
    perRankLabel: '+20% Base HP',
    description: 'Starts every Survivors run with higher maximum vitality.',
    color: '#f43f5e',
  },
  {
    id: 'recovery',
    name: 'Recovery',
    maxRank: 5,
    baseCost: 180,
    costStep: 180,
    perRankLabel: '+0.2 HP/sec',
    description: 'Passive health regeneration across the entire run.',
    color: '#ec4899',
  },
  {
    id: 'armor',
    name: 'Armor',
    maxRank: 3,
    baseCost: 300,
    costStep: 300,
    perRankLabel: '+1 Damage Reduction',
    description: 'Reduces all enemy contact damage cleanly.',
    color: '#94a3b8',
  },
  {
    id: 'move_speed',
    name: 'Move Speed',
    maxRank: 2,
    baseCost: 220,
    costStep: 220,
    perRankLabel: '+6% Speed',
    description: 'Outrun encircling swarms and kite boss rush waves.',
    color: '#38bdf8',
  },
  {
    id: 'area',
    name: 'Area',
    maxRank: 2,
    baseCost: 250,
    costStep: 250,
    perRankLabel: '+8% Attack Size',
    description: 'Expands aura rings, whip sweeps, and explosions.',
    color: '#f59e0b',
  },
  {
    id: 'cooldown',
    name: 'Cooldown',
    maxRank: 2,
    baseCost: 450,
    costStep: 450,
    perRankLabel: '-3% Weapon Cooldown',
    description: 'Fires every weapon faster from level 1.',
    color: '#60a5fa',
  },
  {
    id: 'amount',
    name: 'Amount',
    maxRank: 1,
    baseCost: 1200,
    costStep: 0,
    perRankLabel: '+1 Projectile',
    description: 'Fires an extra projectile on every applicable weapon.',
    color: '#facc15',
  },
  {
    id: 'magnet',
    name: 'Magnet',
    maxRank: 2,
    baseCost: 200,
    costStep: 200,
    perRankLabel: '+25% Pickup Radius',
    description: 'Pulls XP gems and coins in from further away.',
    color: '#2dd4bf',
  },
  {
    id: 'luck',
    name: 'Luck',
    maxRank: 3,
    baseCost: 220,
    costStep: 220,
    perRankLabel: '+10% Crit & Chest Odds',
    description: 'Higher chance of multi-item chests, crits, and floor pickups.',
    color: '#4ade80',
  },
  {
    id: 'growth',
    name: 'Growth',
    maxRank: 5,
    baseCost: 240,
    costStep: 240,
    perRankLabel: '+6% XP Gained',
    description: 'Accelerates level-up speed against early waves.',
    color: '#38bdf8',
  },
  {
    id: 'greed',
    name: 'Greed',
    maxRank: 5,
    baseCost: 180,
    costStep: 180,
    perRankLabel: '+12% Gold Earned',
    description: 'Multiplies Gold earned from braziers, chests, and runs.',
    color: '#fbbf24',
  },
  {
    id: 'revival',
    name: 'Revival',
    maxRank: 1,
    baseCost: 1800,
    costStep: 0,
    perRankLabel: '+1 Extra Life',
    description: 'Revive once per run at 50% HP with a screen-clearing blast.',
    color: '#c084fc',
  },
];

function numToHex(c: number): string {
  return '#' + (c & 0xffffff).toString(16).padStart(6, '0');
}

export function buildAllModesMinionPool(): VsEnemyTemplate[] {
  const pool: VsEnemyTemplate[] = [
    { id: 'core_rusher', name: 'Neon Rusher', sourceLabel: 'Core Arena', color: '#f87171', glowColor: '#ef4444', baseHp: 18, baseSpeed: 112, baseDamage: 7, radius: 13, xpValue: 1, kind: 'minion' },
    { id: 'core_striker', name: 'Vector Striker', sourceLabel: 'Core Arena', color: '#c084fc', glowColor: '#a855f7', baseHp: 26, baseSpeed: 102, baseDamage: 9, radius: 14, xpValue: 2, kind: 'minion' },
    { id: 'core_brute', name: 'Armored Brute', sourceLabel: 'Core Arena', color: '#fbbf24', glowColor: '#f59e0b', baseHp: 46, baseSpeed: 78, baseDamage: 14, radius: 18, xpValue: 3, kind: 'minion' },
  ];

  // Dark Souls chapter minions
  for (const ch of DARK_SOULS_CHAPTERS) {
    pool.push({
      id: `ds_min_${ch.chapter}`,
      name: ch.minionName,
      sourceLabel: `Dark Souls · ${ch.realmName}`,
      color: numToHex(ch.minionColor),
      glowColor: numToHex(ch.minionGlow),
      baseHp: 26 + ch.chapter * 3,
      baseSpeed: 94,
      baseDamage: 10 + ch.chapter,
      radius: 15,
      xpValue: 2,
      kind: 'minion',
    });
  }

  // South Park regular enemies (sampled evenly across all 71)
  for (const sp of SOUTH_PARK_ENEMIES) {
    pool.push({
      id: `sp_min_${sp.id}`,
      name: sp.name,
      sourceLabel: 'South Park',
      color: numToHex(sp.coatColor),
      glowColor: numToHex(sp.accentColor),
      baseHp: Math.round(22 * sp.heightMult),
      baseSpeed: 98,
      baseDamage: 8,
      radius: 14,
      xpValue: 2,
      kind: 'minion',
    });
  }

  // All 9 Themed Universes minions
  for (const u of Object.values(THEMED_UNIVERSES)) {
    for (const m of u.minions) {
      pool.push({
        id: `u_min_${u.id}_${m.id}`,
        name: m.name,
        sourceLabel: u.shortLabel,
        color: numToHex(m.primaryColor),
        glowColor: numToHex(m.accentColor),
        baseHp: Math.round(24 * m.scale),
        baseSpeed: Math.round(104 / Math.max(0.85, m.scale)),
        baseDamage: 9,
        radius: Math.round(14 * m.scale),
        xpValue: 2,
        kind: 'minion',
      });
    }
  }

  return pool;
}

export function buildAllModesMiniBossPool(): VsEnemyTemplate[] {
  const pool: VsEnemyTemplate[] = [];

  for (const ch of DARK_SOULS_CHAPTERS) {
    pool.push({
      id: `ds_mb_${ch.chapter}`,
      name: ch.miniBossName,
      sourceLabel: `Dark Souls · ${ch.realmName}`,
      color: numToHex(ch.miniBossColor),
      glowColor: numToHex(ch.miniBossGlow),
      baseHp: 260 + ch.chapter * 25,
      baseSpeed: 108,
      baseDamage: 16 + ch.chapter,
      radius: 24,
      xpValue: 18,
      kind: 'miniboss',
    });
  }

  for (const sp of SOUTH_PARK_CELEBRITY_MINI_BOSSES) {
    pool.push({
      id: `sp_mb_${sp.id}`,
      name: sp.name,
      sourceLabel: 'South Park Mini-Boss',
      color: numToHex(sp.coatColor),
      glowColor: numToHex(sp.accentColor),
      baseHp: 290,
      baseSpeed: 112,
      baseDamage: 16,
      radius: 23,
      xpValue: 20,
      kind: 'miniboss',
    });
  }

  for (const u of Object.values(THEMED_UNIVERSES)) {
    for (const mb of u.miniBosses) {
      pool.push({
        id: `u_mb_${u.id}_${mb.id}`,
        name: mb.name,
        sourceLabel: `${u.shortLabel} Mini-Boss`,
        color: numToHex(mb.primaryColor),
        glowColor: numToHex(mb.accentColor),
        baseHp: Math.round(280 * mb.scale),
        baseSpeed: 110,
        baseDamage: 17,
        radius: Math.round(22 * mb.scale),
        xpValue: 22,
        kind: 'miniboss',
      });
    }
  }

  // Add a few Creator Bosses as wandering elites too
  for (const cb of CREATOR_BOSSES.slice(0, 12)) {
    pool.push({
      id: `cb_mb_${cb.id}`,
      name: `${cb.name} (Phantom)`,
      sourceLabel: `Creator Elite · ${cb.platformTag}`,
      color: numToHex(cb.primaryColor),
      glowColor: cb.accentHex,
      baseHp: 310,
      baseSpeed: 114,
      baseDamage: 18,
      radius: 24,
      xpValue: 25,
      kind: 'miniboss',
    });
  }

  return pool;
}

export function buildAllModesBossPool(): VsEnemyTemplate[] {
  return BOSS_CATALOG.map((b) => ({
    id: `boss_${b.id}`,
    name: b.name,
    sourceLabel: b.sourceLabel,
    color: numToHex(b.primaryColor),
    glowColor: b.accentHex,
    baseHp: 1100,
    baseSpeed: 116,
    baseDamage: 24,
    radius: 31,
    xpValue: 65,
    kind: 'boss',
    catalogId: b.id,
    sourceMode: b.modes[0] ?? 'story',
  }));
}

const DEFAULT_VS_SAVE: VsSaveState = {
  gold: 600,
  selectedCharacterId: 'core_cyan',
  selectedStageId: 'mad_forest',
  unlockedCharacterIds: ['core_cyan', 'core_red', 'core_green', 'core_yellow'],
  metaRanks: {},
  bestSurvivalSeconds: 0,
  bestKills: 0,
  totalRuns: 0,
  totalKills: 0,
  victories: 0,
};

export function loadVsSave(): VsSaveState {
  try {
    const raw = window.localStorage.getItem(VS_SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<VsSaveState>;
      if (parsed && typeof parsed === 'object') {
        const unlocked = Array.isArray(parsed.unlockedCharacterIds)
          ? Array.from(new Set([...DEFAULT_VS_SAVE.unlockedCharacterIds, ...parsed.unlockedCharacterIds]))
          : [...DEFAULT_VS_SAVE.unlockedCharacterIds];
        return {
          ...DEFAULT_VS_SAVE,
          ...parsed,
          unlockedCharacterIds: unlocked,
          metaRanks: parsed.metaRanks ?? {},
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_VS_SAVE };
}

export function saveVsSave(state: VsSaveState): void {
  try {
    window.localStorage.setItem(VS_SAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function getMetaPowerupCost(def: VsMetaPowerupDef, currentRank: number): number {
  if (currentRank >= def.maxRank) return 0;
  return def.baseCost + currentRank * def.costStep;
}

export function purchaseVsMetaUpgrade(id: VsMetaPowerupDef['id']): VsSaveState {
  const save = loadVsSave();
  const def = VS_META_POWERUPS.find((p) => p.id === id);
  if (!def) return save;
  const curRank = save.metaRanks[id] ?? 0;
  if (curRank >= def.maxRank) return save;
  const cost = getMetaPowerupCost(def, curRank);
  if (save.gold < cost) return save;
  const next: VsSaveState = {
    ...save,
    gold: save.gold - cost,
    metaRanks: {
      ...save.metaRanks,
      [id]: curRank + 1,
    },
  };
  saveVsSave(next);
  return next;
}

export function refundAllVsMetaUpgrades(): VsSaveState {
  const save = loadVsSave();
  let refunded = 0;
  for (const def of VS_META_POWERUPS) {
    const rank = save.metaRanks[def.id] ?? 0;
    for (let r = 0; r < rank; r++) {
      refunded += getMetaPowerupCost(def, r);
    }
  }
  const next: VsSaveState = {
    ...save,
    gold: save.gold + refunded,
    metaRanks: {},
  };
  saveVsSave(next);
  return next;
}

export function purchaseVsCharacter(charDef: VsCharacterDef): VsSaveState {
  const save = loadVsSave();
  if (save.unlockedCharacterIds.includes(charDef.id)) {
    const next = { ...save, selectedCharacterId: charDef.id };
    saveVsSave(next);
    return next;
  }
  if (save.gold < charDef.unlockCostGold) return save;
  const next: VsSaveState = {
    ...save,
    gold: save.gold - charDef.unlockCostGold,
    unlockedCharacterIds: [...save.unlockedCharacterIds, charDef.id],
    selectedCharacterId: charDef.id,
  };
  saveVsSave(next);
  return next;
}
