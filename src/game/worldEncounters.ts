import {
  BiomeId,
  EnemyEntity,
  EnemyKind,
  TileKind,
  WorldBuilding,
  WorldChest,
  WorldInteractableProp,
  WorldProp,
  WorldPropKind,
} from './types';

export interface OverworldEncounterDef {
  id: string;
  name: string;
  kind: 'war_camp' | 'ghost_village';
  biome: BiomeId;
  tx: number;
  ty: number;
  pad: number;
  floor: TileKind;
  tier: 1 | 2 | 3 | 4;
  themeColor: string;
  loreId: string;
  loreLabel: string;
  chestLabel: string;
  levelBase: number;
  captainKind: EnemyKind;
  captainName: string;
  garrison: [EnemyKind, number, number][]; // relative tile offsets (dx, dy)
}

/**
 * 8 handcrafted, narrative-driven Overworld Locations:
 * - 4 Enemy War Camps & Supply Wagon Caravans (with wagons, tents, campfires, barricades & 10-12 soldiers each)
 * - 4 Abandoned Haunted Villages (with ruined cottages/manors, wells, gravestones, ghosts & undead + tragic ground letters!)
 */
export const OVERWORLD_ENCOUNTERS: OverworldEncounterDef[] = [
  // === 4 ENEMY WAR CAMPS & WAGON CARAVANS ===
  {
    id: 'camp_bandit_wagon',
    name: 'Tábor u Rozbitého vozu',
    kind: 'war_camp',
    biome: 'forest',
    tx: 966,
    ty: 1056,
    pad: 10,
    floor: 'dirt',
    tier: 1,
    themeColor: '#f59e0b',
    loreId: 'lore_camp_bandit_wagon',
    loreLabel: 'Rozkaz velitele lupičů (u vozu)',
    chestLabel: 'Lupičská zásobovací truhla',
    levelBase: 4,
    captainKind: 'bandit',
    captainName: 'Velitel lupičů Hynek',
    garrison: [
      ['bandit', -5, -3],
      ['bandit', -2, -5],
      ['bandit', 4, -4],
      ['bandit', 6, 1],
      ['bandit', -6, 3],
      ['goblin', -3, 5],
      ['goblin', 3, 5],
      ['goblin', 6, -3],
      ['wolf', -1, 6],
    ],
  },
  {
    id: 'camp_black_convoy',
    name: 'Černý konvoj Přítmí',
    kind: 'war_camp',
    biome: 'ruins',
    tx: 1086,
    ty: 982,
    pad: 11,
    floor: 'ruin_floor',
    tier: 2,
    themeColor: '#ef4444',
    loreId: 'lore_camp_black_convoy',
    loreLabel: 'Soupis zásilky Černého konvoje',
    chestLabel: 'Zapečetěná bedna Černého konvoje',
    levelBase: 14,
    captainKind: 'dark_knight',
    captainName: 'Kapitán konvoje Černohlav',
    garrison: [
      ['dark_knight', -6, -2],
      ['dark_knight', 6, -2],
      ['dark_knight', 0, 5],
      ['cultist', -5, 4],
      ['cultist', 5, 4],
      ['cultist', -3, -6],
      ['skeleton_archer', -7, -5],
      ['skeleton_archer', 7, -5],
      ['skeleton_archer', 3, 6],
      ['bandit', -2, 6],
    ],
  },
  {
    id: 'camp_siege_pass',
    name: 'Obléhací ležení v Podhůří',
    kind: 'war_camp',
    biome: 'caverns',
    tx: 932,
    ty: 866,
    pad: 11,
    floor: 'cavern_floor',
    tier: 3,
    themeColor: '#a855f7',
    loreId: 'lore_camp_siege_pass',
    loreLabel: 'Plán útoku na Podskalí',
    chestLabel: 'Obléhací válečná truhla',
    levelBase: 26,
    captainKind: 'dark_knight',
    captainName: 'Obléhací důstojník Radek',
    garrison: [
      ['dark_knight', -6, -3],
      ['dark_knight', 6, -3],
      ['dark_knight', 0, 6],
      ['skeleton_archer', -7, 3],
      ['skeleton_archer', 7, 3],
      ['cultist', -4, 5],
      ['cultist', 4, 5],
      ['gargoyle', -5, -6],
      ['gargoyle', 5, -6],
      ['ruin_ogre', 2, -5],
    ],
  },
  {
    id: 'camp_red_guard',
    name: 'Tábor Rudé gardy (Předsunutá bašta)',
    kind: 'war_camp',
    biome: 'citadel',
    tx: 1218,
    ty: 992,
    pad: 12,
    floor: 'citadel_floor',
    tier: 4,
    themeColor: '#f43f5e',
    loreId: 'lore_camp_red_guard',
    loreLabel: 'Krvavá přísaha Rudé gardy',
    chestLabel: 'Válečný trezor Rudé gardy',
    levelBase: 44,
    captainKind: 'blood_templar',
    captainName: 'Polní maršál Rudé gardy',
    garrison: [
      ['blood_templar', -6, -2],
      ['blood_templar', 6, -2],
      ['blood_templar', 0, 6],
      ['obsidian_sentinel', -7, 3],
      ['obsidian_sentinel', 7, 3],
      ['obsidian_sentinel', -3, -6],
      ['crimson_executioner', 3, -6],
      ['crimson_executioner', -4, 5],
      ['dusk_inquisitor', 5, 5],
      ['dusk_inquisitor', -6, -6],
      ['hellhound', 7, -5],
    ],
  },

  // === 4 ABANDONED HAUNTED VILLAGES (GHOSTS, RUINED COTTAGES & TRAGIC LETTERS) ===
  {
    id: 'village_mlzna',
    name: 'Prokletá osada Mlžná Zátoka',
    kind: 'ghost_village',
    biome: 'forest',
    tx: 930,
    ty: 974,
    pad: 11,
    floor: 'grave_stone',
    tier: 2,
    themeColor: '#38bdf8',
    loreId: 'lore_ghost_mlzna',
    loreLabel: 'Zvlhlý dopis mlynářky Kláry',
    chestLabel: 'Zapuštěný relikviář Mlžné Zátoky',
    levelBase: 7,
    captainKind: 'wraith',
    captainName: 'Přízrak mlynářky z Mlžné Zátoky',
    garrison: [
      ['wraith', -6, 1],
      ['wraith', 6, 1],
      ['wraith', -3, 6],
      ['wraith', 4, 6],
      ['wraith', 0, -6],
      ['skeleton', -7, -4],
      ['skeleton', 7, -4],
      ['cultist', 2, 3],
    ],
  },
  {
    id: 'village_popeliste',
    name: 'Opuštěná vesnice Spálené Popeliště',
    kind: 'ghost_village',
    biome: 'ruins',
    tx: 1054,
    ty: 952,
    pad: 12,
    floor: 'ruin_floor',
    tier: 2,
    themeColor: '#67e8f9',
    loreId: 'lore_ghost_popeliste',
    loreLabel: 'Ohořelý deník rychtáře Jakuba',
    chestLabel: 'Ukrytá truhla rychtáře z Popeliště',
    levelBase: 12,
    captainKind: 'wraith',
    captainName: 'Zbloudilý rychtář Popeliště',
    garrison: [
      ['wraith', -6, 2],
      ['wraith', 6, 2],
      ['wraith', -4, -6],
      ['wraith', 5, -6],
      ['skeleton', -7, 5],
      ['skeleton', 7, 5],
      ['skeleton', 0, 7],
      ['skeleton_archer', -3, 5],
      ['skeleton_archer', 3, 5],
    ],
  },
  {
    id: 'village_ticha',
    name: 'Tichá Osada u Starého mostu',
    kind: 'ghost_village',
    biome: 'ruins',
    tx: 1106,
    ty: 1086,
    pad: 12,
    floor: 'ruin_floor',
    tier: 2,
    themeColor: '#94a3b8',
    loreId: 'lore_ghost_ticha',
    loreLabel: 'Roztržená kronika písaře Oldřicha',
    chestLabel: 'Cechovní truhla Tiché Osady',
    levelBase: 18,
    captainKind: 'wraith',
    captainName: 'Prokletý správce Tiché Osady',
    garrison: [
      ['wraith', -6, 0],
      ['wraith', 6, 0],
      ['wraith', -4, 6],
      ['wraith', 4, 6],
      ['skeleton', -7, 4],
      ['skeleton', 7, 4],
      ['cultist', -3, -6],
      ['cultist', 3, -6],
      ['ruin_ogre', 0, 7],
    ],
  },
  {
    id: 'village_vresoviste',
    name: 'Zatracené Vřesoviště (Vesnice duchů)',
    kind: 'ghost_village',
    biome: 'citadel',
    tx: 1170,
    ty: 924,
    pad: 12,
    floor: 'grave_stone',
    tier: 3,
    themeColor: '#c084fc',
    loreId: 'lore_ghost_vresoviste',
    loreLabel: 'Zakrvácený pergamen seržanta Bořivoje',
    chestLabel: 'Pokladnice Zatraceného Vřesoviště',
    levelBase: 36,
    captainKind: 'soul_reaper',
    captainName: 'Přízrak seržanta Bořivoje',
    garrison: [
      ['soul_reaper', -6, 1],
      ['soul_reaper', 6, 1],
      ['soul_reaper', -4, 6],
      ['soul_reaper', 4, 6],
      ['wraith', -7, -4],
      ['wraith', 7, -4],
      ['wraith', 0, 7],
      ['dusk_lich', -3, -6],
      ['dusk_lich', 3, -6],
      ['dusk_inquisitor', 0, 4],
    ],
  },
];

