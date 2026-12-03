export type SectorId = 1 | 2 | 3 | 4 | 5;

export type ArenaThemeId =
  | 'lab_corridor'
  | 'indicator_prism'
  | 'cryo_logarithm'
  | 'titration_refinery'
  | 'neutralization_reactor';

export interface SectorArenaTheme {
  id: ArenaThemeId;
  name: string;
  skyTopHex: string;
  skyMidHex: string;
  skyHorizonHex: string;
  fogHex: string;
  trimHex: string;
  hazardHex: string;
  hazardEmissiveHex: string;
  keyLightHex: string;
  rimLightHex: string;
}

export interface LastWarSector {
  id: SectorId;
  code: string;
  title: string;
  topic: string;
  subtitle: string;
  difficulty: string;
  fieldTip: string;
  bossName: string;
  bossFormula: string;
  bossMaxHp: number;
  accentHex: string;
  roadHex: string;
  arenaTheme: SectorArenaTheme;
  xpReward: number;
  badgeId: string;
  mapX: number;
  mapY: number;
}

export interface ChemistryGatePrompt {
  id: string;
  topic: string;
  prompt: string;
  correctOption: string;
  wrongOption: string;
  explanation: string;
  squadBonus: number;
  multiplier?: boolean;
}

export const LAST_WAR_SECTORS: LastWarSector[] = [
  {
    id: 1,
    code: 'SEKTOR 1',
    title: 'Gerbang Teori & Skala pH',
    topic: 'Konsep & Teori Asam Basa',
    subtitle: 'Teori Arrhenius, Brønsted–Lowry, Lewis & Skala pH 0–14',
    difficulty: 'Mudah',
    fieldTip: 'Asam (pH < 7) melepaskan ion H⁺; Basa (pH > 7) melepaskan ion OH⁻ atau menerima proton.',
    bossName: 'Slime Raja Proton',
    bossFormula: 'HCl(aq) · pH 1,0',
    bossMaxHp: 220,
    accentHex: '#F43F5E',
    roadHex: '#0A1C34',
    arenaTheme: {
      id: 'lab_corridor',
      name: 'Jembatan Lab Kota Chemist',
      skyTopHex: '#040a18',
      skyMidHex: '#0d1f3e',
      skyHorizonHex: '#264f78',
      fogHex: '#10223f',
      trimHex: '#22d3ee',
      hazardHex: '#84cc16',
      hazardEmissiveHex: '#4d7c0f',
      keyLightHex: '#fff3e0',
      rimLightHex: '#38bdf8',
    },
    xpReward: 180,
    badgeId: 'first_gate',
    mapX: 16,
    mapY: 70,
  },
  {
    id: 2,
    code: 'SEKTOR 2',
    title: 'Jalan Tol Indikator Warna',
    topic: 'Indikator Asam Basa',
    subtitle: 'Uji Lakmus, Fenolftalein (PP), Metil Jingga & Kunyit',
    difficulty: 'Mudah–Sedang',
    fieldTip: 'Asam memerahkan lakmus biru; Basa membirukan lakmus merah & membuat PP berwarna magenta (pH > 8,2).',
    bossName: 'Kameleon Fenolftalein',
    bossFormula: 'PP · Trayek 8,2–10,0',
    bossMaxHp: 280,
    accentHex: '#EC4899',
    roadHex: '#1D1238',
    arenaTheme: {
      id: 'indicator_prism',
      name: 'Koridor Prisma Fenolftalein',
      skyTopHex: '#140624',
      skyMidHex: '#3b1259',
      skyHorizonHex: '#701a75',
      fogHex: '#2a0f45',
      trimHex: '#f472b6',
      hazardHex: '#ec4899',
      hazardEmissiveHex: '#9d174d',
      keyLightHex: '#ffe4f2',
      rimLightHex: '#f472b6',
    },
    xpReward: 220,
    badgeId: 'indicator_detective',
    mapX: 33,
    mapY: 31,
  },
  {
    id: 3,
    code: 'SEKTOR 3',
    title: 'Benteng Logaritma pH',
    topic: 'Perhitungan pH & pOH',
    subtitle: 'Hitung [H⁺], [OH⁻], valensi asam-basa, dan pH + pOH = 14',
    difficulty: 'Sedang',
    fieldTip: 'Pada 25°C: pH = -log[H⁺], pOH = -log[OH⁻], dan pH + pOH = 14.',
    bossName: 'Golem Molaritas 10⁻²',
    bossFormula: 'Ba(OH)₂ 0,005 M',
    bossMaxHp: 340,
    accentHex: '#0EA5E9',
    roadHex: '#0A273B',
    arenaTheme: {
      id: 'cryo_logarithm',
      name: 'Sektor Kondensor Kriogenik',
      skyTopHex: '#041826',
      skyMidHex: '#0b3d59',
      skyHorizonHex: '#155e75',
      fogHex: '#0c354b',
      trimHex: '#67e8f9',
      hazardHex: '#06b6d4',
      hazardEmissiveHex: '#0e7490',
      keyLightHex: '#e0f7ff',
      rimLightHex: '#67e8f9',
    },
    xpReward: 260,
    badgeId: 'ph_mathematician',
    mapX: 54,
    mapY: 70,
  },
  {
    id: 4,
    code: 'SEKTOR 4',
    title: 'Zona Titrasi Presisi',
    topic: 'Titrasi Asam Basa',
    subtitle: 'Buret, titik ekuivalen, dan rumus Ma·Va·a = Mb·Vb·b',
    difficulty: 'Sedang–Sulit',
    fieldTip: 'Pada titik ekuivalen titrasi: mol H⁺ = mol OH⁻ (Ma × Va × a = Mb × Vb × b).',
    bossName: 'Titan Buret Ekuivalen',
    bossFormula: 'Ma·Va·a = Mb·Vb·b',
    bossMaxHp: 400,
    accentHex: '#8B5CF6',
    roadHex: '#20183D',
    arenaTheme: {
      id: 'titration_refinery',
      name: 'Kilang Buret Titrasi Senja',
      skyTopHex: '#1a0d2e',
      skyMidHex: '#43215e',
      skyHorizonHex: '#7c2d12',
      fogHex: '#2e1647',
      trimHex: '#fbbf24',
      hazardHex: '#a855f7',
      hazardEmissiveHex: '#6b21a8',
      keyLightHex: '#fef3c7',
      rimLightHex: '#c084fc',
    },
    xpReward: 320,
    badgeId: 'titration_precision',
    mapX: 72,
    mapY: 30,
  },
  {
    id: 5,
    code: 'FINAL BOSS',
    title: 'Penyelamatan Kota Chemist',
    topic: 'Netralisasi & Aplikasi Lingkungan',
    subtitle: 'Netralisasi limbah industri, tanah asam, dan air baku Kota Chemist',
    difficulty: 'HOTS Analisis',
    fieldTip: 'Limbah asam (pH < 6) dinetralkan basa/karbonat (Ca(OH)₂, CaCO₃); limbah basa dinetralkan asam encer (H₂SO₄/CO₂).',
    bossName: 'Overlord Krisis pH',
    bossFormula: 'H₂SO₄ + Ca(OH)₂ → Garam + 2H₂O',
    bossMaxHp: 480,
    accentHex: '#10B981',
    roadHex: '#0A2926',
    arenaTheme: {
      id: 'neutralization_reactor',
      name: 'Inti Reaktor Netralisasi Aurora',
      skyTopHex: '#031c1a',
      skyMidHex: '#064e3b',
      skyHorizonHex: '#0f766e',
      fogHex: '#06332b',
      trimHex: '#34d399',
      hazardHex: '#10b981',
      hazardEmissiveHex: '#047857',
      keyLightHex: '#ecfdf5',
      rimLightHex: '#34d399',
    },
    xpReward: 500,
    badgeId: 'acid_base_master',
    mapX: 86,
    mapY: 66,
  },
];

