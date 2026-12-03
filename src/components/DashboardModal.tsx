import React, { useMemo, useState } from 'react';
import { Award, Flame, GraduationCap, Printer, Trophy, X } from 'lucide-react';
import { BADGE_DEFINITIONS, SEEDED_CLASSMATES } from '../chemistry/gameData';
import {
  computeOverallAccuracy,
  computeTopicMastery,
  getActiveDailyStreak,
  PlayerProgress,
} from '../chemistry/progress';

interface DashboardModalProps {
  isOpen: boolean;
  progress: PlayerProgress;
  onClose: () => void;
}

export const DashboardModal: React.FC<DashboardModalProps> = ({
  isOpen,
  progress,
  onClose,
}) => {
  const [tab, setTab] = useState<'student' | 'leaderboard' | 'certificate'>('student');

  const accuracy = useMemo(() => computeOverallAccuracy(progress.answerHistory), [progress.answerHistory]);
  const mastery = useMemo(() => computeTopicMastery(progress.answerHistory), [progress.answerHistory]);

  const leaderboard = useMemo(() => {
    const entries = [
      ...SEEDED_CLASSMATES,
      {
        name: progress.studentName || 'Ilmuwan Muda',
        className: progress.className || 'XI IPA / Kimia',
        score: Math.round(progress.score),
        completedCount: progress.completedLevels.filter((id) => id <= 5).length,
        accuracy,
        isCurrentUser: true,
      },
    ];
    return entries.sort((a, b) => b.score - a.score);
  }, [progress, accuracy]);

  if (!isOpen) return null;

  const userRank = leaderboard.findIndex((e) => e.isCurrentUser) + 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dashboard-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-6"
    >
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl border border-slate-700 bg-[#0D1C34] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-800">
          <div>
            <h2 id="dashboard-title" className="font-display text-xl font-bold text-white">
              Pusat Prestasi Siswa
            </h2>
            <p className="text-xs text-slate-400">
              {progress.studentName || 'Ilmuwan Muda'} · {progress.className || 'XI IPA / Kimia'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Pusat Prestasi"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Strip */}
        <div className="px-5 pt-3 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
          {[
            { id: 'student', label: 'Dasbor Siswa', icon: Award },
            { id: 'leaderboard', label: 'Peringkat & Riwayat', icon: Trophy },
            { id: 'certificate', label: 'Sertifikat', icon: GraduationCap },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-cyan-400 text-slate-950'
                    : 'bg-[#081222] text-slate-300 hover:text-white border border-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'student' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 font-mono tabular-nums">
                <div className="rounded-xl bg-[#081222] border border-slate-800 p-3.5">
                  <div className="text-[11px] text-slate-400">Skor Total</div>
                  <div className="text-2xl font-bold text-cyan-300 mt-1">{Math.round(progress.score)}</div>
                </div>
                <div className="rounded-xl bg-[#081222] border border-slate-800 p-3.5">
                  <div className="text-[11px] text-slate-400">Sektor Tuntas</div>
                  <div className="text-2xl font-bold text-emerald-400 mt-1">
                    {progress.completedLevels.filter((id) => id <= 5).length}/5
                  </div>
                </div>
                <div className="rounded-xl bg-[#081222] border border-slate-800 p-3.5">
                  <div className="text-[11px] text-slate-400">Peringkat Kelas</div>
                  <div className="text-2xl font-bold text-amber-300 mt-1">#{userRank}</div>
                </div>
                <div className="rounded-xl bg-[#081222] border border-slate-800 p-3.5">
                  <div className="text-[11px] text-slate-400">Akurasi Jawaban</div>
                  <div className="text-2xl font-bold text-white mt-1">{accuracy}%</div>
                </div>
                <div
                  data-testid="dashboard-daily-streak"
                  className="col-span-2 sm:col-span-1 rounded-xl bg-[#081222] border border-amber-500/35 p-3.5"
                >
                  <div className="flex items-center gap-1 text-[11px] text-amber-300 font-sans font-semibold">
                    <Flame className="w-3.5 h-3.5 text-amber-400" />
                    <span>Daily Streak</span>
                  </div>
                  <div className="text-2xl font-bold text-amber-300 mt-1">
                    {getActiveDailyStreak(progress.dailyStreak ?? 0, progress.lastMissionDate ?? null)} Hari
                  </div>
                  <div className="text-[10px] font-sans text-slate-400 mt-0.5 truncate">
                    {progress.lastMissionDate ? `Terakhir: ${progress.lastMissionDate}` : 'Belum selesai'}
                  </div>
                </div>
              </div>

              {/* Topic Mastery */}
              <div className="rounded-xl bg-[#081222] border border-slate-800 p-4 space-y-3">
                <h3 className="font-display font-bold text-sm text-white">Analisis Penguasaan Materi</h3>
                <div className="space-y-2.5">
                  {mastery.map((m) => (
                    <div key={m.topic} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-200">{m.topic}</span>
                        <span className="font-mono text-slate-400 tabular-nums">
                          {m.total === 0 ? 'Belum diuji' : `${m.accuracy}% (${m.total} soal)`}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-cyan-400 transition-all"
                          style={{ width: `${m.total === 0 ? 0 : m.accuracy}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Badges */}
              <div>
                <h3 className="font-display font-bold text-sm text-white mb-2.5">Lencana Pencapaian</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {BADGE_DEFINITIONS.map((b) => {
                    const earned = progress.unlockedBadges.includes(b.id);
                    return (
                      <div
                        key={b.id}
                        className={`rounded-xl border p-3 text-xs ${
                          earned
                            ? 'bg-amber-500/10 border-amber-400/50 text-white'
                            : 'bg-[#081222] border-slate-800 text-slate-500'
                        }`}
                      >
                        <div className="font-semibold text-sm">{b.title}</div>
                        <div className="mt-0.5 text-[11px]">{b.desc}</div>
                        <div className="mt-1.5 font-mono text-[10px] uppercase">
                          {earned ? 'Tercapai' : `Syarat: ${b.criteria}`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'leaderboard' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-6 rounded-xl bg-[#081222] border border-slate-800 p-4">
                <h3 className="font-display font-bold text-sm text-white mb-3">Peringkat Kelas Kimia</h3>
                <div className="space-y-2">
                  {leaderboard.map((entry, idx) => (
                    <div
                      key={`${entry.name}-${idx}`}
                      className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs ${
                        entry.isCurrentUser
                          ? 'bg-cyan-500/20 border border-cyan-400/50 text-white'
                          : 'bg-[#0D1C34] text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono font-bold text-amber-300 w-5">#{idx + 1}</span>
                        <div>
                          <div className="font-semibold">{entry.name}</div>
                          <div className="text-[11px] text-slate-400">{entry.className}</div>
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="font-bold text-cyan-300">{entry.score}</div>
                        <div className="text-[10px] text-slate-400">{entry.completedCount}/5 sektor</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 rounded-xl bg-[#081222] border border-slate-800 p-4">
                <h3 className="font-display font-bold text-sm text-white mb-3">Riwayat Jawaban Terbaru</h3>
                {progress.answerHistory.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Belum ada riwayat jawaban. Selesaikan tantangan pada level misi untuk melihat log pembelajaranmu.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {progress.answerHistory.slice(0, 12).map((ans) => (
                      <div
                        key={ans.id}
                        className="rounded-lg bg-[#0D1C34] border border-slate-800 p-2.5 text-xs"
                      >
                        <div className="flex justify-between gap-2 text-[11px]">
                          <span className="text-slate-400">{ans.topic}</span>
                          <span className={ans.isCorrect ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                            {ans.isCorrect ? 'Benar' : 'Perlu Latihan'}
                          </span>
                        </div>
                        <div className="text-slate-200 mt-1 line-clamp-2">{ans.question}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'certificate' && (
            <div className="space-y-4">
              <div
                id="certificate-print-area"
                className="rounded-2xl border-2 border-amber-400/60 bg-slate-950 p-6 sm:p-8 text-center space-y-3"
              >
                <div className="text-xs uppercase tracking-[0.22em] text-cyan-300 font-semibold">
                  Sertifikat Penyelesaian Laboratorium Virtual
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                  My Laboratorium My Adventure-Acid Base Edition
                </h3>
                <p className="text-xs text-slate-400">Diberikan kepada ilmuwan muda:</p>
                <div className="font-display text-2xl font-bold text-amber-300">
                  {progress.studentName || 'Ilmuwan Muda'}
                </div>
                <div className="text-xs text-slate-300">
                  {progress.className || 'XI IPA / Kimia'} · Skor Akhir{' '}
                  <span className="font-mono font-bold text-cyan-300">{Math.round(progress.score)}</span> · Akurasi{' '}
                  <span className="font-mono font-bold text-emerald-300">{accuracy}%</span>
                </div>
                <p className="text-xs text-slate-300 max-w-lg mx-auto pt-2 leading-relaxed">
                  Telah menuntaskan operasi pasukan ilmuwan Kota Chemist meliputi konsep asam-basa, uji indikator, perhitungan pH/pOH, titrasi presisi, serta netralisasi limbah ({progress.completedLevels.filter((id) => id <= 5).length}/5 Sektor Tuntas).
                </p>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak / Simpan Sertifikat PDF</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
