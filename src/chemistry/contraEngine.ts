import { CHEMISTRY_GATE_BANK, ChemistryGatePrompt, LastWarSector } from './lastWarData';
import { GATE_MAX_SECONDS, GATE_MIN_SECONDS, getGateDurationForSector } from './lastWarEngine';
import { CharacterStance, getCharacterCombatBonuses } from './progress';

export type ContraWeaponType = 'normal' | 'spread' | 'laser' | 'flame' | 'homing';
export type ContraEnemyKind = 'runner' | 'sniper' | 'turret' | 'drone';
export type ContraEnemyPolarity = 'acid' | 'base';
export type ContraAttackStyle = 'acid_lob' | 'base_spray' | 'acid_mortar' | 'base_drop';
export type ContraPickupKind = 'S' | 'L' | 'F' | 'H' | 'B';

export interface ContraHazardPit {
  centerX: number;
  width: number;
}

export interface ContraPlatform {
  id: number;
  x: number;
  y: number; // height above ground (ground is 0)
  width: number;
  isGround?: boolean;
}

export interface ContraPlayer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  aimDx: number;
  aimDy: number;
  grounded: boolean;
  crouching: boolean;
  dropThroughTimer: number;
  hp: number;
  maxHp: number;
  shieldTimer: number;
  invulnTimer: number;
  weapon: ContraWeaponType;
  unlockedWeapons: ContraWeaponType[];
  fireCooldown: number;
  walkCycle: number;
  recoil: number;
  lastSafeX: number;
  lastSafeY: number;
}

export interface ContraEnemy {
  id: number;
  kind: ContraEnemyKind;
  formula: string;
  polarity?: ContraEnemyPolarity;
  attackStyle?: ContraAttackStyle;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  fireCooldown: number;
  hitFlash: number;
  patrolMinX: number;
  patrolMaxX: number;
  phaseOffset: number;
}

export interface ContraBullet {
  id: number;
  fromPlayer: boolean;
  weaponKind?: ContraWeaponType;
  chemicalKind?: ContraEnemyPolarity;
  gravity?: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  pierce: number;
  color: string;
  life: number;
  wavePhase?: number;
  wavePerpX?: number;
  wavePerpY?: number;
  splashRadius?: number;
}

export interface ContraCapsulePod {
  id: number;
  kind: ContraPickupKind;
  x: number;
  y: number;
  vx: number;
  baseY: number;
  phase: number;
}

export interface ContraPickup {
  id: number;
  kind: ContraPickupKind;
  x: number;
  y: number;
  vy: number;
  life: number;
}

export interface ContraParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

export interface ContraBoss {
  active: boolean;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  cannonPhase: number;
  hitFlash: number;
  formula: string;
}

export interface ContraQuizChallenge {
  id: number;
  promptData: ChemistryGatePrompt;
  options: [string, string];
  correctIndex: 0 | 1;
  durationSeconds: number;
  timeRemaining: number;
}

export interface ContraQuizLog {
  topic: string;
  prompt: string;
  selectedAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  explanation: string;
}

export interface ContraInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  shoot: boolean;
  autoShoot: boolean;
}

export interface ContraRunState {
  phase: 'playing' | 'victory' | 'defeat';
  sector: LastWarSector;
  stageLength: number;
  cameraX: number;
  elapsedSeconds: number;
  score: number;
  kills: number;
  powerLevel: number;
  staminaLevel: number;
  characterStance: CharacterStance;
  nextId: number;
  player: ContraPlayer;
  platforms: ContraPlatform[];
  hazardPits: ContraHazardPit[];
  enemies: ContraEnemy[];
  bullets: ContraBullet[];
  pods: ContraCapsulePod[];
  pickups: ContraPickup[];
  particles: ContraParticle[];
  boss: ContraBoss;
  checkpointThresholds: number[];
  nextCheckpointIdx: number;
  activeQuiz: ContraQuizChallenge | null;
  quizPool: ChemistryGatePrompt[];
  quizPoolIdx: number;
  quizLogs: ContraQuizLog[];
  toast: { text: string; ok: boolean; timer: number } | null;
}

const GRAVITY = 1320;
const JUMP_VELOCITY = 560;
const MOVE_SPEED = 275;
const STAGE_LENGTH = 3200;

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

