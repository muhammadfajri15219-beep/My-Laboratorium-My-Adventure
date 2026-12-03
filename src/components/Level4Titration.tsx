import React, { useMemo, useState } from 'react';
import { CheckCircle2, Droplet, HelpCircle, RotateCcw } from 'lucide-react';
import { calculateTitrationState, TitrationConfig } from '../chemistry/phEngine';
import { soundEngine } from '../utils/audio';

interface Level4TitrationProps {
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

const TITRATION_SCENARIOS: Array<{
  id: string;
  label: string;
  config: TitrationConfig;
  molarityOptions: string[];
  correctMolarity: string;
}> = [
  {
    id: 'hcl_naoh',
    label: 'HCl (Asam Kuat) + NaOH 0,10 M',
    config: {
      analyteFormula: 'HCl',
      analyteName: 'Asam Klorida (Sampel 25 mL)',
      analyteType: 'strong_acid',
      analyteMolarity: 0.08,
      analyteVolumeMl: 25,
      analyteValence: 1,
      titrantFormula: 'NaOH',
      titrantMolarity: 0.1,
      titrantValence: 1,
    },
    molarityOptions: ['0,06 M', '0,08 M', '0,10 M', '0,12 M'],
    correctMolarity: '0,08 M',
  },
  {
    id: 'ch3cooh_naoh',
    label: 'CH₃COOH (Asam Lemah) + NaOH 0,10 M',
    config: {
      analyteFormula: 'CH₃COOH',
      analyteName: 'Asam Asetat (Sampel 25 mL)',
      analyteType: 'weak_acid',
      analyteMolarity: 0.12,
      analyteVolumeMl: 25,
      analyteValence: 1,
      ka: 1.8e-5,
      titrantFormula: 'NaOH',
      titrantMolarity: 0.1,
      titrantValence: 1,
    },
    molarityOptions: ['0,08 M', '0,10 M', '0,12 M', '0,15 M'],
    correctMolarity: '0,12 M',
  },
];

export const Level4Titration: React.FC<Level4TitrationProps> = ({
  onRecordAnswer,
  onAskTutor,
  onCompleteLevel,
}) => {
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [addedMl, setAddedMl] = useState(0);
  const [isDripping, setIsDripping] = useState(false);
  const [selectedMolarity, setSelectedMolarity] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const scenario = TITRATION_SCENARIOS[scenarioIdx];
  const state = useMemo(
    () => calculateTitrationState(scenario.config, addedMl),
    [scenario, addedMl]
  );

  // Build SVG titration curve points up to current addedMl
  const curvePoints = useMemo(() => {
    const maxVol = 40;
    const pts: string[] = [];
    const steps = Math.max(1, Math.round(addedMl * 2));
    for (let i = 0; i <= steps; i++) {
      const v = (i / 2);
      if (v > addedMl) break;
      const s = calculateTitrationState(scenario.config, v);
      const x = 36 + (v / maxVol) * 280;
      const y = 166 - (s.ph / 14) * 140;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [scenario, addedMl]);

  const addTitrant = (delta: number) => {
    soundEngine.playDrop();
    setIsDripping(true);
    setAddedMl((prev) => Math.min(40, Math.round((prev + delta) * 10) / 10));
    window.setTimeout(() => setIsDripping(false), 380);
  };

  const handleResetBurette = () => {
    soundEngine.playClick();
    setAddedMl(0);
    setSelectedMolarity(null);
    setFeedback(null);
  };

  const handleSwitchScenario = (idx: number) => {
    soundEngine.playClick();
    setScenarioIdx(idx);
    setAddedMl(0);
    setSelectedMolarity(null);
    setFeedback(null);
  };

  const handleSubmitMolarity = (opt: string) => {
    if (selectedMolarity !== null) return;
    setSelectedMolarity(opt);
    const questionText = `Titrasi 25 mL ${scenario.config.analyteFormula} dengan NaOH 0,10 M mencapai titik ekuivalen pada ${state.equivalenceVolumeMl} mL. Berapa molaritas ${scenario.config.analyteFormula}?`;
    const isCorrect = opt === scenario.correctMolarity;
    onRecordAnswer('Titrasi Asam Basa', questionText, opt, scenario.correctMolarity, isCorrect);

    if (isCorrect) {
      soundEngine.playSuccess();
      setFeedback({
        ok: true,
        msg: `Benar! Ma = (Mb × Vb) / Va = (0,10 × ${state.equivalenceVolumeMl}) / 25 = ${scenario.correctMolarity}.`,
      });
    } else {
      soundEngine.playError();
      setFeedback({
        ok: false,
        msg: `Kurang tepat. Titik ekuivalen tercapai pada ${state.equivalenceVolumeMl} mL NaOH, sehingga Ma = ${scenario.correctMolarity}.`,
      });
    }
  };

  const buretteFillHeight = Math.max(8, 100 - (addedMl / 40) * 86);
  const currentDotX = 36 + (addedMl / 40) * 280;
  const currentDotY = 166 - (state.ph / 14) * 140;

  return (
    <div className="min-h-screen w-full bg-[#081222] pt-20 pb-8 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Burette + Erlenmeyer Flask Simulation */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-700/80 bg-[#0D1C34] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Level 4 · Titration Challenge
              </p>
              <h2 className="font-display text-2xl font-bold text-white mt-0.5">
                Simulasi Titrasi Asam Basa
              </h2>
            </div>

            <div className="flex gap-1.5">
              {TITRATION_SCENARIOS.map((sc, idx) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleSwitchScenario(idx)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    scenarioIdx === idx
                      ? 'bg-cyan-400 border-cyan-300 text-slate-950'
                      : 'bg-[#081222] border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  Sampel {idx + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center rounded-xl bg-[#081222] border border-slate-800 p-4">
            {/* Burette + Flask SVG */}
            <div className="sm:col-span-5 flex justify-center">
              <svg viewBox="0 0 180 260" className="w-44 h-60" aria-label="Simulasi buret dan labu Erlenmeyer titrasi">
                {/* Stand Pole */}
                <rect x="20" y="12" width="6" height="236" rx="2" fill="#475569" />
                <rect x="12" y="242" width="145" height="8" rx="3" fill="#334155" />
                <rect x="26" y="54" width="54" height="5" fill="#64748B" />

                {/* Burette Tube */}
                <rect x="82" y="14" width="16" height="114" rx="2" fill="#0F172A" stroke="#94A3B8" strokeWidth="2" />
                <rect
                  x="84"
                  y={14 + (108 - buretteFillHeight)}
                  width="12"
                  height={buretteFillHeight}
                  fill="#38BDF8"
                  fillOpacity="0.65"
                />
                {/* Burette Tip & Stopcock */}
                <polygon points="86,128 94,128 90,144" fill="#94A3B8" />
                <rect x="76" y="124" width="28" height="4" rx="2" fill="#22D3EE" />

                {/* Falling Drop */}
                {isDripping && (
                  <circle cx="90" cy="146" r="3.5" fill="#38BDF8" className="animate-drop-fall" />
                )}

                {/* Erlenmeyer Flask */}
                <path
                  d="M78 168 L78 186 L46 232 Q42 240 52 240 L128 240 Q138 240 134 232 L102 186 L102 168 Z"
                  fill="#0F172A"
                  stroke="#CBD5E1"
                  strokeWidth="2.5"
                />
                <path
                  d="M64 206 L49 230 Q46 237 54 237 L126 237 Q134 237 131 230 L116 206 Z"
                  fill={state.indicatorColorHex}
                  style={{ transition: 'fill 250ms ease' }}
                />
              </svg>
            </div>

            {/* Live Titration Telemetry & Burette Controls */}
            <div className="sm:col-span-7 space-y-3">
              <div className="text-xs text-slate-300">
                Analit: <strong className="text-white">{scenario.config.analyteName}</strong> + Indikator PP
                <br />
                Titran Buret: <strong className="text-cyan-300">{scenario.config.titrantFormula} {scenario.config.titrantMolarity.toFixed(2)} M</strong>
              </div>

              <div className="grid grid-cols-2 gap-2 font-mono tabular-nums">
                <div className="rounded-lg bg-[#0D1C34] border border-slate-800 p-2.5">
                  <div className="text-[10px] text-slate-400">Volume NaOH</div>
                  <div className="text-lg font-bold text-cyan-300">{addedMl.toFixed(1)} mL</div>
                </div>
                <div className="rounded-lg bg-[#0D1C34] border border-slate-800 p-2.5">
                  <div className="text-[10px] text-slate-400">pH Campuran</div>
                  <div className="text-lg font-bold text-white">{state.ph.toFixed(2)}</div>
                </div>
              </div>

              <div className="rounded-lg bg-[#0D1C34] border border-slate-800 p-2.5 text-xs">
                <div className="font-semibold text-white">{state.indicatorColorLabel}</div>
                <div className="text-slate-400 mt-0.5">{state.phaseLabel}</div>
                <div className="text-[11px] text-cyan-300/90 mt-1">
                  Tips: PP berubah merah muda tepat setelah melewati titik ekuivalen (pH ≥ 8,2).
                </div>
              </div>

              {/* Stopcock Controls */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => addTitrant(0.2)}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-xs font-mono font-semibold text-cyan-200 cursor-pointer"
                >
                  +0,2 mL (Tetes)
                </button>
                <button
                  type="button"
                  onClick={() => addTitrant(1)}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-xs font-mono font-semibold text-cyan-200 cursor-pointer"
                >
                  +1,0 mL
                </button>
                <button
                  type="button"
                  onClick={() => addTitrant(5)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-mono font-semibold text-slate-200 cursor-pointer"
                >
                  +5,0 mL
                </button>
                <button
                  type="button"
                  onClick={handleResetBurette}
                  aria-label="Reset buret titrasi"
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 cursor-pointer inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>

              <div>
                <label htmlFor="titration-vol-slider" className="sr-only">
                  Atur volume titran NaOH
                </label>
                <input
                  id="titration-vol-slider"
                  type="range"
                  min={0}
                  max={40}
                  step={0.2}
                  value={addedMl}
                  onChange={(e) => setAddedMl(parseFloat(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Titration Curve & Concentration Challenge */}
        <div className="lg:col-span-5 space-y-5">
          {/* Live Titration Curve SVG */}
          <div className="rounded-2xl border border-slate-700/80 bg-[#0D1C34] p-5">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold uppercase tracking-wider text-cyan-300">
                Kurva Titrasi (pH vs Volume NaOH)
              </span>
              <span className="font-mono text-slate-400">0–40 mL</span>
            </div>

            <svg viewBox="0 0 340 190" className="w-full h-44 rounded-lg bg-[#081222] border border-slate-800">
              {/* Grid lines */}
              {[0, 7, 14].map((p) => {
                const y = 166 - (p / 14) * 140;
                return (
                  <g key={p}>
                    <line x1="36" y1={y} x2="316" y2={y} stroke="#1E293B" strokeDasharray="3 3" />
                    <text x="12" y={y + 4} fill="#94A3B8" fontSize="9" fontFamily="monospace">
                      {p}
                    </text>
                  </g>
                );
              })}

              {/* Axes */}
              <line x1="36" y1="22" x2="36" y2="166" stroke="#475569" strokeWidth="1.5" />
              <line x1="36" y1="166" x2="316" y2="166" stroke="#475569" strokeWidth="1.5" />
              {[0, 10, 20, 30, 40].map((v) => {
                const x = 36 + (v / 40) * 280;
                return (
                  <text key={v} x={x} y="177" textAnchor="middle" fill="#64748B" fontSize="8" fontFamily="monospace">
                    {v}
                  </text>
                );
              })}
              <text x="176" y="187" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
                Volume NaOH (mL)
              </text>

              {/* Curve Polyline */}
              {curvePoints && (
                <polyline
                  fill="none"
                  stroke="#22D3EE"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={curvePoints}
                />
              )}

              {/* Current Point */}
              <circle cx={currentDotX} cy={currentDotY} r="4.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.5" />
            </svg>
          </div>

          {/* Concentration Question */}
          <div className="rounded-2xl border border-slate-700/80 bg-[#0D1C34] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300 mb-2">
              <Droplet className="w-4 h-4" />
              <span>Hitung Konsentrasi Analit</span>
            </div>

            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              Amati lonjakan pH & warna merah muda pada kurva! Volume titik ekuivalen tercapai pada{' '}
              <strong className="text-cyan-300 font-mono">
                {addedMl >= state.equivalenceVolumeMl - 0.5 ? `${state.equivalenceVolumeMl} mL` : '(titrasi hingga warna merah muda)'}
              </strong>
              . Berapakah molaritas <strong className="text-white">{scenario.config.analyteFormula} 25 mL</strong>?
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2">
              {scenario.molarityOptions.map((opt) => {
                const chosen = selectedMolarity === opt;
                const isRight = opt === scenario.correctMolarity;
                let style = 'bg-[#081222] border-slate-700 text-slate-200 hover:border-cyan-400';
                if (selectedMolarity !== null) {
                  if (isRight) style = 'bg-emerald-500/20 border-emerald-400 text-emerald-200';
                  else if (chosen) style = 'bg-rose-500/20 border-rose-400 text-rose-200';
                  else style = 'bg-[#081222] border-slate-800 text-slate-500';
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={selectedMolarity !== null}
                    onClick={() => handleSubmitMolarity(opt)}
                    className={`rounded-lg border px-3 py-2.5 text-sm font-mono font-semibold transition-colors cursor-pointer disabled:cursor-default ${style}`}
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
                          topic: 'Titrasi Asam Basa',
                          question: `25 mL ${scenario.config.analyteFormula} dititrasi dengan NaOH 0,10 M dengan titik ekuivalen ${state.equivalenceVolumeMl} mL. Hitung molaritas analit.`,
                          studentAnswer: selectedMolarity || '',
                          correctAnswer: scenario.correctMolarity,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500/20 border border-cyan-400/50 px-2.5 py-1 text-xs font-semibold text-cyan-200 cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>Tanya Tutor AI</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onCompleteLevel(feedback.ok ? 300 : 180, feedback.ok ? 100 : 50)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-cyan-400 hover:bg-cyan-300 px-3 py-1.5 text-xs font-bold text-slate-950 cursor-pointer ml-auto"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Selesaikan Level 4</span>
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
