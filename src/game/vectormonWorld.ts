import {
  STARTER_SPECIES,
  VECTORMON_TOWNS,
  getTownMiniBosses,
  getTownWildPool,
} from './vectormonData';
import type {
  MapNpc,
  MapWarp,
  TownMeta,
  TownThemePalette,
  VectormonMapDef,
  VectormonTile,
} from './vectormonTypes';

const SOLID_TILES = new Set<VectormonTile>([
  'water',
  'tree',
  'pine',
  'rock',
  'fence',
  'ledge',
  'wall',
  'roof_home',
  'roof_lab',
  'roof_center',
  'roof_gym',
  'roof_house',
  'sign',
  'counter',
  'bed',
  'pc',
  'table',
  'ball_stand',
  'statue',
  'lava',
  'void_tile',
  'lamp',
]);

export function isSolidTile(tile: VectormonTile): boolean {
  return SOLID_TILES.has(tile);
}

export function isLedgeTile(tile: VectormonTile): boolean {
  return tile === 'ledge';
}

function fillGrid(w: number, h: number, tile: VectormonTile): VectormonTile[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => tile));
}

function setRect(
  grid: VectormonTile[][],
  x: number,
  y: number,
  w: number,
  h: number,
  tile: VectormonTile,
): void {
  for (let row = y; row < y + h; row += 1) {
    if (row < 0 || row >= grid.length) continue;
    for (let col = x; col < x + w; col += 1) {
      if (col < 0 || col >= grid[0].length) continue;
      grid[row][col] = tile;
    }
  }
}

function drawBuilding(
  grid: VectormonTile[][],
  x: number,
  y: number,
  w: number,
  roofTile: VectormonTile,
  doorOffsetX: number,
): void {
  setRect(grid, x, y, w, 2, roofTile);
  setRect(grid, x, y + 2, w, 1, 'wall');
  grid[y + 2][x + doorOffsetX] = 'door';
}

const INTERIOR_PALETTE: TownThemePalette = {
  grass: '#3b4a5a',
  grassAlt: '#465768',
  tallGrass: '#287233',
  tallGrassTip: '#76cc58',
  path: '#d8c392',
  pathEdge: '#a88c58',
  water: '#2b82c9',
  waterSpark: '#8bd6ff',
  treeLeaf: '#2e6f31',
  treeDark: '#1b4720',
  roofAccent: '#38bdf8',
  gymColor: '#d97706',
  centerColor: '#dc2626',
  label: 'Interior',
};

const TOWN_FLAVOR_LINES: Record<number, [string[], string[]]> = {
  1: [
    ['Welcome to New Vector Town! Prof. Mon is in the lab right next door.', 'Tall grass east on Route 1 is full of wild STRIKEVECTOR bosses!'],
    ['Did you hear? The Gym Leader here loves gadget traps and Cyber types!'],
  ],
  2: [
    ['Neon Harbor hums with electricity day and night.', 'Volt beats Cyber and Frost, so pick your team wisely!'],
    ['Jinx runs the Harbor Gym. Bring Potions before challenging her!'],
  ],
  3: [
    ['Timber Ridge smells like fresh pine and old steel.', 'Strike moves crush Steel, Frost, and Shadow foes.'],
    ['Artorias waits inside the Ironwood Gym. Tough armor, sharper blade!'],
  ],
  4: [
    ['Mind the canyon heat in Amber Mesa!', 'Catching wild bosses weakens ’em faster when HP is in the red.'],
    ['A Cyberdemon moved into the Mesa Gym. No joke, trainer!'],
  ],
  5: [
    ['Stay warm in Frostveil Village! The aurora glows brightest near the lake.'],
    ['Thor guards the Glacier Badge. Steel and Strike resist the chill!'],
  ],
  6: [
    ['Ancient bells echo beneath the Sunken Citadel.', 'Bring Revives if you step inside Hades’ Phantom Gym!'],
    ['Shadow types spook Spirit and Cyber fighters alike.'],
  ],
  7: [
    ['Starforge hammers never sleep. Steel alloy makes for armored beasts!'],
    ['Kaido rules the Forge Gym. Hit hard with Blaze or Volt moves!'],
  ],
  8: [
    ['Crimson Grove petals fall year-round by the shrine pond.'],
    ['Muzan strikes fast at night. Heal up at the V-Center first!'],
  ],
  9: [
    ['Lava rivers light up Obsidian Spire like noon.', 'You are just one badge away from Apex Sanctum!'],
    ['Sukuna’s Shrine Gym tests every ounce of strategy you have.'],
  ],
  10: [
    ['You made it to Apex Sanctum! Only the strongest reach the gold peak.'],
    ['Beat Champion Aizen to enter the STRIKEVECTOR Hall of Fame!'],
  ],
};

function buildBedroom(): VectormonMapDef {
  const w = 10;
  const h = 8;
  const g = fillGrid(w, h, 'floor_wood');
  setRect(g, 0, 0, w, 1, 'wall');
  setRect(g, 0, 0, 1, h, 'wall');
  setRect(g, w - 1, 0, 1, h, 'wall');
  setRect(g, 0, h - 1, w, 1, 'wall');
  g[2][1] = 'bed';
  g[3][1] = 'bed';
  g[1][3] = 'pc';
  g[1][4] = 'table';
  setRect(g, 4, 4, 2, 2, 'rug');
  g[2][8] = 'stairs_down';

  return {
    id: 'bedroom',
    name: 'My Room',
    subtitle: 'New Vector Town · 2F',
    kind: 'interior',
    townIndex: 1,
    width: w,
    height: h,
    tiles: g,
    warps: [{ x: 8, y: 2, toMap: 'home_downstairs', toX: 8, toY: 3, facing: 'down' }],
    npcs: [
      {
        id: 'bedroom_pc',
        name: 'Vector PC',
        role: 'sign_npc',
        x: 3,
        y: 1,
        facing: 'down',
        spriteColor: '#38bdf8',
        dialog: [
          'STRIKEVECTOR PC: 323 Boss Vectormon indexed on the network.',
          'Check for stored items, then head down the stairs to Mom!',
        ],
      },
    ],
    palette: INTERIOR_PALETTE,
    musicHint: 'town',
  };
}

