export type ReactionKind =
  | 'neutralization'
  | 'acid_splash'
  | 'base_spray'
  | 'reagent_boost'
  | 'ph_spike'
  | 'boss_reaction';

export interface ReactionParticle {
  x: number; // normalized 0..1 of overlay width
  y: number; // normalized 0..1 of overlay height
  vx: number; // normalized units / sec
  vy: number;
  size: number; // px radius
  color: string;
  glowColor: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'bubble' | 'spark' | 'ion' | 'ring';
  ionText?: string;
}

export interface FloatingReactionTag {
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface ReactionSimulationState {
  particles: ReactionParticle[];
  tags: FloatingReactionTag[];
  currentPh: number;
  targetPh: number;
  flashAlpha: number;
  flashColor: string;
  ambientTimer: number;
}

export interface PhDescriptor {
  ph: number;
  label: string;
  zone: 'acid_critical' | 'acid' | 'neutral' | 'base' | 'base_critical';
  accentHex: string;
}

export function createReactionSimulation(): ReactionSimulationState {
  return {
    particles: [],
    tags: [],
    currentPh: 7.0,
    targetPh: 7.0,
    flashAlpha: 0,
    flashColor: '#22d3ee',
    ambientTimer: 0,
  };
}

/**
 * Computes the live arena pH readout (1.0 .. 14.0) from player vitality & recent chemical polarity.
 * Healthy / buffered players stay near neutral pH 7.0; heavy damage spikes toward extreme acid/base.
 */
export function computeCombatPhTarget(
  healthFraction: number,
  recentPolarity: 'acid' | 'base' | 'neutral'
): number {
  const hp = Math.max(0, Math.min(1, healthFraction));
  const deviation = (1 - hp) * 4.6;
  if (hp >= 0.72 && recentPolarity === 'neutral') {
    return 7.0;
  }
  if (recentPolarity === 'base') {
    return Math.min(13.6, Math.round((7.2 + deviation) * 10) / 10);
  }
  if (recentPolarity === 'acid') {
    return Math.max(1.2, Math.round((6.8 - deviation) * 10) / 10);
  }
  // Low HP default tilts toward corrosive acid warning
  return Math.max(1.4, Math.round((7.0 - deviation * 0.9) * 10) / 10);
}

export function describePhLevel(ph: number): PhDescriptor {
  const rounded = Math.round(ph * 10) / 10;
  if (rounded <= 3.2) {
    return {
      ph: rounded,
      label: 'Asam Kritis',
      zone: 'acid_critical',
      accentHex: '#fb7185',
    };
  }
  if (rounded < 6.2) {
    return {
      ph: rounded,
      label: 'Zona Asam',
      zone: 'acid',
      accentHex: '#f97316',
    };
  }
  if (rounded <= 7.8) {
    return {
      ph: rounded,
      label: 'Netral Stabil',
      zone: 'neutral',
      accentHex: '#34d399',
    };
  }
  if (rounded < 10.8) {
    return {
      ph: rounded,
      label: 'Zona Basa',
      zone: 'base',
      accentHex: '#38bdf8',
    };
  }
  return {
    ph: rounded,
    label: 'Basa Kritis',
    zone: 'base_critical',
    accentHex: '#c084fc',
  };
}

export function emitChemicalReaction(
  sim: ReactionSimulationState,
  kind: ReactionKind,
  normX: number,
  normY: number,
  labelOverride?: string,
  rng: () => number = Math.random
): void {
  const cx = Math.max(0.06, Math.min(0.94, normX));
  const cy = Math.max(0.1, Math.min(0.9, normY));

  const maxParticles = 140;
  if (sim.particles.length > maxParticles) {
    sim.particles.splice(0, sim.particles.length - maxParticles);
  }

  if (kind === 'neutralization') {
    sim.targetPh = 7.0;
    sim.flashColor = '#34d399';
    sim.flashAlpha = 0.22;

    // Expanding reaction ring
    sim.particles.push({
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      size: 14,
      color: '#6ee7b7',
      glowColor: '#10b981',
      alpha: 0.95,
      life: 0.55,
      maxLife: 0.55,
      kind: 'ring',
    });

    for (let i = 0; i < 20; i++) {
      const ang = (Math.PI * 2 * i) / 20 + rng() * 0.25;
      const spd = 0.14 + rng() * 0.28;
      const isAcidIon = i % 3 === 0;
      const isBaseIon = i % 3 === 1;
      sim.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.06,
        size: isAcidIon || isBaseIon ? 5.2 : 6.5,
        color: isAcidIon ? '#fb7185' : isBaseIon ? '#38bdf8' : '#34d399',
        glowColor: isAcidIon ? '#f43f5e' : isBaseIon ? '#0ea5e9' : '#10b981',
        alpha: 1,
        life: 0.75 + rng() * 0.35,
        maxLife: 1.0,
        kind: isAcidIon || isBaseIon ? 'ion' : 'bubble',
        ionText: isAcidIon ? 'H⁺' : isBaseIon ? 'OH⁻' : 'H₂O',
      });
    }

