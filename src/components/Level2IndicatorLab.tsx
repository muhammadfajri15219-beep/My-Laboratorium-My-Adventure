import React, { useMemo, useState } from 'react';
import { Atom, CheckCircle2, Droplets, FlaskConical, HelpCircle } from 'lucide-react';
import { LAB_SOLUTIONS, LabSolution } from '../chemistry/gameData';
import { IonSpeciesMode } from '../chemistry/ionizationSim';
import { getIndicatorResult, IndicatorId } from '../chemistry/phEngine';
import { soundEngine } from '../utils/audio';
import { IonizationCanvas } from './IonizationCanvas';

interface Level2IndicatorLabProps {
  onRecordAnswer: (
    topic: string,
    question: string,
    selectedAnswer: string,
    correctAnswer: string,
    isCorrect: boolean
  ) => void;
  onAskTutor: (payload: {
    topic: string;
    question: string;
    studentAnswer: string;
    correctAnswer: string;
  }) => void;
  onCompleteLevel: (score: number, accuracy: number) => void;
}

const INDICATORS: Array<{ id: IndicatorId; label: string; short: string }> = [
  { id: 'lakmus_merah', label: 'Lakmus Merah', short: 'Kertas celup' },
  { id: 'lakmus_biru', label: 'Lakmus Biru', short: 'Kertas celup' },
  { id: 'fenolftalein', label: 'Fenolftalein (PP)', short: 'Trayek 8,2–10,0' },
  { id: 'metil_jingga', label: 'Metil Jingga (MO)', short: 'Trayek 3,1–4,4' },
  { id: 'universal', label: 'Indikator Universal', short: 'Spektrum pH 0–14' },
];

const DETECTIVE_CASES = [
  {
    id: 'm1',
    sampleName: 'Sampel Misteri X (Limbah Lab A)',
    clues: 'Lakmus biru → Merah · Fenolftalein → Tidak berwarna · Metil Jingga → Merah',
    question: 'Berdasarkan uji indikator di atas, bagaimana sifat Sampel Misteri X?',
    options: ['Asam Kuat (pH < 3,1)', 'Netral (pH = 7)', 'Basa Lemah (pH 8–9)', 'Basa Kuat (pH > 12)'],
    correct: 'Asam Kuat (pH < 3,1)',
  },
  {
    id: 'm2',
    sampleName: 'Sampel Misteri Y (Larutan Pembersih)',
    clues: 'Lakmus merah → Biru · Fenolftalein → Merah Keunguan (Magenta)',
    question: 'Apa kesimpulan sifat Sampel Misteri Y?',
    options: ['Asam Lemah', 'Netral', 'Basa (pH ≥ 10)', 'Asam Kuat'],
    correct: 'Basa (pH ≥ 10)',
  },
  {
    id: 'm3',
    sampleName: 'Sampel Misteri Z (Air Suling)',
    clues: 'Lakmus merah → Tetap Merah · Lakmus biru → Tetap Biru · Indikator Universal → Hijau Zamrud',
    question: 'Berapakah perkiraan pH dan sifat Sampel Misteri Z?',
    options: ['pH ≈ 2 (Asam)', 'pH ≈ 7 (Netral)', 'pH ≈ 10 (Basa)', 'pH ≈ 13 (Basa Kuat)'],
    correct: 'pH ≈ 7 (Netral)',
  },
];

