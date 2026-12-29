import React, { useEffect, useRef, useState } from 'react';
import {
  Backpack,
  BookOpen,
  Coins,
  Crown,
  Globe,
  Hammer,
  Hand,
  HelpCircle,
  Moon,
  ScrollText,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Swords,
  List,
  Radio,
  Navigation,
  MapPin,
  MessageSquare,
  Send,
} from 'lucide-react';
import { btCoop } from '../game/bluetoothMultiplayer';
import {
  ACTOR_CONDITIONS,
  BIOME_META,
  getWorldClock,
  HERO_CLASSES,
  ITEMS,
  QUESTS,
  REALMS,
  xpForLevel,
} from '../game/data';
import { GameEngine, NearbyInteractable } from '../game/engine';
import { ArmySquadCommand, BiomeId, EnemyEntity, GameSettings, PlayerState } from '../game/types';
import { getOwnKingdomPlot } from '../game/data';
import {
  getActivePlayerHoldingThreats,
  getDiplomaticTreaty,
  getForeignStrongholdDestructionProgress,
  getPolityRulerStatus,
  getWorldSeason,
  isPlayerOwnedRealm,
  POLITY_META,
} from '../game/politicsWorld';
import { ensureSovereignArmy, getTotalOwnedSoldiers } from '../game/sovereignArmy';
import { getOverworldThreatInfo, TILE_SIZE } from '../game/worldGen';
import { HeroPortrait, PixelIcon } from './PixelIcon';

interface GameHUDProps {
  engine: GameEngine;
  player: PlayerState;
  currentBiome: BiomeId;
  activeBoss: EnemyEntity | null;
  nearbyInteractable: NearbyInteractable | null;
  settings: GameSettings;
  onJoystickMove: (dx: number, dy: number) => void;
  onAttackStart: () => void;
  onAttackEnd: () => void;
  onSkill1: () => void;
  onSkill2: () => void;
  onInteract: () => void;
  onQuickPotion: () => void;
  onQuickSquadCommand?: (command: ArmySquadCommand) => void;
  onCallAllies?: () => void;
  onDeployFieldGarrison?: () => void;
  onTeleportToPeer?: (peerId: string) => void;
  onTeleportToPeerKingdom?: (peerId: string) => void;
  onTogglePeerDiplomacy?: (peerId: string) => void;
  onSendCoopPing?: () => void;
  onSendCoopChat?: (text: string) => void;
  onOpenCoop?: () => void;
  onOpenModal: (
    modal:
      | 'inventory'
      | 'skills'
      | 'crafting'
      | 'quests'
      | 'knights'
      | 'kingdom'
      | 'kingdom_army'
      | 'politics'
      | 'world'
      | 'codex'
      | 'tutorial'
      | 'settings'
  ) => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  engine,
  player,
  currentBiome,
  activeBoss,
  nearbyInteractable,
  settings,
  onJoystickMove,
  onAttackStart,
  onAttackEnd,
  onSkill1,
  onSkill2,
  onInteract,
  onQuickPotion,
  onQuickSquadCommand,
  onCallAllies,
  onDeployFieldGarrison,
  onTeleportToPeer,
  onTeleportToPeerKingdom,
  onTogglePeerDiplomacy,
  onSendCoopPing,
  onSendCoopChat,
  onOpenCoop,
  onOpenModal,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [coopChatOpen, setCoopChatOpen] = useState(false);
  const [coopChatDraft, setCoopChatDraft] = useState('');
  const [, setCoopTick] = useState(0);

  const lastMinimapRedrawRef = useRef<number>(0);

  useEffect(() => {
    const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 1024;
    setIsTouchDevice(hasTouch);
  }, []);

  useEffect(() => {
    return btCoop.subscribe((ev) => {
      if (
        ev.type === 'peer_connected' ||
        ev.type === 'peer_disconnected' ||
        ev.type === 'chat' ||
        ev.type === 'status' ||
        ev.type === 'diplomacy'
      ) {
        setCoopTick((n) => n + 1);
      }
    });
  }, []);

  // Render live zoomed radar minimap (throttled to ~5 Hz with cached overworld terrain in engine)
  useEffect(() => {
    const now = performance.now();
    if (now - lastMinimapRedrawRef.current < 180) return;
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    lastMinimapRedrawRef.current = now;
    engine.renderLocalMinimap(ctx, canvas.width);
  });