function buildStageTerrain(sectorId: number): {
  platforms: ContraPlatform[];
  hazardPits: ContraHazardPit[];
} {
  let pid = 1;

  if (sectorId === 2) {
    // Sektor 2: Koridor Prisma Fenolftalein — jembatan melayang & 2 jurang indikator
    return {
      hazardPits: [
        { centerX: 775, width: 170 },
        { centerX: 1835, width: 190 },
      ],
      platforms: [
        { id: pid++, x: 0, y: 0, width: 700, isGround: true },
        { id: pid++, x: 850, y: 0, width: 900, isGround: true },
        { id: pid++, x: 1920, y: 0, width: 1410, isGround: true },
        { id: pid++, x: 240, y: 105, width: 210 },
        { id: pid++, x: 520, y: 180, width: 220 },
        { id: pid++, x: 675, y: 95, width: 230 },
        { id: pid++, x: 1080, y: 115, width: 240 },
        { id: pid++, x: 1380, y: 195, width: 250 },
        { id: pid++, x: 1730, y: 105, width: 260 },
        { id: pid++, x: 2160, y: 115, width: 240 },
        { id: pid++, x: 2480, y: 185, width: 230 },
        { id: pid++, x: 2790, y: 100, width: 210 },
      ],
    };
  }

  if (sectorId === 3) {
    // Sektor 3: Kondensor Kriogenik — jalur bertingkat tinggi & kolam cairan biru
    return {
      hazardPits: [
        { centerX: 1140, width: 220 },
        { centerX: 2210, width: 210 },
      ],
      platforms: [
        { id: pid++, x: 0, y: 0, width: 1040, isGround: true },
        { id: pid++, x: 1240, y: 0, width: 870, isGround: true },
        { id: pid++, x: 2310, y: 0, width: 1020, isGround: true },
        { id: pid++, x: 320, y: 90, width: 210 },
        { id: pid++, x: 610, y: 165, width: 220 },
        { id: pid++, x: 960, y: 105, width: 320 },
        { id: pid++, x: 1380, y: 125, width: 230 },
        { id: pid++, x: 1680, y: 200, width: 240 },
        { id: pid++, x: 2040, y: 110, width: 320 },
        { id: pid++, x: 2440, y: 135, width: 220 },
        { id: pid++, x: 2730, y: 95, width: 230 },
      ],
    };
  }

  if (sectorId === 4) {
    // Sektor 4: Kilang Buret Titrasi — 3 kolam titrasi & platform dua lantai
    return {
      hazardPits: [
        { centerX: 880, width: 160 },
        { centerX: 1660, width: 170 },
        { centerX: 2420, width: 170 },
      ],
      platforms: [
        { id: pid++, x: 0, y: 0, width: 810, isGround: true },
        { id: pid++, x: 950, y: 0, width: 635, isGround: true },
        { id: pid++, x: 1735, y: 0, width: 610, isGround: true },
        { id: pid++, x: 2495, y: 0, width: 835, isGround: true },
        { id: pid++, x: 260, y: 95, width: 200 },
        { id: pid++, x: 520, y: 175, width: 220 },
        { id: pid++, x: 780, y: 105, width: 220 },
        { id: pid++, x: 1120, y: 125, width: 240 },
        { id: pid++, x: 1410, y: 190, width: 210 },
        { id: pid++, x: 1565, y: 105, width: 220 },
        { id: pid++, x: 1920, y: 135, width: 250 },
        { id: pid++, x: 2320, y: 105, width: 230 },
        { id: pid++, x: 2640, y: 170, width: 230 },
      ],
    };
  }

  if (sectorId >= 5) {
    // Sektor 5: Inti Reaktor Netralisasi — tantangan puncak dua rute tinggi & rendah
    return {
      hazardPits: [
        { centerX: 800, width: 170 },
        { centerX: 1580, width: 180 },
        { centerX: 2320, width: 180 },
      ],
      platforms: [
        { id: pid++, x: 0, y: 0, width: 725, isGround: true },
        { id: pid++, x: 875, y: 0, width: 625, isGround: true },
        { id: pid++, x: 1660, y: 0, width: 580, isGround: true },
        { id: pid++, x: 2400, y: 0, width: 930, isGround: true },
        { id: pid++, x: 220, y: 100, width: 200 },
        { id: pid++, x: 470, y: 180, width: 220 },
        { id: pid++, x: 705, y: 105, width: 230 },
        { id: pid++, x: 1020, y: 115, width: 240 },
        { id: pid++, x: 1310, y: 195, width: 230 },
        { id: pid++, x: 1485, y: 105, width: 240 },
        { id: pid++, x: 1830, y: 135, width: 240 },
        { id: pid++, x: 2120, y: 195, width: 200 },
        { id: pid++, x: 2230, y: 105, width: 230 },
        { id: pid++, x: 2570, y: 175, width: 220 },
        { id: pid++, x: 2820, y: 95, width: 200 },
      ],
    };
  }

  // Sektor 1 (default): Jembatan Lab Kota Chemist
  return {
    hazardPits: [
      { centerX: 995, width: 175 },
      { centerX: 2055, width: 175 },
    ],
    platforms: [
      { id: pid++, x: 0, y: 0, width: 920, isGround: true },
      { id: pid++, x: 1070, y: 0, width: 910, isGround: true },
      { id: pid++, x: 2130, y: 0, width: 1200, isGround: true },
      { id: pid++, x: 280, y: 95, width: 220 },
      { id: pid++, x: 560, y: 175, width: 210 },
      { id: pid++, x: 850, y: 110, width: 290 },
      { id: pid++, x: 1230, y: 105, width: 240 },
      { id: pid++, x: 1520, y: 185, width: 230 },
      { id: pid++, x: 1910, y: 115, width: 290 },
      { id: pid++, x: 2280, y: 100, width: 220 },
      { id: pid++, x: 2560, y: 175, width: 210 },
      { id: pid++, x: 2820, y: 95, width: 190 },
    ],
  };
}

const ACID_FORMULAS = ['H⁺', 'HCl', 'H₂SO₄'];
const BASE_FORMULAS = ['OH⁻', 'NaOH'];

