import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  ArrowRightLeft,
  Trash2,
  Coins,
  ShoppingBag,
  Backpack,
  Split,
  Search,
  ArrowDownNarrowWide,
  ArrowUpWideNarrow,
} from 'lucide-react';
import {
  ACTOR_CONDITIONS,
  canClassEquipItem,
  computeItemQualityScore,
  getEffectiveItemStats,
  getFusionUniqueEffectBonusPct,
  getItemDisplayName,
  getItemRarity,
  getMerchantPricingModifiers,
  HERO_CLASSES,
  InventorySortMode,
  ITEMS,
  MERCHANT_STOCK_IDS,
  RARITY_META,
  SLOT_LABELS,
  sortInventoryItems,
  toRomanNumeral,
} from '../game/data';
import { EquipSlot, InventoryItem, ItemStats, PlayerState } from '../game/types';
import { PixelIcon } from './PixelIcon';

interface InventoryModalProps {
  player: PlayerState;
  merchantOpen: boolean;
  onClose: () => void;
  onEquip: (itemUid: string) => void;
  onUnequip: (slot: EquipSlot) => void;
  onUseItem: (itemUid: string) => void;
  onDropItem: (itemUid: string) => void;
  onSplitItem: (itemUid: string) => void;
  onSellItem: (itemUid: string) => void;
  onSellStack?: (itemUid: string) => void;
  onBuyItem: (defId: string) => void;
  onSortInventory?: (mode: InventorySortMode) => void;
}

const STAT_LABELS: { key: keyof ItemStats; label: string; suffix?: string }[] = [
  { key: 'dmg', label: 'Poškození (DMG)' },
  { key: 'str', label: 'Síla' },
  { key: 'mag', label: 'Magické pošk.' },
  { key: 'hp', label: 'Životy (HP)' },
  { key: 'mana', label: 'Mana' },
  { key: 'defense', label: 'Obrana' },
  { key: 'critChance', label: 'Crit šance', suffix: '%' },
  { key: 'critDamage', label: 'Crit násobitel', suffix: '×' },
  { key: 'attackSpeed', label: 'Rychlost útoku', suffix: '/s' },
  { key: 'moveSpeed', label: 'Rychlost pohybu' },
  { key: 'hpRegen', label: 'Regen HP', suffix: '/s' },
  { key: 'manaRegen', label: 'Regen Many', suffix: '/s' },
];

const EQUIP_SLOTS: EquipSlot[] = ['weapon', 'helmet', 'armor', 'gloves', 'boots', 'ring', 'amulet'];

