import React, { useMemo, useState } from 'react';
import {
  X,
  Hammer,
  Castle,
  Coins,
  Check,
  Search,
  Flame,
  ArrowRight,
  AlertTriangle,
  Pickaxe,
  Trees,
  Sparkles,
  Lock,
} from 'lucide-react';
import {
  BASE_UPGRADE_DEFS,
  CRAFTING_RECIPES,
  GATHERING_TOOL_DEFS,
  getEffectiveItemStats,
  getFusionMultiplier,
  getFusionUniqueEffectBonusPct,
  getItemDisplayName,
  getItemRarity,
  ITEMS,
  RARITY_META,
  SLOT_LABELS,
  toRomanNumeral,
} from '../game/data';
import {
  BaseUpgrades,
  CraftingRecipe,
  EquipSlot,
  GatheringToolKind,
  InventoryItem,
  ItemStats,
  PlayerState,
} from '../game/types';
import { PixelIcon } from './PixelIcon';

export interface LegendaryFusionRequest {
  defId: string;
  rank: number;
  includeEquippedSlot?: EquipSlot;
}

export type CraftingModalTab = 'crafting' | 'fusion' | 'tools' | 'base';

interface CraftingBaseModalProps {
  player: PlayerState;
  initialTab?: CraftingModalTab;
  onClose: () => void;
  onCraft: (recipe: CraftingRecipe) => void;
  onUpgradeBase: (key: keyof BaseUpgrades) => void;
  onFuseLegendary?: (req: LegendaryFusionRequest) => void;
  onUpgradeTool?: (kind: GatheringToolKind) => void;
}

const FUSION_STAT_LABELS: { key: keyof ItemStats; label: string; suffix?: string }[] = [
  { key: 'dmg', label: 'Poškození' },
  { key: 'defense', label: 'Obrana' },
  { key: 'hp', label: 'Životy' },
  { key: 'mana', label: 'Mana' },
  { key: 'str', label: 'Síla' },
  { key: 'mag', label: 'Magie' },
  { key: 'critChance', label: 'Crit %', suffix: '%' },
  { key: 'critDamage', label: 'Crit násob.', suffix: '×' },
];

const EQUIP_SLOT_ORDER: EquipSlot[] = ['weapon', 'helmet', 'armor', 'gloves', 'boots', 'ring', 'amulet'];

interface FusionGroup {
  key: string;
  defId: string;
  rank: number;
  sampleItem: InventoryItem;
  equippedSlot?: EquipSlot;
  bagCopies: number;
  totalOwned: number;
}

