import { CHEMISTRY_GATE_BANK, ChemistryGatePrompt, LastWarSector } from './lastWarData';
import { GATE_MAX_SECONDS, GATE_MIN_SECONDS, getGateDurationForSector } from './lastWarEngine';

export type UnitKind = 'scientist' | 'turret';
export type MutantKind = 'green' | 'purple' | 'boss';

export interface LabUnit {
  id: number;
  kind: UnitKind;
  x: number; // 150..460
  y: number; // 140..440
  hp: number;
  maxHp: number;
  damage: number;
  fireInterval: number;
  fireCooldown: number;
  recoil: number;
  beamColor: string;
}

export interface VirusMutant {
  id: number;
  kind: MutantKind;
  formula: string;
  x: number;
  y: number;
  speed: number;
  hp: number;
  maxHp: number;
  radius: number;
  damage: number;
  attackCooldown: number;
  hitFlash: number;
  wobble: number;
}

export interface LabProjectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  color: string;
}

export interface LabParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

export interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface ActiveQuizChallenge {
  id: number;
  promptData: ChemistryGatePrompt;
  options: [string, string];
  correctIndex: 0 | 1;
  durationSeconds: number;
  timeRemaining: number;
}

export interface QuizLogEntry {
  topic: string;
  prompt: string;
  selectedAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  explanation: string;
}

export interface LabBattleState {
  phase: 'playing' | 'victory' | 'defeat';
  sector: LastWarSector;
  arenaWidth: number;
  arenaHeight: number;
  elapsedSeconds: number;
  wave: 1 | 2 | 3;
  waveEnemiesRemainingToSpawn: number;
  spawnCooldown: number;
  bossSpawned: boolean;
  reagent: number; // Blue flask currency (0..300)
  maxReagent: number;
  score: number;
  kills: number;
  baseHp: number;
  baseMaxHp: number;
  shieldHp: number;
  shieldMaxHp: number;
  teamAttackMult: number;
  autoMode: boolean;
  speedMultiplier: 1 | 2;
  novaFlash: number; // 0..1 visual shockwave
  nextId: number;
  units: LabUnit[];
  mutants: VirusMutant[];
  projectiles: LabProjectile[];
  particles: LabParticle[];
  callouts: FloatingCallout[];
  activeQuiz: ActiveQuizChallenge | null;
  quizCooldown: number;
  quizPool: ChemistryGatePrompt[];
  quizPoolIdx: number;
  quizLogs: QuizLogEntry[];
  toast: { text: string; ok: boolean; timer: number } | null;
}

export const SKILL_COSTS = {
  scientist: 50,
  turret: 75,
  bomb: 80,
  shield: 60,
} as const;

