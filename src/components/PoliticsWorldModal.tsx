import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Castle,
  Coins,
  Compass,
  Crown,
  Eye,
  Flag,
  Globe,
  Handshake,
  MapPin,
  Navigation,
  Newspaper,
  Scale,
  Shield,
  ShieldAlert,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { getKingdomRep, getOwnKingdomPlot, getWorldClock, isKingdomKingSlain, ITEMS, REALMS } from '../game/data';
import {
  ALL_POLITY_IDS,
  BORDER_STRUCTURE_DEFS,
  CITY_BUILDING_DEFS,
  CITY_BUILDING_MAX_LEVEL,
  CITY_GOVERNOR_DEFS,
  CITY_GOVERNOR_LIST,
  CITY_OCCUPATION_OPTIONS,
  computePlayerEmpireDailyTax,
  computePolityEconomySnapshot,
  DiplomaticActionKind,
  ensureWorldPolitics,
  estimateWarDeclarationPreview,
  FactionCategory,
  getActivePlayerHoldingThreats,
  getAiEmpireRealmIds,
  getApproxRealmPatrolZones,
  getBorderTerritories,
  getBuildingDamageMeta,
  getCampaignVictoryStatus,
  getDiplomaticRelation,
  getDiplomaticRelationMeta,
  getDiplomaticTreaty,
  getForeignBuildingsForRealm,
  getForeignRealmInfrastructureEffects,
  getKarmaTitleMeta,
  getOccupiedCityBuildingCost,
  getOccupiedCityBuildingLevel,
  getOwnKingdomPopulation,
  getPlayerMilitaryPower,
  getPolityDiplomaticNetwork,
  getPolityMilitaryPower,
  getPolityRulerStatus,
  getPolityTotalTroops,
  getTotalPendingCityResources,
  getWorldConquestProgress,
  getWorldPowerScale,
  getWorldSeason,
  hasShortTermFactionAggro,
  isPlayerOwnedRealm,
  POLITY_META,
  REBELLION_IMMUNITY_DAYS,
} from '../game/politicsWorld';
import {
  CityBuildingKind,
  CityGovernorId,
  CityOccupationMode,
  DiplomaticTreatyType,
  KingdomRealmId,
  PlayerState,
  WorldFieldBattle,
  WorldNewsCategory,
} from '../game/types';
import {
  SETTLEMENTS,
  SVETLOHRAD_H,
  SVETLOHRAD_MIN_X,
  SVETLOHRAD_MIN_Y,
  SVETLOHRAD_W,
  WORLD_H,
  WORLD_W,
} from '../game/worldGen';

export type PoliticsModalTab = 'map' | 'relations' | 'news' | 'diplomacy';

interface PoliticsWorldModalProps {
  player: PlayerState;
  initialTab?: PoliticsModalTab;
  onClose: () => void;
  onExecuteDiplomacy: (targetId: KingdomRealmId, action: DiplomaticActionKind) => void;
  onExecuteNeutralBarter: (targetId: KingdomRealmId) => void;
  onTriggerDefensiveTestSiege?: (attackerId: KingdomRealmId) => void;
  onStartForeignCitySiege?: (targetId: KingdomRealmId) => void;
  onChooseCityOccupation?: (targetId: KingdomRealmId, mode: CityOccupationMode) => void;
  onOpenBorderTerritory?: (territoryId: string) => void;
  onTakeOverKingdom?: (targetId: KingdomRealmId) => void;
  onLiveTickPolitics?: (dtSec: number) => void;
  onReinforceProvince?: (targetId: KingdomRealmId) => void;
  onRepairProvince?: (targetId: KingdomRealmId) => void;
  onReleaseProvinceAsAlly?: (targetId: KingdomRealmId) => void;
  onUpgradeCityBuilding?: (targetId: KingdomRealmId, kind: CityBuildingKind) => void;
  onCollectCityResources?: () => void;
  onJoinFieldBattleSide?: (battleId: string, sideRealmId: KingdomRealmId) => void;
  onRallyEmergencyMilitia?: (target: {
    kind: 'own_kingdom_siege' | 'border_territory' | 'occupied_city';
    territoryId?: string;
    realmId?: KingdomRealmId;
  }) => void;
  onLiberateOwnKingdomByRansom?: () => void;
  onRespondPeaceOffer?: (realmId: KingdomRealmId, accept: boolean) => void;
  onRespondSurrenderOffer?: (realmId: KingdomRealmId, decision: 'annex' | 'vassal_ally' | 'reject') => void;
  onAdjustOccupiedCityGarrison?: (realmId: KingdomRealmId, delta: number) => void;
  onSetOccupiedCityTaxPolicy?: (realmId: KingdomRealmId, policy: 'low' | 'normal' | 'high') => void;
  onAppointCityGovernor?: (realmId: KingdomRealmId, governorId: CityGovernorId) => void;
  onSendSpyMission?: (targetId: KingdomRealmId) => void;
  onSendRoyalUltimatum?: (targetId: KingdomRealmId, demand: 'tribute' | 'subjugate') => void;
  onRequestAllyJoinWar?: (allyId: KingdomRealmId, enemyId: KingdomRealmId) => void;
  onResolveKingdomEvent?: (choiceId: string) => void;
  onCallAllies?: () => void;
  onRecallFieldGarrison?: (garrisonId: string) => void;
  onOpenOwnKingdom: () => void;
  onFastTravelTo: (tx: number, ty: number, label: string) => void;
}

const TREATY_LABELS: Record<DiplomaticTreatyType, { label: string; badgeClass: string; color: string }> = {
  alliance: {
    label: 'Spojenectví',
    badgeClass: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/50',
    color: '#34d399',
  },
  trade: {
    label: 'Obchodní dohoda',
    badgeClass: 'bg-amber-950/80 text-amber-300 border-amber-500/50',
    color: '#fbbf24',
  },
  truce: {
    label: 'Příměří',
    badgeClass: 'bg-sky-950/80 text-sky-300 border-sky-500/50',
    color: '#38bdf8',
  },
  peace: {
    label: 'Mír',
    badgeClass: 'bg-slate-800/80 text-slate-300 border-slate-600/60',
    color: '#94a3b8',
  },
  war: {
    label: 'VÁLKA',
    badgeClass: 'bg-rose-950/90 text-rose-200 border-rose-500/70 animate-pulse',
    color: '#f43f5e',
  },
};

const CATEGORY_BADGES: Record<FactionCategory, { label: string; cls: string }> = {
  good: {
    label: 'Dobrá frakce · Spojenec Světla',
    cls: 'bg-amber-950/70 text-amber-200 border-amber-500/40',
  },
  neutral: {
    label: 'Neutrální bezpečné území',
    cls: 'bg-teal-950/70 text-teal-200 border-teal-500/40',
  },
  evil: {
    label: 'Zlá frakce · Pakt Hlubiny',
    cls: 'bg-purple-950/70 text-purple-200 border-purple-500/40',
  },
};

const NEWS_FILTERS: { id: 'all' | WorldNewsCategory; label: string }[] = [
  { id: 'all', label: 'Všechny zprávy' },
  { id: 'battle', label: 'Bitvy a tažení' },
  { id: 'siege', label: 'Obléhání a králové' },
  { id: 'diplomacy', label: 'Diplomacie' },
  { id: 'monsters', label: 'Boje s příšerami' },
  { id: 'economy', label: 'Obnova a ekonomika' },
];

