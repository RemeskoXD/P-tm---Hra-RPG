import React, { useState } from 'react';
import {
  X,
  MessageSquare,
  ScrollText,
  Hammer,
  ShoppingBag,
  Sparkles,
  BookOpen,
  BedDouble,
  Clock,
  Home,
  Moon,
  Radio,
  Sun,
  CheckCircle2,
} from 'lucide-react';
import {
  FACTION_DEFS,
  getMerchantPricingModifiers,
  getSettlementRealmId,
  getWorldClock,
  isKingdomKingSlain,
  NPC_DIALOGUES,
  QUESTS,
  resolveNpcScheduleState,
} from '../game/data';
import { getPolityRulerStatus, isPlayerOwnedRealm } from '../game/politicsWorld';
import { DialogueChoice, PlayerState, WorldNPC } from '../game/types';
import { SETTLEMENTS } from '../game/worldGen';

interface NpcDialogueModalProps {
  npc: WorldNPC;
  player: PlayerState;
  onClose: () => void;
  onAction: (choice: DialogueChoice, npc: WorldNPC) => void;
}

export const NpcDialogueModal: React.FC<NpcDialogueModalProps> = ({
  npc,
  player,
  onClose,
  onAction,
}) => {
  const tree =
    (npc.dialogueId && NPC_DIALOGUES[npc.dialogueId]) ||
    NPC_DIALOGUES[npc.role] ||
    NPC_DIALOGUES.elder;
  const [nodeId, setNodeId] = useState<string>('start');
  const node = tree[nodeId] ?? tree.start;
  const settlement = npc.settlementId
    ? SETTLEMENTS.find((s) => s.id === npc.settlementId)
    : undefined;
  const isHome = settlement && player.homeSettlementId === settlement.id;
  const npcRealmId = npc.kingdomId ?? getSettlementRealmId(npc.settlementId);
  const realmOwnedByPlayer = Boolean(
    npcRealmId && player.worldPolitics && isPlayerOwnedRealm(player.worldPolitics, npcRealmId)
  );
  const realmRulerStatus = npcRealmId ? getPolityRulerStatus(player, npcRealmId) : undefined;
  const realmOccupied = npcRealmId ? player.worldPolitics?.occupiedCities?.[npcRealmId] : undefined;
  const realmKingSlain = Boolean(!realmOwnedByPlayer && npcRealmId && isKingdomKingSlain(player, npcRealmId));
  const fallenRecord = npcRealmId ? player.fallenRealms?.[npcRealmId] : undefined;
  const merchantPricing = getMerchantPricingModifiers(player, npc.settlementId);
  const worldClock = getWorldClock(player.playTimeSec);
  const npcSched = resolveNpcScheduleState(npc, worldClock);

  // Dynamic NPC-specific quests (ready to turn in or available to accept)
  const npcReadyQuests = QUESTS.filter(
    (q) => q.giverNpcId === npc.id && player.quests[q.id]?.status === 'ready'
  );
  const npcActiveQuests = QUESTS.filter(
    (q) => q.giverNpcId === npc.id && player.quests[q.id]?.status === 'active'
  );
  const npcAvailQuests = QUESTS.filter(
    (q) => q.giverNpcId === npc.id && player.quests[q.id]?.status === 'available'
  );

  const renderChoiceIcon = (action?: DialogueChoice['action']) => {
    switch (action) {
      case 'open_quests':
      case 'accept_quest':
        return <ScrollText className="w-4 h-4 text-sky-400 shrink-0" />;
      case 'claim_quest':
        return <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />;
      case 'open_crafting':
        return <Hammer className="w-4 h-4 text-amber-400 shrink-0" />;
      case 'open_merchant':
        return <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0" />;
      case 'open_skills':
        return <Sparkles className="w-4 h-4 text-violet-400 shrink-0" />;
      case 'open_handbook':
        return <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />;
      case 'rest_inn':
        return <BedDouble className="w-4 h-4 text-emerald-400 shrink-0" />;
      case 'set_home':
        return <Home className="w-4 h-4 text-amber-400 shrink-0" />;
      case 'open_multiplayer':
        return <Radio className="w-4 h-4 text-sky-400 shrink-0" />;
      default:
        return <MessageSquare className="w-4 h-4 text-stone-400 shrink-0" />;
    }
  };

  const handleChoice = (choice: DialogueChoice) => {
    if (choice.nextNodeId && tree[choice.nextNodeId]) {
      setNodeId(choice.nextNodeId);
      return;
    }
    if (choice.action === 'close' || !choice.action) {
      onClose();
      return;
    }
    onAction(choice, npc);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-2xl bg-[#0e131e] border-2 border-slate-700 rounded-xl overflow-hidden shadow-2xl">
        {/* Header with pixel avatar */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#131a29] border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-12 h-12 rounded-lg border-2 flex items-center justify-center shrink-0 bg-[#090c12]"
              style={{ borderColor: npc.accentColor }}
            >
              <div className="relative w-7 h-9">
                <div
                  className="absolute inset-x-0 bottom-0 h-7 rounded-sm"
                  style={{ backgroundColor: npc.accentColor }}
                />
                <div className="absolute left-1.5 top-2 w-4 h-3.5 bg-[#f5d0a9] rounded-[1px]" />
                <div className="absolute left-2.5 top-3 w-1 h-1 bg-[#0f172a]" />
                <div className="absolute right-2.5 top-3 w-1 h-1 bg-[#0f172a]" />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-bold text-stone-100 truncate">
                  {npc.name}
                </h2>
                {settlement && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-800 text-stone-300 border border-slate-700 shrink-0">
                    {settlement.name}
                  </span>
                )}
              </div>
              <div className="text-xs text-stone-400 truncate">{npc.title}</div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-white rounded-md hover:bg-slate-800 cursor-pointer"
            aria-label="Zavřít"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Speech Body */}
        <div className="p-4 sm:p-5 space-y-4">
          {(npc.age || npc.factionLabel || npc.personality || npc.bio) && (
            <div className="px-3.5 py-2.5 rounded-lg bg-[#111827] border border-slate-800/90 text-xs space-y-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-stone-400">
                {npc.age && <span>Věk: <strong className="text-stone-200">{npc.age} let</strong></span>}
                {npc.factionLabel && <span>Příslušnost: <strong className="text-amber-300">{npc.factionLabel}</strong></span>}
                {npc.personality && <span>Povaha: <strong className="text-stone-200">{npc.personality}</strong></span>}
              </div>
              {npc.bio && <p className="text-stone-300 leading-snug">{npc.bio}</p>}
              {npc.scheduleNote && <p className="text-[11px] text-stone-500">Denní režim: {npc.scheduleNote}</p>}
              <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-sky-300">
                {worldClock.isNight ? (
                  <Moon className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                )}
                <span className="font-mono-num text-stone-300">
                  {worldClock.phaseLabel} ({worldClock.timeText}, Den {worldClock.day}):
                </span>
                <span className="font-medium text-amber-200">{npcSched.activityText}</span>
              </div>
            </div>
          )}

          {!npc.bio && !npc.age && (
            <div className="px-3 py-2 rounded-lg bg-[#111827] border border-slate-800/90 text-[11px] flex items-center gap-1.5 text-stone-300">
              <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-mono-num">
                {worldClock.phaseLabel} ({worldClock.timeText}):
              </span>
              <span className="text-amber-200 font-medium">{npcSched.activityText}</span>
            </div>
          )}

          {realmOwnedByPlayer && realmRulerStatus && (
            <div className="px-3.5 py-2.5 rounded-lg bg-amber-950/45 border border-amber-500/60 text-xs text-amber-100 space-y-1">
              <div className="font-bold text-amber-300">
                Pod tvou korunou — {realmRulerStatus.leaderTitle}
              </div>
              <div className="text-[11px] text-amber-200/90 leading-snug">
                {realmOccupied && realmOccupied.prosperityPct < 45
                  ? `Obyvatelé volají po lepší správě (prosperita ${realmOccupied.prosperityPct} %, neklid ${realmOccupied.unrestPct} %). Postarej se o město, aby neklesala loajalita!`
                  : `Království prosperuje pod tvou vládou${realmOccupied ? ` (prosperita ${realmOccupied.prosperityPct} %, posádka ${realmOccupied.customGarrison ?? realmOccupied.garrisonAssigned} vojáků)` : ''}.`}
              </div>
            </div>
          )}

          {realmKingSlain && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-950/60 border border-rose-600/70 text-xs text-rose-200 space-y-1">
              <div className="font-bold text-rose-300">
                Království v bezvládí — {fallenRecord?.kingName ?? 'Král'} padl!
              </div>
              <div className="text-[11px] text-rose-200/90 leading-snug">
                Žijící obyvatelé zůstali ve svých domovech, ale dokud město neobsadíš a neujmeš se trůnu (či nedosadíš
                zástupce), padlé stráže nikdo nenahradí a obchod trpí drahotou.
              </div>
            </div>
          )}

          <div className="p-3.5 rounded-lg bg-[#090d16] border border-slate-800 text-sm text-stone-200 leading-relaxed space-y-2">
            {realmOwnedByPlayer && nodeId === 'start' && (
              <div className="text-xs text-amber-200 italic border-b border-slate-800 pb-2">
                {realmOccupied && realmOccupied.prosperityPct < 45
                  ? `„Můj králi ${player.name}, město strádá a lid je neklidný. Sniž daně nebo posil správu, než ztratíme víru v korunu!“`
                  : `„Buď zdráv, náš vládce ${player.name}! Pod tvým žezlem je zde klid, řád a obchod vzkvétá.“`}
              </div>
            )}
            {realmKingSlain && nodeId === 'start' && (
              <div className="text-xs text-rose-300 italic border-b border-slate-800 pb-2">
                „{fallenRecord?.kingName ?? 'Náš král'} je mrtev... Zvony bijí na poplach a město čeká na nového
                panovníka, který obnoví pořádek.“
              </div>
            )}
            {!realmKingSlain && !realmOwnedByPlayer && nodeId === 'start' && npcSched.greetingText && (
              <div className="text-xs text-amber-200/90 italic border-b border-slate-800 pb-2">
                „{npcSched.greetingText}“
              </div>
            )}
            <div>„{node.text}“</div>
          </div>

          {/* Active quest progress tracker for this NPC */}
          {nodeId === 'start' && npcActiveQuests.length > 0 && (
            <div className="space-y-1.5">
              {npcActiveQuests.map((q) => {
                const prog = player.quests[q.id]?.progress ?? 0;
                const req = q.objective.required;
                const pct = Math.min(100, Math.round((prog / Math.max(1, req)) * 100));
                return (
                  <div
                    key={`active_${q.id}`}
                    className="px-3 py-2 rounded-lg bg-[#101c2d] border border-sky-800/60 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sky-300 truncate">
                        Rozpracováno: {q.title}
                      </span>
                      <span className="font-mono-num text-stone-300 shrink-0">
                        {prog}/{req}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-sky-400 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-stone-400 truncate">
                      {q.objective.description}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Direct contextual settlement/inn meta line */}
          {npc.role === 'innkeeper' && settlement && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-400 bg-[#121928] border border-slate-800 rounded-md px-3 py-2">
              <span>
                Cena odpočinku:{' '}
                <strong className="font-mono-num text-amber-400">
                  {settlement.innCost === 0 ? 'Zdarma' : `${settlement.innCost} zlata`}
                </strong>{' '}
                (obnoví 100 % HP/MP + bonus síly)
              </span>
              {isHome && <span className="text-emerald-400 font-semibold">Aktuální domovské místo</span>}
            </div>
          )}
          {npc.role === 'merchant' && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 text-xs rounded-md px-3 py-2 border ${
                merchantPricing.kinglessCollapse
                  ? 'bg-rose-950/50 border-rose-700/70 text-rose-200'
                  : 'bg-[#121928] border-slate-800 text-stone-400'
              }`}
            >
              <span>
                {merchantPricing.kinglessCollapse ? (
                  <strong className="text-rose-300">Kolaps obchodu bez krále (+65 % přirážka)</strong>
                ) : (
                  <>
                    Cech kupců:{' '}
                    <strong className="font-mono-num text-amber-300">{player.factions?.merchant_guild ?? 0}</strong>{' '}
                    bodů
                  </>
                )}
              </span>
              <span>
                {merchantPricing.discountPct >= 0 ? (
                  <>
                    Sleva: <strong className="text-emerald-400">{merchantPricing.discountPct} %</strong>
                  </>
                ) : (
                  <>
                    Přirážka: <strong className="text-rose-400">+{Math.abs(merchantPricing.discountPct)} %</strong>
                  </>
                )}{' '}
                · Výkup:{' '}
                <strong className="text-amber-300">{Math.round(merchantPricing.sellMult * 100)} %</strong>
              </span>
            </div>
          )}

          {/* Choice List */}
          <div className="space-y-2">
            {/* Quest turn-ins first (highest priority!) */}
            {nodeId === 'start' &&
              npcReadyQuests.map((q) => (
                <button
                  key={`claim_${q.id}`}
                  onClick={() =>
                    onAction({ label: `Odevzdat: ${q.title}`, action: 'claim_quest', questId: q.id }, npc)
                  }
                  className="w-full text-left px-3.5 py-2.5 rounded-lg bg-[#14291f] hover:bg-[#1a3629] border border-emerald-500/70 text-xs sm:text-sm font-semibold text-emerald-200 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Odevzdat úkol: {q.title}</span>
                  </span>
                  <span className="text-[11px] font-mono-num text-emerald-400 shrink-0">
                    +{q.rewardXp} XP
                  </span>
                </button>
              ))}

            {/* Available quests directly from this NPC */}
            {nodeId === 'start' &&
              npcAvailQuests.map((q) => (
                <button
                  key={`accept_${q.id}`}
                  onClick={() =>
                    onAction({ label: `Přijmout: ${q.title}`, action: 'accept_quest', questId: q.id }, npc)
                  }
                  className="w-full text-left px-3.5 py-2.5 rounded-lg bg-[#122234] hover:bg-[#192f47] border border-sky-500/70 text-xs sm:text-sm font-semibold text-sky-200 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <ScrollText className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>Přijmout nový úkol: {q.title}</span>
                  </span>
                  <span className="text-[11px] font-mono-num text-amber-400 shrink-0">!</span>
                </button>
              ))}

            {/* Standard branching dialogue choices */}
            {node.choices.map((choice, idx) => {
              let label = choice.label;
              if (choice.action === 'rest_inn' && settlement) {
                label =
                  settlement.innCost > 0
                    ? `Odpočinout si v hostinci (${settlement.innCost} zlata — 100 % HP/MP)`
                    : 'Odpočinout si u krbu (Zdarma — 100 % HP/MP)';
              }
              if (choice.action === 'set_home' && isHome) {
                label = `${settlement?.name ?? 'Tato osada'} už je tvým domovem`;
              }
              const factionReq = choice.minFaction;
              const factionScore = factionReq ? player.factions?.[factionReq.id] ?? 0 : 0;
              const factionLocked = Boolean(factionReq && factionScore < factionReq.score);
              const factionName = factionReq
                ? FACTION_DEFS.find((f) => f.id === factionReq.id)?.name ?? factionReq.id
                : '';
              const disabled = (choice.action === 'set_home' && Boolean(isHome)) || factionLocked;
              return (
                <button
                  key={idx}
                  disabled={disabled}
                  onClick={() => handleChoice(choice)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm flex items-center justify-between gap-2.5 transition-colors ${
                    disabled
                      ? 'bg-[#0f141e] border-slate-800/80 text-stone-500 cursor-not-allowed'
                      : 'bg-[#141c2c] hover:bg-[#1c2840] border-slate-700 hover:border-amber-500/70 text-stone-100 cursor-pointer'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {renderChoiceIcon(choice.action)}
                    <span className="truncate">{label}</span>
                  </span>
                  {factionReq && (
                    <span
                      className={`text-[10px] font-mono-num shrink-0 ${
                        factionLocked ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {factionName} {factionScore}/{factionReq.score}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
