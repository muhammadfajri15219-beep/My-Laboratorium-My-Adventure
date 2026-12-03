import React, { useState } from 'react';
import { Atom, CheckCircle2, Leaf, ShieldCheck } from 'lucide-react';
import { ECO_MISSION_CASES, EcoMissionCase } from '../chemistry/gameData';
import { getPhSpectrumColor, NeutralizerId, simulateNeutralization } from '../chemistry/phEngine';
import { soundEngine } from '../utils/audio';
import { IonizationCanvas } from './IonizationCanvas';

interface Level5EcoRescueProps {
  onRecordAnswer: (
    topic: string,
    question: string,
    selectedAnswer: string,
    correctAnswer: string,
    isCorrect: boolean
  ) => void;
  onCompleteLevel: (score: number, accuracy: number) => void;
}

const AGENTS: Array<{ id: NeutralizerId; label: string; nature: string }> = [
  { id: 'Ca(OH)2', label: 'Kapur Tohor Ca(OH)₂', nature: 'Basa kuat penetral limbah asam' },
  { id: 'CaCO3', label: 'Kapur Pertanian CaCO₃', nature: 'Garam karbonat basa ramah tanah' },
  { id: 'NaHCO3', label: 'Soda Kue NaHCO₃', nature: 'Penyangga basa lembut untuk air baku' },
  { id: 'H2SO4', label: 'Asam Sulfat Encer H₂SO₄', nature: 'Penurun pH limbah industri basa' },
  { id: 'CO2', label: 'Injeksi Gas CO₂', nature: 'Penetral basa membentuk asam karbonat' },
];

