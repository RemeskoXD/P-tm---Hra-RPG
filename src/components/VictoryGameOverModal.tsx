import React from 'react';
import { Crown, RotateCcw, Home, Skull, Trophy } from 'lucide-react';
import { HERO_CLASSES } from '../game/data';
import { getCampaignVictoryStatus, VICTORY_PATH_DEFS } from '../game/politicsWorld';
import { PlayerState, VictoryPathId } from '../game/types';

interface VictoryGameOverModalProps {
  mode: 'VICTORY' | 'GAME_OVER';
  victoryId?: VictoryPathId;
  player: PlayerState;
  onContinueOrRespawn: () => void;
  onReturnToTitle: () => void;
}

export const VictoryGameOverModal: React.FC<VictoryGameOverModalProps> = ({
  mode,
  victoryId,
  player,
  onContinueOrRespawn,
  onReturnToTitle,
}) => {
  const isVictory = mode === 'VICTORY';
  const mins = Math.floor(player.playTimeSec / 60);
  const secs = Math.floor(player.playTimeSec % 60);

  const resolvedVictoryId: VictoryPathId =
    victoryId ?? player.lastVictoryId ?? 'malakor_slain';
  const vDef = VICTORY_PATH_DEFS[resolvedVictoryId];
  const vStatus = getCampaignVictoryStatus(player);
  const unlockedCount = (player.unlockedVictoryIds ?? []).length;

  return (
    <div className="fixed inset-0 z-50 bg-black/84 flex items-center justify-center p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-[#0e131e] border border-slate-700 rounded-xl p-6 text-center space-y-5 shadow-2xl">
        <div className="flex justify-center">
          {isVictory ? (
            <div
              className="w-16 h-16 rounded-full border-2 flex items-center justify-center"
              style={{
                backgroundColor: `${vDef.accentColor}22`,
                borderColor: `${vDef.accentColor}aa`,
                color: vDef.accentColor,
              }}
            >
              {resolvedVictoryId === 'total_world_dominion' ? (
                <Trophy className="w-8 h-8" />
              ) : (
                <Crown className="w-8 h-8" />
              )}
            </div>
          ) : (
            <div className="w-16 h-16 rounded-full bg-rose-900/35 border border-rose-700 flex items-center justify-center text-rose-400">
              <Skull className="w-8 h-8" />
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          {isVictory && (
            <div
              className="text-[11px] font-bold tracking-[0.18em] uppercase"
              style={{ color: vDef.accentColor }}
            >
              {vDef.subtitle}
            </div>
          )}
          <h2
            className="font-display text-2xl font-extrabold"
            style={{ color: isVictory ? vDef.accentColor : '#fb7185' }}
          >
            {isVictory ? vDef.title : 'Padl jsi v Přítmí'}
          </h2>
          <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
            {isVictory
              ? vDef.epilogue
              : 'Temnota tě přemohla, ale strážci Útočiště tě dokázali odnést zpět do bezpečí. Veškerá výbava, úroveň i suroviny ti zůstávají.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-y-2 gap-x-3 bg-[#131a29] border border-slate-800 rounded-lg p-3.5 text-xs font-mono-num">
          <div className="text-left text-stone-400">Hrdina / Třída</div>
          <div className="text-right text-stone-100">
            {player.name} ({HERO_CLASSES[player.activeClass].name})
          </div>
          <div className="text-left text-stone-400">Úroveň</div>
          <div className="text-right text-amber-400">{player.level}</div>
          <div className="text-left text-stone-400">Ovládnutá království</div>
          <div className="text-right text-sky-300">
            {vStatus.ownedKingdoms} / {vStatus.totalKingdoms}
          </div>
          <div className="text-left text-stone-400">Ovládnutá území &amp; vesnice</div>
          <div className="text-right text-emerald-300">
            {vStatus.ownedTerritories} / {vStatus.totalTerritories}
          </div>
          <div className="text-left text-stone-400">Dosažená vítězství</div>
          <div className="text-right text-amber-300">
            {Math.max(unlockedCount, isVictory ? 1 : 0)} / 5
          </div>
          <div className="text-left text-stone-400">Poražení nepřátelé</div>
          <div className="text-right text-stone-100">{player.killsTotal}</div>
          <div className="text-left text-stone-400">Herní čas</div>
          <div className="text-right text-stone-100">
            {mins}m {secs}s
          </div>
        </div>

        <div className="space-y-2">
          <button
            onClick={onContinueOrRespawn}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-bold bg-amber-500 hover:bg-amber-400 text-[#0b0e14] rounded-lg cursor-pointer transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            {isVictory
              ? resolvedVictoryId === 'total_world_dominion'
                ? 'Pokračovat jako Absolutní vládce světa'
                : 'Pokračovat v dobývání dalších vítězství'
              : 'Oživit se v Útočišti'}
          </button>
          <button
            onClick={onReturnToTitle}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-stone-200 rounded-lg cursor-pointer transition-colors"
          >
            <Home className="w-4 h-4" />
            Zpět do hlavního menu
          </button>
        </div>
      </div>
    </div>
  );
};
