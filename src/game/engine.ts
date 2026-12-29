import {
  DUNGEON_FLOORS_ATLAS,
  DUNGEON_WALLS_ATLAS,
  getLoadedSpriteBank,
  LoadedSpriteBank,
  resolveItemIconSheet,
  TERRAIN_ATLAS,
  TERRAIN_HD_ATLAS,
  TILESET_GRID,
} from './assets';
import { sfx } from './audio';
import { btCoop, CoopIncomingEvent } from './bluetoothMultiplayer';
import {
  ACTOR_CONDITIONS,
  addConditionToList,
  appendWorldChronicle,
  BIOME_META,
  computeAtHitChance,
  computeOwnKingdomEconomy,
  computePlayerStats,
  createInventoryItem,
  ENEMY_DEFS,
  GATHERING_TOOL_DEFS,
  generateLootForTier,
  getActiveUniqueEffects,
  getDeathXpLossPct,
  getItemRarity,
  getKingdomRep,
  getOwnBuildingLevel,
  getOwnKingdomPlot,
  getWorldClock,
  HERO_CLASSES,
  isEvilToleratingPlayer,
  isKingdomKingSlain,
  ITEMS,
  KNIGHT_DEFS,
  LOOT_RARITY_TABLES,
  LootSourceKind,
  LORE_ENTRIES,
  QUESTS,
  RARITY_META,
  REALMS,
  resolveNpcScheduleState,
  rollChestLoot,
  rollMonsterDropList,
  xpForLevel,
  xpForSpecLevel,
} from './data';
import {
  ActorConditionId,
  BiomeId,
  CombatLogEntry,
  ComputedStats,
  DungeonDef,
  EnemyEntity,
  EnemyKind,
  GatheringToolKind,
  Rarity,
  FloatingText,
  GameSettings,
  InventoryItem,
  KingdomRealmId,
  LoreEntry,
  LootDrop,
  Particle,
  PlayerState,
  Projectile,
  SettlementDef,
  SignpostDef,
  SlashEffect,
  TileKind,
  WorldChest,
  WorldInteractableProp,
  WorldMonumentRecord,
  WorldNPC,
  WorldProp,
  WorldResourceNode,
  ArmySquadId,
  PlayerArmyUnitId,
  VictoryPathId,
} from './types';
import {
  ALL_POLITY_IDS,
  areRealmsUnderSameCrown,
  BORDER_STRUCTURE_DEFS,
  callAlliesIntoCurrentBattleOrSiege,
  checkAndCompletePhysicalKingdomConquest,
  checkAndUnlockCampaignVictories,
  checkWorldUnificationAndUnlockNextWorld,
  createInitialWorldPolitics,
  damageBorderTerritoryStructure,
  damageForeignCityBuilding,
  DEFAULT_KINGDOM_REPUTATIONS,
  deployFieldGarrisonAt,
  ensureWorldPolitics,
  getActiveSpyDamageBonus,
  getApproxRealmPatrolZones,
  getBorderTerritories,
  getBuildingDamageMeta,
  getDiplomaticRelation,
  getDiplomaticTreaty,
  getForeignStrongholdDestructionProgress,
  getOccupiedCityBuildingLevel,
  getPolityRulerStatus,
  getWorldConquestProgress,
  getWorldPowerScale,
  hasShortTermFactionAggro,
  isAtWarWithPlayer,
  isPlayerOwnedRealm,
  isWorldUnlocked,
  POLITY_META,
  pushWorldNews,
  recallFieldGarrison,
  recordFallenKingMonument,
  recordFieldBattleUnitSlain,
  recordForeignSiegeDefenderSlain,
  recordPolitySoldierSlain,
  setDiplomaticRelation,
  setDiplomaticTreaty,
  startForeignCitySiege,
  tickWorldPoliticsSimulation,
  triggerShortTermFactionAggro,
  VICTORY_PATH_DEFS,
} from './politicsWorld';
import {
  ALL_ARMY_UNIT_IDS,
  ARMY_SQUAD_META,
  computeArmyDailyUpkeep,
  ensureSovereignArmy,
  getPersonalArmySquadBreakdown,
  getTotalOwnedSoldiers,
  PLAYER_ARMY_UNIT_DEFS,
  recordPermanentPlayerSoldierLoss,
  tickPlayerArmyDailyUpkeep,
} from './sovereignArmy';
import {
  DungeonPortal,
  DUNGEONS,
  ensureChunksAround,
  findNearestOpenOverworldTile,
  GameWorld,
  generateDungeonInstance,
  generateWorld,
  getKingdomRoads,
  isInsideSvetlohrad,
  isSolidTile,
  makeEnemyEntity,
  OVERWORLD_THREAT_RINGS,
  OWN_KINGDOM_TX,
  OWN_KINGDOM_TY,
  RealmPortal,
  sampleBiomeAt,
  sampleTileAt,
  SANCTUARY_SPAWN,
  SANCTUARY_TX,
  SANCTUARY_TY,
  SETTLEMENTS,
  SVETLOHRAD_MAX_X,
  SVETLOHRAD_MAX_Y,
  SVETLOHRAD_MIN_X,
  SVETLOHRAD_MIN_Y,
  SVETLOHRAD_TX,
  SVETLOHRAD_TY,
  syncForeignCityBuildings,
  syncOwnKingdomBuildings,
  syncRemotePeerKingdoms,
  TILE_SIZE,
  WORLD_H,
  WORLD_W,
} from './worldGen';
import { OVERWORLD_ENCOUNTERS } from './worldEncounters';

export interface NearbyInteractable {
  kind:
    | 'npc'
    | 'resource'
    | 'world_prop'
    | 'chest'
    | 'dungeon_enter'
    | 'dungeon_exit'
    | 'dungeon_floor_next'
    | 'dungeon_floor_prev'
    | 'signpost'
    | 'dungeon_prop'
    | 'realm_portal'
    | 'border_territory'
    | 'monument';
  id: string;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  npc?: WorldNPC;
  resource?: WorldResourceNode;
  worldProp?: WorldProp;
  chest?: WorldChest;
  portal?: DungeonPortal;
  signpost?: SignpostDef;
  dungeonProp?: WorldInteractableProp;
  realmPortal?: RealmPortal;
  borderTerritoryId?: string;
  monument?: WorldMonumentRecord;
}

export interface AtlasViewportOptions {
  centerTx: number;
  centerTy: number;
  zoom: number;
  showRings?: boolean;
  showRoads?: boolean;
  showLabels?: boolean;
  showEncounters?: boolean;
  showDungeons?: boolean;
  selectedLoc?: { kind: 'settlement' | 'dungeon' | 'encounter'; id: string } | null;
  hoverLoc?: { kind: 'settlement' | 'dungeon' | 'encounter'; id: string } | null;
}

export interface EngineCallbacks {
  onHudSync: () => void;
  onToast: (msg: string, tone?: 'info' | 'gold' | 'danger' | 'quest') => void;
  onOpenNpc: (npc: WorldNPC) => void;
  onOpenBorderTerritory?: (territoryId: string) => void;
  onReadSignpost?: (sign: SignpostDef) => void;
  onReadLore?: (entry: LoreEntry) => void;
  onAutoSave?: () => void;
  onReachLevel40?: () => void;
  onVictory: (victoryId?: VictoryPathId) => void;
  onGameOver: () => void;
}

export class GameEngine {
  public world: GameWorld;
  public player: PlayerState;
  public settings: GameSettings;
  public callbacks: EngineCallbacks;

  public projectiles: Projectile[] = [];
  public slashes: SlashEffect[] = [];
  public floatingTexts: FloatingText[] = [];
  public lootDrops: LootDrop[] = [];
  public particles: Particle[] = [];

  public camX = 0;
  public camY = 0;
  public cameraZoom = 1.6;
  public shakeTime = 0;
  public shakeMagnitude = 0;
  public worldTime = 0;

  cycleCameraZoom(): number {
    if (this.cameraZoom < 1.5) this.cameraZoom = 1.6;
    else if (this.cameraZoom < 1.8) this.cameraZoom = 1.9;
    else this.cameraZoom = 1.3;
    return this.cameraZoom;
  }

  // Input state
  public moveInputX = 0;
  public moveInputY = 0;
  public attackHeld = false;
  public pointerAimWorld: { x: number; y: number } | null = null;

  // Gathering progress (standard resource nodes & Level 40+ Master of Resources world props)
  public activeHarvest: { node: WorldResourceNode; elapsed: number } | null = null;
  public activePropHarvest: {
    prop: WorldProp;
    info: {
      itemDefId: string;
      bonusDefId?: string;
      bonusChance?: number;
      label: string;
      color: string;
      toolKind: GatheringToolKind;
      requiredToolTier: number;
      baseTimeSec: number;
      renewable: boolean;
      regrowSec: number;
    };
    elapsed: number;
    duration: number;
  } | null = null;
  public nearbyInteractable: NearbyInteractable | null = null;
  public activeBoss: EnemyEntity | null = null;
  public currentBiome: BiomeId = 'sanctuary';
  public currentSettlement: SettlementDef | null = null;
  public combatLog: CombatLogEntry[] = [];
  public comboCount = 0;
  public comboTimer = 0;
  private logIdCounter = 1;
  private atlasTerrainCache: HTMLCanvasElement | null = null;
  private atlasDetailCanvas: HTMLCanvasElement | null = null;

  // Chapter 25 Performance: Particle object pool, adaptive auto-quality monitor, offscreen AI throttle & per-frame spatial actor cache
  private particlePool: Particle[] = [];
  public smoothedFrameMs = 16.6;
  public effectiveAutoQuality: 'low' | 'medium' | 'high' = 'high';
  private farAiAccum = 0;
  private nearbyLivingActors: EnemyEntity[] = [];
  private nearbyPlayerSideUnits: EnemyEntity[] = [];
  private cachedStats: ComputedStats | null = null;
  private cachedStatsAtMs = 0;
  private cachedPermSlainSet: Set<string> | null = null;
  private cachedPermSlainLen = -1;
  private nearbyInteractAccum = 0;
  private lastDiscoveryTileKey = '';
  private retinueSyncAccum = 0;
  private localMinimapTerrainCanvas: HTMLCanvasElement | null = null;
  private localMinimapKey = '';

  // Instanced Dungeon & Chunk Streaming state
  public overworldRef: GameWorld;
  public activeDungeon: DungeonDef | null = null;
  public activeDungeonFloor = 1;
  private dungeonFloorCache: Map<
    number,
    { world: GameWorld; spawnX: number; spawnY: number; returnFromNextX: number; returnFromNextY: number }
  > = new Map();
  public returnOverworldPos: { x: number; y: number } | null = null;
  private openedChestSet: Set<string> = new Set();

  private hudSyncAccum = 0;
  private textIdCounter = 1;
  private projIdCounter = 1;
  private dropIdCounter = 1;
  private knightHealTimer = 0;
  private knightAttackTimers: Map<string, number> = new Map();
  private evilArmyAttackTimers: Map<string, number> = new Map();
  private provokedSpecies: Map<EnemyKind, number> = new Map();
  private goodKingdomRaidTimer = 65;
  private worldPoliticsAccum = 0;
  private battleMaterializeAccum = 0.25;
  private spontaneousDarkAidCooldown = 18;
  private siegeBuildingHitCooldown = 0;
  private livePatrolSpawnTimer = 2.5;
  private towerCooldowns: Map<string, number> = new Map();
  private conditionTickAccum = 0;
  private rejuvenationAccum = 0;
  private paused = false;
  public coopPings: {
    id: string;
    x: number;
    y: number;
    name: string;
    label?: string;
    life: number;
    maxLife: number;
  }[] = [];
  private unsubCoop: (() => void) | null = null;
  private coopPingIdCounter = 1;
  public remoteKingdomCoords: Map<string, { tx: number; ty: number; name: string; ownerName: string }> = new Map();
  private lastPvpAttacker: { peerId: string; name: string; at: number } | null = null;
  private isProcessingRemoteEnemyDeath = false;

  constructor(
    world: GameWorld,
    player: PlayerState,
    settings: GameSettings,
    callbacks: EngineCallbacks,
    initialOpenedChests: string[] = []
  ) {
    this.world = world;
    this.overworldRef = world;
    this.player = player;
    this.settings = settings;
    this.callbacks = callbacks;
    this.openedChestSet = new Set(initialOpenedChests);
    this.player.discoveredDungeonIds = this.player.discoveredDungeonIds ?? [];
    this.player.clearedDungeonIds = this.player.clearedDungeonIds ?? [];
    this.player.discoveredSettlementIds = this.player.discoveredSettlementIds ?? ['sanctuary'];
    this.player.homeSettlementId = this.player.homeSettlementId ?? 'sanctuary';
    this.player.statPoints = this.player.statPoints ?? 0;
    this.player.allocatedStats = this.player.allocatedStats ?? { vit: 0, str: 0, dex: 0, int: 0 };
    this.player.universalSkillPoints = this.player.universalSkillPoints ?? 1;
    this.player.universalSkills = this.player.universalSkills ?? {};
    this.player.activeConditions = this.player.activeConditions ?? [];
    this.player.factions = this.player.factions ?? {
      sanctuary_militia: 10,
      merchant_guild: 0,
      forest_wardens: 5,
      chroniclers: 0,
    };
    this.player.killCountsByKind = this.player.killCountsByKind ?? {};
    this.player.harvestedPropIds = this.player.harvestedPropIds ?? [];
    this.player.evilArmy = this.player.evilArmy ?? [];
    if (this.player.karma === undefined) this.player.karma = 0;
    ensureWorldPolitics(this.player);
    ensureSovereignArmy(this.player);
    syncOwnKingdomBuildings(this.overworldRef, this.player);
    syncForeignCityBuildings(this.overworldRef, this.player);
    this.syncRemoteKingdomsInWorld();
    ensureChunksAround(
      this.world,
      Math.floor(player.x / TILE_SIZE),
      Math.floor(player.y / TILE_SIZE),
      this.getOpenedChestIds()
    );
    this.camX = player.x;
    this.camY = player.y;
    this.currentBiome = this.world.getBiome(Math.floor(player.x / TILE_SIZE), Math.floor(player.y / TILE_SIZE));
    this.currentSettlement = this.getSettlementAt(Math.floor(player.x / TILE_SIZE), Math.floor(player.y / TILE_SIZE));
    this.syncPersonalRetinueUnits();
    this.unsubCoop = btCoop.subscribe((ev) => this.handleCoopEvent(ev));
    this.pushCombatLog('Dobrodružství v Přítmí začíná.', 'system');
  }

  public dispose() {
    if (this.unsubCoop) {
      this.unsubCoop();
      this.unsubCoop = null;
    }
  }

  private handleCoopEvent(ev: CoopIncomingEvent) {
    if (ev.type === 'hit') {
      this.applyRemotePeerHit(ev);
      return;
    }
    if (ev.type === 'fx') {
      if (ev.fxKind === 'slash') {
        this.slashes.push({
          x: ev.x,
          y: ev.y,
          angle: ev.angle,
          radius: ev.radius,
          color: ev.color,
          life: 0.18,
          maxLife: 0.18,
        });
      } else if (ev.fxKind === 'ring') {
        this.slashes.push({
          x: ev.x,
          y: ev.y,
          angle: 0,
          radius: ev.radius,
          color: ev.color,
          life: 0.28,
          maxLife: 0.28,
          isRing: true,
        });
      } else if (ev.fxKind === 'proj') {
        const spd = ev.speed ?? 420;
        this.projectiles.push({
          id: `rfx_${this.projIdCounter++}`,
          fromPlayer: true,
          x: ev.x,
          y: ev.y,
          vx: Math.cos(ev.angle) * spd,
          vy: Math.sin(ev.angle) * spd,
          radius: Math.max(5, Math.min(14, ev.radius)),
          dmg: 0,
          isCrit: false,
          isMagic: true,
          color: ev.color,
          glowColor: ev.color,
          life: 0.85,
          maxLife: 0.85,
          pierce: 0,
          hitIds: new Set(),
        });
      }
      return;
    }
    if (ev.type === 'clock_sync') {
      if (!btCoop.isRoomHost && Math.abs(ev.roomClockSec - this.player.playTimeSec) > 8) {
        this.player.playTimeSec = ev.roomClockSec;
      }
      return;
    }
    if (ev.type === 'enemies_sync') {
      if (btCoop.isRoomHost || this.activeDungeon || ev.worldIndex !== (this.player.worldIndex ?? 0)) return;
      if (Math.abs(ev.roomClockSec - this.player.playTimeSec) > 8) {
        this.player.playTimeSec = ev.roomClockSec;
      }
      const nowMs = performance.now();
      const byId = new Map<string, EnemyEntity>();
      for (const e of this.world.enemies) byId.set(e.id, e);
      for (const [eid, kind, ex, ey, hp, maxHp, facing, state, lvl, isBoss] of ev.list) {
        const existing = byId.get(eid);
        if (existing) {
          existing.syncTargetX = ex;
          existing.syncTargetY = ey;
          existing.lastHostSyncAt = nowMs;
          existing.facing = facing >= 0 ? 1 : -1;
          existing.maxHp = Math.max(1, maxHp);
          existing.hp = Math.max(0, Math.min(existing.maxHp, hp));
          existing.level = Math.max(1, lvl);
          if (Math.hypot(ex - existing.x, ey - existing.y) > 260) {
            existing.x = ex;
            existing.y = ey;
          }
          if (state === 'dead' || hp <= 0) {
            existing.hp = 0;
            existing.state = 'dead';
            existing.respawnTimer = existing.isBoss ? 180 : 26;
          } else if (existing.state === 'dead') {
            existing.state = 'idle';
          }
        } else if (hp > 0 && state !== 'dead' && ENEMY_DEFS[kind]) {
          const spawned = makeEnemyEntity(eid, kind, ex, ey);
          spawned.level = Math.max(1, lvl);
          spawned.maxHp = Math.max(1, maxHp);
          spawned.hp = Math.min(spawned.maxHp, hp);
          spawned.isBoss = isBoss === 1;
          spawned.facing = facing >= 0 ? 1 : -1;
          spawned.syncTargetX = ex;
          spawned.syncTargetY = ey;
          spawned.lastHostSyncAt = nowMs;
          this.world.enemies.push(spawned);
          byId.set(eid, spawned);
        }
      }
      return;
    }
    if (ev.type === 'enemy_dead') {
      let target = this.world.enemies.find((e) => e.id === ev.enemyId) ?? null;
      if (!target) {
        let bestD = 125;
        for (const en of this.world.enemies) {
          if (en.state === 'dead' || en.isPlayerArmyUnit || en.isPlayerGarrison) continue;
          const d = Math.hypot(en.x - ev.x, en.y - ev.y);
          if (d < bestD) {
            bestD = d;
            target = en;
          }
        }
      }
      if (target && target.state !== 'dead') {
        target.hp = 0;
        target.state = 'dead';
        target.respawnTimer = target.isBoss ? 180 : 26;
        this.spawnParticles(target.x, target.y, '#22d3ee', 10, 95, 'hit');
      }
      if (!btCoop.isAtWarWithPeer(ev.peerId) && Math.hypot(this.player.x - ev.x, this.player.y - ev.y) <= 920) {
        const shareXp = Math.max(2, Math.round(ev.xp * 0.7));
        const shareGold = Math.max(1, Math.round(ev.gold * 0.6));
        this.grantXp(shareXp);
        this.player.gold += shareGold;
        this.addFloatingText(this.player.x, this.player.y - 38, `CO-OP +${shareXp} XP · +${shareGold} zl.`, '#22d3ee', 12);
        this.pushCombatLog(`Spojenec ${ev.peerName} porazil ${ev.enemyName} (+${shareXp} XP, +${shareGold} zl.).`, 'xp');
        this.callbacks.onHudSync();
      }
      return;
    }
    if (ev.type === 'pvp_hit') {
      this.lastPvpAttacker = { peerId: ev.attackerPeerId, name: ev.attackerName, at: this.worldTime };
      const kx = Math.cos(ev.angle) * 24;
      const ky = Math.sin(ev.angle) * 24;
      if (!this.collidesWorld(this.player.x + kx, this.player.y + ky, 14)) {
        this.player.x += kx;
        this.player.y += ky;
      }
      const scaledPvpDmg = Math.max(4, Math.round(ev.dmg * 0.55));
      this.addFloatingText(this.player.x, this.player.y - 46, `PVP (${ev.attackerName})`, '#f43f5e', 11);
      this.damagePlayer(scaledPvpDmg, undefined, true);
      return;
    }
    if (ev.type === 'pvp_defeat') {
      if (ev.killerPeerId === btCoop.localPeerId) {
        this.player.gold += ev.bounty;
        sfx.playVictory();
        this.addFloatingText(this.player.x, this.player.y - 44, `PVP VÍTĚZSTVÍ +${ev.bounty} zl.!`, '#fbbf24', 15);
        this.callbacks.onToast(`Porazil jsi hráče ${ev.victimName} v PvP! Odměna +${ev.bounty} zlata.`, 'gold');
        this.pushCombatLog(`Porazil jsi hráče ${ev.victimName} v PvP (+${ev.bounty} zl.).`, 'xp');
        this.callbacks.onHudSync();
      } else if (ev.victimPeerId !== btCoop.localPeerId) {
        this.callbacks.onToast(`${ev.killerName} porazil hráče ${ev.victimName} v PvP!`, 'danger');
      }
      return;
    }
    if (ev.type === 'diplomacy') {
      if (ev.targetPeerId === btCoop.localPeerId) {
        if (ev.mode === 'war') {
          sfx.playBossRoar();
          this.callbacks.onToast(
            `VÁLKA! Hráč ${ev.actorName} ti vyhlásil PvP válku — můžete na sebe útočit a obléhat si hrady!`,
            'danger'
          );
          this.pushCombatLog(`Hráč ${ev.actorName} ti vyhlásil PvP válku!`, 'hurt');
        } else {
          sfx.playPickup();
          this.callbacks.onToast(
            `SPOJENECTVÍ! Hráč ${ev.actorName} obnovil mír a spolupráci.`,
            'gold'
          );
          this.pushCombatLog(`Hráč ${ev.actorName} s tebou uzavřel spojenectví.`, 'system');
        }
      }
      this.callbacks.onHudSync();
      return;
    }
    if (ev.type === 'kingdoms_updated') {
      this.syncRemoteKingdomsInWorld();
      this.callbacks.onHudSync();
      return;
    }
    if (ev.type === 'kingdom_hit') {
      if (ev.targetPeerId === btCoop.localPeerId && this.player.ownKingdom?.owned) {
        if (!this.player.ownKingdom.buildingHealth) this.player.ownKingdom.buildingHealth = {};
        const cur = this.player.ownKingdom.buildingHealth[ev.buildingId] ?? 100;
        const next = Math.max(0, Math.round((cur - ev.pctDmg) * 10) / 10);
        this.player.ownKingdom.buildingHealth[ev.buildingId] = next;
        syncOwnKingdomBuildings(this.overworldRef, this.player);
        btCoop.syncLocalKingdomIfDue(this.player, performance.now(), true);
        sfx.playHit(next <= 0);
        this.callbacks.onToast(
          `POPLACH! Hráč ${ev.attackerName} obléhá tvé království (${Math.round(next)} %)!`,
          'danger'
        );
        this.pushCombatLog(`Hráč ${ev.attackerName} poškodil budovu tvého hradu na ${Math.round(next)} %!`, 'hurt');
        this.callbacks.onHudSync();
      } else {
        const remoteKd = btCoop.remoteKingdoms.get(ev.targetPeerId);
        if (remoteKd) {
          const cur = remoteKd.buildingHealth[ev.buildingId] ?? 100;
          remoteKd.buildingHealth[ev.buildingId] = Math.max(0, Math.round((cur - ev.pctDmg) * 10) / 10);
          this.syncRemoteKingdomsInWorld();
        }
      }
      return;
    }
    if (ev.type === 'ping_beacon') {
      this.coopPings.push({
        id: `cping_${this.coopPingIdCounter++}`,
        x: ev.x,
        y: ev.y,
        name: ev.peerName,
        label: ev.label,
        life: 6.5,
        maxLife: 6.5,
      });
      if (this.coopPings.length > 8) this.coopPings.shift();
      sfx.playPickup();
      const tx = Math.floor(ev.x / TILE_SIZE);
      const ty = Math.floor(ev.y / TILE_SIZE);
      this.callbacks.onToast(
        `${ev.peerName} poslal signál z pozice [${tx}, ${ty}]${ev.label ? `: ${ev.label}` : '!'}`,
        'info'
      );
      this.callbacks.onHudSync();
      return;
    }
    if (ev.type === 'chat') {
      if (!ev.message.isSelf) {
        sfx.playPickup();
        this.callbacks.onToast(`${ev.message.senderName}: ${ev.message.text}`, 'info');
      }
      this.callbacks.onHudSync();
      return;
    }
    if (ev.type === 'peer_connected') {
      const via =
        ev.transport === 'ws'
          ? 'Rychlý WebSocket'
          : ev.transport === 'relay'
            ? 'Online místnost'
            : ev.transport === 'p2p'
              ? 'P2P online'
              : ev.transport === 'bt'
                ? 'Bluetooth'
                : 'lokální lobby';
      sfx.playVictory();
      this.callbacks.onToast(
        `Připojen spoluhráč${ev.peerName ? ` ${ev.peerName}` : ''} (${via})!`,
        'gold'
      );
      this.callbacks.onHudSync();
      return;
    }
    if (ev.type === 'peer_disconnected') {
      this.syncRemoteKingdomsInWorld();
      this.callbacks.onToast(
        `Spoluhráč${ev.peerName ? ` ${ev.peerName}` : ''} se odpojil.`,
        'info'
      );
      this.callbacks.onHudSync();
      return;
    }
    if (ev.type === 'status') {
      this.callbacks.onHudSync();
    }
  }

  public syncRemoteKingdomsInWorld() {
    this.remoteKingdomCoords = syncRemotePeerKingdoms(
      this.overworldRef,
      Array.from(btCoop.remoteKingdoms.values()),
      this.player.ownKingdom?.owned ? this.player.ownKingdom.plotId : undefined
    );
  }

  private applyRemotePeerHit(ev: Extract<CoopIncomingEvent, { type: 'hit' }>) {
    // Visual swing / spell feedback at partner's position
    if (ev.heroClass === 'warrior') {
      this.slashes.push({
        x: ev.fromX,
        y: ev.fromY,
        angle: ev.angle,
        radius: 56,
        color: '#22d3ee',
        life: 0.18,
        maxLife: 0.18,
      });
    } else {
      this.spawnParticles(ev.enemyX, ev.enemyY, ev.isMagic ? '#a78bfa' : '#22d3ee', 6, 80, 'spell');
    }

    // Match exact enemy ID first, or fall back to nearest living enemy within 115px (handles independently generated chunk IDs)
    let target = this.world.enemies.find((e) => e.state !== 'dead' && e.id === ev.enemyId) ?? null;
    if (!target) {
      let bestDist = 115;
      for (const en of this.world.enemies) {
        if (en.state === 'dead' || en.isPlayerArmyUnit || en.isPlayerGarrison) continue;
        const d = Math.hypot(en.x - ev.enemyX, en.y - ev.enemyY);
        if (d < bestDist) {
          bestDist = d;
          target = en;
        }
      }
    }
    if (!target) return;
    // Apply damage with fromRemotePeer = true so we NEVER re-broadcast (loop prevention)
    this.isProcessingRemoteEnemyDeath = true;
    try {
      this.damageEnemy(target, ev.dmg, ev.isCrit, ev.isMagic, true, ev.peerName);
    } finally {
      this.isProcessingRemoteEnemyDeath = false;
    }
  }

  public teleportToCoopPeer(peerId: string): boolean {
    const peer = btCoop.peers.find((p) => p.peerId === peerId);
    if (!peer) return false;
    if (!peer.isSimulated && btCoop.isAtWarWithPeer(peerId)) {
      this.callbacks.onToast(
        'Během PvP války se nemůžeš teleportovat přímo na soupeře! Můžeš vyrazit k jeho hradu.',
        'danger'
      );
      return false;
    }
    const targetWorld = peer.worldIndex ?? 0;
    if ((this.player.worldIndex ?? 0) !== targetWorld) {
      this.travelToWorld(targetWorld);
    }
    const tx = Math.floor(peer.x / TILE_SIZE);
    const ty = Math.floor(peer.y / TILE_SIZE);
    this.fastTravelTo(tx, ty + 1, `K hráči ${peer.name}`);
    return true;
  }

  public teleportToRemoteKingdom(peerId: string): boolean {
    const loc = this.remoteKingdomCoords.get(peerId) ?? btCoop.remoteKingdoms.get(peerId);
    if (!loc) return false;
    if ((this.player.worldIndex ?? 0) !== 0) {
      this.travelToWorld(0);
    }
    this.fastTravelTo(loc.tx, loc.ty + 18, `Ke hradu ${loc.name} (${loc.ownerName})`);
    return true;
  }

  public syncOwnKingdomWorld() {
    syncOwnKingdomBuildings(this.overworldRef, this.player);
    syncForeignCityBuildings(this.overworldRef, this.player);
    this.syncRemoteKingdomsInWorld();
    btCoop.syncLocalKingdomIfDue(this.player, performance.now(), true);
    this.callbacks.onHudSync();
  }

  public syncForeignAndBorderWorld() {
    syncForeignCityBuildings(this.overworldRef, this.player);
    this.updateWorldPoliticsAndBattles(0.05, true);
    this.callbacks.onHudSync();
  }

  public tickPoliticsWhileModalOpen(dtSec: number) {
    if (dtSec <= 0) return;
    const step = Math.min(2.5, dtSec);
    this.player.playTimeSec += step;
    const pTx = Math.floor(this.player.x / TILE_SIZE);
    const pTy = Math.floor(this.player.y / TILE_SIZE);
    const clk = getWorldClock(this.player.playTimeSec);
    const plot = getOwnKingdomPlot(this.player.ownKingdom?.plotId);
    tickWorldPoliticsSimulation(
      this.player,
      step,
      { day: clk.day, timeText: clk.timeText },
      {
        playerTx: pTx,
        playerTy: pTy,
        playerPlotCoords: { tx: plot.tx, ty: plot.ty },
        isKingSlain: (rId) => isKingdomKingSlain(this.player, rId),
        onImportantEvent: (msg, tone) => {
          this.callbacks.onToast(msg, tone);
          this.pushCombatLog(msg, tone === 'danger' ? 'hurt' : 'system');
        },
      }
    );
    syncForeignCityBuildings(this.overworldRef, this.player);
    if (this.player.ownKingdom?.owned) {
      syncOwnKingdomBuildings(this.overworldRef, this.player);
    }
    this.callbacks.onHudSync();
  }

  public getNpcRealm(npc: WorldNPC): KingdomRealmId | null {
    if (npc.role === 'shrine' || npc.role === 'coop_beacon') return null;
    return npc.kingdomId ?? (npc.settlementId === 'svetlohrad' ? 'svetlohrad' : 'lumeria');
  }

  public ensureNpcCombatStats(npc: WorldNPC) {
    if (npc.maxHp && npc.maxHp > 0 && npc.hp !== undefined) return;
    const realm = this.getNpcRealm(npc);
    const tier = realm ? POLITY_META[realm].unitTier : 2;
    let lvl = 16 + tier * 6;
    let maxHp = 280 + tier * 80;
    let dmg = 20 + tier * 7;
    let defense = 14 + tier * 4;
    let isRanged = false;

    if (npc.role === 'knight_captain') {
      lvl = 28 + tier * 10;
      maxHp = 640 + tier * 180;
      dmg = 38 + tier * 12;
      defense = 32 + tier * 7;
    } else if (npc.role === 'guard') {
      lvl = 22 + tier * 8;
      maxHp = 440 + tier * 130;
      dmg = 28 + tier * 9;
      defense = 24 + tier * 6;
    } else if (npc.role === 'blacksmith') {
      lvl = 24 + tier * 8;
      maxHp = 520 + tier * 140;
      dmg = 34 + tier * 10;
      defense = 28 + tier * 6;
    } else if (npc.role === 'herbalist' || npc.role === 'chronicler' || npc.role === 'elder') {
      lvl = 20 + tier * 7;
      maxHp = 330 + tier * 95;
      dmg = 26 + tier * 9;
      defense = 16 + tier * 4;
      isRanged = true;
    } else if (npc.role === 'merchant' || npc.role === 'innkeeper') {
      lvl = 18 + tier * 7;
      maxHp = 360 + tier * 105;
      dmg = 24 + tier * 8;
      defense = 18 + tier * 5;
      isRanged = npc.role === 'merchant';
    }
    npc.level = lvl;
    npc.maxHp = maxHp;
    npc.hp = maxHp;
    npc.dmg = dmg;
    npc.defense = defense;
    npc.isRangedNpc = isRanged;
  }

  private lastAdventurerGuardToastAt = -10;

  public isNpcHostileToPlayer(npc: WorldNPC): boolean {
    if (npc.role === 'shrine' || npc.role === 'coop_beacon') return false;
    if (npc.id === 'npc_king_aldemar' && isKingdomKingSlain(this.player, 'lumeria')) return false;
    if (this.player.slainCivilianNpcIds?.includes(npc.id)) return false;
    const realm = this.getNpcRealm(npc);
    if (this.player.level < 40 && (!realm || POLITY_META[realm].category !== 'evil')) {
      return false;
    }
    if ((npc.provokedUntilSec ?? 0) > this.player.playTimeSec) return true;
    if (!realm) return false;
    const wp = ensureWorldPolitics(this.player);
    const pol = wp.polities[realm];
    if (pol?.conqueredBy === 'player_kingdom') return false;
    if (pol?.conqueredBy && isAtWarWithPlayer(this.player, pol.conqueredBy)) return true;
    const meta = POLITY_META[realm];
    return Boolean(
      isAtWarWithPlayer(this.player, realm) ||
        hasShortTermFactionAggro(this.player, realm) ||
        wp.activeForeignSiege?.realmId === realm ||
        (meta.category === 'neutral' && pol?.neutralityViolatedByPlayer) ||
        (meta.category === 'good' && getKingdomRep(this.player, realm) <= -35)
    );
  }

  public damageWorldNpc(npc: WorldNPC, rawDmg: number, byPlayerSide = true) {
    if (npc.role === 'shrine' || npc.role === 'coop_beacon') return;
    if (this.player.slainCivilianNpcIds?.includes(npc.id)) return;
    const realm = this.getNpcRealm(npc);
    if (byPlayerSide && this.player.level < 40 && (!realm || POLITY_META[realm].category !== 'evil')) {
      if (this.worldTime - this.lastAdventurerGuardToastAt > 2.6) {
        this.lastAdventurerGuardToastAt = this.worldTime;
        this.addFloatingText(npc.x, npc.y - 34, 'Ochrana do 40. úr.', '#93c5fd', 12);
        this.callbacks.onToast(
          'Do 40. úrovně jsi dobrodruh — nemůžeš napadat ani znepřátelit dobrá a neutrální království!',
          'info'
        );
      }
      return;
    }
    this.ensureNpcCombatStats(npc);
    const wasHostile = this.isNpcHostileToPlayer(npc);
    npc.provokedUntilSec = this.player.playTimeSec + 90;

    const wp = ensureWorldPolitics(this.player);
    const clk = getWorldClock(this.player.playTimeSec);

    if (byPlayerSide && realm) {
      if (!this.player.kingdomReputations) {
        this.player.kingdomReputations = { ...DEFAULT_KINGDOM_REPUTATIONS };
      }
      triggerShortTermFactionAggro(this.player, realm, 95);
      for (const other of this.world.enemies) {
        if (other.state !== 'dead' && other.kingdomId === realm && Math.hypot(other.x - npc.x, other.y - npc.y) < 780) {
          other.provoked = true;
          other.aggroRange = Math.max(other.aggroRange, 880);
        }
      }
      for (const otherNpc of this.world.npcs) {
        if (
          otherNpc.id !== npc.id &&
          !this.player.slainCivilianNpcIds?.includes(otherNpc.id) &&
          this.getNpcRealm(otherNpc) === realm &&
          Math.hypot(otherNpc.x - npc.x, otherNpc.y - npc.y) < 420
        ) {
          otherNpc.provokedUntilSec = Math.max(otherNpc.provokedUntilSec ?? 0, this.player.playTimeSec + 95);
        }
      }
      if (!wasHostile) {
        const curTreaty = getDiplomaticTreaty(wp, 'player_kingdom', realm);
        const meta = POLITY_META[realm];
        wp.polities[realm].playerHostileStrikes = (wp.polities[realm].playerHostileStrikes ?? 0) + 1;
        if (curTreaty === 'alliance') {
          setDiplomaticTreaty(wp, 'player_kingdom', realm, 'war');
          setDiplomaticRelation(wp, 'player_kingdom', realm, -90);
          this.player.kingdomReputations[realm] = Math.max(-100, (this.player.kingdomReputations[realm] ?? 0) - 65);
          this.player.karma = Math.max(-100, (this.player.karma ?? 0) - 25);
          pushWorldNews(
            wp,
            'diplomacy',
            `Zrada spojenectví útokem na obyvatele ${meta.shortName}!`,
            `Hráč zaútočil na ${npc.name} v říši svého spojence (${meta.name}). Spojenectví skončilo a vypukla válka!`,
            this.player.playTimeSec,
            clk.day,
            clk.timeText,
            ['player_kingdom', realm]
          );
          this.callbacks.onToast(`ZRADA SPOJENCE! Napadl jsi ${npc.name} (${meta.shortName}) — vypukla válka!`, 'danger');
        } else {
          if (meta.category === 'neutral') {
            wp.polities[realm].neutralityViolatedByPlayer = true;
          }
          this.player.kingdomReputations[realm] = Math.max(-100, (this.player.kingdomReputations[realm] ?? 0) - 16);
          setDiplomaticRelation(wp, 'player_kingdom', realm, getDiplomaticRelation(wp, 'player_kingdom', realm) - 18);
          if (meta.category !== 'evil') {
            this.player.karma = Math.max(-100, (this.player.karma ?? 0) - 8);
          }
          this.callbacks.onToast(`Napadl jsi ${npc.name} — poplach v osadě, stráže i obránci vyrážejí do boje!`, 'danger');
        }
      }
      // Attacking NPCs inside or near a foreign stronghold immediately sounds the castle alarm & launches garrison sorties!
      this.tryEscalateCapitalAlarmAndSiege(realm, npc.x, npc.y);
    }

    const armorFactor = 100 / (100 + (npc.defense ?? 16) * 0.8);
    const dmg = Math.max(3, Math.round(rawDmg * armorFactor));
    npc.hp = Math.max(0, (npc.hp ?? npc.maxHp ?? 280) - dmg);
    npc.hitFlash = 0.22;
    sfx.playHit(false);
    this.spawnParticles(npc.x, npc.y, '#ef4444', 6, 80, 'hit');
    this.addFloatingText(npc.x, npc.y - 32, `-${dmg}`, '#f87171', 13);

    if ((npc.hp ?? 0) <= 0) {
      if (!this.player.slainCivilianNpcIds) this.player.slainCivilianNpcIds = [];
      if (!this.player.slainCivilianNpcIds.includes(npc.id)) {
        this.player.slainCivilianNpcIds.push(npc.id);
      }
      const npcIdx = this.world.npcs.findIndex((n) => n.id === npc.id);
      if (npcIdx >= 0) {
        this.world.npcs.splice(npcIdx, 1);
      }
      const goldDrop = 35 + (npc.level ?? 18) * 3;
      const xpGain = 40 + (npc.level ?? 18) * 4;
      this.lootDrops.push({
        id: `ld_${this.dropIdCounter++}`,
        x: npc.x,
        y: npc.y + 8,
        gold: goldDrop,
        rarity: 'common',
        label: `${goldDrop} zlata`,
        age: 0,
      });
      this.grantXp(xpGain);
      if (realm && POLITY_META[realm].category !== 'evil') {
        this.player.karma = Math.max(-100, (this.player.karma ?? 0) - 14);
        if (!this.player.kingdomReputations) this.player.kingdomReputations = { ...DEFAULT_KINGDOM_REPUTATIONS };
        this.player.kingdomReputations[realm] = Math.max(-100, (this.player.kingdomReputations[realm] ?? 0) - 20);
        pushWorldNews(
          wp,
          'siege',
          `Padl ${npc.name} (${POLITY_META[realm].shortName})!`,
          `V boji padl ${npc.name} (${npc.title}). Smrt NPC je trvalá (-14 Karma, -20 reputace).`,
          this.player.playTimeSec,
          clk.day,
          clk.timeText,
          ['player_kingdom', realm]
        );
      }
      this.spawnParticles(npc.x, npc.y, '#dc2626', 16, 110, 'hit');
      this.pushCombatLog(`Padl ${npc.name} (${npc.title}) — trvalá smrt NPC (+${xpGain} XP, +${goldDrop} zl.).`, 'xp');
      this.callbacks.onToast(`Padl ${npc.name} (${npc.title})! Jeho smrt ve světě je trvalá.`, 'danger');
      this.callbacks.onHudSync();
    }
  }

  /**
   * Authoritative friendly-fire & ally protection rule:
   * - Never allows player (or player projectiles/skills/army) to harm own units, conquered province troops,
   *   active war-help partners, formal allies, or friendly kingdoms not at war with the player!
   */
  public isEntityFriendlyOrProtectedFromPlayer(en: EnemyEntity): boolean {
    if (en.state === 'dead') return true;
    if (en.isBetrayedFormerKnight) return false;
    // 1. Player's own soldiers, garrisons, allied siege reinforcements & dark ally aid
    if (en.isPlayerGarrison || en.isPlayerArmyUnit || en.isAlliedSiegeAid || en.isDarkAllyAid) {
      return true;
    }

    const wp = ensureWorldPolitics(this.player);

    // 2. Active Field Battle war-help protection: NEVER hurt the side you are helping!
    if (en.fieldBattleId && en.kingdomId) {
      const fb = (wp.fieldBattles ?? []).find((b) => b.id === en.fieldBattleId);
      if (fb) {
        if (fb.playerHelpedSide === en.kingdomId) return true;
        // If player hasn't explicitly clicked a side yet, still protect formal allies / player provinces in the clash
        if (
          isPlayerOwnedRealm(wp, en.kingdomId) ||
          getDiplomaticTreaty(wp, 'player_kingdom', en.kingdomId) === 'alliance'
        ) {
          return true;
        }
      }
    }

    // 3. Player-owned conquered kingdom / province units are always your own troops!
    if (en.kingdomId && isPlayerOwnedRealm(wp, en.kingdomId)) {
      return true;
    }

    // 4. Formal Allies and Friendly non-warring kingdoms cannot be attacked by friendly fire!
    if (en.kingdomId) {
      const realm = en.kingdomId;
      const curTreaty = getDiplomaticTreaty(wp, 'player_kingdom', realm);
      const atWar = isAtWarWithPlayer(this.player, realm);
      const shortAggro = hasShortTermFactionAggro(this.player, realm);
      const realmRep = getKingdomRep(this.player, realm);
      const curRel = getDiplomaticRelation(wp, 'player_kingdom', realm);
      const isActiveSiegeTarget = wp.activeForeignSiege?.realmId === realm;

      // Formal Alliance: strictly protected (to fight an ally, first break alliance / declare war in Diplomacy)
      if (curTreaty === 'alliance' && !atWar && !isActiveSiegeTarget) {
        return true;
      }
      // Friendly / Trade / Truce / Peaceful partner not at war and not provoked: protected from friendly fire!
      if (
        !atWar &&
        !isActiveSiegeTarget &&
        !en.provoked &&
        !shortAggro &&
        !en.isBoss &&
        !en.isFloorWarden &&
        (curTreaty === 'trade' || curTreaty === 'truce' || realmRep >= 15 || curRel >= 20)
      ) {
        return true;
      }
    }

    return false;
  }

  public isEnemyHostileToPlayer(en: EnemyEntity): boolean {
    if (en.state === 'dead') return false;
    // Former hired knight betrayed by the player fights relentlessly!
    if (en.isBetrayedFormerKnight) return true;
    // Player's own units, allies, friends not at war, and war-help partners are NEVER hostile to the player!
    if (this.isEntityFriendlyOrProtectedFromPlayer(en)) return false;

    const wp = ensureWorldPolitics(this.player);
    const align = en.alignment ?? (en.temperament === 'neutral' ? 'neutral' : 'evil');
    const speciesProvoked = (this.provokedSpecies.get(en.kind) ?? 0) > this.worldTime;

    // Chapter 32: Surviving defenders of a kingless kingdom remain alive in shock and only fight back if provoked or at active war
    if (en.kingdomId && isKingdomKingSlain(this.player, en.kingdomId)) {
      return Boolean(en.provoked || speciesProvoked || isAtWarWithPlayer(this.player, en.kingdomId));
    }

    const hasKingdom = Boolean(this.player.ownKingdom?.owned);
    const karma = this.player.karma ?? 0;

    // Specific Polity rules (#38A Good, #38B Neutral safe territories, #38C Pact of the Deep)
    if (en.fieldBattleId) {
      const fb = (wp.fieldBattles ?? []).find((b) => b.id === en.fieldBattleId);
      if (fb?.playerHelpedSide && en.kingdomId === fb.playerHelpedSide) {
        return false;
      }
      if (!en.kingdomId) {
        return true;
      }
    }
    if (en.kingdomId) {
      const realm = en.kingdomId;
      const meta = POLITY_META[realm];
      if (this.player.level < 40 && meta.category !== 'evil') {
        return false;
      }
      const polity = wp.polities[realm];
      if (isPlayerOwnedRealm(wp, realm)) {
        return false;
      }
      if (polity?.conqueredBy && polity.conqueredBy !== 'player_kingdom' && isAtWarWithPlayer(this.player, polity.conqueredBy)) {
        return true;
      }
      const realmRep = getKingdomRep(this.player, realm);
      const shortAggro = hasShortTermFactionAggro(this.player, realm);
      const atWar = isAtWarWithPlayer(this.player, realm);

      if (meta.category === 'neutral') {
        // #38B: Neutral factions never attack unprovoked unless player violated their neutrality or declared war
        return Boolean(en.provoked || shortAggro || atWar || polity?.neutralityViolatedByPlayer);
      }
      if (meta.category === 'good') {
        // #38A: Good kingdoms attack if provoked, at war, low reputation, or Světlohrad confronts a dark ruler
        return Boolean(
          en.provoked ||
            speciesProvoked ||
            shortAggro ||
            atWar ||
            realmRep <= -25 ||
            (realm === 'svetlohrad' && hasKingdom && karma <= -35)
        );
      }
      // #38C: Evil faction units — dark bosses are NOT automatically subservient even at Karma -100!
      if (en.isBoss || en.isFloorWarden) {
        if (en.kind === 'boss_malakor') return true;
        return Boolean(en.provoked || shortAggro || atWar || realmRep < 75);
      }
      if (atWar || en.provoked || shortAggro || speciesProvoked) return true;
      if (realmRep >= 10 || (karma <= -20 && realmRep >= -10)) return false;
      return true;
    }

    if (align === 'good') {
      if (this.player.level < 40) return false;
      const realm: KingdomRealmId = 'svetlohrad';
      const realmRep = getKingdomRep(this.player, realm);
      return Boolean(
        en.provoked ||
          speciesProvoked ||
          isAtWarWithPlayer(this.player, realm) ||
          realmRep <= -25 ||
          (hasKingdom && karma <= -35)
      );
    }
    if (en.temperament === 'neutral') {
      return Boolean(en.provoked || speciesProvoked);
    }
    // #38C: Dungeon bosses & Malakor defend their domains even if player has Karma -100!
    if (en.isBoss || en.isFloorWarden) {
      return true;
    }
    // Chapter 30 & #38C: Wild dark creatures tolerate dark-karma player unless provoked
    if (isEvilToleratingPlayer(this.player)) {
      return Boolean(en.provoked || speciesProvoked);
    }
    return true;
  }

  /** Resolves effective graphics tier ('low' | 'medium' | 'high') factoring in Auto mode & Power Saver. */
  public getEffectiveQuality(): 'low' | 'medium' | 'high' {
    if (this.settings.powerSaver) return 'low';
    if (this.settings.graphicsQuality === 'auto') return this.effectiveAutoQuality;
    return this.settings.graphicsQuality;
  }

  private isPropCurrentlyDepleted(propId: string): boolean {
    if (this.player.harvestedPropIds?.includes(propId)) return true;
    const regrowAt = this.player.regrowingProps?.[propId];
    if (regrowAt) {
      const nowSec = Math.floor(Date.now() / 1000);
      if (nowSec < regrowAt) return true;
      delete this.player.regrowingProps![propId];
    }
    return false;
  }

  /**
   * Chapter 27: Master of Resources (Level 40+).
   * Strictly natural harvestable props ONLY — indestructible monuments, walls, shrines & buildings return null.
   */
  private getHarvestInfoForProp(p: WorldProp): {
    itemDefId: string;
    bonusDefId?: string;
    bonusChance?: number;
    label: string;
    color: string;
    toolKind: GatheringToolKind;
    requiredToolTier: number;
    baseTimeSec: number;
    renewable: boolean;
    regrowSec: number;
  } | null {
    switch (p.kind) {
      case 'pine':
      case 'oak':
      case 'birch':
      case 'spruce':
      case 'autumn_tree':
      case 'sapling':
      case 'log':
      case 'fallen_log':
      case 'stump_hollow':
        return {
          itemDefId: 'mat_wood',
          bonusDefId: 'mat_ancient_wood',
          bonusChance: 0.14,
          label: 'Pokácet strom',
          color: '#4ade80',
          toolKind: 'axe',
          requiredToolTier: 1,
          baseTimeSec: 1.35,
          renewable: true,
          regrowSec: 210,
        };
      case 'giant_oak':
      case 'emerald_oak':
      case 'dead_tree':
      case 'dead_cursed':
        return {
          itemDefId: 'mat_ancient_wood',
          bonusDefId: 'mat_wood',
          bonusChance: 0.75,
          label: 'Pokácet prastarý strom',
          color: '#34d399',
          toolKind: 'axe',
          requiredToolTier: 2,
          baseTimeSec: 1.9,
          renewable: true,
          regrowSec: 300,
        };
      case 'clover_rocks':
      case 'moss_boulder':
        return {
          itemDefId: 'mat_stone',
          bonusDefId: 'mat_copper',
          bonusChance: 0.45,
          label: 'Těžit kámen a měď',
          color: '#cbd5e1',
          toolKind: 'pickaxe',
          requiredToolTier: 1,
          baseTimeSec: 1.5,
          renewable: true,
          regrowSec: 240,
        };
      case 'rock_spire':
        return {
          itemDefId: 'mat_silver',
          bonusDefId: 'mat_gold_ore',
          bonusChance: 0.35,
          label: 'Těžit stříbrnou a zlatou žílu',
          color: '#fde047',
          toolKind: 'pickaxe',
          requiredToolTier: 2,
          baseTimeSec: 2.1,
          renewable: false, // Rare vein — permanent exhaustion!
          regrowSec: 0,
        };
      case 'stalagmite_cluster':
        return {
          itemDefId: 'mat_gold_ore',
          bonusDefId: 'mat_rare_mineral',
          bonusChance: 0.45,
          label: 'Těžit vzácné minerály',
          color: '#fb923c',
          toolKind: 'pickaxe',
          requiredToolTier: 3,
          baseTimeSec: 2.4,
          renewable: false, // Permanent rare mineral deposit!
          regrowSec: 0,
        };
      case 'crystal_giant':
        return {
          itemDefId: 'mat_crystal',
          bonusDefId: 'mat_void_crystal',
          bonusChance: 0.5,
          label: 'Těžit vzácný krystal',
          color: '#c084fc',
          toolKind: 'chisel',
          requiredToolTier: 2,
          baseTimeSec: 2.3,
          renewable: false, // Permanent rare crystal cluster!
          regrowSec: 0,
        };
      case 'bush':
      case 'flower_bush':
      case 'fern':
      case 'roses':
      case 'flowers_blue':
      case 'flowers_yellow':
        return {
          itemDefId: 'mat_herb',
          label: 'Sklidit přírodní byliny',
          color: '#86efac',
          toolKind: 'sickle',
          requiredToolTier: 1,
          baseTimeSec: 0.95,
          renewable: true,
          regrowSec: 150,
        };
      case 'mushrooms':
        return {
          itemDefId: 'mat_mushroom',
          label: 'Sesbírat magické houby',
          color: '#a78bfa',
          toolKind: 'sickle',
          requiredToolTier: 1,
          baseTimeSec: 1.0,
          renewable: true,
          regrowSec: 165,
        };
      default:
        return null;
    }
  }

  pushCombatLog(text: string, tone: CombatLogEntry['tone'] = 'system') {
    this.combatLog.unshift({
      id: this.logIdCounter++,
      text,
      tone,
    });
    if (this.combatLog.length > 28) this.combatLog.pop();
  }

  getSettlementAt(tx: number, ty: number): SettlementDef | null {
    if (this.activeDungeon) return null;
    if ((this.player.worldIndex ?? 0) === 0 && isInsideSvetlohrad(tx, ty, 0)) {
      return SETTLEMENTS.find((s) => s.id === 'svetlohrad') ?? null;
    }
    for (const s of SETTLEMENTS) {
      if (s.id === 'svetlohrad') continue;
      const r = s.id === 'sanctuary' || s.id === 'vesperhrad' ? 26 : 15;
      if (Math.hypot(tx - s.tx, ty - s.ty) <= r) {
        return s;
      }
    }
    return null;
  }

  restAtInn(settlementId: string): boolean {
    const s = SETTLEMENTS.find((x) => x.id === settlementId) ?? SETTLEMENTS[0];
    if (this.player.gold < s.innCost) {
      this.callbacks.onToast(`Nedostatek zlata! Odpočinek v hostinci stojí ${s.innCost} zlata.`, 'danger');
      return false;
    }
    this.player.gold -= s.innCost;
    const stats = this.getStats();
    this.player.hp = stats.maxHp;
    this.player.mana = stats.maxMana;
    this.player.buffDmgTimer = Math.max(this.player.buffDmgTimer, 45);
    sfx.playPotion();
    this.spawnParticles(this.player.x, this.player.y, '#4ade80', 18, 100);
    this.addFloatingText(this.player.x, this.player.y - 30, 'PLNĚ OBNOVENO!', '#4ade80', 15);
    this.pushCombatLog(
      `Odpočinek v osadě ${s.name}${s.innCost > 0 ? ` (-${s.innCost} zlata)` : ''}: životy i mana plné.`,
      'system'
    );
    this.callbacks.onToast(`Vyspal ses v osadě ${s.name}. Životy i mana doplněny na 100 %!`, 'gold');
    this.callbacks.onHudSync();
    return true;
  }

  setHomeSettlement(settlementId: string) {
    const s = SETTLEMENTS.find((x) => x.id === settlementId);
    if (!s) return;
    this.player.homeSettlementId = s.id;
    if (!this.player.discoveredSettlementIds?.includes(s.id)) {
      this.player.discoveredSettlementIds = [...(this.player.discoveredSettlementIds ?? []), s.id];
    }
    sfx.playQuestComplete();
    this.pushCombatLog(`Domovské místo nastaveno: ${s.name}.`, 'system');
    this.callbacks.onToast(`Tvé nové domovské místo po pádu je: ${s.name}.`, 'quest');
    this.callbacks.onHudSync();
  }

  getOpenedChestIds(): string[] {
    return Array.from(this.openedChestSet);
  }

  getSaveablePosition(): { x: number; y: number } {
    if (this.activeDungeon && this.returnOverworldPos) {
      return { ...this.returnOverworldPos };
    }
    return { x: this.player.x, y: this.player.y };
  }

  getActiveFloorWarden(): EnemyEntity | null {
    if (!this.activeDungeon) return null;
    return this.world.enemies.find((e) => e.isFloorWarden && e.state !== 'dead' && e.hp > 0) ?? null;
  }

  enterDungeon(def: DungeonDef) {
    if (this.activeDungeon) return;
    // Save exact overworld return point slightly south of portal so player doesn't immediately re-trigger
    this.returnOverworldPos = { x: this.player.x, y: this.player.y + 18 };
    this.activeDungeon = def;
    this.activeDungeonFloor = 1;
    this.dungeonFloorCache.clear();
    if (!this.player.discoveredDungeonIds) this.player.discoveredDungeonIds = [];
    if (!this.player.discoveredDungeonIds.includes(def.id)) {
      this.player.discoveredDungeonIds.push(def.id);
      this.grantXp(60);
    }

    const isThisRealmKingSlain =
      def.id === 'dng_lumeria_citadel'
        ? isKingdomKingSlain(this.player, 'lumeria')
        : isKingdomKingSlain(this.player, 'svetlohrad');

    const gen = generateDungeonInstance(
      def,
      this.getOpenedChestIds(),
      this.player.worldIndex ?? 0,
      1,
      isThisRealmKingSlain
    );
    this.dungeonFloorCache.set(1, {
      world: gen.world,
      spawnX: gen.spawnX,
      spawnY: gen.spawnY,
      returnFromNextX: gen.returnFromNextX ?? gen.spawnX,
      returnFromNextY: gen.returnFromNextY ?? gen.spawnY,
    });
    this.world = gen.world;
    this.player.x = gen.spawnX;
    this.player.y = gen.spawnY;
    this.camX = gen.spawnX;
    this.camY = gen.spawnY;
    this.currentBiome = def.biome;
    this.projectiles = [];
    this.lootDrops = [];
    this.slashes = [];
    this.particles = [];
    this.activeHarvest = null;
    this.nearbyInteractable = null;
    this.activeBoss = null;

    sfx.playBossRoar();
    this.spawnParticles(gen.spawnX, gen.spawnY, def.themeColor, 22, 110);
    const floorMsg = gen.world.dungeonFloorName
      ? `${def.name} — ${gen.world.dungeonFloorName}`
      : `${def.name} (${def.recommendedLevel})`;
    this.callbacks.onToast(`Vstoupil jsi: ${floorMsg}`, 'quest');
    this.callbacks.onHudSync();
  }

  changeDungeonFloor(targetFloor: number, fromAbove: boolean) {
    if (!this.activeDungeon) return;
    const def = this.activeDungeon;
    const total = def.floors ?? 1;
    const clamped = Math.max(1, Math.min(total, targetFloor));

    let entry = this.dungeonFloorCache.get(clamped);
    if (!entry) {
      const isThisRealmKingSlain =
        def.id === 'dng_lumeria_citadel'
          ? isKingdomKingSlain(this.player, 'lumeria')
          : isKingdomKingSlain(this.player, 'svetlohrad');
      const gen = generateDungeonInstance(
        def,
        this.getOpenedChestIds(),
        this.player.worldIndex ?? 0,
        clamped,
        isThisRealmKingSlain
      );
      entry = {
        world: gen.world,
        spawnX: gen.spawnX,
        spawnY: gen.spawnY,
        returnFromNextX: gen.returnFromNextX ?? gen.spawnX,
        returnFromNextY: gen.returnFromNextY ?? gen.spawnY,
      };
      this.dungeonFloorCache.set(clamped, entry);
    }

    this.activeDungeonFloor = clamped;
    this.world = entry.world;
    const tx = fromAbove ? entry.returnFromNextX : entry.spawnX;
    const ty = fromAbove ? entry.returnFromNextY : entry.spawnY;
    this.player.x = tx;
    this.player.y = ty;
    this.camX = tx;
    this.camY = ty;
    this.projectiles = [];
    this.lootDrops = [];
    this.slashes = [];
    this.particles = [];
    this.activeHarvest = null;
    this.nearbyInteractable = null;
    this.activeBoss = null;

    if (clamped === total && !fromAbove) {
      sfx.playBossRoar();
      this.addShake(0.3, 8);
    } else {
      sfx.playPickup();
    }
    this.spawnParticles(tx, ty, clamped === total ? '#ef4444' : '#f59e0b', 24, 120);
    this.callbacks.onToast(
      entry.world.dungeonFloorName ?? `${def.name} · Patro ${clamped}/${total}`,
      clamped === total ? 'danger' : 'quest'
    );
    this.callbacks.onHudSync();
  }

  exitDungeon() {
    if (!this.activeDungeon) return;
    const prevName = this.activeDungeon.name;
    const ret = this.returnOverworldPos ?? SANCTUARY_SPAWN;
    this.activeDungeon = null;
    this.activeDungeonFloor = 1;
    this.dungeonFloorCache.clear();
    this.world = this.overworldRef;
    this.returnOverworldPos = null;
    this.player.x = ret.x;
    this.player.y = ret.y;
    ensureChunksAround(
      this.world,
      Math.floor(ret.x / TILE_SIZE),
      Math.floor(ret.y / TILE_SIZE),
      this.getOpenedChestIds()
    );
    this.camX = ret.x;
    this.camY = ret.y;
    this.currentBiome = this.world.getBiome(Math.floor(ret.x / TILE_SIZE), Math.floor(ret.y / TILE_SIZE));
    this.projectiles = [];
    this.lootDrops = [];
    this.slashes = [];
    this.particles = [];
    this.activeHarvest = null;
    this.nearbyInteractable = null;
    this.activeBoss = null;

    sfx.playPickup();
    this.callbacks.onToast(`Opustil jsi: ${prevName}`, 'info');
    this.callbacks.onHudSync();
  }

  fastTravelTo(tx: number, ty: number, label: string) {
    if (this.activeDungeon) {
      this.activeDungeon = null;
      this.activeDungeonFloor = 1;
      this.dungeonFloorCache.clear();
      this.world = this.overworldRef;
      this.returnOverworldPos = null;
    }
    let destTx = Math.round(tx);
    let destTy = Math.round(ty);
    if ((this.player.worldIndex ?? 0) === 0) {
      const snapped = findNearestOpenOverworldTile(destTx, destTy, 26);
      destTx = snapped.tx;
      destTy = snapped.ty;
    }
    ensureChunksAround(this.world, destTx, destTy, this.getOpenedChestIds());
    if ((this.player.worldIndex ?? 0) === 0) {
      syncForeignCityBuildings(this.world, this.player);
    }
    let wx = destTx * TILE_SIZE + 16;
    let wy = destTy * TILE_SIZE + 16;
    if (this.collidesWorld(wx, wy, 12)) {
      const openSpot = this.findOpenFormationSpot(wx, wy, 0, 8);
      wx = openSpot.x;
      wy = openSpot.y;
    }
    this.player.x = wx;
    this.player.y = wy;
    this.camX = wx;
    this.camY = wy;
    this.currentBiome = this.world.getBiome(Math.floor(wx / TILE_SIZE), Math.floor(wy / TILE_SIZE));
    this.projectiles = [];
    this.lootDrops = [];
    this.slashes = [];
    this.particles = [];
    this.activeHarvest = null;
    this.nearbyInteractable = null;
    this.activeBoss = null;

    // Immediately materialize all nearby clashing battles, expeditions, war fronts & friendly patrols on Frame 1!
    this.updateWorldPoliticsAndBattles(0.05, true);

    this.spawnParticles(wx, wy, '#38bdf8', 18, 95);
    sfx.playCast();
    this.callbacks.onToast(`Rychlé cestování: ${label}`, 'info');
    this.callbacks.onHudSync();
  }

  travelToWorld(targetWorldIndex: number) {
    const safeIdx = Math.max(0, Math.min(REALMS.length - 1, targetWorldIndex));
    const realm = REALMS[safeIdx];
    const prevIdx = this.player.worldIndex ?? 0;

    if (!isWorldUnlocked(this.player, safeIdx)) {
      const prevProg = getWorldConquestProgress(this.player, Math.max(0, safeIdx - 1));
      const prevRealmName = REALMS[Math.max(0, safeIdx - 1)]?.name ?? 'předchozím světě';
      this.callbacks.onToast(
        `Brána do světa ${realm.name} je zamčená! Nejprve dobij všechna království v ${prevRealmName} (${prevProg.conquered}/${prevProg.total}).`,
        'danger'
      );
      return;
    }

    // Save current world's political state before switching so each world tracks its own conquest independently
    if (!this.player.worldPoliticsByWorld) this.player.worldPoliticsByWorld = {};
    if (this.player.worldPolitics) {
      this.player.worldPoliticsByWorld[prevIdx] = this.player.worldPolitics;
    }

    this.activeDungeon = null;
    this.activeDungeonFloor = 1;
    this.dungeonFloorCache.clear();
    this.returnOverworldPos = null;
    this.player.worldIndex = safeIdx;

    if (this.player.worldPoliticsByWorld[safeIdx]) {
      this.player.worldPolitics = this.player.worldPoliticsByWorld[safeIdx];
    } else {
      const freshPol = createInitialWorldPolitics(this.player.playTimeSec ?? 0, safeIdx);
      this.player.worldPolitics = freshPol;
      this.player.worldPoliticsByWorld[safeIdx] = freshPol;
    }
    ensureWorldPolitics(this.player);

    if (!this.player.visitedWorlds) this.player.visitedWorlds = [0];
    if (!this.player.visitedWorlds.includes(safeIdx)) {
      this.player.visitedWorlds.push(safeIdx);
      this.grantXp(220 * (safeIdx + 1));
    }

    const nextWorld = generateWorld(this.getOpenedChestIds(), safeIdx);
    syncOwnKingdomBuildings(nextWorld, this.player);
    syncForeignCityBuildings(nextWorld, this.player);
    this.world = nextWorld;
    this.overworldRef = nextWorld;
    this.player.x = SANCTUARY_SPAWN.x;
    this.player.y = SANCTUARY_SPAWN.y;
    ensureChunksAround(this.world, SANCTUARY_TX, SANCTUARY_TY, this.getOpenedChestIds());
    this.camX = this.player.x;
    this.camY = this.player.y;
    this.currentBiome = this.world.getBiome(SANCTUARY_TX, SANCTUARY_TY);
    this.projectiles = [];
    this.lootDrops = [];
    this.slashes = [];
    this.particles = [];
    this.activeHarvest = null;
    this.nearbyInteractable = null;
    this.activeBoss = null;

    sfx.playLevelUp();
    this.spawnParticles(this.player.x, this.player.y, realm.themeColor, 28, 125);
    const scaleTag = safeIdx === 1 ? ' · Síla 5×' : safeIdx >= 2 ? ' · Síla 10×' : '';
    this.pushCombatLog(`Přechod do světa: ${realm.name} (${realm.recommendedLevel}${scaleTag}).`, 'system');
    this.callbacks.onToast(`Načten svět: ${realm.name} (${realm.recommendedLevel}${scaleTag})!`, 'quest');
    this.callbacks.onAutoSave?.();
    this.callbacks.onHudSync();
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      this.attackHeld = false;
      this.activeHarvest = null;
    }
  }

  invalidateStatsCache() {
    this.cachedStats = null;
    this.cachedStatsAtMs = 0;
  }

  getStats(): ComputedStats {
    const now = performance.now();
    if (this.cachedStats && now - this.cachedStatsAtMs < 75) {
      return this.cachedStats;
    }
    this.cachedStats = computePlayerStats(this.player);
    this.cachedStatsAtMs = now;
    return this.cachedStats;
  }

  addFloatingText(x: number, y: number, text: string, color: string, size = 13) {
    if (!this.settings.showDamageNumbers && /^[+-]?\d+/.test(text)) return;
    this.floatingTexts.push({
      id: `ft_${this.textIdCounter++}`,
      x: x + (Math.random() - 0.5) * 14,
      y,
      vy: -36,
      text,
      color,
      size,
      life: 0.9,
      maxLife: 0.9,
    });
  }

  spawnParticles(
    x: number,
    y: number,
    color: string,
    count = 8,
    speed = 75,
    category: 'general' | 'hit' | 'spell' | 'boss' = 'general'
  ) {
    if (this.settings.enableParticles === false) return;
    if (category === 'hit' && this.settings.enableHitEffects === false) return;
    if (category === 'spell' && this.settings.enableSpellEffects === false) return;

    const effQ = this.getEffectiveQuality();
    const maxCap = this.settings.powerSaver ? 32 : effQ === 'low' ? 48 : effQ === 'medium' ? 96 : 180;
    if (this.particles.length >= maxCap) return;

    let mult = this.settings.powerSaver ? 0.3 : effQ === 'low' ? 0.4 : effQ === 'medium' ? 0.68 : 1;
    if (category === 'boss' && this.settings.bossVisualEffects === 'simplified') {
      mult *= 0.4;
    }
    const n = Math.max(1, Math.min(maxCap - this.particles.length, Math.round(count * mult)));
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      const pooled = this.particlePool.pop();
      if (pooled) {
        pooled.x = x;
        pooled.y = y;
        pooled.vx = Math.cos(ang) * spd;
        pooled.vy = Math.sin(ang) * spd;
        pooled.size = 2 + Math.floor(Math.random() * 3);
        pooled.color = color;
        pooled.life = 0.3 + Math.random() * 0.35;
        pooled.maxLife = 0.65;
        this.particles.push(pooled);
      } else {
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 2 + Math.floor(Math.random() * 3),
          color,
          life: 0.3 + Math.random() * 0.35,
          maxLife: 0.65,
        });
      }
    }
  }

  addShake(duration: number, magnitude: number) {
    if (
      this.settings.screenShake === false ||
      this.settings.powerSaver ||
      this.getEffectiveQuality() === 'low'
    ) {
      return;
    }
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
  }

  addItemToInventory(item: InventoryItem): boolean {
    const def = ITEMS[item.defId];
    if (!def) return false;
    if (def.stackable) {
      const existing = this.player.inventory.find((i) => i.defId === item.defId);
      if (existing) {
        existing.quantity += item.quantity;
        this.checkCollectQuests(item.defId, item.quantity);
        return true;
      }
    }
    // Infinite inventory — never block looting or buying!
    this.player.inventory.push(item);
    this.checkCollectQuests(item.defId, item.quantity);
    return true;
  }

  private checkCollectQuests(itemDefId: string, qtyAdded: number) {
    for (const q of QUESTS) {
      const st = this.player.quests[q.id];
      if (!st || st.status !== 'active') continue;
      if (q.objective.type === 'collect' && q.objective.targetId === itemDefId) {
        st.progress = Math.min(q.objective.required, st.progress + qtyAdded);
        if (st.progress >= q.objective.required) {
          st.status = 'ready';
          sfx.playQuestComplete();
          this.callbacks.onToast(`Úkol splněn k odevzdání: ${q.title}`, 'quest');
        }
      }
    }
  }

  private advanceKillQuests(enemy: EnemyEntity) {
    for (const q of QUESTS) {
      const st = this.player.quests[q.id];
      if (!st || st.status !== 'active') continue;
      const obj = q.objective;
      let matched = false;
      if (obj.type === 'kill_boss' && obj.targetId === enemy.kind) {
        matched = true;
      } else if (obj.type === 'kill') {
        if (obj.targetId === enemy.kind) matched = true;
        if (obj.targetId === 'forest_any' && (enemy.kind === 'wolf' || enemy.kind === 'goblin')) {
          matched = true;
        }
      }
      if (matched) {
        st.progress = Math.min(obj.required, st.progress + 1);
        if (st.progress >= obj.required) {
          st.status = 'ready';
          sfx.playQuestComplete();
          this.callbacks.onToast(`Úkol připraven k odevzdání: ${q.title}`, 'quest');
        }
      }
    }
  }

  private advanceDiscoverQuests(biome: BiomeId) {
    for (const q of QUESTS) {
      const st = this.player.quests[q.id];
      if (!st || st.status !== 'active') continue;
      if (q.objective.type === 'discover' && q.objective.targetId === biome) {
        st.progress = q.objective.required;
        st.status = 'ready';
        sfx.playQuestComplete();
        this.callbacks.onToast(`Úkol splněn: ${q.title} — vyzvedni odměnu v Úkolovníku!`, 'quest');
      }
    }
  }

  grantXp(baseAmount: number) {
    const stats = this.getStats();
    const amount = Math.round(baseAmount * (1 + stats.xpBonus));
    this.player.xp += amount;

    // Class specialization XP (grows active class independently!)
    const clsProg = this.player.classes[this.player.activeClass];
    clsProg.specXp += Math.round(amount * 0.9);

    const prevLevel = this.player.level;
    let leveledUp = false;
    while (this.player.xp >= xpForLevel(this.player.level)) {
      this.player.xp -= xpForLevel(this.player.level);
      this.player.level += 1;
      this.player.statPoints = (this.player.statPoints ?? 0) + 2;
      this.player.universalSkillPoints = (this.player.universalSkillPoints ?? 0) + 1;
      leveledUp = true;
    }

    let specLeveledUp = false;
    while (clsProg.specXp >= xpForSpecLevel(clsProg.specLevel)) {
      clsProg.specXp -= xpForSpecLevel(clsProg.specLevel);
      clsProg.specLevel += 1;
      clsProg.skillPoints += 1;
      specLeveledUp = true;
    }

    if (leveledUp || specLeveledUp) {
      const newStats = computePlayerStats(this.player);
      this.player.hp = newStats.maxHp;
      this.player.mana = newStats.maxMana;
      sfx.playLevelUp();
      this.spawnParticles(this.player.x, this.player.y, '#fbbf24', 20, 120);
      if (leveledUp) {
        this.addFloatingText(this.player.x, this.player.y - 34, `ÚROVEŇ ${this.player.level}! (+2 ATR, +1 DOV)`, '#fbbf24', 15);
        this.pushCombatLog(`Postup na úroveň ${this.player.level}! +2 body atributů a +1 bod univerzální dovednosti.`, 'xp');
        this.callbacks.onToast(`Úroveň ${this.player.level}! (+2 atributy a +1 dovednost AT v Postavě)`, 'gold');
        if (prevLevel < 40 && this.player.level >= 40 && !this.player.level40UnlockShown) {
          this.player.level40UnlockShown = true;
          this.spawnParticles(this.player.x, this.player.y, '#fde047', 40, 165, 'boss');
          this.pushCombatLog(
            'ÉRA VLÁDCE ODEMČENA (Úroveň 40)! Nyní můžeš založit vlastní království, verbovat armádu, zapojit se do Bitev století a dobývat 10 mocností!',
            'xp'
          );
          this.callbacks.onReachLevel40?.();
        }
      }
      if (specLeveledUp) {
        const clsName = HERO_CLASSES[this.player.activeClass].name;
        this.pushCombatLog(`${clsName}: specializace ${clsProg.specLevel} (+1 bod schopností).`, 'xp');
        this.callbacks.onToast(`${clsName} dosáhl specializace ${clsProg.specLevel} (+1 bod schopností)!`, 'quest');
      }
      this.callbacks.onHudSync();
    }
  }

  useQuickPotion(): boolean {
    const idx = this.player.inventory.findIndex(
      (i) => i.defId === this.player.quickPotionSlotDefId || ITEMS[i.defId]?.healHp
    );
    if (idx < 0) {
      this.callbacks.onToast('Nemáš žádný léčivý lektvar!', 'danger');
      return false;
    }
    return this.useInventoryItem(this.player.inventory[idx].uid);
  }

  useInventoryItem(uid: string): boolean {
    const idx = this.player.inventory.findIndex((i) => i.uid === uid);
    if (idx < 0) return false;
    const item = this.player.inventory[idx];
    const def = ITEMS[item.defId];
    if (!def || def.category !== 'consumable') return false;

    const stats = this.getStats();
    let used = false;
    const hasCurableCondition =
      (def.curesConditions || def.curesCategories) &&
      (this.player.activeConditions ?? []).some((c) => {
        const cDef = ACTOR_CONDITIONS[c.id];
        if (!cDef || cDef.isPositive) return false;
        if (def.curesConditions?.includes(c.id)) return true;
        if (def.curesCategories?.includes(cDef.category)) return true;
        return false;
      });

    if (def.healHp) {
      if (this.player.hp < stats.maxHp) {
        this.player.hp = Math.min(stats.maxHp, this.player.hp + def.healHp);
        this.addFloatingText(this.player.x, this.player.y - 24, `+${def.healHp} HP`, '#4ade80', 14);
        this.spawnParticles(this.player.x, this.player.y, '#4ade80', 10, 65);
        used = true;
      } else if (!hasCurableCondition && !def.healMana && !def.appliesCondition && !def.buffType) {
        this.callbacks.onToast('Máš plné životy.', 'info');
        return false;
      }
    }
    if (def.healMana) {
      this.player.mana = Math.min(stats.maxMana, this.player.mana + def.healMana);
      this.addFloatingText(this.player.x, this.player.y - 24, `+${def.healMana} MP`, '#60a5fa', 14);
      this.spawnParticles(this.player.x, this.player.y, '#60a5fa', 10, 65);
      used = true;
    }
    if (def.curesConditions || def.curesCategories) {
      const before = this.player.activeConditions ?? [];
      const after = before.filter((c) => {
        const cDef = ACTOR_CONDITIONS[c.id];
        if (!cDef || cDef.isPositive) return true;
        if (def.curesConditions?.includes(c.id)) return false;
        if (def.curesCategories?.includes(cDef.category)) return false;
        return true;
      });
      if (after.length < before.length) {
        this.player.activeConditions = after;
        this.addFloatingText(this.player.x, this.player.y - 38, 'VYLÉČEN STAV!', '#86efac', 13);
        this.pushCombatLog(`Použil jsi ${def.name}: negativní stav byl odstraněn.`, 'condition');
        used = true;
      }
    }
    if (def.appliesCondition) {
      const cDef = ACTOR_CONDITIONS[def.appliesCondition.id];
      this.player.activeConditions = addConditionToList(
        this.player.activeConditions ?? [],
        def.appliesCondition.id,
        def.appliesCondition.durationSec,
        def.appliesCondition.stacks ?? 1
      );
      if (cDef) {
        this.addFloatingText(this.player.x, this.player.y - 38, cDef.name.toUpperCase(), cDef.color, 13);
        this.pushCombatLog(`Získal jsi stav: ${cDef.name} (${def.appliesCondition.durationSec ?? cDef.defaultDurationSec}s).`, 'condition');
      }
      used = true;
    }
    if (def.buffType === 'dmg' && def.buffDuration) {
      this.player.buffDmgTimer = def.buffDuration;
      this.addFloatingText(this.player.x, this.player.y - 28, '+28% DMG!', '#f97316', 14);
      used = true;
    }

    if (used) {
      sfx.playPotion();
      item.quantity -= 1;
      if (item.quantity <= 0) {
        this.player.inventory.splice(idx, 1);
      }
      this.callbacks.onHudSync();
    }
    return used;
  }

  private getBestAimAngle(): number {
    // If user explicitly aimed with mouse pointer, use it
    if (this.pointerAimWorld) {
      return Math.atan2(this.pointerAimWorld.y - this.player.y, this.pointerAimWorld.x - this.player.x);
    }
    // Smart .io-style auto-aim toward closest living hostile enemy or hostile combatant NPC within 260px
    let bestTarget: { x: number; y: number } | null = null;
    let bestDist = 260;
    for (const en of this.world.enemies) {
      if (
        en.state === 'dead' ||
        en.isPlayerArmyUnit ||
        en.isPlayerGarrison ||
        (en.isDarkAllyAid && !en.provoked)
      ) {
        continue;
      }
      if (!this.isEnemyHostileToPlayer(en) && !en.provoked) continue;
      const d = Math.hypot(en.x - this.player.x, en.y - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        bestTarget = en;
      }
    }
    for (const npc of this.world.npcs) {
      if (!this.isNpcHostileToPlayer(npc)) continue;
      const d = Math.hypot(npc.x - this.player.x, npc.y - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        bestTarget = npc;
      }
    }
    if (bestTarget) {
      return Math.atan2(bestTarget.y - this.player.y, bestTarget.x - this.player.x);
    }
    if (Math.hypot(this.moveInputX, this.moveInputY) > 0.15) {
      return Math.atan2(this.moveInputY, this.moveInputX);
    }
    return this.player.facing >= 0 ? 0 : Math.PI;
  }

  triggerBasicAttack() {
    if (this.paused || this.player.hp <= 0 || this.player.attackTimer > 0) return;
    this.activeHarvest = null;
    const stats = this.getStats();
    const angle = this.getBestAimAngle();
    this.player.aimAngle = angle;
    this.player.facing = Math.cos(angle) >= 0 ? 1 : -1;
    this.player.attackTimer = 1 / Math.max(0.5, stats.attackSpeed);
    this.player.animState = 'attack';
    this.player.animActionTimer = 0.22;

    const cls = this.player.activeClass;
    const prog = this.player.classes[cls];

    if (cls === 'warrior') {
      sfx.playSlash();
      const cleaveBonus = (prog.skillRanks['w_cleave'] ?? 0) * 14;
      const reach = 64 + cleaveBonus;
      this.slashes.push({
        x: this.player.x,
        y: this.player.y,
        angle,
        radius: reach,
        color: '#e2e8f0',
        life: 0.16,
        maxLife: 0.16,
      });
      btCoop.sendCombatFx('slash', this.player.x, this.player.y, angle, reach, '#e2e8f0');
      this.applyMeleeArcDamage(angle, reach, Math.PI * 0.68, 1.0);
    } else if (cls === 'mage') {
      sfx.playCast();
      const { dmg, isCrit } = this.rollDamage(1.0);
      const speed = 380;
      const sx = this.player.x + Math.cos(angle) * 18;
      const sy = this.player.y + Math.sin(angle) * 18;
      this.projectiles.push({
        id: `p_${this.projIdCounter++}`,
        fromPlayer: true,
        x: sx,
        y: sy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 8,
        dmg,
        isCrit,
        isMagic: true,
        color: '#60a5fa',
        glowColor: '#38bdf8',
        life: 0.95,
        maxLife: 0.95,
        pierce: 0,
        hitIds: new Set(),
      });
      btCoop.sendCombatFx('proj', sx, sy, angle, 8, '#60a5fa', speed);
    } else {
      // Archer
      sfx.playBow();
      const { dmg, isCrit } = this.rollDamage(1.0);
      const pierceRank = prog.skillRanks['a_pierce'] ?? 0;
      const speed = 470;
      const sx = this.player.x + Math.cos(angle) * 16;
      const sy = this.player.y + Math.sin(angle) * 16;
      this.projectiles.push({
        id: `p_${this.projIdCounter++}`,
        fromPlayer: true,
        x: sx,
        y: sy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 6,
        dmg,
        isCrit,
        isMagic: false,
        color: '#fcd34d',
        glowColor: '#f59e0b',
        life: 0.85,
        maxLife: 0.85,
        pierce: pierceRank,
        hitIds: new Set(),
      });
      btCoop.sendCombatFx('proj', sx, sy, angle, 6, '#fcd34d', speed);
    }
  }

  triggerSkill1() {
    if (this.paused || this.player.hp <= 0 || this.player.skill1Cd > 0) return;
    const clsDef = HERO_CLASSES[this.player.activeClass];
    const sk = clsDef.skill1;
    if (this.player.mana < sk.manaCost) {
      this.addFloatingText(this.player.x, this.player.y - 28, 'Málo many!', '#60a5fa', 12);
      return;
    }

    this.activeHarvest = null;
    this.player.mana -= sk.manaCost;
    this.player.skill1Cd = sk.cooldown;
    this.player.animState = 'cast';
    this.player.animActionTimer = 0.3;

    const angle = this.getBestAimAngle();
    this.player.aimAngle = angle;
    this.player.facing = Math.cos(angle) >= 0 ? 1 : -1;
    const prog = this.player.classes[this.player.activeClass];

    if (this.player.activeClass === 'warrior') {
      // Kruhové seknutí (360 Whirlwind)
      sfx.playSlash();
      const radius = 92 + (prog.skillRanks['w_cleave'] ?? 0) * 18;
      this.slashes.push({
        x: this.player.x,
        y: this.player.y,
        angle: 0,
        radius,
        color: '#fbbf24',
        life: 0.28,
        maxLife: 0.28,
        isRing: true,
      });
      btCoop.sendCombatFx('ring', this.player.x, this.player.y, 0, radius, '#fbbf24');
      this.applyMeleeArcDamage(0, radius, Math.PI * 2, 2.1);
      this.addShake(0.14, 5);
    } else if (this.player.activeClass === 'mage') {
      // Ohnivá koule (Explosive AoE)
      sfx.playCast();
      const pyroRank = prog.skillRanks['m_pyro'] ?? 0;
      const { dmg, isCrit } = this.rollDamage(2.5 + pyroRank * 0.25);
      const speed = 340;
      const sx = this.player.x + Math.cos(angle) * 20;
      const sy = this.player.y + Math.sin(angle) * 20;
      this.projectiles.push({
        id: `p_${this.projIdCounter++}`,
        fromPlayer: true,
        x: sx,
        y: sy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 13,
        dmg,
        isCrit,
        isMagic: true,
        color: '#f97316',
        glowColor: '#ef4444',
        life: 1.1,
        maxLife: 1.1,
        pierce: 0,
        aoeRadius: 88 + pyroRank * 16,
        hitIds: new Set(),
      });
      btCoop.sendCombatFx('proj', sx, sy, angle, 13, '#f97316', speed);
    } else {
      // Archer: Salva šípů (5 or 7 arrows)
      sfx.playBow();
      const deadeye = prog.skillRanks['a_deadeye'] ?? 0;
      const count = deadeye > 0 ? 7 : 5;
      const spread = 0.56;
      for (let i = 0; i < count; i++) {
        const a = angle - spread / 2 + (spread * i) / (count - 1);
        const { dmg, isCrit } = this.rollDamage(1.15);
        this.projectiles.push({
          id: `p_${this.projIdCounter++}`,
          fromPlayer: true,
          x: this.player.x + Math.cos(a) * 16,
          y: this.player.y + Math.sin(a) * 16,
          vx: Math.cos(a) * 490,
          vy: Math.sin(a) * 490,
          radius: 6,
          dmg,
          isCrit,
          isMagic: false,
          color: '#34d399',
          glowColor: '#10b981',
          life: 0.78,
          maxLife: 0.78,
          pierce: 1 + (prog.skillRanks['a_pierce'] ?? 0),
          hitIds: new Set(),
        });
      }
      btCoop.sendCombatFx('proj', this.player.x + Math.cos(angle) * 16, this.player.y + Math.sin(angle) * 16, angle, 7, '#34d399', 490);
    }
    this.callbacks.onHudSync();
  }

  triggerSkill2() {
    if (this.paused || this.player.hp <= 0 || this.player.skill2Cd > 0) return;
    const clsDef = HERO_CLASSES[this.player.activeClass];
    const sk = clsDef.skill2;
    if (this.player.mana < sk.manaCost) {
      this.addFloatingText(this.player.x, this.player.y - 28, 'Málo many!', '#60a5fa', 12);
      return;
    }

    this.activeHarvest = null;
    this.player.mana -= sk.manaCost;
    this.player.skill2Cd = sk.cooldown;
    this.player.dodgeTimer = 0.36; // brief i-frames
    this.player.animState = 'cast';
    this.player.animActionTimer = 0.28;

    const dirX = Math.hypot(this.moveInputX, this.moveInputY) > 0.1 ? this.moveInputX : this.player.facing;
    const dirY = Math.hypot(this.moveInputX, this.moveInputY) > 0.1 ? this.moveInputY : 0;
    const angle = Math.atan2(dirY, dirX);

    if (this.player.activeClass === 'warrior') {
      // Štítový náraz
      sfx.playSlash();
      this.dashPlayer(angle, 115);
      this.player.buffDefTimer = 5.5;
      this.slashes.push({
        x: this.player.x,
        y: this.player.y,
        angle,
        radius: 76,
        color: '#93c5fd',
        life: 0.24,
        maxLife: 0.24,
        isRing: true,
      });
      btCoop.sendCombatFx('ring', this.player.x, this.player.y, 0, 76, '#93c5fd');
      this.applyMeleeArcDamage(0, 76, Math.PI * 2, 1.45, true);
      this.addFloatingText(this.player.x, this.player.y - 28, 'ŠTÍT +14 OBR!', '#93c5fd', 12);
    } else if (this.player.activeClass === 'mage') {
      // Mrazivá nova + blink back
      sfx.playCast();
      this.slashes.push({
        x: this.player.x,
        y: this.player.y,
        angle: 0,
        radius: 120,
        color: '#67e8f9',
        life: 0.34,
        maxLife: 0.34,
        isRing: true,
      });
      btCoop.sendCombatFx('ring', this.player.x, this.player.y, 0, 120, '#67e8f9');
      for (const en of this.world.enemies) {
        if (en.state === 'dead' || this.isEntityFriendlyOrProtectedFromPlayer(en)) continue;
        const d = Math.hypot(en.x - this.player.x, en.y - this.player.y);
        if (d <= 125 + en.radius) {
          const { dmg, isCrit } = this.rollDamage(1.55);
          this.damageEnemy(en, dmg, isCrit, true);
          en.slowTimer = 3.5;
        }
      }
      const novaRoll = this.rollDamage(1.55);
      this.tryStrikeForeignWorldTargets(this.player.x, this.player.y, 125, novaRoll.dmg);
      this.tryStrikeHostileOnlineTargets(this.player.x, this.player.y, 125, novaRoll.dmg, novaRoll.isCrit, true, angle);
      this.dashPlayer(angle + Math.PI, 85);
      this.spawnParticles(this.player.x, this.player.y, '#67e8f9', 14, 110, 'spell');
    } else {
      // Archer: Úskok stínu
      sfx.playBow();
      this.dashPlayer(angle, 130);
      this.player.buffSpdTimer = 4.2;
      this.player.buffDmgTimer = Math.max(this.player.buffDmgTimer, 4.2);
      this.spawnParticles(this.player.x, this.player.y, '#34d399', 12, 90, 'spell');
      this.addFloatingText(this.player.x, this.player.y - 28, 'STÍNOVÝ ÚSKOK!', '#34d399', 12);
    }
    this.callbacks.onHudSync();
  }

  private dashPlayer(angle: number, dist: number) {
    const steps = 6;
    const stepX = (Math.cos(angle) * dist) / steps;
    const stepY = (Math.sin(angle) * dist) / steps;
    for (let i = 0; i < steps; i++) {
      if (!this.collidesWorld(this.player.x + stepX, this.player.y, 12)) {
        this.player.x += stepX;
      }
      if (!this.collidesWorld(this.player.x, this.player.y + stepY, 12)) {
        this.player.y += stepY;
      }
    }
  }

  triggerInteract() {
    if (this.paused || this.player.hp <= 0) return;
    const target = this.nearbyInteractable;
    if (!target) {
      this.callbacks.onToast('V dosahu není žádný objekt ani NPC.', 'info');
      return;
    }

    if (target.kind === 'border_territory' && target.borderTerritoryId) {
      this.callbacks.onOpenBorderTerritory?.(target.borderTerritoryId);
      return;
    }

    if (target.kind === 'npc' && target.npc) {
      if (this.isNpcHostileToPlayer(target.npc)) {
        this.callbacks.onToast(
          `${target.npc.name} s tebou bojuje! V nepřátelském stavu s ním nelze obchodovat ani mluvit.`,
          'danger'
        );
        return;
      }
      this.callbacks.onOpenNpc(target.npc);
      return;
    }

    if (target.kind === 'signpost' && target.signpost) {
      sfx.playPickup();
      if (this.callbacks.onReadSignpost) {
        this.callbacks.onReadSignpost(target.signpost);
      } else {
        this.callbacks.onToast(`${target.signpost.title}: ${target.signpost.lines.join(' | ')}`, 'info');
      }
      return;
    }

    if (target.kind === 'monument' && target.monument) {
      const m = target.monument;
      sfx.playPickup();
      const plaque: SignpostDef = {
        id: m.id,
        tx: m.tx,
        ty: m.ty,
        title: m.title,
        lines: [m.subtitle, ...m.inscription.split('\n').filter(Boolean)],
      };
      if (this.callbacks.onReadSignpost) {
        this.callbacks.onReadSignpost(plaque);
      } else {
        this.callbacks.onToast(`${m.title}: ${m.inscription}`, 'gold');
      }
      return;
    }

    if (target.kind === 'dungeon_prop' && target.dungeonProp) {
      const dp = target.dungeonProp;
      if (dp.kind === 'healing_fountain') {
        if (dp.used) {
          this.callbacks.onToast('Tento pramen už byl v tomto průchodu vyčerpán.', 'info');
          return;
        }
        dp.used = true;
        const stats = this.getStats();
        this.player.hp = stats.maxHp;
        this.player.mana = stats.maxMana;
        this.player.buffDefTimer = Math.max(this.player.buffDefTimer, 40);
        // Heal surviving hired knights & dark army units (dead units must be purchased anew!)
        for (const hk of this.player.hiredKnights ?? []) {
          const kDef = KNIGHT_DEFS.find((d) => d.id === hk.knightId);
          const kMax = this.getKnightMaxHp(kDef);
          hk.maxHp = kMax;
          hk.hp = kMax;
        }
        for (const u of this.player.evilArmy ?? []) {
          u.hp = u.maxHp;
        }
        sfx.playPotion();
        this.spawnParticles(dp.x, dp.y - 10, '#34d399', 22, 110);
        this.addFloatingText(this.player.x, this.player.y - 30, 'PRAMEN: 100 % HP/MP + PŘEŽIVŠÍ DRUŽINA!', '#34d399', 14);
        this.pushCombatLog('Léčivý pramen obnovil 100 % životů, many i přeživších jednotek družiny!', 'system');
        this.callbacks.onToast('Léčivý pramen uzdravil tebe i přeživší jednotky družiny a posílil obranu na 40 s!', 'gold');
        this.callbacks.onHudSync();
        return;
      }

      if ((dp.kind === 'lore_tablet' || dp.kind === 'ground_paper') && dp.loreId) {
        const entry = LORE_ENTRIES.find((l) => l.id === dp.loreId);
        if (entry) {
          if (!this.player.discoveredLoreIds) this.player.discoveredLoreIds = [];
          const isNew = !this.player.discoveredLoreIds.includes(entry.id);
          if (isNew) {
            this.player.discoveredLoreIds.push(entry.id);
            this.grantFactionDelta('chroniclers', 12);
            this.grantXp(75);
            this.addFloatingText(dp.x, dp.y - 34, '+75 XP (KRONIKA)', '#38bdf8', 13);
            this.pushCombatLog(`Odhalen útržek kroniky: ${entry.title} (+75 XP, +12 Řád kronikářů).`, 'xp');
            // Advance lore hunter quest
            for (const q of QUESTS) {
              const st = this.player.quests[q.id];
              if (!st || st.status !== 'active' || q.objective.type !== 'lore') continue;
              st.progress = Math.min(q.objective.required, this.player.discoveredLoreIds.length);
              if (st.progress >= q.objective.required) {
                st.status = 'ready';
                sfx.playQuestComplete();
                this.callbacks.onToast(`Úkol splněn: ${q.title} — vyzvedni odměnu!`, 'quest');
              }
            }
          }
          dp.used = true;
          sfx.playQuestComplete();
          this.spawnParticles(dp.x, dp.y - 16, '#38bdf8', 16, 95);
          if (this.callbacks.onReadLore) {
            this.callbacks.onReadLore(entry);
          } else {
            this.callbacks.onToast(`${entry.title}: ${entry.text}`, 'quest');
          }
          this.callbacks.onHudSync();
        }
        return;
      }

      if (dp.kind === 'sarcophagus' && !dp.used) {
        dp.used = true;
        const tier = dp.tier ?? 1;
        const gold = 25 * tier + Math.floor(Math.random() * 30 * tier);
        this.player.gold += gold;
        this.addFloatingText(dp.x, dp.y - 24, `+${gold} zlata`, '#fbbf24', 14);
        this.dropLootAt(dp.x, dp.y + 18, generateLootForTier(tier));
        this.spawnParticles(dp.x, dp.y, '#94a3b8', 16, 90);
        // 45% exciting chance to awaken an undead crypt guardian!
        if (Math.random() < 0.45) {
          const guardKind = tier >= 3 ? 'dark_knight' : 'skeleton';
          const guardian = makeEnemyEntity(`wake_${dp.id}`, guardKind, dp.x + 28, dp.y + 16);
          this.world.enemies.push(guardian);
          sfx.playBossRoar();
          this.addShake(0.18, 5);
          this.addFloatingText(dp.x, dp.y - 42, 'KLETBA SARKOFÁGU!', '#f87171', 14);
          this.pushCombatLog(`Otevřen sarkofág (+${gold} zl.) — probudil se ${guardian.name}!`, 'hurt');
          this.callbacks.onToast(`Sarkofág obsahoval poklad, ale probudil strážce: ${guardian.name}!`, 'danger');
        } else {
          sfx.playQuestComplete();
          this.pushCombatLog(`Otevřen sarkofág: +${gold} zlata a poklad.`, 'loot');
          this.callbacks.onToast(`V kamenném sarkofágu jsi objevil ${gold} zlata a výbavu!`, 'gold');
        }
        this.callbacks.onHudSync();
        return;
      }
      return;
    }

    if (target.kind === 'realm_portal' && target.realmPortal) {
      this.travelToWorld(target.realmPortal.targetWorldIndex);
      return;
    }

    if (target.kind === 'dungeon_enter' && target.portal) {
      this.enterDungeon(target.portal.dungeon);
      return;
    }

    if (target.kind === 'dungeon_floor_next' && target.portal) {
      const warden = this.getActiveFloorWarden();
      if (warden) {
        sfx.playBossRoar();
        this.addShake(0.18, 5);
        this.callbacks.onToast(
          `Schody do dalšího patra střeží ${warden.name}! Nejprve poraz strážce patra.`,
          'danger'
        );
        return;
      }
      this.changeDungeonFloor(target.portal.targetFloor ?? this.activeDungeonFloor + 1, false);
      return;
    }

    if (target.kind === 'dungeon_floor_prev' && target.portal) {
      this.changeDungeonFloor(target.portal.targetFloor ?? Math.max(1, this.activeDungeonFloor - 1), true);
      return;
    }

    if (target.kind === 'dungeon_exit') {
      this.exitDungeon();
      return;
    }

    if (target.kind === 'chest' && target.chest && !target.chest.opened) {
      target.chest.opened = true;
      this.openedChestSet.add(target.chest.id);
      const tierBonus = REALMS[this.player.worldIndex ?? 0]?.lootTierBonus ?? 0;
      const treasureRank = this.player.universalSkills?.treasure_hunter ?? 0;
      sfx.playQuestComplete();
      const { gold, items } = rollChestLoot(target.chest.tier, tierBonus, treasureRank);
      this.player.gold += gold;
      this.addFloatingText(target.chest.x, target.chest.y - 22, `+${gold} zlata`, '#fbbf24', 14);

      let bestRarity: Rarity = 'common';
      const rankOrder: Record<Rarity, number> = {
        common: 0,
        uncommon: 1,
        rare: 2,
        epic: 3,
        legendary: 4,
        unique: 5,
      };
      for (let idx = 0; idx < items.length; idx++) {
        const it = items[idx];
        const ang = (idx / Math.max(1, items.length)) * Math.PI * 1.4 - 0.7;
        this.dropLootAt(
          target.chest.x + Math.cos(ang) * 24,
          target.chest.y + 18 + Math.sin(ang) * 14,
          it
        );
        const r = getItemRarity(it);
        if (rankOrder[r] > rankOrder[bestRarity]) bestRarity = r;
      }

      this.spawnParticles(target.chest.x, target.chest.y, RARITY_META[bestRarity].color, bestRarity === 'legendary' || bestRarity === 'unique' ? 32 : 20, 115);
      const rarityNote =
        bestRarity === 'legendary' || bestRarity === 'unique'
          ? ' — LEGENDÁRNÍ NÁLEZ!'
          : bestRarity === 'epic'
            ? ' — EPICKÝ POKLAD!'
            : bestRarity === 'rare'
              ? ' — Vzácná kořist!'
              : '';
      this.pushCombatLog(
        `Otevřena truhla (Stupeň ${target.chest.tier}): +${gold} zl. a ${items.length} předmětů${rarityNote}`,
        'loot'
      );
      this.callbacks.onToast(`Otevřel jsi: ${target.chest.label}! (+${gold} zl.${rarityNote})`, 'gold');
      this.callbacks.onAutoSave?.();
      this.callbacks.onHudSync();
      return;
    }

    if (target.kind === 'resource' && target.resource && target.resource.respawnTimer <= 0) {
      sfx.playGather();
      this.activeHarvest = { node: target.resource, elapsed: 0 };
      return;
    }

    if (target.kind === 'world_prop' && target.worldProp && this.player.level >= 40) {
      const p = target.worldProp;
      const info = this.getHarvestInfoForProp(p);
      if (!info || this.isPropCurrentlyDepleted(p.id)) return;
      const tools = this.player.gatheringTools ?? { axe: 1, pickaxe: 1, sickle: 1, chisel: 1 };
      const playerToolTier = tools[info.toolKind] ?? 1;
      const toolDef = GATHERING_TOOL_DEFS.find((t) => t.kind === info.toolKind);
      if (playerToolTier < info.requiredToolTier) {
        const reqName = toolDef?.tiers[info.requiredToolTier - 1]?.title ?? `Nástroj Úr. ${info.requiredToolTier}`;
        this.callbacks.onToast(
          `Na tuto surovinu potřebuješ: ${reqName} (vylepši nástroj v Kovárně → Mistr surovin)!`,
          'danger'
        );
        return;
      }
      const speedMult = toolDef?.tiers[Math.min(3, Math.max(0, playerToolTier - 1))]?.speedMult ?? 1;
      const duration = Math.max(0.45, info.baseTimeSec * speedMult);
      sfx.playGather();
      this.activePropHarvest = { prop: p, info, elapsed: 0, duration };
      return;
    }
  }

  private rollDamage(multiplier: number): { dmg: number; isCrit: boolean } {
    const stats = this.getStats();
    const isCrit = Math.random() * 100 < stats.critChance;
    const min = stats.dmgMin;
    const max = Math.max(min, stats.dmgMax);
    let dmg = (min + Math.random() * (max - min)) * multiplier;
    if (isCrit) dmg *= stats.critDamage;
    return { dmg: Math.max(1, Math.round(dmg)), isCrit };
  }

  private applyMeleeArcDamage(angle: number, reach: number, arcWidth: number, mult: number, knockback = false) {
    for (const en of this.world.enemies) {
      if (en.state === 'dead' || this.isEntityFriendlyOrProtectedFromPlayer(en)) continue;
      const dx = en.x - this.player.x;
      const dy = en.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > reach + en.radius) continue;
      if (arcWidth < Math.PI * 1.99) {
        let diff = Math.atan2(dy, dx) - angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > arcWidth / 2) continue;
      }
      const { dmg, isCrit } = this.rollDamage(mult);
      this.damageEnemy(en, dmg, isCrit, false);
      if (knockback && dist > 1) {
        const kx = (dx / dist) * 44;
        const ky = (dy / dist) * 44;
        if (!this.collidesWorld(en.x + kx, en.y + ky, en.radius * 0.7)) {
          en.x += kx;
          en.y += ky;
        }
      }
    }

    // Chapter 43, 49 & 51: Allow melee siege strikes on hostile foreign buildings, enemy supply caravans & wartime civilians
    const tipX = this.player.x + Math.cos(angle) * (reach * 0.7);
    const tipY = this.player.y + Math.sin(angle) * (reach * 0.7);
    const { dmg: structDmg, isCrit: structCrit } = this.rollDamage(mult);
    this.tryStrikeForeignWorldTargets(tipX, tipY, reach * 0.85, structDmg);
    this.tryStrikeHostileOnlineTargets(
      arcWidth >= Math.PI * 1.9 ? this.player.x : tipX,
      arcWidth >= Math.PI * 1.9 ? this.player.y : tipY,
      arcWidth >= Math.PI * 1.9 ? reach : reach * 0.88,
      structDmg,
      structCrit,
      false,
      angle
    );
  }

  /** Direct PvP combat against hostile online players and siege hits on rival player kingdoms! */
  private tryStrikeHostileOnlineTargets(
    hitX: number,
    hitY: number,
    radius: number,
    rawDmg: number,
    isCrit: boolean,
    isMagic: boolean,
    angle: number
  ): boolean {
    if (!btCoop.isOnlineConnected || rawDmg <= 0) return false;
    let hitAny = false;
    const myWorldIdx = this.player.worldIndex ?? 0;

    // 1. Rival Online Players in PvP War
    for (const peer of btCoop.peers) {
      if (peer.isSimulated || (peer.worldIndex ?? 0) !== myWorldIdx) continue;
      if (!btCoop.isAtWarWithPeer(peer.peerId)) continue;
      if (Math.hypot(peer.x - hitX, peer.y - hitY) <= radius + 20) {
        btCoop.sendPvpHit(this.player, peer.peerId, rawDmg, isCrit, isMagic, angle);
        sfx.playHit(isCrit);
        this.spawnParticles(peer.x, peer.y, isCrit ? '#fbbf24' : '#f43f5e', isCrit ? 12 : 7, 90, 'hit');
        this.addFloatingText(
          peer.x,
          peer.y - 34,
          isCrit ? `PVP KRIT ${rawDmg}!` : `PVP ${rawDmg}`,
          isCrit ? '#fbbf24' : '#f43f5e',
          isCrit ? 15 : 13
        );
        hitAny = true;
      }
    }

    // 2. Rival Online Player Kingdom Buildings (Siege!)
    if (!this.activeDungeon && myWorldIdx === 0) {
      for (const b of this.world.buildings) {
        if (!b.remoteOwnerPeerId || !b.remoteBuildingId || (b.healthPct ?? 100) <= 0) continue;
        if (!btCoop.isAtWarWithPeer(b.remoteOwnerPeerId)) continue;
        const bRad = Math.max(b.w, b.h) * 0.45;
        if (Math.hypot(b.x - hitX, b.y - hitY) <= radius + bRad) {
          const pctDmg = Math.max(3, Math.min(14, rawDmg / 32));
          btCoop.sendKingdomSiegeHit(this.player, b.remoteOwnerPeerId, b.remoteBuildingId, pctDmg);
          const nextHp = Math.max(0, Math.round(((b.healthPct ?? 100) - pctDmg) * 10) / 10);
          b.healthPct = nextHp;
          const remoteKd = btCoop.remoteKingdoms.get(b.remoteOwnerPeerId);
          if (remoteKd) remoteKd.buildingHealth[b.remoteBuildingId] = nextHp;
          sfx.playHit(nextHp <= 0);
          this.spawnParticles(b.x, b.y, '#fb923c', 9, 90, 'hit');
          this.addFloatingText(
            b.x,
            b.y - b.h * 0.42,
            nextHp <= 0 ? 'HRAD PROLOMEN!' : `OBLÉHÁNÍ -${pctDmg.toFixed(1)} %`,
            nextHp <= 0 ? '#f43f5e' : '#fb923c',
            13
          );
          hitAny = true;
          if (radius < 70) break;
        }
      }
    }

    return hitAny;
  }

  private tryStrikeForeignWorldTargets(hitX: number, hitY: number, radius: number, rawDmg: number): boolean {
    if (this.activeDungeon) return false;
    const wp = ensureWorldPolitics(this.player);
    const clk = getWorldClock(this.player.playTimeSec);
    let hitAny = false;

    // 1. Foreign City Strategic Buildings (#43 & #49: attacking any unconquered foreign stronghold building automatically triggers war & live RPG siege!)
    let bldSyncNeeded = false;
    if (this.player.level >= 40) {
      for (const b of this.world.buildings) {
        if (!b.foreignRealmId || (b.healthPct ?? 100) <= 0) continue;
        if (wp.polities[b.foreignRealmId]?.conqueredBy === 'player_kingdom') continue;
        if (wp.occupiedCities?.[b.foreignRealmId]) continue;

        const bRad = Math.max(b.w, b.h) * 0.46;
        if (Math.hypot(b.x - hitX, b.y - hitY) <= radius + bRad) {
        const wasSiegingThis = wp.activeForeignSiege?.realmId === b.foreignRealmId;
        const pctDmg = Math.max(4.5, Math.min(18, rawDmg / 28));
        // Ensure building is registered in pol.foreignBuildings before applying damage
        if (!wp.foreignBuildings) wp.foreignBuildings = {};
        if (!wp.foreignBuildings[b.id]) {
          syncForeignCityBuildings(this.overworldRef, this.player);
        }
        const res = damageForeignCityBuilding(this.player, b.id, pctDmg, {
          day: clk.day,
          timeText: clk.timeText,
        });
        bldSyncNeeded = true;
        sfx.playHit(res.justDestroyed);
        this.addShake(res.justDestroyed ? 0.18 : 0.07, res.justDestroyed ? 5 : 2.5);
        this.spawnParticles(b.x, b.y, res.justDestroyed ? '#ef4444' : '#fb923c', res.justDestroyed ? 18 : 9, 95, 'hit');
        this.addFloatingText(
          b.x,
          b.y - b.h * 0.42,
          res.justDestroyed ? `ZNIČENO!` : `-${pctDmg.toFixed(1)} % (${Math.round(res.updated?.healthPct ?? 0)} %)`,
          res.justDestroyed ? '#f43f5e' : '#fb923c',
          res.justDestroyed ? 14 : 12
        );
        if (!wasSiegingThis) {
          this.tryEscalateCapitalAlarmAndSiege(b.foreignRealmId, b.x, b.y, true);
        }
        if (res.rulerShouldSally) {
          this.spawnKingdomRulerBoss(b.foreignRealmId);
        }
        if (res.conqueredNow) {
          this.celebratePhysicalKingdomConquest(b.foreignRealmId);
        }
        if (res.consequenceNote) {
          this.callbacks.onToast(
            res.consequenceNote,
            res.conqueredNow || res.gateJustBreached ? 'gold' : 'danger'
          );
          this.pushCombatLog(res.consequenceNote, res.conqueredNow ? 'xp' : 'system');
          this.callbacks.onHudSync();
        }
        hitAny = true;
        if (radius < 70) break;
      }
      }
    }
    if (bldSyncNeeded) {
      syncForeignCityBuildings(this.overworldRef, this.player);
    }

    // 1b. Hostile Border Territory Structures (watchtowers, palisades, border villages) — unlocked at Level 40
    if (this.player.level >= 40) {
      const borderTerritories = getBorderTerritories(this.player);
      for (const b of this.world.buildings) {
        if (!b.borderTerritoryId || (b.healthPct ?? 100) <= 0) continue;
        const bt = borderTerritories.find((t) => t.id === b.borderTerritoryId);
        if (!bt || bt.ownerId === 'player_kingdom') continue;
        const bRad = Math.max(b.w, b.h) * 0.44;
        if (Math.hypot(b.x - hitX, b.y - hitY) <= radius + bRad) {
          const pctDmg = Math.max(2.5, Math.min(15, rawDmg / 48));
          const res = damageBorderTerritoryStructure(this.player, bt.id, pctDmg);
          if (bt.ownerId !== 'monsters' && !isAtWarWithPlayer(this.player, bt.ownerId)) {
            triggerShortTermFactionAggro(this.player, bt.ownerId, 60);
          }
          syncForeignCityBuildings(this.overworldRef, this.player);
          this.spawnParticles(b.x, b.y, '#fb923c', 7, 80, 'hit');
          this.addFloatingText(
            b.x,
            b.y - b.h * 0.42,
            `-${pctDmg.toFixed(1)} % opevnění`,
            res.destroyed ? '#f43f5e' : '#fb923c',
            12
          );
          if (res.destroyed) {
            this.callbacks.onToast(`Opevnění na území „${bt.name}“ bylo zničeno!`, 'gold');
            this.callbacks.onHudSync();
          }
          hitAny = true;
          break;
        }
      }
    }

    // 2. Hostile Supply Caravans (#40 & #51: raid enemy supply wagons for gold & army food!) — unlocked at Level 40
    if (this.player.level >= 40 && wp.caravans) {
      for (let i = wp.caravans.length - 1; i >= 0; i--) {
        const c = wp.caravans[i];
        if (c.ownerId === 'player_kingdom') continue;
        const ownerRealm = c.ownerId as KingdomRealmId;
        if (!isAtWarWithPlayer(this.player, ownerRealm) && (this.player.karma ?? 0) > -35) continue;
        const cx = c.currentTx * TILE_SIZE;
        const cy = c.currentTy * TILE_SIZE;
        if (Math.hypot(cx - hitX, cy - hitY) <= radius + 34) {
          c.hp = Math.max(0, c.hp - Math.max(25, Math.round(rawDmg * 0.8)));
          this.spawnParticles(cx, cy, '#fbbf24', 8, 85, 'hit');
          this.addFloatingText(cx, cy - 28, `Vůz ${c.hp}/${c.maxHp}`, '#fbbf24', 12);
          if (!isAtWarWithPlayer(this.player, ownerRealm)) {
            setDiplomaticTreaty(wp, 'player_kingdom', ownerRealm, 'war');
            setDiplomaticRelation(wp, 'player_kingdom', ownerRealm, -85);
          }
          if (c.hp <= 0) {
            const army = ensureSovereignArmy(this.player);
            this.player.gold += c.goldCargo;
            army.foodStock = Math.min(450, army.foodStock + c.foodCargo);
            this.player.karma = Math.max(-100, (this.player.karma ?? 0) - 10);
            wp.polities[ownerRealm].foodSupply = Math.max(15, wp.polities[ownerRealm].foodSupply - 12);
            pushWorldNews(
              wp,
              'economy',
              `Přepadena zásobovací kolona říše ${POLITY_META[ownerRealm].shortName}!`,
              `Hráč zničil zásobovací vůz „${c.label}“ a ukořistil ${c.goldCargo} zl. a +${c.foodCargo} zásob jídla.`,
              this.player.playTimeSec,
              clk.day,
              clk.timeText,
              ['player_kingdom', ownerRealm]
            );
            this.callbacks.onToast(
              `Zásobovací vůz ukořistěn! +${c.goldCargo} zl. a +${c.foodCargo} zásob jídla pro armádu.`,
              'gold'
            );
            wp.caravans.splice(i, 1);
            this.callbacks.onHudSync();
          }
          hitAny = true;
          break;
        }
      }
    }

    // 3. Universal Mortal & Combatant NPCs (merchants, blacksmiths, innkeepers, captains, guards, townsfolk!)
    const enemyInSwing = this.world.enemies.some(
      (en) => en.state !== 'dead' && this.isEnemyHostileToPlayer(en) && Math.hypot(en.x - hitX, en.y - hitY) <= radius + 42
    );
    for (const npc of [...this.world.npcs]) {
      if (this.player.slainCivilianNpcIds?.includes(npc.id)) continue;
      if (npc.role === 'shrine' || npc.role === 'coop_beacon') continue;
      if (npc.id === 'npc_king_aldemar' && isKingdomKingSlain(this.player, 'lumeria')) continue;
      if (Math.hypot(npc.x - hitX, npc.y - hitY) <= radius + 20) {
        // Avoid accidental friendly-fire on peaceful townsfolk when swinging directly at an active monster
        if (!this.isNpcHostileToPlayer(npc) && enemyInSwing) continue;
        this.damageWorldNpc(npc, rawDmg, true);
        hitAny = true;
      }
    }

    return hitAny;
  }

  private grantFactionDelta(id: 'sanctuary_militia' | 'merchant_guild' | 'forest_wardens' | 'chroniclers', delta: number) {
    if (!this.player.factions) this.player.factions = {};
    this.player.factions[id] = Math.max(-50, Math.min(200, (this.player.factions[id] ?? 0) + delta));
  }

  private tryInflictConditionOnPlayer(condId: ActorConditionId, chance: number, durationSec: number) {
    const def = ACTOR_CONDITIONS[condId];
    if (!def) return;
    const us = this.player.universalSkills ?? {};
    let resist = 0;
    if (def.category === 'mental') resist = (us.strong_mind ?? 0) * 0.15;
    if (def.category === 'physical') resist = (us.enduring_body ?? 0) * 0.15;
    if (def.category === 'blood') resist = (us.pure_blood ?? 0) * 0.15;
    const finalChance = chance * Math.max(0.15, 1 - resist);
    if (Math.random() <= finalChance) {
      this.player.activeConditions = addConditionToList(
        this.player.activeConditions ?? [],
        condId,
        durationSec,
        1
      );
      this.addFloatingText(this.player.x, this.player.y - 46, `${def.shortLabel}!`, def.color, 12);
      this.pushCombatLog(`Zasažen stavem: ${def.name} (${durationSec}s).`, 'condition');
    }
  }

  private damageEnemy(
    en: EnemyEntity,
    rawDmg: number,
    isCrit: boolean,
    isMagic: boolean,
    fromRemotePeer = false,
    remotePeerName?: string
  ) {
    if (en.state === 'dead') return;
    // Strict friendly-fire protection: NEVER harm own soldiers, conquered province guards, war-help partners, formal allies, or friendly kingdoms!
    if (this.isEntityFriendlyOrProtectedFromPlayer(en)) {
      if (!fromRemotePeer && this.worldTime - this.lastAdventurerGuardToastAt > 2.4) {
        this.lastAdventurerGuardToastAt = this.worldTime;
        const isOwn = Boolean(
          en.isPlayerGarrison ||
            en.isPlayerArmyUnit ||
            (en.kingdomId && isPlayerOwnedRealm(ensureWorldPolitics(this.player), en.kingdomId))
        );
        const label = isOwn ? 'Vlastní jednotka!' : 'Spojenec — nelze útočit!';
        this.addFloatingText(en.x, en.y - en.drawSize * 0.72, label, isOwn ? '#38bdf8' : '#34d399', 12);
      }
      return;
    }

    const align = en.alignment ?? (en.temperament === 'neutral' ? 'neutral' : 'evil');
    // Adventurer Era protection (Levels 1-39): cannot damage or antagonize Good or Neutral kingdoms
    if (
      this.player.level < 40 &&
      ((en.kingdomId && POLITY_META[en.kingdomId].category !== 'evil') ||
        (!en.kingdomId && align === 'good'))
    ) {
      if (this.worldTime - this.lastAdventurerGuardToastAt > 2.6) {
        this.lastAdventurerGuardToastAt = this.worldTime;
        this.addFloatingText(en.x, en.y - en.drawSize * 0.7, 'Chráněno do 40. úr.', '#93c5fd', 12);
        this.callbacks.onToast(
          'Do 40. úrovně jsi dobrodruh — nemůžeš napadat ani znepřátelit dobrá a neutrální království!',
          'info'
        );
      }
      return;
    }

    const wp = ensureWorldPolitics(this.player);
    if (!this.player.kingdomReputations) {
      this.player.kingdomReputations = { ...DEFAULT_KINGDOM_REPUTATIONS };
    }
    const hasKingdom = Boolean(this.player.ownKingdom?.owned);
    const karma = this.player.karma ?? 0;

    // #48 & #52: Attacking a dark ally warrior who came to aid the player immediately breaks aid, turns them hostile & hurts their faction reputation!
    if (en.isDarkAllyAid) {
      const allyRealm: KingdomRealmId = en.kingdomId ?? 'demon_wolves';
      const allyMeta = POLITY_META[allyRealm];
      for (const other of this.world.enemies) {
        if (other.state !== 'dead' && other.isDarkAllyAid && (other.kingdomId ?? 'demon_wolves') === allyRealm) {
          other.isDarkAllyAid = false;
          other.provoked = true;
          other.factionBannerLabel = `${allyMeta.shortName} (Zrazeni!)`;
        }
      }
      if (wp.activePlayerSiege && wp.activePlayerSiege.darkAllyFactionId === allyRealm) {
        wp.activePlayerSiege.darkAllyWarriorsRemaining = 0;
      }
      this.player.kingdomReputations[allyRealm] = Math.max(-100, (this.player.kingdomReputations[allyRealm] ?? 0) - 25);
      setDiplomaticRelation(wp, 'player_kingdom', allyRealm, getDiplomaticRelation(wp, 'player_kingdom', allyRealm) - 28);
      triggerShortTermFactionAggro(this.player, allyRealm, 60);
      const clk = getWorldClock(this.player.playTimeSec);
      pushWorldNews(
        wp,
        'diplomacy',
        `Zrada temných spojenců (${allyMeta.shortName})!`,
        `Zaútočil jsi na bojovníka frakce ${allyMeta.name}, který ti přišel na pomoc! Spojenci okamžitě přerušili pomoc a obrátili se proti tobě.`,
        this.player.playTimeSec,
        clk.day,
        clk.timeText,
        ['player_kingdom', allyRealm]
      );
      this.addFloatingText(en.x, en.y - en.drawSize * 0.8, `ZRADA SPOJENCŮ! (${allyMeta.shortName} -25)`, '#f43f5e', 13);
      this.callbacks.onToast(
        `Zasáhl jsi pomocného bojovníka (${allyMeta.shortName})! Přerušili pomoc a stali se nepřáteli!`,
        'danger'
      );
    } else if (en.kingdomId) {
      const realm = en.kingdomId;
      const meta = POLITY_META[realm];
      const polity = wp.polities[realm];
      const curTreaty = getDiplomaticTreaty(wp, 'player_kingdom', realm);
      const clk = getWorldClock(this.player.playTimeSec);

      // #38A & #40: Attacking a formal Ally triggers Alliance Betrayal!
      if (curTreaty === 'alliance') {
        setDiplomaticTreaty(wp, 'player_kingdom', realm, 'war');
        setDiplomaticRelation(wp, 'player_kingdom', realm, -90);
        this.player.kingdomReputations[realm] = Math.max(-100, (this.player.kingdomReputations[realm] ?? 0) - 65);
        this.player.karma = Math.max(-100, karma - 25);
        for (const otherId of ALL_POLITY_IDS) {
          if (otherId !== realm && POLITY_META[otherId].category !== 'evil') {
            setDiplomaticRelation(wp, 'player_kingdom', otherId, getDiplomaticRelation(wp, 'player_kingdom', otherId) - 24);
          }
        }
        pushWorldNews(
          wp,
          'diplomacy',
          `Zrada spojenectví s říší ${meta.shortName}!`,
          `Hráč zákeřně napadl vojáky svého spojence (${meta.name}). Spojenectví bylo okamžitě zrušeno a vypukla válka!`,
          this.player.playTimeSec,
          clk.day,
          clk.timeText,
          ['player_kingdom', realm]
        );
        this.callbacks.onToast(`ZRADA SPOJENECTVÍ! Napadl jsi spojence ${meta.name} — vypukla válka!`, 'danger');
      }

      if (meta.category === 'neutral') {
        // #38B: Violating neutral safe territory turns their guards hostile & blocks neutral trade/refuge!
        const wasViolated = polity.neutralityViolatedByPlayer;
        polity.neutralityViolatedByPlayer = true;
        polity.playerHostileStrikes = (polity.playerHostileStrikes ?? 0) + 1;
        triggerShortTermFactionAggro(this.player, realm, 75);
        en.provoked = true;
        for (const other of this.world.enemies) {
          if (other.state !== 'dead' && other.kingdomId === realm && Math.hypot(other.x - en.x, other.y - en.y) < 420) {
            other.provoked = true;
          }
        }
        const newRep = Math.max(-100, (this.player.kingdomReputations[realm] ?? 0) - 14);
        this.player.kingdomReputations[realm] = newRep;
        const newRel = getDiplomaticRelation(wp, 'player_kingdom', realm) - 16;
        setDiplomaticRelation(wp, 'player_kingdom', realm, newRel);
        if (hasKingdom) this.player.karma = Math.max(-100, (this.player.karma ?? 0) - 8);
        this.addFloatingText(en.x, en.y - en.drawSize * 0.74, `${meta.shortName} ${newRep}`, '#fb923c', 12);
        if ((polity.playerHostileStrikes >= 3 || newRep <= -30 || newRel <= -40) && curTreaty !== 'war') {
          setDiplomaticTreaty(wp, 'player_kingdom', realm, 'war');
          pushWorldNews(
            wp,
            'battle',
            `${meta.name} vyhlásily válku hráči!`,
            `Po útocích na vojáky frakce ${meta.name} klesla reputace na ${newRep} a vypukla otevřená válka.`,
            this.player.playTimeSec,
            clk.day,
            clk.timeText,
            ['player_kingdom', realm]
          );
          this.callbacks.onToast(
            `VYHLÁŠENA VÁLKA! Útočíš na vojáky frakce ${meta.name} (reputace ${newRep}) — nyní jste ve válce!`,
            'danger'
          );
        } else if (!wasViolated) {
          pushWorldNews(
            wp,
            'diplomacy',
            `Narušena neutralita území ${meta.shortName}`,
            `Útok na obránce frakce ${meta.name} vyvolal okamžitý odpor místních stráží a uzavřel bezpečné útočiště.`,
            this.player.playTimeSec,
            clk.day,
            clk.timeText,
            ['player_kingdom', realm]
          );
          this.callbacks.onToast(
            `Napadl jsi vojáka (${meta.name})! Reputace ${newRep} — při dalším zabíjení vypukne VÁLKA!`,
            'danger'
          );
        }
      } else if (meta.category === 'evil') {
        // #38C: Attacking dark faction soldiers alerts nearby comrades, drops dark faction reputation & can trigger open war!
        const alreadyAggro = hasShortTermFactionAggro(this.player, realm);
        const wasProvoked = Boolean(en.provoked);
        en.provoked = true;
        polity.playerHostileStrikes = (polity.playerHostileStrikes ?? 0) + (wasProvoked ? 0 : 1);
        for (const other of this.world.enemies) {
          if (other.state !== 'dead' && other.kingdomId === realm && Math.hypot(other.x - en.x, other.y - en.y) < 420) {
            other.provoked = true;
          }
        }
        this.provokedSpecies.set(en.kind, this.worldTime + 60);
        triggerShortTermFactionAggro(this.player, realm, 60);
        if (!alreadyAggro || !wasProvoked) {
          const newRep = Math.max(-100, (this.player.kingdomReputations[realm] ?? 0) - 8);
          this.player.kingdomReputations[realm] = newRep;
          setDiplomaticRelation(wp, 'player_kingdom', realm, getDiplomaticRelation(wp, 'player_kingdom', realm) - 10);
          this.addFloatingText(en.x, en.y - en.drawSize * 0.76, `ÚTOK NA ${meta.shortName} (${newRep})!`, '#f43f5e', 12);
          if (!alreadyAggro && curTreaty !== 'war') {
            this.callbacks.onToast(
              `Napadl jsi bojovníka ${meta.name} (reputace ${newRep}) — při zabíjení jejich hlídek vypukne VÁLKA!`,
              'danger'
            );
          }
        }
      } else {
        // #38A: Attacking Good kingdom soldiers (Lumeria, Světlohrad, Vardonia) immediately turns patrols hostile, ruins reputation & escalates toward WAR!
        const wasProvoked = Boolean(en.provoked);
        const alreadyAggro = hasShortTermFactionAggro(this.player, realm);
        en.provoked = true;
        for (const other of this.world.enemies) {
          if (other.state !== 'dead' && other.kingdomId === realm && Math.hypot(other.x - en.x, other.y - en.y) < 440) {
            other.provoked = true;
          }
        }
        triggerShortTermFactionAggro(this.player, realm, 75);
        if (!wasProvoked) {
          polity.playerHostileStrikes = (polity.playerHostileStrikes ?? 0) + 1;
          const newRep = Math.max(-100, (this.player.kingdomReputations[realm] ?? 0) - 10);
          this.player.kingdomReputations[realm] = newRep;
          const newRel = getDiplomaticRelation(wp, 'player_kingdom', realm) - 12;
          setDiplomaticRelation(wp, 'player_kingdom', realm, newRel);
          this.player.karma = Math.max(-100, (this.player.karma ?? 0) - 5);
          this.addFloatingText(en.x, en.y - en.drawSize * 0.76, `${meta.shortName} REPUTACE ${newRep}!`, '#f43f5e', 12);
          if (!alreadyAggro && curTreaty !== 'war') {
            this.callbacks.onToast(
              `Zaútočil jsi na vojáka říše ${meta.name}! Hlídka se brání (reputace ${newRep}, při -30 vypukne VÁLKA)!`,
              'danger'
            );
          }
        }
      }
      // Fighting guards right at or inside a foreign capital sounds the stronghold alarm & calls garrison waves!
      this.tryEscalateCapitalAlarmAndSiege(realm, en.x, en.y);
    } else if (en.temperament === 'neutral' && !en.provoked) {
      // Wild neutral creatures only fight back once attacked/provoked by the player!
      en.provoked = true;
      this.addFloatingText(en.x, en.y - en.drawSize * 0.72, 'VYPROVOKOVÁN!', '#fb923c', 12);
      this.pushCombatLog(`${en.name} byl vyprovokován a brání se!`, 'system');
    } else if (align === 'evil' && isEvilToleratingPlayer(this.player)) {
      // Chapter 30 & #38C: Attacking a tolerant wild evil entity provokes IT and its species for 60s
      const alreadyProvoked = (this.provokedSpecies.get(en.kind) ?? 0) > this.worldTime;
      en.provoked = true;
      this.provokedSpecies.set(en.kind, this.worldTime + 60);
      if (!alreadyProvoked) {
        this.player.kingdomReputations.shadow_pact = Math.max(-100, (this.player.kingdomReputations.shadow_pact ?? 0) - 4);
        this.addFloatingText(en.x, en.y - en.drawSize * 0.76, `DRUH VYPROVOKOVÁN (60s)!`, '#f43f5e', 13);
        this.pushCombatLog(`Zasáhl jsi ${en.name} — celý jeho druh po tobě půjde 60 s (Pakt Stínů -4)!`, 'hurt');
        this.callbacks.onToast(`Vyprovokoval jsi druh: ${en.name} — tento druh na tebe bude útočit 60 s!`, 'danger');
      }
    } else if (align === 'good') {
      if (!en.provoked) {
        en.provoked = true;
        for (const other of this.world.enemies) {
          if (other.state !== 'dead' && other.alignment === 'good' && Math.hypot(other.x - en.x, other.y - en.y) < 320) {
            other.provoked = true;
          }
        }
      }
      this.player.kingdomReputations.svetlohrad = Math.max(-100, (this.player.kingdomReputations.svetlohrad ?? 0) - 6);
      if (hasKingdom) {
        this.player.karma = Math.max(-100, karma - 5);
      }
    }
    const stats = this.getStats();
    const enDef = ENEMY_DEFS[en.kind];
    let dmg = 1;
    let attackerAC = stats.hitChance + (isMagic ? 12 : 0) + 28;
    let targetBC = en.blockChance ?? enDef?.blockChance ?? 14;
    const uniques = getActiveUniqueEffects(this.player);

    if (fromRemotePeer) {
      // Remote partner already rolled accuracy & armor mitigation — apply exact synced hit without double reduction
      dmg = Math.max(1, Math.round(rawDmg));
    } else {
      // Level-gap resistance: fighting enemies far above your level increases their evasion & glancing defense!
      const lvlGap = Math.max(0, en.level - this.player.level);
      // Authentic Andor's Trail arctangent sigmoid hit formula: AC - BC
      targetBC = (en.blockChance ?? enDef?.blockChance ?? 14) + Math.min(36, Math.round(lvlGap * 0.65));
      const effectiveHit = Math.round(computeAtHitChance(attackerAC, targetBC));
      if (Math.random() * 100 > effectiveHit) {
        this.addFloatingText(en.x, en.y - en.drawSize * 0.48, 'VEDLE!', '#94a3b8', 12);
        this.pushCombatLog(`Minul jsi: ${en.name} (${effectiveHit}% zásah, AC ${Math.round(attackerAC)} vs BC ${targetBC}).`, 'miss');
        return;
      }

      let finalRaw = rawDmg;
      if (en.isBoss && uniques.has('dusk_wrath')) {
        finalRaw = Math.round(finalRaw * 1.3);
      }
      if (en.kingdomId) {
        const spyMult = getActiveSpyDamageBonus(this.player, en.kingdomId);
        if (spyMult > 1) finalRaw = Math.round(finalRaw * spyMult);
      }

      // Asymptotic armor mitigation + level-gap glancing reduction so Lv 100 Malakor demands true endgame power!
      const armorFactor = 100 / (100 + en.defense * (isMagic ? 0.65 : 1.05));
      const glanceFactor = lvlGap > 4 ? Math.max(0.24, 1 - (lvlGap - 4) * 0.011) : 1;
      dmg = Math.max(2, Math.round(finalRaw * armorFactor * glanceFactor));
    }

    en.hp -= dmg;
    en.hitFlash = 0.16;
    sfx.playHit(isCrit);

    // Sync local player hits directly over P2P DataChannel (never echo remote hits!)
    if (!fromRemotePeer && !en.isPlayerGarrison && !en.isPlayerArmyUnit) {
      btCoop.sendCombatHit(
        this.player,
        en.id,
        en.x,
        en.y,
        dmg,
        isCrit,
        isMagic,
        Math.atan2(en.y - this.player.y, en.x - this.player.x)
      );
    }

    if (!fromRemotePeer && uniques.has('frost_edge')) {
      en.slowTimer = Math.max(en.slowTimer, 2.2);
    }
    if (!fromRemotePeer && uniques.has('mana_surge')) {
      this.player.mana = Math.min(stats.maxMana, this.player.mana + 4);
    }
    if (!fromRemotePeer && stats.lifesteal > 0) {
      const heal = Math.max(1, Math.round(dmg * stats.lifesteal));
      this.player.hp = Math.min(stats.maxHp, this.player.hp + heal);
    }

    // Authentic Andor's Trail on-hit condition triggers from Universal Skills!
    const us = this.player.universalSkills ?? {};
    if (!fromRemotePeer && isCrit && (us.internal_bleeding_skill ?? 0) > 0) {
      if (Math.random() < (us.internal_bleeding_skill ?? 0) * 0.1) {
        en.activeConditions = addConditionToList(en.activeConditions ?? [], 'internal_bleeding', 9, 1);
        this.addFloatingText(en.x, en.y - en.drawSize * 0.62, 'V.KRV!', '#b91c1c', 11);
        this.pushCombatLog(`${en.name} trpí Vnitřním krvácením!`, 'condition');
      }
    }
    const overMatch = attackerAC - targetBC >= 50;
    if (!fromRemotePeer && overMatch && (us.fracture_skill ?? 0) > 0 && Math.random() < (us.fracture_skill ?? 0) * 0.08) {
      en.activeConditions = addConditionToList(en.activeConditions ?? [], 'fracture', 9, 1);
      en.defense = Math.max(0, en.defense - 1);
      this.addFloatingText(en.x, en.y - en.drawSize * 0.62, 'ZLOMENINA!', '#fb923c', 11);
      this.pushCombatLog(`Zlomenina u ${en.name} (snížená obrana).`, 'condition');
    }
    if (!fromRemotePeer && overMatch && (us.concussion_skill ?? 0) > 0 && Math.random() < (us.concussion_skill ?? 0) * 0.07) {
      en.activeConditions = addConditionToList(en.activeConditions ?? [], 'concussion', 6, 1);
      en.slowTimer = Math.max(en.slowTimer, 2.5);
      en.blockChance = Math.max(0, (en.blockChance ?? 14) - 5);
      this.addFloatingText(en.x, en.y - en.drawSize * 0.62, 'OTŘES!', '#a855f7', 11);
      this.pushCombatLog(`${en.name} byl otřesen přesnou ranou!`, 'condition');
    }

    // Chain lightning on crit unique effect (NEVER arcs to allies, friends, or own units!)
    if (!fromRemotePeer && isCrit && uniques.has('chain_bolt')) {
      const other = this.world.enemies.find(
        (o) =>
          o.id !== en.id &&
          o.state !== 'dead' &&
          !this.isEntityFriendlyOrProtectedFromPlayer(o) &&
          Math.hypot(o.x - en.x, o.y - en.y) < 150
      );
      if (other) {
        if (other.temperament === 'neutral' && !other.provoked) {
          other.provoked = true;
          this.addFloatingText(other.x, other.y - other.drawSize * 0.72, 'VYPROVOKOVÁN!', '#fb923c', 12);
        }
        other.hp -= Math.round(dmg * 0.55);
        other.hitFlash = 0.14;
        this.addFloatingText(other.x, other.y - 26, `⚡${Math.round(dmg * 0.55)}`, '#38bdf8', 13);
        this.spawnParticles(other.x, other.y, '#38bdf8', 7, 90, 'spell');
        if (other.hp <= 0) this.handleEnemyDeath(other);
      }
    }

    if (fromRemotePeer) {
      this.addFloatingText(
        en.x,
        en.y - en.drawSize * 0.52,
        isCrit ? `KRIT ${dmg} (${remotePeerName ?? 'Co-op'})` : `${dmg} (${remotePeerName ?? 'Co-op'})`,
        '#22d3ee',
        isCrit ? 14 : 12
      );
      this.pushCombatLog(
        `Spoluhráč ${remotePeerName ?? 'Co-op'} zasáhl ${en.name}: ${dmg} poškození.`,
        'hit'
      );
    } else {
      this.addFloatingText(
        en.x,
        en.y - en.drawSize * 0.45,
        isCrit ? `KRIT ${dmg}!` : `${dmg}`,
        isCrit ? '#fbbf24' : isMagic ? '#7dd3fc' : '#f8fafc',
        isCrit ? 16 : 13
      );
      this.pushCombatLog(
        isCrit ? `Kritický zásah ${en.name}: ${dmg} poškození!` : `Zásah ${en.name}: ${dmg} poškození.`,
        isCrit ? 'crit' : 'hit'
      );
    }
    this.spawnParticles(en.x, en.y, fromRemotePeer ? '#22d3ee' : isCrit ? '#fbbf24' : '#ef4444', isCrit ? 10 : 5, 85, 'hit');
    if (!fromRemotePeer && isCrit) this.addShake(0.08, 3);

    if (en.hp <= 0) {
      this.handleEnemyDeath(en);
      this.rallyNearbyPlayerUnits(en.x, en.y);
    } else {
      this.maybeTriggerEnemyMoraleRout(en);
    }
  }

  private handleEnemyDeath(en: EnemyEntity) {
    en.hp = 0;
    en.state = 'dead';
    en.respawnTimer = en.isBoss ? 180 : 26;
    if (!this.isProcessingRemoteEnemyDeath && btCoop.isOnlineConnected) {
      btCoop.sendEnemyKilled(this.player, en);
    }
    this.player.killsTotal += 1;
    if (!this.player.killCountsByKind) this.player.killCountsByKind = {};
    this.player.killCountsByKind[en.kind] = (this.player.killCountsByKind[en.kind] ?? 0) + 1;

    // Universal Andor's Trail kill-trigger skills
    const stats = this.getStats();
    const us = this.player.universalSkills ?? {};
    const corpseRank = us.corpse_eater ?? 0;
    if (corpseRank > 0) {
      const heal = corpseRank * 10;
      this.player.hp = Math.min(stats.maxHp, this.player.hp + heal);
      this.addFloatingText(this.player.x, this.player.y - 26, `+${heal} HP`, '#4ade80', 11);
    }
    const cleaveRank = us.cleave ?? 0;
    if (cleaveRank > 0) {
      const mpGain = cleaveRank * 8;
      this.player.mana = Math.min(stats.maxMana, this.player.mana + mpGain);
      this.player.buffSpdTimer = Math.max(this.player.buffSpdTimer, 1.8 + cleaveRank * 0.4);
    }

    // Kill-Streak Combat Combo (+10% XP per stack up to +50%)
    this.comboCount = this.comboTimer > 0 ? Math.min(12, this.comboCount + 1) : 1;
    this.comboTimer = 7.0;
    const comboBonusMult = 1 + Math.min(0.5, Math.max(0, this.comboCount - 1) * 0.1);

    const def = ENEMY_DEFS[en.kind];
    // Reward pushing into higher-level zones/camps/dungeons & taper XP from trivial low-level mobs!
    const lvlDiff = en.level - this.player.level;
    const levelXpMult =
      lvlDiff > 0
        ? Math.min(1.85, 1 + lvlDiff * 0.045)
        : Math.max(0.25, 1 + lvlDiff * 0.09);
    const baseXp = en.xpReward || def.xpReward;
    const xpGain = Math.max(4, Math.round(baseXp * comboBonusMult * levelXpMult));
    this.grantXp(xpGain);
    this.addFloatingText(en.x, en.y - en.drawSize * 0.65, `+${xpGain} XP`, '#38bdf8', 13);
    if (this.comboCount >= 2) {
      this.addFloatingText(
        this.player.x,
        this.player.y - 46,
        `KOMBO ×${this.comboCount}!`,
        '#fbbf24',
        14
      );
    }

    const treasureRank = us.treasure_hunter ?? 0;
    const baseGold = def.goldMin + Math.floor(Math.random() * (def.goldMax - def.goldMin + 1));
    const goldScale = en.isFloorWarden ? 2.4 : en.isChampion ? 1.85 : 1 + Math.max(0, en.level - def.level) * 0.03;
    const gold = Math.round(baseGold * goldScale * (1 + treasureRank * 0.1));
    this.pushCombatLog(
      `Poražen ${en.name} (+${xpGain} XP, +${gold} zl.${this.comboCount >= 2 ? `, kombo ×${this.comboCount}` : ''}).`,
      'xp'
    );
    this.lootDrops.push({
      id: `ld_${this.dropIdCounter++}`,
      x: en.x + (Math.random() - 0.5) * 20,
      y: en.y + (Math.random() - 0.5) * 20,
      gold,
      rarity: 'common',
      label: `${gold} zlata`,
      age: 0,
    });

    // Faction reputation from slaying biome threats
    if (en.kind === 'wolf' || en.kind === 'goblin' || en.kind === 'bandit' || en.kind === 'venom_snake') {
      this.grantFactionDelta('forest_wardens', en.isBoss ? 12 : 1);
    }
    if (
      en.kind === 'skeleton' ||
      en.kind === 'skeleton_archer' ||
      en.kind === 'cultist' ||
      en.kind === 'ruin_ogre' ||
      en.kind === 'wraith' ||
      en.kind === 'gargoyle' ||
      en.kind === 'crystal_elemental' ||
      en.kind === 'dark_knight' ||
      en.kind === 'lava_imp' ||
      en.kind === 'hellhound' ||
      en.kind === 'dusk_lich' ||
      en.kind === 'ash_wyvern' ||
      en.kind === 'obsidian_sentinel' ||
      en.kind === 'blood_templar' ||
      en.kind === 'crimson_executioner' ||
      en.kind === 'ash_colossus' ||
      en.kind === 'dusk_inquisitor' ||
      en.kind === 'soul_reaper' ||
      en.kind === 'abyssal_knight' ||
      en.kind === 'void_seraph'
    ) {
      this.grantFactionDelta('sanctuary_militia', en.isBoss ? 15 : 2);
    }
    if (en.isBoss) this.grantFactionDelta('chroniclers', 10);

    if (def.guaranteedDropId) {
      this.dropLootAt(en.x, en.y + 12, createInventoryItem(def.guaranteedDropId, 1));
    }

    // Authentic Andor's Trail kill-time Monster DropList evaluation!
    const dropResults = rollMonsterDropList(en.kind, this.player);
    dropResults.forEach((res, idx) => {
      const ang = (idx / Math.max(1, dropResults.length)) * Math.PI * 2;
      this.dropLootAt(
        en.x + Math.cos(ang) * 18,
        en.y + Math.sin(ang) * 14,
        res.item
      );
      if (res.isRare) {
        const iDef = ITEMS[res.item.defId];
        if (iDef) {
          this.pushCombatLog(`Vzácný drop z tabulky: ${iDef.name}!`, 'loot');
        }
      }
    });

    // Percentage-based Rarity Loot System (Common / Uncommon / Rare / Epic / Legendary!)
    const sourceKind: LootSourceKind =
      en.kind === 'boss_malakor'
        ? 'malakor'
        : en.isFloorWarden
          ? 'warden'
          : en.isBoss
            ? 'boss'
            : en.isChampion
              ? 'elite'
              : 'mob';
    const tier: 1 | 2 | 3 | 4 =
      def.biome === 'citadel' || en.level >= 45
        ? 4
        : def.biome === 'caverns' || en.level >= 24
          ? 3
          : def.biome === 'ruins' || en.level >= 10
            ? 2
            : 1;
    const table = LOOT_RARITY_TABLES[sourceKind];
    const rollCount = sourceKind === 'malakor' ? 3 : sourceKind === 'boss' || sourceKind === 'warden' ? 2 : 1;
    const dropProb = (table.dropChancePct / 100) * (1 + treasureRank * 0.08);
    for (let dIdx = 0; dIdx < rollCount; dIdx++) {
      if (dIdx === 0 ? Math.random() <= Math.min(1, dropProb) : true) {
        const rolledItem = generateLootForTier(tier, this.player.worldIndex ?? 0, sourceKind, treasureRank);
        const ang = (dIdx / Math.max(1, rollCount)) * Math.PI * 2 + 0.5;
        this.dropLootAt(en.x + Math.cos(ang) * 20, en.y + Math.sin(ang) * 16, rolledItem);
        const r = getItemRarity(rolledItem);
        const iDef = ITEMS[rolledItem.defId];
        if (iDef && (r === 'rare' || r === 'epic' || r === 'legendary')) {
          const rLabel = RARITY_META[r].label.toUpperCase();
          this.pushCombatLog(`${rLabel} DROP z ${en.name}: ${iDef.name}!`, 'loot');
          if (r === 'legendary' || r === 'epic') {
            this.addFloatingText(en.x, en.y - 46 - dIdx * 16, `${rLabel}: ${iDef.name}!`, RARITY_META[r].color, r === 'legendary' ? 15 : 13);
            if (r === 'legendary') {
              this.callbacks.onToast(`LEGENDÁRNÍ KOŘIST: ${iDef.name} (${en.name})!`, 'gold');
            }
          }
        }
      }
    }

    this.spawnParticles(en.x, en.y, en.isBoss ? '#fbbf24' : '#dc2626', en.isBoss ? 32 : 14, 130);
    this.advanceKillQuests(en);

    // Chapter 29 & #39: Separate Personal Karma, Faction Reputations & Synchronized Expedition Casualties (#53)
    const wp = ensureWorldPolitics(this.player);
    this.syncOnScreenUnitCasualty(en, true);
    if (!this.player.kingdomReputations) {
      this.player.kingdomReputations = { ...DEFAULT_KINGDOM_REPUTATIONS };
    }
    const killedCategory = en.kingdomId
      ? POLITY_META[en.kingdomId].category
      : en.alignment === 'good'
        ? 'good'
        : en.alignment === 'neutral'
          ? 'neutral'
          : 'evil';

    if (killedCategory === 'good') {
      const isRoyalMonarch = en.kind === 'boss_aurelius' || en.kind === 'boss_aldemar';
      const targetRealm: KingdomRealmId = en.kingdomId ?? 'svetlohrad';
      const kLoss = isRoyalMonarch ? 40 : en.isBoss ? 20 : 10;
      const repLoss = isRoyalMonarch ? 50 : en.isBoss ? 25 : 18;
      const darkGain = isRoyalMonarch ? 26 : en.isBoss ? 12 : 5;
      const newRep = Math.max(-100, (this.player.kingdomReputations[targetRealm] ?? 0) - repLoss);
      this.player.kingdomReputations[targetRealm] = newRep;
      const newRel = getDiplomaticRelation(wp, 'player_kingdom', targetRealm) - Math.round(repLoss * 1.1);
      setDiplomaticRelation(wp, 'player_kingdom', targetRealm, newRel);
      for (const allyId of ['lumeria', 'svetlohrad', 'vardonia'] as KingdomRealmId[]) {
        if (allyId !== targetRealm) {
          this.player.kingdomReputations[allyId] = Math.max(
            -100,
            (this.player.kingdomReputations[allyId] ?? 0) - Math.round(repLoss * 0.25)
          );
        }
      }
      // #38C: Slaying warriors of Light earns respect across Pact of the Deep factions
      this.player.kingdomReputations.shadow_pact = Math.min(100, (this.player.kingdomReputations.shadow_pact ?? -15) + darkGain);
      this.player.kingdomReputations.demon_wolves = Math.min(100, (this.player.kingdomReputations.demon_wolves ?? -10) + Math.max(3, Math.round(darkGain * 0.8)));
      this.player.kingdomReputations.eldervar = Math.min(100, (this.player.kingdomReputations.eldervar ?? -20) + Math.max(2, Math.round(darkGain * 0.7)));
      this.player.karma = Math.max(-100, (this.player.karma ?? 0) - kLoss);
      const realmMeta = POLITY_META[targetRealm];
      this.addFloatingText(
        this.player.x,
        this.player.y - 54,
        `KARMA -${kLoss} · ${realmMeta.shortName.toUpperCase()} -${repLoss} (${newRep})`,
        '#f43f5e',
        12
      );
    } else if (killedCategory === 'neutral' && en.kingdomId) {
      const targetRealm = en.kingdomId;
      const newRep = Math.max(-100, (this.player.kingdomReputations[targetRealm] ?? 0) - 18);
      this.player.kingdomReputations[targetRealm] = newRep;
      setDiplomaticRelation(wp, 'player_kingdom', targetRealm, getDiplomaticRelation(wp, 'player_kingdom', targetRealm) - 18);
      this.player.karma = Math.max(-100, (this.player.karma ?? 0) - 10);
      this.addFloatingText(
        this.player.x,
        this.player.y - 54,
        `${POLITY_META[targetRealm].shortName.toUpperCase()} -18 (${newRep})`,
        '#fb923c',
        12
      );
    } else if (killedCategory === 'evil' && (en.isBoss || en.isChampion || en.kingdomId)) {
      if (en.kingdomId) {
        const loss = en.isBoss ? 24 : 15;
        const newRep = Math.max(-100, (this.player.kingdomReputations[en.kingdomId] ?? 0) - loss);
        this.player.kingdomReputations[en.kingdomId] = newRep;
        setDiplomaticRelation(
          wp,
          'player_kingdom',
          en.kingdomId,
          getDiplomaticRelation(wp, 'player_kingdom', en.kingdomId) - loss
        );
        this.addFloatingText(
          this.player.x,
          this.player.y - 54,
          `${POLITY_META[en.kingdomId].shortName.toUpperCase()} -${loss} (${newRep})`,
          '#f43f5e',
          12
        );
      }
      if (en.isBoss || en.isChampion) {
        if (!isKingdomKingSlain(this.player, 'lumeria')) {
          this.player.kingdomReputations.lumeria = Math.min(100, (this.player.kingdomReputations.lumeria ?? 15) + (en.isBoss ? 6 : 2));
        }
        if (!this.player.conqueredGoodKingdom) {
          this.player.kingdomReputations.svetlohrad = Math.min(100, (this.player.kingdomReputations.svetlohrad ?? 0) + (en.isBoss ? 4 : 1));
        }
        this.player.kingdomReputations.vardonia = Math.min(100, (this.player.kingdomReputations.vardonia ?? 5) + (en.isBoss ? 4 : 1));
        this.player.kingdomReputations.shadow_pact = Math.max(-100, (this.player.kingdomReputations.shadow_pact ?? -15) - (en.isBoss ? 6 : 2));
      }
    }

    // Automatic War Declaration by Slaying Kingdom Soldiers in the Live World!
    if (en.kingdomId) {
      const realm = en.kingdomId;
      const meta = POLITY_META[realm];
      const polity = wp.polities[realm];
      if (!polity.conqueredBy) {
        const curTreaty = getDiplomaticTreaty(wp, 'player_kingdom', realm);
        const curRep = this.player.kingdomReputations[realm] ?? 0;
        const curRel = getDiplomaticRelation(wp, 'player_kingdom', realm);
        polity.playerHostileStrikes = (polity.playerHostileStrikes ?? 0) + 1;
        if (curTreaty !== 'war' && (curRep <= -30 || curRel <= -40 || polity.playerHostileStrikes >= 3)) {
          setDiplomaticTreaty(wp, 'player_kingdom', realm, 'war');
          const clk = getWorldClock(this.player.playTimeSec);
          pushWorldNews(
            wp,
            'battle',
            `Vypukla válka s říší ${meta.name}!`,
            `Zabil jsi vojáky frakce ${meta.name} přímo ve světě (reputace ${curRep}). Říše ti vyhlásila otevřenou válku — její stráže i ozbrojení obyvatelé na tebe nyní útočí!`,
            this.player.playTimeSec,
            clk.day,
            clk.timeText,
            ['player_kingdom', realm]
          );
          this.callbacks.onToast(
            `VYHLÁŠENA VÁLKA! Zabil jsi vojáky říše ${meta.name} (reputace ${curRep}) — celá frakce je s tebou ve válce!`,
            'danger'
          );
          this.pushCombatLog(
            `VYHLÁŠENA VÁLKA: Říše ${meta.name} je nyní tvým válečným nepřítelem (reputace ${curRep})!`,
            'hurt'
          );
        } else if (curTreaty !== 'war') {
          this.callbacks.onToast(
            `Zabil jsi vojáka (${meta.name})! Reputace klesla na ${curRep} (při -30 vypukne VÁLKA).`,
            'danger'
          );
        }
        this.callbacks.onHudSync();
      }
    }

    // Credit battle kills to nearest active Dark Army warrior when assisting
    const activeEvil = (this.player.evilArmy ?? []).filter((u) => u.active && (u.downedTimer ?? 0) <= 0);
    if (activeEvil.length > 0) {
      let nearestUnit = activeEvil[0];
      let nearestD = Infinity;
      for (const u of activeEvil) {
        const d = Math.hypot((u.x ?? this.player.x) - en.x, (u.y ?? this.player.y) - en.y);
        if (d < nearestD) {
          nearestD = d;
          nearestUnit = u;
        }
      }
      if (nearestD <= 320) {
        nearestUnit.kills = (nearestUnit.kills ?? 0) + 1;
      }
    }

    if (!this.player.permanentlySlainEnemyIds) {
      this.player.permanentlySlainEnemyIds = [];
    }
    const recordPermSlain = (enemyId: string) => {
      if (enemyId && !this.player.permanentlySlainEnemyIds!.includes(enemyId)) {
        this.player.permanentlySlainEnemyIds!.push(enemyId);
      }
    };

    if (en.isRulerBoss && en.kingdomId && en.kind !== 'boss_aurelius' && en.kind !== 'boss_aldemar') {
      const rId = en.kingdomId;
      const rMeta = POLITY_META[rId];
      if (!this.player.fallenRealms) this.player.fallenRealms = {};
      const playSec = Math.round(this.player.playTimeSec ?? 0);
      const clkNow = getWorldClock(playSec);
      recordPermSlain(en.id);
      this.player.fallenRealms[rId] = {
        realmId: rId,
        kingName: rMeta.rulerName,
        slainAtPlaySec: playSec,
        slainDay: clkNow.day,
        slainDefendersCount: 1,
        treasuryPlundered: false,
      };
      recordFallenKingMonument(this.player, {
        id: `monument_ruler_${rId}_w${this.player.worldIndex ?? 0}`,
        worldIndex: this.player.worldIndex ?? 0,
        tx: Math.floor(en.x / TILE_SIZE),
        ty: Math.floor(en.y / TILE_SIZE),
        title: `Pomník vládce: ${rMeta.rulerName}`,
        subtitle: `Zde padl vládce ${rMeta.shortName} (Den ${clkNow.day})`,
        inscription: `Na tomto místě padl ${rMeta.rulerName} při obraně ${rMeta.capitalName}.\nKorunu i osud ${rMeta.name} nyní drží ve svých rukou ${this.player.name}.`,
        day: clkNow.day,
        realmId: rId,
        dungeonId: this.activeDungeon?.id,
        dungeonFloor: this.activeDungeon ? this.activeDungeonFloor : undefined,
      });
      pushWorldNews(
        wp,
        'siege',
        `PADL VLÁDCE ŘÍŠE: ${rMeta.rulerName} (${rMeta.shortName})!`,
        `V bitvě o ${rMeta.capitalName} padl samotný vládce ${rMeta.rulerName}. Na místě jeho pádu byl vztyčen pamětní kámen.`,
        playSec,
        clkNow.day,
        clkNow.timeText,
        ['player_kingdom', rId]
      );
      const cRes = checkAndCompletePhysicalKingdomConquest(this.player, rId, {
        day: clkNow.day,
        timeText: clkNow.timeText,
      });
      if (cRes.conqueredNow) {
        this.celebratePhysicalKingdomConquest(rId);
        this.callbacks.onToast(cRes.statusHint!, 'gold');
      } else {
        this.callbacks.onToast(
          cRes.statusHint ??
            `Padl vládce ${rMeta.rulerName}! Pobij zbývající posádku a rozbij budovy pevnosti pro převzetí království!`,
          'gold'
        );
      }
      this.callbacks.onHudSync();
    }

    if (en.kind === 'boss_aurelius') {
      this.player.conqueredGoodKingdom = true;
      if (!this.player.fallenRealms) this.player.fallenRealms = {};
      const playSec = Math.round(this.player.playTimeSec ?? 0);
      const slainDay = getWorldClock(playSec).day;
      recordPermSlain(en.id);

      // Chapter 32: Living defenders & NPCs stay ALIVE, while any ALREADY slain guards never respawn again!
      let alreadyDeadCount = 1;
      for (const other of this.world.enemies) {
        if (other.kingdomId === 'svetlohrad' && other.state === 'dead') {
          other.respawnTimer = 999999999;
          recordPermSlain(other.id);
          alreadyDeadCount++;
        }
      }
      for (const other of this.overworldRef.enemies) {
        if (other.kingdomId === 'svetlohrad' && other.state === 'dead') {
          other.respawnTimer = 999999999;
          recordPermSlain(other.id);
          alreadyDeadCount++;
        }
      }

      this.player.fallenRealms.svetlohrad = {
        realmId: 'svetlohrad',
        kingName: 'Velekrál Aurelius IV.',
        slainAtPlaySec: playSec,
        slainDay,
        slainDefendersCount: alreadyDeadCount,
        treasuryPlundered: this.player.fallenRealms.svetlohrad?.treasuryPlundered ?? false,
      };
      recordFallenKingMonument(this.player, {
        id: `monument_aurelius_w${this.player.worldIndex ?? 0}`,
        worldIndex: this.player.worldIndex ?? 0,
        tx: Math.floor(en.x / TILE_SIZE),
        ty: Math.floor(en.y / TILE_SIZE),
        title: 'Pomník Velekrále Aurelia IV.',
        subtitle: `Padl v den ${slainDay} — Světlohrad`,
        inscription: `Zde padl Velekrál Aurelius IV., poslední panovník staré linie Světlohradu.\nJeho korunu a osud celého království může nyní převzít ${this.player.name}.`,
        day: slainDay,
        realmId: 'svetlohrad',
        dungeonId: this.activeDungeon?.id,
        dungeonFloor: this.activeDungeon ? this.activeDungeonFloor : undefined,
      });

      this.dropLootAt(en.x - 24, en.y + 14, createInventoryItem('aurelius_sun_crown', 1));
      this.dropLootAt(en.x + 24, en.y + 14, createInventoryItem('aurelius_sovereign_plate', 1));
      appendWorldChronicle(
        this.player,
        'regicide',
        'Pád Velekrále Aurelia IV.',
        'Velekrál Aurelius IV. padl v boji a na místě jeho skonu povstal pamětní pomník. Dokud se trůnu neujme nový král či zástupce, zůstává královský dvůr v neklidu.'
      );
      wp.polities.svetlohrad.cityIntegrityPct = 35;
      wp.polities.svetlohrad.mainArmy = Math.round(wp.polities.svetlohrad.mainArmy * 0.55);
      if (!isPlayerOwnedRealm(wp, 'lumeria')) {
        setDiplomaticTreaty(wp, 'player_kingdom', 'lumeria', 'war');
        setDiplomaticRelation(wp, 'player_kingdom', 'lumeria', -95);
      }
      const svClk = getWorldClock(playSec);
      pushWorldNews(
        wp,
        'siege',
        'Velekrál Aurelius IV. padl — trůn Světlohradu je volný!',
        'Velekrál Aurelius IV. byl sražen a na místě jeho skonu stojí pomník. Obsazením Světlohradu můžeš převzít vládu jako nový král nebo dosadit zástupce.',
        playSec,
        svClk.day,
        svClk.timeText,
        ['player_kingdom', 'svetlohrad', 'lumeria']
      );
      sfx.playLevelUp();
      this.addShake(0.5, 12);
      this.callbacks.onToast(
        'VELEKRÁL AURELIUS IV. PADL! Na místě jeho skonu povstal pomník. Můžeš převzít korunu Světlohradu!',
        'gold'
      );
      this.pushCombatLog('Velekrál Aurelius IV. padl — vztyčen pamětní pomník! Obsaď Světlohrad a ujmi se trůnu.', 'xp');
      this.callbacks.onAutoSave?.();
    } else if (en.kind === 'boss_aldemar') {
      if (!this.player.fallenRealms) this.player.fallenRealms = {};
      const playSec = Math.round(this.player.playTimeSec ?? 0);
      const slainDay = getWorldClock(playSec).day;
      recordPermSlain(en.id);

      let alreadyDeadCount = 1;
      for (const other of this.world.enemies) {
        if (other.kingdomId === 'lumeria' && other.state === 'dead') {
          other.respawnTimer = 999999999;
          recordPermSlain(other.id);
          alreadyDeadCount++;
        }
      }
      for (const other of this.overworldRef.enemies) {
        if (other.kingdomId === 'lumeria' && other.state === 'dead') {
          other.respawnTimer = 999999999;
          recordPermSlain(other.id);
          alreadyDeadCount++;
        }
      }

      this.player.fallenRealms.lumeria = {
        realmId: 'lumeria',
        kingName: 'Nejvyšší král Aldemar III.',
        slainAtPlaySec: playSec,
        slainDay,
        slainDefendersCount: alreadyDeadCount,
        treasuryPlundered: this.player.fallenRealms.lumeria?.treasuryPlundered ?? false,
      };
      recordFallenKingMonument(this.player, {
        id: `monument_aldemar_w${this.player.worldIndex ?? 0}`,
        worldIndex: this.player.worldIndex ?? 0,
        tx: Math.floor(en.x / TILE_SIZE),
        ty: Math.floor(en.y / TILE_SIZE),
        title: 'Pomník Nejvyššího krále Aldemara III.',
        subtitle: `Padl v den ${slainDay} — Lumerie`,
        inscription: `Zde padl Nejvyšší král Aldemar III., vládce starobylého Vesperhradu.\nNovou éru Lumerie a jejích měst nyní určuje ${this.player.name}.`,
        day: slainDay,
        realmId: 'lumeria',
        dungeonId: this.activeDungeon?.id,
        dungeonFloor: this.activeDungeon ? this.activeDungeonFloor : undefined,
      });

      this.dropLootAt(en.x - 24, en.y + 14, createInventoryItem('aldemar_lion_crown', 1));
      this.dropLootAt(en.x + 24, en.y + 14, createInventoryItem('aldemar_sovereign_aegis', 1));
      appendWorldChronicle(
        this.player,
        'regicide',
        'Pád Nejvyššího krále Aldemara III.',
        'Nejvyšší král Aldemar III. padl ve 3. patře podzemní trůnní síně Vesperhradu a na místě jeho skonu povstal pamětní pomník. Po obsazení Lumerie může nový vládce nastolit řád a prosperitu.'
      );
      wp.polities.lumeria.cityIntegrityPct = 35;
      wp.polities.lumeria.mainArmy = Math.round(wp.polities.lumeria.mainArmy * 0.55);
      if (!isPlayerOwnedRealm(wp, 'svetlohrad')) {
        setDiplomaticTreaty(wp, 'player_kingdom', 'svetlohrad', 'war');
        setDiplomaticRelation(wp, 'player_kingdom', 'svetlohrad', -95);
      }
      const lumClk = getWorldClock(playSec);
      pushWorldNews(
        wp,
        'siege',
        'Nejvyšší král Aldemar III. padl — trůn Lumerie je volný!',
        'Ve 3. patře podzemí Vesperhradu padl Nejvyšší král Aldemar III. Na místě jeho skonu stojí pamětní pomník.',
        playSec,
        lumClk.day,
        lumClk.timeText,
        ['player_kingdom', 'lumeria', 'svetlohrad']
      );
      sfx.playLevelUp();
      this.addShake(0.5, 12);
      this.callbacks.onToast(
        'KRÁL ALDEMAR III. PADL! Na místě jeho skonu byl vztyčen pomník. Můžeš převzít vládu nad Lumerií!',
        'gold'
      );
      this.pushCombatLog('Král Aldemar III. padl — vztyčen pamětní pomník!', 'xp');
      this.callbacks.onAutoSave?.();
    } else if (en.kingdomId || en.borderTerritoryId || en.isBetrayedFormerKnight || en.isStaticCapitalGuard) {
      // Every slain kingdom soldier truly dies — kingdoms must pay treasury gold at intact barracks to buy new recruits!
      en.respawnTimer = 999999999;
      if (en.isStaticCapitalGuard || en.id.includes('_static_')) {
        recordPermSlain(en.id);
      }
      if (en.kingdomId && isKingdomKingSlain(this.player, en.kingdomId)) {
        const rec = this.player.fallenRealms?.[en.kingdomId];
        if (rec) {
          rec.slainDefendersCount = (rec.slainDefendersCount ?? 1) + 1;
        }
      }
    }

    if (en.kind === 'boss_malakor') {
      const mDay = getWorldClock(Math.round(this.player.playTimeSec ?? 0)).day;
      recordFallenKingMonument(this.player, {
        id: `monument_malakor_w${this.player.worldIndex ?? 0}`,
        worldIndex: this.player.worldIndex ?? 0,
        tx: Math.floor(en.x / TILE_SIZE),
        ty: Math.floor(en.y / TILE_SIZE),
        title: 'Pomník pádu Pána zla Malakora',
        subtitle: `Sražen hrdinou ${this.player.name} · Den ${mDay}`,
        inscription: `Zde byl sražen Pán zla Malakor v hlubinách Citadely Přítmí.\nStín temnoty byl zlomen — nový věk a vládu nad říší nyní určuje ${this.player.name}.`,
        day: mDay,
        dungeonId: this.activeDungeon?.id,
        dungeonFloor: this.activeDungeon ? this.activeDungeonFloor : undefined,
      });
      appendWorldChronicle(
        this.player,
        'conquest',
        'Porážka Pána zla Malakora',
        'Pán zla Malakor byl sražen v hlubinách Citadely Přítmí a na místě jeho pádu byl vztyčen pamětní pomník.'
      );
    }

    if (en.isFloorWarden) {
      this.grantXp(350);
      this.player.gold += 250;
      sfx.playQuestComplete();
      this.addShake(0.28, 8);
      this.callbacks.onToast(
        `STRÁŽCE PATRA PORAŽEN: ${en.name}! Pečeť schodiště do ${this.activeDungeonFloor + 1}. patra byla zlomena!`,
        'gold'
      );
    } else if (en.isBoss) {
      if (!this.player.defeatedBosses.includes(en.kind)) {
        this.player.defeatedBosses.push(en.kind);
      }
      if (this.activeDungeon && this.activeDungeonFloor >= (this.activeDungeon.floors ?? 1)) {
        if (!this.player.clearedDungeonIds) this.player.clearedDungeonIds = [];
        if (!this.player.clearedDungeonIds.includes(this.activeDungeon.id)) {
          this.player.clearedDungeonIds.push(this.activeDungeon.id);
          const isHighMonarch =
            en.kind === 'boss_malakor' || en.kind === 'boss_aurelius' || en.kind === 'boss_aldemar';
          this.grantXp(isHighMonarch ? 1600 : 160 * (this.activeDungeon.floors ?? 1));
          this.player.gold += (isHighMonarch ? 750 : 85) * this.activeDungeon.chestTier;
        }
        this.callbacks.onToast(`DUNGEON VYČIŠTĚN: ${this.activeDungeon.name}!`, 'gold');
      } else {
        this.callbacks.onToast(`BOSS PORAŽEN: ${en.name}!`, 'gold');
      }
      this.addShake(0.32, 9);

      if (en.kind === 'boss_malakor') {
        this.checkCampaignVictories('malakor_slain');
      }
    }
    this.callbacks.onHudSync();
  }

  private dropLootAt(x: number, y: number, item: InventoryItem) {
    const def = ITEMS[item.defId];
    if (!def) return;
    const rarity = getItemRarity(item);
    this.lootDrops.push({
      id: `ld_${this.dropIdCounter++}`,
      x,
      y,
      item,
      rarity,
      label: def.name,
      age: 0,
    });
  }

  private getKnightMaxHp(def?: (typeof KNIGHT_DEFS)[number]): number {
    const base = def?.maxHpBase ?? 260;
    const stats = this.getStats();
    return Math.round(base + this.player.level * 22 + stats.maxHp * 0.35);
  }

  private damageHiredKnight(hk: NonNullable<PlayerState['hiredKnights']>[number], rawDmg: number, attacker?: EnemyEntity) {
    if (!hk.active || hk.x === undefined || hk.y === undefined) return;
    const def = KNIGHT_DEFS.find((d) => d.id === hk.knightId);
    if (!def) return;
    const maxHp = this.getKnightMaxHp(def);
    hk.maxHp = maxHp;
    if (hk.hp <= 0 || hk.hp > maxHp * 1.5) hk.hp = maxHp;

    const knightDef = def.heroClass === 'warrior' ? 58 + this.player.level * 1.2 : 30 + this.player.level * 0.8;
    const pen = attacker?.kind === 'boss_malakor' ? 0.55 : attacker?.isBoss ? 0.35 : 0.1;
    const armorFactor = Math.max(0.26, 100 / (100 + knightDef * (1 - pen) * 0.85));
    const lvlThreat = attacker && attacker.level > this.player.level ? 1 + Math.min(1.25, (attacker.level - this.player.level) * 0.02) : 1;
    const dmg = Math.max(4, Math.round(rawDmg * lvlThreat * armorFactor));

    hk.hp = Math.max(0, hk.hp - dmg);
    hk.hitFlash = 0.22;
    this.addFloatingText(hk.x, hk.y - 26, `-${dmg}`, '#fb7185', 12);
    this.spawnParticles(hk.x, hk.y, '#ef4444', 5, 65);

    if (hk.hp <= 0) {
      const kx = hk.x;
      const ky = hk.y;
      this.player.hiredKnights = (this.player.hiredKnights ?? []).filter((k) => k !== hk);
      this.knightAttackTimers.delete(hk.knightId);
      this.spawnParticles(kx, ky, '#dc2626', 16, 105, 'hit');
      this.addFloatingText(kx, ky - 42, `${def.name} PADL!`, '#ef4444', 14);
      this.pushCombatLog(
        `${def.name} padl v boji! Rytíř zemřel a musíš si v Cechu rytířů najmout nového.`,
        'hurt'
      );
      this.callbacks.onToast(`${def.name} padl v boji! Jednotka zemřela — musíš ji koupit znovu.`, 'danger');
      this.callbacks.onHudSync();
    }
  }

  private damageEvilArmyUnit(u: NonNullable<PlayerState['evilArmy']>[number], rawDmg: number, attacker?: EnemyEntity) {
    if (!u.active || u.x === undefined || u.y === undefined) return;
    const def = ENEMY_DEFS[u.kind];
    const unitDef = (def?.defense ?? 24) + (u.veteranRank ?? 0) * 6;
    const pen = attacker?.kind === 'boss_malakor' ? 0.55 : attacker?.isBoss ? 0.35 : 0.1;
    const armorFactor = Math.max(0.24, 100 / (100 + unitDef * (1 - pen) * 0.85));
    const dmg = Math.max(4, Math.round(rawDmg * armorFactor));

    u.hp = Math.max(0, u.hp - dmg);
    u.hitFlash = 0.22;
    this.addFloatingText(u.x, u.y - 26, `-${dmg}`, '#e879f9', 12);
    this.spawnParticles(u.x, u.y, '#c084fc', 5, 65);

    if (u.hp <= 0) {
      const ux = u.x;
      const uy = u.y;
      this.player.evilArmy = (this.player.evilArmy ?? []).filter((item) => item.id !== u.id);
      this.evilArmyAttackTimers.delete(u.id);
      this.spawnParticles(ux, uy, '#a855f7', 16, 105, 'hit');
      this.addFloatingText(ux, uy - 42, `${u.name} PADL!`, '#f43f5e', 14);
      this.pushCombatLog(
        `${u.name} padl v boji! Temná jednotka zemřela a musíš ji naverbovat znovu.`,
        'hurt'
      );
      this.callbacks.onToast(`${u.name} padl v boji! Jednotka zemřela — musíš ji koupit znovu.`, 'danger');
      this.callbacks.onHudSync();
    }
  }

  private damageAlliesInRadius(cx: number, cy: number, radius: number, rawDmg: number, attacker?: EnemyEntity) {
    const knightsSnap = [...(this.player.hiredKnights ?? [])];
    for (const hk of knightsSnap) {
      if (!hk.active || hk.x === undefined || hk.y === undefined) continue;
      if (Math.hypot(hk.x - cx, hk.y - cy) <= radius) {
        this.damageHiredKnight(hk, rawDmg, attacker);
      }
    }
    const evilSnap = [...(this.player.evilArmy ?? [])];
    for (const u of evilSnap) {
      if (!u.active || u.x === undefined || u.y === undefined) continue;
      if (Math.hypot(u.x - cx, u.y - cy) <= radius) {
        this.damageEvilArmyUnit(u, rawDmg, attacker);
      }
    }
    for (const en of this.world.enemies) {
      if (en.state === 'dead' || (!en.isPlayerArmyUnit && !en.isPlayerGarrison)) continue;
      if (Math.hypot(en.x - cx, en.y - cy) <= radius) {
        const armorMit = 100 / (100 + en.defense * 0.72);
        const dmg = Math.max(5, Math.round(rawDmg * armorMit));
        en.hp -= dmg;
        en.hitFlash = 0.16;
        this.addFloatingText(en.x, en.y - 26, `-${dmg}`, '#fb7185', 11);
        if (en.hp <= 0) {
          en.hp = 0;
          en.state = 'dead';
          en.respawnTimer = 999999999;
          this.syncOnScreenUnitCasualty(en);
          this.spawnParticles(en.x, en.y, '#ef4444', 8, 85, 'hit');
        }
      }
    }
  }

  private damagePlayer(rawDmg: number, attacker?: EnemyEntity, ignoreSafeZone = false) {
    if (this.player.dodgeTimer > 0 || this.player.hp <= 0) return;
    const bypassSafeZone =
      ignoreSafeZone ||
      Boolean(
        attacker &&
          (attacker.kingdomId ||
            attacker.provoked ||
            attacker.isBetrayedFormerKnight ||
            attacker.borderTerritoryId)
      );
    if (!bypassSafeZone && (this.currentBiome === 'sanctuary' || this.currentSettlement !== null)) return;

    const stats = this.getStats();
    const lvlDiff = attacker ? Math.max(0, attacker.level - this.player.level) : 0;
    // Authentic Andor's Trail arctangent hit vs block check (high-level bosses are much harder to block!)
    let blocked = false;
    if (attacker) {
      const attackerAC = (attacker.attackChance ?? ENEMY_DEFS[attacker.kind]?.attackChance ?? 68) + Math.round(lvlDiff * 1.4);
      const hitPct = Math.round(computeAtHitChance(attackerAC + 32, stats.blockChance));
      if (Math.random() * 100 > hitPct) {
        blocked = true;
      }
    } else {
      blocked = Math.random() * 100 < stats.blockChance;
    }

    // Realistic asymptotic RPG armor curve + Boss Armor Penetration + Level-Gap Threat!
    const penetration =
      attacker?.kind === 'boss_malakor'
        ? 0.52
        : attacker?.isFloorWarden || attacker?.isBoss
          ? 0.34
          : attacker?.isChampion
            ? 0.18
            : 0;
    const effectiveDef = Math.max(0, stats.defense * (1 - penetration));
    const effectiveDr = Math.max(0, stats.damageResistance * (1 - penetration * 0.72));
    const armorFactor = Math.max(0.22, 100 / (100 + effectiveDef * 0.76));
    const levelThreatMult = lvlDiff > 0 ? 1 + Math.min(1.4, lvlDiff * 0.022) : 1;

    let incoming = rawDmg * levelThreatMult;
    if (blocked) {
      // Blocking still absorbs 65% of damage (not 100% immunity against Level 100 bosses!)
      incoming = incoming * (attacker?.kind === 'boss_malakor' ? 0.42 : 0.3);
      this.addFloatingText(this.player.x, this.player.y - 40, 'BLOK / ÚHYB!', '#38bdf8', 13);
      this.pushCombatLog(`Vykryl jsi část útoku (BC ${stats.blockChance}%).`, 'block');
    }

    const mitigated = incoming * armorFactor - effectiveDr * 0.45;
    const floorPct = attacker?.kind === 'boss_malakor' ? 0.28 : attacker?.isBoss ? 0.18 : 0.12;
    const minDmg = blocked ? Math.max(1, Math.round(incoming * 0.15)) : Math.max(2, Math.round(incoming * floorPct));
    const dmg = Math.max(minDmg, Math.round(mitigated));
    this.player.hp = Math.max(0, this.player.hp - dmg);
    this.player.hitFlash = 0.24;
    this.player.animState = 'hurt';
    this.player.animActionTimer = 0.22;
    this.activeHarvest = null;
    sfx.playPlayerHurt();
    this.addShake(0.12, blocked ? 2 : attacker?.kind === 'boss_malakor' ? 7 : 4);
    this.addFloatingText(this.player.x, this.player.y - 28, `-${dmg}`, blocked ? '#7dd3fc' : '#f87171', attacker?.kind === 'boss_malakor' ? 16 : 14);
    if (!blocked && dmg > 0) this.pushCombatLog(`Utrpěl jsi ${dmg} poškození${attacker ? ` (${attacker.name})` : ''}.`, 'hurt');
    this.spawnParticles(this.player.x, this.player.y, blocked ? '#38bdf8' : '#ef4444', 6, 70);

    // Apply enemy on-hit Actor Condition if not blocked
    if (!blocked && attacker && this.player.hp > 0) {
      const condDef = ENEMY_DEFS[attacker.kind]?.onHitCondition;
      if (condDef) {
        this.tryInflictConditionOnPlayer(condDef.id, condDef.chance, condDef.durationSec);
      }
    }

    if (this.player.hp <= 0) {
      // Authentic Andor's Trail death penalty: 30% XP reduced by Failure Mastery (0% at rank 5)
      const lossPct = getDeathXpLossPct(this.player);
      const lostXp = Math.floor(this.player.xp * lossPct);
      if (lostXp > 0) {
        this.player.xp = Math.max(0, this.player.xp - lostXp);
        this.pushCombatLog(`Padl jsi v boji! Ztráta ${lostXp} XP (${Math.round(lossPct * 100)}%, úroveň zachována).`, 'hurt');
        this.callbacks.onToast(`Padl jsi! Ztratil jsi ${lostXp} XP (${Math.round(lossPct * 100)}%).`, 'danger');
      } else {
        this.pushCombatLog('Padl jsi v boji! (Mistrovství neúspěchu: 0% ztráta XP)', 'hurt');
      }
      // Clear negative conditions on respawn/death
      this.player.activeConditions = (this.player.activeConditions ?? []).filter(
        (c) => ACTOR_CONDITIONS[c.id]?.isPositive
      );
      // Chapter 46: Player death NEVER automatically deletes the player's sovereign army!
      const sov = ensureSovereignArmy(this.player);
      if (sov.postAllocations.personal_army > 0) {
        if (sov.morale < 55) {
          const retreating = sov.postAllocations.personal_army;
          sov.postAllocations.personal_army = 0;
          sov.postAllocations.reserve += retreating;
          this.pushCombatLog(
            `Tvé osobní vojsko (${retreating} vojáků) nezahynulo s tebou — kvůli nižší morálce spořádaně ustoupilo na základnu!`,
            'system'
          );
        } else {
          this.pushCombatLog(
            `Tvé osobní vojsko (${sov.postAllocations.personal_army} vojáků, morálka ${sov.morale} %) přežilo tvůj pád a drží pohotovost!`,
            'system'
          );
        }
      }
      if (this.lastPvpAttacker && this.worldTime - this.lastPvpAttacker.at < 8) {
        const bounty = Math.max(120, this.player.level * 18);
        btCoop.sendPvpDefeat(this.player, this.lastPvpAttacker.peerId, this.lastPvpAttacker.name, bounty);
        this.callbacks.onToast(`Porazil tě hráč ${this.lastPvpAttacker.name} v PvP!`, 'danger');
        this.lastPvpAttacker = null;
      }
      this.player.animState = 'dead';
      this.callbacks.onGameOver();
    }
    this.callbacks.onHudSync();
  }

  respawnInSanctuary() {
    if (this.activeDungeon) {
      this.activeDungeon = null;
      this.activeDungeonFloor = 1;
      this.dungeonFloorCache.clear();
      this.world = this.overworldRef;
      this.returnOverworldPos = null;
    }
    const home =
      SETTLEMENTS.find((s) => s.id === (this.player.homeSettlementId ?? 'sanctuary')) ?? SETTLEMENTS[0];
    const stats = this.getStats();
    this.player.x = home.tx * TILE_SIZE;
    this.player.y = (home.ty + 4) * TILE_SIZE;
    ensureChunksAround(this.world, home.tx, home.ty, this.getOpenedChestIds());
    this.camX = this.player.x;
    this.camY = this.player.y;
    this.currentBiome = home.biome;
    this.currentSettlement = home;
    this.player.hp = stats.maxHp;
    this.player.mana = stats.maxMana;
    for (const hk of this.player.hiredKnights ?? []) {
      const kDef = KNIGHT_DEFS.find((d) => d.id === hk.knightId);
      const kMax = this.getKnightMaxHp(kDef);
      hk.maxHp = kMax;
      hk.hp = kMax;
      hk.x = this.player.x;
      hk.y = this.player.y + 24;
    }
    for (const u of this.player.evilArmy ?? []) {
      u.hp = u.maxHp;
      u.x = this.player.x + 28;
      u.y = this.player.y + 24;
    }
    this.player.animState = 'idle';
    this.player.dodgeTimer = 1.5;
    this.projectiles = [];
    this.pushCombatLog(`Návrat do domovské osady: ${home.name}.`, 'system');
    this.callbacks.onToast(`Vrátil ses do osady ${home.name}. Životy a mana obnoveny.`, 'info');
    this.callbacks.onHudSync();
  }

  private collidesWorld(wx: number, wy: number, radius: number): boolean {
    // Tile collisions
    const minTx = Math.floor((wx - radius) / TILE_SIZE);
    const maxTx = Math.floor((wx + radius) / TILE_SIZE);
    const minTy = Math.floor((wy - radius) / TILE_SIZE);
    const maxTy = Math.floor((wy + radius) / TILE_SIZE);

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (tx < 0 || ty < 0 || tx >= this.world.width || ty >= this.world.height) return true;
        if (isSolidTile(this.world.getTile(tx, ty))) return true;
      }
    }

    // Building collisions
    for (const b of this.world.buildings) {
      const box = b.collisionBox;
      if (
        wx + radius > box.x &&
        wx - radius < box.x + box.w &&
        wy + radius > box.y &&
        wy - radius < box.y + box.h
      ) {
        return true;
      }
    }

    // Multi-tile prop trunk / base collisions (only base circle blocks movement so hero walks behind canopies!)
    for (const p of this.world.props) {
      if (!p.solid || p.collisionRadius <= 0) continue;
      const dx = wx - p.x;
      const dy = wy - p.y;
      const minD = radius + p.collisionRadius;
      if (dx * dx + dy * dy < minD * minD) {
        return true;
      }
    }

    return false;
  }

  update(dt: number) {
    if (this.paused) return;
    const clampedDt = Math.min(0.05, dt);
    this.worldTime += clampedDt;
    this.player.playTimeSec += clampedDt;

    const stats = this.getStats();

    // Timers
    if (this.player.attackTimer > 0) this.player.attackTimer = Math.max(0, this.player.attackTimer - clampedDt);
    if (this.player.skill1Cd > 0) this.player.skill1Cd = Math.max(0, this.player.skill1Cd - clampedDt);
    if (this.player.skill2Cd > 0) this.player.skill2Cd = Math.max(0, this.player.skill2Cd - clampedDt);
    if (this.player.dodgeTimer > 0) this.player.dodgeTimer = Math.max(0, this.player.dodgeTimer - clampedDt);
    if (this.player.hitFlash > 0) this.player.hitFlash = Math.max(0, this.player.hitFlash - clampedDt);
    if (this.player.animActionTimer > 0) this.player.animActionTimer = Math.max(0, this.player.animActionTimer - clampedDt);
    if (this.player.buffDmgTimer > 0) this.player.buffDmgTimer = Math.max(0, this.player.buffDmgTimer - clampedDt);
    if (this.player.buffDefTimer > 0) this.player.buffDefTimer = Math.max(0, this.player.buffDefTimer - clampedDt);
    if (this.player.buffSpdTimer > 0) this.player.buffSpdTimer = Math.max(0, this.player.buffSpdTimer - clampedDt);
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - clampedDt);

    // Tick Actor Conditions (in-place mutation to avoid per-frame array/object GC churn)
    if (this.player.activeConditions && this.player.activeConditions.length > 0 && this.player.hp > 0) {
      let changed = false;
      const conds = this.player.activeConditions;
      for (let i = conds.length - 1; i >= 0; i--) {
        conds[i].remainingSec -= clampedDt;
        if (conds[i].remainingSec <= 0) {
          conds.splice(i, 1);
          changed = true;
        }
      }

      this.conditionTickAccum += clampedDt;
      if (this.conditionTickAccum >= 1.0) {
        this.conditionTickAccum -= 1.0;
        let hpDot = 0;
        let mpDot = 0;
        for (let i = 0; i < conds.length; i++) {
          const c = conds[i];
          const cDef = ACTOR_CONDITIONS[c.id];
          if (!cDef) continue;
          if (cDef.hpDeltaPerSec) hpDot += cDef.hpDeltaPerSec * c.stacks;
          if (cDef.mpDeltaPerSec) mpDot += cDef.mpDeltaPerSec * c.stacks;
        }
        if (hpDot !== 0) {
          if (hpDot < 0 && this.currentBiome !== 'sanctuary' && this.currentSettlement === null) {
            this.player.hp = Math.max(1, this.player.hp + hpDot);
            this.addFloatingText(this.player.x, this.player.y - 34, `${hpDot}`, '#ef4444', 11);
          } else if (hpDot > 0) {
            this.player.hp = Math.min(stats.maxHp, this.player.hp + hpDot);
          }
        }
        if (mpDot !== 0) {
          this.player.mana = Math.max(0, Math.min(stats.maxMana, this.player.mana + mpDot));
        }
        changed = true;
      }

      const rejuvRank = this.player.universalSkills?.rejuvenation ?? 0;
      if (rejuvRank > 0 && conds.length > 0) {
        this.rejuvenationAccum += clampedDt;
        if (this.rejuvenationAccum >= 6.0) {
          this.rejuvenationAccum = 0;
          if (Math.random() < Math.min(0.9, rejuvRank * 0.2)) {
            const negIdx = conds.findIndex((c) => !ACTOR_CONDITIONS[c.id]?.isPositive);
            if (negIdx >= 0) {
              conds[negIdx].stacks -= 1;
              if (conds[negIdx].stacks <= 0) {
                conds.splice(negIdx, 1);
              }
              this.addFloatingText(this.player.x, this.player.y - 44, 'OMLAZENÍ!', '#86efac', 11);
              this.pushCombatLog(`Omlazení oslabilo negativní stav.`, 'condition');
              changed = true;
            }
          }
        }
      }
      if (changed) {
        this.invalidateStatsCache();
        this.callbacks.onHudSync();
      }
    }

    // Tick enemy active conditions (DoT — in-place to avoid per-frame allocations)
    for (let eIdx = 0; eIdx < this.world.enemies.length; eIdx++) {
      const en = this.world.enemies[eIdx];
      if (en.state === 'dead' || !en.activeConditions || en.activeConditions.length === 0) continue;
      let dotPerSec = 0;
      const eConds = en.activeConditions;
      for (let i = eConds.length - 1; i >= 0; i--) {
        const c = eConds[i];
        const cDef = ACTOR_CONDITIONS[c.id];
        if (cDef?.hpDeltaPerSec && cDef.hpDeltaPerSec < 0) {
          dotPerSec += cDef.hpDeltaPerSec * c.stacks;
        }
        c.remainingSec -= clampedDt;
        if (c.remainingSec <= 0) {
          eConds.splice(i, 1);
        }
      }
      if (dotPerSec < 0) {
        en.hp += dotPerSec * clampedDt;
        if (en.hp <= 0) {
          this.handleEnemyDeath(en);
        }
      }
    }

    // Passive Regen (boosted inside peaceful Sanctuary only when NOT in active combat!)
    if (this.player.hp > 0) {
      const inTownCombat =
        this.currentBiome === 'sanctuary' &&
        (this.world.enemies.some(
          (e) => e.state !== 'dead' && this.isEnemyHostileToPlayer(e) && Math.hypot(e.x - this.player.x, e.y - this.player.y) < 360
        ) ||
          this.world.npcs.some(
            (n) => this.isNpcHostileToPlayer(n) && Math.hypot(n.x - this.player.x, n.y - this.player.y) < 360
          ));
      const sanctuaryBoost = this.currentBiome === 'sanctuary' && !inTownCombat ? 4.5 : 1;
      this.player.hp = Math.min(stats.maxHp, this.player.hp + stats.hpRegen * sanctuaryBoost * clampedDt);
      this.player.mana = Math.min(stats.maxMana, this.player.mana + stats.manaRegen * sanctuaryBoost * clampedDt);
    }

    // Player Movement
    if (this.player.hp > 0) {
      let mx = this.moveInputX;
      let my = this.moveInputY;
      const mag = Math.hypot(mx, my);
      if (mag > 1) {
        mx /= mag;
        my /= mag;
      }

      if (mag > 0.12) {
        this.activeHarvest = null;
        const dx = mx * stats.moveSpeed * clampedDt;
        const dy = my * stats.moveSpeed * clampedDt;
        if (!this.collidesWorld(this.player.x + dx, this.player.y, 11)) {
          this.player.x += dx;
        }
        if (!this.collidesWorld(this.player.x, this.player.y + dy, 11)) {
          this.player.y += dy;
        }
        if (Math.abs(mx) > 0.12) this.player.facing = mx > 0 ? 1 : -1;
        this.player.animTime += clampedDt * 8;
        if (this.player.animActionTimer <= 0) this.player.animState = 'walk';
      } else {
        if (this.player.animActionTimer <= 0) this.player.animState = 'idle';
      }

      if (this.attackHeld && this.player.attackTimer <= 0) {
        this.triggerBasicAttack();
      }
    }

    // Chunk streaming across 2000x2000 overworld
    const ptx = Math.floor(this.player.x / TILE_SIZE);
    const pty = Math.floor(this.player.y / TILE_SIZE);
    if (!this.activeDungeon) {
      ensureChunksAround(this.world, ptx, pty, this.getOpenedChestIds(), this.settings.powerSaver ? 14 : undefined);
      // Auto-discover settlements when walking nearby
      const newSettle = this.getSettlementAt(ptx, pty);
      if (newSettle?.id !== this.currentSettlement?.id) {
        this.currentSettlement = newSettle;
        if (newSettle) {
          if (!this.player.discoveredSettlementIds) this.player.discoveredSettlementIds = ['sanctuary'];
          if (!this.player.discoveredSettlementIds.includes(newSettle.id)) {
            this.player.discoveredSettlementIds.push(newSettle.id);
            this.grantXp(70);
            this.pushCombatLog(`Objevena nová osada: ${newSettle.name} (+70 XP).`, 'xp');
            this.callbacks.onToast(`Objevena osada: ${newSettle.name} (+70 XP)!`, 'quest');
          } else {
            this.callbacks.onToast(`Bezpečná zóna: ${newSettle.name}`, 'info');
          }
          this.callbacks.onHudSync();
        }
      }
      // Auto-discover dungeons only when player steps onto a new tile (avoids 60Hz loop over all dungeons)
      const tileKey = `${ptx},${pty}`;
      if (tileKey !== this.lastDiscoveryTileKey) {
        this.lastDiscoveryTileKey = tileKey;
        if (!this.player.discoveredDungeonIds) this.player.discoveredDungeonIds = [];
        for (const d of DUNGEONS) {
          if (
            !this.player.discoveredDungeonIds.includes(d.id) &&
            Math.abs(ptx - d.tx) <= 18 &&
            Math.abs(pty - d.ty) <= 18 &&
            Math.hypot(ptx - d.tx, pty - d.ty) <= 18
          ) {
            this.player.discoveredDungeonIds.push(d.id);
            this.grantXp(45);
            this.pushCombatLog(`Objeven dungeon: ${d.name} (+45 XP).`, 'xp');
            this.callbacks.onToast(`Objeven dungeon: ${d.name} (+45 XP)!`, 'quest');
            this.callbacks.onHudSync();
          }
        }
      }
    } else {
      this.currentSettlement = null;
    }

    // Biome tracking & Discovery XP
    const newBiome = this.world.getBiome(ptx, pty);
    if (newBiome !== this.currentBiome) {
      this.currentBiome = newBiome;
      if (!this.player.discoveredBiomes.includes(newBiome)) {
        this.player.discoveredBiomes.push(newBiome);
        this.grantXp(90);
        this.callbacks.onToast(`Objevena nová oblast: ${BIOME_META[newBiome].name} (+90 XP)`, 'quest');
        this.advanceDiscoverQuests(newBiome);
      } else if (!this.activeDungeon) {
        this.callbacks.onToast(`Vstoupil jsi do oblasti: ${BIOME_META[newBiome].name}`, 'info');
      }
      this.callbacks.onHudSync();
    }

    // Active resource harvesting (standard nodes)
    if (this.activeHarvest) {
      const node = this.activeHarvest.node;
      if (Math.hypot(node.x - this.player.x, node.y - this.player.y) > 74) {
        this.activeHarvest = null;
      } else {
        this.activeHarvest.elapsed += clampedDt;
        if (this.activeHarvest.elapsed >= node.harvestTime) {
          const qty = node.amountMin + Math.floor(Math.random() * (node.amountMax - node.amountMin + 1));
          this.addItemToInventory(createInventoryItem(node.itemDefId, qty));
          node.respawnTimer = node.maxRespawn;
          sfx.playPickup();
          this.spawnParticles(node.x, node.y, '#4ade80', 10, 70);
          this.addFloatingText(node.x, node.y - 18, `+${qty} ${node.name}`, '#86efac', 13);
          this.grantXp(12);
          this.activeHarvest = null;
          this.callbacks.onHudSync();
        }
      }
    }

    // Active Level 40+ Master of Resources prop harvesting (tool-timed, renewable vs permanent deposits!)
    if (this.activePropHarvest) {
      const { prop: p, info, duration } = this.activePropHarvest;
      if (Math.hypot(p.x - this.player.x, p.y - this.player.y) > 84 || this.player.hp <= 0) {
        this.activePropHarvest = null;
      } else {
        this.activePropHarvest.elapsed += clampedDt;
        if (this.activePropHarvest.elapsed >= duration) {
          const tools = this.player.gatheringTools ?? { axe: 1, pickaxe: 1, sickle: 1, chisel: 1 };
          const toolTier = tools[info.toolKind] ?? 1;
          const bonusTierQty = toolTier >= 3 ? 1 : 0;
          const amt = 2 + Math.floor(Math.random() * 3) + bonusTierQty;
          this.addItemToInventory(createInventoryItem(info.itemDefId, amt));
          let bonusLog = '';
          if (info.bonusDefId && Math.random() < (info.bonusChance ?? 0.25) + (toolTier - 1) * 0.08) {
            const bAmt = 1 + (toolTier >= 4 ? 1 : 0);
            this.addItemToInventory(createInventoryItem(info.bonusDefId, bAmt));
            const bName = ITEMS[info.bonusDefId]?.name ?? info.bonusDefId;
            bonusLog = ` + ${bAmt}× ${bName}`;
            this.addFloatingText(p.x, p.y - 42, `+${bAmt} ${bName}`, '#fde047', 12);
          }

          if (info.renewable) {
            if (!this.player.regrowingProps) this.player.regrowingProps = {};
            this.player.regrowingProps[p.id] = Math.floor(Date.now() / 1000) + info.regrowSec;
          } else {
            if (!this.player.harvestedPropIds) this.player.harvestedPropIds = [];
            if (!this.player.harvestedPropIds.includes(p.id)) {
              this.player.harvestedPropIds.push(p.id);
            }
          }

          this.grantXp(info.renewable ? 32 : 75);
          sfx.playPickup();
          this.spawnParticles(p.x, p.y - 12, info.color, 12, 85);
          const itemDef = ITEMS[info.itemDefId];
          this.addFloatingText(p.x, p.y - 26, `+${amt} ${itemDef?.name ?? 'Surovina'}`, info.color, 13);
          this.pushCombatLog(
            `Mistr surovin: vytěženo ${amt}× ${itemDef?.name ?? info.itemDefId}${bonusLog}${
              info.renewable ? ' (obnoví se)' : ' (vzácné ložisko vyčerpáno)'
            }.`,
            'loot'
          );
          this.activePropHarvest = null;
          this.nearbyInteractable = null;
          this.callbacks.onAutoSave?.();
          this.callbacks.onHudSync();
        }
      }
    }

    // Combo decay timer
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - clampedDt);
      if (this.comboTimer === 0) this.comboCount = 0;
    }

    // Animated Floor Spike Traps inside dungeons
    for (const tr of this.world.spikeTraps ?? []) {
      tr.timer = (tr.timer + clampedDt) % tr.period;
      // Spikes are extended during the last 32% of each cycle (0.68..1.0)
      tr.active = tr.timer >= tr.period * 0.68;
      if (tr.cooldown > 0) tr.cooldown = Math.max(0, tr.cooldown - clampedDt);
      if (
        tr.active &&
        tr.cooldown <= 0 &&
        this.player.hp > 0 &&
        Math.hypot(this.player.x - tr.x, this.player.y - tr.y) < 19
      ) {
        tr.cooldown = 0.9;
        this.damagePlayer(tr.dmg);
        this.spawnParticles(tr.x, tr.y, '#cbd5e1', 8, 85);
      }
    }

    // Resource respawn timers
    for (const r of this.world.resources) {
      if (r.respawnTimer > 0) r.respawnTimer = Math.max(0, r.respawnTimer - clampedDt);
    }

    // Find closest interactable (throttled to ~10 Hz — instant feel, 83% less CPU across props/NPCs/chests)
    this.nearbyInteractAccum += clampedDt;
    if (this.nearbyInteractAccum >= 0.1 || this.nearbyInteractable === null) {
      this.nearbyInteractAccum = 0;
      this.nearbyInteractable = this.findNearbyInteractable();
    }

    // Update Living Autonomous World Politics, Expeditions, Sieges & Dark Ally Aid (#35-#42, #48, #53)
    this.updateWorldPoliticsAndBattles(clampedDt);

    // Update Enemies & Bosses
    this.updateEnemies(clampedDt);

    // Update Roaming Living Villagers & City Watch Guards
    this.updateNpcPatrols(clampedDt);

    // Update Recruited Knights & Dark Army fighting alongside the player!
    this.updateHiredKnights(clampedDt);
    this.updateEvilArmy(clampedDt);

    // Update Simulated Bluetooth Co-op Allies (2-8 player squad)
    this.updateCoopPeers(clampedDt);

    // Broadcast fast WebSocket / P2P / LAN state + shared enemy snapshot (Host) + own kingdom sync
    btCoop.broadcastStateIfDue(this.player, stats.maxHp, performance.now(), this.world.enemies);

    // Update Projectiles
    this.updateProjectiles(clampedDt);

    // Update Loot Pickup (auto-pickup when walking over!)
    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const drop = this.lootDrops[i];
      drop.age += clampedDt;
      const d = Math.hypot(drop.x - this.player.x, drop.y - this.player.y);
      if (d < 46 && this.player.hp > 0) {
        if (drop.gold) {
          this.player.gold += drop.gold;
          sfx.playPickup();
          this.addFloatingText(drop.x, drop.y - 14, `+${drop.gold} zlata`, '#fbbf24', 13);
          this.lootDrops.splice(i, 1);
          this.callbacks.onHudSync();
        } else if (drop.item) {
          if (this.addItemToInventory(drop.item)) {
            sfx.playPickup();
            this.addFloatingText(drop.x, drop.y - 14, `+ ${drop.label}`, RARITY_META[drop.rarity].color, 13);
            this.lootDrops.splice(i, 1);
            this.callbacks.onHudSync();
          }
        }
      }
    }

    // Update Slashes, Floating Texts, Particles
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= clampedDt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.y += f.vy * clampedDt;
      f.vy *= 0.94;
      f.life -= clampedDt;
      if (f.life <= 0) this.floatingTexts.splice(i, 1);
    }
    // Adaptive Auto-Quality monitor (smoothly measures frame duration for Android devices)
    const rawMs = Math.min(100, dt * 1000);
    this.smoothedFrameMs = this.smoothedFrameMs * 0.94 + rawMs * 0.06;
    if (this.settings.graphicsQuality === 'auto') {
      if (this.smoothedFrameMs > 34) this.effectiveAutoQuality = 'low';
      else if (this.smoothedFrameMs > 23) this.effectiveAutoQuality = 'medium';
      else if (this.smoothedFrameMs < 18.5) this.effectiveAutoQuality = 'high';
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.life -= clampedDt;
      if (p.life <= 0) {
        // Return to particle object pool to avoid GC stutter
        const last = this.particles.pop()!;
        if (i < this.particles.length) this.particles[i] = last;
        if (this.particlePool.length < 220) this.particlePool.push(p);
      }
    }

    // Smooth camera tracking
    this.camX += (this.player.x - this.camX) * Math.min(1, clampedDt * 8.5);
    this.camY += (this.player.y - this.camY) * Math.min(1, clampedDt * 8.5);

    this.hudSyncAccum += clampedDt;
    if (this.hudSyncAccum >= 0.14) {
      this.hudSyncAccum = 0;
      this.callbacks.onHudSync();
    }
  }

  private findNearbyInteractable(): NearbyInteractable | null {
    let best: NearbyInteractable | null = null;
    let bestDist = 78;

    // Realm Portals (crossing to Popelavé pohoří / Říše Krvavého měsíce!)
    for (const rp of this.world.realmPortals ?? []) {
      const d = Math.hypot(rp.x - this.player.x, rp.y - this.player.y);
      if (d < 88) {
        return {
          kind: 'realm_portal',
          id: rp.id,
          label: rp.label,
          sublabel: 'Přechod do dalšího světa',
          x: rp.x,
          y: rp.y,
          realmPortal: rp,
        };
      }
    }

    // Dungeon / Interior / Multi-Floor Stair Portals (high priority!)
    const activeWarden = this.getActiveFloorWarden();
    for (const portal of this.world.portals) {
      const d = Math.hypot(portal.x - this.player.x, portal.y - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        const pKind =
          portal.kind === 'enter'
            ? 'dungeon_enter'
            : portal.kind === 'floor_next'
              ? 'dungeon_floor_next'
              : portal.kind === 'floor_prev'
                ? 'dungeon_floor_prev'
                : 'dungeon_exit';
        const sub =
          portal.kind === 'floor_next' && activeWarden
            ? `🔒 Zapečetěno — nejprve poraz: ${activeWarden.name}`
            : portal.kind === 'floor_next'
              ? 'Pečeť zlomena · Stiskni [F] pro výstup výše'
              : portal.kind === 'floor_prev'
                ? 'Návrat do nižšího patra'
                : portal.dungeon.recommendedLevel;
        best = {
          kind: pKind,
          id: portal.id,
          label: portal.label,
          sublabel: sub,
          x: portal.x,
          y: portal.y,
          portal,
        };
      }
    }

    // Enterable building doors directly near building fronts
    for (const b of this.world.buildings) {
      if (!b.enterableDungeonId) continue;
      const doorX = b.x;
      const doorY = b.y + b.h * 0.34;
      const d = Math.hypot(doorX - this.player.x, doorY - this.player.y);
      if (d < 68 && d < bestDist) {
        const dDef = DUNGEONS.find((dd) => dd.id === b.enterableDungeonId);
        if (dDef) {
          bestDist = d;
          best = {
            kind: 'dungeon_enter',
            id: `bdoor_${b.id}`,
            label: `Vstoupit: ${dDef.name}`,
            sublabel: dDef.recommendedLevel,
            x: doorX,
            y: doorY,
            portal: {
              id: `bportal_${b.id}`,
              kind: 'enter',
              dungeon: dDef,
              x: doorX,
              y: doorY,
              label: `Vstoupit: ${dDef.name}`,
              color: dDef.themeColor,
            },
          };
        }
      }
    }

    // Border Territories (Conquerable Frontier Villages, Watchtowers, Forts & Claimed Posts!)
    if (!this.activeDungeon) {
      for (const bt of getBorderTerritories(this.player)) {
        const bx = bt.tx * TILE_SIZE;
        const by = (bt.ty + 1) * TILE_SIZE;
        const d = Math.hypot(bx - this.player.x, by - this.player.y);
        if (d < 108 && d < bestDist + 32) {
          bestDist = Math.min(bestDist, d);
          const sDef = BORDER_STRUCTURE_DEFS[bt.structure];
          const isMine = bt.ownerId === 'player_kingdom';
          const isMonsters = bt.ownerId === 'monsters';
          best = {
            kind: 'border_territory',
            id: `bt_inter_${bt.id}`,
            borderTerritoryId: bt.id,
            label: isMine
              ? `Spravovat území: ${bt.name}`
              : bt.garrisonCount <= 0
                ? `Obsadit vyčištěné území: ${bt.name}`
                : isMonsters
                  ? `Zamořené území nestvůr: ${bt.name}`
                  : `Pohraniční území: ${bt.name}`,
            sublabel: isMine
              ? `${sDef.label} · Posádka ${bt.garrisonCount}/${bt.maxGarrison} · +${bt.dailyTaxGold} zl./den`
              : isMonsters
                ? `Zamořeno nestvůrami · ${bt.monsterBossName ?? 'Pán hordy'} · Nestvůr: ${bt.garrisonCount}`
                : `${POLITY_META[bt.ownerId as KingdomRealmId].shortName} · ${sDef.label} · Obránci: ${bt.garrisonCount}`,
            x: bx,
            y: by,
          };
        }
      }
    }

    for (const npc of this.world.npcs) {
      if (npc.id === 'npc_king_aldemar' && isKingdomKingSlain(this.player, 'lumeria')) continue;
      if (this.player.slainCivilianNpcIds?.includes(npc.id)) continue;
      const d = Math.hypot(npc.x - this.player.x, npc.y - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        const hostile = this.isNpcHostileToPlayer(npc);
        best = {
          kind: 'npc',
          id: npc.id,
          label: hostile ? `${npc.name} (Nepřítel!)` : npc.name,
          sublabel: hostile ? 'V BOJI — útočí na tebe!' : npc.title,
          x: npc.x,
          y: npc.y,
          npc,
        };
      }
    }
    for (const sign of this.world.signposts ?? []) {
      const sx = sign.tx * TILE_SIZE + 16;
      const sy = sign.ty * TILE_SIZE + 16;
      const d = Math.hypot(sx - this.player.x, sy - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        best = { kind: 'signpost', id: sign.id, label: sign.title, sublabel: 'Přečíst ukazatel', x: sx, y: sy, signpost: sign };
      }
    }
    for (const mon of this.getVisibleMonumentsForCurrentScene()) {
      const mx = mon.tx * TILE_SIZE + 16;
      const my = mon.ty * TILE_SIZE + 16;
      const d = Math.hypot(mx - this.player.x, my - this.player.y);
      if (d < 86 && d < bestDist + 16) {
        bestDist = Math.min(bestDist, d);
        best = {
          kind: 'monument',
          id: mon.id,
          label: mon.title,
          sublabel: mon.kind === 'grand_unification' ? 'Pamětní pomník sjednotitele [F]' : 'Přečíst nápis na pomníku [F]',
          x: mx,
          y: my,
          monument: mon,
        };
      }
    }
    for (const dp of this.world.dungeonProps ?? []) {
      if (dp.kind === 'candle_altar') continue;
      if ((dp.kind === 'healing_fountain' || dp.kind === 'sarcophagus') && dp.used) continue;
      const d = Math.hypot(dp.x - this.player.x, dp.y - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        best = {
          kind: 'dungeon_prop',
          id: dp.id,
          label: dp.label,
          sublabel: dp.sublabel ?? '',
          x: dp.x,
          y: dp.y,
          dungeonProp: dp,
        };
      }
    }
    for (const chest of this.world.chests) {
      if (chest.opened) continue;
      const d = Math.hypot(chest.x - this.player.x, chest.y - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        best = { kind: 'chest', id: chest.id, label: 'Otevřít truhlu', sublabel: chest.label, x: chest.x, y: chest.y, chest };
      }
    }
    for (const res of this.world.resources) {
      if (res.respawnTimer > 0) continue;
      const d = Math.hypot(res.x - this.player.x, res.y - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        best = { kind: 'resource', id: res.id, label: `Těžit: ${res.name}`, sublabel: 'Surovina pro crafting', x: res.x, y: res.y, resource: res };
      }
    }
    // Level 40+ Master of Resources Prop Harvesting (AABB fast-reject before expensive checks over thousands of props!)
    if (!this.activeDungeon && this.player.level >= 40) {
      const tools = this.player.gatheringTools ?? { axe: 1, pickaxe: 1, sickle: 1, chisel: 1 };
      const px = this.player.x;
      const py = this.player.y;
      for (let i = 0; i < this.world.props.length; i++) {
        const p = this.world.props[i];
        const dx = p.x - px;
        const dy = p.y - py;
        if (dx > 76 || dx < -76 || dy > 76 || dy < -76) continue;
        if (this.isPropCurrentlyDepleted(p.id)) continue;
        const info = this.getHarvestInfoForProp(p);
        if (!info) continue;
        const d = Math.hypot(dx, dy);
        if (d < 72 && d < bestDist) {
          bestDist = d;
          const haveTier = tools[info.toolKind] ?? 1;
          const toolDef = GATHERING_TOOL_DEFS.find((t) => t.kind === info.toolKind);
          const reqTitle = toolDef?.tiers[info.requiredToolTier - 1]?.title ?? `Úr. ${info.requiredToolTier}`;
          best = {
            kind: 'world_prop',
            id: p.id,
            label: haveTier >= info.requiredToolTier ? `${info.label} [F]` : `Vyžaduje: ${reqTitle}`,
            sublabel: info.renewable
              ? 'Mistr surovin (Úr. 40+ · obnovitelný zdroj)'
              : 'Mistr surovin (Úr. 40+ · vzácné trvalé ložisko)',
            x: p.x,
            y: p.y,
            worldProp: p,
          };
        }
      }
    }
    return best;
  }

  private updateEnemies(dt: number) {
    let closestBoss: EnemyEntity | null = null;
    let closestBossDist = 420;

    // Retaliatory Good Kingdom Raids when Světlohrad reputation is hostile (<= -35) or Karma <= -30 while King Aurelius IV still lives!
    if (
      this.player.ownKingdom?.owned &&
      (getKingdomRep(this.player, 'svetlohrad') <= -35 || (this.player.karma ?? 0) <= -30) &&
      !isKingdomKingSlain(this.player, 'svetlohrad') &&
      !this.activeDungeon &&
      this.currentSettlement === null &&
      this.player.hp > 0
    ) {
      this.goodKingdomRaidTimer -= dt;
      if (this.goodKingdomRaidTimer <= 0) {
        this.goodKingdomRaidTimer = 78;
        const activeGoodCount = this.world.enemies.filter((e) => e.state !== 'dead' && e.id.startsWith('sv_raid_')).length;
        if (activeGoodCount < 6) {
          const raidKinds: EnemyKind[] = ['royal_guard', 'royal_guard', 'royal_crossbowman'];
          raidKinds.forEach((rk, idx) => {
            const ang = (idx / raidKinds.length) * Math.PI * 2 + Math.random();
            const rx = this.player.x + Math.cos(ang) * 260;
            const ry = this.player.y + Math.sin(ang) * 260;
            if (!this.collidesWorld(rx, ry, 18)) {
              const raider = makeEnemyEntity(`sv_raid_${Date.now()}_${idx}`, rk, rx, ry, {
                alignment: 'good',
                kingdomId: 'svetlohrad',
              });
              raider.provoked = true;
              raider.aggroRange = 460;
              this.world.enemies.push(raider);
            }
          });
          sfx.playBossRoar();
          this.callbacks.onToast('NÁJEZD SVĚTLOHRADU! Královští strážci zaútočili kvůli tvé temné karmě!', 'danger');
          this.pushCombatLog('Království Světlohrad vyslalo trestný oddíl za tvou zápornou karmu!', 'hurt');
        }
      }
    }

    // Chapter 25: Offscreen / distant enemy AI throttling + O(N) spatial combat-actor cache (eliminates O(N^2) lag!)
    this.farAiAccum += dt;
    const runFarAiThisTick = this.farAiAccum >= 0.34;
    if (runFarAiThisTick) this.farAiAccum = 0;
    const activeAiDist = this.settings.powerSaver ? 680 : 1120;
    const permSlainList = this.player.permanentlySlainEnemyIds;
    const permLen = permSlainList ? permSlainList.length : 0;
    if (permLen !== this.cachedPermSlainLen) {
      this.cachedPermSlainLen = permLen;
      this.cachedPermSlainSet = permLen > 0 ? new Set(permSlainList) : null;
    }
    const permSlainSet = this.cachedPermSlainSet;
    const svKingDead = isKingdomKingSlain(this.player, 'svetlohrad');
    const lumKingDead = isKingdomKingSlain(this.player, 'lumeria');

    this.nearbyLivingActors.length = 0;
    this.nearbyPlayerSideUnits.length = 0;
    for (let i = 0; i < this.world.enemies.length; i++) {
      const cand = this.world.enemies[i];
      if (cand.state === 'dead' || cand.hp <= 0) continue;
      const dxP = cand.x - this.player.x;
      const dyP = cand.y - this.player.y;
      if (Math.abs(dxP) <= 2200 && Math.abs(dyP) <= 2200) {
        this.nearbyLivingActors.push(cand);
        if (
          (cand.isPlayerArmyUnit || cand.isPlayerGarrison || cand.isAlliedSiegeAid || (cand.isDarkAllyAid && !cand.provoked)) &&
          Math.abs(dxP) <= 1600 &&
          Math.abs(dyP) <= 1600
        ) {
          this.nearbyPlayerSideUnits.push(cand);
        }
      }
    }

    // Realistic front-line target spreading: cap how many enemies dogpile the player at once so frontlines clash!
    let enemiesFocusingPlayer = 0;

    for (const en of this.world.enemies) {
      // Chapter 32: Living defenders remain alive! ONLY defenders already slain (or the slain King himself) stay permanently dead!
      if (
        (en.kind === 'boss_aurelius' && svKingDead) ||
        (en.kind === 'boss_aldemar' && lumKingDead) ||
        (permSlainSet && permSlainSet.has(en.id))
      ) {
        en.state = 'dead';
        en.hp = 0;
        en.respawnTimer = 999999999;
        continue;
      }

      if (en.state === 'dead') {
        // Kingdom soldiers, border defenders, static guards & dynamic war units NEVER free-respawn!
        if (
          en.kingdomId ||
          en.borderTerritoryId ||
          en.isBetrayedFormerKnight ||
          en.isStaticCapitalGuard ||
          en.expeditionId ||
          en.fieldBattleId ||
          en.isPlayerGarrison ||
          en.isDarkAllyAid ||
          en.id.startsWith('siege_')
        ) {
          en.respawnTimer = 999999999;
          continue;
        }
        en.respawnTimer -= dt;
        if (en.respawnTimer <= 0) {
          en.hp = en.maxHp;
          en.x = en.spawnX;
          en.y = en.spawnY;
          en.state = 'idle';
          en.provoked = false;
          en.phase = 1;
        }
        continue;
      }

      const distToPlayer = Math.hypot(this.player.x - en.x, this.player.y - en.y);
      if (distToPlayer > 2350 && !en.isPlayerArmyUnit) {
        continue;
      }
      const keepFullRate =
        en.isBoss ||
        en.isPlayerArmyUnit ||
        ((en.fieldBattleId || en.isPlayerGarrison || en.expeditionId) && distToPlayer <= 1350);
      if (distToPlayer > activeAiDist && !keepFullRate && !runFarAiThisTick) {
        continue;
      }
      const stepDt = distToPlayer > activeAiDist && !keepFullRate ? 0.34 : dt;

      if (!this.settings.simplifiedEnemyAnims) {
        en.animTime += stepDt * 5;
      } else {
        en.animTime += stepDt * 1.8;
      }
      if (en.hitFlash > 0) en.hitFlash = Math.max(0, en.hitFlash - stepDt);
      if (en.slowTimer > 0) en.slowTimer = Math.max(0, en.slowTimer - stepDt);
      if (en.attackTimer > 0) en.attackTimer = Math.max(0, en.attackTimer - stepDt);
      if (en.specialCooldown > 0) en.specialCooldown = Math.max(0, en.specialCooldown - stepDt);

      // Shared-world sync: non-host guests smoothly interpolate host-authoritative enemy positions
      if (
        btCoop.isOnlineConnected &&
        !btCoop.isRoomHost &&
        en.lastHostSyncAt &&
        performance.now() - en.lastHostSyncAt < 1100 &&
        en.syncTargetX !== undefined &&
        en.syncTargetY !== undefined
      ) {
        const blend = Math.min(1, dt * 14);
        en.x += (en.syncTargetX - en.x) * blend;
        en.y += (en.syncTargetY - en.y) * blend;
        continue;
      }

      if (en.isBoss && distToPlayer < closestBossDist) {
        closestBossDist = distToPlayer;
        closestBoss = en;
      }

      // Boss phase transitions: Malakor has 3 terrifying endgame phases (65% & 30%) with Royal Guard summons!
      if (en.kind === 'boss_malakor') {
        if (en.phase === 1 && en.hp < en.maxHp * 0.65) {
          en.phase = 2;
          sfx.playBossRoar();
          this.addShake(0.35, 9);
          this.addFloatingText(en.x, en.y - 62, 'FÁZE 2: HNĚV PŘÍTMÍ!', '#ef4444', 18);
          this.spawnParticles(en.x, en.y, '#ef4444', 34, 170, 'boss');
          this.callbacks.onToast('Pán zla Malakor vstupuje do 2. fáze a povolává Propastnou gardu!', 'danger');
          const aliveCount = this.world.enemies.filter((e) => e.state !== 'dead' && e.hp > 0).length;
          if (aliveCount < 28) {
            const summons: [EnemyKind, number, number][] = [
              ['abyssal_knight', en.x - 95, en.y + 50],
              ['soul_reaper', en.x + 95, en.y + 50],
            ];
            summons.forEach(([sk, sx, sy], idx) => {
              const guard = makeEnemyEntity(`msum_p2_${Date.now()}_${idx}`, sk, sx, sy);
              guard.level = Math.max(92, en.level - 6);
              guard.maxHp = Math.round(guard.maxHp * 4.8);
              guard.hp = guard.maxHp;
              guard.dmg = Math.round(guard.dmg * 2.5);
              guard.defense += 26;
              guard.attackChance = (guard.attackChance ?? 65) + 28;
              guard.aggroRange = 500;
              this.world.enemies.push(guard);
              this.spawnParticles(sx, sy, '#f43f5e', 18, 120, 'boss');
            });
          }
        } else if (en.phase === 2 && en.hp < en.maxHp * 0.3) {
          en.phase = 3;
          sfx.playBossRoar();
          this.addShake(0.45, 12);
          this.addFloatingText(en.x, en.y - 68, 'FÁZE 3: APOKALYPSA PÁNA ZLA!', '#f43f5e', 19);
          this.spawnParticles(en.x, en.y, '#c084fc', 42, 200, 'boss');
          this.callbacks.onToast('Pán zla Malakor uvolnil Apokalypsu Přítmí a povolal Padlé serafíny!', 'danger');
          const aliveCount = this.world.enemies.filter((e) => e.state !== 'dead' && e.hp > 0).length;
          if (aliveCount < 30) {
            const summons: [EnemyKind, number, number][] = [
              ['void_seraph', en.x - 110, en.y - 30],
              ['void_seraph', en.x + 110, en.y - 30],
            ];
            summons.forEach(([sk, sx, sy], idx) => {
              const guard = makeEnemyEntity(`msum_p3_${Date.now()}_${idx}`, sk, sx, sy);
              guard.level = Math.max(95, en.level - 4);
              guard.maxHp = Math.round(guard.maxHp * 5.2);
              guard.hp = guard.maxHp;
              guard.dmg = Math.round(guard.dmg * 2.75);
              guard.defense += 28;
              guard.attackChance = (guard.attackChance ?? 65) + 32;
              guard.aggroRange = 520;
              this.world.enemies.push(guard);
              this.spawnParticles(sx, sy, '#c084fc', 22, 135, 'boss');
            });
          }
        }
      } else if (en.isBoss && en.phase === 1 && en.hp < en.maxHp * 0.5) {
        en.phase = 2;
        sfx.playBossRoar();
        this.addShake(0.25, 7);
        this.addFloatingText(en.x, en.y - 54, 'ZUŘIVOST BOSSE!', '#ef4444', 16);
        this.spawnParticles(en.x, en.y, '#ef4444', 24, 140, 'boss');
      }

      // Telegraphing Boss AoE attack
      if (en.state === 'telegraph') {
        en.telegraphTimer -= dt;
        if (en.telegraphTimer <= 0) {
          // Detonate AoE slam or crimson wave
          this.slashes.push({
            x: en.telegraphX,
            y: en.telegraphY,
            angle: 0,
            radius: en.telegraphRadius,
            color:
              en.kind === 'boss_golem'
                ? '#c084fc'
                : en.kind === 'boss_treant'
                  ? '#4ade80'
                  : en.phase === 3
                    ? '#f43f5e'
                    : '#ef4444',
            life: 0.34,
            maxLife: 0.34,
            isRing: true,
          });
          this.addShake(en.phase === 3 ? 0.28 : 0.18, en.phase === 3 ? 9 : 6);
          this.spawnParticles(en.telegraphX, en.telegraphY, '#ef4444', en.phase === 3 ? 28 : 18, 140, 'boss');

          const mult = en.phase === 3 ? 1.85 : en.phase === 2 ? 1.55 : 1.35;
          if (Math.hypot(this.player.x - en.telegraphX, this.player.y - en.telegraphY) <= en.telegraphRadius) {
            this.damagePlayer(en.dmg * mult, en);
          }
          // Boss AoE slams devastate allied knights standing inside the danger ring too!
          this.damageAlliesInRadius(en.telegraphX, en.telegraphY, en.telegraphRadius + 16, en.dmg * mult, en);

          // Final boss Malakor unleashes escalating radial shadow novas + aimed crimson volleys!
          if (en.kind === 'boss_malakor') {
            const boltCount = en.phase === 3 ? 16 : en.phase === 2 ? 12 : 8;
            const boltSpeed = en.phase === 3 ? 255 : en.phase === 2 ? 230 : 210;
            for (let i = 0; i < boltCount; i++) {
              const a = (Math.PI * 2 * i) / boltCount + this.worldTime;
              this.projectiles.push({
                id: `ep_${this.projIdCounter++}`,
                fromPlayer: false,
                x: en.x,
                y: en.y,
                vx: Math.cos(a) * boltSpeed,
                vy: Math.sin(a) * boltSpeed,
                radius: en.phase === 3 ? 10 : 8,
                dmg: Math.round(en.dmg * (en.phase === 3 ? 0.95 : 0.85)),
                isCrit: false,
                isMagic: true,
                color: en.phase === 3 && i % 2 === 1 ? '#c084fc' : '#ef4444',
                glowColor: en.phase === 3 && i % 2 === 1 ? '#581c87' : '#991b1b',
                life: 2.1,
                maxLife: 2.1,
                pierce: 0,
                hitIds: new Set(),
              });
            }
            // In Phase 2 & 3, also fire an aimed crimson spear volley directly at the player!
            if (en.phase >= 2) {
              const aim = Math.atan2(this.player.y - en.y, this.player.x - en.x);
              const fan = en.phase === 3 ? 5 : 3;
              const mid = (fan - 1) / 2;
              for (let j = 0; j < fan; j++) {
                const ang = aim + (j - mid) * 0.2;
                this.projectiles.push({
                  id: `ep_${this.projIdCounter++}`,
                  fromPlayer: false,
                  x: en.x,
                  y: en.y,
                  vx: Math.cos(ang) * 305,
                  vy: Math.sin(ang) * 305,
                  radius: 9,
                  dmg: Math.round(en.dmg * 0.92),
                  isCrit: false,
                  isMagic: true,
                  color: '#fb923c',
                  glowColor: '#9a3412',
                  life: 1.9,
                  maxLife: 1.9,
                  pierce: 0,
                  hitIds: new Set(),
                });
              }
            }
          }

          if (en.kind === 'boss_aurelius' || en.kind === 'boss_aldemar') {
            const isAldemar = en.kind === 'boss_aldemar';
            const boltCount = en.phase === 3 ? 14 : en.phase === 2 ? 10 : 6;
            const boltSpeed = en.phase === 3 ? 250 : 220;
            for (let i = 0; i < boltCount; i++) {
              const a = (Math.PI * 2 * i) / boltCount + this.worldTime * 0.8;
              this.projectiles.push({
                id: `ep_${this.projIdCounter++}`,
                fromPlayer: false,
                x: en.x,
                y: en.y,
                vx: Math.cos(a) * boltSpeed,
                vy: Math.sin(a) * boltSpeed,
                radius: en.phase === 3 ? 9 : 7,
                dmg: Math.round(en.dmg * 0.85),
                isCrit: false,
                isMagic: true,
                color: isAldemar ? '#38bdf8' : '#fde047',
                glowColor: isAldemar ? '#1e40af' : '#b45309',
                life: 2.0,
                maxLife: 2.0,
                pierce: 0,
                hitIds: new Set(),
              });
            }
          }

          en.state = 'chase';
          en.specialCooldown = en.phase === 3 ? 3.1 : en.phase === 2 ? 4.1 : 5.6;
        }
        continue;
      }

      // High King Aurelius IV. & High King Aldemar III. (Lv. 120) royal phases & paladin summons!
      if (en.kind === 'boss_aurelius') {
        if (en.phase === 1 && en.hp < en.maxHp * 0.65) {
          en.phase = 2;
          sfx.playBossRoar();
          this.addShake(0.35, 9);
          this.addFloatingText(en.x, en.y - 64, 'FÁZE 2: SLUNEČNÍ SOUD!', '#facc15', 18);
          this.spawnParticles(en.x, en.y, '#facc15', 30, 160, 'boss');
          this.callbacks.onToast('Velekrál Aurelius IV. povolává Sluneční paladiny!', 'danger');
          const p1 = makeEnemyEntity(`asum_p2_${Date.now()}_0`, 'sun_paladin', en.x - 95, en.y + 45, { alignment: 'good', kingdomId: 'svetlohrad' });
          const p2 = makeEnemyEntity(`asum_p2_${Date.now()}_1`, 'sun_paladin', en.x + 95, en.y + 45, { alignment: 'good', kingdomId: 'svetlohrad' });
          p1.provoked = true;
          p2.provoked = true;
          this.world.enemies.push(p1, p2);
        } else if (en.phase === 2 && en.hp < en.maxHp * 0.3) {
          en.phase = 3;
          sfx.playBossRoar();
          this.addShake(0.45, 11);
          this.addFloatingText(en.x, en.y - 68, 'FÁZE 3: HNĚV VELEKRÁLE!', '#fde047', 19);
          this.spawnParticles(en.x, en.y, '#fde047', 38, 190, 'boss');
          this.callbacks.onToast('Velekrál Aurelius IV. uvolnil zlatou auru Koruny Světla!', 'danger');
        }
      } else if (en.kind === 'boss_aldemar') {
        if (en.phase === 1 && en.hp < en.maxHp * 0.65) {
          en.phase = 2;
          sfx.playBossRoar();
          this.addShake(0.35, 9);
          this.addFloatingText(en.x, en.y - 64, 'FÁZE 2: ROZKAZ LVÍ GARDY!', '#38bdf8', 18);
          this.spawnParticles(en.x, en.y, '#38bdf8', 30, 160, 'boss');
          this.callbacks.onToast('Nejvyšší král Aldemar III. povolává Lví paladiny Lumerie!', 'danger');
          const p1 = makeEnemyEntity(`alsum_p2_${Date.now()}_0`, 'sun_paladin', en.x - 95, en.y + 45, { alignment: 'good', kingdomId: 'lumeria' });
          const p2 = makeEnemyEntity(`alsum_p2_${Date.now()}_1`, 'sun_paladin', en.x + 95, en.y + 45, { alignment: 'good', kingdomId: 'lumeria' });
          p1.provoked = true;
          p2.provoked = true;
          this.world.enemies.push(p1, p2);
        } else if (en.phase === 2 && en.hp < en.maxHp * 0.3) {
          en.phase = 3;
          sfx.playBossRoar();
          this.addShake(0.45, 11);
          this.addFloatingText(en.x, en.y - 68, 'FÁZE 3: SOUD KORUNY LUMERIE!', '#7dd3fc', 19);
          this.spawnParticles(en.x, en.y, '#7dd3fc', 38, 190, 'boss');
          this.callbacks.onToast('Král Aldemar III. pozvedl Safírovou pečeť Lumerie!', 'danger');
        }
      }

      // Do not chase into safe towns unless enemy is a kingdom soldier, border defender, betrayed ally, or provoked!
      const playerSafe =
        this.currentBiome === 'sanctuary' &&
        !this.activeDungeon &&
        en.alignment !== 'good' &&
        !en.kingdomId &&
        !en.fieldBattleId &&
        !en.provoked &&
        !en.isBetrayedFormerKnight &&
        !en.borderTerritoryId;
      const distFromSpawn = Math.hypot(en.x - en.spawnX, en.y - en.spawnY);
      const isAggressive = this.isEnemyHostileToPlayer(en);
      const effectiveAggroRange = en.provoked ? Math.max(en.aggroRange, 300) : en.aggroRange;
      const isHighMonarch =
        en.kind === 'boss_malakor' || en.kind === 'boss_aurelius' || en.kind === 'boss_aldemar';
      const maxLeash = isHighMonarch ? 680 : en.isFloorWarden || en.isBetrayedFormerKnight ? 640 : 460;

      if (en.rallyTimer && en.rallyTimer > 0) {
        en.rallyTimer = Math.max(0, en.rallyTimer - stepDt);
      }
      if (en.moraleBroken && (en.routTimer ?? 0) > 0) {
        en.routTimer = Math.max(0, (en.routTimer ?? 0) - stepDt);
        if (en.routTimer <= 0) {
          en.moraleBroken = false;
        } else {
          // Panicking routed unit flees directly away from player & frontline without attacking!
          en.state = 'chase';
          const awayX = en.x - this.player.x;
          const awayY = en.y - this.player.y;
          const awayDist = Math.max(1, Math.hypot(awayX, awayY));
          if (Math.abs(awayX) > 2) en.facing = awayX >= 0 ? 1 : -1;
          const fleeSpd = en.moveSpeed * 1.14 * stepDt;
          const fx = (awayX / awayDist) * fleeSpd;
          const fy = (awayY / awayDist) * fleeSpd;
          if (!this.collidesWorld(en.x + fx, en.y, en.radius * 0.65)) en.x += fx;
          if (!this.collidesWorld(en.x, en.y + fy, en.radius * 0.65)) en.y += fy;
          continue;
        }
      }

      if (isAggressive && !playerSafe && this.player.hp > 0 && distToPlayer < effectiveAggroRange && distFromSpawn < maxLeash) {
        en.state = 'chase';
        const isWarSoldier = Boolean(en.kingdomId && isAtWarWithPlayer(this.player, en.kingdomId));
        const warTempoMult = isWarSoldier ? 1.09 : 1;

        // Smart Front-Line Target Spreading:
        // Do NOT let every single hostile enemy tunnel-vision the player!
        // Cap direct player focus to 2-3 foes and spread remaining enemies onto nearby player soldiers, knights & legionnaires!
        type ChaseTarget =
          | { kind: 'player'; x: number; y: number; dist: number }
          | { kind: 'soldier'; entity: EnemyEntity; x: number; y: number; dist: number }
          | { kind: 'knight'; entity: NonNullable<PlayerState['hiredKnights']>[number]; x: number; y: number; dist: number }
          | { kind: 'evil'; entity: NonNullable<PlayerState['evilArmy']>[number]; x: number; y: number; dist: number };

        const playerFocusCap = en.isBoss || en.isChampion ? 3 : 2;
        const playerSpreadPenalty = enemiesFocusingPlayer >= playerFocusCap ? 215 : 0;
        let chosen: ChaseTarget = {
          kind: 'player',
          x: this.player.x,
          y: this.player.y,
          dist: distToPlayer,
        };
        let bestScore = distToPlayer + playerSpreadPenalty;
        const maxAllyScan = Math.max(effectiveAggroRange + 70, 340);

        for (const ally of this.nearbyPlayerSideUnits) {
          if (ally.state === 'dead' || ally.hp <= 0 || ally.id === en.id) continue;
          const ad = Math.hypot(ally.x - en.x, ally.y - en.y);
          if (ad < maxAllyScan && ad + 12 < bestScore) {
            bestScore = ad + 12;
            chosen = { kind: 'soldier', entity: ally, x: ally.x, y: ally.y, dist: ad };
          }
        }
        for (const hk of this.player.hiredKnights ?? []) {
          if (!hk.active || (hk.hp ?? 1) <= 0 || hk.x === undefined || hk.y === undefined) continue;
          const kd = Math.hypot(hk.x - en.x, hk.y - en.y);
          if (kd < maxAllyScan && kd + 14 < bestScore) {
            bestScore = kd + 14;
            chosen = { kind: 'knight', entity: hk, x: hk.x, y: hk.y, dist: kd };
          }
        }
        for (const eu of this.player.evilArmy ?? []) {
          if (!eu.active || eu.hp <= 0 || eu.x === undefined || eu.y === undefined) continue;
          const ed = Math.hypot(eu.x - en.x, eu.y - en.y);
          if (ed < maxAllyScan && ed + 14 < bestScore) {
            bestScore = ed + 14;
            chosen = { kind: 'evil', entity: eu, x: eu.x, y: eu.y, dist: ed };
          }
        }

        if (chosen.kind === 'player') {
          enemiesFocusingPlayer++;
        }

        const dx = chosen.x - en.x;
        const dy = chosen.y - en.y;
        const distToTarget = Math.max(1, chosen.dist);
        if (Math.abs(dx) > 4) en.facing = dx >= 0 ? 1 : -1;

        // Boss triggers telegraphed special AoE
        if (en.isBoss && en.specialCooldown <= 0 && distToTarget < (isHighMonarch ? 350 : 260)) {
          en.state = 'telegraph';
          en.telegraphMax = en.phase === 3 ? 0.72 : en.phase === 2 ? 0.85 : 1.02;
          en.telegraphTimer = en.telegraphMax;
          en.telegraphX = chosen.x;
          en.telegraphY = chosen.y;
          en.telegraphRadius = isHighMonarch
            ? en.phase === 3 ? 152 : en.phase === 2 ? 136 : 120
            : 88;
          continue;
        }

        // Ranged Citadel casters, seraphs, liches & archers fire enemy bolts at medium range (aiming at their spread target!)
        const defEnemy = ENEMY_DEFS[en.kind];
        const ranged = defEnemy?.rangedAttack;
        if (ranged && distToTarget > en.attackRange * 1.1 && distToTarget <= ranged.range && en.attackTimer <= 0) {
          en.attackTimer = (en.attackCooldown * (en.phase >= 2 ? 0.9 : 1.12)) / warTempoMult;
          const baseAng = Math.atan2(dy, dx);
          const count = ranged.burst ?? 1;
          const mid = (count - 1) / 2;
          for (let bIdx = 0; bIdx < count; bIdx++) {
            const ang = baseAng + (bIdx - mid) * 0.22;
            this.projectiles.push({
              id: `ep_${this.projIdCounter++}`,
              fromPlayer: false,
              sourceFactionId: en.kingdomId,
              x: en.x,
              y: en.y,
              vx: Math.cos(ang) * ranged.speed,
              vy: Math.sin(ang) * ranged.speed,
              radius: 7,
              dmg: Math.round(en.dmg * (count > 1 ? 0.78 : 0.92)),
              isCrit: false,
              isMagic: true,
              color: ranged.color,
              glowColor: ranged.glowColor,
              life: 1.75,
              maxLife: 1.75,
              pierce: 0,
              hitIds: new Set(),
            });
          }
        }

        // Check if an active hired knight, dark army unit, or player's personal sovereign soldier is body-blocking right in melee range!
        let meleeKnightTarget: NonNullable<PlayerState['hiredKnights']>[number] | null =
          chosen.kind === 'knight' && chosen.dist <= en.attackRange + 14 ? chosen.entity : null;
        let meleeEvilTarget: NonNullable<PlayerState['evilArmy']>[number] | null =
          chosen.kind === 'evil' && chosen.dist <= en.attackRange + 14 ? chosen.entity : null;
        let meleeSoldierTarget: EnemyEntity | null =
          chosen.kind === 'soldier' && chosen.dist <= en.attackRange + 14 ? chosen.entity : null;
        if (!meleeKnightTarget && !meleeEvilTarget && !meleeSoldierTarget) {
          let meleeAllyDist = en.attackRange + 14;
          for (const hk of this.player.hiredKnights ?? []) {
            if (!hk.active || hk.x === undefined || hk.y === undefined) continue;
            const kd = Math.hypot(hk.x - en.x, hk.y - en.y);
            if (kd < meleeAllyDist) {
              meleeAllyDist = kd;
              meleeKnightTarget = hk;
            }
          }
          for (const eu of this.player.evilArmy ?? []) {
            if (!eu.active || eu.x === undefined || eu.y === undefined) continue;
            const ed = Math.hypot(eu.x - en.x, eu.y - en.y);
            if (ed < meleeAllyDist) {
              meleeAllyDist = ed;
              meleeKnightTarget = null;
              meleeEvilTarget = eu;
            }
          }
          for (const ally of this.nearbyPlayerSideUnits) {
            if (ally.state === 'dead') continue;
            const ad = Math.hypot(ally.x - en.x, ally.y - en.y);
            if (ad < meleeAllyDist) {
              meleeAllyDist = ad;
              meleeKnightTarget = null;
              meleeEvilTarget = null;
              meleeSoldierTarget = ally;
            }
          }
        }

        // Ranged archers/mages tactically kite slightly back if target closes too tight!
        if (ranged && !en.isBoss && distToTarget < 78 && !meleeKnightTarget && !meleeEvilTarget && !meleeSoldierTarget) {
          const kiteSpd = en.moveSpeed * 0.72 * dt;
          const kx = -(dx / distToTarget) * kiteSpd;
          const ky = -(dy / distToTarget) * kiteSpd;
          if (!this.collidesWorld(en.x + kx, en.y, en.radius * 0.65)) en.x += kx;
          if (!this.collidesWorld(en.x, en.y + ky, en.radius * 0.65)) en.y += ky;
        } else if (
          distToTarget > en.attackRange &&
          !meleeKnightTarget &&
          !meleeEvilTarget &&
          !meleeSoldierTarget &&
          !(ranged && distToTarget < ranged.range * 0.78)
        ) {
          const speed =
            en.moveSpeed *
            warTempoMult *
            (en.slowTimer > 0 ? 0.65 : 1) *
            (en.phase === 3 ? 1.28 : en.phase === 2 ? 1.15 : 1);
          const nx = (dx / distToTarget) * speed * dt;
          const ny = (dy / distToTarget) * speed * dt;
          if (!this.collidesWorld(en.x + nx, en.y, en.radius * 0.65)) en.x += nx;
          if (!this.collidesWorld(en.x, en.y + ny, en.radius * 0.65)) en.y += ny;
        } else if (en.attackTimer <= 0 && (distToTarget <= en.attackRange + 8 || meleeSoldierTarget || meleeKnightTarget || meleeEvilTarget)) {
          en.attackTimer = (en.attackCooldown * (en.phase === 3 ? 0.75 : en.phase === 2 ? 0.85 : 1)) / warTempoMult;
          const hitDmg = en.dmg * (en.phase === 3 ? 1.22 : en.phase === 2 ? 1.08 : 1) * (isWarSoldier ? 1.06 : 1);
          if (chosen.kind === 'player' && distToPlayer <= en.attackRange + 6) {
            this.damagePlayer(hitDmg, en);
          } else if (distToPlayer <= en.attackRange + 6 && !meleeSoldierTarget && !meleeKnightTarget && !meleeEvilTarget) {
            this.damagePlayer(hitDmg, en);
          }
          if (en.kind === 'boss_malakor') {
            this.damageAlliesInRadius(en.x, en.y, en.attackRange + 34, hitDmg * 1.15, en);
          } else if (en.isBoss || en.isChampion) {
            this.damageAlliesInRadius(en.x, en.y, en.attackRange + 20, hitDmg * 0.9, en);
          } else if (meleeSoldierTarget) {
            const armorMit = 100 / (100 + meleeSoldierTarget.defense * 0.72);
            const sDmg = Math.max(5, Math.round(hitDmg * armorMit));
            meleeSoldierTarget.hp -= sDmg;
            meleeSoldierTarget.hitFlash = 0.16;
            this.addFloatingText(meleeSoldierTarget.x, meleeSoldierTarget.y - 26, `-${sDmg}`, '#fb7185', 11);
            if (meleeSoldierTarget.hp <= 0) {
              meleeSoldierTarget.hp = 0;
              meleeSoldierTarget.state = 'dead';
              meleeSoldierTarget.respawnTimer = 999999999;
              this.syncOnScreenUnitCasualty(meleeSoldierTarget);
              this.awardUnitKillAndPromote(en, en.name);
              this.spawnParticles(meleeSoldierTarget.x, meleeSoldierTarget.y, '#ef4444', 8, 85, 'hit');
            }
          } else if (meleeKnightTarget) {
            this.damageHiredKnight(meleeKnightTarget, hitDmg, en);
          } else if (meleeEvilTarget) {
            this.damageEvilArmyUnit(meleeEvilTarget, hitDmg, en);
          }
          const targetX =
            meleeSoldierTarget?.x ?? meleeKnightTarget?.x ?? meleeEvilTarget?.x ?? chosen.x;
          const targetY =
            meleeSoldierTarget?.y ?? meleeKnightTarget?.y ?? meleeEvilTarget?.y ?? chosen.y;
          const swingAng = Math.atan2(targetY - en.y, targetX - en.x);
          this.slashes.push({
            x: en.x,
            y: en.y,
            angle: swingAng,
            radius: en.attackRange + (en.kind === 'boss_malakor' ? 20 : 8),
            color: en.phase === 3 ? '#f43f5e' : '#f87171',
            life: 0.16,
            maxLife: 0.16,
          });
        }
      } else if (this.tryRunFactionBattleOrSiegeAi(en, stepDt)) {
        // Handled visible soldier-vs-soldier, soldier-vs-monster, or siege-vs-building combat (#41, #43, #48, #53)
      } else {
        en.state = 'idle';
        // Calm neutral creature back down if player fled far away
        if (en.temperament === 'neutral' && en.provoked && distToPlayer > effectiveAggroRange * 1.25) {
          en.provoked = false;
        }
        const isPatrollingGuard = Boolean(
          en.isPlayerGarrison ||
            en.expeditionId ||
            en.borderTerritoryId ||
            en.id.startsWith('patrol_zone_') ||
            en.id.startsWith('live_patrol_') ||
            en.id.startsWith('war_front_')
        );
        if ((en.temperament === 'neutral' || isPatrollingGuard) && !en.provoked) {
          // Organic patrol route walking for village/kingdom guards & peaceful creatures
          const patrolLeash = isPatrollingGuard ? 98 : 54;
          en.wanderTimer = (en.wanderTimer ?? 2.0) - stepDt;
          if (en.wanderTimer <= 0) {
            en.wanderTimer = isPatrollingGuard ? 2.2 + Math.random() * 2.4 : 1.8 + Math.random() * 2.8;
            if (distFromSpawn > patrolLeash) {
              en.wanderAngle = Math.atan2(en.spawnY - en.y, en.spawnX - en.x) + (Math.random() - 0.5) * 0.55;
            } else {
              en.wanderAngle = Math.random() * Math.PI * 2;
            }
          }
          if ((en.wanderTimer ?? 0) > (isPatrollingGuard ? 0.55 : 0.75)) {
            const ang = en.wanderAngle ?? 0;
            const wStep = en.moveSpeed * (isPatrollingGuard ? 0.42 : 0.34) * stepDt;
            const nx = Math.cos(ang) * wStep;
            const ny = Math.sin(ang) * wStep;
            if (Math.abs(nx) > 0.05) en.facing = nx >= 0 ? 1 : -1;
            if (!this.collidesWorld(en.x + nx, en.y, en.radius * 0.65)) en.x += nx;
            if (!this.collidesWorld(en.x, en.y + ny, en.radius * 0.65)) en.y += ny;
          }
        } else if (distFromSpawn > 16) {
          // Return gently toward spawn point
          const dx = en.spawnX - en.x;
          const dy = en.spawnY - en.y;
          const step = en.moveSpeed * 0.7 * stepDt;
          en.x += (dx / distFromSpawn) * step;
          en.y += (dy / distFromSpawn) * step;
        }
      }
    }

    this.activeBoss = closestBoss;
  }

  private getCivilianWartimeBehavior(npc: WorldNPC): {
    active: boolean;
    tag?: string;
    targetPos?: { x: number; y: number };
    speedMult?: number;
  } {
    if (this.activeDungeon || npc.role === 'guard' || npc.role === 'knight_captain') {
      return { active: false };
    }
    const wp = ensureWorldPolitics(this.player);
    const nRealm: KingdomRealmId =
      npc.kingdomId ?? (npc.settlementId === 'svetlohrad' ? 'svetlohrad' : 'lumeria');
    const underSiege = wp.activeForeignSiege?.realmId === nRealm;
    const wartimeNearHero =
      isAtWarWithPlayer(this.player, nRealm) &&
      Math.hypot(this.player.x - npc.x, this.player.y - npc.y) < 460;

    if (!underSiege && !wartimeNearHero) {
      return { active: false };
    }

    const dayOrigin = npc.dayPos ?? { x: npc.x, y: npc.y };
    let hash = 0;
    for (let i = 0; i < npc.id.length; i++) hash = (hash * 31 + npc.id.charCodeAt(i)) | 0;
    const bucket = Math.abs(hash) % 4;

    if (bucket === 0 || npc.role === 'elder') {
      // Seek sanctuary in local church/temple (#49)
      const chapel = this.world.buildings.find(
        (b) => b.spriteKey === 'gothic_chapel' && Math.hypot(b.x - dayOrigin.x, b.y - dayOrigin.y) < 1200
      );
      return {
        active: true,
        tag: '[Úkryt v chrámu]',
        targetPos: chapel ? { x: chapel.x, y: chapel.y + 44 } : { x: dayOrigin.x - 90, y: dayOrigin.y - 60 },
        speedMult: 1.85,
      };
    }
    if (bucket === 1) {
      // Hide inside/beside nearest sturdy hall or tavern (#49)
      return {
        active: true,
        tag: '[V úkrytu]',
        targetPos: { x: dayOrigin.x - 42, y: dayOrigin.y - 48 },
        speedMult: 1.75,
      };
    }
    if (bucket === 2) {
      // Flee city outskirts as refugee (#49)
      const awayAng = Math.atan2(dayOrigin.y - this.player.y, dayOrigin.x - this.player.x);
      return {
        active: true,
        tag: '[Prchá z města]',
        targetPos: {
          x: dayOrigin.x + Math.cos(awayAng) * 210,
          y: dayOrigin.y + Math.sin(awayAng) * 210,
        },
        speedMult: 2.05,
      };
    }
    // Opportunistic chaos / scavenging around stalls (#49)
    return {
      active: true,
      tag: '[Zmatek ve městě]',
      targetPos: {
        x: dayOrigin.x + Math.sin(this.worldTime * 1.4 + hash) * 54,
        y: dayOrigin.y + Math.cos(this.worldTime * 1.4 + hash) * 42,
      },
      speedMult: 1.5,
    };
  }

  private updateNpcPatrols(dt: number) {
    const clock = getWorldClock(this.player.playTimeSec);
    const activeSimDist = this.settings.powerSaver ? 560 : 760;

    for (const npc of this.world.npcs) {
      if (this.player.slainCivilianNpcIds?.includes(npc.id)) continue;
      if (npc.id === 'npc_king_aldemar' && isKingdomKingSlain(this.player, 'lumeria')) continue;
      if (!npc.dayPos) {
        npc.dayPos = { x: npc.x, y: npc.y };
      }
      if ((npc.hitFlash ?? 0) > 0) npc.hitFlash = Math.max(0, (npc.hitFlash ?? 0) - dt);
      if ((npc.attackTimer ?? 0) > 0) npc.attackTimer = Math.max(0, (npc.attackTimer ?? 0) - dt);

      const sched = resolveNpcScheduleState(npc, clock);
      const npcMeta = npc as WorldNPC & { _lastNightState?: boolean; _wartimeTag?: string };
      if (npcMeta._lastNightState !== undefined && npcMeta._lastNightState !== clock.isNight) {
        npc.patrolIdx = 0;
        npc.waitTimer = 0;
      }
      npcMeta._lastNightState = clock.isNight;

      // Chapter 25: Offscreen NPCs snap cleanly to their scheduled time-based anchor/patrol without per-frame path math!
      const distToHero = Math.hypot(this.player.x - npc.x, this.player.y - npc.y);
      if (distToHero > activeSimDist) {
        npcMeta._wartimeTag = undefined;
        const snapPt =
          sched.activePatrol && sched.activePatrol.length > 0
            ? sched.activePatrol[(npc.patrolIdx ?? 0) % sched.activePatrol.length]
            : sched.anchorPos;
        npc.x = snapPt.x;
        npc.y = snapPt.y;
        continue;
      }

      // Hostile NPCs (merchants, blacksmiths, innkeepers, elders, guards, captains & armed villagers!) fight back!
      if (this.isNpcHostileToPlayer(npc)) {
        this.ensureNpcCombatStats(npc);
        npcMeta._wartimeTag = '[BOJUJE!]';
        let bestKind: 'player' | 'knight' | 'evil' | 'army' | null = null;
        let bestDist = 410;
        let tx = this.player.x;
        let ty = this.player.y;
        let targetKnight: NonNullable<PlayerState['hiredKnights']>[number] | null = null;
        let targetEvil: NonNullable<PlayerState['evilArmy']>[number] | null = null;
        let targetArmy: EnemyEntity | null = null;

        if (this.player.hp > 0 && distToHero < bestDist) {
          bestDist = distToHero;
          bestKind = 'player';
          tx = this.player.x;
          ty = this.player.y;
        }
        for (const hk of this.player.hiredKnights ?? []) {
          if (!hk.active || hk.x === undefined || hk.y === undefined) continue;
          const d = Math.hypot(hk.x - npc.x, hk.y - npc.y);
          if (d < bestDist) {
            bestDist = d;
            bestKind = 'knight';
            tx = hk.x;
            ty = hk.y;
            targetKnight = hk;
          }
        }
        for (const u of this.player.evilArmy ?? []) {
          if (!u.active || u.x === undefined || u.y === undefined) continue;
          const d = Math.hypot(u.x - npc.x, u.y - npc.y);
          if (d < bestDist) {
            bestDist = d;
            bestKind = 'evil';
            tx = u.x;
            ty = u.y;
            targetEvil = u;
          }
        }
        for (let aIdx = 0; aIdx < this.nearbyPlayerSideUnits.length; aIdx++) {
          const en = this.nearbyPlayerSideUnits[aIdx];
          if (en.state === 'dead' || (!en.isPlayerArmyUnit && !en.isPlayerGarrison)) continue;
          const d = Math.hypot(en.x - npc.x, en.y - npc.y);
          if (d < bestDist) {
            bestDist = d;
            bestKind = 'army';
            tx = en.x;
            ty = en.y;
            targetArmy = en;
          }
        }

        const leashFromHome = Math.hypot(npc.x - npc.dayPos.x, npc.y - npc.dayPos.y);
        if (bestKind && leashFromHome < 520) {
          const dx = tx - npc.x;
          const dy = ty - npc.y;
          if (Math.abs(dx) > 3) npc.facing = dx >= 0 ? 1 : -1;
          const reach = npc.isRangedNpc ? 205 : 38;
          if (bestDist > reach) {
            const spd = Math.max(88, (npc.patrolSpeed ?? 38) * 2.45) * dt;
            const nx = (dx / Math.max(1, bestDist)) * spd;
            const ny = (dy / Math.max(1, bestDist)) * spd;
            if (!this.collidesWorld(npc.x + nx, npc.y, 10)) npc.x += nx;
            if (!this.collidesWorld(npc.x, npc.y + ny, 10)) npc.y += ny;
          } else if ((npc.attackTimer ?? 0) <= 0) {
            npc.attackTimer = npc.isRangedNpc ? 1.25 : 0.95;
            const atkDmg = npc.dmg ?? 24;
            const ang = Math.atan2(dy, dx);
            if (npc.isRangedNpc) {
              this.projectiles.push({
                id: `npcp_${this.projIdCounter++}`,
                fromPlayer: false,
                sourceFactionId: this.getNpcRealm(npc) ?? undefined,
                x: npc.x,
                y: npc.y,
                vx: Math.cos(ang) * 315,
                vy: Math.sin(ang) * 315,
                radius: 6,
                dmg: atkDmg,
                isCrit: false,
                isMagic: npc.role !== 'merchant',
                color: npc.role === 'merchant' ? '#fbbf24' : '#fb923c',
                glowColor: '#9a3412',
                life: 1.4,
                maxLife: 1.4,
                pierce: 0,
                hitIds: new Set(),
              });
            } else {
              this.slashes.push({
                x: npc.x,
                y: npc.y,
                angle: ang,
                radius: 38,
                color: '#ef4444',
                life: 0.16,
                maxLife: 0.16,
              });
              if (bestKind === 'player') {
                this.damagePlayer(atkDmg, undefined, true);
              } else if (bestKind === 'knight' && targetKnight) {
                this.damageHiredKnight(targetKnight, atkDmg);
              } else if (bestKind === 'evil' && targetEvil) {
                this.damageEvilArmyUnit(targetEvil, atkDmg);
              } else if (bestKind === 'army' && targetArmy) {
                const mit = 100 / (100 + targetArmy.defense * 0.72);
                const dVal = Math.max(5, Math.round(atkDmg * mit));
                targetArmy.hp -= dVal;
                targetArmy.hitFlash = 0.16;
                this.addFloatingText(targetArmy.x, targetArmy.y - 26, `-${dVal}`, '#f87171', 11);
                if (targetArmy.hp <= 0) {
                  targetArmy.hp = 0;
                  targetArmy.state = 'dead';
                  targetArmy.respawnTimer = 999999999;
                  this.syncOnScreenUnitCasualty(targetArmy);
                  this.spawnParticles(targetArmy.x, targetArmy.y, '#ef4444', 8, 85, 'hit');
                }
              }
            }
          }
          continue;
        }
      }

      // Chapter 49: Civilian reactions when city is under siege from another faction
      const warBeh = this.getCivilianWartimeBehavior(npc);
      if (warBeh.active && warBeh.targetPos) {
        npcMeta._wartimeTag = warBeh.tag;
        const dx = warBeh.targetPos.x - npc.x;
        const dy = warBeh.targetPos.y - npc.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 10) {
          const spd = (npc.patrolSpeed ?? 36) * (warBeh.speedMult ?? 1.7) * dt;
          npc.x += (dx / dist) * Math.min(dist, spd);
          npc.y += (dy / dist) * Math.min(dist, spd);
          npc.facing = dx >= 0 ? 1 : -1;
        }
        continue;
      }
      npcMeta._wartimeTag = undefined;

      if (sched.activePatrol && sched.activePatrol.length >= 2) {
        if ((npc.waitTimer ?? 0) > 0) {
          npc.waitTimer = Math.max(0, (npc.waitTimer ?? 0) - dt);
          continue;
        }
        const idx = npc.patrolIdx ?? 0;
        const target = sched.activePatrol[idx % sched.activePatrol.length];
        const dx = target.x - npc.x;
        const dy = target.y - npc.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 10) {
          npc.patrolIdx = (idx + 1) % sched.activePatrol.length;
          npc.waitTimer = 1.6 + Math.random() * 1.4;
        } else {
          const spd = (npc.patrolSpeed ?? 36) * dt;
          npc.x += (dx / dist) * spd;
          npc.y += (dy / dist) * spd;
          npc.facing = dx >= 0 ? 1 : -1;
        }
      } else {
        // Walk smoothly toward scheduled day workpost or night home/tavern
        const dx = sched.anchorPos.x - npc.x;
        const dy = sched.anchorPos.y - npc.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 6) {
          const spd = (npc.patrolSpeed ?? 34) * dt;
          const step = Math.min(dist, spd);
          npc.x += (dx / dist) * step;
          npc.y += (dy / dist) * step;
          npc.facing = dx >= 0 ? 1 : -1;
        }
      }
    }
  }

  private updateHiredKnights(dt: number) {
    const hired = this.player.hiredKnights ?? [];
    const active = hired.filter((k) => k.active);
    if (active.length === 0) return;

    this.knightHealTimer += dt;
    const stats = this.getStats();

    active.forEach((hk, i) => {
      const def = KNIGHT_DEFS.find((d) => d.id === hk.knightId);
      if (!def) return;
      const kMax = this.getKnightMaxHp(def);
      hk.maxHp = kMax;
      if (hk.hp === undefined) hk.hp = kMax;
      if (hk.hp <= 0) return; // Fallen knights stay permanently dead until hired anew!
      if (hk.hp > kMax * 1.5) hk.hp = kMax;
      if (hk.hitFlash && hk.hitFlash > 0) hk.hitFlash = Math.max(0, hk.hitFlash - dt);

      if (hk.x === undefined || hk.y === undefined) {
        hk.x = this.player.x + (i - 1) * 44;
        hk.y = this.player.y + 30;
      }

      // Gentle passive out-of-combat recovery inside peaceful settlements
      if (this.currentSettlement !== null && hk.hp < kMax) {
        hk.hp = Math.min(kMax, hk.hp + kMax * 0.1 * dt);
      }

      // Paladin Elena periodically heals player AND wounded active knights
      if (def.id === 'knight_elena' && this.knightHealTimer >= 7.5 && this.player.hp > 0) {
        this.knightHealTimer = 0;
        const healAmt = Math.max(18, Math.round(stats.maxHp * 0.1));
        this.player.hp = Math.min(stats.maxHp, this.player.hp + healAmt);
        this.spawnParticles(this.player.x, this.player.y, '#fde047', 12, 75);
        this.addFloatingText(this.player.x, this.player.y - 32, `+${healAmt} HP (Elena)`, '#fde047', 12);
        for (const ally of active) {
          const aMax = ally.maxHp ?? kMax;
          if (ally.hp < aMax) {
            ally.hp = Math.min(aMax, ally.hp + Math.round(aMax * 0.18));
          }
        }
      }

      // Find nearest HOSTILE enemy or HOSTILE NPC around player
      let target: EnemyEntity | null = null;
      let targetNpc: WorldNPC | null = null;
      let bestD = 260;
      for (let eIdx = 0; eIdx < this.nearbyLivingActors.length; eIdx++) {
        const en = this.nearbyLivingActors[eIdx];
        if (!this.isEnemyHostileToPlayer(en)) continue;
        const d = Math.hypot(en.x - this.player.x, en.y - this.player.y);
        if (d < bestD) {
          bestD = d;
          target = en;
        }
      }
      if (!target) {
        for (const npc of this.world.npcs) {
          if (!this.isNpcHostileToPlayer(npc)) continue;
          const d = Math.hypot(npc.x - this.player.x, npc.y - this.player.y);
          if (d < bestD) {
            bestD = d;
            targetNpc = npc;
          }
        }
      }

      const foeX = target?.x ?? targetNpc?.x;
      const foeY = target?.y ?? targetNpc?.y;
      const angleOffset = (i - (active.length - 1) / 2) * 0.9;
      const desiredX = foeX !== undefined ? foeX + Math.cos(angleOffset) * 38 : this.player.x + Math.cos(angleOffset + 2.4) * 52;
      const desiredY = foeY !== undefined ? foeY + Math.sin(angleOffset) * 28 : this.player.y + 24 + i * 10;
      const dx = desiredX - hk.x;
      const dy = desiredY - hk.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 340) {
        hk.x = this.player.x - 36 + i * 24;
        hk.y = this.player.y + 22;
      } else if (dist > 14) {
        const spd = 172 * dt;
        hk.x += (dx / dist) * spd;
        hk.y += (dy / dist) * spd;
      }

      const curCd = Math.max(0, (this.knightAttackTimers.get(hk.knightId) ?? 0) - dt);
      this.knightAttackTimers.set(hk.knightId, curCd);
      if (
        foeX !== undefined &&
        foeY !== undefined &&
        curCd <= 0 &&
        Math.hypot(foeX - hk.x, foeY - hk.y) < (def.heroClass === 'warrior' ? 75 : 220)
      ) {
        this.knightAttackTimers.set(hk.knightId, def.id === 'knight_bronek' ? 0.85 : 1.15);
        const vetDmgBonus = 1 + (hk.veteranRank ?? 0) * 0.16;
        const kDmg = Math.max(8, Math.round(stats.dmg * def.dmgMult * vetDmgBonus));
        const ang = Math.atan2(foeY - hk.y, foeX - hk.x);
        if (def.heroClass === 'warrior') {
          this.slashes.push({ x: hk.x, y: hk.y, angle: ang, radius: 48, color: def.accentColor, life: 0.16, maxLife: 0.16 });
          if (target) {
            const wasAlive = target.state !== 'dead' && target.hp > 0;
            this.damageEnemy(target, kDmg, false, false);
            if (wasAlive && (target.state === 'dead' || target.hp <= 0)) {
              this.awardUnitKillAndPromote(
                {
                  name: def.name,
                  get kills() { return hk.kills; },
                  set kills(v) { hk.kills = v; },
                  get veteranRank() { return hk.veteranRank; },
                  set veteranRank(v) { hk.veteranRank = v; },
                  get hp() { return hk.hp ?? kMax; },
                  set hp(v) { hk.hp = v; },
                  get maxHp() { return hk.maxHp ?? kMax; },
                  set maxHp(v) { hk.maxHp = v; },
                  x: hk.x,
                  y: hk.y,
                },
                def.name
              );
            }
          } else if (targetNpc) {
            this.damageWorldNpc(targetNpc, kDmg, true);
          }
        } else {
          this.projectiles.push({
            id: `kp__${hk.knightId}__${this.projIdCounter++}`,
            fromPlayer: true,
            x: hk.x,
            y: hk.y,
            vx: Math.cos(ang) * 390,
            vy: Math.sin(ang) * 390,
            radius: 6,
            dmg: kDmg,
            isCrit: false,
            isMagic: def.heroClass === 'mage',
            color: def.accentColor,
            glowColor: def.accentColor,
            life: 0.8,
            maxLife: 0.8,
            pierce: 0,
            slowEnemy: def.id === 'knight_orion',
            hitIds: new Set(),
          });
        }
      }
    });
  }

  private updateEvilArmy(dt: number) {
    const army = (this.player.evilArmy ?? []).filter((u) => u.active);
    if (army.length === 0) return;

    // Chapter 31: Dark Army obeys only a truly dark sovereign (Karma <= -80 to keep deployed, -100 to recruit)
    if ((this.player.karma ?? 0) > -80) {
      for (const u of army) {
        u.active = false;
      }
      this.callbacks.onToast(
        'Tvá karma stoupla nad -80! Temná armáda odmítá poslouchat změkčilého pána a stáhla se do zálohy.',
        'danger'
      );
      this.callbacks.onHudSync();
      return;
    }

    const order = this.player.evilArmyOrder ?? 'follow';
    const plot = getOwnKingdomPlot(this.player.ownKingdom?.plotId);
    const kingdomAnchorX = plot.tx * TILE_SIZE;
    const kingdomAnchorY = plot.ty * TILE_SIZE;
    const nowSec = Math.floor(Date.now() / 1000);
    const furyMult = (this.player.evilArmyFuryUntilSec ?? 0) > nowSec ? 1.2 : 1;

    army.forEach((u, i) => {
      const def = ENEMY_DEFS[u.kind];
      if (!def) return;
      if (u.hitFlash && u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt);
      if (u.hp <= 0) return; // Fallen dark legionnaires stay permanently dead until recruited anew!
      if (u.x === undefined || u.y === undefined) {
        u.x = this.player.x + Math.cos(i * 1.1) * 56;
        u.y = this.player.y + Math.sin(i * 1.1) * 42;
      }

      const angOff = (i / Math.max(1, army.length)) * Math.PI * 2;
      let anchorX = this.player.x;
      let anchorY = this.player.y;
      let scanRange = 340;
      let maxLeash = 440;

      if (order === 'aggressive') {
        scanRange = 520;
        maxLeash = 600;
      } else if (order === 'hold') {
        anchorX = u.holdX ?? this.player.x;
        anchorY = u.holdY ?? this.player.y;
        scanRange = 290;
        maxLeash = 999999;
      } else if (order === 'defend_kingdom' && !this.world.isDungeon && this.player.ownKingdom?.owned) {
        anchorX = kingdomAnchorX;
        anchorY = kingdomAnchorY;
        scanRange = 460;
        maxLeash = 720;
      }

      // Target nearest hostile enemy OR hostile NPC around tactical anchor
      let target: EnemyEntity | null = null;
      let targetNpc: WorldNPC | null = null;
      let bestD = scanRange;
      for (let eIdx = 0; eIdx < this.nearbyLivingActors.length; eIdx++) {
        const en = this.nearbyLivingActors[eIdx];
        if (!this.isEnemyHostileToPlayer(en)) continue;
        const d = Math.hypot(en.x - anchorX, en.y - anchorY);
        if (d < bestD) {
          bestD = d;
          target = en;
        }
      }
      if (!target) {
        for (const npc of this.world.npcs) {
          if (!this.isNpcHostileToPlayer(npc)) continue;
          const d = Math.hypot(npc.x - anchorX, npc.y - anchorY);
          if (d < bestD) {
            bestD = d;
            targetNpc = npc;
          }
        }
      }

      const foeX = target?.x ?? targetNpc?.x;
      const foeY = target?.y ?? targetNpc?.y;
      const patrolRad = order === 'defend_kingdom' && !this.world.isDungeon ? 110 : 62;
      const desiredX = foeX !== undefined ? foeX + Math.cos(angOff) * 40 : anchorX + Math.cos(angOff + this.worldTime * 0.35) * patrolRad;
      const desiredY = foeY !== undefined ? foeY + Math.sin(angOff) * 32 : anchorY + Math.sin(angOff + this.worldTime * 0.35) * (patrolRad * 0.72);
      const dx = desiredX - u.x;
      const dy = desiredY - u.y;
      const dist = Math.hypot(dx, dy);
      if (dist > maxLeash) {
        u.x = anchorX + Math.cos(angOff) * 48;
        u.y = anchorY + Math.sin(angOff) * 36;
      } else if (dist > 14) {
        const moveBase = order === 'aggressive' ? 218 : 185;
        const spd = moveBase * dt;
        u.x += (dx / dist) * spd;
        u.y += (dy / dist) * spd;
      }

      const cd = Math.max(0, (this.evilArmyAttackTimers.get(u.id) ?? 0) - dt);
      this.evilArmyAttackTimers.set(u.id, cd);
      const isRanged = Boolean(def.rangedAttack);
      if (foeX !== undefined && foeY !== undefined && cd <= 0 && Math.hypot(foeX - u.x, foeY - u.y) < (isRanged ? 260 : 84)) {
        const cdMult = order === 'aggressive' ? 0.85 : 1;
        this.evilArmyAttackTimers.set(u.id, (isRanged ? 1.15 : 0.9) * cdMult);
        const ang = Math.atan2(foeY - u.y, foeX - u.x);
        const effDmg = Math.round(u.dmg * furyMult);
        if (isRanged) {
          this.projectiles.push({
            id: `ea__${u.id}__${this.projIdCounter++}`,
            fromPlayer: true,
            x: u.x,
            y: u.y,
            vx: Math.cos(ang) * 410,
            vy: Math.sin(ang) * 410,
            radius: 7,
            dmg: effDmg,
            isCrit: false,
            isMagic: true,
            color: '#c084fc',
            glowColor: '#7e22ce',
            life: 0.9,
            maxLife: 0.9,
            pierce: 0,
            hitIds: new Set(),
          });
        } else {
          this.slashes.push({ x: u.x, y: u.y, angle: ang, radius: 52, color: '#c084fc', life: 0.16, maxLife: 0.16 });
          if (target) {
            const wasAlive = target.state !== 'dead' && target.hp > 0;
            this.damageEnemy(target, effDmg, false, false);
            if (wasAlive && (target.state === 'dead' || target.hp <= 0)) {
              this.awardUnitKillAndPromote(u, u.name);
            }
          } else if (targetNpc) {
            this.damageWorldNpc(targetNpc, effDmg, true);
          }
        }
      }
    });
  }

  private updateCoopPeers(dt: number) {
    // Decay active co-op map ping beacons
    if (this.coopPings.length > 0) {
      for (let i = this.coopPings.length - 1; i >= 0; i--) {
        this.coopPings[i].life -= dt;
        if (this.coopPings[i].life <= 0) {
          this.coopPings.splice(i, 1);
        }
      }
    }

    const lerpFactor = Math.min(1, dt * 20);
    for (const peer of btCoop.peers) {
      if (!peer.isSimulated) {
        // Smooth 60 FPS velocity dead-reckoning + interpolation for real WebSocket / P2P / LAN players
        if (peer.targetX !== undefined && peer.targetY !== undefined) {
          if (peer.vx || peer.vy) {
            peer.targetX += (peer.vx ?? 0) * dt * 0.55;
            peer.targetY += (peer.vy ?? 0) * dt * 0.55;
          }
          peer.x += (peer.targetX - peer.x) * lerpFactor;
          peer.y += (peer.targetY - peer.y) * lerpFactor;
        }
        continue;
      }
      peer.level = this.player.level;
      if (peer.attackTimer > 0) peer.attackTimer = Math.max(0, peer.attackTimer - dt);

      // Find enemy near player
      let target: EnemyEntity | null = null;
      let bestD = 240;
      for (const en of this.world.enemies) {
        if (!this.isEnemyHostileToPlayer(en)) continue;
        const d = Math.hypot(en.x - this.player.x, en.y - this.player.y);
        if (d < bestD) {
          bestD = d;
          target = en;
        }
      }

      const desiredX = target ? target.x - 42 : this.player.x - 46;
      const desiredY = target ? target.y + 18 : this.player.y + 20;
      const dx = desiredX - peer.x;
      const dy = desiredY - peer.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 360) {
        peer.x = this.player.x - 40;
        peer.y = this.player.y + 16;
      } else if (dist > 18) {
        const spd = 165 * dt;
        peer.x += (dx / dist) * spd;
        peer.y += (dy / dist) * spd;
        peer.facing = dx >= 0 ? 1 : -1;
        peer.animState = 'walk';
      } else {
        peer.animState = 'idle';
      }

      if (target && peer.attackTimer <= 0 && Math.hypot(target.x - peer.x, target.y - peer.y) < 190) {
        peer.attackTimer = 1.05;
        peer.animState = peer.heroClass === 'mage' ? 'cast' : 'attack';
        peer.facing = target.x >= peer.x ? 1 : -1;
        const allyDmg = Math.max(8, Math.round(this.getStats().dmg * 0.55));
        const ang = Math.atan2(target.y - peer.y, target.x - peer.x);
        if (peer.heroClass === 'warrior') {
          this.slashes.push({ x: peer.x, y: peer.y, angle: ang, radius: 52, color: '#60a5fa', life: 0.16, maxLife: 0.16 });
          this.damageEnemy(target, allyDmg, false, false);
        } else {
          this.projectiles.push({
            id: `cp_${this.projIdCounter++}`,
            fromPlayer: true,
            x: peer.x,
            y: peer.y,
            vx: Math.cos(ang) * 380,
            vy: Math.sin(ang) * 380,
            radius: 6,
            dmg: allyDmg,
            isCrit: false,
            isMagic: peer.heroClass === 'mage',
            color: peer.heroClass === 'mage' ? '#a78bfa' : '#34d399',
            glowColor: '#38bdf8',
            life: 0.8,
            maxLife: 0.8,
            pierce: 0,
            hitIds: new Set(),
          });
        }
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      // Allow player arrows & magic bolts to damage hostile buildings & PvP rivals BEFORE collidesWorld destroys the projectile on building collision boxes!
      if (
        p.fromPlayer &&
        p.dmg > 0 &&
        !p.id.startsWith('twr_') &&
        !p.aoeRadius &&
        (this.tryStrikeForeignWorldTargets(p.x, p.y, p.radius + 14, p.dmg) ||
          this.tryStrikeHostileOnlineTargets(
            p.x,
            p.y,
            p.radius + 14,
            p.dmg,
            p.isCrit,
            p.isMagic,
            Math.atan2(p.vy, p.vx)
          ))
      ) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.life <= 0 || this.collidesWorld(p.x, p.y, 4)) {
        if (p.aoeRadius) this.detonateProjectileAoe(p);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromPlayer) {
        if (p.dmg <= 0) continue;
        let consumed = false;
        const candidates = this.nearbyLivingActors.length > 0 ? this.nearbyLivingActors : this.world.enemies;
        for (let cIdx = 0; cIdx < candidates.length; cIdx++) {
          const en = candidates[cIdx];
          if (
            en.state === 'dead' ||
            this.isEntityFriendlyOrProtectedFromPlayer(en) ||
            p.hitIds.has(en.id)
          ) {
            continue;
          }
          if (Math.abs(en.x - p.x) > en.radius + p.radius + 4 || Math.abs(en.y - p.y) > en.radius + p.radius + 4) {
            continue;
          }
          if (Math.hypot(en.x - p.x, en.y - p.y) <= en.radius + p.radius) {
            p.hitIds.add(en.id);
            if (p.aoeRadius) {
              this.detonateProjectileAoe(p);
              consumed = true;
              break;
            }
            const wasAlive = en.hp > 0;
            this.damageEnemy(en, p.dmg, p.isCrit, p.isMagic);
            if (wasAlive && en.hp <= 0) {
              if (p.id.startsWith('kp__')) {
                const kid = p.id.split('__')[1];
                const hk = (this.player.hiredKnights ?? []).find((k) => k.knightId === kid);
                const kDef = KNIGHT_DEFS.find((d) => d.id === kid);
                if (hk && kDef) {
                  const kMax = hk.maxHp ?? this.getKnightMaxHp(kDef);
                  this.awardUnitKillAndPromote(
                    {
                      name: kDef.name,
                      get kills() { return hk.kills; },
                      set kills(v) { hk.kills = v; },
                      get veteranRank() { return hk.veteranRank; },
                      set veteranRank(v) { hk.veteranRank = v; },
                      get hp() { return hk.hp ?? kMax; },
                      set hp(v) { hk.hp = v; },
                      get maxHp() { return hk.maxHp ?? kMax; },
                      set maxHp(v) { hk.maxHp = v; },
                      x: hk.x,
                      y: hk.y,
                    },
                    kDef.name
                  );
                }
              } else if (p.id.startsWith('ea__')) {
                const uid = p.id.split('__')[1];
                const eu = (this.player.evilArmy ?? []).find((u) => u.id === uid);
                if (eu) this.awardUnitKillAndPromote(eu, eu.name);
              }
            }
            if (p.pierce > 0) {
              p.pierce -= 1;
            } else {
              consumed = true;
              break;
            }
          }
        }
        if (
          !consumed &&
          !p.id.startsWith('twr_') &&
          (this.tryStrikeForeignWorldTargets(p.x, p.y, p.radius + 8, p.dmg) ||
            this.tryStrikeHostileOnlineTargets(
              p.x,
              p.y,
              p.radius + 10,
              p.dmg,
              p.isCrit,
              p.isMagic,
              Math.atan2(p.vy, p.vx)
            ))
        ) {
          consumed = true;
        }
        if (consumed) this.projectiles.splice(i, 1);
      } else {
        // Enemy / hostile NPC / enemy watchtower projectile hitting player, companions, or rival forces!
        const srcRealm = p.sourceFactionId as KingdomRealmId | undefined;
        const hitsPlayerSide =
          !srcRealm ||
          isAtWarWithPlayer(this.player, srcRealm) ||
          hasShortTermFactionAggro(this.player, srcRealm) ||
          this.player.worldPolitics?.activeForeignSiege?.realmId === srcRealm;

        if (hitsPlayerSide && Math.hypot(this.player.x - p.x, this.player.y - p.y) <= 16 + p.radius) {
          this.damagePlayer(p.dmg, this.activeBoss ?? undefined, Boolean(srcRealm));
          this.projectiles.splice(i, 1);
          continue;
        }
        let hitTarget = false;
        if (hitsPlayerSide) {
          for (const hk of [...(this.player.hiredKnights ?? [])]) {
            if (!hk.active || hk.x === undefined || hk.y === undefined) continue;
            if (Math.hypot(hk.x - p.x, hk.y - p.y) <= 16 + p.radius) {
              this.damageHiredKnight(hk, p.dmg, this.activeBoss ?? undefined);
              hitTarget = true;
              break;
            }
          }
          if (!hitTarget) {
            for (const eu of [...(this.player.evilArmy ?? [])]) {
              if (!eu.active || eu.x === undefined || eu.y === undefined) continue;
              if (Math.hypot(eu.x - p.x, eu.y - p.y) <= 16 + p.radius) {
                this.damageEvilArmyUnit(eu, p.dmg, this.activeBoss ?? undefined);
                hitTarget = true;
                break;
              }
            }
          }
        }
        if (!hitTarget) {
          const wp = ensureWorldPolitics(this.player);
          const candidates = this.nearbyLivingActors.length > 0 ? this.nearbyLivingActors : this.world.enemies;
          for (let cIdx = 0; cIdx < candidates.length; cIdx++) {
            const en = candidates[cIdx];
            if (en.state === 'dead') continue;
            if (Math.abs(en.x - p.x) > en.radius + p.radius + 4 || Math.abs(en.y - p.y) > en.radius + p.radius + 4) {
              continue;
            }
            const isPlayerSideUnit = Boolean(
              en.isPlayerArmyUnit || en.isPlayerGarrison || en.isAlliedSiegeAid || en.isDarkAllyAid
            );
            const validSoldierTarget = isPlayerSideUnit
              ? hitsPlayerSide
              : srcRealm
                ? Boolean(
                    en.kingdomId !== srcRealm &&
                      (!en.kingdomId
                        ? true
                        : areRealmsUnderSameCrown(wp, srcRealm, en.kingdomId)
                          ? false
                          : isPlayerOwnedRealm(wp, en.kingdomId)
                            ? hitsPlayerSide
                            : getDiplomaticTreaty(wp, srcRealm, en.kingdomId) === 'war')
                  )
                : Boolean(en.kingdomId);
            if (!validSoldierTarget) continue;
            if (Math.hypot(en.x - p.x, en.y - p.y) <= en.radius + p.radius) {
              const mit = 100 / (100 + en.defense * 0.72);
              const dVal = Math.max(4, Math.round(p.dmg * mit));
              en.hp -= dVal;
              en.hitFlash = 0.14;
              this.addFloatingText(en.x, en.y - 24, `-${dVal}`, '#f87171', 11);
              if (en.hp <= 0) {
                en.hp = 0;
                en.state = 'dead';
                en.respawnTimer = 999999999;
                this.syncOnScreenUnitCasualty(en);
                this.spawnParticles(en.x, en.y, '#ef4444', 7, 80, 'hit');
              }
              hitTarget = true;
              break;
            }
          }
        }
        if (hitTarget) {
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private detonateProjectileAoe(p: Projectile) {
    const r = p.aoeRadius ?? 80;
    this.slashes.push({ x: p.x, y: p.y, angle: 0, radius: r, color: '#f97316', life: 0.26, maxLife: 0.26, isRing: true });
    this.spawnParticles(p.x, p.y, '#f97316', 18, 120, 'spell');
    this.addShake(0.12, 4);
    const candidates = this.nearbyLivingActors.length > 0 ? this.nearbyLivingActors : this.world.enemies;
    for (let cIdx = 0; cIdx < candidates.length; cIdx++) {
      const en = candidates[cIdx];
      if (en.state === 'dead' || this.isEntityFriendlyOrProtectedFromPlayer(en)) continue;
      if (Math.hypot(en.x - p.x, en.y - p.y) <= r + en.radius) {
        this.damageEnemy(en, p.dmg, p.isCrit, p.isMagic);
      }
    }
    if (p.fromPlayer && p.dmg > 0) {
      this.tryStrikeForeignWorldTargets(p.x, p.y, r, p.dmg);
      this.tryStrikeHostileOnlineTargets(p.x, p.y, r, p.dmg, p.isCrit, p.isMagic, Math.atan2(p.vy, p.vx));
    }
  }

  render(ctx: CanvasRenderingContext2D, rawViewW: number, rawViewH: number) {
    ctx.imageSmoothingEnabled = false;
    const bank = getLoadedSpriteBank();

    // Closer RPG Maker XP/VX-style camera zoom!
    const z = this.cameraZoom;
    const viewW = rawViewW / z;
    const viewH = rawViewH / z;

    // Camera with optional shake
    const sx = this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeMagnitude * 2 : 0;
    const sy = this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeMagnitude * 2 : 0;
    const ox = Math.floor(this.camX - viewW / 2 + sx);
    const oy = Math.floor(this.camY - viewH / 2 + sy);

    ctx.fillStyle = '#090c12';
    ctx.fillRect(0, 0, rawViewW, rawViewH);

    ctx.save();
    ctx.scale(z, z);

    // 1. Render visible tiles (chunk-streamed O(1) lookup for 2000x2000 world & dense lookup for dungeons!)
    const startTx = Math.max(0, Math.floor(ox / TILE_SIZE) - 1);
    const endTx = Math.min(this.world.width - 1, Math.ceil((ox + viewW) / TILE_SIZE) + 1);
    const startTy = Math.max(0, Math.floor(oy / TILE_SIZE) - 1);
    const endTy = Math.min(this.world.height - 1, Math.ceil((oy + viewH) / TILE_SIZE) + 1);

    for (let ty = startTy; ty <= endTy; ty++) {
      for (let tx = startTx; tx <= endTx; tx++) {
        const tile = this.world.getTile(tx, ty);
        const v = this.world.getVariant(tx, ty);
        const dx = tx * TILE_SIZE - ox;
        const dy = ty * TILE_SIZE - oy;
        this.drawTile(ctx, bank, tile, v, tx, ty, dx, dy);
      }
    }

    // 1a. Render animated Floor Spike Traps on ground plane inside dungeons
    for (const tr of this.world.spikeTraps ?? []) {
      const trx = Math.floor(tr.x - ox);
      const tryY = Math.floor(tr.y - oy);
      if (trx < -48 || tryY < -48 || trx > viewW + 48 || tryY > viewH + 48) continue;
      const ratio = tr.timer / tr.period;
      const telegraphing = ratio >= 0.48 && ratio < 0.68;
      // Base iron floor recess
      ctx.fillStyle = '#181e29';
      ctx.fillRect(trx - 14, tryY - 14, 28, 28);
      ctx.strokeStyle = tr.active ? '#ef4444' : telegraphing ? '#f59e0b' : '#334155';
      ctx.lineWidth = telegraphing || tr.active ? 2 : 1;
      ctx.strokeRect(trx - 13, tryY - 13, 26, 26);

      if (tr.active) {
        const sp = bank?.dungeonProps.spike_trap;
        if (sp && sp.width > 12) {
          ctx.drawImage(sp, trx - 16, tryY - 22, 32, 36);
        } else {
          ctx.fillStyle = '#e2e8f0';
          for (const [pxOff, pyOff] of [[-7, -7], [5, -7], [-7, 5], [5, 5]]) {
            ctx.fillRect(trx + pxOff, tryY + pyOff - 6, 3, 9);
          }
        }
      } else {
        // Dark spike holes (subtle glint when telegraphing!)
        ctx.fillStyle = telegraphing ? '#fbbf24' : '#090c12';
        for (const [pxOff, pyOff] of [[-7, -7], [5, -7], [-7, 5], [5, 5], [-1, -1]]) {
          ctx.fillRect(trx + pxOff, tryY + pyOff, 3, 3);
        }
      }
    }

    // 1b. Render swirling Dungeon & Multi-Floor Stair Portals on ground plane
    const renderWarden = this.getActiveFloorWarden();
    for (const portal of this.world.portals) {
      const prx = Math.floor(portal.x - ox);
      const pry = Math.floor(portal.y - oy);
      if (prx < -90 || pry < -90 || prx > viewW + 90 || pry > viewH + 90) continue;

      const isCleared = portal.kind === 'enter' && this.player.clearedDungeonIds?.includes(portal.dungeon.id);
      const isSealedFloor = portal.kind === 'floor_next' && renderWarden !== null;
      const ringColor = isSealedFloor ? '#991b1b' : isCleared ? '#34d399' : portal.color;
      const pulse = 0.85 + Math.sin(this.worldTime * 4.5) * 0.15;

      ctx.save();
      ctx.fillStyle = '#070a10';
      ctx.beginPath();
      ctx.ellipse(prx, pry, 30, 17, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rotating arcane vortex rings
      for (let k = 0; k < 3; k++) {
        const r = (10 + k * 8) * pulse;
        ctx.strokeStyle = ringColor;
        ctx.globalAlpha = 0.72 - k * 0.18;
        ctx.lineWidth = k === 0 ? 3 : 2;
        ctx.beginPath();
        ctx.ellipse(
          prx,
          pry - 2,
          r * 1.15,
          r * 0.65,
          0,
          this.worldTime * (k % 2 === 0 ? 2.4 : -1.8) + k,
          this.worldTime * (k % 2 === 0 ? 2.4 : -1.8) + k + Math.PI * 1.45
        );
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const subText =
        portal.kind === 'exit'
          ? `${portal.label} [F]`
          : portal.kind === 'floor_next'
            ? isSealedFloor
              ? `🔒 Zapečetěno — Poraz: ${renderWarden?.name}`
              : `▲ ${portal.label} [F]`
            : portal.kind === 'floor_prev'
              ? `▼ ${portal.label} [F]`
              : isCleared
                ? `${portal.dungeon.name} ✓`
                : `${portal.dungeon.name} (${portal.dungeon.recommendedLevel})`;
      this.drawPixelLabel(ctx, subText, prx, pry - 26, isSealedFloor ? '#f87171' : ringColor);
      ctx.restore();
    }

    // 1c. Render Grand Multi-World Realm Portals (World 1 -> World 2 -> World 3!)
    for (const rp of this.world.realmPortals ?? []) {
      const rx = Math.floor(rp.x - ox);
      const ry = Math.floor(rp.y - oy);
      if (rx < -120 || ry < -120 || rx > viewW + 120 || ry > viewH + 120) continue;
      const pulse = 0.85 + Math.sin(this.worldTime * 3.8) * 0.15;
      ctx.save();
      const grad = ctx.createRadialGradient(rx, ry, 4, rx, ry, 48 * pulse);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, rp.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(rx, ry, 48 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(rx, ry, 34, 22, 0, this.worldTime * 2, this.worldTime * 2 + Math.PI * 1.5);
      ctx.stroke();
      this.drawPixelLabel(ctx, `${rp.label} [F]`, rx, ry - 44, rp.color);
      ctx.restore();
    }

    // 2. Render Loot Drops on ground (with Diablo-style vertical rarity light pillars!)
    for (const drop of this.lootDrops) {
      const dx = Math.floor(drop.x - ox);
      const dy = Math.floor(drop.y - oy);
      if (dx < -40 || dy < -90 || dx > viewW + 40 || dy > viewH + 40) continue;
      const bob = Math.sin(this.worldTime * 4 + drop.x) * 2.5;
      const rm = RARITY_META[drop.rarity];

      // Vivid vertical rarity beam + pulsing ground ring for Uncommon / Rare / Epic / Legendary drops!
      if (!drop.gold && drop.rarity !== 'common') {
        const beamH = drop.rarity === 'legendary' ? 84 : drop.rarity === 'epic' ? 62 : drop.rarity === 'rare' ? 44 : 26;
        const beamW = drop.rarity === 'legendary' ? 12 : drop.rarity === 'epic' ? 9 : 6;
        const pulse = 0.72 + Math.sin(this.worldTime * 5 + drop.x) * 0.28;
        const grad = ctx.createLinearGradient(dx, dy + 4, dx, dy - beamH);
        grad.addColorStop(0, rm.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.fillStyle = grad;
        ctx.globalAlpha = (drop.rarity === 'legendary' ? 0.55 : drop.rarity === 'epic' ? 0.42 : 0.28) * pulse;
        ctx.fillRect(dx - beamW / 2, dy - beamH, beamW, beamH + 4);
        if (drop.rarity === 'epic' || drop.rarity === 'legendary') {
          ctx.strokeStyle = rm.color;
          ctx.lineWidth = drop.rarity === 'legendary' ? 2 : 1.5;
          ctx.globalAlpha = 0.65 * pulse;
          ctx.beginPath();
          ctx.ellipse(dx, dy + 6, 13, 5.5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(dx, dy + 7, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      if (drop.gold) {
        this.drawItemIconOnCanvas(ctx, bank, 29, dx - 10, dy - 12 + bob, 20);
      } else if (drop.item) {
        const def = ITEMS[drop.item.defId];
        this.drawItemIconOnCanvas(ctx, bank, def?.iconIndex ?? 30, dx - 11, dy - 13 + bob, 22);
        if (drop.rarity === 'epic' || drop.rarity === 'legendary') {
          this.drawPixelLabel(ctx, drop.label, dx, dy - 22 + bob * 0.5, rm.color);
        }
      }
    }

    // 3. Render Boss AoE Telegraphs (under entities)
    for (const en of this.world.enemies) {
      if (en.state === 'telegraph') {
        const tx = en.telegraphX - ox;
        const ty = en.telegraphY - oy;
        const prog = 1 - en.telegraphTimer / Math.max(0.1, en.telegraphMax);
        ctx.save();
        ctx.fillStyle = 'rgba(220, 38, 38, 0.16)';
        ctx.beginPath();
        ctx.arc(tx, ty, en.telegraphRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
        ctx.beginPath();
        ctx.arc(tx, ty, en.telegraphRadius * prog, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tx, ty, en.telegraphRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. Depth-sorted draw list (Buildings, Chests, Resources, NPCs, Enemies, Co-op Peers, Player)
    type RenderObj = { sortY: number; draw: () => void };
    const drawList: RenderObj[] = [];

    // Buildings
    for (const b of this.world.buildings) {
      const bx = b.x - ox;
      const by = b.y - oy;
      if (bx < -280 || by < -280 || bx > viewW + 280 || by > viewH + 280) continue;
      drawList.push({
        sortY: b.spriteKey === 'gatehouse' ? b.y + b.h * 0.14 : b.y + b.h * 0.28,
        draw: () => {
          const heroBehind =
            this.player.y < b.y + b.h * 0.24 &&
            this.player.y > b.y - b.h * 0.56 &&
            Math.abs(this.player.x - b.x) < b.w * 0.44;
          const sprite = bank?.buildings[b.spriteKey];
          const bHp = b.healthPct ?? 100;
          const isDestroyed = bHp <= 0;
          ctx.save();
          if (heroBehind) ctx.globalAlpha = 0.52;
          else if (isDestroyed) ctx.globalAlpha = 0.72;
          if (sprite && sprite.width > 32) {
            const drawH = isDestroyed ? Math.round(b.h * 0.62) : b.h;
            const drawY = isDestroyed ? Math.floor(by - b.h / 2 + (b.h - drawH)) : Math.floor(by - b.h / 2);
            ctx.drawImage(sprite, Math.floor(bx - b.w / 2), drawY, b.w, drawH);
            // Zero-stall soot/damage tint overlay instead of slow ctx.filter
            if (isDestroyed || bHp < 50) {
              ctx.fillStyle = isDestroyed ? 'rgba(15, 23, 42, 0.52)' : 'rgba(67, 20, 7, 0.24)';
              ctx.fillRect(Math.floor(bx - b.w * 0.44), drawY + Math.floor(drawH * 0.12), Math.floor(b.w * 0.88), Math.floor(drawH * 0.82));
            }
          } else {
            ctx.fillStyle = isDestroyed ? '#1e293b' : '#334155';
            ctx.fillRect(bx - b.w / 2, by - b.h / 2, b.w, b.h);
          }
          // #43 & #53: Visual damage cracks/embers & wooden repair scaffolding when damaged or repairing!
          if (bHp < 80 && !isDestroyed) {
            ctx.strokeStyle = bHp < 25 ? 'rgba(239, 68, 68, 0.72)' : 'rgba(251, 146, 60, 0.55)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(bx - b.w * 0.18, by - b.h * 0.12);
            ctx.lineTo(bx - b.w * 0.04, by + b.h * 0.06);
            ctx.lineTo(bx + b.w * 0.14, by + b.h * 0.22);
            ctx.stroke();
          }
          if (b.isRepairing && bHp < 100) {
            ctx.strokeStyle = 'rgba(217, 119, 6, 0.78)';
            ctx.lineWidth = 1.5;
            const leftX = Math.floor(bx - b.w * 0.38);
            const rightX = Math.floor(bx + b.w * 0.38);
            const topY = Math.floor(by - b.h * 0.26);
            const botY = Math.floor(by + b.h * 0.34);
            ctx.strokeRect(leftX, topY, rightX - leftX, botY - topY);
            ctx.beginPath();
            ctx.moveTo(leftX, (topY + botY) / 2);
            ctx.lineTo(rightX, (topY + botY) / 2);
            ctx.stroke();

            // #43: Visible guild repair workers, timber supplies & hammering sparks in world!
            const crateSp = bank?.props?.market_crates?.right;
            if (crateSp && crateSp.width > 12) {
              ctx.drawImage(crateSp, leftX - 18, botY - 22, 28, 24);
            }
            const workerSp = bank?.characters?.npc_blacksmith?.right;
            const wBob = Math.sin(this.worldTime * 8 + b.x) * 2;
            const wx1 = leftX + 12 + Math.sin(this.worldTime * 1.6) * 8;
            const wy1 = botY - 6;
            if (workerSp && workerSp.width > 16) {
              ctx.drawImage(workerSp, Math.floor(wx1 - 16), Math.floor(wy1 - 36 + wBob), 32, 40);
            } else {
              ctx.fillStyle = '#fbbf24';
              ctx.fillRect(Math.floor(wx1 - 5), Math.floor(wy1 - 18 + wBob), 10, 18);
            }
            // Hammering spark flash
            if (Math.sin(this.worldTime * 12 + b.y) > 0.45) {
              ctx.fillStyle = '#fef08a';
              ctx.fillRect(Math.floor(wx1 + 8), Math.floor(wy1 - 22), 3, 3);
            }
          }

          // #49: Closed iron portcullis gate during active city siege!
          if (b.gateClosed && !isDestroyed) {
            const gateW = Math.round(b.w * 0.36);
            const gateH = Math.round(b.h * 0.38);
            const gx0 = Math.floor(bx - gateW / 2);
            const gy0 = Math.floor(by + b.h * 0.05);
            ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
            ctx.fillRect(gx0, gy0, gateW, gateH);
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 2;
            for (let barX = gx0 + 5; barX < gx0 + gateW; barX += 8) {
              ctx.beginPath();
              ctx.moveTo(barX, gy0);
              ctx.lineTo(barX, gy0 + gateH);
              ctx.stroke();
            }
            ctx.beginPath();
            ctx.moveTo(gx0, gy0 + gateH * 0.35);
            ctx.lineTo(gx0 + gateW, gy0 + gateH * 0.35);
            ctx.moveTo(gx0, gy0 + gateH * 0.7);
            ctx.lineTo(gx0 + gateW, gy0 + gateH * 0.7);
            ctx.stroke();
          }
          ctx.restore();

          if (b.gateClosed && !isDestroyed) {
            this.drawPixelLabel(
              ctx,
              `Zavřená brána (${Math.round(bHp)} %)`,
              bx,
              Math.floor(by - b.h / 2 - 22),
              '#f87171'
            );
          }

          // Live Integrity bar when building is damaged (< 100%) OR during an active siege nearby so player sees every destructible target!
          const distToHero = Math.hypot(b.x - this.player.x, b.y - this.player.y);
          const isRemoteKingdomBld = Boolean(b.remoteOwnerPeerId);
          const remoteIsWar = Boolean(b.remoteOwnerPeerId && btCoop.isAtWarWithPeer(b.remoteOwnerPeerId));
          const underThisSiege =
            (Boolean(b.foreignRealmId) &&
              this.player.worldPolitics?.activeForeignSiege?.realmId === b.foreignRealmId &&
              distToHero < 420) ||
            (isRemoteKingdomBld && distToHero < 360);
          if (b.healthPct !== undefined && (bHp < 100 || underThisSiege)) {
            const dmgMeta = getBuildingDamageMeta(bHp);
            const bw = Math.min(92, Math.max(52, Math.round(b.w * 0.56)));
            const barX = Math.floor(bx - bw / 2);
            const barY = Math.floor(by - b.h / 2 - 18);
            ctx.fillStyle = 'rgba(9, 12, 18, 0.9)';
            ctx.fillRect(barX - 1, barY - 1, bw + 2, 7);
            ctx.fillStyle = isRemoteKingdomBld ? (remoteIsWar ? '#f43f5e' : '#22d3ee') : dmgMeta.color;
            ctx.fillRect(barX, barY, isDestroyed ? 0 : Math.max(2, Math.round((bw * bHp) / 100)), 5);
            const remoteSuffix = isRemoteKingdomBld ? (remoteIsWar ? ' [VÁLKA]' : ' [HRÁČ]') : '';
            const statusTag = isDestroyed
              ? `${b.name}${remoteSuffix} · ZNIČENO (0 %)`
              : b.isRepairing
                ? `Opravuje se (${Math.round(bHp)} %)`
                : bHp < 100
                  ? `${b.name}${remoteSuffix} · ${Math.round(bHp)} %`
                  : `${b.name}${remoteSuffix}`;
            this.drawPixelLabel(
              ctx,
              statusTag,
              bx,
              barY - 4,
              isDestroyed ? '#94a3b8' : isRemoteKingdomBld ? (remoteIsWar ? '#fda4af' : '#67e8f9') : dmgMeta.color
            );
          } else if (distToHero < 190) {
            this.drawPixelLabel(ctx, b.name, bx, by - b.h / 2 - 6, '#e2e8f0');
          }
        },
      });
    }

    // #40, #47 & #51: Render physical Supply Caravans moving along trade roads!
    if (!this.activeDungeon && this.player.worldPolitics?.caravans) {
      for (const car of this.player.worldPolitics.caravans) {
        const cxp = Math.floor(car.currentTx * TILE_SIZE - ox);
        const cyp = Math.floor(car.currentTy * TILE_SIZE - oy);
        if (cxp < -100 || cyp < -100 || cxp > viewW + 100 || cyp > viewH + 100) continue;
        drawList.push({
          sortY: car.currentTy * TILE_SIZE + 10,
          draw: () => {
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.beginPath();
            ctx.ellipse(cxp, cyp + 12, 24, 9, 0, 0, Math.PI * 2);
            ctx.fill();
            const cartSp = bank?.props?.merchant_cart?.right;
            const rock = Math.sin(this.worldTime * 6 + car.currentTx) * 1.4;
            if (cartSp && cartSp.width > 16) {
              ctx.drawImage(cartSp, cxp - 32, Math.floor(cyp - 34 + rock), 64, 48);
            } else {
              ctx.fillStyle = '#92400e';
              ctx.fillRect(cxp - 22, Math.floor(cyp - 18 + rock), 44, 24);
            }
            const pct = Math.max(0, Math.min(1, car.hp / Math.max(1, car.maxHp)));
            ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
            ctx.fillRect(cxp - 24, cyp - 42, 48, 6);
            ctx.fillStyle = car.ownerId === 'player_kingdom' ? '#38bdf8' : '#fbbf24';
            ctx.fillRect(cxp - 23, cyp - 41, Math.round(46 * pct), 4);
            this.drawPixelLabel(
              ctx,
              car.label,
              cxp,
              cyp - 46,
              car.ownerId === 'player_kingdom' ? '#7dd3fc' : '#fde68a'
            );
          },
        });
      }
    }

    // Multi-Tile Y-Sorted Trees, Foliage, Wells, Lamps, Campfires, Ruin Arches, Crystals & Braziers!
    const effQuality = this.getEffectiveQuality();
    const envAnimsOn =
      !this.settings.powerSaver &&
      this.settings.enableAnimations !== false &&
      this.settings.enableEnvironmentAnimations !== false &&
      effQuality !== 'low';
    const vegSwayOn =
      envAnimsOn && this.settings.enableVegetationSway !== false;
    const animationsOn = envAnimsOn;
    const shadowsOn = !this.settings.powerSaver && this.settings.enableShadows !== false;
    const reduceFoliage = Boolean(this.settings.reducedFoliage || this.settings.powerSaver);
    const cullPad = this.settings.powerSaver ? 110 : 200;

    for (const p of this.world.props) {
      if (this.isPropCurrentlyDepleted(p.id)) continue;
      if (
        reduceFoliage &&
        (p.kind === 'flowers_blue' ||
          p.kind === 'flowers_yellow' ||
          p.kind === 'pebbles' ||
          p.kind === 'fern' ||
          p.kind === 'roses' ||
          p.kind === 'bush')
      ) {
        continue;
      }
      const px = Math.floor(p.x - ox);
      const py = Math.floor(p.y - oy);
      if (px < -cullPad || py < -cullPad || px > viewW + cullPad || py > viewH + cullPad) continue;
      // Flat ground micro-flora & scattered straw/pumpkins always lie underneath feet!
      const isGroundFlat =
        p.kind === 'flowers_blue' ||
        p.kind === 'flowers_yellow' ||
        p.kind === 'pebbles' ||
        p.kind === 'hay_bale' ||
        p.kind === 'pumpkins' ||
        p.kind === 'wood_footbridge';
      const sortY =
        p.kind === 'ruin_arch' || p.kind === 'temple_pillars' || p.kind === 'wood_gate'
          ? p.y - 26
          : isGroundFlat
            ? p.y - 40
            : p.kind === 'bush' || p.kind === 'mushrooms' || p.kind === 'fern' || p.kind === 'flower_bush' || p.kind === 'roses'
              ? p.y - 4
              : p.y;
      drawList.push({
        sortY,
        draw: () => {
          // Ground contact shadow beneath tree / landmark (respects enableShadows toggle!)
          if (!isGroundFlat && shadowsOn) {
            const shW = Math.max(12, Math.round(p.drawW * 0.36));
            const shH = Math.max(6, Math.round(shW * 0.36));
            ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
            ctx.beginPath();
            ctx.ellipse(px, py + 4, shW, shH, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          const isTallCanopy =
            p.kind === 'giant_oak' ||
            p.kind === 'emerald_oak' ||
            p.kind === 'spruce' ||
            p.kind === 'autumn_tree' ||
            p.kind === 'dead_cursed' ||
            p.kind === 'pine' ||
            p.kind === 'oak' ||
            p.kind === 'birch';

          // Fade tall canopy smoothly when the hero OR a nearby enemy walks behind it!
          let occludesActor = false;
          if (isTallCanopy) {
            const halfW = p.drawW * 0.42;
            const heroBehindTree =
              this.player.y < p.y &&
              this.player.y > p.y - p.drawH + 10 &&
              Math.abs(this.player.x - p.x) < halfW;
            if (heroBehindTree) {
              occludesActor = true;
            } else if (animationsOn) {
              for (let ei = 0; ei < this.world.enemies.length; ei++) {
                const en = this.world.enemies[ei];
                if (en.state === 'dead') continue;
                if (
                  en.y < p.y &&
                  en.y > p.y - p.drawH + 10 &&
                  Math.abs(en.x - p.x) < halfW
                ) {
                  occludesActor = true;
                  break;
                }
              }
            }
          }

          const pair = bank?.props?.[p.kind];
          const sprite = pair ? (p.flipX ? pair.left : pair.right) : null;
          if (sprite && sprite.width > 12) {
            const aspect = sprite.width / Math.max(1, sprite.height);
            const dh = p.drawH;
            const dw = Math.round(dh * aspect);

            ctx.save();
            if (occludesActor) ctx.globalAlpha = 0.46;
            if (p.sway && vegSwayOn) {
              // Subtle breeze sway pivoting from the rooted base (independently toggleable!)
              const swayAngle = Math.sin(this.worldTime * 1.45 + p.x * 0.02 + p.y * 0.01) * 0.024;
              ctx.translate(px, py + 4);
              ctx.rotate(swayAngle);
              ctx.drawImage(sprite, Math.floor(-dw / 2), Math.floor(-dh + 4), dw, dh);
            } else {
              ctx.drawImage(sprite, Math.floor(px - dw / 2), Math.floor(py - dh + 6), dw, dh);
            }
            ctx.restore();
          }

          // Active Level 40+ Master of Resources prop harvesting progress bar
          if (this.activePropHarvest?.prop.id === p.id) {
            const pct = Math.min(1, this.activePropHarvest.elapsed / Math.max(0.1, this.activePropHarvest.duration));
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(px - 24, py - Math.min(72, p.drawH * 0.65), 48, 7);
            ctx.fillStyle = this.activePropHarvest.info.color;
            ctx.fillRect(px - 23, py - Math.min(72, p.drawH * 0.65) + 1, Math.round(46 * pct), 5);
          }

          // Animated flickering flame spark on campfires & tall obsidian braziers
          if (p.isFlame && envAnimsOn) {
            const fy = p.kind === 'campfire' ? py - 18 : py - p.drawH + 22;
            const fPulse = 0.75 + Math.sin(this.worldTime * 14 + p.x) * 0.25;
            ctx.fillStyle = p.kind === 'campfire' ? '#fde047' : '#fb7185';
            ctx.globalAlpha = 0.45 * fPulse;
            ctx.beginPath();
            ctx.arc(px + Math.sin(this.worldTime * 11 + p.y) * 1.5, fy, 7 * fPulse, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        },
      });
    }

    // Harvestable Resource Nodes (clearly highlighted with interactive pixel icon & shimmer)
    for (const r of this.world.resources) {
      if (r.respawnTimer > 0) continue;
      const rx = Math.floor(r.x - ox);
      const ry = Math.floor(r.y - oy);
      if (rx < -40 || ry < -40 || rx > viewW + 40 || ry > viewH + 40) continue;
      const isNear = this.nearbyInteractable?.id === r.id;

      drawList.push({
        sortY: r.y,
        draw: () => {
          const pulse = 0.55 + Math.sin(this.worldTime * 3.6 + r.x) * 0.3;
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.beginPath();
          ctx.ellipse(rx, ry + 11, 13, 6, 0, 0, Math.PI * 2);
          ctx.fill();

          // Distinct interactive ground ring so players immediately know it is harvestable!
          ctx.strokeStyle = isNear ? '#fbbf24' : r.kind === 'crystal' ? '#c084fc' : '#4ade80';
          ctx.globalAlpha = isNear ? 0.9 : pulse * 0.55;
          ctx.lineWidth = isNear ? 2 : 1.5;
          ctx.beginPath();
          ctx.ellipse(rx, ry + 10, 15, 7, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;

          this.drawItemIconOnCanvas(ctx, bank, r.iconIndex, rx - 14, ry - 16, 28);

          if (isNear) {
            this.drawPixelLabel(ctx, r.name, rx, ry - 22, '#fde68a');
          }

          if (this.activeHarvest?.node.id === r.id) {
            const pct = Math.min(1, this.activeHarvest.elapsed / r.harvestTime);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(rx - 20, ry - 28, 40, 6);
            ctx.fillStyle = '#4ade80';
            ctx.fillRect(rx - 19, ry - 27, Math.round(38 * pct), 4);
          }
        },
      });
    }

    // Treasure Chests (crisp real pixel-art closed & open chest sprites!)
    for (const c of this.world.chests) {
      const cx = Math.floor(c.x - ox);
      const cy = Math.floor(c.y - oy);
      if (cx < -50 || cy < -50 || cx > viewW + 50 || cy > viewH + 50) continue;
      const isNear = this.nearbyInteractable?.id === c.id;
      drawList.push({
        sortY: c.y,
        draw: () => {
          ctx.fillStyle = 'rgba(0,0,0,0.48)';
          ctx.beginPath();
          ctx.ellipse(cx, cy + 12, 16, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          const sprite = c.opened ? bank?.dungeonProps.chest_open : bank?.dungeonProps.chest_closed;
          if (sprite && sprite.width > 12) {
            const dh = 40;
            const dw = Math.round((sprite.width / sprite.height) * dh);
            ctx.drawImage(sprite, Math.floor(cx - dw / 2), Math.floor(cy - dh * 0.68), dw, dh);
          } else {
            ctx.globalAlpha = c.opened ? 0.45 : 1;
            this.drawItemIconOnCanvas(ctx, bank, 30, cx - 15, cy - 16, 30);
            ctx.globalAlpha = 1;
          }
          if (!c.opened && isNear) {
            this.drawPixelLabel(ctx, `${c.label} [F]`, cx, cy - 30, '#fbbf24');
          }
        },
      });
    }

    // Interactive Dungeon & Overworld Story Props (Healing Fountain, Lore Obelisk, Ground Lore Papers, Sarcophagus)
    for (const dp of this.world.dungeonProps ?? []) {
      const dxp = Math.floor(dp.x - ox);
      const dyp = Math.floor(dp.y - oy);
      if (dxp < -64 || dyp < -64 || dxp > viewW + 64 || dyp > viewH + 64) continue;
      const isNear = this.nearbyInteractable?.id === dp.id;
      drawList.push({
        sortY: dp.kind === 'ground_paper' ? dp.y - 12 : dp.y,
        draw: () => {
          const pulse = 0.65 + Math.sin(this.worldTime * 3.8 + dp.x) * 0.35;

          if (dp.kind === 'ground_paper') {
            // Crisp pixel-art parchment letter with red wax seal lying on the ground!
            const unread = !this.player.discoveredLoreIds?.includes(dp.loreId ?? '');
            ctx.fillStyle = 'rgba(0,0,0,0.42)';
            ctx.beginPath();
            ctx.ellipse(dxp, dyp + 6, 13, 5, 0, 0, Math.PI * 2);
            ctx.fill();

            if (unread) {
              ctx.strokeStyle = '#fbbf24';
              ctx.globalAlpha = pulse * 0.78;
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.ellipse(dxp, dyp + 4, 16, 7, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.globalAlpha = 1;
            }

            // Rolled / folded weathered parchment sheet
            ctx.save();
            ctx.translate(dxp, dyp + 2);
            ctx.rotate(-0.18);
            ctx.fillStyle = '#78350f';
            ctx.fillRect(-10, -7, 20, 14);
            ctx.fillStyle = unread ? '#fef3c7' : '#d6c7a1';
            ctx.fillRect(-9, -6, 18, 12);
            // Tiny handwritten ink lines
            ctx.fillStyle = '#57534e';
            ctx.fillRect(-6, -3, 12, 1.5);
            ctx.fillRect(-6, 0, 9, 1.5);
            ctx.fillRect(-6, 3, 10, 1.5);
            // Crimson wax seal
            ctx.fillStyle = '#dc2626';
            ctx.beginPath();
            ctx.arc(5, 2, 2.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            if (isNear || unread) {
              const distP = Math.hypot(dp.x - this.player.x, dp.y - this.player.y);
              if (isNear) {
                this.drawPixelLabel(ctx, `${dp.label} [F]`, dxp, dyp - 18, '#fde047');
              } else if (distP < 200) {
                this.drawPixelLabel(ctx, '📜 Listina', dxp, dyp - 14, '#fef08a');
              }
            }
            return;
          }

          ctx.fillStyle = 'rgba(0,0,0,0.48)';
          ctx.beginPath();
          ctx.ellipse(dxp, dyp + 12, 18, 7, 0, 0, Math.PI * 2);
          ctx.fill();

          const sprite = bank?.dungeonProps[dp.kind as keyof LoadedSpriteBank['dungeonProps']];

          if (dp.kind === 'healing_fountain' && !dp.used) {
            ctx.strokeStyle = '#34d399';
            ctx.globalAlpha = pulse * 0.6;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(dxp, dyp + 11, 22, 9, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
          } else if (dp.kind === 'lore_tablet' && !this.player.discoveredLoreIds?.includes(dp.loreId ?? '')) {
            ctx.strokeStyle = '#38bdf8';
            ctx.globalAlpha = pulse * 0.65;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(dxp, dyp + 11, 20, 8, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }

          if (sprite && sprite.width > 12) {
            const dh = dp.kind === 'lore_tablet' ? 62 : dp.kind === 'healing_fountain' ? 54 : 46;
            const dw = Math.round((sprite.width / sprite.height) * dh);
            ctx.save();
            if (dp.used && (dp.kind === 'healing_fountain' || dp.kind === 'sarcophagus')) {
              ctx.globalAlpha = 0.55;
            }
            ctx.drawImage(sprite, Math.floor(dxp - dw / 2), Math.floor(dyp - dh * 0.72), dw, dh);
            ctx.restore();
          }

          if (isNear) {
            const lblColor =
              dp.kind === 'healing_fountain'
                ? '#34d399'
                : dp.kind === 'lore_tablet'
                  ? '#7dd3fc'
                  : '#fbbf24';
            this.drawPixelLabel(ctx, `${dp.label} [F]`, dxp, dyp - 44, lblColor);
          }
        },
      });
    }

    // Signposts
    for (const sign of this.world.signposts ?? []) {
      const sx = Math.floor(sign.tx * TILE_SIZE + 16 - ox);
      const sy = Math.floor(sign.ty * TILE_SIZE + 16 - oy);
      if (sx < -60 || sy < -60 || sx > viewW + 60 || sy > viewH + 60) continue;
      const isNear = this.nearbyInteractable?.id === sign.id;
      drawList.push({
        sortY: sign.ty * TILE_SIZE + 16,
        draw: () => {
          ctx.fillStyle = 'rgba(0,0,0,0.4)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + 12, 10, 4, 0, 0, Math.PI * 2);
          ctx.fill();
          // Wooden post
          ctx.fillStyle = '#3b2414';
          ctx.fillRect(sx - 3, sy - 14, 6, 26);
          ctx.fillStyle = '#6b4226';
          ctx.fillRect(sx - 2, sy - 13, 4, 24);
          // Signboards
          ctx.fillStyle = '#78350f';
          ctx.fillRect(sx - 13, sy - 13, 26, 7);
          ctx.fillRect(sx - 10, sy - 4, 22, 6);
          ctx.fillStyle = '#b45309';
          ctx.fillRect(sx - 12, sy - 12, 24, 5);
          ctx.fillRect(sx - 9, sy - 3, 20, 4);
          if (isNear) {
            ctx.strokeStyle = '#fde68a';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(sx - 14, sy - 14, 28, 18);
            this.drawPixelLabel(ctx, `${sign.title} [F]`, sx, sy - 22, '#fde68a');
          }
        },
      });
    }

    // Fallen King & Grand Unification Memorial Monuments
    for (const mon of this.getVisibleMonumentsForCurrentScene()) {
      const mx = Math.floor(mon.tx * TILE_SIZE + 16 - ox);
      const my = Math.floor(mon.ty * TILE_SIZE + 16 - oy);
      if (mx < -100 || my < -100 || mx > viewW + 100 || my > viewH + 100) continue;
      const isNear = this.nearbyInteractable?.id === mon.id;
      const isGrand = mon.kind === 'grand_unification';
      drawList.push({
        sortY: mon.ty * TILE_SIZE + 18,
        draw: () => {
          const pulse = 0.65 + Math.sin(this.worldTime * 3.2 + mon.tx) * 0.35;
          ctx.fillStyle = 'rgba(0,0,0,0.48)';
          ctx.beginPath();
          ctx.ellipse(mx, my + 14, isGrand ? 28 : 18, isGrand ? 11 : 7, 0, 0, Math.PI * 2);
          ctx.fill();

          // Aura ring
          ctx.strokeStyle = isGrand ? '#fde047' : '#a78bfa';
          ctx.globalAlpha = isNear ? 0.92 : pulse * 0.55;
          ctx.lineWidth = isGrand ? 2.4 : 1.6;
          ctx.beginPath();
          ctx.ellipse(mx, my + 13, isGrand ? 32 : 21, isGrand ? 13 : 9, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;

          if (isGrand) {
            // Grand Golden Unification Statue & Marble Pedestal in Světlohrad!
            ctx.fillStyle = '#334155';
            ctx.fillRect(mx - 20, my - 4, 40, 18);
            ctx.fillStyle = '#64748b';
            ctx.fillRect(mx - 18, my - 2, 36, 14);
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(mx - 14, my - 10, 28, 10);
            // Golden obelisk & crown spire
            ctx.fillStyle = '#b45309';
            ctx.fillRect(mx - 9, my - 48, 18, 40);
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(mx - 7, my - 46, 14, 36);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(mx - 3, my - 42, 6, 28);
            // Crown crest atop monument
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.moveTo(mx - 11, my - 48);
            ctx.lineTo(mx - 7, my - 58);
            ctx.lineTo(mx, my - 52);
            ctx.lineTo(mx + 7, my - 58);
            ctx.lineTo(mx + 11, my - 48);
            ctx.closePath();
            ctx.fill();
            // Plaque on pedestal
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(mx - 11, my + 1, 22, 8);
            ctx.fillStyle = '#fde68a';
            ctx.fillRect(mx - 8, my + 3, 16, 2);
            ctx.fillRect(mx - 6, my + 6, 12, 1.5);
          } else {
            // Carved Stone Memorial Obelisk for Fallen King / Dark Lord
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(mx - 14, my + 1, 28, 12);
            ctx.fillStyle = '#475569';
            ctx.fillRect(mx - 12, my + 2, 24, 9);
            ctx.fillStyle = '#334155';
            ctx.fillRect(mx - 8, my - 34, 16, 36);
            ctx.fillStyle = '#64748b';
            ctx.fillRect(mx - 6, my - 32, 12, 32);
            // Pointed capstone
            ctx.fillStyle = '#94a3b8';
            ctx.beginPath();
            ctx.moveTo(mx - 8, my - 34);
            ctx.lineTo(mx, my - 44);
            ctx.lineTo(mx + 8, my - 34);
            ctx.closePath();
            ctx.fill();
            // Glowing memorial rune
            ctx.fillStyle = '#e9d5ff';
            ctx.fillRect(mx - 2, my - 24, 4, 12);
            ctx.fillRect(mx - 5, my - 20, 10, 3);
          }

          if (isNear || isGrand) {
            this.drawPixelLabel(
              ctx,
              `${mon.title}${isNear ? ' [F]' : ''}`,
              mx,
              my - (isGrand ? 64 : 50),
              isGrand ? '#fde047' : '#e9d5ff'
            );
          }
        },
      });
    }

    // Border Territory Heraldic Standards & Capture Markers
    if (!this.activeDungeon) {
      for (const bt of getBorderTerritories(this.player)) {
        const bx = Math.floor(bt.tx * TILE_SIZE - ox);
        const by = Math.floor((bt.ty + 1) * TILE_SIZE - oy);
        if (bx < -120 || by < -120 || bx > viewW + 120 || by > viewH + 120) continue;
        const isMine = bt.ownerId === 'player_kingdom';
        const isMonsters = bt.ownerId === 'monsters';
        const bannerColor = isMine
          ? '#f59e0b'
          : isMonsters
            ? '#ef4444'
            : POLITY_META[bt.ownerId as KingdomRealmId].accentColor;
        const ownerName = isMine
          ? 'Tvé území'
          : isMonsters
            ? 'Nestvůry'
            : POLITY_META[bt.ownerId as KingdomRealmId].shortName;
        const isNear = this.nearbyInteractable?.borderTerritoryId === bt.id;
        drawList.push({
          sortY: (bt.ty + 1) * TILE_SIZE + 8,
          draw: () => {
            ctx.save();
            ctx.strokeStyle = bannerColor;
            ctx.globalAlpha = isNear ? 0.85 : 0.45;
            ctx.lineWidth = isNear ? 2.2 : 1.4;
            ctx.beginPath();
            ctx.ellipse(bx, by + 10, 26, 11, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
            // Flagpole & waving banner
            ctx.fillStyle = '#475569';
            ctx.fillRect(bx - 2, by - 28, 4, 38);
            ctx.fillStyle = bannerColor;
            const wave = Math.sin(this.worldTime * 4 + bt.tx) * 1.5;
            ctx.beginPath();
            ctx.moveTo(bx + 2, by - 27);
            ctx.lineTo(bx + 20, by - 23 + wave);
            ctx.lineTo(bx + 15, by - 17 + wave);
            ctx.lineTo(bx + 20, by - 12 + wave);
            ctx.lineTo(bx + 2, by - 11);
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            const tag = isMine
              ? `${bt.name} · ${ownerName} (${bt.garrisonCount}/${bt.maxGarrison})${isNear ? ' [F]' : ''}`
              : bt.garrisonCount <= 0
                ? `${bt.name} · VYČIŠTĚNO — Obsadit [F]!`
                : isMonsters
                  ? `☠ ${bt.name} · Nestvůry (${bt.garrisonCount})${isNear ? ' [F]' : ''}`
                  : `${bt.name} · ${ownerName} (${bt.garrisonCount} obr.)${isNear ? ' [F]' : ''}`;
            this.drawPixelLabel(
              ctx,
              tag,
              bx,
              by - 34,
              isMine ? '#fde68a' : bt.garrisonCount <= 0 ? '#4ade80' : isMonsters ? '#fca5a5' : '#e2e8f0'
            );
          },
        });
      }

      // Player-Deployed Permanent Field Garrisons (Watchpost Banners & Campfires anywhere on the map!)
      const wpDraw = ensureWorldPolitics(this.player);
      for (const fg of wpDraw.deployedFieldGarrisons ?? []) {
        const fx = Math.floor(fg.tx * TILE_SIZE + 16 - ox);
        const fy = Math.floor(fg.ty * TILE_SIZE + 16 - oy);
        if (fx < -120 || fy < -120 || fx > viewW + 120 || fy > viewH + 120) continue;
        drawList.push({
          sortY: fg.ty * TILE_SIZE + 22,
          draw: () => {
            ctx.save();
            // Watchpost perimeter & warm campfire
            ctx.strokeStyle = '#38bdf8';
            ctx.globalAlpha = 0.55;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.ellipse(fx, fy + 8, 28, 12, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
            const pulse = 0.75 + 0.25 * Math.sin(this.worldTime * 7 + fg.tx);
            ctx.fillStyle = `rgba(251, 146, 60, ${pulse})`;
            ctx.beginPath();
            ctx.arc(fx - 12, fy + 6, 4.5, 0, Math.PI * 2);
            ctx.fill();
            // Flagpole & azure royal watchpost pennant
            ctx.fillStyle = '#64748b';
            ctx.fillRect(fx - 2, fy - 28, 4, 36);
            ctx.fillStyle = '#38bdf8';
            const wave = Math.sin(this.worldTime * 4.5 + fg.ty) * 1.6;
            ctx.beginPath();
            ctx.moveTo(fx + 2, fy - 27);
            ctx.lineTo(fx + 21, fy - 22 + wave);
            ctx.lineTo(fx + 16, fy - 16 + wave);
            ctx.lineTo(fx + 21, fy - 11 + wave);
            ctx.lineTo(fx + 2, fy - 10);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
            this.drawPixelLabel(ctx, `🛡 ${fg.name} (${fg.soldiers} str.)`, fx, fy - 34, '#7dd3fc');
          },
        });
      }
    }

    // Interior Furniture (Bar Counter, Bookshelves, Crackling Fireplace, Beds!)
    for (const f of this.world.interiorFurniture ?? []) {
      const fx = Math.floor(f.x - ox);
      const fy = Math.floor(f.y - oy);
      if (fx < -140 || fy < -140 || fx > viewW + 140 || fy > viewH + 140) continue;
      drawList.push({
        sortY: f.y + f.h * 0.25,
        draw: () => {
          const sp = bank?.interiorProps?.[f.kind];
          if (sp && sp.width > 16) {
            ctx.drawImage(sp, Math.floor(fx - f.w / 2), Math.floor(fy - f.h / 2), f.w, f.h);
          } else {
            ctx.fillStyle = '#5c3a21';
            ctx.fillRect(fx - f.w / 2, fy - f.h / 2, f.w, f.h);
          }
        },
      });
    }

    const renderClock = getWorldClock(this.player.playTimeSec);
    const lumKingSlainNow = isKingdomKingSlain(this.player, 'lumeria');

    // Precompute NPC quest marker map once per render pass (replaces 3x QUESTS.some per visible NPC!)
    const npcQuestBadge = new Map<string, 'ready' | 'available' | 'active'>();
    for (let qIdx = 0; qIdx < QUESTS.length; qIdx++) {
      const q = QUESTS[qIdx];
      const st = this.player.quests[q.id]?.status;
      if (st === 'ready') {
        npcQuestBadge.set(q.giverNpcId, 'ready');
      } else if (st === 'available' && npcQuestBadge.get(q.giverNpcId) !== 'ready') {
        npcQuestBadge.set(q.giverNpcId, 'available');
      } else if (st === 'active' && !npcQuestBadge.has(q.giverNpcId)) {
        npcQuestBadge.set(q.giverNpcId, 'active');
      }
    }

    // NPCs (with crisp generated pixel sprites, Day/Night schedules, combat HP bars & hostility rings!)
    for (const npc of this.world.npcs) {
      if (npc.id === 'npc_king_aldemar' && lumKingSlainNow) continue;
      if (this.player.slainCivilianNpcIds?.includes(npc.id)) continue;
      const nx = Math.floor(npc.x - ox);
      const ny = Math.floor(npc.y - oy);
      if (nx < -60 || ny < -60 || nx > viewW + 60 || ny > viewH + 60) continue;
      const isNear = this.nearbyInteractable?.id === npc.id;
      const npcHostile = this.isNpcHostileToPlayer(npc);
      if (npcHostile) this.ensureNpcCombatStats(npc);
      const showNpcHp = npcHostile || (npc.maxHp !== undefined && (npc.hp ?? npc.maxHp) < npc.maxHp);
      const npcSched = resolveNpcScheduleState(npc, renderClock);
      const bob = Math.sin(this.worldTime * (npcSched.activePatrol || npcHostile ? 4.4 : 2.5) + nx * 0.05) * 1.5;
      const wartimeTag = (npc as WorldNPC & { _wartimeTag?: string })._wartimeTag;
      const questBadge = !npcHostile ? npcQuestBadge.get(npc.id) : undefined;

      drawList.push({
        sortY: npc.y,
        draw: () => {
          if (npcSched.carriesLantern && !this.settings.powerSaver) {
            ctx.save();
            const lg = ctx.createRadialGradient(nx, ny - 6, 4, nx, ny - 6, 62);
            lg.addColorStop(0, 'rgba(251, 191, 36, 0.24)');
            lg.addColorStop(1, 'rgba(251, 191, 36, 0)');
            ctx.fillStyle = lg;
            ctx.beginPath();
            ctx.arc(nx, ny - 6, 62, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.beginPath();
          ctx.ellipse(nx, ny + 14, 13, 5, 0, 0, Math.PI * 2);
          ctx.fill();

          if (npcHostile) {
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(nx, ny + 13, 18, 8, 0, 0, Math.PI * 2);
            ctx.stroke();
          } else if (isNear) {
            ctx.strokeStyle = npc.accentColor;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(nx, ny + 13, 18, 8, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          const charPair = npc.spriteKey ? bank?.characters?.[npc.spriteKey] : null;
          const charSp = charPair ? ((npc.facing ?? 1) < 0 ? charPair.left : charPair.right) : null;
          if (charSp && charSp.width > 16) {
            const dxN = Math.floor(nx - 21);
            const dyN = Math.floor(ny - 36 + bob);
            ctx.drawImage(charSp, dxN, dyN, 42, 52);
            if ((npc.hitFlash ?? 0) > 0) {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = 0.62;
              ctx.drawImage(charSp, dxN, dyN, 42, 52);
              ctx.restore();
            }
          } else {
            ctx.fillStyle = (npc.hitFlash ?? 0) > 0 ? '#ffffff' : '#0f172a';
            ctx.fillRect(nx - 9, ny - 16 + bob, 18, 28);
            ctx.fillStyle = npc.accentColor;
            ctx.fillRect(nx - 7, ny - 14 + bob, 14, 24);
            ctx.fillStyle = '#f5d0a9';
            ctx.fillRect(nx - 4, ny - 10 + bob, 8, 7);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(nx - 2, ny - 8 + bob, 2, 2);
            ctx.fillRect(nx + 1, ny - 8 + bob, 2, 2);
          }

          if (isNear && !npcHostile) {
            ctx.save();
            ctx.strokeStyle = npc.accentColor || '#fbbf24';
            ctx.globalAlpha = 0.55 + Math.sin(this.worldTime * 6) * 0.2;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(nx, ny + 13, 18, 7, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          if (questBadge) {
            const qFloat = Math.sin(this.worldTime * 4.5 + nx * 0.04) * 2.2;
            const qSymbol = questBadge === 'ready' ? '?' : questBadge === 'available' ? '!' : '…';
            const qColor = questBadge === 'ready' ? '#4ade80' : questBadge === 'available' ? '#fbbf24' : '#38bdf8';
            this.drawPixelLabel(ctx, qSymbol, nx, ny - 47 + bob + qFloat, qColor);
          }

          if (showNpcHp) {
            const nMax = Math.max(1, npc.maxHp ?? 280);
            const nPct = Math.max(0, Math.min(1, (npc.hp ?? nMax) / nMax));
            const bw = 38;
            ctx.fillStyle = '#090d14';
            ctx.fillRect(nx - bw / 2 - 1, ny - 41, bw + 2, 6);
            ctx.fillStyle = npcHostile ? '#ef4444' : '#f59e0b';
            ctx.fillRect(nx - bw / 2, ny - 40, Math.round(bw * nPct), 4);
          }

          if (wartimeTag) {
            this.drawPixelLabel(ctx, wartimeTag, nx, ny - (showNpcHp ? 53 : 45), '#fca5a5');
          }

          this.drawPixelLabel(
            ctx,
            npcHostile ? `${npc.name} [NEPŘÍTEL]` : isNear ? `${npc.name} [F]` : npc.name,
            nx,
            ny - (showNpcHp ? 45 : 34),
            npcHostile ? '#f87171' : isNear ? '#fef08a' : '#e2e8f0'
          );
        },
      });
    }

    // Active Hired Knights fighting beside player (mortal units with live HP bars!)
    for (const hk of this.player.hiredKnights ?? []) {
      if (!hk.active || hk.x === undefined || hk.y === undefined) continue;
      const def = KNIGHT_DEFS.find((d) => d.id === hk.knightId);
      if (!def) continue;
      const kx = Math.floor(hk.x - ox);
      const ky = Math.floor(hk.y - oy);
      if (kx < -70 || ky < -70 || kx > viewW + 70 || ky > viewH + 70) continue;
      const kMax = hk.maxHp ?? this.getKnightMaxHp(def);
      const hpPct = Math.max(0, Math.min(1, (hk.hp ?? kMax) / Math.max(1, kMax)));
      drawList.push({
        sortY: hk.y + 10,
        draw: () => {
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.beginPath();
          ctx.ellipse(kx, ky + 14, 14, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          const kPair = bank?.characters?.[def.spriteKey];
          const kSp = kPair ? (this.player.facing < 0 ? kPair.left : kPair.right) : null;
          const kbob = Math.sin(this.worldTime * 5 + kx * 0.05) * 1.5;
          if (kSp && kSp.width > 16) {
            const dxK = Math.floor(kx - 22);
            const dyK = Math.floor(ky - 36 + kbob);
            ctx.drawImage(kSp, dxK, dyK, 44, 54);
            if ((hk.hitFlash ?? 0) > 0) {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = 0.62;
              ctx.drawImage(kSp, dxK, dyK, 44, 54);
              ctx.restore();
            }
          } else {
            ctx.fillStyle = (hk.hitFlash ?? 0) > 0 ? '#ffffff' : def.accentColor;
            ctx.fillRect(kx - 10, ky - 22, 20, 32);
          }

          const bw = 38;
          const bx = kx - bw / 2;
          const by = ky - 40;
          ctx.fillStyle = '#090d14';
          ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
          ctx.fillStyle = hpPct > 0.45 ? '#22c55e' : hpPct > 0.2 ? '#f59e0b' : '#ef4444';
          ctx.fillRect(bx, by, Math.round(bw * hpPct), 4);
          const kStars = (hk.veteranRank ?? 0) > 0 ? ` ${'★'.repeat(hk.veteranRank ?? 0)}` : '';
          this.drawPixelLabel(ctx, `${def.name}${kStars}`, kx, ky - 46, (hk.veteranRank ?? 0) > 0 ? '#fde047' : def.accentColor);
        },
      });
    }

    // Recruited Evil Army Units (unlocked at Karma -100, mortal units marching beside player!)
    for (const u of this.player.evilArmy ?? []) {
      if (!u.active || u.x === undefined || u.y === undefined) continue;
      const ux = Math.floor(u.x - ox);
      const uy = Math.floor(u.y - oy);
      if (ux < -90 || uy < -90 || ux > viewW + 90 || uy > viewH + 90) continue;
      const hpPct = Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp)));
      drawList.push({
        sortY: u.y + 10,
        draw: () => {
          if (shadowsOn) {
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.beginPath();
            ctx.ellipse(ux, uy + 15, 16, 6, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(ux, uy + 14, 18, 7, 0, 0, Math.PI * 2);
          ctx.stroke();

          const spSet = bank?.enemies?.[u.kind];
          const sp = spSet ? (this.player.facing < 0 ? spSet.left : spSet.right) : null;
          const bob = !animationsOn ? 0 : Math.sin(this.worldTime * 5 + ux * 0.05) * 1.8;
          if (sp && sp.width > 16) {
            const dh = 52;
            const dw = Math.round((sp.width / sp.height) * dh);
            const dxU = Math.floor(ux - dw / 2);
            const dyU = Math.floor(uy - dh * 0.65 + bob);
            ctx.drawImage(sp, dxU, dyU, dw, dh);
            if ((u.hitFlash ?? 0) > 0) {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = 0.62;
              ctx.drawImage(sp, dxU, dyU, dw, dh);
              ctx.restore();
            }
          } else {
            ctx.fillStyle = (u.hitFlash ?? 0) > 0 ? '#ffffff' : '#a855f7';
            ctx.fillRect(ux - 12, uy - 24, 24, 34);
          }
          const bw = 40;
          ctx.fillStyle = '#090d14';
          ctx.fillRect(ux - bw / 2 - 1, uy - 42, bw + 2, 6);
          ctx.fillStyle = '#c084fc';
          ctx.fillRect(ux - bw / 2, uy - 41, Math.round(bw * hpPct), 4);
          const stars = (u.veteranRank ?? 0) > 0 ? ` ${'★'.repeat(u.veteranRank ?? 0)}` : '';
          this.drawPixelLabel(ctx, `${u.name}${stars} [LEGIE]`, ux, uy - 48, '#e9d5ff');
        },
      });
    }

    // Enemies & Bosses
    for (const en of this.world.enemies) {
      if (en.state === 'dead') continue;
      const ex = Math.floor(en.x - ox);
      const ey = Math.floor(en.y - oy);
      if (ex < -130 || ey < -130 || ex > viewW + 130 || ey > viewH + 130) continue;

      drawList.push({
        sortY: en.y + en.radius * 0.5,
        draw: () => {
          const bob = en.state === 'chase' ? Math.abs(Math.sin(en.animTime * 1.6)) * 3.5 : Math.sin(en.animTime) * 1.2;
          // Soft shadow + subtle readable threat ring so dark wolves/spiders pop on forest terrain
          ctx.fillStyle = 'rgba(0,0,0,0.52)';
          ctx.beginPath();
          ctx.ellipse(ex, ey + en.drawSize * 0.34, en.radius * 0.95, en.radius * 0.4, 0, 0, Math.PI * 2);
          ctx.fill();

          const isPlayerOwnedUnit = Boolean(en.isPlayerArmyUnit || en.isPlayerGarrison);
          const isHostileNow = !isPlayerOwnedUnit && this.isEnemyHostileToPlayer(en);
          const isCalmNeutral = !isPlayerOwnedUnit && !isHostileNow;
          if (!en.isBoss) {
            const isAggro = en.state === 'chase' || en.state === 'telegraph';
            const distToHero = Math.hypot(en.x - this.player.x, en.y - this.player.y);
            if (isPlayerOwnedUnit) {
              ctx.strokeStyle = en.isPlayerArmyUnit ? 'rgba(16, 185, 129, 0.85)' : 'rgba(56, 189, 248, 0.82)';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.ellipse(ex, ey + en.drawSize * 0.33, en.radius * 1.15, en.radius * 0.48, 0, 0, Math.PI * 2);
              ctx.stroke();
            } else if (isAggro || distToHero < 360 || Boolean(en.kingdomId)) {
              ctx.strokeStyle = isCalmNeutral
                ? en.kingdomId
                  ? `${POLITY_META[en.kingdomId].accentColor}bb`
                  : en.alignment === 'good'
                    ? 'rgba(250, 204, 21, 0.55)'
                    : 'rgba(74, 222, 128, 0.44)'
                : isAggro || (en.kingdomId && isHostileNow)
                  ? 'rgba(248, 113, 113, 0.72)'
                  : 'rgba(251, 191, 36, 0.24)';
              ctx.lineWidth = isAggro || Boolean(en.kingdomId) ? 1.6 : 1;
              ctx.beginPath();
              ctx.ellipse(ex, ey + en.drawSize * 0.33, en.radius * 1.08, en.radius * 0.46, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
          }

          // Boss menacing aura
          if (en.isBoss) {
            ctx.strokeStyle =
              en.kind === 'boss_aurelius'
                ? '#facc15'
                : en.kind === 'boss_aldemar'
                  ? '#38bdf8'
                  : en.phase >= 2
                    ? '#ef4444'
                    : '#f59e0b';
            ctx.globalAlpha = 0.5 + (animationsOn ? Math.sin(this.worldTime * 5) * 0.25 : 0.15);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(ex, ey + en.drawSize * 0.32, en.radius * 1.15, en.radius * 0.48, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }

          const spriteSet = bank?.enemies[en.kind];
          const sprite = spriteSet ? (en.facing >= 0 ? spriteSet.right : spriteSet.left) : null;
          if (sprite && sprite.width > 32) {
            const aspect = sprite.width / sprite.height;
            const dh = en.drawSize;
            const dw = Math.round(dh * aspect);
            const dxE = Math.floor(ex - dw / 2);
            const dyE = Math.floor(ey - dh * 0.62 - (animationsOn ? bob : 0));
            ctx.drawImage(sprite, dxE, dyE, dw, dh);
            // Zero-stall GPU hit flash & frost-slow visual (replaces expensive ctx.filter!)
            if (en.hitFlash > 0) {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = 0.72;
              ctx.drawImage(sprite, dxE, dyE, dw, dh);
              ctx.restore();
            } else if (en.slowTimer > 0) {
              ctx.save();
              ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
              ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.ellipse(ex, ey + en.drawSize * 0.28, en.radius * 1.15, en.radius * 0.45, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.restore();
            }
          } else {
            ctx.fillStyle = en.hitFlash > 0 ? '#ffffff' : en.slowTimer > 0 ? '#38bdf8' : en.isBoss ? '#dc2626' : '#94a3b8';
            ctx.fillRect(ex - en.radius, ey - en.radius, en.radius * 2, en.radius * 2);
          }

          // Health bar & difficulty / allegiance badge
          const lvlDiff = en.level - this.player.level;
          const badgeColor = lvlDiff <= -2 ? '#4ade80' : lvlDiff <= 2 ? '#fbbf24' : '#f87171';
          const barY = Math.floor(ey - en.drawSize * 0.66 - 8);
          if (isPlayerOwnedUnit || en.hp < en.maxHp || en.isBoss || Boolean(en.kingdomId)) {
            const bw = en.isBoss ? 78 : isPlayerOwnedUnit ? 42 : 38;
            const bh = en.isBoss ? 6 : 4;
            const bx = Math.floor(ex - bw / 2);
            ctx.fillStyle = 'rgba(10,14,22,0.88)';
            ctx.fillRect(bx - 1, barY - 1, bw + 2, bh + 2);
            ctx.fillStyle = en.isPlayerArmyUnit
              ? '#10b981'
              : en.isPlayerGarrison
                ? '#38bdf8'
                : en.kind === 'boss_aurelius'
                  ? '#facc15'
                  : en.kind === 'boss_aldemar'
                    ? '#38bdf8'
                    : en.isBoss
                      ? '#dc2626'
                      : en.kingdomId && !isHostileNow
                        ? POLITY_META[en.kingdomId].accentColor
                        : '#ef4444';
            ctx.fillRect(bx, barY, Math.max(1, Math.round((bw * en.hp) / en.maxHp)), bh);
          }
          if (
            isPlayerOwnedUnit ||
            Boolean(en.kingdomId) ||
            Math.hypot(en.x - this.player.x, en.y - this.player.y) < 290 ||
            en.hp < en.maxHp ||
            en.isBoss ||
            en.factionBannerLabel
          ) {
            const isProtectedAlly = !isPlayerOwnedUnit && this.isEntityFriendlyOrProtectedFromPlayer(en);
            const warSuffix =
              en.kingdomId && isAtWarWithPlayer(this.player, en.kingdomId) ? ' [VÁLKA]' : '';
            const allyPrefix = isProtectedAlly
              ? en.fieldBattleId
                ? '[POMÁHÁŠ] '
                : '[SPOJENEC] '
              : '';
            const vetStars = (en.veteranRank ?? 0) > 0 ? ` ${'★'.repeat(en.veteranRank ?? 0)}` : '';
            const routTag = en.moraleBroken && (en.routTimer ?? 0) > 0 ? ' [ÚPRK!]' : '';
            const labelText = en.isPlayerArmyUnit
              ? `[TVŮJ VOJÁK] ${en.name}${vetStars}`
              : en.isPlayerGarrison
                ? `[TVÁ POSÁDKA] ${en.name}${vetStars}`
                : en.factionBannerLabel
                  ? `${allyPrefix}${en.factionBannerLabel}${vetStars}${routTag}${warSuffix}`
                  : en.isBoss
                    ? `BOSS Úr.${en.level}`
                    : en.kingdomId
                      ? `${allyPrefix}${POLITY_META[en.kingdomId].shortName}${vetStars}${routTag}${warSuffix} · Úr.${en.level}`
                      : isCalmNeutral
                        ? en.alignment === 'good'
                          ? `Stráž Světlohradu · Úr.${en.level}`
                          : `Klidný · Úr.${en.level}`
                        : `Úr.${en.level}${routTag}`;
            const tagColor = en.isPlayerArmyUnit
              ? '#6ee7b7'
              : en.isPlayerGarrison
                ? '#7dd3fc'
                : isProtectedAlly
                  ? '#34d399'
                  : en.isDarkAllyAid && !en.provoked
                    ? '#c084fc'
                    : en.kingdomId
                      ? isHostileNow
                        ? '#fca5a5'
                        : POLITY_META[en.kingdomId].accentColor
                      : isCalmNeutral
                        ? en.alignment === 'good'
                          ? '#fde047'
                          : '#4ade80'
                        : badgeColor;
            ctx.font = 'bold 9px monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#090c12';
            ctx.fillText(labelText, ex + 1, barY - 3);
            ctx.fillStyle = tagColor;
            ctx.fillText(labelText, ex, barY - 4);
          }
        },
      });
    }

    // Co-op P2P / Bluetooth / Local / AI Peers
    const myWorldIdx = this.player.worldIndex ?? 0;
    for (const peer of btCoop.peers) {
      if (!peer.isSimulated && (peer.worldIndex ?? 0) !== myWorldIdx) continue;
      const px = Math.floor(peer.x - ox);
      const py = Math.floor(peer.y - oy);
      if (px < -80 || py < -80 || px > viewW + 80 || py > viewH + 80) continue;
      drawList.push({
        sortY: peer.y + 12,
        draw: () => {
          this.drawHeroSprite(
            ctx,
            bank,
            peer.heroClass,
            peer.facing,
            peer.animState,
            this.worldTime * 7,
            px,
            py,
            false
          );
          // Live mini HP bar over remote peer's head
          const barW = 34;
          const barH = 4;
          const barX = px - barW / 2;
          const barY = py - 28;
          const hpFrac = Math.max(0, Math.min(1, peer.hp / Math.max(1, peer.maxHp)));
          const isWar = !peer.isSimulated && btCoop.isAtWarWithPeer(peer.peerId);
          ctx.fillStyle = '#090d16';
          ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
          ctx.fillStyle = isWar ? '#f43f5e' : hpFrac > 0.35 ? '#22c55e' : '#f43f5e';
          ctx.fillRect(barX, barY, Math.round(barW * hpFrac), barH);

          const tag = isWar
            ? '[VÁLKA · PVP]'
            : peer.transport === 'ws'
              ? peer.latencyMs !== undefined && peer.latencyMs < 999
                ? `[WS ${peer.latencyMs}ms]`
                : '[WS]'
              : peer.transport === 'relay'
                ? '[ONLINE]'
                : peer.transport === 'p2p'
                  ? peer.latencyMs !== undefined && peer.latencyMs < 999
                    ? `[P2P ${peer.latencyMs}ms]`
                    : '[P2P]'
                  : peer.transport === 'bt'
                    ? '[BT]'
                    : peer.transport === 'local'
                      ? '[LAN]'
                      : '[AI]';
          const tagColor = isWar
            ? '#fb7185'
            : peer.transport === 'ws' || peer.transport === 'relay'
              ? '#34d399'
              : peer.transport === 'p2p'
                ? '#22d3ee'
                : peer.transport === 'bt'
                  ? '#38bdf8'
                  : peer.transport === 'local'
                    ? '#4ade80'
                    : '#fbbf24';
          this.drawPixelLabel(ctx, `${peer.name} ${tag}`, px, py - 36, tagColor);
        },
      });
    }

    // Player
    const px = Math.floor(this.player.x - ox);
    const py = Math.floor(this.player.y - oy);
    drawList.push({
      sortY: this.player.y + 12,
      draw: () => {
        if (this.player.dodgeTimer > 0) {
          ctx.globalAlpha = 0.65;
        }
        this.drawHeroSprite(
          ctx,
          bank,
          this.player.activeClass,
          this.player.facing,
          this.player.animState,
          this.player.animTime,
          px,
          py,
          this.player.hitFlash > 0
        );
        ctx.globalAlpha = 1;
      },
    });

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawList) item.draw();

    // 5. Render Slashes & Projectiles
    for (const s of this.slashes) {
      const sxp = s.x - ox;
      const syp = s.y - oy;
      const alpha = s.life / s.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.isRing ? 5 : 7;
      ctx.beginPath();
      if (s.isRing) {
        ctx.arc(sxp, syp, s.radius * (1.1 - alpha * 0.25), 0, Math.PI * 2);
      } else {
        ctx.arc(sxp, syp, s.radius * 0.78, s.angle - 0.85, s.angle + 0.85);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Active Co-op P2P Map Ping Beacons
    for (const ping of this.coopPings) {
      const ppx = ping.x - ox;
      const ppy = ping.y - oy;
      if (ppx < -100 || ppy < -100 || ppx > viewW + 100 || ppy > viewH + 100) continue;
      const pulse = (this.worldTime * 2.2) % 1;
      const alpha = Math.min(1, ping.life / 1.5);
      ctx.save();
      ctx.globalAlpha = alpha * (1 - pulse * 0.7);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ppx, ppy, 14 + pulse * 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(ppx, ppy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      this.drawPixelLabel(
        ctx,
        `PING: ${ping.name}${ping.label ? ` (${ping.label})` : ''}`,
        ppx,
        ppy - 24,
        '#67e8f9'
      );
    }

    for (const p of this.projectiles) {
      const prx = p.x - ox;
      const pry = p.y - oy;
      ctx.save();
      ctx.fillStyle = p.glowColor;
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      ctx.arc(prx, pry, p.radius * 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(prx, pry, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Particles (respects enableParticles toggle!)
    if (this.settings.enableParticles !== false) {
      for (const p of this.particles) {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillRect(Math.floor(p.x - ox), Math.floor(p.y - oy), p.size, p.size);
      }
      ctx.globalAlpha = 1;
    }

    // 7. Atmospheric Dark Fantasy Lighting & Torchlight (respects lightingQuality, enableLighting & Power Saver!)
    const effectiveLighting =
      this.settings.enableLighting === false || this.settings.lightingQuality === 'off'
        ? 'off'
        : this.settings.powerSaver || effQuality === 'low'
          ? 'low'
          : this.settings.lightingQuality ?? (effQuality === 'high' ? 'high' : 'low');

    if (effectiveLighting !== 'off') {
      const bm = BIOME_META[this.currentBiome];
      const darkGrad = ctx.createRadialGradient(px, py, 68, px, py, Math.max(viewW, viewH) * 0.62);
      darkGrad.addColorStop(0, 'rgba(0,0,0,0)');
      darkGrad.addColorStop(0.55, `rgba(6, 9, 16, ${bm.ambientAlpha * 0.55})`);
      darkGrad.addColorStop(1, `rgba(4, 6, 12, ${bm.ambientAlpha + 0.28})`);
      ctx.fillStyle = darkGrad;
      ctx.fillRect(0, 0, viewW, viewH);

      if (!this.activeDungeon && this.world.worldIndex > 0) {
        const realmTint = REALMS[this.world.worldIndex]?.skyTint;
        if (realmTint) {
          ctx.fillStyle = realmTint;
          ctx.fillRect(0, 0, viewW, viewH);
        }
      } else if (
        !this.activeDungeon &&
        this.world.worldIndex === 0 &&
        !this.settings.powerSaver &&
        renderClock.ambientTint !== 'rgba(0, 0, 0, 0)'
      ) {
        ctx.fillStyle = renderClock.ambientTint;
        ctx.fillRect(0, 0, viewW, viewH);
      }

      if (effectiveLighting === 'high') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        // Warm hero lantern glow (slightly stronger at night)
        const nightBoost = !this.activeDungeon ? 1 + renderClock.nightFactor * 0.45 : 1;
        const pGlow = ctx.createRadialGradient(px, py, 8, px, py, 130);
        pGlow.addColorStop(0, `rgba(251, 191, 36, ${(0.12 * nightBoost).toFixed(3)})`);
        pGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = pGlow;
        ctx.fillRect(px - 130, py - 130, 260, 260);

        const torchHexAlpha = !this.activeDungeon && renderClock.isNight ? '4a' : '36';
        for (const t of this.world.torches) {
          const tx = t.x - ox;
          const ty = t.y - oy;
          if (tx < -t.radius || ty < -t.radius || tx > viewW + t.radius || ty > viewH + t.radius) continue;
          const flicker = envAnimsOn ? 0.92 + Math.sin(this.worldTime * 7.5 + t.x * 0.05) * 0.08 : 1;
          const r = t.radius * flicker;
          const tg = ctx.createRadialGradient(tx, ty, 6, tx, ty, r);
          tg.addColorStop(0, `${t.color}${torchHexAlpha}`);
          tg.addColorStop(1, `${t.color}00`);
          ctx.fillStyle = tg;
          ctx.fillRect(tx - r, ty - r, r * 2, r * 2);
        }
        ctx.restore();
      }
    }

    // Weather & Falling Leaves / Ambient Biome Motes (independently toggleable via weatherEffects!)
    if (
      !this.settings.powerSaver &&
      this.settings.weatherEffects !== false &&
      this.settings.enableParticles !== false &&
      envAnimsOn
    ) {
      const moteCount = effQuality === 'high' ? 28 : 12;
      const moteColor =
        this.currentBiome === 'citadel'
          ? '#fb7185'
          : this.currentBiome === 'forest'
            ? '#86efac'
            : this.currentBiome === 'ruins'
              ? '#cbd5e1'
              : '#fde68a';
      ctx.fillStyle = moteColor;
      ctx.globalAlpha = 0.32;
      for (let i = 0; i < moteCount; i++) {
        const mx = ((i * 197 + this.worldTime * (14 + (i % 5) * 3)) % (viewW + 40)) - 20;
        const my = ((i * 131 + Math.sin(this.worldTime * 1.2 + i) * 28 + this.worldTime * 10) % (viewH + 40)) - 20;
        ctx.fillRect(Math.floor(mx), Math.floor(my), i % 3 === 0 ? 3 : 2, 2);
      }
      ctx.globalAlpha = 1;
    }

    // 7b. Directional Quest / Dungeon Compass Chevron around hero (guides exploration in 2000x2000!)
    if (!this.activeDungeon) {
      const targetDungeon =
        DUNGEONS.find((d) => d.isMainBoss && !this.player.clearedDungeonIds?.includes(d.id)) ??
        DUNGEONS.find((d) => !this.player.clearedDungeonIds?.includes(d.id));
      if (targetDungeon) {
        const tx = targetDungeon.tx * TILE_SIZE + 16;
        const ty = targetDungeon.ty * TILE_SIZE + 16;
        const dx = tx - this.player.x;
        const dy = ty - this.player.y;
        const distPx = Math.hypot(dx, dy);
        if (distPx > 220) {
          const ang = Math.atan2(dy, dx);
          const distTiles = Math.round(distPx / TILE_SIZE);
          const cx = px + Math.cos(ang) * 52;
          const cy = py + Math.sin(ang) * 52;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ang);
          ctx.fillStyle = targetDungeon.themeColor;
          ctx.beginPath();
          ctx.moveTo(9, 0);
          ctx.lineTo(-5, -5.5);
          ctx.lineTo(-2.5, 0);
          ctx.lineTo(-5, 5.5);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#090c12';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#090c12';
          ctx.fillText(`${distTiles}m`, cx + 1, cy + 16);
          ctx.fillStyle = targetDungeon.themeColor;
          ctx.fillText(`${distTiles}m`, cx, cy + 15);
        }
      }
    }

    // 8. Floating Damage & Loot Numbers
    for (const f of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.4);
      ctx.font = `700 ${f.size}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090c12';
      ctx.fillText(f.text, Math.floor(f.x - ox) + 1, Math.floor(f.y - oy) + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, Math.floor(f.x - ox), Math.floor(f.y - oy));
      ctx.restore();
    }

    ctx.restore(); // End zoomed camera transform
  }

  private drawHeroSprite(
    ctx: CanvasRenderingContext2D,
    bank: LoadedSpriteBank | null,
    cls: PlayerState['activeClass'],
    facing: number,
    state: PlayerState['animState'],
    animTime: number,
    screenX: number,
    screenY: number,
    hitFlash: boolean
  ) {
    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(screenX, screenY + 17, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Frame index: 0=idle, 1/2=walk, 4/5=attack, 6=cast, 7=hurt, 8=dead
    let frameIdx = 0;
    if (state === 'dead') frameIdx = 8;
    else if (state === 'hurt') frameIdx = 7;
    else if (state === 'cast') frameIdx = 6;
    else if (state === 'attack') frameIdx = 4 + (Math.floor(animTime) % 2);
    else if (state === 'walk') frameIdx = 1 + (Math.floor(animTime) % 2);

    const frames = bank?.heroFrames[cls];
    const sprite = frames ? (facing >= 0 ? frames.right[frameIdx] : frames.left[frameIdx]) : null;
    const bob = state === 'walk' ? Math.abs(Math.sin(animTime * 1.5)) * 2.5 : 0;

    if (sprite && sprite.width > 12) {
      const drawH = 50;
      const drawW = Math.round((sprite.width / sprite.height) * drawH);
      const dxH = Math.floor(screenX - drawW / 2);
      const dyH = Math.floor(screenY - drawH * 0.64 - bob);
      ctx.drawImage(sprite, dxH, dyH, drawW, drawH);
      if (hitFlash) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.72;
        ctx.drawImage(sprite, dxH, dyH, drawW, drawH);
        ctx.restore();
      }
    } else {
      ctx.fillStyle = hitFlash ? '#ffffff' : cls === 'warrior' ? '#94a3b8' : cls === 'mage' ? '#818cf8' : '#4ade80';
      ctx.fillRect(screenX - 10, screenY - 22, 20, 32);
    }
  }

  private drawTile(
    ctx: CanvasRenderingContext2D,
    bank: LoadedSpriteBank | null,
    tile: TileKind,
    variant: number,
    tx: number,
    ty: number,
    dx: number,
    dy: number
  ) {
    // 1. Hand-crafted Pixel Wooden Plank Bridge over Rivers (uses Andor's Trail oak boardwalk when loaded)
    if (tile === 'bridge') {
      ctx.fillStyle = '#0e2d38';
      ctx.fillRect(dx, dy, TILE_SIZE, TILE_SIZE);
      if (bank?.atCaveImg && bank.atCaveImg.naturalWidth > 0) {
        const cw = bank.atCaveImg.naturalWidth / 4;
        const ch = bank.atCaveImg.naturalHeight / 2;
        ctx.drawImage(bank.atCaveImg, 3 * cw + 2, 1 * ch + 2, cw - 4, ch - 4, dx, dy + 1, TILE_SIZE, TILE_SIZE - 2);
      } else {
        ctx.fillStyle = (tx + ty) % 2 === 0 ? '#5c3d28' : '#4f3321';
        ctx.fillRect(dx, dy + 1, TILE_SIZE, TILE_SIZE - 2);
        ctx.fillStyle = '#362115';
        for (let py = 0; py < TILE_SIZE; py += 8) {
          ctx.fillRect(dx, dy + py, TILE_SIZE, 2);
        }
      }
      const leftIsWater = tx > 0 && this.world.getTile(tx - 1, ty) === 'water';
      const rightIsWater = tx < this.world.width - 1 && this.world.getTile(tx + 1, ty) === 'water';
      if (leftIsWater) {
        ctx.fillStyle = '#5c3d28';
        ctx.fillRect(dx, dy, 4, TILE_SIZE);
        ctx.fillStyle = '#29170d';
        ctx.fillRect(dx + 3, dy, 2, TILE_SIZE);
      }
      if (rightIsWater) {
        ctx.fillStyle = '#5c3d28';
        ctx.fillRect(dx + TILE_SIZE - 4, dy, 4, TILE_SIZE);
        ctx.fillStyle = '#29170d';
        ctx.fillRect(dx + TILE_SIZE - 5, dy, 2, TILE_SIZE);
      }
      return;
    }

    // 2. Animated Pulsing Magma Moat (Citadel)
    if (tile === 'lava') {
      const pulse = Math.sin(this.worldTime * 3.0 + tx * 0.7 + ty * 0.5) * 0.5 + 0.5;
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(dx, dy, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = pulse > 0.5 ? '#ea580c' : '#c2410c';
      ctx.fillRect(dx + 2, dy + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.fillStyle = '#facc15';
      ctx.globalAlpha = 0.28 + pulse * 0.35;
      const ox = Math.floor(Math.sin(this.worldTime * 1.4 + ty) * 4);
      ctx.fillRect(dx + 6 + ox, dy + 8, 12, 4);
      ctx.fillRect(dx + 12 - ox, dy + 20, 10, 3);
      ctx.globalAlpha = 1;
      return;
    }

    const atOw = bank?.atOverworldImg;
    const atCave = bank?.atCaveImg;
    const hasAtOw = Boolean(atOw && atOw.naturalWidth > 0);
    const hasAtCave = Boolean(atCave && atCave.naturalWidth > 0);

    // 2a. AUTHENTIC ANDOR'S TRAIL BLACKWATER MOUNTAINS & CLIFFS (straight horizontal rock strata!)
    if (
      (tile === 'mountain_face' || tile === 'mountain_top') &&
      hasAtCave &&
      atCave &&
      (this.world.worldIndex ?? 0) === 0 &&
      this.currentBiome !== 'citadel'
    ) {
      const cw = atCave.naturalWidth / 4;
      const ch = atCave.naturalHeight / 2;
      if (tile === 'mountain_face') {
        const hash = ((tx * 43 + ty * 97) & 63) / 63;
        const patchW = cw * 0.6;
        ctx.drawImage(
          atCave,
          0 * cw + cw * 0.04 + (cw * 0.92 - patchW) * hash,
          ch * 0.06,
          patchW,
          ch * 0.9,
          dx,
          dy,
          TILE_SIZE,
          TILE_SIZE
        );
        // Subtle south rim cap when grass/road sits north, deep shadow beneath
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.fillRect(dx, dy + TILE_SIZE - 4, TILE_SIZE, 4);
      } else {
        const hash = ((tx * 73 + ty * 139 + variant * 29) & 255) / 255;
        const hash2 = ((tx * 47 + ty * 97 + variant * 17) & 255) / 255;
        const patch = cw * 0.44;
        ctx.drawImage(
          atCave,
          1 * cw + cw * 0.08 + (cw * 0.84 - patch) * hash,
          ch * 0.04 + (ch * 0.34 - patch * 0.5) * hash2,
          patch,
          patch * 0.55,
          dx,
          dy,
          TILE_SIZE,
          TILE_SIZE
        );
      }
      return;
    }

    // 2b. HIGH-DETAIL VOLCANIC MOUNTAINS, STONE STAIRS & WOOD RAMPS
    if (
      (tile === 'mountain_top' ||
        tile === 'mountain_face' ||
        tile === 'stairs_up' ||
        tile === 'stairs_down') &&
      bank?.mountainBiomeImg &&
      bank.mountainBiomeImg.naturalWidth > 0
    ) {
      const mbImg = bank.mountainBiomeImg;
      const cw = mbImg.naturalWidth / 4;
      const ch = mbImg.naturalHeight / 2;
      let col = 0;
      let row = 1;
      const isVolcanic = (this.world.worldIndex ?? 0) >= 1 || this.currentBiome === 'citadel';
      if (tile === 'mountain_top') {
        col = isVolcanic ? 1 : 0;
        row = 1;
      } else if (tile === 'mountain_face') {
        col = 1;
        row = 1;
      } else if (tile === 'stairs_up') {
        col = 2;
        row = 1;
      } else if (tile === 'stairs_down') {
        col = 3;
        row = 1;
      }
      ctx.drawImage(mbImg, col * cw + 2, row * ch + 2, cw - 4, ch - 4, dx, dy, TILE_SIZE, TILE_SIZE);
      if (tile === 'mountain_face') {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.fillRect(dx, dy + TILE_SIZE - 4, TILE_SIZE, 4);
      }
      return;
    }

    if (
      (tile === 'mountain_top' ||
        tile === 'mountain_face' ||
        tile === 'stairs_up' ||
        tile === 'stairs_down' ||
        tile === 'castle_wall') &&
      bank?.mountainStairsImg &&
      bank.mountainStairsImg.naturalWidth > 0
    ) {
      const mImg = bank.mountainStairsImg;
      const cw = mImg.naturalWidth / 4;
      const ch = mImg.naturalHeight / 4;
      let col = 0;
      let row = 0;
      if (tile === 'mountain_top') {
        col = (this.world.worldIndex ?? 0) >= 1 ? 3 : 0;
        row = (this.world.worldIndex ?? 0) >= 1 ? 2 : 0;
      } else if (tile === 'mountain_face') {
        col = (this.world.worldIndex ?? 0) >= 1 ? 3 : 1;
        row = (this.world.worldIndex ?? 0) >= 1 ? 3 : variant % 2;
      } else if (tile === 'stairs_up') {
        col = 2;
        row = variant % 2;
      } else if (tile === 'stairs_down') {
        col = 3;
        row = variant % 2;
      } else if (tile === 'castle_wall') {
        const southTile = ty < this.world.height - 1 ? this.world.getTile(tx, ty + 1) : tile;
        const showFace = southTile !== 'castle_wall';
        col = showFace ? 1 : 0;
        row = 2;
      }
      ctx.drawImage(mImg, col * cw + 2, row * ch + 2, cw - 4, ch - 4, dx, dy, TILE_SIZE, TILE_SIZE);
      if (tile === 'mountain_face' || tile === 'castle_wall') {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.fillRect(dx, dy + TILE_SIZE - 4, TILE_SIZE, 4);
      }
      return;
    }

    if (
      (tile === 'library_floor' || tile === 'cellar_floor' || (tile === 'wood_floor' && this.world.isDungeon)) &&
      bank?.interiorsImg &&
      bank.interiorsImg.naturalWidth > 0
    ) {
      if (tile === 'wood_floor' && hasAtCave && atCave) {
        const cw = atCave.naturalWidth / 4;
        const ch = atCave.naturalHeight / 2;
        ctx.drawImage(atCave, 3 * cw + 2, 1 * ch + 2, cw - 4, ch - 4, dx, dy, TILE_SIZE, TILE_SIZE);
        return;
      }
      const iImg = bank.interiorsImg;
      const cw = iImg.naturalWidth / 4;
      const ch = iImg.naturalHeight / 4;
      const col = tile === 'library_floor' ? 1 : tile === 'cellar_floor' ? 3 : 0;
      const row = variant % 2;
      ctx.drawImage(iImg, col * cw + 2, row * ch + 2, cw - 4, ch - 4, dx, dy, TILE_SIZE, TILE_SIZE);
      return;
    }

    // 3. DISTINCT ANDOR'S TRAIL CAVE & DUNGEON WALLS (Green Maze / Blackwater Timber Mine / Crypt / Citadel!)
    if (tile === 'wall_tree') {
      if (hasAtOw && atOw) {
        const cw = atOw.naturalWidth / 4;
        const ch = atOw.naturalHeight / 2;
        ctx.drawImage(atOw, cw * 0.22, ch * 0.20, cw * 0.46, ch * 0.46, dx, dy, TILE_SIZE, TILE_SIZE);
      } else {
        ctx.fillStyle = '#182b18';
        ctx.fillRect(dx, dy, TILE_SIZE, TILE_SIZE);
      }
      ctx.fillStyle = 'rgba(10, 22, 12, 0.42)';
      ctx.fillRect(dx, dy, TILE_SIZE, TILE_SIZE);
      return;
    }

    const isWallTile = tile === 'wall_rock' || tile === 'wall_ruin' || tile === 'wall_obsidian';
    if (isWallTile && hasAtCave && atCave && (tile === 'wall_rock' || tile === 'wall_ruin')) {
      const southTile = ty < this.world.height - 1 ? this.world.getTile(tx, ty + 1) : tile;
      const showFace =
        southTile !== 'wall_rock' &&
        southTile !== 'wall_ruin' &&
        southTile !== 'wall_obsidian';
      const cw = atCave.naturalWidth / 4;
      const ch = atCave.naturalHeight / 2;
      const dBiome = this.activeDungeon?.biome ?? this.currentBiome;
      const useGreenMaze = dBiome === 'forest' || this.activeDungeon?.id === 'dng_wolves' || this.activeDungeon?.id === 'dng_treant';
      const col = useGreenMaze ? 2 : tile === 'wall_rock' ? 3 : 2;
      if (showFace) {
        ctx.drawImage(atCave, col * cw + 2, 0 * ch + 2, cw - 4, ch - 4, dx, dy, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = 'rgba(0,0,0,0.48)';
        ctx.fillRect(dx, dy + TILE_SIZE, TILE_SIZE, 5);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(dx, dy, TILE_SIZE, 2);
      } else {
        // Dark solid interior roof cap for unexposed cave mass (authentic Andor's Trail dungeon contrast!)
        ctx.fillStyle = useGreenMaze ? '#111b13' : '#12161c';
        ctx.fillRect(dx, dy, TILE_SIZE, TILE_SIZE);
        ctx.drawImage(atCave, col * cw + cw * 0.1, ch * 0.1, cw * 0.8, ch * 0.35, dx, dy, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = 'rgba(6, 10, 14, 0.55)';
        ctx.fillRect(dx, dy, TILE_SIZE, TILE_SIZE);
      }
      return;
    }

    if (isWallTile && bank?.dungeonWallsImg && bank.dungeonWallsImg.naturalWidth > 0) {
      const wImg = bank.dungeonWallsImg;
      const cw = wImg.naturalWidth / DUNGEON_WALLS_ATLAS.cols;
      const ch = wImg.naturalHeight / DUNGEON_WALLS_ATLAS.rows;
      const southTile = ty < this.world.height - 1 ? this.world.getTile(tx, ty + 1) : tile;
      const showFace =
        southTile !== 'wall_rock' &&
        southTile !== 'wall_ruin' &&
        southTile !== 'wall_obsidian';

      let cell: readonly [number, number] = DUNGEON_WALLS_ATLAS.ruinTop;
      if (tile === 'wall_ruin') cell = showFace ? DUNGEON_WALLS_ATLAS.ruinFace : DUNGEON_WALLS_ATLAS.ruinTop;
      else if (tile === 'wall_rock') cell = showFace ? DUNGEON_WALLS_ATLAS.cavernFace : DUNGEON_WALLS_ATLAS.cavernTop;
      else if (tile === 'wall_obsidian') cell = showFace ? DUNGEON_WALLS_ATLAS.citadelFace : DUNGEON_WALLS_ATLAS.citadelTop;

      const patch = cw * 0.56;
      const hash = ((tx * 59 + ty * 131 + variant * 19) & 255) / 255;
      const sx = cell[0] * cw + (cw - patch) * hash * 0.65 + cw * 0.08;
      const sy = cell[1] * ch + ch * (showFace ? 0.14 : 0.24);
      ctx.drawImage(wImg, sx, sy, patch, ch * (showFace ? 0.82 : 0.64), dx, dy, TILE_SIZE, TILE_SIZE);

      if (showFace) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(dx, dy + TILE_SIZE, TILE_SIZE, 5);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(dx, dy, TILE_SIZE, 2);
      }
      return;
    }

    // 4. ANDOR'S TRAIL CAVE & DUNGEON FLOORS (Green Maze mossy, Blackwater pebble slate, Flagstone crypt, Oak boardwalk!)
    if (
      hasAtCave &&
      atCave &&
      (tile === 'wood_floor' ||
        (this.world.isDungeon &&
          (tile === 'cavern_floor' || tile === 'ruin_floor' || tile === 'forest_floor')))
    ) {
      const cw = atCave.naturalWidth / 4;
      const ch = atCave.naturalHeight / 2;
      const dBiome = this.activeDungeon?.biome ?? this.currentBiome;
      let col = 0; // damp earthy pebble cave floor (Blackwater/Mountain Cave)
      if (tile === 'wood_floor') col = 3;
      else if (tile === 'forest_floor' || dBiome === 'forest') col = 1; // Green Maze mossy floor
      else if (tile === 'ruin_floor' || this.activeDungeon?.floorStyle === 'chapel') col = 2; // Gargoyle/Snake crypt flagstone
      else col = 0;

      if (tile === 'wood_floor' || col === 2) {
        // Keep straight horizontal plank / flagstone joints aligned!
        ctx.drawImage(atCave, col * cw + 2, 1 * ch + 2, cw - 4, ch - 4, dx, dy, TILE_SIZE, TILE_SIZE);
      } else {
        const patch = cw * 0.56;
        const hash = ((tx * 73 + ty * 139 + variant * 29) & 255) / 255;
        const hash2 = ((tx * 47 + ty * 97 + variant * 17) & 255) / 255;
        const sx = col * cw + cw * 0.04 + (cw * 0.92 - patch) * hash;
        const sy = 1 * ch + ch * 0.04 + (ch * 0.92 - patch) * hash2;
        ctx.drawImage(atCave, sx, sy, patch, patch, dx, dy, TILE_SIZE, TILE_SIZE);
      }
      this.drawTileEdgeTransitions(ctx, tile, tx, ty, dx, dy);
      return;
    }

    // 4a. ROYAL CARPET, CITADEL OBSIDIAN & MAGMA CRACKS
    const dfImg = bank?.dungeonFloorsImg;
    if (
      dfImg &&
      dfImg.naturalWidth > 0 &&
      (tile === 'carpet' ||
        tile === 'lava_crack' ||
        (this.world.isDungeon && tile === 'citadel_floor'))
    ) {
      const cw = dfImg.naturalWidth / DUNGEON_FLOORS_ATLAS.cols;
      const ch = dfImg.naturalHeight / DUNGEON_FLOORS_ATLAS.rows;
      let cell: readonly [number, number] = DUNGEON_FLOORS_ATLAS.flagstone;
      if (tile === 'carpet') cell = DUNGEON_FLOORS_ATLAS.carpet;
      else if (tile === 'lava_crack') cell = DUNGEON_FLOORS_ATLAS.lavaCrack;
      else if (tile === 'citadel_floor') cell = DUNGEON_FLOORS_ATLAS.obsidianTile;

      if (tile === 'carpet') {
        const leftIsCarpet = tx > 0 && this.world.getTile(tx - 1, ty) === 'carpet';
        const rightIsCarpet = tx < this.world.width - 1 && this.world.getTile(tx + 1, ty) === 'carpet';
        const sx = !leftIsCarpet ? cell[0] * cw + cw * 0.02 : !rightIsCarpet ? cell[0] * cw + cw * 0.62 : cell[0] * cw + cw * 0.32;
        const sy = cell[1] * ch + ch * ((ty * 37) % 40) * 0.01;
        ctx.drawImage(dfImg, sx, sy, cw * 0.36, ch * 0.45, dx, dy, TILE_SIZE, TILE_SIZE);
        return;
      }

      const patch = cw * 0.46;
      const hash = ((tx * 73 + ty * 139 + variant * 29) & 255) / 255;
      const hash2 = ((tx * 47 + ty * 97 + variant * 17) & 255) / 255;
      const sx = cell[0] * cw + cw * 0.04 + (cw * 0.92 - patch) * hash;
      const sy = cell[1] * ch + ch * 0.04 + (ch * 0.92 - patch) * hash2;
      ctx.drawImage(dfImg, sx, sy, patch, patch, dx, dy, TILE_SIZE, TILE_SIZE);

      if (tile === 'lava_crack') {
        const pulse = 0.14 + Math.sin(this.worldTime * 3.5 + tx + ty) * 0.12;
        ctx.fillStyle = `rgba(249, 115, 22, ${pulse})`;
        ctx.fillRect(dx, dy, TILE_SIZE, TILE_SIZE);
      }
      return;
    }

    // 4b. AUTHENTIC ANDOR'S TRAIL 0.7.0 OVERWORLD TERRAIN (ZERO diagonal lines, pure dirt, interlocking Flagstone!)
    if (
      hasAtOw &&
      atOw &&
      (tile === 'grass' ||
        tile === 'forest_floor' ||
        tile === 'dirt' ||
        tile === 'plaza_stone' ||
        tile === 'cobble' ||
        tile === 'water' ||
        tile === 'farmland' ||
        tile === 'grave_stone' ||
        tile === 'ruin_floor' ||
        tile === 'cavern_floor')
    ) {
      if (tile === 'ruin_floor' && hasAtCave && atCave) {
        const cw = atCave.naturalWidth / 4;
        const ch = atCave.naturalHeight / 2;
        ctx.drawImage(atCave, 2 * cw + 2, 1 * ch + 2, cw - 4, ch - 4, dx, dy, TILE_SIZE, TILE_SIZE);
        this.drawTileEdgeTransitions(ctx, tile, tx, ty, dx, dy);
        return;
      }

      const cw = atOw.naturalWidth / 4;
      const ch = atOw.naturalHeight / 2;
      let col = 0;
      let row = 0;
      let alignGrid = false;
      if (tile === 'grass') { col = 0; row = 0; }
      else if (tile === 'forest_floor') { col = 1; row = 0; }
      else if (tile === 'dirt') { col = 2; row = 0; }
      else if (tile === 'cavern_floor') { col = 3; row = 0; }
      else if (tile === 'plaza_stone' || tile === 'grave_stone') { col = 0; row = 1; alignGrid = true; }
      else if (tile === 'cobble') { col = 1; row = 1; alignGrid = true; }
      else if (tile === 'water') { col = 2; row = 1; }
      else if (tile === 'farmland') { col = 3; row = 1; alignGrid = true; }

      if (alignGrid) {
        // Keep straight horizontal stone masonry & farmland furrows aligned seamlessly!
        const subX = (tx & 1) * cw * 0.04;
        const subY = (ty & 1) * ch * 0.04;
        ctx.drawImage(atOw, col * cw + subX + 2, row * ch + subY + 2, cw * 0.88, ch * 0.88, dx, dy, TILE_SIZE, TILE_SIZE);
      } else if (tile === 'forest_floor') {
        // Sample calm interior mossy forest floor (skip heavy corner pine boughs) & harmonize hue with grass
        const pxIdx = ((tx & 1) * 0.5) * 0.36;
        const pyIdx = ((ty & 1) * 0.5) * 0.36;
        const patch = cw * 0.46;
        ctx.drawImage(
          atOw,
          0 * cw + cw * 0.22 + cw * pxIdx * 0.45,
          0 * ch + ch * 0.20 + ch * pyIdx * 0.45,
          patch,
          patch,
          dx,
          dy,
          TILE_SIZE,
          TILE_SIZE
        );
        // Subtle darker woodland moss shade so forest groves feel sheltered without camouflaging wolves!
        ctx.fillStyle = 'rgba(20, 38, 18, 0.22)';
        ctx.fillRect(dx, dy, TILE_SIZE, TILE_SIZE);
      } else {
        // Macro 2x2 seamless phase-aligned tiling (no jarring random per-tile patchwork!)
        const subW = cw * 0.44;
        const subH = ch * 0.44;
        const phaseX = (tx & 1) * (cw * 0.44);
        const phaseY = (ty & 1) * (ch * 0.44);
        const sx = col * cw + cw * 0.06 + phaseX * 0.86;
        const sy = row * ch + ch * 0.06 + phaseY * 0.86;
        ctx.drawImage(atOw, sx, sy, subW, subH, dx, dy, TILE_SIZE, TILE_SIZE);
      }

      this.drawTileEdgeTransitions(ctx, tile, tx, ty, dx, dy);
      return;
    }

    // 4c. Legacy lushTerrainImg fallback
    const ltImg = bank?.lushTerrainImg;
    if (
      ltImg &&
      ltImg.naturalWidth > 0 &&
      (tile === 'grass' ||
        tile === 'forest_floor' ||
        tile === 'dirt' ||
        tile === 'plaza_stone' ||
        tile === 'farmland' ||
        tile === 'grave_stone' ||
        (tile === 'cobble' && !this.world.isDungeon) ||
        (tile === 'ruin_floor' && !this.world.isDungeon) ||
        (tile === 'mountain_face' && (this.world.worldIndex ?? 0) === 0))
    ) {
      const cw = ltImg.naturalWidth / 4;
      const ch = ltImg.naturalHeight / 2;
      let col = 0;
      let row = 0;
      if (tile === 'grass') { col = 0; row = 0; }
      else if (tile === 'forest_floor') { col = 1; row = 0; }
      else if (tile === 'dirt') { col = 2; row = 0; }
      else if (tile === 'plaza_stone') { col = 3; row = 0; }
      else if (tile === 'farmland') { col = 0; row = 1; }
      else if (tile === 'ruin_floor') { col = 1; row = 1; }
      else if (tile === 'mountain_face') { col = 2; row = 1; }
      else if (tile === 'grave_stone' || tile === 'cobble') { col = 3; row = 1; }
      ctx.drawImage(ltImg, col * cw + 2, row * ch + 2, cw - 4, ch - 4, dx, dy, TILE_SIZE, TILE_SIZE);
      this.drawTileEdgeTransitions(ctx, tile, tx, ty, dx, dy);
      return;
    }

    // 5. LUSH HD OVERWORLD TERRAIN TEXTURES (pritmi_terrain_hd with fallback to terrainImg)
    const hdImg = bank?.terrainHdImg;
    if (hdImg && hdImg.naturalWidth > 0 && !isWallTile && tile !== 'lava_crack') {
      const cw = hdImg.naturalWidth / TERRAIN_HD_ATLAS.cols;
      const ch = hdImg.naturalHeight / TERRAIN_HD_ATLAS.rows;
      let cell: readonly [number, number] = TERRAIN_HD_ATLAS.grass;
      switch (tile) {
        case 'grass': cell = TERRAIN_HD_ATLAS.grass; break;
        case 'forest_floor': cell = TERRAIN_HD_ATLAS.forestFloor; break;
        case 'dirt': cell = variant === 0 ? TERRAIN_HD_ATLAS.marsh : TERRAIN_HD_ATLAS.dirt; break;
        case 'water': cell = TERRAIN_HD_ATLAS.water; break;
        case 'ruin_floor': cell = TERRAIN_HD_ATLAS.ruinFloor; break;
        case 'cavern_floor': cell = TERRAIN_HD_ATLAS.cavernFloor; break;
        case 'citadel_floor': cell = TERRAIN_HD_ATLAS.citadelFloor; break;
      }

      const patch = cw * 0.44;
      const hash = ((tx * 73 + ty * 139 + variant * 29) & 255) / 255;
      const hash2 = ((tx * 47 + ty * 97 + variant * 17) & 255) / 255;
      const margin = cw * 0.04;
      const sx = cell[0] * cw + margin + (cw - margin * 2 - patch) * hash;
      const sy = cell[1] * ch + margin + (ch - margin * 2 - patch) * hash2;
      ctx.drawImage(hdImg, sx, sy, patch, patch, dx, dy, TILE_SIZE, TILE_SIZE);

      // Gentle animated pixel ripples & shoreline foam on river / lake water
      if (tile === 'water') {
        const wave = Math.sin(this.worldTime * 2.5 + tx * 0.9 + ty * 0.6);
        if (wave > 0.3) {
          ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
          ctx.fillRect(dx + 4 + ((tx * 5) % 14), dy + 10 + Math.floor(wave * 6), 9, 2);
        }
        if (ty > 0 && this.world.getTile(tx, ty - 1) !== 'water') {
          ctx.fillStyle = 'rgba(14, 116, 144, 0.55)';
          ctx.fillRect(dx, dy, TILE_SIZE, 4);
        }
      }

      // Soft ambient edge occlusion when adjacent to a wall above
      if (ty > 0 && isSolidTile(this.world.getTile(tx, ty - 1)) && this.world.getTile(tx, ty - 1) !== 'water') {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(dx, dy, TILE_SIZE, 5);
      }
      return;
    }

    // 6. Legacy terrainDetails fallback
    const terrainImg = bank?.terrainImg;
    if (terrainImg && terrainImg.naturalWidth > 0 && !isWallTile && tile !== 'lava_crack') {
      const cw = terrainImg.naturalWidth / TERRAIN_ATLAS.cols;
      const ch = terrainImg.naturalHeight / TERRAIN_ATLAS.rows;
      let cell: readonly [number, number] = TERRAIN_ATLAS.grass;
      switch (tile) {
        case 'grass': cell = TERRAIN_ATLAS.grass; break;
        case 'forest_floor': cell = TERRAIN_ATLAS.forestFloor; break;
        case 'cobble': cell = TERRAIN_ATLAS.cobble; break;
        case 'dirt': cell = TERRAIN_ATLAS.dirt; break;
        case 'ruin_floor': cell = TERRAIN_ATLAS.ruinFloor; break;
        case 'cavern_floor': cell = TERRAIN_ATLAS.cavernFloor; break;
        case 'citadel_floor': cell = TERRAIN_ATLAS.citadelFloor; break;
        case 'water': cell = TERRAIN_ATLAS.water; break;
      }
      const patch = cw * 0.42;
      const hash = ((tx * 73 + ty * 139 + variant * 29) & 255) / 255;
      const hash2 = ((tx * 47 + ty * 97 + variant * 17) & 255) / 255;
      const margin = cw * 0.06;
      ctx.drawImage(
        terrainImg,
        cell[0] * cw + margin + (cw - margin * 2 - patch) * hash,
        cell[1] * ch + margin + (ch - margin * 2 - patch) * hash2,
        patch,
        patch,
        dx,
        dy,
        TILE_SIZE,
        TILE_SIZE
      );
      return;
    }

    // 7. Original tileset fallback
    const img = bank?.tilesetImg;
    if (img && img.naturalWidth > 0) {
      const cw = img.naturalWidth / TILESET_GRID.cols;
      const ch = img.naturalHeight / TILESET_GRID.rows;
      let cell: readonly [number, number] = TILESET_GRID.grassA;
      switch (tile) {
        case 'grass': cell = variant === 0 ? TILESET_GRID.grassFlowers : TILESET_GRID.grassA; break;
        case 'cobble': cell = variant % 2 === 0 ? TILESET_GRID.cobbleA : TILESET_GRID.cobbleB; break;
        case 'dirt': cell = TILESET_GRID.dirtCross; break;
        case 'forest_floor': cell = variant % 2 === 0 ? TILESET_GRID.forestFloorA : TILESET_GRID.forestFloorB; break;
        case 'ruin_floor': cell = variant % 2 === 0 ? TILESET_GRID.ruinFloorA : TILESET_GRID.ruinFloorB; break;
        case 'cavern_floor': cell = variant % 2 === 0 ? TILESET_GRID.cavernFloorA : TILESET_GRID.cavernFloorB; break;
        case 'citadel_floor': cell = variant % 2 === 0 ? TILESET_GRID.citadelFloorA : TILESET_GRID.citadelFloorB; break;
        case 'lava_crack': cell = variant % 2 === 0 ? TILESET_GRID.lavaCrackA : TILESET_GRID.lavaCrackB; break;
        case 'wall_ruin': cell = variant % 2 === 0 ? TILESET_GRID.ruinWallA : TILESET_GRID.ruinWallB; break;
        case 'wall_rock': cell = variant === 0 ? TILESET_GRID.crystalCluster : TILESET_GRID.cavernWall; break;
        case 'wall_obsidian': cell = variant === 0 ? TILESET_GRID.obsidianPillar : TILESET_GRID.obsidianWall; break;
        case 'water': cell = TILESET_GRID.well; break;
      }
      const insetX = cw * 0.05;
      const insetY = ch * 0.05;
      ctx.drawImage(
        img,
        cell[0] * cw + insetX,
        cell[1] * ch + insetY,
        cw - insetX * 2,
        ch - insetY * 2,
        dx,
        dy,
        TILE_SIZE,
        TILE_SIZE
      );
      return;
    }

    // Solid pixel fallback colors while sheets load
    const fallback: Record<TileKind, string> = {
      grass: '#26422b',
      cobble: '#384152',
      dirt: '#4b3b2c',
      forest_floor: '#1c2b21',
      ruin_floor: '#323740',
      cavern_floor: '#241e33',
      citadel_floor: '#201820',
      lava_crack: '#7c2d12',
      wall_tree: '#102016',
      wall_rock: '#1b1629',
      wall_ruin: '#1f242c',
      wall_obsidian: '#150d14',
      water: '#0e3c4a',
      bridge: '#5c3d28',
      lava: '#c2410c',
      carpet: '#7f1d1d',
      wood_floor: '#5c3d28',
      mountain_top: '#475569',
      mountain_face: '#334155',
      stairs_up: '#64748b',
      stairs_down: '#1e293b',
      castle_wall: '#4b5563',
      library_floor: '#422a1d',
      cellar_floor: '#272a30',
      farmland: '#a17c42',
      plaza_stone: '#8b99ab',
      grave_stone: '#6b7280',
    };
    ctx.fillStyle = fallback[tile] ?? '#1e293b';
    ctx.fillRect(dx, dy, TILE_SIZE, TILE_SIZE);
  }

  /**
   * Lightweight pixel-art autotile edge transitions (zero allocations per frame).
   * Adds organic grass overhangs, muddy/foamy riverbanks, flagstone curbs,
   * and directional ambient occlusion next to walls and cliffs.
   */
  private drawTileEdgeTransitions(
    ctx: CanvasRenderingContext2D,
    tile: TileKind,
    tx: number,
    ty: number,
    dx: number,
    dy: number
  ) {
    const world = this.world;
    const maxX = world.width - 1;
    const maxY = world.height - 1;
    const n: TileKind = ty > 0 ? world.getTile(tx, ty - 1) : tile;
    const s: TileKind = ty < maxY ? world.getTile(tx, ty + 1) : tile;
    const w: TileKind = tx > 0 ? world.getTile(tx - 1, ty) : tile;
    const e: TileKind = tx < maxX ? world.getTile(tx + 1, ty) : tile;

    // 1. Water shoreline banks, depth shadow & gentle animated ripples
    if (tile === 'water') {
      const wave = Math.sin(this.worldTime * 2.2 + tx * 0.85 + ty * 0.55);
      if (wave > 0.25) {
        const rx = dx + 4 + ((tx * 7 + ty * 3) & 15);
        const ry = dy + 8 + ((ty * 11 + tx * 5) & 11) + Math.floor(wave * 3);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
        ctx.fillRect(rx, ry, 8, 2);
      }
      const foam = 0.28 + Math.sin(this.worldTime * 2.8 + tx * 1.1 + ty * 0.7) * 0.12;
      const foamCol = `rgba(224, 242, 254, ${foam.toFixed(2)})`;
      if (n !== 'water') {
        ctx.fillStyle = '#4b3b2b';
        ctx.fillRect(dx, dy, TILE_SIZE, 3);
        ctx.fillStyle = 'rgba(14, 52, 66, 0.52)';
        ctx.fillRect(dx, dy + 3, TILE_SIZE, 4);
        ctx.fillStyle = foamCol;
        ctx.fillRect(dx + 2, dy + 3, 10, 1);
        ctx.fillRect(dx + 18, dy + 4, 11, 1);
      }
      if (s !== 'water') {
        ctx.fillStyle = '#5a4734';
        ctx.fillRect(dx, dy + TILE_SIZE - 3, TILE_SIZE, 3);
        ctx.fillStyle = foamCol;
        ctx.fillRect(dx + 4, dy + TILE_SIZE - 4, 10, 1);
        ctx.fillRect(dx + 19, dy + TILE_SIZE - 4, 8, 1);
      }
      if (w !== 'water') {
        ctx.fillStyle = '#4b3b2b';
        ctx.fillRect(dx, dy, 3, TILE_SIZE);
        ctx.fillStyle = 'rgba(14, 52, 66, 0.42)';
        ctx.fillRect(dx + 3, dy, 3, TILE_SIZE);
        ctx.fillStyle = foamCol;
        ctx.fillRect(dx + 3, dy + 5, 1, 10);
      }
      if (e !== 'water') {
        ctx.fillStyle = '#5a4734';
        ctx.fillRect(dx + TILE_SIZE - 3, dy, 3, TILE_SIZE);
        ctx.fillStyle = foamCol;
        ctx.fillRect(dx + TILE_SIZE - 4, dy + 10, 1, 11);
      }
      return;
    }

    const isDungeon = world.isDungeon;
    const solidN = isSolidTile(n) && n !== 'water';
    const solidW = isSolidTile(w) && w !== 'water';
    const solidS = isSolidTile(s) && s !== 'water';
    const solidE = isSolidTile(e) && e !== 'water';

    // 2. Soft directional ambient occlusion cast by cliffs, cave walls & masonry
    if (solidN) {
      ctx.fillStyle = isDungeon ? 'rgba(0,0,0,0.44)' : 'rgba(0,0,0,0.30)';
      ctx.fillRect(dx, dy, TILE_SIZE, 5);
      ctx.fillStyle = isDungeon ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.14)';
      ctx.fillRect(dx, dy + 5, TILE_SIZE, 3);
    }
    if (solidW) {
      ctx.fillStyle = isDungeon ? 'rgba(0,0,0,0.32)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(dx, dy, 4, TILE_SIZE);
    }
    if (isDungeon) {
      if (solidS) {
        ctx.fillStyle = 'rgba(0,0,0,0.26)';
        ctx.fillRect(dx, dy + TILE_SIZE - 4, TILE_SIZE, 4);
      }
      if (solidE) {
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.fillRect(dx + TILE_SIZE - 4, dy, 4, TILE_SIZE);
      }
    }

    // 3. Organic scalloped grass / moss overhang encroaching onto roads, soil & flagstones
    const receivesTurf =
      tile === 'dirt' ||
      tile === 'cobble' ||
      tile === 'plaza_stone' ||
      tile === 'farmland' ||
      tile === 'ruin_floor' ||
      tile === 'cavern_floor';

    if (receivesTurf && !isDungeon) {
      const hash = ((tx * 374761393 + ty * 668265263) >>> 0);
      const drawTuftEdge = (neighbor: TileKind, side: 0 | 1 | 2 | 3) => {
        if (neighbor !== 'grass' && neighbor !== 'forest_floor') return;
        const dark = neighbor === 'forest_floor' ? '#23371b' : '#2d471d';
        const mid = neighbor === 'forest_floor' ? '#2e4621' : '#3f5f24';
        const hi = neighbor === 'forest_floor' ? '#3a5729' : '#507430';

        for (let i = 0; i < 4; i++) {
          const seg = i * 8;
          const depth = 2 + (((hash >> (i * 3 + side * 2)) & 3) === 0 ? 3 : ((hash >> (i * 2 + side)) & 1) ? 2 : 1);
          const col = (hash + i + side) % 3 === 0 ? hi : (hash + i) % 2 === 0 ? mid : dark;

          if (side === 0) {
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.fillRect(dx + seg, dy + depth, 8, 1);
            ctx.fillStyle = col;
            ctx.fillRect(dx + seg, dy, 8, depth);
          } else if (side === 1) {
            ctx.fillStyle = col;
            ctx.fillRect(dx + seg, dy + TILE_SIZE - depth, 8, depth);
          } else if (side === 2) {
            ctx.fillStyle = col;
            ctx.fillRect(dx, dy + seg, depth, 8);
          } else {
            ctx.fillStyle = col;
            ctx.fillRect(dx + TILE_SIZE - depth, dy + seg, depth, 8);
          }
        }
      };

      drawTuftEdge(n, 0);
      drawTuftEdge(s, 1);
      drawTuftEdge(w, 2);
      drawTuftEdge(e, 3);
    }

    // 3b. Soft woodland shade feathering between forest_floor groves & open sunlit grass meadows
    if (tile === 'grass' && !isDungeon) {
      const hash = ((tx * 374761393 + ty * 668265263) >>> 0);
      const drawMossBleed = (neighbor: TileKind, side: 0 | 1 | 2 | 3) => {
        if (neighbor !== 'forest_floor') return;
        for (let i = 0; i < 4; i++) {
          const seg = i * 8;
          const depth = 2 + (((hash >> (i * 2 + side)) & 1) ? 3 : 1);
          ctx.fillStyle = (i + side) % 2 === 0 ? 'rgba(26, 48, 21, 0.28)' : 'rgba(20, 38, 18, 0.18)';
          if (side === 0) ctx.fillRect(dx + seg, dy, 8, depth);
          else if (side === 1) ctx.fillRect(dx + seg, dy + TILE_SIZE - depth, 8, depth);
          else if (side === 2) ctx.fillRect(dx, dy + seg, depth, 8);
          else ctx.fillRect(dx + TILE_SIZE - depth, dy + seg, depth, 8);
        }
      };
      drawMossBleed(n, 0);
      drawMossBleed(s, 1);
      drawMossBleed(w, 2);
      drawMossBleed(e, 3);
    }

    // 4. Crisp medieval curb / mortar edge where dirt or turf meets paved stone
    const isSoftGround = tile === 'dirt' || tile === 'grass' || tile === 'forest_floor';
    if (isSoftGround && !isDungeon) {
      const isPaving = (t: TileKind) => t === 'plaza_stone' || t === 'cobble' || t === 'grave_stone';
      ctx.fillStyle = 'rgba(20, 24, 30, 0.44)';
      if (isPaving(n)) ctx.fillRect(dx, dy, TILE_SIZE, 2);
      if (isPaving(s)) ctx.fillRect(dx, dy + TILE_SIZE - 2, TILE_SIZE, 2);
      if (isPaving(w)) ctx.fillRect(dx, dy, 2, TILE_SIZE);
      if (isPaving(e)) ctx.fillRect(dx + TILE_SIZE - 2, dy, 2, TILE_SIZE);

      // Subtle dry-earth shadow framing plowed farmland beds
      if (tile === 'grass' || tile === 'dirt') {
        ctx.fillStyle = 'rgba(58, 39, 20, 0.32)';
        if (n === 'farmland') ctx.fillRect(dx, dy, TILE_SIZE, 2);
        if (s === 'farmland') ctx.fillRect(dx, dy + TILE_SIZE - 2, TILE_SIZE, 2);
        if (w === 'farmland') ctx.fillRect(dx, dy, 2, TILE_SIZE);
        if (e === 'farmland') ctx.fillRect(dx + TILE_SIZE - 2, dy, 2, TILE_SIZE);
      }
    }
  }

  private drawItemIconOnCanvas(
    ctx: CanvasRenderingContext2D,
    bank: LoadedSpriteBank | null,
    iconIndex: number,
    x: number,
    y: number,
    size: number
  ) {
    const sheet = resolveItemIconSheet(iconIndex);
    const img = bank ? bank[sheet.bankKey] : null;
    if (img && img.naturalWidth > 0) {
      const cw = img.naturalWidth / sheet.grid;
      const ch = img.naturalHeight / sheet.grid;
      const pad = sheet.grid === 6 ? cw * 0.11 : cw * 0.05;
      ctx.drawImage(
        img,
        sheet.col * cw + pad,
        sheet.row * ch + pad,
        cw - pad * 2,
        ch - pad * 2,
        x,
        y,
        size,
        size
      );
    } else {
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(x, y, size, size);
    }
  }

  private drawPixelLabel(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string) {
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 10;
    ctx.fillStyle = 'rgba(9, 12, 18, 0.78)';
    ctx.fillRect(Math.floor(x - w / 2), Math.floor(y - 11), Math.ceil(w), 15);
    ctx.fillStyle = color;
    ctx.fillText(text, Math.floor(x), Math.floor(y));
  }

  renderMinimap(ctx: CanvasRenderingContext2D, size: number) {
    this.renderLocalMinimap(ctx, size);
  }

  /**
   * Zoomed tactical radar centered on player (±72 tiles in 2000x2000 overworld,
   * or full floorplan inside a 64x48 instanced dungeon).
   */
  renderLocalMinimap(ctx: CanvasRenderingContext2D, size: number) {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#090c12';
    ctx.fillRect(0, 0, size, size);

    const biomeColors: Record<BiomeId, string> = {
      sanctuary: '#365314',
      forest: '#143322',
      ruins: '#334155',
      caverns: '#3b1d54',
      citadel: '#451219',
    };

    const ptx = Math.floor(this.player.x / TILE_SIZE);
    const pty = Math.floor(this.player.y / TILE_SIZE);

    if (this.activeDungeon) {
      const scaleX = size / this.world.width;
      const scaleY = size / this.world.height;
      for (let y = 0; y < this.world.height; y++) {
        for (let x = 0; x < this.world.width; x++) {
          const t = this.world.getTile(x, y);
          ctx.fillStyle =
            t === 'water'
              ? '#0e5a6e'
              : t === 'lava'
                ? '#dc2626'
                : isSolidTile(t)
                  ? '#090c12'
                  : biomeColors[this.activeDungeon.biome];
          ctx.fillRect(x * scaleX, y * scaleY, Math.ceil(scaleX), Math.ceil(scaleY));
        }
      }
      // Exit & Floor Stair portals
      for (const p of this.world.portals) {
        ctx.fillStyle = p.kind === 'floor_next' ? '#f59e0b' : '#38bdf8';
        ctx.fillRect((p.x / TILE_SIZE) * scaleX - 2.5, (p.y / TILE_SIZE) * scaleY - 2.5, 5, 5);
      }
      // Chests
      for (const c of this.world.chests) {
        if (c.opened) continue;
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect((c.x / TILE_SIZE) * scaleX - 2, (c.y / TILE_SIZE) * scaleY - 2, 4, 4);
      }
      // Enemies & Boss
      for (const en of this.world.enemies) {
        if (en.state === 'dead') continue;
        ctx.fillStyle = en.isBoss ? '#ef4444' : '#f97316';
        const r = en.isBoss ? 5 : 2.5;
        ctx.fillRect((en.x / TILE_SIZE) * scaleX - r / 2, (en.y / TILE_SIZE) * scaleY - r / 2, r, r);
      }
      // Player
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ptx * scaleX - 2.5, pty * scaleY - 2.5, 5, 5);
      return;
    }

    // Overworld zoomed local radar around player (cached terrain canvas by tile position -> 50x faster!)
    const radius = 72;
    const step = 3;
    const viewTiles = radius * 2;
    const pxPerTile = size / viewTiles;

    const terrainKey = `${ptx},${pty},${this.world.worldIndex},${size}`;
    if (
      !this.localMinimapTerrainCanvas ||
      this.localMinimapTerrainCanvas.width !== size ||
      this.localMinimapKey !== terrainKey
    ) {
      if (!this.localMinimapTerrainCanvas) {
        this.localMinimapTerrainCanvas = document.createElement('canvas');
      }
      if (this.localMinimapTerrainCanvas.width !== size || this.localMinimapTerrainCanvas.height !== size) {
        this.localMinimapTerrainCanvas.width = size;
        this.localMinimapTerrainCanvas.height = size;
      }
      const tCtx = this.localMinimapTerrainCanvas.getContext('2d');
      if (tCtx) {
        tCtx.fillStyle = '#090c12';
        tCtx.fillRect(0, 0, size, size);
        const cellSz = Math.ceil(step * pxPerTile);
        for (let dy = -radius; dy < radius; dy += step) {
          for (let dx = -radius; dx < radius; dx += step) {
            const tx = ptx + dx;
            const ty = pty + dy;
            if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) continue;
            const t = sampleTileAt(tx, ty);
            const b = sampleBiomeAt(tx, ty);
            tCtx.fillStyle =
              t === 'water'
                ? '#0e5a6e'
                : t === 'lava'
                  ? '#dc2626'
                  : t === 'bridge'
                    ? '#92623a'
                    : isSolidTile(t)
                      ? '#090c12'
                      : t === 'dirt' || t === 'cobble'
                        ? '#786650'
                        : biomeColors[b];
            tCtx.fillRect((dx + radius) * pxPerTile, (dy + radius) * pxPerTile, cellSz, cellSz);
          }
        }
      }
      this.localMinimapKey = terrainKey;
    }
    if (this.localMinimapTerrainCanvas) {
      ctx.drawImage(this.localMinimapTerrainCanvas, 0, 0);
    }

    // Nearby Settlements (all 4 towns)
    for (const s of SETTLEMENTS) {
      const sdx = s.tx - ptx;
      const sdy = s.ty - pty;
      if (Math.abs(sdx) < radius && Math.abs(sdy) < radius) {
        ctx.fillStyle = s.color;
        ctx.fillRect((sdx + radius) * pxPerTile - 3.5, (sdy + radius) * pxPerTile - 3.5, 7, 7);
        ctx.strokeStyle = '#090c12';
        ctx.lineWidth = 1;
        ctx.strokeRect((sdx + radius) * pxPerTile - 3.5, (sdy + radius) * pxPerTile - 3.5, 7, 7);
      }
    }

    // Nearby Overworld War Camps & Haunted Villages
    for (const enc of OVERWORLD_ENCOUNTERS) {
      const edx = enc.tx - ptx;
      const edy = enc.ty - pty;
      if (Math.abs(edx) < radius && Math.abs(edy) < radius) {
        const ex = (edx + radius) * pxPerTile;
        const ey = (edy + radius) * pxPerTile;
        ctx.fillStyle = enc.kind === 'war_camp' ? '#f97316' : '#c084fc';
        ctx.beginPath();
        if (enc.kind === 'war_camp') {
          ctx.moveTo(ex, ey - 3.5);
          ctx.lineTo(ex + 3.5, ey + 3);
          ctx.lineTo(ex - 3.5, ey + 3);
        } else {
          ctx.moveTo(ex, ey - 3.5);
          ctx.lineTo(ex + 3.5, ey);
          ctx.lineTo(ex, ey + 3.5);
          ctx.lineTo(ex - 3.5, ey);
        }
        ctx.closePath();
        ctx.fill();
      }
    }

    // Nearby Dungeon Portals
    for (const d of DUNGEONS) {
      if (d.kind === 'interior') continue;
      const ddx = d.tx - ptx;
      const ddy = d.ty - pty;
      if (Math.abs(ddx) < radius && Math.abs(ddy) < radius) {
        ctx.fillStyle = this.player.clearedDungeonIds?.includes(d.id) ? '#34d399' : d.themeColor;
        ctx.fillRect((ddx + radius) * pxPerTile - 3, (ddy + radius) * pxPerTile - 3, 6, 6);
      }
    }

    // Unopened chests in active chunks
    for (const c of this.world.chests) {
      if (c.opened) continue;
      const cdx = c.x / TILE_SIZE - ptx;
      const cdy = c.y / TILE_SIZE - pty;
      if (Math.abs(cdx) < radius && Math.abs(cdy) < radius) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect((cdx + radius) * pxPerTile - 1.5, (cdy + radius) * pxPerTile - 1.5, 3, 3);
      }
    }

    // Co-op allies & PvP rivals + their kingdoms on minimap
    for (const peer of btCoop.peers) {
      const pdx = peer.x / TILE_SIZE - ptx;
      const pdy = peer.y / TILE_SIZE - pty;
      if (Math.abs(pdx) < radius && Math.abs(pdy) < radius) {
        ctx.fillStyle = !peer.isSimulated && btCoop.isAtWarWithPeer(peer.peerId) ? '#f43f5e' : '#38bdf8';
        ctx.fillRect((pdx + radius) * pxPerTile - 2, (pdy + radius) * pxPerTile - 2, 4, 4);
      }
    }
    for (const [peerId, kLoc] of this.remoteKingdomCoords.entries()) {
      const kdx = kLoc.tx - ptx;
      const kdy = kLoc.ty - pty;
      if (Math.abs(kdx) < radius && Math.abs(kdy) < radius) {
        ctx.fillStyle = btCoop.isAtWarWithPeer(peerId) ? '#fb7185' : '#22d3ee';
        ctx.fillRect((kdx + radius) * pxPerTile - 2.5, (kdy + radius) * pxPerTile - 2.5, 5, 5);
      }
    }

    // Player always centered
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(size / 2 - 2.5, size / 2 - 2.5, 5, 5);
  }

  /**
   * High-resolution Cartographer's Kingdom Atlas:
   * - 'kingdom': Focused 1040×1040 Kingdom Lumerie core ([480..1520, 460..1500]) with town labels,
   *   Hub-and-Spoke highways, concentric Threat Rings (Kruh I–IV), all multi-floor dungeons, war camps & haunted villages.
   * - 'world': Full 2000×2000 world including outer Kruh V wilderness.
   */
  renderFullWorldMap(ctx: CanvasRenderingContext2D, size: number, viewMode: 'kingdom' | 'world' = 'kingdom') {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#080b12';
    ctx.fillRect(0, 0, size, size);

    const minTx = viewMode === 'kingdom' ? 480 : 0;
    const minTy = viewMode === 'kingdom' ? 460 : 0;
    const span = viewMode === 'kingdom' ? 1040 : WORLD_W;
    const toX = (tx: number) => ((tx - minTx) / span) * size;
    const toY = (ty: number) => ((ty - minTy) / span) * size;
    const scale = size / span;

    const biomeBase: Record<BiomeId, string> = {
      sanctuary: '#3b5720',
      forest: '#183724',
      ruins: '#2d394b',
      caverns: '#331d4c',
      citadel: '#44151c',
    };
    const biomeRidge: Record<BiomeId, string> = {
      sanctuary: '#2a4116',
      forest: '#102619',
      ruins: '#1e2736',
      caverns: '#231236',
      citadel: '#2c0b10',
    };

    const grid = 120; // Crisp cartographic sampling
    const step = span / grid;
    const cellPx = size / grid;

    for (let gy = 0; gy < grid; gy++) {
      for (let gx = 0; gx < grid; gx++) {
        const tx = Math.floor(minTx + gx * step + step * 0.5);
        const ty = Math.floor(minTy + gy * step + step * 0.5);
        if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) continue;
        const b = sampleBiomeAt(tx, ty);
        const t = sampleTileAt(tx, ty);
        let fill = biomeBase[b];
        if (t === 'water') fill = '#0f5c73';
        else if (t === 'lava') fill = '#dc2626';
        else if (t === 'bridge') fill = '#a16b3e';
        else if (t === 'dirt' || t === 'cobble') fill = '#76644d';
        else if (t === 'mountain_top' || t === 'mountain_face' || t === 'wall_rock' || t === 'wall_obsidian') {
          fill = biomeRidge[b];
        } else if (t === 'wall_tree') {
          fill = '#11291b';
        }
        ctx.fillStyle = fill;
        ctx.fillRect(gx * cellPx, gy * cellPx, Math.ceil(cellPx), Math.ceil(cellPx));
      }
    }

    // Subtle cartographer grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.lineWidth = 1;
    const gridDivs = 6;
    for (let i = 1; i < gridDivs; i++) {
      const p = (size / gridDivs) * i;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    // Concentric Distance-Based Threat Rings around Javorov (Kruh I..V)
    const sancX = toX(SANCTUARY_TX);
    const sancY = toY(SANCTUARY_TY);
    ctx.save();
    for (const r of OVERWORLD_THREAT_RINGS) {
      const radPx = r.radius * scale;
      if (radPx > size * 1.15) continue;
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = `${r.color}55`;
      ctx.lineWidth = 1.25;
      ctx.arc(sancX, sancY, radPx, 0, Math.PI * 2);
      ctx.stroke();

      // Ring label along the southern arc
      const ly = sancY + radPx - 3;
      if (ly > 14 && ly < size - 10) {
        ctx.setLineDash([]);
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(8, 11, 18, 0.8)';
        ctx.fillText(`${r.ringLabel} (${r.minLevel}–${r.maxLevel})`, sancX + 1, ly + 1);
        ctx.fillStyle = r.color;
        ctx.fillText(`${r.ringLabel} (${r.minLevel}–${r.maxLevel})`, sancX, ly);
      }
    }
    ctx.restore();

    // Hub-and-Spoke Kingdom Roads (ordered royal highways + regional footpaths)
    const roads = getKingdomRoads();
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < roads.length; i++) {
      const seg = roads[i];
      const isRoyal = i < 4; // First 4 segments are primary highways from Javorov to regional towns
      ctx.strokeStyle = isRoyal ? 'rgba(226, 195, 142, 0.78)' : 'rgba(180, 152, 110, 0.36)';
      ctx.lineWidth = isRoyal ? 2.1 : 1.1;
      ctx.beginPath();
      ctx.moveTo(toX(seg.x1), toY(seg.y1));
      ctx.lineTo(toX(seg.x2), toY(seg.y2));
      ctx.stroke();
    }
    ctx.restore();

    // Regional Province Watermark Labels
    if (viewMode === 'kingdom') {
      const provinces: { tx: number; ty: number; label: string; color: string }[] = [
        { tx: 750, ty: 1090, label: 'HVOZD ŠEPOTU', color: 'rgba(134, 239, 172, 0.45)' },
        { tx: 1270, ty: 1185, label: 'STARÁ PANSTVÍ', color: 'rgba(148, 163, 184, 0.5)' },
        { tx: 775, ty: 720, label: 'KŘIŠŤÁLOVÉ HORY', color: 'rgba(216, 180, 254, 0.5)' },
        { tx: 1275, ty: 750, label: 'ZEMĚ PŘÍTMÍ', color: 'rgba(252, 165, 165, 0.52)' },
        { tx: 1005, ty: 1320, label: 'JIŽNÍ MOKŘADY', color: 'rgba(110, 231, 183, 0.44)' },
      ];
      ctx.save();
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      for (const p of provinces) {
        const px = toX(p.tx);
        const py = toY(p.ty);
        ctx.fillStyle = 'rgba(8, 11, 18, 0.72)';
        ctx.fillText(p.label, px + 1, py + 1);
        ctx.fillStyle = p.color;
        ctx.fillText(p.label, px, py);
      }
      ctx.restore();
    }

    // Overworld War Camps (amber/red triangles) & Haunted Villages (violet diamonds)
    for (const enc of OVERWORLD_ENCOUNTERS) {
      const ex = toX(enc.tx);
      const ey = toY(enc.ty);
      if (ex < -8 || ey < -8 || ex > size + 8 || ey > size + 8) continue;
      ctx.save();
      ctx.fillStyle = enc.kind === 'war_camp' ? '#f97316' : '#c084fc';
      ctx.strokeStyle = '#090c12';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      if (enc.kind === 'war_camp') {
        ctx.moveTo(ex, ey - 4.8);
        ctx.lineTo(ex + 4.5, ey + 3.8);
        ctx.lineTo(ex - 4.5, ey + 3.8);
      } else {
        ctx.moveTo(ex, ey - 4.8);
        ctx.lineTo(ex + 4.8, ey);
        ctx.lineTo(ex, ey + 4.8);
        ctx.lineTo(ex - 4.8, ey);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // All Dungeons (excluding town interiors so towns stay crisp)
    for (const d of DUNGEONS) {
      if (d.kind === 'interior') continue;
      const dx = toX(d.tx);
      const dy = toY(d.ty);
      if (dx < -8 || dy < -8 || dx > size + 8 || dy > size + 8) continue;
      const cleared = this.player.clearedDungeonIds?.includes(d.id);
      const isMulti = (d.floors ?? 1) > 1;
      const s = d.isMainBoss ? 9 : isMulti ? 7.5 : 5.5;
      ctx.fillStyle = cleared ? '#34d399' : d.themeColor;
      ctx.fillRect(dx - s / 2, dy - s / 2, s, s);
      ctx.strokeStyle = d.isMainBoss ? '#fef08a' : isMulti ? '#e2e8f0' : '#090c12';
      ctx.lineWidth = d.isMainBoss ? 1.8 : 1.1;
      ctx.strokeRect(dx - s / 2, dy - s / 2, s, s);
    }

    // All 5 Settlements with crisp emblems & town labels in Kingdom Atlas view
    for (const s of SETTLEMENTS) {
      const sx = toX(s.tx);
      const sy = toY(s.ty);
      if (sx < -10 || sy < -10 || sx > size + 10 || sy > size + 10) continue;
      const isHome = this.player.homeSettlementId === s.id;
      const isCapital = s.id === 'vesperhrad';
      const half = isCapital ? 6.5 : 5;
      ctx.fillStyle = s.color;
      ctx.fillRect(sx - half, sy - half, half * 2, half * 2);
      ctx.strokeStyle = isHome ? '#ffffff' : isCapital ? '#fef08a' : '#090c12';
      ctx.lineWidth = isHome || isCapital ? 2 : 1.2;
      ctx.strokeRect(sx - half, sy - half, half * 2, half * 2);

      if (viewMode === 'kingdom') {
        ctx.font = isCapital ? 'bold 10px sans-serif' : 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(8, 11, 18, 0.9)';
        ctx.fillText(s.name, sx + 1, sy - half - 3);
        ctx.fillStyle = isCapital ? '#fef08a' : '#f5f5f4';
        ctx.fillText(s.name, sx, sy - half - 4);
      }
    }

    // Player position (use overworld return pos if currently inside a dungeon)
    const pos = this.getSaveablePosition();
    const px = toX(pos.x / TILE_SIZE);
    const py = toY(pos.y / TILE_SIZE);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px - 3.5, py - 3.5, 7, 7);
    ctx.strokeStyle = '#090c12';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(px - 3.5, py - 3.5, 7, 7);

    // Subtle compass rose in top-right corner
    ctx.save();
    const cx = size - 18;
    const cy = 18;
    ctx.fillStyle = 'rgba(8, 11, 18, 0.72)';
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('S', cx, cy + 3);
    ctx.restore();
  }

  /**
   * Lazily generates a crisp 400×400 ImageData terrain cache of the full 2000×2000 overworld
   * (~15ms one-time cost) so fullscreen zoom & drag panning runs at locked 60 FPS.
   */
  private getAtlasTerrainCache(): HTMLCanvasElement {
    if (this.atlasTerrainCache) return this.atlasTerrainCache;
    const res = 400;
    const off = document.createElement('canvas');
    off.width = res;
    off.height = res;
    const octx = off.getContext('2d');
    if (!octx) {
      this.atlasTerrainCache = off;
      return off;
    }

    const img = octx.createImageData(res, res);
    const data = img.data;
    const biomeBaseRgb: Record<BiomeId, [number, number, number]> = {
      sanctuary: [59, 87, 32],
      forest: [24, 55, 36],
      ruins: [45, 57, 75],
      caverns: [51, 29, 76],
      citadel: [68, 21, 28],
    };
    const biomeRidgeRgb: Record<BiomeId, [number, number, number]> = {
      sanctuary: [42, 65, 22],
      forest: [16, 38, 25],
      ruins: [30, 39, 54],
      caverns: [35, 18, 54],
      citadel: [44, 11, 16],
    };

    const step = WORLD_W / res;
    for (let gy = 0; gy < res; gy++) {
      const ty = Math.floor(gy * step + step * 0.5);
      for (let gx = 0; gx < res; gx++) {
        const tx = Math.floor(gx * step + step * 0.5);
        const b = sampleBiomeAt(tx, ty);
        const t = sampleTileAt(tx, ty);
        let rgb = biomeBaseRgb[b];
        if (t === 'water') rgb = [15, 92, 115];
        else if (t === 'lava') rgb = [220, 38, 38];
        else if (t === 'bridge') rgb = [161, 107, 62];
        else if (t === 'dirt' || t === 'cobble') rgb = [118, 100, 77];
        else if (t === 'mountain_top' || t === 'mountain_face' || t === 'wall_rock' || t === 'wall_obsidian') {
          rgb = biomeRidgeRgb[b];
        } else if (t === 'wall_tree') {
          rgb = [17, 41, 27];
        }
        const idx = (gy * res + gx) * 4;
        data[idx] = rgb[0];
        data[idx + 1] = rgb[1];
        data[idx + 2] = rgb[2];
        data[idx + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    this.atlasTerrainCache = off;
    return off;
  }

  /**
   * Renders a razor-sharp 1:1 (or 1:2 on ultra-wide) tile-by-tile aerial biome terrain buffer
   * for the currently visible viewport when zoomed to 9x and above — looking like a real
   * zoomed-out bird's-eye camera over the living RPG world!
   */
  private renderDetailedAerialTerrain(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    centerTx: number,
    centerTy: number,
    pxPerTile: number
  ) {
    const halfTilesX = width * 0.5 / pxPerTile;
    const halfTilesY = height * 0.5 / pxPerTile;
    const minTx = Math.max(0, Math.floor(centerTx - halfTilesX) - 1);
    const maxTx = Math.min(WORLD_W - 1, Math.ceil(centerTx + halfTilesX) + 1);
    const minTy = Math.max(0, Math.floor(centerTy - halfTilesY) - 1);
    const maxTy = Math.min(WORLD_H - 1, Math.ceil(centerTy + halfTilesY) + 1);

    const spanX = maxTx - minTx + 1;
    const spanY = maxTy - minTy + 1;
    if (spanX <= 0 || spanY <= 0) return;

    // Stay under ~95k samples per frame for locked 60fps pan & zoom
    const step = spanX * spanY > 95000 ? 2 : 1;
    const bw = Math.ceil(spanX / step);
    const bh = Math.ceil(spanY / step);

    if (!this.atlasDetailCanvas) {
      this.atlasDetailCanvas = document.createElement('canvas');
    }
    const off = this.atlasDetailCanvas;
    if (off.width !== bw || off.height !== bh) {
      off.width = bw;
      off.height = bh;
    }
    const octx = off.getContext('2d');
    if (!octx) return;

    const img = octx.createImageData(bw, bh);
    const data = img.data;

    for (let py = 0; py < bh; py++) {
      const ty = Math.min(WORLD_H - 1, minTy + py * step);
      for (let px = 0; px < bw; px++) {
        const tx = Math.min(WORLD_W - 1, minTx + px * step);
        const t = sampleTileAt(tx, ty);
        const b = sampleBiomeAt(tx, ty);

        // Fast deterministic organic texture noise per tile (-7..+8)
        let h = (tx * 374761393 + ty * 668265263) | 0;
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        const grain = ((h >>> 16) & 15) - 7;
        const micro = (h >>> 24) & 255;

        let r = 46;
        let g = 86;
        let bl = 38;

        switch (t) {
          case 'grass':
            if (b === 'sanctuary') {
              r = 74 + grain;
              g = 114 + grain;
              bl = 44 + (grain >> 1);
            } else {
              r = 48 + grain;
              g = 90 + grain;
              bl = 42 + (grain >> 1);
            }
            // Subtle wildflower & grass tuft highlights
            if (micro > 246) {
              r += 34;
              g += 30;
              bl += 10;
            }
            break;
          case 'forest_floor':
            r = 28 + grain;
            g = 64 + grain;
            bl = 38 + (grain >> 1);
            // Scattered distant woodland canopy cues so wilderness looks richly forested
            if (micro < 18) {
              r -= 10;
              g += 14;
              bl -= 4;
            }
            break;
          case 'farmland': {
            const furrow = ty % 2 === 0 ? 12 : -10;
            r = 118 + furrow + (grain >> 1);
            g = 92 + furrow + (grain >> 1);
            bl = 46 + (grain >> 2);
            break;
          }
          case 'plaza_stone': {
            const checker = ((tx + ty) & 1) === 0 ? 6 : -4;
            r = 128 + checker + (grain >> 1);
            g = 122 + checker + (grain >> 1);
            bl = 108 + checker + (grain >> 1);
            break;
          }
          case 'cobble': {
            const paver = ((tx ^ ty) & 1) === 0 ? 8 : -6;
            r = 104 + paver + (grain >> 1);
            g = 106 + paver + (grain >> 1);
            bl = 112 + paver + (grain >> 1);
            break;
          }
          case 'dirt':
            r = 132 + grain;
            g = 105 + grain;
            bl = 74 + (grain >> 1);
            break;
          case 'bridge': {
            const plank = ((tx + ty) & 1) === 0 ? 10 : -8;
            r = 148 + plank;
            g = 102 + plank;
            bl = 58 + (plank >> 1);
            break;
          }
          case 'water': {
            // Bright shallow shoreline edge where water meets land
            const nearShore =
              sampleTileAt(tx + 1, ty) !== 'water' ||
              sampleTileAt(tx - 1, ty) !== 'water' ||
              sampleTileAt(tx, ty + 1) !== 'water' ||
              sampleTileAt(tx, ty - 1) !== 'water';
            if (nearShore) {
              r = 40 + (grain >> 1);
              g = 132 + (grain >> 1);
              bl = 152 + (grain >> 1);
            } else {
              r = 18 + (grain >> 1);
              g = 86 + (grain >> 1);
              bl = 116 + grain;
            }
            break;
          }
          case 'lava':
            r = 235 + (grain >> 1);
            g = 78 + (grain * 2);
            bl = 24;
            break;
          case 'lava_crack':
            r = 150 + grain * 2;
            g = 46 + grain;
            bl = 28;
            break;
          case 'ruin_floor':
            r = 62 + grain;
            g = 72 + grain;
            bl = 88 + grain;
            if (micro > 244) {
              r += 18;
              g += 20;
              bl += 24;
            }
            break;
          case 'cavern_floor':
            r = 66 + grain;
            g = 44 + grain;
            bl = 96 + grain;
            if (micro > 246) {
              r += 40;
              g += 55;
              bl += 75;
            }
            break;
          case 'citadel_floor':
            r = 64 + grain;
            g = 32 + grain;
            bl = 38 + grain;
            if (micro > 248) {
              r += 75;
              g += 20;
              bl += 8;
            }
            break;
          case 'wall_tree': {
            const topSun = sampleTileAt(tx, Math.max(0, ty - 1)) !== 'wall_tree';
            r = (topSun ? 28 : 16) + (grain >> 1);
            g = (topSun ? 74 : 46) + grain;
            bl = (topSun ? 36 : 26) + (grain >> 1);
            break;
          }
          case 'mountain_top':
            r = 114 + grain;
            g = 118 + grain;
            bl = 126 + grain;
            break;
          case 'mountain_face':
          case 'wall_rock':
            r = 70 + grain;
            g = 74 + grain;
            bl = 82 + grain;
            break;
          case 'wall_ruin':
            r = 86 + grain;
            g = 92 + grain;
            bl = 104 + grain;
            break;
          case 'wall_obsidian':
            r = 34 + (grain >> 1);
            g = 18 + (grain >> 1);
            bl = 34 + (grain >> 1);
            break;
          case 'castle_wall': {
            const crenel = ((tx + ty) & 1) === 0 ? 12 : -6;
            r = 142 + crenel;
            g = 146 + crenel;
            bl = 156 + crenel;
            break;
          }
          case 'grave_stone':
            r = 148 + grain;
            g = 154 + grain;
            bl = 160 + grain;
            break;
          case 'wood_floor':
            r = 116 + grain;
            g = 84 + grain;
            bl = 52 + (grain >> 1);
            break;
          case 'carpet':
            r = 142 + (grain >> 1);
            g = 34 + (grain >> 1);
            bl = 44 + (grain >> 1);
            break;
          default:
            r = 56 + grain;
            g = 76 + grain;
            bl = 56 + grain;
            break;
        }

        const idx = (py * bw + px) * 4;
        data[idx] = Math.max(0, Math.min(255, r));
        data[idx + 1] = Math.max(0, Math.min(255, g));
        data[idx + 2] = Math.max(0, Math.min(255, bl));
        data[idx + 3] = 255;
      }
    }

    octx.putImageData(img, 0, 0);
    const drawX = width * 0.5 + (minTx - centerTx) * pxPerTile;
    const drawY = height * 0.5 + (minTy - centerTy) * pxPerTile;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, drawX, drawY, bw * step * pxPerTile, bh * step * pxPerTile);
  }

  /**
   * Renders actual pixel-art world buildings, trees, props, torchlight halos, NPCs, chests,
   * and enemies scaled accurately when Royal Atlas zoom >= 9x.
   */
  private renderDetailedAerialWorldObjects(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    toX: (tx: number) => number,
    toY: (ty: number) => number,
    pxPerTile: number,
    zoom: number,
    showLabels: boolean
  ) {
    const ow = this.overworldRef;
    const bank = getLoadedSpriteBank();
    const scaleRatio = pxPerTile / TILE_SIZE;
    const padPx = 80;

    // 1. Warm torch & campfire glow halos
    const allTorches = [...ow.staticTorches, ...ow.torches];
    if (allTorches.length > 0) {
      ctx.save();
      for (const tc of allTorches) {
        const tx = toX(tc.x / TILE_SIZE);
        const ty = toY(tc.y / TILE_SIZE);
        if (tx < -40 || ty < -40 || tx > width + 40 || ty > height + 40) continue;
        const rad = Math.max(6, Math.min(26, tc.radius * scaleRatio * 0.65));
        const grad = ctx.createRadialGradient(tx, ty, 0, tx, ty, rad);
        grad.addColorStop(0, `${tc.color}66`);
        grad.addColorStop(1, `${tc.color}00`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(tx, ty, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Collect visible buildings & props for clean aerial Y-sorting
    type AerialDrawItem = { sortY: number; draw: () => void };
    const items: AerialDrawItem[] = [];

    // Deduplicate staticProps + active chunk props
    const seenPropIds = new Set<string>();
    const addProps = (list: WorldProp[]) => {
      for (const p of list) {
        if (seenPropIds.has(p.id)) continue;
        seenPropIds.add(p.id);
        const sx = toX(p.x / TILE_SIZE);
        const sy = toY(p.y / TILE_SIZE);
        if (sx < -padPx || sy < -padPx || sx > width + padPx || sy > height + padPx) continue;
        const dw = Math.max(4, p.drawW * scaleRatio);
        const dh = Math.max(4, p.drawH * scaleRatio);
        items.push({
          sortY: p.y,
          draw: () => {
            const sprPair = bank?.props[p.kind];
            const spr = p.flipX ? sprPair?.left : sprPair?.right;
            // Soft ground shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
            ctx.beginPath();
            ctx.ellipse(sx, sy + 1, dw * 0.34, Math.max(1.5, dw * 0.14), 0, 0, Math.PI * 2);
            ctx.fill();
            if (spr && spr.width > 8) {
              ctx.drawImage(spr, sx - dw * 0.5, sy - dh * 0.84, dw, dh);
            } else {
              // Crisp fallback canopy / stone silhouette
              const isTree =
                p.kind === 'pine' || p.kind === 'oak' || p.kind === 'birch' || p.kind === 'dead_tree';
              ctx.fillStyle = isTree
                ? p.kind === 'dead_tree'
                  ? '#57534e'
                  : p.kind === 'birch'
                    ? '#84cc16'
                    : '#15803d'
                : p.kind === 'campfire' || p.kind === 'brazier_tall' || p.kind === 'cave_brazier'
                  ? '#f97316'
                  : p.kind === 'crystal_giant'
                    ? '#a855f7'
                    : '#94a3b8';
              ctx.beginPath();
              ctx.arc(sx, sy - dh * 0.25, Math.max(2, dw * 0.28), 0, Math.PI * 2);
              ctx.fill();
            }
          },
        });
      }
    };
    addProps(ow.staticProps);
    addProps(ow.props);

    // All real world buildings (Vesperhrad, Javorov, Stříbrobrod, Borový Dvůr, Podskalí, Haunted Villages, Ruins)
    for (const b of ow.buildings) {
      const sx = toX(b.x / TILE_SIZE);
      const sy = toY(b.y / TILE_SIZE);
      const bw = b.w * scaleRatio;
      const bh = b.h * scaleRatio;
      if (sx + bw < -padPx || sy + bh < -padPx || sx - bw > width + padPx || sy - bh > height + padPx) {
        continue;
      }
      items.push({
        sortY: b.y + b.h * 0.2,
        draw: () => {
          const spr = bank?.buildings[b.spriteKey];
          // Ground shadow under building footprint
          ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
          ctx.fillRect(sx - bw * 0.46 + 2, sy - bh * 0.24 + 2, bw * 0.92, bh * 0.62);
          if (spr && spr.width > 32) {
            ctx.drawImage(spr, sx - bw * 0.5, sy - bh * 0.5, bw, bh);
          } else {
            ctx.fillStyle = b.spriteKey.includes('castle') ? '#64748b' : '#7c2d12';
            ctx.fillRect(sx - bw * 0.45, sy - bh * 0.45, bw * 0.9, bh * 0.9);
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 1;
            ctx.strokeRect(sx - bw * 0.45, sy - bh * 0.45, bw * 0.9, bh * 0.9);
          }
          // Subtle individual building name when deeply zoomed in (>= 13x)
          if (showLabels && zoom >= 13 && b.name) {
            ctx.font = '10px sans-serif';
            ctx.textAlign = 'center';
            const tw = ctx.measureText(b.name).width;
            ctx.fillStyle = 'rgba(6, 9, 15, 0.78)';
            ctx.fillRect(sx - tw / 2 - 3, sy - bh * 0.5 - 12, tw + 6, 12);
            ctx.fillStyle = '#e2e8f0';
            ctx.fillText(b.name, sx, sy - bh * 0.5 - 3);
          }
        },
      });
    }

    items.sort((a, b) => a.sortY - b.sortY);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    for (const item of items) {
      item.draw();
    }
    ctx.restore();

    // 3. Unopened Chests, Town NPCs & Live Active Enemies
    for (const c of ow.chests) {
      if (c.opened) continue;
      const cx = toX(c.x / TILE_SIZE);
      const cy = toY(c.y / TILE_SIZE);
      if (cx < -8 || cy < -8 || cx > width + 8 || cy > height + 8) continue;
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(cx - 2.5, cy - 2.5, 5, 5);
      ctx.strokeStyle = '#090c12';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 2.5, cy - 2.5, 5, 5);
    }

    for (const npc of ow.npcs) {
      const nx = toX(npc.x / TILE_SIZE);
      const ny = toY(npc.y / TILE_SIZE);
      if (nx < -8 || ny < -8 || nx > width + 8 || ny > height + 8) continue;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(nx, ny, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const en of ow.enemies) {
      if (en.state === 'dead') continue;
      const ex = toX(en.x / TILE_SIZE);
      const ey = toY(en.y / TILE_SIZE);
      if (ex < -8 || ey < -8 || ex > width + 8 || ey > height + 8) continue;
      ctx.fillStyle = en.isBoss ? '#ef4444' : en.isChampion ? '#f59e0b' : '#fb7185';
      ctx.beginPath();
      ctx.arc(ex, ey, en.isBoss ? 4.2 : en.isChampion ? 3.2 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * Renders the full-viewport Interactive Zoom & Pan Royal Atlas (unlocked for 10,000 gold).
   * At zoom >= 9.0, automatically transitions into a crisp bird's-eye aerial view of real tiles,
   * biomes, buildings, trees, torches, NPCs, chests, and enemies!
   */
  renderAtlasViewport(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    opts: AtlasViewportOptions
  ) {
    ctx.save();
    ctx.fillStyle = '#06090f';
    ctx.fillRect(0, 0, width, height);

    const minDim = Math.min(width, height);
    const pxPerTile = (minDim / WORLD_W) * opts.zoom;
    const toX = (tx: number) => width * 0.5 + (tx - opts.centerTx) * pxPerTile;
    const toY = (ty: number) => height * 0.5 + (ty - opts.centerTy) * pxPerTile;
    const isAerialDetail = opts.zoom >= 9.0;

    const worldX0 = toX(0);
    const worldY0 = toY(0);
    const worldPx = WORLD_W * pxPerTile;

    // 1. Terrain Layer: Macro cached map (<9x) OR Live 1:1 Aerial Biome & Tile Detail (>=9x)
    if (isAerialDetail) {
      this.renderDetailedAerialTerrain(ctx, width, height, opts.centerTx, opts.centerTy, pxPerTile);
      this.renderDetailedAerialWorldObjects(
        ctx,
        width,
        height,
        toX,
        toY,
        pxPerTile,
        opts.zoom,
        opts.showLabels !== false
      );
    } else {
      const cache = this.getAtlasTerrainCache();
      ctx.imageSmoothingEnabled = opts.zoom < 3.5;
      ctx.drawImage(cache, worldX0, worldY0, worldPx, worldPx);
    }

    // Outer world border frame
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(worldX0, worldY0, worldPx, worldPx);

    // 2. Dynamic Cartographic Grid Lines + Coordinate Ticks
    const gridStep = opts.zoom >= 12 ? 25 : opts.zoom >= 5 ? 50 : opts.zoom >= 2.2 ? 100 : 200;
    ctx.strokeStyle = isAerialDetail ? 'rgba(255, 255, 255, 0.04)' : 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    ctx.font = '10px monospace';
    ctx.fillStyle = 'rgba(203, 213, 225, 0.48)';
    for (let tx = 0; tx <= WORLD_W; tx += gridStep) {
      const x = toX(tx);
      if (x < -2 || x > width + 2) continue;
      ctx.beginPath();
      ctx.moveTo(x, Math.max(0, worldY0));
      ctx.lineTo(x, Math.min(height, worldY0 + worldPx));
      ctx.stroke();
      if (tx > 0 && tx < WORLD_W) {
        ctx.textAlign = 'center';
        ctx.fillText(String(tx), x, 13);
      }
    }
    for (let ty = 0; ty <= WORLD_H; ty += gridStep) {
      const y = toY(ty);
      if (y < -2 || y > height + 2) continue;
      ctx.beginPath();
      ctx.moveTo(Math.max(0, worldX0), y);
      ctx.lineTo(Math.min(width, worldX0 + worldPx), y);
      ctx.stroke();
      if (ty > 0 && ty < WORLD_H) {
        ctx.textAlign = 'left';
        ctx.fillText(String(ty), 6, y - 3);
      }
    }

    // 3. Concentric Threat Rings (Kruh I–V)
    if (opts.showRings !== false) {
      const sancX = toX(SANCTUARY_TX);
      const sancY = toY(SANCTUARY_TY);
      ctx.save();
      for (const r of OVERWORLD_THREAT_RINGS) {
        const radPx = r.radius * pxPerTile;
        ctx.beginPath();
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = isAerialDetail ? `${r.color}44` : `${r.color}66`;
        ctx.lineWidth = 1.5;
        ctx.arc(sancX, sancY, radPx, 0, Math.PI * 2);
        ctx.stroke();

        const label = `${r.ringLabel} · ${r.regionName} (Úr. ${r.minLevel}–${r.maxLevel})`;
        ctx.setLineDash([]);
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        const sy = sancY + radPx - 5;
        if (sy > 24 && sy < height - 24 && sancX > -120 && sancX < width + 120) {
          ctx.fillStyle = 'rgba(6, 9, 15, 0.85)';
          ctx.fillText(label, sancX + 1, sy + 1);
          ctx.fillStyle = r.color;
          ctx.fillText(label, sancX, sy);
        }
      }
      ctx.restore();
    }

    // 4. Hub-and-Spoke Kingdom Roads (softened in aerial detail since actual roads are visible in terrain!)
    if (opts.showRoads !== false) {
      const roads = getKingdomRoads();
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < roads.length; i++) {
        const seg = roads[i];
        const isRoyal = i < 4;
        ctx.strokeStyle = isAerialDetail
          ? isRoyal
            ? 'rgba(226, 195, 142, 0.24)'
            : 'rgba(180, 152, 110, 0.14)'
          : isRoyal
            ? 'rgba(226, 195, 142, 0.82)'
            : 'rgba(180, 152, 110, 0.42)';
        ctx.lineWidth = isRoyal ? Math.min(4, 2 + opts.zoom * 0.2) : Math.min(2.2, 1 + opts.zoom * 0.12);
        ctx.beginPath();
        ctx.moveTo(toX(seg.x1), toY(seg.y1));
        ctx.lineTo(toX(seg.x2), toY(seg.y2));
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Regional Province Watermarks (hide when deep in aerial detail so landscape stays clean)
    if (opts.showLabels !== false && !isAerialDetail) {
      const provinces: { tx: number; ty: number; label: string; color: string }[] = [
        { tx: 750, ty: 1090, label: 'HVOZD ŠEPOTU', color: 'rgba(134, 239, 172, 0.48)' },
        { tx: 1270, ty: 1185, label: 'STARÁ PANSTVÍ', color: 'rgba(148, 163, 184, 0.52)' },
        { tx: 775, ty: 720, label: 'KŘIŠŤÁLOVÉ HORY', color: 'rgba(216, 180, 254, 0.52)' },
        { tx: 1275, ty: 750, label: 'ZEMĚ PŘÍTMÍ', color: 'rgba(252, 165, 165, 0.55)' },
        { tx: 1005, ty: 1320, label: 'JIŽNÍ MOKŘADY', color: 'rgba(110, 231, 183, 0.46)' },
        { tx: 420, ty: 1000, label: 'ZÁPADNÍ PUSTINY', color: 'rgba(192, 132, 252, 0.42)' },
        { tx: 1580, ty: 1000, label: 'VÝCHODNÍ POHRANIČÍ', color: 'rgba(192, 132, 252, 0.42)' },
      ];
      ctx.save();
      const fontSize = Math.max(11, Math.min(18, Math.round(10 + opts.zoom * 1.1)));
      ctx.font = `bold ${fontSize}px sans-serif`;
      ctx.textAlign = 'center';
      for (const p of provinces) {
        const px = toX(p.tx);
        const py = toY(p.ty);
        if (px < -120 || py < -40 || px > width + 120 || py > height + 40) continue;
        ctx.fillStyle = 'rgba(6, 9, 15, 0.72)';
        ctx.fillText(p.label, px + 1.5, py + 1.5);
        ctx.fillStyle = p.color;
        ctx.fillText(p.label, px, py);
      }
      ctx.restore();
    }

    const drawLabel = (x: number, y: number, text: string, color: string, bold = false) => {
      ctx.font = `${bold ? 'bold ' : ''}11px sans-serif`;
      ctx.textAlign = 'center';
      const tw = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(6, 9, 15, 0.84)';
      ctx.fillRect(x - tw / 2 - 4, y - 10, tw + 8, 14);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y + 1);
    };

    // 6. Overworld War Camps & Haunted Villages
    if (opts.showEncounters !== false) {
      for (const enc of OVERWORLD_ENCOUNTERS) {
        const ex = toX(enc.tx);
        const ey = toY(enc.ty);
        if (ex < -24 || ey < -24 || ex > width + 24 || ey > height + 24) continue;
        const isSel = opts.selectedLoc?.kind === 'encounter' && opts.selectedLoc.id === enc.id;
        const isHov = opts.hoverLoc?.kind === 'encounter' && opts.hoverLoc.id === enc.id;
        const r = isSel || isHov ? 7.5 : isAerialDetail ? 5 : 5.8;

        ctx.save();
        ctx.fillStyle = enc.kind === 'war_camp' ? '#f97316' : '#c084fc';
        ctx.strokeStyle = isSel ? '#ffffff' : isHov ? '#fde68a' : '#090c12';
        ctx.lineWidth = isSel || isHov ? 2 : 1.3;
        ctx.beginPath();
        if (enc.kind === 'war_camp') {
          ctx.moveTo(ex, ey - r);
          ctx.lineTo(ex + r, ey + r * 0.8);
          ctx.lineTo(ex - r, ey + r * 0.8);
        } else {
          ctx.moveTo(ex, ey - r);
          ctx.lineTo(ex + r, ey);
          ctx.lineTo(ex, ey + r);
          ctx.lineTo(ex - r, ey);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        if ((opts.showLabels !== false && opts.zoom >= 2.3) || isSel || isHov) {
          drawLabel(ex, ey - r - 6, enc.name, enc.kind === 'war_camp' ? '#fdba74' : '#e9d5ff', isSel || isHov);
        }
      }
    }

    // 7. All Dungeons (and town interiors when zoomed in >= 4.5x!)
    if (opts.showDungeons !== false) {
      for (const d of DUNGEONS) {
        if (d.kind === 'interior' && opts.zoom < 4.5) continue;
        const dx = toX(d.tx);
        const dy = toY(d.ty);
        if (dx < -24 || dy < -24 || dx > width + 24 || dy > height + 24) continue;
        const cleared = this.player.clearedDungeonIds?.includes(d.id);
        const isMulti = (d.floors ?? 1) > 1;
        const isSel = opts.selectedLoc?.kind === 'dungeon' && opts.selectedLoc.id === d.id;
        const isHov = opts.hoverLoc?.kind === 'dungeon' && opts.hoverLoc.id === d.id;
        const s = (d.isMainBoss ? 11 : isMulti ? 9 : 7) + (isSel || isHov ? 3 : 0);

        ctx.save();
        if (isAerialDetail && !isSel && !isHov) ctx.globalAlpha = 0.82;
        ctx.fillStyle = cleared ? '#34d399' : d.themeColor;
        ctx.fillRect(dx - s / 2, dy - s / 2, s, s);
        ctx.strokeStyle = isSel ? '#ffffff' : d.isMainBoss ? '#fef08a' : isMulti ? '#e2e8f0' : '#090c12';
        ctx.lineWidth = isSel || d.isMainBoss ? 2 : 1.2;
        ctx.strokeRect(dx - s / 2, dy - s / 2, s, s);
        ctx.restore();

        const showThisLabel =
          isSel ||
          isHov ||
          (opts.showLabels !== false &&
            (d.isMainBoss || (isMulti && opts.zoom >= 2.0) || opts.zoom >= 3.2));
        if (showThisLabel) {
          const suffix = isMulti ? ` (${d.floors}p)` : '';
          drawLabel(
            dx,
            dy - s / 2 - 6,
            `${d.name}${suffix}`,
            cleared ? '#6ee7b7' : d.isMainBoss ? '#fca5a5' : '#f1f5f9',
            d.isMainBoss || isSel || isHov
          );
        }
      }
    }

    // 8. All Settlements (skip duplicate small marker on 300×200 Světlohrad unless selected/hovered)
    for (const s of SETTLEMENTS) {
      const isSel = opts.selectedLoc?.kind === 'settlement' && opts.selectedLoc.id === s.id;
      const isHov = opts.hoverLoc?.kind === 'settlement' && opts.hoverLoc.id === s.id;
      if (s.id === 'svetlohrad' && !isSel && !isHov) continue;
      const sx = toX(s.tx);
      const sy = toY(s.ty);
      if (sx < -24 || sy < -24 || sx > width + 24 || sy > height + 24) continue;
      const isHome = this.player.homeSettlementId === s.id;
      const isCapital = s.id === 'vesperhrad' || s.id === 'svetlohrad';
      const half = (isCapital ? 8 : 6.5) + (isSel || isHov ? 1.5 : 0);

      if (isAerialDetail) {
        ctx.save();
        ctx.strokeStyle = isSel || isHome ? '#ffffff' : s.color;
        ctx.lineWidth = isSel ? 2.5 : 1.6;
        ctx.beginPath();
        ctx.arc(sx, sy, half + 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillStyle = s.color;
        ctx.fillRect(sx - half, sy - half, half * 2, half * 2);
        ctx.strokeStyle = isSel || isHome ? '#ffffff' : isCapital ? '#fef08a' : '#090c12';
        ctx.lineWidth = isSel || isHome || isCapital ? 2.2 : 1.4;
        ctx.strokeRect(sx - half, sy - half, half * 2, half * 2);
      }

      if (opts.showLabels !== false || isSel || isHov) {
        const labelOffset = isAerialDetail ? half + 16 : half + 6;
        drawLabel(sx, sy - labelOffset, s.name, isCapital ? '#fef08a' : '#ffffff', true);
      }
    }

    // 8b. Great Good Kingdom Světlohrad (300x200 fortified rectangle!) & Own Kingdom Parcel on Atlas!
    {
      const svX0 = toX(SVETLOHRAD_MIN_X);
      const svY0 = toY(SVETLOHRAD_MIN_Y);
      const svX1 = toX(SVETLOHRAD_MAX_X);
      const svY1 = toY(SVETLOHRAD_MAX_Y);
      ctx.save();
      ctx.strokeStyle = this.player.conqueredGoodKingdom ? '#c084fc' : '#facc15';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(svX0, svY0, svX1 - svX0, svY1 - svY0);
      ctx.fillStyle = this.player.conqueredGoodKingdom ? 'rgba(192,132,252,0.12)' : 'rgba(250,204,21,0.10)';
      ctx.fillRect(svX0, svY0, svX1 - svX0, svY1 - svY0);
      ctx.restore();
      const svCx = toX(SVETLOHRAD_TX);
      const svCy = toY(SVETLOHRAD_TY);
      if (opts.showLabels !== false) {
        drawLabel(
          svCx,
          svY0 - 8,
          this.player.conqueredGoodKingdom ? 'SVĚTLOHRAD (DOBYTO · 300×200)' : 'SVĚTLOHRAD (300×200 · Král Úr.120)',
          this.player.conqueredGoodKingdom ? '#e9d5ff' : '#fde047',
          true
        );
      }

      const activePlot = getOwnKingdomPlot(this.player.ownKingdom?.plotId);
      const okX = toX(activePlot.tx);
      const okY = toY(activePlot.ty);
      ctx.save();
      ctx.fillStyle = this.player.ownKingdom?.owned ? activePlot.accentColor : '#94a3b8';
      ctx.strokeStyle = '#090c12';
      ctx.lineWidth = 1.6;
      ctx.fillRect(okX - 6, okY - 6, 12, 12);
      ctx.strokeRect(okX - 6, okY - 6, 12, 12);
      ctx.restore();
      if (opts.showLabels !== false) {
        drawLabel(
          okX,
          okY - 12,
          this.player.ownKingdom?.owned ? `👑 ${this.player.ownKingdom.name}` : `Pozemek: ${activePlot.name} (Úr.40+)`,
          this.player.ownKingdom?.owned ? '#6ee7b7' : '#cbd5e1',
          true
        );
      }
    }

    // 9. Player Position Marker
    const pos = this.getSaveablePosition();
    const px = toX(pos.x / TILE_SIZE);
    const py = toY(pos.y / TILE_SIZE);
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px - 4, py - 4, 8, 8);
    ctx.strokeStyle = '#090c12';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(px - 4, py - 4, 8, 8);
    ctx.restore();

    // 10. Dynamic Cartographic Scale Bar (bottom-left)
    const rawTiles = 110 / Math.max(0.05, pxPerTile);
    const niceSteps = [5, 10, 25, 50, 100, 200, 250, 500];
    const barTiles = niceSteps.reduce((best, s) =>
      Math.abs(s - rawTiles) < Math.abs(best - rawTiles) ? s : best
    );
    const barPx = barTiles * pxPerTile;
    ctx.save();
    const bx = 18;
    const by = height - 22;
    ctx.fillStyle = 'rgba(6, 9, 15, 0.78)';
    ctx.fillRect(bx - 6, by - 16, barPx + 12, 24);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx, by - 4);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + barPx, by);
    ctx.lineTo(bx + barPx, by - 4);
    ctx.stroke();
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(`${barTiles} m`, bx + barPx / 2, by - 5);
    ctx.restore();

    // 11. Compass Rose (top-right)
    ctx.save();
    const cx = width - 26;
    const cy = 28;
    ctx.fillStyle = 'rgba(6, 9, 15, 0.8)';
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('S', cx, cy + 4);
    ctx.restore();

    ctx.restore();
  }

  private getFactionSoldierKinds(realmId: KingdomRealmId): [EnemyKind, EnemyKind] {
    switch (realmId) {
      case 'lumeria':
        return ['royal_guard', 'royal_crossbowman'];
      case 'svetlohrad':
        return ['sun_paladin', 'royal_crossbowman'];
      case 'vardonia':
        return ['royal_guard', 'bandit'];
      case 'iron_clans':
        return ['obsidian_sentinel', 'royal_guard'];
      case 'free_tribes':
        return ['skeleton_archer', 'bandit'];
      case 'eldervar':
        return ['dark_knight', 'blood_templar'];
      case 'demon_wolves':
        return ['hellhound', 'wolf'];
      case 'shadow_pact':
        return ['wraith', 'skeleton_archer'];
      case 'underdeep_realm':
        return ['obsidian_sentinel', 'royal_crossbowman'];
      case 'bone_dominion':
        return ['skeleton', 'skeleton_archer'];
    }
  }

  private syncOnScreenUnitCasualty(en: EnemyEntity, byPlayerSide = false) {
    const wp = ensureWorldPolitics(this.player);
    const clk = getWorldClock(this.player.playTimeSec);

    // Chapter 46: Permanent real casualties when a personal sovereign army soldier falls in battle!
    if (en.isPlayerArmyUnit) {
      const lostType = recordPermanentPlayerSoldierLoss(
        this.player,
        en.playerUnitTypeId,
        'personal_army',
        false
      );
      if (lostType) {
        this.pushCombatLog(
          `Padl voják tvé osobní armády: ${PLAYER_ARMY_UNIT_DEFS[lostType].name} (trvalá ztráta — musíš naverbovat nového).`,
          'hurt'
        );
        this.callbacks.onHudSync();
      }
      return;
    }

    // Allied coalition reinforcement soldier falls during a foreign city siege
    if (en.isAlliedSiegeAid) {
      if (wp.activeForeignSiege && (wp.activeForeignSiege.alliedReinforcements ?? 0) > 0) {
        wp.activeForeignSiege.alliedReinforcements = Math.max(
          0,
          (wp.activeForeignSiege.alliedReinforcements ?? 0) - 1
        );
      }
      this.callbacks.onHudSync();
      return;
    }

    // Player-deployed permanent Field Garrison guard dies permanently!
    if (en.isPlayerGarrison && en.deployedGarrisonId) {
      const fList = wp.deployedFieldGarrisons ?? [];
      const fgIdx = fList.findIndex((g) => g.id === en.deployedGarrisonId);
      let fgName = 'Polní hlídka';
      if (fgIdx >= 0) {
        fgName = fList[fgIdx].name;
        fList[fgIdx].soldiers = Math.max(0, fList[fgIdx].soldiers - 1);
        if (fList[fgIdx].soldiers <= 0) {
          fList.splice(fgIdx, 1);
          this.callbacks.onToast(`Polní hlídka „${fgName}“ padla do posledního muže!`, 'danger');
        }
      }
      recordPermanentPlayerSoldierLoss(this.player, undefined, 'border_patrols', false);
      this.pushCombatLog(`Padl voják tvé polní hlídky (${fgName}) — trvalá ztráta.`, 'hurt');
      this.callbacks.onHudSync();
      return;
    }

    // Player-stationed Border Territory Garrison soldier permanently dies!
    if (en.isPlayerGarrison && en.borderTerritoryId) {
      const bt = getBorderTerritories(this.player).find((t) => t.id === en.borderTerritoryId);
      if (bt && bt.ownerId === 'player_kingdom' && bt.garrisonCount > 0) {
        bt.garrisonCount = Math.max(0, bt.garrisonCount - 1);
      }
      recordPermanentPlayerSoldierLoss(this.player, undefined, 'border_patrols', false);
      this.pushCombatLog(
        `Padl voják tvé pohraniční posádky${bt ? ` (${bt.name})` : ''} — trvalá ztráta vojáka.`,
        'hurt'
      );
      this.callbacks.onHudSync();
      return;
    }

    // Monster-infested Wild Frontier Territory defender slain!
    if (en.borderTerritoryId && !en.isPlayerGarrison && !en.kingdomId) {
      const bt = getBorderTerritories(this.player).find((t) => t.id === en.borderTerritoryId);
      if (bt && bt.ownerId === 'monsters' && bt.garrisonCount > 0) {
        bt.garrisonCount = Math.max(0, bt.garrisonCount - 1);
        if (bt.garrisonCount <= 0) {
          this.callbacks.onToast(
            `Horda nestvůr na území „${bt.name}“ byla zlikvidována! Stiskni [F] u praporce pro obsazení a stavbu vesnice či věže!`,
            'gold'
          );
          this.pushCombatLog(`Území ${bt.name} bylo vyčištěno od nestvůr a lze jej zabrat!`, 'loot');
        }
      }
      this.callbacks.onHudSync();
      return;
    }

    // Live Multi-Army Field Battle casualty & player allied intervention reward!
    if (en.fieldBattleId && en.fieldBattleSide) {
      const prevKills =
        (wp.fieldBattles ?? []).find((b) => b.id === en.fieldBattleId)?.playerKillsInBattle ?? 0;
      const fbRes = recordFieldBattleUnitSlain(
        this.player,
        en.fieldBattleId,
        en.fieldBattleSide,
        byPlayerSide,
        { day: clk.day, timeText: clk.timeText }
      );
      if (byPlayerSide && fbRes.helpedRealmId && !fbRes.battleEnded && prevKills === 0) {
        const allyName = POLITY_META[fbRes.helpedRealmId].shortName;
        this.addFloatingText(en.x, en.y - 42, `Pomoc v bitvě: ${allyName}!`, '#34d399', 13);
        this.callbacks.onToast(
          `Zapojil ses do polní bitvy po boku ${allyName}! Jejich vojáci jsou chráněni — pomoz jim vyhrát pro reputaci a odměnu!`,
          'info'
        );
      } else if (byPlayerSide && fbRes.helpedRealmId && (fbRes.repBonusTick ?? 0) > 0 && !fbRes.battleEnded) {
        const allyName = POLITY_META[fbRes.helpedRealmId].shortName;
        this.addFloatingText(en.x, en.y - 44, `+${fbRes.repBonusTick} Rep (${allyName})`, '#34d399', 12);
      }
      if (fbRes.battleEnded && fbRes.victoryMessage) {
        if (fbRes.rewardGold > 0) {
          sfx.playQuestComplete();
          this.spawnParticles(this.player.x, this.player.y, '#fbbf24', 26, 135, 'boss');
          this.addFloatingText(
            this.player.x,
            this.player.y - 46,
            `VÍTĚZSTVÍ V BITVĚ! +${fbRes.rewardGold} zl.`,
            '#fde047',
            15
          );
          this.callbacks.onToast(fbRes.victoryMessage, 'gold');
          this.pushCombatLog(fbRes.victoryMessage, 'loot');
        } else {
          this.callbacks.onToast(fbRes.victoryMessage, 'info');
          this.pushCombatLog(fbRes.victoryMessage, 'system');
        }
      }
      this.callbacks.onHudSync();
      return;
    }

    if (en.expeditionId) {
      const exp = wp.expeditions.find((x) => x.id === en.expeditionId);
      if (exp && exp.troops > 0) {
        exp.troops = Math.max(0, exp.troops - 1);
        if (
          exp.troops <= 0 &&
          (exp.goal === 'raid_player_territory' || exp.goal === 'retake_player_city')
        ) {
          wp.expeditions = wp.expeditions.filter((x) => x.id !== exp.id);
          const attRt = wp.polities[exp.ownerId];
          if (attRt) attRt.warExhaustionPct = Math.min(100, (attRt.warExhaustionPct ?? 0) + 16);
          const bounty = 260 + Math.round(exp.initialTroops * 12);
          this.player.gold += bounty;
          this.callbacks.onToast(
            `ÚTOK ODRAŽEN! Rozdrtil jsi nepřátelský nájezd frakce ${POLITY_META[exp.ownerId].shortName} (+${bounty} zl.)!`,
            'gold'
          );
          this.callbacks.onHudSync();
        }
      }
    }

    // Physical liberation of player's occupied Own Kingdom!
    if (en.id.startsWith('own_occ_') && this.player.ownKingdom?.occupiedBy) {
      const occId = this.player.ownKingdom.occupiedBy;
      const nextOcc = Math.max(0, (this.player.ownKingdom.occupierTroops ?? 1) - 1);
      this.player.ownKingdom.occupierTroops = nextOcc;
      if (nextOcc <= 0) {
        const occMeta = POLITY_META[occId];
        this.player.ownKingdom.occupiedBy = null;
        this.player.ownKingdom.occupierTroops = 0;
        const attRt = wp.polities[occId];
        if (attRt) attRt.warExhaustionPct = Math.min(100, (attRt.warExhaustionPct ?? 0) + 22);
        this.player.gold += 450;
        pushWorldNews(
          wp,
          'siege',
          `Osvobozen hrad ${this.player.ownKingdom.name}!`,
          `Osobně jsi pobil okupační posádku frakce ${occMeta.shortName} a obnovil vládu nad svým královstvím.`,
          this.player.playTimeSec ?? 0,
          clk.day,
          clk.timeText,
          ['player_kingdom', occId]
        );
        this.callbacks.onToast(
          `HRAD OSVOBOZEN! Vyhnal jsi okupanty (${occMeta.shortName}) z ${this.player.ownKingdom.name} (+450 zl.)!`,
          'gold'
        );
        this.callbacks.onHudSync();
      }
    }

    const siege = wp.activePlayerSiege;
    if (siege && siege.phase === 'active') {
      if (en.id.startsWith('siege_atk_')) {
        siege.remainingAttackers = Math.max(0, siege.remainingAttackers - 1);
      } else if (en.isPlayerGarrison) {
        siege.remainingDefenders = Math.max(0, siege.remainingDefenders - 1);
        const lostType = recordPermanentPlayerSoldierLoss(this.player, undefined, 'castle_defense', false);
        this.pushCombatLog(
          `Padl obránce tvého království${lostType ? ` (${PLAYER_ARMY_UNIT_DEFS[lostType].name})` : ''} — trvalá ztráta, dokud nenaverbuješ nového!`,
          'hurt'
        );
        this.callbacks.onHudSync();
        return;
      } else if (en.isDarkAllyAid) {
        siege.darkAllyWarriorsRemaining = Math.max(0, (siege.darkAllyWarriorsRemaining ?? 0) - 1);
      }
    }

    // TRUE PERMADEATH for ALL player-owned garrisons & patrols outside sieges too!
    if (en.isPlayerGarrison) {
      if (en.id.startsWith('prov_gar_')) {
        const parts = en.id.split('_');
        const realmId = parts[2] as KingdomRealmId | undefined;
        if (realmId && wp.polities[realmId]) {
          wp.polities[realmId].garrison = Math.max(0, wp.polities[realmId].garrison - 1);
          const occ = wp.occupiedCities?.[realmId];
          if (occ) occ.garrisonAssigned = Math.max(0, occ.garrisonAssigned - 1);
        }
        recordPermanentPlayerSoldierLoss(this.player, undefined, 'village_guard', false);
        this.pushCombatLog(`Padl voják tvé provinční posádky (${en.name}) — trvalá ztráta, dokud nenaverbuješ nového!`, 'hurt');
        this.callbacks.onHudSync();
        return;
      }
      if (en.id.startsWith('village_patrol_')) {
        recordPermanentPlayerSoldierLoss(this.player, undefined, 'village_guard', false);
        this.pushCombatLog(`Padl strážce tvé osadní hlídky (${en.name}) — trvalá ztráta, dokud nenaverbuješ nového!`, 'hurt');
        this.callbacks.onHudSync();
        return;
      }
      if (en.id.startsWith('own_gar_') || en.id.startsWith('siege_gar_')) {
        recordPermanentPlayerSoldierLoss(this.player, undefined, 'castle_defense', false);
        this.pushCombatLog(`Padl strážce tvého království (${en.name}) — trvalá ztráta, dokud nenaverbuješ nového!`, 'hurt');
        this.callbacks.onHudSync();
        return;
      }
    }

    // Chapter 49: Slain defender or Ruler Boss during an active siege on a foreign city advances city conquest!
    if (
      en.kingdomId &&
      wp.activeForeignSiege &&
      wp.activeForeignSiege.realmId === en.kingdomId &&
      !en.borderTerritoryId
    ) {
      const isRuler = Boolean(
        en.isRulerBoss || en.kind === 'boss_aldemar' || en.kind === 'boss_aurelius'
      );
      const res = recordForeignSiegeDefenderSlain(
        this.player,
        en.kingdomId,
        {
          day: clk.day,
          timeText: clk.timeText,
        },
        isRuler
      );
      syncForeignCityBuildings(this.overworldRef, this.player);
      if (res.rulerShouldSally) {
        this.spawnKingdomRulerBoss(en.kingdomId);
      }
      if (res.conqueredNow) {
        this.celebratePhysicalKingdomConquest(en.kingdomId);
        this.callbacks.onToast(res.statusHint!, 'gold');
      } else if (res.conqueredReady) {
        this.callbacks.onToast(
          res.statusHint ??
            `Obránci v ${wp.activeForeignSiege?.cityName ?? POLITY_META[en.kingdomId].capitalName} padli! Rozbij zbývající budovy pevnosti pro okamžité převzetí království!`,
          'gold'
        );
      }
      this.callbacks.onHudSync();
      return;
    }

    // True Kingdom Unit Mortality: Every non-expedition kingdom soldier or border territory defender slain reduces that kingdom's army!
    if (en.kingdomId && !en.expeditionId) {
      const slainRes = recordPolitySoldierSlain(this.player, en.kingdomId, en.borderTerritoryId);
      if (slainRes.territoryCleared) {
        this.callbacks.onToast(
          `Posádka území „${slainRes.territoryCleared.name}“ byla poražena! Stiskni [F] u praporce pro obsazení a stavbu vesnice či věže!`,
          'gold'
        );
        this.pushCombatLog(
          `Pohraniční území „${slainRes.territoryCleared.name}“ vyčištěno — můžeš ho obsadit [F]!`,
          'xp'
        );
      }
      this.callbacks.onHudSync();
    }
  }

  private findOpenFormationSpot(centerX: number, centerY: number, slotIdx: number, slotTotal: number): { x: number; y: number } {
    let baseCx = centerX;
    let baseCy = centerY;
    if (!this.activeDungeon) {
      const cTx = Math.floor(centerX / TILE_SIZE);
      const cTy = Math.floor(centerY / TILE_SIZE);
      if (isSolidTile(sampleTileAt(cTx, cTy))) {
        const openTile = findNearestOpenOverworldTile(cTx, cTy, 22);
        baseCx = openTile.tx * TILE_SIZE + 16;
        baseCy = openTile.ty * TILE_SIZE + 16;
      }
    }
    const baseAng = (slotIdx / Math.max(1, slotTotal)) * Math.PI * 2;
    const radii = [42, 60, 78, 98, 122, 152, 186, 222];
    for (const r of radii) {
      const steps = r >= 122 ? 12 : 8;
      for (let k = 0; k < steps; k++) {
        const ang = baseAng + (k * Math.PI * 2) / steps;
        const sx = baseCx + Math.cos(ang) * r;
        const sy = baseCy + Math.sin(ang) * (r * 0.85);
        if (!this.collidesWorld(sx, sy, 11)) {
          return { x: sx, y: sy };
        }
      }
    }
    if (!this.collidesWorld(baseCx, baseCy, 11)) {
      return { x: baseCx, y: baseCy };
    }
    return { x: this.player.x + ((slotIdx % 3) - 1) * 22, y: this.player.y + 20 };
  }

  private createPlayerPatrolGuard(
    id: string,
    sx: number,
    sy: number,
    slotIdx: number,
    bannerLabel: string,
    customRoleName?: string
  ): EnemyEntity {
    const sov = ensureSovereignArmy(this.player);
    const ownedPool: PlayerArmyUnitId[] = [];
    for (const uId of ALL_ARMY_UNIT_IDS) {
      const cnt = Math.max(0, Math.floor(sov.countsByUnit[uId] ?? 0));
      for (let k = 0; k < Math.min(cnt, 6); k++) {
        ownedPool.push(uId);
      }
    }
    if (ownedPool.length > 0) {
      const uType = ownedPool[slotIdx % ownedPool.length];
      const uDef = PLAYER_ARMY_UNIT_DEFS[uType];
      const guard = makeEnemyEntity(id, uDef.spriteKind, sx, sy, {
        alignment: uDef.category === 'dark' ? 'evil' : 'good',
        customName: customRoleName ?? uDef.name,
      });
      guard.isPlayerGarrison = true;
      guard.playerUnitTypeId = uType;
      guard.temperament = 'neutral';
      guard.level = Math.max(16, this.player.level);
      guard.maxHp = Math.round(uDef.maxHp + this.player.level * 8);
      guard.hp = guard.maxHp;
      guard.dmg = Math.round(uDef.dmg + this.player.level * 1.25);
      guard.defense = uDef.defense;
      guard.moveSpeed = Math.max(165, uDef.moveSpeed);
      guard.attackRange = uDef.isRanged ? 215 : 44;
      guard.factionBannerLabel = bannerLabel;
      return guard;
    }

    const isDark = (this.player.karma ?? 0) <= -35;
    const kind: EnemyKind =
      slotIdx % 3 === 2
        ? isDark
          ? 'skeleton_archer'
          : 'royal_crossbowman'
        : isDark
          ? 'dark_knight'
          : 'royal_guard';
    const guard = makeEnemyEntity(id, kind, sx, sy, {
      alignment: isDark ? 'evil' : 'good',
      customName: customRoleName ?? (isDark ? 'Strážce koruny Přítmí' : 'Královský strážce'),
    });
    guard.isPlayerGarrison = true;
    guard.temperament = 'neutral';
    guard.level = Math.max(18, this.player.level);
    guard.factionBannerLabel = bannerLabel;
    return guard;
  }

  public syncPersonalRetinueUnits() {
    const sov = ensureSovereignArmy(this.player);
    const personalBreakdown = getPersonalArmySquadBreakdown(sov);
    const maxPersonalVisCap = this.settings.powerSaver ? 6 : 12;

    for (let i = this.world.enemies.length - 1; i >= 0; i--) {
      const en = this.world.enemies[i];
      if (!en.isPlayerArmyUnit) continue;
      if (en.state === 'dead' || personalBreakdown.totalPersonal <= 0) {
        this.world.enemies.splice(i, 1);
      }
    }

    if (personalBreakdown.totalPersonal <= 0) return;

    const existingPersonal = this.world.enemies.filter(
      (e) => e.state !== 'dead' && e.isPlayerArmyUnit
    );
    const desiredTotalVis = Math.min(personalBreakdown.totalPersonal, maxPersonalVisCap);

    // Regroup any personal bodyguard that got stranded > 440 px away (fast travel, dungeon entry/exit, sprinting)
    existingPersonal.forEach((en, idx) => {
      const sq: ArmySquadId = en.playerSquadId ?? 'warriors';
      const cmd = sov.squadCommands[sq] ?? 'follow_me';
      if (
        (cmd === 'follow_me' || cmd === 'attack_target' || cmd === 'retreat') &&
        Math.hypot(en.x - this.player.x, en.y - this.player.y) > 440
      ) {
        const spot = this.findOpenFormationSpot(this.player.x, this.player.y, idx, desiredTotalVis);
        en.x = spot.x;
        en.y = spot.y;
      }
    });

    if (existingPersonal.length > desiredTotalVis) {
      let toRemove = existingPersonal.length - desiredTotalVis;
      for (let i = this.world.enemies.length - 1; i >= 0 && toRemove > 0; i--) {
        if (this.world.enemies[i].isPlayerArmyUnit) {
          this.world.enemies.splice(i, 1);
          toRemove--;
        }
      }
    } else if (existingPersonal.length < desiredTotalVis) {
      const unitPool: PlayerArmyUnitId[] = [];
      for (const [uId, cnt] of Object.entries(personalBreakdown.byUnit) as [
        PlayerArmyUnitId,
        number,
      ][]) {
        for (let k = 0; k < cnt; k++) unitPool.push(uId);
      }
      const { moraleCombatMult } = computeArmyDailyUpkeep(this.player);
      for (let s = existingPersonal.length; s < desiredTotalVis && unitPool.length > 0; s++) {
        const uType = unitPool[s % unitPool.length];
        const uDef = PLAYER_ARMY_UNIT_DEFS[uType];
        const spot = this.findOpenFormationSpot(this.player.x, this.player.y, s, desiredTotalVis);
        const soldier = makeEnemyEntity(
          `parmy_${uType}_${Date.now()}_${s}`,
          uDef.spriteKind,
          spot.x,
          spot.y,
          {
            alignment: uDef.category === 'dark' ? 'evil' : 'good',
            customName: uDef.name,
          }
        );
        soldier.isPlayerArmyUnit = true;
        soldier.playerUnitTypeId = uType;
        soldier.playerSquadId = uDef.squad;
        soldier.temperament = 'neutral';
        soldier.level = Math.max(12, this.player.level);
        soldier.maxHp = Math.round(uDef.maxHp + this.player.level * 9);
        soldier.hp = soldier.maxHp;
        soldier.dmg = Math.round((uDef.dmg + this.player.level * 1.4) * moraleCombatMult);
        soldier.defense = uDef.defense;
        soldier.moveSpeed = Math.max(uDef.moveSpeed, 206);
        soldier.attackRange = uDef.isRanged ? 225 : 44;
        soldier.factionBannerLabel = `[TVŮJ VOJÁK] ${uDef.name}`;
        this.world.enemies.push(soldier);
      }
    }
  }

  private updateWorldPoliticsAndBattles(dt: number, forceImmediate = false) {
    // Keep player's personal retinue synchronized on a 0.45s cadence (or immediately when triggered) instead of 60Hz!
    this.retinueSyncAccum += dt;
    if (forceImmediate || this.retinueSyncAccum >= 0.45) {
      this.retinueSyncAccum = 0;
      this.syncPersonalRetinueUnits();
    }

    if (this.activeDungeon) return;

    if (this.spontaneousDarkAidCooldown > 0) {
      this.spontaneousDarkAidCooldown = Math.max(0, this.spontaneousDarkAidCooldown - dt);
    }
    if (this.siegeBuildingHitCooldown > 0) {
      this.siegeBuildingHitCooldown = Math.max(0, this.siegeBuildingHitCooldown - dt);
    }

    const wp = ensureWorldPolitics(this.player);
    this.worldPoliticsAccum += dt;
    let ranSimTick = false;
    if (this.worldPoliticsAccum >= 1.0) {
      ranSimTick = true;
      const simDt = Math.min(2.5, this.worldPoliticsAccum);
      this.worldPoliticsAccum = 0;
      const pTx = Math.floor(this.player.x / TILE_SIZE);
      const pTy = Math.floor(this.player.y / TILE_SIZE);
      const clk = getWorldClock(this.player.playTimeSec);
      const plot = getOwnKingdomPlot(this.player.ownKingdom?.plotId);
      const hadSiegeBefore = Boolean(wp.activePlayerSiege);

      // Chapter 47: Daily Army Wages, Food & Morale Upkeep check
      const eco = computeOwnKingdomEconomy(this.player);
      const upkeepRes = tickPlayerArmyDailyUpkeep(this.player, clk.day, eco.foodBalance);
      if (upkeepRes.processed && upkeepRes.message) {
        this.callbacks.onToast(
          upkeepRes.message,
          upkeepRes.severity === 'danger' ? 'danger' : 'info'
        );
        this.pushCombatLog(
          upkeepRes.message,
          upkeepRes.severity === 'danger' ? 'hurt' : 'system'
        );
      }

      tickWorldPoliticsSimulation(
        this.player,
        simDt,
        { day: clk.day, timeText: clk.timeText },
        {
          playerTx: pTx,
          playerTy: pTy,
          playerPlotCoords: { tx: plot.tx, ty: plot.ty },
          isKingSlain: (rId) => isKingdomKingSlain(this.player, rId),
          onImportantEvent: (msg, tone) => {
            this.callbacks.onToast(msg, tone);
            this.pushCombatLog(msg, tone === 'danger' ? 'hurt' : 'system');
          },
        }
      );
      syncForeignCityBuildings(this.overworldRef, this.player);
      if (hadSiegeBefore !== Boolean(wp.activePlayerSiege) || wp.activePlayerSiege) {
        syncOwnKingdomBuildings(this.overworldRef, this.player);
        this.callbacks.onHudSync();
      } else if (this.player.ownKingdom?.owned && this.player.ownKingdom.autoRepairEnabled) {
        syncOwnKingdomBuildings(this.overworldRef, this.player);
      }
    }

    this.battleMaterializeAccum += dt;
    if (!forceImmediate && !ranSimTick && this.battleMaterializeAccum < 0.25) {
      return;
    }
    this.battleMaterializeAccum = 0;

    // #41 & #53: Two-tier simulation — despawn far/finished dynamic units & materialize nearby armies, battles, and player patrols!
    const sov = ensureSovereignArmy(this.player);
    const totalPlayerSoldiers = getTotalOwnedSoldiers(sov);
    const ownPlot = getOwnKingdomPlot(this.player.ownKingdom?.plotId);
    const crownPatrolCount =
      (this.player.ownKingdom?.owned ? 4 : 0) +
      sov.postAllocations.border_patrols +
      sov.postAllocations.village_guard;

    const activeExpMap = new Map(
      wp.expeditions.filter((e) => e.troops > 0).map((e) => [e.id, e])
    );
    const activeBattleMap = new Map(
      (wp.fieldBattles ?? [])
        .filter((b) => b.sideATroops > 0 && b.sideBTroops > 0)
        .map((b) => [b.id, b])
    );
    const approxPatrolZones = getApproxRealmPatrolZones(
      wp,
      this.player.playTimeSec,
      crownPatrolCount >= 2
        ? {
            ownPlotTx: ownPlot.tx,
            ownPlotTy: ownPlot.ty,
            kingdomName: this.player.ownKingdom?.name,
            crownPatrolTroops: crownPatrolCount,
          }
        : undefined
    );
    const activePatrolZoneMap = new Map(approxPatrolZones.map((z) => [z.id, z]));
    const siege = wp.activePlayerSiege?.phase === 'active' ? wp.activePlayerSiege : null;
    const fSiege =
      wp.activeForeignSiege && wp.activeForeignSiege.phase !== 'conquered_pending_choice'
        ? wp.activeForeignSiege
        : null;

    const borderMap = new Map(getBorderTerritories(this.player).map((bt) => [bt.id, bt]));
    const getEffectiveBtGarrison = (bt: NonNullable<ReturnType<typeof borderMap.get>>): number => {
      if (bt.ownerId === 'player_kingdom') {
        const minMilitia = bt.structure === 'border_village' ? 4 : 3;
        const patrolBonus = Math.min(2, Math.floor(sov.postAllocations.border_patrols / 3));
        return Math.min(bt.maxGarrison, Math.max(minMilitia, bt.garrisonCount + patrolBonus));
      }
      return bt.garrisonCount;
    };

    for (let i = this.world.enemies.length - 1; i >= 0; i--) {
      const en = this.world.enemies[i];
      if (en.isPlayerArmyUnit) continue;
      const dist = Math.hypot(en.x - this.player.x, en.y - this.player.y);
      if (en.fieldBattleId || en.id.startsWith('fbattle_')) {
        const fb = en.fieldBattleId ? activeBattleMap.get(en.fieldBattleId) : undefined;
        if (!fb || en.state === 'dead' || dist > 2350) {
          this.world.enemies.splice(i, 1);
        }
        continue;
      }
      if (en.id.startsWith('patrol_zone_')) {
        if (en.state === 'dead' || dist > 1900) {
          this.world.enemies.splice(i, 1);
        }
        continue;
      }
      if (
        en.id.startsWith('village_patrol_') ||
        en.id.startsWith('own_gar_') ||
        en.id.startsWith('prov_gar_') ||
        en.id.startsWith('war_front_')
      ) {
        if (en.state === 'dead' || dist > 2050) {
          this.world.enemies.splice(i, 1);
        }
        continue;
      }
      if (en.id.startsWith('live_patrol_')) {
        if (en.state === 'dead' || dist > 1650) {
          this.world.enemies.splice(i, 1);
        }
        continue;
      }
      if (en.deployedGarrisonId) {
        const fg = (wp.deployedFieldGarrisons ?? []).find((g) => g.id === en.deployedGarrisonId);
        if (!fg || fg.soldiers <= 0 || en.state === 'dead' || dist > 1950) {
          this.world.enemies.splice(i, 1);
        }
        continue;
      }
      if (en.borderTerritoryId) {
        const bt = borderMap.get(en.borderTerritoryId);
        const ownerChanged =
          !bt ||
          (bt.ownerId === 'player_kingdom' && !en.isPlayerGarrison) ||
          (bt.ownerId === 'monsters' && (en.isPlayerGarrison || Boolean(en.kingdomId))) ||
          (bt.ownerId !== 'player_kingdom' &&
            bt.ownerId !== 'monsters' &&
            (en.isPlayerGarrison || en.kingdomId !== bt.ownerId));
        if (en.state === 'dead' || dist > 1950 || ownerChanged || (bt && getEffectiveBtGarrison(bt) <= 0)) {
          this.world.enemies.splice(i, 1);
        }
        continue;
      }
      if (en.id.startsWith('fsiege_def_') || en.id.startsWith('garrison_wave_')) {
        if (!fSiege || en.kingdomId !== fSiege.realmId || en.state === 'dead' || dist > 1950) {
          this.world.enemies.splice(i, 1);
        }
        continue;
      }
      if (en.id.startsWith('siege_ally_')) {
        if (!fSiege || en.state === 'dead' || dist > 1950) {
          this.world.enemies.splice(i, 1);
        }
        continue;
      }
      if (en.id.startsWith('siege_')) {
        if (!siege || en.state === 'dead' || dist > 1950) {
          this.world.enemies.splice(i, 1);
        }
        continue;
      }
      if (en.expeditionId) {
        const exp = activeExpMap.get(en.expeditionId);
        if (!exp || en.state === 'dead' || dist > 2050) {
          this.world.enemies.splice(i, 1);
        }
        continue;
      }
      if (
        (en.id.startsWith('spont_dark_') || en.id.startsWith('sv_raid_') || en.id.startsWith('msum_')) &&
        (en.state === 'dead' || dist > 1900)
      ) {
        this.world.enemies.splice(i, 1);
      }
    }

    // Materialize Active Garrison Sorties Pouring Out of Barracks/Keep + Kingdom Ruler Boss during an active city siege!
    if (fSiege) {
      const fMeta = POLITY_META[fSiege.realmId];
      const fCx = fMeta.capitalTx * TILE_SIZE;
      const fCy = fMeta.capitalTy * TILE_SIZE;
      const distToCap = Math.hypot(fCx - this.player.x, fCy - this.player.y);
      const maxEngageDist = fSiege.realmId === 'svetlohrad' ? 5400 : 1850;
      if (distToCap <= maxEngageDist) {
        const barracksBld = this.world.buildings.find(
          (b) =>
            b.foreignRealmId === fSiege.realmId &&
            b.foreignBuildingKind === 'barracks' &&
            (b.healthPct ?? 100) > 0
        );
        const keepBld = this.world.buildings.find(
          (b) => b.foreignRealmId === fSiege.realmId && b.foreignBuildingKind === 'palace'
        );
        const gateBld = this.world.buildings.find(
          (b) => b.foreignRealmId === fSiege.realmId && b.foreignBuildingKind === 'gate'
        );

        const curDefs = this.world.enemies.filter(
          (e) =>
            e.state !== 'dead' &&
            (e.id.startsWith('fsiege_def_') || e.id.startsWith('garrison_wave_'))
        );
        const waveCap = fSiege.isGreatSiege
          ? barracksBld
            ? this.settings.powerSaver
              ? 8
              : 13
            : this.settings.powerSaver
              ? 5
              : 8
          : barracksBld
            ? this.settings.powerSaver
              ? 6
              : 9
            : this.settings.powerSaver
              ? 3
              : 5;
        const desiredDefs = Math.min(fSiege.defendersRemaining, waveCap);
        if (curDefs.length < desiredDefs) {
          const [mKind, rKind] = this.getFactionSoldierKinds(fSiege.realmId);
          const eliteKind = fMeta.troopKinds[2];
          const spawnDoors = [
            barracksBld ? { x: barracksBld.x, y: barracksBld.y + barracksBld.h * 0.44 + 18, label: 'Kasárna' } : null,
            keepBld ? { x: keepBld.x, y: keepBld.y + keepBld.h * 0.44 + 22, label: 'Hlavní tvrz' } : null,
            gateBld ? { x: gateBld.x, y: gateBld.y - 34, label: 'Brána' } : null,
          ].filter(Boolean) as { x: number; y: number; label: string }[];
          const fallbackDoor = { x: fCx, y: fCy + 32, label: fMeta.capitalName };

          let spawnedInWave = 0;
          for (let s = curDefs.length; s < desiredDefs; s++) {
            const door = spawnDoors.length > 0 ? spawnDoors[s % spawnDoors.length] : fallbackDoor;
            const spot = this.findOpenFormationSpot(door.x, door.y, s, desiredDefs);
            const chosenKind = s % 4 === 3 ? eliteKind : s % 3 === 1 ? rKind : mKind;
            const defUnit = makeEnemyEntity(
              `garrison_wave_${fSiege.realmId}_${Date.now()}_${s}`,
              chosenKind,
              spot.x,
              spot.y,
              {
                alignment: fMeta.category,
                kingdomId: fSiege.realmId,
              }
            );
            const wScale = getWorldPowerScale(this.player.worldIndex ?? 0);
            const wDmgScale = (this.player.worldIndex ?? 0) >= 2 ? 6.0 : (this.player.worldIndex ?? 0) === 1 ? 3.2 : 1.0;
            defUnit.provoked = true;
            defUnit.isWallDefender = false;
            defUnit.state = 'chase';
            defUnit.aggroRange = 1200;
            defUnit.level = Math.max(16, fMeta.unitTier * 10, Math.min(120, this.player.level)) + ((this.player.worldIndex ?? 0) === 1 ? 35 : (this.player.worldIndex ?? 0) >= 2 ? 75 : 0);
            if (wScale > 1) {
              defUnit.maxHp = Math.round(defUnit.maxHp * wScale);
              defUnit.hp = defUnit.maxHp;
              defUnit.dmg = Math.round(defUnit.dmg * wDmgScale);
            }
            defUnit.factionBannerLabel = `${fSiege.isGreatSiege ? '⚔ ' : ''}Obránce (${fMeta.shortName})`;
            this.world.enemies.push(defUnit);
            this.spawnParticles(spot.x, spot.y, fMeta.accentColor, 8, 70, 'hit');
            spawnedInWave++;
          }
          if (spawnedInWave > 0) {
            const shoutDoor = spawnDoors[0] ?? fallbackDoor;
            this.addFloatingText(
              shoutDoor.x,
              shoutDoor.y - 34,
              `${fSiege.isGreatSiege ? 'VELKÝ VÝPAD POSÁDKY' : 'POPLACH! Výpad posádky'} (+${spawnedInWave})!`,
              '#f87171',
              13
            );
          }
        }

        // Materialize Allied Coalition Reinforcements storming the enemy capital alongside the player!
        const alliedPool = fSiege.alliedReinforcements ?? 0;
        if (alliedPool > 0) {
          const allyPrefix = `siege_ally_${fSiege.realmId}_`;
          const curAllies = this.world.enemies.filter(
            (e) => e.state !== 'dead' && e.id.startsWith(allyPrefix)
          );
          const allyCap = this.settings.powerSaver ? 5 : 9;
          const desiredAllies = Math.min(alliedPool, allyCap);
          if (curAllies.length < desiredAllies) {
            const alliedRealms = fSiege.alliedRealmsJoined ?? [];
            for (let a = curAllies.length; a < desiredAllies; a++) {
              const allyRealmId = alliedRealms.length > 0 ? alliedRealms[a % alliedRealms.length] : null;
              const spot = this.findOpenFormationSpot(this.player.x, this.player.y + 42, a, desiredAllies);
              let chosenKind: EnemyKind = a % 3 === 2 ? 'royal_crossbowman' : 'sun_paladin';
              let allyName = 'Spojenecký bojovník';
              if (allyRealmId) {
                const [am, ar] = this.getFactionSoldierKinds(allyRealmId);
                chosenKind = a % 3 === 2 ? ar : am;
                allyName = `Spojenec (${POLITY_META[allyRealmId].shortName})`;
              }
              const allyUnit = makeEnemyEntity(`${allyPrefix}${Date.now()}_${a}`, chosenKind, spot.x, spot.y, {
                alignment: allyRealmId ? POLITY_META[allyRealmId].category : 'good',
                customName: allyName,
              });
              allyUnit.isPlayerGarrison = true;
              allyUnit.isAlliedSiegeAid = true;
              allyUnit.level = Math.max(20, this.player.level);
              allyUnit.maxHp = Math.round(240 + allyUnit.level * 28);
              allyUnit.hp = allyUnit.maxHp;
              allyUnit.dmg = Math.round(22 + allyUnit.level * 2.8);
              allyUnit.aggroRange = 950;
              allyUnit.factionBannerLabel = `⚔ ${allyName}`;
              this.world.enemies.push(allyUnit);
              this.spawnParticles(spot.x, spot.y, '#38bdf8', 7, 65, 'spell');
            }
          }
        }

        const keepHp = keepBld?.healthPct ?? 100;
        const bldProg = getForeignStrongholdDestructionProgress(wp, fSiege.realmId);
        if (
          !fSiege.rulerSpawned &&
          !fSiege.rulerSlain &&
          !getPolityRulerStatus(this.player, fSiege.realmId).kingSlain &&
          (keepHp < 98 ||
            bldProg.destroyedBuildings >= 1 ||
            fSiege.defendersRemaining <= Math.max(4, Math.floor(fSiege.initialDefenders * 0.55)) ||
            distToCap <= 360)
        ) {
          this.spawnKingdomRulerBoss(fSiege.realmId);
        }
      }
    }

    // Materialize visible marching/fighting soldiers for nearby WorldExpeditions (#41) — snapped to open ground!
    for (const exp of activeExpMap.values()) {
      if (
        Math.hypot(exp.currentTx * TILE_SIZE - this.player.x, exp.currentTy * TILE_SIZE - this.player.y) >
        2250
      ) {
        continue;
      }
      const openExpTile = findNearestOpenOverworldTile(exp.currentTx, exp.currentTy, 18);
      const exPx = openExpTile.tx * TILE_SIZE + 16;
      const eyPx = openExpTile.ty * TILE_SIZE + 16;
      const dist = Math.hypot(exPx - this.player.x, eyPx - this.player.y);
      if (dist > 1650) continue;

      const isMineExp = isPlayerOwnedRealm(wp, exp.ownerId);
      const expBanner = `${isMineExp ? '[TVÁ HLÍDKA] ' : ''}${POLITY_META[exp.ownerId].shortName} (${exp.troops})`;
      const existing = this.world.enemies.filter((e) => e.state !== 'dead' && e.expeditionId === exp.id);
      for (let idx = 0; idx < existing.length; idx++) {
        const u = existing[idx];
        const ang = (idx / Math.max(1, existing.length)) * Math.PI * 2;
        u.spawnX = exPx + Math.cos(ang) * 38;
        u.spawnY = eyPx + Math.sin(ang) * 38;
        u.factionBannerLabel = expBanner;
      }
      const desired = Math.min(
        exp.troops,
        this.settings.powerSaver ? 4 : Math.min(7, Math.max(3, Math.ceil(exp.troops / 4)))
      );
      if (existing.length < desired) {
        const [meleeKind, rangedKind] = this.getFactionSoldierKinds(exp.ownerId);
        const cat = POLITY_META[exp.ownerId].category;
        for (let s = existing.length; s < desired; s++) {
          const spot = this.findOpenFormationSpot(exPx, eyPx, s, desired);
          const kind = s % 3 === 2 ? rangedKind : meleeKind;
          const unit = makeEnemyEntity(`expu_${exp.id}_${Date.now()}_${s}`, kind, spot.x, spot.y, {
            alignment: cat,
            kingdomId: exp.ownerId,
          });
          unit.temperament = isMineExp || cat === 'neutral' ? 'neutral' : 'hostile';
          unit.expeditionId = exp.id;
          unit.aggroRange = 280;
          unit.factionBannerLabel = expBanner;
          unit.level = Math.max(18, Math.min(85, this.player.level));
          this.world.enemies.push(unit);
        }
      }
    }

    // Materialize Live Multi-Army Field Battles directly in the overworld so armies physically clash & player can join!
    for (const fb of activeBattleMap.values()) {
      if (Math.hypot(fb.tx * TILE_SIZE - this.player.x, fb.ty * TILE_SIZE - this.player.y) > 2650) {
        continue;
      }
      const openBattleTile = findNearestOpenOverworldTile(fb.tx, fb.ty, 22);
      const bx = openBattleTile.tx * TILE_SIZE + 16;
      const by = openBattleTile.ty * TILE_SIZE + 16;
      const dist = Math.hypot(bx - this.player.x, by - this.player.y);
      if (dist > 1950) continue;

      const isCentury = Boolean(fb.isCenturyBattle);
      const maxPerSide = isCentury
        ? this.settings.powerSaver
          ? 7
          : 12
        : this.settings.powerSaver
          ? 5
          : 7;
      const lineSpread = isCentury ? 76 : 54;

      // Side A soldiers
      const existingA = this.world.enemies.filter(
        (e) => e.state !== 'dead' && e.fieldBattleId === fb.id && e.fieldBattleSide === 'A'
      );
      const metaA = POLITY_META[fb.sideAId];
      const mineA = isPlayerOwnedRealm(wp, fb.sideAId);
      const bannerA = `${isCentury ? '★ ' : ''}${mineA ? '[TVÉ] ' : ''}⚔ ${metaA.shortName} (${fb.sideATroops})`;
      for (const u of existingA) {
        u.spawnX = bx - lineSpread;
        u.spawnY = by;
        u.factionBannerLabel = bannerA;
      }
      const desiredA = Math.min(fb.sideATroops, maxPerSide);
      if (existingA.length < desiredA) {
        const [mKindA, rKindA] = this.getFactionSoldierKinds(fb.sideAId);
        const eliteA = metaA.troopKinds[2];
        for (let s = existingA.length; s < desiredA; s++) {
          const spot = this.findOpenFormationSpot(bx - (lineSpread + 2), by, s, desiredA);
          const kind = isCentury && s % 4 === 3 ? eliteA : s % 3 === 2 ? rKindA : mKindA;
          const unit = makeEnemyEntity(`fbattle_${fb.id}_A_${Date.now()}_${s}`, kind, spot.x, spot.y, {
            alignment: metaA.category,
            kingdomId: fb.sideAId,
            isChampion: isCentury && s % 5 === 4,
          });
          unit.fieldBattleId = fb.id;
          unit.fieldBattleSide = 'A';
          unit.temperament = mineA || metaA.category === 'neutral' ? 'neutral' : 'hostile';
          unit.aggroRange = isCentury ? 420 : 320;
          unit.level = Math.max(18, metaA.unitTier * 9, Math.min(85, this.player.level));
          unit.factionBannerLabel = bannerA;
          this.world.enemies.push(unit);
        }
      }

      // Side B soldiers (or raiding monster horde)
      const existingB = this.world.enemies.filter(
        (e) => e.state !== 'dead' && e.fieldBattleId === fb.id && e.fieldBattleSide === 'B'
      );
      const isMonstersB = fb.sideBId === 'monsters';
      const metaB = isMonstersB ? null : POLITY_META[fb.sideBId as KingdomRealmId];
      const mineB = !isMonstersB && isPlayerOwnedRealm(wp, fb.sideBId as KingdomRealmId);
      const labelB = isMonstersB
        ? `${isCentury ? '★ ' : ''}⚔ Horda příšer (${fb.sideBTroops})`
        : `${isCentury ? '★ ' : ''}${mineB ? '[TVÉ] ' : ''}⚔ ${metaB!.shortName} (${fb.sideBTroops})`;
      for (const u of existingB) {
        u.spawnX = bx + lineSpread;
        u.spawnY = by;
        u.factionBannerLabel = labelB;
      }
      const desiredB = Math.min(fb.sideBTroops, maxPerSide);
      if (existingB.length < desiredB) {
        const [mKindB, rKindB]: [EnemyKind, EnemyKind] = isMonstersB
          ? ['hellhound', 'skeleton_archer']
          : this.getFactionSoldierKinds(fb.sideBId as KingdomRealmId);
        const eliteB: EnemyKind = isMonstersB ? 'ash_colossus' : metaB!.troopKinds[2];
        for (let s = existingB.length; s < desiredB; s++) {
          const spot = this.findOpenFormationSpot(bx + (lineSpread + 2), by, s, desiredB);
          const kind = isCentury && s % 4 === 3 ? eliteB : s % 3 === 2 ? rKindB : mKindB;
          const unit = makeEnemyEntity(
            `fbattle_${fb.id}_B_${Date.now()}_${s}`,
            kind,
            spot.x,
            spot.y,
            isMonstersB
              ? { alignment: 'evil', isChampion: isCentury && s % 5 === 4 }
              : {
                  alignment: metaB!.category,
                  kingdomId: fb.sideBId as KingdomRealmId,
                  isChampion: isCentury && s % 5 === 4,
                }
          );
          unit.fieldBattleId = fb.id;
          unit.fieldBattleSide = 'B';
          unit.temperament = mineB || metaB?.category === 'neutral' ? 'neutral' : 'hostile';
          unit.aggroRange = isCentury ? 420 : 320;
          unit.level = Math.max(18, (metaB?.unitTier ?? 2) * 9, Math.min(85, this.player.level));
          unit.factionBannerLabel = labelB;
          this.world.enemies.push(unit);
        }
      }
    }

    // Materialize Approximate Foreign & Player Crown Patrol Zones shown on the live Political Map!
    for (const zone of activePatrolZoneMap.values()) {
      if (Math.hypot(zone.tx * TILE_SIZE - this.player.x, zone.ty * TILE_SIZE - this.player.y) > 2100) {
        continue;
      }
      const openZoneTile = findNearestOpenOverworldTile(zone.tx, zone.ty, 18);
      const zx = openZoneTile.tx * TILE_SIZE + 16;
      const zy = openZoneTile.ty * TILE_SIZE + 16;
      const dist = Math.hypot(zx - this.player.x, zy - this.player.y);
      if (dist > 1500) continue;

      const prefix = `patrol_zone_${zone.id}_`;
      const existing = this.world.enemies.filter((e) => e.state !== 'dead' && e.id.startsWith(prefix));
      const meta = POLITY_META[zone.realmId];
      const banner = `${zone.isPlayerProvince || zone.isPlayerCrownPatrol ? '[TVÁ HLÍDKA] ' : ''}${zone.label} (~${zone.approxTroops})`;
      for (let idx = 0; idx < existing.length; idx++) {
        const u = existing[idx];
        const ang = (idx / Math.max(1, existing.length)) * Math.PI * 2;
        u.spawnX = zx + Math.cos(ang) * 44;
        u.spawnY = zy + Math.sin(ang) * 44;
        u.factionBannerLabel = banner;
      }
      const desired = Math.min(zone.approxTroops, this.settings.powerSaver ? 3 : 4);
      if (existing.length < desired) {
        const [mKind, rKind] = this.getFactionSoldierKinds(zone.realmId);
        for (let s = existing.length; s < desired; s++) {
          const spot = this.findOpenFormationSpot(zx, zy, s, desired);
          if (zone.isPlayerCrownPatrol) {
            const pGuard = this.createPlayerPatrolGuard(
              `${prefix}${Date.now()}_${s}`,
              spot.x,
              spot.y,
              s,
              banner,
              'Pohraniční hlídka koruny'
            );
            this.world.enemies.push(pGuard);
          } else {
            const kind = s % 2 === 1 ? rKind : mKind;
            const unit = makeEnemyEntity(`${prefix}${Date.now()}_${s}`, kind, spot.x, spot.y, {
              alignment: meta.category,
              kingdomId: zone.realmId,
            });
            unit.temperament = 'neutral';
            unit.aggroRange = 225;
            unit.level = Math.max(16, meta.unitTier * 8, Math.min(82, this.player.level));
            unit.factionBannerLabel = banner;
            this.world.enemies.push(unit);
          }
        }
      }
    }

    // Materialize Player's Own Kingdom Garrison in BOTH Peacetime (patrolling courtyard & gates) and Active Siege!
    if (this.player.ownKingdom?.owned) {
      const cx = ownPlot.tx * TILE_SIZE;
      const cy = ownPlot.ty * TILE_SIZE;
      const distToOwnPlot = Math.hypot(cx - this.player.x, cy - this.player.y);

      if (siege && distToOwnPlot <= 1650) {
        const maxVisCap = this.settings.powerSaver ? 5 : 7;

        // 1. Attacking force around parcel perimeter
        const atkUnits = this.world.enemies.filter((e) => e.state !== 'dead' && e.id.startsWith('siege_atk_'));
        const desiredAtk = Math.min(siege.remainingAttackers, maxVisCap);
        if (atkUnits.length < desiredAtk) {
          const [mKind, rKind] = this.getFactionSoldierKinds(siege.attackerId);
          const atkCat = POLITY_META[siege.attackerId].category;
          for (let s = atkUnits.length; s < desiredAtk; s++) {
            const ang = (s / Math.max(1, desiredAtk)) * Math.PI * 2 + 0.4;
            const spot = this.findOpenFormationSpot(
              cx + Math.cos(ang) * 245,
              cy + Math.sin(ang) * 205,
              s,
              desiredAtk
            );
            const raider = makeEnemyEntity(`siege_atk_${Date.now()}_${s}`, s % 3 === 2 ? rKind : mKind, spot.x, spot.y, {
              alignment: atkCat,
              kingdomId: siege.attackerId,
            });
            raider.provoked = true;
            raider.aggroRange = 540;
            raider.factionBannerLabel = `Útočník ${POLITY_META[siege.attackerId].shortName}`;
            this.world.enemies.push(raider);
          }
        }

        // 2. Player's Own Kingdom Garrison obeying tactical order
        const order = this.player.ownKingdom.garrisonOrder ?? 'defend_walls';
        const garUnits = this.world.enemies.filter(
          (e) => e.state !== 'dead' && e.isPlayerGarrison && (e.id.startsWith('siege_gar_') || e.id.startsWith('own_gar_'))
        );
        const ringRadius = order === 'protect_keep' ? 76 : order === 'sally_forth' ? 215 : 165;
        garUnits.forEach((g, idx) => {
          const ang = (idx / Math.max(1, garUnits.length)) * Math.PI * 2;
          g.spawnX = cx + Math.cos(ang) * ringRadius;
          g.spawnY = cy + Math.sin(ang) * ringRadius;
        });
        // True permadeath: only spawn as many defenders as actually remain alive (no free respawn floor!)
        const desiredGar = Math.min(Math.max(0, siege.remainingDefenders), maxVisCap);
        if (garUnits.length < desiredGar) {
          for (let s = garUnits.length; s < desiredGar; s++) {
            const ang = (s / Math.max(1, desiredGar)) * Math.PI * 2;
            const spot = this.findOpenFormationSpot(
              cx + Math.cos(ang) * ringRadius,
              cy + Math.sin(ang) * ringRadius,
              s,
              desiredGar
            );
            const guard = this.createPlayerPatrolGuard(
              `siege_gar_${Date.now()}_${s}`,
              spot.x,
              spot.y,
              s,
              `[TVÁ POSÁDKA] Obrana ${this.player.ownKingdom.name}`,
              'Hradní obránce'
            );
            this.world.enemies.push(guard);
          }
        }

        // 3. Dark Ally Battle Aid (#48 & #52)
        if (siege.darkAllyFactionId && (siege.darkAllyWarriorsRemaining ?? 0) > 0) {
          const allyId = siege.darkAllyFactionId;
          const darkUnits = this.world.enemies.filter((e) => e.state !== 'dead' && e.isDarkAllyAid);
          const desiredDark = Math.min(siege.darkAllyWarriorsRemaining ?? 0, 5);
          if (darkUnits.length < desiredDark && !hasShortTermFactionAggro(this.player, allyId)) {
            const [dMelee, dAlt] = this.getFactionSoldierKinds(allyId);
            for (let s = darkUnits.length; s < desiredDark; s++) {
              const ang = (s / Math.max(1, desiredDark)) * Math.PI * 2 + 1.1;
              const spot = this.findOpenFormationSpot(
                cx + Math.cos(ang) * 195,
                cy + Math.sin(ang) * 175,
                s,
                desiredDark
              );
              const ally = makeEnemyEntity(`siege_dark_${Date.now()}_${s}`, s % 2 === 0 ? dMelee : dAlt, spot.x, spot.y, {
                alignment: 'evil',
                kingdomId: allyId,
              });
              ally.isDarkAllyAid = true;
              ally.level = Math.max(38, this.player.level);
              ally.factionBannerLabel = `Pomoc: ${POLITY_META[allyId].shortName}`;
              this.world.enemies.push(ally);
            }
          }
        }
      } else if (!siege && this.player.ownKingdom.occupiedBy && distToOwnPlot <= 1650) {
        // Enemy Occupying Garrison stationed in the player's captured kingdom — kill them all to liberate it!
        const occId = this.player.ownKingdom.occupiedBy;
        const occCount = Math.max(0, this.player.ownKingdom.occupierTroops ?? 0);
        const occUnits = this.world.enemies.filter((e) => e.state !== 'dead' && e.id.startsWith('own_occ_'));
        const maxOccVis = this.settings.powerSaver ? 6 : 10;
        const desiredOcc = Math.min(maxOccVis, occCount);
        if (occUnits.length < desiredOcc) {
          const [mKind, rKind] = this.getFactionSoldierKinds(occId);
          const occCat = POLITY_META[occId].category;
          for (let s = occUnits.length; s < desiredOcc; s++) {
            const ang = (s / Math.max(1, desiredOcc)) * Math.PI * 2;
            const spot = this.findOpenFormationSpot(
              cx + Math.cos(ang) * 145,
              cy + Math.sin(ang) * 125,
              s,
              desiredOcc
            );
            const occSold = makeEnemyEntity(`own_occ_${Date.now()}_${s}`, s % 3 === 2 ? rKind : mKind, spot.x, spot.y, {
              alignment: occCat,
              kingdomId: occId,
            });
            occSold.provoked = true;
            occSold.aggroRange = 460;
            occSold.factionBannerLabel = `[OKUPANT] ${POLITY_META[occId].shortName}`;
            this.world.enemies.push(occSold);
          }
        }
      } else if (!siege && distToOwnPlot <= 1650) {
        // Peacetime Player's Own Kingdom Walking Patrols — strictly backed by real recruited castle_defense/village_guard soldiers!
        const ownGarUnits = this.world.enemies.filter((e) => e.state !== 'dead' && e.id.startsWith('own_gar_'));
        const castlePostPool = sov.postAllocations.castle_defense + sov.postAllocations.village_guard;
        const maxOwnVis = this.settings.powerSaver ? 5 : 8;
        const desiredOwnGar = castlePostPool > 0 ? Math.min(maxOwnVis, castlePostPool) : 0;
        if (ownGarUnits.length < desiredOwnGar) {
          for (let s = ownGarUnits.length; s < desiredOwnGar; s++) {
            const ang = (s / Math.max(1, desiredOwnGar)) * Math.PI * 2;
            const ringR = s % 2 === 0 ? 115 : 175;
            const spot = this.findOpenFormationSpot(
              cx + Math.cos(ang) * ringR,
              cy + Math.sin(ang) * (ringR * 0.82),
              s,
              desiredOwnGar
            );
            const guard = this.createPlayerPatrolGuard(
              `own_gar_${Date.now()}_${s}`,
              spot.x,
              spot.y,
              s,
              `[TVÁ HLÍDKA] Stráž ${this.player.ownKingdom.name}`,
              `Strážce (${this.player.ownKingdom.name})`
            );
            this.world.enemies.push(guard);
          }
        }
      }
    }

    // Materialize Physical Raiders for active Player Border Village Raids & Conquered City Counter-Sieges!
    for (const exp of wp.expeditions) {
      if (exp.troops <= 0 || exp.status === 'returning') continue;
      if (exp.goal !== 'raid_player_territory' && exp.goal !== 'retake_player_city') continue;
      if (exp.progress < 0.45 && exp.status !== 'engaging') continue;
      const rx = exp.toTx * TILE_SIZE + 16;
      const ry = exp.toTy * TILE_SIZE + 16;
      if (Math.hypot(rx - this.player.x, ry - this.player.y) > 1500) continue;

      const existing = this.world.enemies.filter((e) => e.state !== 'dead' && e.expeditionId === exp.id);
      const visCap = this.settings.powerSaver ? 5 : 8;
      const desired = Math.min(visCap, exp.troops);
      if (existing.length < desired) {
        const [mKind, rKind] = this.getFactionSoldierKinds(exp.ownerId);
        const attCat = POLITY_META[exp.ownerId].category;
        for (let s = existing.length; s < desired; s++) {
          const ang = (s / Math.max(1, desired)) * Math.PI * 2;
          const spot = this.findOpenFormationSpot(
            rx + Math.cos(ang) * 190,
            ry + Math.sin(ang) * 170,
            s,
            desired
          );
          const raider = makeEnemyEntity(`hold_raid_${exp.id}_${s}_${Date.now()}`, s % 3 === 2 ? rKind : mKind, spot.x, spot.y, {
            alignment: attCat,
            kingdomId: exp.ownerId,
          });
          raider.expeditionId = exp.id;
          raider.provoked = true;
          raider.aggroRange = 520;
          raider.factionBannerLabel = `Nájezdník ${POLITY_META[exp.ownerId].shortName}`;
          this.world.enemies.push(raider);
        }
      }
    }

    // Materialize Visible Walking Player Patrols in Villages & Towns (SETTLEMENTS: Javorov, Borový Dvůr, Stříbrobrod, Podskalí, Vesperhrad, Světlohrad)!
    if (
      this.player.ownKingdom?.owned ||
      totalPlayerSoldiers > 0 ||
      ALL_POLITY_IDS.some((rId) => isPlayerOwnedRealm(wp, rId))
    ) {
      for (const s of SETTLEMENTS) {
        const sxCenter = s.tx * TILE_SIZE + 16;
        const syCenter = (s.ty + 2) * TILE_SIZE + 16;
        if (Math.hypot(sxCenter - this.player.x, syCenter - this.player.y) > 1550) continue;

        const homeRealm: KingdomRealmId = s.id === 'svetlohrad' ? 'svetlohrad' : 'lumeria';
        const conqueredByPlayer = isPlayerOwnedRealm(wp, homeRealm);
        const peacefulPartner =
          !isAtWarWithPlayer(this.player, homeRealm) &&
          !hasShortTermFactionAggro(this.player, homeRealm) &&
          getKingdomRep(this.player, homeRealm) > -25;
        if (!conqueredByPlayer && !peacefulPartner) continue;

        const vPrefix = `village_patrol_${s.id}_`;
        const curPatrols = this.world.enemies.filter((e) => e.state !== 'dead' && e.id.startsWith(vPrefix));
        const villageGuardAlloc =
          sov.postAllocations.village_guard + sov.postAllocations.border_patrols;
        // True permadeath: only patrol settlements with real purchased & assigned guards!
        const desiredVillageGuards =
          villageGuardAlloc > 0
            ? Math.min(this.settings.powerSaver ? 3 : 5, villageGuardAlloc)
            : 0;
        if (curPatrols.length < desiredVillageGuards) {
          for (let k = curPatrols.length; k < desiredVillageGuards; k++) {
            const ang = (k / Math.max(1, desiredVillageGuards)) * Math.PI * 2 + 0.5;
            const anchorX = sxCenter + Math.cos(ang) * 95;
            const anchorY = syCenter + Math.sin(ang) * 76;
            const spot = this.findOpenFormationSpot(anchorX, anchorY, k, desiredVillageGuards);
            const vGuard = this.createPlayerPatrolGuard(
              `${vPrefix}${Date.now()}_${k}`,
              spot.x,
              spot.y,
              k,
              `[TVÁ HLÍDKA] Hlídka v osadě ${s.name}`,
              `Hlídka (${s.name})`
            );
            this.world.enemies.push(vGuard);
          }
        }
      }
    }

    // Materialize Conquered Kingdom Provincial Garrisons ([TVÁ HLÍDKA]) & Active War Front Vanguards at Warring Capitals!
    for (const rId of ALL_POLITY_IDS) {
      const meta = POLITY_META[rId];
      const capX = meta.capitalTx * TILE_SIZE + 16;
      const capY = meta.capitalTy * TILE_SIZE + 16;
      const distCap = Math.hypot(capX - this.player.x, capY - this.player.y);
      if (distCap > 1850) continue;

      if (isPlayerOwnedRealm(wp, rId)) {
        // Relabel any existing static/chunk guards of this conquered kingdom to clearly wear the player's crown banner!
        for (const en of this.nearbyLivingActors) {
          if (en.kingdomId === rId && !en.provoked && !en.fieldBattleId && !en.expeditionId) {
            en.temperament = 'neutral';
            en.factionBannerLabel = `[TVÁ HLÍDKA] Provinční stráž (${meta.shortName})`;
          }
        }
        const pPrefix = `prov_gar_${rId}_`;
        const existingProv = this.world.enemies.filter((e) => e.state !== 'dead' && e.id.startsWith(pPrefix));
        const occ = wp.occupiedCities?.[rId];
        const actualProvPool = Math.max(0, occ?.garrisonAssigned ?? wp.polities[rId].garrison ?? 0);
        const desiredProv =
          actualProvPool > 0
            ? Math.min(this.settings.powerSaver ? 4 : 6, actualProvPool)
            : 0;
        if (existingProv.length < desiredProv) {
          for (let k = existingProv.length; k < desiredProv; k++) {
            const ang = (k / Math.max(1, desiredProv)) * Math.PI * 2 + 0.25;
            const ring = k % 2 === 0 ? 96 : 165;
            const spot = this.findOpenFormationSpot(
              capX + Math.cos(ang) * ring,
              capY + 48 + Math.sin(ang) * (ring * 0.8),
              k,
              desiredProv
            );
            const pGuard = this.createPlayerPatrolGuard(
              `${pPrefix}${Date.now()}_${k}`,
              spot.x,
              spot.y,
              k,
              `[TVÁ HLÍDKA] Posádka ${meta.capitalName}`,
              `Posádka (${meta.shortName})`
            );
            this.world.enemies.push(pGuard);
          }
        }
      } else if (!isKingdomKingSlain(this.player, rId) && fSiege?.realmId !== rId) {
        // Unconquered foreign stronghold: if at war (with player OR an AI rival), mobilize an active War Front outside the gates!
        const atWarWithPlayer = isAtWarWithPlayer(this.player, rId);
        const aiWarRivals = ALL_POLITY_IDS.filter(
          (oId) =>
            oId !== rId &&
            !areRealmsUnderSameCrown(wp, rId, oId) &&
            !POLITY_META[oId].safeNeutralZone &&
            !meta.safeNeutralZone &&
            getDiplomaticTreaty(wp, rId, oId) === 'war' &&
            wp.polities[oId].mainArmy + wp.polities[oId].borderPatrols >= 6
        );
        if (atWarWithPlayer || aiWarRivals.length > 0) {
          const frontX = capX;
          const frontY = capY + 260;
          const wScale = getWorldPowerScale(this.player.worldIndex ?? 0);
          const wDmgScale = (this.player.worldIndex ?? 0) >= 2 ? 6.0 : (this.player.worldIndex ?? 0) === 1 ? 3.2 : 1.0;
          const wLvlAdd = (this.player.worldIndex ?? 0) >= 2 ? 75 : (this.player.worldIndex ?? 0) === 1 ? 35 : 0;
          const wDefPrefix = `war_front_def_${rId}_`;
          const curDef = this.world.enemies.filter((e) => e.state !== 'dead' && e.id.startsWith(wDefPrefix));
          const desiredDef = Math.min(wp.polities[rId].garrison + wp.polities[rId].borderPatrols, this.settings.powerSaver ? 4 : 5);
          if (curDef.length < desiredDef) {
            const [mK, rK] = this.getFactionSoldierKinds(rId);
            for (let k = curDef.length; k < desiredDef; k++) {
              const spot = this.findOpenFormationSpot(frontX - 42, frontY, k, desiredDef);
              const u = makeEnemyEntity(`${wDefPrefix}${Date.now()}_${k}`, k % 3 === 2 ? rK : mK, spot.x, spot.y, {
                alignment: meta.category,
                kingdomId: rId,
              });
              u.aggroRange = atWarWithPlayer ? 420 : 280;
              u.temperament = meta.category === 'neutral' && !atWarWithPlayer ? 'neutral' : 'hostile';
              u.level = Math.max(18, meta.unitTier * 10, Math.min(85, this.player.level)) + wLvlAdd;
              if (wScale > 1) {
                u.maxHp = Math.round(u.maxHp * wScale);
                u.hp = u.maxHp;
                u.dmg = Math.round(u.dmg * wDmgScale);
              }
              u.factionBannerLabel = `⚔ Válečná obrana (${meta.shortName})`;
              this.world.enemies.push(u);
            }
          }

          // If an AI rival is actively at war with this stronghold and no fieldBattle is right here, spawn clashing rival attackers!
          const hasNearbyFieldBattle = Array.from(activeBattleMap.values()).some(
            (fb) => Math.hypot(fb.tx * TILE_SIZE - frontX, fb.ty * TILE_SIZE - frontY) < 980
          );
          if (aiWarRivals.length > 0 && !hasNearbyFieldBattle) {
            const rivalId = aiWarRivals[0];
            const rivalMeta = POLITY_META[rivalId];
            const wAtkPrefix = `war_front_atk_${rId}_${rivalId}_`;
            const curAtk = this.world.enemies.filter((e) => e.state !== 'dead' && e.id.startsWith(wAtkPrefix));
            const desiredAtk = this.settings.powerSaver ? 3 : 4;
            if (curAtk.length < desiredAtk) {
              const [mA, rA] = this.getFactionSoldierKinds(rivalId);
              for (let k = curAtk.length; k < desiredAtk; k++) {
                const spot = this.findOpenFormationSpot(frontX + 64, frontY + 24, k, desiredAtk);
                const raider = makeEnemyEntity(`${wAtkPrefix}${Date.now()}_${k}`, k % 2 === 1 ? rA : mA, spot.x, spot.y, {
                  alignment: rivalMeta.category,
                  kingdomId: rivalId,
                });
                raider.aggroRange = 320;
                raider.temperament = isPlayerOwnedRealm(wp, rivalId) ? 'neutral' : 'hostile';
                raider.level = Math.max(18, rivalMeta.unitTier * 10, Math.min(85, this.player.level)) + wLvlAdd;
                if (wScale > 1) {
                  raider.maxHp = Math.round(raider.maxHp * wScale);
                  raider.hp = raider.maxHp;
                  raider.dmg = Math.round(raider.dmg * wDmgScale);
                }
                raider.factionBannerLabel = `${isPlayerOwnedRealm(wp, rivalId) ? '[TVÉ] ' : ''}⚔ Útok ${rivalMeta.shortName}`;
                this.world.enemies.push(raider);
              }
            }
          }
        }
      }
    }

    // Betrayed Former Chivalric Knights: If player betrays Lumeria or Světlohrad, hired Knights Guild companions turn against the player!
    if (
      (this.player.hiredKnights?.length ?? 0) > 0 &&
      (isAtWarWithPlayer(this.player, 'lumeria') ||
        isAtWarWithPlayer(this.player, 'svetlohrad') ||
        getKingdomRep(this.player, 'lumeria') <= -45 ||
        getKingdomRep(this.player, 'svetlohrad') <= -45 ||
        (this.player.karma ?? 0) <= -65)
    ) {
      const stats = this.getStats();
      for (const hk of this.player.hiredKnights ?? []) {
        const def = KNIGHT_DEFS.find((d) => d.id === hk.knightId);
        if (!def) continue;
        const kx = hk.x ?? this.player.x + 36;
        const ky = hk.y ?? this.player.y + 24;
        const kKind: EnemyKind = def.heroClass === 'warrior' ? 'sun_paladin' : 'royal_crossbowman';
        const rebel = makeEnemyEntity(`betrayed_${hk.knightId}_${Date.now()}`, kKind, kx, ky, {
          alignment: 'good',
          kingdomId: 'lumeria',
          customName: `${def.name} (Zrazený spojenec)`,
        });
        const kMax = this.getKnightMaxHp(def);
        rebel.maxHp = kMax;
        rebel.hp = Math.max(60, hk.hp || kMax);
        rebel.dmg = Math.max(26, Math.round(stats.dmg * def.dmgMult * 0.85));
        rebel.level = Math.max(25, this.player.level);
        rebel.provoked = true;
        rebel.isBetrayedFormerKnight = true;
        rebel.aggroRange = 520;
        rebel.factionBannerLabel = 'Zrazený spojenec';
        this.world.enemies.push(rebel);
      }
      this.player.hiredKnights = [];
      this.knightAttackTimers.clear();
      this.callbacks.onToast(
        'ZRADA! Tví najatí rytíři z Cechu odmítli sloužit nepříteli koruny a obrátili zbraně proti tobě!',
        'danger'
      );
      this.pushCombatLog('Najatí rytíři tě opustili kvůli zradě království a zaútočili na tebe!', 'hurt');
      this.callbacks.onHudSync();
    }

    // Materialize Nearby Conquerable Border Territory Garrisons (Villages, Watchtowers, Forts & Claimed Posts!)
    const maxBtVis = this.settings.powerSaver ? 4 : 6;
    for (const bt of borderMap.values()) {
      const effectiveGarrison = getEffectiveBtGarrison(bt);
      if (effectiveGarrison <= 0) continue;
      const bx = bt.tx * TILE_SIZE + 16;
      const by = bt.ty * TILE_SIZE + 16;
      if (Math.hypot(bx - this.player.x, by - this.player.y) > 1550) continue;

      const curUnits = this.world.enemies.filter(
        (e) => e.state !== 'dead' && e.borderTerritoryId === bt.id
      );
      const desired = Math.min(effectiveGarrison, maxBtVis);
      if (curUnits.length > desired) {
        let rem = curUnits.length - desired;
        for (let i = this.world.enemies.length - 1; i >= 0 && rem > 0; i--) {
          if (this.world.enemies[i].borderTerritoryId === bt.id) {
            this.world.enemies.splice(i, 1);
            rem--;
          }
        }
      } else if (curUnits.length < desired) {
        const isMine = bt.ownerId === 'player_kingdom';
        const isMonsters = bt.ownerId === 'monsters';
        const hasChampionAlive = curUnits.some((u) => u.isChampion);
        for (let s = curUnits.length; s < desired; s++) {
          const spot = this.findOpenFormationSpot(bx, by + 24, s, desired);
          if (isMine) {
            const guard = this.createPlayerPatrolGuard(
              `bt_gar_${bt.id}_${Date.now()}_${s}`,
              spot.x,
              spot.y,
              s,
              `[TVÁ HLÍDKA] Posádka (${bt.name})`,
              `Hlídka (${bt.name})`
            );
            guard.borderTerritoryId = bt.id;
            this.world.enemies.push(guard);
          } else if (isMonsters) {
            const lairKinds: Record<NonNullable<typeof bt.monsterLairKind>, [EnemyKind, EnemyKind, EnemyKind]> = {
              undead: ['skeleton', 'wraith', 'dusk_lich'],
              beasts: ['wolf', 'forest_bear', 'hellhound'],
              demons: ['hellhound', 'blood_templar', 'ash_colossus'],
              goblins: ['goblin', 'skeleton_archer', 'ruin_ogre'],
            };
            const [m1, m2, bossK] = lairKinds[bt.monsterLairKind ?? 'beasts'];
            const spawnBoss = s === 0 && !hasChampionAlive;
            const kind = spawnBoss ? bossK : s % 3 === 2 ? m2 : m1;
            const monster = makeEnemyEntity(`bt_mon_${bt.id}_${Date.now()}_${s}`, kind, spot.x, spot.y, {
              alignment: 'evil',
              isChampion: spawnBoss,
              customName: spawnBoss ? bt.monsterBossName ?? `Pán hordy (${bt.name})` : undefined,
            });
            monster.borderTerritoryId = bt.id;
            monster.temperament = 'hostile';
            monster.aggroRange = 360;
            monster.level = Math.max(12, Math.min(72, this.player.level + (spawnBoss ? 3 : 0)));
            if (spawnBoss) {
              monster.maxHp = Math.round(monster.maxHp * 1.65);
              monster.hp = monster.maxHp;
              monster.drawSize = Math.max(monster.drawSize, 52);
            }
            monster.factionBannerLabel = spawnBoss
              ? `☠ Šampion nestvůr (${bt.name})`
              : `☠ Nestvůra (${bt.name})`;
            this.world.enemies.push(monster);
          } else {
            const ownerRealm = bt.ownerId as KingdomRealmId;
            const [mKind, rKind] = this.getFactionSoldierKinds(ownerRealm);
            const cat = POLITY_META[ownerRealm].category;
            const guard = makeEnemyEntity(
              `bt_gar_${bt.id}_${Date.now()}_${s}`,
              s % 3 === 2 ? rKind : mKind,
              spot.x,
              spot.y,
              {
                alignment: cat,
                kingdomId: ownerRealm,
              }
            );
            guard.borderTerritoryId = bt.id;
            guard.temperament = cat === 'neutral' ? 'neutral' : 'hostile';
            guard.level = Math.max(16, POLITY_META[ownerRealm].unitTier * 12);
            guard.factionBannerLabel = `Obránce (${POLITY_META[ownerRealm].shortName})`;
            this.world.enemies.push(guard);
          }
        }
      }
    }

    // Materialize Permanent Player-Deployed Field Garrisons anywhere on the overworld map!
    for (const fg of wp.deployedFieldGarrisons ?? []) {
      if (fg.soldiers <= 0) continue;
      const fx = fg.tx * TILE_SIZE + 16;
      const fy = fg.ty * TILE_SIZE + 16;
      if (Math.hypot(fx - this.player.x, fy - this.player.y) > 1650) continue;
      const curFg = this.world.enemies.filter(
        (e) => e.state !== 'dead' && e.deployedGarrisonId === fg.id
      );
      const desiredFg = Math.min(fg.soldiers, this.settings.powerSaver ? 4 : 6);
      if (curFg.length > desiredFg) {
        let rem = curFg.length - desiredFg;
        for (let i = this.world.enemies.length - 1; i >= 0 && rem > 0; i--) {
          if (this.world.enemies[i].deployedGarrisonId === fg.id) {
            this.world.enemies.splice(i, 1);
            rem--;
          }
        }
      } else if (curFg.length < desiredFg) {
        for (let s = curFg.length; s < desiredFg; s++) {
          const spot = this.findOpenFormationSpot(fx, fy + 16, s, desiredFg);
          const guard = this.createPlayerPatrolGuard(
            `fg_guard_${fg.id}_${Date.now()}_${s}`,
            spot.x,
            spot.y,
            s,
            `[TVÁ HLÍDKA] ${fg.name}`,
            `Strážce (${fg.name})`
          );
          guard.deployedGarrisonId = fg.id;
          this.world.enemies.push(guard);
        }
      }
    }

    // Paid Kingdom Barracks Recruitment Spawning: Kingdoms buy new soldiers with treasuryGold & they visibly spawn from intact barracks!
    for (const rId of ALL_POLITY_IDS) {
      const rt = wp.polities[rId];
      if (!rt || (rt.pendingBarracksSpawns ?? 0) <= 0) continue;
      if (rt.conqueredBy === 'player_kingdom') {
        rt.pendingBarracksSpawns = 0;
        continue;
      }
      const barracksBld = this.world.buildings.find(
        (b) => b.foreignRealmId === rId && b.foreignBuildingKind === 'barracks' && (b.healthPct ?? 100) > 0
      );
      const bx = barracksBld ? barracksBld.x : POLITY_META[rId].capitalTx * TILE_SIZE;
      const by = barracksBld ? barracksBld.y + barracksBld.h * 0.42 + 18 : POLITY_META[rId].capitalTy * TILE_SIZE;
      const dist = Math.hypot(bx - this.player.x, by - this.player.y);

      if (dist > 1600) {
        // Offscreen purchased troops are already counted in rt.garrison / rt.mainArmy
        rt.pendingBarracksSpawns = 0;
        continue;
      }
      if (dist <= 1180 && barracksBld) {
        const localTroops = this.world.enemies.filter(
          (e) => e.state !== 'dead' && e.kingdomId === rId && !e.expeditionId && !e.borderTerritoryId && Math.hypot(e.x - bx, e.y - by) < 760
        ).length;
        const localCap = this.settings.powerSaver ? 7 : 11;
        if (localTroops < localCap) {
          rt.pendingBarracksSpawns = Math.max(0, (rt.pendingBarracksSpawns ?? 0) - 1);
          const [mKind, rKind] = this.getFactionSoldierKinds(rId);
          const cat = POLITY_META[rId].category;
          const sx = bx + (Math.random() - 0.5) * 34;
          const sy = by + Math.random() * 16;
          if (!this.collidesWorld(sx, sy, 12)) {
            const recruit = makeEnemyEntity(
              `pol_recruit_${rId}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
              Math.random() < 0.35 ? rKind : mKind,
              sx,
              sy,
              { alignment: cat, kingdomId: rId }
            );
            recruit.temperament = cat === 'neutral' ? 'neutral' : 'hostile';
            recruit.level = Math.max(18, POLITY_META[rId].unitTier * 13);
            recruit.factionBannerLabel = `Nový odvedenec (${POLITY_META[rId].shortName})`;
            this.world.enemies.push(recruit);
            this.spawnParticles(sx, sy, '#fbbf24', 10, 75);
            this.addFloatingText(sx, sy - 30, `+1 Zakoupen voják (${POLITY_META[rId].shortName})`, '#fbbf24', 12);
          }
        }
      }
    }

    // Active Arrow-Shooting Watchtowers (both player watchtowers & AI kingdom/border watchtowers!)
    this.updateShootingWatchtowers(dt);

    // #48: Spontaneous Dark Entity Aid in open-world combat near friendly evil territory (Karma <= -40, Rep >= 30)
    if (
      !siege &&
      this.spontaneousDarkAidCooldown <= 0 &&
      (this.player.karma ?? 0) <= -40 &&
      this.player.hp > 0
    ) {
      const fightingEnemy = this.world.enemies.find(
        (e) =>
          e.state === 'chase' &&
          !e.isPlayerGarrison &&
          !e.isPlayerArmyUnit &&
          !e.isDarkAllyAid &&
          Math.hypot(e.x - this.player.x, e.y - this.player.y) < 280 &&
          (e.alignment === 'good' || e.isBoss)
      );
      if (fightingEnemy) {
        const pTx = this.player.x / TILE_SIZE;
        const pTy = this.player.y / TILE_SIZE;
        const helperRealm = (['demon_wolves', 'eldervar', 'shadow_pact', 'bone_dominion'] as KingdomRealmId[]).find((rId) => {
          const m = POLITY_META[rId];
          return (
            getKingdomRep(this.player, rId) >= 30 &&
            !hasShortTermFactionAggro(this.player, rId) &&
            !isAtWarWithPlayer(this.player, rId) &&
            Math.hypot(pTx - m.capitalTx, pTy - m.capitalTy) <= m.territoryRadius + 210
          );
        });
        if (helperRealm) {
          const currentHelpers = this.world.enemies.filter((e) => e.state !== 'dead' && e.isDarkAllyAid).length;
          if (currentHelpers < 3) {
            this.spontaneousDarkAidCooldown = 55;
            const [dKind1, dKind2] = this.getFactionSoldierKinds(helperRealm);
            for (let s = 0; s < 2; s++) {
              const ang = Math.random() * Math.PI * 2;
              const sx = this.player.x + Math.cos(ang) * 145;
              const sy = this.player.y + Math.sin(ang) * 145;
              if (this.collidesWorld(sx, sy, 14)) continue;
              const helper = makeEnemyEntity(`spont_dark_${Date.now()}_${s}`, s === 0 ? dKind1 : dKind2, sx, sy, {
                alignment: 'evil',
                kingdomId: helperRealm,
              });
              helper.isDarkAllyAid = true;
              helper.level = Math.max(32, this.player.level);
              helper.factionBannerLabel = `Pomoc: ${POLITY_META[helperRealm].shortName}`;
              this.world.enemies.push(helper);
            }
            const hMeta = POLITY_META[helperRealm];
            this.callbacks.onToast(`${hMeta.shortName} vycítili tvůj boj a přispěchali ti na pomoc!`, 'quest');
            this.pushCombatLog(`Temní spojenci (${hMeta.name}) vyslali bojovníky na tvou obranu!`, 'system');
          }
        }
      }
    }

    // Live Roaming Foreign Faction Patrols & Real-Time Rival Faction Skirmishes in the Overworld!
    this.livePatrolSpawnTimer -= dt;
    if (this.livePatrolSpawnTimer <= 0) {
      this.livePatrolSpawnTimer = this.settings.powerSaver ? 16 : 9.5;
      const nearbyFactionUnits = this.world.enemies.filter(
        (e) =>
          e.state !== 'dead' &&
          Boolean(e.kingdomId) &&
          !e.isPlayerArmyUnit &&
          !e.isPlayerGarrison &&
          Math.hypot(e.x - this.player.x, e.y - this.player.y) < 820
      );
      const maxNearbyCap = this.settings.powerSaver ? 5 : 9;
      if (nearbyFactionUnits.length < maxNearbyCap) {
        // Choose the closest living unconquered kingdom with active patrol/army manpower
        const pTx = this.player.x / TILE_SIZE;
        const pTy = this.player.y / TILE_SIZE;
        const activeRealms = ALL_POLITY_IDS.filter((rId) => {
          const rt = wp.polities[rId];
          return (
            !rt.conqueredBy &&
            rt.borderPatrols + rt.scouts + rt.mainArmy >= 2 &&
            !isKingdomKingSlain(this.player, rId)
          );
        }).sort((a, b) => {
          const da = Math.hypot(POLITY_META[a].capitalTx - pTx, POLITY_META[a].capitalTy - pTy);
          const db = Math.hypot(POLITY_META[b].capitalTx - pTx, POLITY_META[b].capitalTy - pTy);
          return da - db;
        });

        if (activeRealms.length > 0) {
          // Pick primary local patrol realm (closest or 2nd closest for frontier variety)
          const primaryRealm =
            activeRealms.length > 1 && Math.random() < 0.35 ? activeRealms[1] : activeRealms[0];
          const inInnerTown =
            this.currentSettlement !== null &&
            Math.hypot(
              this.player.x - this.currentSettlement.tx * TILE_SIZE,
              this.player.y - this.currentSettlement.ty * TILE_SIZE
            ) < 340;

          // Pick a spawn center 290..440 px from the player so patrols appear on nearby roads/fields
          const spawnAng =
            Math.hypot(this.player.vx, this.player.vy) > 15
              ? Math.atan2(this.player.vy, this.player.vx) + (Math.random() - 0.5) * 0.9
              : Math.random() * Math.PI * 2;
          const spawnDist = inInnerTown ? 420 : 320 + Math.random() * 110;
          const cx = this.player.x + Math.cos(spawnAng) * spawnDist;
          const cy = this.player.y + Math.sin(spawnAng) * spawnDist;

          const spawnPatrolPair = (realmId: KingdomRealmId, ox: number, oy: number, tag: string) => {
            const pm = POLITY_META[realmId];
            const [mKind, rKind] = this.getFactionSoldierKinds(realmId);
            const align = pm.category === 'evil' ? 'evil' : pm.category === 'good' ? 'good' : 'neutral';
            const kinds: [EnemyKind, string][] = [
              [mKind, `${tag} (${pm.shortName})`],
              [rKind, `Střelec hlídky (${pm.shortName})`],
            ];
            let spawned = 0;
            kinds.forEach(([k, label], idx) => {
              const spot = this.findOpenFormationSpot(ox, oy, idx, 2);
              if (this.collidesWorld(spot.x, spot.y, 12)) return;
              const u = makeEnemyEntity(
                `live_patrol_${realmId}_${Date.now()}_${idx}`,
                k,
                spot.x,
                spot.y,
                {
                  alignment: align,
                  kingdomId: realmId,
                  customName: label,
                }
              );
              u.level = Math.max(4, Math.min(pm.unitTier * 14, this.player.level + 2));
              u.maxHp = Math.round(135 + u.level * 22);
              u.hp = u.maxHp;
              u.dmg = Math.round(14 + u.level * 2.4);
              u.temperament = 'neutral';
              u.factionBannerLabel = label;
              this.world.enemies.push(u);
              spawned++;
            });
            return spawned;
          };

          // Outside safe town cores, 48% chance to spawn a live 2-faction border clash if primaryRealm has a war enemy!
          const warEnemies = !inInnerTown
            ? activeRealms.filter(
                (rId) =>
                  rId !== primaryRealm &&
                  getDiplomaticTreaty(wp, primaryRealm, rId) === 'war'
              )
            : [];

          if (warEnemies.length > 0 && Math.random() < 0.48) {
            const rivalRealm = warEnemies[Math.floor(Math.random() * warEnemies.length)];
            const s1 = spawnPatrolPair(primaryRealm, cx - 44, cy, 'Hlídka');
            const s2 = spawnPatrolPair(rivalRealm, cx + 44, cy + 12, 'Úderný oddíl');
            if (s1 > 0 && s2 > 0) {
              this.pushCombatLog(
                `Nedaleko propukla potyčka hlídek: ${POLITY_META[primaryRealm].shortName} proti ${POLITY_META[rivalRealm].shortName}!`,
                'system'
              );
            }
          } else {
            // Do not spawn evil patrols inside peaceful Javorov inner town unless at war
            const chosenRealm =
              inInnerTown && POLITY_META[primaryRealm].category === 'evil'
                ? 'lumeria'
                : primaryRealm;
            spawnPatrolPair(chosenRealm, cx, cy, 'Hlídka');
          }
        }
      }
    }
  }

  private updateShootingWatchtowers(dt: number) {
    const wp = ensureWorldPolitics(this.player);
    for (const b of this.world.buildings) {
      if (!b.isShootingWatchtower || (b.healthPct ?? 100) <= 0 || !b.towerOwnerId) continue;
      if (Math.hypot(b.x - this.player.x, b.y - this.player.y) > 950) continue;

      const curCd = Math.max(0, (this.towerCooldowns.get(b.id) ?? 0) - dt);
      this.towerCooldowns.set(b.id, curCd);
      if (curCd > 0) continue;

      const range = 305;
      const fireY = b.y - b.h * 0.28;

      const isCapturedPlayerTower =
        b.towerOwnerId !== 'player_kingdom' &&
        b.towerOwnerId !== 'monsters' &&
        isPlayerOwnedRealm(wp, b.towerOwnerId as KingdomRealmId);

      if (b.towerOwnerId === 'player_kingdom' || isCapturedPlayerTower) {
        const wallLv = isCapturedPlayerTower
          ? getOccupiedCityBuildingLevel(this.player, b.towerOwnerId as KingdomRealmId, 'walls')
          : getOwnBuildingLevel(this.player, 'walls');
        const effectiveRange = range + wallLv * 24;
        let bestX: number | null = null;
        let bestY: number | null = null;
        let bestD = effectiveRange;
        for (const en of this.world.enemies) {
          if (en.state === 'dead' || !this.isEnemyHostileToPlayer(en)) continue;
          const d = Math.hypot(en.x - b.x, en.y - b.y);
          if (d < bestD) {
            bestD = d;
            bestX = en.x;
            bestY = en.y;
          }
        }
        if (bestX === null) {
          for (const npc of this.world.npcs) {
            if (!this.isNpcHostileToPlayer(npc)) continue;
            const d = Math.hypot(npc.x - b.x, npc.y - b.y);
            if (d < bestD) {
              bestD = d;
              bestX = npc.x;
              bestY = npc.y;
            }
          }
        }
        if (bestX !== null && bestY !== null) {
          const cd = Math.max(0.68, 1.35 - wallLv * 0.12);
          this.towerCooldowns.set(b.id, cd);
          const ang = Math.atan2(bestY - fireY, bestX - b.x);
          const wallDmgBonus = wallLv * 14;
          this.projectiles.push({
            id: `twr_${this.projIdCounter++}`,
            fromPlayer: true,
            x: b.x,
            y: fireY,
            vx: Math.cos(ang) * (410 + wallLv * 20),
            vy: Math.sin(ang) * (410 + wallLv * 20),
            radius: 6,
            dmg: Math.round(30 + this.player.level * 1.5 + wallDmgBonus),
            isCrit: wallLv >= 4 && Math.random() < 0.22,
            isMagic: false,
            color: wallLv >= 3 ? '#38bdf8' : '#fbbf24',
            glowColor: wallLv >= 3 ? '#0284c7' : '#b45309',
            life: 1.0,
            maxLife: 1.0,
            pierce: wallLv >= 5 ? 1 : 0,
            hitIds: new Set(),
          });
        }
      } else if (b.towerOwnerId === 'monsters') {
        continue;
      } else {
        const rId = b.towerOwnerId as KingdomRealmId;
        if (isPlayerOwnedRealm(wp, rId)) continue;
        const hostileToPlayer =
          isAtWarWithPlayer(this.player, rId) ||
          hasShortTermFactionAggro(this.player, rId) ||
          wp.activeForeignSiege?.realmId === rId ||
          (POLITY_META[rId].category === 'neutral' && wp.polities[rId]?.neutralityViolatedByPlayer);

        let bestX: number | null = null;
        let bestY: number | null = null;
        let bestD = range;

        if (hostileToPlayer) {
          const dp = Math.hypot(this.player.x - b.x, this.player.y - b.y);
          if (this.player.hp > 0 && dp < bestD) {
            bestD = dp;
            bestX = this.player.x;
            bestY = this.player.y;
          }
          for (const en of this.world.enemies) {
            if (en.state === 'dead' || (!en.isPlayerArmyUnit && !en.isPlayerGarrison)) continue;
            const d = Math.hypot(en.x - b.x, en.y - b.y);
            if (d < bestD) {
              bestD = d;
              bestX = en.x;
              bestY = en.y;
            }
          }
        }
        // AI towers also fire on rival kingdom attackers & wild monsters (never on same-crown allies!)
        for (const en of this.world.enemies) {
          if (en.state === 'dead' || en.kingdomId === rId || en.isPlayerArmyUnit || en.isPlayerGarrison) continue;
          const isRival = en.kingdomId
            ? !areRealmsUnderSameCrown(wp, rId, en.kingdomId) && getDiplomaticTreaty(wp, rId, en.kingdomId) === 'war'
            : POLITY_META[rId].category !== 'evil' && (en.alignment ?? 'evil') === 'evil';
          if (!isRival) continue;
          const d = Math.hypot(en.x - b.x, en.y - b.y);
          if (d < bestD) {
            bestD = d;
            bestX = en.x;
            bestY = en.y;
          }
        }

        if (bestX !== null && bestY !== null) {
          this.towerCooldowns.set(b.id, 1.45);
          const ang = Math.atan2(bestY - fireY, bestX - b.x);
          this.projectiles.push({
            id: `twr_${this.projIdCounter++}`,
            fromPlayer: false,
            sourceFactionId: rId,
            x: b.x,
            y: fireY,
            vx: Math.cos(ang) * 380,
            vy: Math.sin(ang) * 380,
            radius: 6,
            dmg: Math.round(24 + POLITY_META[rId].unitTier * 11),
            isCrit: false,
            isMagic: false,
            color: '#f87171',
            glowColor: '#991b1b',
            life: 0.95,
            maxLife: 0.95,
            pierce: 0,
            hitIds: new Set(),
          });
        }
      }
    }
  }

  private tryEscalateCapitalAlarmAndSiege(
    realmId: KingdomRealmId,
    hitX: number,
    hitY: number,
    fromBuildingHit = false
  ): void {
    if (this.activeDungeon || this.player.level < 40) return;
    const wp = ensureWorldPolitics(this.player);
    const pol = wp.polities[realmId];
    if (!pol || pol.conqueredBy === 'player_kingdom' || wp.occupiedCities?.[realmId]) return;

    const meta = POLITY_META[realmId];
    const capX = meta.capitalTx * TILE_SIZE;
    const capY = meta.capitalTy * TILE_SIZE;
    const distHit = Math.hypot(hitX - capX, hitY - capY);
    const distPlayer = Math.hypot(this.player.x - capX, this.player.y - capY);
    const nearThreshold = realmId === 'svetlohrad' ? 5200 : 1080;

    if (
      fromBuildingHit ||
      Math.min(distHit, distPlayer) <= nearThreshold ||
      (pol.playerHostileStrikes ?? 0) >= 2
    ) {
      // Sound the castle alarm: every nearby guard, patrol, and armed NPC of this kingdom immediately mobilizes!
      for (const other of this.world.enemies) {
        if (
          other.state !== 'dead' &&
          !other.isPlayerArmyUnit &&
          !other.isPlayerGarrison &&
          other.kingdomId === realmId &&
          Math.hypot(other.x - this.player.x, other.y - this.player.y) <= 1150
        ) {
          other.provoked = true;
          other.isWallDefender = false;
          other.aggroRange = Math.max(other.aggroRange, 1080);
          if (other.state === 'idle') {
            other.state = 'chase';
          }
        }
      }
      for (const otherNpc of this.world.npcs) {
        if (
          this.getNpcRealm(otherNpc) === realmId &&
          Math.hypot(otherNpc.x - this.player.x, otherNpc.y - this.player.y) <= 680
        ) {
          otherNpc.provokedUntilSec = Math.max(
            otherNpc.provokedUntilSec ?? 0,
            this.player.playTimeSec + 120
          );
        }
      }

      if (!wp.activeForeignSiege || wp.activeForeignSiege.realmId !== realmId) {
        const clk = getWorldClock(this.player.playTimeSec);
        const siege = startForeignCitySiege(this.player, realmId, {
          day: clk.day,
          timeText: clk.timeText,
        });
        syncForeignCityBuildings(this.overworldRef, this.player);
        sfx.playBossRoar();
        this.addShake(0.18, 4.5);
        this.callbacks.onToast(
          `POPLACH V PEVNOSTI ${meta.capitalName}! Z kasáren vybíhá posádka (${siege.defendersRemaining} vojáků) bránit hrad!`,
          'danger'
        );
        this.callbacks.onHudSync();
      }
    }
  }

  private spawnKingdomRulerBoss(realmId: KingdomRealmId): void {
    if (this.activeDungeon) return;
    const wp = ensureWorldPolitics(this.player);
    const fSiege = wp.activeForeignSiege;
    const existingRuler = this.world.enemies.find(
      (e) => e.state !== 'dead' && (e.id === `ruler_boss_${realmId}` || (e.isRulerBoss && e.kingdomId === realmId))
    );
    if (existingRuler) {
      if (fSiege && fSiege.realmId === realmId) fSiege.rulerSpawned = true;
      this.activeBoss = existingRuler;
      return;
    }
    if (getPolityRulerStatus(this.player, realmId).kingSlain) {
      if (fSiege && fSiege.realmId === realmId) {
        fSiege.rulerSpawned = true;
        fSiege.rulerSlain = true;
      }
      return;
    }
    if (fSiege && fSiege.realmId === realmId) {
      fSiege.rulerSpawned = true;
    }

    const meta = POLITY_META[realmId];
    const keepBld = this.world.buildings.find(
      (b) => b.foreignRealmId === realmId && b.foreignBuildingKind === 'palace'
    );
    const doorX = keepBld ? keepBld.x : meta.capitalTx * TILE_SIZE;
    const doorY = keepBld ? keepBld.y + keepBld.h * 0.46 + 24 : meta.capitalTy * TILE_SIZE + 36;

    let sx = doorX;
    let sy = doorY;
    let placed = false;
    for (let ring = 0; ring <= 5 && !placed; ring++) {
      const rad = 16 + ring * 24;
      for (let step = 0; step < 10; step++) {
        const ang = (step / 10) * Math.PI * 2 + Math.PI * 0.5;
        const tx = doorX + Math.cos(ang) * rad;
        const ty = doorY + Math.sin(ang) * rad;
        if (!this.collidesWorld(tx, ty, 16)) {
          sx = tx;
          sy = ty;
          placed = true;
          break;
        }
      }
    }

    const rulerKindMap: Record<KingdomRealmId, EnemyKind> = {
      lumeria: 'boss_aldemar',
      svetlohrad: 'boss_aurelius',
      vardonia: 'sun_paladin',
      iron_clans: 'obsidian_sentinel',
      free_tribes: 'ruin_ogre',
      eldervar: 'abyssal_knight',
      demon_wolves: 'ash_wyvern',
      shadow_pact: 'dusk_lich',
      underdeep_realm: 'obsidian_sentinel',
      bone_dominion: 'dusk_lich',
    };
    const bossKind = rulerKindMap[realmId] ?? meta.troopKinds[2];
    const wIdx = this.player.worldIndex ?? 0;
    const wScale = getWorldPowerScale(wIdx);
    const wDmgScale = wIdx >= 2 ? 6.0 : wIdx === 1 ? 3.2 : 1.0;
    const wLvlAdd = wIdx >= 2 ? 75 : wIdx === 1 ? 35 : 0;
    const targetLvl = Math.max(22, meta.unitTier * 11, this.player.level + 2) + wLvlAdd;

    const ruler = makeEnemyEntity(`ruler_boss_${realmId}`, bossKind, sx, sy, {
      alignment: meta.category,
      kingdomId: realmId,
      customName: meta.rulerName,
    });
    ruler.isBoss = true;
    ruler.isRulerBoss = true;
    ruler.provoked = true;
    ruler.isWallDefender = false;
    ruler.state = 'chase';
    ruler.aggroRange = 1300;
    ruler.level = targetLvl;
    ruler.drawSize = Math.max(ruler.drawSize, 62);
    ruler.radius = Math.max(ruler.radius, 22);
    ruler.maxHp = Math.round(Math.max(ruler.maxHp, 950 + targetLvl * 65) * wScale);
    ruler.hp = ruler.maxHp;
    ruler.dmg = Math.round(Math.max(ruler.dmg, 26 + targetLvl * 2.1) * wDmgScale);
    ruler.xpReward = Math.round(Math.max(ruler.xpReward ?? 0, 420 + targetLvl * 28) * (wIdx >= 2 ? 4.5 : wIdx === 1 ? 2.5 : 1));
    ruler.factionBannerLabel = `VLÁDCE · ${meta.shortName}`;
    this.world.enemies.push(ruler);
    this.activeBoss = ruler;

    // Spawn 2 Elite Royal Bodyguards flanking the Kingdom Ruler!
    for (let g = 0; g < 2; g++) {
      const side = g === 0 ? -1 : 1;
      let gx = sx + side * 38;
      let gy = sy + 14;
      if (this.collidesWorld(gx, gy, 12)) {
        gx = sx;
        gy = sy;
      }
      const guard = makeEnemyEntity(
        `ruler_guard_${realmId}_${g}`,
        meta.troopKinds[2],
        gx,
        gy,
        {
          alignment: meta.category,
          kingdomId: realmId,
          customName: `Čestná stráž vládce (${meta.shortName})`,
          isChampion: true,
        }
      );
      guard.provoked = true;
      guard.isWallDefender = false;
      guard.state = 'chase';
      guard.aggroRange = 1200;
      guard.level = Math.max(18, targetLvl - 2);
      if (wScale > 1) {
        guard.maxHp = Math.round(guard.maxHp * wScale);
        guard.hp = guard.maxHp;
        guard.dmg = Math.round(guard.dmg * wDmgScale);
      }
      guard.factionBannerLabel = `Stráž trůnu · ${meta.shortName}`;
      this.world.enemies.push(guard);
    }

    sfx.playBossRoar();
    this.addShake(0.28, 7);
    this.spawnParticles(sx, sy, meta.accentColor, 26, 130, 'spell');
    this.addFloatingText(sx, sy - 44, `VLÁDCE VYRÁŽÍ Z TVRZE!`, '#fbbf24', 15);
    this.callbacks.onToast(
      `Z HLAVNÍ TVRZE VYRÁŽÍ VLÁDCE: ${meta.rulerName} a jeho čestná stráž!`,
      'danger'
    );
    this.callbacks.onHudSync();
  }

  private celebratePhysicalKingdomConquest(realmId: KingdomRealmId): void {
    const meta = POLITY_META[realmId];
    const capX = meta.capitalTx * TILE_SIZE;
    const capY = meta.capitalTy * TILE_SIZE;

    // Remove remaining hostile sortie units of the conquered realm and calm surviving NPCs/guards
    for (let i = this.world.enemies.length - 1; i >= 0; i--) {
      const en = this.world.enemies[i];
      if (en.kingdomId !== realmId || en.isPlayerArmyUnit || en.isPlayerGarrison) continue;
      if (
        en.id.startsWith('garrison_wave_') ||
        en.id.startsWith('fsiege_def_') ||
        en.id.startsWith('ruler_guard_') ||
        en.isRulerBoss
      ) {
        this.world.enemies.splice(i, 1);
      } else {
        en.provoked = false;
        en.state = 'idle';
      }
    }
    for (const npc of this.world.npcs) {
      if (this.getNpcRealm(npc) === realmId) {
        npc.provokedUntilSec = 0;
      }
    }
    if (this.activeBoss && this.activeBoss.kingdomId === realmId) {
      this.activeBoss = null;
    }

    // Station 3 visible friendly Player Garrison Guards right at the newly conquered capital!
    const existingConqGuards = this.world.enemies.filter(
      (e) => e.state !== 'dead' && e.id.startsWith(`conq_guard_${realmId}_`)
    ).length;
    for (let g = existingConqGuards; g < 3; g++) {
      const ang = (g / 3) * Math.PI * 2;
      let gx = capX + Math.cos(ang) * 76;
      let gy = capY + 46 + Math.sin(ang) * 44;
      if (this.collidesWorld(gx, gy, 12)) {
        gx = this.player.x + (g - 1) * 32;
        gy = this.player.y + 24;
      }
      const isDarkSov = (this.player.karma ?? 0) <= -30;
      const guardKind: EnemyKind = isDarkSov
        ? g === 2
          ? 'blood_templar'
          : 'dark_knight'
        : g === 2
          ? 'royal_crossbowman'
          : 'royal_guard';
      const pGuard = makeEnemyEntity(
        `conq_guard_${realmId}_${g}`,
        guardKind,
        gx,
        gy,
        {
          alignment: isDarkSov ? 'evil' : 'good',
          customName: `Posádka tvé říše (${meta.capitalName})`,
        }
      );
      pGuard.isPlayerGarrison = true;
      pGuard.factionBannerLabel = `Tvá posádka · ${meta.capitalName}`;
      pGuard.level = Math.max(18, this.player.level);
      this.world.enemies.push(pGuard);
    }

    syncForeignCityBuildings(this.overworldRef, this.player);
    const clkConq = getWorldClock(this.player.playTimeSec);
    checkWorldUnificationAndUnlockNextWorld(
      this.player,
      { day: clkConq.day, timeText: clkConq.timeText },
      (msg, tone) => {
        this.callbacks.onToast(msg, tone);
        this.pushCombatLog(msg, 'xp');
      }
    );
    sfx.playLevelUp();
    this.addShake(0.32, 8);
    this.spawnParticles(this.player.x, this.player.y, '#fbbf24', 36, 155, 'boss');
    this.addFloatingText(
      this.player.x,
      this.player.y - 48,
      `KRÁLOVSTVÍ DOBYTO: ${meta.name.toUpperCase()}!`,
      '#fde047',
      16
    );
    this.callbacks.onHudSync();
    this.checkCampaignVictories();
  }

  private getVisibleMonumentsForCurrentScene(): WorldMonumentRecord[] {
    const mons = this.player.worldMonuments;
    if (!mons || mons.length === 0) return [];
    const curW = this.player.worldIndex ?? 0;
    const curDungeonId = this.activeDungeon?.id;
    const curFloor = this.activeDungeon ? this.activeDungeonFloor : undefined;
    return mons.filter((m) => {
      if (m.worldIndex !== curW) return false;
      if (curDungeonId) {
        return m.dungeonId === curDungeonId && (m.dungeonFloor ?? 1) === (curFloor ?? 1);
      }
      return !m.dungeonId;
    });
  }

  /** Deploys a permanent guard squad right where the player stands on the overworld map. */
  public deployFieldGarrisonHere(soldiersCount = 4): { ok: boolean; message: string } {
    if (this.player.level < 40) {
      const msg = 'Do 40. úrovně jsi dobrodruh — vlastní armáda a polní hlídky se odemknou na 40. úrovni!';
      this.callbacks.onToast(msg, 'info');
      return { ok: false, message: msg };
    }
    if (this.activeDungeon) {
      const msg = 'Strážní oddíl můžeš zanechat jen na nadzemní mapě světa!';
      this.callbacks.onToast(msg, 'danger');
      return { ok: false, message: msg };
    }
    const tx = Math.floor(this.player.x / TILE_SIZE);
    const ty = Math.floor(this.player.y / TILE_SIZE);
    const biome = sampleBiomeAt(tx, ty);
    const biomeTitle = BIOME_META[biome]?.name ?? 'Pohraničí';
    const clk = getWorldClock(this.player.playTimeSec);
    const res = deployFieldGarrisonAt(
      this.player,
      tx,
      ty,
      soldiersCount,
      `Hlídka · ${biomeTitle}`,
      { day: clk.day, timeText: clk.timeText }
    );
    this.callbacks.onToast(res.message, res.tone);
    if (res.ok) {
      sfx.playQuestComplete();
      this.spawnParticles(this.player.x, this.player.y, '#38bdf8', 18, 95, 'spell');
      this.updateWorldPoliticsAndBattles(0.05, true);
      this.callbacks.onHudSync();
    }
    return { ok: res.ok, message: res.message };
  }

  /** Recalls a previously deployed field guard squad back to the player's personal army. */
  public recallFieldGarrisonById(garrisonId: string): { ok: boolean; message: string } {
    const res = recallFieldGarrison(this.player, garrisonId);
    this.callbacks.onToast(res.message, res.tone);
    if (res.ok) {
      for (let i = this.world.enemies.length - 1; i >= 0; i--) {
        if (this.world.enemies[i].deployedGarrisonId === garrisonId) {
          this.world.enemies.splice(i, 1);
        }
      }
      this.updateWorldPoliticsAndBattles(0.05, true);
      this.callbacks.onHudSync();
    }
    return { ok: res.ok, message: res.message };
  }

  /** Calls allied kingdoms into the player's current Great Siege or nearby Century Battle! */
  public callAlliesToArms(): { ok: boolean; message: string } {
    if (this.player.level < 40) {
      const msg = 'Do 40. úrovně jsi dobrodruh — bitvy mocností a volání spojenců se odemknou na 40. úrovni!';
      this.callbacks.onToast(msg, 'info');
      return { ok: false, message: msg };
    }
    const clk = getWorldClock(this.player.playTimeSec);
    const res = callAlliesIntoCurrentBattleOrSiege(
      this.player,
      this.player.x / TILE_SIZE,
      this.player.y / TILE_SIZE,
      { day: clk.day, timeText: clk.timeText }
    );
    this.callbacks.onToast(res.message, res.tone);
    if (res.ok) {
      sfx.playBossRoar();
      this.addShake(0.22, 5);
      this.spawnParticles(this.player.x, this.player.y, '#38bdf8', 24, 120, 'spell');
      this.addFloatingText(this.player.x, this.player.y - 44, `SPOJENCI VYRÁŽEJÍ (+${res.troopsAdded})!`, '#7dd3fc', 15);
      this.updateWorldPoliticsAndBattles(0.05, true);
      this.callbacks.onHudSync();
    }
    return { ok: res.ok, message: res.message };
  }

  /** Evaluates all 5 Grand Campaign Victory Paths and triggers the Victory modal when a new victory tier is reached! */
  public checkCampaignVictories(preferredId?: VictoryPathId): VictoryPathId | null {
    const clk = getWorldClock(this.player.playTimeSec);
    const highest = checkAndUnlockCampaignVictories(this.player, {
      day: clk.day,
      timeText: clk.timeText,
    });
    const toTrigger: VictoryPathId | null = highest ?? (preferredId ?? null);
    if (toTrigger && (highest !== null || preferredId)) {
      const def = VICTORY_PATH_DEFS[toTrigger];
      sfx.playVictory();
      this.addShake(0.35, 9);
      this.spawnParticles(this.player.x, this.player.y, '#fde047', 42, 165, 'boss');
      this.callbacks.onToast(`VELKÉ VÍTĚZSTVÍ: ${def.title}!`, 'gold');
      this.callbacks.onHudSync();
      this.callbacks.onVictory(toTrigger);
    }
    return toTrigger;
  }

  /** Returns live clash telemetry for the top-center Epic Battle / Great Siege HUD Clash Bar. */
  public getActiveBattleHudInfo(): {
    kind: 'century_battle' | 'field_battle' | 'great_siege' | 'siege';
    title: string;
    subtitle: string;
    sideAName: string;
    sideACount: number;
    sideAColor: string;
    sideBName: string;
    sideBCount: number;
    sideBColor: string;
    alliedReinforcements: number;
    canCallAllies: boolean;
    isEpic: boolean;
  } | null {
    if (this.player.level < 40 || this.activeDungeon) return null;
    const wp = ensureWorldPolitics(this.player);

    // Priority 1: Active Foreign City Siege when near the besieged capital
    const fSiege =
      wp.activeForeignSiege && wp.activeForeignSiege.phase !== 'conquered_pending_choice'
        ? wp.activeForeignSiege
        : null;
    if (fSiege) {
      const meta = POLITY_META[fSiege.realmId];
      const distCap = Math.hypot(
        meta.capitalTx * TILE_SIZE - this.player.x,
        meta.capitalTy * TILE_SIZE - this.player.y
      );
      if (distCap <= (fSiege.realmId === 'svetlohrad' ? 5400 : 2100)) {
        const myArmy = getTotalOwnedSoldiers(ensureSovereignArmy(this.player));
        const allyCount = fSiege.alliedReinforcements ?? 0;
        const bProg = getForeignStrongholdDestructionProgress(wp, fSiege.realmId);
        return {
          kind: fSiege.isGreatSiege ? 'great_siege' : 'siege',
          title: fSiege.isGreatSiege
            ? `VELKÉ OBLÉHÁNÍ · ${fSiege.cityName.toUpperCase()}`
            : `OBLÉHÁNÍ PEVNOSTI · ${fSiege.cityName}`,
          subtitle: `Zničeno budov ${bProg.destroyedBuildings}/${bProg.totalBuildings}${
            fSiege.rulerSlain ? ' · Vládce padl!' : fSiege.rulerSpawned ? ' · VLÁDCE V BOJI!' : ''
          }`,
          sideAName: allyCount > 0 ? `Tvá koalice (+${allyCount} spoj.)` : 'Tvé vojsko',
          sideACount: Math.max(1, myArmy + allyCount),
          sideAColor: '#38bdf8',
          sideBName: meta.shortName,
          sideBCount: fSiege.defendersRemaining,
          sideBColor: meta.accentColor,
          alliedReinforcements: allyCount,
          canCallAllies: true,
          isEpic: Boolean(fSiege.isGreatSiege),
        };
      }
    }

    // Priority 2: Nearby Live Multi-Army Field Battle / Bitva století
    let nearestFb: NonNullable<typeof wp.fieldBattles>[number] | null = null;
    let nearestDist = 1850;
    for (const fb of wp.fieldBattles ?? []) {
      const d = Math.hypot(fb.tx * TILE_SIZE - this.player.x, fb.ty * TILE_SIZE - this.player.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearestFb = fb;
      }
    }
    if (nearestFb) {
      const metaA = POLITY_META[nearestFb.sideAId];
      const isMonB = nearestFb.sideBId === 'monsters';
      const metaB = isMonB ? null : POLITY_META[nearestFb.sideBId as KingdomRealmId];
      return {
        kind: nearestFb.isCenturyBattle ? 'century_battle' : 'field_battle',
        title: nearestFb.isCenturyBattle
          ? `⚔ BITVA STOLETÍ · ${nearestFb.locationLabel.toUpperCase()}`
          : `⚔ ŽIVÁ BITVA · ${nearestFb.locationLabel}`,
        subtitle:
          (nearestFb.playerKillsInBattle ?? 0) > 0
            ? `Tvé zářezy v bitvě: ${nearestFb.playerKillsInBattle} · Pomoz rozhodnout střet!`
            : 'Armády bojují naživo! Připoj se k útoku nebo povolej spojence.',
        sideAName: metaA.shortName,
        sideACount: nearestFb.sideATroops,
        sideAColor: metaA.accentColor,
        sideBName: isMonB ? 'Horda příšer' : metaB!.shortName,
        sideBCount: nearestFb.sideBTroops,
        sideBColor: isMonB ? '#ef4444' : metaB!.accentColor,
        alliedReinforcements: 0,
        canCallAllies: !nearestFb.alliedReinforcementsCalled,
        isEpic: Boolean(nearestFb.isCenturyBattle),
      };
    }

    return null;
  }

  private areEntitiesHostileToEachOther(a: EnemyEntity, b: EnemyEntity): boolean {
    if (a.id === b.id || a.state === 'dead' || b.state === 'dead') return false;
    const wp = ensureWorldPolitics(this.player);

    // Opposing sides in an active Multi-Army Field Battle always clash relentlessly!
    if (a.fieldBattleId && a.fieldBattleId === b.fieldBattleId && a.fieldBattleSide !== b.fieldBattleSide) {
      return true;
    }

    const aFriendlyToPlayer = this.isEntityFriendlyOrProtectedFromPlayer(a);
    const bFriendlyToPlayer = this.isEntityFriendlyOrProtectedFromPlayer(b);
    if (aFriendlyToPlayer && bFriendlyToPlayer) return false;

    if (aFriendlyToPlayer) {
      return Boolean(
        b.id.startsWith('siege_atk_') ||
          b.id.startsWith('fsiege_def_') ||
          b.id.startsWith('garrison_wave_') ||
          b.id.startsWith('ruler_guard_') ||
          b.isRulerBoss ||
          (b.kingdomId && isAtWarWithPlayer(this.player, b.kingdomId)) ||
          this.isEnemyHostileToPlayer(b)
      );
    }
    if (bFriendlyToPlayer) {
      return Boolean(
        a.id.startsWith('siege_atk_') ||
          a.id.startsWith('fsiege_def_') ||
          a.id.startsWith('garrison_wave_') ||
          a.id.startsWith('ruler_guard_') ||
          a.isRulerBoss ||
          (a.kingdomId && isAtWarWithPlayer(this.player, a.kingdomId)) ||
          this.isEnemyHostileToPlayer(a)
      );
    }

    if (a.kingdomId && b.kingdomId) {
      if (a.kingdomId === b.kingdomId) return false;
      // Same Crown Unity: kingdoms owned by the player OR by the same AI Empire NEVER fight each other!
      if (areRealmsUnderSameCrown(wp, a.kingdomId, b.kingdomId)) return false;
      const catA = POLITY_META[a.kingdomId].category;
      const catB = POLITY_META[b.kingdomId].category;
      // #38C: Pact of the Deep — evil factions never wage war against each other
      if (catA === 'evil' && catB === 'evil') return false;
      const treaty = getDiplomaticTreaty(wp, a.kingdomId, b.kingdomId);
      const rel = getDiplomaticRelation(wp, a.kingdomId, b.kingdomId);
      if (treaty === 'war' || rel <= -45) return true;
      if ((catA === 'good' && catB === 'evil') || (catA === 'evil' && catB === 'good')) return true;
      return false;
    }

    // #37 & #41: Kingdom patrols & guards fight wild monsters on the map!
    if (a.kingdomId && !b.kingdomId && !b.isBoss && (b.alignment ?? 'evil') === 'evil') {
      return POLITY_META[a.kingdomId].category !== 'evil';
    }
    if (b.kingdomId && !a.kingdomId && !a.isBoss && (a.alignment ?? 'evil') === 'evil') {
      return POLITY_META[b.kingdomId].category !== 'evil';
    }
    return false;
  }

  private runPlayerPersonalArmyUnitAi(en: EnemyEntity, dt: number): boolean {
    const sov = ensureSovereignArmy(this.player);
    const sq: ArmySquadId = en.playerSquadId ?? 'warriors';
    const cmd = sov.squadCommands[sq] ?? 'follow_me';
    const uDef = en.playerUnitTypeId ? PLAYER_ARMY_UNIT_DEFS[en.playerUnitTypeId] : undefined;

    // Order: return_to_base -> moves soldier from personal_army back to reserve cleanly
    if (cmd === 'return_to_base') {
      if (sov.postAllocations.personal_army > 0) {
        const moved = sov.postAllocations.personal_army;
        sov.postAllocations.personal_army = 0;
        sov.postAllocations.reserve += moved;
        sov.squadCommands[sq] = 'follow_me';
        this.callbacks.onToast(`Osobní vojsko (${moved} vojáků) se vrátilo na základnu do rezervy.`, 'info');
        this.callbacks.onHudSync();
      }
      en.state = 'dead';
      return true;
    }

    // Field Healer support pulse (#45F: Polní léčitel heals player & injured squadmates!)
    if (uDef?.isHealer && en.attackTimer <= 0) {
      const stats = this.getStats();
      if (this.player.hp > 0 && this.player.hp < stats.maxHp * 0.92 && Math.hypot(this.player.x - en.x, this.player.y - en.y) < 260) {
        en.attackTimer = 2.4;
        const heal = Math.round(24 + this.player.level * 1.6);
        this.player.hp = Math.min(stats.maxHp, this.player.hp + heal);
        this.addFloatingText(this.player.x, this.player.y - 36, `+${heal} Léčitel`, '#4ade80', 12);
        this.spawnParticles(this.player.x, this.player.y, '#4ade80', 6, 55, 'spell');
        return true;
      }
      const hurtAlly = this.nearbyPlayerSideUnits.find(
        (o) =>
          o.state !== 'dead' &&
          o.hp < o.maxHp * 0.85 &&
          Math.hypot(o.x - en.x, o.y - en.y) < 240
      );
      if (hurtAlly) {
        en.attackTimer = 2.2;
        const heal = Math.round(36 + this.player.level * 1.8);
        hurtAlly.hp = Math.min(hurtAlly.maxHp, hurtAlly.hp + heal);
        this.addFloatingText(hurtAlly.x, hurtAlly.y - 26, `+${heal}`, '#4ade80', 11);
        return true;
      }
    }

    // Determine tactical anchor based on the 8 Squad Commands (#46)
    const wp = ensureWorldPolitics(this.player);
    let anchorX = this.player.x;
    let anchorY = this.player.y;
    let scanRange = wp.activeForeignSiege ? 640 : 480;

    if (cmd === 'hold_position' || cmd === 'defend_area') {
      const saved = sov.squadAnchors?.[sq];
      anchorX = saved ? saved.x : this.player.x;
      anchorY = saved ? saved.y : this.player.y;
      scanRange = cmd === 'hold_position' ? 230 : 440;
    } else if (cmd === 'attack_target') {
      scanRange = 680;
    } else if (cmd === 'retreat') {
      anchorX = this.player.x - this.player.facing * 75;
      anchorY = this.player.y + 30;
      scanRange = 0; // Disengage from combat!
    } else if (cmd === 'escort_npc') {
      let bestNpc: WorldNPC | null = null;
      let bestD = 520;
      for (const npc of this.world.npcs) {
        if (this.player.slainCivilianNpcIds?.includes(npc.id)) continue;
        const d = Math.hypot(npc.x - this.player.x, npc.y - this.player.y);
        if (d < bestD) {
          bestD = d;
          bestNpc = npc;
        }
      }
      if (bestNpc) {
        anchorX = bestNpc.x;
        anchorY = bestNpc.y;
      }
      scanRange = 340;
    } else if (cmd === 'protect_caravan') {
      const car = this.player.worldPolitics?.caravans?.[0];
      if (car) {
        anchorX = car.currentTx * TILE_SIZE;
        anchorY = car.currentTy * TILE_SIZE;
      }
      scanRange = 380;
    }

    // Helper for smooth corner-sliding movement around castle buildings & stalls so player soldiers never freeze!
    const stepSoldierToward = (tx: number, ty: number) => {
      const sdx = tx - en.x;
      const sdy = ty - en.y;
      const sDist = Math.hypot(sdx, sdy);
      if (sDist < 1) return;
      const step = Math.min(sDist, en.moveSpeed * dt);
      const ux = sdx / sDist;
      const uy = sdy / sDist;
      const nx = ux * step;
      const ny = uy * step;
      let moved = false;
      if (!this.collidesWorld(en.x + nx, en.y, 10)) {
        en.x += nx;
        moved = true;
      }
      if (!this.collidesWorld(en.x, en.y + ny, 10)) {
        en.y += ny;
        moved = true;
      }
      if (!moved) {
        // Slide perpendicular around building collision corners
        const sign = (en.id.charCodeAt(en.id.length - 1) % 2 === 0 ? 1 : -1);
        const px = -uy * step * sign;
        const py = ux * step * sign;
        if (!this.collidesWorld(en.x + px, en.y + py, 10)) {
          en.x += px;
          en.y += py;
        } else if (!this.collidesWorld(en.x - px, en.y - py, 10)) {
          en.x -= px;
          en.y -= py;
        }
      }
    };

    // Evaluate threats (#46: distance to soldier OR player, boss/ruler danger, hostile WorldNPCs!)
    let bestFoe: EnemyEntity | null = null;
    let bestNpcFoe: WorldNPC | null = null;
    let bestScore = -999999;
    if (scanRange > 0 && !(en.hp < en.maxHp * 0.18 && uDef?.isRanged)) {
      for (const other of this.nearbyLivingActors) {
        if (other.state === 'dead' || !this.areEntitiesHostileToEachOther(en, other)) continue;
        const dAnchor = Math.hypot(other.x - anchorX, other.y - anchorY);
        const dSelf = Math.hypot(other.x - en.x, other.y - en.y);
        const d = Math.min(dAnchor, dSelf);
        if (d > scanRange) continue;
        let score = -d;
        if (other.isRulerBoss || other.isBoss) score += 220;
        if (cmd === 'attack_target' && (other.isBoss || other.isWallDefender)) score += 260;
        if (other.hp < other.maxHp * 0.35) score += 65;
        if (score > bestScore) {
          bestScore = score;
          bestFoe = other;
        }
      }
      if (!bestFoe) {
        for (const npc of this.world.npcs) {
          if (!this.isNpcHostileToPlayer(npc)) continue;
          const dAnchor = Math.hypot(npc.x - anchorX, npc.y - anchorY);
          const dSelf = Math.hypot(npc.x - en.x, npc.y - en.y);
          const d = Math.min(dAnchor, dSelf);
          if (d <= scanRange && -d > bestScore) {
            bestScore = -d;
            bestNpcFoe = npc;
          }
        }
      }
    }

    if (bestFoe || bestNpcFoe) {
      const fx = bestFoe ? bestFoe.x : bestNpcFoe!.x;
      const fy = bestFoe ? bestFoe.y : bestNpcFoe!.y;
      const fRad = bestFoe ? bestFoe.radius : 16;
      const dx = fx - en.x;
      const dy = fy - en.y;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > 3) en.facing = dx >= 0 ? 1 : -1;
      const reach = (uDef?.isRanged ? Math.max(175, en.attackRange) : Math.max(36, en.attackRange)) + fRad * 0.5;
      if (dist > reach && cmd !== 'hold_position') {
        stepSoldierToward(fx, fy);
      } else if (dist <= reach && en.attackTimer <= 0) {
        const rallyTempo = (en.rallyTimer ?? 0) > 0 ? 0.85 : 1;
        const stanceTempo = cmd === 'attack_target' ? 0.9 : 1;
        en.attackTimer = (uDef?.isRanged ? 0.95 : 0.78) * rallyTempo * stanceTempo;
        const sqColor = ARMY_SQUAD_META[sq].color;
        const ang = Math.atan2(dy, dx);
        if (bestFoe) {
          const spyMult = bestFoe.kingdomId ? getActiveSpyDamageBonus(this.player, bestFoe.kingdomId) : 1;
          const chargeMult = cmd === 'attack_target' ? 1.12 : 1;
          const mit = 100 / (100 + bestFoe.defense * 0.7);
          const dmg = Math.max(6, Math.round(en.dmg * chargeMult * spyMult * mit));
          bestFoe.hp -= dmg;
          bestFoe.hitFlash = 0.14;
          bestFoe.provoked = true;
          if (bestFoe.hp > 0) {
            this.maybeTriggerEnemyMoraleRout(bestFoe);
          }
          if (uDef?.isRanged) {
            this.projectiles.push({
              id: `pa_${this.projIdCounter++}`,
              fromPlayer: true,
              x: en.x,
              y: en.y,
              vx: Math.cos(ang) * 410,
              vy: Math.sin(ang) * 410,
              radius: 5,
              dmg,
              isCrit: false,
              isMagic: uDef.id === 'battle_mage' || uDef.id === 'dark_mage',
              color: sqColor,
              glowColor: sqColor,
              life: 0.75,
              maxLife: 0.75,
              pierce: 0,
              hitIds: new Set([bestFoe.id]),
            });
          } else {
            this.slashes.push({
              x: en.x,
              y: en.y,
              angle: ang,
              radius: 38,
              color: sqColor,
              life: 0.15,
              maxLife: 0.15,
            });
          }
          this.addFloatingText(bestFoe.x, bestFoe.y - 26, `${dmg}`, sqColor, 11);
          if (bestFoe.hp <= 0) {
            this.handleEnemyDeath(bestFoe);
            this.awardUnitKillAndPromote(en, en.name);
          }
        } else if (bestNpcFoe) {
          if (uDef?.isRanged) {
            this.projectiles.push({
              id: `pa_${this.projIdCounter++}`,
              fromPlayer: true,
              x: en.x,
              y: en.y,
              vx: Math.cos(ang) * 410,
              vy: Math.sin(ang) * 410,
              radius: 5,
              dmg: en.dmg,
              isCrit: false,
              isMagic: uDef.id === 'battle_mage' || uDef.id === 'dark_mage',
              color: sqColor,
              glowColor: sqColor,
              life: 0.65,
              maxLife: 0.65,
              pierce: 0,
              hitIds: new Set([bestNpcFoe.id]),
            });
          } else {
            this.slashes.push({
              x: en.x,
              y: en.y,
              angle: ang,
              radius: 38,
              color: sqColor,
              life: 0.15,
              maxLife: 0.15,
            });
          }
          this.damageWorldNpc(bestNpcFoe, en.dmg, true);
        }
      }
      return true;
    }

    // Active RPG Building Assault: Player soldiers automatically help smash hostile kingdom buildings during war or siege (even in follow_me)!
    if (cmd === 'attack_target' || cmd === 'follow_me' || cmd === 'defend_area' || wp.activeForeignSiege) {
      let targetBld: (typeof this.world.buildings)[number] | null = null;
      let bestBD = cmd === 'attack_target' || wp.activeForeignSiege ? 580 : 420;
      for (const b of this.world.buildings) {
        if (!b.foreignRealmId || (b.healthPct ?? 100) <= 0) continue;
        if (wp.polities[b.foreignRealmId]?.conqueredBy === 'player_kingdom') continue;
        if (wp.occupiedCities?.[b.foreignRealmId]) continue;
        const realmHostile =
          isAtWarWithPlayer(this.player, b.foreignRealmId) ||
          wp.activeForeignSiege?.realmId === b.foreignRealmId ||
          hasShortTermFactionAggro(this.player, b.foreignRealmId) ||
          Boolean(wp.polities[b.foreignRealmId]?.neutralityViolatedByPlayer);
        if (!realmHostile) continue;
        const d = Math.min(Math.hypot(b.x - en.x, b.y - en.y), Math.hypot(b.x - anchorX, b.y - anchorY));
        if (d < bestBD) {
          bestBD = d;
          targetBld = b;
        }
      }
      if (targetBld && targetBld.foreignRealmId) {
        const dx = targetBld.x - en.x;
        const dy = targetBld.y - en.y;
        const distB = Math.hypot(dx, dy);
        if (Math.abs(dx) > 3) en.facing = dx >= 0 ? 1 : -1;
        const stand = uDef?.isRanged
          ? Math.max(175, Math.max(targetBld.w, targetBld.h) * 0.65)
          : Math.max(targetBld.w, targetBld.h) * 0.54 + 22;
        if (distB > stand && cmd !== 'hold_position') {
          stepSoldierToward(targetBld.x, targetBld.y);
        } else if (en.attackTimer <= 0) {
          en.attackTimer = 1.05;
          const mult = uDef?.siegeDamageMult ?? 1.0;
          const clk = getWorldClock(this.player.playTimeSec);
          const pct = Math.round(2.4 * mult * 10) / 10;
          if (!wp.foreignBuildings?.[targetBld.id]) {
            syncForeignCityBuildings(this.overworldRef, this.player);
          }
          this.tryEscalateCapitalAlarmAndSiege(targetBld.foreignRealmId, targetBld.x, targetBld.y, true);
          const res = damageForeignCityBuilding(this.player, targetBld.id, pct, {
            day: clk.day,
            timeText: clk.timeText,
          });
          syncForeignCityBuildings(this.overworldRef, this.player);
          const ang = Math.atan2(dy, dx);
          if (uDef?.isRanged) {
            this.projectiles.push({
              id: `pa_bld_${this.projIdCounter++}`,
              fromPlayer: true,
              x: en.x,
              y: en.y,
              vx: Math.cos(ang) * 410,
              vy: Math.sin(ang) * 410,
              radius: 5,
              dmg: 0,
              isCrit: false,
              isMagic: false,
              color: '#fb923c',
              glowColor: '#fb923c',
              life: Math.min(0.45, distB / 410),
              maxLife: 0.45,
              pierce: 0,
              hitIds: new Set(),
            });
          } else {
            this.slashes.push({
              x: en.x,
              y: en.y,
              angle: ang,
              radius: 36,
              color: '#fb923c',
              life: 0.15,
              maxLife: 0.15,
            });
          }
          this.spawnParticles(targetBld.x, targetBld.y, '#fb923c', 5, 65, 'hit');
          this.addFloatingText(targetBld.x, targetBld.y - targetBld.h * 0.4, `-${pct} %`, '#fb923c', 11);
          if (res.rulerShouldSally) {
            this.spawnKingdomRulerBoss(targetBld.foreignRealmId);
          }
          if (res.conqueredNow) {
            this.celebratePhysicalKingdomConquest(targetBld.foreignRealmId);
          }
          if (res.consequenceNote) {
            this.callbacks.onToast(
              res.consequenceNote,
              res.conqueredNow || res.gateJustBreached ? 'gold' : 'danger'
            );
            this.callbacks.onHudSync();
          }
        }
        return true;
      }
    }

    // Formation movement around squad anchor
    const sqIdx = sq === 'warriors' ? 0 : sq === 'ranged' ? 1 : sq === 'heavy' ? 2 : 3;
    let hash = 0;
    for (let i = 0; i < en.id.length; i++) hash = (hash * 31 + en.id.charCodeAt(i)) | 0;
    const slotAng = sqIdx * (Math.PI / 2) + ((Math.abs(hash) % 7) - 3) * 0.22;
    const formRad = sq === 'ranged' || sq === 'special' ? 78 : 52;
    const formX = anchorX + Math.cos(slotAng) * formRad;
    const formY = anchorY + Math.sin(slotAng) * (formRad * 0.76);
    const fdx = formX - en.x;
    const fdy = formY - en.y;
    const fDist = Math.hypot(fdx, fdy);
    if (fDist > 560 && cmd === 'follow_me') {
      en.x = formX;
      en.y = formY;
    } else if (fDist > 14) {
      const step = Math.min(fDist, en.moveSpeed * dt);
      const nx = (fdx / fDist) * step;
      const ny = (fdy / fDist) * step;
      if (Math.abs(nx) > 0.1) en.facing = nx >= 0 ? 1 : -1;
      if (!this.collidesWorld(en.x + nx, en.y, 10)) en.x += nx;
      if (!this.collidesWorld(en.x, en.y + ny, 10)) en.y += ny;
    }
    return true;
  }

  private tryRunFactionBattleOrSiegeAi(en: EnemyEntity, dt: number): boolean {
    if (en.isPlayerArmyUnit) {
      return this.runPlayerPersonalArmyUnitAi(en, dt);
    }
    if (!en.kingdomId && !en.isPlayerGarrison && !en.isDarkAllyAid && !en.expeditionId && !en.fieldBattleId) {
      return false;
    }
    const order = this.player.ownKingdom?.garrisonOrder ?? 'defend_walls';
    const scanRange = en.fieldBattleId
      ? 960
      : en.id.startsWith('war_front_')
        ? 620
        : en.isPlayerGarrison && order === 'sally_forth'
          ? 480
          : en.isPlayerGarrison && order === 'protect_keep'
            ? 260
            : 380;

    let closestFoe: EnemyEntity | null = null;
    let closestDist = scanRange;
    for (const other of this.nearbyLivingActors) {
      if (other.state === 'dead' || other.id === en.id) continue;
      const d = Math.hypot(other.x - en.x, other.y - en.y);
      if (d >= closestDist) continue;
      if (this.areEntitiesHostileToEachOther(en, other)) {
        closestDist = d;
        closestFoe = other;
      }
    }

    if (closestFoe) {
      en.state = 'chase';
      const dx = closestFoe.x - en.x;
      const dy = closestFoe.y - en.y;
      if (Math.abs(dx) > 3) en.facing = dx >= 0 ? 1 : -1;
      const rangedDef = ENEMY_DEFS[en.kind]?.rangedAttack;
      const reach = (rangedDef ? Math.min(220, rangedDef.range * 0.85) : Math.max(28, en.attackRange)) + closestFoe.radius * 0.5;
      if (closestDist > reach && !en.isWallDefender) {
        const spd = en.moveSpeed * (en.slowTimer > 0 ? 0.65 : 1);
        const nx = (dx / Math.max(1, closestDist)) * spd * dt;
        const ny = (dy / Math.max(1, closestDist)) * spd * dt;
        if (!this.collidesWorld(en.x + nx, en.y, en.radius * 0.6)) en.x += nx;
        if (!this.collidesWorld(en.x, en.y + ny, en.radius * 0.6)) en.y += ny;
      } else if (en.attackTimer <= 0 && (closestDist <= reach || en.isWallDefender)) {
        en.attackTimer = Math.max(0.75, en.attackCooldown);
        const armorMit = 100 / (100 + closestFoe.defense * 0.72);
        const dmg = Math.max(5, Math.round(en.dmg * armorMit));
        closestFoe.hp -= dmg;
        closestFoe.hitFlash = 0.14;
        const slashColor = en.isPlayerGarrison
          ? '#38bdf8'
          : en.isDarkAllyAid
            ? '#c084fc'
            : en.kingdomId
              ? POLITY_META[en.kingdomId].accentColor
              : en.alignment === 'good'
                ? '#facc15'
                : '#ef4444';
        const ang = Math.atan2(dy, dx);
        if (rangedDef && closestDist > 52) {
          this.projectiles.push({
            id: `fb_${this.projIdCounter++}`,
            fromPlayer: Boolean(en.isPlayerGarrison),
            sourceFactionId: en.kingdomId,
            x: en.x,
            y: en.y,
            vx: Math.cos(ang) * rangedDef.speed,
            vy: Math.sin(ang) * rangedDef.speed,
            radius: 5,
            dmg,
            isCrit: false,
            isMagic: false,
            color: slashColor,
            glowColor: rangedDef.glowColor,
            life: 0.75,
            maxLife: 0.75,
            pierce: 0,
            hitIds: new Set([closestFoe.id]),
          });
        } else {
          this.slashes.push({
            x: en.x,
            y: en.y,
            angle: ang,
            radius: Math.max(30, en.attackRange + 6),
            color: slashColor,
            life: 0.14,
            maxLife: 0.14,
          });
        }
        if (Math.hypot(en.x - this.player.x, en.y - this.player.y) < 560) {
          this.addFloatingText(closestFoe.x, closestFoe.y - closestFoe.drawSize * 0.5, `${dmg}`, slashColor, 11);
        }
        if (closestFoe.hp <= 0) {
          closestFoe.hp = 0;
          closestFoe.state = 'dead';
          closestFoe.respawnTimer = 999999999;
          const killerIsPlayerSide = Boolean(
            en.isPlayerGarrison ||
              (en.kingdomId && isPlayerOwnedRealm(ensureWorldPolitics(this.player), en.kingdomId))
          );
          this.syncOnScreenUnitCasualty(closestFoe, killerIsPlayerSide);
          this.awardUnitKillAndPromote(en, en.name);
          this.spawnParticles(closestFoe.x, closestFoe.y, slashColor, 8, 90, 'hit');
        }
      }
      return true;
    }

    // #35-#36 & #43: Siege attackers strike player kingdom buildings when defenders aren't blocking them!
    const wp = ensureWorldPolitics(this.player);
    if (
      en.id.startsWith('siege_atk_') &&
      wp.activePlayerSiege?.phase === 'active' &&
      this.player.ownKingdom?.owned
    ) {
      let targetBuilding: (typeof this.world.buildings)[number] | null = null;
      let targetDist = 640;
      for (const b of this.world.buildings) {
        if (!b.ownBuildingId || (b.healthPct ?? 100) <= 0) continue;
        const d = Math.hypot(b.x - en.x, b.y - en.y);
        if (d < targetDist) {
          targetDist = d;
          targetBuilding = b;
        }
      }
      if (targetBuilding && targetBuilding.ownBuildingId) {
        en.state = 'chase';
        const dx = targetBuilding.x - en.x;
        const dy = targetBuilding.y - en.y;
        if (Math.abs(dx) > 3) en.facing = dx >= 0 ? 1 : -1;
        const standDist = Math.max(targetBuilding.w, targetBuilding.h) * 0.54 + 18;
        if (targetDist > standDist) {
          const nx = (dx / Math.max(1, targetDist)) * en.moveSpeed * dt;
          const ny = (dy / Math.max(1, targetDist)) * en.moveSpeed * dt;
          if (!this.collidesWorld(en.x + nx, en.y, en.radius * 0.6)) en.x += nx;
          if (!this.collidesWorld(en.x, en.y + ny, en.radius * 0.6)) en.y += ny;
        } else if (en.attackTimer <= 0 && this.siegeBuildingHitCooldown <= 0) {
          en.attackTimer = Math.max(1.0, en.attackCooldown);
          this.siegeBuildingHitCooldown = 0.85;
          const bId = targetBuilding.ownBuildingId;
          if (!this.player.ownKingdom.buildingHealth) this.player.ownKingdom.buildingHealth = {};
          const prevHp = this.player.ownKingdom.buildingHealth[bId] ?? 100;
          const nextHp = Math.max(0, prevHp - 4);
          this.player.ownKingdom.buildingHealth[bId] = nextHp;
          targetBuilding.healthPct = nextHp;
          if (nextHp <= 0 && prevHp > 0) {
            syncOwnKingdomBuildings(this.overworldRef, this.player);
            this.callbacks.onToast(`Budova ${targetBuilding.name} byla při obléhání ZNIČENA (0 %)!`, 'danger');
          }
          this.slashes.push({
            x: en.x,
            y: en.y,
            angle: Math.atan2(dy, dx),
            radius: 34,
            color: '#fb923c',
            life: 0.16,
            maxLife: 0.16,
          });
          this.spawnParticles(targetBuilding.x, targetBuilding.y, '#fb923c', 7, 75, 'hit');
          this.addFloatingText(targetBuilding.x, targetBuilding.y - targetBuilding.h * 0.45, `-4 % stavba`, '#fb923c', 12);
        }
        return true;
      }
    }

    // Dark allies gently follow near the player when no foe is in immediate range
    if (en.isDarkAllyAid && !en.provoked) {
      const dp = Math.hypot(this.player.x - en.x, this.player.y - en.y);
      if (dp > 110 && dp < 650) {
        const nx = ((this.player.x - en.x) / dp) * en.moveSpeed * 0.85 * dt;
        const ny = ((this.player.y - en.y) / dp) * en.moveSpeed * 0.85 * dt;
        if (Math.abs(nx) > 0.05) en.facing = nx >= 0 ? 1 : -1;
        if (!this.collidesWorld(en.x + nx, en.y, en.radius * 0.6)) en.x += nx;
        if (!this.collidesWorld(en.x, en.y + ny, en.radius * 0.6)) en.y += ny;
        return true;
      }
    }

    return false;
  }

  /**
   * Living Unit Veterancy: surviving soldiers, knights, legionnaires, and garrisons grow stronger
   * permanently with kills (Rank 1..4: ★ Ostřílený -> ★★ Veterán -> ★★★ Elitní -> ★★★★ Legenda).
   */
  private awardUnitKillAndPromote(
    unit: {
      name?: string;
      kills?: number;
      veteranRank?: number;
      hp: number;
      maxHp: number;
      dmg?: number;
      defense?: number;
      x?: number;
      y?: number;
    },
    displayName?: string
  ) {
    unit.kills = (unit.kills ?? 0) + 1;
    const prevRank = unit.veteranRank ?? 0;
    const nextRank =
      unit.kills >= 18 ? 4 : unit.kills >= 10 ? 3 : unit.kills >= 5 ? 2 : unit.kills >= 2 ? 1 : 0;
    if (nextRank <= prevRank) return;

    unit.veteranRank = nextRank;
    const rankLabels = ['', '★ Ostřílený', '★★ Veterán', '★★★ Elitní', '★★★★ Legenda'];
    const hpBoost = Math.max(18, Math.round(unit.maxHp * 0.18));
    unit.maxHp += hpBoost;
    unit.hp = Math.min(unit.maxHp, unit.hp + Math.round(unit.maxHp * 0.35));
    if (typeof unit.dmg === 'number') {
      unit.dmg = Math.max(unit.dmg + 3, Math.round(unit.dmg * 1.16));
    }
    if (typeof unit.defense === 'number') {
      unit.defense += 3;
    }
    if (unit.x !== undefined && unit.y !== undefined) {
      this.spawnParticles(unit.x, unit.y, '#fde047', 12, 90, 'spell');
      this.addFloatingText(
        unit.x,
        unit.y - 44,
        `${rankLabels[nextRank]}!`,
        '#fde047',
        12
      );
      if (Math.hypot(unit.x - this.player.x, unit.y - this.player.y) < 700) {
        this.pushCombatLog(
          `${displayName ?? unit.name ?? 'Jednotka'} dosáhl hodnosti ${rankLabels[nextRank]} (${unit.kills} zabití, +${hpBoost} HP, +16 % útok)!`,
          'loot'
        );
      }
    }
  }

  /**
   * Realistic Combat Morale & Routing: wounded non-boss kingdom soldiers/bandits can panic and flee
   * when below 24% HP while outnumbered or when their kingdom suffers heavy war exhaustion!
   */
  private maybeTriggerEnemyMoraleRout(en: EnemyEntity) {
    if (
      en.state === 'dead' ||
      en.isBoss ||
      en.isChampion ||
      en.isRulerBoss ||
      en.isWallDefender ||
      en.isPlayerArmyUnit ||
      en.isPlayerGarrison ||
      en.moraleBroken
    ) {
      return;
    }
    const hpRatio = en.hp / Math.max(1, en.maxHp);
    if (hpRatio > 0.24) return;

    const wp = ensureWorldPolitics(this.player);
    const exPct = en.kingdomId ? wp.polities[en.kingdomId]?.warExhaustionPct ?? 0 : 0;
    let nearbyPlayerAllies = 1; // Player counts as 1
    let nearbyEnemyComrades = 0;
    for (const actor of this.nearbyLivingActors) {
      if (actor.state === 'dead' || actor.id === en.id) continue;
      if (Math.hypot(actor.x - en.x, actor.y - en.y) > 240) continue;
      if (actor.isPlayerArmyUnit || actor.isPlayerGarrison || actor.isAlliedSiegeAid) {
        nearbyPlayerAllies++;
      } else if (actor.kingdomId && actor.kingdomId === en.kingdomId) {
        nearbyEnemyComrades++;
      }
    }
    const outnumbered = nearbyPlayerAllies >= nearbyEnemyComrades + 2;
    const routChance = (outnumbered ? 0.36 : 0.1) + (exPct >= 55 ? 0.22 : 0);
    if (Math.random() < routChance) {
      en.moraleBroken = true;
      en.routTimer = 6.5;
      this.addFloatingText(en.x, en.y - en.drawSize * 0.72, 'ÚPRK!', '#fbbf24', 12);
    }
  }

  /** Battlefield Inspiration: nearby player soldiers gain a 5s +15% attack tempo surge when an enemy falls! */
  private rallyNearbyPlayerUnits(x: number, y: number) {
    for (const ally of this.nearbyPlayerSideUnits) {
      if (ally.state === 'dead' || ally.hp <= 0) continue;
      if (Math.hypot(ally.x - x, ally.y - y) <= 230) {
        ally.rallyTimer = Math.max(ally.rallyTimer ?? 0, 5.0);
      }
    }
  }
}

