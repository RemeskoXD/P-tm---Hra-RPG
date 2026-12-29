import {
  DungeonDef,
  DungeonTrap,
  EnemyEntity,
  EnemyKind,
  TileKind,
  WorldChest,
  WorldInteractableProp,
  WorldProp,
  WorldPropKind,
  WorldResourceNode,
} from './types';
import type { DungeonPortal, GameWorld } from './worldGen';

export interface CitadelFloorMeta {
  floor: number;
  name: string;
  subtitle: string;
  recommendedLevel: string;
  wardenName?: string;
}

export const MALAKOR_CITADEL_FLOORS: CitadelFloorMeta[] = [
  {
    floor: 1,
    name: 'Nádvoří Krvavé brány',
    subtitle: 'Opevněné vstupní nádvoří, kasárna gardy a lávové příkopy',
    recommendedLevel: 'Úr. 50–62',
    wardenName: 'Krvavý velitel brány Vorak',
  },
  {
    floor: 2,
    name: 'Síně Kováren zkázy',
    subtitle: 'Sopečné tavírny, lávové kanály a dílny popelavých kolosů',
    recommendedLevel: 'Úr. 62–72',
    wardenName: 'Kovář zkázy Ignaroth',
  },
  {
    floor: 3,
    name: 'Katakomby Žneců a Inkvizice',
    subtitle: 'Katedrála Přítmí, kostnice a křížové síně temných kněží',
    recommendedLevel: 'Úr. 72–82',
    wardenName: 'Velký inkvizitor Mordecai',
  },
  {
    floor: 4,
    name: 'Bašta Propastné gardy',
    subtitle: 'Dvojité hradby, hnízdiště wyvernů a kasárna královské stráže',
    recommendedLevel: 'Úr. 82–92',
    wardenName: 'Kapitán Propastné gardy Valerius',
  },
  {
    floor: 5,
    name: 'Trůnní síň Pána zla Malakora',
    subtitle: 'Sopečná katedrála nad mořem lávy — finální střet s Pánem zla (Úr. 100)',
    recommendedLevel: 'Úr. 95–100 (FINÁLNÍ BOSS)',
  },
];

interface CitadelGeneratorHelpers {
  tileSize: number;
  makeProp: (id: string, kind: WorldPropKind, wx: number, wy: number, opts?: { scale?: number; flipX?: boolean }) => WorldProp;
  makeEnemy: (
    id: string,
    kind: EnemyKind,
    wx: number,
    wy: number,
    opts?: { isChampion?: boolean; customName?: string; levelBoost?: number }
  ) => EnemyEntity;
}

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates one of the 5 massive (88 x 68 tile) handcrafted endgame floors of
 * Citadela Pána zla Malakora. Each floor has a distinct architectural layout,
 * dense guard garrisons (22-34 fierce defenders), tactical traps, treasure vaults,
 * healing fountains, and a Floor Warden sealing the stairs up (Floors 1-4) or
 * the 3-phase Final Boss Pán zla Malakor + Honor Guard (Floor 5).
 */
