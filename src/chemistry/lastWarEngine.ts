import { CHEMISTRY_GATE_BANK, ChemistryGatePrompt, LastWarSector } from './lastWarData';
import { CharacterStance, getCharacterCombatBonuses } from './progress';

export type LaneSide = 'left' | 'right';

export const GATE_MIN_SECONDS = 10;
export const GATE_MAX_SECONDS = 15;

export function getGateDurationForSector(sectorId: number): number {
  return sectorId >= 3 ? 14 : 12;
}

export interface ChemistryGatePair {
  id: number;
  y: number;
  promptData: ChemistryGatePrompt;
  correctSide: LaneSide;
  leftHpBoost: number;
  rightHpBoost: number;
  durationSeconds: number;
  timeRemaining: number;
  resolved: boolean;
}

export type ChemicalPolarity = 'acid' | 'base';
export type LastWarEnemyRole =
  | 'acid_thrower'
  | 'base_sprayer'
  | 'acid_charger'
  | 'base_bomber';

export interface HordeMonster {
  id: number;
  x: number;
  y: number;
  vy: number;
  vx: number;
  hp: number;
  maxHp: number;
  radius: number;
  formula: string;
  polarity: ChemicalPolarity;
  role: LastWarEnemyRole;
  fireCooldown: number;
  color: string;
  highlight: string;
  hitFlash: number;
  wobble: number;
}

export interface ReagentBarrel {
  id: number;
  x: number;
  y: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  rewardKind: 'squad' | 'weapon' | 'shield';
  rewardAmount: number;
  label: string;
  hitFlash: number;
}

export interface SquadBullet {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  radius: number;
}

export interface CanvasParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface GateLogEntry {
  prompt: string;
  topic: string;
  selectedAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  explanation: string;
}

export interface BossBullet {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  chemicalKind?: 'acid' | 'base' | 'boss';
}

export interface StageBoss {
  active: boolean;
  name: string;
  formula: string;
  x: number;
  y: number;
  vx: number;
  hp: number;
  maxHp: number;
  radius: number;
  hitFlash: number;
  shieldActive: boolean;
  shieldTriggeredAt: number[];
  fireCooldown: number;
  attackPhase: number;
}

export interface LastWarRunState {
  phase: 'playing' | 'victory' | 'defeat';
  arenaWidth: number;
  arenaHeight: number;
  sector: LastWarSector;
  squadX: number;
  squadCount: number;
  shieldHp: number;
  weaponLevel: 1 | 2 | 3;
  powerLevel: number;
  staminaLevel: number;
  characterStance: CharacterStance;
  score: number;
  kills: number;
  combo: number;
  progress: number; // 0..100 before Boss
  roadScroll: number;
  fireCooldown: number;
  waveTimer: number;
  gateCooldown: number;
  barrelCooldown: number;
  nextEntityId: number;
  bullets: SquadBullet[];
  bossBullets: BossBullet[];
  enemyBullets: BossBullet[];
  monsters: HordeMonster[];
  barrels: ReagentBarrel[];
  gates: ChemistryGatePair[];
  particles: CanvasParticle[];
  boss: StageBoss;
  activePromptBanner: string | null;
  gateTimeRemaining: number | null;
  gateDurationSeconds: number | null;
  toast: { text: string; ok: boolean; timer: number } | null;
  gateLogs: GateLogEntry[];
  gatePool: ChemistryGatePrompt[];
  gatePoolIdx: number;
}

export interface StepInput {
  moveLeft: boolean;
  moveRight: boolean;
  pointerTargetX: number | null;
  burstFire: boolean;
}

function buildGatePool(topic: string, rng: () => number): ChemistryGatePrompt[] {
  const primary = CHEMISTRY_GATE_BANK.filter((g) => g.topic === topic);
  const secondary = CHEMISTRY_GATE_BANK.filter((g) => g.topic !== topic);

  const shuffle = (arr: ChemistryGatePrompt[]) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  return [...shuffle(primary), ...shuffle(secondary)];
}