function buildHomeDownstairs(): VectormonMapDef {
  const w = 10;
  const h = 8;
  const g = fillGrid(w, h, 'floor_wood');
  setRect(g, 0, 0, w, 1, 'wall');
  setRect(g, 0, 0, 1, h, 'wall');
  setRect(g, w - 1, 0, 1, h, 'wall');
  setRect(g, 0, h - 1, w, 1, 'wall');
  g[h - 1][4] = 'rug';
  g[h - 1][5] = 'rug';
  g[2][8] = 'stairs_up';
  setRect(g, 2, 3, 2, 1, 'table');
  setRect(g, 4, 5, 2, 1, 'rug');

  return {
    id: 'home_downstairs',
    name: 'Home',
    subtitle: 'New Vector Town · 1F',
    kind: 'interior',
    townIndex: 1,
    width: w,
    height: h,
    tiles: g,
    warps: [
      { x: 8, y: 2, toMap: 'bedroom', toX: 8, toY: 3, facing: 'down' },
      { x: 4, y: 7, toMap: 'town_1', toX: 4, toY: 6, facing: 'down' },
      { x: 5, y: 7, toMap: 'town_1', toX: 4, toY: 6, facing: 'down' },
    ],
    npcs: [
      {
        id: 'mom',
        name: 'MOM',
        role: 'mom',
        x: 5,
        y: 3,
        facing: 'left',
        spriteColor: '#ec4899',
        hairColor: '#7c2d12',
        skinColor: '#f5c6a5',
        dialog: [
          'Right! All trainers leave home some day. It said so on TV!',
          'Prof. Mon next door is looking for you. Pick your starter Vectormon!',
          'Come back anytime you need a rest. I’ll heal your whole team!',
        ],
      },
    ],
    palette: INTERIOR_PALETTE,
    musicHint: 'town',
  };
}

function buildProfLab(): VectormonMapDef {
  const w = 11;
  const h = 10;
  const g = fillGrid(w, h, 'floor_lab');
  setRect(g, 0, 0, w, 1, 'wall');
  setRect(g, 0, 0, 1, h, 'wall');
  setRect(g, w - 1, 0, 1, h, 'wall');
  setRect(g, 0, h - 1, w, 1, 'wall');
  g[h - 1][5] = 'rug';
  g[1][2] = 'pc';
  g[1][3] = 'pc';
  setRect(g, 7, 3, 3, 1, 'table');
  g[3][7] = 'ball_stand';
  g[3][8] = 'ball_stand';
  g[3][9] = 'ball_stand';
  setRect(g, 1, 5, 2, 1, 'table');

  const [s0, s1, s2] = STARTER_SPECIES;

  return {
    id: 'prof_lab',
    name: "Prof. Mon's Lab",
    subtitle: 'Starter Research Center',
    kind: 'interior',
    townIndex: 1,
    width: w,
    height: h,
    tiles: g,
    warps: [{ x: 5, y: 9, toMap: 'town_1', toX: 14, toY: 6, facing: 'down' }],
    npcs: [
      {
        id: 'prof_mon',
        name: 'PROF. MON',
        role: 'prof_mon',
        x: 5,
        y: 2,
        facing: 'down',
        spriteColor: '#f8fafc',
        hairColor: '#1e293b',
        skinColor: '#8d5524',
        dialog: [
          'Wah gwaan, bredrin! I am Prof. Mon, top Vectormon scholar!',
          'Di whole island buzzin’ with wild STRIKEVECTOR bosses in di tall grass.',
          'Go on over to di table pon di right and pick one of dem three Vector Balls!',
          'Each one hold a mighty boss ready fi ride with ya across all 10 towns!',
        ],
        defeatedDialog: [
          'Big up yuhself, trainer! Yuh team lookin’ irie and ready!',
          'Head east through Route 1 and collect all 10 Gym Badges, ya hear!',
        ],
      },
      {
        id: 'starter_ball_0',
        name: s0.name,
        role: 'starter_ball',
        x: 7,
        y: 3,
        facing: 'down',
        spriteColor: '#ef4444',
        starterIndex: 0,
        hideIfFlag: 'got_starter',
        dialog: [`BLAZE Starter: ${s0.name}! Fiery boss with high attack power.`],
      },
      {
        id: 'starter_ball_1',
        name: s1.name,
        role: 'starter_ball',
        x: 8,
        y: 3,
        facing: 'down',
        spriteColor: '#facc15',
        starterIndex: 1,
        hideIfFlag: 'got_starter',
        dialog: [`VOLT Starter: ${s1.name}! Lightning-fast boss with electric speed.`],
      },
      {
        id: 'starter_ball_2',
        name: s2.name,
        role: 'starter_ball',
        x: 9,
        y: 3,
        facing: 'down',
        spriteColor: '#38bdf8',
        starterIndex: 2,
        hideIfFlag: 'got_starter',
        dialog: [`FROST Starter: ${s2.name}! Glacial boss with icy defense.`],
      },
      {
        id: 'rival_kai',
        name: 'RIVAL KAI',
        role: 'rival',
        x: 4,
        y: 6,
        facing: 'right',
        spriteColor: '#ef4444',
        hairColor: '#0f172a',
        skinColor: '#e8be9e',
        accentHex: '#ef4444',
        prizeMoney: 350,
        dialog: [
          'Yo! Gramps—I mean Prof. Mon—let me pick right after you!',
          'Wait up! No way you leave this lab without testing your new starter!',
        ],
        defeatedDialog: [
          'Tch! Okay, you got lucky this time! Catch me down the road across the 10 towns!',
        ],
      },
    ],
    palette: INTERIOR_PALETTE,
    musicHint: 'lab',
  };
}