interface EncounterHelpers {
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

export function buildOverworldEncounters(
  openedSet: Set<string>,
  worldIndex: number,
  helpers: EncounterHelpers
): {
  buildings: WorldBuilding[];
  props: WorldProp[];
  torches: { x: number; y: number; color: string; radius: number }[];
  chests: WorldChest[];
  enemies: EnemyEntity[];
  dungeonProps: WorldInteractableProp[];
  landmarks: { x: number; y: number; label: string; color: string }[];
} {
  const TS = helpers.tileSize;
  const buildings: WorldBuilding[] = [];
  const props: WorldProp[] = [];
  const torches: { x: number; y: number; color: string; radius: number }[] = [];
  const chests: WorldChest[] = [];
  const enemies: EnemyEntity[] = [];
  const dungeonProps: WorldInteractableProp[] = [];
  const landmarks: { x: number; y: number; label: string; color: string }[] = [];

  for (const enc of OVERWORLD_ENCOUNTERS) {
    const cx = enc.tx * TS + 16;
    const cy = enc.ty * TS + 16;

    landmarks.push({
      x: cx,
      y: cy,
      label: enc.name,
      color: enc.themeColor,
    });

    const addProp = (suffix: string, kind: WorldPropKind, dx: number, dy: number, scale = 1.0, flipX = false) => {
      const p = helpers.makeProp(`enc_${enc.id}_${suffix}`, kind, (enc.tx + dx) * TS + 16, (enc.ty + dy) * TS + 16, {
        scale,
        flipX,
      });
      props.push(p);
      if (p.lightColor && p.lightRadius) {
        torches.push({ x: p.x, y: p.y - p.drawH * 0.35, color: p.lightColor, radius: p.lightRadius });
      }
    };

    if (enc.kind === 'war_camp') {
      // Supply Wagons (vagony), War Tents, Central Campfire, Barrels, Crates & Wooden Palisades!
      addProp('wagon1', 'merchant_cart', -3.6, -1.8, 1.12, false);
      addProp('wagon2', 'merchant_cart', 3.8, -1.8, 1.12, true);
      if (enc.id === 'camp_black_convoy') {
        addProp('wagon3', 'merchant_cart', 0, -4.6, 1.14, false);
      }
      addProp('tent1', 'market_tent', -6.8, -4.8, 1.05, false);
      addProp('tent2', 'market_tent', 6.8, -4.8, 1.05, true);
      addProp('fire', 'campfire', 0, 0.2, 1.12);
      addProp('crates1', 'crates', -2.4, 2.6, 0.96);
      addProp('barrels1', 'barrels_cluster', 2.5, 2.6, 0.96);
      addProp('fence1', 'wood_fence', -7.2, 1.2, 1.0);
      addProp('fence2', 'wood_fence', 7.2, 1.2, 1.0, true);
      if (enc.biome === 'citadel' || enc.biome === 'ruins') {
        addProp('braz1', 'brazier_tall', -5.4, 5.2, 0.96);
        addProp('braz2', 'brazier_tall', 5.4, 5.2, 0.96);
      } else {
        addProp('fire2', 'campfire_pot', -4.2, 4.4, 0.92);
        addProp('lantern1', 'iron_lantern', 4.6, 4.4, 0.92);
      }

      // Ground Lore Letter lying right near the supply wagon & campfire!
      dungeonProps.push({
        id: `paper_${enc.id}`,
        kind: 'ground_paper',
        x: (enc.tx - 1.6) * TS + 16,
        y: (enc.ty + 1.8) * TS + 16,
        label: enc.loreLabel,
        sublabel: 'Přečíst nalezený dopis na zemi',
        used: false,
        loreId: enc.loreId,
      });

      // Supply Chest tucked behind the main war wagon
      const cid = `ch_${enc.id}`;
      chests.push({
        id: cid,
        x: (enc.tx + 0.2) * TS + 16,
        y: (enc.ty - 2.6) * TS + 16,
        biome: enc.biome,
        tier: enc.tier,
        opened: openedSet.has(cid),
        label: enc.chestLabel,
      });
    } else {
      // Abandoned Haunted Village: Ruined Cottages / Manor, Mossy Well, Gravestones, Dead Trees & Eerie Lanterns!
      const bY1 = (enc.ty - 4.2) * TS;
      buildings.push(
        {
          id: `bld_${enc.id}_ruin1`,
          name: `Zbořená chalupa (${enc.name})`,
          spriteKey: 'cottage_ruin',
          x: (enc.tx - 5.4) * TS,
          y: bY1,
          w: 126,
          h: 108,
          collisionBox: { x: (enc.tx - 5.4) * TS - 42, y: bY1 - 16, w: 84, h: 42 },
        },
        {
          id: `bld_${enc.id}_ruin2`,
          name: enc.id === 'village_ticha' ? 'Trosky panského sídla' : enc.id === 'village_vresoviste' ? 'Spálená hláska' : 'Opuštěná chýše',
          spriteKey: enc.id === 'village_ticha' ? 'manor_ruin' : enc.id === 'village_vresoviste' ? 'watchtower_ruin' : 'cottage_ruin',
          x: (enc.tx + 5.4) * TS,
          y: bY1,
          w: enc.id === 'village_ticha' ? 148 : 126,
          h: enc.id === 'village_vresoviste' ? 132 : 108,
          collisionBox: { x: (enc.tx + 5.4) * TS - 44, y: bY1 - 16, w: 88, h: 42 },
        }
      );

      // Village Square details: stone well, gravestones, cursed trees, broken fences
      addProp('well', 'cobble_well', 0, -0.4, 1.0);
      addProp('grave1', 'gravestone', -4.2, 2.2, 0.96);
      addProp('grave2', 'gravestone', -2.6, 3.1, 0.92);
      addProp('grave3', 'gravestone', 3.4, 2.6, 0.96);
      addProp('grave4', 'gravestone', 5.0, 2.0, 0.9);
      addProp('dead1', 'dead_cursed', -8.2, -1.6, 1.05);
      addProp('dead2', 'dead_cursed', 8.2, -1.6, 1.05, true);
      addProp('fence1', 'iron_fence', -5.4, 4.4, 0.96);
      addProp('fence2', 'iron_fence', 5.4, 4.4, 0.96);
      addProp('lantern1', 'iron_lantern', -1.8, -1.4, 0.94);
      addProp('lantern2', 'iron_lantern', 2.0, -1.4, 0.94);
      if (enc.biome === 'citadel' || enc.biome === 'ruins') {
        addProp('statue', 'broken_statue', 0, -5.2, 0.96);
      }

      // Ground Lore Letter lying on the haunted village square beside the well!
      dungeonProps.push({
        id: `paper_${enc.id}`,
        kind: 'ground_paper',
        x: (enc.tx + 1.8) * TS + 16,
        y: (enc.ty + 1.4) * TS + 16,
        label: enc.loreLabel,
        sublabel: 'Přečíst nalezený list na návsi',
        used: false,
        loreId: enc.loreId,
      });

      // Hidden Relic Chest among the ruined cottages
      const cid = `ch_${enc.id}`;
      chests.push({
        id: cid,
        x: (enc.tx - 0.2) * TS + 16,
        y: (enc.ty - 2.9) * TS + 16,
        biome: enc.biome,
        tier: enc.tier,
        opened: openedSet.has(cid),
        label: enc.chestLabel,
      });
    }

    // Spawn coordinated Camp/Village Captain (Elite Champion) + full 8-11 soldier/ghost garrison!
    const realmLvlBonus = worldIndex === 0 ? 0 : worldIndex === 1 ? 35 : 75;
    const realmHpScale = worldIndex === 0 ? 1 : worldIndex === 1 ? 5.0 : 10.0;
    const realmDmgScale = worldIndex === 0 ? 1 : worldIndex === 1 ? 3.2 : 6.0;

    const captain = helpers.makeEnemy(
      `enc_cap_${enc.id}`,
      enc.captainKind,
      (enc.tx + 0.5) * TS + 16,
      (enc.ty + 2.4) * TS + 16,
      { isChampion: true, customName: enc.captainName }
    );
    captain.level = enc.levelBase + 3 + realmLvlBonus;
    captain.maxHp = Math.round(captain.maxHp * (1 + enc.levelBase * 0.04) * realmHpScale);
    captain.hp = captain.maxHp;
    captain.dmg = Math.round(captain.dmg * (1 + enc.levelBase * 0.025) * realmDmgScale);
    captain.xpReward = Math.round((captain.xpReward ?? 120) * 1.9);
    captain.aggroRange = 310;
    enemies.push(captain);

    enc.garrison.forEach(([kind, dx, dy], idx) => {
      const en = helpers.makeEnemy(
        `enc_${enc.id}_m${idx}`,
        kind,
        (enc.tx + dx) * TS + 16,
        (enc.ty + dy) * TS + 16
      );
      en.level = Math.max(en.level, enc.levelBase + (idx % 3)) + realmLvlBonus;
      en.maxHp = Math.round(en.maxHp * (1 + Math.max(0, en.level - 5) * 0.028) * realmHpScale);
      en.hp = en.maxHp;
      en.dmg = Math.round(en.dmg * (1 + Math.max(0, en.level - 5) * 0.018) * realmDmgScale);
      en.xpReward = Math.round((en.xpReward ?? 50) * (1 + Math.max(0, en.level - 5) * 0.025));
      enemies.push(en);
    });
  }

  return { buildings, props, torches, chests, enemies, dungeonProps, landmarks };
}
