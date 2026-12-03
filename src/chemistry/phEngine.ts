export type SolutionNature = 'Asam Kuat' | 'Asam Lemah' | 'Netral' | 'Basa Lemah' | 'Basa Kuat';

export type IndicatorId = 'lakmus_merah' | 'lakmus_biru' | 'fenolftalein' | 'metil_jingga' | 'universal';

export interface IndicatorVisual {
  indicatorId: IndicatorId;
  indicatorName: string;
  colorHex: string;
  colorLabel: string;
  stripColorHex?: string;
  stripLabel?: string;
  explanation: string;
}

export interface PhCalculationResult {
  ph: number;
  poh: number;
  hPlus: number;
  ohMinus: number;
  nature: SolutionNature;
  steps: string[];
}

export interface TitrationConfig {
  analyteFormula: string;
  analyteName: string;
  analyteType: 'strong_acid' | 'weak_acid';
  analyteMolarity: number;
  analyteVolumeMl: number;
  analyteValence: number;
  ka?: number;
  titrantFormula: string;
  titrantMolarity: number;
  titrantValence: number;
}

export interface TitrationState {
  ph: number;
  equivalenceVolumeMl: number;
  indicatorColorHex: string;
  indicatorColorLabel: string;
  phaseLabel: string;
  isAtEquivalence: boolean;
  isPastEquivalence: boolean;
}

export type NeutralizerId = 'Ca(OH)2' | 'CaCO3' | 'NaHCO3' | 'H2SO4' | 'CO2';

export interface EcoNeutralizationResult {
  newPh: number;
  status: 'Aman (Netral)' | 'Masih Asam' | 'Masih Basa' | 'Terlalu Basa (Overdosis)' | 'Terlalu Asam (Overdosis)';
  ecosystemHealth: number;
  isSuccess: boolean;
  feedback: string;
}

export function clampPh(value: number): number {
  if (Number.isNaN(value)) return 7;
  return Math.max(0, Math.min(14, Math.round(value * 100) / 100));
}

export function classifyPh(ph: number): SolutionNature {
  if (ph < 3) return 'Asam Kuat';
  if (ph < 6.8) return 'Asam Lemah';
  if (ph <= 7.2) return 'Netral';
  if (ph <= 11) return 'Basa Lemah';
  return 'Basa Kuat';
}

export function getPhSpectrumColor(ph: number): string {
  const clamped = Math.max(0, Math.min(14, ph));
  const stops: Array<{ p: number; hex: string }> = [
    { p: 0, hex: '#DC2626' },
    { p: 2, hex: '#EA580C' },
    { p: 4, hex: '#F59E0B' },
    { p: 6, hex: '#84CC16' },
    { p: 7, hex: '#10B981' },
    { p: 8, hex: '#14B8A6' },
    { p: 10, hex: '#0284C7' },
    { p: 12, hex: '#4F46E5' },
    { p: 14, hex: '#7C3AED' },
  ];

  for (let i = 0; i < stops.length - 1; i++) {
    const curr = stops[i];
    const next = stops[i + 1];
    if (clamped >= curr.p && clamped <= next.p) {
      const t = (clamped - curr.p) / (next.p - curr.p);
      return t < 0.5 ? curr.hex : next.hex;
    }
  }
  return '#10B981';
}

export function formatScientific(value: number): string {
  if (value <= 0) return '0';
  const exp = Math.floor(Math.log10(value));
  const coeff = value / Math.pow(10, exp);
  if (Math.abs(exp) <= 2) {
    return value.toFixed(3).replace(/\.?0+$/, '');
  }
  return `${coeff.toFixed(2)} × 10^(${exp})`;
}

