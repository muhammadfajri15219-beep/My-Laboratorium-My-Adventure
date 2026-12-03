export type IonSpeciesMode = 'ph_scale' | 'strong_acid' | 'weak_acid' | 'neutral' | 'weak_base' | 'strong_base';

export type IonKind = 'H+' | 'OH-' | 'Anion-' | 'Cation+' | 'HA' | 'BOH' | 'H2O';

export interface IonParticle {
  id: number;
  kind: IonKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
}

export interface IonizationSummary {
  modeLabel: string;
  dissociationPercent: number;
  equation: string;
  counts: {
    hPlus: number;
    ohMinus: number;
    counterIons: number;
    intactMolecules: number;
  };
}

function pseudoRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function getSolutionKineticFactor(mode: IonSpeciesMode, ph: number): number {
  let effectivePh = Math.max(0, Math.min(14, ph));
  if (mode === 'strong_acid') effectivePh = 1.0;
  else if (mode === 'weak_acid') effectivePh = 3.2;
  else if (mode === 'neutral') effectivePh = 7.0;
  else if (mode === 'weak_base') effectivePh = 10.8;
  else if (mode === 'strong_base') effectivePh = 13.0;

  const extremity = Math.abs(effectivePh - 7) / 7; // 0 at neutral, 1 at pH 0 or 14
  return Math.round((0.65 + extremity * 1.05) * 100) / 100;
}

export function getIonizationSummary(mode: IonSpeciesMode, ph: number): IonizationSummary {
  if (mode === 'strong_acid') {
    return {
      modeLabel: 'Asam Kuat (HCl) · Terionisasi Sempurna',
      dissociationPercent: 100,
      equation: 'HCl(aq) → H⁺(aq) + Cl⁻(aq)',
      counts: { hPlus: 14, ohMinus: 1, counterIons: 14, intactMolecules: 0 },
    };
  }
  if (mode === 'weak_acid') {
    return {
      modeLabel: 'Asam Lemah (CH₃COOH) · Terionisasi Sebagian',
      dissociationPercent: 15,
      equation: 'CH₃COOH(aq) ⇌ H⁺(aq) + CH₃COO⁻(aq)',
      counts: { hPlus: 3, ohMinus: 1, counterIons: 3, intactMolecules: 14 },
    };
  }
  if (mode === 'neutral') {
    return {
      modeLabel: 'Air Murni (H₂O) · Kesetimbangan Netral',
      dissociationPercent: 1,
      equation: '2H₂O(l) ⇌ H₃O⁺(aq) + OH⁻(aq)',
      counts: { hPlus: 2, ohMinus: 2, counterIons: 0, intactMolecules: 16 },
    };
  }
  if (mode === 'weak_base') {
    return {
      modeLabel: 'Basa Lemah (NH₃) · Terionisasi Sebagian',
      dissociationPercent: 18,
      equation: 'NH₃(aq) + H₂O(l) ⇌ NH₄⁺(aq) + OH⁻(aq)',
      counts: { hPlus: 1, ohMinus: 4, counterIons: 4, intactMolecules: 13 },
    };
  }
  if (mode === 'strong_base') {
    return {
      modeLabel: 'Basa Kuat (NaOH) · Terionisasi Sempurna',
      dissociationPercent: 100,
      equation: 'NaOH(aq) → Na⁺(aq) + OH⁻(aq)',
      counts: { hPlus: 1, ohMinus: 14, counterIons: 14, intactMolecules: 0 },
    };
  }

  // ph_scale mode driven continuously by pH 0..14
  const clamped = Math.max(0, Math.min(14, ph));
  const hPlus = Math.max(1, Math.round(15 - clamped));
  const ohMinus = Math.max(1, Math.round(1 + clamped));
  const intact = clamped > 4 && clamped < 10 ? 8 : 3;
  const dissoc = clamped <= 2 || clamped >= 12 ? 100 : clamped >= 6 && clamped <= 8 ? 10 : 35;

  return {
    modeLabel:
      clamped < 6.5
        ? `Dominan Ion H⁺ (pH ${clamped.toFixed(1)})`
        : clamped > 7.5
          ? `Dominan Ion OH⁻ (pH ${clamped.toFixed(1)})`
          : `Setimbang H⁺ = OH⁻ (pH ${clamped.toFixed(1)})`,
    dissociationPercent: dissoc,
    equation:
      clamped < 6.5
        ? 'HA(aq) → H⁺(aq) + A⁻(aq)'
        : clamped > 7.5
          ? 'BOH(aq) → B⁺(aq) + OH⁻(aq)'
          : 'H₂O(l) ⇌ H⁺(aq) + OH⁻(aq)',
    counts: {
      hPlus,
      ohMinus,
      counterIons: Math.max(hPlus, ohMinus) - 1,
      intactMolecules: intact,
    },
  };
}

