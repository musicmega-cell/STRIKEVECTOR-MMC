import { BOSS_CATALOG, getBossAvatarShoutLines, type BossCatalogEntry } from './bossCatalog';
import type {
  TownMeta,
  VectormonElement,
  VectormonItemDef,
  VectormonMove,
  VectormonSpecies,
  WorldMapNode,
} from './vectormonTypes';

export const VECTORMON_ITEMS: Record<VectormonItemDef['id'], VectormonItemDef> = {
  vector_ball: {
    id: 'vector_ball',
    name: 'Vector Ball',
    shortName: 'V-Ball',
    price: 200,
    description: 'Captures weakened wild Vectormon.',
    category: 'ball',
    minBadges: 0,
  },
  ultra_ball: {
    id: 'ultra_ball',
    name: 'Ultra V-Ball',
    shortName: 'Ultra',
    price: 600,
    description: 'High-rate capture sphere (2x).',
    category: 'ball',
    minBadges: 2,
  },
  potion: {
    id: 'potion',
    name: 'Potion',
    shortName: 'Potion',
    price: 300,
    description: 'Restores 35 HP to one Vectormon.',
    category: 'heal',
    minBadges: 0,
  },
  super_potion: {
    id: 'super_potion',
    name: 'Super Potion',
    shortName: 'S.Pot',
    price: 700,
    description: 'Restores 85 HP to one Vectormon.',
    category: 'heal',
    minBadges: 1,
  },
  revive: {
    id: 'revive',
    name: 'Revive',
    shortName: 'Revive',
    price: 1000,
    description: 'Revives a fainted ally at 50% HP.',
    category: 'heal',
    minBadges: 2,
  },
};

