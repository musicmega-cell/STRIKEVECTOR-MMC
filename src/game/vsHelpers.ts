export interface ScreenSpawnPos {
  x: number;
  y: number;
}

/**
 * Computes an initial enemy spawn coordinate as far as possible on screen
 * from (px, py) while staying fully inside the visible viewport bounds.
 */
export function computeFurthestOnScreenSpawn(params: {
  px: number;
  py: number;
  angle: number;
  worldViewWidth: number;
  worldViewHeight: number;
  enemyRadius: number;
  isCorridor?: boolean;
}): ScreenSpawnPos {
  const {
    px,
    py,
    angle,
    worldViewWidth,
    worldViewHeight,
    enemyRadius,
    isCorridor = false,
  } = params;

  const inset = Math.max(12, enemyRadius + 8);
  const maxHalfW = Math.max(140, worldViewWidth / 2 - inset);
  const maxHalfH = Math.max(110, worldViewHeight / 2 - inset);

  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  if (isCorridor) {
    const side = cos >= 0 ? 1 : -1;
    const rawY = py + sin * Math.min(185, maxHalfH);
    return {
      x: px + side * maxHalfW,
      y: Math.max(-195, Math.min(195, rawY)),
    };
  }

  // Raycast from player center to the visible screen perimeter rectangle
  const tx = Math.abs(cos) > 0.0001 ? maxHalfW / Math.abs(cos) : Number.POSITIVE_INFINITY;
  const ty = Math.abs(sin) > 0.0001 ? maxHalfH / Math.abs(sin) : Number.POSITIVE_INFINITY;
  const rayDist = Math.min(tx, ty);

  return {
    x: px + cos * rayDist,
    y: py + sin * rayDist,
  };
}

export interface MagnetStepInput {
  px: number;
  py: number;
  x: number;
  y: number;
  magnetized: boolean;
  magnetRadius: number;
  isChest: boolean;
  dt: number;
}

export interface MagnetStepResult {
  x: number;
  y: number;
  magnetized: boolean;
  pullStrength: number; // 0 = idle, 0..1 = magnetic shimmer/drift, 1+ = active snap
  dist: number;
}

/**
 * Computes enlarged magnetic pickup attraction & smooth accelerating pull
 * for XP gems and item drops toward the player.
 */
export function stepMagnetPickup(input: MagnetStepInput): MagnetStepResult {
  const { px, py, x, y, magnetRadius, isChest, dt } = input;
  const dx = px - x;
  const dy = py - y;
  const dist = Math.hypot(dx, dy);

  if (isChest || dist <= 0.001) {
    return { x, y, magnetized: false, pullStrength: 0, dist };
  }

  const nx = dx / dist;
  const ny = dy / dist;

  let magnetized = input.magnetized;
  if (dist <= magnetRadius) {
    magnetized = true;
  }

  if (magnetized) {
    // Accelerating magnetic pull + subtle swirling tangent so gems/items curve cleanly into player
    const closeness = Math.max(0, 1 - dist / Math.max(120, magnetRadius * 1.4));
    const pullSpeed = 540 + closeness * 460 + Math.min(360, dist * 0.85);
    const tangentScale = dist > 55 ? 0.16 * (1 - closeness) : 0;
    const vx = (nx - ny * tangentScale) * pullSpeed;
    const vy = (ny + nx * tangentScale) * pullSpeed;
    const stepX = vx * dt;
    const stepY = vy * dt;
    const nextX = Math.hypot(stepX, stepY) >= dist ? px : x + stepX;
    const nextY = Math.hypot(stepX, stepY) >= dist ? py : y + stepY;
    return {
      x: nextX,
      y: nextY,
      magnetized: true,
      pullStrength: 1 + closeness,
      dist: Math.hypot(px - nextX, py - nextY),
    };
  }

  // Outer magnetic rim: gentle drift inward before full snap
  const outerRim = magnetRadius * 1.38;
  if (dist <= outerRim) {
    const rimRatio = 1 - (dist - magnetRadius) / Math.max(1, outerRim - magnetRadius);
    const driftSpeed = 65 + rimRatio * 145;
    const nextX = x + nx * driftSpeed * dt;
    const nextY = y + ny * driftSpeed * dt;
    return {
      x: nextX,
      y: nextY,
      magnetized: false,
      pullStrength: Math.max(0.15, rimRatio * 0.85),
      dist: Math.hypot(px - nextX, py - nextY),
    };
  }

  return { x, y, magnetized: false, pullStrength: 0, dist };
}

