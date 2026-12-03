import React, { useEffect, useState } from 'react';
import { HelpCircle, ShieldAlert, Sparkles, Users } from 'lucide-react';
import { BOSS_QUESTIONS, BossQuestion } from '../chemistry/gameData';
import { soundEngine } from '../utils/audio';

interface Level6BossBattleProps {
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
  onFinishBoss: (victory: boolean, earnedScore: number, accuracy: number) => void;
}

const FORMAT_LABELS: Record<BossQuestion['format'], string> = {
  mcq: 'Pilihan Ganda',
  true_false: 'Benar / Salah',
  classify: 'Klasifikasi Zat',
  indicator_guess: 'Tebak Warna Indikator',
  hots: 'Tantangan HOTS Kimia',
};

export const Level6BossBattle: React.FC<Level6BossBattleProps> = ({
  onRecordAnswer,
  onAskTutor,
  onFinishBoss,
}) => {
  const [questions, setQuestions] = useState<BossQuestion[]>(BOSS_QUESTIONS);
  const [qIdx, setQIdx] = useState(0);
  const [playerHp, setPlayerHp] = useState(3);
  const [bossHp, setBossHp] = useState(BOSS_QUESTIONS.length);
  const [combo, setCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [teamMode, setTeamMode] = useState<'solo' | 'group'>('solo');
  const [teamScores, setTeamScores] = useState<[number, number]>([0, 0]);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const currentQ = questions[qIdx];
  const activeTeam = qIdx % 2;

  useEffect(() => {
    if (selectedOpt !== null) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [qIdx, selectedOpt]);

  useEffect(() => {
    if (timeLeft === 0 && selectedOpt === null) {
      handleSelectOption('__TIMEOUT__');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, selectedOpt]);

  const handleSelectOption = (opt: string) => {
    if (selectedOpt !== null) return;
    setSelectedOpt(opt);
    const isCorrect = opt === currentQ.correctAnswer;

    onRecordAnswer(
      currentQ.topic,
      currentQ.prompt,
      opt === '__TIMEOUT__' ? '(Waktu Habis)' : opt,
      currentQ.correctAnswer,
      isCorrect
    );

    if (isCorrect) {
      soundEngine.playSuccess();
      const gained = 80 + combo * 20 + Math.round(timeLeft * 2);
      setScore((s) => s + gained);
      setCombo((c) => c + 1);
      setCorrectCount((c) => c + 1);
      setBossHp((hp) => Math.max(0, hp - 1));
      if (teamMode === 'group') {
        setTeamScores((prev) =>
          activeTeam === 0 ? [prev[0] + gained, prev[1]] : [prev[0], prev[1] + gained]
        );
      }
    } else {
      soundEngine.playError();
      setCombo(0);
      if (teamMode === 'solo') {
        setPlayerHp((hp) => Math.max(0, hp - 1));
      }
    }
  };

  const handleNextStep = () => {
    soundEngine.playClick();
    if (teamMode === 'solo' && playerHp <= 0) {
      const acc = Math.round((correctCount / Math.max(1, qIdx + 1)) * 100);
      onFinishBoss(false, score, acc);
      return;
    }

    if (qIdx + 1 < questions.length) {
      setQIdx((i) => i + 1);
      setSelectedOpt(null);
      setTimeLeft(30);
    } else {
      const acc = Math.round((correctCount / questions.length) * 100);
      onFinishBoss(true, score + 150, acc);
    }
  };

  const handleGenerateBonusQuestion = async () => {
    setGeneratingAi(true);
    setAiError(null);
    try {
      const res = await fetch('/api/quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: 'Asam Basa, Titrasi, dan Limbah Industri' }),
      });
      const rawText = await res.text();
      let data: {
        error?: string;
        prompt?: string;
        options?: string[];
        correctIndex?: number;
        explanation?: string;
      } = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch {
          data = {};
        }
      }
      if (!res.ok || !data.prompt || !Array.isArray(data.options)) {
        throw new Error(data.error || 'Gagal membuat soal HOTS tambahan.');
      }
      const newQ: BossQuestion = {
        id: `ai_${Date.now()}`,
        format: 'hots',
        topic: 'Netralisasi & Aplikasi Lingkungan',
        prompt: data.prompt,
        hint: 'Gunakan konsep kesetimbangan pH dan stoikiometri asam basa.',
        options: data.options,
        correctAnswer: data.options[data.correctIndex ?? 0] ?? data.options[0],
        explanation: data.explanation ?? 'Gunakan perhitungan stoikiometri reaksi netralisasi asam-basa.',
      };
      setQuestions((prev) => [...prev, newQ]);
      setBossHp((hp) => hp + 1);
      soundEngine.playSuccess();
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Soal AI belum dapat dibuat.');
    } finally {
      setGeneratingAi(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#081222] pt-20 pb-8 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Boss Battle Top Arena Strip */}
        <div className="rounded-2xl border border-amber-500/40 bg-[#121936] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-300">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                Final Boss · Master of Acid Base
              </div>
              <div className="font-display text-xl font-bold text-white">
                {teamMode === 'group'
                  ? `Giliran: Tim ${activeTeam === 0 ? 'Alpha' : 'Beta'}`
                  : 'Pertarungan Ujian Terpadu'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTeamMode((m) => (m === 'solo' ? 'group' : 'solo'));
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 px-3 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-cyan-300" />
              <span>{teamMode === 'solo' ? 'Ganti: Mode Tim' : 'Ganti: Mode Solo'}</span>
            </button>

            <button
              type="button"
              disabled={generatingAi}
              onClick={handleGenerateBonusQuestion}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 px-3 py-1.5 text-xs font-semibold text-cyan-200 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{generatingAi ? 'Membuat Soal...' : '+ Soal HOTS AI'}</span>
            </button>
          </div>
        </div>

        {aiError && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-4 py-2.5 text-xs text-rose-200">
            {aiError}
          </div>
        )}

        {/* Vitality / Boss HP / Timer Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono tabular-nums">
          <div className="rounded-xl bg-[#0D1C34] border border-slate-800 p-3.5">
            {teamMode === 'solo' ? (
              <>
                <div className="text-[11px] text-slate-400">Ketahanan Lab (Nyawa)</div>
                <div className="mt-1 flex items-center gap-2">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className={`inline-block w-6 h-6 rounded-md border text-center leading-6 text-xs font-bold ${
                        i < playerHp
                          ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300'
                          : 'bg-slate-900 border-slate-700 text-slate-600'
                      }`}
                    >
                      {i < playerHp ? '♥' : '×'}
                    </span>
                  ))}
                  <span className="text-xs text-slate-300 ml-1">{playerHp}/3</span>
                </div>
              </>
            ) : (
              <>
                <div className="text-[11px] text-slate-400">Skor Kompetisi Tim</div>
                <div className="mt-1 text-sm font-bold text-white">
                  Alpha: <span className="text-cyan-300">{teamScores[0]}</span> · Beta:{' '}
                  <span className="text-emerald-300">{teamScores[1]}</span>
                </div>
              </>
            )}
          </div>

          <div className="rounded-xl bg-[#0D1C34] border border-slate-800 p-3.5">
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>HP Boss Kimia</span>
              <span>
                {bossHp}/{questions.length}
              </span>
            </div>
            <div className="mt-2 h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-300"
                style={{ width: `${(bossHp / Math.max(1, questions.length)) * 100}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#0D1C34] border border-slate-800 p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[11px] text-slate-400">Batas Waktu</div>
              <div className={`text-xl font-bold ${timeLeft <= 7 ? 'text-rose-400' : 'text-cyan-300'}`}>
                {timeLeft}d
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-slate-400">Kombo · Skor</div>
              <div className="text-sm font-bold text-white">
                {combo}× · <span className="text-emerald-300">{score}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Active Question Card */}
        <div className="rounded-2xl border border-slate-700/80 bg-[#0D1C34] p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 mb-3">
            <span>
              {FORMAT_LABELS[currentQ.format]} · {currentQ.topic}
            </span>
            <span className="font-mono tabular-nums">
              Tantangan {qIdx + 1} / {questions.length}
            </span>
          </div>

          <h3 className="font-display text-lg sm:text-xl font-bold text-white leading-relaxed">
            {currentQ.prompt}
          </h3>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentQ.options.map((opt) => {
              const chosen = selectedOpt === opt;
              const isRight = opt === currentQ.correctAnswer;
              let style = 'bg-[#081222] border-slate-700 text-slate-100 hover:border-cyan-400';
              if (selectedOpt !== null) {
                if (isRight) style = 'bg-emerald-500/20 border-emerald-400 text-emerald-100';
                else if (chosen) style = 'bg-rose-500/20 border-rose-400 text-rose-100';
                else style = 'bg-[#081222] border-slate-800 text-slate-500';
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={selectedOpt !== null}
                  onClick={() => handleSelectOption(opt)}
                  className={`text-left rounded-xl border px-4 py-3.5 text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${style}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {selectedOpt !== null && (
            <div
              className={`mt-5 rounded-xl p-4 border text-xs sm:text-sm ${
                selectedOpt === currentQ.correctAnswer
                  ? 'bg-emerald-500/10 border-emerald-400/50 text-emerald-100'
                  : 'bg-rose-500/10 border-rose-400/50 text-rose-100'
              }`}
            >
              <p className="font-semibold mb-1">
                {selectedOpt === currentQ.correctAnswer
                  ? 'Serangan Tepat! Pertahanan Boss melemah.'
                  : selectedOpt === '__TIMEOUT__'
                    ? `Waktu habis! Jawaban benar: ${currentQ.correctAnswer}`
                    : `Kurang tepat. Jawaban benar: ${currentQ.correctAnswer}`}
              </p>
              <p className="text-slate-200 leading-relaxed">{currentQ.explanation}</p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {selectedOpt !== currentQ.correctAnswer && (
                  <button
                    type="button"
                    onClick={() =>
                      onAskTutor({
                        topic: currentQ.topic,
                        question: currentQ.prompt,
                        studentAnswer: selectedOpt === '__TIMEOUT__' ? 'Waktu habis' : selectedOpt,
                        correctAnswer: currentQ.correctAnswer,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 px-3 py-1.5 text-xs font-semibold text-cyan-200 cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>Minta Penjelasan Tutor AI</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleNextStep}
                  className="ml-auto rounded-lg bg-cyan-400 hover:bg-cyan-300 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
                >
                  {teamMode === 'solo' && playerHp <= 0
                    ? 'Lihat Hasil Pertarungan'
                    : qIdx + 1 < questions.length
                      ? 'Lanjut Tantangan Berikutnya'
                      : 'Klaim Kemenangan Boss'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
