import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Flame, Layers, Pause, Play } from 'lucide-react';
import {
  createIonParticles,
  getIonizationSummary,
  getSolutionKineticFactor,
  IonParticle,
  IonSpeciesMode,
  stepIonParticles,
} from '../chemistry/ionizationSim';
import { getPhSpectrumColor } from '../chemistry/phEngine';
import { soundEngine } from '../utils/audio';
import { IonizationThreeView } from './IonizationThreeView';

interface IonizationCanvasProps {
  ph: number;
  mode?: IonSpeciesMode;
  onChangeMode?: (mode: IonSpeciesMode) => void;
  showPresetBar?: boolean;
  compact?: boolean;
  containerLabel?: string;
  defaultView?: '2d' | '3d';
}

const PRESETS: Array<{ id: IonSpeciesMode; label: string }> = [
  { id: 'ph_scale', label: 'Ikuti pH' },
  { id: 'strong_acid', label: 'HCl (Asam Kuat)' },
  { id: 'weak_acid', label: 'CH₃COOH (Lemah)' },
  { id: 'neutral', label: 'H₂O (Netral)' },
  { id: 'weak_base', label: 'NH₃ (Basa Lemah)' },
  { id: 'strong_base', label: 'NaOH (Basa Kuat)' },
];

function drawSphereIon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  lightColor: string,
  midColor: string,
  darkColor: string,
  label: string
) {
  // Drop shadow
  ctx.beginPath();
  ctx.arc(x + 1.5, y + 2.5, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
  ctx.fill();

  // 3D radial shading
  const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.35, r * 0.12, x, y, r);
  grad.addColorStop(0, lightColor);
  grad.addColorStop(0.55, midColor);
  grad.addColorStop(1, darkColor);

  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = 1.2;
  ctx.strokeStyle = lightColor;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${Math.max(8, Math.round(r * 0.78))}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + 0.5);
}

function drawPairedMolecule(
  ctx: CanvasRenderingContext2D,
  p: IonParticle,
  labelA: string,
  labelB: string,
  colorA: string,
  colorB: string
) {
  const angle = Math.sin(p.phase * 0.4) * 0.45;
  const dx = Math.cos(angle) * 8;
  const dy = Math.sin(angle) * 8;

  // Covalent bond link
  ctx.beginPath();
  ctx.moveTo(p.x - dx, p.y - dy);
  ctx.lineTo(p.x + dx, p.y + dy);
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.7)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Atom B (larger partner)
  const rB = 8.5;
  const gB = ctx.createRadialGradient(p.x + dx - 2.5, p.y + dy - 2.5, 1, p.x + dx, p.y + dy, rB);
  gB.addColorStop(0, '#E2E8F0');
  gB.addColorStop(0.6, colorB);
  gB.addColorStop(1, '#1E293B');
  ctx.beginPath();
  ctx.arc(p.x + dx, p.y + dy, rB, 0, Math.PI * 2);
  ctx.fillStyle = gB;
  ctx.fill();

  // Atom A (smaller H/O)
  const rA = 6.5;
  const gA = ctx.createRadialGradient(p.x - dx - 2, p.y - dy - 2, 1, p.x - dx, p.y - dy, rA);
  gA.addColorStop(0, '#FFFFFF');
  gA.addColorStop(0.6, colorA);
  gA.addColorStop(1, '#334155');
  ctx.beginPath();
  ctx.arc(p.x - dx, p.y - dy, rA, 0, Math.PI * 2);
  ctx.fillStyle = gA;
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 7px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelA, p.x - dx, p.y - dy + 0.5);
  ctx.fillText(labelB, p.x + dx, p.y + dy + 0.5);
}