function buildStageEnemies(sector: LastWarSector, rng: () => number): ContraEnemy[] {
  const hpScale = 1 + (sector.id - 1) * 0.25;
  const pickAcid = () => ACID_FORMULAS[Math.floor(rng() * ACID_FORMULAS.length)];
  const pickBase = () => BASE_FORMULAS[Math.floor(rng() * BASE_FORMULAS.length)];
  let eid = 100;

  const specs: Array<{
    kind: ContraEnemyKind;
    polarity: ContraEnemyPolarity;
    attackStyle: ContraAttackStyle;
    x: number;
    y: number;
    minX: number;
    maxX: number;
    hp: number;
  }> = [
    { kind: 'runner', polarity: 'acid', attackStyle: 'acid_lob', x: 520, y: 0, minX: 360, maxX: 680, hp: 38 },
    { kind: 'sniper', polarity: 'base', attackStyle: 'base_spray', x: 640, y: 175, minX: 560, maxX: 720, hp: 42 },
    { kind: 'drone', polarity: 'base', attackStyle: 'base_drop', x: 840, y: 210, minX: 700, maxX: 1120, hp: 36 },
    { kind: 'turret', polarity: 'acid', attackStyle: 'acid_mortar', x: 1120, y: 0, minX: 1120, maxX: 1120, hp: 72 },
    { kind: 'runner', polarity: 'acid', attackStyle: 'acid_lob', x: 1320, y: 105, minX: 1245, maxX: 1455, hp: 44 },
    { kind: 'sniper', polarity: 'base', attackStyle: 'base_spray', x: 1540, y: 0, minX: 1360, maxX: 1740, hp: 46 },
    { kind: 'sniper', polarity: 'base', attackStyle: 'base_spray', x: 1630, y: 185, minX: 1540, maxX: 1720, hp: 48 },
    { kind: 'drone', polarity: 'base', attackStyle: 'base_drop', x: 1850, y: 220, minX: 1700, maxX: 2120, hp: 40 },
    { kind: 'turret', polarity: 'acid', attackStyle: 'acid_mortar', x: 2200, y: 0, minX: 2200, maxX: 2200, hp: 78 },
    { kind: 'runner', polarity: 'acid', attackStyle: 'acid_lob', x: 2380, y: 100, minX: 2295, maxX: 2480, hp: 50 },
    { kind: 'sniper', polarity: 'base', attackStyle: 'base_spray', x: 2660, y: 175, minX: 2580, maxX: 2740, hp: 52 },
    { kind: 'drone', polarity: 'base', attackStyle: 'base_drop', x: 2760, y: 215, minX: 2520, maxX: 2940, hp: 46 },
    { kind: 'turret', polarity: 'acid', attackStyle: 'acid_mortar', x: 2920, y: 0, minX: 2920, maxX: 2920, hp: 84 },
  ];

  // Shift mid-arena enemies cleanly onto valid ground/elevated spans per sector
  const terrain = buildStageTerrain(sector.id);
  const groundSegments = terrain.platforms.filter((pl) => pl.isGround);
  const elevatedPlatforms = terrain.platforms.filter((pl) => !pl.isGround);

  return specs.map((s, idx) => {
    let x = s.x + (sector.id > 1 ? ((idx % 3) - 1) * 35 : 0);
    let y = s.y;
    let minX = s.minX;
    let maxX = s.maxX;
    if (s.y === 0) {
      const seg =
        groundSegments.find((g) => x >= g.x + 25 && x <= g.x + g.width - 25) ??
        groundSegments[Math.min(groundSegments.length - 1, Math.floor(idx / 4))];
      x = Math.max(seg.x + 35, Math.min(seg.x + seg.width - 35, x));
      minX = Math.max(seg.x + 30, Math.min(x - 60, seg.x + seg.width - 90));
      maxX = Math.min(seg.x + seg.width - 30, Math.max(x + 60, seg.x + 90));
      if (s.kind === 'turret') {
        minX = x;
        maxX = x;
      }
    } else if (s.kind !== 'drone' && elevatedPlatforms.length > 0) {
      let bestPlat = elevatedPlatforms[0];
      let bestDist = Infinity;
      for (const pl of elevatedPlatforms) {
        const cx = pl.x + pl.width * 0.5;
        const d = Math.abs(cx - x);
        if (d < bestDist) {
          bestDist = d;
          bestPlat = pl;
        }
      }
      y = bestPlat.y;
      minX = bestPlat.x + 25;
      maxX = bestPlat.x + bestPlat.width - 25;
      x = Math.max(minX, Math.min(maxX, x));
    }
    const maxHp = Math.round(s.hp * hpScale);
    return {
      id: eid++,
      kind: s.kind,
      formula: s.polarity === 'acid' ? pickAcid() : pickBase(),
      polarity: s.polarity,
      attackStyle: s.attackStyle,
      x,
      y,
      vx: s.kind === 'runner' ? -72 : s.kind === 'drone' ? -60 : 0,
      vy: 0,
      hp: maxHp,
      maxHp,
      radius: s.kind === 'turret' ? 26 : 22,
      fireCooldown: 0.9 + (idx % 3) * 0.45,
      hitFlash: 0,
      patrolMinX: minX,
      patrolMaxX: maxX,
      phaseOffset: idx * 0.9,
    };
  });
}

