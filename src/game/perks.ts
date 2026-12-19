import { RARITY_MULTIPLIERS, type Rarity, type StatModifier } from './stats';

export type PerkCategory = 'drop' | 'tome' | 'technique' | 'relic' | 'cursed';

export type TriggerEvent =
  | 'onHit'
  | 'onCrit'
  | 'onKill'
  | 'onDash'
  | 'onParry'
  | 'onTakeDamage'
  | 'onStageClear';

export interface TriggerEffect {
  event: TriggerEvent;
  chance: number;
  luckyProc?: boolean;
  cooldownMs?: number;
  actionId: 'spawn_shockwave' | 'chain_lightning' | 'burst_nova' | 'restore_energy';
  params: Record<string, number>;
}

export interface PerkDefinition {
  id: string;
  name: string;
  category: PerkCategory;
  maxLevel: number;
  baseWeight: number;
  tags: string[];
  description: string;
  modifiers: StatModifier[];
  triggers?: TriggerEffect[];
}

export interface DraftOption {
  perk: PerkDefinition;
  rarity: Rarity;
  currentLevel: number;
  nextLevel: number;
  formattedDescription: string;
}

export const PERK_DATABASE: PerkDefinition[] = [
  // --- ENEMY DROPS ---
  {
    id: 'drop_power_shard',
    name: 'Power Shard',
    category: 'drop',
    maxLevel: 999,
    baseWeight: 0,
    tags: ['offense'],
    description: 'Permanently increases base damage by +{val}.',
    modifiers: [{ stat: 'damage', op: 'flatAdd', value: 3 }],
  },
  {
    id: 'drop_shield_plating',
    name: 'Shield Plating',
    category: 'drop',
    maxLevel: 999,
    baseWeight: 0,
    tags: ['defense'],
    description: 'Increases Armor rating by +{val}.',
    modifiers: [{ stat: 'armor', op: 'flatAdd', value: 0.1 }],
  },
  {
    id: 'drop_maxhp_core',
    name: 'Max HP Core',
    category: 'drop',
    maxLevel: 999,
    baseWeight: 0,
    tags: ['survival'],
    description: 'Permanently increases Max HP by +{val}.',
    modifiers: [{ stat: 'maxHp', op: 'flatAdd', value: 15 }],
  },

  // --- ROGUELIKE TOMES ---
  {
    id: 'tome_quantity',
    name: 'Tome of Echoes',
    category: 'tome',
    maxLevel: 8,
    baseWeight: 45,
    tags: ['projectile', 'combo'],
    description: 'Fires +{val} extra energy slash wave on finishers & heavies.',
    modifiers: [{ stat: 'projectileCount', op: 'flatAdd', value: 1, scalesWithRarity: false }],
  },
  {
    id: 'tome_size',
    name: 'Titan Ink Tome',
    category: 'tome',
    maxLevel: 99,
    baseWeight: 80,
    tags: ['aoe', 'melee'],
    description: 'Expands attack hitbox, shockwaves, and slash size by +{val}%.',
    modifiers: [{ stat: 'size', op: 'percentAdd', value: 0.14, scalesWithRarity: true }],
  },
  {
    id: 'tome_swiftness',
    name: 'Windwalker Tome',
    category: 'tome',
    maxLevel: 99,
    baseWeight: 85,
    tags: ['speed', 'combo'],
    description: 'Boosts Attack Speed by +{val}% and Movement Speed by +8%.',
    modifiers: [
      { stat: 'attackSpeed', op: 'percentAdd', value: 0.14, scalesWithRarity: true },
      { stat: 'moveSpeed', op: 'percentAdd', value: 0.08, scalesWithRarity: false },
    ],
  },
  {
    id: 'tome_vitality',
    name: 'Ironbound Tome',
    category: 'tome',
    maxLevel: 99,
    baseWeight: 85,
    tags: ['survival'],
    description: 'Grants +{val} Max HP and +1.5 HP/s regeneration.',
    modifiers: [
      { stat: 'maxHp', op: 'flatAdd', value: 25, scalesWithRarity: true },
      { stat: 'hpRegen', op: 'flatAdd', value: 1.5, scalesWithRarity: false },
    ],
  },
  {
    id: 'tome_aegis',
    name: 'Aegis Buffer Tome',
    category: 'tome',
    maxLevel: 99,
    baseWeight: 75,
    tags: ['defense'],
    description: 'Adds +{val} regenerating Energy Shield and +0.16 Armor.',
    modifiers: [
      { stat: 'shield', op: 'flatAdd', value: 22, scalesWithRarity: true },
      { stat: 'armor', op: 'flatAdd', value: 0.16, scalesWithRarity: false },
    ],
  },
  {
    id: 'tome_phantom',
    name: 'Phantom Step Tome',
    category: 'tome',
    maxLevel: 12,
    baseWeight: 55,
    tags: ['mobility', 'evasion'],
    description: 'Increases Evasion rating by +{val} and grants +1 Air Jump.',
    modifiers: [
      { stat: 'evasion', op: 'flatAdd', value: 0.18, scalesWithRarity: true },
      { stat: 'extraJumps', op: 'flatAdd', value: 1, scalesWithRarity: false },
    ],
  },
  {
    id: 'tome_fortune',
    name: 'Tome of Fortune',
    category: 'tome',
    maxLevel: 99,
    baseWeight: 70,
    tags: ['economy', 'luck'],
    description: 'Raises Luck by +{val}% and XP Gain by +18%.',
    modifiers: [
      { stat: 'luck', op: 'flatAdd', value: 0.25, scalesWithRarity: true },
      { stat: 'xpGain', op: 'percentAdd', value: 0.18, scalesWithRarity: false },
    ],
  },
  {
    id: 'tome_executioner',
    name: 'Titan Slayer Tome',
    category: 'tome',
    maxLevel: 99,
    baseWeight: 65,
    tags: ['crit', 'boss'],
    description: 'Deals +{val}% Elite & Boss damage and +22% Crit Damage.',
    modifiers: [
      { stat: 'eliteDamage', op: 'percentAdd', value: 0.22, scalesWithRarity: true },
      { stat: 'critDamage', op: 'flatAdd', value: 0.22, scalesWithRarity: false },
    ],
  },

  // --- TECHNIQUES ---
  {
    id: 'tech_directional_pierce',
    name: 'Vector Rail-Pierce',
    category: 'technique',
    maxLevel: 5,
    baseWeight: 54,
    tags: ['pierce', 'ranged', 'melee'],
    description: '+{val}% Damage. Attacks & shots pierce through ALL enemies in facing direction.',
    modifiers: [
      { stat: 'damage', op: 'percentAdd', value: 0.2, scalesWithRarity: true },
      { stat: 'pierceAll', op: 'flatAdd', value: 1, scalesWithRarity: false },
    ],
  },
  {
    id: 'tech_blade_beam',
    name: 'Horizon Slash Wave',
    category: 'technique',
    maxLevel: 6,
    baseWeight: 50,
    tags: ['melee', 'pierce', 'projectile'],
    description: 'Melee finishers fire +{val} piercing directional energy wave forward.',
    modifiers: [
      { stat: 'projectileCount', op: 'flatAdd', value: 1, scalesWithRarity: false },
      { stat: 'pierceAll', op: 'flatAdd', value: 1, scalesWithRarity: false },
      { stat: 'meleeReach', op: 'percentAdd', value: 0.12, scalesWithRarity: false },
    ],
  },
  {
    id: 'tech_akimbo_overclock',
    name: 'Overclocked Barrels',
    category: 'technique',
    maxLevel: 8,
    baseWeight: 52,
    tags: ['ranged', 'speed'],
    description: 'Boosts Gun Fire Rate by +{val}% and Ranged Damage by +22%.',
    modifiers: [
      { stat: 'fireRate', op: 'percentAdd', value: 0.25, scalesWithRarity: true },
      { stat: 'rangedDamage', op: 'percentAdd', value: 0.22, scalesWithRarity: false },
    ],
  },
  {
    id: 'tech_split_barrels',
    name: 'Twin Chamber',
    category: 'technique',
    maxLevel: 5,
    baseWeight: 46,
    tags: ['ranged', 'multishot'],
    description: 'Fires +{val} extra bullet or pellet per shot across all ranged weapons.',
    modifiers: [
      { stat: 'multishot', op: 'flatAdd', value: 1, scalesWithRarity: false },
      { stat: 'projectileCount', op: 'flatAdd', value: 1, scalesWithRarity: false },
    ],
  },
  {
    id: 'tech_tempered_reach',
    name: 'Tempered Reach',
    category: 'technique',
    maxLevel: 8,
    baseWeight: 52,
    tags: ['melee', 'aoe'],
    description: 'Extends Melee Weapon Reach by +{val}% and boosts Attack Speed by +12%.',
    modifiers: [
      { stat: 'meleeReach', op: 'percentAdd', value: 0.22, scalesWithRarity: true },
      { stat: 'attackSpeed', op: 'percentAdd', value: 0.12, scalesWithRarity: false },
    ],
  },
  {
    id: 'tech_sonic_dash',
    name: 'Sonic Dash Pulse',
    category: 'technique',
    maxLevel: 5,
    baseWeight: 48,
    tags: ['dash', 'aoe'],
    description: 'Dashing emits a kinetic shockwave dealing +{val}% bonus pulse damage.',
    modifiers: [{ stat: 'moveSpeed', op: 'percentAdd', value: 0.08, scalesWithRarity: true }],
    triggers: [
      {
        event: 'onDash',
        chance: 1.0,
        cooldownMs: 320,
        actionId: 'spawn_shockwave',
        params: { radius: 135, damageRatio: 0.9 },
      },
    ],
  },

  // --- RELICS ---
  {
    id: 'relic_incendiary_rounds',
    name: 'Tracer Ignition',
    category: 'relic',
    maxLevel: 6,
    baseWeight: 46,
    tags: ['ranged', 'burn'],
    description: 'Inflicts +{val} Burn DoT per second on shots & boosts Ranged Damage by +18%.',
    modifiers: [
      { stat: 'burnPower', op: 'flatAdd', value: 14, scalesWithRarity: true },
      { stat: 'rangedDamage', op: 'percentAdd', value: 0.18, scalesWithRarity: false },
    ],
  },
  {
    id: 'relic_siphoning_edge',
    name: 'Crimson Edge',
    category: 'relic',
    maxLevel: 6,
    baseWeight: 46,
    tags: ['melee', 'bleed'],
    description: 'Melee strikes inflict +{val} Bleed DoT per second and +8% Lifesteal.',
    modifiers: [
      { stat: 'bleedPower', op: 'flatAdd', value: 14, scalesWithRarity: true },
      { stat: 'lifesteal', op: 'flatAdd', value: 0.08, scalesWithRarity: false },
    ],
  },
  {
    id: 'relic_ricochet_barrels',
    name: 'Tungsten Ricochet',
    category: 'relic',
    maxLevel: 4,
    baseWeight: 42,
    tags: ['ranged', 'projectile'],
    description: 'Shots & slash waves bounce +{val} times and gain +28% Crit Damage.',
    modifiers: [
      { stat: 'projectileBounces', op: 'flatAdd', value: 2, scalesWithRarity: false },
      { stat: 'critDamage', op: 'flatAdd', value: 0.28, scalesWithRarity: false },
    ],
  },
  {
    id: 'relic_overcrit_fork',
    name: 'Kinetic Tuning Fork',
    category: 'relic',
    maxLevel: 5,
    baseWeight: 40,
    tags: ['crit', 'lightning'],
    description: '+{val}% Crit Chance. Critical hits can arc chain lightning across 3 foes.',
    modifiers: [{ stat: 'critChance', op: 'flatAdd', value: 0.16, scalesWithRarity: true }],
    triggers: [
      {
        event: 'onCrit',
        chance: 0.38,
        luckyProc: true,
        cooldownMs: 140,
        actionId: 'chain_lightning',
        params: { bounces: 3, damageRatio: 0.65 },
      },
    ],
  },
  {
    id: 'relic_parry_nova',
    name: 'Reflector Core',
    category: 'relic',
    maxLevel: 4,
    baseWeight: 40,
    tags: ['parry', 'defense'],
    description: '+{val} Thorns damage reflected. Perfect Parries trigger a wide shockwave.',
    modifiers: [{ stat: 'thorns', op: 'flatAdd', value: 14, scalesWithRarity: true }],
    triggers: [
      {
        event: 'onParry',
        chance: 1.0,
        cooldownMs: 120,
        actionId: 'spawn_shockwave',
        params: { radius: 205, damageRatio: 1.75 },
      },
    ],
  },
  {
    id: 'relic_blood_siphon',
    name: 'Crimson Dynamo',
    category: 'relic',
    maxLevel: 5,
    baseWeight: 42,
    tags: ['kill', 'energy'],
    description: '+{val}% Lifesteal on hit. Kills detonate a burst nova and restore +12 Surge.',
    modifiers: [{ stat: 'lifesteal', op: 'flatAdd', value: 0.12, scalesWithRarity: true }],
    triggers: [
      {
        event: 'onKill',
        chance: 1.0,
        cooldownMs: 80,
        actionId: 'burst_nova',
        params: { radius: 115, damageRatio: 0.85, energyGain: 12 },
      },
    ],
  },

  // --- CURSED PERKS ---
  {
    id: 'cursed_glass_ink',
    name: 'Cursed Blood Ink',
    category: 'cursed',
    maxLevel: 6,
    baseWeight: 28,
    tags: ['cursed', 'offense'],
    description: 'x1.35 Total Damage and +18% Lifesteal, but raises Enemy Curse by +20%.',
    modifiers: [
      { stat: 'damage', op: 'multiply', value: 1.35 },
      { stat: 'lifesteal', op: 'flatAdd', value: 0.18 },
      { stat: 'curse', op: 'flatAdd', value: 0.2 },
    ],
  },
  {
    id: 'cursed_frenzy_seal',
    name: 'Cursed Frenzy Seal',
    category: 'cursed',
    maxLevel: 5,
    baseWeight: 25,
    tags: ['cursed', 'speed'],
    description: '+35% Attack Speed and +24% Crit Chance, but raises Enemy Curse by +25%.',
    modifiers: [
      { stat: 'attackSpeed', op: 'percentAdd', value: 0.35 },
      { stat: 'critChance', op: 'flatAdd', value: 0.24 },
      { stat: 'curse', op: 'flatAdd', value: 0.25 },
    ],
  },
];

