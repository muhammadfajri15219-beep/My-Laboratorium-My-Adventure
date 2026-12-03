import { SectorId } from './lastWarData';

export type AmbientMode =
  | 'title'
  | 'map'
  | 'field_lab'
  | 'shooter'
  | 'lastwar'
  | 'contra'
  | 'paused';

export interface AmbientScene {
  mode: AmbientMode;
  sectorId?: SectorId;
  lowHp?: boolean;
}

export type AmbientMood =
  | 'calm'
  | 'analytical'
  | 'exploratory'
  | 'upbeat'
  | 'intense'
  | 'critical';

export interface AmbientProfile {
  id: string;
  label: string;
  mood: AmbientMood;
  tempoBpm: number;
  stepSubdivision: 2 | 4;
  padGain: number;
  bassGain: number;
  leadGain: number;
  harmonyGain: number;
  filterCutoffHz: number;
  padWave: OscillatorType;
  bassWave: OscillatorType;
  leadWave: OscillatorType;
  padFreqs: number[];
  bassPattern: (number | null)[];
  leadPattern: (number | null)[];
  harmonyPattern: (number | null)[];
  heartbeatPulse?: boolean;
}

// Joyful, uplifting Major & Mixolydian sector scales so learning chemistry feels bright and engaging
const SECTOR_HARMONICS: Record<
  SectorId,
  {
    name: string;
    bassRoot: number;
    padChord: number[];
    scale: number[];
    urgentRoot: number;
    urgentScale: number[];
  }
> = {
  1: {
    name: 'Kota Chemist · Jembatan Cerah (C Major)',
    bassRoot: 130.81, // C3
    padChord: [261.63, 329.63, 392.0, 493.88], // Cmaj7
    scale: [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5], // C major pentatonic + oct
    urgentRoot: 110.0, // A2
    urgentScale: [440.0, 466.16, 554.37, 659.25, 739.99, 880.0],
  },
  2: {
    name: 'Koridor Prisma (G Major)',
    bassRoot: 98.0, // G2
    padChord: [196.0, 246.94, 293.66, 369.99], // Gmaj7
    scale: [392.0, 440.0, 493.88, 587.33, 659.25, 783.99],
    urgentRoot: 82.41, // E2
    urgentScale: [329.63, 349.23, 440.0, 493.88, 523.25, 659.25],
  },
  3: {
    name: 'Kondensor Kriogenik (D Major)',
    bassRoot: 146.83, // D3
    padChord: [293.66, 369.99, 440.0, 523.25], // D9 bright
    scale: [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66],
    urgentRoot: 123.47, // B2
    urgentScale: [493.88, 523.25, 622.25, 739.99, 783.99, 987.77],
  },
  4: {
    name: 'Kilang Titrasi (F Major)',
    bassRoot: 87.31, // F2
    padChord: [174.61, 220.0, 261.63, 329.63], // Fmaj7
    scale: [349.23, 392.0, 440.0, 523.25, 587.33, 698.46],
    urgentRoot: 73.42, // D2
    urgentScale: [293.66, 311.13, 392.0, 440.0, 466.16, 587.33],
  },
  5: {
    name: 'Inti Reaktor Kota Chemist (A Mixolydian)',
    bassRoot: 110.0, // A2
    padChord: [220.0, 277.18, 329.63, 392.0], // A7 bright heroic
    scale: [440.0, 493.88, 554.37, 659.25, 739.99, 880.0],
    urgentRoot: 92.5, // F#2
    urgentScale: [369.99, 392.0, 466.16, 554.37, 587.33, 739.99],
  },
};

export function getAmbientSceneKey(scene: AmbientScene): string {
  const lowFlag = scene.lowHp ? 'low' : 'ok';
  return `${scene.mode}:${scene.sectorId ?? ''}:${lowFlag}`;
}

