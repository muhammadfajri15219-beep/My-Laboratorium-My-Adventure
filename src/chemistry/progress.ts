import { LevelId } from './gameData';
import { computeShooterXpDelta } from './shooterEngine';

export interface AnswerRecord {
  id: string;
  timestamp: number;
  levelId: LevelId;
  topic: string;
  question: string;
  selectedAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
}

export type CharacterStance = 'balanced' | 'offense' | 'defense';

export interface PlayerProgress {
  studentName: string;
  className: string;
  role: 'student' | 'teacher';
  score: number;
  xp: number;
  completedLevels: LevelId[];
  highestUnlockedLevel: LevelId;
  unlockedBadges: string[];
  answerHistory: AnswerRecord[];
  bestBossScore: number;
  bestShooterScore: number;
  dailyStreak: number;
  lastMissionDate: string | null;
  powerLevel: number;
  staminaLevel: number;
  labCorrectCount: number;
  characterStance: CharacterStance;
}

export const STORAGE_KEY = 'acid_base_adventure_progress_v1';

export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCalendarDayDiff(fromDateKey: string, toDateKey: string): number {
  const [fy, fm, fd] = fromDateKey.split('-').map(Number);
  const [ty, tm, td] = toDateKey.split('-').map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return 999;
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

export function computeUpdatedDailyStreak(
  prevStreak: number,
  lastMissionDate: string | null,
  todayKey: string = toLocalDateKey()
): { dailyStreak: number; lastMissionDate: string } {
  if (!lastMissionDate) {
    return { dailyStreak: 1, lastMissionDate: todayKey };
  }
  const diff = getCalendarDayDiff(lastMissionDate, todayKey);
  if (diff === 0) {
    return { dailyStreak: Math.max(1, prevStreak), lastMissionDate: todayKey };
  }
  if (diff === 1) {
    return { dailyStreak: Math.max(1, prevStreak) + 1, lastMissionDate: todayKey };
  }
  return { dailyStreak: 1, lastMissionDate: todayKey };
}

export function getActiveDailyStreak(
  dailyStreak: number,
  lastMissionDate: string | null,
  todayKey: string = toLocalDateKey()
): number {
  if (!lastMissionDate || dailyStreak <= 0) return 0;
  const diff = getCalendarDayDiff(lastMissionDate, todayKey);
  if (diff === 0 || diff === 1) {
    return dailyStreak;
  }
  return 0;
}

export function createInitialProgress(): PlayerProgress {
  return {
    studentName: 'Ilmuwan Muda',
    className: 'XI IPA / Kimia',
    role: 'student',
    score: 0,
    xp: 0,
    completedLevels: [],
    highestUnlockedLevel: 1,
    unlockedBadges: [],
    answerHistory: [],
    bestBossScore: 0,
    bestShooterScore: 0,
    dailyStreak: 0,
    lastMissionDate: null,
    powerLevel: 1,
    staminaLevel: 1,
    labCorrectCount: 0,
    characterStance: 'balanced',
  };
}

export interface CharacterCombatBonuses {
  powerLevel: number;
  staminaLevel: number;
  characterStance: CharacterStance;
  damageMultiplier: number;
  contraMaxHp: number;
  lastWarBonusShield: number;
  lastWarBonusSquad: number;
}

export function getCharacterCombatBonuses(
  progress: Partial<Pick<PlayerProgress, 'powerLevel' | 'staminaLevel' | 'characterStance'>>
): CharacterCombatBonuses {
  const powerLevel = Math.max(1, Math.floor(progress.powerLevel || 1));
  const staminaLevel = Math.max(1, Math.floor(progress.staminaLevel || 1));
  const characterStance: CharacterStance =
    progress.characterStance === 'offense' || progress.characterStance === 'defense'
      ? progress.characterStance
      : 'balanced';

  const baseDamage = 1 + (powerLevel - 1) * 0.18;
  const baseHp = 100 + (staminaLevel - 1) * 15;
  const baseShield = Math.min(6, staminaLevel - 1);
  const baseSquad = Math.min(6, Math.floor((staminaLevel - 1) / 2));

  const damageMultiplier =
    characterStance === 'offense'
      ? Number((baseDamage * 1.15).toFixed(2))
      : characterStance === 'defense'
        ? Number((baseDamage * 0.92).toFixed(2))
        : Number(baseDamage.toFixed(2));

  const contraMaxHp =
    characterStance === 'defense'
      ? baseHp + 25
      : characterStance === 'offense'
        ? Math.max(85, baseHp - 10)
        : baseHp;

  const lastWarBonusShield =
    characterStance === 'defense'
      ? Math.min(8, baseShield + 2)
      : characterStance === 'offense'
        ? Math.max(0, baseShield - 1)
        : baseShield;

  const lastWarBonusSquad =
    characterStance === 'offense' ? Math.min(7, baseSquad + 1) : baseSquad;

  return {
    powerLevel,
    staminaLevel,
    characterStance,
    damageMultiplier,
    contraMaxHp,
    lastWarBonusShield,
    lastWarBonusSquad,
  };
}

export function setCharacterStanceInProgress(
  prev: PlayerProgress,
  stance: CharacterStance
): PlayerProgress {
  return {
    ...prev,
    characterStance: stance,
  };
}

export function upgradeCharacterStatInProgress(
  prev: PlayerProgress,
  stat: 'power' | 'stamina',
  earnedXp = 25
): PlayerProgress {
  const currentPower = Math.max(1, prev.powerLevel ?? 1);
  const currentStamina = Math.max(1, prev.staminaLevel ?? 1);
  return {
    ...prev,
    xp: prev.xp + Math.max(0, earnedXp),
    powerLevel: stat === 'power' ? currentPower + 1 : currentPower,
    staminaLevel: stat === 'stamina' ? currentStamina + 1 : currentStamina,
    labCorrectCount: (prev.labCorrectCount ?? 0) + 1,
  };
}

export function completeLevelInProgress(
  prev: PlayerProgress,
  levelId: LevelId,
  earnedScore: number,
  earnedXp: number,
  badgeId?: string,
  todayKey: string = toLocalDateKey()
): PlayerProgress {
  const alreadyCompleted = prev.completedLevels.includes(levelId);
  const completedLevels = alreadyCompleted
    ? prev.completedLevels
    : ([...prev.completedLevels, levelId].sort((a, b) => a - b) as LevelId[]);

  const nextLevel = Math.min(5, levelId + 1) as LevelId;
  const highestUnlockedLevel = Math.max(prev.highestUnlockedLevel, nextLevel) as LevelId;

  const unlockedBadges =
    badgeId && !prev.unlockedBadges.includes(badgeId)
      ? [...prev.unlockedBadges, badgeId]
      : prev.unlockedBadges;

  const streakUpdate = computeUpdatedDailyStreak(prev.dailyStreak ?? 0, prev.lastMissionDate ?? null, todayKey);

  return {
    ...prev,
    score: prev.score + earnedScore,
    xp: prev.xp + earnedXp,
    completedLevels,
    highestUnlockedLevel,
    unlockedBadges,
    bestBossScore: levelId === 5 ? Math.max(prev.bestBossScore, earnedScore) : prev.bestBossScore,
    dailyStreak: streakUpdate.dailyStreak,
    lastMissionDate: streakUpdate.lastMissionDate,
  };
}

export function recordShooterRunInProgress(
  prev: PlayerProgress,
  runScore: number,
  todayKey: string = toLocalDateKey()
): { nextProgress: PlayerProgress; earnedXpDelta: number; newBestScore: number } {
  const { newBestScore, earnedXpDelta } = computeShooterXpDelta(
    prev.bestShooterScore ?? 0,
    runScore
  );
  const streakUpdate = computeUpdatedDailyStreak(prev.dailyStreak ?? 0, prev.lastMissionDate ?? null, todayKey);

  return {
    nextProgress: {
      ...prev,
      score: prev.score + runScore * 10,
      xp: prev.xp + earnedXpDelta,
      bestShooterScore: newBestScore,
      dailyStreak: streakUpdate.dailyStreak,
      lastMissionDate: streakUpdate.lastMissionDate,
    },
    earnedXpDelta,
    newBestScore,
  };
}

export function recordAnswerInProgress(
  prev: PlayerProgress,
  record: Omit<AnswerRecord, 'id' | 'timestamp'>
): PlayerProgress {
  const entry: AnswerRecord = {
    ...record,
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
  };
  const nextHistory = [entry, ...prev.answerHistory].slice(0, 60);
  return {
    ...prev,
    answerHistory: nextHistory,
  };
}

export function computeTopicMastery(history: AnswerRecord[]): Array<{ topic: string; accuracy: number; total: number }> {
  const topics = [
    'Konsep & Teori Asam Basa',
    'Indikator Asam Basa',
    'Perhitungan pH & pOH',
    'Titrasi Asam Basa',
    'Netralisasi & Aplikasi Lingkungan',
  ];

  return topics.map((topic) => {
    const matching = history.filter((item) => item.topic === topic);
    if (matching.length === 0) {
      return { topic, accuracy: 0, total: 0 };
    }
    const correct = matching.filter((item) => item.isCorrect).length;
    return {
      topic,
      accuracy: Math.round((correct / matching.length) * 100),
      total: matching.length,
    };
  });
}

export function computeOverallAccuracy(history: AnswerRecord[]): number {
  if (history.length === 0) return 0;
  const correct = history.filter((item) => item.isCorrect).length;
  return Math.round((correct / history.length) * 100);
}

export function loadProgressFromStorage(): PlayerProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProgress();
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      ...createInitialProgress(),
      ...parsed,
      role: 'student',
      completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
      unlockedBadges: Array.isArray(parsed.unlockedBadges) ? parsed.unlockedBadges : [],
      answerHistory: Array.isArray(parsed.answerHistory) ? parsed.answerHistory : [],
      dailyStreak: typeof parsed.dailyStreak === 'number' ? parsed.dailyStreak : 0,
      lastMissionDate: typeof parsed.lastMissionDate === 'string' ? parsed.lastMissionDate : null,
      powerLevel: typeof parsed.powerLevel === 'number' && parsed.powerLevel >= 1 ? parsed.powerLevel : 1,
      staminaLevel: typeof parsed.staminaLevel === 'number' && parsed.staminaLevel >= 1 ? parsed.staminaLevel : 1,
      labCorrectCount: typeof parsed.labCorrectCount === 'number' && parsed.labCorrectCount >= 0 ? parsed.labCorrectCount : 0,
      characterStance:
        parsed.characterStance === 'offense' || parsed.characterStance === 'defense'
          ? parsed.characterStance
          : 'balanced',
    };
  } catch {
    return createInitialProgress();
  }
}

export function resetProgressInStorage(): PlayerProgress {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors cleanly
  }
  return createInitialProgress();
}

export function saveProgressToStorage(progress: PlayerProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
