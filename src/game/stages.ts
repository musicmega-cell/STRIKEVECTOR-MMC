import { getDarkSoulsChapterForFloor } from './bosses';
import { SOUTH_PARK_STAGE_THEMES } from './southPark';
import { getThemedUniverse } from './themedUniverses';
import type { HazardDef, PlatformDef, StageConfig, StagePalette, ThemedUniverseId } from './types';

export const STAGE_THEMES: StagePalette[] = [
  {
    name: 'Ash Ink Dojo',
    bgTop: 0x0e1015,
    bgBottom: 0x171a22,
    gridColor: 0x252a36,
    pillarColor: 0x1b1f29,
    floorColor: 0x1e222d,
    platformFill: 0x262b38,
    platformStroke: 0x94a3b8,
    accent: 0xef4444,
    hazardColor: 0xf97316,
  },
  {
    name: 'Dusk Foundry',
    bgTop: 0x131015,
    bgBottom: 0x1f1918,
    gridColor: 0x2d2422,
    pillarColor: 0x231b1a,
    floorColor: 0x241d1c,
    platformFill: 0x312725,
    platformStroke: 0xf59e0b,
    accent: 0xf59e0b,
    hazardColor: 0xff4500,
  },
  {
    name: 'Storm Spire',
    bgTop: 0x09111c,
    bgBottom: 0x112033,
    gridColor: 0x1c314a,
    pillarColor: 0x142438,
    floorColor: 0x152538,
    platformFill: 0x1b3048,
    platformStroke: 0x38bdf8,
    accent: 0x38bdf8,
    hazardColor: 0x22d3ee,
  },
  {
    name: 'Crimson Citadel',
    bgTop: 0x140b10,
    bgBottom: 0x221019,
    gridColor: 0x361926,
    pillarColor: 0x26121b,
    floorColor: 0x26131c,
    platformFill: 0x351a27,
    platformStroke: 0xf43f5e,
    accent: 0xf43f5e,
    hazardColor: 0xfb7185,
  },
  {
    name: 'Void Sanctum',
    bgTop: 0x0b0e17,
    bgBottom: 0x131a29,
    gridColor: 0x1e293d,
    pillarColor: 0x161f30,
    floorColor: 0x172030,
    platformFill: 0x1e2c40,
    platformStroke: 0x10b981,
    accent: 0x10b981,
    hazardColor: 0x34d399,
  },
];

export const ARENA_WIDTH = 1360;
export const ARENA_HEIGHT = 760;
export const FLOOR_Y = 636;

export function buildSurvivalStage(): StageConfig {
  const palette = STAGE_THEMES[0];
  const platforms: PlatformDef[] = [
    { x: 180, y: 498, w: 260, h: 14, oneWay: true },
    { x: 920, y: 498, w: 260, h: 14, oneWay: true },
    { x: 520, y: 392, w: 320, h: 14, oneWay: true },
  ];

  return {
    stageNumber: 1,
    themeIndex: 0,
    title: 'Colosseum Vector',
    palette,
    arenaWidth: ARENA_WIDTH,
    arenaHeight: ARENA_HEIGHT,
    floorY: FLOOR_Y,
    platforms,
    hazards: [],
    enemyCount: 0,
    hasBoss: false,
  };
}