export function rollRarityForDraft(category: PerkCategory, luck: number): Rarity {
  if (category === 'cursed') return 'cursed';
  const luckBonus = Math.max(0, luck);
  const wLeg = 4 + luckBonus * 14;
  const wEpic = 11 + luckBonus * 20;
  const wRare = 22 + luckBonus * 18;
  const wUncommon = 30 + luckBonus * 8;
  const wCommon = Math.max(12, 42 - luckBonus * 18);

  const total = wLeg + wEpic + wRare + wUncommon + wCommon;
  let r = Math.random() * total;
  if ((r -= wLeg) < 0) return 'legendary';
  if ((r -= wEpic) < 0) return 'epic';
  if ((r -= wRare) < 0) return 'rare';
  if ((r -= wUncommon) < 0) return 'uncommon';
  return 'common';
}

export function formatPerkDescription(perk: PerkDefinition, rarity: Rarity): string {
  const firstMod = perk.modifiers[0];
  if (!firstMod) return perk.description;
  const mult = firstMod.scalesWithRarity && firstMod.op !== 'multiply' ? RARITY_MULTIPLIERS[rarity] : 1;
  const rawVal = firstMod.value * mult;
  const isPercentStyle = perk.description.includes('+{val}%');
  const display = isPercentStyle ? Math.round(rawVal * 100) : Math.round(rawVal * 10) / 10;
  return perk.description.replace('{val}', String(display));
}

