import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Crosshair,
  FlaskConical,
  HelpCircle,
  RotateCcw,
  Shield,
  Sparkles,
  Timer,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { LastWarSector } from '../chemistry/lastWarData';
import {
  createLastWarRunState,
  GateLogEntry,
  LastWarRunState,
  stepLastWarFrame,
} from '../chemistry/lastWarEngine';
import { CharacterStance } from '../chemistry/progress';
import { soundEngine } from '../utils/audio';
import { LastWar3DCanvas } from './LastWar3DCanvas';
import { ChemicalReactionOverlay, ReactionOverlayHandle } from './ChemicalReactionOverlay';

interface LastWarArenaProps {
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

interface HudSnapshot {
  squadCount: number;
  shieldHp: number;
  weaponLevel: 1 | 2 | 3;
  score: number;
  kills: number;
  combo: number;
  progress: number;
  bossActive: boolean;
  bossHp: number;
  bossMaxHp: number;
  activePromptBanner: string | null;
  gateTimeRemaining: number | null;
  gateDurationSeconds: number | null;
  toast: { text: string; ok: boolean } | null;
  phase: 'playing' | 'victory' | 'defeat';
  gateLogs: GateLogEntry[];
  earnedXp: number;
}

export const LastWarArena: React.FC<LastWarArenaProps> = ({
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
  const simRef = useRef<LastWarRunState>(
    createLastWarRunState(sector, 760, 440, Math.random, { powerLevel, staminaLevel, characterStance })
  );
  const inputRef = useRef({
    moveLeft: false,
    moveRight: false,
    pointerTargetX: null as number | null,
    burstFire: false,
  });
  const finishedHandledRef = useRef(false);
  const hudSyncAccumRef = useRef(0);
  const reactionRef = useRef<ReactionOverlayHandle | null>(null);
  const prevKillsRef = useRef(0);
  const prevBossHpRef = useRef(sector.bossMaxHp);
  const [recentPolarity, setRecentPolarity] = useState<'acid' | 'base' | 'neutral'>('neutral');

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    squadCount: simRef.current.squadCount,
    shieldHp: simRef.current.shieldHp,
    weaponLevel: simRef.current.weaponLevel,
    score: 0,
    kills: 0,
    combo: 0,
    progress: 0,
    bossActive: false,
    bossHp: sector.bossMaxHp,
    bossMaxHp: sector.bossMaxHp,
    activePromptBanner: null,
    gateTimeRemaining: null,
    gateDurationSeconds: null,
    toast: null,
    phase: 'playing',
    gateLogs: [],
    earnedXp: 0,
  }));

  useEffect(() => {
    const s = simRef.current;
    s.powerLevel = Math.max(1, powerLevel);
    s.characterStance = characterStance;
    if (staminaLevel > s.staminaLevel) {
      const diff = staminaLevel - s.staminaLevel;
      s.shieldHp = Math.min(12, s.shieldHp + diff);
      s.staminaLevel = staminaLevel;
      setHud((prev) => ({ ...prev, shieldHp: s.shieldHp }));
    }
  }, [powerLevel, staminaLevel, characterStance]);

  const restartSector = () => {
    soundEngine.playClick();
    simRef.current = createLastWarRunState(sector, 760, 440, Math.random, {
      powerLevel,
      staminaLevel,
      characterStance,
    });
    finishedHandledRef.current = false;
    hudSyncAccumRef.current = 0;
    prevKillsRef.current = 0;
    prevBossHpRef.current = sector.bossMaxHp;
    setRecentPolarity('neutral');
    setHud({
      squadCount: simRef.current.squadCount,
      shieldHp: simRef.current.shieldHp,
      weaponLevel: simRef.current.weaponLevel,
      score: 0,
      kills: 0,
      combo: 0,
      progress: 0,
      bossActive: false,
      bossHp: sector.bossMaxHp,
      bossMaxHp: sector.bossMaxHp,
      activePromptBanner: null,
      gateTimeRemaining: null,
      gateDurationSeconds: null,
      toast: null,
      phase: 'playing',
      gateLogs: [],
      earnedXp: 0,
    });
  };

  // Keyboard movement, burst shot & focus-loss release
  useEffect(() => {
    const clearInputs = () => {
      inputRef.current.moveLeft = false;
      inputRef.current.moveRight = false;
      inputRef.current.burstFire = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        inputRef.current.moveLeft = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        inputRef.current.moveRight = true;
      } else if (e.code === 'Space') {
        e.preventDefault();
        inputRef.current.burstFire = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        inputRef.current.moveLeft = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        inputRef.current.moveRight = false;
      } else if (e.code === 'Space') {
        inputRef.current.burstFire = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', clearInputs);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', clearInputs);
    };
  }, []);

  const handleStepFrame = useCallback(
    (dt: number) => {
      const s = simRef.current;
      const events = stepLastWarFrame(s, dt, inputRef.current);

      const squadNormX = Math.max(0.14, Math.min(0.86, s.squadX / Math.max(1, s.arenaWidth)));

      if (events.gateResolved) {
        onRecordAnswer(
          events.gateResolved.topic,
          events.gateResolved.prompt,
          events.gateResolved.selectedAnswer,
          events.gateResolved.correctAnswer,
          events.gateResolved.isCorrect
        );
        if (events.gateResolved.isCorrect) {
          soundEngine.playSuccess();
          setRecentPolarity('neutral');
          reactionRef.current?.trigger('neutralization', squadNormX, 0.56, 'H⁺ + OH⁻ → H₂O');
        } else {
          soundEngine.playError();
          setRecentPolarity('acid');
          reactionRef.current?.trigger('ph_spike', squadNormX, 0.62, 'pH Tidak Seimbang!');
        }
      } else if (events.barrelBroken) {
        soundEngine.playSuccess();
        setRecentPolarity('neutral');
        reactionRef.current?.trigger('reagent_boost', squadNormX, 0.58, 'Suplai Reagen!');
      } else if (events.squadHit) {
        soundEngine.playError();
        setRecentPolarity('acid');
        reactionRef.current?.trigger('ph_spike', squadNormX, 0.78, 'Serangan Korosif!');
      }

      if (s.kills > prevKillsRef.current) {
        const killsDelta = s.kills - prevKillsRef.current;
        prevKillsRef.current = s.kills;
        const kind = s.kills % 2 === 0 ? 'base_spray' : 'acid_splash';
        setRecentPolarity(kind === 'base_spray' ? 'base' : 'acid');
        reactionRef.current?.trigger(
          kind,
          0.26 + ((s.kills * 0.19) % 0.48),
          0.42,
          killsDelta >= 2 ? 'Reaksi Netral ×2!' : undefined
        );
      }

      if (s.boss.active && prevBossHpRef.current - s.boss.hp >= 12) {
        prevBossHpRef.current = s.boss.hp;
        reactionRef.current?.trigger(
          'boss_reaction',
          Math.max(0.2, Math.min(0.8, s.boss.x / Math.max(1, s.arenaWidth))),
          0.28,
          'Reaksi Katalis Boss!'
        );
      }

      if (events.phaseChanged && !finishedHandledRef.current) {
        finishedHandledRef.current = true;
        const totalGates = s.gateLogs.length;
        const rightGates = s.gateLogs.filter((g) => g.isCorrect).length;
        const acc =
          totalGates > 0
            ? Math.round((rightGates / totalGates) * 100)
            : s.phase === 'victory'
              ? 100
              : 40;
        const gainedXp = onFinishSector(s.phase === 'victory', s.score, acc);
        if (s.phase === 'victory') soundEngine.playVictory();
        else soundEngine.playError();

        setHud({
          squadCount: s.squadCount,
          shieldHp: s.shieldHp,
          weaponLevel: s.weaponLevel,
          score: s.score,
          kills: s.kills,
          combo: s.combo,
          progress: s.progress,
          bossActive: s.boss.active,
          bossHp: s.boss.hp,
          bossMaxHp: s.boss.maxHp,
          activePromptBanner: s.activePromptBanner,
          gateTimeRemaining: s.gateTimeRemaining,
          gateDurationSeconds: s.gateDurationSeconds,
          toast: s.toast ? { text: s.toast.text, ok: s.toast.ok } : null,
          phase: s.phase,
          gateLogs: [...s.gateLogs],
          earnedXp: gainedXp,
        });
        return;
      }

      // Sync React HUD at ~10Hz so React never re-renders at 60Hz
      hudSyncAccumRef.current += dt;
      if (hudSyncAccumRef.current >= 0.09 && s.phase === 'playing') {
        hudSyncAccumRef.current = 0;
        setHud((prev) => ({
          ...prev,
          squadCount: s.squadCount,
          shieldHp: s.shieldHp,
          weaponLevel: s.weaponLevel,
          score: s.score,
          kills: s.kills,
          combo: s.combo,
          progress: s.progress,
          bossActive: s.boss.active,
          bossHp: s.boss.hp,
          bossMaxHp: s.boss.maxHp,
          activePromptBanner: s.activePromptBanner,
          gateTimeRemaining: s.gateTimeRemaining,
          gateDurationSeconds: s.gateDurationSeconds,
          toast: s.toast ? { text: s.toast.text, ok: s.toast.ok } : null,
          phase: s.phase,
          gateLogs: s.gateLogs,
        }));
      }
    },
    [onFinishSector, onRecordAnswer]
  );

  const isLowHp = hud.phase === 'playing' && hud.shieldHp === 0 && hud.squadCount <= 2;
  const healthFraction = Math.max(0.08, Math.min(1, (hud.squadCount + hud.shieldHp * 1.4) / 8));

  useEffect(() => {
    onLowHpChange?.(isLowHp);
  }, [isLowHp, onLowHpChange]);

  useEffect(() => {
    return () => {
      onLowHpChange?.(false);
    };
  }, [onLowHpChange]);

  const correctGateCount = hud.gateLogs.filter((g) => g.isCorrect).length;
  const gateSecsLeft = hud.gateTimeRemaining !== null ? Math.ceil(hud.gateTimeRemaining) : null;
  const gateTimerPct =
    hud.gateTimeRemaining !== null && hud.gateDurationSeconds
      ? Math.max(0, Math.min(100, (hud.gateTimeRemaining / hud.gateDurationSeconds) * 100))
      : 0;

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
        {/* Compact Sector Status & Telemetry Strip */}
        <div className="rounded-xl border border-slate-700/80 bg-[#0D1C34] px-3 py-1 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-cyan-300 truncate">
              <span>{sector.code} · {sector.arenaTheme.name}</span>
              <span className="text-slate-500 hidden md:inline">|</span>
              <span className="text-slate-200 font-bold truncate hidden md:inline">{sector.title}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs tabular-nums">
            <div className="flex items-center gap-1 rounded-lg bg-[#081222] border border-cyan-500/40 px-2 py-0.5">
              <Users className="w-3.5 h-3.5 text-cyan-300" />
              <span className="text-white font-bold">{hud.squadCount}</span>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-[#081222] border border-emerald-500/40 px-2 py-0.5">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-200 font-bold">{hud.shieldHp}</span>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-[#081222] border border-amber-500/40 px-2 py-0.5">
              <Zap className="w-3.5 h-3.5 text-amber-300" />
              <span className="text-amber-200 font-bold">Lv.{hud.weaponLevel}</span>
            </div>

            <div className="rounded-lg bg-[#081222] border border-slate-700 px-2 py-0.5">
              <span className="text-slate-400">Skor </span>
              <span className="text-cyan-300 font-bold">{Math.round(hud.score)}</span>
            </div>

            <div className="hidden sm:block rounded-lg bg-[#081222] border border-indigo-400/40 px-2 py-0.5 text-indigo-200 font-bold">
              K{powerLevel}·S{staminaLevel}
            </div>

            <button
              type="button"
              aria-label="Buka Lab Karakter"
              onClick={onOpenLab}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 px-2 py-0.5 font-sans text-xs font-semibold text-cyan-200 cursor-pointer"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Lab Karakter</span>
            </button>
          </div>
        </div>

        {/* Focused Arena Container */}
        <div className="flex-1 min-h-0 rounded-xl border border-slate-700/80 bg-[#0D1C34] p-1.5 sm:p-2 flex flex-col gap-1.5">
          {/* Slim Progress + Timed Chemistry Gate Banner */}
          <div className="shrink-0 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] px-1">
              <span className="text-slate-300 font-medium">
                {hud.bossActive
                  ? `BOSS 3D: ${sector.bossName} (${hud.bossHp}/${hud.bossMaxHp} HP)`
                  : `Koridor 3D (${Math.round(hud.progress)}%)`}
              </span>
              <div className="flex-1 max-w-xs h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.bossActive ? 'bg-rose-500' : 'bg-cyan-400'
                  }`}
                  style={{
                    width: hud.bossActive
                      ? `${Math.max(0, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100)}%`
                      : `${hud.progress}%`,
                  }}
                />
              </div>
              <span className="text-emerald-300 font-mono truncate max-w-md hidden lg:inline">{sector.fieldTip}</span>
            </div>

            {hud.activePromptBanner && (
              <div className="rounded-lg border border-cyan-400 bg-cyan-500/15 px-2.5 py-1 text-xs font-semibold text-white space-y-1">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1 leading-snug">
                    <strong className="text-cyan-300 mr-1.5">GERBANG KIMIA:</strong>
                    {hud.activePromptBanner}
                  </div>
                  {gateSecsLeft !== null && (
                    <div
                      data-testid="gate-countdown"
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs font-bold tabular-nums shrink-0 ${
                        gateSecsLeft <= 4
                          ? 'bg-rose-950/90 border-rose-400 text-rose-200'
                          : 'bg-slate-900/90 border-cyan-400/70 text-cyan-200'
                      }`}
                    >
                      <Timer className="w-3.5 h-3.5" />
                      <span>{gateSecsLeft}d</span>
                    </div>
                  )}
                </div>
                {gateSecsLeft !== null && (
                  <div className="h-1 w-full rounded-full bg-slate-900/80 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-100 ${
                        gateSecsLeft <= 4 ? 'bg-rose-400' : 'bg-cyan-400'
                      }`}
                      style={{ width: `${gateTimerPct}%` }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {hud.phase === 'playing' ? (
            <>
              {/* Expanded Full-Focus Three.js 3D Last War Arena */}
              <div className="relative flex-1 min-h-0 w-full overflow-hidden rounded-xl border border-slate-700 bg-[#06101F]">
                <LastWar3DCanvas
                  simRef={simRef}
                  inputRef={inputRef}
                  onStepFrame={handleStepFrame}
                  accentHex={sector.accentHex}
                  roadHex={sector.roadHex}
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
                    className={`pointer-events-none absolute bottom-3 left-3 rounded-lg border px-3 py-1.5 text-xs font-bold shadow-lg ${
                      hud.toast.ok
                        ? 'bg-emerald-950/95 border-emerald-400 text-emerald-200'
                        : 'bg-rose-950/95 border-rose-400 text-rose-200'
                    }`}
                  >
                    {hud.toast.text}
                  </div>
                )}
              </div>

              {/* Slim Controls Footer */}
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-0.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Geser pasukan ke kiri"
                    onPointerDown={() => {
                      inputRef.current.moveLeft = true;
                    }}
                    onPointerUp={() => {
                      inputRef.current.moveLeft = false;
                    }}
                    onPointerLeave={() => {
                      inputRef.current.moveLeft = false;
                    }}
                    className="rounded-lg bg-[#081222] border border-slate-700 hover:border-cyan-400 p-1.5 text-slate-200 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Geser pasukan ke kanan"
                    onPointerDown={() => {
                      inputRef.current.moveRight = true;
                    }}
                    onPointerUp={() => {
                      inputRef.current.moveRight = false;
                    }}
                    onPointerLeave={() => {
                      inputRef.current.moveRight = false;
                    }}
                    className="rounded-lg bg-[#081222] border border-slate-700 hover:border-cyan-400 p-1.5 text-slate-200 cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <span className="text-[11px] text-slate-400 hidden sm:inline">
                    Geser mouse/jari atau ← → memilih Gerbang · Tahan klik / Spasi untuk Tembak Cepat
                  </span>
                </div>

                <button
                  type="button"
                  data-testid="lastwar-burst-btn"
                  onPointerDown={() => {
                    inputRef.current.burstFire = true;
                  }}
                  onPointerUp={() => {
                    inputRef.current.burstFire = false;
                  }}
                  onPointerLeave={() => {
                    inputRef.current.burstFire = false;
                  }}
                  onClick={() => {
                    soundEngine.playDrop();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 px-4 py-1.5 text-xs font-extrabold text-slate-950 cursor-pointer"
                >
                  <Crosshair className="w-4 h-4" />
                  <span>TEMBAK CEPAT</span>
                </button>
              </div>
            </>
          ) : (
            /* Post-Run Educational Debrief & Mission Outcome */
            <div className="rounded-xl bg-[#081222] border border-slate-700 p-5 sm:p-6 space-y-5">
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
                      {sector.code} · {hud.phase === 'victory' ? 'Boss Tumbang!' : 'Pasukan Tumbang'}
                    </p>
                    <h3 className="font-display text-2xl font-bold text-white">
                      {hud.phase === 'victory'
                        ? 'Sektor Berhasil Dinetralkan!'
                        : 'Coba Lagi dengan Strategi Gerbang Kimia!'}
                    </h3>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 font-mono text-xs tabular-nums">
                  <div className="rounded-lg bg-[#0D1C34] border border-slate-800 px-3 py-2 text-center">
                    <div className="text-[10px] text-slate-400">Skor</div>
                    <div className="text-base font-bold text-cyan-300">{Math.round(hud.score)}</div>
                  </div>
                  <div className="rounded-lg bg-[#0D1C34] border border-slate-800 px-3 py-2 text-center">
                    <div className="text-[10px] text-slate-400">Gerbang</div>
                    <div className="text-base font-bold text-white">
                      {correctGateCount}/{hud.gateLogs.length}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#0D1C34] border border-slate-800 px-3 py-2 text-center">
                    <div className="text-[10px] text-slate-400">XP</div>
                    <div className="text-base font-bold text-emerald-400">+{hud.earnedXp}</div>
                  </div>
                </div>
              </div>

              {/* Chemistry Gate Educational Review */}
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Pembahasan Gerbang Kimia Misi Ini
                </div>
                {hud.gateLogs.length === 0 ? (
                  <p className="text-xs text-slate-400">Belum ada gerbang kimia yang dilewati pada percobaan ini.</p>
                ) : (
                  hud.gateLogs.map((log, i) => (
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
                        Pilihanmu: <strong>{log.selectedAnswer}</strong> · Kunci:{' '}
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
    </div>
  );
};

export default LastWarArena;