export function buildStoryStage(stageNumber: number): StageConfig {
  const themeIndex = (stageNumber - 1) % STAGE_THEMES.length;
  const palette = STAGE_THEMES[themeIndex];
  const layoutVariant = (stageNumber - 1) % 4;

  let platforms: PlatformDef[] = [];
  let hazards: HazardDef[] = [];

  if (layoutVariant === 0) {
    // Classic dojo twin flanks + high center beam
    platforms = [
      { x: 170, y: 500, w: 250, h: 14, oneWay: true },
      { x: 940, y: 500, w: 250, h: 14, oneWay: true },
      { x: 530, y: 388, w: 300, h: 14, oneWay: true },
    ];
  } else if (layoutVariant === 1) {
    // Stepped foundry gantries + edge thermal vents
    platforms = [
      { x: 120, y: 515, w: 220, h: 14, oneWay: true },
      { x: 420, y: 430, w: 220, h: 14, oneWay: true },
      { x: 720, y: 430, w: 220, h: 14, oneWay: true },
      { x: 1020, y: 515, w: 220, h: 14, oneWay: true },
    ];
    hazards = [
      { x: 260, y: FLOOR_Y, w: 120, damage: 12, interval: 4.5 },
      { x: 980, y: FLOOR_Y, w: 120, damage: 12, interval: 4.5 },
    ];
  } else if (layoutVariant === 2) {
    // Spire ascending center tower + outer perches
    platforms = [
      { x: 470, y: 515, w: 420, h: 14, oneWay: true },
      { x: 140, y: 410, w: 240, h: 14, oneWay: true },
      { x: 980, y: 410, w: 240, h: 14, oneWay: true },
      { x: 560, y: 305, w: 240, h: 14, oneWay: true },
    ];
  } else {
    // Citadel dual battlements + center floor vent
    platforms = [
      { x: 190, y: 465, w: 310, h: 14, oneWay: true },
      { x: 860, y: 465, w: 310, h: 14, oneWay: true },
      { x: 550, y: 355, w: 260, h: 14, oneWay: true },
    ];
    hazards = [
      { x: 590, y: FLOOR_Y, w: 180, damage: 14, interval: 4.0 },
    ];
  }

  const hasBoss = stageNumber % 3 === 0;
  const enemyCount = hasBoss
    ? 10 + Math.round(stageNumber * 2.2)
    : 13 + Math.round(stageNumber * 3.1);

  const cycle = Math.floor((stageNumber - 1) / STAGE_THEMES.length) + 1;
  const title = cycle > 1 ? `${palette.name} II${'I'.repeat(Math.min(3, cycle - 2))}` : palette.name;

  return {
    stageNumber,
    themeIndex,
    title,
    palette,
    arenaWidth: ARENA_WIDTH,
    arenaHeight: ARENA_HEIGHT,
    floorY: FLOOR_Y,
    platforms,
    hazards,
    enemyCount,
    hasBoss,
  };
}

export const DARK_SOULS_THEMES: StagePalette[] = [
  {
    name: 'Catacombs of Ash',
    bgTop: 0x070709,
    bgBottom: 0x121014,
    gridColor: 0x1e1920,
    pillarColor: 0x161217,
    floorColor: 0x141115,
    platformFill: 0x221c24,
    platformStroke: 0x78716c,
    accent: 0xd97706,
    hazardColor: 0xea580c,
  },
  {
    name: 'Weeping Ossuary',
    bgTop: 0x06080b,
    bgBottom: 0x0f1419,
    gridColor: 0x1a222b,
    pillarColor: 0x12171d,
    floorColor: 0x11151b,
    platformFill: 0x1d242e,
    platformStroke: 0x94a3b8,
    accent: 0x64748b,
    hazardColor: 0xf59e0b,
  },
  {
    name: 'Sunken Blood Chapel',
    bgTop: 0x0b0507,
    bgBottom: 0x18090e,
    gridColor: 0x2b121a,
    pillarColor: 0x1d0b11,
    floorColor: 0x19090e,
    platformFill: 0x291119,
    platformStroke: 0xb91c1c,
    accent: 0xdc2626,
    hazardColor: 0xef4444,
  },
  {
    name: 'Hellgate Forge',
    bgTop: 0x0c0605,
    bgBottom: 0x1c0d08,
    gridColor: 0x31180e,
    pillarColor: 0x21100a,
    floorColor: 0x1b0d08,
    platformFill: 0x2d170f,
    platformStroke: 0xea580c,
    accent: 0xf97316,
    hazardColor: 0xfb923c,
  },
  {
    name: 'The Black Abyss',
    bgTop: 0x030305,
    bgBottom: 0x0a070d,
    gridColor: 0x1c1226,
    pillarColor: 0x100b16,
    floorColor: 0x0b080f,
    platformFill: 0x1a1224,
    platformStroke: 0x991b1b,
    accent: 0xef4444,
    hazardColor: 0xf59e0b,
  },
];

export const DARK_SOULS_MAX_FLOORS = 30;

