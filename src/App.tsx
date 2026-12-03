import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { LevelId } from './chemistry/gameData';
import { LAST_WAR_SECTORS, SectorId } from './chemistry/lastWarData';
import {
  completeLevelInProgress,
  getActiveDailyStreak,
  loadProgressFromStorage,
  PlayerProgress,
  recordAnswerInProgress,
  recordShooterRunInProgress,
  resetProgressInStorage,
  saveProgressToStorage,
  setCharacterStanceInProgress,
  upgradeCharacterStatInProgress,
} from './chemistry/progress';
import { computeShooterXpDelta } from './chemistry/shooterEngine';
import { AcidShooterGame } from './components/AcidShooterGame';
import { AdventureMap, BattleMode } from './components/AdventureMap';
import { AiTutorModal, TutorContext } from './components/AiTutorModal';
import { ContraArena } from './components/ContraArena';
import { DashboardModal } from './components/DashboardModal';
import { FieldLabModal } from './components/FieldLabModal';
import { GameHud } from './components/GameHud';
import { LastWarArena } from './components/LastWarArena';
import { PauseModal, ResetConfirmModal } from './components/StatusModals';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './utils/audio';

type GameState = 'title' | 'playing' | 'paused' | 'gameover';
type ActiveView = SectorId | 'shooter' | null;

