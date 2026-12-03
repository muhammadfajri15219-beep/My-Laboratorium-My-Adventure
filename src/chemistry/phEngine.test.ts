import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateFromPh,
  calculateFromSpecies,
  calculateTitrationState,
  getIndicatorResult,
  simulateNeutralization,
} from './phEngine';
import {
  completeLevelInProgress,
  computeOverallAccuracy,
  computeTopicMastery,
  computeUpdatedDailyStreak,
  createInitialProgress,
  getActiveDailyStreak,
  getCharacterCombatBonuses,
  loadProgressFromStorage,
  recordAnswerInProgress,
  recordShooterRunInProgress,
  resetProgressInStorage,
  setCharacterStanceInProgress,
  STORAGE_KEY,
  upgradeCharacterStatInProgress,
} from './progress';

test('strong acid and strong base pH + pOH = 14 at 25C', () => {
  const hcl = calculateFromSpecies({ mode: 'strong_acid', molarity: 0.01, valence: 1 });
  assert.equal(hcl.ph, 2);
  assert.equal(hcl.poh, 12);
  assert.equal(hcl.nature, 'Asam Kuat');

  const baoh2 = calculateFromSpecies({ mode: 'strong_base', molarity: 0.005, valence: 2 });
  assert.equal(baoh2.poh, 2);
  assert.equal(baoh2.ph, 12);
  assert.equal(baoh2.nature, 'Basa Kuat');
});

test('weak acid CH3COOH 0.1 M gives expected acidic pH ~ 2.87', () => {
  const ch3cooh = calculateFromSpecies({
    mode: 'weak_acid',
    molarity: 0.1,
    kConstant: 1.8e-5,
  });
  assert.ok(ch3cooh.ph > 2.8 && ch3cooh.ph < 2.95);
  assert.equal(ch3cooh.nature, 'Asam Kuat');
});

test('calculateFromPh computes complementary pOH and concentrations', () => {
  const neutral = calculateFromPh(7);
  assert.equal(neutral.ph, 7);
  assert.equal(neutral.poh, 7);
  assert.equal(neutral.nature, 'Netral');
});

test('indicator responses match acid, neutral, and basic zones', () => {
  const ppAcid = getIndicatorResult('fenolftalein', 3.0);
  assert.equal(ppAcid.colorLabel, 'Tidak Berwarna');

  const ppBase = getIndicatorResult('fenolftalein', 11.0);
  assert.equal(ppBase.colorLabel, 'Merah Keunguan (Magenta)');

  const litmusBlueInAcid = getIndicatorResult('lakmus_biru', 2.0);
  assert.equal(litmusBlueInAcid.colorLabel, 'Merah');

  const moAcid = getIndicatorResult('metil_jingga', 2.0);
  assert.equal(moAcid.colorLabel, 'Merah');
});

test('titration equivalence volume and pH transition are accurate', () => {
  const config = {
    analyteFormula: 'HCl',
    analyteName: 'Asam Klorida',
    analyteType: 'strong_acid' as const,
    analyteMolarity: 0.1,
    analyteVolumeMl: 25,
    analyteValence: 1,
    titrantFormula: 'NaOH',
    titrantMolarity: 0.1,
    titrantValence: 1,
  };

  const before = calculateTitrationState(config, 10);
  assert.equal(before.equivalenceVolumeMl, 25);
  assert.ok(before.ph < 3);
  assert.equal(before.isAtEquivalence, false);

  const atEq = calculateTitrationState(config, 25);
  assert.equal(atEq.ph, 7);
  assert.equal(atEq.isAtEquivalence, true);

  const after = calculateTitrationState(config, 30);
  assert.ok(after.ph > 11);
  assert.equal(after.isPastEquivalence, true);
});

test('environmental neutralization succeeds at target range and flags wrong reagent', () => {
  const wrongAgent = simulateNeutralization({
    initialPh: 2.8,
    pollutantType: 'acid',
    neutralizer: 'H2SO4',
    dosageGramsPerLiter: 4,
    idealDose: 4.2,
  });
  assert.equal(wrongAgent.isSuccess, false);
  assert.ok(wrongAgent.newPh < 2.8);

  const ideal = simulateNeutralization({
    initialPh: 2.8,
    pollutantType: 'acid',
    neutralizer: 'Ca(OH)2',
    dosageGramsPerLiter: 4.2,
    idealDose: 4.2,
  });
  assert.equal(ideal.isSuccess, true);
  assert.ok(ideal.newPh >= 6.5 && ideal.newPh <= 7.5);
});

test('progress reducers unlock next level, badges, and compute mastery', () => {
  let state = createInitialProgress();
  state = completeLevelInProgress(state, 1, 150, 150, 'first_gate', '2026-11-30');
  assert.deepEqual(state.completedLevels, [1]);
  assert.equal(state.highestUnlockedLevel, 2);
  assert.deepEqual(state.unlockedBadges, ['first_gate']);
  assert.equal(state.dailyStreak, 1);
  assert.equal(state.lastMissionDate, '2026-11-30');

  state = recordAnswerInProgress(state, {
    levelId: 1,
    topic: 'Konsep & Teori Asam Basa',
    question: 'Test Q1',
    selectedAnswer: 'A',
    correctAnswer: 'A',
    isCorrect: true,
  });
  state = recordAnswerInProgress(state, {
    levelId: 1,
    topic: 'Konsep & Teori Asam Basa',
    question: 'Test Q2',
    selectedAnswer: 'B',
    correctAnswer: 'A',
    isCorrect: false,
  });

  assert.equal(computeOverallAccuracy(state.answerHistory), 50);
  const mastery = computeTopicMastery(state.answerHistory);
  const topic1 = mastery.find((m) => m.topic === 'Konsep & Teori Asam Basa');
  assert.equal(topic1?.accuracy, 50);
  assert.equal(topic1?.total, 2);
});

