import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHAMBER_MAX_Y,
  CHAMBER_MIN_Y,
  CHAMBER_RADIUS,
  createIonParticles3D,
  stepIonParticles3D,
} from './ionization3d.ts';

test('3D particles include solvent H2O and stay confined inside cylindrical beaker chamber', () => {
  const list = createIonParticles3D('strong_acid', 1.0);
  const hCount = list.filter((p) => p.kind === 'H+').length;
  const solventCount = list.filter((p) => p.kind === 'SolventH2O').length;
  assert.equal(hCount, 14);
  assert.equal(solventCount, 14);

  for (let i = 0; i < 150; i++) {
    stepIonParticles3D(list, 0.03, 'strong_acid', 1.0, 1.4);
  }

  for (const p of list) {
    const radial = Math.hypot(p.x, p.z);
    assert.ok(radial <= CHAMBER_RADIUS - p.radius + 0.01, `Radial out of bounds: ${radial}`);
    assert.ok(p.y >= CHAMBER_MIN_Y && p.y <= CHAMBER_MAX_Y, `Y out of bounds: ${p.y}`);
  }
});