export function generateMalakorCitadelFloor(
  def: DungeonDef,
  floor: number,
  openedChestIds: string[],
  worldIndex: number,
  helpers: CitadelGeneratorHelpers
): {
  world: GameWorld;
  spawnX: number;
  spawnY: number;
  returnFromNextX: number;
  returnFromNextY: number;
} {
  const f = Math.max(1, Math.min(5, floor));
  const meta = MALAKOR_CITADEL_FLOORS[f - 1];
  const TS = helpers.tileSize;
  const DW = 88;
  const DH = 68;
  const rand = seededRand(9001 + f * 1337 + worldIndex * 97);

  const tiles: TileKind[] = new Array(DW * DH).fill('wall_obsidian');
  const variants = new Uint8Array(DW * DH);
  for (let i = 0; i < variants.length; i++) variants[i] = Math.floor(rand() * 8);

  const carveRect = (x0: number, y0: number, x1: number, y1: number, t: TileKind = 'citadel_floor') => {
    for (let y = Math.max(2, y0); y <= Math.min(DH - 3, y1); y++) {
      for (let x = Math.max(2, x0); x <= Math.min(DW - 3, x1); x++) {
        tiles[y * DW + x] = t;
      }
    }
  };

  const setTile = (x: number, y: number, t: TileKind) => {
    if (x >= 1 && y >= 1 && x < DW - 1 && y < DH - 1) {
      tiles[y * DW + x] = t;
    }
  };

  const props: WorldProp[] = [];
  const torches: GameWorld['torches'] = [];
  const dungeonProps: WorldInteractableProp[] = [];
  const spikeTraps: DungeonTrap[] = [];
  const chests: WorldChest[] = [];
  const resources: WorldResourceNode[] = [];
  const enemies: EnemyEntity[] = [];
  const openedSet = new Set(openedChestIds);
  let propIdx = 0;
  let trapIdx = 0;
  let enemyIdx = 0;

  const addBrazier = (tx: number, ty: number, kind: WorldPropKind = 'brazier_tall', scale = 1.0) => {
    const p = helpers.makeProp(`cp_f${f}_${propIdx++}`, kind, tx * TS + 16, ty * TS + 16, { scale });
    props.push(p);
    if (p.lightColor && p.lightRadius) {
      torches.push({ x: p.x, y: p.y - 34, color: p.lightColor, radius: p.lightRadius });
    }
  };

  const addProp = (tx: number, ty: number, kind: WorldPropKind, scale = 1.0, flipX = false) => {
    props.push(helpers.makeProp(`cp_f${f}_${propIdx++}`, kind, tx * TS + 16, ty * TS + 16, { scale, flipX }));
  };

  const addTrap = (tx: number, ty: number, phaseOffset: number, period = 2.8, dmgBonus = 0) => {
    spikeTraps.push({
      id: `ctr_f${f}_${trapIdx++}`,
      x: tx * TS + 16,
      y: ty * TS + 16,
      timer: phaseOffset,
      period,
      active: false,
      dmg: 44 + f * 9 + dmgBonus,
      cooldown: 0,
    });
  };

  const addChest = (idSuffix: string, tx: number, ty: number, label: string) => {
    const id = `dch_${def.id}_f${f}_${idSuffix}`;
    chests.push({
      id,
      x: tx * TS + 16,
      y: ty * TS + 16,
      biome: 'citadel',
      tier: 4,
      opened: openedSet.has(id),
      label,
    });
  };

  // Progressive high-end Citadel level tiers leading up to Level 100 Pán zla Malakor!
  const floorBaseLevel = [50, 62, 72, 82, 91][f - 1] ?? 50;
  const floorHpMult = [1.85, 2.5, 3.3, 4.3, 5.5][f - 1] ?? 1.85;
  const floorDmgMult = [1.45, 1.75, 2.08, 2.45, 2.85][f - 1] ?? 1.45;

  const addEnemy = (
    kind: EnemyKind,
    tx: number,
    ty: number,
    opts?: { isChampion?: boolean; customName?: string; levelBoost?: number; isFloorWarden?: boolean }
  ) => {
    const en = helpers.makeEnemy(
      `ce_f${f}_${enemyIdx++}`,
      kind,
      tx * TS + 16,
      ty * TS + 16,
      {
        isChampion: opts?.isChampion,
        customName: opts?.customName,
        levelBoost: opts?.levelBoost ?? 0,
      }
    );
    const extraLvl = opts?.isFloorWarden ? 8 : opts?.isChampion ? 4 : Math.floor(rand() * 5);
    en.level = Math.min(96, floorBaseLevel + extraLvl);
    en.maxHp = Math.round(en.maxHp * floorHpMult * (opts?.isFloorWarden ? 1.75 : 1));
    en.hp = en.maxHp;
    en.dmg = Math.round(en.dmg * floorDmgMult * (opts?.isFloorWarden ? 1.24 : 1));
    en.defense = Math.round(en.defense + f * 6 + (opts?.isFloorWarden ? 10 : 0));
    en.attackChance = Math.round((en.attackChance ?? 65) + f * 7 + (opts?.isFloorWarden ? 12 : 0));
    en.xpReward = Math.round((en.xpReward ?? 120) * (1.8 + f * 0.65) * (opts?.isFloorWarden ? 2.2 : 1));
    if (opts?.isFloorWarden) {
      en.isFloorWarden = true;
      en.isBoss = true;
      en.aggroRange = 410;
    }
    enemies.push(en);
    return en;
  };

  const addSarcophagus = (idSuffix: string, tx: number, ty: number) => {
    dungeonProps.push({
      id: `sarc_${def.id}_f${f}_${idSuffix}`,
      kind: 'sarcophagus',
      x: tx * TS + 16,
      y: ty * TS + 16,
      label: 'Otevřít obsidiánový sarkofág',
      sublabel: 'Krvavý poklad nebo probuzený strážce Citadely!',
      used: false,
      tier: 4,
    });
  };

  // Common Southern Entry Vestibule on all floors (x: 37..51, y: 56..64)
  carveRect(37, 56, 51, 64, 'citadel_floor');
  carveRect(42, 56, 46, 63, 'carpet');
  addBrazier(39, 58);
  addBrazier(49, 58);
  addBrazier(39, 63);
  addBrazier(49, 63);

  // Healing fountain at the entrance of every Citadel floor so players can recover between floors
  dungeonProps.push({
    id: `fountain_${def.id}_f${f}`,
    kind: 'healing_fountain',
    x: 39 * TS + 16,
    y: 60.5 * TS + 16,
    label: `Léčivý pramen (${f}. patro)`,
    sublabel: 'Obnoví 100 % HP, Many i všech padlých rytířů družiny',
    used: false,
  });
  torches.push({ x: 39 * TS + 16, y: 60.5 * TS, color: '#34d399', radius: 135 });

  // Readable ground chronicle letter on Floors 1..4 revealing Citadel secrets & Malakor's power
  if (f <= 4) {
    dungeonProps.push({
      id: `paper_citadel_f${f}`,
      kind: 'ground_paper',
      x: 47 * TS + 16,
      y: 61.5 * TS + 16,
      label: `Nalezený záznam (${f}. patro)`,
      sublabel: 'Přečíst zanechaný list na podlaze',
      used: false,
      loreId: `lore_citadel_f${f}`,
    });
  }

  // Lore obelisk on Floor 1 & Floor 5
  if (f === 1 || f === 5) {
    dungeonProps.push({
      id: `lore_prop_${def.id}_f${f}`,
      kind: 'lore_tablet',
      x: 49 * TS + 16,
      y: 60.5 * TS + 16,
      label: f === 1 ? 'Runový obelisk Krvavé brány' : 'Poslední kronika Přítmí',
      sublabel: 'Odhalit dávný příběh Citadely (+150 XP)',
      used: false,
      loreId: 'lore_malakor',
    });
    torches.push({ x: 49 * TS + 16, y: 60.5 * TS, color: '#38bdf8', radius: 130 });
  }

  // Spawn coordinates (south entry & north stairs return point)
  const spawnX = 44 * TS + 16;
  const spawnY = 60.5 * TS + 16;
  let nextPortalTx = 44;
  let nextPortalTy = 5.5;
  let returnFromNextX = 44 * TS + 16;
  let returnFromNextY = 9.5 * TS + 16;

  // =========================================================================
  // FLOOR-SPECIFIC HANDCRAFTED ARCHITECTURE & MASSIVE GARRISONS
  // =========================================================================

  if (f === 1) {
    // FLOOR 1: Nádvoří Krvavé brány — Grand Gatehouse, Twin Barracks, Lava Moats & Northern Bastion
    carveRect(42, 46, 46, 57, 'citadel_floor'); // South bridge corridor
    carveRect(43, 46, 45, 57, 'carpet');
    // Boiling lava moat flanking the entrance bridge
    carveRect(20, 48, 40, 53, 'lava');
    carveRect(48, 48, 68, 53, 'lava');

    // Huge Central Blood Courtyard (x: 24..64, y: 27..46)
    carveRect(24, 27, 64, 46, 'citadel_floor');
    carveRect(25, 28, 63, 29, 'lava_crack');
    carveRect(25, 44, 63, 45, 'lava_crack');
    carveRect(42, 16, 46, 46, 'carpet');

    // Tactical Obsidian Pillars in the Courtyard
    for (const [px, py] of [[31, 32], [57, 32], [31, 41], [57, 41], [37, 36], [51, 36]]) {
      setTile(px, py, 'wall_obsidian');
      setTile(px + 1, py, 'wall_obsidian');
    }

    // West Barracks & Armory Vault (x: 5..19, y: 22..45)
    carveRect(5, 22, 19, 45, 'citadel_floor');
    carveRect(18, 34, 25, 38, 'citadel_floor'); // West Gate Corridor
    carveRect(6, 23, 13, 28, 'lava_crack');
    carveRect(7, 24, 12, 27, 'citadel_floor');

    // East Barracks & Torture Guardhouse (x: 69..83, y: 22..45)
    carveRect(69, 22, 83, 45, 'citadel_floor');
    carveRect(63, 34, 70, 38, 'citadel_floor'); // East Gate Corridor
    carveRect(75, 23, 82, 28, 'lava_crack');
    carveRect(76, 24, 81, 27, 'citadel_floor');

    // Northern Bastion & Warden Arena (x: 25..63, y: 4..19)
    carveRect(40, 18, 48, 28, 'citadel_floor');
    carveRect(25, 4, 63, 19, 'citadel_floor');
    carveRect(26, 6, 29, 17, 'lava');
    carveRect(59, 6, 62, 17, 'lava');
    carveRect(42, 6, 46, 19, 'carpet');
    setTile(44, 5, 'stairs_up');

    // Landmarks & Braziers
    addProp(44, 46, 'ruin_arch', 1.25);
    addProp(44, 19, 'ruin_arch', 1.25);
    addProp(38, 19, 'gargoyle_statue', 1.0);
    addProp(50, 19, 'gargoyle_statue', 1.0, true);
    addProp(38, 46, 'serpent_pillar', 1.0);
    addProp(50, 46, 'serpent_pillar', 1.0, true);
    for (const [bx, by] of [
      [27, 30], [61, 30], [27, 43], [61, 43],
      [9, 30], [9, 41], [79, 30], [79, 41],
      [33, 8], [55, 8], [33, 16], [55, 16],
    ]) {
      addBrazier(bx, by);
    }

    // Timed spike traps on bridge & wing entrances
    addTrap(43, 50, 0.0); addTrap(45, 50, 1.4);
    addTrap(21, 35, 0.3); addTrap(21, 37, 1.7);
    addTrap(67, 35, 0.5); addTrap(67, 37, 1.9);
    addTrap(42, 22, 0.0); addTrap(46, 22, 1.4);

    // Chests & Sarcophagi
    addChest('w', 9, 25, 'Zbrojnice západních kasáren');
    addChest('e', 79, 25, 'Krvavá truhla východní stráže');
    addChest('n', 34, 6, 'Poklad velitele Krvavé brány');
    addSarcophagus('w', 10, 42);
    addSarcophagus('e', 78, 42);

    // Massive Floor 1 Garrison (24 fierce defenders + Floor 1 Warden)
    const f1Spawns: [EnemyKind, number, number][] = [
      ['obsidian_sentinel', 40, 42], ['obsidian_sentinel', 48, 42],
      ['hellhound', 34, 40], ['hellhound', 54, 40],
      ['blood_templar', 44, 36], ['dusk_inquisitor', 36, 33], ['dusk_inquisitor', 52, 33],
      ['dark_knight', 29, 36], ['dark_knight', 59, 36],
      ['lava_imp', 39, 30], ['lava_imp', 49, 30],
      // West Barracks
      ['obsidian_sentinel', 15, 36], ['blood_templar', 11, 32],
      ['hellhound', 14, 40], ['crimson_executioner', 11, 27], ['dusk_inquisitor', 8, 36],
      // East Barracks
      ['obsidian_sentinel', 73, 36], ['blood_templar', 77, 32],
      ['hellhound', 74, 40], ['crimson_executioner', 77, 27], ['dusk_inquisitor', 80, 36],
      // Northern Bastion Honor Guard
      ['obsidian_sentinel', 36, 13], ['obsidian_sentinel', 52, 13],
      ['blood_templar', 44, 15],
    ];
    f1Spawns.forEach(([k, gx, gy]) => addEnemy(k, gx, gy));

    // Floor 1 Warden
    addEnemy('blood_templar', 44, 10, {
      isChampion: true,
      isFloorWarden: true,
      customName: meta.wardenName,
    });
  } else if (f === 2) {
    // FLOOR 2: Síně Kováren zkázy — Molten Lava Foundry, Central Crucible Island, Twin Forge Wings
    carveRect(42, 48, 46, 57, 'citadel_floor');
    carveRect(43, 48, 45, 57, 'carpet');

    // Giant Molten Magma Sea framing the Central Crucible Island!
    carveRect(20, 22, 68, 48, 'lava');
    // Central Crucible Island (x: 31..57, y: 27..43)
    carveRect(31, 27, 57, 43, 'citadel_floor');
    carveRect(32, 28, 56, 29, 'lava_crack');
    carveRect(32, 41, 56, 42, 'lava_crack');
    carveRect(42, 27, 46, 43, 'carpet');
    // Four stone causeways across the molten lava!
    carveRect(42, 42, 46, 50, 'citadel_floor'); // South Causeway
    carveRect(42, 18, 46, 28, 'citadel_floor'); // North Causeway
    carveRect(17, 33, 32, 37, 'citadel_floor'); // West Causeway
    carveRect(56, 33, 71, 37, 'citadel_floor'); // East Causeway

    // West Forge Hall & Slag Pit (x: 4..18, y: 12..54)
    carveRect(4, 12, 18, 54, 'citadel_floor');
    carveRect(6, 15, 9, 22, 'lava_crack');
    carveRect(6, 44, 9, 51, 'lava_crack');
    // North-West shortcut bridge to Furnace Sanctum
    carveRect(17, 13, 27, 16, 'citadel_floor');

    // East Forge Hall & Crucible Vault (x: 70..84, y: 12..54)
    carveRect(70, 12, 84, 54, 'citadel_floor');
    carveRect(79, 15, 82, 22, 'lava_crack');
    carveRect(79, 44, 82, 51, 'lava_crack');
    // North-East shortcut bridge to Furnace Sanctum
    carveRect(61, 13, 71, 16, 'citadel_floor');

    // Northern Furnace Sanctum (x: 25..63, y: 4..20)
    carveRect(25, 4, 63, 20, 'citadel_floor');
    carveRect(42, 6, 46, 20, 'carpet');
    carveRect(28, 6, 31, 10, 'lava');
    carveRect(57, 6, 60, 10, 'lava');
    setTile(44, 5, 'stairs_up');

    // Foundry pillars
    for (const [px, py] of [[35, 31], [53, 31], [35, 39], [53, 39], [35, 11], [53, 11]]) {
      setTile(px, py, 'wall_obsidian');
    }

    // Props & Braziers
    addProp(44, 48, 'ruin_arch', 1.2);
    addProp(44, 20, 'ruin_arch', 1.25);
    addProp(38, 20, 'gargoyle_statue', 1.0);
    addProp(50, 20, 'gargoyle_statue', 1.0, true);
    for (const [bx, by] of [
      [33, 29], [55, 29], [33, 41], [55, 41],
      [11, 20], [11, 35], [11, 49],
      [77, 20], [77, 35], [77, 49],
      [33, 7], [55, 7], [33, 17], [55, 17],
    ]) {
      addBrazier(bx, by);
    }

    // Traps on causeways
    addTrap(43, 46, 0.0); addTrap(45, 46, 1.3);
    addTrap(24, 34, 0.2); addTrap(24, 36, 1.5);
    addTrap(64, 34, 0.4); addTrap(64, 36, 1.7);
    addTrap(43, 23, 0.0); addTrap(45, 23, 1.3);
    addTrap(21, 14, 0.6); addTrap(67, 14, 1.8);

    // Vaults & Ore Veins
    addChest('sw', 11, 51, 'Truhla sopečných slitin');
    addChest('se', 77, 51, 'Relikviář kovářů zkázy');
    addChest('n', 54, 6, 'Pokladnice tavírny Ignarotha');
    addSarcophagus('nw', 11, 15);
    addSarcophagus('ne', 77, 15);

    // Massive Floor 2 Garrison (26 fierce defenders + Ash Colossus Warden)
    const f2Spawns: [EnemyKind, number, number][] = [
      // Central Crucible Island
      ['ash_colossus', 44, 35], ['crimson_executioner', 38, 33], ['crimson_executioner', 50, 33],
      ['lava_imp', 36, 38], ['lava_imp', 52, 38], ['dusk_inquisitor', 44, 30], ['hellhound', 40, 40], ['hellhound', 48, 40],
      // West Foundry Wing
      ['obsidian_sentinel', 13, 35], ['crimson_executioner', 11, 28], ['ash_colossus', 11, 44],
      ['lava_imp', 9, 21], ['dusk_inquisitor', 14, 16], ['hellhound', 14, 48],
      // East Foundry Wing
      ['obsidian_sentinel', 75, 35], ['crimson_executioner', 77, 28], ['ash_colossus', 77, 44],
      ['lava_imp', 79, 21], ['dusk_inquisitor', 74, 16], ['hellhound', 74, 48],
      // Furnace Sanctum Guard
      ['crimson_executioner', 36, 14], ['crimson_executioner', 52, 14],
      ['obsidian_sentinel', 32, 10], ['obsidian_sentinel', 56, 10],
      ['dusk_inquisitor', 40, 12], ['dusk_inquisitor', 48, 12],
    ];
    f2Spawns.forEach(([k, gx, gy]) => addEnemy(k, gx, gy));

    // Floor 2 Warden
    addEnemy('ash_colossus', 44, 9, {
      isChampion: true,
      isFloorWarden: true,
      customName: meta.wardenName,
    });
  } else if (f === 3) {
    // FLOOR 3: Katakomby Žneců a Inkvizice — Grand Cross Cathedral + 4 Wing Chapels + Ossuary
    // Central Grand Nave (x: 34..54, y: 16..57)
    carveRect(34, 16, 54, 57, 'citadel_floor');
    carveRect(42, 6, 46, 57, 'carpet');

    // Colonnade pillars down the entire Grand Nave!
    for (const py of [22, 29, 36, 43, 50]) {
      setTile(37, py, 'wall_obsidian');
      setTile(51, py, 'wall_obsidian');
    }

    // 4 Wing Chapels (SW, SE, NW, NE) connected by wide transepts
    // South-West Crypt Chapel
    carveRect(6, 39, 24, 54, 'citadel_floor');
    carveRect(23, 44, 35, 48, 'citadel_floor');
    // South-East Crypt Chapel
    carveRect(64, 39, 82, 54, 'citadel_floor');
    carveRect(53, 44, 65, 48, 'citadel_floor');
    // North-West Inquisition Hall
    carveRect(6, 18, 24, 33, 'citadel_floor');
    carveRect(23, 23, 35, 27, 'citadel_floor');
    carveRect(13, 32, 17, 40, 'citadel_floor'); // West connecting crypt passage
    // North-East Inquisition Hall
    carveRect(64, 18, 82, 33, 'citadel_floor');
    carveRect(53, 23, 65, 27, 'citadel_floor');
    carveRect(71, 32, 75, 40, 'citadel_floor'); // East connecting crypt passage

    // Northern High Altar of the Inquisition (x: 24..64, y: 4..17)
    carveRect(24, 4, 64, 17, 'citadel_floor');
    carveRect(26, 6, 29, 15, 'lava_crack');
    carveRect(59, 6, 62, 15, 'lava_crack');
    setTile(44, 5, 'stairs_up');

    // Cathedral atmosphere props
    addProp(44, 55, 'ruin_arch', 1.25);
    addProp(44, 17, 'ruin_arch', 1.3);
    addProp(38, 17, 'serpent_pillar', 1.05);
    addProp(50, 17, 'serpent_pillar', 1.05, true);
    addProp(38, 35, 'gargoyle_statue', 1.0);
    addProp(50, 35, 'gargoyle_statue', 1.0, true);
    for (const [bx, by] of [
      [36, 25], [52, 25], [36, 39], [52, 39], [36, 52], [52, 52],
      [10, 21], [20, 21], [10, 51], [20, 51],
      [68, 21], [78, 21], [68, 51], [78, 51],
      [32, 8], [56, 8], [32, 14], [56, 14],
    ]) {
      addBrazier(bx, by);
    }

    // Candle altars in the Cathedral
    dungeonProps.push(
      { id: `altar_f3_1`, kind: 'candle_altar', x: 35 * TS + 16, y: 9 * TS + 16, label: 'Krvavý oltář Inkvizice', used: true },
      { id: `altar_f3_2`, kind: 'candle_altar', x: 53 * TS + 16, y: 9 * TS + 16, label: 'Krvavý oltář Inkvizice', used: true }
    );

    // Floor traps in transepts & connecting crypt passages
    addTrap(28, 45, 0.0); addTrap(28, 47, 1.3);
    addTrap(60, 45, 0.2); addTrap(60, 47, 1.5);
    addTrap(28, 24, 0.4); addTrap(28, 26, 1.7);
    addTrap(60, 24, 0.6); addTrap(60, 26, 1.9);
    addTrap(15, 36, 0.0); addTrap(73, 36, 1.2);
    addTrap(43, 19, 0.3); addTrap(45, 19, 1.6);

    // 4 Vault Chests + 3 Sarcophagi
    addChest('sw', 9, 51, 'Relikviář jihozápadní kostnice');
    addChest('se', 79, 51, 'Krypta padlých inkvizitorů');
    addChest('nw', 9, 21, 'Archiv zakázaných grimoárů');
    addChest('ne', 79, 21, 'Pokladnice Žneců duší');
    addSarcophagus('w', 15, 45);
    addSarcophagus('e', 73, 45);
    addSarcophagus('n', 30, 11);

    // Massive Floor 3 Garrison (28 fierce defenders + Grand Inquisitor Warden)
    const f3Spawns: [EnemyKind, number, number][] = [
      // Grand Nave
      ['soul_reaper', 40, 48], ['soul_reaper', 48, 48],
      ['dusk_inquisitor', 44, 42], ['blood_templar', 39, 36], ['blood_templar', 49, 36],
      ['dusk_lich', 44, 30], ['soul_reaper', 39, 24], ['soul_reaper', 49, 24],
      // SW Chapel
      ['dusk_inquisitor', 15, 47], ['soul_reaper', 11, 44], ['wraith', 18, 50], ['blood_templar', 14, 51],
      // SE Chapel
      ['dusk_inquisitor', 73, 47], ['soul_reaper', 77, 44], ['wraith', 70, 50], ['blood_templar', 74, 51],
      // NW Hall
      ['dusk_lich', 15, 25], ['soul_reaper', 10, 28], ['crimson_executioner', 19, 23], ['dusk_inquisitor', 14, 21],
      // NE Hall
      ['dusk_lich', 73, 25], ['soul_reaper', 78, 28], ['crimson_executioner', 69, 23], ['dusk_inquisitor', 74, 21],
      // High Altar Guard
      ['dusk_inquisitor', 36, 12], ['dusk_inquisitor', 52, 12],
      ['soul_reaper', 38, 8], ['soul_reaper', 50, 8],
    ];
    f3Spawns.forEach(([k, gx, gy]) => addEnemy(k, gx, gy));

    // Floor 3 Warden
    addEnemy('dusk_inquisitor', 44, 10, {
      isChampion: true,
      isFloorWarden: true,
      customName: meta.wardenName,
    });
  } else if (f === 4) {
    // FLOOR 4: Bašta Propastné gardy — Massive Double-Ring Fortress Gauntlet & Wyvern/Seraph Wings!
    // Outer Lava Ring
    carveRect(17, 16, 71, 54, 'lava');
    // Outer Battlement Ring (walkable obsidian rampart corridor!)
    carveRect(6, 14, 82, 54, 'citadel_floor');
    carveRect(16, 22, 72, 46, 'lava');
    // Inner Fortress War Courtyard (x: 24..64, y: 24..44)
    carveRect(24, 24, 64, 44, 'citadel_floor');
    carveRect(25, 25, 63, 26, 'lava_crack');
    carveRect(25, 42, 63, 43, 'lava_crack');

    // Four Fortified Causeways piercing the Inner Lava Ring
    carveRect(41, 43, 47, 57, 'citadel_floor'); // South Gate
    carveRect(42, 6, 46, 57, 'carpet');
    carveRect(41, 15, 47, 25, 'citadel_floor'); // North Gate
    carveRect(14, 32, 25, 36, 'citadel_floor'); // West Gate
    carveRect(63, 32, 74, 36, 'citadel_floor'); // East Gate

    // Northern Royal Guard Citadel (x: 20..68, y: 4..16)
    carveRect(20, 4, 68, 16, 'citadel_floor');
    carveRect(21, 5, 24, 15, 'lava_crack');
    carveRect(64, 5, 67, 15, 'lava_crack');
    setTile(44, 5, 'stairs_up');

    // Inner Courtyard defensive bastions
    for (const [px, py] of [[32, 29], [56, 29], [32, 39], [56, 39], [40, 34], [48, 34]]) {
      setTile(px, py, 'wall_obsidian');
    }

    // Props & Braziers
    addProp(44, 54, 'ruin_arch', 1.3);
    addProp(44, 24, 'ruin_arch', 1.3);
    addProp(44, 16, 'ruin_arch', 1.3);
    addProp(37, 16, 'gargoyle_statue', 1.05);
    addProp(51, 16, 'gargoyle_statue', 1.05, true);
    addProp(37, 24, 'serpent_pillar', 1.05);
    addProp(51, 24, 'serpent_pillar', 1.05, true);
    for (const [bx, by] of [
      [10, 18], [10, 34], [10, 50],
      [78, 18], [78, 34], [78, 50],
      [27, 27], [61, 27], [27, 41], [61, 41],
      [28, 8], [60, 8], [36, 13], [52, 13],
    ]) {
      addBrazier(bx, by);
    }

    // Heavy gauntlet spike traps
    addTrap(42, 48, 0.0); addTrap(46, 48, 1.2);
    addTrap(42, 20, 0.2); addTrap(46, 20, 1.4);
    addTrap(19, 33, 0.0); addTrap(19, 35, 1.3);
    addTrap(69, 33, 0.3); addTrap(69, 35, 1.6);
    addTrap(10, 26, 0.5); addTrap(78, 26, 1.7);

    // 4 Tier-4 Royal Guard Vaults + Sarcophagi
    addChest('nw', 9, 17, 'Hnízdní poklad wyvernů');
    addChest('ne', 79, 17, 'Zbrojnice padlých serafínů');
    addChest('sw', 9, 51, 'Válečná pokladnice gardy');
    addChest('se', 79, 51, 'Krvavý trezor bašty');
    addSarcophagus('w', 28, 34);
    addSarcophagus('e', 60, 34);

    // Massive Floor 4 Royal Guard Garrison (32 fierce elite defenders + Captain Valerius!)
    const f4Spawns: [EnemyKind, number, number][] = [
      // South Battlement
      ['abyssal_knight', 38, 50], ['abyssal_knight', 50, 50],
      ['obsidian_sentinel', 26, 50], ['obsidian_sentinel', 62, 50],
      // West Battlement (Wyvern Roost)
      ['ash_wyvern', 11, 44], ['ash_wyvern', 11, 22], ['crimson_executioner', 11, 34],
      ['void_seraph', 11, 18], ['blood_templar', 11, 49], ['soul_reaper', 18, 18],
      // East Battlement (Seraph Wing)
      ['void_seraph', 77, 44], ['void_seraph', 77, 22], ['ash_colossus', 77, 34],
      ['ash_wyvern', 77, 18], ['blood_templar', 77, 49], ['soul_reaper', 70, 18],
      // Inner Fortress War Courtyard
      ['abyssal_knight', 36, 38], ['abyssal_knight', 52, 38],
      ['void_seraph', 36, 30], ['void_seraph', 52, 30],
      ['ash_colossus', 44, 34], ['dusk_inquisitor', 29, 31], ['dusk_inquisitor', 59, 31],
      ['soul_reaper', 29, 38], ['soul_reaper', 59, 38], ['crimson_executioner', 44, 28],
      // Northern Royal Guard Sanctum
      ['abyssal_knight', 34, 11], ['abyssal_knight', 54, 11],
      ['void_seraph', 38, 8], ['void_seraph', 50, 8],
      ['dusk_inquisitor', 29, 12], ['dusk_inquisitor', 59, 12],
    ];
    f4Spawns.forEach(([k, gx, gy]) => addEnemy(k, gx, gy));

    // Floor 4 Warden — Captain of the Abyssal Guard!
    addEnemy('abyssal_knight', 44, 9, {
      isChampion: true,
      isFloorWarden: true,
      customName: meta.wardenName,
    });
  } else {
    // =========================================================================
    // FLOOR 5: TRŮNNÍ SÍŇ PÁNA ZLA MALAKORA — COLOSSAL FINAL BOSS CATHEDRAL!
    // =========================================================================
    // Sea of glowing magma surrounding the Ceremonial Bridge and Throne Island
    carveRect(4, 4, 84, 56, 'lava');

    // Long Ceremonial Crimson Bridge across the Molten Sea (x: 40..48, y: 36..57)
    carveRect(40, 36, 48, 57, 'citadel_floor');
    carveRect(42, 12, 46, 57, 'carpet');

    // West & East Honor Guard Antechambers flanking the bridge (connected at y: 45..49)
    carveRect(12, 40, 29, 53, 'citadel_floor');
    carveRect(28, 45, 41, 49, 'citadel_floor');
    carveRect(59, 40, 76, 53, 'citadel_floor');
    carveRect(47, 45, 60, 49, 'citadel_floor');

    // COLOSSAL OCTAGONAL THRONE ARENA OF MALAKOR (x: 16..72, y: 6..37)
    carveRect(18, 8, 70, 35, 'citadel_floor');
    carveRect(24, 5, 64, 37, 'citadel_floor');
    // Volcanic magma-cracked outer ceremonial ring inside the Throne Arena
    carveRect(20, 10, 68, 11, 'lava_crack');
    carveRect(20, 33, 68, 34, 'lava_crack');
    carveRect(20, 10, 21, 34, 'lava_crack');
    carveRect(67, 10, 68, 34, 'lava_crack');
    // Grand crimson carpet cross converging on Malakor's Obsidian Throne!
    carveRect(42, 8, 46, 36, 'carpet');
    carveRect(24, 20, 64, 23, 'carpet');

    // 8 Ancient Tactical Pillars around the Throne Arena for dodging Malakor's barrages
    for (const [px, py] of [
      [30, 14], [58, 14],
      [25, 22], [63, 22],
      [30, 29], [58, 29],
      [37, 13], [51, 13],
    ]) {
      setTile(px, py, 'wall_obsidian');
    }

    // Monumental Props, Braziers, Statues & Candle Altars
    addProp(44, 55, 'ruin_arch', 1.35);
    addProp(44, 37, 'ruin_arch', 1.4);
    addProp(38, 37, 'gargoyle_statue', 1.15);
    addProp(50, 37, 'gargoyle_statue', 1.15, true);
    addProp(38, 11, 'gargoyle_statue', 1.15);
    addProp(50, 11, 'gargoyle_statue', 1.15, true);
    addProp(39, 44, 'serpent_pillar', 1.1);
    addProp(49, 44, 'serpent_pillar', 1.1, true);
    for (const [bx, by] of [
      [40, 52], [48, 52], [40, 41], [48, 41],
      [16, 43], [16, 50], [72, 43], [72, 50],
      [23, 12], [65, 12], [23, 31], [65, 31],
      [34, 9], [54, 9], [34, 34], [54, 34],
    ]) {
      addBrazier(bx, by, 'brazier_tall', 1.12);
    }

    dungeonProps.push(
      { id: `altar_malakor_l`, kind: 'candle_altar', x: 35 * TS + 16, y: 10 * TS + 16, label: 'Oltář Pána zla', used: true },
      { id: `altar_malakor_r`, kind: 'candle_altar', x: 53 * TS + 16, y: 10 * TS + 16, label: 'Oltář Pána zla', used: true }
    );

    // Bridge traps
    addTrap(42, 50, 0.0); addTrap(46, 50, 1.2);
    addTrap(42, 41, 0.4); addTrap(46, 41, 1.6);

    // 3 Sovereign Endgame Treasury Chests behind Malakor's Throne + 2 Side Antechamber Chests!
    addChest('w', 15, 47, 'Pokladnice levého křídla trůnu');
    addChest('e', 73, 47, 'Pokladnice pravého křídla trůnu');
    addChest('throne_l', 39, 6.5, 'Královský trezor Přítmí I');
    addChest('throne_c', 44, 6.5, 'Korunní poklad Pána zla Malakora');
    addChest('throne_r', 49, 6.5, 'Královský trezor Přítmí II');
    addSarcophagus('w', 23, 42);
    addSarcophagus('e', 65, 42);

    // Elite Honor Guard along the Bridge, Side Wings & Throne Perimeter (18 elite guards!)
    const f5Guards: [EnemyKind, number, number][] = [
      // Ceremonial Bridge Gauntlet
      ['abyssal_knight', 42, 47], ['abyssal_knight', 46, 47],
      ['void_seraph', 42, 39], ['void_seraph', 46, 39],
      // West Honor Guard Wing
      ['ash_colossus', 21, 47], ['blood_templar', 18, 43], ['dusk_inquisitor', 18, 50],
      ['soul_reaper', 25, 47], ['abyssal_knight', 24, 50],
      // East Honor Guard Wing
      ['ash_colossus', 67, 47], ['blood_templar', 70, 43], ['dusk_inquisitor', 70, 50],
      ['soul_reaper', 63, 47], ['abyssal_knight', 64, 50],
      // Throne Arena Outer Perimeter Honor Guard
      ['abyssal_knight', 32, 26], ['abyssal_knight', 56, 26],
      ['void_seraph', 32, 17], ['void_seraph', 56, 17],
    ];
    f5Guards.forEach(([k, gx, gy]) => addEnemy(k, gx, gy));

    // FINAL BOSS — PÁN ZLA MALAKOR AT THE HEART OF THE THRONE CATHEDRAL!
    const malakor = helpers.makeEnemy(`dboss_${def.id}`, 'boss_malakor', 44 * TS + 16, 18 * TS + 16, {
      isChampion: false,
    });
    malakor.aggroRange = 460;
    enemies.push(malakor);
  }

  // Rare Endgame Resource Veins on every floor
  resources.push(
    {
      id: `cres_f${f}_1`,
      kind: 'crystal',
      name: 'Krvavý arkánní krystal',
      x: 41 * TS + 16,
      y: 62.5 * TS + 16,
      biome: 'citadel',
      itemDefId: 'mat_crystal',
      amountMin: 3,
      amountMax: 5,
      harvestTime: 0.9,
      respawnTimer: 0,
      maxRespawn: 45,
      iconIndex: 25,
    },
    {
      id: `cres_f${f}_2`,
      kind: 'mithril_ore',
      name: 'Žíla hvězdného mithrilu',
      x: 47 * TS + 16,
      y: 62.5 * TS + 16,
      biome: 'citadel',
      itemDefId: 'mat_mithril',
      amountMin: 2,
      amountMax: 4,
      harvestTime: 1.0,
      respawnTimer: 0,
      maxRespawn: 50,
      iconIndex: 24,
    }
  );

  // Portals (Stairs Down/Exit at south + Stairs Up to next floor at north for Floors 1..4)
  const portals: DungeonPortal[] = [];
  if (f === 1) {
    portals.push({
      id: `exit_${def.id}`,
      kind: 'exit',
      dungeon: def,
      x: 44 * TS + 16,
      y: 63 * TS + 16,
      label: `Opustit Citadelu zpět na povrch`,
      color: '#38bdf8',
    });
  } else {
    portals.push({
      id: `prev_${def.id}_f${f}`,
      kind: 'floor_prev',
      dungeon: def,
      targetFloor: f - 1,
      x: 44 * TS + 16,
      y: 63 * TS + 16,
      label: `Schody zpět do ${f - 1}. patra (${MALAKOR_CITADEL_FLOORS[f - 2].name})`,
      color: '#38bdf8',
    });
  }

  if (f < 5) {
    portals.push({
      id: `next_${def.id}_f${f}`,
      kind: 'floor_next',
      dungeon: def,
      targetFloor: f + 1,
      x: nextPortalTx * TS + 16,
      y: nextPortalTy * TS + 16,
      label: `Postoupit do ${f + 1}. patra: ${MALAKOR_CITADEL_FLOORS[f].name}`,
      color: f === 4 ? '#ef4444' : '#f59e0b',
    });
  } else {
    // Emergency return portal to surface near Throne back (for convenience after slaying Malakor!)
    portals.push({
      id: `exit_throne_${def.id}`,
      kind: 'exit',
      dungeon: def,
      x: 44 * TS + 16,
      y: 8.5 * TS + 16,
      label: 'Portál vítězství — Návrat na povrch',
      color: '#fbbf24',
    });
  }

  // Realm 2 (5×) / Realm 3 (10×) scaling (keeps Malakor strictly above his guards!)
  if (worldIndex > 0) {
    const hpScale = worldIndex === 1 ? 5.0 : 10.0;
    const dmgScale = worldIndex === 1 ? 3.2 : 6.0;
    for (const en of enemies) {
      en.level += worldIndex === 1 ? 35 : 75;
      en.maxHp = Math.round(en.maxHp * hpScale);
      en.hp = en.maxHp;
      en.dmg = Math.round(en.dmg * dmgScale);
      en.xpReward = Math.round((en.xpReward ?? 100) * (worldIndex === 1 ? 3.2 : 6.5));
      en.attackChance = Math.round((en.attackChance ?? 65) + worldIndex * 12);
    }
  }

  const world: GameWorld = {
    width: DW,
    height: DH,
    worldIndex,
    isDungeon: true,
    dungeonDef: def,
    dungeonFloor: f,
    dungeonTotalFloors: 5,
    dungeonFloorName: `Patro ${f}/5 — ${meta.name}`,
    getTile: (tx, ty) => (tx < 0 || ty < 0 || tx >= DW || ty >= DH ? 'wall_obsidian' : tiles[ty * DW + tx]),
    getBiome: () => 'citadel',
    getVariant: (tx, ty) => (tx < 0 || ty < 0 || tx >= DW || ty >= DH ? 0 : variants[ty * DW + tx]),
    buildings: [],
    props,
    dungeonProps,
    interiorFurniture: [],
    spikeTraps,
    npcs: [],
    signposts: [],
    resources,
    chests,
    enemies,
    portals,
    realmPortals: [],
    torches,
    ambientLandmarks: [],
    chunks: new Map(),
    staticProps: [],
    staticTorches: [],
    activeChunkCenterKey: '',
    dungeonTiles: tiles,
    dungeonVariants: variants,
  };

  return { world, spawnX, spawnY, returnFromNextX, returnFromNextY };
}