export const VECTORMON_MOVES: Record<string, VectormonMove> = {
  // Universal / Strike
  vector_jab: { id: 'vector_jab', name: 'Vector Jab', type: 'STRIKE', power: 40, accuracy: 100, maxPp: 30 },
  combo_slam: { id: 'combo_slam', name: 'Combo Slam', type: 'STRIKE', power: 62, accuracy: 95, maxPp: 20 },
  apex_breaker: { id: 'apex_breaker', name: 'Apex Breaker', type: 'STRIKE', power: 88, accuracy: 90, maxPp: 10 },
  guard_stance: { id: 'guard_stance', name: 'Guard Stance', type: 'STEEL', power: 0, accuracy: 100, maxPp: 20, effect: 'buff_def', effectLabel: 'DEF rose!' },
  power_charge: { id: 'power_charge', name: 'Power Charge', type: 'STRIKE', power: 0, accuracy: 100, maxPp: 18, effect: 'buff_atk', effectLabel: 'ATK rose!' },
  taunt_glare: { id: 'taunt_glare', name: 'Taunt Glare', type: 'SHADOW', power: 0, accuracy: 95, maxPp: 20, effect: 'debuff_def', effectLabel: 'Foe DEF fell!' },
  meditate_heal: { id: 'meditate_heal', name: 'Recover Pulse', type: 'SPIRIT', power: 0, accuracy: 100, maxPp: 10, effect: 'heal', effectLabel: 'Recovered HP!' },
  toxic_spores: { id: 'toxic_spores', name: 'Hex Poison', type: 'SHADOW', power: 0, accuracy: 88, maxPp: 15, effect: 'status_psn', effectLabel: 'was poisoned!' },
  scorch_spark: { id: 'scorch_spark', name: 'Ember Sear', type: 'BLAZE', power: 0, accuracy: 85, maxPp: 15, effect: 'status_brn', effectLabel: 'was burned!' },
  static_glare: { id: 'static_glare', name: 'Volt Wave', type: 'VOLT', power: 0, accuracy: 90, maxPp: 15, effect: 'status_prz', effectLabel: 'is paralyzed!' },

  // Blaze
  ember_dash: { id: 'ember_dash', name: 'Ember Dash', type: 'BLAZE', power: 44, accuracy: 100, maxPp: 25 },
  flame_burst: { id: 'flame_burst', name: 'Flame Burst', type: 'BLAZE', power: 66, accuracy: 95, maxPp: 15 },
  sun_inferno: { id: 'sun_inferno', name: 'Sun Inferno', type: 'BLAZE', power: 92, accuracy: 88, maxPp: 8 },

  // Volt
  spark_snap: { id: 'spark_snap', name: 'Spark Snap', type: 'VOLT', power: 44, accuracy: 100, maxPp: 25 },
  arc_bolt: { id: 'arc_bolt', name: 'Arc Bolt', type: 'VOLT', power: 68, accuracy: 94, maxPp: 15 },
  storm_overdrive: { id: 'storm_overdrive', name: 'Storm Surge', type: 'VOLT', power: 92, accuracy: 88, maxPp: 8 },

  // Frost
  frost_shard: { id: 'frost_shard', name: 'Frost Shard', type: 'FROST', power: 44, accuracy: 100, maxPp: 25 },
  glacier_wave: { id: 'glacier_wave', name: 'Glacier Wave', type: 'FROST', power: 66, accuracy: 95, maxPp: 15 },
  zero_blizzard: { id: 'zero_blizzard', name: 'Zero Blizzard', type: 'FROST', power: 90, accuracy: 88, maxPp: 8 },

  // Cyber
  glitch_ping: { id: 'glitch_ping', name: 'Glitch Ping', type: 'CYBER', power: 42, accuracy: 100, maxPp: 25 },
  neon_beam: { id: 'neon_beam', name: 'Neon Beam', type: 'CYBER', power: 68, accuracy: 95, maxPp: 15 },
  data_wipe: { id: 'data_wipe', name: 'Data Wipe', type: 'CYBER', power: 90, accuracy: 88, maxPp: 8 },

  // Shadow
  shade_claw: { id: 'shade_claw', name: 'Shade Claw', type: 'SHADOW', power: 44, accuracy: 100, maxPp: 25 },
  abyss_slash: { id: 'abyss_slash', name: 'Abyss Slash', type: 'SHADOW', power: 68, accuracy: 94, maxPp: 15 },
  eclipse_rend: { id: 'eclipse_rend', name: 'Eclipse Rend', type: 'SHADOW', power: 92, accuracy: 88, maxPp: 8 },

  // Steel
  iron_bash: { id: 'iron_bash', name: 'Iron Bash', type: 'STEEL', power: 45, accuracy: 98, maxPp: 25 },
  chrome_crash: { id: 'chrome_crash', name: 'Chrome Crash', type: 'STEEL', power: 70, accuracy: 92, maxPp: 15 },
  titan_anvil: { id: 'titan_anvil', name: 'Titan Anvil', type: 'STEEL', power: 90, accuracy: 86, maxPp: 8 },

  // Spirit
  aria_pulse: { id: 'aria_pulse', name: 'Aria Pulse', type: 'SPIRIT', power: 42, accuracy: 100, maxPp: 25 },
  soul_chord: { id: 'soul_chord', name: 'Soul Chord', type: 'SPIRIT', power: 66, accuracy: 96, maxPp: 15 },
  astral_finale: { id: 'astral_finale', name: 'Astral Finale', type: 'SPIRIT', power: 90, accuracy: 88, maxPp: 8 },

  // Wild
  vine_whip: { id: 'vine_whip', name: 'Wild Lash', type: 'WILD', power: 44, accuracy: 100, maxPp: 25 },
  fang_rush: { id: 'fang_rush', name: 'Fang Rush', type: 'WILD', power: 66, accuracy: 94, maxPp: 15 },
  primal_roar: { id: 'primal_roar', name: 'Primal Roar', type: 'WILD', power: 90, accuracy: 88, maxPp: 8 },
};

const TYPE_MOVES: Record<VectormonElement, [string, string, string]> = {
  STRIKE: ['vector_jab', 'combo_slam', 'apex_breaker'],
  BLAZE: ['ember_dash', 'flame_burst', 'sun_inferno'],
  VOLT: ['spark_snap', 'arc_bolt', 'storm_overdrive'],
  FROST: ['frost_shard', 'glacier_wave', 'zero_blizzard'],
  CYBER: ['glitch_ping', 'neon_beam', 'data_wipe'],
  SHADOW: ['shade_claw', 'abyss_slash', 'eclipse_rend'],
  STEEL: ['iron_bash', 'chrome_crash', 'titan_anvil'],
  SPIRIT: ['aria_pulse', 'soul_chord', 'astral_finale'],
  WILD: ['vine_whip', 'fang_rush', 'primal_roar'],
};

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hexFromNum(num: number): string {
  return `#${(num & 0xffffff).toString(16).padStart(6, '0')}`;
}

