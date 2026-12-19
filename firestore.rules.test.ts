import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { sanitizeNickname, validateRunSubmission } from './src/lib/leaderboardLogic';

const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

test('firestore.rules enforces global deny net, email verification, and bounded queries', () => {
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /request\.query\.limit != null && request\.query\.limit >= 1 && request\.query\.limit <= 50/);
  assert.match(rulesText, /existsAfter\(\/databases\/\$\(database\)\/documents\/players\/\$\(incoming\(\)\.uid\)\)/);
  assert.match(rulesText, /data\.diff\(oldData\)\.affectedKeys\(\)\.hasOnly\(\['nickname', 'updatedAt'\]\)/);
});

test('Dirty Dozen client-side invariants reject poisoned nicknames and spoofed run stats', () => {
  // Oversized / XSS nickname
  assert.equal(sanitizeNickname('X'.repeat(200)), null);
  assert.equal(sanitizeNickname('<img src=x>'), null);

  // Implausible kill rate
  assert.equal(
    validateRunSubmission({
      mode: 'survival',
      score: 1000,
      kills: 5000,
      maxCombo: 10,
      elapsedSeconds: 5,
      waveOrStage: 1,
      level: 1,
      finalDamage: 10,
      finalMaxHp: 100,
      finalArmorPct: 0,
    }).ok,
    false,
  );

  // Implausible score scaling
  assert.equal(
    validateRunSubmission({
      mode: 'story',
      score: 49_000_000,
      kills: 2,
      maxCombo: 2,
      elapsedSeconds: 30,
      waveOrStage: 1,
      level: 1,
      finalDamage: 10,
      finalMaxHp: 100,
      finalArmorPct: 0,
    }).ok,
    false,
  );
});