export function rollDraftChoices(
  ownedLevels: Record<string, number>,
  luck: number,
  count = 3,
): DraftOption[] {
  const pool = PERK_DATABASE.filter((p) => {
    if (p.category === 'drop' || p.baseWeight <= 0) return false;
    const lvl = ownedLevels[p.id] ?? 0;
    return lvl < p.maxLevel;
  });

  const picked: DraftOption[] = [];
  const available = [...pool];

  while (picked.length < count && available.length > 0) {
    const totalWeight = available.reduce((acc, p) => {
      const bonus = p.category === 'relic' || p.category === 'cursed' ? 1 + luck * 0.35 : 1;
      return acc + p.baseWeight * bonus;
    }, 0);

    let r = Math.random() * totalWeight;
    let chosenIdx = 0;
    for (let i = 0; i < available.length; i++) {
      const p = available[i];
      const bonus = p.category === 'relic' || p.category === 'cursed' ? 1 + luck * 0.35 : 1;
      r -= p.baseWeight * bonus;
      if (r <= 0) {
        chosenIdx = i;
        break;
      }
    }

    const perk = available.splice(chosenIdx, 1)[0];
    const rarity = rollRarityForDraft(perk.category, luck);
    const currentLevel = ownedLevels[perk.id] ?? 0;
    picked.push({
      perk,
      rarity,
      currentLevel,
      nextLevel: currentLevel + 1,
      formattedDescription: formatPerkDescription(perk, rarity),
    });
  }

  return picked;
}