function buildTown1(meta: TownMeta): VectormonMapDef {
  const w = 20;
  const h = 16;
  const g = fillGrid(w, h, 'grass');

  // Border trees
  setRect(g, 0, 0, w, 1, 'tree');
  setRect(g, 0, h - 1, w, 1, 'tree');
  setRect(g, 0, 0, 1, h, 'tree');
  setRect(g, w - 1, 0, 1, h, 'tree');

  // East gate to Route 1
  g[7][w - 1] = 'path';
  g[8][w - 1] = 'path';

  // Main paths
  setRect(g, 2, 6, 17, 2, 'path');
  setRect(g, 4, 5, 1, 8, 'path');
  setRect(g, 14, 5, 1, 8, 'path');
  setRect(g, 2, 13, 14, 1, 'path');

  // Player House (top-left)
  drawBuilding(g, 2, 2, 5, 'roof_home', 2);
  // Prof. Mon's Lab (top-right)
  drawBuilding(g, 12, 2, 6, 'roof_lab', 2);
  // V-Center (bottom-left)
  drawBuilding(g, 2, 9, 5, 'roof_center', 2);
  // Gym 1 (bottom-right)
  drawBuilding(g, 12, 9, 5, 'roof_gym', 2);

  // Pond & flowers
  setRect(g, 8, 2, 3, 2, 'water');
  g[5][9] = 'sign';
  g[12][8] = 'flowers';
  g[12][9] = 'flowers';
  g[12][10] = 'flowers';
  g[14][7] = 'lamp';
  g[14][11] = 'lamp';

  const [f1, f2] = TOWN_FLAVOR_LINES[1];

  return {
    id: meta.mapId,
    name: meta.name,
    subtitle: meta.tagline,
    kind: 'town',
    townIndex: 1,
    width: w,
    height: h,
    tiles: g,
    warps: [
      { x: 4, y: 4, toMap: 'home_downstairs', toX: 4, toY: 6, facing: 'up' },
      { x: 14, y: 4, toMap: 'prof_lab', toX: 5, toY: 8, facing: 'up' },
      { x: 4, y: 11, toMap: 'center_1', toX: 5, toY: 6, facing: 'up' },
      { x: 14, y: 11, toMap: 'gym_1', toX: 5, toY: 8, facing: 'up' },
      { x: w - 1, y: 7, toMap: 'route_1', toX: 1, toY: 7, facing: 'right' },
      { x: w - 1, y: 8, toMap: 'route_1', toX: 1, toY: 8, facing: 'right' },
    ],
    npcs: [
      {
        id: 't1_sign',
        name: 'Town Sign',
        role: 'sign_npc',
        x: 9,
        y: 5,
        facing: 'down',
        spriteColor: '#cbd5e1',
        dialog: [
          'NEW VECTOR TOWN — Where Bosses Become Legends!',
          'NW: Home · NE: Prof. Mon’s Lab · SW: V-Center · SE: Gym 1',
        ],
      },
      {
        id: 't1_guard',
        name: 'SCOUT',
        role: 'townsfolk',
        x: 17,
        y: 7,
        facing: 'left',
        spriteColor: '#0284c7',
        hairColor: '#1e293b',
        skinColor: '#f1c27d',
        blocksUntilFlag: 'got_starter',
        dialog: [
          'Hold on! Wild bosses roam just east on Route 1!',
          'Go grab your starter Vectormon from Prof. Mon’s Lab first!',
        ],
        defeatedDialog: [
          'Nice starter! Check the tall grass east on Route 1 to catch more bosses!',
        ],
      },
      {
        id: 't1_npc1',
        name: 'MIRA',
        role: 'townsfolk',
        x: 7,
        y: 12,
        facing: 'up',
        spriteColor: '#22c55e',
        hairColor: '#7c2d12',
        skinColor: '#f5c6a5',
        dialog: f1,
      },
      {
        id: 't1_npc2',
        name: 'DEV',
        role: 'townsfolk',
        x: 11,
        y: 8,
        facing: 'down',
        spriteColor: '#f59e0b',
        hairColor: '#0f172a',
        skinColor: '#c68642',
        dialog: f2,
      },
    ],
    palette: meta.palette,
    musicHint: 'town',
  };
}

