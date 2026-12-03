import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Crosshair,
  Heart,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
} from 'lucide-react';
import {
  AcidMonster,
  ANSWER_LETTERS,
  BurstParticle,
  computeShooterXpDelta,
  findHitMonster,
  MONSTER_THEMES,
  pickShooterQuestions,
  Projectile,
  SHOOTER_MAX_LIVES,
  SHOOTER_MAX_XP,
  SHOOTER_MISSION_LENGTH,
  SHOOTER_QUESTION_SECONDS,
  spawnAcidMonsters,
  stepAcidMonsters,
} from '../chemistry/shooterEngine';
import { ShooterQuestion, SHOOTER_QUESTION_BANK } from '../chemistry/shooterQuestions';
import { soundEngine } from '../utils/audio';

interface AcidShooterGameProps {
  bestScore: number;
  onRecordAnswer: (
    topic: string,
    question: string,
    selectedAnswer: string,
    correctAnswer: string,
    isCorrect: boolean
  ) => void;
  onCompleteRun: (runScore: number) => { earnedXpDelta: number; newBestScore: number };
  onAskTutor: (payload: {
    topic: string;
    question: string;
    studentAnswer: string;
    correctAnswer: string;
  }) => void;
  onBackToMap: () => void;
  onLowHpChange?: (lowHp: boolean) => void;
}

interface QuestionOutcome {
  status: 'correct' | 'wrong' | 'timeout';
  chosenIndex: number | null;
}

interface RunSummary {
  runScore: number;
  answeredCount: number;
  earnedXpDelta: number;
  newBestScore: number;
  victory: boolean;
}

