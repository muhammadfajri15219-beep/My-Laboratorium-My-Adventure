import { NeutralizerId } from './phEngine';

export type LevelId = 1 | 2 | 3 | 4 | 5 | 6;

export interface LevelMeta {
  id: LevelId;
  code: string;
  title: string;
  subtitle: string;
  difficulty: 'Mudah' | 'Mudah–Sedang' | 'Sedang' | 'Sedang–Sulit' | 'HOTS' | 'Final Boss';
  topic: string;
  mapX: number; // percentage 0..100 on adventure map
  mapY: number; // percentage 0..100 on adventure map
  xpReward: number;
}

export const ADVENTURE_LEVELS: LevelMeta[] = [
  {
    id: 1,
    code: 'LEVEL 1',
    title: 'Gerbang Dunia pH',
    subtitle: 'Teori Arrhenius, Brønsted-Lowry, Lewis & Skala pH 0–14',
    difficulty: 'Mudah',
    topic: 'Konsep & Teori Asam Basa',
    mapX: 16,
    mapY: 73,
    xpReward: 150,
  },
  {
    id: 2,
    code: 'LEVEL 2',
    title: 'Laboratorium Indikator',
    subtitle: 'Uji Lakmus, Fenolftalein, Metil Jingga & Indikator Universal',
    difficulty: 'Mudah–Sedang',
    topic: 'Indikator Asam Basa',
    mapX: 23,
    mapY: 28,
    xpReward: 200,
  },
  {
    id: 3,
    code: 'LEVEL 3',
    title: 'Tantangan Konsentrasi',
    subtitle: 'Perhitungan pH, pOH, [H⁺], [OH⁻] & Kesetimbangan Air',
    difficulty: 'Sedang',
    topic: 'Perhitungan pH & pOH',
    mapX: 50,
    mapY: 21,
    xpReward: 250,
  },
  {
    id: 4,
    code: 'LEVEL 4',
    title: 'Pertarungan Titrasi',
    subtitle: 'Simulasi Buret, Titik Ekuivalen & Penentuan Molaritas',
    difficulty: 'Sedang–Sulit',
    topic: 'Titrasi Asam Basa',
    mapX: 77,
    mapY: 30,
    xpReward: 300,
  },
  {
    id: 5,
    code: 'LEVEL 5',
    title: 'Penyelamatan Lingkungan',
    subtitle: 'Kasus Nyata: Sungai, Tanah Pertanian & Limbah Industri',
    difficulty: 'HOTS',
    topic: 'Netralisasi & Aplikasi Lingkungan',
    mapX: 83,
    mapY: 74,
    xpReward: 350,
  },
  {
    id: 6,
    code: 'FINAL BOSS',
    title: 'Master of Acid Base',
    subtitle: 'Ujian Terpadu Multi-Format & Pertarungan Tim',
    difficulty: 'Final Boss',
    topic: 'Evaluasi Komprehensif',
    mapX: 50,
    mapY: 64,
    xpReward: 500,
  },
];

export interface AcidBaseTheory {
  id: 'arrhenius' | 'bronsted' | 'lewis';
  name: string;
  year: string;
  acidDef: string;
  baseDef: string;
  equation: string;
  highlightNote: string;
}

export const ACID_BASE_THEORIES: AcidBaseTheory[] = [
  {
    id: 'arrhenius',
    name: 'Teori Arrhenius',
    year: '1884',
    acidDef: 'Zat yang melepaskan ion hidrogen (H⁺) saat dilarutkan dalam air.',
    baseDef: 'Zat yang melepaskan ion hidroksida (OH⁻) saat dilarutkan dalam air.',
    equation: 'HCl(aq) → H⁺(aq) + Cl⁻(aq)   |   NaOH(aq) → Na⁺(aq) + OH⁻(aq)',
    highlightNote: 'Berlaku khusus pada pelarut air (larutan berair).',
  },
  {
    id: 'bronsted',
    name: 'Teori Brønsted–Lowry',
    year: '1923',
    acidDef: 'Spesi kimia yang bertindak sebagai donor proton (pemberi ion H⁺).',
    baseDef: 'Spesi kimia yang bertindak sebagai akseptor proton (penerima ion H⁺).',
    equation: 'NH₃(aq) + H₂O(l) ⇌ NH₄⁺(aq) + OH⁻(aq)',
    highlightNote: 'Menjelaskan mengapa amonia (NH₃) bersifat basa dan memunculkan pasangan asam-basa konjugasi.',
  },
  {
    id: 'lewis',
    name: 'Teori Lewis',
    year: '1923',
    acidDef: 'Akseptor pasangan elektron bebas (memiliki orbital kosong).',
    baseDef: 'Donor pasangan elektron bebas (memiliki pasangan elektron sunyi).',
    equation: 'BF₃ (Asam Lewis) + :NH₃ (Basa Lewis) → F₃B←NH₃',
    highlightNote: 'Teori paling luas karena mencakup reaksi tanpa proton (H⁺).',
  },
];

