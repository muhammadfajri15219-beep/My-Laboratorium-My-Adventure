import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  HeartPulse,
  Shield,
  Sliders,
  Sparkles,
  Swords,
  X,
  XCircle,
} from 'lucide-react';
import { CharacterStance, getCharacterCombatBonuses } from '../chemistry/progress';
import { SHOOTER_QUESTION_BANK, ShooterQuestion } from '../chemistry/shooterQuestions';
import { soundEngine } from '../utils/audio';
import { CharacterLabPreview3D } from './CharacterLabPreview3D';

interface FieldLabModalProps {
  isOpen: boolean;
  powerLevel: number;
  staminaLevel: number;
  characterStance: CharacterStance;
  labCorrectCount: number;
  onChangeStance: (stance: CharacterStance) => void;
  onUpgradeAttempt: (payload: {
    stat: 'power' | 'stamina';
    topic: string;
    question: string;
    selectedAnswer: string;
    correctAnswer: string;
    isCorrect: boolean;
  }) => void;
  onClose: () => void;
}

function buildShuffledBank(): ShooterQuestion[] {
  const copy = [...SHOOTER_QUESTION_BANK];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;

const STANCE_OPTIONS: Array<{
  id: CharacterStance;
  label: string;
  badge: string;
  desc: string;
  icon: typeof Sliders;
}> = [
  {
    id: 'balanced',
    label: 'Seimbang',
    badge: 'Standar',
    desc: 'Serangan, HP, dan Perisai Buffer sesuai level latihan.',
    icon: Sliders,
  },
  {
    id: 'offense',
    label: 'Serangan',
    badge: '+15% Dmg',
    desc: 'Maksimalkan daya tembak & +1 ilmuwan awal di Last War.',
    icon: Swords,
  },
  {
    id: 'defense',
    label: 'Pertahanan',
    badge: '+25 HP · +2',
    desc: 'Perkuat ketahanan HP Contra dan perisai pasukan Last War.',
    icon: Shield,
  },
];

export const FieldLabModal: React.FC<FieldLabModalProps> = ({
  isOpen,
  powerLevel,
  staminaLevel,
  characterStance,
  labCorrectCount,
  onChangeStance,
  onUpgradeAttempt,
  onClose,
}) => {
  const [targetStat, setTargetStat] = useState<'power' | 'stamina'>('power');
  const [deck, setDeck] = useState<ShooterQuestion[]>(() => buildShuffledBank());
  const [qIdx, setQIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);

  const bonuses = useMemo(
    () => getCharacterCombatBonuses({ powerLevel, staminaLevel, characterStance }),
    [powerLevel, staminaLevel, characterStance]
  );

  if (!isOpen) return null;

  const currentQuestion = deck[qIdx % deck.length];
  const isAnswered = selectedOpt !== null;
  const isCorrect = selectedOpt === currentQuestion.correctIndex;

  const handleSelectAnswer = (optIdx: number) => {
    if (isAnswered) return;
    setSelectedOpt(optIdx);
    const correct = optIdx === currentQuestion.correctIndex;
    if (correct) soundEngine.playSuccess();
    else soundEngine.playError();

    onUpgradeAttempt({
      stat: targetStat,
      topic: currentQuestion.topic,
      question: currentQuestion.prompt,
      selectedAnswer: currentQuestion.options[optIdx],
      correctAnswer: currentQuestion.options[currentQuestion.correctIndex],
      isCorrect: correct,
    });
  };

  const handleNextQuestion = () => {
    soundEngine.playClick();
    setSelectedOpt(null);
    if (qIdx + 1 >= deck.length) {
      setDeck(buildShuffledBank());
      setQIdx(0);
    } else {
      setQIdx((prev) => prev + 1);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="field-lab-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-3 sm:p-5"
    >
      <div className="w-full max-w-5xl max-h-[93vh] overflow-y-auto rounded-2xl border border-cyan-500/35 bg-[#0D1C34] p-4 sm:p-6 shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 id="field-lab-title" className="font-display text-lg sm:text-xl font-bold text-white">
                Laboratorium Pengaturan &amp; Upgrade Karakter
              </h2>
              <p className="text-xs text-slate-400">
                Atur gaya bertarung dan tingkatkan terus Kekuatan serta Stamina ilmuwan 3D Kota Chemist.
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Tutup Lab Karakter"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Column: Real-Life 3D Character Preview, Active Stats & Stance Configuration */}
          <div className="lg:col-span-5 space-y-3">
            <CharacterLabPreview3D
              powerLevel={bonuses.powerLevel}
              staminaLevel={bonuses.staminaLevel}
              characterStance={bonuses.characterStance}
            />

            <div className="grid grid-cols-2 gap-2.5">
              <div
                data-testid="lab-power-level"
                className="rounded-xl border border-amber-400/45 bg-[#081222] p-3 space-y-1"
              >
                <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                  <span className="inline-flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5" />
                    Kekuatan
                  </span>
                  <span className="font-mono text-white">Lv. {bonuses.powerLevel}</span>
                </div>
                <div className="text-[11px] font-mono text-slate-300">
                  Serangan ×{bonuses.damageMultiplier.toFixed(2)}
                </div>
              </div>

              <div
                data-testid="lab-stamina-level"
                className="rounded-xl border border-emerald-400/45 bg-[#081222] p-3 space-y-1"
              >
                <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
                  <span className="inline-flex items-center gap-1">
                    <HeartPulse className="w-3.5 h-3.5" />
                    Stamina
                  </span>
                  <span className="font-mono text-white">Lv. {bonuses.staminaLevel}</span>
                </div>
                <div className="text-[11px] font-mono text-slate-300">
                  HP {bonuses.contraMaxHp} · Buffer +{bonuses.lastWarBonusShield}
                </div>
              </div>
            </div>

            {/* Character Stance / Build Configurator */}
            <div className="rounded-xl border border-slate-700/80 bg-[#081222] p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold uppercase tracking-wider text-cyan-300">
                  Atur Fokus Kemampuan
                </span>
                <span className="font-mono text-slate-400">
                  Pasukan Awal +{bonuses.lastWarBonusSquad}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Pilih gaya bertarung karakter">
                {STANCE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = bonuses.characterStance === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`lab-stance-${opt.id}`}
                      onClick={() => {
                        soundEngine.playClick();
                        onChangeStance(opt.id);
                      }}
                      className={`rounded-lg border p-2 text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-cyan-400/20 border-cyan-400 text-white'
                          : 'bg-[#0D1C34] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center gap-1 text-[11px] font-bold text-cyan-200">
                        <Icon className="w-3 h-3 shrink-0" />
                        <span className="truncate">{opt.label}</span>
                      </div>
                      <div className="mt-0.5 text-[10px] font-mono text-amber-300">
                        {opt.badge}
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">
                {STANCE_OPTIONS.find((o) => o.id === bonuses.characterStance)?.desc}
              </p>
            </div>

            <div className="rounded-xl bg-[#081222] border border-slate-800 px-3 py-2 flex items-center justify-between text-[11px] text-slate-300 font-mono">
              <span>Upgrade Lab Selesai</span>
              <span className="text-cyan-300 font-bold">{labCorrectCount} Soal (Tanpa Batas)</span>
            </div>
          </div>

          {/* Right Column: Target Stat Switcher & Continuous Chemistry Training Questions */}
          <div className="lg:col-span-7 rounded-xl border border-slate-700/80 bg-[#081222] p-4 space-y-3.5">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                1. Pilih Atribut yang Ingin Di-upgrade Terus
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="lab-target-power"
                  onClick={() => {
                    soundEngine.playClick();
                    setTargetStat('power');
                  }}
                  className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                    targetStat === 'power'
                      ? 'bg-amber-500/20 border-amber-400 text-white shadow'
                      : 'bg-[#0D1C34] border-slate-700 text-slate-300 hover:border-amber-400/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span className="inline-flex items-center gap-1.5 text-amber-300">
                      <Swords className="w-3.5 h-3.5" />
                      Latih Kekuatan
                    </span>
                    <span className="font-mono text-[11px]">+18% Damage/Lv</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Perkuat daya tembak di mode Last War &amp; Contra.
                  </p>
                </button>

                <button
                  type="button"
                  data-testid="lab-target-stamina"
                  onClick={() => {
                    soundEngine.playClick();
                    setTargetStat('stamina');
                  }}
                  className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                    targetStat === 'stamina'
                      ? 'bg-emerald-500/20 border-emerald-400 text-white shadow'
                      : 'bg-[#0D1C34] border-slate-700 text-slate-300 hover:border-emerald-400/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span className="inline-flex items-center gap-1.5 text-emerald-300">
                      <HeartPulse className="w-3.5 h-3.5" />
                      Latih Stamina
                    </span>
                    <span className="font-mono text-[11px]">+15 HP / +1 Buffer</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Naikkan HP maksimal &amp; perisai pertahanan pasukan.
                  </p>
                </button>
              </div>
            </div>

            {/* Active Chemistry Training Question */}
            <div className="border-t border-slate-800 pt-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-md bg-cyan-500/15 border border-cyan-400/40 px-2 py-0.5 text-[11px] font-bold text-cyan-300">
                  2. Pertanyaan Latihan #{labCorrectCount + 1} · {currentQuestion.topic}
                </span>
                <span className="text-[11px] font-mono text-amber-300">
                  Target: {targetStat === 'power' ? 'Kekuatan +1 Lv' : 'Stamina +1 Lv'} &amp; +25 XP
                </span>
              </div>

              <p className="text-sm font-bold text-white leading-snug">
                {currentQuestion.prompt}
              </p>

              <div className="space-y-1.5">
                {currentQuestion.options.map((opt, idx) => {
                  const chosen = selectedOpt === idx;
                  const rightOpt = idx === currentQuestion.correctIndex;

                  let cardStyle =
                    'bg-[#0D1C34] border-slate-700 text-slate-200 hover:border-cyan-400 cursor-pointer';
                  if (isAnswered) {
                    if (rightOpt) {
                      cardStyle = 'bg-emerald-500/20 border-emerald-400 text-emerald-100';
                    } else if (chosen) {
                      cardStyle = 'bg-rose-500/20 border-rose-400 text-rose-100';
                    } else {
                      cardStyle = 'bg-[#0D1C34]/50 border-slate-800 text-slate-500';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      data-testid={`lab-quiz-opt-${idx}`}
                      disabled={isAnswered}
                      onClick={() => handleSelectAnswer(idx)}
                      className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${cardStyle}`}
                    >
                      <span>
                        <span className="inline-block mr-2 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-cyan-300">
                          {OPTION_LETTERS[idx]}
                        </span>
                        {opt}
                      </span>
                      {isAnswered && rightOpt && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      )}
                      {isAnswered && chosen && !rightOpt && (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <div
                  data-testid="lab-quiz-feedback"
                  className={`rounded-xl border p-3 text-xs space-y-2 ${
                    isCorrect
                      ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-100'
                      : 'bg-rose-500/15 border-rose-400/50 text-rose-100'
                  }`}
                >
                  <div className="font-extrabold flex items-center justify-between gap-2">
                    <span>
                      {isCorrect
                        ? `UPGRADE BERHASIL! ${
                            targetStat === 'power'
                              ? `Kekuatan naik ke Lv. ${bonuses.powerLevel}`
                              : `Stamina naik ke Lv. ${bonuses.staminaLevel}`
                          } (+25 XP)`
                        : `Belum tepat! Jawaban benar: ${currentQuestion.options[currentQuestion.correctIndex]}`}
                    </span>
                  </div>
                  <p className="text-slate-200 leading-relaxed">{currentQuestion.explanation}</p>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      data-testid="lab-next-question"
                      onClick={handleNextQuestion}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Pertanyaan Berikutnya →</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FieldLabModal;
