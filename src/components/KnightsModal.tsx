import React from 'react';
import { X, Shield, Coins, CheckCircle2, UserPlus, Sparkles } from 'lucide-react';
import { getLoadedSpriteBank } from '../game/assets';
import { KNIGHT_DEFS } from '../game/data';
import { CharacterSpriteKey, PlayerState } from '../game/types';

interface KnightsModalProps {
  player: PlayerState;
  onClose: () => void;
  onHireKnight: (knightId: string) => void;
  onToggleKnightActive: (knightId: string) => void;
}

const KnightPortrait: React.FC<{ spriteKey: CharacterSpriteKey; accentColor: string }> = ({
  spriteKey,
  accentColor,
}) => {
  const bank = getLoadedSpriteBank();
  const canvas = bank?.characters?.[spriteKey]?.right;
  const dataUrl = canvas && canvas.width > 1 ? canvas.toDataURL() : null;

  return (
    <div
      className="w-16 h-16 rounded-lg border-2 flex items-center justify-center bg-[#090d16] shrink-0 overflow-hidden"
      style={{ borderColor: accentColor }}
    >
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={spriteKey}
          className="w-14 h-14 object-contain pixelated"
        />
      ) : (
        <Shield className="w-7 h-7" style={{ color: accentColor }} />
      )}
    </div>
  );
};

export const KnightsModal: React.FC<KnightsModalProps> = ({
  player,
  onClose,
  onHireKnight,
  onToggleKnightActive,
}) => {
  const hired = player.hiredKnights ?? [];
  const activeCount = hired.filter((k) => k.active).length;

  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-4xl max-h-[92vh] bg-[#0e131e] border border-slate-700 rounded-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-slate-800 bg-[#121826]">
          <div className="flex items-center gap-3 min-w-0">
            <Shield className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-stone-100 truncate">
                Cech Rytířů & Nájemní spolubojovníci
              </h2>
              <p className="text-[11px] text-stone-400 truncate">
                Najmi rytíře, kteří bojují po tvém boku proti mini-bossům i Pánu zla (aktivní: {activeCount}/3)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="flex items-center gap-1.5 text-sm font-mono-num font-bold text-amber-400">
              <Coins className="w-4 h-4" />
              <span>{player.gold}</span>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-stone-400 hover:text-white rounded-md hover:bg-slate-800 cursor-pointer"
              aria-label="Zavřít"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto dark-scroll flex-1 space-y-4">
          <div className="p-3 rounded-lg bg-[#121a2b] border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-300">
            <span>
              Najatí rytíři automaticky sílí s tvou úrovní, následují tě do dungeonů, opuštěných budov i dalších světů.
            </span>
            <span className="font-mono-num font-bold text-sky-400">
              Aktivní družina: {activeCount} / 3 rytíři
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {KNIGHT_DEFS.map((def) => {
              const state = hired.find((k) => k.knightId === def.id);
              const isHired = Boolean(state);
              const isActive = Boolean(state?.active);
              const canAfford = player.gold >= def.hireCost;
              const scaledHp = Math.round(def.maxHpBase + player.level * 28);
              const dmgPct = Math.round(def.dmgMult * 100);

              return (
                <div
                  key={def.id}
                  className={`p-4 rounded-xl border flex flex-col gap-3 transition-colors ${
                    isActive
                      ? 'bg-[#152132] border-amber-500/80'
                      : isHired
                        ? 'bg-[#121a29] border-slate-700'
                        : 'bg-[#101622] border-slate-800'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <KnightPortrait spriteKey={def.spriteKey} accentColor={def.accentColor} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-sm sm:text-base font-bold text-stone-100 truncate">
                          {def.name}
                        </h3>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shrink-0">
                            <CheckCircle2 className="w-3 h-3" />
                            V družině
                          </span>
                        )}
                      </div>
                      <div
                        className="text-xs font-semibold mt-0.5"
                        style={{ color: def.accentColor }}
                      >
                        {def.roleLabel}
                      </div>
                      <p className="text-xs text-stone-400 mt-1 leading-relaxed">
                        {def.description}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-2.5 rounded-lg bg-[#0b1019] border border-slate-800/80 text-[11px] font-mono-num">
                    <div>
                      <span className="block text-[10px] text-stone-500">HP (Úr. {player.level})</span>
                      <span className="text-rose-300 font-bold">{scaledHp}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-stone-500">Síla útoku</span>
                      <span className="text-amber-300 font-bold">{dmgPct}% hrdiny</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-stone-500">Stav</span>
                      <span className={isActive ? 'text-emerald-400 font-bold' : isHired ? 'text-sky-400' : 'text-stone-400'}>
                        {isActive ? 'Bojuje' : isHired ? 'V záloze' : 'Volný'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-amber-200 bg-amber-950/30 border border-amber-800/40 rounded-md px-2.5 py-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{def.perkText}</span>
                  </div>

                  <div className="mt-auto pt-1">
                    {!isHired ? (
                      <button
                        onClick={() => onHireKnight(def.id)}
                        disabled={!canAfford}
                        className={`w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                          canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14]'
                            : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                        }`}
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>Najmout natrvalo ({def.hireCost} zlata)</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => onToggleKnightActive(def.id)}
                        className={`w-full py-2.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-slate-800 hover:bg-slate-700 text-stone-200 border border-slate-600'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        }`}
                      >
                        {isActive ? 'Poslat do zálohy (Uvolnit místo)' : 'Povolat do aktivní družiny'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