export interface LabSolution {
  id: string;
  name: string;
  formula: string;
  ph: number;
  category: 'Asam Kuat' | 'Asam Lemah' | 'Netral' | 'Basa Lemah' | 'Basa Kuat';
  context: string;
  ionization: string;
}

export const LAB_SOLUTIONS: LabSolution[] = [
  {
    id: 'hcl',
    name: 'Asam Klorida',
    formula: 'HCl 0,1 M',
    ph: 1.0,
    category: 'Asam Kuat',
    context: 'Pembersih kerak logam di bengkel & asam lambung',
    ionization: 'Terionisasi sempurna (α = 1) menjadi H⁺ dan Cl⁻',
  },
  {
    id: 'jeruk',
    name: 'Air Jeruk Nipis',
    formula: 'C₆H₈O₇ (Asam Sitrat)',
    ph: 2.6,
    category: 'Asam Lemah',
    context: 'Sampel pangan & minuman asam alami',
    ionization: 'Terionisasi sebagian menghasilkan ion H⁺',
  },
  {
    id: 'ch3cooh',
    name: 'Asam Asetat (Cuka)',
    formula: 'CH₃COOH 0,1 M',
    ph: 2.9,
    category: 'Asam Lemah',
    context: 'Bahan pengawet pangan & reagen laboratorium',
    ionization: 'CH₃COOH ⇌ CH₃COO⁻ + H⁺ (Ka = 1,8 × 10⁻⁵)',
  },
  {
    id: 'air_mineral',
    name: 'Air Mineral Murni',
    formula: 'H₂O',
    ph: 7.0,
    category: 'Netral',
    context: 'Standar air baku bersih & kontrol eksperimen',
    ionization: '[H⁺] = [OH⁻] = 10⁻⁷ M pada 25°C',
  },
  {
    id: 'nh3',
    name: 'Larutan Amonia',
    formula: 'NH₃(aq) 0,1 M',
    ph: 11.1,
    category: 'Basa Lemah',
    context: 'Bahan pembersih kaca & industri pupuk',
    ionization: 'NH₃ + H₂O ⇌ NH₄⁺ + OH⁻ (Kb = 1,8 × 10⁻⁵)',
  },
  {
    id: 'naoh',
    name: 'Natrium Hidroksida',
    formula: 'NaOH 0,1 M',
    ph: 13.0,
    category: 'Basa Kuat',
    context: 'Soda api untuk industri sabun & pengolahan limbah',
    ionization: 'Terionisasi sempurna menghasilkan Na⁺ dan OH⁻',
  },
];

export interface EcoMissionCase {
  id: string;
  title: string;
  sector: string;
  location: string;
  story: string;
  initialPh: number;
  pollutantType: 'acid' | 'base';
  idealDose: number;
  recommendedAgent: NeutralizerId;
  unitLabel: string;
  chemicalReaction: string;
}

export const ECO_MISSION_CASES: EcoMissionCase[] = [
  {
    id: 'river_acid',
    title: 'Sungai Tercemar Limbah Asam',
    sector: 'Teknik Pengolahan Limbah',
    location: 'Hilir Sungai Citra',
    story: 'Kebocoran asam sulfat dari pabrik aki menurunkan pH sungai menjadi 2,8. Ikan mulai terancam dan pipa besi cepat berkarat.',
    initialPh: 2.8,
    pollutantType: 'acid',
    idealDose: 4.2,
    recommendedAgent: 'Ca(OH)2',
    unitLabel: 'kg Ca(OH)₂ / 1.000 L',
    chemicalReaction: 'H₂SO₄ + Ca(OH)₂ → CaSO₄ + 2H₂O',
  },
  {
    id: 'soil_acid',
    title: 'Tanah Pertanian Terlalu Asam',
    sector: 'Agribisnis & Ekologi Tanah',
    location: 'Lahan Praktik Pertanian',
    story: 'Hujan asam berkepanjangan membuat pH tanah sawah turun menjadi 4,3. Penyerapan unsur hara nitrogen dan fosfor terhambat.',
    initialPh: 4.3,
    pollutantType: 'acid',
    idealDose: 3.2,
    recommendedAgent: 'CaCO3',
    unitLabel: 'ton kapur pertanian CaCO₃ / ha',
    chemicalReaction: 'CaCO₃ + 2H⁺ → Ca²⁺ + H₂O + CO₂',
  },
  {
    id: 'alkaline_waste',
    title: 'Limbah Industri Bersifat Basa',
    sector: 'Kimia Industri Tekstil',
    location: 'Bak Penampungan Pabrik Tekstil',
    story: 'Air buangan proses pencelupan kain mengandung soda kaustik dengan pH 11,8. Limbah tidak boleh dibuang sebelum pH berada di rentang 6,5–7,5.',
    initialPh: 11.8,
    pollutantType: 'base',
    idealDose: 4.8,
    recommendedAgent: 'H2SO4',
    unitLabel: 'L larutan penetral / 1.000 L',
    chemicalReaction: '2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O',
  },
  {
    id: 'water_treatment',
    title: 'Pengolahan Air Bersih Kota Chemist',
    sector: 'Instalasi Pengolahan Air Minum',
    location: 'Waduk Kota Chemist',
    story: 'Setelah proses koagulasi dengan tawas (Al₂(SO₄)₃), air baku menjadi sedikit asam dengan pH 5,1. Sesuaikan pH agar aman untuk jaringan distribusi warga.',
    initialPh: 5.1,
    pollutantType: 'acid',
    idealDose: 2.1,
    recommendedAgent: 'NaHCO3',
    unitLabel: 'kg NaHCO₃ / 1.000 L',
    chemicalReaction: 'NaHCO₃ + H⁺ → Na⁺ + H₂O + CO₂',
  },
];

