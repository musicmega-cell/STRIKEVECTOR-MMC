export type DifficultyId = 'easy' | 'medium' | 'hard' | 'impossible';

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  tagline: string;
  enemyHpMult: number;
  enemyDmgMult: number;
  enemyTempoMult: number;
  scoreMult: number;
  eliteBias: number;
  accentHex: string;
}

export const DIFFICULTY_CONFIGS: DifficultyConfig[] = [
  {
    id: 'easy',
    label: 'Easy',
    tagline: 'Original StrikeVector baseline HP & damage',
    enemyHpMult: 1.0,
    enemyDmgMult: 1.0,
    enemyTempoMult: 1.0,
    scoreMult: 1.0,
    eliteBias: 0,
    accentHex: '#34d399',
  },
  {
    id: 'medium',
    label: 'Medium',
    tagline: '+35% enemy HP, +25% enemy damage, brisker windups',
    enemyHpMult: 1.35,
    enemyDmgMult: 1.25,
    enemyTempoMult: 1.08,
    scoreMult: 1.2,
    eliteBias: 0.08,
    accentHex: '#38bdf8',
  },
  {
    id: 'hard',
    label: 'Hard',
    tagline: '+85% enemy HP, +60% damage, aggressive elites',
    enemyHpMult: 1.85,
    enemyDmgMult: 1.6,
    enemyTempoMult: 1.18,
    scoreMult: 1.45,
    eliteBias: 0.18,
    accentHex: '#f59e0b',
  },
  {
    id: 'impossible',
    label: 'Impossible',
    tagline: '+165% enemy HP, +115% damage, relentless AI',
    enemyHpMult: 2.65,
    enemyDmgMult: 2.15,
    enemyTempoMult: 1.28,
    scoreMult: 1.85,
    eliteBias: 0.3,
    accentHex: '#ef4444',
  },
];

export function getDifficultyConfig(id?: DifficultyId): DifficultyConfig {
  return DIFFICULTY_CONFIGS.find((d) => d.id === id) ?? DIFFICULTY_CONFIGS[0];
}

/**
 * Progressive threat scaling every 5 and 8 levels/stages alternating:
 * Thresholds: 5 (+5), 13 (+8), 18 (+5), 26 (+8), 31 (+5), 39 (+8), ...
 * Each tier grants +5% HP and +7% Damage with zero speed bump.
 */
export function getThreatTierThresholds(upToLevel: number): number[] {
  const thresholds: number[] = [];
  let cursor = 0;
  let stepFive = true;
  while (cursor <= upToLevel + 15) {
    cursor += stepFive ? 5 : 8;
    stepFive = !stepFive;
    thresholds.push(cursor);
  }
  return thresholds;
}

export function getThreatTierCount(levelOrStage: number): number {
  if (levelOrStage < 5) return 0;
  let tier = 0;
  let cursor = 0;
  let stepFive = true;
  while (true) {
    cursor += stepFive ? 5 : 8;
    stepFive = !stepFive;
    if (levelOrStage >= cursor) {
      tier += 1;
    } else {
      break;
    }
  }
  return tier;
}

export function isThreatTierMilestone(levelOrStage: number): boolean {
  if (levelOrStage < 5) return false;
  let cursor = 0;
  let stepFive = true;
  while (cursor < levelOrStage) {
    cursor += stepFive ? 5 : 8;
    stepFive = !stepFive;
    if (cursor === levelOrStage) return true;
  }
  return false;
}

export function getThreatTierMultipliers(levelOrStage: number): {
  tier: number;
  hpMult: number;
  dmgMult: number;
} {
  const tier = getThreatTierCount(levelOrStage);
  return {
    tier,
    hpMult: Math.pow(1.05, tier),
    dmgMult: Math.pow(1.07, tier),
  };
}

export type DarkSoulsControlScheme = 'souls_shoulder' | 'classic_backstep';
export type DarkSoulsDodgeStyle = 'jump_back_only' | 'backstep_and_roll';

export interface DarkSoulsControlsConfig {
  scheme: DarkSoulsControlScheme;
  dodgeStyle: DarkSoulsDodgeStyle;
  autoFaceEnemy: boolean;
  flaskKey: 'KeyQ' | 'KeyR' | 'KeyU';
}

export const DEFAULT_DARK_SOULS_CONTROLS: DarkSoulsControlsConfig = {
  scheme: 'souls_shoulder',
  dodgeStyle: 'jump_back_only',
  autoFaceEnemy: true,
  flaskKey: 'KeyQ',
};
