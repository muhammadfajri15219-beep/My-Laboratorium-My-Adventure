import assert from 'node:assert/strict';
import test from 'node:test';
import {
  answerContraQuiz,
  ContraInput,
  createContraRunState,
  spawnContraQuiz,
  stepContraFrame,
  switchContraWeapon,
} from './contraEngine';
import { LAST_WAR_SECTORS } from './lastWarData';

function idleInput(): ContraInput {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    jump: false,
    shoot: false,
    autoShoot: false,
  };
}

test('contra player walks, jumps onto elevated catwalks, and crouches', () => {
  const state = createContraRunState(LAST_WAR_SECTORS[0], () => 0.3);
  const startX = state.player.x;

  // Walk right for 0.8s
  const rightIn = { ...idleInput(), right: true };
  for (let i = 0; i < 16; i++) {
    stepContraFrame(state, 0.05, rightIn, () => 0.3);
  }
  assert.ok(state.player.x > startX + 150);

  // Jump upward
  stepContraFrame(state, 0.05, { ...idleInput(), jump: true }, () => 0.3);
  assert.equal(state.player.grounded, false);
  assert.ok(state.player.vy > 0);

  // Fall back to ground
  for (let i = 0; i < 30; i++) {
    stepContraFrame(state, 0.05, idleInput(), () => 0.3);
  }
  assert.equal(state.player.grounded, true);

  // Crouch
  stepContraFrame(state, 0.05, { ...idleInput(), down: true }, () => 0.3);
  assert.equal(state.player.crouching, true);
});

test('contra 8-way shooting destroys enemies and spread weapon fires 5 projectiles', () => {
  const state = createContraRunState(LAST_WAR_SECTORS[0], () => 0.3);
  state.player.weapon = 'spread';
  state.enemies = [
    {
      id: 901,
      kind: 'runner',
      formula: 'H⁺',
      x: 240,
      y: 0,
      vx: 0,
      vy: 0,
      hp: 15,
      maxHp: 15,
      radius: 22,
      fireCooldown: 5,
      hitFlash: 0,
      patrolMinX: 200,
      patrolMaxX: 300,
      phaseOffset: 0,
    },
  ];

  stepContraFrame(state, 0.05, { ...idleInput(), shoot: true }, () => 0.3);
  assert.equal(state.bullets.length, 5);

  for (let i = 0; i < 20; i++) {
    stepContraFrame(state, 0.05, idleInput(), () => 0.3);
  }
  assert.equal(state.enemies.length, 0);
  assert.ok(state.kills >= 1);
});

test('contra checkpoint quiz enforces 10-15s timer and upgrades weapon on correct answer', () => {
  for (const sector of LAST_WAR_SECTORS) {
    const state = createContraRunState(sector, () => 0.25);
    spawnContraQuiz(state, () => 0.25);
    assert.ok(state.activeQuiz !== null);
    assert.ok(
      state.activeQuiz.durationSeconds >= 10 && state.activeQuiz.durationSeconds <= 15,
      `Expected 10-15s quiz window, got ${state.activeQuiz.durationSeconds}s`
    );

    const log = answerContraQuiz(state, state.activeQuiz.correctIndex, () => 0.25);
    assert.equal(log?.isCorrect, true);
    assert.notEqual(state.player.weapon, 'normal');
    assert.ok(state.player.unlockedWeapons.includes(state.player.weapon));
    assert.ok(state.player.shieldTimer > 0);
  }
});

test('defeating Contra Wall Fortress Boss triggers stage victory', () => {
  const state = createContraRunState(LAST_WAR_SECTORS[0], () => 0.4);
  state.player.x = 2960;
  state.boss.active = true;
  state.boss.hp = 15;

  let victory = false;
  for (let i = 0; i < 40; i++) {
    const ev = stepContraFrame(state, 0.05, { ...idleInput(), shoot: true }, () => 0.4);
    if (ev.phaseChanged === 'victory') {
      victory = true;
      break;
    }
  }
  assert.equal(victory, true);
  assert.equal(state.phase, 'victory');
});