export const Level2IndicatorLab: React.FC<Level2IndicatorLabProps> = ({
  onRecordAnswer,
  onAskTutor,
  onCompleteLevel,
}) => {
  const [selectedSolution, setSelectedSolution] = useState<LabSolution>(LAB_SOLUTIONS[0]);
  const [selectedIndicator, setSelectedIndicator] = useState<IndicatorId>('fenolftalein');
  const [viewMode, setViewMode] = useState<'beaker' | 'ions'>('beaker');
  const [testedCount, setTestedCount] = useState(1);
  const [isDropping, setIsDropping] = useState(false);

  const [caseIdx, setCaseIdx] = useState(0);
  const [chosenOpt, setChosenOpt] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const indicatorResult = useMemo(
    () => getIndicatorResult(selectedIndicator, selectedSolution.ph),
    [selectedIndicator, selectedSolution]
  );

  const solutionIonMode: IonSpeciesMode = useMemo(() => {
    if (selectedSolution.category === 'Asam Kuat') return 'strong_acid';
    if (selectedSolution.category === 'Asam Lemah') return 'weak_acid';
    if (selectedSolution.category === 'Netral') return 'neutral';
    if (selectedSolution.category === 'Basa Lemah') return 'weak_base';
    return 'strong_base';
  }, [selectedSolution]);

  const isStrip = selectedIndicator === 'lakmus_merah' || selectedIndicator === 'lakmus_biru';
  const liquidColor = isStrip ? '#94A3B8' : indicatorResult.colorHex;
  const currentCase = DETECTIVE_CASES[caseIdx];

  const handleSelectSolution = (sol: LabSolution) => {
    soundEngine.playDrop();
    setSelectedSolution(sol);
    setTestedCount((c) => c + 1);
    setIsDropping(true);
    window.setTimeout(() => setIsDropping(false), 450);
  };

  const handleSelectIndicator = (id: IndicatorId) => {
    soundEngine.playDrop();
    setSelectedIndicator(id);
    setTestedCount((c) => c + 1);
    setIsDropping(true);
    window.setTimeout(() => setIsDropping(false), 450);
  };

  const handleAnswerCase = (opt: string) => {
    if (chosenOpt !== null) return;
    setChosenOpt(opt);
    const isCorrect = opt === currentCase.correct;
    onRecordAnswer('Indikator Asam Basa', currentCase.question, opt, currentCase.correct, isCorrect);

    if (isCorrect) {
      soundEngine.playSuccess();
      setCorrectCount((c) => c + 1);
      setFeedback({ ok: true, msg: 'Analisis detektif indikator tepat! Warna trayek indikator sesuai.' });
    } else {
      soundEngine.playError();
      setFeedback({
        ok: false,
        msg: `Belum tepat. Jawaban benar: "${currentCase.correct}". Gunakan Tutor AI untuk membedah trayek warnanya.`,
      });
    }
  };

  const handleNextCase = () => {
    soundEngine.playClick();
    if (caseIdx + 1 < DETECTIVE_CASES.length) {
      setCaseIdx((i) => i + 1);
      setChosenOpt(null);
      setFeedback(null);
    } else {
      const acc = Math.round((correctCount / DETECTIVE_CASES.length) * 100);
      const earned = 100 + correctCount * 35 + Math.min(30, testedCount * 3);
      onCompleteLevel(earned, acc);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#081222] pt-20 pb-8 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Virtual Lab Bench */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-700/80 bg-[#0D1C34] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Level 2 · Virtual Lab & Indicator Master
              </p>
              <h2 className="font-display text-2xl font-bold text-white mt-0.5">
                Laboratorium Uji Indikator
              </h2>
            </div>
            <div className="text-xs text-slate-300 font-mono tabular-nums">
              Uji dilakukan: {testedCount}×
            </div>
          </div>

          {/* Solution Picker */}
          <div>
            <div className="text-xs font-semibold text-slate-300 mb-2">1. Pilih Larutan Uji</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {LAB_SOLUTIONS.map((sol) => {
                const active = selectedSolution.id === sol.id;
                return (
                  <button
                    key={sol.id}
                    type="button"
                    onClick={() => handleSelectSolution(sol)}
                    className={`rounded-xl p-2.5 text-left border transition-colors cursor-pointer ${
                      active
                        ? 'bg-cyan-500/20 border-cyan-400 text-white'
                        : 'bg-[#081222] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="font-semibold text-xs sm:text-sm truncate">{sol.name}</div>
                    <div className="font-mono text-[11px] text-cyan-300 mt-0.5 truncate">{sol.formula}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* View Switcher: Macroscopic Beaker vs Microscopic Ion Motion */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-300">Tampilan Pengamatan</span>
            <div className="inline-flex rounded-lg bg-[#081222] p-1 border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setViewMode('beaker');
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  viewMode === 'beaker' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <FlaskConical className="w-3.5 h-3.5" />
                <span>Gelas Kimia</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setViewMode('ions');
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  viewMode === 'ions' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Atom className="w-3.5 h-3.5" />
                <span>Gerak Ion (Kanvas)</span>
              </button>
            </div>
          </div>

          {viewMode === 'ions' ? (
            <IonizationCanvas
              ph={selectedSolution.ph}
              mode={solutionIonMode}
              showPresetBar={false}
              compact
            />
          ) : (
            <div className="rounded-xl bg-[#081222] border border-slate-800 p-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-5 flex justify-center">
              <svg viewBox="0 0 180 190" className="w-44 h-44" aria-label="Simulasi gelas kimia dan indikator">
                {/* Pipette Drop Animation */}
                {!isStrip && (
                  <g>
                    <rect x="85" y="6" width="10" height="24" rx="3" fill="#64748B" />
                    <polygon points="87,30 93,30 90,40" fill="#94A3B8" />
                    {isDropping && (
                      <circle
                        cx="90"
                        cy="44"
                        r="4.5"
                        fill={indicatorResult.colorHex}
                        className="animate-drop-fall"
                      />
                    )}
                  </g>
                )}

                {/* Litmus / Universal Strip */}
                {isStrip && (
                  <g>
                    <rect
                      x="80"
                      y="28"
                      width="20"
                      height="95"
                      rx="3"
                      fill={selectedIndicator === 'lakmus_biru' ? '#2563EB' : selectedIndicator === 'lakmus_merah' ? '#DC2626' : '#FDE047'}
                      stroke="#E2E8F0"
                      strokeWidth="1"
                    />
                    <rect
                      x="80"
                      y="86"
                      width="20"
                      height="37"
                      rx="2"
                      fill={indicatorResult.stripColorHex || indicatorResult.colorHex}
                    />
                  </g>
                )}

                {/* Beaker Glass */}
                <path
                  d="M42 62 L42 158 Q42 170 54 170 L126 170 Q138 170 138 158 L138 62"
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="3"
                />
                <path d="M36 62 L144 62" stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />

                {/* Liquid Fill */}
                <path
                  d="M45 96 L45 157 Q45 167 55 167 L125 167 Q135 167 135 157 L135 96 Z"
                  fill={liquidColor}
                  fillOpacity={isStrip ? 0.25 : 0.72}
                  style={{ transition: 'fill 300ms ease, fill-opacity 300ms ease' }}
                />

                {/* Animated Bubbles */}
                <circle cx="68" cy="145" r="3" fill="#FFFFFF" fillOpacity="0.45" className="animate-bubble-rise" />
                <circle
                  cx="108"
                  cy="150"
                  r="2.5"
                  fill="#FFFFFF"
                  fillOpacity="0.4"
                  className="animate-bubble-rise"
                  style={{ animationDelay: '0.8s' }}
                />

                {/* Graduation Marks */}
                <line x1="48" y1="112" x2="60" y2="112" stroke="#CBD5E1" strokeOpacity="0.4" strokeWidth="1.5" />
                <line x1="48" y1="134" x2="64" y2="134" stroke="#CBD5E1" strokeOpacity="0.4" strokeWidth="1.5" />
                <line x1="48" y1="154" x2="58" y2="154" stroke="#CBD5E1" strokeOpacity="0.4" strokeWidth="1.5" />
              </svg>
            </div>

            <div className="sm:col-span-7 space-y-2.5">
              <div className="flex items-center gap-2">
                <span
                  className="w-4 h-4 rounded-full border border-white/40 shrink-0"
                  style={{ backgroundColor: indicatorResult.colorHex }}
                  aria-hidden="true"
                />
                <span className="font-display font-bold text-base text-white">
                  {indicatorResult.colorLabel}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {indicatorResult.explanation}
              </p>
              <div className="rounded-lg bg-[#0D1C34] border border-slate-700/70 p-2.5 text-xs space-y-1">
                <div className="text-slate-300">
                  <strong className="text-white">{selectedSolution.name}</strong> · {selectedSolution.category} (pH{' '}
                  <span className="font-mono text-cyan-300">{selectedSolution.ph.toFixed(1)}</span>)
                </div>
                <div className="text-slate-400">{selectedSolution.ionization}</div>
              </div>
            </div>
          </div>
          )}

          {/* Indicator Picker */}
          <div>
            <div className="text-xs font-semibold text-slate-300 mb-2">2. Celupkan / Teteskan Indikator</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {INDICATORS.map((ind) => {
                const active = selectedIndicator === ind.id;
                return (
                  <button
                    key={ind.id}
                    type="button"
                    onClick={() => handleSelectIndicator(ind.id)}
                    className={`rounded-xl p-2.5 text-left border transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-500/20 border-emerald-400 text-white'
                        : 'bg-[#081222] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-xs">
                      <Droplets className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                      <span className="truncate">{ind.label}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{ind.short}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Indicator Detective Challenge */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-700/80 bg-[#0D1C34] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs mb-3">
              <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-emerald-300">
                <FlaskConical className="w-4 h-4" />
                Detektif Indikator
              </span>
              <span className="font-mono text-slate-400 tabular-nums">
                Kasus {caseIdx + 1}/{DETECTIVE_CASES.length}
              </span>
            </div>

            <div className="rounded-xl bg-[#081222] border border-slate-800 p-4 mb-4">
              <div className="text-xs font-semibold text-cyan-300">{currentCase.sampleName}</div>
              <div className="mt-1.5 font-mono text-xs text-slate-200 leading-relaxed">
                {currentCase.clues}
              </div>
            </div>

            <p className="text-sm font-semibold text-white leading-relaxed">{currentCase.question}</p>

            <div className="mt-3 space-y-2">
              {currentCase.options.map((opt) => {
                const chosen = chosenOpt === opt;
                const isRight = opt === currentCase.correct;
                let style = 'bg-[#081222] border-slate-700 text-slate-200 hover:border-cyan-400';
                if (chosenOpt !== null) {
                  if (isRight) style = 'bg-emerald-500/20 border-emerald-400 text-emerald-200';
                  else if (chosen) style = 'bg-rose-500/20 border-rose-400 text-rose-200';
                  else style = 'bg-[#081222] border-slate-800 text-slate-500';
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={chosenOpt !== null}
                    onClick={() => handleAnswerCase(opt)}
                    className={`w-full text-left rounded-lg border px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${style}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {feedback && (
              <div
                className={`mt-4 rounded-lg p-3 text-xs border ${
                  feedback.ok
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                    : 'bg-rose-500/10 border-rose-500/40 text-rose-200'
                }`}
              >
                <p>{feedback.msg}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {!feedback.ok && (
                    <button
                      type="button"
                      onClick={() =>
                        onAskTutor({
                          topic: 'Indikator Asam Basa',
                          question: `${currentCase.clues} — ${currentCase.question}`,
                          studentAnswer: chosenOpt || '',
                          correctAnswer: currentCase.correct,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500/20 border border-cyan-400/50 px-2.5 py-1 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30 cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>Tanya Tutor AI</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleNextCase}
                    className="inline-flex items-center gap-1.5 rounded-md bg-cyan-400 hover:bg-cyan-300 px-3 py-1.5 text-xs font-bold text-slate-950 cursor-pointer ml-auto"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {caseIdx + 1 < DETECTIVE_CASES.length ? 'Kasus Berikutnya' : 'Selesaikan Level 2'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-800 text-xs text-slate-400">
            Tips Lab: Lakmus merah berubah biru hanya pada basa, sedangkan Fenolftalein berubah merah muda di atas pH 8,2.
          </div>
        </div>
      </div>
    </div>
  );
};
