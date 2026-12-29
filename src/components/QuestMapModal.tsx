import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  ScrollText,
  Compass,
  CheckCircle2,
  Home,
  Award,
  MapPin,
  Navigation,
  Globe,
  Maximize2,
  Lock,
  Coins,
} from 'lucide-react';
import { BIOME_META, ITEMS, LORE_ENTRIES, QUESTS, REALMS } from '../game/data';
import { GameEngine } from '../game/engine';
import { getWorldConquestProgress, isWorldUnlocked } from '../game/politicsWorld';
import { BiomeId, PlayerState } from '../game/types';
import {
  DUNGEONS,
  getOverworldThreatInfo,
  OVERWORLD_THREAT_RINGS,
  OWN_KINGDOM_TX,
  OWN_KINGDOM_TY,
  SANCTUARY_TX,
  SANCTUARY_TY,
  SETTLEMENTS,
  SVETLOHRAD_H,
  SVETLOHRAD_TX,
  SVETLOHRAD_TY,
  SVETLOHRAD_W,
  TILE_SIZE,
  WORLD_W,
} from '../game/worldGen';
import { OVERWORLD_ENCOUNTERS } from '../game/worldEncounters';
import { FullscreenAtlasOverlay } from './FullscreenAtlasOverlay';
import { PixelIcon } from './PixelIcon';

const ATLAS_UPGRADE_COST = 10000;

interface QuestMapModalProps {
  engine: GameEngine;
  player: PlayerState;
  currentBiome: BiomeId;
  initialTab?: 'quests' | 'world';
  onClose: () => void;
  onAcceptQuest: (questId: string) => void;
  onClaimQuest: (questId: string) => void;
  onFastTravelSanctuary: () => void;
  onFastTravelTo: (tx: number, ty: number, label: string) => void;
  onTravelToWorld?: (worldIndex: number) => void;
  onUnlockAtlas?: () => boolean;
}

type SelectedLocation = { kind: 'settlement' | 'dungeon' | 'encounter'; id: string };
type DirectoryFilter = 'all' | 'settlements' | 'dungeons' | 'encounters' | 'abandoned';

const KINGDOM_MIN_TX = 480;
const KINGDOM_MIN_TY = 460;
const KINGDOM_SPAN = 1040;