export const SOULS_BLESSING_DATABASE: PerkDefinition[] = [
  {
    id: 'souls_vigor',
    name: 'Ember of Vigor',
    category: 'tome',
    maxLevel: 20,
    baseWeight: 95,
    tags: ['souls', 'survival'],
    description: 'Increases Max HP by +{val} and restores 40 HP.',
    modifiers: [{ stat: 'maxHp', op: 'flatAdd', value: 35, scalesWithRarity: true }],
  },
  {
    id: 'souls_endurance',
    name: 'Knight’s Endurance',
    category: 'tome',
    maxLevel: 15,
    baseWeight: 95,
    tags: ['souls', 'speed'],
    description: '+{val}% Attack & Stamina tempo, and +10% Move Speed.',
    modifiers: [
      { stat: 'attackSpeed', op: 'percentAdd', value: 0.14, scalesWithRarity: true },
      { stat: 'moveSpeed', op: 'percentAdd', value: 0.1, scalesWithRarity: false },
    ],
  },
  {
    id: 'souls_strength',
    name: 'Greatsword Strength',
    category: 'tome',
    maxLevel: 20,
    baseWeight: 95,
    tags: ['souls', 'offense'],
    description: 'Permanently boosts Melee Damage by +{val}%.',
    modifiers: [{ stat: 'damage', op: 'percentAdd', value: 0.18, scalesWithRarity: true }],
  },
  {
    id: 'souls_poise',
    name: 'Havel’s Iron Poise',
    category: 'relic',
    maxLevel: 12,
    baseWeight: 80,
    tags: ['souls', 'defense'],
    description: 'Increases Armor Rating by +{val} and reinforces guard stability.',
    modifiers: [{ stat: 'armor', op: 'flatAdd', value: 0.2, scalesWithRarity: true }],
  },
  {
    id: 'souls_riposte',
    name: 'Hornet Riposte Ring',
    category: 'technique',
    maxLevel: 10,
    baseWeight: 85,
    tags: ['souls', 'crit'],
    description: '+{val}% Critical Chance and deadlier parry ripostes.',
    modifiers: [
      { stat: 'critChance', op: 'flatAdd', value: 0.1, scalesWithRarity: true },
      { stat: 'critDamage', op: 'flatAdd', value: 0.3, scalesWithRarity: false },
    ],
  },
  {
    id: 'souls_estus',
    name: 'Undead Estus Shard',
    category: 'relic',
    maxLevel: 5,
    baseWeight: 72,
    tags: ['souls', 'flask'],
    description: 'Grants +1 Max Crimson Flask charge and refills all Flasks.',
    modifiers: [{ stat: 'hpRegen', op: 'flatAdd', value: 0.6, scalesWithRarity: false }],
  },
  {
    id: 'souls_bloodlust',
    name: 'Ring of the Evil Eye',
    category: 'relic',
    maxLevel: 8,
    baseWeight: 70,
    tags: ['souls', 'sustain'],
    description: 'Restores +{val}% Lifesteal on melee hits and slays.',
    modifiers: [{ stat: 'lifesteal', op: 'flatAdd', value: 0.06, scalesWithRarity: true }],
  },
];

export function rollSoulsDraftChoices(
  ownedLevels: Record<string, number>,
  floorNumber: number,
  count = 3,
): DraftOption[] {
  const pool = SOULS_BLESSING_DATABASE.filter(
    (p) => (ownedLevels[p.id] ?? 0) < p.maxLevel,
  );
  const available = [...pool];
  const picked: DraftOption[] = [];
  const luckBonus = Math.min(0.45, floorNumber * 0.015);

  while (picked.length < count && available.length > 0) {
    const idx = Math.floor(Math.random() * available.length);
    const perk = available.splice(idx, 1)[0];
    const rarity = rollRarityForDraft(perk.category, luckBonus);
    const currentLevel = ownedLevels[perk.id] ?? 0;
    picked.push({
      perk,
      rarity,
      currentLevel,
      nextLevel: currentLevel + 1,
      formattedDescription: formatPerkDescription(perk, rarity),
    });
  }
  return picked;
}
