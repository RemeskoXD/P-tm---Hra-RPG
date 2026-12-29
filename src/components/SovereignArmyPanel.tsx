import React, { useMemo, useState } from 'react';
import {
  Coins,
  Crown,
  Flame,
  Heart,
  Minus,
  Plus,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Users,
  Wheat,
} from 'lucide-react';
import {
  ALL_ARMY_UNIT_IDS,
  ARMY_POST_META,
  ARMY_SQUAD_COMMANDS,
  ARMY_SQUAD_META,
  canRecruitArmyUnit,
  computeArmyDailyUpkeep,
  computeArmyPostPower,
  computePlayerArmyCapacity,
  ensureSovereignArmy,
  getPersonalArmySquadBreakdown,
  getTotalOwnedSoldiers,
  PLAYER_ARMY_UNIT_DEFS,
  SOVEREIGN_ARMY_CAPACITY_TIERS,
} from '../game/sovereignArmy';
import { POLITY_META } from '../game/politicsWorld';
import {
  ArmyPostAssignment,
  ArmySquadCommand,
  ArmySquadId,
  PlayerArmyUnitId,
  PlayerState,
} from '../game/types';

export interface SovereignArmyPanelProps {
  player: PlayerState;
  onRecruitUnit: (unitId: PlayerArmyUnitId, count: number) => void;
  onDismissUnit: (unitId: PlayerArmyUnitId) => void;
  onAdjustPostAllocation: (post: ArmyPostAssignment, delta: number) => void;
  onSetSquadCommand: (squad: ArmySquadId | 'all', command: ArmySquadCommand) => void;
  onBuySupplies: (kind: 'food' | 'dark_essence') => void;
}

type UnitFilterTab = 'core' | 'special' | 'dark' | 'owned';

const POST_ORDER: ArmyPostAssignment[] = [
  'personal_army',
  'castle_defense',
  'border_patrols',
  'village_guard',
  'caravan_guard',
  'reserve',
];

const SQUAD_ORDER: ArmySquadId[] = ['warriors', 'ranged', 'heavy', 'special'];

