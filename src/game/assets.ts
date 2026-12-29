import { CharacterSpriteKey, EnemyKind, HeroClassId, WorldBuilding, WorldPropKind } from './types';

export const GENERATED_ASSETS = {
  titleKeyArt: '/src/assets/images/pritmi_title_keyart_1798146034286.jpg',
  heroClasses: '/src/assets/images/pritmi_hero_classes_1798146035369.jpg',
  enemiesBosses: '/src/assets/images/pritmi_enemies_bosses_1798146036327.jpg',
  biomesTileset: '/src/assets/images/pritmi_biomes_tileset_1798146038264.jpg',
  weaponsArmorIcons: '/src/assets/images/pritmi_weapons_armor_icons_1798146040168.jpg',
  buildingsVillage: '/src/assets/images/pritmi_buildings_village_1798146039236.jpg',
  treesFoliage: '/src/assets/images/pritmi_trees_foliage_1798215568620.jpg',
  worldProps: '/src/assets/images/pritmi_world_props_1798215569649.jpg',
  terrainDetails: '/src/assets/images/pritmi_terrain_details_1798215569926.jpg',
  dungeonWalls: '/src/assets/images/pritmi_dungeon_walls_1798217725927.jpg',
  dungeonFloors: '/src/assets/images/pritmi_dungeon_floors_1798217725955.jpg',
  dungeonProps: '/src/assets/images/pritmi_dungeon_props_1798217727688.jpg',
  terrainHd: '/src/assets/images/pritmi_terrain_hd_1798217728833.jpg',
  mountainStairs: '/src/assets/images/pritmi_mountain_stairs_1798232228594.jpg',
  abandonedBuildings: '/src/assets/images/pritmi_abandoned_buildings_1798232229626.jpg',
  interiorsAtlas: '/src/assets/images/pritmi_interiors_atlas_1798232230858.jpg',
  knightsVillagers: '/src/assets/images/pritmi_knights_villagers_1798232232794.jpg',
  opItems: '/src/assets/images/pritmi_op_items_1798232234077.jpg',
  lushTrees: '/src/assets/images/pritmi_lush_trees_atlas_1798233370958.jpg',
  farmDetails: '/src/assets/images/pritmi_farm_village_details_1798233373354.jpg',
  groundFlora: '/src/assets/images/pritmi_ground_flora_rocks_1798233374222.jpg',
  lushTerrain: '/src/assets/images/pritmi_lush_terrain_tiles_1798233372946.jpg',
  grandCastle: '/src/assets/images/pritmi_grand_castle_buildings_1798233680063.jpg',
  villageBuildingsExtra: '/src/assets/images/pritmi_village_buildings_extra_1798233682142.jpg',
  fencesWalls: '/src/assets/images/pritmi_fences_walls_structures_1798233681360.jpg',
  mountainBiomePack: '/src/assets/images/pritmi_mountain_biome_pack_1798233683986.jpg',
  worldCharactersExtra: '/src/assets/images/pritmi_world_characters_extra_1798233685120.jpg',
  ruinsPropsExtra: '/src/assets/images/pritmi_ruins_props_extra_1798233683851.jpg',
  atOverworldTerrain: '/src/assets/images/at_overworld_terrain_1798234866716.jpg',
  atCaveWallsFloors: '/src/assets/images/at_cave_walls_floors_1798234868244.jpg',
  atCaveSettlementProps: '/src/assets/images/at_cave_settlement_props_1798234868382.jpg',
  enemiesExtra: '/src/assets/images/pritmi_enemies_extra_1798284798773.jpg',
  armorExtraIcons: '/src/assets/images/pritmi_armor_extra_icons_1798284798663.jpg',
  enemiesWilds: '/src/assets/images/pritmi_enemies_wilds_1798285487648.jpg',
  enemiesAbyss: '/src/assets/images/pritmi_enemies_abyss_1798285488508.jpg',
  weaponsMagicIcons: '/src/assets/images/pritmi_weapons_magic_icons_1798285490999.jpg',
  citadelGuardians: '/src/assets/images/pritmi_citadel_guardians_1798286196456.jpg',
  materialsOresIcons: '/src/assets/images/pritmi_materials_ores_icons_1798457261811.jpg',
  materialsNatureIcons: '/src/assets/images/pritmi_materials_nature_icons_1798457264774.jpg',
  consumablesFoodIcons: '/src/assets/images/pritmi_consumables_food_icons_1798457267140.jpg',
  armorHelmetsIcons: '/src/assets/images/pritmi_armor_helmets_icons_1798457269222.jpg',
  armorSetsIcons: '/src/assets/images/pritmi_armor_sets_icons_1798457270172.jpg',
} as const;

export type ItemIconBankKey =
  | 'iconsImg'
  | 'opItemsImg'
  | 'armorExtraIconsImg'
  | 'weaponsMagicIconsImg'
  | 'materialsOresIconsImg'
  | 'materialsNatureIconsImg'
  | 'consumablesFoodIconsImg'
  | 'armorHelmetsIconsImg'
  | 'armorSetsIconsImg';

export interface ResolvedItemIconSheet {
  url: string;
  bankKey: ItemIconBankKey;
  grid: 4 | 6;
  col: number;
  row: number;
  scale: number;
}

export function resolveItemIconSheet(iconIndex: number): ResolvedItemIconSheet {
  const make4 = (url: string, bankKey: ItemIconBankKey, base: number, scale = 1.04): ResolvedItemIconSheet => {
    const idx = Math.max(0, Math.min(15, iconIndex - base));
    return { url, bankKey, grid: 4, col: idx % 4, row: Math.floor(idx / 4), scale };
  };
  if (iconIndex >= 320) return make4(GENERATED_ASSETS.armorSetsIcons, 'armorSetsIconsImg', 320, 1.04);
  if (iconIndex >= 300) return make4(GENERATED_ASSETS.armorHelmetsIcons, 'armorHelmetsIconsImg', 300, 1.04);
  if (iconIndex >= 280) return make4(GENERATED_ASSETS.consumablesFoodIcons, 'consumablesFoodIconsImg', 280, 1.04);
  if (iconIndex >= 260) return make4(GENERATED_ASSETS.materialsNatureIcons, 'materialsNatureIconsImg', 260, 1.04);
  if (iconIndex >= 240) return make4(GENERATED_ASSETS.materialsOresIcons, 'materialsOresIconsImg', 240, 1.04);
  if (iconIndex >= 220) return make4(GENERATED_ASSETS.weaponsMagicIcons, 'weaponsMagicIconsImg', 220, 1.03);
  if (iconIndex >= 200) return make4(GENERATED_ASSETS.armorExtraIcons, 'armorExtraIconsImg', 200, 1.04);
  if (iconIndex >= 100) return make4(GENERATED_ASSETS.opItems, 'opItemsImg', 100, 1.06);
  const safeIdx = Math.max(0, Math.min(35, iconIndex));
  return {
    url: GENERATED_ASSETS.weaponsArmorIcons,
    bankKey: 'iconsImg',
    grid: 6,
    col: safeIdx % 6,
    row: Math.floor(safeIdx / 6),
    scale: 1.18,
  };
}