function buildGenericTown(meta: TownMeta): VectormonMapDef {
  const w = 20;
  const h = 16;
  const g = fillGrid(w, h, 'grass');
  const treeTile: VectormonTile =
    meta.index === 3 || meta.index === 5 ? 'pine' : meta.index === 4 || meta.index === 9 ? 'rock' : 'tree';

  setRect(g, 0, 0, w, 1, treeTile);
  setRect(g, 0, h - 1, w, 1, treeTile);
  setRect(g, 0, 0, 1, h, treeTile);
  setRect(g, w - 1, 0, 1, h, treeTile);

  // West exit
  g[7][0] = 'path';
  g[8][0] = 'path';
  // East exit (except Town 10)
  if (meta.index < 10) {
    g[7][w - 1] = 'path';
    g[8][w - 1] = 'path';
  }

  // Main east-west highway
  setRect(g, 1, 7, meta.index < 10 ? 18 : 16, 2, 'path');

  // Default V-Center & Gym positions (door is at x+2, y+2 -> step out at y+3)
  let cX = 2;
  let cY = 2;
  let gX = 12;
  let gY = 2;
  let itemSpot: { x: number; y: number; itemId: 'vector_ball' | 'ultra_ball' | 'potion' | 'super_potion' | 'revive'; qty: number } = {
    x: 17,
    y: 13,
    itemId: 'potion',
    qty: 1,
  };

  // Unique architectural layout per town!
  switch (meta.index) {
    case 2: // Neon Harbor: southern harbor bay + wooden pier bridge
      setRect(g, 1, 12, 18, 3, 'water');
      setRect(g, 9, 8, 2, 5, 'bridge');
      setRect(g, 4, 5, 1, 2, 'path');
      setRect(g, 14, 5, 1, 2, 'path');
      g[6][7] = 'lamp';
      g[6][12] = 'lamp';
      g[11][15] = 'lamp';
      g[11][4] = 'lamp';
      setRect(g, 15, 9, 3, 2, 'sand');
      setRect(g, 2, 9, 4, 2, 'sand');
      itemSpot = { x: 16, y: 10, itemId: 'potion', qty: 1 };
      break;
    case 3: // Timber Ridge: pine glade with upper-left ridge rock & winding grass
      setRect(g, 8, 2, 3, 3, 'pine');
      setRect(g, 9, 10, 3, 3, 'tall_grass');
      setRect(g, 13, 11, 4, 2, 'water');
      setRect(g, 4, 5, 1, 2, 'path');
      setRect(g, 14, 5, 1, 2, 'path');
      setRect(g, 2, 10, 5, 1, 'fence');
      g[10][4] = 'path';
      drawBuilding(g, 2, 11, 5, 'roof_house', 2);
      setRect(g, 13, 9, 2, 1, 'flowers');
      itemSpot = { x: 17, y: 2, itemId: 'vector_ball', qty: 2 };
      break;
    case 4: // Amber Mesa: sandstone canyon walls + oasis pond + lower Gym
      gY = 10;
      setRect(g, 1, 1, 18, 1, 'rock');
      setRect(g, 11, 2, 6, 4, 'sand');
      setRect(g, 12, 3, 4, 2, 'water');
      setRect(g, 4, 5, 1, 2, 'path');
      setRect(g, 14, 8, 1, 2, 'path');
      setRect(g, 2, 10, 5, 3, 'sand');
      drawBuilding(g, 2, 10, 5, 'roof_house', 2);
      g[6][8] = 'rock';
      g[9][8] = 'rock';
      itemSpot = { x: 17, y: 3, itemId: 'super_potion', qty: 1 };
      break;
    case 5: // Frostveil Village: twin frozen lakes + bridge
      setRect(g, 2, 10, 5, 4, 'water');
      setRect(g, 12, 10, 5, 4, 'water');
      setRect(g, 8, 8, 3, 5, 'bridge');
      setRect(g, 4, 5, 1, 2, 'path');
      setRect(g, 14, 5, 1, 2, 'path');
      setRect(g, 8, 2, 3, 2, 'snow');
      g[5][9] = 'lamp';
      g[13][9] = 'lamp';
      setRect(g, 13, 5, 1, 2, 'snow');
      itemSpot = { x: 17, y: 12, itemId: 'ultra_ball', qty: 1 };
      break;
    case 6: // Sunken Citadel: moat + central stone bridge + twin statues
      setRect(g, 8, 1, 3, 14, 'water');
      setRect(g, 8, 7, 3, 2, 'bridge');
      setRect(g, 4, 5, 1, 2, 'path');
      setRect(g, 14, 5, 1, 2, 'path');
      g[6][7] = 'statue';
      g[6][11] = 'statue';
      g[9][7] = 'lamp';
      g[9][11] = 'lamp';
      drawBuilding(g, 2, 10, 5, 'roof_house', 2);
      setRect(g, 13, 10, 4, 3, 'tall_grass');
      itemSpot = { x: 17, y: 2, itemId: 'revive', qty: 1 };
      break;
    case 7: // Starforge City: stone foundry avenues + cooling canals
      setRect(g, 1, 1, 18, 14, 'stone');
      setRect(g, 0, 0, w, 1, 'wall');
      setRect(g, 0, h - 1, w, 1, 'wall');
      setRect(g, 0, 0, 1, h, 'wall');
      setRect(g, w - 1, 0, 1, h, 'wall');
      g[7][0] = 'path';
      g[8][0] = 'path';
      g[7][w - 1] = 'path';
      g[8][w - 1] = 'path';
      setRect(g, 1, 7, 18, 2, 'path');
      setRect(g, 4, 5, 1, 2, 'path');
      setRect(g, 14, 5, 1, 2, 'path');
      setRect(g, 8, 10, 3, 4, 'water');
      setRect(g, 13, 10, 4, 3, 'lava');
      g[6][7] = 'lamp';
      g[6][11] = 'lamp';
      drawBuilding(g, 2, 10, 5, 'roof_house', 2);
      itemSpot = { x: 17, y: 14, itemId: 'ultra_ball', qty: 1 };
      break;
    case 8: // Crimson Grove: shrine pond + blossom avenue + lanterns
      setRect(g, 7, 10, 5, 4, 'water');
      setRect(g, 9, 8, 1, 3, 'bridge');
      setRect(g, 4, 5, 1, 2, 'path');
      setRect(g, 14, 5, 1, 2, 'path');
      setRect(g, 2, 10, 4, 2, 'flowers');
      setRect(g, 13, 10, 5, 2, 'flowers');
      setRect(g, 13, 13, 4, 2, 'tall_grass');
      g[6][7] = 'lamp';
      g[6][12] = 'lamp';
      g[9][6] = 'lamp';
      g[9][12] = 'lamp';
      itemSpot = { x: 2, y: 13, itemId: 'super_potion', qty: 1 };
      break;
    case 9: // Obsidian Spire: lava rivers + basalt bridge
      setRect(g, 1, 1, 18, 14, 'stone');
      setRect(g, 0, 0, w, 1, 'rock');
      setRect(g, 0, h - 1, w, 1, 'rock');
      setRect(g, 0, 0, 1, h, 'rock');
      setRect(g, w - 1, 0, 1, h, 'rock');
      g[7][0] = 'path';
      g[8][0] = 'path';
      g[7][w - 1] = 'path';
      g[8][w - 1] = 'path';
      setRect(g, 1, 7, 18, 2, 'path');
      setRect(g, 8, 1, 3, 14, 'lava');
      setRect(g, 8, 7, 3, 2, 'bridge');
      setRect(g, 4, 5, 1, 2, 'path');
      setRect(g, 14, 5, 1, 2, 'path');
      setRect(g, 2, 10, 5, 3, 'lava');
      setRect(g, 13, 10, 4, 3, 'lava');
      g[6][7] = 'lamp';
      g[6][11] = 'lamp';
      itemSpot = { x: 17, y: 2, itemId: 'revive', qty: 1 };
      break;
    case 10: // Apex Sanctum: golden summit avenue with twin sapphire pools & statues
      setRect(g, 1, 1, 18, 14, 'stone');
      setRect(g, 1, 7, 16, 2, 'path');
      setRect(g, 4, 5, 1, 2, 'path');
      setRect(g, 14, 5, 1, 2, 'path');
      setRect(g, 2, 10, 5, 3, 'water');
      setRect(g, 12, 10, 5, 3, 'water');
      setRect(g, 8, 9, 3, 5, 'flowers');
      g[6][7] = 'statue';
      g[6][11] = 'statue';
      g[9][7] = 'statue';
      g[9][11] = 'statue';
      g[6][1] = 'lamp';
      g[9][1] = 'lamp';
      itemSpot = { x: 9, y: 14, itemId: 'ultra_ball', qty: 2 };
      break;
    default:
      break;
  }

  // Place V-Center and Gym last so doors are never overwritten
  drawBuilding(g, cX, cY, 5, 'roof_center', 2);
  drawBuilding(g, gX, gY, 5, 'roof_gym', 2);
  g[6][9] = 'sign';
  // Ensure clear tile directly in front of doors
  g[cY + 3][cX + 2] = 'path';
  g[gY === 10 ? gY - 1 : gY + 3][gX + 2] = 'path';
  if (gY === 10) {
    // Keep Gym door on south wall accessible by clearing y=13 and wrapping around x=11
    setRect(g, gX, gY + 3, 5, 1, 'path');
    setRect(g, 11, 8, 1, 6, 'path');
  }

  const [f1, f2] = TOWN_FLAVOR_LINES[meta.index] ?? [['Safe travels!'], ['Good luck at the Gym!']];
  const warps: MapWarp[] = [
    { x: cX + 2, y: cY + 2, toMap: `center_${meta.index}`, toX: 5, toY: 6, facing: 'up' },
    { x: gX + 2, y: gY + 2, toMap: `gym_${meta.index}`, toX: 5, toY: 8, facing: 'up' },
    { x: 0, y: 7, toMap: `route_${meta.index - 1}`, toX: 18, toY: 7, facing: 'left' },
    { x: 0, y: 8, toMap: `route_${meta.index - 1}`, toX: 18, toY: 8, facing: 'left' },
  ];
  if (meta.index < 10) {
    warps.push(
      { x: w - 1, y: 7, toMap: `route_${meta.index}`, toX: 1, toY: 7, facing: 'right' },
      { x: w - 1, y: 8, toMap: `route_${meta.index}`, toX: 1, toY: 8, facing: 'right' },
    );
  }

  // Ensure item pickup tile is walkable
  if (isSolidTile(g[itemSpot.y][itemSpot.x])) {
    g[itemSpot.y][itemSpot.x] = 'grass';
  }

  const npcs: MapNpc[] = [
    {
      id: `t${meta.index}_sign`,
      name: 'Town Sign',
      role: 'sign_npc',
      x: 9,
      y: 6,
      facing: 'down',
      spriteColor: '#cbd5e1',
      dialog: [
        `${meta.name.toUpperCase()} — ${meta.tagline}`,
        `GYM ${meta.index}: Leader ${meta.leaderName} (${meta.badgeName})`,
      ],
    },
    {
      id: `t${meta.index}_npc1`,
      name: 'CITIZEN',
      role: 'townsfolk',
      x: 6,
      y: 9,
      facing: 'up',
      spriteColor: meta.palette.roofAccent,
      hairColor: '#1e293b',
      skinColor: '#e8be9e',
      dialog: f1,
    },
    {
      id: `t${meta.index}_npc2`,
      name: 'GUIDE',
      role: 'townsfolk',
      x: 11,
      y: 6,
      facing: 'down',
      spriteColor: meta.badgeColor,
      hairColor: '#451a03',
      skinColor: '#c68642',
      dialog: f2,
    },
    {
      id: `item_town_${meta.index}`,
      name: 'Item Ball',
      role: 'item_ball',
      x: itemSpot.x,
      y: itemSpot.y,
      facing: 'down',
      spriteColor: itemSpot.itemId === 'ultra_ball' ? '#facc15' : '#ef4444',
      itemReward: { itemId: itemSpot.itemId, qty: itemSpot.qty },
      dialog: [],
    },
  ];

  return {
    id: meta.mapId,
    name: meta.name,
    subtitle: meta.tagline,
    kind: 'town',
    townIndex: meta.index,
    width: w,
    height: h,
    tiles: g,
    warps,
    npcs,
    palette: meta.palette,
    wildPool: getTownWildPool(meta.index),
    wildMinLv: Math.max(3, (meta.index - 1) * 5 + 2),
    wildMaxLv: Math.max(6, (meta.index - 1) * 5 + 6),
    encounterRate: 0.14,
    musicHint: 'town',
  };
}