export function calculateFromSpecies(params: {
  mode: 'strong_acid' | 'weak_acid' | 'strong_base' | 'weak_base';
  molarity: number;
  valence?: number;
  kConstant?: number;
}): PhCalculationResult {
  const M = Math.max(1e-7, Math.min(2, params.molarity));
  const val = Math.max(1, Math.min(3, params.valence ?? 1));
  const k = Math.max(1e-10, Math.min(1e-1, params.kConstant ?? 1.8e-5));

  let hPlus = 1e-7;
  let ohMinus = 1e-7;
  let ph = 7;
  let poh = 7;
  const steps: string[] = [];

  if (params.mode === 'strong_acid') {
    hPlus = M * val;
    ph = clampPh(-Math.log10(hPlus));
    poh = clampPh(14 - ph);
    ohMinus = Math.pow(10, -poh);
    steps.push(`Asam kuat terionisasi sempurna: [H⁺] = M × valensi = ${M} × ${val} = ${formatScientific(hPlus)} M`);
    steps.push(`pH = -log[H⁺] = -log(${formatScientific(hPlus)}) = ${ph.toFixed(2)}`);
    steps.push(`Pada 25°C, pOH = 14 - pH = 14 - ${ph.toFixed(2)} = ${poh.toFixed(2)}`);
    steps.push(`[OH⁻] = 10^(-pOH) = ${formatScientific(ohMinus)} M`);
  } else if (params.mode === 'weak_acid') {
    hPlus = Math.sqrt(k * M);
    ph = clampPh(-Math.log10(hPlus));
    poh = clampPh(14 - ph);
    ohMinus = Math.pow(10, -poh);
    steps.push(`Asam lemah terionisasi sebagian: [H⁺] = √(Ka × M) = √(${formatScientific(k)} × ${M}) = ${formatScientific(hPlus)} M`);
    steps.push(`pH = -log[H⁺] = ${ph.toFixed(2)}`);
    steps.push(`pOH = 14 - ${ph.toFixed(2)} = ${poh.toFixed(2)} → [OH⁻] = ${formatScientific(ohMinus)} M`);
  } else if (params.mode === 'strong_base') {
    ohMinus = M * val;
    poh = clampPh(-Math.log10(ohMinus));
    ph = clampPh(14 - poh);
    hPlus = Math.pow(10, -ph);
    steps.push(`Basa kuat terionisasi sempurna: [OH⁻] = M × valensi = ${M} × ${val} = ${formatScientific(ohMinus)} M`);
    steps.push(`pOH = -log[OH⁻] = -log(${formatScientific(ohMinus)}) = ${poh.toFixed(2)}`);
    steps.push(`Pada 25°C, pH = 14 - pOH = 14 - ${poh.toFixed(2)} = ${ph.toFixed(2)}`);
    steps.push(`[H⁺] = 10^(-pH) = ${formatScientific(hPlus)} M`);
  } else {
    ohMinus = Math.sqrt(k * M);
    poh = clampPh(-Math.log10(ohMinus));
    ph = clampPh(14 - poh);
    hPlus = Math.pow(10, -ph);
    steps.push(`Basa lemah terionisasi sebagian: [OH⁻] = √(Kb × M) = √(${formatScientific(k)} × ${M}) = ${formatScientific(ohMinus)} M`);
    steps.push(`pOH = -log[OH⁻] = ${poh.toFixed(2)}`);
    steps.push(`pH = 14 - ${poh.toFixed(2)} = ${ph.toFixed(2)} → [H⁺] = ${formatScientific(hPlus)} M`);
  }

  return {
    ph,
    poh,
    hPlus,
    ohMinus,
    nature: classifyPh(ph),
    steps,
  };
}

export function calculateFromPh(phInput: number): PhCalculationResult {
  const ph = clampPh(phInput);
  const poh = clampPh(14 - ph);
  const hPlus = Math.pow(10, -ph);
  const ohMinus = Math.pow(10, -poh);
  return {
    ph,
    poh,
    hPlus,
    ohMinus,
    nature: classifyPh(ph),
    steps: [
      `Diketahui pH = ${ph.toFixed(2)}`,
      `[H⁺] = 10^(-pH) = ${formatScientific(hPlus)} M`,
      `Pada suhu 25°C, pH + pOH = 14 → pOH = 14 - ${ph.toFixed(2)} = ${poh.toFixed(2)}`,
      `[OH⁻] = 10^(-pOH) = ${formatScientific(ohMinus)} M`,
    ],
  };
}

