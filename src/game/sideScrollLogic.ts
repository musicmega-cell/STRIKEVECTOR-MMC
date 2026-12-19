import { BOSS_CATALOG, type BossCatalogEntry } from './bossCatalog';
import { getDifficultyConfig, type DifficultyId } from './difficulty';
import {
  getBossThemeTrack,
  type ArcadeTrackDef,
  type ProceduralMusicTheme,
} from './musicTracks';
import { resolveTransformTierFromPower, type TransformTierSpec } from './transformations';
import type { MegaSonicHeroId } from './types';

export interface MegaSonicHeroSpec {
  id: MegaSonicHeroId;
  name: string;
  title: string;
  subtitle: string;
  weaponTitle: string;
  weaponSummary: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  visorColor: string;
  baseHp: number;
  moveSpeed: number;
  jumpVelocity: number;
  flightMaxFuel: number;
  flightLiftAccel: number;
  flightMaxUpSpeed: number;
}

export const MEGA_SONIC_HEROES: Record<MegaSonicHeroId, MegaSonicHeroSpec> = {
  mega: {
    id: 'mega',
    name: 'Mega Striker',
    title: 'Arm Buster Cannon',
    subtitle: 'Upgrading Buster · Jet-Boot Flight',
    weaponTitle: 'X-Buster Arm Cannon',
    weaponSummary: 'Fires rapid plasma bolts; hold attack to charge piercing Mega Shots.',
    primaryColor: '#0284c7',
    secondaryColor: '#38bdf8',
    accentColor: '#facc15',
    visorColor: '#fef08a',
    baseHp: 120,
    moveSpeed: 325,
    jumpVelocity: 625,
    flightMaxFuel: 1.65,
    flightLiftAccel: 1480,
    flightMaxUpSpeed: -245,
  },
  sonic: {
    id: 'sonic',
    name: 'Sonic Dasher',
    title: 'Spin-Jump Power Shoes',
    subtitle: 'Stomp Bounce · Spin-Dash · Chaos Hover',
    weaponTitle: 'Power Spin-Shoes',
    weaponSummary: 'Jump onto slimes & bosses for electric bounce stomps + Spin-Dash bursts.',
    primaryColor: '#2563eb',
    secondaryColor: '#f8fafc',
    accentColor: '#ef4444',
    visorColor: '#4ade80',
    baseHp: 110,
    moveSpeed: 415,
    jumpVelocity: 665,
    flightMaxFuel: 1.5,
    flightLiftAccel: 1520,
    flightMaxUpSpeed: -255,
  },
};

export interface WeaponUpgradeSpec {
  level: number;
  name: string;
  damage: number;
  cooldown: number;
  projectileCount: number;
  pierce: number;
  blastRadius: number;
  speedBonus: number;
}

const MEGA_BUSTER_TIERS: WeaponUpgradeSpec[] = [
  { level: 1, name: 'Plasma Buster', damage: 20, cooldown: 0.21, projectileCount: 1, pierce: 0, blastRadius: 0, speedBonus: 0 },
  { level: 2, name: 'Twin-Pulse Cannon', damage: 25, cooldown: 0.19, projectileCount: 2, pierce: 0, blastRadius: 0, speedBonus: 0.03 },
  { level: 3, name: 'Charged Core Buster', damage: 31, cooldown: 0.18, projectileCount: 2, pierce: 1, blastRadius: 24, speedBonus: 0.06 },
  { level: 4, name: 'Tri-Spread Cannon', damage: 38, cooldown: 0.16, projectileCount: 3, pierce: 1, blastRadius: 32, speedBonus: 0.08 },
  { level: 5, name: 'Hyper Laser Buster', damage: 46, cooldown: 0.15, projectileCount: 3, pierce: 2, blastRadius: 44, speedBonus: 0.11 },
  { level: 6, name: 'Quad Plasma Volley', damage: 56, cooldown: 0.135, projectileCount: 4, pierce: 2, blastRadius: 56, speedBonus: 0.14 },
  { level: 7, name: 'Giga Overdrive Cannon', damage: 68, cooldown: 0.12, projectileCount: 5, pierce: 3, blastRadius: 68, speedBonus: 0.17 },
  { level: 8, name: 'Omega X-Buster', damage: 82, cooldown: 0.105, projectileCount: 5, pierce: 4, blastRadius: 84, speedBonus: 0.2 },
];

