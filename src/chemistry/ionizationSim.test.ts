import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createIonParticles,
  getIonizationSummary,
  getSolutionKineticFactor,
  stepIonParticles,
} from './ionizationSim';

test('strong acid HCl ionizes 100% with zero intact molecules', () => {
  const summary = getIonizationSummary('strong_acid', 1);
  assert.equal(summary.dissociationPercent, 100);
  assert.equal(summary.counts.intactMolecules, 0);
  assert.ok(summary.counts.hPlus > summary.counts.ohMinus);
});

test('weak acid CH3COOH ionizes partially with intact HA molecules', () => {
  const summary = getIonizationSummary('weak_acid', 3);
  assert.ok(summary.dissociationPercent < 30);
  assert.ok(summary.counts.intactMolecules > summary.counts.hPlus);
});

test('ion movement speed increases with stronger acidity or alkalinity', () => {
  const neutralSpeed = getSolutionKineticFactor('neutral', 7);
  const weakAcidSpeed = getSolutionKineticFactor('weak_acid', 3.2);
  const strongAcidSpeed = getSolutionKineticFactor('strong_acid', 1.0);
  const strongBaseSpeed = getSolutionKineticFactor('strong_base', 13.0);

  assert.ok(strongAcidSpeed > weakAcidSpeed);
  assert.ok(weakAcidSpeed > neutralSpeed);
  assert.ok(strongBaseSpeed > neutralSpeed);
});

test('createIonParticles and stepIonParticles keep ions within canvas bounds', () => {
  const width = 400;
  const height = 180;
  const particles = createIonParticles('strong_base', 13, width, height);
  assert.ok(particles.length > 10);

  for (let step = 0; step < 120; step++) {
    stepIonParticles(particles, 0.03, width, height, 1.5);
  }

  for (const p of particles) {
    assert.ok(p.x >= p.radius && p.x <= width - p.radius);
    assert.ok(p.y >= p.radius && p.y <= height - p.radius);
  }
});