export const CHEMISTRY_GATE_BANK: ChemistryGatePrompt[] = [
  // Sektor 1: Konsep & Teori Asam Basa
  {
    id: 'g1_1',
    topic: 'Konsep & Teori Asam Basa',
    prompt: 'Menurut Arrhenius, zat yang melepas ion H⁺ dalam air adalah...',
    correctOption: 'Asam (+3)',
    wrongOption: 'Basa',
    explanation: 'Arrhenius mendefinisikan asam sebagai zat yang terionisasi menghasilkan ion hidrogen (H⁺) dalam air.',
    squadBonus: 3,
  },
  {
    id: 'g1_2',
    topic: 'Konsep & Teori Asam Basa',
    prompt: 'Pada reaksi NH₃ + H₂O ⇌ NH₄⁺ + OH⁻, peran NH₃ (Brønsted–Lowry) adalah...',
    correctOption: 'Basa (Akseptor H⁺)',
    wrongOption: 'Asam (Donor H⁺)',
    explanation: 'NH₃ menerima proton (H⁺) dari H₂O sehingga bertindak sebagai basa Brønsted–Lowry.',
    squadBonus: 3,
  },
  {
    id: 'g1_3',
    topic: 'Konsep & Teori Asam Basa',
    prompt: 'Manakah kelompok zat yang seluruhnya merupakan ASAM?',
    correctOption: 'HCl & CH₃COOH',
    wrongOption: 'NaOH & NH₃',
    explanation: 'HCl (asam klorida) dan CH₃COOH (asam asetat) adalah zat asam; NaOH dan NH₃ adalah basa.',
    squadBonus: 4,
  },
  {
    id: 'g1_4',
    topic: 'Konsep & Teori Asam Basa',
    prompt: 'Larutan berskala pH = 12,5 memiliki sifat...',
    correctOption: 'Basa Kuat',
    wrongOption: 'Asam Kuat',
    explanation: 'Rentang pH di atas 11 menandakan dominasi ion OH⁻ sehingga bersifat basa kuat.',
    squadBonus: 3,
  },
  {
    id: 'g1_5',
    topic: 'Konsep & Teori Asam Basa',
    prompt: 'Menurut Teori Lewis, basa adalah spesi kimia yang...',
    correctOption: 'Donor Pasangan e⁻',
    wrongOption: 'Akseptor Pasangan e⁻',
    explanation: 'Basa Lewis mendonorkan pasangan elektron bebas, sedangkan asam Lewis menerimanya.',
    squadBonus: 4,
    multiplier: true,
  },
  {
    id: 'g1_6',
    topic: 'Konsep & Teori Asam Basa',
    prompt: 'Pasangan asam–basa konjugasi dari HCl dalam air adalah...',
    correctOption: 'HCl dan Cl⁻',
    wrongOption: 'HCl dan OH⁻',
    explanation: 'Setelah mendonorkan proton H⁺, HCl berubah menjadi basa konjugasinya yaitu Cl⁻.',
    squadBonus: 3,
  },
  {
    id: 'g1_7',
    topic: 'Konsep & Teori Asam Basa',
    prompt: 'Air murni pada 25°C bersifat netral karena...',
    correctOption: '[H⁺] = [OH⁻] = 10⁻⁷',
    wrongOption: '[H⁺] = 10⁻¹ M',
    explanation: 'Pada kondisi netral pH 7 (25°C), konsentrasi ion H⁺ dan OH⁻ sama besar yakni 10⁻⁷ M.',
    squadBonus: 3,
  },

  // Sektor 2: Indikator Asam Basa
  {
    id: 'g2_1',
    topic: 'Indikator Asam Basa',
    prompt: 'Air jeruk (asam) diteteskan ke kertas lakmus biru. Warnanya menjadi...',
    correctOption: 'Merah',
    wrongOption: 'Tetap Biru',
    explanation: 'Larutan asam mengubah lakmus biru menjadi merah, sedangkan lakmus merah tetap merah.',
    squadBonus: 3,
  },
  {
    id: 'g2_2',
    topic: 'Indikator Asam Basa',
    prompt: 'Larutan NaOH (pH 13) diuji dengan Fenolftalein (PP) berubah menjadi...',
    correctOption: 'Magenta / Pink',
    wrongOption: 'Tak Berwarna',
    explanation: 'Fenolftalein (trayek 8,2–10,0) berwarna merah keunguan/magenta pada larutan basa di atas pH 10.',
    squadBonus: 4,
  },
  {
    id: 'g2_3',
    topic: 'Indikator Asam Basa',
    prompt: 'Metil Jingga (trayek 3,1–4,4: merah–kuning) berwarna merah pada limbah bengkel. Berarti pH-nya...',
    correctOption: 'pH < 3,1',
    wrongOption: 'pH > 8,2',
    explanation: 'Metil jingga menunjukkan warna merah pada kondisi sangat asam di bawah batas trayek 3,1.',
    squadBonus: 3,
  },
  {
    id: 'g2_4',
    topic: 'Indikator Asam Basa',
    prompt: 'Jika lakmus merah dicelupkan ke larutan amonia (NH₃), warnanya berubah menjadi...',
    correctOption: 'Biru',
    wrongOption: 'Kuning',
    explanation: 'NH₃ bersifat basa sehingga mengubah kertas lakmus merah menjadi biru.',
    squadBonus: 3,
  },
  {
    id: 'g2_5',
    topic: 'Indikator Asam Basa',
    prompt: 'Ekstrak kunyit sebagai indikator alami diteteskan ke air sabun (basa) akan berwarna...',
    correctOption: 'Merah Kecokelatan',
    wrongOption: 'Bening Tak Berwarna',
    explanation: 'Kurkumin kunyit berwarna kuning di asam/netral dan berubah menjadi merah kecokelatan di basa.',
    squadBonus: 4,
    multiplier: true,
  },
  {
    id: 'g2_6',
    topic: 'Indikator Asam Basa',
    prompt: 'Pada indikator universal, warna hijau zamrud menunjukkan larutan memiliki pH sekitar...',
    correctOption: 'pH ≈ 7 (Netral)',
    wrongOption: 'pH ≈ 1 (Asam Kuat)',
    explanation: 'Indikator universal menampilkan warna hijau zamrud pada kondisi netral pH 7.',
    squadBonus: 3,
  },
  {
    id: 'g2_7',
    topic: 'Indikator Asam Basa',
    prompt: 'Suatu larutan tidak mengubah warna lakmus merah maupun biru. Sifatnya adalah...',
    correctOption: 'Netral (pH 7)',
    wrongOption: 'Basa Kuat',
    explanation: 'Hanya larutan netral yang membuat lakmus merah tetap merah dan lakmus biru tetap biru.',
    squadBonus: 3,
  },

  // Sektor 3: Perhitungan pH & pOH
  {
    id: 'g3_1',
    topic: 'Perhitungan pH & pOH',
    prompt: 'Berapakah pH larutan HCl 0,01 M (10⁻² M) pada suhu 25°C?',
    correctOption: 'pH = 2',
    wrongOption: 'pH = 12',
    explanation: 'HCl adalah asam kuat valensi 1: [H⁺] = 10⁻² M sehingga pH = -log(10⁻²) = 2.',
    squadBonus: 3,
  },
  {
    id: 'g3_2',
    topic: 'Perhitungan pH & pOH',
    prompt: 'Larutan NaOH 0,001 M ([OH⁻] = 10⁻³ M) pada 25°C memiliki nilai pH...',
    correctOption: 'pH = 11',
    wrongOption: 'pH = 3',
    explanation: 'pOH = -log(10⁻³) = 3, sehingga pH = 14 - 3 = 11 (basa kuat).',
    squadBonus: 4,
  },
  {
    id: 'g3_3',
    topic: 'Perhitungan pH & pOH',
    prompt: 'Konsentrasi [H⁺] dari H₂SO₄ 0,05 M (valensi 2) adalah...',
    correctOption: '0,10 M (pH = 1)',
    wrongOption: '0,05 M (pH = 1,3)',
    explanation: 'Untuk H₂SO₄ bervalensi 2: [H⁺] = M × 2 = 0,05 × 2 = 0,10 M = 10⁻¹ M → pH = 1.',
    squadBonus: 4,
    multiplier: true,
  },
  {
    id: 'g3_4',
    topic: 'Perhitungan pH & pOH',
    prompt: 'Jika pOH suatu larutan pada 25°C adalah 4,5, maka nilai pH-nya adalah...',
    correctOption: 'pH = 9,5',
    wrongOption: 'pH = 4,5',
    explanation: 'Karena pH + pOH = 14 pada 25°C, maka pH = 14 - 4,5 = 9,5.',
    squadBonus: 3,
  },
  {
    id: 'g3_5',
    topic: 'Perhitungan pH & pOH',
    prompt: 'Jika pH turun dari 6 menjadi 4, konsentrasi ion [H⁺] meningkat sebesar...',
    correctOption: '100 kali lipat',
    wrongOption: '2 kali lipat',
    explanation: 'Setiap penurunan 1 satuan pH menaikkan [H⁺] 10 kali; turun 2 satuan = 10² = 100 kali lipat.',
    squadBonus: 4,
  },
  {
    id: 'g3_6',
    topic: 'Perhitungan pH & pOH',
    prompt: 'Asam lemah HA 0,1 M (Ka = 10⁻⁵) menghasilkan [H⁺] = √(Ka·M) sebesar...',
    correctOption: '10⁻³ M (pH = 3)',
    wrongOption: '10⁻¹ M (pH = 1)',
    explanation: '[H⁺] = √(10⁻⁵ × 10⁻¹) = √(10⁻⁶) = 10⁻³ M → pH = 3.',
    squadBonus: 4,
  },
  {
    id: 'g3_7',
    topic: 'Perhitungan pH & pOH',
    prompt: 'Larutan basa kuat Ba(OH)₂ 0,005 M (valensi 2) memiliki pH sebesar...',
    correctOption: 'pH = 12',
    wrongOption: 'pH = 2',
    explanation: '[OH⁻] = 0,005 × 2 = 10⁻² M → pOH = 2 → pH = 14 - 2 = 12.',
    squadBonus: 3,
  },

  // Sektor 4: Titrasi Asam Basa
  {
    id: 'g4_1',
    topic: 'Titrasi Asam Basa',
    prompt: 'Alat gelas berskala presisi yang dipakai meneteskan titran saat titrasi adalah...',
    correctOption: 'Buret',
    wrongOption: 'Cawan Porselen',
    explanation: 'Buret memiliki keran tetes presisi dan skala mililiter untuk mengukur volume titran dengan akurat.',
    squadBonus: 3,
  },
  {
    id: 'g4_2',
    topic: 'Titrasi Asam Basa',
    prompt: 'Saat jumlah mol H⁺ tepat habis bereaksi dengan mol OH⁻ disebut...',
    correctOption: 'Titik Ekuivalen',
    wrongOption: 'Titik Didih',
    explanation: 'Titik ekuivalen adalah kondisi stoikiometri tepat saat asam dan basa saling menetralkan.',
    squadBonus: 3,
  },
  {
    id: 'g4_3',
    topic: 'Titrasi Asam Basa',
    prompt: '25 mL HCl dititrasi tepat ekuivalen oleh 20 mL NaOH 0,1 M. Molaritas HCl adalah...',
    correctOption: '0,08 M',
    wrongOption: '0,20 M',
    explanation: 'Ma × 25 = 0,1 × 20 → Ma = 2,0 / 25 = 0,08 M.',
    squadBonus: 4,
    multiplier: true,
  },
  {
    id: 'g4_4',
    topic: 'Titrasi Asam Basa',
    prompt: '20 mL HCl tepat dinetralkan 25 mL NaOH 0,2 M. Berapa konsentrasi HCl?',
    correctOption: '0,25 M',
    wrongOption: '0,10 M',
    explanation: 'Ma × 20 = 0,2 × 25 → Ma = 5 / 20 = 0,25 M.',
    squadBonus: 4,
  },
  {
    id: 'g4_5',
    topic: 'Titrasi Asam Basa',
    prompt: 'Titrasi asam lemah (CH₃COOH) dengan basa kuat (NaOH) memiliki pH titik ekuivalen...',
    correctOption: 'pH > 7 (Basa)',
    wrongOption: 'pH < 5 (Asam)',
    explanation: 'Garam CH₃COONa mengalami hidrolisis sebagian menghasilkan OH⁻ sehingga pH titik ekuivalen > 7.',
    squadBonus: 4,
  },
  {
    id: 'g4_6',
    topic: 'Titrasi Asam Basa',
    prompt: 'Untuk menitrasi 10 mL H₂SO₄ 0,1 M (valensi 2) dengan NaOH 0,1 M, volume NaOH-nya...',
    correctOption: '20 mL',
    wrongOption: '10 mL',
    explanation: '0,1 × 10 × 2 = 0,1 × Vb × 1 → Vb = 20 mL NaOH.',
    squadBonus: 3,
  },

  // Sektor 5: Netralisasi & Aplikasi Lingkungan
  {
    id: 'g5_1',
    topic: 'Netralisasi & Aplikasi Lingkungan',
    prompt: 'Sungai tercemar limbah asam aki (pH 2,8). Bahan penetral yang tepat adalah...',
    correctOption: 'Kapur Tohor Ca(OH)₂',
    wrongOption: 'Asam Sulfat H₂SO₄',
    explanation: 'Limbah asam harus dinetralkan dengan basa seperti Ca(OH)₂ agar pH naik mendekati 7.',
    squadBonus: 4,
  },
  {
    id: 'g5_2',
    topic: 'Netralisasi & Aplikasi Lingkungan',
    prompt: 'Tanah sawah terlalu asam (pH 4,3). Petani menaburkan penetral ramah tanah...',
    correctOption: 'Kapur Pertanian CaCO₃',
    wrongOption: 'Cuka CH₃COOH',
    explanation: 'CaCO₃ bereaksi dengan ion H⁺ tanah asam membentuk air, ion Ca²⁺, dan CO₂ tanpa merusak tanah.',
    squadBonus: 4,
  },
  {
    id: 'g5_3',
    topic: 'Netralisasi & Aplikasi Lingkungan',
    prompt: 'Limbah pabrik tekstil mengandung soda api (pH 11,8). Penurun pH yang tepat adalah...',
    correctOption: 'H₂SO₄ Encer / CO₂',
    wrongOption: 'NaOH Pekat',
    explanation: 'Limbah bersifat basa kuat harus diturunkan pH-nya menggunakan asam encer atau injeksi CO₂.',
    squadBonus: 4,
    multiplier: true,
  },
  {
    id: 'g5_4',
    topic: 'Netralisasi & Aplikasi Lingkungan',
    prompt: 'Obat maag mengandung Mg(OH)₂ untuk meredakan asam lambung HCl melalui reaksi...',
    correctOption: 'Netralisasi',
    wrongOption: 'Elektrolisis',
    explanation: 'Basa lemah Mg(OH)₂ menetralkan asam HCl berlebih membentuk garam MgCl₂ dan air H₂O.',
    squadBonus: 3,
  },
  {
    id: 'g5_5',
    topic: 'Netralisasi & Aplikasi Lingkungan',
    prompt: 'Rentang pH aman baku mutu air limbah sebelum dibuang ke sungai adalah...',
    correctOption: 'pH 6,5 – 8,5',
    wrongOption: 'pH 2,0 – 4,0',
    explanation: 'Baku mutu lingkungan mensyaratkan pH mendekati netral (6,5–8,5) agar ekosistem ikan tetap sehat.',
    squadBonus: 3,
  },
  {
    id: 'g5_6',
    topic: 'Netralisasi & Aplikasi Lingkungan',
    prompt: 'Air baku PDAM sedikit asam (pH 5,1) akibat tawas. Penyangga lembut yang aman adalah...',
    correctOption: 'Soda Kue NaHCO₃',
    wrongOption: 'Asam Klorida HCl',
    explanation: 'NaHCO₃ menaikkan pH air baku secara terkontrol dan aman bagi jaringan air bersih.',
    squadBonus: 4,
  },
];