test('contra player HP gauge tracks damage, heals on quiz, and defeats at 0 HP', () => {
  const state = createContraRunState(LAST_WAR_SECTORS[0], () => 0.3);
  assert.equal(state.player.hp, 100);
  assert.equal(state.player.maxHp, 100);

  // Enemy bullet hits player (-18 HP)
  state.bullets.push({
    id: 999,
    fromPlayer: false,
    x: state.player.x,
    y: state.player.y + 24,
    vx: 0,
    vy: 0,
    damage: 1,
    pierce: 1,
    color: '#FB7185',
    life: 1,
  });
  const evHit = stepContraFrame(state, 0.016, idleInput(), () => 0.3);
  assert.equal(evHit.playerHit, true);
  assert.equal(state.player.hp, 82);

  // Correct checkpoint quiz heals +30 HP (capped at 100)
  spawnContraQuiz(state, () => 0.3);
  answerContraQuiz(state, state.activeQuiz!.correctIndex, () => 0.3);
  assert.equal(state.player.hp, 100);

  // Lethal fall/damage drops HP to 0 -> defeat
  state.player.shieldTimer = 0;
  state.player.invulnTimer = 0;
  state.player.hp = 15;
  state.bullets.push({
    id: 1000,
    fromPlayer: false,
    x: state.player.x,
    y: state.player.y + 24,
    vx: 0,
    vy: 0,
    damage: 1,
    pierce: 1,
    color: '#FB7185',
    life: 1,
  });
  const evDefeat = stepContraFrame(state, 0.016, idleInput(), () => 0.3);
  assert.equal(evDefeat.phaseChanged, 'defeat');
  assert.equal(state.player.hp, 0);
  assert.equal(state.phase, 'defeat');
});

test('contra autoShoot fires continuously and supports switching all 5 shot variations', () => {
  const state = createContraRunState(LAST_WAR_SECTORS[0], () => 0.3);
  state.enemies = [];

  // Auto-shoot while walking right without pressing shoot
  for (let i = 0; i < 6; i++) {
    stepContraFrame(state, 0.05, { ...idleInput(), right: true, autoShoot: true }, () => 0.3);
  }
  assert.ok(state.bullets.length >= 1, 'autoShoot should continuously emit projectiles');

  // Cycle starter variations (normal -> spread -> flame -> normal)
  assert.equal(switchContraWeapon(state), 'spread');
  assert.equal(switchContraWeapon(state), 'flame');
  assert.equal(switchContraWeapon(state), 'normal');

  // Laser emits high-speed piercing beam (pierce = 4)
  state.bullets = [];
  state.player.fireCooldown = 0;
  switchContraWeapon(state, 'laser');
  stepContraFrame(state, 0.02, { ...idleInput(), autoShoot: true }, () => 0.3);
  assert.equal(state.bullets[0].weaponKind, 'laser');
  assert.equal(state.bullets[0].pierce, 4);

  // Exothermic flame emits dual wave projectiles with splashRadius
  state.bullets = [];
  state.player.fireCooldown = 0;
  switchContraWeapon(state, 'flame');
  stepContraFrame(state, 0.02, { ...idleInput(), autoShoot: true }, () => 0.3);
  assert.equal(state.bullets.length, 2);
  assert.ok((state.bullets[0].splashRadius ?? 0) >= 40);

  // Homing titration missiles steer upward toward elevated enemy
  state.bullets = [];
  state.player.fireCooldown = 0;
  switchContraWeapon(state, 'homing');
  state.enemies = [
    {
      id: 950,
      kind: 'drone',
      formula: 'HCl',
      x: state.player.x + 180,
      y: 220,
      vx: 0,
      vy: 0,
      hp: 80,
      maxHp: 80,
      radius: 22,
      fireCooldown: 9,
      hitFlash: 0,
      patrolMinX: 200,
      patrolMaxX: 400,
      phaseOffset: 0,
    },
  ];
  stepContraFrame(state, 0.02, { ...idleInput(), autoShoot: true }, () => 0.3);
  const initialVy = state.bullets.reduce((acc, b) => acc + b.vy, 0);
  for (let i = 0; i < 6; i++) {
    stepContraFrame(state, 0.04, idleInput(), () => 0.3);
  }
  const steeredVy = state.bullets.reduce((acc, b) => acc + b.vy, 0);
  assert.ok(steeredVy > initialVy, 'Homing missiles should curve upward toward drone target');
});