export function createLastWarRunState(
  sector: LastWarSector,
  arenaWidth = 760,
  arenaHeight = 460,
  rng: () => number = Math.random,
  bonuses?: { powerLevel?: number; staminaLevel?: number; characterStance?: CharacterStance }
): LastWarRunState {
  const combat = getCharacterCombatBonuses(bonuses ?? {});
  return {
    phase: 'playing',
    arenaWidth,
    arenaHeight,
    sector,
    squadX: arenaWidth * 0.5,
    squadCount: 4 + combat.lastWarBonusSquad,
    shieldHp: 2 + combat.lastWarBonusShield,
    weaponLevel: 1,
    powerLevel: combat.powerLevel,
    staminaLevel: combat.staminaLevel,
    characterStance: combat.characterStance,
    score: 0,
    kills: 0,
    combo: 0,
    progress: 0,
    roadScroll: 0,
    fireCooldown: 0.1,
    waveTimer: 0.4,
    gateCooldown: 1.3,
    barrelCooldown: 2.6,
    nextEntityId: 1,
    bullets: [],
    bossBullets: [],
    enemyBullets: [],
    monsters: [],
    barrels: [],
    gates: [],
    particles: [],
    boss: {
      active: false,
      name: sector.bossName,
      formula: sector.bossFormula,
      x: arenaWidth * 0.5,
      y: -70,
      vx: 78,
      hp: sector.bossMaxHp,
      maxHp: sector.bossMaxHp,
      radius: 44,
      hitFlash: 0,
      shieldActive: false,
      shieldTriggeredAt: [0.65, 0.3],
      fireCooldown: 1.1,
      attackPhase: 0,
    },
    activePromptBanner: null,
    gateTimeRemaining: null,
    gateDurationSeconds: null,
    toast: null,
    gateLogs: [],
    gatePool: buildGatePool(sector.topic, rng),
    gatePoolIdx: 0,
  };
}

function spawnBurst(
  state: LastWarRunState,
  x: number,
  y: number,
  color: string,
  count = 10,
  rng: () => number = Math.random
) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + rng() * 0.35;
    const spd = 60 + rng() * 140;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      radius: 2 + rng() * 3.2,
      color,
      life: 0.35 + rng() * 0.25,
      maxLife: 0.6,
    });
  }
}

function emitSquadVolley(state: LastWarRunState, isBurst: boolean) {
  const squadY = state.arenaHeight - 66;
  const visualTroops = Math.min(state.squadCount, 12);
  const streams =
    state.weaponLevel === 3
      ? [-28, -14, 0, 14, 28]
      : state.weaponLevel === 2
        ? [-16, 0, 16]
        : visualTroops >= 6
          ? [-10, 10]
          : [0];

  const powerMult = getCharacterCombatBonuses({
    powerLevel: state.powerLevel,
    staminaLevel: state.staminaLevel,
    characterStance: state.characterStance,
  }).damageMultiplier;
  const damagePerShot = Math.max(
    1,
    Math.round((1 + Math.floor(state.squadCount / 4)) * powerMult * (isBurst ? 2 : 1))
  );

  for (const offset of streams) {
    state.bullets.push({
      id: state.nextEntityId++,
      x: state.squadX + offset,
      y: squadY - 18,
      vx: offset * 1.4,
      vy: isBurst ? -640 : -520,
      damage: damagePerShot,
      radius: isBurst ? 5.5 : 4.2,
    });
  }
}

export function spawnChemistryGate(
  state: LastWarRunState,
  rng: () => number = Math.random
): void {
  const promptData = state.gatePool[state.gatePoolIdx % state.gatePool.length];
  state.gatePoolIdx++;
  const correctSide: LaneSide = rng() < 0.5 ? 'left' : 'right';
  const durationSeconds = getGateDurationForSector(state.sector.id);

  state.gates.push({
    id: state.nextEntityId++,
    y: -36,
    promptData,
    correctSide,
    leftHpBoost: 0,
    rightHpBoost: 0,
    durationSeconds,
    timeRemaining: durationSeconds,
    resolved: false,
  });
  state.activePromptBanner = promptData.prompt;
  state.gateTimeRemaining = durationSeconds;
  state.gateDurationSeconds = durationSeconds;
}