export const SovereignArmyPanel: React.FC<SovereignArmyPanelProps> = ({
  player,
  onRecruitUnit,
  onDismissUnit,
  onAdjustPostAllocation,
  onSetSquadCommand,
  onBuySupplies,
}) => {
  const [unitFilter, setUnitFilter] = useState<UnitFilterTab>('core');
  const [showAllTiers, setShowAllTiers] = useState(false);

  const army = ensureSovereignArmy(player);
  const totalSoldiers = getTotalOwnedSoldiers(army);
  const capacity = useMemo(() => computePlayerArmyCapacity(player), [player]);
  const upkeep = useMemo(() => computeArmyDailyUpkeep(player), [player]);
  const squadBreakdown = useMemo(() => getPersonalArmySquadBreakdown(army), [army]);

  const crystalCount = useMemo(
    () =>
      player.inventory
        .filter((i) => i.defId === 'mat_crystal')
        .reduce((acc, i) => acc + i.quantity, 0),
    [player.inventory]
  );

  const visibleUnits = useMemo(() => {
    return ALL_ARMY_UNIT_IDS.filter((id) => {
      const def = PLAYER_ARMY_UNIT_DEFS[id];
      if (unitFilter === 'owned') return (army.countsByUnit[id] ?? 0) > 0;
      return def.category === unitFilter;
    });
  }, [unitFilter, army.countsByUnit]);

  const moraleStateText =
    army.morale >= 85
      ? 'Vysoká bojová morálka (+12 % síla)'
      : army.morale >= 60
        ? 'Stabilní morálka (100 % síla)'
        : army.morale >= 35
          ? 'Otřesená morálka (-16 % síla)'
          : 'Kritická morálka — hrozí dezerce (-34 % síla)';

  const capacityPct = Math.min(100, Math.round((totalSoldiers / Math.max(1, capacity.maxSoldiers)) * 100));

  return (
    <div className="space-y-5">
      {player.level < 40 && (
        <div className="rounded-xl border border-amber-500/50 bg-amber-950/35 px-4 py-3 text-xs text-amber-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-bold text-amber-300">
              Éra dobrodruha (Úroveň {player.level} / 40) — Vlastní armáda se odemkne na 40. úrovni!
            </div>
            <p className="mt-0.5 text-amber-100/85">
              Do 40. úrovně bojuješ jako dobrodruh (můžeš si ale najmout společníky v Cechu rytířů). Jakmile dosáhneš 40. úrovně, odemkne se ti nákup vojska, vlastní panství, polní hlídky i Bitvy století!
            </p>
          </div>
          <span className="rounded-md border border-amber-400/50 bg-amber-900/50 px-2.5 py-1 font-mono-num text-[11px] font-bold text-amber-200 whitespace-nowrap">
            Zbývá {Math.max(0, 40 - player.level)} úrovní
          </span>
        </div>
      )}

      {/* SECTION 1: MILITARY CAPACITY (10..200) & DAILY LOGISTICS (#44 & #47) */}
      <div className="p-4 rounded-xl bg-[#111726] border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs text-stone-400">
              Stupeň vojenské moci {capacity.currentTier.tier}/10 · {capacity.breakdownText}
            </div>
            <h3 className="font-display text-base sm:text-lg font-bold text-amber-300">
              Armáda říše: {capacity.currentTier.name} ({totalSoldiers} / {capacity.maxSoldiers} vojáků)
            </h3>
            {capacity.nextTier ? (
              <p className="text-xs text-stone-300">
                Další stupeň: <strong className="text-stone-100">{capacity.nextTier.name}</strong> (limit{' '}
                <span className="font-mono-num tabular-nums">{capacity.nextTier.maxSoldiers}</span> vojáků) ·{' '}
                {capacity.nextTier.requirementHint}
              </p>
            ) : (
              <p className="text-xs text-emerald-300">
                Dosáhl jsi nejvyšší vojenské kapacity na světě (200 vojáků).
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowAllTiers((v) => !v)}
            className="px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-stone-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            {showAllTiers ? 'Skrýt tabulku 10 stupňů' : 'Zobrazit 10 stupňů (10–200)'}
          </button>
        </div>

        {/* Capacity Progress Bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs text-stone-400 font-mono-num tabular-nums">
            <span>Využití kapacity vojska: {capacityPct} %</span>
            <span>
              Trvale padlí v boji: {army.totalBattleCasualties} · Dezertéři: {army.totalDeserters}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-transform duration-150 origin-left"
              style={{ transform: `scaleX(${capacityPct / 100})` }}
            />
          </div>
        </div>

        {/* Optional 10-tier capacity ladder */}
        {showAllTiers && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-800/80">
            {SOVEREIGN_ARMY_CAPACITY_TIERS.map((t) => {
              const reached = capacity.currentTier.tier >= t.tier;
              const isCurrent = capacity.currentTier.tier === t.tier;
              return (
                <div
                  key={t.tier}
                  className={`p-2.5 rounded-lg border text-xs ${
                    isCurrent
                      ? 'bg-amber-950/40 border-amber-400/70 text-amber-100'
                      : reached
                        ? 'bg-emerald-950/25 border-emerald-700/50 text-emerald-200'
                        : 'bg-[#0b101b] border-slate-800 text-stone-400'
                  }`}
                >
                  <div className="font-bold truncate">
                    {t.tier}. {t.name}
                  </div>
                  <div className="font-mono-num tabular-nums text-[11px] mt-0.5">
                    Max {t.maxSoldiers} vojáků
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Daily Operating Cost, Supplies & Morale (#47) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-800/80 text-xs">
          <div className="p-3 rounded-lg bg-[#0b101b] border border-slate-800 space-y-1">
            <div className="flex items-center justify-between text-stone-400">
              <span>Denní žold armády</span>
              <Coins className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="text-sm font-mono-num tabular-nums font-bold text-amber-300">
              {upkeep.dailyGoldWage.toLocaleString('cs-CZ')} zl. / den
            </div>
            <div className="text-[11px] text-stone-400">
              Pokladna: {player.gold.toLocaleString('cs-CZ')} zl. (rezerva šetří 35 %)
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[#0b101b] border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between text-stone-400">
              <span>Zásoby jídla vojska</span>
              <Wheat className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div className="text-sm font-mono-num tabular-nums font-bold text-emerald-300">
              {army.foodStock} zásob · spotřeba {upkeep.dailyFoodNeed}/den
            </div>
            <button
              type="button"
              onClick={() => onBuySupplies('food')}
              disabled={player.gold < 160 || army.foodStock >= 450}
              className="w-full py-1.5 px-2.5 rounded-md text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-stone-500 text-white cursor-pointer whitespace-nowrap"
            >
              Dokoupit proviant (+50 za 160 zl.)
            </button>
          </div>

          <div className="p-3 rounded-lg bg-[#0b101b] border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between text-stone-400">
              <span>Temná esence (nemrtví)</span>
              <Flame className="w-3.5 h-3.5 text-purple-400" />
            </div>
            <div className="text-sm font-mono-num tabular-nums font-bold text-purple-300">
              {army.darkEssenceStock} esence · spotřeba {upkeep.dailyDarkEssenceNeed}/den
            </div>
            <button
              type="button"
              onClick={() => onBuySupplies('dark_essence')}
              disabled={(crystalCount < 1 && player.gold < 220) || army.darkEssenceStock >= 250}
              className="w-full py-1.5 px-2.5 rounded-md text-[11px] font-bold bg-purple-700 hover:bg-purple-600 disabled:bg-slate-800 disabled:text-stone-500 text-white cursor-pointer whitespace-nowrap"
            >
              Doplnit esenci (+25 · {crystalCount > 0 ? '1× Krystal' : '220 zl.'})
            </button>
          </div>

          <div className="p-3 rounded-lg bg-[#0b101b] border border-slate-800 space-y-1">
            <div className="flex items-center justify-between text-stone-400">
              <span>Morálka vojska</span>
              <Heart className="w-3.5 h-3.5 text-rose-400" />
            </div>
            <div
              className={`text-sm font-mono-num tabular-nums font-bold ${
                army.morale >= 65 ? 'text-emerald-300' : army.morale >= 35 ? 'text-amber-300' : 'text-rose-400'
              }`}
            >
              {army.morale} % · ×{upkeep.moraleCombatMult.toFixed(2)}
            </div>
            <div className="text-[11px] text-stone-400 leading-snug">{moraleStateText}</div>
          </div>
        </div>
      </div>

      {/* SECTION 2: 6 STRATEGIC POST ALLOCATIONS (#44) */}
      <div className="p-4 rounded-xl bg-[#111726] border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-display text-sm sm:text-base font-bold text-stone-100 inline-flex items-center gap-2">
              <Shield className="w-4 h-4 text-sky-400" />
              Rozdělení vojáků do 6 strategických posádek ({totalSoldiers} vojáků)
            </h4>
            <p className="text-xs text-stone-400 mt-0.5">
              Přesouvej vojáky mezi osobní armádou v poli, obranou hradu, ostrahou dobytých měst, karavanami a rezervou.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {POST_ORDER.map((postId) => {
            const meta = ARMY_POST_META[postId];
            const assigned = army.postAllocations[postId] ?? 0;
            const postPower = computeArmyPostPower(player, postId);
            const otherAvailable = totalSoldiers - assigned;
            const isPersonal = postId === 'personal_army';

            return (
              <div
                key={postId}
                className={`p-3 rounded-lg border flex flex-col justify-between gap-2.5 ${
                  isPersonal
                    ? 'bg-[#131f33] border-sky-500/50'
                    : 'bg-[#0b101b] border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-stone-100">{meta.label}</span>
                    <span className="text-xs font-mono-num tabular-nums font-bold text-amber-300 whitespace-nowrap">
                      {assigned} vojáků · síla {postPower}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-400 mt-1 leading-snug">{meta.description}</p>
                </div>

                <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-800/80">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onAdjustPostAllocation(postId, -5)}
                      disabled={assigned <= 0}
                      className="min-h-9 px-2.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs font-mono-num font-bold text-stone-200 cursor-pointer whitespace-nowrap"
                    >
                      -5
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdjustPostAllocation(postId, -1)}
                      disabled={assigned <= 0}
                      className="min-h-9 px-2.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs font-mono-num font-bold text-stone-200 cursor-pointer inline-flex items-center justify-center"
                      aria-label={`Odebrat 1 vojáka z ${meta.shortLabel}`}
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <span className="text-xs font-mono-num tabular-nums font-bold text-stone-200">
                    {assigned} / {totalSoldiers}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onAdjustPostAllocation(postId, +1)}
                      disabled={otherAvailable <= 0}
                      className="min-h-9 px-2.5 rounded bg-sky-700 hover:bg-sky-600 disabled:bg-slate-800 disabled:opacity-35 text-xs font-mono-num font-bold text-white cursor-pointer inline-flex items-center justify-center"
                      aria-label={`Přidat 1 vojáka do ${meta.shortLabel}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdjustPostAllocation(postId, +5)}
                      disabled={otherAvailable <= 0}
                      className="min-h-9 px-2.5 rounded bg-sky-700 hover:bg-sky-600 disabled:bg-slate-800 disabled:opacity-35 text-xs font-mono-num font-bold text-white cursor-pointer whitespace-nowrap"
                    >
                      +5
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 3: 4 TACTICAL SQUADS & 8 MOBILE-FRIENDLY COMMANDS (#46) */}
      <div className="p-4 rounded-xl bg-[#111726] border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-display text-sm sm:text-base font-bold text-stone-100 inline-flex items-center gap-2">
              <Swords className="w-4 h-4 text-amber-400" />
              Velení osobní armádě ve 4 oddílech ({squadBreakdown.totalPersonal} vojáků s tebou na mapě)
            </h4>
            <p className="text-xs text-stone-400 mt-0.5">
              Jednoduché rozkazy jedním klepnutím pro mobil i PC. Armáda nikdy nemizí při tvé smrti a utrpěné ztráty v boji jsou trvalé.
            </p>
          </div>
        </div>

        {/* Global 1-Tap Order Strip for All 4 Squads */}
        <div className="p-2.5 rounded-lg bg-[#0b101b] border border-slate-800 space-y-1.5">
          <div className="text-[11px] font-semibold text-stone-300">
            Hromadný rozkaz všem 4 oddílům najednou:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ARMY_SQUAD_COMMANDS.map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                onClick={() => onSetSquadCommand('all', cmd.id)}
                title={cmd.description}
                className="min-h-9 px-3 py-1.5 rounded-md text-xs font-semibold bg-slate-800 hover:bg-amber-500 hover:text-[#0b0e14] text-stone-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                {cmd.label}
              </button>
            ))}
          </div>
        </div>

        {/* 4 Individual Squad Command Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {SQUAD_ORDER.map((sqId) => {
            const sqMeta = ARMY_SQUAD_META[sqId];
            const activeCmd = army.squadCommands[sqId] ?? 'follow_me';
            const sqCount = squadBreakdown.bySquad[sqId] ?? 0;

            return (
              <div
                key={sqId}
                className="p-3 rounded-lg bg-[#0b101b] border border-slate-800 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold" style={{ color: sqMeta.color }}>
                      {sqMeta.label}
                    </div>
                    <div className="text-[11px] text-stone-400">{sqMeta.subtitle}</div>
                  </div>
                  <span className="text-xs font-mono-num tabular-nums font-bold text-stone-200 whitespace-nowrap">
                    V poli: {sqCount}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {ARMY_SQUAD_COMMANDS.map((cmd) => {
                    const isSelected = activeCmd === cmd.id;
                    return (
                      <button
                        key={cmd.id}
                        type="button"
                        onClick={() => onSetSquadCommand(sqId, cmd.id)}
                        title={cmd.description}
                        className={`min-h-9 px-2 py-1.5 rounded text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap truncate ${
                          isSelected
                            ? 'bg-amber-500 text-[#0b0e14] font-bold'
                            : 'bg-slate-900 hover:bg-slate-800 text-stone-300 border border-slate-800'
                        }`}
                      >
                        {cmd.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 4: RECRUITMENT OF ALL 19 UNIT TYPES (#45) */}
      <div className="p-4 rounded-xl bg-[#111726] border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-display text-sm sm:text-base font-bold text-stone-100 inline-flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-400" />
              Verbování vojáků (od nováčků za 100 zl. po elitní rytíře, obléhatele a temné šiky)
            </h4>
            <p className="text-xs text-stone-400 mt-0.5">
              Levní nováčci (100 zl.) a strážní (250 zl.) skvěle hlídají vesnice, sklady a dobytá města. Speciální a temné jednotky rozhodují obléhání.
            </p>
          </div>

          {/* Segmented Filter Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#090d16] border border-slate-800 overflow-x-auto">
            {(
              [
                { id: 'core', label: 'Základní (5)' },
                { id: 'special', label: 'Speciální (8)' },
                { id: 'dark', label: 'Temné (6)' },
                { id: 'owned', label: `Ve službě (${totalSoldiers})` },
              ] as { id: UnitFilterTab; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setUnitFilter(f.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  unitFilter === f.id
                    ? 'bg-amber-500 text-[#0b0e14]'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {visibleUnits.length === 0 ? (
          <div className="p-6 rounded-lg bg-[#0b101b] border border-slate-800 text-center text-xs text-stone-400">
            V této kategorii zatím nemáš naverbované žádné vojáky.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleUnits.map((unitId) => {
              const def = PLAYER_ARMY_UNIT_DEFS[unitId];
              const owned = army.countsByUnit[unitId] ?? 0;
              const check = canRecruitArmyUnit(player, unitId);
              const sqMeta = ARMY_SQUAD_META[def.squad];
              const maxCanAffordFive =
                check.allowed &&
                totalSoldiers + 5 <= capacity.maxSoldiers &&
                player.gold >= def.goldCost * 5 &&
                (!def.crystalCost || crystalCount >= def.crystalCost * 5);

              return (
                <div
                  key={unitId}
                  className="p-3.5 rounded-lg bg-[#0b101b] border border-slate-800 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    {/* Clean unboxed metadata kicker */}
                    <div className="flex items-center justify-between gap-2 text-[11px] text-stone-400">
                      <span style={{ color: sqMeta.color }}>{sqMeta.shortLabel}</span>
                      <span className="font-mono-num tabular-nums">
                        Ve službě: <strong className="text-stone-100">{owned}×</strong>
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-2">
                      <h5 className="text-sm font-bold text-stone-100">{def.name}</h5>
                      <span className="text-xs font-mono-num tabular-nums font-bold text-amber-300 whitespace-nowrap shrink-0">
                        {def.goldCost.toLocaleString('cs-CZ')} zl.
                        {def.crystalCost ? ` · ${def.crystalCost}× Krystal` : ''}
                      </span>
                    </div>

                    <div className="text-[11px] text-stone-300">{def.equipmentSummary}</div>
                    <p className="text-xs text-stone-400 leading-snug">{def.roleDescription}</p>

                    {/* Unboxed stats & daily upkeep */}
                    <div className="pt-1 text-[11px] font-mono-num tabular-nums text-stone-300">
                      HP {def.maxHp} · Útok {def.dmg} · Obrana {def.defense}
                      {def.siegeDamageMult ? ` · Obléhání ×${def.siegeDamageMult}` : ''}
                      {def.isHealer ? ' · Léčení' : ''}
                    </div>
                    <div className="text-[11px] font-mono-num tabular-nums text-stone-400">
                      Denně: {def.dailyWageGold} zl. ·{' '}
                      {def.dailyFoodNeed > 0 ? `${def.dailyFoodNeed} jídla` : '0 jídla (nemrtvý)'}
                      {def.dailyDarkEssenceNeed > 0 ? ` · ${def.dailyDarkEssenceNeed} esence` : ''}
                    </div>

                    {!check.allowed && check.reason && (
                      <div className="text-[11px] text-rose-400 pt-0.5">{check.reason}</div>
                    )}
                    {def.requiredDarkFaction && (
                      <div className="text-[11px] text-purple-300">
                        Pakt: {POLITY_META[def.requiredDarkFaction.realmId].shortName} ≥ +
                        {def.requiredDarkFaction.minRep}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 pt-2 border-t border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => onRecruitUnit(unitId, 1)}
                      disabled={!check.allowed}
                      className={`flex-1 min-h-10 px-3 py-2 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap ${
                        check.allowed
                          ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14]'
                          : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                      }`}
                    >
                      Najmout +1
                    </button>
                    <button
                      type="button"
                      onClick={() => onRecruitUnit(unitId, 5)}
                      disabled={!maxCanAffordFive}
                      className={`min-h-10 px-3 py-2 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap ${
                        maxCanAffordFive
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                      }`}
                    >
                      +5
                    </button>
                    {owned > 0 && (
                      <button
                        type="button"
                        onClick={() => onDismissUnit(unitId)}
                        title="Propustit 1 vojáka ze služby"
                        className="min-h-10 px-2.5 py-2 rounded-md text-xs font-semibold bg-rose-950/70 hover:bg-rose-900 text-rose-200 border border-rose-700/50 cursor-pointer whitespace-nowrap"
                      >
                        -1
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