test('Lab 3D power and stamina upgrades increase Contra maxHp and bullet damage', () => {
  const base = createContraRunState(LAST_WAR_SECTORS[0], () => 0.3);
  const upgraded = createContraRunState(LAST_WAR_SECTORS[0], () => 0.3, {
    powerLevel: 5,
    staminaLevel: 4,
  });

  assert.equal(upgraded.player.maxHp, 145);
  assert.equal(upgraded.player.hp, 145);

  base.player.fireCooldown = 0;
  upgraded.player.fireCooldown = 0;
  stepContraFrame(base, 0.02, { ...idleInput(), shoot: true }, () => 0.3);
  stepContraFrame(upgraded, 0.02, { ...idleInput(), shoot: true }, () => 0.3);

  assert.ok(upgraded.bullets[0].damage > base.bullets[0].damage);
});

test('advancing across missions yields distinct Contra terrain and hazard pit layouts', () => {
  const signatures = new Set(
    LAST_WAR_SECTORS.map((sector) => {
      const s = createContraRunState(sector, () => 0.3);
      return JSON.stringify({
        pits: s.hazardPits,
        elevated: s.platforms.filter((p) => !p.isGround).map((p) => [p.x, p.y, p.width]),
      });
    })
  );
  assert.equal(
    signatures.size,
    LAST_WAR_SECTORS.length,
    'Each sector 1..5 must generate a unique platform and hazard pit layout'
  );
});

test('Contra Acid enemies fire arcing flasks while Base enemies fire 3-way alkali sprays', () => {
  const acidState = createContraRunState(LAST_WAR_SECTORS[0], () => 0.3);
  acidState.enemies = [
    {
      id: 801,
      kind: 'runner',
      polarity: 'acid',
      attackStyle: 'acid_lob',
      formula: 'HCl',
      x: acidState.player.x + 210,
      y: 0,
      vx: 0,
      vy: 0,
      hp: 40,
      maxHp: 40,
      radius: 22,
      fireCooldown: 0.01,
      hitFlash: 0,
      patrolMinX: 250,
      patrolMaxX: 380,
      phaseOffset: 0,
    },
  ];
  stepContraFrame(acidState, 0.02, idleInput(), () => 0.3);
  const acidBullet = acidState.bullets.find((b) => !b.fromPlayer);
  assert.ok(acidBullet, 'Acid runner should fire a flask projectile');
  assert.equal(acidBullet.chemicalKind, 'acid');
  assert.ok((acidBullet.gravity ?? 0) > 0, 'Acid throw should follow a parabolic arc');
  const vyStart = acidBullet.vy;
  stepContraFrame(acidState, 0.05, idleInput(), () => 0.3);
  assert.ok(acidBullet.vy < vyStart, 'Gravity should pull arcing acid projectile downward');

  const baseState = createContraRunState(LAST_WAR_SECTORS[1], () => 0.3);
  baseState.enemies = [
    {
      id: 802,
      kind: 'sniper',
      polarity: 'base',
      attackStyle: 'base_spray',
      formula: 'OH⁻',
      x: baseState.player.x + 220,
      y: 100,
      vx: 0,
      vy: 0,
      hp: 40,
      maxHp: 40,
      radius: 22,
      fireCooldown: 0.01,
      hitFlash: 0,
      patrolMinX: 280,
      patrolMaxX: 380,
      phaseOffset: 0,
    },
  ];
  stepContraFrame(baseState, 0.02, idleInput(), () => 0.3);
  const baseBullets = baseState.bullets.filter((b) => !b.fromPlayer);
  assert.equal(baseBullets.length, 3, 'Base sprayer should emit a 3-way alkali spray');
  assert.ok(baseBullets.every((b) => b.chemicalKind === 'base'));
});


