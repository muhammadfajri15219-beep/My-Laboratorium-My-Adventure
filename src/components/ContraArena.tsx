import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Atom,
  Heart,
  HelpCircle,
  RotateCcw,
  Shield,
  Sparkles,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  answerContraQuiz,
  ContraInput,
  ContraQuizChallenge,
  ContraQuizLog,
  ContraRunState,
  ContraWeaponType,
  createContraRunState,
  stepContraFrame,
  switchContraWeapon,
} from '../chemistry/contraEngine';
import { LastWarSector } from '../chemistry/lastWarData';
import { CharacterStance, getCharacterCombatBonuses } from '../chemistry/progress';
import { soundEngine } from '../utils/audio';
import { Contra3DCanvas } from './Contra3DCanvas';
import { ChemicalReactionOverlay, ReactionOverlayHandle } from './ChemicalReactionOverlay';

interface ContraArenaProps {
  sector: LastWarSector;
  hasNextSector: boolean;
  powerLevel?: number;
  staminaLevel?: number;
  characterStance?: CharacterStance;
  onRecordAnswer: (
    topic: string,
    question: string,
    selectedAnswer: string,
    correctAnswer: string,
    isCorrect: boolean
  ) => void;
  onFinishSector: (victory: boolean, earnedScore: number, accuracy: number) => number;
  onNextSector: () => void;
  onAskTutor: (payload: {
    topic: string;
    question: string;
    studentAnswer: string;
    correctAnswer: string;
  }) => void;
  onOpenLab: () => void;
  onBackToMap: () => void;
  onLowHpChange?: (lowHp: boolean) => void;
}

interface ContraHudSnapshot {
  phase: 'playing' | 'victory' | 'defeat';
  hp: number;
  maxHp: number;
  weapon: ContraWeaponType;
  unlockedWeapons: ContraWeaponType[];
  shieldTimer: number;
  progressPct: number;
  score: number;
  kills: number;
  bossActive: boolean;
  bossHp: number;
  bossMaxHp: number;
  autoShoot: boolean;
  activeQuiz: ContraQuizChallenge | null;
  quizLogs: ContraQuizLog[];
  toast: { text: string; ok: boolean } | null;
  earnedXp: number;
}

function snapshotFromState(s: ContraRunState, autoShoot: boolean, earnedXp = 0): ContraHudSnapshot {
  return {
    phase: s.phase,
    hp: Math.max(0, Math.round(s.player.hp)),
    maxHp: s.player.maxHp,
    weapon: s.player.weapon,
    unlockedWeapons: [...s.player.unlockedWeapons],
    shieldTimer: s.player.shieldTimer,
    progressPct: Math.min(100, Math.round((s.player.x / Math.max(1, s.boss.x)) * 100)),
    score: Math.round(s.score),
    kills: s.kills,
    bossActive: s.boss.active,
    bossHp: Math.round(s.boss.hp),
    bossMaxHp: Math.round(s.boss.maxHp),
    autoShoot,
    activeQuiz: s.activeQuiz ? { ...s.activeQuiz } : null,
    quizLogs: [...s.quizLogs],
    toast: s.toast ? { text: s.toast.text, ok: s.toast.ok } : null,
    earnedXp,
  };
}