export function getIndicatorResult(indicatorId: IndicatorId, ph: number): IndicatorVisual {
  const p = clampPh(ph);

  switch (indicatorId) {
    case 'lakmus_merah': {
      if (p > 7.4) {
        return {
          indicatorId,
          indicatorName: 'Lakmus Merah',
          colorHex: '#2563EB',
          colorLabel: 'Biru',
          stripColorHex: '#2563EB',
          stripLabel: 'Berubah menjadi Biru (Basa)',
          explanation: 'Pada larutan basa (pH > 7,4), kertas lakmus merah berubah menjadi biru.',
        };
      }
      return {
        indicatorId,
        indicatorName: 'Lakmus Merah',
        colorHex: '#DC2626',
        colorLabel: 'Tetap Merah',
        stripColorHex: '#DC2626',
        stripLabel: p < 6.6 ? 'Tetap Merah (Asam)' : 'Tetap Merah (Netral)',
        explanation:
          p < 6.6
            ? 'Pada larutan asam, kertas lakmus merah tetap berwarna merah.'
            : 'Pada larutan netral (pH ~7), lakmus merah tetap merah.',
      };
    }

    case 'lakmus_biru': {
      if (p < 6.6) {
        return {
          indicatorId,
          indicatorName: 'Lakmus Biru',
          colorHex: '#DC2626',
          colorLabel: 'Merah',
          stripColorHex: '#DC2626',
          stripLabel: 'Berubah menjadi Merah (Asam)',
          explanation: 'Pada larutan asam (pH < 6,6), kertas lakmus biru berubah menjadi merah.',
        };
      }
      return {
        indicatorId,
        indicatorName: 'Lakmus Biru',
        colorHex: '#2563EB',
        colorLabel: 'Tetap Biru',
        stripColorHex: '#2563EB',
        stripLabel: p > 7.4 ? 'Tetap Biru (Basa)' : 'Tetap Biru (Netral)',
        explanation:
          p > 7.4
            ? 'Pada larutan basa, kertas lakmus biru tetap berwarna biru.'
            : 'Pada larutan netral (pH ~7), lakmus biru tetap biru.',
      };
    }

    case 'fenolftalein': {
      if (p < 8.2) {
        return {
          indicatorId,
          indicatorName: 'Fenolftalein (PP)',
          colorHex: '#E2E8F0',
          colorLabel: 'Tidak Berwarna',
          explanation: 'Fenolftalein (PP) memiliki trayek pH 8,2–10,0. Di bawah pH 8,2 larutan tetap tidak berwarna.',
        };
      }
      if (p < 10.0) {
        return {
          indicatorId,
          indicatorName: 'Fenolftalein (PP)',
          colorHex: '#F472B6',
          colorLabel: 'Merah Muda Lembut',
          explanation: 'Dalam rentang pH 8,2–10,0 (titik transisi PP), larutan berubah menjadi merah muda lembut.',
        };
      }
      return {
        indicatorId,
        indicatorName: 'Fenolftalein (PP)',
        colorHex: '#DB2777',
        colorLabel: 'Merah Keunguan (Magenta)',
        explanation: 'Pada pH ≥ 10,0 (basa kuat/cukup basa), indikator PP berwarna merah keunguan pekat.',
      };
    }

    case 'metil_jingga': {
      if (p < 3.1) {
        return {
          indicatorId,
          indicatorName: 'Metil Jingga (MO)',
          colorHex: '#EF4444',
          colorLabel: 'Merah',
          explanation: 'Metil jingga memiliki trayek pH 3,1–4,4. Pada pH < 3,1 larutan berwarna merah.',
        };
      }
      if (p <= 4.4) {
        return {
          indicatorId,
          indicatorName: 'Metil Jingga (MO)',
          colorHex: '#F97316',
          colorLabel: 'Jingga',
          explanation: 'Pada rentang transisi pH 3,1–4,4, metil jingga berwarna jingga.',
        };
      }
      return {
        indicatorId,
        indicatorName: 'Metil Jingga (MO)',
        colorHex: '#EAB308',
        colorLabel: 'Kuning',
        explanation: 'Pada pH > 4,4, indikator metil jingga berwarna kuning.',
      };
    }

    case 'universal':
    default: {
      const hex = getPhSpectrumColor(p);
      let label = 'Hijau (Netral)';
      if (p < 3) label = 'Merah Tua (Asam Kuat)';
      else if (p < 5) label = 'Jingga-Kuning (Asam Sedang)';
      else if (p < 6.7) label = 'Kuning Kehijauan (Asam Lemah)';
      else if (p <= 7.3) label = 'Hijau Zamrud (Netral)';
      else if (p <= 9.5) label = 'Hijau Kebiruan (Basa Lemah)';
      else if (p <= 11.5) label = 'Biru (Basa)';
      else label = 'Ungu Pekat (Basa Kuat)';

      return {
        indicatorId: 'universal',
        indicatorName: 'Indikator Universal',
        colorHex: hex,
        colorLabel: label,
        stripColorHex: hex,
        stripLabel: `pH ≈ ${p.toFixed(1)} · ${label}`,
        explanation: `Indikator universal memetakan pH ${p.toFixed(1)} menjadi warna ${label.toLowerCase()}.`,
      };
    }
  }
}