export const CraftingBaseModal: React.FC<CraftingBaseModalProps> = ({
  player,
  initialTab = 'crafting',
  onClose,
  onCraft,
  onUpgradeBase,
  onFuseLegendary,
  onUpgradeTool,
}) => {
  const [tab, setTab] = useState<CraftingModalTab>(initialTab);
  const [cat, setCat] = useState<'all' | 'weapons' | 'armor' | 'potions' | 'magic'>('all');
  const [search, setSearch] = useState('');
  const [onlyCraftable, setOnlyCraftable] = useState(false);
  const [confirmEquippedKey, setConfirmEquippedKey] = useState<string | null>(null);

  const matCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of player.inventory) {
      map[item.defId] = (map[item.defId] ?? 0) + item.quantity;
    }
    return map;
  }, [player.inventory]);

  const countMat = (defId: string) => matCounts[defId] ?? 0;

  // Chapter #26: Group strictly by (defId, fusionRank) — 4 identical copies of SAME legendary & SAME tier!
  const fusionGroups = useMemo(() => {
    const clsProg = player.classes[player.activeClass];
    const map = new Map<string, FusionGroup>();

    const ensureGroup = (item: InventoryItem): FusionGroup => {
      const rank = item.fusionRank ?? 0;
      const key = `${item.defId}__${rank}`;
      let g = map.get(key);
      if (!g) {
        g = {
          key,
          defId: item.defId,
          rank,
          sampleItem: item,
          bagCopies: 0,
          totalOwned: 0,
        };
        map.set(key, g);
      }
      return g;
    };

    // 1. Equipped legendaries on active class
    for (const slot of EQUIP_SLOT_ORDER) {
      const eq = clsProg.equipped[slot];
      if (!eq) continue;
      const def = ITEMS[eq.defId];
      if (!def || def.category !== 'equipment') continue;
      if (getItemRarity(eq) !== 'legendary') continue;
      const g = ensureGroup(eq);
      g.equippedSlot = slot;
      g.sampleItem = eq;
      g.totalOwned += 1;
    }

    // 2. Backpack legendaries
    for (const it of player.inventory) {
      const def = ITEMS[it.defId];
      if (!def || def.category !== 'equipment') continue;
      if (getItemRarity(it) !== 'legendary') continue;
      const g = ensureGroup(it);
      const qty = Math.max(1, it.quantity);
      g.bagCopies += qty;
      g.totalOwned += qty;
    }

    return Array.from(map.values()).sort((a, b) => {
      const aReady = a.totalOwned >= 4 ? 1 : 0;
      const bReady = b.totalOwned >= 4 ? 1 : 0;
      if (bReady !== aReady) return bReady - aReady;
      if (b.rank !== a.rank) return b.rank - a.rank;
      return b.totalOwned - a.totalOwned;
    });
  }, [player.inventory, player.classes, player.activeClass]);

  const readyFusionCount = useMemo(
    () => fusionGroups.filter((g) => g.totalOwned >= 4).length,
    [fusionGroups]
  );

  const recipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CRAFTING_RECIPES.filter((r) => {
      if (cat !== 'all' && r.category !== cat) return false;
      const outDef = ITEMS[r.outputItemId];
      if (!outDef) return false;
      if (onlyCraftable) {
        const forgeOk = player.baseUpgrades.forge >= r.requiredForgeLevel;
        const alchOk = !r.requiredAlchemyLevel || player.baseUpgrades.alchemy >= r.requiredAlchemyLevel;
        const goldOk = player.gold >= r.goldCost;
        const matsOk = r.materials.every((m) => (matCounts[m.itemDefId] ?? 0) >= m.qty);
        if (!forgeOk || !alchOk || !goldOk || !matsOk) return false;
      }
      if (!q) return true;
      if (r.name.toLowerCase().includes(q)) return true;
      if (outDef.name.toLowerCase().includes(q) || outDef.description.toLowerCase().includes(q)) return true;
      return r.materials.some((m) => ITEMS[m.itemDefId]?.name.toLowerCase().includes(q));
    });
  }, [cat, search, onlyCraftable, player.baseUpgrades.forge, player.baseUpgrades.alchemy, player.gold, matCounts]);

  const toolsState = player.gatheringTools ?? { axe: 1, pickaxe: 1, sickle: 1, chisel: 1 };
  const isMasterGatherer = player.level >= 40;

  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[92vh] bg-[#0e131e] border border-slate-700 rounded-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#121826]">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-base sm:text-lg font-bold text-stone-100 whitespace-nowrap">
              Kovárna & Základna
            </h2>
            <div className="flex items-center gap-1 bg-[#0a0e17] p-1 rounded-md border border-slate-800 overflow-x-auto">
              <button
                onClick={() => setTab('crafting')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  tab === 'crafting' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                }`}
              >
                <Hammer className="w-3.5 h-3.5" />
                Crafting ({CRAFTING_RECIPES.length})
              </button>
              <button
                onClick={() => setTab('fusion')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  tab === 'fusion' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                Slévárna legend (4→1)
                {readyFusionCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono-num font-bold bg-emerald-500 text-[#0b0e14]">
                    {readyFusionCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setTab('tools')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  tab === 'tools' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                }`}
              >
                <Pickaxe className="w-3.5 h-3.5" />
                Mistr surovin
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] font-mono-num font-bold ${
                    isMasterGatherer
                      ? 'bg-emerald-500/25 text-emerald-300'
                      : 'bg-slate-800 text-stone-400'
                  }`}
                >
                  Úr. 40
                </span>
              </button>
              <button
                onClick={() => setTab('base')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  tab === 'base' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                }`}
              >
                <Castle className="w-3.5 h-3.5" />
                Základna
              </button>
            </div>
          </div>

          <div className="flex items-center gap-4">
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
        <div className="p-4 overflow-y-auto dark-scroll flex-1">
          {tab === 'crafting' ? (
            <div className="space-y-4">
              {/* Category filter & search bar */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1 flex-wrap">
                    {(
                      [
                        ['all', 'Vše'],
                        ['weapons', 'Zbraně'],
                        ['armor', 'Zbroj'],
                        ['potions', 'Lektvary & Jídlo'],
                        ['magic', 'Magie & Šperky'],
                      ] as const
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        onClick={() => setCat(k)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                          cat === k ? 'bg-slate-700 text-white' : 'text-stone-400 hover:text-stone-200'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div className="text-xs font-mono-num text-stone-400">
                    Kovárna Úr. {player.baseUpgrades.forge} · Alchymie Úr. {player.baseUpgrades.alchemy}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Hledat recept, zbraň, zbroj nebo surovinu..."
                      className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#0a0e17] border border-slate-700 rounded-md text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <button
                    onClick={() => setOnlyCraftable((v) => !v)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer whitespace-nowrap transition-colors ${
                      onlyCraftable
                        ? 'bg-emerald-600/25 border-emerald-500/70 text-emerald-300'
                        : 'bg-[#0a0e17] border-slate-700 text-stone-300 hover:border-slate-600'
                    }`}
                  >
                    {onlyCraftable ? '✓ Jen vyrobitelné' : 'Jen vyrobitelné'}
                  </button>
                  <span className="text-xs font-mono-num text-stone-400 whitespace-nowrap">
                    Zobrazeno {recipes.length} / {CRAFTING_RECIPES.length}
                  </span>
                </div>
              </div>

              {recipes.length === 0 ? (
                <div className="py-12 text-center text-xs text-stone-500 border border-dashed border-slate-800 rounded-lg">
                  Žádný recept neodpovídá zvolenému filtru. Zkus upravit hledání nebo vypnout filtr „Jen vyrobitelné“.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {recipes.map((rec) => {
                    const outDef = ITEMS[rec.outputItemId];
                    if (!outDef) return null;
                    const rm = RARITY_META[outDef.rarity];
                    const forgeOk = player.baseUpgrades.forge >= rec.requiredForgeLevel;
                    const alchOk = !rec.requiredAlchemyLevel || player.baseUpgrades.alchemy >= rec.requiredAlchemyLevel;
                    const goldOk = player.gold >= rec.goldCost;
                    const matsOk = rec.materials.every((m) => countMat(m.itemDefId) >= m.qty);
                    const canCraft = forgeOk && alchOk && goldOk && matsOk;

                    return (
                      <div
                        key={rec.id}
                        className="p-3.5 rounded-lg bg-[#121826] border border-slate-800 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <PixelIcon iconIndex={outDef.iconIndex} size={46} rarity={outDef.rarity} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold truncate" style={{ color: rm.color }}>
                                {rec.name}
                              </span>
                              <span className="text-[11px] font-mono-num text-amber-400 shrink-0">
                                {rec.goldCost} zlata
                              </span>
                            </div>
                            <p className="text-xs text-stone-400 mt-0.5 leading-snug">{outDef.description}</p>
                            <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-xs font-mono-num">
                              {rec.materials.map((m) => {
                                const have = countMat(m.itemDefId);
                                const mDef = ITEMS[m.itemDefId];
                                const ok = have >= m.qty;
                                return (
                                  <span key={m.itemDefId} className={ok ? 'text-emerald-400' : 'text-rose-400'}>
                                    {mDef?.name}: {have}/{m.qty}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                          <span className="text-[11px] text-stone-400">
                            {!forgeOk
                              ? `Vyžaduje Kovárnu Úr. ${rec.requiredForgeLevel}`
                              : !alchOk
                                ? `Vyžaduje Alchymii Úr. ${rec.requiredAlchemyLevel}`
                                : rm.label}
                          </span>
                          <button
                            onClick={() => onCraft(rec)}
                            disabled={!canCraft}
                            className={`px-4 py-1.5 text-xs font-bold rounded-md whitespace-nowrap cursor-pointer ${
                              canCraft
                                ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14]'
                                : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                            }`}
                          >
                            Vyrobit
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : tab === 'fusion' ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-lg bg-[#1a130b] border border-amber-500/40 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-amber-300 inline-flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-amber-400" />
                    Slévárna legend — Nekonečné vylepšování (4 → 1)
                  </h3>
                  <span className="text-[11px] font-mono-num text-amber-200/90">
                    Pouze LEGENDÁRNÍ výbava · Římské stupně I, II, III, IV… · Bez stropu
                  </span>
                </div>
                <p className="text-xs text-stone-300 leading-relaxed">
                  Vlož <strong>4 naprosto stejné legendární kusy stejného stupně</strong> (např. 4× základní →{' '}
                  <strong className="text-amber-300">I</strong>, 4× <strong>I</strong> →{' '}
                  <strong className="text-amber-300">II</strong>, 4× <strong>II</strong> →{' '}
                  <strong className="text-amber-300">III</strong>…). Každý stupeň mírně zvýší vlastnosti i sílu
                  speciálního efektu s postupným klesajícím přírůstkem a zachová původní vzhled s výraznější aurou.
                </p>
              </div>

              {fusionGroups.length === 0 ? (
                <div className="py-12 text-center text-xs text-stone-400 border border-dashed border-slate-800 rounded-lg space-y-1">
                  <div className="font-semibold text-stone-300">Zatím nevlastníš žádnou legendární výbavu.</div>
                  <div>
                    Legendární předměty (zlatá vzácnost) padají z bossů, vzácných truhel a 5patrové Citadely Přítmí
                    nebo je lze vykovat v Kovárně Úr. 3.
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {fusionGroups.map((g) => {
                    const def = ITEMS[g.defId];
                    if (!def) return null;
                    const nextRank = g.rank + 1;
                    const curName = getItemDisplayName(g.sampleItem);
                    const nextSample: InventoryItem = { ...g.sampleItem, fusionRank: nextRank };
                    const nextName = getItemDisplayName(nextSample);
                    const curStats = getEffectiveItemStats(g.sampleItem);
                    const nextStats = getEffectiveItemStats(nextSample);
                    const stepBonusPct = Number(
                      ((getFusionMultiplier(nextRank) / getFusionMultiplier(g.rank) - 1) * 100).toFixed(1)
                    );
                    const nextUniqueBonus = getFusionUniqueEffectBonusPct(nextRank);
                    const canFuse = g.totalOwned >= 4 && !!onFuseLegendary;
                    // Equipped copy is only consumed if player doesn't have 4 copies purely in backpack
                    const usesEquippedItem = Boolean(g.equippedSlot && g.bagCopies < 4);
                    const awaitingConfirm = confirmEquippedKey === g.key;

                    const executeFusion = () => {
                      setConfirmEquippedKey(null);
                      onFuseLegendary?.({
                        defId: g.defId,
                        rank: g.rank,
                        includeEquippedSlot: usesEquippedItem ? g.equippedSlot : undefined,
                      });
                    };

                    return (
                      <div
                        key={g.key}
                        className={`p-3.5 rounded-lg border flex flex-col justify-between gap-3 ${
                          canFuse ? 'bg-[#17150e] border-amber-500/70' : 'bg-[#121826] border-slate-800'
                        }`}
                      >
                        <div className="space-y-3">
                          {/* Title & count */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-amber-400 truncate">{curName}</div>
                              <div className="text-[11px] text-stone-400">
                                {def.slot ? SLOT_LABELS[def.slot] : 'Výbava'} · Stupeň{' '}
                                <strong className="text-stone-200">{g.rank === 0 ? 'Základní' : toRomanNumeral(g.rank)}</strong>{' '}
                                → <strong className="text-amber-300">{toRomanNumeral(nextRank)}</strong>{' '}
                                <span className="text-emerald-400">(+{stepBonusPct} %)</span>
                              </div>
                            </div>
                            <span
                              className={`text-xs font-mono-num font-bold shrink-0 px-2 py-0.5 rounded ${
                                canFuse
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : 'bg-slate-800 text-stone-400'
                              }`}
                            >
                              {Math.min(4, g.totalOwned)} / 4 ks
                            </span>
                          </div>

                          {/* 4 Input Slots -> Result Preview Slot */}
                          <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0a0e17] border border-slate-800">
                            <div className="flex items-center gap-1.5">
                              {[0, 1, 2, 3].map((slotIdx) => {
                                const filled = slotIdx < g.totalOwned;
                                const isEqSlot = usesEquippedItem && slotIdx === 0 && filled;
                                return (
                                  <div
                                    key={slotIdx}
                                    className={`relative w-10 h-10 rounded-md border flex items-center justify-center ${
                                      filled
                                        ? isEqSlot
                                          ? 'border-sky-400/80 bg-[#142034]'
                                          : 'border-amber-500/60 bg-[#18140d]'
                                        : 'border-dashed border-slate-700 bg-[#0d121d]'
                                    }`}
                                    title={isEqSlot ? 'Právě vybavený kus' : filled ? 'Kopie z batohu' : 'Chybějící kus'}
                                  >
                                    {filled ? (
                                      <PixelIcon
                                        iconIndex={def.iconIndex}
                                        size={34}
                                        rarity="legendary"
                                        fusionRank={g.rank}
                                      />
                                    ) : (
                                      <span className="text-[10px] font-mono-num text-slate-600">{slotIdx + 1}</span>
                                    )}
                                    {isEqSlot && (
                                      <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1 text-[8px] font-bold bg-sky-500 text-[#07111a] rounded">
                                        VYB
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            <ArrowRight className="w-4 h-4 text-amber-400 shrink-0" />

                            <div className="flex items-center gap-2 min-w-0">
                              <PixelIcon
                                iconIndex={def.iconIndex}
                                size={42}
                                rarity="legendary"
                                fusionRank={nextRank}
                              />
                              <div className="hidden sm:block min-w-0 max-w-[130px]">
                                <div className="text-[10px] uppercase tracking-wide text-amber-300/80 font-semibold">
                                  Výsledek
                                </div>
                                <div className="text-xs font-bold text-amber-300 truncate">{nextName}</div>
                              </div>
                            </div>
                          </div>

                          {/* Stat Diff Preview */}
                          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] font-mono-num">
                            {FUSION_STAT_LABELS.map(({ key, label, suffix }) => {
                              const before = curStats[key] ?? 0;
                              const after = nextStats[key] ?? 0;
                              if (before === 0 && after === 0) return null;
                              const gain = Number((after - before).toFixed(2));
                              return (
                                <div key={key} className="flex items-center gap-1 text-stone-300">
                                  <span className="text-stone-400">{label}:</span>
                                  <span>
                                    {before}
                                    {suffix ?? ''}
                                  </span>
                                  <ArrowRight className="w-3 h-3 text-amber-400 shrink-0" />
                                  <span className="text-emerald-400 font-bold">
                                    {after}
                                    {suffix ?? ''}
                                  </span>
                                  {gain > 0 && (
                                    <span className="text-emerald-300/80 text-[10px]">(+{gain})</span>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {/* Preserved Unique Effect + Scaling */}
                          {def.uniqueEffectText && (
                            <div className="px-2.5 py-1.5 rounded bg-amber-950/35 border border-amber-700/40 text-[11px] text-amber-200 flex items-center justify-between gap-2">
                              <span className="truncate">{def.uniqueEffectText}</span>
                              <span className="font-mono-num text-emerald-300 font-bold shrink-0">
                                +{nextUniqueBonus} %
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Equipped Safety Confirmation or Action Row */}
                        {awaitingConfirm ? (
                          <div className="p-2.5 rounded-md bg-rose-950/50 border border-rose-500/70 space-y-2">
                            <div className="flex items-start gap-2 text-xs text-rose-200">
                              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                              <span>
                                Jeden ze 4 kusů máš <strong>právě vybavený</strong> ({SLOT_LABELS[g.equippedSlot!]}).
                                Všechny 4 kusy se spotřebují a nový <strong>{nextName}</strong> se rovnou vybaví na jeho
                                místo. Potvrdit spojení?
                              </span>
                            </div>
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => setConfirmEquippedKey(null)}
                                className="px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-stone-200 rounded-md cursor-pointer"
                              >
                                Zrušit
                              </button>
                              <button
                                onClick={executeFusion}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0b0e14] rounded-md cursor-pointer"
                              >
                                <Flame className="w-3.5 h-3.5" />
                                Potvrdit spojení
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                            <span className="text-[11px] text-stone-400">
                              {canFuse
                                ? usesEquippedItem
                                  ? `Spotřebuje vybavený kus + 3 z batohu (vyžaduje potvrzení)`
                                  : `Spotřebuje 4 kopie z batohu (celkem máš ${g.totalOwned} ks)`
                                : `Chybí ještě ${4 - g.totalOwned}× stejný kus stupně ${g.rank === 0 ? 'Základní' : toRomanNumeral(g.rank)}`}
                            </span>
                            <button
                              onClick={() => {
                                if (!canFuse) return;
                                if (usesEquippedItem) {
                                  setConfirmEquippedKey(g.key);
                                } else {
                                  executeFusion();
                                }
                              }}
                              disabled={!canFuse}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-md whitespace-nowrap cursor-pointer ${
                                canFuse
                                  ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14]'
                                  : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                              }`}
                            >
                              <Flame className="w-3.5 h-3.5" />
                              Spojit 4→1 ({toRomanNumeral(nextRank)})
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : tab === 'tools' ? (
            <div className="space-y-4">
              {/* Chapter #27 Status Banner */}
              <div
                className={`p-3.5 rounded-lg border space-y-1.5 ${
                  isMasterGatherer
                    ? 'bg-emerald-950/30 border-emerald-500/50'
                    : 'bg-[#151826] border-amber-500/40'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-stone-100 inline-flex items-center gap-2">
                    {isMasterGatherer ? (
                      <Trees className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Lock className="w-4 h-4 text-amber-400" />
                    )}
                    Mistr přírodních surovin (Úroveň 40)
                  </h3>
                  <span
                    className={`text-xs font-mono-num font-bold px-2 py-0.5 rounded ${
                      isMasterGatherer
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {isMasterGatherer ? 'ODEMČENO' : `Tvá úroveň: ${player.level} / 40`}
                  </span>
                </div>
                <p className="text-xs text-stone-300 leading-relaxed">
                  {isMasterGatherer
                    ? 'Od úrovně 40 můžeš v celém otevřeném světě těžit stromy, prastaré duby, kameny, ložiska mědi, železa, stříbra, zlata, vzácných nerostů, krystalů i byliny (klávesou E / akčním tlačítkem u zdroje). Budovy, sochy a hradby zůstávají chráněné.'
                    : 'Po dosažení 40. úrovně se odemkne pokročilá těžba všech přírodních surovin ve světě. Nástroje si můžeš vylepšovat už předem, aby tě po dosažení 40. úrovně nic nebrzdilo.'}
                </p>
                <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-stone-400">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                    <strong className="text-emerald-300">Obnovitelné zdroje:</strong> stromy, kameny, byliny a houby po čase dorůstají.
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-amber-400" />
                    <strong className="text-amber-300">Vzácná ložiska:</strong> zlaté/minerální žíly a hlubinné krystaly se vyčerpají natrvalo.
                  </span>
                </div>
              </div>

              {/* 4 Gathering Tools */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {GATHERING_TOOL_DEFS.map((tool) => {
                  const curTier = toolsState[tool.kind] ?? 1;
                  const curDef = tool.tiers[Math.min(tool.tiers.length - 1, curTier - 1)];
                  const nextDef = tool.tiers[curTier]; // index curTier is tier curTier + 1
                  const isMax = !nextDef;
                  const goldOk = nextDef ? player.gold >= nextDef.goldCost : false;
                  const matsOk = nextDef
                    ? nextDef.materials.every((m) => countMat(m.itemDefId) >= m.qty)
                    : false;
                  const canUpgrade = !isMax && goldOk && matsOk && !!onUpgradeTool;
                  const speedBonusPct = Math.round((1 - curDef.speedMult) * 100);

                  return (
                    <div
                      key={tool.kind}
                      className="p-4 rounded-lg bg-[#121826] border border-slate-800 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h4 className="font-display text-sm font-bold text-stone-100">{tool.name}</h4>
                            <div className="text-xs font-semibold text-amber-300">{curDef.title}</div>
                          </div>
                          <span className="text-xs font-mono-num font-bold px-2 py-0.5 rounded bg-slate-800 text-amber-300">
                            Úr. {curTier} / 4
                          </span>
                        </div>
                        <p className="text-xs text-stone-400 leading-snug">{tool.description}</p>
                        <div className="p-2 rounded bg-[#0a0e17] border border-slate-800 text-[11px] space-y-1">
                          <div className="text-emerald-300">
                            Aktuálně těží: <span className="text-stone-200">{curDef.unlocksText}</span>
                          </div>
                          <div className="text-stone-400 font-mono-num">
                            Rychlost těžby: {speedBonusPct > 0 ? `+${speedBonusPct} % rychlejší` : 'Základní rychlost'}
                          </div>
                        </div>
                      </div>

                      {isMax ? (
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 pt-2 border-t border-slate-800">
                          <Check className="w-4 h-4" />
                          Mistrovská úroveň nástroje dosažena
                        </div>
                      ) : nextDef ? (
                        <div className="space-y-2 pt-2 border-t border-slate-800">
                          <div className="text-[11px] text-sky-300">
                            Další stupeň: <strong>{nextDef.title}</strong> — {nextDef.unlocksText}
                          </div>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-mono-num">
                            <span className={goldOk ? 'text-amber-400' : 'text-rose-400'}>
                              Zlato: {player.gold}/{nextDef.goldCost}
                            </span>
                            {nextDef.materials.map((m) => {
                              const have = countMat(m.itemDefId);
                              return (
                                <span
                                  key={m.itemDefId}
                                  className={have >= m.qty ? 'text-emerald-400' : 'text-rose-400'}
                                >
                                  {ITEMS[m.itemDefId]?.name ?? m.itemDefId}: {have}/{m.qty}
                                </span>
                              );
                            })}
                          </div>
                          <button
                            onClick={() => onUpgradeTool?.(tool.kind)}
                            disabled={!canUpgrade}
                            className={`w-full py-2 text-xs font-bold rounded-md cursor-pointer ${
                              canUpgrade
                                ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14]'
                                : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                            }`}
                          >
                            Vylepšit na Úr. {curTier + 1} ({nextDef.title})
                          </button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-stone-400 leading-relaxed">
                Vylepšování budov v Útočišti trvale posiluje všechny tvé herní třídy a odemyká legendární recepty v
                kovárně a alchymistické dílně.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {BASE_UPGRADE_DEFS.map((b) => {
                  const lvl = player.baseUpgrades[b.key];
                  const isMax = lvl >= 3;
                  const nextCost = !isMax ? b.costs[lvl - 1] : null;
                  const goldOk = nextCost ? player.gold >= nextCost.gold : false;
                  const matsOk = nextCost
                    ? nextCost.materials.every((m) => countMat(m.itemDefId) >= m.qty)
                    : false;
                  const canUpgrade = !isMax && goldOk && matsOk;

                  return (
                    <div
                      key={b.key}
                      className="p-4 rounded-lg bg-[#121826] border border-slate-800 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <h3 className="font-display text-base font-bold text-stone-100">{b.name}</h3>
                          <span className="text-xs font-mono-num font-bold text-amber-400">
                            Úroveň {lvl} / 3
                          </span>
                        </div>
                        <p className="text-xs text-stone-300 mt-1 leading-relaxed">{b.description}</p>
                        <div className="text-xs text-emerald-400 mt-2">{b.bonusPerLevel}</div>
                      </div>

                      {isMax ? (
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 pt-2 border-t border-slate-800">
                          <Check className="w-4 h-4" />
                          Maximální úroveň základny
                        </div>
                      ) : nextCost ? (
                        <div className="space-y-2 pt-2 border-t border-slate-800">
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-mono-num">
                            <span className={goldOk ? 'text-amber-400' : 'text-rose-400'}>
                              Zlato: {player.gold}/{nextCost.gold}
                            </span>
                            {nextCost.materials.map((m) => {
                              const have = countMat(m.itemDefId);
                              return (
                                <span
                                  key={m.itemDefId}
                                  className={have >= m.qty ? 'text-emerald-400' : 'text-rose-400'}
                                >
                                  {ITEMS[m.itemDefId]?.name}: {have}/{m.qty}
                                </span>
                              );
                            })}
                          </div>
                          <button
                            onClick={() => onUpgradeBase(b.key)}
                            disabled={!canUpgrade}
                            className={`w-full py-2 text-xs font-bold rounded-md cursor-pointer ${
                              canUpgrade
                                ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14]'
                                : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                            }`}
                          >
                            Vylepšit na úroveň {lvl + 1}
                          </button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
