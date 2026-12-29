import {
  ActiveForeignCitySiegeState,
  ActivePlayerSiegeState,
  BorderTerritoryStructureKind,
  CityBuildingKind,
  CityGovernorId,
  CityOccupationMode,
  DeployedFieldGarrison,
  DiplomaticActorId,
  DiplomaticTreatyType,
  EnemyKind,
  ForeignBuildingKind,
  ForeignCityBuildingState,
  KingdomEventChoice,
  KingdomRealmId,
  KingdomReputations,
  KingdomSpyReport,
  OccupiedCityResourceVault,
  OccupiedCityState,
  OwnKingdomBuildingId,
  PendingKingdomEvent,
  PlayerState,
  VictoryPathId,
  WorldBorderTerritory,
  WorldChronicleEntry,
  WorldExpedition,
  WorldFieldBattle,
  WorldMonumentRecord,
  WorldNewsCategory,
  WorldNewsEntry,
  WorldPoliticsState,
  WorldPolityRuntime,
  WorldSeasonId,
  WorldSupplyCaravan,
} from './types';
import {
  computeArmyPostPower,
  ensureSovereignArmy,
  getTotalOwnedSoldiers,
  syncArmyPostTotals,
} from './sovereignArmy';

type WalkableTileSnapperFn = (tx: number, ty: number, maxRadius?: number) => { tx: number; ty: number };

let registeredWalkableSnapper: WalkableTileSnapperFn | null = null;
const snappedCoordMemo = new Map<string, { tx: number; ty: number }>();
const validatedWorldPoliticsRefs = new WeakSet<WorldPoliticsState>();

export function registerWalkableTileSnapper(fn: WalkableTileSnapperFn): void {
  registeredWalkableSnapper = fn;
  snappedCoordMemo.clear();
}

export function snapPoliticsTileToOpenGround(tx: number, ty: number, maxRadius = 30): { tx: number; ty: number } {
  const rTx = Math.max(60, Math.min(1940, Math.round(tx)));
  const rTy = Math.max(60, Math.min(1940, Math.round(ty)));
  if (!registeredWalkableSnapper) return { tx: rTx, ty: rTy };
  const key = `${rTx},${rTy},${maxRadius}`;
  const cached = snappedCoordMemo.get(key);
  if (cached) return cached;
  const res = registeredWalkableSnapper(rTx, rTy, maxRadius);
  if (snappedCoordMemo.size > 2048) snappedCoordMemo.clear();
  snappedCoordMemo.set(key, res);
  return res;
}

export type FactionCategory = 'good' | 'neutral' | 'evil';

export interface PolityMetaDef {
  id: KingdomRealmId;
  name: string;
  shortName: string;
  category: FactionCategory;
  categoryLabel: string;
  rulerName: string;
  commanderName: string;
  capitalName: string;
  capitalTx: number;
  capitalTy: number;
  territoryRadius: number;
  accentColor: string;
  safeNeutralZone?: boolean; // #38B: other AI states never invade
  pactOfTheDeep?: boolean; // #38C: ancient Pact of the Deep among evil factions
  troopKinds: [EnemyKind, EnemyKind, EnemyKind]; // [infantry, ranged/fast, elite]
  unitTier: number; // 1..5 military equipment quality
  description: string;
  perkAtFriendly: string;
  barterOffer?: {
    giveItemId: string;
    giveLabel: string;
    giveQty: number;
    receiveItemId: string;
    receiveLabel: string;
    receiveQty: number;
    minRep: number;
  };
}

export const DEFAULT_KINGDOM_REPUTATIONS: KingdomReputations = {
  lumeria: 15,
  svetlohrad: 5,
  vardonia: 10,
  iron_clans: 5,
  free_tribes: 5,
  underdeep_realm: 5,
  eldervar: -25,
  demon_wolves: -15,
  shadow_pact: -20,
  bone_dominion: -20,
};

export const ALL_POLITY_IDS: KingdomRealmId[] = [
  'lumeria',
  'svetlohrad',
  'vardonia',
  'iron_clans',
  'free_tribes',
  'underdeep_realm',
  'eldervar',
  'demon_wolves',
  'shadow_pact',
  'bone_dominion',
];

export const POLITY_META: Record<KingdomRealmId, PolityMetaDef> = {
  lumeria: {
    id: 'lumeria',
    name: 'Království Lumerie',
    shortName: 'Lumerie',
    category: 'good',
    categoryLabel: 'Dobrá frakce · Spojenci Světla',
    rulerName: 'Nejvyšší král Aldemar III.',
    commanderName: 'Maršál Roland z Vesperhradu',
    capitalName: 'Vesperhrad',
    capitalTx: 1045,
    capitalTy: 885,
    territoryRadius: 255,
    accentColor: '#38bdf8',
    troopKinds: ['royal_guard', 'royal_crossbowman', 'sun_paladin'],
    unitTier: 4,
    description:
      'Ústřední lidské království zahrnující Vesperhrad, Javorov, Borový Dvůr, Stříbrobrod a Podskalí. Chrání obchodní cesty a vysílá hlídky proti monstrům.',
    perkAtFriendly: 'Slevy u kupců v Lumerii, vojenská podpora Lví gardy a královské smlouvy',
  },
  svetlohrad: {
    id: 'svetlohrad',
    name: 'Velekrálovství Světlohrad',
    shortName: 'Světlohrad',
    category: 'good',
    categoryLabel: 'Dobrá frakce · Spojenci Světla',
    rulerName: 'Velekrál Aurelius IV.',
    commanderName: 'Velmistr Caelen (Řád Tichého plamene)',
    capitalName: 'Světlohrad (300×200)',
    capitalTx: 320,
    capitalTy: 1220,
    territoryRadius: 245,
    accentColor: '#facc15',
    troopKinds: ['royal_guard', 'royal_crossbowman', 'sun_paladin'],
    unitTier: 5,
    description:
      'Mohutná západní metropole Světla (300×200) a sídlo Řádu Tichého plamene. Disponuje nejtěžší paladinskou jízdou a chrání spojenecká království.',
    perkAtFriendly: 'Podpora Řádu Tichého plamene, volný vstup do citadely a elitní posily',
  },
  vardonia: {
    id: 'vardonia',
    name: 'Markrabství Vardonie',
    shortName: 'Vardonie',
    category: 'good',
    categoryLabel: 'Dobrá frakce · Spojenci Světla',
    rulerName: 'Markrabě Ctirad z Vardonie',
    commanderName: 'Hejtman Vavřinec',
    capitalName: 'Vardonská pevnost',
    capitalTx: 1475,
    capitalTy: 745,
    territoryRadius: 205,
    accentColor: '#34d399',
    troopKinds: ['royal_guard', 'royal_crossbowman', 'sun_paladin'],
    unitTier: 3,
    description:
      'Opevněné východní markrabství a kupecká liga bránící hranice civilizace před výpady z Temného knížectví Eldervar.',
    perkAtFriendly: 'Výnosné obchodní karavany (+15 % daně z obchodní dohody) a hraniční výpravy',
  },
  iron_clans: {
    id: 'iron_clans',
    name: 'Horský svaz (Železné klany)',
    shortName: 'Horský svaz',
    category: 'neutral',
    categoryLabel: 'Neutrální frakce · Bezpečné území',
    rulerName: 'Staršina Borin Železnopěst',
    commanderName: 'Strážce průsmyku Durgan',
    capitalName: 'Železná Bašta',
    capitalTx: 1165,
    capitalTy: 470,
    territoryRadius: 185,
    accentColor: '#fb923c',
    safeNeutralZone: true,
    troopKinds: ['bandit', 'royal_crossbowman', 'obsidian_sentinel'],
    unitTier: 4,
    description:
      'Nezávislé horské osady a kovářské klany. Neúčastní se cizích válek, neuzavírají státní aliance a jiná království respektují jejich neutralitu.',
    perkAtFriendly: 'Místní barter vzácných rud a levnější opravy kamenných staveb',
    barterOffer: {
      giveItemId: 'mat_wood',
      giveLabel: 'Dřevo',
      giveQty: 12,
      receiveItemId: 'mat_rare_mineral',
      receiveLabel: 'Vzácný minerál',
      receiveQty: 3,
      minRep: 15,
    },
  },
  free_tribes: {
    id: 'free_tribes',
    name: 'Svobodné kmeny Hvozdu',
    shortName: 'Kmeny Hvozdu',
    category: 'neutral',
    categoryLabel: 'Neutrální frakce · Bezpečné území',
    rulerName: 'Strážkyně Lada ze Starého Hvozdu',
    commanderName: 'Stopař Kalen',
    capitalName: 'Mechové Hradiště',
    capitalTx: 760,
    capitalTy: 1530,
    territoryRadius: 180,
    accentColor: '#a3e635',
    safeNeutralZone: true,
    troopKinds: ['bandit', 'goblin', 'forest_bear'],
    unitTier: 3,
    description:
      'Staré lesní kmeny a poustevnické komunity žijící mimo hlavní království. Brání pouze vlastní hvozd; útok na ně však poruší jejich nezávislost.',
    perkAtFriendly: 'Místní směna bylin za prastaré dřevo a klidný průchod starým hvozdem',
    barterOffer: {
      giveItemId: 'mat_herb',
      giveLabel: 'Léčivé byliny',
      giveQty: 10,
      receiveItemId: 'mat_ancient_wood',
      receiveLabel: 'Prastaré dřevo',
      receiveQty: 5,
      minRep: 15,
    },
  },
  eldervar: {
    id: 'eldervar',
    name: 'Temné knížectví Eldervar',
    shortName: 'Eldervar',
    category: 'evil',
    categoryLabel: 'Zlá frakce · Pakt Hlubiny',
    rulerName: 'Temný kníže Malvorius',
    commanderName: 'Černý rytíř Morholt',
    capitalName: 'Černá Citadela Eldervaru',
    capitalTx: 1615,
    capitalTy: 1140,
    territoryRadius: 215,
    accentColor: '#f43f5e',
    pactOfTheDeep: true,
    troopKinds: ['dark_knight', 'cultist', 'abyssal_knight'],
    unitTier: 4,
    description:
      'Vojenské knížectví padlých rytířů a černých pevností. Vázáno starobylým Paktem Hlubiny — neútočí na jiné temné frakce, ale vede válku s Lumerií a Vardonií.',
    perkAtFriendly: 'Společné útoky proti královstvím Světla a přístup k těžkým temným rytířům',
  },
  demon_wolves: {
    id: 'demon_wolves',
    name: 'Smečky Démonických vlků',
    shortName: 'Démoničtí vlci',
    category: 'evil',
    categoryLabel: 'Zlá frakce · Pakt Hlubiny',
    rulerName: 'Alfa-pán Krvavý Tesák',
    commanderName: 'Lovec Hlubiny Skar',
    capitalName: 'Krvavé Doupě Pomezí',
    capitalTx: 1255,
    capitalTy: 1135,
    territoryRadius: 165,
    accentColor: '#e879f9',
    pactOfTheDeep: true,
    troopKinds: ['wolf', 'hellhound', 'ash_wyvern'],
    unitTier: 3,
    description:
      'Divoká monstrózní frakce na východní hranici Lumerie. Pokud má temný vládce jejich důvěru, smečky mu mohou přispěchat na pomoc v bitvě proti Lumerii.',
    perkAtFriendly: 'Bojová pomoc smeček při střetu s Lumerií (Kap. 48 & 52) a bezpečný lov v pohraničí',
  },
  shadow_pact: {
    id: 'shadow_pact',
    name: 'Pakt Stínů a Nemrtvých',
    shortName: 'Pakt Stínů',
    category: 'evil',
    categoryLabel: 'Zlá frakce · Pakt Hlubiny',
    rulerName: 'Arcilich Vaelor',
    commanderName: 'Pán kostí Azrael',
    capitalName: 'Nekropole Přítmí',
    capitalTx: 1640,
    capitalTy: 1555,
    territoryRadius: 220,
    accentColor: '#c084fc',
    pactOfTheDeep: true,
    troopKinds: ['skeleton', 'dusk_lich', 'soul_reaper'],
    unitTier: 4,
    description:
      'Starobylá koalice nekromantů, stínových kupců a nemrtvých legií pod Paktem Hlubiny. Disponuje přes 200 válečníky střežícími jihovýchodní nekropoli.',
    perkAtFriendly: 'Přístup na Stínový trh, slevy na zakázané relikvie a podpora nekromantů',
  },
  bone_dominion: {
    id: 'bone_dominion',
    name: 'Kostlivcovo království',
    shortName: 'Království Kostí',
    category: 'evil',
    categoryLabel: 'Zlá frakce · Kostlivá říše',
    rulerName: 'Král Kostí Malgrath',
    commanderName: 'Kostěný vojevůdce Karrak',
    capitalName: 'Kostěný Hrádek',
    capitalTx: 1335,
    capitalTy: 1685,
    territoryRadius: 175,
    accentColor: '#e2e8f0',
    pactOfTheDeep: true,
    troopKinds: ['skeleton', 'skeleton_archer', 'dusk_lich'],
    unitTier: 3,
    description:
      'Menší nemrtvé království kostlivých vesnic, kostnic a lučištnických strážnic na jihu mapy. Jeho legie podnikají nájezdy na kmeny Hvozdu i pohraniční osady.',
    perkAtFriendly: 'Levnější nekromantské relikvie a kostlivé hlídky v jižních mokřadech',
  },
  underdeep_realm: {
    id: 'underdeep_realm',
    name: 'Podzemní království',
    shortName: 'Podzemní říše',
    category: 'neutral',
    categoryLabel: 'Neutrální říše · Strážci hlubin',
    rulerName: 'Podzemní král Thorgar Hlubinný',
    commanderName: 'Žulový strážce Kaelor',
    capitalName: 'Hlubinná Brána',
    capitalTx: 640,
    capitalTy: 590,
    territoryRadius: 185,
    accentColor: '#2dd4bf',
    safeNeutralZone: true,
    troopKinds: ['obsidian_sentinel', 'royal_crossbowman', 'ash_colossus'],
    unitTier: 4,
    description:
      'Prastaré podzemní království kamenných šachet, křišťálových dómů a jeskynních osad pod severozápadními horami. Brání hlubinné tunely před nestvůrami.',
    perkAtFriendly: 'Vzácné krystaly z hlubin a elitní kamenná obrana při spojenectví',
    barterOffer: {
      giveItemId: 'mat_iron',
      giveLabel: 'Železná ruda',
      giveQty: 10,
      receiveItemId: 'mat_crystal',
      receiveLabel: 'Krystal z hlubin',
      receiveQty: 4,
      minRep: 15,
    },
  },
};

export interface BorderStructureDef {
  kind: BorderTerritoryStructureKind;
  label: string;
  goldCost: number;
  maxGarrison: number;
  dailyTaxGold: number;
  dailyFoodYield: number;
  shootsArrows: boolean;
  summary: string;
}

export const BORDER_STRUCTURE_DEFS: Record<BorderTerritoryStructureKind, BorderStructureDef> = {
  claimed_post: {
    kind: 'claimed_post',
    label: 'Zabrané hraniční území',
    goldCost: 0,
    maxGarrison: 8,
    dailyTaxGold: 85,
    dailyFoodYield: 3,
    shootsArrows: false,
    summary: 'Hraniční mezník s praporcem a menší posádkou. Lze přestavět na vesnici, strážní věž nebo pevnůstku.',
  },
  border_village: {
    kind: 'border_village',
    label: 'Pohraniční vesnice',
    goldCost: 650,
    maxGarrison: 12,
    dailyTaxGold: 215,
    dailyFoodYield: 9,
    shootsArrows: false,
    summary: 'Osada s chalupami a trhem. Generuje vysoké daně (+215 zl./den), potraviny (+9/den) a rozšiřuje limit armády.',
  },
  watchtower: {
    kind: 'watchtower',
    label: 'Kamenná strážní věž',
    goldCost: 550,
    maxGarrison: 10,
    dailyTaxGold: 115,
    dailyFoodYield: 2,
    shootsArrows: true,
    summary: 'Opevněná věž, která automaticky střílí šípy na nepřátele v dosahu a chrání posádku na hranici.',
  },
  fortified_garrison: {
    kind: 'fortified_garrison',
    label: 'Pohraniční pevnůstka',
    goldCost: 1100,
    maxGarrison: 16,
    dailyTaxGold: 165,
    dailyFoodYield: 4,
    shootsArrows: true,
    summary: 'Hradní brána se střílející věží a kasárnami (až 16 vojáků). Odemkne i verbování pokročilých jednotek.',
  },
};

export const INITIAL_BORDER_TERRITORIES: WorldBorderTerritory[] = [
  // Lumerie
  {
    id: 'bt_lum_west',
    name: 'Západní hláska Javorova',
    homeRealmId: 'lumeria',
    ownerId: 'lumeria',
    tx: 958,
    ty: 1022,
    radiusTiles: 16,
    structure: 'watchtower',
    structureHpPct: 100,
    garrisonCount: 5,
    maxGarrison: 10,
    dailyTaxGold: 115,
    dailyFoodYield: 2,
    description: 'Hraniční strážní věž Lumerie střežící západní cestu nedaleko Javorova.',
  },
  {
    id: 'bt_lum_east',
    name: 'Pohraniční víska Dubina',
    homeRealmId: 'lumeria',
    ownerId: 'lumeria',
    tx: 1115,
    ty: 940,
    radiusTiles: 18,
    structure: 'border_village',
    structureHpPct: 100,
    garrisonCount: 6,
    maxGarrison: 12,
    dailyTaxGold: 215,
    dailyFoodYield: 9,
    description: 'Úrodná pohraniční vesnice Lumerie s posádkou mezi Vesperhradem a východním pomezím.',
  },
  // Světlohrad
  {
    id: 'bt_svet_east',
    name: 'Východní věž Tichého plamene',
    homeRealmId: 'svetlohrad',
    ownerId: 'svetlohrad',
    tx: 535,
    ty: 1185,
    radiusTiles: 16,
    structure: 'watchtower',
    structureHpPct: 100,
    garrisonCount: 7,
    maxGarrison: 10,
    dailyTaxGold: 115,
    dailyFoodYield: 2,
    description: 'Předsunutá paladinská věž bránící východní přístup ke Světlohradu.',
  },
  {
    id: 'bt_svet_south',
    name: 'Světlohradská hraniční osada',
    homeRealmId: 'svetlohrad',
    ownerId: 'svetlohrad',
    tx: 520,
    ty: 1335,
    radiusTiles: 18,
    structure: 'border_village',
    structureHpPct: 100,
    garrisonCount: 8,
    maxGarrison: 12,
    dailyTaxGold: 215,
    dailyFoodYield: 9,
    description: 'Rolnická vesnice pod ochranou Světlohradu zásobující západní metropoli obilím a daněmi.',
  },
  // Vardonie
  {
    id: 'bt_vard_west',
    name: 'Kupecké mýto Vardonie',
    homeRealmId: 'vardonia',
    ownerId: 'vardonia',
    tx: 1365,
    ty: 810,
    radiusTiles: 18,
    structure: 'border_village',
    structureHpPct: 100,
    garrisonCount: 6,
    maxGarrison: 12,
    dailyTaxGold: 215,
    dailyFoodYield: 8,
    description: 'Obchodní vesnice a celnice na hranici mezi Lumerií a Markrabstvím Vardonie.',
  },
  {
    id: 'bt_vard_south',
    name: 'Jižní pevnůstka Vardonie',
    homeRealmId: 'vardonia',
    ownerId: 'vardonia',
    tx: 1520,
    ty: 885,
    radiusTiles: 18,
    structure: 'fortified_garrison',
    structureHpPct: 100,
    garrisonCount: 9,
    maxGarrison: 16,
    dailyTaxGold: 165,
    dailyFoodYield: 4,
    description: 'Silně opevněná hraniční pevnůstka zadržující nájezdy Černých rytířů z Eldervaru.',
  },
  // Horský svaz (Železné klany)
  {
    id: 'bt_iron_south',
    name: 'Průsmyková hláska Klanů',
    homeRealmId: 'iron_clans',
    ownerId: 'iron_clans',
    tx: 1140,
    ty: 585,
    radiusTiles: 16,
    structure: 'watchtower',
    structureHpPct: 100,
    garrisonCount: 6,
    maxGarrison: 10,
    dailyTaxGold: 115,
    dailyFoodYield: 2,
    description: 'Kamenná strážní věž střežící jižní horský průsmyk Železné Bašty.',
  },
  {
    id: 'bt_iron_east',
    name: 'Hornická osada Rudný Vrch',
    homeRealmId: 'iron_clans',
    ownerId: 'iron_clans',
    tx: 1245,
    ty: 545,
    radiusTiles: 18,
    structure: 'border_village',
    structureHpPct: 100,
    garrisonCount: 7,
    maxGarrison: 12,
    dailyTaxGold: 215,
    dailyFoodYield: 7,
    description: 'Horská hutnická vesnice Horského svazu s vlastní ozbrojenou stráží.',
  },
  // Svobodné kmeny Hvozdu
  {
    id: 'bt_free_north',
    name: 'Hraniční zásek Starého Hvozdu',
    homeRealmId: 'free_tribes',
    ownerId: 'free_tribes',
    tx: 815,
    ty: 1415,
    radiusTiles: 16,
    structure: 'claimed_post',
    structureHpPct: 100,
    garrisonCount: 5,
    maxGarrison: 8,
    dailyTaxGold: 85,
    dailyFoodYield: 5,
    description: 'Vykolíkované kmenové území s totemem a hlídkou lesních stopařů.',
  },
  {
    id: 'bt_free_west',
    name: 'Lesní osada Kořenov',
    homeRealmId: 'free_tribes',
    ownerId: 'free_tribes',
    tx: 695,
    ty: 1475,
    radiusTiles: 18,
    structure: 'border_village',
    structureHpPct: 100,
    garrisonCount: 6,
    maxGarrison: 12,
    dailyTaxGold: 185,
    dailyFoodYield: 9,
    description: 'Bylinkářská pohraniční osada Svobodných kmenů v hlubokém jižním hvozdu.',
  },
  // Eldervar
  {
    id: 'bt_eld_north',
    name: 'Černá pevnůstka Morholta',
    homeRealmId: 'eldervar',
    ownerId: 'eldervar',
    tx: 1535,
    ty: 1025,
    radiusTiles: 18,
    structure: 'fortified_garrison',
    structureHpPct: 100,
    garrisonCount: 10,
    maxGarrison: 16,
    dailyTaxGold: 165,
    dailyFoodYield: 4,
    description: 'Předsunutá černá pevnůstka Temného knížectví Eldervar na severní frontě.',
  },
  {
    id: 'bt_eld_west',
    name: 'Krvavá hláska Eldervaru',
    homeRealmId: 'eldervar',
    ownerId: 'eldervar',
    tx: 1485,
    ty: 1175,
    radiusTiles: 16,
    structure: 'watchtower',
    structureHpPct: 100,
    garrisonCount: 7,
    maxGarrison: 10,
    dailyTaxGold: 115,
    dailyFoodYield: 2,
    description: 'Věž lučištníků a kultistů střežící západní přístup k Černé Citadele.',
  },
  // Démoničtí vlci
  {
    id: 'bt_wolf_west',
    name: 'Zabrané loviště Tesáku',
    homeRealmId: 'demon_wolves',
    ownerId: 'demon_wolves',
    tx: 1185,
    ty: 1085,
    radiusTiles: 16,
    structure: 'claimed_post',
    structureHpPct: 100,
    garrisonCount: 6,
    maxGarrison: 8,
    dailyTaxGold: 85,
    dailyFoodYield: 5,
    description: 'Krvavými praporci označené pohraniční území, které si přivlastnily smečky Démonických vlků.',
  },
  {
    id: 'bt_wolf_south',
    name: 'Vlčí výspa Pomezí',
    homeRealmId: 'demon_wolves',
    ownerId: 'demon_wolves',
    tx: 1305,
    ty: 1195,
    radiusTiles: 16,
    structure: 'watchtower',
    structureHpPct: 100,
    garrisonCount: 6,
    maxGarrison: 10,
    dailyTaxGold: 115,
    dailyFoodYield: 3,
    description: 'Opevněná hlídka na jižním okraji Krvavého Doupěte Pomezí.',
  },
  // Pakt Stínů
  {
    id: 'bt_shad_north',
    name: 'Stínová věž Soumraku',
    homeRealmId: 'shadow_pact',
    ownerId: 'shadow_pact',
    tx: 1595,
    ty: 1415,
    radiusTiles: 16,
    structure: 'watchtower',
    structureHpPct: 100,
    garrisonCount: 7,
    maxGarrison: 10,
    dailyTaxGold: 115,
    dailyFoodYield: 2,
    description: 'Nekromantská strážní věž Paktu Stínů ostřelující vetřelce na severní hranici.',
  },
  {
    id: 'bt_shad_west',
    name: 'Opevněná krypta Přítmí',
    homeRealmId: 'shadow_pact',
    ownerId: 'shadow_pact',
    tx: 1515,
    ty: 1505,
    radiusTiles: 18,
    structure: 'fortified_garrison',
    structureHpPct: 100,
    garrisonCount: 11,
    maxGarrison: 16,
    dailyTaxGold: 165,
    dailyFoodYield: 4,
    description: 'Pohraniční pevnůstka kostlivých strážců chránící přístup k Nekropoli Přítmí.',
  },
  // Kostlivcovo království
  {
    id: 'bt_bone_village',
    name: 'Kostěná víska Popelov',
    homeRealmId: 'bone_dominion',
    ownerId: 'bone_dominion',
    tx: 1235,
    ty: 1625,
    radiusTiles: 18,
    structure: 'border_village',
    structureHpPct: 100,
    garrisonCount: 8,
    maxGarrison: 12,
    dailyTaxGold: 195,
    dailyFoodYield: 6,
    description: 'Malá osada kostlivých válečníků a sběračů kostí na západní hranici Kostlivcova království.',
  },
  {
    id: 'bt_bone_tower',
    name: 'Hláska Lebek',
    homeRealmId: 'bone_dominion',
    ownerId: 'bone_dominion',
    tx: 1425,
    ty: 1605,
    radiusTiles: 16,
    structure: 'watchtower',
    structureHpPct: 100,
    garrisonCount: 8,
    maxGarrison: 10,
    dailyTaxGold: 125,
    dailyFoodYield: 2,
    description: 'Kostěná strážní věž lučištníků hlídající cestu mezi Kostěným Hrádkem a Nekropolí Přítmí.',
  },
  // Podzemní království
  {
    id: 'bt_under_village',
    name: 'Jeskynní osada Křišťálov',
    homeRealmId: 'underdeep_realm',
    ownerId: 'underdeep_realm',
    tx: 745,
    ty: 675,
    radiusTiles: 18,
    structure: 'border_village',
    structureHpPct: 100,
    garrisonCount: 8,
    maxGarrison: 12,
    dailyTaxGold: 225,
    dailyFoodYield: 8,
    description: 'Malá podzemní těžební osada u vstupu do hlubinných šachet Podzemního království.',
  },
  {
    id: 'bt_under_fort',
    name: 'Šachtová strážnice Hlubiny',
    homeRealmId: 'underdeep_realm',
    ownerId: 'underdeep_realm',
    tx: 555,
    ty: 715,
    radiusTiles: 18,
    structure: 'fortified_garrison',
    structureHpPct: 100,
    garrisonCount: 10,
    maxGarrison: 16,
    dailyTaxGold: 185,
    dailyFoodYield: 4,
    description: 'Kamenná hlubinná pevnůstka chránící jižní sestup do Podzemního království.',
  },
  // === 6 ZAMOŘENÝCH ÚZEMÍ NESTVŮR (Vyčisti nestvůry -> Obsaď -> Postav vesnici/věž/pevnůstku!) ===
  {
    id: 'bt_mon_wolf_gulch',
    name: 'Zamořená víska Vlčí Rokle',
    homeRealmId: 'lumeria',
    ownerId: 'monsters',
    monsterLairKind: 'beasts',
    monsterBossName: 'Alfa Krvavý Dráp',
    tx: 840,
    ty: 1090,
    radiusTiles: 18,
    structure: 'claimed_post',
    structureHpPct: 55,
    garrisonCount: 8,
    maxGarrison: 12,
    dailyTaxGold: 130,
    dailyFoodYield: 6,
    description: 'Opuštěná vesnice zamořená divokými šelmami. Zlikviduj nestvůry, zaber území a vybuduj zde vlastní vesnici nebo věž!',
  },
  {
    id: 'bt_mon_bone_mire',
    name: 'Doupě Kostlivých nájezdníků',
    homeRealmId: 'bone_dominion',
    ownerId: 'monsters',
    monsterLairKind: 'undead',
    monsterBossName: 'Kostěný náčelník Vrak',
    tx: 1065,
    ty: 1385,
    radiusTiles: 18,
    structure: 'claimed_post',
    structureHpPct: 50,
    garrisonCount: 9,
    maxGarrison: 12,
    dailyTaxGold: 145,
    dailyFoodYield: 5,
    description: 'Zničená osada obsazená hordou kostlivců. Po vyčištění nestvůr můžeš místo ovládnout a opevnit vlastní posádkou.',
  },
  {
    id: 'bt_mon_goblin_pass',
    name: 'Zřícenina Mlžného Hrádku',
    homeRealmId: 'iron_clans',
    ownerId: 'monsters',
    monsterLairKind: 'goblins',
    monsterBossName: 'Skřetí náčelník Grizlak',
    tx: 935,
    ty: 695,
    radiusTiles: 18,
    structure: 'claimed_post',
    structureHpPct: 55,
    garrisonCount: 8,
    maxGarrison: 12,
    dailyTaxGold: 140,
    dailyFoodYield: 5,
    description: 'Strategický hrádek v severních pahorcích ovládaný skřetí hordou. Vyčisti jej a postav zde strážní věž nebo vesnici!',
  },
  {
    id: 'bt_mon_blood_ford',
    name: 'Spálená osada Krvavý Brod',
    homeRealmId: 'eldervar',
    ownerId: 'monsters',
    monsterLairKind: 'demons',
    monsterBossName: 'Démonický ničitel Xaroth',
    tx: 1355,
    ty: 1015,
    radiusTiles: 18,
    structure: 'claimed_post',
    structureHpPct: 45,
    garrisonCount: 10,
    maxGarrison: 16,
    dailyTaxGold: 165,
    dailyFoodYield: 5,
    description: 'Vypálený brod před hranicí Eldervaru plný pekelných běsů. Ideální předsunutá základna pro tažení proti Temnému knížectví.',
  },
  {
    id: 'bt_mon_cavern_rift',
    name: 'Podzemní průrva Hlubiny',
    homeRealmId: 'underdeep_realm',
    ownerId: 'monsters',
    monsterLairKind: 'demons',
    monsterBossName: 'Křišťálový netvor Krag',
    tx: 760,
    ty: 825,
    radiusTiles: 18,
    structure: 'claimed_post',
    structureHpPct: 50,
    garrisonCount: 9,
    maxGarrison: 14,
    dailyTaxGold: 160,
    dailyFoodYield: 4,
    description: 'Temná skalní průrva mezi Lumerií a Podzemním královstvím. Znič nestvůry a získej bohaté naleziště pod svou korunu!',
  },
  {
    id: 'bt_mon_ashen_ruin',
    name: 'Popelavá víska u Hvozdu',
    homeRealmId: 'free_tribes',
    ownerId: 'monsters',
    monsterLairKind: 'undead',
    monsterBossName: 'Přízrak Popela Morvath',
    tx: 970,
    ty: 1555,
    radiusTiles: 18,
    structure: 'claimed_post',
    structureHpPct: 50,
    garrisonCount: 9,
    maxGarrison: 12,
    dailyTaxGold: 150,
    dailyFoodYield: 7,
    description: 'Starobylá jižní víska ovládaná nemrtvými a běsy. Vyčisti ji a vybuduj kvetoucí pohraniční vesnici!',
  },
];

export function createInitialBorderTerritories(): WorldBorderTerritory[] {
  return INITIAL_BORDER_TERRITORIES.map((bt) => ({ ...bt }));
}

/** Chapter 39.1: Exact 7-tier Personal Karma classification (-100 to +100). */
export function getKarmaTitleMeta(karmaInput = 0): {
  title: string;
  color: string;
  summary: string;
} {
  const k = Math.max(-100, Math.min(100, Math.round(karmaInput)));
  if (k >= 76) {
    return {
      title: 'Legendární dobrodinec',
      color: '#34d399',
      summary: 'Nejvyšší přízeň civilizovaných říší, slevy u spojenců a podpora Řádu Tichého plamene.',
    };
  }
  if (k >= 51) {
    return {
      title: 'Uznávaný ochránce',
      color: '#4ade80',
      summary: 'Spojenci Světla ti důvěřují a nabízejí vojenské dohody. Temné frakce tě odmítají.',
    };
  }
  if (k >= 21) {
    return {
      title: 'Čestný dobrodruh',
      color: '#38bdf8',
      summary: 'Dobrá pověst v městech Lumerie, Světlohradu i Vardonie. Porušení aliance má těžké následky.',
    };
  }
  if (k >= -20) {
    return {
      title: 'Neutrální',
      color: '#fbbf24',
      summary: 'Vyvážená osobní morálka. Vztahy s jednotlivými frakcemi formuješ čistě diplomacií a činy.',
    };
  }
  if (k >= -50) {
    return {
      title: 'Podezřelý',
      color: '#fb923c',
      summary: 'Stráže dobrých království tě sledují s nedůvěrou; otevírají se první kontakty se Stínovým trhem.',
    };
  }
  if (k >= -75) {
    return {
      title: 'Temný ničitel',
      color: '#f43f5e',
      summary: 'Zlé frakce s dobrou reputací tě tolerují a obchodují s tebou. Dobrá království chystají obranu.',
    };
  }
  return {
    title: 'Pán zkázy',
    color: '#e879f9',
    summary: 'Obávaný temný vládce. Spřátelené síly Hlubiny ti mohou pomoci v boji a můžeš verbovat Temnou legii.',
  };
}

/** Chapter 39.3: Exact 7-tier Diplomatic Relation classification (-100 to +100). */
export function getDiplomaticRelationMeta(relInput = 0): {
  label: string;
  color: string;
  isWar: boolean;
  isHostile: boolean;
  isAllied: boolean;
} {
  const r = Math.max(-100, Math.min(100, Math.round(relInput)));
  if (r >= 80) return { label: 'Pevné spojenectví', color: '#34d399', isWar: false, isHostile: false, isAllied: true };
  if (r >= 40) return { label: 'Přátelské vztahy', color: '#4ade80', isWar: false, isHostile: false, isAllied: false };
  if (r >= 10) return { label: 'Dobré vztahy', color: '#38bdf8', isWar: false, isHostile: false, isAllied: false };
  if (r >= -9) return { label: 'Neutrální vztah', color: '#fbbf24', isWar: false, isHostile: false, isAllied: false };
  if (r >= -39) return { label: 'Napětí', color: '#fb923c', isWar: false, isHostile: false, isAllied: false };
  if (r >= -79) return { label: 'Nepřátelství', color: '#f87171', isWar: false, isHostile: true, isAllied: false };
  return { label: 'Válečný konflikt', color: '#ef4444', isWar: true, isHostile: true, isAllied: false };
}

/** Chapter 43: Exact 5-tier Building Damage state & efficiency multiplier. */
export function getBuildingDamageMeta(healthPctInput = 100): {
  healthPct: number;
  label: string;
  color: string;
  efficiencyMult: number;
  isDamaged: boolean;
  isDestroyed: boolean;
} {
  const hp = Math.max(0, Math.min(100, Math.round(healthPctInput)));
  if (hp >= 75) {
    return { healthPct: hp, label: 'V pořádku', color: '#34d399', efficiencyMult: 1, isDamaged: false, isDestroyed: false };
  }
  if (hp >= 50) {
    return { healthPct: hp, label: 'Poškozená', color: '#fbbf24', efficiencyMult: 0.75, isDamaged: true, isDestroyed: false };
  }
  if (hp >= 25) {
    return { healthPct: hp, label: 'Těžce poškozená', color: '#fb923c', efficiencyMult: 0.45, isDamaged: true, isDestroyed: false };
  }
  if (hp >= 1) {
    return { healthPct: hp, label: 'Kritický stav', color: '#f43f5e', efficiencyMult: 0.2, isDamaged: true, isDestroyed: false };
  }
  return { healthPct: 0, label: 'Zničená', color: '#94a3b8', efficiencyMult: 0, isDamaged: true, isDestroyed: true };
}

export function makePairKey(a: DiplomaticActorId, b: DiplomaticActorId): string {
  return a < b ? `${a}__${b}` : `${b}__${a}`;
}

function getTotalPolitySoldiers(rt: WorldPolityRuntime): number {
  return Math.max(0, rt.mainArmy + rt.garrison + rt.borderPatrols + rt.scouts + rt.reserves);
}

export function getPolityTotalTroops(politics: WorldPoliticsState, id: KingdomRealmId): number {
  const rt = politics.polities[id];
  return rt ? getTotalPolitySoldiers(rt) : 0;
}

export function getPolityMilitaryPower(politics: WorldPoliticsState, id: KingdomRealmId): number {
  const rt = politics.polities[id];
  const meta = POLITY_META[id];
  if (!rt || !meta) return 0;
  const troops = getTotalPolitySoldiers(rt);
  const infra = getForeignRealmInfrastructureEffects(politics, id);
  const integrityMult = 0.65 + (rt.cityIntegrityPct / 100) * 0.35;
  const supplyMult = 0.75 + (rt.foodSupply / 100) * 0.25;
  const effTier = Math.max(1, meta.unitTier - (infra.forgeDestroyed ? 1 : 0));
  return Math.round(troops * (0.85 + effTier * 0.22) * integrityMult * supplyMult);
}

export function getPlayerMilitaryPower(player: PlayerState): {
  garrisonSoldiers: number;
  activePersonalTroops: number;
  totalSoldiers: number;
  militaryScore: number;
} {
  const k = player.ownKingdom;
  const built = k?.owned ? k.buildings ?? [] : [];
  let baseFortGarrison = k?.owned ? 8 : 0;
  for (const bId of built) {
    const hp = k?.buildingHealth?.[bId] ?? 100;
    const eff = getBuildingDamageMeta(hp).efficiencyMult;
    if (bId === 'keep') baseFortGarrison += Math.round(12 * eff);
    else if (bId === 'barracks') baseFortGarrison += Math.round(14 * eff);
    else if (bId === 'walls') baseFortGarrison += Math.round(10 * eff);
    else if (bId === 'watchtower_w' || bId === 'watchtower_e') baseFortGarrison += Math.round(6 * eff);
    else if (bId === 'mage_tower') baseFortGarrison += Math.round(6 * eff);
  }

  const sov = ensureSovereignArmy(player);
  const sovTotal = getTotalOwnedSoldiers(sov);
  const sovGarrison =
    sov.postAllocations.castle_defense +
    sov.postAllocations.border_patrols +
    Math.round(sov.postAllocations.reserve * 0.5);
  const sovPersonal = sov.postAllocations.personal_army;

  const knights = (player.hiredKnights ?? []).filter((x) => x.active).length;
  const evilUnits = (player.evilArmy ?? []).length;

  const garrisonSoldiers = baseFortGarrison + sovGarrison;
  const activePersonalTroops = sovPersonal + knights + evilUnits;
  const totalSoldiers = baseFortGarrison + sovTotal + knights + evilUnits;

  const heroScore = Math.round(player.level * 2.2);
  const sovPower =
    computeArmyPostPower(player, 'castle_defense') * 0.08 +
    computeArmyPostPower(player, 'personal_army') * 0.11 +
    sovTotal * 2.4;
  const militaryScore = Math.round(
    heroScore + baseFortGarrison * 2.0 + (knights * 3 + evilUnits * 4) * 3.0 + sovPower
  );
  return {
    garrisonSoldiers,
    activePersonalTroops,
    totalSoldiers,
    militaryScore,
  };
}

export function getWorldPowerScale(worldIndex = 0): number {
  if (worldIndex >= 2) return 10;
  if (worldIndex === 1) return 5;
  return 1;
}

export function createInitialWorldPolitics(playTimeSec = 0, worldIndex = 0): WorldPoliticsState {
  const wm = getWorldPowerScale(worldIndex);
  const scalePol = (p: WorldPolityRuntime): WorldPolityRuntime => ({
    ...p,
    mainArmy: Math.round(p.mainArmy * wm),
    garrison: Math.round(p.garrison * wm),
    borderPatrols: Math.round(p.borderPatrols * wm),
    scouts: Math.round(p.scouts * wm),
    reserves: Math.round(p.reserves * wm),
    treasuryGold: Math.round(p.treasuryGold * wm),
  });

  const polities: Record<KingdomRealmId, WorldPolityRuntime> = {
    lumeria: scalePol({
      id: 'lumeria',
      mainArmy: 78,
      garrison: 62,
      borderPatrols: 28,
      scouts: 12,
      reserves: 24,
      treasuryGold: 22500,
      foodSupply: 88,
      cityIntegrityPct: 100,
      controlledOutposts: 5,
    }),
    svetlohrad: scalePol({
      id: 'svetlohrad',
      mainArmy: 104,
      garrison: 88,
      borderPatrols: 32,
      scouts: 14,
      reserves: 34,
      treasuryGold: 32000,
      foodSupply: 94,
      cityIntegrityPct: 100,
      controlledOutposts: 6,
    }),
    vardonia: scalePol({
      id: 'vardonia',
      mainArmy: 62,
      garrison: 48,
      borderPatrols: 24,
      scouts: 10,
      reserves: 20,
      treasuryGold: 16400,
      foodSupply: 84,
      cityIntegrityPct: 96,
      controlledOutposts: 4,
    }),
    iron_clans: scalePol({
      id: 'iron_clans',
      mainArmy: 48,
      garrison: 52,
      borderPatrols: 18,
      scouts: 8,
      reserves: 18,
      treasuryGold: 17200,
      foodSupply: 82,
      cityIntegrityPct: 100,
      controlledOutposts: 3,
    }),
    free_tribes: scalePol({
      id: 'free_tribes',
      mainArmy: 36,
      garrison: 38,
      borderPatrols: 20,
      scouts: 12,
      reserves: 14,
      treasuryGold: 7800,
      foodSupply: 90,
      cityIntegrityPct: 100,
      controlledOutposts: 3,
    }),
    underdeep_realm: scalePol({
      id: 'underdeep_realm',
      mainArmy: 44,
      garrison: 54,
      borderPatrols: 18,
      scouts: 8,
      reserves: 18,
      treasuryGold: 19400,
      foodSupply: 86,
      cityIntegrityPct: 100,
      controlledOutposts: 3,
    }),
    eldervar: scalePol({
      id: 'eldervar',
      mainArmy: 96,
      garrison: 82,
      borderPatrols: 28,
      scouts: 12,
      reserves: 28,
      treasuryGold: 24500,
      foodSupply: 82,
      cityIntegrityPct: 96,
      controlledOutposts: 4,
    }),
    demon_wolves: scalePol({
      id: 'demon_wolves',
      mainArmy: 56,
      garrison: 36,
      borderPatrols: 26,
      scouts: 14,
      reserves: 18,
      treasuryGold: 7400,
      foodSupply: 85,
      cityIntegrityPct: 100,
      controlledOutposts: 3,
    }),
    shadow_pact: scalePol({
      id: 'shadow_pact',
      mainArmy: 88,
      garrison: 74,
      borderPatrols: 26,
      scouts: 12,
      reserves: 28,
      treasuryGold: 23800,
      foodSupply: 92,
      cityIntegrityPct: 98,
      controlledOutposts: 4,
    }),
    bone_dominion: scalePol({
      id: 'bone_dominion',
      mainArmy: 46,
      garrison: 42,
      borderPatrols: 20,
      scouts: 10,
      reserves: 16,
      treasuryGold: 9600,
      foodSupply: 95,
      cityIntegrityPct: 97,
      controlledOutposts: 3,
    }),
  };

  const relations: Record<string, number> = {};
  const treaties: Record<string, DiplomaticTreatyType> = {};

  const setInit = (a: DiplomaticActorId, b: DiplomaticActorId, rel: number, treaty: DiplomaticTreatyType = 'peace') => {
    const key = makePairKey(a, b);
    relations[key] = rel;
    treaties[key] = treaty;
  };

  // Good kingdoms: strong cooperation & mutual defense
  setInit('lumeria', 'svetlohrad', 86, 'alliance');
  setInit('lumeria', 'vardonia', 68, 'alliance');
  setInit('svetlohrad', 'vardonia', 64, 'trade');

  // Neutral factions: independent safe territories (#38B)
  for (const nId of ['iron_clans', 'free_tribes', 'underdeep_realm'] as KingdomRealmId[]) {
    for (const oId of ALL_POLITY_IDS) {
      if (nId === oId) continue;
      setInit(
        nId,
        oId,
        nId === 'iron_clans' && oId === 'underdeep_realm'
          ? 42
          : nId === 'iron_clans' && oId === 'vardonia'
            ? 14
            : 0,
        'peace'
      );
    }
  }

  // Evil factions: Ancient Pact of the Deep (#38C — no wars among them, mutual aid)
  setInit('eldervar', 'demon_wolves', 85, 'alliance');
  setInit('eldervar', 'shadow_pact', 88, 'alliance');
  setInit('demon_wolves', 'shadow_pact', 84, 'alliance');
  setInit('bone_dominion', 'shadow_pact', 86, 'alliance');
  setInit('bone_dominion', 'eldervar', 78, 'alliance');
  setInit('bone_dominion', 'demon_wolves', 72, 'trade');

  // Good vs Evil conflicts
  setInit('lumeria', 'eldervar', -88, 'war');
  setInit('vardonia', 'eldervar', -86, 'war');
  setInit('lumeria', 'demon_wolves', -72, 'war');
  setInit('lumeria', 'shadow_pact', -84, 'war');
  setInit('lumeria', 'bone_dominion', -74, 'war');
  setInit('svetlohrad', 'shadow_pact', -92, 'war');
  setInit('svetlohrad', 'eldervar', -82, 'war');
  setInit('svetlohrad', 'bone_dominion', -76, 'peace');
  setInit('svetlohrad', 'demon_wolves', -64, 'peace');
  setInit('vardonia', 'shadow_pact', -74, 'peace');
  setInit('vardonia', 'demon_wolves', -58, 'peace');
  setInit('vardonia', 'bone_dominion', -66, 'peace');

  // Player kingdom default diplomatic baselines
  setInit('player_kingdom', 'lumeria', 18, 'peace');
  setInit('player_kingdom', 'svetlohrad', 8, 'peace');
  setInit('player_kingdom', 'vardonia', 12, 'peace');
  setInit('player_kingdom', 'iron_clans', 5, 'peace');
  setInit('player_kingdom', 'free_tribes', 5, 'peace');
  setInit('player_kingdom', 'underdeep_realm', 5, 'peace');
  setInit('player_kingdom', 'eldervar', -25, 'peace');
  setInit('player_kingdom', 'demon_wolves', -15, 'peace');
  setInit('player_kingdom', 'shadow_pact', -20, 'peace');
  setInit('player_kingdom', 'bone_dominion', -20, 'peace');

  const expeditions: WorldExpedition[] = [
    {
      id: 'exp_init_lum_patrol',
      ownerId: 'lumeria',
      targetRealmId: 'monsters',
      goal: 'clear_monsters',
      label: 'Severní lesní hlídka Lumerie',
      commanderName: 'Setník Marek z Javorova',
      troops: 14,
      initialTroops: 14,
      unitTier: 3,
      fromTx: 1000,
      fromTy: 1000,
      toTx: 945,
      toTy: 930,
      currentTx: 975,
      currentTy: 968,
      progress: 0.45,
      status: 'marching',
      createdAtPlaySec: playTimeSec,
    },
    {
      id: 'exp_init_eld_vard',
      ownerId: 'eldervar',
      targetRealmId: 'vardonia',
      goal: 'raid_kingdom',
      label: 'Úderný šik Černých rytířů Eldervaru',
      commanderName: 'Černý rytíř Morholt',
      troops: 22,
      initialTroops: 22,
      unitTier: 4,
      fromTx: 1615,
      fromTy: 1140,
      toTx: 1495,
      toTy: 810,
      currentTx: 1565,
      currentTy: 995,
      progress: 0.42,
      status: 'marching',
      createdAtPlaySec: playTimeSec,
    },
    {
      id: 'exp_init_svet_patrol',
      ownerId: 'svetlohrad',
      targetRealmId: 'monsters',
      goal: 'border_patrol',
      label: 'Paladinská patrola Světlohradu',
      commanderName: 'Paladin Aurel',
      troops: 16,
      initialTroops: 16,
      unitTier: 5,
      fromTx: 470,
      fromTy: 1220,
      toTx: 660,
      toTy: 1175,
      currentTx: 558,
      currentTy: 1198,
      progress: 0.46,
      status: 'marching',
      createdAtPlaySec: playTimeSec,
    },
    {
      id: 'exp_init_vard_patrol',
      ownerId: 'vardonia',
      targetRealmId: 'eldervar',
      goal: 'raid_kingdom',
      label: 'Markraběcí jízdní oddíl Vardonie',
      commanderName: 'Hejtman Vavřinec',
      troops: 18,
      initialTroops: 18,
      unitTier: 3,
      fromTx: 1475,
      fromTy: 745,
      toTx: 1555,
      toTy: 985,
      currentTx: 1506,
      currentTy: 838,
      progress: 0.38,
      status: 'marching',
      createdAtPlaySec: playTimeSec,
    },
    {
      id: 'exp_init_wolves_raid',
      ownerId: 'demon_wolves',
      targetRealmId: 'lumeria',
      goal: 'raid_kingdom',
      label: 'Lovci smečky Démonických vlků',
      commanderName: 'Krvavý tesák Gorak',
      troops: 16,
      initialTroops: 16,
      unitTier: 3,
      fromTx: 1245,
      fromTy: 1130,
      toTx: 1065,
      toTy: 955,
      currentTx: 1185,
      currentTy: 1072,
      progress: 0.33,
      status: 'marching',
      createdAtPlaySec: playTimeSec,
    },
    {
      id: 'exp_init_iron_guard',
      ownerId: 'iron_clans',
      targetRealmId: 'monsters',
      goal: 'border_patrol',
      label: 'Kladivová stráž Horského svazu',
      commanderName: 'Kovář-strážce Borin',
      troops: 12,
      initialTroops: 12,
      unitTier: 4,
      fromTx: 1145,
      fromTy: 465,
      toTx: 1110,
      toTy: 615,
      currentTx: 1130,
      currentTy: 530,
      progress: 0.43,
      status: 'marching',
      createdAtPlaySec: playTimeSec,
    },
    {
      id: 'exp_init_shadow_march',
      ownerId: 'shadow_pact',
      targetRealmId: 'svetlohrad',
      goal: 'raid_kingdom',
      label: 'Stínový průzkum Nekropole',
      commanderName: 'Temný mág Malphas',
      troops: 18,
      initialTroops: 18,
      unitTier: 5,
      fromTx: 1640,
      fromTy: 1560,
      toTx: 1020,
      toTy: 1365,
      currentTx: 1445,
      currentTy: 1498,
      progress: 0.31,
      status: 'marching',
      createdAtPlaySec: playTimeSec,
    },
  ];

  const fieldBattles: WorldFieldBattle[] = createDefaultFieldBattles(playTimeSec);

  const news: WorldNewsEntry[] = [
    {
      id: 'wn_init_1',
      category: 'diplomacy',
      headline: 'Vesperhrad a Světlohrad stvrdily Pevné spojenectví Světla',
      detail:
        'Nejvyšší král Aldemar III. a Velekrál Aurelius IV. obnovili obranný pakt na ochranu obchodních cest před vpády z Přítmí.',
      worldDay: 1,
      timeText: '09:00',
      playTimeSec: 0,
      involvedRealms: ['lumeria', 'svetlohrad'],
    },
    {
      id: 'wn_init_2',
      category: 'battle',
      headline: 'Eldervar vyslal vojenskou výpravu k hranicím Vardonie',
      detail:
        'Černý rytíř Morholt vyrazil v čele 24 obrněnců z Černé Citadely směrem k pohraničním pevnostem Markrabství Vardonie.',
      worldDay: 1,
      timeText: '09:15',
      playTimeSec: 0,
      involvedRealms: ['eldervar', 'vardonia'],
    },
    {
      id: 'wn_init_3',
      category: 'monsters',
      headline: 'Lumerie vyslala lesní hlídku k Borovému Dvoru',
      detail:
        'Setník Marek vede 14 královských strážců vyčistit lesní stezky mezi Javorovem a Borovým Dvorem od divokých monster.',
      worldDay: 1,
      timeText: '09:30',
      playTimeSec: 0,
      involvedRealms: ['lumeria'],
    },
  ];

  const foreignBuildings = createInitialForeignBuildings();
  const caravans: WorldSupplyCaravan[] = [
    {
      id: 'car_init_lum_svet',
      ownerId: 'lumeria',
      targetId: 'svetlohrad',
      label: 'Královská zásobovací kolona Lumerie → Světlohrad',
      fromTx: 1045,
      fromTy: 885,
      toTx: 320,
      toTy: 1220,
      currentTx: 790,
      currentTy: 1002,
      progress: 0.35,
      goldCargo: 520,
      foodCargo: 26,
      escortTroops: 8,
      hp: 420,
      maxHp: 420,
    },
    {
      id: 'car_init_vard_lum',
      ownerId: 'vardonia',
      targetId: 'lumeria',
      label: 'Kupecká kolona Vardonie → Vesperhrad',
      fromTx: 1475,
      fromTy: 745,
      toTx: 1045,
      toTy: 885,
      currentTx: 1280,
      currentTy: 808,
      progress: 0.45,
      goldCargo: 460,
      foodCargo: 22,
      escortTroops: 7,
      hp: 380,
      maxHp: 380,
    },
  ];

  return {
    initialized: true,
    lastSimPlaySec: playTimeSec,
    relations,
    treaties,
    polities,
    expeditions,
    news,
    activePlayerSiege: null,
    shortTermAggroUntilSec: {},
    foreignBuildings,
    activeForeignSiege: null,
    occupiedCities: {},
    caravans,
    borderTerritories: createInitialBorderTerritories(),
    fieldBattles,
    deployedFieldGarrisons: [],
    lastTaxPayoutPlaySec: playTimeSec,
    totalEmpireTaxesEarned: 0,
  };
}

function createDefaultFieldBattles(playTimeSec: number): WorldFieldBattle[] {
  const p1 = snapPoliticsTileToOpenGround(1135, 1030, 28);
  return [
    {
      id: `fb_init_lum_wolves`,
      title: 'Střet na Krvavém pomezí',
      locationLabel: 'Cesta jihovýchodně od Javorova',
      tx: p1.tx,
      ty: p1.ty,
      sideAId: 'lumeria',
      sideATroops: 34,
      sideAInitial: 36,
      sideBId: 'demon_wolves',
      sideBTroops: 32,
      sideBInitial: 36,
      startedAtPlaySec: playTimeSec,
      lastSkirmishPlaySec: playTimeSec,
    },
  ];
}

export const REBELLION_IMMUNITY_DAYS = 20;

export interface CityGovernorDef {
  id: CityGovernorId;
  name: string;
  roleTitle: string;
  autoMinGarrison: number;
  taxMult: number;
  miningMult: number;
  defenseMult: number;
  unrestDeltaPerTick: number;
  prosperityDeltaPerTick: number;
  popDeltaPerTick: number;
  prosText: string;
  consText: string;
}

export const CITY_GOVERNOR_DEFS: Record<CityGovernorId, CityGovernorDef> = {
  direct_king: {
    id: 'direct_king',
    name: 'Přímá vláda krále (Ty osobně)',
    roleTitle: 'Vládce na trůnu',
    autoMinGarrison: 0,
    taxMult: 1.0,
    miningMult: 1.0,
    defenseMult: 1.0,
    unrestDeltaPerTick: 0,
    prosperityDeltaPerTick: 1,
    popDeltaPerTick: 4,
    prosText: 'Plné daně (100 %) i těžba, žádné provize zástupci, okamžitá loajalita +100 %.',
    consText: 'Nenakupuje posádku automaticky — vojsko a rozvoj musíš hlídat sám.',
  },
  marshal: {
    id: 'marshal',
    name: 'Maršál Valerian',
    roleTitle: 'Zástupce · Vojenský místodržící',
    autoMinGarrison: 15,
    taxMult: 0.8,
    miningMult: 0.95,
    defenseMult: 1.25,
    unrestDeltaPerTick: -4,
    prosperityDeltaPerTick: 0,
    popDeltaPerTick: -4,
    prosText: 'Sám nakupuje vojsko (drží min. 15 vojáků), +25 % síla obrany města, -4 neklid.',
    consText: '-20 % daňové příjmy (jdou na žold a zbroj), pomalejší růst obyvatelstva.',
  },
  treasurer: {
    id: 'treasurer',
    name: 'Kancléřka Isolde',
    roleTitle: 'Zástupkyně · Hospodářská správkyně',
    autoMinGarrison: 15,
    taxMult: 1.35,
    miningMult: 1.35,
    defenseMult: 0.85,
    unrestDeltaPerTick: 3,
    prosperityDeltaPerTick: 2,
    popDeltaPerTick: 4,
    prosText: '+35 % daně a těžba surovin, sama udržuje min. 15 strážných a +2 prosperitu.',
    consText: '+3 neklid z přísného výběru daní, -15 % obrana při přímém obléhání.',
  },
  steward: {
    id: 'steward',
    name: 'Správce Bořivoj',
    roleTitle: 'Zástupce · Lidový regent',
    autoMinGarrison: 15,
    taxMult: 0.75,
    miningMult: 0.9,
    defenseMult: 1.0,
    unrestDeltaPerTick: -8,
    prosperityDeltaPerTick: 6,
    popDeltaPerTick: 24,
    prosText: '-8 neklid, +6 prosperita, rychlý růst lidu (+24) a sám hlídá min. 15 vojáků.',
    consText: '-25 % daňových výnosů (investuje peníze zpět do spokojenosti poddaných).',
  },
};

export const CITY_GOVERNOR_LIST: CityGovernorDef[] = [
  CITY_GOVERNOR_DEFS.direct_king,
  CITY_GOVERNOR_DEFS.marshal,
  CITY_GOVERNOR_DEFS.treasurer,
  CITY_GOVERNOR_DEFS.steward,
];

/** True when a kingdom is conquered or occupied under the player's own crown (province, not a foreign state!). */
export function isPlayerOwnedRealm(pol: WorldPoliticsState, realmId: KingdomRealmId): boolean {
  return Boolean(
    pol.polities[realmId]?.conqueredBy === 'player_kingdom' || pol.occupiedCities?.[realmId]
  );
}

/** Returns the sovereign overlord ID of a realm ('player_kingdom' if player-owned, AI overlord if conquered by AI, else itself). */
export function getRealmSovereignId(pol: WorldPoliticsState, realmId: KingdomRealmId): DiplomaticActorId {
  if (isPlayerOwnedRealm(pol, realmId)) return 'player_kingdom';
  const overlord = pol.polities[realmId]?.conqueredBy;
  if (overlord && overlord !== realmId) {
    return overlord;
  }
  return realmId;
}

/** True if two realms belong to the SAME crown (both player-owned, or overlord+vassal, or vassals of the same AI empire). */
export function areRealmsUnderSameCrown(
  pol: WorldPoliticsState,
  a: KingdomRealmId,
  b: KingdomRealmId
): boolean {
  if (a === b) return true;
  return getRealmSovereignId(pol, a) === getRealmSovereignId(pol, b);
}

/** Returns how many kingdoms the given AI overlord currently controls (including itself). */
export function getAiEmpireRealmIds(pol: WorldPoliticsState, overlordId: KingdomRealmId): KingdomRealmId[] {
  const list: KingdomRealmId[] = [];
  if (!isPlayerOwnedRealm(pol, overlordId) && !pol.polities[overlordId]?.conqueredBy) {
    list.push(overlordId);
  }
  for (const rId of ALL_POLITY_IDS) {
    if (rId !== overlordId && !isPlayerOwnedRealm(pol, rId) && pol.polities[rId]?.conqueredBy === overlordId) {
      list.push(rId);
    }
  }
  return list;
}

/** Sequential world unlocking: World 0 always open; World 1 opens after conquering ALL kingdoms in World 0; World 2 after World 1. */
export function isWorldUnlocked(player: PlayerState, targetWorldIndex: number): boolean {
  if (targetWorldIndex <= 0) return true;
  const conquered = player.conqueredWorldIndices ?? [];
  return conquered.includes(targetWorldIndex - 1);
}

/** Returns conquered / total kingdoms count for a given worldIndex. */
export function getWorldConquestProgress(
  player: PlayerState,
  worldIndex?: number
): { conquered: number; total: number; allConquered: boolean } {
  const curIdx = player.worldIndex ?? 0;
  const targetIdx = worldIndex ?? curIdx;
  const total = ALL_POLITY_IDS.length;
  if ((player.conqueredWorldIndices ?? []).includes(targetIdx)) {
    return { conquered: total, total, allConquered: true };
  }
  const pol =
    targetIdx === curIdx
      ? player.worldPolitics
      : player.worldPoliticsByWorld?.[targetIdx];
  if (!pol) {
    return { conquered: 0, total, allConquered: false };
  }
  const conquered = ALL_POLITY_IDS.filter((rId) => isPlayerOwnedRealm(pol, rId)).length;
  return { conquered, total, allConquered: conquered >= total };
}

/** Records a permanent memorial monument where a fallen king or the Dark Lord was slain. */
export function recordFallenKingMonument(
  player: PlayerState,
  opts: {
    id: string;
    worldIndex: number;
    tx: number;
    ty: number;
    title: string;
    subtitle: string;
    inscription: string;
    day: number;
    realmId?: KingdomRealmId;
    dungeonId?: string;
    dungeonFloor?: number;
  }
): WorldMonumentRecord {
  if (!player.worldMonuments) player.worldMonuments = [];
  const existing = player.worldMonuments.find((m) => m.id === opts.id);
  if (existing) return existing;
  const rec: WorldMonumentRecord = {
    id: opts.id,
    kind: 'fallen_king',
    worldIndex: opts.worldIndex,
    tx: opts.tx,
    ty: opts.ty,
    title: opts.title,
    subtitle: opts.subtitle,
    inscription: opts.inscription,
    createdAtDay: opts.day,
    realmId: opts.realmId,
    dungeonId: opts.dungeonId,
    dungeonFloor: opts.dungeonFloor,
  };
  player.worldMonuments.push(rec);
  return rec;
}

/**
 * Checks whether the player has conquered ALL 10 kingdoms in the active world.
 * If so, erects a Grand Unification Monument in Světlohrad and unlocks the next harder world (5× / 10×)!
 */
export function checkWorldUnificationAndUnlockNextWorld(
  player: PlayerState,
  clock: { day: number; timeText: string },
  onImportantEvent?: (msg: string, tone: 'gold' | 'info' | 'danger' | 'quest') => void
): boolean {
  const pol = ensureWorldPolitics(player);
  const worldIdx = player.worldIndex ?? 0;
  if (!player.conqueredWorldIndices) player.conqueredWorldIndices = [];
  if (player.conqueredWorldIndices.includes(worldIdx)) return false;

  const allOwned = ALL_POLITY_IDS.every((rId) => isPlayerOwnedRealm(pol, rId));
  if (!allOwned) return false;

  player.conqueredWorldIndices.push(worldIdx);
  if (!player.worldMonuments) player.worldMonuments = [];

  const worldNames = ['Království Přítmí (1. svět)', 'Popelavé pohoří (2. svět · 5×)', 'Říše Krvavého měsíce (3. svět · 10×)'];
  const worldTitle = worldNames[worldIdx] ?? `Svět ${worldIdx + 1}`;
  const monId = `monument_unification_w${worldIdx}`;
  if (!player.worldMonuments.some((m) => m.id === monId)) {
    const svMeta = POLITY_META.svetlohrad;
    const monumentPos = snapPoliticsTileToOpenGround(svMeta.capitalTx, svMeta.capitalTy + 8, 12);
    player.worldMonuments.push({
      id: monId,
      kind: 'grand_unification',
      worldIndex: worldIdx,
      tx: monumentPos.tx,
      ty: monumentPos.ty,
      title: `Zlatý památník sjednocení — ${player.name}`,
      subtitle: `Velký vítězný pomník ve Světlohradu (${worldTitle})`,
      inscription:
        `„Zde na věčnou paměť stojí památník nejvyššího vládce ${player.name}, jenž dne ${clock.day}. sjednotil všech ${ALL_POLITY_IDS.length} království dimenze ${worldTitle} pod jedinou korunu. Kéž tato říše vzkvétá na věky!“`,
      createdAtDay: clock.day,
      realmId: 'svetlohrad',
    });
  }

  const nextUnlockText =
    worldIdx === 0
      ? 'Odemčen 2. svět: Popelavé pohoří (5× silnější království i nepřátelé)!'
      : worldIdx === 1
        ? 'Odemčen 3. svět: Říše Krvavého měsíce (10× silnější království i nepřátelé)!'
        : 'Dosáhl jsi absolutní nadvlády nad všemi světy Přítmí!';

  pushWorldNews(
    pol,
    'diplomacy',
    `SJEDNOCENÍ SVĚTA! ${player.name} ovládl všechna království!`,
    `Ve Světlohradu byl vztyčen Zlatý památník sjednocení na tvou počest. ${nextUnlockText}`,
    player.playTimeSec ?? 0,
    clock.day,
    clock.timeText,
    ['player_kingdom', 'svetlohrad']
  );
  recordPlayerChronicle(
    player,
    'conquest',
    `Sjednocení všech království (${worldTitle})`,
    `Ve Světlohradu byl odhalen tvůj památník. ${nextUnlockText}`,
    clock.day
  );
  onImportantEvent?.(
    `SLÁVA VÍTĚZI! Všechna království sjednocena! Ve Světlohradu stojí tvůj památník. ${nextUnlockText}`,
    'gold'
  );
  return true;
}

/** Appoints the player directly as King or chooses one of the 3 governors/deputies to manage a conquered city. */
export function appointCityGovernor(
  player: PlayerState,
  realmId: KingdomRealmId,
  governorId: CityGovernorId,
  clock: { day: number; timeText: string }
): { ok: boolean; message: string; tone: 'gold' | 'info' | 'danger' } {
  const pol = ensureWorldPolitics(player);
  if (!isPlayerOwnedRealm(pol, realmId)) {
    return { ok: false, message: 'Zástupce lze dosadit jen do království pod tvou korunou.', tone: 'danger' };
  }
  const meta = POLITY_META[realmId];
  if (!pol.occupiedCities) pol.occupiedCities = {};
  if (!pol.occupiedCities[realmId]) {
    const rt = pol.polities[realmId];
    pol.occupiedCities[realmId] = {
      realmId,
      cityName: meta.capitalName,
      mode: 'takeover_kingdom',
      garrisonAssigned: Math.max(12, Math.min(20, rt?.garrison ?? 12)),
      customGarrison: Math.max(12, Math.min(20, rt?.garrison ?? 12)),
      requiredGarrison: 14,
      unrestPct: 16,
      prosperityPct: 72,
      refugeesDisplaced: 0,
      dailyTaxYield: 740,
      occupiedAtDay: clock.day,
      taxPolicy: 'normal',
      population: rt?.population ?? BASE_KINGDOM_POPULATION[realmId].start,
      governorId,
      rebellionImmune: false,
    };
  } else {
    pol.occupiedCities[realmId]!.governorId = governorId;
  }

  const gov = CITY_GOVERNOR_DEFS[governorId];
  pushWorldNews(
    pol,
    'diplomacy',
    `Nová správa v ${meta.shortName}: ${gov.name}`,
    governorId === 'direct_king'
      ? `Král ${player.name} převzal přímou osobní vládu nad královstvím ${meta.name}.`
      : `Král ${player.name} dosadil do ${meta.capitalName} zástupce: ${gov.name} (${gov.prosText}).`,
    player.playTimeSec ?? 0,
    clock.day,
    clock.timeText,
    ['player_kingdom', realmId]
  );

  return {
    ok: true,
    message:
      governorId === 'direct_king'
        ? `Ujal ses přímé vlády nad ${meta.name} jako jeho král!`
        : `Do ${meta.capitalName} byl dosazen zástupce: ${gov.name} (automaticky doplňuje posádku min. na 15 vojáků).`,
    tone: 'gold',
  };
}

/** Self-heals diplomatic treaties so conquered kingdoms NEVER fight their own crown or sibling provinces! */
export function sanitizeConqueredRealmTreaties(pol: WorldPoliticsState, player?: PlayerState): void {
  for (const rId of ALL_POLITY_IDS) {
    const rt = pol.polities[rId];
    if (!rt) continue;
    if (isPlayerOwnedRealm(pol, rId)) {
      if (rt.conqueredBy !== 'player_kingdom' && pol.occupiedCities?.[rId]) {
        const mode = pol.occupiedCities[rId]!.mode;
        if (mode === 'takeover_kingdom' || mode === 'annex_to_kingdom') {
          rt.conqueredBy = 'player_kingdom';
        }
      }
      const key = makePairKey('player_kingdom', rId);
      if (pol.treaties[key] === 'war' || pol.treaties[key] === 'truce') {
        pol.treaties[key] = 'alliance';
      }
      if ((pol.relations[key] ?? 0) < 60 && !pol.occupiedCities?.[rId]) {
        pol.relations[key] = 100;
      }
      rt.neutralityViolatedByPlayer = false;
      if (pol.shortTermAggroUntilSec) {
        pol.shortTermAggroUntilSec[rId] = 0;
      }
      if (pol.activePlayerSiege?.attackerId === rId) {
        pol.activePlayerSiege = null;
      }
      if (player?.ownKingdom?.occupiedBy === rId) {
        player.ownKingdom.occupiedBy = null;
        player.ownKingdom.occupierTroops = 0;
      }
      if (pol.expeditions?.length) {
        pol.expeditions = pol.expeditions.filter(
          (e) =>
            !(
              e.ownerId === rId &&
              (e.goal === 'attack_player_kingdom' ||
                e.goal === 'raid_player_territory' ||
                e.goal === 'retake_player_city')
            )
        );
      }
      if (pol.pendingPeaceOffers?.length) {
        pol.pendingPeaceOffers = pol.pendingPeaceOffers.filter((o) => o.realmId !== rId);
      }
      if (pol.pendingSurrenderOffers?.length) {
        pol.pendingSurrenderOffers = pol.pendingSurrenderOffers.filter((o) => o.realmId !== rId);
      }
    } else if (rt.conqueredBy && rt.conqueredBy !== rId) {
      const aiKey = makePairKey(rt.conqueredBy, rId);
      if (pol.treaties[aiKey] === 'war') {
        pol.treaties[aiKey] = 'alliance';
      }
      if ((pol.relations[aiKey] ?? 0) < 80) {
        pol.relations[aiKey] = 85;
      }
    }
  }

  // Enforce strict crown unity between ALL pairs under the same crown (player's conquered kingdoms OR AI overlord + vassals)!
  for (let i = 0; i < ALL_POLITY_IDS.length; i++) {
    for (let j = i + 1; j < ALL_POLITY_IDS.length; j++) {
      const a = ALL_POLITY_IDS[i];
      const b = ALL_POLITY_IDS[j];
      if (!areRealmsUnderSameCrown(pol, a, b)) continue;
      const pairKey = makePairKey(a, b);
      if (pol.treaties[pairKey] !== 'alliance') {
        pol.treaties[pairKey] = 'alliance';
      }
      if ((pol.relations[pairKey] ?? 0) < 90) {
        pol.relations[pairKey] = 95;
      }
    }
  }

  // Cancel any stale expeditions or field battles between realms under the same crown!
  if (pol.expeditions?.length) {
    pol.expeditions = pol.expeditions.filter((e) => {
      if (!e.targetRealmId || e.targetRealmId === 'monsters' || e.targetRealmId === 'player_kingdom') return true;
      if (e.goal === 'aid_ally') return true;
      return !areRealmsUnderSameCrown(pol, e.ownerId, e.targetRealmId as KingdomRealmId);
    });
  }
  if (pol.fieldBattles?.length) {
    pol.fieldBattles = pol.fieldBattles.filter((fb) => {
      if (fb.sideBId === 'monsters') return true;
      return !areRealmsUnderSameCrown(pol, fb.sideAId, fb.sideBId);
    });
  }
}

/** Ensures player.worldPolitics & all 8 faction reputations are initialized and backward-compatible with older saves. */
export function ensureWorldPolitics(player: PlayerState): WorldPoliticsState {
  // O(1) zero-allocation fast path for per-frame AI & hostility checks!
  if (
    player.worldPolitics &&
    player.worldPolitics.initialized &&
    validatedWorldPoliticsRefs.has(player.worldPolitics) &&
    player.kingdomReputations &&
    player.sovereignArmy
  ) {
    return player.worldPolitics;
  }

  if (!player.kingdomReputations) {
    player.kingdomReputations = { ...DEFAULT_KINGDOM_REPUTATIONS };
  } else {
    for (const id of ALL_POLITY_IDS) {
      if (typeof player.kingdomReputations[id] !== 'number') {
        player.kingdomReputations[id] = DEFAULT_KINGDOM_REPUTATIONS[id];
      }
    }
  }

  if (player.ownKingdom?.owned) {
    if (!player.ownKingdom.buildingHealth) player.ownKingdom.buildingHealth = {};
    for (const bId of player.ownKingdom.buildings ?? []) {
      if (typeof player.ownKingdom.buildingHealth[bId] !== 'number') {
        player.ownKingdom.buildingHealth[bId] = 100;
      }
    }
    if (!player.ownKingdom.garrisonOrder) {
      player.ownKingdom.garrisonOrder = 'defend_walls';
    }
    if (player.ownKingdom.autoRepairEnabled === undefined) {
      player.ownKingdom.autoRepairEnabled = true;
    }
  }

  const activeWorldIdx = player.worldIndex ?? 0;
  if (!player.worldPolitics || !player.worldPolitics.initialized) {
    player.worldPolitics = createInitialWorldPolitics(player.playTimeSec ?? 0, activeWorldIdx);
  } else {
    const base = createInitialWorldPolitics(player.playTimeSec ?? 0, activeWorldIdx);
    for (const id of ALL_POLITY_IDS) {
      if (!player.worldPolitics.polities[id]) {
        player.worldPolitics.polities[id] = base.polities[id];
      }
    }
    for (const [k, v] of Object.entries(base.relations)) {
      if (typeof player.worldPolitics.relations[k] !== 'number') {
        player.worldPolitics.relations[k] = v;
      }
    }
    for (const [k, v] of Object.entries(base.treaties)) {
      if (!player.worldPolitics.treaties[k]) {
        player.worldPolitics.treaties[k] = v;
      }
    }
    if (!player.worldPolitics.shortTermAggroUntilSec) {
      player.worldPolitics.shortTermAggroUntilSec = {};
    }
    if (!player.worldPolitics.foreignBuildings) {
      player.worldPolitics.foreignBuildings = base.foreignBuildings;
    } else {
      for (const [bId, bState] of Object.entries(base.foreignBuildings!)) {
        if (!player.worldPolitics.foreignBuildings[bId]) {
          player.worldPolitics.foreignBuildings[bId] = bState;
        }
      }
    }
    if (player.worldPolitics.activeForeignSiege === undefined) {
      player.worldPolitics.activeForeignSiege = null;
    }
    if (!player.worldPolitics.occupiedCities) {
      player.worldPolitics.occupiedCities = {};
    }
    if (!player.worldPolitics.caravans) {
      player.worldPolitics.caravans = base.caravans;
    }
    if (!player.worldPolitics.borderTerritories || player.worldPolitics.borderTerritories.length === 0) {
      player.worldPolitics.borderTerritories = createInitialBorderTerritories();
    } else {
      const existingIds = new Set(player.worldPolitics.borderTerritories.map((b) => b.id));
      for (const initBt of INITIAL_BORDER_TERRITORIES) {
        if (!existingIds.has(initBt.id)) {
          player.worldPolitics.borderTerritories.push({ ...initBt });
        }
      }
    }
    if (!player.worldPolitics.fieldBattles) {
      player.worldPolitics.fieldBattles = createDefaultFieldBattles(player.playTimeSec ?? 0);
    }
    if (!player.worldPolitics.deployedFieldGarrisons) {
      player.worldPolitics.deployedFieldGarrisons = [];
    }
    if (typeof player.worldPolitics.lastTaxPayoutPlaySec !== 'number') {
      player.worldPolitics.lastTaxPayoutPlaySec = player.playTimeSec ?? 0;
    }
    if (typeof player.worldPolitics.totalEmpireTaxesEarned !== 'number') {
      player.worldPolitics.totalEmpireTaxesEarned = 0;
    }
  }

  if (player.worldPolitics.fieldBattles) {
    for (const fb of player.worldPolitics.fieldBattles) {
      const openPos = snapPoliticsTileToOpenGround(fb.tx, fb.ty, 30);
      fb.tx = openPos.tx;
      fb.ty = openPos.ty;
    }
  }

  for (const rId of ALL_POLITY_IDS) {
    const rt = player.worldPolitics.polities[rId];
    if (rt) {
      const popDef = BASE_KINGDOM_POPULATION[rId];
      if (typeof rt.population !== 'number' || rt.population <= 0) {
        rt.population = popDef.start;
      }
      if (typeof rt.maxPopulation !== 'number' || rt.maxPopulation <= 0) {
        rt.maxPopulation = popDef.max;
      }
    }
  }
  if (!player.worldPolitics.pendingSurrenderOffers) {
    player.worldPolitics.pendingSurrenderOffers = [];
  }

  sanitizeConqueredRealmTreaties(player.worldPolitics, player);
  ensureSovereignArmy(player);
  if (registeredWalkableSnapper) {
    validatedWorldPoliticsRefs.add(player.worldPolitics);
  }
  return player.worldPolitics;
}

export function getDiplomaticRelation(
  politics: WorldPoliticsState,
  a: DiplomaticActorId,
  b: DiplomaticActorId
): number {
  if (a === b) return 100;
  return Math.max(-100, Math.min(100, Math.round(politics.relations[makePairKey(a, b)] ?? 0)));
}

export function setDiplomaticRelation(
  politics: WorldPoliticsState,
  a: DiplomaticActorId,
  b: DiplomaticActorId,
  value: number
): number {
  if (a === b) return 100;
  const clamped = Math.max(-100, Math.min(100, Math.round(value)));
  politics.relations[makePairKey(a, b)] = clamped;
  return clamped;
}

export function adjustDiplomaticRelation(
  politics: WorldPoliticsState,
  a: DiplomaticActorId,
  b: DiplomaticActorId,
  delta: number
): number {
  const cur = getDiplomaticRelation(politics, a, b);
  return setDiplomaticRelation(politics, a, b, cur + delta);
}

export function getDiplomaticTreaty(
  politics: WorldPoliticsState,
  a: DiplomaticActorId,
  b: DiplomaticActorId
): DiplomaticTreatyType {
  if (a === b) return 'alliance';
  return politics.treaties[makePairKey(a, b)] ?? 'peace';
}

export function setDiplomaticTreaty(
  politics: WorldPoliticsState,
  a: DiplomaticActorId,
  b: DiplomaticActorId,
  treaty: DiplomaticTreatyType
): void {
  if (a === b) return;
  politics.treaties[makePairKey(a, b)] = treaty;
}

export function isAtWarWithPlayer(player: PlayerState, realmId: KingdomRealmId): boolean {
  const pol = ensureWorldPolitics(player);
  if (isPlayerOwnedRealm(pol, realmId)) return false;
  const treaty = getDiplomaticTreaty(pol, 'player_kingdom', realmId);
  const rel = getDiplomaticRelation(pol, 'player_kingdom', realmId);
  const rep = player.kingdomReputations?.[realmId] ?? DEFAULT_KINGDOM_REPUTATIONS[realmId];
  return treaty === 'war' || rel <= -80 || rep <= -60;
}

export function hasShortTermFactionAggro(player: PlayerState, realmId: KingdomRealmId): boolean {
  const pol = ensureWorldPolitics(player);
  const expiry = pol.shortTermAggroUntilSec?.[realmId] ?? 0;
  return expiry > (player.playTimeSec ?? 0);
}

export function triggerShortTermFactionAggro(player: PlayerState, realmId: KingdomRealmId, durationSec = 45): void {
  if (player.level < 40 && POLITY_META[realmId].category !== 'evil') return;
  const pol = ensureWorldPolitics(player);
  if (!pol.shortTermAggroUntilSec) pol.shortTermAggroUntilSec = {};
  pol.shortTermAggroUntilSec[realmId] = (player.playTimeSec ?? 0) + durationSec;
}

export function pushWorldNews(
  politics: WorldPoliticsState,
  category: WorldNewsCategory,
  headline: string,
  detail: string,
  playTimeSec: number,
  worldDay: number,
  timeText: string,
  involvedRealms: DiplomaticActorId[]
): void {
  const entry: WorldNewsEntry = {
    id: `wn_${Math.round(playTimeSec * 10)}_${Math.random().toString(36).slice(2, 7)}`,
    category,
    headline,
    detail,
    worldDay,
    timeText,
    playTimeSec: Math.round(playTimeSec),
    involvedRealms,
  };
  politics.news.unshift(entry);
  if (politics.news.length > 45) {
    politics.news.length = 45;
  }
}

function recordPlayerChronicle(
  player: PlayerState,
  category: WorldChronicleEntry['category'],
  title: string,
  detail: string,
  worldDay: number
) {
  if (!player.worldChronicle) player.worldChronicle = [];
  player.worldChronicle.unshift({
    id: `chr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    category,
    title,
    detail,
    playTimeSec: Math.round(player.playTimeSec ?? 0),
    worldDay,
  });
  if (player.worldChronicle.length > 60) player.worldChronicle.length = 60;
}

/** Chapter 40: Formal War Declaration preview data for the confirmation modal. */
export interface WarDeclarationPreview {
  targetId: KingdomRealmId;
  targetName: string;
  rulerName: string;
  categoryLabel: string;
  currentReputation: number;
  currentDiplomaticRel: number;
  currentTreaty: DiplomaticTreatyType;
  requiresBreakingAlliance: boolean;
  playerMilitaryScore: number;
  playerSoldiers: number;
  targetMilitaryScore: number;
  knownEnemySoldiers: number;
  potentialAllies: { id: KingdomRealmId; name: string; soldiers: number }[];
  expectedConsequences: string[];
}

export function estimateWarDeclarationPreview(
  player: PlayerState,
  targetId: KingdomRealmId
): WarDeclarationPreview {
  const pol = ensureWorldPolitics(player);
  const meta = POLITY_META[targetId];
  const rep = player.kingdomReputations?.[targetId] ?? DEFAULT_KINGDOM_REPUTATIONS[targetId];
  const rel = getDiplomaticRelation(pol, 'player_kingdom', targetId);
  const treaty = getDiplomaticTreaty(pol, 'player_kingdom', targetId);
  const pMil = getPlayerMilitaryPower(player);
  const tScore = getPolityMilitaryPower(pol, targetId);
  const tSoldiers = getPolityTotalTroops(pol, targetId);

  const potentialAllies: { id: KingdomRealmId; name: string; soldiers: number }[] = [];
  for (const otherId of ALL_POLITY_IDS) {
    if (otherId === targetId) continue;
    const otherMeta = POLITY_META[otherId];
    if (otherMeta.safeNeutralZone) continue; // Neutral factions never join foreign wars (#38B)
    const allyRel = getDiplomaticRelation(pol, targetId, otherId);
    const allyTreaty = getDiplomaticTreaty(pol, targetId, otherId);
    if (allyTreaty === 'alliance' || allyRel >= 75) {
      potentialAllies.push({
        id: otherId,
        name: otherMeta.shortName,
        soldiers: getPolityTotalTroops(pol, otherId),
      });
    }
  }

  const expectedConsequences: string[] = [
    `Okamžitý válečný stav s frakcí ${meta.name} (vztah klesne na -90, reputace -45).`,
    `Vojenské hlídky, posádky a výpravy (${tSoldiers} známých vojáků) budou napadat tebe i tvé království.`,
    'Veškeré obchodní dohody s touto stranou budou přerušeny.',
  ];
  if (treaty === 'alliance') {
    expectedConsequences.unshift(
      'POZOR: Máte uzavřené spojenectví! Útok bez předchozího ukončení spojenectví způsobí zradu (-65 reputace, -25 Karma).'
    );
  }
  if (meta.safeNeutralZone) {
    expectedConsequences.push(
      'Porušení nezávislosti neutrálního území: frakce přejde do trvalé obrany a ostatní neutrální osady zpozorní (-12 Karma).'
    );
  } else if (meta.category === 'good') {
    expectedConsequences.push('Útok na Spojence Světla sníží tvou osobní Karmu o -15 a pobouří spřátelené řády.');
  } else if (meta.pactOfTheDeep) {
    expectedConsequences.push('Člen Paktu Hlubiny může povolat na pomoc spřízněné temné frakce.');
  }
  if (potentialAllies.length > 0) {
    expectedConsequences.push(
      `Potenciální spojenci nepřítele (${potentialAllies.map((a) => a.name).join(', ')}) zhorší vztahy o -30 a mohou vyslat posily.`
    );
  }

  return {
    targetId,
    targetName: meta.name,
    rulerName: meta.rulerName,
    categoryLabel: meta.categoryLabel,
    currentReputation: rep,
    currentDiplomaticRel: rel,
    currentTreaty: treaty,
    requiresBreakingAlliance: treaty === 'alliance',
    playerMilitaryScore: pMil.militaryScore,
    playerSoldiers: pMil.totalSoldiers,
    targetMilitaryScore: tScore,
    knownEnemySoldiers: tSoldiers,
    potentialAllies,
    expectedConsequences,
  };
}

export type DiplomaticActionKind =
  | 'request_peace'
  | 'offer_truce'
  | 'form_alliance'
  | 'trade_treaty'
  | 'request_military_aid'
  | 'gift_resources'
  | 'declare_war'
  | 'break_alliance'
  | 'demand_tribute'
  | 'negotiate_territory';

export interface DiplomaticActionResult {
  accepted: boolean;
  message: string;
  tone: 'gold' | 'info' | 'danger' | 'quest';
}

/** Chapter 42D: Executes all 10 diplomatic negotiations with realistic political/economic/strength evaluation. */
export function executeDiplomaticAction(
  player: PlayerState,
  targetId: KingdomRealmId,
  action: DiplomaticActionKind,
  clock: { day: number; timeText: string },
  playerPlotCoords?: { tx: number; ty: number }
): DiplomaticActionResult {
  const pol = ensureWorldPolitics(player);
  if (isPlayerOwnedRealm(pol, targetId)) {
    return {
      accepted: false,
      message: `${POLITY_META[targetId].name} již patří pod tvou korunu — spravuj tuto provincii přímo jako součást své říše.`,
      tone: 'info',
    };
  }
  const meta = POLITY_META[targetId];
  if (
    player.level < 40 &&
    (action === 'declare_war' ||
      action === 'demand_tribute' ||
      action === 'break_alliance' ||
      action === 'request_military_aid')
  ) {
    return {
      accepted: false,
      message:
        'Do 40. úrovně jsi dobrodruh — vyhlašování válek, hrozby a vojenské akce mocností se odemknou až na 40. úrovni!',
      tone: 'info',
    };
  }
  const rt = pol.polities[targetId];
  const rep = player.kingdomReputations?.[targetId] ?? DEFAULT_KINGDOM_REPUTATIONS[targetId];
  const rel = getDiplomaticRelation(pol, 'player_kingdom', targetId);
  const treaty = getDiplomaticTreaty(pol, 'player_kingdom', targetId);
  const karma = player.karma ?? 0;
  const pMil = getPlayerMilitaryPower(player);
  const tMil = getPolityMilitaryPower(pol, targetId);
  const playSec = player.playTimeSec ?? 0;

  const modRep = (delta: number) => {
    if (player.level < 40 && delta < 0 && meta.category !== 'evil') return;
    player.kingdomReputations![targetId] = Math.max(
      -100,
      Math.min(100, Math.round((player.kingdomReputations![targetId] ?? 0) + delta))
    );
  };

  switch (action) {
    case 'gift_resources': {
      const goldCost = 1200;
      if (player.gold < goldCost) {
        return { accepted: false, message: `Na diplomatický dar potřebuješ ${goldCost} zlata.`, tone: 'danger' };
      }
      if (treaty === 'war') {
        return { accepted: false, message: `${meta.shortName} odmítá dary uprostřed otevřené války — nejprve vyjednej příměří!`, tone: 'danger' };
      }
      player.gold -= goldCost;
      rt.treasuryGold += goldCost;
      rt.foodSupply = Math.min(100, rt.foodSupply + 6);
      modRep(14);
      adjustDiplomaticRelation(pol, 'player_kingdom', targetId, 14);
      pushWorldNews(
        pol,
        'diplomacy',
        `Diplomatický dar zásob pro ${meta.name}`,
        `Vyslanci předali 1 200 zlata a zásoby dvoru (${meta.rulerName}). Vztahy se zlepšily (+14).`,
        playSec,
        clock.day,
        clock.timeText,
        ['player_kingdom', targetId]
      );
      return {
        accepted: true,
        message: `${meta.name} přijalo tvůj dar zásob (+14 reputace i diplomatické vztahy).`,
        tone: 'gold',
      };
    }

    case 'offer_truce': {
      if (treaty !== 'war' && rel > -60 && rep > -45) {
        return { accepted: false, message: `S frakcí ${meta.shortName} nejsi ve válečném stavu.`, tone: 'info' };
      }
      const reparationGold = pMil.militaryScore >= tMil ? 900 : 2200;
      if (player.gold < reparationGold) {
        return {
          accepted: false,
          message: `${meta.shortName} požaduje záruku příměří ${reparationGold} zlata (podle poměru sil).`,
          tone: 'danger',
        };
      }
      player.gold -= reparationGold;
      rt.treasuryGold += reparationGold;
      setDiplomaticTreaty(pol, 'player_kingdom', targetId, 'truce');
      setDiplomaticRelation(pol, 'player_kingdom', targetId, Math.max(-35, rel + 40));
      modRep(Math.max(15, -30 - rep));
      // Cancel any active siege, raids, or occupation from this kingdom!
      if (pol.activePlayerSiege?.attackerId === targetId) {
        pol.activePlayerSiege = null;
      }
      if (player.ownKingdom?.occupiedBy === targetId) {
        player.ownKingdom.occupiedBy = null;
        player.ownKingdom.occupierTroops = 0;
      }
      pol.expeditions = pol.expeditions.filter(
        (e) =>
          !(
            e.ownerId === targetId &&
            (e.goal === 'attack_player_kingdom' ||
              e.goal === 'raid_player_territory' ||
              e.goal === 'retake_player_city')
          )
      );
      if (pol.pendingPeaceOffers?.length) {
        pol.pendingPeaceOffers = pol.pendingPeaceOffers.filter((o) => o.realmId !== targetId);
      }
      pushWorldNews(
        pol,
        'diplomacy',
        `Uzavřeno příměří mezi hráčem a frakcí ${meta.shortName}`,
        `Boje byly zastaveny po složení záruky ${reparationGold} zlata. Vojska se stahují za hranice.`,
        playSec,
        clock.day,
        clock.timeText,
        ['player_kingdom', targetId]
      );
      return {
        accepted: true,
        message: `Příměří s frakcí ${meta.name} uzavřeno (-${reparationGold} zl.)! Útočící oddíly byly odvolány.`,
        tone: 'quest',
      };
    }

    case 'request_peace': {
      if (treaty !== 'war' && treaty !== 'truce' && rel > -20) {
        return { accepted: false, message: `Mezi vámi a ${meta.shortName} již panuje mír.`, tone: 'info' };
      }
      if (meta.category === 'good' && karma <= -80 && pMil.militaryScore < tMil * 0.9) {
        return {
          accepted: false,
          message: `${meta.rulerName} odmítá trvalý mír s Pánem zkázy, dokud tvá armáda nevzbudí respekt nebo nesložíš příměří.`,
          tone: 'danger',
        };
      }
      const peaceCost = treaty === 'truce' ? 800 : 2800;
      if (player.gold < peaceCost) {
        return { accepted: false, message: `Mírová smlouva vyžaduje válečné odškodnění ${peaceCost} zlata.`, tone: 'danger' };
      }
      player.gold -= peaceCost;
      rt.treasuryGold += peaceCost;
      rt.neutralityViolatedByPlayer = false;
      setDiplomaticTreaty(pol, 'player_kingdom', targetId, 'peace');
      setDiplomaticRelation(pol, 'player_kingdom', targetId, Math.max(0, rel + 45));
      modRep(25);
      if (pol.activePlayerSiege?.attackerId === targetId) pol.activePlayerSiege = null;
      if (player.ownKingdom?.occupiedBy === targetId) {
        player.ownKingdom.occupiedBy = null;
        player.ownKingdom.occupierTroops = 0;
      }
      pol.expeditions = pol.expeditions.filter(
        (e) =>
          !(
            e.ownerId === targetId &&
            (e.goal === 'attack_player_kingdom' ||
              e.goal === 'raid_player_territory' ||
              e.goal === 'retake_player_city')
          )
      );
      if (pol.pendingPeaceOffers?.length) {
        pol.pendingPeaceOffers = pol.pendingPeaceOffers.filter((o) => o.realmId !== targetId);
      }
      pushWorldNews(
        pol,
        'diplomacy',
        `Podepsána mírová smlouva: ${meta.name}`,
        `${meta.rulerName} přijal mírové ujednání a obnovil klid zbraní na hranicích.`,
        playSec,
        clock.day,
        clock.timeText,
        ['player_kingdom', targetId]
      );
      recordPlayerChronicle(player, 'diplomacy', `Mírová smlouva s ${meta.shortName}`, `Ukončen konflikt s frakcí ${meta.name}.`, clock.day);
      return { accepted: true, message: `Trvalý mír s frakcí ${meta.name} byl podepsán!`, tone: 'gold' };
    }

    case 'trade_treaty': {
      if (treaty === 'war') {
        return { accepted: false, message: 'Nelze uzavřít obchodní dohodu během války!', tone: 'danger' };
      }
      if (rep < 15 || rel < 10) {
        return {
          accepted: false,
          message: `${meta.shortName} vyžaduje alespoň reputaci +15 a dobré vztahy (+10) pro obchodní smlouvu.`,
          tone: 'danger',
        };
      }
      if (treaty === 'alliance' || treaty === 'trade') {
        return { accepted: false, message: `Obchodní výměna s frakcí ${meta.shortName} již naplno běží.`, tone: 'info' };
      }
      setDiplomaticTreaty(pol, 'player_kingdom', targetId, 'trade');
      adjustDiplomaticRelation(pol, 'player_kingdom', targetId, 12);
      modRep(8);
      const tradeRippleMsg = applyAlignmentDiplomacyRipple(player, pol, targetId, 'trade');
      pushWorldNews(
        pol,
        'economy',
        `Otevřena obchodní stezka s frakcí ${meta.shortName}`,
        `Karavany mezi tvým územím a ${meta.capitalName} přinášejí vyšší daňové výnosy a lepší ceny.${tradeRippleMsg ? ` ${tradeRippleMsg}` : ''}`,
        playSec,
        clock.day,
        clock.timeText,
        ['player_kingdom', targetId]
      );
      return {
        accepted: true,
        message: `Uzavřena obchodní dohoda s frakcí ${meta.name}!${tradeRippleMsg ? ` ${tradeRippleMsg}` : ''}`,
        tone: 'gold',
      };
    }

    case 'form_alliance': {
      if (meta.category === 'good' && karma < -20) {
        return {
          accepted: false,
          message: `${meta.rulerName} neuzavře vojenské spojenectví s vládcem se zápornou karmou (${karma})!`,
          tone: 'danger',
        };
      }
      if (meta.category === 'evil' && karma > -15) {
        return {
          accepted: false,
          message: `${meta.rulerName} vyžaduje temnou karmu (≤ -15) pro vstup do paktu se Silami Hlubiny!`,
          tone: 'danger',
        };
      }
      if (rep < 45 || rel < 35) {
        return {
          accepted: false,
          message: `Pro vojenské spojenectví potřebuješ reputaci ≥ +45 (nyní ${rep}) a vztahy ≥ +35 (nyní ${rel}).`,
          tone: 'danger',
        };
      }
      setDiplomaticTreaty(pol, 'player_kingdom', targetId, 'alliance');
      setDiplomaticRelation(pol, 'player_kingdom', targetId, Math.max(82, rel + 25));
      modRep(15);
      const allianceRippleMsg = applyAlignmentDiplomacyRipple(player, pol, targetId, 'alliance');
      pushWorldNews(
        pol,
        'diplomacy',
        `Vojenské spojenectví: ${player.ownKingdom?.name || 'Hrdina'} & ${meta.shortName}`,
        `${meta.rulerName} stvrdil pevné vojenské spojenectví. Obě strany si nyní posílají posily při útocích a sdílí obchodní výhody.${allianceRippleMsg ? ` ${allianceRippleMsg}` : ''}`,
        playSec,
        clock.day,
        clock.timeText,
        ['player_kingdom', targetId]
      );
      recordPlayerChronicle(player, 'diplomacy', `Spojenectví s frakcí ${meta.shortName}`, `Uzavřena vojenská aliance s ${meta.name}.${allianceRippleMsg ? ` ${allianceRippleMsg}` : ''}`, clock.day);
      return {
        accepted: true,
        message: `Pevné vojenské spojenectví s frakcí ${meta.name} uzavřeno!${allianceRippleMsg ? ` ${allianceRippleMsg}` : ''}`,
        tone: 'gold',
      };
    }

    case 'break_alliance': {
      if (treaty !== 'alliance') {
        return { accepted: false, message: `S frakcí ${meta.shortName} nemáš aktivní spojenectví.`, tone: 'info' };
      }
      setDiplomaticTreaty(pol, 'player_kingdom', targetId, 'peace');
      adjustDiplomaticRelation(pol, 'player_kingdom', targetId, -45);
      modRep(-30);
      if (meta.category === 'good') {
        player.karma = Math.max(-100, karma - 10);
      }
      pushWorldNews(
        pol,
        'diplomacy',
        `Vypovězeno spojenectví s frakcí ${meta.name}`,
        `Spojenecká smlouva byla formálně ukončena. Dvůr (${meta.rulerName}) to nese s těžkou nelibostí (-30 reputace).`,
        playSec,
        clock.day,
        clock.timeText,
        ['player_kingdom', targetId]
      );
      recordPlayerChronicle(player, 'diplomacy', `Ukončeno spojenectví s ${meta.shortName}`, `Formálně vypovězena spojenecká smlouva.`, clock.day);
      return {
        accepted: true,
        message: `Spojenectví s frakcí ${meta.name} bylo vypovězeno (-30 reputace, vztahy -45).`,
        tone: 'info',
      };
    }

    case 'request_military_aid': {
      const canAid =
        treaty === 'alliance' ||
        (meta.category === 'good' && karma >= 40 && rep >= 35) ||
        (meta.category === 'evil' && karma <= -45 && rep >= 30);
      if (!canAid) {
        return {
          accepted: false,
          message: `${meta.shortName} poskytne vojenskou výpravu pouze spojencům (nebo při vysoké reputaci a shodné cestě karmy).`,
          tone: 'danger',
        };
      }
      if (rt.mainArmy < 18) {
        return {
          accepted: false,
          message: `${meta.shortName} má momentálně vyčerpanou hlavní armádu a nemůže uvolnit oddíl.`,
          tone: 'danger',
        };
      }
      const sentTroops = Math.min(20, Math.max(10, Math.round(rt.mainArmy * 0.24)));
      rt.mainArmy -= sentTroops;

      // If player kingdom is under siege, send them straight to defend player's kingdom!
      if (pol.activePlayerSiege && playerPlotCoords) {
        if (meta.category === 'evil') {
          pol.activePlayerSiege.darkAllyFactionId = targetId;
          pol.activePlayerSiege.darkAllyWarriorsRemaining =
            (pol.activePlayerSiege.darkAllyWarriorsRemaining ?? 0) + sentTroops;
        } else {
          pol.activePlayerSiege.remainingDefenders += sentTroops;
        }
        pol.expeditions.push({
          id: `exp_aid_${Date.now()}`,
          ownerId: targetId,
          targetRealmId: 'player_kingdom',
          goal: 'defend_player_kingdom',
          label: `Spojenecká posila (${meta.shortName})`,
          commanderName: meta.commanderName,
          troops: sentTroops,
          initialTroops: sentTroops,
          unitTier: meta.unitTier,
          fromTx: meta.capitalTx,
          fromTy: meta.capitalTy,
          toTx: playerPlotCoords.tx,
          toTy: playerPlotCoords.ty,
          currentTx: playerPlotCoords.tx - 8,
          currentTy: playerPlotCoords.ty + 6,
          progress: 0.9,
          status: 'engaging',
          createdAtPlaySec: playSec,
        });
        pushWorldNews(
          pol,
          'siege',
          `${meta.shortName} vyslala ${sentTroops} bojovníků na obranu tvého království!`,
          `${meta.commanderName} spěchá na pomoc obleženému území hráče.`,
          playSec,
          clock.day,
          clock.timeText,
          [targetId, 'player_kingdom']
        );
        return {
          accepted: true,
          message: `${meta.name} vyslalo ${sentTroops} vojáků přímo na obranu tvého obléhaného království!`,
          tone: 'gold',
        };
      }

      // Otherwise strike player's primary wartime enemy (or patrol player's border)
      const warEnemy = ALL_POLITY_IDS.find(
        (id) =>
          id !== targetId &&
          !POLITY_META[id].safeNeutralZone &&
          !(meta.pactOfTheDeep && POLITY_META[id].pactOfTheDeep) &&
          isAtWarWithPlayer(player, id)
      );
      const destTx = warEnemy ? POLITY_META[warEnemy].capitalTx : playerPlotCoords?.tx ?? 1000;
      const destTy = warEnemy ? POLITY_META[warEnemy].capitalTy : playerPlotCoords?.ty ?? 1000;
      pol.expeditions.push({
        id: `exp_aid_${Date.now()}`,
        ownerId: targetId,
        targetRealmId: warEnemy ?? 'player_kingdom',
        goal: warEnemy ? 'raid_kingdom' : 'defend_player_kingdom',
        label: warEnemy
          ? `Spojenecká výprava ${meta.shortName} proti ${POLITY_META[warEnemy].shortName}`
          : `Ochranná patrola (${meta.shortName})`,
        commanderName: meta.commanderName,
        troops: sentTroops,
        initialTroops: sentTroops,
        unitTier: meta.unitTier,
        fromTx: meta.capitalTx,
        fromTy: meta.capitalTy,
        toTx: destTx,
        toTy: destTy,
        currentTx: meta.capitalTx,
        currentTy: meta.capitalTy,
        progress: 0.05,
        status: 'marching',
        createdAtPlaySec: playSec,
      });
      pushWorldNews(
        pol,
        'battle',
        `${meta.shortName} vyslala spojenecký oddíl (${sentTroops} vojáků)`,
        warEnemy
          ? `Na tvou žádost táhne ${meta.commanderName} proti nepřátelskému území ${POLITY_META[warEnemy].name}.`
          : `Spojenecký oddíl vyrazil chránit hranice tvého území.`,
        playSec,
        clock.day,
        clock.timeText,
        warEnemy ? [targetId, warEnemy, 'player_kingdom'] : [targetId, 'player_kingdom']
      );
      return {
        accepted: true,
        message: `${meta.name} vyslalo vojenskou výpravu (${sentTroops} vojáků)!`,
        tone: 'gold',
      };
    }

    case 'demand_tribute': {
      if (treaty === 'alliance') {
        return { accepted: false, message: 'Nelze vymáhat tribut od vlastního spojence!', tone: 'danger' };
      }
      const intimidated = pMil.militaryScore > tMil * 1.15 || player.level >= 75;
      modRep(-18);
      adjustDiplomaticRelation(pol, 'player_kingdom', targetId, -22);
      if (!intimidated || rt.treasuryGold < 1500) {
        return {
          accepted: false,
          message: `${meta.rulerName} odmítl tvé vydírání! Vztahy se prudce zhoršily (-22).`,
          tone: 'danger',
        };
      }
      const tribute = Math.min(2800, Math.round(rt.treasuryGold * 0.16));
      rt.treasuryGold -= tribute;
      player.gold += tribute;
      player.karma = Math.max(-100, karma - (meta.category === 'evil' ? 2 : 10));
      pushWorldNews(
        pol,
        'diplomacy',
        `${meta.shortName} zaplatila vynucený tribut (${tribute} zl.)`,
        `Pod hrozbou tvé vojenské převahy uvolnil dvůr ${meta.name} ${tribute} zlata ze státní pokladnice.`,
        playSec,
        clock.day,
        clock.timeText,
        ['player_kingdom', targetId]
      );
      return {
        accepted: true,
        message: `${meta.name} ustoupilo hrozbě a vyplatilo tribut +${tribute} zlata!`,
        tone: 'gold',
      };
    }

    case 'negotiate_territory': {
      const cost = 2400;
      if (treaty === 'war') {
        return { accepted: false, message: 'O hranicích nelze jednat během otevřené války — nejprve uzavři mír.', tone: 'danger' };
      }
      if (rep < 10 || player.gold < cost) {
        return {
          accepted: false,
          message: `Pohraniční úmluva vyžaduje reputaci alespoň +10 a kompenzaci ${cost} zlata.`,
          tone: 'danger',
        };
      }
      player.gold -= cost;
      rt.treasuryGold += cost;
      adjustDiplomaticRelation(pol, 'player_kingdom', targetId, 16);
      modRep(10);
      pushWorldNews(
        pol,
        'diplomacy',
        `Vyjednána pohraniční dohoda s frakcí ${meta.shortName}`,
        `Uznání hraničních mezníků přineslo stabilitu a posílilo vzájemnou důvěru (+16 vztah).`,
        playSec,
        clock.day,
        clock.timeText,
        ['player_kingdom', targetId]
      );
      return {
        accepted: true,
        message: `Pohraniční dohoda s frakcí ${meta.name} podepsána (+16 vztah)!`,
        tone: 'quest',
      };
    }

    case 'declare_war': {
      const betrayedAlliance = treaty === 'alliance';
      setDiplomaticTreaty(pol, 'player_kingdom', targetId, 'war');
      setDiplomaticRelation(pol, 'player_kingdom', targetId, -92);
      modRep(betrayedAlliance ? -65 : -45);

      if (meta.safeNeutralZone) {
        rt.neutralityViolatedByPlayer = true;
        player.karma = Math.max(-100, karma - 14);
        // Other neutral factions become wary (#38B)
        for (const nId of ALL_POLITY_IDS) {
          if (nId !== targetId && POLITY_META[nId].safeNeutralZone) {
            player.kingdomReputations![nId] = Math.max(-100, (player.kingdomReputations![nId] ?? 0) - 8);
          }
        }
      } else if (meta.category === 'good') {
        player.karma = Math.max(-100, karma - (betrayedAlliance ? 25 : 15));
      }

      // Target's close allies react immediately (#40)
      const reactingAllies: string[] = [];
      for (const otherId of ALL_POLITY_IDS) {
        if (otherId === targetId || POLITY_META[otherId].safeNeutralZone) continue;
        if (
          getDiplomaticTreaty(pol, targetId, otherId) === 'alliance' ||
          getDiplomaticRelation(pol, targetId, otherId) >= 75
        ) {
          adjustDiplomaticRelation(pol, 'player_kingdom', otherId, betrayedAlliance ? -40 : -28);
          player.kingdomReputations![otherId] = Math.max(
            -100,
            (player.kingdomReputations![otherId] ?? 0) - (betrayedAlliance ? 30 : 18)
          );
          reactingAllies.push(POLITY_META[otherId].shortName);
        }
      }

      // If player owns a kingdom, target prepares an immediate military expedition!
      if (player.ownKingdom?.owned && playerPlotCoords && rt.mainArmy >= 16) {
        const sent = Math.min(36, Math.max(16, Math.round(rt.mainArmy * 0.42)));
        rt.mainArmy -= sent;
        maybeLaunchPlayerSiege(player, pol, targetId, sent, clock, playerPlotCoords);
      }

      const headline = betrayedAlliance
        ? `ZRADA SPOJENECTVÍ A VÁLKA: Vypukl konflikt s frakcí ${meta.name}!`
        : `VYHLÁŠENA OTEVŘENÁ VÁLKA: ${meta.name} mobilizuje armády!`;
      const detail = `${meta.rulerName} povolal ${meta.commanderName} do zbraně.${
        reactingAllies.length > 0 ? ` Spojenci (${reactingAllies.join(', ')}) odsoudili tvůj krok.` : ''
      }`;
      pushWorldNews(pol, 'battle', headline, detail, playSec, clock.day, clock.timeText, ['player_kingdom', targetId]);
      recordPlayerChronicle(player, 'diplomacy', headline, detail, clock.day);

      return {
        accepted: true,
        message: betrayedAlliance
          ? `Porušil jsi spojenectví a vyhlásil válku frakci ${meta.name} (-65 reputace, -25 Karma)!`
          : `Vyhlásil jsi otevřenou válku frakci ${meta.name}! Jejich armády přecházejí do boje.`,
        tone: 'danger',
      };
    }
  }
}

/** Chapter 35, 36, 48 & 52: Launches a real military operation / siege against the player's own kingdom. */
export function maybeLaunchPlayerSiege(
  player: PlayerState,
  pol: WorldPoliticsState,
  attackerId: KingdomRealmId,
  attackerTroops: number,
  clock: { day: number; timeText: string },
  playerPlotCoords: { tx: number; ty: number }
): void {
  if (!player.ownKingdom?.owned || pol.activePlayerSiege) return;
  const attMeta = POLITY_META[attackerId];
  const pMil = getPlayerMilitaryPower(player);
  const playSec = player.playTimeSec ?? 0;

  // Chapter 48 & 52: Check if a friendly neighboring Dark Faction (e.g. Demonic Wolves!) sends warriors to aid dark-karma player!
  let darkAllyId: KingdomRealmId | undefined;
  let darkAllyCount = 0;
  if ((player.karma ?? 0) <= -40 && attMeta.category === 'good') {
    const candidates: KingdomRealmId[] = ['demon_wolves', 'eldervar', 'shadow_pact', 'bone_dominion'];
    for (const dId of candidates) {
      const dRep = player.kingdomReputations?.[dId] ?? DEFAULT_KINGDOM_REPUTATIONS[dId];
      const dRt = pol.polities[dId];
      const dMeta = POLITY_META[dId];
      const distTiles = Math.hypot(dMeta.capitalTx - playerPlotCoords.tx, dMeta.capitalTy - playerPlotCoords.ty);
      if (dRep >= 25 && !hasShortTermFactionAggro(player, dId) && dRt.mainArmy >= 14 && distTiles <= 560) {
        darkAllyId = dId;
        darkAllyCount = dId === 'demon_wolves' ? 10 : 8;
        dRt.mainArmy = Math.max(8, dRt.mainArmy - darkAllyCount);
        break;
      }
    }
  }

  const siege: ActivePlayerSiegeState = {
    id: `siege_${Date.now()}`,
    attackerId,
    commanderName: attMeta.commanderName,
    initialAttackers: attackerTroops,
    remainingAttackers: attackerTroops,
    initialDefenders: Math.max(8, pMil.garrisonSoldiers),
    remainingDefenders: Math.max(8, pMil.garrisonSoldiers),
    darkAllyFactionId: darkAllyId,
    darkAllyWarriorsRemaining: darkAllyCount > 0 ? darkAllyCount : undefined,
    phase: 'approaching',
    arrivalCountdownSec: 22,
    startedAtPlaySec: playSec,
  };
  pol.activePlayerSiege = siege;

  pol.expeditions.push({
    id: siege.id,
    ownerId: attackerId,
    targetRealmId: 'player_kingdom',
    goal: 'attack_player_kingdom',
    label: `Obléhací armáda (${attMeta.shortName})`,
    commanderName: attMeta.commanderName,
    troops: attackerTroops,
    initialTroops: attackerTroops,
    unitTier: attMeta.unitTier,
    fromTx: attMeta.capitalTx,
    fromTy: attMeta.capitalTy,
    toTx: playerPlotCoords.tx,
    toTy: playerPlotCoords.ty,
    currentTx: Math.round((attMeta.capitalTx + playerPlotCoords.tx) / 2),
    currentTy: Math.round((attMeta.capitalTy + playerPlotCoords.ty) / 2),
    progress: 0.55,
    status: 'marching',
    createdAtPlaySec: playSec,
  });

  pushWorldNews(
    pol,
    'siege',
    `VOJENSKÉ TAŽENÍ: ${attMeta.shortName} vyslala ${attackerTroops} vojáků na ${player.ownKingdom.name}!`,
    `${attMeta.commanderName} pochoduje k hranicím tvého království.${
      darkAllyId
        ? ` ${POLITY_META[darkAllyId].name} zaznamenaly pohyb nepřítele a vysílají ${darkAllyCount} bojovníků na pomoc!`
        : ''
    }`,
    playSec,
    clock.day,
    clock.timeText,
    darkAllyId ? [attackerId, 'player_kingdom', darkAllyId] : [attackerId, 'player_kingdom']
  );
}

/** Chapter 35, 36 & 43: Damages a random intact building on the player's own kingdom parcel. */
export function damageRandomOwnKingdomBuilding(
  player: PlayerState,
  dmgPct: number
): { buildingId: OwnKingdomBuildingId; newHealth: number } | null {
  const k = player.ownKingdom;
  if (!k?.owned || !k.buildings || k.buildings.length === 0) return null;
  if (!k.buildingHealth) k.buildingHealth = {};

  // Prioritize walls & watchtowers first during siege, just like real fortifications (#49)!
  const priorityOrder: OwnKingdomBuildingId[] = ['walls', 'watchtower_w', 'watchtower_e', 'barracks'];
  let targetId: OwnKingdomBuildingId | undefined = priorityOrder.find(
    (bId) => k.buildings.includes(bId) && (k.buildingHealth?.[bId] ?? 100) > 0
  );
  if (!targetId) {
    const alive = k.buildings.filter((bId) => (k.buildingHealth?.[bId] ?? 100) > 0);
    if (alive.length === 0) return null;
    targetId = alive[Math.floor(Math.random() * alive.length)];
  }
  const prev = k.buildingHealth[targetId] ?? 100;
  // Upgraded city walls (Lv. 1..5) dramatically mitigate siege damage to your kingdom!
  const wallLvl = k.buildings.includes('walls') ? Math.max(1, Math.min(5, Math.round(k.buildingLevels?.walls ?? 1))) : 0;
  const wallHp = k.buildingHealth?.walls ?? 100;
  const wallMitigation = wallLvl > 0 && wallHp > 15 ? Math.min(0.72, 0.14 + wallLvl * 0.11) : 0;
  const effectiveDmg = Math.max(2, Math.round(dmgPct * (1 - wallMitigation)));
  const next = Math.max(0, Math.round(prev - effectiveDmg));
  k.buildingHealth[targetId] = next;
  return { buildingId: targetId, newHealth: next };
}

export function getOwnBuildingHealth(player: PlayerState, buildingId: OwnKingdomBuildingId): number {
  return Math.max(0, Math.min(100, Math.round(player.ownKingdom?.buildingHealth?.[buildingId] ?? 100)));
}

export function getRepairCostForBuilding(
  player: PlayerState,
  buildingId: OwnKingdomBuildingId
): { missingPct: number; gold: number; wood: number; stone: number } {
  const hp = getOwnBuildingHealth(player, buildingId);
  const missing = Math.max(0, 100 - hp);
  if (missing <= 0) return { missingPct: 0, gold: 0, wood: 0, stone: 0 };
  const clanRep = player.kingdomReputations?.iron_clans ?? 5;
  const discount = clanRep >= 30 ? 0.8 : 1;
  return {
    missingPct: missing,
    gold: Math.max(40, Math.round(missing * 8 * discount)),
    wood: Math.max(1, Math.ceil((missing / 22) * discount)),
    stone: Math.max(1, Math.ceil((missing / 25) * discount)),
  };
}

/**
 * Chapter 37, 41, 51, 52 & 53:
 * Two-tier Living World Simulation tick.
 * - Advances moving expeditions across the 2000×2000 world.
 * - Resolves offscreen army-vs-army & army-vs-monster battles mathematically when far from player.
 * - Handles autonomous kingdom recruitment, building repairs, border patrols, alliances & wars.
 * - Progresses incoming/offscreen sieges on the player's own kingdom if the player is elsewhere.
 */
export function tickWorldPoliticsSimulation(
  player: PlayerState,
  dtSec: number,
  clock: { day: number; timeText: string },
  opts: {
    playerTx: number;
    playerTy: number;
    playerPlotCoords: { tx: number; ty: number };
    isKingSlain: (realmId: KingdomRealmId) => boolean;
    onImportantEvent?: (msg: string, tone: 'gold' | 'info' | 'danger' | 'quest') => void;
  }
): void {
  const pol = ensureWorldPolitics(player);
  sanitizeConqueredRealmTreaties(pol, player);
  const playSec = player.playTimeSec ?? 0;
  const season = getWorldSeason(clock.day);

  // 1. Advance active expeditions smoothly every second (with seasonal march speed & live army supply attrition!)
  const survivingExpeditions: WorldExpedition[] = [];
  for (const exp of pol.expeditions) {
    if (exp.troops <= 0) continue;
    const distTiles = Math.max(20, Math.hypot(exp.toTx - exp.fromTx, exp.toTy - exp.fromTy));
    const distToPlayer = Math.hypot(exp.currentTx - opts.playerTx, exp.currentTy - opts.playerTy);
    const baseSpeed = distToPlayer <= 48 ? 0.35 : 3.2 * season.marchSpeedMult;
    const stepProg = (baseSpeed * dtSec) / distTiles;

    // Live Campaign Supply Line: armies consume supplies on march (faster in Winter or if home realm is starving!)
    if (exp.supplyPct === undefined) exp.supplyPct = 100;
    const homeRtSup = pol.polities[exp.ownerId];
    const homeStarving = homeRtSup ? homeRtSup.foodSupply < 25 : false;
    const drainRate = (homeStarving ? 1.15 : 0.45) * season.supplyDrainMult;
    if (exp.status === 'marching') {
      exp.supplyPct = Math.max(0, exp.supplyPct - drainRate * dtSec);
      if (exp.supplyPct <= 0 && exp.troops > 4 && Math.random() < dtSec * 0.25) {
        exp.troops = Math.max(4, exp.troops - 1);
      }
      exp.progress = Math.min(1, exp.progress + stepProg);
      exp.currentTx = Math.round(exp.fromTx + (exp.toTx - exp.fromTx) * exp.progress);
      exp.currentTy = Math.round(exp.fromTy + (exp.toTy - exp.fromTy) * exp.progress);
      if (exp.progress >= 1) {
        exp.status = 'engaging';
      }
    } else if (exp.status === 'returning') {
      exp.progress = Math.max(0, exp.progress - stepProg);
      exp.currentTx = Math.round(exp.fromTx + (exp.toTx - exp.fromTx) * exp.progress);
      exp.currentTy = Math.round(exp.fromTy + (exp.toTy - exp.fromTy) * exp.progress);
      if (exp.progress <= 0) {
        // Return surviving soldiers to home kingdom's mainArmy / borderPatrols!
        const homeRt = pol.polities[exp.ownerId];
        if (homeRt) {
          if (exp.goal === 'clear_monsters' || exp.goal === 'border_patrol') {
            homeRt.borderPatrols += exp.troops;
          } else {
            homeRt.mainArmy += exp.troops;
          }
        }
        continue;
      }
    }

    survivingExpeditions.push(exp);
  }
  pol.expeditions = survivingExpeditions;

  // 1b. Mid-march Army Interception: Rival warring expeditions meeting within 76 tiles clash in a live WorldFieldBattle!
  if (!pol.fieldBattles) pol.fieldBattles = [];
  if (pol.fieldBattles.length < 3 && pol.expeditions.length >= 2) {
    const consumedExpIds = new Set<string>();
    for (let i = 0; i < pol.expeditions.length; i++) {
      const a = pol.expeditions[i];
      if (consumedExpIds.has(a.id) || a.status !== 'marching' || a.troops < 6) continue;
      for (let j = i + 1; j < pol.expeditions.length; j++) {
        const b = pol.expeditions[j];
        if (consumedExpIds.has(b.id) || b.status !== 'marching' || b.troops < 6 || a.ownerId === b.ownerId) continue;
        if (pol.fieldBattles.length >= 3) break;

        const aOwned = isPlayerOwnedRealm(pol, a.ownerId);
        const bOwned = isPlayerOwnedRealm(pol, b.ownerId);
        if (aOwned && bOwned) continue;
        if (areRealmsUnderSameCrown(pol, a.ownerId, b.ownerId)) continue;
        const hostilePair = aOwned
          ? isAtWarWithPlayer(player, b.ownerId)
          : bOwned
            ? isAtWarWithPlayer(player, a.ownerId)
            : !POLITY_META[a.ownerId].safeNeutralZone &&
              !POLITY_META[b.ownerId].safeNeutralZone &&
              !(POLITY_META[a.ownerId].pactOfTheDeep && POLITY_META[b.ownerId].pactOfTheDeep) &&
              (getDiplomaticTreaty(pol, a.ownerId, b.ownerId) === 'war' ||
                getDiplomaticRelation(pol, a.ownerId, b.ownerId) <= -55);
        if (!hostilePair) continue;

        const dTiles = Math.hypot(a.currentTx - b.currentTx, a.currentTy - b.currentTy);
        if (dTiles <= 76) {
          const rawMidTx = Math.round((a.currentTx + b.currentTx) / 2);
          const rawMidTy = Math.round((a.currentTy + b.currentTy) / 2);
          const openMid = snapPoliticsTileToOpenGround(rawMidTx, rawMidTy, 30);
          const midTx = openMid.tx;
          const midTy = openMid.ty;
          const mA = POLITY_META[a.ownerId];
          const mB = POLITY_META[b.ownerId];
          pol.fieldBattles.push({
            id: `fb_${a.ownerId}_${b.ownerId}_${Date.now()}`,
            title: `Polní bitva: ${mA.shortName} vs ${mB.shortName}`,
            locationLabel: `Bojiště [${midTx}, ${midTy}]`,
            tx: midTx,
            ty: midTy,
            sideAId: a.ownerId,
            sideATroops: a.troops,
            sideAInitial: a.troops,
            sideBId: b.ownerId,
            sideBTroops: b.troops,
            sideBInitial: b.troops,
            startedAtPlaySec: playSec,
            lastSkirmishPlaySec: playSec,
          });
          consumedExpIds.add(a.id);
          consumedExpIds.add(b.id);
          const allyInvolved =
            aOwned ||
            bOwned ||
            getDiplomaticTreaty(pol, 'player_kingdom', a.ownerId) === 'alliance' ||
            getDiplomaticTreaty(pol, 'player_kingdom', b.ownerId) === 'alliance';
          pushWorldNews(
            pol,
            'battle',
            `PROPUKLA BITVA NA MAPĚ: ${mA.shortName} (${a.troops}) vs ${mB.shortName} (${b.troops})!`,
            `Pochodující vojska se střetla v otevřeném poli u souřadnic [${midTx}, ${midTy}]. Můžeš se k bitvě živě připojit!`,
            playSec,
            clock.day,
            clock.timeText,
            [a.ownerId, b.ownerId]
          );
          if (allyInvolved) {
            opts.onImportantEvent?.(
              `SPOJENEC V BITVĚ: ${mA.shortName} (${a.troops}) bojuje proti ${mB.shortName} (${b.troops}) u [${midTx}, ${midTy}]!`,
              'quest'
            );
          }
          break;
        }
      }
    }
    if (consumedExpIds.size > 0) {
      pol.expeditions = pol.expeditions.filter((e) => !consumedExpIds.has(e.id));
    }
  }

  // 1c. Progress Live Overworld Field Battles (slow realistic attrition offscreen; real physical combat when player is near!)
  tickWorldFieldBattles(player, pol, playSec, clock, opts);

  // 2. Update active siege countdown & offscreen resolution (#35/#36/#52/#53)
  if (pol.activePlayerSiege && player.ownKingdom?.owned) {
    const siege = pol.activePlayerSiege;
    const attMeta = POLITY_META[siege.attackerId];
    if (siege.phase === 'approaching') {
      siege.arrivalCountdownSec = Math.max(0, siege.arrivalCountdownSec - dtSec);
      if (siege.arrivalCountdownSec <= 0) {
        siege.phase = 'active';
        opts.onImportantEvent?.(
          `OBLÉHÁNÍ ZAČALO! Vojsko ${attMeta.shortName} (${siege.remainingAttackers} vojáků) útočí na ${player.ownKingdom.name}!`,
          'danger'
        );
      }
    } else {
      const distPlayerToHome = Math.hypot(
        opts.playerTx - opts.playerPlotCoords.tx,
        opts.playerTy - opts.playerPlotCoords.ty
      );
      // If player is far away (> 42 tiles), resolve siege skirmish step via Remote Simulation (#53)!
      if (distPlayerToHome > 42) {
        const order = player.ownKingdom.garrisonOrder ?? 'defend_walls';
        const k = player.ownKingdom;
        const wallLvl = k.buildings.includes('walls') ? Math.max(1, Math.min(5, Math.round(k.buildingLevels?.walls ?? 1))) : 0;
        const wallHp = k.buildingHealth?.walls ?? 100;
        const wallBonus = wallLvl > 0 && wallHp > 15 ? 0.14 + wallLvl * 0.12 : 0;
        const towerBonus =
          (k.buildings.includes('watchtower_w') && (k.buildingHealth?.watchtower_w ?? 100) > 20 ? 0.12 : 0) +
          (k.buildings.includes('watchtower_e') && (k.buildingHealth?.watchtower_e ?? 100) > 20 ? 0.12 : 0);
        const defBonus = (order === 'defend_walls' ? 1.2 : order === 'protect_keep' ? 1.1 : 0.95) + wallBonus + towerBonus;
        const atkKillProb = Math.max(0.12, (0.28 - wallBonus * 0.22)) * dtSec;
        const defKillProb = (0.32 * defBonus + (siege.darkAllyWarriorsRemaining ? 0.16 : 0)) * dtSec;

        if (Math.random() < defKillProb && siege.remainingAttackers > 0) {
          siege.remainingAttackers = Math.max(0, siege.remainingAttackers - 1);
        }
        if (Math.random() < atkKillProb) {
          if (siege.remainingDefenders > 0) {
            siege.remainingDefenders = Math.max(0, siege.remainingDefenders - 1);
          } else {
            damageRandomOwnKingdomBuilding(player, 7);
          }
        }
        if (Math.random() < 0.11 * dtSec) {
          damageRandomOwnKingdomBuilding(player, 4);
        }
      }

      // Retreat threshold (#52.8: once ~65% of attackers fall, survivors retreat!)
      const retreatThreshold = Math.max(2, Math.floor(siege.initialAttackers * 0.32));
      if (siege.remainingAttackers <= retreatThreshold) {
        const survivors = siege.remainingAttackers;
        const attRt = pol.polities[siege.attackerId];
        if (attRt) {
          if (survivors > 0) attRt.reserves += survivors;
          attRt.warExhaustionPct = Math.min(100, (attRt.warExhaustionPct ?? 0) + 18);
        }
        pol.expeditions = pol.expeditions.filter((e) => e.id !== siege.id);
        pushWorldNews(
          pol,
          'siege',
          `Vítězná obrana ${player.ownKingdom.name}! Vojsko ${attMeta.shortName} ustupuje`,
          `Obránci${
            siege.darkAllyFactionId ? ` s pomocí frakce ${POLITY_META[siege.darkAllyFactionId].shortName}` : ''
          } odrazili útok. Zbylých ${survivors} útočníků se stahuje za hranice.`,
          playSec,
          clock.day,
          clock.timeText,
          ['player_kingdom', siege.attackerId]
        );
        recordPlayerChronicle(
          player,
          'kingdom',
          `Odraženo obléhání (${attMeta.shortName})`,
          `Obrana království ${player.ownKingdom.name} přemohla výpravu ${attMeta.name}.`,
          clock.day
        );
        opts.onImportantEvent?.(
          `OBRANA USPĚLA! Zbylí vojáci ${attMeta.shortName} se stahují od tvého království!`,
          'gold'
        );
        pol.activePlayerSiege = null;
      } else if (siege.remainingDefenders <= 0 && distPlayerToHome > 42) {
        // Attackers breach unguarded settlement, heavily damage buildings, pillage gold, and may OCCUPY the castle!
        damageRandomOwnKingdomBuilding(player, 26);
        damageRandomOwnKingdomBuilding(player, 22);
        damageRandomOwnKingdomBuilding(player, 18);
        const pillaged = Math.min(player.gold, 950);
        player.gold -= pillaged;
        pol.polities[siege.attackerId].treasuryGold += pillaged;

        const hasIntactWalls =
          player.ownKingdom.buildings.includes('walls') && (player.ownKingdom.buildingHealth?.walls ?? 100) > 20;
        const canOccupy = !hasIntactWalls && siege.remainingAttackers >= 6;
        if (canOccupy) {
          const garrisonLeave = Math.min(18, Math.max(6, Math.round(siege.remainingAttackers * 0.6)));
          player.ownKingdom.occupiedBy = siege.attackerId;
          player.ownKingdom.occupierTroops = garrisonLeave;
          pol.polities[siege.attackerId].mainArmy += Math.max(0, siege.remainingAttackers - garrisonLeave);
          pol.expeditions = pol.expeditions.filter((e) => e.id !== siege.id);
          pushWorldNews(
            pol,
            'siege',
            `PÁD HRADU! ${attMeta.shortName} obsadila ${player.ownKingdom.name}!`,
            `Posádka padla a hradby neudržely nápor. ${attMeta.shortName} zanechala okupační oddíl (${garrisonLeave} vojáků) a vyplenila ${pillaged} zl.!`,
            playSec,
            clock.day,
            clock.timeText,
            [siege.attackerId, 'player_kingdom']
          );
          recordPlayerChronicle(
            player,
            'kingdom',
            `Hrad ${player.ownKingdom.name} obsazen (${attMeta.shortName})`,
            `Nepřátelská vojska prolomila obranu a zanechala okupační posádku ${garrisonLeave} vojáků. Musíš hrad osvobodit!`,
            clock.day
          );
          opts.onImportantEvent?.(
            `TVŮJ HRAD BYL OBSADEN! ${attMeta.shortName} obsadila ${player.ownKingdom.name} (${garrisonLeave} okupantů, -${pillaged} zl.)! Vrať se domů a osvoboď ho!`,
            'danger'
          );
        } else {
          pol.polities[siege.attackerId].mainArmy += siege.remainingAttackers;
          pol.expeditions = pol.expeditions.filter((e) => e.id !== siege.id);
          pushWorldNews(
            pol,
            'siege',
            `${attMeta.shortName} prolomila obranu ${player.ownKingdom.name}!`,
            `Posádka padla, útočníci poškodili budovy a ukořistili ${pillaged} zlata před návratem na základnu.`,
            playSec,
            clock.day,
            clock.timeText,
            [siege.attackerId, 'player_kingdom']
          );
          opts.onImportantEvent?.(
            `Posádka ${player.ownKingdom.name} padla! Útočníci poškodili budovy (-${pillaged} zl.) a stáhli se.`,
            'danger'
          );
        }
        pol.activePlayerSiege = null;
      }
    }
  }

  // 2b. Recurring Royal & Territory Tax Payout every 45 seconds of active play time
  const lastTaxSec = pol.lastTaxPayoutPlaySec ?? 0;
  if (playSec - lastTaxSec >= 45) {
    pol.lastTaxPayoutPlaySec = playSec;
    const taxReport = computePlayerEmpireDailyTax(player);
    // 45s represents ~1/3 of an in-game fiscal cycle
    const goldPayout = Math.round(taxReport.totalDailyTax * 0.35);
    const foodPayout = Math.round(taxReport.totalDailyFood * 0.35);
    if (goldPayout > 0 || foodPayout > 0) {
      player.gold += goldPayout;
      const army = ensureSovereignArmy(player);
      army.foodStock = Math.min(500, army.foodStock + foodPayout);
      pol.totalEmpireTaxesEarned = (pol.totalEmpireTaxesEarned ?? 0) + goldPayout;
      if (goldPayout >= 40) {
        opts.onImportantEvent?.(
          `Vybrány královské daně z tvých území: +${goldPayout} zl.${foodPayout > 0 ? ` a +${foodPayout} zásob jídla` : ''}.`,
          'gold'
        );
      }
    }
  }

  // 3. Macro Strategic AI Decision Tick every 11 seconds of play time (#37, #41, #43, #53)
  if (playSec - pol.lastSimPlaySec < 11) return;
  pol.lastSimPlaySec = playSec;

  // 3a. Player kingdom passive auto-repair if enabled & player has workers/treasury (#43)
  if (player.ownKingdom?.owned && player.ownKingdom.autoRepairEnabled !== false && player.ownKingdom.buildingHealth) {
    const priorityRepair: OwnKingdomBuildingId[] = [
      'walls',
      'barracks',
      'granary',
      'cottage',
      'market',
      'forge',
      'keep',
    ];
    const damagedIds = (player.ownKingdom.buildings ?? []).filter(
      (bId) => (player.ownKingdom!.buildingHealth?.[bId] ?? 100) < 100
    );
    damagedIds.sort((a, b) => {
      const ia = priorityRepair.indexOf(a);
      const ib = priorityRepair.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    if (damagedIds.length > 0 && player.gold >= 120) {
      const fixId = damagedIds[0];
      player.ownKingdom.buildingHealth[fixId] = Math.min(
        100,
        (player.ownKingdom.buildingHealth[fixId] ?? 100) + 8
      );
      player.gold = Math.max(0, player.gold - 35);
    }
  }

  // 3b. Resolve offscreen expeditions that reached 'engaging' status (when far from player)
  for (const exp of pol.expeditions) {
    if (exp.status !== 'engaging') continue;
    if (exp.goal === 'attack_player_kingdom' || exp.goal === 'defend_player_kingdom') continue;
    const distToHero = Math.hypot(exp.currentTx - opts.playerTx, exp.currentTy - opts.playerTy);
    // If player is right next to the battle (<= 34 tiles), let on-screen entities fight visibly!
    if (distToHero <= 34) continue;

    const ownerMeta = POLITY_META[exp.ownerId];
    const ownerRt = pol.polities[exp.ownerId];

    if (exp.goal === 'raid_player_territory' && exp.targetTerritoryId) {
      const bt = (pol.borderTerritories ?? []).find((t) => t.id === exp.targetTerritoryId);
      if (!bt || bt.ownerId !== 'player_kingdom') {
        exp.status = 'returning';
        continue;
      }
      const structMult =
        bt.structure === 'fortified_garrison'
          ? 1.78
          : bt.structure === 'watchtower'
            ? 1.45
            : bt.structure === 'border_village'
              ? 1.18
              : 1.0;
      const hpScale = 0.55 + (bt.structureHpPct / 100) * 0.45;
      const atkPower = exp.troops * (1 + exp.unitTier * 0.14);
      const defPower = Math.max(1.5, bt.garrisonCount * 1.25 * structMult * hpScale);

      if (defPower >= atkPower) {
        // Player's border garrison & fortifications successfully repelled the raid!
        const defLosses = Math.min(bt.garrisonCount, Math.max(0, Math.round((atkPower / Math.max(1, defPower)) * bt.garrisonCount * 0.48)));
        bt.garrisonCount = Math.max(0, bt.garrisonCount - defLosses);
        bt.structureHpPct = Math.max(15, bt.structureHpPct - Math.round(6 + Math.random() * 8));
        const survivingAtk = Math.max(1, Math.round(exp.troops * 0.28));
        exp.troops = survivingAtk;
        exp.status = 'returning';
        ownerRt.warExhaustionPct = Math.min(100, (ownerRt.warExhaustionPct ?? 0) + 12);
        const bounty = 180 + Math.round(exp.initialTroops * 12);
        player.gold += bounty;
        pushWorldNews(
          pol,
          'battle',
          `Osada ${bt.name} odrazila nájezd frakce ${ownerMeta.shortName}!`,
          `Tvá posádka (${bt.garrisonCount} přeživších) rozbila útočící oddíl (${exp.initialTroops} vojáků) a ukořistila ${bounty} zl.`,
          playSec,
          clock.day,
          clock.timeText,
          ['player_kingdom', exp.ownerId]
        );
        opts.onImportantEvent?.(
          `OBRANA OSADY USPĚLA! ${bt.name} odrazila nájezd ${ownerMeta.shortName} (+${bounty} zl., zbývá ${bt.garrisonCount} stráží).`,
          'gold'
        );
      } else {
        // Attackers overwhelm the village, damage/destroy structures & capture/occupy it!
        const ratio = defPower / Math.max(1, atkPower);
        const atkLosses = Math.min(exp.troops - 2, Math.round(exp.troops * ratio * 0.62));
        const survivingAtk = Math.max(3, exp.troops - atkLosses);
        bt.garrisonCount = 0;
        const dmg = Math.round(36 + Math.random() * 24);
        bt.structureHpPct = Math.max(0, bt.structureHpPct - dmg);
        bt.ownerId = exp.ownerId;
        const leftGar = Math.min(bt.maxGarrison, Math.max(3, Math.round(survivingAtk * 0.55)));
        bt.garrisonCount = leftGar;
        exp.troops = Math.max(1, survivingAtk - leftGar);
        exp.status = 'returning';
        ownerRt.treasuryGold += Math.round(bt.dailyTaxGold * 1.4);
        const razedText = bt.structureHpPct <= 0 ? ' a vypálila budovy do základů' : ` (stav budov ${bt.structureHpPct}%)`;
        pushWorldNews(
          pol,
          'siege',
          `ZTRÁTA OSADY! ${ownerMeta.shortName} dobyla ${bt.name}!`,
          `Vojsko ${exp.commanderName} smetlo obranu osady ${bt.name}${razedText} a obsadilo ji (${leftGar} stráží).`,
          playSec,
          clock.day,
          clock.timeText,
          [exp.ownerId, 'player_kingdom']
        );
        recordPlayerChronicle(
          player,
          'kingdom',
          `Ztracena osada ${bt.name} (${ownerMeta.shortName})`,
          `Nepřátelský nájezd přemohl posádku osady ${bt.name}${razedText}. Můžeš ji znovu dobýt!`,
          clock.day
        );
        opts.onImportantEvent?.(
          `OSADA DOBYTA! ${ownerMeta.shortName} obsadila ${bt.name}${razedText}! Můžeš ji vyrazit dobýt zpět.`,
          'danger'
        );
      }
      continue;
    }

    if (exp.goal === 'retake_player_city' && exp.targetRealmId && exp.targetRealmId !== 'monsters' && exp.targetRealmId !== 'player_kingdom') {
      const targetId = exp.targetRealmId as KingdomRealmId;
      const occ = pol.occupiedCities?.[targetId];
      const tMeta = POLITY_META[targetId];
      const tRt = pol.polities[targetId];
      if (!occ && tRt?.conqueredBy !== 'player_kingdom') {
        exp.status = 'returning';
        continue;
      }

      const wallsLvl = occ?.cityBuildings?.walls ?? 0;
      const barracksLvl = occ?.cityBuildings?.barracks ?? 0;
      const govDef = CITY_GOVERNOR_DEFS[occ?.governorId ?? 'direct_king'];
      const garCount = (occ?.garrisonAssigned ?? 0) + Math.round((tRt?.garrison ?? 0) * 0.45);
      const wallMult = 1 + wallsLvl * 0.30; // Lv.5 city walls => 2.5x defense!
      const barracksMult = 1 + barracksLvl * 0.14;
      const atkPower = exp.troops * (1 + exp.unitTier * 0.16);
      const defPower = Math.max(4, garCount * 1.35 * wallMult * barracksMult * govDef.defenseMult + wallsLvl * 7);

      if (defPower >= atkPower) {
        // City walls & garrison held off the counter-siege!
        const defLossRatio = Math.min(0.55, (atkPower / Math.max(1, defPower)) * 0.5);
        if (occ) {
          occ.garrisonAssigned = Math.max(0, Math.round(occ.garrisonAssigned * (1 - defLossRatio)));
          occ.prosperityPct = Math.max(20, occ.prosperityPct - 5);
        }
        exp.troops = Math.max(2, Math.round(exp.troops * 0.25));
        exp.status = 'returning';
        ownerRt.warExhaustionPct = Math.min(100, (ownerRt.warExhaustionPct ?? 0) + 18);
        const bounty = 320 + Math.round(exp.initialTroops * 14);
        player.gold += bounty;
        pushWorldNews(
          pol,
          'siege',
          `Město ${tMeta.name} odrazilo protiútok frakce ${ownerMeta.shortName}!`,
          `${wallsLvl > 0 ? `Městské hradby (Lv.${wallsLvl}) a posádka` : 'Posádka města'} udržely ${tMeta.shortName} proti ${exp.initialTroops} útočníkům (+${bounty} zl.).`,
          playSec,
          clock.day,
          clock.timeText,
          ['player_kingdom', exp.ownerId, targetId]
        );
        opts.onImportantEvent?.(
          `MĚSTO UDRŽENO! ${tMeta.name} odrazilo protiútok ${ownerMeta.shortName}${wallsLvl > 0 ? ` díky hradbám Lv.${wallsLvl}` : ''} (+${bounty} zl.)!`,
          'gold'
        );
      } else {
        // City defense overwhelmed — damage walls/buildings and if enough attackers survive, RECAPTURE the city!
        const ratio = defPower / Math.max(1, atkPower);
        const survivingAtk = Math.max(4, Math.round(exp.troops * (1 - ratio * 0.58)));
        // Damage city walls & buildings
        if (occ?.cityBuildings && (occ.cityBuildings.walls ?? 0) > 0) {
          occ.cityBuildings.walls = Math.max(0, (occ.cityBuildings.walls ?? 1) - 1);
        }
        for (const fb of getForeignBuildingsForRealm(pol, targetId)) {
          fb.healthPct = Math.max(15, fb.healthPct - 28);
        }

        if (survivingAtk >= 6) {
          // City is recaptured/liberated by enemy kingdom!
          if (pol.occupiedCities?.[targetId]) {
            delete pol.occupiedCities[targetId];
          }
          tRt.conqueredBy = exp.ownerId === targetId ? null : exp.ownerId;
          tRt.garrison = Math.max(20, survivingAtk * 2);
          tRt.mainArmy = Math.max(16, tRt.mainArmy + survivingAtk);
          tRt.foodSupply = Math.max(45, tRt.foodSupply);
          exp.troops = Math.max(2, Math.round(survivingAtk * 0.35));
          exp.status = 'returning';
          pushWorldNews(
            pol,
            'siege',
            `PÁD DOBYTÉHO MĚSTA! ${ownerMeta.shortName} znovu obsadila ${tMeta.name}!`,
            `Protiútok ${exp.commanderName} prolomil městskou posádku a vytrhl ${tMeta.name} z tvé nadvlády!`,
            playSec,
            clock.day,
            clock.timeText,
            [exp.ownerId, targetId, 'player_kingdom']
          );
          recordPlayerChronicle(
            player,
            'kingdom',
            `Ztraceno město ${tMeta.name} (${ownerMeta.shortName})`,
            `Nepřátelská armáda ${ownerMeta.name} prolomila obranu a znovu ovládla ${tMeta.name}.`,
            clock.day
          );
          opts.onImportantEvent?.(
            `MĚSTO PADLO! ${ownerMeta.shortName} prolomila obranu a znovu obsadila ${tMeta.name}!`,
            'danger'
          );
        } else {
          if (occ) {
            occ.garrisonAssigned = 0;
            occ.prosperityPct = Math.max(15, occ.prosperityPct - 18);
          }
          exp.troops = survivingAtk;
          exp.status = 'returning';
          opts.onImportantEvent?.(
            `${ownerMeta.shortName} poškodila hradby města ${tMeta.name} a zničila posádku, ale neměla sílu město udržet!`,
            'danger'
          );
        }
      }
      continue;
    }

    if (exp.goal === 'clear_monsters' || exp.goal === 'border_patrol') {
      const losses = Math.min(exp.troops - 2, Math.floor(Math.random() * 4));
      exp.troops = Math.max(2, exp.troops - losses);
      exp.status = 'returning';
      ownerRt.treasuryGold += 380;
      ownerRt.foodSupply = Math.min(100, ownerRt.foodSupply + 3);
      pushWorldNews(
        pol,
        'monsters',
        `${ownerMeta.shortName} vyčistila pohraničí od monster`,
        `${exp.commanderName} rozprášil smečku nestvůr u souřadnic [${exp.toTx}, ${exp.toTy}] (ztráty: ${losses} vojáků).`,
        playSec,
        clock.day,
        clock.timeText,
        [exp.ownerId]
      );
    } else if (exp.goal === 'raid_kingdom' && exp.targetRealmId && exp.targetRealmId !== 'monsters' && exp.targetRealmId !== 'player_kingdom') {
      const defId = exp.targetRealmId;
      const defMeta = POLITY_META[defId];
      const defRt = pol.polities[defId];

      // Instead of resolving instantaneously in 1 frame, open a live multi-minute WorldFieldBattle if battle slots permit!
      if (!pol.fieldBattles) pol.fieldBattles = [];
      const alreadyFightingHere = pol.fieldBattles.some(
        (fb) =>
          (fb.sideAId === exp.ownerId && fb.sideBId === defId) ||
          (fb.sideAId === defId && fb.sideBId === exp.ownerId)
      );
      const defSample = Math.min(defRt.garrison + defRt.borderPatrols, Math.max(6, Math.round(exp.troops * 1.02)));
      if (pol.fieldBattles.length < 3 && !alreadyFightingHere && defSample >= 5) {
        const defTerritories = (pol.borderTerritories ?? []).filter((bt) => bt.ownerId === defId);
        const targetBt = defTerritories[0];
        const rawBTx = targetBt ? targetBt.tx : Math.round(defMeta.capitalTx + (exp.fromTx > defMeta.capitalTx ? 24 : -24));
        const rawBTy = targetBt ? targetBt.ty + 5 : defMeta.capitalTy + 22;
        const openB = snapPoliticsTileToOpenGround(rawBTx, rawBTy, 30);
        const bTx = openB.tx;
        const bTy = openB.ty;
        const fromGar = Math.min(defRt.garrison, Math.ceil(defSample * 0.5));
        const fromPat = Math.min(defRt.borderPatrols, defSample - fromGar);
        defRt.garrison = Math.max(0, defRt.garrison - fromGar);
        defRt.borderPatrols = Math.max(0, defRt.borderPatrols - fromPat);

        pol.fieldBattles.push({
          id: `fb_raid_${exp.ownerId}_${defId}_${Date.now()}`,
          title: targetBt
            ? `Bitva o ${targetBt.name}`
            : `Bitva před branami ${defMeta.capitalName}`,
          locationLabel: targetBt ? targetBt.name : `Předměstí ${defMeta.capitalName}`,
          tx: bTx,
          ty: bTy,
          sideAId: exp.ownerId,
          sideATroops: exp.troops,
          sideAInitial: exp.troops,
          sideBId: defId,
          sideBTroops: Math.max(5, fromGar + fromPat),
          sideBInitial: Math.max(5, fromGar + fromPat),
          territoryId: targetBt?.id,
          startedAtPlaySec: playSec,
          lastSkirmishPlaySec: playSec,
        });
        exp.troops = 0; // Consumed into active WorldFieldBattle!
        const allyDefending =
          isPlayerOwnedRealm(pol, defId) ||
          getDiplomaticTreaty(pol, 'player_kingdom', defId) === 'alliance' ||
          getDiplomaticTreaty(pol, 'player_kingdom', exp.ownerId) === 'alliance';
        pushWorldNews(
          pol,
          'battle',
          `BITVA PROBÍHÁ: ${ownerMeta.shortName} (${exp.initialTroops}) útočí na ${defMeta.shortName} (${Math.max(5, fromGar + fromPat)})!`,
          `Střet probíhá u ${targetBt ? targetBt.name : defMeta.capitalName} [${bTx}, ${bTy}]. Otevři mapu nebo vyraz přímo do boje!`,
          playSec,
          clock.day,
          clock.timeText,
          [exp.ownerId, defId]
        );
        if (allyDefending) {
          opts.onImportantEvent?.(
            `BITVA SPOJENCE: ${ownerMeta.shortName} napadla ${defMeta.shortName} u ${targetBt ? targetBt.name : defMeta.capitalName}! Připoj se na pomoc!`,
            'danger'
          );
        }
        continue;
      }

      const atkPower = exp.troops * (0.9 + exp.unitTier * 0.22);
      const defPower = defSample * (0.95 + defMeta.unitTier * 0.22) * (0.8 + (defRt.cityIntegrityPct / 100) * 0.35);

      if (atkPower > defPower) {
        const atkLoss = Math.max(2, Math.round(exp.troops * 0.28));
        const defLoss = Math.max(4, Math.round(defSample * 0.48));
        exp.troops = Math.max(2, exp.troops - atkLoss);
        // True soldier deaths — no artificial immortal floor!
        defRt.garrison = Math.max(0, defRt.garrison - Math.ceil(defLoss * 0.6));
        defRt.borderPatrols = Math.max(0, defRt.borderPatrols - Math.floor(defLoss * 0.4));
        const defBlds = getForeignBuildingsForRealm(pol, defId).filter((b) => b.healthPct > 0);
        if (defBlds.length > 0) {
          const hitBld = defBlds.find((b) => b.kind === 'gate' || b.kind === 'walls') ?? defBlds[0];
          hitBld.healthPct = Math.max(0, hitBld.healthPct - 26);
          defRt.cityIntegrityPct = getForeignRealmInfrastructureEffects(pol, defId).avgIntegrityPct;
        } else {
          defRt.cityIntegrityPct = Math.max(10, defRt.cityIntegrityPct - 16);
        }
        const loot = Math.min(defRt.treasuryGold, 950);
        defRt.treasuryGold -= loot;
        ownerRt.treasuryGold += loot;
        adjustDiplomaticRelation(pol, exp.ownerId, defId, -12);

        // AI-vs-AI Conquest: First conquer rival border territories; once borders fall or capital collapses, take over rival kingdom!
        const defTerritories = (pol.borderTerritories ?? []).filter((bt) => bt.ownerId === defId);
        if (defTerritories.length > 0) {
          const seized = defTerritories[0];
          seized.ownerId = exp.ownerId;
          seized.garrisonCount = Math.min(seized.maxGarrison, Math.max(4, Math.min(6, exp.troops - 2)));
          seized.structureHpPct = Math.max(45, seized.structureHpPct - 20);
          defRt.controlledOutposts = Math.max(0, defRt.controlledOutposts - 1);
          ownerRt.controlledOutposts += 1;
          pushWorldNews(
            pol,
            'siege',
            `${ownerMeta.shortName} dobyla pohraniční území „${seized.name}“ od ${defMeta.shortName}!`,
            `${exp.commanderName} porazil obránce (-${defLoss} vojáků) a vztyčil praporce ${ownerMeta.name} na dobytém území.`,
            playSec,
            clock.day,
            clock.timeText,
            [exp.ownerId, defId]
          );
        } else if (
          defRt.conqueredBy !== exp.ownerId &&
          !isPlayerOwnedRealm(pol, defId) &&
          (getTotalPolitySoldiers(defRt) <= 22 || defRt.cityIntegrityPct <= 42 || defRt.garrison <= 10)
        ) {
          defRt.conqueredBy = exp.ownerId;
          sanitizeConqueredRealmTreaties(pol, player);
          const empireSize = getAiEmpireRealmIds(pol, exp.ownerId).length;
          pushWorldNews(
            pol,
            'siege',
            `PÁD KRÁLOVSTVÍ: ${ownerMeta.name} dobylo a převzalo ${defMeta.name}!`,
            `Po prolomení hradeb ${defMeta.capitalName} přešla koruna i daňové výnosy ${defMeta.shortName} pod říši ${ownerMeta.shortName} (nyní ovládá ${empireSize} království).`,
            playSec,
            clock.day,
            clock.timeText,
            [exp.ownerId, defId]
          );
          opts.onImportantEvent?.(
            `SVĚTOVÁ UDÁLOST: ${ownerMeta.name} porazilo a připojilo ${defMeta.name} (ovládá již ${empireSize} království)!`,
            'info'
          );
        } else {
          pushWorldNews(
            pol,
            'battle',
            `Výprava ${ownerMeta.shortName} poškodila opevnění ${defMeta.shortName}!`,
            `${exp.commanderName} prorazil obranu ${defMeta.capitalName} (-${defLoss} obránců, stav budov ${defRt.cityIntegrityPct} %).`,
            playSec,
            clock.day,
            clock.timeText,
            [exp.ownerId, defId]
          );
        }
      } else {
        const atkLoss = Math.max(4, Math.round(exp.troops * 0.52));
        const defLoss = Math.max(2, Math.round(defSample * 0.22));
        exp.troops = Math.max(1, exp.troops - atkLoss);
        defRt.borderPatrols = Math.max(0, defRt.borderPatrols - defLoss);
        pushWorldNews(
          pol,
          'battle',
          `${defMeta.shortName} odrazila útok vojska ${ownerMeta.shortName}`,
          `Posádka ${defMeta.capitalName} pod vedením ${defMeta.commanderName} přinutila útočníky k ústupu (-${atkLoss} útočníků).`,
          playSec,
          clock.day,
          clock.timeText,
          [defId, exp.ownerId]
        );
      }
      exp.status = 'returning';
    } else if (exp.goal === 'aid_ally' && exp.targetRealmId && exp.targetRealmId !== 'monsters' && exp.targetRealmId !== 'player_kingdom') {
      const allyRt = pol.polities[exp.targetRealmId];
      allyRt.garrison += Math.round(exp.troops * 0.5);
      allyRt.cityIntegrityPct = Math.min(100, allyRt.cityIntegrityPct + 8);
      exp.troops = Math.max(2, Math.round(exp.troops * 0.5));
      exp.status = 'returning';
    }
  }

  // 3c. Advance Physical Supply Caravans & Wartime Interceptions (#40, #47, #51)
  tickWorldSupplyCaravans(player, pol, clock, opts);

  // 3d. Occupied Cities Economy, Garrison Check, Cause-Driven Rebellions & Refugee Return (#49 & #51)
  tickOccupiedCitiesAndRebellions(player, pol, clock, opts);

  // 3e. Automatic Priority Building Repairs across ALL 8 Foreign Cities (#43: 1. Walls/Gates -> 2. Barracks -> 3. Warehouses -> 4. Palace/Homes -> 5. Forges/Shops)
  for (const rId of ALL_POLITY_IDS) {
    tickForeignCityPriorityRepairs(pol, rId, getPolityRulerStatus(player, rId), clock, playSec);
  }

  // 3f. Logical Kingdom Economy, Army Upkeep, Food Consumption, Paid Recruitment & War Exhaustion
  // Dead soldiers NEVER respawn for free — kingdoms earn real taxes + trade, pay real upkeep, eat real food,
  // and ONLY buy replacements from treasuryGold at intact barracks!
  for (const rId of ALL_POLITY_IDS) {
    const pMeta = POLITY_META[rId];
    const pRt = pol.polities[rId];
    const pRuler = getPolityRulerStatus(player, rId);
    const pInfra = getForeignRealmInfrastructureEffects(pol, rId);
    const pOccupiedByPlayer = Boolean(pol.occupiedCities?.[rId]) || pRt.conqueredBy === 'player_kingdom';

    if (pOccupiedByPlayer) {
      pRt.warExhaustionPct = 0;
      pRt.lastNetIncome = 0;
      continue;
    }

    if (pRuler.state === 'power_vacuum') {
      pRt.foodSupply = Math.max(14, pRt.foodSupply - 2);
      pRt.warExhaustionPct = Math.min(100, (pRt.warExhaustionPct ?? 0) + 5);
      pRt.lastNetIncome = -40;
      continue;
    }

    const econ = computePolityEconomySnapshot(player, pol, rId);
    const ownedTerritories = (pol.borderTerritories ?? []).filter((bt) => bt.ownerId === rId);

    // Tribute transfer if vassal of another AI kingdom
    if (econ.tributePaid > 0 && pRt.conqueredBy && pRt.conqueredBy !== 'player_kingdom' && pRt.conqueredBy !== rId) {
      const overlordRt = pol.polities[pRt.conqueredBy];
      if (overlordRt) overlordRt.treasuryGold += econ.tributePaid;
    }

    // Apply net treasury income (with seasonal trade modifier)
    const seasonalNet = Math.round(econ.netIncome + econ.tradeBonus * (season.tradeMult - 1));
    pRt.treasuryGold = Math.max(0, pRt.treasuryGold + seasonalNet);
    pRt.lastNetIncome = seasonalNet;

    // Apply seasonal food supply & real population growth/decline!
    const seasonalFoodDelta =
      season.id === 'winter'
        ? econ.foodDelta - 3
        : season.id === 'autumn'
          ? econ.foodDelta + 4
          : econ.foodDelta;
    pRt.foodSupply = Math.max(5, Math.min(100, pRt.foodSupply + seasonalFoodDelta));
    const popMax = pRt.maxPopulation ?? BASE_KINGDOM_POPULATION[rId].max;
    const popCur = pRt.population ?? BASE_KINGDOM_POPULATION[rId].start;
    const seasonalPopDelta = Math.round(
      econ.populationDelta > 0 ? econ.populationDelta * season.popMult : econ.populationDelta
    );
    pRt.population = Math.max(350, Math.min(popMax, popCur + seasonalPopDelta));

    // Logical starvation / bankruptcy attrition (cannot maintain huge armies with zero food or massive unpaid deficit!)
    if (pRt.foodSupply <= 15 && econ.curTroops > 14) {
      if (pRt.mainArmy > 8) pRt.mainArmy -= 1;
      else if (pRt.garrison > 8) pRt.garrison -= 1;
    } else if (pRt.treasuryGold === 0 && econ.netIncome <= -35 && econ.curTroops > 18) {
      if (pRt.mainArmy > 10) pRt.mainArmy -= 1;
    }

    // Paid soldier purchase strictly from treasuryGold (requires intact barracks, food >= 22%, and enough gold!)
    if (econ.recruitStatus === 'recruiting' && pRt.treasuryGold >= econ.unitCost) {
      // 1) Reinforce under-garrisoned border territories first
      const weakBorder = ownedTerritories.find(
        (bt) => bt.garrisonCount < Math.min(bt.maxGarrison, 6) && bt.structureHpPct > 0
      );
      if (weakBorder && pRt.treasuryGold >= econ.unitCost) {
        pRt.treasuryGold -= econ.unitCost;
        weakBorder.garrisonCount += 1;
        pRt.totalPurchasedSoldiers = (pRt.totalPurchasedSoldiers ?? 0) + 1;
        pRt.lastRecruitPurchaseSec = playSec;
      }

      // 2) Buy 1–2 soldiers for main kingdom garrison / army if below cap & budget permits
      const curNow = getTotalPolitySoldiers(pRt);
      if (curNow < econ.maxTroopCap && pRt.treasuryGold >= econ.unitCost) {
        // Forge intact lets barracks train up to 2 per cycle; destroyed forge slows training to 1
        const batchCap = pInfra.forgeDestroyed ? 1 : 2;
        const canBuy = Math.min(
          batchCap,
          econ.maxTroopCap - curNow,
          Math.floor(pRt.treasuryGold / econ.unitCost)
        );
        if (canBuy > 0) {
          pRt.treasuryGold -= canBuy * econ.unitCost;
          if (pRt.garrison < 36) {
            pRt.garrison += canBuy;
          } else if (pRt.borderPatrols < 16) {
            pRt.borderPatrols += canBuy;
          } else {
            pRt.mainArmy += canBuy;
          }
          pRt.pendingBarracksSpawns = Math.min(8, (pRt.pendingBarracksSpawns ?? 0) + canBuy);
          pRt.totalPurchasedSoldiers = (pRt.totalPurchasedSoldiers ?? 0) + canBuy;
          pRt.lastRecruitPurchaseSec = playSec;
        }
      }
    }

    // Dynamic War Exhaustion, AI Peace Offers & Formal Kingdom CAPITULATION / SURRENDER!
    if (isAtWarWithPlayer(player, rId)) {
      let exDelta = 2;
      if (econ.curTroops < 55) exDelta += 4;
      if (pRt.treasuryGold < 400) exDelta += 4;
      if (pRt.foodSupply < 35) exDelta += 4;
      if (pInfra.barracksDestroyed || pInfra.avgIntegrityPct < 65) exDelta += 5;
      const lostHomeVillages = (pol.borderTerritories ?? []).filter(
        (bt) => bt.homeRealmId === rId && bt.ownerId === 'player_kingdom'
      ).length;
      exDelta += lostHomeVillages * 3;
      pRt.warExhaustionPct = Math.min(100, (pRt.warExhaustionPct ?? 0) + exDelta);

      // 1) FORMAL SURRENDER / CAPITULATION when kingdom is critically crushed!
      if (!pol.pendingSurrenderOffers) pol.pendingSurrenderOffers = [];
      const alreadySurrendered = pol.pendingSurrenderOffers.some((s) => s.realmId === rId);
      const isCriticallyCrushed =
        (pRt.warExhaustionPct ?? 0) >= 82 ||
        econ.curTroops <= 24 ||
        (pInfra.avgIntegrityPct <= 45 && pRuler.state !== 'king_reigning');
      if (!alreadySurrendered && isCriticallyCrushed && !pMeta.safeNeutralZone) {
        const surrenderGold = Math.min(3500, Math.max(600, Math.round(pRt.treasuryGold * 0.65)));
        const sReason =
          econ.curTroops <= 24
            ? 'Armáda je zničena a nemá jak bránit město'
            : pInfra.avgIntegrityPct <= 45
              ? 'Pevnost i hradby jsou rozbořené'
              : 'Říše se zhroutila pod tíhou válečného vyčerpání';
        pol.pendingSurrenderOffers.push({
          realmId: rId,
          offeredGold: surrenderGold,
          createdAtPlaySec: playSec,
          reason: sReason,
          remainingTroops: econ.curTroops,
          population: pRt.population ?? BASE_KINGDOM_POPULATION[rId].start,
        });
        // Clear lesser peace offer if they now offer full surrender!
        if (pol.pendingPeaceOffers?.length) {
          pol.pendingPeaceOffers = pol.pendingPeaceOffers.filter((o) => o.realmId !== rId);
        }
        pushWorldNews(
          pol,
          'diplomacy',
          `KAPITULACE! ${pMeta.name} se chce vzdát pod tvou korunu!`,
          `${pMeta.rulerName} nabízí kapitulaci a ${surrenderGold} zl. (${sReason}). Otevři Svět a Politiku a rozhodni o jejich osudu!`,
          playSec,
          clock.day,
          clock.timeText,
          [rId, 'player_kingdom']
        );
        opts.onImportantEvent?.(
          `KAPITULACE! ${pMeta.name} se vzdává a žádá o milost! Rozhodni v Politice (K).`,
          'gold'
        );
      } else {
        // 2) Exhausted warring kingdom offers peace + real gold reparations!
        if (!pol.pendingPeaceOffers) pol.pendingPeaceOffers = [];
        const alreadyOffered = pol.pendingPeaceOffers.some((o) => o.realmId === rId);
        if (!alreadyOffered && !alreadySurrendered && (pRt.warExhaustionPct ?? 0) >= 60 && pol.activeForeignSiege?.realmId !== rId) {
          const offeredGold = Math.min(2400, Math.max(350, Math.round(pRt.treasuryGold * 0.42)));
          const reason =
            pInfra.barracksDestroyed
              ? 'Kasárna jsou v troskách a nemohou verbovat'
              : pRt.foodSupply < 35
                ? 'Říši docházejí zásoby jídla pro armádu'
                : pRt.treasuryGold < 400
                  ? 'Královská pokladna je téměř prázdná'
                  : 'Vysoké válečné ztráty vyčerpaly armádu';
          pol.pendingPeaceOffers.push({
            realmId: rId,
            offeredGold,
            createdAtPlaySec: playSec,
            reason,
          });
          pushWorldNews(
            pol,
            'diplomacy',
            `MÍROVÁ NABÍDKA: ${pMeta.shortName} žádá o mír (+${offeredGold} zl. reparací)!`,
            `${pMeta.rulerName} vyslal posla s nabídkou míru a válečným odškodněním ${offeredGold} zl. (${reason}).`,
            playSec,
            clock.day,
            clock.timeText,
            [rId, 'player_kingdom']
          );
          opts.onImportantEvent?.(
            `MÍROVÁ NABÍDKA: ${pMeta.shortName} nabízí mír a ${offeredGold} zl. reparací! Otevři Svět a Politiku (K).`,
            'quest'
          );
        }
      }
    } else {
      pRt.warExhaustionPct = Math.max(0, (pRt.warExhaustionPct ?? 0) - 6);
      if (pol.pendingPeaceOffers?.length) {
        pol.pendingPeaceOffers = pol.pendingPeaceOffers.filter((o) => o.realmId !== rId);
      }
      if (pol.pendingSurrenderOffers?.length) {
        pol.pendingSurrenderOffers = pol.pendingSurrenderOffers.filter((o) => o.realmId !== rId);
      }
    }
  }

  pol.expeditions = pol.expeditions.filter((e) => e.troops > 0);

  // 3f-extra: Periodic dynamic ruler kingdom dilemma / event (every ~180s when player rules a kingdom at Lv. 40+)
  maybeSpawnKingdomEvent(player, pol, clock, opts);

  // 3g. Autonomous Expedition & Patrol Dispatch across kingdoms (including friendly patrols from player's conquered provinces!)
  const eligibleActors = ALL_POLITY_IDS.filter((rId) => {
    const rRt = pol.polities[rId];
    if (isPlayerOwnedRealm(pol, rId)) {
      return rRt.borderPatrols + rRt.garrison >= 14;
    }
    return (
      !rRt.conqueredBy &&
      getPolityRulerStatus(player, rId).state !== 'power_vacuum'
    );
  });
  if (eligibleActors.length === 0) return;

  const actorId = eligibleActors[Math.floor(Math.random() * eligibleActors.length)];
  const meta = POLITY_META[actorId];
  const rt = pol.polities[actorId];
  const infra = getForeignRealmInfrastructureEffects(pol, actorId);

  const myActiveExps = pol.expeditions.filter((e) => e.ownerId === actorId);
  if (myActiveExps.length >= 3 || pol.expeditions.length >= 16) {
    return;
  }

  // Player-conquered provinces send friendly provincial patrols along their roads & borders!
  if (isPlayerOwnedRealm(pol, actorId)) {
    if (rt.borderPatrols >= 8) {
      const sent = 8;
      rt.borderPatrols -= sent;
      const ang = Math.random() * Math.PI * 2;
      pol.expeditions.push({
        id: `exp_prov_${actorId}_${Date.now()}`,
        ownerId: actorId,
        targetRealmId: 'monsters',
        goal: 'border_patrol',
        label: `Provinční hlídka [TVÉ · ${meta.shortName}]`,
        commanderName: meta.commanderName,
        troops: sent,
        initialTroops: sent,
        unitTier: meta.unitTier,
        fromTx: meta.capitalTx,
        fromTy: meta.capitalTy,
        toTx: Math.max(90, Math.min(1910, Math.round(meta.capitalTx + Math.cos(ang) * 115))),
        toTy: Math.max(90, Math.min(1910, Math.round(meta.capitalTy + Math.sin(ang) * 115))),
        currentTx: meta.capitalTx,
        currentTy: meta.capitalTy,
        progress: 0.06,
        status: 'marching',
        createdAtPlaySec: playSec,
      });
    }
    return;
  }

  // Fair cooldown check for AI raids against player's holdings (NEVER below Level 40!)
  const canRaidPlayerHoldings =
    player.level >= 40 &&
    !meta.safeNeutralZone &&
    playSec - (pol.lastPlayerHoldingRaidSec ?? 0) >= 95 &&
    (isAtWarWithPlayer(player, actorId) ||
      (meta.category === 'good' && (player.karma ?? 0) <= -70 && (player.kingdomReputations?.[actorId] ?? 0) <= -30));

  if (canRaidPlayerHoldings && rt.mainArmy >= 20) {
    // 1) Try counter-siege to liberate a player-conquered city if enemy army is strong (>= 28)
    const playerConqueredCities = ALL_POLITY_IDS.filter(
      (cid) =>
        (Boolean(pol.occupiedCities?.[cid]) || pol.polities[cid]?.conqueredBy === 'player_kingdom') &&
        !pol.expeditions.some((e) => e.goal === 'retake_player_city' && e.targetRealmId === cid)
    );
    // 2) Try raiding a player-owned border village / watchtower / fort
    const playerBorderVillages = (pol.borderTerritories ?? []).filter(
      (bt) =>
        bt.ownerId === 'player_kingdom' &&
        !pol.expeditions.some((e) => e.goal === 'raid_player_territory' && e.targetTerritoryId === bt.id)
    );
    // Prefer reclaiming own homeland village first, then nearest village
    playerBorderVillages.sort((a, b) => {
      const aOwn = a.homeRealmId === actorId ? 0 : 1;
      const bOwn = b.homeRealmId === actorId ? 0 : 1;
      if (aOwn !== bOwn) return aOwn - bOwn;
      return Math.hypot(a.tx - meta.capitalTx, a.ty - meta.capitalTy) - Math.hypot(b.tx - meta.capitalTx, b.ty - meta.capitalTy);
    });

    const roll = Math.random();
    if (playerConqueredCities.length > 0 && rt.mainArmy >= 28 && roll < 0.34) {
      const targetCityId = playerConqueredCities[Math.floor(Math.random() * playerConqueredCities.length)];
      const tMeta = POLITY_META[targetCityId];
      const sent = Math.min(34, Math.max(16, Math.round(rt.mainArmy * 0.4)));
      rt.mainArmy -= sent;
      pol.lastPlayerHoldingRaidSec = playSec;
      pol.expeditions.push({
        id: `exp_retake_${actorId}_${targetCityId}_${Date.now()}`,
        ownerId: actorId,
        targetRealmId: targetCityId,
        goal: 'retake_player_city',
        label: `Protiútok na ${tMeta.shortName} (${meta.shortName})`,
        commanderName: meta.commanderName,
        troops: sent,
        initialTroops: sent,
        unitTier: meta.unitTier,
        fromTx: meta.capitalTx,
        fromTy: meta.capitalTy,
        toTx: tMeta.capitalTx,
        toTy: tMeta.capitalTy,
        currentTx: meta.capitalTx,
        currentTy: meta.capitalTy,
        progress: 0.08,
        status: 'marching',
        createdAtPlaySec: playSec,
      });
      pushWorldNews(
        pol,
        'siege',
        `PROTIÚTOK! ${meta.shortName} táhne osvobodit město ${tMeta.name}!`,
        `${meta.commanderName} vede ${sent} vojáků proti tvému městu ${tMeta.name}. Posil hradby nebo posádku!`,
        playSec,
        clock.day,
        clock.timeText,
        [actorId, targetCityId, 'player_kingdom']
      );
      opts.onImportantEvent?.(
        `POPLACH: ${meta.shortName} vyslala ${sent} vojáků dobýt zpět tvé město ${tMeta.name}!`,
        'danger'
      );
      dispatchAlliedDefenseAidIfAvailable(player, pol, { kind: 'occupied_city', realmId: targetCityId, tx: tMeta.capitalTx, ty: tMeta.capitalTy, label: tMeta.name }, clock, opts);
      return;
    }

    if (playerBorderVillages.length > 0 && rt.mainArmy >= 20 && roll < 0.72) {
      const targetBt = playerBorderVillages[0];
      const sent = Math.min(20, Math.max(8, Math.round(rt.mainArmy * 0.28)));
      rt.mainArmy -= sent;
      pol.lastPlayerHoldingRaidSec = playSec;
      pol.expeditions.push({
        id: `exp_raid_bt_${actorId}_${targetBt.id}_${Date.now()}`,
        ownerId: actorId,
        targetRealmId: 'player_kingdom',
        targetTerritoryId: targetBt.id,
        goal: 'raid_player_territory',
        label: `Nájezd na ${targetBt.name} (${meta.shortName})`,
        commanderName: meta.commanderName,
        troops: sent,
        initialTroops: sent,
        unitTier: meta.unitTier,
        fromTx: meta.capitalTx,
        fromTy: meta.capitalTy,
        toTx: targetBt.tx,
        toTy: targetBt.ty,
        currentTx: meta.capitalTx,
        currentTy: meta.capitalTy,
        progress: 0.1,
        status: 'marching',
        createdAtPlaySec: playSec,
      });
      pushWorldNews(
        pol,
        'siege',
        `NÁJEZD NA OSADU! ${meta.shortName} táhne na ${targetBt.name}!`,
        `Oddíl ${meta.commanderName} (${sent} vojáků) směřuje zničit nebo obsadit tvou osadu ${targetBt.name}.`,
        playSec,
        clock.day,
        clock.timeText,
        [actorId, 'player_kingdom']
      );
      opts.onImportantEvent?.(
        `POPLACH: ${meta.shortName} (${sent} vojáků) táhne na tvou osadu ${targetBt.name}! Rychle ji braň!`,
        'danger'
      );
      dispatchAlliedDefenseAidIfAvailable(player, pol, { kind: 'border_territory', territoryId: targetBt.id, tx: targetBt.tx, ty: targetBt.ty, label: targetBt.name }, clock, opts);
      return;
    }

    // 3) Otherwise launch a full siege against Player's Own Kingdom!
    if (player.ownKingdom?.owned && !player.ownKingdom.occupiedBy && !pol.activePlayerSiege && rt.mainArmy >= 26) {
      const sent = Math.min(40, Math.max(18, Math.round(rt.mainArmy * 0.42)));
      rt.mainArmy -= sent;
      pol.lastPlayerHoldingRaidSec = playSec;
      maybeLaunchPlayerSiege(player, pol, actorId, sent, clock, opts.playerPlotCoords);
      dispatchAlliedDefenseAidIfAvailable(
        player,
        pol,
        { kind: 'own_kingdom', tx: opts.playerPlotCoords.tx, ty: opts.playerPlotCoords.ty, label: player.ownKingdom.name },
        clock,
        opts
      );
      opts.onImportantEvent?.(
        `POPLACH: ${meta.name} vyslalo armádu (${sent} vojáků) proti tvému království!`,
        'danger'
      );
      return;
    }
  }

  // Neutral factions ONLY patrol their own territory against monsters (#38B, #54.4)
  if (meta.safeNeutralZone) {
    if (rt.borderPatrols >= 10) {
      const sent = 10;
      rt.borderPatrols -= sent;
      const ang = Math.random() * Math.PI * 2;
      pol.expeditions.push({
        id: `exp_${actorId}_${Date.now()}`,
        ownerId: actorId,
        targetRealmId: 'monsters',
        goal: 'border_patrol',
        label: `Obranná hlídka (${meta.shortName})`,
        commanderName: meta.commanderName,
        troops: sent,
        initialTroops: sent,
        unitTier: meta.unitTier,
        fromTx: meta.capitalTx,
        fromTy: meta.capitalTy,
        toTx: Math.max(80, Math.min(1920, Math.round(meta.capitalTx + Math.cos(ang) * 95))),
        toTy: Math.max(80, Math.min(1920, Math.round(meta.capitalTy + Math.sin(ang) * 95))),
        currentTx: meta.capitalTx,
        currentTy: meta.capitalTy,
        progress: 0.05,
        status: 'marching',
        createdAtPlaySec: playSec,
      });
    }
    return;
  }

  // Non-neutral kingdoms either fight wartime rivals, aid allies, or clear monsters
  const warTargets = ALL_POLITY_IDS.filter((otherId) => {
    if (otherId === actorId) return false;
    if (areRealmsUnderSameCrown(pol, actorId, otherId)) return false;
    const oMeta = POLITY_META[otherId];
    if (oMeta.safeNeutralZone) return false; // Never invade neutral safe zones (#38B)
    if (meta.pactOfTheDeep && oMeta.pactOfTheDeep) return false; // Pact of the Deep (#38C)
    return (
      getDiplomaticTreaty(pol, actorId, otherId) === 'war' ||
      getDiplomaticRelation(pol, actorId, otherId) <= -70
    );
  });

  if (warTargets.length > 0 && rt.mainArmy >= 28 && Math.random() < 0.58) {
    const targetId = warTargets[Math.floor(Math.random() * warTargets.length)];
    const tMeta = POLITY_META[targetId];
    const aiEmpireCount = Math.max(1, getAiEmpireRealmIds(pol, actorId).length);
    const empireMult = 1 + (aiEmpireCount - 1) * 0.22;
    const sent = Math.min(Math.round(48 * empireMult), Math.max(16, Math.round(rt.mainArmy * 0.34 * empireMult)));
    rt.mainArmy = Math.max(0, rt.mainArmy - sent);
    pol.expeditions.push({
      id: `exp_${actorId}_${Date.now()}`,
      ownerId: actorId,
      targetRealmId: targetId,
      goal: 'raid_kingdom',
      label: `Válečná výprava ${meta.shortName} → ${tMeta.shortName}`,
      commanderName: meta.commanderName,
      troops: sent,
      initialTroops: sent,
      unitTier: Math.max(1, meta.unitTier - (infra.forgeDestroyed ? 1 : 0)),
      fromTx: meta.capitalTx,
      fromTy: meta.capitalTy,
      toTx: tMeta.capitalTx,
      toTy: tMeta.capitalTy,
      currentTx: meta.capitalTx,
      currentTy: meta.capitalTy,
      progress: 0.04,
      status: 'marching',
      createdAtPlaySec: playSec,
    });
    pushWorldNews(
      pol,
      'battle',
      `${meta.shortName} vyslala vojenskou výpravu (${sent} vojáků) proti ${tMeta.shortName}`,
      `${meta.commanderName} vede oddíl z ${meta.capitalName} směrem k území ${tMeta.name}.`,
      playSec,
      clock.day,
      clock.timeText,
      [actorId, targetId]
    );
  } else if (rt.borderPatrols >= 12) {
    const sent = 12;
    rt.borderPatrols -= sent;
    const ang = Math.random() * Math.PI * 2;
    const dist = 90 + Math.random() * 85;
    pol.expeditions.push({
      id: `exp_${actorId}_${Date.now()}`,
      ownerId: actorId,
      targetRealmId: 'monsters',
      goal: 'clear_monsters',
      label: `Hraniční hlídka (${meta.shortName})`,
      commanderName: meta.commanderName,
      troops: sent,
      initialTroops: sent,
      unitTier: Math.max(1, meta.unitTier - (infra.forgeDestroyed ? 1 : 0)),
      fromTx: meta.capitalTx,
      fromTy: meta.capitalTy,
      toTx: Math.max(80, Math.min(1920, Math.round(meta.capitalTx + Math.cos(ang) * dist))),
      toTy: Math.max(80, Math.min(1920, Math.round(meta.capitalTy + Math.sin(ang) * dist))),
      currentTx: meta.capitalTx,
      currentTy: meta.capitalTy,
      progress: 0.05,
      status: 'marching',
      createdAtPlaySec: playSec,
    });
  }
}

// ============================================================================
// CHAPTER 43, 49, 50 & 51: FOREIGN CITY BUILDINGS, PHASED SIEGES,
// 7 OCCUPATION MODES, REGENTS, SUPPLY CARAVANS & REBELLIONS
// ============================================================================

export const FOREIGN_STRATEGIC_BUILDING_SPECS: {
  buildingId: string;
  realmId: KingdomRealmId;
  kind: ForeignBuildingKind;
  name: string;
}[] = [
  // Lumerie (Vesperhrad + Javorov)
  { buildingId: 'bld_vesper_gate_s', realmId: 'lumeria', kind: 'gate', name: 'Královská jižní brána Vesperhradu' },
  { buildingId: 'bld_vesper_tw_sw', realmId: 'lumeria', kind: 'walls', name: 'Jihozápadní bašta Vesperhradu' },
  { buildingId: 'bld_vesper_tw_se', realmId: 'lumeria', kind: 'walls', name: 'Jihovýchodní bašta Vesperhradu' },
  { buildingId: 'bld_vesper_library', realmId: 'lumeria', kind: 'barracks', name: 'Posádka a zbrojní sál Vesperhradu' },
  { buildingId: 'bld_vesper_forge', realmId: 'lumeria', kind: 'forge', name: 'Královská kovárna Vesperhradu' },
  { buildingId: 'bld_vesper_stall', realmId: 'lumeria', kind: 'warehouse', name: 'Královské sklady a tržiště Vesperhradu' },
  { buildingId: 'bld_vesper_castle', realmId: 'lumeria', kind: 'palace', name: 'Královský hrad Vesperhrad' },
  { buildingId: 'bld_gate_south', realmId: 'lumeria', kind: 'gate', name: 'Jižní hradní brána Javorova' },
  { buildingId: 'bld_forge', realmId: 'lumeria', kind: 'forge', name: 'Kovárna v Javorově' },
  { buildingId: 'bld_tower_e', realmId: 'lumeria', kind: 'walls', name: 'Východní strážní věž Javorova' },

  // Světlohrad (300×200)
  { buildingId: 'bld_sv_gate_e', realmId: 'svetlohrad', kind: 'gate', name: 'Východní královská brána Světlohradu' },
  { buildingId: 'bld_sv_gate_s', realmId: 'svetlohrad', kind: 'gate', name: 'Jižní královská brána Světlohradu' },
  { buildingId: 'bld_sv_igate_s', realmId: 'svetlohrad', kind: 'walls', name: 'Vnitřní hradba citadely Světlohradu' },
  { buildingId: 'bld_sv_barracks_e', realmId: 'svetlohrad', kind: 'barracks', name: 'Královská kasárna Zlaté gardy' },
  { buildingId: 'bld_sv_forge_e', realmId: 'svetlohrad', kind: 'forge', name: 'Královská zbrojnice a Zlatá výheň' },
  { buildingId: 'bld_sv_treasury_se', realmId: 'svetlohrad', kind: 'warehouse', name: 'Královská pokladnice a sklady' },
  { buildingId: 'bld_sv_keep', realmId: 'svetlohrad', kind: 'palace', name: 'Velký hrad Světlohradu' },

  // Vardonie, Horský svaz, Kmeny Hvozdu, Podzemní království, Eldervar, Démoničtí vlci, Pakt Stínů, Kostlivcovo království
  ...([
    'vardonia',
    'iron_clans',
    'free_tribes',
    'underdeep_realm',
    'eldervar',
    'demon_wolves',
    'shadow_pact',
    'bone_dominion',
  ] as KingdomRealmId[]).flatMap(
    (rId) => {
      const cap = POLITY_META[rId].capitalName;
      return [
        { buildingId: `bld_pol_${rId}_gate`, realmId: rId, kind: 'gate' as ForeignBuildingKind, name: `Hlavní brána (${cap})` },
        { buildingId: `bld_pol_${rId}_walls`, realmId: rId, kind: 'walls' as ForeignBuildingKind, name: `Obranná věž a hradby (${cap})` },
        { buildingId: `bld_pol_${rId}_tower_e`, realmId: rId, kind: 'walls' as ForeignBuildingKind, name: `Východní strážní věž (${cap})` },
        { buildingId: `bld_pol_${rId}_barracks`, realmId: rId, kind: 'barracks' as ForeignBuildingKind, name: `Kasárna posádky (${cap})` },
        { buildingId: `bld_pol_${rId}_forge`, realmId: rId, kind: 'forge' as ForeignBuildingKind, name: `Vojenská kovárna (${cap})` },
        { buildingId: `bld_pol_${rId}_warehouse`, realmId: rId, kind: 'warehouse' as ForeignBuildingKind, name: `Zásobovací sklad (${cap})` },
        { buildingId: `bld_pol_${rId}_stall`, realmId: rId, kind: 'warehouse' as ForeignBuildingKind, name: `Tržiště (${cap})` },
        { buildingId: `bld_pol_${rId}_keep`, realmId: rId, kind: 'palace' as ForeignBuildingKind, name: `Hlavní tvrz (${cap})` },
      ];
    }
  ),
];

export function createInitialForeignBuildings(): Record<string, ForeignCityBuildingState> {
  const map: Record<string, ForeignCityBuildingState> = {};
  for (const spec of FOREIGN_STRATEGIC_BUILDING_SPECS) {
    map[spec.buildingId] = {
      buildingId: spec.buildingId,
      realmId: spec.realmId,
      kind: spec.kind,
      name: spec.name,
      healthPct: 100,
      isRepairing: false,
    };
  }
  return map;
}

export function getForeignBuildingsForRealm(
  pol: WorldPoliticsState,
  realmId: KingdomRealmId
): ForeignCityBuildingState[] {
  const fb = pol.foreignBuildings ?? {};
  return Object.values(fb).filter((b) => b.realmId === realmId);
}

/** Chapter 43: Concrete military & economic consequences of damaged/destroyed buildings in a foreign city. */
export function getForeignRealmInfrastructureEffects(
  pol: WorldPoliticsState,
  realmId: KingdomRealmId
): {
  avgIntegrityPct: number;
  gateBreached: boolean;
  barracksMult: number;
  barracksDestroyed: boolean;
  forgeDestroyed: boolean;
  weaponPriceMult: number;
  wallsDefenseMult: number;
  warehouseMult: number;
} {
  const list = getForeignBuildingsForRealm(pol, realmId);
  if (list.length === 0) {
    return {
      avgIntegrityPct: 100,
      gateBreached: false,
      barracksMult: 1,
      barracksDestroyed: false,
      forgeDestroyed: false,
      weaponPriceMult: 1,
      wallsDefenseMult: 1,
      warehouseMult: 1,
    };
  }

  const avg = Math.round(list.reduce((s, b) => s + b.healthPct, 0) / list.length);
  const gates = list.filter((b) => b.kind === 'gate');
  const walls = list.filter((b) => b.kind === 'walls' || b.kind === 'gate');
  const barracks = list.filter((b) => b.kind === 'barracks');
  const forges = list.filter((b) => b.kind === 'forge');
  const warehouses = list.filter((b) => b.kind === 'warehouse');

  const avgOf = (arr: ForeignCityBuildingState[]) =>
    arr.length === 0 ? 100 : arr.reduce((s, b) => s + b.healthPct, 0) / arr.length;

  const gateBreached = gates.some((g) => g.healthPct <= 0);
  const barracksHp = avgOf(barracks);
  const forgeHp = avgOf(forges);
  const wallsHp = avgOf(walls);
  const warehouseHp = avgOf(warehouses);

  return {
    avgIntegrityPct: avg,
    gateBreached,
    barracksMult: getBuildingDamageMeta(barracksHp).efficiencyMult,
    barracksDestroyed: barracksHp <= 0,
    forgeDestroyed: forgeHp <= 0,
    weaponPriceMult: forgeHp <= 0 ? 1.55 : forgeHp < 50 ? 1.3 : 1.0,
    wallsDefenseMult: 0.52 + (wallsHp / 100) * 0.48,
    warehouseMult: 0.45 + (warehouseHp / 100) * 0.55,
  };
}

/** Chapter 50: Kings, Commanders, Regents, Player Crown & Power Vacuum after permanent king death. */
export function getPolityRulerStatus(
  player: PlayerState,
  realmId: KingdomRealmId
): {
  kingSlain: boolean;
  state: 'king_reigning' | 'player_ruled' | 'regent' | 'power_vacuum';
  leaderTitle: string;
  effectText: string;
} {
  const meta = POLITY_META[realmId];
  const pol = player.worldPolitics;
  const slain = Boolean(
    player.fallenRealms?.[realmId] ||
      (realmId === 'lumeria' && player.defeatedBosses?.includes('boss_aldemar')) ||
      (realmId === 'svetlohrad' && (player.conqueredGoodKingdom || player.defeatedBosses?.includes('boss_aurelius')))
  );

  // If the player conquered/owns this kingdom, the player (or appointed governor) rules it — NO power vacuum or collapse!
  if (pol && isPlayerOwnedRealm(pol, realmId)) {
    const occ = pol.occupiedCities?.[realmId];
    const govId: CityGovernorId = occ?.governorId ?? 'direct_king';
    const gov = CITY_GOVERNOR_DEFS[govId];
    const prosperous = (occ?.prosperityPct ?? 72) >= 45 && (occ?.unrestPct ?? 15) < 60;
    const leaderTitle =
      govId === 'direct_king'
        ? `Král ${player.name} (Nový vládce)`
        : `${gov.name} (Zástupce krále ${player.name})`;
    return {
      kingSlain: slain,
      state: 'player_ruled',
      leaderTitle,
      effectText: prosperous
        ? 'Království vzkvétá pod tvou korunou — obchod, kasárna i opravy běží podle tvých rozhodnutí.'
        : 'Království pod tvou korunou strádá (nízká prosperita nebo vysoký neklid) — věnuj mu péči nebo dosaď zástupce!',
    };
  }

  if (!slain) {
    return {
      kingSlain: false,
      state: 'king_reigning',
      leaderTitle: meta.rulerName,
      effectText: 'Plné velení armády, koordinované opravy měst a aktivní diplomacie.',
    };
  }

  // Lore-defined regents (#50: only existing lore councilors/commanders step in; otherwise power vacuum!)
  const regentByRealm: Partial<Record<KingdomRealmId, string>> = {
    lumeria: 'Regentská rada (Maršál Roland z Vesperhradu)',
    svetlohrad: 'Regent Velmistr Caelen (Řád Tichého plamene)',
    vardonia: 'Vojenský regent Hejtman Vavřinec',
    eldervar: 'Válečný správce Černý rytíř Morholt',
    underdeep_realm: 'Hlubinný správce Žulový strážce Kaelor',
    bone_dominion: 'Kostěný regent Vojevůdce Karrak',
  };

  const regent = regentByRealm[realmId];
  if (regent && !player.worldPolitics?.occupiedCities?.[realmId]) {
    return {
      kingSlain: true,
      state: 'regent',
      leaderTitle: `${regent} · původní král padl`,
      effectText: 'Původní král je mrtev. Regent dočasně drží obranu města, dokud korunu nepřevezme nový vládce.',
    };
  }

  return {
    kingSlain: true,
    state: 'power_vacuum',
    leaderTitle: 'Mocenské vakuum (bez vládce)',
    effectText: 'Původní vládce padl bez nástupce. Převezmi království pod svou korunu a dosaď novou vládu!',
  };
}

/**
 * Chapter 43: Priority Automatic Building Repairs in Foreign Cities.
 * Priority: 1. Walls & Gates -> 2. Barracks -> 3. Warehouses -> 4. Homes/Palace -> 5. Forges/Commercial
 */
function tickForeignCityPriorityRepairs(
  pol: WorldPoliticsState,
  realmId: KingdomRealmId,
  rulerStatus: ReturnType<typeof getPolityRulerStatus>,
  clock: { day: number; timeText: string },
  playSec: number
): void {
  const list = getForeignBuildingsForRealm(pol, realmId);
  if (list.length === 0) return;

  const rt = pol.polities[realmId];
  const underActiveSiege = pol.activeForeignSiege?.realmId === realmId;
  const canAffordRepair =
    !underActiveSiege &&
    rulerStatus.state !== 'power_vacuum' &&
    rt.treasuryGold >= 450 &&
    rt.foodSupply >= 28;

  for (const b of list) {
    b.isRepairing = false;
  }

  const damaged = list.filter((b) => b.healthPct < 100);
  if (damaged.length === 0) {
    rt.cityIntegrityPct = 100;
    return;
  }

  if (!canAffordRepair) {
    // Poor, starving, or leaderless kingdoms leave damaged buildings unrepaired long-term (#43)!
    rt.cityIntegrityPct = getForeignRealmInfrastructureEffects(pol, realmId).avgIntegrityPct;
    return;
  }

  const priorityRank: Record<ForeignBuildingKind, number> = {
    walls: 1,
    gate: 1,
    barracks: 2,
    warehouse: 3,
    palace: 4,
    forge: 5,
  };
  damaged.sort((a, b) => priorityRank[a.kind] - priorityRank[b.kind]);

  const target = damaged[0];
  target.isRepairing = true;
  const prev = target.healthPct;
  const step = rulerStatus.state === 'regent' ? 8 : 12;
  target.healthPct = Math.min(100, target.healthPct + step);
  rt.treasuryGold = Math.max(0, rt.treasuryGold - 260);
  rt.cityIntegrityPct = getForeignRealmInfrastructureEffects(pol, realmId).avgIntegrityPct;

  if (prev < 100 && target.healthPct >= 100) {
    target.isRepairing = false;
    pushWorldNews(
      pol,
      'economy',
      `${POLITY_META[realmId].shortName} opravila stavbu: ${target.name}`,
      `Stavební cech dokončil obnovu objektu ${target.name} (celkový stav města ${rt.cityIntegrityPct} %).`,
      playSec,
      clock.day,
      clock.timeText,
      [realmId]
    );
  }
}

/** Chapter 49: Starts a live in-world siege against a foreign city (closes gates, mans walls, calls relief!). */
export function startForeignCitySiege(
  player: PlayerState,
  realmId: KingdomRealmId,
  clock: { day: number; timeText: string }
): ActiveForeignCitySiegeState {
  const pol = ensureWorldPolitics(player);
  const meta = POLITY_META[realmId];
  const rt = pol.polities[realmId];
  const playSec = player.playTimeSec ?? 0;

  // Ensure war state is active when assaulting a foreign city (#40 & #49)
  if (getDiplomaticTreaty(pol, 'player_kingdom', realmId) !== 'war') {
    setDiplomaticTreaty(pol, 'player_kingdom', realmId, 'war');
    setDiplomaticRelation(pol, 'player_kingdom', realmId, -90);
    if (player.kingdomReputations) {
      player.kingdomReputations[realmId] = Math.max(-100, (player.kingdomReputations[realmId] ?? 0) - 45);
    }
    if (meta.safeNeutralZone) {
      rt.neutralityViolatedByPlayer = true;
      player.karma = Math.max(-100, (player.karma ?? 0) - 15);
    } else if (meta.category === 'good') {
      player.karma = Math.max(-100, (player.karma ?? 0) - 14);
    }
  }

  if (pol.activeForeignSiege && pol.activeForeignSiege.realmId === realmId) {
    return pol.activeForeignSiege;
  }

  const infra = getForeignRealmInfrastructureEffects(pol, realmId);
  const rulerStatus = getPolityRulerStatus(player, realmId);
  // Great powers (200+ troop pools like Eldervar, Světlohrad, Pakt Stínů, Lumerie) mobilize epic multi-wave sieges!
  const totalRealmPool = getTotalPolitySoldiers(rt);
  const intactBorderForts = (pol.borderTerritories ?? []).filter(
    (bt) => bt.ownerId === realmId && bt.garrisonCount > 0
  ).length;
  const baseDefenders = Math.max(
    14,
    Math.min(
      95,
      Math.round(rt.garrison * 0.55 + Math.min(40, rt.mainArmy * 0.35) + intactBorderForts * 6)
    )
  );
  const isGreatSiege = totalRealmPool >= 150 || baseDefenders >= 36;

  // Automatically mobilize player's allied kingdoms into the coalition assault!
  const alliedRealmsJoined: KingdomRealmId[] = [];
  let alliedReinforcements = 0;
  for (const allyId of ALL_POLITY_IDS) {
    if (allyId === realmId || isPlayerOwnedRealm(pol, allyId)) continue;
    const isAlly =
      getDiplomaticTreaty(pol, 'player_kingdom', allyId) === 'alliance' ||
      (getDiplomaticTreaty(pol, allyId, realmId) === 'war' &&
        getDiplomaticRelation(pol, 'player_kingdom', allyId) >= 35);
    if (!isAlly) continue;
    const allyRt = pol.polities[allyId];
    if (!allyRt || allyRt.mainArmy < 12) continue;
    const send = Math.min(28, Math.max(8, Math.round(allyRt.mainArmy * 0.25)));
    allyRt.mainArmy = Math.max(6, allyRt.mainArmy - send);
    alliedRealmsJoined.push(allyId);
    alliedReinforcements += send;
  }

  const siege: ActiveForeignCitySiegeState = {
    id: `fsiege_${realmId}_${Date.now()}`,
    realmId,
    cityName: meta.capitalName,
    phase: infra.gateBreached ? 'streets' : 'walls',
    initialDefenders: baseDefenders,
    defendersRemaining: baseDefenders,
    reinforcementsCalled: rt.mainArmy >= 20,
    startedAtPlaySec: playSec,
    rulerSpawned: rulerStatus.kingSlain,
    rulerSlain: rulerStatus.kingSlain,
    rulerName: meta.rulerName,
    isGreatSiege,
    alliedReinforcements,
    alliedRealmsJoined,
  };

  if (siege.reinforcementsCalled) {
    const relief = Math.min(24, Math.round(rt.mainArmy * 0.22));
    rt.mainArmy = Math.max(6, rt.mainArmy - relief);
    siege.defendersRemaining += Math.round(relief * 0.65);
    siege.initialDefenders = siege.defendersRemaining;
  }

  pol.activeForeignSiege = siege;
  const allySuffix =
    alliedReinforcements > 0
      ? ` Spojenci (${alliedRealmsJoined.map((id) => POLITY_META[id].shortName).join(', ')}) vyslali na pomoc +${alliedReinforcements} vojáků!`
      : isGreatSiege
        ? ' VAROVÁNÍ: Jde o velmocenské obléhání — povolej spojence nebo přiveď vlastní legie!'
        : '';
  pushWorldNews(
    pol,
    'siege',
    `${isGreatSiege ? 'VELKÉ OBLÉHÁNÍ STOLETÍ' : 'OBLÉHÁNÍ HRADU'}: Útok na ${meta.capitalName} (${meta.shortName})!`,
    `Poplach v pevnosti! Z kasáren vybíhá obří posádka (${siege.defendersRemaining} vojáků) a ${meta.rulerName} svolává obranu trůnu.${allySuffix}`,
    playSec,
    clock.day,
    clock.timeText,
    ['player_kingdom', realmId, ...alliedRealmsJoined]
  );
  return siege;
}

/** Returns live building destruction progress for a foreign kingdom stronghold. */
export function getForeignStrongholdDestructionProgress(
  pol: WorldPoliticsState,
  realmId: KingdomRealmId
): {
  totalBuildings: number;
  destroyedBuildings: number;
  palaceDestroyed: boolean;
  allStrategicSmashed: boolean;
  avgIntegrityPct: number;
} {
  const list = getForeignBuildingsForRealm(pol, realmId);
  if (list.length === 0) {
    return {
      totalBuildings: 0,
      destroyedBuildings: 0,
      palaceDestroyed: true,
      allStrategicSmashed: true,
      avgIntegrityPct: 0,
    };
  }
  const destroyedBuildings = list.filter((b) => b.healthPct <= 0).length;
  const palaces = list.filter((b) => b.kind === 'palace');
  const palaceDestroyed = palaces.length === 0 || palaces.every((p) => p.healthPct <= 0);
  const avgIntegrityPct = Math.round(list.reduce((s, b) => s + b.healthPct, 0) / list.length);
  const allStrategicSmashed =
    destroyedBuildings >= list.length ||
    (palaceDestroyed && (destroyedBuildings >= Math.max(1, list.length - 1) || avgIntegrityPct <= 12));
  return {
    totalBuildings: list.length,
    destroyedBuildings,
    palaceDestroyed,
    allStrategicSmashed,
    avgIntegrityPct,
  };
}

/**
 * Evaluates whether an active RPG stronghold assault is completely won:
 * 1) Defending garrison waves defeated (defendersRemaining <= 0)
 * 2) Kingdom Ruler / King Boss slain (rulerSlain || kingSlain)
 * 3) Stronghold buildings & Main Keep smashed (allStrategicSmashed)
 * When all three are complete, immediately transfers the kingdom to player_kingdom!
 */
export function checkAndCompletePhysicalKingdomConquest(
  player: PlayerState,
  realmId: KingdomRealmId,
  clock: { day: number; timeText: string }
): {
  conqueredNow: boolean;
  statusHint?: string;
} {
  const pol = ensureWorldPolitics(player);
  if (pol.polities[realmId]?.conqueredBy === 'player_kingdom') {
    return { conqueredNow: false };
  }
  const siege = pol.activeForeignSiege;
  const rulerSlain = Boolean(siege?.rulerSlain || getPolityRulerStatus(player, realmId).kingSlain);
  const armyCleared = !siege || siege.realmId !== realmId ? false : siege.defendersRemaining <= 0;
  const bldProg = getForeignStrongholdDestructionProgress(pol, realmId);

  if (armyCleared && rulerSlain && bldProg.allStrategicSmashed) {
    // Immediate in-world RPG Kingdom Takeover!
    applyCityOccupationDecision(player, realmId, 'takeover_kingdom', clock);
    // Rebuild minimal working bastion under player's banner (40% integrity) so conquered kingdom functions immediately
    for (const b of getForeignBuildingsForRealm(pol, realmId)) {
      b.healthPct = Math.max(40, b.healthPct);
      b.isRepairing = true;
    }
    pol.polities[realmId].cityIntegrityPct = getForeignRealmInfrastructureEffects(pol, realmId).avgIntegrityPct;
    return {
      conqueredNow: true,
      statusHint: `DOBYTO! ${POLITY_META[realmId].name} (${POLITY_META[realmId].capitalName}) padlo a stalo se tvým královstvím (+780 zl./den na daních)!`,
    };
  }

  if (armyCleared && rulerSlain && !bldProg.allStrategicSmashed) {
    return {
      conqueredNow: false,
      statusHint: `Vojsko i vládce poraženi! Rozbij zbývající budovy a Hlavní tvrz (${bldProg.destroyedBuildings}/${bldProg.totalBuildings} zničeno) pro převzetí království!`,
    };
  }
  if (bldProg.allStrategicSmashed && (!armyCleared || !rulerSlain)) {
    const rem = siege?.realmId === realmId ? siege.defendersRemaining : 0;
    return {
      conqueredNow: false,
      statusHint: !rulerSlain
        ? `Budovy pevnosti jsou v troskách! Poraz vládce (${POLITY_META[realmId].rulerName})${rem > 0 ? ` a ${rem} obránců` : ''} pro převzetí království!`
        : `Budovy pevnosti jsou v troskách! Pobij posledních ${rem} obránců pro převzetí království!`,
    };
  }
  return { conqueredNow: false };
}

/**
 * Chapter 43 & 49: Applies structural damage to a foreign city building directly on the overworld.
 * Triggers war/aggression consequences, forces the Ruler Boss out of the Keep, and checks full RPG conquest!
 */
export function damageForeignCityBuilding(
  player: PlayerState,
  buildingId: string,
  dmgPct: number,
  clock: { day: number; timeText: string }
): {
  updated: ForeignCityBuildingState | null;
  justDestroyed: boolean;
  gateJustBreached: boolean;
  rulerShouldSally: boolean;
  conqueredNow: boolean;
  consequenceNote?: string;
} {
  const pol = ensureWorldPolitics(player);
  const b = pol.foreignBuildings?.[buildingId];
  if (!b) {
    return {
      updated: null,
      justDestroyed: false,
      gateJustBreached: false,
      rulerShouldSally: false,
      conqueredNow: false,
    };
  }

  // Start or attach to live city siege automatically if attacking any city building
  if (!pol.activeForeignSiege || pol.activeForeignSiege.realmId !== b.realmId) {
    startForeignCitySiege(player, b.realmId, clock);
  }

  const prev = b.healthPct;
  if (prev <= 0) {
    const cRes = checkAndCompletePhysicalKingdomConquest(player, b.realmId, clock);
    return {
      updated: b,
      justDestroyed: false,
      gateJustBreached: false,
      rulerShouldSally: false,
      conqueredNow: cRes.conqueredNow,
      consequenceNote: cRes.statusHint,
    };
  }

  b.healthPct = Math.max(0, Math.round((prev - dmgPct) * 10) / 10);
  b.isRepairing = false;
  const rt = pol.polities[b.realmId];
  const infra = getForeignRealmInfrastructureEffects(pol, b.realmId);
  rt.cityIntegrityPct = infra.avgIntegrityPct;

  const justDestroyed = prev > 0 && b.healthPct <= 0;
  let gateJustBreached = false;
  let consequenceNote: string | undefined;

  // Striking the Main Keep (<= 92% HP) or dropping overall stronghold integrity <= 70% forces the Kingdom Ruler Boss to storm out!
  const siege = pol.activeForeignSiege;
  const rulerShouldSally = Boolean(
    siege &&
      siege.realmId === b.realmId &&
      !siege.rulerSpawned &&
      !siege.rulerSlain &&
      ((b.kind === 'palace' && b.healthPct <= 95) || rt.cityIntegrityPct <= 72 || infra.gateBreached)
  );

  if (justDestroyed) {
    const playSec = player.playTimeSec ?? 0;
    if (b.kind === 'barracks') {
      rt.reserves = Math.max(0, rt.reserves - 10);
      rt.garrison = Math.max(4, rt.garrison - 8);
      if (siege && siege.realmId === b.realmId) {
        siege.defendersRemaining = Math.max(0, siege.defendersRemaining - 4);
      }
      consequenceNote = `Zničena kasárna (${POLITY_META[b.realmId].shortName}): zastaven přísun nových posil z kasáren!`;
    } else if (b.kind === 'forge') {
      consequenceNote = `Zničena kovárna (${POLITY_META[b.realmId].shortName}): obránci přišli o zbrojnici!`;
    } else if (b.kind === 'warehouse') {
      rt.foodSupply = Math.max(15, rt.foodSupply - 26);
      consequenceNote = `Zničena budova ${b.name}: zásoby pevnosti klesly na ${rt.foodSupply} %!`;
    } else if (b.kind === 'palace') {
      consequenceNote = `Hlavní tvrz (${POLITY_META[b.realmId].capitalName}) se zřítila v plamenech!`;
    } else if (b.kind === 'gate' || b.kind === 'walls') {
      consequenceNote = `Zničeno opevnění (${b.name}): cesta do vnitřního nádvoří je volná!`;
    }

    if (
      (b.kind === 'gate' || b.kind === 'walls') &&
      pol.activeForeignSiege?.realmId === b.realmId &&
      pol.activeForeignSiege.phase === 'walls'
    ) {
      pol.activeForeignSiege.phase = 'streets';
      gateJustBreached = true;
    }

    pushWorldNews(
      pol,
      'siege',
      `Zničena budova ${b.name} v říši ${POLITY_META[b.realmId].shortName}!`,
      consequenceNote ?? `Objekt ${b.name} klesl na 0 % integrity.`,
      playSec,
      clock.day,
      clock.timeText,
      ['player_kingdom', b.realmId]
    );
  }

  const conquestCheck = checkAndCompletePhysicalKingdomConquest(player, b.realmId, clock);
  if (conquestCheck.statusHint && (conquestCheck.conqueredNow || justDestroyed)) {
    consequenceNote = conquestCheck.statusHint;
  }

  return {
    updated: b,
    justDestroyed,
    gateJustBreached,
    rulerShouldSally,
    conqueredNow: conquestCheck.conqueredNow,
    consequenceNote,
  };
}

/** Records a slain city defender (or Ruler Boss) during an active foreign city siege (#49). */
export function recordForeignSiegeDefenderSlain(
  player: PlayerState,
  realmId: KingdomRealmId,
  clock: { day: number; timeText: string },
  isRuler = false
): { conqueredReady: boolean; conqueredNow: boolean; rulerShouldSally: boolean; statusHint?: string } {
  const pol = ensureWorldPolitics(player);
  const siege = pol.activeForeignSiege;
  if (!siege || siege.realmId !== realmId) {
    return { conqueredReady: false, conqueredNow: false, rulerShouldSally: false };
  }

  if (isRuler) {
    siege.rulerSlain = true;
    siege.rulerSpawned = true;
  } else {
    siege.defendersRemaining = Math.max(0, siege.defendersRemaining - 1);
    pol.polities[realmId].garrison = Math.max(2, pol.polities[realmId].garrison - 1);
  }

  if (siege.phase === 'walls' && siege.defendersRemaining <= Math.floor(siege.initialDefenders * 0.55)) {
    siege.phase = 'streets';
  }

  const rulerShouldSally = Boolean(
    !siege.rulerSpawned &&
      !siege.rulerSlain &&
      siege.defendersRemaining <= Math.max(4, Math.floor(siege.initialDefenders * 0.5))
  );

  const conquestCheck = checkAndCompletePhysicalKingdomConquest(player, realmId, clock);
  if (conquestCheck.conqueredNow) {
    return {
      conqueredReady: true,
      conqueredNow: true,
      rulerShouldSally: false,
      statusHint: conquestCheck.statusHint,
    };
  }

  if (siege.defendersRemaining <= 0 && siege.rulerSlain && siege.phase !== 'conquered_pending_choice') {
    siege.phase = 'conquered_pending_choice';
    pushWorldNews(
      pol,
      'siege',
      `Obránci i vládce ${siege.cityName} padli!`,
      `Posádka i vládce v ${siege.cityName} byli poraženi. Zbývá pobořit hlavní stavby pevnosti nebo zvolit režim okupace v Politice [P].`,
      player.playTimeSec ?? 0,
      clock.day,
      clock.timeText,
      ['player_kingdom', realmId]
    );
    return {
      conqueredReady: true,
      conqueredNow: false,
      rulerShouldSally: false,
      statusHint: conquestCheck.statusHint,
    };
  }
  return {
    conqueredReady: false,
    conqueredNow: false,
    rulerShouldSally,
    statusHint: conquestCheck.statusHint,
  };
}

export interface CityOccupationOptionDef {
  mode: CityOccupationMode;
  title: string;
  subtitle: string;
  requiredGarrison: number;
  karmaDelta: number;
  repDelta: number;
  dailyTaxGold: number;
  immediateEffectSummary: string;
}

/** Chapter 49: All 8 Conquered City & Full Kingdom Takeover Choices with real political & economic consequences. */
export const CITY_OCCUPATION_OPTIONS: CityOccupationOptionDef[] = [
  {
    mode: 'takeover_kingdom',
    title: 'Převzít celé království',
    subtitle: 'Svrchované převzetí koruny, hlavního města i pohraničních území',
    requiredGarrison: 20,
    karmaDelta: -10,
    repDelta: -35,
    dailyTaxGold: 780,
    immediateEffectSummary:
      'Celé království i jeho zbývající pohraniční území přejdou pod tvou korunu! Generuje +780 zl./den na daních, zpřístupní kasárna/kovárny a zvýší limit armády.',
  },
  {
    mode: 'military_occupation',
    title: 'Vojenská okupace',
    subtitle: 'Stálá vojenská správa a výběr válečné daně',
    requiredGarrison: 16,
    karmaDelta: -6,
    repDelta: -18,
    dailyTaxGold: 420,
    immediateEffectSummary: 'Pravidelný výnos 420 zl./den. Vyžaduje alespoň 16 vojáků v ochraně měst, jinak roste riziko vzpoury.',
  },
  {
    mode: 'seize_supplies',
    title: 'Zabavení zásob',
    subtitle: 'Okamžitý odvoz potravin a surovin pro tvou armádu',
    requiredGarrison: 12,
    karmaDelta: -10,
    repDelta: -22,
    dailyTaxGold: 220,
    immediateEffectSummary: 'Získáš +95 zásob jídla pro armádu a +700 zl., ale město zchudne a stoupne neklid obyvatel.',
  },
  {
    mode: 'takeover_shops',
    title: 'Převzetí místních obchodů',
    subtitle: 'Kontrola nad trhy, kovárnami a obchodními tarify',
    requiredGarrison: 14,
    karmaDelta: -5,
    repDelta: -12,
    dailyTaxGold: 540,
    immediateEffectSummary: 'Sleva 30 % u místních obchodníků a +540 zl./den z celních poplatků.',
  },
  {
    mode: 'repair_city',
    title: 'Oprava města a obnova pořádku',
    subtitle: 'Zaplatíš 900 zl. na obnovu hradeb, domů a ochranu civilistů',
    requiredGarrison: 10,
    karmaDelta: +14,
    repDelta: +12,
    dailyTaxGold: 310,
    immediateEffectSummary: 'Opraví poškozené stavby o +45 %, uklidní obyvatele, přivede zpět uprchlíky a minimalizuje vzpoury.',
  },
  {
    mode: 'annex_to_kingdom',
    title: 'Připojení města ke svému království',
    subtitle: 'Trvalé začlenění do tvé říše na politické mapě',
    requiredGarrison: 24,
    karmaDelta: -8,
    repDelta: -28,
    dailyTaxGold: 620,
    immediateEffectSummary: 'Rozšíří hranice tvé říše na Politické mapě a zvýší vojenský limit armády směrem k 200 vojákům! Vyžaduje posádku 24 vojáků.',
  },
  {
    mode: 'local_autonomy',
    title: 'Ponechání místní samosprávy',
    subtitle: 'Město si podrží vlastní radu výměnou za vazalský poplatek',
    requiredGarrison: 8,
    karmaDelta: +8,
    repDelta: +5,
    dailyTaxGold: 260,
    immediateEffectSummary: 'Stačí malá posádka (8 vojáků), velmi nízký neklid a umírněné diplomatické dopady.',
  },
  {
    mode: 'sack_city',
    title: 'Vyplenění města',
    subtitle: 'Brutální vyrabování pokladnice a skladů bez trvalé správy',
    requiredGarrison: 0,
    karmaDelta: -28,
    repDelta: -50,
    dailyTaxGold: 0,
    immediateEffectSummary: 'Okamžitá kořist +2 600 zl. a +60 zásob jídla! Těžce poškodí budovy města, vyžene uprchlíky a prudce sníží Karmu.',
  },
];

export function applyCityOccupationDecision(
  player: PlayerState,
  realmId: KingdomRealmId,
  mode: CityOccupationMode,
  clock: { day: number; timeText: string }
): { message: string; tone: 'gold' | 'info' | 'danger' } {
  const pol = ensureWorldPolitics(player);
  const army = ensureSovereignArmy(player);
  const meta = POLITY_META[realmId];
  const opt = CITY_OCCUPATION_OPTIONS.find((o) => o.mode === mode) ?? CITY_OCCUPATION_OPTIONS[0];
  const playSec = player.playTimeSec ?? 0;

  player.karma = Math.max(-100, Math.min(100, Math.round((player.karma ?? 0) + opt.karmaDelta)));
  if (!player.kingdomReputations) player.kingdomReputations = { ...DEFAULT_KINGDOM_REPUTATIONS };
  player.kingdomReputations[realmId] = Math.max(
    -100,
    Math.min(100, Math.round((player.kingdomReputations[realmId] ?? 0) + opt.repDelta))
  );

  if (mode === 'seize_supplies') {
    army.foodStock = Math.min(450, army.foodStock + 95);
    player.gold += 700;
    pol.polities[realmId].foodSupply = Math.max(15, pol.polities[realmId].foodSupply - 35);
  } else if (mode === 'repair_city') {
    const cost = Math.min(player.gold, 900);
    player.gold -= cost;
    for (const b of getForeignBuildingsForRealm(pol, realmId)) {
      b.healthPct = Math.min(100, b.healthPct + 45);
      b.isRepairing = b.healthPct < 100;
    }
    pol.polities[realmId].cityIntegrityPct = getForeignRealmInfrastructureEffects(pol, realmId).avgIntegrityPct;
  } else if (mode === 'sack_city') {
    const loot = 2600;
    player.gold += loot;
    army.foodStock = Math.min(450, army.foodStock + 60);
    pol.polities[realmId].treasuryGold = Math.max(200, pol.polities[realmId].treasuryGold - loot);
    pol.polities[realmId].foodSupply = Math.max(10, pol.polities[realmId].foodSupply - 40);
    for (const b of getForeignBuildingsForRealm(pol, realmId)) {
      b.healthPct = Math.max(10, Math.min(b.healthPct, 24));
    }
    pol.polities[realmId].cityIntegrityPct = getForeignRealmInfrastructureEffects(pol, realmId).avgIntegrityPct;
    pol.activeForeignSiege = null;

    pushWorldNews(
      pol,
      'siege',
      `${meta.capitalName} bylo vypleněno! Uprchlíci prchají z města`,
      `Útočníci vyrabovali pokladnici (+${loot} zl.), zanechali město v troskách a stáhli se.`,
      playSec,
      clock.day,
      clock.timeText,
      ['player_kingdom', realmId]
    );
    recordPlayerChronicle(
      player,
      'conquest',
      `Vypleněno město ${meta.capitalName}`,
      `Získána kořist ${loot} zl., Karma ${opt.karmaDelta}.`,
      clock.day
    );
    return {
      message: `Město ${meta.capitalName} bylo vypleněno! Získal jsi ${loot} zl. a +60 zásob jídla (Karma ${opt.karmaDelta}).`,
      tone: 'danger',
    };
  }

  if (mode === 'takeover_kingdom' || mode === 'annex_to_kingdom') {
    pol.polities[realmId].conqueredBy = 'player_kingdom';
    pol.shortTermAggroUntilSec = pol.shortTermAggroUntilSec ?? {};
    pol.shortTermAggroUntilSec[realmId] = 0;
    for (const bt of pol.borderTerritories ?? []) {
      if (bt.ownerId === realmId) {
        bt.ownerId = 'player_kingdom';
        bt.garrisonCount = Math.min(bt.maxGarrison, Math.max(2, bt.garrisonCount));
      }
    }
  }

  // Becoming the new King / Ruler sets kingdom loyalty & friendship to 100% (can fall later ONLY if neglected!)
  player.kingdomReputations[realmId] = 100;
  setDiplomaticRelation(pol, 'player_kingdom', realmId, 100);
  setDiplomaticTreaty(pol, 'player_kingdom', realmId, 'alliance');

  if (!pol.occupiedCities) pol.occupiedCities = {};
  const prevOcc = pol.occupiedCities[realmId];
  const availableVillageGuard = army.postAllocations.village_guard;
  pol.occupiedCities[realmId] = {
    realmId,
    cityName: meta.capitalName,
    mode,
    garrisonAssigned: Math.max(prevOcc?.garrisonAssigned ?? 0, Math.min(availableVillageGuard, opt.requiredGarrison)),
    customGarrison: prevOcc?.customGarrison,
    requiredGarrison: opt.requiredGarrison,
    unrestPct:
      mode === 'repair_city' || mode === 'local_autonomy'
        ? 10
        : mode === 'takeover_kingdom'
          ? 20
          : mode === 'annex_to_kingdom'
            ? 26
            : 22,
    prosperityPct: mode === 'repair_city' ? 84 : mode === 'seize_supplies' ? 46 : 72,
    refugeesDisplaced: mode === 'repair_city' ? 0 : 8,
    dailyTaxYield: opt.dailyTaxGold,
    occupiedAtDay: prevOcc?.occupiedAtDay ?? clock.day,
    cityBuildings: prevOcc?.cityBuildings ?? { walls: 1, market: 1 },
    storedResources: prevOcc?.storedResources,
    taxPolicy: prevOcc?.taxPolicy ?? 'normal',
    population: prevOcc?.population ?? pol.polities[realmId].population ?? BASE_KINGDOM_POPULATION[realmId].start,
    governorId: prevOcc?.governorId ?? 'direct_king',
    rebellionImmune: prevOcc?.rebellionImmune ?? false,
  };
  pol.activeForeignSiege = null;
  sanitizeConqueredRealmTreaties(pol, player);
  checkWorldUnificationAndUnlockNextWorld(player, clock);

  pushWorldNews(
    pol,
    'siege',
    `${meta.capitalName}: nastolen režim „${opt.title}“ — nový král ${player.name}!`,
    `Město přešlo pod tvou korunu (loajalita 100 %, denní výnos ${opt.dailyTaxGold} zl.). Můžeš vládnout osobně nebo dosadit jednoho ze 3 zástupců!`,
    playSec,
    clock.day,
    clock.timeText,
    ['player_kingdom', realmId]
  );
  recordPlayerChronicle(
    player,
    'conquest',
    `Obsazeno království ${meta.name} (${opt.title})`,
    `Nový vládce ${player.name} (loajalita 100 %). ${opt.immediateEffectSummary}`,
    clock.day
  );

  return {
    message: `${meta.capitalName}: jsi novým králem (loajalita 100 %, +${opt.dailyTaxGold} zl./den). V Politice můžeš vybrat zástupce!`,
    tone: mode === 'takeover_kingdom' || mode === 'repair_city' || mode === 'local_autonomy' ? 'gold' : 'info',
  };
}

/** Chapter 51: Advances physical supply caravans, handles wartime raids & dispatches new supply wagons. */
function tickWorldSupplyCaravans(
  player: PlayerState,
  pol: WorldPoliticsState,
  clock: { day: number; timeText: string },
  opts: {
    playerTx: number;
    playerTy: number;
    playerPlotCoords: { tx: number; ty: number };
    onImportantEvent?: (msg: string, tone: 'gold' | 'info' | 'danger' | 'quest') => void;
  }
): void {
  if (!pol.caravans) pol.caravans = [];
  const army = ensureSovereignArmy(player);
  const playSec = player.playTimeSec ?? 0;

  const nextCaravans: WorldSupplyCaravan[] = [];
  for (const c of pol.caravans) {
    if (c.hp <= 0) continue;
    c.progress = Math.min(1, c.progress + 0.16);
    c.currentTx = Math.round(c.fromTx + (c.toTx - c.fromTx) * c.progress);
    c.currentTy = Math.round(c.fromTy + (c.toTy - c.fromTy) * c.progress);

    // Check offscreen wartime raid on caravan by nearby hostile expedition (#40 & #51)
    const distToPlayer = Math.hypot(c.currentTx - opts.playerTx, c.currentTy - opts.playerTy);
    if (distToPlayer > 36) {
      const raider = pol.expeditions.find((exp) => {
        if (exp.ownerId === c.ownerId) return false;
        if (Math.hypot(exp.currentTx - c.currentTx, exp.currentTy - c.currentTy) > 130) return false;
        if (c.ownerId === 'player_kingdom') return isAtWarWithPlayer(player, exp.ownerId);
        return getDiplomaticTreaty(pol, exp.ownerId, c.ownerId) === 'war';
      });
      if (raider) {
        const escort =
          c.ownerId === 'player_kingdom'
            ? c.escortTroops + army.postAllocations.caravan_guard
            : c.escortTroops;
        if (raider.troops > escort * 1.25) {
          pol.polities[raider.ownerId].treasuryGold += c.goldCargo;
          pol.polities[raider.ownerId].foodSupply = Math.min(100, pol.polities[raider.ownerId].foodSupply + 10);
          // Economic warfare: losing a supply caravan visibly hurts the victim kingdom's treasury & food!
          if (c.ownerId !== 'player_kingdom') {
            const vicRt = pol.polities[c.ownerId];
            if (vicRt) {
              vicRt.treasuryGold = Math.max(0, vicRt.treasuryGold - Math.round(c.goldCargo * 0.45));
              vicRt.foodSupply = Math.max(8, vicRt.foodSupply - 9);
              vicRt.warExhaustionPct = Math.min(100, (vicRt.warExhaustionPct ?? 0) + 6);
            }
          }
          pushWorldNews(
            pol,
            'economy',
            `Přepadení zásobovací kolony: ${POLITY_META[raider.ownerId].shortName} zničila vůz!`,
            `Hlídka ${raider.commanderName} přepadla kolonu „${c.label}“ a ukořistila ${c.goldCargo} zl. a ${c.foodCargo} zásob.`,
            playSec,
            clock.day,
            clock.timeText,
            [raider.ownerId, c.ownerId]
          );
          if (c.ownerId === 'player_kingdom') {
            opts.onImportantEvent?.(
              `Nepřátelé z ${POLITY_META[raider.ownerId].shortName} přepadli tvou zásobovací kolonu! Přidej vojáky do Ochrany obchodních cest.`,
              'danger'
            );
          }
          continue;
        }
      }
    }

    if (c.progress >= 1) {
      // Caravan safely arrived!
      if (c.targetId === 'player_kingdom') {
        player.gold += c.goldCargo;
        army.foodStock = Math.min(450, army.foodStock + c.foodCargo);
      } else {
        const rt = pol.polities[c.targetId];
        if (rt) {
          rt.treasuryGold += c.goldCargo;
          rt.foodSupply = Math.min(100, rt.foodSupply + 8);
        }
      }
      continue;
    }
    nextCaravans.push(c);
  }
  pol.caravans = nextCaravans;

  // Dispatch new trade / military supply caravan up to 4 active
  if (pol.caravans.length < 4) {
    // If player owns a kingdom and has a trade treaty/alliance or occupied city, send supply wagon to player kingdom!
    if (player.ownKingdom?.owned && pol.caravans.every((c) => c.ownerId !== 'player_kingdom')) {
      const partner = ALL_POLITY_IDS.find((id) => {
        const tr = getDiplomaticTreaty(pol, 'player_kingdom', id);
        return tr === 'trade' || tr === 'alliance' || Boolean(pol.occupiedCities?.[id]);
      });
      if (partner) {
        const pMeta = POLITY_META[partner];
        pol.caravans.push({
          id: `car_plr_${Date.now()}`,
          ownerId: 'player_kingdom',
          targetId: 'player_kingdom',
          label: `Zásobovací vůz ${pMeta.shortName} → ${player.ownKingdom.name}`,
          fromTx: pMeta.capitalTx,
          fromTy: pMeta.capitalTy,
          toTx: opts.playerPlotCoords.tx,
          toTy: opts.playerPlotCoords.ty,
          currentTx: pMeta.capitalTx,
          currentTy: pMeta.capitalTy,
          progress: 0.06,
          goldCargo: 340,
          foodCargo: 28,
          escortTroops: Math.max(4, army.postAllocations.caravan_guard),
          hp: 400,
          maxHp: 400,
        });
      }
    } else {
      const pairs: [KingdomRealmId, KingdomRealmId][] = [
        ['lumeria', 'svetlohrad'],
        ['vardonia', 'lumeria'],
        ['eldervar', 'shadow_pact'],
      ];
      const [a, b] = pairs[Math.floor(Math.random() * pairs.length)];
      if (getDiplomaticTreaty(pol, a, b) !== 'war') {
        const mA = POLITY_META[a];
        const mB = POLITY_META[b];
        pol.caravans.push({
          id: `car_${a}_${b}_${Date.now()}`,
          ownerId: a,
          targetId: b,
          label: `Zásobovací kolona ${mA.shortName} → ${mB.shortName}`,
          fromTx: mA.capitalTx,
          fromTy: mA.capitalTy,
          toTx: mB.capitalTx,
          toTy: mB.capitalTy,
          currentTx: mA.capitalTx,
          currentTy: mA.capitalTy,
          progress: 0.05,
          goldCargo: 450,
          foodCargo: 24,
          escortTroops: 8,
          hp: 420,
          maxHp: 420,
        });
      }
    }
  }
}

/**
 * Chapter 49 & 51: Cause-driven Occupied City management, Rebellions & Refugee Return.
 * Never spawns random rebellions without cause — unrest rises ONLY when under-garrisoned,
 * starving, or heavily taxed/sacked, and falls when garrisoned, repaired, and fed!
 */
function tickOccupiedCitiesAndRebellions(
  player: PlayerState,
  pol: WorldPoliticsState,
  clock: { day: number; timeText: string },
  opts: {
    onImportantEvent?: (msg: string, tone: 'gold' | 'info' | 'danger' | 'quest') => void;
  }
): void {
  const occMap = pol.occupiedCities;
  if (!occMap) return;
  const army = ensureSovereignArmy(player);
  const playSec = player.playTimeSec ?? 0;
  const occupiedList = Object.values(occMap).filter(Boolean) as OccupiedCityState[];
  if (occupiedList.length === 0) return;

  // Distribute player's `village_guard` pool ONLY for cities without explicit customGarrison set by the player!
  const totalReq = Math.max(1, occupiedList.reduce((s, c) => s + c.requiredGarrison, 0));
  const pool = army.postAllocations.village_guard;

  for (const city of occupiedList) {
    if (typeof city.customGarrison === 'number') {
      city.garrisonAssigned = Math.max(0, Math.min(60, Math.round(city.customGarrison)));
    } else {
      const share = Math.round((city.requiredGarrison / totalReq) * pool);
      city.garrisonAssigned = Math.max(city.garrisonAssigned, share);
    }
    const rt = pol.polities[city.realmId];
    const meta = POLITY_META[city.realmId];
    const gov = CITY_GOVERNOR_DEFS[city.governorId ?? 'direct_king'];
    const taxPolicy = city.taxPolicy ?? 'normal';
    const taxMult = (taxPolicy === 'low' ? 0.72 : taxPolicy === 'high' ? 1.42 : 1.0) * gov.taxMult;

    // Live population growth / decline inside conquered city
    const maxPop = rt.maxPopulation ?? BASE_KINGDOM_POPULATION[city.realmId].max;
    const curPop = city.population ?? rt.population ?? BASE_KINGDOM_POPULATION[city.realmId].start;
    const popDelta =
      (city.unrestPct >= 65
        ? -24
        : taxPolicy === 'low'
          ? 28
          : taxPolicy === 'high'
            ? -8
            : 12) + gov.popDeltaPerTick;
    const nextPop = Math.max(400, Math.min(maxPop, curPop + popDelta));
    city.population = nextPop;
    rt.population = nextPop;

    // Passive tax yield + upgradeable city production buildings (quarry, gold_mine, lumbermill, market, barracks, walls)
    const cb = city.cityBuildings ?? {};
    const quarryLvl = cb.quarry ?? 0;
    const goldMineLvl = cb.gold_mine ?? 0;
    const lumberLvl = cb.lumbermill ?? 0;
    const marketLvl = cb.market ?? 0;
    const barracksLvl = cb.barracks ?? 0;
    const wallsLvl = cb.walls ?? 0;

    const popTaxFactor = Math.max(0.55, Math.min(1.6, nextPop / Math.max(1000, BASE_KINGDOM_POPULATION[city.realmId].start)));
    const bonusGoldDaily = marketLvl * 260 + goldMineLvl * 340;
    let yieldTick = Math.round(
      (((city.dailyTaxYield + bonusGoldDaily) * taxMult * popTaxFactor) * (0.5 + city.prosperityPct / 200)) / 8
    );

    // Appointed Deputy / Governor automatically recruits soldiers up to at least 15 (funded from city tax / treasury)!
    if (gov.autoMinGarrison > 0) {
      const targetMinGar = Math.max(gov.autoMinGarrison, city.requiredGarrison);
      const maxGarCap = 30 + barracksLvl * 8;
      const desiredGar = Math.min(maxGarCap, targetMinGar);
      if (city.garrisonAssigned < desiredGar) {
        const recruitStep = Math.min(3, desiredGar - city.garrisonAssigned);
        const recruitCost = recruitStep * 28;
        if (yieldTick >= recruitCost) {
          yieldTick -= recruitCost;
          city.garrisonAssigned += recruitStep;
          city.customGarrison = city.garrisonAssigned;
          rt.garrison = Math.max(rt.garrison, city.garrisonAssigned);
        } else if (player.gold >= recruitCost) {
          player.gold -= recruitCost;
          city.garrisonAssigned += recruitStep;
          city.customGarrison = city.garrisonAssigned;
          rt.garrison = Math.max(rt.garrison, city.garrisonAssigned);
        }
      }
    }

    player.gold += Math.max(0, yieldTick);

    // Accumulate mined stone, wood, iron, gold ore & extra gold into the city's vault!
    if (quarryLvl > 0 || goldMineLvl > 0 || lumberLvl > 0 || marketLvl > 0) {
      if (!city.storedResources) {
        city.storedResources = { gold: 0, stone: 0, wood: 0, iron: 0, goldOre: 0 };
      }
      const sr = city.storedResources;
      const mMult = gov.miningMult;
      if (quarryLvl > 0) {
        sr.stone = Math.min(250, sr.stone + Math.max(1, Math.round(quarryLvl * 2 * mMult)));
        sr.iron = Math.min(180, sr.iron + Math.max(1, Math.round(quarryLvl * mMult)));
      }
      if (lumberLvl > 0) {
        sr.wood = Math.min(250, sr.wood + Math.max(1, Math.round(lumberLvl * 2 * mMult)));
      }
      if (goldMineLvl > 0) {
        sr.goldOre = Math.min(180, sr.goldOre + Math.max(1, Math.round(goldMineLvl * mMult)));
        sr.gold = Math.min(25000, sr.gold + Math.round(goldMineLvl * 145 * mMult));
      }
      if (marketLvl > 0) {
        sr.gold = Math.min(25000, sr.gold + Math.round(marketLvl * 115 * mMult));
      }
    }

    // Cause-driven unrest & prosperity calculation (#51) — tax policy, governor, barracks & walls matter!
    let unrestDelta = gov.unrestDeltaPerTick;
    const effectiveGarrison = city.garrisonAssigned + barracksLvl * 3 + wallsLvl * 2;
    if (effectiveGarrison < city.requiredGarrison) {
      unrestDelta += Math.min(18, (city.requiredGarrison - effectiveGarrison) * 1.4);
    } else {
      unrestDelta -= 6 + Math.min(4, wallsLvl);
    }
    if (taxPolicy === 'low') {
      unrestDelta -= 5;
      city.prosperityPct = Math.min(100, city.prosperityPct + 3 + gov.prosperityDeltaPerTick);
    } else if (taxPolicy === 'high') {
      unrestDelta += 5;
      city.prosperityPct = Math.max(15, city.prosperityPct - 2 + gov.prosperityDeltaPerTick);
    } else {
      city.prosperityPct = Math.max(15, Math.min(100, city.prosperityPct + gov.prosperityDeltaPerTick));
    }
    if (rt.foodSupply < 35) {
      unrestDelta += 9;
      city.prosperityPct = Math.max(10, city.prosperityPct - 4);
    }
    if (city.mode === 'military_occupation' || city.mode === 'annex_to_kingdom') unrestDelta += 3;
    if (city.mode === 'repair_city' || city.mode === 'local_autonomy') unrestDelta -= 5;
    if (marketLvl > 0) {
      unrestDelta -= Math.min(3, marketLvl);
      city.prosperityPct = Math.min(100, city.prosperityPct + 1);
    }

    // 20 in-game days of continuous rule grants permanent immunity against strikes & rebellions!
    const daysRuled = Math.max(0, clock.day - (city.occupiedAtDay ?? clock.day));
    if (!city.rebellionImmune && daysRuled >= REBELLION_IMMUNITY_DAYS) {
      city.rebellionImmune = true;
      pushWorldNews(
        pol,
        'diplomacy',
        `PEVNÁ VLÁDA: ${city.cityName} přijalo tvou korunu (20+ dní)!`,
        `Obyvatelé ${meta.name} si zvykli na tvou vládu. Město již nikdy neudělá stávku ani vzpouru proti tobě!`,
        playSec,
        clock.day,
        clock.timeText,
        ['player_kingdom', city.realmId]
      );
      opts.onImportantEvent?.(
        `STABILIZOVÁNO! ${city.cityName} je pod tvou správou již ${REBELLION_IMMUNITY_DAYS} dní — získalo trvalou imunitu proti stávkám a vzpourám!`,
        'gold'
      );
    }

    const unrestCap = city.rebellionImmune ? 85 : 100;
    city.unrestPct = Math.max(0, Math.min(unrestCap, Math.round(city.unrestPct + unrestDelta)));

    // Dynamic Karma & Loyalty: Conquered kingdom starts at 100% friend loyalty, drops ONLY when not prospering/neglected!
    if (!player.kingdomReputations) player.kingdomReputations = { ...DEFAULT_KINGDOM_REPUTATIONS };
    const isNeglected =
      city.prosperityPct < 45 ||
      city.unrestPct >= 60 ||
      rt.foodSupply < 35 ||
      effectiveGarrison < Math.min(10, city.requiredGarrison);
    const isProspering =
      city.prosperityPct >= 60 &&
      city.unrestPct <= 35 &&
      effectiveGarrison >= city.requiredGarrison;

    if (isNeglected) {
      const decay = (city.governorId ?? 'direct_king') === 'direct_king' ? 6 : 3;
      const nextRep = Math.max(-100, (player.kingdomReputations[city.realmId] ?? 100) - decay);
      player.kingdomReputations[city.realmId] = nextRep;
      setDiplomaticRelation(pol, 'player_kingdom', city.realmId, nextRep);
      if (city.prosperityPct < 38 || city.unrestPct >= 70) {
        player.karma = Math.max(-100, Math.round((player.karma ?? 0) - 1));
      }
    } else if (isProspering) {
      const nextRep = Math.min(100, (player.kingdomReputations[city.realmId] ?? 80) + 5);
      player.kingdomReputations[city.realmId] = nextRep;
      setDiplomaticRelation(pol, 'player_kingdom', city.realmId, nextRep);
    }

    // Refugee return when city is stable, repaired, and low unrest (#51)
    if (city.refugeesDisplaced > 0 && city.unrestPct <= 25 && rt.cityIntegrityPct >= 75) {
      const returned = Math.min(city.refugeesDisplaced, 6);
      city.refugeesDisplaced -= returned;
      city.prosperityPct = Math.min(100, city.prosperityPct + 8);
      if (city.refugeesDisplaced === 0) {
        pushWorldNews(
          pol,
          'economy',
          `Návrat uprchlíků do obnoveného města ${city.cityName}`,
          `Díky opravám a klidu v ulicích se obyvatelé vrátili do ${city.cityName} a obchod znovu vzkvétá.`,
          playSec,
          clock.day,
          clock.timeText,
          ['player_kingdom', city.realmId]
        );
      }
    }

    // Rebellion breaks out ONLY when NOT yet immune (< 20 days) AND unrest reaches 100% due to neglect (#49 & #51)!
    if (!city.rebellionImmune && city.unrestPct >= 100) {
      delete occMap[city.realmId];
      if (rt.conqueredBy === 'player_kingdom') {
        rt.conqueredBy = null;
      }
      rt.garrison = Math.max(18, rt.garrison + 14);
      setDiplomaticTreaty(pol, 'player_kingdom', city.realmId, 'war');
      setDiplomaticRelation(pol, 'player_kingdom', city.realmId, -88);
      pushWorldNews(
        pol,
        'siege',
        `VZPOURA VE MĚSTĚ: ${city.cityName} svrhlo okupaci!`,
        `Nedostatečná posádka (${city.garrisonAssigned}/${city.requiredGarrison}) a vysoký neklid vyvolaly povstání v ${meta.name}.`,
        playSec,
        clock.day,
        clock.timeText,
        [city.realmId, 'player_kingdom']
      );
      opts.onImportantEvent?.(
        `VZPOURA! Obyvatelé a zbytky armády v ${city.cityName} svrhli tvou posádku (${city.garrisonAssigned}/${city.requiredGarrison})!`,
        'danger'
      );
    }
  }

  // Check if all kingdoms in the current world are unified under player's crown -> monument + next world!
  checkWorldUnificationAndUnlockNextWorld(player, clock, opts.onImportantEvent);

  // Automatic delivery of mined city resources & extra taxes directly into player's vault & inventory every 45s!
  const lastAutoCol = pol.lastAutoCityCollectPlaySec ?? 0;
  if (playSec - lastAutoCol >= 45) {
    pol.lastAutoCityCollectPlaySec = playSec;
    const collected = collectAllOccupiedCityResources(player);
    const depositMat = (defId: string, qty: number) => {
      if (qty <= 0) return;
      const existing = player.inventory.find((it) => it.defId === defId);
      if (existing) {
        existing.quantity += qty;
      } else {
        player.inventory.push({
          uid: `autocity_${defId}_${Math.floor(playSec)}_${Math.random().toString(36).slice(2, 6)}`,
          defId,
          quantity: qty,
        });
      }
    };
    depositMat('mat_stone', collected.stone);
    depositMat('mat_wood', collected.wood);
    depositMat('mat_iron', collected.iron);
    depositMat('mat_gold_ore', collected.goldOre);
    const totalAutoMats = collected.stone + collected.wood + collected.iron + collected.goldOre;
    if (collected.gold > 0 || totalAutoMats > 0) {
      opts.onImportantEvent?.(
        `Automatický výběr z dobytých měst: +${collected.gold} zl.${totalAutoMats > 0 ? ` a +${totalAutoMats} vytěžených surovin do inventáře` : ''}.`,
        'info'
      );
    }
  }
}

// ============================================================================
// BORDER TERRITORIES, TRUE KINGDOM SOLDIER DEATH, KINGDOM TAKEOVER & TAXES
// ============================================================================

export function getBorderTerritories(player: PlayerState): WorldBorderTerritory[] {
  return ensureWorldPolitics(player).borderTerritories ?? [];
}

/**
 * Permanently removes 1 slain kingdom soldier from its polity troop pool (and border territory if stationed there).
 * Dead soldiers NEVER respawn for free — the kingdom must purchase replacements from treasuryGold!
 */
export function recordPolitySoldierSlain(
  player: PlayerState,
  realmId: KingdomRealmId,
  borderTerritoryId?: string
): {
  remainingPolityTroops: number;
  territoryCleared?: WorldBorderTerritory;
} {
  const pol = ensureWorldPolitics(player);
  const rt = pol.polities[realmId];
  let territoryCleared: WorldBorderTerritory | undefined;

  if (borderTerritoryId) {
    const bt = (pol.borderTerritories ?? []).find((t) => t.id === borderTerritoryId);
    if (bt && bt.ownerId === realmId && bt.garrisonCount > 0) {
      bt.garrisonCount = Math.max(0, bt.garrisonCount - 1);
      if (bt.garrisonCount === 0) {
        territoryCleared = bt;
      }
    }
  }

  if (rt) {
    if (borderTerritoryId && rt.borderPatrols > 0) {
      rt.borderPatrols -= 1;
    } else if (rt.garrison > 0) {
      rt.garrison -= 1;
    } else if (rt.borderPatrols > 0) {
      rt.borderPatrols -= 1;
    } else if (rt.mainArmy > 0) {
      rt.mainArmy -= 1;
    } else if (rt.reserves > 0) {
      rt.reserves -= 1;
    } else if (rt.scouts > 0) {
      rt.scouts -= 1;
    }
  }

  return {
    remainingPolityTroops: rt ? getTotalPolitySoldiers(rt) : 0,
    territoryCleared,
  };
}

/** Captures a border territory once its defenders are defeated (garrisonCount <= 0) or by sovereign claim. */
export function captureBorderTerritory(
  player: PlayerState,
  territoryId: string,
  newOwner: DiplomaticActorId,
  clock: { day: number; timeText: string }
): { ok: boolean; message: string; tone: 'gold' | 'info' | 'danger' } {
  const pol = ensureWorldPolitics(player);
  if (newOwner === 'player_kingdom' && player.level < 40) {
    return {
      ok: false,
      message: 'Do 40. úrovně jsi dobrodruh — obsazování území a budování panství se odemkne na 40. úrovni!',
      tone: 'info',
    };
  }
  const bt = (pol.borderTerritories ?? []).find((t) => t.id === territoryId);
  if (!bt) return { ok: false, message: 'Pohraniční území nebylo nalezeno.', tone: 'danger' };
  if (bt.ownerId === newOwner) {
    return { ok: false, message: `Území „${bt.name}“ již patří pod tvou správu.`, tone: 'info' };
  }
  if (newOwner === 'player_kingdom' && bt.garrisonCount > 0) {
    return {
      ok: false,
      message: `Území „${bt.name}“ stále brání ${bt.garrisonCount} vojáků! Nejprve poraz posádku.`,
      tone: 'danger',
    };
  }

  const prevOwner = bt.ownerId;
  bt.ownerId = newOwner;
  bt.garrisonCount = 0;
  bt.structureHpPct = Math.max(45, bt.structureHpPct);

  if (prevOwner !== 'player_kingdom' && prevOwner !== 'monsters' && pol.polities[prevOwner]) {
    pol.polities[prevOwner].controlledOutposts = Math.max(0, pol.polities[prevOwner].controlledOutposts - 1);
  }
  if (newOwner !== 'player_kingdom' && pol.polities[newOwner]) {
    pol.polities[newOwner].controlledOutposts += 1;
  }

  if (newOwner === 'player_kingdom' && prevOwner === 'monsters') {
    player.karma = Math.min(100, (player.karma ?? 0) + 6);
    pushWorldNews(
      pol,
      'monsters',
      `VYČIŠTĚNO ÚZEMÍ NESTVŮR: Hráč ovládl „${bt.name}“!`,
      `Horda nestvůr byla zlikvidována. Území nyní patří pod tvou korunu (+${bt.dailyTaxGold} zl./den) a můžeš zde postavit vesnici, věž nebo pevnůstku!`,
      player.playTimeSec ?? 0,
      clock.day,
      clock.timeText,
      ['player_kingdom']
    );
    recordPlayerChronicle(
      player,
      'conquest',
      `Vyčištěno zamořené území ${bt.name}`,
      `Nestvůry byly vyhlazeny a území připadlo tvé koruně (+${bt.dailyTaxGold} zl./den).`,
      clock.day
    );
    return {
      ok: true,
      message: `Vyčistil a obsadil jsi území nestvůr „${bt.name}“ (+${bt.dailyTaxGold} zl./den, +6 Karma)! Nyní zde postav vesnici, věž nebo zanech posádku.`,
      tone: 'gold',
    };
  }

  if (newOwner === 'player_kingdom' && prevOwner !== 'player_kingdom' && prevOwner !== 'monsters') {
    adjustDiplomaticRelation(pol, 'player_kingdom', prevOwner, -20);
    if (player.kingdomReputations) {
      player.kingdomReputations[prevOwner] = Math.max(-100, (player.kingdomReputations[prevOwner] ?? 0) - 18);
    }
    pushWorldNews(
      pol,
      'siege',
      `DOBYTO POHRANIČÍ: Hráč obsadil území „${bt.name}“!`,
      `Posádka ${POLITY_META[prevOwner].shortName} padla. Území nyní vynáší +${bt.dailyTaxGold} zl./den a lze zde stavět nebo umístit posádku.`,
      player.playTimeSec ?? 0,
      clock.day,
      clock.timeText,
      ['player_kingdom', prevOwner]
    );
    recordPlayerChronicle(
      player,
      'conquest',
      `Dobyto území ${bt.name}`,
      `Získáno od frakce ${POLITY_META[prevOwner].name} (+${bt.dailyTaxGold} zl./den).`,
      clock.day
    );
  }

  return {
    ok: true,
    message: `Obsadil jsi území „${bt.name}“ (+${bt.dailyTaxGold} zl./den)! Můžeš zde postavit vesnici, věž nebo zanechat posádku.`,
    tone: 'gold',
  };
}

/** Builds or converts a player-owned border territory into a Village, Watchtower, or Fortified Garrison. */
export function buildOrUpgradeBorderTerritory(
  player: PlayerState,
  territoryId: string,
  targetStructure: BorderTerritoryStructureKind,
  clock: { day: number; timeText: string }
): { ok: boolean; message: string; tone: 'gold' | 'info' | 'danger' } {
  const pol = ensureWorldPolitics(player);
  const bt = (pol.borderTerritories ?? []).find((t) => t.id === territoryId);
  if (!bt) return { ok: false, message: 'Území nenalezeno.', tone: 'danger' };
  if (bt.ownerId !== 'player_kingdom') {
    return { ok: false, message: 'Stavět lze pouze na dobytém území pod tvou vládou.', tone: 'danger' };
  }
  if (bt.structure === targetStructure && bt.structureHpPct >= 100) {
    return { ok: false, message: `Na tomto území již stojí ${BORDER_STRUCTURE_DEFS[targetStructure].label}.`, tone: 'info' };
  }

  const spec = BORDER_STRUCTURE_DEFS[targetStructure];
  if (player.gold < spec.goldCost) {
    return { ok: false, message: `Chybí zlato (${spec.goldCost} zl. potřeba).`, tone: 'danger' };
  }

  player.gold -= spec.goldCost;
  bt.structure = targetStructure;
  bt.structureHpPct = 100;
  bt.maxGarrison = spec.maxGarrison;
  bt.garrisonCount = Math.min(bt.garrisonCount, bt.maxGarrison);
  bt.dailyTaxGold = spec.dailyTaxGold;
  bt.dailyFoodYield = spec.dailyFoodYield;

  pushWorldNews(
    pol,
    'economy',
    `Vybudována stavba „${spec.label}“ na území ${bt.name}`,
    `Pohraniční državy sílí (výnos +${spec.dailyTaxGold} zl./den, kapacita posádky ${spec.maxGarrison}).`,
    player.playTimeSec ?? 0,
    clock.day,
    clock.timeText,
    ['player_kingdom']
  );

  return {
    ok: true,
    message: `${bt.name}: vybudována stavba „${spec.label}“ (+${spec.dailyTaxGold} zl./den, max. posádka ${spec.maxGarrison}).`,
    tone: 'gold',
  };
}

export function repairBorderTerritoryStructure(
  player: PlayerState,
  territoryId: string
): { ok: boolean; message: string; tone: 'gold' | 'info' | 'danger' } {
  const pol = ensureWorldPolitics(player);
  const bt = (pol.borderTerritories ?? []).find((t) => t.id === territoryId);
  if (!bt || bt.ownerId !== 'player_kingdom') {
    return { ok: false, message: 'Opravovat lze jen vlastní území.', tone: 'danger' };
  }
  const missing = Math.max(0, 100 - Math.round(bt.structureHpPct));
  if (missing <= 0) {
    return { ok: false, message: 'Stavba je v plném pořádku (100 %).', tone: 'info' };
  }
  const cost = Math.max(45, Math.round(missing * 4));
  if (player.gold < cost) {
    return { ok: false, message: `Na opravu potřebuješ ${cost} zlata.`, tone: 'danger' };
  }
  player.gold -= cost;
  bt.structureHpPct = 100;
  return { ok: true, message: `${bt.name}: opevnění opraveno na 100 % (-${cost} zl.).`, tone: 'gold' };
}

/** Transfers real soldiers between player's Sovereign Army and a captured border territory's garrison. */
export function adjustBorderTerritoryGarrison(
  player: PlayerState,
  territoryId: string,
  delta: number
): { ok: boolean; message: string; tone: 'gold' | 'info' | 'danger' } {
  const pol = ensureWorldPolitics(player);
  const army = ensureSovereignArmy(player);
  const bt = (pol.borderTerritories ?? []).find((t) => t.id === territoryId);
  if (!bt || bt.ownerId !== 'player_kingdom') {
    return { ok: false, message: 'Posádku můžeš umístit jen na dobyté území.', tone: 'danger' };
  }
  if (delta === 0) return { ok: false, message: 'Žádná změna.', tone: 'info' };

  const totalOwned = getTotalOwnedSoldiers(army);
  const totalStationedInBorders = (pol.borderTerritories ?? [])
    .filter((t) => t.ownerId === 'player_kingdom')
    .reduce((s, t) => s + t.garrisonCount, 0);
  const totalStationedInField = (pol.deployedFieldGarrisons ?? []).reduce((s, g) => s + g.soldiers, 0);

  if (delta > 0) {
    const room = bt.maxGarrison - bt.garrisonCount;
    if (room <= 0) {
      return { ok: false, message: `Kapacita posádky na území ${bt.name} je plná (${bt.maxGarrison}).`, tone: 'info' };
    }
    const availableUnstationed = Math.max(0, totalOwned - totalStationedInBorders - totalStationedInField);
    if (availableUnstationed <= 0) {
      return {
        ok: false,
        message: 'Nemáš žádné volné vojáky v armádě! Naverbuj nejprve nové vojáky ve Správě armády.',
        tone: 'danger',
      };
    }
    const add = Math.min(delta, room, availableUnstationed);
    bt.garrisonCount += add;
    // Shift allocation into border_patrols from reserve / personal_army so strategic post counts match reality
    let needShift = add;
    for (const src of ['reserve', 'personal_army', 'castle_defense'] as const) {
      if (needShift <= 0) break;
      const take = Math.min(needShift, army.postAllocations[src]);
      army.postAllocations[src] -= take;
      army.postAllocations.border_patrols += take;
      needShift -= take;
    }
    syncArmyPostTotals(army);
    return {
      ok: true,
      message: `${bt.name}: v posádce ponecháno ${bt.garrisonCount}/${bt.maxGarrison} vojáků (+${add}).`,
      tone: 'gold',
    };
  } else {
    const remove = Math.min(Math.abs(delta), bt.garrisonCount);
    if (remove <= 0) {
      return { ok: false, message: 'Na území není žádná posádka ke stažení.', tone: 'info' };
    }
    bt.garrisonCount -= remove;
    const shiftBack = Math.min(remove, army.postAllocations.border_patrols);
    army.postAllocations.border_patrols -= shiftBack;
    army.postAllocations.personal_army += shiftBack;
    syncArmyPostTotals(army);
    return {
      ok: true,
      message: `${bt.name}: staženo ${remove} vojáků zpět k osobnímu vojsku (posádka ${bt.garrisonCount}/${bt.maxGarrison}).`,
      tone: 'info',
    };
  }
}

export function damageBorderTerritoryStructure(
  player: PlayerState,
  territoryId: string,
  dmgPct: number
): { newHp: number; destroyed: boolean } {
  const pol = ensureWorldPolitics(player);
  const bt = (pol.borderTerritories ?? []).find((t) => t.id === territoryId);
  if (!bt) return { newHp: 0, destroyed: false };
  const prev = bt.structureHpPct;
  bt.structureHpPct = Math.max(0, Math.round((prev - dmgPct) * 10) / 10);
  return { newHp: bt.structureHpPct, destroyed: prev > 0 && bt.structureHpPct <= 0 };
}

/** Direct sovereign takeover of a defeated foreign kingdom (when its garrison/integrity or king is broken). */
export function takeOverForeignKingdom(
  player: PlayerState,
  realmId: KingdomRealmId,
  clock: { day: number; timeText: string }
): { ok: boolean; message: string; tone: 'gold' | 'info' | 'danger' } {
  if (player.level < 40) {
    return {
      ok: false,
      message: 'Do 40. úrovně jsi dobrodruh — přebírání království se odemkne až na 40. úrovni!',
      tone: 'info',
    };
  }
  const pol = ensureWorldPolitics(player);
  const rt = pol.polities[realmId];
  const meta = POLITY_META[realmId];
  const ruler = getPolityRulerStatus(player, realmId);
  if (rt.conqueredBy === 'player_kingdom') {
    return { ok: false, message: `${meta.name} již patří pod tvou korunu.`, tone: 'info' };
  }

  const canTakeOver =
    ruler.kingSlain ||
    rt.garrison <= 12 ||
    rt.cityIntegrityPct <= 38 ||
    (pol.activeForeignSiege?.realmId === realmId &&
      pol.activeForeignSiege.phase === 'conquered_pending_choice');

  if (!canTakeOver) {
    return {
      ok: false,
      message: `Pro převzetí ${meta.name} nejprve zlom odpor posádky hlavního města (${meta.capitalName}, posádka ${rt.garrison}) nebo poraz vládce!`,
      tone: 'danger',
    };
  }

  const res = applyCityOccupationDecision(player, realmId, 'takeover_kingdom', clock);
  return { ok: true, message: res.message, tone: res.tone };
}

/** Computes recurring daily tax & food yield across player's own kingdom, border territories, and conquered kingdoms. */
export function computePlayerEmpireDailyTax(player: PlayerState): {
  ownKingdomTax: number;
  borderTerritoriesTax: number;
  conqueredKingdomsTax: number;
  totalDailyTax: number;
  totalDailyFood: number;
} {
  const pol = ensureWorldPolitics(player);
  let ownKingdomTax = 0;
  let totalDailyFood = 0;

  if (player.ownKingdom?.owned && !player.ownKingdom.occupiedBy) {
    ownKingdomTax += 180;
    for (const bId of player.ownKingdom.buildings ?? []) {
      const hp = player.ownKingdom.buildingHealth?.[bId] ?? 100;
      const eff = getBuildingDamageMeta(hp).efficiencyMult;
      const lvl = Math.max(1, Math.min(5, Math.round(player.ownKingdom.buildingLevels?.[bId] ?? 1)));
      const lvlMult = 1 + (lvl - 1) * 0.35;
      if (bId === 'market') ownKingdomTax += Math.round(160 * eff * lvlMult);
      else if (bId === 'treasury') ownKingdomTax += Math.round(210 * eff * lvlMult);
      else if (bId === 'gold_mine') ownKingdomTax += Math.round(240 * eff * lvlMult);
      else if (bId === 'cottage') ownKingdomTax += Math.round(95 * eff * lvlMult);
      else if (bId === 'tavern') ownKingdomTax += Math.round(110 * eff * lvlMult);
      else if (bId === 'farm') totalDailyFood += Math.round(12 * eff * lvlMult);
    }
  }

  let borderTerritoriesTax = 0;
  for (const bt of pol.borderTerritories ?? []) {
    if (bt.ownerId !== 'player_kingdom') continue;
    const eff = bt.structureHpPct <= 0 ? 0.35 : 0.5 + (bt.structureHpPct / 100) * 0.5;
    borderTerritoriesTax += Math.round(bt.dailyTaxGold * eff);
    totalDailyFood += Math.round(bt.dailyFoodYield * eff);
  }

  let conqueredKingdomsTax = 0;
  const occMap = pol.occupiedCities ?? {};
  for (const rId of ALL_POLITY_IDS) {
    const city = occMap[rId];
    const rt = pol.polities[rId];
    if (city) {
      conqueredKingdomsTax += Math.round(city.dailyTaxYield * (0.5 + city.prosperityPct / 200));
    } else if (rt?.conqueredBy === 'player_kingdom') {
      conqueredKingdomsTax += 680;
    }
  }

  const totalDailyTax = ownKingdomTax + borderTerritoriesTax + conqueredKingdomsTax;
  return {
    ownKingdomTax,
    borderTerritoriesTax,
    conqueredKingdomsTax,
    totalDailyTax,
    totalDailyFood,
  };
}

// ============================================================================
// LIVE FIELD BATTLES, APPROXIMATE PATROL ZONES & PROVINCIAL GOVERNANCE
// ============================================================================

export interface ApproxRealmPatrolZone {
  id: string;
  realmId: KingdomRealmId;
  label: string;
  tx: number;
  ty: number;
  approxTroops: number;
  radiusTiles: number;
  isPlayerProvince: boolean;
  isPlayerCrownPatrol?: boolean;
}

/**
 * Computes live approximate positions ("plus minus kde jsou jednotky cizích států i tvých provincií")
 * of each kingdom's standing border patrols & scouts orbiting their roads and frontier outposts.
 */
export function getApproxRealmPatrolZones(
  pol: WorldPoliticsState,
  playTimeSec: number,
  playerCrownOpts?: {
    ownPlotTx: number;
    ownPlotTy: number;
    kingdomName?: string;
    crownPatrolTroops: number;
  }
): ApproxRealmPatrolZone[] {
  const zones: ApproxRealmPatrolZone[] = [];
  ALL_POLITY_IDS.forEach((rId, idx) => {
    const rt = pol.polities[rId];
    if (!rt) return;
    const meta = POLITY_META[rId];
    const pool = Math.max(0, rt.borderPatrols + rt.scouts);
    if (pool < 3) return;
    const isMine = isPlayerOwnedRealm(pol, rId);

    // Primary road patrol orbiting at ~58% of territoryRadius (snapped to open walkable ground!)
    const phaseA = playTimeSec * 0.014 + idx * 1.17;
    const orbitR = Math.max(55, Math.min(135, meta.territoryRadius * 0.58));
    const rawTxA = Math.max(70, Math.min(1930, Math.round(meta.capitalTx + Math.cos(phaseA) * orbitR)));
    const rawTyA = Math.max(70, Math.min(1930, Math.round(meta.capitalTy + Math.sin(phaseA) * orbitR)));
    const posA = snapPoliticsTileToOpenGround(rawTxA, rawTyA, 22);
    zones.push({
      id: `pz_${rId}_a`,
      realmId: rId,
      label: isMine ? `Provinční hlídka (${meta.shortName})` : `Pohraniční hlídka (${meta.shortName})`,
      tx: posA.tx,
      ty: posA.ty,
      approxTroops: Math.max(3, Math.round(pool * 0.55)),
      radiusTiles: 36,
      isPlayerProvince: isMine,
    });

    if (pool >= 10) {
      const phaseB = -playTimeSec * 0.012 + idx * 2.05 + Math.PI;
      const orbitB = Math.max(70, Math.min(165, meta.territoryRadius * 0.82));
      const rawTxB = Math.max(70, Math.min(1930, Math.round(meta.capitalTx + Math.cos(phaseB) * orbitB)));
      const rawTyB = Math.max(70, Math.min(1930, Math.round(meta.capitalTy + Math.sin(phaseB) * orbitB)));
      const posB = snapPoliticsTileToOpenGround(rawTxB, rawTyB, 22);
      zones.push({
        id: `pz_${rId}_b`,
        realmId: rId,
        label: isMine ? `Průzkum provincie (${meta.shortName})` : `Přední zvědové (${meta.shortName})`,
        tx: posB.tx,
        ty: posB.ty,
        approxTroops: Math.max(3, Math.round(pool * 0.45)),
        radiusTiles: 34,
        isPlayerProvince: isMine,
      });
    }
  });

  if (playerCrownOpts && playerCrownOpts.crownPatrolTroops >= 2) {
    const kName = playerCrownOpts.kingdomName || 'Tvé království';
    const phaseP = playTimeSec * 0.013 + 0.6;
    const posP1 = snapPoliticsTileToOpenGround(
      playerCrownOpts.ownPlotTx + Math.cos(phaseP) * 62,
      playerCrownOpts.ownPlotTy + Math.sin(phaseP) * 62,
      20
    );
    zones.push({
      id: 'pz_player_crown_a',
      realmId: 'lumeria',
      label: `Tvá královská hlídka (${kName})`,
      tx: posP1.tx,
      ty: posP1.ty,
      approxTroops: Math.max(3, Math.ceil(playerCrownOpts.crownPatrolTroops * 0.6)),
      radiusTiles: 34,
      isPlayerProvince: true,
      isPlayerCrownPatrol: true,
    });
    if (playerCrownOpts.crownPatrolTroops >= 5) {
      const posP2 = snapPoliticsTileToOpenGround(
        playerCrownOpts.ownPlotTx + Math.cos(phaseP + Math.PI) * 78,
        playerCrownOpts.ownPlotTy + Math.sin(phaseP + Math.PI) * 78,
        20
      );
      zones.push({
        id: 'pz_player_crown_b',
        realmId: 'lumeria',
        label: `Tvá pohraniční patrola (${kName})`,
        tx: posP2.tx,
        ty: posP2.ty,
        approxTroops: Math.max(3, Math.floor(playerCrownOpts.crownPatrolTroops * 0.5)),
        radiusTiles: 32,
        isPlayerProvince: true,
        isPlayerCrownPatrol: true,
      });
    }
  }

  return zones;
}

function finalizeFieldBattleOutcome(
  player: PlayerState,
  pol: WorldPoliticsState,
  battle: WorldFieldBattle,
  playSec: number,
  clock: { day: number; timeText: string },
  onImportantEvent?: (msg: string, tone: 'gold' | 'info' | 'danger' | 'quest') => void
): { playerRewardGold: number; victoryMessage?: string } {
  const aWon = battle.sideATroops > 0 && battle.sideBTroops <= 0;
  const winnerId: KingdomRealmId | 'monsters' = aWon ? battle.sideAId : battle.sideBId;
  const loserId: KingdomRealmId | 'monsters' = aWon ? battle.sideBId : battle.sideAId;
  const survivors = Math.max(1, aWon ? battle.sideATroops : battle.sideBTroops);

  if (winnerId !== 'monsters') {
    const wMeta = POLITY_META[winnerId];
    pol.polities[winnerId].treasuryGold += 420;
    // If fought over a border territory, transfer ownership to the victor!
    if (battle.territoryId && pol.borderTerritories) {
      const bt = pol.borderTerritories.find((t) => t.id === battle.territoryId);
      if (bt && bt.ownerId !== winnerId && bt.ownerId !== 'player_kingdom') {
        const winOwner = isPlayerOwnedRealm(pol, winnerId) ? 'player_kingdom' : winnerId;
        bt.ownerId = winOwner;
        bt.garrisonCount = Math.min(bt.maxGarrison, Math.max(3, Math.min(6, survivors)));
      }
    }
    // Surviving victorious troops march back home visibly on the map!
    pol.expeditions.push({
      id: `exp_ret_${battle.id}`,
      ownerId: winnerId,
      targetRealmId: 'monsters',
      goal: 'border_patrol',
      label: `Vítězný oddíl (${wMeta.shortName})`,
      commanderName: wMeta.commanderName,
      troops: survivors,
      initialTroops: survivors,
      unitTier: wMeta.unitTier,
      fromTx: wMeta.capitalTx,
      fromTy: wMeta.capitalTy,
      toTx: battle.tx,
      toTy: battle.ty,
      currentTx: battle.tx,
      currentTy: battle.ty,
      progress: 0.96,
      status: 'returning',
      createdAtPlaySec: playSec,
    });

    const lLabel = loserId === 'monsters' ? 'smečku nestvůr' : POLITY_META[loserId].name;
    // Decisive AI-vs-AI victory can let a foreign empire annex a collapsed rival kingdom!
    if (
      loserId !== 'monsters' &&
      !isPlayerOwnedRealm(pol, winnerId) &&
      !isPlayerOwnedRealm(pol, loserId) &&
      !POLITY_META[loserId].safeNeutralZone &&
      !areRealmsUnderSameCrown(pol, winnerId, loserId)
    ) {
      const loserRt = pol.polities[loserId];
      if (loserRt && (loserRt.garrison <= 12 || getTotalPolitySoldiers(loserRt) <= 28)) {
        const overlordId =
          pol.polities[winnerId]?.conqueredBy && pol.polities[winnerId].conqueredBy !== 'player_kingdom'
            ? (pol.polities[winnerId].conqueredBy as KingdomRealmId)
            : winnerId;
        loserRt.conqueredBy = overlordId;
        sanitizeConqueredRealmTreaties(pol, player);
        const empireCount = getAiEmpireRealmIds(pol, overlordId).length;
        pushWorldNews(
          pol,
          'siege',
          `ŘÍŠE SE ROZŠIŘUJE: ${POLITY_META[overlordId].shortName} dobyla ${POLITY_META[loserId].shortName}!`,
          `Po drtivém vítězství v poli padla obrana ${POLITY_META[loserId].capitalName}. ${POLITY_META[overlordId].name} nyní ovládá ${empireCount} království!`,
          playSec,
          clock.day,
          clock.timeText,
          [overlordId, loserId]
        );
        onImportantEvent?.(
          `EXPANZE ŘÍŠE: ${POLITY_META[overlordId].name} dobylo ${POLITY_META[loserId].name} (ovládá ${empireCount} království)!`,
          'info'
        );
      }
    }
    pushWorldNews(
      pol,
      'battle',
      `Vítězství v polní bitvě: ${wMeta.shortName} porazila ${lLabel}!`,
      `V bitvě „${battle.title}“ u [${battle.tx}, ${battle.ty}] zvítězilo vojsko ${wMeta.name} (přežilo ${survivors} vojáků).`,
      playSec,
      clock.day,
      clock.timeText,
      loserId === 'monsters' ? [winnerId] : [winnerId, loserId]
    );
  }

  let playerRewardGold = 0;
  let victoryMessage: string | undefined;
  if (
    ((battle.playerKillsInBattle ?? 0) > 0 || battle.playerHelpedSide) &&
    battle.playerHelpedSide &&
    winnerId === battle.playerHelpedSide
  ) {
    const helpedId = battle.playerHelpedSide;
    const hMeta = POLITY_META[helpedId];
    const kills = Math.max(1, battle.playerKillsInBattle ?? 1);
    const centuryBonus = battle.isCenturyBattle ? 750 : 0;
    playerRewardGold = Math.min(2400, 350 + kills * 55 + centuryBonus);
    player.gold += playerRewardGold;
    let repGain = 0;
    let relGain = 0;
    let promotedText = '';
    if (!isPlayerOwnedRealm(pol, helpedId)) {
      if (!player.kingdomReputations) player.kingdomReputations = { ...DEFAULT_KINGDOM_REPUTATIONS };
      repGain = Math.min(36, 16 + Math.min(12, kills * 2) + (battle.isCenturyBattle ? 10 : 0));
      relGain = Math.min(40, 18 + Math.min(14, kills * 2) + (battle.isCenturyBattle ? 10 : 0));
      player.kingdomReputations[helpedId] = Math.min(
        100,
        (player.kingdomReputations[helpedId] ?? 0) + repGain
      );
      const nextRel = adjustDiplomaticRelation(pol, 'player_kingdom', helpedId, relGain);
      const curTreaty = getDiplomaticTreaty(pol, 'player_kingdom', helpedId);
      // Clear any lingering short-term aggro and reward major war help with stronger diplomatic standing!
      if (pol.shortTermAggroUntilSec?.[helpedId]) {
        delete pol.shortTermAggroUntilSec[helpedId];
      }
      if (curTreaty === 'peace' && nextRel >= 35) {
        setDiplomaticTreaty(pol, 'player_kingdom', helpedId, 'trade');
        promotedText = ' · Uzavřena obchodní dohoda!';
      } else if (curTreaty === 'trade' && nextRel >= 68 && hMeta.category !== 'neutral') {
        setDiplomaticTreaty(pol, 'player_kingdom', helpedId, 'alliance');
        promotedText = ' · Navázáno VOJENSKÉ SPOJENECTVÍ!';
      }
    }
    victoryMessage = `SPOLEČNÉ VÍTĚZSTVÍ S ${hMeta.shortName.toUpperCase()}! Za pomoc ve válce získáváš +${playerRewardGold} zl.${
      isPlayerOwnedRealm(pol, helpedId)
        ? ' (ubráněna tvá provincie!)'
        : ` · +${repGain} reputace · +${relGain} politických bodů${promotedText}`
    }`;
    pushWorldNews(
      pol,
      'battle',
      `Hrdina rozhodl bitvu po boku ${hMeta.name}!`,
      `Díky tvému přímému zásahu v bitvě „${battle.title}“ zvítězili spojenci z ${hMeta.shortName} (+${playerRewardGold} zl.${
        repGain > 0 ? `, +${repGain} reputace, +${relGain} vztah` : ''
      }).`,
      playSec,
      clock.day,
      clock.timeText,
      ['player_kingdom', helpedId]
    );
    onImportantEvent?.(victoryMessage, 'gold');
  }
  return { playerRewardGold, victoryMessage };
}

function tickWorldFieldBattles(
  player: PlayerState,
  pol: WorldPoliticsState,
  playSec: number,
  clock: { day: number; timeText: string },
  opts: {
    playerTx: number;
    playerTy: number;
    playerPlotCoords?: { tx: number; ty: number };
    onImportantEvent?: (msg: string, tone: 'gold' | 'info' | 'danger' | 'quest') => void;
  }
): void {
  if (!pol.fieldBattles) pol.fieldBattles = [];
  const nextBattles: WorldFieldBattle[] = [];

  for (const fb of pol.fieldBattles) {
    if (fb.sideATroops <= 0 || fb.sideBTroops <= 0) {
      finalizeFieldBattleOutcome(player, pol, fb, playSec, clock, opts.onImportantEvent);
      continue;
    }

    const snapped = snapPoliticsTileToOpenGround(fb.tx, fb.ty, 30);
    fb.tx = snapped.tx;
    fb.ty = snapped.ty;

    const distToPlayer = Math.hypot(fb.tx - opts.playerTx, fb.ty - opts.playerTy);
    // When player is FAR (> 82 tiles), advance slow offscreen skirmish every 13.5s so battles last 4-6 minutes and never vanish while player travels to them!
    // When player is within 82 tiles, real physical soldiers on screen fight each other 1:1!
    if (distToPlayer > 82 && playSec - fb.lastSkirmishPlaySec >= 13.5) {
      fb.lastSkirmishPlaySec = playSec;
      const tierA = POLITY_META[fb.sideAId].unitTier;
      const tierB = fb.sideBId === 'monsters' ? 3 : POLITY_META[fb.sideBId].unitTier;
      const pKillB = Math.min(0.82, 0.38 + tierA * 0.08);
      const pKillA = Math.min(0.82, 0.38 + tierB * 0.08);
      if (Math.random() < pKillB) fb.sideBTroops = Math.max(0, fb.sideBTroops - 1);
      if (Math.random() < pKillA) fb.sideATroops = Math.max(0, fb.sideATroops - 1);

      if (fb.sideATroops <= 0 || fb.sideBTroops <= 0) {
        finalizeFieldBattleOutcome(player, pol, fb, playSec, clock, opts.onImportantEvent);
        continue;
      }
    }
    nextBattles.push(fb);
  }
  pol.fieldBattles = nextBattles;

  // Realistic, deliberate battle cadence — battles do NOT spam nonstop!
  // Max 2 concurrent world battles (3 if player is actively fighting wars), with >= 70s cooldown between new battles!
  const playerActiveWars = ALL_POLITY_IDS.filter(
    (rId) => !isPlayerOwnedRealm(pol, rId) && isAtWarWithPlayer(player, rId)
  ).length;
  const maxConcurrentBattles = playerActiveWars > 0 ? 3 : 2;
  const battleCooldownReady = playSec - (pol.lastFieldBattleSpawnPlaySec ?? 0) >= 70;
  if (pol.fieldBattles.length < maxConcurrentBattles && battleCooldownReady && Math.random() < 0.42) {
    pol.lastFieldBattleSpawnPlaySec = playSec;
    const warringPairs: [KingdomRealmId, KingdomRealmId, { tx: number; ty: number }?][] = [];

    // 1) Wars involving player's conquered provinces or allies fighting player's war enemies
    const playerProvinces = ALL_POLITY_IDS.filter((rId) => isPlayerOwnedRealm(pol, rId));
    const playerAllies = ALL_POLITY_IDS.filter(
      (rId) => !isPlayerOwnedRealm(pol, rId) && getDiplomaticTreaty(pol, 'player_kingdom', rId) === 'alliance'
    );
    const playerEnemies = ALL_POLITY_IDS.filter(
      (rId) => !isPlayerOwnedRealm(pol, rId) && isAtWarWithPlayer(player, rId)
    );
    for (const enemyId of playerEnemies) {
      if (pol.polities[enemyId].mainArmy + pol.polities[enemyId].borderPatrols < 10) continue;
      const defenderProvince = playerProvinces[0] ?? playerAllies[0];
      if (defenderProvince && defenderProvince !== enemyId) {
        const already = pol.fieldBattles.some(
          (fb) =>
            (fb.sideAId === defenderProvince && fb.sideBId === enemyId) ||
            (fb.sideAId === enemyId && fb.sideBId === defenderProvince)
        );
        if (!already) {
          const anchor = player.ownKingdom?.owned && opts.playerPlotCoords
            ? {
                tx: Math.round((opts.playerPlotCoords.tx + POLITY_META[enemyId].capitalTx) * 0.5),
                ty: Math.round((opts.playerPlotCoords.ty + POLITY_META[enemyId].capitalTy) * 0.5),
              }
            : undefined;
          warringPairs.push([defenderProvince, enemyId, anchor]);
        }
      }
    }

    // 2) AI-vs-AI wars & frontier conflicts
    for (let i = 0; i < ALL_POLITY_IDS.length; i++) {
      for (let j = i + 1; j < ALL_POLITY_IDS.length; j++) {
        const a = ALL_POLITY_IDS[i];
        const b = ALL_POLITY_IDS[j];
        const mA = POLITY_META[a];
        const mB = POLITY_META[b];
        if (mA.safeNeutralZone || mB.safeNeutralZone) continue;
        if (mA.pactOfTheDeep && mB.pactOfTheDeep) continue;
        if (isPlayerOwnedRealm(pol, a) && isPlayerOwnedRealm(pol, b)) continue;
        const atWar =
          isPlayerOwnedRealm(pol, a)
            ? isAtWarWithPlayer(player, b)
            : isPlayerOwnedRealm(pol, b)
              ? isAtWarWithPlayer(player, a)
              : getDiplomaticTreaty(pol, a, b) === 'war' || getDiplomaticRelation(pol, a, b) <= -60;
        const poolA = pol.polities[a].mainArmy + pol.polities[a].borderPatrols;
        const poolB = pol.polities[b].mainArmy + pol.polities[b].borderPatrols;
        if (atWar && poolA >= 10 && poolB >= 10) {
          const already = pol.fieldBattles.some(
            (fb) => (fb.sideAId === a && fb.sideBId === b) || (fb.sideAId === b && fb.sideBId === a)
          );
          if (!already) warringPairs.push([a, b]);
        }
      }
    }
    if (warringPairs.length > 0) {
      const [sideA, sideB, customAnchor] = warringPairs[Math.floor(Math.random() * warringPairs.length)];
      const mA = POLITY_META[sideA];
      const mB = POLITY_META[sideB];
      const hasCenturyActive = pol.fieldBattles.some((fb) => fb.isCenturyBattle);
      const poolA = pol.polities[sideA].mainArmy + pol.polities[sideA].borderPatrols + pol.polities[sideA].reserves;
      const poolB = pol.polities[sideB].mainArmy + pol.polities[sideB].borderPatrols + pol.polities[sideB].reserves;
      const makeCentury = !hasCenturyActive && poolA >= 75 && poolB >= 75;
      const tA = makeCentury
        ? Math.min(165, Math.max(85, Math.round(poolA * 0.72)))
        : Math.min(48, Math.max(18, Math.round(poolA * 0.28)));
      const tB = makeCentury
        ? Math.min(180, Math.max(85, Math.round(poolB * 0.72)))
        : Math.min(48, Math.max(18, Math.round(poolB * 0.28)));
      if (pol.polities[sideA].mainArmy >= 16) {
        pol.polities[sideA].mainArmy = Math.max(10, pol.polities[sideA].mainArmy - Math.min(28, Math.round(tA * 0.28)));
      }
      if (pol.polities[sideB].mainArmy >= 16) {
        pol.polities[sideB].mainArmy = Math.max(10, pol.polities[sideB].mainArmy - Math.min(28, Math.round(tB * 0.28)));
      }
      const ratio = 0.38 + Math.random() * 0.24;
      const rawBTx = customAnchor
        ? customAnchor.tx
        : Math.round(mA.capitalTx + (mB.capitalTx - mA.capitalTx) * ratio);
      const rawBTy = customAnchor
        ? customAnchor.ty
        : Math.round(mA.capitalTy + (mB.capitalTy - mA.capitalTy) * ratio);
      const openPos = snapPoliticsTileToOpenGround(rawBTx, rawBTy, 32);
      pol.fieldBattles.push({
        id: `fb_front_${sideA}_${sideB}_${Date.now()}`,
        title: makeCentury
          ? `BITVA STOLETÍ: ${mA.shortName} vs ${mB.shortName}`
          : `Hraniční bitva: ${mA.shortName} vs ${mB.shortName}`,
        locationLabel: `Pomezí [${openPos.tx}, ${openPos.ty}]`,
        tx: openPos.tx,
        ty: openPos.ty,
        sideAId: sideA,
        sideATroops: tA,
        sideAInitial: tA,
        sideBId: sideB,
        sideBTroops: tB,
        sideBInitial: tB,
        isCenturyBattle: makeCentury,
        startedAtPlaySec: playSec,
        lastSkirmishPlaySec: playSec,
      });
    }
  }
}

/** Explicitly commits the player to help a faction in an active live field battle (immediately blocks friendly fire!). */
export function joinFieldBattleSide(
  player: PlayerState,
  battleId: string,
  sideRealmId: KingdomRealmId
): { ok: boolean; message: string; battle?: WorldFieldBattle } {
  const pol = ensureWorldPolitics(player);
  const fb = (pol.fieldBattles ?? []).find((b) => b.id === battleId);
  if (!fb) {
    return { ok: false, message: 'Tato polní bitva již skončila.' };
  }
  if (fb.sideAId !== sideRealmId && fb.sideBId !== sideRealmId) {
    return { ok: false, message: 'Zvolená frakce v této bitvě nebojuje.' };
  }
  if (isAtWarWithPlayer(player, sideRealmId)) {
    return {
      ok: false,
      message: `S říší ${POLITY_META[sideRealmId].shortName} jsi ve válce — nemůžeš bojovat na jejich straně!`,
    };
  }
  fb.playerHelpedSide = sideRealmId;
  if (pol.shortTermAggroUntilSec?.[sideRealmId]) {
    delete pol.shortTermAggroUntilSec[sideRealmId];
  }
  const sMeta = POLITY_META[sideRealmId];
  return {
    ok: true,
    battle: fb,
    message: `Vstupuješ do bitvy po boku ${sMeta.name}! Jejich vojáci jsou chráněni před tvými útoky — pomoz jim zvítězit pro reputaci a odměnu!`,
  };
}

/** Records an on-screen casualty in a live WorldFieldBattle and resolves victory/rewards when one army is wiped out. */
export function recordFieldBattleUnitSlain(
  player: PlayerState,
  battleId: string,
  slainSide: 'A' | 'B',
  byPlayerSide: boolean,
  clock: { day: number; timeText: string }
): {
  battleEnded: boolean;
  helpedRealmId?: KingdomRealmId;
  repBonusTick?: number;
  rewardGold: number;
  victoryMessage?: string;
} {
  const pol = ensureWorldPolitics(player);
  const idx = (pol.fieldBattles ?? []).findIndex((b) => b.id === battleId);
  if (idx < 0) return { battleEnded: false, rewardGold: 0 };

  const fb = pol.fieldBattles![idx];
  if (slainSide === 'A') {
    fb.sideATroops = Math.max(0, fb.sideATroops - 1);
  } else {
    fb.sideBTroops = Math.max(0, fb.sideBTroops - 1);
  }

  let helpedRealmId: KingdomRealmId | undefined;
  let repBonusTick = 0;
  if (byPlayerSide) {
    fb.playerKillsInBattle = (fb.playerKillsInBattle ?? 0) + 1;
    const opposingSide = slainSide === 'A' ? fb.sideBId : fb.sideAId;
    if (opposingSide !== 'monsters' && !isAtWarWithPlayer(player, opposingSide)) {
      fb.playerHelpedSide = opposingSide;
      helpedRealmId = opposingSide;
      // Grant steady political goodwill during combat (+1 rep & +2 diplomatic points every 2 kills)!
      if (!isPlayerOwnedRealm(pol, opposingSide) && fb.playerKillsInBattle % 2 === 0) {
        if (!player.kingdomReputations) player.kingdomReputations = { ...DEFAULT_KINGDOM_REPUTATIONS };
        player.kingdomReputations[opposingSide] = Math.min(
          100,
          (player.kingdomReputations[opposingSide] ?? 0) + 1
        );
        adjustDiplomaticRelation(pol, 'player_kingdom', opposingSide, 2);
        repBonusTick = 1;
      }
    }
  }

  if (fb.sideATroops <= 0 || fb.sideBTroops <= 0) {
    pol.fieldBattles!.splice(idx, 1);
    const out = finalizeFieldBattleOutcome(player, pol, fb, player.playTimeSec ?? 0, clock);
    return {
      battleEnded: true,
      helpedRealmId: fb.playerHelpedSide,
      repBonusTick,
      rewardGold: out.playerRewardGold,
      victoryMessage: out.victoryMessage,
    };
  }
  return { battleEnded: false, helpedRealmId, repBonusTick, rewardGold: 0 };
}

// ============================================================================
// CONQUERED / OWNED CITY PRODUCTION BUILDINGS, UPGRADES (LV 1..5) & CITY WALLS
// ============================================================================

export const CITY_BUILDING_MAX_LEVEL = 5;

export interface CityBuildingDef {
  kind: CityBuildingKind;
  name: string;
  description: string;
  yieldLabel: (level: number) => string;
  baseGold: number;
  baseWood: number;
  baseStone: number;
  baseIron: number;
}

export const CITY_BUILDING_DEFS: CityBuildingDef[] = [
  {
    kind: 'quarry',
    name: 'Městský kamenolom',
    description: 'Pravidelně těží stavební kámen a železnou rudu do městského skladu.',
    yieldLabel: (lv) => `+${lv * 2} kamene, +${lv} železa / cyklus`,
    baseGold: 950,
    baseWood: 8,
    baseStone: 6,
    baseIron: 2,
  },
  {
    kind: 'gold_mine',
    name: 'Zlatý důl města',
    description: 'Těží zlatou rudu a výrazně navyšuje zlaté zisky města.',
    yieldLabel: (lv) => `+${lv * 340} zl./den, +${lv} zlaté rudy / cyklus`,
    baseGold: 1450,
    baseWood: 10,
    baseStone: 12,
    baseIron: 5,
  },
  {
    kind: 'lumbermill',
    name: 'Dřevorubecká pila',
    description: 'Těží kvalitní dřevo pro stavbu a opravy v celé tvé říši.',
    yieldLabel: (lv) => `+${lv * 2} dřeva / cyklus`,
    baseGold: 850,
    baseWood: 4,
    baseStone: 6,
    baseIron: 2,
  },
  {
    kind: 'market',
    name: 'Kupecké tržiště',
    description: 'Zvyšuje denní daně, hromadí zlato a uklidňuje obyvatele města.',
    yieldLabel: (lv) => `+${lv * 260} zl./den · -${Math.min(3, lv)} neklidu`,
    baseGold: 1150,
    baseWood: 10,
    baseStone: 8,
    baseIron: 3,
  },
  {
    kind: 'barracks',
    name: 'Městská kasárna',
    description: 'Posiluje obranu města, zvyšuje kapacitu posádky a potlačuje vzpoury.',
    yieldLabel: (lv) => `+${lv * 3} síly posádky · vyšší bezpečnost`,
    baseGold: 1250,
    baseWood: 10,
    baseStone: 10,
    baseIron: 6,
  },
  {
    kind: 'walls',
    name: 'Kamenné hradby města',
    description: 'Opevňuje město, opravuje bránu a střílí obranné šípy na útočníky!',
    yieldLabel: (lv) => `Úr.${lv} hradby · +${lv * 14}% obrany · salvy věží`,
    baseGold: 1600,
    baseWood: 8,
    baseStone: 18,
    baseIron: 6,
  },
];

export function getOccupiedCityBuildingLevel(
  player: PlayerState,
  realmId: KingdomRealmId,
  kind: CityBuildingKind
): number {
  const pol = ensureWorldPolitics(player);
  return Math.max(0, Math.min(CITY_BUILDING_MAX_LEVEL, Math.round(pol.occupiedCities?.[realmId]?.cityBuildings?.[kind] ?? 0)));
}

export function getOccupiedCityBuildingCost(
  kind: CityBuildingKind,
  currentLevel: number
): { nextLevel: number; gold: number; wood: number; stone: number; iron: number } | null {
  if (currentLevel >= CITY_BUILDING_MAX_LEVEL) return null;
  const def = CITY_BUILDING_DEFS.find((d) => d.kind === kind);
  if (!def) return null;
  const nextLevel = currentLevel + 1;
  const mult = 1 + currentLevel * 0.65;
  return {
    nextLevel,
    gold: Math.round(def.baseGold * mult),
    wood: Math.round(def.baseWood * (1 + currentLevel * 0.45)),
    stone: Math.round(def.baseStone * (1 + currentLevel * 0.5)),
    iron: Math.round(def.baseIron * (1 + currentLevel * 0.45)),
  };
}

export function buyOrUpgradeOccupiedCityBuilding(
  player: PlayerState,
  realmId: KingdomRealmId,
  kind: CityBuildingKind,
  consumeMats: (reqs: { itemDefId: string; qty: number }[]) => boolean,
  clock: { day: number; timeText: string }
): { ok: boolean; message: string; tone: 'gold' | 'danger' | 'info' } {
  const pol = ensureWorldPolitics(player);
  if (!isPlayerOwnedRealm(pol, realmId)) {
    return { ok: false, message: 'Toto město nepatří pod tvou korunu.', tone: 'danger' };
  }
  const meta = POLITY_META[realmId];
  if (!pol.occupiedCities) pol.occupiedCities = {};
  if (!pol.occupiedCities[realmId]) {
    pol.occupiedCities[realmId] = {
      realmId,
      cityName: meta.capitalName,
      mode: 'takeover_kingdom',
      garrisonAssigned: pol.polities[realmId]?.garrison ?? 8,
      requiredGarrison: 10,
      unrestPct: 12,
      prosperityPct: 75,
      refugeesDisplaced: 0,
      dailyTaxYield: 480,
      occupiedAtDay: clock.day,
      cityBuildings: {},
      storedResources: { gold: 0, stone: 0, wood: 0, iron: 0, goldOre: 0 },
    };
  }
  const occ = pol.occupiedCities[realmId]!;
  if (!occ.cityBuildings) occ.cityBuildings = {};
  const curLv = Math.max(0, Math.min(CITY_BUILDING_MAX_LEVEL, Math.round(occ.cityBuildings[kind] ?? 0)));
  const cost = getOccupiedCityBuildingCost(kind, curLv);
  const def = CITY_BUILDING_DEFS.find((d) => d.kind === kind)!;
  if (!cost) {
    return { ok: false, message: `${def.name} ve městě ${occ.cityName} je již na maximální úrovni (${CITY_BUILDING_MAX_LEVEL})!`, tone: 'info' };
  }
  if (player.gold < cost.gold) {
    return { ok: false, message: `Na stavbu/vylepšení (${def.name}) potřebuješ ${cost.gold.toLocaleString('cs-CZ')} zl.`, tone: 'danger' };
  }
  const reqMats = [
    { itemDefId: 'mat_wood', qty: cost.wood },
    { itemDefId: 'mat_stone', qty: cost.stone },
    { itemDefId: 'mat_iron', qty: cost.iron },
  ].filter((m) => m.qty > 0);
  if (!consumeMats(reqMats)) {
    return {
      ok: false,
      message: `Chybí stavební suroviny (${cost.wood} dřeva, ${cost.stone} kamene, ${cost.iron} železa).`,
      tone: 'danger',
    };
  }

  player.gold -= cost.gold;
  occ.cityBuildings[kind] = cost.nextLevel;

  // Immediate tangible city upgrades!
  if (kind === 'walls') {
    const fb = getForeignBuildingsForRealm(pol, realmId);
    for (const b of fb) {
      if (b.kind === 'walls' || b.kind === 'gate') {
        b.healthPct = 100;
        b.isRepairing = false;
      }
    }
    pol.polities[realmId].cityIntegrityPct = Math.min(100, pol.polities[realmId].cityIntegrityPct + 18);
    occ.unrestPct = Math.max(0, occ.unrestPct - 8);
  } else if (kind === 'market') {
    occ.prosperityPct = Math.min(100, occ.prosperityPct + 10);
    occ.dailyTaxYield += 220;
  } else if (kind === 'gold_mine') {
    occ.dailyTaxYield += 280;
  } else if (kind === 'barracks') {
    pol.polities[realmId].garrison += 4;
    occ.garrisonAssigned += 4;
    occ.unrestPct = Math.max(0, occ.unrestPct - 6);
  }

  pushWorldNews(
    pol,
    'economy',
    `${curLv === 0 ? 'Nová stavba' : 'Vylepšení'} ve městě ${occ.cityName}: ${def.name} (Úr. ${cost.nextLevel})`,
    `Tvé město ${occ.cityName} bylo posíleno stavbou ${def.name} na úroveň ${cost.nextLevel}/${CITY_BUILDING_MAX_LEVEL}.`,
    player.playTimeSec ?? 0,
    clock.day,
    clock.timeText,
    ['player_kingdom', realmId]
  );

  return {
    ok: true,
    message: `${curLv === 0 ? 'Postaveno' : 'Vylepšeno'}: ${def.name} Úr. ${cost.nextLevel} ve městě ${occ.cityName}! (${def.yieldLabel(cost.nextLevel)})`,
    tone: 'gold',
  };
}

export function getTotalPendingCityResources(player: PlayerState): OccupiedCityResourceVault {
  const pol = ensureWorldPolitics(player);
  const total: OccupiedCityResourceVault = { gold: 0, stone: 0, wood: 0, iron: 0, goldOre: 0 };
  for (const occ of Object.values(pol.occupiedCities ?? {})) {
    if (!occ?.storedResources) continue;
    total.gold += occ.storedResources.gold ?? 0;
    total.stone += occ.storedResources.stone ?? 0;
    total.wood += occ.storedResources.wood ?? 0;
    total.iron += occ.storedResources.iron ?? 0;
    total.goldOre += occ.storedResources.goldOre ?? 0;
  }
  return total;
}

export function collectAllOccupiedCityResources(player: PlayerState): OccupiedCityResourceVault {
  const pol = ensureWorldPolitics(player);
  const collected: OccupiedCityResourceVault = { gold: 0, stone: 0, wood: 0, iron: 0, goldOre: 0 };
  for (const occ of Object.values(pol.occupiedCities ?? {})) {
    if (!occ?.storedResources) continue;
    collected.gold += occ.storedResources.gold ?? 0;
    collected.stone += occ.storedResources.stone ?? 0;
    collected.wood += occ.storedResources.wood ?? 0;
    collected.iron += occ.storedResources.iron ?? 0;
    collected.goldOre += occ.storedResources.goldOre ?? 0;
    occ.storedResources = { gold: 0, stone: 0, wood: 0, iron: 0, goldOre: 0 };
  }
  if (collected.gold > 0) {
    player.gold += collected.gold;
  }
  return collected;
}

/** Provincial governance: Recruits +6 garrison troops at a player-conquered kingdom's barracks. */
export function reinforceConqueredProvinceGarrison(
  player: PlayerState,
  realmId: KingdomRealmId,
  clock: { day: number; timeText: string }
): { ok: boolean; message: string; tone: 'gold' | 'danger' | 'info' } {
  const pol = ensureWorldPolitics(player);
  if (!isPlayerOwnedRealm(pol, realmId)) {
    return { ok: false, message: 'Toto území nepatří pod tvou korunu.', tone: 'danger' };
  }
  const cost = 240;
  if (player.gold < cost) {
    return { ok: false, message: `Na posílení posádky provincie potřebuješ ${cost} zlata.`, tone: 'danger' };
  }
  const infra = getForeignRealmInfrastructureEffects(pol, realmId);
  if (infra.barracksDestroyed) {
    return {
      ok: false,
      message: 'Kasárna v této pevnosti jsou zničená — nejprve oprav budovy pevnosti!',
      tone: 'danger',
    };
  }
  player.gold -= cost;
  pol.polities[realmId].garrison += 4;
  pol.polities[realmId].borderPatrols += 2;
  pol.polities[realmId].pendingBarracksSpawns = Math.min(8, (pol.polities[realmId].pendingBarracksSpawns ?? 0) + 2);
  const occ = pol.occupiedCities?.[realmId];
  if (occ) {
    occ.garrisonAssigned = Math.min(40, occ.garrisonAssigned + 6);
    occ.unrestPct = Math.max(0, occ.unrestPct - 12);
  }
  pushWorldNews(
    pol,
    'economy',
    `Posílena posádka provincie ${POLITY_META[realmId].capitalName} (+6 vojáků)`,
    `Místní kasárna vyzbrojila nové strážce a pohraniční hlídky pod tvou korunou.`,
    player.playTimeSec ?? 0,
    clock.day,
    clock.timeText,
    ['player_kingdom', realmId]
  );
  return {
    ok: true,
    message: `Posádka provincie ${POLITY_META[realmId].capitalName} posílena o +6 vojáků (-${cost} zl.)!`,
    tone: 'gold',
  };
}

/** Provincial governance: Repairs all damaged buildings in a player-conquered stronghold by +35%. */
export function repairConqueredProvinceBuildings(
  player: PlayerState,
  realmId: KingdomRealmId,
  clock: { day: number; timeText: string }
): { ok: boolean; message: string; tone: 'gold' | 'danger' | 'info' } {
  const pol = ensureWorldPolitics(player);
  if (!isPlayerOwnedRealm(pol, realmId)) {
    return { ok: false, message: 'Toto území nepatří pod tvou korunu.', tone: 'danger' };
  }
  const blds = getForeignBuildingsForRealm(pol, realmId);
  if (blds.every((b) => b.healthPct >= 100)) {
    return { ok: false, message: 'Všechny stavby v této provincii jsou již plně opraveny (100 %).', tone: 'info' };
  }
  const cost = 350;
  if (player.gold < cost) {
    return { ok: false, message: `Na opravu pevnosti provincie potřebuješ ${cost} zlata.`, tone: 'danger' };
  }
  player.gold -= cost;
  for (const b of blds) {
    b.healthPct = Math.min(100, Math.round(b.healthPct + 35));
    b.isRepairing = b.healthPct < 100;
  }
  pol.polities[realmId].cityIntegrityPct = getForeignRealmInfrastructureEffects(pol, realmId).avgIntegrityPct;
  const occ = pol.occupiedCities?.[realmId];
  if (occ) {
    occ.prosperityPct = Math.min(100, occ.prosperityPct + 10);
    occ.unrestPct = Math.max(0, occ.unrestPct - 8);
  }
  pushWorldNews(
    pol,
    'economy',
    `Opraveno opevnění provincie ${POLITY_META[realmId].capitalName}`,
    `Stavitelé opravili hradby, kasárna a budovy v provincii ${POLITY_META[realmId].name} na průměrných ${pol.polities[realmId].cityIntegrityPct} %.`,
    player.playTimeSec ?? 0,
    clock.day,
    clock.timeText,
    ['player_kingdom', realmId]
  );
  return {
    ok: true,
    message: `Budovy pevnosti ${POLITY_META[realmId].capitalName} opraveny o +35 % (-${cost} zl.)!`,
    tone: 'gold',
  };
}

/** Provincial governance: Grants independence to a conquered kingdom as a grateful sovereign military ally. */
export function releaseConqueredProvinceAsAlly(
  player: PlayerState,
  realmId: KingdomRealmId,
  clock: { day: number; timeText: string }
): { ok: boolean; message: string; tone: 'gold' | 'danger' | 'info' } {
  const pol = ensureWorldPolitics(player);
  if (!isPlayerOwnedRealm(pol, realmId)) {
    return { ok: false, message: 'Toto království není tvou provincií.', tone: 'info' };
  }
  const meta = POLITY_META[realmId];
  pol.polities[realmId].conqueredBy = undefined;
  pol.polities[realmId].neutralityViolatedByPlayer = false;
  if (pol.occupiedCities) {
    delete pol.occupiedCities[realmId];
  }
  setDiplomaticTreaty(pol, 'player_kingdom', realmId, meta.safeNeutralZone ? 'peace' : 'alliance');
  setDiplomaticRelation(pol, 'player_kingdom', realmId, 78);
  if (!player.kingdomReputations) player.kingdomReputations = { ...DEFAULT_KINGDOM_REPUTATIONS };
  player.kingdomReputations[realmId] = Math.max(45, (player.kingdomReputations[realmId] ?? 0) + 45);
  player.karma = Math.min(100, Math.round((player.karma ?? 0) + 12));
  pushWorldNews(
    pol,
    'diplomacy',
    `${meta.name} získalo svobodu jako věrný spojenec koruny!`,
    `Udělil jsi samosprávu a svobodu říši ${meta.name}. Z vděčnosti s tebou uzavřela pevné přátelství (+45 reputace, +12 Karma).`,
    player.playTimeSec ?? 0,
    clock.day,
    clock.timeText,
    ['player_kingdom', realmId]
  );
  return {
    ok: true,
    message: `${meta.name} bylo uvolněno jako samostatný přátelský spojenec (+45 reputace, +12 Karma)!`,
    tone: 'gold',
  };
}

/** Summons allied coalition reinforcements directly into the player's active capital siege or nearby Century Battle! */
export function callAlliesIntoCurrentBattleOrSiege(
  player: PlayerState,
  playerTx: number,
  playerTy: number,
  clock: { day: number; timeText: string }
): { ok: boolean; message: string; tone: 'gold' | 'info' | 'danger'; troopsAdded: number; allyNames: string[] } {
  if (player.level < 40) {
    return {
      ok: false,
      message: 'Do 40. úrovně jsi dobrodruh — zapojení do bitev mocností a povolávání spojenců se odemkne na 40. úrovni!',
      tone: 'info',
      troopsAdded: 0,
      allyNames: [],
    };
  }
  const pol = ensureWorldPolitics(player);
  const allies = ALL_POLITY_IDS.filter(
    (rId) =>
      !isPlayerOwnedRealm(pol, rId) &&
      (getDiplomaticTreaty(pol, 'player_kingdom', rId) === 'alliance' ||
        getDiplomaticRelation(pol, 'player_kingdom', rId) >= 65) &&
      pol.polities[rId].mainArmy >= 10
  );

  if (allies.length === 0) {
    return {
      ok: false,
      message: 'Nemáš žádné volné spojence s armádou! Uzavři nejprve Spojenectví v Diplomacii.',
      tone: 'danger',
      troopsAdded: 0,
      allyNames: [],
    };
  }

  // 1) Active foreign city siege?
  if (pol.activeForeignSiege && pol.activeForeignSiege.phase !== 'conquered_pending_choice') {
    const siege = pol.activeForeignSiege;
    const validAllies = allies.filter((aId) => aId !== siege.realmId);
    if (validAllies.length === 0) {
      return { ok: false, message: 'Žádný spojenec nemůže zaútočit na toto město.', tone: 'info', troopsAdded: 0, allyNames: [] };
    }
    let added = 0;
    const joinedNames: string[] = [];
    if (!siege.alliedRealmsJoined) siege.alliedRealmsJoined = [];
    for (const aId of validAllies) {
      const rt = pol.polities[aId];
      const send = Math.min(26, Math.max(8, Math.round(rt.mainArmy * 0.28)));
      rt.mainArmy = Math.max(6, rt.mainArmy - send);
      added += send;
      if (!siege.alliedRealmsJoined.includes(aId)) siege.alliedRealmsJoined.push(aId);
      joinedNames.push(POLITY_META[aId].shortName);
    }
    siege.alliedReinforcements = (siege.alliedReinforcements ?? 0) + added;
    pushWorldNews(
      pol,
      'siege',
      `SPOJENECKÉ POSILY: +${added} vojáků dorazilo k obléhání ${siege.cityName}!`,
      `Spojenci (${joinedNames.join(', ')}) vyslyšeli válečný roh a vrhli se do útoku po tvém boku.`,
      player.playTimeSec ?? 0,
      clock.day,
      clock.timeText,
      ['player_kingdom', siege.realmId, ...validAllies]
    );
    return {
      ok: true,
      message: `VÁLEČNÝ ROH! Spojenci (${joinedNames.join(', ')}) vyslali +${added} vojáků do obléhání ${siege.cityName}!`,
      tone: 'gold',
      troopsAdded: added,
      allyNames: joinedNames,
    };
  }

  // 2) Nearby field battle / Bitva století?
  const nearestFb = (pol.fieldBattles ?? [])
    .filter((fb) => fb.sideATroops > 0 && fb.sideBTroops > 0)
    .sort((a, b) => Math.hypot(a.tx - playerTx, a.ty - playerTy) - Math.hypot(b.tx - playerTx, b.ty - playerTy))[0];

  if (nearestFb && Math.hypot(nearestFb.tx - playerTx, nearestFb.ty - playerTy) <= 90) {
    const sideAEnemy = isAtWarWithPlayer(player, nearestFb.sideAId);
    const reinforceSide: 'A' | 'B' =
      nearestFb.sideBId !== 'monsters' && sideAEnemy && !isAtWarWithPlayer(player, nearestFb.sideBId)
        ? 'B'
        : 'A';
    let added = 0;
    const joinedNames: string[] = [];
    for (const aId of allies) {
      const rt = pol.polities[aId];
      const send = Math.min(28, Math.max(8, Math.round(rt.mainArmy * 0.25)));
      rt.mainArmy = Math.max(6, rt.mainArmy - send);
      added += send;
      joinedNames.push(POLITY_META[aId].shortName);
    }
    if (reinforceSide === 'A') {
      nearestFb.sideATroops += added;
      nearestFb.sideAInitial += added;
    } else {
      nearestFb.sideBTroops += added;
      nearestFb.sideBInitial += added;
    }
    nearestFb.alliedReinforcementsCalled = true;
    return {
      ok: true,
      message: `SPOJENECKÝ ÚTOK! ${joinedNames.join(', ')} posílili bitvu „${nearestFb.title}“ o +${added} vojáků!`,
      tone: 'gold',
      troopsAdded: added,
      allyNames: joinedNames,
    };
  }

  return {
    ok: false,
    message: 'Přibliž se k probíhající bitvě nebo zahaj obléhání hradu, aby k tobě mohli spojenci dorazit!',
    tone: 'info',
    troopsAdded: 0,
    allyNames: [],
  };
}

/** Deploys a permanent player watch-camp / guard detachment anywhere on the overworld map. */
export function deployFieldGarrisonAt(
  player: PlayerState,
  tx: number,
  ty: number,
  desiredSoldiers: number,
  label: string,
  clock: { day: number; timeText: string }
): { ok: boolean; message: string; tone: 'gold' | 'info' | 'danger'; garrison?: DeployedFieldGarrison } {
  if (player.level < 40) {
    return {
      ok: false,
      message: 'Do 40. úrovně jsi dobrodruh — vlastní armáda a polní hlídky se odemknou na 40. úrovni!',
      tone: 'info',
    };
  }
  const pol = ensureWorldPolitics(player);
  if (!pol.deployedFieldGarrisons) pol.deployedFieldGarrisons = [];
  if (pol.deployedFieldGarrisons.length >= 10) {
    return {
      ok: false,
      message: 'Můžeš mít maximálně 10 polních hlídek najednou. Některou nejprve stáhni na mapě.',
      tone: 'danger',
    };
  }
  const army = ensureSovereignArmy(player);
  const totalOwned = getTotalOwnedSoldiers(army);
  const stationedInBorders = (pol.borderTerritories ?? [])
    .filter((t) => t.ownerId === 'player_kingdom')
    .reduce((s, t) => s + t.garrisonCount, 0);
  const stationedInField = pol.deployedFieldGarrisons.reduce((s, g) => s + g.soldiers, 0);
  const available = Math.max(0, totalOwned - stationedInBorders - stationedInField);

  const count = Math.min(Math.max(2, desiredSoldiers), 10, available);
  if (count <= 0) {
    return {
      ok: false,
      message: 'Nemáš volné vojáky k ponechání na hlídce! Naverbuj nejprve vojáky ve Správě armády.',
      tone: 'danger',
    };
  }

  const openPos = snapPoliticsTileToOpenGround(tx, ty, 12);
  let needShift = count;
  for (const src of ['personal_army', 'reserve', 'castle_defense'] as const) {
    if (needShift <= 0) break;
    const take = Math.min(needShift, army.postAllocations[src]);
    army.postAllocations[src] -= take;
    army.postAllocations.border_patrols += take;
    needShift -= take;
  }
  syncArmyPostTotals(army);

  const garrison: DeployedFieldGarrison = {
    id: `fg_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    name: label || `Polní hlídka [${openPos.tx}, ${openPos.ty}]`,
    tx: openPos.tx,
    ty: openPos.ty,
    soldiers: count,
    createdAtDay: clock.day,
  };
  pol.deployedFieldGarrisons.push(garrison);
  return {
    ok: true,
    message: `Zanechal jsi zde strážní oddíl „${garrison.name}“ (${count} vojáků). Budou oblast trvale bránit!`,
    tone: 'gold',
    garrison,
  };
}

/** Recalls a player-deployed field guard post back to the personal army. */
export function recallFieldGarrison(
  player: PlayerState,
  garrisonId: string
): { ok: boolean; message: string; tone: 'gold' | 'info' | 'danger' } {
  const pol = ensureWorldPolitics(player);
  const list = pol.deployedFieldGarrisons ?? [];
  const idx = list.findIndex((g) => g.id === garrisonId);
  if (idx < 0) return { ok: false, message: 'Polní hlídka nebyla nalezena.', tone: 'danger' };
  const removed = list.splice(idx, 1)[0];
  const army = ensureSovereignArmy(player);
  const shiftBack = Math.min(removed.soldiers, army.postAllocations.border_patrols);
  army.postAllocations.border_patrols -= shiftBack;
  army.postAllocations.personal_army += shiftBack;
  syncArmyPostTotals(army);
  return {
    ok: true,
    message: `Oddíl „${removed.name}“ (${removed.soldiers} vojáků) byl stažen zpět k tvé armádě.`,
    tone: 'info',
  };
}

export interface VictoryPathMeta {
  id: VictoryPathId;
  title: string;
  subtitle: string;
  epilogue: string;
  accentColor: string;
  tierRank: number; // higher = grander victory
}

export const VICTORY_PATH_DEFS: Record<VictoryPathId, VictoryPathMeta> = {
  malakor_slain: {
    id: 'malakor_slain',
    title: 'Pád Pána zla Malakora',
    subtitle: 'Příběhové vítězství · Osvoboditel Přítmí',
    epilogue:
      'Malakor padl v srdci obsidiánové Citadely a nad Útočištěm znovu vyšel úsvit. Tvá legenda však nekončí — stále můžeš sjednotit všechna království a ovládnout celý svět!',
    accentColor: '#fbbf24',
    tierRank: 1,
  },
  triumph_of_light: {
    id: 'triumph_of_light',
    title: 'Vítězství Světla',
    subtitle: 'Zničení všech zlých království',
    epilogue:
      'Eldervar, Pakt Stínů, Kostlivcovo království i Démoničtí vlci byli rozprášeni! Temné legie přestaly existovat a nad celým kontinentem zavládl věk Světla.',
    accentColor: '#38bdf8',
    tierRank: 2,
  },
  reign_of_darkness: {
    id: 'reign_of_darkness',
    title: 'Vláda Temnoty',
    subtitle: 'Pád všech dobrých království',
    epilogue:
      'Lumerie, Světlohrad i Markrabství Vardonie padly na kolena a jejich králové zahynuli. Prapory Řádu Světla shořely v popelu a světu vládne tvá železná pěst!',
    accentColor: '#e879f9',
    tierRank: 2,
  },
  all_kingdoms_conquered: {
    id: 'all_kingdoms_conquered',
    title: 'Císař všech království',
    subtitle: 'Všech 10 království pod jedinou korunou',
    epilogue:
      'Všech deset velkých i podzemních a kostlivých říší sklonilo hlavu před tvým trůnem! Zbývá už jediný vrchol: vyčistit a zabrat i každou poslední pohraniční vesnici a doupě nestvůr pro Absolutní nadvládu světa.',
    accentColor: '#f59e0b',
    tierRank: 3,
  },
  total_world_dominion: {
    id: 'total_world_dominion',
    title: 'ABSOLUTNÍ VLÁDCE SVĚTA',
    subtitle: 'Nejvyšší vítězství · 100 % kontinentu tvé!',
    epilogue:
      'Dokázal jsi nemožné! Pod tvou vládou stojí všech 10 království, všechny pohraniční pevnosti, vesnice i každé vyčištěné doupě nestvůr od Podzemního království až po Nekropoli Přítmí. Tvůj název vstoupí do věčnosti jako nezapomenutelný Vládce Přítmí!',
    accentColor: '#fde047',
    tierRank: 4,
  },
};

export interface CampaignVictorySummary {
  ownedKingdoms: number;
  totalKingdoms: number;
  ownedTerritories: number;
  totalTerritories: number;
  evilKingdomsFallen: number;
  totalEvilKingdoms: number;
  goodKingdomsFallen: number;
  totalGoodKingdoms: number;
  monsterTerritoriesCleared: number;
  totalMonsterTerritories: number;
  unlockedIds: VictoryPathId[];
  progressList: {
    id: VictoryPathId;
    meta: VictoryPathMeta;
    unlocked: boolean;
    current: number;
    target: number;
    progressLabel: string;
  }[];
}

export function getCampaignVictoryStatus(player: PlayerState): CampaignVictorySummary {
  const pol = ensureWorldPolitics(player);
  const bts = getBorderTerritories(player);

  const evilIds = ALL_POLITY_IDS.filter((id) => POLITY_META[id].category === 'evil');
  const goodIds = ALL_POLITY_IDS.filter((id) => POLITY_META[id].category === 'good');

  const isKingdomDefeatedOrOwned = (id: KingdomRealmId): boolean =>
    isPlayerOwnedRealm(pol, id) ||
    Boolean(player.fallenRealms?.[id]) ||
    (pol.polities[id].garrison <= 0 && pol.polities[id].mainArmy <= 4 && pol.polities[id].cityIntegrityPct <= 25);

  const ownedKingdoms = ALL_POLITY_IDS.filter((id) => isPlayerOwnedRealm(pol, id)).length;
  const totalKingdoms = ALL_POLITY_IDS.length;
  const ownedTerritories = bts.filter((bt) => bt.ownerId === 'player_kingdom').length;
  const totalTerritories = bts.length;
  const evilKingdomsFallen = evilIds.filter((id) => isKingdomDefeatedOrOwned(id)).length;
  const goodKingdomsFallen = goodIds.filter((id) => isKingdomDefeatedOrOwned(id)).length;
  const monsterTerritories = bts.filter((bt) => Boolean(bt.monsterLairKind));
  const monsterTerritoriesCleared = monsterTerritories.filter((bt) => bt.ownerId === 'player_kingdom').length;
  const malakorDead = player.defeatedBosses.includes('boss_malakor');

  const unlocked = new Set<VictoryPathId>(player.unlockedVictoryIds ?? []);
  if (malakorDead) unlocked.add('malakor_slain');

  const progressList: CampaignVictorySummary['progressList'] = [
    {
      id: 'total_world_dominion',
      meta: VICTORY_PATH_DEFS.total_world_dominion,
      unlocked: unlocked.has('total_world_dominion'),
      current: ownedKingdoms + ownedTerritories,
      target: totalKingdoms + totalTerritories,
      progressLabel: `${ownedKingdoms}/${totalKingdoms} království · ${ownedTerritories}/${totalTerritories} území`,
    },
    {
      id: 'all_kingdoms_conquered',
      meta: VICTORY_PATH_DEFS.all_kingdoms_conquered,
      unlocked: unlocked.has('all_kingdoms_conquered'),
      current: ownedKingdoms,
      target: totalKingdoms,
      progressLabel: `${ownedKingdoms} / ${totalKingdoms} království dobyto`,
    },
    {
      id: 'triumph_of_light',
      meta: VICTORY_PATH_DEFS.triumph_of_light,
      unlocked: unlocked.has('triumph_of_light'),
      current: evilKingdomsFallen,
      target: evilIds.length,
      progressLabel: `${evilKingdomsFallen} / ${evilIds.length} zlých říší zničeno`,
    },
    {
      id: 'reign_of_darkness',
      meta: VICTORY_PATH_DEFS.reign_of_darkness,
      unlocked: unlocked.has('reign_of_darkness'),
      current: goodKingdomsFallen,
      target: goodIds.length,
      progressLabel: `${goodKingdomsFallen} / ${goodIds.length} dobrých říší padlo`,
    },
    {
      id: 'malakor_slain',
      meta: VICTORY_PATH_DEFS.malakor_slain,
      unlocked: unlocked.has('malakor_slain'),
      current: malakorDead ? 1 : 0,
      target: 1,
      progressLabel: malakorDead ? 'Pán zla Malakor poražen' : 'Porazit Malakora v Citadele',
    },
  ];

  return {
    ownedKingdoms,
    totalKingdoms,
    ownedTerritories,
    totalTerritories,
    evilKingdomsFallen,
    totalEvilKingdoms: evilIds.length,
    goodKingdomsFallen,
    totalGoodKingdoms: goodIds.length,
    monsterTerritoriesCleared,
    totalMonsterTerritories: monsterTerritories.length,
    unlockedIds: Array.from(unlocked),
    progressList,
  };
}

/** Checks all 5 victory paths and returns the highest newly-unlocked VictoryPathId (if any) to celebrate! */
export function checkAndUnlockCampaignVictories(
  player: PlayerState,
  clock: { day: number; timeText: string }
): VictoryPathId | null {
  if (!player.unlockedVictoryIds) player.unlockedVictoryIds = [];
  const status = getCampaignVictoryStatus(player);
  const newlyUnlocked: VictoryPathId[] = [];

  const maybeUnlock = (id: VictoryPathId, condition: boolean) => {
    if (condition && !player.unlockedVictoryIds!.includes(id)) {
      player.unlockedVictoryIds!.push(id);
      newlyUnlocked.push(id);
      const def = VICTORY_PATH_DEFS[id];
      recordPlayerChronicle(player, 'conquest', `VÍTĚZSTVÍ: ${def.title}`, def.epilogue, clock.day);
    }
  };

  maybeUnlock('malakor_slain', player.defeatedBosses.includes('boss_malakor'));
  maybeUnlock('triumph_of_light', status.evilKingdomsFallen >= status.totalEvilKingdoms);
  maybeUnlock('reign_of_darkness', status.goodKingdomsFallen >= status.totalGoodKingdoms);
  maybeUnlock('all_kingdoms_conquered', status.ownedKingdoms >= status.totalKingdoms);
  maybeUnlock(
    'total_world_dominion',
    status.ownedKingdoms >= status.totalKingdoms && status.ownedTerritories >= status.totalTerritories
  );

  if (newlyUnlocked.length === 0) return null;
  newlyUnlocked.sort((a, b) => VICTORY_PATH_DEFS[b].tierRank - VICTORY_PATH_DEFS[a].tierRank);
  const highest = newlyUnlocked[0];
  player.lastVictoryId = highest;
  return highest;
}

// ============================================================================
// LOGICAL AI KINGDOM ECONOMY, ALLIED RELIEF, HOLDING THREATS & PEACE OFFERS
// ============================================================================

export type PolityRecruitStatus =
  | 'recruiting'
  | 'at_cap'
  | 'no_gold'
  | 'starving'
  | 'barracks_destroyed'
  | 'power_vacuum'
  | 'player_owned';

export interface PolityEconomySnapshot {
  realmId: KingdomRealmId;
  baseTax: number;
  territoryIncome: number;
  tradePartnerCount: number;
  tradeBonus: number;
  tributePaid: number;
  grossIncome: number;
  curTroops: number;
  armyUpkeep: number;
  netIncome: number;
  foodDelta: number;
  unitCost: number;
  maxTroopCap: number;
  recruitStatus: PolityRecruitStatus;
  recruitStatusLabel: string;
  warExhaustionPct: number;
  population: number;
  maxPopulation: number;
  populationDelta: number;
}

/** Pure transparent snapshot of an AI kingdom's real treasury income, upkeep, food & recruitment logic. */
export function computePolityEconomySnapshot(
  player: PlayerState,
  pol: WorldPoliticsState,
  realmId: KingdomRealmId
): PolityEconomySnapshot {
  const pMeta = POLITY_META[realmId];
  const pRt = pol.polities[realmId];
  const pRuler = getPolityRulerStatus(player, realmId);
  const pInfra = getForeignRealmInfrastructureEffects(pol, realmId);
  const pOccupiedByPlayer = Boolean(pol.occupiedCities?.[realmId]) || pRt.conqueredBy === 'player_kingdom';

  const ownedTerritories = (pol.borderTerritories ?? []).filter((bt) => bt.ownerId === realmId);
  const borderGarrisonSum = ownedTerritories.reduce((sum, bt) => sum + bt.garrisonCount, 0);
  const curTroops = getTotalPolitySoldiers(pRt) + borderGarrisonSum;
  const rulerMult = pRuler.state === 'power_vacuum' ? 0.35 : pRuler.state === 'regent' ? 0.72 : 1.0;

  const popDef = BASE_KINGDOM_POPULATION[realmId];
  const population = Math.round(pRt.population ?? popDef.start);
  const maxPopulation = Math.round(pRt.maxPopulation ?? popDef.max);
  const popScale = Math.max(0.5, Math.min(1.5, population / Math.max(1000, popDef.start)));
  const isAtWarAny = ALL_POLITY_IDS.some((o) => o !== realmId && getDiplomaticTreaty(pol, realmId, o) === 'war') ||
    isAtWarWithPlayer(player, realmId);
  const populationDelta =
    pRt.foodSupply < 22
      ? -45
      : isAtWarAny
        ? -14
        : pRt.foodSupply >= 55 && pInfra.avgIntegrityPct >= 70
          ? 24
          : 6;

  const baseTax = Math.round(165 * popScale * rulerMult * pInfra.warehouseMult);
  const territoryIncome = ownedTerritories.reduce(
    (sum, bt) => sum + Math.round(bt.dailyTaxGold * 0.35 * (0.5 + bt.structureHpPct / 200)),
    0
  );

  // Count active Trade / Alliance partners (including Player Kingdom!)
  let tradePartnerCount = 0;
  const allActors: DiplomaticActorId[] = ['player_kingdom', ...ALL_POLITY_IDS];
  for (const other of allActors) {
    if (other === realmId) continue;
    const tr = getDiplomaticTreaty(pol, realmId, other);
    if (tr === 'trade' || tr === 'alliance') tradePartnerCount += 1;
  }
  const tradeBonus = Math.round((baseTax + territoryIncome) * Math.min(0.48, tradePartnerCount * 0.14));

  const rawGross = baseTax + territoryIncome + tradeBonus;
  const tributePaid =
    pRt.conqueredBy && pRt.conqueredBy !== 'player_kingdom' && pRt.conqueredBy !== realmId
      ? Math.round(rawGross * 0.6)
      : 0;
  const grossIncome = Math.max(0, rawGross - tributePaid);

  const armyUpkeep = Math.round(curTroops * (1.15 + pMeta.unitTier * 0.28));
  const netIncome = grossIncome - armyUpkeep;

  const foodDelta = Math.round(
    3 + ownedTerritories.length * 2.2 + (pInfra.warehouseMult >= 0.75 ? 2 : -3) - curTroops / 26
  );
  const unitCost = Math.round((95 + pMeta.unitTier * 35) * pInfra.weaponPriceMult);
  const maxTroopCap = Math.round((135 + pMeta.unitTier * 22) * pInfra.barracksMult * rulerMult * Math.min(1.2, 0.65 + popScale * 0.45));

  let recruitStatus: PolityRecruitStatus = 'recruiting';
  let recruitStatusLabel = `Verbuje (${unitCost} zl./voják)`;
  if (pOccupiedByPlayer) {
    recruitStatus = 'player_owned';
    recruitStatusLabel = 'Pod tvou správou';
  } else if (pRuler.state === 'power_vacuum') {
    recruitStatus = 'power_vacuum';
    recruitStatusLabel = 'Bezvládí (neverbují)';
  } else if (pInfra.barracksDestroyed) {
    recruitStatus = 'barracks_destroyed';
    recruitStatusLabel = 'Kasárna zničena (nelze verbovat!)';
  } else if (pRt.foodSupply < 22) {
    recruitStatus = 'starving';
    recruitStatusLabel = 'Hladomor (nedostatek jídla)';
  } else if (pRt.treasuryGold < unitCost) {
    recruitStatus = 'no_gold';
    recruitStatusLabel = `Nedostatek zlata (potřeba ${unitCost} zl.)`;
  } else if (getTotalPolitySoldiers(pRt) >= maxTroopCap) {
    recruitStatus = 'at_cap';
    recruitStatusLabel = 'Armáda na plném stavu';
  }

  return {
    realmId,
    baseTax,
    territoryIncome,
    tradePartnerCount,
    tradeBonus,
    tributePaid,
    grossIncome,
    curTroops,
    armyUpkeep,
    netIncome,
    foodDelta,
    unitCost,
    maxTroopCap,
    recruitStatus,
    recruitStatusLabel,
    warExhaustionPct: Math.round(pRt.warExhaustionPct ?? 0),
    population,
    maxPopulation,
    populationDelta,
  };
}

/** Formal Allies automatically dispatch a free relief squad when any player holding comes under attack! */
function dispatchAlliedDefenseAidIfAvailable(
  player: PlayerState,
  pol: WorldPoliticsState,
  target: {
    kind: 'own_kingdom' | 'border_territory' | 'occupied_city';
    territoryId?: string;
    realmId?: KingdomRealmId;
    tx: number;
    ty: number;
    label: string;
  },
  clock: { day: number; timeText: string },
  opts: {
    onImportantEvent?: (msg: string, tone: 'gold' | 'info' | 'danger' | 'quest') => void;
  }
): void {
  const playSec = player.playTimeSec ?? 0;
  const allies = ALL_POLITY_IDS.filter((id) => {
    const rt = pol.polities[id];
    if (isPlayerOwnedRealm(pol, id) || rt.conqueredBy) return false;
    if (getDiplomaticTreaty(pol, 'player_kingdom', id) !== 'alliance') return false;
    if (hasShortTermFactionAggro(player, id)) return false;
    return rt.mainArmy >= 26;
  });
  if (allies.length === 0) return;

  // Pick nearest formal ally
  allies.sort((a, b) => {
    const ma = POLITY_META[a];
    const mb = POLITY_META[b];
    return Math.hypot(ma.capitalTx - target.tx, ma.capitalTy - target.ty) -
      Math.hypot(mb.capitalTx - target.tx, mb.capitalTy - target.ty);
  });
  const allyId = allies[0];
  const allyMeta = POLITY_META[allyId];
  const allyRt = pol.polities[allyId];
  const reliefCount = Math.min(12, Math.max(6, Math.round(allyRt.mainArmy * 0.2)));
  allyRt.mainArmy = Math.max(12, allyRt.mainArmy - reliefCount);

  if (target.kind === 'own_kingdom' && pol.activePlayerSiege) {
    pol.activePlayerSiege.remainingDefenders += reliefCount;
  } else if (target.kind === 'border_territory' && target.territoryId) {
    const bt = (pol.borderTerritories ?? []).find((t) => t.id === target.territoryId);
    if (bt && bt.ownerId === 'player_kingdom') {
      bt.garrisonCount = Math.min(bt.maxGarrison + 6, bt.garrisonCount + reliefCount);
    }
  } else if (target.kind === 'occupied_city' && target.realmId) {
    const occ = pol.occupiedCities?.[target.realmId];
    if (occ) occ.garrisonAssigned += reliefCount;
  }

  pol.expeditions.push({
    id: `exp_ally_relief_${allyId}_${Date.now()}`,
    ownerId: allyId,
    targetRealmId: 'player_kingdom',
    goal: 'defend_player_kingdom',
    label: `Spojenecká pomoc (${allyMeta.shortName} → ${target.label})`,
    commanderName: allyMeta.commanderName,
    troops: reliefCount,
    initialTroops: reliefCount,
    unitTier: allyMeta.unitTier,
    fromTx: allyMeta.capitalTx,
    fromTy: allyMeta.capitalTy,
    toTx: target.tx,
    toTy: target.ty,
    currentTx: allyMeta.capitalTx,
    currentTy: allyMeta.capitalTy,
    progress: 0.2,
    status: 'marching',
    createdAtPlaySec: playSec,
  });

  pushWorldNews(
    pol,
    'diplomacy',
    `SPOJENECKÁ POMOC! ${allyMeta.shortName} posílá ${reliefCount} vojáků na obranu ${target.label}!`,
    `Tvůj spojenec ${allyMeta.name} okamžitě reagoval na útok a vyslal posily pod velením ${allyMeta.commanderName}.`,
    playSec,
    clock.day,
    clock.timeText,
    [allyId, 'player_kingdom']
  );
  opts.onImportantEvent?.(
    `SPOJENEC POMÁHÁ! ${allyMeta.shortName} vyslala +${reliefCount} vojáků na obranu ${target.label}!`,
    'gold'
  );
}

export interface PlayerHoldingThreat {
  id: string;
  kind: 'own_kingdom_siege' | 'own_kingdom_occupied' | 'border_territory' | 'occupied_city';
  title: string;
  detail: string;
  attackerId: KingdomRealmId;
  attackerTroops: number;
  defenderTroops: number;
  targetTx: number;
  targetTy: number;
  targetLabel: string;
  territoryId?: string;
  realmId?: KingdomRealmId;
  etaLabel: string;
  militiaCostGold: number;
}

/** Unified list of all active enemy sieges, occupations, village raids & city counter-sieges against the player. */
export function getActivePlayerHoldingThreats(
  player: PlayerState,
  ownPlotCoords: { tx: number; ty: number }
): PlayerHoldingThreat[] {
  const pol = ensureWorldPolitics(player);
  const threats: PlayerHoldingThreat[] = [];

  if (player.ownKingdom?.owned && player.ownKingdom.occupiedBy) {
    const occId = player.ownKingdom.occupiedBy;
    const occMeta = POLITY_META[occId];
    const troops = Math.max(1, player.ownKingdom.occupierTroops ?? 10);
    threats.push({
      id: `own_occ_${occId}`,
      kind: 'own_kingdom_occupied',
      title: `HRAD OBSADEN: ${player.ownKingdom.name}`,
      detail: `${occMeta.shortName} okupuje tvé království (${troops} vojáků). Daně jsou zastaveny!`,
      attackerId: occId,
      attackerTroops: troops,
      defenderTroops: 0,
      targetTx: ownPlotCoords.tx,
      targetTy: ownPlotCoords.ty,
      targetLabel: player.ownKingdom.name,
      etaLabel: 'OKUPACE',
      militiaCostGold: Math.max(450, troops * 65),
    });
  }

  if (pol.activePlayerSiege && player.ownKingdom?.owned) {
    const s = pol.activePlayerSiege;
    const attMeta = POLITY_META[s.attackerId];
    threats.push({
      id: s.id,
      kind: 'own_kingdom_siege',
      title: `OBLÉHÁNÍ: ${player.ownKingdom.name}`,
      detail: `${attMeta.shortName} (${s.remainingAttackers} útočníků vs ${s.remainingDefenders} obránců)`,
      attackerId: s.attackerId,
      attackerTroops: s.remainingAttackers,
      defenderTroops: s.remainingDefenders,
      targetTx: ownPlotCoords.tx,
      targetTy: ownPlotCoords.ty,
      targetLabel: player.ownKingdom.name,
      etaLabel: s.phase === 'approaching' ? `za ${Math.ceil(s.arrivalCountdownSec)}s` : 'BOJ PROBÍHÁ',
      militiaCostGold: 360,
    });
  }

  for (const exp of pol.expeditions) {
    if (exp.troops <= 0 || exp.status === 'returning') continue;
    const attMeta = POLITY_META[exp.ownerId];
    if (exp.goal === 'raid_player_territory' && exp.targetTerritoryId) {
      const bt = (pol.borderTerritories ?? []).find((t) => t.id === exp.targetTerritoryId);
      if (!bt || bt.ownerId !== 'player_kingdom') continue;
      threats.push({
        id: exp.id,
        kind: 'border_territory',
        title: `NÁJEZD NA OSADU: ${bt.name}`,
        detail: `${attMeta.shortName} (${exp.troops} útočníků vs ${bt.garrisonCount} stráží · stav ${bt.structureHpPct}%)`,
        attackerId: exp.ownerId,
        attackerTroops: exp.troops,
        defenderTroops: bt.garrisonCount,
        targetTx: bt.tx,
        targetTy: bt.ty,
        targetLabel: bt.name,
        territoryId: bt.id,
        etaLabel: exp.status === 'engaging' ? 'BOJ PROBÍHÁ' : `pochod ${Math.round(exp.progress * 100)}%`,
        militiaCostGold: 320,
      });
    } else if (exp.goal === 'retake_player_city' && exp.targetRealmId && exp.targetRealmId !== 'monsters' && exp.targetRealmId !== 'player_kingdom') {
      const targetId = exp.targetRealmId as KingdomRealmId;
      const tMeta = POLITY_META[targetId];
      const occ = pol.occupiedCities?.[targetId];
      const wallsLvl = occ?.cityBuildings?.walls ?? 0;
      threats.push({
        id: exp.id,
        kind: 'occupied_city',
        title: `PROTIÚTOK NA MĚSTO: ${tMeta.name}`,
        detail: `${attMeta.shortName} (${exp.troops} útočníků vs ${occ?.garrisonAssigned ?? 0} posádky${wallsLvl > 0 ? ` · Hradby Lv.${wallsLvl}` : ''})`,
        attackerId: exp.ownerId,
        attackerTroops: exp.troops,
        defenderTroops: occ?.garrisonAssigned ?? 0,
        targetTx: tMeta.capitalTx,
        targetTy: tMeta.capitalTy,
        targetLabel: tMeta.name,
        realmId: targetId,
        etaLabel: exp.status === 'engaging' ? 'BOJ PROBÍHÁ' : `pochod ${Math.round(exp.progress * 100)}%`,
        militiaCostGold: 480,
      });
    }
  }

  return threats;
}

/** Player can rally emergency local militia defenders to save a threatened castle, village, or conquered city! */
export function rallyEmergencyMilitia(
  player: PlayerState,
  target: {
    kind: 'own_kingdom_siege' | 'border_territory' | 'occupied_city';
    territoryId?: string;
    realmId?: KingdomRealmId;
  }
): { ok: boolean; message: string; tone: 'gold' | 'danger' | 'info' } {
  const pol = ensureWorldPolitics(player);
  if (target.kind === 'own_kingdom_siege') {
    if (!pol.activePlayerSiege) {
      return { ok: false, message: 'Království momentálně není obléháno.', tone: 'info' };
    }
    const cost = 360;
    if (player.gold < cost) {
      return { ok: false, message: `Povolání domobrany stojí ${cost} zl.`, tone: 'danger' };
    }
    player.gold -= cost;
    pol.activePlayerSiege.remainingDefenders += 10;
    return {
      ok: true,
      message: `Domobrana povolána! +10 obránců nastoupilo na hradby ${player.ownKingdom?.name ?? 'tvého království'} (-${cost} zl.).`,
      tone: 'gold',
    };
  }

  if (target.kind === 'border_territory' && target.territoryId) {
    const bt = (pol.borderTerritories ?? []).find((t) => t.id === target.territoryId);
    if (!bt || bt.ownerId !== 'player_kingdom') {
      return { ok: false, message: 'Tato osada již není pod tvou kontrolou.', tone: 'info' };
    }
    const cost = 320;
    if (player.gold < cost) {
      return { ok: false, message: `Povolání osadní domobrany stojí ${cost} zl.`, tone: 'danger' };
    }
    player.gold -= cost;
    bt.garrisonCount = Math.min(bt.maxGarrison + 6, bt.garrisonCount + 8);
    return {
      ok: true,
      message: `Místní domobrana ozbrojena! Osada ${bt.name} získala +8 obránců (-${cost} zl.).`,
      tone: 'gold',
    };
  }

  if (target.kind === 'occupied_city' && target.realmId) {
    const occ = pol.occupiedCities?.[target.realmId];
    if (!occ) {
      return { ok: false, message: 'Toto město již není pod tvou správou.', tone: 'info' };
    }
    const cost = 480;
    if (player.gold < cost) {
      return { ok: false, message: `Povolání městské milice stojí ${cost} zl.`, tone: 'danger' };
    }
    player.gold -= cost;
    occ.garrisonAssigned += 12;
    return {
      ok: true,
      message: `Městská milice nastoupila! ${occ.cityName} získalo +12 obránců (-${cost} zl.).`,
      tone: 'gold',
    };
  }

  return { ok: false, message: 'Neplatný cíl pro povolání domobrany.', tone: 'info' };
}

/** Pays ransom/bribe to expel enemy occupiers from the player's own kingdom (alternative to fighting them in person!). */
export function liberateOwnKingdomByRansom(
  player: PlayerState,
  clock: { day: number; timeText: string }
): { ok: boolean; message: string; tone: 'gold' | 'danger' | 'info' } {
  const k = player.ownKingdom;
  if (!k?.owned || !k.occupiedBy) {
    return { ok: false, message: 'Tvé království není okupováno.', tone: 'info' };
  }
  const pol = ensureWorldPolitics(player);
  const occId = k.occupiedBy;
  const occMeta = POLITY_META[occId];
  const troops = Math.max(1, k.occupierTroops ?? 10);
  const cost = Math.max(450, troops * 65);
  if (player.gold < cost) {
    return {
      ok: false,
      message: `Výkupné za stažení okupantů stojí ${cost} zl. (nebo můžeš přijet domů a pobít je osobně!).`,
      tone: 'danger',
    };
  }
  player.gold -= cost;
  pol.polities[occId].treasuryGold += cost;
  pol.polities[occId].mainArmy += troops;
  k.occupiedBy = null;
  k.occupierTroops = 0;
  pushWorldNews(
    pol,
    'diplomacy',
    `${k.name} vykoupeno z okupace (${occMeta.shortName})`,
    `Okupační posádka ${occMeta.shortName} se stáhla po vyplacení ${cost} zl. Královské daně jsou obnoveny.`,
    player.playTimeSec ?? 0,
    clock.day,
    clock.timeText,
    ['player_kingdom', occId]
  );
  recordPlayerChronicle(
    player,
    'kingdom',
    `Osvobozen hrad ${k.name} (výkupné ${cost} zl.)`,
    `Okupanti z ${occMeta.shortName} vyklidili tvé království.`,
    clock.day
  );
  return {
    ok: true,
    message: `Okupanti z ${occMeta.shortName} se stáhli (-${cost} zl.)! Království ${k.name} je opět svobodné.`,
    tone: 'gold',
  };
}

/** Accept or reject a pending AI Peace & Reparations Offer from an exhausted enemy kingdom. */
export function respondToPeaceOffer(
  player: PlayerState,
  realmId: KingdomRealmId,
  accept: boolean,
  clock: { day: number; timeText: string }
): { ok: boolean; message: string; tone: 'gold' | 'info' | 'danger' } {
  const pol = ensureWorldPolitics(player);
  const offers = pol.pendingPeaceOffers ?? [];
  const idx = offers.findIndex((o) => o.realmId === realmId);
  if (idx === -1) {
    return { ok: false, message: 'Tato mírová nabídka již není platná.', tone: 'info' };
  }
  const offer = offers[idx];
  pol.pendingPeaceOffers = offers.filter((o) => o.realmId !== realmId);
  const meta = POLITY_META[realmId];
  const rt = pol.polities[realmId];
  const playSec = player.playTimeSec ?? 0;

  if (!accept) {
    return {
      ok: true,
      message: `Odmítl jsi mírovou nabídku frakce ${meta.shortName}. Válka pokračuje!`,
      tone: 'info',
    };
  }

  const paid = Math.min(rt.treasuryGold, offer.offeredGold);
  rt.treasuryGold = Math.max(0, rt.treasuryGold - paid);
  const finalGold = Math.max(250, offer.offeredGold);
  player.gold += finalGold;
  rt.warExhaustionPct = 0;
  rt.neutralityViolatedByPlayer = false;
  setDiplomaticTreaty(pol, 'player_kingdom', realmId, 'peace');
  setDiplomaticRelation(pol, 'player_kingdom', realmId, Math.max(5, getDiplomaticRelation(pol, 'player_kingdom', realmId) + 50));
  if (player.kingdomReputations) {
    player.kingdomReputations[realmId] = Math.min(100, (player.kingdomReputations[realmId] ?? 0) + 25);
  }
  if (pol.shortTermAggroUntilSec) pol.shortTermAggroUntilSec[realmId] = 0;
  if (pol.activePlayerSiege?.attackerId === realmId) pol.activePlayerSiege = null;
  if (player.ownKingdom?.occupiedBy === realmId) {
    player.ownKingdom.occupiedBy = null;
    player.ownKingdom.occupierTroops = 0;
  }
  pol.expeditions = pol.expeditions.filter(
    (e) =>
      !(
        e.ownerId === realmId &&
        (e.goal === 'attack_player_kingdom' ||
          e.goal === 'raid_player_territory' ||
          e.goal === 'retake_player_city')
      )
  );

  pushWorldNews(
    pol,
    'diplomacy',
    `MÍR PODEPSÁN: ${meta.name} vyplatila reparace ${finalGold} zl.!`,
    `${meta.rulerName} složil zbraně a vyplatil tvé říši válečné odškodnění ${finalGold} zl. Všechny nájezdy byly zastaveny.`,
    playSec,
    clock.day,
    clock.timeText,
    ['player_kingdom', realmId]
  );
  recordPlayerChronicle(
    player,
    'diplomacy',
    `Vítězný mír s ${meta.shortName} (+${finalGold} zl.)`,
    `Vyčerpané království ${meta.name} podepsalo mír a vyplatilo válečné reparace.`,
    clock.day
  );

  return {
    ok: true,
    message: `Mír s ${meta.name} podepsán! Obdržel jsi +${finalGold} zl. válečných reparací a nepřítel stáhl svá vojska.`,
    tone: 'gold',
  };
}

// ============================================================================
// POPULATION, ALIGNMENT DIPLOMACY RIPPLE, SURRENDER & CONQUERED CITY GOVERNANCE
// ============================================================================

export const BASE_KINGDOM_POPULATION: Record<KingdomRealmId, { start: number; max: number }> = {
  lumeria: { start: 6800, max: 9600 },
  svetlohrad: { start: 8200, max: 11200 },
  vardonia: { start: 5400, max: 7800 },
  iron_clans: { start: 4100, max: 6000 },
  free_tribes: { start: 3200, max: 5000 },
  underdeep_realm: { start: 3600, max: 5500 },
  eldervar: { start: 5900, max: 8500 },
  demon_wolves: { start: 2900, max: 4500 },
  shadow_pact: { start: 4600, max: 6800 },
  bone_dominion: { start: 5100, max: 7400 },
};

/** Returns live civilian population of the player's own kingdom based on built cottages, farms, tavern, market & upgrades. */
export function getOwnKingdomPopulation(player: PlayerState): {
  current: number;
  max: number;
  population: number;
  maxPopulation: number;
} {
  const k = player.ownKingdom;
  if (!k?.owned) return { current: 0, max: 0, population: 0, maxPopulation: 0 };
  let pop = 140;
  let cap = 350;
  for (const bId of k.buildings ?? []) {
    const lvl = Math.max(1, Math.min(5, Math.round(k.buildingLevels?.[bId] ?? 1)));
    const hp = k.buildingHealth?.[bId] ?? 100;
    const eff = hp <= 0 ? 0.2 : 0.5 + hp / 200;
    if (bId === 'cottage') { pop += Math.round(240 * lvl * eff); cap += 320 * lvl; }
    else if (bId === 'farm') { pop += Math.round(130 * lvl * eff); cap += 180 * lvl; }
    else if (bId === 'market') { pop += Math.round(180 * lvl * eff); cap += 240 * lvl; }
    else if (bId === 'tavern') { pop += Math.round(110 * lvl * eff); cap += 150 * lvl; }
    else if (bId === 'town_hall') { pop += Math.round(160 * lvl * eff); cap += 260 * lvl; }
    else if (bId === 'keep') { pop += Math.round(120 * lvl * eff); cap += 220 * lvl; }
    else { pop += Math.round(45 * lvl * eff); cap += 70 * lvl; }
  }
  if (k.occupiedBy) pop = Math.round(pop * 0.65);
  const clamped = Math.min(cap, pop);
  return { current: clamped, max: cap, population: clamped, maxPopulation: cap };
}

/**
 * Ideological Diplomacy Ripple:
 * - Allying/trading with Evil angers Good kingdoms.
 * - Allying/trading with Good angers Evil kingdoms.
 * - Allying/trading with Neutral kingdoms causes ZERO penalty on either side!
 */
function applyAlignmentDiplomacyRipple(
  player: PlayerState,
  pol: WorldPoliticsState,
  targetId: KingdomRealmId,
  pactType: 'trade' | 'alliance'
): string {
  const cat = POLITY_META[targetId].category;
  if (cat === 'neutral') {
    return 'Neutrální pakt nemá žádný negativní dopad na ostatní říše.';
  }
  const opposingCat: FactionCategory = cat === 'good' ? 'evil' : 'good';
  const relDelta = pactType === 'alliance' ? -22 : -8;
  const repDelta = pactType === 'alliance' ? -18 : -6;
  const affectedNames: string[] = [];

  for (const otherId of ALL_POLITY_IDS) {
    if (otherId === targetId || isPlayerOwnedRealm(pol, otherId)) continue;
    const oMeta = POLITY_META[otherId];
    if (oMeta.category !== opposingCat) continue;
    adjustDiplomaticRelation(pol, 'player_kingdom', otherId, relDelta);
    if (player.kingdomReputations) {
      player.kingdomReputations[otherId] = Math.max(
        -100,
        (player.kingdomReputations[otherId] ?? DEFAULT_KINGDOM_REPUTATIONS[otherId]) + repDelta
      );
    }
    affectedNames.push(oMeta.shortName);
  }
  if (affectedNames.length === 0) return '';
  const sideLabel = opposingCat === 'good' ? 'dobrých království' : 'temných frakcí';
  return `Reakce ${sideLabel} (${affectedNames.slice(0, 3).join(', ')}): ${repDelta} reputace, ${relDelta} vztahy.`;
}

/** Returns who a polity is allied with, trading with, or at war with (including Player Kingdom!). */
export function getPolityDiplomaticNetwork(
  pol: WorldPoliticsState,
  realmId: KingdomRealmId
): {
  allies: DiplomaticActorId[];
  tradePartners: DiplomaticActorId[];
  enemies: DiplomaticActorId[];
} {
  const allies: DiplomaticActorId[] = [];
  const tradePartners: DiplomaticActorId[] = [];
  const enemies: DiplomaticActorId[] = [];
  const allActors: DiplomaticActorId[] = ['player_kingdom', ...ALL_POLITY_IDS];
  for (const other of allActors) {
    if (other === realmId) continue;
    const tr = getDiplomaticTreaty(pol, realmId, other);
    if (tr === 'alliance') allies.push(other);
    else if (tr === 'trade') tradePartners.push(other);
    else if (tr === 'war') enemies.push(other);
  }
  return { allies, tradePartners, enemies };
}

/** Fine-grained player control over garrison count inside a conquered city (never overwritten by auto-tick!). */
export function adjustOccupiedCityGarrison(
  player: PlayerState,
  realmId: KingdomRealmId,
  delta: number
): { ok: boolean; message: string; tone: 'gold' | 'info' | 'danger' } {
  const pol = ensureWorldPolitics(player);
  const occ = pol.occupiedCities?.[realmId];
  if (!occ) {
    return { ok: false, message: 'Toto město není pod tvou přímou správou.', tone: 'danger' };
  }
  const barracksLvl = occ.cityBuildings?.barracks ?? 0;
  const maxGar = 30 + barracksLvl * 8;
  const current = occ.customGarrison ?? occ.garrisonAssigned;

  if (delta > 0) {
    const actualAdd = Math.min(delta, maxGar - current);
    if (actualAdd <= 0) {
      return { ok: false, message: `Posádka města ${occ.cityName} je již na maximu (${maxGar} vojáků — vylepši Kasárna!).`, tone: 'info' };
    }
    const army = ensureSovereignArmy(player);
    // Pull free soldiers from village_guard pool first, then hire remaining at 40 gold/soldier
    const fromPool = Math.min(actualAdd, army.postAllocations.village_guard);
    const needHire = actualAdd - fromPool;
    const hireCost = needHire * 40;
    if (needHire > 0 && player.gold < hireCost) {
      return {
        ok: false,
        message: `Na naverbování ${needHire} vojáků pro posádku potřebuješ ${hireCost} zl. (nebo přiřaď vojáky do Stráže měst).`,
        tone: 'danger',
      };
    }
    if (fromPool > 0) {
      army.postAllocations.village_guard = Math.max(0, army.postAllocations.village_guard - fromPool);
    }
    if (needHire > 0) {
      player.gold -= hireCost;
    }
    const next = current + actualAdd;
    occ.customGarrison = next;
    occ.garrisonAssigned = next;
    occ.unrestPct = Math.max(0, occ.unrestPct - actualAdd * 2);
    pol.polities[realmId].garrison = Math.max(pol.polities[realmId].garrison, next);
    return {
      ok: true,
      message: `Posádka ${occ.cityName} zvýšena na ${next}/${maxGar} vojáků${hireCost > 0 ? ` (-${hireCost} zl.)` : ' (přesunuto z armády)'}.`,
      tone: 'gold',
    };
  } else if (delta < 0) {
    const removeAmt = Math.min(-delta, current);
    if (removeAmt <= 0) {
      return { ok: false, message: `V ${occ.cityName} již není žádná posádka k odvolání.`, tone: 'info' };
    }
    const next = current - removeAmt;
    occ.customGarrison = next;
    occ.garrisonAssigned = next;
    const army = ensureSovereignArmy(player);
    army.postAllocations.village_guard += removeAmt;
    return {
      ok: true,
      message: `Staženo ${removeAmt} vojáků z ${occ.cityName} (zbývá ${next}/${maxGar}, přesunuto do Stráže měst).`,
      tone: 'info',
    };
  }
  return { ok: false, message: 'Žádná změna.', tone: 'info' };
}

/** Sets Low / Normal / High tax policy on a conquered city (balancing gold vs unrest & population growth). */
export function setOccupiedCityTaxPolicy(
  player: PlayerState,
  realmId: KingdomRealmId,
  policy: 'low' | 'normal' | 'high'
): { ok: boolean; message: string; tone: 'gold' | 'info' | 'danger' } {
  const pol = ensureWorldPolitics(player);
  const occ = pol.occupiedCities?.[realmId];
  if (!occ) {
    return { ok: false, message: 'Toto město není pod tvou přímou správou.', tone: 'danger' };
  }
  occ.taxPolicy = policy;
  const label =
    policy === 'low'
      ? 'Nízké daně (rychlý růst obyvatel a klid)'
      : policy === 'high'
        ? 'Vysoké daně (+42 % zisk zlata, vyšší neklid)'
        : 'Normální daně (vyvážený růst a příjem)';
  return { ok: true, message: `${occ.cityName}: nastaveny ${label}.`, tone: 'gold' };
}

/** Player decision on a formal Kingdom Surrender / Capitulation Offer: Annex, Make Loyal Vassal Ally, or Reject! */
export function respondToSurrenderOffer(
  player: PlayerState,
  realmId: KingdomRealmId,
  decision: 'annex' | 'vassal_ally' | 'reject',
  clock: { day: number; timeText: string }
): { ok: boolean; message: string; tone: 'gold' | 'info' | 'danger' } {
  const pol = ensureWorldPolitics(player);
  const offers = pol.pendingSurrenderOffers ?? [];
  const offer = offers.find((o) => o.realmId === realmId);
  if (!offer) {
    return { ok: false, message: 'Tato nabídka kapitulace již není platná.', tone: 'info' };
  }
  pol.pendingSurrenderOffers = offers.filter((o) => o.realmId !== realmId);
  const meta = POLITY_META[realmId];
  const rt = pol.polities[realmId];
  const playSec = player.playTimeSec ?? 0;

  if (decision === 'reject') {
    return {
      ok: true,
      message: `Odmítl jsi kapitulaci ${meta.name}! Válka pokračuje do úplného zničení.`,
      tone: 'info',
    };
  }

  // Stop all hostilities from this kingdom
  if (pol.activePlayerSiege?.attackerId === realmId) pol.activePlayerSiege = null;
  if (player.ownKingdom?.occupiedBy === realmId) {
    player.ownKingdom.occupiedBy = null;
    player.ownKingdom.occupierTroops = 0;
  }
  pol.expeditions = pol.expeditions.filter(
    (e) =>
      !(
        e.ownerId === realmId &&
        (e.goal === 'attack_player_kingdom' ||
          e.goal === 'raid_player_territory' ||
          e.goal === 'retake_player_city')
      )
  );
  rt.warExhaustionPct = 0;

  if (decision === 'annex') {
    const seizedGold = Math.max(450, Number(offer.offeredGold) || 0);
    player.gold += seizedGold;
    rt.treasuryGold = Math.max(0, rt.treasuryGold - seizedGold);
    rt.conqueredBy = 'player_kingdom';
    if (!player.kingdomReputations) player.kingdomReputations = { ...DEFAULT_KINGDOM_REPUTATIONS };
    player.kingdomReputations[realmId] = 100;
    setDiplomaticTreaty(pol, 'player_kingdom', realmId, 'alliance');
    setDiplomaticRelation(pol, 'player_kingdom', realmId, 100);
    if (!pol.occupiedCities) pol.occupiedCities = {};
    pol.occupiedCities[realmId] = {
      realmId,
      cityName: meta.capitalName,
      mode: 'takeover_kingdom',
      garrisonAssigned: 15,
      customGarrison: 15,
      requiredGarrison: 14,
      unrestPct: 16,
      prosperityPct: 74,
      refugeesDisplaced: 0,
      dailyTaxYield: 680,
      occupiedAtDay: clock.day,
      taxPolicy: 'normal',
      population: rt.population ?? BASE_KINGDOM_POPULATION[realmId].start,
      cityBuildings: { walls: 1, market: 1 },
      governorId: 'direct_king',
      rebellionImmune: false,
    };
    // Claim their home border territories under player crown too
    for (const bt of pol.borderTerritories ?? []) {
      if (bt.ownerId === realmId) {
        bt.ownerId = 'player_kingdom';
        bt.garrisonCount = Math.max(4, bt.garrisonCount);
      }
    }
    sanitizeConqueredRealmTreaties(pol, player);
    checkWorldUnificationAndUnlockNextWorld(player, clock);
    pushWorldNews(
      pol,
      'siege',
      `BEZPODMÍNEČNÁ KAPITULACE: ${meta.name} se připojilo k tvé říši!`,
      `${meta.rulerName} složil korunu k tvým nohám (+${seizedGold} zl. z pokladnice, loajalita 100 %). Můžeš vládnout osobně nebo dosadit zástupce!`,
      playSec,
      clock.day,
      clock.timeText,
      ['player_kingdom', realmId]
    );
    recordPlayerChronicle(
      player,
      'conquest',
      `Kapitulace království ${meta.name}`,
      `${meta.name} se vzdalo bez dalšího krveprolití a přešlo pod tvou korunu (+${seizedGold} zl., loajalita 100 %).`,
      clock.day
    );
    return {
      ok: true,
      message: `${meta.name} kapitulovalo a stalo se tvým královstvím (loajalita 100 %, +${seizedGold} zl.)!`,
      tone: 'gold',
    };
  } else {
    // Vassal Ally: loyal ally paying gold tribute!
    const tributeGold = Math.max(350, Math.round((Number(offer.offeredGold) || 0) * 0.8));
    player.gold += tributeGold;
    rt.treasuryGold = Math.max(0, rt.treasuryGold - tributeGold);
    rt.conqueredBy = null;
    setDiplomaticTreaty(pol, 'player_kingdom', realmId, 'alliance');
    setDiplomaticRelation(pol, 'player_kingdom', realmId, 78);
    if (player.kingdomReputations) {
      player.kingdomReputations[realmId] = Math.max(55, (player.kingdomReputations[realmId] ?? 0) + 45);
    }
    pushWorldNews(
      pol,
      'diplomacy',
      `VAZALSKÁ PŘÍSAHA: ${meta.name} se stalo tvým spojencem (+${tributeGold} zl.)!`,
      `Místo zničení jsi přijal věrnost ${meta.name}. Nyní ti bude posílat vojenskou pomoc v bitvách i obchodní výnosy.`,
      playSec,
      clock.day,
      clock.timeText,
      ['player_kingdom', realmId]
    );
    recordPlayerChronicle(
      player,
      'diplomacy',
      `Vazalské spojenectví: ${meta.shortName}`,
      `Přijal jsi kapitulaci ${meta.name} výměnou za věrné spojenectví a tribut ${tributeGold} zl.`,
      clock.day
    );
    return {
      ok: true,
      message: `${meta.name} složilo vazalskou přísahu, vyplatilo +${tributeGold} zl. a stalo se tvým spojencem!`,
      tone: 'gold',
    };
  }
}

// ============================================================================
// PHASE 2: SEASONS, ESPIONAGE, ROYAL ULTIMATUMS, ALLY WAR-CALL & RULER EVENTS
// ============================================================================

export interface WorldSeasonMeta {
  id: WorldSeasonId;
  label: string;
  shortLabel: string;
  color: string;
  effectText: string;
  foodMult: number;
  popMult: number;
  marchSpeedMult: number;
  supplyDrainMult: number;
  tradeMult: number;
}

export function getWorldSeason(worldDay: number): WorldSeasonMeta {
  const idx = Math.floor((Math.max(1, worldDay) - 1) / 4) % 4;
  if (idx === 0) {
    return {
      id: 'spring',
      label: 'Jaro — Čas obnovy',
      shortLabel: 'Jaro',
      color: '#4ade80',
      effectText: '+25 % růst obyvatelstva, mírné zásobování armád',
      foodMult: 1.05,
      popMult: 1.25,
      marchSpeedMult: 1.0,
      supplyDrainMult: 0.9,
      tradeMult: 1.05,
    };
  }
  if (idx === 1) {
    return {
      id: 'summer',
      label: 'Léto — Čas tažení',
      shortLabel: 'Léto',
      color: '#fbbf24',
      effectText: '+14 % rychlost pochodů armád, +15 % obchodní zisky',
      foodMult: 1.0,
      popMult: 1.1,
      marchSpeedMult: 1.14,
      supplyDrainMult: 1.0,
      tradeMult: 1.15,
    };
  }
  if (idx === 2) {
    return {
      id: 'autumn',
      label: 'Podzim — Sklizeň',
      shortLabel: 'Podzim',
      color: '#fb923c',
      effectText: '+32 % produkce jídla a doplňování sýpek v říších',
      foodMult: 1.32,
      popMult: 1.0,
      marchSpeedMult: 0.98,
      supplyDrainMult: 0.85,
      tradeMult: 1.1,
    };
  }
  return {
    id: 'winter',
    label: 'Zima — Mráz a nedostatek',
    shortLabel: 'Zima',
    color: '#7dd3fc',
    effectText: 'Armády v poli rychle ztrácí zásoby a trpí ztrátami, -28 % sklizeň',
    foodMult: 0.72,
    popMult: 0.7,
    marchSpeedMult: 0.84,
    supplyDrainMult: 1.85,
    tradeMult: 0.88,
  };
}

/** Returns active combat damage bonus multiplier (e.g. 1.15) if player holds fresh spy intel on `realmId`. */
export function getActiveSpyDamageBonus(player: PlayerState, realmId?: KingdomRealmId): number {
  if (!realmId) return 1;
  const rep = player.worldPolitics?.spyReports?.[realmId];
  if (!rep) return 1;
  if ((player.playTimeSec ?? 0) > rep.expiresAtPlaySec) return 1;
  return 1 + (rep.bonusDmgPct ?? 15) / 100;
}

/** Espionage Network: send spies (180 zl., 90s cooldown) to reveal war plans, sabotage food & gain +15% dmg vs target! */
export function sendSpyMission(
  player: PlayerState,
  targetId: KingdomRealmId,
  clock: { day: number; timeText: string }
): { ok: boolean; message: string; tone: 'gold' | 'info' | 'danger'; report?: KingdomSpyReport } {
  const pol = ensureWorldPolitics(player);
  if (isPlayerOwnedRealm(pol, targetId)) {
    return { ok: false, message: 'Nemusíš špehovat vlastní provincii.', tone: 'info' };
  }
  const playSec = player.playTimeSec ?? 0;
  const lastSpy = pol.lastSpyActionPlaySec?.[targetId] ?? -999;
  if (playSec - lastSpy < 90) {
    const wait = Math.ceil(90 - (playSec - lastSpy));
    return { ok: false, message: `Špioni v ${POLITY_META[targetId].shortName} se ještě stahují (další mise za ${wait} s).`, tone: 'info' };
  }
  const cost = 180;
  if (player.gold < cost) {
    return { ok: false, message: `Na vyslání špionů potřebuješ ${cost} zlata.`, tone: 'danger' };
  }
  player.gold -= cost;
  if (!pol.lastSpyActionPlaySec) pol.lastSpyActionPlaySec = {};
  pol.lastSpyActionPlaySec[targetId] = playSec;

  const meta = POLITY_META[targetId];
  const rt = pol.polities[targetId];
  const econ = computePolityEconomySnapshot(player, pol, targetId);
  const marching = pol.expeditions.filter((e) => e.ownerId === targetId && e.status === 'marching');
  const targetingPlayer = marching.find(
    (e) =>
      e.goal === 'attack_player_kingdom' ||
      e.goal === 'raid_player_territory' ||
      e.goal === 'retake_player_city'
  );
  const activeWarPlan = targetingPlayer
    ? `POZOR: Tažení (${targetingPlayer.troops} vojáků) směřuje přímo na tvé území (${targetingPlayer.label})!`
    : marching.length > 0
      ? `Aktivních výprav v poli: ${marching.length} (cíl: ${marching[0].label}).`
      : rt.foodSupply < 35
        ? 'Říše trpí nedostatkem jídla a brzy bude vyčerpaná.'
        : rt.treasuryGold < 350
          ? 'Pokladna je téměř prázdná — nemohou verbovat nové posily.'
          : 'Armáda hlídá hlavní město a sbírá síly.';

  // Sabotage enemy food stocks slightly (-8%)
  const prevFood = Math.round(rt.foodSupply);
  rt.foodSupply = Math.max(8, rt.foodSupply - 8);
  const sabotageNote = `Špioni poškodili sýpky (${prevFood}% → ${Math.round(rt.foodSupply)}%) a zmapovali slabiny obrany (+15 % poškození proti ${meta.shortName} na 3 min).`;

  const report: KingdomSpyReport = {
    realmId: targetId,
    createdAtPlaySec: playSec,
    expiresAtPlaySec: playSec + 180,
    summary: `Pokladna: ${Math.round(rt.treasuryGold)} zl. · Armáda: ${econ.curTroops} vojáků · Vyčerpání: ${econ.warExhaustionPct}%`,
    activeWarPlan,
    bonusDmgPct: 15,
    sabotageNote,
  };
  if (!pol.spyReports) pol.spyReports = {};
  pol.spyReports[targetId] = report;

  // 22% chance spy ring is spotted (relation drop + world news)
  const detected = Math.random() < 0.22;
  if (detected) {
    adjustDiplomaticRelation(pol, 'player_kingdom', targetId, -12);
    pushWorldNews(
      pol,
      'diplomacy',
      `ODHALENÍ ŠPIONŮ: ${meta.shortName} chytilo zvědy z tvé říše!`,
      `I přes odhalení (-12 vztahy) stihli zvědové předat taktické hlášení a narušit zásoby.`,
      playSec,
      clock.day,
      clock.timeText,
      ['player_kingdom', targetId]
    );
  }

  return {
    ok: true,
    message: `Špionáž v ${meta.shortName} úspěšná! ${sabotageNote}${detected ? ' (Zvědové byli zahlédnuti: -12 vztahy!)' : ''}`,
    tone: detected ? 'info' : 'gold',
    report,
  };
}

/** Royal Ultimatum: intimidate weaker kingdoms into paying gold tribute OR peacefully submitting as vassal/annexed realm! */
export function sendRoyalUltimatum(
  player: PlayerState,
  targetId: KingdomRealmId,
  demand: 'tribute' | 'subjugate',
  clock: { day: number; timeText: string }
): { ok: boolean; accepted: boolean; message: string; tone: 'gold' | 'info' | 'danger' } {
  const pol = ensureWorldPolitics(player);
  if (player.level < 40 || !player.ownKingdom?.owned) {
    return { ok: false, accepted: false, message: 'Ultimáta může posílat pouze vládce vlastního království (Úr. 40+).', tone: 'danger' };
  }
  if (isPlayerOwnedRealm(pol, targetId)) {
    return { ok: false, accepted: false, message: 'Toto území již patří pod tvou korunu.', tone: 'info' };
  }
  const treaty = getDiplomaticTreaty(pol, 'player_kingdom', targetId);
  if (treaty === 'alliance') {
    return { ok: false, accepted: false, message: 'Nemůžeš poslat nepřátelské ultimátum vlastnímu spojenci!', tone: 'danger' };
  }

  const playSec = player.playTimeSec ?? 0;
  const lastUlt = pol.lastUltimatumPlaySec?.[targetId] ?? -999;
  if (playSec - lastUlt < 120) {
    const wait = Math.ceil(120 - (playSec - lastUlt));
    return { ok: false, accepted: false, message: `Další ultimátum pro ${POLITY_META[targetId].shortName} lze poslat za ${wait} s.`, tone: 'info' };
  }
  if (!pol.lastUltimatumPlaySec) pol.lastUltimatumPlaySec = {};
  pol.lastUltimatumPlaySec[targetId] = playSec;

  const meta = POLITY_META[targetId];
  const rt = pol.polities[targetId];
  const playerPower = getPlayerMilitaryPower(player).militaryScore;
  const targetPower = Math.max(10, getPolityMilitaryPower(pol, targetId));
  const ratio = playerPower / targetPower;
  const exhaustion = rt.warExhaustionPct ?? 0;

  if (demand === 'tribute') {
    const willing = ratio >= 1.3 || exhaustion >= 45 || rt.foodSupply < 30;
    if (willing) {
      const tribute = Math.min(1400, Math.max(320, Math.round(rt.treasuryGold * 0.35)));
      player.gold += tribute;
      rt.treasuryGold = Math.max(0, rt.treasuryGold - tribute);
      adjustDiplomaticRelation(pol, 'player_kingdom', targetId, -14);
      pushWorldNews(
        pol,
        'diplomacy',
        `ULTIMÁTUM SPLNĚNO: ${meta.shortName} vyplatilo tribut +${tribute} zl.!`,
        `${meta.rulerName} se zalekl síly tvé armády a raději zaplatil výkupné ${tribute} zl.`,
        playSec,
        clock.day,
        clock.timeText,
        ['player_kingdom', targetId]
      );
      recordPlayerChronicle(
        player,
        'diplomacy',
        `Vynucený tribut: ${meta.shortName}`,
        `Království ${meta.name} se podvolilo tvému ultimátu a zaplatilo +${tribute} zl.`,
        clock.day
      );
      return {
        ok: true,
        accepted: true,
        message: `${meta.name} se zalekl tvé síly a vyplatil tribut +${tribute} zl.!`,
        tone: 'gold',
      };
    } else {
      adjustDiplomaticRelation(pol, 'player_kingdom', targetId, -26);
      if (ratio < 0.9 && !meta.safeNeutralZone) {
        setDiplomaticTreaty(pol, 'player_kingdom', targetId, 'war');
      }
      return {
        ok: true,
        accepted: false,
        message: `${meta.rulerName} hrdě odmítl tvé ultimátum (-26 vztahy)! Tvá armáda musí být výrazně silnější (poměr nyní ${ratio.toFixed(2)}×, potřeba ≥ 1.3×).`,
        tone: 'danger',
      };
    }
  } else {
    // Subjugate / Vassalization ultimatum
    const willing = (ratio >= 1.95 || exhaustion >= 70 || getTotalPolitySoldiers(rt) <= 30) && !meta.safeNeutralZone;
    if (willing) {
      const tribute = Math.min(1800, Math.max(400, Math.round(rt.treasuryGold * 0.45)));
      player.gold += tribute;
      rt.treasuryGold = Math.max(0, rt.treasuryGold - tribute);
      setDiplomaticTreaty(pol, 'player_kingdom', targetId, 'alliance');
      setDiplomaticRelation(pol, 'player_kingdom', targetId, 74);
      if (player.kingdomReputations) {
        player.kingdomReputations[targetId] = Math.max(50, (player.kingdomReputations[targetId] ?? 0) + 40);
      }
      rt.warExhaustionPct = 0;
      pushWorldNews(
        pol,
        'diplomacy',
        `PODROBENÍ BEZ BOJE: ${meta.name} se podvolilo tvé nadvládě!`,
        `Tvá drtivá převaha přiměla ${meta.rulerName} složit vazalskou přísahu, vyplatit +${tribute} zl. a přidat se jako spojenec.`,
        playSec,
        clock.day,
        clock.timeText,
        ['player_kingdom', targetId]
      );
      recordPlayerChronicle(
        player,
        'conquest',
        `Diplomatické podrobení: ${meta.shortName}`,
        `${meta.name} přijalo tvé ultimátum bez boje a stalo se vazalským spojencem (+${tribute} zl.).`,
        clock.day
      );
      return {
        ok: true,
        accepted: true,
        message: `${meta.name} přijalo tvé ultimátum bez krveprolití — složilo vazalskou přísahu a vyplatilo +${tribute} zl.!`,
        tone: 'gold',
      };
    } else {
      adjustDiplomaticRelation(pol, 'player_kingdom', targetId, -38);
      if (!meta.safeNeutralZone) {
        setDiplomaticTreaty(pol, 'player_kingdom', targetId, 'war');
      }
      return {
        ok: true,
        accepted: false,
        message: `${meta.rulerName} odmítl podrobení a vyhlásil ti VÁLKU! (Vyžaduje drtivou převahu ≥ 1.95× nebo válečné vyčerpání ≥ 70 %.)`,
        tone: 'danger',
      };
    }
  }
}

/** Call a specific allied kingdom directly into your active war against a specific enemy kingdom! */
export function requestAllyJoinWar(
  player: PlayerState,
  allyId: KingdomRealmId,
  enemyId: KingdomRealmId,
  clock: { day: number; timeText: string }
): { ok: boolean; message: string; tone: 'gold' | 'info' | 'danger' } {
  const pol = ensureWorldPolitics(player);
  if (getDiplomaticTreaty(pol, 'player_kingdom', allyId) !== 'alliance') {
    return { ok: false, message: `${POLITY_META[allyId].shortName} není tvým spojencem.`, tone: 'danger' };
  }
  if (!isAtWarWithPlayer(player, enemyId)) {
    return { ok: false, message: `S královstvím ${POLITY_META[enemyId].shortName} momentálně nejsi ve válce.`, tone: 'info' };
  }
  if (allyId === enemyId) {
    return { ok: false, message: 'Spojenec nemůže válčit sám se sebou.', tone: 'info' };
  }
  if (getDiplomaticTreaty(pol, allyId, enemyId) === 'war') {
    return { ok: false, message: `${POLITY_META[allyId].shortName} už s ${POLITY_META[enemyId].shortName} válčí!`, tone: 'info' };
  }
  if (getDiplomaticTreaty(pol, allyId, enemyId) === 'alliance') {
    return { ok: false, message: `${POLITY_META[allyId].shortName} je spojencem ${POLITY_META[enemyId].shortName} a odmítá zradit svůj pakt!`, tone: 'danger' };
  }
  if (POLITY_META[allyId].pactOfTheDeep && POLITY_META[enemyId].pactOfTheDeep) {
    return { ok: false, message: 'Temné říše Paktu Hlubiny nepozvednou zbraň proti sobě!', tone: 'danger' };
  }

  const allyMeta = POLITY_META[allyId];
  const enemyMeta = POLITY_META[enemyId];
  const allyRt = pol.polities[allyId];
  setDiplomaticTreaty(pol, allyId, enemyId, 'war');
  setDiplomaticRelation(pol, allyId, enemyId, -72);

  // Dispatch a real allied war expedition toward the enemy capital!
  const troops = Math.min(28, Math.max(10, Math.floor(allyRt.mainArmy * 0.45)));
  if (allyRt.mainArmy >= troops) {
    allyRt.mainArmy = Math.max(6, allyRt.mainArmy - troops);
    const playSec = player.playTimeSec ?? 0;
    pol.expeditions.push({
      id: `exp_allywar_${allyId}_${enemyId}_${Math.floor(playSec)}`,
      ownerId: allyId,
      targetRealmId: enemyId,
      goal: 'raid_kingdom',
      label: `Spojenecké tažení ${allyMeta.shortName} proti ${enemyMeta.shortName}`,
      commanderName: allyMeta.commanderName,
      troops,
      initialTroops: troops,
      unitTier: allyMeta.unitTier,
      fromTx: allyMeta.capitalTx,
      fromTy: allyMeta.capitalTy,
      toTx: enemyMeta.capitalTx,
      toTy: enemyMeta.capitalTy,
      currentTx: allyMeta.capitalTx,
      currentTy: allyMeta.capitalTy,
      progress: 0,
      status: 'marching',
      createdAtPlaySec: playSec,
      supplyPct: 100,
    });
  }

  pushWorldNews(
    pol,
    'battle',
    `SPOJENEC VSTUPUJE DO VÁLKY: ${allyMeta.shortName} útočí na ${enemyMeta.shortName}!`,
    `Na tvou žádost vytáhlo ${allyMeta.name} (${troops} bojovníků) do otevřené války proti ${enemyMeta.name}.`,
    player.playTimeSec ?? 0,
    clock.day,
    clock.timeText,
    ['player_kingdom', allyId, enemyId]
  );

  return {
    ok: true,
    message: `${allyMeta.name} vstoupilo po tvém boku do války proti ${enemyMeta.name} a vyslalo vojsko (${troops} vojáků)!`,
    tone: 'gold',
  };
}

/** Spawns a periodic ruler dilemma event (~every 180s) for sovereign players (Lv. 40+ with own kingdom). */
function maybeSpawnKingdomEvent(
  player: PlayerState,
  pol: WorldPoliticsState,
  clock: { day: number; timeText: string },
  opts: { onImportantEvent?: (msg: string, tone: 'gold' | 'info' | 'danger' | 'quest') => void }
): void {
  if (player.level < 40 || !player.ownKingdom?.owned || player.ownKingdom.occupiedBy) return;
  if (pol.pendingKingdomEvent) return;
  const playSec = player.playTimeSec ?? 0;
  const lastEv = pol.lastKingdomEventPlaySec ?? 0;
  if (playSec < 90 || playSec - lastEv < 175) return;

  pol.lastKingdomEventPlaySec = playSec;
  const warringEnemy = ALL_POLITY_IDS.find((id) => isAtWarWithPlayer(player, id));
  const peacefulRealm = ALL_POLITY_IDS.find(
    (id) => !isPlayerOwnedRealm(pol, id) && getDiplomaticTreaty(pol, 'player_kingdom', id) !== 'war'
  );

  const pool: PendingKingdomEvent[] = [
    {
      id: `kev_caravan_${Math.floor(playSec)}`,
      kind: 'trade_caravan',
      title: 'Velká kupecká karavana u bran království',
      description: `Bohatá karavana projíždí kolem ${player.ownKingdom.name} s nákladem kamene, železa a vzácného koření. Jak naložíš s jejich průchodem?`,
      createdAtPlaySec: playSec,
      choices: [
        { id: 'buy_goods', label: 'Koupit zásoby (350 zl.)', preview: '+18 kamene, +18 dřeva, +12 železa', tone: 'sky' },
        { id: 'tax_caravan', label: 'Vybrat mýtné', preview: '+520 zlata do pokladny', tone: 'gold' },
        { id: 'escort_free', label: 'Volný průchod a ochrana', preview: '+8 karma, +20 vztahy s dobrými říšemi', tone: 'emerald' },
      ],
    },
    {
      id: `kev_famine_${Math.floor(playSec)}`,
      kind: 'border_famine',
      title: 'Neúroda v pohraničních vesnicích',
      description: `Sedláci z okolí ${player.ownKingdom.name} prosí o pomoc po chladné noci, která poškodila úrodu.`,
      createdAtPlaySec: playSec,
      choices: [
        { id: 'open_granaries', label: 'Otevřít sýpky (300 zl.)', preview: '+10 karma, +12 % prosperita provincií', tone: 'emerald' },
        { id: 'demand_taxes', label: 'Vymáhat plné daně', preview: '+480 zlata, -10 karma', tone: 'rose' },
      ],
    },
    {
      id: `kev_mercs_${Math.floor(playSec)}`,
      kind: 'mercenary_veterans',
      title: 'Oddíl žoldnéřských veteránů hledá pána',
      description: 'Zkušení těžkooděnci z dalekých bojišť nabízejí své meče do tvé osobní armády za jednorázový žold.',
      createdAtPlaySec: playSec,
      choices: [
        { id: 'hire_mercs', label: 'Najmout oddíl (650 zl.)', preview: '+6 pěšáků a +3 těžkooděnci do tvé armády', tone: 'gold' },
        { id: 'decline_mercs', label: 'Odmítnout', preview: 'Ušetříš zlato', tone: 'sky' },
      ],
    },
    {
      id: `kev_vein_${Math.floor(playSec)}`,
      kind: 'gold_vein',
      title: 'Nalezena bohatá zlatá žíla',
      description: 'Horníci v nedalekém lomu narazili na silnou žílu zlata a železné rudy.',
      createdAtPlaySec: playSec,
      choices: [
        { id: 'mine_ore', label: 'Vytěžit suroviny pro řemeslo', preview: '+14 zlaté rudy, +16 železa, +250 zl.', tone: 'sky' },
        { id: 'mint_coins', label: 'Okamžitě razit zlaté mince', preview: '+850 zlata do královské pokladny', tone: 'gold' },
      ],
    },
  ];

  if (warringEnemy) {
    const eMeta = POLITY_META[warringEnemy];
    pool.push({
      id: `kev_deserters_${Math.floor(playSec)}`,
      kind: 'enemy_deserters',
      title: `Zběhové z armády ${eMeta.shortName}`,
      description: `Skupina vyčerpaných vojáků zběhla z nepřátelského tábora ${eMeta.name} a prosí o azyl výměnou za vojenskou službu a informace.`,
      relatedRealmId: warringEnemy,
      createdAtPlaySec: playSec,
      choices: [
        { id: 'recruit_deserters', label: 'Přijmout je do své armády (200 zl.)', preview: `+5 pěšáků + +15 % poškození proti ${eMeta.shortName}`, tone: 'emerald' },
        { id: 'ransom_back', label: 'Vydat je zpět za výkupné', preview: '+550 zlata, -6 karma', tone: 'gold' },
      ],
    });
  } else if (peacefulRealm) {
    const pMeta = POLITY_META[peacefulRealm];
    pool.push({
      id: `kev_envoy_${Math.floor(playSec)}`,
      kind: 'foreign_envoy',
      title: `Vyslanec z ${pMeta.shortName} přináší dary`,
      description: `Posel od vládce ${pMeta.rulerName} navštívil tvůj dvůr s nabídkou přátelství a dary.`,
      relatedRealmId: peacefulRealm,
      createdAtPlaySec: playSec,
      choices: [
        { id: 'welcome_envoy', label: 'Přijmout se všemi poctami', preview: `+15 vztahy a +12 reputace s ${pMeta.shortName}, +260 zl.`, tone: 'emerald' },
        { id: 'demand_more', label: 'Požadovat vyšší dar', preview: '+520 zlata, -10 vztahy', tone: 'rose' },
      ],
    });
  }

  const chosen = pool[Math.floor(Math.random() * pool.length)];
  pol.pendingKingdomEvent = chosen;
  opts.onImportantEvent?.(`KRÁLOVSKÁ UDÁLOST: ${chosen.title} — rozhodni v Politice (K)!`, 'quest');
  pushWorldNews(
    pol,
    'economy',
    `Událost v ${player.ownKingdom.name}: ${chosen.title}`,
    chosen.description,
    playSec,
    clock.day,
    clock.timeText,
    ['player_kingdom']
  );
}

/** Resolves the active dynamic kingdom event choice and applies real gameplay consequences. */
export function resolveKingdomEvent(
  player: PlayerState,
  choiceId: string,
  clock: { day: number; timeText: string }
): { ok: boolean; message: string; tone: 'gold' | 'info' | 'danger' } {
  const pol = ensureWorldPolitics(player);
  const ev = pol.pendingKingdomEvent;
  if (!ev) {
    return { ok: false, message: 'Momentálně nečeká žádná královská událost.', tone: 'info' };
  }

  const addMat = (defId: string, qty: number) => {
    const existing = player.inventory.find((it) => it.defId === defId);
    if (existing) existing.quantity += qty;
    else {
      player.inventory.push({
        uid: `kev_mat_${defId}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        defId,
        quantity: qty,
      });
    }
  };

  let msg = '';
  let tone: 'gold' | 'info' | 'danger' = 'gold';

  if (ev.kind === 'trade_caravan') {
    if (choiceId === 'buy_goods') {
      if (player.gold < 350) return { ok: false, message: 'Na nákup zásob potřebuješ 350 zlata.', tone: 'danger' };
      player.gold -= 350;
      addMat('mat_stone', 18);
      addMat('mat_wood', 18);
      addMat('mat_iron', 12);
      msg = 'Nakoupil jsi od karavany +18 kamene, +18 dřeva a +12 železa (-350 zl.)!';
    } else if (choiceId === 'tax_caravan') {
      player.gold += 520;
      msg = 'Vybral jsi královské mýtné +520 zlata do pokladny!';
    } else {
      player.karma = Math.min(100, (player.karma ?? 0) + 8);
      for (const rId of ALL_POLITY_IDS) {
        if (POLITY_META[rId].category === 'good') adjustDiplomaticRelation(pol, 'player_kingdom', rId, 10);
      }
      msg = 'Ochránil jsi kupce — získal jsi +8 karmy a +10 vztahy s dobrými královstvími!';
    }
  } else if (ev.kind === 'border_famine') {
    if (choiceId === 'open_granaries') {
      if (player.gold < 300) return { ok: false, message: 'Na otevření sýpek a dovoz obilí potřebuješ 300 zlata.', tone: 'danger' };
      player.gold -= 300;
      player.karma = Math.min(100, (player.karma ?? 0) + 10);
      for (const occ of Object.values(pol.occupiedCities ?? {})) {
        if (occ) {
          occ.prosperityPct = Math.min(100, occ.prosperityPct + 12);
          occ.unrestPct = Math.max(0, occ.unrestPct - 10);
        }
      }
      msg = 'Otevřel jsi sýpky pro lid (-300 zl.): +10 karma a vyšší prosperita i klid v provinciích!';
    } else {
      player.gold += 480;
      player.karma = Math.max(-100, (player.karma ?? 0) - 10);
      msg = 'Vymohl jsi plné daně (+480 zl., -10 karma).';
      tone = 'info';
    }
  } else if (ev.kind === 'mercenary_veterans') {
    if (choiceId === 'hire_mercs') {
      if (player.gold < 650) return { ok: false, message: 'Na najmutí žoldnéřů potřebuješ 650 zlata.', tone: 'danger' };
      player.gold -= 650;
      const army = ensureSovereignArmy(player);
      army.countsByUnit.seasoned_warrior = (army.countsByUnit.seasoned_warrior ?? 0) + 6;
      army.countsByUnit.veteran = (army.countsByUnit.veteran ?? 0) + 3;
      syncArmyPostTotals(army);
      msg = 'Najal jsi žoldnéřské veterány: +6 zkušených bojovníků a +3 veterány do tvé osobní armády!';
    } else {
      msg = 'Odmítl jsi nabídku žoldnéřů a ušetřil pokladnu.';
      tone = 'info';
    }
  } else if (ev.kind === 'gold_vein') {
    if (choiceId === 'mine_ore') {
      addMat('mat_gold_ore', 14);
      addMat('mat_iron', 16);
      player.gold += 250;
      msg = 'Horníci vytěžili +14 zlaté rudy, +16 železa a +250 zlata!';
    } else {
      player.gold += 850;
      msg = 'Mincovna vyrazila +850 zlata přímo do královské pokladny!';
    }
  } else if (ev.kind === 'enemy_deserters' && ev.relatedRealmId) {
    const rId = ev.relatedRealmId;
    if (choiceId === 'recruit_deserters') {
      if (player.gold < 200) return { ok: false, message: 'Potřebuješ 200 zlata na přezbrojení zběhů.', tone: 'danger' };
      player.gold -= 200;
      const army = ensureSovereignArmy(player);
      army.countsByUnit.seasoned_warrior = (army.countsByUnit.seasoned_warrior ?? 0) + 5;
      syncArmyPostTotals(army);
      if (!pol.spyReports) pol.spyReports = {};
      const playSec = player.playTimeSec ?? 0;
      pol.spyReports[rId] = {
        realmId: rId,
        createdAtPlaySec: playSec,
        expiresAtPlaySec: playSec + 180,
        summary: 'Informace od nepřátelských zběhů',
        activeWarPlan: `Zběhové prozradili rozestavení jednotek ${POLITY_META[rId].shortName}.`,
        bonusDmgPct: 15,
      };
      msg = `Přijal jsi zběhy (+5 zkušených bojovníků) a získal +15 % poškození proti ${POLITY_META[rId].shortName}!`;
    } else {
      player.gold += 550;
      player.karma = Math.max(-100, (player.karma ?? 0) - 6);
      msg = 'Vydal jsi zběhy za výkupné (+550 zl., -6 karma).';
      tone = 'info';
    }
  } else if (ev.kind === 'foreign_envoy' && ev.relatedRealmId) {
    const rId = ev.relatedRealmId;
    if (choiceId === 'welcome_envoy') {
      player.gold += 260;
      adjustDiplomaticRelation(pol, 'player_kingdom', rId, 15);
      if (player.kingdomReputations) {
        player.kingdomReputations[rId] = Math.min(100, (player.kingdomReputations[rId] ?? 0) + 12);
      }
      msg = `Vyslanec z ${POLITY_META[rId].shortName} odjel nadšený (+15 vztahy, +12 reputace, +260 zl.)!`;
    } else {
      player.gold += 520;
      adjustDiplomaticRelation(pol, 'player_kingdom', rId, -10);
      msg = `Vynutil jsi vyšší dary (+520 zl., -10 vztahy s ${POLITY_META[rId].shortName}).`;
      tone = 'info';
    }
  }

  pol.pendingKingdomEvent = null;
  recordPlayerChronicle(player, 'kingdom', ev.title, msg, clock.day);
  return { ok: true, message: msg, tone };
}