function inferElement(entry: BossCatalogEntry): VectormonElement {
  const hay = `${entry.id} ${entry.name} ${entry.subtitle} ${entry.sourceLabel}`.toLowerCase();
  if (/fire|flame|blaze|inferno|burn|dragon|lava|sun|pyro|trogdor|sukuna|bowser|doom|cyberdemon|muzan|demon|hell/.test(hay)) {
    return 'BLAZE';
  }
  if (/volt|thunder|lightning|spark|electric|sonic|metal_sonic|raiden|thor|kashimo|jinx/.test(hay)) {
    return 'VOLT';
  }
  if (/ice|frost|snow|freeze|winter|glacier|cold|blizzard|uraume|doma|hollow_knight/.test(hay)) {
    return 'FROST';
  }
  if (/cyber|matrix|agent|neon|mech|bot|robot|eggman|vox|hack|glitch|tech|netrunner/.test(hay)) {
    return 'CYBER';
  }
  if (/shadow|dark|abyss|void|night|hades|reaper|death|vampire|grimm|radiance|souls|lich/.test(hay)) {
    return 'SHADOW';
  }
  if (/steel|iron|armor|knight|titan|golem|shield|forge|kaido|axe|blade|samurai|mecha/.test(hay)) {
    return 'STEEL';
  }
  if (/spirit|soul|opera|music|angel|magic|witch|dream|aizen|bleach|bankai|jojo|stand|hazbin|star/.test(hay)) {
    return 'SPIRIT';
  }
  if (/wild|forest|beast|wolf|bear|bug|mantis|monster|hydra|cerberus|kong|animal|shark|slime/.test(hay)) {
    return 'WILD';
  }
  if (entry.themedUniverseId === 'cyberpunk' || entry.themedUniverseId === 'matrix') return 'CYBER';
  if (entry.themedUniverseId === 'doom' || entry.themedUniverseId === 'dragon_ball') return 'BLAZE';
  if (entry.themedUniverseId === 'sega_genesis') return 'VOLT';
  if (entry.themedUniverseId === 'hollow_knight' || entry.themedUniverseId === 'hades') return 'SHADOW';
  if (entry.themedUniverseId === 'bleach' || entry.themedUniverseId === 'hazbin_hotel') return 'SPIRIT';
  if (entry.kind === 'south_park' || entry.themedUniverseId === 'homestar') return 'WILD';
  return 'STRIKE';
}

function inferShape(entry: BossCatalogEntry, h: number): VectormonSpecies['spriteShape'] {
  const hay = `${entry.name} ${entry.subtitle}`.toLowerCase();
  if (/dragon|wing|angel|bat|moth|radiance|grimm|fly/.test(hay)) return 'winged';
  if (/cyber|mech|robot|bot|eggman|agent|sonic|matrix|vox/.test(hay)) return 'cyber';
  if (/demon|horn|devil|bowser|minotaur|beast|kaido/.test(hay)) return 'horned';
  if (/knight|armor|titan|golem|shield|guard|spartan/.test(hay)) return 'armored';
  if (/witch|mage|soul|spirit|opera|god|aizen|hades|jinx/.test(hay)) return 'mystic';
  const shapes: VectormonSpecies['spriteShape'][] = [
    'armored',
    'horned',
    'winged',
    'cyber',
    'mystic',
    'agile',
  ];
  return shapes[h % shapes.length];
}

const ALL_ELEMENTS: VectormonElement[] = [
  'STRIKE',
  'BLAZE',
  'VOLT',
  'FROST',
  'CYBER',
  'SHADOW',
  'STEEL',
  'SPIRIT',
  'WILD',
];

