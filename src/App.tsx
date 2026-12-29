import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AssetCodexModal } from './components/AssetCodexModal';
import { BorderTerritoryModal } from './components/BorderTerritoryModal';
import { CharacterSkillModal } from './components/CharacterSkillModal';
import { CraftingBaseModal, CraftingModalTab, LegendaryFusionRequest } from './components/CraftingBaseModal';
import { GameHUD } from './components/GameHUD';
import { InventoryModal } from './components/InventoryModal';
import { KingdomKarmaModal, KingdomModalTab } from './components/KingdomKarmaModal';
import { KnightsModal } from './components/KnightsModal';
import { Level40UnlockModal } from './components/Level40UnlockModal';
import { LoreModal } from './components/LoreModal';
import { NpcDialogueModal } from './components/NpcDialogueModal';
import { OnboardingTutorialModal } from './components/OnboardingTutorialModal';
import { PoliticsModalTab, PoliticsWorldModal } from './components/PoliticsWorldModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { QuestMapModal } from './components/QuestMapModal';
import { ReleaseInfoModal, ReleaseInfoTab } from './components/ReleaseInfoModal';
import { SettingsModalTab, SettingsMultiplayerModal } from './components/SettingsMultiplayerModal';
import { TitleScreen } from './components/TitleScreen';
import { VictoryGameOverModal } from './components/VictoryGameOverModal';
import { loadAllGameSprites } from './game/assets';
import { sfx } from './game/audio';
import { btCoop, extractP2PSignalCode, extractRoomCode } from './game/bluetoothMultiplayer';
import {
  appendWorldChronicle,
  BASE_UPGRADE_DEFS,
  canClassEquipItem,
  computeEvilArmyUpkeep,
  computeOwnKingdomEconomy,
  computePlayerStats,
  createInitialPlayerState,
  createInventoryItem,
  DARK_CONTRACT_DEFS,
  DARK_RITUAL_DEFS,
  EVIL_ARMY_ORDER_DEFS,
  EVIL_ARMY_RECRUIT_DEFS,
  GATHERING_TOOL_DEFS,
  getDarkContractProgress,
  getEvilUnitPromoteCost,
  getItemDisplayName,
  getItemRarity,
  getMerchantPricingModifiers,
  getOwnBuildingLevel,
  getOwnBuildingUpgradeCost,
  getOwnKingdomPlot,
  getShadowMarketPrice,
  getWorldClock,
  HERO_CLASSES,
  InventorySortMode,
  isEvilToleratingPlayer,
  isKingdomKingSlain,
  ITEMS,
  KINGDOM_REALM_DEFS,
  KNIGHT_DEFS,
  LORE_ENTRIES,
  OWN_KINGDOM_BUILDINGS,
  OWN_KINGDOM_GRID_COLS,
  OWN_KINGDOM_GRID_ROWS,
  OWN_KINGDOM_MAX_BUILDING_LEVEL,
  OWN_KINGDOM_MIN_LEVEL,
  QUESTS,
  ShadowMarketOffer,
  SKILL_TREES,
  sortInventoryItems,
  UNIVERSAL_SKILLS,
} from './game/data';
import {
  adjustBorderTerritoryGarrison,
  applyCityOccupationDecision,
  appointCityGovernor,
  buildOrUpgradeBorderTerritory,
  buyOrUpgradeOccupiedCityBuilding,
  adjustOccupiedCityGarrison,
  captureBorderTerritory,
  collectAllOccupiedCityResources,
  DEFAULT_KINGDOM_REPUTATIONS,
  DiplomaticActionKind,
  ensureWorldPolitics,
  executeDiplomaticAction,
  getRepairCostForBuilding,
  joinFieldBattleSide,
  liberateOwnKingdomByRansom,
  maybeLaunchPlayerSiege,
  POLITY_META,
  pushWorldNews,
  rallyEmergencyMilitia,
  reinforceConqueredProvinceGarrison,
  releaseConqueredProvinceAsAlly,
  repairBorderTerritoryStructure,
  repairConqueredProvinceBuildings,
  requestAllyJoinWar,
  resolveKingdomEvent,
  respondToPeaceOffer,
  respondToSurrenderOffer,
  sendRoyalUltimatum,
  sendSpyMission,
  setOccupiedCityTaxPolicy,
  startForeignCitySiege,
  takeOverForeignKingdom,
} from './game/politicsWorld';
import {
  ARMY_POST_META,
  ARMY_SQUAD_COMMANDS,
  ARMY_SQUAD_META,
  canRecruitArmyUnit,
  ensureSovereignArmy,
  getPersonalArmySquadBreakdown,
  PLAYER_ARMY_UNIT_DEFS,
  syncArmyPostTotals,
} from './game/sovereignArmy';
import { GameEngine } from './game/engine';
import {
  deleteSaveSlot,
  hydratePlayerFromSave,
  listSaveSlots,
  loadSettings,
  parseImportedSaveJson,
  saveSettings,
  saveToSlot,
} from './game/saveSystem';
import {
  AllocatedStats,
  ArmyPostAssignment,
  ArmySquadCommand,
  ArmySquadId,
  BaseUpgrades,
  BorderTerritoryStructureKind,
  CityBuildingKind,
  CityGovernorId,
  CityOccupationMode,
  CraftingRecipe,
  DialogueChoice,
  EquipSlot,
  EvilArmyOrder,
  GameScreen,
  GameSettings,
  GatheringToolKind,
  HeroClassId,
  KingdomRealmId,
  LoreEntry,
  OwnKingdomBuildingId,
  OwnKingdomGarrisonOrder,
  OwnKingdomPlotId,
  PlayerArmyUnitId,
  SaveSlotData,
  SignpostDef,
  UniversalSkillId,
  VictoryPathId,
  WorldNPC,
} from './game/types';
import {
  ensureSafePlayerPosition,
  generateWorld,
  SANCTUARY_TX,
  SANCTUARY_TY,
  SVETLOHRAD_MAX_Y,
  SVETLOHRAD_TX,
  syncForeignCityBuildings,
  syncOwnKingdomBuildings,
  VESPER_TX,
  VESPER_TY,
} from './game/worldGen';

type ActiveModal =
  | null
  | { type: 'inventory'; merchant: boolean }
  | { type: 'skills'; tab: 'skills' | 'universal' | 'stats' }
  | { type: 'crafting'; tab: CraftingModalTab }
  | { type: 'quests'; tab: 'quests' | 'world' }
  | { type: 'knights' }
  | { type: 'kingdom'; tab: KingdomModalTab }
  | { type: 'politics'; tab: PoliticsModalTab }
  | { type: 'border_territory'; territoryId: string }
  | { type: 'codex'; tab?: 'handbook' | 'bestiary' | 'lore' | 'world' | 'items' | 'assets' }
  | { type: 'lore'; entry: LoreEntry }
  | { type: 'dialogue'; npc: WorldNPC }
  | { type: 'tutorial'; isFirstTime?: boolean }
  | { type: 'level40_unlock' }
  | { type: 'release_info'; tab: ReleaseInfoTab }
  | { type: 'settings'; tab: SettingsModalTab };

interface ToastMsg {
  id: number;
  text: string;
  tone: 'info' | 'gold' | 'danger' | 'quest';
}

