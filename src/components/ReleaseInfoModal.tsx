import React, { useState } from 'react';
import {
  X,
  Sparkles,
  Bug,
  ShieldCheck,
  Copy,
  Check,
  HardDrive,
  AlertTriangle,
} from 'lucide-react';
import { APP_VERSION, APP_VERSION_LABEL, RELEASE_CHANGELOG } from '../game/version';
import { PlayerState } from '../game/types';

export type ReleaseInfoTab = 'changelog' | 'bug_report' | 'privacy';

interface ReleaseInfoModalProps {
  initialTab?: ReleaseInfoTab;
  player?: PlayerState;
  onClose: () => void;
}

const BUG_CATEGORIES = [
  'Boj, příšery a AI',
  'Království, města a diplomacie',
  'Online Co-op / PvP místnost',
  'Ovládání, grafika a výkon',
  'Ukládání pozic / jiné',
] as const;

export const ReleaseInfoModal: React.FC<ReleaseInfoModalProps> = ({
  initialTab = 'changelog',
  player,
  onClose,
}) => {
  const [tab, setTab] = useState<ReleaseInfoTab>(initialTab);
  const [category, setCategory] = useState<string>(BUG_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [copied, setCopied] = useState(false);

  const buildReportText = (): string => {
    const lines: string[] = [
      `=== Hlášení chyby — Přítmí (${APP_VERSION_LABEL}) ===`,
      `Kategorie: ${category}`,
      `Popis problému:`,
      description.trim() || '(doplň stručný popis, co se stalo a jak chybu zopakovat)',
    ];

    if (includeDiagnostics) {
      const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
      const viewport =
        typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'neznámé';
      const standalone =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(display-mode: standalone)').matches;

      lines.push(
        '',
        '--- Technická diagnostika (bez osobních údajů) ---',
        `Verze: ${APP_VERSION}`,
        `Rozlišení okna: ${viewport} (${standalone ? 'PWA aplikace' : 'Prohlížeč'})`,
        `Stav sítě: ${online ? 'Online' : 'Offline'}`,
        `Prohlížeč: ${typeof navigator !== 'undefined' ? navigator.userAgent : 'neznámý'}`
      );
      if (player) {
        lines.push(
          `Aktivní postava: Úr. ${player.level} (${player.activeClass}), biomů: ${player.discoveredBiomes.length}, vlastní království: ${player.ownKingdom?.owned ? 'ano' : 'ne'}`
        );
      }
    }

    return lines.join('\n');
  };

  const handleCopyReport = async () => {
    const payload = buildReportText();
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(payload);
      } else {
        const ta = document.createElement('textarea');
        ta.value = payload;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[88vh] flex flex-col bg-[#0d121d] border border-slate-700 rounded-xl shadow-2xl overflow-hidden text-stone-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#111827]">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-amber-400 truncate">
              Přítmí – Návrat Pána zla
            </h2>
            <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-amber-500/15 border border-amber-500/45 text-amber-300 rounded">
              {APP_VERSION_LABEL}
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="Zavřít okno"
            className="p-1.5 text-stone-400 hover:text-stone-100 rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 border-b border-slate-800 bg-[#0b1019] text-xs font-semibold">
          <button
            onClick={() => setTab('changelog')}
            className={`flex items-center justify-center gap-1.5 py-2.5 border-b-2 transition-colors cursor-pointer ${
              tab === 'changelog'
                ? 'border-amber-400 text-amber-300 bg-[#131b2b]'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Novinky</span>
          </button>
          <button
            onClick={() => setTab('bug_report')}
            className={`flex items-center justify-center gap-1.5 py-2.5 border-b-2 transition-colors cursor-pointer ${
              tab === 'bug_report'
                ? 'border-amber-400 text-amber-300 bg-[#131b2b]'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Bug className="w-3.5 h-3.5" />
            <span>Nahlásit chybu</span>
          </button>
          <button
            onClick={() => setTab('privacy')}
            className={`flex items-center justify-center gap-1.5 py-2.5 border-b-2 transition-colors cursor-pointer ${
              tab === 'privacy'
                ? 'border-amber-400 text-amber-300 bg-[#131b2b]'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Soukromí & Zálohy</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto dark-scroll space-y-4 text-xs sm:text-sm">
          {tab === 'changelog' && (
            <div className="space-y-4">
              {RELEASE_CHANGELOG.map((entry) => (
                <div
                  key={entry.version}
                  className="p-3.5 rounded-lg bg-[#121826] border border-slate-800 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-display font-bold text-stone-100">{entry.title}</div>
                    <span className="text-[11px] font-mono-num text-amber-300">{entry.version}</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-stone-300 list-disc pl-4 leading-relaxed">
                    {entry.highlights.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
              <p className="text-xs text-stone-400 leading-relaxed">
                Narazil jsi na chybu nebo máš nápad na vylepšení rovnováhy království a soubojů? Přepni do záložky{' '}
                <button
                  type="button"
                  onClick={() => setTab('bug_report')}
                  className="text-amber-300 hover:text-amber-200 underline cursor-pointer"
                >
                  Nahlásit chybu
                </button>{' '}
                a zkopíruj připravené hlášení jedním kliknutím.
              </p>
            </div>
          )}

          {tab === 'bug_report' && (
            <div className="space-y-3.5">
              <p className="text-xs text-stone-300 leading-relaxed">
                Popiš prosím stručně, co se stalo. Tlačítko níže vytvoří přehledné hlášení do schránky, které můžeš rovnou
                vložit na Discord, do zprávy nebo e-mailu autorovi hry.
              </p>

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Oblast problému</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#0b0e16] border border-slate-700 rounded-md text-stone-100 focus:outline-none focus:border-amber-500"
                >
                  {BUG_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-300 mb-1">Popis chyby nebo zpětná vazba</label>
                <textarea
                  rows={4}
                  maxLength={1200}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Např.: Při obléhání cizího města na mobilu se neaktualizoval počet obránců po stisknutí..."
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#0b0e16] border border-slate-700 rounded-md text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500 resize-y"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-stone-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeDiagnostics}
                  onChange={(e) => setIncludeDiagnostics(e.target.checked)}
                  className="mt-0.5 accent-amber-500"
                />
                <span>
                  Přiložit základní technickou diagnostiku (verze hry, rozlišení obrazovky, typ prohlížeče a úroveň
                  postavy — žádné osobní údaje ani uložený soubor).
                </span>
              </label>

              <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleCopyReport}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0b0e14] bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Hlášení zkopírováno do schránky!' : 'Zkopírovat hlášení chyby'}
                </button>
                <span className="text-[11px] text-stone-400">Verze {APP_VERSION_LABEL}</span>
              </div>
            </div>
          )}

          {tab === 'privacy' && (
            <div className="space-y-3.5 text-xs text-stone-300 leading-relaxed">
              <div className="p-3.5 rounded-lg bg-amber-950/25 border border-amber-500/40 flex items-start gap-3">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-semibold text-amber-200">Ukládání pozic pouze v tomto prohlížeči</div>
                  <p className="text-amber-100/85">
                    Veškerý postup (3 herní sloty) a grafická nastavení se ukládají lokálně v paměti tvého zařízení.
                    Pokud vymažeš data prohlížeče nebo otevřeš hru na jiném zařízení, lokální pozice se nepřenese.
                    Doporučujeme si po delším hraní stáhnout <strong>JSON zálohu</strong> v Nastavení → Ukládání.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#121826] border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-stone-100">
                  <HardDrive className="w-4 h-4 text-sky-400" />
                  <span>Soukromí a online multiplayer</span>
                </div>
                <ul className="space-y-1.5 list-disc pl-4 text-stone-300">
                  <li>
                    Hra nevyžaduje registraci, neukládá osobní údaje a nepoužívá žádné reklamní ani sledovací cookies.
                  </li>
                  <li>
                    Při připojení do online místnosti (Co-op / PvP) se mezi hráči přenáší pouze zvolené jméno hrdiny,
                    pozice ve světě, akce v boji a chat v reálném čase.
                  </li>
                  <li>
                    Online místnosti existují jen dočasně v operační paměti serveru a po 2 minutách bez hráčů se
                    automaticky vymažou bez ukládání historie.
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
