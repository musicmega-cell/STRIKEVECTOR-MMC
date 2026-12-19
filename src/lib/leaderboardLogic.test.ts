import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNextPlayerStats,
  defaultNicknameFromUser,
  getRunCollectionForMode,
  sanitizeNickname,
  sortLeaderboardEntries,
  validateRunSubmission,
} from './leaderboardLogic';

test('sanitizeNickname enforces length, trimming, and allowed character pattern', () => {
  assert.equal(sanitizeNickname('  Ace  Vector '), 'Ace Vector');
  assert.equal(sanitizeNickname('A'), null);
  assert.equal(sanitizeNickname('A'.repeat(21)), null);
  assert.equal(sanitizeNickname('Bad<Script>'), null);
  assert.equal(sanitizeNickname('Strike_99-X'), 'Strike_99-X');
});

test('defaultNicknameFromUser derives safe callsign from displayName or email', () => {
  assert.equal(defaultNicknameFromUser('pilot@example.com', 'Neon!Fighter#1'), 'NeonFighter1');
  assert.equal(defaultNicknameFromUser('a@example.com', ''), 'VectorFighter');
});

test('getRunCollectionForMode routes modes into index-free buckets', () => {
  assert.equal(getRunCollectionForMode('survival'), 'survivalRuns');
  assert.equal(getRunCollectionForMode('coop_survival'), 'survivalRuns');
  assert.equal(getRunCollectionForMode('story'), 'storyRuns');
  assert.equal(getRunCollectionForMode('coop_story'), 'storyRuns');
  assert.equal(getRunCollectionForMode('roguelike'), 'roguelikeRuns');
  assert.equal(getRunCollectionForMode('coop_roguelike'), 'roguelikeRuns');
});

test('validateRunSubmission accepts valid run and rejects implausible telemetry', () => {
  const valid = validateRunSubmission({
    mode: 'survival',
    score: 14500,
    kills: 42,
    maxCombo: 18,
    elapsedSeconds: 95,
    waveOrStage: 5,
    finalLevel: 1,
    finalDamage: 32,
    finalMaxHp: 140,
    finalArmorPct: 12,
  });
  assert.equal(valid.ok, true);

  const cheatKills = validateRunSubmission({
    mode: 'survival',
    score: 14500,
    kills: 5000,
    maxCombo: 18,
    elapsedSeconds: 5,
    waveOrStage: 2,
    finalLevel: 1,
    finalDamage: 32,
    finalMaxHp: 140,
    finalArmorPct: 12,
  });
  assert.equal(cheatKills.ok, false);

  const unsupportedMode = validateRunSubmission({
    mode: 'dark_souls',
    score: 500,
    kills: 10,
    maxCombo: 5,
    elapsedSeconds: 30,
    waveOrStage: 2,
    finalLevel: 1,
    finalDamage: 20,
    finalMaxHp: 100,
    finalArmorPct: 0,
  });
  assert.equal(unsupportedMode.ok, false);
});

test('computeNextPlayerStats aggregates monotonic career bests', () => {
  const first = computeNextPlayerStats(null, 'uid-1', 'VectorOne', {
    mode: 'survival',
    score: 12000,
    kills: 35,
    maxCombo: 22,
    elapsedSeconds: 120,
    waveOrStage: 6,
    level: 1,
    finalDamage: 25,
    finalMaxHp: 120,
    finalArmorPct: 10,
  });
  assert.equal(first.lifetimeKills, 35);
  assert.equal(first.survivalBestTime, 120);
  assert.equal(first.survivalBestWave, 6);

  const second = computeNextPlayerStats(first, 'uid-1', 'VectorOne', {
    mode: 'roguelike',
    score: 24000,
    kills: 50,
    maxCombo: 15,
    elapsedSeconds: 180,
    waveOrStage: 9,
    level: 14,
    finalDamage: 60,
    finalMaxHp: 220,
    finalArmorPct: 25,
  });
  assert.equal(second.lifetimeKills, 85);
  assert.equal(second.bestCombo, 22);
  assert.equal(second.survivalBestTime, 120);
  assert.equal(second.roguelikeBestStage, 9);
  assert.equal(second.roguelikeBestLevel, 14);
});

test('sortLeaderboardEntries breaks ties deterministically and ranks 1..N', () => {
  const ranked = sortLeaderboardEntries(
    'roguelike_stage',
    [
      {
        nickname: 'Alpha',
        mode: 'roguelike',
        score: 1000,
        kills: 10,
        maxCombo: 5,
        elapsedSeconds: 60,
        waveOrStage: 5,
        level: 4,
        createdAt: '2026-12-18T00:00:00.000Z',
      },
      {
        nickname: 'Bravo',
        mode: 'roguelike',
        score: 800,
        kills: 12,
        maxCombo: 6,
        elapsedSeconds: 65,
        waveOrStage: 5,
        level: 6,
        createdAt: '2026-12-18T00:00:00.000Z',
      },
    ],
    25,
  );
  assert.equal(ranked[0].nickname, 'Bravo');
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[1].nickname, 'Alpha');
  assert.equal(ranked[1].rank, 2);
});