function buildSpecies(entry: BossCatalogEntry, index: number): VectormonSpecies {
  const h = hashStr(entry.id);
  const type = inferElement(entry);
  const secondaryCandidate = ALL_ELEMENTS[(h >>> 4) % ALL_ELEMENTS.length];
  const secondaryType = secondaryCandidate !== type && h % 3 === 0 ? secondaryCandidate : undefined;

  const primaryColor = hexFromNum(entry.primaryColor);
  const secondaryColor = hexFromNum(entry.glowColor);
  const accentHex = entry.accentHex || secondaryColor;

  const baseHp = 52 + (h % 36);
  const baseAtk = 48 + ((h >>> 5) % 42);
  const baseDef = 44 + ((h >>> 9) % 38);
  const baseSpd = 46 + ((h >>> 13) % 40);
  const catchRate = 115 + ((h >>> 3) % 90); // Generous fun classic feel (115..204)

  const [m1, m2, m3] = TYPE_MOVES[type];
  const supportOptions = [
    'power_charge',
    'guard_stance',
    'taunt_glare',
    'meditate_heal',
    'toxic_spores',
    'scorch_spark',
    'static_glare',
  ];
  const support = supportOptions[(h >>> 7) % supportOptions.length];
  const movePool = [m1, support, m2, m3];

  const shouts = getBossAvatarShoutLines(entry.id);
  const callouts = shouts.map((s) => s.text.replace(/^"|"$/g, '')).slice(0, 6);
  const quote = callouts[0] ?? `${entry.name} steps into the arena!`;

  return {
    id: entry.id,
    dexNo: index + 1,
    name: entry.name.length > 14 ? entry.name.slice(0, 14).trim() : entry.name,
    title: entry.subtitle,
    sourceLabel: entry.sourceLabel,
    type,
    secondaryType,
    primaryColor,
    secondaryColor,
    accentHex,
    baseHp,
    baseAtk,
    baseDef,
    baseSpd,
    catchRate,
    movePool,
    quote,
    callouts,
    spriteShape: inferShape(entry, h),
    bossKind: entry.kind,
  };
}

export const VECTORMON_DEX: VectormonSpecies[] = BOSS_CATALOG.map((entry, idx) =>
  buildSpecies(entry, idx),
);

export const VECTORMON_SPECIES_MAP: Record<string, VectormonSpecies> = Object.fromEntries(
  VECTORMON_DEX.map((s) => [s.id, s]),
);

function pickSpeciesOrFallback(
  preferredId: string,
  fallbackType: VectormonElement,
  fallbackIndex = 0,
): VectormonSpecies {
  return (
    VECTORMON_SPECIES_MAP[preferredId] ??
    VECTORMON_DEX.find((s) => s.type === fallbackType) ??
    VECTORMON_DEX[fallbackIndex % VECTORMON_DEX.length]
  );
}

/**
 * Prof. Mon's 3 starter Vector Balls in a classic Blaze / Volt / Frost triangle.
 */
export const STARTER_SPECIES: [VectormonSpecies, VectormonSpecies, VectormonSpecies] = [
  pickSpeciesOrFallback('nin_boss_bowser', 'BLAZE', 0),
  pickSpeciesOrFallback('sg_boss_metal_sonic', 'VOLT', 1),
  pickSpeciesOrFallback('hk_boss_hollow_knight', 'FROST', 2),
];

// Guarantee classic starter triangle typings cleanly
STARTER_SPECIES[0] = { ...STARTER_SPECIES[0], type: 'BLAZE', movePool: ['ember_dash', 'power_charge', 'flame_burst', 'sun_inferno'] };
STARTER_SPECIES[1] = { ...STARTER_SPECIES[1], type: 'VOLT', movePool: ['spark_snap', 'taunt_glare', 'arc_bolt', 'storm_overdrive'] };
STARTER_SPECIES[2] = { ...STARTER_SPECIES[2], type: 'FROST', movePool: ['frost_shard', 'guard_stance', 'glacier_wave', 'zero_blizzard'] };
VECTORMON_SPECIES_MAP[STARTER_SPECIES[0].id] = STARTER_SPECIES[0];
VECTORMON_SPECIES_MAP[STARTER_SPECIES[1].id] = STARTER_SPECIES[1];
VECTORMON_SPECIES_MAP[STARTER_SPECIES[2].id] = STARTER_SPECIES[2];

