import React, { useMemo, useState } from 'react';
import { Atom, BookOpen, CheckCircle2, HelpCircle } from 'lucide-react';
import { ACID_BASE_THEORIES } from '../chemistry/gameData';
import { IonSpeciesMode } from '../chemistry/ionizationSim';
import { calculateFromPh, getPhSpectrumColor } from '../chemistry/phEngine';
import { soundEngine } from '../utils/audio';
import { IonizationCanvas } from './IonizationCanvas';

interface TutorPayload {
  topic: string;
  question: string;
  studentAnswer: string;
  correctAnswer: string;
}

interface Level1ExplorerProps {
  onRecordAnswer: (
    topic: string,
    question: string,
    selectedAnswer: string,
    correctAnswer: string,
    isCorrect: boolean
  ) => void;
  onAskTutor: (payload: TutorPayload) => void;
  onCompleteLevel: (score: number, accuracy: number) => void;
}

const LEVEL1_QUIZ = [
  {
    q: 'Menurut teori Arrhenius, zat yang melepaskan ion OH⁻ dalam air disebut...',
    options: ['Asam', 'Basa', 'Garam', 'Netral'],
    correct: 'Basa',
  },
  {
    q: 'Jika pH suatu larutan digeser dari 3 ke 6, bagaimana perubahan sifat larutannya?',
    options: [
      'Keasaman meningkat 1.000 kali',
      'Keasaman berkurang, mendekati netral',
      'Larutan menjadi basa kuat',
      'Konsentrasi H⁺ bertambah besar',
    ],
    correct: 'Keasaman berkurang, mendekati netral',
  },
  {
    q: 'Pada teori Brønsted–Lowry, spesi yang bertindak sebagai donor proton (H⁺) disebut...',
    options: ['Asam Brønsted–Lowry', 'Basa Brønsted–Lowry', 'Basa Lewis', 'Pelarut netral'],
    correct: 'Asam Brønsted–Lowry',
  },
];

