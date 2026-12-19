import type {
  FacingDir,
  MapWarp,
  VectormonElement,
  VectormonInstance,
  VectormonMapDef,
  VectormonMove,
  VectormonSpecies,
} from './vectormonTypes';

export const ELEMENT_COLORS: Record<VectormonElement, string> = {
  STRIKE: '#f97316',
  BLAZE: '#ef4444',
  VOLT: '#facc15',
  FROST: '#38bdf8',
  CYBER: '#22d3ee',
  SHADOW: '#a855f7',
  STEEL: '#94a3b8',
  SPIRIT: '#ec4899',
  WILD: '#4ade80',
};

const EFFECTIVENESS_TABLE: Record<
  VectormonElement,
  { strong: VectormonElement[]; weak: VectormonElement[] }
> = {
  STRIKE: { strong: ['STEEL', 'FROST', 'SHADOW'], weak: ['SPIRIT', 'WILD'] },
  BLAZE: { strong: ['FROST', 'STEEL', 'WILD'], weak: ['BLAZE', 'SHADOW'] },
  VOLT: { strong: ['CYBER', 'FROST', 'SPIRIT'], weak: ['VOLT', 'WILD'] },
  FROST: { strong: ['WILD', 'BLAZE', 'STRIKE'], weak: ['FROST', 'STEEL'] },
  CYBER: { strong: ['STEEL', 'SPIRIT', 'STRIKE'], weak: ['CYBER', 'VOLT'] },
  SHADOW: { strong: ['SPIRIT', 'CYBER', 'VOLT'], weak: ['SHADOW', 'STRIKE'] },
  STEEL: { strong: ['FROST', 'WILD', 'SHADOW'], weak: ['BLAZE', 'VOLT', 'STEEL'] },
  SPIRIT: { strong: ['STRIKE', 'BLAZE', 'WILD'], weak: ['SHADOW', 'CYBER'] },
  WILD: { strong: ['VOLT', 'FROST', 'CYBER'], weak: ['BLAZE', 'STEEL'] },
};

export function getTypeEffectiveness(
  moveType: VectormonElement,
  targetType: VectormonElement,
  targetSecondary?: VectormonElement,
): number {
  const applySingle = (defType: VectormonElement): number => {
    const entry = EFFECTIVENESS_TABLE[moveType];
    if (entry.strong.includes(defType)) return 1.5;
    if (entry.weak.includes(defType)) return 0.65;
    return 1.0;
  };
  let mult = applySingle(targetType);
  if (targetSecondary && targetSecondary !== targetType) {
    mult *= applySingle(targetSecondary);
  }
  return mult;
}

export function getStageMultiplier(stage: number): number {
  const clamped = Math.max(-6, Math.min(6, stage));
  return clamped >= 0 ? (2 + clamped) / 2 : 2 / (2 - clamped);
}

export function computeEffectiveSpeed(mon: VectormonInstance): number {
  return Math.max(1, Math.floor(mon.spd * (mon.status === 'PRZ' ? 0.5 : 1)));
}

export function computeStat(base: number, level: number, isHp: boolean): number {
  if (isHp) {
    return Math.max(18, Math.floor(((base * 2 + 18) * level) / 100) + level + 12);
  }
  return Math.max(6, Math.floor(((base * 2 + 12) * level) / 100) + 5);
}

export function xpForNextLevel(level: number): number {
  return Math.max(24, Math.floor(level * level * 7 + level * 18));
}

export function createVectormonInstance(
  species: VectormonSpecies,
  level: number,
  movesById: Record<string, VectormonMove>,
  uidSeed?: string,
  shiny = false,
): VectormonInstance {
  const clampedLv = Math.max(1, Math.min(100, Math.floor(level)));
  const maxHp = computeStat(species.baseHp, clampedLv, true);
  const atk = computeStat(species.baseAtk, clampedLv, false);
  const def = computeStat(species.baseDef, clampedLv, false);
  const spd = computeStat(species.baseSpd, clampedLv, false);

  const chosenMoves = species.movePool
    .slice(0, 4)
    .map((moveId) => movesById[moveId])
    .filter((m): m is VectormonMove => Boolean(m));

  const fallbackMove = Object.values(movesById)[0];
  const slots = (chosenMoves.length > 0 ? chosenMoves : [fallbackMove]).map((m) => ({
    moveId: m.id,
    pp: m.maxPp,
    maxPp: m.maxPp,
  }));

  return {
    uid: uidSeed ?? `${species.id}_${clampedLv}_${Math.random().toString(36).slice(2, 7)}`,
    speciesId: species.id,
    nickname: species.name,
    level: clampedLv,
    hp: maxHp,
    maxHp,
    atk,
    def,
    spd,
    atkStage: 0,
    defStage: 0,
    status: null,
    xp: 0,
    xpToNext: xpForNextLevel(clampedLv),
    moves: slots,
    shiny,
  };
}

