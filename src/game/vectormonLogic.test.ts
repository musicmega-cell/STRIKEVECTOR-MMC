import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BOSS_CATALOG } from './bossCatalog.ts';
import {
  STARTER_SPECIES,
  VECTORMON_DEX,
  VECTORMON_ITEMS,
  VECTORMON_MOVES,
  VECTORMON_SPECIES_MAP,
  VECTORMON_TOWNS,
  WORLD_MAP_NODES,
  WORLD_MAP_NODE_BY_ID,
} from './vectormonData.ts';
import {
  STRUGGLE_MOVE,
  attemptCatch,
  calculateMoveDamage,
  computeBadgeMultiplier,
  computeBlackoutMoneyLoss,
  computeCritChance,
  computeEffectiveSpeed,
  computeStatusChipDamage,
  createVectormonInstance,
  findWaypointRoute,
  formatDirArrow,
  getTypeEffectiveness,
  grantXpToInstance,
  healPartyFull,
} from './vectormonLogic.ts';
import { ALL_MAP_IDS, VECTORMON_MAPS, isLedgeTile, isSolidTile } from './vectormonWorld.ts';

function getReachableTiles(
  mapId: string,
  startX: number,
  startY: number,
): Set<string> {
  const map = VECTORMON_MAPS[mapId];
  const seen = new Set<string>();
  const key = (x: number, y: number) => `${x},${y}`;
  const queue: [number, number][] = [[startX, startY]];
  seen.add(key(startX, startY));

  while (queue.length > 0) {
    const [x, y] = queue.shift()!;
    const dirs: [number, number][] = [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ];
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) continue;
      const tile = map.tiles[ny][nx];
      if (isLedgeTile(tile)) {
        // One-way cliff ledge hop only works going south (dy === 1)
        if (dx === 0 && dy === 1 && ny + 1 < map.height && !isSolidTile(map.tiles[ny + 1][nx])) {
          const lk = key(nx, ny + 1);
          if (!seen.has(lk)) {
            seen.add(lk);
            queue.push([nx, ny + 1]);
          }
        }
        continue;
      }
      if (isSolidTile(tile)) continue;
      const nk = key(nx, ny);
      if (!seen.has(nk)) {
        seen.add(nk);
        queue.push([nx, ny]);
      }
    }
  }
  return seen;
}