export function createIonParticles(
  mode: IonSpeciesMode,
  ph: number,
  width = 480,
  height = 200
): IonParticle[] {
  const summary = getIonizationSummary(mode, ph);
  const particles: IonParticle[] = [];
  let nextId = 1;

  const spawn = (kind: IonKind, count: number, radius: number, speedScale: number) => {
    for (let i = 0; i < count; i++) {
      const s = nextId * 17 + i * 31;
      const angle = pseudoRand(s) * Math.PI * 2;
      const speed = (28 + pseudoRand(s + 3) * 34) * speedScale;
      particles.push({
        id: nextId++,
        kind,
        x: radius + 8 + pseudoRand(s + 1) * Math.max(20, width - radius * 2 - 16),
        y: radius + 8 + pseudoRand(s + 2) * Math.max(20, height - radius * 2 - 16),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius,
        phase: pseudoRand(s + 4) * Math.PI * 2,
      });
    }
  };

  spawn('H+', summary.counts.hPlus, 10, 1.35);
  spawn('OH-', summary.counts.ohMinus, 12, 1.15);

  const counterKind: IonKind =
    mode === 'strong_base' || mode === 'weak_base' || (mode === 'ph_scale' && ph > 7.5)
      ? 'Cation+'
      : 'Anion-';
  spawn(counterKind, summary.counts.counterIons, 13, 0.85);

  const intactKind: IonKind =
    mode === 'weak_acid'
      ? 'HA'
      : mode === 'weak_base'
        ? 'BOH'
        : 'H2O';
  spawn(intactKind, summary.counts.intactMolecules, 14, 0.65);

  return particles;
}

export function stepIonParticles(
  particles: IonParticle[],
  dt: number,
  width: number,
  height: number,
  temperatureFactor = 1.0
): void {
  const clampedDt = Math.min(dt, 0.05) * temperatureFactor;

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    p.phase += clampedDt * 2.4;

    // Gentle thermal wobble without GC allocations
    p.vx += Math.cos(p.phase * 1.7) * 6 * clampedDt;
    p.vy += Math.sin(p.phase * 1.3) * 6 * clampedDt;

    // Speed clamp for smooth visual motion
    const speedSq = p.vx * p.vx + p.vy * p.vy;
    const maxSpeed = p.kind === 'H+' ? 95 : 72;
    if (speedSq > maxSpeed * maxSpeed) {
      const inv = maxSpeed / Math.sqrt(speedSq);
      p.vx *= inv;
      p.vy *= inv;
    }

    p.x += p.vx * clampedDt;
    p.y += p.vy * clampedDt;

    const minX = p.radius + 6;
    const maxX = Math.max(minX + 1, width - p.radius - 6);
    const minY = p.radius + 6;
    const maxY = Math.max(minY + 1, height - p.radius - 6);

    if (p.x < minX) {
      p.x = minX;
      p.vx = Math.abs(p.vx);
    } else if (p.x > maxX) {
      p.x = maxX;
      p.vx = -Math.abs(p.vx);
    }

    if (p.y < minY) {
      p.y = minY;
      p.vy = Math.abs(p.vy);
    } else if (p.y > maxY) {
      p.y = maxY;
      p.vy = -Math.abs(p.vy);
    }
  }
}
