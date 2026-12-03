import assert from 'node:assert/strict';
import test from 'node:test';
import { LAST_WAR_SECTORS } from './lastWarData';
import {
  answerActiveQuiz,
  castBufferShield,
  castNeutralizeBomb,
  createLabBattleState,
  deployLabUnit,
  SKILL_COSTS,
  spawnQuizChallenge,
  stepLabBattleFrame,
} from './labBattleEngine';

test('lab battle starts with scientist squad and turret defending base', () => {
  const state = createLabBattleState(LAST_WAR_SECTORS[0], () => 0.3);
  assert.equal(state.units.length, 3);
  assert.equal(state.phase, 'playing');
  assert.ok(state.reagent >= SKILL_COSTS.scientist);
});

test('deploying scientist/turret, buffer shield, and bomb work and spend reagent', () => {
  const state = createLabBattleState(LAST_WAR_SECTORS[0], () => 0.3);
  const startReagent = state.reagent;
  assert.equal(deployLabUnit(state, 'scientist', () => 0.3), true);
  assert.equal(state.units.length, 4);
  assert.equal(state.reagent, startReagent - SKILL_COSTS.scientist);

  state.reagent = 200;
  state.shieldHp = 80;
  assert.equal(castBufferShield(state, () => 0.3), true);
  assert.ok(state.shieldHp > 80);

  state.mutants = [
    {
      id: 99,
      kind: 'green',
      formula: 'H⁺',
      x: 650,
      y: 280,
      speed: 30,
      hp: 60,
      maxHp: 60,
      radius: 24,
      damage: 10,
      attackCooldown: 1,
      hitFlash: 0,
      wobble: 0,
    },
  ];
  assert.equal(castNeutralizeBomb(state, () => 0.3), true);
  assert.equal(state.mutants.length, 0);
});

test('chemistry quiz challenge grants 10 to 15 seconds and rewards correct answer', () => {
  for (const sector of LAST_WAR_SECTORS) {
    const state = createLabBattleState(sector, () => 0.2);
    spawnQuizChallenge(state, () => 0.2);
    assert.ok(state.activeQuiz !== null);
    assert.ok(
      state.activeQuiz.durationSeconds >= 10 && state.activeQuiz.durationSeconds <= 15,
      `Expected 10-15s quiz window, got ${state.activeQuiz.durationSeconds}s`
    );

    const beforeReagent = state.reagent;
    const log = answerActiveQuiz(state, state.activeQuiz.correctIndex, () => 0.2);
    assert.equal(log?.isCorrect, true);
    assert.ok(state.reagent > beforeReagent);
  }
});

test('clearing Wave 3 Boss triggers victory', () => {
  const state = createLabBattleState(LAST_WAR_SECTORS[0], () => 0.4);
  state.wave = 3;
  state.waveEnemiesRemainingToSpawn = 0;
  state.bossSpawned = true;
  state.mutants = [
    {
      id: 500,
      kind: 'boss',
      formula: 'HCl',
      x: 600,
      y: 290,
      speed: 20,
      hp: 10,
      maxHp: 10,
      radius: 48,
      damage: 25,
      attackCooldown: 1,
      hitFlash: 0,
      wobble: 0,
    },
  ];

  let victory = false;
  for (let i = 0; i < 60; i++) {
    const ev = stepLabBattleFrame(state, 0.05, () => 0.4);
    if (ev.phaseChanged === 'victory') {
      victory = true;
      break;
    }
  }
  assert.equal(victory, true);
  assert.equal(state.phase, 'victory');
});