export type BossQuestionFormat = 'mcq' | 'true_false' | 'classify' | 'indicator_guess' | 'hots';

export interface BossQuestion {
  id: string;
  format: BossQuestionFormat;
  topic: string;
  prompt: string;
  hint: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export const BOSS_QUESTIONS: BossQuestion[] = [
  {
    id: 'q1',
    format: 'mcq',
    topic: 'Teori Asam Basa',
    prompt: 'Menurut teori Brønsted–Lowry, pada reaksi NH₃(aq) + H₂O(l) ⇌ NH₄⁺(aq) + OH⁻(aq), spesi manakah yang bertindak sebagai basa?',
    hint: 'Basa Brønsted–Lowry adalah akseptor proton (menerima H⁺).',
    options: ['NH₃', 'H₂O', 'NH₄⁺', 'Tidak ada'],
    correctAnswer: 'NH₃',
    explanation: 'NH₃ menerima satu proton (H⁺) dari H₂O sehingga berubah menjadi NH₄⁺. Maka NH₃ adalah basa.',
  },
  {
    id: 'q2',
    format: 'true_false',
    topic: 'Perhitungan pH & pOH',
    prompt: 'Benar atau Salah: Pada suhu 25°C, larutan dengan konsentrasi [OH⁻] = 10⁻³ M memiliki nilai pH sebesar 3.',
    hint: 'Hitung pOH terlebih dahulu dengan -log[OH⁻], lalu gunakan pH + pOH = 14.',
    options: ['Benar', 'Salah'],
    correctAnswer: 'Salah',
    explanation: 'Jika [OH⁻] = 10⁻³ M, maka pOH = 3. Sehingga pH = 14 - 3 = 11 (bersifat basa), bukan 3.',
  },
  {
    id: 'q3',
    format: 'indicator_guess',
    topic: 'Indikator Asam Basa',
    prompt: 'Sebuah limbah bengkel diuji dengan Fenolftalein (PP) menjadi tidak berwarna, dan diuji dengan Metil Jingga (MO) berubah menjadi merah. Berapa perkiraan pH limbah tersebut?',
    hint: 'Metil Jingga berwarna merah di bawah pH 3,1.',
    options: ['pH < 3,1 (Asam Kuat)', 'pH 5,0 – 6,5 (Asam Lemah)', 'pH = 7,0 (Netral)', 'pH > 10,0 (Basa Kuat)'],
    correctAnswer: 'pH < 3,1 (Asam Kuat)',
    explanation: 'Metil jingga berwarna merah pada pH < 3,1 dan PP tidak berwarna di bawah pH 8,2. Irisannya adalah pH < 3,1.',
  },
  {
    id: 'q4',
    format: 'classify',
    topic: 'Konsep & Teori Asam Basa',
    prompt: 'Klasifikasikan pasangan zat berikut: Manakah kelompok yang seluruhnya merupakan ASAM?',
    hint: 'Perhatikan senyawa yang melepas H⁺ atau memiliki gugus karboksilat (-COOH).',
    options: [
      'HCl, CH₃COOH, H₂SO₄',
      'NaOH, NH₃, Ca(OH)₂',
      'HCl, NaOH, NaCl',
      'KOH, CH₃COOH, H₂O',
    ],
    correctAnswer: 'HCl, CH₃COOH, H₂SO₄',
    explanation: 'HCl (asam klorida), CH₃COOH (asam asetat), dan H₂SO₄ (asam sulfat) seluruhnya adalah zat asam.',
  },
  {
    id: 'q5',
    format: 'hots',
    topic: 'Titrasi Asam Basa',
    prompt: 'HOTS Titrasi: Sebanyak 25 mL sampel HCl dititrasi dengan NaOH 0,1 M hingga titik ekuivalen tercapai pada volume NaOH 20 mL. Berapakah molaritas HCl?',
    hint: 'Gunakan persamaan netralisasi Ma · Va · a = Mb · Vb · b (valensi a = 1, b = 1).',
    options: ['0,08 M', '0,10 M', '0,125 M', '0,20 M'],
    correctAnswer: '0,08 M',
    explanation: 'Ma × 25 × 1 = 0,1 × 20 × 1 → Ma = 2,0 / 25 = 0,08 M.',
  },
  {
    id: 'q6',
    format: 'hots',
    topic: 'Netralisasi & Aplikasi Lingkungan',
    prompt: 'HOTS Lingkungan: Petani mendapati tanah kebunnya ber-pH 4,2 sehingga tanaman kerdil. Reagen manakah yang paling tepat dan ekonomis untuk menetralkannya?',
    hint: 'Tanah asam memerlukan bahan basa/karbonat yang ramah lingkungan.',
    options: [
      'Kapur pertanian (CaCO₃)',
      'Asam sulfat (H₂SO₄)',
      'Asam cuka (CH₃COOH)',
      'Natrium klorida (NaCl)',
    ],
    correctAnswer: 'Kapur pertanian (CaCO₃)',
    explanation: 'Kapur pertanian (CaCO₃) bereaksi menetralkan ion H⁺ berlebih dalam tanah asam tanpa merusak struktur tanah.',
  },
  {
    id: 'q7',
    format: 'mcq',
    topic: 'Perhitungan pH & pOH',
    prompt: 'Berapa pH larutan 100 mL Ba(OH)₂ 0,005 M pada suhu 25°C? (Ba(OH)₂ adalah basa kuat bervalensi 2)',
    hint: '[OH⁻] = M × valensi = 0,005 × 2 = 0,01 M = 10⁻² M.',
    options: ['12', '11', '2', '3'],
    correctAnswer: '12',
    explanation: '[OH⁻] = 0,005 × 2 = 10⁻² M → pOH = 2 → pH = 14 - 2 = 12.',
  },
];

export interface BadgeDef {
  id: string;
  title: string;
  desc: string;
  criteria: string;
}

export const BADGE_DEFINITIONS: BadgeDef[] = [
  { id: 'first_gate', title: 'Komandan Gerbang pH', desc: 'Menaklukkan Sektor 1: Gerbang Teori & Skala pH', criteria: 'Selesaikan Sektor 1' },
  { id: 'indicator_detective', title: 'Detektif Indikator', desc: 'Menaklukkan Sektor 2 dengan akurasi uji warna', criteria: 'Selesaikan Sektor 2' },
  { id: 'ph_mathematician', title: 'Ahli Konsentrasi Ion', desc: 'Menguasai perhitungan pH, pOH, [H⁺], dan [OH⁻]', criteria: 'Selesaikan Sektor 3' },
  { id: 'titration_precision', title: 'Master Buret Presisi', desc: 'Menembus Sektor 4: Zona Titrasi Presisi', criteria: 'Selesaikan Sektor 4' },
  { id: 'acid_base_master', title: 'Master of Acid Base', desc: 'Menumbangkan Final Boss Overlord Krisis pH', criteria: 'Menangkan Sektor 5 (Final Boss)' },
];

export interface LeaderboardEntry {
  name: string;
  className: string;
  score: number;
  completedCount: number;
  accuracy: number;
  isCurrentUser?: boolean;
}

export const SEEDED_CLASSMATES: LeaderboardEntry[] = [
  { name: 'Nadia Putri', className: 'XI Kimia Industri', score: 2150, completedCount: 5, accuracy: 92 },
  { name: 'Rizky Pratama', className: 'XI Kimia Analisis', score: 1840, completedCount: 4, accuracy: 88 },
  { name: 'Siti Aisyah', className: 'X Teknik Lingkungan', score: 1490, completedCount: 3, accuracy: 84 },
  { name: 'Bagas Saputra', className: 'XI Agribisnis', score: 1120, completedCount: 2, accuracy: 79 },
  { name: 'Dewi Lestari', className: 'X Kimia Industri', score: 780, completedCount: 1, accuracy: 75 },
];