function buildQuizPool(topic: string, rng: () => number): ChemistryGatePrompt[] {
  const primary = CHEMISTRY_GATE_BANK.filter((q) => q.topic === topic);
  const secondary = CHEMISTRY_GATE_BANK.filter((q) => q.topic !== topic);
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

export function createLabBattleState(
  sector: LastWarSector,
  rng: () => number = Math.random
): LabBattleState {
  const initialUnits: LabUnit[] = [
    {
      id: 1,
      kind: 'scientist',
      x: 240,
      y: 230,
      hp: 120,
      maxHp: 120,
      damage: 22,
      fireInterval: 0.72,
      fireCooldown: 0.2,
      recoil: 0,
      beamColor: '#38BDF8',
    },
    {
      id: 2,
      kind: 'scientist',
      x: 275,
      y: 345,
      hp: 120,
      maxHp: 120,
      damage: 22,
      fireInterval: 0.72,
      fireCooldown: 0.45,
      recoil: 0,
      beamColor: '#22D3EE',
    },
    {
      id: 3,
      kind: 'turret',
      x: 210,
      y: 300,
      hp: 180,
      maxHp: 180,
      damage: 30,
      fireInterval: 0.9,
      fireCooldown: 0.35,
      recoil: 0,
      beamColor: '#FACC15',
    },
  ];

  const state: LabBattleState = {
    phase: 'playing',
    sector,
    arenaWidth: 1000,
    arenaHeight: 560,
    elapsedSeconds: 0,
    wave: 1,
    waveEnemiesRemainingToSpawn: 4,
    spawnCooldown: 1.0,
    bossSpawned: false,
    reagent: 95,
    maxReagent: 300,
    score: 0,
    kills: 0,
    baseHp: 500,
    baseMaxHp: 500,
    shieldHp: 200,
    shieldMaxHp: 250,
    teamAttackMult: 1.0,
    autoMode: false,
    speedMultiplier: 1,
    novaFlash: 0,
    nextId: 10,
    units: initialUnits,
    mutants: [],
    projectiles: [],
    particles: [],
    callouts: [],
    activeQuiz: null,
    quizCooldown: 0.2,
    quizPool: buildQuizPool(sector.topic, rng),
    quizPoolIdx: 0,
    quizLogs: [],
    toast: null,
  };

  // Pre-populate 3 advancing virus mutants so combat begins immediately
  spawnMutant(state, 'green', rng);
  spawnMutant(state, 'purple', rng);
  spawnMutant(state, 'green', rng);
  if (state.mutants[0]) {
    state.mutants[0].x = 740;
    state.mutants[0].y = 225;
  }
  if (state.mutants[1]) {
    state.mutants[1].x = 815;
    state.mutants[1].y = 330;
  }
  if (state.mutants[2]) {
    state.mutants[2].x = 875;
    state.mutants[2].y = 265;
  }

  return state;
}

function addBurst(
  state: LabBattleState,
  x: number,
  y: number,
  color: string,
  count: number,
  rng: () => number
) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + rng() * 0.4;
    const spd = 45 + rng() * 140;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      color,
      life: 0.35 + rng() * 0.25,
      maxLife: 0.6,
      size: 0.8 + rng() * 0.8,
    });
  }
}

function addCallout(state: LabBattleState, x: number, y: number, text: string, color: string) {
  state.callouts.push({
    id: state.nextId++,
    x,
    y,
    text,
    color,
    life: 0.85,
    maxLife: 0.85,
  });
}

export function spawnQuizChallenge(
  state: LabBattleState,
  rng: () => number = Math.random
): void {
  const promptData = state.quizPool[state.quizPoolIdx % state.quizPool.length];
  state.quizPoolIdx++;
  const correctFirst = rng() < 0.5;
  const durationSeconds = Math.max(
    GATE_MIN_SECONDS,
    Math.min(GATE_MAX_SECONDS, getGateDurationForSector(state.sector.id))
  );

  state.activeQuiz = {
    id: state.nextId++,
    promptData,
    options: correctFirst
      ? [promptData.correctOption, promptData.wrongOption]
      : [promptData.wrongOption, promptData.correctOption],
    correctIndex: correctFirst ? 0 : 1,
    durationSeconds,
    timeRemaining: durationSeconds,
  };
}

const MUTANT_FORMULAS_ACID = ['H⁺', 'HCl', 'H₂SO₄', 'CH₃COOH'];
const MUTANT_FORMULAS_BASE = ['OH⁻', 'NaOH', 'NH₃', 'Ca(OH)₂'];

function spawnMutant(state: LabBattleState, kind: MutantKind, rng: () => number) {
  const laneY = 175 + rng() * 235;
  const isBoss = kind === 'boss';
  const hp = isBoss
    ? state.sector.bossMaxHp * 2.4
    : Math.round((48 + state.sector.id * 16 + state.wave * 18) * (kind === 'purple' ? 1.25 : 1));
  const formulas = kind === 'purple' ? MUTANT_FORMULAS_BASE : MUTANT_FORMULAS_ACID;
  const formula = isBoss
    ? state.sector.bossFormula.split(' ')[0]
    : formulas[Math.floor(rng() * formulas.length)];

  state.mutants.push({
    id: state.nextId++,
    kind,
    formula,
    x: isBoss ? 880 : 885 + rng() * 55,
    y: isBoss ? 290 : laneY,
    speed: isBoss ? 24 : 38 + state.sector.id * 4 + rng() * 14,
    hp,
    maxHp: hp,
    radius: isBoss ? 52 : 24,
    damage: isBoss ? 28 : 11,
    attackCooldown: 0.4,
    hitFlash: 0,
    wobble: rng() * Math.PI * 2,
  });
}