export const VECTORMON_TOWNS: TownMeta[] = [
  {
    index: 1,
    mapId: 'town_1',
    name: 'New Vector Town',
    tagline: 'Quiet hillside home of Prof. Mon’s Lab',
    badgeId: 'badge_cobalt',
    badgeName: 'Cobalt Badge',
    badgeColor: '#38bdf8',
    leaderBossId: pickSpeciesOrFallback('sg_boss_eggman', 'CYBER', 10).id,
    leaderName: 'EGGMAN',
    leaderTitle: 'Gadget Gym Leader',
    specialty: 'CYBER',
    gymLevel: 9,
    palette: {
      grass: '#4d9a4a',
      grassAlt: '#5ab055',
      tallGrass: '#287233',
      tallGrassTip: '#76cc58',
      path: '#e4cf9b',
      pathEdge: '#bfa065',
      water: '#2b82c9',
      waterSpark: '#8bd6ff',
      treeLeaf: '#2e6f31',
      treeDark: '#1b4720',
      roofAccent: '#38bdf8',
      gymColor: '#d97706',
      centerColor: '#dc2626',
      label: 'New Vector',
    },
  },
  {
    index: 2,
    mapId: 'town_2',
    name: 'Neon Harbor',
    tagline: 'Bright docks buzzing with coastal currents',
    badgeId: 'badge_surge',
    badgeName: 'Surge Badge',
    badgeColor: '#facc15',
    leaderBossId: pickSpeciesOrFallback('arc_boss_jinx_boss', 'VOLT', 11).id,
    leaderName: 'JINX',
    leaderTitle: 'Harbor Spark Leader',
    specialty: 'VOLT',
    gymLevel: 14,
    palette: {
      grass: '#429a72',
      grassAlt: '#4fb084',
      tallGrass: '#246b50',
      tallGrassTip: '#6ee7b7',
      path: '#dfd3b1',
      pathEdge: '#b7a477',
      water: '#0284c7',
      waterSpark: '#7dd3fc',
      treeLeaf: '#166534',
      treeDark: '#14532d',
      roofAccent: '#facc15',
      gymColor: '#0284c7',
      centerColor: '#e11d48',
      label: 'Neon Harbor',
    },
  },
  {
    index: 3,
    mapId: 'town_3',
    name: 'Timber Ridge',
    tagline: 'Ancient pine trails and ironwood shrines',
    badgeId: 'badge_ironwood',
    badgeName: 'Ironwood Badge',
    badgeColor: '#4ade80',
    leaderBossId: pickSpeciesOrFallback('ds_artorias', 'STRIKE', 12).id,
    leaderName: 'ARTORIAS',
    leaderTitle: 'Abyss Knight Leader',
    specialty: 'STRIKE',
    gymLevel: 19,
    palette: {
      grass: '#3f7d3a',
      grassAlt: '#4e9146',
      tallGrass: '#1f5425',
      tallGrassTip: '#7bc950',
      path: '#c4a472',
      pathEdge: '#917347',
      water: '#2563eb',
      waterSpark: '#93c5fd',
      treeLeaf: '#235927',
      treeDark: '#133818',
      roofAccent: '#4ade80',
      gymColor: '#65a30d',
      centerColor: '#dc2626',
      label: 'Timber Ridge',
    },
  },
  {
    index: 4,
    mapId: 'town_4',
    name: 'Amber Mesa',
    tagline: 'Sun-baked sandstone canyons and forge dust',
    badgeId: 'badge_ember',
    badgeName: 'Ember Badge',
    badgeColor: '#f97316',
    leaderBossId: pickSpeciesOrFallback('dm_boss_cyberdemon', 'BLAZE', 13).id,
    leaderName: 'CYBERDEMON',
    leaderTitle: 'Mesa Blaze Leader',
    specialty: 'BLAZE',
    gymLevel: 24,
    palette: {
      grass: '#c98e4b',
      grassAlt: '#d6a05c',
      tallGrass: '#a35d28',
      tallGrassTip: '#f5b041',
      path: '#e8cfa0',
      pathEdge: '#b88246',
      water: '#0ea5e9',
      waterSpark: '#bae6fd',
      treeLeaf: '#5c7c2f',
      treeDark: '#364d19',
      roofAccent: '#f97316',
      gymColor: '#ea580c',
      centerColor: '#b91c1c',
      label: 'Amber Mesa',
    },
  },
  {
    index: 5,
    mapId: 'town_5',
    name: 'Frostveil Village',
    tagline: 'Snow-capped peaks lit by aurora skies',
    badgeId: 'badge_glacier',
    badgeName: 'Glacier Badge',
    badgeColor: '#7dd3fc',
    leaderBossId: pickSpeciesOrFallback('ps_boss_thor', 'FROST', 14).id,
    leaderName: 'THOR',
    leaderTitle: 'Storm Peak Leader',
    specialty: 'FROST',
    gymLevel: 30,
    palette: {
      grass: '#cbd5e1',
      grassAlt: '#dce4ee',
      tallGrass: '#7ea2bf',
      tallGrassTip: '#f0f9ff',
      path: '#94a3b8',
      pathEdge: '#64748b',
      water: '#0369a1',
      waterSpark: '#e0f2fe',
      treeLeaf: '#3b6b7a',
      treeDark: '#1e3f4d',
      roofAccent: '#38bdf8',
      gymColor: '#0284c7',
      centerColor: '#e11d48',
      label: 'Frostveil',
    },
  },
  {
    index: 6,
    mapId: 'town_6',
    name: 'Sunken Citadel',
    tagline: 'Misty cobalt ruins echoing with spirits',
    badgeId: 'badge_phantom',
    badgeName: 'Phantom Badge',
    badgeColor: '#c084fc',
    leaderBossId: pickSpeciesOrFallback('hd_boss_hades', 'SHADOW', 15).id,
    leaderName: 'HADES',
    leaderTitle: 'Underworld Leader',
    specialty: 'SHADOW',
    gymLevel: 36,
    palette: {
      grass: '#3b4a5e',
      grassAlt: '#485970',
      tallGrass: '#283345',
      tallGrassTip: '#818cf8',
      path: '#94a3b8',
      pathEdge: '#475569',
      water: '#312e81',
      waterSpark: '#a5b4fc',
      treeLeaf: '#312e81',
      treeDark: '#1e1b4b',
      roofAccent: '#a855f7',
      gymColor: '#7c3aed',
      centerColor: '#e11d48',
      label: 'Citadel',
    },
  },
  {
    index: 7,
    mapId: 'town_7',
    name: 'Starforge City',
    tagline: 'Towering alloy smelters and dynamo rails',
    badgeId: 'badge_forge',
    badgeName: 'Forge Badge',
    badgeColor: '#cbd5e1',
    leaderBossId: pickSpeciesOrFallback('op_boss_kaido', 'STEEL', 16).id,
    leaderName: 'KAIDO',
    leaderTitle: 'Iron Beast Leader',
    specialty: 'STEEL',
    gymLevel: 42,
    palette: {
      grass: '#4b5563',
      grassAlt: '#5b6676',
      tallGrass: '#334155',
      tallGrassTip: '#f59e0b',
      path: '#9ca3af',
      pathEdge: '#6b7280',
      water: '#0f766e',
      waterSpark: '#5eead4',
      treeLeaf: '#374151',
      treeDark: '#1f2937',
      roofAccent: '#f59e0b',
      gymColor: '#475569',
      centerColor: '#dc2626',
      label: 'Starforge',
    },
  },
  {
    index: 8,
    mapId: 'town_8',
    name: 'Crimson Grove',
    tagline: 'Scarlet maple shrines beneath lantern mist',
    badgeId: 'badge_lotus',
    badgeName: 'Lotus Badge',
    badgeColor: '#fb7185',
    leaderBossId: pickSpeciesOrFallback('kny_boss_muzan', 'SHADOW', 17).id,
    leaderName: 'MUZAN',
    leaderTitle: 'Crimson Moon Leader',
    specialty: 'SPIRIT',
    gymLevel: 48,
    palette: {
      grass: '#6f8f45',
      grassAlt: '#82a354',
      tallGrass: '#9f2a3e',
      tallGrassTip: '#fda4af',
      path: '#e7d5b5',
      pathEdge: '#a67b5b',
      water: '#1d4ed8',
      waterSpark: '#bfdbfe',
      treeLeaf: '#b91c1c',
      treeDark: '#7f1d1d',
      roofAccent: '#fb7185',
      gymColor: '#be123c',
      centerColor: '#e11d48',
      label: 'Crimson',
    },
  },
  {
    index: 9,
    mapId: 'town_9',
    name: 'Obsidian Spire',
    tagline: 'Volcanic basalt cliffs over glowing magma',
    badgeId: 'badge_eclipse',
    badgeName: 'Eclipse Badge',
    badgeColor: '#ef4444',
    leaderBossId: pickSpeciesOrFallback('jjk_boss_sukuna', 'BLAZE', 18).id,
    leaderName: 'SUKUNA',
    leaderTitle: 'Shrine Master Leader',
    specialty: 'BLAZE',
    gymLevel: 54,
    palette: {
      grass: '#3b3339',
      grassAlt: '#4a3f46',
      tallGrass: '#6b1f27',
      tallGrassTip: '#fb923c',
      path: '#6b6268',
      pathEdge: '#443c42',
      water: '#dc2626',
      waterSpark: '#fde047',
      treeLeaf: '#581c1c',
      treeDark: '#310f0f',
      roofAccent: '#ef4444',
      gymColor: '#991b1b',
      centerColor: '#e11d48',
      label: 'Obsidian',
    },
  },
  {
    index: 10,
    mapId: 'town_10',
    name: 'Apex Sanctum',
    tagline: 'Golden summit of the Vector League Champion',
    badgeId: 'badge_crown',
    badgeName: 'Crown Badge',
    badgeColor: '#fde047',
    leaderBossId: pickSpeciesOrFallback('bl_boss_aizen', 'SPIRIT', 19).id,
    leaderName: 'AIZEN',
    leaderTitle: 'League Champion',
    specialty: 'SPIRIT',
    gymLevel: 60,
    palette: {
      grass: '#31546b',
      grassAlt: '#3b6480',
      tallGrass: '#1f3b4d',
      tallGrassTip: '#fde047',
      path: '#e5d5a7',
      pathEdge: '#a89252',
      water: '#0ea5e9',
      waterSpark: '#fef08a',
      treeLeaf: '#1d4ed8',
      treeDark: '#1e3a8a',
      roofAccent: '#fde047',
      gymColor: '#ca8a04',
      centerColor: '#dc2626',
      label: 'Apex',
    },
  },
];

