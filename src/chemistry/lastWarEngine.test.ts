import assert from 'node:assert/strict';
import test from 'node:test';
import { CHEMISTRY_GATE_BANK, LAST_WAR_SECTORS } from './lastWarData.ts';
import {
  createLastWarRunState,
  spawnChemistryGate,
  stepLastWarFrame,
} from './lastWarEngine.ts';

test('Last War gate bank covers all 5 sectors with clear chemistry explanations', () => {
  assert.equal(LAST_WAR_SECTORS.length, 5);
  assert.ok(CHEMISTRY_GATE_BANK.length >= 30);
  for (const sector of LAST_WAR_SECTORS) {
    const matching = CHEMISTRY_GATE_BANK.filter((g) => g.topic === sector.topic);
    assert.ok(matching.length >= 5, `Sector ${sector.id} needs >= 5 gate questions`);
  }
});

test('shooting monsters destroys them and awards score and kills', () => {
  const state = createLastWarRunState(LAST_WAR_SECTORS[0], 760, 460, () => 0.25);
  state.monsters.push({
    id: 99,
    x: state.squadX,
    y: 260,
    vy: 10,
    vx: 0,
    hp: 2,
    maxHp: 2,
    radius: 20,
    formula: 'H⁺',
    polarity: 'acid',
    role: 'acid_thrower',
    fireCooldown: 2,
    color: '#F43F5E',
    highlight: '#FDA4AF',
    hitFlash: 0,
    wobble: 0,
  });

  let killed = 0;
  for (let i = 0; i < 40; i++) {
    const ev = stepLastWarFrame(
      state,
      0.03,
      { moveLeft: false, moveRight: false, pointerTargetX: null, burstFire: i === 0 },
      () => 0.25
    );
    killed += ev.enemyKilled;
  }

  assert.ok(killed >= 1);
  assert.ok(state.score > 0);
});

test('crossing correct chemistry gate grows squad and wrong gate shrinks squad', () => {
  const state = createLastWarRunState(LAST_WAR_SECTORS[0], 760, 460, () => 0.1);
  spawnChemistryGate(state, () => 0.1); // 0.1 < 0.5 => correctSide = 'left'
  const gate = state.gates[0];
  gate.y = state.arenaHeight - 60;
  state.squadX = 180; // left side

  const initialSquad = state.squadCount;
  const evRight = stepLastWarFrame(
    state,
    0.03,
    { moveLeft: false, moveRight: false, pointerTargetX: null, burstFire: false },
    () => 0.1
  );
  assert.equal(evRight.gateResolved?.isCorrect, true);
  assert.ok(state.squadCount > initialSquad);

  // Now test wrong gate crossing
  spawnChemistryGate(state, () => 0.1); // correctSide = 'left'
  state.gates[0].y = state.arenaHeight - 60;
  state.squadX = 600; // right side (wrong!)
  const beforeWrong = state.squadCount;
  const evWrong = stepLastWarFrame(
    state,
    0.03,
    { moveLeft: false, moveRight: false, pointerTargetX: null, burstFire: false },
    () => 0.1
  );
  assert.equal(evWrong.gateResolved?.isCorrect, false);
  assert.ok(state.squadCount < beforeWrong);
});

test('defeating Stage Boss triggers victory state', () => {
  const state = createLastWarRunState(LAST_WAR_SECTORS[0], 760, 460, () => 0.4);
  state.boss.active = true;
  state.boss.y = 86;
  state.boss.x = state.squadX;
  state.boss.hp = 2;

  let victory = false;
  for (let i = 0; i < 45; i++) {
    const ev = stepLastWarFrame(
      state,
      0.03,
      { moveLeft: false, moveRight: false, pointerTargetX: state.boss.x, burstFire: true },
      () => 0.4
    );
    if (ev.phaseChanged === 'victory') {
      victory = true;
      break;
    }
  }
  assert.equal(victory, true);
  assert.equal(state.phase, 'victory');
});

test('every chemistry gate gives 10 to 15 seconds to read and answer', () => {
  for (const sector of LAST_WAR_SECTORS) {
    const state = createLastWarRunState(sector, 760, 460, () => 0.25);
    spawnChemistryGate(state, () => 0.25);
    const gate = state.gates[0];
    assert.ok(
      gate.durationSeconds >= 10 && gate.durationSeconds <= 15,
      `Sector ${sector.id} gate duration (${gate.durationSeconds}s) must be 10..15s`
    );
    assert.equal(state.gateTimeRemaining, gate.durationSeconds);

    // Advance 5 seconds: gate must still be active and unresolved
    for (let i = 0; i < 100; i++) {
      stepLastWarFrame(
        state,
        0.05,
        { moveLeft: false, moveRight: false, pointerTargetX: null, burstFire: false },
        () => 0.25
      );
    }
    assert.equal(state.gates.length, 1);
    assert.ok((state.gateTimeRemaining ?? 0) >= 6.5 && (state.gateTimeRemaining ?? 0) <= 9.5);
  }
});