describe('Vectormon RPG Data & World', () => {
  it('indexes every STRIKEVECTOR boss into the VectorDex with valid stats and moves', () => {
    assert.equal(VECTORMON_DEX.length, BOSS_CATALOG.length);
    assert.equal(VECTORMON_DEX.length, 323);
    for (const sp of VECTORMON_DEX) {
      assert.ok(sp.name.length > 0);
      assert.ok(sp.baseHp >= 40 && sp.baseAtk >= 40);
      assert.ok(sp.movePool.length >= 4);
      for (const mId of sp.movePool) {
        assert.ok(VECTORMON_MOVES[mId], `missing move ${mId} for ${sp.id}`);
      }
    }
  });

  it('defines 3 distinct starters forming Blaze / Volt / Frost triangle and 10 themed towns', () => {
    assert.equal(STARTER_SPECIES.length, 3);
    assert.equal(STARTER_SPECIES[0].type, 'BLAZE');
    assert.equal(STARTER_SPECIES[1].type, 'VOLT');
    assert.equal(STARTER_SPECIES[2].type, 'FROST');

    assert.equal(VECTORMON_TOWNS.length, 10);
    const seenBadges = new Set<string>();
    for (const t of VECTORMON_TOWNS) {
      assert.ok(!seenBadges.has(t.badgeId), `duplicate badge ${t.badgeId}`);
      seenBadges.add(t.badgeId);
      assert.ok(VECTORMON_SPECIES_MAP[t.leaderBossId], `missing gym leader boss ${t.leaderBossId}`);
    }
  });

  it('builds all 42 connected maps with valid warp destinations and starter/center/gym NPCs', () => {
    // 3 start maps + 10 towns + 9 routes + 10 centers + 10 gyms = 42
    assert.equal(ALL_MAP_IDS.length, 42);
    for (const map of Object.values(VECTORMON_MAPS)) {
      assert.equal(map.tiles.length, map.height);
      assert.equal(map.tiles[0].length, map.width);
      for (const warp of map.warps) {
        const dest = VECTORMON_MAPS[warp.toMap];
        assert.ok(dest, `broken warp from ${map.id} -> ${warp.toMap}`);
        assert.ok(
          warp.toX >= 0 && warp.toX < dest.width && warp.toY >= 0 && warp.toY < dest.height,
          `out-of-bounds warp target ${map.id} -> ${warp.toMap} (${warp.toX},${warp.toY})`,
        );
        assert.ok(
          !isSolidTile(dest.tiles[warp.toY][warp.toX]),
          `warp lands on solid tile ${dest.id} (${warp.toX},${warp.toY}): ${dest.tiles[warp.toY][warp.toX]}`,
        );
      }
    }

    const lab = VECTORMON_MAPS.prof_lab;
    assert.ok(lab.npcs.some((n) => n.role === 'prof_mon'));
    assert.ok(lab.npcs.some((n) => n.role === 'rival'));
    assert.equal(lab.npcs.filter((n) => n.role === 'starter_ball').length, 3);

    const home = VECTORMON_MAPS.home_downstairs;
    assert.ok(home.npcs.some((n) => n.role === 'mom'));

    for (let i = 1; i <= 10; i += 1) {
      const center = VECTORMON_MAPS[`center_${i}`];
      assert.ok(center.npcs.some((n) => n.role === 'nurse'), `missing nurse in center_${i}`);
      assert.ok(center.npcs.some((n) => n.role === 'mart'), `missing mart in center_${i}`);
      const gym = VECTORMON_MAPS[`gym_${i}`];
      assert.ok(gym.npcs.some((n) => n.role === 'gym_leader'), `missing leader in gym_${i}`);
    }
  });

  it('completes a full tile-level BFS playthrough from bedroom across all 42 maps, ledges, items, and gym leaders', () => {
    // Verify every single ledge has a valid walkable landing tile 1 tile south
    for (const map of Object.values(VECTORMON_MAPS)) {
      for (let y = 0; y < map.height; y += 1) {
        for (let x = 0; x < map.width; x += 1) {
          if (isLedgeTile(map.tiles[y][x])) {
            assert.ok(
              y + 1 < map.height && !isSolidTile(map.tiles[y + 1][x]),
              `unsafe ledge without walkable south landing on ${map.id} at (${x},${y})`,
            );
          }
        }
      }
      // Verify every item_ball sits on a walkable non-solid tile
      for (const npc of map.npcs) {
        if (npc.role === 'item_ball') {
          assert.ok(
            !isSolidTile(map.tiles[npc.y][npc.x]),
            `item_ball ${npc.id} sits on solid tile on ${map.id} (${npc.x},${npc.y}): ${map.tiles[npc.y][npc.x]}`,
          );
          assert.ok(npc.itemReward && VECTORMON_ITEMS[npc.itemReward.itemId], `bad reward on ${npc.id}`);
        }
      }
    }

    // Simulate full tile-level BFS traversal starting in player bedroom at (3,3)
    const visitedMaps = new Set<string>();
    const mapQueue: { mapId: string; x: number; y: number }[] = [{ mapId: 'bedroom', x: 3, y: 3 }];
    visitedMaps.add('bedroom');
    let reachableItemBalls = 0;
    let reachableGymLeaders = 0;

    while (mapQueue.length > 0) {
      const { mapId, x, y } = mapQueue.shift()!;
      const map = VECTORMON_MAPS[mapId];
      const tiles = getReachableTiles(mapId, x, y);

      // Count reachable item balls and gym leaders (adjacent tile reachable)
      for (const npc of map.npcs) {
        const adj =
          tiles.has(`${npc.x},${npc.y}`) ||
          tiles.has(`${npc.x - 1},${npc.y}`) ||
          tiles.has(`${npc.x + 1},${npc.y}`) ||
          tiles.has(`${npc.x},${npc.y - 1}`) ||
          tiles.has(`${npc.x},${npc.y + 1}`);
        if (npc.role === 'item_ball') {
          assert.ok(adj, `item_ball ${npc.id} unreachable in ${mapId}`);
          reachableItemBalls += 1;
        }
        if (npc.role === 'gym_leader') {
          assert.ok(adj, `gym_leader ${npc.id} unreachable in ${mapId}`);
          reachableGymLeaders += 1;
        }
      }

      // Check bidirectional warps + enqueue reachable exit warps
      for (const warp of map.warps) {
        if (!tiles.has(`${warp.x},${warp.y}`)) {
          assert.fail(`warp (${warp.x},${warp.y}) -> ${warp.toMap} unreachable inside ${mapId}`);
        }
        const dest = VECTORMON_MAPS[warp.toMap];
        assert.ok(
          dest.warps.some((dw) => dw.toMap === mapId),
          `one-way warp from ${mapId} -> ${warp.toMap} has no return warp`,
        );
        if (!visitedMaps.has(warp.toMap)) {
          visitedMaps.add(warp.toMap);
          mapQueue.push({ mapId: warp.toMap, x: warp.toX, y: warp.toY });
        }
      }
    }

    assert.equal(visitedMaps.size, 42, 'not all 42 maps reachable from bedroom!');
    assert.equal(reachableGymLeaders, 10, 'expected all 10 gym leaders reachable');
    assert.ok(reachableItemBalls >= 18, `expected ground item balls across towns/routes, got ${reachableItemBalls}`);
  });

  it('validates the 19-node World Map graph and BFS Waypoint routing from Town 1 to every town and route', () => {
    assert.equal(WORLD_MAP_NODES.length, 19); // 10 towns + 9 routes
    for (const node of WORLD_MAP_NODES) {
      assert.ok(VECTORMON_MAPS[node.mapId], `world node missing map ${node.mapId}`);
      assert.ok(node.x >= 20 && node.x <= 300 && node.y >= 30 && node.y <= 194, `node ${node.mapId} out of map bounds`);
      for (const nb of node.neighbors) {
        assert.ok(WORLD_MAP_NODE_BY_ID[nb], `invalid neighbor ${nb} on ${node.mapId}`);
      }
      const routeFromStart = findWaypointRoute('town_1', node.mapId, VECTORMON_MAPS);
      assert.ok(routeFromStart, `no waypoint path from town_1 to ${node.mapId}`);
      assert.equal(routeFromStart.path[0], 'town_1');
      assert.equal(routeFromStart.path[routeFromStart.path.length - 1], node.mapId);
    }

    const rToTown10 = findWaypointRoute('town_1', 'town_10', VECTORMON_MAPS);
    assert.ok(rToTown10 && rToTown10.hops === 18); // 9 routes + 9 towns
    assert.equal(rToTown10.direction, 'right');
    assert.equal(formatDirArrow(rToTown10.direction), '→E');

    const interiorToTown2 = findWaypointRoute('bedroom', 'town_2', VECTORMON_MAPS);
    assert.ok(interiorToTown2 && interiorToTown2.nextMapId === 'home_downstairs');
  });

  it('computes Gen 1 battle mechanics: speed crits, status effects, BRN penalty, catch bonus, badge boost, and leveling', () => {
    assert.ok(getTypeEffectiveness('BLAZE', 'FROST') > 1);
    assert.ok(getTypeEffectiveness('VOLT', 'CYBER') > 1);
    assert.ok(getTypeEffectiveness('FROST', 'STEEL') < 1);

    // Gen 1 speed-based critical hit scaling
    assert.ok(computeCritChance(120) > computeCritChance(40));
    assert.ok(computeCritChance(10) >= 0.04 && computeCritChance(999) <= 0.24);

    const a = createVectormonInstance(STARTER_SPECIES[0], 10, VECTORMON_MOVES, 'a');
    const b = createVectormonInstance(STARTER_SPECIES[2], 10, VECTORMON_MOVES, 'b');

    // Status effects: PRZ cuts effective speed; chip damage ticks only for PSN/BRN
    const normalSpd = computeEffectiveSpeed(a);
    a.status = 'PRZ';
    assert.ok(computeEffectiveSpeed(a) < normalSpd);
    assert.equal(computeStatusChipDamage(a), 0);
    a.status = null;
    assert.equal(computeStatusChipDamage(b), 0);
    b.status = 'PSN';
    assert.ok(computeStatusChipDamage(b) >= 1);
    b.status = 'BRN';
    assert.ok(computeStatusChipDamage(b) >= 1);
    b.status = null;

    const dmg = calculateMoveDamage(
      a,
      STARTER_SPECIES[0],
      b,
      STARTER_SPECIES[2],
      VECTORMON_MOVES.ember_dash,
      () => 0.5,
    );
    assert.ok(dmg.hit && dmg.damage > 0 && dmg.effectiveness > 1);

    // BRN cuts attacker's physical damage
    a.status = 'BRN';
    const burnedDmg = calculateMoveDamage(
      a,
      STARTER_SPECIES[0],
      b,
      STARTER_SPECIES[2],
      VECTORMON_MOVES.ember_dash,
      () => 0.5,
    );
    assert.ok(burnedDmg.damage < dmg.damage);
    a.status = null;

    // Heal party clears status conditions too
    a.status = 'PSN';
    a.hp = 1;
    healPartyFull([a]);
    assert.equal(a.hp, a.maxHp);
    assert.equal(a.status, null);

    const boosted = calculateMoveDamage(
      a,
      STARTER_SPECIES[0],
      b,
      STARTER_SPECIES[2],
      VECTORMON_MOVES.ember_dash,
      () => 0.5,
      computeBadgeMultiplier(10),
    );
    assert.ok(boosted.damage > dmg.damage);
    assert.equal(computeBadgeMultiplier(0), 1);
    assert.equal(computeBlackoutMoneyLoss(1000), 500);
    assert.equal(STRUGGLE_MOVE.power, 50);

    // Status bonus improves catch chance
    b.hp = Math.round(b.maxHp * 0.4);
    const cleanCatch = attemptCatch(b, STARTER_SPECIES[2], 1.0, () => 0.55);
    b.status = 'PRZ';
    const statusCatch = attemptCatch(b, STARTER_SPECIES[2], 1.0, () => 0.55);
    assert.ok(statusCatch.shakes >= cleanCatch.shakes);

    b.hp = 1;
    const catchRes = attemptCatch(b, STARTER_SPECIES[2], 2.0, () => 0.1);
    assert.equal(catchRes.caught, true);
    assert.equal(catchRes.shakes, 3);

    const lvRes = grantXpToInstance(a, STARTER_SPECIES[0], 1500);
    assert.ok(lvRes.leveledUp >= 1 && a.level > 10 && lvRes.hpGain > 0);
  });
});