export const QuestMapModal: React.FC<QuestMapModalProps> = ({
  engine,
  player,
  currentBiome,
  initialTab = 'quests',
  onClose,
  onAcceptQuest,
  onClaimQuest,
  onFastTravelSanctuary,
  onFastTravelTo,
  onTravelToWorld,
  onUnlockAtlas,
}) => {
  const [tab, setTab] = useState<'quests' | 'world'>(initialTab);
  const [mapMode, setMapMode] = useState<'kingdom' | 'world' | 'local'>('kingdom');
  const [dirFilter, setDirFilter] = useState<DirectoryFilter>('all');
  const [selectedLoc, setSelectedLoc] = useState<SelectedLocation | null>(null);
  const [isFullscreenAtlas, setIsFullscreenAtlas] = useState(false);
  const worldMapRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (tab !== 'world') return;
    const canvas = worldMapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (mapMode === 'kingdom' || mapMode === 'world') {
      engine.renderFullWorldMap(ctx, canvas.width, mapMode);
      // Draw selection reticle if player clicked a settlement, dungeon, or encounter
      if (selectedLoc) {
        const minTx = mapMode === 'kingdom' ? KINGDOM_MIN_TX : 0;
        const minTy = mapMode === 'kingdom' ? KINGDOM_MIN_TY : 0;
        const span = mapMode === 'kingdom' ? KINGDOM_SPAN : WORLD_W;
        const target =
          selectedLoc.kind === 'settlement'
            ? SETTLEMENTS.find((s) => s.id === selectedLoc.id)
            : selectedLoc.kind === 'dungeon'
              ? DUNGEONS.find((d) => d.id === selectedLoc.id)
              : OVERWORLD_ENCOUNTERS.find((e) => e.id === selectedLoc.id);
        if (target) {
          const sx = ((target.tx - minTx) / span) * canvas.width;
          const sy = ((target.ty - minTy) / span) * canvas.width;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.strokeRect(sx - 8, sy - 8, 16, 16);
        }
      }
    } else {
      engine.renderLocalMinimap(ctx, canvas.width);
    }
  }, [tab, mapMode, engine, selectedLoc]);

  const handleMapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (mapMode === 'local') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const minTx = mapMode === 'kingdom' ? KINGDOM_MIN_TX : 0;
    const minTy = mapMode === 'kingdom' ? KINGDOM_MIN_TY : 0;
    const span = mapMode === 'kingdom' ? KINGDOM_SPAN : WORLD_W;
    const rx = minTx + ((e.clientX - rect.left) / rect.width) * span;
    const ry = minTy + ((e.clientY - rect.top) / rect.height) * span;
    const hitRadius = mapMode === 'kingdom' ? 42 : 75;

    let best: { kind: SelectedLocation['kind']; id: string; dist: number } | null = null;
    for (const s of SETTLEMENTS) {
      const dist = Math.hypot(s.tx - rx, s.ty - ry);
      if (dist < hitRadius && (!best || dist < best.dist)) {
        best = { kind: 'settlement', id: s.id, dist };
      }
    }
    for (const d of DUNGEONS) {
      if (d.kind === 'interior') continue;
      const dist = Math.hypot(d.tx - rx, d.ty - ry);
      if (dist < hitRadius && (!best || dist < best.dist)) {
        best = { kind: 'dungeon', id: d.id, dist };
      }
    }
    for (const enc of OVERWORLD_ENCOUNTERS) {
      const dist = Math.hypot(enc.tx - rx, enc.ty - ry);
      if (dist < hitRadius && (!best || dist < best.dist)) {
        best = { kind: 'encounter', id: enc.id, dist };
      }
    }
    setSelectedLoc(best ? { kind: best.kind, id: best.id } : null);
  };

  const pos = engine.getSaveablePosition();
  const ptx = Math.floor(pos.x / TILE_SIZE);
  const pty = Math.floor(pos.y / TILE_SIZE);
  const currentThreat = getOverworldThreatInfo(ptx, pty, player.worldIndex ?? 0);
  const clearedIds = player.clearedDungeonIds ?? [];
  const discoveredIds = player.discoveredDungeonIds ?? [];
  const discoveredSettlementIds = player.discoveredSettlementIds ?? ['sanctuary'];
  const selectedSettlement =
    selectedLoc?.kind === 'settlement' ? SETTLEMENTS.find((s) => s.id === selectedLoc.id) : null;
  const selectedDungeon =
    selectedLoc?.kind === 'dungeon' ? DUNGEONS.find((d) => d.id === selectedLoc.id) : null;
  const selectedEncounter =
    selectedLoc?.kind === 'encounter' ? OVERWORLD_ENCOUNTERS.find((e) => e.id === selectedLoc.id) : null;

  const mainQuests = QUESTS.filter((q) => q.isMain);
  const sideQuests = QUESTS.filter((q) => !q.isMain && !q.repeatable);
  const bountyQuests = QUESTS.filter((q) => !q.isMain && q.repeatable);

  const nonInteriorDungeons = DUNGEONS.filter((d) => d.kind !== 'interior');
  const mainDungeons = DUNGEONS.filter((d) => !d.kind || d.kind === 'dungeon');
  const abandonedDungeons = DUNGEONS.filter((d) => d.kind === 'abandoned' || d.kind === 'cave');
  const interiorDungeons = DUNGEONS.filter((d) => d.kind === 'interior');

  const renderQuestCard = (q: (typeof QUESTS)[number]) => {
    const st = player.quests[q.id] ?? { status: 'locked', progress: 0 };
    if (st.status === 'locked') return null;
    const rewardItem = q.rewardItemDefId ? ITEMS[q.rewardItemDefId] : null;
    const pct = Math.min(100, Math.round((st.progress / q.objective.required) * 100));

    return (
      <div
        key={q.id}
        className={`p-3.5 rounded-lg border space-y-2.5 ${
          st.status === 'ready'
            ? 'bg-[#17251d] border-emerald-500/70'
            : st.status === 'completed'
              ? 'bg-[#0c111b] border-slate-800/80 opacity-65'
              : 'bg-[#121826] border-slate-800'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {q.chapter && (
                <span className="text-[11px] font-semibold text-amber-400">
                  Kapitola {q.chapter === 1 ? 'I' : q.chapter === 2 ? 'II' : q.chapter} ·
                </span>
              )}
              <span className="text-sm font-bold text-stone-100">{q.title}</span>
              {q.repeatable && (
                <span className="text-[11px] font-medium text-purple-300">· Opakovatelná zakázka</span>
              )}
            </div>
            <p className="text-xs text-stone-400 mt-0.5 leading-relaxed">{q.description}</p>
            {q.stageLog && q.stageLog.length > 0 && st.status !== 'completed' && (
              <p className="text-[11px] text-amber-300/80 mt-1 italic">
                • {q.stageLog[st.status === 'ready' ? q.stageLog.length - 1 : 0]}
              </p>
            )}
          </div>
          <span
            className={`text-xs font-semibold whitespace-nowrap ${
              st.status === 'ready'
                ? 'text-emerald-400'
                : st.status === 'completed'
                  ? 'text-stone-500'
                  : st.status === 'active'
                    ? 'text-amber-400'
                    : 'text-sky-400'
            }`}
          >
            {st.status === 'ready'
              ? 'Splněno'
              : st.status === 'completed'
                ? 'Dokončeno'
                : st.status === 'active'
                  ? 'Aktivní'
                  : 'Dostupný'}
          </span>
        </div>

        {/* Progress */}
        {st.status !== 'completed' && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-300">{q.objective.description}</span>
              <span className="font-mono-num text-stone-200">
                {st.progress}/{q.objective.required}
              </span>
            </div>
            <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden">
              <div className="h-full bg-amber-500 transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}

        {/* Rewards & Action */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/70">
          <div className="flex items-center gap-2.5 text-xs font-mono-num text-stone-300">
            <span className="text-sky-400">+{q.rewardXp} XP</span>
            <span className="text-amber-400">+{q.rewardGold} zlata</span>
            <span className="text-emerald-400">+{q.rewardReputation} rep.</span>
            {rewardItem && (
              <span className="inline-flex items-center gap-1 text-stone-200">
                <PixelIcon iconIndex={rewardItem.iconIndex} size={20} rarity={rewardItem.rarity} />
                {rewardItem.name}
              </span>
            )}
          </div>

          {st.status === 'available' && (
            <button
              onClick={() => onAcceptQuest(q.id)}
              className="px-3.5 py-1.5 text-xs font-bold bg-sky-500 hover:bg-sky-400 text-[#0b0e14] rounded-md cursor-pointer"
            >
              Přijmout úkol
            </button>
          )}
          {st.status === 'ready' && (
            <button
              onClick={() => onClaimQuest(q.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-[#0b0e14] rounded-md cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Vyzvednout odměnu
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[92vh] bg-[#0e131e] border border-slate-700 rounded-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-slate-800 bg-[#121826]">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-base sm:text-lg font-bold text-stone-100 whitespace-nowrap">
              Kronika & Atlas Lumerie
            </h2>
            <div className="flex items-center gap-1 bg-[#0a0e17] p-1 rounded-md border border-slate-800">
              <button
                onClick={() => setTab('quests')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  tab === 'quests' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                }`}
              >
                <ScrollText className="w-3.5 h-3.5" />
                Úkoly
              </button>
              <button
                onClick={() => setTab('world')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  tab === 'world' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                Královský atlas & Dungeony
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-1 text-xs font-mono-num text-emerald-400">
              <Award className="w-4 h-4" />
              <span>Rep.: {player.reputation}</span>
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
        <div className="p-4 overflow-y-auto dark-scroll flex-1 space-y-5">
          {tab === 'quests' ? (
            <>
              <div className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-amber-400">Hlavní příběhová linie</h3>
                {mainQuests.map(renderQuestCard)}
              </div>
              <div className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-sky-400">Vedlejší úkoly a reputace</h3>
                {sideQuests.map(renderQuestCard)}
              </div>
              {bountyQuests.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-purple-300">
                      Opakovatelné zakázky (Endgame)
                    </h3>
                    <span className="text-xs font-mono-num text-stone-400">
                      Dokončeno: {player.completedBounties ?? 0}×
                    </span>
                  </div>
                  {bountyQuests.map(renderQuestCard)}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              {/* Top Status & Sanctuary Return */}
              <div className="p-3.5 rounded-lg bg-[#131b2b] border border-slate-700 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-stone-100 flex flex-wrap items-center gap-2">
                    <span>
                      {engine.activeDungeon
                        ? `Dungeon: ${engine.activeDungeon.name}${
                            engine.world.dungeonTotalFloors && engine.world.dungeonTotalFloors > 1
                              ? ` (Patro ${engine.world.dungeonFloor ?? 1}/${engine.world.dungeonTotalFloors})`
                              : ''
                          }`
                        : `${REALMS[player.worldIndex ?? 0]?.name ?? 'Svět'} · ${BIOME_META[currentBiome].name}`}
                    </span>
                    <span className="font-mono-num text-xs text-amber-400">
                      [{ptx}, {pty}]
                    </span>
                    {!engine.activeDungeon && (
                      <span className="text-xs font-mono-num" style={{ color: currentThreat.color }}>
                        · {currentThreat.ringLabel}
                        {currentThreat.ring > 0
                          ? ` (Úr. ${currentThreat.minLevel}–${currentThreat.maxLevel})`
                          : ''}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-stone-400 font-mono-num">
                    Dungeony: {clearedIds.length}/{nonInteriorDungeons.length} · Tábory & Duchové:{' '}
                    {OVERWORLD_ENCOUNTERS.length} · Kronika: {player.discoveredLoreIds?.length ?? 0}/
                    {LORE_ENTRIES.length} · Světy: {player.visitedWorlds?.length ?? 1}/{REALMS.length}
                  </div>
                </div>
                <button
                  onClick={() => {
                    onFastTravelSanctuary();
                    onClose();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0b0e14] rounded-md cursor-pointer whitespace-nowrap"
                >
                  <Home className="w-4 h-4" />
                  Návrat do Javorova ({SANCTUARY_TX}, {SANCTUARY_TY})
                </button>
              </div>

              {/* Connected Realms (Worlds 1-3) */}
              {onTravelToWorld && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-sky-400" />
                    <h3 className="font-display text-sm font-bold text-sky-300">
                      Propojené světy Přítmí (3 navazující dimenze)
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {REALMS.map((realm) => {
                      const isCurrent = (player.worldIndex ?? 0) === realm.worldIndex;
                      const unlocked = isWorldUnlocked(player, realm.worldIndex);
                      const visited = (player.visitedWorlds ?? [0]).includes(realm.worldIndex);
                      const worldProg = getWorldConquestProgress(player, realm.worldIndex);
                      const prevProg = realm.worldIndex > 0 ? getWorldConquestProgress(player, realm.worldIndex - 1) : null;
                      return (
                        <div
                          key={realm.worldIndex}
                          className={`p-3 rounded-lg border flex flex-col gap-2 ${
                            isCurrent
                              ? 'bg-[#172336] border-amber-500/80'
                              : unlocked
                                ? 'bg-[#111724] border-slate-800'
                                : 'bg-[#0b101b] border-slate-800/70 opacity-80'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-xs font-bold truncate flex items-center gap-1"
                              style={{ color: unlocked ? realm.themeColor : '#94a3b8' }}
                            >
                              {!unlocked && <Lock className="w-3 h-3 text-rose-400 shrink-0" />}
                              {realm.worldIndex + 1}. {realm.name}
                            </span>
                            <span className="text-[10px] font-mono-num text-stone-300 shrink-0">
                              {realm.recommendedLevel}
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-400 leading-snug line-clamp-2">
                            {realm.subtitle}
                          </p>
                          <div className="text-[10px] font-mono-num text-stone-400 flex items-center justify-between">
                            <span>Síla nepřátel & říší: <b className="text-amber-300">{realm.enemyScale}×</b></span>
                            <span className={worldProg.allConquered ? 'text-emerald-400 font-bold' : isCurrent ? 'text-amber-400' : unlocked ? 'text-sky-300' : 'text-rose-400'}>
                              {worldProg.allConquered
                                ? '✓ Sjednoceno'
                                : isCurrent
                                  ? `Dobytí: ${worldProg.conquered}/${worldProg.total}`
                                  : unlocked
                                    ? visited
                                      ? `Odemčeno (${worldProg.conquered}/${worldProg.total})`
                                      : 'Odemčeno'
                                    : 'Zamčeno'}
                            </span>
                          </div>
                          {!unlocked && prevProg && (
                            <div className="text-[10px] text-rose-300/90 leading-snug">
                              Dobij všechna království v {realm.worldIndex}. světě ({prevProg.conquered}/{prevProg.total}) pro odemknutí.
                            </div>
                          )}
                          <button
                            onClick={() => {
                              onTravelToWorld(realm.worldIndex);
                              onClose();
                            }}
                            disabled={isCurrent || !unlocked}
                            className={`mt-auto w-full py-1.5 text-[11px] font-bold rounded ${
                              isCurrent
                                ? 'bg-slate-800 text-stone-500 cursor-default'
                                : !unlocked
                                  ? 'bg-slate-900 text-rose-400/80 border border-rose-900/50 cursor-not-allowed'
                                  : 'bg-sky-500 hover:bg-sky-400 text-[#0b0e14] cursor-pointer'
                            }`}
                          >
                            {isCurrent
                              ? 'Nacházíš se zde'
                              : !unlocked
                                ? 'Zamčeno (dobij předchozí svět)'
                                : 'Vstoupit do světa'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Interactive Atlas + Filtered Directory */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Left: Crisp 380x380 Cartographer's Kingdom Atlas */}
                <div className="lg:col-span-6 flex flex-col items-center gap-2.5 p-3 rounded-lg bg-[#0a0e17] border border-slate-800">
                  <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1 bg-[#121826] p-0.5 rounded border border-slate-800">
                      <button
                        onClick={() => setMapMode('kingdom')}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                          mapMode === 'kingdom' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                        }`}
                      >
                        Království
                      </button>
                      <button
                        onClick={() => setMapMode('world')}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                          mapMode === 'world' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                        }`}
                      >
                        Celý svět
                      </button>
                      <button
                        onClick={() => setMapMode('local')}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                          mapMode === 'local' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                        }`}
                      >
                        Okolí
                      </button>
                    </div>
                    <span className="font-mono-num text-[11px] text-amber-400">
                      {mapMode === 'kingdom'
                        ? 'Lumerie 1040×1040'
                        : mapMode === 'world'
                          ? 'Svět 2000×2000'
                          : 'Radar ±72 polí'}
                    </span>
                  </div>

                  <canvas
                    ref={worldMapRef}
                    width={380}
                    height={380}
                    onClick={handleMapClick}
                    title={
                      mapMode !== 'local'
                        ? 'Klikni na osadu, dungeon, válečný tábor nebo opuštěnou vesnici pro detail a cestování'
                        : undefined
                    }
                    className={`w-full max-w-[380px] aspect-square rounded border border-slate-700 pixelated ${
                      mapMode !== 'local' ? 'cursor-pointer' : ''
                    }`}
                  />

                  {/* Royal Fullscreen Zoom & Pan Atlas Upgrade (10,000 gold) */}
                  {player.atlasUnlocked ? (
                    <button
                      onClick={() => setIsFullscreenAtlas(true)}
                      className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0b0e14] rounded-md cursor-pointer"
                    >
                      <Maximize2 className="w-4 h-4" />
                      Zvětšit mapu na celou obrazovku (Zoom & Posuv)
                    </button>
                  ) : (
                    <div className="w-full p-3 rounded-lg bg-[#11192a] border border-amber-500/40 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                          <Lock className="w-3.5 h-3.5" />
                          Královský velký atlas (Upgrade mapy)
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-mono-num font-bold text-amber-400 shrink-0">
                          <Coins className="w-3.5 h-3.5" />
                          {ATLAS_UPGRADE_COST.toLocaleString('cs-CZ')} zl.
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-400 leading-snug">
                        Odemkne celoobrazovkovou mapu světa s přibližováním až 20× — od 9× přechází do detailního leteckého pohledu na skutečné budovy, stromy, řeky a biomy celého světa 2000×2000.
                      </p>
                      <button
                        onClick={() => {
                          if (onUnlockAtlas?.()) {
                            setIsFullscreenAtlas(true);
                          }
                        }}
                        disabled={player.gold < ATLAS_UPGRADE_COST}
                        className={`w-full inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-bold rounded-md ${
                          player.gold >= ATLAS_UPGRADE_COST
                            ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14] cursor-pointer'
                            : 'bg-slate-800 text-stone-400 cursor-not-allowed'
                        }`}
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        {player.gold >= ATLAS_UPGRADE_COST
                          ? `Koupit velkou mapu za ${ATLAS_UPGRADE_COST.toLocaleString('cs-CZ')} zlata`
                          : `Chybí ${(ATLAS_UPGRADE_COST - player.gold).toLocaleString('cs-CZ')} zlata (máš ${player.gold.toLocaleString('cs-CZ')} zl.)`}
                      </button>
                    </div>
                  )}

                  {/* Selected location quick action card */}
                  {(selectedSettlement || selectedDungeon || selectedEncounter) && (
                    <div className="w-full p-2.5 rounded-md bg-[#121a2b] border border-amber-500/70 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-stone-100 truncate">
                          {selectedSettlement
                            ? selectedSettlement.name
                            : selectedDungeon
                              ? selectedDungeon.name
                              : selectedEncounter?.name}
                        </span>
                        <span className="text-[10px] font-mono-num text-amber-400 shrink-0">
                          {selectedSettlement
                            ? selectedSettlement.recommendedLevel
                            : selectedDungeon
                              ? selectedDungeon.recommendedLevel
                              : selectedEncounter
                                ? `Úr. ${selectedEncounter.levelBase}+ · ${selectedEncounter.kind === 'war_camp' ? 'Válečný tábor' : 'Vesnice duchů'}`
                                : ''}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-400 leading-snug">
                        {selectedSettlement
                          ? selectedSettlement.description
                          : selectedDungeon
                            ? selectedDungeon.subtitle
                            : selectedEncounter
                              ? `Velitel: ${selectedEncounter.captainName} · Posádka: ${selectedEncounter.garrison.length + 1} nepřátel · Dopis v kronice: ${selectedEncounter.loreLabel}`
                              : ''}
                      </p>
                      <button
                        onClick={() => {
                          if (selectedSettlement) {
                            onFastTravelTo(selectedSettlement.tx, selectedSettlement.ty + 4, selectedSettlement.name);
                          } else if (selectedDungeon) {
                            onFastTravelTo(selectedDungeon.tx, selectedDungeon.ty + 3, selectedDungeon.name);
                          } else if (selectedEncounter) {
                            onFastTravelTo(
                              selectedEncounter.tx,
                              selectedEncounter.ty + selectedEncounter.pad + 2,
                              selectedEncounter.name
                            );
                          }
                          onClose();
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-bold bg-amber-500 hover:bg-amber-400 text-[#0b0e14] rounded cursor-pointer"
                      >
                        <Navigation className="w-3 h-3" />
                        Cestovat sem
                      </button>
                    </div>
                  )}

                  {/* Map Symbols Legend */}
                  <div className="w-full grid grid-cols-3 gap-x-2 gap-y-1 text-[11px] text-stone-400">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-white inline-block rounded-sm" /> Hráč
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-[#fde68a] inline-block rounded-sm" /> Osady ({SETTLEMENTS.length})
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-red-500 inline-block rounded-sm border border-amber-300" /> Hlavní boss
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-[#f97316] inline-block rotate-45 scale-75" /> Válečné tábory
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-[#c084fc] inline-block rotate-45 scale-75" /> Vesnice duchů
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-emerald-400 inline-block rounded-sm" /> Vyčištěno
                    </span>
                  </div>
                </div>

                {/* Right: Filterable Directory of Settlements, Multi-Floor Dungeons, War Camps & Ghost Villages */}
                <div className="lg:col-span-6 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1 bg-[#0a0e17] p-1 rounded-md border border-slate-800">
                    {(
                      [
                        { id: 'all', label: 'Vše' },
                        { id: 'settlements', label: `Osady (${SETTLEMENTS.length})` },
                        { id: 'dungeons', label: `Dungeony (${mainDungeons.length})` },
                        { id: 'encounters', label: `Tábory & Duchové (${OVERWORLD_ENCOUNTERS.length})` },
                        { id: 'abandoned', label: `Jeskyně & Interiéry (${abandonedDungeons.length + interiorDungeons.length})` },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setDirFilter(f.id)}
                        className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                          dirFilter === f.id
                            ? 'bg-amber-500 text-[#0b0e14]'
                            : 'text-stone-300 hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-3 max-h-[470px] overflow-y-auto dark-scroll pr-1">
                    {/* Kingdoms: Světlohrad (300x200) & Player's Own Kingdom */}
                    {(dirFilter === 'all' || dirFilter === 'settlements') && (
                      <div className="space-y-1.5">
                        <h3 className="font-display text-sm font-bold text-sky-300">
                          Království & Panství (2)
                        </h3>
                        <div className="p-2.5 rounded-lg border bg-[#111b2e] border-sky-700/60 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-sm bg-sky-400 shrink-0" />
                              <span className="text-xs font-bold text-sky-200 truncate">
                                Velké království Světlohrad ({SVETLOHRAD_W}×{SVETLOHRAD_H})
                              </span>
                              <span className="text-[10px] font-mono-num text-amber-400 shrink-0">
                                Král Úr. 120
                              </span>
                            </div>
                            <div className="text-[11px] text-stone-400 truncate mt-0.5">
                              Zelený západní okraj · Dvojité hradby, 3patrové podzemí citadely{' '}
                              {player.conqueredGoodKingdom ? '· DOBYTO' : ''}
                            </div>
                            <div className="flex items-center gap-3 text-[10px] font-mono-num text-stone-500 mt-0.5">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3" /> [{SVETLOHRAD_TX}, {SVETLOHRAD_TY}]
                              </span>
                              <span>{Math.round(Math.hypot(SVETLOHRAD_TX - ptx, SVETLOHRAD_TY - pty))} m</span>
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              onFastTravelTo(476, SVETLOHRAD_TY, 'Východní brána Světlohradu');
                              onClose();
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold bg-sky-500 hover:bg-sky-400 text-[#0b0e14] rounded-md cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            <Navigation className="w-3 h-3" />
                            K bráně
                          </button>
                        </div>

                        <div className="p-2.5 rounded-lg border bg-[#141c24] border-emerald-700/60 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400 shrink-0" />
                              <span className="text-xs font-bold text-emerald-200 truncate">
                                {player.ownKingdom?.owned
                                  ? `${player.ownKingdom.name} (Tvé království)`
                                  : 'Pozemek pro vlastní království (Úr. 40+)'}
                              </span>
                            </div>
                            <div className="text-[11px] text-stone-400 truncate mt-0.5">
                              {player.ownKingdom?.owned
                                ? `Postaveno ${player.ownKingdom.buildings.length}/9 budov · Karma ${player.karma ?? 0}`
                                : 'Volná úrodná planina ke koupi za 25 000 zlata'}
                            </div>
                            <div className="flex items-center gap-3 text-[10px] font-mono-num text-stone-500 mt-0.5">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3" /> [{OWN_KINGDOM_TX}, {OWN_KINGDOM_TY}]
                              </span>
                              <span>{Math.round(Math.hypot(OWN_KINGDOM_TX - ptx, OWN_KINGDOM_TY - pty))} m</span>
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              onFastTravelTo(
                                OWN_KINGDOM_TX,
                                OWN_KINGDOM_TY + 14,
                                player.ownKingdom?.owned ? player.ownKingdom.name : 'Pozemek pro království'
                              );
                              onClose();
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold bg-emerald-500 hover:bg-emerald-400 text-[#0b0e14] rounded-md cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            <Navigation className="w-3 h-3" />
                            Na pozemek
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Settlements */}
                    {(dirFilter === 'all' || dirFilter === 'settlements') && (
                      <div className="space-y-1.5">
                        <h3 className="font-display text-sm font-bold text-amber-400">
                          Osady & Hostince ({SETTLEMENTS.length})
                        </h3>
                        {SETTLEMENTS.map((s) => {
                          const disc = discoveredSettlementIds.includes(s.id);
                          const isHome = player.homeSettlementId === s.id;
                          const dist = Math.round(Math.hypot(s.tx - ptx, s.ty - pty));
                          const isSel = selectedLoc?.kind === 'settlement' && selectedLoc.id === s.id;
                          return (
                            <div
                              key={s.id}
                              onClick={() => setSelectedLoc({ kind: 'settlement', id: s.id })}
                              className={`p-2.5 rounded-lg border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                                isSel
                                  ? 'bg-[#1a2438] border-amber-500/80'
                                  : 'bg-[#121928] border-slate-800 hover:border-slate-700'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span
                                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                                    style={{ backgroundColor: s.color }}
                                  />
                                  <span className="text-xs font-bold text-stone-100 truncate">
                                    {s.name}
                                  </span>
                                  {isHome && (
                                    <span className="text-[10px] font-semibold text-amber-300 shrink-0">
                                      · Domov
                                    </span>
                                  )}
                                  <span className="text-[10px] font-mono-num text-amber-400 shrink-0">
                                    {s.recommendedLevel}
                                  </span>
                                </div>
                                <div className="text-[11px] text-stone-400 truncate mt-0.5">
                                  {s.subtitle} · Hostinec: {s.innCost === 0 ? 'Zdarma' : `${s.innCost} zl.`}
                                </div>
                                <div className="flex items-center gap-3 text-[10px] font-mono-num text-stone-500 mt-0.5">
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="w-3 h-3" /> [{s.tx}, {s.ty}]
                                  </span>
                                  <span>{dist} m</span>
                                  <span className={disc ? 'text-emerald-400' : 'text-stone-500'}>
                                    {disc ? 'Objeveno' : 'Neobjeveno'}
                                  </span>
                                </div>
                              </div>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onFastTravelTo(s.tx, s.ty + 4, s.name);
                                  onClose();
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold bg-amber-500 hover:bg-amber-400 text-[#0b0e14] rounded-md cursor-pointer shrink-0 whitespace-nowrap"
                              >
                                <Navigation className="w-3 h-3" />
                                Do osady
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Main & Multi-Floor Themed Dungeons */}
                    {(dirFilter === 'all' || dirFilter === 'dungeons') && (
                      <div className="space-y-1.5">
                        <h3 className="font-display text-sm font-bold text-rose-300">
                          Vícepatrové & Hlavní dungeony ({mainDungeons.length})
                        </h3>
                        <div className="grid grid-cols-1 gap-2">
                          {mainDungeons.map((d) => {
                            const cleared = clearedIds.includes(d.id);
                            const discovered = discoveredIds.includes(d.id) || cleared;
                            const dist = Math.round(Math.hypot(d.tx - ptx, d.ty - pty));
                            const isSel = selectedLoc?.kind === 'dungeon' && selectedLoc.id === d.id;
                            return (
                              <div
                                key={d.id}
                                onClick={() => setSelectedLoc({ kind: 'dungeon', id: d.id })}
                                className={`p-2.5 rounded-lg border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                                  isSel
                                    ? 'bg-[#1a2438] border-sky-500/80'
                                    : 'bg-[#111724] border-slate-800 hover:border-slate-700'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span
                                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                                      style={{ backgroundColor: cleared ? '#34d399' : d.themeColor }}
                                    />
                                    <span className="text-xs font-bold text-stone-100 truncate">
                                      {d.name}
                                    </span>
                                    <span className="text-[10px] font-mono-num text-amber-400 shrink-0">
                                      {d.recommendedLevel}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-stone-400 mt-0.5 truncate">
                                    {d.subtitle}
                                  </div>
                                  <div className="flex items-center gap-3 text-[10px] font-mono-num text-stone-500 mt-1">
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="w-3 h-3" /> [{d.tx}, {d.ty}]
                                    </span>
                                    <span>{dist} m</span>
                                    <span
                                      className={
                                        cleared ? 'text-emerald-400' : discovered ? 'text-sky-400' : 'text-stone-500'
                                      }
                                    >
                                      {cleared ? 'Vyčištěno' : discovered ? 'Objeveno' : 'Neprozkoumáno'}
                                    </span>
                                  </div>
                                </div>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onFastTravelTo(d.tx, d.ty + 3, d.name);
                                    onClose();
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold bg-sky-500/90 hover:bg-sky-400 text-[#0b0e14] rounded-md cursor-pointer shrink-0 whitespace-nowrap"
                                >
                                  <Navigation className="w-3 h-3" />
                                  Cestovat
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* War Camps & Haunted Villages */}
                    {(dirFilter === 'all' || dirFilter === 'encounters') && (
                      <div className="space-y-1.5">
                        <h3 className="font-display text-sm font-bold text-orange-300">
                          Válečné tábory & Opuštěné vesnice duchů ({OVERWORLD_ENCOUNTERS.length})
                        </h3>
                        <div className="grid grid-cols-1 gap-2">
                          {OVERWORLD_ENCOUNTERS.map((enc) => {
                            const dist = Math.round(Math.hypot(enc.tx - ptx, enc.ty - pty));
                            const isSel = selectedLoc?.kind === 'encounter' && selectedLoc.id === enc.id;
                            const loreFound = player.discoveredLoreIds?.includes(enc.loreId);
                            const threat = getOverworldThreatInfo(enc.tx, enc.ty, player.worldIndex ?? 0);
                            return (
                              <div
                                key={enc.id}
                                onClick={() => setSelectedLoc({ kind: 'encounter', id: enc.id })}
                                className={`p-2.5 rounded-lg border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                                  isSel
                                    ? 'bg-[#1a2438] border-orange-500/80'
                                    : 'bg-[#111724] border-slate-800 hover:border-slate-700'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span
                                      className="w-2.5 h-2.5 rotate-45 scale-75 shrink-0"
                                      style={{
                                        backgroundColor: enc.kind === 'war_camp' ? '#f97316' : '#c084fc',
                                      }}
                                    />
                                    <span className="text-xs font-bold text-stone-100 truncate">
                                      {enc.name}
                                    </span>
                                    <span className="text-[10px] font-mono-num text-amber-400 shrink-0">
                                      Úr. {enc.levelBase}+ · {threat.ringLabel}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-stone-400 mt-0.5 truncate">
                                    {enc.kind === 'war_camp' ? 'Válečný tábor' : 'Opuštěná vesnice'} · Velitel:{' '}
                                    {enc.captainName} ({enc.garrison.length + 1} nepřátel)
                                  </div>
                                  <div className="flex items-center gap-3 text-[10px] font-mono-num text-stone-500 mt-1">
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="w-3 h-3" /> [{enc.tx}, {enc.ty}]
                                    </span>
                                    <span>{dist} m</span>
                                    <span className={loreFound ? 'text-emerald-400' : 'text-amber-300/80'}>
                                      {loreFound ? 'Dopis nalezen' : 'Příběhový dopis na zemi'}
                                    </span>
                                  </div>
                                </div>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onFastTravelTo(enc.tx, enc.ty + enc.pad + 2, enc.name);
                                    onClose();
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold bg-orange-500/90 hover:bg-orange-400 text-[#0b0e14] rounded-md cursor-pointer shrink-0 whitespace-nowrap"
                                >
                                  <Navigation className="w-3 h-3" />
                                  K táboru
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Abandoned Caves & Town Interiors */}
                    {(dirFilter === 'all' || dirFilter === 'abandoned') &&
                      (
                        [
                          {
                            title: 'Opuštěné budovy & Jeskyně (Mini-bossové)',
                            accent: 'text-amber-300',
                            items: abandonedDungeons,
                          },
                          {
                            title: 'Interiéry Javorova & Vesperhradu',
                            accent: 'text-emerald-300',
                            items: interiorDungeons,
                          },
                        ] as const
                      ).map((group) =>
                        group.items.length > 0 ? (
                          <div key={group.title} className="space-y-1.5">
                            <h3 className={`font-display text-sm font-bold ${group.accent}`}>
                              {group.title} ({group.items.length})
                            </h3>
                            <div className="grid grid-cols-1 gap-2">
                              {group.items.map((d) => {
                                const cleared = clearedIds.includes(d.id);
                                const discovered = discoveredIds.includes(d.id) || cleared;
                                const dist = Math.round(Math.hypot(d.tx - ptx, d.ty - pty));
                                const isSel = selectedLoc?.kind === 'dungeon' && selectedLoc.id === d.id;
                                return (
                                  <div
                                    key={d.id}
                                    onClick={() => setSelectedLoc({ kind: 'dungeon', id: d.id })}
                                    className={`p-2.5 rounded-lg border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                                      isSel
                                        ? 'bg-[#1a2438] border-sky-500/80'
                                        : 'bg-[#111724] border-slate-800 hover:border-slate-700'
                                    }`}
                                  >
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <span
                                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                                          style={{ backgroundColor: cleared ? '#34d399' : d.themeColor }}
                                        />
                                        <span className="text-xs font-bold text-stone-100 truncate">
                                          {d.name}
                                        </span>
                                        <span className="text-[10px] font-mono-num text-amber-400 shrink-0">
                                          {d.recommendedLevel}
                                        </span>
                                      </div>
                                      <div className="text-[11px] text-stone-400 mt-0.5 truncate">
                                        {d.subtitle}
                                      </div>
                                      <div className="flex items-center gap-3 text-[10px] font-mono-num text-stone-500 mt-1">
                                        <span className="inline-flex items-center gap-1">
                                          <MapPin className="w-3 h-3" /> [{d.tx}, {d.ty}]
                                        </span>
                                        <span>{dist} m</span>
                                        <span
                                          className={
                                            cleared ? 'text-emerald-400' : discovered ? 'text-sky-400' : 'text-stone-500'
                                          }
                                        >
                                          {cleared
                                            ? 'Vyčištěno'
                                            : discovered
                                              ? 'Objeveno'
                                              : d.kind === 'interior'
                                                ? 'Otevřeno'
                                                : 'Vzdálená lokace'}
                                        </span>
                                      </div>
                                    </div>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onFastTravelTo(d.tx, d.ty + 3, d.name);
                                        onClose();
                                      }}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold bg-sky-500/90 hover:bg-sky-400 text-[#0b0e14] rounded-md cursor-pointer shrink-0 whitespace-nowrap"
                                    >
                                      <Navigation className="w-3 h-3" />
                                      Cestovat
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ) : null
                      )}
                  </div>
                </div>
              </div>

              {/* Concentric Distance-Based Threat Rings Progression Legend */}
              <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
                <div className="flex items-center justify-between text-[11px] text-stone-400">
                  <span className="font-semibold text-stone-200">
                    Zóny nebezpečí (čím dále od bezpečné osady, tím silnější nepřátelé a vzácnější kořist)
                  </span>
                  <span className="font-mono-num text-amber-400">
                    Vzdálenost od bezpečí: {currentThreat.distFromSafe} m
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {OVERWORLD_THREAT_RINGS.map((ring) => {
                    const realmBonus = (player.worldIndex ?? 0) * 10;
                    const isHere = !engine.activeDungeon && currentThreat.ring === ring.ring;
                    return (
                      <div
                        key={ring.ring}
                        className={`p-2 rounded border text-center ${
                          isHere ? 'bg-[#182236] border-amber-500/80' : 'bg-[#0f1522] border-slate-800'
                        }`}
                      >
                        <div className="text-[11px] font-bold truncate" style={{ color: ring.color }}>
                          {ring.ringLabel} · {ring.regionName}
                        </div>
                        <div className="text-[10px] font-mono-num text-stone-300">
                          Úr. {ring.minLevel + realmBonus}–{ring.maxLevel + realmBonus}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {isFullscreenAtlas && player.atlasUnlocked && (
        <FullscreenAtlasOverlay
          engine={engine}
          player={player}
          initialSelected={selectedLoc}
          onClose={() => setIsFullscreenAtlas(false)}
          onFastTravelTo={(tx, ty, label) => {
            setIsFullscreenAtlas(false);
            onFastTravelTo(tx, ty, label);
            onClose();
          }}
        />
      )}
    </div>
  );
};


