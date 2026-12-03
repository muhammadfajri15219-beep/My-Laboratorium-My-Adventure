import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeShooterXpDelta,
  findHitMonster,
  pickShooterQuestions,
  SHOOTER_MISSION_LENGTH,
  spawnAcidMonsters,
  stepAcidMonsters,
} from './shooterEngine.ts';
import { SHOOTER_QUESTION_BANK } from './shooterQuestions.ts';

test('question bank has at least 25 unique questions with 5 options A-E each', () => {
  assert.ok(SHOOTER_QUESTION_BANK.length >= 25);
  const seenIds = new Set<string>();
  for (const q of SHOOTER_QUESTION_BANK) {
    assert.ok(!seenIds.has(q.id), `Duplicate id ${q.id}`);
    seenIds.add(q.id);
    assert.equal(q.options.length, 5);
    assert.ok(q.correctIndex >= 0 && q.correctIndex <= 4);
    assert.ok(q.explanation.length > 10);
  }
});

test('pickShooterQuestions returns 10 unique questions from the bank', () => {
  const picked = pickShooterQuestions(SHOOTER_QUESTION_BANK, SHOOTER_MISSION_LENGTH);
  assert.equal(picked.length, 10);
  const ids = new Set(picked.map((q) => q.id));
  assert.equal(ids.size, 10);
});

test('XP awards 5 XP per score up to 50 and only increases when best score rises', () => {
  // First run: 4 correct -> +20 XP, best = 4
  const run1 = computeShooterXpDelta(0, 4);
  assert.equal(run1.newBestScore, 4);
  assert.equal(run1.totalBestXp, 20);
  assert.equal(run1.earnedXpDelta, 20);

  // Replay with lower or equal score (3) -> 0 new XP
  const run2 = computeShooterXpDelta(run1.newBestScore, 3);
  assert.equal(run2.newBestScore, 4);
  assert.equal(run2.earnedXpDelta, 0);

  // Replay with higher score (8) -> +(8-4)*5 = +20 XP, total = 40 XP
  const run3 = computeShooterXpDelta(run2.newBestScore, 8);
  assert.equal(run3.newBestScore, 8);
  assert.equal(run3.totalBestXp, 40);
  assert.equal(run3.earnedXpDelta, 20);

  // Perfect 10/10 -> +10 XP, capped at 50 XP max
  const run4 = computeShooterXpDelta(run3.newBestScore, 10);
  assert.equal(run4.newBestScore, 10);
  assert.equal(run4.totalBestXp, 50);
  assert.equal(run4.earnedXpDelta, 10);

  // Subsequent perfect run -> 0 XP
  const run5 = computeShooterXpDelta(run4.newBestScore, 10);
  assert.equal(run5.earnedXpDelta, 0);
});

test('monsters stay bounded within arena and projectile collision detects target', () => {
  const monsters = spawnAcidMonsters(720, 360);
  assert.equal(monsters.length, 5);
  assert.deepEqual(
    monsters.map((m) => m.letter),
    ['A', 'B', 'C', 'D', 'E']
  );

  for (let i = 0; i < 120; i++) {
    stepAcidMonsters(monsters, 0.03, 720, 360);
  }
  for (const m of monsters) {
    assert.ok(m.x >= m.radius && m.x <= 720 - m.radius);
    assert.ok(m.y >= 30 && m.y <= 360 - 100);
  }

  const target = monsters[2];
  const hit = findHitMonster(
    { id: 1, x: target.x + 2, y: target.y - 2, vy: -500, radius: 7 },
    monsters
  );
  assert.equal(hit?.letter, 'C');
});
