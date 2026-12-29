import React from 'react';
import { Navigation, Shield, Swords, Wrench, X } from 'lucide-react';
import {
  BORDER_STRUCTURE_DEFS,
  ensureWorldPolitics,
  getBorderTerritories,
  POLITY_META,
} from '../game/politicsWorld';
import { ensureSovereignArmy, getTotalOwnedSoldiers } from '../game/sovereignArmy';
import { BorderTerritoryStructureKind, PlayerState } from '../game/types';

interface BorderTerritoryModalProps {
  player: PlayerState;
  territoryId: string;
  onClose: () => void;
  onCapture: (territoryId: string) => void;
  onBuildStructure: (territoryId: string, kind: BorderTerritoryStructureKind) => void;
  onRepairStructure: (territoryId: string) => void;
  onAdjustGarrison: (territoryId: string, delta: number) => void;
  onOpenArmyManagement?: () => void;
  onFastTravelTo?: (tx: number, ty: number, label: string) => void;
}

const BUILDABLE_STRUCTURES: BorderTerritoryStructureKind[] = [
  'border_village',
  'watchtower',
  'fortified_garrison',
];

export const BorderTerritoryModal: React.FC<BorderTerritoryModalProps> = ({
  player,
  territoryId,
  onClose,
  onCapture,
  onBuildStructure,
  onRepairStructure,
  onAdjustGarrison,
  onOpenArmyManagement,
  onFastTravelTo,
}) => {
  const politics = ensureWorldPolitics(player);
  const territories = getBorderTerritories(player);
  const bt = territories.find((t) => t.id === territoryId);

  if (!bt) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
        <div className="w-full max-w-md rounded-xl border border-slate-700/90 bg-[#0b0f19] p-6 text-slate-100">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold text-white">Území nenalezeno</h2>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800/90 px-3 py-2 text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap shrink-0"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isMine = bt.ownerId === 'player_kingdom';
  const isMonsters = bt.ownerId === 'monsters';
  const homeMeta = POLITY_META[bt.homeRealmId];
  const ownerName =
    bt.ownerId === 'player_kingdom'
      ? player.ownKingdom?.owned
        ? player.ownKingdom.name
        : 'Tvé panství'
      : bt.ownerId === 'monsters'
        ? 'Zamořeno nestvůrami'
        : POLITY_META[bt.ownerId].name;
  const ownerAccent =
    bt.ownerId === 'player_kingdom'
      ? '#38bdf8'
      : bt.ownerId === 'monsters'
        ? '#ef4444'
        : POLITY_META[bt.ownerId].accentColor;
  const currentSpec = BORDER_STRUCTURE_DEFS[bt.structure];
  const missingHpPct = Math.max(0, 100 - Math.round(bt.structureHpPct));
  const repairCostGold = missingHpPct > 0 ? Math.max(45, Math.round(missingHpPct * 4)) : 0;

  const army = ensureSovereignArmy(player);
  const totalOwnedSoldiers = getTotalOwnedSoldiers(army);
  const totalStationedInBorders = (politics.borderTerritories ?? [])
    .filter((t) => t.ownerId === 'player_kingdom')
    .reduce((sum, t) => sum + t.garrisonCount, 0);
  const totalStationedInField = (politics.deployedFieldGarrisons ?? []).reduce(
    (sum, g) => sum + g.soldiers,
    0
  );
  const availableUnstationedSoldiers = Math.max(
    0,
    totalOwnedSoldiers - totalStationedInBorders - totalStationedInField
  );
  const roomInGarrison = Math.max(0, bt.maxGarrison - bt.garrisonCount);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 backdrop-blur-xs">
      <div className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-700/90 bg-[#0b0f19] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 bg-[#0f1523] px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-white text-balance">
              {bt.name}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400 tabular-nums">
              <span>
                Souřadnice ({bt.tx}, {bt.ty})
              </span>
              <span aria-hidden="true">·</span>
              <span>Původní hranice: {homeMeta.shortName}</span>
              <span aria-hidden="true">·</span>
              <span>
                Současný vlastník:{' '}
                <strong className="font-semibold" style={{ color: ownerAccent }}>
                  {ownerName}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>Tvé zlato: {player.gold.toLocaleString('cs-CZ')} zl.</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/90 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <X className="h-4 w-4" />
            Zavřít
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Key Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-slate-800/80 tabular-nums">
            <div>
              <div className="text-xs text-slate-400">Stávající stavba</div>
              <div className="mt-1 text-sm font-semibold text-white">{currentSpec.label}</div>
              <div className="mt-0.5 text-xs text-slate-400">
                Stav {Math.round(bt.structureHpPct)} %
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-400">Denní daně a výnos</div>
              <div className="mt-1 text-sm font-semibold text-amber-300">
                +{bt.dailyTaxGold} zl./den
              </div>
              <div className="mt-0.5 text-xs text-slate-400">
                +{bt.dailyFoodYield} jídla/den
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-400">Posádka území</div>
              <div className="mt-1 text-sm font-semibold text-sky-300">
                {bt.garrisonCount} / {bt.maxGarrison} vojáků
              </div>
              <div className="mt-0.5 text-xs text-slate-400">
                {bt.garrisonCount > 0 ? 'Aktivní obrana hranice' : 'Bez posádky'}
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-400">Obranný systém</div>
              <div className="mt-1 text-sm font-semibold text-emerald-300">
                {currentSpec.shootsArrows ? 'Střílející věž aktivní' : 'Pozemní hlídka'}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">
                {currentSpec.shootsArrows ? 'Automatická střelba šípů' : 'Lze postavit věž'}
              </div>
            </div>
          </div>

          {/* Foreign Territory State: Conquer / Fast Travel */}
          {!isMine && (
            <section className="space-y-4">
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-white">
                  {isMonsters ? 'Vyčištění území od nestvůr' : 'Dobytí pohraničního území'}
                </h3>
                {bt.garrisonCount <= 0 ? (
                  <p className="text-sm text-emerald-300 leading-relaxed">
                    {isMonsters
                      ? 'Horda nestvůr byla do poslední příšery zlikvidována! Nyní můžeš divočinu zabrat pod svou korunu, osídlit ji vlastní vesnicí, věží nebo opevněnou posádkou a pobírat daně.'
                      : 'Posádka nepřítele na tomto území padla (0 obránců). Nyní můžeš území zabrat pod svou korunu, pobírat z něj pravidelné daně a vybudovat zde vlastní vesnici, kamennou strážní věž nebo pohraniční pevnůstku.'}
                  </p>
                ) : isMonsters ? (
                  <p className="text-sm text-slate-300 leading-relaxed tabular-nums">
                    Tuto oblast ovládá divoká horda nestvůr v čele se šampionem{' '}
                    <strong className="text-rose-300">{bt.monsterBossName ?? 'Pán hordy'}</strong> (zbývá{' '}
                    <strong className="text-rose-300">{bt.garrisonCount} nestvůr</strong>). Vydej se k praporci, zlikviduj celou hordu a poté území zaber a proměň v prosperující vesnici či pevnost!
                  </p>
                ) : (
                  <p className="text-sm text-slate-300 leading-relaxed tabular-nums">
                    Toto území drží <strong>{ownerName}</strong> a brání jej{' '}
                    <strong className="text-rose-300">{bt.garrisonCount} živých vojáků</strong>
                    {currentSpec.shootsArrows ? ' podporovaných střílející strážní věží' : ''}. Vydej se k hraničnímu praporci na mapě, poraz posádku v boji a poté území obsad. Každý padlý obránce trvale umírá.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {bt.garrisonCount <= 0 && (
                  <button
                    type="button"
                    onClick={() => onCapture(bt.id)}
                    className="min-h-[42px] inline-flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Swords className="h-4 w-4" />
                    Obsadit území
                  </button>
                )}

                {onFastTravelTo && (
                  <button
                    type="button"
                    onClick={() => {
                      onFastTravelTo(bt.tx, bt.ty + 4, bt.name);
                      onClose();
                    }}
                    className="min-h-[42px] inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Navigation className="h-4 w-4" />
                    Přesunout se k území
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Player-Owned Territory State: Build Village / Watchtower / Fort + Repair + Garrison */}
          {isMine && (
            <>
              {/* Repair Callout if damaged */}
              {missingHpPct > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-800/80">
                  <div className="text-xs text-slate-300 tabular-nums">
                    Opevnění stavby je poškozeno na{' '}
                    <strong className="text-amber-300">{Math.round(bt.structureHpPct)} %</strong> (nižší stav snižuje výběr daní i účinnost obrany).
                  </div>
                  <button
                    type="button"
                    onClick={() => onRepairStructure(bt.id)}
                    disabled={player.gold < repairCostGold}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-amber-500/60 bg-amber-950/60 hover:bg-amber-900/70 disabled:opacity-40 px-4 py-2 text-xs font-semibold text-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    Opravit opevnění ({repairCostGold} zl.)
                  </button>
                </div>
              )}

              {/* Building Options */}
              <section className="space-y-3 pb-5 border-b border-slate-800/80">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Výstavba na dobytém území
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Vyber, jakou stavbu chceš na tomto hraničním území vybudovat nebo přestavět. Stavba se okamžitě objeví i přímo v herním světě.
                  </p>
                </div>

                <div className="divide-y divide-slate-800/80 border-t border-b border-slate-800/80">
                  {BUILDABLE_STRUCTURES.map((kind) => {
                    const spec = BORDER_STRUCTURE_DEFS[kind];
                    const isActive = bt.structure === kind && bt.structureHpPct >= 100;
                    const canAfford = player.gold >= spec.goldCost;

                    return (
                      <div
                        key={kind}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span className="text-sm font-semibold text-white">
                              {spec.label}
                            </span>
                            <span className="text-xs text-slate-400 tabular-nums">
                              +{spec.dailyTaxGold} zl./den · +{spec.dailyFoodYield} jídla/den · Max. posádka {spec.maxGarrison}
                              {spec.shootsArrows ? ' · Střílí šípy' : ''}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            {spec.summary}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isActive ? (
                            <span className="text-xs font-semibold text-emerald-300 whitespace-nowrap shrink-0">
                              Postaveno
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onBuildStructure(bt.id, kind)}
                              disabled={!canAfford}
                              className="min-h-[40px] rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                            >
                              Postavit ({spec.goldCost.toLocaleString('cs-CZ')} zl.)
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Garrison Management */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-white">
                      Posádka na území
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                      Ponech zde vojáky ze své armády, aby území fyzicky bránili před protiútoky sousedních království. Volní vojáci k umístění:{' '}
                      <strong className="text-slate-200">{availableUnstationedSoldiers}</strong> (celkem v armádě {totalOwnedSoldiers}).
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onAdjustGarrison(bt.id, -5)}
                      disabled={bt.garrisonCount <= 0}
                      className="min-h-[40px] rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                    >
                      Stáhnout 5
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdjustGarrison(bt.id, -1)}
                      disabled={bt.garrisonCount <= 0}
                      className="min-h-[40px] rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                    >
                      Stáhnout 1
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdjustGarrison(bt.id, 1)}
                      disabled={roomInGarrison <= 0 || availableUnstationedSoldiers <= 0}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                    >
                      <Shield className="h-3.5 w-3.5" />
                      Přidat 1 vojáka
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdjustGarrison(bt.id, 5)}
                      disabled={roomInGarrison <= 0 || availableUnstationedSoldiers <= 0}
                      className="min-h-[40px] rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                    >
                      Přidat 5 vojáků
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdjustGarrison(bt.id, 10)}
                      disabled={roomInGarrison <= 0 || availableUnstationedSoldiers <= 0}
                      className="min-h-[40px] rounded-lg bg-emerald-800 hover:bg-emerald-700 disabled:opacity-40 px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                    >
                      +10 vojáků
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {onOpenArmyManagement && (
                      <button
                        type="button"
                        onClick={onOpenArmyManagement}
                        className="min-h-[40px] rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-sky-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Naverbovat vojáky
                      </button>
                    )}
                    {onFastTravelTo && (
                      <button
                        type="button"
                        onClick={() => {
                          onFastTravelTo(bt.tx, bt.ty + 3, bt.name);
                          onClose();
                        }}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Cestovat na území
                      </button>
                    )}
                  </div>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
