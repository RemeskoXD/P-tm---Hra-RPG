import React from 'react';
import { BookOpen, Sparkles, X } from 'lucide-react';
import { LoreEntry } from '../game/types';

interface LoreModalProps {
  entry: LoreEntry;
  discoveredCount: number;
  totalCount: number;
  onOpenChronicle: () => void;
  onClose: () => void;
}

export const LoreModal: React.FC<LoreModalProps> = ({
  entry,
  discoveredCount,
  totalCount,
  onOpenChronicle,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-5">
      <div
        className="w-full max-w-lg rounded-xl bg-[#0d121c] border-2 overflow-hidden shadow-2xl"
        style={{ borderColor: entry.accentColor }}
      >
        {/* Top rune accent strip */}
        <div
          className="h-1.5 w-full"
          style={{ background: `linear-gradient(90deg, transparent, ${entry.accentColor}, transparent)` }}
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3 border-b border-slate-800/90 bg-[#121826]">
          <div className="space-y-1 min-w-0">
            <div
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase"
              style={{ color: entry.accentColor }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{entry.chapterLabel}</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-stone-100 leading-snug">
              {entry.title}
            </h2>
            <div className="text-xs text-stone-400">
              Záznam zanechal: <span className="text-stone-200 font-medium">{entry.author}</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-white rounded-md hover:bg-slate-800 cursor-pointer shrink-0"
            aria-label="Zavřít"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Carved tablet body */}
        <div className="p-5 sm:p-6 bg-gradient-to-b from-[#0f1522] to-[#0b0f18] space-y-4">
          <div className="p-4 rounded-lg bg-[#090d14] border border-slate-800/90">
            <p className="text-sm sm:text-[15px] text-stone-200 leading-relaxed font-serif italic">
              „{entry.text}“
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs font-mono-num text-stone-400">
              Objevené záznamy Kroniky:{' '}
              <strong className="text-amber-400">
                {discoveredCount}/{totalCount}
              </strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={onOpenChronicle}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md bg-[#162033] hover:bg-[#1e2c46] text-stone-200 border border-slate-700 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-sky-400" />
                Celá Kronika
              </button>
              <button
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold rounded-md bg-amber-500 hover:bg-amber-400 text-[#0b0e14] cursor-pointer"
              >
                Pokračovat
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