test('Stage Boss fires downward acidic projectiles that hit shield and squad', () => {
  const state = createLastWarRunState(LAST_WAR_SECTORS[0], 760, 460, () => 0.4);
  state.boss.active = true;
  state.boss.y = 84;
  state.boss.x = state.squadX;
  state.boss.fireCooldown = 0.01;
  state.shieldHp = 1;
  state.squadCount = 2;

  stepLastWarFrame(
    state,
    0.03,
    { moveLeft: false, moveRight: false, pointerTargetX: null, burstFire: false },
    () => 0.4
  );
  assert.ok(state.bossBullets.length >= 2, 'Boss should emit acidic projectile volley');

  // Step forward until boss bullets reach the squad line and deplete shield + squad
  for (let i = 0; i < 160; i++) {
    stepLastWarFrame(
      state,
      0.03,
      { moveLeft: false, moveRight: false, pointerTargetX: null, burstFire: false },
      () => 0.4
    );
    if (state.squadCount < 2) break;
  }

  assert.equal(state.shieldHp, 0);
  assert.ok(state.squadCount < 2, 'Subsequent boss shots should reduce squad count after shield breaks');
});

test('Lab 3D power and stamina bonuses scale Last War starting shield, squad, and damage', () => {
  const base = createLastWarRunState(LAST_WAR_SECTORS[0], 760, 460, () => 0.25);
  const upgraded = createLastWarRunState(LAST_WAR_SECTORS[0], 760, 460, () => 0.25, {
    powerLevel: 5,
    staminaLevel: 5,
  });

  assert.ok(upgraded.shieldHp > base.shieldHp);
  assert.ok(upgraded.squadCount > base.squadCount);

  upgraded.fireCooldown = 0;
  stepLastWarFrame(
    upgraded,
    0.02,
    { moveLeft: false, moveRight: false, pointerTargetX: null, burstFire: false },
    () => 0.25
  );
  assert.ok(upgraded.bullets.length > 0);
  assert.ok(upgraded.bullets[0].damage >= 2);
});

test('every mission sector defines a distinct 3D arenaTheme identity', () => {
  const themeIds = new Set(LAST_WAR_SECTORS.map((s) => s.arenaTheme.id));
  const themeNames = new Set(LAST_WAR_SECTORS.map((s) => s.arenaTheme.name));
  const skyColors = new Set(LAST_WAR_SECTORS.map((s) => s.arenaTheme.skyMidHex));
  assert.equal(themeIds.size, LAST_WAR_SECTORS.length);
  assert.equal(themeNames.size, LAST_WAR_SECTORS.length);
  assert.equal(skyColors.size, LAST_WAR_SECTORS.length);
});

test('Last War Acid throwers and Base sprayers emit distinct chemical projectile patterns', () => {
  const state = createLastWarRunState(LAST_WAR_SECTORS[1], 760, 460, () => 0.35);
  state.squadCount = 3;
  state.shieldHp = 1;
  state.fireCooldown = 10; // keep squad silent so enemies survive long enough to fire

  state.monsters.push(
    {
      id: 201,
      x: state.squadX - 80,
      y: 120,
      vy: 40,
      vx: 0,
      hp: 20,
      maxHp: 20,
      radius: 19,
      formula: 'H⁺',
      polarity: 'acid',
      role: 'acid_thrower',
      fireCooldown: 0.01,
      color: '#F43F5E',
      highlight: '#FDA4AF',
      hitFlash: 0,
      wobble: 0,
    },
    {
      id: 202,
      x: state.squadX + 80,
      y: 120,
      vy: 40,
      vx: 0,
      hp: 20,
      maxHp: 20,
      radius: 19,
      formula: 'OH⁻',
      polarity: 'base',
      role: 'base_sprayer',
      fireCooldown: 0.01,
      color: '#0EA5E9',
      highlight: '#7DD3FC',
      hitFlash: 0,
      wobble: 0,
    }
  );

  stepLastWarFrame(
    state,
    0.03,
    { moveLeft: false, moveRight: false, pointerTargetX: null, burstFire: false },
    () => 0.35
  );

  const acidShots = state.enemyBullets.filter((b) => b.chemicalKind === 'acid');
  const baseShots = state.enemyBullets.filter((b) => b.chemicalKind === 'base');
  assert.equal(acidShots.length, 1, 'acid_thrower emits single aimed acid dart');
  assert.equal(baseShots.length, 2, 'base_sprayer emits 2-way alkali spray fan');
});