export interface SpriteRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type ExtractedDungeonPropKey =
  | 'chest_closed'
  | 'chest_open'
  | 'lore_tablet'
  | 'healing_fountain'
  | 'sarcophagus'
  | 'spike_trap'
  | 'candle_altar'
  | 'vault_gate';

export type ExtractedInteriorPropKey =
  | 'bar_counter'
  | 'bookshelf'
  | 'fireplace'
  | 'bed';

export interface LoadedSpriteBank {
  ready: boolean;
  heroFrames: Record<HeroClassId, { right: HTMLCanvasElement[]; left: HTMLCanvasElement[] }>;
  enemies: Record<EnemyKind, { right: HTMLCanvasElement; left: HTMLCanvasElement }>;
  buildings: Record<WorldBuilding['spriteKey'], HTMLCanvasElement>;
  props: Record<WorldPropKind, { right: HTMLCanvasElement; left: HTMLCanvasElement }>;
  dungeonProps: Record<ExtractedDungeonPropKey, HTMLCanvasElement>;
  interiorProps: Record<ExtractedInteriorPropKey, HTMLCanvasElement>;
  characters: Record<CharacterSpriteKey, { right: HTMLCanvasElement; left: HTMLCanvasElement }>;
  tilesetImg: HTMLImageElement | null;
  terrainImg: HTMLImageElement | null;
  terrainHdImg: HTMLImageElement | null;
  dungeonWallsImg: HTMLImageElement | null;
  dungeonFloorsImg: HTMLImageElement | null;
  mountainStairsImg: HTMLImageElement | null;
  interiorsImg: HTMLImageElement | null;
  lushTerrainImg: HTMLImageElement | null;
  mountainBiomeImg: HTMLImageElement | null;
  atOverworldImg: HTMLImageElement | null;
  atCaveImg: HTMLImageElement | null;
  iconsImg: HTMLImageElement | null;
  opItemsImg: HTMLImageElement | null;
  armorExtraIconsImg: HTMLImageElement | null;
  weaponsMagicIconsImg: HTMLImageElement | null;
  materialsOresIconsImg: HTMLImageElement | null;
  materialsNatureIconsImg: HTMLImageElement | null;
  consumablesFoodIconsImg: HTMLImageElement | null;
  armorHelmetsIconsImg: HTMLImageElement | null;
  armorSetsIconsImg: HTMLImageElement | null;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

/**
 * Extracts a rectangular region from a generated sprite sheet and removes its solid
 * background using an edge-connected flood-fill chroma key so sprites render cleanly
 * with crisp transparent silhouettes on top-down terrain.
 */
function extractTransparentSprite(
  img: HTMLImageElement,
  nx: number,
  ny: number,
  nw: number,
  nh: number,
  tolerance = 36,
  flipX = false
): HTMLCanvasElement {
  const sx = Math.floor(img.naturalWidth * nx);
  const sy = Math.floor(img.naturalHeight * ny);
  const sw = Math.max(1, Math.floor(img.naturalWidth * nw));
  const sh = Math.max(1, Math.floor(img.naturalHeight * nh));

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;
  if (flipX) {
    ctx.translate(sw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  if (flipX) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  try {
    const imageData = ctx.getImageData(0, 0, sw, sh);
    const data = imageData.data;

    // Sample corner pixel as background color reference
    const bgR = data[0];
    const bgG = data[1];
    const bgB = data[2];

    const visited = new Uint8Array(sw * sh);
    const queue = new Int32Array(sw * sh);
    let qHead = 0;
    let qTail = 0;

    const isBg = (idx: number) => {
      const p = idx * 4;
      const dr = Math.abs(data[p] - bgR);
      const dg = Math.abs(data[p + 1] - bgG);
      const db = Math.abs(data[p + 2] - bgB);
      return dr + dg + db <= tolerance * 2.2;
    };

    const push = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= sw || y >= sh) return;
      const idx = y * sw + x;
      if (visited[idx]) return;
      if (!isBg(idx)) return;
      visited[idx] = 1;
      queue[qTail++] = idx;
    };

    // Seed flood-fill from all 4 outer borders
    for (let x = 0; x < sw; x++) {
      push(x, 0);
      push(x, sh - 1);
    }
    for (let y = 0; y < sh; y++) {
      push(0, y);
      push(sw - 1, y);
    }

    while (qHead < qTail) {
      const idx = queue[qHead++];
      data[idx * 4 + 3] = 0;
      const cx = idx % sw;
      const cy = (idx - cx) / sw;
      push(cx + 1, cy);
      push(cx - 1, cy);
      push(cx, cy + 1);
      push(cx, cy - 1);
    }

    // Trim tight transparent margins for centered drawing
    let minX = sw;
    let minY = sh;
    let maxX = 0;
    let maxY = 0;
    let found = false;
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        if (data[(y * sw + x) * 4 + 3] > 20) {
          found = true;
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }

    ctx.putImageData(imageData, 0, 0);

    if (found && maxX > minX + 4 && maxY > minY + 4) {
      const pad = 2;
      const tx = Math.max(0, minX - pad);
      const ty = Math.max(0, minY - pad);
      const tw = Math.min(sw - tx, maxX - minX + 1 + pad * 2);
      const th = Math.min(sh - ty, maxY - minY + 1 + pad * 2);
      const trimmed = document.createElement('canvas');
      trimmed.width = tw;
      trimmed.height = th;
      const tctx = trimmed.getContext('2d');
      if (tctx) {
        tctx.imageSmoothingEnabled = false;
        tctx.drawImage(canvas, tx, ty, tw, th, 0, 0, tw, th);
        return trimmed;
      }
    }
  } catch {
    // Fallback if canvas tainted
  }

  return canvas;
}

/**
 * Extracts building with dark-moss ground tint removal so cottages blend over village grass/cobble.
 */
function extractBuildingSprite(
  img: HTMLImageElement,
  nx: number,
  ny: number,
  nw: number,
  nh: number
): HTMLCanvasElement {
  return extractTransparentSprite(img, nx, ny, nw, nh, 48, false);
}

/**
 * Specialized extractor for enemy sprites (especially dark wolves, spiders & knights)
 * on dark slate backgrounds. Uses tight edge flood-fill that stops immediately at dark
 * pixel-art outlines, lifts dark midtones slightly, and bakes a crisp 1px silhouette halo
 * so monsters remain unmistakably legible on grass, dirt, and mossy forest floors.
 */
function extractEnemySprite(
  img: HTMLImageElement,
  nx: number,
  ny: number,
  nw: number,
  nh: number,
  flipX = false,
  liftMidtones = 1.0,
  addHighlightRim = false
): HTMLCanvasElement {
  const sx = Math.floor(img.naturalWidth * nx);
  const sy = Math.floor(img.naturalHeight * ny);
  const sw = Math.max(1, Math.floor(img.naturalWidth * nw));
  const sh = Math.max(1, Math.floor(img.naturalHeight * nh));

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;
  if (flipX) {
    ctx.translate(sw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  if (flipX) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  try {
    const imageData = ctx.getImageData(0, 0, sw, sh);
    const data = imageData.data;

    // Average all 4 corners for accurate background slate RGB
    const corners = [
      0,
      (sw - 1) * 4,
      ((sh - 1) * sw) * 4,
      ((sh - 1) * sw + (sw - 1)) * 4,
    ];
    let bgR = 0;
    let bgG = 0;
    let bgB = 0;
    for (const p of corners) {
      bgR += data[p];
      bgG += data[p + 1];
      bgB += data[p + 2];
    }
    bgR /= 4;
    bgG /= 4;
    bgB /= 4;
    const bgLum = bgR * 0.299 + bgG * 0.587 + bgB * 0.114;
    const isMagentaBg = bgR > 175 && bgG < 90 && bgB > 175;

    const visited = new Uint8Array(sw * sh);
    const queue = new Int32Array(sw * sh);
    let qHead = 0;
    let qTail = 0;

    // Tight distance check for slate backgrounds OR clean chroma-key check for magenta sprite sheets!
    const isBg = (idx: number) => {
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      if (isMagentaBg) {
        // Pure magenta or JPEG-blended pink/violet background fringe (R & B both much higher than G)
        const magentaExcess = Math.min(r, b) - g;
        if (magentaExcess > 46 && r > 90 && b > 90) return true;
        const dr = Math.abs(r - bgR);
        const dg = Math.abs(g - bgG);
        const db = Math.abs(b - bgB);
        return dr + dg + db < 130;
      }
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      // Never erase dark pixel-art ink outlines or bright glowing eyes/armor
      if (lum < bgLum - 12 || lum > bgLum + 18) return false;
      const dr = Math.abs(r - bgR);
      const dg = Math.abs(g - bgG);
      const db = Math.abs(b - bgB);
      return dr <= 16 && dg <= 16 && db <= 16 && dr + dg + db <= 34;
    };

    const push = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= sw || y >= sh) return;
      const idx = y * sw + x;
      if (visited[idx]) return;
      if (!isBg(idx)) return;
      visited[idx] = 1;
      queue[qTail++] = idx;
    };

    for (let x = 0; x < sw; x++) {
      push(x, 0);
      push(x, sh - 1);
    }
    for (let y = 0; y < sh; y++) {
      push(0, y);
      push(sw - 1, y);
    }

    while (qHead < qTail) {
      const idx = queue[qHead++];
      data[idx * 4 + 3] = 0;
      const cx = idx % sw;
      const cy = (idx - cx) / sw;
      push(cx + 1, cy);
      push(cx - 1, cy);
      push(cx, cy + 1);
      push(cx, cy - 1);
    }

    // Despill & clean remaining magenta fringe pixels on magenta-keyed sprite sheets
    if (isMagentaBg) {
      for (let i = 0; i < sw * sh; i++) {
        const p = i * 4;
        if (data[p + 3] === 0) continue;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const magentaExcess = Math.min(r, b) - g;
        // Erase stray enclosed magenta holes (e.g., between legs/wings/weapons)
        if (magentaExcess > 72 && r > 140 && b > 140) {
          data[p + 3] = 0;
          continue;
        }
        // Neutralize pink/purple edge bleed adjacent to transparent pixels
        if (magentaExcess > 24 && b > r * 0.72) {
          const cx = i % sw;
          const cy = (i - cx) / sw;
          let touchesTrans = false;
          for (let oy = -1; oy <= 1 && !touchesTrans; oy++) {
            for (let ox = -1; ox <= 1; ox++) {
              const nx2 = cx + ox;
              const ny2 = cy + oy;
              if (nx2 >= 0 && ny2 >= 0 && nx2 < sw && ny2 < sh) {
                if (data[(ny2 * sw + nx2) * 4 + 3] === 0) {
                  touchesTrans = true;
                  break;
                }
              }
            }
          }
          if (touchesTrans) {
            if (magentaExcess > 38) {
              data[p + 3] = 0;
            } else {
              // Despill magenta tint into crisp dark charcoal outline
              const avg = Math.round((r + g * 2 + b) / 4);
              data[p] = Math.min(r, avg);
              data[p + 2] = Math.min(b, avg);
            }
          }
        }
      }
    }

    // Subtle midtone lift so dark wolves/spiders/knights stay clearly readable on dark forest terrain
    if (liftMidtones > 1.0) {
      for (let i = 0; i < sw * sh; i++) {
        const p = i * 4;
        if (data[p + 3] < 20) continue;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const lum = r * 0.299 + g * 0.587 + b * 0.114;
        // Preserve deep ink outline (<26) while lifting fur/armor midtones cleanly
        if (lum >= 26) {
          const boost = liftMidtones + (lum < 95 ? 0.16 : 0);
          // Slightly warm charcoal-blue wolf coat toward crisp silver-slate grey
          data[p] = Math.min(255, Math.round(r * boost + (addHighlightRim ? 14 : 6)));
          data[p + 1] = Math.min(255, Math.round(g * boost + (addHighlightRim ? 12 : 5)));
          data[p + 2] = Math.min(255, Math.round(b * boost + (addHighlightRim ? 8 : 4)));
        }
      }
    }

    // Subtle 1px crisp dark outer rim + faint top highlight rim for instant figure-ground pop
    if (addHighlightRim) {
      const alphaSnap = new Uint8Array(sw * sh);
      for (let i = 0; i < sw * sh; i++) alphaSnap[i] = data[i * 4 + 3];
      for (let y = 1; y < sh - 1; y++) {
        for (let x = 1; x < sw - 1; x++) {
          const idx = y * sw + x;
          if (alphaSnap[idx] >= 20) continue;
          const solidBelow = alphaSnap[(y + 1) * sw + x] > 180;
          const solidSide =
            alphaSnap[y * sw + (x - 1)] > 180 ||
            alphaSnap[y * sw + (x + 1)] > 180 ||
            alphaSnap[(y - 1) * sw + x] > 180;
          if (solidBelow) {
            const p = idx * 4;
            data[p] = 205;
            data[p + 1] = 215;
            data[p + 2] = 225;
            data[p + 3] = 115;
          } else if (solidSide) {
            const p = idx * 4;
            data[p] = 12;
            data[p + 1] = 15;
            data[p + 2] = 20;
            data[p + 3] = 175;
          }
        }
      }
    }

    ctx.putImageData(imageData, 0, 0);

    // Trim tight transparent margins for crisp centered rendering
    let minX = sw;
    let minY = sh;
    let maxX = 0;
    let maxY = 0;
    let found = false;
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        if (data[(y * sw + x) * 4 + 3] > 20) {
          found = true;
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (found && maxX > minX + 4 && maxY > minY + 4) {
      const pad = 2;
      const tx = Math.max(0, minX - pad);
      const ty = Math.max(0, minY - pad);
      const tw = Math.min(sw - tx, maxX - minX + 1 + pad * 2);
      const th = Math.min(sh - ty, maxY - minY + 1 + pad * 2);
      const trimmed = document.createElement('canvas');
      trimmed.width = tw;
      trimmed.height = th;
      const tctx = trimmed.getContext('2d');
      if (tctx) {
        tctx.imageSmoothingEnabled = false;
        tctx.drawImage(canvas, tx, ty, tw, th, 0, 0, tw, th);
        return trimmed;
      }
    }
  } catch {
    // Fallback if canvas tainted
  }

  return canvas;
}

let cachedBank: LoadedSpriteBank | null = null;
let loadPromise: Promise<LoadedSpriteBank> | null = null;

export function getLoadedSpriteBank(): LoadedSpriteBank | null {
  return cachedBank;
}

export function loadAllGameSprites(): Promise<LoadedSpriteBank> {
  if (cachedBank) return Promise.resolve(cachedBank);
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const [
      heroImg,
      enemyImg,
      tilesetImg,
      iconsImg,
      buildingImg,
      treesImg,
      propsImg,
      terrainImg,
      dungeonWallsImg,
      dungeonFloorsImg,
      dungeonPropsImg,
      terrainHdImg,
    ] = await Promise.all([
      loadImage(GENERATED_ASSETS.heroClasses).catch(() => null),
      loadImage(GENERATED_ASSETS.enemiesBosses).catch(() => null),
      loadImage(GENERATED_ASSETS.biomesTileset).catch(() => null),
      loadImage(GENERATED_ASSETS.weaponsArmorIcons).catch(() => null),
      loadImage(GENERATED_ASSETS.buildingsVillage).catch(() => null),
      loadImage(GENERATED_ASSETS.treesFoliage).catch(() => null),
      loadImage(GENERATED_ASSETS.worldProps).catch(() => null),
      loadImage(GENERATED_ASSETS.terrainDetails).catch(() => null),
      loadImage(GENERATED_ASSETS.dungeonWalls).catch(() => null),
      loadImage(GENERATED_ASSETS.dungeonFloors).catch(() => null),
      loadImage(GENERATED_ASSETS.dungeonProps).catch(() => null),
      loadImage(GENERATED_ASSETS.terrainHd).catch(() => null),
    ]);

    const emptyCanvas = () => {
      const c = document.createElement('canvas');
      c.width = 32;
      c.height = 32;
      return c;
    };

    const heroFrames: LoadedSpriteBank['heroFrames'] = {
      warrior: { right: [], left: [] },
      mage: { right: [], left: [] },
      archer: { right: [], left: [] },
    };

    // Hero sheet has 3 horizontal rows (warrior, mage, archer) and 9 frame slots across
    // Frame indices: 0=idle, 1=walk1, 2=walk2, 3=back, 4=attack1, 5=attack2, 6=cast/skill, 7=hurt, 8=dead
    if (heroImg) {
      const classRows: HeroClassId[] = ['warrior', 'mage', 'archer'];
      const rowBands: [number, number][] = [
        [0.03, 0.30],
        [0.36, 0.30],
        [0.69, 0.29],
      ];
      const colStarts = [0.005, 0.115, 0.215, 0.305, 0.405, 0.505, 0.615, 0.745, 0.865];
      const colWidths = [0.105, 0.095, 0.09, 0.095, 0.10, 0.105, 0.125, 0.115, 0.13];

      classRows.forEach((cls, rIdx) => {
        const [ry, rh] = rowBands[rIdx];
        for (let f = 0; f < 9; f++) {
          heroFrames[cls].right.push(
            extractTransparentSprite(heroImg, colStarts[f], ry, colWidths[f], rh, 34, false)
          );
          heroFrames[cls].left.push(
            extractTransparentSprite(heroImg, colStarts[f], ry, colWidths[f], rh, 34, true)
          );
        }
      });
    }

    const enemies = {} as LoadedSpriteBank['enemies'];
    const baseEnemyKinds = [
      'wolf',
      'goblin',
      'skeleton',
      'spider',
      'dark_knight',
      'boss_treant',
      'boss_golem',
      'boss_malakor',
    ] as const;
    const enemyRegions: Record<(typeof baseEnemyKinds)[number], [number, number, number, number]> = {
      wolf: [0.02, 0.05, 0.19, 0.30],
      goblin: [0.22, 0.05, 0.16, 0.30],
      skeleton: [0.42, 0.04, 0.16, 0.31],
      spider: [0.59, 0.05, 0.18, 0.30],
      dark_knight: [0.78, 0.03, 0.20, 0.32],
      boss_treant: [0.02, 0.38, 0.32, 0.58],
      boss_golem: [0.33, 0.38, 0.29, 0.58],
      boss_malakor: [0.61, 0.35, 0.37, 0.62],
    };

    baseEnemyKinds.forEach((k) => {
      if (enemyImg) {
        const [x, y, w, h] = enemyRegions[k];
        const lift = k === 'wolf' ? 1.48 : k === 'spider' ? 1.32 : k === 'dark_knight' ? 1.22 : k === 'boss_malakor' ? 1.16 : 1.08;
        const rim = k === 'wolf' || k === 'spider' || k === 'dark_knight';
        enemies[k] = {
          right: extractEnemySprite(enemyImg, x, y, w, h, false, lift, rim),
          left: extractEnemySprite(enemyImg, x, y, w, h, true, lift, rim),
        };
      } else {
        enemies[k] = { right: emptyCanvas(), left: emptyCanvas() };
      }
    });

    const [enemiesExtraImg, enemiesWildsImg, enemiesAbyssImg, citadelGuardiansImg] = await Promise.all([
      loadImage(GENERATED_ASSETS.enemiesExtra).catch(() => null),
      loadImage(GENERATED_ASSETS.enemiesWilds).catch(() => null),
      loadImage(GENERATED_ASSETS.enemiesAbyss).catch(() => null),
      loadImage(GENERATED_ASSETS.citadelGuardians).catch(() => null),
    ]);
    const extractEnemy4x2 = (
      img: HTMLImageElement | null,
      order: { kind: EnemyKind; lift: number; rim: boolean }[],
      crop?: { xPad: number; yTop: number; wFrac: number; hFrac: number }
    ) => {
      const xPad = crop?.xPad ?? 0.008;
      const yTop = crop?.yTop ?? 0.02;
      const wFrac = crop?.wFrac ?? 0.234;
      const hFrac = crop?.hFrac ?? 0.46;
      order.forEach(({ kind, lift, rim }, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        if (img) {
          enemies[kind] = {
            right: extractEnemySprite(img, col * 0.25 + xPad, row * 0.5 + yTop, wFrac, hFrac, false, lift, rim),
            left: extractEnemySprite(img, col * 0.25 + xPad, row * 0.5 + yTop, wFrac, hFrac, true, lift, rim),
          };
        } else {
          enemies[kind] = { right: emptyCanvas(), left: emptyCanvas() };
        }
      });
    };

    extractEnemy4x2(enemiesExtraImg, [
      { kind: 'caterpillar', lift: 1.08, rim: false },
      { kind: 'wild_boar', lift: 1.18, rim: true },
      { kind: 'moss_beetle', lift: 1.12, rim: true },
      { kind: 'crystal_slime', lift: 1.06, rim: false },
      { kind: 'bandit', lift: 1.16, rim: true },
      { kind: 'wraith', lift: 1.14, rim: false },
      { kind: 'cave_bat', lift: 1.24, rim: true },
      { kind: 'lava_imp', lift: 1.12, rim: true },
    ]);
    extractEnemy4x2(enemiesWildsImg, [
      { kind: 'forest_stag', lift: 1.14, rim: true },
      { kind: 'forest_bear', lift: 1.2, rim: true },
      { kind: 'giant_bee', lift: 1.06, rim: false },
      { kind: 'river_crab', lift: 1.08, rim: false },
      { kind: 'stone_turtle', lift: 1.12, rim: true },
      { kind: 'cultist', lift: 1.18, rim: true },
      { kind: 'venom_snake', lift: 1.1, rim: false },
      { kind: 'ruin_ogre', lift: 1.12, rim: true },
    ]);
    extractEnemy4x2(enemiesAbyssImg, [
      { kind: 'glow_moth', lift: 1.04, rim: false },
      { kind: 'magma_scarab', lift: 1.12, rim: true },
      { kind: 'gargoyle', lift: 1.18, rim: true },
      { kind: 'crystal_elemental', lift: 1.06, rim: false },
      { kind: 'skeleton_archer', lift: 1.12, rim: true },
      { kind: 'hellhound', lift: 1.18, rim: true },
      { kind: 'dusk_lich', lift: 1.15, rim: true },
      { kind: 'ash_wyvern', lift: 1.16, rim: true },
    ]);
    // Inset crop cleanly excludes the thin cell dividers and bottom text labels
    extractEnemy4x2(
      citadelGuardiansImg,
      [
        { kind: 'obsidian_sentinel', lift: 1.22, rim: true },
        { kind: 'blood_templar', lift: 1.18, rim: true },
        { kind: 'crimson_executioner', lift: 1.16, rim: true },
        { kind: 'ash_colossus', lift: 1.18, rim: true },
        { kind: 'dusk_inquisitor', lift: 1.18, rim: true },
        { kind: 'soul_reaper', lift: 1.2, rim: true },
        { kind: 'abyssal_knight', lift: 1.22, rim: true },
        { kind: 'void_seraph', lift: 1.18, rim: true },
      ],
      { xPad: 0.014, yTop: 0.016, wFrac: 0.222, hFrac: 0.415 }
    );

    // Synthesize distinct radiant Golden/Sapphire sprites for the Great Good Kingdom (Světlohrad) & Level 120 King Aurelius IV
    const makeRoyalVariant = (
      srcKind: EnemyKind,
      destKind: EnemyKind,
      tintHex: string,
      rimHex: string,
      crown = false
    ) => {
      const src = enemies[srcKind];
      if (!src) return;
      const recolor = (srcCanvas: HTMLCanvasElement): HTMLCanvasElement => {
        const w = srcCanvas.width || 64;
        const h = srcCanvas.height || 64;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const g = c.getContext('2d');
        if (!g) return c;
        g.drawImage(srcCanvas, 0, 0);
        // Apply bright royal metallic gold/ivory tint preserving alpha silhouette
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = tintHex;
        g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 0.24;
        g.drawImage(srcCanvas, 0, 0);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
        if (crown) {
          // Draw bright golden sovereign crown & sun halo on High King Aurelius IV
          const cx = w * 0.5;
          const cy = h * 0.14;
          g.fillStyle = '#fde047';
          g.strokeStyle = '#92400e';
          g.lineWidth = Math.max(1.5, w * 0.02);
          g.beginPath();
          g.moveTo(cx - w * 0.16, cy + h * 0.07);
          g.lineTo(cx - w * 0.14, cy - h * 0.05);
          g.lineTo(cx - w * 0.06, cy + h * 0.01);
          g.lineTo(cx, cy - h * 0.08);
          g.lineTo(cx + w * 0.06, cy + h * 0.01);
          g.lineTo(cx + w * 0.14, cy - h * 0.05);
          g.lineTo(cx + w * 0.16, cy + h * 0.07);
          g.closePath();
          g.fill();
          g.stroke();
        }
        // Subtle crisp royal rim highlight
        const out = document.createElement('canvas');
        out.width = w;
        out.height = h;
        const og = out.getContext('2d');
        if (!og) return c;
        og.shadowColor = rimHex;
        og.shadowBlur = crown ? 8 : 4;
        og.drawImage(c, 0, 0);
        og.shadowBlur = 0;
        og.drawImage(c, 0, 0);
        return out;
      };
      enemies[destKind] = {
        right: recolor(src.right),
        left: recolor(src.left),
      };
    };

    makeRoyalVariant('dark_knight', 'royal_guard', 'rgba(56, 189, 248, 0.42)', '#fde047', false);
    makeRoyalVariant('skeleton_archer', 'royal_crossbowman', 'rgba(250, 204, 21, 0.42)', '#38bdf8', false);
    makeRoyalVariant('blood_templar', 'sun_paladin', 'rgba(253, 224, 71, 0.52)', '#fef08a', false);
    makeRoyalVariant('boss_malakor', 'boss_aurelius', 'rgba(251, 191, 36, 0.56)', '#fef08a', true);
    makeRoyalVariant('boss_malakor', 'boss_aldemar', 'rgba(56, 189, 248, 0.56)', '#bae6fd', true);

    const buildings = {} as Pick<LoadedSpriteBank['buildings'], 'hall' | 'forge' | 'apothecary' | 'shrine' | 'tower' | 'stall' | 'gate'>;
    const buildingRegions: Record<'hall' | 'forge' | 'apothecary' | 'shrine' | 'tower' | 'stall' | 'gate', [number, number, number, number]> = {
      hall: [0.04, 0.02, 0.28, 0.42],
      forge: [0.37, 0.01, 0.29, 0.43],
      apothecary: [0.68, 0.02, 0.30, 0.42],
      shrine: [0.04, 0.47, 0.25, 0.46],
      tower: [0.32, 0.45, 0.15, 0.49],
      stall: [0.49, 0.54, 0.20, 0.38],
      gate: [0.69, 0.48, 0.29, 0.49],
    };

    (Object.keys(buildingRegions) as ('hall' | 'forge' | 'apothecary' | 'shrine' | 'tower' | 'stall' | 'gate')[]).forEach((k) => {
      if (buildingImg) {
        const [x, y, w, h] = buildingRegions[k];
        buildings[k] = extractBuildingSprite(buildingImg, x, y, w, h);
      } else {
        buildings[k] = emptyCanvas();
      }
    });

    // Extract 16 high-detail Y-sorted trees, foliage & world landmark props
    const props = {} as LoadedSpriteBank['props'];
    const treeRegions: { kind: WorldPropKind; r: [number, number, number, number]; tol: number }[] = [
      { kind: 'pine', r: [0.01, 0.02, 0.22, 0.47], tol: 24 },
      { kind: 'oak', r: [0.23, 0.01, 0.29, 0.48], tol: 24 },
      { kind: 'birch', r: [0.52, 0.03, 0.24, 0.46], tol: 24 },
      { kind: 'dead_tree', r: [0.76, 0.03, 0.23, 0.46], tol: 24 },
      { kind: 'bush', r: [0.02, 0.53, 0.22, 0.42], tol: 24 },
      { kind: 'mushrooms', r: [0.27, 0.53, 0.21, 0.42], tol: 20 },
      { kind: 'log', r: [0.51, 0.55, 0.24, 0.39], tol: 24 },
      { kind: 'clover_rocks', r: [0.76, 0.55, 0.22, 0.41], tol: 24 },
    ];
    for (const item of treeRegions) {
      if (treesImg) {
        const [x, y, w, h] = item.r;
        props[item.kind] = {
          right: extractTransparentSprite(treesImg, x, y, w, h, item.tol, false),
          left: extractTransparentSprite(treesImg, x, y, w, h, item.tol, true),
        };
      } else {
        props[item.kind] = { right: emptyCanvas(), left: emptyCanvas() };
      }
    }

    const propRegions: { kind: WorldPropKind; r: [number, number, number, number]; tol: number }[] = [
      { kind: 'lantern', r: [0.06, 0.04, 0.14, 0.44], tol: 20 },
      { kind: 'well', r: [0.28, 0.03, 0.21, 0.45], tol: 24 },
      { kind: 'campfire', r: [0.53, 0.20, 0.20, 0.28], tol: 22 },
      { kind: 'obelisk', r: [0.80, 0.03, 0.16, 0.44], tol: 24 },
      { kind: 'ruin_arch', r: [0.02, 0.52, 0.23, 0.45], tol: 24 },
      { kind: 'crystal_giant', r: [0.28, 0.52, 0.21, 0.45], tol: 20 },
      { kind: 'crates', r: [0.52, 0.55, 0.22, 0.40], tol: 24 },
      { kind: 'brazier_tall', r: [0.80, 0.51, 0.16, 0.46], tol: 22 },
    ];
    for (const item of propRegions) {
      if (propsImg) {
        const [x, y, w, h] = item.r;
        props[item.kind] = {
          right: extractTransparentSprite(propsImg, x, y, w, h, item.tol, false),
          left: extractTransparentSprite(propsImg, x, y, w, h, item.tol, true),
        };
      } else {
        props[item.kind] = { right: emptyCanvas(), left: emptyCanvas() };
      }
    }

    // Extract 8 crisp interactive dungeon prop sprites on pure dark #090c12 background
    const dungeonProps = {} as LoadedSpriteBank['dungeonProps'];
    const dPropRegions: { key: ExtractedDungeonPropKey; r: [number, number, number, number]; tol: number }[] = [
      { key: 'chest_closed', r: [0.01, 0.03, 0.23, 0.44], tol: 20 },
      { key: 'chest_open', r: [0.25, 0.02, 0.24, 0.45], tol: 20 },
      { key: 'lore_tablet', r: [0.51, 0.02, 0.22, 0.46], tol: 20 },
      { key: 'healing_fountain', r: [0.75, 0.02, 0.23, 0.46], tol: 20 },
      { key: 'sarcophagus', r: [0.01, 0.52, 0.24, 0.46], tol: 20 },
      { key: 'spike_trap', r: [0.25, 0.52, 0.24, 0.46], tol: 20 },
      { key: 'candle_altar', r: [0.51, 0.52, 0.22, 0.46], tol: 20 },
      { key: 'vault_gate', r: [0.75, 0.52, 0.23, 0.46], tol: 20 },
    ];
    for (const item of dPropRegions) {
      if (dungeonPropsImg) {
        const [x, y, w, h] = item.r;
        dungeonProps[item.key] = extractTransparentSprite(dungeonPropsImg, x, y, w, h, item.tol, false);
      } else {
        dungeonProps[item.key] = emptyCanvas();
      }
    }

    const [
      mountainStairsImg,
      abandonedBuildingsImg,
      interiorsImg,
      knightsVillagersImg,
      lushTreesImg,
      farmDetailsImg,
      groundFloraImg,
      lushTerrainImg,
      grandCastleImg,
      villageBuildingsExtraImg,
      fencesWallsImg,
      mountainBiomeImg,
      worldCharactersExtraImg,
      ruinsPropsExtraImg,
      atOverworldImg,
      atCaveImg,
      atPropsImg,
      opItemsImg,
      armorExtraIconsImg,
      weaponsMagicIconsImg,
      materialsOresIconsImg,
      materialsNatureIconsImg,
      consumablesFoodIconsImg,
      armorHelmetsIconsImg,
      armorSetsIconsImg,
    ] = await Promise.all([
      loadImage(GENERATED_ASSETS.mountainStairs).catch(() => null),
      loadImage(GENERATED_ASSETS.abandonedBuildings).catch(() => null),
      loadImage(GENERATED_ASSETS.interiorsAtlas).catch(() => null),
      loadImage(GENERATED_ASSETS.knightsVillagers).catch(() => null),
      loadImage(GENERATED_ASSETS.lushTrees).catch(() => null),
      loadImage(GENERATED_ASSETS.farmDetails).catch(() => null),
      loadImage(GENERATED_ASSETS.groundFlora).catch(() => null),
      loadImage(GENERATED_ASSETS.lushTerrain).catch(() => null),
      loadImage(GENERATED_ASSETS.grandCastle).catch(() => null),
      loadImage(GENERATED_ASSETS.villageBuildingsExtra).catch(() => null),
      loadImage(GENERATED_ASSETS.fencesWalls).catch(() => null),
      loadImage(GENERATED_ASSETS.mountainBiomePack).catch(() => null),
      loadImage(GENERATED_ASSETS.worldCharactersExtra).catch(() => null),
      loadImage(GENERATED_ASSETS.ruinsPropsExtra).catch(() => null),
      loadImage(GENERATED_ASSETS.atOverworldTerrain).catch(() => null),
      loadImage(GENERATED_ASSETS.atCaveWallsFloors).catch(() => null),
      loadImage(GENERATED_ASSETS.atCaveSettlementProps).catch(() => null),
      loadImage(GENERATED_ASSETS.opItems).catch(() => null),
      loadImage(GENERATED_ASSETS.armorExtraIcons).catch(() => null),
      loadImage(GENERATED_ASSETS.weaponsMagicIcons).catch(() => null),
      loadImage(GENERATED_ASSETS.materialsOresIcons).catch(() => null),
      loadImage(GENERATED_ASSETS.materialsNatureIcons).catch(() => null),
      loadImage(GENERATED_ASSETS.consumablesFoodIcons).catch(() => null),
      loadImage(GENERATED_ASSETS.armorHelmetsIcons).catch(() => null),
      loadImage(GENERATED_ASSETS.armorSetsIcons).catch(() => null),
    ]);

    // Extract 8 new enterable / abandoned building sprites
    const extBuildings: Record<
      'tavern' | 'townhall' | 'cottage_ruin' | 'watchtower_ruin' | 'chapel' | 'manor_ruin' | 'cave_portal' | 'bandit_camp',
      HTMLCanvasElement
    > = {
      tavern: abandonedBuildingsImg ? extractTransparentSprite(abandonedBuildingsImg, 0.01, 0.01, 0.48, 0.48, 22) : emptyCanvas(),
      townhall: abandonedBuildingsImg ? extractTransparentSprite(abandonedBuildingsImg, 0.50, 0.01, 0.25, 0.24, 22) : emptyCanvas(),
      cottage_ruin: abandonedBuildingsImg ? extractTransparentSprite(abandonedBuildingsImg, 0.50, 0.25, 0.25, 0.24, 22) : emptyCanvas(),
      watchtower_ruin: abandonedBuildingsImg ? extractTransparentSprite(abandonedBuildingsImg, 0.75, 0.25, 0.24, 0.24, 22) : emptyCanvas(),
      chapel: abandonedBuildingsImg ? extractTransparentSprite(abandonedBuildingsImg, 0.01, 0.50, 0.24, 0.49, 22) : emptyCanvas(),
      manor_ruin: abandonedBuildingsImg ? extractTransparentSprite(abandonedBuildingsImg, 0.25, 0.50, 0.25, 0.24, 22) : emptyCanvas(),
      cave_portal: abandonedBuildingsImg ? extractTransparentSprite(abandonedBuildingsImg, 0.50, 0.50, 0.25, 0.24, 22) : emptyCanvas(),
      bandit_camp: abandonedBuildingsImg ? extractTransparentSprite(abandonedBuildingsImg, 0.75, 0.75, 0.24, 0.24, 22) : emptyCanvas(),
    };

    // Extract 8 new grand RPG Maker-style buildings (2x2 grids on pure #090c12 dark background)
    const grandBuildings: Record<
      'castle_keep' | 'gothic_chapel' | 'grand_tavern' | 'grand_guildhall' | 'windmill' | 'grand_forge' | 'grand_apothecary' | 'gatehouse',
      HTMLCanvasElement
    > = {
      castle_keep: grandCastleImg ? extractTransparentSprite(grandCastleImg, 0.01, 0.01, 0.48, 0.48, 22) : emptyCanvas(),
      gothic_chapel: grandCastleImg ? extractTransparentSprite(grandCastleImg, 0.51, 0.01, 0.48, 0.48, 22) : emptyCanvas(),
      grand_tavern: grandCastleImg ? extractTransparentSprite(grandCastleImg, 0.01, 0.51, 0.48, 0.48, 22) : emptyCanvas(),
      grand_guildhall: grandCastleImg ? extractTransparentSprite(grandCastleImg, 0.51, 0.51, 0.48, 0.48, 22) : emptyCanvas(),
      windmill: villageBuildingsExtraImg ? extractTransparentSprite(villageBuildingsExtraImg, 0.01, 0.01, 0.48, 0.48, 22) : emptyCanvas(),
      grand_forge: villageBuildingsExtraImg ? extractTransparentSprite(villageBuildingsExtraImg, 0.51, 0.01, 0.48, 0.48, 22) : emptyCanvas(),
      grand_apothecary: villageBuildingsExtraImg ? extractTransparentSprite(villageBuildingsExtraImg, 0.01, 0.51, 0.48, 0.48, 22) : emptyCanvas(),
      gatehouse: villageBuildingsExtraImg ? extractTransparentSprite(villageBuildingsExtraImg, 0.51, 0.51, 0.48, 0.48, 22) : emptyCanvas(),
    };

    // Extract 4 interior furniture sprites
    const interiorProps: LoadedSpriteBank['interiorProps'] = {
      bar_counter: interiorsImg ? extractTransparentSprite(interiorsImg, 0.01, 0.51, 0.24, 0.23, 22) : emptyCanvas(),
      bookshelf: interiorsImg ? extractTransparentSprite(interiorsImg, 0.26, 0.51, 0.23, 0.23, 22) : emptyCanvas(),
      fireplace: interiorsImg ? extractTransparentSprite(interiorsImg, 0.51, 0.51, 0.23, 0.23, 22) : emptyCanvas(),
      bed: interiorsImg ? extractTransparentSprite(interiorsImg, 0.76, 0.51, 0.23, 0.23, 22) : emptyCanvas(),
    };

    // Extract 4 recruitable knights & 4 living villagers (left + right flipped!)
    const characters = {} as LoadedSpriteBank['characters'];
    const charOrder: CharacterSpriteKey[] = [
      'iron_knight', 'paladin', 'ranger', 'battle_mage',
      'villager_man', 'villager_woman', 'hermit', 'guard',
    ];
    charOrder.forEach((key, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      if (knightsVillagersImg) {
        characters[key] = {
          right: extractTransparentSprite(knightsVillagersImg, col * 0.25 + 0.01, row * 0.5 + 0.02, 0.23, 0.46, 20, false),
          left: extractTransparentSprite(knightsVillagersImg, col * 0.25 + 0.01, row * 0.5 + 0.02, 0.23, 0.46, 20, true),
        };
      } else {
        characters[key] = { right: emptyCanvas(), left: emptyCanvas() };
      }
    });

    // Extract 8 additional living village NPCs (4x2 grid)
    const extraCharOrder: CharacterSpriteKey[] = [
      'npc_blacksmith', 'npc_innkeeper', 'npc_elder_wizard', 'npc_royal_guard',
      'npc_farmer', 'npc_merchant_hooded', 'npc_village_girl', 'npc_gravekeeper',
    ];
    extraCharOrder.forEach((key, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      if (worldCharactersExtraImg) {
        characters[key] = {
          right: extractTransparentSprite(worldCharactersExtraImg, col * 0.25 + 0.01, row * 0.5 + 0.02, 0.23, 0.46, 22, false),
          left: extractTransparentSprite(worldCharactersExtraImg, col * 0.25 + 0.01, row * 0.5 + 0.02, 0.23, 0.46, 22, true),
        };
      } else {
        characters[key] = { right: emptyCanvas(), left: emptyCanvas() };
      }
    });

    // Extract 24 lush RPG Maker-style trees, farmstead props, ground flora & rocks
    const extract4x2 = (img: HTMLImageElement | null, order: WorldPropKind[], tol: number) => {
      order.forEach((kind, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        if (img) {
          props[kind] = {
            right: extractTransparentSprite(img, col * 0.25 + 0.005, row * 0.5 + 0.01, 0.24, 0.48, tol, false),
            left: extractTransparentSprite(img, col * 0.25 + 0.005, row * 0.5 + 0.01, 0.24, 0.48, tol, true),
          };
        } else {
          props[kind] = { right: emptyCanvas(), left: emptyCanvas() };
        }
      });
    };

    extract4x2(lushTreesImg, [
      'giant_oak', 'emerald_oak', 'sapling', 'spruce',
      'autumn_tree', 'dead_cursed', 'stump_hollow', 'fallen_log',
    ], 24);
    extract4x2(farmDetailsImg, [
      'haystack', 'hay_bale', 'scarecrow', 'pumpkins',
      'firewood', 'barrels_cluster', 'gravestone', 'iron_lantern',
    ], 42);
    extract4x2(groundFloraImg, [
      'fern', 'flower_bush', 'flowers_blue', 'flowers_yellow',
      'roses', 'moss_boulder', 'pebbles', 'rock_spire',
    ], 24);
    extract4x2(fencesWallsImg, [
      'iron_fence', 'iron_lantern_pillar', 'wood_fence', 'wood_gate',
      'stone_wall_battlement', 'wood_footbridge', 'plaza_fountain', 'clothesline',
    ], 26);
    extract4x2(ruinsPropsExtraImg, [
      'temple_pillars', 'broken_statue', 'crossroads_sign', 'merchant_cart',
      'campfire_pot', 'market_tent', 'ornate_chest', 'waystone_shrine',
    ], 24);
    // Extract 8 crisp magenta-background Andor's Trail cave/settlement props with tight margin to skip grid hairlines
    const atPropOrder: WorldPropKind[] = [
      'mine_arch', 'gargoyle_statue', 'stalagmite_cluster', 'serpent_pillar',
      'lantern_signpost', 'cobble_well', 'market_crates', 'cave_brazier',
    ];
    atPropOrder.forEach((kind, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      if (atPropsImg) {
        props[kind] = {
          right: extractTransparentSprite(atPropsImg, col * 0.25 + 0.015, row * 0.5 + 0.02, 0.22, 0.46, 52, false),
          left: extractTransparentSprite(atPropsImg, col * 0.25 + 0.015, row * 0.5 + 0.02, 0.22, 0.46, 52, true),
        };
      } else {
        props[kind] = { right: emptyCanvas(), left: emptyCanvas() };
      }
    });

    cachedBank = {
      ready: true,
      heroFrames,
      enemies,
      buildings: { ...buildings, ...extBuildings, ...grandBuildings },
      props,
      dungeonProps,
      interiorProps,
      characters,
      tilesetImg,
      terrainImg,
      terrainHdImg,
      dungeonWallsImg,
      dungeonFloorsImg,
      mountainStairsImg,
      interiorsImg,
      lushTerrainImg,
      mountainBiomeImg,
      atOverworldImg,
      atCaveImg,
      iconsImg,
      opItemsImg,
      armorExtraIconsImg,
      weaponsMagicIconsImg,
      materialsOresIconsImg,
      materialsNatureIconsImg,
      consumablesFoodIconsImg,
      armorHelmetsIconsImg,
      armorSetsIconsImg,
    };
    return cachedBank;
  })();

