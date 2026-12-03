import React from 'react';
import { Award, Play, RotateCcw, Trophy } from 'lucide-react';

interface PauseModalProps {
  onResume: () => void;
  onRestartLevel: () => void;
  onReturnMap: () => void;
  onReturnTitle: () => void;
  onResetGame: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestartLevel,
  onReturnMap,
  onReturnTitle,
  onResetGame,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0D1C34] p-6 shadow-2xl">
        <h2 id="pause-title" className="font-display text-2xl font-bold text-white">
          Permainan Dijeda
        </h2>
        <p className="mt-1.5 text-sm text-slate-300">
          Atur napas sejenak, ilmuwan. Kamu dapat melanjutkan eksperimen atau kembali ke peta misi.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex items-center justify-center gap-2 w-full rounded-lg bg-cyan-400 hover:bg-cyan-300 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>Lanjutkan Misi</span>
          </button>
          <button
            type="button"
            onClick={onRestartLevel}
            className="flex items-center justify-center gap-2 w-full rounded-lg bg-slate-800 hover:bg-slate-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Ulangi Level Ini</span>
          </button>
          <button
            type="button"
            onClick={onReturnMap}
            className="w-full rounded-lg border border-slate-700 hover:bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors cursor-pointer"
          >
            Kembali ke Peta Misi
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full rounded-lg px-4 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            Keluar ke Halaman Awal
          </button>
          <button
            type="button"
            data-testid="pause-reset-game-btn"
            onClick={onResetGame}
            className="w-full rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 px-4 py-2.5 text-xs font-semibold text-rose-200 transition-colors cursor-pointer"
          >
            Reset Game ke Awal
          </button>
        </div>
      </div>
    </div>
  );
};

interface ResetConfirmModalProps {
  isOpen: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ResetConfirmModal: React.FC<ResetConfirmModalProps> = ({
  isOpen,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-confirm-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/85 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-rose-500/45 bg-[#0D1C34] p-6 shadow-2xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-300 shrink-0">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div>
            <h2 id="reset-confirm-title" className="font-display text-xl font-bold text-white">
              Reset Game ke Awal?
            </h2>
            <p className="text-xs text-slate-400">Tindakan ini tidak dapat dibatalkan.</p>
          </div>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed">
          Skor, XP, sektor yang sudah terbuka, upgrade Lab Karakter 3D, serta Daily Streak akan diatur ulang dan permainan kembali ke halaman awal.
        </p>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            data-testid="reset-cancel-btn"
            onClick={onCancel}
            className="rounded-lg border border-slate-700 hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
          >
            Batal
          </button>
          <button
            type="button"
            data-testid="reset-confirm-btn"
            onClick={onConfirm}
            className="rounded-lg bg-rose-500 hover:bg-rose-400 px-4 py-2 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
          >
            Ya, Reset ke Awal
          </button>
        </div>
      </div>
    </div>
  );
};

export interface OutcomeSnapshot {
  kind: 'victory' | 'defeat';
  levelTitle: string;
  earnedScore: number;
  earnedXp: number;
  accuracyPercent: number;
  badgeTitle?: string;
  summaryNote: string;
  hasNextLevel: boolean;
}

interface GameOverModalProps {
  outcome: OutcomeSnapshot;
  onReplay: () => void;
  onNextOrMap: () => void;
  onOpenDashboard: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  outcome,
  onReplay,
  onNextOrMap,
  onOpenDashboard,
}) => {
  const isVictory = outcome.kind === 'victory';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="outcome-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0D1C34] p-6 sm:p-7 shadow-2xl">
        <div className="flex items-center gap-3">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center ${
              isVictory ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {outcome.levelTitle}
            </p>
            <h2 id="outcome-title" className="font-display text-2xl font-bold text-white">
              {isVictory ? 'Misi Berhasil Dituntaskan!' : 'Energi Laboratorium Habis'}
            </h2>
          </div>
        </div>

        <p className="mt-3 text-sm text-slate-300 leading-relaxed">{outcome.summaryNote}</p>

        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#081222] border border-slate-800 p-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Skor Misi</div>
            <div className="mt-1 font-mono text-xl font-bold text-cyan-300 tabular-nums">
              +{Math.round(outcome.earnedScore)}
            </div>
          </div>
          <div className="rounded-xl bg-[#081222] border border-slate-800 p-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">XP Diperoleh</div>
            <div className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
              +{Math.round(outcome.earnedXp)}
            </div>
          </div>
          <div className="rounded-xl bg-[#081222] border border-slate-800 p-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Akurasi</div>
            <div className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {Math.round(outcome.accuracyPercent)}%
            </div>
          </div>
        </div>

        {outcome.badgeTitle && (
          <div className="mt-4 flex items-center gap-2.5 rounded-xl bg-amber-500/10 border border-amber-400/30 px-3.5 py-2.5 text-xs text-amber-200">
            <Award className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Lencana terbuka: <strong className="font-semibold text-white">{outcome.badgeTitle}</strong>
            </span>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onNextOrMap}
            className="flex-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isVictory ? (outcome.hasNextLevel ? 'Lanjut Misi Berikutnya' : 'Lihat Peta & Sertifikat') : 'Coba Lagi'}
          </button>
          <button
            type="button"
            onClick={onReplay}
            className="rounded-lg bg-slate-800 hover:bg-slate-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Main Ulang
          </button>
          <button
            type="button"
            onClick={onOpenDashboard}
            className="rounded-lg border border-slate-700 hover:bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            Pusat Prestasi
          </button>
        </div>
      </div>
    </div>
  );
};
