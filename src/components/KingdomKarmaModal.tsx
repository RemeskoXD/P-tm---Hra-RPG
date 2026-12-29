import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Castle,
  Check,
  Coins,
  Crown,
  Flame,
  Globe,
  Hammer,
  Heart,
  LayoutGrid,
  Lock,
  Move,
  Navigation,
  Scale,
  Shield,
  ShieldAlert,
  ShoppingBag,
  Skull,
  Sparkles,
  Star,
  Swords,
  Trash2,
  Trees,
  Users,
  Wheat,
  X,
} from 'lucide-react';
import {
  computeEvilArmyUpkeep,
  computeOwnKingdomEconomy,
  DARK_CONTRACT_DEFS,
  DARK_RITUAL_DEFS,
  EVIL_ARMY_ORDER_DEFS,
  EVIL_ARMY_RECRUIT_DEFS,
  getDarkContractProgress,
  getEvilUnitPromoteCost,
  getKingdomRep,
  getKingdomStanding,
  getOwnBuildingLevel,
  getOwnBuildingUpgradeCost,
  getOwnKingdomPlot,
  getShadowMarketPrice,
  getWorldClock,
  isEvilToleratingPlayer,
  isKingdomKingSlain,
  ITEMS,
  KINGDOM_REALM_DEFS,
  OWN_KINGDOM_BUILDINGS,
  OWN_KINGDOM_GRID_COLS,
  OWN_KINGDOM_GRID_ROWS,
  OWN_KINGDOM_MAX_BUILDING_LEVEL,
  OWN_KINGDOM_MIN_LEVEL,
  OWN_KINGDOM_PLOTS,
  OWN_KINGDOM_STAGES,
  RARITY_META,
  SHADOW_MARKET_OFFERS,
  ShadowMarketOffer,
} from '../game/data';
import {
  ArmyPostAssignment,
  ArmySquadCommand,
  ArmySquadId,
  EvilArmyOrder,
  KingdomRealmId,
  OwnKingdomBuildingCategory,
  OwnKingdomBuildingId,
  OwnKingdomGarrisonOrder,
  OwnKingdomPlotId,
  PlayerArmyUnitId,
  PlayerState,
} from '../game/types';
import {
  getBuildingDamageMeta,
  getKarmaTitleMeta,
  getOwnBuildingHealth,
  getOwnKingdomPopulation,
  getPolityRulerStatus,
  getRepairCostForBuilding,
  isPlayerOwnedRealm,
  POLITY_META,
} from '../game/politicsWorld';
import {
  computePlayerArmyCapacity,
  ensureSovereignArmy,
  getTotalOwnedSoldiers,
} from '../game/sovereignArmy';
import {
  SVETLOHRAD_H,
  SVETLOHRAD_TX,
  SVETLOHRAD_TY,
  SVETLOHRAD_W,
  VESPER_TX,
  VESPER_TY,
} from '../game/worldGen';
import { PixelIcon } from './PixelIcon';
import { SovereignArmyPanel } from './SovereignArmyPanel';

export type KingdomModalTab = 'kingdom' | 'karma' | 'shadow_market' | 'army' | 'chronicle';

interface KingdomKarmaModalProps {
  player: PlayerState;
  initialTab?: KingdomModalTab;
  onClose: () => void;
  onBuyPlot: (kingdomName: string, plotId: OwnKingdomPlotId) => void;
  onBuildStructure: (buildingId: OwnKingdomBuildingId, gridX?: number, gridY?: number) => void;
  onUpgradeBuilding?: (buildingId: OwnKingdomBuildingId) => void;
  onMoveBuilding?: (buildingId: OwnKingdomBuildingId, gridX: number, gridY: number) => void;
  onCollectTax: () => void;
  onAdjustKarma: (delta: number, goldCost: number, reason: string) => void;
  onPerformDarkRitual?: (ritualId: string) => void;
  onClaimDarkContract?: (contractId: string) => void;
  onAdjustKingdomRep?: (
    realmId: KingdomRealmId,
    repDelta: number,
    karmaDelta: number,
    goldCost: number,
    reason: string
  ) => void;
  onBuyShadowItem?: (offer: ShadowMarketOffer) => void;
  onRecruitEvilUnit: (defId: string) => void;
  onToggleEvilUnit: (unitUid: string) => void;
  onSetEvilArmyOrder?: (order: EvilArmyOrder) => void;
  onPayEvilArmyUpkeep?: () => void;
  onPromoteEvilUnit?: (unitUid: string) => void;
  onDismissEvilUnit?: (unitUid: string) => void;
  onPlunderFallenRealm?: (realmId: KingdomRealmId) => void;
  onCollectFallenTribute?: (realmId: KingdomRealmId) => void;
  onOpenPolitics?: () => void;
  onRepairBuilding?: (buildingId: OwnKingdomBuildingId) => void;
  onRepairAllBuildings?: () => void;
  onToggleAutoRepair?: () => void;
  onSetGarrisonOrder?: (order: OwnKingdomGarrisonOrder) => void;
  onRecruitSovereignUnit?: (unitId: PlayerArmyUnitId, count: number) => void;
  onDismissSovereignUnit?: (unitId: PlayerArmyUnitId) => void;
  onAdjustArmyPost?: (post: ArmyPostAssignment, delta: number) => void;
  onSetSquadCommand?: (squad: ArmySquadId | 'all', command: ArmySquadCommand) => void;
  onBuyArmySupplies?: (kind: 'food' | 'dark_essence') => void;
  onLiberateOwnKingdomByRansom?: () => void;
  onFastTravelTo: (tx: number, ty: number, label: string) => void;
}

const TAX_COOLDOWN_SEC = 300;
const MAX_ACTIVE_EVIL_ARMY = 6;

const BLD_SHORT_LABELS: Record<OwnKingdomBuildingId, string> = {
  keep: 'Tvrz',
  town_hall: 'Radn.',
  walls: 'Brána',
  barracks: 'Kasár.',
  watchtower_w: 'Věž Z',
  watchtower_e: 'Věž V',
  forge: 'Kovár.',
  tavern: 'Host.',
  treasury: 'Pokl.',
  dark_altar: 'Oltář',
  cottage: 'Domy',
  farm: 'Pole',
  granary: 'Sýpka',
  lumbermill: 'Pila',
  quarry: 'Lom',
  gold_mine: 'Důl',
  market: 'Trh',
  alchemy_lab: 'Alch.',
  mage_tower: 'Mágové',
  shrine_light: 'Chrám',
};

const CAT_LABELS: { id: 'all' | OwnKingdomBuildingCategory; label: string }[] = [
  { id: 'all', label: 'Vše (20)' },
  { id: 'governance', label: 'Správa' },
  { id: 'housing_food', label: 'Bydlení & Jídlo' },
  { id: 'economy', label: 'Ekonomika' },
  { id: 'defense', label: 'Obrana' },
];