export function deployLabUnit(
  state: LabBattleState,
  kind: UnitKind,
  rng: () => number = Math.random
): boolean {
  if (state.phase !== 'playing') return false;
  const cost = kind === 'scientist' ? SKILL_COSTS.scientist : SKILL_COSTS.turret;
  if (state.reagent < cost || state.units.length >= 10) return false;

  state.reagent -= cost;
  const slotIdx = state.units.length;
  const col = slotIdx % 3;
  const row = Math.floor(slotIdx / 3);
  const x = 195 + col * 68 + (rng() - 0.5) * 18;
  const y = 175 + ((row * 95 + col * 42) % 240);

  state.units.push({
    id: state.nextId++,
    kind,
    x,
    y,
    hp: kind === 'scientist' ? 130 : 210,
    maxHp: kind === 'scientist' ? 130 : 210,
    damage: kind === 'scientist' ? 24 : 34,
    fireInterval: kind === 'scientist' ? 0.68 : 0.82,
    fireCooldown: 0.15,
    recoil: 0,
    beamColor: kind === 'scientist' ? '#38BDF8' : '#FACC15',
  });
  addBurst(state, x, y, '#38BDF8', 12, rng);
  state.toast = {
    text: kind === 'scientist' ? '+1 Ilmuwan Penembak Dikerahkan!' : '+1 Turret Plasma Dikerahkan!',
    ok: true,
    timer: 2.0,
  };
  return true;
}

export function castNeutralizeBomb(
  state: LabBattleState,
  rng: () => number = Math.random
): boolean {
  if (state.phase !== 'playing') return false;
  if (state.reagent < SKILL_COSTS.bomb) return false;

  state.reagent -= SKILL_COSTS.bomb;
  state.novaFlash = 1.0;

  for (let i = state.mutants.length - 1; i >= 0; i--) {
    const m = state.mutants[i];
    const dmg = Math.round(95 * state.teamAttackMult);
    m.hp -= dmg;
    m.hitFlash = 1;
    addBurst(state, m.x, m.y, '#22D3EE', 10, rng);
    addCallout(state, m.x, m.y - 24, `-${dmg}`, '#67E8F9');
    if (m.hp <= 0) {
      state.kills += 1;
      state.score += m.kind === 'boss' ? 400 : 40;
      state.reagent = Math.min(state.maxReagent, state.reagent + 10);
      state.mutants.splice(i, 1);
    }
  }

  state.toast = { text: 'Bom Netralisasi pH 7 Menghantam Semua Virus!', ok: true, timer: 2.2 };
  return true;
}

export function castBufferShield(
  state: LabBattleState,
  rng: () => number = Math.random
): boolean {
  if (state.phase !== 'playing') return false;
  if (state.reagent < SKILL_COSTS.shield) return false;

  state.reagent -= SKILL_COSTS.shield;
  state.shieldHp = Math.min(state.shieldMaxHp, state.shieldHp + 130);
  for (const u of state.units) {
    u.hp = Math.min(u.maxHp, u.hp + 55);
    addBurst(state, u.x, u.y, '#34D399', 6, rng);
  }
  state.toast = { text: 'Perisai Buffer pH 7 & Pemulihan Tim Aktif!', ok: true, timer: 2.2 };
  return true;
}

export function triggerManualVolley(state: LabBattleState): boolean {
  if (state.phase !== 'playing' || state.mutants.length === 0) return false;
  for (const u of state.units) {
    const target = state.mutants[0];
    const dx = target.x - u.x;
    const dy = target.y - u.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    state.projectiles.push({
      id: state.nextId++,
      x: u.x + 18,
      y: u.y,
      vx: (dx / dist) * 620,
      vy: (dy / dist) * 620,
      damage: Math.round(u.damage * state.teamAttackMult * 1.15),
      color: u.beamColor,
    });
    u.recoil = 1;
  }
  return true;
}