export function createContraRunState(
  sector: LastWarSector,
  rng: () => number = Math.random,
  bonuses?: { powerLevel?: number; staminaLevel?: number; characterStance?: CharacterStance }
): ContraRunState {
  const combat = getCharacterCombatBonuses(bonuses ?? {});
  const maxHp = combat.contraMaxHp;
  const bossMaxHp = Math.round(sector.bossMaxHp * 2.2);
  return {
    phase: 'playing',
    sector,
    stageLength: STAGE_LENGTH,
    cameraX: 0,
    elapsedSeconds: 0,
    score: 0,
    kills: 0,
    powerLevel: combat.powerLevel,
    staminaLevel: combat.staminaLevel,
    characterStance: combat.characterStance,
    nextId: 500,
    player: {
      x: 110,
      y: 0,
      vx: 0,
      vy: 0,
      facing: 1,
      aimDx: 1,
      aimDy: 0,
      grounded: true,
      crouching: false,
      dropThroughTimer: 0,
      hp: maxHp,
      maxHp,
      shieldTimer: 0,
      invulnTimer: 0,
      weapon: 'normal',
      unlockedWeapons: ['normal', 'spread', 'flame'],
      fireCooldown: 0,
      walkCycle: 0,
      recoil: 0,
      lastSafeX: 110,
      lastSafeY: 0,
    },
    platforms: buildStageTerrain(sector.id).platforms,
    hazardPits: buildStageTerrain(sector.id).hazardPits,
    enemies: buildStageEnemies(sector, rng),
    bullets: [],
    pods: [
      { id: 401, kind: 'S', x: 380, y: 215, vx: 38, baseY: 215, phase: 0 },
      { id: 402, kind: 'F', x: 820, y: 235, vx: 38, baseY: 235, phase: 1.0 },
      { id: 403, kind: 'L', x: 1360, y: 245, vx: 38, baseY: 245, phase: 1.8 },
      { id: 404, kind: 'H', x: 1880, y: 235, vx: 40, baseY: 235, phase: 2.5 },
      { id: 405, kind: 'B', x: 2420, y: 240, vx: 40, baseY: 240, phase: 3.1 },
    ],
    pickups: [],
    particles: [],
    boss: {
      active: false,
      x: 3110,
      y: 0,
      hp: bossMaxHp,
      maxHp: bossMaxHp,
      fireCooldown: 1.1,
      cannonPhase: 0,
      hitFlash: 0,
      formula: sector.bossFormula.split(' ')[0],
    },
    checkpointThresholds: [460, 1280, 2180, 2750],
    nextCheckpointIdx: 0,
    activeQuiz: null,
    quizPool: buildQuizPool(sector.topic, rng),
    quizPoolIdx: 0,
    quizLogs: [],
    toast: {
      text: 'Misi Contra Kimia: Berjalan, Lompat & Tembak Menuju Markas Boss!',
      ok: true,
      timer: 3.0,
    },
  };
}

function addContraBurst(
  state: ContraRunState,
  x: number,
  y: number,
  color: string,
  count: number,
  rng: () => number
) {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + rng() * 0.4;
    const spd = 65 + rng() * 170;
    state.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      color,
      life: 0.3 + rng() * 0.25,
      maxLife: 0.55,
      size: 0.8 + rng() * 0.8,
    });
  }
}

export function spawnContraQuiz(
  state: ContraRunState,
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

export function answerContraQuiz(
  state: ContraRunState,
  chosenIndex: 0 | 1 | null,
  rng: () => number = Math.random
): ContraQuizLog | null {
  const q = state.activeQuiz;
  if (!q || state.phase !== 'playing') return null;

  const isCorrect = chosenIndex !== null && chosenIndex === q.correctIndex;
  const selectedAnswer = chosenIndex !== null ? q.options[chosenIndex] : 'Waktu Habis';

  const log: ContraQuizLog = {
    topic: q.promptData.topic,
    prompt: q.promptData.prompt,
    selectedAnswer,
    correctAnswer: q.promptData.correctOption,
    isCorrect,
    explanation: q.promptData.explanation,
  };
  state.quizLogs.push(log);
  state.activeQuiz = null;

  if (isCorrect) {
    state.score += 180;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 30);
    state.player.shieldTimer = Math.max(state.player.shieldTimer, 8.0);
    const upgradeOrder: ContraWeaponType[] = ['spread', 'flame', 'laser', 'homing'];
    const nextUnowned = upgradeOrder.find((w) => !state.player.unlockedWeapons.includes(w));
    if (nextUnowned) {
      state.player.unlockedWeapons.push(nextUnowned);
      state.player.weapon = nextUnowned;
    } else if (state.player.weapon === 'normal') {
      state.player.weapon = 'spread';
    } else if (state.player.weapon === 'spread') {
      state.player.weapon = 'laser';
    } else if (state.player.weapon === 'laser') {
      state.player.weapon = 'homing';
    }
    state.toast = {
      text: `SUPLAI KIMIA BENAR! +30 HP & Senjata ${state.player.weapon.toUpperCase()} Aktif!`,
      ok: true,
      timer: 2.8,
    };
    addContraBurst(state, state.player.x, state.player.y + 28, '#34D399', 14, rng);
  } else {
    state.enemies.push({
      id: state.nextId++,
      kind: 'drone',
      formula: 'H⁺',
      x: Math.min(state.stageLength - 180, state.player.x + 320),
      y: 220,
      vx: -95,
      vy: 0,
      hp: 40,
      maxHp: 40,
      radius: 22,
      fireCooldown: 1.0,
      hitFlash: 0,
      patrolMinX: Math.max(120, state.player.x - 160),
      patrolMaxX: Math.min(state.stageLength - 120, state.player.x + 360),
      phaseOffset: 0,
    });
    state.toast = {
      text:
        chosenIndex === null
          ? `Waktu Habis! Kunci: ${q.promptData.correctOption}`
          : `Kurang tepat! Kunci: ${q.promptData.correctOption}`,
      ok: false,
      timer: 3.0,
    };
  }
  return log;
}

export function switchContraWeapon(
  state: ContraRunState,
  targetWeapon?: ContraWeaponType
): ContraWeaponType {
  const list = state.player.unlockedWeapons;
  if (targetWeapon) {
    if (!list.includes(targetWeapon)) list.push(targetWeapon);
    state.player.weapon = targetWeapon;
    return targetWeapon;
  }
  const idx = list.indexOf(state.player.weapon);
  const next = list[(idx + 1) % list.length];
  state.player.weapon = next;
  return next;
}

