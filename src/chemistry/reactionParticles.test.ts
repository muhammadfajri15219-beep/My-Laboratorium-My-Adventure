import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCombatPhTarget,
  createReactionSimulation,
  describePhLevel,
  emitChemicalReaction,
  stepReactionSimulation,
} from './reactionParticles';

test('computeCombatPhTarget reflects healthy neutral pH and critical acid/base shifts', () => {
  assert.equal(computeCombatPhTarget(0.9, 'neutral'), 7.0);
  const lowAcid = computeCombatPhTarget(0.2, 'acid');
  const lowBase = computeCombatPhTarget(0.2, 'base');
  assert.ok(lowAcid < 4.0, `expected corrosive acid pH < 4, got ${lowAcid}`);
  assert.ok(lowBase > 10.0, `expected caustic base pH > 10, got ${lowBase}`);
  assert.equal(describePhLevel(lowAcid).zone, 'acid_critical');
  assert.equal(describePhLevel(7.0).zone, 'neutral');
  assert.equal(describePhLevel(lowBase).zone, 'base_critical');
});

test('emitChemicalReaction spawns neutralization H+ / OH- -> H2O particles and decays cleanly', () => {
  const sim = createReactionSimulation();
  emitChemicalReaction(sim, 'neutralization', 0.5, 0.5);

  assert.ok(sim.particles.length >= 15);
  assert.ok(sim.tags.some((t) => t.text.includes('H₂O')));
  assert.equal(sim.targetPh, 7.0);

  for (let i = 0; i < 40; i++) {
    stepReactionSimulation(sim, 0.05, 7.0, false);
  }
  assert.equal(sim.tags.length, 0);
});

test('lowHp state drives ambient warning bubbles and pH spike flashes', () => {
  const sim = createReactionSimulation();
  emitChemicalReaction(sim, 'ph_spike', 0.3, 0.7);
  assert.ok(sim.flashAlpha > 0.15);

  for (let i = 0; i < 10; i++) {
    stepReactionSimulation(sim, 0.04, 2.2, true);
  }
  assert.ok(sim.currentPh < 5.5);
  assert.ok(sim.particles.some((p) => p.kind === 'bubble'));
});