function drawScientist(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  recoil: number,
  ts: number
) {
  ctx.save();
  ctx.translate(x, y);

  // Soft shadow on lab floor
  ctx.beginPath();
  ctx.ellipse(0, 24, 24, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
  ctx.fill();

  // Boots / dark trousers
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.roundRect(-12, 12, 9, 12, 3);
  ctx.roundRect(3, 12, 9, 12, 3);
  ctx.fill();

  // White Lab Coat body
  const coatGrad = ctx.createLinearGradient(-18, -16, 18, 16);
  coatGrad.addColorStop(0, '#FFFFFF');
  coatGrad.addColorStop(1, '#CBD5E1');
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.moveTo(-16, -12);
  ctx.lineTo(16, -12);
  ctx.lineTo(20, 15);
  ctx.lineTo(-20, 15);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#94A3B8';
  ctx.stroke();

  // Shirt & cyan lab tie under coat collar
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(-5, -12);
  ctx.lineTo(5, -12);
  ctx.lineTo(0, -1);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#06B6D4';
  ctx.fillRect(-1.5, -10, 3, 9);

  // Coat lapels & pocket
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-5, -12);
  ctx.lineTo(-9, 2);
  ctx.moveTo(5, -12);
  ctx.lineTo(9, 2);
  ctx.stroke();
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(5, 3, 8, 6);

  // Head
  ctx.beginPath();
  ctx.arc(0, -23, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#FDBA74';
  ctx.fill();
  ctx.strokeStyle = '#EA580C';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Hair / Scientist tuft
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(0, -27, 12, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-6, -34);
  ctx.lineTo(-2, -41);
  ctx.lineTo(3, -35);
  ctx.lineTo(8, -39);
  ctx.lineTo(10, -32);
  ctx.closePath();
  ctx.fill();

  // Safety Goggles strap + blue lenses
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-12, -26, 24, 5);
  ctx.fillStyle = '#38BDF8';
  ctx.strokeStyle = '#E0F2FE';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-10, -27, 9, 7, 2.5);
  ctx.roundRect(1, -27, 9, 7, 2.5);
  ctx.fill();
  ctx.stroke();

  // Goggle glare
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(-8, -25.5, 3, 1.5);
  ctx.fillRect(3, -25.5, 3, 1.5);

  // Handheld Neutralizer Launcher Tube (Tabung Peluncur)
  const kickY = recoil * 6;
  ctx.save();
  ctx.translate(15, -6 + kickY);

  // Tube body
  const tubeGrad = ctx.createLinearGradient(-5, -24, 5, 6);
  tubeGrad.addColorStop(0, '#22D3EE');
  tubeGrad.addColorStop(0.5, '#0284C7');
  tubeGrad.addColorStop(1, '#1E293B');
  ctx.fillStyle = tubeGrad;
  ctx.beginPath();
  ctx.roundRect(-5.5, -24, 11, 28, 3);
  ctx.fill();
  ctx.strokeStyle = '#BAE6FD';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Glowing chamber core
  const pulse = 0.65 + 0.35 * Math.sin(ts * 0.008);
  ctx.fillStyle = `rgba(103, 232, 249, ${pulse})`;
  ctx.beginPath();
  ctx.roundRect(-3, -18, 6, 13, 2);
  ctx.fill();

  // Nozzle tip
  ctx.fillStyle = '#E0F2FE';
  ctx.beginPath();
  ctx.roundRect(-6.5, -27, 13, 4, 2);
  ctx.fill();

  // Gloved hand gripping tube
  ctx.beginPath();
  ctx.arc(-2, -2, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawAcidMonster(
  ctx: CanvasRenderingContext2D,
  m: AcidMonster,
  resolved: boolean,
  isCorrectMonster: boolean
) {
  const r = m.radius;
  const wobbleX = 1 + Math.sin(m.wobblePhase) * 0.06;
  const wobbleY = 1 + Math.cos(m.wobblePhase) * 0.06;

  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.scale(wobbleX, wobbleY);

  if (resolved && !isCorrectMonster) {
    ctx.globalAlpha = 0.38;
  }

  // Outer acid glow
  ctx.beginPath();
  ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
  ctx.fillStyle = m.theme.glow;
  ctx.fill();

  // Acid horn / droplet spikes on top
  ctx.fillStyle = m.theme.highlight;
  ctx.beginPath();
  ctx.moveTo(-12, -r + 5);
  ctx.lineTo(-16, -r - 8);
  ctx.lineTo(-5, -r + 2);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(12, -r + 5);
  ctx.lineTo(16, -r - 8);
  ctx.lineTo(5, -r + 2);
  ctx.closePath();
  ctx.fill();

  // Little dangling slime feet
  ctx.fillStyle = m.theme.dark;
  for (let s = -1; s <= 1; s++) {
    const legBob = Math.sin(m.wobblePhase + s * 1.4) * 2.5;
    ctx.beginPath();
    ctx.arc(s * 10, r - 1 + legBob, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main colorful monster body
  const bodyGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.15, 0, 0, r);
  bodyGrad.addColorStop(0, m.hitFlash > 0.1 ? '#FFFFFF' : m.theme.highlight);
  bodyGrad.addColorStop(0.55, m.theme.body);
  bodyGrad.addColorStop(1, m.theme.dark);

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.lineWidth = isCorrectMonster && resolved ? 3 : 1.6;
  ctx.strokeStyle = isCorrectMonster && resolved ? '#34D399' : m.theme.highlight;
  ctx.stroke();

  // Expressive monster eyes
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-8, -7, 4.8, 0, Math.PI * 2);
  ctx.arc(8, -7, 4.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(-7.5, -6.5, 2.3, 0, Math.PI * 2);
  ctx.arc(8.5, -6.5, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Option letter badge (A-E)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.arc(0, 7, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(m.letter, 0, 7.5);

  ctx.restore();
}

export const AcidShooterGame: React.FC<AcidShooterGameProps> = ({
  bestScore,
  onRecordAnswer,
  onCompleteRun,
  onAskTutor,
  onBackToMap,
  onLowHpChange,
}) => {
  const [questions, setQuestions] = useState<ShooterQuestion[]>(() =>
    pickShooterQuestions(SHOOTER_QUESTION_BANK, SHOOTER_MISSION_LENGTH)
  );
  const [qIdx, setQIdx] = useState(0);
  const [lives, setLives] = useState(SHOOTER_MAX_LIVES);
  const [runScore, setRunScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(SHOOTER_QUESTION_SECONDS);
  const [outcome, setOutcome] = useState<QuestionOutcome | null>(null);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);

  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const sizeRef = useRef({ w: 720, h: 350 });
  const scientistXRef = useRef(360);
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const recoilRef = useRef(0);
  const monstersRef = useRef<AcidMonster[]>(spawnAcidMonsters(720, 350));
  const projectilesRef = useRef<Projectile[]>([]);
  const particlesRef = useRef<BurstParticle[]>([]);
  const nextProjectileIdRef = useRef(1);
  const resolvedRef = useRef(false);
  const pointerDragRef = useRef<{ active: boolean; startX: number; moved: boolean }>({
    active: false,
    startX: 0,
    moved: false,
  });

  const currentQ = questions[qIdx];

  // Keep reactive state readable inside the 60fps rAF loop without recreating the loop
  const stateRef = useRef({
    outcome,
    runSummary,
    currentQ,
  });
  useEffect(() => {
    stateRef.current = { outcome, runSummary, currentQ };
  }, [outcome, runSummary, currentQ]);

  useEffect(() => {
    onLowHpChange?.(runSummary === null && lives === 1);
    return () => onLowHpChange?.(false);
  }, [lives, runSummary, onLowHpChange]);

  const spawnBurst = useCallback((x: number, y: number, color: string, count = 16) => {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const spd = 75 + Math.random() * 145;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: 2.5 + Math.random() * 3.5,
        color,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.65,
      });
    }
  }, []);

  const resolveQuestion = useCallback(
    (status: 'correct' | 'wrong' | 'timeout', chosenIndex: number | null) => {
      if (resolvedRef.current) return;
      resolvedRef.current = true;

      const q = stateRef.current.currentQ;
      const isCorrect = status === 'correct';
      const selectedLabel =
        chosenIndex !== null
          ? `${ANSWER_LETTERS[chosenIndex]}. ${q.options[chosenIndex]}`
          : '(Waktu Habis)';
      const correctLabel = `${ANSWER_LETTERS[q.correctIndex]}. ${q.options[q.correctIndex]}`;

      setOutcome({ status, chosenIndex });
      if (isCorrect) {
        soundEngine.playSuccess();
        setRunScore((s) => s + 1);
      } else {
        soundEngine.playError();
        setLives((l) => Math.max(0, l - 1));
      }
      onRecordAnswer(q.topic, q.prompt, selectedLabel, correctLabel, isCorrect);
    },
    [onRecordAnswer]
  );

  // Countdown timer: 15 seconds per question
  useEffect(() => {
    if (outcome !== null || runSummary !== null) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [qIdx, outcome, runSummary]);

  useEffect(() => {
    if (timeLeft === 0 && outcome === null && runSummary === null) {
      resolveQuestion('timeout', null);
    }
  }, [timeLeft, outcome, runSummary, resolveQuestion]);

  const fireShot = useCallback(() => {
    if (stateRef.current.outcome !== null || stateRef.current.runSummary !== null) return;
    if (projectilesRef.current.length >= 4) return;

    soundEngine.playDrop();
    recoilRef.current = 1;
    const { h } = sizeRef.current;
    projectilesRef.current.push({
      id: nextProjectileIdRef.current++,
      x: scientistXRef.current + 15,
      y: h - 72,
      vy: -560,
      radius: 7,
    });
  }, []);

  // Keyboard controls: ArrowLeft / ArrowRight to move, Space to shoot, Enter for next
  const handleNextQuestion = useCallback(() => {
    soundEngine.playClick();
    if (lives <= 0 || qIdx + 1 >= questions.length) {
      const { earnedXpDelta, newBestScore } = onCompleteRun(runScore);
      const victory = lives > 0 && runScore >= 6;
      if (victory) soundEngine.playVictory();
      setRunSummary({
        runScore,
        answeredCount: qIdx + 1,
        earnedXpDelta,
        newBestScore,
        victory,
      });
      return;
    }

    const { w, h } = sizeRef.current;
    resolvedRef.current = false;
    setQIdx((i) => i + 1);
    setOutcome(null);
    setTimeLeft(SHOOTER_QUESTION_SECONDS);
    projectilesRef.current = [];
    monstersRef.current = spawnAcidMonsters(w, h);
  }, [lives, qIdx, questions.length, onCompleteRun, runScore]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        keysRef.current.left = true;
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        keysRef.current.right = true;
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (stateRef.current.outcome === null && stateRef.current.runSummary === null) {
          fireShot();
        }
      } else if (e.key === 'Enter' && stateRef.current.outcome !== null && stateRef.current.runSummary === null) {
        e.preventDefault();
        handleNextQuestion();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') keysRef.current.left = false;
      if (e.key === 'ArrowRight') keysRef.current.right = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [fireShot, handleNextQuestion]);

  // ResizeObserver for crisp full-height DPR canvas sizing
  useEffect(() => {
    const wrap = canvasWrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const updateSize = () => {
      const rect = wrap.getBoundingClientRect();
      const w = Math.max(300, Math.round(rect.width));
      const h = Math.max(210, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      sizeRef.current = { w, h };
      scientistXRef.current = Math.min(Math.max(scientistXRef.current, 34), w - 34);

      const minY = 42;
      const maxY = Math.max(minY + 40, h - 118);
      for (let i = 0; i < monstersRef.current.length; i++) {
        const m = monstersRef.current[i];
        m.x = Math.min(Math.max(m.x, m.radius + 14), Math.max(m.radius + 24, w - m.radius - 14));
        m.y = Math.min(Math.max(m.y, minY), maxY);
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [runSummary]);

  // Main 60fps HTML5 Canvas loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;

      const { w, h } = sizeRef.current;
      const dpr = canvas.width / Math.max(1, w);
      const { outcome: curOutcome, runSummary: curSummary, currentQ: q } = stateRef.current;

      // Update scientist movement from arrow keys
      if (curSummary === null) {
        const moveSpeed = 460;
        if (keysRef.current.left) scientistXRef.current -= moveSpeed * dt;
        if (keysRef.current.right) scientistXRef.current += moveSpeed * dt;
        scientistXRef.current = Math.min(Math.max(scientistXRef.current, 34), w - 34);
      }

      if (recoilRef.current > 0) {
        recoilRef.current = Math.max(0, recoilRef.current - dt * 6);
      }

      // Update monsters while question is active
      if (curOutcome === null && curSummary === null) {
        stepAcidMonsters(monstersRef.current, dt, w, h);

        // Update projectiles & check monster collisions
        const nextProjectiles: Projectile[] = [];
        for (let i = 0; i < projectilesRef.current.length; i++) {
          const p = projectilesRef.current[i];
          p.y += p.vy * dt;
          if (p.y < -15) continue;

          const hit = findHitMonster(p, monstersRef.current);
          if (hit) {
            hit.hitFlash = 1;
            const isRight = hit.optionIndex === q.correctIndex;
            spawnBurst(hit.x, hit.y, isRight ? '#34D399' : '#FB7185', 18);
            resolveQuestion(isRight ? 'correct' : 'wrong', hit.optionIndex);
          } else {
            nextProjectiles.push(p);
          }
        }
        projectilesRef.current = nextProjectiles;
      }

      // Update hit burst particles
      const aliveParticles: BurstParticle[] = [];
      for (let i = 0; i < particlesRef.current.length; i++) {
        const pt = particlesRef.current[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life > 0) aliveParticles.push(pt);
      }
      particlesRef.current = aliveParticles;

      // Render arena
      ctx.save();
      ctx.scale(dpr, dpr);

      // Deep lab arena backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#071020');
      bg.addColorStop(0.75, '#0B1B34');
      bg.addColorStop(1, '#102544');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle laboratory blueprint grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < w; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h - 55);
        ctx.stroke();
      }
      for (let gy = 40; gy < h - 55; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Lab bench floor platform
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, h - 32, w, 32);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, h - 32);
      ctx.lineTo(w, h - 32);
      ctx.stroke();

      // Draw 5 colorful bouncing Acid Monsters
      const isResolved = curOutcome !== null;
      for (let i = 0; i < monstersRef.current.length; i++) {
        const m = monstersRef.current[i];
        drawAcidMonster(ctx, m, isResolved, m.optionIndex === q.correctIndex);
      }

      // Draw projectiles
      for (let i = 0; i < projectilesRef.current.length; i++) {
        const p = projectilesRef.current[i];
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
        ctx.fill();

        const pg = ctx.createRadialGradient(p.x - 2, p.y - 2, 1, p.x, p.y, p.radius);
        pg.addColorStop(0, '#FFFFFF');
        pg.addColorStop(0.55, '#22D3EE');
        pg.addColorStop(1, '#0284C7');
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = pg;
        ctx.fill();
      }

      // Draw impact burst particles
      for (let i = 0; i < particlesRef.current.length; i++) {
        const pt = particlesRef.current[i];
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
        ctx.fillStyle = pt.color;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Draw Scientist with white lab coat, goggles & launcher tube at bottom
      drawScientist(ctx, scientistXRef.current, h - 36, recoilRef.current, ts);

      ctx.restore();
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [resolveQuestion, spawnBurst]);

  const moveScientistToClientX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const relX = clientX - rect.left;
    const { w } = sizeRef.current;
    scientistXRef.current = Math.min(Math.max(relX, 34), w - 34);
  };

  const handleRestartMission = () => {
    soundEngine.playClick();
    const { w, h } = sizeRef.current;
    resolvedRef.current = false;
    setQuestions(pickShooterQuestions(SHOOTER_QUESTION_BANK, SHOOTER_MISSION_LENGTH));
    setQIdx(0);
    setLives(SHOOTER_MAX_LIVES);
    setRunScore(0);
    setTimeLeft(SHOOTER_QUESTION_SECONDS);
    setOutcome(null);
    setRunSummary(null);
    projectilesRef.current = [];
    particlesRef.current = [];
    monstersRef.current = spawnAcidMonsters(w, h);
  };

  const previewXp = computeShooterXpDelta(bestScore, runScore);

  return (
    <div
      className={`${
        runSummary ? 'min-h-dvh overflow-y-auto' : 'h-dvh overflow-hidden'
      } w-full bg-[#081222] pt-10 pb-1.5 px-2 sm:px-3 flex flex-col`}
    >
      <div
        className={`${
          runSummary ? 'max-w-4xl mx-auto my-auto' : 'w-full max-w-none flex-1 min-h-0'
        } flex flex-col gap-1.5`}
      >
        {/* Compact Top Arcade Status Bar */}
        <div className="shrink-0 rounded-xl border border-cyan-500/35 bg-[#0D1C34] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
              <Crosshair className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300 leading-none">
                Arcade Laboratorium · 30 Bank Soal
              </div>
              <h2 className="font-display text-sm sm:text-base font-bold text-white leading-tight">
                Tembak Monster Asam (A–E)
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs tabular-nums">
            <div className="flex items-center gap-1" aria-label={`Nyawa tersisa ${lives} dari 3`}>
              <span className="text-slate-400 mr-0.5">Nyawa:</span>
              {[0, 1, 2].map((i) => (
                <Heart
                  key={i}
                  className={`w-3.5 h-3.5 ${
                    i < lives ? 'text-rose-400 fill-rose-400' : 'text-slate-700'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-1">
              <Timer className={`w-3.5 h-3.5 ${timeLeft <= 5 ? 'text-rose-400' : 'text-cyan-300'}`} />
              <span className={`font-bold ${timeLeft <= 5 ? 'text-rose-300' : 'text-white'}`}>
                {timeLeft}d
              </span>
            </div>

            <div className="rounded-lg bg-[#081222] border border-slate-700 px-2 py-0.5">
              <span className="text-slate-400">Skor: </span>
              <span className="text-emerald-300 font-bold">
                {runScore}/{SHOOTER_MISSION_LENGTH}
              </span>
            </div>

            <div className="rounded-lg bg-[#081222] border border-slate-700 px-2 py-0.5 hidden sm:block">
              <span className="text-slate-400">Rekor: </span>
              <span className="text-amber-300 font-bold">
                {Math.max(bestScore, runScore)}/{SHOOTER_MISSION_LENGTH}
              </span>
              <span className="text-slate-500 ml-1 hidden md:inline">
                (+{previewXp.earnedXpDelta} XP · maks {SHOOTER_MAX_XP})
              </span>
            </div>
          </div>
        </div>

        {runSummary ? (
          /* End-of-Mission Summary Card */
          <div className="rounded-2xl border border-slate-700 bg-[#0D1C34] p-6 sm:p-8 text-center space-y-5">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
              <Trophy className="w-7 h-7" />
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                {runSummary.victory ? 'Misi Netralisasi Berhasil!' : 'Misi Tembak Monster Selesai'}
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                Skor Akhir: {runSummary.runScore} / {SHOOTER_MISSION_LENGTH}
              </h3>
              <p className="text-sm text-slate-300 mt-1.5 max-w-xl mx-auto">
                {runSummary.earnedXpDelta > 0
                  ? `Rekor terbaikmu naik ke ${runSummary.newBestScore}/${SHOOTER_MISSION_LENGTH}! Kamu memperoleh +${runSummary.earnedXpDelta} XP baru.`
                  : `Rekor terbaikmu tetap ${runSummary.newBestScore}/${SHOOTER_MISSION_LENGTH}. XP (5 XP per skor, maks 50) hanya bertambah jika rekor terbaikmu meningkat.`}
              </p>
            </div>

            <div className="max-w-lg mx-auto grid grid-cols-3 gap-3 font-mono tabular-nums">
              <div className="rounded-xl bg-[#081222] border border-slate-800 p-3">
                <div className="text-[11px] text-slate-400">Skor Misi</div>
                <div className="text-xl font-bold text-cyan-300 mt-1">
                  {runSummary.runScore}/{SHOOTER_MISSION_LENGTH}
                </div>
              </div>
              <div className="rounded-xl bg-[#081222] border border-slate-800 p-3">
                <div className="text-[11px] text-slate-400">Rekor Terbaik</div>
                <div className="text-xl font-bold text-amber-300 mt-1">
                  {runSummary.newBestScore}/{SHOOTER_MISSION_LENGTH}
                </div>
              </div>
              <div className="rounded-xl bg-[#081222] border border-slate-800 p-3">
                <div className="text-[11px] text-slate-400">XP Tambahan</div>
                <div className="text-xl font-bold text-emerald-400 mt-1">
                  +{runSummary.earnedXpDelta} XP
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleRestartMission}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 px-5 py-2.5 text-sm font-bold text-slate-950 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Main Misi Baru (10 Soal Acak)</span>
              </button>
              <button
                type="button"
                onClick={onBackToMap}
                className="rounded-xl border border-slate-700 hover:bg-slate-800 px-5 py-2.5 text-sm font-semibold text-slate-200 cursor-pointer"
              >
                Kembali ke Peta Misi
              </button>
            </div>
          </div>
        ) : (
          /* Active Question + Full-Focus Canvas Shooter Arena */
          <div className="flex-1 min-h-0 rounded-xl border border-slate-700/80 bg-[#0D1C34] p-2 sm:p-2.5 flex flex-col gap-1.5">
            {/* Compact Question Header & 5 Color-Coded A-E Answer Chips */}
            <div className="shrink-0 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-cyan-300">
                  Soal {qIdx + 1}/{questions.length} · {currentQ.topic}
                </span>
                <div className="w-32 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      timeLeft <= 5 ? 'bg-rose-400' : 'bg-cyan-400'
                    }`}
                    style={{ width: `${(timeLeft / SHOOTER_QUESTION_SECONDS) * 100}%` }}
                  />
                </div>
              </div>

              <h3 className="font-display text-sm sm:text-base font-bold text-white leading-snug">
                {currentQ.prompt}
              </h3>

              {/* Options A-E matching the 5 colored Acid Monsters below */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5">
                {currentQ.options.map((opt, idx) => {
                  const theme = MONSTER_THEMES[idx];
                  const isCorrect = idx === currentQ.correctIndex;
                  const isChosen = outcome?.chosenIndex === idx;

                  let borderStyle = 'border-slate-700 bg-[#081222] text-slate-100';
                  if (outcome !== null) {
                    if (isCorrect) borderStyle = 'border-emerald-400 bg-emerald-500/20 text-emerald-100';
                    else if (isChosen) borderStyle = 'border-rose-400 bg-rose-500/20 text-rose-100';
                    else borderStyle = 'border-slate-800 bg-[#081222]/60 text-slate-500';
                  }

                  return (
                    <div
                      key={theme.letter}
                      className={`rounded-lg border px-2 py-1 text-[11px] flex items-center gap-1.5 ${borderStyle}`}
                    >
                      <span
                        className="shrink-0 w-4 h-4 rounded font-extrabold text-[10px] flex items-center justify-center text-white"
                        style={{ backgroundColor: theme.body }}
                      >
                        {theme.letter}
                      </span>
                      <span className="leading-tight line-clamp-2">{opt}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Interactive HTML5 Canvas Arena expanding to fill screen */}
            <div
              ref={canvasWrapRef}
              className="relative flex-1 min-h-[210px] w-full overflow-hidden rounded-xl border border-slate-700 bg-[#071020] select-none touch-none"
            >
              <canvas
                ref={canvasRef}
                data-testid="acid-shooter-canvas"
                aria-label="Arena game tembak monster asam"
                className="block w-full h-full cursor-crosshair"
                onPointerDown={(e) => {
                  pointerDragRef.current = { active: true, startX: e.clientX, moved: false };
                  moveScientistToClientX(e.clientX);
                }}
                onPointerMove={(e) => {
                  if (e.pointerType === 'mouse' || pointerDragRef.current.active) {
                    if (
                      pointerDragRef.current.active &&
                      Math.abs(e.clientX - pointerDragRef.current.startX) > 10
                    ) {
                      pointerDragRef.current.moved = true;
                    }
                    moveScientistToClientX(e.clientX);
                  }
                }}
                onPointerUp={(e) => {
                  const wasTap = !pointerDragRef.current.moved;
                  pointerDragRef.current.active = false;
                  if (wasTap) {
                    moveScientistToClientX(e.clientX);
                    fireShot();
                  }
                }}
                onPointerCancel={() => {
                  pointerDragRef.current.active = false;
                }}
              />

              {/* Floating Pembahasan Overlay (never pushes canvas off-screen) */}
              {outcome && (
                <div
                  className={`absolute inset-x-2.5 bottom-2.5 z-20 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm shadow-2xl ${
                    outcome.status === 'correct'
                      ? 'bg-emerald-950/95 border-emerald-400/70 text-emerald-100'
                      : 'bg-rose-950/95 border-rose-400/70 text-rose-100'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <span className="font-bold">
                      {outcome.status === 'correct'
                        ? `Tepat! Monster ${ANSWER_LETTERS[currentQ.correctIndex]} dinetralkan (+1 Skor)`
                        : outcome.status === 'timeout'
                          ? `Waktu 15 detik habis! (-1 Nyawa · Jawaban: ${ANSWER_LETTERS[currentQ.correctIndex]})`
                          : `Tembakan meleset ke ${ANSWER_LETTERS[outcome.chosenIndex ?? 0]}! (-1 Nyawa · Benar: ${ANSWER_LETTERS[currentQ.correctIndex]})`}
                    </span>
                  </div>
                  <p className="text-slate-200 leading-relaxed line-clamp-2 sm:line-clamp-none">
                    {currentQ.explanation}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {outcome.status !== 'correct' && (
                      <button
                        type="button"
                        onClick={() =>
                          onAskTutor({
                            topic: currentQ.topic,
                            question: currentQ.prompt,
                            studentAnswer:
                              outcome.chosenIndex !== null
                                ? currentQ.options[outcome.chosenIndex]
                                : 'Waktu habis',
                            correctAnswer: currentQ.options[currentQ.correctIndex],
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 px-3 py-1 text-xs font-semibold text-cyan-200 cursor-pointer"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>Tanya Tutor AI</span>
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid="shooter-next-btn"
                      onClick={handleNextQuestion}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 px-4 py-1.5 text-xs font-bold text-slate-950 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {lives <= 0 || qIdx + 1 >= questions.length
                          ? 'Lihat Hasil Misi'
                          : 'Soal Berikutnya →'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Controls Bar: Move Left/Right + TEMBAK Button */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Geser ilmuwan ke kiri"
                  onPointerDown={() => {
                    keysRef.current.left = true;
                  }}
                  onPointerUp={() => {
                    keysRef.current.left = false;
                  }}
                  onPointerLeave={() => {
                    keysRef.current.left = false;
                  }}
                  className="rounded-lg bg-[#081222] border border-slate-700 hover:border-cyan-400 p-1.5 text-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Geser ilmuwan ke kanan"
                  onPointerDown={() => {
                    keysRef.current.right = true;
                  }}
                  onPointerUp={() => {
                    keysRef.current.right = false;
                  }}
                  onPointerLeave={() => {
                    keysRef.current.right = false;
                  }}
                  className="rounded-lg bg-[#081222] border border-slate-700 hover:border-cyan-400 p-1.5 text-slate-200 cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
                <span className="text-[11px] text-slate-400 hidden sm:inline">
                  Geser jari/mouse atau ← → · Ketuk arena / Spasi untuk menembak
                </span>
              </div>

              <button
                type="button"
                data-testid="shooter-fire-btn"
                disabled={outcome !== null}
                onClick={fireShot}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-45 disabled:cursor-not-allowed px-5 py-1.5 text-xs font-extrabold tracking-wide text-slate-950 shadow-lg cursor-pointer"
              >
                <Crosshair className="w-4 h-4" />
                <span>TEMBAK</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AcidShooterGame;