test('daily streak increments on consecutive days, holds on same day, and resets after missed day', () => {
  const first = computeUpdatedDailyStreak(0, null, '2026-11-28');
  assert.deepEqual(first, { dailyStreak: 1, lastMissionDate: '2026-11-28' });

  const sameDay = computeUpdatedDailyStreak(first.dailyStreak, first.lastMissionDate, '2026-11-28');
  assert.deepEqual(sameDay, { dailyStreak: 1, lastMissionDate: '2026-11-28' });

  const nextDay = computeUpdatedDailyStreak(sameDay.dailyStreak, sameDay.lastMissionDate, '2026-11-29');
  assert.deepEqual(nextDay, { dailyStreak: 2, lastMissionDate: '2026-11-29' });

  assert.equal(getActiveDailyStreak(2, '2026-11-29', '2026-11-30'), 2);
  assert.equal(getActiveDailyStreak(2, '2026-11-28', '2026-11-30'), 0);

  const missedGap = computeUpdatedDailyStreak(nextDay.dailyStreak, nextDay.lastMissionDate, '2026-12-01');
  assert.deepEqual(missedGap, { dailyStreak: 1, lastMissionDate: '2026-12-01' });

  let progress = createInitialProgress();
  progress = recordShooterRunInProgress(progress, 8, '2026-11-29').nextProgress;
  assert.equal(progress.dailyStreak, 1);
  progress = completeLevelInProgress(progress, 2, 200, 220, 'indicator_detective', '2026-11-30');
  assert.equal(progress.dailyStreak, 2);
  assert.equal(progress.lastMissionDate, '2026-11-30');
});

test('Lab 3D character upgrades continuously level up power & stamina and scale combat bonuses', () => {
  let progress = createInitialProgress();
  assert.equal(progress.powerLevel, 1);
  assert.equal(progress.staminaLevel, 1);

  progress = upgradeCharacterStatInProgress(progress, 'power', 25);
  progress = upgradeCharacterStatInProgress(progress, 'power', 25);
  progress = upgradeCharacterStatInProgress(progress, 'stamina', 25);
  progress = upgradeCharacterStatInProgress(progress, 'stamina', 25);
  progress = upgradeCharacterStatInProgress(progress, 'stamina', 25);

  assert.equal(progress.powerLevel, 3);
  assert.equal(progress.staminaLevel, 4);
  assert.equal(progress.labCorrectCount, 5);
  assert.equal(progress.xp, 125);

  const bonuses = getCharacterCombatBonuses(progress);
  assert.ok(bonuses.damageMultiplier > 1.3);
  assert.equal(bonuses.contraMaxHp, 145);
  assert.equal(bonuses.lastWarBonusShield, 3);
  assert.equal(bonuses.lastWarBonusSquad, 1);
});

test('student-only loadProgressFromStorage strips teacher role and resetProgressInStorage clears saved run', () => {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
  const globalWithWindow = globalThis as unknown as { window?: { localStorage: typeof mockLocalStorage } };
  const prevWindow = globalWithWindow.window;
  globalWithWindow.window = { localStorage: mockLocalStorage };

  try {
    store.set(
      STORAGE_KEY,
      JSON.stringify({
        role: 'teacher',
        studentName: 'Budi',
        className: 'XI Analis 2',
        score: 480,
        highestUnlockedLevel: 4,
        completedLevels: [1, 2, 3],
        powerLevel: 5,
      })
    );

    const loaded = loadProgressFromStorage();
    assert.equal(loaded.role, 'student');
    assert.equal(loaded.studentName, 'Budi');
    assert.equal(loaded.score, 480);
    assert.equal(loaded.highestUnlockedLevel, 4);

    const reset = resetProgressInStorage();
    assert.equal(store.has(STORAGE_KEY), false);
    assert.equal(reset.role, 'student');
    assert.equal(reset.score, 0);
    assert.equal(reset.xp, 0);
    assert.equal(reset.highestUnlockedLevel, 1);
    assert.deepEqual(reset.completedLevels, []);
    assert.equal(reset.powerLevel, 1);
    assert.equal(reset.staminaLevel, 1);
    assert.equal(reset.characterStance, 'balanced');
    assert.equal(reset.className.includes('SMK'), false);
  } finally {
    if (prevWindow === undefined) {
      delete globalWithWindow.window;
    } else {
      globalWithWindow.window = prevWindow;
    }
  }
});

test('Character stance configuration shifts combat bonuses for offense vs defense builds', () => {
  let progress = createInitialProgress();
  progress = upgradeCharacterStatInProgress(progress, 'power', 25);
  progress = upgradeCharacterStatInProgress(progress, 'stamina', 25);

  const balanced = getCharacterCombatBonuses(progress);
  const offense = getCharacterCombatBonuses(setCharacterStanceInProgress(progress, 'offense'));
  const defense = getCharacterCombatBonuses(setCharacterStanceInProgress(progress, 'defense'));

  assert.ok(offense.damageMultiplier > balanced.damageMultiplier);
  assert.ok(offense.lastWarBonusSquad > balanced.lastWarBonusSquad);
  assert.ok(defense.contraMaxHp > balanced.contraMaxHp);
  assert.ok(defense.lastWarBonusShield > balanced.lastWarBonusShield);
});