export const ContraArena: React.FC<ContraArenaProps> = ({
  sector,
  hasNextSector,
  powerLevel = 1,
  staminaLevel = 1,
  characterStance = 'balanced',
  onRecordAnswer,
  onFinishSector,
  onNextSector,
  onAskTutor,
  onOpenLab,
  onBackToMap,
  onLowHpChange,
}) => {
  const simRef = useRef<ContraRunState>(
    createContraRunState(sector, Math.random, { powerLevel, staminaLevel, characterStance })
  );
  const inputRef = useRef<ContraInput>({
    left: false,
    right: false,
    up: false,
    down: false,
    jump: false,
    shoot: false,
    autoShoot: true,
  });
  const finishedRef = useRef(false);
  const hudSyncRef = useRef(0);
  const reactionRef = useRef<ReactionOverlayHandle | null>(null);
  const prevKillsRef = useRef(0);
  const prevBossHpRef = useRef(simRef.current.boss.maxHp);
  const [recentPolarity, setRecentPolarity] = useState<'acid' | 'base' | 'neutral'>('neutral');

  const [hud, setHud] = useState<ContraHudSnapshot>(() =>
    snapshotFromState(simRef.current, inputRef.current.autoShoot)
  );

  const syncNow = useCallback((earnedXp = 0) => {
    setHud(snapshotFromState(simRef.current, inputRef.current.autoShoot, earnedXp));
  }, []);

  useEffect(() => {
    const s = simRef.current;
    s.powerLevel = Math.max(1, powerLevel);
    s.characterStance = characterStance;
    const nextMaxHp = getCharacterCombatBonuses({
      powerLevel,
      staminaLevel,
      characterStance,
    }).contraMaxHp;
    if (nextMaxHp !== s.player.maxHp) {
      const diff = nextMaxHp - s.player.maxHp;
      s.player.maxHp = nextMaxHp;
      s.player.hp = Math.max(1, Math.min(nextMaxHp, s.player.hp + Math.max(0, diff)));
      s.staminaLevel = staminaLevel;
      syncNow();
    } else {
      s.staminaLevel = staminaLevel;
    }
  }, [powerLevel, staminaLevel, characterStance, syncNow]);

  const restartSector = () => {
    soundEngine.playClick();
    simRef.current = createContraRunState(sector, Math.random, {
      powerLevel,
      staminaLevel,
      characterStance,
    });
    finishedRef.current = false;
    hudSyncRef.current = 0;
    prevKillsRef.current = 0;
    prevBossHpRef.current = simRef.current.boss.maxHp;
    setRecentPolarity('neutral');
    inputRef.current.left = false;
    inputRef.current.right = false;
    inputRef.current.up = false;
    inputRef.current.down = false;
    inputRef.current.jump = false;
    inputRef.current.shoot = false;
    syncNow(0);
  };

  const handleAnswerQuiz = useCallback(
    (choice: 0 | 1) => {
      const log = answerContraQuiz(simRef.current, choice);
      if (!log) return;
      onRecordAnswer(
        log.topic,
        log.prompt,
        log.selectedAnswer,
        log.correctAnswer,
        log.isCorrect
      );
      if (log.isCorrect) {
        soundEngine.playSuccess();
        setRecentPolarity('neutral');
        reactionRef.current?.trigger('neutralization', 0.38, 0.54, 'H⁺ + OH⁻ → H₂O');
      } else {
        soundEngine.playError();
        setRecentPolarity('acid');
        reactionRef.current?.trigger('ph_spike', 0.38, 0.54, 'pH Tidak Stabil!');
      }
      syncNow();
    },
    [onRecordAnswer, syncNow]
  );

  // Classic Contra Keyboard Controls + Focus Loss Clear
  useEffect(() => {
    const clearAll = () => {
      inputRef.current.left = false;
      inputRef.current.right = false;
      inputRef.current.up = false;
      inputRef.current.down = false;
      inputRef.current.jump = false;
      inputRef.current.shoot = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (simRef.current.phase !== 'playing') return;

      if (e.key === '1' && simRef.current.activeQuiz) {
        e.preventDefault();
        handleAnswerQuiz(0);
        return;
      }
      if (e.key === '2' && simRef.current.activeQuiz) {
        e.preventDefault();
        handleAnswerQuiz(1);
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        inputRef.current.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        inputRef.current.right = true;
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        inputRef.current.up = true;
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        inputRef.current.down = true;
      } else if (e.code === 'Space' || e.key === 'k' || e.key === 'K' || e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        inputRef.current.jump = true;
      } else if (e.key === 'j' || e.key === 'J' || e.key === 'x' || e.key === 'X' || e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        inputRef.current.shoot = true;
      } else if (e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        switchContraWeapon(simRef.current);
        soundEngine.playClick();
        syncNow();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        inputRef.current.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        inputRef.current.right = false;
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        inputRef.current.up = false;
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        inputRef.current.down = false;
      } else if (e.code === 'Space' || e.key === 'k' || e.key === 'K' || e.key === 'z' || e.key === 'Z') {
        inputRef.current.jump = false;
      } else if (e.key === 'j' || e.key === 'J' || e.key === 'x' || e.key === 'X' || e.key === 'f' || e.key === 'F') {
        inputRef.current.shoot = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearAll);
    document.addEventListener('visibilitychange', clearAll);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearAll);
      document.removeEventListener('visibilitychange', clearAll);
    };
  }, [handleAnswerQuiz, syncNow]);

  const handleStepFrame = useCallback(
    (dt: number) => {
      const s = simRef.current;
      const events = stepContraFrame(s, dt, inputRef.current);

      if (events.quizResolved) {
        onRecordAnswer(
          events.quizResolved.topic,
          events.quizResolved.prompt,
          events.quizResolved.selectedAnswer,
          events.quizResolved.correctAnswer,
          events.quizResolved.isCorrect
        );
        soundEngine.playError();
        setRecentPolarity('acid');
        reactionRef.current?.trigger('ph_spike', 0.38, 0.55, 'Waktu Habis! pH↓');
      }
      if (events.pickupCollected) {
        soundEngine.playSuccess();
        setRecentPolarity('neutral');
        reactionRef.current?.trigger('reagent_boost', 0.38, 0.52, 'Suplai +Buffer!');
      }
      if (events.playerHit) {
        soundEngine.playError();
        setRecentPolarity('acid');
        reactionRef.current?.trigger('ph_spike', 0.34, 0.62, 'Terkena Korosi!');
      }

      if (s.kills > prevKillsRef.current) {
        prevKillsRef.current = s.kills;
        const kind = s.kills % 2 === 0 ? 'base_spray' : 'acid_splash';
        setRecentPolarity(kind === 'base_spray' ? 'base' : 'acid');
        reactionRef.current?.trigger(
          kind,
          0.56 + ((s.kills * 0.09) % 0.28),
          0.52,
          s.kills % 2 === 0 ? 'OH⁻ Dinetralkan' : 'H⁺ Dinetralkan'
        );
      }

      if (s.boss.active && prevBossHpRef.current - s.boss.hp >= 22) {
        prevBossHpRef.current = s.boss.hp;
        reactionRef.current?.trigger('boss_reaction', 0.78, 0.44, 'Reaksi Benteng Boss!');
      }

      if (events.phaseChanged && !finishedRef.current) {
        finishedRef.current = true;
        const totalQ = s.quizLogs.length;
        const rightQ = s.quizLogs.filter((q) => q.isCorrect).length;
        const acc =
          totalQ > 0 ? Math.round((rightQ / totalQ) * 100) : s.phase === 'victory' ? 100 : 45;
        const gainedXp = onFinishSector(s.phase === 'victory', s.score, acc);
        if (s.phase === 'victory') soundEngine.playVictory();
        else soundEngine.playError();
        syncNow(gainedXp);
        return;
      }

      hudSyncRef.current += dt;
      if (hudSyncRef.current >= 0.09 && s.phase === 'playing') {
        hudSyncRef.current = 0;
        syncNow();
      }
    },
    [onFinishSector, onRecordAnswer, syncNow]
  );

  const isLowHp = hud.phase === 'playing' && hud.hp > 0 && hud.hp <= Math.max(25, Math.round(hud.maxHp * 0.3));
  const healthFraction = Math.max(0, Math.min(1, hud.hp / Math.max(1, hud.maxHp)));

  useEffect(() => {
    onLowHpChange?.(isLowHp);
  }, [isLowHp, onLowHpChange]);

  useEffect(() => {
    return () => {
      onLowHpChange?.(false);
    };
  }, [onLowHpChange]);

  const quizSecs = hud.activeQuiz ? Math.ceil(hud.activeQuiz.timeRemaining) : null;
  const quizPct = hud.activeQuiz
    ? Math.max(0, Math.min(100, (hud.activeQuiz.timeRemaining / hud.activeQuiz.durationSeconds) * 100))
    : 0;
  const correctQuizCount = hud.quizLogs.filter((q) => q.isCorrect).length;

  return (
    <div
      className={`${
        hud.phase === 'playing' ? 'h-dvh overflow-hidden' : 'min-h-dvh overflow-y-auto'
      } w-full bg-[#081222] pt-10 pb-1.5 px-2 sm:px-3 flex flex-col`}
    >
      <div
        className={`${
          hud.phase === 'playing' ? 'w-full max-w-none' : 'max-w-5xl mx-auto'
        } flex-1 flex flex-col gap-1.5 min-h-0`}
      >
        {/* Compact Contra HUD Header */}
        <div className="shrink-0 rounded-xl border border-amber-400/35 bg-[#0D1E3A] px-3 py-1 flex flex-wrap items-center justify-between gap-2 shadow-lg">
          <div className="flex items-center gap-2 text-xs truncate min-w-0">
            <span className="font-bold uppercase tracking-wider text-amber-300 shrink-0">
              {sector.code} · {sector.arenaTheme.name}
            </span>
            <span className="text-slate-500 hidden lg:inline">|</span>
            <span className="font-display font-bold text-white truncate hidden lg:inline">
              {sector.title}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs tabular-nums">
            {/* Player HP Bar & Numeric Readout */}
            <div
              data-testid="contra-hp"
              className="flex items-center gap-1.5 rounded-lg bg-[#07152B] border border-emerald-400/50 px-2 py-0.5"
            >
              <Heart
                className={`w-3.5 h-3.5 ${
                  hud.hp > 50 ? 'text-emerald-400 fill-emerald-500' : hud.hp > 25 ? 'text-amber-400 fill-amber-500' : 'text-rose-400 fill-rose-500'
                }`}
              />
              <div className="w-16 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.hp > 50 ? 'bg-emerald-400' : hud.hp > 25 ? 'bg-amber-400' : 'bg-rose-500'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100))}%` }}
                />
              </div>
              <span className="font-extrabold text-white">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>

            {/* Active Weapon */}
            <div
              data-testid="contra-weapon"
              className="flex items-center gap-1 rounded-lg bg-[#07152B] border border-amber-400/50 px-2 py-0.5 text-amber-200 font-extrabold"
            >
              <Zap className="w-3.5 h-3.5 text-amber-300" />
              <span>
                {hud.weapon === 'spread'
                  ? 'SPREAD 5x'
                  : hud.weapon === 'laser'
                    ? 'LASER'
                    : hud.weapon === 'flame'
                      ? 'EKSOTERM'
                      : hud.weapon === 'homing'
                        ? 'HOMING'
                        : 'PLASMA'}
              </span>
            </div>

            {/* Buffer Shield */}
            {hud.shieldTimer > 0 && (
              <div className="flex items-center gap-1 rounded-lg bg-emerald-950/70 border border-emerald-400/50 px-2 py-0.5 text-emerald-200 font-bold">
                <Shield className="w-3.5 h-3.5 text-emerald-300" />
                <span>{Math.ceil(hud.shieldTimer)}d</span>
              </div>
            )}

            {/* Stage Progress & Score */}
            <div className="rounded-lg bg-[#07152B] border border-cyan-500/40 px-2 py-0.5 text-cyan-200 font-bold">
              {hud.progressPct}% · Skor {hud.score} · KO {hud.kills}
            </div>

            <div className="hidden sm:block rounded-lg bg-[#07152B] border border-indigo-400/40 px-2 py-0.5 text-indigo-200 font-bold">
              K{powerLevel}·S{staminaLevel}
            </div>

            <button
              type="button"
              aria-label="Buka Lab Karakter"
              onClick={onOpenLab}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 px-2 py-0.5 font-sans text-xs font-semibold text-cyan-200 cursor-pointer"
            >
              <Atom className="w-3.5 h-3.5" />
              <span>Lab Karakter</span>
            </button>
          </div>
        </div>

        {/* Boss HP Banner when player reaches the End Wall Fortress */}
        {hud.bossActive && hud.phase === 'playing' && hud.bossHp > 0 && (
          <div className="shrink-0 rounded-xl border border-fuchsia-500/60 bg-fuchsia-950/40 px-3 py-1 space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-fuchsia-200">
              <span>BENTENG BOSS: {sector.bossName}</span>
              <span className="font-mono tabular-nums">
                {hud.bossHp}/{hud.bossMaxHp} HP
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-fuchsia-500 to-rose-500 transition-all duration-100"
                style={{ width: `${Math.max(0, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Checkpoint Chemistry Quiz Bar (Only expands during active quiz) */}
        {hud.phase === 'playing' && hud.activeQuiz && (
          <div className="shrink-0 rounded-xl border border-amber-400 bg-[#0F264A] px-3 py-1.5 shadow-lg space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-white flex-1 leading-snug">
                <span className="text-amber-300 mr-1.5">SUPLAI KIMIA:</span>
                {hud.activeQuiz.promptData.prompt}
              </div>
              <div
                data-testid="contra-quiz-countdown"
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs font-extrabold tabular-nums shrink-0 ${
                  (quizSecs ?? 12) <= 4
                    ? 'bg-rose-950 border-rose-400 text-rose-200'
                    : 'bg-slate-900 border-amber-400/70 text-amber-200'
                }`}
              >
                <Timer className="w-3.5 h-3.5" />
                <span>{quizSecs}d</span>
              </div>
            </div>

            <div className="h-1 w-full rounded-full bg-slate-900 overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${
                  (quizSecs ?? 12) <= 4 ? 'bg-rose-400' : 'bg-amber-400'
                }`}
                style={{ width: `${quizPct}%` }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {hud.activeQuiz.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  data-testid={`contra-quiz-opt-${idx}`}
                  onClick={() => handleAnswerQuiz(idx as 0 | 1)}
                  className="flex items-center justify-between gap-2 rounded-lg border border-amber-400/60 bg-amber-500/15 hover:bg-amber-500/30 px-2.5 py-1 text-left text-xs font-bold text-white transition-colors cursor-pointer"
                >
                  <span>
                    <span className="inline-block mr-1.5 rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] text-slate-950">
                      {idx + 1}
                    </span>
                    {opt}
                  </span>
                  <span className="text-[10px] font-mono text-emerald-300 shrink-0">+30 HP & Senjata</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {hud.phase === 'playing' ? (
          <>
            {/* Expanded Full-Focus Side-Scrolling 3D Contra Canvas */}
            <div className="relative flex-1 min-h-0 w-full overflow-hidden rounded-xl border border-slate-700 bg-[#06101F]">
              <Contra3DCanvas
                simRef={simRef}
                inputRef={inputRef}
                onStepFrame={handleStepFrame}
                accentHex={sector.accentHex}
                arenaTheme={sector.arenaTheme}
                sectorId={sector.id}
              />

              <ChemicalReactionOverlay
                ref={reactionRef}
                healthFraction={healthFraction}
                lowHp={isLowHp}
                polarity={recentPolarity}
                paused={hud.phase !== 'playing'}
              />

              {hud.toast && (
                <div
                  className={`pointer-events-none absolute top-3 left-3 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-lg ${
                    hud.toast.ok
                      ? 'bg-emerald-950/95 border-emerald-400 text-emerald-200'
                      : 'bg-rose-950/95 border-rose-400 text-rose-200'
                  }`}
                >
                  {hud.toast.text}
                </div>
              )}
            </div>

            {/* Slim Bottom Contra Action Pad */}
            <div className="shrink-0 rounded-xl border border-amber-400/35 bg-[#0D1E3A] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-xl">
              {/* Directional Movement & Aiming Pad */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-testid="contra-left-btn"
                  aria-label="Jalan ke kiri"
                  onPointerDown={() => {
                    inputRef.current.left = true;
                  }}
                  onPointerUp={() => {
                    inputRef.current.left = false;
                  }}
                  onPointerLeave={() => {
                    inputRef.current.left = false;
                  }}
                  className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#08152C] border border-slate-600 hover:border-amber-400 active:bg-amber-400/20 text-white cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  data-testid="contra-down-btn"
                  aria-label="Tunduk atau turun"
                  onPointerDown={() => {
                    inputRef.current.down = true;
                  }}
                  onPointerUp={() => {
                    inputRef.current.down = false;
                  }}
                  onPointerLeave={() => {
                    inputRef.current.down = false;
                  }}
                  className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#08152C] border border-slate-600 hover:border-amber-400 active:bg-amber-400/20 text-white cursor-pointer"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  data-testid="contra-up-btn"
                  aria-label="Bidik ke atas"
                  onPointerDown={() => {
                    inputRef.current.up = true;
                  }}
                  onPointerUp={() => {
                    inputRef.current.up = false;
                  }}
                  onPointerLeave={() => {
                    inputRef.current.up = false;
                  }}
                  className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#08152C] border border-slate-600 hover:border-amber-400 active:bg-amber-400/20 text-white cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  data-testid="contra-right-btn"
                  aria-label="Jalan ke kanan"
                  onPointerDown={() => {
                    inputRef.current.right = true;
                  }}
                  onPointerUp={() => {
                    inputRef.current.right = false;
                  }}
                  onPointerLeave={() => {
                    inputRef.current.right = false;
                  }}
                  className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#08152C] border border-slate-600 hover:border-amber-400 active:bg-amber-400/20 text-white cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* Middle: Weapon Variation Switcher */}
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Pilih variasi tembakan kimia">
                {(
                  [
                    { id: 'normal', label: 'Plasma' },
                    { id: 'spread', label: 'Spread 5x' },
                    { id: 'flame', label: 'Eksoterm' },
                    { id: 'laser', label: 'Laser' },
                    { id: 'homing', label: 'Homing' },
                  ] as const
                ).map((w) => {
                  const unlocked = hud.unlockedWeapons.includes(w.id);
                  const active = hud.weapon === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      data-testid={`contra-weapon-${w.id}`}
                      disabled={!unlocked}
                      onClick={() => {
                        if (!unlocked) return;
                        soundEngine.playClick();
                        switchContraWeapon(simRef.current, w.id);
                        syncNow();
                      }}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-extrabold transition-colors ${
                        active
                          ? 'bg-amber-400 border-amber-200 text-slate-950 shadow'
                          : unlocked
                            ? 'bg-[#08152C] border-slate-600 text-slate-200 hover:border-amber-400 cursor-pointer'
                            : 'bg-[#08152C]/50 border-slate-800 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      {w.label}
                    </button>
                  );
                })}
              </div>

              {/* Right: Auto-Fire Toggle + JUMP */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="contra-autofire-btn"
                  onClick={() => {
                    soundEngine.playClick();
                    inputRef.current.autoShoot = !inputRef.current.autoShoot;
                    syncNow();
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-extrabold cursor-pointer transition-colors ${
                    hud.autoShoot
                      ? 'bg-cyan-400 border-cyan-200 text-slate-950'
                      : 'bg-[#08152C] border-slate-600 text-slate-200 hover:border-cyan-400'
                  }`}
                >
                  {hud.autoShoot ? 'TEMBAK OTOMATIS: ON' : 'TEMBAK OTOMATIS: OFF'}
                </button>

                <button
                  type="button"
                  data-testid="contra-jump-btn"
                  onPointerDown={() => {
                    inputRef.current.jump = true;
                  }}
                  onPointerUp={() => {
                    inputRef.current.jump = false;
                  }}
                  onPointerLeave={() => {
                    inputRef.current.jump = false;
                  }}
                  className="rounded-lg bg-emerald-500 hover:bg-emerald-400 border border-emerald-300 px-3.5 py-1 text-xs font-black text-slate-950 cursor-pointer"
                >
                  LOMPAT
                </button>
              </div>
            </div>
          </>
        ) : (
          /* Post-Run Educational Review & Mission Outcome */
          <div className="rounded-2xl bg-[#0D1E3A] border border-amber-400/35 p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                    hud.phase === 'victory'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  <Trophy className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                    {sector.code} · Mode Contra 3D ·{' '}
                    {hud.phase === 'victory' ? 'Benteng Boss Ditembus!' : 'Misi Gugur'}
                  </p>
                  <h3 className="font-display text-2xl font-bold text-white">
                    {hud.phase === 'victory'
                      ? 'Sektor Berhasil Diselamatkan Ala Contra!'
                      : 'Coba Lagi dan Kumpulkan Upgrade Senjata Kimia!'}
                  </h3>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 font-mono text-xs tabular-nums">
                <div className="rounded-lg bg-[#081222] border border-slate-800 px-3 py-2 text-center">
                  <div className="text-[10px] text-slate-400">Skor</div>
                  <div className="text-base font-bold text-amber-300">{hud.score}</div>
                </div>
                <div className="rounded-lg bg-[#081222] border border-slate-800 px-3 py-2 text-center">
                  <div className="text-[10px] text-slate-400">Suplai</div>
                  <div className="text-base font-bold text-white">
                    {correctQuizCount}/{hud.quizLogs.length}
                  </div>
                </div>
                <div className="rounded-lg bg-[#081222] border border-slate-800 px-3 py-2 text-center">
                  <div className="text-[10px] text-slate-400">XP</div>
                  <div className="text-base font-bold text-emerald-400">+{hud.earnedXp}</div>
                </div>
              </div>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Pembahasan Soal Kimia Selama Misi Contra
              </div>
              {hud.quizLogs.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada checkpoint suplai kimia yang dilalui.</p>
              ) : (
                hud.quizLogs.map((log, i) => (
                  <div
                    key={i}
                    className={`rounded-xl border p-3 text-xs space-y-1 ${
                      log.isCorrect
                        ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-100'
                        : 'bg-rose-500/10 border-rose-500/35 text-rose-100'
                    }`}
                  >
                    <div className="font-semibold text-white">
                      {i + 1}. {log.prompt}
                    </div>
                    <div>
                      Jawabanmu: <strong>{log.selectedAnswer}</strong> · Kunci:{' '}
                      <strong className="text-emerald-300">{log.correctAnswer}</strong>
                    </div>
                    <p className="text-slate-300 leading-relaxed">{log.explanation}</p>
                    {!log.isCorrect && (
                      <button
                        type="button"
                        onClick={() =>
                          onAskTutor({
                            topic: log.topic,
                            question: log.prompt,
                            studentAnswer: log.selectedAnswer,
                            correctAnswer: log.correctAnswer,
                          })
                        }
                        className="mt-1 inline-flex items-center gap-1 rounded-md bg-cyan-500/20 border border-cyan-400/50 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 cursor-pointer"
                      >
                        <HelpCircle className="w-3 h-3" />
                        <span>Tanya Tutor AI</span>
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={onBackToMap}
                className="rounded-xl border border-slate-700 hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Kembali ke Peta
              </button>
              <button
                type="button"
                onClick={restartSector}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Main Ulang Sektor</span>
              </button>
              {hud.phase === 'victory' && hasNextSector && (
                <button
                  type="button"
                  onClick={onNextSector}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 px-5 py-2 text-xs font-bold text-slate-950 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Lanjut Sektor Berikutnya →</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ContraArena;