const SONIC_SHOE_TIERS: WeaponUpgradeSpec[] = [
  { level: 1, name: 'Power Sneakers', damage: 34, cooldown: 0.42, projectileCount: 1, pierce: 1, blastRadius: 60, speedBonus: 0 },
  { level: 2, name: 'Turbo Friction Soles', damage: 44, cooldown: 0.39, projectileCount: 1, pierce: 1, blastRadius: 76, speedBonus: 0.06 },
  { level: 3, name: 'Homing Bounce Cleats', damage: 56, cooldown: 0.36, projectileCount: 2, pierce: 2, blastRadius: 94, speedBonus: 0.1 },
  { level: 4, name: 'Electric Ring Greaves', damage: 70, cooldown: 0.33, projectileCount: 2, pierce: 2, blastRadius: 114, speedBonus: 0.14 },
  { level: 5, name: 'Lightspeed Chaos Boots', damage: 86, cooldown: 0.3, projectileCount: 3, pierce: 3, blastRadius: 136, speedBonus: 0.18 },
  { level: 6, name: 'Emerald Shock Treads', damage: 105, cooldown: 0.27, projectileCount: 3, pierce: 3, blastRadius: 160, speedBonus: 0.22 },
  { level: 7, name: 'Hyper Spin-Drive Shoes', damage: 128, cooldown: 0.24, projectileCount: 4, pierce: 4, blastRadius: 184, speedBonus: 0.26 },
  { level: 8, name: 'Super Vector Sneakers', damage: 155, cooldown: 0.21, projectileCount: 4, pierce: 5, blastRadius: 215, speedBonus: 0.32 },
];

export const MAX_WEAPON_UPGRADE_LEVEL = 8;

export function getWeaponUpgradeSpec(heroId: MegaSonicHeroId, level: number): WeaponUpgradeSpec {
  const table = heroId === 'mega' ? MEGA_BUSTER_TIERS : SONIC_SHOE_TIERS;
  const idx = Math.max(0, Math.min(table.length - 1, Math.floor(level) - 1));
  return table[idx];
}

export type StageBgMotif = 'city' | 'forest' | 'gothic' | 'cyber' | 'cosmic' | 'snow' | 'arena';

export interface MegaSonicStageDef {
  stageNumber: number;
  boss: BossCatalogEntry;
  title: string;
  subtitle: string;
  skyTop: string;
  skyBottom: string;
  horizonColor: string;
  groundColor: string;
  platformColor: string;
  platformTrim: string;
  accentHex: string;
  motif: StageBgMotif;
  musicTheme: ProceduralMusicTheme;
  bossTrack: ArcadeTrackDef;
  parTimeSec: number;
  slimeColor: string;
  slimeGlow: string;
  bossHp: number;
  bossDamage: number;
  bossSpeed: number;
}

function numToHex(color: number): string {
  return `#${(color & 0xffffff).toString(16).padStart(6, '0')}`;
}

function darkenHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#0f172a';
  const r = Math.max(6, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(8, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(14, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function resolveStageMusicTheme(boss: BossCatalogEntry): ProceduralMusicTheme {
  if (boss.themedUniverseId) return boss.themedUniverseId;
  if (boss.kind === 'dark_souls') return 'symphonic';
  if (boss.kind === 'south_park') return 'south_park';
  return 'arcade_rock';
}

function resolveStageMotif(boss: BossCatalogEntry, seed: number): StageBgMotif {
  if (boss.kind === 'dark_souls') return 'gothic';
  if (boss.kind === 'south_park') return 'snow';
  if (boss.themedUniverseId === 'cyberpunk' || boss.themedUniverseId === 'matrix') return 'cyber';
  if (boss.themedUniverseId === 'sega_genesis' || boss.themedUniverseId === 'nintendo') {
    return seed % 2 === 0 ? 'forest' : 'city';
  }
  if (boss.themedUniverseId === 'dragon_ball' || boss.themedUniverseId === 'one_piece') {
    return seed % 2 === 0 ? 'cosmic' : 'arena';
  }
  const motifs: StageBgMotif[] = ['city', 'cyber', 'arena', 'cosmic', 'forest'];
  return motifs[seed % motifs.length];
}

function buildCuratedBossOrder(): BossCatalogEntry[] {
  // Lead with classic Sega/Nintendo platformer bosses, then Creator, Universe & South Park, culminating in Dark Souls!
  const priorityIds = ['sg_boss_eggman', 'sg_boss_metal_sonic', 'nin_boss_bowser', 'nin_boss_ridley'];
  const priority: BossCatalogEntry[] = [];
  const seen = new Set<string>();
  for (const id of priorityIds) {
    const found = BOSS_CATALOG.find((b) => b.id === id);
    if (found) {
      priority.push(found);
      seen.add(found.id);
    }
  }
  const creatorAndThemed = BOSS_CATALOG.filter(
    (b) => !seen.has(b.id) && b.kind !== 'dark_souls',
  );
  const darkSouls = BOSS_CATALOG.filter((b) => !seen.has(b.id) && b.kind === 'dark_souls');
  return [...priority, ...creatorAndThemed, ...darkSouls];
}

let cachedStages: MegaSonicStageDef[] | null = null;

export function buildMegaSonicStages(): MegaSonicStageDef[] {
  if (cachedStages) return cachedStages;
  const orderedBosses = buildCuratedBossOrder();
  cachedStages = orderedBosses.map((boss, idx) => {
    const stageNumber = idx + 1;
    const seed = hashSeed(`${boss.id}:${stageNumber}`);
    const primaryHex = numToHex(boss.primaryColor);
    const accentHex = boss.accentHex || numToHex(boss.glowColor);
    const motif = resolveStageMotif(boss, seed);
    const musicTheme = resolveStageMusicTheme(boss);
    const fallbackTrack = getBossThemeTrack(
      boss.id,
      boss.modes[0] ?? 'story',
      boss.name,
    );
    const bossTrack: ArcadeTrackDef = fallbackTrack ?? {
      id: `ms_boss_${boss.id}`,
      title: `${boss.name} · Boss Theme`,
      theme: 'boss_theme',
      bpm: 158,
      feel: 'symphonic_rock',
      roots: [73.42, 65.41, 58.27, 82.41],
      chords: [
        [293.66, 349.23, 440.0, 587.33],
        [261.63, 329.63, 392.0, 523.25],
        [233.08, 293.66, 349.23, 466.16],
        [329.63, 415.3, 493.88, 659.25],
      ],
      arpPattern: [0, 2, 1, 3, 2, 3, 1, 2, 0, 3, 2, 1, 3, 2, 1, 0],
      leadPattern: [3, 2, 3, 1, 2, 3, -1, 2, 3, 1, 2, 3, 2, -1, 3, -1],
      leadWave: 'sawtooth',
      bassWave: 'sawtooth',
      drumStyle: 'rock',
      hasVibratoVox: true,
    };

    const skyTop = motif === 'snow' ? '#0f172a' : darkenHex(primaryHex, 0.24);
    const skyBottom = motif === 'gothic' ? '#1c0f16' : darkenHex(accentHex, 0.34);
    const horizonColor = darkenHex(accentHex, 0.5);
    const groundColor = darkenHex(primaryHex, 0.36);
    const platformColor = darkenHex(primaryHex, 0.48);

    const progress = idx / Math.max(1, orderedBosses.length - 1);
    const bossHp = Math.round(280 + idx * 14 + Math.pow(progress, 1.5) * 900);
    const bossDamage = Math.round(14 + progress * 22);
    const bossSpeed = Math.round(135 + progress * 95);

    const slimeColors = ['#4ade80', '#38bdf8', '#f472b6', '#facc15', '#c084fc', '#fb923c'];
    const slimeColor = idx % 3 === 0 ? accentHex : slimeColors[seed % slimeColors.length];

    return {
      stageNumber,
      boss,
      title: `ACT ${String(stageNumber).padStart(3, '0')} · ${boss.name}`,
      subtitle: `${boss.sourceLabel} · ${boss.subtitle}`,
      skyTop,
      skyBottom,
      horizonColor,
      groundColor,
      platformColor,
      platformTrim: accentHex,
      accentHex,
      motif,
      musicTheme,
      bossTrack,
      parTimeSec: Number((46 + Math.min(34, idx * 0.22)).toFixed(2)),
      slimeColor,
      slimeGlow: accentHex,
      bossHp,
      bossDamage,
      bossSpeed,
    };
  });
  return cachedStages;
}

export interface PlatformSegment {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SpringPad {
  x: number;
  y: number;
  vyBoost: number;
}

export interface BoostStrip {
  x: number;
  y: number;
  w: number;
  speedBonus: number;
}

export interface CollectibleRing {
  id: number;
  x: number;
  y: number;
  value: number;
  collected: boolean;
}

export interface SlimeSpawnSpec {
  x: number;
  y: number;
  kind: 'hopper' | 'giant' | 'spitter';
  color: string;
  glow: string;
  hp: number;
  damage: number;
  radius: number;
}

export interface StageLayout {
  floorY: number;
  stageWidth: number;
  gateX: number;
  arenaLeft: number;
  arenaRight: number;
  platforms: PlatformSegment[];
  springs: SpringPad[];
  boostPads: BoostStrip[];
  rings: CollectibleRing[];
  slimes: SlimeSpawnSpec[];
}

type ChunkArchetype =
  | 'high_low_split'
  | 'staircase_ascent'
  | 'spring_chain'
  | 'speed_runway'
  | 'sky_bridges'
  | 'tower_drop';

function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateStageLayout(
  stage: MegaSonicStageDef,
  difficulty: DifficultyId = 'easy',
): StageLayout {
  const diffCfg = getDifficultyConfig(difficulty);
  const seed = hashSeed(`${stage.boss.id}:${stage.stageNumber}`);
  const rng = createSeededRng(seed);
  const floorY = 560;

  const platforms: PlatformSegment[] = [];
  const springs: SpringPad[] = [];
  const boostPads: BoostStrip[] = [];
  const rings: CollectibleRing[] = [];
  let rid = 1;

  const pushRing = (x: number, y: number, value = 25) => {
    rings.push({
      id: rid++,
      x: Math.round(x),
      y: Math.round(Math.max(175, Math.min(floorY - 26, y))),
      value,
      collected: false,
    });
  };

  // Opening runway with a starter boost pad and warm-up rings
  const startBoostW = 90 + Math.round(rng() * 55);
  boostPads.push({
    x: 155 + Math.round(rng() * 45),
    y: floorY,
    w: startBoostW,
    speedBonus: 240 + Math.round(rng() * 70),
  });
  for (let rx = 250; rx <= 390; rx += 55) {
    pushRing(rx, floorY - 40, 25);
  }

  // Longer procedurally assembled course: 8..11 distinct set-piece chunks
  const chunkCount = 8 + Math.min(3, Math.floor(stage.stageNumber / 40)) + (rng() > 0.55 ? 1 : 0);
  const archetypes: ChunkArchetype[] = [
    'high_low_split',
    'staircase_ascent',
    'spring_chain',
    'speed_runway',
    'sky_bridges',
    'tower_drop',
  ];

  let cursorX = 430;
  let lastArchetype: ChunkArchetype | null = null;
  const courseSlimeAnchors: Array<{ x: number; y: number; forceGiant?: boolean }> = [];

  for (let c = 0; c < chunkCount; c++) {
    const candidates = archetypes.filter((a) => a !== lastArchetype);
    const kind = candidates[Math.floor(rng() * candidates.length)];
    lastArchetype = kind;

    if (kind === 'high_low_split') {
      // Classic Sonic dual-route: high reward catwalk above a blazing low speedway
      const chunkW = 500 + Math.round(rng() * 90);
      const highY = 315 + Math.round(rng() * 45);
      const lowPlatY = 455 + Math.round(rng() * 20);
      springs.push({ x: cursorX + 38, y: floorY, vyBoost: -920 - Math.round(rng() * 60) });
      platforms.push({ x: cursorX + 85, y: highY, w: Math.round(chunkW * 0.58), h: 20 });
      platforms.push({ x: cursorX + Math.round(chunkW * 0.68), y: lowPlatY - 35, w: 125, h: 20 });
      boostPads.push({
        x: cursorX + 120 + Math.round(rng() * 70),
        y: floorY,
        w: 115 + Math.round(rng() * 55),
        speedBonus: 265 + Math.round(rng() * 80),
      });
      // Elevated boost strip on upper catwalk occasionally
      if (rng() > 0.45) {
        boostPads.push({
          x: cursorX + 140,
          y: highY,
          w: 95,
          speedBonus: 240,
        });
      }
      for (let i = 0; i < 4; i++) {
        pushRing(cursorX + 115 + i * 58, highY - 36, 40);
      }
      courseSlimeAnchors.push({ x: cursorX + chunkW * 0.52, y: floorY });
      courseSlimeAnchors.push({ x: cursorX + 195, y: highY });
      cursorX += chunkW;
    } else if (kind === 'staircase_ascent') {
      // Classic Mega Man stepped ascent/descent ledges with peak payoff
      const stepCount = 3 + (rng() > 0.5 ? 1 : 0);
      const stepW = 115 + Math.round(rng() * 45);
      const stepGap = 45 + Math.round(rng() * 35);
      let stepY = 468;
      const goingUp = rng() > 0.3;
      if (!goingUp) stepY = 305;

      for (let s = 0; s < stepCount; s++) {
        const px = cursorX + s * (stepW + stepGap);
        platforms.push({ x: px, y: stepY, w: stepW, h: 20 });
        pushRing(px + stepW * 0.5, stepY - 36, s === stepCount - 1 ? 50 : 30);
        if (s === 1) {
          courseSlimeAnchors.push({ x: px + stepW * 0.5, y: stepY });
        }
        if (goingUp) {
          stepY = Math.max(270, stepY - (62 + Math.round(rng() * 26)));
        } else {
          stepY = Math.min(475, stepY + (58 + Math.round(rng() * 28)));
        }
      }
      // Shortcut spring at base when climbing up
      if (goingUp && rng() > 0.3) {
        springs.push({ x: cursorX - 10, y: floorY, vyBoost: -940 });
      }
      courseSlimeAnchors.push({ x: cursorX + (stepCount * (stepW + stepGap)) * 0.55, y: floorY });
      cursorX += stepCount * (stepW + stepGap) + 30;
    } else if (kind === 'spring_chain') {
      // Sonic bounce-pad alley with ground AND elevated springs launching across gaps
      const chunkW = 490 + Math.round(rng() * 90);
      const midPlatY = 395 + Math.round(rng() * 45);
      const highPlatY = 275 + Math.round(rng() * 40);
      springs.push({ x: cursorX + 52, y: floorY, vyBoost: -910 - Math.round(rng() * 65) });
      platforms.push({ x: cursorX + 145, y: midPlatY, w: 145, h: 20 });
      // Second elevated spring mounted RIGHT ON the mid platform!
      springs.push({ x: cursorX + 218, y: midPlatY, vyBoost: -830 - Math.round(rng() * 55) });
      platforms.push({ x: cursorX + 315, y: highPlatY, w: 150, h: 20 });
      // Optional ground recovery spring toward exit
      if (rng() > 0.45) {
        springs.push({ x: cursorX + chunkW - 70, y: floorY, vyBoost: -880 });
      }
      // Ring launch arcs
      for (let i = 0; i < 4; i++) {
        pushRing(cursorX + 80 + i * 50, midPlatY - 75 + Math.sin(i * 0.9) * -28, 35);
      }
      pushRing(cursorX + 390, highPlatY - 38, 50);
      courseSlimeAnchors.push({ x: cursorX + 280, y: floorY });
      cursorX += chunkW;
    } else if (kind === 'speed_runway') {
      // Blazing turbo straightaway with chained boost strips and low jump hurdles
      const chunkW = 540 + Math.round(rng() * 110);
      boostPads.push({
        x: cursorX + 35,
        y: floorY,
        w: 120 + Math.round(rng() * 45),
        speedBonus: 290 + Math.round(rng() * 70),
      });
      boostPads.push({
        x: cursorX + Math.round(chunkW * 0.52),
        y: floorY,
        w: 130 + Math.round(rng() * 50),
        speedBonus: 310 + Math.round(rng() * 60),
      });
      // Low jumpable hurdle platform + ring trail at turbo speed
      const hurdleY = 455 - Math.round(rng() * 25);
      platforms.push({ x: cursorX + Math.round(chunkW * 0.34), y: hurdleY, w: 130, h: 18 });
      for (let rx = cursorX + 60; rx < cursorX + chunkW - 40; rx += 68) {
        pushRing(rx, rx > cursorX + chunkW * 0.32 && rx < cursorX + chunkW * 0.6 ? hurdleY - 40 : floorY - 42, 25);
      }
      courseSlimeAnchors.push({ x: cursorX + chunkW * 0.44, y: floorY });
      courseSlimeAnchors.push({ x: cursorX + chunkW * 0.82, y: floorY });
      cursorX += chunkW;
    } else if (kind === 'sky_bridges') {
      // Staggered floating catwalks with aerial rings and a lower safety sprint pad
      const chunkW = 510 + Math.round(rng() * 90);
      const yA = 420 + Math.round(rng() * 35);
      const yB = 315 + Math.round(rng() * 45);
      const yC = 370 + Math.round(rng() * 50);
      platforms.push({ x: cursorX + 30, y: yA, w: 140, h: 20 });
      platforms.push({ x: cursorX + 200, y: yB, w: 150, h: 20 });
      platforms.push({ x: cursorX + 380, y: yC, w: 125, h: 20 });
      if (rng() > 0.35) {
        boostPads.push({ x: cursorX + 195, y: floorY, w: 110, speedBonus: 265 });
      }
      springs.push({ x: cursorX + 365, y: floorY, vyBoost: -895 });
      pushRing(cursorX + 100, yA - 36, 30);
      pushRing(cursorX + 250, yB - 36, 40);
      pushRing(cursorX + 300, yB - 36, 40);
      pushRing(cursorX + 440, yC - 36, 35);
      courseSlimeAnchors.push({ x: cursorX + 275, y: yB });
      courseSlimeAnchors.push({ x: cursorX + 120, y: floorY });
      cursorX += chunkW;
    } else {
      // tower_drop: tall central spire with giant slime crown, side perches & exit spring
      const chunkW = 470 + Math.round(rng() * 90);
      const crownY = 278 + Math.round(rng() * 36);
      const sideY = 425 + Math.round(rng() * 28);
      platforms.push({ x: cursorX + 35, y: sideY, w: 110, h: 20 });
      platforms.push({ x: cursorX + 165, y: crownY, w: 160, h: 20 });
      platforms.push({ x: cursorX + 345, y: sideY - 12, w: 110, h: 20 });
      springs.push({ x: cursorX + 135, y: floorY, vyBoost: -955 });
      if (rng() > 0.5) {
        boostPads.push({ x: cursorX + 225, y: floorY, w: 105, speedBonus: 260 });
      }
      pushRing(cursorX + 215, crownY - 40, 50);
      pushRing(cursorX + 245, crownY - 62, 50);
      pushRing(cursorX + 275, crownY - 40, 50);
      courseSlimeAnchors.push({ x: cursorX + 245, y: crownY, forceGiant: true });
      courseSlimeAnchors.push({ x: cursorX + 390, y: floorY });
      cursorX += chunkW;
    }
  }

  // Boss approach runway
  const approachLen = 240 + Math.round(rng() * 60);
  boostPads.push({ x: cursorX + 55, y: floorY, w: 105, speedBonus: 245 });
  const gateX = cursorX + approachLen;
  const arenaLeft = gateX + 45;
  const arenaRight = arenaLeft + 775;
  const stageWidth = arenaRight + 660;

  // Varied Boss Arena perch layouts
  const arenaVariant = seed % 3;
  if (arenaVariant === 0) {
    // Classic twin perches + center spring
    platforms.push({ x: arenaLeft + 95, y: 425, w: 135, h: 18 });
    platforms.push({ x: arenaRight - 230, y: 425, w: 135, h: 18 });
    springs.push({ x: Math.round((arenaLeft + arenaRight) * 0.5), y: floorY, vyBoost: -845 });
  } else if (arenaVariant === 1) {
    // Elevated center bridge + flanking springs
    platforms.push({ x: Math.round((arenaLeft + arenaRight) * 0.5) - 105, y: 390, w: 210, h: 18 });
    springs.push({ x: arenaLeft + 115, y: floorY, vyBoost: -855 });
    springs.push({ x: arenaRight - 115, y: floorY, vyBoost: -855 });
  } else {
    // Tri-tier dodge arena + floor boost strip
    platforms.push({ x: arenaLeft + 75, y: 440, w: 120, h: 18 });
    platforms.push({ x: Math.round((arenaLeft + arenaRight) * 0.5) - 70, y: 345, w: 140, h: 18 });
    platforms.push({ x: arenaRight - 195, y: 440, w: 120, h: 18 });
    springs.push({ x: Math.round((arenaLeft + arenaRight) * 0.5), y: floorY, vyBoost: -870 });
    boostPads.push({ x: arenaLeft + 215, y: floorY, w: 90, speedBonus: 225 });
  }

  // Bouncing Slimes from Vampire Survivors across the longer procedural course
  const maxCourseSlimes = Math.min(28, 15 + Math.floor(stage.stageNumber / 14));
  const slimes: SlimeSpawnSpec[] = [];
  const baseHp = (22 + stage.stageNumber * 1.45) * diffCfg.enemyHpMult;
  const baseDmg = Math.max(8, Math.round((10 + stage.stageNumber * 0.16) * diffCfg.enemyDmgMult));

  for (let i = 0; i < courseSlimeAnchors.length && slimes.length < maxCourseSlimes; i++) {
    const anchor = courseSlimeAnchors[i];
    const kindRoll = rng();
    const kind: SlimeSpawnSpec['kind'] = anchor.forceGiant
      ? 'giant'
      : kindRoll > 0.78
        ? 'giant'
        : kindRoll > 0.54
          ? 'spitter'
          : 'hopper';
    slimes.push({
      x: Math.max(320, Math.min(gateX - 110, Math.round(anchor.x))),
      y: anchor.y,
      kind,
      color: kind === 'giant' ? stage.accentHex : stage.slimeColor,
      glow: stage.slimeGlow,
      hp: Math.round(baseHp * (kind === 'giant' ? 2.15 : kind === 'spitter' ? 1.25 : 1)),
      damage: Math.round(baseDmg * (kind === 'giant' ? 1.35 : 1)),
      radius: kind === 'giant' ? 24 : kind === 'spitter' ? 17 : 15,
    });
  }

  return {
    floorY,
    stageWidth,
    gateX,
    arenaLeft,
    arenaRight,
    platforms,
    springs,
    boostPads,
    rings,
    slimes,
  };
}

export interface JumpFlightInput {
  grounded: boolean;
  vy: number;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  coyoteTimer: number;
  flightFuel: number;
  maxFlightFuel: number;
  jumpVelocity: number;
  flightLiftAccel: number;
  flightMaxUpSpeed: number;
  gravity: number;
  dt: number;
}

export interface JumpFlightOutput {
  vy: number;
  coyoteTimer: number;
  flightFuel: number;
  isFlying: boolean;
  didJump: boolean;
}

/**
 * Side-scroller Jump + Hold-Jump Short Flight/Hover controller.
 * - Initial jump launches off ground or during coyote grace window.
 * - Holding Jump while airborne after ascent slows or reverses downward velocity
 *   up to flightLiftAccel until flightFuel runs dry; landing recharges fuel rapidly.
 */
export function stepJumpAndFlight(input: JumpFlightInput): JumpFlightOutput {
  let { vy, coyoteTimer, flightFuel } = input;
  const {
    grounded,
    jumpHeld,
    jumpJustPressed,
    maxFlightFuel,
    jumpVelocity,
    flightLiftAccel,
    flightMaxUpSpeed,
    gravity,
    dt,
  } = input;

  let didJump = false;
  let isFlying = false;

  if (grounded) {
    coyoteTimer = 0.11;
    flightFuel = Math.min(maxFlightFuel, flightFuel + dt * maxFlightFuel * 3.2);
  } else {
    coyoteTimer = Math.max(0, coyoteTimer - dt);
  }

  if (jumpJustPressed && (grounded || coyoteTimer > 0)) {
    vy = -Math.abs(jumpVelocity);
    coyoteTimer = 0;
    didJump = true;
  } else if (!grounded && jumpHeld && flightFuel > 0.01 && vy > -150) {
    // Engage Hold-Jump short flight / hover!
    isFlying = true;
    flightFuel = Math.max(0, flightFuel - dt);
    vy = Math.max(flightMaxUpSpeed, vy - flightLiftAccel * dt);
  } else {
    vy = Math.min(920, vy + gravity * dt);
  }

  return {
    vy,
    coyoteTimer,
    flightFuel,
    isFlying,
    didJump,
  };
}

export type SideScrollDropKind = 'weapon_up' | 'health_pack' | 'mega_heal' | 'speed_ring';

/**
 * Minions occasionally drop a weapon/health upgrade or ring;
 * Bosses ALWAYS drop multiples (weapon upgrades + health packs + bonus rings).
 */
export function rollMegaSonicDrops(params: {
  isBoss: boolean;
  rngValue: number; // 0..1
  playerHpRatio: number;
  weaponLevel: number;
}): SideScrollDropKind[] {
  const { isBoss, rngValue, playerHpRatio, weaponLevel } = params;

  if (isBoss) {
    const drops: SideScrollDropKind[] = ['weapon_up', 'weapon_up', 'health_pack', 'mega_heal'];
    if (weaponLevel < MAX_WEAPON_UPGRADE_LEVEL || rngValue > 0.35) {
      drops.push('speed_ring');
    }
    return drops;
  }

  // Minion slimes drop ~28% of the time
  if (rngValue > 0.28) return [];
  if (playerHpRatio < 0.6 && rngValue < 0.14) {
    return ['health_pack'];
  }
  if (rngValue < 0.13) {
    return ['weapon_up'];
  }
  if (rngValue < 0.21) {
    return ['health_pack'];
  }
  return ['speed_ring'];
}

export function computeMegaSonicPowerScore(params: {
  kills: number;
  stagesCleared: number;
  weaponLevel: number;
  bossesSlain: number;
}): number {
  return (
    Math.max(0, params.stagesCleared) * 7.5 +
    Math.floor(params.kills / 8) * 1.4 +
    Math.max(0, params.weaponLevel - 1) * 4.2 +
    params.bossesSlain * 6.5
  );
}

export function getMegaSonicTransform(params: {
  kills: number;
  stagesCleared: number;
  weaponLevel: number;
  bossesSlain: number;
}): TransformTierSpec {
  return resolveTransformTierFromPower(computeMegaSonicPowerScore(params));
}

export function computeStageClearBonus(params: {
  stageNumber: number;
  clearTimeSec: number;
  parTimeSec: number;
  tookDamage: boolean;
}): { timeBonus: number; noHitBonus: number; parDeltaSec: number; rank: 'S+' | 'S' | 'A' | 'B' } {
  const parDeltaSec = Number((params.clearTimeSec - params.parTimeSec).toFixed(2));
  const underPar = Math.max(0, params.parTimeSec - params.clearTimeSec);
  const timeBonus = Math.round(350 + underPar * 45 + params.stageNumber * 12);
  const noHitBonus = params.tookDamage ? 0 : 400 + params.stageNumber * 10;
  const rank: 'S+' | 'S' | 'A' | 'B' =
    parDeltaSec <= -4 && !params.tookDamage
      ? 'S+'
      : parDeltaSec <= 0
        ? 'S'
        : parDeltaSec <= 12
          ? 'A'
          : 'B';
  return { timeBonus, noHitBonus, parDeltaSec, rank };
}

export function formatSpeedrunTime(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const centis = Math.floor((safe * 100) % 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

export interface BossArenaCameraResult {
  worldScale: number;
  viewW: number;
  viewH: number;
  camX: number;
}

/**
 * Computes centered Boss Arena camera coordinates and scale so that BOTH
 * far-left and far-right arena borders and the boss spawn stay visibly framed.
 */
export function computeBossArenaCamera(params: {
  canvasWidth: number;
  canvasHeight: number;
  arenaLeft: number;
  arenaRight: number;
}): BossArenaCameraResult {
  const { canvasWidth, canvasHeight, arenaLeft, arenaRight } = params;
  const baseScale = Math.max(0.8, Math.min(1.25, canvasHeight / 680));
  const arenaWidth = Math.max(320, arenaRight - arenaLeft);
  const fitScale = canvasWidth / (arenaWidth + 72);
  const worldScale = Math.max(0.42, Math.min(baseScale, fitScale));
  const viewW = canvasWidth / worldScale;
  const viewH = canvasHeight / worldScale;
  const arenaCenterX = (arenaLeft + arenaRight) * 0.5;
  const camX = Math.max(0, arenaCenterX - viewW * 0.5);
  return { worldScale, viewW, viewH, camX };
}

export function stepDropMagnet(params: {
  px: number;
  py: number;
  x: number;
  y: number;
  magnetRadius: number;
  forceVacuum: boolean;
  dt: number;
}): { x: number; y: number; dist: number; pulling: boolean } {
  const { px, py, x, y, magnetRadius, forceVacuum, dt } = params;
  const dx = px - x;
  const dy = py - y;
  const dist = Math.hypot(dx, dy);
  if (dist <= 0.001) {
    return { x: px, y: py, dist: 0, pulling: true };
  }
  if (!forceVacuum && dist > magnetRadius) {
    return { x, y, dist, pulling: false };
  }
  const speed = forceVacuum ? Math.max(980, dist * 4.2) : 620;
  const step = speed * dt;
  if (step >= dist) {
    return { x: px, y: py, dist: 0, pulling: true };
  }
  const nextX = x + (dx / dist) * step;
  const nextY = y + (dy / dist) * step;
  return {
    x: nextX,
    y: nextY,
    dist: Math.hypot(px - nextX, py - nextY),
    pulling: true,
  };
}