function firePlayerWeapon(state: ContraRunState) {
  const p = state.player;
  const gunX = p.x + p.aimDx * 26;
  const gunY = (p.crouching ? p.y + 18 : p.y + 34) + p.aimDy * 20;

  let dx = p.aimDx;
  let dy = p.aimDy;
  const len = Math.hypot(dx, dy);
  if (len < 0.01) {
    dx = p.facing;
    dy = 0;
  } else {
    dx /= len;
    dy /= len;
  }
  const baseAngle = Math.atan2(dy, dx);
  const powerMult = getCharacterCombatBonuses({
    powerLevel: state.powerLevel,
    staminaLevel: state.staminaLevel,
    characterStance: state.characterStance,
  }).damageMultiplier;
  const scaleDmg = (base: number) => Math.max(1, Math.round(base * powerMult));

  if (p.weapon === 'spread') {
    const offsets = [-0.3, -0.15, 0, 0.15, 0.3];
    for (const off of offsets) {
      const a = baseAngle + off;
      state.bullets.push({
        id: state.nextId++,
        fromPlayer: true,
        weaponKind: 'spread',
        x: gunX,
        y: gunY,
        vx: Math.cos(a) * 700,
        vy: Math.sin(a) * 700,
        damage: scaleDmg(17),
        pierce: 1,
        color: '#F43F5E',
        life: 1.15,
      });
    }
    p.fireCooldown = 0.25;
  } else if (p.weapon === 'laser') {
    state.bullets.push({
      id: state.nextId++,
      fromPlayer: true,
      weaponKind: 'laser',
      x: gunX,
      y: gunY,
      vx: Math.cos(baseAngle) * 920,
      vy: Math.sin(baseAngle) * 920,
      damage: scaleDmg(44),
      pierce: 4,
      color: '#38BDF8',
      life: 1.05,
    });
    p.fireCooldown = 0.21;
  } else if (p.weapon === 'flame') {
    const perpX = -Math.sin(baseAngle);
    const perpY = Math.cos(baseAngle);
    for (const phase of [0, Math.PI]) {
      state.bullets.push({
        id: state.nextId++,
        fromPlayer: true,
        weaponKind: 'flame',
        x: gunX,
        y: gunY,
        vx: Math.cos(baseAngle) * 560,
        vy: Math.sin(baseAngle) * 560,
        damage: scaleDmg(21),
        pierce: 1,
        color: '#F97316',
        life: 0.9,
        wavePhase: phase,
        wavePerpX: perpX,
        wavePerpY: perpY,
        splashRadius: 42,
      });
    }
    p.fireCooldown = 0.15;
  } else if (p.weapon === 'homing') {
    for (const off of [-0.24, 0.24]) {
      const a = baseAngle + off;
      state.bullets.push({
        id: state.nextId++,
        fromPlayer: true,
        weaponKind: 'homing',
        x: gunX,
        y: gunY,
        vx: Math.cos(a) * 560,
        vy: Math.sin(a) * 560,
        damage: scaleDmg(28),
        pierce: 1,
        color: '#34D399',
        life: 1.65,
      });
    }
    p.fireCooldown = 0.26;
  } else {
    state.bullets.push({
      id: state.nextId++,
      fromPlayer: true,
      weaponKind: 'normal',
      x: gunX,
      y: gunY,
      vx: Math.cos(baseAngle) * 680,
      vy: Math.sin(baseAngle) * 680,
      damage: scaleDmg(25),
      pierce: 1,
      color: '#FACC15',
      life: 1.2,
    });
    p.fireCooldown = 0.18;
  }
  p.recoil = 1;
}

function damagePlayer(state: ContraRunState, amount: number, rng: () => number): boolean {
  const p = state.player;
  if (p.invulnTimer > 0 || p.shieldTimer > 0) {
    if (p.shieldTimer > 0) {
      addContraBurst(state, p.x, p.y + 26, '#34D399', 8, rng);
    }
    return false;
  }
  p.hp = Math.max(0, p.hp - amount);
  p.invulnTimer = 1.4;
  addContraBurst(state, p.x, p.y + 24, '#FB7185', 16, rng);

  if (p.hp <= 0) {
    state.phase = 'defeat';
    return true;
  }
  state.toast = {
    text: `Terkena serangan (-${amount} HP)! Sisa HP: ${p.hp}/${p.maxHp}`,
    ok: false,
    timer: 2.0,
  };
  return true;
}

export interface ContraStepEvents {
  quizResolved: ContraQuizLog | null;
  playerHit: boolean;
  pickupCollected: ContraPickupKind | null;
  phaseChanged: 'victory' | 'defeat' | null;
}