export function getTownWildPool(townIndex: number): string[] {
  // Deterministically partition all 323 bosses across routes 1..9 & town outskirts
  const poolSize = 26;
  const start = ((townIndex - 1) * 32) % VECTORMON_DEX.length;
  const out: string[] = [];
  for (let i = 0; i < poolSize; i += 1) {
    out.push(VECTORMON_DEX[(start + i) % VECTORMON_DEX.length].id);
  }
  return out;
}

export function getTownMiniBosses(townIndex: number): string[] {
  const base = ((townIndex - 1) * 29 + 11) % VECTORMON_DEX.length;
  return [
    VECTORMON_DEX[base].id,
    VECTORMON_DEX[(base + 7) % VECTORMON_DEX.length].id,
  ];
}

/**
 * Handcrafted Kanto-inspired geographic map layout inside the 320x288 LCD screen.
 * Includes all 10 Towns AND all 9 Wild Routes connected sequentially along a scenic continent.
 */
export const WORLD_MAP_NODES: WorldMapNode[] = [
  { mapId: 'town_1', kind: 'town', label: 'New Vector Town', shortLabel: 'T1', subtitle: 'Home · Prof. Mon Lab · Gym 1', townIndex: 1, x: 46, y: 184, color: '#38bdf8', neighbors: ['route_1'] },
  { mapId: 'route_1', kind: 'route', label: 'Route 1 · Coastal Trail', shortLabel: 'R1', subtitle: 'Wild Bosses Lv.3–7 · One-way Ledges', townIndex: 1, x: 82, y: 184, color: '#76cc58', neighbors: ['town_1', 'town_2'] },
  { mapId: 'town_2', kind: 'town', label: 'Neon Harbor', shortLabel: 'T2', subtitle: 'Docks · Gym 2 (Jinx)', townIndex: 2, x: 118, y: 184, color: '#facc15', neighbors: ['route_1', 'route_2'] },
  { mapId: 'route_2', kind: 'route', label: 'Route 2 · Timber Path', shortLabel: 'R2', subtitle: 'Wild Bosses Lv.8–12 · Pine Bridge', townIndex: 2, x: 158, y: 184, color: '#6ee7b7', neighbors: ['town_2', 'town_3'] },
  { mapId: 'town_3', kind: 'town', label: 'Timber Ridge', shortLabel: 'T3', subtitle: 'Pine Shrine · Gym 3 (Artorias)', townIndex: 3, x: 198, y: 184, color: '#4ade80', neighbors: ['route_2', 'route_3'] },
  { mapId: 'route_3', kind: 'route', label: 'Route 3 · Canyon Pass', shortLabel: 'R3', subtitle: 'Wild Bosses Lv.13–17 · Cliffs', townIndex: 3, x: 236, y: 168, color: '#a3e635', neighbors: ['town_3', 'town_4'] },
  { mapId: 'town_4', kind: 'town', label: 'Amber Mesa', shortLabel: 'T4', subtitle: 'Red Canyon · Gym 4 (Cyberdemon)', townIndex: 4, x: 266, y: 146, color: '#f97316', neighbors: ['route_3', 'route_4'] },
  { mapId: 'route_4', kind: 'route', label: 'Route 4 · Frost Ascent', shortLabel: 'R4', subtitle: 'Wild Bosses Lv.18–22 · Snow Trail', townIndex: 4, x: 266, y: 112, color: '#f5b041', neighbors: ['town_4', 'town_5'] },
  { mapId: 'town_5', kind: 'town', label: 'Frostveil Village', shortLabel: 'T5', subtitle: 'Aurora Peaks · Gym 5 (Thor)', townIndex: 5, x: 234, y: 86, color: '#7dd3fc', neighbors: ['route_4', 'route_5'] },
  { mapId: 'route_5', kind: 'route', label: 'Route 5 · Mist Hollow', shortLabel: 'R5', subtitle: 'Wild Bosses Lv.23–27 · Ruins', townIndex: 5, x: 194, y: 98, color: '#93c5fd', neighbors: ['town_5', 'town_6'] },
  { mapId: 'town_6', kind: 'town', label: 'Sunken Citadel', shortLabel: 'T6', subtitle: 'Cobalt Ruins · Gym 6 (Hades)', townIndex: 6, x: 158, y: 118, color: '#c084fc', neighbors: ['route_5', 'route_6'] },
  { mapId: 'route_6', kind: 'route', label: 'Route 6 · Alloy Rail', shortLabel: 'R6', subtitle: 'Wild Bosses Lv.28–32 · Smelters', townIndex: 6, x: 118, y: 118, color: '#a5b4fc', neighbors: ['town_6', 'town_7'] },
  { mapId: 'town_7', kind: 'town', label: 'Starforge City', shortLabel: 'T7', subtitle: 'Foundry · Gym 7 (Kaido)', townIndex: 7, x: 78, y: 118, color: '#cbd5e1', neighbors: ['route_6', 'route_7'] },
  { mapId: 'route_7', kind: 'route', label: 'Route 7 · Maple Road', shortLabel: 'R7', subtitle: 'Wild Bosses Lv.33–37 · Petals', townIndex: 7, x: 56, y: 88, color: '#fda4af', neighbors: ['town_7', 'town_8'] },
  { mapId: 'town_8', kind: 'town', label: 'Crimson Grove', shortLabel: 'T8', subtitle: 'Shrine Pond · Gym 8 (Muzan)', townIndex: 8, x: 86, y: 62, color: '#fb7185', neighbors: ['route_7', 'route_8'] },
  { mapId: 'route_8', kind: 'route', label: 'Route 8 · Magma Ridge', shortLabel: 'R8', subtitle: 'Wild Bosses Lv.38–42 · Basalt', townIndex: 8, x: 132, y: 58, color: '#fb923c', neighbors: ['town_8', 'town_9'] },
  { mapId: 'town_9', kind: 'town', label: 'Obsidian Spire', shortLabel: 'T9', subtitle: 'Volcano · Gym 9 (Sukuna)', townIndex: 9, x: 178, y: 54, color: '#ef4444', neighbors: ['route_8', 'route_9'] },
  { mapId: 'route_9', kind: 'route', label: 'Route 9 · Victory Walk', shortLabel: 'R9', subtitle: 'Wild Bosses Lv.43–47 · Summit', townIndex: 9, x: 224, y: 52, color: '#fde047', neighbors: ['town_9', 'town_10'] },
  { mapId: 'town_10', kind: 'town', label: 'Apex Sanctum', shortLabel: 'T10', subtitle: 'Champion Peak · Gym 10 (Aizen)', townIndex: 10, x: 266, y: 48, color: '#fde047', neighbors: ['route_9'] },
];

export const WORLD_MAP_NODE_BY_ID: Record<string, WorldMapNode> = Object.fromEntries(
  WORLD_MAP_NODES.map((n) => [n.mapId, n]),
);

