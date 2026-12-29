import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center gap-2 font-medium text-emerald-200 bg-emerald-950/80 hover:bg-emerald-900/80 border border-emerald-500/60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs sm:text-sm'
        }`}
      >
        <Download className="w-4 h-4 text-emerald-400" />
        <span>Nainstalovat hru</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-2 font-medium text-emerald-200 bg-emerald-950/80 hover:bg-emerald-900/80 border border-emerald-500/60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs sm:text-sm'
          }`}
        >
          <Smartphone className="w-4 h-4 text-emerald-400" />
          <span>Na plochu (iOS)</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4">
            <div className="w-full max-w-sm rounded-xl border border-amber-500/50 bg-[#0e131e] p-5 text-stone-100 shadow-2xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-amber-300">
                  Instalace na iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 text-stone-400 hover:text-white cursor-pointer"
                  aria-label="Zavřít"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-xs text-stone-300 space-y-2 list-decimal pl-4 leading-relaxed">
                <li>
                  Klepni na tlačítko <strong className="text-white">Sdílet</strong> ve spodní liště Safari.
                </li>
                <li>
                  Sjeď níže a zvol <strong className="text-white">Přidat na plochu</strong>.
                </li>
                <li>
                  Potvrď <strong className="text-white">Přidat</strong> — Přítmí se pak spustí na celou obrazovku i offline.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0b0e14] cursor-pointer"
              >
                Rozumím
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-3 left-3 z-[60] flex items-center gap-2 rounded-md border border-amber-500/60 bg-[#141008]/95 px-3 py-1.5 text-xs font-medium text-amber-200 shadow-lg pointer-events-none">
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>Offline režim — hraješ lokálně bez internetu</span>
    </div>
  );
};
