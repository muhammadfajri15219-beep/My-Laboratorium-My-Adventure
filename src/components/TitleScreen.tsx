import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Crosshair, Flame, FlaskConical, Gamepad2, RotateCcw, Shield, Sliders } from 'lucide-react';
import { toLocalDateKey } from '../chemistry/progress';
import { soundEngine } from '../utils/audio';

interface TitleScreenProps {
  studentName: string;
  classNameValue: string;
  dailyStreak: number;
  lastMissionDate: string | null;
  hasSavedProgress: boolean;
  onChangeName: (name: string) => void;
  onChangeClass: (cls: string) => void;
  onStart: () => void;
  onRequestReset: () => void;
}

const FEATURES = [
  {
    icon: Shield,
    title: 'Mode Last War 3D',
    desc: 'Terobos gerbang reaksi kimia berwaktu (12–14 detik), gandakan pasukan ilmuwan, dan lawan Boss 3D.',
  },
  {
    icon: Gamepad2,
    title: 'Mode Contra 3D',
    desc: 'Lompati platform tiap sektor sambil menembak otomatis dengan 5 variasi senjata kimia.',
  },
  {
    icon: Sliders,
    title: 'Lab Karakter 3D',
    desc: 'Atur gaya bertarung dan tingkatkan terus Kekuatan serta Stamina lewat tantangan kimia.',
  },
  {
    icon: Crosshair,
    title: 'Target 30 Soal & Tutor AI',
    desc: 'Uji ketepatan tembak A–E, bangun Daily Streak, dan pelajari pembahasan bersama Tutor AI.',
  },
] as const;