export function getAmbientProfile(scene: AmbientScene): AmbientProfile {
  const sectorId: SectorId = scene.sectorId ?? 1;
  const harmonic = SECTOR_HARMONICS[sectorId];
  const isCombatMode =
    scene.mode === 'lastwar' || scene.mode === 'contra' || scene.mode === 'shooter';

  if (scene.mode === 'paused') {
    return {
      id: 'paused_duck',
      label: 'Jeda Permainan',
      mood: 'calm',
      tempoBpm: 60,
      stepSubdivision: 2,
      padGain: 0.008,
      bassGain: 0,
      leadGain: 0,
      harmonyGain: 0,
      filterCutoffHz: 340,
      padWave: 'sine',
      bassWave: 'sine',
      leadWave: 'sine',
      padFreqs: [261.63, 329.63],
      bassPattern: Array(16).fill(null),
      leadPattern: Array(16).fill(null),
      harmonyPattern: Array(16).fill(null),
    };
  }

  // Distinct urgent Low-HP critical track whenever player vitality is dangerously low during combat
  if (scene.lowHp && isCombatMode) {
    const ur = harmonic.urgentRoot;
    const us = harmonic.urgentScale;
    return {
      id: `${scene.mode}_low_hp_sector_${sectorId}`,
      label: `Peringatan HP Rendah! · Sektor ${sectorId}`,
      mood: 'critical',
      tempoBpm: 156 + (sectorId - 1) * 3,
      stepSubdivision: 4,
      padGain: 0.02,
      bassGain: 0.048,
      leadGain: 0.032,
      harmonyGain: 0.018,
      filterCutoffHz: 2800,
      padWave: 'sawtooth',
      bassWave: 'triangle',
      leadWave: 'square',
      padFreqs: [ur * 2, ur * 2.378, ur * 2.828], // tense diminished/minor pad
      // Distinct double-pulse heartbeat bass ("lub-dub ... lub-dub")
      bassPattern: [
        ur, ur * 1.498, null, null, ur, ur * 1.498, null, null,
        ur * 1.059, ur * 1.587, null, null, ur, ur * 1.498, null, ur * 1.189,
      ],
      leadPattern: [
        us[0], null, us[1], us[4], us[3], null, us[1], us[0],
        us[2], null, us[3], us[5], us[4], null, us[1], null,
      ],
      harmonyPattern: [
        us[3], null, null, null, us[4], null, null, null,
        us[3], null, null, null, us[5], null, us[4], null,
      ],
      heartbeatPulse: true,
    };
  }

  if (scene.mode === 'field_lab') {
    // Cheerful, curious, relaxing marimba-style laboratory upgrade track
    return {
      id: 'field_lab_analytical',
      label: 'Lab Karakter · Melodi Belajar Santai',
      mood: 'analytical',
      tempoBpm: 78,
      stepSubdivision: 2,
      padGain: 0.022,
      bassGain: 0.014,
      leadGain: 0.022,
      harmonyGain: 0.012,
      filterCutoffHz: 960,
      padWave: 'sine',
      bassWave: 'sine',
      leadWave: 'triangle',
      padFreqs: [174.61, 220.0, 261.63, 329.63], // warm Fmaj7
      bassPattern: [
        174.61, null, null, 220.0, 196.0, null, null, 246.94,
        164.81, null, null, 220.0, 146.83, null, 196.0, null,
      ],
      leadPattern: [
        523.25, 659.25, 783.99, null, 659.25, 587.33, 523.25, null,
        440.0, 523.25, 659.25, null, 587.33, 659.25, 783.99, null,
      ],
      harmonyPattern: [
        329.63, null, 523.25, null, 392.0, null, 329.63, null,
        293.66, null, 392.0, null, 349.23, null, 440.0, null,
      ],
    };
  }

  if (scene.mode === 'title' || scene.mode === 'map') {
    const isMap = scene.mode === 'map';
    return {
      id: isMap ? 'map_exploratory' : 'title_overture',
      label: isMap ? 'Peta Kota Chemist · Petualangan Cerah' : 'Lagu Tema Belajar Kota Chemist',
      mood: 'exploratory',
      tempoBpm: isMap ? 104 : 96,
      stepSubdivision: 2,
      padGain: 0.024,
      bassGain: isMap ? 0.024 : 0.018,
      leadGain: isMap ? 0.026 : 0.022,
      harmonyGain: 0.014,
      filterCutoffHz: isMap ? 1650 : 1450,
      padWave: 'triangle',
      bassWave: 'sine',
      leadWave: 'triangle',
      padFreqs: [261.63, 329.63, 392.0, 523.25], // joyful C Major
      bassPattern: [
        130.81, null, 196.0, null, 146.83, null, 220.0, null,
        164.81, null, 246.94, null, 196.0, null, 130.81, null,
      ],
      leadPattern: [
        523.25, null, 659.25, 783.99, 880.0, null, 783.99, 659.25,
        587.33, null, 659.25, 783.99, 1046.5, null, 783.99, null,
      ],
      harmonyPattern: [
        329.63, null, 392.0, null, 440.0, null, 392.0, null,
        349.23, null, 440.0, null, 523.25, null, 392.0, null,
      ],
    };
  }

  if (scene.mode === 'shooter') {
    return {
      id: 'shooter_arcade',
      label: 'Mode Target 30 Soal · Melodi Kuis Ceria',
      mood: 'upbeat',
      tempoBpm: 124,
      stepSubdivision: 4,
      padGain: 0.018,
      bassGain: 0.028,
      leadGain: 0.026,
      harmonyGain: 0.014,
      filterCutoffHz: 2100,
      padWave: 'triangle',
      bassWave: 'triangle',
      leadWave: 'sine',
      padFreqs: [196.0, 246.94, 293.66, 392.0], // cheerful G Major
      bassPattern: [
        98.0, null, 196.0, null, 123.47, null, 196.0, null,
        146.83, null, 220.0, null, 164.81, null, 146.83, null,
      ],
      leadPattern: [
        392.0, 493.88, 587.33, null, 783.99, null, 659.25, 587.33,
        493.88, 587.33, 659.25, null, 783.99, 659.25, 587.33, null,
      ],
      harmonyPattern: [
        246.94, null, 392.0, null, 493.88, null, 392.0, null,
        293.66, null, 440.0, null, 493.88, null, 392.0, null,
      ],
    };
  }

  if (scene.mode === 'contra') {
    // Fun, heroic, upbeat Major-key run-and-gun adventure theme per Sector 1-5
    const r = harmonic.bassRoot;
    const s = harmonic.scale;
    return {
      id: `contra_sector_${sectorId}`,
      label: `Contra 3D · ${harmonic.name}`,
      mood: 'intense',
      tempoBpm: 128 + (sectorId - 1) * 3,
      stepSubdivision: 4,
      padGain: 0.018,
      bassGain: 0.03,
      leadGain: 0.026,
      harmonyGain: 0.014,
      filterCutoffHz: 2300 + sectorId * 120,
      padWave: 'triangle',
      bassWave: 'triangle',
      leadWave: 'triangle',
      padFreqs: harmonic.padChord,
      bassPattern: [
        r, null, r * 2, null, r * 1.25, null, r * 1.5, null,
        r * 1.335, null, r * 2, null, r * 1.5, null, r * 1.122, null,
      ],
      leadPattern: [
        s[0], s[2], s[3], null, s[5], null, s[4], s[3],
        s[2], s[3], s[4], null, s[5], null, s[3], s[2],
      ],
      harmonyPattern: [
        s[0] * 0.5, null, s[2] * 0.5, null, s[3] * 0.5, null, s[2] * 0.5, null,
        s[1] * 0.5, null, s[3] * 0.5, null, s[4] * 0.5, null, s[2] * 0.5, null,
      ],
    };
  }

  // Last War 3D: Bright, catchy, upbeat science-adventure track tailored per Sector 1-5
  const r = harmonic.bassRoot;
  const s = harmonic.scale;
  return {
    id: `lastwar_sector_${sectorId}`,
    label: `Last War 3D · ${harmonic.name}`,
    mood: 'intense',
    tempoBpm: 126 + (sectorId - 1) * 3,
    stepSubdivision: 4,
    padGain: 0.02,
    bassGain: 0.032,
    leadGain: 0.026,
    harmonyGain: 0.015,
    filterCutoffHz: 2150 + sectorId * 140,
    padWave: 'triangle',
    bassWave: 'triangle',
    leadWave: 'sine',
    padFreqs: harmonic.padChord,
    bassPattern: [
      r, null, r * 1.5, null, r * 2, null, r * 1.5, null,
      r * 1.335, null, r * 1.5, null, r * 1.122, null, r * 1.5, null,
    ],
    leadPattern: [
      s[0], null, s[1], s[2], s[3], null, s[5], null,
      s[4], null, s[3], s[2], s[3], null, s[4], null,
    ],
    harmonyPattern: [
      s[2] * 0.5, null, null, null, s[0], null, null, null,
      s[1], null, null, null, s[2] * 0.5, null, s[3] * 0.5, null,
    ],
  };
}
