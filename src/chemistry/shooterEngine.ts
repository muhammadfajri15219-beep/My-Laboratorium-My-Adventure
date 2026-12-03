import { ShooterQuestion, SHOOTER_QUESTION_BANK } from './shooterQuestions';

export const SHOOTER_MISSION_LENGTH = 10;
export const SHOOTER_MAX_LIVES = 3;
export const SHOOTER_QUESTION_SECONDS = 15;
export const SHOOTER_XP_PER_SCORE = 5;
export const SHOOTER_MAX_XP = 50;

export type AnswerLetter = 'A' | 'B' | 'C' | 'D' | 'E';
export const ANSWER_LETTERS: AnswerLetter[] = ['A', 'B', 'C', 'D', 'E'];

export interface MonsterColorTheme {
  letter: AnswerLetter;
  body: string;
  highlight: string;
  dark: string;
  glow: string;
}

export const MONSTER_THEMES: MonsterColorTheme[] = [
  { letter: 'A', body: '#F43F5E', highlight: '#FDA4AF', dark: '#9F1239', glow: 'rgba(244,63,94,0.45)' },
  { letter: 'B', body: '#F59E0B', highlight: '#FDE68A', dark: '#92400E', glow: 'rgba(245,158,11,0.45)' },
  { letter: 'C', body: '#10B981', highlight: '#6EE7B7', dark: '#065F46', glow: 'rgba(16,185,129,0.45)' },
  { letter: 'D', body: '#0EA5E9', highlight: '#7DD3FC', dark: '#075985', glow: 'rgba(14,165,233,0.45)' },
  { letter: 'E', body: '#8B5CF6', highlight: '#DDD6FE', dark: '#4C1D95', glow: 'rgba(139,92,246,0.45)' },
];

export interface AcidMonster {
  id: number;
  letter: AnswerLetter;
  optionIndex: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  wobblePhase: number;
  theme: MonsterColorTheme;
  hitFlash: number; // 0..1
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vy: number;
  radius: number;
}

export interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface XpRecordResult {
  newBestScore: number;
  totalBestXp: number;
  earnedXpDelta: number;
}

/**
 * XP Rule: 5 XP per score point, max 50 XP total,
 * and XP is ONLY awarded for the margin by which the player's personal best rises.
 */
export function computeShooterXpDelta(
  previousBestScore: number,
  currentRunScore: number
): XpRecordResult {
  const clampedPrev = Math.max(0, Math.min(SHOOTER_MISSION_LENGTH, Math.floor(previousBestScore)));
  const clampedCurrent = Math.max(0, Math.min(SHOOTER_MISSION_LENGTH, Math.floor(currentRunScore)));

  const prevXp = Math.min(SHOOTER_MAX_XP, clampedPrev * SHOOTER_XP_PER_SCORE);
  const newBestScore = Math.max(clampedPrev, clampedCurrent);
  const totalBestXp = Math.min(SHOOTER_MAX_XP, newBestScore * SHOOTER_XP_PER_SCORE);
  const earnedXpDelta = Math.max(0, totalBestXp - prevXp);

  return {
    newBestScore,
    totalBestXp,
    earnedXpDelta,
  };
}

/**
 * Picks `count` unique random questions from the bank (defaults to 10 from 30).
 */
export function pickShooterQuestions(
  bank: ShooterQuestion[] = SHOOTER_QUESTION_BANK,
  count: number = SHOOTER_MISSION_LENGTH,
  rng: () => number = Math.random
): ShooterQuestion[] {
  const copy = [...bank];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

export function spawnAcidMonsters(
  arenaWidth: number,
  arenaHeight: number,
  rng: () => number = Math.random
): AcidMonster[] {
  const minX = 48;
  const maxX = Math.max(minX + 60, arenaWidth - 48);
  const span = (maxX - minX) / 5;
  const topBound = 54;
  const bottomBound = Math.max(topBound + 55, arenaHeight - 138);

  return MONSTER_THEMES.map((theme, idx) => {
    const x = minX + span * idx + span * 0.5;
    const y = topBound + rng() * Math.max(20, bottomBound - topBound - 30);
    const dirX = rng() < 0.5 ? -1 : 1;
    const dirY = rng() < 0.5 ? -1 : 1;
    const speedX = 70 + rng() * 55;
    const speedY = 48 + rng() * 44;

    return {
      id: idx,
      letter: theme.letter,
      optionIndex: idx,
      x,
      y,
      vx: dirX * speedX,
      vy: dirY * speedY,
      radius: 25,
      wobblePhase: rng() * Math.PI * 2,
      theme,
      hitFlash: 0,
    };
  });
}

export function stepAcidMonsters(
  monsters: AcidMonster[],
  dt: number,
  arenaWidth: number,
  arenaHeight: number
): void {
  const clampedDt = Math.min(dt, 0.05);
  const minY = 42;
  const maxY = Math.max(minY + 40, arenaHeight - 118);

  for (let i = 0; i < monsters.length; i++) {
    const m = monsters[i];
    m.wobblePhase += clampedDt * 4.2;
    if (m.hitFlash > 0) {
      m.hitFlash = Math.max(0, m.hitFlash - clampedDt * 3.5);
    }

    m.x += m.vx * clampedDt;
    m.y += m.vy * clampedDt;

    const minX = m.radius + 14;
    const maxX = Math.max(minX + 10, arenaWidth - m.radius - 14);

    if (m.x < minX) {
      m.x = minX;
      m.vx = Math.abs(m.vx);
    } else if (m.x > maxX) {
      m.x = maxX;
      m.vx = -Math.abs(m.vx);
    }

    if (m.y < minY) {
      m.y = minY;
      m.vy = Math.abs(m.vy);
    } else if (m.y > maxY) {
      m.y = maxY;
      m.vy = -Math.abs(m.vy);
    }
  }

  // Keep monsters separated so all A-E badges remain clearly readable
  for (let i = 0; i < monsters.length; i++) {
    for (let j = i + 1; j < monsters.length; j++) {
      const a = monsters[i];
      const b = monsters[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = a.radius + b.radius + 10;
      const distSq = dx * dx + dy * dy;
      if (distSq > 0.001 && distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = (minDist - dist) * 0.5;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const relNormal = rvx * nx + rvy * ny;
        if (relNormal < 0) {
          a.vx += relNormal * nx;
          a.vy += relNormal * ny;
          b.vx -= relNormal * nx;
          b.vy -= relNormal * ny;
        }
      }
    }
  }
}

export function findHitMonster(
  projectile: Projectile,
  monsters: AcidMonster[]
): AcidMonster | null {
  for (let i = 0; i < monsters.length; i++) {
    const m = monsters[i];
    const dx = projectile.x - m.x;
    const dy = projectile.y - m.y;
    const hitDist = projectile.radius + m.radius + 3;
    if (dx * dx + dy * dy <= hitDist * hitDist) {
      return m;
    }
  }
  return null;
}