export const IonizationCanvas: React.FC<IonizationCanvasProps> = ({
  ph,
  mode = 'ph_scale',
  onChangeMode,
  showPresetBar = true,
  compact = false,
  containerLabel,
  defaultView,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [warmTemp, setWarmTemp] = useState(false);
  const [viewDimension, setViewDimension] = useState<'2d' | '3d'>(
    defaultView ?? (compact ? '2d' : '3d')
  );

  const summary = useMemo(() => getIonizationSummary(mode, ph), [mode, ph]);
  const effectivePh = useMemo(() => {
    if (mode === 'strong_acid') return 1.0;
    if (mode === 'weak_acid') return 3.2;
    if (mode === 'neutral') return 7.0;
    if (mode === 'weak_base') return 10.8;
    if (mode === 'strong_base') return 13.0;
    return ph;
  }, [mode, ph]);

  const liquidHex = useMemo(() => getPhSpectrumColor(effectivePh), [effectivePh]);
  const kineticFactor = useMemo(() => getSolutionKineticFactor(mode, ph), [mode, ph]);

  // Mutable simulation refs so rAF never triggers React re-renders
  const particlesRef = useRef<IonParticle[]>(createIonParticles(mode, ph, 520, compact ? 150 : 210));
  const sizeRef = useRef<{ w: number; h: number }>({ w: 520, h: compact ? 150 : 210 });
  const simFlagsRef = useRef<{ playing: boolean; temp: number; kinetic: number; tint: string }>({
    playing: isPlaying,
    temp: warmTemp ? 1.6 : 1.0,
    kinetic: kineticFactor,
    tint: liquidHex,
  });

  useEffect(() => {
    simFlagsRef.current.playing = isPlaying;
    simFlagsRef.current.temp = warmTemp ? 1.6 : 1.0;
    simFlagsRef.current.kinetic = kineticFactor;
    simFlagsRef.current.tint = liquidHex;
  }, [isPlaying, warmTemp, kineticFactor, liquidHex]);

  // Rebuild particle population when chemical mode or pH changes
  useEffect(() => {
    const { w, h } = sizeRef.current;
    particlesRef.current = createIonParticles(mode, ph, w, h);
  }, [mode, ph]);

  // Observe container size for sharp DPR rendering (2D mode)
  useEffect(() => {
    if (viewDimension !== '2d') return;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(260, Math.round(rect.width));
      const h = compact ? 150 : 210;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      sizeRef.current = { w, h };

      // Keep existing particles inside updated bounds
      for (const p of particlesRef.current) {
        p.x = Math.min(Math.max(p.x, p.radius + 6), Math.max(p.radius + 7, w - p.radius - 6));
        p.y = Math.min(Math.max(p.y, p.radius + 6), Math.max(p.radius + 7, h - p.radius - 6));
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);
    return () => ro.disconnect();
  }, [compact, viewDimension]);

  // Isolated 60fps 2D canvas simulation loop
  useEffect(() => {
    if (viewDimension !== '2d') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTs = performance.now();

    const renderFrame = (ts: number) => {
      const rawDt = Math.max(0, (ts - lastTs) / 1000);
      lastTs = ts;

      const { w, h } = sizeRef.current;
      const dpr = canvas.width / Math.max(1, w);

      if (simFlagsRef.current.playing && !reducedMotion) {
        stepIonParticles(
          particlesRef.current,
          rawDt,
          w,
          h,
          simFlagsRef.current.temp * simFlagsRef.current.kinetic
        );
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Deep beaker chamber backdrop with subtle solution tint
      ctx.fillStyle = '#060E1B';
      ctx.fillRect(0, 0, w, h);

      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, `${simFlagsRef.current.tint}1F`);
      bgGrad.addColorStop(1, `${simFlagsRef.current.tint}38`);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle liquid surface meniscus wave & glass chamber markings
      ctx.beginPath();
      ctx.moveTo(0, 14);
      for (let x = 0; x <= w; x += 24) {
        const waveY = 14 + Math.sin(x * 0.03 + ts * 0.0022) * 2.5;
        ctx.lineTo(x, waveY);
      }
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Container left graduated scale tick marks
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1;
      for (let y = 34; y < h - 14; y += 22) {
        const tickLen = (y - 34) % 44 === 0 ? 10 : 6;
        ctx.beginPath();
        ctx.moveTo(6, y);
        ctx.lineTo(6 + tickLen, y);
        ctx.stroke();
      }

      // Draw particles
      const list = particlesRef.current;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (p.kind === 'H+') {
          drawSphereIon(ctx, p.x, p.y, p.radius, '#FDA4AF', '#E11D48', '#881337', 'H⁺');
        } else if (p.kind === 'OH-') {
          drawSphereIon(ctx, p.x, p.y, p.radius, '#7DD3FC', '#0284C7', '#0C4A6E', 'OH⁻');
        } else if (p.kind === 'Anion-') {
          drawSphereIon(ctx, p.x, p.y, p.radius, '#FCD34D', '#D97706', '#78350F', 'A⁻');
        } else if (p.kind === 'Cation+') {
          drawSphereIon(ctx, p.x, p.y, p.radius, '#C4B5FD', '#7C3AED', '#4C1D95', 'B⁺');
        } else if (p.kind === 'HA') {
          drawPairedMolecule(ctx, p, 'H', 'A', '#FB7185', '#F59E0B');
        } else if (p.kind === 'BOH') {
          drawPairedMolecule(ctx, p, 'B', 'OH', '#A78BFA', '#38BDF8');
        } else {
          drawPairedMolecule(ctx, p, 'H', 'OH', '#94A3B8', '#0EA5E9');
        }
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [viewDimension]);

  return (
    <div className="rounded-xl bg-[#081222] border border-slate-800 p-4 space-y-3">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-white">{containerLabel ?? summary.modeLabel}</div>
          <div className="font-mono text-[11px] text-emerald-300 mt-0.5">{summary.equation}</div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-lg bg-[#0D1C34] p-0.5 border border-slate-700">
            <button
              type="button"
              data-testid="toggle-3d-view"
              onClick={() => {
                soundEngine.playClick();
                setViewDimension('3d');
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                viewDimension === '3d'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Box className="w-3 h-3" />
              <span>3D</span>
            </button>
            <button
              type="button"
              data-testid="toggle-2d-view"
              onClick={() => {
                soundEngine.playClick();
                setViewDimension('2d');
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                viewDimension === '2d'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Layers className="w-3 h-3" />
              <span>2D</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setWarmTemp((w) => !w);
            }}
            aria-label="Ubah suhu simulasi gerak ion"
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold border cursor-pointer transition-colors ${
              warmTemp
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-[#0D1C34] border-slate-700 text-slate-300 hover:border-slate-500'
            }`}
          >
            <Flame className="w-3 h-3" />
            <span>{warmTemp ? 'Suhu: Hangat' : 'Suhu: 25°C'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setIsPlaying((p) => !p);
            }}
            aria-label={isPlaying ? 'Jeda gerakan ion' : 'Jalankan gerakan ion'}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0D1C34] border border-slate-700 hover:border-cyan-400 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isPlaying ? 'Jeda' : 'Putar'}</span>
          </button>
        </div>
      </div>

      {/* Species Presets */}
      {showPresetBar && onChangeMode && (
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onChangeMode(preset.id);
              }}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                mode === preset.id
                  ? 'bg-cyan-400 border-cyan-300 text-slate-950'
                  : 'bg-[#0D1C34] border-slate-700/80 text-slate-300 hover:border-slate-500'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      {/* Switchable 3D Three.js WebGL View or Isolated 2D Canvas Mount */}
      {viewDimension === '3d' ? (
        <IonizationThreeView
          ph={ph}
          mode={mode}
          isPlaying={isPlaying}
          warmTemp={warmTemp}
          compact={compact}
        />
      ) : (
        <div ref={containerRef} className="w-full overflow-hidden rounded-lg border border-slate-800">
          <canvas
            ref={canvasRef}
            data-testid="ionization-canvas"
            aria-label={`Simulasi kanvas pergerakan ion ${summary.modeLabel}`}
            className="block w-full"
          />
        </div>
      )}

      {/* Legend & Dissociation Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-300">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-rose-300">● H⁺ ({summary.counts.hPlus})</span>
          <span className="text-sky-300">● OH⁻ ({summary.counts.ohMinus})</span>
          <span className="text-amber-300">● Ion Lawan ({summary.counts.counterIons})</span>
          <span className="text-slate-300">● Molekul Utuh ({summary.counts.intactMolecules})</span>
        </div>
        <span className="text-cyan-300 font-semibold">
          Ionisasi {summary.dissociationPercent}% · Gerak {(kineticFactor * (warmTemp ? 1.6 : 1.0)).toFixed(2)}×
        </span>
      </div>
    </div>
  );
};

export default IonizationCanvas;