export const Level5EcoRescue: React.FC<Level5EcoRescueProps> = ({
  onRecordAnswer,
  onCompleteLevel,
}) => {
  const [caseIdx, setCaseIdx] = useState(0);
  const [selectedAgent, setSelectedAgent] = useState<NeutralizerId>('Ca(OH)2');
  const [dosage, setDosage] = useState<number>(3.0);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [lastResult, setLastResult] = useState<ReturnType<typeof simulateNeutralization> | null>(null);

  const activeCase: EcoMissionCase = ECO_MISSION_CASES[caseIdx];
  const displayPh = lastResult ? lastResult.newPh : activeCase.initialPh;
  const waterColor = getPhSpectrumColor(displayPh);
  const health = lastResult ? lastResult.ecosystemHealth : 20;

  const handleSelectCase = (idx: number) => {
    soundEngine.playClick();
    setCaseIdx(idx);
    setDosage(2.5);
    setLastResult(null);
  };

  const handleApplyTreatment = () => {
    const res = simulateNeutralization({
      initialPh: activeCase.initialPh,
      pollutantType: activeCase.pollutantType,
      neutralizer: selectedAgent,
      dosageGramsPerLiter: dosage,
      idealDose: activeCase.idealDose,
    });
    setLastResult(res);

    onRecordAnswer(
      'Netralisasi & Aplikasi Lingkungan',
      `${activeCase.title} (pH awal ${activeCase.initialPh})`,
      `${selectedAgent} dosis ${dosage.toFixed(1)}`,
      `${activeCase.recommendedAgent} dosis ~${activeCase.idealDose.toFixed(1)}`,
      res.isSuccess
    );

    if (res.isSuccess) {
      soundEngine.playSuccess();
      setSolvedIds((prev) => (prev.includes(activeCase.id) ? prev : [...prev, activeCase.id]));
    } else {
      soundEngine.playError();
    }
  };

  const canFinish = solvedIds.length >= 2;

  return (
    <div className="min-h-screen w-full bg-[#081222] pt-20 pb-8 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Environmental Scene & Probe Monitor */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-700/80 bg-[#0D1C34] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                Level 5 · Real Life Mission
              </p>
              <h2 className="font-display text-2xl font-bold text-white mt-0.5">
                Penyelamatan Lingkungan Kota Chemist
              </h2>
            </div>
            <div className="font-mono text-xs text-slate-300 tabular-nums">
              Kasus Pulih: {solvedIds.length}/{ECO_MISSION_CASES.length} (min. 2)
            </div>
          </div>

          {/* Case Selector Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ECO_MISSION_CASES.map((c, idx) => {
              const solved = solvedIds.includes(c.id);
              const active = idx === caseIdx;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelectCase(idx)}
                  className={`rounded-xl p-2.5 text-left border transition-colors cursor-pointer ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400 text-white'
                      : solved
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-100'
                        : 'bg-[#081222] border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300 truncate">
                    {solved ? 'Pulih' : `Kasus ${idx + 1}`}
                  </div>
                  <div className="text-xs font-semibold mt-0.5 line-clamp-2">{c.title}</div>
                </button>
              );
            })}
          </div>

          {/* Interactive River / Tank Visual */}
          <div className="rounded-xl bg-[#081222] border border-slate-800 p-4 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs text-cyan-300 font-medium">
                  {activeCase.sector} · {activeCase.location}
                </div>
                <h3 className="font-display text-lg font-bold text-white mt-0.5">{activeCase.title}</h3>
              </div>
              <div className="rounded-lg bg-[#0D1C34] border border-slate-700 px-3 py-1.5 text-right font-mono tabular-nums">
                <div className="text-[10px] text-slate-400">pH Terukur</div>
                <div className="text-lg font-bold" style={{ color: waterColor }}>
                  {displayPh.toFixed(1)}
                </div>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{activeCase.story}</p>

            {/* Ecosystem SVG Basin */}
            <svg viewBox="0 0 460 110" className="w-full h-24 rounded-lg border border-slate-800 bg-[#060E1B]">
              <path
                d="M0 40 Q115 26 230 40 T460 40 L460 110 L0 110 Z"
                fill={waterColor}
                fillOpacity="0.45"
                style={{ transition: 'fill 400ms ease' }}
              />
              {/* Aquatic life indicator */}
              <g opacity={health >= 70 ? 1 : 0.35}>
                <ellipse cx="140" cy="78" rx="14" ry="7" fill="#E2E8F0" />
                <polygon points="126,78 116,72 116,84" fill="#CBD5E1" />
                <ellipse cx="300" cy="72" rx="12" ry="6" fill="#A7F3D0" />
                <polygon points="288,72 279,67 279,77" fill="#6EE7B7" />
              </g>
              {/* pH Sensor Probe */}
              <rect x="224" y="6" width="12" height="58" rx="3" fill="#94A3B8" />
              <circle cx="230" cy="64" r="5" fill={waterColor} stroke="#FFFFFF" strokeWidth="1.5" />
            </svg>

            {/* Microscopic Ion Concentration Canvas */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-200">
                <Atom className="w-3.5 h-3.5 text-cyan-400" />
                <span>Visualisasi Konsentrasi Ion H⁺ & OH⁻ Sampel Air</span>
              </div>
              <IonizationCanvas
                ph={displayPh}
                showPresetBar={false}
                compact
                containerLabel={`Sampel Air ${activeCase.location} · pH ${displayPh.toFixed(1)}`}
              />
            </div>

            {/* Health & Target Bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono tabular-nums">
                <span className="text-slate-300">Kesehatan Ekosistem (Target pH 6,5–7,5)</span>
                <span className={health >= 75 ? 'text-emerald-400 font-bold' : 'text-amber-300'}>
                  {health}%
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    health >= 75 ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                  style={{ width: `${health}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Treatment Controls */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-700/80 bg-[#0D1C34] p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <Leaf className="w-4 h-4" />
              <span>Rancang Solusi Netralisasi</span>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-300 mb-2">1. Pilih Bahan Penetral</div>
              <div className="space-y-1.5">
                {AGENTS.map((agent) => (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedAgent(agent.id);
                    }}
                    className={`w-full text-left rounded-lg border px-3 py-2 transition-colors cursor-pointer ${
                      selectedAgent === agent.id
                        ? 'bg-cyan-500/20 border-cyan-400 text-white'
                        : 'bg-[#081222] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs sm:text-sm font-semibold">{agent.label}</div>
                    <div className="text-[11px] text-slate-400">{agent.nature}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-slate-300 mb-1.5">
                <label htmlFor="eco-dosage-slider" className="font-semibold">
                  2. Atur Dosis ({activeCase.unitLabel})
                </label>
                <span className="font-mono text-cyan-300 tabular-nums font-bold">
                  {dosage.toFixed(1)}
                </span>
              </div>
              <input
                id="eco-dosage-slider"
                type="range"
                min={0.5}
                max={8.0}
                step={0.1}
                value={dosage}
                onChange={(e) => setDosage(parseFloat(e.target.value))}
                className="w-full accent-emerald-400 cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={handleApplyTreatment}
              className="w-full rounded-lg bg-emerald-400 hover:bg-emerald-300 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors cursor-pointer"
            >
              Terapkan Penetral
            </button>

            {lastResult && (
              <div
                className={`rounded-xl p-3.5 text-xs border ${
                  lastResult.isSuccess
                    ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-100'
                    : 'bg-amber-500/15 border-amber-400/60 text-amber-100'
                }`}
              >
                <div className="font-bold text-sm mb-1">
                  {lastResult.status} · pH {lastResult.newPh.toFixed(1)}
                </div>
                <p className="leading-relaxed">{lastResult.feedback}</p>
                {lastResult.isSuccess && (
                  <div className="mt-2 font-mono text-[11px] text-emerald-300">
                    Reaksi: {activeCase.chemicalReaction}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-400">
              {canFinish ? 'Minimal kasus tercapai!' : 'Pulihkan min. 2 kasus untuk lulus.'}
            </span>
            <button
              type="button"
              disabled={!canFinish}
              onClick={() =>
                onCompleteLevel(200 + solvedIds.length * 45, Math.min(100, solvedIds.length * 25 + 50))
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 disabled:cursor-not-allowed px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Selesaikan Level 5</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
