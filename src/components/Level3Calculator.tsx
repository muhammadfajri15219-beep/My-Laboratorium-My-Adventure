import React, { useMemo, useState } from 'react';
import { Calculator, CheckCircle2, HelpCircle } from 'lucide-react';
import { calculateFromSpecies, formatScientific } from '../chemistry/phEngine';
import { soundEngine } from '../utils/audio';

interface Level3CalculatorProps {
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

const CALC_MISSIONS = [
  {
    q: 'Berapakah nilai pH larutan HCl 0,01 M pada suhu 25°C?',
    options: ['pH = 1', 'pH = 2', 'pH = 12', 'pH = 0,01'],
    correct: 'pH = 2',
  },
  {
    q: 'Suatu larutan basa kuat NaOH memiliki konsentrasi 0,001 M. Berapakah nilai pH-nya (pada 25°C)?',
    options: ['pH = 3', 'pH = 9', 'pH = 11', 'pH = 13'],
    correct: 'pH = 11',
  },
  {
    q: 'Jika pH air limbah pabrik adalah 4,5 pada 25°C, berapakah nilai pOH larutan tersebut?',
    options: ['pOH = 4,5', 'pOH = 7,0', 'pOH = 9,5', 'pOH = 10,5'],
    correct: 'pOH = 9,5',
  },
];

export const Level3Calculator: React.FC<Level3CalculatorProps> = ({
  onRecordAnswer,
  onAskTutor,
  onCompleteLevel,
}) => {
  const [mode, setMode] = useState<'strong_acid' | 'weak_acid' | 'strong_base' | 'weak_base'>('strong_acid');
  const [molarity, setMolarity] = useState<number>(0.01);
  const [valence, setValence] = useState<number>(1);
  const [kExponent, setKExponent] = useState<number>(5);

  const [missionIdx, setMissionIdx] = useState(0);
  const [chosenOpt, setChosenOpt] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const calc = useMemo(
    () =>
      calculateFromSpecies({
        mode,
        molarity,
        valence,
        kConstant: 1.8 * Math.pow(10, -kExponent),
      }),
    [mode, molarity, valence, kExponent]
  );

  const currentMission = CALC_MISSIONS[missionIdx];

  const handleAnswer = (opt: string) => {
    if (chosenOpt !== null) return;
    setChosenOpt(opt);
    const isCorrect = opt === currentMission.correct;
    onRecordAnswer('Perhitungan pH & pOH', currentMission.q, opt, currentMission.correct, isCorrect);

    if (isCorrect) {
      soundEngine.playSuccess();
      setCorrectCount((c) => c + 1);
      setFeedback({ ok: true, msg: 'Perhitungan logaritma dan kesetimbangan pH + pOH = 14 tepat!' });
    } else {
      soundEngine.playError();
      setFeedback({
        ok: false,
        msg: `Jawaban benar adalah "${currentMission.correct}". Coba cek langkah kalkulator di sebelah kiri atau tanya Tutor AI.`,
      });
    }
  };

  const handleNext = () => {
    soundEngine.playClick();
    if (missionIdx + 1 < CALC_MISSIONS.length) {
      setMissionIdx((i) => i + 1);
      setChosenOpt(null);
      setFeedback(null);
    } else {
      const acc = Math.round((correctCount / CALC_MISSIONS.length) * 100);
      const earned = 120 + correctCount * 45;
      onCompleteLevel(earned, acc);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#081222] pt-20 pb-8 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Interactive pH Calculator */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-700/80 bg-[#0D1C34] p-5 sm:p-6 space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Level 3 · pH Calculator
            </p>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              Kalkulator Konsentrasi & Langkah Penyelesaian
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'strong_acid', label: 'Asam Kuat' },
              { id: 'weak_acid', label: 'Asam Lemah' },
              { id: 'strong_base', label: 'Basa Kuat' },
              { id: 'weak_base', label: 'Basa Lemah' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setMode(item.id as typeof mode);
                }}
                className={`rounded-lg px-3 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                  mode === item.id
                    ? 'bg-cyan-400 border-cyan-300 text-slate-950'
                    : 'bg-[#081222] border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl bg-[#081222] border border-slate-800 p-4">
              <label htmlFor="molarity-input" className="block text-xs font-semibold text-slate-300 mb-2">
                Molaritas Larutan (M)
              </label>
              <div className="flex items-center gap-2 mb-2">
                {[0.001, 0.01, 0.05, 0.1].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setMolarity(preset);
                    }}
                    className={`px-2 py-1 rounded text-xs font-mono cursor-pointer ${
                      Math.abs(molarity - preset) < 1e-6
                        ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400/50'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <input
                id="molarity-input"
                type="number"
                min={0.0001}
                max={2}
                step={0.001}
                value={molarity}
                onChange={(e) => setMolarity(Math.max(0.0001, parseFloat(e.target.value) || 0.01))}
                className="w-full rounded-lg bg-[#0D1C34] border border-slate-700 px-3 py-2 font-mono text-sm text-white"
              />
            </div>

            {(mode === 'strong_acid' || mode === 'strong_base') ? (
              <div className="rounded-xl bg-[#081222] border border-slate-800 p-4">
                <span className="block text-xs font-semibold text-slate-300 mb-2">
                  Valensi Ion ({mode === 'strong_acid' ? 'jumlah H⁺' : 'jumlah OH⁻'})
                </span>
                <div className="flex gap-2">
                  {[1, 2].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setValence(v);
                      }}
                      className={`flex-1 rounded-lg py-2 font-mono text-sm font-bold border cursor-pointer ${
                        valence === v
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-[#0D1C34] border-slate-700 text-slate-300'
                      }`}
                    >
                      Valensi = {v}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  Contoh valensi 2: {mode === 'strong_acid' ? 'H₂SO₄' : 'Ba(OH)₂ / Ca(OH)₂'}
                </p>
              </div>
            ) : (
              <div className="rounded-xl bg-[#081222] border border-slate-800 p-4">
                <label htmlFor="k-exp-range" className="block text-xs font-semibold text-slate-300 mb-2">
                  Tetapan {mode === 'weak_acid' ? 'Ka' : 'Kb'}: 1,8 × 10⁻{kExponent}
                </label>
                <input
                  id="k-exp-range"
                  type="range"
                  min={4}
                  max={7}
                  step={1}
                  value={kExponent}
                  onChange={(e) => setKExponent(parseInt(e.target.value, 10))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-1">
                  <span>10⁻⁴</span>
                  <span>10⁻⁵</span>
                  <span>10⁻⁶</span>
                  <span>10⁻⁷</span>
                </div>
              </div>
            )}
          </div>

          {/* Calculated Readout Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
            <div className="rounded-xl bg-[#081222] border border-slate-800 p-3">
              <div className="text-[11px] text-slate-400">pH</div>
              <div className="text-2xl font-bold text-cyan-300 mt-0.5">{calc.ph.toFixed(2)}</div>
            </div>
            <div className="rounded-xl bg-[#081222] border border-slate-800 p-3">
              <div className="text-[11px] text-slate-400">pOH</div>
              <div className="text-2xl font-bold text-emerald-300 mt-0.5">{calc.poh.toFixed(2)}</div>
            </div>
            <div className="rounded-xl bg-[#081222] border border-slate-800 p-3">
              <div className="text-[11px] text-slate-400">[H⁺]</div>
              <div className="text-sm font-semibold text-rose-300 mt-1.5">
                {formatScientific(calc.hPlus)} M
              </div>
            </div>
            <div className="rounded-xl bg-[#081222] border border-slate-800 p-3">
              <div className="text-[11px] text-slate-400">[OH⁻]</div>
              <div className="text-sm font-semibold text-sky-300 mt-1.5">
                {formatScientific(calc.ohMinus)} M
              </div>
            </div>
          </div>

          {/* Step-by-Step Solution Box */}
          <div className="rounded-xl bg-[#081222] border border-slate-800 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300 mb-2">
              <Calculator className="w-4 h-4" />
              <span>Pembahasan Langkah demi Langkah (25°C)</span>
            </div>
            <ol className="space-y-1.5 text-xs sm:text-sm font-mono text-slate-200 list-decimal list-inside">
              {calc.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>
        </div>

        {/* Right Concentration Mission */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-700/80 bg-[#0D1C34] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs mb-3">
              <span className="font-semibold uppercase tracking-wider text-emerald-300">
                Misi Tantangan Konsentrasi
              </span>
              <span className="font-mono text-slate-400 tabular-nums">
                Soal {missionIdx + 1}/{CALC_MISSIONS.length}
              </span>
            </div>

            <p className="text-base font-semibold text-white leading-relaxed">{currentMission.q}</p>

            <div className="mt-4 space-y-2.5">
              {currentMission.options.map((opt) => {
                const chosen = chosenOpt === opt;
                const isRight = opt === currentMission.correct;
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
                    onClick={() => handleAnswer(opt)}
                    className={`w-full text-left rounded-lg border px-4 py-3 text-sm font-mono font-medium transition-colors cursor-pointer disabled:cursor-default ${style}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {feedback && (
              <div
                className={`mt-4 rounded-lg p-3.5 text-xs border ${
                  feedback.ok
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                    : 'bg-rose-500/10 border-rose-500/40 text-rose-200'
                }`}
              >
                <p>{feedback.msg}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {!feedback.ok && (
                    <button
                      type="button"
                      onClick={() =>
                        onAskTutor({
                          topic: 'Perhitungan pH & pOH',
                          question: currentMission.q,
                          studentAnswer: chosenOpt || '',
                          correctAnswer: currentMission.correct,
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
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 rounded-md bg-cyan-400 hover:bg-cyan-300 px-3 py-1.5 text-xs font-bold text-slate-950 cursor-pointer ml-auto"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{missionIdx + 1 < CALC_MISSIONS.length ? 'Lanjut Soal' : 'Selesaikan Level 3'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 rounded-xl bg-[#081222] border border-slate-800 p-3.5 text-xs text-slate-300 leading-relaxed">
            <strong className="text-cyan-300">Rumus Kunci:</strong> Gunakan kalkulator di sebelah kiri untuk menguji angka sebelum memilih jawaban!
          </div>
        </div>
      </div>
    </div>
  );
};