    sim.tags.push({
      x: cx,
      y: cy - 0.04,
      vy: -0.09,
      text: labelOverride ?? 'H⁺ + OH⁻ → H₂O',
      subtext: 'pH 7,0 Netral',
      color: '#6ee7b7',
      life: 1.25,
      maxLife: 1.25,
    });
    return;
  }

  if (kind === 'acid_splash' || kind === 'base_spray') {
    const isBase = kind === 'base_spray';
    sim.targetPh = isBase ? Math.min(12.2, sim.targetPh + 0.6) : Math.max(2.2, sim.targetPh - 0.6);
    const primary = isBase ? '#38bdf8' : '#fb923c';
    const glow = isBase ? '#0284c7' : '#f43f5e';
    const formula = isBase ? 'OH⁻' : 'H⁺';

    sim.particles.push({
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      size: 10,
      color: primary,
      glowColor: glow,
      alpha: 0.85,
      life: 0.4,
      maxLife: 0.4,
      kind: 'ring',
    });

    for (let i = 0; i < 12; i++) {
      const ang = (Math.PI * 2 * i) / 12 + rng() * 0.35;
      const spd = 0.1 + rng() * 0.24;
      sim.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.05,
        size: 3.8 + rng() * 3.2,
        color: i % 4 === 0 ? '#fef08a' : primary,
        glowColor: glow,
        alpha: 0.95,
        life: 0.55 + rng() * 0.3,
        maxLife: 0.8,
        kind: i % 3 === 0 ? 'ion' : 'bubble',
        ionText: i % 3 === 0 ? formula : undefined,
      });
    }

    if (labelOverride) {
      sim.tags.push({
        x: cx,
        y: cy - 0.03,
        vy: -0.08,
        text: labelOverride,
        color: primary,
        life: 0.95,
        maxLife: 0.95,
      });
    }
    return;
  }

  if (kind === 'reagent_boost') {
    sim.targetPh = 7.0;
    sim.flashColor = '#fbbf24';
    sim.flashAlpha = 0.14;
    for (let i = 0; i < 14; i++) {
      const ang = -Math.PI * 0.15 - rng() * Math.PI * 0.7;
      const spd = 0.12 + rng() * 0.22;
      sim.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 4 + rng() * 3.5,
        color: i % 2 === 0 ? '#fde047' : '#22d3ee',
        glowColor: '#f59e0b',
        alpha: 1,
        life: 0.7 + rng() * 0.3,
        maxLife: 0.95,
        kind: 'spark',
      });
    }
    sim.tags.push({
      x: cx,
      y: cy - 0.04,
      vy: -0.085,
      text: labelOverride ?? 'Reagen +Buffer!',
      color: '#fde047',
      life: 1.05,
      maxLife: 1.05,
    });
    return;
  }

  if (kind === 'boss_reaction') {
    for (let i = 0; i < 10; i++) {
      const ang = rng() * Math.PI * 2;
      const spd = 0.12 + rng() * 0.25;
      sim.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 4.5 + rng() * 3,
        color: i % 2 === 0 ? '#f472b6' : '#a855f7',
        glowColor: '#e879f9',
        alpha: 0.95,
        life: 0.5 + rng() * 0.25,
        maxLife: 0.75,
        kind: 'spark',
      });
    }
    if (labelOverride) {
      sim.tags.push({
        x: cx,
        y: cy - 0.03,
        vy: -0.08,
        text: labelOverride,
        color: '#f9a8d4',
        life: 0.9,
        maxLife: 0.9,
      });
    }
    return;
  }

  // 'ph_spike': corrosive damage / wrong answer flash
  sim.targetPh = Math.max(1.4, sim.targetPh - 1.8);
  sim.flashColor = '#f43f5e';
  sim.flashAlpha = 0.26;

  sim.particles.push({
    x: cx,
    y: cy,
    vx: 0,
    vy: 0,
    size: 16,
    color: '#fb7185',
    glowColor: '#e11d48',
    alpha: 0.95,
    life: 0.5,
    maxLife: 0.5,
    kind: 'ring',
  });

  for (let i = 0; i < 14; i++) {
    const ang = (Math.PI * 2 * i) / 14 + rng() * 0.3;
    const spd = 0.14 + rng() * 0.24;
    sim.particles.push({
      x: cx,
      y: cy,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      size: 4.5 + rng() * 2.5,
      color: i % 2 === 0 ? '#fb7185' : '#fbbf24',
      glowColor: '#e11d48',
      alpha: 1,
      life: 0.65 + rng() * 0.25,
      maxLife: 0.9,
      kind: i % 3 === 0 ? 'ion' : 'spark',
      ionText: i % 3 === 0 ? 'pH↓' : undefined,
    });
  }

  sim.tags.push({
    x: cx,
    y: cy - 0.04,
    vy: -0.075,
    text: labelOverride ?? 'Lonjakan pH Korosif!',
    color: '#fda4af',
    life: 1.15,
    maxLife: 1.15,
  });
}

