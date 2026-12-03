import React from 'react';
import { CheckCircle2, Crosshair, Lock, Play, ShieldAlert, Sliders, Sparkles } from 'lucide-react';
import { LAST_WAR_SECTORS, LastWarSector, SectorId } from '../chemistry/lastWarData';
import { PlayerProgress } from '../chemistry/progress';

export type BattleMode = 'lastwar' | 'contra';

interface AdventureMapProps {
  progress: PlayerProgress;
  battleMode: BattleMode;
  onChangeBattleMode: (mode: BattleMode) => void;
  onSelectSector: (sectorId: SectorId) => void;
  onOpenFieldLab: () => void;
  onOpenShooter: () => void;
  onOpenDashboard: () => void;
}

export const AdventureMap: React.FC<AdventureMapProps> = ({
  progress,
  battleMode,
  onChangeBattleMode,
  onSelectSector,
  onOpenFieldLab,
  onOpenShooter,
  onOpenDashboard,
}) => {
  const isUnlocked = (sector: LastWarSector) => sector.id <= progress.highestUnlockedLevel;

  const isCompleted = (sectorId: SectorId) => progress.completedLevels.includes(sectorId);
  const completedSectorCount = progress.completedLevels.filter((id) => id <= 5).length;

  return (
    <section
      aria-label="Peta Sektor Operasi Kimia Asam Basa"
      className="relative min-h-dvh lg:h-dvh lg:overflow-hidden w-full bg-[#081222] pt-12 pb-2.5 px-3 sm:px-5 flex flex-col"
    >
      {/* Background Isometric Eco-Chemistry City Map */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <img
          src="/src/assets/images/adventure_map_bg_1796047745722.jpg"
          alt="Peta Kota Chemist dan sektor operasi kimia"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center opacity-55"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(8,18,34,0.34) 0%, rgba(8,18,34,0.9) 88%)',
          }}
        />
      </div>

      <div className="relative z-10 max-w-[1400px] w-full mx-auto flex-1 min-h-0 flex flex-col justify-between gap-2.5">
        {/* Header Summary & 2-Mode Arena Switcher */}
        <div className="shrink-0 flex flex-col lg:flex-row lg:items-end justify-between gap-2 pt-1">
          <div>
            <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-cyan-300">
              {battleMode === 'contra'
                ? 'Mode 2 · Run & Gun 3D ala Contra Nintendo'
                : 'Mode 1 · Pertahanan Lab 3D ala Last War'}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white mt-0.5">
              Pilih Sektor Pertempuran Kota Chemist
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {battleMode === 'contra'
                ? 'Berjalan bebas, lompat antar platform, tembak otomatis 5 senjata, dan jaga HP tetap aman!'
                : 'Terobos Gerbang Kimia (12–14 detik/soal), pecahkan tong reagen, gandakan pasukan, dan tumbangkan Boss 3D!'}
            </p>
          </div>

          <div
            role="group"
            aria-label="Pilih mode arena game"
            className="inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-[#0A172C]/95 p-1 border border-slate-700/80 self-start lg:self-auto"
          >
            <button
              type="button"
              data-testid="mode-lastwar-btn"
              onClick={() => onChangeBattleMode('lastwar')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                battleMode === 'lastwar'
                  ? 'bg-cyan-400 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              Mode 1: Last War 3D
            </button>
            <button
              type="button"
              data-testid="mode-contra-btn"
              onClick={() => onChangeBattleMode('contra')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                battleMode === 'contra'
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              Mode 2: Contra Nintendo 3D
            </button>
          </div>
        </div>

        {/* Interactive Node Map on Desktop / Responsive Grid */}
        <div className="relative flex-1 min-h-[280px] rounded-2xl border border-slate-700/70 bg-[#0B192E]/60 overflow-hidden p-3 sm:p-4 flex flex-col">
          {/* Desktop Interactive Spatial Map */}
          <div className="hidden lg:block relative w-full h-full flex-1">
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <path
                d="M 16 70 L 33 31 L 54 70 L 72 30 L 85 66"
                fill="none"
                stroke="#1E3A5F"
                strokeWidth="1.1"
                strokeDasharray="2.2 1.5"
              />
              <path
                d="M 16 70 L 33 31 L 54 70 L 72 30 L 85 66"
                fill="none"
                stroke="#22D3EE"
                strokeWidth="0.55"
                strokeOpacity="0.8"
              />
            </svg>

            {LAST_WAR_SECTORS.map((sector) => {
              const unlocked = isUnlocked(sector);
              const completed = isCompleted(sector.id);
              const isBoss = sector.id === 5;

              return (
                <button
                  key={sector.id}
                  type="button"
                  data-testid={`sector-btn-${sector.id}`}
                  disabled={!unlocked}
                  onClick={() => onSelectSector(sector.id)}
                  style={{
                    left: `${sector.mapX}%`,
                    top: `${sector.mapY}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  aria-label={`${sector.code}: ${sector.title} (${
                    completed ? 'Selesai' : unlocked ? 'Tersedia' : 'Terkunci'
                  })`}
                  className={`absolute w-52 xl:w-60 text-left rounded-xl p-2.5 xl:p-3.5 border transition-transform duration-150 ${
                    !unlocked
                      ? 'bg-[#0C172B]/95 border-slate-700/90 text-slate-400 cursor-not-allowed'
                      : completed
                        ? 'bg-[#0F273B]/95 border-emerald-400/75 text-white hover:scale-[1.03] cursor-pointer shadow-lg'
                        : isBoss
                          ? 'bg-[#201638]/95 border-amber-400/85 text-white hover:scale-[1.03] cursor-pointer shadow-lg'
                          : 'bg-[#0F2442]/95 border-cyan-400/85 text-white hover:scale-[1.03] cursor-pointer shadow-lg'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
                    <span className={isBoss ? 'text-amber-300' : completed ? 'text-emerald-300' : 'text-cyan-300'}>
                      {sector.code} · {sector.difficulty}
                    </span>
                    {completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : !unlocked ? (
                      <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    ) : isBoss ? (
                      <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                    ) : (
                      <Play className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    )}
                  </div>
                  <div className="font-display font-bold text-xs xl:text-sm mt-0.5 leading-snug">
                    {sector.title}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5 line-clamp-2 leading-snug">
                    {sector.subtitle}
                  </div>
                  <div className="mt-1.5 pt-1.5 border-t border-slate-700/60 flex items-center justify-between text-[10px] font-mono text-slate-300">
                    <span className="truncate">Boss: {sector.bossName}</span>
                    <span className="text-emerald-300 shrink-0">+{sector.xpReward} XP</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Mobile / Tablet Card Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:hidden gap-3">
            {LAST_WAR_SECTORS.map((sector) => {
              const unlocked = isUnlocked(sector);
              const completed = isCompleted(sector.id);
              const isBoss = sector.id === 5;

              return (
                <button
                  key={sector.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectSector(sector.id)}
                  className={`text-left rounded-xl p-4 border transition-colors min-h-[96px] ${
                    !unlocked
                      ? 'bg-slate-900/80 border-slate-800 text-slate-500 cursor-not-allowed opacity-75'
                      : completed
                        ? 'bg-[#0F273B]/95 border-emerald-400/70 text-white hover:bg-[#13324B] cursor-pointer'
                        : isBoss
                          ? 'bg-[#201638]/95 border-amber-400/80 text-white hover:bg-[#2A1D49] cursor-pointer'
                          : 'bg-[#0F2442]/95 border-cyan-400/80 text-white hover:bg-[#142D52] cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-medium">
                    <span className={isBoss ? 'text-amber-300' : completed ? 'text-emerald-300' : 'text-cyan-300'}>
                      {sector.code} · {sector.difficulty}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-emerald-300">
                      +{sector.xpReward} XP
                    </span>
                  </div>
                  <div className="font-display font-bold text-base mt-1">{sector.title}</div>
                  <p className="text-xs text-slate-300 mt-1">{sector.subtitle}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Unified Bottom Lab & Modes Quick-Access Dock */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-[#0A172C]/95 px-3.5 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-400 mr-1">Perlengkapan Ilmuwan:</span>
            <button
              type="button"
              data-testid="open-field-lab-btn"
              onClick={onOpenFieldLab}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/50 text-xs font-semibold text-indigo-200 transition-colors cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5 text-cyan-300" />
              <span>Lab Karakter 3D</span>
              <span className="ml-1 rounded bg-slate-900/80 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                K{progress.powerLevel ?? 1}·S{progress.staminaLevel ?? 1}
              </span>
            </button>

            <button
              type="button"
              data-testid="open-shooter-btn"
              onClick={onOpenShooter}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-xs font-bold text-slate-950 transition-colors cursor-pointer shadow-md"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>Mode Target (30 Soal)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenDashboard}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-semibold text-emerald-300 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{completedSectorCount >= 5 ? 'Unduh Sertifikat' : 'Lencana & Peringkat'}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