  return loadPromise;
}

/**
 * Tile coordinates (col, row) inside the 12x5 generated biomes tileset grid.
 */
export const TILESET_GRID = {
  cols: 12,
  rows: 5,
  // Row 0: Village / Sanctuary
  cobbleA: [0, 0],
  cobbleB: [1, 0],
  dirtCross: [2, 0],
  grassA: [4, 0],
  grassFlowers: [5, 0],
  well: [7, 0],
  // Row 1: Whispering Dark Forest
  forestFloorA: [0, 1],
  forestFloorB: [2, 1],
  pineTreeA: [3, 1],
  pineTreeB: [4, 1],
  gnarledTree: [5, 1],
  stump: [7, 1],
  // Row 2: Mossy Ruins
  ruinFloorA: [0, 2],
  ruinFloorB: [1, 2],
  ruinCrack: [2, 2],
  ruinPillar: [3, 2],
  ruinWallA: [6, 2],
  ruinWallB: [7, 2],
  // Row 3: Crystal Caverns
  cavernFloorA: [1, 3],
  cavernFloorB: [2, 3],
  crystalCluster: [3, 3],
  stalagmite: [5, 3],
  cavernWall: [8, 3],
  glowFlora: [10, 3],
  // Row 4: Obsidian Citadel
  citadelFloorA: [0, 4],
  citadelFloorB: [1, 4],
  lavaCrackA: [2, 4],
  lavaCrackB: [3, 4],
  brazier: [4, 4],
  obsidianPillar: [8, 4],
  obsidianWall: [11, 4],
} as const;

