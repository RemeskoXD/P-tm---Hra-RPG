import { QUESTS } from './data';
import { DEFAULT_KINGDOM_REPUTATIONS, ensureWorldPolitics } from './politicsWorld';
import { GameSettings, PlayerState, QuestState, SaveSlotData } from './types';

const SAVE_KEY_PREFIX = 'pritmi_rpg_save_slot_';
const SAVE_BACKUP_PREFIX = 'pritmi_rpg_save_backup_';
const SETTINGS_KEY = 'pritmi_rpg_settings_v1';
export const MAX_SAVE_SLOTS = 3;

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'auto',
  maxFps: 60,
  powerSaver: false,
  lightingQuality: 'high',
  bossVisualEffects: 'full',
  soundEnabled: true,
  touchControls: 'auto',
  showDamageNumbers: true,
  enableParticles: true,
  enableLighting: true,
  enableAnimations: true,
  enableShadows: true,
  reducedFoliage: false,
  weatherEffects: true,
  enableEnvironmentAnimations: true,
  enableSpellEffects: true,
  enableHitEffects: true,
  enableVegetationSway: true,
  simplifiedEnemyAnims: false,
  screenShake: true,
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function listSaveSlots(): (SaveSlotData | null)[] {
  const slots: (SaveSlotData | null)[] = [];
  for (let i = 0; i < MAX_SAVE_SLOTS; i++) {
    slots.push(loadSaveSlot(i));
  }
  return slots;
}

export function loadSaveSlot(slotIndex: number): SaveSlotData | null {
  const tryRead = (key: string): SaveSlotData | null => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SaveSlotData;
      if (!parsed || !parsed.player || !parsed.player.classes) return null;
      return parsed;
    } catch {
      return null;
    }
  };
  return tryRead(`${SAVE_KEY_PREFIX}${slotIndex}`) ?? tryRead(`${SAVE_BACKUP_PREFIX}${slotIndex}`);
}

export function saveToSlot(slotIndex: number, player: PlayerState, openedChestIds: string[]): SaveSlotData {
  const {
    vx: _vx,
    vy: _vy,
    attackTimer: _at,
    skill1Cd: _s1,
    skill2Cd: _s2,
    dodgeTimer: _dt,
    hitFlash: _hf,
    animTime: _ant,
    animState: _ans,
    animActionTimer: _aat,
    ...persistablePlayer
  } = player;

  const payload: SaveSlotData = {
    slotIndex,
    savedAt: new Date().toISOString(),
    version: 1,
    player: persistablePlayer,
    openedChestIds,
  };

  try {
    const serialized = JSON.stringify(payload);
    localStorage.setItem(`${SAVE_KEY_PREFIX}${slotIndex}`, serialized);
    localStorage.setItem(`${SAVE_BACKUP_PREFIX}${slotIndex}`, serialized);
  } catch {
    // Handle storage full gracefully
  }
  return payload;
}

export function deleteSaveSlot(slotIndex: number): void {
  try {
    localStorage.removeItem(`${SAVE_KEY_PREFIX}${slotIndex}`);
    localStorage.removeItem(`${SAVE_BACKUP_PREFIX}${slotIndex}`);
  } catch {
    // Ignore
  }
}