function seededRand(seed: number): () => number {
  let s = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

export function buildDarkSoulsStage(floorNumber: number): StageConfig {
  const safeFloor = Math.max(1, Math.min(DARK_SOULS_MAX_FLOORS, floorNumber));
  const chapter = getDarkSoulsChapterForFloor(safeFloor);
  const themeIndex = Math.min(
    DARK_SOULS_THEMES.length - 1,
    Math.floor((safeFloor - 1) / 6),
  );
  const palette = DARK_SOULS_THEMES[themeIndex];
  const rng = seededRand(safeFloor * 7919 + 1337);
  const floorInChapter = ((safeFloor - 1) % 3) + 1; // 1 = minions, 2 = minions + mini-boss, 3 = chapter boss
  const hasBoss = floorInChapter === 3;
  const isBonfireFloor = safeFloor > 1 && floorInChapter === 1;

  const platforms: PlatformDef[] = [];
  const hazards: HazardDef[] = [];

  if (safeFloor === 30) {
    // Kiln of the First Flame — clean duel arena with high flanking perches
    platforms.push(
      { x: 140, y: 492, w: 220, h: 14, oneWay: true },
      { x: 1000, y: 492, w: 220, h: 14, oneWay: true },
    );
  } else {
    const platCount = hasBoss ? 2 : 2 + Math.floor(rng() * 3); // 2 to 4 gothic stone ledges
    const usedBands: number[] = [];
    for (let i = 0; i < platCount; i++) {
      const w = 180 + Math.round(rng() * 140);
      const x = 110 + Math.round((i / Math.max(1, platCount - 1)) * (ARENA_WIDTH - 220 - w) + (rng() - 0.5) * 90);
      const clampedX = Math.max(95, Math.min(ARENA_WIDTH - 95 - w, x));
      let y = 355 + Math.round(rng() * 175);
      if (usedBands.some((prevY) => Math.abs(prevY - y) < 62)) {
        y = y < 440 ? 508 : 372;
      }
      usedBands.push(y);
      platforms.push({ x: clampedX, y, w, h: 14, oneWay: true });
    }
    if (!hasBoss && safeFloor >= 7 && rng() < 0.65) {
      const hx = 240 + Math.round(rng() * 720);
      hazards.push({ x: hx, y: FLOOR_Y, w: 120, damage: 18 + Math.floor(safeFloor * 0.6), interval: 4.8 });
    }
  }

  // Chapter progression: floor 1 = minions, floor 2 = minions + mini-boss, floor 3 = chapter boss
  const enemyCount = hasBoss
    ? 1
    : floorInChapter === 2
      ? safeFloor >= 14 ? 3 : 2
      : safeFloor >= 10 ? 3 : 2;

  return {
    stageNumber: safeFloor,
    themeIndex,
    title: `${chapter.realmName} · Floor ${safeFloor}/${DARK_SOULS_MAX_FLOORS}`,
    palette,
    arenaWidth: ARENA_WIDTH,
    arenaHeight: ARENA_HEIGHT,
    floorY: FLOOR_Y,
    platforms,
    hazards,
    enemyCount,
    hasBoss,
    isDarkSouls: true,
    isBonfireFloor,
    diabloSeed: safeFloor * 7919 + 1337,
  };
}

export function buildPvpStage(themeIndex: number): StageConfig {
  const safeIdx = ((themeIndex % STAGE_THEMES.length) + STAGE_THEMES.length) % STAGE_THEMES.length;
  const palette = STAGE_THEMES[safeIdx];
  const platforms: PlatformDef[] = [
    { x: 180, y: 500, w: 250, h: 14, oneWay: true },
    { x: 930, y: 500, w: 250, h: 14, oneWay: true },
    { x: 530, y: 392, w: 300, h: 14, oneWay: true },
  ];

  return {
    stageNumber: 1,
    themeIndex: safeIdx,
    title: palette.name,
    palette,
    arenaWidth: ARENA_WIDTH,
    arenaHeight: ARENA_HEIGHT,
    floorY: FLOOR_Y,
    platforms,
    hazards: [],
    enemyCount: 0,
    hasBoss: false,
  };
}

export function buildSouthParkStage(stageNumber: number): StageConfig {
  const safeStage = Math.max(1, stageNumber);
  const themeIdx = (safeStage - 1) % SOUTH_PARK_STAGE_THEMES.length;
  const theme = SOUTH_PARK_STAGE_THEMES[themeIdx];
  const variant = (safeStage - 1) % 3;

  let platforms: PlatformDef[];
  if (variant === 0) {
    platforms = [
      { x: 185, y: 502, w: 250, h: 16, oneWay: true },
      { x: 925, y: 502, w: 250, h: 16, oneWay: true },
      { x: 540, y: 392, w: 280, h: 16, oneWay: true },
    ];
  } else if (variant === 1) {
    platforms = [
      { x: 130, y: 515, w: 230, h: 16, oneWay: true },
      { x: 545, y: 445, w: 270, h: 16, oneWay: true },
      { x: 1000, y: 515, w: 230, h: 16, oneWay: true },
    ];
  } else {
    platforms = [
      { x: 460, y: 512, w: 440, h: 16, oneWay: true },
      { x: 150, y: 405, w: 230, h: 16, oneWay: true },
      { x: 980, y: 405, w: 230, h: 16, oneWay: true },
    ];
  }

  const hasBoss = safeStage % 2 === 0;
  const enemyCount = hasBoss
    ? 6 + Math.min(8, Math.floor(safeStage * 0.9))
    : 9 + Math.min(16, Math.round(safeStage * 1.9));

  return {
    stageNumber: safeStage,
    themeIndex: themeIdx,
    title: theme.title,
    palette: theme.palette,
    arenaWidth: ARENA_WIDTH,
    arenaHeight: ARENA_HEIGHT,
    floorY: FLOOR_Y,
    platforms,
    hazards: [],
    enemyCount,
    hasBoss,
    isSouthPark: true,
    hasSnow: theme.hasSnow,
    southParkThemeId: theme.id,
  };
}

export function buildThemedUniverseStage(
  universeId: ThemedUniverseId,
  stageNumber: number,
): StageConfig {
  const safeStage = Math.max(1, stageNumber);
  const universe = getThemedUniverse(universeId);
  const themeIdx = (safeStage - 1) % universe.stages.length;
  const theme = universe.stages[themeIdx];
  const variant = (safeStage - 1) % 3;

  let platforms: PlatformDef[];
  if (variant === 0) {
    platforms = [
      { x: 180, y: 500, w: 255, h: 16, oneWay: true },
      { x: 925, y: 500, w: 255, h: 16, oneWay: true },
      { x: 530, y: 390, w: 300, h: 16, oneWay: true },
    ];
  } else if (variant === 1) {
    platforms = [
      { x: 125, y: 515, w: 235, h: 16, oneWay: true },
      { x: 540, y: 440, w: 280, h: 16, oneWay: true },
      { x: 1000, y: 515, w: 235, h: 16, oneWay: true },
    ];
  } else {
    platforms = [
      { x: 455, y: 512, w: 450, h: 16, oneWay: true },
      { x: 145, y: 404, w: 235, h: 16, oneWay: true },
      { x: 980, y: 404, w: 235, h: 16, oneWay: true },
    ];
  }

  const hasBoss = safeStage % universe.bossStageInterval === 0;
  const enemyCount =
    universeId === 'dragon_ball'
      ? hasBoss
        ? 7 + Math.min(9, safeStage)
        : 10 + Math.min(16, Math.round(safeStage * 1.8))
      : hasBoss
        ? 6 + Math.min(8, Math.floor(safeStage * 0.8))
        : 8 + Math.min(14, Math.round(safeStage * 1.5));

  return {
    stageNumber: safeStage,
    themeIndex: themeIdx,
    title: theme.title,
    palette: theme.palette,
    arenaWidth: ARENA_WIDTH,
    arenaHeight: ARENA_HEIGHT,
    floorY: FLOOR_Y,
    platforms,
    hazards: [],
    enemyCount,
    hasBoss,
    hasSnow: theme.hasSnow,
    hasDigitalRain: theme.hasDigitalRain,
    themedUniverseId: universeId,
  };
}


