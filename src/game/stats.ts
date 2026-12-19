export type StatId =
  // Core Survival & Defense
  | 'maxHp'
  | 'hpRegen'
  | 'shield'
  | 'armor'
  | 'evasion'
  | 'thorns'
  | 'lifesteal'
  // Offense & Combo Scaling
  | 'damage'
  | 'rangedDamage'
  | 'attackSpeed'
  | 'fireRate'
  | 'critChance'
  | 'critDamage'
  | 'eliteDamage'
  | 'bleedPower'
  | 'burnPower'
  // Stick-Fighter Physics & Hitboxes
  | 'size'
  | 'meleeReach'
  | 'pierceAll'
  | 'multishot'
  | 'projectileCount'
  | 'projectileBounces'
  | 'projectileSpeed'
  | 'duration'
  | 'knockback'
  // Mobility & Economy
  | 'moveSpeed'
  | 'extraJumps'
  | 'pickupRange'
  | 'xpGain'
  | 'luck'
  | 'curse';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'cursed';

export const RARITY_MULTIPLIERS: Record<Rarity, number> = {
  common: 1.0,
  uncommon: 1.2,
  rare: 1.4,
  epic: 1.6,
  legendary: 2.0,
  cursed: 2.5,
};

export const RARITY_COLORS: Record<Rarity, string> = {
  common: '#94a3b8',
  uncommon: '#10b981',
  rare: '#38bdf8',
  epic: '#a855f7',
  legendary: '#facc15',
  cursed: '#f43f5e',
};

export type ModifierOp = 'flatAdd' | 'percentAdd' | 'multiply';

export interface StatModifier {
  stat: StatId;
  op: ModifierOp;
  value: number;
  scalesWithRarity?: boolean;
}

export interface AppliedModifier extends StatModifier {
  rarity?: Rarity;
}

export type ComputedStats = Record<StatId, number>;

export function createBaseStats(isPvp = false): ComputedStats {
  return {
    maxHp: isPvp ? 120 : 100,
    hpRegen: 0,
    shield: 0,
    armor: 0,
    evasion: 0,
    thorns: 0,
    lifesteal: 0,
    damage: 18,
    rangedDamage: 1.0,
    attackSpeed: 1.0,
    fireRate: 1.0,
    critChance: 0.12,
    critDamage: 1.65,
    eliteDamage: 1.0,
    bleedPower: 0,
    burnPower: 0,
    size: 1.0,
    meleeReach: 1.0,
    pierceAll: 0,
    multishot: 0,
    projectileCount: 0,
    projectileBounces: 0,
    projectileSpeed: 640,
    duration: 1.0,
    knockback: 1.0,
    moveSpeed: 385,
    extraJumps: 1,
    pickupRange: 140,
    xpGain: 1.0,
    luck: 0,
    curse: 0,
  };
}

export class StatsManager {
  private baseStats: ComputedStats;
  private activeModifiers: AppliedModifier[] = [];
  private computedStats: ComputedStats;
  private dirty = true;

  constructor(isPvp = false) {
    this.baseStats = createBaseStats(isPvp);
    this.computedStats = { ...this.baseStats };
  }

  public addModifier(mod: StatModifier, rarity: Rarity = 'common'): void {
    const scaledVal =
      mod.scalesWithRarity && mod.op !== 'multiply'
        ? mod.value * RARITY_MULTIPLIERS[rarity]
        : mod.value;

    this.activeModifiers.push({
      ...mod,
      value: scaledVal,
      rarity,
    });
    this.dirty = true;
  }

  public addModifiers(mods: StatModifier[], rarity: Rarity = 'common'): void {
    for (const m of mods) {
      this.addModifier(m, rarity);
    }
  }

  public getStat(id: StatId): number {
    if (this.dirty) {
      this.recompute();
    }
    return this.computedStats[id];
  }

  public getAllStats(): ComputedStats {
    if (this.dirty) {
      this.recompute();
    }
    return this.computedStats;
  }

  // Hyperbolic diminishing returns: never reaches 100%
  public getDamageReduction(): number {
    const armor = Math.max(0, this.getStat('armor'));
    return armor / (0.75 + armor);
  }

  public getDodgeChance(): number {
    const evasion = Math.max(0, this.getStat('evasion'));
    return evasion / (1.0 + evasion);
  }

  // Overflow Crit: >100% crit guarantees crit and boosts crit multiplier
  public rollCrit(moveDamageMult: number): {
    damage: number;
    isCrit: boolean;
    isOvercrit: boolean;
  } {
    const baseDmg = this.getStat('damage');
    const critChance = Math.max(0, this.getStat('critChance'));
    const critDmg = Math.max(1.1, this.getStat('critDamage'));

    const isCrit = Math.random() < critChance;
    const overflow = Math.max(0, critChance - 1.0);
    const isOvercrit = overflow > 0;
    const effectiveCritMult = isCrit ? critDmg * (1 + overflow) : 1.0;

    const finalDmg = Math.max(1, Math.round(baseDmg * moveDamageMult * effectiveCritMult));
    return { damage: finalDmg, isCrit, isOvercrit };
  }

  // Overflow Lifesteal: >100% guarantees 1 HP + fractional chance for extra HP
  public rollLifestealHeal(): number {
    const ls = Math.max(0, this.getStat('lifesteal'));
    if (ls <= 0) return 0;
    const guaranteed = Math.floor(ls);
    const frac = ls - guaranteed;
    return guaranteed + (Math.random() < frac ? 1 : 0);
  }

  private recompute(): void {
    const allKeys = Object.keys(this.baseStats) as StatId[];
    const flatSums: Record<StatId, number> = {} as Record<StatId, number>;
    const pctSums: Record<StatId, number> = {} as Record<StatId, number>;
    const multProds: Record<StatId, number> = {} as Record<StatId, number>;

    for (const k of allKeys) {
      flatSums[k] = 0;
      pctSums[k] = 0;
      multProds[k] = 1;
    }

    for (const mod of this.activeModifiers) {
      if (mod.op === 'flatAdd') {
        flatSums[mod.stat] += mod.value;
      } else if (mod.op === 'percentAdd') {
        pctSums[mod.stat] += mod.value;
      } else if (mod.op === 'multiply') {
        multProds[mod.stat] *= mod.value;
      }
    }

    // Standard Formula Order: (base + flatAdd) * (1 + sumOfPercentAdd) * productOfMultipliers
    for (const k of allKeys) {
      this.computedStats[k] =
        (this.baseStats[k] + flatSums[k]) * (1 + pctSums[k]) * multProds[k];
    }

    this.dirty = false;
  }
}
