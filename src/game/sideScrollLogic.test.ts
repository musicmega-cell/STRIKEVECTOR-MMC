import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_CATALOG } from './bossCatalog.ts';
import {
  buildMegaSonicStages,
  computeBossArenaCamera,
  computeStageClearBonus,
  formatSpeedrunTime,
  generateStageLayout,
  getMegaSonicTransform,
  getWeaponUpgradeSpec,
  MEGA_SONIC_HEROES,
  rollMegaSonicDrops,
  stepDropMagnet,
  stepJumpAndFlight,
} from './sideScrollLogic.ts';

describe('Mega & Sonic Boss Rush Side-Scrolling Logic', () => {
  it('generates one uniquely themed stage and boss OST for all 323 custom bosses', () => {
    const stages = buildMegaSonicStages();
    assert.equal(stages.length, BOSS_CATALOG.length);
    assert.equal(stages.length, 323);

    const seenIds = new Set<string>();
    for (let i = 0; i < stages.length; i++) {
      const s = stages[i];
      assert.equal(s.stageNumber, i + 1);
      assert.ok(s.boss.id);
      assert.ok(!seenIds.has(s.boss.id), `duplicate boss stage ${s.boss.id}`);
      seenIds.add(s.boss.id);
      assert.ok(s.bossTrack.title.length > 0);
      assert.ok(s.bossHp > 200);
    }
  });

  it('builds longer procedurally varied side-scrolling layouts with bounce springs, speed zones, rings, and bouncing slimes', () => {
    const stages = buildMegaSonicStages();
    const layoutA = generateStageLayout(stages[0], 'medium');
    const layoutB = generateStageLayout(stages[1], 'medium');
    const layoutC = generateStageLayout(stages[2], 'medium');

    for (const layout of [layoutA, layoutB, layoutC]) {
      assert.ok(layout.gateX >= 4200, `expected longer course, got gateX=${layout.gateX}`);
      assert.ok(layout.platforms.length >= 14);
      assert.ok(layout.springs.length >= 4);
      assert.ok(layout.boostPads.length >= 3);
      assert.ok(layout.rings.length >= 20);
      assert.ok(layout.slimes.length >= 12);
      assert.ok(layout.gateX < layout.arenaLeft);
      assert.ok(layout.arenaLeft < layout.arenaRight);
    }

    // Distinct acts must produce genuinely different procedural geometry
    const sig = (l: typeof layoutA) =>
      `${l.gateX}|${l.platforms.slice(0, 6).map((p) => `${p.x}:${p.y}`).join(',')}|${l.springs.map((s) => `${s.x}:${s.y}`).join(',')}`;
    assert.notEqual(sig(layoutA), sig(layoutB));
    assert.notEqual(sig(layoutB), sig(layoutC));
  });

  it('supports jump and hold-jump short flight with fuel drain and ground recharge', () => {
    const hero = MEGA_SONIC_HEROES.mega;

    // Initial jump from ground
    const jumpOut = stepJumpAndFlight({
      grounded: true,
      vy: 0,
      jumpHeld: true,
      jumpJustPressed: true,
      coyoteTimer: 0.1,
      flightFuel: hero.flightMaxFuel,
      maxFlightFuel: hero.flightMaxFuel,
      jumpVelocity: hero.jumpVelocity,
      flightLiftAccel: hero.flightLiftAccel,
      flightMaxUpSpeed: hero.flightMaxUpSpeed,
      gravity: 1650,
      dt: 0.016,
    });
    assert.equal(jumpOut.didJump, true);
    assert.ok(jumpOut.vy < -500);

    // Holding jump while airborne and descending engages flight and burns fuel
    const flyOut = stepJumpAndFlight({
      grounded: false,
      vy: 80,
      jumpHeld: true,
      jumpJustPressed: false,
      coyoteTimer: 0,
      flightFuel: 1.0,
      maxFlightFuel: hero.flightMaxFuel,
      jumpVelocity: hero.jumpVelocity,
      flightLiftAccel: hero.flightLiftAccel,
      flightMaxUpSpeed: hero.flightMaxUpSpeed,
      gravity: 1650,
      dt: 0.1,
    });
    assert.equal(flyOut.isFlying, true);
    assert.ok(flyOut.vy < 80, 'hold-jump flight should lift player upward');
    assert.ok(flyOut.flightFuel < 1.0, 'flight should consume fuel');

    // Landing recharges fuel
    const landOut = stepJumpAndFlight({
      grounded: true,
      vy: 0,
      jumpHeld: false,
      jumpJustPressed: false,
      coyoteTimer: 0,
      flightFuel: 0.2,
      maxFlightFuel: hero.flightMaxFuel,
      jumpVelocity: hero.jumpVelocity,
      flightLiftAccel: hero.flightLiftAccel,
      flightMaxUpSpeed: hero.flightMaxUpSpeed,
      gravity: 1650,
      dt: 0.2,
    });
    assert.ok(landOut.flightFuel > 0.2);
  });

  it('scales weapon upgrades and DBZ transformations smoothly', () => {
    const lv1Mega = getWeaponUpgradeSpec('mega', 1);
    const lv8Mega = getWeaponUpgradeSpec('mega', 8);
    assert.ok(lv8Mega.damage > lv1Mega.damage * 3);
    assert.ok(lv8Mega.projectileCount > lv1Mega.projectileCount);

    const lv1Sonic = getWeaponUpgradeSpec('sonic', 1);
    const lv8Sonic = getWeaponUpgradeSpec('sonic', 8);
    assert.ok(lv8Sonic.blastRadius > lv1Sonic.blastRadius * 3);

    const baseForm = getMegaSonicTransform({ kills: 0, stagesCleared: 0, weaponLevel: 1, bossesSlain: 0 });
    const highForm = getMegaSonicTransform({ kills: 120, stagesCleared: 14, weaponLevel: 8, bossesSlain: 14 });
    assert.equal(baseForm.tier, 1);
    assert.equal(highForm.tier, 10);
  });

  it('drops items occasionally from minions and always multiples from bosses', () => {
    const noDrop = rollMegaSonicDrops({ isBoss: false, rngValue: 0.75, playerHpRatio: 0.9, weaponLevel: 1 });
    assert.equal(noDrop.length, 0);

    const minionDrop = rollMegaSonicDrops({ isBoss: false, rngValue: 0.08, playerHpRatio: 0.4, weaponLevel: 1 });
    assert.equal(minionDrop.length, 1);

    const bossDrops = rollMegaSonicDrops({ isBoss: true, rngValue: 0.5, playerHpRatio: 0.5, weaponLevel: 3 });
    assert.ok(bossDrops.length >= 4, 'boss must always drop multiple upgrades');
    assert.ok(bossDrops.includes('weapon_up'));
    assert.ok(bossDrops.includes('health_pack') || bossDrops.includes('mega_heal'));
  });

  it('formats speedrun splits cleanly and awards S+ rank under par with no hit', () => {
    assert.equal(formatSpeedrunTime(65.42), '01:05.42');
    const clear = computeStageClearBonus({
      stageNumber: 1,
      clearTimeSec: 18.5,
      parTimeSec: 28,
      tookDamage: false,
    });
    assert.equal(clear.rank, 'S+');
    assert.ok(clear.parDeltaSec < 0);
    assert.ok(clear.timeBonus > 350);
    assert.ok(clear.noHitBonus >= 400);
  });

  it('centers the boss arena with both left/right borders and boss spawn visible on screen', () => {
    const stage = buildMegaSonicStages()[0];
    const layout = generateStageLayout(stage, 'easy');
    for (const [vw, vh] of [
      [1440, 900],
      [1280, 720],
      [1024, 768],
      [390, 844],
    ]) {
      const cam = computeBossArenaCamera({
        canvasWidth: vw,
        canvasHeight: vh,
        arenaLeft: layout.arenaLeft,
        arenaRight: layout.arenaRight,
      });
      const bossSpawnX = layout.arenaRight - 140;
      assert.ok(layout.arenaLeft - 18 >= cam.camX, `left border visible at ${vw}x${vh}`);
      assert.ok(layout.arenaRight + 18 <= cam.camX + cam.viewW, `right border visible at ${vw}x${vh}`);
      assert.ok(bossSpawnX >= cam.camX && bossSpawnX <= cam.camX + cam.viewW, `boss spawn visible at ${vw}x${vh}`);
    }
  });

  it('auto-vacuums boss drops across the full arena when forceVacuum is enabled', () => {
    const normalIdle = stepDropMagnet({
      px: 2550,
      py: 540,
      x: 3100,
      y: 540,
      magnetRadius: 220,
      forceVacuum: false,
      dt: 0.1,
    });
    assert.equal(normalIdle.pulling, false);
    assert.equal(normalIdle.x, 3100);

    const bossVacuum = stepDropMagnet({
      px: 2550,
      py: 540,
      x: 3100,
      y: 540,
      magnetRadius: 220,
      forceVacuum: true,
      dt: 0.25,
    });
    assert.equal(bossVacuum.pulling, true);
    assert.ok(bossVacuum.x < 3100 && bossVacuum.dist < 550);
  });
});
