import { getIonizationSummary, getSolutionKineticFactor, IonKind, IonSpeciesMode } from './ionizationSim';

export interface IonParticle3D {
  id: number;
  kind: IonKind | 'SolventH2O';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  radius: number;
  phase: number;
}

export const CHAMBER_RADIUS = 2.35;
export const CHAMBER_MIN_Y = -1.45;
export const CHAMBER_MAX_Y = 1.45;

function pseudoRand(seed: number): number {
  const x = Math.sin(seed * 19.913 + 41.731) * 43758.5453;
  return x - Math.floor(x);
}

export function createIonParticles3D(mode: IonSpeciesMode, ph: number): IonParticle3D[] {
  const summary = getIonizationSummary(mode, ph);
  const particles: IonParticle3D[] = [];
  let nextId = 1;

  const spawn = (kind: IonParticle3D['kind'], count: number, radius: number, speedScale: number) => {
    for (let i = 0; i < count; i++) {
      const s = nextId * 23 + i * 37;
      const radial = Math.sqrt(pseudoRand(s + 1)) * (CHAMBER_RADIUS - radius - 0.18);
      const theta = pseudoRand(s + 2) * Math.PI * 2;
      const y =
        CHAMBER_MIN_Y +
        radius +
        0.1 +
        pseudoRand(s + 3) * (CHAMBER_MAX_Y - CHAMBER_MIN_Y - radius * 2 - 0.2);

      const dirTheta = pseudoRand(s + 4) * Math.PI * 2;
      const dirPhi = (pseudoRand(s + 5) - 0.5) * Math.PI * 0.6;
      const spd = (0.75 + pseudoRand(s + 6) * 0.85) * speedScale;

      particles.push({
        id: nextId++,
        kind,
        x: Math.cos(theta) * radial,
        y,
        z: Math.sin(theta) * radial,
        vx: Math.cos(dirTheta) * Math.cos(dirPhi) * spd,
        vy: Math.sin(dirPhi) * spd,
        vz: Math.sin(dirTheta) * Math.cos(dirPhi) * spd,
        rx: pseudoRand(s + 7) * Math.PI * 2,
        ry: pseudoRand(s + 8) * Math.PI * 2,
        rz: pseudoRand(s + 9) * Math.PI * 2,
        vrx: (pseudoRand(s + 10) - 0.5) * 1.8,
        vry: (pseudoRand(s + 11) - 0.5) * 1.8,
        radius,
        phase: pseudoRand(s + 12) * Math.PI * 2,
      });
    }
  };

  spawn('H+', summary.counts.hPlus, 0.22, 1.35);
  spawn('OH-', summary.counts.ohMinus, 0.26, 1.15);

  const counterKind: IonKind =
    mode === 'strong_base' || mode === 'weak_base' || (mode === 'ph_scale' && ph > 7.5)
      ? 'Cation+'
      : 'Anion-';
  spawn(counterKind, summary.counts.counterIons, 0.28, 0.85);

  const intactKind: IonKind =
    mode === 'weak_acid' ? 'HA' : mode === 'weak_base' ? 'BOH' : 'H2O';
  spawn(intactKind, summary.counts.intactMolecules, 0.30, 0.65);

  // Ambient surrounding water solvent molecules (kept compact for smooth rendering)
  spawn('SolventH2O', 14, 0.18, 0.48);

  return particles;
}

export function stepIonParticles3D(
  particles: IonParticle3D[],
  dt: number,
  mode: IonSpeciesMode,
  ph: number,
  temperatureFactor = 1.0
): void {
  const kinetic = getSolutionKineticFactor(mode, ph);
  const clampedDt = Math.min(dt, 0.05) * kinetic * temperatureFactor;

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    p.phase += clampedDt * 2.1;
    p.rx += p.vrx * clampedDt;
    p.ry += p.vry * clampedDt;

    // Gentle thermal drift
    p.vx += Math.cos(p.phase * 1.5) * 0.22 * clampedDt;
    p.vy += Math.sin(p.phase * 1.2) * 0.22 * clampedDt;
    p.vz += Math.sin(p.phase * 1.8) * 0.22 * clampedDt;

    // Clamp max velocity
    const maxV = p.kind === 'H+' ? 2.4 : p.kind === 'SolventH2O' ? 1.1 : 1.85;
    const vSq = p.vx * p.vx + p.vy * p.vy + p.vz * p.vz;
    if (vSq > maxV * maxV) {
      const inv = maxV / Math.sqrt(vSq);
      p.vx *= inv;
      p.vy *= inv;
      p.vz *= inv;
    }

    p.x += p.vx * clampedDt;
    p.y += p.vy * clampedDt;
    p.z += p.vz * clampedDt;

    // Cylindrical glass wall boundary bounce
    const maxR = CHAMBER_RADIUS - p.radius - 0.12;
    const rSq = p.x * p.x + p.z * p.z;
    if (rSq > maxR * maxR) {
      const r = Math.sqrt(rSq);
      const nx = p.x / r;
      const nz = p.z / r;
      p.x = nx * maxR;
      p.z = nz * maxR;
      const dot = p.vx * nx + p.vz * nz;
      if (dot > 0) {
        p.vx -= 2 * dot * nx;
        p.vz -= 2 * dot * nz;
      }
    }

    // Floor & aqueous meniscus surface bounce
    const minY = CHAMBER_MIN_Y + p.radius + 0.08;
    const maxY = CHAMBER_MAX_Y - p.radius - 0.08;
    if (p.y < minY) {
      p.y = minY;
      p.vy = Math.abs(p.vy);
    } else if (p.y > maxY) {
      p.y = maxY;
      p.vy = -Math.abs(p.vy);
    }
  }
}
