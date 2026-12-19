import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  VS_MAX_RUN_SECONDS,
  VS_SWARM_CHANCE,
  computeFurthestOnScreenSpawn,
  computeVsSpawnDirector,
  rollVsSwarmEvent,
  stepMagnetPickup,
} from './vsHelpers.ts';

describe('Vampire Survivors spawn & magnet helpers', () => {
  it('spawns initial enemies on the furthest visible screen edges', () => {
    const worldW = 1024;
    const worldH = 576;
    const radius = 16;

    // Cardinal & diagonal rays should land right inside the outer screen perimeter
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const pos = computeFurthestOnScreenSpawn({
        px: 0,
        py: 0,
        angle,
        worldViewWidth: worldW,
        worldViewHeight: worldH,
        enemyRadius: radius,
      });

      const dx = Math.abs(pos.x);
      const dy = Math.abs(pos.y);
      assert.ok(dx <= worldW / 2 - 20, `x=${pos.x} should stay on screen`);
      assert.ok(dy <= worldH / 2 - 20, `y=${pos.y} should stay on screen`);

      // Either x or y must lie right against the far screen edge inset
      const onHorizontalEdge = Math.abs(dx - (worldW / 2 - (radius + 8))) < 1;
      const onVerticalEdge = Math.abs(dy - (worldH / 2 - (radius + 8))) < 1;
      assert.ok(onHorizontalEdge || onVerticalEdge, 'spawn must reach furthest visible screen border');
    }
  });

  it('respects corridor vertical clamping while keeping horizontal distance max', () => {
    const pos = computeFurthestOnScreenSpawn({
      px: 100,
      py: 0,
      angle: Math.PI / 3,
      worldViewWidth: 1024,
      worldViewHeight: 576,
      enemyRadius: 16,
      isCorridor: true,
    });
    assert.ok(Math.abs(pos.x - 100) > 450);
    assert.ok(pos.y >= -195 && pos.y <= 195);
  });

  it('magnetizes and pulls XP/items strongly within wide magnet radius', () => {
    const res = stepMagnetPickup({
      px: 0,
      py: 0,
      x: 190,
      y: 0,
      magnetized: false,
      magnetRadius: 215,
      isChest: false,
      dt: 0.05,
    });
    assert.equal(res.magnetized, true);
    assert.ok(res.x < 190, 'pickup should be pulled toward player');
    assert.ok(res.pullStrength >= 1);
  });

  it('never magnetizes treasure chests', () => {
    const res = stepMagnetPickup({
      px: 0,
      py: 0,
      x: 80,
      y: 0,
      magnetized: false,
      magnetRadius: 250,
      isChest: true,
      dt: 0.05,
    });
    assert.equal(res.magnetized, false);
    assert.equal(res.x, 80);
  });

  it('ramps minion, mini-boss, and major boss spawns continuously up to 15:00 max', () => {
    assert.equal(VS_MAX_RUN_SECONDS, 900);
    const early = computeVsSpawnDirector({
      elapsedSeconds: 30,
      durationSeconds: 900,
      baseBossFrequencySec: 90,
      curse: 1,
    });
    const mid = computeVsSpawnDirector({
      elapsedSeconds: 420,
      durationSeconds: 900,
      baseBossFrequencySec: 90,
      curse: 1,
    });
    const late = computeVsSpawnDirector({
      elapsedSeconds: 870,
      durationSeconds: 900,
      baseBossFrequencySec: 90,
      curse: 1,
    });

    assert.ok(mid.spawnRatePerSec > early.spawnRatePerSec * 2, 'mid-game spawn rate should escalate sharply');
    assert.ok(late.spawnRatePerSec > mid.spawnRatePerSec * 1.5, 'late-game spawn rate should keep ramping');
    assert.ok(mid.maxEnemies > early.maxEnemies && late.maxEnemies > mid.maxEnemies);
    assert.ok(late.miniBossIntervalSec < early.miniBossIntervalSec);
    assert.ok(late.miniBossBatchCount > early.miniBossBatchCount);
    assert.ok(late.majorBossIntervalSec < mid.majorBossIntervalSec && mid.majorBossIntervalSec < early.majorBossIntervalSec);
    assert.ok(late.majorBossBatchCount > early.majorBossBatchCount);
    assert.equal(late.threatLevel, 15);
  });

  it('clamps elapsedSeconds beyond max run duration at the 15-minute ceiling', () => {
    const atCap = computeVsSpawnDirector({
      elapsedSeconds: 900,
      durationSeconds: 1800,
      baseBossFrequencySec: 90,
      curse: 1,
    });
    const pastCap = computeVsSpawnDirector({
      elapsedSeconds: 1500,
      durationSeconds: 1800,
      baseBossFrequencySec: 90,
      curse: 1,
    });
    assert.equal(atCap.progress, 1);
    assert.equal(pastCap.spawnRatePerSec, atCap.spawnRatePerSec);
    assert.equal(pastCap.maxEnemies, atCap.maxEnemies);
  });

  it('triggers SWARM! rarely after eligible minute ramp points', () => {
    assert.equal(rollVsSwarmEvent(1, 0.01, 0.5).trigger, false);
    assert.equal(rollVsSwarmEvent(5, VS_SWARM_CHANCE + 0.01, 0.5).trigger, false);

    const swarm = rollVsSwarmEvent(6, VS_SWARM_CHANCE - 0.05, 0.4);
    assert.equal(swarm.trigger, true);
    assert.ok(swarm.delaySec >= 2.5 && swarm.delaySec <= 6.0);
    assert.ok(swarm.bonusCount >= 16 && swarm.bonusCount <= 26);
  });
});