export const KingdomKarmaModal: React.FC<KingdomKarmaModalProps> = ({
  player,
  initialTab = 'kingdom',
  onClose,
  onBuyPlot,
  onBuildStructure,
  onUpgradeBuilding,
  onMoveBuilding,
  onCollectTax,
  onAdjustKarma,
  onPerformDarkRitual,
  onClaimDarkContract,
  onAdjustKingdomRep,
  onBuyShadowItem,
  onRecruitEvilUnit,
  onToggleEvilUnit,
  onSetEvilArmyOrder,
  onPayEvilArmyUpkeep,
  onPromoteEvilUnit,
  onDismissEvilUnit,
  onPlunderFallenRealm,
  onCollectFallenTribute,
  onOpenPolitics,
  onRepairBuilding,
  onRepairAllBuildings,
  onToggleAutoRepair,
  onSetGarrisonOrder,
  onRecruitSovereignUnit,
  onDismissSovereignUnit,
  onAdjustArmyPost,
  onSetSquadCommand,
  onBuyArmySupplies,
  onLiberateOwnKingdomByRansom,
  onFastTravelTo,
}) => {
  const [tab, setTab] = useState<KingdomModalTab>(initialTab);
  const [kingdomName, setKingdomName] = useState(player.ownKingdom?.name || 'Nové Království');
  const [selectedPlotId, setSelectedPlotId] = useState<OwnKingdomPlotId>(
    player.ownKingdom?.plotId ?? 'meadow_vale'
  );
  const [bldCat, setBldCat] = useState<'all' | OwnKingdomBuildingCategory>('all');
  const [showGrid, setShowGrid] = useState(true);
  const [selectedCell, setSelectedCell] = useState<{ x: number; y: number } | null>(null);
  const [movingBuildingId, setMovingBuildingId] = useState<OwnKingdomBuildingId | null>(null);

  const ownKingdom = player.ownKingdom ?? {
    owned: false,
    name: 'Nové Království',
    plotId: 'meadow_vale' as OwnKingdomPlotId,
    buildings: [],
    placements: [],
    lastTaxCollectSec: 0,
  };
  const activePlot = getOwnKingdomPlot(ownKingdom.owned ? ownKingdom.plotId : selectedPlotId);
  const economy = useMemo(() => computeOwnKingdomEconomy(player), [player]);
  const armyUpkeep = useMemo(() => computeEvilArmyUpkeep(player), [player]);
  const sovereignArmy = ensureSovereignArmy(player);
  const sovereignSoldiersCount = getTotalOwnedSoldiers(sovereignArmy);
  const sovereignCap = useMemo(() => computePlayerArmyCapacity(player), [player]);

  const karma = Math.max(-100, Math.min(100, Math.round(player.karma ?? 0)));
  const shadowRep = getKingdomRep(player, 'shadow_pact');
  const svetlohradRep = getKingdomRep(player, 'svetlohrad');
  const evilTolerates = isEvilToleratingPlayer(player);
  const evilArmy = player.evilArmy ?? [];
  const activeEvilCount = evilArmy.filter((u) => u.active).length;
  const activeArmyOrder: EvilArmyOrder = player.evilArmyOrder ?? 'follow';
  const svetlohradOwnedByPlayer = Boolean(
    player.worldPolitics && isPlayerOwnedRealm(player.worldPolitics, 'svetlohrad')
  );
  const svetlohradFallen = !svetlohradOwnedByPlayer && isKingdomKingSlain(player, 'svetlohrad');
  const svetFallRecord = player.fallenRealms?.svetlohrad;
  const lumeriaRep = getKingdomRep(player, 'lumeria');
  const lumeriaOwnedByPlayer = Boolean(
    player.worldPolitics && isPlayerOwnedRealm(player.worldPolitics, 'lumeria')
  );
  const lumeriaFallen = !lumeriaOwnedByPlayer && isKingdomKingSlain(player, 'lumeria');
  const lumFallRecord = player.fallenRealms?.lumeria;
  const worldClock = getWorldClock(player.playTimeSec);
  const chronicleEntries = player.worldChronicle ?? [];

  const matCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const it of player.inventory) {
      map[it.defId] = (map[it.defId] ?? 0) + it.quantity;
    }
    return map;
  }, [player.inventory]);

  const countMat = (defId: string) => matCounts[defId] ?? 0;

  // Build map of placed buildings on the 9x7 kingdom grid
  const gridOccupancy = useMemo(() => {
    const map = new Map<string, OwnKingdomBuildingId>();
    const placementLookup = new Map((ownKingdom.placements ?? []).map((p) => [p.id, p]));
    for (const bId of ownKingdom.buildings) {
      const def = OWN_KINGDOM_BUILDINGS.find((x) => x.id === bId);
      if (!def) continue;
      const pl = placementLookup.get(bId);
      const gx = pl ? pl.gridX : def.defaultGridX;
      const gy = pl ? pl.gridY : def.defaultGridY;
      map.set(`${gx}_${gy}`, bId);
    }
    return map;
  }, [ownKingdom.buildings, ownKingdom.placements]);

  const hasTreasury = ownKingdom.owned && ownKingdom.buildings.includes('treasury');
  const hasDarkAltar = ownKingdom.owned && ownKingdom.buildings.includes('dark_altar');
  const nowSec = Math.floor(Date.now() / 1000);
  const taxRemainingSec = Math.max(0, TAX_COOLDOWN_SEC - (nowSec - (ownKingdom.lastTaxCollectSec ?? 0)));
  const canCollectTax = hasTreasury && taxRemainingSec === 0;

  const chosenPlotDef = getOwnKingdomPlot(selectedPlotId);
  const canBuyPlot =
    !ownKingdom.owned && player.level >= OWN_KINGDOM_MIN_LEVEL && player.gold >= chosenPlotDef.costGold;

  const karmaStatus = useMemo(() => {
    const meta = getKarmaTitleMeta(karma);
    return {
      label: `${meta.title} (${karma > 0 ? `+${karma}` : karma})`,
      color: meta.color,
      detail: meta.summary,
    };
  }, [karma]);

  const damagedBuildingsSummary = useMemo(() => {
    if (!ownKingdom.owned) return { count: 0, gold: 0, wood: 0, stone: 0 };
    let count = 0;
    let gold = 0;
    let wood = 0;
    let stone = 0;
    for (const bId of ownKingdom.buildings) {
      const c = getRepairCostForBuilding(player, bId);
      if (c.missingPct > 0) {
        count++;
        gold += c.gold;
        wood += c.wood;
        stone += c.stone;
      }
    }
    return { count, gold, wood, stone };
  }, [ownKingdom.owned, ownKingdom.buildings, player]);

  const karmaPct = ((karma + 100) / 200) * 100;
  const darkPlotDiscount = ownKingdom.owned ? activePlot.darkDiscountMult : 1;
  const ritualGoldCost = Math.round((hasDarkAltar ? 500 : 1500) * darkPlotDiscount);

  const filteredBuildings = useMemo(
    () => OWN_KINGDOM_BUILDINGS.filter((b) => bldCat === 'all' || b.category === bldCat),
    [bldCat]
  );

  const handleGridCellClick = (gx: number, gy: number) => {
    const occupant = gridOccupancy.get(`${gx}_${gy}`);
    if (movingBuildingId) {
      if (!occupant) {
        onMoveBuilding?.(movingBuildingId, gx, gy);
        setMovingBuildingId(null);
        setSelectedCell(null);
      } else if (occupant === movingBuildingId) {
        setMovingBuildingId(null);
      } else {
        setMovingBuildingId(occupant);
      }
      return;
    }

    if (occupant) {
      if (onMoveBuilding) {
        setMovingBuildingId(occupant);
        setSelectedCell(null);
      }
    } else {
      setSelectedCell((prev) => (prev && prev.x === gx && prev.y === gy ? null : { x: gx, y: gy }));
    }
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[92vh] bg-[#0e131e] border border-slate-700 rounded-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-800 bg-[#121826]">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-base sm:text-lg font-bold text-stone-100 inline-flex items-center gap-2 whitespace-nowrap">
              <Crown className="w-5 h-5 text-amber-400" />
              Království & Diplomacie
            </h2>
            <div className="flex items-center gap-1 bg-[#0a0e17] p-1 rounded-md border border-slate-800 overflow-x-auto">
              <button
                onClick={() => setTab('kingdom')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  tab === 'kingdom' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                }`}
              >
                <Castle className="w-3.5 h-3.5" />
                Mé království
              </button>
              <button
                onClick={() => setTab('karma')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  tab === 'karma' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                }`}
              >
                <Scale className="w-3.5 h-3.5" />
                Karma & Reputace
              </button>
              <button
                onClick={() => setTab('shadow_market')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  tab === 'shadow_market' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                Stínový trh
                {evilTolerates && (
                  <span className="px-1 rounded text-[9px] font-bold bg-fuchsia-500/30 text-fuchsia-200">
                    OTEVŘEN
                  </span>
                )}
              </button>
              <button
                onClick={() => setTab('army')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  tab === 'army' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                }`}
              >
                <Swords className="w-3.5 h-3.5" />
                Armáda ({sovereignSoldiersCount}/{sovereignCap.maxSoldiers})
              </button>
              <button
                onClick={() => setTab('chronicle')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  tab === 'chronicle' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Kronika světa ({chronicleEntries.length})
              </button>
              {onOpenPolitics && (
                <button
                  onClick={onOpenPolitics}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded cursor-pointer whitespace-nowrap bg-sky-950/80 text-sky-200 border border-sky-500/50 hover:bg-sky-900"
                >
                  <Globe className="w-3.5 h-3.5" />
                  Politika & Svět (8)
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-sm font-mono-num font-bold text-amber-400">
              <Coins className="w-4 h-4" />
              <span>{player.gold.toLocaleString('cs-CZ')}</span>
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
          {/* TAB 1: OWN KINGDOM (CHAPTER 28) */}
          {tab === 'kingdom' && (
            <>
              {/* Materials strip */}
              <div className="p-2.5 rounded-lg bg-[#111928] border border-emerald-700/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-emerald-200">
                  <Trees className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    {player.level >= OWN_KINGDOM_MIN_LEVEL
                      ? 'Mistr surovin (Úr. 40+) AKTIVNÍ: Těž stromy, skály, rudy i krystaly po celém světě.'
                      : `Od ${OWN_KINGDOM_MIN_LEVEL}. úrovně (máš Úr. ${player.level}) odemkneš koupi pozemku a stavbu království.`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 font-mono-num text-[11px] text-stone-300">
                  <span>Dřevo: <strong className="text-amber-300">{countMat('mat_wood')}</strong></span>
                  <span>Kámen: <strong className="text-stone-100">{countMat('mat_stone')}</strong></span>
                  <span>Železo: <strong className="text-sky-300">{countMat('mat_iron')}</strong></span>
                  <span>Krystal: <strong className="text-purple-300">{countMat('mat_crystal')}</strong></span>
                </div>
              </div>

              {ownKingdom.owned && ownKingdom.occupiedBy && (
                <div className="p-3 rounded-xl bg-rose-950/75 border border-rose-500/75 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                  <div className="flex items-start gap-2 text-rose-100">
                    <ShieldAlert className="w-5 h-5 text-rose-300 shrink-0 mt-0.5 animate-bounce" />
                    <div>
                      <div className="font-bold text-rose-200">
                        TVÉ KRÁLOVSTVÍ JE OBSADENO ({POLITY_META[ownKingdom.occupiedBy].name})!
                      </div>
                      <div className="text-[11px] text-rose-200/90 mt-0.5">
                        Nepřátelská okupační posádka ({ownKingdom.occupierTroops ?? 10} vojáků) převzala hrad a zastavila výběr daní.
                        Osvoboď hrad osobně bojem, nebo zaplať výkupné za stažení nepřátel!
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onFastTravelTo(activePlot.tx, activePlot.ty + 8, `Osvobodit ${ownKingdom.name}`);
                        onClose();
                      }}
                      className="rounded-lg bg-rose-600 hover:bg-rose-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      Osvobodit bojem!
                    </button>
                    {onLiberateOwnKingdomByRansom && (
                      <button
                        type="button"
                        onClick={onLiberateOwnKingdomByRansom}
                        className="rounded-lg border border-amber-500/70 bg-amber-950/80 hover:bg-amber-900/80 px-3 py-1.5 text-xs font-bold text-amber-200 cursor-pointer"
                      >
                        Vykoupit hrad ({Math.max(450, (ownKingdom.occupierTroops ?? 10) * 65)} zl.)
                      </button>
                    )}
                  </div>
                </div>
              )}

              {!ownKingdom.owned ? (
                /* 4 Selectable Plots Purchase Flow */
                <div className="p-4 rounded-xl bg-[#121929] border border-amber-500/40 space-y-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-amber-300">
                      Vyber pozemek a založ vlastní království
                    </h3>
                    <p className="text-xs text-stone-300 mt-1 leading-relaxed">
                      Zvol si jednu ze <strong>4 strategických lokalit</strong> po celém světě. Každý pozemek nabízí
                      jiný ekonomický nebo bojový bonus a 63 stavebních polí (mřížka 9×7), na kterých můžeš libovolně
                      umisťovat 19 budov a rozvíjet své panství od <strong>Tábora až po Království</strong>.
                    </p>
                  </div>

                  {/* 4 Plot Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {OWN_KINGDOM_PLOTS.map((plot) => {
                      const isSel = selectedPlotId === plot.id;
                      return (
                        <div
                          key={plot.id}
                          onClick={() => setSelectedPlotId(plot.id)}
                          className={`p-3.5 rounded-lg border cursor-pointer transition-colors space-y-2 ${
                            isSel
                              ? 'bg-[#1a2236] border-amber-400 ring-1 ring-amber-400/50'
                              : 'bg-[#0b101b] border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-sm font-bold" style={{ color: plot.accentColor }}>
                                {plot.name}
                              </div>
                              <div className="text-[11px] text-stone-400">
                                {plot.regionLabel} · [{plot.tx}, {plot.ty}]
                              </div>
                            </div>
                            <span className="text-xs font-mono-num font-bold text-amber-300 shrink-0">
                              {plot.costGold.toLocaleString('cs-CZ')} zl.
                            </span>
                          </div>
                          <p className="text-xs text-stone-300 leading-snug">{plot.description}</p>
                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
                            <span className="text-[11px] font-medium text-emerald-300">{plot.bonusText}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onFastTravelTo(plot.tx, plot.ty + 14, `Pozemek: ${plot.name}`);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold bg-slate-800 hover:bg-slate-700 text-stone-200 rounded cursor-pointer shrink-0"
                            >
                              <Navigation className="w-3 h-3 text-amber-400" />
                              Prohlédnout
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Requirements & Purchase */}
                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-800">
                    <input
                      type="text"
                      value={kingdomName}
                      onChange={(e) => setKingdomName(e.target.value)}
                      maxLength={32}
                      placeholder="Název tvého království..."
                      className="flex-1 min-w-[200px] px-3 py-2 text-xs bg-[#0a0e17] border border-slate-700 rounded-md text-stone-100 focus:outline-none focus:border-amber-500"
                    />
                    <div className="text-xs font-mono-num">
                      <span className={player.level >= OWN_KINGDOM_MIN_LEVEL ? 'text-emerald-400' : 'text-rose-400'}>
                        Úr. {player.level}/{OWN_KINGDOM_MIN_LEVEL}
                      </span>
                      {' · '}
                      <span className={player.gold >= chosenPlotDef.costGold ? 'text-amber-400' : 'text-rose-400'}>
                        {chosenPlotDef.costGold.toLocaleString('cs-CZ')} zl.
                      </span>
                    </div>
                    <button
                      onClick={() => onBuyPlot(kingdomName.trim() || 'Nové Království', selectedPlotId)}
                      disabled={!canBuyPlot}
                      className={`inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold rounded-md cursor-pointer ${
                        canBuyPlot
                          ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14]'
                          : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                      }`}
                    >
                      {canBuyPlot ? <Crown className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                      Koupit „{chosenPlotDef.name}“
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Kingdom Header + 5 Development Stages */}
                  <div className="p-4 rounded-xl bg-[#131b2c] border border-amber-500/40 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-lg font-bold text-amber-300">{ownKingdom.name}</h3>
                          <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-amber-500/20 text-amber-200 border border-amber-500/50">
                            Fáze {economy.stageDef.stage}/5: {economy.stageDef.name}
                          </span>
                          <span className="text-xs font-mono-num text-emerald-400">
                            {economy.buildingCount} / {OWN_KINGDOM_BUILDINGS.length} budov
                          </span>
                          {(() => {
                            const pop = getOwnKingdomPopulation(player);
                            return (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded bg-cyan-950/70 text-cyan-200 border border-cyan-500/40 font-mono-num">
                                <Users className="w-3 h-3" />
                                {pop.population.toLocaleString('cs-CZ')} / {pop.maxPopulation.toLocaleString('cs-CZ')} obyvatel
                              </span>
                            );
                          })()}
                        </div>
                        <p className="text-xs text-stone-400 mt-0.5">
                          Lokalita: <strong style={{ color: economy.plot.accentColor }}>{economy.plot.name}</strong> [
                          {economy.plot.tx}, {economy.plot.ty}] · {economy.plot.bonusText}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {hasTreasury && (
                          <button
                            onClick={onCollectTax}
                            disabled={!canCollectTax}
                            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-md cursor-pointer ${
                              canCollectTax
                                ? 'bg-emerald-500 hover:bg-emerald-400 text-[#0b0e14]'
                                : 'bg-slate-800 text-stone-400 cursor-not-allowed'
                            }`}
                          >
                            <Coins className="w-3.5 h-3.5" />
                            {canCollectTax
                              ? `Vybrat daně (+${economy.taxGold.toLocaleString('cs-CZ')} zl.)`
                              : `Daně za ${taxRemainingSec}s`}
                          </button>
                        )}
                        <button
                          onClick={() => {
                            onFastTravelTo(economy.plot.tx, economy.plot.ty + 14, ownKingdom.name);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0b0e14] rounded-md cursor-pointer"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          Cestovat
                        </button>
                      </div>
                    </div>

                    {/* 5 Stage Stepper */}
                    <div className="grid grid-cols-5 gap-1.5">
                      {OWN_KINGDOM_STAGES.map((st) => {
                        const reached = economy.stageDef.stage >= st.stage;
                        return (
                          <div
                            key={st.stage}
                            className={`px-2 py-1.5 rounded border text-center ${
                              reached
                                ? 'bg-emerald-950/40 border-emerald-500/60 text-emerald-200'
                                : 'bg-[#0b101b] border-slate-800 text-stone-500'
                            }`}
                          >
                            <div className="text-[11px] font-bold truncate">
                              {st.stage}. {st.name}
                            </div>
                            <div className="text-[9px] font-mono-num">
                              {st.minBuildings}+ budov{st.requiresKeep ? ' + Tvrz' : ''}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Economy Stats Row */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="p-2.5 rounded-lg bg-[#0b101b] border border-slate-800">
                        <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                          <Wheat className="w-3.5 h-3.5 text-amber-400" />
                          Jídlo (produkce / spotřeba)
                        </div>
                        <div
                          className={`text-sm font-mono-num font-bold mt-0.5 ${
                            economy.foodBalance >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {economy.foodProd} / {economy.foodNeed} ({economy.foodBalance >= 0 ? '+' : ''}
                          {economy.foodBalance})
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#0b101b] border border-slate-800">
                        <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                          <Users className="w-3.5 h-3.5 text-sky-400" />
                          Pracovní síla (volní / celkem)
                        </div>
                        <div
                          className={`text-sm font-mono-num font-bold mt-0.5 ${
                            economy.workersFree >= 0 ? 'text-sky-300' : 'text-rose-400'
                          }`}
                        >
                          {economy.workersFree} volných / {economy.workersCap}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#0b101b] border border-slate-800">
                        <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                          <Heart className="w-3.5 h-3.5 text-rose-400" />
                          Spokojenost poddaných
                        </div>
                        <div
                          className={`text-sm font-mono-num font-bold mt-0.5 ${
                            economy.happiness >= 65
                              ? 'text-emerald-400'
                              : economy.happiness >= 40
                                ? 'text-amber-300'
                                : 'text-rose-400'
                          }`}
                        >
                          {economy.happiness} %
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#0b101b] border border-slate-800">
                        <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                          <Shield className="w-3.5 h-3.5 text-indigo-400" />
                          Obrana & pasivní suroviny
                        </div>
                        <div className="text-sm font-mono-num font-bold text-indigo-300 mt-0.5">
                          Obrana {economy.defensePower}
                          {(economy.passiveWood > 0 || economy.passiveStone > 0 || economy.passiveIron > 0) && (
                            <span className="text-[10px] text-stone-400 font-normal ml-1.5">
                              (+{economy.passiveWood}d/{economy.passiveStone}k/{economy.passiveIron}ž)
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Interactive 9x7 Free-Placement Parcel Grid */}
                  <div className="p-3.5 rounded-xl bg-[#101725] border border-slate-800 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <LayoutGrid className="w-4 h-4 text-amber-400" />
                        <span className="text-xs font-bold text-stone-100">
                          Plánovač pozemku (9×7) — volné umisťování a přesouvání budov
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {movingBuildingId && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-sky-300 bg-sky-950/50 border border-sky-500/50 px-2 py-0.5 rounded">
                            <Move className="w-3 h-3" />
                            Klikni na volné pole pro přesun: {BLD_SHORT_LABELS[movingBuildingId]}
                          </span>
                        )}
                        {selectedCell && !movingBuildingId && (
                          <span className="text-[11px] text-emerald-300 font-mono-num">
                            Vybrané pole pro stavbu: [{selectedCell.x + 1}, {selectedCell.y + 1}]
                          </span>
                        )}
                        <button
                          onClick={() => setShowGrid((v) => !v)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-stone-300 rounded cursor-pointer"
                        >
                          {showGrid ? 'Skrýt plánovač' : 'Zobrazit plánovač'}
                        </button>
                      </div>
                    </div>

                    {showGrid && (
                      <div className="grid grid-cols-9 gap-1 bg-[#090d16] p-2 rounded-lg border border-slate-800">
                        {Array.from({ length: OWN_KINGDOM_GRID_ROWS }).map((_, gy) =>
                          Array.from({ length: OWN_KINGDOM_GRID_COLS }).map((__, gx) => {
                            const occ = gridOccupancy.get(`${gx}_${gy}`);
                            const isMoving = occ && movingBuildingId === occ;
                            const isSel = selectedCell && selectedCell.x === gx && selectedCell.y === gy;
                            return (
                              <button
                                key={`${gx}_${gy}`}
                                type="button"
                                onClick={() => handleGridCellClick(gx, gy)}
                                className={`h-8 sm:h-9 rounded text-[9px] sm:text-[10px] font-bold border transition-colors cursor-pointer truncate px-0.5 ${
                                  isMoving
                                    ? 'bg-sky-500/30 border-sky-400 text-sky-200 ring-1 ring-sky-400'
                                    : occ
                                      ? 'bg-emerald-950/70 border-emerald-600/70 text-emerald-200 hover:border-amber-400'
                                      : isSel
                                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                                        : 'bg-[#101827] border-slate-800/90 text-slate-600 hover:border-slate-600'
                                }`}
                                title={
                                  occ
                                    ? `${OWN_KINGDOM_BUILDINGS.find((b) => b.id === occ)?.name} (klikni pro přesun)`
                                    : `Volné stavební pole [${gx + 1}, ${gy + 1}]`
                                }
                              >
                                {occ ? BLD_SHORT_LABELS[occ] : isSel ? '★' : '·'}
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>

                  {/* Chapter 35-36 & 43: Kingdom Defense Orders & Building Damage / Repair Control */}
                  <div className="p-3.5 rounded-xl bg-[#121826] border border-slate-800 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-sm font-bold text-stone-100 inline-flex items-center gap-1.5">
                          <Shield className="w-4 h-4 text-sky-400" />
                          Obrana království, taktický rozkaz posádky a opravy budov
                        </h4>
                        <p className="text-xs text-stone-400">
                          Při útoku nepřátelského vojska na tvé království se posádka řídí zvoleným rozkazem. Poškozené budovy mají nižší výnos, zničené (0 %) nefungují až do opravy.
                        </p>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs text-stone-200 cursor-pointer bg-slate-900/80 border border-slate-700 px-2.5 py-1.5 rounded-lg">
                        <input
                          type="checkbox"
                          checked={ownKingdom.autoRepairEnabled !== false}
                          onChange={() => onToggleAutoRepair?.()}
                          className="accent-amber-400"
                        />
                        <span>Automatické opravy dělníky</span>
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { id: 'defend_walls', label: 'Bránit hradby', hint: 'Obranný prstenec na obvodu sídla' },
                            { id: 'protect_keep', label: 'Chránit palác', hint: 'Sevřená obrana kolem hlavní tvrze (+15 % výdrž)' },
                            { id: 'sally_forth', label: 'Výpad do útoku', hint: 'Útočný protiúder proti obléhatelům (+20 % útok)' },
                          ] as { id: OwnKingdomGarrisonOrder; label: string; hint: string }[]
                        ).map((ord) => {
                          const activeOrd = (ownKingdom.garrisonOrder ?? 'defend_walls') === ord.id;
                          return (
                            <button
                              key={ord.id}
                              onClick={() => onSetGarrisonOrder?.(ord.id)}
                              title={ord.hint}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition ${
                                activeOrd
                                  ? 'bg-sky-950/85 border-sky-400 text-sky-200'
                                  : 'bg-slate-900 border-slate-800 text-stone-400 hover:text-stone-200'
                              }`}
                            >
                              {ord.label}
                            </button>
                          );
                        })}
                      </div>

                      {damagedBuildingsSummary.count > 0 ? (
                        <button
                          onClick={() => onRepairAllBuildings?.()}
                          disabled={
                            player.gold < damagedBuildingsSummary.gold ||
                            countMat('mat_wood') < damagedBuildingsSummary.wood ||
                            countMat('mat_stone') < damagedBuildingsSummary.stone
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0b0e14] disabled:opacity-40 cursor-pointer"
                        >
                          <Hammer className="w-3.5 h-3.5" />
                          Opravit vše ({damagedBuildingsSummary.count}) · {damagedBuildingsSummary.gold} zl.,{' '}
                          {damagedBuildingsSummary.wood} dřeva, {damagedBuildingsSummary.stone} kamene
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-emerald-400">
                          ✓ Všechny postavené budovy jsou 100 % v pořádku
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Building Category Filters */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 flex-wrap">
                      {CAT_LABELS.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => setBldCat(c.id)}
                          className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                            bldCat === c.id ? 'bg-slate-700 text-white' : 'bg-[#121826] text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                    <span className="text-[11px] text-stone-400">
                      Tip: Klikni na volné pole v plánovači výše, pokud chceš vybrat přesné místo stavby.
                    </span>
                  </div>

                  {/* Passive Mining & Fortification Summary */}
                  <div className="p-3 rounded-lg bg-[#0d1422] border border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
                    <div className="flex flex-wrap items-center gap-3 text-stone-300">
                      <span className="font-bold text-amber-300">Těžba při výběru daní:</span>
                      <span>Kámen: <b className="text-stone-100">+{economy.passiveStone}</b></span>
                      <span>Dřevo: <b className="text-emerald-300">+{economy.passiveWood}</b></span>
                      <span>Železo: <b className="text-sky-300">+{economy.passiveIron}</b></span>
                      <span>Zlatá ruda: <b className="text-amber-300">+{economy.passiveGoldOre}</b></span>
                      <span>Byliny: <b className="text-lime-300">+{economy.passiveHerb}</b></span>
                    </div>
                    <div className="text-[11px] text-sky-300">
                      {economy.wallLevel > 0
                        ? `Hradby Úr.${economy.wallLevel}/${OWN_KINGDOM_MAX_BUILDING_LEVEL} (-${economy.wallSiegeReductionPct}% poškození při obléhání + salvy šípů)`
                        : 'Hradby nepostaveny — postav Kamenné hradby v sekci Obrana!'}
                    </div>
                  </div>

                  {/* 20 Buildable & Upgradeable Kingdom Structures */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredBuildings.map((b) => {
                      const built = ownKingdom.buildings.includes(b.id);
                      const curLevel = built ? getOwnBuildingLevel(player, b.id) : 0;
                      const upgCost = built ? getOwnBuildingUpgradeCost(b.id, curLevel) : null;
                      const bHp = built ? getOwnBuildingHealth(player, b.id) : 100;
                      const dmgMeta = getBuildingDamageMeta(bHp);
                      const repCost = built && bHp < 100 ? getRepairCostForBuilding(player, b.id) : null;
                      const canRepairThis =
                        repCost !== null &&
                        player.gold >= repCost.gold &&
                        countMat('mat_wood') >= repCost.wood &&
                        countMat('mat_stone') >= repCost.stone;
                      const mats = [
                        { itemDefId: 'mat_wood', qty: b.woodCost },
                        { itemDefId: 'mat_stone', qty: b.stoneCost },
                        { itemDefId: 'mat_iron', qty: b.ironCost },
                        { itemDefId: 'mat_crystal', qty: b.crystalCost },
                      ].filter((m) => m.qty > 0);
                      const goldOk = player.gold >= b.goldCost;
                      const matsOk = mats.every((m) => countMat(m.itemDefId) >= m.qty);
                      const canBuild = !built && goldOk && matsOk;
                      return (
                        <div
                          key={b.id}
                          className={`p-3.5 rounded-lg border flex flex-col justify-between gap-2.5 ${
                            built
                              ? bHp <= 0
                                ? 'bg-rose-950/35 border-rose-600/70'
                                : bHp < 80
                                  ? 'bg-amber-950/25 border-amber-600/60'
                                  : 'bg-[#11211b] border-emerald-600/60'
                              : 'bg-[#121826] border-slate-800'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="font-display text-sm font-bold text-stone-100">
                                {b.name}
                                {built && (
                                  <span className="ml-1.5 rounded bg-amber-500/20 border border-amber-400/50 px-1.5 py-0.5 text-[10px] font-mono-num text-amber-300">
                                    Úr. {curLevel}/{OWN_KINGDOM_MAX_BUILDING_LEVEL}
                                  </span>
                                )}
                              </h4>
                              {built ? (
                                <span
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold shrink-0"
                                  style={{ color: dmgMeta.color }}
                                >
                                  {bHp >= 100 ? <Check className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                                  {dmgMeta.label} ({bHp} %)
                                </span>
                              ) : (
                                <span className="text-[11px] font-mono-num text-amber-400 shrink-0">
                                  {b.goldCost.toLocaleString('cs-CZ')} zl.
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-stone-400 mt-1 leading-snug">{b.description}</p>
                            <div className="text-[11px] text-emerald-300 mt-1.5 font-medium">
                              {b.perkText}
                              {built && bHp < 100 && (
                                <span className="ml-1 text-amber-300">
                                  (výkon {Math.round(dmgMeta.efficiencyMult * 100)} %)
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-2 mt-1.5 text-[10px] font-mono-num text-stone-400">
                              {b.foodDelta !== 0 && (
                                <span className={b.foodDelta > 0 ? 'text-emerald-300' : 'text-amber-300'}>
                                  Jídlo {b.foodDelta > 0 ? `+${b.foodDelta}` : b.foodDelta}
                                </span>
                              )}
                              {b.workersDelta !== 0 && (
                                <span className={b.workersDelta > 0 ? 'text-sky-300' : 'text-stone-300'}>
                                  Lid {b.workersDelta > 0 ? `+${b.workersDelta}` : b.workersDelta}
                                </span>
                              )}
                              {b.happinessDelta !== 0 && (
                                <span className={b.happinessDelta > 0 ? 'text-emerald-300' : 'text-rose-300'}>
                                  Morálka {b.happinessDelta > 0 ? `+${b.happinessDelta}%` : `${b.happinessDelta}%`}
                                </span>
                              )}
                            </div>
                          </div>

                          {built && repCost && (
                            <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
                              <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
                                <div
                                  className="h-full"
                                  style={{ width: `${bHp}%`, backgroundColor: dmgMeta.color }}
                                />
                              </div>
                              <button
                                onClick={() => onRepairBuilding?.(b.id)}
                                disabled={!canRepairThis}
                                className={`w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-bold rounded-md cursor-pointer ${
                                  canRepairThis
                                    ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14]'
                                    : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                                }`}
                              >
                                <Hammer className="w-3.5 h-3.5" />
                                Opravit ({repCost.gold} zl., {repCost.wood} dřeva, {repCost.stone} kamene)
                              </button>
                            </div>
                          )}

                          {built && upgCost && onUpgradeBuilding && (() => {
                            const upgMats = [
                              { itemDefId: 'mat_wood', qty: upgCost.wood },
                              { itemDefId: 'mat_stone', qty: upgCost.stone },
                              { itemDefId: 'mat_iron', qty: upgCost.iron },
                              { itemDefId: 'mat_crystal', qty: upgCost.crystal },
                            ].filter((m) => m.qty > 0);
                            const upgGoldOk = player.gold >= upgCost.gold;
                            const upgMatsOk = upgMats.every((m) => countMat(m.itemDefId) >= m.qty);
                            const canUpg = upgGoldOk && upgMatsOk;
                            return (
                              <div className="space-y-1.5 pt-2 border-t border-emerald-900/60">
                                <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] font-mono-num">
                                  <span className={upgGoldOk ? 'text-amber-300' : 'text-rose-400'}>
                                    Zlato: {upgCost.gold.toLocaleString('cs-CZ')}
                                  </span>
                                  {upgMats.map((m) => {
                                    const have = countMat(m.itemDefId);
                                    return (
                                      <span
                                        key={m.itemDefId}
                                        className={have >= m.qty ? 'text-emerald-300' : 'text-rose-400'}
                                      >
                                        {ITEMS[m.itemDefId]?.name ?? m.itemDefId}: {have}/{m.qty}
                                      </span>
                                    );
                                  })}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onUpgradeBuilding(b.id)}
                                  disabled={!canUpg}
                                  className={`w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-bold rounded-md cursor-pointer ${
                                    canUpg
                                      ? 'bg-emerald-500 hover:bg-emerald-400 text-[#07110d]'
                                      : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                                  }`}
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                  Vylepšit na Úr. {upgCost.nextLevel}/{OWN_KINGDOM_MAX_BUILDING_LEVEL} (+58 % výkonu)
                                </button>
                              </div>
                            );
                          })()}

                          {built && !upgCost && (
                            <div className="pt-2 border-t border-emerald-900/50 text-center text-[11px] font-bold text-amber-300">
                              ★ Maximální úroveň ({OWN_KINGDOM_MAX_BUILDING_LEVEL}/{OWN_KINGDOM_MAX_BUILDING_LEVEL})
                            </div>
                          )}

                          {!built && (
                            <div className="space-y-2 pt-2 border-t border-slate-800/80">
                              <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[11px] font-mono-num">
                                <span className={goldOk ? 'text-amber-400' : 'text-rose-400'}>
                                  Zlato: {b.goldCost.toLocaleString('cs-CZ')}
                                </span>
                                {mats.map((m) => {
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
                                onClick={() => {
                                  onBuildStructure(b.id, selectedCell?.x, selectedCell?.y);
                                  setSelectedCell(null);
                                }}
                                disabled={!canBuild}
                                className={`w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-bold rounded-md cursor-pointer ${
                                  canBuild
                                    ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14]'
                                    : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                                }`}
                              >
                                <Hammer className="w-3.5 h-3.5" />
                                {selectedCell
                                  ? `Postavit na [${selectedCell.x + 1}, ${selectedCell.y + 1}]`
                                  : 'Postavit budovu'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {/* TAB 2: SEPARATE PERSONAL KARMA & KINGDOM REPUTATIONS (CHAPTER 29) */}
          {tab === 'karma' && (
            <div className="space-y-4">
              {/* Personal Karma Meter */}
              <div className="p-4 rounded-xl bg-[#121826] border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-stone-100">
                      Osobní Karma (-100 až +100) — oddělená od diplomacie
                    </h3>
                    <div className="text-xs font-semibold mt-0.5" style={{ color: karmaStatus.color }}>
                      {karmaStatus.label}
                    </div>
                  </div>
                  <div className="text-2xl font-mono-num font-bold" style={{ color: karmaStatus.color }}>
                    {karma > 0 ? `+${karma}` : karma}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="relative h-3.5 rounded-full overflow-hidden bg-gradient-to-r from-fuchsia-700 via-slate-700 to-emerald-500 border border-slate-700">
                    <div
                      className="absolute top-0 bottom-0 w-1.5 bg-white shadow"
                      style={{ left: `calc(${karmaPct}% - 3px)` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono-num text-stone-400">
                    <span className="text-fuchsia-300">-100 (Temná armáda)</span>
                    <span className="text-rose-300">-20 (Tolerance zlých + Trh)</span>
                    <span>0 (Neutrální)</span>
                    <span className="text-emerald-300">+100 (Světlo)</span>
                  </div>
                </div>

                <p className="text-xs text-stone-300 leading-relaxed">{karmaStatus.detail}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-800">
                  <button
                    onClick={() => onAdjustKarma(-25, ritualGoldCost, 'Provedl jsi Temný rituál krve!')}
                    disabled={karma <= -100 || player.gold < ritualGoldCost}
                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      karma > -100 && player.gold >= ritualGoldCost
                        ? 'bg-fuchsia-950/40 hover:bg-fuchsia-950/70 border-fuchsia-700/60'
                        : 'bg-slate-900 border-slate-800 opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div className="text-xs font-bold text-fuchsia-300 inline-flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5" />
                      Temný rituál krve (osobní morálka)
                    </div>
                    <div className="text-[11px] text-stone-400 mt-0.5">
                      Karma -25 · Pakt Stínů +12 · {ritualGoldCost.toLocaleString('cs-CZ')} zl.
                    </div>
                  </button>

                  <button
                    onClick={() => onAdjustKarma(20, 1500, 'Vykonal jsi šlechetnou pouť a almužnu Světla.')}
                    disabled={karma >= 100 || player.gold < 1500}
                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      karma < 100 && player.gold >= 1500
                        ? 'bg-emerald-950/40 hover:bg-emerald-950/70 border-emerald-700/60'
                        : 'bg-slate-900 border-slate-800 opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div className="text-xs font-bold text-emerald-300 inline-flex items-center gap-1.5">
                      <Crown className="w-3.5 h-3.5" />
                      Almužna Chrámu Světla
                    </div>
                    <div className="text-[11px] text-stone-400 mt-0.5">Karma +20 · Lumerie +10 · 1 500 zl.</div>
                  </button>
                </div>

                {karma <= -100 && (
                  <div className="p-2.5 rounded-lg bg-fuchsia-950/45 border border-fuchsia-500/60 text-xs text-fuchsia-200 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <Sparkles className="w-3.5 h-3.5 text-fuchsia-300" />
                      Aura Temného vládce (-100) AKTIVNÍ
                    </span>
                    <span className="font-mono-num text-[11px] text-fuchsia-300">
                      +22 Útok · +22 Magie · +6 % Lifesteal · Verbování Temné armády povoleno
                    </span>
                  </div>
                )}

                {/* Chapter 31: 4 Sacrificial Dark Rituals */}
                {onPerformDarkRitual && (
                  <div className="pt-2 border-t border-slate-800 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-fuchsia-300">
                        Temné obětní rituály Přítmí (provedeno: {player.darkRitualsPerformed ?? 0}×)
                      </span>
                      <span className="text-[11px] text-stone-400">
                        Obětuj trofeje z temnot pro rychlý pád karmy, přízeň Paktu Stínů a bojové požehnání.
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {DARK_RITUAL_DEFS.map((rit) => {
                        const effGold = Math.round(rit.goldCost * (hasDarkAltar ? 0.7 : 1) * darkPlotDiscount);
                        const matHave = rit.materialId ? countMat(rit.materialId) : 0;
                        const matNeed = rit.materialQty ?? 0;
                        const matName = rit.materialId ? ITEMS[rit.materialId]?.name ?? rit.materialId : '';
                        const canDo = player.gold >= effGold && (!rit.materialId || matHave >= matNeed);
                        return (
                          <div
                            key={rit.id}
                            className="p-2.5 rounded-lg bg-[#151022] border border-fuchsia-900/60 flex flex-col justify-between gap-2"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-fuchsia-200">{rit.name}</span>
                                <span className="text-[11px] font-mono-num text-amber-300">
                                  {effGold.toLocaleString('cs-CZ')} zl.
                                </span>
                              </div>
                              <p className="text-[11px] text-stone-400 mt-0.5 leading-snug">{rit.description}</p>
                              <div className="text-[10px] font-mono-num text-fuchsia-300 mt-1">
                                Karma {rit.karmaDelta} · Pakt Stínů +{rit.shadowRepDelta} · {rit.buffLabel}
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                              {rit.materialId ? (
                                <span
                                  className={`text-[11px] font-mono-num ${
                                    matHave >= matNeed ? 'text-emerald-400' : 'text-rose-400'
                                  }`}
                                >
                                  {matName}: {matHave}/{matNeed}
                                </span>
                              ) : (
                                <span />
                              )}
                              <button
                                onClick={() => onPerformDarkRitual(rit.id)}
                                disabled={!canDo}
                                className={`px-3 py-1 text-[11px] font-bold rounded cursor-pointer ${
                                  canDo
                                    ? 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white'
                                    : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                                }`}
                              >
                                Obětovat
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 4 Separate Kingdom Reputations */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-stone-100">
                    Samostatná Reputace jednotlivých království a frakcí (-100 až +100)
                  </h3>
                  <span className="text-[11px] text-stone-400">
                    Každé království tě posuzuje zvlášť — můžeš být např. spojenec Železných klanů a ve válce se Světlohradem.
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {KINGDOM_REALM_DEFS.map((realm) => {
                    const rep = getKingdomRep(player, realm.id);
                    const standing = getKingdomStanding(rep);
                    const barPct = ((rep + 100) / 200) * 100;
                    const giftCost = realm.id === 'shadow_pact' ? Math.round(1200 * darkPlotDiscount) : 1400;
                    return (
                      <div
                        key={realm.id}
                        className="p-3.5 rounded-xl bg-[#111827] border border-slate-800 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold" style={{ color: realm.accentColor }}>
                              {realm.name}
                            </div>
                            <div className="text-[11px] font-semibold" style={{ color: standing.color }}>
                              {standing.label} ({rep > 0 ? `+${rep}` : rep})
                            </div>
                          </div>
                          <span className="text-[10px] uppercase tracking-wide px-2 py-0.5 rounded bg-slate-800 text-stone-300">
                            {realm.alignment === 'good'
                              ? 'Řád'
                              : realm.alignment === 'evil'
                                ? 'Temnota'
                                : 'Neutrální'}
                          </span>
                        </div>

                        <div className="relative h-2 rounded-full overflow-hidden bg-gradient-to-r from-rose-700 via-slate-700 to-emerald-500">
                          <div
                            className="absolute top-0 bottom-0 w-1.5 bg-white"
                            style={{ left: `calc(${barPct}% - 3px)` }}
                          />
                        </div>

                        <p className="text-[11px] text-stone-300 leading-snug">{realm.description}</p>
                        <div className="text-[11px] text-emerald-300/90">Bonus: {realm.perkAtFriendly}</div>

                        {onAdjustKingdomRep && (
                          <div className="flex flex-wrap gap-2 pt-1.5 border-t border-slate-800/80">
                            <button
                              onClick={() =>
                                onAdjustKingdomRep(
                                  realm.id,
                                  20,
                                  realm.alignment === 'evil' ? -8 : realm.alignment === 'good' ? 4 : 0,
                                  giftCost,
                                  `Poslal jsi diplomatický dar frakci ${realm.name}.`
                                )
                              }
                              disabled={rep >= 100 || player.gold < giftCost}
                              className={`flex-1 py-1.5 px-2 text-[11px] font-bold rounded cursor-pointer ${
                                rep < 100 && player.gold >= giftCost
                                  ? 'bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/60 text-emerald-200'
                                  : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                              }`}
                            >
                              Diplomatický dar (+20 · {giftCost} zl.)
                            </button>
                            <button
                              onClick={() =>
                                onAdjustKingdomRep(
                                  realm.id,
                                  -30,
                                  realm.alignment === 'good' ? -10 : 0,
                                  0,
                                  `Vyhlásil jsi nepřátelství frakci ${realm.name}!`
                                )
                              }
                              disabled={rep <= -100}
                              className={`py-1.5 px-2.5 text-[11px] font-bold rounded cursor-pointer inline-flex items-center gap-1 ${
                                rep > -100
                                  ? 'bg-rose-950/50 hover:bg-rose-900/60 border border-rose-700/60 text-rose-200'
                                  : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                              }`}
                            >
                              <Swords className="w-3 h-3" />
                              Válka (-30)
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Great Good Kingdom: Světlohrad (300×200) + Chapter 32 Fallen King Consequences */}
              <div className="p-4 rounded-xl bg-[#111928] border border-sky-500/40 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm sm:text-base font-bold text-sky-300">
                    Velké království Světlohrad ({SVETLOHRAD_W}×{SVETLOHRAD_H} · Velekrál Aurelius IV. Úr. 120)
                  </h3>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                      svetlohradOwnedByPlayer
                        ? 'bg-sky-950 text-sky-200 border border-sky-500/60'
                        : svetlohradFallen
                          ? 'bg-fuchsia-950 text-fuchsia-300 border border-fuchsia-600/60'
                          : svetlohradRep <= -20 || (ownKingdom.owned && karma <= -35)
                            ? 'bg-rose-950 text-rose-300 border border-rose-600/60'
                            : 'bg-emerald-950 text-emerald-300 border border-emerald-600/60'
                    }`}
                  >
                    {svetlohradOwnedByPlayer
                      ? `POD TVOU KORUNOU — ${getPolityRulerStatus(player, 'svetlohrad').leaderTitle}`
                      : svetlohradFallen
                        ? `KRÁL PADL — Bezvládí (${svetFallRecord?.slainDefendersCount ?? 1} trvale padlých)`
                        : svetlohradRep <= -20 || (ownKingdom.owned && karma <= -35)
                          ? 'VE VÁLCE (Stráže útočí)'
                          : 'Mírový stav'}
                  </span>
                </div>

                <p className="text-xs text-stone-300 leading-relaxed">
                  Rozsáhlá 3prstencová metropole s 8 čtvrtěmi (Velké tržiště, Katedrála Úsvitu, řemeslnické výhně, mlýny
                  a statky), 12 věžemi a 16 pojmenovanými obyvateli s 24hodinovým denním a nočním režimem. Pod Velkým
                  hradem leží 3patrové podzemí vedoucí k trůnu Velekrále Aurelia IV. (Úr. 120).
                </p>

                {svetlohradFallen && (
                  <div className="p-3 rounded-lg bg-rose-950/45 border border-rose-700/60 text-xs text-rose-200 space-y-2">
                    <div className="leading-snug">
                      <strong>Trvalé důsledky smrti krále:</strong> Žijící měšťané a dosud nezabití obránci Světlohradu
                      zůstávají naživu, ale žádný padlý strážce se již nikdy neobnoví (trvale padlo:{' '}
                      <strong className="font-mono-num">{svetFallRecord?.slainDefendersCount ?? 1}</strong>). Obchod ve
                      Světlohradu se zhroutil (+65 % přirážka, 25 % výkup).
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {onPlunderFallenRealm && !svetFallRecord?.treasuryPlundered && (
                        <button
                          onClick={() => onPlunderFallenRealm('svetlohrad')}
                          className="px-3 py-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0b0e14] rounded cursor-pointer"
                        >
                          Vyrabovat Královskou klenotnici (+18 000 zl. + 3× Prázdnotový krystal · Karma -20)
                        </button>
                      )}
                      {onCollectFallenTribute && (
                        <button
                          onClick={() => onCollectFallenTribute('svetlohrad')}
                          disabled={nowSec - (svetFallRecord?.lastTributeSec ?? 0) < TAX_COOLDOWN_SEC}
                          className={`px-3 py-1.5 text-xs font-bold rounded cursor-pointer ${
                            nowSec - (svetFallRecord?.lastTributeSec ?? 0) >= TAX_COOLDOWN_SEC
                              ? 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white'
                              : 'bg-slate-800 text-stone-400 cursor-not-allowed'
                          }`}
                        >
                          {nowSec - (svetFallRecord?.lastTributeSec ?? 0) >= TAX_COOLDOWN_SEC
                            ? 'Vymoci okupační tribut (+4 500 zl. · Karma -8)'
                            : `Okupační tribut za ${TAX_COOLDOWN_SEC - (nowSec - (svetFallRecord?.lastTributeSec ?? 0))}s`}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={() => {
                      onFastTravelTo(476, SVETLOHRAD_TY, 'Východní brána Světlohradu');
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-sky-500 hover:bg-sky-400 text-[#0b0e14] rounded-md cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    K východní bráně [476, {SVETLOHRAD_TY}]
                  </button>
                  <button
                    onClick={() => {
                      onFastTravelTo(SVETLOHRAD_TX, SVETLOHRAD_TY - 10, 'Hradní citadela Světlohradu');
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 rounded-md cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Vstup do 3patrového podzemí [{SVETLOHRAD_TX}, {SVETLOHRAD_TY - 15}]
                  </button>
                </div>
              </div>

              {/* Second Good Kingdom: Lumeria / Vesperhrad Castle + 3-Floor Royal Undercroft (High King Aldemar III Lv. 120) */}
              <div className="p-4 rounded-xl bg-[#101827] border border-amber-500/35 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm sm:text-base font-bold text-amber-300">
                    Království Lumerie — Hrad Vesperhrad (Nejvyšší král Aldemar III. Úr. 120)
                  </h3>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                      lumeriaOwnedByPlayer
                        ? 'bg-sky-950 text-sky-200 border border-sky-500/60'
                        : lumeriaFallen
                          ? 'bg-fuchsia-950 text-fuchsia-300 border border-fuchsia-600/60'
                          : lumeriaRep <= -20
                            ? 'bg-rose-950 text-rose-300 border border-rose-600/60'
                            : 'bg-emerald-950 text-emerald-300 border border-emerald-600/60'
                    }`}
                  >
                    {lumeriaOwnedByPlayer
                      ? `POD TVOU KORUNOU — ${getPolityRulerStatus(player, 'lumeria').leaderTitle}`
                      : lumeriaFallen
                        ? `KRÁL PADL — Bezvládí (${lumFallRecord?.slainDefendersCount ?? 1} trvale padlých)`
                        : lumeriaRep <= -20
                          ? 'VE VÁLCE (Lví garda útočí)'
                          : 'Mírový stav'}
                  </span>
                </div>

                <p className="text-xs text-stone-300 leading-relaxed">
                  Hlavní město Vesperhrad chrání Lví garda Lumerie. Za královským palácem vede sestup do 3patrového
                  Královského podzemí hradu Lumerie (1. patro kasárna, 2. patro královské archivy, 3. patro trůnní síň
                  Nejvyššího krále Aldemara III. Úr. 120).
                </p>

                {lumeriaFallen && (
                  <div className="p-3 rounded-lg bg-rose-950/45 border border-rose-700/60 text-xs text-rose-200 space-y-2">
                    <div className="leading-snug">
                      <strong>Trvalé důsledky smrti krále Lumerie:</strong> Obyvatelé Vesperhradu, Útočiště i osad
                      zůstávají naživu, ale padlí strážci Lumerie se již nikdy neobnovují (trvale padlo:{' '}
                      <strong className="font-mono-num">{lumFallRecord?.slainDefendersCount ?? 1}</strong>) a ceny ve
                      všech městech Lumerie vzrostly o +65 %.
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {onPlunderFallenRealm && !lumFallRecord?.treasuryPlundered && (
                        <button
                          onClick={() => onPlunderFallenRealm('lumeria')}
                          className="px-3 py-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0b0e14] rounded cursor-pointer"
                        >
                          Vyrabovat Pokladnici Vesperhradu (+18 000 zl. + 3× Prázdnotový krystal · Karma -20)
                        </button>
                      )}
                      {onCollectFallenTribute && (
                        <button
                          onClick={() => onCollectFallenTribute('lumeria')}
                          disabled={nowSec - (lumFallRecord?.lastTributeSec ?? 0) < TAX_COOLDOWN_SEC}
                          className={`px-3 py-1.5 text-xs font-bold rounded cursor-pointer ${
                            nowSec - (lumFallRecord?.lastTributeSec ?? 0) >= TAX_COOLDOWN_SEC
                              ? 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white'
                              : 'bg-slate-800 text-stone-400 cursor-not-allowed'
                          }`}
                        >
                          {nowSec - (lumFallRecord?.lastTributeSec ?? 0) >= TAX_COOLDOWN_SEC
                            ? 'Vymoci okupační tribut z Lumerie (+4 500 zl. · Karma -8)'
                            : `Okupační tribut za ${TAX_COOLDOWN_SEC - (nowSec - (lumFallRecord?.lastTributeSec ?? 0))}s`}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={() => {
                      onFastTravelTo(VESPER_TX, VESPER_TY + 4, 'Hlavní náměstí Vesperhradu');
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0b0e14] rounded-md cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    Náměstí Vesperhradu [{VESPER_TX}, {VESPER_TY + 4}]
                  </button>
                  <button
                    onClick={() => {
                      onFastTravelTo(VESPER_TX + 6, VESPER_TY - 11, 'Královské podzemí hradu Lumerie');
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-500/40 rounded-md cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Vstup do 3patrového podzemí Lumerie [{VESPER_TX + 6}, {VESPER_TY - 13}]
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SHADOW MERCHANT & EVIL TOLERANCE (CHAPTER 30) */}
          {tab === 'shadow_market' && (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-xl border space-y-2 ${
                  evilTolerates
                    ? 'bg-[#190f24] border-fuchsia-500/60'
                    : 'bg-[#131726] border-slate-700'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-fuchsia-300 inline-flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4" />
                    Stínový kupec — Temný trh & Tolerance zlých frakcí
                  </h3>
                  <span
                    className={`text-xs font-mono-num font-bold px-2 py-0.5 rounded ${
                      evilTolerates
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-950 text-rose-300 border border-rose-700/60'
                    }`}
                  >
                    {evilTolerates ? 'PŘÍSTUP POVOLEN' : 'ZAMČENO'}
                  </span>
                </div>
                <p className="text-xs text-stone-300 leading-relaxed">
                  Jakmile dosáhneš osobní karmy <strong>-20 a nižší</strong> nebo reputace u{' '}
                  <strong className="text-fuchsia-300">Paktu Stínů +25 a vyšší</strong>, zlé entity v divočině tě
                  přestanou napadat (pokud na ně nezaútočíš jako první — pak se daný druh na 60 s rozzuří) a stínoví
                  kupci ti otevřou přístup k zakázaným relikviím a vzácným surovinám.
                </p>
                <div className="flex flex-wrap gap-3 text-[11px] font-mono-num text-stone-400">
                  <span>
                    Tvá Karma: <strong className="text-fuchsia-300">{karma}</strong> (stačí ≤ -20)
                  </span>
                  <span>
                    Reputace Pakt Stínů: <strong className="text-fuchsia-300">{shadowRep > 0 ? `+${shadowRep}` : shadowRep}</strong> (stačí ≥ +25)
                  </span>
                </div>
              </div>

              {!evilTolerates ? (
                <div className="p-6 rounded-xl bg-[#111420] border border-dashed border-fuchsia-800/60 text-center space-y-3">
                  <Lock className="w-9 h-9 text-fuchsia-400 mx-auto" />
                  <div className="text-sm font-bold text-stone-200">
                    Stínoví kupci ti zatím nedůvěřují
                  </div>
                  <p className="text-xs text-stone-400 max-w-md mx-auto">
                    Sniž svou karmu na -20 nebo si vylepši reputaci u Paktu Stínů na +25 v záložce Karma & Reputace.
                  </p>
                  <button
                    onClick={() => setTab('karma')}
                    className="px-4 py-2 text-xs font-bold bg-fuchsia-600 hover:bg-fuchsia-500 text-white rounded-md cursor-pointer"
                  >
                    Přejít na Karmu & Diplomacii
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {SHADOW_MARKET_OFFERS.map((offer) => {
                    const def = ITEMS[offer.itemDefId];
                    if (!def) return null;
                    const rm = RARITY_META[def.rarity];
                    const price = getShadowMarketPrice(offer, player);
                    const unlockedByKarma = offer.requiredMaxKarma === undefined || karma <= offer.requiredMaxKarma;
                    const unlockedByRep = offer.requiredShadowRep === undefined || shadowRep >= offer.requiredShadowRep;
                    const unlocked = unlockedByKarma || unlockedByRep;
                    const canAfford = player.gold >= price;
                    const canBuy = unlocked && canAfford && !!onBuyShadowItem;

                    return (
                      <div
                        key={offer.id}
                        className={`p-3.5 rounded-lg border flex flex-col justify-between gap-2.5 ${
                          unlocked ? 'bg-[#161224] border-fuchsia-800/60' : 'bg-[#101420] border-slate-800 opacity-75'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <PixelIcon iconIndex={def.iconIndex} size={44} rarity={def.rarity} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold truncate" style={{ color: rm.color }}>
                                {def.name} {offer.qty > 1 ? `×${offer.qty}` : ''}
                              </span>
                              <span className="text-xs font-mono-num font-bold text-amber-400 shrink-0">
                                {price.toLocaleString('cs-CZ')} zl.
                              </span>
                            </div>
                            <div className="text-[10px] text-fuchsia-300/90 mt-0.5">
                              {offer.tag} · {rm.label}
                            </div>
                            <p className="text-xs text-stone-400 mt-1 leading-snug">{def.description}</p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                          <span className="text-[11px] text-stone-400">
                            {unlocked
                              ? 'Dostupné ke koupi'
                              : `Vyžaduje Karmu ≤ ${offer.requiredMaxKarma} nebo Pakt Stínů ≥ +${offer.requiredShadowRep}`}
                          </span>
                          <button
                            onClick={() => onBuyShadowItem?.(offer)}
                            disabled={!canBuy}
                            className={`px-3.5 py-1.5 text-xs font-bold rounded-md cursor-pointer whitespace-nowrap ${
                              canBuy
                                ? 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white'
                                : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                            }`}
                          >
                            {unlocked ? 'Koupit' : 'Zamčeno'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Chapter 31: Dark Path Contracts */}
              {onClaimDarkContract && (
                <div className="p-4 rounded-xl bg-[#131022] border border-fuchsia-800/50 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-bold text-fuchsia-200">
                      Temné zakázky Paktu Stínů (postup se počítá automaticky)
                    </h4>
                    <span className="text-[11px] font-mono-num text-stone-400">
                      Splněno: {(player.completedDarkContractIds ?? []).length} / {DARK_CONTRACT_DEFS.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {DARK_CONTRACT_DEFS.map((dc) => {
                      const claimed = (player.completedDarkContractIds ?? []).includes(dc.id);
                      const prog = getDarkContractProgress(dc, player);
                      const karmaOk = karma <= dc.requiredMaxKarma;
                      const ready = !claimed && prog >= dc.required && karmaOk;
                      const rewardItem = ITEMS[dc.rewardItemDefId];
                      return (
                        <div
                          key={dc.id}
                          className={`p-3 rounded-lg border flex flex-col justify-between gap-2 ${
                            claimed
                              ? 'bg-[#101c18] border-emerald-700/60'
                              : 'bg-[#0e121f] border-slate-800'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-stone-100">{dc.title}</span>
                              <span className="text-[11px] font-mono-num text-amber-300">
                                +{dc.rewardGold.toLocaleString('cs-CZ')} zl.
                              </span>
                            </div>
                            <p className="text-[11px] text-stone-400 mt-0.5 leading-snug">{dc.description}</p>
                            <div className="text-[10px] font-mono-num text-fuchsia-300 mt-1">
                              Odměna: {rewardItem ? `${rewardItem.name} ×${dc.rewardItemQty}` : dc.rewardItemDefId}
                              {dc.rewardKarmaDelta !== 0 ? ` · Karma ${dc.rewardKarmaDelta}` : ''} · Pakt Stínů +
                              {dc.rewardShadowRep}
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                            <span className="text-[11px] font-mono-num text-stone-300">
                              {dc.targetLabel}: <strong>{prog}</strong>/{dc.required}{' '}
                              {!karmaOk && !claimed && (
                                <span className="text-rose-400">(vyžaduje Karmu ≤ {dc.requiredMaxKarma})</span>
                              )}
                            </span>
                            {claimed ? (
                              <span className="text-[11px] font-bold text-emerald-400 inline-flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> Splněno
                              </span>
                            ) : (
                              <button
                                onClick={() => onClaimDarkContract(dc.id)}
                                disabled={!ready}
                                className={`px-3 py-1 text-[11px] font-bold rounded cursor-pointer ${
                                  ready
                                    ? 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white'
                                    : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                                }`}
                              >
                                Vybrat odměnu
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: SOVEREIGN 200-SOLDIER ARMY (CHAPTERS 44-47) + KARMA -100 DARK CHAMPIONS (CHAPTER 31) */}
          {tab === 'army' && (
            <div className="space-y-5">
              <SovereignArmyPanel
                player={player}
                onRecruitUnit={(uId, cnt) => onRecruitSovereignUnit?.(uId, cnt)}
                onDismissUnit={(uId) => onDismissSovereignUnit?.(uId)}
                onAdjustPostAllocation={(post, delta) => onAdjustArmyPost?.(post, delta)}
                onSetSquadCommand={(sq, cmd) => onSetSquadCommand?.(sq, cmd)}
                onBuySupplies={(kind) => onBuyArmySupplies?.(kind)}
              />

              <div className="pt-3 border-t border-slate-800 space-y-3">
                <h4 className="font-display text-sm font-bold text-fuchsia-300 inline-flex items-center gap-2">
                  <Skull className="w-4 h-4" />
                  Elitní šampioni Temné legie (speciální garda při Karmě -100 · {activeEvilCount}/{MAX_ACTIVE_EVIL_ARMY})
                </h4>
              {!ownKingdom.owned || (karma > -100 && evilArmy.length === 0) ? (
                <div className="p-4 rounded-xl bg-[#160e1f] border border-fuchsia-700/50 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-fuchsia-200">
                      Elitní šampioni Temné legie vyžadují vlastní království a Karmu -100
                    </div>
                    <p className="text-xs text-stone-300 leading-relaxed">
                      {!ownKingdom.owned
                        ? 'Běžnou armádu (10–200 vojáků výše) i temné jednotky můžeš verbovat hned; osobní šampioni Temné legie se odemykají po koupi pozemku a dosažení Karmy -100.'
                        : `Aktuální karma je ${karma} (chybí snížit o ${karma + 100} bodů pro povolání 6 šampionů Temné legie).`}
                    </p>
                  </div>
                  <button
                    onClick={() => setTab(!ownKingdom.owned ? 'kingdom' : 'karma')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-fuchsia-500 hover:bg-fuchsia-400 text-[#0b0e14] rounded-md cursor-pointer whitespace-nowrap"
                  >
                    {!ownKingdom.owned ? 'Přejít ke království' : 'Snížit karmu'}
                  </button>
                </div>
              ) : (
                <>
                  {/* Headquarters + Upkeep & Legion Fury */}
                  <div className="p-3.5 rounded-xl bg-[#190f24] border border-fuchsia-600/50 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-fuchsia-200">
                          Velitelství Temné legie {karma <= -100 ? '(Karma -100 aktivní!)' : `(Karma ${karma})`}
                        </div>
                        <div className="text-xs text-stone-400">
                          Aktivní jednotky: <strong className="text-fuchsia-300">{activeEvilCount}</strong> /{' '}
                          {MAX_ACTIVE_EVIL_ARMY} · Žold aktivní legie:{' '}
                          <strong className="text-amber-300 font-mono-num">
                            {armyUpkeep.totalUpkeepGold.toLocaleString('cs-CZ')} zl.
                          </strong>
                          {armyUpkeep.perUnitDiscountMult < 1 && (
                            <span className="text-emerald-300 ml-1">
                              (sleva -{Math.round((1 - armyUpkeep.perUnitDiscountMult) * 100)} %)
                            </span>
                          )}
                        </div>
                      </div>

                      {onPayEvilArmyUpkeep && evilArmy.length > 0 && (
                        <button
                          onClick={onPayEvilArmyUpkeep}
                          disabled={player.gold < Math.max(250, armyUpkeep.totalUpkeepGold)}
                          className={`px-3.5 py-2 text-xs font-bold rounded-md cursor-pointer inline-flex items-center gap-1.5 ${
                            player.gold >= Math.max(250, armyUpkeep.totalUpkeepGold)
                              ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14]'
                              : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                          }`}
                        >
                          <Flame className="w-3.5 h-3.5" />
                          {armyUpkeep.furyActive
                            ? `Temná zuřivost aktivní (${armyUpkeep.furyRemainingSec}s) · Obnovit`
                            : `Vyplatit žold & Válečný roh (${Math.max(250, armyUpkeep.totalUpkeepGold).toLocaleString('cs-CZ')} zl. · 100% HP +20% DMG)`}
                        </button>
                      )}
                    </div>

                    {/* 4 Tactical Army Orders */}
                    {onSetEvilArmyOrder && (
                      <div className="space-y-1.5 pt-2 border-t border-fuchsia-900/50">
                        <div className="text-[11px] font-bold text-stone-300">
                          Taktický rozkaz pro aktivní Temnou legii:
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                          {EVIL_ARMY_ORDER_DEFS.map((ord) => {
                            const isAct = activeArmyOrder === ord.id;
                            return (
                              <button
                                key={ord.id}
                                onClick={() => onSetEvilArmyOrder(ord.id)}
                                className={`p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                                  isAct
                                    ? 'bg-fuchsia-900/50 border-fuchsia-400 text-fuchsia-100'
                                    : 'bg-[#101422] border-slate-800 text-stone-300 hover:border-slate-600'
                                }`}
                              >
                                <div className="text-xs font-bold">{ord.label}</div>
                                <div className="text-[10px] text-stone-400 mt-0.5 leading-snug">{ord.description}</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Recruitable Evil Units */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {EVIL_ARMY_RECRUIT_DEFS.map((u) => {
                      const cost = Math.round(u.costGold * darkPlotDiscount);
                      const upkeep = Math.round(u.upkeepGold * armyUpkeep.perUnitDiscountMult);
                      const canAfford = karma <= -100 && player.gold >= cost;
                      const ownedCount = evilArmy.filter((x) => x.kind === u.kind).length;
                      return (
                        <div
                          key={u.id}
                          className="p-3.5 rounded-lg bg-[#131726] border border-fuchsia-900/60 flex flex-col justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-fuchsia-300">{u.name}</span>
                              <span className="text-xs font-mono-num font-bold text-amber-400">
                                {cost.toLocaleString('cs-CZ')} zl.
                              </span>
                            </div>
                            <div className="text-[11px] text-stone-400 mt-0.5">
                              Úr. {u.level} · {u.role} · Žold {upkeep} zl.
                            </div>
                            <div className="flex items-center gap-3 mt-2 text-xs font-mono-num text-stone-200">
                              <span>HP: {u.maxHp.toLocaleString('cs-CZ')}</span>
                              <span>DMG: {u.dmg}</span>
                              {ownedCount > 0 && <span className="text-fuchsia-300">V armádě: {ownedCount}×</span>}
                            </div>
                          </div>
                          <button
                            onClick={() => onRecruitEvilUnit(u.id)}
                            disabled={!canAfford}
                            className={`w-full py-2 text-xs font-bold rounded-md cursor-pointer ${
                              canAfford
                                ? 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white'
                                : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                            }`}
                          >
                            {karma <= -100 ? 'Najmout jednotku' : 'Verbování vyžaduje Karmu -100'}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Hired Roster with Veteran Promotion (★..★★★) & Dismiss */}
                  {evilArmy.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-slate-800">
                      <h4 className="font-display text-sm font-bold text-stone-200">
                        Tvá naverbovaná Temná armáda ({evilArmy.length}) — povýšení veteránů až na ★★★
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {evilArmy.map((unit) => {
                          const promo = getEvilUnitPromoteCost(unit);
                          const canPromo =
                            promo.canPromote &&
                            player.gold >= promo.goldCost &&
                            countMat('mat_crystal') >= promo.crystalCost;
                          return (
                            <div
                              key={unit.id}
                              className={`p-3 rounded-lg border space-y-2 ${
                                unit.active
                                  ? 'bg-[#1c132b] border-fuchsia-500/70'
                                  : 'bg-[#101521] border-slate-800'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-xs font-bold truncate text-fuchsia-300 flex items-center gap-1.5">
                                    <span>{unit.name}</span>
                                    {(unit.veteranRank ?? 0) > 0 && (
                                      <span className="text-amber-300">{'★'.repeat(unit.veteranRank ?? 0)}</span>
                                    )}
                                    <span className="text-stone-400 font-mono-num">Úr.{unit.level}</span>
                                  </div>
                                  <div className="text-[11px] font-mono-num text-stone-400 mt-0.5">
                                    HP {Math.max(0, Math.round(unit.hp))}/{unit.maxHp} · DMG {unit.dmg} · Zářezy:{' '}
                                    <strong className="text-stone-200">{unit.kills ?? 0}</strong> ·{' '}
                                    {unit.active ? 'V poli' : 'V záloze'}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    onClick={() => onToggleEvilUnit(unit.id)}
                                    className={`px-2.5 py-1 text-[11px] font-bold rounded cursor-pointer ${
                                      unit.active
                                        ? 'bg-slate-700 hover:bg-slate-600 text-stone-200'
                                        : 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white'
                                    }`}
                                  >
                                    {unit.active ? 'Do zálohy' : 'Povolat'}
                                  </button>
                                  {onDismissEvilUnit && (
                                    <button
                                      onClick={() => onDismissEvilUnit(unit.id)}
                                      title="Propustit jednotku"
                                      className="p-1.5 rounded bg-rose-950/60 hover:bg-rose-900 text-rose-300 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {onPromoteEvilUnit && promo.canPromote && (
                                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80 text-[11px]">
                                  <span className="font-mono-num text-stone-400">
                                    Povýšit na {'★'.repeat(promo.nextRank)}: {promo.goldCost.toLocaleString('cs-CZ')}{' '}
                                    zl. + {promo.crystalCost}× Krystal
                                  </span>
                                  <button
                                    onClick={() => onPromoteEvilUnit(unit.id)}
                                    disabled={!canPromo}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded cursor-pointer ${
                                      canPromo
                                        ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14]'
                                        : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                                    }`}
                                  >
                                    <Star className="w-3 h-3" />
                                    Povýšit (+HP/+DMG)
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
              </div>
            </div>
          )}

          {/* TAB 5: WORLD CHRONICLE & STATE OF KINGS (CHAPTER 32 & 50) */}
          {tab === 'chronicle' && (
            <div className="space-y-4">
              {/* Overview of Monarchs & Kingdoms */}
              <div className="p-4 rounded-xl bg-[#121826] border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-amber-300 inline-flex items-center gap-2">
                    <BookOpen className="w-4 h-4" />
                    Stav panovníků, regentů a říší světa Přítmí
                  </h3>
                  <span className="text-xs font-mono-num px-2.5 py-0.5 rounded bg-[#0c1220] border border-slate-700 text-amber-200">
                    Den {worldClock.day} · {worldClock.timeText} · {worldClock.phaseLabel}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-[#0c1220] border border-slate-800 space-y-1">
                    <div className="font-bold text-sky-300">Království Lumerie (Vesperhrad)</div>
                    <div className="text-stone-300">
                      Vláda:{' '}
                      <strong className={lumeriaFallen ? 'text-amber-300' : 'text-emerald-300'}>
                        {getPolityRulerStatus(player, 'lumeria').leaderTitle}
                      </strong>
                    </div>
                    <div className="text-[11px] text-stone-400">
                      Reputace: {lumeriaRep} ·{' '}
                      {lumeriaOwnedByPlayer
                        ? getPolityRulerStatus(player, 'lumeria').effectText
                        : lumeriaFallen
                          ? `${getPolityRulerStatus(player, 'lumeria').effectText} (padlí: ${lumFallRecord?.slainDefendersCount ?? 1})`
                          : 'Obchodní stezky a Lví garda v plném provozu'}
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-[#0c1220] border border-slate-800 space-y-1">
                    <div className="font-bold text-amber-300">Království Světlohrad (300×200)</div>
                    <div className="text-stone-300">
                      Vláda:{' '}
                      <strong className={svetlohradOwnedByPlayer ? 'text-sky-300' : svetlohradFallen ? 'text-amber-300' : 'text-emerald-300'}>
                        {getPolityRulerStatus(player, 'svetlohrad').leaderTitle}
                      </strong>
                    </div>
                    <div className="text-[11px] text-stone-400">
                      {svetlohradOwnedByPlayer
                        ? getPolityRulerStatus(player, 'svetlohrad').effectText
                        : svetlohradFallen
                          ? `${getPolityRulerStatus(player, 'svetlohrad').effectText} (padlí: ${svetFallRecord?.slainDefendersCount ?? 1})`
                          : 'Plná posádka zlaté gardy a paladinů'}
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-[#0c1220] border border-slate-800 space-y-1">
                    <div className="font-bold text-emerald-300">
                      {ownKingdom.owned ? ownKingdom.name : 'Vlastní království hráče'}
                    </div>
                    <div className="text-stone-300">
                      Vládce: <strong>{player.name}</strong> ({karmaStatus.label})
                    </div>
                    <div className="text-[11px] text-stone-400">
                      {ownKingdom.owned
                        ? `Fáze ${economy.stageDef.stage}/5: ${economy.stageDef.name} · ${economy.buildingCount}/19 budov`
                        : 'Pozemek dosud nezakoupen (od Úr. 40)'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Historical World Chronicle Feed */}
              <div className="p-4 rounded-xl bg-[#101624] border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display text-sm font-bold text-stone-100">
                    Kronika dějin tvého světa ({chronicleEntries.length} záznamů)
                  </h4>
                  <span className="text-[11px] text-stone-400">
                    Všechna tvá velká rozhodnutí, války, založení říše i pády králů se trvale zapisují do historie.
                  </span>
                </div>

                {chronicleEntries.length === 0 ? (
                  <div className="py-8 text-center text-xs text-stone-500 border border-dashed border-slate-800 rounded-lg">
                    Kronika zatím čeká na tvé velké dějinné činy — založ vlastní království, uzavři spojenectví, sestup
                    na Karmu -100 nebo svrhni krále!
                  </div>
                ) : (
                  <div className="space-y-2">
                    {chronicleEntries.map((entry) => {
                      const badge =
                        entry.category === 'regicide'
                          ? { label: 'Královražda', cls: 'bg-rose-950 text-rose-300 border-rose-600/60' }
                          : entry.category === 'dark_path'
                            ? { label: 'Temná cesta', cls: 'bg-fuchsia-950 text-fuchsia-300 border-fuchsia-600/60' }
                            : entry.category === 'kingdom'
                              ? { label: 'Království', cls: 'bg-amber-950 text-amber-300 border-amber-600/60' }
                              : entry.category === 'conquest'
                                ? { label: 'Vítězství', cls: 'bg-emerald-950 text-emerald-300 border-emerald-600/60' }
                                : { label: 'Diplomacie', cls: 'bg-sky-950 text-sky-300 border-sky-600/60' };
                      const mins = Math.floor((entry.playTimeSec ?? 0) / 60);
                      return (
                        <div
                          key={entry.id}
                          className="p-3 rounded-lg bg-[#0b101b] border border-slate-800/90 space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${badge.cls}`}>
                                {badge.label}
                              </span>
                              <span className="text-xs font-bold text-stone-100">{entry.title}</span>
                            </div>
                            <span className="text-[11px] font-mono-num text-stone-400">
                              Den {entry.worldDay} · {mins} min hry
                            </span>
                          </div>
                          <p className="text-xs text-stone-300 leading-relaxed">{entry.detail}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