export default function App() {
  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [activeVictoryId, setActiveVictoryId] = useState<VictoryPathId | undefined>(undefined);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [saveSlots, setSaveSlots] = useState<(SaveSlotData | null)[]>(() => listSaveSlots());
  const [activeSlotIndex, setActiveSlotIndex] = useState<number>(0);
  const [modal, setModal] = useState<ActiveModal>(null);
  const [pendingUrlRoomCode, setPendingUrlRoomCode] = useState<string>('');
  const [pendingUrlP2POffer, setPendingUrlP2POffer] = useState<string>('');
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const [, setHudTick] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const activeSlotRef = useRef<number>(0);
  const keysRef = useRef<Set<string>>(new Set());
  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const toastIdRef = useRef(1);

  const persistNow = useCallback((slotOverride?: number) => {
    const eng = engineRef.current;
    if (!eng) return;
    const slotIdx = slotOverride ?? activeSlotRef.current;
    const safePos = eng.getSaveablePosition();
    const savePlayer = { ...eng.player, x: safePos.x, y: safePos.y };
    saveToSlot(slotIdx, savePlayer, eng.getOpenedChestIds());
  }, []);

  // Sync audio enabled flag with settings
  useEffect(() => {
    sfx.enabled = settings.soundEnabled;
    if (engineRef.current) {
      engineRef.current.settings = settings;
    }
  }, [settings]);

  // Preload all 6 generated pixel art sprite sheets upfront + check ?coop_room / ?p2p_offer invite link
  useEffect(() => {
    loadAllGameSprites().catch(() => {});
    try {
      const params = new URLSearchParams(window.location.search);
      const rawRoom = params.get('coop_room');
      const rawOffer = params.get('p2p_offer');
      let changed = false;
      if (rawRoom) {
        const cleanRoom = extractRoomCode(rawRoom);
        if (cleanRoom) {
          setPendingUrlRoomCode(cleanRoom);
          setModal({ type: 'settings', tab: 'multiplayer' });
        }
        params.delete('coop_room');
        changed = true;
      }
      if (rawOffer) {
        const clean = extractP2PSignalCode(rawOffer);
        if (clean) {
          setPendingUrlP2POffer(clean);
          setModal({ type: 'settings', tab: 'multiplayer' });
        }
        params.delete('p2p_offer');
        changed = true;
      }
      if (changed) {
        const nextQuery = params.toString();
        const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // Ignore URL parsing issues in restricted environments
    }
    return () => {
      engineRef.current?.dispose();
    };
  }, []);

  const pushToast = useCallback((text: string, tone: ToastMsg['tone'] = 'info') => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const triggerHudSync = useCallback(() => {
    engineRef.current?.invalidateStatsCache();
    setHudTick((t) => t + 1);
  }, []);

  const handleOpenNpc = useCallback((npc: WorldNPC) => {
    setModal({ type: 'dialogue', npc });
  }, []);

  const handleReadSignpost = useCallback(
    (sign: SignpostDef) => {
      pushToast(`${sign.title}: ${sign.lines.join('  •  ')}`, 'info');
    },
    [pushToast]
  );

  const handleReadLore = useCallback((entry: LoreEntry) => {
    setModal({ type: 'lore', entry });
  }, []);

  const handleOpenBorderTerritory = useCallback((territoryId: string) => {
    setModal({ type: 'border_territory', territoryId });
  }, []);

  const launchEngine = useCallback(
    (slotIndex: number, playerState: ReturnType<typeof createInitialPlayerState>, openedChests: string[]) => {
      engineRef.current?.dispose();
      const world = generateWorld(openedChests, playerState.worldIndex ?? 0);
      syncOwnKingdomBuildings(world, playerState);
      syncForeignCityBuildings(world, playerState);
      ensureSafePlayerPosition(world, playerState);
      activeSlotRef.current = slotIndex;
      const engine = new GameEngine(
        world,
        playerState,
        settings,
        {
          onHudSync: triggerHudSync,
          onToast: pushToast,
          onOpenNpc: handleOpenNpc,
          onReadSignpost: handleReadSignpost,
          onReadLore: handleReadLore,
          onOpenBorderTerritory: handleOpenBorderTerritory,
          onAutoSave: () => persistNow(slotIndex),
          onReachLevel40: () => {
            sfx.playVictory();
            setModal({ type: 'level40_unlock' });
            persistNow(slotIndex);
            triggerHudSync();
          },
          onVictory: (victoryId) => {
            setActiveVictoryId(victoryId ?? playerState.lastVictoryId ?? 'malakor_slain');
            setScreen('VICTORY');
            engine.setPaused(true);
          },
          onGameOver: () => {
            setScreen('GAME_OVER');
            engine.setPaused(true);
          },
        },
        openedChests
      );
      engineRef.current = engine;
      setActiveSlotIndex(slotIndex);
      if (!playerState.introTutorialCompleted && playerState.level < 40 && playerState.playTimeSec < 5) {
        setModal({ type: 'tutorial', isFirstTime: true });
      } else {
        setModal(null);
      }
      setScreen('PLAYING');
      triggerHudSync();
    },
    [
      settings,
      triggerHudSync,
      pushToast,
      handleOpenNpc,
      handleReadSignpost,
      handleReadLore,
      handleOpenBorderTerritory,
      persistNow,
    ]
  );

  const handleStartNewGame = (slotIndex: number, heroClass: HeroClassId, heroName: string) => {
    const freshPlayer = createInitialPlayerState(heroClass, heroName);
    saveToSlot(slotIndex, freshPlayer, []);
    setSaveSlots(listSaveSlots());
    launchEngine(slotIndex, freshPlayer, []);
    pushToast('Vítej v Útočišti! Promluv si se Stařešinou Aldricem nebo vyraz na sever do Šeptajícího hvozdu.', 'quest');
  };

  const handleLoadSave = (slot: SaveSlotData) => {
    const hydrated = hydratePlayerFromSave(slot);
    launchEngine(slot.slotIndex, hydrated, slot.openedChestIds ?? []);
    pushToast(`Pozice ${slot.slotIndex + 1} načtena.`, 'info');
  };

  const handleSaveToSlot = useCallback(
    (slotIndex: number) => {
      const eng = engineRef.current;
      if (!eng) return;
      const safePos = eng.getSaveablePosition();
      const savePlayer = { ...eng.player, x: safePos.x, y: safePos.y };
      saveToSlot(slotIndex, savePlayer, eng.getOpenedChestIds());
      setSaveSlots(listSaveSlots());
      pushToast(`Hra uložena do pozice ${slotIndex + 1}.`, 'gold');
    },
    [pushToast]
  );

  // Pause engine whenever a modal is open during gameplay & lazily refresh save slots only when viewing Title/Settings
  useEffect(() => {
    if (screen === 'TITLE' || modal?.type === 'settings') {
      setSaveSlots(listSaveSlots());
    }
    const eng = engineRef.current;
    if (!eng) return;
    eng.setPaused(screen !== 'PLAYING' || modal !== null);
  }, [screen, modal]);

  // Periodic offline auto-save every 30 seconds while playing (no main-thread listSaveSlots re-parse!)
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const id = setInterval(() => {
      const eng = engineRef.current;
      if (!eng || eng.player.hp <= 0) return;
      const safePos = eng.getSaveablePosition();
      const savePlayer = { ...eng.player, x: safePos.x, y: safePos.y };
      saveToSlot(activeSlotIndex, savePlayer, eng.getOpenedChestIds());
    }, 30000);
    return () => clearInterval(id);
  }, [screen, activeSlotIndex]);

  // Main 60 FPS Canvas Game Loop
  useEffect(() => {
    if (screen === 'TITLE') return;
    let rafId = 0;
    let lastTime = performance.now();

    const syncKeyboardVector = () => {
      const eng = engineRef.current;
      if (!eng) return;
      const keys = keysRef.current;
      let kx = 0;
      let ky = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) ky -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) ky += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;

      if (Math.abs(joyVecRef.current.x) > 0.05 || Math.abs(joyVecRef.current.y) > 0.05) {
        eng.moveInputX = joyVecRef.current.x;
        eng.moveInputY = joyVecRef.current.y;
      } else {
        eng.moveInputX = kx;
        eng.moveInputY = ky;
      }
    };

    const effectiveFps = settings.powerSaver
      ? Math.min(settings.maxFps ?? 60, 30)
      : (settings.maxFps ?? 60);
    const minFrameMs = 1000 / Math.max(15, effectiveFps);
    const lowDpr = settings.powerSaver || settings.graphicsQuality === 'low';

    const frame = (now: number) => {
      const elapsedMs = now - lastTime;
      if (elapsedMs < minFrameMs - 0.5) {
        rafId = requestAnimationFrame(frame);
        return;
      }
      const dt = elapsedMs / 1000;
      lastTime = now;

      const canvas = canvasRef.current;
      const eng = engineRef.current;
      if (canvas && eng) {
        const dpr = Math.min(window.devicePixelRatio || 1, lowDpr ? 1 : 1.5);
        const w = window.innerWidth;
        const h = window.innerHeight;
        const targetW = Math.floor(w * dpr);
        const targetH = Math.floor(h * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          syncKeyboardVector();
          eng.update(dt);
          ctx.save();
          ctx.scale(dpr, dpr);
          eng.render(ctx, w, h);
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [screen, settings.graphicsQuality, settings.maxFps, settings.powerSaver]);

  // Keyboard shortcuts
  useEffect(() => {
    if (screen !== 'PLAYING') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keysRef.current.add(e.code);

      if (e.code === 'Escape') {
        setModal((prev) => (prev ? null : { type: 'settings', tab: 'graphics' }));
        return;
      }

      if (e.code === 'KeyI') {
        setModal((prev) => (prev?.type === 'inventory' ? null : { type: 'inventory', merchant: false }));
        return;
      }
      if (e.code === 'KeyK') {
        setModal((prev) => (prev?.type === 'skills' ? null : { type: 'skills', tab: 'skills' }));
        return;
      }
      if (e.code === 'KeyC') {
        setModal((prev) => (prev?.type === 'crafting' ? null : { type: 'crafting', tab: 'crafting' }));
        return;
      }
      if (e.code === 'KeyJ' || e.code === 'KeyM') {
        setModal((prev) => (prev?.type === 'quests' ? null : { type: 'quests', tab: e.code === 'KeyM' ? 'world' : 'quests' }));
        return;
      }
      if (e.code === 'KeyG') {
        setModal((prev) => (prev?.type === 'kingdom' ? null : { type: 'kingdom', tab: 'kingdom' }));
        return;
      }
      if (e.code === 'KeyP') {
        setModal((prev) => (prev?.type === 'politics' ? null : { type: 'politics', tab: 'map' }));
        return;
      }

      if (modal !== null) return;
      const eng = engineRef.current;
      if (!eng) return;

      if (e.code === 'Space') {
        e.preventDefault();
        eng.pointerAimWorld = null;
        eng.attackHeld = true;
      } else if (e.code === 'KeyQ' || e.code === 'Digit1') {
        eng.triggerSkill1();
      } else if (e.code === 'KeyE' || e.code === 'Digit2' || e.code === 'ShiftLeft') {
        eng.triggerSkill2();
      } else if (e.code === 'KeyF') {
        eng.triggerInteract();
      } else if (e.code === 'KeyR') {
        eng.useQuickPotion();
      } else if (e.code === 'KeyZ') {
        const nextZ = eng.cycleCameraZoom();
        pushToast(`Přiblížení kamery: ${nextZ.toFixed(1)}×`, 'info');
        triggerHudSync();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
      if (e.code === 'Space' && engineRef.current) {
        engineRef.current.attackHeld = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      keysRef.current.clear();
    };
  }, [screen, modal]);

  // === RPG UI ACTION HANDLERS ===
  const handleEquip = (itemUid: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const idx = eng.player.inventory.findIndex((i) => i.uid === itemUid);
    if (idx < 0) return;
    const item = eng.player.inventory[idx];
    const def = ITEMS[item.defId];
    if (!def || !def.slot) return;

    const check = canClassEquipItem(eng.player.activeClass, def);
    if (!check.ok) {
      pushToast(check.reason || 'Nelze vybavit.', 'danger');
      return;
    }

    const clsProg = eng.player.classes[eng.player.activeClass];
    const prev = clsProg.equipped[def.slot];
    clsProg.equipped[def.slot] = item;
    eng.player.inventory.splice(idx, 1);
    if (prev) eng.player.inventory.push(prev);

    const st = computePlayerStats(eng.player);
    eng.player.hp = Math.min(eng.player.hp, st.maxHp);
    eng.player.mana = Math.min(eng.player.mana, st.maxMana);
    sfx.playPickup();
    triggerHudSync();
  };

  const handleUnequip = (slot: EquipSlot) => {
    const eng = engineRef.current;
    if (!eng) return;
    const clsProg = eng.player.classes[eng.player.activeClass];
    const eq = clsProg.equipped[slot];
    if (!eq) return;
    delete clsProg.equipped[slot];
    eng.player.inventory.push(eq);
    persistNow();
    triggerHudSync();
  };

  const handleDropItem = (itemUid: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const idx = eng.player.inventory.findIndex((i) => i.uid === itemUid);
    if (idx < 0) return;
    const removed = eng.player.inventory[idx];
    const def = ITEMS[removed.defId];
    eng.player.inventory.splice(idx, 1);
    persistNow();
    pushToast(`Smazáno: ${def?.name ?? 'Předmět'} (uloženo).`, 'info');
    triggerHudSync();
  };

  const handleSplitItem = (itemUid: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const item = eng.player.inventory.find((i) => i.uid === itemUid);
    if (!item || item.quantity <= 1) return;
    const half = Math.floor(item.quantity / 2);
    item.quantity -= half;
    eng.player.inventory.push(createInventoryItem(item.defId, half, item.bonusStats, item.rarityOverride));
    persistNow();
    triggerHudSync();
  };

  const handleSortInventory = (mode: InventorySortMode) => {
    const eng = engineRef.current;
    if (!eng || mode === 'manual') return;
    const sorted = sortInventoryItems(eng.player.inventory, mode, eng.player.activeClass);
    const changed =
      sorted.length === eng.player.inventory.length &&
      sorted.some((it, idx) => it.uid !== eng.player.inventory[idx]?.uid);
    if (!changed) return;
    eng.player.inventory = sorted;
    persistNow();
    triggerHudSync();
  };

  const handleSellItem = (itemUid: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const idx = eng.player.inventory.findIndex((i) => i.uid === itemUid);
    if (idx < 0) return;
    const item = eng.player.inventory[idx];
    const def = ITEMS[item.defId];
    if (!def || def.value <= 0) return;
    const { sellMult } = getMerchantPricingModifiers(eng.player);
    const unitPrice = Math.max(1, Math.floor(def.value * sellMult));
    eng.player.gold += unitPrice;
    item.quantity -= 1;
    if (item.quantity <= 0) eng.player.inventory.splice(idx, 1);
    sfx.playPickup();
    persistNow();
    pushToast(`Prodáno: ${def.name} (+${unitPrice} zlata)`, 'gold');
    triggerHudSync();
  };

  const handleSellStack = (itemUid: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const idx = eng.player.inventory.findIndex((i) => i.uid === itemUid);
    if (idx < 0) return;
    const item = eng.player.inventory[idx];
    const def = ITEMS[item.defId];
    if (!def || def.value <= 0) return;
    const qty = item.quantity;
    const { sellMult } = getMerchantPricingModifiers(eng.player);
    const totalPrice = Math.max(1, Math.floor(def.value * sellMult)) * qty;
    eng.player.gold += totalPrice;
    eng.player.inventory.splice(idx, 1);
    sfx.playPickup();
    persistNow();
    pushToast(`Prodáno: ${def.name} ×${qty} (+${totalPrice} zlata)`, 'gold');
    triggerHudSync();
  };

  const handleHireKnight = (knightId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const def = KNIGHT_DEFS.find((k) => k.id === knightId);
    if (!def) return;
    eng.player.hiredKnights = eng.player.hiredKnights ?? [];
    if (eng.player.hiredKnights.some((k) => k.knightId === knightId)) return;
    if (eng.player.gold < def.hireCost) {
      pushToast('Nemáš dost zlata na najmutí rytíře!', 'danger');
      return;
    }
    eng.player.gold -= def.hireCost;
    const activeCount = eng.player.hiredKnights.filter((k) => k.active).length;
    const willBeActive = activeCount < 3;
    const maxHp = Math.round(def.maxHpBase + eng.player.level * 28);
    eng.player.hiredKnights.push({
      knightId: def.id,
      active: willBeActive,
      hp: maxHp,
      x: eng.player.x + 36,
      y: eng.player.y + 18,
    });
    sfx.playQuestComplete();
    persistNow();
    pushToast(
      willBeActive
        ? `${def.name} se připojil do tvé aktivní družiny!`
        : `${def.name} najat do zálohy (máš už 3 aktivní rytíře).`,
      'gold'
    );
    triggerHudSync();
  };

  const handleToggleKnightActive = (knightId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.player.hiredKnights = eng.player.hiredKnights ?? [];
    const k = eng.player.hiredKnights.find((x) => x.knightId === knightId);
    const def = KNIGHT_DEFS.find((d) => d.id === knightId);
    if (!k) return;
    if (k.active) {
      k.active = false;
      pushToast('Rytíř přesunut do zálohy.', 'info');
    } else {
      const activeCount = eng.player.hiredKnights.filter((x) => x.active).length;
      if (activeCount >= 3) {
        pushToast('Maximálně mohou bojovat 3 aktivní rytíři najednou!', 'danger');
        return;
      }
      const maxHp = def ? Math.round(def.maxHpBase + eng.player.level * 28) : 240;
      k.active = true;
      k.x = eng.player.x + 36;
      k.y = eng.player.y + 18;
      k.hp = Math.max(k.hp, Math.round(maxHp * 0.6));
      pushToast('Rytíř povolán po tvůj bok!', 'gold');
    }
    sfx.playPickup();
    persistNow();
    triggerHudSync();
  };

  const handleBuyItem = (defId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const def = ITEMS[defId];
    if (!def) return;
    const { buyMult } = getMerchantPricingModifiers(eng.player);
    const price = Math.max(5, Math.round(def.value * buyMult));
    if (eng.player.gold < price) {
      pushToast('Nemáš dost zlata!', 'danger');
      return;
    }
    if (!eng.addItemToInventory(createInventoryItem(defId, 1))) return;
    eng.player.gold -= price;
    sfx.playPickup();
    persistNow();
    pushToast(`Zakoupeno: ${def.name}`, 'gold');
    triggerHudSync();
  };

  const handleUnlockAtlas = (): boolean => {
    const eng = engineRef.current;
    if (!eng) return false;
    if (eng.player.atlasUnlocked) return true;
    const COST = 10000;
    if (eng.player.gold < COST) {
      pushToast(`Na Královský velký atlas potřebuješ ${COST.toLocaleString('cs-CZ')} zlata!`, 'danger');
      return false;
    }
    eng.player.gold -= COST;
    eng.player.atlasUnlocked = true;
    sfx.playQuestComplete();
    persistNow();
    pushToast('Odemčeno: Královský velký atlas! Nyní můžeš mapu zvětšit přes celou obrazovku.', 'gold');
    triggerHudSync();
    return true;
  };

  const handleUpgradeSkill = (nodeId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const clsProg = eng.player.classes[eng.player.activeClass];
    const node = SKILL_TREES[eng.player.activeClass].find((n) => n.id === nodeId);
    if (!node || clsProg.skillPoints <= 0) return;
    const curRank = clsProg.skillRanks[nodeId] ?? 0;
    if (curRank >= node.maxRank) return;
    if (node.requires && (clsProg.skillRanks[node.requires] ?? 0) <= 0) return;

    clsProg.skillPoints -= 1;
    clsProg.skillRanks[nodeId] = curRank + 1;
    sfx.playLevelUp();
    pushToast(`Schopnost vylepšena: ${node.name} (${curRank + 1}/${node.maxRank})`, 'quest');
    triggerHudSync();
  };

  const handleUpgradeUniversalSkill = (skillId: UniversalSkillId) => {
    const eng = engineRef.current;
    if (!eng) return;
    if ((eng.player.universalSkillPoints ?? 0) <= 0) return;
    const def = UNIVERSAL_SKILLS.find((s) => s.id === skillId);
    if (!def) return;
    const curRank = eng.player.universalSkills?.[skillId] ?? 0;
    if (curRank >= def.maxRank) return;
    eng.player.universalSkillPoints = (eng.player.universalSkillPoints ?? 0) - 1;
    if (!eng.player.universalSkills) eng.player.universalSkills = {};
    eng.player.universalSkills[skillId] = curRank + 1;
    sfx.playLevelUp();
    persistNow();
    pushToast(`Dovednost vylepšena: ${def.name} (${curRank + 1}/${def.maxRank})`, 'quest');
    triggerHudSync();
  };

  const handleAllocateStat = (statKey: keyof AllocatedStats) => {
    const eng = engineRef.current;
    if (!eng) return;
    if ((eng.player.statPoints ?? 0) <= 0) return;
    eng.player.statPoints = (eng.player.statPoints ?? 0) - 1;
    if (!eng.player.allocatedStats) {
      eng.player.allocatedStats = { vit: 0, str: 0, dex: 0, int: 0 };
    }
    eng.player.allocatedStats[statKey] += 1;
    const st = computePlayerStats(eng.player);
    if (statKey === 'vit') eng.player.hp = Math.min(st.maxHp, eng.player.hp + 18);
    if (statKey === 'int') eng.player.mana = Math.min(st.maxMana, eng.player.mana + 14);
    sfx.playPickup();
    const labels: Record<keyof AllocatedStats, string> = {
      vit: 'Vitalita',
      str: 'Síla',
      dex: 'Obratnost',
      int: 'Inteligence',
    };
    pushToast(`Zvýšeno: ${labels[statKey]} (+1)`, 'gold');
    triggerHudSync();
  };

  const handleSwitchClass = (newClass: HeroClassId) => {
    const eng = engineRef.current;
    if (!eng || eng.currentBiome !== 'sanctuary') return;
    eng.player.activeClass = newClass;
    const st = computePlayerStats(eng.player);
    eng.player.hp = st.maxHp;
    eng.player.mana = st.maxMana;
    eng.player.skill1Cd = 0;
    eng.player.skill2Cd = 0;
    sfx.playLevelUp();
    pushToast(`Přepnul jsi na třídu: ${HERO_CLASSES[newClass].name}!`, 'gold');
    triggerHudSync();
  };

  const consumeMaterials = (mats: { itemDefId: string; qty: number }[]): boolean => {
    const eng = engineRef.current;
    if (!eng) return false;
    for (const m of mats) {
      const total = eng.player.inventory
        .filter((i) => i.defId === m.itemDefId)
        .reduce((a, b) => a + b.quantity, 0);
      if (total < m.qty) return false;
    }
    for (const m of mats) {
      let rem = m.qty;
      for (let i = eng.player.inventory.length - 1; i >= 0 && rem > 0; i--) {
        const it = eng.player.inventory[i];
        if (it.defId !== m.itemDefId) continue;
        const take = Math.min(rem, it.quantity);
        it.quantity -= take;
        rem -= take;
        if (it.quantity <= 0) eng.player.inventory.splice(i, 1);
      }
    }
    return true;
  };

  const handleCraft = (recipe: CraftingRecipe) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (eng.player.gold < recipe.goldCost) return;
    if (!consumeMaterials(recipe.materials)) return;
    eng.player.gold -= recipe.goldCost;
    eng.addItemToInventory(createInventoryItem(recipe.outputItemId, recipe.outputQty));
    sfx.playQuestComplete();
    persistNow();
    pushToast(`Vyrobeno: ${recipe.name}`, 'gold');
    triggerHudSync();
  };

  const handleUpgradeBase = (key: keyof BaseUpgrades) => {
    const eng = engineRef.current;
    if (!eng) return;
    const def = BASE_UPGRADE_DEFS.find((b) => b.key === key);
    if (!def) return;
    const curLvl = eng.player.baseUpgrades[key];
    if (curLvl >= 3) return;
    const cost = def.costs[curLvl - 1];
    if (!cost || eng.player.gold < cost.gold) return;
    if (!consumeMaterials(cost.materials)) return;

    eng.player.gold -= cost.gold;
    eng.player.baseUpgrades[key] = curLvl + 1;
    sfx.playLevelUp();
    pushToast(`${def.name} vylepšena na úroveň ${curLvl + 1}!`, 'gold');
    triggerHudSync();
  };

  // === CHAPTER #26: STRICT SAME-RANK 4->1 INFINITE LEGENDARY FUSION ===
  const handleFuseLegendary = (req: LegendaryFusionRequest) => {
    const eng = engineRef.current;
    if (!eng) return;
    const def = ITEMS[req.defId];
    if (!def || def.category !== 'equipment') return;

    const clsProg = eng.player.classes[eng.player.activeClass];
    const targetRank = Math.max(0, Math.floor(req.rank));

    // Strictly match ONLY identical defId + identical fusionRank + legendary rarity
    const matchingBag = eng.player.inventory.filter(
      (it) =>
        it.defId === req.defId &&
        (it.fusionRank ?? 0) === targetRank &&
        getItemRarity(it) === 'legendary'
    );
    const bagQty = matchingBag.reduce((sum, it) => sum + Math.max(1, it.quantity), 0);

    const eqItem = req.includeEquippedSlot ? clsProg.equipped[req.includeEquippedSlot] : undefined;
    const eqValid = Boolean(
      eqItem &&
        eqItem.defId === req.defId &&
        (eqItem.fusionRank ?? 0) === targetRank &&
        getItemRarity(eqItem) === 'legendary'
    );

    const needFromBag = eqValid ? 3 : 4;
    if (bagQty < needFromBag) {
      pushToast(
        `Pro spojení potřebuješ 4 naprosto stejné legendární kusy stejného stupně (chybí ${needFromBag - bagQty} ks v batohu).`,
        'danger'
      );
      return;
    }

    const templateItem = eqValid && eqItem ? eqItem : matchingBag[0];
    let toConsume = needFromBag;
    for (const copy of matchingBag) {
      if (toConsume <= 0) break;
      const take = Math.min(toConsume, Math.max(1, copy.quantity));
      copy.quantity -= take;
      toConsume -= take;
      if (copy.quantity <= 0) {
        const idx = eng.player.inventory.findIndex((x) => x.uid === copy.uid);
        if (idx >= 0) eng.player.inventory.splice(idx, 1);
      }
    }

    const nextRank = targetRank + 1;
    let resultItem = templateItem;
    if (eqValid && eqItem && req.includeEquippedSlot) {
      eqItem.fusionRank = nextRank;
      resultItem = eqItem;
    } else {
      const created = {
        ...createInventoryItem(req.defId, 1, templateItem.bonusStats, templateItem.rarityOverride),
        fusionRank: nextRank,
      };
      eng.player.inventory.push(created);
      resultItem = created;
    }

    const st = computePlayerStats(eng.player);
    eng.player.hp = Math.min(st.maxHp, eng.player.hp);
    eng.player.mana = Math.min(st.maxMana, eng.player.mana);
    sfx.playLevelUp();
    persistNow();
    pushToast(`Slévárna legend: ${getItemDisplayName(resultItem)} (4 → 1)!`, 'gold');
    triggerHudSync();
  };

  // === CHAPTER #27: MASTER OF RESOURCES GATHERING TOOL UPGRADES ===
  const handleUpgradeTool = (kind: GatheringToolKind) => {
    const eng = engineRef.current;
    if (!eng) return;
    const toolDef = GATHERING_TOOL_DEFS.find((t) => t.kind === kind);
    if (!toolDef) return;
    if (!eng.player.gatheringTools) {
      eng.player.gatheringTools = { axe: 1, pickaxe: 1, sickle: 1, chisel: 1 };
    }
    const curTier = eng.player.gatheringTools[kind] ?? 1;
    const nextTierDef = toolDef.tiers[curTier];
    if (!nextTierDef) return;
    if (eng.player.gold < nextTierDef.goldCost) {
      pushToast(`Potřebuješ ${nextTierDef.goldCost} zlata na vylepšení nástroje!`, 'danger');
      return;
    }
    if (!consumeMaterials(nextTierDef.materials)) {
      pushToast('Nemáš dostatek surovin na vylepšení tohoto nástroje!', 'danger');
      return;
    }
    eng.player.gold -= nextTierDef.goldCost;
    eng.player.gatheringTools[kind] = curTier + 1;
    sfx.playLevelUp();
    persistNow();
    pushToast(`Vylepšen nástroj: ${nextTierDef.title} (Úr. ${curTier + 1})!`, 'gold');
    triggerHudSync();
  };

  // === CHAPTERS 28-30: OWN KINGDOM (4 PLOTS, 9x7 GRID), SEPARATE REPUTATIONS & SHADOW MARKET ===
  const handleBuyKingdomPlot = (rawName: string, plotId: OwnKingdomPlotId) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (eng.player.ownKingdom?.owned) return;
    if (eng.player.level < OWN_KINGDOM_MIN_LEVEL) {
      pushToast(`Pro koupi vlastního království musíš dosáhnout úrovně ${OWN_KINGDOM_MIN_LEVEL}!`, 'danger');
      return;
    }
    const plot = getOwnKingdomPlot(plotId);
    if (eng.player.gold < plot.costGold) {
      pushToast(`Potřebuješ ${plot.costGold.toLocaleString('cs-CZ')} zlata na pozemek ${plot.name}!`, 'danger');
      return;
    }
    eng.player.gold -= plot.costGold;
    const cleanName = rawName.trim().slice(0, 32) || 'Nové Království';
    eng.player.ownKingdom = {
      owned: true,
      name: cleanName,
      plotId: plot.id,
      buildings: [],
      placements: [],
      lastTaxCollectSec: Math.floor(Date.now() / 1000),
    };
    eng.player.karma = eng.player.karma ?? 0;
    appendWorldChronicle(
      eng.player,
      'kingdom',
      `Založeno panství „${cleanName}“`,
      `V lokalitě ${plot.name} [${plot.tx}, ${plot.ty}] byl vztyčen první hraniční kámen nového království.`
    );
    eng.syncOwnKingdomWorld();
    sfx.playLevelUp();
    persistNow();
    pushToast(
      `Založil jsi království „${cleanName}“ v lokalitě ${plot.name} [${plot.tx}, ${plot.ty}]!`,
      'gold'
    );
    triggerHudSync();
  };

  const handleBuildKingdomStructure = (buildingId: OwnKingdomBuildingId, gridX?: number, gridY?: number) => {
    const eng = engineRef.current;
    if (!eng || !eng.player.ownKingdom?.owned) return;
    const def = OWN_KINGDOM_BUILDINGS.find((b) => b.id === buildingId);
    if (!def) return;
    if (eng.player.ownKingdom.buildings.includes(buildingId)) return;
    if (eng.player.gold < def.goldCost) {
      pushToast('Nemáš dost zlata na stavbu této budovy!', 'danger');
      return;
    }
    const mats = [
      { itemDefId: 'mat_wood', qty: def.woodCost },
      { itemDefId: 'mat_stone', qty: def.stoneCost },
      { itemDefId: 'mat_iron', qty: def.ironCost },
      { itemDefId: 'mat_crystal', qty: def.crystalCost },
    ].filter((m) => m.qty > 0);
    if (!consumeMaterials(mats)) {
      pushToast('Chybí ti stavební suroviny (dřevo/kámen/železo/krystaly)!', 'danger');
      return;
    }

    if (!eng.player.ownKingdom.placements) eng.player.ownKingdom.placements = [];
    const occupied = new Set(
      eng.player.ownKingdom.buildings.map((bId) => {
        const pl = eng.player.ownKingdom!.placements?.find((p) => p.id === bId);
        const bd = OWN_KINGDOM_BUILDINGS.find((x) => x.id === bId);
        return `${pl ? pl.gridX : bd?.defaultGridX ?? 0}_${pl ? pl.gridY : bd?.defaultGridY ?? 0}`;
      })
    );
    let gx = gridX ?? def.defaultGridX;
    let gy = gridY ?? def.defaultGridY;
    if (occupied.has(`${gx}_${gy}`)) {
      // Find nearest free slot on the 9x7 parcel grid
      outer: for (let y = 0; y < OWN_KINGDOM_GRID_ROWS; y++) {
        for (let x = 0; x < OWN_KINGDOM_GRID_COLS; x++) {
          if (!occupied.has(`${x}_${y}`)) {
            gx = x;
            gy = y;
            break outer;
          }
        }
      }
    }

    const prevStage = computeOwnKingdomEconomy(eng.player).stageDef.stage;
    eng.player.gold -= def.goldCost;
    eng.player.ownKingdom.buildings.push(buildingId);
    eng.player.ownKingdom.placements.push({ id: buildingId, gridX: gx, gridY: gy });
    const nextEcon = computeOwnKingdomEconomy(eng.player);
    if (nextEcon.stageDef.stage > prevStage) {
      appendWorldChronicle(
        eng.player,
        'kingdom',
        `${eng.player.ownKingdom.name} povýšeno na: ${nextEcon.stageDef.name}`,
        `Rozvoj panství dosáhl ${nextEcon.stageDef.stage}. fáze (${nextEcon.buildingCount} postavených budov).`
      );
    }
    eng.syncOwnKingdomWorld();
    const st = computePlayerStats(eng.player);
    eng.player.hp = Math.min(st.maxHp, eng.player.hp + 150);
    sfx.playQuestComplete();
    persistNow();
    pushToast(`Postaveno: ${def.name} na poli [${gx + 1}, ${gy + 1}]!`, 'gold');
    triggerHudSync();
  };

  const handleUpgradeKingdomBuilding = (buildingId: OwnKingdomBuildingId) => {
    const eng = engineRef.current;
    if (!eng || !eng.player.ownKingdom?.owned) return;
    if (!eng.player.ownKingdom.buildings.includes(buildingId)) return;
    const def = OWN_KINGDOM_BUILDINGS.find((b) => b.id === buildingId);
    if (!def) return;
    const curLevel = getOwnBuildingLevel(eng.player, buildingId);
    const upg = getOwnBuildingUpgradeCost(buildingId, curLevel);
    if (!upg) {
      pushToast(`${def.name} je již na maximální úrovni (${OWN_KINGDOM_MAX_BUILDING_LEVEL})!`, 'info');
      return;
    }
    if (eng.player.gold < upg.gold) {
      pushToast(`Na vylepšení na Úr. ${upg.nextLevel} potřebuješ ${upg.gold.toLocaleString('cs-CZ')} zl.!`, 'danger');
      return;
    }
    const mats = [
      { itemDefId: 'mat_wood', qty: upg.wood },
      { itemDefId: 'mat_stone', qty: upg.stone },
      { itemDefId: 'mat_iron', qty: upg.iron },
      { itemDefId: 'mat_crystal', qty: upg.crystal },
    ].filter((m) => m.qty > 0);
    if (!consumeMaterials(mats)) {
      pushToast('Chybí stavební suroviny pro vylepšení budovy!', 'danger');
      return;
    }
    eng.player.gold -= upg.gold;
    if (!eng.player.ownKingdom.buildingLevels) eng.player.ownKingdom.buildingLevels = {};
    eng.player.ownKingdom.buildingLevels[buildingId] = upg.nextLevel;
    if (!eng.player.ownKingdom.buildingHealth) eng.player.ownKingdom.buildingHealth = {};
    eng.player.ownKingdom.buildingHealth[buildingId] = 100;
    eng.syncOwnKingdomWorld();
    sfx.playQuestComplete();
    persistNow();
    pushToast(
      `Vylepšeno: ${def.name} na Úr. ${upg.nextLevel}/${OWN_KINGDOM_MAX_BUILDING_LEVEL} (+58 % výnosu a obrany)!`,
      'gold'
    );
    triggerHudSync();
  };

  const handleMoveKingdomBuilding = (buildingId: OwnKingdomBuildingId, gridX: number, gridY: number) => {
    const eng = engineRef.current;
    if (!eng || !eng.player.ownKingdom?.owned) return;
    if (!eng.player.ownKingdom.buildings.includes(buildingId)) return;
    if (!eng.player.ownKingdom.placements) eng.player.ownKingdom.placements = [];
    const idx = eng.player.ownKingdom.placements.findIndex((p) => p.id === buildingId);
    if (idx >= 0) {
      eng.player.ownKingdom.placements[idx] = { id: buildingId, gridX, gridY };
    } else {
      eng.player.ownKingdom.placements.push({ id: buildingId, gridX, gridY });
    }
    eng.syncOwnKingdomWorld();
    sfx.playPickup();
    persistNow();
    const def = OWN_KINGDOM_BUILDINGS.find((b) => b.id === buildingId);
    pushToast(`Přesunuto: ${def?.name ?? buildingId} na pole [${gridX + 1}, ${gridY + 1}].`, 'info');
    triggerHudSync();
  };

  const handleCollectKingdomTax = () => {
    const eng = engineRef.current;
    if (!eng || !eng.player.ownKingdom?.owned) return;
    if (!eng.player.ownKingdom.buildings.includes('treasury')) return;
    const nowSec = Math.floor(Date.now() / 1000);
    if (nowSec - (eng.player.ownKingdom.lastTaxCollectSec ?? 0) < 300) return;
    const econ = computeOwnKingdomEconomy(eng.player);
    eng.player.ownKingdom.lastTaxCollectSec = nowSec;
    eng.player.gold += econ.taxGold;
    const bonusParts: string[] = [];
    if (econ.passiveWood > 0) {
      eng.addItemToInventory(createInventoryItem('mat_wood', econ.passiveWood));
      bonusParts.push(`+${econ.passiveWood} dřeva`);
    }
    if (econ.passiveStone > 0) {
      eng.addItemToInventory(createInventoryItem('mat_stone', econ.passiveStone));
      bonusParts.push(`+${econ.passiveStone} kamene`);
    }
    if (econ.passiveIron > 0) {
      eng.addItemToInventory(createInventoryItem('mat_iron', econ.passiveIron));
      bonusParts.push(`+${econ.passiveIron} železa`);
    }
    if (econ.passiveGoldOre > 0) {
      eng.addItemToInventory(createInventoryItem('mat_gold_ore', econ.passiveGoldOre));
      bonusParts.push(`+${econ.passiveGoldOre} zlaté rudy`);
    }
    if (econ.passiveHerb > 0) {
      eng.addItemToInventory(createInventoryItem('mat_herb', econ.passiveHerb));
      bonusParts.push(`+${econ.passiveHerb} bylin`);
    }
    sfx.playPickup();
    persistNow();
    pushToast(
      `Daně vybrány (${econ.stageDef.name}): +${econ.taxGold.toLocaleString('cs-CZ')} zl.${bonusParts.length ? ` (${bonusParts.join(', ')})` : ''}!`,
      'gold'
    );
    triggerHudSync();
  };

  const handleAdjustKarma = (delta: number, goldCost: number, reason: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (goldCost > 0 && eng.player.gold < goldCost) {
      pushToast('Nemáš dost zlata!', 'danger');
      return;
    }
    const prevKarma = eng.player.karma ?? 0;
    if (goldCost > 0) eng.player.gold -= goldCost;
    const nextKarma = Math.max(-100, Math.min(100, Math.round(prevKarma + delta)));
    eng.player.karma = nextKarma;
    if (!eng.player.kingdomReputations) {
      eng.player.kingdomReputations = { ...DEFAULT_KINGDOM_REPUTATIONS };
    }
    if (delta < 0) {
      eng.player.kingdomReputations.shadow_pact = Math.min(100, (eng.player.kingdomReputations.shadow_pact ?? -15) + 12);
      eng.player.darkRitualsPerformed = (eng.player.darkRitualsPerformed ?? 0) + 1;
    } else if (delta > 0) {
      eng.player.kingdomReputations.lumeria = Math.min(100, (eng.player.kingdomReputations.lumeria ?? 15) + 10);
    }
    if (prevKarma > -100 && nextKarma <= -100) {
      appendWorldChronicle(
        eng.player,
        'dark_path',
        'Vzestup Temného vládce (Karma -100)',
        `${eng.player.name} sestoupil na samé dno temnoty a získal moc povolávat Temné legie Přítmí.`
      );
    }
    sfx.playCast();
    persistNow();
    pushToast(`${reason} (Karma: ${nextKarma > 0 ? `+${nextKarma}` : nextKarma})`, nextKarma <= -20 ? 'danger' : 'gold');
    triggerHudSync();
  };

  const handlePerformDarkRitual = (ritualId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const rit = DARK_RITUAL_DEFS.find((r) => r.id === ritualId);
    if (!rit) return;
    const hasAltar = Boolean(eng.player.ownKingdom?.owned && eng.player.ownKingdom.buildings.includes('dark_altar'));
    const plot = getOwnKingdomPlot(eng.player.ownKingdom?.plotId);
    const plotDisc = eng.player.ownKingdom?.owned ? plot.darkDiscountMult : 1;
    const effGold = Math.round(rit.goldCost * (hasAltar ? 0.7 : 1) * plotDisc);
    if (eng.player.gold < effGold) {
      pushToast(`Potřebuješ ${effGold.toLocaleString('cs-CZ')} zlata na obětní rituál!`, 'danger');
      return;
    }
    if (rit.materialId && (rit.materialQty ?? 0) > 0) {
      if (!consumeMaterials([{ itemDefId: rit.materialId, qty: rit.materialQty! }])) {
        pushToast('Nemáš dostatek obětních surovin pro tento rituál!', 'danger');
        return;
      }
    }
    eng.player.gold -= effGold;
    const prevKarma = eng.player.karma ?? 0;
    const nextKarma = Math.max(-100, Math.min(100, Math.round(prevKarma + rit.karmaDelta)));
    eng.player.karma = nextKarma;
    eng.player.darkRitualsPerformed = (eng.player.darkRitualsPerformed ?? 0) + 1;
    if (!eng.player.kingdomReputations) {
      eng.player.kingdomReputations = { ...DEFAULT_KINGDOM_REPUTATIONS };
    }
    eng.player.kingdomReputations.shadow_pact = Math.min(
      100,
      (eng.player.kingdomReputations.shadow_pact ?? -15) + rit.shadowRepDelta
    );
    eng.player.kingdomReputations.demon_wolves = Math.min(
      100,
      (eng.player.kingdomReputations.demon_wolves ?? -10) + Math.round(rit.shadowRepDelta * 0.65)
    );
    eng.player.kingdomReputations.eldervar = Math.min(
      100,
      (eng.player.kingdomReputations.eldervar ?? -20) + Math.round(rit.shadowRepDelta * 0.65)
    );
    if (eng.player.level >= 40) {
      eng.player.kingdomReputations.lumeria = Math.max(
        -100,
        (eng.player.kingdomReputations.lumeria ?? 15) + rit.goodRepDelta
      );
      eng.player.kingdomReputations.svetlohrad = Math.max(
        -100,
        (eng.player.kingdomReputations.svetlohrad ?? 0) + rit.goodRepDelta
      );
    }

    if (rit.id === 'ritual_bone_offering') {
      eng.player.buffDmgTimer = Math.max(eng.player.buffDmgTimer, rit.buffDurationSec);
    } else if (rit.id === 'ritual_wraith_shroud') {
      eng.player.buffDefTimer = Math.max(eng.player.buffDefTimer, rit.buffDurationSec);
      eng.player.buffSpdTimer = Math.max(eng.player.buffSpdTimer, rit.buffDurationSec);
    } else {
      eng.player.buffDmgTimer = Math.max(eng.player.buffDmgTimer, rit.buffDurationSec);
      eng.player.buffDefTimer = Math.max(eng.player.buffDefTimer, rit.buffDurationSec);
      eng.player.buffSpdTimer = Math.max(eng.player.buffSpdTimer, rit.buffDurationSec);
    }

    if (prevKarma > -100 && nextKarma <= -100) {
      appendWorldChronicle(
        eng.player,
        'dark_path',
        'Vzestup Temného vládce (Karma -100)',
        `Obětním rituálem „${rit.name}“ dosáhl ${eng.player.name} naprosté temnoty (-100) a odemkl velení Temné armády.`
      );
    }
    sfx.playCast();
    persistNow();
    pushToast(`Rituál dokončen: ${rit.name} (${rit.buffLabel} · Karma ${nextKarma})!`, 'danger');
    triggerHudSync();
  };

  const handleClaimDarkContract = (contractId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const dc = DARK_CONTRACT_DEFS.find((c) => c.id === contractId);
    if (!dc) return;
    if (!eng.player.completedDarkContractIds) eng.player.completedDarkContractIds = [];
    if (eng.player.completedDarkContractIds.includes(dc.id)) return;
    if ((eng.player.karma ?? 0) > dc.requiredMaxKarma) {
      pushToast(`Tato zakázka vyžaduje Karmu ≤ ${dc.requiredMaxKarma}!`, 'danger');
      return;
    }
    const prog = getDarkContractProgress(dc, eng.player);
    if (prog < dc.required) return;

    eng.player.completedDarkContractIds.push(dc.id);
    eng.player.gold += dc.rewardGold;
    const prevKarma = eng.player.karma ?? 0;
    const nextKarma = Math.max(-100, Math.min(100, Math.round(prevKarma + dc.rewardKarmaDelta)));
    eng.player.karma = nextKarma;
    if (!eng.player.kingdomReputations) {
      eng.player.kingdomReputations = { ...DEFAULT_KINGDOM_REPUTATIONS };
    }
    eng.player.kingdomReputations.shadow_pact = Math.min(
      100,
      (eng.player.kingdomReputations.shadow_pact ?? -15) + dc.rewardShadowRep
    );
    eng.addItemToInventory(createInventoryItem(dc.rewardItemDefId, dc.rewardItemQty));
    appendWorldChronicle(
      eng.player,
      'dark_path',
      `Splněna temná zakázka: ${dc.title}`,
      `Pakt Stínů vyplatil odměnu ${dc.rewardGold.toLocaleString('cs-CZ')} zl. za zakázku „${dc.title}“.`
    );
    sfx.playQuestComplete();
    persistNow();
    pushToast(`Temná zakázka splněna: ${dc.title} (+${dc.rewardGold.toLocaleString('cs-CZ')} zl.)!`, 'gold');
    triggerHudSync();
  };

  const handleAdjustKingdomRep = (
    realmId: KingdomRealmId,
    repDelta: number,
    karmaDelta: number,
    goldCost: number,
    reason: string
  ) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (eng.player.level < 40 && repDelta < 0 && POLITY_META[realmId].category !== 'evil') {
      pushToast(
        'Do 40. úrovně jsi dobrodruh — nemůžeš si znepřátelit dobrá ani neutrální království!',
        'info'
      );
      return;
    }
    if (goldCost > 0 && eng.player.gold < goldCost) {
      pushToast('Nemáš dost zlata na tento diplomatický krok!', 'danger');
      return;
    }
    if (goldCost > 0) eng.player.gold -= goldCost;
    if (!eng.player.kingdomReputations) {
      eng.player.kingdomReputations = { ...DEFAULT_KINGDOM_REPUTATIONS };
    }
    const prevRep = eng.player.kingdomReputations[realmId] ?? 0;
    const nextRep = Math.max(-100, Math.min(100, Math.round(prevRep + repDelta)));
    eng.player.kingdomReputations[realmId] = nextRep;
    if (karmaDelta !== 0) {
      eng.player.karma = Math.max(-100, Math.min(100, Math.round((eng.player.karma ?? 0) + karmaDelta)));
    }
    const realmName = KINGDOM_REALM_DEFS.find((r) => r.id === realmId)?.name ?? realmId;
    if (prevRep > -50 && nextRep <= -50) {
      appendWorldChronicle(
        eng.player,
        'diplomacy',
        `Vypukla otevřená válka: ${realmName}`,
        `Vztahy s frakcí ${realmName} klesly na ${nextRep} — propuklo otevřené nepřátelství.`
      );
    } else if (prevRep < 50 && nextRep >= 50) {
      appendWorldChronicle(
        eng.player,
        'diplomacy',
        `Uzavřeno spojenectví: ${realmName}`,
        `Frakce ${realmName} uznala ${eng.player.name} svým spojencem (Reputace +${nextRep}).`
      );
    }
    sfx.playCast();
    persistNow();
    pushToast(`${reason} (Reputace: ${nextRep > 0 ? `+${nextRep}` : nextRep})`, repDelta < 0 ? 'danger' : 'gold');
    triggerHudSync();
  };

  // === CHAPTER 35-43 & 48: POLITICS, DIPLOMACY, NEUTRAL BARTER & KINGDOM REPAIRS ===
  const handleExecuteDiplomacy = (targetId: KingdomRealmId, action: DiplomaticActionKind) => {
    const eng = engineRef.current;
    if (!eng) return;
    const clk = getWorldClock(eng.player.playTimeSec);
    const plot = getOwnKingdomPlot(eng.player.ownKingdom?.plotId);
    const res = executeDiplomaticAction(
      eng.player,
      targetId,
      action,
      { day: clk.day, timeText: clk.timeText },
      { tx: plot.tx, ty: plot.ty }
    );
    if (res.accepted) sfx.playQuestComplete();
    else sfx.playHit(false);
    eng.syncOwnKingdomWorld();
    persistNow();
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleExecuteNeutralBarter = (targetId: KingdomRealmId) => {
    const eng = engineRef.current;
    if (!eng) return;
    const meta = POLITY_META[targetId];
    const offer = meta.barterOffer;
    if (!offer) return;
    const wp = ensureWorldPolitics(eng.player);
    if (wp.polities[targetId]?.neutralityViolatedByPlayer) {
      pushToast(`${meta.name}: Směnný obchod je uzavřen kvůli narušení naší neutrality!`, 'danger');
      return;
    }
    const rep = eng.player.kingdomReputations?.[targetId] ?? DEFAULT_KINGDOM_REPUTATIONS[targetId];
    if (rep < offer.minRep) {
      pushToast(`Pro místní směnu potřebuješ reputaci alespoň +${offer.minRep}!`, 'danger');
      return;
    }
    if (!consumeMaterials([{ itemDefId: offer.giveItemId, qty: offer.giveQty }])) {
      pushToast(`Nemáš dostatek suroviny: ${offer.giveQty}× ${offer.giveLabel}!`, 'danger');
      return;
    }
    eng.addItemToInventory(createInventoryItem(offer.receiveItemId, offer.receiveQty));
    if (!eng.player.kingdomReputations) eng.player.kingdomReputations = { ...DEFAULT_KINGDOM_REPUTATIONS };
    eng.player.kingdomReputations[targetId] = Math.min(100, rep + 3);
    sfx.playPickup();
    persistNow();
    pushToast(
      `Směnný obchod (${meta.shortName}): získáno ${offer.receiveQty}× ${offer.receiveLabel} (+3 reputace)!`,
      'gold'
    );
    triggerHudSync();
  };

  const handleTriggerDefensiveTestSiege = (attackerId: KingdomRealmId) => {
    const eng = engineRef.current;
    if (!eng || !eng.player.ownKingdom?.owned) return;
    const wp = ensureWorldPolitics(eng.player);
    if (wp.activePlayerSiege) {
      pushToast('Obléhání tvého království již probíhá!', 'danger');
      return;
    }
    const clk = getWorldClock(eng.player.playTimeSec);
    const plot = getOwnKingdomPlot(eng.player.ownKingdom.plotId);
    const troops = Math.max(18, Math.round(wp.polities[attackerId].mainArmy * 0.45));
    maybeLaunchPlayerSiege(
      eng.player,
      wp,
      attackerId,
      troops,
      { day: clk.day, timeText: clk.timeText },
      { tx: plot.tx, ty: plot.ty }
    );
    const launchedSiege = (wp as import('./game/types').WorldPoliticsState).activePlayerSiege;
    if (launchedSiege) {
      launchedSiege.phase = 'active';
      launchedSiege.arrivalCountdownSec = 0;
    }
    sfx.playBossRoar();
    persistNow();
    pushToast(`Vojsko říše ${POLITY_META[attackerId].name} zahájilo útok na tvé království!`, 'danger');
    triggerHudSync();
  };

  // === CHAPTERS 44–47 & 49: SOVEREIGN 200-SOLDIER ARMY & FOREIGN CITY SIEGES ===
  const handleRecruitSovereignUnit = (unitId: PlayerArmyUnitId, count: number) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (eng.player.level < 40) {
      pushToast('Do 40. úrovně jsi dobrodruh — verbování vlastní armády se odemkne na 40. úrovni!', 'info');
      return;
    }
    const army = ensureSovereignArmy(eng.player);
    const def = PLAYER_ARMY_UNIT_DEFS[unitId];
    let recruited = 0;
    let blockReason = '';

    for (let i = 0; i < count; i++) {
      const check = canRecruitArmyUnit(eng.player, unitId);
      if (!check.allowed) {
        blockReason = check.reason ?? 'Nelze najmout jednotku.';
        break;
      }
      if (def.crystalCost && def.crystalCost > 0) {
        if (!consumeMaterials([{ itemDefId: 'mat_crystal', qty: def.crystalCost }])) {
          blockReason = `Vyžaduje ${def.crystalCost}× Magický krystal.`;
          break;
        }
      }
      eng.player.gold -= def.goldCost;
      army.countsByUnit[unitId] = (army.countsByUnit[unitId] ?? 0) + 1;
      syncArmyPostTotals(army);
      recruited++;
    }

    if (recruited <= 0) {
      pushToast(blockReason || 'Nelze najmout další vojáky.', 'danger');
      return;
    }
    eng.syncPersonalRetinueUnits();
    sfx.playPickup();
    persistNow();
    pushToast(
      `Naverbováno: ${recruited}× ${def.name} (osobní vojsko: ${army.postAllocations.personal_army}, obrana hradu: ${army.postAllocations.castle_defense}).`,
      'gold'
    );
    triggerHudSync();
  };

  const handleDismissSovereignUnit = (unitId: PlayerArmyUnitId) => {
    const eng = engineRef.current;
    if (!eng) return;
    const army = ensureSovereignArmy(eng.player);
    const cur = army.countsByUnit[unitId] ?? 0;
    if (cur <= 0) return;
    army.countsByUnit[unitId] = cur - 1;
    syncArmyPostTotals(army);
    eng.syncPersonalRetinueUnits();
    sfx.playPickup();
    persistNow();
    pushToast(`Propuštěn 1× ${PLAYER_ARMY_UNIT_DEFS[unitId].name}.`, 'info');
    triggerHudSync();
  };

  const handleAdjustArmyPost = (post: ArmyPostAssignment, delta: number) => {
    const eng = engineRef.current;
    if (!eng || delta === 0) return;
    const army = ensureSovereignArmy(eng.player);
    syncArmyPostTotals(army);

    if (delta > 0) {
      let need = delta;
      const donors: ArmyPostAssignment[] = [
        'reserve',
        'personal_army',
        'castle_defense',
        'border_patrols',
        'village_guard',
        'caravan_guard',
      ].filter((p) => p !== post) as ArmyPostAssignment[];
      for (const donor of donors) {
        if (need <= 0) break;
        const avail = army.postAllocations[donor] ?? 0;
        if (avail <= 0) continue;
        const move = Math.min(avail, need);
        army.postAllocations[donor] -= move;
        army.postAllocations[post] = (army.postAllocations[post] ?? 0) + move;
        need -= move;
      }
    } else {
      const remove = Math.min(army.postAllocations[post] ?? 0, Math.abs(delta));
      if (remove > 0) {
        army.postAllocations[post] -= remove;
        const fallback: ArmyPostAssignment = post === 'reserve' ? 'personal_army' : 'reserve';
        army.postAllocations[fallback] = (army.postAllocations[fallback] ?? 0) + remove;
      }
    }

    syncArmyPostTotals(army);
    eng.syncPersonalRetinueUnits();
    sfx.playPickup();
    persistNow();
    pushToast(
      `${ARMY_POST_META[post].label}: ${army.postAllocations[post]} vojáků.`,
      'info'
    );
    triggerHudSync();
  };

  const handleSetSquadCommand = (squad: ArmySquadId | 'all', command: ArmySquadCommand) => {
    const eng = engineRef.current;
    if (!eng) return;
    const army = ensureSovereignArmy(eng.player);
    const targets: ArmySquadId[] =
      squad === 'all' ? ['warriors', 'ranged', 'heavy', 'special'] : [squad];

    for (const sq of targets) {
      army.squadCommands[sq] = command;
      if (command === 'hold_position' || command === 'defend_area') {
        if (!army.squadAnchors) army.squadAnchors = {};
        army.squadAnchors[sq] = { x: Math.round(eng.player.x), y: Math.round(eng.player.y) };
      }
    }

    if (command === 'return_to_base') {
      const bd = getPersonalArmySquadBreakdown(army);
      const countReturning =
        squad === 'all' ? army.postAllocations.personal_army : bd.bySquad[squad] ?? 0;
      if (countReturning > 0) {
        const move = Math.min(army.postAllocations.personal_army, countReturning);
        army.postAllocations.personal_army -= move;
        army.postAllocations.reserve += move;
        syncArmyPostTotals(army);
      }
    }

    const cmdLabel = ARMY_SQUAD_COMMANDS.find((c) => c.id === command)?.label ?? command;
    const sqLabel = squad === 'all' ? 'Všechny 4 oddíly' : ARMY_SQUAD_META[squad].shortLabel;
    sfx.playPickup();
    persistNow();
    pushToast(`Rozkaz (${sqLabel}): ${cmdLabel}`, 'info');
    triggerHudSync();
  };

  const handleBuyArmySupplies = (kind: 'food' | 'dark_essence') => {
    const eng = engineRef.current;
    if (!eng) return;
    const army = ensureSovereignArmy(eng.player);
    if (kind === 'food') {
      if (eng.player.gold < 160) {
        pushToast('Potřebuješ 160 zlata na dokoupení proviantu!', 'danger');
        return;
      }
      eng.player.gold -= 160;
      army.foodStock = Math.min(450, Math.round((army.foodStock + 50) * 10) / 10);
      army.morale = Math.min(100, army.morale + 4);
      sfx.playPickup();
      persistNow();
      pushToast(`Dokoupeno +50 zásob jídla pro armádu (celkem ${army.foodStock}).`, 'gold');
      triggerHudSync();
      return;
    }

    const usedCrystal = consumeMaterials([{ itemDefId: 'mat_crystal', qty: 1 }]);
    if (!usedCrystal) {
      if (eng.player.gold < 220) {
        pushToast('Potřebuješ 1× Magický krystal nebo 220 zlata na doplnění temné esence!', 'danger');
        return;
      }
      eng.player.gold -= 220;
    }
    army.darkEssenceStock = Math.min(250, Math.round((army.darkEssenceStock + 25) * 10) / 10);
    army.morale = Math.min(100, army.morale + 3);
    sfx.playCast();
    persistNow();
    pushToast(`Doplněno +25 temné esence pro nemrtvé šiky (celkem ${army.darkEssenceStock}).`, 'gold');
    triggerHudSync();
  };

  const handleStartForeignCitySiege = (targetId: KingdomRealmId) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (eng.player.level < 40) {
      pushToast('Do 40. úrovně jsi dobrodruh — obléhání měst a války mocností se odemknou na 40. úrovni!', 'info');
      return;
    }
    const clk = getWorldClock(eng.player.playTimeSec);
    const siege = startForeignCitySiege(eng.player, targetId, {
      day: clk.day,
      timeText: clk.timeText,
    });
    eng.syncOwnKingdomWorld();
    const meta = POLITY_META[targetId];
    const destTx =
      targetId === 'svetlohrad'
        ? SVETLOHRAD_TX
        : targetId === 'lumeria'
          ? VESPER_TX
          : meta.capitalTx;
    const destTy =
      targetId === 'svetlohrad'
        ? SVETLOHRAD_MAX_Y + 6
        : targetId === 'lumeria'
          ? VESPER_TY + 36
          : meta.capitalTy + 13;
    eng.fastTravelTo(destTx, destTy, `Obléhání: ${meta.capitalName}`);
    sfx.playBossRoar();
    persistNow();
    pushToast(
      `Zahájeno obléhání města ${siege.cityName}! Brány se uzavřely — prolom opevnění a přemoz ${siege.defendersRemaining} obránců!`,
      'danger'
    );
    triggerHudSync();
  };

  const handleChooseCityOccupation = (targetId: KingdomRealmId, mode: CityOccupationMode) => {
    const eng = engineRef.current;
    if (!eng) return;
    const clk = getWorldClock(eng.player.playTimeSec);
    const res = applyCityOccupationDecision(eng.player, targetId, mode, {
      day: clk.day,
      timeText: clk.timeText,
    });
    eng.syncForeignAndBorderWorld();
    sfx.playQuestComplete();
    persistNow();
    pushToast(res.message, res.tone);
    eng.checkCampaignVictories();
    triggerHudSync();
  };

  const handleCaptureBorderTerritory = (territoryId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const clk = getWorldClock(eng.player.playTimeSec);
    const res = captureBorderTerritory(eng.player, territoryId, 'player_kingdom', {
      day: clk.day,
      timeText: clk.timeText,
    });
    if (res.ok) {
      eng.syncForeignAndBorderWorld();
      sfx.playQuestComplete();
      persistNow();
      eng.checkCampaignVictories();
    } else {
      sfx.playHit(false);
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleBuildBorderStructure = (territoryId: string, kind: BorderTerritoryStructureKind) => {
    const eng = engineRef.current;
    if (!eng) return;
    const clk = getWorldClock(eng.player.playTimeSec);
    const res = buildOrUpgradeBorderTerritory(eng.player, territoryId, kind, {
      day: clk.day,
      timeText: clk.timeText,
    });
    if (res.ok) {
      eng.syncForeignAndBorderWorld();
      sfx.playQuestComplete();
      persistNow();
    } else {
      sfx.playHit(false);
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleRepairBorderStructure = (territoryId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const res = repairBorderTerritoryStructure(eng.player, territoryId);
    if (res.ok) {
      eng.syncForeignAndBorderWorld();
      sfx.playPickup();
      persistNow();
    } else {
      sfx.playHit(false);
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleAdjustBorderGarrison = (territoryId: string, delta: number) => {
    const eng = engineRef.current;
    if (!eng) return;
    const res = adjustBorderTerritoryGarrison(eng.player, territoryId, delta);
    if (res.ok) {
      eng.syncForeignAndBorderWorld();
      sfx.playPickup();
      persistNow();
    } else {
      sfx.playHit(false);
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleTakeOverForeignKingdom = (realmId: KingdomRealmId) => {
    const eng = engineRef.current;
    if (!eng) return;
    const clk = getWorldClock(eng.player.playTimeSec);
    const res = takeOverForeignKingdom(eng.player, realmId, {
      day: clk.day,
      timeText: clk.timeText,
    });
    if (res.ok) {
      eng.syncForeignAndBorderWorld();
      sfx.playQuestComplete();
      persistNow();
      eng.checkCampaignVictories();
    } else {
      sfx.playHit(false);
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleLiveTickPolitics = useCallback((dtSec: number) => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.tickPoliticsWhileModalOpen(dtSec);
  }, []);

  const handleReinforceProvince = (realmId: KingdomRealmId) => {
    const eng = engineRef.current;
    if (!eng) return;
    const clk = getWorldClock(eng.player.playTimeSec);
    const res = reinforceConqueredProvinceGarrison(eng.player, realmId, {
      day: clk.day,
      timeText: clk.timeText,
    });
    if (res.ok) {
      eng.syncForeignAndBorderWorld();
      sfx.playPickup();
      persistNow();
    } else {
      sfx.playHit(false);
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleRepairProvince = (realmId: KingdomRealmId) => {
    const eng = engineRef.current;
    if (!eng) return;
    const clk = getWorldClock(eng.player.playTimeSec);
    const res = repairConqueredProvinceBuildings(eng.player, realmId, {
      day: clk.day,
      timeText: clk.timeText,
    });
    if (res.ok) {
      eng.syncForeignAndBorderWorld();
      sfx.playPickup();
      persistNow();
    } else {
      sfx.playHit(false);
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleReleaseProvinceAsAlly = (realmId: KingdomRealmId) => {
    const eng = engineRef.current;
    if (!eng) return;
    const clk = getWorldClock(eng.player.playTimeSec);
    const res = releaseConqueredProvinceAsAlly(eng.player, realmId, {
      day: clk.day,
      timeText: clk.timeText,
    });
    if (res.ok) {
      eng.syncForeignAndBorderWorld();
      sfx.playQuestComplete();
      persistNow();
    } else {
      sfx.playHit(false);
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleUpgradeCityBuilding = (realmId: KingdomRealmId, kind: CityBuildingKind) => {
    const eng = engineRef.current;
    if (!eng) return;
    const clk = getWorldClock(eng.player.playTimeSec);
    const res = buyOrUpgradeOccupiedCityBuilding(
      eng.player,
      realmId,
      kind,
      consumeMaterials,
      { day: clk.day, timeText: clk.timeText }
    );
    if (res.ok) {
      eng.syncForeignAndBorderWorld();
      sfx.playQuestComplete();
      persistNow();
    } else {
      sfx.playHit(false);
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleCollectCityResources = () => {
    const eng = engineRef.current;
    if (!eng) return;
    const col = collectAllOccupiedCityResources(eng.player);
    const parts: string[] = [];
    if (col.gold > 0) parts.push(`+${col.gold.toLocaleString('cs-CZ')} zl.`);
    if (col.stone > 0) {
      eng.addItemToInventory(createInventoryItem('mat_stone', col.stone));
      parts.push(`+${col.stone} kamene`);
    }
    if (col.wood > 0) {
      eng.addItemToInventory(createInventoryItem('mat_wood', col.wood));
      parts.push(`+${col.wood} dřeva`);
    }
    if (col.iron > 0) {
      eng.addItemToInventory(createInventoryItem('mat_iron', col.iron));
      parts.push(`+${col.iron} železa`);
    }
    if (col.goldOre > 0) {
      eng.addItemToInventory(createInventoryItem('mat_gold_ore', col.goldOre));
      parts.push(`+${col.goldOre} zlaté rudy`);
    }
    if (parts.length === 0) {
      pushToast('Sklady tvých měst jsou zatím prázdné — brzy natěží nové suroviny!', 'info');
      return;
    }
    sfx.playPickup();
    persistNow();
    pushToast(`Vybrány zisky ze všech tvých měst: ${parts.join(', ')}!`, 'gold');
    triggerHudSync();
  };

  const handleJoinFieldBattleSide = (battleId: string, sideRealmId: KingdomRealmId) => {
    const eng = engineRef.current;
    if (!eng) return;
    const res = joinFieldBattleSide(eng.player, battleId, sideRealmId);
    if (res.ok) {
      sfx.playQuestComplete();
      persistNow();
      pushToast(res.message, 'gold');
    } else {
      sfx.playHit(false);
      pushToast(res.message, 'danger');
    }
    triggerHudSync();
  };

  const handleRallyEmergencyMilitia = (target: {
    kind: 'own_kingdom_siege' | 'border_territory' | 'occupied_city';
    territoryId?: string;
    realmId?: KingdomRealmId;
  }) => {
    const eng = engineRef.current;
    if (!eng) return;
    const res = rallyEmergencyMilitia(eng.player, target);
    if (res.ok) {
      sfx.playQuestComplete();
      persistNow();
    } else {
      sfx.playHit(false);
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleLiberateOwnKingdomByRansom = () => {
    const eng = engineRef.current;
    if (!eng) return;
    const clk = getWorldClock(eng.player.playTimeSec);
    const res = liberateOwnKingdomByRansom(eng.player, { day: clk.day, timeText: clk.timeText });
    if (res.ok) {
      sfx.playQuestComplete();
      persistNow();
    } else {
      sfx.playHit(false);
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleRespondPeaceOffer = (realmId: KingdomRealmId, accept: boolean) => {
    const eng = engineRef.current;
    if (!eng) return;
    const clk = getWorldClock(eng.player.playTimeSec);
    const res = respondToPeaceOffer(eng.player, realmId, accept, { day: clk.day, timeText: clk.timeText });
    if (res.ok) {
      sfx.playQuestComplete();
      persistNow();
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleRespondSurrenderOffer = (
    realmId: KingdomRealmId,
    decision: 'annex' | 'vassal_ally' | 'reject'
  ) => {
    const eng = engineRef.current;
    if (!eng) return;
    const clk = getWorldClock(eng.player.playTimeSec);
    const res = respondToSurrenderOffer(eng.player, realmId, decision, { day: clk.day, timeText: clk.timeText });
    if (res.ok) {
      eng.syncOwnKingdomWorld();
      sfx.playQuestComplete();
      persistNow();
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleAdjustOccupiedCityGarrison = (realmId: KingdomRealmId, delta: number) => {
    const eng = engineRef.current;
    if (!eng) return;
    const res = adjustOccupiedCityGarrison(eng.player, realmId, delta);
    if (res.ok) {
      sfx.playPickup();
      persistNow();
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleSetOccupiedCityTaxPolicy = (realmId: KingdomRealmId, policy: 'low' | 'normal' | 'high') => {
    const eng = engineRef.current;
    if (!eng) return;
    const res = setOccupiedCityTaxPolicy(eng.player, realmId, policy);
    if (res.ok) {
      persistNow();
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleAppointCityGovernor = (realmId: KingdomRealmId, governorId: CityGovernorId) => {
    const eng = engineRef.current;
    if (!eng) return;
    const clk = getWorldClock(eng.player.playTimeSec);
    const res = appointCityGovernor(eng.player, realmId, governorId, {
      day: clk.day,
      timeText: clk.timeText,
    });
    if (res.ok) {
      sfx.playQuestComplete();
      persistNow();
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleSendSpyMission = (targetId: KingdomRealmId) => {
    const eng = engineRef.current;
    if (!eng) return;
    const clk = getWorldClock(eng.player.playTimeSec);
    const res = sendSpyMission(eng.player, targetId, { day: clk.day, timeText: clk.timeText });
    if (res.ok) {
      sfx.playPickup();
      persistNow();
    } else {
      sfx.playHit(false);
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleSendRoyalUltimatum = (targetId: KingdomRealmId, demand: 'tribute' | 'subjugate') => {
    const eng = engineRef.current;
    if (!eng) return;
    const clk = getWorldClock(eng.player.playTimeSec);
    const res = sendRoyalUltimatum(eng.player, targetId, demand, { day: clk.day, timeText: clk.timeText });
    if (res.ok) {
      if (res.accepted) sfx.playQuestComplete();
      else sfx.playHit(false);
      persistNow();
    } else {
      sfx.playHit(false);
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleRequestAllyJoinWar = (allyId: KingdomRealmId, enemyId: KingdomRealmId) => {
    const eng = engineRef.current;
    if (!eng) return;
    const clk = getWorldClock(eng.player.playTimeSec);
    const res = requestAllyJoinWar(eng.player, allyId, enemyId, { day: clk.day, timeText: clk.timeText });
    if (res.ok) {
      sfx.playQuestComplete();
      persistNow();
    } else {
      sfx.playHit(false);
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleResolveKingdomEvent = (choiceId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const clk = getWorldClock(eng.player.playTimeSec);
    const res = resolveKingdomEvent(eng.player, choiceId, { day: clk.day, timeText: clk.timeText });
    if (res.ok) {
      eng.syncPersonalRetinueUnits();
      eng.syncOwnKingdomWorld();
      sfx.playQuestComplete();
      persistNow();
    } else {
      sfx.playHit(false);
    }
    pushToast(res.message, res.tone);
    triggerHudSync();
  };

  const handleRepairKingdomBuilding = (buildingId: OwnKingdomBuildingId) => {
    const eng = engineRef.current;
    if (!eng || !eng.player.ownKingdom?.owned) return;
    const cost = getRepairCostForBuilding(eng.player, buildingId);
    if (cost.missingPct <= 0) return;
    if (eng.player.gold < cost.gold) {
      pushToast(`Potřebuješ ${cost.gold} zlata na opravu budovy!`, 'danger');
      return;
    }
    if (
      !consumeMaterials([
        { itemDefId: 'mat_wood', qty: cost.wood },
        { itemDefId: 'mat_stone', qty: cost.stone },
      ])
    ) {
      pushToast(`Potřebuješ ${cost.wood}× dřevo a ${cost.stone}× kámen na opravu!`, 'danger');
      return;
    }
    eng.player.gold -= cost.gold;
    if (!eng.player.ownKingdom.buildingHealth) eng.player.ownKingdom.buildingHealth = {};
    eng.player.ownKingdom.buildingHealth[buildingId] = 100;
    eng.syncOwnKingdomWorld();
    sfx.playPickup();
    persistNow();
    const bName = OWN_KINGDOM_BUILDINGS.find((b) => b.id === buildingId)?.name ?? buildingId;
    pushToast(`Opravena budova: ${bName} (100 %)!`, 'gold');
    triggerHudSync();
  };

  const handleRepairAllKingdomBuildings = () => {
    const eng = engineRef.current;
    if (!eng || !eng.player.ownKingdom?.owned) return;
    let totalGold = 0;
    let totalWood = 0;
    let totalStone = 0;
    const targets: OwnKingdomBuildingId[] = [];
    for (const bId of eng.player.ownKingdom.buildings) {
      const c = getRepairCostForBuilding(eng.player, bId);
      if (c.missingPct > 0) {
        targets.push(bId);
        totalGold += c.gold;
        totalWood += c.wood;
        totalStone += c.stone;
      }
    }
    if (targets.length === 0) return;
    if (eng.player.gold < totalGold) {
      pushToast(`Potřebuješ ${totalGold} zlata na opravu všech budov!`, 'danger');
      return;
    }
    if (
      !consumeMaterials([
        { itemDefId: 'mat_wood', qty: totalWood },
        { itemDefId: 'mat_stone', qty: totalStone },
      ])
    ) {
      pushToast(`Chybí stavební dřevo (${totalWood}×) nebo kámen (${totalStone}×)!`, 'danger');
      return;
    }
    eng.player.gold -= totalGold;
    if (!eng.player.ownKingdom.buildingHealth) eng.player.ownKingdom.buildingHealth = {};
    for (const bId of targets) {
      eng.player.ownKingdom.buildingHealth[bId] = 100;
    }
    const wp = ensureWorldPolitics(eng.player);
    const clk = getWorldClock(eng.player.playTimeSec);
    pushWorldNews(
      wp,
      'economy',
      `Obnova království ${eng.player.ownKingdom.name}`,
      `Dělníci a stavitelé dokončili opravy ${targets.length} poškozených budov v království ${eng.player.ownKingdom.name}.`,
      eng.player.playTimeSec,
      clk.day,
      clk.timeText,
      ['player_kingdom']
    );
    eng.syncOwnKingdomWorld();
    sfx.playQuestComplete();
    persistNow();
    pushToast(`Opraveno ${targets.length} budov království na 100 %!`, 'gold');
    triggerHudSync();
  };

  const handleToggleKingdomAutoRepair = () => {
    const eng = engineRef.current;
    if (!eng || !eng.player.ownKingdom) return;
    eng.player.ownKingdom.autoRepairEnabled = eng.player.ownKingdom.autoRepairEnabled === false;
    eng.syncOwnKingdomWorld();
    persistNow();
    pushToast(
      eng.player.ownKingdom.autoRepairEnabled
        ? 'Automatické opravy dělníky zapnuty.'
        : 'Automatické opravy dělníky vypnuty.',
      'info'
    );
    triggerHudSync();
  };

  const handleSetKingdomGarrisonOrder = (order: OwnKingdomGarrisonOrder) => {
    const eng = engineRef.current;
    if (!eng || !eng.player.ownKingdom) return;
    eng.player.ownKingdom.garrisonOrder = order;
    persistNow();
    const label =
      order === 'protect_keep'
        ? 'Chránit palác'
        : order === 'sally_forth'
          ? 'Výpad do útoku'
          : 'Bránit hradby';
    pushToast(`Rozkaz posádky království: ${label}`, 'info');
    triggerHudSync();
  };

  const handleBuyShadowItem = (offer: ShadowMarketOffer) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (!isEvilToleratingPlayer(eng.player)) {
      pushToast('Stínoví kupci vyžadují Karmu ≤ -20 nebo Pakt Stínů ≥ +25!', 'danger');
      return;
    }
    const def = ITEMS[offer.itemDefId];
    if (!def) return;
    const price = getShadowMarketPrice(offer, eng.player);
    if (eng.player.gold < price) {
      pushToast(`Potřebuješ ${price.toLocaleString('cs-CZ')} zlata!`, 'danger');
      return;
    }
    eng.player.gold -= price;
    eng.addItemToInventory(createInventoryItem(offer.itemDefId, offer.qty));
    sfx.playPickup();
    persistNow();
    pushToast(`Koupeno na Stínovém trhu: ${def.name}${offer.qty > 1 ? ` ×${offer.qty}` : ''}!`, 'gold');
    triggerHudSync();
  };

  const handleRecruitEvilUnit = (defId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (!eng.player.ownKingdom?.owned || (eng.player.karma ?? 0) > -100) {
      pushToast('Pro najímání Temné armády potřebuješ Karmu -100!', 'danger');
      return;
    }
    const def = EVIL_ARMY_RECRUIT_DEFS.find((u) => u.id === defId);
    if (!def) return;
    const plot = getOwnKingdomPlot(eng.player.ownKingdom.plotId);
    const cost = Math.round(def.costGold * plot.darkDiscountMult);
    if (eng.player.gold < cost) {
      pushToast('Nemáš dost zlata na naverbování této jednotky!', 'danger');
      return;
    }
    eng.player.gold -= cost;
    if (!eng.player.evilArmy) eng.player.evilArmy = [];
    const wasEmpty = eng.player.evilArmy.length === 0;
    const activeCount = eng.player.evilArmy.filter((u) => u.active).length;
    const willBeActive = activeCount < 6;
    eng.player.evilArmy.push({
      id: `evil_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: def.kind,
      name: def.name,
      level: def.level,
      hp: def.maxHp,
      maxHp: def.maxHp,
      dmg: def.dmg,
      upkeepGold: def.upkeepGold,
      veteranRank: 0,
      kills: 0,
      active: willBeActive,
      x: eng.player.x + 36,
      y: eng.player.y + 24,
      facing: 1,
    });
    if (wasEmpty) {
      appendWorldChronicle(
        eng.player,
        'dark_path',
        'Shromážděna první Temná armáda',
        `Pod prapor království ${eng.player.ownKingdom.name} vstoupil první bojovník Přítmí (${def.name}).`
      );
    }
    sfx.playQuestComplete();
    persistNow();
    pushToast(
      willBeActive
        ? `${def.name} se připojil k tvé Temné armádě!`
        : `${def.name} naverbován do zálohy (máš už 6 aktivních jednotek).`,
      'gold'
    );
    triggerHudSync();
  };

  const handleToggleEvilUnit = (unitId: string) => {
    const eng = engineRef.current;
    if (!eng || !eng.player.evilArmy) return;
    const unit = eng.player.evilArmy.find((u) => u.id === unitId);
    if (!unit) return;
    if (unit.active) {
      unit.active = false;
      pushToast('Jednotka Temné armády přesunuta do zálohy.', 'info');
    } else {
      if ((eng.player.karma ?? 0) > -80) {
        pushToast('Temná armáda vyžaduje alespoň Karmu ≤ -80 pro nasazení do pole!', 'danger');
        return;
      }
      const activeCount = eng.player.evilArmy.filter((u) => u.active).length;
      if (activeCount >= 6) {
        pushToast('V poli může bojovat maximálně 6 jednotek Temné armády najednou!', 'danger');
        return;
      }
      unit.active = true;
      unit.x = eng.player.x + 36;
      unit.y = eng.player.y + 24;
      unit.holdX = eng.player.x + 36;
      unit.holdY = eng.player.y + 24;
      unit.hp = Math.max(unit.hp, Math.round(unit.maxHp * 0.7));
      pushToast('Jednotka Temné armády povolána do boje!', 'gold');
    }
    sfx.playPickup();
    persistNow();
    triggerHudSync();
  };

  const handleSetEvilArmyOrder = (order: EvilArmyOrder) => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.player.evilArmyOrder = order;
    if (order === 'hold') {
      (eng.player.evilArmy ?? []).forEach((u, idx) => {
        if (!u.active) return;
        const ang = (idx / 6) * Math.PI * 2;
        u.holdX = u.x ?? eng.player.x + Math.cos(ang) * 56;
        u.holdY = u.y ?? eng.player.y + Math.sin(ang) * 40;
      });
    }
    const ordDef = EVIL_ARMY_ORDER_DEFS.find((o) => o.id === order);
    sfx.playPickup();
    persistNow();
    pushToast(`Rozkaz Temné legii: ${ordDef?.label ?? order}`, 'info');
    triggerHudSync();
  };

  const handlePayEvilArmyUpkeep = () => {
    const eng = engineRef.current;
    if (!eng || !eng.player.evilArmy?.length) return;
    const { totalUpkeepGold } = computeEvilArmyUpkeep(eng.player);
    const cost = Math.max(250, totalUpkeepGold);
    if (eng.player.gold < cost) {
      pushToast(`Potřebuješ ${cost.toLocaleString('cs-CZ')} zlata na žold Temné legie!`, 'danger');
      return;
    }
    eng.player.gold -= cost;
    const nowSec = Math.floor(Date.now() / 1000);
    eng.player.evilArmyLastUpkeepSec = nowSec;
    eng.player.evilArmyFuryUntilSec = nowSec + 300;
    for (const u of eng.player.evilArmy) {
      u.hp = u.maxHp;
      u.downedTimer = 0;
    }
    sfx.playBossRoar();
    persistNow();
    pushToast('Žold vyplacen! Temná legie je vyléčena na 100 % a získala +20 % poškození na 5 minut!', 'gold');
    triggerHudSync();
  };

  const handlePromoteEvilUnit = (unitId: string) => {
    const eng = engineRef.current;
    if (!eng || !eng.player.evilArmy) return;
    const unit = eng.player.evilArmy.find((u) => u.id === unitId);
    if (!unit) return;
    const promo = getEvilUnitPromoteCost(unit);
    if (!promo.canPromote) return;
    if (eng.player.gold < promo.goldCost) {
      pushToast(`Potřebuješ ${promo.goldCost.toLocaleString('cs-CZ')} zlata na povýšení jednotky!`, 'danger');
      return;
    }
    if (!consumeMaterials([{ itemDefId: 'mat_crystal', qty: promo.crystalCost }])) {
      pushToast(`Potřebuješ ${promo.crystalCost}× Krystal na krvavé povýšení!`, 'danger');
      return;
    }
    eng.player.gold -= promo.goldCost;
    unit.veteranRank = promo.nextRank;
    unit.level += 6;
    unit.maxHp = Math.round(unit.maxHp * 1.18);
    unit.hp = unit.maxHp;
    unit.dmg = Math.round(unit.dmg * 1.16);
    sfx.playLevelUp();
    persistNow();
    pushToast(`${unit.name} povýšen na stupeň ${'★'.repeat(promo.nextRank)} (Úr. ${unit.level})!`, 'gold');
    triggerHudSync();
  };

  const handleDismissEvilUnit = (unitId: string) => {
    const eng = engineRef.current;
    if (!eng || !eng.player.evilArmy) return;
    const idx = eng.player.evilArmy.findIndex((u) => u.id === unitId);
    if (idx < 0) return;
    const [removed] = eng.player.evilArmy.splice(idx, 1);
    sfx.playPickup();
    persistNow();
    pushToast(`Jednotka ${removed.name} byla propuštěna z Temné armády.`, 'info');
    triggerHudSync();
  };

  const handlePlunderFallenRealm = (realmId: KingdomRealmId) => {
    const eng = engineRef.current;
    if (!eng || !isKingdomKingSlain(eng.player, realmId)) return;
    if (!eng.player.fallenRealms) eng.player.fallenRealms = {};
    const rec = eng.player.fallenRealms[realmId] ?? {
      realmId,
      kingName: realmId === 'svetlohrad' ? 'Velekrál Aurelius IV.' : 'Král Aldemar III.',
      slainAtPlaySec: Math.round(eng.player.playTimeSec ?? 0),
      slainDay: Math.max(1, Math.floor((eng.player.playTimeSec ?? 0) / 600) + 1),
      slainDefendersCount: 1,
    };
    if (rec.treasuryPlundered) return;
    rec.treasuryPlundered = true;
    eng.player.fallenRealms[realmId] = rec;
    eng.player.gold += 18000;
    eng.addItemToInventory(createInventoryItem('mat_void_crystal', 3));
    eng.player.karma = Math.max(-100, Math.round((eng.player.karma ?? 0) - 20));
    const realmName = KINGDOM_REALM_DEFS.find((r) => r.id === realmId)?.name ?? realmId;
    appendWorldChronicle(
      eng.player,
      'regicide',
      `Vyrabována královská klenotnice: ${realmName}`,
      `Z opuštěné pokladnice padlého panovníka (${rec.kingName}) bylo odvezeno 18 000 zlata a vzácné krystaly.`
    );
    sfx.playPickup();
    persistNow();
    pushToast(`Vyrabována klenotnice (${realmName}): +18 000 zl. a 3× Prázdnotový krystal!`, 'gold');
    triggerHudSync();
  };

  const handleCollectFallenTribute = (realmId: KingdomRealmId) => {
    const eng = engineRef.current;
    if (!eng || !isKingdomKingSlain(eng.player, realmId)) return;
    if (!eng.player.fallenRealms) eng.player.fallenRealms = {};
    const rec = eng.player.fallenRealms[realmId];
    if (!rec) return;
    const nowSec = Math.floor(Date.now() / 1000);
    if (nowSec - (rec.lastTributeSec ?? 0) < 300) return;
    rec.lastTributeSec = nowSec;
    eng.player.gold += 4500;
    eng.player.karma = Math.max(-100, Math.round((eng.player.karma ?? 0) - 8));
    sfx.playPickup();
    persistNow();
    pushToast('Vymožen okupační tribut z padlého království: +4 500 zl. (Karma -8)!', 'gold');
    triggerHudSync();
  };

  const handleAcceptQuest = (questId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const q = QUESTS.find((x) => x.id === questId);
    const st = eng.player.quests[questId];
    if (!q || !st || st.status !== 'available') return;
    st.status = 'active';
    // Check if player already holds required collect items or discovered biome
    if (q.objective.type === 'collect') {
      const have = eng.player.inventory
        .filter((i) => i.defId === q.objective.targetId)
        .reduce((a, b) => a + b.quantity, 0);
      st.progress = Math.min(q.objective.required, have);
      if (st.progress >= q.objective.required) st.status = 'ready';
    } else if (q.objective.type === 'discover' && eng.player.discoveredBiomes.includes(q.objective.targetId as never)) {
      st.progress = q.objective.required;
      st.status = 'ready';
    } else if (q.objective.type === 'lore') {
      const foundCount = eng.player.discoveredLoreIds?.length ?? 0;
      st.progress = Math.min(q.objective.required, foundCount);
      if (st.progress >= q.objective.required) st.status = 'ready';
    }
    sfx.playPickup();
    pushToast(`Přijat úkol: ${q.title}`, 'quest');
    triggerHudSync();
  };

  const handleClaimQuest = (questId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const q = QUESTS.find((x) => x.id === questId);
    const st = eng.player.quests[questId];
    if (!q || !st || st.status !== 'ready') return;

    if (q.objective.type === 'collect') {
      const ok = consumeMaterials([{ itemDefId: q.objective.targetId, qty: q.objective.required }]);
      if (!ok) {
        pushToast('Nemáš u sebe dostatek požadovaných předmětů k odevzdání!', 'danger');
        return;
      }
    }

    if (q.repeatable) {
      eng.player.completedBounties = (eng.player.completedBounties ?? 0) + 1;
      st.status = 'available';
      st.progress = 0;
    } else {
      st.status = 'completed';
    }
    eng.player.gold += q.rewardGold;
    eng.player.reputation += q.rewardReputation;
    if (!eng.player.factions) eng.player.factions = {};
    const factionGain = Math.max(4, Math.round(q.rewardReputation * 0.6));
    if (q.giverNpcId === 'npc_merchant') {
      eng.player.factions.merchant_guild = (eng.player.factions.merchant_guild ?? 0) + factionGain;
    } else if (q.giverNpcId === 'npc_herbalist' || q.giverNpcId === 'npc_mf_scout' || q.giverNpcId === 'npc_hermit_w') {
      eng.player.factions.forest_wardens = (eng.player.factions.forest_wardens ?? 0) + factionGain;
    } else if (q.giverNpcId === 'npc_sm_chronicler' || q.giverNpcId === 'npc_hermit_e') {
      eng.player.factions.chroniclers = (eng.player.factions.chroniclers ?? 0) + factionGain;
    } else {
      eng.player.factions.sanctuary_militia = (eng.player.factions.sanctuary_militia ?? 0) + factionGain;
    }
    if (q.rewardFaction) {
      eng.player.factions[q.rewardFaction.id] =
        (eng.player.factions[q.rewardFaction.id] ?? 0) + q.rewardFaction.delta;
    }
    eng.grantXp(q.rewardXp);
    if (q.rewardItemDefId) {
      eng.addItemToInventory(createInventoryItem(q.rewardItemDefId, 1));
    }

    // Unlock dependent quests in chain
    for (const nextQ of QUESTS) {
      if (nextQ.prerequisiteQuestId === questId) {
        const nst = eng.player.quests[nextQ.id];
        if (nst && nst.status === 'locked') {
          nst.status = nextQ.isMain ? 'active' : 'available';
          if (
            nextQ.objective.type === 'discover' &&
            eng.player.discoveredBiomes.includes(nextQ.objective.targetId as never)
          ) {
            nst.progress = nextQ.objective.required;
            nst.status = 'ready';
          }
          if (
            nextQ.objective.type === 'kill_boss' &&
            eng.player.defeatedBosses.includes(nextQ.objective.targetId as never)
          ) {
            nst.progress = nextQ.objective.required;
            nst.status = 'ready';
          }
        }
      }
    }

    sfx.playQuestComplete();
    persistNow();
    pushToast(
      q.repeatable
        ? `Zakázka splněna: ${q.title} (+${q.rewardXp} XP, +${q.rewardGold} zl.) — můžeš ji přijmout znovu!`
        : `Úkol dokončen: ${q.title} (+${q.rewardXp} XP, +${q.rewardGold} zlata)`,
      'gold'
    );
    triggerHudSync();
  };

  const handleDialogueAction = (choice: DialogueChoice, npc: WorldNPC) => {
    const eng = engineRef.current;
    if (!eng) return;
    switch (choice.action) {
      case 'open_quests':
        setModal({ type: 'quests', tab: 'quests' });
        break;
      case 'open_crafting':
        setModal({ type: 'crafting', tab: 'crafting' });
        break;
      case 'open_merchant':
        setModal({ type: 'inventory', merchant: true });
        break;
      case 'open_skills':
        setModal({ type: 'skills', tab: 'stats' });
        break;
      case 'open_multiplayer':
        setModal({ type: 'settings', tab: 'multiplayer' });
        break;
      case 'open_knights':
        setModal({ type: 'knights' });
        break;
      case 'open_world_travel':
        setModal({ type: 'quests', tab: 'world' });
        break;
      case 'open_handbook':
        setModal({
          type: 'codex',
          tab: npc.role === 'scout' ? 'bestiary' : 'handbook',
        });
        break;
      case 'rest_inn':
        eng.restAtInn(npc.settlementId ?? 'sanctuary');
        setModal(null);
        break;
      case 'set_home':
        eng.setHomeSettlement(npc.settlementId ?? 'sanctuary');
        triggerHudSync();
        break;
      case 'accept_quest':
        if (choice.questId) handleAcceptQuest(choice.questId);
        break;
      case 'claim_quest':
        if (choice.questId) handleClaimQuest(choice.questId);
        break;
      default:
        setModal(null);
    }
  };

  const eng = engineRef.current;

  return (
    <div className="relative w-full h-full bg-[#090c12] overflow-hidden">
      {screen === 'TITLE' ? (
        <TitleScreen
          saveSlots={saveSlots}
          onStartNewGame={handleStartNewGame}
          onLoadSave={handleLoadSave}
          onDeleteSave={(idx) => {
            deleteSaveSlot(idx);
            setSaveSlots(listSaveSlots());
          }}
          onImportSave={(json, idx) => {
            const parsed = parseImportedSaveJson(json, idx);
            if (!parsed) throw new Error('Invalid JSON');
            setSaveSlots(listSaveSlots());
            pushToast(`Záloha importována do pozice ${idx + 1}.`, 'gold');
          }}
          onOpenCodex={() => setModal({ type: 'codex' })}
          onOpenMultiplayer={() => setModal({ type: 'settings', tab: 'multiplayer' })}
          onOpenReleaseInfo={(tab) => setModal({ type: 'release_info', tab })}
        />
      ) : (
        <>
          {/* Live 60 FPS Pixel-Art Top-Down Canvas */}
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              if (modal !== null || !engineRef.current) return;
              if (e.pointerType === 'mouse' && e.button === 0) {
                const engCur = engineRef.current;
                const rect = e.currentTarget.getBoundingClientRect();
                const wx = engCur.camX + (e.clientX - rect.left - rect.width / 2) / engCur.cameraZoom;
                const wy = engCur.camY + (e.clientY - rect.top - rect.height / 2) / engCur.cameraZoom;
                engCur.pointerAimWorld = { x: wx, y: wy };
                engCur.attackHeld = true;
              }
            }}
            onPointerMove={(e) => {
              if (e.pointerType === 'mouse' && engineRef.current && engineRef.current.attackHeld) {
                const engCur = engineRef.current;
                const rect = e.currentTarget.getBoundingClientRect();
                engCur.pointerAimWorld = {
                  x: engCur.camX + (e.clientX - rect.left - rect.width / 2) / engCur.cameraZoom,
                  y: engCur.camY + (e.clientY - rect.top - rect.height / 2) / engCur.cameraZoom,
                };
              }
            }}
            onPointerUp={() => {
              if (engineRef.current) {
                engineRef.current.attackHeld = false;
                engineRef.current.pointerAimWorld = null;
              }
            }}
            className="block w-full h-full pixelated cursor-crosshair"
          />

          {/* In-Game HUD */}
          {eng && (
            <GameHUD
              engine={eng}
              player={eng.player}
              currentBiome={eng.currentBiome}
              activeBoss={eng.activeBoss}
              nearbyInteractable={eng.nearbyInteractable}
              settings={settings}
              onJoystickMove={(dx, dy) => {
                joyVecRef.current = { x: dx, y: dy };
              }}
              onAttackStart={() => {
                eng.pointerAimWorld = null;
                eng.attackHeld = true;
                eng.triggerBasicAttack();
              }}
              onAttackEnd={() => {
                eng.attackHeld = false;
              }}
              onSkill1={() => {
                eng.pointerAimWorld = null;
                eng.triggerSkill1();
              }}
              onSkill2={() => {
                eng.pointerAimWorld = null;
                eng.triggerSkill2();
              }}
              onInteract={() => eng.triggerInteract()}
              onQuickPotion={() => eng.useQuickPotion()}
              onQuickSquadCommand={(cmd) => handleSetSquadCommand('all', cmd)}
              onCallAllies={() => {
                eng.callAlliesToArms();
                triggerHudSync();
              }}
              onDeployFieldGarrison={() => {
                eng.deployFieldGarrisonHere(4);
                persistNow();
                triggerHudSync();
              }}
              onTeleportToPeer={(peerId) => {
                eng.teleportToCoopPeer(peerId);
                triggerHudSync();
              }}
              onTeleportToPeerKingdom={(peerId) => {
                eng.teleportToRemoteKingdom(peerId);
                triggerHudSync();
              }}
              onTogglePeerDiplomacy={(peerId) => {
                const peer = btCoop.peers.find((p) => p.peerId === peerId);
                const nextMode = btCoop.isAtWarWithPeer(peerId) ? 'ally' : 'war';
                btCoop.setPeerDiplomacy(eng.player, peerId, nextMode);
                pushToast(
                  nextMode === 'war'
                    ? `Vyhlásil jsi PvP válku hráči ${peer?.name ?? 'soupeři'}! Můžete bojovat a obléhat si hrady.`
                    : `Uzavřel jsi mír a spojenectví s hráčem ${peer?.name ?? 'spoluhráčem'}.`,
                  nextMode === 'war' ? 'danger' : 'gold'
                );
                triggerHudSync();
              }}
              onSendCoopPing={() => {
                const ok = btCoop.sendMapPing(eng.player);
                if (ok) {
                  pushToast('Signál (Ping) odeslán spoluhráčům!', 'info');
                }
              }}
              onSendCoopChat={(text) => {
                btCoop.sendChatMessage(eng.player, text);
                triggerHudSync();
              }}
              onOpenCoop={() => setModal({ type: 'settings', tab: 'multiplayer' })}
              onOpenModal={(m) => {
                if (m === 'inventory') setModal({ type: 'inventory', merchant: eng.currentSettlement !== null || eng.currentBiome === 'sanctuary' });
                else if (m === 'skills') setModal({ type: 'skills', tab: 'skills' });
                else if (m === 'crafting') setModal({ type: 'crafting', tab: 'crafting' });
                else if (m === 'quests') setModal({ type: 'quests', tab: 'quests' });
                else if (m === 'knights') setModal({ type: 'knights' });
                else if (m === 'kingdom') setModal({ type: 'kingdom', tab: 'kingdom' });
                else if (m === 'kingdom_army') setModal({ type: 'kingdom', tab: 'army' });
                else if (m === 'politics') setModal({ type: 'politics', tab: 'map' });
                else if (m === 'world') setModal({ type: 'quests', tab: 'world' });
                else if (m === 'codex') setModal({ type: 'codex' });
                else if (m === 'tutorial') setModal({ type: 'tutorial', isFirstTime: false });
                else setModal({ type: 'settings', tab: 'graphics' });
              }}
            />
          )}

          {/* Modals */}
          {eng && modal?.type === 'inventory' && (
            <InventoryModal
              player={eng.player}
              merchantOpen={modal.merchant}
              onClose={() => setModal(null)}
              onEquip={handleEquip}
              onUnequip={handleUnequip}
              onUseItem={(uid) => {
                eng.useInventoryItem(uid);
                triggerHudSync();
              }}
              onDropItem={handleDropItem}
              onSplitItem={handleSplitItem}
              onSellItem={handleSellItem}
              onSellStack={handleSellStack}
              onBuyItem={handleBuyItem}
              onSortInventory={handleSortInventory}
            />
          )}

          {eng && modal?.type === 'knights' && (
            <KnightsModal
              player={eng.player}
              onClose={() => setModal(null)}
              onHireKnight={handleHireKnight}
              onToggleKnightActive={handleToggleKnightActive}
            />
          )}

          {eng && modal?.type === 'dialogue' && (
            <NpcDialogueModal
              npc={modal.npc}
              player={eng.player}
              onClose={() => setModal(null)}
              onAction={handleDialogueAction}
            />
          )}

          {eng && modal?.type === 'lore' && (
            <LoreModal
              entry={modal.entry}
              discoveredCount={eng.player.discoveredLoreIds?.length ?? 0}
              totalCount={LORE_ENTRIES.length}
              onOpenChronicle={() => setModal({ type: 'codex', tab: 'lore' })}
              onClose={() => setModal(null)}
            />
          )}

          {eng && modal?.type === 'skills' && (
            <CharacterSkillModal
              player={eng.player}
              currentBiome={eng.currentBiome}
              initialTab={modal.tab}
              onClose={() => setModal(null)}
              onUpgradeSkill={handleUpgradeSkill}
              onUpgradeUniversalSkill={handleUpgradeUniversalSkill}
              onAllocateStat={handleAllocateStat}
              onSwitchClass={handleSwitchClass}
            />
          )}

          {eng && modal?.type === 'crafting' && (
            <CraftingBaseModal
              player={eng.player}
              initialTab={modal.tab}
              onClose={() => setModal(null)}
              onCraft={handleCraft}
              onUpgradeBase={handleUpgradeBase}
              onFuseLegendary={handleFuseLegendary}
              onUpgradeTool={handleUpgradeTool}
            />
          )}

          {eng && modal?.type === 'kingdom' && (
            <KingdomKarmaModal
              player={eng.player}
              initialTab={modal.tab}
              onClose={() => setModal(null)}
              onBuyPlot={handleBuyKingdomPlot}
              onBuildStructure={handleBuildKingdomStructure}
              onUpgradeBuilding={handleUpgradeKingdomBuilding}
              onMoveBuilding={handleMoveKingdomBuilding}
              onCollectTax={handleCollectKingdomTax}
              onAdjustKarma={handleAdjustKarma}
              onPerformDarkRitual={handlePerformDarkRitual}
              onClaimDarkContract={handleClaimDarkContract}
              onAdjustKingdomRep={handleAdjustKingdomRep}
              onBuyShadowItem={handleBuyShadowItem}
              onRecruitEvilUnit={handleRecruitEvilUnit}
              onToggleEvilUnit={handleToggleEvilUnit}
              onSetEvilArmyOrder={handleSetEvilArmyOrder}
              onPayEvilArmyUpkeep={handlePayEvilArmyUpkeep}
              onPromoteEvilUnit={handlePromoteEvilUnit}
              onDismissEvilUnit={handleDismissEvilUnit}
              onPlunderFallenRealm={handlePlunderFallenRealm}
              onCollectFallenTribute={handleCollectFallenTribute}
              onOpenPolitics={() => setModal({ type: 'politics', tab: 'map' })}
              onRepairBuilding={handleRepairKingdomBuilding}
              onRepairAllBuildings={handleRepairAllKingdomBuildings}
              onToggleAutoRepair={handleToggleKingdomAutoRepair}
              onSetGarrisonOrder={handleSetKingdomGarrisonOrder}
              onRecruitSovereignUnit={handleRecruitSovereignUnit}
              onDismissSovereignUnit={handleDismissSovereignUnit}
              onAdjustArmyPost={handleAdjustArmyPost}
              onSetSquadCommand={handleSetSquadCommand}
              onBuyArmySupplies={handleBuyArmySupplies}
              onLiberateOwnKingdomByRansom={handleLiberateOwnKingdomByRansom}
              onFastTravelTo={(tx, ty, label) => {
                eng.fastTravelTo(tx, ty, label);
              }}
            />
          )}

          {eng && modal?.type === 'politics' && (
            <PoliticsWorldModal
              player={eng.player}
              initialTab={modal.tab}
              onClose={() => setModal(null)}
              onExecuteDiplomacy={handleExecuteDiplomacy}
              onExecuteNeutralBarter={handleExecuteNeutralBarter}
              onTriggerDefensiveTestSiege={handleTriggerDefensiveTestSiege}
              onStartForeignCitySiege={handleStartForeignCitySiege}
              onChooseCityOccupation={handleChooseCityOccupation}
              onOpenBorderTerritory={(territoryId) => setModal({ type: 'border_territory', territoryId })}
              onTakeOverKingdom={handleTakeOverForeignKingdom}
              onLiveTickPolitics={handleLiveTickPolitics}
              onReinforceProvince={handleReinforceProvince}
              onRepairProvince={handleRepairProvince}
              onReleaseProvinceAsAlly={handleReleaseProvinceAsAlly}
              onUpgradeCityBuilding={handleUpgradeCityBuilding}
              onCollectCityResources={handleCollectCityResources}
              onJoinFieldBattleSide={handleJoinFieldBattleSide}
              onRallyEmergencyMilitia={handleRallyEmergencyMilitia}
              onLiberateOwnKingdomByRansom={handleLiberateOwnKingdomByRansom}
              onRespondPeaceOffer={handleRespondPeaceOffer}
              onRespondSurrenderOffer={handleRespondSurrenderOffer}
              onAdjustOccupiedCityGarrison={handleAdjustOccupiedCityGarrison}
              onSetOccupiedCityTaxPolicy={handleSetOccupiedCityTaxPolicy}
              onAppointCityGovernor={handleAppointCityGovernor}
              onSendSpyMission={handleSendSpyMission}
              onSendRoyalUltimatum={handleSendRoyalUltimatum}
              onRequestAllyJoinWar={handleRequestAllyJoinWar}
              onResolveKingdomEvent={handleResolveKingdomEvent}
              onCallAllies={() => {
                eng.callAlliesToArms();
                triggerHudSync();
              }}
              onRecallFieldGarrison={(garrisonId) => {
                eng.recallFieldGarrisonById(garrisonId);
                persistNow();
                triggerHudSync();
              }}
              onOpenOwnKingdom={() => setModal({ type: 'kingdom', tab: 'kingdom' })}
              onFastTravelTo={(tx, ty, label) => {
                eng.fastTravelTo(tx, ty, label);
              }}
            />
          )}

          {eng && modal?.type === 'border_territory' && (
            <BorderTerritoryModal
              player={eng.player}
              territoryId={modal.territoryId}
              onClose={() => setModal(null)}
              onCapture={handleCaptureBorderTerritory}
              onBuildStructure={handleBuildBorderStructure}
              onRepairStructure={handleRepairBorderStructure}
              onAdjustGarrison={handleAdjustBorderGarrison}
              onOpenArmyManagement={() => setModal({ type: 'kingdom', tab: 'army' })}
              onFastTravelTo={(tx, ty, label) => {
                eng.fastTravelTo(tx, ty, label);
              }}
            />
          )}

          {eng && modal?.type === 'quests' && (
            <QuestMapModal
              engine={eng}
              player={eng.player}
              currentBiome={eng.currentBiome}
              initialTab={modal.tab}
              onClose={() => setModal(null)}
              onAcceptQuest={handleAcceptQuest}
              onClaimQuest={handleClaimQuest}
              onFastTravelSanctuary={() => {
                eng.fastTravelTo(SANCTUARY_TX, SANCTUARY_TY + 4, 'Útočiště');
              }}
              onFastTravelTo={(tx, ty, label) => {
                eng.fastTravelTo(tx, ty, label);
              }}
              onTravelToWorld={(worldIdx) => {
                eng.travelToWorld(worldIdx);
              }}
              onUnlockAtlas={handleUnlockAtlas}
            />
          )}

          {eng && modal?.type === 'tutorial' && (
            <OnboardingTutorialModal
              player={eng.player}
              isFirstTime={modal.isFirstTime}
              onComplete={() => {
                eng.player.introTutorialCompleted = true;
                persistNow();
                setModal(null);
                triggerHudSync();
              }}
            />
          )}

          {eng && modal?.type === 'level40_unlock' && (
            <Level40UnlockModal
              player={eng.player}
              onOpenOwnKingdom={() => setModal({ type: 'kingdom', tab: 'kingdom' })}
              onOpenPolitics={() => setModal({ type: 'politics', tab: 'map' })}
              onClose={() => setModal(null)}
            />
          )}

          {eng && (screen === 'VICTORY' || screen === 'GAME_OVER') && (
            <VictoryGameOverModal
              mode={screen}
              victoryId={activeVictoryId}
              player={eng.player}
              onContinueOrRespawn={() => {
                if (screen === 'GAME_OVER') {
                  eng.respawnInSanctuary();
                }
                setScreen('PLAYING');
                eng.setPaused(false);
              }}
              onReturnToTitle={() => {
                handleSaveToSlot(activeSlotIndex);
                setScreen('TITLE');
                setModal(null);
              }}
            />
          )}
        </>
      )}

      {/* Global Modals accessible from both Title & In-Game */}
      {modal?.type === 'codex' && (
        <AssetCodexModal
          player={eng?.player}
          initialTab={modal.tab ?? 'handbook'}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.type === 'settings' && (
        <SettingsMultiplayerModal
          inGame={screen !== 'TITLE'}
          initialTab={modal.tab}
          initialRoomCode={pendingUrlRoomCode || undefined}
          onConsumeInitialRoomCode={() => setPendingUrlRoomCode('')}
          initialP2POffer={pendingUrlP2POffer || undefined}
          onConsumeInitialP2POffer={() => setPendingUrlP2POffer('')}
          settings={settings}
          saveSlots={saveSlots}
          activeSlotIndex={activeSlotIndex}
          playerPos={
            eng ? { x: eng.player.x, y: eng.player.y, level: eng.player.level } : undefined
          }
          onTeleportToPeer={
            eng
              ? (peerId) => {
                  eng.teleportToCoopPeer(peerId);
                  triggerHudSync();
                }
              : undefined
          }
          onTeleportToPeerKingdom={
            eng
              ? (peerId) => {
                  eng.teleportToRemoteKingdom(peerId);
                  triggerHudSync();
                }
              : undefined
          }
          onTogglePeerDiplomacy={
            eng
              ? (peerId) => {
                  const peer = btCoop.peers.find((p) => p.peerId === peerId);
                  const nextMode = btCoop.isAtWarWithPeer(peerId) ? 'ally' : 'war';
                  btCoop.setPeerDiplomacy(eng.player, peerId, nextMode);
                  pushToast(
                    nextMode === 'war'
                      ? `Vyhlásil jsi PvP válku hráči ${peer?.name ?? 'soupeři'}!`
                      : `Uzavřel jsi mír s hráčem ${peer?.name ?? 'spoluhráčem'}.`,
                    nextMode === 'war' ? 'danger' : 'gold'
                  );
                  triggerHudSync();
                }
              : undefined
          }
          onUpdateSettings={(next) => {
            setSettings(next);
            saveSettings(next);
          }}
          onSaveToSlot={handleSaveToSlot}
          onLoadSlot={handleLoadSave}
          onReturnToTitle={() => {
            setScreen('TITLE');
            setModal(null);
          }}
          onOpenReleaseInfo={(tab) => setModal({ type: 'release_info', tab })}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.type === 'release_info' && (
        <ReleaseInfoModal
          initialTab={modal.tab}
          player={eng?.player}
          onClose={() => setModal(null)}
        />
      )}

      {/* Offline status notice (only shown when network disconnects) */}
      <OfflineIndicator />

      {/* Toast Notifications */}
      <div className="pointer-events-none fixed bottom-24 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-1.5 w-full max-w-md px-3">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-3.5 py-2 rounded-lg border text-xs font-medium shadow-lg text-center ${
              t.tone === 'gold'
                ? 'bg-[#1a160c]/95 border-amber-500/80 text-amber-200'
                : t.tone === 'danger'
                  ? 'bg-[#210d12]/95 border-rose-600/80 text-rose-200'
                  : t.tone === 'quest'
                    ? 'bg-[#0e1a24]/95 border-sky-500/80 text-sky-200'
                    : 'bg-[#0e131e]/95 border-slate-700 text-stone-200'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