const ENEMY_SPECIES: Array<{
  formula: string;
  polarity: ChemicalPolarity;
  role: LastWarEnemyRole;
  color: string;
  highlight: string;
  hpMult: number;
  speedMult: number;
}> = [
  {
    formula: 'H⁺',
    polarity: 'acid',
    role: 'acid_thrower',
    color: '#F43F5E',
    highlight: '#FDA4AF',
    hpMult: 1.0,
    speedMult: 1.0,
  },
  {
    formula: 'HCl',
    polarity: 'acid',
    role: 'acid_charger',
    color: '#EA580C',
    highlight: '#FDBA74',
    hpMult: 0.95,
    speedMult: 1.24,
  },
  {
    formula: 'OH⁻',
    polarity: 'base',
    role: 'base_sprayer',
    color: '#0EA5E9',
    highlight: '#7DD3FC',
    hpMult: 1.05,
    speedMult: 0.96,
  },
  {
    formula: 'NaOH',
    polarity: 'base',
    role: 'base_bomber',
    color: '#8B5CF6',
    highlight: '#DDD6FE',
    hpMult: 1.45,
    speedMult: 0.82,
  },
];

function spawnHordeWave(state: LastWarRunState, rng: () => number) {
  const count = 3 + Math.min(3, Math.floor(state.progress / 30));
  const roadLeft = state.arenaWidth * 0.16;
  const roadWidth = state.arenaWidth * 0.68;
  const baseHp = 3 + Math.floor(state.sector.id * 1.6 + state.progress / 28);

  for (let i = 0; i < count; i++) {
    const spec = ENEMY_SPECIES[Math.floor(rng() * ENEMY_SPECIES.length)];
    const x = roadLeft + ((i + 0.5) / count) * roadWidth + (rng() - 0.5) * 26;
    const hp = Math.max(2, Math.round(baseHp * spec.hpMult));
    state.monsters.push({
      id: state.nextEntityId++,
      x,
      y: -26 - rng() * 34,
      vy: (64 + state.sector.id * 6 + rng() * 18) * spec.speedMult,
      vx: (rng() - 0.5) * 24,
      hp,
      maxHp: hp,
      radius: spec.role === 'base_bomber' ? 22 : 19,
      formula: spec.formula,
      polarity: spec.polarity,
      role: spec.role,
      fireCooldown: 1.1 + rng() * 1.3,
      color: spec.color,
      highlight: spec.highlight,
      hitFlash: 0,
      wobble: rng() * Math.PI * 2,
    });
  }
}

function spawnReagentBarrel(state: LastWarRunState, rng: () => number) {
  const roll = rng();
  const rewardKind: ReagentBarrel['rewardKind'] =
    roll < 0.52 ? 'squad' : roll < 0.8 ? 'weapon' : 'shield';
  const rewardAmount = rewardKind === 'squad' ? 2 : rewardKind === 'weapon' ? 1 : 2;
  const label =
    rewardKind === 'squad'
      ? '+2 Ilmuwan'
      : rewardKind === 'weapon'
        ? 'Plasma Lv+'
        : 'Buffer pH 7';

  const roadLeft = state.arenaWidth * 0.22;
  const roadSpan = state.arenaWidth * 0.56;
  const hp = 6 + state.sector.id * 2;

  state.barrels.push({
    id: state.nextEntityId++,
    x: roadLeft + rng() * roadSpan,
    y: -28,
    vy: 74,
    hp,
    maxHp: hp,
    radius: 21,
    rewardKind,
    rewardAmount,
    label,
    hitFlash: 0,
  });
}

export interface StepEvents {
  shotFired: boolean;
  enemyKilled: number;
  barrelBroken: boolean;
  gateResolved: GateLogEntry | null;
  squadHit: boolean;
  phaseChanged: 'victory' | 'defeat' | null;
}