function buildRoute(index: number): VectormonMapDef {
  const fromTown = VECTORMON_TOWNS[index - 1];
  const toTown = VECTORMON_TOWNS[index];
  const w = 20;
  const h = 14;
  const g = fillGrid(w, h, index === 4 ? 'sand' : index === 5 ? 'snow' : 'grass');
  const treeTile: VectormonTile =
    index === 2 || index === 5 ? 'pine' : index === 3 || index === 9 ? 'rock' : 'tree';

  setRect(g, 0, 0, w, 1, treeTile);
  setRect(g, 0, h - 1, w, 1, treeTile);
  setRect(g, 0, 0, 1, h, treeTile);
  setRect(g, w - 1, 0, 1, h, treeTile);

  // Side gates
  g[7][0] = 'path';
  g[8][0] = 'path';
  g[7][w - 1] = 'path';
  g[8][w - 1] = 'path';

  // Winding path
  setRect(g, 1, 7, 18, 2, 'path');
  setRect(g, 4, 4, 2, 4, 'path');
  setRect(g, 13, 8, 2, 4, 'path');

  // Rich tall grass zones!
  setRect(g, 2, 2, 5, 4, 'tall_grass');
  setRect(g, 10, 2, 7, 4, 'tall_grass');
  setRect(g, 2, 9, 8, 3, 'tall_grass');
  setRect(g, 14, 9, 4, 3, 'tall_grass');

  // Scenic river / magma stream with wooden bridge crossing the highway!
  const streamTile: VectormonTile = index >= 8 ? 'lava' : 'water';
  setRect(g, 8, 1, 2, 12, streamTile);
  setRect(g, 8, 7, 2, 2, 'bridge');

  // Classic Red/Blue one-way hoppable ledge! (Hop southward over cliff!)
  setRect(g, 2, 6, 3, 1, 'ledge');
  g[6][4] = 'sign';
  // Keep vertical bypass open at x=5..6
  g[6][5] = 'path';
  g[6][6] = 'path';

  // Second scenic ledge on eastern side
  setRect(g, 15, 6, 3, 1, 'ledge');
  g[9][11] = 'flowers';
  g[10][11] = 'flowers';
  if (index >= 7) {
    g[6][10] = 'lamp';
    g[9][10] = 'lamp';
  }

  const miniBosses = getTownMiniBosses(index);
  const minLv = Math.max(3, (index - 1) * 5 + 3);
  const maxLv = Math.max(6, (index - 1) * 5 + 7);
  const trainerLv = Math.min(58, minLv + 2);

  const rewardList: Array<{ itemId: 'vector_ball' | 'ultra_ball' | 'potion' | 'super_potion' | 'revive'; qty: number }> = [
    { itemId: 'vector_ball', qty: 3 },
    { itemId: 'potion', qty: 2 },
    { itemId: 'super_potion', qty: 1 },
    { itemId: 'ultra_ball', qty: 1 },
    { itemId: 'revive', qty: 1 },
    { itemId: 'super_potion', qty: 2 },
    { itemId: 'ultra_ball', qty: 2 },
    { itemId: 'revive', qty: 1 },
    { itemId: 'ultra_ball', qty: 2 },
  ];
  const reward = rewardList[(index - 1) % rewardList.length];

  const npcs: MapNpc[] = [
    {
      id: `r${index}_sign`,
      name: 'Route Sign',
      role: 'sign_npc',
      x: 4,
      y: 6,
      facing: 'down',
      spriteColor: '#cbd5e1',
      dialog: [
        `ROUTE ${index} · Wild Bosses Lv.${minLv}–${maxLv}`,
        `West: ${fromTown.name} · East: ${toTown.name}`,
      ],
    },
    {
      id: `r${index}_trainer`,
      name: `ACE R-${index}`,
      role: 'trainer',
      x: 11,
      y: 7,
      facing: 'down',
      sightRange: 2,
      spriteColor: toTown.badgeColor,
      hairColor: '#0f172a',
      skinColor: '#e8be9e',
      accentHex: toTown.badgeColor,
      trainerTeam: [
        { speciesId: miniBosses[0], level: trainerLv },
        { speciesId: miniBosses[1], level: Math.min(60, trainerLv + 1) },
      ],
      prizeMoney: 260 + index * 120,
      dialog: [
        `Hold it! Eyes met on Route ${index}!`,
        'Let’s see if your boss team can break through mine!',
      ],
      defeatedDialog: [
        `Whoa, tough battle! ${toTown.name} is just ahead to the east.`,
      ],
    },
    {
      id: `item_route_${index}`,
      name: 'Item Ball',
      role: 'item_ball',
      x: 16,
      y: 2,
      facing: 'down',
      spriteColor: reward.itemId === 'ultra_ball' ? '#facc15' : '#ef4444',
      itemReward: reward,
      dialog: [],
    },
  ];

  // Add second trainer on routes 2..9 for authentic Red/Blue route pacing
  if (index >= 2) {
    npcs.push({
      id: `r${index}_trainer_b`,
      name: `RANGER ${index}`,
      role: 'trainer',
      x: 6,
      y: 10,
      facing: 'up',
      sightRange: 2,
      spriteColor: fromTown.palette.roofAccent,
      hairColor: '#3b0764',
      skinColor: '#c68642',
      accentHex: fromTown.palette.roofAccent,
      trainerTeam: [
        { speciesId: miniBosses[1], level: Math.max(4, trainerLv - 1) },
      ],
      prizeMoney: 190 + index * 95,
      dialog: [
        `Searching for rare bosses on Route ${index}!`,
        'Draw your Vector Ball and battle me!',
      ],
      defeatedDialog: [
        'Check the northeast grass beyond the bridge for a free Item Ball!',
      ],
    });
  }

  return {
    id: `route_${index}`,
    name: `Route ${index}`,
    subtitle: `${fromTown.palette.label} → ${toTown.palette.label}`,
    kind: 'route',
    townIndex: index,
    width: w,
    height: h,
    tiles: g,
    warps: [
      { x: 0, y: 7, toMap: fromTown.mapId, toX: 18, toY: 7, facing: 'left' },
      { x: 0, y: 8, toMap: fromTown.mapId, toX: 18, toY: 8, facing: 'left' },
      { x: w - 1, y: 7, toMap: toTown.mapId, toX: 1, toY: 7, facing: 'right' },
      { x: w - 1, y: 8, toMap: toTown.mapId, toX: 1, toY: 8, facing: 'right' },
    ],
    npcs,
    palette: fromTown.palette,
    wildPool: getTownWildPool(index),
    wildMinLv: minLv,
    wildMaxLv: maxLv,
    encounterRate: 0.18,
    musicHint: 'route',
  };
}

