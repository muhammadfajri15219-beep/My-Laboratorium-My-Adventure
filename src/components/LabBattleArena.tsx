import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Atom,
  Bomb,
  Crosshair,
  FastForward,
  FlaskConical,
  HelpCircle,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Timer,
  Trophy,
  UserPlus,
  Zap,
} from 'lucide-react';
import {
  ActiveQuizChallenge,
  answerActiveQuiz,
  castBufferShield,
  castNeutralizeBomb,
  createLabBattleState,
  deployLabUnit,
  LabBattleState,
  QuizLogEntry,
  SKILL_COSTS,
  stepLabBattleFrame,
  triggerManualVolley,
} from '../chemistry/labBattleEngine';
import { LastWarSector } from '../chemistry/lastWarData';
import { soundEngine } from '../utils/audio';
import { LabBattle3DCanvas } from './LabBattle3DCanvas';

interface LabBattleArenaProps {
  sector: LastWarSector;
  hasNextSector: boolean;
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
}

interface LabHudSnapshot {
  phase: 'playing' | 'victory' | 'defeat';
  wave: 1 | 2 | 3;
  elapsedSeconds: number;
  reagent: number;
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
  unitCount: number;
  bossHp: number;
  bossMaxHp: number;
  bossSpawned: boolean;
  activeQuiz: ActiveQuizChallenge | null;
  quizLogs: QuizLogEntry[];
  toast: { text: string; ok: boolean } | null;
  earnedXp: number;
}

function makeHudFromState(s: LabBattleState, earnedXp = 0): LabHudSnapshot {
  const boss = s.mutants.find((m) => m.kind === 'boss');
  return {
    phase: s.phase,
    wave: s.wave,
    elapsedSeconds: s.elapsedSeconds,
    reagent: Math.floor(s.reagent),
    maxReagent: s.maxReagent,
    score: Math.round(s.score),
    kills: s.kills,
    baseHp: Math.round(s.baseHp),
    baseMaxHp: s.baseMaxHp,
    shieldHp: Math.round(s.shieldHp),
    shieldMaxHp: s.shieldMaxHp,
    teamAttackMult: s.teamAttackMult,
    autoMode: s.autoMode,
    speedMultiplier: s.speedMultiplier,
    unitCount: s.units.length,
    bossHp: boss ? Math.max(0, Math.round(boss.hp)) : 0,
    bossMaxHp: boss ? Math.round(boss.maxHp) : Math.round(s.sector.bossMaxHp * 2.4),
    bossSpawned: s.bossSpawned,
    activeQuiz: s.activeQuiz ? { ...s.activeQuiz } : null,
    quizLogs: [...s.quizLogs],
    toast: s.toast ? { text: s.toast.text, ok: s.toast.ok } : null,
    earnedXp,
  };
}

