import React from 'react';
import { Award, Bot, MapPin, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { LevelId } from '../chemistry/gameData';

interface GameHudProps {
  studentName: string;
  score: number;
  xp: number;
  completedCount: number;
  activeLevel: LevelId | 'shooter' | null;
  muted: boolean;
  onBackToMap: () => void;
  onOpenDashboard: () => void;
  onOpenTutor: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRequestReset: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  studentName,
  score,
  xp,
  completedCount,
  activeLevel,
  muted,
  onBackToMap,
  onOpenDashboard,
  onOpenTutor,
  onToggleMute,
  onPause,
  onRequestReset,
}) => {
  const inCombat = activeLevel !== null;

  return (
    <div
      className={`fixed inset-x-0 top-0 z-30 pointer-events-none ${
        inCombat ? 'px-2 sm:px-3 pt-1' : 'px-3 sm:px-5 pt-2'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        {/* Top-Left Compact Navigation & Student Status */}
        <div
          className={`pointer-events-auto flex items-center gap-2 rounded-xl border border-slate-700/80 shadow-lg ${
            inCombat ? 'px-2 py-1' : 'px-3 py-1.5'
          }`}
          style={{ backgroundColor: 'rgba(10, 22, 42, 0.92)' }}
        >
          {inCombat && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onBackToMap();
              }}
              aria-label="Kembali ke Peta Misi"
              className="flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs font-semibold text-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Peta Misi</span>
            </button>
          )}

          <div className="flex items-center gap-2.5 text-xs">
            {!inCombat && (
              <div className="hidden sm:block">
                <span className="font-semibold text-white">{studentName || 'Ilmuwan Muda'}</span>
                <span className="mx-1.5 text-slate-500">·</span>
                <span className="text-cyan-300 font-medium">Mode Siswa</span>
              </div>
            )}
            <div className="flex items-baseline gap-1">
              <span className="text-[10px] uppercase tracking-wider text-slate-400">Skor</span>
              <span className="font-mono font-semibold text-cyan-300 tabular-nums text-sm">
                {Math.round(score)}
              </span>
            </div>
            <span className="text-slate-600 hidden sm:inline">·</span>
            <div className="hidden sm:flex items-baseline gap-1">
              <span className="text-[10px] uppercase tracking-wider text-slate-400">XP</span>
              <span className="font-mono font-semibold text-emerald-400 tabular-nums text-sm">
                {Math.round(xp)}
              </span>
            </div>
            {!inCombat && (
              <>
                <span className="text-slate-600 hidden md:inline">·</span>
                <div className="hidden md:flex items-baseline gap-1">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400">Sektor</span>
                  <span className="font-mono font-semibold text-slate-100 tabular-nums text-sm">
                    {completedCount}/5
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Top-Right Compact Action Cluster */}
        <div
          className={`pointer-events-auto flex items-center gap-1 rounded-xl border border-slate-700/80 shadow-lg ${
            inCombat ? 'p-1' : 'p-1.5'
          }`}
          style={{ backgroundColor: 'rgba(10, 22, 42, 0.92)' }}
        >
          {!inCombat && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenDashboard();
              }}
              aria-label="Buka Pusat Prestasi"
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Award className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">Prestasi</span>
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenTutor();
            }}
            aria-label="Buka Tutor Kimia AI"
            className="flex items-center gap-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 px-2.5 py-1 text-xs font-semibold text-cyan-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Bot className="w-3.5 h-3.5 text-cyan-300" />
            <span className="hidden sm:inline">Tutor AI</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-reset-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onRequestReset();
            }}
            aria-label="Reset game ke awal"
            title="Reset Game ke Awal"
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-500/15 hover:text-rose-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Reset</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Nyalakan suara' : 'Bisukan suara'}
            title="Suara [M]"
            className="flex items-center justify-center w-7 h-7 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Jeda permainan"
            title="Jeda [P]"
            className="flex items-center justify-center w-7 h-7 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