function buildCenter(meta: TownMeta): VectormonMapDef {
  const w = 11;
  const h = 8;
  const g = fillGrid(w, h, 'floor_center');
  setRect(g, 0, 0, w, 1, 'wall');
  setRect(g, 0, 0, 1, h, 'wall');
  setRect(g, w - 1, 0, 1, h, 'wall');
  setRect(g, 0, h - 1, w, 1, 'wall');
  g[h - 1][5] = 'rug';
  setRect(g, 3, 2, 5, 1, 'counter');
  g[1][6] = 'heal_pad';
  g[1][1] = 'pc';
  g[5][2] = 'rug';
  g[5][8] = 'rug';

  const exitX = 4;
  const exitY = meta.index === 1 ? 12 : 5;

  return {
    id: `center_${meta.index}`,
    name: `${meta.palette.label} V-Center`,
    subtitle: 'Healing & Vector Mart',
    kind: 'center',
    townIndex: meta.index,
    width: w,
    height: h,
    tiles: g,
    warps: [{ x: 5, y: 7, toMap: meta.mapId, toX: exitX, toY: exitY, facing: 'down' }],
    npcs: [
      {
        id: `nurse_${meta.index}`,
        name: 'NURSE JOY',
        role: 'nurse',
        x: 5,
        y: 1,
        facing: 'down',
        spriteColor: '#f472b6',
        hairColor: '#ec4899',
        skinColor: '#fce4d6',
        dialog: [
          'Welcome to the Vectormon-Center!',
          'We’ll restore your entire party to full HP & PP right away!',
        ],
      },
      {
        id: `mart_${meta.index}`,
        name: 'MART CLERK',
        role: 'mart',
        x: 2,
        y: 3,
        facing: 'right',
        spriteColor: '#38bdf8',
        hairColor: '#1e293b',
        skinColor: '#f1c27d',
        dialog: [
          'Welcome to the Vector Mart! Stock up on Balls & Potions!',
        ],
      },
    ],
    palette: { ...meta.palette, roofAccent: '#ef4444' },
    musicHint: 'center',
  };
}

