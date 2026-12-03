import test from 'node:test';
import assert from 'node:assert/strict';
import { getAmbientProfile, getAmbientSceneKey } from './soundProfiles';
import { soundEngine } from '../utils/audio';

test('Field Lab produces calm analytical soundscape while Last War produces upbeat energetic track', () => {
  const lab = getAmbientProfile({ mode: 'field_lab' });
  const lastWar1 = getAmbientProfile({ mode: 'lastwar', sectorId: 1 });
  const lastWar5 = getAmbientProfile({ mode: 'lastwar', sectorId: 5 });

  assert.equal(lab.mood, 'analytical');
  assert.ok(lab.tempoBpm <= 85);
  assert.ok(lab.filterCutoffHz < 1100);
  assert.ok(lab.harmonyGain > 0);

  assert.equal(lastWar1.mood, 'intense');
  assert.ok(lastWar1.tempoBpm >= 120);
  assert.ok(lastWar1.bassGain > lab.bassGain);

  assert.ok(lastWar5.tempoBpm > lastWar1.tempoBpm);
  assert.notEqual(lastWar5.id, lastWar1.id);
});

test('Contra and Last War sound profiles vary across sectors 1 to 5', () => {
  const keys = new Set<string>();
  const tempos = new Set<number>();

  for (const sectorId of [1, 2, 3, 4, 5] as const) {
    const lw = getAmbientProfile({ mode: 'lastwar', sectorId });
    const ct = getAmbientProfile({ mode: 'contra', sectorId });
    keys.add(lw.id);
    keys.add(ct.id);
    tempos.add(lw.tempoBpm);
    assert.equal(lw.mood, 'intense');
    assert.equal(ct.mood, 'intense');
  }

  assert.equal(keys.size, 10);
  assert.equal(tempos.size, 5);
});

test('lowHp switches combat scenes to a distinct urgent heartbeat music profile', () => {
  const normalContra = getAmbientProfile({ mode: 'contra', sectorId: 1, lowHp: false });
  const lowHpContra = getAmbientProfile({ mode: 'contra', sectorId: 1, lowHp: true });
  const lowHpLastWar = getAmbientProfile({ mode: 'lastwar', sectorId: 2, lowHp: true });
  const lowHpShooter = getAmbientProfile({ mode: 'shooter', lowHp: true });

  assert.equal(lowHpContra.mood, 'critical');
  assert.equal(lowHpContra.heartbeatPulse, true);
  assert.ok(lowHpContra.tempoBpm > normalContra.tempoBpm);
  assert.notEqual(lowHpContra.id, normalContra.id);
  assert.notEqual(
    getAmbientSceneKey({ mode: 'contra', sectorId: 1, lowHp: false }),
    getAmbientSceneKey({ mode: 'contra', sectorId: 1, lowHp: true })
  );

  assert.equal(lowHpLastWar.mood, 'critical');
  assert.equal(lowHpShooter.mood, 'critical');
});

test('soundEngine.setAmbientScene switches active profile cleanly in headless/node environment', () => {
  soundEngine.setAmbientScene({ mode: 'field_lab' });
  assert.equal(soundEngine.getCurrentAmbientProfile()?.id, 'field_lab_analytical');

  soundEngine.setAmbientScene({ mode: 'lastwar', sectorId: 4, lowHp: false });
  assert.equal(soundEngine.getCurrentAmbientProfile()?.id, 'lastwar_sector_4');

  soundEngine.setAmbientScene({ mode: 'lastwar', sectorId: 4, lowHp: true });
  assert.equal(soundEngine.getCurrentAmbientProfile()?.id, 'lastwar_low_hp_sector_4');
  assert.equal(soundEngine.getCurrentAmbientProfile()?.mood, 'critical');

  soundEngine.setMuted(true);
  assert.equal(soundEngine.muted, true);
  soundEngine.setMuted(false);
  assert.equal(soundEngine.muted, false);
  soundEngine.stopAmbient();
});