function formatClock(totalSeconds: number): string {
  const secs = Math.max(0, Math.floor(totalSeconds));
  const m = String(Math.floor(secs / 60)).padStart(2, '0');
  const s = String(secs % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export const LabBattleArena: React.FC<LabBattleArenaProps> = ({
  sector,
  hasNextSector,
  onRecordAnswer,
  onFinishSector,
  onNextSector,
  onAskTutor,
  onOpenLab,
  onBackToMap,
}) => {
  const simRef = useRef<LabBattleState>(createLabBattleState(sector));
  const finishedRef = useRef(false);
  const hudTimerRef = useRef(0);

  const [hud, setHud] = useState<LabHudSnapshot>(() => makeHudFromState(simRef.current));

  const syncHudNow = useCallback((earnedXp = 0) => {
    setHud(makeHudFromState(simRef.current, earnedXp));
  }, []);

  const restartSector = () => {
    soundEngine.playClick();
    simRef.current = createLabBattleState(sector);
    finishedRef.current = false;
    hudTimerRef.current = 0;
    syncHudNow(0);
  };

  const handleAnswerQuiz = useCallback(
    (choice: 0 | 1) => {
      const s = simRef.current;
      const log = answerActiveQuiz(s, choice);
      if (!log) return;
      onRecordAnswer(
        log.topic,
        log.prompt,
        log.selectedAnswer,
        log.correctAnswer,
        log.isCorrect
      );
      if (log.isCorrect) soundEngine.playSuccess();
      else soundEngine.playError();
      syncHudNow();
    },
    [onRecordAnswer, syncHudNow]
  );

  const handleDeploy = useCallback(
    (kind: 'scientist' | 'turret') => {
      if (deployLabUnit(simRef.current, kind)) {
        soundEngine.playSuccess();
        syncHudNow();
      } else {
        soundEngine.playClick();
      }
    },
    [syncHudNow]
  );

  const handleBomb = useCallback(() => {
    if (castNeutralizeBomb(simRef.current)) {
      soundEngine.playDrop();
      syncHudNow();
    } else {
      soundEngine.playClick();
    }
  }, [syncHudNow]);

  const handleShield = useCallback(() => {
    if (castBufferShield(simRef.current)) {
      soundEngine.playSuccess();
      syncHudNow();
    } else {
      soundEngine.playClick();
    }
  }, [syncHudNow]);

  const handleVolley = useCallback(() => {
    if (triggerManualVolley(simRef.current)) {
      soundEngine.playDrop();
      syncHudNow();
    } else {
      soundEngine.playClick();
    }
  }, [syncHudNow]);

  const handleToggleAuto = useCallback(() => {
    soundEngine.playClick();
    simRef.current.autoMode = !simRef.current.autoMode;
    syncHudNow();
  }, [syncHudNow]);

  const handleToggleSpeed = useCallback(() => {
    soundEngine.playClick();
    simRef.current.speedMultiplier = simRef.current.speedMultiplier === 1 ? 2 : 1;
    syncHudNow();
  }, [syncHudNow]);

  // Keyboard shortcuts: 1 / 2 for Quiz Answers, Space for Serang! volley
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (simRef.current.phase !== 'playing') return;

      if (e.key === '1' && simRef.current.activeQuiz) {
        e.preventDefault();
        handleAnswerQuiz(0);
      } else if (e.key === '2' && simRef.current.activeQuiz) {
        e.preventDefault();
        handleAnswerQuiz(1);
      } else if (e.code === 'Space') {
        e.preventDefault();
        handleVolley();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleAnswerQuiz, handleVolley]);

  const handleStepFrame = useCallback(
    (dt: number) => {
      const s = simRef.current;
      const events = stepLabBattleFrame(s, dt);

      if (events.quizResolved) {
        onRecordAnswer(
          events.quizResolved.topic,
          events.quizResolved.prompt,
          events.quizResolved.selectedAnswer,
          events.quizResolved.correctAnswer,
          events.quizResolved.isCorrect
        );
        soundEngine.playError();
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
        syncHudNow(gainedXp);
        return;
      }

      hudTimerRef.current += dt;
      if (hudTimerRef.current >= 0.1 && s.phase === 'playing') {
        hudTimerRef.current = 0;
        syncHudNow();
      }
    },
    [onFinishSector, onRecordAnswer, syncHudNow]
  );

  const quizSecs = hud.activeQuiz ? Math.ceil(hud.activeQuiz.timeRemaining) : null;
  const quizPct = hud.activeQuiz
    ? Math.max(0, Math.min(100, (hud.activeQuiz.timeRemaining / hud.activeQuiz.durationSeconds) * 100))
    : 0;
  const correctQuizCount = hud.quizLogs.filter((q) => q.isCorrect).length;

  return (
    <div className="min-h-screen w-full bg-[#081222] pt-16 pb-6 px-3 sm:px-5">
      <div className="max-w-6xl mx-auto space-y-2.5">
        {/* Top Lab Battle Telemetry Header (matches reference HUD bar) */}
        <div className="rounded-2xl border border-cyan-500/35 bg-[#0D1E3A] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shadow-lg">
          <div className="flex items-center gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                {sector.code} · {sector.topic}
              </div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white leading-tight">
                {sector.title}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums">
            {/* Blue Flask Reagent Counter */}
            <div
              data-testid="reagent-counter"
              className="flex items-center gap-1.5 rounded-xl bg-[#07152B] border border-sky-400/50 px-2.5 py-1.5"
            >
              <FlaskConical className="w-4 h-4 text-sky-400" />
              <span className="text-sky-200 font-extrabold">
                {hud.reagent}/{hud.maxReagent}
              </span>
            </div>

            {/* Base HP + Shield */}
            <div className="flex items-center gap-1.5 rounded-xl bg-[#07152B] border border-emerald-400/50 px-2.5 py-1.5">
              <Shield className="w-4 h-4 text-emerald-400" />
              <span className="text-emerald-200 font-bold">
                Markas {hud.baseHp} · Perisai {hud.shieldHp}
              </span>
            </div>

            {/* Wave & Clock */}
            <div className="flex items-center gap-2 rounded-xl bg-rose-950/70 border border-rose-400/50 px-2.5 py-1.5 text-rose-200 font-bold">
              <span>Gelombang {hud.wave}/3</span>
              <span className="text-slate-400">·</span>
              <span>{formatClock(hud.elapsedSeconds)}</span>
            </div>

            {/* Efek Tim Attack Multiplier */}
            <div className="hidden md:flex items-center gap-1.5 rounded-xl bg-amber-950/60 border border-amber-400/45 px-2.5 py-1.5 text-amber-200 font-bold">
              <Zap className="w-3.5 h-3.5 text-amber-300" />
              <span>Efek Tim ×{hud.teamAttackMult.toFixed(2)}</span>
            </div>

            <button
              type="button"
              onClick={onOpenLab}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 px-2.5 py-1.5 font-sans text-xs font-semibold text-cyan-200 cursor-pointer"
            >
              <Atom className="w-3.5 h-3.5" />
              <span>Lab Karakter</span>
            </button>
          </div>
        </div>

        {/* Boss HP Banner when Wave 3 Boss spawns */}
        {hud.bossSpawned && hud.phase === 'playing' && hud.bossHp > 0 && (
          <div className="rounded-xl border border-fuchsia-500/60 bg-fuchsia-950/40 px-3.5 py-2 space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-fuchsia-200">
              <span>BOSS VIRUS: {sector.bossName}</span>
              <span className="font-mono tabular-nums">
                {hud.bossHp}/{hud.bossMaxHp} HP
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-900 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-fuchsia-500 to-rose-500 transition-all duration-100"
                style={{ width: `${Math.max(0, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Active Chemistry Quiz Bar (10-15s Countdown) - Non-occluding above 3D viewport */}
        {hud.phase === 'playing' && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 transition-colors ${
              hud.activeQuiz
                ? 'bg-[#0F264A] border-cyan-400 shadow-lg'
                : 'bg-[#0C1930] border-slate-700/80'
            }`}
          >
            {hud.activeQuiz ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs sm:text-sm font-bold text-white flex-1">
                    <span className="text-cyan-300 mr-1.5">SOAL KIMIA:</span>
                    {hud.activeQuiz.promptData.prompt}
                  </div>
                  <div
                    data-testid="quiz-countdown"
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-extrabold tabular-nums shrink-0 ${
                      (quizSecs ?? 12) <= 4
                        ? 'bg-rose-950 border-rose-400 text-rose-200'
                        : 'bg-slate-900 border-cyan-400/70 text-cyan-200'
                    }`}
                  >
                    <Timer className="w-3.5 h-3.5" />
                    <span>{quizSecs}d</span>
                  </div>
                </div>

                <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-100 ${
                      (quizSecs ?? 12) <= 4 ? 'bg-rose-400' : 'bg-cyan-400'
                    }`}
                    style={{ width: `${quizPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {hud.activeQuiz.options.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      data-testid={`quiz-opt-${idx}`}
                      onClick={() => handleAnswerQuiz(idx as 0 | 1)}
                      className="flex items-center justify-between gap-2 rounded-xl border border-cyan-400/60 bg-cyan-500/15 hover:bg-cyan-500/30 px-3.5 py-2 text-left text-xs sm:text-sm font-bold text-white transition-colors cursor-pointer"
                    >
                      <span>
                        <span className="inline-block mr-2 rounded bg-cyan-400 px-1.5 py-0.5 font-mono text-[11px] text-slate-950">
                          {idx + 1}
                        </span>
                        {opt}
                      </span>
                      <span className="text-[11px] font-mono text-sky-300 shrink-0">+60 Reagen</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <span>
                  <strong className="text-cyan-300">Misi: Selamatkan Laboratorium!</strong> Gunakan Reagen untuk mengerahkan Ilmuwan & Turret, serta jawab soal kimia (12–14 detik) demi +60 Reagen & Buff Tim!
                </span>
                <span className="font-mono text-emerald-300">
                  Pasukan Aktif: {hud.unitCount}/10 · Skor: {hud.score}
                </span>
              </div>
            )}
          </div>
        )}

        {hud.phase === 'playing' ? (
          <>
            {/* 3D Isometric Chemistry Lab Battlefield */}
            <div className="relative w-full">
              <LabBattle3DCanvas
                simRef={simRef}
                onStepFrame={handleStepFrame}
                accentHex={sector.accentHex}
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

            {/* Bottom Tactical Skill & Speed Dock (Modeled on Reference Screenshots 1–3) */}
            <div className="rounded-2xl border border-cyan-500/35 bg-[#0D1E3A] p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-2.5 shadow-xl">
              {/* Left: AUTO & x2 Speed Buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="toggle-auto-btn"
                  onClick={handleToggleAuto}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-extrabold tracking-wide cursor-pointer transition-colors ${
                    hud.autoMode
                      ? 'bg-sky-500 border-sky-300 text-slate-950 shadow-md'
                      : 'bg-[#08152C] border-slate-600 text-slate-200 hover:border-sky-400'
                  }`}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>AUTO</span>
                </button>

                <button
                  type="button"
                  data-testid="toggle-speed-btn"
                  onClick={handleToggleSpeed}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-extrabold cursor-pointer transition-colors ${
                    hud.speedMultiplier === 2
                      ? 'bg-amber-400 border-amber-200 text-slate-950 shadow-md'
                      : 'bg-[#08152C] border-slate-600 text-slate-200 hover:border-amber-400'
                  }`}
                >
                  <FastForward className="w-3.5 h-3.5" />
                  <span>x{hud.speedMultiplier}</span>
                </button>
              </div>

              {/* Center: 4 Tactical Skill Cards with Blue Flask Cost */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  data-testid="skill-scientist"
                  disabled={hud.reagent < SKILL_COSTS.scientist || hud.unitCount >= 10}
                  onClick={() => handleDeploy('scientist')}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-all ${
                    hud.reagent >= SKILL_COSTS.scientist && hud.unitCount < 10
                      ? 'bg-sky-600/30 hover:bg-sky-500/40 border-sky-400 text-white cursor-pointer'
                      : 'bg-slate-900/80 border-slate-700 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <UserPlus className="w-5 h-5 text-sky-300 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold leading-tight">Ilmuwan</div>
                    <div className="text-[11px] font-mono text-sky-300 flex items-center gap-1">
                      <FlaskConical className="w-3 h-3" />
                      <span>{SKILL_COSTS.scientist}</span>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="skill-turret"
                  disabled={hud.reagent < SKILL_COSTS.turret || hud.unitCount >= 10}
                  onClick={() => handleDeploy('turret')}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-all ${
                    hud.reagent >= SKILL_COSTS.turret && hud.unitCount < 10
                      ? 'bg-indigo-600/35 hover:bg-indigo-500/45 border-indigo-400 text-white cursor-pointer'
                      : 'bg-slate-900/80 border-slate-700 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Crosshair className="w-5 h-5 text-amber-300 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold leading-tight">Turret</div>
                    <div className="text-[11px] font-mono text-sky-300 flex items-center gap-1">
                      <FlaskConical className="w-3 h-3" />
                      <span>{SKILL_COSTS.turret}</span>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="skill-bomb"
                  disabled={hud.reagent < SKILL_COSTS.bomb}
                  onClick={handleBomb}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-all ${
                    hud.reagent >= SKILL_COSTS.bomb
                      ? 'bg-fuchsia-600/35 hover:bg-fuchsia-500/45 border-fuchsia-400 text-white cursor-pointer'
                      : 'bg-slate-900/80 border-slate-700 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Bomb className="w-5 h-5 text-fuchsia-300 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold leading-tight">Bom pH 7</div>
                    <div className="text-[11px] font-mono text-sky-300 flex items-center gap-1">
                      <FlaskConical className="w-3 h-3" />
                      <span>{SKILL_COSTS.bomb}</span>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="skill-shield"
                  disabled={hud.reagent < SKILL_COSTS.shield}
                  onClick={handleShield}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-all ${
                    hud.reagent >= SKILL_COSTS.shield
                      ? 'bg-emerald-600/35 hover:bg-emerald-500/45 border-emerald-400 text-white cursor-pointer'
                      : 'bg-slate-900/80 border-slate-700 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Shield className="w-5 h-5 text-emerald-300 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold leading-tight">Perisai</div>
                    <div className="text-[11px] font-mono text-sky-300 flex items-center gap-1">
                      <FlaskConical className="w-3 h-3" />
                      <span>{SKILL_COSTS.shield}</span>
                    </div>
                  </div>
                </button>
              </div>

              {/* Right: Golden "Serang!" Burst Volley Button */}
              <button
                type="button"
                data-testid="skill-volley"
                onClick={handleVolley}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 border border-amber-200 px-5 py-2.5 text-sm font-black text-slate-950 shadow-lg cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                <span>Serang!</span>
              </button>
            </div>
          </>
        ) : (
          /* Post-Battle Educational Review & Outcome */
          <div className="rounded-2xl bg-[#0D1E3A] border border-cyan-500/35 p-5 sm:p-6 space-y-5 shadow-xl">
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
                  <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                    {sector.code} · {hud.phase === 'victory' ? 'Laboratorium Selamat!' : 'Pertahanan Jebol'}
                  </p>
                  <h3 className="font-display text-2xl font-bold text-white">
                    {hud.phase === 'victory'
                      ? 'Virus Mutan & Boss Berhasil Dinetralkan!'
                      : 'Pertahankan Perisai dengan Jawaban Kimia Tepat!'}
                  </h3>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 font-mono text-xs tabular-nums">
                <div className="rounded-lg bg-[#081222] border border-slate-800 px-3 py-2 text-center">
                  <div className="text-[10px] text-slate-400">Skor</div>
                  <div className="text-base font-bold text-cyan-300">{hud.score}</div>
                </div>
                <div className="rounded-lg bg-[#081222] border border-slate-800 px-3 py-2 text-center">
                  <div className="text-[10px] text-slate-400">Kuis</div>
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
                Pembahasan Soal Kimia Selama Pertempuran
              </div>
              {hud.quizLogs.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada soal kimia yang terjawab pada sesi ini.</p>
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
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 px-5 py-2 text-xs font-bold text-slate-950 cursor-pointer"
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

export default LabBattleArena;