export function answerActiveQuiz(
  state: LabBattleState,
  chosenIndex: 0 | 1 | null,
  rng: () => number = Math.random
): QuizLogEntry | null {
  const q = state.activeQuiz;
  if (!q || state.phase !== 'playing') return null;

  const isCorrect = chosenIndex !== null && chosenIndex === q.correctIndex;
  const selectedAnswer = chosenIndex !== null ? q.options[chosenIndex] : 'Waktu Habis';

  const log: QuizLogEntry = {
    topic: q.promptData.topic,
    prompt: q.promptData.prompt,
    selectedAnswer,
    correctAnswer: q.promptData.correctOption,
    isCorrect,
    explanation: q.promptData.explanation,
  };
  state.quizLogs.push(log);
  state.activeQuiz = null;
  state.quizCooldown = 5.5;

  if (isCorrect) {
    state.reagent = Math.min(state.maxReagent, state.reagent + 60);
    state.score += 140;
    state.teamAttackMult = Math.min(1.75, +(state.teamAttackMult + 0.15).toFixed(2));
    state.shieldHp = Math.min(state.shieldMaxHp, state.shieldHp + 45);
    state.toast = {
      text: `BENAR! +60 Reagen & Serangan Tim ×${state.teamAttackMult.toFixed(2)}`,
      ok: true,
      timer: 2.6,
    };
    addBurst(state, 240, 290, '#34D399', 16, rng);
  } else {
    spawnMutant(state, 'purple', rng);
    state.toast = {
      text:
        chosenIndex === null
          ? `Waktu Habis! Kunci: ${q.promptData.correctOption}`
          : `Belum tepat! Kunci: ${q.promptData.correctOption}`,
      ok: false,
      timer: 2.8,
    };
  }
  return log;
}

export interface LabBattleStepEvents {
  quizResolved: QuizLogEntry | null;
  enemyKilled: number;
  phaseChanged: 'victory' | 'defeat' | null;
}