const TRANSITION_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export default function App() {
  const [gameState, setGameState] = useState<GameState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'playing';
      }
    }
    return 'title';
  });

  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgressFromStorage());
  const [battleMode, setBattleMode] = useState<BattleMode>('lastwar');
  const [activeLevel, setActiveLevel] = useState<ActiveView>(null);
  const [levelInstanceKey, setLevelInstanceKey] = useState(0);
  const [muted, setMuted] = useState(false);

  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorContext, setTutorContext] = useState<TutorContext | null>(null);
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [fieldLabOpen, setFieldLabOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [isLowHp, setIsLowHp] = useState(false);

  // Sync game state machine to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = gameState;
  }, [gameState]);

  // Persist progress whenever it updates
  useEffect(() => {
    saveProgressToStorage(progress);
  }, [progress]);

  const startGame = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    document.body.dataset.state = 'playing';
    setGameState('playing');
    setActiveLevel(null);
    setIsLowHp(false);
  }, []);

  const resetEntireGame = useCallback(() => {
    soundEngine.playClick();
    const fresh = resetProgressInStorage();
    setProgress(fresh);
    setBattleMode('lastwar');
    setActiveLevel(null);
    setIsLowHp(false);
    setLevelInstanceKey((k) => k + 1);
    setTutorOpen(false);
    setDashboardOpen(false);
    setFieldLabOpen(false);
    setResetConfirmOpen(false);
    document.body.dataset.state = 'title';
    setGameState('title');
  }, []);

  // Reset low-HP music flag whenever leaving an arena
  useEffect(() => {
    if (activeLevel === null) {
      setIsLowHp(false);
    }
  }, [activeLevel]);

  // Dynamic ambient background soundscape based on active screen, mode, Lab, sector, or Low HP
  useEffect(() => {
    if (gameState === 'paused') {
      soundEngine.setAmbientScene({ mode: 'paused' });
    } else if (fieldLabOpen) {
      soundEngine.setAmbientScene({ mode: 'field_lab' });
    } else if (gameState === 'title') {
      soundEngine.setAmbientScene({ mode: 'title' });
    } else if (activeLevel === 'shooter') {
      soundEngine.setAmbientScene({ mode: 'shooter', lowHp: isLowHp });
    } else if (typeof activeLevel === 'number') {
      soundEngine.setAmbientScene({ mode: battleMode, sectorId: activeLevel, lowHp: isLowHp });
    } else {
      soundEngine.setAmbientScene({ mode: 'map' });
    }
  }, [gameState, fieldLabOpen, activeLevel, battleMode, isLowHp]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  // Global keyboard bindings
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (isTyping) return;

      if (gameState === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          soundEngine.playSuccess();
          startGame();
        }
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        toggleMute();
        return;
      }

      if (e.key === 't' || e.key === 'T') {
        setTutorContext({ topic: 'Konsep Asam & Basa' });
        setTutorOpen((o) => !o);
        return;
      }

      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (fieldLabOpen) {
          setFieldLabOpen(false);
          return;
        }
        if (tutorOpen) {
          setTutorOpen(false);
          return;
        }
        if (dashboardOpen) {
          setDashboardOpen(false);
          return;
        }
        if (gameState === 'playing') {
          setGameState('paused');
        } else if (gameState === 'paused') {
          setGameState('playing');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, fieldLabOpen, tutorOpen, dashboardOpen, startGame, toggleMute]);

  const handleRecordAnswer = useCallback(
    (
      topic: string,
      question: string,
      selectedAnswer: string,
      correctAnswer: string,
      isCorrect: boolean
    ) => {
      const levelId: LevelId = typeof activeLevel === 'number' ? activeLevel : 5;
      setProgress((prev) =>
        recordAnswerInProgress(prev, {
          levelId,
          topic,
          question,
          selectedAnswer,
          correctAnswer,
          isCorrect,
        })
      );
    },
    [activeLevel]
  );

  const handleCompleteShooterRun = useCallback(
    (runScore: number) => {
      const computed = computeShooterXpDelta(progress.bestShooterScore ?? 0, runScore);
      setProgress((prev) => recordShooterRunInProgress(prev, runScore).nextProgress);
      return {
        earnedXpDelta: computed.earnedXpDelta,
        newBestScore: computed.newBestScore,
      };
    },
    [progress.bestShooterScore]
  );

  const handleFinishSector = useCallback(
    (sectorId: SectorId, victory: boolean, earnedScore: number, accuracy: number): number => {
      const sectorMeta = LAST_WAR_SECTORS.find((s) => s.id === sectorId)!;
      const accuracyBonus = victory ? Math.round((accuracy / 100) * 60) : 0;
      const earnedXp = victory ? sectorMeta.xpReward + accuracyBonus : Math.round(sectorMeta.xpReward * 0.25);

      if (victory) {
        soundEngine.playVictory();
        setProgress((prev) =>
          completeLevelInProgress(prev, sectorId, earnedScore, earnedXp, sectorMeta.badgeId)
        );
      } else {
        soundEngine.playError();
        setProgress((prev) => ({
          ...prev,
          score: prev.score + Math.round(earnedScore * 0.3),
          xp: prev.xp + earnedXp,
        }));
      }

      return earnedXp;
    },
    []
  );

  const handleAskTutor = useCallback((payload: TutorContext) => {
    soundEngine.playClick();
    setTutorContext(payload);
    setTutorOpen(true);
  }, []);

  const activeDailyStreak = getActiveDailyStreak(
    progress.dailyStreak ?? 0,
    progress.lastMissionDate ?? null
  );
  const hasSavedProgress =
    progress.score > 0 ||
    progress.xp > 0 ||
    progress.completedLevels.length > 0 ||
    (progress.powerLevel ?? 1) > 1 ||
    (progress.staminaLevel ?? 1) > 1 ||
    activeDailyStreak > 0;

  const activeSector =
    typeof activeLevel === 'number'
      ? LAST_WAR_SECTORS.find((s) => s.id === activeLevel) ?? null
      : null;

  const completedSectorCount = progress.completedLevels.filter((id) => id <= 5).length;

  const viewTransitionKey =
    activeLevel === null
      ? 'adventure-map'
      : activeLevel === 'shooter'
        ? `shooter-${levelInstanceKey}`
        : `sector-${battleMode}-${activeLevel}-${levelInstanceKey}`;

  const enteringMap = activeLevel === null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen w-full overflow-x-hidden bg-[#081222] text-slate-100">
        <AnimatePresence mode="wait" initial={false}>
          {gameState === 'title' ? (
            <motion.div
              key="screen-title"
              initial={{ opacity: 0, scale: 0.99 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.26, ease: TRANSITION_EASE }}
              className="w-full"
            >
              <TitleScreen
                studentName={progress.studentName}
                classNameValue={progress.className}
                dailyStreak={activeDailyStreak}
                lastMissionDate={progress.lastMissionDate ?? null}
                hasSavedProgress={hasSavedProgress}
                onChangeName={(name) => setProgress((p) => ({ ...p, studentName: name }))}
                onChangeClass={(cls) => setProgress((p) => ({ ...p, className: cls }))}
                onStart={startGame}
                onRequestReset={() => setResetConfirmOpen(true)}
              />
            </motion.div>
          ) : (
            <motion.div
              key="screen-workspace"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.26, ease: TRANSITION_EASE }}
              className="min-h-screen w-full"
            >
              <GameHud
                studentName={progress.studentName}
                score={progress.score}
                xp={progress.xp}
                completedCount={completedSectorCount}
                activeLevel={activeLevel}
                muted={muted}
                onBackToMap={() => {
                  soundEngine.playClick();
                  setActiveLevel(null);
                }}
                onOpenDashboard={() => {
                  soundEngine.playClick();
                  setDashboardOpen(true);
                }}
                onOpenTutor={() => {
                  soundEngine.playClick();
                  setTutorContext({ topic: 'Konsep Asam, Basa & pH' });
                  setTutorOpen(true);
                }}
                onToggleMute={toggleMute}
                onPause={() => {
                  soundEngine.playClick();
                  setGameState('paused');
                }}
                onRequestReset={() => {
                  soundEngine.playClick();
                  setResetConfirmOpen(true);
                }}
              />

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={viewTransitionKey}
                  data-testid="screen-transition-container"
                  initial={{
                    opacity: 0,
                    x: enteringMap ? -24 : 24,
                    scale: 0.992,
                  }}
                  animate={{
                    opacity: 1,
                    x: 0,
                    scale: 1,
                  }}
                  exit={{
                    opacity: 0,
                    x: enteringMap ? 20 : -20,
                    scale: 0.992,
                  }}
                  transition={{ duration: 0.24, ease: TRANSITION_EASE }}
                  className="w-full"
                >
                  {activeLevel === null && (
                    <AdventureMap
                      progress={progress}
                      battleMode={battleMode}
                      onChangeBattleMode={(mode) => {
                        soundEngine.playClick();
                        setBattleMode(mode);
                      }}
                      onSelectSector={(id) => {
                        soundEngine.playClick();
                        setActiveLevel(id);
                        setLevelInstanceKey((k) => k + 1);
                      }}
                      onOpenFieldLab={() => {
                        soundEngine.playClick();
                        setFieldLabOpen(true);
                      }}
                      onOpenShooter={() => {
                        soundEngine.playClick();
                        setActiveLevel('shooter');
                        setLevelInstanceKey((k) => k + 1);
                      }}
                      onOpenDashboard={() => {
                        soundEngine.playClick();
                        setDashboardOpen(true);
                      }}
                    />
                  )}

                  {activeLevel === 'shooter' && (
                    <AcidShooterGame
                      key={`shooter-${levelInstanceKey}`}
                      bestScore={progress.bestShooterScore ?? 0}
                      onLowHpChange={setIsLowHp}
                      onRecordAnswer={handleRecordAnswer}
                      onCompleteRun={handleCompleteShooterRun}
                      onAskTutor={handleAskTutor}
                      onBackToMap={() => {
                        soundEngine.playClick();
                        setActiveLevel(null);
                      }}
                    />
                  )}

                  {activeSector && battleMode === 'lastwar' && (
                    <LastWarArena
                      key={`lastwar-${activeSector.id}-${levelInstanceKey}`}
                      sector={activeSector}
                      hasNextSector={activeSector.id < 5}
                      powerLevel={progress.powerLevel ?? 1}
                      staminaLevel={progress.staminaLevel ?? 1}
                      characterStance={progress.characterStance ?? 'balanced'}
                      onLowHpChange={setIsLowHp}
                      onRecordAnswer={handleRecordAnswer}
                      onFinishSector={(victory, score, acc) =>
                        handleFinishSector(activeSector.id, victory, score, acc)
                      }
                      onNextSector={() => {
                        soundEngine.playClick();
                        if (activeSector.id < 5) {
                          setActiveLevel((activeSector.id + 1) as SectorId);
                          setLevelInstanceKey((k) => k + 1);
                        }
                      }}
                      onAskTutor={handleAskTutor}
                      onOpenLab={() => {
                        soundEngine.playClick();
                        setFieldLabOpen(true);
                      }}
                      onBackToMap={() => {
                        soundEngine.playClick();
                        setActiveLevel(null);
                      }}
                    />
                  )}

                  {activeSector && battleMode === 'contra' && (
                    <ContraArena
                      key={`contra-${activeSector.id}-${levelInstanceKey}`}
                      sector={activeSector}
                      hasNextSector={activeSector.id < 5}
                      powerLevel={progress.powerLevel ?? 1}
                      staminaLevel={progress.staminaLevel ?? 1}
                      characterStance={progress.characterStance ?? 'balanced'}
                      onLowHpChange={setIsLowHp}
                      onRecordAnswer={handleRecordAnswer}
                      onFinishSector={(victory, score, acc) =>
                        handleFinishSector(activeSector.id, victory, score, acc)
                      }
                      onNextSector={() => {
                        soundEngine.playClick();
                        if (activeSector.id < 5) {
                          setActiveLevel((activeSector.id + 1) as SectorId);
                          setLevelInstanceKey((k) => k + 1);
                        }
                      }}
                      onAskTutor={handleAskTutor}
                      onOpenLab={() => {
                        soundEngine.playClick();
                        setFieldLabOpen(true);
                      }}
                      onBackToMap={() => {
                        soundEngine.playClick();
                        setActiveLevel(null);
                      }}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>

        {gameState === 'paused' && (
          <PauseModal
            onResume={() => setGameState('playing')}
            onRestartLevel={() => {
              setLevelInstanceKey((k) => k + 1);
              setGameState('playing');
            }}
            onReturnMap={() => {
              setActiveLevel(null);
              setGameState('playing');
            }}
            onReturnTitle={() => {
              setActiveLevel(null);
              setGameState('title');
            }}
            onResetGame={() => setResetConfirmOpen(true)}
          />
        )}

      <ResetConfirmModal
        isOpen={resetConfirmOpen}
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={resetEntireGame}
      />

      <FieldLabModal
        isOpen={fieldLabOpen}
        powerLevel={progress.powerLevel ?? 1}
        staminaLevel={progress.staminaLevel ?? 1}
        characterStance={progress.characterStance ?? 'balanced'}
        labCorrectCount={progress.labCorrectCount ?? 0}
        onChangeStance={(stance) =>
          setProgress((prev) => setCharacterStanceInProgress(prev, stance))
        }
        onUpgradeAttempt={({ stat, topic, question, selectedAnswer, correctAnswer, isCorrect }) => {
          handleRecordAnswer(topic, question, selectedAnswer, correctAnswer, isCorrect);
          if (isCorrect) {
            setProgress((prev) => upgradeCharacterStatInProgress(prev, stat, 25));
          }
        }}
        onClose={() => setFieldLabOpen(false)}
      />

      <AiTutorModal
        isOpen={tutorOpen}
        initialContext={tutorContext}
        onClose={() => setTutorOpen(false)}
      />

      <DashboardModal
        isOpen={dashboardOpen}
        progress={progress}
        onClose={() => setDashboardOpen(false)}
      />
      </div>
    </MotionConfig>
  );
}
