import { ENEMY_DEFS, getOwnKingdomPlot, OWN_KINGDOM_BUILDINGS, OWN_KINGDOM_PLOTS } from './data';
import {
  BORDER_STRUCTURE_DEFS,
  ensureWorldPolitics,
  FOREIGN_STRATEGIC_BUILDING_SPECS,
  getOwnBuildingHealth,
  getOwnKingdomPopulation,
  INITIAL_BORDER_TERRITORIES,
  POLITY_META,
  registerWalkableTileSnapper,
} from './politicsWorld';
import { generateMalakorCitadelFloor } from './citadelGen';
import { OVERWORLD_ENCOUNTERS, buildOverworldEncounters } from './worldEncounters';
import {
  BiomeId,
  DungeonDef,
  DungeonTrap,
  EnemyEntity,
  EnemyKind,
  ForeignBuildingKind,
  KingdomRealmId,
  OwnKingdomPlotId,
  PlayerState,
  RemotePeerKingdomState,
  SettlementDef,
  SignpostDef,
  TileKind,
  WorldBuilding,
  WorldChest,
  WorldInteractableProp,
  WorldNPC,
  WorldProp,
  WorldPropKind,
  WorldResourceNode,
} from './types';

export const TILE_SIZE = 32;
export const WORLD_W = 2000;
export const WORLD_H = 2000;
export const CHUNK_SIZE = 32;
const CHUNK_RADIUS = 2; // 5x5 active chunks (~160x160 tiles streamed around player)
const MAX_CACHED_CHUNKS = 48;

export const SANCTUARY_TX = 1000;
export const SANCTUARY_TY = 1000;

export const VESPER_TX = 1045;
export const VESPER_TY = 885;

// Own Kingdom Buildable Plot (Lv. 40+, 25 000 gold) — scenic flat meadow southwest of Javorov
export const OWN_KINGDOM_TX = 835;
export const OWN_KINGDOM_TY = 1140;
export const OWN_KINGDOM_HALF_W = 22;
export const OWN_KINGDOM_HALF_H = 18;

// Great Good Kingdom "Světlohrad" on the lush western green edge — exact 300x200 tiles!
export const SVETLOHRAD_TX = 320;
export const SVETLOHRAD_TY = 1220;
export const SVETLOHRAD_W = 300;
export const SVETLOHRAD_H = 200;
export const SVETLOHRAD_MIN_X = SVETLOHRAD_TX - SVETLOHRAD_W / 2; // 170
export const SVETLOHRAD_MAX_X = SVETLOHRAD_TX + SVETLOHRAD_W / 2; // 470
export const SVETLOHRAD_MIN_Y = SVETLOHRAD_TY - SVETLOHRAD_H / 2; // 1120
export const SVETLOHRAD_MAX_Y = SVETLOHRAD_TY + SVETLOHRAD_H / 2; // 1320

export function isInsideSvetlohrad(tx: number, ty: number, pad = 0): boolean {
  return (
    tx >= SVETLOHRAD_MIN_X - pad &&
    tx <= SVETLOHRAD_MAX_X + pad &&
    ty >= SVETLOHRAD_MIN_Y - pad &&
    ty <= SVETLOHRAD_MAX_Y + pad
  );
}

export function getOwnKingdomPlotAt(tx: number, ty: number, pad = 0) {
  for (const plot of OWN_KINGDOM_PLOTS) {
    if (
      Math.abs(tx - plot.tx) <= OWN_KINGDOM_HALF_W + pad &&
      Math.abs(ty - plot.ty) <= OWN_KINGDOM_HALF_H + pad
    ) {
      return plot;
    }
  }
  return null;
}

export function isInsideOwnKingdomPlot(tx: number, ty: number, pad = 0): boolean {
  return getOwnKingdomPlotAt(tx, ty, pad) !== null;
}

export const FRONTIER_CAPITAL_IDS: KingdomRealmId[] = [
  'vardonia',
  'iron_clans',
  'free_tribes',
  'underdeep_realm',
  'eldervar',
  'demon_wolves',
  'shadow_pact',
  'bone_dominion',
];

export function getFrontierCapitalAt(tx: number, ty: number, pad = 0) {
  for (const rId of FRONTIER_CAPITAL_IDS) {
    const pm = POLITY_META[rId];
    if (
      Math.abs(tx - pm.capitalTx) <= 19 + pad &&
      Math.abs(ty - pm.capitalTy) <= 17 + pad
    ) {
      return pm;
    }
  }
  return null;
}

export function getBorderTerritoryPadAt(tx: number, ty: number, pad = 0) {
  for (const bt of INITIAL_BORDER_TERRITORIES) {
    if (Math.hypot(tx - bt.tx, ty - bt.ty) <= 8 + pad) {
      return bt;
    }
  }
  return null;
}

export const SANCTUARY_SPAWN = {
  x: SANCTUARY_TX * TILE_SIZE,
  y: (SANCTUARY_TY + 4) * TILE_SIZE,
};

/**
 * 4 living settlements & outposts forming a gradual Andor's Trail-style progression journey
 * from safe Level 1 Útočiště through Mlžný brod, Kamenný trh, up to Křišťálová hlídka.
 */
export const SETTLEMENTS: SettlementDef[] = [
  {
    id: 'sanctuary',
    name: 'Javorov',
    subtitle: 'Začáteční vesnice království Lumerie',
    biome: 'sanctuary',
    tx: SANCTUARY_TX,
    ty: SANCTUARY_TY,
    recommendedLevel: 'Úr. 1 (Bezpečno)',
    innCost: 0,
    color: '#fde68a',
    description: 'Klidná lesní vesnice s Kostelem Tichého plamene, hostincem, kovárnou i vlastním hřbitovem. Pod kostelem se skrývá zapomenutá krypta.',
  },
  {
    id: 'misty_ford',
    name: 'Borový Dvůr',
    subtitle: 'Vesnice dřevorubců u hlubokého lesa',
    biome: 'forest',
    tx: 915,
    ty: 935,
    recommendedLevel: 'Úr. 2–4',
    innCost: 15,
    color: '#4ade80',
    description: 'Osada dřevorubců a lovců nedaleko Doupěte stínových vlků a Háje Prokletého Enta. V hlubokém lese se začínají objevovat neobvyklé příšery.',
  },
  {
    id: 'stone_market',
    name: 'Stříbrobrod',
    subtitle: 'Obchodní město u kamenného mostu',
    biome: 'ruins',
    tx: 1135,
    ty: 1055,
    recommendedLevel: 'Úr. 5–7',
    innCost: 30,
    color: '#38bdf8',
    description: 'Druhé největší město Lumerie známé obchodními cechy, mistry kováři, říční dopravou i skrytým černým trhem v podzemí.',
  },
  {
    id: 'crystal_watch',
    name: 'Podskalí',
    subtitle: 'Hornická vesnice pod horami',
    biome: 'caverns',
    tx: 905,
    ty: 810,
    recommendedLevel: 'Úr. 8–10',
    innCost: 50,
    color: '#c084fc',
    description: 'Hornická vesnice, kde se těží železo, měď a vzácné nerosty. Některé staré šachty vedou do zapomenutých podzemních prostor.',
  },
  {
    id: 'vesperhrad',
    name: 'Vesperhrad',
    subtitle: 'Hlavní město království Lumerie',
    biome: 'sanctuary',
    tx: VESPER_TX,
    ty: VESPER_TY,
    recommendedLevel: 'Úr. 4–8 (Bezpečno)',
    innCost: 20,
    color: '#f59e0b',
    description: 'Největší opevněné město Lumerie s Královským hradem Aldemara III., Velkým chrámem Přítmí, Knihovnou starých svitků a velkým tržištěm.',
  },
  {
    id: 'svetlohrad',
    name: 'Světlohrad',
    subtitle: 'Velká královská metropole západu (300×200)',
    biome: 'sanctuary',
    tx: SVETLOHRAD_TX,
    ty: SVETLOHRAD_TY,
    recommendedLevel: 'Úr. 85–120 · 300×200',
    innCost: 45,
    color: '#facc15',
    description: 'Rozlehlé tříúrovňové království hodných na zeleném západním okraji (300×200 sáhů) s dvojitými hradbami, čtvrtěmi řemeslníků, mlýny, Velkým tržištěm a třípatrovým podzemím Velekrále Aurelia IV. (Úr. 120).',
  },
];

export const SIGNPOSTS: SignpostDef[] = [
  {
    id: 'sign_sanctuary_n',
    tx: 1000,
    ty: 985,
    title: 'Rozcestník Javorova',
    lines: [
      '↑ Severovýchod: Vesperhrad – hlavní město Lumerie [1045, 885]',
      '← Západ: Háj Prokletého Enta (Úr. 4+) & Kostel Tichého plamene',
      '↖ Severozápad: Borový Dvůr (Úr. 2–4) & Podskalí',
      '→ Východ: Krypta zapomenutých & Stříbrobrod (Úr. 5–7)',
    ],
  },
  {
    id: 'sign_misty_ford',
    tx: 920,
    ty: 942,
    title: 'Ukazatel u Borového Dvora',
    lines: [
      '● Zde: Osada Borový Dvůr (Hostinec & Hraničářka)',
      '↓ Jih (920, 960): Doupě stínových vlků (Úr. 1–3)',
      '↙ Jihozápad (840, 1000): Háj Prokletého Enta (Boss)',
    ],
  },
  {
    id: 'sign_stone_market',
    tx: 1128,
    ty: 1052,
    title: 'Kámen ze Stříbrobrodu',
    lines: [
      '● Zde: Město Stříbrobrod (Kronikář & Hostinec)',
      '↖ Západ (1085, 1005): Krypta zapomenutých',
      '↘ Jihovýchod (1180, 1120): Katakomby staré gardy',
    ],
  },
  {
    id: 'sign_crystal_watch',
    tx: 905,
    ty: 818,
    title: 'Rozcestník u Podskalí',
    lines: [
      '● Zde: Hornická ves Podskalí (Hostinec & Obchod)',
      '↗ Severovýchod (940, 760): Křišťálová propast',
      '↖ Severozápad (760, 740): Sál Obsidiánového Golema (Boss)',
    ],
  },
  {
    id: 'sign_vesperhrad',
    tx: VESPER_TX + 3,
    ty: VESPER_TY + 19,
    title: 'Královská brána Vesperhradu',
    lines: [
      '● Zde: Vesperhrad – Hlavní město Lumerie (Král Aldemar III.)',
      '↖ Západ náměstí: Velký chrám Přítmí & Hostinec U Zlatého lva',
      '↗ Východ náměstí: Knihovna starých svitků, Kovárna & Velké tržiště',
      '↓ Jih: Javorov (1000, 1000) & Stříbrobrod (1135, 1055)',
    ],
  },
  {
    id: 'sign_own_kingdom',
    tx: OWN_KINGDOM_TX,
    ty: OWN_KINGDOM_TY + 7,
    title: 'Královský pozemek ke koupi (Úr. 40+)',
    lines: [
      '● Zde: Rovinatá parcela pro stavbu Vlastního království [835, 1140]',
      '● Požadavek: Úroveň 40+ a 25 000 zlata (otevři ikonu Koruny v HUD)',
      '● Od 40. úrovně můžeš těžit všechny stromy, kameny i krystaly ve světě!',
      '← Západ: Velké království hodných Světlohrad (300×200) [320, 1220]',
    ],
  },
  {
    id: 'sign_svetlohrad',
    tx: SVETLOHRAD_MAX_X + 3,
    ty: SVETLOHRAD_TY + 3,
    title: 'Východní brána Velkého království Světlohrad',
    lines: [
      '● Rozloha: 300×200 sáhů · Dvojité hradby, 8 městských čtvrtí & 3patrové podzemí',
      '● Vnitřní citadela: Velký hrad, Katedrála Slunce, kasárna & archiv',
      '● Vládcem v nejhlubším 3. patře podzemí je Velekrál Aurelius IV. (Úr. 120)',
      '● Zabitím krále padne říše do bezvládí a padlí obránci se už nikdy neobnoví.',
    ],
  },
  {
    id: 'sign_svet_citadel',
    tx: SVETLOHRAD_TX + 5,
    ty: SVETLOHRAD_TY + 18,
    title: 'Nádvoří Vnitřní citadely Světlohradu',
    lines: [
      '↑ Sever: Velký hrad Světlohradu — vstup do 3patrového podzemí Velekrále (Úr. 120)',
      '← Západ: Katedrála Slunce & Západní mlýny a královské statky',
      '↗ Severovýchod: Zlatá výheň, Slévárna zbrojí & Alchymistická fakulta',
      '↘ Jihovýchod: Velké královské tržiště, Královský archiv & Hostinec U Zlatého štítu',
    ],
  },
  {
    id: 'sign_lumeria_crypt',
    tx: VESPER_TX + 6,
    ty: VESPER_TY - 11,
    title: 'Zapečetěný sestup do Královského podzemí Lumerie',
    lines: [
      '● Pod hradem klesají 3 patra kleneb Lví gardy a katakomb koruny',
      '● Ve 3. nejhlubším patře bdí v časech války Nejvyšší král Aldemar III. (Úr. 120)',
      '● Varování: Útok na krále vyvolá válku s Lumerií a uvrhne říši do bezvládí!',
    ],
  },
  ...FRONTIER_CAPITAL_IDS.map((rId) => {
    const pm = POLITY_META[rId];
    return {
      id: `sign_pol_${rId}`,
      tx: pm.capitalTx + 3,
      ty: pm.capitalTy + 13,
      title: `${pm.capitalName} — ${pm.name}`,
      lines: [
        `● Vládce: ${pm.rulerName} · Velitel: ${pm.commanderName}`,
        `● Vevnitř: Hlavní tvrz, kasárna, vojenská kovárna, sklad a obchodníci`,
        `● V případě války s tímto královstvím bojují proti tobě i místní obyvatelé a věže!`,
      ],
    };
  }),
];

/**
 * 8 named enterable multi-room dungeons scattered across the 2000x2000 open world.
 * Includes the 3 main story boss arenas plus 5 rich side dungeons with elite champions & vaults.
 */
export const DUNGEONS: DungeonDef[] = [
  {
    id: 'dng_wolves',
    name: 'Doupě stínových vlků',
    subtitle: 'Temná lesní sluj se smečkou Alfa vlka',
    biome: 'forest',
    tx: 920,
    ty: 960,
    recommendedLevel: 'Úr. 1–3',
    bossKind: 'wolf',
    isMainBoss: false,
    chestTier: 1,
    themeColor: '#4ade80',
    rooms: 4,
  },
  {
    id: 'dng_crypt',
    name: 'Krypta zapomenutých',
    subtitle: 'Dvoupatrová hrobka starých rytířů Útočiště',
    biome: 'ruins',
    tx: 1085,
    ty: 1005,
    recommendedLevel: 'Úr. 4–9 · 2 patra',
    bossKind: 'skeleton',
    isMainBoss: false,
    chestTier: 2,
    themeColor: '#94a3b8',
    rooms: 8,
    floors: 2,
    theme: 'undead',
    minLevel: 4,
    maxLevel: 9,
    loreId: 'lore_crypt',
    floorNames: ['Horní hrobky', 'Sál Zapomenutého velitele'],
    wardenNames: ['Strážce krypty'],
  },
  {
    id: 'dng_treant',
    name: 'Háj Prokletého Enta',
    subtitle: 'Prastarý kořenový chrám strážce hvozdu (Hlavní boss)',
    biome: 'forest',
    tx: 840,
    ty: 1000,
    recommendedLevel: 'Úr. 6–12',
    bossKind: 'boss_treant',
    isMainBoss: true,
    chestTier: 2,
    themeColor: '#22c55e',
    rooms: 5,
    theme: 'beast',
    minLevel: 6,
    maxLevel: 12,
    loreId: 'lore_treant',
  },
  {
    id: 'dng_catacombs',
    name: 'Katakomby staré gardy',
    subtitle: 'Dvoupatrové bludiště síní ovládané padlým velitelem',
    biome: 'ruins',
    tx: 1180,
    ty: 1120,
    recommendedLevel: 'Úr. 10–18 · 2 patra',
    bossKind: 'dark_knight',
    isMainBoss: false,
    chestTier: 2,
    themeColor: '#64748b',
    rooms: 9,
    floors: 2,
    theme: 'knight',
    minLevel: 10,
    maxLevel: 18,
    loreId: 'lore_catacombs',
    floorNames: ['Chodby staré gardy', 'Krypta Padlého velitele'],
    wardenNames: ['Setník mrtvé gardy'],
  },
  {
    id: 'dng_crystal_abyss',
    name: 'Křišťálová propast',
    subtitle: 'Dvoupatrová zářící jeskyně s Královnou pavouků',
    biome: 'caverns',
    tx: 940,
    ty: 760,
    recommendedLevel: 'Úr. 14–24 · 2 patra',
    bossKind: 'spider',
    isMainBoss: false,
    chestTier: 3,
    themeColor: '#c084fc',
    rooms: 9,
    floors: 2,
    theme: 'beast',
    minLevel: 14,
    maxLevel: 24,
    loreId: 'lore_crystal_abyss',
    floorNames: ['Pavoučí galerie', 'Křišťálové hnízdo královny'],
    wardenNames: ['Jedovatý tkadlec'],
  },
  {
    id: 'dng_golem',
    name: 'Sál Obsidiánového Golema',
    subtitle: 'Hlubinná svatyně kamenného kolosu (Hlavní boss)',
    biome: 'caverns',
    tx: 760,
    ty: 740,
    recommendedLevel: 'Úr. 20–30',
    bossKind: 'boss_golem',
    isMainBoss: true,
    chestTier: 3,
    themeColor: '#a855f7',
    rooms: 6,
    minLevel: 20,
    maxLevel: 30,
    loreId: 'lore_golem',
  },
  {
    id: 'dng_fire_den',
    name: 'Ohnivá sluj Přítmí',
    subtitle: 'Dvoupatrová sopečná pevnost Obsidiánového šampiona',
    biome: 'citadel',
    tx: 1260,
    ty: 820,
    recommendedLevel: 'Úr. 30–44 · 2 patra',
    bossKind: 'dark_knight',
    isMainBoss: false,
    chestTier: 4,
    themeColor: '#f97316',
    rooms: 10,
    floors: 2,
    theme: 'citadel',
    minLevel: 30,
    maxLevel: 44,
    loreId: 'lore_fire_den',
    floorNames: ['Sopečné předsálí', 'Výheň Obsidiánového šampiona'],
    wardenNames: ['Strážce lávové brány'],
  },
  // === 10 NEW THEMED MULTI-FLOOR DUNGEONS ("DUNGEON V DUNGEONU") ACROSS ALL QUADRANTS ===
  {
    id: 'dng_goblin_warren',
    name: 'Goblíní štoly pod Borovým Dvorem',
    subtitle: 'Dvoupatrové podzemní doly ovládané Králem goblinů Krkavcem',
    biome: 'forest',
    tx: 865,
    ty: 910,
    recommendedLevel: 'Úr. 5–12 · 2 patra',
    bossKind: 'goblin',
    isMainBoss: false,
    chestTier: 2,
    themeColor: '#84cc16',
    rooms: 8,
    floors: 2,
    theme: 'goblin',
    minLevel: 5,
    maxLevel: 12,
    loreId: 'lore_goblin_warren',
    floorNames: ['Křivé chodby nájezdníků', 'Trůnní sluj Goblíního krále'],
    wardenNames: ['Goblíní kovář Škrabák'],
  },
  {
    id: 'dng_slime_grotto',
    name: 'Slizová jeskyně Mokřan',
    subtitle: 'Dvoupatrová zatopená sluj křišťálových slizů a Arcislizu',
    biome: 'forest',
    tx: 935,
    ty: 1125,
    recommendedLevel: 'Úr. 6–14 · 2 patra',
    bossKind: 'crystal_slime',
    isMainBoss: false,
    chestTier: 2,
    themeColor: '#2dd4bf',
    rooms: 8,
    floors: 2,
    theme: 'slime',
    minLevel: 6,
    maxLevel: 14,
    loreId: 'lore_slime_grotto',
    floorNames: ['Zatopená slizová sluj', 'Hnízdo Arcislizu z Mokřan'],
    wardenNames: ['Žíravý slizový kolos'],
  },
  {
    id: 'dng_bandit_fort',
    name: 'Pevnost Rudé ruky (Banditská tvrz)',
    subtitle: 'Dvoupatrové doupě lupičů s podzemní pokladnicí Černého barona',
    biome: 'forest',
    tx: 1060,
    ty: 1155,
    recommendedLevel: 'Úr. 8–16 · 2 patra',
    bossKind: 'bandit',
    isMainBoss: false,
    chestTier: 2,
    themeColor: '#f59e0b',
    rooms: 9,
    floors: 2,
    theme: 'bandit',
    minLevel: 8,
    maxLevel: 16,
    loreId: 'lore_bandit_fort',
    floorNames: ['Nádvoří lupičů a skladiště', 'Podzemní trezor Černého barona'],
    wardenNames: ['Pobočník Řezník Vávra'],
  },
  {
    id: 'dng_mage_tower',
    name: 'Věž Zlých mágů (Černý svitek)',
    subtitle: 'Dvoupatrové sídlo odpadlých čarodějů a Temného arcimága Malvoria',
    biome: 'ruins',
    tx: 1185,
    ty: 945,
    recommendedLevel: 'Úr. 14–24 · 2 patra',
    bossKind: 'dusk_lich',
    isMainBoss: false,
    chestTier: 3,
    themeColor: '#a855f7',
    rooms: 9,
    floors: 2,
    theme: 'mage',
    minLevel: 14,
    maxLevel: 24,
    loreId: 'lore_mage_tower',
    floorNames: ['Knihovna zakázaných kouzel', 'Arkánní svatyně Arcimága'],
    wardenNames: ['Krvavý zaklínač Orfeus'],
  },
  {
    id: 'dng_knight_bastion',
    name: 'Bašta Padlých rytířů',
    subtitle: 'Dvoupatrová rytířská pevnost prokletého Železného řádu',
    biome: 'forest',
    tx: 790,
    ty: 1110,
    recommendedLevel: 'Úr. 18–30 · 2 patra',
    bossKind: 'blood_templar',
    isMainBoss: false,
    chestTier: 3,
    themeColor: '#94a3b8',
    rooms: 9,
    floors: 2,
    theme: 'knight',
    minLevel: 18,
    maxLevel: 30,
    loreId: 'lore_knight_bastion',
    floorNames: ['Zbrojnice Černého řádu', 'Síň Velmistra Železné přísahy'],
    wardenNames: ['Strážce železné brány'],
  },
  {
    id: 'dng_witch_fen',
    name: 'Svatyně Čarodějnic z Bažin',
    subtitle: 'Dvoupatrový sabat temných vědem a jedovatých kotlů Přítmí',
    biome: 'forest',
    tx: 825,
    ty: 1255,
    recommendedLevel: 'Úr. 22–34 · 2 patra',
    bossKind: 'dusk_inquisitor',
    isMainBoss: false,
    chestTier: 3,
    themeColor: '#10b981',
    rooms: 9,
    floors: 2,
    theme: 'witch',
    minLevel: 22,
    maxLevel: 34,
    loreId: 'lore_witch_fen',
    floorNames: ['Alchymistické sklepení jedů', 'Kotel Velekněžky Morany'],
    wardenNames: ['Sestra jedů Věra'],
  },
  {
    id: 'dng_knight_tournament',
    name: 'Zapomenuté kolbiště Stříbrného řádu',
    subtitle: 'Dvoupatrové rytířské kolbiště s podzemní kryptou šampionů',
    biome: 'ruins',
    tx: 1245,
    ty: 1225,
    recommendedLevel: 'Úr. 28–42 · 2 patra',
    bossKind: 'crimson_executioner',
    isMainBoss: false,
    chestTier: 3,
    themeColor: '#38bdf8',
    rooms: 10,
    floors: 2,
    theme: 'knight',
    minLevel: 28,
    maxLevel: 42,
    loreId: 'lore_knight_tournament',
    floorNames: ['Rozbořené cvičiště rytířů', 'Krypta Šampionů Koruny'],
    wardenNames: ['Turnajový šampion Břetislav'],
  },
  {
    id: 'dng_slime_abyss',
    name: 'Hlubinná jáma Křišťálových slizů',
    subtitle: 'Dvoupatrová kyselinová šachta s Pramatkou křišťálových slizů',
    biome: 'caverns',
    tx: 675,
    ty: 865,
    recommendedLevel: 'Úr. 34–48 · 2 patra',
    bossKind: 'crystal_elemental',
    isMainBoss: false,
    chestTier: 4,
    themeColor: '#06b6d4',
    rooms: 10,
    floors: 2,
    theme: 'slime',
    minLevel: 34,
    maxLevel: 48,
    loreId: 'lore_slime_abyss',
    floorNames: ['Kyselinové kaskády', 'Srdce Pramatky slizů'],
    wardenNames: ['Křišťálový žrout'],
  },
  {
    id: 'dng_necropolis',
    name: 'Nekropole Zlých čarodějů',
    subtitle: 'Třípatrové podzemní učiliště nekromantů a Velelicha Azraela',
    biome: 'ruins',
    tx: 1355,
    ty: 1095,
    recommendedLevel: 'Úr. 42–60 · 3 patra',
    bossKind: 'dusk_lich',
    isMainBoss: false,
    chestTier: 4,
    themeColor: '#c084fc',
    rooms: 14,
    floors: 3,
    theme: 'necromancer',
    minLevel: 42,
    maxLevel: 60,
    loreId: 'lore_necropolis',
    floorNames: ['Síně kostlivých legií', 'Laboratoř spoutaných duší', 'Oltář Velelicha Azraela'],
    wardenNames: ['Velitel kostlivé gardy', 'Mistr nekromancie Xander'],
  },
  {
    id: 'dng_wyvern_caldera',
    name: 'Dračí kaldera Popelavého štítu',
    subtitle: 'Třípatrová sopečná zkouška před Citadelou s Prastarým wyvernem',
    biome: 'citadel',
    tx: 1115,
    ty: 650,
    recommendedLevel: 'Úr. 55–78 · 3 patra',
    bossKind: 'ash_wyvern',
    isMainBoss: false,
    chestTier: 4,
    themeColor: '#f97316',
    rooms: 15,
    floors: 3,
    theme: 'wyvern',
    minLevel: 55,
    maxLevel: 78,
    loreId: 'lore_wyvern_caldera',
    floorNames: ['Lávové průrvy', 'Kovárna popelavých strážců', 'Hnízdo Prastarého wyverna'],
    wardenNames: ['Strážce žhavé průrvy', 'Popelavý kovář démonů'],
  },
  {
    id: 'dng_malakor',
    name: 'Citadela Pána zla Malakora',
    subtitle: 'Pětipatrová sopečná pevnost Přítmí · 5 obrovských pater a finální boss',
    biome: 'citadel',
    tx: 1280,
    ty: 660,
    recommendedLevel: 'Úr. 50–100 · 5 pater',
    bossKind: 'boss_malakor',
    isMainBoss: true,
    chestTier: 4,
    themeColor: '#ef4444',
    rooms: 25,
    floors: 5,
    theme: 'citadel',
    minLevel: 50,
    maxLevel: 100,
  },
  {
    id: 'dng_svetlohrad_citadel',
    name: 'Podzemí Velkého hradu Světlohradu',
    subtitle: 'Třípatrové podzemí království hodných · Úplně dole vládne Velekrál Aurelius IV. (Úr. 120)',
    biome: 'sanctuary',
    tx: SVETLOHRAD_TX,
    ty: SVETLOHRAD_TY - 10,
    recommendedLevel: 'Úr. 85–120 · 3 patra',
    bossKind: 'boss_aurelius',
    isMainBoss: true,
    chestTier: 4,
    themeColor: '#facc15',
    rooms: 16,
    floors: 3,
    theme: 'knight',
    minLevel: 85,
    maxLevel: 120,
    loreId: 'lore_svetlohrad_king',
    floorNames: [
      'Královská síň a kasárna zlaté gardy',
      'Podzemní klenby a krypta paladinů',
      'Podzemní trůnní svatyně Velekrále Aurelia IV.',
    ],
    wardenNames: ['Kapitán zlaté gardy Leonid', 'Velmistr řádu Světla Serafin'],
  },
  {
    id: 'dng_lumeria_citadel',
    name: 'Královské podzemí hradu Lumerie',
    subtitle: 'Třípatrové klenby pod Vesperhradem · Úplně dole bdí Nejvyšší král Aldemar III. (Úr. 120)',
    biome: 'sanctuary',
    tx: VESPER_TX + 6,
    ty: VESPER_TY - 13,
    recommendedLevel: 'Úr. 82–120 · 3 patra',
    bossKind: 'boss_aldemar',
    isMainBoss: true,
    chestTier: 4,
    themeColor: '#38bdf8',
    rooms: 16,
    floors: 3,
    theme: 'knight',
    minLevel: 82,
    maxLevel: 120,
    loreId: 'lore_lumeria_king',
    floorNames: [
      'Královské klenby a kasárna Lví gardy',
      'Podzemní zbrojnice a katakomby prvních králů',
      'Safírová trůnní svatyně Nejvyššího krále Aldemara III.',
    ],
    wardenNames: ['Maršál Lví gardy Radovan', 'Strážce královské pečeti Vratislav'],
  },
  {
    id: 'int_svet_tavern',
    name: 'Hostinec U Zlatého štítu',
    subtitle: 'Vyhlášený královský šenk, večerní stoly řemeslníků a sklepní spíž',
    biome: 'sanctuary',
    tx: SVETLOHRAD_TX + 84,
    ty: SVETLOHRAD_TY + 29,
    recommendedLevel: 'Bezpečno (Interiér)',
    bossKind: 'goblin',
    kind: 'interior',
    floorStyle: 'tavern',
    chestTier: 3,
    themeColor: '#fbbf24',
    rooms: 2,
  },
  {
    id: 'int_svet_library',
    name: 'Královský archiv Světlohradu',
    subtitle: 'Síně slunečních kronik, smluv západních říší a prastarých map',
    biome: 'sanctuary',
    tx: SVETLOHRAD_TX - 28,
    ty: SVETLOHRAD_TY + 22,
    recommendedLevel: 'Bezpečno (Interiér)',
    bossKind: 'skeleton',
    kind: 'interior',
    floorStyle: 'library',
    chestTier: 3,
    themeColor: '#fde047',
    rooms: 2,
  },
  // === ENTERABLE TOWN INTERIORS ===
  {
    id: 'int_tavern',
    name: 'Hostinec U Zlomeného štítu',
    subtitle: 'Teplý krb, sklepení i tajná truhla hostinského',
    biome: 'sanctuary',
    tx: SANCTUARY_TX - 6,
    ty: SANCTUARY_TY - 6,
    recommendedLevel: 'Bezpečno (Interiér)',
    bossKind: 'goblin',
    kind: 'interior',
    floorStyle: 'tavern',
    chestTier: 1,
    themeColor: '#f59e0b',
    rooms: 2,
  },
  {
    id: 'int_townhall',
    name: 'Radnice & Síň rytířů',
    subtitle: 'Knihovna Lumerie, cechovní zbrojnice a schody do archivu',
    biome: 'sanctuary',
    tx: SANCTUARY_TX,
    ty: SANCTUARY_TY - 7,
    recommendedLevel: 'Bezpečno (Interiér)',
    bossKind: 'skeleton',
    kind: 'interior',
    floorStyle: 'library',
    chestTier: 2,
    themeColor: '#38bdf8',
    rooms: 2,
  },
  {
    id: 'javorov_crypt',
    name: 'Krypta pod kostelem Tichého plamene',
    subtitle: 'Prastará svatyně pod Javorovem — strážce Zvoník bez tváře (Mini-boss)',
    biome: 'ruins',
    tx: Math.round(SANCTUARY_TX - 17.5),
    ty: Math.round(SANCTUARY_TY - 5.2),
    recommendedLevel: 'Úr. 2–4',
    bossKind: 'skeleton',
    isMiniBoss: true,
    miniBossName: 'Zvoník bez tváře',
    kind: 'abandoned',
    floorStyle: 'chapel',
    chestTier: 2,
    themeColor: '#fbbf24',
    rooms: 3,
  },
  // === VESPERHRAD CAPITAL INTERIORS & GRAND TEMPLE UNDERCROFT ===
  {
    id: 'int_vesper_palace',
    name: 'Trůnní sál Královského hradu',
    subtitle: 'Královské nádvoří, síň rady Aldemara III. a pokladnice koruny',
    biome: 'sanctuary',
    tx: VESPER_TX,
    ty: VESPER_TY - 12,
    recommendedLevel: 'Bezpečno (Interiér)',
    bossKind: 'dark_knight',
    kind: 'interior',
    floorStyle: 'library',
    chestTier: 3,
    themeColor: '#f59e0b',
    rooms: 2,
  },
  {
    id: 'int_vesper_library',
    name: 'Knihovna starých svitků',
    subtitle: 'Tajný archiv řádu Přítmí a vzácné kroniky Lumerie',
    biome: 'sanctuary',
    tx: VESPER_TX + 14,
    ty: VESPER_TY - 5,
    recommendedLevel: 'Bezpečno (Interiér)',
    bossKind: 'skeleton',
    kind: 'interior',
    floorStyle: 'library',
    chestTier: 2,
    themeColor: '#38bdf8',
    rooms: 2,
  },
  {
    id: 'vesper_temple_crypt',
    name: 'Podzemí Velkého chrámu Přítmí',
    subtitle: 'Zakázané katakomby pod Vesperhradem — Kacířský Inkvizitor Morvran (Mini-boss)',
    biome: 'ruins',
    tx: VESPER_TX - 14,
    ty: VESPER_TY - 5,
    recommendedLevel: 'Úr. 5–7',
    bossKind: 'dark_knight',
    isMiniBoss: true,
    miniBossName: 'Kacířský Inkvizitor Morvran',
    kind: 'abandoned',
    floorStyle: 'chapel',
    chestTier: 3,
    themeColor: '#a855f7',
    rooms: 4,
  },
  // === ABANDONED BUILDINGS & CAVES WITH MINI-BOSSES & PERMANENT CHESTS ===
  {
    id: 'abnd_cottage',
    name: 'Opuštěná chýše na západě',
    subtitle: 'Zbořený dům ovládaný Stínovým lupičem (Mini-boss)',
    biome: 'forest',
    tx: 970,
    ty: 992,
    recommendedLevel: 'Úr. 2–4',
    bossKind: 'goblin',
    isMiniBoss: true,
    miniBossName: 'Stínový lupič Křivan',
    kind: 'abandoned',
    floorStyle: 'tavern',
    chestTier: 2,
    themeColor: '#fbbf24',
    rooms: 3,
  },
  {
    id: 'abnd_bandits',
    name: 'Tábor banditů u cesty',
    subtitle: 'Opevněné stany pod vedením Rudovouse (Mini-boss)',
    biome: 'forest',
    tx: 1028,
    ty: 985,
    recommendedLevel: 'Úr. 3–5',
    bossKind: 'goblin',
    isMiniBoss: true,
    miniBossName: 'Nájezdník Rudovous',
    kind: 'abandoned',
    floorStyle: 'cave',
    chestTier: 2,
    themeColor: '#fb923c',
    rooms: 3,
  },
  {
    id: 'abnd_watchtower',
    name: 'Zarostlá strážní věž',
    subtitle: 'Rozpadlá pevnost hlídaná Velitelem zbojníků (Mini-boss)',
    biome: 'forest',
    tx: 956,
    ty: 1030,
    recommendedLevel: 'Úr. 4–6',
    bossKind: 'skeleton',
    isMiniBoss: true,
    miniBossName: 'Prokletý setník Vlk',
    kind: 'abandoned',
    floorStyle: 'cellar',
    chestTier: 3,
    themeColor: '#a3e635',
    rooms: 3,
  },
  {
    id: 'abnd_chapel',
    name: 'Prokletá kaple',
    subtitle: 'Gotická zřícenina s Duchem staré kaple (Mini-boss)',
    biome: 'ruins',
    tx: 1048,
    ty: 1018,
    recommendedLevel: 'Úr. 5–7',
    bossKind: 'skeleton',
    isMiniBoss: true,
    miniBossName: 'Duch staré kaple',
    kind: 'abandoned',
    floorStyle: 'chapel',
    chestTier: 3,
    themeColor: '#c084fc',
    rooms: 3,
  },
  {
    id: 'abnd_manor',
    name: 'Zřícený panský statek',
    subtitle: 'Podzemí obývá Krvavý alchymista (Mini-boss)',
    biome: 'ruins',
    tx: 1098,
    ty: 1038,
    recommendedLevel: 'Úr. 7–9',
    bossKind: 'dark_knight',
    isMiniBoss: true,
    miniBossName: 'Krvavý alchymista Ignác',
    kind: 'abandoned',
    floorStyle: 'library',
    chestTier: 4,
    themeColor: '#f43f5e',
    rooms: 4,
  },
  {
    id: 'cave_mountain',
    name: 'Horská jeskyně ozvěn',
    subtitle: 'Kamenná štola se schody do hlubin a Horským obrem (Mini-boss)',
    biome: 'caverns',
    tx: 988,
    ty: 942,
    recommendedLevel: 'Úr. 6–8',
    bossKind: 'spider',
    isMiniBoss: true,
    miniBossName: 'Strážce štoly Křížák',
    kind: 'cave',
    floorStyle: 'cave',
    chestTier: 3,
    themeColor: '#38bdf8',
    rooms: 4,
  },
];

export const WORLD_GATE_POS = {
  tx: 1036,
  ty: 1002,
};

export interface DungeonPortal {
  id: string;
  kind: 'enter' | 'exit' | 'floor_next' | 'floor_prev';
  dungeon: DungeonDef;
  targetFloor?: number;
  x: number; // world px center
  y: number; // world px center
  label: string;
  color: string;
}

export interface WorldChunk {
  key: string;
  cx: number;
  cy: number;
  lastUsed: number;
  props: WorldProp[];
  resources: WorldResourceNode[];
  chests: WorldChest[];
  enemies: EnemyEntity[];
  torches: { x: number; y: number; color: string; radius: number }[];
}

export interface InteriorFurniture {
  id: string;
  kind: 'bar_counter' | 'bookshelf' | 'fireplace' | 'bed';
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RealmPortal {
  id: string;
  x: number;
  y: number;
  targetWorldIndex: number;
  label: string;
  color: string;
}

export interface GameWorld {
  width: number;
  height: number;
  worldIndex: number;
  isDungeon: boolean;
  dungeonDef?: DungeonDef;
  dungeonFloor?: number;
  dungeonTotalFloors?: number;
  dungeonFloorName?: string;
  getTile: (tx: number, ty: number) => TileKind;
  getBiome: (tx: number, ty: number) => BiomeId;
  getVariant: (tx: number, ty: number) => number;
  buildings: WorldBuilding[];
  props: WorldProp[];
  dungeonProps: WorldInteractableProp[];
  interiorFurniture: InteriorFurniture[];
  spikeTraps: DungeonTrap[];
  npcs: WorldNPC[];
  signposts: SignpostDef[];
  resources: WorldResourceNode[];
  chests: WorldChest[];
  enemies: EnemyEntity[];
  portals: DungeonPortal[];
  realmPortals: RealmPortal[];
  torches: { x: number; y: number; color: string; radius: number }[];
  ambientLandmarks: { x: number; y: number; label: string; color: string }[];
  // Streaming internals for overworld
  chunks: Map<string, WorldChunk>;
  staticProps: WorldProp[];
  staticTorches: { x: number; y: number; color: string; radius: number }[];
  staticChests?: WorldChest[];
  staticEnemies?: EnemyEntity[];
  activeChunkCenterKey: string;
  // Dense arrays when inside an instanced dungeon
  dungeonTiles?: TileKind[];
  dungeonVariants?: Uint8Array;
}

// Fast deterministic integer hash returning [0, 1)
function hash2D(x: number, y: number, salt = 0): number {
  let h = (x * 374761393 + y * 668265263 + salt * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

function smoothNoise(x: number, y: number, scale: number, salt = 0): number {
  const sx = x / scale;
  const sy = y / scale;
  const ix = Math.floor(sx);
  const iy = Math.floor(sy);
  const fx = sx - ix;
  const fy = sy - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy, salt);
  const b = hash2D(ix + 1, iy, salt);
  const c = hash2D(ix, iy + 1, salt);
  const d = hash2D(ix + 1, iy + 1, salt);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function isSolidTile(tile: TileKind): boolean {
  return (
    tile === 'wall_tree' ||
    tile === 'wall_rock' ||
    tile === 'wall_ruin' ||
    tile === 'wall_obsidian' ||
    tile === 'mountain_top' ||
    tile === 'mountain_face' ||
    tile === 'castle_wall' ||
    tile === 'water' ||
    tile === 'lava'
  );
}

/**
 * Deterministic biome sampler across the entire 2000 x 2000 overworld.
 * Zero memory allocation!
 */
export function sampleBiomeAt(tx: number, ty: number): BiomeId {
  // Great Good Kingdom Světlohrad (300x200) on the lush western green edge!
  if (isInsideSvetlohrad(tx, ty, 0)) return 'sanctuary';
  if (isInsideSvetlohrad(tx, ty, 28)) return 'forest';

  // Player's Own Kingdom scenic flat meadow
  if (isInsideOwnKingdomPlot(tx, ty, 4)) return 'sanctuary';

  // Sanctuary Village (Javorov) & Royal Capital (Vesperhrad) safe sanctuary bubbles
  const dSanc = Math.hypot(tx - SANCTUARY_TX, ty - SANCTUARY_TY);
  if (dSanc <= 25) return 'sanctuary';
  const dVesp = Math.hypot(tx - VESPER_TX, ty - VESPER_TY);
  if (dVesp <= 27) return 'sanctuary';

  // Keep immediate dungeon entrance zones aligned with their declared biome
  for (const d of DUNGEONS) {
    if (
      d.id === 'javorov_crypt' ||
      d.id === 'vesper_temple_crypt' ||
      d.id === 'dng_svetlohrad_citadel' ||
      d.id === 'dng_lumeria_citadel' ||
      d.kind === 'interior'
    ) {
      continue;
    }
    if (Math.hypot(tx - d.tx, ty - d.ty) <= 18) return d.biome;
  }

  // Organic warped quadrant layout around Sanctuary (1000, 1000)
  const warpX = (smoothNoise(tx, ty, 120, 11) - 0.5) * 140;
  const warpY = (smoothNoise(tx, ty, 120, 23) - 0.5) * 140;
  const rx = tx + warpX - SANCTUARY_TX;
  const ry = ty + warpY - SANCTUARY_TY;

  // Northeast: Citadel of Dusk (Obsidian & Lava)
  if (rx > 40 && ry < -60) return 'citadel';
  // Northwest & Far North: Crystal Caverns
  if (ry < -120 || (rx <= 40 && ry < -70)) return 'caverns';
  // East & Southeast: Ancient Ruins
  if (rx > 55) return 'ruins';
  // Vast West, South, and Central Belt: Whispering Forest
  return 'forest';
}

export function getBiomeAtTile(tx: number, ty: number): BiomeId {
  return sampleBiomeAt(tx, ty);
}

export interface OverworldThreatInfo {
  ring: 0 | 1 | 2 | 3 | 4 | 5;
  ringLabel: string;
  regionName: string;
  minLevel: number;
  maxLevel: number;
  color: string;
  distFromSafe: number;
}

export const OVERWORLD_THREAT_RINGS: {
  ring: 1 | 2 | 3 | 4 | 5;
  radius: number;
  ringLabel: string;
  regionName: string;
  minLevel: number;
  maxLevel: number;
  color: string;
}[] = [
  { ring: 1, radius: 105, ringLabel: 'Kruh I', regionName: 'Kraj Lumerie', minLevel: 2, maxLevel: 10, color: '#4ade80' },
  { ring: 2, radius: 215, ringLabel: 'Kruh II', regionName: 'Stará panství', minLevel: 11, maxLevel: 24, color: '#fde047' },
  { ring: 3, radius: 345, ringLabel: 'Kruh III', regionName: 'Pohraničí Přítmí', minLevel: 25, maxLevel: 42, color: '#fb923c' },
  { ring: 4, radius: 510, ringLabel: 'Kruh IV', regionName: 'Zakleté državy', minLevel: 43, maxLevel: 68, color: '#f43f5e' },
  { ring: 5, radius: 980, ringLabel: 'Kruh V', regionName: 'Vnější pustiny', minLevel: 69, maxLevel: 95, color: '#c084fc' },
];

/**
 * Computes the distance-based Threat Ring & expected enemy level range anywhere in the overworld.
 * Farther from the Safe Zones (Javorov / Vesperhrad) = systematically higher enemy levels & better rewards!
 */
export function getOverworldThreatInfo(tx: number, ty: number, worldIndex = 0): OverworldThreatInfo {
  const dSanc = Math.hypot(tx - SANCTUARY_TX, ty - SANCTUARY_TY);
  const dVesp = Math.hypot(tx - VESPER_TX, ty - VESPER_TY);
  const realmBonus = worldIndex === 0 ? 0 : worldIndex === 1 ? 35 : 75;

  if (isInsideSvetlohrad(tx, ty, 0)) {
    return {
      ring: 5,
      ringLabel: 'Velké království hodných',
      regionName: 'Světlohrad (300×200)',
      minLevel: 82 + realmBonus,
      maxLevel: 120 + realmBonus,
      color: '#facc15',
      distFromSafe: Math.round(dSanc),
    };
  }
  if (isInsideOwnKingdomPlot(tx, ty, 2)) {
    return {
      ring: 0,
      ringLabel: 'Královská parcela',
      regionName: 'Vlastní království',
      minLevel: 40,
      maxLevel: 40,
      color: '#34d399',
      distFromSafe: 0,
    };
  }

  if (dSanc <= 25 || dVesp <= 27) {
    return {
      ring: 0,
      ringLabel: 'Bezpečná zóna',
      regionName: dVesp <= 27 ? 'Vesperhrad' : 'Javorov',
      minLevel: 1,
      maxLevel: 1,
      color: '#fde68a',
      distFromSafe: 0,
    };
  }
  for (const s of SETTLEMENTS) {
    if (s.id === 'sanctuary' || s.id === 'vesperhrad' || s.id === 'svetlohrad') continue;
    if (Math.hypot(tx - s.tx, ty - s.ty) <= 12) {
      return {
        ring: 0,
        ringLabel: 'Bezpečná osada',
        regionName: s.name,
        minLevel: 1,
        maxLevel: 1,
        color: s.color,
        distFromSafe: 0,
      };
    }
  }

  // Distance grows smoothly from Sanctuary (with gentle relief around Vesperhrad's royal road)
  const effectiveDist = Math.min(dSanc, dVesp + 34);
  for (const r of OVERWORLD_THREAT_RINGS) {
    if (effectiveDist <= r.radius) {
      return {
        ring: r.ring,
        ringLabel: r.ringLabel,
        regionName: r.regionName,
        minLevel: r.minLevel + realmBonus,
        maxLevel: r.maxLevel + realmBonus,
        color: r.color,
        distFromSafe: Math.round(effectiveDist),
      };
    }
  }
  const last = OVERWORLD_THREAT_RINGS[OVERWORLD_THREAT_RINGS.length - 1];
  return {
    ring: 5,
    ringLabel: last.ringLabel,
    regionName: last.regionName,
    minLevel: last.minLevel + realmBonus,
    maxLevel: last.maxLevel + realmBonus,
    color: last.color,
    distFromSafe: Math.round(effectiveDist),
  };
}

/** Scales any spawned enemy smoothly up to a desired target level while preserving its archetype identity. */
export function scaleEnemyToTargetLevel(en: EnemyEntity, targetLevel: number) {
  const clampedTarget = Math.max(1, Math.min(120, Math.round(targetLevel)));
  if (clampedTarget <= en.level) return;
  const delta = clampedTarget - en.level;
  en.level = clampedTarget;
  en.maxHp = Math.round(en.maxHp * (1 + delta * 0.135) + delta * 22);
  en.hp = en.maxHp;
  en.dmg = Math.round(en.dmg * (1 + delta * 0.062) + delta * 1.9);
  en.defense = Math.round(en.defense + delta * 0.62);
  en.attackChance = Math.round((en.attackChance ?? 65) + delta * 1.1);
  en.blockChance = Math.min(48, Math.round((en.blockChance ?? 14) + delta * 0.28));
  en.xpReward = Math.round((en.xpReward ?? 35) * (1 + delta * 0.15) + delta * 13);
}

/** Precomputed Hub-and-Spoke Kingdom Road Network (ordered medieval highways instead of chaotic spaghetti!) */
interface RoadSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const KINGDOM_ROADS: RoadSegment[] = (() => {
  const segs: RoadSegment[] = [];
  // Primary royal highways from Javorov (1000,1000) to the 4 regional towns
  for (const s of SETTLEMENTS) {
    if (s.id === 'sanctuary' || s.id === 'svetlohrad') continue;
    segs.push({ x1: SANCTUARY_TX, y1: SANCTUARY_TY, x2: s.tx, y2: s.ty });
  }
  // Royal highway to Own Kingdom plots and onward to Světlohrad East Gate!
  segs.push({ x1: SANCTUARY_TX, y1: SANCTUARY_TY, x2: OWN_KINGDOM_TX, y2: OWN_KINGDOM_TY + 16 });
  segs.push({ x1: OWN_KINGDOM_TX, y1: OWN_KINGDOM_TY + 16, x2: SVETLOHRAD_MAX_X + 6, y2: SVETLOHRAD_TY });
  for (const plot of OWN_KINGDOM_PLOTS) {
    segs.push({ x1: SANCTUARY_TX, y1: SANCTUARY_TY, x2: plot.tx, y2: plot.ty + OWN_KINGDOM_HALF_H + 3 });
  }

  // Connect all 6 Frontier Kingdom Capitals cleanly to nearest regional hubs & inter-kingdom routes!
  const capitalHubs: { tx: number; ty: number }[] = [
    ...SETTLEMENTS.filter((s) => s.id !== 'svetlohrad').map((s) => ({ tx: s.tx, ty: s.ty })),
    { tx: SVETLOHRAD_MAX_X + 6, ty: SVETLOHRAD_TY },
  ];
  for (const rId of FRONTIER_CAPITAL_IDS) {
    const pm = POLITY_META[rId];
    let bestHub = capitalHubs[0];
    let bestDist = Infinity;
    for (const h of capitalHubs) {
      const d = Math.hypot(pm.capitalTx - h.tx, pm.capitalTy - h.ty);
      if (d < bestDist) {
        bestDist = d;
        bestHub = h;
      }
    }
    const entryY = bestHub.ty < pm.capitalTy ? pm.capitalTy - 21 : pm.capitalTy + 21;
    segs.push({ x1: bestHub.tx, y1: bestHub.ty, x2: pm.capitalTx, y2: entryY });
  }
  // Inter-capital trade & war marches so every frontier stronghold has multiple open routes
  segs.push({
    x1: POLITY_META.free_tribes.capitalTx - 23,
    y1: POLITY_META.free_tribes.capitalTy,
    x2: SVETLOHRAD_TX,
    y2: SVETLOHRAD_MAX_Y + 6,
  });
  segs.push({
    x1: POLITY_META.vardonia.capitalTx,
    y1: POLITY_META.vardonia.capitalTy + 21,
    x2: POLITY_META.eldervar.capitalTx,
    y2: POLITY_META.eldervar.capitalTy - 21,
  });
  segs.push({
    x1: POLITY_META.demon_wolves.capitalTx + 23,
    y1: POLITY_META.demon_wolves.capitalTy,
    x2: POLITY_META.eldervar.capitalTx - 23,
    y2: POLITY_META.eldervar.capitalTy,
  });
  segs.push({
    x1: POLITY_META.eldervar.capitalTx,
    y1: POLITY_META.eldervar.capitalTy + 21,
    x2: POLITY_META.shadow_pact.capitalTx,
    y2: POLITY_META.shadow_pact.capitalTy - 21,
  });
  segs.push({
    x1: POLITY_META.bone_dominion.capitalTx + 23,
    y1: POLITY_META.bone_dominion.capitalTy,
    x2: POLITY_META.shadow_pact.capitalTx - 23,
    y2: POLITY_META.shadow_pact.capitalTy,
  });
  segs.push({
    x1: POLITY_META.underdeep_realm.capitalTx + 23,
    y1: POLITY_META.underdeep_realm.capitalTy,
    x2: POLITY_META.iron_clans.capitalTx - 23,
    y2: POLITY_META.iron_clans.capitalTy,
  });

  // Connect each dungeon, border territory, abandoned site & overworld encounter to its NEAREST Settlement or Capital hub!
  const allRoadHubs: { tx: number; ty: number }[] = [
    ...capitalHubs,
    ...FRONTIER_CAPITAL_IDS.map((rId) => ({
      tx: POLITY_META[rId].capitalTx,
      ty: POLITY_META[rId].capitalTy + 21,
    })),
  ];
  const destinations: { tx: number; ty: number }[] = [
    ...DUNGEONS.filter(
      (d) =>
        d.kind !== 'interior' &&
        d.id !== 'dng_svetlohrad_citadel' &&
        d.id !== 'dng_lumeria_citadel'
    ).map((d) => ({ tx: d.tx, ty: d.ty })),
    ...OVERWORLD_ENCOUNTERS.map((e) => ({ tx: e.tx, ty: e.ty })),
    ...INITIAL_BORDER_TERRITORIES.map((bt) => ({ tx: bt.tx, ty: bt.ty + 6 })),
  ];
  for (const dest of destinations) {
    let hub = allRoadHubs[0];
    let bestD = Infinity;
    for (const s of allRoadHubs) {
      const d = Math.hypot(dest.tx - s.tx, dest.ty - s.ty);
      if (d < bestD) {
        bestD = d;
        hub = s;
      }
    }
    if (bestD > 12) {
      segs.push({ x1: hub.tx, y1: hub.ty, x2: dest.tx, y2: dest.ty });
    }
  }
  return segs;
})();

export function getKingdomRoads(): RoadSegment[] {
  return KINGDOM_ROADS;
}

/** Wide, straight 4-cardinal gate approach avenues outside every Kingdom Capital & Own Kingdom plot so NO gate is ever a dead end! */
function isOnKingdomGateAvenue(tx: number, ty: number): boolean {
  // 6 Frontier Capitals: 7-tile-wide N/S/E/W approaches extending 28 tiles beyond walls
  for (const rId of FRONTIER_CAPITAL_IDS) {
    const pm = POLITY_META[rId];
    const dx = Math.abs(tx - pm.capitalTx);
    const dy = Math.abs(ty - pm.capitalTy);
    if ((dx <= 3 && dy >= 15 && dy <= 45) || (dy <= 3 && dx >= 17 && dx <= 47)) {
      return true;
    }
  }
  // Vesperhrad: N/S/E/W approaches extending out to radius 48
  const dxV = Math.abs(tx - VESPER_TX);
  const dyV = Math.abs(ty - VESPER_TY);
  if ((dxV <= 3 && dyV >= 20 && dyV <= 48) || (dyV <= 3 && dxV >= 20 && dxV <= 48)) {
    return true;
  }
  // Světlohrad (300x200): 4 cardinal avenues outside N/S/E/W gates
  if (isInsideSvetlohrad(tx, ty, 28) && !isInsideSvetlohrad(tx, ty, 0)) {
    if (Math.abs(tx - SVETLOHRAD_TX) <= 5 || Math.abs(ty - SVETLOHRAD_TY) <= 5) {
      return true;
    }
  }
  // Own Kingdom buildable plots: N/S/E/W approaches
  for (const plot of OWN_KINGDOM_PLOTS) {
    const dxO = Math.abs(tx - plot.tx);
    const dyO = Math.abs(ty - plot.ty);
    if (
      (dxO <= 2 && dyO > OWN_KINGDOM_HALF_H && dyO <= OWN_KINGDOM_HALF_H + 18) ||
      (dyO <= 2 && dxO > OWN_KINGDOM_HALF_W && dxO <= OWN_KINGDOM_HALF_W + 18)
    ) {
      return true;
    }
  }
  return false;
}

/** Generous flat terrain clearing apron around every kingdom, stronghold, settlement, and border territory (zero mountains, cliffs, lakes, or lava blocking entrances!). */
function isInsideKingdomClearApron(tx: number, ty: number): boolean {
  if (Math.hypot(tx - SANCTUARY_TX, ty - SANCTUARY_TY) <= 32) return true;
  if (Math.hypot(tx - VESPER_TX, ty - VESPER_TY) <= 44) return true;
  if (isInsideSvetlohrad(tx, ty, 20)) return true;
  if (isInsideOwnKingdomPlot(tx, ty, 15)) return true;
  if (getFrontierCapitalAt(tx, ty, 20) !== null) return true;
  if (getBorderTerritoryPadAt(tx, ty, 9) !== null) return true;
  if (isNearSettlementPad(tx, ty, 16)) return true;
  return false;
}

function isOnHighway(tx: number, ty: number): boolean {
  if (isOnKingdomGateAvenue(tx, ty)) return true;
  // Smooth tapering deflection near Sanctuary so town entrances always line up cleanly
  const distSanc = Math.hypot(tx - SANCTUARY_TX, ty - SANCTUARY_TY);
  const sancTaper = Math.max(0, Math.min(1, (distSanc - 20) / 18));

  // Main cardinal winding royal trade roads radiating from Sanctuary (1000, 1000)
  if (ty >= 480 && ty <= 1520) {
    const swayX = (Math.sin(ty * 0.032) * 5.2 + Math.cos(ty * 0.013) * 3.4) * sancTaper;
    if (Math.abs(tx - (SANCTUARY_TX + swayX)) <= 2.1) return true;
  }
  if (tx >= 480 && tx <= 1520) {
    const swayY = (Math.sin(tx * 0.029) * 5.0 + Math.cos(tx * 0.012) * 3.2) * sancTaper;
    if (Math.abs(ty - (SANCTUARY_TY + swayY)) <= 2.1) return true;
  }

  // Ordered Hub-and-Spoke Kingdom roads & footpaths
  for (const seg of KINGDOM_ROADS) {
    const { x1, y1, x2, y2 } = seg;
    const pad = 10;
    if (
      tx < Math.min(x1, x2) - pad ||
      tx > Math.max(x1, x2) + pad ||
      ty < Math.min(y1, y2) - pad ||
      ty > Math.max(y1, y2) + pad
    ) {
      continue;
    }

    const distEnd = Math.min(Math.hypot(tx - x1, ty - y1), Math.hypot(tx - x2, ty - y2));
    const endTaper = Math.max(0, Math.min(1, (distEnd - 7) / 14));
    const seed = (x2 * 13 + y2 * 7) * 0.01;

    const midX = x2;
    const midY = y1;
    const hWave = (Math.sin(tx * 0.055 + seed) * 3.2 + Math.cos(tx * 0.024 - seed) * 1.9) * endTaper;
    const vWave = (Math.sin(ty * 0.052 - seed) * 3.2 + Math.cos(ty * 0.022 + seed) * 1.9) * endTaper;
    if (
      tx >= Math.min(x1, midX) - 2 &&
      tx <= Math.max(x1, midX) + 2 &&
      Math.abs(ty - (midY + hWave)) <= 1.5
    ) {
      return true;
    }
    if (
      ty >= Math.min(midY, y2) - 2 &&
      ty <= Math.max(midY, y2) + 2 &&
      Math.abs(tx - (midX + vWave)) <= 1.5
    ) {
      return true;
    }
  }

  return false;
}

/** Fast 9-sample clearance check so tall trees/rocks never hang over roads. */
function isNearHighway(tx: number, ty: number, r = 2): boolean {
  if (isOnHighway(tx, ty)) return true;
  if (r <= 0) return false;
  return (
    isOnHighway(tx - r, ty) ||
    isOnHighway(tx + r, ty) ||
    isOnHighway(tx, ty - r) ||
    isOnHighway(tx, ty + r) ||
    isOnHighway(tx - r, ty - r) ||
    isOnHighway(tx + r, ty - r) ||
    isOnHighway(tx - r, ty + r) ||
    isOnHighway(tx + r, ty + r)
  );
}

/** Coordinates of all enterable abandoned buildings, mountain cave & hermit camps. */
const OVERWORLD_LANDMARK_ZONES: { tx: number; ty: number; pad: number; floor: TileKind }[] = [
  { tx: 970, ty: 992, pad: 5, floor: 'dirt' },
  { tx: 1028, ty: 985, pad: 6, floor: 'dirt' },
  { tx: 956, ty: 1030, pad: 5, floor: 'cobble' },
  { tx: 1048, ty: 1018, pad: 6, floor: 'ruin_floor' },
  { tx: 1098, ty: 1038, pad: 6, floor: 'ruin_floor' },
  { tx: 988, ty: 942, pad: 6, floor: 'cavern_floor' },
  // Outpost building footprints
  { tx: 915, ty: 930, pad: 6, floor: 'cobble' },
  { tx: 1135, ty: 1050, pad: 6, floor: 'cobble' },
  { tx: 1141, ty: 1056, pad: 5, floor: 'cobble' },
  { tx: 905, ty: 805, pad: 5, floor: 'cavern_floor' },
  // Hermits living outside town
  { tx: 976, ty: 1002, pad: 4, floor: 'grass' },
  { tx: 1038, ty: 1018, pad: 4, floor: 'grass' },
  // 4 Enemy War Wagon Camps & 4 Abandoned Haunted Villages (flat custom terrain pads)
  ...OVERWORLD_ENCOUNTERS.map((e) => ({ tx: e.tx, ty: e.ty, pad: e.pad, floor: e.floor })),
];

function getLandmarkZone(tx: number, ty: number, extraPad = 0) {
  for (const z of OVERWORLD_LANDMARK_ZONES) {
    if (Math.hypot(tx - z.tx, ty - z.ty) <= z.pad + extraPad) return z;
  }
  return null;
}

function isNearSettlementPad(tx: number, ty: number, radius = 11): boolean {
  for (const s of SETTLEMENTS) {
    if (s.id === 'sanctuary' || s.id === 'svetlohrad') continue;
    if (Math.hypot(tx - s.tx, ty - s.ty) <= radius) return true;
  }
  return false;
}

function isNearDungeonPad(tx: number, ty: number, radius = 8): boolean {
  for (const d of DUNGEONS) {
    if (Math.hypot(tx - d.tx, ty - d.ty) <= radius) return true;
  }
  return false;
}

export function sampleVariantAt(tx: number, ty: number): number {
  return Math.floor(hash2D(tx, ty, 91) * 8);
}

/**
 * Pure deterministic tile generator for the 2000 x 2000 overworld.
 * Evaluates in O(1) time per tile with zero array allocation.
 */
export function sampleTileAt(tx: number, ty: number): TileKind {
  const b = sampleBiomeAt(tx, ty);

  // Outer world border walls (natural impenetrable perimeter)
  if (tx <= 4 || ty <= 4 || tx >= WORLD_W - 5 || ty >= WORLD_H - 5) {
    return b === 'citadel'
      ? 'wall_obsidian'
      : b === 'caverns'
        ? 'wall_rock'
        : b === 'ruins'
          ? 'wall_ruin'
          : 'wall_tree';
  }

  // Sanctuary Village Plaza at (1000, 1000) — blue-grey stone walkway, warm inn wood, farmland east & graveyard west!
  const dxS = tx - SANCTUARY_TX;
  const dyS = ty - SANCTUARY_TY;
  if (dxS >= -7 && dxS <= -3 && dyS >= -5 && dyS <= -2) return 'wood_floor';
  // Clean blue-grey cut stone town road & plaza (RPG Maker style!)
  if (Math.abs(dxS) <= 2 && dyS >= -7 && dyS <= 20) return 'plaza_stone';
  if (Math.abs(dxS) <= 9 && Math.abs(dyS) <= 5) return 'plaza_stone';
  // Cozy furrowed farmland soil east of town
  if (dxS >= 14 && dxS <= 22 && dyS >= -4 && dyS <= 5) return 'farmland';
  // Peaceful graveyard stone patch west of town
  if (dxS >= -22 && dxS <= -14 && dyS >= -2 && dyS <= 5) return 'grave_stone';
  if (Math.abs(dxS) <= 11 && Math.abs(dyS) <= 11) return 'cobble';
  if (Math.hypot(dxS, dyS) <= 26) return 'grass';

  // Royal Capital Vesperhrad at (1045, 885) — fortified stone ramparts, grand avenue, temple court & market square!
  const dxV = tx - VESPER_TX;
  const dyV = ty - VESPER_TY;
  const distV = Math.hypot(dxV, dyV);
  if (distV <= 28) {
    // Fortified outer stone ramparts with grand open gates on all 4 cardinal directions (North, South, West & East)
    if (distV >= 20.5 && distV <= 23.0) {
      const openNorthSouth = Math.abs(dxV) <= 3;
      const openEastWest = Math.abs(dyV) <= 3;
      if (openNorthSouth || openEastWest) return dyV > 0 ? 'stairs_down' : 'stairs_up';
      return 'castle_wall';
    }
    // Royal wooden tavern porch
    if (dxV >= -12 && dxV <= -7 && dyV >= 2 && dyV <= 5) return 'wood_floor';
    // Grand cut-stone royal avenues (all 4 cardinal gates + ring avenue around castle keep)
    if (Math.abs(dxV) <= 2 && dyV >= -24 && dyV <= 24) return 'plaza_stone';
    if (Math.abs(dyV) <= 2 && Math.abs(dxV) <= 24) return 'plaza_stone';
    if (Math.abs(Math.abs(dxV) - 7) <= 1 && dyV >= -20 && dyV <= -6) return 'plaza_stone';
    // Central Royal Square & Great Market Quarter
    if (Math.abs(dxV) <= 12 && dyV >= -8 && dyV <= 12) return 'cobble';
    // Temple of Dusk forecourt (West) & Royal Library court (East)
    if (dxV >= -17 && dxV <= -11 && dyV >= -9 && dyV <= -1) return 'plaza_stone';
    if (dxV >= 11 && dxV <= 17 && dyV >= -9 && dyV <= -1) return 'plaza_stone';
    return 'grass';
  }

  // === GREAT GOOD KINGDOM "SVĚTLOHRAD" (300 x 200 TILES) — 3 ARCHITECTURAL TIERS & 8 LIVING DISTRICTS ===
  if (isInsideSvetlohrad(tx, ty, 0)) {
    const dxK = tx - SVETLOHRAD_TX;
    const dyK = ty - SVETLOHRAD_TY;

    // Tier 1: Outer Fortified Ramparts (300x200) with 4 cardinal gates & wall-walk stairs
    const onOuterWall =
      tx <= SVETLOHRAD_MIN_X + 2 ||
      tx >= SVETLOHRAD_MAX_X - 2 ||
      ty <= SVETLOHRAD_MIN_Y + 2 ||
      ty >= SVETLOHRAD_MAX_Y - 2;
    const inOuterGate = Math.abs(dxK) <= 6 || Math.abs(dyK) <= 6;
    if (onOuterWall) {
      return inOuterGate ? 'plaza_stone' : 'castle_wall';
    }
    // Wall-walk stone steps just inside the 4 outer gates
    const nearOuterWallEdge =
      tx === SVETLOHRAD_MIN_X + 3 ||
      tx === SVETLOHRAD_MAX_X - 3 ||
      ty === SVETLOHRAD_MIN_Y + 3 ||
      ty === SVETLOHRAD_MAX_Y - 3;
    if (nearOuterWallEdge && ((Math.abs(dxK) >= 8 && Math.abs(dxK) <= 10) || (Math.abs(dyK) >= 8 && Math.abs(dyK) <= 10))) {
      return 'stairs_up';
    }

    // Tier 3: Elevated Inner Royal Citadel (110 x 80 tiles) with grand stone staircases at all 4 gates
    const inInnerBox = Math.abs(dxK) <= 55 && Math.abs(dyK) <= 40;
    const onInnerWall = inInnerBox && (Math.abs(dxK) >= 53 || Math.abs(dyK) >= 38);
    if (onInnerWall) {
      if (Math.abs(dxK) <= 4 || Math.abs(dyK) <= 4) return 'stairs_up';
      return Math.abs(dxK) <= 6 || Math.abs(dyK) <= 6 ? 'plaza_stone' : 'castle_wall';
    }

    // Grand Royal Avenues (North-South & East-West)
    if (Math.abs(dxK) <= 4 || Math.abs(dyK) <= 4) {
      if (Math.abs(dxK) <= 2 && dyK >= -14 && dyK <= 36) return 'carpet';
      return 'plaza_stone';
    }

    // Inner Citadel Marble Forecourt, Cathedral Square, Royal Archive & Golden Barracks Plaza
    if (Math.abs(dxK) <= 36 && Math.abs(dyK) <= 28) {
      if (Math.abs(dxK) <= 3 && dyK >= -15 && dyK <= 20) return 'carpet';
      if (Math.abs(dxK - -28) <= 8 && Math.abs(dyK - 20) <= 6) return 'library_floor';
      return 'plaza_stone';
    }

    // Outer defensive ring patrol avenue & mid-city cross-avenues connecting districts
    if (
      Math.abs(Math.abs(dxK) - 102) <= 2 ||
      Math.abs(Math.abs(dyK) - 68) <= 2 ||
      (Math.abs(dxK - 84) <= 2 && Math.abs(dyK) <= 70) ||
      (Math.abs(dxK + 96) <= 2 && Math.abs(dyK) <= 70)
    ) {
      return 'cobble';
    }

    // Tier 2A: NE Royal Smithy, Foundry & Alchemy Quarter (dxK: +60..+136, dyK: -64..-10)
    if (dxK >= 60 && dxK <= 136 && dyK >= -64 && dyK <= -10) {
      if (Math.abs(dxK - 84) <= 12 && Math.abs(dyK + 24) <= 10) return 'plaza_stone';
      if (Math.abs(dxK - 114) <= 10 && Math.abs(dyK + 24) <= 9) return 'plaza_stone';
      return 'cobble';
    }

    // Tier 2B: SE Grand Royal Market Square, Tavern Terrace & Burgher Quarter (dxK: +60..+136, dyK: +10..+66)
    if (dxK >= 60 && dxK <= 136 && dyK >= 10 && dyK <= 66) {
      // Warm wooden tavern courtyard terrace around U Zlatého štítu
      if (dxK >= 76 && dxK <= 92 && dyK >= 28 && dyK <= 38) return 'wood_floor';
      // Marble Grand Market Square
      if (dxK >= 62 && dxK <= 104 && dyK >= 12 && dyK <= 26) return 'plaza_stone';
      return 'cobble';
    }

    // Tier 2C: Western Agricultural Suburb — Windmill Plazas, Farmyards & Furrowed Royal Farmlands
    if (dxK <= -60 && dxK >= -138 && Math.abs(dyK) >= 10 && Math.abs(dyK) <= 66) {
      // Stone mill yards around NW & SW Windmills
      if (Math.abs(dxK + 96) <= 8 && (Math.abs(dyK + 34) <= 7 || Math.abs(dyK - 34) <= 7)) {
        return 'cobble';
      }
      // Cozy wooden farmhouse porches
      if (Math.abs(dxK + 74) <= 4 && (Math.abs(dyK + 22) <= 3 || Math.abs(dyK - 22) <= 3)) {
        return 'wood_floor';
      }
      return ((tx + Math.floor(ty / 7)) % 11) < 7 ? 'farmland' : 'grass';
    }

    // Northern & Southern Noble Garden Terraces (between x = -48..+48 outside inner citadel)
    if (Math.abs(dxK) <= 48 && Math.abs(dyK) >= 46 && Math.abs(dyK) <= 64) {
      if (Math.abs(dxK) <= 18 && Math.abs(Math.abs(dyK) - 55) <= 5) return 'plaza_stone';
      return 'cobble';
    }

    // Inner citadel stone courtyard
    if (inInnerBox) return 'cobble';
    return 'grass';
  }

  // === OWN KINGDOM BUILDABLE PLOTS (4 selectable scenic flat parcels) ===
  const ownPlotHit = getOwnKingdomPlotAt(tx, ty, 0);
  if (ownPlotHit) {
    const dxO = tx - ownPlotHit.tx;
    const dyO = ty - ownPlotHit.ty;
    if (Math.abs(dxO) <= 5 && Math.abs(dyO) <= 4) return 'plaza_stone';
    if (Math.abs(dxO) <= 2 && dyO >= 4 && dyO <= OWN_KINGDOM_HALF_H) return 'cobble';
    if (Math.abs(dxO) <= 13 && Math.abs(dyO) <= 9) return 'grass';
    return 'grass';
  }

  // === 6 FRONTIER KINGDOM CAPITALS (Vardonia, Iron Clans, Free Tribes, Eldervar, Demon Wolves, Shadow Pact) ===
  const frontierCap = getFrontierCapitalAt(tx, ty, 0);
  if (frontierCap) {
    const dxC = tx - frontierCap.capitalTx;
    const dyC = ty - frontierCap.capitalTy;
    const isEvilCap = frontierCap.category === 'evil';
    const onWall = Math.abs(dxC) >= 17 || Math.abs(dyC) >= 15;
    if (onWall) {
      // Open all 4 cardinal gates (7 tiles wide each) so no approach direction hits a blind wall!
      const northSouthGate = Math.abs(dxC) <= 3;
      const eastWestGate = Math.abs(dyC) <= 3;
      if (northSouthGate || eastWestGate) return isEvilCap ? 'ruin_floor' : 'plaza_stone';
      return isEvilCap ? 'wall_obsidian' : 'castle_wall';
    }
    if (
      (Math.abs(dxC) <= 2 && dyC >= -16 && dyC <= 16) ||
      (Math.abs(dyC) <= 2 && Math.abs(dxC) <= 16) ||
      (Math.abs(Math.abs(dxC) - 6) <= 1 && dyC >= -14 && dyC <= -3)
    ) {
      return isEvilCap ? 'citadel_floor' : 'plaza_stone';
    }
    if (Math.abs(dxC) <= 13 && Math.abs(dyC) <= 11) {
      return isEvilCap ? 'ruin_floor' : frontierCap.id === 'free_tribes' ? 'dirt' : 'cobble';
    }
    return isEvilCap ? 'citadel_floor' : 'grass';
  }

  // === 16 CONQUERABLE BORDER TERRITORIES (Villages, Watchtowers, Forts & Claimed Posts) ===
  const borderPad = getBorderTerritoryPadAt(tx, ty, 0);
  if (borderPad) {
    const distBt = Math.hypot(tx - borderPad.tx, ty - borderPad.ty);
    const isEvilBt = POLITY_META[borderPad.homeRealmId].category === 'evil';
    if (distBt <= 5.6) {
      return isEvilBt ? 'ruin_floor' : 'cobble';
    }
    return isEvilBt ? 'citadel_floor' : 'grass';
  }

  // Outpost / Settlement cobblestone plazas + warm inn wood floors (always safe & walkable!)
  if (isNearSettlementPad(tx, ty, 10)) {
    for (const s of SETTLEMENTS) {
      if (s.id === 'sanctuary' || s.id === 'vesperhrad') continue;
      if (Math.abs(tx - (s.tx - 2)) <= 2 && Math.abs(ty - (s.ty - 1)) <= 1) return 'wood_floor';
    }
    return isNearSettlementPad(tx, ty, 7) ? 'cobble' : 'grass';
  }

  // Dungeon entrance stone/theme plazas (always clear and walkable!)
  if (isNearDungeonPad(tx, ty, 7)) {
    return b === 'citadel'
      ? 'citadel_floor'
      : b === 'caverns'
        ? 'cavern_floor'
        : b === 'ruins'
          ? 'ruin_floor'
          : 'cobble';
  }

  // Handcrafted yards around abandoned buildings, mountain cave & hermit camps
  const lmZone = getLandmarkZone(tx, ty, 0);
  if (lmZone) {
    const dist = Math.hypot(tx - lmZone.tx, ty - lmZone.ty);
    if (dist <= lmZone.pad - 1) return lmZone.floor;
    return b === 'citadel' ? 'citadel_floor' : b === 'caverns' ? 'cavern_floor' : 'grass';
  }

  const onRoad = isOnHighway(tx, ty);

  // Winding organic rivers across the 2000x2000 map (bridged automatically on roads!)
  const riverWave1 = SANCTUARY_TY - 60 + Math.sin(tx * 0.015) * 45 + Math.cos(tx * 0.006) * 28;
  const riverWave2 = SANCTUARY_TX + 125 + Math.sin(ty * 0.014) * 52 + Math.cos(ty * 0.005) * 24;
  const nearRiver1 = Math.abs(ty - riverWave1) <= 2.3;
  const nearRiver2 = Math.abs(tx - riverWave2) <= 2.3;

  const inKingdomApron = isInsideKingdomClearApron(tx, ty);

  // Don't carve rivers through Sanctuary outer ring, Vesperhrad, Světlohrad, Own Kingdom, settlements, landmarks, frontier capitals, or border territories
  if (
    (nearRiver1 || nearRiver2) &&
    !inKingdomApron &&
    !isNearDungeonPad(tx, ty, 12) &&
    !getLandmarkZone(tx, ty, 4)
  ) {
    if (onRoad) {
      return b === 'citadel' ? 'ruin_floor' : 'bridge';
    }
    return b === 'citadel' ? 'lava' : 'water';
  }

  // Magma rivers inside Citadel (strictly outside kingdom aprons & bridged on roads)
  if (b === 'citadel' && !inKingdomApron) {
    const lavaStream = Math.abs(smoothNoise(tx, ty, 58, 77) - 0.5) < 0.032;
    if (lavaStream && !isNearDungeonPad(tx, ty, 10) && !getLandmarkZone(tx, ty, 3)) {
      return onRoad ? 'ruin_floor' : 'lava';
    }
  }

  // Underground lakes in Caverns & ponds in Forest (never blocking kingdom perimeters or gate approaches!)
  if ((b === 'caverns' || b === 'forest') && !inKingdomApron) {
    const lake = smoothNoise(tx, ty, 48, 37);
    if (lake > 0.86 && !onRoad && Math.hypot(dxS, dyS) > 40 && !getLandmarkZone(tx, ty, 4)) {
      return 'water';
    }
  }

  // Highways & road paths (clear unobstructed stone/dirt paving leading straight into every kingdom gate!)
  if (onRoad) {
    if (isOnKingdomGateAvenue(tx, ty)) {
      return b === 'citadel' || b === 'ruins' ? 'ruin_floor' : 'cobble';
    }
    return b === 'ruins' || b === 'citadel' ? 'ruin_floor' : 'dirt';
  }

  // Sanctuary Castle Ramparts — thoughtfully opens around East Farmstead & West Graveyard/Chapel so walls never cut through fields or graves!
  if (Math.hypot(dxS, dyS) <= 22 && Math.hypot(dxS, dyS) >= 19.5) {
    const inEastFarm = dxS >= 13 && dxS <= 23 && dyS >= -9 && dyS <= 6;
    const inWestYard = dxS >= -23 && dxS <= -13 && dyS >= -8 && dyS <= 6;
    if (!inEastFarm && !inWestYard) {
      if (Math.abs(dxS) <= 2 || Math.abs(dyS) <= 2) return 'stairs_up';
      return 'castle_wall';
    }
  }
  if (Math.abs(dxS) <= 2 && dyS >= -19 && dyS <= -17) return 'stairs_up';
  if (Math.abs(dxS) <= 2 && dyS >= 17 && dyS <= 19) return 'stairs_down';

  // Dramatic sweeping alpine mountain ridges forming cohesive natural borders & passes (never encroaching on kingdom aprons!)
  if (!inKingdomApron) {
    const northRidgeY = 936 + Math.sin(tx * 0.055) * 6 + Math.cos(tx * 0.019) * 10;
    if (Math.abs(tx - 995) <= 95 && ty >= northRidgeY - 7 && ty <= northRidgeY + 1) {
      if (Math.abs(tx - 988) <= 3 || Math.abs(tx - 1036) <= 2 || Math.abs(tx - 944) <= 2) return 'stairs_up';
      return ty > northRidgeY - 2.3 ? 'mountain_face' : 'mountain_top';
    }

    // Western forest ridge framing the valley organically
    const westRidgeX = 918 + Math.sin(ty * 0.045) * 7 + Math.cos(ty * 0.018) * 9;
    if (ty >= 955 && ty <= 1095 && tx >= westRidgeX - 6 && tx <= westRidgeX) {
      if (Math.abs(ty - 1000) <= 3 || Math.abs(ty - 1048) <= 2) return 'stairs_up';
      return tx > westRidgeX - 2.2 ? 'mountain_face' : 'mountain_top';
    }

    // Eastern ruins escarpment leading up toward the Realm Gate
    const eastRidgeX = 1108 + Math.sin(ty * 0.04) * 8 + Math.cos(ty * 0.017) * 6;
    if (ty >= 925 && ty <= 1075 && tx >= eastRidgeX && tx <= eastRidgeX + 6) {
      if (Math.abs(ty - 1000) <= 3 || Math.abs(ty - 958) <= 2) return 'stairs_up';
      return tx < eastRidgeX + 2.2 ? 'mountain_face' : 'mountain_top';
    }
  }

  // Cohesive ridge-based biome mountain ranges (skip roads, kingdom aprons & landmark yards cleanly!)
  const ridgeA = Math.abs(smoothNoise(tx, ty, 38, 53) - 0.5);
  const ridgeB = Math.abs(smoothNoise(tx, ty, 32, 89) - 0.5);
  const clearOfLandmarks = !inKingdomApron && !isNearHighway(tx, ty, 2) && !getLandmarkZone(tx, ty, 3);
  if (clearOfLandmarks) {
    if (b === 'caverns' && ridgeA < 0.052) {
      return ridgeA < 0.026 ? 'mountain_top' : 'wall_rock';
    }
    if (b === 'citadel' && ridgeB < 0.048) {
      return ridgeB < 0.024 ? 'mountain_top' : 'wall_obsidian';
    }
    if (b === 'ruins' && ridgeA < 0.036) {
      return 'wall_ruin';
    }
    if (b === 'forest' && ridgeB < 0.032 && smoothNoise(tx, ty, 24, 17) > 0.50) {
      // Never place ugly square wall_tree blocks! Generate lush dense living tree barriers inside generateChunk instead.
      return 'forest_floor';
    }
  }

  // Logical biome floor variation (NO random speckles!)
  if (b === 'forest') {
    // Open sunlit meadows stay readable grass; forest_floor ONLY forms coherent shaded groves!
    const grove = Math.sin(tx * 0.11) * Math.cos(ty * 0.10) + (smoothNoise(tx, ty, 22, 19) - 0.5) * 0.65;
    return grove > 0.24 ? 'forest_floor' : 'grass';
  }
  if (b === 'ruins') {
    // Smooth overgrown moss patches instead of random 1-tile noise
    return smoothNoise(tx, ty, 16, 41) > 0.66 ? 'grass' : 'ruin_floor';
  }
  if (b === 'caverns') {
    return 'cavern_floor';
  }
  if (b === 'citadel') {
    // Organic magma fissures instead of random single-tile cracks
    return smoothNoise(tx, ty, 18, 67) > 0.78 ? 'lava_crack' : 'citadel_floor';
  }
  return 'grass';
}

function makeProp(
  id: string,
  kind: WorldPropKind,
  wx: number,
  wy: number,
  opts?: { scale?: number; flipX?: boolean }
): WorldProp {
  const s = opts?.scale ?? 1;
  let drawW = 80;
  let drawH = 96;
  let solid = true;
  let collisionRadius = 14;
  let sway = false;
  let lightColor: string | undefined;
  let lightRadius: number | undefined;
  let isFlame = false;

  switch (kind) {
    case 'pine':
      drawW = 86 * s; drawH = 114 * s; collisionRadius = 14; sway = true; break;
    case 'oak':
      drawW = 116 * s; drawH = 108 * s; collisionRadius = 19; sway = true; break;
    case 'birch':
      drawW = 92 * s; drawH = 108 * s; collisionRadius = 14; sway = true; break;
    case 'dead_tree':
      drawW = 96 * s; drawH = 108 * s; collisionRadius = 15; break;
    case 'bush':
      drawW = 54 * s; drawH = 48 * s; solid = false; collisionRadius = 0; sway = true; break;
    case 'mushrooms':
      drawW = 48 * s; drawH = 46 * s; solid = false; collisionRadius = 0;
      lightColor = '#2dd4bf'; lightRadius = 105; break;
    case 'log':
      drawW = 68 * s; drawH = 46 * s; solid = true; collisionRadius = 14; break;
    case 'clover_rocks':
      drawW = 54 * s; drawH = 46 * s; solid = true; collisionRadius = 12; break;
    case 'lantern':
      drawW = 34 * s; drawH = 82 * s; solid = true; collisionRadius = 8;
      lightColor = '#fbbf24'; lightRadius = 185; break;
    case 'well':
      drawW = 76 * s; drawH = 84 * s; solid = true; collisionRadius = 22; break;
    case 'campfire':
      drawW = 56 * s; drawH = 52 * s; solid = true; collisionRadius = 14;
      lightColor = '#f97316'; lightRadius = 220; isFlame = true; break;
    case 'obelisk':
      drawW = 46 * s; drawH = 86 * s; solid = true; collisionRadius = 13; break;
    case 'ruin_arch':
      drawW = 96 * s; drawH = 98 * s; solid = false; collisionRadius = 0; break;
    case 'crystal_giant':
      drawW = 82 * s; drawH = 92 * s; solid = true; collisionRadius = 18;
      lightColor = '#c084fc'; lightRadius = 210; break;
    case 'crates':
      drawW = 62 * s; drawH = 54 * s; solid = true; collisionRadius = 15; break;
    case 'brazier_tall':
      drawW = 44 * s; drawH = 92 * s; solid = true; collisionRadius = 11;
      lightColor = '#ef4444'; lightRadius = 210; isFlame = true; break;
    // === Lush RPG Maker-style multi-size trees ===
    case 'giant_oak':
      drawW = 164 * s; drawH = 158 * s; collisionRadius = Math.round(22 * s); sway = true; break;
    case 'emerald_oak':
      drawW = 122 * s; drawH = 138 * s; collisionRadius = Math.round(16 * s); sway = true; break;
    case 'sapling':
      drawW = 58 * s; drawH = 74 * s; collisionRadius = Math.round(8 * s); sway = true; break;
    case 'spruce':
      drawW = 92 * s; drawH = 152 * s; collisionRadius = Math.round(13 * s); sway = true; break;
    case 'autumn_tree':
      drawW = 112 * s; drawH = 126 * s; collisionRadius = Math.round(15 * s); sway = true; break;
    case 'dead_cursed':
      drawW = 104 * s; drawH = 124 * s; collisionRadius = Math.round(15 * s); break;
    case 'stump_hollow':
      drawW = 62 * s; drawH = 60 * s; solid = true; collisionRadius = Math.round(15 * s); break;
    case 'fallen_log':
      drawW = 92 * s; drawH = 54 * s; solid = true; collisionRadius = Math.round(16 * s); break;
    // === Cozy farmstead & graveyard details ===
    case 'haystack':
      drawW = 68 * s; drawH = 68 * s; solid = true; collisionRadius = Math.round(18 * s); break;
    case 'hay_bale':
      drawW = 62 * s; drawH = 52 * s; solid = false; collisionRadius = 0; break;
    case 'scarecrow':
      drawW = 54 * s; drawH = 70 * s; solid = true; collisionRadius = 10; break;
    case 'pumpkins':
      drawW = 54 * s; drawH = 44 * s; solid = false; collisionRadius = 0; break;
    case 'firewood':
      drawW = 64 * s; drawH = 50 * s; solid = true; collisionRadius = 14; break;
    case 'barrels_cluster':
      drawW = 58 * s; drawH = 54 * s; solid = true; collisionRadius = 15; break;
    case 'gravestone':
      drawW = 46 * s; drawH = 54 * s; solid = true; collisionRadius = 11; break;
    case 'iron_lantern':
      drawW = 28 * s; drawH = 72 * s; solid = true; collisionRadius = 7;
      lightColor = '#fbbf24'; lightRadius = 175; break;
    // === Ground flora, wildflowers & rocks ===
    case 'fern':
      drawW = 48 * s; drawH = 42 * s; solid = false; collisionRadius = 0; sway = true; break;
    case 'flower_bush':
      drawW = 50 * s; drawH = 46 * s; solid = false; collisionRadius = 0; sway = true; break;
    case 'flowers_blue':
      drawW = 38 * s; drawH = 30 * s; solid = false; collisionRadius = 0; break;
    case 'flowers_yellow':
      drawW = 38 * s; drawH = 30 * s; solid = false; collisionRadius = 0; break;
    case 'roses':
      drawW = 46 * s; drawH = 44 * s; solid = false; collisionRadius = 0; sway = true; break;
    case 'moss_boulder':
      drawW = 66 * s; drawH = 60 * s; solid = true; collisionRadius = Math.round(18 * s); break;
    case 'pebbles':
      drawW = 44 * s; drawH = 32 * s; solid = false; collisionRadius = 0; break;
    case 'rock_spire':
      drawW = 84 * s; drawH = 98 * s; solid = true; collisionRadius = Math.round(22 * s); break;
    // === Fences, walls, courtyard structures & village life ===
    case 'iron_fence':
      drawW = 82 * s; drawH = 48 * s; solid = true; collisionRadius = Math.round(11 * s); break;
    case 'iron_lantern_pillar':
      drawW = 46 * s; drawH = 74 * s; solid = true; collisionRadius = Math.round(10 * s);
      lightColor = '#fbbf24'; lightRadius = 185; break;
    case 'wood_fence':
      drawW = 84 * s; drawH = 46 * s; solid = true; collisionRadius = Math.round(10 * s); break;
    case 'wood_gate':
      drawW = 88 * s; drawH = 66 * s; solid = false; collisionRadius = 0; break;
    case 'stone_wall_battlement':
      drawW = 86 * s; drawH = 72 * s; solid = true; collisionRadius = Math.round(18 * s); break;
    case 'wood_footbridge':
      drawW = 92 * s; drawH = 56 * s; solid = false; collisionRadius = 0; break;
    case 'plaza_fountain':
      drawW = 104 * s; drawH = 98 * s; solid = true; collisionRadius = Math.round(28 * s); break;
    case 'clothesline':
      drawW = 104 * s; drawH = 62 * s; solid = false; collisionRadius = 0; sway = true; break;
    // === Ruins, roadside landmarks, market stalls & waystone shrines ===
    case 'temple_pillars':
      drawW = 128 * s; drawH = 134 * s; solid = false; collisionRadius = 0; break;
    case 'broken_statue':
      drawW = 64 * s; drawH = 96 * s; solid = true; collisionRadius = Math.round(16 * s); break;
    case 'crossroads_sign':
      drawW = 68 * s; drawH = 78 * s; solid = true; collisionRadius = Math.round(9 * s); break;
    case 'merchant_cart':
      drawW = 112 * s; drawH = 88 * s; solid = true; collisionRadius = Math.round(26 * s); break;
    case 'campfire_pot':
      drawW = 78 * s; drawH = 70 * s; solid = true; collisionRadius = Math.round(18 * s);
      lightColor = '#f97316'; lightRadius = 215; isFlame = true; break;
    case 'market_tent':
      drawW = 126 * s; drawH = 96 * s; solid = true; collisionRadius = Math.round(24 * s); break;
    case 'ornate_chest':
      drawW = 66 * s; drawH = 58 * s; solid = true; collisionRadius = Math.round(16 * s); break;
    case 'waystone_shrine':
      drawW = 80 * s; drawH = 106 * s; solid = true; collisionRadius = Math.round(20 * s);
      lightColor = '#38bdf8'; lightRadius = 195; break;
    // === Authentic Andor's Trail 0.7.0 cave & settlement props ===
    case 'mine_arch':
      drawW = 112 * s; drawH = 104 * s; solid = false; collisionRadius = 0; break;
    case 'gargoyle_statue':
      drawW = 68 * s; drawH = 88 * s; solid = true; collisionRadius = Math.round(16 * s); break;
    case 'stalagmite_cluster':
      drawW = 72 * s; drawH = 74 * s; solid = true; collisionRadius = Math.round(16 * s); break;
    case 'serpent_pillar':
      drawW = 60 * s; drawH = 110 * s; solid = true; collisionRadius = Math.round(14 * s); break;
    case 'lantern_signpost':
      drawW = 66 * s; drawH = 86 * s; solid = true; collisionRadius = Math.round(9 * s);
      lightColor = '#fbbf24'; lightRadius = 155; break;
    case 'cobble_well':
      drawW = 86 * s; drawH = 90 * s; solid = true; collisionRadius = Math.round(24 * s); break;
    case 'market_crates':
      drawW = 78 * s; drawH = 60 * s; solid = true; collisionRadius = Math.round(18 * s); break;
    case 'cave_brazier':
      drawW = 54 * s; drawH = 72 * s; solid = true; collisionRadius = Math.round(12 * s);
      lightColor = '#f97316'; lightRadius = 215; isFlame = true; break;
  }

  return {
    id,
    kind,
    x: wx,
    y: wy,
    drawW: Math.round(drawW),
    drawH: Math.round(drawH),
    solid,
    collisionRadius,
    flipX: opts?.flipX ?? false,
    sway,
    lightColor,
    lightRadius,
    isFlame,
  };
}

export function makeEnemyEntity(
  id: string,
  kind: EnemyKind,
  wx: number,
  wy: number,
  opts?: { isChampion?: boolean; customName?: string; levelBoost?: number; alignment?: 'evil' | 'good' | 'neutral'; kingdomId?: import('./types').KingdomRealmId }
): EnemyEntity {
  const def = ENEMY_DEFS[kind];
  const isChamp = Boolean(opts?.isChampion);
  const hpMult = isChamp ? 2.5 : 1;
  const dmgMult = isChamp ? 1.45 : 1;
  const sizeMult = isChamp ? 1.32 : 1;
  const resolvedAlignment = opts?.alignment ?? def.alignment ?? (def.temperament === 'neutral' ? 'neutral' : 'evil');

  return {
    id,
    kind,
    name: opts?.customName ?? def.name,
    alignment: resolvedAlignment,
    kingdomId: opts?.kingdomId ?? (resolvedAlignment === 'good' ? 'svetlohrad' : undefined),
    temperament: opts?.isChampion ? 'hostile' : (def.temperament ?? 'hostile'),
    provoked: false,
    wanderAngle: Math.random() * Math.PI * 2,
    wanderTimer: 1.2 + Math.random() * 2.6,
    isBoss: def.isBoss || isChamp,
    isChampion: isChamp,
    level: def.level + (opts?.levelBoost ?? 0),
    x: wx,
    y: wy,
    spawnX: wx,
    spawnY: wy,
    vx: 0,
    vy: 0,
    facing: 1,
    hp: Math.round(def.maxHp * hpMult),
    maxHp: Math.round(def.maxHp * hpMult),
    dmg: Math.round(def.dmg * dmgMult),
    defense: def.defense + (isChamp ? 4 : 0),
    xpReward: Math.round(def.xpReward * (isChamp ? 2.2 : 1) * (1 + (opts?.levelBoost ?? 0) * 0.08)),
    attackChance: (def.attackChance ?? 65) + (isChamp ? 10 : 0) + (opts?.levelBoost ?? 0) * 2,
    blockChance: (def.blockChance ?? 14) + (isChamp ? 8 : 0) + (opts?.levelBoost ?? 0),
    activeConditions: [],
    moveSpeed: def.moveSpeed,
    attackRange: def.attackRange,
    aggroRange: def.isBoss || isChamp ? 340 : def.aggroRange,
    attackCooldown: def.attackCooldown,
    attackTimer: 0.4 + Math.random() * 0.5,
    hitFlash: 0,
    slowTimer: 0,
    animTime: Math.random() * 10,
    state: 'idle',
    telegraphTimer: 0,
    telegraphMax: 1.0,
    telegraphX: wx,
    telegraphY: wy,
    telegraphRadius: kind === 'boss_malakor' ? 108 : 88,
    specialCooldown: def.isBoss || isChamp ? 4.5 : 99,
    phase: 1,
    respawnTimer: 0,
    radius: Math.round(def.radius * (isChamp ? 1.18 : 1)),
    drawSize: Math.round(def.drawSize * sizeMult),
  };
}

function generateOverworldChunk(
  cx: number,
  cy: number,
  openedSet: Set<string>,
  worldIndex = 0
): WorldChunk {
  const seed = ((cx * 73856093) ^ (cy * 19349663) ^ 20261225) >>> 0;
  const rand = seededRand(seed);
  const startTx = cx * CHUNK_SIZE;
  const startTy = cy * CHUNK_SIZE;
  const props: WorldProp[] = [];
  const resources: WorldResourceNode[] = [];
  const chests: WorldChest[] = [];
  const enemies: EnemyEntity[] = [];
  const torches: { x: number; y: number; color: string; radius: number }[] = [];
  const key = `${cx}_${cy}`;

  // === GREAT GOOD KINGDOM "SVĚTLOHRAD" CHUNK PATROLS, LANTERNS & ROYAL GARDENS ===
  const chunkOverlapsSvetlohrad =
    startTx + CHUNK_SIZE >= SVETLOHRAD_MIN_X &&
    startTx <= SVETLOHRAD_MAX_X &&
    startTy + CHUNK_SIZE >= SVETLOHRAD_MIN_Y &&
    startTy <= SVETLOHRAD_MAX_Y;

  if (chunkOverlapsSvetlohrad) {
    // Organized Golden Kingdom Warriors patrolling inside the 300x200 fortified city!
    const patrolCount = 3 + Math.floor(rand() * 2);
    for (let i = 0; i < patrolCount; i++) {
      const tx = startTx + 4 + Math.floor(rand() * (CHUNK_SIZE - 8));
      const ty = startTy + 4 + Math.floor(rand() * (CHUNK_SIZE - 8));
      if (!isInsideSvetlohrad(tx, ty, -5)) continue;
      const tile = sampleTileAt(tx, ty);
      if (isSolidTile(tile)) continue;
      // Keep direct keep doorway clear
      if (Math.hypot(tx - SVETLOHRAD_TX, ty - (SVETLOHRAD_TY - 10)) < 6) continue;
      const distCenter = Math.hypot(tx - SVETLOHRAD_TX, ty - SVETLOHRAD_TY);
      const r = rand();
      const kind: EnemyKind =
        distCenter < 65
          ? r < 0.48
            ? 'sun_paladin'
            : r < 0.78
              ? 'royal_guard'
              : 'royal_crossbowman'
          : r < 0.52
            ? 'royal_guard'
            : r < 0.82
              ? 'royal_crossbowman'
              : 'sun_paladin';
      const en = makeEnemyEntity(
        `sv_guard_${cx}_${cy}_${i}`,
        kind,
        tx * TILE_SIZE + 16,
        ty * TILE_SIZE + 16,
        { alignment: 'good', kingdomId: 'svetlohrad' }
      );
      if (worldIndex > 0) {
        const hpScale = worldIndex === 1 ? 5.0 : 10.0;
        const dmgScale = worldIndex === 1 ? 3.2 : 6.0;
        scaleEnemyToTargetLevel(en, en.level + (worldIndex === 1 ? 35 : 75));
        en.maxHp = Math.round(en.maxHp * (hpScale / (worldIndex === 1 ? 2.1 : 3.2)));
        en.hp = en.maxHp;
        en.dmg = Math.round(en.dmg * (dmgScale / (worldIndex === 1 ? 1.8 : 2.6)));
      }
      enemies.push(en);
    }
    // Royal lanterns along avenues & scenic garden trees inside green quadrants
    for (let ly = 4; ly < CHUNK_SIZE; ly += 8) {
      for (let lx = 4; lx < CHUNK_SIZE; lx += 8) {
        const tx = startTx + lx;
        const ty = startTy + ly;
        if (!isInsideSvetlohrad(tx, ty, -4)) continue;
        const t = sampleTileAt(tx, ty);
        if (isSolidTile(t)) continue;
        const dxK = tx - SVETLOHRAD_TX;
        const dyK = ty - SVETLOHRAD_TY;
        if ((Math.abs(Math.abs(dxK) - 5) <= 1 || Math.abs(Math.abs(dyK) - 5) <= 1) && t !== 'plaza_stone') {
          const lp = makeProp(`sv_l_${key}_${lx}_${ly}`, 'lantern', tx * TILE_SIZE + 16, ty * TILE_SIZE + 16, { scale: 0.96 });
          props.push(lp);
          torches.push({ x: lp.x, y: lp.y - 36, color: '#fde047', radius: 175 });
        } else if (t === 'grass' && Math.hypot(dxK, dyK) > 36 && rand() < 0.28) {
          const tk: WorldPropKind = rand() < 0.55 ? 'emerald_oak' : 'flower_bush';
          props.push(makeProp(`sv_g_${key}_${lx}_${ly}`, tk, tx * TILE_SIZE + 16, ty * TILE_SIZE + 16, { scale: 0.9 }));
        }
      }
    }
    // Royal treasury chests scattered in city barracks & plazas
    if (rand() < 0.26) {
      const tx = startTx + 14;
      const ty = startTy + 14;
      if (isInsideSvetlohrad(tx, ty, -10) && !isSolidTile(sampleTileAt(tx, ty))) {
        const cid = `ch_sv_${cx}_${cy}`;
        chests.push({
          id: cid,
          x: tx * TILE_SIZE + 16,
          y: ty * TILE_SIZE + 16,
          biome: 'sanctuary',
          tier: 4,
          opened: openedSet.has(cid),
          label: 'Královská zbrojnice Světlohradu',
        });
      }
    }
  }

  // Place framing props around any dungeon entrance that lives in this chunk
  for (const d of DUNGEONS) {
    if (d.tx >= startTx && d.tx < startTx + CHUNK_SIZE && d.ty >= startTy && d.ty < startTy + CHUNK_SIZE) {
      const px = d.tx * TILE_SIZE + 16;
      const py = d.ty * TILE_SIZE + 16;
      const leftTorch = makeProp(`dtl_${d.id}`, d.biome === 'citadel' ? 'brazier_tall' : 'lantern', px - 72, py + 12);
      const rightTorch = makeProp(`dtr_${d.id}`, d.biome === 'citadel' ? 'brazier_tall' : 'lantern', px + 72, py + 12);
      props.push(leftTorch, rightTorch);
      if (leftTorch.lightColor && leftTorch.lightRadius) {
        torches.push({ x: leftTorch.x, y: leftTorch.y - 40, color: leftTorch.lightColor, radius: leftTorch.lightRadius });
      }
      if (rightTorch.lightColor && rightTorch.lightRadius) {
        torches.push({ x: rightTorch.x, y: rightTorch.y - 40, color: rightTorch.lightColor, radius: rightTorch.lightRadius });
      }
      if (d.biome === 'ruins' || d.biome === 'citadel') {
        props.push(makeProp(`darch_${d.id}`, 'ruin_arch', px, py - 42, { scale: 1.15 }));
        props.push(makeProp(`dgarg1_${d.id}`, 'gargoyle_statue', px - 86, py - 8, { scale: 0.92 }));
        props.push(makeProp(`dgarg2_${d.id}`, 'gargoyle_statue', px + 86, py - 8, { scale: 0.92, flipX: true }));
      } else if (d.biome === 'caverns') {
        props.push(makeProp(`dmine_${d.id}`, 'mine_arch', px, py - 38, { scale: 1.12 }));
        props.push(makeProp(`dcrys1_${d.id}`, 'crystal_giant', px - 96, py - 24, { scale: 1.0 }));
        props.push(makeProp(`dcrys2_${d.id}`, 'crystal_giant', px + 96, py - 24, { scale: 1.0, flipX: true }));
      } else {
        // Forest / Green Maze cave entrance framing
        props.push(makeProp(`dmine_${d.id}`, 'mine_arch', px, py - 36, { scale: 1.05 }));
        props.push(makeProp(`dstal1_${d.id}`, 'stalagmite_cluster', px - 90, py - 12, { scale: 0.9 }));
      }
    }
  }

  // Place framing props around any outpost settlement in this chunk
  for (const s of SETTLEMENTS) {
    if (s.id === 'sanctuary' || s.id === 'vesperhrad' || s.id === 'svetlohrad') continue;
    if (s.tx >= startTx && s.tx < startTx + CHUNK_SIZE && s.ty >= startTy && s.ty < startTy + CHUNK_SIZE) {
      const px = s.tx * TILE_SIZE + 16;
      const py = s.ty * TILE_SIZE + 16;
      const fire = makeProp(`sf_${s.id}`, 'campfire', px, py + 48);
      const l1 = makeProp(`sl1_${s.id}`, 'lantern_signpost', px - 120, py - 32);
      const l2 = makeProp(`sl2_${s.id}`, 'lantern', px + 120, py - 32);
      const crates = makeProp(`sc_${s.id}`, 'market_crates', px + 88, py + 62);
      const well = makeProp(`sw_${s.id}`, 'cobble_well', px - 96, py + 58, { scale: 0.92 });
      props.push(fire, l1, l2, crates, well);
      torches.push(
        { x: fire.x, y: fire.y - 20, color: '#f97316', radius: 220 },
        { x: l1.x, y: l1.y - 36, color: '#fbbf24', radius: 170 },
        { x: l2.x, y: l2.y - 36, color: '#fbbf24', radius: 190 }
      );
    }
  }

  // Purposeful grove, flora, ruin & landmark placement with strict road, building & anti-overlap spacing!
  const floraOptionsForest: WorldPropKind[] = ['fern', 'flower_bush', 'flowers_blue', 'flowers_yellow', 'pebbles', 'mushrooms'];
  const treeOptionsForest: WorldPropKind[] = ['giant_oak', 'emerald_oak', 'emerald_oak', 'spruce', 'spruce', 'sapling', 'autumn_tree'];
  const placedSpacing: { x: number; y: number; r: number }[] = [];
  const isLargeTree = (k: WorldPropKind) =>
    k === 'giant_oak' || k === 'emerald_oak' || k === 'spruce' || k === 'autumn_tree' || k === 'dead_cursed';
  const isMicroFlora = (k: WorldPropKind) =>
    k === 'flowers_blue' || k === 'flowers_yellow' || k === 'pebbles' || k === 'fern' || k === 'mushrooms' || k === 'flower_bush' || k === 'roses';
  const hasClearSpacing = (wx: number, wy: number, minR: number) => {
    for (let i = 0; i < placedSpacing.length; i++) {
      const sp = placedSpacing[i];
      if (Math.hypot(wx - sp.x, wy - sp.y) < Math.max(minR, sp.r)) return false;
    }
    return true;
  };

  // Place guiding roadside lanterns cleanly off the road edge on major routes (never blocking traffic!)
  for (let ly = 2; ly < CHUNK_SIZE - 2; ly += 10) {
    for (let lx = 2; lx < CHUNK_SIZE - 2; lx += 10) {
      const tx = startTx + lx;
      const ty = startTy + ly;
      if (Math.hypot(tx - SANCTUARY_TX, ty - SANCTUARY_TY) < 28) continue;
      if (Math.hypot(tx - VESPER_TX, ty - VESPER_TY) < 29) continue;
      if (isOnHighway(tx, ty)) continue;
      if (isNearSettlementPad(tx, ty, 12) || isNearDungeonPad(tx, ty, 8) || getLandmarkZone(tx, ty, 2)) continue;
      const t = sampleTileAt(tx, ty);
      if (isSolidTile(t) || t === 'stairs_up' || t === 'stairs_down') continue;
      if (isOnHighway(tx - 1, ty) || isOnHighway(tx + 1, ty) || isOnHighway(tx, ty - 1) || isOnHighway(tx, ty + 1)) {
        const b = sampleBiomeAt(tx, ty);
        const guideKind: WorldPropKind = b === 'citadel' ? 'brazier_tall' : 'iron_lantern';
        const wx = tx * TILE_SIZE + 16;
        const wy = ty * TILE_SIZE + 16;
        const lp = makeProp(`rl_${key}_${lx}_${ly}`, guideKind, wx, wy, { scale: 0.94 });
        props.push(lp);
        placedSpacing.push({ x: wx, y: wy, r: 58 });
        if (lp.lightColor && lp.lightRadius) {
          torches.push({ x: lp.x, y: lp.y - 34, color: lp.lightColor, radius: lp.lightRadius * 0.9 });
        }
      }
    }
  }

  for (let ly = 0; ly < CHUNK_SIZE; ly += 2) {
    for (let lx = 0; lx < CHUNK_SIZE; lx += 2) {
      const tx = startTx + lx + Math.floor(rand() * 2);
      const ty = startTy + ly + Math.floor(rand() * 2);
      if (tx < 6 || ty < 6 || tx >= WORLD_W - 6 || ty >= WORLD_H - 6) continue;
      if (Math.hypot(tx - SANCTUARY_TX, ty - SANCTUARY_TY) < 28) continue;
      if (Math.hypot(tx - VESPER_TX, ty - VESPER_TY) < 35) continue;
      if (isInsideSvetlohrad(tx, ty, 10)) continue;
      if (isInsideOwnKingdomPlot(tx, ty, 9)) continue;
      if (getFrontierCapitalAt(tx, ty, 12)) continue;
      if (getBorderTerritoryPadAt(tx, ty, 6)) continue;
      if (isNearSettlementPad(tx, ty, 13)) continue;
      if (isNearDungeonPad(tx, ty, 9)) continue;
      if (getLandmarkZone(tx, ty, 2)) continue;
      if (isOnHighway(tx, ty)) continue;

      const t = sampleTileAt(tx, ty);
      if (isSolidTile(t) || t === 'stairs_up' || t === 'stairs_down' || t === 'bridge') continue;

      const nearRoad = isNearHighway(tx, ty, 2);
      const northTile = sampleTileAt(tx, ty - 1);
      const southTile = sampleTileAt(tx, ty + 1);
      const nearCliffOrWall =
        northTile === 'mountain_face' ||
        northTile === 'castle_wall' ||
        northTile === 'stairs_up' ||
        southTile === 'stairs_up';

      const b = sampleBiomeAt(tx, ty);
      const r = rand();
      const flip = rand() < 0.5;
      const wx = tx * TILE_SIZE + 8 + Math.floor(rand() * 16);
      const wy = ty * TILE_SIZE + 8 + Math.floor(rand() * 16);
      let candidateKind: WorldPropKind | null = null;
      let scale = 1.0;

      if (b === 'forest') {
        // Dense living tree thicket along former ridge belts (never around kingdom clearing aprons!)
        const ridgeB = Math.abs(smoothNoise(tx, ty, 32, 89) - 0.5);
        const inThicket = !isInsideKingdomClearApron(tx, ty) && ridgeB < 0.036 && smoothNoise(tx, ty, 24, 17) > 0.46;
        const inGrove = t === 'forest_floor';
        if (inThicket && !nearRoad && !nearCliffOrWall) {
          const densePick: WorldPropKind[] = ['spruce', 'spruce', 'giant_oak', 'emerald_oak', 'emerald_oak', 'autumn_tree'];
          candidateKind = densePick[Math.floor(rand() * densePick.length)];
          scale = candidateKind === 'giant_oak' ? 0.96 + rand() * 0.2 : 0.9 + rand() * 0.26;
        } else if (inGrove && !nearRoad && !nearCliffOrWall && r < 0.48) {
          candidateKind = treeOptionsForest[Math.floor(rand() * treeOptionsForest.length)];
          scale = candidateKind === 'giant_oak' ? 0.92 + rand() * 0.24 : candidateKind === 'sapling' ? 0.78 + rand() * 0.34 : 0.82 + rand() * 0.32;
        } else if (inGrove && !nearRoad && r < 0.56) {
          candidateKind = rand() < 0.5 ? 'stump_hollow' : 'fallen_log';
          scale = 0.82 + rand() * 0.24;
        } else if (!inGrove && !nearRoad && !nearCliffOrWall && r < 0.045) {
          // Occasional solitary scenic tree framing meadows
          candidateKind = rand() < 0.6 ? 'emerald_oak' : 'sapling';
          scale = 0.84 + rand() * 0.22;
        } else if (!nearRoad && r < 0.14) {
          candidateKind = 'moss_boulder';
          scale = 0.76 + rand() * 0.34;
        } else if (r < 0.48) {
          candidateKind = floraOptionsForest[Math.floor(rand() * floraOptionsForest.length)];
          scale = 0.75 + rand() * 0.35;
        }
      } else if (b === 'ruins') {
        if (!nearRoad && !nearCliffOrWall && r < 0.032) { candidateKind = 'temple_pillars'; scale = 0.95 + rand() * 0.15; }
        else if (!nearRoad && r < 0.065) { candidateKind = 'broken_statue'; scale = 0.9 + rand() * 0.2; }
        else if (!nearRoad && r < 0.082) { candidateKind = 'waystone_shrine'; scale = 0.9; }
        else if (!nearRoad && !nearCliffOrWall && r < 0.13) { candidateKind = rand() < 0.6 ? 'dead_cursed' : 'autumn_tree'; scale = 0.84 + rand() * 0.26; }
        else if (!nearRoad && r < 0.165) { candidateKind = 'obelisk'; scale = 0.85 + rand() * 0.22; }
        else if (!nearRoad && r < 0.21) { candidateKind = 'gravestone'; scale = 0.85 + rand() * 0.24; }
        else if (!nearRoad && r < 0.27) { candidateKind = rand() < 0.5 ? 'moss_boulder' : 'rock_spire'; scale = 0.75 + rand() * 0.36; }
        else if (r < 0.40) { candidateKind = rand() < 0.5 ? 'roses' : 'pebbles'; scale = 0.8 + rand() * 0.3; }
      } else if (b === 'caverns') {
        if (!nearRoad && r < 0.022) { candidateKind = 'waystone_shrine'; scale = 0.9; }
        else if (!nearRoad && r < 0.13) { candidateKind = 'crystal_giant'; scale = 0.72 + rand() * 0.42; }
        else if (!nearRoad && r < 0.23) { candidateKind = 'rock_spire'; scale = 0.76 + rand() * 0.42; }
        else if (r < 0.34) { candidateKind = rand() < 0.55 ? 'mushrooms' : 'pebbles'; scale = 0.8 + rand() * 0.35; }
      } else if (b === 'citadel') {
        if (!nearRoad && r < 0.06) { candidateKind = 'brazier_tall'; scale = 0.95; }
        else if (!nearRoad && r < 0.095) { candidateKind = 'broken_statue'; scale = 1.0; }
        else if (!nearRoad && !nearCliffOrWall && r < 0.15) { candidateKind = 'dead_cursed'; scale = 0.86 + rand() * 0.3; }
        else if (!nearRoad && r < 0.23) { candidateKind = 'rock_spire'; scale = 0.82 + rand() * 0.42; }
        else if (!nearRoad && r < 0.28) { candidateKind = 'obelisk'; scale = 0.92; }
        else if (r < 0.35) { candidateKind = 'pebbles'; scale = 0.85 + rand() * 0.3; }
      }

      if (!candidateKind) continue;

      // Enforce clean anti-overlap spacing rules (thicket belts plant real tightly-packed tree walls!)
      const isThicketBelt =
        b === 'forest' &&
        Math.abs(smoothNoise(tx, ty, 32, 89) - 0.5) < 0.036 &&
        smoothNoise(tx, ty, 24, 17) > 0.46;
      const reqSpace = isLargeTree(candidateKind)
        ? isThicketBelt
          ? 52
          : candidateKind === 'giant_oak' ? 114 : 88
        : isMicroFlora(candidateKind)
          ? 28
          : 58;
      if (!isMicroFlora(candidateKind) && !hasClearSpacing(wx, wy, reqSpace)) continue;

      const prop = makeProp(`p_${key}_${lx}_${ly}`, candidateKind, wx, wy, { scale, flipX: flip });
      props.push(prop);
      if (!isMicroFlora(candidateKind)) {
        placedSpacing.push({ x: wx, y: wy, r: isThicketBelt ? 46 : isLargeTree(candidateKind) ? 68 : 44 });
      }
      if (prop.lightColor && prop.lightRadius) {
        torches.push({ x: prop.x, y: prop.y - prop.drawH * 0.3, color: prop.lightColor, radius: prop.lightRadius });
      }
    }
  }

  // Deterministic resource nodes (1–2 per chunk outside Sanctuary, strictly off roads & buildings!)
  const resCount = Math.hypot(startTx + 16 - SANCTUARY_TX, startTy + 16 - SANCTUARY_TY) < 26 ? 0 : 1 + (rand() < 0.55 ? 1 : 0);
  for (let i = 0; i < resCount; i++) {
    const tx = startTx + 4 + Math.floor(rand() * (CHUNK_SIZE - 8));
    const ty = startTy + 4 + Math.floor(rand() * (CHUNK_SIZE - 8));
    if (
      isSolidTile(sampleTileAt(tx, ty)) ||
      isNearDungeonPad(tx, ty, 8) ||
      getLandmarkZone(tx, ty, 2) ||
      getFrontierCapitalAt(tx, ty, 4) ||
      getBorderTerritoryPadAt(tx, ty, 3) ||
      isNearHighway(tx, ty, 1)
    )
      continue;
    const b = sampleBiomeAt(tx, ty);
    if (b === 'sanctuary') continue;

    let kind: WorldResourceNode['kind'] = 'wood';
    let name = 'Temné dřevo';
    let itemDefId = 'mat_wood';
    let iconIndex = 248;
    if (b === 'forest') {
      const rr = rand();
      if (rr < 0.4) { kind = 'wood'; name = 'Temné dřevo'; itemDefId = 'mat_wood'; iconIndex = 248; }
      else if (rr < 0.78) { kind = 'herb'; name = 'Měsíční bylina'; itemDefId = 'mat_herb'; iconIndex = 260; }
      else { kind = 'mushroom'; name = 'Zářící houba'; itemDefId = 'mat_mushroom'; iconIndex = 261; }
    } else if (b === 'ruins') {
      kind = 'iron_ore'; name = 'Železná ruda'; itemDefId = 'mat_iron'; iconIndex = 244;
    } else if (b === 'caverns') {
      if (rand() < 0.55) { kind = 'mithril_ore'; name = 'Mithrilová ruda'; itemDefId = 'mat_mithril'; iconIndex = 245; }
      else { kind = 'crystal'; name = 'Arkánní krystal'; itemDefId = 'mat_crystal'; iconIndex = 252; }
    } else {
      kind = 'crystal'; name = 'Arkánní krystal'; itemDefId = 'mat_crystal'; iconIndex = 252;
    }

    resources.push({
      id: `res_${cx}_${cy}_${i}`,
      kind,
      name,
      x: tx * TILE_SIZE + 16,
      y: ty * TILE_SIZE + 16,
      biome: b,
      itemDefId,
      amountMin: 1,
      amountMax: 3,
      harvestTime: 0.9,
      respawnTimer: 0,
      maxRespawn: 28,
      iconIndex,
    });
  }

  // Deterministic wild treasure chests (~28% of chunks outside Sanctuary, tucked cleanly off roads!)
  if (rand() < 0.28) {
    const tx = startTx + 6 + Math.floor(rand() * (CHUNK_SIZE - 12));
    const ty = startTy + 6 + Math.floor(rand() * (CHUNK_SIZE - 12));
    const b = sampleBiomeAt(tx, ty);
    if (
      b !== 'sanctuary' &&
      !isSolidTile(sampleTileAt(tx, ty)) &&
      !isNearDungeonPad(tx, ty, 8) &&
      !getLandmarkZone(tx, ty, 2) &&
      !isNearHighway(tx, ty, 1)
    ) {
      const cid = `ch_${cx}_${cy}`;
      const tier: 1 | 2 | 3 | 4 = b === 'citadel' ? 4 : b === 'caverns' ? 3 : b === 'ruins' ? 2 : 1;
      chests.push({
        id: cid,
        x: tx * TILE_SIZE + 16,
        y: ty * TILE_SIZE + 16,
        biome: b,
        tier,
        opened: openedSet.has(cid),
        label: b === 'citadel' ? 'Truhla Přítmí' : b === 'caverns' ? 'Křišťálová truhla' : b === 'ruins' ? 'Relikviář ruin' : 'Skrytá truhla hvozdu',
      });
    }
  }

  // Purposeful ecological & pack-based wild spawns (organized soldiers & ghosts live in War Camps & Haunted Villages!)
  const hasAdjacentWater = (tx: number, ty: number) =>
    sampleTileAt(tx - 1, ty) === 'water' ||
    sampleTileAt(tx + 1, ty) === 'water' ||
    sampleTileAt(tx, ty - 1) === 'water' ||
    sampleTileAt(tx, ty + 1) === 'water' ||
    sampleTileAt(tx - 2, ty) === 'water' ||
    sampleTileAt(tx + 2, ty) === 'water';

  const enemyCount = 2 + Math.floor(rand() * 2); // 2-3 intentional groups per chunk (no chaotic spam)
  for (let i = 0; i < enemyCount; i++) {
    const tx = startTx + 5 + Math.floor(rand() * (CHUNK_SIZE - 10));
    const ty = startTy + 5 + Math.floor(rand() * (CHUNK_SIZE - 10));
    const distSanc = Math.hypot(tx - SANCTUARY_TX, ty - SANCTUARY_TY);
    const distVesp = Math.hypot(tx - VESPER_TX, ty - VESPER_TY);
    if (distSanc < 22) continue;
    if (distVesp < 25) continue;
    if (isNearSettlementPad(tx, ty, 13)) continue;
    if (isNearDungeonPad(tx, ty, 7)) continue;
    if (getLandmarkZone(tx, ty, 3)) continue;
    const tile = sampleTileAt(tx, ty);
    if (isSolidTile(tile)) continue;
    const b = sampleBiomeAt(tx, ty);
    if (b === 'sanctuary') continue;

    // Right outside village borders, only spawn peaceful neutral wildlife (caterpillars, stags, bees, boars, crabs)
    const isPastoralBuffer = distSanc < 30 || distVesp < 32;
    const nearWater = hasAdjacentWater(tx, ty);
    let kind: EnemyKind = 'wolf';
    let packSize = 1;
    const r = rand();
    if (nearWater && (b === 'forest' || isPastoralBuffer)) {
      kind = r < 0.68 ? 'river_crab' : 'venom_snake';
      packSize = kind === 'river_crab' ? 2 : 1;
    } else if (isPastoralBuffer) {
      if (r < 0.34) kind = 'caterpillar';
      else if (r < 0.58) kind = 'forest_stag';
      else if (r < 0.78) kind = 'giant_bee';
      else kind = 'wild_boar';
      if (kind === 'caterpillar' || kind === 'forest_stag') packSize = 2;
    } else if (b === 'forest') {
      if (tile === 'forest_floor' && r < 0.42) {
        // Cohesive wolf packs prowling deep mossy forest groves
        kind = 'wolf';
        packSize = 2 + (rand() < 0.45 ? 1 : 0);
      } else if (r < 0.14) {
        kind = 'caterpillar';
        packSize = 2;
      } else if (r < 0.28) {
        kind = 'forest_stag';
        packSize = 2;
      } else if (r < 0.4) kind = 'giant_bee';
      else if (r < 0.52) kind = 'wild_boar';
      else if (r < 0.62) kind = 'forest_bear';
      else if (r < 0.7) kind = 'moss_beetle';
      else if (r < 0.84) {
        kind = 'goblin';
        packSize = 2;
      } else kind = 'venom_snake';
    } else if (b === 'ruins') {
      if (r < 0.12) kind = 'moss_beetle';
      else if (r < 0.22) kind = 'stone_turtle';
      else if (r < 0.46) {
        kind = 'skeleton';
        packSize = 2;
      } else if (r < 0.62) kind = 'skeleton_archer';
      else if (r < 0.76) kind = 'cultist';
      else if (r < 0.88) kind = 'wraith';
      else if (r < 0.95) kind = 'ruin_ogre';
      else kind = 'dark_knight';
    } else if (b === 'caverns') {
      if (r < 0.14) kind = 'crystal_slime';
      else if (r < 0.26) kind = 'glow_moth';
      else if (r < 0.48) {
        kind = 'spider';
        packSize = 2;
      } else if (r < 0.68) {
        kind = 'cave_bat';
        packSize = 2;
      } else if (r < 0.82) kind = 'gargoyle';
      else if (r < 0.94) kind = 'crystal_elemental';
      else kind = 'dark_knight';
    } else {
      if (r < 0.1) kind = 'magma_scarab';
      else if (r < 0.24) {
        kind = 'lava_imp';
        packSize = 2;
      } else if (r < 0.38) {
        kind = 'hellhound';
        packSize = 2;
      } else if (r < 0.52) kind = 'dark_knight';
      else if (r < 0.64) kind = 'obsidian_sentinel';
      else if (r < 0.74) kind = 'blood_templar';
      else if (r < 0.82) kind = 'crimson_executioner';
      else if (r < 0.89) kind = 'dusk_inquisitor';
      else if (r < 0.95) kind = 'soul_reaper';
      else kind = 'ash_wyvern';
    }

    const threat = getOverworldThreatInfo(tx, ty, worldIndex);
    const isNeutralWildlife =
      kind === 'caterpillar' ||
      kind === 'forest_stag' ||
      kind === 'giant_bee' ||
      kind === 'wild_boar' ||
      kind === 'river_crab' ||
      kind === 'moss_beetle' ||
      kind === 'stone_turtle' ||
      kind === 'glow_moth' ||
      kind === 'magma_scarab';

    for (let p = 0; p < packSize; p++) {
      const ptx = p === 0 ? tx : tx + (p === 1 ? 2 : -2);
      const pty = p === 0 ? ty : ty + (p === 1 ? 1 : 2);
      if (isSolidTile(sampleTileAt(ptx, pty))) continue;
      if (getLandmarkZone(ptx, pty, 2)) continue;
      const wx = ptx * TILE_SIZE + 16;
      const wy = pty * TILE_SIZE + 16;
      const en = makeEnemyEntity(`en_${cx}_${cy}_${i}_${p}`, kind, wx, wy);
      // Distance-based Overworld Scaling: the farther from Sanctuary, the higher level & stronger the foes!
      if (threat.ring > 0) {
        const span = Math.max(1, threat.maxLevel - threat.minLevel);
        const distLvl = threat.minLevel + Math.floor(rand() * (span + 1));
        const desired = isNeutralWildlife ? Math.min(distLvl, Math.max(en.level, Math.round(distLvl * 0.68))) : distLvl;
        scaleEnemyToTargetLevel(en, desired);
        if (worldIndex > 0) {
          const extraHp = worldIndex === 1 ? 2.2 : 3.4;
          const extraDmg = worldIndex === 1 ? 1.7 : 2.5;
          en.maxHp = Math.round(en.maxHp * extraHp);
          en.hp = en.maxHp;
          en.dmg = Math.round(en.dmg * extraDmg);
          en.xpReward = Math.round((en.xpReward ?? 50) * (worldIndex === 1 ? 2.4 : 4.5));
        }
      }
      enemies.push(en);
    }
  }

  // === HANDCRAFTED OUTER-WORLD THEMED MINI-SITES (eliminates empty wilderness — always something ordered to discover!) ===
  const midTx = startTx + 16;
  const midTy = startTy + 16;
  const midDistSanc = Math.hypot(midTx - SANCTUARY_TX, midTy - SANCTUARY_TY);
  const midDistVesp = Math.hypot(midTx - VESPER_TX, midTy - VESPER_TY);
  if (
    midDistSanc > 36 &&
    midDistVesp > 36 &&
    !isNearSettlementPad(midTx, midTy, 16) &&
    !isNearDungeonPad(midTx, midTy, 12) &&
    !getLandmarkZone(midTx, midTy, 7) &&
    !isNearHighway(midTx, midTy, 3) &&
    !isSolidTile(sampleTileAt(midTx, midTy)) &&
    rand() < 0.56
  ) {
    const siteBiome = sampleBiomeAt(midTx, midTy);
    const siteThreat = getOverworldThreatInfo(midTx, midTy, worldIndex);
    if (siteBiome !== 'sanctuary' && siteThreat.ring > 0) {
      type MiniSiteKind = 'slime_pool' | 'knight_post' | 'mage_circle' | 'bandit_ambush' | 'grave_ring';
      const siteOptions: MiniSiteKind[] =
        siteBiome === 'forest'
          ? ['bandit_ambush', 'slime_pool', 'knight_post', 'grave_ring']
          : siteBiome === 'ruins'
            ? ['mage_circle', 'knight_post', 'grave_ring', 'bandit_ambush']
            : siteBiome === 'caverns'
              ? ['slime_pool', 'mage_circle', 'grave_ring']
              : ['knight_post', 'mage_circle', 'grave_ring'];
      const siteKind = siteOptions[Math.floor(rand() * siteOptions.length)];
      const sx = midTx * TILE_SIZE + 16;
      const sy = midTy * TILE_SIZE + 16;
      const siteTier: 1 | 2 | 3 | 4 =
        siteThreat.ring >= 4 ? 4 : siteThreat.ring === 3 ? 3 : siteThreat.ring === 2 ? 2 : 1;

      const addSiteProp = (suffix: string, kind: WorldPropKind, dx: number, dy: number, scale = 0.96) => {
        const px = sx + dx * TILE_SIZE;
        const py = sy + dy * TILE_SIZE;
        if (isSolidTile(sampleTileAt(Math.floor(px / TILE_SIZE), Math.floor(py / TILE_SIZE)))) return;
        const p = makeProp(`ms_${cx}_${cy}_${suffix}`, kind, px, py, { scale });
        props.push(p);
        if (p.lightColor && p.lightRadius) {
          torches.push({ x: p.x, y: p.y - 28, color: p.lightColor, radius: p.lightRadius });
        }
      };

      const siteSquad: [EnemyKind, number, number][] = [];
      let chestLabel = 'Poklad divočiny';

      if (siteKind === 'slime_pool') {
        chestLabel = 'Alchymistická truhla slizové tůně';
        addSiteProp('m1', 'mushrooms', -1.8, -1.2, 1.08);
        addSiteProp('m2', 'mushrooms', 1.8, -1.0, 1.05);
        addSiteProp('m3', 'mushrooms', 0, 1.8, 1.12);
        addSiteProp('r1', 'clover_rocks', -2.6, 1.1, 0.95);
        addSiteProp('r2', 'clover_rocks', 2.6, 1.2, 0.95);
        siteSquad.push(
          ['crystal_slime', -2.2, -2.0],
          ['crystal_slime', 2.2, -1.8],
          ['crystal_slime', 0, 2.6],
          [siteThreat.ring >= 3 ? 'crystal_elemental' : 'moss_beetle', 0.4, -2.6]
        );
      } else if (siteKind === 'knight_post') {
        chestLabel = 'Zbrojní truhla rytířské hlídky';
        addSiteProp('b1', 'brazier_tall', -2.2, -1.8, 0.95);
        addSiteProp('b2', 'brazier_tall', 2.2, -1.8, 0.95);
        addSiteProp('st', 'gargoyle_statue', 0, -2.4, 0.92);
        addSiteProp('cr', 'market_crates', -2.4, 1.4, 0.92);
        siteSquad.push(
          ['dark_knight', -2.4, 0.4],
          ['dark_knight', 2.4, 0.4],
          [siteThreat.ring >= 3 ? 'blood_templar' : 'skeleton_archer', 0, 2.2],
          [siteThreat.ring >= 4 ? 'crimson_executioner' : 'skeleton', 2.0, -2.4]
        );
      } else if (siteKind === 'mage_circle') {
        chestLabel = 'Arkánní truhla zlých mágů';
        addSiteProp('ob', 'obelisk', 0, -1.6, 1.02);
        addSiteProp('c1', 'crystal_giant', -2.5, -1.2, 0.88);
        addSiteProp('c2', 'crystal_giant', 2.5, -1.2, 0.88);
        addSiteProp('br', 'cave_brazier', 0, 2.0, 0.94);
        siteSquad.push(
          ['cultist', -2.6, 1.2],
          ['cultist', 2.6, 1.2],
          [siteThreat.ring >= 3 ? 'dusk_inquisitor' : 'wraith', 0, 2.8],
          [siteThreat.ring >= 3 ? 'dusk_lich' : 'cultist', 0, -2.8]
        );
      } else if (siteKind === 'bandit_ambush') {
        chestLabel = 'Uloupená truhla banditů';
        addSiteProp('cf', 'campfire', 0, 0.4, 1.0);
        addSiteProp('cr1', 'market_crates', -2.4, -1.2, 0.96);
        addSiteProp('cr2', 'crates', 2.3, -1.0, 0.94);
        addSiteProp('lg', 'log', 0, -2.4, 1.0);
        siteSquad.push(
          ['bandit', -2.8, 0.8],
          ['bandit', 2.8, 0.8],
          ['goblin', -1.4, 2.6],
          ['bandit', 1.6, 2.4]
        );
      } else {
        chestLabel = 'Relikviář zapomenuté hrobky';
        addSiteProp('g1', 'gravestone', -2.2, -1.4, 0.98);
        addSiteProp('g2', 'gravestone', 2.2, -1.4, 0.98);
        addSiteProp('g3', 'gravestone', -1.8, 1.8, 0.95);
        addSiteProp('g4', 'gravestone', 1.8, 1.8, 0.95);
        addSiteProp('dt', 'dead_cursed', 0, -2.8, 1.02);
        siteSquad.push(
          ['wraith', -2.6, 0.2],
          ['wraith', 2.6, 0.2],
          ['skeleton_archer', 0, 2.8],
          [siteThreat.ring >= 3 ? 'soul_reaper' : 'skeleton', 0, -1.8]
        );
      }

      const mcid = `ch_site_${cx}_${cy}`;
      chests.push({
        id: mcid,
        x: sx,
        y: sy - 10,
        biome: siteBiome,
        tier: siteTier,
        opened: openedSet.has(mcid),
        label: chestLabel,
      });

      const baseTargetLvl = Math.round((siteThreat.minLevel + siteThreat.maxLevel) * 0.52);
      siteSquad.forEach(([sk, dx, dy], sIdx) => {
        const etx = Math.floor((sx + dx * TILE_SIZE) / TILE_SIZE);
        const ety = Math.floor((sy + dy * TILE_SIZE) / TILE_SIZE);
        if (isSolidTile(sampleTileAt(etx, ety))) return;
        const en = makeEnemyEntity(`ms_en_${cx}_${cy}_${sIdx}`, sk, sx + dx * TILE_SIZE, sy + dy * TILE_SIZE, {
          isChampion: sIdx === 3 && siteThreat.ring >= 2,
        });
        scaleEnemyToTargetLevel(en, baseTargetLvl + (sIdx === 3 ? 2 : 0));
        enemies.push(en);
      });
    }
  }

  return {
    key,
    cx,
    cy,
    lastUsed: performance.now(),
    props,
    resources,
    chests,
    enemies,
    torches,
  };
}

function rebuildActiveListsFromChunks(world: GameWorld) {
  if (world.isDungeon) return;
  const props: WorldProp[] = [...world.staticProps];
  const resources: WorldResourceNode[] = [];
  const chests: WorldChest[] = [...(world.staticChests ?? [])];
  const enemies: EnemyEntity[] = [...(world.staticEnemies ?? [])];
  const torches = [...world.staticTorches];

  for (const chunk of world.chunks.values()) {
    props.push(...chunk.props);
    resources.push(...chunk.resources);
    chests.push(...chunk.chests);
    enemies.push(...chunk.enemies);
    torches.push(...chunk.torches);
  }

  // Preserve live dynamically spawned units (betrayed knights, paid barracks recruits, border garrisons, player army, expeditions, sieges)
  if (world.enemies && world.enemies.length > 0) {
    const seenIds = new Set(enemies.map((e) => e.id));
    for (const live of world.enemies) {
      if (live.state === 'dead' || seenIds.has(live.id)) continue;
      const isDynamicUnit =
        live.isBetrayedFormerKnight ||
        live.isPlayerArmyUnit ||
        live.isPlayerGarrison ||
        live.isDarkAllyAid ||
        live.isRulerBoss ||
        Boolean(live.borderTerritoryId) ||
        Boolean(live.expeditionId) ||
        Boolean(live.fieldBattleId) ||
        live.id.startsWith('fbattle_') ||
        live.id.startsWith('patrol_zone_') ||
        live.id.startsWith('paid_recruit_') ||
        live.id.startsWith('pol_recruit_') ||
        live.id.startsWith('ruler_boss_') ||
        live.id.startsWith('ruler_guard_') ||
        live.id.startsWith('garrison_wave_') ||
        live.id.startsWith('conq_guard_') ||
        live.id.startsWith('siege_') ||
        live.id.startsWith('fsiege_def_') ||
        live.id.startsWith('spont_dark_') ||
        live.id.startsWith('live_patrol_') ||
        live.id.startsWith('sv_raid_') ||
        live.id.startsWith('own_occ_') ||
        live.id.startsWith('hold_raid_') ||
        live.id.startsWith('war_front_');
      if (isDynamicUnit) {
        enemies.push(live);
        seenIds.add(live.id);
      }
    }
  }

  world.props = props;
  world.resources = resources;
  world.chests = chests;
  world.enemies = enemies;
  world.torches = torches;
}

/**
 * Streams 32x32 chunks around the given tile coordinate with an LRU cache.
 * Returns true if the active chunk neighborhood changed.
 */
export function ensureChunksAround(
  world: GameWorld,
  tx: number,
  ty: number,
  openedChestIds: string[],
  maxCachedChunks = MAX_CACHED_CHUNKS
): boolean {
  if (world.isDungeon) return false;
  const ccx = Math.floor(tx / CHUNK_SIZE);
  const ccy = Math.floor(ty / CHUNK_SIZE);
  const centerKey = `${ccx}_${ccy}`;
  if (centerKey === world.activeChunkCenterKey) return false;

  const openedSet = new Set(openedChestIds);
  const now = performance.now();

  for (let dy = -CHUNK_RADIUS; dy <= CHUNK_RADIUS; dy++) {
    for (let dx = -CHUNK_RADIUS; dx <= CHUNK_RADIUS; dx++) {
      const cx = ccx + dx;
      const cy = ccy + dy;
      if (cx < 0 || cy < 0 || cx >= Math.ceil(WORLD_W / CHUNK_SIZE) || cy >= Math.ceil(WORLD_H / CHUNK_SIZE)) {
        continue;
      }
      const key = `${cx}_${cy}`;
      const existing = world.chunks.get(key);
      if (existing) {
        existing.lastUsed = now;
      } else {
        world.chunks.set(key, generateOverworldChunk(cx, cy, openedSet, world.worldIndex));
      }
    }
  }

  // Evict oldest chunks beyond LRU cap (tighter cap in Power Saver mode for Android phones)
  const cap = Math.max(9, maxCachedChunks);
  if (world.chunks.size > cap) {
    const entries = Array.from(world.chunks.values()).sort((a, b) => a.lastUsed - b.lastUsed);
    const toDrop = world.chunks.size - cap;
    for (let i = 0; i < toDrop; i++) {
      world.chunks.delete(entries[i].key);
    }
  }

  world.activeChunkCenterKey = centerKey;
  rebuildActiveListsFromChunks(world);
  return true;
}

/**
 * Ensures older 96x96 or 160x160 saves (or out-of-bounds / solid coordinates)
 * are cleanly relocated to Sanctuary Plaza at (1000, 1000).
 */
export function ensureSafePlayerPosition(world: GameWorld, player: PlayerState): boolean {
  const tx = Math.floor(player.x / TILE_SIZE);
  const ty = Math.floor(player.y / TILE_SIZE);
  const outOfBounds = tx < 6 || ty < 6 || tx >= WORLD_W - 6 || ty >= WORLD_H - 6;
  // Detect legacy 96x96 or 160x160 saves automatically
  const isLegacySave = tx < 250 && ty < 250;
  const inSolid = outOfBounds || isSolidTile(world.getTile(tx, ty));
  const playerR = 13;

  const overlapsStaticProp = world.props.some(
    (p) => p.solid && p.collisionRadius > 0 && Math.hypot(player.x - p.x, player.y - p.y) < p.collisionRadius + playerR
  );
  const overlapsBuilding = world.buildings.some((b) => {
    const cb = b.collisionBox;
    if (!cb || cb.w <= 0 || cb.h <= 0) return false;
    return (
      player.x + playerR > cb.x &&
      player.x - playerR < cb.x + cb.w &&
      player.y + playerR > cb.y &&
      player.y - playerR < cb.y + cb.h
    );
  });

  if (outOfBounds || inSolid || isLegacySave || overlapsStaticProp || overlapsBuilding) {
    player.x = SANCTUARY_SPAWN.x;
    player.y = SANCTUARY_SPAWN.y;
    return true;
  }
  return false;
}

/**
 * Creates the chunk-streamed 2000 x 2000 overworld (4,000,000 tiles!).
 */
export function generateWorld(openedChestIds: string[] = [], worldIndex = 0): GameWorld {
  const buildings: WorldBuilding[] = [
    {
      id: 'bld_castle',
      name: 'Královská tvrz Javorova',
      spriteKey: 'castle_keep',
      x: SANCTUARY_TX * TILE_SIZE,
      y: (SANCTUARY_TY - 15.5) * TILE_SIZE,
      w: 296,
      h: 224,
      collisionBox: { x: SANCTUARY_TX * TILE_SIZE - 102, y: (SANCTUARY_TY - 15.5) * TILE_SIZE - 26, w: 204, h: 66 },
    },
    {
      id: 'bld_gate_south',
      name: 'Jižní hradní brána',
      spriteKey: 'gatehouse',
      x: SANCTUARY_TX * TILE_SIZE,
      y: (SANCTUARY_TY + 16.5) * TILE_SIZE,
      w: 196,
      h: 158,
      // Walkable open portcullis archway!
      collisionBox: { x: 0, y: 0, w: 0, h: 0 },
    },
    {
      id: 'bld_hall',
      name: 'Radnice & Cech rytířů [F]',
      spriteKey: 'grand_guildhall',
      x: SANCTUARY_TX * TILE_SIZE,
      y: (SANCTUARY_TY - 8.5) * TILE_SIZE,
      w: 228,
      h: 172,
      collisionBox: { x: SANCTUARY_TX * TILE_SIZE - 82, y: (SANCTUARY_TY - 8.5) * TILE_SIZE - 28, w: 164, h: 58 },
      enterableDungeonId: 'int_townhall',
    },
    {
      id: 'bld_tavern',
      name: 'Hostinec U Zlomeného štítu [F]',
      spriteKey: 'grand_tavern',
      x: (SANCTUARY_TX - 7) * TILE_SIZE,
      y: (SANCTUARY_TY - 8.5) * TILE_SIZE,
      w: 218,
      h: 166,
      collisionBox: { x: (SANCTUARY_TX - 7) * TILE_SIZE - 76, y: (SANCTUARY_TY - 8.5) * TILE_SIZE - 26, w: 152, h: 54 },
      enterableDungeonId: 'int_tavern',
    },
    {
      id: 'bld_chapel_west',
      name: 'Kostel Tichého plamene [F]',
      spriteKey: 'gothic_chapel',
      x: (SANCTUARY_TX - 17.5) * TILE_SIZE,
      y: (SANCTUARY_TY - 5.2) * TILE_SIZE,
      w: 222,
      h: 184,
      collisionBox: { x: (SANCTUARY_TX - 17.5) * TILE_SIZE - 78, y: (SANCTUARY_TY - 5.2) * TILE_SIZE - 28, w: 156, h: 58 },
      enterableDungeonId: 'javorov_crypt',
    },
    {
      id: 'bld_windmill_east',
      name: 'Větrný mlýn na návrší',
      spriteKey: 'windmill',
      x: (SANCTUARY_TX + 18) * TILE_SIZE,
      y: (SANCTUARY_TY - 7.5) * TILE_SIZE,
      w: 166,
      h: 192,
      collisionBox: { x: (SANCTUARY_TX + 18) * TILE_SIZE - 50, y: (SANCTUARY_TY - 7.5) * TILE_SIZE - 18, w: 100, h: 54 },
    },
    {
      id: 'bld_forge',
      name: 'Kovárna',
      spriteKey: 'grand_forge',
      x: (SANCTUARY_TX - 11.5) * TILE_SIZE,
      y: (SANCTUARY_TY - 3.5) * TILE_SIZE,
      w: 196,
      h: 154,
      collisionBox: { x: (SANCTUARY_TX - 11.5) * TILE_SIZE - 70, y: (SANCTUARY_TY - 3.5) * TILE_SIZE - 24, w: 140, h: 50 },
    },
    {
      id: 'bld_apothecary',
      name: 'Alchymistická apatyka',
      spriteKey: 'grand_apothecary',
      x: (SANCTUARY_TX + 11.5) * TILE_SIZE,
      y: (SANCTUARY_TY - 3.5) * TILE_SIZE,
      w: 192,
      h: 152,
      collisionBox: { x: (SANCTUARY_TX + 11.5) * TILE_SIZE - 68, y: (SANCTUARY_TY - 3.5) * TILE_SIZE - 24, w: 136, h: 50 },
    },
    {
      id: 'bld_shrine',
      name: 'Svatyně tříd',
      spriteKey: 'shrine',
      x: (SANCTUARY_TX - 10) * TILE_SIZE,
      y: (SANCTUARY_TY + 9) * TILE_SIZE,
      w: 132,
      h: 126,
      collisionBox: { x: (SANCTUARY_TX - 10) * TILE_SIZE - 46, y: (SANCTUARY_TY + 9) * TILE_SIZE - 24, w: 92, h: 48 },
    },
    {
      id: 'bld_stall',
      name: 'Kupecký stánek',
      spriteKey: 'stall',
      x: (SANCTUARY_TX + 10) * TILE_SIZE,
      y: (SANCTUARY_TY + 9) * TILE_SIZE,
      w: 118,
      h: 102,
      collisionBox: { x: (SANCTUARY_TX + 10) * TILE_SIZE - 42, y: (SANCTUARY_TY + 9) * TILE_SIZE - 20, w: 84, h: 40 },
    },
    {
      id: 'bld_tower_e',
      name: 'Východní strážní věž',
      spriteKey: 'tower',
      x: (SANCTUARY_TX + 15) * TILE_SIZE,
      y: (SANCTUARY_TY - 12) * TILE_SIZE,
      w: 92,
      h: 128,
      collisionBox: { x: (SANCTUARY_TX + 15) * TILE_SIZE - 32, y: (SANCTUARY_TY - 12) * TILE_SIZE - 20, w: 64, h: 52 },
    },
    {
      id: 'bld_tower_w',
      name: 'Západní strážní věž',
      spriteKey: 'tower',
      x: (SANCTUARY_TX - 15) * TILE_SIZE,
      y: (SANCTUARY_TY - 12) * TILE_SIZE,
      w: 92,
      h: 128,
      collisionBox: { x: (SANCTUARY_TX - 15) * TILE_SIZE - 32, y: (SANCTUARY_TY - 12) * TILE_SIZE - 20, w: 64, h: 52 },
    },
    // Outpost settlement buildings (Inn Halls & Watchtowers)
    {
      id: 'bld_mf_hall',
      name: 'Hostinec u Borového Dvora',
      spriteKey: 'hall',
      x: 915 * TILE_SIZE,
      y: (935 - 5) * TILE_SIZE,
      w: 152,
      h: 112,
      collisionBox: { x: 915 * TILE_SIZE - 58, y: (935 - 5) * TILE_SIZE - 22, w: 116, h: 46 },
    },
    {
      id: 'bld_sm_hall',
      name: 'Karavanseraj Stříbrobrodu',
      spriteKey: 'hall',
      x: 1135 * TILE_SIZE,
      y: (1055 - 5) * TILE_SIZE,
      w: 158,
      h: 116,
      collisionBox: { x: 1135 * TILE_SIZE - 60, y: (1055 - 5) * TILE_SIZE - 22, w: 120, h: 46 },
    },
    {
      id: 'bld_sm_stall',
      name: 'Tržní stánek Stříbrobrodu',
      spriteKey: 'stall',
      x: (1135 + 6) * TILE_SIZE,
      y: (1055 + 1) * TILE_SIZE,
      w: 110,
      h: 94,
      collisionBox: { x: (1135 + 6) * TILE_SIZE - 40, y: (1055 + 1) * TILE_SIZE - 18, w: 80, h: 38 },
    },
    {
      id: 'bld_cw_hall',
      name: 'Strážní věž v Podskalí',
      spriteKey: 'tower',
      x: 905 * TILE_SIZE,
      y: (810 - 5) * TILE_SIZE,
      w: 102,
      h: 132,
      collisionBox: { x: 905 * TILE_SIZE - 36, y: (810 - 5) * TILE_SIZE - 20, w: 72, h: 48 },
    },
    // === ABANDONED BUILDINGS & CAVES (ENTERABLE WITH MINI-BOSSES & PERMANENT CHESTS!) ===
    {
      id: 'bld_abnd_cottage',
      name: 'Opuštěná chýše [F]',
      spriteKey: 'cottage_ruin',
      x: 970 * TILE_SIZE,
      y: (992 - 1) * TILE_SIZE,
      w: 138,
      h: 118,
      collisionBox: { x: 970 * TILE_SIZE - 46, y: (992 - 1) * TILE_SIZE - 22, w: 92, h: 42 },
      enterableDungeonId: 'abnd_cottage',
    },
    {
      id: 'bld_abnd_bandits',
      name: 'Tábor banditů [F]',
      spriteKey: 'bandit_camp',
      x: 1028 * TILE_SIZE,
      y: (985 - 1) * TILE_SIZE,
      w: 146,
      h: 122,
      collisionBox: { x: 1028 * TILE_SIZE - 48, y: (985 - 1) * TILE_SIZE - 22, w: 96, h: 42 },
      enterableDungeonId: 'abnd_bandits',
    },
    {
      id: 'bld_abnd_watchtower',
      name: 'Zarostlá věž [F]',
      spriteKey: 'watchtower_ruin',
      x: 956 * TILE_SIZE,
      y: (1030 - 1) * TILE_SIZE,
      w: 118,
      h: 146,
      collisionBox: { x: 956 * TILE_SIZE - 40, y: (1030 - 1) * TILE_SIZE - 22, w: 80, h: 46 },
      enterableDungeonId: 'abnd_watchtower',
    },
    {
      id: 'bld_abnd_chapel',
      name: 'Prokletá kaple [F]',
      spriteKey: 'chapel',
      x: 1048 * TILE_SIZE,
      y: (1018 - 2) * TILE_SIZE,
      w: 144,
      h: 168,
      collisionBox: { x: 1048 * TILE_SIZE - 48, y: (1018 - 2) * TILE_SIZE - 24, w: 96, h: 52 },
      enterableDungeonId: 'abnd_chapel',
    },
    {
      id: 'bld_abnd_manor',
      name: 'Zřícený panský statek [F]',
      spriteKey: 'manor_ruin',
      x: 1098 * TILE_SIZE,
      y: (1038 - 1) * TILE_SIZE,
      w: 164,
      h: 132,
      collisionBox: { x: 1098 * TILE_SIZE - 58, y: (1038 - 1) * TILE_SIZE - 24, w: 116, h: 46 },
      enterableDungeonId: 'abnd_manor',
    },
    {
      id: 'bld_cave_mountain',
      name: 'Horská jeskyně ozvěn [F]',
      spriteKey: 'cave_portal',
      x: 988 * TILE_SIZE,
      y: (942 - 1) * TILE_SIZE,
      w: 148,
      h: 126,
      collisionBox: { x: 988 * TILE_SIZE - 50, y: (942 - 1) * TILE_SIZE - 26, w: 100, h: 46 },
      enterableDungeonId: 'cave_mountain',
    },
    // === VESPERHRAD – HLAVNÍ MĚSTO KRÁLOVSTVÍ LUMERIE (12 velkých staveb!) ===
    {
      id: 'bld_vesper_castle',
      name: 'Královský hrad Vesperhrad [F]',
      spriteKey: 'castle_keep',
      x: VESPER_TX * TILE_SIZE,
      y: (VESPER_TY - 15.5) * TILE_SIZE,
      w: 324,
      h: 244,
      collisionBox: { x: VESPER_TX * TILE_SIZE - 112, y: (VESPER_TY - 15.5) * TILE_SIZE - 28, w: 224, h: 70 },
      enterableDungeonId: 'int_vesper_palace',
    },
    {
      id: 'bld_vesper_gate_s',
      name: 'Královská jižní brána Vesperhradu',
      spriteKey: 'gatehouse',
      x: VESPER_TX * TILE_SIZE,
      y: (VESPER_TY + 17.5) * TILE_SIZE,
      w: 210,
      h: 168,
      collisionBox: { x: 0, y: 0, w: 0, h: 0 },
    },
    {
      id: 'bld_vesper_temple',
      name: 'Velký chrám Přítmí [F]',
      spriteKey: 'gothic_chapel',
      x: (VESPER_TX - 14.2) * TILE_SIZE,
      y: (VESPER_TY - 6.8) * TILE_SIZE,
      w: 244,
      h: 202,
      collisionBox: { x: (VESPER_TX - 14.2) * TILE_SIZE - 84, y: (VESPER_TY - 6.8) * TILE_SIZE - 30, w: 168, h: 62 },
      enterableDungeonId: 'vesper_temple_crypt',
    },
    {
      id: 'bld_vesper_library',
      name: 'Knihovna starých svitků [F]',
      spriteKey: 'grand_guildhall',
      x: (VESPER_TX + 14.2) * TILE_SIZE,
      y: (VESPER_TY - 6.8) * TILE_SIZE,
      w: 232,
      h: 176,
      collisionBox: { x: (VESPER_TX + 14.2) * TILE_SIZE - 82, y: (VESPER_TY - 6.8) * TILE_SIZE - 28, w: 164, h: 58 },
      enterableDungeonId: 'int_vesper_library',
    },
    {
      id: 'bld_vesper_tavern',
      name: 'Hostinec U Zlatého lva',
      spriteKey: 'grand_tavern',
      x: (VESPER_TX - 9.8) * TILE_SIZE,
      y: (VESPER_TY + 2.5) * TILE_SIZE,
      w: 218,
      h: 166,
      collisionBox: { x: (VESPER_TX - 9.8) * TILE_SIZE - 76, y: (VESPER_TY + 2.5) * TILE_SIZE - 26, w: 152, h: 54 },
    },
    {
      id: 'bld_vesper_forge',
      name: 'Královská kovárna',
      spriteKey: 'grand_forge',
      x: (VESPER_TX + 10.2) * TILE_SIZE,
      y: (VESPER_TY + 2.5) * TILE_SIZE,
      w: 198,
      h: 156,
      collisionBox: { x: (VESPER_TX + 10.2) * TILE_SIZE - 70, y: (VESPER_TY + 2.5) * TILE_SIZE - 24, w: 140, h: 50 },
    },
    {
      id: 'bld_vesper_apothecary',
      name: 'Královská apatyka',
      spriteKey: 'grand_apothecary',
      x: (VESPER_TX - 10.2) * TILE_SIZE,
      y: (VESPER_TY + 10.2) * TILE_SIZE,
      w: 192,
      h: 152,
      collisionBox: { x: (VESPER_TX - 10.2) * TILE_SIZE - 68, y: (VESPER_TY + 10.2) * TILE_SIZE - 24, w: 136, h: 50 },
    },
    {
      id: 'bld_vesper_stall',
      name: 'Velké tržiště Vesperhradu',
      spriteKey: 'stall',
      x: (VESPER_TX + 9.5) * TILE_SIZE,
      y: (VESPER_TY + 10.0) * TILE_SIZE,
      w: 126,
      h: 108,
      collisionBox: { x: (VESPER_TX + 9.5) * TILE_SIZE - 44, y: (VESPER_TY + 10.0) * TILE_SIZE - 20, w: 88, h: 42 },
    },
    {
      id: 'bld_vesper_tw_nw',
      name: 'Severozápadní bašta Vesperhradu',
      spriteKey: 'tower',
      x: (VESPER_TX - 16) * TILE_SIZE,
      y: (VESPER_TY - 14.5) * TILE_SIZE,
      w: 96,
      h: 134,
      collisionBox: { x: (VESPER_TX - 16) * TILE_SIZE - 34, y: (VESPER_TY - 14.5) * TILE_SIZE - 20, w: 68, h: 54 },
    },
    {
      id: 'bld_vesper_tw_ne',
      name: 'Severovýchodní bašta Vesperhradu',
      spriteKey: 'tower',
      x: (VESPER_TX + 16) * TILE_SIZE,
      y: (VESPER_TY - 14.5) * TILE_SIZE,
      w: 96,
      h: 134,
      collisionBox: { x: (VESPER_TX + 16) * TILE_SIZE - 34, y: (VESPER_TY - 14.5) * TILE_SIZE - 20, w: 68, h: 54 },
    },
    {
      id: 'bld_vesper_tw_sw',
      name: 'Jihozápadní bašta Vesperhradu',
      spriteKey: 'tower',
      x: (VESPER_TX - 15.5) * TILE_SIZE,
      y: (VESPER_TY + 14.5) * TILE_SIZE,
      w: 96,
      h: 134,
      collisionBox: { x: (VESPER_TX - 15.5) * TILE_SIZE - 34, y: (VESPER_TY + 14.5) * TILE_SIZE - 20, w: 68, h: 54 },
    },
    {
      id: 'bld_vesper_tw_se',
      name: 'Jihovýchodní bašta Vesperhradu',
      spriteKey: 'tower',
      x: (VESPER_TX + 15.5) * TILE_SIZE,
      y: (VESPER_TY + 14.5) * TILE_SIZE,
      w: 96,
      h: 134,
      collisionBox: { x: (VESPER_TX + 15.5) * TILE_SIZE - 34, y: (VESPER_TY + 14.5) * TILE_SIZE - 20, w: 68, h: 54 },
    },
  ];

  // Hand-crafted lush Sanctuary Village, enclosed Farmstead (East) & fenced Graveyard (West)
  const staticProps: WorldProp[] = [
    // === TOWN SQUARE (Ornate Fountain shifted slightly off spawn axis, Market Stall, Merchant Cart, Stew Pot, Waystone & Signpost) ===
    makeProp('sp_fountain', 'plaza_fountain', (SANCTUARY_TX - 3.4) * TILE_SIZE, (SANCTUARY_TY + 0.6) * TILE_SIZE, { scale: 1.08 }),
    makeProp('sp_fire', 'campfire_pot', SANCTUARY_TX * TILE_SIZE, (SANCTUARY_TY + 7.2) * TILE_SIZE, { scale: 1.04 }),
    makeProp('sp_mkt1', 'market_tent', (SANCTUARY_TX + 6.5) * TILE_SIZE, (SANCTUARY_TY + 6.5) * TILE_SIZE, { scale: 1.0 }),
    makeProp('sp_cart1', 'merchant_cart', (SANCTUARY_TX + 7.6) * TILE_SIZE, (SANCTUARY_TY + 12.2) * TILE_SIZE, { scale: 1.04, flipX: true }),
    makeProp('sp_shrine_way', 'waystone_shrine', (SANCTUARY_TX - 6.5) * TILE_SIZE, (SANCTUARY_TY + 6.2) * TILE_SIZE, { scale: 0.96 }),
    makeProp('sp_well_at', 'cobble_well', (SANCTUARY_TX - 9.8) * TILE_SIZE, (SANCTUARY_TY + 9.2) * TILE_SIZE, { scale: 0.95 }),
    makeProp('sp_sign1', 'lantern_signpost', (SANCTUARY_TX + 3.2) * TILE_SIZE, (SANCTUARY_TY + 15.2) * TILE_SIZE, { scale: 1.0 }),
    // Wrought-iron glowing village lanterns lining the blue-grey stone walkway
    makeProp('sp_l1', 'iron_lantern_pillar', (SANCTUARY_TX - 3.2) * TILE_SIZE, (SANCTUARY_TY - 5.2) * TILE_SIZE),
    makeProp('sp_l2', 'iron_lantern_pillar', (SANCTUARY_TX + 3.2) * TILE_SIZE, (SANCTUARY_TY - 5.2) * TILE_SIZE),
    makeProp('sp_l3', 'iron_lantern', (SANCTUARY_TX - 3) * TILE_SIZE, (SANCTUARY_TY + 6) * TILE_SIZE),
    makeProp('sp_l4', 'iron_lantern', (SANCTUARY_TX + 3) * TILE_SIZE, (SANCTUARY_TY + 6) * TILE_SIZE),
    makeProp('sp_l5', 'iron_lantern_pillar', (SANCTUARY_TX - 3.2) * TILE_SIZE, (SANCTUARY_TY + 13.5) * TILE_SIZE),
    makeProp('sp_l6', 'iron_lantern_pillar', (SANCTUARY_TX + 3.2) * TILE_SIZE, (SANCTUARY_TY + 13.5) * TILE_SIZE),
    // Cozy barrels, crates & firewood around workshops
    makeProp('sp_c1', 'barrels_cluster', (SANCTUARY_TX - 8.5) * TILE_SIZE, (SANCTUARY_TY - 1.5) * TILE_SIZE),
    makeProp('sp_fw1', 'firewood', (SANCTUARY_TX - 13) * TILE_SIZE, (SANCTUARY_TY - 1.5) * TILE_SIZE),
    makeProp('sp_c2', 'barrels_cluster', (SANCTUARY_TX + 8.5) * TILE_SIZE, (SANCTUARY_TY - 1.5) * TILE_SIZE),
    makeProp('sp_c3', 'market_crates', (SANCTUARY_TX + 12.2) * TILE_SIZE, (SANCTUARY_TY + 10) * TILE_SIZE, { scale: 1.02 }),
    makeProp('sp_c4', 'market_crates', (SANCTUARY_TX + 8.4) * TILE_SIZE, (SANCTUARY_TY + 7.2) * TILE_SIZE, { scale: 0.9, flipX: true }),
    // Lush wildflower beds & shrubs framing the town square
    makeProp('sp_fl1', 'flower_bush', (SANCTUARY_TX - 5) * TILE_SIZE, (SANCTUARY_TY + 4.5) * TILE_SIZE, { scale: 0.9 }),
    makeProp('sp_fl2', 'flower_bush', (SANCTUARY_TX + 5) * TILE_SIZE, (SANCTUARY_TY + 4.5) * TILE_SIZE, { scale: 0.9 }),
    makeProp('sp_fl3', 'flowers_blue', (SANCTUARY_TX - 6) * TILE_SIZE, (SANCTUARY_TY + 2) * TILE_SIZE),
    makeProp('sp_fl4', 'flowers_yellow', (SANCTUARY_TX + 6) * TILE_SIZE, (SANCTUARY_TY + 2) * TILE_SIZE),
    makeProp('sp_fl5', 'flowers_blue', (SANCTUARY_TX - 4.5) * TILE_SIZE, (SANCTUARY_TY + 11) * TILE_SIZE),
    makeProp('sp_fl6', 'flowers_yellow', (SANCTUARY_TX + 4.5) * TILE_SIZE, (SANCTUARY_TY + 11) * TILE_SIZE),
    makeProp('sp_fl7', 'roses', (SANCTUARY_TX - 2.5) * TILE_SIZE, (SANCTUARY_TY - 6) * TILE_SIZE, { scale: 0.85 }),
    makeProp('sp_fl8', 'roses', (SANCTUARY_TX + 2.5) * TILE_SIZE, (SANCTUARY_TY - 6) * TILE_SIZE, { scale: 0.85 }),
    // === EAST FARMSTEAD (Fenced pasture with wood gate, clothesline, haystacks, scarecrows & pumpkins) ===
    makeProp('fm_f1', 'wood_fence', (SANCTUARY_TX + 14.5) * TILE_SIZE, (SANCTUARY_TY + 5.8) * TILE_SIZE),
    makeProp('fm_fgate', 'wood_gate', (SANCTUARY_TX + 17.2) * TILE_SIZE, (SANCTUARY_TY + 5.8) * TILE_SIZE),
    makeProp('fm_f2', 'wood_fence', (SANCTUARY_TX + 20.0) * TILE_SIZE, (SANCTUARY_TY + 5.8) * TILE_SIZE),
    makeProp('fm_f3', 'wood_fence', (SANCTUARY_TX + 15.2) * TILE_SIZE, (SANCTUARY_TY - 4.8) * TILE_SIZE),
    makeProp('fm_f4', 'wood_fence', (SANCTUARY_TX + 18.0) * TILE_SIZE, (SANCTUARY_TY - 4.8) * TILE_SIZE),
    makeProp('fm_cloth', 'clothesline', (SANCTUARY_TX + 15.8) * TILE_SIZE, (SANCTUARY_TY - 3.6) * TILE_SIZE, { scale: 1.05 }),
    makeProp('fm_hay1', 'haystack', (SANCTUARY_TX + 16) * TILE_SIZE, (SANCTUARY_TY + 4.2) * TILE_SIZE, { scale: 1.05 }),
    makeProp('fm_hay2', 'haystack', (SANCTUARY_TX + 18.2) * TILE_SIZE, (SANCTUARY_TY + 4.4) * TILE_SIZE, { scale: 0.92, flipX: true }),
    makeProp('fm_hay3', 'hay_bale', (SANCTUARY_TX + 20.4) * TILE_SIZE, (SANCTUARY_TY + 3.9) * TILE_SIZE, { scale: 1.05 }),
    makeProp('fm_hay4', 'hay_bale', (SANCTUARY_TX + 14.5) * TILE_SIZE, (SANCTUARY_TY + 2.5) * TILE_SIZE, { scale: 0.9, flipX: true }),
    makeProp('fm_scare1', 'scarecrow', (SANCTUARY_TX + 17.5) * TILE_SIZE, (SANCTUARY_TY - 1.5) * TILE_SIZE, { scale: 1.05 }),
    makeProp('fm_scare2', 'scarecrow', (SANCTUARY_TX + 20.5) * TILE_SIZE, (SANCTUARY_TY + 1) * TILE_SIZE, { scale: 0.92, flipX: true }),
    makeProp('fm_pmp1', 'pumpkins', (SANCTUARY_TX + 15.5) * TILE_SIZE, (SANCTUARY_TY - 2.2) * TILE_SIZE),
    makeProp('fm_pmp2', 'pumpkins', (SANCTUARY_TX + 19.0) * TILE_SIZE, (SANCTUARY_TY - 0.5) * TILE_SIZE, { flipX: true }),
    makeProp('fm_pmp3', 'pumpkins', (SANCTUARY_TX + 16.5) * TILE_SIZE, (SANCTUARY_TY + 1.2) * TILE_SIZE, { scale: 0.9 }),
    makeProp('fm_pmp4', 'pumpkins', (SANCTUARY_TX + 21.0) * TILE_SIZE, (SANCTUARY_TY - 2.5) * TILE_SIZE, { scale: 1.05 }),
    makeProp('fm_fw1', 'firewood', (SANCTUARY_TX + 14.5) * TILE_SIZE, (SANCTUARY_TY - 4.2) * TILE_SIZE, { scale: 1.02 }),
    makeProp('fm_fw2', 'firewood', (SANCTUARY_TX + 20.6) * TILE_SIZE, (SANCTUARY_TY - 4.1) * TILE_SIZE, { scale: 0.95 }),
    makeProp('fm_bar1', 'barrels_cluster', (SANCTUARY_TX + 13.8) * TILE_SIZE, (SANCTUARY_TY - 2.6) * TILE_SIZE),
    // === WEST GRAVEYARD (Wrought-iron fence, lantern pillars, broken statue, tombstones & ancient oak) ===
    makeProp('gv_oak', 'giant_oak', (SANCTUARY_TX - 22.5) * TILE_SIZE, (SANCTUARY_TY - 2.2) * TILE_SIZE, { scale: 1.02 }),
    makeProp('gv_statue', 'broken_statue', (SANCTUARY_TX - 18) * TILE_SIZE, (SANCTUARY_TY - 2.0) * TILE_SIZE, { scale: 0.96 }),
    makeProp('gv_fe1', 'iron_fence', (SANCTUARY_TX - 16.2) * TILE_SIZE, (SANCTUARY_TY + 5.4) * TILE_SIZE),
    makeProp('gv_fe2', 'iron_fence', (SANCTUARY_TX - 19.6) * TILE_SIZE, (SANCTUARY_TY + 5.4) * TILE_SIZE),
    makeProp('gv_lp1', 'iron_lantern_pillar', (SANCTUARY_TX - 14.5) * TILE_SIZE, (SANCTUARY_TY + 5.4) * TILE_SIZE),
    makeProp('gv_lp2', 'iron_lantern_pillar', (SANCTUARY_TX - 21.5) * TILE_SIZE, (SANCTUARY_TY + 5.4) * TILE_SIZE),
    makeProp('gv_t1', 'gravestone', (SANCTUARY_TX - 16) * TILE_SIZE, (SANCTUARY_TY - 0.1) * TILE_SIZE),
    makeProp('gv_t2', 'gravestone', (SANCTUARY_TX - 18) * TILE_SIZE, (SANCTUARY_TY - 0.1) * TILE_SIZE, { flipX: true }),
    makeProp('gv_t3', 'gravestone', (SANCTUARY_TX - 20) * TILE_SIZE, (SANCTUARY_TY - 0.1) * TILE_SIZE),
    makeProp('gv_t4', 'gravestone', (SANCTUARY_TX - 16) * TILE_SIZE, (SANCTUARY_TY + 2.8) * TILE_SIZE, { flipX: true }),
    makeProp('gv_t5', 'gravestone', (SANCTUARY_TX - 18) * TILE_SIZE, (SANCTUARY_TY + 2.8) * TILE_SIZE),
    makeProp('gv_t6', 'gravestone', (SANCTUARY_TX - 20) * TILE_SIZE, (SANCTUARY_TY + 2.8) * TILE_SIZE, { flipX: true }),
    makeProp('gv_r1', 'roses', (SANCTUARY_TX - 17) * TILE_SIZE, (SANCTUARY_TY + 4.2) * TILE_SIZE),
    makeProp('gv_r2', 'roses', (SANCTUARY_TX - 19) * TILE_SIZE, (SANCTUARY_TY + 1.2) * TILE_SIZE),
    // === Varied multi-size tree perimeter framing Útočiště cleanly inside/outside the stone ramparts ===
    makeProp('sp_tr1', 'giant_oak', (SANCTUARY_TX - 21) * TILE_SIZE, (SANCTUARY_TY + 11.5) * TILE_SIZE, { scale: 1.06 }),
    makeProp('sp_tr2', 'emerald_oak', (SANCTUARY_TX - 16.5) * TILE_SIZE, (SANCTUARY_TY + 18.5) * TILE_SIZE, { scale: 1.02 }),
    makeProp('sp_tr3', 'sapling', (SANCTUARY_TX - 13) * TILE_SIZE, (SANCTUARY_TY + 12) * TILE_SIZE, { scale: 0.9 }),
    makeProp('sp_tr4', 'spruce', (SANCTUARY_TX - 24) * TILE_SIZE, (SANCTUARY_TY + 14.5) * TILE_SIZE, { scale: 1.1 }),
    makeProp('sp_tr5', 'autumn_tree', (SANCTUARY_TX + 21) * TILE_SIZE, (SANCTUARY_TY + 11.5) * TILE_SIZE, { scale: 1.06, flipX: true }),
    makeProp('sp_tr6', 'emerald_oak', (SANCTUARY_TX + 16.5) * TILE_SIZE, (SANCTUARY_TY + 18.5) * TILE_SIZE, { scale: 0.98 }),
    makeProp('sp_tr7', 'spruce', (SANCTUARY_TX + 24) * TILE_SIZE, (SANCTUARY_TY + 14) * TILE_SIZE, { scale: 1.12 }),
    makeProp('sp_tr8', 'sapling', (SANCTUARY_TX + 12) * TILE_SIZE, (SANCTUARY_TY + 13.5) * TILE_SIZE, { scale: 0.85 }),
    makeProp('sp_tr9', 'giant_oak', (SANCTUARY_TX + 22) * TILE_SIZE, (SANCTUARY_TY - 12.5) * TILE_SIZE, { scale: 1.05, flipX: true }),
    makeProp('sp_tr10', 'emerald_oak', (SANCTUARY_TX - 22) * TILE_SIZE, (SANCTUARY_TY - 12.5) * TILE_SIZE, { scale: 1.0 }),
    makeProp('sp_tr11', 'autumn_tree', (SANCTUARY_TX - 11.5) * TILE_SIZE, (SANCTUARY_TY - 14.2) * TILE_SIZE, { scale: 0.98 }),
    makeProp('sp_tr12', 'spruce', (SANCTUARY_TX + 11.5) * TILE_SIZE, (SANCTUARY_TY - 14.2) * TILE_SIZE, { scale: 1.02 }),
    makeProp('sp_st1', 'stump_hollow', (SANCTUARY_TX + 14) * TILE_SIZE, (SANCTUARY_TY + 8) * TILE_SIZE, { scale: 0.95 }),
    makeProp('sp_lg1', 'fallen_log', (SANCTUARY_TX - 14) * TILE_SIZE, (SANCTUARY_TY + 8) * TILE_SIZE, { scale: 0.92 }),
    makeProp('sp_fn1', 'fern', (SANCTUARY_TX - 14.8) * TILE_SIZE, (SANCTUARY_TY + 9.6) * TILE_SIZE),
    makeProp('sp_fn2', 'fern', (SANCTUARY_TX + 14.6) * TILE_SIZE, (SANCTUARY_TY + 9.6) * TILE_SIZE, { flipX: true }),
    makeProp('sp_rk1', 'moss_boulder', (SANCTUARY_TX - 12.2) * TILE_SIZE, (SANCTUARY_TY + 13.6) * TILE_SIZE, { scale: 0.98 }),
    makeProp('sp_pb1', 'pebbles', (SANCTUARY_TX + 8) * TILE_SIZE, (SANCTUARY_TY + 13) * TILE_SIZE),
    makeProp('sp_pb2', 'pebbles', (SANCTUARY_TX - 8) * TILE_SIZE, (SANCTUARY_TY + 13) * TILE_SIZE, { flipX: true }),
    // === VESPERHRAD ROYAL CAPITAL SQUARE, MARKET & TEMPLE COURT ===
    makeProp('vp_fountain', 'plaza_fountain', VESPER_TX * TILE_SIZE, (VESPER_TY + 1) * TILE_SIZE, { scale: 1.18 }),
    makeProp('vp_way_w', 'waystone_shrine', (VESPER_TX - 6.8) * TILE_SIZE, (VESPER_TY - 6.8) * TILE_SIZE, { scale: 1.0 }),
    makeProp('vp_way_e', 'waystone_shrine', (VESPER_TX + 6.8) * TILE_SIZE, (VESPER_TY - 6.8) * TILE_SIZE, { scale: 1.0, flipX: true }),
    makeProp('vp_l1', 'iron_lantern_pillar', (VESPER_TX - 3.4) * TILE_SIZE, (VESPER_TY - 9.8) * TILE_SIZE),
    makeProp('vp_l2', 'iron_lantern_pillar', (VESPER_TX + 3.4) * TILE_SIZE, (VESPER_TY - 9.8) * TILE_SIZE),
    makeProp('vp_l3', 'iron_lantern_pillar', (VESPER_TX - 3.4) * TILE_SIZE, (VESPER_TY + 6.2) * TILE_SIZE),
    makeProp('vp_l4', 'iron_lantern_pillar', (VESPER_TX + 3.4) * TILE_SIZE, (VESPER_TY + 6.2) * TILE_SIZE),
    makeProp('vp_l5', 'iron_lantern_pillar', (VESPER_TX - 3.4) * TILE_SIZE, (VESPER_TY + 14.2) * TILE_SIZE),
    makeProp('vp_l6', 'iron_lantern_pillar', (VESPER_TX + 3.4) * TILE_SIZE, (VESPER_TY + 14.2) * TILE_SIZE),
    makeProp('vp_sign', 'lantern_signpost', (VESPER_TX + 3.5) * TILE_SIZE, (VESPER_TY + 19.2) * TILE_SIZE, { scale: 1.04 }),
    makeProp('vp_mkt1', 'market_tent', (VESPER_TX + 6.2) * TILE_SIZE, (VESPER_TY + 7.2) * TILE_SIZE, { scale: 1.04 }),
    makeProp('vp_mkt2', 'market_tent', (VESPER_TX + 13.8) * TILE_SIZE, (VESPER_TY + 7.2) * TILE_SIZE, { scale: 1.0, flipX: true }),
    makeProp('vp_cart1', 'merchant_cart', (VESPER_TX + 6.4) * TILE_SIZE, (VESPER_TY + 13.4) * TILE_SIZE, { scale: 1.06, flipX: true }),
    makeProp('vp_crates1', 'market_crates', (VESPER_TX + 12.6) * TILE_SIZE, (VESPER_TY + 12.2) * TILE_SIZE, { scale: 1.04 }),
    makeProp('vp_well', 'cobble_well', (VESPER_TX - 6.2) * TILE_SIZE, (VESPER_TY + 8.8) * TILE_SIZE, { scale: 0.98 }),
    makeProp('vp_bar1', 'barrels_cluster', (VESPER_TX - 7.4) * TILE_SIZE, (VESPER_TY + 4.4) * TILE_SIZE),
    makeProp('vp_fw1', 'firewood', (VESPER_TX + 13.5) * TILE_SIZE, (VESPER_TY + 4.4) * TILE_SIZE),
    makeProp('vp_r1', 'roses', (VESPER_TX - 2.6) * TILE_SIZE, (VESPER_TY - 10.6) * TILE_SIZE, { scale: 0.92 }),
    makeProp('vp_r2', 'roses', (VESPER_TX + 2.6) * TILE_SIZE, (VESPER_TY - 10.6) * TILE_SIZE, { scale: 0.92 }),
    makeProp('vp_fl1', 'flower_bush', (VESPER_TX - 5.2) * TILE_SIZE, (VESPER_TY + 1.0) * TILE_SIZE, { scale: 0.95 }),
    makeProp('vp_fl2', 'flower_bush', (VESPER_TX + 5.2) * TILE_SIZE, (VESPER_TY + 1.0) * TILE_SIZE, { scale: 0.95 }),
    makeProp('vp_fl3', 'flowers_blue', (VESPER_TX - 4.8) * TILE_SIZE, (VESPER_TY - 3.6) * TILE_SIZE),
    makeProp('vp_fl4', 'flowers_yellow', (VESPER_TX + 4.8) * TILE_SIZE, (VESPER_TY - 3.6) * TILE_SIZE),
    makeProp('vp_tr1', 'giant_oak', (VESPER_TX - 23.5) * TILE_SIZE, (VESPER_TY + 13.5) * TILE_SIZE, { scale: 1.08 }),
    makeProp('vp_tr2', 'autumn_tree', (VESPER_TX + 23.5) * TILE_SIZE, (VESPER_TY + 13.5) * TILE_SIZE, { scale: 1.08, flipX: true }),
    makeProp('vp_tr3', 'emerald_oak', (VESPER_TX - 24) * TILE_SIZE, (VESPER_TY - 11) * TILE_SIZE, { scale: 1.04 }),
    makeProp('vp_tr4', 'spruce', (VESPER_TX + 24) * TILE_SIZE, (VESPER_TY - 11) * TILE_SIZE, { scale: 1.1 }),
  ];

  const staticTorches: GameWorld['torches'] = [
    { x: SANCTUARY_TX * TILE_SIZE, y: (SANCTUARY_TY - 7) * TILE_SIZE, color: '#f59e0b', radius: 220 },
    { x: (SANCTUARY_TX - 11) * TILE_SIZE, y: (SANCTUARY_TY - 3) * TILE_SIZE, color: '#fb923c', radius: 195 },
    { x: (SANCTUARY_TX + 11) * TILE_SIZE, y: (SANCTUARY_TY - 3) * TILE_SIZE, color: '#4ade80', radius: 180 },
    { x: (SANCTUARY_TX - 10) * TILE_SIZE, y: (SANCTUARY_TY + 9) * TILE_SIZE, color: '#a78bfa', radius: 190 },
    { x: (SANCTUARY_TX + 10) * TILE_SIZE, y: (SANCTUARY_TY + 9) * TILE_SIZE, color: '#f59e0b', radius: 175 },
    { x: SANCTUARY_TX * TILE_SIZE, y: (SANCTUARY_TY + 7) * TILE_SIZE, color: '#f97316', radius: 220 },
    // Vesperhrad warm royal avenue & temple illumination
    { x: VESPER_TX * TILE_SIZE, y: (VESPER_TY - 10) * TILE_SIZE, color: '#fbbf24', radius: 260 },
    { x: VESPER_TX * TILE_SIZE, y: (VESPER_TY + 1) * TILE_SIZE, color: '#f59e0b', radius: 240 },
    { x: (VESPER_TX - 14) * TILE_SIZE, y: (VESPER_TY - 4) * TILE_SIZE, color: '#c084fc', radius: 220 },
    { x: (VESPER_TX + 14) * TILE_SIZE, y: (VESPER_TY - 4) * TILE_SIZE, color: '#38bdf8', radius: 215 },
    { x: (VESPER_TX + 10) * TILE_SIZE, y: (VESPER_TY + 4) * TILE_SIZE, color: '#fb923c', radius: 205 },
    { x: (VESPER_TX - 10) * TILE_SIZE, y: (VESPER_TY + 4) * TILE_SIZE, color: '#f59e0b', radius: 205 },
  ];

  const npcs: WorldNPC[] = [
    // === KOSTEL TICHÉHO PLAMENE (5 duchovních & sester — srdce 1. kapitoly Lumerie!) ===
    {
      id: 'npc_elder',
      name: 'Otec Radovan Veleš',
      title: 'Hlavní kněz · Kostel Tichého plamene',
      role: 'elder',
      dialogueId: 'dlg_radovan',
      spriteKey: 'npc_elder_wizard',
      age: 64,
      factionLabel: 'Řád Přítmí',
      personality: 'Klidný, moudrý, hluboce znepokojený',
      bio: 'Vede kostel Tichého plamene v Javorově přes třicet let. Zná prastaré příběhy o Přítmí i tajemství první pečeti pod oltářem.',
      scheduleNote: 'Ráno a přes den u hlavního oltáře, večer v knihovně kostela.',
      x: SANCTUARY_TX * TILE_SIZE,
      y: (SANCTUARY_TY - 3) * TILE_SIZE,
      greeting: 'Posvátný plamen na oltáři poprvé za mého života zhasl.',
      accentColor: '#fbbf24',
      settlementId: 'sanctuary',
    },
    {
      id: 'npc_otec_silvan',
      name: 'Otec Silvan Orl',
      title: 'Učenec & druhý kněz',
      role: 'chronicler',
      dialogueId: 'dlg_silvan',
      spriteKey: 'hermit',
      age: 32,
      factionLabel: 'Řád Přítmí',
      personality: 'Zvědavý, skeptický, sečtělý',
      bio: 'Zkoumá staré spisy a zakázané kroniky. Pochybuje, zda jim církev vypráví celou pravdu o založení Javorova.',
      scheduleNote: 'Přes den zkoumá záznamy před kostelem a v archivu.',
      x: (SANCTUARY_TX - 14.5) * TILE_SIZE,
      y: (SANCTUARY_TY - 2.2) * TILE_SIZE,
      greeting: 'Náš kostel stojí na základech starších než celé království Lumerie.',
      accentColor: '#38bdf8',
      settlementId: 'sanctuary',
    },
    {
      id: 'npc_sestra_elira',
      name: 'Sestra Elira',
      title: 'Léčitelka Kostela',
      role: 'herbalist',
      dialogueId: 'dlg_elira',
      spriteKey: 'villager_woman',
      age: 29,
      factionLabel: 'Řád Přítmí',
      personality: 'Laskavá, obětavá, oblíbená mezi lidmi',
      bio: 'Stará se o nemocné a zraněné z celé vesnice. Nyní ji děsí zvláštní spánek bez horečky, který postihl první sousedy.',
      scheduleNote: 'V léčebné místnosti kostela a u oltáře.',
      x: (SANCTUARY_TX - 20.5) * TILE_SIZE,
      y: (SANCTUARY_TY - 2.2) * TILE_SIZE,
      greeting: 'Děkuji, že ses zastavil. Několik vesničanů upadlo do spánku, ze kterého nejdou probudit.',
      accentColor: '#6ee7b7',
      settlementId: 'sanctuary',
    },
    {
      id: 'npc_herbalist',
      name: 'Sestra Bohdana',
      title: 'Správkyně zahrady & bylinářka',
      role: 'herbalist',
      dialogueId: 'dlg_bohdana',
      spriteKey: 'villager_woman',
      age: 51,
      factionLabel: 'Řád Přítmí',
      personality: 'Přísná, praktická, pracovitá',
      bio: 'Pečuje o kostelní zahradu a zná každou léčivou bylinu i jed v Lumerii. Jako první našla černý popel mezi záhony.',
      scheduleNote: 'Od úsvitu do soumraku u bylin a alchymistického stolu.',
      x: (SANCTUARY_TX + 10.5) * TILE_SIZE,
      y: (SANCTUARY_TY - 0.5) * TILE_SIZE,
      greeting: 'Nechoď mi do záhonů! Něco v lese zčernalo půdu i kořeny našich bylin.',
      accentColor: '#4ade80',
      settlementId: 'sanctuary',
    },
    {
      id: 'npc_sestra_tereza',
      name: 'Sestra Tereza',
      title: 'Nejmladší sestra · Zvonice',
      role: 'villager',
      dialogueId: 'dlg_tereza',
      spriteKey: 'npc_village_girl',
      age: 19,
      factionLabel: 'Řád Přítmí',
      personality: 'Citlivá, zvědavá, trochu bojácná',
      bio: 'Tvrdí, že každou noc slyší ze zvonice temné odbíjení, i když zvon je prasklý a všichni ostatní slyší jen ticho.',
      scheduleNote: 'Přes den u vstupu do kostela, v noci naslouchá zvonici.',
      x: (SANCTUARY_TX - 17.5) * TILE_SIZE,
      y: (SANCTUARY_TY - 1.5) * TILE_SIZE,
      greeting: 'Taky jsi to slyšel? V noci zvoní zvon... i když se ho nikdo nedotkne.',
      accentColor: '#c084fc',
      settlementId: 'sanctuary',
    },
    // === OBYVATELÉ JAVOROVA (Každý má jméno, příběh, dialog i denní režim!) ===
    {
      id: 'npc_blacksmith',
      name: 'Havel',
      title: 'Vesnický kovář',
      role: 'blacksmith',
      dialogueId: 'dlg_havel',
      spriteKey: 'npc_blacksmith',
      age: 46,
      factionLabel: 'Javorov',
      personality: 'Hrubý na pohled, ale zlaté srdce',
      bio: 'Kove nástroje pro celou vesnici a rád by opravil i prasklý kostelní zvon — potřebuje jen poctivou železnou rudu.',
      scheduleNote: 'Přes den v kovárně u výhně, večer v hostinci u Rózy.',
      x: (SANCTUARY_TX - 10.5) * TILE_SIZE,
      y: (SANCTUARY_TY - 0.5) * TILE_SIZE,
      greeting: 'Pec je rozžhavená. Jen kdybych měl dost rudy na ten nešťastný kostelní zvon.',
      accentColor: '#f97316',
      settlementId: 'sanctuary',
    },
    {
      id: 'npc_shrine',
      name: 'Oltář tříd',
      title: 'Změna třídy & Schopnosti',
      role: 'shrine',
      x: (SANCTUARY_TX - 9.5) * TILE_SIZE,
      y: (SANCTUARY_TY + 12) * TILE_SIZE,
      greeting: 'Zde můžeš kdykoli přepnout svou třídu (Bojovník / Mág / Lukostřelec) a rozdělit body schopností.',
      accentColor: '#a78bfa',
      settlementId: 'sanctuary',
    },
    {
      id: 'npc_merchant',
      name: 'Kupec Varek',
      title: 'Obchodník s výbavou',
      role: 'merchant',
      dialogueId: 'dlg_varek',
      spriteKey: 'npc_merchant_hooded',
      age: 41,
      factionLabel: 'Cech kupců',
      personality: 'Vypočítavý, ale drží slovo',
      bio: 'Vozí zboží po kamenné cestě mezi Stříbrobrodem a Javorovem. Poslední dobou mu karavany přepadávají smečky vlků.',
      scheduleNote: 'Přes den u stánku na náměstí.',
      x: (SANCTUARY_TX + 9.5) * TILE_SIZE,
      y: (SANCTUARY_TY + 12) * TILE_SIZE,
      greeting: 'Koupím vše, co ukořistíš v dungeonech, a prodám ti poctivé vybavení i lektvary.',
      accentColor: '#38bdf8',
      settlementId: 'sanctuary',
    },
    {
      id: 'npc_coop',
      name: 'Maják Spojenců',
      title: 'Lokální Bluetooth Co-op',
      role: 'coop_beacon',
      x: SANCTUARY_TX * TILE_SIZE,
      y: (SANCTUARY_TY + 12) * TILE_SIZE,
      greeting: 'Propoj blízké telefony přes Bluetooth nebo přivolej lokálního spojence do boje!',
      accentColor: '#60a5fa',
      settlementId: 'sanctuary',
    },
    {
      id: 'npc_sanctuary_inn',
      name: 'Róza',
      title: 'Hostinská U Zlomeného štítu',
      role: 'innkeeper',
      dialogueId: 'dlg_roza',
      spriteKey: 'npc_innkeeper',
      age: 38,
      factionLabel: 'Javorov',
      personality: 'Srdečná, všímavá, zná všechny drby',
      bio: 'Udržuje hostinec živý i v nejistých časech. Pamatuje si každého poutníka, který prošel směrem k Vesperhradu.',
      scheduleNote: 'Celý den v hostinci i na zápraží.',
      x: (SANCTUARY_TX - 5.5) * TILE_SIZE,
      y: (SANCTUARY_TY - 3.5) * TILE_SIZE,
      greeting: 'Pojď dál ke krbu! U mě v Javorově máš odpočinek zadarmo.',
      accentColor: '#f59e0b',
      settlementId: 'sanctuary',
    },
    {
      id: 'npc_farmer_jan',
      name: 'Jakub',
      title: 'Mlynář a správce statku',
      role: 'villager',
      dialogueId: 'dlg_jakub',
      spriteKey: 'npc_farmer',
      age: 44,
      factionLabel: 'Javorov',
      personality: 'Poctivý, pracovitý, teď trochu nervózní',
      bio: 'Spravuje větrný mlýn na východním návrší. V podkroví mlýna se mu přemnožily agresivní krysy a ztratil se i kus staré listiny.',
      scheduleNote: 'Mezi mlýnem a polnostmi na východě.',
      x: (SANCTUARY_TX + 16.5) * TILE_SIZE,
      y: (SANCTUARY_TY + 0.5) * TILE_SIZE,
      greeting: 'Na návrší se dějí divné věci. Do mlýna už večer sám nechodím.',
      accentColor: '#eab308',
      settlementId: 'sanctuary',
      patrolPoints: [
        { x: (SANCTUARY_TX + 15.5) * TILE_SIZE, y: (SANCTUARY_TY - 1) * TILE_SIZE },
        { x: (SANCTUARY_TX + 19.5) * TILE_SIZE, y: (SANCTUARY_TY + 2.5) * TILE_SIZE },
      ],
      patrolIdx: 0,
      patrolSpeed: 28,
      waitTimer: 0,
    },
    {
      id: 'npc_girl_klara',
      name: 'Anička',
      title: 'Dívka z náměstí',
      role: 'villager',
      dialogueId: 'dlg_anicka',
      spriteKey: 'npc_village_girl',
      age: 14,
      factionLabel: 'Javorov',
      personality: 'Bystrá, ale bojí se večerního lesa',
      bio: 'Chodívala sbírat maliny až na kraj hvozdu, ale poslední týdny tam slyší cizí šepot, který volá její jméno.',
      scheduleNote: 'Přes den kolem kašny na náměstí.',
      x: (SANCTUARY_TX + 4) * TILE_SIZE,
      y: (SANCTUARY_TY + 3.5) * TILE_SIZE,
      greeting: 'Do lesa už po setmění nechoď... něco tam napodobuje lidské hlasy.',
      accentColor: '#fb7185',
      settlementId: 'sanctuary',
      patrolPoints: [
        { x: (SANCTUARY_TX - 4) * TILE_SIZE, y: (SANCTUARY_TY + 3.5) * TILE_SIZE },
        { x: (SANCTUARY_TX + 4.5) * TILE_SIZE, y: (SANCTUARY_TY + 5) * TILE_SIZE },
      ],
      patrolIdx: 0,
      patrolSpeed: 36,
      waitTimer: 0,
    },
    {
      id: 'npc_gravekeeper_matej',
      name: 'Vavřinec',
      title: 'Hrobník starého hřbitova',
      role: 'villager',
      dialogueId: 'dlg_vavrinec',
      spriteKey: 'npc_gravekeeper',
      age: 59,
      factionLabel: 'Javorov',
      personality: 'Zádumčivý, tichý, ale nebojácný',
      bio: 'Dohlíží na hřbitov u kostela už čtvrt století. V noci našel jeden ze starých hrobů otevřený — zevnitř.',
      scheduleNote: 'U hrobů a železné brány západního hřbitova.',
      x: (SANCTUARY_TX - 17.5) * TILE_SIZE,
      y: (SANCTUARY_TY + 1.8) * TILE_SIZE,
      greeting: 'Některé hroby se neotvírají shora, poutníku.',
      accentColor: '#94a3b8',
      settlementId: 'sanctuary',
    },
    {
      id: 'npc_bretislav',
      name: 'Břetislav',
      title: 'Lesní lovec',
      role: 'scout',
      dialogueId: 'dlg_bretislav',
      spriteKey: 'ranger',
      age: 37,
      factionLabel: 'Javorov',
      personality: 'Zamlklý stopař s ostrým zrakem',
      bio: 'Zná každou pěšinu kolem Javorova i Borového Dvora. Včera se mu v lese ztratil věrný lovecký pes.',
      scheduleNote: 'Na jižní cestě u rozcestníku.',
      x: (SANCTUARY_TX + 2.8) * TILE_SIZE,
      y: (SANCTUARY_TY + 13.8) * TILE_SIZE,
      greeting: 'Pokud potkáš v lese psa se zeleným šátkem, pošli ho zpátky ke mně.',
      accentColor: '#22c55e',
      settlementId: 'sanctuary',
    },
    {
      id: 'npc_vilem',
      name: 'Vilém',
      title: 'Včelař z okraje statku',
      role: 'villager',
      dialogueId: 'dlg_vilem',
      spriteKey: 'villager_man',
      age: 53,
      factionLabel: 'Javorov',
      personality: 'Trpělivý, miluje přírodu a ticho',
      bio: 'Chová včely na louce za mlýnem. Poprvé v životě mu úly začaly produkovat hustý černý med, který páchne popelem.',
      scheduleNote: 'U plotu východní farmy.',
      x: (SANCTUARY_TX + 14.5) * TILE_SIZE,
      y: (SANCTUARY_TY + 4.4) * TILE_SIZE,
      greeting: 'Moje včely létají až k starému lesnímu oltáři a nosí zpátky černý med.',
      accentColor: '#f59e0b',
      settlementId: 'sanctuary',
    },
    {
      id: 'npc_matej_boy',
      name: 'Matěj',
      title: 'Chlapec ze studny',
      role: 'villager',
      dialogueId: 'dlg_matej_boy',
      spriteKey: 'villager_man',
      age: 10,
      factionLabel: 'Javorov',
      personality: 'Neposedný a trochu uplakaný',
      bio: 'Hrál si u staré kamenné studny a upustil tam dřevěného koníka po svém dědečkovi.',
      scheduleNote: 'Přes den běhá kolem kamenné studny na náměstí.',
      x: (SANCTUARY_TX - 8.2) * TILE_SIZE,
      y: (SANCTUARY_TY + 8.6) * TILE_SIZE,
      greeting: 'Nemůžu najít svého dřevěného koníka... neslyšel jsi něco dole ve studni?',
      accentColor: '#38bdf8',
      settlementId: 'sanctuary',
    },
    // --- Borový Dvůr (Úr. 2–4) ---
    {
      id: 'npc_mf_inn',
      name: 'Běta',
      title: 'Hostinská u Borového Dvora',
      role: 'innkeeper',
      dialogueId: 'dlg_beta',
      spriteKey: 'npc_innkeeper',
      age: 42,
      factionLabel: 'Borový Dvůr',
      personality: 'Vřelá, přímočará, drží osadu pohromadě',
      bio: 'Její otec pomohl založit zdejší dřevařský brod. Každému poutníkovi nalije horký vývar a poradí, kudy se vyhnout vlčím stezkám.',
      scheduleNote: 'Od úsvitu do noci za pultem hostince.',
      x: (915 - 2) * TILE_SIZE,
      y: (935 - 1) * TILE_SIZE,
      greeting: 'Teplá polévka a suchá sláma tě postaví na nohy!',
      accentColor: '#f59e0b',
      settlementId: 'misty_ford',
    },
    {
      id: 'npc_mf_scout',
      name: 'Kája',
      title: 'Hraničářka hvozdu',
      role: 'scout',
      dialogueId: 'dlg_kaja',
      spriteKey: 'ranger',
      age: 27,
      factionLabel: 'Strážci hvozdu',
      personality: 'Rychlá, tichá, nedůvěřuje kouřům z ruin',
      bio: 'Hlídá severní brod a sleduje pohyb vlků od Prokletého Enta. Jako první si všimla, že zvěř prchá z hlubšího lesa k Javorovu.',
      scheduleNote: 'Obchází okraj lesa a jižní rozcestí.',
      x: (915 + 3) * TILE_SIZE,
      y: (935 + 1) * TILE_SIZE,
      greeting: 'Doupě vlků leží kousek na jih. Pomůžeš nám očistit brod?',
      accentColor: '#4ade80',
      settlementId: 'misty_ford',
    },
    {
      id: 'npc_mf_woodcutter',
      name: 'Zdeněk',
      title: 'Dřevorubec z Borového Dvora',
      role: 'villager',
      dialogueId: 'dlg_zdenek',
      spriteKey: 'villager_man',
      age: 39,
      factionLabel: 'Borový Dvůr',
      personality: 'Pracovitý, veselý, ale unavený strachem ze tmy',
      bio: 'Staví palisádu a dodává klády do Javorova i Stříbrobrodu. Poslední týden mu vlci rozehnali vůz s dřevem.',
      scheduleNote: 'Pendlující mezi návsí a dřevařskou skládkou.',
      x: (915 + 1.2) * TILE_SIZE,
      y: (935 + 4.2) * TILE_SIZE,
      greeting: 'Pevné trámy jsou jediné, co odděluje klidnou noc od vlčích zubů.',
      accentColor: '#a3e635',
      settlementId: 'misty_ford',
      patrolPoints: [
        { x: (915 - 3.5) * TILE_SIZE, y: (935 + 3.8) * TILE_SIZE },
        { x: (915 + 4.2) * TILE_SIZE, y: (935 + 4.2) * TILE_SIZE },
      ],
      patrolIdx: 0,
      patrolSpeed: 30,
      waitTimer: 0,
    },
    // --- Stříbrobrod (Úr. 5–7) ---
    {
      id: 'npc_sm_inn',
      name: 'Dalibor',
      title: 'Krčmář Stříbrobrodu',
      role: 'innkeeper',
      dialogueId: 'dlg_dalibor',
      spriteKey: 'npc_innkeeper',
      age: 49,
      factionLabel: 'Stříbrobrod',
      personality: 'Rozvážný obchodník se slabostí pro staré písně',
      bio: 'V jeho karavanseraji přespávají formani mířící do hlavního města Vesperhradu. Ví o každém pohybu královských hlídek.',
      scheduleNote: 'V hlavní síni karavanseraje i u dvora.',
      x: (1135 - 3) * TILE_SIZE,
      y: (1055 - 1) * TILE_SIZE,
      greeting: 'Mezi ruinami je bezpečno jen u našeho ohně.',
      accentColor: '#f59e0b',
      settlementId: 'stone_market',
    },
    {
      id: 'npc_sm_chronicler',
      name: 'Matěj',
      title: 'Kronikář ze Stříbrobrodu',
      role: 'chronicler',
      dialogueId: 'dlg_kronikar_matej',
      spriteKey: 'npc_elder_wizard',
      age: 63,
      factionLabel: 'Řád kronikářů',
      personality: 'Pečlivý učenec s ostrým perem a slabým zrakem',
      bio: 'Spolupracuje s Otcem Silvanem z Javorova i knihovníky ve Vesperhradu. Sbírá runové opisy z celé východní nížiny.',
      scheduleNote: 'Při stole u karavanseraje zapisuje svědectví kupců.',
      x: (1135 + 2) * TILE_SIZE,
      y: (1055 + 1) * TILE_SIZE,
      greeting: 'Zaznamenávám každou poraženou stvůru i ztracenou relikvii.',
      accentColor: '#38bdf8',
      settlementId: 'stone_market',
    },
    {
      id: 'npc_sm_merchant',
      name: 'Radim',
      title: 'Kupec z kamenného mostu',
      role: 'merchant',
      dialogueId: 'dlg_radim',
      spriteKey: 'npc_merchant_hooded',
      age: 44,
      factionLabel: 'Cech kupců',
      personality: 'Smělý vyjednavač se smyslem pro vzácné relikvie',
      bio: 'Kupuje nálezy z katakomb i starých krypt a posílá je po řece dál do Vesperhradu. Se zvýšením mýta na mostě ale vůbec nesouhlasí.',
      scheduleNote: 'Od rána do soumraku u svého tržního stánku.',
      x: (1135 + 5) * TILE_SIZE,
      y: (1055 + 3) * TILE_SIZE,
      greeting: 'Výbava z hlubin ruin za poctivé zlato!',
      accentColor: '#38bdf8',
      settlementId: 'stone_market',
    },
    {
      id: 'npc_sm_guard',
      name: 'Jaroslav',
      title: 'Mostní strážce Stříbrobrodu',
      role: 'guard',
      dialogueId: 'dlg_jaroslav',
      spriteKey: 'npc_royal_guard',
      age: 34,
      factionLabel: 'Královská stráž',
      personality: 'Ostražitý, ctí zákon, ale soucítí s pocestnými',
      bio: 'Sloužil dřív u Karla v Javorově. Generál Oskar Vran mu nařídil zdvojnásobit hlídky u brodu a zaznamenávat podezřelé cizince.',
      scheduleNote: 'Hlídkuje mezi stánkem a kamennou cestou na západ.',
      x: (1135 - 0.5) * TILE_SIZE,
      y: (1055 + 4.5) * TILE_SIZE,
      greeting: 'Přechod je zatím volný, ale v noci se tu stahují vlčí smečky.',
      accentColor: '#94a3b8',
      settlementId: 'stone_market',
      patrolPoints: [
        { x: (1135 - 5.5) * TILE_SIZE, y: (1055 + 4.5) * TILE_SIZE },
        { x: (1135 + 3.5) * TILE_SIZE, y: (1055 + 4.5) * TILE_SIZE },
      ],
      patrolIdx: 0,
      patrolSpeed: 38,
      waitTimer: 0,
    },
    // --- Podskalí (Úr. 8–10) ---
    {
      id: 'npc_cw_inn',
      name: 'Ema',
      title: 'Správkyně tábora v Podskalí',
      role: 'innkeeper',
      dialogueId: 'dlg_ema',
      spriteKey: 'npc_innkeeper',
      age: 36,
      factionLabel: 'Podskalí',
      personality: 'Odhodlaná, pohotová, zná každého horníka jménem',
      bio: 'Stará se o zásobování a zraněné, kteří vyjdou ze severních šachet. Její bratr zmizel v zavalené Křišťálové propasti.',
      scheduleNote: 'U táborového ohně před strážní věží.',
      x: (905 - 2) * TILE_SIZE,
      y: (810 + 1) * TILE_SIZE,
      greeting: 'Před vstupem do Křišťálové propasti si naber síly.',
      accentColor: '#c084fc',
      settlementId: 'crystal_watch',
    },
    {
      id: 'npc_cw_scout',
      name: 'Viktor',
      title: 'Průzkumník horských šachet',
      role: 'chronicler',
      dialogueId: 'dlg_viktor',
      spriteKey: 'ranger',
      age: 41,
      factionLabel: 'Řád kronikářů',
      personality: 'Chladnokrevný, opatrný, mluví v konkrétních faktech',
      bio: 'Mapuje zapomenuté podzemní sály pod Podskalím. Tvrdí, že stejný obsidiánový tep jako u Golema cítil i pod starým chrámem ve Vesperhradu.',
      scheduleNote: 'Sleduje severní průsmyk u věže.',
      x: (905 + 3) * TILE_SIZE,
      y: (810 + 1) * TILE_SIZE,
      greeting: 'Obsidiánový Golem neodpouští chyby. Prověř si svou výzbroj!',
      accentColor: '#a78bfa',
      settlementId: 'crystal_watch',
    },
    {
      id: 'npc_cw_miner',
      name: 'Tobiáš',
      title: 'Předák horníků v Podskalí',
      role: 'villager',
      dialogueId: 'dlg_tobias',
      spriteKey: 'npc_blacksmith',
      age: 48,
      factionLabel: 'Podskalí',
      personality: 'Houževnatý, hlasitý, nikdy nenechá chlapa v šachtě',
      bio: 'Kope železo a modré krystaly pro kovárny celé Lumerie. Hluboko pod skálou narazil na dutou chodbu, ve které zní ozvěna zvonu.',
      scheduleNote: 'Obchází horský tábor a kontroluje zásoby.',
      x: (905 + 0.5) * TILE_SIZE,
      y: (810 + 4.2) * TILE_SIZE,
      greeting: 'Skála pod námi zpívá… a to se mi ani trochu nelíbí.',
      accentColor: '#38bdf8',
      settlementId: 'crystal_watch',
      patrolPoints: [
        { x: (905 - 3.2) * TILE_SIZE, y: (810 + 4) * TILE_SIZE },
        { x: (905 + 3.8) * TILE_SIZE, y: (810 + 4) * TILE_SIZE },
      ],
      patrolIdx: 0,
      patrolSpeed: 28,
      waitTimer: 0,
    },
    // === KNIGHT CAPTAIN, HERMITS OUTSIDE TOWN & ROAMING LIVING VILLAGERS ===
    {
      id: 'npc_captain_roland',
      name: 'Kapitán Roland',
      title: 'Cech rytířů (Nájem družiny)',
      role: 'knight_captain',
      dialogueId: 'dlg_roland',
      spriteKey: 'iron_knight',
      age: 43,
      factionLabel: 'Královská stráž',
      personality: 'Čestný veterán, chrání slabší a ctí přísahu',
      bio: 'Bývalý velitel královského oddílu z Vesperhradu. Odmítl bezhlavé rozkazy a v Javorově vede cech věrných rytířů, kteří doprovázejí hrdiny do temných krypt.',
      scheduleNote: 'Stojí na nádvoří před radnicí Javorova.',
      x: (SANCTUARY_TX + 4) * TILE_SIZE,
      y: (SANCTUARY_TY - 3) * TILE_SIZE,
      greeting: 'Najmi si až 3 udatné rytíře, kteří budou bojovat po tvém boku!',
      accentColor: '#60a5fa',
      settlementId: 'sanctuary',
    },
    {
      id: 'npc_villager_anna',
      name: 'Drahomíra',
      title: 'Stará obyvatelka Javorova',
      role: 'villager',
      dialogueId: 'dlg_drahomira',
      spriteKey: 'villager_woman',
      age: 74,
      factionLabel: 'Javorov',
      personality: 'Moudrá pamětnice starých časů',
      bio: 'Pamatuje si Lumerii před desítkami let. Její dědeček jí vyprávěl, že pod kostelem Tichého plamene není jen obyčejná krypta.',
      scheduleNote: 'Prochází se kolem náměstí a vzpomíná.',
      x: (SANCTUARY_TX - 3) * TILE_SIZE,
      y: (SANCTUARY_TY + 4) * TILE_SIZE,
      greeting: 'Ach, cizinče. Dříve bývaly tyto cesty plné poutníků mířících do Vesperhradu.',
      accentColor: '#f472b6',
      settlementId: 'sanctuary',
      patrolPoints: [
        { x: (SANCTUARY_TX - 7) * TILE_SIZE, y: (SANCTUARY_TY + 3) * TILE_SIZE },
        { x: (SANCTUARY_TX + 7) * TILE_SIZE, y: (SANCTUARY_TY + 3) * TILE_SIZE },
        { x: (SANCTUARY_TX + 7) * TILE_SIZE, y: (SANCTUARY_TY + 8) * TILE_SIZE },
        { x: (SANCTUARY_TX - 7) * TILE_SIZE, y: (SANCTUARY_TY + 8) * TILE_SIZE },
      ],
      patrolIdx: 0,
      patrolSpeed: 38,
      waitTimer: 0,
    },
    {
      id: 'npc_villager_josef',
      name: 'Ondřej',
      title: 'Pastýř z Javorova',
      role: 'villager',
      dialogueId: 'dlg_ondrej',
      spriteKey: 'villager_man',
      age: 35,
      factionLabel: 'Javorov',
      personality: 'Poctivý a ustaraný o své stádo',
      bio: 'Před několika dny se mu z pastvy nevrátily dvě ovce. Stopa vedla hluboko směrem k Borovému Dvoru.',
      scheduleNote: 'Ráno a odpoledne chodí kolem trhu a ptá se pocestných.',
      x: (SANCTUARY_TX + 6) * TILE_SIZE,
      y: (SANCTUARY_TY + 1) * TILE_SIZE,
      greeting: 'Nepadla ti někde u cesty do oka bílá ovčí stopa?',
      accentColor: '#fbbf24',
      settlementId: 'sanctuary',
      patrolPoints: [
        { x: (SANCTUARY_TX + 6) * TILE_SIZE, y: (SANCTUARY_TY - 1) * TILE_SIZE },
        { x: (SANCTUARY_TX + 6) * TILE_SIZE, y: (SANCTUARY_TY + 9) * TILE_SIZE },
        { x: (SANCTUARY_TX + 2) * TILE_SIZE, y: (SANCTUARY_TY + 9) * TILE_SIZE },
      ],
      patrolIdx: 0,
      patrolSpeed: 32,
      waitTimer: 0,
    },
    {
      id: 'npc_guard_north',
      name: 'Karel',
      title: 'Strážný severní cesty',
      role: 'guard',
      dialogueId: 'dlg_karel',
      spriteKey: 'npc_royal_guard',
      age: 31,
      factionLabel: 'Královská stráž',
      personality: 'Bdělý, disciplinovaný, přímý',
      bio: 'Hlídá severní bránu Javorova na rozkazu velitele Oskara Vrana z Vesperhradu.',
      scheduleNote: 'Hlídkuje u severních hradeb po celý den i noc.',
      x: (SANCTUARY_TX - 2) * TILE_SIZE,
      y: (SANCTUARY_TY - 12) * TILE_SIZE,
      greeting: 'Uvnitř Javorova vládne klid. Na cestě do Vesperhradu však buď ve střehu.',
      accentColor: '#94a3b8',
      settlementId: 'sanctuary',
      patrolPoints: [
        { x: (SANCTUARY_TX - 8) * TILE_SIZE, y: (SANCTUARY_TY - 12.2) * TILE_SIZE },
        { x: (SANCTUARY_TX + 8) * TILE_SIZE, y: (SANCTUARY_TY - 12.2) * TILE_SIZE },
      ],
      patrolIdx: 0,
      patrolSpeed: 44,
      waitTimer: 0,
    },
    // Hermits living OUTSIDE the main town!
    {
      id: 'npc_hermit_w',
      name: 'Poustevník Mirek',
      title: 'Lesní bylinkář (Mimo město)',
      role: 'hermit',
      dialogueId: 'dlg_mirek',
      spriteKey: 'hermit',
      age: 61,
      factionLabel: 'Strážci hvozdu',
      personality: 'Osamělý, laskavý, rozumí řeči ptáků i bylin',
      bio: 'Odešel z Javorova před patnácti lety poté, co nesouhlasil se sporem mezi radou a starými léčiteli. Sbírá měsíční byliny pod západními duby.',
      scheduleNote: 'Žije u své samoty na západ od palisády.',
      x: 976 * TILE_SIZE,
      y: 1002 * TILE_SIZE,
      greeting: 'Žiji tu sám u západní stezky. Přines mi Měsíční byliny a odměním tě!',
      accentColor: '#4ade80',
    },
    {
      id: 'npc_hermit_e',
      name: 'Mnich Ambrož',
      title: 'Strážce kaple (Mimo město)',
      role: 'hermit',
      dialogueId: 'dlg_ambroz',
      spriteKey: 'hermit',
      age: 66,
      factionLabel: 'Řád Tichého plamene',
      personality: 'Asketa s neotřesitelnou vírou a těžkým tajemstvím',
      bio: 'Kdysi zvonil v hlavním chrámu ve Vesperhradu. Když zaslechl puklinu v řádu, odešel hlídat zapomenutou kapli východně od Javorova.',
      scheduleNote: 'Střeží vchod na staré cestě u Prokleté kaple.',
      x: 1038 * TILE_SIZE,
      y: 1018 * TILE_SIZE,
      greeting: 'Prokletá kaple nedaleko ukrývá vzácný poklad i ducha minulosti.',
      accentColor: '#c084fc',
    },
    // === VESPERHRAD – HLAVNÍ MĚSTO LUMERIE (11 pojmenovaných postav s identitou a dialogy!) ===
    {
      id: 'npc_king_aldemar',
      name: 'Král Aldemar III.',
      title: 'Panovník království Lumerie',
      role: 'elder',
      dialogueId: 'dlg_aldemar',
      spriteKey: 'paladin',
      age: 54,
      factionLabel: 'Koruna Lumerie',
      personality: 'Moudrý, spravedlivý, tíží ho sílící rozkol mezi řádem a armádou',
      bio: 'Vládne Lumerii s mírností už dvacet let. Zprávy o zvonění v Javorově a nepokojích u Stříbrobrodu ho přesvědčily, že stará pečeť Přítmí skutečně slábne.',
      scheduleNote: 'Přijímá posly na nádvoří před Královským hradem Vesperhradu.',
      x: VESPER_TX * TILE_SIZE,
      y: (VESPER_TY - 9.8) * TILE_SIZE,
      greeting: 'Vítej ve Vesperhradu, hrdino z Javorova. Lumerie potřebuje čistý zrak i pevnou paži.',
      accentColor: '#f59e0b',
      settlementId: 'vesperhrad',
    },
    {
      id: 'npc_archpriest_damian',
      name: 'Arcikněz Damián Veyr',
      title: 'Nejvyšší duchovní · Velký chrám Přítmí',
      role: 'elder',
      dialogueId: 'dlg_damian',
      spriteKey: 'npc_elder_wizard',
      age: 62,
      factionLabel: 'Nejvyšší rada Přítmí',
      personality: 'Hluboce vzdělaný, chladně klidný, tají dávnou přísahu řádu',
      bio: 'Stojí v čele Velkého chrámu Přítmí ve Vesperhradu. Jako jediný má klíč ke zakázanému podzemí pod chrámem, kde před lety uvěznili odpadlého inkvizitora Morvrana.',
      scheduleNote: 'Vede obřady před schody Velkého chrámu Přítmí.',
      x: (VESPER_TX - 14.0) * TILE_SIZE,
      y: (VESPER_TY - 1.5) * TILE_SIZE,
      greeting: 'Světlo Přítmí se nebrání pochybnostem, ale netrpí zradu.',
      accentColor: '#c084fc',
      settlementId: 'vesperhrad',
    },
    {
      id: 'npc_general_oskar',
      name: 'Generál Oskar Vran',
      title: 'Velitel královské armády',
      role: 'knight_captain',
      dialogueId: 'dlg_oskar',
      spriteKey: 'npc_royal_guard',
      age: 47,
      factionLabel: 'Královská stráž',
      personality: 'Přísný, pragmatický, věří železné disciplíně víc než proroctvím',
      bio: 'Zdvojnásobil hlídky na cestách i mýto u Stříbrobrodu. Tvrdí, že Lumerii zachrání jen připravené šiky — ač někteří pochybují, zda nepřekračuje královy rozkazy.',
      scheduleNote: 'Dohlíží na výcvik a provoz u jižní královské brány.',
      x: (VESPER_TX + 3.2) * TILE_SIZE,
      y: (VESPER_TY + 12.2) * TILE_SIZE,
      greeting: 'Vojáka poznáš podle držení štítu, ne podle řečí z hostince.',
      accentColor: '#ef4444',
      settlementId: 'vesperhrad',
    },
    {
      id: 'npc_livia_soren',
      name: 'Livia Sorenová',
      title: 'Hlavní archivářka Královské knihovny',
      role: 'chronicler',
      dialogueId: 'dlg_livia',
      spriteKey: 'battle_mage',
      age: 34,
      factionLabel: 'Řád kronikářů',
      personality: 'Bystrá, neústupná, pátrá po zamlčených kapitolách historie',
      bio: 'Spravuje Knihovnu starých svitků ve Vesperhradu a tajně si dopisuje s Otcem Silvanem z Javorova. Podezírá, že z královských archivů zmizely mapy starých zvonů.',
      scheduleNote: 'Před vchodem do Knihovny starých svitků na východě náměstí.',
      x: (VESPER_TX + 14.0) * TILE_SIZE,
      y: (VESPER_TY - 1.5) * TILE_SIZE,
      greeting: 'Pravda se dá zapečetit v knihovně, ale nikdy ne natrvalo.',
      accentColor: '#38bdf8',
      settlementId: 'vesperhrad',
    },
    {
      id: 'npc_vesper_blacksmith',
      name: 'Mistr Bořivoj',
      title: 'Královský zbrojíř Vesperhradu',
      role: 'blacksmith',
      dialogueId: 'dlg_borivoj',
      spriteKey: 'npc_blacksmith',
      age: 58,
      factionLabel: 'Vesperhrad',
      personality: 'Hrdý mistr řemesla, bývalý učitel kováře Havla z Javorova',
      bio: 'Kove zdobené kyrysy pro královskou gardu i vzácné čepele z mithrilu. Na Havla v Javorově vzpomíná s úctou a hlubokou úsměvnou nostalgií.',
      scheduleNote: 'Celý den u rozžhavené královské výhně, večer u stolu U Zlatého lva.',
      x: (VESPER_TX + 10.2) * TILE_SIZE,
      y: (VESPER_TY + 5.6) * TILE_SIZE,
      dayPos: { x: (VESPER_TX + 10.2) * TILE_SIZE, y: (VESPER_TY + 5.6) * TILE_SIZE },
      nightPos: { x: (VESPER_TX - 8.2) * TILE_SIZE, y: (VESPER_TY + 6.4) * TILE_SIZE },
      dayActivity: 'Kove rytířskou ocel u královské výhně Vesperhradu.',
      nightActivity: 'Odpočívá po celodenní práci u džbánu před hostincem U Zlatého lva.',
      dayGreeting: 'Vesperhradská ocel se neohne ani před černým rytířem!',
      nightGreeting: 'Výheň už pro dnešek chladne, příteli — ale dobrou zbroj poznám i potmě!',
      shiftRole: 'artisan',
      greeting: 'Vesperhradská ocel se neohne ani před černým rytířem!',
      accentColor: '#f97316',
      settlementId: 'vesperhrad',
      kingdomId: 'lumeria',
    },
    {
      id: 'npc_vesper_alchemist',
      name: 'Alchymistka Klára',
      title: 'Královská apatykářka',
      role: 'herbalist',
      dialogueId: 'dlg_klara_alch',
      spriteKey: 'villager_woman',
      age: 31,
      factionLabel: 'Vesperhrad',
      personality: 'Zvídavá, energická, miluje vzácné houby a krystalické prášky',
      bio: 'Připravuje protijedy pro královské zvědy a zkoumá podivný černý med i popel, které jí poslala Sestra Bohdana z Javorova.',
      scheduleNote: 'Ve dne míchá elixíry před apatykou, v noci sbírá rosu u kašny.',
      x: (VESPER_TX - 10.2) * TILE_SIZE,
      y: (VESPER_TY + 13.0) * TILE_SIZE,
      dayPos: { x: (VESPER_TX - 10.2) * TILE_SIZE, y: (VESPER_TY + 13.0) * TILE_SIZE },
      nightPos: { x: (VESPER_TX - 4.2) * TILE_SIZE, y: (VESPER_TY + 2.4) * TILE_SIZE },
      dayActivity: 'Destiluje léčivé elixíry a protijedy před Královskou apatykou.',
      nightActivity: 'Za svitu luceren kontroluje noční bylinné výluhy u kašny.',
      shiftRole: 'artisan',
      greeting: 'Pozor na ten zelený roztok — pění víc než obvykle!',
      accentColor: '#4ade80',
      settlementId: 'vesperhrad',
      kingdomId: 'lumeria',
    },
    {
      id: 'npc_vesper_merchant',
      name: 'Kupec Bernard',
      title: 'Představený Velkého tržiště',
      role: 'merchant',
      dialogueId: 'dlg_bernard',
      spriteKey: 'npc_merchant_hooded',
      age: 51,
      factionLabel: 'Cech kupců',
      personality: 'Uhlazený diplomat s přesným přehledem o cenách v celé Lumerii',
      bio: 'Řídí zásobování hlavního města ze Stříbrobrodu i Podskalí. Hledá spolehlivé dobrodruhy, kteří znovu uvolní obchodní stezky.',
      scheduleNote: 'Přes den vede Velké tržiště, po setmění účtuje U Zlatého lva.',
      x: (VESPER_TX + 9.2) * TILE_SIZE,
      y: (VESPER_TY + 13.0) * TILE_SIZE,
      dayPos: { x: (VESPER_TX + 9.2) * TILE_SIZE, y: (VESPER_TY + 13.0) * TILE_SIZE },
      nightPos: { x: (VESPER_TX - 11.2) * TILE_SIZE, y: (VESPER_TY + 6.4) * TILE_SIZE },
      dayActivity: 'Sjednává obchody u svého stánku na Velkém tržišti.',
      nightActivity: 'Po uzavření trhu přepočítává zlaťáky u terasy Zlatého lva.',
      dayGreeting: 'Vítej na největším trhu Lumerie! Zlato tu mění majitele rychleji než drby.',
      nightGreeting: 'Stánky jsme už zavřeli, ale pro dobrého zákazníka mám měšec i zboží vždy po ruce.',
      shiftRole: 'merchant',
      greeting: 'Vítej na největším trhu Lumerie! Zlato tu mění majitele rychleji než drby.',
      accentColor: '#38bdf8',
      settlementId: 'vesperhrad',
      kingdomId: 'lumeria',
    },
    {
      id: 'npc_vesper_inn',
      name: 'Štěpánka',
      title: 'Hostinská U Zlatého lva',
      role: 'innkeeper',
      dialogueId: 'dlg_stepanka',
      spriteKey: 'npc_innkeeper',
      age: 45,
      factionLabel: 'Vesperhrad',
      personality: 'Rázná, pohostinná, nikomu neodpustí prázdný talíř',
      bio: 'Její hostinec U Zlatého lva hostí rytíře, posly z dalekých provincií i obchodníky. Ví o tajných schůzkách mezi strážci a kronikáři.',
      scheduleNote: 'Ve dne i v noci na terase hostince na západě náměstí.',
      x: (VESPER_TX - 9.8) * TILE_SIZE,
      y: (VESPER_TY + 5.6) * TILE_SIZE,
      dayActivity: 'Chystá soudky a obědy pro posly na terase Zlatého lva.',
      nightActivity: 'Rozlévá horkou medovinu řemeslníkům a poutníkům u večerních luceren.',
      greeting: 'U Zlatého lva máš teplé lůžko i poctivý džbán medoviny!',
      accentColor: '#f59e0b',
      settlementId: 'vesperhrad',
      kingdomId: 'lumeria',
    },
    {
      id: 'npc_vesper_guard',
      name: 'Strážný Ctibor',
      title: 'Královská garda Vesperhradu',
      role: 'guard',
      dialogueId: 'dlg_ctibor',
      spriteKey: 'iron_knight',
      age: 29,
      factionLabel: 'Královská stráž',
      personality: 'Loajální, hrdý na erb Lumerie, občas unavený dlouhými směnami',
      bio: 'Slouží v čestné stráži u kašny na hlavním náměstí. Každý večer slýchá z chrámových sklepů podivné kroky, ale nesmí opustit hlídku.',
      scheduleNote: 'Ve dne hlídá kašnu, v noci s lucernou střeží jižní bránu a chrám.',
      x: (VESPER_TX - 2.6) * TILE_SIZE,
      y: (VESPER_TY + 4.5) * TILE_SIZE,
      greeting: 'Uvnitř hradeb Vesperhradu bdí královská garda.',
      nightGreeting: 'Stůj v záři lucerny, poutníku! Noční hlídka Vesperhradu nikdy nespí.',
      dayActivity: 'Drží čestnou denní hlídku kolem královské kašny.',
      nightActivity: 'S rozsvícenou lucernou kontroluje noční klid od brány k chrámu.',
      shiftRole: 'night_watch',
      accentColor: '#94a3b8',
      settlementId: 'vesperhrad',
      kingdomId: 'lumeria',
      patrolPoints: [
        { x: (VESPER_TX - 2.6) * TILE_SIZE, y: (VESPER_TY - 4.5) * TILE_SIZE },
        { x: (VESPER_TX - 2.6) * TILE_SIZE, y: (VESPER_TY + 11.5) * TILE_SIZE },
      ],
      nightPatrolPoints: [
        { x: (VESPER_TX - 12.0) * TILE_SIZE, y: (VESPER_TY - 1.5) * TILE_SIZE },
        { x: (VESPER_TX - 1.5) * TILE_SIZE, y: (VESPER_TY + 14.5) * TILE_SIZE },
        { x: (VESPER_TX + 9.5) * TILE_SIZE, y: (VESPER_TY + 8.5) * TILE_SIZE },
      ],
      patrolIdx: 0,
      patrolSpeed: 40,
      waitTimer: 0,
    },
    {
      id: 'npc_vesper_citizen1',
      name: 'Vojtěch',
      title: 'Měšťan a sběratel map',
      role: 'villager',
      dialogueId: 'dlg_vojtech',
      spriteKey: 'villager_man',
      age: 42,
      factionLabel: 'Vesperhrad',
      personality: 'Nadšený vypravěč, rád poradí poutníkům s cestami',
      bio: 'Sbírá staré cestovní mapy z celé Lumerie i za východní Bránou světů. Tvrdí, že všechny čtyři vedlejší osady byly založeny podél prastaré zvonové linie.',
      scheduleNote: 'Ve dne korzuje mezi kašnou a tržištěm, večer sedává u hostince.',
      x: (VESPER_TX + 4.2) * TILE_SIZE,
      y: (VESPER_TY + 4.0) * TILE_SIZE,
      nightPos: { x: (VESPER_TX - 7.8) * TILE_SIZE, y: (VESPER_TY + 7.2) * TILE_SIZE },
      dayActivity: 'Prohlíží nové mapy mezi kašnou a Velkým tržištěm.',
      nightActivity: 'Vypráví cestovatelské historky u večerního stolu Zlatého lva.',
      shiftRole: 'citizen',
      greeting: 'Cestovatel z Javorova? Pověz mi, jaké jsou cesty na jihu!',
      accentColor: '#fbbf24',
      settlementId: 'vesperhrad',
      kingdomId: 'lumeria',
      patrolPoints: [
        { x: (VESPER_TX + 3.2) * TILE_SIZE, y: (VESPER_TY + 2.5) * TILE_SIZE },
        { x: (VESPER_TX + 7.5) * TILE_SIZE, y: (VESPER_TY + 9.2) * TILE_SIZE },
        { x: (VESPER_TX + 3.2) * TILE_SIZE, y: (VESPER_TY + 9.2) * TILE_SIZE },
      ],
      patrolIdx: 0,
      patrolSpeed: 34,
      waitTimer: 0,
    },
    {
      id: 'npc_vesper_citizen2',
      name: 'Eliška',
      title: 'Šlechtična z horní čtvrti',
      role: 'villager',
      dialogueId: 'dlg_eliska',
      spriteKey: 'npc_village_girl',
      age: 26,
      factionLabel: 'Vesperhrad',
      personality: 'Vnímavá, kultivovaná, všímá si dvorských intrik',
      bio: 'Její rodina podporuje Knihovnu starých svitků i nemocnici řádu. Znepokojuje ji, že Arcikněz Damián Veyr přestal chodit na večerní královské rady.',
      scheduleNote: 'Ve dne se prochází po horním nádvoří, večer čte u knihovny.',
      x: (VESPER_TX - 5.2) * TILE_SIZE,
      y: (VESPER_TY - 4.2) * TILE_SIZE,
      nightPos: { x: (VESPER_TX + 11.8) * TILE_SIZE, y: (VESPER_TY - 2.2) * TILE_SIZE },
      dayActivity: 'Prochází se po horním královském nádvoří před hradem.',
      nightActivity: 'Pod lucernou u Knihovny starých svitků rozmlouvá s učenci.',
      shiftRole: 'citizen',
      greeting: 'Ve Vesperhradu září lucerny, přesto ve stínech hradu cítím napětí.',
      accentColor: '#f472b6',
      settlementId: 'vesperhrad',
      kingdomId: 'lumeria',
      patrolPoints: [
        { x: (VESPER_TX - 8.2) * TILE_SIZE, y: (VESPER_TY - 3.6) * TILE_SIZE },
        { x: (VESPER_TX + 8.2) * TILE_SIZE, y: (VESPER_TY - 3.6) * TILE_SIZE },
      ],
      patrolIdx: 0,
      patrolSpeed: 32,
      waitTimer: 0,
    },
    // === SVĚTLOHRAD – VELKÁ 300×200 KRÁLOVSKÁ METROPOLE ZÁPADU (16 UNIKÁTNÍCH ŽIVÝCH NPC S DENNÍM A NOČNÍM REŽIMEM!) ===
    {
      id: 'npc_svet_chamberlain',
      name: 'Komoří Valerián',
      title: 'Strážce pečeti Světlohradu',
      role: 'chronicler',
      dialogueId: 'dlg_svet_chamberlain',
      spriteKey: 'npc_elder_wizard',
      age: 59,
      factionLabel: 'Dvůr Světlohradu',
      personality: 'Vznešený, bdělý, po smrti krále zlomený žalem',
      bio: 'Spravuje záznamy zlaté citadely a dohlíží na stráž u vstupu do třípatrového podzemí Velekrále Aurelia IV.',
      scheduleNote: 'Ve dne přijímá posly před Velkým hradem, v noci kontroluje Královský archiv.',
      x: (SVETLOHRAD_TX - 8) * TILE_SIZE,
      y: (SVETLOHRAD_TY + 4) * TILE_SIZE,
      dayPos: { x: (SVETLOHRAD_TX - 8) * TILE_SIZE, y: (SVETLOHRAD_TY + 4) * TILE_SIZE },
      nightPos: { x: (SVETLOHRAD_TX - 24) * TILE_SIZE, y: (SVETLOHRAD_TY + 23) * TILE_SIZE },
      dayActivity: 'Přijímá posly a kontroluje pečetě před Velkým hradem Světlohradu.',
      nightActivity: 'Za svitu svící uzamyká listiny před Královským archivem.',
      dayGreeting: 'Zlatá koruna Světlohradu chrání celý západ před stíny.',
      nightGreeting: 'I v tichu noci bdí pečeť Velekrále nad našimi hradbami.',
      shiftRole: 'clergy',
      greeting: 'Zlatá koruna Světlohradu chrání celý západ před stíny.',
      accentColor: '#facc15',
      settlementId: 'svetlohrad',
      kingdomId: 'svetlohrad',
    },
    {
      id: 'npc_svet_merchant',
      name: 'Královský kupec Tadeáš',
      title: 'Správce západního trhu',
      role: 'merchant',
      dialogueId: 'dlg_svet_merchant',
      spriteKey: 'npc_merchant_hooded',
      age: 48,
      factionLabel: 'Kupecká komora Světlohradu',
      personality: 'Opatrný obchodník závislý na bezpečí královských karavan',
      bio: 'Zásobuje posádku i měšťany Světlohradu. Bez ochrany Velekrále se jeho dodávky okamžitě hroutí a ceny letí vzhůru.',
      scheduleNote: 'Ve dne obchoduje na hlavním nádvoří a tržišti, v noci večeří U Zlatého štítu.',
      x: (SVETLOHRAD_TX + 12) * TILE_SIZE,
      y: (SVETLOHRAD_TY + 6) * TILE_SIZE,
      dayPos: { x: (SVETLOHRAD_TX + 12) * TILE_SIZE, y: (SVETLOHRAD_TY + 6) * TILE_SIZE },
      nightPos: { x: (SVETLOHRAD_TX + 80) * TILE_SIZE, y: (SVETLOHRAD_TY + 34) * TILE_SIZE },
      dayPatrolPoints: [
        { x: (SVETLOHRAD_TX + 12) * TILE_SIZE, y: (SVETLOHRAD_TY + 6) * TILE_SIZE },
        { x: (SVETLOHRAD_TX + 68) * TILE_SIZE, y: (SVETLOHRAD_TY + 16) * TILE_SIZE },
      ],
      patrolSpeed: 36,
      dayActivity: 'Kontroluje karavany mezi vnitřní citadelou a Velkým tržištěm.',
      nightActivity: 'Odpočívá na dřevěné terase hostince U Zlatého štítu.',
      dayGreeting: 'Zboží ze všech koutů západních plání, přímo pod záštitou Velekrále!',
      nightGreeting: 'Karavany už spí, ale pro pocestného otevřu cestovní truhlici i večer.',
      shiftRole: 'merchant',
      greeting: 'Zboží ze všech koutů západních plání, přímo pod záštitou Velekrále!',
      accentColor: '#38bdf8',
      settlementId: 'svetlohrad',
      kingdomId: 'svetlohrad',
    },
    {
      id: 'npc_svet_blacksmith',
      name: 'Zbrojířka Aurelie',
      title: 'Mistryně Zlaté výhně',
      role: 'blacksmith',
      dialogueId: 'dlg_svet_blacksmith',
      spriteKey: 'npc_blacksmith',
      age: 41,
      factionLabel: 'Zlatá výheň Světlohradu',
      personality: 'Hrdá kovářka sluneční oceli',
      bio: 'Udržuje zbroj královských paladinů a kušníků ve východní zbrojnici Světlohradu.',
      scheduleNote: 'Přes den kove u Zlaté výhně, v noci odpočívá u hostince.',
      x: (SVETLOHRAD_TX + 84) * TILE_SIZE,
      y: (SVETLOHRAD_TY - 18) * TILE_SIZE,
      dayPos: { x: (SVETLOHRAD_TX + 84) * TILE_SIZE, y: (SVETLOHRAD_TY - 18) * TILE_SIZE },
      nightPos: { x: (SVETLOHRAD_TX + 88) * TILE_SIZE, y: (SVETLOHRAD_TY + 34) * TILE_SIZE },
      dayActivity: 'Buší kladivem do rozžhavené sluneční oceli před Zlatou výhní.',
      nightActivity: 'Po celodenním kování popíjí medovinu před hostincem U Zlatého štítu.',
      dayGreeting: 'Sluneční ocel z mé výhně odrazí i čepel Přítmí.',
      nightGreeting: 'Ruce mám ještě od sazí, ale o slévání legendární zbroje si promluvím ráda i večer!',
      shiftRole: 'artisan',
      greeting: 'Sluneční ocel z mé výhně odrazí i čepel Přítmí.',
      accentColor: '#fb923c',
      settlementId: 'svetlohrad',
      kingdomId: 'svetlohrad',
    },
    {
      id: 'npc_svet_inn',
      name: 'Hostinská Berta',
      title: 'Hostinec U Zlatého štítu',
      role: 'innkeeper',
      dialogueId: 'dlg_svet_inn',
      spriteKey: 'npc_innkeeper',
      age: 52,
      factionLabel: 'Světlohrad',
      personality: 'Starostlivá, ale po pádu krále vyděšená z bezvládí',
      bio: 'Vede vyhlášený hostinec ve východní čtvrti Světlohradu pro poutníky i královské posly.',
      scheduleNote: 'Ve dne chystá stoly, v noci vítá řemeslníky z celého města.',
      x: (SVETLOHRAD_TX + 84) * TILE_SIZE,
      y: (SVETLOHRAD_TY + 36) * TILE_SIZE,
      dayActivity: 'Větrá pokoje a chystá pečeni pro denní hosty U Zlatého štítu.',
      nightActivity: 'Obsluhuje rušnou večerní společnost řemeslníků a kupců.',
      dayGreeting: 'Pojď dál, poutníče, U Zlatého štítu je vždy bezpečno.',
      nightGreeting: 'Venku už padla noc! Pojď se ohřát k našemu krbu, lůžko je připravené.',
      greeting: 'Pojď dál, poutníče, U Zlatého štítu je vždy bezpečno.',
      accentColor: '#fbbf24',
      settlementId: 'svetlohrad',
      kingdomId: 'svetlohrad',
    },
    {
      id: 'npc_svet_watch_captain',
      name: 'Hejtman Marek',
      title: 'Velitel Východní zlaté brány',
      role: 'knight_captain',
      dialogueId: 'dlg_svet_watch_captain',
      spriteKey: 'npc_royal_guard',
      age: 46,
      factionLabel: 'Zlatá garda Světlohradu',
      personality: 'Neúplatný veterán pohraničních válek, bdí nad pořádkem u hlavní brány',
      bio: 'Velel obraně východní hradby už dvacet let. Každý večer osobně kontroluje střídání denní a noční stráže.',
      scheduleNote: 'Ve dne u Východní brány, v noci obchází hradby až k vnitřní citadele.',
      x: (SVETLOHRAD_MAX_X - 10) * TILE_SIZE,
      y: (SVETLOHRAD_TY - 3) * TILE_SIZE,
      dayPatrolPoints: [
        { x: (SVETLOHRAD_MAX_X - 10) * TILE_SIZE, y: (SVETLOHRAD_TY - 6) * TILE_SIZE },
        { x: (SVETLOHRAD_MAX_X - 10) * TILE_SIZE, y: (SVETLOHRAD_TY + 6) * TILE_SIZE },
      ],
      nightPatrolPoints: [
        { x: (SVETLOHRAD_MAX_X - 12) * TILE_SIZE, y: SVETLOHRAD_TY * TILE_SIZE },
        { x: (SVETLOHRAD_TX + 58) * TILE_SIZE, y: SVETLOHRAD_TY * TILE_SIZE },
      ],
      patrolSpeed: 42,
      dayActivity: 'Kontroluje příchozí poutníky a vozy u Východní královské brány.',
      nightActivity: 'S lucernou kontroluje noční hlídky mezi Východní bránou a citadelou.',
      dayGreeting: 'Vítej u bran Světlohradu! Dokud ctíš zákon Velekrále, jsi pod naší ochranou.',
      nightGreeting: 'Noční stráž je zdvojnásobena! Ukaž tvář ve světle lucerny, cizinče.',
      shiftRole: 'day_guard',
      greeting: 'Vítej u bran Světlohradu! Dokud ctíš zákon Velekrále, jsi pod naší ochranou.',
      accentColor: '#fde047',
      settlementId: 'svetlohrad',
      kingdomId: 'svetlohrad',
    },
    {
      id: 'npc_svet_night_watch',
      name: 'Ponocný Barnabáš',
      title: 'Noční hlídka s lucernou',
      role: 'guard',
      dialogueId: 'dlg_svet_night_watch',
      spriteKey: 'guard',
      age: 38,
      factionLabel: 'Městská ponocná služba',
      personality: 'Pozorný, rozvážný, zná každý kout nočního Světlohradu',
      bio: 'Přes den odpočívá u kasáren Zlaté gardy, ale se soumrakem zapaluje železnou lucernu a vyvolává hodiny po tržní a kovářské čtvrti.',
      scheduleNote: 'Přes den odpočívá u kasáren, v noci obchází východní čtvrtě s lucernou.',
      x: (SVETLOHRAD_TX + 30) * TILE_SIZE,
      y: (SVETLOHRAD_TY - 6) * TILE_SIZE,
      dayPos: { x: (SVETLOHRAD_TX + 30) * TILE_SIZE, y: (SVETLOHRAD_TY - 6) * TILE_SIZE },
      nightPatrolPoints: [
        { x: (SVETLOHRAD_TX + 64) * TILE_SIZE, y: (SVETLOHRAD_TY + 18) * TILE_SIZE },
        { x: (SVETLOHRAD_TX + 96) * TILE_SIZE, y: (SVETLOHRAD_TY + 18) * TILE_SIZE },
        { x: (SVETLOHRAD_TX + 96) * TILE_SIZE, y: (SVETLOHRAD_TY - 18) * TILE_SIZE },
        { x: (SVETLOHRAD_TX + 64) * TILE_SIZE, y: (SVETLOHRAD_TY - 18) * TILE_SIZE },
      ],
      patrolSpeed: 44,
      dayActivity: 'Odpočívá na lavičce před Královskými kasárnami po noční službě.',
      nightActivity: 'Obchází ztichlé tržiště a dílny s rozsvícenou ponocnou lucernou.',
      dayGreeting: 'Zív... přes den drží hlídku paladinové, má směna začíná až se soumrakem.',
      nightGreeting: 'Opatruj oheň a klidnou noc! Všechny brány Světlohradu jsou zajištěny.',
      shiftRole: 'night_watch',
      greeting: 'Lucerna svítí a hradby drží!',
      accentColor: '#fbbf24',
      settlementId: 'svetlohrad',
      kingdomId: 'svetlohrad',
    },
    {
      id: 'npc_svet_miller',
      name: 'Mlynář Vavřinec',
      title: 'Správce královských větrných mlýnů',
      role: 'villager',
      dialogueId: 'dlg_svet_miller',
      spriteKey: 'npc_farmer',
      age: 54,
      factionLabel: 'Západní obilnice Světlohradu',
      personality: 'Pracovitý, věčně od mouky, hrdý na soběstačnost města',
      bio: 'Spravuje oba velké větrné mlýny v západní zemědělské čtvrti uvnitř hradeb Světlohradu.',
      scheduleNote: 'Ve dne přechází mezi oběma západními mlýny, v noci odpočívá u statku.',
      x: (SVETLOHRAD_TX - 96) * TILE_SIZE,
      y: (SVETLOHRAD_TY - 22) * TILE_SIZE,
      dayPatrolPoints: [
        { x: (SVETLOHRAD_TX - 96) * TILE_SIZE, y: (SVETLOHRAD_TY - 24) * TILE_SIZE },
        { x: (SVETLOHRAD_TX - 96) * TILE_SIZE, y: (SVETLOHRAD_TY + 24) * TILE_SIZE },
      ],
      nightPos: { x: (SVETLOHRAD_TX - 76) * TILE_SIZE, y: (SVETLOHRAD_TY - 18) * TILE_SIZE },
      patrolSpeed: 34,
      dayActivity: 'Váží pytle mouky mezi severozápadním a jihozápadním větrným mlýnem.',
      nightActivity: 'Zastavil mlýnská kola a hřeje se u večerního ohně na statku.',
      dayGreeting: 'Čerstvá mouka z královských lánů živí celé vojsko Světlohradu!',
      nightGreeting: 'Na noc lopatky mlýna brzdíme — pojď si sednout k ohni, poutníku.',
      shiftRole: 'farmer',
      greeting: 'Čerstvá mouka z královských lánů živí celé vojsko Světlohradu!',
      accentColor: '#fde68a',
      settlementId: 'svetlohrad',
      kingdomId: 'svetlohrad',
    },
    {
      id: 'npc_svet_farmer',
      name: 'Statkářka Johana',
      title: 'Hospodářka královských polí',
      role: 'villager',
      dialogueId: 'dlg_svet_farmer',
      spriteKey: 'villager_woman',
      age: 37,
      factionLabel: 'Západní předměstí Světlohradu',
      personality: 'Srdečná, zemitá, stará se o úrodu i sady smaragdových dubů',
      bio: 'Obhospodařuje chráněné lány v jihozápadní čtvrti Světlohradu a dodává zeleninu i byliny do kuchyní citadely.',
      scheduleNote: 'Od rána do soumraku na západních polích, v noci u statku.',
      x: (SVETLOHRAD_TX - 108) * TILE_SIZE,
      y: (SVETLOHRAD_TY + 22) * TILE_SIZE,
      dayPatrolPoints: [
        { x: (SVETLOHRAD_TX - 112) * TILE_SIZE, y: (SVETLOHRAD_TY + 18) * TILE_SIZE },
        { x: (SVETLOHRAD_TX - 84) * TILE_SIZE, y: (SVETLOHRAD_TY + 26) * TILE_SIZE },
      ],
      nightPos: { x: (SVETLOHRAD_TX - 74) * TILE_SIZE, y: (SVETLOHRAD_TY + 24) * TILE_SIZE },
      patrolSpeed: 32,
      dayActivity: 'Okopává západní královská pole a kontroluje zavlažování.',
      nightActivity: 'Odpočívá na verandě jihozápadního statku po sklizni.',
      dayGreeting: 'Slunce nad západními lány přeje úrodě!',
      nightGreeting: 'Pole už odpočívají pod hvězdami a my s nimi.',
      shiftRole: 'farmer',
      greeting: 'Slunce nad západními lány přeje úrodě!',
      accentColor: '#4ade80',
      settlementId: 'svetlohrad',
      kingdomId: 'svetlohrad',
    },
    {
      id: 'npc_svet_baker',
      name: 'Pekařka Rozálie',
      title: 'Královské pekařství na Velkém trhu',
      role: 'merchant',
      dialogueId: 'dlg_svet_baker',
      spriteKey: 'npc_village_girl',
      age: 29,
      factionLabel: 'Cech pekařů Světlohradu',
      personality: 'Veselá, štědrá, zná drby ze všech čtvrtí města',
      bio: 'Peče medové koláče a křupavé bochníky na jihovýchodním Velkém tržišti Světlohradu.',
      scheduleNote: 'Přes den u pekařského stánku na trhu, večer u hostince.',
      x: (SVETLOHRAD_TX + 72) * TILE_SIZE,
      y: (SVETLOHRAD_TY + 18) * TILE_SIZE,
      dayPos: { x: (SVETLOHRAD_TX + 72) * TILE_SIZE, y: (SVETLOHRAD_TY + 18) * TILE_SIZE },
      nightPos: { x: (SVETLOHRAD_TX + 78) * TILE_SIZE, y: (SVETLOHRAD_TY + 32) * TILE_SIZE },
      dayActivity: 'Prodává čerstvé pečivo a zásoby u stánku na Velkém tržišti.',
      nightActivity: 'Roznáší večerní koláče hostům U Zlatého štítu.',
      dayGreeting: 'Čerstvé zlaté bochníky přímo z pece, ještě horké!',
      nightGreeting: 'Pec už vyhasla, ale poslední medové koláče ještě mám u hostince!',
      shiftRole: 'merchant',
      greeting: 'Čerstvé zlaté bochníky přímo z pece!',
      accentColor: '#fb923c',
      settlementId: 'svetlohrad',
      kingdomId: 'svetlohrad',
    },
    {
      id: 'npc_svet_jeweler',
      name: 'Klenotník Melichar',
      title: 'Mistr zlatník a brusič krystalů',
      role: 'merchant',
      dialogueId: 'dlg_svet_jeweler',
      spriteKey: 'villager_man',
      age: 61,
      factionLabel: 'Zlatnický cech Světlohradu',
      personality: 'Pečlivý estét, každé zrnko zlata zváží třikrát',
      bio: 'Vyrábí prsteny a amulety vykládané slunečními krystaly na jihovýchodním tržišti.',
      scheduleNote: 'Ve dne u klenotnického stánku na tržišti, v noci uzamyká dílnu.',
      x: (SVETLOHRAD_TX + 94) * TILE_SIZE,
      y: (SVETLOHRAD_TY + 18) * TILE_SIZE,
      dayPos: { x: (SVETLOHRAD_TX + 94) * TILE_SIZE, y: (SVETLOHRAD_TY + 18) * TILE_SIZE },
      nightPos: { x: (SVETLOHRAD_TX + 108) * TILE_SIZE, y: (SVETLOHRAD_TY + 32) * TILE_SIZE },
      dayActivity: 'Vystavuje broušené krystaly a šperky na Velkém královském tržišti.',
      nightActivity: 'Uzamkl drahokamy do trezoru a hlídá cechovní dům.',
      dayGreeting: 'Zlatnická lupa nelže — takový lesk najdeš jen ve Světlohradu!',
      nightGreeting: 'V noci drahokamy na ulici nevystavuji, ale znalci ukážu vzácné kusy.',
      shiftRole: 'merchant',
      greeting: 'Zlatnická lupa nelže, příteli!',
      accentColor: '#facc15',
      settlementId: 'svetlohrad',
      kingdomId: 'svetlohrad',
    },
    {
      id: 'npc_svet_alchemist',
      name: 'Magistr Celestýn',
      title: 'Děkan Alchymistické fakulty Světla',
      role: 'herbalist',
      dialogueId: 'dlg_svet_alchemist',
      spriteKey: 'hermit',
      age: 64,
      factionLabel: 'Alchymistická fakulta Světla',
      personality: 'Učený, mírně roztržitý, fascinovaný hvězdnou alchymií',
      bio: 'Vede severovýchodní fakultu Světlohradu, kde se míchají nejsilnější elixíry západních zemí.',
      scheduleNote: 'Ve dne před Alchymistickou fakultou, v noci pozoruje hvězdy na severní terase.',
      x: (SVETLOHRAD_TX + 114) * TILE_SIZE,
      y: (SVETLOHRAD_TY - 18) * TILE_SIZE,
      dayPos: { x: (SVETLOHRAD_TX + 114) * TILE_SIZE, y: (SVETLOHRAD_TY - 18) * TILE_SIZE },
      nightPos: { x: (SVETLOHRAD_TX + 14) * TILE_SIZE, y: (SVETLOHRAD_TY - 52) * TILE_SIZE },
      dayActivity: 'Vyučuje učedníky a míchá sluneční tonika před Alchymistickou fakultou.',
      nightActivity: 'Pozoruje souhvězdí na severní mramorové terase a zapisuje efemeridy.',
      dayGreeting: 'Pozor na křivule! Dnes destilujeme čistou sluneční esenci.',
      nightGreeting: 'Pohleď na noční oblohu! Hvězdy nad Světlohradem dnes věští velké změny.',
      shiftRole: 'clergy',
      greeting: 'Pozor na křivule! Jsem Magistr Celestýn.',
      accentColor: '#34d399',
      settlementId: 'svetlohrad',
      kingdomId: 'svetlohrad',
    },
    {
      id: 'npc_svet_priestess',
      name: 'Velekněžka Evelína',
      title: 'Katedrála Slunce',
      role: 'elder',
      dialogueId: 'dlg_svet_priestess',
      spriteKey: 'villager_woman',
      age: 49,
      factionLabel: 'Řád Katedrály Slunce',
      personality: 'Klidná, soucitná, neochvějná opora obyvatel Světlohradu',
      bio: 'Slouží ve Velké katedrále Slunce na západní straně vnitřní citadely a žehná paladinům sestupujícím do podzemí.',
      scheduleNote: 'Ve dne před Katedrálou Slunce, za noci obchází chrámové ohně.',
      x: (SVETLOHRAD_TX - 28) * TILE_SIZE,
      y: (SVETLOHRAD_TY - 6) * TILE_SIZE,
      dayPos: { x: (SVETLOHRAD_TX - 28) * TILE_SIZE, y: (SVETLOHRAD_TY - 6) * TILE_SIZE },
      nightPatrolPoints: [
        { x: (SVETLOHRAD_TX - 34) * TILE_SIZE, y: (SVETLOHRAD_TY - 6) * TILE_SIZE },
        { x: (SVETLOHRAD_TX - 20) * TILE_SIZE, y: (SVETLOHRAD_TY - 6) * TILE_SIZE },
      ],
      patrolSpeed: 28,
      dayActivity: 'Žehná poutníkům a rytířům na schodech Katedrály Slunce.',
      nightActivity: 'Udržuje posvátné noční ohně před Katedrálou Slunce.',
      dayGreeting: 'Nechť tě hřeje paprsek Katedrály Slunce, poutníče.',
      nightGreeting: 'Dokud hoří chrámové plameny, žádná noc není beznadějná.',
      shiftRole: 'clergy',
      greeting: 'Nechť tě hřeje paprsek Katedrály Slunce.',
      accentColor: '#fde047',
      settlementId: 'svetlohrad',
      kingdomId: 'svetlohrad',
    },
    {
      id: 'npc_svet_archivist',
      name: 'Archivář Benedikt',
      title: 'Správce Královského archivu Světlohradu',
      role: 'chronicler',
      dialogueId: 'dlg_svet_archivist',
      spriteKey: 'npc_elder_wizard',
      age: 67,
      factionLabel: 'Královský archiv Světlohradu',
      personality: 'Sečtělý kronikář s pamětí na sto let smluv a válek',
      bio: 'Opatruje Královský archiv v jihozápadním křídle vnitřní citadely Světlohradu.',
      scheduleNote: 'Přes den před Královským archivem, večer rozmlouvá u katedrály.',
      x: (SVETLOHRAD_TX - 28) * TILE_SIZE,
      y: (SVETLOHRAD_TY + 25) * TILE_SIZE,
      dayPos: { x: (SVETLOHRAD_TX - 28) * TILE_SIZE, y: (SVETLOHRAD_TY + 25) * TILE_SIZE },
      nightPos: { x: (SVETLOHRAD_TX - 22) * TILE_SIZE, y: (SVETLOHRAD_TY + 6) * TILE_SIZE },
      dayActivity: 'Katalogizuje královské kroniky před vstupem do Královského archivu.',
      nightActivity: 'Večerní rozprava s kněžími na mramorovém nádvoří citadely.',
      dayGreeting: 'Každý čin hrdinů i králů má své místo v našich svitcích.',
      nightGreeting: 'Večer se v kronikách čte nejlépe — ticho citadely přeje paměti.',
      shiftRole: 'clergy',
      greeting: 'Ticho v síni svitků! Jsem Královský archivář Benedikt.',
      accentColor: '#60a5fa',
      settlementId: 'svetlohrad',
      kingdomId: 'svetlohrad',
    },
    {
      id: 'npc_svet_armorer',
      name: 'Platnéř Ctibor',
      title: 'Slévárna paladinské zbroje',
      role: 'blacksmith',
      dialogueId: 'dlg_svet_armorer',
      spriteKey: 'npc_blacksmith',
      age: 45,
      factionLabel: 'Zlatá výheň Světlohradu',
      personality: 'Silák s jemným citem pro tepání slunečních erbů',
      bio: 'V severovýchodní slévárně kove těžké kyrysy a štíty pro posádku všech dvanácti věží.',
      scheduleNote: 'Ve dne u severovýchodní slévárny, v noci u stolu U Zlatého štítu.',
      x: (SVETLOHRAD_TX + 98) * TILE_SIZE,
      y: (SVETLOHRAD_TY - 38) * TILE_SIZE,
      dayPos: { x: (SVETLOHRAD_TX + 98) * TILE_SIZE, y: (SVETLOHRAD_TY - 38) * TILE_SIZE },
      nightPos: { x: (SVETLOHRAD_TX + 86) * TILE_SIZE, y: (SVETLOHRAD_TY + 32) * TILE_SIZE },
      dayActivity: 'Tepá paladinské pláty a přilbice u severovýchodní slévárny.',
      nightActivity: 'Večeří s kováři a zbrojíři na terase Zlatého štítu.',
      dayGreeting: 'Každý plát na hrudi paladina prošel mou kovadlinou!',
      nightGreeting: 'Kladivo dnes odpočívá, ale pec roztopím kdykoliv budeš potřebovat kovat.',
      shiftRole: 'artisan',
      greeting: 'Každý plát na hrudi paladina prošel mou kovadlinou!',
      accentColor: '#f59e0b',
      settlementId: 'svetlohrad',
      kingdomId: 'svetlohrad',
    },
    {
      id: 'npc_svet_herald',
      name: 'Královský herold Julián',
      title: 'Hlasatel Koruny Světla',
      role: 'villager',
      dialogueId: 'dlg_svet_herald',
      spriteKey: 'paladin',
      age: 34,
      factionLabel: 'Dvůr Světlohradu',
      personality: 'Zvučný hlas, dokonalý přehled o všech osmi čtvrtích metropole',
      bio: 'Vyhlašuje královské výnosy mezi Vnitřní citadelou a Velkým tržištěm.',
      scheduleNote: 'Ve dne obchází hlavní třídu citadely, večer odpočívá u kasáren.',
      x: (SVETLOHRAD_TX + 2) * TILE_SIZE,
      y: (SVETLOHRAD_TY + 16) * TILE_SIZE,
      dayPatrolPoints: [
        { x: (SVETLOHRAD_TX + 2) * TILE_SIZE, y: (SVETLOHRAD_TY + 14) * TILE_SIZE },
        { x: (SVETLOHRAD_TX + 42) * TILE_SIZE, y: (SVETLOHRAD_TY + 2) * TILE_SIZE },
      ],
      nightPos: { x: (SVETLOHRAD_TX + 24) * TILE_SIZE, y: (SVETLOHRAD_TY - 8) * TILE_SIZE },
      patrolSpeed: 38,
      dayActivity: 'Provolává výnosy Velekrále na hlavní mramorové třídě.',
      nightActivity: 'Sepisuje hlášení dne u Královských kasáren Zlaté gardy.',
      dayGreeting: 'Slyšte provolání Koruny Světla! Vítej v metropoli Světlohradu!',
      nightGreeting: 'Provolání pro dnešek skončila — město spí pod ochranou Zlaté gardy.',
      shiftRole: 'citizen',
      greeting: 'Slyšte provolání Koruny Světla!',
      accentColor: '#38bdf8',
      settlementId: 'svetlohrad',
      kingdomId: 'svetlohrad',
    },
    {
      id: 'npc_svet_bard',
      name: 'Mistr loutny Florián',
      title: 'Královský trubadúr',
      role: 'villager',
      dialogueId: 'dlg_svet_bard',
      spriteKey: 'villager_man',
      age: 32,
      factionLabel: 'Světlohrad',
      personality: 'Šarmantní básník, přes den hraje u fontány, v noci baví celý hostinec',
      bio: 'Zpívá balady o hrdinech západních plání a bedlivě sleduje pověst každého nově vzniklého království.',
      scheduleNote: 'Přes den hraje na Velkém tržišti, v noci vystupuje U Zlatého štítu.',
      x: (SVETLOHRAD_TX + 82) * TILE_SIZE,
      y: (SVETLOHRAD_TY + 18) * TILE_SIZE,
      dayPos: { x: (SVETLOHRAD_TX + 82) * TILE_SIZE, y: (SVETLOHRAD_TY + 18) * TILE_SIZE },
      nightPos: { x: (SVETLOHRAD_TX + 82) * TILE_SIZE, y: (SVETLOHRAD_TY + 35) * TILE_SIZE },
      dayActivity: 'Hraje na loutnu na slunném Velkém tržišti Světlohradu.',
      nightActivity: 'Zpívá večerní balady hostům na terase U Zlatého štítu.',
      dayGreeting: 'Zastav se na chvíli u tržiště a poslechni si píseň o Koruně Světla!',
      nightGreeting: 'Večer U Zlatého štítu teprve začíná — jakou baladu si přeješ slyšet?',
      shiftRole: 'citizen',
      greeting: 'Struny loutny hrají ve dne na náměstí a v noci u Zlatého štítu!',
      accentColor: '#f472b6',
      settlementId: 'svetlohrad',
      kingdomId: 'svetlohrad',
    },
    // Living merchants, blacksmiths & commanders in all 6 Frontier Kingdom Capitals
    ...FRONTIER_CAPITAL_IDS.flatMap((rId): WorldNPC[] => {
      const pm = POLITY_META[rId];
      const cx = pm.capitalTx;
      const cy = pm.capitalTy;
      const isEvil = pm.category === 'evil';
      return [
        {
          id: `npc_pol_${rId}_merchant`,
          name:
            rId === 'vardonia'
              ? 'Kupec Dalibor z Vardonie'
              : rId === 'iron_clans'
                ? 'Rudný kupec Torvald'
                : rId === 'free_tribes'
                  ? 'Bylinkářka Jasmína'
                  : rId === 'underdeep_realm'
                    ? 'Hlubinný krystalář Dain'
                    : rId === 'eldervar'
                      ? 'Zásobovač Varkas'
                      : rId === 'demon_wolves'
                        ? 'Krvavý směnář Gorr'
                        : rId === 'bone_dominion'
                          ? 'Kostěný handlíř Skul'
                          : 'Stínový překupník Morven',
          title: `Obchodník (${pm.capitalName})`,
          role: 'merchant',
          dialogueId: `dlg_pol_${rId}_merchant`,
          spriteKey: isEvil ? 'hermit' : 'npc_merchant_hooded',
          factionLabel: pm.name,
          x: (cx + 6) * TILE_SIZE,
          y: (cy + 6) * TILE_SIZE,
          dayPos: { x: (cx + 6) * TILE_SIZE, y: (cy + 6) * TILE_SIZE },
          nightPos: { x: (cx + 4) * TILE_SIZE, y: (cy + 3) * TILE_SIZE },
          greeting: isEvil
            ? `Pokud nejsi nepřítel ${pm.shortName}, zlato u mě platí. Jinak tasím čepel!`
            : `Vítej na tržišti pevnosti ${pm.capitalName}!`,
          accentColor: pm.accentColor,
          kingdomId: rId,
        },
        {
          id: `npc_pol_${rId}_smith`,
          name:
            rId === 'vardonia'
              ? 'Zbrojíř Radovan'
              : rId === 'iron_clans'
                ? 'Kovářský mistr Brom'
                : rId === 'free_tribes'
                  ? 'Řezbář a zbrojíř Vít'
                  : rId === 'underdeep_realm'
                    ? 'Runový kovář Hlubin Durin'
                    : rId === 'eldervar'
                      ? 'Kovář Černé výhně Draven'
                      : rId === 'demon_wolves'
                        ? 'Kostěný zbrojíř Urk'
                        : rId === 'bone_dominion'
                          ? 'Kovář kostic Krag'
                          : 'Kovář duší Malrik',
          title: `Vojenská kovárna (${pm.capitalName})`,
          role: 'blacksmith',
          dialogueId: `dlg_pol_${rId}_smith`,
          spriteKey: 'npc_blacksmith',
          factionLabel: pm.name,
          x: (cx + 9) * TILE_SIZE,
          y: (cy + 1) * TILE_SIZE,
          dayPos: { x: (cx + 9) * TILE_SIZE, y: (cy + 1) * TILE_SIZE },
          nightPos: { x: (cx + 7) * TILE_SIZE, y: (cy + 2) * TILE_SIZE },
          greeting: `Má výheň kove zbraně pro posádku ${pm.shortName}!`,
          accentColor: pm.accentColor,
          kingdomId: rId,
        },
        {
          id: `npc_pol_${rId}_captain`,
          name: pm.commanderName,
          title: `Velitel posádky (${pm.shortName})`,
          role: 'knight_captain',
          dialogueId: `dlg_pol_${rId}_captain`,
          spriteKey: isEvil ? 'iron_knight' : 'paladin',
          factionLabel: pm.name,
          x: (cx - 4) * TILE_SIZE,
          y: (cy - 2) * TILE_SIZE,
          dayPatrolPoints: [
            { x: (cx - 5) * TILE_SIZE, y: (cy - 2) * TILE_SIZE },
            { x: (cx + 4) * TILE_SIZE, y: (cy - 2) * TILE_SIZE },
          ],
          nightPos: { x: (cx - 6) * TILE_SIZE, y: (cy - 1) * TILE_SIZE },
          patrolSpeed: 36,
          greeting: `Střežím ${pm.capitalName} jménem vládce (${pm.rulerName}).`,
          accentColor: pm.accentColor,
          kingdomId: rId,
        },
      ];
    }),
  ];

  // Register all enterable Dungeon, Interior, Abandoned Building & Cave Portals
  const portals: DungeonPortal[] = DUNGEONS.map((d) => ({
    id: `portal_${d.id}`,
    kind: 'enter',
    dungeon: d,
    x: d.tx * TILE_SIZE + 16,
    y: d.ty * TILE_SIZE + 16,
    label: `Vstoupit: ${d.name}`,
    color: d.themeColor,
  }));

  // Multi-world progression portals (walk east from town or use World Map to enter Realm 2 & 3!)
  const realmPortals: RealmPortal[] = [];
  if (worldIndex < 2) {
    const nextIdx = worldIndex + 1;
    realmPortals.push({
      id: `realm_next_${nextIdx}`,
      x: WORLD_GATE_POS.tx * TILE_SIZE + 16,
      y: WORLD_GATE_POS.ty * TILE_SIZE + 16,
      targetWorldIndex: nextIdx,
      label: nextIdx === 1 ? 'Brána: Popelavé pohoří (Svět 2)' : 'Brána: Říše Krvavého měsíce (Svět 3)',
      color: nextIdx === 1 ? '#fb923c' : '#f43f5e',
    });
  }
  if (worldIndex > 0) {
    const prevIdx = worldIndex - 1;
    realmPortals.push({
      id: `realm_prev_${prevIdx}`,
      x: (SANCTUARY_TX + 28) * TILE_SIZE + 16,
      y: (SANCTUARY_TY + 4) * TILE_SIZE + 16,
      targetWorldIndex: prevIdx,
      label: prevIdx === 0 ? 'Zpět: Království Přítmí (Svět 1)' : 'Zpět: Popelavé pohoří (Svět 2)',
      color: '#fde68a',
    });
  }

  // === GREAT GOOD KINGDOM "SVĚTLOHRAD" (300x200) ARCHITECTURAL LANDMARKS ===
  const addSvetBuilding = (
    id: string,
    name: string,
    spriteKey: WorldBuilding['spriteKey'],
    tx: number,
    ty: number,
    w: number,
    h: number,
    opts?: { walkable?: boolean; enterableDungeonId?: string }
  ) => {
    const wx = tx * TILE_SIZE;
    const wy = ty * TILE_SIZE;
    buildings.push({
      id,
      name,
      spriteKey,
      x: wx,
      y: wy,
      w,
      h,
      collisionBox: opts?.walkable
        ? { x: 0, y: 0, w: 0, h: 0 }
        : { x: wx - Math.round(w * 0.34), y: wy - Math.round(h * 0.14), w: Math.round(w * 0.68), h: Math.round(h * 0.3) },
      enterableDungeonId: opts?.enterableDungeonId,
    });
    staticTorches.push({ x: wx, y: wy + 20, color: '#fde047', radius: 190 });
  };

  // Central Royal Citadel Keep (leads into the 3-floor Underground Citadel & Lv. 120 King Aurelius IV.!)
  addSvetBuilding(
    'bld_sv_keep',
    'Velký hrad Světlohradu · Podzemí Velekrále (3 patra) [F]',
    'castle_keep',
    SVETLOHRAD_TX,
    SVETLOHRAD_TY - 15,
    332,
    252,
    { enterableDungeonId: 'dng_svetlohrad_citadel' }
  );
  // 4 Outer Massive Gatehouses (N, S, E, W) — walkable archways!
  addSvetBuilding('bld_sv_gate_e', 'Východní královská brána Světlohradu', 'gatehouse', SVETLOHRAD_MAX_X - 1, SVETLOHRAD_TY, 212, 170, { walkable: true });
  addSvetBuilding('bld_sv_gate_w', 'Západní královská brána Světlohradu', 'gatehouse', SVETLOHRAD_MIN_X + 1, SVETLOHRAD_TY, 212, 170, { walkable: true });
  addSvetBuilding('bld_sv_gate_n', 'Severní královská brána Světlohradu', 'gatehouse', SVETLOHRAD_TX, SVETLOHRAD_MIN_Y + 2, 212, 170, { walkable: true });
  addSvetBuilding('bld_sv_gate_s', 'Jižní královská brána Světlohradu', 'gatehouse', SVETLOHRAD_TX, SVETLOHRAD_MAX_Y - 2, 212, 170, { walkable: true });
  // Inner Citadel Gatehouses (All 4 directions!)
  addSvetBuilding('bld_sv_igate_s', 'Jižní brána vnitřní citadely', 'gatehouse', SVETLOHRAD_TX, SVETLOHRAD_TY + 38, 196, 158, { walkable: true });
  addSvetBuilding('bld_sv_igate_n', 'Severní brána vnitřní citadely', 'gatehouse', SVETLOHRAD_TX, SVETLOHRAD_TY - 38, 196, 158, { walkable: true });
  addSvetBuilding('bld_sv_igate_e', 'Východní brána citadely', 'gatehouse', SVETLOHRAD_TX + 54, SVETLOHRAD_TY, 196, 158, { walkable: true });
  addSvetBuilding('bld_sv_igate_w', 'Západní brána citadely', 'gatehouse', SVETLOHRAD_TX - 54, SVETLOHRAD_TY, 196, 158, { walkable: true });

  // Inner Citadel Landmarks: Cathedral, Barracks, Royal Archive (Enterable!) & Treasury Hall
  addSvetBuilding('bld_sv_cathedral', 'Velká katedrála Slunce', 'gothic_chapel', SVETLOHRAD_TX - 28, SVETLOHRAD_TY - 16, 236, 196);
  addSvetBuilding('bld_sv_barracks_e', 'Královská kasárna Zlaté gardy', 'grand_guildhall', SVETLOHRAD_TX + 28, SVETLOHRAD_TY - 16, 232, 178);
  addSvetBuilding('bld_sv_archive_sw', 'Královský archiv Světlohradu [F]', 'townhall', SVETLOHRAD_TX - 28, SVETLOHRAD_TY + 18, 210, 166, {
    enterableDungeonId: 'int_svet_library',
  });
  addSvetBuilding('bld_sv_treasury_se', 'Královská pokladnice a mincovna', 'hall', SVETLOHRAD_TX + 28, SVETLOHRAD_TY + 18, 206, 162);

  // NE Smithy, Foundry & Alchemy Quarter
  addSvetBuilding('bld_sv_forge_e', 'Královská zbrojnice a Zlatá výheň', 'grand_forge', SVETLOHRAD_TX + 84, SVETLOHRAD_TY - 28, 206, 162);
  addSvetBuilding('bld_sv_foundry_ne', 'Slévárna paladinské oceli', 'forge', SVETLOHRAD_TX + 98, SVETLOHRAD_TY - 46, 186, 152);
  addSvetBuilding('bld_sv_apothecary', 'Alchymistická fakulta Světla', 'grand_apothecary', SVETLOHRAD_TX + 114, SVETLOHRAD_TY - 28, 196, 154);

  // SE Grand Royal Market, Enterable Tavern & Burgher Quarter
  addSvetBuilding('bld_sv_tavern_se', 'Královský hostinec U Zlatého štítu [F]', 'grand_tavern', SVETLOHRAD_TX + 84, SVETLOHRAD_TY + 26, 216, 166, {
    enterableDungeonId: 'int_svet_tavern',
  });
  addSvetBuilding('bld_sv_guild_se', 'Cech královských paladinů a kupců', 'grand_guildhall', SVETLOHRAD_TX + 114, SVETLOHRAD_TY + 26, 224, 170);
  addSvetBuilding('bld_sv_stall_1', 'Královské pekařství', 'stall', SVETLOHRAD_TX + 72, SVETLOHRAD_TY + 14, 118, 102);
  addSvetBuilding('bld_sv_stall_2', 'Zlatnictví a drahokamy', 'stall', SVETLOHRAD_TX + 94, SVETLOHRAD_TY + 14, 118, 102);
  addSvetBuilding('bld_sv_house_se1', 'Měšťanský dům Zlaté čtvrti', 'tavern', SVETLOHRAD_TX + 72, SVETLOHRAD_TY + 48, 168, 140);
  addSvetBuilding('bld_sv_house_se2', 'Dům cechmistra', 'hall', SVETLOHRAD_TX + 104, SVETLOHRAD_TY + 48, 176, 144);

  // NW & SW Agricultural Suburb: 2 Windmills, Granary & 2 Farmsteads
  addSvetBuilding('bld_sv_windmill_nw', 'Severozápadní královský mlýn', 'windmill', SVETLOHRAD_TX - 96, SVETLOHRAD_TY - 34, 170, 198);
  addSvetBuilding('bld_sv_windmill_sw', 'Jihozápadní královský mlýn', 'windmill', SVETLOHRAD_TX - 96, SVETLOHRAD_TY + 34, 170, 198);
  addSvetBuilding('bld_sv_farm_nw', 'Severozápadní královský statek', 'tavern', SVETLOHRAD_TX - 74, SVETLOHRAD_TY - 24, 168, 138);
  addSvetBuilding('bld_sv_farm_sw', 'Jihozápadní královský statek', 'tavern', SVETLOHRAD_TX - 74, SVETLOHRAD_TY + 20, 168, 138);
  addSvetBuilding('bld_sv_shrine_n', 'Severní svatyně Úsvitu', 'shrine', SVETLOHRAD_TX, SVETLOHRAD_TY - 56, 146, 138);

  // Lumeria Royal Undercroft Portal Pavilion behind Vesperhrad Castle Keep
  buildings.push({
    id: 'bld_lumeria_undercroft_arch',
    name: 'Sestup do Královského podzemí Lumerie (3 patra) [F]',
    spriteKey: 'cave_portal',
    x: (VESPER_TX + 6) * TILE_SIZE,
    y: (VESPER_TY - 13) * TILE_SIZE,
    w: 142,
    h: 128,
    collisionBox: { x: 0, y: 0, w: 0, h: 0 },
    enterableDungeonId: 'dng_lumeria_citadel',
  });

  // === CHAPTER 38, 43 & 49: PHYSICAL CAPITALS & STRONGHOLDS FOR FRONTIER POLITIES ===
  const frontierRealms: KingdomRealmId[] = FRONTIER_CAPITAL_IDS;
  for (const rId of frontierRealms) {
    const pm = POLITY_META[rId];
    const cx = pm.capitalTx;
    const cy = pm.capitalTy;
    const isEvil = pm.category === 'evil';
    const addPolBld = (
      suffix: 'keep' | 'gate' | 'walls' | 'barracks' | 'forge' | 'warehouse',
      name: string,
      spriteKey: WorldBuilding['spriteKey'],
      dx: number,
      dy: number,
      w: number,
      h: number,
      walkable = false
    ) => {
      const wx = (cx + dx) * TILE_SIZE;
      const wy = (cy + dy) * TILE_SIZE;
      buildings.push({
        id: `bld_pol_${rId}_${suffix}`,
        name,
        spriteKey,
        x: wx,
        y: wy,
        w,
        h,
        foreignRealmId: rId,
        foreignBuildingKind: suffix === 'keep' ? 'palace' : suffix,
        collisionBox: walkable
          ? { x: 0, y: 0, w: 0, h: 0 }
          : {
              x: wx - Math.round(w * 0.34),
              y: wy - Math.round(h * 0.14),
              w: Math.round(w * 0.68),
              h: Math.round(h * 0.28),
            },
      });
      staticTorches.push({
        x: wx,
        y: wy + 18,
        color: isEvil ? '#c084fc' : '#fbbf24',
        radius: 190,
      });
    };

    addPolBld('keep', `Hlavní tvrz (${pm.capitalName})`, 'castle_keep', 0, -9, 268, 206);
    addPolBld('gate', `Hlavní brána (${pm.capitalName})`, 'gatehouse', 0, 15, 198, 160, true);
    addPolBld('walls', `Obranná věž a hradby (${pm.capitalName})`, 'tower', -11, 9, 98, 136);
    addPolBld('barracks', `Kasárna posádky (${pm.capitalName})`, 'grand_guildhall', -10, -2, 204, 158);
    addPolBld('forge', `Vojenská kovárna (${pm.capitalName})`, 'grand_forge', 10, -2, 188, 148);
    addPolBld('warehouse', `Zásobovací sklad (${pm.capitalName})`, 'hall', 10, 6, 164, 130);

    // Extra tower on SE corner + market stall + courtyard centerpiece so every capital is richly built
    buildings.push({
      id: `bld_pol_${rId}_tower_e`,
      name: `Východní strážní věž (${pm.capitalName})`,
      spriteKey: 'tower',
      x: (cx + 11) * TILE_SIZE,
      y: (cy + 9) * TILE_SIZE,
      w: 98,
      h: 136,
      foreignRealmId: rId,
      isShootingWatchtower: true,
      towerOwnerId: rId,
      collisionBox: {
        x: (cx + 11) * TILE_SIZE - 33,
        y: (cy + 9) * TILE_SIZE - 19,
        w: 66,
        h: 38,
      },
    });
    buildings.push({
      id: `bld_pol_${rId}_stall`,
      name: `Tržiště (${pm.capitalName})`,
      spriteKey: 'stall',
      x: (cx + 5) * TILE_SIZE,
      y: (cy + 5) * TILE_SIZE,
      w: 116,
      h: 100,
      foreignRealmId: rId,
      collisionBox: {
        x: (cx + 5) * TILE_SIZE - 38,
        y: (cy + 5) * TILE_SIZE - 14,
        w: 76,
        h: 28,
      },
    });
    staticProps.push(
      makeProp(
        `pol_prop_${rId}_center`,
        isEvil ? 'brazier_tall' : 'cobble_well',
        cx * TILE_SIZE,
        (cy + 3) * TILE_SIZE,
        { scale: 1.05 }
      ),
      makeProp(
        `pol_prop_${rId}_sign`,
        'lantern_signpost',
        (cx + 3) * TILE_SIZE,
        (cy + 13) * TILE_SIZE
      )
    );
  }

  // Mark west capital towers as shooting watchtowers too
  for (const b of buildings) {
    if (
      b.id.endsWith('_walls') ||
      b.id === 'bld_vesper_tw_sw' ||
      b.id === 'bld_vesper_tw_se' ||
      b.id === 'bld_tower_e'
    ) {
      b.isShootingWatchtower = true;
      b.towerOwnerId = b.foreignRealmId ?? 'lumeria';
    }
  }

  // 12 Corner, Gate & Inner Bastion Watchtowers along the 300x200 ramparts
  const towerSpots: [number, number][] = [
    [SVETLOHRAD_MIN_X + 8, SVETLOHRAD_MIN_Y + 8],
    [SVETLOHRAD_MAX_X - 8, SVETLOHRAD_MIN_Y + 8],
    [SVETLOHRAD_MIN_X + 8, SVETLOHRAD_MAX_Y - 8],
    [SVETLOHRAD_MAX_X - 8, SVETLOHRAD_MAX_Y - 8],
    [SVETLOHRAD_MAX_X - 8, SVETLOHRAD_TY - 14],
    [SVETLOHRAD_MAX_X - 8, SVETLOHRAD_TY + 14],
    [SVETLOHRAD_MIN_X + 8, SVETLOHRAD_TY - 14],
    [SVETLOHRAD_MIN_X + 8, SVETLOHRAD_TY + 14],
    [SVETLOHRAD_TX - 52, SVETLOHRAD_TY - 36],
    [SVETLOHRAD_TX + 52, SVETLOHRAD_TY - 36],
    [SVETLOHRAD_TX - 52, SVETLOHRAD_TY + 36],
    [SVETLOHRAD_TX + 52, SVETLOHRAD_TY + 36],
  ];
  towerSpots.forEach(([ttx, tty], idx) => {
    addSvetBuilding(`bld_sv_tower_${idx}`, 'Strážní věž Světlohradu', 'tower', ttx, tty, 96, 134);
    const tb = buildings[buildings.length - 1];
    if (tb) {
      tb.isShootingWatchtower = true;
      tb.towerOwnerId = 'svetlohrad';
      tb.foreignRealmId = 'svetlohrad';
    }
  });

  // Handcrafted Světlohrad District Props (Fountains, Market Tents, Wagons, Wells, Haystacks & Signposts)
  staticProps.push(
    makeProp('svp_fountain_main', 'plaza_fountain', SVETLOHRAD_TX * TILE_SIZE, (SVETLOHRAD_TY + 10) * TILE_SIZE, { scale: 1.2 }),
    makeProp('svp_fountain_mkt', 'plaza_fountain', (SVETLOHRAD_TX + 83) * TILE_SIZE, (SVETLOHRAD_TY + 19) * TILE_SIZE, { scale: 1.05 }),
    makeProp('svp_mkt_t1', 'market_tent', (SVETLOHRAD_TX + 66) * TILE_SIZE, (SVETLOHRAD_TY + 15) * TILE_SIZE, { scale: 1.05 }),
    makeProp('svp_mkt_t2', 'market_tent', (SVETLOHRAD_TX + 102) * TILE_SIZE, (SVETLOHRAD_TY + 15) * TILE_SIZE, { scale: 1.05, flipX: true }),
    makeProp('svp_cart_1', 'merchant_cart', (SVETLOHRAD_TX + 64) * TILE_SIZE, (SVETLOHRAD_TY + 23) * TILE_SIZE, { scale: 1.04 }),
    makeProp('svp_crates_1', 'market_crates', (SVETLOHRAD_TX + 90) * TILE_SIZE, (SVETLOHRAD_TY - 20) * TILE_SIZE, { scale: 1.02 }),
    makeProp('svp_well_e', 'cobble_well', (SVETLOHRAD_TX + 74) * TILE_SIZE, (SVETLOHRAD_TY + 32) * TILE_SIZE, { scale: 0.98 }),
    makeProp('svp_well_w', 'cobble_well', (SVETLOHRAD_TX - 84) * TILE_SIZE, (SVETLOHRAD_TY - 18) * TILE_SIZE, { scale: 0.96 }),
    makeProp('svp_hay_1', 'haystack', (SVETLOHRAD_TX - 104) * TILE_SIZE, (SVETLOHRAD_TY - 28) * TILE_SIZE, { scale: 1.06 }),
    makeProp('svp_hay_2', 'haystack', (SVETLOHRAD_TX - 104) * TILE_SIZE, (SVETLOHRAD_TY + 28) * TILE_SIZE, { scale: 1.06 }),
    makeProp('svp_scare_1', 'scarecrow', (SVETLOHRAD_TX - 114) * TILE_SIZE, (SVETLOHRAD_TY - 18) * TILE_SIZE),
    makeProp('svp_scare_2', 'scarecrow', (SVETLOHRAD_TX - 114) * TILE_SIZE, (SVETLOHRAD_TY + 18) * TILE_SIZE),
    makeProp('svp_sign_cit', 'lantern_signpost', (SVETLOHRAD_TX + 5) * TILE_SIZE, (SVETLOHRAD_TY + 18) * TILE_SIZE)
  );

  // Handcrafted Overworld Encounters: 4 Enemy War Wagon Camps & 4 Abandoned Haunted Villages with readable ground letters!
  const encData = buildOverworldEncounters(new Set(openedChestIds), worldIndex, {
    tileSize: TILE_SIZE,
    makeProp,
    makeEnemy: makeEnemyEntity,
  });
  buildings.push(...encData.buildings);
  staticProps.push(...encData.props);
  staticTorches.push(...encData.torches);

  // Elite Honor Guard stationed at Světlohrad, Vesperhrad & all 6 Frontier Kingdom Capitals!
  const frontierStaticGuards: EnemyEntity[] = FRONTIER_CAPITAL_IDS.flatMap((rId) => {
    const pm = POLITY_META[rId];
    const cx = pm.capitalTx;
    const cy = pm.capitalTy;
    const align = pm.category === 'evil' ? 'evil' : pm.category === 'good' ? 'good' : 'neutral';
    const [infKind, rngKind, eliteKind] = pm.troopKinds;
    const spots: [string, EnemyKind, number, number, string][] = [
      ['g1', infKind, cx - 3, cy + 13, `Stráž brány (${pm.shortName})`],
      ['g2', infKind, cx + 3, cy + 13, `Stráž brány (${pm.shortName})`],
      ['r1', rngKind, cx - 7, cy + 6, `Střelec posádky (${pm.shortName})`],
      ['e1', eliteKind, cx, cy - 4, `Čestná stráž (${pm.shortName})`],
    ];
    return spots.map(([suf, kind, gx, gy, label]) => {
      const e = makeEnemyEntity(
        `pol_static_${rId}_${suf}`,
        kind,
        gx * TILE_SIZE + 16,
        gy * TILE_SIZE + 16,
        { alignment: align, kingdomId: rId, customName: label }
      );
      e.isStaticCapitalGuard = true;
      return e;
    });
  });

  const settlementAndRoadFactionPatrols: EnemyEntity[] = [
    // Javorov (1000, 1000) — Lumerian village gate guards & royal road patrols immediately visible when leaving town!
    makeEnemyEntity('jav_lum_ng1', 'royal_guard', 998 * TILE_SIZE + 16, 986 * TILE_SIZE + 16, {
      alignment: 'good',
      kingdomId: 'lumeria',
      customName: 'Hlídka Lumerie (Javorov)',
    }),
    makeEnemyEntity('jav_lum_ng2', 'royal_guard', 1002 * TILE_SIZE + 16, 986 * TILE_SIZE + 16, {
      alignment: 'good',
      kingdomId: 'lumeria',
      customName: 'Hlídka Lumerie (Javorov)',
    }),
    makeEnemyEntity('jav_lum_nxb', 'royal_crossbowman', 1000 * TILE_SIZE + 16, 978 * TILE_SIZE + 16, {
      alignment: 'good',
      kingdomId: 'lumeria',
      customName: 'Střelec Lumerie',
    }),
    makeEnemyEntity('jav_lum_eg1', 'royal_guard', 1015 * TILE_SIZE + 16, 1001 * TILE_SIZE + 16, {
      alignment: 'good',
      kingdomId: 'lumeria',
      customName: 'Východní hlídka Lumerie',
    }),
    makeEnemyEntity('jav_lum_exb', 'royal_crossbowman', 1018 * TILE_SIZE + 16, 999 * TILE_SIZE + 16, {
      alignment: 'good',
      kingdomId: 'lumeria',
      customName: 'Kušík Lumerie',
    }),
    makeEnemyEntity('jav_lum_wg1', 'royal_guard', 985 * TILE_SIZE + 16, 1003 * TILE_SIZE + 16, {
      alignment: 'good',
      kingdomId: 'lumeria',
      customName: 'Západní hlídka Lumerie',
    }),
    makeEnemyEntity('jav_lum_sg1', 'royal_guard', 1000 * TILE_SIZE + 16, 1015 * TILE_SIZE + 16, {
      alignment: 'good',
      kingdomId: 'lumeria',
      customName: 'Jižní hlídka Lumerie',
    }),

    // Active multi-faction frontier skirmish spots near Javorov roads (Lumeria vs Demon Wolves & Shadow Pact!)
    makeEnemyEntity('road_clash_ne_lum1', 'royal_guard', 1027 * TILE_SIZE + 16, 977 * TILE_SIZE + 16, {
      alignment: 'good',
      kingdomId: 'lumeria',
      customName: 'Hraniční oddíl Lumerie',
    }),
    makeEnemyEntity('road_clash_ne_lum2', 'royal_crossbowman', 1025 * TILE_SIZE + 16, 979 * TILE_SIZE + 16, {
      alignment: 'good',
      kingdomId: 'lumeria',
      customName: 'Střelec oddílu Lumerie',
    }),
    makeEnemyEntity('road_clash_ne_wolf1', 'hellhound', 1031 * TILE_SIZE + 16, 976 * TILE_SIZE + 16, {
      alignment: 'evil',
      kingdomId: 'demon_wolves',
      customName: 'Nájezdník Vlčí smečky',
    }),
    makeEnemyEntity('road_clash_ne_wolf2', 'wolf', 1032 * TILE_SIZE + 16, 978 * TILE_SIZE + 16, {
      alignment: 'evil',
      kingdomId: 'demon_wolves',
      customName: 'Bestie Vlčí smečky',
    }),

    // Borový Dvůr (915, 935) — Lumerian forest wardens & nearby Free Tribes scouts
    makeEnemyEntity('bd_lum_g1', 'royal_guard', 918 * TILE_SIZE + 16, 938 * TILE_SIZE + 16, {
      alignment: 'good',
      kingdomId: 'lumeria',
      customName: 'Lesní stráž Lumerie',
    }),
    makeEnemyEntity('bd_lum_xb1', 'royal_crossbowman', 913 * TILE_SIZE + 16, 940 * TILE_SIZE + 16, {
      alignment: 'good',
      kingdomId: 'lumeria',
      customName: 'Hraničář Lumerie',
    }),
    makeEnemyEntity('bd_ft_s1', 'bandit', 901 * TILE_SIZE + 16, 930 * TILE_SIZE + 16, {
      alignment: 'neutral',
      kingdomId: 'free_tribes',
      customName: 'Zvěd Svobodných kmenů',
    }),
    makeEnemyEntity('bd_ft_s2', 'bandit', 903 * TILE_SIZE + 16, 932 * TILE_SIZE + 16, {
      alignment: 'neutral',
      kingdomId: 'free_tribes',
      customName: 'Lovec Svobodných kmenů',
    }),

    // Stříbrobrod (1135, 1055) — Lumerian bridge garrison & visiting Vardonian trade guard
    makeEnemyEntity('sb_lum_g1', 'royal_guard', 1131 * TILE_SIZE + 16, 1053 * TILE_SIZE + 16, {
      alignment: 'good',
      kingdomId: 'lumeria',
      customName: 'Mostní stráž Lumerie',
    }),
    makeEnemyEntity('sb_lum_g2', 'royal_crossbowman', 1138 * TILE_SIZE + 16, 1052 * TILE_SIZE + 16, {
      alignment: 'good',
      kingdomId: 'lumeria',
      customName: 'Městský kušík Lumerie',
    }),
    makeEnemyEntity('sb_var_g1', 'royal_guard', 1143 * TILE_SIZE + 16, 1057 * TILE_SIZE + 16, {
      alignment: 'good',
      kingdomId: 'vardonia',
      customName: 'Vyslanec stráže Vardonie',
    }),
    makeEnemyEntity('sb_var_g2', 'sun_paladin', 1145 * TILE_SIZE + 16, 1057 * TILE_SIZE + 16, {
      alignment: 'good',
      kingdomId: 'vardonia',
      customName: 'Rytíř doprovodu Vardonie',
    }),

    // Podskalí (905, 810) — Iron Clans mountain prospectors & Lumerian mine watch
    makeEnemyEntity('pod_ic_g1', 'royal_guard', 903 * TILE_SIZE + 16, 814 * TILE_SIZE + 16, {
      alignment: 'neutral',
      kingdomId: 'iron_clans',
      customName: 'Štítonoš Železných klanů',
    }),
    makeEnemyEntity('pod_ic_g2', 'royal_crossbowman', 908 * TILE_SIZE + 16, 814 * TILE_SIZE + 16, {
      alignment: 'neutral',
      kingdomId: 'iron_clans',
      customName: 'Ostrostřelec Železných klanů',
    }),
    makeEnemyEntity('pod_lum_g1', 'royal_guard', 905 * TILE_SIZE + 16, 818 * TILE_SIZE + 16, {
      alignment: 'good',
      kingdomId: 'lumeria',
      customName: 'Horní hlídka Lumerie',
    }),
  ].map((u) => {
    if (u.kingdomId) {
      u.factionBannerLabel = `${u.name} · ${POLITY_META[u.kingdomId].shortName}`;
    }
    return u;
  });

  const svStaticEnemies: EnemyEntity[] = [
    makeEnemyEntity('sv_static_pal1', 'sun_paladin', (SVETLOHRAD_TX - 5) * TILE_SIZE + 16, (SVETLOHRAD_TY - 7) * TILE_SIZE + 16, { alignment: 'good', kingdomId: 'svetlohrad' }),
    makeEnemyEntity('sv_static_pal2', 'sun_paladin', (SVETLOHRAD_TX + 5) * TILE_SIZE + 16, (SVETLOHRAD_TY - 7) * TILE_SIZE + 16, { alignment: 'good', kingdomId: 'svetlohrad' }),
    makeEnemyEntity('sv_static_eg1', 'royal_guard', (SVETLOHRAD_MAX_X - 5) * TILE_SIZE + 16, (SVETLOHRAD_TY - 4) * TILE_SIZE + 16, { alignment: 'good', kingdomId: 'svetlohrad' }),
    makeEnemyEntity('sv_static_eg2', 'royal_guard', (SVETLOHRAD_MAX_X - 5) * TILE_SIZE + 16, (SVETLOHRAD_TY + 4) * TILE_SIZE + 16, { alignment: 'good', kingdomId: 'svetlohrad' }),
    makeEnemyEntity('sv_static_xb1', 'royal_crossbowman', (SVETLOHRAD_MAX_X - 9) * TILE_SIZE + 16, (SVETLOHRAD_TY - 5) * TILE_SIZE + 16, { alignment: 'good', kingdomId: 'svetlohrad' }),
    makeEnemyEntity('sv_static_xb2', 'royal_crossbowman', (SVETLOHRAD_MAX_X - 9) * TILE_SIZE + 16, (SVETLOHRAD_TY + 5) * TILE_SIZE + 16, { alignment: 'good', kingdomId: 'svetlohrad' }),
    makeEnemyEntity('sv_static_wg1', 'royal_guard', (SVETLOHRAD_MIN_X + 5) * TILE_SIZE + 16, (SVETLOHRAD_TY - 4) * TILE_SIZE + 16, { alignment: 'good', kingdomId: 'svetlohrad' }),
    makeEnemyEntity('sv_static_wg2', 'royal_guard', (SVETLOHRAD_MIN_X + 5) * TILE_SIZE + 16, (SVETLOHRAD_TY + 4) * TILE_SIZE + 16, { alignment: 'good', kingdomId: 'svetlohrad' }),
    // Lumeria Royal Lion Guard protecting Vesperhrad Castle & Undercroft Entrance (peaceful unless Lumeria at war or provoked!)
    makeEnemyEntity('lum_static_pal1', 'sun_paladin', (VESPER_TX - 3) * TILE_SIZE + 16, (VESPER_TY - 11) * TILE_SIZE + 16, { alignment: 'good', kingdomId: 'lumeria', customName: 'Rytíř Lví gardy Lumerie' }),
    makeEnemyEntity('lum_static_pal2', 'sun_paladin', (VESPER_TX + 4) * TILE_SIZE + 16, (VESPER_TY - 11) * TILE_SIZE + 16, { alignment: 'good', kingdomId: 'lumeria', customName: 'Rytíř Lví gardy Lumerie' }),
    makeEnemyEntity('lum_static_rg1', 'royal_guard', (VESPER_TX - 3) * TILE_SIZE + 16, (VESPER_TY + 16) * TILE_SIZE + 16, { alignment: 'good', kingdomId: 'lumeria', customName: 'Královská stráž Lumerie' }),
    makeEnemyEntity('lum_static_rg2', 'royal_guard', (VESPER_TX + 3) * TILE_SIZE + 16, (VESPER_TY + 16) * TILE_SIZE + 16, { alignment: 'good', kingdomId: 'lumeria', customName: 'Královská stráž Lumerie' }),
    ...frontierStaticGuards,
    ...settlementAndRoadFactionPatrols,
  ];
  for (const se of svStaticEnemies) {
    se.isStaticCapitalGuard = true;
    if (se.kingdomId && !se.factionBannerLabel) {
      se.factionBannerLabel = `${se.name} · ${POLITY_META[se.kingdomId].shortName}`;
    }
  }

  const world: GameWorld = {
    width: WORLD_W,
    height: WORLD_H,
    worldIndex,
    isDungeon: false,
    getTile: sampleTileAt,
    getBiome: sampleBiomeAt,
    getVariant: sampleVariantAt,
    buildings,
    props: [],
    dungeonProps: [...encData.dungeonProps],
    interiorFurniture: [],
    spikeTraps: [],
    npcs,
    signposts: SIGNPOSTS,
    resources: [],
    chests: [],
    enemies: [],
    portals,
    realmPortals,
    torches: [],
    ambientLandmarks: [
      ...SETTLEMENTS.map((s) => ({ x: s.tx * TILE_SIZE, y: s.ty * TILE_SIZE, label: s.name, color: s.color })),
      ...DUNGEONS.map((d) => ({ x: d.tx * TILE_SIZE, y: d.ty * TILE_SIZE, label: d.name, color: d.themeColor })),
      { x: OWN_KINGDOM_TX * TILE_SIZE, y: OWN_KINGDOM_TY * TILE_SIZE, label: 'Vlastní království', color: '#34d399' },
      { x: SVETLOHRAD_TX * TILE_SIZE, y: SVETLOHRAD_TY * TILE_SIZE, label: 'Světlohrad (300×200)', color: '#facc15' },
      ...FRONTIER_CAPITAL_IDS.map((rId) => ({
        x: POLITY_META[rId].capitalTx * TILE_SIZE,
        y: POLITY_META[rId].capitalTy * TILE_SIZE,
        label: POLITY_META[rId].capitalName,
        color: POLITY_META[rId].accentColor,
      })),
      ...INITIAL_BORDER_TERRITORIES.map((bt) => ({
        x: bt.tx * TILE_SIZE,
        y: bt.ty * TILE_SIZE,
        label: bt.name,
        color: POLITY_META[bt.homeRealmId].accentColor,
      })),
      ...encData.landmarks,
    ],
    chunks: new Map(),
    staticProps,
    staticTorches,
    staticChests: encData.chests,
    staticEnemies: [...encData.enemies, ...svStaticEnemies],
    activeChunkCenterKey: '',
  };

  // Pre-warm initial chunks around Sanctuary
  ensureChunksAround(world, SANCTUARY_TX, SANCTUARY_TY, openedChestIds);
  return world;
}

const lastOwnKingdomStructuralSig = new WeakMap<GameWorld, string>();
const lastBorderTerritoryStructuralSig = new WeakMap<GameWorld, string>();

/**
 * Finds the nearest walkable open clearing or road tile on the overworld (realm 0),
 * preferring tiles whose 4 cardinal neighbors are also non-solid so armies, patrols,
 * field battles, and fast-travel arrivals never land wedged in trees, rocks, or water.
 */
const openOverworldTileCache = new Map<string, { tx: number; ty: number }>();

export function findNearestOpenOverworldTile(
  targetTx: number,
  targetTy: number,
  maxRadius = 32
): { tx: number; ty: number } {
  const cx = Math.max(56, Math.min(WORLD_W - 56, Math.round(targetTx)));
  const cy = Math.max(56, Math.min(WORLD_H - 56, Math.round(targetTy)));
  const cacheKey = `${cx},${cy},${maxRadius}`;
  const cached = openOverworldTileCache.get(cacheKey);
  if (cached) return cached;

  const remember = (res: { tx: number; ty: number }) => {
    if (openOverworldTileCache.size > 4096) {
      openOverworldTileCache.clear();
    }
    openOverworldTileCache.set(cacheKey, res);
    return res;
  };

  const isOpen = (x: number, y: number) =>
    x >= 48 &&
    x < WORLD_W - 48 &&
    y >= 48 &&
    y < WORLD_H - 48 &&
    !isSolidTile(sampleTileAt(x, y));

  const isClearing = (x: number, y: number) =>
    isOpen(x, y) &&
    isOpen(x - 1, y) &&
    isOpen(x + 1, y) &&
    isOpen(x, y - 1) &&
    isOpen(x, y + 1);

  if (isClearing(cx, cy)) return remember({ tx: cx, ty: cy });

  let fallbackSingle: { tx: number; ty: number } | null = isOpen(cx, cy) ? { tx: cx, ty: cy } : null;

  for (let r = 1; r <= maxRadius; r++) {
    for (let dx = -r; dx <= r; dx++) {
      const topY = cy - r;
      const botY = cy + r;
      const tx = cx + dx;
      if (isClearing(tx, topY)) return remember({ tx, ty: topY });
      if (!fallbackSingle && isOpen(tx, topY)) fallbackSingle = { tx, ty: topY };
      if (isClearing(tx, botY)) return remember({ tx, ty: botY });
      if (!fallbackSingle && isOpen(tx, botY)) fallbackSingle = { tx, ty: botY };
    }
    for (let dy = -r + 1; dy <= r - 1; dy++) {
      const leftX = cx - r;
      const rightX = cx + r;
      const ty = cy + dy;
      if (isClearing(leftX, ty)) return remember({ tx: leftX, ty });
      if (!fallbackSingle && isOpen(leftX, ty)) fallbackSingle = { tx: leftX, ty };
      if (isClearing(rightX, ty)) return remember({ tx: rightX, ty });
      if (!fallbackSingle && isOpen(rightX, ty)) fallbackSingle = { tx: rightX, ty };
    }
  }

  return remember(fallbackSingle ?? { tx: cx, ty: cy });
}

registerWalkableTileSnapper(findNearestOpenOverworldTile);

/**
 * Synchronizes player-constructed Own Kingdom buildings directly into the live overworld
 * on the flat parcel at (OWN_KINGDOM_TX, OWN_KINGDOM_TY)!
 * Uses structural dirty-checking so routine 1s HP/repair ticks update in-place with 0 chunk rebuilds!
 */
export function syncOwnKingdomBuildings(world: GameWorld, player: PlayerState): void {
  if (world.isDungeon) return;

  const kingdom = player.ownKingdom;
  const ownSig = kingdom?.owned
    ? `${kingdom.plotId ?? 'default'}|${kingdom.name}|${(kingdom.buildings ?? [])
        .map((id) => `${id}:${getOwnBuildingHealth(player, id) > 0 ? 1 : 0}`)
        .join(',')}|${(kingdom.placements ?? [])
        .map((pl) => `${pl.id}:${pl.gridX},${pl.gridY}`)
        .join(',')}`
    : 'unowned';

  const hasOwnBuildingsInWorld = world.buildings.some((b) => b.id.startsWith('own_kb_'));
  const needsStructuralRebuild =
    lastOwnKingdomStructuralSig.get(world) !== ownSig ||
    (Boolean(kingdom?.owned && (kingdom.buildings?.length ?? 0) > 0) && !hasOwnBuildingsInWorld);

  if (!needsStructuralRebuild) {
    // Fast O(K) in-place HP & repair flag update — zero array clones or chunk rebuilds!
    if (kingdom?.owned) {
      for (const b of world.buildings) {
        if (!b.ownBuildingId) continue;
        const bHealth = getOwnBuildingHealth(player, b.ownBuildingId);
        b.healthPct = bHealth;
        b.isRepairing = bHealth < 100 && kingdom.autoRepairEnabled !== false;
        if (b.id === 'own_kb_watchtower_w' || b.id === 'own_kb_watchtower_e') {
          b.isShootingWatchtower = bHealth > 0;
          b.towerOwnerId = 'player_kingdom';
        }
      }
    }
    syncForeignCityBuildings(world, player);
    return;
  }

  lastOwnKingdomStructuralSig.set(world, ownSig);

  // Structural layout changed: rebuild own-kingdom buildings, props, and torches
  world.buildings = world.buildings.filter((b) => !b.id.startsWith('own_kb_'));
  world.staticProps = world.staticProps.filter((p) => !p.id.startsWith('own_kp_'));
  world.staticTorches = world.staticTorches.filter((t) => {
    const ttx = Math.floor(t.x / TILE_SIZE);
    const tty = Math.floor(t.y / TILE_SIZE);
    return !isInsideOwnKingdomPlot(ttx, tty, 4);
  });

  if (kingdom?.owned) {
    const plot = getOwnKingdomPlot(kingdom.plotId);
    const centerTx = plot.tx;
    const centerTy = plot.ty;
    const built = new Set(kingdom.buildings);
    const placementMap = new Map(
      (kingdom.placements ?? []).map((pl) => [pl.id, { gridX: pl.gridX, gridY: pl.gridY }])
    );

    const gridToOffset = (gx: number, gy: number) => ({
      dx: Math.round((gx - 4) * 4.2),
      dy: Math.round((gy - 3) * 4.2),
    });

    for (const bDef of OWN_KINGDOM_BUILDINGS) {
      if (!built.has(bDef.id)) continue;
      const pl = placementMap.get(bDef.id);
      const off = pl ? gridToOffset(pl.gridX, pl.gridY) : { dx: bDef.offsetTx, dy: bDef.offsetTy };
      const wx = (centerTx + off.dx) * TILE_SIZE;
      const wy = (centerTy + off.dy) * TILE_SIZE;
      const walkable = bDef.id === 'walls';
      const bHealth = getOwnBuildingHealth(player, bDef.id);
      const bLevel = Math.max(1, Math.min(5, Math.round(kingdom.buildingLevels?.[bDef.id] ?? 1)));
      const isTower = bDef.id === 'watchtower_w' || bDef.id === 'watchtower_e' || bDef.id === 'walls';
      const lvlSuffix = bLevel > 1 ? ` (Úr.${bLevel})` : '';
      world.buildings.push({
        id: `own_kb_${bDef.id}`,
        name: bDef.id === 'keep' ? `${kingdom.name} — ${bDef.name}${lvlSuffix}` : `${bDef.name}${lvlSuffix}`,
        spriteKey: bDef.spriteKey,
        x: wx,
        y: wy,
        w: bDef.w,
        h: bDef.h,
        ownBuildingId: bDef.id,
        healthPct: bHealth,
        isRepairing: bHealth < 100 && kingdom.autoRepairEnabled !== false,
        isShootingWatchtower: isTower && bHealth > 0,
        towerOwnerId: isTower ? 'player_kingdom' : undefined,
        collisionBox:
          walkable || bHealth <= 0
            ? { x: 0, y: 0, w: 0, h: 0 }
            : {
                x: wx - Math.round(bDef.w * 0.34),
                y: wy - Math.round(bDef.h * 0.14),
                w: Math.round(bDef.w * 0.68),
                h: Math.round(bDef.h * 0.28),
              },
      });
      world.staticTorches.push({
        x: wx,
        y: wy + 18,
        color: bDef.id === 'dark_altar' ? '#a855f7' : bDef.id === 'mage_tower' ? '#38bdf8' : '#fbbf24',
        radius: bDef.id === 'dark_altar' ? 220 : 185,
      });
    }

    if (built.has('walls')) {
      for (let dx = -19; dx <= 19; dx += 6) {
        if (Math.abs(dx) <= 3) continue;
        world.staticProps.push(
          makeProp(`own_kp_wn_${dx}`, 'obelisk', (centerTx + dx) * TILE_SIZE, (centerTy - 15) * TILE_SIZE, { scale: 1.05 })
        );
        world.staticProps.push(
          makeProp(`own_kp_ws_${dx}`, 'obelisk', (centerTx + dx) * TILE_SIZE, (centerTy + 15) * TILE_SIZE, { scale: 1.05 })
        );
      }
      for (let dy = -12; dy <= 12; dy += 6) {
        world.staticProps.push(
          makeProp(`own_kp_ww_${dy}`, 'obelisk', (centerTx - 20) * TILE_SIZE, (centerTy + dy) * TILE_SIZE, { scale: 1.05 })
        );
        world.staticProps.push(
          makeProp(`own_kp_we_${dy}`, 'obelisk', (centerTx + 20) * TILE_SIZE, (centerTy + dy) * TILE_SIZE, { scale: 1.05 })
        );
      }
    }
  }

  // Materialize living civilian townsfolk walking through your own kingdom (scaled by live population!)
  world.npcs = world.npcs.filter((n) => !n.id.startsWith('own_civ_'));
  if (kingdom?.owned) {
    const plot = getOwnKingdomPlot(kingdom.plotId);
    const popInfo = getOwnKingdomPopulation(player);
    const citizenCount = Math.max(2, Math.min(8, Math.floor(popInfo.population / 340)));
    const names = [
      'Obyvatel Ondřej',
      'Měšťanka Klára',
      'Řemeslník Matěj',
      'Pekařka Hana',
      'Tesař Pavel',
      'Přadlena Alena',
      'Kramář Tomáš',
      'Bylinkářka Eva',
    ];
    for (let i = 0; i < citizenCount; i++) {
      const ang = (i / citizenCount) * Math.PI * 2 + 0.4;
      const ang2 = ang + 1.1;
      const radTiles = 3.2 + (i % 3) * 2.1;
      const cx = (plot.tx + Math.cos(ang) * radTiles) * TILE_SIZE;
      const cy = (plot.ty + Math.sin(ang) * radTiles * 0.8) * TILE_SIZE;
      const cx2 = (plot.tx + Math.cos(ang2) * (radTiles + 1.4)) * TILE_SIZE;
      const cy2 = (plot.ty + Math.sin(ang2) * (radTiles + 1.4) * 0.8) * TILE_SIZE;
      const isWoman = i % 2 === 1;
      world.npcs.push({
        id: `own_civ_${i}`,
        name: names[i % names.length],
        title: `Obyvatel · ${kingdom.name}`,
        role: 'villager',
        dialogueId: 'dlg_vojtech',
        spriteKey: isWoman ? 'villager_woman' : 'villager_man',
        factionLabel: kingdom.name,
        x: cx,
        y: cy,
        shiftRole: 'citizen',
        greeting: `Sláva našemu vládci! V ${kingdom.name} už žije ${popInfo.population.toLocaleString('cs-CZ')} poddaných!`,
        accentColor: '#38bdf8',
        patrolPoints: [
          { x: cx, y: cy },
          { x: cx2, y: cy2 },
          { x: plot.tx * TILE_SIZE + (i - 3) * 22, y: plot.ty * TILE_SIZE + 48 },
        ],
        patrolIdx: 0,
        patrolSpeed: 30,
        waitTimer: 0,
      });
    }
  }

  // Always synchronize foreign city strategic building health, repairs & siege gates too
  syncForeignCityBuildings(world, player, true);
}

let cachedForeignSpecMap: Map<string, (typeof FOREIGN_STRATEGIC_BUILDING_SPECS)[number]> | null = null;

/**
 * Chapter 43 & 49: Synchronizes foreign city strategic buildings (gates, walls, barracks,
 * forges, warehouses, palaces) with `player.worldPolitics.foreignBuildings` and closes
 * city gates physically when a city is under siege in the 'walls' phase!
 * Only calls `rebuildActiveListsFromChunks` when border territory structures/owners actually change!
 */
export function syncForeignCityBuildings(
  world: GameWorld,
  player: PlayerState,
  forceChunkRebuild = false
): void {
  if (world.isDungeon) return;
  const pol = ensureWorldPolitics(player);
  if (!cachedForeignSpecMap) {
    cachedForeignSpecMap = new Map(FOREIGN_STRATEGIC_BUILDING_SPECS.map((s) => [s.buildingId, s]));
  }
  const specMap = cachedForeignSpecMap;
  const activeSiege = pol.activeForeignSiege;

  for (const b of world.buildings) {
    if (b.isShootingWatchtower && b.foreignRealmId) {
      const rt = pol.polities[b.foreignRealmId];
      const occupied = Boolean(pol.occupiedCities?.[b.foreignRealmId]);
      b.towerOwnerId =
        occupied || rt?.conqueredBy === 'player_kingdom'
          ? 'player_kingdom'
          : (rt?.conqueredBy ?? b.foreignRealmId);
    }

    const spec = specMap.get(b.id);
    const dynamicState = pol.foreignBuildings?.[b.id];
    const realmId = spec?.realmId ?? dynamicState?.realmId ?? b.foreignRealmId;
    if (!realmId) continue;

    if (!pol.foreignBuildings) pol.foreignBuildings = {};
    if (!pol.foreignBuildings[b.id]) {
      const inferredKind: ForeignBuildingKind =
        spec?.kind ??
        b.foreignBuildingKind ??
        (b.spriteKey === 'gatehouse'
          ? 'gate'
          : b.spriteKey === 'tower'
            ? 'walls'
            : b.spriteKey === 'castle_keep'
              ? 'palace'
              : b.spriteKey === 'grand_forge' || b.spriteKey === 'forge'
                ? 'forge'
                : b.spriteKey === 'grand_guildhall'
                  ? 'barracks'
                  : 'warehouse');
      pol.foreignBuildings[b.id] = {
        buildingId: b.id,
        realmId,
        kind: inferredKind,
        name: spec?.name ?? b.name,
        healthPct: 100,
        isRepairing: false,
      };
    }

    const state = pol.foreignBuildings[b.id];
    const hp = state ? state.healthPct : 100;

    b.foreignRealmId = realmId;
    b.foreignBuildingKind = state.kind;
    b.healthPct = hp;
    b.isRepairing = Boolean(state?.isRepairing && hp < 100);
    if (b.spriteKey === 'tower') {
      b.isShootingWatchtower = hp > 0;
    }

    const isGate = b.spriteKey === 'gatehouse' || state.kind === 'gate';
    const shouldCloseGate = Boolean(
      isGate &&
        hp > 0 &&
        activeSiege &&
        activeSiege.realmId === realmId &&
        activeSiege.phase === 'walls'
    );
    b.gateClosed = shouldCloseGate;

    if (isGate) {
      b.collisionBox = shouldCloseGate
        ? {
            x: b.x - Math.round(b.w * 0.42),
            y: b.y - Math.round(b.h * 0.16),
            w: Math.round(b.w * 0.84),
            h: Math.round(b.h * 0.34),
          }
        : { x: 0, y: 0, w: 0, h: 0 };
    } else {
      b.collisionBox =
        hp <= 0
          ? { x: 0, y: 0, w: 0, h: 0 }
          : {
              x: b.x - Math.round(b.w * 0.34),
              y: b.y - Math.round(b.h * 0.14),
              w: Math.round(b.w * 0.68),
              h: Math.round(b.h * 0.28),
            };
    }
  }

  // Flag player's own kingdom watchtowers in-place
  for (const b of world.buildings) {
    if (b.id === 'own_kb_watchtower_w' || b.id === 'own_kb_watchtower_e') {
      b.isShootingWatchtower = (b.healthPct ?? 100) > 0;
      b.towerOwnerId = 'player_kingdom';
    }
  }

  const btList = pol.borderTerritories ?? [];
  const btSig =
    `${player.ownKingdom?.name ?? ''}|` +
    btList
      .map((bt) => `${bt.id}:${bt.ownerId}:${bt.structure}:${bt.structureHpPct > 0 ? 1 : 0}`)
      .join(';');
  const hasBtBuildingsInWorld = world.buildings.some((b) => b.id.startsWith('bld_bt_'));
  const needsBtStructuralRebuild =
    lastBorderTerritoryStructuralSig.get(world) !== btSig ||
    (btList.length > 0 && !hasBtBuildingsInWorld);

  if (!needsBtStructuralRebuild) {
    // Fast O(B) in-place HP update on border territory structures without rebuilding chunk lists!
    if (btList.length > 0) {
      const btById = new Map(btList.map((bt) => [bt.id, bt]));
      for (const b of world.buildings) {
        if (!b.borderTerritoryId) continue;
        const bt = btById.get(b.borderTerritoryId);
        if (!bt) continue;
        const hp = Math.max(0, Math.min(100, Math.round(bt.structureHpPct)));
        b.healthPct = hp;
        b.towerOwnerId = bt.ownerId;
        if (b.spriteKey === 'tower') {
          b.isShootingWatchtower = hp > 0;
        }
      }
    }
    if (forceChunkRebuild) {
      rebuildActiveListsFromChunks(world);
    }
    return;
  }

  lastBorderTerritoryStructuralSig.set(world, btSig);

  // Materialize physical structures for all 16 Conquerable Border Territories!
  world.buildings = world.buildings.filter((b) => !b.id.startsWith('bld_bt_'));
  world.staticProps = world.staticProps.filter((p) => !p.id.startsWith('prop_bt_'));
  for (const bt of btList) {
    const ownerLabel =
      bt.ownerId === 'player_kingdom'
        ? player.ownKingdom?.name || 'Tvé území'
        : bt.ownerId === 'monsters'
          ? 'Zamořeno nestvůrami'
          : POLITY_META[bt.ownerId].shortName;
    const hp = Math.max(0, Math.min(100, Math.round(bt.structureHpPct)));
    const structLabel =
      bt.ownerId === 'monsters' ? 'Doupě nestvůr' : BORDER_STRUCTURE_DEFS[bt.structure].label;

    const pushBtBld = (
      suffix: string,
      name: string,
      spriteKey: WorldBuilding['spriteKey'],
      dx: number,
      dy: number,
      w: number,
      h: number,
      opts?: { walkable?: boolean; shoots?: boolean }
    ) => {
      const wx = Math.round((bt.tx + dx) * TILE_SIZE);
      const wy = Math.round((bt.ty + dy) * TILE_SIZE);
      world.buildings.push({
        id: `bld_bt_${bt.id}_${suffix}`,
        name,
        spriteKey,
        x: wx,
        y: wy,
        w,
        h,
        borderTerritoryId: bt.id,
        healthPct: hp,
        isShootingWatchtower: Boolean(opts?.shoots && hp > 0),
        towerOwnerId: bt.ownerId,
        collisionBox:
          opts?.walkable || hp <= 0
            ? { x: 0, y: 0, w: 0, h: 0 }
            : {
                x: wx - Math.round(w * 0.34),
                y: wy - Math.round(h * 0.14),
                w: Math.round(w * 0.68),
                h: Math.round(h * 0.28),
              },
      });
    };

    if (bt.structure === 'claimed_post') {
      pushBtBld('main', `${bt.name} (${structLabel} · ${ownerLabel}) [F]`, 'shrine', 0, -1, 118, 116);
    } else if (bt.structure === 'border_village') {
      pushBtBld('main', `${bt.name} (${structLabel} · ${ownerLabel}) [F]`, 'tavern', -2.8, -1.8, 168, 138);
      pushBtBld('stall', `Tržiště — ${bt.name}`, 'stall', 3.2, -1.2, 114, 98);
      pushBtBld('hall', `Sýpka a chalupy — ${bt.name}`, 'hall', 0.4, 3.2, 152, 124);
    } else if (bt.structure === 'watchtower') {
      pushBtBld('main', `${bt.name} (${structLabel} · ${ownerLabel}) [F]`, 'tower', 0, -1, 108, 148, {
        shoots: true,
      });
    } else if (bt.structure === 'fortified_garrison') {
      pushBtBld('tower', `Střílející bašta — ${bt.name}`, 'tower', -3.4, -1.8, 106, 148, {
        shoots: true,
      });
      pushBtBld('main', `${bt.name} (${structLabel} · ${ownerLabel}) [F]`, 'grand_guildhall', 2.2, -1.8, 186, 148);
      pushBtBld('gate', `Brána pevnůstky — ${bt.name}`, 'gatehouse', 0, 4.2, 174, 140, {
        walkable: true,
      });
    }

    world.staticProps.push(
      makeProp(
        `prop_bt_${bt.id}_brazier`,
        bt.ownerId === 'monsters' ||
          (bt.ownerId !== 'player_kingdom' && POLITY_META[bt.ownerId].category === 'evil')
          ? 'brazier_tall'
          : 'iron_lantern',
        (bt.tx + 2.2) * TILE_SIZE,
        (bt.ty + 2.2) * TILE_SIZE,
        { scale: 0.96 }
      )
    );
  }

  rebuildActiveListsFromChunks(world);
}

const lastRemoteKingdomsSig = new WeakMap<GameWorld, string>();

/**
 * Materializes all connected online players' Own Kingdoms physically on the shared overworld!
 * If two players picked the same plotId, the remote kingdom deterministically shifts to the
 * next unused plot in OWN_KINGDOM_PLOTS (or a nearby open clearing) so castles never overlap!
 * Returns resolved world tile coordinates per peerId for fast-travel / map markers.
 */
export function syncRemotePeerKingdoms(
  world: GameWorld,
  remoteKingdoms: RemotePeerKingdomState[],
  localOwnPlotId?: OwnKingdomPlotId
): Map<string, { tx: number; ty: number; name: string; ownerName: string }> {
  const coords = new Map<string, { tx: number; ty: number; name: string; ownerName: string }>();
  if (world.isDungeon) return coords;

  // Deterministic ordering by peerId so every client resolves identical plot assignments
  const sorted = [...remoteKingdoms].sort((a, b) => a.peerId.localeCompare(b.peerId));
  const usedPlots = new Set<OwnKingdomPlotId>();
  if (localOwnPlotId) usedPlots.add(localOwnPlotId);

  const resolvedList: { kd: RemotePeerKingdomState; centerTx: number; centerTy: number }[] = [];
  let overflowIdx = 0;

  for (const kd of sorted) {
    let centerTx: number;
    let centerTy: number;
    if (!usedPlots.has(kd.plotId)) {
      usedPlots.add(kd.plotId);
      const plot = getOwnKingdomPlot(kd.plotId);
      centerTx = plot.tx;
      centerTy = plot.ty;
    } else {
      const freePlot = OWN_KINGDOM_PLOTS.find((p) => !usedPlots.has(p.id));
      if (freePlot) {
        usedPlots.add(freePlot.id);
        centerTx = freePlot.tx;
        centerTy = freePlot.ty;
      } else {
        const basePlot = getOwnKingdomPlot(kd.plotId);
        overflowIdx++;
        const offsetAngle = overflowIdx * 1.57;
        centerTx = Math.max(80, Math.min(WORLD_W - 80, Math.round(basePlot.tx + Math.cos(offsetAngle) * 48)));
        centerTy = Math.max(80, Math.min(WORLD_H - 80, Math.round(basePlot.ty + Math.sin(offsetAngle) * 44)));
      }
    }
    coords.set(kd.peerId, { tx: centerTx, ty: centerTy, name: kd.name, ownerName: kd.ownerName });
    resolvedList.push({ kd, centerTx, centerTy });
  }

  const sig =
    `${localOwnPlotId ?? 'none'}|` +
    resolvedList
      .map(
        ({ kd, centerTx, centerTy }) =>
          `${kd.peerId}@${centerTx},${centerTy}|${kd.name}|${kd.ownerName}|${kd.buildings
            .map((id) => `${id}:${Math.round(kd.buildingHealth[id] ?? 100) > 0 ? 1 : 0}`)
            .join(',')}|${(kd.placements ?? []).map((p) => `${p.id}:${p.gridX},${p.gridY}`).join(',')}`
      )
      .join(';');

  const hasRemoteInWorld = world.buildings.some((b) => b.id.startsWith('remote_kb_'));
  if (lastRemoteKingdomsSig.get(world) === sig && (resolvedList.length === 0 || hasRemoteInWorld)) {
    // Fast in-place HP update without rebuilding chunks
    const byPeer = new Map(sorted.map((k) => [k.peerId, k]));
    for (const b of world.buildings) {
      if (!b.remoteOwnerPeerId || !b.remoteBuildingId) continue;
      const kd = byPeer.get(b.remoteOwnerPeerId);
      if (!kd) continue;
      b.healthPct = Math.max(0, Math.min(100, Math.round(kd.buildingHealth[b.remoteBuildingId] ?? 100)));
    }
    return coords;
  }

  lastRemoteKingdomsSig.set(world, sig);
  world.buildings = world.buildings.filter((b) => !b.id.startsWith('remote_kb_'));
  world.staticProps = world.staticProps.filter((p) => !p.id.startsWith('remote_kp_'));

  const gridToOffset = (gx: number, gy: number) => ({
    dx: Math.round((gx - 4) * 4.2),
    dy: Math.round((gy - 3) * 4.2),
  });

  for (const { kd, centerTx, centerTy } of resolvedList) {
    const built = new Set(kd.buildings);
    const placementMap = new Map(
      (kd.placements ?? []).map((pl) => [pl.id, { gridX: pl.gridX, gridY: pl.gridY }])
    );

    for (const bDef of OWN_KINGDOM_BUILDINGS) {
      if (!built.has(bDef.id)) continue;
      const pl = placementMap.get(bDef.id);
      const off = pl ? gridToOffset(pl.gridX, pl.gridY) : { dx: bDef.offsetTx, dy: bDef.offsetTy };
      const wx = (centerTx + off.dx) * TILE_SIZE;
      const wy = (centerTy + off.dy) * TILE_SIZE;
      const walkable = bDef.id === 'walls';
      const bHealth = Math.max(0, Math.min(100, Math.round(kd.buildingHealth[bDef.id] ?? 100)));
      world.buildings.push({
        id: `remote_kb_${kd.peerId}_${bDef.id}`,
        name: bDef.id === 'keep' ? `${kd.name} (${kd.ownerName})` : `${bDef.name} [${kd.ownerName}]`,
        spriteKey: bDef.spriteKey,
        x: wx,
        y: wy,
        w: bDef.w,
        h: bDef.h,
        healthPct: bHealth,
        remoteOwnerPeerId: kd.peerId,
        remoteOwnerName: kd.ownerName,
        remoteBuildingId: bDef.id,
        collisionBox:
          walkable || bHealth <= 0
            ? { x: 0, y: 0, w: 0, h: 0 }
            : {
                x: wx - Math.round(bDef.w * 0.34),
                y: wy - Math.round(bDef.h * 0.14),
                w: Math.round(bDef.w * 0.68),
                h: Math.round(bDef.h * 0.28),
              },
      });
    }

    if (built.has('walls')) {
      for (let dx = -19; dx <= 19; dx += 6) {
        if (Math.abs(dx) <= 3) continue;
        world.staticProps.push(
          makeProp(`remote_kp_${kd.peerId}_wn_${dx}`, 'obelisk', (centerTx + dx) * TILE_SIZE, (centerTy - 15) * TILE_SIZE, { scale: 1.05 })
        );
        world.staticProps.push(
          makeProp(`remote_kp_${kd.peerId}_ws_${dx}`, 'obelisk', (centerTx + dx) * TILE_SIZE, (centerTy + 15) * TILE_SIZE, { scale: 1.05 })
        );
      }
      for (let dy = -12; dy <= 12; dy += 6) {
        world.staticProps.push(
          makeProp(`remote_kp_${kd.peerId}_ww_${dy}`, 'obelisk', (centerTx - 20) * TILE_SIZE, (centerTy + dy) * TILE_SIZE, { scale: 1.05 })
        );
        world.staticProps.push(
          makeProp(`remote_kp_${kd.peerId}_we_${dy}`, 'obelisk', (centerTx + 20) * TILE_SIZE, (centerTy + dy) * TILE_SIZE, { scale: 1.05 })
        );
      }
    }
  }

  rebuildActiveListsFromChunks(world);
  return coords;
}

/**
 * Generates an enterable, walled multi-room instanced dungeon (64 x 48 tiles).
 * Includes entrance chamber + exit portal, stone corridors, side treasure vaults,
 * glowing braziers/crystals, elite guards, and the boss/champion arena!
 */
export function generateDungeonInstance(
  def: DungeonDef,
  openedChestIds: string[] = [],
  worldIndex = 0,
  floor = 1,
  conqueredGoodKingdom = false
): { world: GameWorld; spawnX: number; spawnY: number; returnFromNextX?: number; returnFromNextY?: number } {
  // Special massive 5-floor handcrafted Citadel of Pán zla Malakor!
  if (def.id === 'dng_malakor') {
    return generateMalakorCitadelFloor(def, floor, openedChestIds, worldIndex, {
      tileSize: TILE_SIZE,
      makeProp,
      makeEnemy: makeEnemyEntity,
    });
  }

  const totalFloors = def.kind === 'interior' ? 1 : Math.max(1, def.floors ?? 1);
  const f = Math.max(1, Math.min(totalFloors, floor));
  const isFinalFloor = f === totalFloors;
  const isSvetlohradDungeon = def.id === 'dng_svetlohrad_citadel';
  const isLumeriaDungeon = def.id === 'dng_lumeria_citadel';
  const isRoyalCitadelDungeon = isSvetlohradDungeon || isLumeriaDungeon;
  const royalKingdomId: import('./types').KingdomRealmId | undefined = isSvetlohradDungeon
    ? 'svetlohrad'
    : isLumeriaDungeon
      ? 'lumeria'
      : undefined;
  const floorTitle =
    def.floorNames?.[f - 1] ?? (f === 1 ? 'Horní síně' : isFinalFloor ? 'Hlubinná svatyně' : `Hlubší patro ${f}`);

  const DW = def.kind === 'interior' ? 32 : 64;
  const DH = def.kind === 'interior' ? 24 : 48;
  const rand = seededRand(def.tx * 313 + def.ty * 919 + worldIndex * 71 + f * 997);

  const wallTile: TileKind =
    def.kind === 'interior' || isRoyalCitadelDungeon
      ? 'castle_wall'
      : def.theme === 'mage' || def.theme === 'knight' || def.theme === 'necromancer'
        ? 'wall_ruin'
        : def.theme === 'slime'
          ? 'mountain_face'
          : def.theme === 'wyvern'
            ? 'wall_obsidian'
            : def.biome === 'citadel'
              ? 'wall_obsidian'
              : def.biome === 'caverns'
                ? 'mountain_face'
                : def.biome === 'ruins'
                  ? 'wall_ruin'
                  : 'wall_tree';
  const floorTile: TileKind =
    isRoyalCitadelDungeon
      ? f === 2
        ? 'cobble'
        : 'plaza_stone'
      : def.floorStyle === 'tavern'
        ? 'wood_floor'
        : def.floorStyle === 'library'
          ? 'library_floor'
          : def.floorStyle === 'cellar'
            ? 'cellar_floor'
            : def.theme === 'slime'
              ? 'cavern_floor'
            : def.theme === 'wyvern'
              ? 'citadel_floor'
              : def.theme === 'mage' || def.theme === 'necromancer'
                ? 'ruin_floor'
                : def.biome === 'citadel'
                  ? 'citadel_floor'
                  : def.biome === 'caverns'
                    ? 'cavern_floor'
                    : def.biome === 'ruins'
                      ? 'ruin_floor'
                      : 'forest_floor';

  const tiles: TileKind[] = new Array(DW * DH).fill(wallTile);
  const variants = new Uint8Array(DW * DH);
  for (let i = 0; i < variants.length; i++) variants[i] = Math.floor(rand() * 8);

  const carveRect = (x0: number, y0: number, x1: number, y1: number, t: TileKind = floorTile) => {
    for (let y = Math.max(2, y0); y <= Math.min(DH - 3, y1); y++) {
      for (let x = Math.max(2, x0); x <= Math.min(DW - 3, x1); x++) {
        tiles[y * DW + x] = t;
      }
    }
  };

  // Distinct room architecture per floor so descending into Floor 2 / Floor 3 genuinely feels like a deeper sub-dungeon!
  // 1. Entrance Chamber (South-Center)
  carveRect(26, 36, 38, 43, floorTile);
  // 2. Main Hall / Combat Chamber (Center)
  carveRect(21, 19, 43, 32, floorTile);
  // 3. West Treasure Vault
  carveRect(6, 20, 16, 31, def.biome === 'citadel' || def.theme === 'wyvern' ? 'lava_crack' : floorTile);
  carveRect(7, 21, 15, 30, floorTile);
  // 4. East Guardian / Treasure Chamber
  carveRect(48, 20, 58, 31, floorTile);
  // 5. Boss / Floor Warden Grand Arena (North)
  carveRect(17, 4, 47, 15, floorTile);

  // Deeper sub-dungeon floors (Floor 2 & 3) open extra north-wing side sanctums & looping flanking corridors!
  if (f >= 2 && def.kind !== 'interior') {
    carveRect(8, 7, 15, 14, floorTile); // NW hidden sanctum
    carveRect(49, 7, 56, 14, floorTile); // NE hidden sanctum
    carveRect(10, 14, 13, 21, floorTile); // West vault -> NW sanctum corridor
    carveRect(51, 14, 54, 21, floorTile); // East vault -> NE sanctum corridor
    carveRect(14, 9, 18, 12, floorTile); // NW sanctum -> Boss Arena flank
    carveRect(46, 9, 50, 12, floorTile); // NE sanctum -> Boss Arena flank
  }

  // Connecting Wide Corridors
  carveRect(30, 31, 34, 37, floorTile); // Entrance -> Main Hall
  carveRect(15, 24, 22, 27, floorTile); // Main Hall -> West Vault
  carveRect(42, 24, 49, 27, floorTile); // Main Hall -> East Vault
  carveRect(29, 14, 35, 20, floorTile); // Main Hall -> Boss Arena

  // Royal Crimson Carpet Runner straight to the Boss/Warden Throne
  carveRect(31, 9, 33, 40, 'carpet');

  // Theme-specific floor flourishes (slime water pools, wyvern lava moats, knight cobblestones, arcane borders)
  if (def.theme === 'wyvern' || def.biome === 'citadel') {
    carveRect(21, 19, 22, 32, 'lava_crack');
    carveRect(42, 19, 43, 32, 'lava_crack');
    carveRect(18, 6, 20, 13, 'lava');
    carveRect(44, 6, 46, 13, 'lava');
  } else if (def.theme === 'slime' || def.theme === 'witch' || def.biome === 'caverns') {
    carveRect(18, 6, 20, 12, 'water');
    carveRect(44, 6, 46, 12, 'water');
    if (def.theme === 'slime') {
      carveRect(23, 21, 24, 23, 'water');
      carveRect(40, 21, 41, 23, 'water');
    }
  } else if (isRoyalCitadelDungeon) {
    // 3-floor Royal Underground Citadel architectural progression:
    // Floor 1: Royal Guard Barracks & Armory Wings; Floor 2: Ancestral Archives & Reliquary Crypts; Floor 3: Monumental King's Throne Sanctum!
    if (f === 1) {
      carveRect(22, 20, 26, 30, 'wood_floor');
      carveRect(38, 20, 42, 30, 'wood_floor');
    } else if (f === 2) {
      carveRect(8, 8, 14, 13, 'library_floor');
      carveRect(50, 8, 56, 13, 'library_floor');
      carveRect(24, 21, 40, 30, 'plaza_stone');
      carveRect(31, 9, 33, 40, 'carpet');
    } else if (f === 3) {
      // Grand expanded Royal Throne Sanctum for the Lv. 120 Monarch!
      carveRect(13, 3, 51, 16, 'plaza_stone');
      carveRect(28, 4, 36, 15, 'carpet');
      carveRect(31, 9, 33, 40, 'carpet');
    }
  } else if (def.theme === 'knight' || def.biome === 'ruins') {
    carveRect(24, 22, 26, 23, 'cobble');
    carveRect(38, 22, 40, 23, 'cobble');
  } else if (def.theme === 'bandit') {
    carveRect(24, 22, 40, 29, 'wood_floor');
  }

  // Dramatic solid inner pillars in Main Hall for tactical kiting & dodging
  if (def.biome !== 'forest' || def.theme === 'knight' || def.theme === 'bandit') {
    tiles[23 * DW + 26] = wallTile;
    tiles[23 * DW + 38] = wallTile;
    tiles[28 * DW + 26] = wallTile;
    tiles[28 * DW + 38] = wallTile;
  }

  const spawnX = 32 * TILE_SIZE + 16;
  const spawnY = 39 * TILE_SIZE + 16;
  const returnFromNextX = 32 * TILE_SIZE + 16;
  const returnFromNextY = 10.5 * TILE_SIZE + 16;

  // Exit / Floor Staircase Portals (Real "Dungeon v Dungeonu" multi-floor flow!)
  const portals: DungeonPortal[] = [];
  if (f === 1) {
    portals.push({
      id: `exit_${def.id}`,
      kind: 'exit',
      dungeon: def,
      x: 32 * TILE_SIZE + 16,
      y: 41.5 * TILE_SIZE + 16,
      label: `Opustit: ${def.name}`,
      color: '#38bdf8',
    });
  } else {
    portals.push({
      id: `prev_${def.id}_f${f}`,
      kind: 'floor_prev',
      dungeon: def,
      targetFloor: f - 1,
      x: 32 * TILE_SIZE + 16,
      y: 41.5 * TILE_SIZE + 16,
      label: `Vystoupat do Patra ${f - 1}/${totalFloors}`,
      color: '#38bdf8',
    });
  }

  if (!isFinalFloor && def.kind !== 'interior') {
    const nextName = def.floorNames?.[f] ?? `Hlubší patro ${f + 1}`;
    portals.push({
      id: `next_${def.id}_f${f}`,
      kind: 'floor_next',
      dungeon: def,
      targetFloor: f + 1,
      x: 32 * TILE_SIZE + 16,
      y: 5.5 * TILE_SIZE + 16,
      label: `Sestoupit do Patra ${f + 1}/${totalFloors} — ${nextName}`,
      color: '#f59e0b',
    });
  }

  // Atmospheric props & light sources inside the dungeon
  const props: WorldProp[] = [];
  const torches: GameWorld['torches'] = [];
  const lightKind: WorldPropKind =
    def.theme === 'wyvern' || def.theme === 'knight' || def.biome === 'citadel' ? 'brazier_tall' : 'cave_brazier';

  const lightSpots = [
    [28, 38], [36, 38],
    [24, 21], [40, 21], [24, 30], [40, 30],
    [8, 22], [8, 29], [56, 22], [56, 29],
    [23, 7], [41, 7], [23, 13], [41, 13],
  ];
  lightSpots.forEach(([lx, ly], i) => {
    const p = makeProp(`dp_${def.id}_f${f}_${i}`, lightKind, lx * TILE_SIZE + 16, ly * TILE_SIZE + 16, { scale: 0.96 });
    props.push(p);
    if (p.lightColor && p.lightRadius) {
      torches.push({ x: p.x, y: p.y - 36, color: p.lightColor, radius: p.lightRadius });
    }
  });

  // Theme-driven interior landmarks (Slimes, Bandits, Evil Mages, Fallen Knights, Necromancers, Goblins, Witches, Wyverns!)
  if (def.theme === 'slime') {
    props.push(makeProp(`slm1_${def.id}_f${f}`, 'mushrooms', 25 * TILE_SIZE + 16, 25 * TILE_SIZE + 16, { scale: 1.15 }));
    props.push(makeProp(`slm2_${def.id}_f${f}`, 'mushrooms', 39 * TILE_SIZE + 16, 25 * TILE_SIZE + 16, { scale: 1.15 }));
    props.push(makeProp(`slm3_${def.id}_f${f}`, 'crystal_giant', 25 * TILE_SIZE + 16, 9 * TILE_SIZE + 16, { scale: 0.98 }));
    props.push(makeProp(`slm4_${def.id}_f${f}`, 'crystal_giant', 39 * TILE_SIZE + 16, 9 * TILE_SIZE + 16, { scale: 0.98, flipX: true }));
    torches.push(
      { x: 25 * TILE_SIZE + 16, y: 25 * TILE_SIZE, color: '#2dd4bf', radius: 165 },
      { x: 39 * TILE_SIZE + 16, y: 25 * TILE_SIZE, color: '#2dd4bf', radius: 165 }
    );
  } else if (def.theme === 'bandit' || def.theme === 'goblin') {
    props.push(makeProp(`bnd1_${def.id}_f${f}`, 'campfire', 27 * TILE_SIZE + 16, 25 * TILE_SIZE + 16, { scale: 0.96 }));
    props.push(makeProp(`bnd2_${def.id}_f${f}`, 'market_crates', 37 * TILE_SIZE + 16, 25 * TILE_SIZE + 16, { scale: 0.98 }));
    props.push(makeProp(`bnd3_${def.id}_f${f}`, 'crates', 12 * TILE_SIZE + 16, 22 * TILE_SIZE + 16, { scale: 0.95 }));
    props.push(makeProp(`bnd4_${def.id}_f${f}`, 'crates', 52 * TILE_SIZE + 16, 22 * TILE_SIZE + 16, { scale: 0.95 }));
    props.push(makeProp(`bnd5_${def.id}_f${f}`, 'mine_arch', 32 * TILE_SIZE + 16, 35 * TILE_SIZE + 16, { scale: 1.1 }));
    torches.push({ x: 27 * TILE_SIZE + 16, y: 25 * TILE_SIZE, color: '#f97316', radius: 190 });
  } else if (def.theme === 'mage' || def.theme === 'necromancer' || def.theme === 'witch') {
    props.push(makeProp(`mg1_${def.id}_f${f}`, 'obelisk', 25 * TILE_SIZE + 16, 25 * TILE_SIZE + 16, { scale: 1.0 }));
    props.push(makeProp(`mg2_${def.id}_f${f}`, 'obelisk', 39 * TILE_SIZE + 16, 25 * TILE_SIZE + 16, { scale: 1.0 }));
    props.push(makeProp(`mg3_${def.id}_f${f}`, 'crystal_giant', 25 * TILE_SIZE + 16, 10 * TILE_SIZE + 16, { scale: 0.96 }));
    props.push(makeProp(`mg4_${def.id}_f${f}`, 'crystal_giant', 39 * TILE_SIZE + 16, 10 * TILE_SIZE + 16, { scale: 0.96, flipX: true }));
    props.push(makeProp(`mg5_${def.id}_f${f}`, 'ruin_arch', 32 * TILE_SIZE + 16, 15 * TILE_SIZE + 16, { scale: 1.14 }));
    const glow = def.theme === 'witch' ? '#10b981' : '#a855f7';
    torches.push(
      { x: 25 * TILE_SIZE + 16, y: 10 * TILE_SIZE, color: glow, radius: 185 },
      { x: 39 * TILE_SIZE + 16, y: 10 * TILE_SIZE, color: glow, radius: 185 }
    );
  } else if (def.theme === 'knight' || def.biome === 'ruins' || def.biome === 'citadel' || def.theme === 'wyvern') {
    props.push(makeProp(`da1_${def.id}_f${f}`, 'ruin_arch', 32 * TILE_SIZE + 16, 15 * TILE_SIZE + 16, { scale: 1.15 }));
    props.push(makeProp(`da2_${def.id}_f${f}`, 'ruin_arch', 32 * TILE_SIZE + 16, 31 * TILE_SIZE + 16, { scale: 1.05 }));
    props.push(makeProp(`dg1_${def.id}_f${f}`, 'gargoyle_statue', 26 * TILE_SIZE + 16, 15 * TILE_SIZE + 16, { scale: 0.95 }));
    props.push(makeProp(`dg2_${def.id}_f${f}`, 'gargoyle_statue', 38 * TILE_SIZE + 16, 15 * TILE_SIZE + 16, { scale: 0.95, flipX: true }));
    props.push(makeProp(`ds1_${def.id}_f${f}`, 'serpent_pillar', 26 * TILE_SIZE + 16, 31 * TILE_SIZE + 16, { scale: 0.96 }));
    props.push(makeProp(`ds2_${def.id}_f${f}`, 'serpent_pillar', 38 * TILE_SIZE + 16, 31 * TILE_SIZE + 16, { scale: 0.96, flipX: true }));
  } else if (def.biome === 'caverns') {
    props.push(makeProp(`dm_${def.id}_f${f}`, 'mine_arch', 32 * TILE_SIZE + 16, 35 * TILE_SIZE + 16, { scale: 1.14 }));
    props.push(makeProp(`dsg1_${def.id}_f${f}`, 'stalagmite_cluster', 25 * TILE_SIZE + 16, 26 * TILE_SIZE + 16, { scale: 0.98 }));
    props.push(makeProp(`dsg2_${def.id}_f${f}`, 'stalagmite_cluster', 39 * TILE_SIZE + 16, 26 * TILE_SIZE + 16, { scale: 0.98, flipX: true }));
    props.push(makeProp(`dc1_${def.id}_f${f}`, 'crystal_giant', 26 * TILE_SIZE + 16, 9 * TILE_SIZE + 16, { scale: 0.95 }));
    props.push(makeProp(`dc2_${def.id}_f${f}`, 'crystal_giant', 38 * TILE_SIZE + 16, 9 * TILE_SIZE + 16, { scale: 0.95, flipX: true }));
  } else {
    props.push(makeProp(`dm_${def.id}_f${f}`, 'mine_arch', 32 * TILE_SIZE + 16, 35 * TILE_SIZE + 16, { scale: 1.08 }));
    props.push(makeProp(`dsp1_${def.id}_f${f}`, 'serpent_pillar', 26 * TILE_SIZE + 16, 25 * TILE_SIZE + 16, { scale: 0.95 }));
    props.push(makeProp(`dsp2_${def.id}_f${f}`, 'serpent_pillar', 38 * TILE_SIZE + 16, 25 * TILE_SIZE + 16, { scale: 0.95, flipX: true }));
  }

  // Interactive Story & Tactical Dungeon Props (Healing Fountain, Lore Obelisk/Paper, Sarcophagi, Candle Altars)
  const loreId = def.loreId ?? `lore_${def.id.replace('dng_', '')}`;
  const dungeonProps: WorldInteractableProp[] = [
    {
      id: `fountain_${def.id}_f${f}`,
      kind: 'healing_fountain',
      x: 28 * TILE_SIZE + 16,
      y: 39.5 * TILE_SIZE + 16,
      label: 'Léčivý pramen',
      sublabel: 'Obnoví 100 % HP/MP i družinu (1× za patro)',
      used: false,
    },
    {
      id: `lore_prop_${def.id}_f${f}`,
      kind: f === 1 ? 'lore_tablet' : 'ground_paper',
      x: 36 * TILE_SIZE + 16,
      y: 39.5 * TILE_SIZE + 16,
      label: f === 1 ? 'Runový obelisk kroniky' : `Nalezený zápis — ${def.name}`,
      sublabel: 'Odhalit příběh tohoto místa (+75 XP)',
      used: false,
      loreId,
    },
    {
      id: `sarc_w_${def.id}_f${f}`,
      kind: 'sarcophagus',
      x: 10 * TILE_SIZE + 16,
      y: 28 * TILE_SIZE + 16,
      label: 'Otevřít kamenný sarkofág',
      sublabel: 'Zlato, poklad nebo probuzený strážce!',
      used: false,
      tier: def.chestTier,
    },
    {
      id: `sarc_e_${def.id}_f${f}`,
      kind: 'sarcophagus',
      x: 54 * TILE_SIZE + 16,
      y: 28 * TILE_SIZE + 16,
      label: 'Otevřít kamenný sarkofág',
      sublabel: 'Zlato, poklad nebo probuzený strážce!',
      used: false,
      tier: def.chestTier,
    },
    {
      id: `altar_l_${def.id}_f${f}`,
      kind: 'candle_altar',
      x: 27 * TILE_SIZE + 16,
      y: 8 * TILE_SIZE + 16,
      label: 'Oltář svící',
      used: true,
    },
    {
      id: `altar_r_${def.id}_f${f}`,
      kind: 'candle_altar',
      x: 37 * TILE_SIZE + 16,
      y: 8 * TILE_SIZE + 16,
      label: 'Oltář svící',
      used: true,
    },
  ];
  torches.push({ x: 28 * TILE_SIZE + 16, y: 39.5 * TILE_SIZE, color: '#34d399', radius: 130 });
  torches.push({ x: 36 * TILE_SIZE + 16, y: 39.5 * TILE_SIZE, color: '#38bdf8', radius: 120 });

  // Animated Floor Spike Traps guarding the West & East Treasure Vault corridors!
  const trapDmgBase = 10 + def.chestTier * 9 + (f - 1) * 14;
  const spikeTraps: DungeonTrap[] = [
    { id: `tr_${def.id}_f${f}_w1`, x: 19 * TILE_SIZE + 16, y: 25 * TILE_SIZE + 16, timer: 0.2, period: 3.0, active: false, dmg: trapDmgBase, cooldown: 0 },
    { id: `tr_${def.id}_f${f}_w2`, x: 19 * TILE_SIZE + 16, y: 26 * TILE_SIZE + 16, timer: 1.7, period: 3.0, active: false, dmg: trapDmgBase, cooldown: 0 },
    { id: `tr_${def.id}_f${f}_e1`, x: 45 * TILE_SIZE + 16, y: 25 * TILE_SIZE + 16, timer: 0.6, period: 3.0, active: false, dmg: trapDmgBase, cooldown: 0 },
    { id: `tr_${def.id}_f${f}_e2`, x: 45 * TILE_SIZE + 16, y: 26 * TILE_SIZE + 16, timer: 2.1, period: 3.0, active: false, dmg: trapDmgBase, cooldown: 0 },
    { id: `tr_${def.id}_f${f}_n1`, x: 30 * TILE_SIZE + 16, y: 17 * TILE_SIZE + 16, timer: 0.0, period: 3.2, active: false, dmg: trapDmgBase + 4, cooldown: 0 },
    { id: `tr_${def.id}_f${f}_n2`, x: 34 * TILE_SIZE + 16, y: 17 * TILE_SIZE + 16, timer: 1.6, period: 3.2, active: false, dmg: trapDmgBase + 4, cooldown: 0 },
  ];

  // Treasure Chests per floor (unique IDs per floor so Floor 2 & 3 have fresh vaults!)
  const openedSet = new Set(openedChestIds);
  const fSuf = f === 1 ? '' : `_f${f}`;
  const chestDefs = [
    { id: `dch_${def.id}${fSuf}_w`, tx: 10, ty: 25, label: f > 1 ? `Hlubinná pokladnice (Patro ${f})` : 'Západní pokladnice' },
    { id: `dch_${def.id}${fSuf}_e`, tx: 54, ty: 25, label: f > 1 ? `Tajný relikviář (Patro ${f})` : 'Východní relikviář' },
    ...(isFinalFloor
      ? [{ id: `dch_${def.id}_b`, tx: 32, ty: 5.5, label: `Hlavní poklad: ${def.name}` }]
      : [{ id: `dch_${def.id}${fSuf}_n`, tx: 26, ty: 5.5, label: `Truhla strážce patra ${f}` }]),
  ];
  const chests: WorldChest[] = chestDefs.map((c) => ({
    id: c.id,
    x: c.tx * TILE_SIZE + 16,
    y: c.ty * TILE_SIZE + 16,
    biome: def.biome,
    tier: Math.min(4, def.chestTier + (f >= 3 ? 1 : 0)) as 1 | 2 | 3 | 4,
    opened: openedSet.has(c.id),
    label: c.label,
  }));

  // Theme-Driven Dungeon Guards + Floor Warden (non-final floors) or Boss/Champion (final floor)
  const enemies: EnemyEntity[] = [];
  const themedPools: Record<string, EnemyKind[]> = {
    slime: ['crystal_slime', 'crystal_slime', 'moss_beetle', 'crystal_elemental', 'glow_moth'],
    bandit: ['bandit', 'bandit', 'goblin', 'venom_snake', 'bandit'],
    goblin: ['goblin', 'goblin', 'cave_bat', 'spider', 'bandit'],
    mage: ['cultist', 'dusk_inquisitor', 'dusk_lich', 'wraith', 'cultist'],
    witch: ['cultist', 'venom_snake', 'wraith', 'dusk_inquisitor', 'spider'],
    knight: ['dark_knight', 'blood_templar', 'skeleton_archer', 'crimson_executioner', 'obsidian_sentinel'],
    necromancer: ['skeleton', 'skeleton_archer', 'wraith', 'soul_reaper', 'dusk_lich'],
    wyvern: ['lava_imp', 'hellhound', 'obsidian_sentinel', 'ash_wyvern', 'void_seraph'],
    undead: ['skeleton', 'skeleton_archer', 'wraith', 'cultist', 'ruin_ogre'],
    beast: ['wolf', 'spider', 'cave_bat', 'venom_snake', 'forest_bear'],
    citadel: ['dark_knight', 'obsidian_sentinel', 'blood_templar', 'crimson_executioner', 'dusk_inquisitor', 'soul_reaper', 'hellhound', 'dusk_lich', 'ash_wyvern'],
  };
  const activePool: EnemyKind[] = isRoyalCitadelDungeon
    ? ['royal_guard', 'royal_crossbowman', 'sun_paladin', 'royal_guard', 'sun_paladin']
    : (def.theme && themedPools[def.theme]) ||
      (def.id === 'abnd_bandits'
        ? ['goblin', 'bandit', 'venom_snake']
        : def.biome === 'forest'
          ? ['wolf', 'goblin', 'bandit', 'venom_snake']
          : def.biome === 'ruins'
            ? ['skeleton', 'skeleton_archer', 'cultist', 'wraith', 'ruin_ogre']
            : def.biome === 'caverns'
              ? ['spider', 'cave_bat', 'gargoyle', 'crystal_slime', 'crystal_elemental']
              : themedPools.citadel);

  const floorMin = def.minLevel ?? Math.max(2, def.chestTier * 4);
  const floorMax = def.maxLevel ?? floorMin + 6;
  const floorProgress = totalFloors > 1 ? (f - 1) / (totalFloors - 1) : 0.65;
  const targetGuardLevel = Math.round(floorMin + (floorMax - floorMin) * (floorProgress * 0.78));
  const targetBossLevel = isFinalFloor
    ? floorMax
    : Math.round(floorMin + (floorMax - floorMin) * ((f / totalFloors) * 0.85));

  const guardSpots: [number, number][] = [
    [27, 26], [37, 26], [32, 24],
    [13, 25], [51, 25],
    [25, 11], [39, 11],
    ...(f >= 2 ? ([[11, 10], [53, 10], [32, 29]] as [number, number][]) : []),
    ...(isRoyalCitadelDungeon && f === 3 ? ([[20, 8], [44, 8]] as [number, number][]) : []),
  ];
  // Chapter 32: Surviving defenders remain at their posts! Slain ones are filtered permanently via permanentlySlainEnemyIds in engine.ts.
  guardSpots.forEach(([gx, gy], i) => {
    const k = activePool[(i + (f - 1) * 2) % activePool.length];
    const en = makeEnemyEntity(
      `de_${def.id}_f${f}_${i}`,
      k,
      gx * TILE_SIZE + 16,
      gy * TILE_SIZE + 16,
      royalKingdomId ? { alignment: 'good', kingdomId: royalKingdomId } : undefined
    );
    if (def.minLevel) {
      scaleEnemyToTargetLevel(en, targetGuardLevel + (i % 3));
    }
    enemies.push(en);
  });

  // North Arena Boss / Champion (Final Floor) OR Floor Warden Mini-Boss guarding the Stairs Down (Floor 1..N-1)!
  const champTitles: Record<string, string> = {
    dng_wolves: 'Alfa stínový vlk',
    dng_crypt: 'Velitel zapomenuté krypty',
    dng_catacombs: 'Rytíř staré gardy',
    dng_crystal_abyss: 'Královna pavouků',
    dng_fire_den: 'Obsidiánový šampion',
    dng_goblin_warren: 'Král goblinů Krkavec',
    dng_slime_grotto: 'Arcisliz z Mokřan',
    dng_bandit_fort: 'Černý baron Zikmund',
    dng_mage_tower: 'Temný arcimág Malvorius',
    dng_knight_bastion: 'Velmistr Borek Železný',
    dng_witch_fen: 'Velekněžka Morana',
    dng_knight_tournament: 'Nezlomný rytíř Roland',
    dng_slime_abyss: 'Křišťálová pramatka slizů',
    dng_necropolis: 'Velelich Azrael',
    dng_wyvern_caldera: 'Prastarý Popelavý wyvern',
  };

  if (isFinalFloor) {
    if (!(isRoyalCitadelDungeon && conqueredGoodKingdom)) {
      const boss = makeEnemyEntity(`dboss_${def.id}`, def.bossKind, 32 * TILE_SIZE + 16, 9 * TILE_SIZE + 16, {
        isChampion: !def.isMainBoss,
        customName: def.isMainBoss ? undefined : champTitles[def.id],
        ...(royalKingdomId ? { alignment: 'good', kingdomId: royalKingdomId } : {}),
      });
      if (def.maxLevel && def.bossKind !== 'boss_aurelius' && def.bossKind !== 'boss_aldemar') {
        scaleEnemyToTargetLevel(boss, targetBossLevel);
      }
      enemies.push(boss);
    }
  } else {
    const wardenKind = isRoyalCitadelDungeon ? 'sun_paladin' : activePool[Math.min(activePool.length - 1, f)];
    const warden = makeEnemyEntity(`dwarden_${def.id}_f${f}`, wardenKind, 32 * TILE_SIZE + 16, 9 * TILE_SIZE + 16, {
      isChampion: true,
      customName: def.wardenNames?.[f - 1] ?? `Strážce patra ${f}`,
      ...(royalKingdomId ? { alignment: 'good', kingdomId: royalKingdomId } : {}),
    });
    warden.isFloorWarden = true;
    warden.isBoss = true;
    warden.aggroRange = 360;
    if (def.minLevel) {
      scaleEnemyToTargetLevel(warden, isRoyalCitadelDungeon ? (f === 1 ? 92 : 106) : targetBossLevel);
    }
    enemies.push(warden);
  }

  // Dungeon resources inside chambers
  const resources: WorldResourceNode[] = [
    {
      id: `dres_${def.id}_f${f}_1`,
      kind: def.biome === 'caverns' || def.biome === 'citadel' || def.theme === 'mage' ? 'crystal' : 'iron_ore',
      name: def.biome === 'caverns' || def.biome === 'citadel' || def.theme === 'mage' ? 'Arkánní krystal' : 'Železná ruda',
      x: 10 * TILE_SIZE + 16,
      y: 23 * TILE_SIZE + 16,
      biome: def.biome,
      itemDefId: def.biome === 'caverns' || def.biome === 'citadel' || def.theme === 'mage' ? 'mat_crystal' : 'mat_iron',
      amountMin: 2,
      amountMax: 4,
      harvestTime: 0.9,
      respawnTimer: 0,
      maxRespawn: 40,
      iconIndex: def.biome === 'caverns' || def.biome === 'citadel' || def.theme === 'mage' ? 252 : 244,
    },
    {
      id: `dres_${def.id}_f${f}_2`,
      kind: def.biome === 'forest' && def.theme !== 'knight' ? 'herb' : 'mithril_ore',
      name: def.biome === 'forest' && def.theme !== 'knight' ? 'Měsíční bylina' : 'Mithrilová ruda',
      x: 54 * TILE_SIZE + 16,
      y: 23 * TILE_SIZE + 16,
      biome: def.biome,
      itemDefId: def.biome === 'forest' && def.theme !== 'knight' ? 'mat_herb' : 'mat_mithril',
      amountMin: 1,
      amountMax: 3,
      harvestTime: 1.0,
      respawnTimer: 0,
      maxRespawn: 50,
      iconIndex: def.biome === 'forest' && def.theme !== 'knight' ? 260 : 245,
    },
  ];

  // Special cozy interior layout (Tavern / Guildhall Library) with warm furniture & zero combat!
  if (def.kind === 'interior') {
    tiles.fill('castle_wall');
    carveRect(4, 4, DW - 5, DH - 5, floorTile);
    carveRect(13, 8, 18, DH - 5, 'carpet');
    // Stairs down decoration near north-east corner
    tiles[5 * DW + (DW - 7)] = 'stairs_down';
    const spawnXInt = 16 * TILE_SIZE;
    const spawnYInt = (DH - 6) * TILE_SIZE;
    const interiorFurniture: InteriorFurniture[] =
      def.floorStyle === 'tavern'
        ? [
            { id: 'if_bar', kind: 'bar_counter', x: 10 * TILE_SIZE, y: 8 * TILE_SIZE, w: 120, h: 68 },
            { id: 'if_fire', kind: 'fireplace', x: 16 * TILE_SIZE, y: 5.5 * TILE_SIZE, w: 96, h: 86 },
            { id: 'if_bed1', kind: 'bed', x: 24 * TILE_SIZE, y: 8 * TILE_SIZE, w: 92, h: 78 },
            { id: 'if_bed2', kind: 'bed', x: 24 * TILE_SIZE, y: 13 * TILE_SIZE, w: 92, h: 78 },
            { id: 'if_book', kind: 'bookshelf', x: 6.5 * TILE_SIZE, y: 6 * TILE_SIZE, w: 80, h: 90 },
          ]
        : [
            { id: 'if_b1', kind: 'bookshelf', x: 7 * TILE_SIZE, y: 6 * TILE_SIZE, w: 84, h: 92 },
            { id: 'if_b2', kind: 'bookshelf', x: 11 * TILE_SIZE, y: 6 * TILE_SIZE, w: 84, h: 92 },
            { id: 'if_b3', kind: 'bookshelf', x: 21 * TILE_SIZE, y: 6 * TILE_SIZE, w: 84, h: 92 },
            { id: 'if_fire', kind: 'fireplace', x: 16 * TILE_SIZE, y: 5.5 * TILE_SIZE, w: 96, h: 86 },
          ];
    const intNpcs: WorldNPC[] =
      def.id === 'int_vesper_palace'
        ? [
            {
              id: 'npc_int_radomir',
              name: 'Herold Radomír',
              title: 'Královský komoří · Trůnní sál',
              role: 'elder',
              dialogueId: 'dlg_radomir',
              spriteKey: 'paladin',
              age: 49,
              factionLabel: 'Koruna Lumerie',
              personality: 'Důstojný, věrný králi Aldemarovi III., zná dvorní protokol',
              bio: 'Střeží trůnní síň i královskou pokladnici. Připravuje listiny pro vyslance z Javorova a Stříbrobrodu.',
              scheduleNote: 'Vždy uvnitř Trůnního sálu Královského hradu.',
              x: 16 * TILE_SIZE,
              y: 10.5 * TILE_SIZE,
              greeting: 'Vítej v Trůnním sále Lumerie, hrdino.',
              accentColor: '#f59e0b',
              settlementId: 'vesperhrad',
            },
          ]
        : def.id === 'int_vesper_library'
          ? [
              {
                id: 'npc_int_erazim',
                name: 'Knihovník Erazim',
                title: 'Strážce zakázaných svitků',
                role: 'chronicler',
                dialogueId: 'dlg_erazim',
                spriteKey: 'npc_elder_wizard',
                age: 68,
                factionLabel: 'Řád kronikářů',
                personality: 'Tichý, trochu roztržitý, pamatuje si každou polici zpaměti',
                bio: 'Pomáhá Livii Sorenové třídit staré mapy a přepisy runových desek. Ví, kam před padesáti lety uložili zapečetěnou kroniku Javorova.',
                scheduleNote: 'Mezi regály Knihovny starých svitků.',
                x: 16 * TILE_SIZE,
                y: 10.5 * TILE_SIZE,
                greeting: 'Ššš… starý pergamen slyší i dech.',
                accentColor: '#38bdf8',
                settlementId: 'vesperhrad',
              },
            ]
          : def.floorStyle === 'tavern'
            ? [
                {
                  id: 'npc_int_inn',
                  name: 'Bran',
                  title: 'Hostinský U Zlomeného štítu (interiér)',
                  role: 'innkeeper',
                  dialogueId: 'dlg_bran',
                  spriteKey: 'villager_man',
                  age: 40,
                  factionLabel: 'Javorov',
                  personality: 'Klidný, přátelský, rád poslouchá příběhy poutníků',
                  bio: 'Starší bratr hostinské Rózy. Pečuje o teplý krb, čisté postele a zásoby v hostinském sklepě.',
                  scheduleNote: 'Vždy uvnitř hostince za dubovým pultem.',
                  x: 10 * TILE_SIZE,
                  y: 10.5 * TILE_SIZE,
                  greeting: 'Vítej u krbu! Tady si můžeš bezpečně odpočinout.',
                  accentColor: '#f59e0b',
                  settlementId: 'sanctuary',
                },
              ]
            : [
                {
                  id: 'npc_int_capt',
                  name: 'Kapitán Roland',
                  title: 'Cech rytířů (Nájem družiny)',
                  role: 'knight_captain',
                  dialogueId: 'dlg_roland',
                  spriteKey: 'iron_knight',
                  age: 43,
                  factionLabel: 'Královská stráž',
                  personality: 'Čestný veterán, chrání slabší a ctí přísahu',
                  bio: 'Bývalý velitel královského oddílu z Vesperhradu. V síni rytířů cvičí družiníky pro výpravy do krypt.',
                  scheduleNote: 'Přes den střídá nádvoří radnice a cechovní síň.',
                  x: 16 * TILE_SIZE,
                  y: 10.5 * TILE_SIZE,
                  greeting: 'Vyber si udatné rytíře, kteří se přidají k tvému tažení!',
                  accentColor: '#60a5fa',
                  settlementId: 'sanctuary',
                },
              ];
    const openedSetInt = new Set(openedChestIds);
    const chestId = `ich_${def.id}`;
    const intChests: WorldChest[] = [
      {
        id: chestId,
        x: 24 * TILE_SIZE,
        y: 17 * TILE_SIZE,
        biome: def.biome,
        tier: def.chestTier,
        opened: openedSetInt.has(chestId),
        label:
          def.id === 'int_vesper_palace'
            ? 'Královská truhla Vesperhradu'
            : def.id === 'int_vesper_library'
              ? 'Truhla starých svitků'
              : def.floorStyle === 'tavern'
                ? 'Tajná truhla hostinského'
                : 'Cechovní truhla Javorova',
      },
    ];
    const intWorld: GameWorld = {
      width: DW,
      height: DH,
      worldIndex,
      isDungeon: true,
      dungeonDef: def,
      getTile: (tx, ty) => (tx < 0 || ty < 0 || tx >= DW || ty >= DH ? 'castle_wall' : tiles[ty * DW + tx]),
      getBiome: () => def.biome,
      getVariant: (tx, ty) => (tx < 0 || ty < 0 || tx >= DW || ty >= DH ? 0 : variants[ty * DW + tx]),
      buildings: [],
      props: [],
      dungeonProps: [],
      interiorFurniture,
      spikeTraps: [],
      npcs: intNpcs,
      signposts: [],
      resources: [],
      chests: intChests,
      enemies: [],
      portals: [
        {
          id: `exit_${def.id}`,
          kind: 'exit',
          dungeon: def,
          x: spawnXInt,
          y: (DH - 4.5) * TILE_SIZE,
          label: `Vyjít ven z: ${def.name}`,
          color: '#38bdf8',
        },
      ],
      realmPortals: [],
      torches: [
        { x: 16 * TILE_SIZE, y: 6.5 * TILE_SIZE, color: '#f59e0b', radius: 220 },
        { x: 10 * TILE_SIZE, y: 10 * TILE_SIZE, color: '#fb923c', radius: 170 },
        { x: 24 * TILE_SIZE, y: 12 * TILE_SIZE, color: '#38bdf8', radius: 160 },
      ],
      ambientLandmarks: [],
      chunks: new Map(),
      staticProps: [],
      staticTorches: [],
      activeChunkCenterKey: '',
      dungeonTiles: tiles,
      dungeonVariants: variants,
    };
    return { world: intWorld, spawnX: spawnXInt, spawnY: spawnYInt };
  }

  // Add descending cellar/cave stairs near boss arena & entrance for atmospheric depth!
  tiles[35 * DW + 32] = 'stairs_up';
  tiles[16 * DW + 32] = 'stairs_up';

  // Rename boss to custom mini-boss title if inside an abandoned building / cave
  if (def.isMiniBoss && def.miniBossName) {
    const bossEnt = enemies.find((e) => e.id === `dboss_${def.id}`);
    if (bossEnt) {
      bossEnt.name = def.miniBossName;
      bossEnt.isBoss = true;
      bossEnt.maxHp = Math.round(bossEnt.maxHp * 1.45);
      bossEnt.hp = bossEnt.maxHp;
      bossEnt.dmg = Math.round(bossEnt.dmg * 1.25);
    }
  }

  // Scale all dungeon enemies cleanly for Realm 2 (5× Popelavé pohoří) & Realm 3 (10× Říše Krvavého měsíce)!
  if (worldIndex > 0) {
    const hpScale = worldIndex === 1 ? 5.0 : 10.0;
    const dmgScale = worldIndex === 1 ? 3.2 : 6.0;
    for (const en of enemies) {
      en.level += worldIndex === 1 ? 35 : 75;
      en.maxHp = Math.round(en.maxHp * hpScale);
      en.hp = en.maxHp;
      en.dmg = Math.round(en.dmg * dmgScale);
      en.xpReward = Math.round((en.xpReward ?? 80) * (worldIndex === 1 ? 3.0 : 6.0));
    }
  }

  const extraFurniture: InteriorFurniture[] =
    def.kind === 'abandoned'
      ? [
          { id: `af_book_${def.id}`, kind: 'bookshelf', x: 24 * TILE_SIZE, y: 21 * TILE_SIZE, w: 76, h: 86 },
          { id: `af_fire_${def.id}`, kind: 'fireplace', x: 32 * TILE_SIZE, y: 4.5 * TILE_SIZE, w: 88, h: 78 },
        ]
      : [];

  const dungeonWorld: GameWorld = {
    width: DW,
    height: DH,
    worldIndex,
    isDungeon: true,
    dungeonDef: def,
    dungeonFloor: f,
    dungeonTotalFloors: totalFloors,
    dungeonFloorName: totalFloors > 1 ? `Patro ${f}/${totalFloors} — ${floorTitle}` : undefined,
    getTile: (tx, ty) => {
      if (tx < 0 || ty < 0 || tx >= DW || ty >= DH) return wallTile;
      return tiles[ty * DW + tx];
    },
    getBiome: () => def.biome,
    getVariant: (tx, ty) => {
      if (tx < 0 || ty < 0 || tx >= DW || ty >= DH) return 0;
      return variants[ty * DW + tx];
    },
    buildings: [],
    props,
    dungeonProps,
    interiorFurniture: extraFurniture,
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

  return { world: dungeonWorld, spawnX, spawnY, returnFromNextX, returnFromNextY };
}