export interface DamageResult {
  hit: boolean;
  damage: number;
  critical: boolean;
  effectiveness: number;
  stab: boolean;
}

/**
 * Classic Red/Blue Speed-based Critical Hit probability: baseSpeed / 512.
 */
export function computeCritChance(baseSpd: number): number {
  return Math.max(0.04, Math.min(0.24, baseSpd / 512));
}

export function calculateMoveDamage(
  attacker: VectormonInstance,
  attackerSpecies: VectormonSpecies,
  defender: VectormonInstance,
  defenderSpecies: VectormonSpecies,
  move: VectormonMove,
  rng: () => number = Math.random,
  badgeMultiplier = 1,
): DamageResult {
  if (move.power <= 0) {
    return { hit: true, damage: 0, critical: false, effectiveness: 1, stab: false };
  }
  const hitRoll = rng() * 100;
  if (hitRoll > move.accuracy) {
    return { hit: false, damage: 0, critical: false, effectiveness: 1, stab: false };
  }

  const burnPenalty = attacker.status === 'BRN' ? 0.55 : 1;
  const effAtk =
    attacker.atk * getStageMultiplier(attacker.atkStage) * Math.max(1, badgeMultiplier) * burnPenalty;
  const effDef = Math.max(4, defender.def * getStageMultiplier(defender.defStage));
  const stab =
    move.type === attackerSpecies.type ||
    (attackerSpecies.secondaryType !== undefined && move.type === attackerSpecies.secondaryType);
  const effectiveness = getTypeEffectiveness(
    move.type,
    defenderSpecies.type,
    defenderSpecies.secondaryType,
  );
  const critical = rng() < computeCritChance(attackerSpecies.baseSpd);
  const variance = 0.86 + rng() * 0.14;

  const base = (((2 * attacker.level) / 5 + 2) * move.power * (effAtk / effDef)) / 24 + 2;
  const raw =
    base *
    (stab ? 1.25 : 1) *
    effectiveness *
    (critical ? 1.55 : 1) *
    variance;

  return {
    hit: true,
    damage: Math.max(1, Math.round(raw)),
    critical,
    effectiveness,
    stab,
  };
}

export function computeStatusChipDamage(mon: VectormonInstance): number {
  if (mon.status !== 'PSN' && mon.status !== 'BRN') return 0;
  return Math.max(1, Math.floor(mon.maxHp / 8));
}

export interface CatchAttemptResult {
  caught: boolean;
  shakes: 0 | 1 | 2 | 3;
}

/**
 * Classic Red/Blue-inspired capture probability scaled by missing HP, status bonus, and ball multiplier.
 */
export function attemptCatch(
  target: VectormonInstance,
  species: VectormonSpecies,
  ballMultiplier: number,
  rng: () => number = Math.random,
): CatchAttemptResult {
  const hpFactor = Math.max(0.18, (3 * target.maxHp - 2 * target.hp) / (3 * target.maxHp));
  const statusBonus = target.status ? 1.35 : 1.0;
  const baseChance = Math.min(
    0.96,
    ((species.catchRate / 255) * hpFactor * ballMultiplier * statusBonus) * 1.15,
  );

  let shakes: 0 | 1 | 2 | 3 = 0;
  for (let i = 0; i < 3; i += 1) {
    const stepThreshold = Math.pow(baseChance, 0.36);
    if (rng() <= stepThreshold) {
      shakes = (shakes + 1) as 0 | 1 | 2 | 3;
    } else {
      return { caught: false, shakes };
    }
  }
  return { caught: true, shakes: 3 };
}

export function grantXpToInstance(
  mon: VectormonInstance,
  species: VectormonSpecies,
  amount: number,
): { leveledUp: number; newLevel: number; hpGain: number } {
  let leveledUp = 0;
  let hpGain = 0;
  mon.xp += Math.max(1, Math.round(amount));
  while (mon.level < 100 && mon.xp >= mon.xpToNext) {
    mon.xp -= mon.xpToNext;
    const prevMax = mon.maxHp;
    mon.level += 1;
    mon.maxHp = computeStat(species.baseHp, mon.level, true);
    mon.atk = computeStat(species.baseAtk, mon.level, false);
    mon.def = computeStat(species.baseDef, mon.level, false);
    mon.spd = computeStat(species.baseSpd, mon.level, false);
    const diff = Math.max(1, mon.maxHp - prevMax);
    mon.hp = Math.min(mon.maxHp, mon.hp + diff);
    mon.xpToNext = xpForNextLevel(mon.level);
    hpGain += diff;
    leveledUp += 1;
  }
  return { leveledUp, newLevel: mon.level, hpGain };
}