export const PoliticsWorldModal: React.FC<PoliticsWorldModalProps> = ({
  player,
  initialTab = 'map',
  onClose,
  onExecuteDiplomacy,
  onExecuteNeutralBarter,
  onTriggerDefensiveTestSiege,
  onStartForeignCitySiege,
  onChooseCityOccupation,
  onOpenBorderTerritory,
  onTakeOverKingdom,
  onLiveTickPolitics,
  onReinforceProvince,
  onRepairProvince,
  onReleaseProvinceAsAlly,
  onUpgradeCityBuilding,
  onCollectCityResources,
  onJoinFieldBattleSide,
  onRallyEmergencyMilitia,
  onLiberateOwnKingdomByRansom,
  onRespondPeaceOffer,
  onRespondSurrenderOffer,
  onAdjustOccupiedCityGarrison,
  onSetOccupiedCityTaxPolicy,
  onAppointCityGovernor,
  onSendSpyMission,
  onSendRoyalUltimatum,
  onRequestAllyJoinWar,
  onResolveKingdomEvent,
  onCallAllies,
  onRecallFieldGarrison,
  onOpenOwnKingdom,
  onFastTravelTo,
}) => {
  const [tab, setTab] = useState<PoliticsModalTab>(initialTab);
  const [selectedPolityId, setSelectedPolityId] = useState<KingdomRealmId>('lumeria');
  const [selectedBattleId, setSelectedBattleId] = useState<string | null>(null);
  const [catFilter, setCatFilter] = useState<'all' | FactionCategory>('all');
  const [newsFilter, setNewsFilter] = useState<'all' | WorldNewsCategory>('all');
  const [warConfirmTargetId, setWarConfirmTargetId] = useState<KingdomRealmId | null>(null);
  const [occupationDialogRealmId, setOccupationDialogRealmId] = useState<KingdomRealmId | null>(null);
  const [mapShowBorders, setMapShowBorders] = useState(true);
  const [mapShowArmies, setMapShowArmies] = useState(true);
  const [mapShowPatrols, setMapShowPatrols] = useState(true);
  const [mapShowTreaties, setMapShowTreaties] = useState(true);
  const [liveSimEnabled, setLiveSimEnabled] = useState(true);
  const [liveTickCount, setLiveTickCount] = useState(0);

  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!liveSimEnabled) return;
    const timer = window.setInterval(() => {
      onLiveTickPolitics?.(0.85);
      setLiveTickCount((c) => c + 1);
    }, 500);
    return () => window.clearInterval(timer);
  }, [liveSimEnabled, onLiveTickPolitics]);

  const politics = ensureWorldPolitics(player);
  const borderTerritories = getBorderTerritories(player);
  const playerPlot = getOwnKingdomPlot(player.ownKingdom?.plotId);
  const crownPatrolCount =
    (player.ownKingdom?.owned ? 4 : 0) +
    (player.sovereignArmy?.postAllocations.border_patrols ?? 0) +
    (player.sovereignArmy?.postAllocations.village_guard ?? 0);
  const approxPatrols = getApproxRealmPatrolZones(
    politics,
    player.playTimeSec,
    crownPatrolCount >= 2
      ? {
          ownPlotTx: playerPlot.tx,
          ownPlotTy: playerPlot.ty,
          kingdomName: player.ownKingdom?.name,
          crownPatrolTroops: crownPatrolCount,
        }
      : undefined
  );
  const activeFieldBattles: WorldFieldBattle[] = (politics.fieldBattles ?? []).filter(
    (b) => b.sideATroops > 0 && b.sideBTroops > 0
  );
  const empireTax = computePlayerEmpireDailyTax(player);
  const karma = Math.round(player.karma ?? 0);
  const karmaMeta = getKarmaTitleMeta(karma);
  const playerMil = getPlayerMilitaryPower(player);
  const worldClock = getWorldClock(player.playTimeSec);
  const worldSeason = getWorldSeason(worldClock.day);
  const activeSiege = politics.activePlayerSiege;
  const activeForeignSiege = politics.activeForeignSiege ?? null;
  const holdingThreats = getActivePlayerHoldingThreats(player, playerPlot);
  const pendingPeaceOffers = politics.pendingPeaceOffers ?? [];
  const pendingSurrenderOffers = politics.pendingSurrenderOffers ?? [];
  const pendingKingdomEvent = politics.pendingKingdomEvent ?? null;
  const ownPopInfo = getOwnKingdomPopulation(player);
  const pendingOccupationRealmId: KingdomRealmId | null =
    activeForeignSiege?.phase === 'conquered_pending_choice'
      ? activeForeignSiege.realmId
      : occupationDialogRealmId;

  const isSovereignUnlocked = player.level >= 40;
  const activeWarIds = ALL_POLITY_IDS.filter(
    (id) => !isPlayerOwnedRealm(politics, id) && getDiplomaticTreaty(politics, 'player_kingdom', id) === 'war'
  );
  const activeWarsCount = activeWarIds.length;
  const activeAlliancesCount = ALL_POLITY_IDS.filter(
    (id) => !isPlayerOwnedRealm(politics, id) && getDiplomaticTreaty(politics, 'player_kingdom', id) === 'alliance'
  ).length;
  const playerBorderCount = borderTerritories.filter((t) => t.ownerId === 'player_kingdom').length;
  const playerConqueredKingdomsCount = ALL_POLITY_IDS.filter((id) =>
    isPlayerOwnedRealm(politics, id)
  ).length;

  // Render interactive 2000x2000 Political Map on canvas (#42A)
  useEffect(() => {
    if (tab !== 'map') return;
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const toX = (tx: number) => (tx / WORLD_W) * w;
    const toY = (ty: number) => (ty / WORLD_H) * h;

    // Parchment / dark cartographic backdrop
    ctx.fillStyle = '#090e17';
    ctx.fillRect(0, 0, w, h);

    // Subtle biome region wash & grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let g = 250; g < WORLD_W; g += 250) {
      const gx = toX(g);
      const gy = toY(g);
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    // 1. Kingdom Territories & Borders
    if (mapShowBorders) {
      for (const id of ALL_POLITY_IDS) {
        const meta = POLITY_META[id];
        const cx = toX(meta.capitalTx);
        const cy = toY(meta.capitalTy);
        const r = (meta.territoryRadius / WORLD_W) * w;
        const isSel = id === selectedPolityId;

        ctx.save();
        if (id === 'svetlohrad') {
          const rx = toX(SVETLOHRAD_MIN_X);
          const ry = toY(SVETLOHRAD_MIN_Y);
          const rw = (SVETLOHRAD_W / WORLD_W) * w;
          const rh = (SVETLOHRAD_H / WORLD_H) * h;
          ctx.fillStyle = `${meta.accentColor}22`;
          ctx.fillRect(rx, ry, rw, rh);
          ctx.strokeStyle = meta.accentColor;
          ctx.lineWidth = isSel ? 2.6 : 1.7;
          ctx.strokeRect(rx, ry, rw, rh);
        }

        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        const occ = politics.occupiedCities?.[id];
        const conqueredBy = politics.polities[id]?.conqueredBy;
        const isPlayerOwnedRealm =
          conqueredBy === 'player_kingdom' ||
          occ?.mode === 'annex_to_kingdom' ||
          occ?.mode === 'takeover_kingdom';
        const overlordColor =
          conqueredBy === 'player_kingdom' || isPlayerOwnedRealm
            ? '#38bdf8'
            : conqueredBy
              ? POLITY_META[conqueredBy].accentColor
              : meta.accentColor;
        ctx.fillStyle = isPlayerOwnedRealm
          ? 'rgba(56, 189, 248, 0.24)'
          : `${overlordColor}${isSel ? '2e' : '1a'}`;
        ctx.fill();
        if (meta.safeNeutralZone && !occ && !conqueredBy) {
          ctx.setLineDash([5, 4]);
        }
        ctx.strokeStyle = overlordColor;
        ctx.lineWidth = isSel || occ || conqueredBy ? 2.5 : 1.4;
        ctx.stroke();
        ctx.restore();
      }

      // Player's Own Kingdom territory
      const px = toX(playerPlot.tx);
      const py = toY(playerPlot.ty);
      const pr = (95 / WORLD_W) * w;
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fillStyle = player.ownKingdom?.owned ? 'rgba(56, 189, 248, 0.24)' : 'rgba(148, 163, 184, 0.12)';
      ctx.fill();
      ctx.strokeStyle = player.ownKingdom?.owned ? '#38bdf8' : '#64748b';
      ctx.lineWidth = 2;
      if (!player.ownKingdom?.owned) ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Diplomatic Alliance, Crown Province & War Lines between capitals
    if (mapShowTreaties) {
      const getCoords = (actorId: KingdomRealmId | 'player_kingdom') => {
        if (actorId === 'player_kingdom') return { x: toX(playerPlot.tx), y: toY(playerPlot.ty) };
        const m = POLITY_META[actorId];
        return { x: toX(m.capitalTx), y: toY(m.capitalTy) };
      };

      const actors: (KingdomRealmId | 'player_kingdom')[] = player.ownKingdom?.owned
        ? [...ALL_POLITY_IDS, 'player_kingdom']
        : [...ALL_POLITY_IDS];

      for (let i = 0; i < actors.length; i++) {
        for (let j = i + 1; j < actors.length; j++) {
          const a = actors[i];
          const b = actors[j];
          const isCrownProvinceLink =
            (a === 'player_kingdom' && b !== 'player_kingdom' && isPlayerOwnedRealm(politics, b)) ||
            (b === 'player_kingdom' && a !== 'player_kingdom' && isPlayerOwnedRealm(politics, a));
          if (isCrownProvinceLink) {
            const pa = getCoords(a);
            const pb = getCoords(b);
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(pa.x, pa.y);
            ctx.lineTo(pb.x, pb.y);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
            ctx.lineWidth = 1.9;
            ctx.setLineDash([4, 3]);
            ctx.stroke();
            ctx.restore();
            continue;
          }
          const treaty = getDiplomaticTreaty(politics, a, b);
          if (treaty !== 'war' && treaty !== 'alliance' && treaty !== 'trade') continue;
          const pa = getCoords(a);
          const pb = getCoords(b);
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
          if (treaty === 'war') {
            ctx.strokeStyle = 'rgba(244, 63, 94, 0.72)';
            ctx.lineWidth = 2.2;
          } else if (treaty === 'alliance') {
            ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([6, 4]);
          } else {
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
            ctx.lineWidth = 1.1;
            ctx.setLineDash([3, 4]);
          }
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 3. Minor Villages & Settlements
    for (const s of SETTLEMENTS) {
      const sx = toX(s.tx);
      const sy = toY(s.ty);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.65)';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    }

    // 3B. Conquerable Border Territories (Villages, Watchtowers, Forts, Posts & Monster Lairs)
    for (const bt of borderTerritories) {
      const bx = toX(bt.tx);
      const by = toY(bt.ty);
      const isMine = bt.ownerId === 'player_kingdom';
      const isMonsters = bt.ownerId === 'monsters';
      const color =
        bt.ownerId === 'player_kingdom'
          ? '#38bdf8'
          : bt.ownerId === 'monsters'
            ? '#ef4444'
            : POLITY_META[bt.ownerId].accentColor;
      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(bx, by, isMine ? 4.8 : isMonsters ? 4.4 : 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isMine ? '#ffffff' : isMonsters ? '#fecaca' : '#020617';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      const btLabel = isMine
        ? `★${Math.max(bt.structure === 'border_village' ? 4 : 3, bt.garrisonCount)}`
        : bt.garrisonCount <= 0
          ? '⚑0'
          : isMonsters
            ? `☠${bt.garrisonCount}`
            : `${bt.garrisonCount}`;
      ctx.fillStyle = '#020617';
      ctx.fillText(btLabel, bx + 1, by - 6);
      ctx.fillStyle = isMine
        ? '#7dd3fc'
        : bt.garrisonCount <= 0
          ? '#fde047'
          : isMonsters
            ? '#fca5a5'
            : '#e2e8f0';
      ctx.fillText(btLabel, bx, by - 7);
      ctx.restore();
    }

    // 3B2. Player-Deployed Permanent Field Garrisons (Watchposts anywhere on the map)
    for (const fg of politics.deployedFieldGarrisons ?? []) {
      const fx = toX(fg.tx);
      const fy = toY(fg.ty);
      ctx.save();
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.moveTo(fx, fy - 5);
      ctx.lineTo(fx + 4.5, fy);
      ctx.lineTo(fx, fy + 5);
      ctx.lineTo(fx - 4.5, fy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#020617';
      ctx.fillText(`🛡${fg.soldiers}`, fx + 1, fy - 7);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(`🛡${fg.soldiers}`, fx, fy - 8);
      ctx.restore();
    }

    // 3C. Approximate Foreign & Provincial Patrol Sectors ("plus mínus kde jsou jednotky cizích států")
    if (mapShowPatrols) {
      for (const zone of approxPatrols) {
        const zx = toX(zone.tx);
        const zy = toY(zone.ty);
        const zr = Math.max(7, (zone.radiusTiles / WORLD_W) * w);
        const zColor = zone.isPlayerProvince ? '#38bdf8' : POLITY_META[zone.realmId].accentColor;
        ctx.save();
        ctx.beginPath();
        ctx.arc(zx, zy, zr, 0, Math.PI * 2);
        ctx.fillStyle = `${zColor}16`;
        ctx.fill();
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = `${zColor}88`;
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.setLineDash([]);

        // Small patrol squad dots inside sector
        ctx.fillStyle = zColor;
        ctx.beginPath();
        ctx.arc(zx - 2.2, zy + 1, 2.1, 0, Math.PI * 2);
        ctx.arc(zx + 2.4, zy - 1.2, 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        const pTag = `~${zone.approxTroops}`;
        ctx.fillStyle = '#020617';
        ctx.fillText(pTag, zx + 1, zy - zr - 1);
        ctx.fillStyle = zone.isPlayerProvince ? '#7dd3fc' : '#cbd5e1';
        ctx.fillText(pTag, zx, zy - zr - 2);
        ctx.restore();
      }
    }

    // 4. Moving Armies, Border Patrols, Caravans & Live Multi-Army Field Battles (#41 & #42A)
    if (mapShowArmies) {
      for (const exp of politics.expeditions) {
        if (exp.troops <= 0) continue;
        const ownerMeta = POLITY_META[exp.ownerId];
        const isMineExp = isPlayerOwnedRealm(politics, exp.ownerId);
        const fx = toX(exp.fromTx);
        const fy = toY(exp.fromTy);
        const tx = toX(exp.toTx);
        const ty = toY(exp.toTy);
        const cx = toX(exp.currentTx);
        const cy = toY(exp.currentTy);

        ctx.save();
        const isHostileRaid =
          exp.goal === 'raid_kingdom' ||
          exp.goal === 'attack_player_kingdom' ||
          exp.goal === 'raid_player_territory' ||
          exp.goal === 'retake_player_city';
        ctx.strokeStyle = isHostileRaid
          ? 'rgba(244, 63, 94, 0.72)'
          : exp.goal === 'defend_player_kingdom'
            ? 'rgba(52, 211, 153, 0.72)'
            : isMineExp
              ? 'rgba(56, 189, 248, 0.45)'
              : 'rgba(250, 204, 21, 0.38)';
        ctx.lineWidth = isHostileRaid ? 1.7 : 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);

        // Army banner diamond
        ctx.fillStyle = isHostileRaid
          ? '#f43f5e'
          : exp.goal === 'defend_player_kingdom'
            ? '#34d399'
            : isMineExp
              ? '#38bdf8'
              : ownerMeta.accentColor;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 6);
        ctx.lineTo(cx + 6, cy);
        ctx.lineTo(cx, cy + 6);
        ctx.lineTo(cx - 6, cy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#090e17';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090e17';
        ctx.fillText(`⚔${exp.troops}`, cx + 1, cy - 8);
        ctx.fillStyle = isMineExp ? '#bae6fd' : '#fef08a';
        ctx.fillText(`⚔${exp.troops}`, cx, cy - 9);
        ctx.restore();
      }

      // Physical Supply Caravans (#51)
      for (const car of politics.caravans ?? []) {
        if (car.hp <= 0) continue;
        const cx = toX(car.currentTx);
        const cy = toY(car.currentTy);
        ctx.save();
        ctx.fillStyle = car.ownerId === 'player_kingdom' ? '#38bdf8' : '#fbbf24';
        ctx.fillRect(cx - 4, cy - 3, 8, 6);
        ctx.strokeStyle = '#090e17';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(cx - 4, cy - 3, 8, 6);
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde68a';
        ctx.fillText('VŮZ', cx, cy - 5);
        ctx.restore();
      }

      // Live Clashing Multi-Army Field Battles!
      const pulsePhase = (liveTickCount % 6) / 6;
      for (const fb of activeFieldBattles) {
        const bx = toX(fb.tx);
        const by = toY(fb.ty);
        const allyInvolved =
          isPlayerOwnedRealm(politics, fb.sideAId) ||
          getDiplomaticTreaty(politics, 'player_kingdom', fb.sideAId) === 'alliance' ||
          (fb.sideBId !== 'monsters' &&
            (isPlayerOwnedRealm(politics, fb.sideBId) ||
              getDiplomaticTreaty(politics, 'player_kingdom', fb.sideBId) === 'alliance'));
        const isSelectedBattle = fb.id === selectedBattleId;
        const isCentury = Boolean(fb.isCenturyBattle);

        ctx.save();
        // Expanding shockwave ring
        const pulseR = (isCentury ? 13 : 9) + pulsePhase * (isCentury ? 15 : 11);
        ctx.beginPath();
        ctx.arc(bx, by, pulseR, 0, Math.PI * 2);
        ctx.strokeStyle = isCentury
          ? `rgba(251, 191, 36, ${0.95 - pulsePhase * 0.6})`
          : allyInvolved
            ? `rgba(52, 211, 153, ${0.82 - pulsePhase * 0.6})`
            : `rgba(244, 63, 94, ${0.85 - pulsePhase * 0.6})`;
        ctx.lineWidth = isCentury ? 2.8 : 2;
        ctx.stroke();

        // Battle core circle
        ctx.beginPath();
        ctx.arc(bx, by, isCentury ? 10 : isSelectedBattle ? 8.5 : 7, 0, Math.PI * 2);
        ctx.fillStyle = isCentury ? '#b45309' : allyInvolved ? '#059669' : '#e11d48';
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = isCentury || isSelectedBattle ? 2.4 : 1.6;
        ctx.stroke();

        // Crossed swords glyph
        ctx.font = isCentury ? 'bold 11px monospace' : 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('⚔', bx, by + 3.5);

        const sideAShort = POLITY_META[fb.sideAId].shortName;
        const sideBShort = fb.sideBId === 'monsters' ? 'Příšery' : POLITY_META[fb.sideBId].shortName;
        const bLabel = `${isCentury ? '★ BITVA STOLETÍ · ' : allyInvolved ? 'POMOC! ' : ''}${sideAShort} ${fb.sideATroops}:${fb.sideBTroops} ${sideBShort}`;
        ctx.font = isCentury ? 'bold 9px monospace' : 'bold 8.5px monospace';
        ctx.fillStyle = '#020617';
        ctx.fillText(bLabel, bx + 1, by - (isCentury ? 14 : 11));
        ctx.fillStyle = isCentury ? '#fde047' : allyInvolved ? '#6ee7b7' : '#fda4af';
        ctx.fillText(bLabel, bx, by - (isCentury ? 15 : 12));
        ctx.restore();
      }
    }

    // 5. Polity Capitals
    for (const id of ALL_POLITY_IDS) {
      const meta = POLITY_META[id];
      const cx = toX(meta.capitalTx);
      const cy = toY(meta.capitalTy);
      const isSel = id === selectedPolityId;
      const treatyWithPlayer = getDiplomaticTreaty(politics, 'player_kingdom', id);
      const kingDead = isKingdomKingSlain(player, id);
      const occ = politics.occupiedCities?.[id];
      const conqueredBy = politics.polities[id]?.conqueredBy;
      const isMineRealm = conqueredBy === 'player_kingdom' || Boolean(occ);

      ctx.save();
      if (isSel) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy, 11, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle =
        conqueredBy === 'player_kingdom' || isMineRealm
          ? '#38bdf8'
          : conqueredBy
            ? POLITY_META[conqueredBy].accentColor
            : kingDead
              ? '#64748b'
              : meta.accentColor;
      ctx.fillRect(cx - 6, cy - 6, 12, 12);
      ctx.strokeStyle = isMineRealm
        ? '#ffffff'
        : treatyWithPlayer === 'war'
          ? '#f43f5e'
          : treatyWithPlayer === 'alliance'
            ? '#34d399'
            : '#090e17';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 6, cy - 6, 12, 12);

      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      const overlordSuffix =
        conqueredBy === 'player_kingdom' || occ
          ? ' [TVÉ]'
          : conqueredBy
            ? ` [${POLITY_META[conqueredBy].shortName}]`
            : kingDead
              ? ' (✕král)'
              : '';
      const tag = `${meta.shortName}${overlordSuffix}`;
      ctx.fillStyle = '#020617';
      ctx.fillText(tag, cx + 1, cy - 10);
      ctx.fillStyle = isSel ? '#ffffff' : isMineRealm ? '#7dd3fc' : meta.accentColor;
      ctx.fillText(tag, cx, cy - 11);
      ctx.restore();
    }

    // 6. Player's Own Kingdom Capital & Hero Position
    {
      const kx = toX(playerPlot.tx);
      const ky = toY(playerPlot.ty);
      ctx.save();
      ctx.fillStyle = player.ownKingdom?.owned ? '#38bdf8' : '#94a3b8';
      ctx.fillRect(kx - 5, ky - 5, 10, 10);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(kx - 5, ky - 5, 10, 10);
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      const kLabel = player.ownKingdom?.owned ? `👑 ${player.ownKingdom.name}` : `Pozemek: ${playerPlot.name}`;
      ctx.fillStyle = '#020617';
      ctx.fillText(kLabel, kx + 1, ky + 17);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(kLabel, kx, ky + 16);
      ctx.restore();

      // Current Hero Live Position ("TY")
      const hx = toX(player.x / 32);
      const hy = toY(player.y / 32);
      ctx.save();
      ctx.beginPath();
      ctx.arc(hx, hy, 7.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(hx, hy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#020617';
      ctx.fillText('TY', hx + 1, hy - 8);
      ctx.fillStyle = '#22d3ee';
      ctx.fillText('TY', hx, hy - 9);
      ctx.restore();
    }
  }, [
    tab,
    politics,
    borderTerritories,
    approxPatrols,
    activeFieldBattles,
    player,
    selectedPolityId,
    selectedBattleId,
    playerPlot,
    mapShowBorders,
    mapShowArmies,
    mapShowPatrols,
    mapShowTreaties,
    liveTickCount,
  ]);

  const handleMapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickTx = ((e.clientX - rect.left) / rect.width) * WORLD_W;
    const clickTy = ((e.clientY - rect.top) / rect.height) * WORLD_H;

    // 1. Check if user clicked on a live Multi-Army Field Battle marker
    let closestBattle: WorldFieldBattle | null = null;
    let closestBattleDist = 44;
    for (const fb of activeFieldBattles) {
      const d = Math.hypot(fb.tx - clickTx, fb.ty - clickTy);
      if (d < closestBattleDist) {
        closestBattleDist = d;
        closestBattle = fb;
      }
    }
    if (closestBattle) {
      setSelectedBattleId(closestBattle.id);
      setSelectedPolityId(closestBattle.sideAId);
      return;
    }

    // 2. Check if user clicked directly on a frontier border territory marker
    let closestBtId: string | null = null;
    let closestBtRealm: KingdomRealmId | null = null;
    let closestBtDist = 34;
    for (const bt of borderTerritories) {
      const d = Math.hypot(bt.tx - clickTx, bt.ty - clickTy);
      if (d < closestBtDist) {
        closestBtDist = d;
        closestBtId = bt.id;
        closestBtRealm = bt.homeRealmId;
      }
    }
    if (closestBtId && closestBtRealm) {
      setSelectedPolityId(closestBtRealm);
      onOpenBorderTerritory?.(closestBtId);
      return;
    }

    // 3. Check if user clicked on a marching expedition diamond
    for (const exp of politics.expeditions) {
      if (exp.troops <= 0) continue;
      if (Math.hypot(exp.currentTx - clickTx, exp.currentTy - clickTy) < 34) {
        setSelectedPolityId(exp.ownerId);
        return;
      }
    }

    // 4. Otherwise select closest polity capital
    let closestId: KingdomRealmId | null = null;
    let closestDist = 230;
    for (const id of ALL_POLITY_IDS) {
      const m = POLITY_META[id];
      const d = Math.hypot(m.capitalTx - clickTx, m.capitalTy - clickTy);
      if (d < closestDist) {
        closestDist = d;
        closestId = id;
      }
    }
    if (closestId) {
      setSelectedPolityId(closestId);
    }
  };

  const selectedMeta = POLITY_META[selectedPolityId];
  const selectedRuntime = politics.polities[selectedPolityId];
  const isSelectedMine = isPlayerOwnedRealm(politics, selectedPolityId);
  const selectedRep = getKingdomRep(player, selectedPolityId);
  const selectedRel = getDiplomaticRelation(politics, 'player_kingdom', selectedPolityId);
  const selectedRelMeta = getDiplomaticRelationMeta(selectedRel);
  const selectedTreaty = getDiplomaticTreaty(politics, 'player_kingdom', selectedPolityId);
  const selectedTotalTroops = getPolityTotalTroops(politics, selectedPolityId);
  const selectedPowerScore = getPolityMilitaryPower(politics, selectedPolityId);
  const selectedKingDead = isKingdomKingSlain(player, selectedPolityId);
  const selectedShortAggro = hasShortTermFactionAggro(player, selectedPolityId);
  const selectedRulerStatus = getPolityRulerStatus(player, selectedPolityId);
  const selectedBuildings = getForeignBuildingsForRealm(politics, selectedPolityId);
  const selectedInfra = getForeignRealmInfrastructureEffects(politics, selectedPolityId);
  const selectedOccupied = politics.occupiedCities?.[selectedPolityId] ?? null;

  const warPreview = useMemo(
    () => (warConfirmTargetId ? estimateWarDeclarationPreview(player, warConfirmTargetId) : null),
    [player, warConfirmTargetId]
  );

  const filteredPolities = useMemo(
    () => ALL_POLITY_IDS.filter((id) => catFilter === 'all' || POLITY_META[id].category === catFilter),
    [catFilter]
  );

  const filteredNews = useMemo(
    () => politics.news.filter((n) => newsFilter === 'all' || n.category === newsFilter),
    [politics.news, newsFilter]
  );

  const countInventoryItem = (defId: string) =>
    player.inventory.filter((i) => i.defId === defId).reduce((acc, i) => acc + i.quantity, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4 backdrop-blur-xs">
      <div className="relative flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-700/90 bg-[#0b0f19] text-slate-100 shadow-2xl">
        {/* HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0f1523] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-950/50 text-amber-300">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-wide text-amber-100 sm:text-lg">
                Politika a světové dění
              </h2>
              <p className="text-xs text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span>Den {worldClock.day} ({worldClock.timeText})</span>
                <span>·</span>
                <span
                  className="font-bold"
                  style={{ color: worldSeason.color }}
                  title={worldSeason.effectText}
                >
                  {worldSeason.label}
                </span>
                <span className="hidden md:inline text-slate-500">({worldSeason.effectText})</span>
              </p>
            </div>
          </div>

          {/* 3 Separated Reputation/Karma/Diplomacy Summary Pills (#39) */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1.5">
              <span className="text-slate-400">1. Osobní karma: </span>
              <span className="font-bold" style={{ color: karmaMeta.color }}>
                {karma > 0 ? `+${karma}` : karma} ({karmaMeta.title})
              </span>
            </div>
            <div className="rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1.5">
              <span className="text-slate-400">2. Síla hráče: </span>
              <span className="font-bold text-sky-300">
                {playerMil.totalSoldiers} vojáků (skóre {playerMil.militaryScore})
              </span>
            </div>
            <div className="rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1.5 tabular-nums">
              <span className="text-slate-400">3. Diplomacie: </span>
              <span className="font-bold text-emerald-300">{activeAlliancesCount} spojenců</span>
              <span className="mx-1 text-slate-600">·</span>
              <span className={`font-bold ${activeWarsCount > 0 ? 'text-rose-400' : 'text-slate-300'}`}>
                {activeWarsCount} válek
              </span>
            </div>
            <div
              className="rounded-lg border border-amber-500/40 bg-amber-950/40 px-2.5 py-1.5 tabular-nums"
              title={`Vlastní království +${empireTax.ownKingdomTax} zl. · Pohraniční území (${playerBorderCount}) +${empireTax.borderTerritoriesTax} zl. · Převzatá království (${playerConqueredKingdomsCount}) +${empireTax.conqueredKingdomsTax} zl.`}
            >
              <span className="text-slate-300">Daně říše: </span>
              <span className="font-bold text-amber-300">+{empireTax.totalDailyTax} zl./den</span>
              {ownPopInfo.population > 0 && (
                <span className="text-cyan-200"> · {ownPopInfo.population.toLocaleString('cs-CZ')} obyv.</span>
              )}
              {empireTax.totalDailyFood > 0 && (
                <span className="text-slate-300"> · +{empireTax.totalDailyFood} jídla</span>
              )}
            </div>
            <button
              onClick={onClose}
              className="rounded-lg border border-slate-700 bg-slate-800/90 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
              title="Zavřít"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* ADVENTURER ERA (< LV 40) LOCK NOTICE */}
        {!isSovereignUnlocked && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-500/45 bg-sky-950/55 px-4 py-2 text-xs text-sky-100">
            <div>
              <strong className="text-amber-300">Éra dobrodruha (Úroveň {player.level} / 40):</strong>{' '}
              Můžeš sledovat živý svět 10 mocností a budovat přátelské vztahy. Vlastní panství, nákup vojska, zapojení do Bitev století, obléhání a války se odemknou až na <strong>40. úrovni</strong> (dobrá a neutrální království si do té doby nemůžeš znepřátelit).
            </div>
            <span className="rounded border border-amber-400/50 bg-amber-950/60 px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-200 whitespace-nowrap">
              Odemčení za {Math.max(0, 40 - player.level)} úr.
            </span>
          </div>
        )}

        {/* ACTIVE SIEGE BANNER (#35/#36/#52) */}
        {activeSiege && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-500/50 bg-rose-950/75 px-4 py-2 text-xs">
            <div className="flex items-center gap-2 text-rose-100">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400 animate-bounce" />
              <div>
                <span className="font-bold text-rose-200">
                  {activeSiege.phase === 'approaching'
                    ? `BLÍŽÍ SE ÚTOK NA TVÉ KRÁLOVSTVÍ (${Math.ceil(activeSiege.arrivalCountdownSec)} s)! `
                    : 'PROBÍHÁ OBLÉHÁNÍ TVÉHO KRÁLOVSTVÍ! '}
                </span>
                <span>
                  {POLITY_META[activeSiege.attackerId].name} ({activeSiege.commanderName}) · Útočníci:{' '}
                  <b>{activeSiege.remainingAttackers}</b> vs Obránci: <b>{activeSiege.remainingDefenders}</b>
                </span>
                {activeSiege.darkAllyFactionId && (activeSiege.darkAllyWarriorsRemaining ?? 0) > 0 && (
                  <span className="ml-2 rounded border border-purple-400/50 bg-purple-950/80 px-1.5 py-0.5 text-purple-200">
                    Pomoc temných spojenců ({POLITY_META[activeSiege.darkAllyFactionId].shortName}):{' '}
                    {activeSiege.darkAllyWarriorsRemaining} bojovníků
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  onFastTravelTo(playerPlot.tx, playerPlot.ty, player.ownKingdom?.name || playerPlot.name);
                  onClose();
                }}
                className="rounded border border-rose-400/70 bg-rose-600 px-2.5 py-1 font-bold text-white hover:bg-rose-500 cursor-pointer"
              >
                Bránit království!
              </button>
              <button
                onClick={onOpenOwnKingdom}
                className="rounded border border-slate-600 bg-slate-800 px-2.5 py-1 font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Rozkazy & Opravy
              </button>
            </div>
          </div>
        )}

        {/* ACTIVE FOREIGN CITY SIEGE BANNER (#49) */}
        {activeForeignSiege && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/60 bg-amber-950/80 px-4 py-2 text-xs">
            <div className="flex items-center gap-2 text-amber-100">
              <Swords className="h-4 w-4 shrink-0 text-amber-300" />
              <div>
                <span className="font-bold text-amber-200">
                  OBLÉHÁNÍ MĚSTA {activeForeignSiege.cityName.toUpperCase()}:{' '}
                </span>
                <span>
                  {activeForeignSiege.phase === 'walls'
                    ? `1. fáze — Zavřená brána a hradby (${activeForeignSiege.defendersRemaining}/${activeForeignSiege.initialDefenders} obránců). Prolom bránu nebo poraz obránce!`
                    : activeForeignSiege.phase === 'streets'
                      ? `2. fáze — Brána prolomena! Boj v ulicích města (${activeForeignSiege.defendersRemaining} zbývajících obránců).`
                      : `3. fáze — Město ${activeForeignSiege.cityName} dobyto! Zvol režim obsazení.`}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {activeForeignSiege.phase === 'conquered_pending_choice' ? (
                <button
                  onClick={() => setOccupationDialogRealmId(activeForeignSiege.realmId)}
                  className="rounded border border-amber-300 bg-amber-500 px-3 py-1 font-bold text-[#0b0e14] hover:bg-amber-400 cursor-pointer whitespace-nowrap"
                >
                  Rozhodnout o osudu města (7 možností)
                </button>
              ) : (
                <button
                  onClick={() => {
                    const m = POLITY_META[activeForeignSiege.realmId];
                    onFastTravelTo(m.capitalTx, m.capitalTy + 14, `Obléhání: ${m.capitalName}`);
                    onClose();
                  }}
                  className="rounded border border-amber-400/70 bg-amber-600 px-2.5 py-1 font-bold text-white hover:bg-amber-500 cursor-pointer whitespace-nowrap"
                >
                  K bráně města
                </button>
              )}
            </div>
          </div>
        )}

        {/* TABS (#42 A/B/C/D) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0d1320] px-4 py-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setTab('map')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                tab === 'map'
                  ? 'border border-amber-500/60 bg-amber-950/70 text-amber-200'
                  : 'border border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              A) Politická mapa
            </button>
            <button
              onClick={() => setTab('relations')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                tab === 'relations'
                  ? 'border border-sky-500/60 bg-sky-950/70 text-sky-200'
                  : 'border border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Scale className="h-3.5 w-3.5" />
              B) Přehled vztahů (8)
            </button>
            <button
              onClick={() => setTab('news')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                tab === 'news'
                  ? 'border border-emerald-500/60 bg-emerald-950/70 text-emerald-200'
                  : 'border border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Newspaper className="h-3.5 w-3.5" />
              C) Světové zprávy ({politics.news.length})
            </button>
            <button
              onClick={() => setTab('diplomacy')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                tab === 'diplomacy'
                  ? 'border border-purple-500/60 bg-purple-950/70 text-purple-200'
                  : 'border border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Handshake className="h-3.5 w-3.5" />
              D) Diplomatická jednání
            </button>
          </div>

          <button
            onClick={onOpenOwnKingdom}
            className="flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-950/40 px-2.5 py-1 text-xs font-semibold text-sky-200 hover:bg-sky-900/60 cursor-pointer"
          >
            <Castle className="h-3.5 w-3.5" />
            Správa vlastního království
          </button>
        </div>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
          {/* WORLD CONQUEST & NEXT REALM UNLOCK PROGRESS BANNER */}
          {(() => {
            const curWorldIdx = player.worldIndex ?? 0;
            const curRealmDef = REALMS[curWorldIdx] ?? REALMS[0];
            const nextRealmDef = REALMS[curWorldIdx + 1];
            const prog = getWorldConquestProgress(player, curWorldIdx);
            const scale = getWorldPowerScale(curWorldIdx);
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-950/35 via-slate-900/80 to-sky-950/35 px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <Crown className="h-4 w-4 text-amber-400 shrink-0" />
                  <span className="font-bold text-amber-200">
                    {curWorldIdx + 1}. svět: {curRealmDef.name}
                    {scale > 1 ? ` (Síla království ${scale}×)` : ''}
                  </span>
                  <span className="rounded bg-slate-900/90 border border-amber-500/40 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                    Dobytá království: {prog.conquered} / {prog.total}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300">
                  {prog.allConquered ? (
                    <span className="font-bold text-emerald-300">
                      ✓ Svět sjednocen! Ve Světlohradu stojí tvůj pamětní pomník
                      {nextRealmDef ? ` a brána do ${nextRealmDef.name} (${nextRealmDef.enemyScale}×) je otevřená!` : '!'}
                    </span>
                  ) : nextRealmDef ? (
                    <span>
                      Dobytím všech {prog.total} království získáš pomník ve Světlohradu a odemkneš svět{' '}
                      <b className="text-sky-300">{nextRealmDef.name}</b> ({nextRealmDef.enemyScale}× silnější).
                    </span>
                  ) : (
                    <span>Dobytím všech {prog.total} království završíš sjednocení celého Řádu Přítmí!</span>
                  )}
                </div>
              </div>
            );
          })()}

          {/* ACTIVE HOLDING THREATS (Own Kingdom Siege/Occupation, Border Village Raids & Conquered City Counter-Sieges) */}
          {holdingThreats.length > 0 && (
            <div className="rounded-xl border border-rose-500/70 bg-rose-950/55 p-3 space-y-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-rose-200">
                <ShieldAlert className="h-4 w-4 text-rose-400 animate-bounce shrink-0" />
                <span>OHROŽENÍ TVÝCH HRADŮ A OSAD ({holdingThreats.length})</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {holdingThreats.map((th) => (
                  <div
                    key={th.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/45 bg-slate-950/75 px-2.5 py-2 text-xs tabular-nums"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-rose-200 flex items-center gap-1.5">
                        <span>{th.title}</span>
                        <span className="rounded bg-rose-900/80 px-1.5 py-0.5 text-[10px] text-rose-100">
                          {th.etaLabel}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300">{th.detail}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onFastTravelTo(th.targetTx, th.targetTy + 3, th.targetLabel);
                          onClose();
                        }}
                        className="rounded bg-rose-600 hover:bg-rose-500 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                      >
                        Bránit osobně!
                      </button>
                      {th.kind === 'own_kingdom_occupied' && onLiberateOwnKingdomByRansom && (
                        <button
                          type="button"
                          onClick={onLiberateOwnKingdomByRansom}
                          className="rounded border border-amber-500/60 bg-amber-950/70 hover:bg-amber-900/70 px-2 py-1 text-[11px] font-semibold text-amber-200 cursor-pointer"
                        >
                          Vykoupit ({th.militiaCostGold} zl.)
                        </button>
                      )}
                      {th.kind !== 'own_kingdom_occupied' && onRallyEmergencyMilitia && (
                        <button
                          type="button"
                          onClick={() =>
                            onRallyEmergencyMilitia({
                              kind: th.kind as 'own_kingdom_siege' | 'border_territory' | 'occupied_city',
                              territoryId: th.territoryId,
                              realmId: th.realmId,
                            })
                          }
                          className="rounded border border-amber-500/60 bg-amber-950/70 hover:bg-amber-900/70 px-2 py-1 text-[11px] font-semibold text-amber-200 cursor-pointer"
                          title="Okamžitě ozbrojí místní domobranu k obraně!"
                        >
                          Domobrana ({th.militiaCostGold} zl.)
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PENDING SOVEREIGN KINGDOM DILEMMA EVENT */}
          {pendingKingdomEvent && onResolveKingdomEvent && (
            <div className="rounded-xl border border-amber-400/75 bg-linear-to-r from-amber-950/55 via-slate-900/90 to-purple-950/45 p-3.5 space-y-2.5 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-amber-200">
                  <Sparkles className="h-4 w-4 text-amber-300 shrink-0" />
                  <span>KRÁLOVSKÉ ROZHODNUTÍ: {pendingKingdomEvent.title.toUpperCase()}</span>
                </div>
                <span className="rounded border border-amber-400/40 bg-amber-950/70 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                  Čeká na tvůj verdikt
                </span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{pendingKingdomEvent.description}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {pendingKingdomEvent.choices.map((ch) => {
                  const toneCls =
                    ch.tone === 'emerald'
                      ? 'border-emerald-500/60 bg-emerald-950/55 hover:bg-emerald-900/70 text-emerald-100'
                      : ch.tone === 'rose'
                        ? 'border-rose-500/60 bg-rose-950/55 hover:bg-rose-900/70 text-rose-100'
                        : ch.tone === 'sky'
                          ? 'border-sky-500/60 bg-sky-950/55 hover:bg-sky-900/70 text-sky-100'
                          : 'border-amber-500/60 bg-amber-950/55 hover:bg-amber-900/70 text-amber-100';
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onResolveKingdomEvent(ch.id)}
                      className={`rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${toneCls}`}
                    >
                      <div className="text-xs font-bold">{ch.label}</div>
                      <div className="text-[11px] opacity-85 mt-0.5">{ch.preview}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* PENDING UNCONDITIONAL KINGDOM SURRENDER / CAPITULATION OFFERS */}
          {pendingSurrenderOffers.length > 0 && onRespondSurrenderOffer && (
            <div className="rounded-xl border border-emerald-400/70 bg-emerald-950/40 p-3 space-y-2 shadow-lg">
              <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-200">
                <Crown className="h-4 w-4 text-amber-300 shrink-0" />
                <span>NABÍDKA KAPITULACE — PORAŽENÁ KRÁLOVSTVÍ SE VZDÁVAJÍ ({pendingSurrenderOffers.length})</span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {pendingSurrenderOffers.map((offer) => {
                  const oMeta = POLITY_META[offer.realmId];
                  return (
                    <div
                      key={offer.realmId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/45 bg-slate-950/80 px-3 py-2 text-xs tabular-nums"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-amber-200">
                          {oMeta.name} nabízí kapitulaci! (+<span className="text-emerald-300">{offer.offeredGold} zl.</span> z pokladnice)
                        </div>
                        <div className="text-[11px] text-slate-300">{offer.reason}</div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRespondSurrenderOffer(offer.realmId, 'annex')}
                          className="rounded bg-sky-600 hover:bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                        >
                          Připojit k říši (Anexe)
                        </button>
                        <button
                          type="button"
                          onClick={() => onRespondSurrenderOffer(offer.realmId, 'vassal_ally')}
                          className="rounded bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                        >
                          Přijmout jako spojence
                        </button>
                        <button
                          type="button"
                          onClick={() => onRespondSurrenderOffer(offer.realmId, 'reject')}
                          className="rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[11px] text-slate-300 cursor-pointer"
                        >
                          Odmítnout
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* PENDING AI PEACE & REPARATIONS OFFERS */}
          {pendingPeaceOffers.length > 0 && onRespondPeaceOffer && (
            <div className="rounded-xl border border-amber-400/60 bg-amber-950/35 p-3 space-y-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-amber-200">
                <Handshake className="h-4 w-4 text-amber-300 shrink-0" />
                <span>MÍROVÉ NABÍDKY VYČERPANÝCH KRÁLOVSTVÍ ({pendingPeaceOffers.length})</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {pendingPeaceOffers.map((offer) => {
                  const oMeta = POLITY_META[offer.realmId];
                  return (
                    <div
                      key={offer.realmId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-slate-950/75 px-2.5 py-2 text-xs tabular-nums"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-amber-200">
                          {oMeta.name} nabízí mír + <span className="text-emerald-300">{offer.offeredGold} zl.</span>
                        </div>
                        <div className="text-[11px] text-slate-300">{offer.reason}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRespondPeaceOffer(offer.realmId, true)}
                          className="rounded bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                        >
                          Přijmout mír
                        </button>
                        <button
                          type="button"
                          onClick={() => onRespondPeaceOffer(offer.realmId, false)}
                          className="rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[11px] text-slate-300 cursor-pointer"
                        >
                          Odmítnout
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB A: POLITICAL MAP */}
          {tab === 'map' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs tabular-nums">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={mapShowBorders}
                        onChange={(e) => setMapShowBorders(e.target.checked)}
                        className="accent-amber-400"
                      />
                      <span>Území</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={mapShowArmies}
                        onChange={(e) => setMapShowArmies(e.target.checked)}
                        className="accent-amber-400"
                      />
                      <span>
                        Bitvy ({activeFieldBattles.length}) · Armády ({politics.expeditions.length})
                      </span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={mapShowPatrols}
                        onChange={(e) => setMapShowPatrols(e.target.checked)}
                        className="accent-amber-400"
                      />
                      <span>Hlídky (~{approxPatrols.length})</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={mapShowTreaties}
                        onChange={(e) => setMapShowTreaties(e.target.checked)}
                        className="accent-amber-400"
                      />
                      <span>Vztahy</span>
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLiveSimEnabled((v) => !v)}
                    className={`rounded border px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                      liveSimEnabled
                        ? 'border-emerald-500/60 bg-emerald-950/70 text-emerald-200 hover:bg-emerald-900/80'
                        : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {liveSimEnabled ? 'Živý běh: Zapnuto' : 'Živý běh: Pozastaveno'}
                  </button>
                </div>

                <div className="relative overflow-hidden rounded-xl border border-slate-700/80 bg-[#090e17]">
                  <canvas
                    ref={mapCanvasRef}
                    width={540}
                    height={540}
                    onClick={handleMapClick}
                    className="mx-auto block aspect-square w-full max-w-[540px] cursor-crosshair"
                  />
                </div>

                {/* Map Legend */}
                <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-[11px] text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-xs bg-amber-500 border border-yellow-200" /> ★ Bitva století
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-500 border border-red-200" /> ☠ Zamořené území
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rotate-45 bg-sky-500 border border-sky-200" /> 🛡 Polní hlídka
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-0.5 w-4 bg-emerald-400" /> Spojenectví
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-0.5 w-4 bg-rose-500" /> Válka
                  </span>
                </div>

                {/* 5 Grand Campaign Victory Paths Progress Card */}
                {(() => {
                  const vStat = getCampaignVictoryStatus(player);
                  return (
                    <div className="rounded-xl border border-amber-500/35 bg-slate-900/75 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
                          <Trophy className="h-3.5 w-3.5 text-amber-400" />
                          Cesty k velkému vítězství ({vStat.unlockedIds.length}/5)
                        </div>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          Nestvůry vyčištěny: {vStat.monsterTerritoriesCleared}/{vStat.totalMonsterTerritories}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {vStat.progressList.map((r) => {
                          const pct = Math.round((r.current / Math.max(1, r.target)) * 100);
                          return (
                            <div
                              key={r.id}
                              className={`rounded-lg border px-2.5 py-1.5 text-[11px] tabular-nums ${
                                r.unlocked
                                  ? 'border-amber-400/60 bg-amber-950/35'
                                  : 'border-slate-800 bg-slate-950/70'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <span
                                  className="font-semibold truncate"
                                  style={{ color: r.unlocked ? r.meta.accentColor : '#e2e8f0' }}
                                >
                                  {r.unlocked ? '✓ ' : ''}
                                  {r.meta.title}
                                </span>
                                <span className="text-[10px] text-slate-400 whitespace-nowrap">
                                  {r.progressLabel}
                                </span>
                              </div>
                              <div className="mt-1 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${Math.min(100, pct)}%`,
                                    backgroundColor: r.meta.accentColor,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Monster-Infested Conquerable Territories & Deployed Field Garrisons */}
                {(() => {
                  const monsterBts = borderTerritories.filter((t) => t.ownerId === 'monsters');
                  const fieldGars = politics.deployedFieldGarrisons ?? [];
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-rose-500/35 bg-slate-900/75 p-2.5 space-y-1.5">
                        <div className="text-[11px] font-bold text-rose-300">
                          ☠ Zamořená území nestvůr ({monsterBts.length})
                        </div>
                        {monsterBts.length === 0 ? (
                          <p className="text-[11px] text-emerald-300">
                            Všechna zamořená území byla vyčištěna a osídlena!
                          </p>
                        ) : (
                          <div className="flex max-h-28 flex-col gap-1 overflow-y-auto pr-1">
                            {monsterBts.map((bt) => (
                              <div
                                key={bt.id}
                                className="flex items-center justify-between gap-1.5 rounded border border-slate-800 bg-slate-950/70 px-2 py-1 text-[11px] tabular-nums"
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-rose-200 truncate">{bt.name}</div>
                                  <div className="text-[10px] text-slate-400 truncate">
                                    {bt.monsterBossName ?? 'Horda'} · {bt.garrisonCount} nestvůr
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onFastTravelTo(bt.tx, bt.ty + 3, bt.name);
                                    onClose();
                                  }}
                                  className="rounded bg-rose-700 hover:bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white cursor-pointer whitespace-nowrap shrink-0"
                                >
                                  Vyčistit
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl border border-sky-500/35 bg-slate-900/75 p-2.5 space-y-1.5">
                        <div className="text-[11px] font-bold text-sky-300">
                          🛡 Tvé polní hlídky na mapě ({fieldGars.length})
                        </div>
                        {fieldGars.length === 0 ? (
                          <p className="text-[11px] text-slate-400">
                            Klikni na „Zanechat hlídku“ v horní liště armády kdekoli na mapě a ponech tam trvalý strážní oddíl.
                          </p>
                        ) : (
                          <div className="flex max-h-28 flex-col gap-1 overflow-y-auto pr-1">
                            {fieldGars.map((fg) => (
                              <div
                                key={fg.id}
                                className="flex items-center justify-between gap-1.5 rounded border border-slate-800 bg-slate-950/70 px-2 py-1 text-[11px] tabular-nums"
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-sky-200 truncate">{fg.name}</div>
                                  <div className="text-[10px] text-slate-400">
                                    ({fg.tx}, {fg.ty}) · {fg.soldiers} strážců
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onFastTravelTo(fg.tx, fg.ty + 2, fg.name);
                                      onClose();
                                    }}
                                    className="rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 px-1.5 py-0.5 text-[10px] text-slate-200 cursor-pointer"
                                  >
                                    Jít
                                  </button>
                                  {onRecallFieldGarrison && (
                                    <button
                                      type="button"
                                      onClick={() => onRecallFieldGarrison(fg.id)}
                                      className="rounded border border-amber-500/50 bg-amber-950/60 hover:bg-amber-900/70 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200 cursor-pointer"
                                    >
                                      Stáhnout
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Right Column: Live Field Battles + Selected Polity Inspector + Active Expeditions */}
              <div className="lg:col-span-5 flex flex-col gap-3">
                {/* Live Clashing Field Battles Card — Join Battle, Century Battles & Call Allies! */}
                <div className="rounded-xl border border-rose-500/45 bg-slate-900/80 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-rose-200">
                      Živé polní bitvy a Bitvy století ({activeFieldBattles.length})
                    </h4>
                    {onCallAllies && (
                      <button
                        type="button"
                        disabled={!isSovereignUnlocked}
                        onClick={onCallAllies}
                        title={!isSovereignUnlocked ? 'Odemkne se na 40. úrovni (Éra vládce)' : undefined}
                        className="rounded border border-sky-500/60 bg-sky-950/75 hover:bg-sky-900 disabled:opacity-40 disabled:cursor-not-allowed px-2 py-0.5 text-[10px] font-bold text-sky-200 cursor-pointer whitespace-nowrap"
                      >
                        {isSovereignUnlocked ? 'Povolat spojence' : 'Spojenci od 40. úr.'}
                      </button>
                    )}
                  </div>
                  {activeFieldBattles.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Armády se právě přesouvají po cestách. Jakmile se nepřátelské oddíly střetnou, propukne zde živá polní bitva.
                    </p>
                  ) : (
                    <div className="flex max-h-48 flex-col gap-1.5 overflow-y-auto pr-1">
                      {activeFieldBattles.map((fb) => {
                        const metaA = POLITY_META[fb.sideAId];
                        const metaB = fb.sideBId === 'monsters' ? null : POLITY_META[fb.sideBId];
                        const isCentury = Boolean(fb.isCenturyBattle);
                        const sideAAlly =
                          isPlayerOwnedRealm(politics, fb.sideAId) ||
                          getDiplomaticTreaty(politics, 'player_kingdom', fb.sideAId) === 'alliance';
                        const sideBAlly =
                          fb.sideBId !== 'monsters' &&
                          (isPlayerOwnedRealm(politics, fb.sideBId) ||
                            getDiplomaticTreaty(politics, 'player_kingdom', fb.sideBId) === 'alliance');
                        const allyTag = sideAAlly
                          ? isPlayerOwnedRealm(politics, fb.sideAId)
                            ? `Brání se tvá provincie ${metaA.shortName}`
                            : `Bojuje spojenec ${metaA.shortName}`
                          : sideBAlly && metaB
                            ? isPlayerOwnedRealm(politics, fb.sideBId as KingdomRealmId)
                              ? `Brání se tvá provincie ${metaB.shortName}`
                              : `Bojuje spojenec ${metaB.shortName}`
                            : null;
                        const distTiles = Math.round(
                          Math.hypot(fb.tx - player.x / 32, fb.ty - player.y / 32)
                        );
                        return (
                          <div
                            key={fb.id}
                            className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs tabular-nums ${
                              isCentury
                                ? 'border-amber-400/80 bg-amber-950/35'
                                : selectedBattleId === fb.id
                                  ? 'border-amber-400/70 bg-slate-800/90'
                                  : allyTag
                                    ? 'border-emerald-500/45 bg-emerald-950/25'
                                    : 'border-slate-800 bg-slate-950/75'
                            }`}
                          >
                            <div className="min-w-0">
                              {isCentury && (
                                <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                                  ★ BITVA STOLETÍ · {fb.locationLabel}
                                </div>
                              )}
                              <div className="font-semibold text-slate-100 truncate">
                                <span style={{ color: metaA.accentColor }}>{metaA.shortName}</span>{' '}
                                <span className="text-amber-300">{fb.sideATroops}</span>
                                <span className="mx-1 text-slate-500">vs</span>
                                <span className="text-amber-300">{fb.sideBTroops}</span>{' '}
                                <span style={{ color: metaB ? metaB.accentColor : '#f87171' }}>
                                  {metaB ? metaB.shortName : 'Horda příšer'}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {allyTag ? (
                                  <span className="text-emerald-300 font-medium">{allyTag} · </span>
                                ) : null}
                                Pozice ({fb.tx}, {fb.ty}) · {distTiles} polí daleko
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <div className="flex flex-wrap items-center justify-end gap-1">
                                {isSovereignUnlocked &&
                                  onJoinFieldBattleSide &&
                                  getDiplomaticTreaty(politics, 'player_kingdom', fb.sideAId) !== 'war' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onJoinFieldBattleSide(fb.id, fb.sideAId);
                                        onFastTravelTo(fb.tx, fb.ty + 2, `Pomoc: ${metaA.shortName}`);
                                        onClose();
                                      }}
                                      className={`rounded px-2 py-1 text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                                        fb.playerHelpedSide === fb.sideAId
                                          ? 'bg-emerald-500 text-slate-950'
                                          : 'bg-emerald-700 hover:bg-emerald-600 text-white'
                                      }`}
                                      title={`Bojovat po boku ${metaA.name} (jejich jednotky budou chráněny + získáš reputaci a zlato)`}
                                    >
                                      {fb.playerHelpedSide === fb.sideAId ? `✓ Pomáháš ${metaA.shortName}` : `Pomoci ${metaA.shortName}`}
                                    </button>
                                  )}
                                {isSovereignUnlocked &&
                                  onJoinFieldBattleSide &&
                                  metaB &&
                                  fb.sideBId !== 'monsters' &&
                                  getDiplomaticTreaty(politics, 'player_kingdom', fb.sideBId) !== 'war' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onJoinFieldBattleSide(fb.id, fb.sideBId as KingdomRealmId);
                                        onFastTravelTo(fb.tx, fb.ty + 2, `Pomoc: ${metaB.shortName}`);
                                        onClose();
                                      }}
                                      className={`rounded px-2 py-1 text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                                        fb.playerHelpedSide === fb.sideBId
                                          ? 'bg-emerald-500 text-slate-950'
                                          : 'bg-sky-700 hover:bg-sky-600 text-white'
                                      }`}
                                      title={`Bojovat po boku ${metaB.name} (jejich jednotky budou chráněny + získáš reputaci a zlato)`}
                                    >
                                      {fb.playerHelpedSide === fb.sideBId ? `✓ Pomáháš ${metaB.shortName}` : `Pomoci ${metaB.shortName}`}
                                    </button>
                                  )}
                                {(!isSovereignUnlocked || !onJoinFieldBattleSide) && (
                                  <button
                                    type="button"
                                    disabled={!isSovereignUnlocked}
                                    title={!isSovereignUnlocked ? 'Připojení do bitev mocností se odemkne na 40. úrovni' : undefined}
                                    onClick={() => {
                                      if (!isSovereignUnlocked) return;
                                      onFastTravelTo(fb.tx, fb.ty + 2, fb.title);
                                      onClose();
                                    }}
                                    className="rounded px-2.5 py-1 text-[11px] font-bold whitespace-nowrap shrink-0 bg-slate-800 text-slate-300 border border-slate-700 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                                  >
                                    {!isSovereignUnlocked ? 'Od 40. úr.' : 'Do bitvy'}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-700/80 bg-slate-900/75 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${
                          CATEGORY_BADGES[selectedMeta.category].cls
                        }`}
                      >
                        {CATEGORY_BADGES[selectedMeta.category].label}
                      </span>
                      <h3 className="mt-1.5 text-base font-bold" style={{ color: selectedMeta.accentColor }}>
                        {selectedMeta.name}
                      </h3>
                      <p className="text-xs text-slate-400">
                        Sídlo: <b className="text-slate-200">{selectedMeta.capitalName}</b> ({selectedMeta.capitalTx},{' '}
                        {selectedMeta.capitalTy})
                      </p>
                    </div>
                    {isSelectedMine ? (
                      <span className="rounded border border-sky-400/60 bg-sky-950/85 px-2 py-1 text-[11px] font-bold text-sky-200 whitespace-nowrap">
                        Tvá koruna
                      </span>
                    ) : (
                      <span
                        className={`rounded border px-2 py-1 text-[11px] font-bold whitespace-nowrap ${
                          TREATY_LABELS[selectedTreaty].badgeClass
                        }`}
                      >
                        {TREATY_LABELS[selectedTreaty].label}
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-slate-300">{selectedMeta.description}</p>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2">
                      <div className="text-[10px] text-slate-400">Panovník / Regent</div>
                      <div className="font-semibold text-slate-100">
                        {selectedRulerStatus.leaderTitle}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2">
                      <div className="text-[10px] text-slate-400">Velitel vojsk</div>
                      <div className="font-semibold text-slate-100">{selectedMeta.commanderName}</div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2">
                      <div className="text-[10px] text-slate-400">Reputace u frakce</div>
                      <div className="font-bold text-amber-300">
                        {selectedRep > 0 ? `+${selectedRep}` : selectedRep} / 100
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2">
                      <div className="text-[10px] text-slate-400">Diplomatický vztah</div>
                      <div className="font-bold" style={{ color: selectedRelMeta.color }}>
                        {selectedRel > 0 ? `+${selectedRel}` : selectedRel} ({selectedRelMeta.label})
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2">
                      <div className="text-[10px] text-slate-400">Známá vojenská síla</div>
                      <div className="font-bold text-sky-300">
                        {selectedTotalTroops} vojáků (síla {selectedPowerScore})
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2 tabular-nums">
                      <div className="text-[10px] text-slate-400">Stav opevnění & pokladnice</div>
                      <div className="font-bold text-emerald-300">
                        Město {Math.round(selectedRuntime.cityIntegrityPct)} % · {Math.round(selectedRuntime.treasuryGold)} zl.
                      </div>
                    </div>
                  </div>

                  {/* Live Transparent Kingdom Economy, Upkeep, Food & Paid Barracks Recruitment */}
                  {(() => {
                    const econ = computePolityEconomySnapshot(player, politics, selectedPolityId);
                    const statusColor =
                      econ.recruitStatus === 'recruiting'
                        ? 'text-emerald-300'
                        : econ.recruitStatus === 'barracks_destroyed' || econ.recruitStatus === 'starving'
                          ? 'text-rose-300'
                          : econ.recruitStatus === 'no_gold'
                            ? 'text-amber-300'
                            : 'text-slate-300';
                    return (
                      <div className="mt-2.5 rounded-lg border border-slate-800 bg-slate-950/75 p-2.5 text-[11px] tabular-nums space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-bold text-slate-200">Hospodářství a placené verbování</span>
                          <span className={`font-semibold ${statusColor}`}>{econ.recruitStatusLabel}</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[10px]">
                          <div className="rounded bg-slate-900/90 px-2 py-1">
                            <div className="text-slate-400">Obyvatelstvo</div>
                            <div className="font-bold text-cyan-200">
                              {econ.population.toLocaleString('cs-CZ')}{' '}
                              <span className={econ.populationDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                ({econ.populationDelta >= 0 ? `+${econ.populationDelta}` : econ.populationDelta})
                              </span>
                            </div>
                          </div>
                          <div className="rounded bg-slate-900/90 px-2 py-1">
                            <div className="text-slate-400">Příjem / cyklus</div>
                            <div className="font-bold text-emerald-300">+{econ.grossIncome} zl.</div>
                          </div>
                          <div className="rounded bg-slate-900/90 px-2 py-1">
                            <div className="text-slate-400">Žold armády</div>
                            <div className="font-bold text-rose-300">-{econ.armyUpkeep} zl.</div>
                          </div>
                          <div className="rounded bg-slate-900/90 px-2 py-1">
                            <div className="text-slate-400">Čistý zisk</div>
                            <div className={`font-bold ${econ.netIncome >= 0 ? 'text-sky-300' : 'text-rose-400'}`}>
                              {econ.netIncome >= 0 ? `+${econ.netIncome}` : econ.netIncome} zl.
                            </div>
                          </div>
                          <div className="rounded bg-slate-900/90 px-2 py-1">
                            <div className="text-slate-400">Jídlo / bilance</div>
                            <div className={`font-bold ${selectedRuntime.foodSupply < 25 ? 'text-rose-300' : 'text-amber-200'}`}>
                              {Math.round(selectedRuntime.foodSupply)}% ({econ.foodDelta >= 0 ? `+${econ.foodDelta}` : econ.foodDelta})
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                          <span>
                            Max populace: <b className="text-slate-200">{econ.maxPopulation.toLocaleString('cs-CZ')}</b> · Cena 1 vojáka:{' '}
                            <b className="text-amber-200">{econ.unitCost} zl.</b> · Nakoupeno:{' '}
                            <b className="text-slate-200">{selectedRuntime.totalPurchasedSoldiers ?? 0}</b>
                            {econ.tradePartnerCount > 0 && ` · Obchod: ${econ.tradePartnerCount} (+${econ.tradeBonus} zl.)`}
                          </span>
                          {econ.warExhaustionPct > 0 && (
                            <span className="font-semibold text-rose-300">
                              Válečné vyčerpání: {econ.warExhaustionPct}%
                            </span>
                          )}
                        </div>
                        {/* Diplomatic Network: Who is allied, trading, or at war with this kingdom */}
                        {(() => {
                          const net = getPolityDiplomaticNetwork(politics, selectedPolityId);
                          const actorLabel = (id: 'player_kingdom' | KingdomRealmId) =>
                            id === 'player_kingdom' ? player.ownKingdom?.name || 'Tvé království' : POLITY_META[id].shortName;
                          return (
                            <div className="border-t border-slate-800/80 pt-1.5 space-y-1 text-[10px]">
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span>
                                  <span className="text-emerald-400 font-semibold">Spojenci:</span>{' '}
                                  <span className="text-slate-200">
                                    {net.allies.length > 0 ? net.allies.map(actorLabel).join(', ') : 'žádní'}
                                  </span>
                                </span>
                                <span>
                                  <span className="text-amber-300 font-semibold">Obchod:</span>{' '}
                                  <span className="text-slate-300">
                                    {net.tradePartners.length > 0 ? net.tradePartners.map(actorLabel).join(', ') : 'žádný'}
                                  </span>
                                </span>
                                <span>
                                  <span className="text-rose-400 font-semibold">Ve válce:</span>{' '}
                                  <span className="text-rose-200">
                                    {net.enemies.length > 0 ? net.enemies.map(actorLabel).join(', ') : 'nikdo'}
                                  </span>
                                </span>
                              </div>
                              <div className="text-slate-400">
                                Výhody spojenectví: přivolání posil do bitev i na obranu tvé říše, +14 % obchodní příjem a bezpečný průchod. Spojenectví se <b className="text-rose-300">Zlem</b> snižuje reputaci u <b className="text-amber-300">Dobra</b> (a naopak); <b className="text-teal-300">Neutrální</b> království jsou bez postihu.
                              </div>
                            </div>
                          );
                        })()}
                        {selectedRuntime.conqueredBy && (
                          <div className="font-semibold text-sky-300">
                            {selectedRuntime.conqueredBy === 'player_kingdom'
                              ? 'Převzato pod tvou korunu'
                              : `Dobylo království: ${POLITY_META[selectedRuntime.conqueredBy].name}`}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Conquerable Border Territories of Selected Realm */}
                  {(() => {
                    const realmBorders = borderTerritories.filter((t) => t.homeRealmId === selectedPolityId);
                    if (realmBorders.length === 0) return null;
                    return (
                      <div className="mt-3 border-t border-slate-800 pt-2.5 space-y-1.5">
                        <div className="text-[11px] font-semibold text-slate-300">
                          Pohraniční území a pevnosti ({realmBorders.length})
                        </div>
                        {realmBorders.map((bt) => {
                          const isMine = bt.ownerId === 'player_kingdom';
                          const ownerText =
                            bt.ownerId === 'player_kingdom'
                              ? 'Tvé panství'
                              : bt.ownerId === 'monsters'
                                ? 'Nestvůry'
                                : POLITY_META[bt.ownerId].shortName;
                          const stDef = BORDER_STRUCTURE_DEFS[bt.structure];
                          return (
                            <div
                              key={bt.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/65 px-2.5 py-2 text-xs tabular-nums"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-100">{bt.name}</div>
                                <div className="text-[11px] text-slate-400">
                                  {stDef.label} · Drží:{' '}
                                  <strong className={isMine ? 'text-sky-300' : 'text-amber-200'}>
                                    {ownerText}
                                  </strong>{' '}
                                  · Posádka {bt.garrisonCount}/{bt.maxGarrison} · +{bt.dailyTaxGold} zl./den
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {onOpenBorderTerritory && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenBorderTerritory(bt.id)}
                                    className="rounded border border-sky-500/50 bg-sky-950/60 hover:bg-sky-900/70 px-2.5 py-1 text-[11px] font-semibold text-sky-200 cursor-pointer whitespace-nowrap shrink-0"
                                  >
                                    {isMine ? 'Stavět / Posádka' : bt.garrisonCount <= 0 ? 'Obsadit' : 'Detail'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    onFastTravelTo(bt.tx, bt.ty + 3, bt.name);
                                    onClose();
                                  }}
                                  className="rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[11px] text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                                >
                                  Cestovat
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      onClick={() => setTab('diplomacy')}
                      className={`flex-1 rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                        isSelectedMine
                          ? 'border-sky-500/60 bg-sky-950/75 text-sky-100 hover:bg-sky-900/80'
                          : 'border-purple-500/60 bg-purple-950/70 text-purple-100 hover:bg-purple-900/80'
                      }`}
                    >
                      {isSelectedMine ? 'Správa tvé provincie' : 'Otevřít diplomatická jednání'}
                    </button>
                    {onTakeOverKingdom &&
                      isSovereignUnlocked &&
                      !isSelectedMine &&
                      (selectedKingDead ||
                        selectedRuntime.garrison <= 12 ||
                        selectedRuntime.cityIntegrityPct <= 38) && (
                        <button
                          type="button"
                          onClick={() => onTakeOverKingdom(selectedPolityId)}
                          className="rounded-lg bg-amber-500 hover:bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Převzít království
                        </button>
                      )}
                    <button
                      onClick={() => {
                        onFastTravelTo(
                          selectedMeta.capitalTx,
                          selectedMeta.capitalTy + (isSelectedMine ? 4 : 18),
                          isSelectedMine ? selectedMeta.capitalName : `Hranice: ${selectedMeta.capitalName}`
                        );
                        onClose();
                      }}
                      className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      {isSelectedMine ? 'Do pevnosti' : 'K hlavnímu městu'}
                    </button>
                  </div>
                </div>

                {/* Live Active Expeditions List (#41) */}
                <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-amber-300">
                      Pochodující armády a hlídky ({politics.expeditions.length})
                    </h4>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      Stálé pohraniční hlídky: ~{approxPatrols.length} zón
                    </span>
                  </div>
                  {politics.expeditions.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      V tuto chvíli jsou všechny oddíly na svých hranicích a v kasárnách.
                    </p>
                  ) : (
                    <div className="flex max-h-44 flex-col gap-1.5 overflow-y-auto pr-1">
                      {politics.expeditions.map((exp) => {
                        const oMeta = POLITY_META[exp.ownerId];
                        const isMineExp = isPlayerOwnedRealm(politics, exp.ownerId);
                        return (
                          <div
                            key={exp.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs tabular-nums"
                          >
                            <div className="min-w-0">
                              <div
                                className="font-semibold truncate"
                                style={{ color: isMineExp ? '#38bdf8' : oMeta.accentColor }}
                              >
                                {isMineExp ? '[TVÉ] ' : ''}
                                {exp.label} ({exp.troops} vojáků)
                              </div>
                              <div className="text-[11px] text-slate-400">
                                Velí {exp.commanderName} · ({exp.currentTx}, {exp.currentTy}) ·{' '}
                                {exp.status === 'marching'
                                  ? 'Pochoduje'
                                  : exp.status === 'engaging'
                                    ? 'V boji!'
                                    : 'Návrat'}
                              </div>
                            </div>
                            <button
                              onClick={() => {
                                onFastTravelTo(exp.currentTx, exp.currentTy + 1, exp.label);
                                onClose();
                              }}
                              className="shrink-0 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
                              title="Přesunout se přímo k tomuto oddílu ve světě"
                            >
                              K oddílu
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB B: RELATIONS OVERVIEW (#39 & #42B) */}
          {tab === 'relations' && (
            <div className="flex flex-col gap-4">
              {/* 3 Technically Separated Systems Explanation Banner (#39) */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                  <div className="text-[11px] font-bold uppercase text-slate-400">1. Osobní karma hráče</div>
                  <div className="mt-1 text-sm font-bold" style={{ color: karmaMeta.color }}>
                    {karmaMeta.title} ({karma > 0 ? `+${karma}` : karma})
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{karmaMeta.summary}</p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                  <div className="text-[11px] font-bold uppercase text-slate-400">2. Reputace u frakcí</div>
                  <div className="mt-1 text-sm font-bold text-amber-300">Oddělená důvěra 8 mocností</div>
                  <p className="mt-1 text-xs text-slate-400">
                    Každé království, neutrální svaz i smečka Paktu Hlubiny si pamatuje tvé činy, obchod i případnou zradu samostatně.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                  <div className="text-[11px] font-bold uppercase text-slate-400">3. Mezikrálovská diplomacie</div>
                  <div className="mt-1 text-sm font-bold text-sky-300">Nezávislé smlouvy a války</div>
                  <p className="mt-1 text-xs text-slate-400">
                    Dobré říše drží spojenectví, neutrální území neútočí a zlé frakce váže Pakt Hlubiny (nevedou války mezi sebou).
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'good', 'neutral', 'evil'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setCatFilter(f)}
                    className={`rounded-lg border px-3 py-1 text-xs font-bold cursor-pointer ${
                      catFilter === f
                        ? 'border-amber-500/60 bg-amber-950/70 text-amber-200'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {f === 'all'
                      ? 'Všechny mocnosti (8)'
                      : f === 'good'
                        ? 'Spojenci Světla (3)'
                        : f === 'neutral'
                          ? 'Neutrální bezpečná území (2)'
                          : 'Pakt Hlubiny (3)'}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/60">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="border-b border-slate-800 bg-slate-950/80 text-[11px] uppercase text-slate-400">
                    <tr>
                      <th className="px-3 py-2.5">Mocnost & Vládce</th>
                      <th className="px-3 py-2.5">Kategorie</th>
                      <th className="px-3 py-2.5">Reputace hráče</th>
                      <th className="px-3 py-2.5">Diplomatický vztah</th>
                      <th className="px-3 py-2.5">Smlouva</th>
                      <th className="px-3 py-2.5">Spojenci / Války</th>
                      <th className="px-3 py-2.5">Armáda</th>
                      <th className="px-3 py-2.5 text-right">Akce</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredPolities.map((id) => {
                      const m = POLITY_META[id];
                      const rep = getKingdomRep(player, id);
                      const rel = getDiplomaticRelation(politics, 'player_kingdom', id);
                      const relMeta = getDiplomaticRelationMeta(rel);
                      const treaty = getDiplomaticTreaty(politics, 'player_kingdom', id);
                      const troops = getPolityTotalTroops(politics, id);
                      const kingDead = isKingdomKingSlain(player, id);
                      const shortAggro = hasShortTermFactionAggro(player, id);

                      const allies = ALL_POLITY_IDS.filter(
                        (o) => o !== id && getDiplomaticTreaty(politics, id, o) === 'alliance'
                      ).map((o) => POLITY_META[o].shortName);
                      const enemies = ALL_POLITY_IDS.filter(
                        (o) => o !== id && getDiplomaticTreaty(politics, id, o) === 'war'
                      ).map((o) => POLITY_META[o].shortName);

                      return (
                        <tr key={id} className="hover:bg-slate-800/35">
                          <td className="px-3 py-2.5">
                            <div className="font-bold" style={{ color: m.accentColor }}>
                              {m.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {isPlayerOwnedRealm(politics, id) ? (
                                <span className="text-sky-300 font-semibold">
                                  {getPolityRulerStatus(player, id).leaderTitle}
                                </span>
                              ) : politics.polities[id]?.conqueredBy ? (
                                <span className="text-amber-300">
                                  Součást říše: {POLITY_META[politics.polities[id].conqueredBy as KingdomRealmId].shortName}
                                </span>
                              ) : kingDead ? (
                                <span className="text-rose-400">✕ Bez krále ({m.rulerName} padl)</span>
                              ) : (
                                <>
                                  {m.rulerName}
                                  {(() => {
                                    const empRealms = getAiEmpireRealmIds(politics, id);
                                    return empRealms.length > 1 ? (
                                      <span className="ml-1.5 rounded bg-amber-950/90 border border-amber-500/50 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                        Říše ({empRealms.length} království)
                                      </span>
                                    ) : null;
                                  })()}
                                </>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${CATEGORY_BADGES[m.category].cls}`}>
                              {m.category === 'good'
                                ? 'Dobrá'
                                : m.category === 'neutral'
                                  ? 'Neutrální (Bezpečná)'
                                  : 'Zlá (Pakt Hlubiny)'}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className={`font-bold ${rep >= 20 ? 'text-emerald-300' : rep <= -25 ? 'text-rose-400' : 'text-amber-200'}`}>
                              {rep > 0 ? `+${rep}` : rep}
                            </span>
                            {shortAggro && (
                              <span className="ml-1.5 rounded bg-rose-950 px-1.5 py-0.5 text-[10px] text-rose-300">
                                Bojové agro!
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="font-bold" style={{ color: relMeta.color }}>
                              {rel > 0 ? `+${rel}` : rel} · {relMeta.label}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            {isPlayerOwnedRealm(politics, id) ? (
                              <span className="rounded border border-sky-400/60 bg-sky-950/85 px-2 py-0.5 text-[10px] font-bold text-sky-200 whitespace-nowrap">
                                Tvá koruna
                              </span>
                            ) : (
                              <span className={`rounded border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${TREATY_LABELS[treaty].badgeClass}`}>
                                {TREATY_LABELS[treaty].label}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-[11px]">
                            {isPlayerOwnedRealm(politics, id) ? (
                              <span className="text-sky-300">Provincie tvého království</span>
                            ) : (
                              <>
                                {allies.length > 0 && (
                                  <div className="text-emerald-300">Spojenci: {allies.join(', ')}</div>
                                )}
                                {enemies.length > 0 && (
                                  <div className="text-rose-400">Válka: {enemies.join(', ')}</div>
                                )}
                                {allies.length === 0 && enemies.length === 0 && (
                                  <span className="text-slate-500">Samostatná neutralita</span>
                                )}
                              </>
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-sky-300 tabular-nums">{troops} vojáků</td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              onClick={() => {
                                setSelectedPolityId(id);
                                setTab('diplomacy');
                              }}
                              className={`rounded border px-2.5 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                                isPlayerOwnedRealm(politics, id)
                                  ? 'border-sky-500/50 bg-sky-950/65 text-sky-200 hover:bg-sky-900/75'
                                  : 'border-purple-500/50 bg-purple-950/60 text-purple-200 hover:bg-purple-900/70'
                              }`}
                            >
                              {isPlayerOwnedRealm(politics, id) ? 'Spravovat' : 'Jednat'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB C: WORLD NEWS (#42C) */}
          {tab === 'news' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {NEWS_FILTERS.map((nf) => (
                    <button
                      key={nf.id}
                      onClick={() => setNewsFilter(nf.id)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                        newsFilter === nf.id
                          ? 'border-emerald-500/60 bg-emerald-950/70 text-emerald-200'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {nf.label}
                    </button>
                  ))}
                </div>
                <span className="text-xs text-slate-400">
                  Zprávy vznikají výhradně ze skutečných simulovaných událostí světa
                </span>
              </div>

              {filteredNews.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
                  V této kategorii zatím nejsou žádné hlášené události.
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {filteredNews.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/75 p-3 transition hover:border-slate-700"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                              item.category === 'siege'
                                ? 'bg-rose-950 text-rose-300 border border-rose-500/40'
                                : item.category === 'battle'
                                  ? 'bg-orange-950 text-orange-300 border border-orange-500/40'
                                  : item.category === 'diplomacy'
                                    ? 'bg-purple-950 text-purple-300 border border-purple-500/40'
                                    : item.category === 'monsters'
                                      ? 'bg-amber-950 text-amber-300 border border-amber-500/40'
                                      : 'bg-sky-950 text-sky-300 border border-sky-500/40'
                            }`}
                          >
                            {item.category === 'siege'
                              ? 'Obléhání'
                              : item.category === 'battle'
                                ? 'Bitva'
                                : item.category === 'diplomacy'
                                  ? 'Diplomacie'
                                  : item.category === 'monsters'
                                    ? 'Příšery'
                                    : 'Obnova'}
                          </span>
                          <h4 className="text-sm font-bold text-slate-100">{item.headline}</h4>
                        </div>
                        <span className="text-[11px] font-mono text-slate-400">
                          Den {item.worldDay} · {item.timeText}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{item.detail}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {item.involvedRealms.map((actorId) => {
                          if (actorId === 'player_kingdom') {
                            return (
                              <span
                                key={actorId}
                                className="rounded border border-sky-500/40 bg-sky-950/60 px-2 py-0.5 text-[10px] font-semibold text-sky-200"
                              >
                                👑 {player.ownKingdom?.owned ? player.ownKingdom.name : player.name}
                              </span>
                            );
                          }
                          const m = POLITY_META[actorId];
                          return (
                            <span
                              key={actorId}
                              className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] font-semibold"
                              style={{ color: m.accentColor }}
                            >
                              {m.shortName}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB D: DIPLOMATIC NEGOTIATIONS (#38, #40, #41 & #42D) */}
          {tab === 'diplomacy' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Left Selector: All 8 Polities */}
              <div className="lg:col-span-4 flex flex-col gap-1.5">
                <div className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Vyber mocnost k jednání (8)
                </div>
                {ALL_POLITY_IDS.map((id) => {
                  const m = POLITY_META[id];
                  const rep = getKingdomRep(player, id);
                  const treaty = getDiplomaticTreaty(politics, 'player_kingdom', id);
                  const isMine = isPlayerOwnedRealm(politics, id);
                  const isSel = id === selectedPolityId;
                  return (
                    <button
                      key={id}
                      onClick={() => setSelectedPolityId(id)}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                        isSel
                          ? 'border-amber-400/70 bg-slate-800/90 shadow-md'
                          : 'border-slate-800 bg-slate-900/65 hover:border-slate-700'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold" style={{ color: isMine ? '#38bdf8' : m.accentColor }}>
                          {m.name} {isMine ? '[TVÉ]' : ''}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {isMine
                            ? 'Dobytá provincie tvé koruny'
                            : `${
                                m.category === 'good'
                                  ? 'Spojenec Světla'
                                  : m.category === 'neutral'
                                    ? 'Neutrální území'
                                    : 'Pakt Hlubiny'
                              } · Rep ${rep > 0 ? `+${rep}` : rep}`}
                        </div>
                      </div>
                      {isMine ? (
                        <span className="rounded border border-sky-400/60 bg-sky-950/85 px-2 py-0.5 text-[10px] font-bold text-sky-200 whitespace-nowrap">
                          Tvá koruna
                        </span>
                      ) : (
                        <span className={`rounded border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${TREATY_LABELS[treaty].badgeClass}`}>
                          {TREATY_LABELS[treaty].label}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Right Panel: Selected Polity Military Breakdown + Barter + 10 Diplomatic Actions */}
              <div className="lg:col-span-8 flex flex-col gap-3">
                <div className="rounded-xl border border-slate-700/80 bg-slate-900/80 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${CATEGORY_BADGES[selectedMeta.category].cls}`}>
                        {CATEGORY_BADGES[selectedMeta.category].label}
                      </span>
                      <h3 className="mt-1 text-lg font-bold" style={{ color: selectedMeta.accentColor }}>
                        {selectedMeta.name}
                      </h3>
                      <p className="text-xs text-slate-400">
                        Vládce: <b className="text-slate-200">{selectedMeta.rulerName}</b> · Velitel:{' '}
                        <b className="text-slate-200">{selectedMeta.commanderName}</b> · Sídlo:{' '}
                        <b className="text-slate-200">{selectedMeta.capitalName}</b>
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <div className="font-bold" style={{ color: selectedRelMeta.color }}>
                        Vztah: {selectedRel > 0 ? `+${selectedRel}` : selectedRel} ({selectedRelMeta.label})
                      </div>
                      <div className="text-slate-400">
                        Reputace: <b className="text-amber-300">{selectedRep > 0 ? `+${selectedRep}` : selectedRep}</b> ·
                        Zlato hráče: <b className="text-amber-300">{player.gold} zl.</b>
                      </div>
                    </div>
                  </div>

                  {/* Faction Category Doctrine Note (#38A / #38B / #38C) */}
                  <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 text-xs text-slate-300">
                    {selectedMeta.category === 'good' && (
                      <span>
                        <b className="text-amber-300">Doktrína Spojenců Světla:</b> Dobrá království chrání obchodní cesty, vysílají hlídky proti příšerám a brání své spojence. Zrada uzavřeného spojenectví vede k těžké ztrátě reputace u všech dobrých říší.
                      </span>
                    )}
                    {selectedMeta.category === 'neutral' && (
                      <span>
                        <b className="text-teal-300">Doktrína Neutrálního území:</b> Bezpečné samostatné území, na které ostatní AI státy neútočí. Odmítá vojenské pakty a cizí války, ale nabízí spolehlivý místní směnný obchod a útočiště (pokud hráč nenaruší jejich neutralitu útokem).
                        {selectedRuntime.neutralityViolatedByPlayer && (
                          <b className="ml-1 text-rose-400">POZOR: Narušil jsi jejich neutralitu — požádej o mír nebo příměří!</b>
                        )}
                      </span>
                    )}
                    {selectedMeta.category === 'evil' && (
                      <span>
                        <b className="text-purple-300">Doktrína Paktu Hlubiny:</b> Zlé frakce váže prastarý Pakt Hlubiny — nevedou nesmyslné války mezi sebou. Při záporné karmě a dobré reputaci u dané smečky/knížectví ti mohou poslat bojovníky přímo na pomoc do bitvy!
                      </span>
                    )}
                    <div className="mt-1 text-[11px] text-emerald-300">
                      Výhoda přátelských vztahů: {selectedMeta.perkAtFriendly}
                    </div>
                  </div>

                  {/* Detailed 5-Part Kingdom Army Breakdown (#41) */}
                  <div className="mt-3">
                    <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <span>Rozdělení armády mocnosti ({selectedTotalTroops} vojáků · Tier výzbroje {selectedMeta.unitTier}/5)</span>
                      <span>Pokladnice říše: {selectedRuntime.treasuryGold} zl.</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 text-xs">
                      <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-2">
                        <div className="text-[10px] text-slate-400">Hlavní armáda</div>
                        <div className="font-bold text-sky-300">{selectedRuntime.mainArmy}</div>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-2">
                        <div className="text-[10px] text-slate-400">Městská posádka</div>
                        <div className="font-bold text-emerald-300">{selectedRuntime.garrison}</div>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-2">
                        <div className="text-[10px] text-slate-400">Pohraniční hlídky</div>
                        <div className="font-bold text-amber-300">{selectedRuntime.borderPatrols}</div>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-2">
                        <div className="text-[10px] text-slate-400">Průzkumníci</div>
                        <div className="font-bold text-purple-300">{selectedRuntime.scouts}</div>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-2">
                        <div className="text-[10px] text-slate-400">Rezervní síly</div>
                        <div className="font-bold text-slate-200">{selectedRuntime.reserves}</div>
                      </div>
                    </div>
                  </div>

                  {/* Chapter 50: Monarch / Regent / Power Vacuum Status */}
                  <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-200">
                        Vláda říše: <span className="text-amber-300">{selectedRulerStatus.leaderTitle}</span>
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {selectedRulerStatus.state === 'king_reigning'
                          ? 'Stabilní koruna'
                          : selectedRulerStatus.state === 'regent'
                            ? 'Regentská správa'
                            : 'Rozpad velení'}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">{selectedRulerStatus.effectText}</p>
                  </div>

                  {/* Chapter 49 & 51: Occupied City Status & Rebellion Risk (if conquered by player) */}
                  {selectedOccupied && (
                    <div className="mt-3 rounded-lg border border-sky-500/50 bg-sky-950/35 p-3 text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-sky-200">
                            Dobyté město pod tvou správou ({selectedOccupied.cityName})
                          </div>
                          <div className="text-[11px] text-slate-300">
                            Režim:{' '}
                            <strong className="text-amber-300">
                              {CITY_OCCUPATION_OPTIONS.find((o) => o.mode === selectedOccupied.mode)?.title ??
                                selectedOccupied.mode}
                            </strong>{' '}
                            · Výnos {selectedOccupied.dailyTaxYield} zl./den · Prosperita {selectedOccupied.prosperityPct} %
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setOccupationDialogRealmId(selectedPolityId)}
                          className="rounded-md border border-sky-400/60 bg-sky-700 hover:bg-sky-600 px-2.5 py-1.5 text-[11px] font-bold text-white cursor-pointer whitespace-nowrap"
                        >
                          Změnit režim správy
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
                        <span
                          className={
                            selectedOccupied.garrisonAssigned >= selectedOccupied.requiredGarrison
                              ? 'text-emerald-300'
                              : 'text-rose-300'
                          }
                        >
                          Posádka (Ochrana měst): {selectedOccupied.garrisonAssigned} / {selectedOccupied.requiredGarrison} vojáků
                        </span>
                        <span
                          className={
                            selectedOccupied.unrestPct >= 70
                              ? 'text-rose-300 font-bold'
                              : selectedOccupied.unrestPct >= 40
                                ? 'text-amber-300'
                                : 'text-emerald-300'
                          }
                        >
                          Neklid a riziko vzpoury: {selectedOccupied.unrestPct} %
                        </span>
                        {selectedOccupied.refugeesDisplaced > 0 && (
                          <span className="text-slate-300">
                            Uprchlíci mimo město: {selectedOccupied.refugeesDisplaced}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Chapter 43 & 49: Foreign City Strategic Buildings, Priorities & Live Siege Trigger */}
                  {selectedBuildings.length > 0 && (
                    <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/75 p-3 text-xs space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-200">
                            Strategické stavby města {selectedMeta.capitalName} (průměr {selectedInfra.avgIntegrityPct} %)
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Priorita oprav cechu: 1. Hradby a brány · 2. Kasárna · 3. Sklady · 4. Palác · 5. Kovárna
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {onTakeOverKingdom &&
                            isSovereignUnlocked &&
                            !isSelectedMine &&
                            (selectedKingDead ||
                              selectedRuntime.garrison <= 12 ||
                              selectedRuntime.cityIntegrityPct <= 38) && (
                              <button
                                type="button"
                                onClick={() => onTakeOverKingdom(selectedPolityId)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <Crown className="h-3.5 w-3.5" />
                                Převzít celé království
                              </button>
                            )}
                          {onStartForeignCitySiege && !isSelectedMine && (
                            <button
                              type="button"
                              disabled={!isSovereignUnlocked}
                              title={!isSovereignUnlocked ? 'Obléhání měst se odemkne na 40. úrovni' : undefined}
                              onClick={() => {
                                if (!isSovereignUnlocked) return;
                                onStartForeignCitySiege(selectedPolityId);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/70 bg-rose-700 hover:bg-rose-600 disabled:opacity-40 disabled:cursor-not-allowed px-3 py-1.5 text-xs font-bold text-white cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Swords className="h-3.5 w-3.5" />
                              {isSovereignUnlocked ? 'Zahájit obléhání města' : 'Obléhání od 40. úr.'}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {selectedBuildings.map((b) => {
                          const dmg = getBuildingDamageMeta(b.healthPct);
                          return (
                            <div
                              key={b.buildingId}
                              className="rounded border border-slate-800 bg-[#0b101b] p-2 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="font-semibold text-slate-200 truncate text-[11px]">
                                  {b.name}
                                </span>
                                <span
                                  className="font-mono-num text-[11px] font-bold whitespace-nowrap"
                                  style={{ color: dmg.color }}
                                >
                                  {Math.round(b.healthPct)} %{b.isRepairing ? ' · Oprava' : ''}
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                                <div
                                  className="h-full"
                                  style={{ width: `${Math.max(0, Math.min(100, b.healthPct))}%`, backgroundColor: dmg.color }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {(selectedInfra.barracksDestroyed ||
                        selectedInfra.forgeDestroyed ||
                        selectedInfra.gateBreached ||
                        selectedInfra.weaponPriceMult > 1) && (
                        <div className="text-[11px] text-amber-300">
                          Aktivní následky poškození:{' '}
                          {[
                            selectedInfra.gateBreached && 'Prolomena brána (volný vstup do ulic)',
                            selectedInfra.barracksDestroyed && 'Zničena kasárna (zastaven odvod posil)',
                            selectedInfra.forgeDestroyed
                              ? 'Zničena kovárna (slabší výzbroj, kupci +55 % ceny)'
                              : selectedInfra.weaponPriceMult > 1
                                ? 'Poškozena kovárna (kupci +30 % ceny)'
                                : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Neutral Safe Zone Local Barter (#38B) — only when independent */}
                  {!isSelectedMine && selectedMeta.barterOffer && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-500/40 bg-teal-950/35 p-2.5 text-xs">
                      <div>
                        <div className="font-bold text-teal-200">
                          Místní směnný obchod ({selectedMeta.shortName})
                        </div>
                        <div className="text-slate-300">
                          Směň <b>{selectedMeta.barterOffer.giveQty}× {selectedMeta.barterOffer.giveLabel}</b> (máš{' '}
                          {countInventoryItem(selectedMeta.barterOffer.giveItemId)}×) za{' '}
                          <b className="text-amber-300">
                            {selectedMeta.barterOffer.receiveQty}× {selectedMeta.barterOffer.receiveLabel}
                          </b>{' '}
                          (vyžaduje reputaci ≥ +{selectedMeta.barterOffer.minRep} a nenarušenou neutralitu)
                        </div>
                      </div>
                      <button
                        onClick={() => onExecuteNeutralBarter(selectedPolityId)}
                        disabled={
                          Boolean(selectedRuntime.neutralityViolatedByPlayer) ||
                          selectedRep < selectedMeta.barterOffer.minRep ||
                          countInventoryItem(selectedMeta.barterOffer.giveItemId) < selectedMeta.barterOffer.giveQty
                        }
                        className="rounded-lg border border-teal-400/60 bg-teal-700 px-3 py-1.5 font-bold text-white hover:bg-teal-600 disabled:opacity-40 cursor-pointer"
                      >
                        Směnit suroviny
                      </button>
                    </div>
                  )}

                  {isSelectedMine ? (
                    <div className="mt-4 rounded-xl border border-sky-500/50 bg-sky-950/25 p-3.5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-sky-200">
                            Správa tvého království ({selectedMeta.name}) — {selectedRulerStatus.leaderTitle}
                          </div>
                          <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                            Toto království patří pod tvou korunu (tvé země spolu nikdy neválčí). Po dobytí ti jsou poddaní 100 % věrní; loajalita klesá jen tehdy, když město neprosperuje nebo ho zanedbáš.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <span className={`rounded border px-2 py-0.5 text-[11px] font-bold ${selectedRep >= 80 ? 'border-emerald-500/60 bg-emerald-950/70 text-emerald-300' : selectedRep >= 45 ? 'border-amber-500/60 bg-amber-950/70 text-amber-200' : 'border-rose-500/60 bg-rose-950/70 text-rose-200'}`}>
                            Loajalita: {Math.max(0, Math.min(100, selectedRep))} %
                          </span>
                          {selectedOccupied && (() => {
                            const daysRuled = Math.max(0, worldClock.day - (selectedOccupied.occupiedAtDay ?? worldClock.day));
                            const immune = Boolean(selectedOccupied.rebellionImmune || daysRuled >= REBELLION_IMMUNITY_DAYS);
                            return immune ? (
                              <span className="rounded border border-emerald-400/70 bg-emerald-950/80 px-2 py-0.5 text-[11px] font-bold text-emerald-200">
                                ✓ Imunita proti stávkám ({daysRuled} dní)
                              </span>
                            ) : (
                              <span className="rounded border border-sky-500/50 bg-slate-900/90 px-2 py-0.5 text-[11px] font-semibold text-sky-200">
                                Imunita proti stávce: {daysRuled}/{REBELLION_IMMUNITY_DAYS} dní
                              </span>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Ruler / 3 Deputies (Governors) Selector with Pros, Cons & Auto-Garrison >= 15 */}
                      {selectedOccupied && (
                        <div className="rounded-lg border border-amber-500/40 bg-slate-950/80 p-3 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs font-bold text-amber-200">
                              Král nebo dosazený zástupce města (výhody, nevýhody a automatická obrana)
                            </div>
                            <span className="text-[10px] text-amber-300/90">
                              Zástupci sami udržují a dokupují posádku min. 15 vojáků!
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                            {CITY_GOVERNOR_LIST.map((gov) => {
                              const activeGov: CityGovernorId = selectedOccupied.governorId ?? 'direct_king';
                              const isSelectedGov = activeGov === gov.id;
                              return (
                                <button
                                  key={gov.id}
                                  type="button"
                                  onClick={() => onAppointCityGovernor?.(selectedPolityId, gov.id)}
                                  className={`rounded-lg border p-2.5 text-left transition cursor-pointer ${
                                    isSelectedGov
                                      ? 'border-amber-400 bg-amber-950/45 shadow-inner'
                                      : 'border-slate-700/80 bg-slate-900/70 hover:border-slate-500'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-stone-100">
                                      {gov.id === 'direct_king' ? `Král ${player.name} (Osobně)` : `${gov.name} · ${gov.roleTitle}`}
                                    </span>
                                    {isSelectedGov && (
                                      <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                                        AKTIVNÍ
                                      </span>
                                    )}
                                  </div>
                                  <div className="mt-1 text-emerald-300 leading-snug">+ {gov.prosText}</div>
                                  <div className="mt-0.5 text-rose-300/90 leading-snug">− {gov.consText}</div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Direct Garrison Soldier Allocation, Tax Policy & Population Control for Conquered City */}
                      {selectedOccupied && (() => {
                        const maxGar = 30 + (selectedOccupied.cityBuildings?.barracks ?? 0) * 8;
                        const curGar = selectedOccupied.customGarrison ?? selectedOccupied.garrisonAssigned;
                        const curTax = selectedOccupied.taxPolicy ?? 'normal';
                        const occPop = selectedOccupied.population ?? selectedRuntime.population ?? 1200;
                        const curGovDef = CITY_GOVERNOR_DEFS[selectedOccupied.governorId ?? 'direct_king'];
                        return (
                          <div className="rounded-lg border border-sky-400/35 bg-slate-950/75 p-3 space-y-2.5 text-xs tabular-nums">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-3">
                                <span className="text-cyan-200 font-bold">
                                  Obyvatelstvo: {occPop.toLocaleString('cs-CZ')}
                                </span>
                                <span className="text-emerald-300 font-bold">
                                  Posádka: {curGar} / {maxGar} vojáků (cíl min. {Math.max(selectedOccupied.requiredGarrison, curGovDef.autoMinGarrison)})
                                </span>
                                <span className={selectedOccupied.prosperityPct < 45 ? 'text-rose-300 font-bold' : 'text-amber-200 font-bold'}>
                                  Prosperita: {selectedOccupied.prosperityPct} %
                                </span>
                                <span className={selectedOccupied.unrestPct >= 60 ? 'text-rose-300 font-bold' : 'text-slate-300'}>
                                  Neklid: {selectedOccupied.unrestPct} %
                                </span>
                              </div>
                              <span className="text-[10px] text-emerald-300">
                                Daně i suroviny se vybírají automaticky · {curGovDef.autoMinGarrison >= 15 ? 'Zástupce automaticky doplňuje posádku na min. 15' : 'Přímá královská správa'}
                              </span>
                            </div>

                            {onAdjustOccupiedCityGarrison && (
                              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
                                <span className="text-[11px] text-slate-300">
                                  Přímé řízení počtu vojáků v posádce (bere z rezervy nebo verbuje za 40 zl./voják):
                                </span>
                                <div className="flex items-center gap-1">
                                  {[-5, -1, 1, 5].map((d) => (
                                    <button
                                      key={d}
                                      type="button"
                                      onClick={() => onAdjustOccupiedCityGarrison(selectedPolityId, d)}
                                      className={`rounded px-2 py-1 text-[11px] font-bold cursor-pointer ${
                                        d > 0
                                          ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                                      }`}
                                    >
                                      {d > 0 ? `+${d}` : d}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {onSetOccupiedCityTaxPolicy && (
                              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
                                <span className="text-[11px] text-slate-300">Daňová sazba provincie:</span>
                                <div className="flex items-center gap-1.5">
                                  {(
                                    [
                                      { id: 'low', label: 'Nízké (-25 % zl., +růst)' },
                                      { id: 'normal', label: 'Normální' },
                                      { id: 'high', label: 'Vysoké (+30 % zl., +neklid)' },
                                    ] as const
                                  ).map((tp) => (
                                    <button
                                      key={tp.id}
                                      type="button"
                                      onClick={() => onSetOccupiedCityTaxPolicy(selectedPolityId, tp.id)}
                                      className={`rounded px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                        curTax === tp.id
                                          ? 'bg-amber-500 text-slate-950'
                                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                                      }`}
                                    >
                                      {tp.label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setOccupationDialogRealmId(selectedPolityId)}
                          className="flex items-center justify-between rounded-lg border border-sky-500/50 bg-sky-950/60 px-3 py-2.5 text-left hover:bg-sky-900/70 cursor-pointer"
                        >
                          <div>
                            <div className="font-bold text-sky-200">1. Změnit režim správy provincie</div>
                            <div className="text-[11px] text-slate-300">Upraví daně, autonomii a potřebnou posádku</div>
                          </div>
                          <span className="font-bold text-sky-300 whitespace-nowrap ml-2">7 režimů</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onReinforceProvince?.(selectedPolityId)}
                          className="flex items-center justify-between rounded-lg border border-emerald-500/45 bg-emerald-950/40 px-3 py-2.5 text-left hover:bg-emerald-900/60 cursor-pointer"
                        >
                          <div>
                            <div className="font-bold text-emerald-200">2. Posílit posádku provincie (+6 vojáků)</div>
                            <div className="text-[11px] text-slate-300">Sníží neklid a posílí obranu tvých hranic</div>
                          </div>
                          <span className="font-bold text-amber-300 whitespace-nowrap ml-2 tabular-nums">240 zl.</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onRepairProvince?.(selectedPolityId)}
                          className="flex items-center justify-between rounded-lg border border-amber-500/45 bg-amber-950/35 px-3 py-2.5 text-left hover:bg-amber-900/55 cursor-pointer"
                        >
                          <div>
                            <div className="font-bold text-amber-200">3. Opravit budovy pevnosti (+35 %)</div>
                            <div className="text-[11px] text-slate-300">Obnoví pobořené hradby, kasárna a Hlavní tvrz</div>
                          </div>
                          <span className="font-bold text-amber-300 whitespace-nowrap ml-2 tabular-nums">350 zl.</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onFastTravelTo(selectedMeta.capitalTx, selectedMeta.capitalTy + 4, selectedMeta.capitalName);
                            onClose();
                          }}
                          className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2.5 text-left hover:bg-slate-700 cursor-pointer"
                        >
                          <div>
                            <div className="font-bold text-slate-100">4. Vyrazit přímo do pevnosti</div>
                            <div className="text-[11px] text-slate-400">Okamžitý přesun do {selectedMeta.capitalName}</div>
                          </div>
                          <Navigation className="h-4 w-4 text-sky-300 shrink-0 ml-2" />
                        </button>
                      </div>

                      {/* Upgradeable Production Buildings, Mining & City Walls (Hradby Lv. 1..5) */}
                      {onUpgradeCityBuilding && (() => {
                        const pendingVault = getTotalPendingCityResources(player);
                        const hasPending =
                          pendingVault.gold > 0 ||
                          pendingVault.stone > 0 ||
                          pendingVault.wood > 0 ||
                          pendingVault.iron > 0 ||
                          pendingVault.goldOre > 0;
                        return (
                          <div className="border-t border-sky-900/70 pt-3 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="text-xs font-bold text-amber-300">
                                  Stavby, těžba surovin a hradby města ({selectedMeta.capitalName})
                                </div>
                                <div className="text-[11px] text-slate-300">
                                  Kupuj a vylepšuj kamenolom, zlatý důl, pilu, tržiště, kasárna a kamenné hradby (Úr. 1–5).
                                </div>
                              </div>
                              {onCollectCityResources && (
                                <button
                                  type="button"
                                  disabled={!hasPending}
                                  onClick={onCollectCityResources}
                                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                                    hasPending
                                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                  }`}
                                >
                                  {hasPending
                                    ? `Vybrat zisky (+${pendingVault.gold} zl., ${pendingVault.stone} kam., ${pendingVault.wood} dř., ${pendingVault.iron} žel., ${pendingVault.goldOre} zl. rudy)`
                                    : 'Sklady měst jsou zatím prázdné'}
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                              {CITY_BUILDING_DEFS.map((bDef) => {
                                const lv = getOccupiedCityBuildingLevel(player, selectedPolityId, bDef.kind);
                                const cost = getOccupiedCityBuildingCost(bDef.kind, lv);
                                const canAfford =
                                  cost !== null &&
                                  player.gold >= cost.gold &&
                                  countInventoryItem('mat_wood') >= cost.wood &&
                                  countInventoryItem('mat_stone') >= cost.stone &&
                                  countInventoryItem('mat_iron') >= cost.iron;
                                const isWalls = bDef.kind === 'walls';
                                return (
                                  <div
                                    key={bDef.kind}
                                    className={`rounded-lg border p-2.5 flex flex-col justify-between gap-2 ${
                                      isWalls
                                        ? 'border-sky-500/55 bg-sky-950/35'
                                        : lv > 0
                                          ? 'border-emerald-600/50 bg-emerald-950/20'
                                          : 'border-slate-800 bg-slate-950/75'
                                    }`}
                                  >
                                    <div>
                                      <div className="flex items-center justify-between gap-1.5">
                                        <span className="font-bold text-slate-100 text-xs">{bDef.name}</span>
                                        <span className="rounded border border-amber-400/40 bg-amber-950/60 px-1.5 py-0.5 text-[10px] font-mono-num font-bold text-amber-200 whitespace-nowrap">
                                          Úr. {lv}/{CITY_BUILDING_MAX_LEVEL}
                                        </span>
                                      </div>
                                      <p className="mt-1 text-[11px] text-slate-400 leading-snug">{bDef.description}</p>
                                      {lv > 0 && (
                                        <div className="mt-1 text-[11px] font-semibold text-emerald-300">
                                          Aktuálně: {bDef.yieldLabel(lv)}
                                        </div>
                                      )}
                                    </div>
                                    {cost ? (
                                      <div className="space-y-1.5 pt-1.5 border-t border-slate-800/80">
                                        <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] font-mono-num text-slate-300">
                                          <span className={player.gold >= cost.gold ? 'text-amber-300' : 'text-rose-400'}>
                                            {cost.gold} zl.
                                          </span>
                                          <span className={countInventoryItem('mat_wood') >= cost.wood ? 'text-emerald-300' : 'text-rose-400'}>
                                            {countInventoryItem('mat_wood')}/{cost.wood} dřeva
                                          </span>
                                          <span className={countInventoryItem('mat_stone') >= cost.stone ? 'text-emerald-300' : 'text-rose-400'}>
                                            {countInventoryItem('mat_stone')}/{cost.stone} kam.
                                          </span>
                                          <span className={countInventoryItem('mat_iron') >= cost.iron ? 'text-emerald-300' : 'text-rose-400'}>
                                            {countInventoryItem('mat_iron')}/{cost.iron} žel.
                                          </span>
                                        </div>
                                        <button
                                          type="button"
                                          disabled={!canAfford}
                                          onClick={() => onUpgradeCityBuilding(selectedPolityId, bDef.kind)}
                                          className={`w-full rounded py-1.5 text-[11px] font-bold cursor-pointer ${
                                            canAfford
                                              ? isWalls
                                                ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                                                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                          }`}
                                        >
                                          {lv === 0 ? `Postavit (${bDef.name})` : `Vylepšit na Úr. ${cost.nextLevel}`}
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="pt-1.5 border-t border-slate-800/80 text-center text-[11px] font-bold text-amber-300">
                                        ★ Max úroveň ({CITY_BUILDING_MAX_LEVEL}/{CITY_BUILDING_MAX_LEVEL})
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}

                      {onReleaseProvinceAsAlly && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-sky-900/60 pt-2.5 text-xs">
                          <span className="text-slate-300">
                            Chceš království vrátit samostatnost? Získáš z něj věrného spojence (+65 vztah, Spojenectví).
                          </span>
                          <button
                            type="button"
                            onClick={() => onReleaseProvinceAsAlly(selectedPolityId)}
                            className="rounded-lg border border-emerald-500/50 bg-emerald-950/60 hover:bg-emerald-900/70 px-3 py-1.5 font-bold text-emerald-200 cursor-pointer whitespace-nowrap"
                          >
                            Udělit svobodu (Uvolnit jako spojence)
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      {/* All 10 Foreign Diplomatic Actions (#42D) */}
                      <div className="mt-4">
                        <div className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                          Diplomatická jednání s cizí mocností (10 možností)
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <button
                            onClick={() => onExecuteDiplomacy(selectedPolityId, 'gift_resources')}
                            className="flex items-center justify-between rounded-lg border border-amber-500/40 bg-amber-950/35 px-3 py-2 text-left text-xs hover:bg-amber-950/60 cursor-pointer"
                          >
                            <div>
                              <div className="font-bold text-amber-200">1. Darovat zlato a zásoby</div>
                              <div className="text-[11px] text-slate-400">Zlepší reputaci a diplomatické vztahy</div>
                            </div>
                            <span className="font-bold text-amber-300">250 zl.</span>
                          </button>

                          <button
                            onClick={() => onExecuteDiplomacy(selectedPolityId, 'trade_treaty')}
                            className="flex items-center justify-between rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-3 py-2 text-left text-xs hover:bg-emerald-950/55 cursor-pointer"
                          >
                            <div>
                              <div className="font-bold text-emerald-200">2. Uzavřít obchodní dohodu</div>
                              <div className="text-[11px] text-slate-400">Lepší ceny a vzájemný růst ekonomiky</div>
                            </div>
                            <span className="font-bold text-emerald-300">180 zl.</span>
                          </button>

                          <button
                            onClick={() => onExecuteDiplomacy(selectedPolityId, 'form_alliance')}
                            className="flex items-center justify-between rounded-lg border border-sky-500/40 bg-sky-950/35 px-3 py-2 text-left text-xs hover:bg-sky-950/60 cursor-pointer"
                          >
                            <div>
                              <div className="font-bold text-sky-200">3. Uzavřít spojenectví</div>
                              <div className="text-[11px] text-slate-400">Společná obrana a pomoc ve válce</div>
                            </div>
                            <span className="font-bold text-sky-300">Vztah ≥ +45</span>
                          </button>

                          <button
                            onClick={() => onExecuteDiplomacy(selectedPolityId, 'request_military_aid')}
                            className="flex items-center justify-between rounded-lg border border-indigo-500/40 bg-indigo-950/35 px-3 py-2 text-left text-xs hover:bg-indigo-950/60 cursor-pointer"
                          >
                            <div>
                              <div className="font-bold text-indigo-200">4. Požádat o vojenskou pomoc</div>
                              <div className="text-[11px] text-slate-400">Spojenec vyšle posily k obraně tvého sídla</div>
                            </div>
                            <span className="font-bold text-indigo-300">Spojenec</span>
                          </button>

                          <button
                            onClick={() => onExecuteDiplomacy(selectedPolityId, 'offer_truce')}
                            className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-left text-xs hover:bg-slate-800 cursor-pointer"
                          >
                            <div>
                              <div className="font-bold text-slate-200">5. Nabídnout příměří</div>
                              <div className="text-[11px] text-slate-400">Dočasně zastaví boje a pohraniční střety</div>
                            </div>
                            <span className="font-bold text-slate-300">300 zl.</span>
                          </button>

                          <button
                            onClick={() => onExecuteDiplomacy(selectedPolityId, 'request_peace')}
                            className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-left text-xs hover:bg-slate-800 cursor-pointer"
                          >
                            <div>
                              <div className="font-bold text-slate-200">6. Požádat o trvalý mír</div>
                              <div className="text-[11px] text-slate-400">Ukončí válku válečnými reparacemi</div>
                            </div>
                            <span className="font-bold text-amber-300">600 zl.</span>
                          </button>

                          <button
                            onClick={() => onExecuteDiplomacy(selectedPolityId, 'negotiate_territory')}
                            className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-left text-xs hover:bg-slate-800 cursor-pointer"
                          >
                            <div>
                              <div className="font-bold text-slate-200">7. Vyjednat pohraniční území</div>
                              <div className="text-[11px] text-slate-400">Uznání hranic tvého království a klid hlídek</div>
                            </div>
                            <span className="font-bold text-amber-300">400 zl.</span>
                          </button>

                          <button
                            onClick={() => onExecuteDiplomacy(selectedPolityId, 'demand_tribute')}
                            disabled={!isSovereignUnlocked}
                            title={!isSovereignUnlocked ? 'Odemkne se na 40. úrovni' : undefined}
                            className="flex items-center justify-between rounded-lg border border-orange-500/40 bg-orange-950/35 px-3 py-2 text-left text-xs hover:bg-orange-950/60 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            <div>
                              <div className="font-bold text-orange-200">8. Vyhrožovat a žádat tribut</div>
                              <div className="text-[11px] text-slate-400">
                                {isSovereignUnlocked
                                  ? 'Vynutí zlato, pokud máš převahu (zhorší vztahy)'
                                  : 'Odemkne se na 40. úrovni (Éra vládce)'}
                              </div>
                            </div>
                            <span className="font-bold text-orange-300">
                              {isSovereignUnlocked ? 'Nátlak' : 'Od 40. úr.'}
                            </span>
                          </button>

                          <button
                            onClick={() => onExecuteDiplomacy(selectedPolityId, 'break_alliance')}
                            disabled={!isSovereignUnlocked || selectedTreaty !== 'alliance'}
                            className="flex items-center justify-between rounded-lg border border-amber-600/40 bg-slate-900 px-3 py-2 text-left text-xs hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            <div>
                              <div className="font-bold text-amber-200">9. Formálně ukončit spojenectví</div>
                              <div className="text-[11px] text-slate-400">Čestné vypovězení smlouvy bez zrady</div>
                            </div>
                            <span className="font-bold text-slate-300">Formální</span>
                          </button>

                          <button
                            onClick={() => {
                              if (!isSovereignUnlocked) return;
                              setWarConfirmTargetId(selectedPolityId);
                            }}
                            disabled={!isSovereignUnlocked || selectedTreaty === 'war'}
                            title={!isSovereignUnlocked ? 'Vyhlášení války se odemkne na 40. úrovni' : undefined}
                            className="flex items-center justify-between rounded-lg border border-rose-500/60 bg-rose-950/60 px-3 py-2 text-left text-xs hover:bg-rose-900/75 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            <div>
                              <div className="font-bold text-rose-200">10. Vyhlásit válku…</div>
                              <div className="text-[11px] text-rose-300/80">
                                {isSovereignUnlocked
                                  ? 'Otevře potvrzení a odhad vojenských sil'
                                  : 'Odemkne se na 40. úrovni (Éra vládce)'}
                              </div>
                            </div>
                            <Swords className="h-4 w-4 text-rose-300" />
                          </button>
                        </div>
                      </div>

                      {/* Espionage Report, Spy Mission, Royal Ultimatums & Call Ally Into War */}
                      {(() => {
                        const rawSpy = politics.spyReports?.[selectedPolityId];
                        const spyRemainingSec =
                          rawSpy && rawSpy.expiresAtPlaySec > (player.playTimeSec ?? 0)
                            ? Math.ceil(rawSpy.expiresAtPlaySec - (player.playTimeSec ?? 0))
                            : 0;
                        const activeSpy = spyRemainingSec > 0 ? rawSpy : null;

                        return (
                          <div className="mt-4 space-y-2.5">
                            {activeSpy && (
                              <div className="rounded-lg border border-purple-400/55 bg-purple-950/40 p-3 text-xs space-y-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="flex items-center gap-1.5 font-bold text-purple-200">
                                    <Eye className="h-3.5 w-3.5 text-purple-300" />
                                    Zpráva špionážní sítě ({selectedMeta.shortName})
                                  </span>
                                  <span className="rounded bg-emerald-950/80 border border-emerald-500/50 px-2 py-0.5 text-[10px] font-bold text-emerald-300 tabular-nums">
                                    +{activeSpy.bonusDmgPct} % poškození v boji ({spyRemainingSec} s)
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-200 font-semibold">{activeSpy.summary}</div>
                                <div className="text-[11px] text-amber-200">{activeSpy.activeWarPlan}</div>
                                {activeSpy.sabotageNote && (
                                  <div className="text-[11px] text-purple-300/90">{activeSpy.sabotageNote}</div>
                                )}
                              </div>
                            )}

                            <div className="text-xs font-bold uppercase tracking-wider text-purple-300">
                              Tajné operace, špionáž a mocenská ultimáta
                            </div>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
                              {onSendSpyMission && (
                                <button
                                  type="button"
                                  onClick={() => onSendSpyMission(selectedPolityId)}
                                  className="flex items-center justify-between rounded-lg border border-purple-500/50 bg-purple-950/35 px-3 py-2 text-left hover:bg-purple-900/55 cursor-pointer"
                                >
                                  <div>
                                    <div className="font-bold text-purple-200">Vyslat špiony</div>
                                    <div className="text-[11px] text-slate-400">
                                      Odhalí plány, sabotuje jídlo a dá +15 % poškození
                                    </div>
                                  </div>
                                  <span className="font-bold text-amber-300 whitespace-nowrap ml-2">180 zl.</span>
                                </button>
                              )}

                              {onSendRoyalUltimatum && (
                                <button
                                  type="button"
                                  disabled={!isSovereignUnlocked || selectedTreaty === 'alliance'}
                                  title={
                                    !isSovereignUnlocked
                                      ? 'Odemkne se na 40. úrovni'
                                      : selectedTreaty === 'alliance'
                                        ? 'Spojenci nelze poslat ultimátum'
                                        : 'Vyžaduje vojenskou převahu ≥ 1.3×'
                                  }
                                  onClick={() => onSendRoyalUltimatum(selectedPolityId, 'tribute')}
                                  className="flex items-center justify-between rounded-lg border border-amber-500/50 bg-amber-950/35 px-3 py-2 text-left hover:bg-amber-900/55 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                >
                                  <div>
                                    <div className="font-bold text-amber-200">Ultimátum: Tribut</div>
                                    <div className="text-[11px] text-slate-400">
                                      Vynutí zlato silou (při převaze ≥ 1.3×)
                                    </div>
                                  </div>
                                  <span className="font-bold text-amber-300 whitespace-nowrap ml-2">Zlato</span>
                                </button>
                              )}

                              {onSendRoyalUltimatum && (
                                <button
                                  type="button"
                                  disabled={!isSovereignUnlocked || selectedTreaty === 'alliance'}
                                  title={
                                    !isSovereignUnlocked
                                      ? 'Odemkne se na 40. úrovni'
                                      : selectedTreaty === 'alliance'
                                        ? 'Už je tvým spojencem'
                                        : 'Vyžaduje převahu ≥ 1.95× nebo válečné vyčerpání ≥ 70 %'
                                  }
                                  onClick={() => onSendRoyalUltimatum(selectedPolityId, 'subjugate')}
                                  className="flex items-center justify-between rounded-lg border border-rose-500/55 bg-rose-950/40 px-3 py-2 text-left hover:bg-rose-900/60 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                >
                                  <div>
                                    <div className="font-bold text-rose-200">Ultimátum: Podrobení</div>
                                    <div className="text-[11px] text-slate-400">
                                      Mírová vazalská přísaha bez obléhání (převaha ≥ 1.95×)
                                    </div>
                                  </div>
                                  <Crown className="h-4 w-4 text-amber-300 shrink-0 ml-2" />
                                </button>
                              )}
                            </div>

                            {selectedTreaty === 'alliance' && activeWarIds.length > 0 && onRequestAllyJoinWar && (
                              <div className="rounded-lg border border-emerald-500/50 bg-emerald-950/35 p-3 space-y-2 text-xs">
                                <div className="font-bold text-emerald-200">
                                  Vyzvat spojence ({selectedMeta.shortName}) přímo do tvé aktivní války:
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {activeWarIds.map((enemyId) => {
                                    const alreadyAtWar =
                                      getDiplomaticTreaty(politics, selectedPolityId, enemyId) === 'war';
                                    return (
                                      <button
                                        key={enemyId}
                                        type="button"
                                        disabled={alreadyAtWar}
                                        onClick={() => onRequestAllyJoinWar(selectedPolityId, enemyId)}
                                        className={`rounded-md border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                          alreadyAtWar
                                            ? 'border-slate-700 bg-slate-900/70 text-slate-500 cursor-not-allowed'
                                            : 'border-emerald-400/60 bg-emerald-700 hover:bg-emerald-600 text-white'
                                        }`}
                                      >
                                        {alreadyAtWar
                                          ? `Už válčí proti ${POLITY_META[enemyId].shortName}`
                                          : `Zaútočit na ${POLITY_META[enemyId].shortName}!`}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Quick Test / Trigger Defensive Battle if at War & Player owns a Kingdom */}
                      {player.ownKingdom?.owned && selectedTreaty === 'war' && !activeSiege && onTriggerDefensiveTestSiege && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/40 bg-rose-950/35 p-2.5 text-xs">
                          <span className="text-rose-200">
                            Jsi ve válce s říší <b>{selectedMeta.shortName}</b>. Nepřítel chystá obléhací výpravu proti tvému království.
                          </span>
                          <button
                            onClick={() => onTriggerDefensiveTestSiege(selectedPolityId)}
                            className="rounded border border-rose-400/60 bg-rose-700 px-2.5 py-1 font-bold text-white hover:bg-rose-600 cursor-pointer"
                          >
                            Vyprovokovat okamžitý útok na tvé sídlo
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* FORMAL WAR DECLARATION CONFIRMATION OVERLAY (#40) */}
        {warPreview && warConfirmTargetId && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs">
            <div className="w-full max-w-xl rounded-xl border-2 border-rose-500/80 bg-[#120b12] p-5 text-slate-100 shadow-2xl">
              <div className="flex items-center gap-3 border-b border-rose-900/60 pb-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-rose-500/60 bg-rose-950 text-rose-300">
                  <AlertTriangle className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
                    Formální vyhlášení války
                  </div>
                  <h3 className="text-lg font-bold text-white">{warPreview.targetName}</h3>
                  <p className="text-xs text-slate-400">
                    Panovník: {warPreview.rulerName} · {warPreview.categoryLabel}
                  </p>
                </div>
              </div>

              {warPreview.requiresBreakingAlliance && (
                <div className="mt-3 rounded-lg border border-amber-500/70 bg-amber-950/70 p-3 text-xs text-amber-100">
                  <b className="text-amber-300">VAROVÁNÍ PŘED ZRADOU SPOJENECTVÍ:</b> S touto mocností máš stále platné{' '}
                  <b>Spojenectví</b>! Okamžité vyhlášení války bude považováno za podlou zradu (-65 reputace, -25 Karma a ztráta důvěry u ostatních říší). Doporučujeme nejprve zvolit <i>Formálně ukončit spojenectví</i>.
                </div>
              )}

              {/* Force Comparison */}
              <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-sky-500/40 bg-sky-950/30 p-3">
                  <div className="text-[10px] uppercase text-sky-300">Tvé vojenské síly</div>
                  <div className="mt-1 text-base font-bold text-white">{warPreview.playerSoldiers} bojovníků</div>
                  <div className="text-[11px] text-slate-300">Bojové skóre: {warPreview.playerMilitaryScore}</div>
                </div>
                <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3">
                  <div className="text-[10px] uppercase text-rose-300">Známá síla nepřítele</div>
                  <div className="mt-1 text-base font-bold text-white">{warPreview.knownEnemySoldiers} vojáků</div>
                  <div className="text-[11px] text-slate-300">Bojové skóre: {warPreview.targetMilitaryScore}</div>
                </div>
              </div>

              {/* Potential Enemy Allies */}
              <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs">
                <div className="font-bold text-slate-200">Potenciální spojenci nepřítele:</div>
                {warPreview.potentialAllies.length === 0 ? (
                  <p className="mt-1 text-slate-400">Žádná další mocnost nemá s tímto cílem obranný pakt.</p>
                ) : (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {warPreview.potentialAllies.map((al) => (
                      <span
                        key={al.id}
                        className="rounded border border-rose-500/40 bg-rose-950/60 px-2 py-0.5 text-[11px] text-rose-200"
                      >
                        {al.name} ({al.soldiers} vojáků)
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Expected Consequences */}
              <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs">
                <div className="font-bold text-rose-300">Očekávané následky vyhlášení války:</div>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                  {warPreview.expectedConsequences.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>

              <div className="mt-4 flex items-center justify-end gap-2.5">
                <button
                  onClick={() => setWarConfirmTargetId(null)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
                >
                  Zrušit
                </button>
                <button
                  onClick={() => {
                    const target = warConfirmTargetId;
                    setWarConfirmTargetId(null);
                    onExecuteDiplomacy(target, 'declare_war');
                  }}
                  className="flex items-center gap-1.5 rounded-lg border border-rose-400 bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
                >
                  <Swords className="h-4 w-4" />
                  Potvrdit vyhlášení války
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CHAPTER 49: 7 CONQUERED CITY OCCUPATION CHOICES OVERLAY */}
        {pendingOccupationRealmId && onChooseCityOccupation && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/85 p-3 sm:p-5 backdrop-blur-xs overflow-y-auto">
            <div className="w-full max-w-3xl rounded-xl border border-amber-500/70 bg-[#0e131f] p-4 sm:p-5 text-slate-100 shadow-2xl space-y-4 my-auto">
              <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <div className="text-xs text-amber-300 font-semibold">
                    Rozhodnutí dobyvatele · {POLITY_META[pendingOccupationRealmId].name}
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">
                    Zvol osud dobytého města: {POLITY_META[pendingOccupationRealmId].capitalName}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Každý ze 7 režimů mění tvou karmu, reputaci, výnos daní, potřebnou posádku v Ochraně měst i riziko budoucí vzpoury.
                  </p>
                </div>
                {activeForeignSiege?.phase !== 'conquered_pending_choice' && (
                  <button
                    type="button"
                    onClick={() => setOccupationDialogRealmId(null)}
                    className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[60vh] overflow-y-auto pr-1">
                {CITY_OCCUPATION_OPTIONS.map((opt) => {
                  const isSack = opt.mode === 'sack_city';
                  const isGood = opt.karmaDelta > 0;
                  return (
                    <button
                      key={opt.mode}
                      type="button"
                      onClick={() => {
                        const target = pendingOccupationRealmId;
                        setOccupationDialogRealmId(null);
                        onChooseCityOccupation(target, opt.mode);
                      }}
                      className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                        isSack
                          ? 'bg-rose-950/40 border-rose-500/60 hover:bg-rose-900/50'
                          : isGood
                            ? 'bg-emerald-950/30 border-emerald-600/50 hover:bg-emerald-900/40'
                            : 'bg-slate-900/85 border-slate-700 hover:border-amber-400/70'
                      }`}
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-bold text-white">{opt.title}</span>
                          <span className="text-[11px] font-mono-num text-amber-300 whitespace-nowrap">
                            {opt.dailyTaxGold > 0 ? `+${opt.dailyTaxGold} zl./den` : 'Jednorázová kořist'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-300 mt-0.5">{opt.subtitle}</div>
                        <p className="text-xs text-slate-400 mt-1.5 leading-snug">
                          {opt.immediateEffectSummary}
                        </p>
                      </div>
                      <div className="pt-1.5 border-t border-slate-800/80 text-[11px] font-mono-num text-slate-300">
                        Posádka: {opt.requiredGarrison} vojáků · Karma{' '}
                        <span className={opt.karmaDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                          {opt.karmaDelta >= 0 ? `+${opt.karmaDelta}` : opt.karmaDelta}
                        </span>{' '}
                        · Reputace{' '}
                        <span className={opt.repDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                          {opt.repDelta >= 0 ? `+${opt.repDelta}` : opt.repDelta}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
