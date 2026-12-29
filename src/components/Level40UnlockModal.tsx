import React from 'react';
import { Castle, Crown, Flag, Globe, Shield, Sparkles, Swords, Trophy, X } from 'lucide-react';
import { PlayerState } from '../game/types';

interface Level40UnlockModalProps {
  player: PlayerState;
  onOpenOwnKingdom: () => void;
  onOpenPolitics: () => void;
  onClose: () => void;
}

const UNLOCK_PILLARS = [
  {
    icon: Castle,
    accent: 'text-amber-300',
    border: 'border-amber-500/45 bg-amber-950/25',
    title: 'Vlastní království a panství',
    desc: 'Kup si vlastní pozemek, vybuduj hrad, vesnice, kovárny a střílející strážní věže a vybírej pravidelné daně.',
  },
  {
    icon: Shield,
    accent: 'text-emerald-300',
    border: 'border-emerald-500/45 bg-emerald-950/25',
    title: 'Vlastní armáda a polní hlídky',
    desc: 'Verbuj až 200 vojáků, vel čtyřem bojovým oddílům přímo v terénu a zanechávej vlastní hlídky kdekoli na mapě.',
  },
  {
    icon: Swords,
    accent: 'text-rose-300',
    border: 'border-rose-500/45 bg-rose-950/25',
    title: 'Bitvy století a obléhání 10 říší',
    desc: 'Připojuj se k živým střetům stovek vojáků, povolávej spojence válečným rohem a dobývej nepřátelská města i pevnosti.',
  },
  {
    icon: Flag,
    accent: 'text-sky-300',
    border: 'border-sky-500/45 bg-sky-950/25',
    title: 'Svoboda diplomacie a 5 velkých vítězství',
    desc: 'Ochrana dobrodruha skončila: můžeš vést válku proti temnotě, vyzvat i dobrá či neutrální království a sjednotit celý svět.',
  },
];

export const Level40UnlockModal: React.FC<Level40UnlockModalProps> = ({
  player,
  onOpenOwnKingdom,
  onOpenPolitics,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5 backdrop-blur-sm">
      <div className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-2 border-amber-500/75 bg-[#0c101b] text-slate-100 shadow-[0_0_60px_rgba(245,158,11,0.22)]">
        {/* Dramatic Golden Top Header */}
        <div className="relative border-b border-amber-500/35 bg-gradient-to-b from-amber-950/70 via-[#151318] to-[#0c101b] px-5 py-5 sm:px-7">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 rounded-lg border border-slate-700 bg-slate-900/80 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
            title="Zavřít"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col items-center text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-amber-400/80 bg-amber-500/20 text-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.35)]">
              <Crown className="h-8 w-8" />
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/45 bg-amber-950/60 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              Úroveň {player.level} dosažena · Nová éra hry
            </div>
            <h2 className="mt-2.5 font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-amber-100">
              ÉRA VLÁDCE ODEMČENA!
            </h2>
            <p className="mt-2 max-w-xl text-xs sm:text-sm text-stone-300 leading-relaxed">
              Z dobrodruha <strong className="text-amber-300">{player.name}</strong> se stává mocnost, se kterou
              musí počítat všech 10 království Přítmí. Od této chvíle můžeš budovat vlastní říši, velet armádám a
              rozhodnout válku o celý kontinent!
            </p>
          </div>
        </div>

        {/* 4 Newly Unlocked Sovereign Pillars */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {UNLOCK_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className={`rounded-xl border p-4 space-y-1.5 ${item.border}`}
                >
                  <div className={`flex items-center gap-2 text-sm font-bold ${item.accent}`}>
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.title}</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-slate-700/80 bg-slate-900/75 px-4 py-3 text-xs text-slate-300">
            <Trophy className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-amber-200">Tip pro první tah vládce:</span> Otevři{' '}
              <strong className="text-white">Království [G]</strong> a založ své panství nebo naber první vojáky,
              a poté v <strong className="text-white">Politice [P]</strong> sleduj živé Bitvy století a získej
              spojence!
            </div>
          </div>
        </div>

        {/* Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-800 bg-[#0f1422] px-5 py-4 sm:px-7">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800/90 hover:bg-slate-700 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-200 cursor-pointer"
          >
            Pokračovat do světa
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenPolitics}
              className="inline-flex items-center gap-2 rounded-lg border border-sky-500/60 bg-sky-900/70 hover:bg-sky-800 px-4 py-2.5 text-xs sm:text-sm font-bold text-sky-100 cursor-pointer"
            >
              <Globe className="h-4 w-4" />
              Mapa 10 mocností
            </button>
            <button
              type="button"
              onClick={onOpenOwnKingdom}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-[#0b0e14] shadow-lg cursor-pointer"
            >
              <Crown className="h-4 w-4" />
              Založit vlastní království
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
