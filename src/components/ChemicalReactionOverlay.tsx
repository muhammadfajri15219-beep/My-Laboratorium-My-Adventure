import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import {
  computeCombatPhTarget,
  createReactionSimulation,
  describePhLevel,
  emitChemicalReaction,
  ReactionKind,
  ReactionSimulationState,
  stepReactionSimulation,
} from '../chemistry/reactionParticles';

export interface ReactionOverlayHandle {
  trigger: (kind: ReactionKind, normX: number, normY: number, label?: string) => void;
}

interface ChemicalReactionOverlayProps {
  healthFraction: number;
  lowHp: boolean;
  polarity?: 'acid' | 'base' | 'neutral';
  paused?: boolean;
}

export const ChemicalReactionOverlay = forwardRef<ReactionOverlayHandle, ChemicalReactionOverlayProps>(
  ({ healthFraction, lowHp, polarity = 'neutral', paused = false }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const simRef = useRef<ReactionSimulationState>(createReactionSimulation());
    const propsRef = useRef({ healthFraction, lowHp, polarity, paused });
    const pillRef = useRef<HTMLDivElement | null>(null);
    const pillDotRef = useRef<HTMLSpanElement | null>(null);
    const pillTextRef = useRef<HTMLSpanElement | null>(null);

    useEffect(() => {
      propsRef.current = { healthFraction, lowHp, polarity, paused };
    }, [healthFraction, lowHp, polarity, paused]);

    useImperativeHandle(
      ref,
      () => ({
        trigger: (kind, normX, normY, label) => {
          emitChemicalReaction(simRef.current, kind, normX, normY, label);
        },
      }),
      []
    );

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const resize = () => {
        const parent = canvas.parentElement;
        if (!parent) return;
        const rect = parent.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(200, Math.round(rect.width));
        const h = Math.max(160, Math.round(rect.height));
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      };

      resize();
      const ro = new ResizeObserver(resize);
      if (canvas.parentElement) ro.observe(canvas.parentElement);

      let rafId = 0;
      let lastTs = performance.now();
      let hudTick = 0;

      const tick = (ts: number) => {
        const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
        lastTs = ts;

        const { healthFraction: hpFrac, lowHp: isLow, polarity: pol, paused: isPaused } = propsRef.current;
        const sim = simRef.current;
        const targetPh = computeCombatPhTarget(hpFrac, pol);

        if (!isPaused) {
          stepReactionSimulation(sim, rawDt, targetPh, isLow);
        }

        const cw = canvas.width;
        const ch = canvas.height;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = cw / dpr;
        const h = ch / dpr;

        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, w, h);

        // Subtle peripheral pH reaction / low-HP danger glow vignette
        if (isLow || sim.flashAlpha > 0.01) {
          const pulse = isLow ? 0.14 + Math.sin(ts * 0.009) * 0.08 : 0;
          const borderAlpha = Math.min(0.4, Math.max(pulse, sim.flashAlpha));
          const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(
            1,
            isLow ? `rgba(244, 63, 94, ${borderAlpha})` : sim.flashColor === '#34d399'
              ? `rgba(16, 185, 129, ${borderAlpha * 0.85})`
              : `rgba(244, 63, 94, ${borderAlpha})`
          );
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
        }

        // Render particles
        for (let i = 0; i < sim.particles.length; i++) {
          const p = sim.particles[i];
          const px = p.x * w;
          const py = p.y * h;
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));

          if (p.kind === 'ring') {
            ctx.beginPath();
            ctx.arc(px, py, p.size, 0, Math.PI * 2);
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 2.4;
            ctx.stroke();
          } else if (p.kind === 'ion' && p.ionText) {
            ctx.beginPath();
            ctx.arc(px, py, p.size + 4.5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(8, 18, 34, 0.78)';
            ctx.fill();
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 1.4;
            ctx.stroke();

            ctx.fillStyle = p.color;
            ctx.font = '800 10px "Plus Jakarta Sans", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(p.ionText, px, py + 0.5);
          } else {
            ctx.beginPath();
            ctx.arc(px, py, p.size, 0, Math.PI * 2);
            ctx.fillStyle = p.color;
            ctx.fill();

            if (p.kind === 'bubble') {
              ctx.beginPath();
              ctx.arc(px - p.size * 0.3, py - p.size * 0.3, Math.max(1, p.size * 0.3), 0, Math.PI * 2);
              ctx.fillStyle = 'rgba(255,255,255,0.65)';
              ctx.fill();
            }
          }
          ctx.restore();
        }

        // Render floating chemistry equation tags
        for (let i = 0; i < sim.tags.length; i++) {
          const t = sim.tags[i];
          const tx = t.x * w;
          const ty = t.y * h;
          const alpha = Math.min(1, (t.life / t.maxLife) * 1.4);
          ctx.save();
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.font = '800 12px "Plus Jakarta Sans", system-ui, sans-serif';
          const tw = ctx.measureText(t.text).width + 18;
          ctx.fillStyle = 'rgba(8, 18, 34, 0.88)';
          ctx.strokeStyle = t.color;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(tx - tw / 2, ty - 12, tw, 24, 7);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = t.color;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(t.text, tx, ty + 0.5);
          ctx.restore();
        }

        ctx.restore();

        // Update live pH readout DOM node smoothly at ~6Hz without causing React reconciliation
        hudTick += rawDt;
        if (hudTick >= 0.16 && pillTextRef.current && pillDotRef.current && pillRef.current) {
          hudTick = 0;
          const desc = describePhLevel(sim.currentPh);
          pillTextRef.current.textContent = `pH ${desc.ph.toFixed(1).replace('.', ',')} · ${desc.label}`;
          pillDotRef.current.style.backgroundColor = desc.accentHex;
          pillRef.current.style.borderColor = isLow ? 'rgba(251, 113, 133, 0.7)' : 'rgba(56, 189, 248, 0.35)';
        }

        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
      return () => {
        window.cancelAnimationFrame(rafId);
        ro.disconnect();
      };
    }, []);

    return (
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        <canvas ref={canvasRef} className="block w-full h-full" aria-hidden="true" />
        <div
          ref={pillRef}
          data-testid="arena-ph-indicator"
          className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-mono font-bold text-slate-100 shadow-lg"
          style={{
            backgroundColor: 'rgba(8, 18, 34, 0.86)',
            borderColor: 'rgba(56, 189, 248, 0.35)',
          }}
        >
          <span
            ref={pillDotRef}
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: '#34d399' }}
          />
          <span ref={pillTextRef}>pH 7,0 · Netral Stabil</span>
        </div>
      </div>
    );
  }
);

ChemicalReactionOverlay.displayName = 'ChemicalReactionOverlay';