export function calculateTitrationState(config: TitrationConfig, addedTitrantMl: number): TitrationState {
  const Va = config.analyteVolumeMl;
  const Ma = config.analyteMolarity;
  const a = config.analyteValence;
  const Mb = config.titrantMolarity;
  const b = config.titrantValence;

  const Vb = Math.max(0, addedTitrantMl);
  const eqVol = (Ma * Va * a) / (Mb * b);

  const mmolAcid = Ma * Va * a;
  const mmolBase = Mb * Vb * b;
  const totalVol = Va + Vb;

  let ph = 7;

  if (config.analyteType === 'strong_acid') {
    if (Math.abs(mmolAcid - mmolBase) < 1e-4) {
      ph = 7.0;
    } else if (mmolAcid > mmolBase) {
      const hConc = Math.max(1e-7, (mmolAcid - mmolBase) / totalVol);
      ph = -Math.log10(hConc);
    } else {
      const ohConc = Math.max(1e-7, (mmolBase - mmolAcid) / totalVol);
      ph = 14 + Math.log10(ohConc);
    }
  } else {
    const ka = config.ka ?? 1.8e-5;
    const pka = -Math.log10(ka);
    if (Vb === 0) {
      const h0 = Math.sqrt(ka * Ma);
      ph = -Math.log10(h0);
    } else if (mmolBase < mmolAcid - 1e-4) {
      const ratio = mmolBase / (mmolAcid - mmolBase);
      ph = pka + Math.log10(Math.max(1e-4, ratio));
    } else if (Math.abs(mmolAcid - mmolBase) <= 1e-4) {
      // Weak acid + strong base hydrolysis at equivalence point: pH > 7
      const saltConc = mmolAcid / totalVol;
      const kbHydrolysis = 1e-14 / ka;
      const ohEq = Math.sqrt(kbHydrolysis * saltConc);
      ph = 14 + Math.log10(ohEq);
    } else {
      const ohExcess = Math.max(1e-7, (mmolBase - mmolAcid) / totalVol);
      ph = 14 + Math.log10(ohExcess);
    }
  }

  ph = clampPh(ph);
  const diffVol = Math.abs(Vb - eqVol);
  const isAtEquivalence = diffVol <= 0.35;
  const isPastEquivalence = Vb > eqVol + 0.35;

  let indicatorColorHex = 'rgba(203, 213, 225, 0.25)';
  let indicatorColorLabel = 'Bening (Belum Ekuivalen)';
  if (ph >= 8.2 && ph < 9.6) {
    indicatorColorHex = 'rgba(244, 114, 182, 0.55)';
    indicatorColorLabel = 'Merah Muda Pucat (Titik Akhir Titrasi!)';
  } else if (ph >= 9.6) {
    indicatorColorHex = 'rgba(219, 39, 119, 0.78)';
    indicatorColorLabel = 'Merah Muda Pekat (Kelebihan Basa)';
  }

  let phaseLabel = 'Sebelum Titik Ekuivalen';
  if (isAtEquivalence) {
    phaseLabel = 'Tepat di Titik Ekuivalen';
  } else if (isPastEquivalence) {
    phaseLabel = 'Sesudah Titik Ekuivalen (Kelebihan Titran)';
  }

  return {
    ph,
    equivalenceVolumeMl: Math.round(eqVol * 100) / 100,
    indicatorColorHex,
    indicatorColorLabel,
    phaseLabel,
    isAtEquivalence,
    isPastEquivalence,
  };
}