export function stepReactionSimulation(
  sim: ReactionSimulationState,
  dt: number,
  targetPhLevel: number,
  lowHp: boolean,
  rng: () => number = Math.random
): void {
  const clampedDt = Math.min(0.05, Math.max(0, dt));

  // Smoothly drift pH readout toward target
  sim.targetPh += (targetPhLevel - sim.targetPh) * Math.min(1, clampedDt * 2.5);
  sim.currentPh += (sim.targetPh - sim.currentPh) * Math.min(1, clampedDt * 5.0);

  if (sim.flashAlpha > 0) {
    sim.flashAlpha = Math.max(0, sim.flashAlpha - clampedDt * 0.95);
  }

  // Ambient rising chemical titration micro-bubbles across the arena edges
  sim.ambientTimer += clampedDt;
  const spawnInterval = lowHp ? 0.11 : 0.22;
  if (sim.ambientTimer >= spawnInterval && sim.particles.length < 130) {
    sim.ambientTimer = 0;
    const desc = describePhLevel(sim.currentPh);
    sim.particles.push({
      x: 0.04 + rng() * 0.92,
      y: 0.96,
      vx: (rng() - 0.5) * 0.03,
      vy: -(lowHp ? 0.16 : 0.09) - rng() * 0.08,
      size: 2.5 + rng() * 3.5,
      color: desc.accentHex,
      glowColor: desc.accentHex,
      alpha: lowHp ? 0.72 : 0.45,
      life: 1.8 + rng() * 0.9,
      maxLife: 2.6,
      kind: 'bubble',
    });
  }

  // Step particles
  const aliveParticles: ReactionParticle[] = [];
  for (let i = 0; i < sim.particles.length; i++) {
    const p = sim.particles[i];
    p.life -= clampedDt;
    if (p.life <= 0) continue;

    p.x += p.vx * clampedDt;
    p.y += p.vy * clampedDt;
    if (p.kind === 'spark') {
      p.vy += 0.22 * clampedDt;
    } else if (p.kind === 'bubble') {
      p.vx *= 0.98;
      p.vy -= 0.04 * clampedDt;
    } else if (p.kind === 'ring') {
      p.size += clampedDt * 135;
    }
    p.alpha = Math.max(0, p.life / p.maxLife);
    aliveParticles.push(p);
  }
  sim.particles = aliveParticles;

  // Step floating chemistry tags
  const aliveTags: FloatingReactionTag[] = [];
  for (let i = 0; i < sim.tags.length; i++) {
    const t = sim.tags[i];
    t.life -= clampedDt;
    if (t.life <= 0) continue;
    t.y += t.vy * clampedDt;
    aliveTags.push(t);
  }
  sim.tags = aliveTags.slice(-8);
}