export function stepLabBattleFrame(
  state: LabBattleState,
  rawDt: number,
  rng: () => number = Math.random
): LabBattleStepEvents {
  const events: LabBattleStepEvents = {
    quizResolved: null,
    enemyKilled: 0,
    phaseChanged: null,
  };

  if (state.phase !== 'playing') return events;

  const dt = Math.min(0.05, Math.max(0, rawDt)) * state.speedMultiplier;
  state.elapsedSeconds += dt;
  state.reagent = Math.min(state.maxReagent, state.reagent + dt * 4.5);
  state.novaFlash = Math.max(0, state.novaFlash - dt * 2.2);

  if (state.toast) {
    state.toast.timer -= dt;
    if (state.toast.timer <= 0) state.toast = null;
  }

  // Quiz challenge 10-15s timer
  if (state.activeQuiz) {
    state.activeQuiz.timeRemaining = Math.max(0, state.activeQuiz.timeRemaining - dt / state.speedMultiplier);
    if (state.activeQuiz.timeRemaining <= 0) {
      events.quizResolved = answerActiveQuiz(state, null, rng);
    }
  } else {
    state.quizCooldown -= dt;
    if (state.quizCooldown <= 0) {
      spawnQuizChallenge(state, rng);
    }
  }

  // Auto-deploy assistant when AUTO toggle is active
  if (state.autoMode) {
    if (state.shieldHp < 80 && state.reagent >= SKILL_COSTS.shield) {
      castBufferShield(state, rng);
    } else if (state.units.length < 6 && state.reagent >= SKILL_COSTS.turret && state.units.length % 2 === 1) {
      deployLabUnit(state, 'turret', rng);
    } else if (state.units.length < 7 && state.reagent >= SKILL_COSTS.scientist) {
      deployLabUnit(state, 'scientist', rng);
    } else if (state.mutants.length >= 5 && state.reagent >= SKILL_COSTS.bomb) {
      castNeutralizeBomb(state, rng);
    }
  }

  // Wave & Boss Spawner
  if (state.waveEnemiesRemainingToSpawn > 0) {
    state.spawnCooldown -= dt;
    if (state.spawnCooldown <= 0) {
      const kind: MutantKind = rng() < 0.45 ? 'purple' : 'green';
      spawnMutant(state, kind, rng);
      state.waveEnemiesRemainingToSpawn--;
      state.spawnCooldown = Math.max(0.85, 1.75 - state.wave * 0.25);
    }
  } else if (state.wave < 3 && state.mutants.length === 0) {
    state.wave = (state.wave + 1) as 1 | 2 | 3;
    state.waveEnemiesRemainingToSpawn = 5 + state.wave * 2;
    state.spawnCooldown = 0.8;
    state.toast = { text: `Gelombang ${state.wave}/3 Menyerbu Laboratorium!`, ok: true, timer: 2.2 };
  } else if (state.wave === 3 && !state.bossSpawned) {
    state.bossSpawned = true;
    spawnMutant(state, 'boss', rng);
    state.toast = { text: `PERINGATAN: ${state.sector.bossName} Muncul!`, ok: false, timer: 2.8 };
  }

  // Friendly Units Auto-Fire
  for (const u of state.units) {
    u.recoil = Math.max(0, u.recoil - dt * 5);
    u.fireCooldown -= dt;
    if (u.fireCooldown <= 0 && state.mutants.length > 0) {
      // Target closest mutant
      let closest = state.mutants[0];
      let bestDist = Infinity;
      for (const m of state.mutants) {
        const d = Math.hypot(m.x - u.x, m.y - u.y);
        if (d < bestDist) {
          bestDist = d;
          closest = m;
        }
      }
      const dx = closest.x - u.x;
      const dy = closest.y - u.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      state.projectiles.push({
        id: state.nextId++,
        x: u.x + 20,
        y: u.y,
        vx: (dx / len) * 560,
        vy: (dy / len) * 560,
        damage: Math.round(u.damage * state.teamAttackMult),
        color: u.beamColor,
      });
      u.fireCooldown = u.fireInterval;
      u.recoil = 1;
    }
  }

  // Advance Projectiles & Hit Mutants
  const aliveProj: LabProjectile[] = [];
  for (const p of state.projectiles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.x < 40 || p.x > 1020 || p.y < 40 || p.y > 540) continue;

    let hit = false;
    for (let i = 0; i < state.mutants.length; i++) {
      const m = state.mutants[i];
      const dx = p.x - m.x;
      const dy = p.y - m.y;
      const r = m.radius + 8;
      if (dx * dx + dy * dy <= r * r) {
        hit = true;
        m.hp -= p.damage;
        m.hitFlash = 1;
        addBurst(state, p.x, p.y, p.color, 5, rng);
        addCallout(state, m.x + (rng() - 0.5) * 16, m.y - 26, `-${p.damage}`, '#FCA5A5');
        if (m.hp <= 0) {
          events.enemyKilled++;
          state.kills++;
          state.score += m.kind === 'boss' ? 500 : 35;
          state.reagent = Math.min(state.maxReagent, state.reagent + (m.kind === 'boss' ? 80 : 12));
          addBurst(state, m.x, m.y, m.kind === 'green' ? '#84CC16' : '#C084FC', 16, rng);
          state.mutants.splice(i, 1);
        }
        break;
      }
    }
    if (!hit) aliveProj.push(p);
  }
  state.projectiles = aliveProj;

  // Advance Virus Mutants Leftward Toward Base Shield
  const shieldBarrierX = 335;
  for (const m of state.mutants) {
    m.wobble += dt * 5;
    m.hitFlash = Math.max(0, m.hitFlash - dt * 5);

    if (m.x > shieldBarrierX + m.radius) {
      m.x -= m.speed * dt;
    } else {
      m.attackCooldown -= dt;
      if (m.attackCooldown <= 0) {
        m.attackCooldown = 1.05;
        addBurst(state, shieldBarrierX, m.y, '#F43F5E', 6, rng);
        if (state.shieldHp > 0) {
          state.shieldHp = Math.max(0, state.shieldHp - m.damage);
        } else {
          state.baseHp = Math.max(0, state.baseHp - m.damage);
          if (state.baseHp <= 0) {
            state.phase = 'defeat';
            events.phaseChanged = 'defeat';
            return events;
          }
        }
      }
    }
  }

  // Check Victory: Wave 3 Boss defeated and all wave 3 mutants cleared
  if (
    state.wave === 3 &&
    state.bossSpawned &&
    state.waveEnemiesRemainingToSpawn === 0 &&
    state.mutants.length === 0
  ) {
    state.phase = 'victory';
    state.score += 300 + Math.round(state.baseHp * 0.5);
    events.phaseChanged = 'victory';
  }

  // Step particles & floating callouts
  state.particles = state.particles.filter((pt) => {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    return pt.life > 0;
  });

  state.callouts = state.callouts.filter((c) => {
    c.y -= 28 * dt;
    c.life -= dt;
    return c.life > 0;
  });

  return events;
}