export function healPartyFull(party: VectormonInstance[]): void {
  for (const mon of party) {
    mon.hp = mon.maxHp;
    mon.atkStage = 0;
    mon.defStage = 0;
    mon.status = null;
    for (const slot of mon.moves) {
      slot.pp = slot.maxPp;
    }
  }
}

export function computeBattleXpYield(enemy: VectormonInstance, isTrainer: boolean): number {
  const base = enemy.level * 15 + 16;
  return Math.round(base * (isTrainer ? 1.45 : 1.0));
}

export function computeRunEscapeChance(
  playerSpd: number,
  enemySpd: number,
  attempts: number,
): number {
  if (playerSpd >= enemySpd) return 0.92;
  return Math.min(0.95, 0.45 + (playerSpd / Math.max(1, enemySpd)) * 0.35 + attempts * 0.16);
}

/**
 * Classic Red/Blue passive Gym Badge stat boost (bug-free scaling: +4% per badge, max +40%).
 */
export function computeBadgeMultiplier(badgeCount: number): number {
  return 1 + Math.max(0, Math.min(10, Math.floor(badgeCount))) * 0.04;
}

/**
 * Classic Red/Blue blackout penalty: drop half of cash on hand.
 */
export function computeBlackoutMoneyLoss(money: number): number {
  if (money <= 0) return 0;
  return Math.floor(money / 2);
}

/**
 * Classic fallback attack triggered automatically when all moves reach 0 PP.
 */
export const STRUGGLE_MOVE: VectormonMove = {
  id: 'struggle',
  name: 'Struggle',
  type: 'STRIKE',
  power: 50,
  accuracy: 100,
  maxPp: 99,
};

export interface WaypointRouteResult {
  path: string[];
  hops: number;
  nextMapId: string | null;
  nextWarp: MapWarp | null;
  direction: FacingDir | null;
}

export function getWarpDirection(map: VectormonMapDef, warp: MapWarp): FacingDir {
  if (warp.x <= 0) return 'left';
  if (warp.x >= map.width - 1) return 'right';
  if (warp.y <= 0) return 'up';
  if (warp.y >= map.height - 1) return 'down';
  const cx = (map.width - 1) / 2;
  const cy = (map.height - 1) / 2;
  const dx = warp.x - cx;
  const dy = warp.y - cy;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'down' : 'up';
}

/**
 * Shortest-path BFS across all connected Vectormon maps for the World Map Waypoint system.
 */
export function findWaypointRoute(
  fromMapId: string,
  toMapId: string,
  maps: Record<string, VectormonMapDef>,
): WaypointRouteResult | null {
  if (!maps[fromMapId] || !maps[toMapId]) return null;
  if (fromMapId === toMapId) {
    return { path: [fromMapId], hops: 0, nextMapId: null, nextWarp: null, direction: null };
  }

  const queue: string[][] = [[fromMapId]];
  const visited = new Set<string>([fromMapId]);

  while (queue.length > 0) {
    const curPath = queue.shift()!;
    const curId = curPath[curPath.length - 1];
    const curMap = maps[curId];
    if (!curMap) continue;

    for (const warp of curMap.warps) {
      if (visited.has(warp.toMap) || !maps[warp.toMap]) continue;
      const nextPath = [...curPath, warp.toMap];
      if (warp.toMap === toMapId) {
        const startMap = maps[fromMapId];
        const nextMapId = nextPath[1] ?? null;
        const firstWarp = startMap.warps.find((w) => w.toMap === nextMapId) ?? null;
        return {
          path: nextPath,
          hops: nextPath.length - 1,
          nextMapId,
          nextWarp: firstWarp,
          direction: firstWarp ? getWarpDirection(startMap, firstWarp) : null,
        };
      }
      visited.add(warp.toMap);
      queue.push(nextPath);
    }
  }
  return null;
}

export function formatDirArrow(dir: FacingDir | null): string {
  if (dir === 'up') return '↑N';
  if (dir === 'down') return '↓S';
  if (dir === 'left') return '←W';
  if (dir === 'right') return '→E';
  return '●';
}
