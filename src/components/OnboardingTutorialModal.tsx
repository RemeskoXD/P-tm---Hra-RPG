import React, { useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crown,
  Gamepad2,
  Shield,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { PlayerState } from '../game/types';

interface OnboardingTutorialModalProps {
  player: PlayerState;
  isFirstTime?: boolean;
  onComplete: () => void;
}

const CONTROL_ITEMS = [
  { keys: 'W A S D / Šipky', label: 'Pohyb hrdiny', detail: 'Na mobilu použij levý dotykový joystick.' },
  { keys: 'Levý klik / Mezerník', label: 'Útok (lze držet)', detail: 'Míříš kurzorem myši nebo směrem pohybu.' },
  { keys: 'Q  a  E', label: '2 třídní schopnosti', detail: 'Silný úder a úhyb / kouzlo podle tvé třídy.' },
  { keys: 'F', label: 'Interakce', detail: 'Mluvení s NPC, otevírání truhel, těžba a vstup do dungeonů.' },
  { keys: 'R', label: 'Rychlý lektvar', detail: 'Okamžitě doplní zdraví uprostřed boje.' },
  { keys: 'I · K · J · M', label: 'Inventář, Postava, Úkoly, Mapa', detail: 'V inventáři [I] jedním klikem seřadíš výbavu od nejhorší po nejlepší.' },
  { keys: 'G  a  P', label: 'Panství a 10 mocností', detail: 'Sleduj světovou mapu kdykoli — války, armáda a panství se odemknou na 40. úrovni!' },
];

export const OnboardingTutorialModal: React.FC<OnboardingTutorialModalProps> = ({
  player,
  isFirstTime = false,
  onComplete,
}) => {
  const [step, setStep] = useState<0 | 1 | 2>(0);

  const steps = [
    { id: 0 as const, label: '1. Příběh Přítmí', icon: BookOpen },
    { id: 1 as const, label: '2. Ovládání hry', icon: Gamepad2 },
    { id: 2 as const, label: '3. Co máš dělat', icon: Compass },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-5 backdrop-blur-sm">
      <div className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-amber-500/55 bg-[#0c101b] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-[#101625] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/45 bg-amber-950/50 text-amber-300">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold tracking-wide text-amber-200">
                Vítej ve světě Přítmí, {player.name}!
              </h2>
              <p className="text-xs text-slate-400">
                Krátký příběh, ovládání a průvodce pro tvoje první kroky
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onComplete}
            className="rounded-lg border border-slate-700 bg-slate-800/90 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
            title="Zavřít průvodce"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step Navigation Pills */}
        <div className="grid grid-cols-3 gap-2 border-b border-slate-800/80 bg-[#0e1320] px-5 py-2.5">
          {steps.map((s) => {
            const Icon = s.icon;
            const active = step === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'border-amber-400/75 bg-amber-500/15 text-amber-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{s.label}</span>
              </button>
            );
          })}
        </div>

        {/* Step Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          {step === 0 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-500/30 bg-gradient-to-br from-[#19130c] via-[#111522] to-[#0e131f] p-4 sm:p-5 space-y-3">
                <div className="text-xs font-bold uppercase tracking-widest text-amber-400">
                  Prolog · Návrat Pána zla
                </div>
                <p className="text-sm text-stone-200 leading-relaxed">
                  Po staletích křehkého míru se v temných sopkách východu probudil{' '}
                  <strong className="text-rose-300">Pán zla Malakor</strong>. Jeho černá mlha rozvrátila celý
                  kontinent a vrhla <strong className="text-amber-200">10 království</strong> — od zlatého
                  Světlohradu až po Podzemní říši a Kostlivcové království — do krvavé války o přežití.
                </p>
                <p className="text-sm text-stone-300 leading-relaxed">
                  Ty začínáš jako mladý dobrodruh v bezpečné osadě <strong className="text-emerald-300">Útočiště</strong>.
                  Svět kolem tebe mezitím žije vlastním životem: hlídky brání hranice, armády táhnou do bitev a
                  zamořená území volají po osvobození.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-3.5 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                    <Shield className="h-4 w-4" />
                    Úroveň 1 – 39 · Éra dobrodruha
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Plň úkoly, lov příšery, prozkoumávej dungeony a sbírej legendární výbavu. Dobrá a neutrální
                    království jsou tvými chráněnci — do 40. úrovně si je nemůžeš znepřátelit.
                  </p>
                </div>

                <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-3.5 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                    <Crown className="h-4 w-4" />
                    Úroveň 40+ · Éra vládce
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Jakmile dosáhneš <strong>40. úrovně</strong>, založíš vlastní panství, začneš verbovat vlastní
                    armádu, zapojíš se do Bitev století a rozhodneš osud všech 10 říší!
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <p className="text-xs sm:text-sm text-slate-300">
                Ovládání je navržené pro rychlý akční boj myší a klávesnicí i pro dotykové obrazovky:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CONTROL_ITEMS.map((c) => (
                  <div
                    key={c.keys}
                    className="rounded-xl border border-slate-800 bg-slate-900/75 p-3 flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-100">{c.label}</span>
                      <span className="rounded border border-amber-500/45 bg-amber-950/50 px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-300 whitespace-nowrap">
                        {c.keys}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug">{c.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3.5">
              <p className="text-xs sm:text-sm text-slate-300">
                Nevíš, kam vyrazit jako první? Drž se tohoto osvědčeného plánu:
              </p>

              <div className="space-y-2.5">
                <div className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-3.5">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 border border-amber-400/50 font-mono-num text-xs font-extrabold text-amber-300">
                    1
                  </div>
                  <div>
                    <div className="text-xs sm:text-sm font-bold text-amber-200">
                      Promluv si v Útočišti s NPC (klávesa [F])
                    </div>
                    <p className="mt-0.5 text-xs text-slate-300 leading-relaxed">
                      Najdi <strong>Stařešinu Aldrica</strong> a místní obchodníky. Získáš úvodní příběhové úkoly,
                      zlato a první silnější zbraně.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-3.5">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 border border-emerald-400/50 font-mono-num text-xs font-extrabold text-emerald-300">
                    2
                  </div>
                  <div>
                    <div className="text-xs sm:text-sm font-bold text-emerald-200">
                      Lov nestvůry, prolézej dungeony a síli v [K] a [I]
                    </div>
                    <p className="mt-0.5 text-xs text-slate-300 leading-relaxed">
                      Vyraz z Útočiště na sever do Šeptajícího hvozdu. Za každou novou úroveň dostaneš body do
                      atributů a schopností (<strong>[K]</strong>). Lepší kořist si nasazuj v inventáři (<strong>[I]</strong>).
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-sky-500/40 bg-sky-950/20 p-3.5">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 border border-sky-400/50 font-mono-num text-xs font-extrabold text-sky-300">
                    3
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-sky-200">
                      <Swords className="h-4 w-4 text-sky-300" />
                      Dosáhni 40. úrovně a odemkni Éru vládce!
                    </div>
                    <p className="mt-0.5 text-xs text-slate-300 leading-relaxed">
                      Na <strong>40. úrovni</strong> se otevře druhá polovina hry: vlastní království se stavbami a
                      daněmi, verbování armády, zanechávání hlídek na mapě, Bitvy století a války o všech 10 říší!
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-800 bg-[#101625] px-5 py-3.5">
          <button
            type="button"
            onClick={onComplete}
            className="text-xs font-semibold text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            {isFirstTime ? 'Přeskočit úvod' : 'Zavřít'}
          </button>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s > 0 ? ((s - 1) as 0 | 1 | 2) : 0))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
                Zpět
              </button>
            )}

            {step < 2 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s < 2 ? ((s + 1) as 0 | 1 | 2) : 2))}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-500 hover:bg-amber-400 px-4 py-2 text-xs sm:text-sm font-extrabold text-[#0b0e14] cursor-pointer"
              >
                Další
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onComplete}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 px-5 py-2 text-xs sm:text-sm font-extrabold text-[#0b0e14] shadow-lg cursor-pointer"
              >
                <Swords className="h-4 w-4" />
                {isFirstTime ? 'Vyrazit do Přítmí!' : 'Zpět do hry'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
