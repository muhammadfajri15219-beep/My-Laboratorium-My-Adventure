import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  createScientistAvatarKit,
  updateScientistAvatarPose,
} from './scientistAvatar3D';

test('scientistAvatar3D builds composite multi-part 3D avatar grounded at y >= -0.02', () => {
  const kit = createScientistAvatarKit({ variant: 'contra' });
  const inst = kit.createInstance({ scale: 1 });

  let meshCount = 0;
  inst.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) meshCount += 1;
  });

  assert.ok(meshCount >= 24, `expected rich composite 3D anatomy (>=24 meshes), got ${meshCount}`);
  assert.ok(inst.headbandTails !== null, 'contra variant includes articulated headband tails');

  inst.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inst.root);
  assert.ok(box.min.y >= -0.03 && box.min.y <= 0.03, `boots sit flush at y=0 (got ${box.min.y})`);
  assert.ok(box.max.y > 1.35 && box.max.y < 1.85, `realistic human height ~1.55m (got ${box.max.y})`);

  kit.dispose();
});

test('updateScientistAvatarPose articulates stride, crouch, aim pitch, and recoil without NaN', () => {
  const kit = createScientistAvatarKit({ variant: 'squad' });
  const inst = kit.createInstance();

  assert.equal(inst.headbandTails, null);

  updateScientistAvatarPose(inst, {
    walkPhase: Math.PI / 2,
    speedFactor: 1,
    aimPitch: 0.5,
    recoil: 0.8,
    crouch: false,
    elapsed: 1.2,
  });

  assert.ok(Math.abs(inst.leftHipPivot.rotation.x) > 0.3);
  assert.ok(inst.leftKneePivot.rotation.x < 0);
  assert.equal(inst.muzzleGlow.visible, true);

  updateScientistAvatarPose(inst, {
    walkPhase: 0,
    speedFactor: 0,
    aimPitch: 0,
    recoil: 0,
    crouch: true,
    elapsed: 2.0,
  });

  assert.ok(inst.bodyPivot.position.y < -0.1);
  assert.ok(inst.leftKneePivot.rotation.x < -1.0);
  assert.equal(inst.muzzleGlow.visible, false);

  kit.dispose();
});