export function stepContraFrame(
  state: ContraRunState,
  rawDt: number,
  input: ContraInput,
  rng: () => number = Math.random
): ContraStepEvents {
  const events: ContraStepEvents = {
    quizResolved: null,
    playerHit: false,
    pickupCollected: null,
    phaseChanged: null,
  };

  if (state.phase !== 'playing') return events;

  const dt = Math.min(0.05, Math.max(0, rawDt));
  state.elapsedSeconds += dt;

  if (state.toast) {
    state.toast.timer -= dt;
    if (state.toast.timer <= 0) state.toast = null;
  }

  // Active 12-14s chemistry quiz timer
  if (state.activeQuiz) {
    state.activeQuiz.timeRemaining = Math.max(0, state.activeQuiz.timeRemaining - dt);
    if (state.activeQuiz.timeRemaining <= 0) {
      events.quizResolved = answerContraQuiz(state, null, rng);
    }
  } else if (
    state.nextCheckpointIdx < state.checkpointThresholds.length &&
    state.player.x >= state.checkpointThresholds[state.nextCheckpointIdx]
  ) {
    state.nextCheckpointIdx++;
    spawnContraQuiz(state, rng);
  }

  const p = state.player;
  p.shieldTimer = Math.max(0, p.shieldTimer - dt);
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.dropThroughTimer = Math.max(0, p.dropThroughTimer - dt);
  p.fireCooldown = Math.max(0, p.fireCooldown - dt);
  p.recoil = Math.max(0, p.recoil - dt * 6);

  // Horizontal movement & facing
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0) {
    p.facing = moveDir > 0 ? 1 : -1;
    p.vx = moveDir * MOVE_SPEED;
    if (p.grounded) p.walkCycle += dt * 11;
  } else {
    p.vx = 0;
  }

  // Crouch / Drop through platform
  p.crouching = p.grounded && input.down && moveDir === 0;
  if (p.grounded && input.down && input.jump && p.y > 10) {
    p.dropThroughTimer = 0.22;
    p.grounded = false;
    p.y -= 4;
  } else if (p.grounded && input.jump) {
    p.vy = JUMP_VELOCITY;
    p.grounded = false;
  }

  // 8-Directional Aim calculation
  if (input.up && moveDir !== 0) {
    p.aimDx = moveDir;
    p.aimDy = 0.85;
  } else if (input.up) {
    p.aimDx = 0;
    p.aimDy = 1;
  } else if (!p.grounded && input.down && moveDir !== 0) {
    p.aimDx = moveDir;
    p.aimDy = -0.85;
  } else if (!p.grounded && input.down) {
    p.aimDx = 0;
    p.aimDy = -1;
  } else {
    p.aimDx = p.facing;
    p.aimDy = 0;
  }

  // Integrate player position + one-way platform landing
  const prevY = p.y;
  p.vy -= GRAVITY * dt;
  p.x = Math.max(30, Math.min(state.stageLength - 130, p.x + p.vx * dt));
  p.y += p.vy * dt;

  p.grounded = false;
  if (p.vy <= 0 && p.dropThroughTimer <= 0) {
    for (const plat of state.platforms) {
      if (p.x >= plat.x - 14 && p.x <= plat.x + plat.width + 14) {
        if (prevY >= plat.y - 4 && p.y <= plat.y) {
          p.y = plat.y;
          p.vy = 0;
          p.grounded = true;
          if (plat.isGround) {
            p.lastSafeX = p.x;
            p.lastSafeY = plat.y;
          }
          break;
        }
      }
    }
  }

  // Acid Pit Rescue / Fall Damage (-25 HP)
  if (p.y < -120) {
    const hit = damagePlayer(state, 25, rng);
    if (hit) events.playerHit = true;
    if (state.phase !== 'playing') {
      events.phaseChanged = state.phase;
      return events;
    }
    p.x = p.lastSafeX;
    p.y = p.lastSafeY + 24;
    p.vy = 0;
  }

  // Smooth side-scrolling camera following player
  const targetCamX = Math.max(0, Math.min(state.stageLength - 860, p.x - 260));
  state.cameraX += (targetCamX - state.cameraX) * Math.min(1, dt * 8);

  // Shooting (Manual or Auto-Fire)
  if ((input.shoot || input.autoShoot) && p.fireCooldown <= 0) {
    firePlayerWeapon(state);
  }

  // Activate Stage Boss when player nears end fortress
  if (!state.boss.active && p.x >= 2620) {
    state.boss.active = true;
    state.toast = {
      text: `BOSS CONTRA: ${state.sector.bossName} Menghadang di Benteng!`,
      ok: false,
      timer: 2.8,
    };
  }

  // Flying Power-up Capsule Pods
  for (const pod of state.pods) {
    pod.phase += dt * 3;
    pod.x += pod.vx * dt;
    pod.y = pod.baseY + Math.sin(pod.phase) * 26;
  }

  // Falling Pickups
  for (let i = state.pickups.length - 1; i >= 0; i--) {
    const pk = state.pickups[i];
    pk.life -= dt;
    pk.vy -= GRAVITY * 0.45 * dt;
    pk.y += pk.vy * dt;
    if (pk.y < 0) {
      pk.y = 0;
      pk.vy = 0;
    }
    if (Math.abs(pk.x - p.x) < 34 && Math.abs(pk.y - (p.y + 24)) < 42) {
      events.pickupCollected = pk.kind;
      if (pk.kind === 'S') switchContraWeapon(state, 'spread');
      else if (pk.kind === 'L') switchContraWeapon(state, 'laser');
      else if (pk.kind === 'F') switchContraWeapon(state, 'flame');
      else if (pk.kind === 'H') switchContraWeapon(state, 'homing');
      else if (pk.kind === 'B') {
        p.shieldTimer = 10.0;
        p.hp = Math.min(p.maxHp, p.hp + 35);
      }
      state.score += 100;
      state.toast = {
        text:
          pk.kind === 'S'
            ? 'Senjata SPREAD 5-Arah (S) Aktif!'
            : pk.kind === 'L'
              ? 'Senjata LASER Spektrum (L) Aktif!'
              : pk.kind === 'F'
                ? 'Semburan EKSOTERM (F) Aktif!'
                : pk.kind === 'H'
                  ? 'Rudal TITRAN Homing (H) Aktif!'
                  : 'Perisai Buffer pH 7 (B) +35 HP Aktif!',
        ok: true,
        timer: 2.3,
      };
      addContraBurst(state, pk.x, pk.y + 12, '#38BDF8', 12, rng);
      state.pickups.splice(i, 1);
      continue;
    }
    if (pk.life <= 0) state.pickups.splice(i, 1);
  }

  // Update Enemies
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
    e.phaseOffset += dt * 4;

    if (Math.abs(e.x - p.x) > 760) continue; // only active when near camera viewport

    if (e.kind === 'runner') {
      e.x += e.vx * dt;
      if (e.x <= e.patrolMinX) e.vx = Math.abs(e.vx);
      else if (e.x >= e.patrolMaxX) e.vx = -Math.abs(e.vx);
    } else if (e.kind === 'drone') {
      e.x += e.vx * dt;
      e.y = 195 + Math.sin(e.phaseOffset) * 52;
      if (e.x <= e.patrolMinX) e.vx = Math.abs(e.vx);
      else if (e.x >= e.patrolMaxX) e.vx = -Math.abs(e.vx);
    }

    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0) {
      const style: ContraAttackStyle =
        e.attackStyle ??
        (e.kind === 'runner'
          ? 'acid_lob'
          : e.kind === 'sniper'
            ? 'base_spray'
            : e.kind === 'turret'
              ? 'acid_mortar'
              : 'base_drop');
      const dx = p.x - e.x;
      const dy = p.y + 26 - (e.y + 22);
      const len = Math.max(1, Math.hypot(dx, dy));

      if (style === 'acid_lob') {
        // Throws parabolic arcing corrosive acid flask toward player
        e.fireCooldown = Math.max(1.4, 2.15 - state.sector.id * 0.1);
        const dir = dx >= 0 ? 1 : -1;
        state.bullets.push({
          id: state.nextId++,
          fromPlayer: false,
          chemicalKind: 'acid',
          gravity: 560,
          x: e.x + dir * 16,
          y: e.y + 26,
          vx: dir * Math.min(280, Math.max(150, Math.abs(dx) * 0.95)),
          vy: 270,
          damage: 1,
          pierce: 1,
          color: '#F97316',
          life: 2.5,
        });
      } else if (style === 'base_spray') {
        // Fires 3-way spreading alkaline spray fan
        e.fireCooldown = Math.max(1.55, 2.2 - state.sector.id * 0.08);
        const baseAng = Math.atan2(dy, dx);
        for (const spread of [-0.22, 0, 0.22]) {
          const a = baseAng + spread;
          state.bullets.push({
            id: state.nextId++,
            fromPlayer: false,
            chemicalKind: 'base',
            x: e.x + (dx >= 0 ? 16 : -16),
            y: e.y + 22,
            vx: Math.cos(a) * 280,
            vy: Math.sin(a) * 280,
            damage: 1,
            pierce: 1,
            color: '#38BDF8',
            life: 2.4,
          });
        }
      } else if (style === 'acid_mortar') {
        // Armored acid turret launches alternating twin high-arcing mortars & aimed bolt
        e.fireCooldown = 1.75;
        for (const vxOff of [-220, -140]) {
          const dir = dx >= 0 ? 1 : -1;
          state.bullets.push({
            id: state.nextId++,
            fromPlayer: false,
            chemicalKind: 'acid',
            gravity: 520,
            x: e.x + dir * 18,
            y: e.y + 32,
            vx: dir * Math.abs(vxOff),
            vy: 335,
            damage: 1,
            pierce: 1,
            color: '#FB7185',
            life: 2.7,
          });
        }
      } else {
        // Drone drops gravity-accelerated caustic base bomb downward
        e.fireCooldown = 1.95;
        state.bullets.push({
          id: state.nextId++,
          fromPlayer: false,
          chemicalKind: 'base',
          gravity: 340,
          x: e.x,
          y: e.y + 6,
          vx: (dx / len) * 95,
          vy: -35,
          damage: 1,
          pierce: 1,
          color: '#A78BFA',
          life: 2.4,
        });
      }
    }

    // Contact check with player (-20 HP)
    const playerMidY = p.crouching ? p.y + 14 : p.y + 26;
    if (Math.hypot(e.x - p.x, e.y + 20 - playerMidY) < e.radius + 16) {
      if (damagePlayer(state, 20, rng)) events.playerHit = true;
      if (state.phase !== 'playing') {
        events.phaseChanged = state.phase;
        return events;
      }
    }
  }

  // Update Stage Boss
  if (state.boss.active && state.boss.hp > 0) {
    const b = state.boss;
    b.hitFlash = Math.max(0, b.hitFlash - dt * 6);
    b.cannonPhase += dt * 2.5;
    b.fireCooldown -= dt;
    if (b.fireCooldown <= 0) {
      b.fireCooldown = Math.max(0.85, 1.45 - state.sector.id * 0.1);
      const mouthY = 65 + (Math.floor(b.cannonPhase) % 2) * 85;
      const dx = p.x - (b.x - 45);
      const dy = p.y + 24 - mouthY;
      const baseA = Math.atan2(dy, dx);
      for (const spread of [-0.18, 0.12]) {
        const a = baseA + spread;
        state.bullets.push({
          id: state.nextId++,
          fromPlayer: false,
          x: b.x - 45,
          y: mouthY,
          vx: Math.cos(a) * 320,
          vy: Math.sin(a) * 320,
          damage: 1,
          pierce: 1,
          color: '#E879F9',
          life: 2.8,
        });
      }
    }
  }

  // Advance Bullets & Check Hits
  const nextBullets: ContraBullet[] = [];
  for (const bul of state.bullets) {
    // Special projectile motion: Homing Titration Missiles & Exothermic Flame Waves
    if (bul.fromPlayer && bul.weaponKind === 'homing') {
      let targetX: number | null = null;
      let targetY: number | null = null;
      let bestDist = 520;
      for (const e of state.enemies) {
        const d = Math.hypot(e.x - bul.x, e.y + 20 - bul.y);
        if (d < bestDist) {
          bestDist = d;
          targetX = e.x;
          targetY = e.y + 20;
        }
      }
      if (state.boss.active && state.boss.hp > 0) {
        const bd = Math.hypot(state.boss.x - bul.x, 110 - bul.y);
        if (bd < bestDist) {
          targetX = state.boss.x;
          targetY = 110;
        }
      }
      if (targetX !== null && targetY !== null) {
        const curSpd = Math.max(420, Math.hypot(bul.vx, bul.vy));
        const curAng = Math.atan2(bul.vy, bul.vx);
        const wantAng = Math.atan2(targetY - bul.y, targetX - bul.x);
        let diff = wantAng - curAng;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const nextAng = curAng + Math.max(-dt * 6.5, Math.min(dt * 6.5, diff));
        bul.vx = Math.cos(nextAng) * curSpd;
        bul.vy = Math.sin(nextAng) * curSpd;
      }
    } else if (bul.fromPlayer && bul.weaponKind === 'flame' && bul.wavePhase !== undefined) {
      bul.wavePhase += dt * 20;
      const waveVel = Math.cos(bul.wavePhase) * 210;
      bul.x += (bul.wavePerpX ?? 0) * waveVel * dt;
      bul.y += (bul.wavePerpY ?? 1) * waveVel * dt;
    }

    if (bul.gravity) {
      bul.vy -= bul.gravity * dt;
    }
    bul.x += bul.vx * dt;
    bul.y += bul.vy * dt;
    bul.life -= dt;
    if (bul.life <= 0 || bul.y < -60 || bul.y > 520) continue;

    let consumed = false;
    if (bul.fromPlayer) {
      // Check capsule pods
      for (let i = state.pods.length - 1; i >= 0; i--) {
        const pod = state.pods[i];
        if (Math.hypot(bul.x - pod.x, bul.y - pod.y) < 28) {
          state.pickups.push({
            id: state.nextId++,
            kind: pod.kind,
            x: pod.x,
            y: pod.y,
            vy: 140,
            life: 12,
          });
          addContraBurst(state, pod.x, pod.y, '#FACC15', 10, rng);
          state.pods.splice(i, 1);
          bul.pierce -= 1;
          if (bul.pierce <= 0) consumed = true;
          break;
        }
      }

      // Check enemies
      if (!consumed) {
        for (let i = state.enemies.length - 1; i >= 0; i--) {
          const e = state.enemies[i];
          if (Math.hypot(bul.x - e.x, bul.y - (e.y + 20)) < e.radius + 10) {
            e.hp -= bul.damage;
            e.hitFlash = 1;
            addContraBurst(state, bul.x, bul.y, bul.color, 5, rng);

            // Exothermic Splash Damage to nearby enemies
            if (bul.splashRadius) {
              for (let j = state.enemies.length - 1; j >= 0; j--) {
                if (j === i) continue;
                const other = state.enemies[j];
                if (Math.hypot(other.x - bul.x, other.y + 20 - bul.y) <= bul.splashRadius) {
                  other.hp -= Math.round(bul.damage * 0.5);
                  other.hitFlash = 0.8;
                }
              }
            }

            bul.pierce -= 1;
            if (bul.pierce <= 0) consumed = true;
            if (e.hp <= 0) {
              state.kills += 1;
              state.score += 65;
              addContraBurst(state, e.x, e.y + 20, '#F59E0B', 14, rng);
              state.enemies.splice(i, 1);
            }
            if (consumed) break;
          }
        }
        // Clean up any enemies defeated by splash damage
        for (let i = state.enemies.length - 1; i >= 0; i--) {
          if (state.enemies[i].hp <= 0) {
            const dead = state.enemies[i];
            state.kills += 1;
            state.score += 65;
            addContraBurst(state, dead.x, dead.y + 20, '#F97316', 12, rng);
            state.enemies.splice(i, 1);
          }
        }
      }

      // Check Boss
      if (!consumed && state.boss.active && state.boss.hp > 0) {
        if (
          Math.abs(bul.x - state.boss.x) < 62 &&
          bul.y >= 10 &&
          bul.y <= 215
        ) {
          state.boss.hp = Math.max(0, state.boss.hp - bul.damage);
          state.boss.hitFlash = 1;
          addContraBurst(state, bul.x, bul.y, '#38BDF8', 6, rng);
          consumed = true;
          if (state.boss.hp <= 0) {
            state.score += 600 + p.hp * 4;
            state.phase = 'victory';
            events.phaseChanged = 'victory';
            addContraBurst(state, state.boss.x, 110, '#FACC15', 28, rng);
          }
        }
      }
    } else {
      // Enemy bullet vs Player (-18 HP)
      const playerMidY = p.crouching ? p.y + 13 : p.y + 26;
      const hitH = p.crouching ? 15 : 24;
      if (Math.abs(bul.x - p.x) < 16 && Math.abs(bul.y - playerMidY) < hitH) {
        consumed = true;
        const wasShielded = p.shieldTimer > 0;
        if (damagePlayer(state, 18, rng)) {
          events.playerHit = true;
          if (!wasShielded && state.phase === 'playing') {
            state.toast = {
              text:
                bul.chemicalKind === 'base'
                  ? `Terkena semburan Basa (-18 HP)! HP: ${p.hp}/${p.maxHp}`
                  : `Terkena lemparan Asam (-18 HP)! HP: ${p.hp}/${p.maxHp}`,
              ok: false,
              timer: 2.0,
            };
          }
        }
        if (state.phase !== 'playing') {
          events.phaseChanged = state.phase;
          return events;
        }
      }
    }

    if (!consumed) nextBullets.push(bul);
  }
  state.bullets = nextBullets;

  // Particles
  state.particles = state.particles.filter((pt) => {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    return pt.life > 0;
  });

  return events;
}