export const InventoryModal: React.FC<InventoryModalProps> = ({
  player,
  merchantOpen,
  onClose,
  onEquip,
  onUnequip,
  onUseItem,
  onDropItem,
  onSplitItem,
  onSellItem,
  onSellStack,
  onBuyItem,
  onSortInventory,
}) => {
  const [tab, setTab] = useState<'bag' | 'shop'>(merchantOpen ? 'shop' : 'bag');
  const [filter, setFilter] = useState<'all' | 'weapons' | 'armor' | 'consumable' | 'material'>('all');
  const [bagSearch, setBagSearch] = useState('');
  const [sortMode, setSortMode] = useState<InventorySortMode>(() => {
    try {
      const saved = localStorage.getItem('pritmi_inv_sort_mode');
      if (saved === 'worst_to_best' || saved === 'best_to_worst' || saved === 'manual') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'worst_to_best';
  });
  const [shopCat, setShopCat] = useState<'all' | 'weapons' | 'armor' | 'consumables'>('all');
  const [shopSearch, setShopSearch] = useState('');
  const [selectedUid, setSelectedUid] = useState<string | null>(player.inventory[0]?.uid ?? null);
  const [selectedSlot, setSelectedSlot] = useState<EquipSlot | null>(null);

  const clsProg = player.classes[player.activeClass];
  const pricing = getMerchantPricingModifiers(player);

  useEffect(() => {
    if (sortMode !== 'manual' && onSortInventory) {
      onSortInventory(sortMode);
    }
  }, [sortMode, player.inventory.length, player.activeClass]);

  const handleSelectSortMode = (nextMode: InventorySortMode) => {
    setSortMode(nextMode);
    try {
      localStorage.setItem('pritmi_inv_sort_mode', nextMode);
    } catch {
      // ignore storage errors
    }
    if (nextMode !== 'manual' && onSortInventory) {
      onSortInventory(nextMode);
    }
  };

  const filteredItems = useMemo(() => {
    const q = bagSearch.trim().toLowerCase();
    const matched = player.inventory.filter((it) => {
      const def = ITEMS[it.defId];
      if (!def) return false;
      if (filter === 'weapons' && def.slot !== 'weapon') return false;
      if (filter === 'armor' && (def.category !== 'equipment' || def.slot === 'weapon')) return false;
      if (filter === 'consumable' && def.category !== 'consumable') return false;
      if (filter === 'material' && def.category !== 'material') return false;
      if (q && !def.name.toLowerCase().includes(q) && !def.description.toLowerCase().includes(q)) return false;
      return true;
    });
    return sortInventoryItems(matched, sortMode, player.activeClass);
  }, [player.inventory, filter, bagSearch, sortMode, player.activeClass]);

  const filteredShopIds = useMemo(() => {
    const uniqueIds = Array.from(new Set(MERCHANT_STOCK_IDS));
    const q = shopSearch.trim().toLowerCase();
    return uniqueIds.filter((defId) => {
      const def = ITEMS[defId];
      if (!def) return false;
      if (shopCat === 'weapons' && def.slot !== 'weapon') return false;
      if (shopCat === 'armor' && (def.category !== 'equipment' || def.slot === 'weapon')) return false;
      if (shopCat === 'consumables' && def.category !== 'consumable') return false;
      if (q && !def.name.toLowerCase().includes(q) && !def.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [shopCat, shopSearch]);

  const selectedItem: InventoryItem | null = useMemo(() => {
    if (selectedSlot) return clsProg.equipped[selectedSlot] ?? null;
    return player.inventory.find((i) => i.uid === selectedUid) ?? filteredItems[0] ?? null;
  }, [selectedSlot, selectedUid, clsProg.equipped, player.inventory, filteredItems]);

  const selectedDef = selectedItem ? ITEMS[selectedItem.defId] : null;
  const equippedCompareItem: InventoryItem | null =
    !selectedSlot && selectedDef?.slot ? clsProg.equipped[selectedDef.slot] ?? null : null;

  const selectedStats = selectedItem ? getEffectiveItemStats(selectedItem) : {};
  const compareStats = equippedCompareItem ? getEffectiveItemStats(equippedCompareItem) : {};

  const equipCheck = selectedDef ? canClassEquipItem(player.activeClass, selectedDef) : { ok: false };

  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[92vh] bg-[#0e131e] border border-slate-700 rounded-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-slate-800 bg-[#121826]">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-base sm:text-lg font-bold text-stone-100 whitespace-nowrap">
              {tab === 'shop' ? 'Kupec Varek — Obchod' : `Inventář (${HERO_CLASSES[player.activeClass].name})`}
            </h2>
            <div className="flex items-center gap-1 bg-[#0a0e17] p-1 rounded-md border border-slate-800">
              <button
                onClick={() => setTab('bag')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  tab === 'bag' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                }`}
              >
                <Backpack className="w-3.5 h-3.5" />
                Batoh ({player.inventory.length} / ∞)
              </button>
              {merchantOpen && (
                <button
                  onClick={() => setTab('shop')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                    tab === 'shop' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Koupit výbavu
                </button>
              )}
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
        {tab === 'shop' ? (
          <div className="p-4 overflow-y-auto dark-scroll flex-1 space-y-3">
            <div className="flex flex-wrap items-center justify-between text-xs text-stone-400 gap-2">
              <span>
                Sleva u obchodníka: <strong className="text-amber-300">{pricing.discountPct} %</strong> (Cech kupců: {player.factions?.merchant_guild ?? 0}, Obchodník {player.universalSkills?.merchant ?? 0}/5)
              </span>
              <span>Výkup: {Math.round(pricing.sellMult * 100)} % hodnoty · Zobrazeno {filteredShopIds.length} položek</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={shopSearch}
                  onChange={(e) => setShopSearch(e.target.value)}
                  placeholder="Hledat v obchodě (meč, luk, hůl, zbroj, lektvar)..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#0a0e17] border border-slate-700 rounded-md text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                {(
                  [
                    ['all', 'Vše'],
                    ['weapons', 'Zbraně'],
                    ['armor', 'Brnění & Šperky'],
                    ['consumables', 'Lektvary & Jídlo'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    onClick={() => setShopCat(k)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                      shopCat === k ? 'bg-slate-700 text-white' : 'bg-[#111724] text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
            {pricing.kinglessCollapse && (
              <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-600/60 text-xs text-rose-200 flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>Bezvládí & Kolaps zásobování:</strong> Král tohoto království padl — karavany ustaly, zboží je
                  o <strong>+65 % dražší</strong> a výkup klesl na <strong>25 %</strong>!
                </span>
              </div>
            )}
            {filteredShopIds.length === 0 ? (
              <div className="py-10 text-center text-xs text-stone-500 border border-dashed border-slate-800 rounded-lg">
                V obchodě nebyla nalezena žádná položka podle tvého filtru.
              </div>
            ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filteredShopIds.map((defId) => {
                const def = ITEMS[defId];
                if (!def) return null;
                const price = Math.max(5, Math.round(def.value * pricing.buyMult));
                const rm = RARITY_META[def.rarity];
                const canAfford = player.gold >= price;
                return (
                  <div
                    key={defId}
                    className="p-3 bg-[#131a29] border border-slate-800 rounded-lg flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PixelIcon iconIndex={def.iconIndex} size={42} rarity={def.rarity} />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate" style={{ color: rm.color }}>
                          {def.name}
                        </div>
                        <div className="text-[11px] text-stone-400 truncate">
                          {rm.label} · {def.slot ? SLOT_LABELS[def.slot] : 'Spotřební'}
                          {def.armorWeight
                            ? ` (${def.armorWeight === 'heavy' ? 'Těžká' : def.armorWeight === 'medium' ? 'Střední' : 'Lehká'})`
                            : ''}
                        </div>
                        <div className="text-xs font-mono-num text-amber-400 mt-0.5">{price} zlata</div>
                      </div>
                    </div>
                    <button
                      onClick={() => onBuyItem(defId)}
                      disabled={!canAfford}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                        canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14]'
                          : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                      }`}
                    >
                      Koupit
                    </button>
                  </div>
                );
              })}
            </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-hidden">
            {/* Left: Equipped Gear */}
            <div className="lg:col-span-3 p-3.5 border-b lg:border-b-0 lg:border-r border-slate-800 overflow-y-auto dark-scroll space-y-2">
              <div className="text-xs font-semibold text-stone-400">
                Vybavení třídy {HERO_CLASSES[player.activeClass].name}
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
                {EQUIP_SLOTS.map((slot) => {
                  const eq = clsProg.equipped[slot];
                  const def = eq ? ITEMS[eq.defId] : null;
                  const rarity = eq ? getItemRarity(eq) : undefined;
                  const isSel = selectedSlot === slot;
                  return (
                    <button
                      key={slot}
                      onClick={() => {
                        setSelectedSlot(slot);
                        setSelectedUid(null);
                      }}
                      className={`flex items-center gap-2.5 p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        isSel
                          ? 'bg-[#1a2336] border-amber-500/80'
                          : 'bg-[#111724] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {def ? (
                        <PixelIcon iconIndex={def.iconIndex} size={36} rarity={rarity} fusionRank={eq?.fusionRank} />
                      ) : (
                        <div className="w-9 h-9 rounded border border-dashed border-slate-700 bg-[#0b0f18] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-[11px] text-stone-400">{SLOT_LABELS[slot]}</div>
                        <div
                          className="text-xs font-semibold truncate"
                          style={{ color: rarity ? RARITY_META[rarity].color : '#64748b' }}
                        >
                          {def && eq ? getItemDisplayName(eq) : 'Prázdné'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Center: Backpack Grid */}
            <div className="lg:col-span-5 p-3.5 border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col min-h-0">
              <div className="relative mb-2">
                <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={bagSearch}
                  onChange={(e) => setBagSearch(e.target.value)}
                  placeholder="Hledat v batohu..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#0a0e17] border border-slate-800 rounded-md text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="flex items-center gap-1 mb-2 overflow-x-auto">
                {(
                  [
                    ['all', 'Vše'],
                    ['weapons', 'Zbraně'],
                    ['armor', 'Brnění'],
                    ['consumable', 'Lektvary'],
                    ['material', 'Suroviny'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    onClick={() => setFilter(k)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                      filter === k ? 'bg-slate-700 text-white' : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {/* Automatic Worst-to-Best Top-to-Bottom Sort Bar */}
              <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-slate-800/90">
                <span className="text-[11px] text-stone-400 whitespace-nowrap shrink-0">
                  Řazení shora dolů:
                </span>
                <div className="flex items-center gap-1 p-0.5 bg-[#0a0e17] border border-slate-800 rounded-md overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => handleSelectSortMode('worst_to_best')}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      sortMode === 'worst_to_best'
                        ? 'bg-amber-500 text-[#0b0e14] font-semibold'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                    title="Automaticky řadí předměty shora dolů od nejhoršího nahoře po nejlepší dole"
                  >
                    <ArrowDownNarrowWide className="w-3.5 h-3.5" />
                    Nejhorší → Nejlepší
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectSortMode('best_to_worst')}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      sortMode === 'best_to_worst'
                        ? 'bg-amber-500 text-[#0b0e14] font-semibold'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                    title="Řadí předměty shora dolů od nejlepšího nahoře po nejhorší dole"
                  >
                    <ArrowUpWideNarrow className="w-3.5 h-3.5" />
                    Nejlepší → Nejhorší
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectSortMode('manual')}
                    className={`px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      sortMode === 'manual'
                        ? 'bg-slate-700 text-white'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    Původní
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-5 sm:grid-cols-6 gap-2 overflow-y-auto dark-scroll pr-1 content-start flex-1">
                {filteredItems.map((it) => {
                  const def = ITEMS[it.defId];
                  if (!def) return null;
                  const rarity = getItemRarity(it);
                  const isSel = !selectedSlot && selectedItem?.uid === it.uid;
                  return (
                    <button
                      key={it.uid}
                      onClick={() => {
                        setSelectedSlot(null);
                        setSelectedUid(it.uid);
                      }}
                      className={`relative p-1 rounded-lg border flex flex-col items-center justify-center transition-transform cursor-pointer ${
                        isSel ? 'ring-2 ring-amber-400 border-amber-400 bg-[#1d273b]' : 'border-slate-800 bg-[#111724] hover:border-slate-600'
                      }`}
                    >
                      <PixelIcon iconIndex={def.iconIndex} size={42} rarity={rarity} fusionRank={it.fusionRank} />
                      {it.quantity > 1 && (
                        <span className="absolute bottom-1 right-1 px-1 text-[10px] font-mono-num font-bold bg-[#090c12]/90 text-stone-100 rounded">
                          {it.quantity}
                        </span>
                      )}
                    </button>
                  );
                })}
                {filteredItems.length === 0 && (
                  <div className="col-span-full py-10 text-center text-xs text-stone-500">
                    V této kategorii nemáš žádné předměty.
                  </div>
                )}
              </div>
            </div>

            {/* Right: Item Detail & Comparison */}
            <div className="lg:col-span-4 p-4 overflow-y-auto dark-scroll flex flex-col justify-between gap-4">
              {selectedItem && selectedDef ? (
                <>
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <PixelIcon
                        iconIndex={selectedDef.iconIndex}
                        size={52}
                        rarity={getItemRarity(selectedItem)}
                        fusionRank={selectedItem.fusionRank}
                      />
                      <div className="min-w-0">
                        <h3
                          className="font-display text-base font-bold leading-snug"
                          style={{ color: RARITY_META[getItemRarity(selectedItem)].color }}
                        >
                          {getItemDisplayName(selectedItem)}
                        </h3>
                        <div className="text-xs text-stone-400 mt-0.5 tabular-nums">
                          {RARITY_META[getItemRarity(selectedItem)].label}
                          {selectedDef.slot ? ` · ${SLOT_LABELS[selectedDef.slot]}` : ''}
                          {selectedDef.armorWeight
                            ? ` · ${selectedDef.armorWeight === 'heavy' ? 'Těžká zbroj' : selectedDef.armorWeight === 'medium' ? 'Střední zbroj' : 'Lehká zbroj'}`
                            : ''}
                          {(selectedItem.fusionRank ?? 0) > 0
                            ? ` · Slévárna ${toRomanNumeral(selectedItem.fusionRank!)}`
                            : ''}
                          {` · Hodnocení ${computeItemQualityScore(selectedItem, player.activeClass)}`}
                          {selectedItem.quantity > 1 ? ` · ×${selectedItem.quantity}` : ''}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-stone-300 leading-relaxed">{selectedDef.description}</p>

                    {selectedDef.uniqueEffectText && (
                      <div className="p-2.5 rounded-md bg-amber-950/35 border border-amber-700/50 text-xs text-amber-200 space-y-1">
                        <div>{selectedDef.uniqueEffectText}</div>
                        {(selectedItem.fusionRank ?? 0) > 0 && (
                          <div className="text-[11px] font-mono-num text-emerald-300">
                            +{getFusionUniqueEffectBonusPct(selectedItem.fusionRank!)} % síla speciálního efektu (stupeň{' '}
                            {toRomanNumeral(selectedItem.fusionRank!)})
                          </div>
                        )}
                      </div>
                    )}

                    {/* Stat breakdown + live comparison against equipped */}
                    {selectedDef.category === 'equipment' && (
                      <div className="space-y-1.5 pt-1 border-t border-slate-800">
                        <div className="flex items-center justify-between text-[11px] text-stone-400">
                          <span>Vlastnosti předmětu</span>
                          {equippedCompareItem && (
                            <span className="inline-flex items-center gap-1 text-sky-400">
                              <ArrowRightLeft className="w-3 h-3" />
                              Porovnání s vybaveným
                            </span>
                          )}
                        </div>
                        {STAT_LABELS.map(({ key, label, suffix }) => {
                          const val = selectedStats[key] ?? 0;
                          const eqVal = compareStats[key] ?? 0;
                          if (val === 0 && eqVal === 0) return null;
                          const diff = Number((val - eqVal).toFixed(2));
                          return (
                            <div key={key} className="flex items-center justify-between text-xs font-mono-num">
                              <span className="text-stone-300">{label}</span>
                              <div className="flex items-center gap-2">
                                <span className="text-stone-100 font-semibold">
                                  +{val}
                                  {suffix ?? ''}
                                </span>
                                {equippedCompareItem && diff !== 0 && (
                                  <span className={diff > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                    ({diff > 0 ? '+' : ''}
                                    {diff}
                                    {suffix ?? ''})
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {!selectedSlot && selectedDef.category === 'equipment' && !equipCheck.ok && (
                      <p className="text-xs text-rose-400">{equipCheck.reason}</p>
                    )}

                    {(selectedDef.curesConditions || selectedDef.curesCategories || selectedDef.appliesCondition) && (
                      <div className="text-xs rounded-md bg-[#131c2e] border border-slate-700/80 px-2.5 py-2 space-y-1">
                        {selectedDef.curesConditions && (
                          <div className="text-emerald-300">
                            Léčí: {selectedDef.curesConditions.map((c) => ACTOR_CONDITIONS[c]?.name ?? c).join(', ')}
                          </div>
                        )}
                        {selectedDef.curesCategories && (
                          <div className="text-sky-300">
                            Odstraňuje kategorii: {selectedDef.curesCategories.join(', ')}
                          </div>
                        )}
                        {selectedDef.appliesCondition && (
                          <div style={{ color: ACTOR_CONDITIONS[selectedDef.appliesCondition.id]?.color ?? '#f59e0b' }}>
                            Stav: {ACTOR_CONDITIONS[selectedDef.appliesCondition.id]?.name} ({selectedDef.appliesCondition.durationSec ?? 18}s)
                          </div>
                        )}
                      </div>
                    )}

                    <div className="text-xs text-stone-400 pt-1 border-t border-slate-800 flex items-center justify-between">
                      <span>Prodejní cena</span>
                      <span className="font-mono-num text-amber-400">
                        {Math.max(1, Math.floor(selectedDef.value * pricing.sellMult))} zlata / ks
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="space-y-2 pt-2 border-t border-slate-800">
                    {selectedSlot ? (
                      <button
                        onClick={() => {
                          onUnequip(selectedSlot);
                          setSelectedSlot(null);
                        }}
                        className="w-full py-2.5 text-xs font-bold bg-slate-700 hover:bg-slate-600 text-white rounded-md cursor-pointer"
                      >
                        Sundat do batohu
                      </button>
                    ) : (
                      <>
                        {selectedDef.category === 'equipment' && (
                          <button
                            onClick={() => onEquip(selectedItem.uid)}
                            disabled={!equipCheck.ok}
                            className={`w-full py-2.5 text-xs font-bold rounded-md cursor-pointer ${
                              equipCheck.ok
                                ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14]'
                                : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                            }`}
                          >
                            Vybavit
                          </button>
                        )}
                        {selectedDef.category === 'consumable' && (
                          <button
                            onClick={() => onUseItem(selectedItem.uid)}
                            className="w-full py-2.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md cursor-pointer"
                          >
                            Použít
                          </button>
                        )}
                        <div className="grid grid-cols-2 gap-2">
                          {selectedItem.quantity > 1 && (
                            <button
                              onClick={() => onSplitItem(selectedItem.uid)}
                              className="inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-stone-200 rounded-md cursor-pointer"
                            >
                              <Split className="w-3.5 h-3.5" />
                              Rozdělit
                            </button>
                          )}
                          {merchantOpen && selectedDef.value > 0 && (
                            <button
                              onClick={() => onSellItem(selectedItem.uid)}
                              className="inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold bg-amber-600/25 hover:bg-amber-600/40 border border-amber-600/60 text-amber-300 rounded-md cursor-pointer"
                            >
                              <Coins className="w-3.5 h-3.5" />
                              Prodat (1 ks)
                            </button>
                          )}
                          {merchantOpen && onSellStack && selectedDef.value > 0 && selectedItem.quantity > 1 && (
                            <button
                              onClick={() => onSellStack(selectedItem.uid)}
                              className="inline-flex items-center justify-center gap-1.5 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0b0e14] rounded-md cursor-pointer"
                            >
                              <Coins className="w-3.5 h-3.5" />
                              Prodat vše ({selectedItem.quantity}×)
                            </button>
                          )}
                          {selectedDef.category !== 'quest' && (
                            <button
                              onClick={() => onDropItem(selectedItem.uid)}
                              className="inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium bg-rose-950/50 hover:bg-rose-900/60 border border-rose-900 text-rose-300 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Smazat
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <div className="text-xs text-stone-500 my-auto text-center">
                  Vyber předmět pro zobrazení detailu a porovnání statistik.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