export function hydratePlayerFromSave(slot: SaveSlotData): PlayerState {
  const sp = slot.player;
  const hydratedQuests: Record<string, QuestState> = { ...(sp.quests ?? {}) };
  for (const q of QUESTS) {
    if (!hydratedQuests[q.id]) {
      const prereqDone =
        !q.prerequisiteQuestId || hydratedQuests[q.prerequisiteQuestId]?.status === 'completed';
      hydratedQuests[q.id] = {
        status: prereqDone ? 'available' : 'locked',
        progress: 0,
      };
    }
  }
  const hydrated: PlayerState = {
    ...sp,
    quests: hydratedQuests,
    discoveredSettlementIds: sp.discoveredSettlementIds ?? ['sanctuary'],
    discoveredDungeonIds: sp.discoveredDungeonIds ?? [],
    clearedDungeonIds: sp.clearedDungeonIds ?? [],
    discoveredLoreIds: sp.discoveredLoreIds ?? [],
    atlasUnlocked: Boolean(sp.atlasUnlocked),
    ownKingdom: sp.ownKingdom
      ? {
          ...sp.ownKingdom,
          owned: Boolean(sp.ownKingdom.owned),
          name: sp.ownKingdom.name || 'Nové Království',
          plotId: sp.ownKingdom.plotId ?? 'meadow_vale',
          buildings: sp.ownKingdom.buildings ?? [],
          buildingLevels: sp.ownKingdom.buildingLevels ?? {},
          placements: sp.ownKingdom.placements ?? [],
          buildingHealth: sp.ownKingdom.buildingHealth ?? {},
          garrisonOrder: sp.ownKingdom.garrisonOrder ?? 'defend_walls',
          autoRepairEnabled: sp.ownKingdom.autoRepairEnabled ?? true,
          lastTaxCollectSec: sp.ownKingdom.lastTaxCollectSec ?? 0,
        }
      : {
          owned: false,
          name: 'Nové Království',
          plotId: 'meadow_vale',
          buildings: [],
          placements: [],
          buildingHealth: {},
          garrisonOrder: 'defend_walls',
          autoRepairEnabled: true,
        },
    karma: typeof sp.karma === 'number' ? sp.karma : 0,
    kingdomReputations: {
      ...DEFAULT_KINGDOM_REPUTATIONS,
      ...(sp.kingdomReputations ?? {}),
    },
    conqueredGoodKingdom: Boolean(sp.conqueredGoodKingdom || sp.fallenRealms?.svetlohrad),
    evilArmy: (sp.evilArmy ?? []).map((u) => ({
      ...u,
      veteranRank: u.veteranRank ?? 0,
      kills: u.kills ?? 0,
    })),
    evilArmyOrder: sp.evilArmyOrder ?? 'follow',
    evilArmyLastUpkeepSec: sp.evilArmyLastUpkeepSec ?? 0,
    evilArmyFuryUntilSec: sp.evilArmyFuryUntilSec ?? 0,
    completedDarkContractIds: sp.completedDarkContractIds ?? [],
    darkRitualsPerformed: sp.darkRitualsPerformed ?? 0,
    fallenRealms: {
      ...(sp.conqueredGoodKingdom && !sp.fallenRealms?.svetlohrad
        ? {
            svetlohrad: {
              realmId: 'svetlohrad' as const,
              kingName: 'Velekrál Aurelius IV.',
              slainAtPlaySec: sp.playTimeSec ?? 0,
              slainDay: Math.max(1, Math.floor((sp.playTimeSec ?? 0) / 600) + 1),
              slainDefendersCount: 1,
              treasuryPlundered: false,
            },
          }
        : {}),
      ...(sp.fallenRealms ?? {}),
    },
    permanentlySlainEnemyIds: sp.permanentlySlainEnemyIds ?? [],
    slainCivilianNpcIds: sp.slainCivilianNpcIds ?? [],
    worldChronicle: sp.worldChronicle ?? [],
    worldPolitics: sp.worldPolitics,
    harvestedPropIds: sp.harvestedPropIds ?? [],
    regrowingProps: sp.regrowingProps ?? {},
    gatheringTools: {
      axe: sp.gatheringTools?.axe ?? 1,
      pickaxe: sp.gatheringTools?.pickaxe ?? 1,
      sickle: sp.gatheringTools?.sickle ?? 1,
      chisel: sp.gatheringTools?.chisel ?? 1,
    },
    completedBounties: sp.completedBounties ?? 0,
    worldIndex: sp.worldIndex ?? 0,
    visitedWorlds: sp.visitedWorlds ?? [0],
    hiredKnights: sp.hiredKnights ?? [],
    homeSettlementId: sp.homeSettlementId ?? 'sanctuary',
    statPoints: sp.statPoints ?? Math.max(0, (sp.level - 1) * 2),
    allocatedStats: sp.allocatedStats ?? { vit: 0, str: 0, dex: 0, int: 0 },
    universalSkillPoints: sp.universalSkillPoints ?? Math.max(1, sp.level),
    universalSkills: sp.universalSkills ?? {},
    activeConditions: sp.activeConditions ?? [],
    factions: {
      sanctuary_militia: 10,
      merchant_guild: 0,
      forest_wardens: 5,
      chroniclers: 0,
      ...(sp.factions ?? {}),
    },
    killCountsByKind: sp.killCountsByKind ?? {},
    vx: 0,
    vy: 0,
    attackTimer: 0,
    skill1Cd: 0,
    skill2Cd: 0,
    dodgeTimer: 0,
    hitFlash: 0,
    animTime: 0,
    animState: 'idle',
    animActionTimer: 0,
  };
  ensureWorldPolitics(hydrated);
  return hydrated;
}

export function exportSaveAsJson(slot: SaveSlotData): string {
  return JSON.stringify(slot, null, 2);
}

export function parseImportedSaveJson(jsonText: string, targetSlot: number): SaveSlotData | null {
  try {
    const parsed = JSON.parse(jsonText) as SaveSlotData;
    if (!parsed || !parsed.player || !parsed.player.activeClass || !parsed.player.classes) {
      return null;
    }
    const normalized: SaveSlotData = {
      ...parsed,
      slotIndex: targetSlot,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(`${SAVE_KEY_PREFIX}${targetSlot}`, JSON.stringify(normalized));
    return normalized;
  } catch {
    return null;
  }
}