  const stats = engine.getStats();
  const clsDef = HERO_CLASSES[player.activeClass];
  const clsProg = player.classes[player.activeClass];
  const hpPct = Math.max(0, Math.min(100, (player.hp / Math.max(1, stats.maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (player.mana / Math.max(1, stats.maxMana)) * 100));
  const xpPct = Math.max(0, Math.min(100, (player.xp / Math.max(1, xpForLevel(player.level))) * 100));

  const potionCount = player.inventory
    .filter((i) => ITEMS[i.defId]?.healHp)
    .reduce((acc, i) => acc + i.quantity, 0);

  const activeMainQuest = QUESTS.find((q) => {
    const st = player.quests[q.id];
    return q.isMain && st && (st.status === 'active' || st.status === 'ready');
  });

  const readyQuestCount = QUESTS.filter((q) => player.quests[q.id]?.status === 'ready').length;
  const totalUnspentPoints =
    clsProg.skillPoints + (player.statPoints ?? 0) + (player.universalSkillPoints ?? 0);
  const activeKnightsCount = (player.hiredKnights ?? []).filter((k) => k.active).length;
  const worldClock = getWorldClock(player.playTimeSec);
  const ClockIcon =
    worldClock.phase === 'night'
      ? Moon
      : worldClock.phase === 'morning'
        ? Sunrise
        : worldClock.phase === 'dusk'
          ? Sunset
          : Sun;

  const showTouchControls =
    settings.touchControls === 'always' || (settings.touchControls === 'auto' && isTouchDevice);

  // Virtual Joystick pointer handlers
  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setJoyKnob({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  const updateJoy = (clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    onJoystickMove(dx / maxR, dy / maxR);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-3.5">
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Hero Status Panel + Active Condition Badges */}
        <div className="flex flex-col gap-1 max-w-[270px] sm:max-w-[300px]">
          <div className="pointer-events-auto bg-[#0c101a]/88 border border-slate-700/80 rounded-lg p-2 sm:p-2.5 flex items-center gap-2.5">
            <button
              onClick={() => onOpenModal('skills')}
              className="relative shrink-0 cursor-pointer"
              title="Statistiky a strom schopností"
            >
              <HeroPortrait heroClass={player.activeClass} size={44} />
              <span className="absolute -bottom-1 -right-1 px-1 text-[10px] font-mono-num font-bold bg-amber-500 text-[#0b0e14] rounded">
                {player.level}
              </span>
            </button>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-stone-100 truncate">
                  {clsDef.name} · Spec. {clsProg.specLevel}
                </span>
                <span className="inline-flex items-center gap-1 font-mono-num font-bold text-amber-400 shrink-0">
                  <Coins className="w-3 h-3" />
                  {player.gold}
                </span>
              </div>

              {/* HP bar */}
              <div className="relative h-3.5 bg-slate-900 rounded overflow-hidden border border-slate-800">
                <div className="h-full bg-rose-600 transition-all duration-100" style={{ width: `${hpPct}%` }} />
                <div className="absolute inset-0 flex items-center justify-center text-[10px] font-mono-num font-bold text-white drop-shadow">
                  HP {Math.round(player.hp)}/{stats.maxHp}
                </div>
              </div>

              {/* Mana bar */}
              <div className="relative h-3 bg-slate-900 rounded overflow-hidden border border-slate-800">
                <div className="h-full bg-sky-600 transition-all duration-100" style={{ width: `${mpPct}%` }} />
                <div className="absolute inset-0 flex items-center justify-center text-[9px] font-mono-num font-bold text-white drop-shadow">
                  MP {Math.round(player.mana)}/{stats.maxMana}
                </div>
              </div>

              {/* XP thin bar + Biome / Threat Ring / Dungeon */}
              <div className="flex items-center gap-2">
                <div className="flex-1 h-1.5 bg-slate-900 rounded-full overflow-hidden">
                  <div className="h-full bg-amber-400" style={{ width: `${xpPct}%` }} />
                </div>
                {(() => {
                  if (engine.activeDungeon) {
                    return (
                      <span className="text-[10px] text-stone-300 truncate max-w-[185px]">
                        {engine.world.dungeonFloorName
                          ? engine.world.dungeonFloorName
                          : engine.activeDungeon.name}
                      </span>
                    );
                  }
                  if (engine.currentSettlement) {
                    return (
                      <span className="text-[10px] text-amber-300 truncate max-w-[185px]">
                        {engine.currentSettlement.name} · Bezpečno
                      </span>
                    );
                  }
                  const ptx = Math.floor(player.x / TILE_SIZE);
                  const pty = Math.floor(player.y / TILE_SIZE);
                  const threat = getOverworldThreatInfo(ptx, pty, player.worldIndex ?? 0);
                  const prefix =
                    (player.worldIndex ?? 0) > 0
                      ? `${REALMS[player.worldIndex ?? 0]?.name} · `
                      : `${BIOME_META[currentBiome].name} · `;
                  return (
                    <span
                      className="text-[10px] truncate max-w-[195px] font-medium"
                      style={{ color: threat.ring > 0 ? threat.color : '#d6d3d1' }}
                      title={`${threat.regionName} (${threat.ringLabel}, Úr. ${threat.minLevel}–${threat.maxLevel})`}
                    >
                      {prefix}
                      {threat.ring > 0
                        ? `${threat.ringLabel} (${threat.minLevel}–${threat.maxLevel})`
                        : 'Bezpečno'}
                    </span>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* Mobile World Clock & Day/Night Phase Pill */}
          <div className="sm:hidden inline-flex items-center gap-1.5 self-start px-2 py-0.5 rounded-md bg-[#0c101a]/88 border border-slate-700/80 text-[10px] font-mono-num text-stone-200">
            <ClockIcon
              className={`w-3 h-3 ${
                worldClock.isNight ? 'text-indigo-300' : worldClock.phase === 'dusk' ? 'text-orange-300' : 'text-amber-300'
              }`}
            />
            <span>
              Den {worldClock.day} · {worldClock.timeText} · {worldClock.phaseLabel}
            </span>
            {(() => {
              const s = getWorldSeason(worldClock.day);
              return (
                <span
                  className="font-bold border-l border-slate-700/80 pl-1.5"
                  style={{ color: s.color }}
                  title={`${s.label}: ${s.effectText}`}
                >
                  {s.shortLabel}
                </span>
              );
            })()}
          </div>

          {/* Active Kingdom Karma Badge */}
          {player.ownKingdom?.owned && (
            <button
              onClick={() => onOpenModal('kingdom')}
              className="pointer-events-auto self-start inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border bg-[#0c101a]/90 text-[10px] font-mono-num font-bold cursor-pointer"
              style={{
                borderColor:
                  (player.karma ?? 0) <= -100
                    ? '#d946ef'
                    : (player.karma ?? 0) < -15
                      ? '#f43f5e'
                      : '#f59e0b',
                color:
                  (player.karma ?? 0) <= -100
                    ? '#f0abfc'
                    : (player.karma ?? 0) < -15
                      ? '#fda4af'
                      : '#fcd34d',
              }}
              title="Otevřít Království, Karmu & Temnou armádu (G)"
            >
              <Crown className="w-3 h-3" />
              <span>
                {player.ownKingdom.name} · Karma {(player.karma ?? 0) > 0 ? `+${player.karma}` : player.karma ?? 0}
              </span>
              {(player.evilArmy?.filter((u) => u.active).length ?? 0) > 0 && (
                <span className="text-fuchsia-300">
                  · Legie {player.evilArmy!.filter((u) => u.active).length}
                </span>
              )}
            </button>
          )}

          {/* Chapter 46: Adventurer Era Chip (< Lv 40) OR Personal Guard & Sovereign Army Quick Bar (Lv 40+) */}
          {player.level < 40 ? (
            <button
              type="button"
              onClick={() => onOpenModal('tutorial')}
              className="pointer-events-auto self-start inline-flex items-center gap-1.5 rounded-md border border-sky-500/45 bg-[#0c101a]/90 hover:bg-[#131b2c] px-2 py-1 text-[10px] text-sky-200 cursor-pointer"
              title="Do 40. úrovně jsi dobrodruh — na 40. úrovni se odemkne vlastní panství, armáda, hlídky a bitvy 10 mocností!"
            >
              <Shield className="w-3 h-3 text-sky-300 shrink-0" />
              <span className="font-semibold">Dobrodruh</span>
              <span className="text-slate-500">·</span>
              <span className="font-mono-num text-amber-300 font-bold">
                Éra vládce od 40. úr. ({player.level}/40)
              </span>
            </button>
          ) : (
            (() => {
              const sov = ensureSovereignArmy(player);
              const personalCount = sov.postAllocations.personal_army ?? 0;
              const totalOwned = getTotalOwnedSoldiers(sov);
              return (
                <div className="pointer-events-auto self-start flex flex-wrap items-center gap-1 rounded-md border border-slate-700/80 bg-[#0c101a]/90 px-1.5 py-1 text-[10px]">
                  <button
                    type="button"
                    onClick={() => onOpenModal('kingdom_army')}
                    className="font-mono-num font-bold text-emerald-300 hover:text-emerald-200 px-1 cursor-pointer whitespace-nowrap"
                    title="Otevřít verbování a velení osobní stráže a 4 oddílů armády"
                  >
                    {personalCount > 0
                      ? `Osobní stráž ${personalCount}${totalOwned > personalCount ? `/${totalOwned}` : ''} ·`
                      : `Vojsko ${totalOwned} · Naverbovat`}
                  </button>
                  {personalCount > 0 &&
                    (
                      [
                        { id: 'follow_me', label: 'K mně' },
                        { id: 'hold_position', label: 'Držet' },
                        { id: 'attack_target', label: 'Útok' },
                        { id: 'retreat', label: 'Ústup' },
                      ] as { id: ArmySquadCommand; label: string }[]
                    ).map((c) => {
                      const isActive =
                        (sov.squadCommands.heavy ?? sov.squadCommands.warriors) === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => onQuickSquadCommand?.(c.id)}
                          className={`px-1.5 py-0.5 rounded font-semibold cursor-pointer whitespace-nowrap ${
                            isActive
                              ? 'bg-amber-500 text-[#0b0e14]'
                              : 'bg-slate-800/90 text-stone-200 hover:bg-slate-700'
                          }`}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  {!engine.activeDungeon &&
                    totalOwned >= 2 &&
                    onDeployFieldGarrison && (
                      <button
                        type="button"
                        onClick={onDeployFieldGarrison}
                        title="Zanechá zde trvalý strážní oddíl (4 vojáky) s táborem a praporcem, kteří budou místo bránit"
                        className="px-1.5 py-0.5 rounded font-semibold bg-sky-700/90 hover:bg-sky-600 text-white cursor-pointer whitespace-nowrap"
                      >
                        🛡 Hlídka zde
                      </button>
                    )}
                </div>
              );
            })()
          )}

          {/* Active Actor Conditions (Andor's Trail buffs & debuffs) */}
          {(player.activeConditions?.length ?? 0) > 0 && (
            <div className="pointer-events-auto flex flex-wrap gap-1">
              {player.activeConditions!.map((c) => {
                const def = ACTOR_CONDITIONS[c.id];
                if (!def) return null;
                return (
                  <button
                    key={c.id}
                    onClick={() => onOpenModal('skills')}
                    title={`${def.name}: ${def.description}`}
                    className="px-1.5 py-0.5 rounded text-[10px] font-mono-num font-bold border bg-[#0c101a]/92 cursor-pointer"
                    style={{
                      borderColor: def.color,
                      color: def.color,
                    }}
                  >
                    {def.shortLabel}
                    {c.stacks > 1 ? `×${c.stacks}` : ''} {Math.ceil(c.remainingSec)}s
                  </button>
                );
              })}
            </div>
          )}

          {/* Live Fast WebSocket / P2P / LAN Online Co-op & PvP Partner Panel */}
          {(() => {
            const realPeers = btCoop.peers.filter((p) => !p.isSimulated);
            const inRoom = (btCoop.wsConnected || btCoop.relayConnected) && Boolean(btCoop.relayRoomCode);
            if (realPeers.length === 0 && !inRoom) return null;
            return (
              <div className="pointer-events-auto rounded-lg border border-emerald-500/55 bg-[#0a1420]/92 p-2 space-y-1.5 shadow-lg">
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <button
                    type="button"
                    onClick={() => onOpenCoop?.()}
                    className="inline-flex items-center gap-1 font-bold text-emerald-300 hover:text-emerald-200 cursor-pointer"
                  >
                    <Radio className="w-3 h-3" />
                    {inRoom
                      ? `Místnost ${btCoop.relayRoomCode} (${realPeers.length + 1})`
                      : `Co-op P2P (${realPeers.length + 1})`}
                    {btCoop.wsConnected && (
                      <span className="font-mono-num text-[9px] text-cyan-300 font-normal">
                        · WS{btCoop.wsLatencyMs !== undefined ? ` ${btCoop.wsLatencyMs}ms` : ''}
                      </span>
                    )}
                    {inRoom && btCoop.isRoomHost && (
                      <span className="px-1 py-0.2 rounded bg-amber-500/20 border border-amber-500/45 text-[8px] text-amber-300">
                        HOST
                      </span>
                    )}
                  </button>
                  <div className="flex items-center gap-1">
                    {onSendCoopPing && realPeers.length > 0 && (
                      <button
                        type="button"
                        onClick={onSendCoopPing}
                        title="Poslat kamarádovi signál (Ping) na mapě"
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-cyan-950/90 hover:bg-cyan-900 border border-cyan-500/45 text-cyan-200 font-semibold cursor-pointer"
                      >
                        <MapPin className="w-2.5 h-2.5" />
                        Ping
                      </button>
                    )}
                    {onSendCoopChat && realPeers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setCoopChatOpen((v) => !v)}
                        title="Otevřít živý Co-op chat"
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border font-semibold cursor-pointer ${
                          coopChatOpen
                            ? 'bg-emerald-500 border-emerald-400 text-[#071019]'
                            : 'bg-slate-800/90 hover:bg-slate-700 border-slate-700 text-stone-200'
                        }`}
                      >
                        <MessageSquare className="w-2.5 h-2.5" />
                        Chat
                      </button>
                    )}
                  </div>
                </div>

                {realPeers.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => onOpenCoop?.()}
                    className="w-full text-left text-[10px] text-stone-400 hover:text-stone-200 cursor-pointer"
                  >
                    Čekám na kamaráda… (klikni pro sdílení kódu {btCoop.relayRoomCode})
                  </button>
                ) : (
                  <div className="space-y-1">
                    {realPeers.slice(0, 3).map((peer) => {
                      const pHpPct = Math.max(0, Math.min(100, (peer.hp / Math.max(1, peer.maxHp)) * 100));
                      const distTiles = Math.round(
                        Math.hypot(peer.x - player.x, peer.y - player.y) / TILE_SIZE
                      );
                      const isWar = btCoop.isAtWarWithPeer(peer.peerId);
                      const peerKd = peer.kingdom ?? btCoop.remoteKingdoms.get(peer.peerId);
                      const badge =
                        peer.transport === 'ws'
                          ? peer.latencyMs !== undefined
                            ? `WS ${peer.latencyMs}ms`
                            : 'WS'
                          : peer.transport === 'relay'
                            ? 'ONLINE'
                            : peer.transport === 'p2p'
                              ? peer.latencyMs !== undefined
                                ? `P2P ${peer.latencyMs}ms`
                                : 'P2P'
                              : peer.transport === 'bt'
                                ? 'BT'
                                : 'LAN';
                      return (
                        <div
                          key={peer.peerId}
                          className={`rounded px-1.5 py-1 space-y-1 border ${
                            isWar
                              ? 'bg-[#210d14] border-rose-500/55'
                              : 'bg-[#0f1a2d] border-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center justify-between gap-1 text-[10px]">
                                <span className="font-bold text-stone-100 truncate">
                                  {peer.name}{' '}
                                  <span className="text-stone-400 font-normal">Úr.{peer.level}</span>
                                </span>
                                <span
                                  className={`font-mono-num text-[9px] shrink-0 ${
                                    isWar ? 'text-rose-300 font-bold' : 'text-emerald-300'
                                  }`}
                                >
                                  {isWar ? 'VÁLKA' : badge} · {distTiles}m
                                </span>
                              </div>
                              <div className="h-1.5 bg-slate-950 rounded overflow-hidden">
                                <div
                                  className={`h-full transition-all duration-150 ${
                                    isWar ? 'bg-rose-500' : pHpPct > 35 ? 'bg-emerald-500' : 'bg-rose-500'
                                  }`}
                                  style={{ width: `${pHpPct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            {onTogglePeerDiplomacy && (
                              <button
                                type="button"
                                onClick={() => onTogglePeerDiplomacy(peer.peerId)}
                                title={
                                  isWar
                                    ? 'Uzavřít mír a vrátit se ke spolupráci (Co-op)'
                                    : 'Vyhlásit PvP válku (útok na hráče i jeho království)'
                                }
                                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[9px] font-bold cursor-pointer ${
                                  isWar
                                    ? 'bg-rose-600/35 hover:bg-rose-600/50 border-rose-500 text-rose-200'
                                    : 'bg-emerald-950/70 hover:bg-rose-950/60 border-emerald-500/45 hover:border-rose-500/60 text-emerald-200 hover:text-rose-200'
                                }`}
                              >
                                {isWar ? <Swords className="w-2.5 h-2.5" /> : <Shield className="w-2.5 h-2.5" />}
                                {isWar ? 'Válka · Mír?' : 'Spojenec · PvP?'}
                              </button>
                            )}
                            {onTeleportToPeer && !isWar && (
                              <button
                                type="button"
                                onClick={() => onTeleportToPeer(peer.peerId)}
                                title={`Teleportovat se k hráči ${peer.name}`}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-500/50 text-[9px] font-bold text-emerald-200 cursor-pointer"
                              >
                                <Navigation className="w-2.5 h-2.5" />
                                K hráči
                              </button>
                            )}
                            {onTeleportToPeerKingdom && peerKd && (
                              <button
                                type="button"
                                onClick={() => onTeleportToPeerKingdom(peer.peerId)}
                                title={`Přesunout se ke království ${peerKd.name} (${peer.name})`}
                                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[9px] font-bold cursor-pointer ${
                                  isWar
                                    ? 'bg-amber-600/25 hover:bg-amber-600/40 border-amber-500/60 text-amber-200'
                                    : 'bg-cyan-500/20 hover:bg-cyan-500/35 border-cyan-500/50 text-cyan-200'
                                }`}
                              >
                                <Crown className="w-2.5 h-2.5" />
                                {isWar ? 'Obléhat hrad' : 'K hradu'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {coopChatOpen && onSendCoopChat && (
                  <div className="pt-1 border-t border-slate-800 space-y-1.5">
                    <div className="max-h-24 overflow-y-auto dark-scroll space-y-1 text-[10px]">
                      {btCoop.chatMessages.length === 0 ? (
                        <div className="text-stone-500 italic">Přímý P2P chat (nic se neukládá na server).</div>
                      ) : (
                        btCoop.chatMessages.slice(-8).map((m) => (
                          <div key={m.id} className="leading-snug break-words">
                            <span className={m.isSelf ? 'text-amber-300 font-bold' : 'text-cyan-300 font-bold'}>
                              {m.senderName}:{' '}
                            </span>
                            <span className="text-stone-200">{m.text}</span>
                          </div>
                        ))
                      )}
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!coopChatDraft.trim()) return;
                        onSendCoopChat(coopChatDraft);
                        setCoopChatDraft('');
                      }}
                      className="flex items-center gap-1"
                    >
                      <input
                        type="text"
                        value={coopChatDraft}
                        onChange={(e) => setCoopChatDraft(e.target.value)}
                        onKeyDown={(e) => e.stopPropagation()}
                        placeholder="Napsat zprávu…"
                        maxLength={140}
                        className="flex-1 min-w-0 px-2 py-1 rounded bg-[#070b13] border border-slate-700 text-[10px] text-stone-100 focus:border-cyan-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="p-1 rounded bg-cyan-500 hover:bg-cyan-400 text-[#071019] cursor-pointer"
                        aria-label="Odeslat"
                      >
                        <Send className="w-3 h-3" />
                      </button>
                    </form>
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Top-Center: Live Epic Battle Clash Bar, Active Boss Health Bar OR Active Main Quest */}
        <div className="hidden md:flex flex-col items-center gap-2 max-w-lg flex-1">
          {(() => {
            const clash = engine.getActiveBattleHudInfo();
            if (!clash) return null;
            const totalSide = Math.max(1, clash.sideACount + clash.sideBCount);
            const pctA = Math.max(8, Math.min(92, Math.round((clash.sideACount / totalSide) * 100)));
            return (
              <div
                className={`pointer-events-auto w-full rounded-lg border px-3 py-2 shadow-xl ${
                  clash.isEpic
                    ? 'border-amber-400/85 bg-[#171007]/95'
                    : 'border-rose-500/75 bg-[#140a0e]/92'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className={`font-display font-extrabold tracking-wide truncate ${
                      clash.isEpic ? 'text-amber-300' : 'text-rose-200'
                    }`}
                  >
                    {clash.title}
                  </span>
                  {clash.canCallAllies && onCallAllies && (
                    <button
                      type="button"
                      onClick={onCallAllies}
                      className="rounded bg-sky-600 hover:bg-sky-500 px-2 py-0.5 text-[10px] font-bold text-white cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Povolat spojence
                    </button>
                  )}
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] font-mono-num">
                  <span className="font-bold truncate" style={{ color: clash.sideAColor }}>
                    {clash.sideAName}: {clash.sideACount}
                  </span>
                  <span className="font-bold truncate" style={{ color: clash.sideBColor }}>
                    {clash.sideBName}: {clash.sideBCount}
                  </span>
                </div>
                <div className="mt-1 flex h-2 w-full overflow-hidden rounded-full bg-slate-950 border border-slate-800">
                  <div
                    className="h-full transition-all duration-300"
                    style={{ width: `${pctA}%`, backgroundColor: clash.sideAColor }}
                  />
                  <div
                    className="h-full flex-1 transition-all duration-300"
                    style={{ backgroundColor: clash.sideBColor }}
                  />
                </div>
                <div className="mt-1 text-[10px] text-slate-300 truncate">{clash.subtitle}</div>
              </div>
            );
          })()}

          {activeBoss ? (
            <div className="w-full bg-[#160b0f]/92 border border-rose-700/80 rounded-lg px-3.5 py-2">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-display font-bold text-rose-300">
                  {activeBoss.name}{' '}
                  {activeBoss.phase === 3
                    ? activeBoss.kind === 'boss_aurelius'
                      ? '· Fáze 3 (HNĚV VELEKRÁLE)'
                      : activeBoss.kind === 'boss_aldemar'
                        ? '· Fáze 3 (SOUD KORUNY)'
                        : '· Fáze 3 (APOKALYPSA)'
                    : activeBoss.phase === 2
                      ? activeBoss.kind === 'boss_malakor'
                        ? '· Fáze 2 (Hněv Přítmí)'
                        : activeBoss.kind === 'boss_aurelius'
                          ? '· Fáze 2 (Sluneční soud)'
                          : activeBoss.kind === 'boss_aldemar'
                            ? '· Fáze 2 (Lví garda)'
                            : '· Fáze 2 (Zuřivost)'
                      : ''}
                </span>
                <span className="font-mono-num text-rose-200">
                  {Math.max(0, Math.round(activeBoss.hp))} / {activeBoss.maxHp}
                </span>
              </div>
              <div className="h-2.5 bg-slate-950 rounded-full overflow-hidden border border-rose-900">
                <div
                  className={`h-full transition-all duration-100 ${
                    activeBoss.phase === 3
                      ? 'bg-gradient-to-r from-fuchsia-600 via-rose-500 to-amber-400'
                      : 'bg-gradient-to-r from-rose-700 to-red-500'
                  }`}
                  style={{ width: `${Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100)}%` }}
                />
              </div>
            </div>
          ) : activeMainQuest ? (
            <button
              onClick={() => onOpenModal('quests')}
              className="pointer-events-auto bg-[#0c101a]/82 hover:bg-[#131a2a]/90 border border-slate-700/70 rounded-lg px-3 py-1.5 text-left transition-colors cursor-pointer"
            >
              <div className="text-[11px] font-semibold text-amber-400">{activeMainQuest.title}</div>
              <div className="text-[11px] text-stone-300">
                {activeMainQuest.objective.description} (
                {player.quests[activeMainQuest.id]?.progress ?? 0}/{activeMainQuest.objective.required})
              </div>
            </button>
          ) : null}

          {player.worldPolitics?.activePlayerSiege && (
            <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-lg border border-rose-500/80 bg-rose-950/92 px-3 py-1.5 text-xs shadow-lg">
              <ShieldAlert className="w-4 h-4 text-rose-300 animate-bounce shrink-0" />
              <div className="text-rose-100">
                <span className="font-bold text-rose-200">
                  {player.worldPolitics.activePlayerSiege.phase === 'approaching'
                    ? `ÚTOK NA KRÁLOVSTVÍ ZA ${Math.ceil(player.worldPolitics.activePlayerSiege.arrivalCountdownSec)}s: `
                    : 'OBLÉHÁNÍ KRÁLOVSTVÍ: '}
                </span>
                <span>
                  {POLITY_META[player.worldPolitics.activePlayerSiege.attackerId].shortName} (
                  {player.worldPolitics.activePlayerSiege.remainingAttackers} vs{' '}
                  {player.worldPolitics.activePlayerSiege.remainingDefenders})
                </span>
                {player.worldPolitics.activePlayerSiege.darkAllyFactionId &&
                  (player.worldPolitics.activePlayerSiege.darkAllyWarriorsRemaining ?? 0) > 0 && (
                    <span className="ml-1.5 text-purple-200 font-semibold">
                      +{player.worldPolitics.activePlayerSiege.darkAllyWarriorsRemaining}{' '}
                      {POLITY_META[player.worldPolitics.activePlayerSiege.darkAllyFactionId].shortName}
                    </span>
                  )}
              </div>
              <button
                onClick={() => {
                  const plot = getOwnKingdomPlot(player.ownKingdom?.plotId);
                  engine.fastTravelTo(plot.tx, plot.ty, player.ownKingdom?.name || plot.name);
                }}
                className="rounded bg-rose-600 hover:bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white cursor-pointer"
              >
                Bránit!
              </button>
            </div>
          )}

          {(() => {
            const plot = getOwnKingdomPlot(player.ownKingdom?.plotId);
            const otherThreats = getActivePlayerHoldingThreats(player, plot).filter(
              (t) => t.kind !== 'own_kingdom_siege'
            );
            const peaceOffers = player.worldPolitics?.pendingPeaceOffers ?? [];
            const surrenderOffers = player.worldPolitics?.pendingSurrenderOffers ?? [];
            const kingdomEvent = player.worldPolitics?.pendingKingdomEvent ?? null;
            return (
              <>
                {otherThreats.slice(0, 2).map((th) => (
                  <div
                    key={th.id}
                    className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-lg border border-rose-500/80 bg-rose-950/92 px-3 py-1.5 text-xs shadow-lg"
                  >
                    <ShieldAlert className="w-4 h-4 text-rose-300 animate-bounce shrink-0" />
                    <div className="text-rose-100">
                      <span className="font-bold text-rose-200">{th.title}: </span>
                      <span>{th.detail}</span>
                    </div>
                    <button
                      onClick={() => engine.fastTravelTo(th.targetTx, th.targetTy + 3, th.targetLabel)}
                      className="rounded bg-rose-600 hover:bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white cursor-pointer"
                    >
                      Bránit!
                    </button>
                  </div>
                ))}
                {kingdomEvent && (
                  <button
                    onClick={() => onOpenModal('politics')}
                    className="pointer-events-auto flex items-center gap-2 rounded-lg border border-amber-400/90 bg-purple-950/95 hover:bg-purple-900/90 px-3 py-1.5 text-xs text-amber-100 shadow-lg cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                    <span className="font-bold">
                      KRÁLOVSKÁ UDÁLOST: {kingdomEvent.title}
                    </span>
                  </button>
                )}
                {surrenderOffers.length > 0 && (
                  <button
                    onClick={() => onOpenModal('politics')}
                    className="pointer-events-auto flex items-center gap-2 rounded-lg border border-emerald-400/85 bg-emerald-950/95 hover:bg-emerald-900/90 px-3 py-1.5 text-xs text-emerald-100 shadow-lg cursor-pointer"
                  >
                    <Crown className="w-4 h-4 text-amber-300 shrink-0" />
                    <span className="font-bold">
                      KAPITULACE: {POLITY_META[surrenderOffers[0].realmId].shortName} se vzdává (+{surrenderOffers[0].offeredGold} zl.)!
                    </span>
                  </button>
                )}
                {peaceOffers.length > 0 && (
                  <button
                    onClick={() => onOpenModal('politics')}
                    className="pointer-events-auto flex items-center gap-2 rounded-lg border border-amber-400/75 bg-amber-950/92 hover:bg-amber-900/90 px-3 py-1.5 text-xs text-amber-100 shadow-lg cursor-pointer"
                  >
                    <Crown className="w-4 h-4 text-amber-300 shrink-0" />
                    <span className="font-bold">
                      Mírová nabídka: {POLITY_META[peaceOffers[0].realmId].shortName} (+{peaceOffers[0].offeredGold} zl.)
                    </span>
                  </button>
                )}
              </>
            );
          })()}

          {player.worldPolitics?.activeForeignSiege && (() => {
            const fSiege = player.worldPolitics.activeForeignSiege;
            const bldProg = getForeignStrongholdDestructionProgress(
              player.worldPolitics,
              fSiege.realmId
            );
            const rulerDone = Boolean(
              fSiege.rulerSlain || getPolityRulerStatus(player, fSiege.realmId).kingSlain
            );
            const rulerStateLabel = rulerDone
              ? 'Poražen'
              : fSiege.rulerSpawned
                ? 'V boji!'
                : 'V Hlavní tvrzi';
            return (
              <div className="pointer-events-auto flex flex-col gap-1 rounded-lg border border-amber-500/80 bg-[#17120b]/94 px-3.5 py-2 text-xs shadow-lg max-w-xl">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Swords className="w-4 h-4 text-amber-300 shrink-0" />
                    <span className="font-semibold text-amber-200 truncate">
                      Obléhání pevnosti: {fSiege.cityName}
                    </span>
                  </div>
                  <button
                    onClick={() => onOpenModal('politics')}
                    className="rounded bg-amber-500 hover:bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-[#0b0e14] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  >
                    {fSiege.phase === 'conquered_pending_choice'
                      ? 'Správa okupace'
                      : 'Detail obléhání'}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-amber-100/95 font-mono-num tabular-nums">
                  <span>Obránci: {fSiege.defendersRemaining}</span>
                  <span aria-hidden="true" className="text-amber-500/70">·</span>
                  <span>
                    Budovy: {bldProg.destroyedBuildings}/{bldProg.totalBuildings} zničeno
                  </span>
                  <span aria-hidden="true" className="text-amber-500/70">·</span>
                  <span>Vládce: {rulerStateLabel}</span>
                </div>
                {fSiege.defendersRemaining <= 0 && rulerDone && !bldProg.allStrategicSmashed && (
                  <div className="text-[11px] text-amber-300">
                    Rozbij zbývající budovy a Hlavní tvrz zbraní či kouzly pro okamžité převzetí království.
                  </div>
                )}
              </div>
            );
          })()}

          {player.level >= 40 &&
            !engine.activeDungeon &&
            !player.worldPolitics?.activeForeignSiege &&
            (player.worldPolitics?.fieldBattles?.length ?? 0) > 0 &&
            (() => {
              const wp = player.worldPolitics!;
              const pTx = player.x / TILE_SIZE;
              const pTy = player.y / TILE_SIZE;
              const liveBattles = (wp.fieldBattles ?? []).filter(
                (b) => b.sideATroops > 0 && b.sideBTroops > 0
              );
              if (liveBattles.length === 0) return null;

              const scored = liveBattles
                .map((fb) => {
                  const dist = Math.hypot(fb.tx - pTx, fb.ty - pTy);
                  const allyA =
                    isPlayerOwnedRealm(wp, fb.sideAId) ||
                    getDiplomaticTreaty(wp, 'player_kingdom', fb.sideAId) === 'alliance';
                  const allyB =
                    fb.sideBId !== 'monsters' &&
                    (isPlayerOwnedRealm(wp, fb.sideBId) ||
                      getDiplomaticTreaty(wp, 'player_kingdom', fb.sideBId) === 'alliance');
                  return { fb, dist, isAlly: Boolean(allyA || allyB) };
                })
                .sort((a, b) => {
                  if (a.isAlly !== b.isAlly) return a.isAlly ? -1 : 1;
                  return a.dist - b.dist;
                });

              const top = scored[0];
              if (!top) return null;
              const { fb, dist, isAlly } = top;
              const dx = fb.tx - pTx;
              const dy = fb.ty - pTy;
              const compass =
                dist < 22
                  ? 'Na místě!'
                  : `${dy < -18 ? 'S' : dy > 18 ? 'J' : ''}${dx > 18 ? 'V' : dx < -18 ? 'Z' : ''}` || 'Blízko';
              const nameA = POLITY_META[fb.sideAId].shortName;
              const nameB =
                fb.sideBId === 'monsters' ? 'Příšery' : POLITY_META[fb.sideBId].shortName;

              return (
                <div
                  className={`pointer-events-auto flex items-center justify-between gap-2.5 rounded-lg border px-3 py-1.5 text-xs shadow-lg max-w-xl ${
                    isAlly
                      ? 'border-emerald-500/70 bg-[#0b1713]/92 text-emerald-100'
                      : 'border-slate-700/85 bg-[#0c101a]/92 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0 tabular-nums">
                    <Swords
                      className={`w-3.5 h-3.5 shrink-0 ${isAlly ? 'text-emerald-300' : 'text-rose-400'}`}
                    />
                    <span className="font-semibold truncate">
                      {isAlly ? 'Spojenec v bitvě:' : 'Živá bitva:'} {nameA} {fb.sideATroops} vs{' '}
                      {fb.sideBTroops} {nameB}
                    </span>
                    <span aria-hidden="true" className="text-slate-500">·</span>
                    <span className="text-[11px] text-slate-300 whitespace-nowrap">
                      {Math.round(dist)} polí ({compass})
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {dist >= 22 && (
                      <button
                        type="button"
                        onClick={() => engine.fastTravelTo(fb.tx, fb.ty + 4, fb.title)}
                        className={`rounded px-2 py-0.5 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                          isAlly
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-rose-600 hover:bg-rose-500 text-white'
                        }`}
                      >
                        {isAlly ? 'Pomoci' : 'Do bitvy'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenModal('politics')}
                      className="rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2 py-0.5 text-[11px] font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      Mapa ({liveBattles.length})
                    </button>
                  </div>
                </div>
              );
            })()}

          {engine.comboCount >= 2 && engine.comboTimer > 0 && (
            <div className="inline-flex flex-col items-center gap-1 px-3 py-1 rounded-md bg-[#1a130b]/92 border border-amber-500/80 shadow">
              <div className="flex items-center gap-2 text-[11px] font-bold">
                <span className="font-display text-amber-300 tracking-wide">
                  KOMBO ×{engine.comboCount}
                </span>
                <span className="font-mono-num text-emerald-300">
                  +{Math.min(50, (engine.comboCount - 1) * 10)}% XP
                </span>
              </div>
              <div className="w-28 h-1 bg-slate-900 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-75"
                  style={{ width: `${Math.max(0, Math.min(100, (engine.comboTimer / 7) * 100))}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Menu Controls & Minimap */}
        <div className="pointer-events-auto flex items-start gap-2">
          <div className="grid grid-cols-4 sm:flex sm:items-center gap-1 bg-[#0c101a]/88 border border-slate-700/80 rounded-lg p-1">
            <button
              onClick={() => onOpenModal('inventory')}
              className="p-2 text-stone-200 hover:text-amber-400 hover:bg-slate-800/80 rounded transition-colors cursor-pointer"
              title="Inventář (I)"
            >
              <Backpack className="w-4 h-4" />
            </button>
            <button
              onClick={() => onOpenModal('skills')}
              className="relative p-2 text-stone-200 hover:text-amber-400 hover:bg-slate-800/80 rounded transition-colors cursor-pointer"
              title="Postava, Atributy a Schopnosti (K)"
            >
              <Sparkles className="w-4 h-4" />
              {totalUnspentPoints > 0 && (
                <span className="absolute top-0.5 right-0.5 w-3.5 h-3.5 text-[9px] font-mono-num font-bold bg-amber-500 text-[#0b0e14] rounded-full flex items-center justify-center">
                  {totalUnspentPoints}
                </span>
              )}
            </button>
            <button
              onClick={() => onOpenModal('crafting')}
              className="p-2 text-stone-200 hover:text-amber-400 hover:bg-slate-800/80 rounded transition-colors cursor-pointer"
              title="Crafting a základna (C)"
            >
              <Hammer className="w-4 h-4" />
            </button>
            <button
              onClick={() => onOpenModal('quests')}
              className="relative p-2 text-stone-200 hover:text-amber-400 hover:bg-slate-800/80 rounded transition-colors cursor-pointer"
              title="Úkoly a mapa (J)"
            >
              <ScrollText className="w-4 h-4" />
              {readyQuestCount > 0 && (
                <span className="absolute top-0.5 right-0.5 w-3.5 h-3.5 text-[9px] font-mono-num font-bold bg-emerald-500 text-[#0b0e14] rounded-full flex items-center justify-center">
                  {readyQuestCount}
                </span>
              )}
            </button>
            <button
              onClick={() => onOpenModal('knights')}
              className="relative p-2 text-stone-200 hover:text-amber-400 hover:bg-slate-800/80 rounded transition-colors cursor-pointer"
              title="Cech Rytířů (Najmout spolubojovníky)"
            >
              <Shield className="w-4 h-4" />
              {activeKnightsCount > 0 && (
                <span className="absolute top-0.5 right-0.5 w-3.5 h-3.5 text-[9px] font-mono-num font-bold bg-sky-500 text-[#0b0e14] rounded-full flex items-center justify-center">
                  {activeKnightsCount}
                </span>
              )}
            </button>
            <button
              onClick={() => onOpenModal('kingdom')}
              className="relative p-2 text-stone-200 hover:text-amber-400 hover:bg-slate-800/80 rounded transition-colors cursor-pointer"
              title="Vlastní království, Karma & Obrana (G)"
            >
              <Crown className="w-4 h-4" />
              {!player.ownKingdom?.owned && player.level >= 40 && (
                <span className="absolute top-0.5 right-0.5 w-2.5 h-2.5 bg-amber-400 rounded-full" />
              )}
            </button>
            <button
              onClick={() => onOpenModal('politics')}
              className="relative p-2 text-stone-200 hover:text-sky-300 hover:bg-slate-800/80 rounded transition-colors cursor-pointer"
              title="Politika a světové dění — 10 mocností, Bitvy století, mapa armád & diplomacie (P)"
            >
              <Globe className="w-4 h-4" />
              {player.worldPolitics?.activePlayerSiege && (
                <span className="absolute top-0.5 right-0.5 w-2.5 h-2.5 bg-rose-500 rounded-full animate-ping" />
              )}
            </button>
            <button
              onClick={() => onOpenModal('codex')}
              className="p-2 text-stone-200 hover:text-amber-400 hover:bg-slate-800/80 rounded transition-colors cursor-pointer"
              title="Příručka, Bestiář, Encyklopedie & Pixel Assety"
            >
              <BookOpen className="w-4 h-4" />
            </button>
            <button
              onClick={() => onOpenModal('tutorial')}
              className="p-2 text-stone-200 hover:text-amber-400 hover:bg-slate-800/80 rounded transition-colors cursor-pointer"
              title="Příběh, ovládání a průvodce hrou"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              onClick={() => onOpenModal('settings')}
              className="p-2 text-stone-200 hover:text-amber-400 hover:bg-slate-800/80 rounded transition-colors cursor-pointer"
              title="Nastavení, Uložení & Bluetooth Co-op"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>

          <div className="hidden sm:flex flex-col items-end gap-1 shrink-0">
            <button
              onClick={() => onOpenModal('world')}
              className="rounded-lg overflow-hidden border border-slate-700 hover:border-amber-500/80 bg-[#090c12] shadow cursor-pointer transition-colors"
              title="Otevřít mapu světa 2000×2000 a dungeony (M)"
            >
              <canvas ref={minimapRef} width={96} height={96} className="block pixelated" />
            </button>
            <div className="flex items-center gap-1">
              <button
                onClick={() => engine.cycleCameraZoom()}
                className="text-[10px] font-mono-num text-amber-300 hover:text-amber-200 bg-[#0c101a]/88 px-1.5 py-0.5 rounded border border-slate-700/80 cursor-pointer"
                title="Přepnout přiblížení kamery (Z)"
              >
                {engine.cameraZoom.toFixed(1)}×
              </button>
              <div className="text-[10px] font-mono-num text-stone-300/90 bg-[#0c101a]/82 px-1.5 py-0.5 rounded border border-slate-800/80">
                {engine.activeDungeon
                  ? engine.world.dungeonTotalFloors && engine.world.dungeonTotalFloors > 1
                    ? `Patro ${engine.activeDungeonFloor}/${engine.world.dungeonTotalFloors}`
                    : 'V dungeonu'
                  : `${Math.floor(player.x / TILE_SIZE)}, ${Math.floor(player.y / TILE_SIZE)}`}
              </div>
            </div>
            <div
              className="inline-flex items-center gap-1 text-[10px] font-mono-num bg-[#0c101a]/88 px-1.5 py-0.5 rounded border border-slate-700/80 text-stone-200"
              title="Herní čas a 24hodinový denní/noční režim obyvatel"
            >
              <ClockIcon
                className={`w-3 h-3 ${
                  worldClock.isNight
                    ? 'text-indigo-300'
                    : worldClock.phase === 'dusk'
                      ? 'text-orange-300'
                      : 'text-amber-300'
                }`}
              />
              <span>
                Den {worldClock.day} · {worldClock.timeText} · {worldClock.phaseLabel}
              </span>
            </div>
            {engine.activeDungeon && (
              <button
                onClick={() => engine.exitDungeon()}
                className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-500 hover:bg-sky-400 text-[#0b0e14] cursor-pointer"
              >
                Opustit dungeon
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Boss Bar */}
      {activeBoss && (
        <div className="md:hidden mx-auto w-full max-w-xs bg-[#160b0f]/92 border border-rose-700/80 rounded-lg px-3 py-1.5">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="font-display font-bold text-rose-300 truncate">
              {activeBoss.name}
              {activeBoss.phase === 3 ? ' (F3)' : activeBoss.phase === 2 ? ' (F2)' : ''}
            </span>
            <span className="font-mono-num text-rose-200">
              {Math.max(0, Math.round(activeBoss.hp))}/{activeBoss.maxHp}
            </span>
          </div>
          <div className="h-2 bg-slate-950 rounded-full overflow-hidden">
            <div
              className="h-full bg-rose-600"
              style={{ width: `${Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Mobile Active Combo Badge */}
      {engine.comboCount >= 2 && engine.comboTimer > 0 && (
        <div className="md:hidden mx-auto inline-flex flex-col items-center gap-0.5 px-3 py-1 rounded-md bg-[#1a130b]/92 border border-amber-500/80 shadow">
          <div className="flex items-center gap-2 text-[11px] font-bold">
            <span className="font-display text-amber-300">KOMBO ×{engine.comboCount}</span>
            <span className="font-mono-num text-emerald-300">
              +{Math.min(50, (engine.comboCount - 1) * 10)}% XP
            </span>
          </div>
          <div className="w-24 h-1 bg-slate-900 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-400"
              style={{ width: `${Math.max(0, Math.min(100, (engine.comboTimer / 7) * 100))}%` }}
            />
          </div>
        </div>
      )}

      {/* Mobile Foreign City Siege Banner (#49) */}
      {player.worldPolitics?.activeForeignSiege && (
        <div className="md:hidden pointer-events-auto mx-auto flex flex-wrap items-center justify-between gap-2 w-full max-w-sm rounded-lg border border-amber-500/80 bg-amber-950/92 px-3 py-1.5 text-[11px] shadow-lg">
          <span className="text-amber-100 truncate">
            <b>{player.worldPolitics.activeForeignSiege.cityName}:</b>{' '}
            {player.worldPolitics.activeForeignSiege.phase === 'conquered_pending_choice'
              ? 'Dobyto!'
              : `${player.worldPolitics.activeForeignSiege.defendersRemaining} obránců`}
          </span>
          <button
            onClick={() => onOpenModal('politics')}
            className="rounded bg-amber-500 px-2 py-0.5 font-bold text-[#0b0e14] cursor-pointer whitespace-nowrap"
          >
            {player.worldPolitics.activeForeignSiege.phase === 'conquered_pending_choice' ? 'Zvolit režim' : 'Obléhání'}
          </button>
        </div>
      )}

      {/* BOTTOM CONTROLS: Mobile Virtual Joystick (Left) + Action Buttons (Right) */}
      <div className="flex items-end justify-between gap-4 pb-1">
        {/* Left: Virtual Joystick (when touch enabled) OR Desktop quick key hint + Combat Log */}
        <div className="flex flex-col items-start gap-2">
          {showLog && engine.combatLog.length > 0 && (
            <div className="pointer-events-auto w-64 sm:w-72 bg-[#0b0f18]/90 border border-slate-700/80 rounded-lg p-2 space-y-1 text-[10px] font-mono-num">
              <div className="flex items-center justify-between text-stone-400 border-b border-slate-800 pb-1 font-sans text-[10px] font-semibold">
                <span>Deník boje</span>
                <button
                  onClick={() => setShowLog(false)}
                  className="hover:text-white cursor-pointer"
                >
                  Skrýt
                </button>
              </div>
              {engine.combatLog.slice(0, 5).map((entry) => {
                const colorClass =
                  entry.tone === 'crit'
                    ? 'text-amber-300 font-bold'
                    : entry.tone === 'miss'
                      ? 'text-stone-400'
                      : entry.tone === 'block'
                        ? 'text-sky-300'
                        : entry.tone === 'hurt'
                          ? 'text-rose-300'
                          : entry.tone === 'xp'
                            ? 'text-emerald-300'
                            : entry.tone === 'condition'
                              ? 'text-purple-300 font-semibold'
                              : 'text-stone-200';
                return (
                  <div key={entry.id} className={`${colorClass} leading-tight truncate`}>
                    {entry.text}
                  </div>
                );
              })}
            </div>
          )}

          {showTouchControls ? (
            <div className="flex items-end gap-2">
              <div
                ref={joyBaseRef}
                onPointerDown={handleJoyDown}
                onPointerMove={handleJoyMove}
                onPointerUp={handleJoyUp}
                onPointerCancel={handleJoyUp}
                className="pointer-events-auto relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#0e1422]/65 border-2 border-slate-600/60 flex items-center justify-center touch-none"
              >
                <div className="w-10 h-10 rounded-full border border-slate-700/50" />
                <div
                  className="absolute w-12 h-12 rounded-full bg-amber-500/85 border-2 border-amber-200 shadow-lg"
                  style={{
                    transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
                  }}
                />
              </div>
              <button
                onClick={() => setShowLog((v) => !v)}
                className={`pointer-events-auto p-2 rounded-lg border text-[10px] cursor-pointer ${
                  showLog
                    ? 'bg-amber-500 text-[#0b0e14] border-amber-300'
                    : 'bg-[#0c101a]/82 text-stone-300 border-slate-700'
                }`}
                title="Deník boje"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowLog((v) => !v)}
                className={`pointer-events-auto inline-flex items-center gap-1.5 text-[11px] px-2 py-1.5 rounded-md border cursor-pointer ${
                  showLog
                    ? 'bg-amber-500 text-[#0b0e14] border-amber-300 font-semibold'
                    : 'bg-[#0c101a]/82 text-stone-300 hover:text-white border-slate-800/80'
                }`}
                title="Zobrazit/skrýt Deník boje"
              >
                <List className="w-3.5 h-3.5" />
                <span>Deník</span>
              </button>
              <div className="text-[11px] text-stone-300/85 bg-[#0c101a]/75 border border-slate-800/80 rounded-md px-2.5 py-1.5">
                WASD pohyb · Klik/Mezerník útok · Q / E schopnosti · F interakce · R lektvar
              </div>
            </div>
          )}
        </div>

        {/* Center Contextual Interact Prompt */}
        {nearbyInteractable && (
          <button
            onClick={onInteract}
            className="pointer-events-auto mb-2 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#11192a]/92 hover:bg-[#19243c] border border-amber-500/80 text-xs font-semibold text-amber-200 shadow-lg cursor-pointer whitespace-nowrap"
          >
            <Hand className="w-4 h-4 text-amber-400" />
            <span>
              {nearbyInteractable.label} <span className="text-stone-400 font-mono-num">[F]</span>
            </span>
          </button>
        )}

        {/* Right: Ergonomic Action Cluster (Attack, Skill 1, Skill 2, Interact, Quick Potion) */}
        <div className="pointer-events-auto flex items-end gap-2 sm:gap-2.5">
          {/* Quick Potion */}
          <button
            onClick={onQuickPotion}
            className="relative w-12 h-12 rounded-xl bg-[#111826]/90 hover:bg-[#1a2438] border border-slate-600 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            title="Rychlý léčivý lektvar (R)"
          >
            <PixelIcon iconIndex={21} size={30} />
            <span className="absolute -top-1.5 -right-1.5 px-1 text-[10px] font-mono-num font-bold bg-rose-600 text-white rounded">
              {potionCount}
            </span>
          </button>

          {/* Skill 2 / Dodge */}
          <button
            onClick={onSkill2}
            className="relative w-14 h-14 rounded-xl bg-[#111826]/90 hover:bg-[#1a2438] border border-sky-600/80 flex flex-col items-center justify-center cursor-pointer active:scale-95 transition-transform overflow-hidden"
            title={`${clsDef.skill2.name} (${clsDef.skill2.hotkey})`}
          >
            <PixelIcon iconIndex={clsDef.skill2.iconIndex} size={30} />
            <span className="text-[9px] font-mono-num text-sky-300 leading-none mt-0.5">{clsDef.skill2.hotkey}</span>
            {player.skill2Cd > 0 && (
              <div className="absolute inset-0 bg-black/72 flex items-center justify-center text-xs font-mono-num font-bold text-white">
                {player.skill2Cd.toFixed(1)}
              </div>
            )}
          </button>

          {/* Skill 1 */}
          <button
            onClick={onSkill1}
            className="relative w-14 h-14 rounded-xl bg-[#111826]/90 hover:bg-[#1a2438] border border-amber-500/80 flex flex-col items-center justify-center cursor-pointer active:scale-95 transition-transform overflow-hidden"
            title={`${clsDef.skill1.name} (${clsDef.skill1.hotkey})`}
          >
            <PixelIcon iconIndex={clsDef.skill1.iconIndex} size={30} />
            <span className="text-[9px] font-mono-num text-amber-300 leading-none mt-0.5">{clsDef.skill1.hotkey}</span>
            {player.skill1Cd > 0 && (
              <div className="absolute inset-0 bg-black/72 flex items-center justify-center text-xs font-mono-num font-bold text-white">
                {player.skill1Cd.toFixed(1)}
              </div>
            )}
          </button>

          {/* Primary Attack (Holdable!) */}
          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              onAttackStart();
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              onAttackEnd();
            }}
            onPointerLeave={onAttackEnd}
            onPointerCancel={onAttackEnd}
            className="w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full bg-amber-500 hover:bg-amber-400 active:scale-95 border-2 border-amber-200 text-[#0b0e14] flex flex-col items-center justify-center shadow-lg transition-transform cursor-pointer touch-none"
            title="Základní útok (Mezerník / Levé tlačítko)"
          >
            <Swords className="w-6 h-6" />
            <span className="text-[10px] font-bold leading-none mt-0.5">ÚTOK</span>
          </button>
        </div>
      </div>
    </div>
  );
};