function buildGym(meta: TownMeta): VectormonMapDef {
  const w = 11;
  const h = 10;
  const g = fillGrid(w, h, 'floor_gym');
  setRect(g, 0, 0, w, 1, 'wall');
  setRect(g, 0, 0, 1, h, 'wall');
  setRect(g, w - 1, 0, 1, h, 'wall');
  setRect(g, 0, h - 1, w, 1, 'wall');
  g[h - 1][5] = 'rug';
  setRect(g, 5, 3, 1, 6, 'rug');
  g[7][3] = 'statue';
  g[7][7] = 'statue';
  g[4][2] = 'lamp';
  g[4][8] = 'lamp';

  // Unique elemental gym arena decor!
  if (meta.index === 2 || meta.index === 5) {
    setRect(g, 1, 2, 2, 3, 'water');
    setRect(g, 8, 2, 2, 3, 'water');
  } else if (meta.index === 4 || meta.index === 9) {
    setRect(g, 1, 2, 2, 3, 'lava');
    setRect(g, 8, 2, 2, 3, 'lava');
  } else if (meta.index === 3 || meta.index === 8) {
    g[2][2] = 'flowers';
    g[2][8] = 'flowers';
    g[5][2] = 'statue';
    g[5][8] = 'statue';
  } else if (meta.index === 6 || meta.index === 7 || meta.index === 10) {
    g[2][3] = 'statue';
    g[2][7] = 'statue';
    g[6][2] = 'lamp';
    g[6][8] = 'lamp';
  }

  const miniBosses = getTownMiniBosses(meta.index);
  const exitX = 14;
  const exitY = meta.index === 1 ? 12 : meta.index === 4 ? 13 : 5;
  const trainerLv = Math.max(5, meta.gymLevel - 2);

  const npcs: MapNpc[] = [
    {
      id: `gym_guide_${meta.index}`,
      name: 'GYM GUIDE',
      role: 'townsfolk',
      x: 3,
      y: 8,
      facing: 'right',
      spriteColor: '#38bdf8',
      hairColor: '#0f172a',
      skinColor: '#f1c27d',
      dialog: [
        `Yo! Champ in the making!`,
        `Leader ${meta.leaderName} specializes in ${meta.specialty} Vectormon!`,
      ],
    },
    {
      id: `gym_trainer_${meta.index}`,
      name: `DISCIPLE ${meta.index}`,
      role: 'trainer',
      x: 5,
      y: 5,
      facing: 'down',
      sightRange: 2,
      spriteColor: meta.palette.gymColor,
      hairColor: '#0f172a',
      skinColor: '#e8be9e',
      accentHex: meta.badgeColor,
      trainerTeam: [{ speciesId: miniBosses[0], level: trainerLv }],
      prizeMoney: 300 + meta.index * 150,
      dialog: [
        `This is ${meta.name} Gym! Defeat me before facing ${meta.leaderName}!`,
      ],
      defeatedDialog: [
        `Strong moves! ${meta.leaderName} is waiting right up ahead.`,
      ],
    },
    {
      id: `gym_leader_${meta.index}`,
      name: meta.leaderName,
      role: 'gym_leader',
      x: 5,
      y: 2,
      facing: 'down',
      sightRange: 2,
      spriteColor: meta.badgeColor,
      hairColor: '#1e293b',
      skinColor: '#e8be9e',
      accentHex: meta.badgeColor,
      badgeId: meta.badgeId,
      badgeName: meta.badgeName,
      badgeColor: meta.badgeColor,
      trainerTeam:
        meta.index === 10
          ? [
              { speciesId: miniBosses[0], level: meta.gymLevel - 4 },
              { speciesId: miniBosses[1], level: meta.gymLevel - 2 },
              { speciesId: meta.leaderBossId, level: meta.gymLevel },
            ]
          : [
              { speciesId: miniBosses[1], level: Math.max(6, meta.gymLevel - 2) },
              { speciesId: meta.leaderBossId, level: meta.gymLevel },
            ],
      prizeMoney: 800 + meta.index * 350,
      dialog: [
        `Welcome, challenger! I am ${meta.leaderName}, ${meta.leaderTitle}.`,
        `Defeat my team and the ${meta.badgeName} is yours!`,
      ],
      defeatedDialog: [
        `Incredible battle! Wear the ${meta.badgeName} with pride!`,
        meta.index < 10
          ? `Head east along Route ${meta.index} toward the next town!`
          : 'You conquered all 10 Gyms! You are the true Vectormon Champion!',
      ],
    },
  ];

  // Add second Gym Disciple on late Gyms 5..10
  if (meta.index >= 5) {
    npcs.push({
      id: `gym_trainer_b_${meta.index}`,
      name: `ELITE ${meta.index}`,
      role: 'trainer',
      x: 3,
      y: 4,
      facing: 'right',
      sightRange: 2,
      spriteColor: meta.badgeColor,
      hairColor: '#312e81',
      skinColor: '#e8be9e',
      accentHex: meta.badgeColor,
      trainerTeam: [{ speciesId: miniBosses[1], level: Math.max(6, trainerLv - 1) }],
      prizeMoney: 360 + meta.index * 140,
      dialog: [`Only true trainers earn the ${meta.badgeName}!`],
      defeatedDialog: [`You have earned your shot at ${meta.leaderName}.`],
    });
  }

  return {
    id: `gym_${meta.index}`,
    name: `${meta.palette.label} Gym`,
    subtitle: `${meta.badgeName} · ${meta.specialty}`,
    kind: 'gym',
    townIndex: meta.index,
    width: w,
    height: h,
    tiles: g,
    warps: [{ x: 5, y: 9, toMap: meta.mapId, toX: exitX, toY: exitY, facing: 'down' }],
    npcs,
    palette: meta.palette,
    musicHint: 'gym',
  };
}

function buildAllMaps(): Record<string, VectormonMapDef> {
  const maps: Record<string, VectormonMapDef> = {
    bedroom: buildBedroom(),
    home_downstairs: buildHomeDownstairs(),
    prof_lab: buildProfLab(),
  };

  for (const town of VECTORMON_TOWNS) {
    maps[town.mapId] = town.index === 1 ? buildTown1(town) : buildGenericTown(town);
    maps[`center_${town.index}`] = buildCenter(town);
    maps[`gym_${town.index}`] = buildGym(town);
    if (town.index < 10) {
      maps[`route_${town.index}`] = buildRoute(town.index);
    }
  }

  return maps;
}

export const VECTORMON_MAPS: Record<string, VectormonMapDef> = buildAllMaps();
export const ALL_MAP_IDS = Object.keys(VECTORMON_MAPS);
