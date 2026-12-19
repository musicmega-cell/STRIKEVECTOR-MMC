import type { FighterAction, MoveSpec, RunModifiers } from './types';

export function createDefaultModifiers(): RunModifiers {
  return {
    damageFlat: 0,
    damageMult: 1,
    maxHpFlat: 0,
    armorPct: 0,
    armorFlat: 0,
    moveSpeedMult: 1,
    critChance: 0.12,
    lifestealOnKill: 0,
  };
}

export const PLAYER_MOVES: Record<
  'light1' | 'light2' | 'light3' | 'heavy' | 'airSlam' | 'special',
  MoveSpec
> = {
  light1: {
    id: 'light1',
    label: 'Jab',
    startup: 0.055,
    active: 0.1,
    recovery: 0.13,
    damageMult: 0.85,
    knockbackX: 170,
    knockbackY: -90,
    hitstop: 0.032,
    rangeX: 74,
    rangeY: 58,
    offsetX: 44,
    offsetY: -34,
    lungeVx: 130,
    energyGain: 8,
  },
  light2: {
    id: 'light2',
    label: 'Cross',
    startup: 0.07,
    active: 0.11,
    recovery: 0.15,
    damageMult: 1.05,
    knockbackX: 220,
    knockbackY: -120,
    hitstop: 0.042,
    rangeX: 80,
    rangeY: 60,
    offsetX: 48,
    offsetY: -36,
    lungeVx: 180,
    energyGain: 10,
  },
  light3: {
    id: 'light3',
    label: 'Roundhouse',
    startup: 0.1,
    active: 0.13,
    recovery: 0.22,
    damageMult: 1.45,
    knockbackX: 470,
    knockbackY: -260,
    hitstop: 0.068,
    rangeX: 94,
    rangeY: 74,
    offsetX: 52,
    offsetY: -38,
    lungeVx: 250,
    energyGain: 14,
  },
  heavy: {
    id: 'heavy',
    label: 'Launcher',
    startup: 0.13,
    active: 0.15,
    recovery: 0.24,
    damageMult: 1.65,
    knockbackX: 160,
    knockbackY: -570,
    hitstop: 0.078,
    rangeX: 86,
    rangeY: 96,
    offsetX: 46,
    offsetY: -50,
    lungeVx: 160,
    launches: true,
    energyGain: 16,
  },
  airSlam: {
    id: 'airSlam',
    label: 'Air Slam',
    startup: 0.06,
    active: 0.5,
    recovery: 0.22,
    damageMult: 1.8,
    knockbackX: 380,
    knockbackY: -310,
    hitstop: 0.082,
    rangeX: 165,
    rangeY: 75,
    offsetX: 0,
    offsetY: -22,
    lungeVx: 0,
    isArea: true,
    energyGain: 18,
  },
  special: {
    id: 'special',
    label: 'Vector Surge',
    startup: 0.08,
    active: 0.22,
    recovery: 0.24,
    damageMult: 3.1,
    knockbackX: 580,
    knockbackY: -400,
    hitstop: 0.095,
    rangeX: 250,
    rangeY: 160,
    offsetX: 0,
    offsetY: -38,
    lungeVx: 0,
    isArea: true,
    launches: true,
    energyGain: 0,
  },
};

export function isAttackAction(action: FighterAction): boolean {
  return (
    action === 'light1' ||
    action === 'light2' ||
    action === 'light3' ||
    action === 'heavy' ||
    action === 'airSlam' ||
    action === 'special'
  );
}

export function computeAttackDamage(
  baseDamage: number,
  mods: RunModifiers,
  move: MoveSpec,
): { damage: number; isCrit: boolean } {
  const isCrit = Math.random() < mods.critChance;
  const raw = (baseDamage + mods.damageFlat) * mods.damageMult * move.damageMult;
  const finalDmg = Math.max(1, Math.round(isCrit ? raw * 1.65 : raw));
  return { damage: finalDmg, isCrit };
}

export function mitigateIncomingDamage(
  rawDamage: number,
  mods: RunModifiers,
  isBlocking: boolean,
): number {
  const pct = Math.min(0.65, mods.armorPct);
  let dmg = rawDamage * (1 - pct) - mods.armorFlat;
  if (isBlocking) {
    dmg *= 0.25;
  }
  return Math.max(1, Math.round(dmg));
}