export const TitleScreen: React.FC<TitleScreenProps> = ({
  studentName,
  classNameValue,
  dailyStreak,
  lastMissionDate,
  hasSavedProgress,
  onChangeName,
  onChangeClass,
  onStart,
  onRequestReset,
}) => {
  const completedToday = lastMissionDate === toLocalDateKey();
  const [coverError, setCoverError] = useState(false);

  return (
    <main className="relative min-h-dvh w-full overflow-x-hidden bg-[#081222] text-slate-100 flex flex-col justify-between">
      {/* Illustrated Key-Art Backdrop */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <img
          src="/src/assets/images/title_bg_1796047746045.jpg"
          alt="Ilustrasi laboratorium kimia virtual dan Kota Chemist pada senja hari"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center opacity-55"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(105deg, rgba(8,18,34,0.96) 0%, rgba(8,18,34,0.9) 55%, rgba(8,18,34,0.82) 100%)',
          }}
        />
      </div>

      {/* Main Above-the-Fold Cover + Overview + Student Setup */}
      <div className="relative z-10 flex-1 flex items-center px-5 sm:px-8 lg:px-12 py-5 lg:py-6">
        <div className="max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Left Column: Featured Game Cover Artwork */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-4 flex flex-col"
          >
            <div
              data-testid="landing-game-cover"
              className="group relative flex-1 min-h-[340px] lg:min-h-[520px] max-h-[600px] w-full rounded-2xl overflow-hidden border border-cyan-400/35 bg-[#0D1C34] shadow-2xl"
            >
              {!coverError ? (
                <img
                  src="/src/assets/images/game_cover_art_1796224544642.jpg"
                  alt="Cover Resmi Game My Laboratorium My Adventure-Acid Base Edition"
                  referrerPolicy="no-referrer"
                  onError={() => setCoverError(true)}
                  className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
              ) : (
                <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#0F2442] via-[#0A1830] to-[#081222]">
                  <FlaskConical className="w-16 h-16 text-cyan-300 mb-3" />
                  <p className="font-display text-lg font-bold text-white">
                    My Laboratorium My Adventure-Acid Base Edition
                  </p>
                </div>
              )}

              {/* Measured Media Scrim & Cover Title Plate */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(8,18,34,0.12) 0%, rgba(8,18,34,0.18) 52%, rgba(8,18,34,0.94) 100%)',
                }}
              />
              <div className="absolute inset-x-0 bottom-0 p-5 space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-300">
                  Kota Chemist · Mode Siswa
                </div>
                <div className="font-display text-lg sm:text-xl font-extrabold text-white leading-tight text-balance">
                  My Laboratorium My Adventure
                </div>
                <div className="text-xs font-semibold text-amber-300 tracking-wide">
                  Acid Base Edition · Edisi Aksi Lab 3D
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right Column: Official Title, Feature Intro & Student Setup */}
          <div className="lg:col-span-8 flex flex-col justify-between gap-4">
            {/* Game Branding & Intro */}
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-xs text-slate-300">
                <svg viewBox="0 0 64 64" className="w-9 h-9 shrink-0" aria-hidden="true">
                  <defs>
                    <linearGradient id="flaskLiquid" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#06B6D4" />
                      <stop offset="100%" stopColor="#10B981" />
                    </linearGradient>
                  </defs>
                  <circle cx="32" cy="32" r="30" fill="#0F1F3A" stroke="#22D3EE" strokeWidth="2" />
                  <path
                    d="M25 14h14M28 14v11l-11 19a4 4 0 0 0 3.5 6h23a4 4 0 0 0 3.5-6L36 25V14"
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M20.5 39l-2.6 4.5a2 2 0 0 0 1.7 3h24.8a2 2 0 0 0 1.7-3L43.5 39H20.5z"
                    fill="url(#flaskLiquid)"
                  />
                </svg>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-semibold tracking-wider text-cyan-300 uppercase">
                    Laboratorium Kimia Virtual Kota Chemist
                  </span>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span>Explore, Experiment, Solve the Chemistry!</span>
                </div>
              </div>

              <div>
                <h1
                  data-testid="landing-game-title"
                  className="font-display text-2xl sm:text-4xl lg:text-[2.35rem] font-extrabold tracking-tight text-white leading-[1.12] text-balance"
                >
                  My Laboratorium My Adventure-Acid Base Edition
                </h1>
                <p className="mt-2 text-sm sm:text-[15px] text-slate-300 leading-relaxed max-w-3xl">
                  Pimpin pasukan ilmuwanmu melewati lima sektor Kota Chemist yang terus berubah. Jawab tantangan asam-basa dalam 10–15 detik untuk menggandakan pasukan, membuka 5 variasi tembakan kimia, dan merobohkan Boss krisis pH!
                </p>
              </div>

              {/* Feature Introduction Grid */}
              <div aria-label="Pengenalan fitur utama" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
                {FEATURES.map((feat) => {
                  const Icon = feat.icon;
                  return (
                    <div
                      key={feat.title}
                      className="rounded-xl border border-slate-700/75 bg-[#0D1C34]/85 px-3.5 py-2.5 flex items-start gap-3"
                    >
                      <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300 shrink-0 mt-0.5">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-display text-sm font-bold text-white leading-snug">
                          {feat.title}
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-300 leading-relaxed">
                          {feat.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Student Identity Setup, Daily Streak & Actions Console */}
            <div className="rounded-xl bg-[#0D1C34]/95 border border-slate-700/85 p-4 sm:p-5 space-y-3.5 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
                <div>
                  <h2 className="font-display text-base font-bold text-white">Profil Siswa</h2>
                  <p className="text-xs text-slate-400">
                    {completedToday
                      ? 'Misi hari ini sudah tuntas. Pertahankan catatan belajarmu besok!'
                      : dailyStreak > 0
                        ? 'Selesaikan 1 misi hari ini agar streak harianmu terus berlanjut.'
                        : 'Selesaikan 1 misi hari ini untuk memulai catatan streak harianmu.'}
                  </p>
                </div>
                <div
                  data-testid="title-daily-streak"
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-amber-300 shrink-0"
                >
                  <Flame className={`w-4 h-4 ${dailyStreak > 0 ? 'text-amber-400' : 'text-slate-500'}`} />
                  <span className="font-mono tabular-nums">Daily Streak: {dailyStreak} Hari</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-4">
                  <label htmlFor="player-name" className="block text-xs font-medium text-slate-300 mb-1">
                    Nama Siswa
                  </label>
                  <input
                    id="player-name"
                    type="text"
                    value={studentName}
                    onChange={(e) => onChangeName(e.target.value)}
                    placeholder="Masukkan nama lengkap"
                    maxLength={32}
                    className="w-full rounded-lg bg-[#081222] border border-slate-700 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label htmlFor="player-class" className="block text-xs font-medium text-slate-300 mb-1">
                    Kelas / Kelompok Belajar
                  </label>
                  <input
                    id="player-class"
                    type="text"
                    value={classNameValue}
                    onChange={(e) => onChangeClass(e.target.value)}
                    placeholder="Contoh: XI IPA 1 / Kelas Kimia"
                    maxLength={32}
                    className="w-full rounded-lg bg-[#081222] border border-slate-700 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div className="sm:col-span-4 flex items-center gap-2">
                  <button
                    type="button"
                    data-start="true"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      soundEngine.playSuccess();
                      onStart();
                    }}
                    className="flex-1 px-4 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 active:scale-[0.99] text-slate-950 font-display font-bold text-sm tracking-wide transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                  >
                    Mulai Misi
                  </button>

                  <button
                    type="button"
                    data-testid="reset-game-btn"
                    onClick={() => {
                      soundEngine.playClick();
                      onRequestReset();
                    }}
                    title={hasSavedProgress ? 'Reset seluruh progres permainan ke awal' : 'Reset data profil dan progres ke awal'}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-rose-500/45 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-semibold text-rose-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Game</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Single Flat Control-Hint Line */}
      <div className="relative z-10 px-5 sm:px-8 lg:px-12 py-2.5 text-xs text-slate-400">
        Enter / Spasi Mulai · M Suara · P Jeda · T Tutor Kimia AI
      </div>
    </main>
  );
};