export function stepLastWarFrame(
  state: LastWarRunState,
  dt: number,
  input: StepInput,
  rng: () => number = Math.random
): StepEvents {
  const events: StepEvents = {
    shotFired: false,
    enemyKilled: 0,
    barrelBroken: false,
    gateResolved: null,
    squadHit: false,
    phaseChanged: null,
  };

  if (state.phase !== 'playing') return events;

  const clampedDt = Math.min(0.05, Math.max(0, dt));
  const roadMinX = state.arenaWidth * 0.14;
  const roadMaxX = state.arenaWidth * 0.86;

  // Move Squad smoothly
  const keySpeed = 420;
  if (input.moveLeft) state.squadX -= keySpeed * clampedDt;
  if (input.moveRight) state.squadX += keySpeed * clampedDt;
  if (input.pointerTargetX !== null && !input.moveLeft && !input.moveRight) {
    const diff = input.pointerTargetX - state.squadX;
    state.squadX += diff * Math.min(1, 14 * clampedDt);
  }
  state.squadX = Math.min(Math.max(state.squadX, roadMinX), roadMaxX);

  // Scroll highway & progress toward Boss (~52s corridor run so 2-3 timed gates spawn cleanly)
  state.roadScroll = (state.roadScroll + 165 * clampedDt) % 64;
  if (!state.boss.active) {
    state.progress = Math.min(100, state.progress + clampedDt * 1.9);
    if (state.progress >= 100) {
      state.boss.active = true;
      state.activePromptBanner = `BOSS MUNCUL: ${state.boss.name} (${state.boss.formula})!`;
    }
  }

  if (state.toast) {
    state.toast.timer -= clampedDt;
    if (state.toast.timer <= 0) state.toast = null;
  }

  // Auto-fire + burst shot
  state.fireCooldown -= clampedDt;
  const fireInterval = state.weaponLevel === 3 ? 0.16 : state.weaponLevel === 2 ? 0.2 : 0.24;
  if (input.burstFire && state.fireCooldown <= fireInterval * 0.45) {
    emitSquadVolley(state, true);
    state.fireCooldown = fireInterval;
    events.shotFired = true;
  } else if (state.fireCooldown <= 0) {
    emitSquadVolley(state, false);
    state.fireCooldown = fireInterval;
    events.shotFired = true;
  }

  // Spawners while marching toward Boss
  if (!state.boss.active) {
    state.waveTimer -= clampedDt;
    if (state.waveTimer <= 0) {
      spawnHordeWave(state, rng);
      state.waveTimer = 2.4;
    }

    state.gateCooldown -= clampedDt;
    if (state.gateCooldown <= 0 && state.gates.length === 0) {
      spawnChemistryGate(state, rng);
      state.gateCooldown = 6.2;
    }

    state.barrelCooldown -= clampedDt;
    if (state.barrelCooldown <= 0) {
      spawnReagentBarrel(state, rng);
      state.barrelCooldown = 4.6;
    }
  } else {
    // Stage Boss descends & patrols horizontally
    if (state.boss.y < 86) {
      state.boss.y += 72 * clampedDt;
    } else {
      state.boss.x += state.boss.vx * clampedDt;
      if (state.boss.x < state.arenaWidth * 0.22) {
        state.boss.x = state.arenaWidth * 0.22;
        state.boss.vx = Math.abs(state.boss.vx);
      } else if (state.boss.x > state.arenaWidth * 0.78) {
        state.boss.x = state.arenaWidth * 0.78;
        state.boss.vx = -Math.abs(state.boss.vx);
      }
    }
    if (state.boss.hitFlash > 0) {
      state.boss.hitFlash = Math.max(0, state.boss.hitFlash - clampedDt * 4);
    }
    // Boss fires acidic plasma projectiles toward the scientist squad!
    if (state.boss.y >= 80 && state.boss.hp > 0) {
      state.boss.fireCooldown -= clampedDt;
      if (state.boss.fireCooldown <= 0) {
        state.boss.fireCooldown = Math.max(0.95, 1.5 - state.sector.id * 0.1);
        state.boss.attackPhase += 1;
        const speed = 225 + state.sector.id * 16;
        const dx = state.squadX - state.boss.x;
        const dy = Math.max(120, state.arenaHeight - 66 - state.boss.y);
        const baseAngle = Math.atan2(dy, dx);
        const offsets = state.boss.attackPhase % 2 === 0 ? [-0.26, 0, 0.26] : [-0.13, 0.13];
        for (const off of offsets) {
          const ang = baseAngle + off;
          state.bossBullets.push({
            id: state.nextEntityId++,
            x: state.boss.x,
            y: state.boss.y + 34,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            radius: 9,
            color: off === 0 ? '#E879F9' : '#FB7185',
          });
        }
      }
    }

    // Boss periodically spawns mini acid slimes & chemistry gates so the player can grow squad during Boss fight
    state.waveTimer -= clampedDt;
    if (state.waveTimer <= 0) {
      spawnHordeWave(state, rng);
      state.waveTimer = 3.6;
    }
    state.gateCooldown -= clampedDt;
    if (state.gateCooldown <= 0 && state.gates.length === 0) {
      spawnChemistryGate(state, rng);
      state.gateCooldown = 7.5;
    }
  }

  // Advance bullets & resolve collisions
  const aliveBullets: SquadBullet[] = [];
  for (let i = 0; i < state.bullets.length; i++) {
    const b = state.bullets[i];
    b.x += b.vx * clampedDt;
    b.y += b.vy * clampedDt;
    if (b.y < -20) continue;

    let hitConsumed = false;

    // 1. Check Boss hit
    if (state.boss.active && state.boss.y > 0) {
      const dx = b.x - state.boss.x;
      const dy = b.y - state.boss.y;
      const rSum = b.radius + state.boss.radius;
      if (dx * dx + dy * dy <= rSum * rSum) {
        state.boss.hp = Math.max(0, state.boss.hp - b.damage);
        state.boss.hitFlash = 1;
        state.score += b.damage * 4;
        hitConsumed = true;
        spawnBurst(state, b.x, b.y, '#22D3EE', 4, rng);

        if (state.boss.hp <= 0) {
          state.phase = 'victory';
          state.score += 200 + state.squadCount * 15;
          spawnBurst(state, state.boss.x, state.boss.y, '#34D399', 26, rng);
          events.phaseChanged = 'victory';
        }
      }
    }

    // 2. Check Monster hits
    if (!hitConsumed) {
      for (let mIdx = 0; mIdx < state.monsters.length; mIdx++) {
        const m = state.monsters[mIdx];
        const dx = b.x - m.x;
        const dy = b.y - m.y;
        const rSum = b.radius + m.radius;
        if (dx * dx + dy * dy <= rSum * rSum) {
          m.hp -= b.damage;
          m.hitFlash = 1;
          hitConsumed = true;
          spawnBurst(state, b.x, b.y, m.highlight, 4, rng);
          if (m.hp <= 0) {
            state.kills += 1;
            state.combo += 1;
            state.score += 15 + Math.min(20, state.combo);
            events.enemyKilled += 1;
            spawnBurst(state, m.x, m.y, m.color, 12, rng);
            state.monsters.splice(mIdx, 1);
          }
          break;
        }
      }
    }

    // 3. Check Reagent Barrel hits
    if (!hitConsumed) {
      for (let bIdx = 0; bIdx < state.barrels.length; bIdx++) {
        const br = state.barrels[bIdx];
        const dx = b.x - br.x;
        const dy = b.y - br.y;
        const rSum = b.radius + br.radius;
        if (dx * dx + dy * dy <= rSum * rSum) {
          br.hp -= b.damage;
          br.hitFlash = 1;
          hitConsumed = true;
          if (br.hp <= 0) {
            events.barrelBroken = true;
            state.score += 40;
            spawnBurst(state, br.x, br.y, '#FBBF24', 14, rng);
            if (br.rewardKind === 'squad') {
              state.squadCount = Math.min(36, state.squadCount + br.rewardAmount);
              state.toast = { text: `+${br.rewardAmount} Ilmuwan dari Tong Reagen!`, ok: true, timer: 2.0 };
            } else if (br.rewardKind === 'weapon') {
              state.weaponLevel = Math.min(3, state.weaponLevel + 1) as 1 | 2 | 3;
              state.toast = { text: `Upgrade Senjata: Plasma Lv.${state.weaponLevel}!`, ok: true, timer: 2.0 };
            } else {
              state.shieldHp = Math.min(6, state.shieldHp + br.rewardAmount);
              state.toast = { text: `Perisai Buffer pH 7 (+${br.rewardAmount}) Aktif!`, ok: true, timer: 2.0 };
            }
            state.barrels.splice(bIdx, 1);
          }
          break;
        }
      }
    }

    if (!hitConsumed) aliveBullets.push(b);
  }
  state.bullets = aliveBullets;

  const squadLineY = state.arenaHeight - 66;

  // Advance monsters, emit chemical attacks (acid vs base), & check squad collision
  const aliveMonsters: HordeMonster[] = [];
  for (let i = 0; i < state.monsters.length; i++) {
    const m = state.monsters[i];
    m.wobble += clampedDt * 5;
    m.y += m.vy * clampedDt;

    if (m.role === 'acid_charger') {
      // Acid charger actively steers diagonally toward the player squad
      const chaseDir = Math.sign(state.squadX - m.x);
      m.x += (chaseDir * 34 + Math.sin(m.wobble) * 14) * clampedDt;
    } else {
      m.x += Math.sin(m.wobble) * 18 * clampedDt;
    }
    m.x = Math.min(Math.max(m.x, roadMinX), roadMaxX);
    if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - clampedDt * 5);

    // Chemical attack patterns while in mid-arena
    if (m.y > 28 && m.y < squadLineY - 120) {
      m.fireCooldown -= clampedDt;
      if (m.fireCooldown <= 0) {
        const dx = state.squadX - m.x;
        const dy = Math.max(100, squadLineY - m.y);
        const baseAng = Math.atan2(dy, dx);

        if (m.role === 'acid_thrower') {
          m.fireCooldown = Math.max(1.8, 2.55 - state.sector.id * 0.12);
          const spd = 235 + state.sector.id * 12;
          state.enemyBullets.push({
            id: state.nextEntityId++,
            x: m.x,
            y: m.y + 14,
            vx: Math.cos(baseAng) * spd,
            vy: Math.sin(baseAng) * spd,
            radius: 7,
            color: '#F97316',
            chemicalKind: 'acid',
          });
        } else if (m.role === 'base_sprayer') {
          m.fireCooldown = Math.max(2.1, 2.8 - state.sector.id * 0.12);
          const spd = 200 + state.sector.id * 10;
          for (const off of [-0.22, 0.22]) {
            const ang = Math.PI / 2 + off;
            state.enemyBullets.push({
              id: state.nextEntityId++,
              x: m.x,
              y: m.y + 14,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              radius: 7.5,
              color: '#38BDF8',
              chemicalKind: 'base',
            });
          }
        } else if (m.role === 'base_bomber') {
          m.fireCooldown = 2.9;
          state.enemyBullets.push({
            id: state.nextEntityId++,
            x: m.x,
            y: m.y + 16,
            vx: 0,
            vy: 155 + state.sector.id * 8,
            radius: 10.5,
            color: '#A78BFA',
            chemicalKind: 'base',
          });
        } else {
          // acid_charger: drops fast short-range vertical acid splash
          m.fireCooldown = 2.4;
          state.enemyBullets.push({
            id: state.nextEntityId++,
            x: m.x,
            y: m.y + 14,
            vx: dx * 0.25,
            vy: 230,
            radius: 7,
            color: '#FB7185',
            chemicalKind: 'acid',
          });
        }
      }
    }

    const dx = Math.abs(m.x - state.squadX);
    const hitSquad = m.y + m.radius >= squadLineY - 12 && m.y - m.radius <= squadLineY + 24 && dx < 44;

    if (hitSquad) {
      events.squadHit = true;
      state.combo = 0;
      spawnBurst(state, m.x, squadLineY, m.color, 10, rng);
      const chemLabel = m.polarity === 'base' ? 'basa' : 'asam';
      if (state.shieldHp > 0) {
        state.shieldHp -= 1;
        state.toast = { text: `Perisai Buffer menahan serangan ${chemLabel}!`, ok: true, timer: 1.4 };
      } else {
        state.squadCount = Math.max(0, state.squadCount - 1);
        state.toast = { text: `1 Ilmuwan tumbang oleh monster ${chemLabel}!`, ok: false, timer: 1.5 };
        if (state.squadCount <= 0) {
          state.phase = 'defeat';
          events.phaseChanged = 'defeat';
        }
      }
      continue;
    }

    if (m.y < state.arenaHeight + 36) {
      aliveMonsters.push(m);
    }
  }
  state.monsters = aliveMonsters;

  // Advance Enemy Chemical Projectiles (Acid vs Base) & check squad collision
  const aliveEnemyBullets: BossBullet[] = [];
  for (let i = 0; i < state.enemyBullets.length; i++) {
    const eb = state.enemyBullets[i];
    eb.x += eb.vx * clampedDt;
    eb.y += eb.vy * clampedDt;

    const hitSquad =
      eb.y + eb.radius >= squadLineY - 10 &&
      eb.y - eb.radius <= squadLineY + 20 &&
      Math.abs(eb.x - state.squadX) < 34;

    if (hitSquad) {
      events.squadHit = true;
      state.combo = 0;
      spawnBurst(state, eb.x, squadLineY, eb.color, 9, rng);
      const isBase = eb.chemicalKind === 'base';
      if (state.shieldHp > 0) {
        state.shieldHp -= 1;
        state.toast = {
          text: isBase
            ? 'Perisai Buffer menetralkan semburan Basa (OH⁻)!'
            : 'Perisai Buffer menahan lemparan Asam (H⁺)!',
          ok: true,
          timer: 1.4,
        };
      } else {
        state.squadCount = Math.max(0, state.squadCount - 1);
        state.toast = {
          text: isBase
            ? '1 Ilmuwan terkena semburan Basa korosif!'
            : '1 Ilmuwan terkena lemparan Asam kuat!',
          ok: false,
          timer: 1.5,
        };
        if (state.squadCount <= 0) {
          state.phase = 'defeat';
          events.phaseChanged = 'defeat';
        }
      }
      continue;
    }

    if (eb.y < state.arenaHeight + 36 && eb.x > 0 && eb.x < state.arenaWidth) {
      aliveEnemyBullets.push(eb);
    }
  }
  state.enemyBullets = aliveEnemyBullets;

  // Advance Boss Projectiles & check collision with player squad
  const aliveBossBullets: BossBullet[] = [];
  for (let i = 0; i < state.bossBullets.length; i++) {
    const bb = state.bossBullets[i];
    bb.x += bb.vx * clampedDt;
    bb.y += bb.vy * clampedDt;

    const hitSquad =
      bb.y + bb.radius >= squadLineY - 12 &&
      bb.y - bb.radius <= squadLineY + 22 &&
      Math.abs(bb.x - state.squadX) < 38;

    if (hitSquad) {
      events.squadHit = true;
      state.combo = 0;
      spawnBurst(state, bb.x, squadLineY, bb.color, 10, rng);
      if (state.shieldHp > 0) {
        state.shieldHp -= 1;
        state.toast = { text: 'Perisai Buffer menangkis tembakan Boss!', ok: true, timer: 1.5 };
      } else {
        state.squadCount = Math.max(0, state.squadCount - 1);
        state.toast = { text: '1 Ilmuwan terkena tembakan Boss!', ok: false, timer: 1.6 };
        if (state.squadCount <= 0) {
          state.phase = 'defeat';
          events.phaseChanged = 'defeat';
        }
      }
      continue;
    }

    if (bb.y < state.arenaHeight + 40 && bb.x > 0 && bb.x < state.arenaWidth) {
      aliveBossBullets.push(bb);
    }
  }
  state.bossBullets = aliveBossBullets;

  // Advance barrels
  state.barrels = state.barrels
    .map((br) => ({
      ...br,
      y: br.y + br.vy * clampedDt,
      hitFlash: Math.max(0, br.hitFlash - clampedDt * 5),
    }))
    .filter((br) => br.y < state.arenaHeight + 40);

  // Advance Dual Chemistry Gates (12-14s answer window) & evaluate Squad crossing
  const gateTriggerY = squadLineY - 14;
  const totalGateDistance = gateTriggerY - (-36);
  const aliveGates: ChemistryGatePair[] = [];
  for (let i = 0; i < state.gates.length; i++) {
    const g = state.gates[i];
    const gateSpeed = totalGateDistance / Math.max(GATE_MIN_SECONDS, g.durationSeconds);
    g.y += gateSpeed * clampedDt;
    g.timeRemaining = Math.max(0, g.timeRemaining - clampedDt);

    if (!g.resolved && (g.y >= gateTriggerY || g.timeRemaining <= 0)) {
      g.resolved = true;
      const chosenSide: LaneSide = state.squadX < state.arenaWidth * 0.5 ? 'left' : 'right';
      const isCorrect = chosenSide === g.correctSide;
      const selectedAnswer = isCorrect ? g.promptData.correctOption : g.promptData.wrongOption;

      const logEntry: GateLogEntry = {
        prompt: g.promptData.prompt,
        topic: g.promptData.topic,
        selectedAnswer,
        correctAnswer: g.promptData.correctOption,
        isCorrect,
        explanation: g.promptData.explanation,
      };
      state.gateLogs.push(logEntry);
      events.gateResolved = logEntry;

      if (isCorrect) {
        state.combo += 1;
        state.score += 80 + state.combo * 15;
        if (g.promptData.multiplier) {
          state.squadCount = Math.min(36, Math.max(state.squadCount + 3, state.squadCount * 2));
          state.weaponLevel = Math.min(3, state.weaponLevel + 1) as 1 | 2 | 3;
          state.toast = {
            text: `BENAR! Pasukan ×2 & Plasma Lv.${state.weaponLevel}!`,
            ok: true,
            timer: 2.5,
          };
        } else {
          state.squadCount = Math.min(36, state.squadCount + g.promptData.squadBonus);
          state.toast = {
            text: `BENAR! +${g.promptData.squadBonus} Ilmuwan · ${g.promptData.correctOption}`,
            ok: true,
            timer: 2.4,
          };
        }
        spawnBurst(state, state.squadX, squadLineY, '#34D399', 18, rng);
      } else {
        state.combo = 0;
        const loss = Math.max(1, Math.min(2, Math.floor(state.squadCount / 2)));
        state.squadCount = Math.max(0, state.squadCount - loss);
        state.toast = {
          text: `SALAH (-${loss} Ilmuwan)! Jawaban: ${g.promptData.correctOption}`,
          ok: false,
          timer: 2.8,
        };
        spawnBurst(state, state.squadX, squadLineY, '#F43F5E', 16, rng);
        if (state.squadCount <= 0) {
          state.phase = 'defeat';
          events.phaseChanged = 'defeat';
        }
      }

      if (!state.boss.active) {
        state.activePromptBanner = null;
      }
      state.gateTimeRemaining = null;
      state.gateDurationSeconds = null;
    }

    if (g.y < state.arenaHeight + 60 && !g.resolved) {
      aliveGates.push(g);
    }
  }
  state.gates = aliveGates;
  if (aliveGates.length > 0) {
    state.gateTimeRemaining = aliveGates[0].timeRemaining;
    state.gateDurationSeconds = aliveGates[0].durationSeconds;
  } else {
    state.gateTimeRemaining = null;
    state.gateDurationSeconds = null;
  }

  // Step particles
  const aliveParticles: CanvasParticle[] = [];
  for (let i = 0; i < state.particles.length; i++) {
    const p = state.particles[i];
    p.x += p.vx * clampedDt;
    p.y += p.vy * clampedDt;
    p.life -= clampedDt;
    if (p.life > 0) aliveParticles.push(p);
  }
  state.particles = aliveParticles;

  return events;
}
