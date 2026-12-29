import React, { useState } from 'react';
import { BookOpen, Play, Radio, Shield, Sparkles, Crosshair, Trash2, Upload, Bug, ShieldCheck, Info, AlertTriangle } from 'lucide-react';
import { GENERATED_ASSETS } from '../game/assets';
import { BIOME_META, HERO_CLASSES } from '../game/data';
import { HeroClassId, SaveSlotData } from '../game/types';
import { APP_VERSION_LABEL } from '../game/version';
import { HeroPortrait } from './PixelIcon';
import { PWAInstallButton } from './PWAInstallButton';
import { ReleaseInfoTab } from './ReleaseInfoModal';

interface TitleScreenProps {
  saveSlots: (SaveSlotData | null)[];
  onStartNewGame: (slotIndex: number, heroClass: HeroClassId, heroName: string) => void;
  onLoadSave: (slot: SaveSlotData) => void;
  onDeleteSave: (slotIndex: number) => void;
  onImportSave: (json: string, slotIndex: number) => void;
  onOpenCodex: () => void;
  onOpenMultiplayer: () => void;
  onOpenReleaseInfo: (tab: ReleaseInfoTab) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveSlots,
  onStartNewGame,
  onLoadSave,
  onDeleteSave,
  onImportSave,
  onOpenCodex,
  onOpenMultiplayer,
  onOpenReleaseInfo,
}) => {
  const [selectedClass, setSelectedClass] = useState<HeroClassId>('warrior');
  const [heroName, setHeroName] = useState('Hrdina');
  const [selectedSlot, setSelectedSlot] = useState<number>(() => {
    const firstEmpty = saveSlots.findIndex((s) => s === null);
    return firstEmpty >= 0 ? firstEmpty : 0;
  });
  const [importError, setImportError] = useState('');

  const activeSlotData = saveSlots[selectedSlot];

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportSave(String(reader.result || ''), selectedSlot);
        setImportError('');
      } catch {
        setImportError('Neplatný soubor uložené pozice.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="relative w-full h-full overflow-y-auto dark-scroll bg-[#090c12] text-stone-100">
      {/* Full-bleed generated pixel art key art background */}
      <div className="fixed inset-0 pointer-events-none">
        <img
          src={GENERATED_ASSETS.titleKeyArt}
          alt="Přítmí – Návrat Pána zla"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover pixelated opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090c12] via-[#090c12]/70 to-[#090c12]/45" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-8 min-h-full flex flex-col justify-between gap-6">
        {/* Top bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="font-display text-lg sm:text-xl font-bold tracking-wide text-amber-400">
              Přítmí
            </span>
            <button
              type="button"
              onClick={() => onOpenReleaseInfo('changelog')}
              title="Zobrazit novinky této verze"
              className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-amber-300 rounded transition-colors cursor-pointer"
            >
              {APP_VERSION_LABEL}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <PWAInstallButton />
            <button
              onClick={onOpenCodex}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-stone-200 bg-[#131926]/90 hover:bg-[#1c2436] border border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-amber-400" />
              Grafický kodex & Assety
            </button>
            <button
              onClick={onOpenMultiplayer}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-stone-200 bg-[#131926]/90 hover:bg-[#1c2436] border border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Radio className="w-4 h-4 text-emerald-400" />
              Online Co-op
            </button>
          </div>
        </header>

        {/* Main 2-column dark fantasy hero + start console */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start my-auto">
          {/* Left column: Title & Class Selection */}
          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-2">
              <p className="text-xs sm:text-sm text-amber-400/90 font-medium tracking-wide">
                2D Top-Down Pixelartové Akční RPG & Simulátor Království · Offline i Online Co-op/PvP
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-stone-50 leading-tight [text-wrap:balance]">
                Přítmí – Návrat Pána zla
              </h1>
              <p className="text-sm sm:text-base text-stone-300 max-w-2xl leading-relaxed">
                Prozkoumej pět temných biomů od bezpečného Útočiště až po obsidiánovou Citadelu Přítmí.
                Rozvíjej tři nezávislé třídy, těž vzácné suroviny, kovej legendární zbroj a postav se
                samotnému Pánu zla Malakorovi.
              </p>
            </div>

            {/* 3 Playable Classes */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-stone-200">
                  Zvol výchozí třídu (lze kdykoli změnit ve Svatyni)
                </h2>
                <span className="text-xs text-stone-400">Samostatné stromy schopností</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(['warrior', 'mage', 'archer'] as HeroClassId[]).map((clsId) => {
                  const cls = HERO_CLASSES[clsId];
                  const active = selectedClass === clsId;
                  const Icon = clsId === 'warrior' ? Shield : clsId === 'mage' ? Sparkles : Crosshair;
                  return (
                    <button
                      key={clsId}
                      onClick={() => setSelectedClass(clsId)}
                      className={`text-left p-3.5 rounded-lg border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#171f31]/95 border-amber-500/90 ring-1 ring-amber-500/40'
                          : 'bg-[#111622]/85 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center gap-3 mb-2">
                        <HeroPortrait heroClass={clsId} size={46} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-display font-bold text-stone-100 text-sm">
                            <Icon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span className="truncate">{cls.name}</span>
                          </div>
                          <div className="text-[11px] text-stone-400 truncate">{cls.subtitle}</div>
                        </div>
                      </div>
                      <p className="text-xs text-stone-300 leading-snug mb-2">{cls.description}</p>
                      <div className="text-[11px] font-mono-num text-stone-400 flex items-center gap-2">
                        <span>HP {cls.baseStats.maxHp}</span>
                        <span>·</span>
                        <span>MP {cls.baseStats.maxMana}</span>
                        <span>·</span>
                        <span>CRIT {cls.baseStats.critChance}%</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right column: Save Slots & Launch */}
          <div className="lg:col-span-5 bg-[#101521]/92 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-stone-100">Uložené pozice</h2>
              <label className="inline-flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Import zálohy</span>
                <input type="file" accept=".json" onChange={handleFileImport} className="hidden" />
              </label>
            </div>

            {importError && <p className="text-xs text-rose-400">{importError}</p>}

            <div className="space-y-2">
              {saveSlots.map((slot, idx) => {
                const isSelected = selectedSlot === idx;
                return (
                  <div
                    key={idx}
                    onClick={() => setSelectedSlot(idx)}
                    className={`p-3 rounded-lg border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#192235] border-amber-500/80'
                        : 'bg-[#0c1019] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {slot ? (
                      <>
                        <div className="flex items-center gap-3 min-w-0">
                          <HeroPortrait heroClass={slot.player.activeClass} size={40} />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-stone-100 truncate">
                              {slot.player.name} · Úr. {slot.player.level}
                            </div>
                            <div className="text-xs text-stone-400 truncate">
                              {HERO_CLASSES[slot.player.activeClass].name} · {slot.player.gold} zlata ·{' '}
                              {BIOME_META[slot.player.discoveredBiomes[slot.player.discoveredBiomes.length - 1] ?? 'sanctuary'].name}
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSave(idx);
                          }}
                          title="Smazat pozici"
                          className="p-2 text-stone-400 hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <div className="py-1">
                        <div className="text-sm font-medium text-stone-300">Pozice {idx + 1} — Prázdná</div>
                        <div className="text-xs text-stone-500">Připraveno pro nové dobrodružství</div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Hero name for new game */}
            {!activeSlotData && (
              <div>
                <label className="block text-xs text-stone-400 mb-1">Jméno hrdiny</label>
                <input
                  type="text"
                  maxLength={16}
                  value={heroName}
                  onChange={(e) => setHeroName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0b0e16] border border-slate-700 rounded-md text-stone-100 focus:outline-none focus:border-amber-500"
                  placeholder="Zadej jméno..."
                />
              </div>
            )}

            {/* Primary CTA */}
            <div className="pt-1 space-y-2">
              {activeSlotData ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    onClick={() => onLoadSave(activeSlotData)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-[#0b0e14] bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Pokračovat ve hře
                  </button>
                  <button
                    onClick={() => onStartNewGame(selectedSlot, selectedClass, heroName.trim() || 'Hrdina')}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-stone-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Přepsat novou hrou
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => onStartNewGame(selectedSlot, selectedClass, heroName.trim() || 'Hrdina')}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-[#0b0e14] bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Vstoupit do Přítmí ({HERO_CLASSES[selectedClass].name})
                </button>
              )}
            </div>
            {/* Local storage backup reminder */}
            <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-950/20 border border-amber-500/30 text-[11px] text-amber-100/85 leading-snug">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>
                Pozice jsou uloženy lokálně v tomto prohlížeči. Po delším hraní doporučujeme stáhnout JSON zálohu v
                Nastavení → Ukládání.
              </span>
            </div>
          </div>
        </main>

        {/* Quiet footer controls guide + release/privacy/bug links */}
        <footer className="flex flex-col gap-2.5 text-xs text-stone-400 border-t border-slate-800/70 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              Mobil: Virtuální joystick vlevo · Útok, Schopnosti a Interakce vpravo (doporučeno na šířku)
            </div>
            <div>
              PC: WASD pohyb · Mezerník / Klik útok · Q / E schopnosti · F interakce · I inventář · K schopnosti · C crafting
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1.5 border-t border-slate-800/50 text-[11px]">
            <span className="text-stone-500">Přítmí – Návrat Pána zla · {APP_VERSION_LABEL}</span>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onOpenReleaseInfo('changelog')}
                className="inline-flex items-center gap-1.5 text-stone-300 hover:text-amber-300 transition-colors cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" />
                Novinky verze
              </button>
              <button
                type="button"
                onClick={() => onOpenReleaseInfo('bug_report')}
                className="inline-flex items-center gap-1.5 text-stone-300 hover:text-amber-300 transition-colors cursor-pointer"
              >
                <Bug className="w-3.5 h-3.5" />
                Nahlásit chybu
              </button>
              <button
                type="button"
                onClick={() => onOpenReleaseInfo('privacy')}
                className="inline-flex items-center gap-1.5 text-stone-300 hover:text-amber-300 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Soukromí & Zálohy
              </button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};