/**
 * Coordinates (col, row) inside the seamless 4x2 terrain details texture atlas.
 * Each cell is large and sampled with subtle spatial offsets so adjacent tiles look organic!
 */
export const TERRAIN_ATLAS = {
  cols: 4,
  rows: 2,
  grass: [0, 0],
  forestFloor: [1, 0],
  cobble: [2, 0],
  dirt: [3, 0],
  ruinFloor: [0, 1],
  cavernFloor: [1, 1],
  citadelFloor: [2, 1],
  water: [3, 1],
} as const;

export const TERRAIN_HD_ATLAS = {
  cols: 4,
  rows: 2,
  grass: [0, 0],
  forestFloor: [1, 0],
  dirt: [2, 0],
  water: [3, 0],
  ruinFloor: [0, 1],
  cavernFloor: [1, 1],
  citadelFloor: [2, 1],
  marsh: [3, 1],
} as const;

export const DUNGEON_WALLS_ATLAS = {
  cols: 4,
  rows: 2,
  forestTop: [0, 0],
  ruinTop: [1, 0],
  cavernTop: [2, 0],
  citadelTop: [3, 0],
  forestFace: [0, 1],
  ruinFace: [1, 1],
  cavernFace: [2, 1],
  citadelFace: [3, 1],
} as const;

export const DUNGEON_FLOORS_ATLAS = {
  cols: 4,
  rows: 2,
  flagstone: [0, 0],
  cobble: [1, 0],
  cavernSlate: [2, 0],
  obsidianTile: [3, 0],
  woodFloor: [0, 1],
  carpet: [1, 1],
  cryptDust: [2, 1],
  lavaCrack: [3, 1],
} as const;