export const VS_MAX_RUN_SECONDS = 900; // 15:00 max run cap across all stages

export interface VsSpawnDirectorParams {
  elapsedSeconds: number;
  durationSeconds: number;
  baseBossFrequencySec: number;
  isBossPantheon?: boolean;
  curse: number;
}

export interface VsSpawnDirectorState {
  progress: number;
  threatLevel: number;
  spawnRatePerSec: number;
  maxEnemies: number;
  burstCount: number;
  miniBossIntervalSec: number;
  miniBossBatchCount: number;
  majorBossIntervalSec: number;
  majorBossBatchCount: number;
  maxConcurrentBosses: number;
  hordeSurgeSize: number;
}

/**
 * Computes continuous escalating enemy & boss spawn pressure across a run (up to 15:00 max)
 * so mid/late-game power-ups, evolutions, and Ascension forms stay challenged.
 */
export function computeVsSpawnDirector(params: VsSpawnDirectorParams): VsSpawnDirectorState {
  const safeDuration = Math.min(VS_MAX_RUN_SECONDS, Math.max(60, params.durationSeconds));
  const clampedElapsed = Math.max(0, Math.min(safeDuration, params.elapsedSeconds));
  const progress = clampedElapsed / safeDuration;

  // Map 0..duration onto an equivalent 0..15 min intensity curve so 10-min Pantheon peaks smoothly too.
  const effectiveMinute = progress * 15;
  const curseFactor = 0.85 + 0.15 * Math.max(0.5, params.curse);

  const spawnRatePerSec =
    (2.0 + effectiveMinute * 1.0 + Math.pow(effectiveMinute, 1.32) * 0.42) * curseFactor;
  const maxEnemies = Math.min(
    340,
    Math.round(42 + effectiveMinute * 17 + Math.pow(effectiveMinute, 1.25) * 3.0),
  );
  const burstCount = Math.min(4, 1 + Math.floor(effectiveMinute / 3.5));

  const baseMiniInterval = params.isBossPantheon ? 20 : 25;
  const miniBossIntervalSec = Math.max(7, baseMiniInterval * (1 - progress * 0.72));
  const miniBossBatchCount = Math.min(4, 1 + Math.floor(effectiveMinute / 4));

  const minBossInterval = params.isBossPantheon ? 14 : 18;
  const majorBossIntervalSec = Math.max(
    minBossInterval,
    params.baseBossFrequencySec * (1 - progress * 0.72),
  );
  const majorBossBatchCount =
    effectiveMinute >= 11 ? 3 : effectiveMinute >= 6 ? 2 : 1;
  const maxConcurrentBosses = Math.min(12, 6 + Math.floor(effectiveMinute / 2.5));

  const hordeSurgeSize = Math.min(28, Math.round(8 + effectiveMinute * 1.35));
  const threatLevel = Math.min(15, 1 + Math.floor(effectiveMinute));

  return {
    progress,
    threatLevel,
    spawnRatePerSec,
    maxEnemies,
    burstCount,
    miniBossIntervalSec,
    miniBossBatchCount,
    majorBossIntervalSec,
    majorBossBatchCount,
    maxConcurrentBosses,
    hordeSurgeSize,
  };
}

export const VS_SWARM_CHANCE = 0.2; // Uncommon: 20% chance after each eligible ramp point

export interface VsSwarmEventRoll {
  trigger: boolean;
  delaySec: number;
  bonusCount: number;
}

/**
 * Rolls whether a surprise "SWARM!" wave fires shortly after an enemy increase milestone.
 */
export function rollVsSwarmEvent(
  minute: number,
  rngChance: number,
  rngDelay = 0.5,
): VsSwarmEventRoll {
  if (minute < 2 || rngChance >= VS_SWARM_CHANCE) {
    return { trigger: false, delaySec: 0, bonusCount: 0 };
  }
  const safeDelay = Math.max(0, Math.min(1, rngDelay));
  return {
    trigger: true,
    delaySec: Number((2.5 + safeDelay * 3.5).toFixed(2)),
    bonusCount: Math.min(26, 12 + Math.floor(minute * 1.1)),
  };
}