export const Level1Explorer: React.FC<Level1ExplorerProps> = ({
  onRecordAnswer,
  onAskTutor,
  onCompleteLevel,
}) => {
  const [ph, setPh] = useState<number>(3.0);
  const [ionMode, setIonMode] = useState<IonSpeciesMode>('ph_scale');
  const [activeTheoryId, setActiveTheoryId] = useState<'arrhenius' | 'bronsted' | 'lewis'>('arrhenius');
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [correctCount, setCorrectCount] = useState(0);

  const phResult = useMemo(() => calculateFromPh(ph), [ph]);
  const phColor = useMemo(() => getPhSpectrumColor(ph), [ph]);
  const activeTheory = ACID_BASE_THEORIES.find((t) => t.id === activeTheoryId) ?? ACID_BASE_THEORIES[0];

  const handleChangeIonMode = (nextMode: IonSpeciesMode) => {
    setIonMode(nextMode);
    if (nextMode === 'strong_acid') setPh(1.0);
    else if (nextMode === 'weak_acid') setPh(3.0);
    else if (nextMode === 'neutral') setPh(7.0);
    else if (nextMode === 'weak_base') setPh(11.0);
    else if (nextMode === 'strong_base') setPh(13.0);
  };

  const currentQ = LEVEL1_QUIZ[quizIndex];

  const handleAnswer = (opt: string) => {
    if (selectedOpt !== null) return;
    setSelectedOpt(opt);
    const isCorrect = opt === currentQ.correct;
    onRecordAnswer('Konsep & Teori Asam Basa', currentQ.q, opt, currentQ.correct, isCorrect);

    if (isCorrect) {
      soundEngine.playSuccess();
      setCorrectCount((c) => c + 1);
      setFeedback({ ok: true, msg: 'Tepat sekali! Konsep dasar pH dan teori asam basa kamu kuat.' });
    } else {
      soundEngine.playError();
      setFeedback({
        ok: false,
        msg: `Kurang tepat. Jawaban yang benar adalah "${currentQ.correct}". Klik Tutor AI jika ingin penjelasan detail.`,
      });
    }
  };

  const handleNextQuestion = () => {
    soundEngine.playClick();
    if (quizIndex + 1 < LEVEL1_QUIZ.length) {
      setQuizIndex((i) => i + 1);
      setSelectedOpt(null);
      setFeedback(null);
    } else {
      const acc = Math.round((correctCount / LEVEL1_QUIZ.length) * 100);
      const earned = 90 + correctCount * 30;
      onCompleteLevel(earned, acc);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#081222] pt-20 pb-8 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Interactive pH & Ionization Stage */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl border border-slate-700/80 bg-[#0D1C34] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  Level 1 · pH Explorer
                </p>
                <h2 className="font-display text-2xl font-bold text-white mt-0.5">
                  Gerbang Dunia pH & Ionisasi Molekul
                </h2>
              </div>
              <div
                className="rounded-xl px-4 py-2 border border-slate-700 text-right"
                style={{ backgroundColor: '#081222' }}
              >
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Status Larutan</div>
                <div className="font-display font-bold text-base" style={{ color: phColor }}>
                  pH {ph.toFixed(1)} · {phResult.nature}
                </div>
              </div>
            </div>

            {/* Interactive pH Slider & Spectrum Bar */}
            <div className="mt-6">
              <div className="flex items-center justify-between text-xs text-slate-300 mb-2">
                <label htmlFor="ph-explorer-slider" className="font-semibold">
                  Geser Nilai pH (0 – 14)
                </label>
                <span className="font-mono tabular-nums text-cyan-300">
                  pH: {ph.toFixed(1)} · pOH: {phResult.poh.toFixed(1)}
                </span>
              </div>

              <div
                className="h-4 w-full rounded-full mb-2 border border-slate-700"
                style={{
                  background:
                    'linear-gradient(90deg, #DC2626 0%, #EA580C 16%, #F59E0B 30%, #84CC16 44%, #10B981 50%, #14B8A6 58%, #0284C7 74%, #4F46E5 88%, #7C3AED 100%)',
                }}
              />
              <input
                id="ph-explorer-slider"
                type="range"
                min={0}
                max={14}
                step={0.5}
                value={ph}
                onChange={(e) => {
                  setPh(parseFloat(e.target.value));
                  setIonMode('ph_scale');
                  soundEngine.playClick();
                }}
                className="w-full accent-cyan-400 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-1">
                <span>0 (Asam Kuat)</span>
                <span>7 (Netral)</span>
                <span>14 (Basa Kuat)</span>
              </div>
            </div>

            {/* Live Canvas Molecular Ionization & Thermal Motion Visualizer */}
            <div className="mt-6 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <Atom className="w-4 h-4 text-cyan-400" />
                <span>Simulasi Kanvas Pergerakan & Ionisasi Larutan</span>
              </div>

              <IonizationCanvas
                ph={ph}
                mode={ionMode}
                onChangeMode={handleChangeIonMode}
              />

              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                <div className="rounded-lg bg-[#081222] p-2.5 border border-slate-800">
                  <div className="text-[10px] text-slate-400">[H⁺]</div>
                  <div className="text-rose-300 font-semibold mt-0.5">
                    {phResult.hPlus.toExponential(1)} M
                  </div>
                </div>
                <div className="rounded-lg bg-[#081222] p-2.5 border border-slate-800">
                  <div className="text-[10px] text-slate-400">[OH⁻]</div>
                  <div className="text-sky-300 font-semibold mt-0.5">
                    {phResult.ohMinus.toExponential(1)} M
                  </div>
                </div>
                <div className="rounded-lg bg-[#081222] p-2.5 border border-slate-800">
                  <div className="text-[10px] text-slate-400">pH</div>
                  <div className="text-white font-semibold mt-0.5">{phResult.ph.toFixed(1)}</div>
                </div>
                <div className="rounded-lg bg-[#081222] p-2.5 border border-slate-800">
                  <div className="text-[10px] text-slate-400">pOH</div>
                  <div className="text-emerald-300 font-semibold mt-0.5">{phResult.poh.toFixed(1)}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Theory & Unlock Challenge Column */}
        <div className="lg:col-span-5 space-y-5">
          {/* 3 Acid-Base Theories */}
          <div className="rounded-2xl border border-slate-700/80 bg-[#0D1C34] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3">
              <BookOpen className="w-4 h-4" />
              <span>3 Teori Asam & Basa</span>
            </div>

            <div className="flex gap-1.5 bg-[#081222] p-1 rounded-lg border border-slate-800" role="tablist">
              {ACID_BASE_THEORIES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTheoryId === t.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveTheoryId(t.id);
                  }}
                  className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    activeTheoryId === t.id
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t.name.replace('Teori ', '')}
                </button>
              ))}
            </div>

            <div className="mt-4 space-y-2.5 text-xs sm:text-sm">
              <div className="text-slate-400 text-xs">
                {activeTheory.name} ({activeTheory.year})
              </div>
              <div className="rounded-lg bg-[#081222] border border-slate-800 p-3">
                <span className="font-semibold text-rose-300">Asam: </span>
                <span className="text-slate-200">{activeTheory.acidDef}</span>
              </div>
              <div className="rounded-lg bg-[#081222] border border-slate-800 p-3">
                <span className="font-semibold text-sky-300">Basa: </span>
                <span className="text-slate-200">{activeTheory.baseDef}</span>
              </div>
              <div className="rounded-lg bg-[#081222] border border-slate-800 p-2.5 font-mono text-xs text-emerald-300 overflow-x-auto">
                {activeTheory.equation}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{activeTheory.highlightNote}</p>
            </div>
          </div>

          {/* Gate Quiz to Complete Level 1 */}
          <div className="rounded-2xl border border-slate-700/80 bg-[#0D1C34] p-5">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold uppercase tracking-wider text-emerald-300">
                Uji Pemahaman Gerbang pH
              </span>
              <span className="font-mono text-slate-400 tabular-nums">
                Soal {quizIndex + 1}/{LEVEL1_QUIZ.length}
              </span>
            </div>

            <p className="text-sm font-semibold text-white leading-relaxed">{currentQ.q}</p>

            <div className="mt-3 space-y-2">
              {currentQ.options.map((opt) => {
                const chosen = selectedOpt === opt;
                const isRight = opt === currentQ.correct;
                let style = 'bg-[#081222] border-slate-700 text-slate-200 hover:border-cyan-400';
                if (selectedOpt !== null) {
                  if (isRight) style = 'bg-emerald-500/20 border-emerald-400 text-emerald-200';
                  else if (chosen) style = 'bg-rose-500/20 border-rose-400 text-rose-200';
                  else style = 'bg-[#081222] border-slate-800 text-slate-500';
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={selectedOpt !== null}
                    onClick={() => handleAnswer(opt)}
                    className={`w-full text-left rounded-lg border px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${style}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {feedback && (
              <div
                className={`mt-3 rounded-lg p-3 text-xs border ${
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
                          topic: 'Konsep & Teori Asam Basa',
                          question: currentQ.q,
                          studentAnswer: selectedOpt || '',
                          correctAnswer: currentQ.correct,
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
                    onClick={handleNextQuestion}
                    className="inline-flex items-center gap-1.5 rounded-md bg-cyan-400 hover:bg-cyan-300 px-3 py-1.5 text-xs font-bold text-slate-950 cursor-pointer ml-auto"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{quizIndex + 1 < LEVEL1_QUIZ.length ? 'Soal Berikutnya' : 'Selesaikan Level 1'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