export function simulateNeutralization(params: {
  initialPh: number;
  pollutantType: 'acid' | 'base';
  neutralizer: NeutralizerId;
  dosageGramsPerLiter: number;
  idealDose: number;
}): EcoNeutralizationResult {
  const { initialPh, pollutantType, neutralizer, dosageGramsPerLiter, idealDose } = params;
  const isBaseAgent = neutralizer === 'Ca(OH)2' || neutralizer === 'CaCO3' || neutralizer === 'NaHCO3';
  const isAcidAgent = neutralizer === 'H2SO4' || neutralizer === 'CO2';

  const dose = Math.max(0, dosageGramsPerLiter);

  if (dose === 0) {
    return {
      newPh: initialPh,
      status: pollutantType === 'acid' ? 'Masih Asam' : 'Masih Basa',
      ecosystemHealth: 20,
      isSuccess: false,
      feedback: 'Tambahkan dosis bahan penetral terlebih dahulu untuk menggeser pH menuju kisaran aman (6,5–7,5).',
    };
  }

  // Wrong agent direction pushes pH further away!
  if ((pollutantType === 'acid' && isAcidAgent) || (pollutantType === 'base' && isBaseAgent)) {
    const worsePh =
      pollutantType === 'acid'
        ? clampPh(initialPh - Math.min(2.2, (dose / Math.max(1, idealDose)) * 1.5))
        : clampPh(initialPh + Math.min(2.2, (dose / Math.max(1, idealDose)) * 1.5));
    return {
      newPh: worsePh,
      status: pollutantType === 'acid' ? 'Terlalu Asam (Overdosis)' : 'Terlalu Basa (Overdosis)',
      ecosystemHealth: 10,
      isSuccess: false,
      feedback:
        pollutantType === 'acid'
          ? `Bahan ${neutralizer} bersifat asam! Limbah asam harus dinetralkan dengan bahan bersifat basa seperti kapur tohor atau soda kue.`
          : `Bahan ${neutralizer} bersifat basa! Limbah basa harus dinetralkan dengan penurun pH (asam/CO₂).`,
    };
  }

  // Effective strength factor by reagent
  const potencyFactor: Record<NeutralizerId, number> = {
    'Ca(OH)2': 1.0,
    CaCO3: 0.85,
    NaHCO3: 0.9,
    H2SO4: 1.05,
    CO2: 0.95,
  };

  const ratio = (dose * potencyFactor[neutralizer]) / Math.max(0.5, idealDose);
  const targetPh = 7.0;
  let newPh = initialPh + (targetPh - initialPh) * ratio;

  // Gentle realistic overshoot cap
  if (pollutantType === 'acid' && newPh > 11.8) newPh = 11.8;
  if (pollutantType === 'base' && newPh < 2.4) newPh = 2.4;
  newPh = clampPh(newPh);

  const isSuccess = newPh >= 6.5 && newPh <= 7.5;
  const distFromNeutral = Math.abs(newPh - 7.0);
  const ecosystemHealth = Math.max(15, Math.min(100, Math.round(100 - distFromNeutral * 16)));

  let status: EcoNeutralizationResult['status'] = 'Aman (Netral)';
  let feedback = 'Netralisasi berhasil! Air/tanah kembali ke rentang pH aman (6,5–7,5) dan ekosistem pulih.';

  if (!isSuccess) {
    if (pollutantType === 'acid') {
      if (newPh < 6.5) {
        status = 'Masih Asam';
        feedback = `pH baru mencapai ${newPh.toFixed(1)}. Dosis belum cukup—tambahkan sedikit lagi hingga mendekati 7,0.`;
      } else {
        status = 'Terlalu Basa (Overdosis)';
        feedback = `Dosis berlebih! pH melonjak ke ${newPh.toFixed(1)} (terlalu basa). Kurangi dosis penetral.`;
      }
    } else {
      if (newPh > 7.5) {
        status = 'Masih Basa';
        feedback = `pH baru turun ke ${newPh.toFixed(1)}. Tambahkan dosis penetral hingga mencapai rentang 6,5–7,5.`;
      } else {
        status = 'Terlalu Asam (Overdosis)';
        feedback = `Dosis berlebih! pH anjlok ke ${newPh.toFixed(1)} (terlalu asam). Kurangi dosis penetral.`;
      }
    }
  }

  return {
    newPh,
    status,
    ecosystemHealth,
    isSuccess,
    feedback,
  };
}
