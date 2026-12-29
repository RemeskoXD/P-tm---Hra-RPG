import {
  ArmyPostAssignment,
  ArmySquadCommand,
  ArmySquadId,
  EnemyKind,
  KingdomRealmId,
  OwnKingdomBuildingId,
  PlayerArmyUnitId,
  PlayerSovereignArmyState,
  PlayerState,
} from './types';

export interface SovereignArmyCapacityTier {
  tier: number; // 1..10
  name: string;
  maxSoldiers: number;
  minDevelopmentScore: number;
  requirementHint: string;
}

/**
 * Chapter 44: Exact 10-stage Military Capacity Ladder (10 up to 200 soldiers).
 * Depends not only on plot ownership, but also population (cottages), barracks,
 * economy/infrastructure, and realm size (annexed/occupied cities for top tiers).
 */
export const SOVEREIGN_ARMY_CAPACITY_TIERS: SovereignArmyCapacityTier[] = [
  {
    tier: 1,
    name: 'Tábor',
    maxSoldiers: 10,
    minDevelopmentScore: 0,
    requirementHint: 'Základní družina dobrodruha či polní tábor',
  },
  {
    tier: 2,
    name: 'Základna',
    maxSoldiers: 20,
    minDevelopmentScore: 15,
    requirementHint: 'Vlastní pozemek nebo 2 stavby v osadě',
  },
  {
    tier: 3,
    name: 'Osada',
    maxSoldiers: 35,
    minDevelopmentScore: 32,
    requirementHint: 'Obytné domy, sýpka a základní zázemí (4+ stavby)',
  },
  {
    tier: 4,
    name: 'Vesnice',
    maxSoldiers: 50,
    minDevelopmentScore: 52,
    requirementHint: 'Kasárna nebo strážní věž a stabilní populace (6+ staveb)',
  },
  {
    tier: 5,
    name: 'Rozvinutá vesnice',
    maxSoldiers: 70,
    minDevelopmentScore: 74,
    requirementHint: 'Kasárna, kovárna, obživa a 8+ fungujících budov',
  },
  {
    tier: 6,
    name: 'Město',
    maxSoldiers: 100,
    minDevelopmentScore: 98,
    requirementHint: 'Hradby, tržiště, kasárna a 10+ nepoškozených budov',
  },
  {
    tier: 7,
    name: 'Velké město',
    maxSoldiers: 130,
    minDevelopmentScore: 138,
    requirementHint: 'Královská tvrz, silná ekonomika a 13+ budov',
  },
  {
    tier: 8,
    name: 'Království',
    maxSoldiers: 160,
    minDevelopmentScore: 185,
    requirementHint: 'Plně vybudované sídlo (16+ budov vč. tvrze, kasáren a hradeb)',
  },
  {
    tier: 9,
    name: 'Velké království',
    maxSoldiers: 180,
    minDevelopmentScore: 236,
    requirementHint: 'Plné království + 1 připojené či okupované město',
  },
  {
    tier: 10,
    name: 'Největší království světa',
    maxSoldiers: 200,
    minDevelopmentScore: 264,
    requirementHint: 'Dominantní říše s plnou infrastrukturou a rozšířeným územím (2+ připojená města)',
  },
];

export interface PlayerArmyUnitDef {
  id: PlayerArmyUnitId;
  name: string;
  category: 'core' | 'special' | 'dark';
  squad: ArmySquadId;
  goldCost: number;
  crystalCost?: number;
  dailyWageGold: number;
  dailyFoodNeed: number; // 0 for undead/dark constructs that consume darkEssence instead (#45)
  dailyDarkEssenceNeed: number;
  maxHp: number;
  dmg: number;
  defense: number;
  moveSpeed: number;
  isRanged?: boolean;
  isHealer?: boolean;
  siegeDamageMult?: number; // e.g. 3.0 for siege_specialist (#45F & #49)
  patrolDefenseBonus?: number; // e.g. +0.25 for cheap novice / town_guard in garrison & patrol roles (#45)
  spriteKind: EnemyKind;
  requiredBuilding?: OwnKingdomBuildingId;
  minNegativeKarma?: number; // e.g. -30 means player.karma <= -30
  requiredDarkFaction?: { realmId: KingdomRealmId; minRep: number };
  equipmentSummary: string;
  roleDescription: string;
}

/**
 * Chapter 45: Complete Roster of Recruitable Units
 * - Affordable core ladder: 100, 250, 500, 900, 1500 gold
 * - 8 specialized tactical roles
 * - 6 dark units (some requiring crystals/dark reputation and consuming dark essence instead of food)
 */
export const PLAYER_ARMY_UNIT_DEFS: Record<PlayerArmyUnitId, PlayerArmyUnitDef> = {
  novice: {
    id: 'novice',
    name: 'Základní voják – nováček',
    category: 'core',
    squad: 'warriors',
    goldCost: 100,
    dailyWageGold: 2,
    dailyFoodNeed: 1,
    dailyDarkEssenceNeed: 0,
    maxHp: 190,
    dmg: 22,
    defense: 8,
    moveSpeed: 175,
    patrolDefenseBonus: 0.25,
    spriteKind: 'bandit',
    equipmentSummary: 'Jednoduchý meč, kožená zbroj, malý štít',
    roleDescription: 'Nejlevnější jednotka ideální ve velkém počtu pro hlídání vesnic, skladů a doplnění posádky.',
  },
  town_guard: {
    id: 'town_guard',
    name: 'Městský strážný',
    category: 'core',
    squad: 'heavy',
    goldCost: 250,
    dailyWageGold: 4,
    dailyFoodNeed: 1,
    dailyDarkEssenceNeed: 0,
    maxHp: 310,
    dmg: 30,
    defense: 18,
    moveSpeed: 168,
    patrolDefenseBonus: 0.3,
    spriteKind: 'royal_guard',
    equipmentSummary: 'Kroužková košile, městský štít, halapartna',
    roleDescription: 'Spolehlivá obrana měst, bran, okupovaných osad a obchodních karavan.',
  },
  seasoned_warrior: {
    id: 'seasoned_warrior',
    name: 'Zkušený bojovník',
    category: 'core',
    squad: 'warriors',
    goldCost: 500,
    dailyWageGold: 7,
    dailyFoodNeed: 1.2,
    dailyDarkEssenceNeed: 0,
    maxHp: 460,
    dmg: 46,
    defense: 26,
    moveSpeed: 182,
    spriteKind: 'royal_guard',
    equipmentSummary: 'Ocelový meč, zesílená zbroj, železná přilba',
    roleDescription: 'Vyvážený pěšák s vyšší výdrží a bojovou zkušeností pro přední linii.',
  },
  veteran: {
    id: 'veteran',
    name: 'Veterán',
    category: 'core',
    squad: 'heavy',
    goldCost: 900,
    dailyWageGold: 12,
    dailyFoodNeed: 1.5,
    dailyDarkEssenceNeed: 0,
    maxHp: 680,
    dmg: 66,
    defense: 38,
    moveSpeed: 178,
    spriteKind: 'sun_paladin',
    equipmentSummary: 'Těžká plátová zbroj, válečný meč, věžový štít',
    roleDescription: 'Zocelený válečník z mnoha bitev, drží linii i při nižší morálce.',
  },
  elite_knight: {
    id: 'elite_knight',
    name: 'Elitní rytíř',
    category: 'core',
    squad: 'heavy',
    goldCost: 1500,
    dailyWageGold: 19,
    dailyFoodNeed: 1.8,
    dailyDarkEssenceNeed: 0,
    maxHp: 980,
    dmg: 92,
    defense: 52,
    moveSpeed: 186,
    spriteKind: 'sun_paladin',
    equipmentSummary: 'Mistrovská rytířská zbroj, dvouruční čepel a erbovní štít',
    roleDescription: 'Špičkový rytíř pro osobní vojsko hráče a průlom nepřátelských hradeb.',
  },

  // === F) SPECIÁLNÍ JEDNOTKY (#45F) ===
  archer: {
    id: 'archer',
    name: 'Lučištník',
    category: 'special',
    squad: 'ranged',
    goldCost: 320,
    dailyWageGold: 5,
    dailyFoodNeed: 1,
    dailyDarkEssenceNeed: 0,
    maxHp: 250,
    dmg: 38,
    defense: 11,
    moveSpeed: 185,
    isRanged: true,
    spriteKind: 'royal_crossbowman',
    equipmentSummary: 'Dlouhý tisový luk, toulec šípů, lehká vesta',
    roleDescription: 'Rychlá střelecká podpora z 2. oddílu, ostřeluje cíle přes hradby.',
  },
  crossbowman: {
    id: 'crossbowman',
    name: 'Kušník',
    category: 'special',
    squad: 'ranged',
    goldCost: 580,
    dailyWageGold: 8,
    dailyFoodNeed: 1.2,
    dailyDarkEssenceNeed: 0,
    maxHp: 340,
    dmg: 58,
    defense: 19,
    moveSpeed: 172,
    isRanged: true,
    requiredBuilding: 'forge',
    spriteKind: 'royal_crossbowman',
    equipmentSummary: 'Těžká ocelová kuše, pavéza, průrazné šipky',
    roleDescription: 'Průrazná střelba proti obrněným rytířům a obráncům městských bran.',
  },
  spearman: {
    id: 'spearman',
    name: 'Kopiník',
    category: 'special',
    squad: 'warriors',
    goldCost: 380,
    dailyWageGold: 5,
    dailyFoodNeed: 1.1,
    dailyDarkEssenceNeed: 0,
    maxHp: 390,
    dmg: 42,
    defense: 23,
    moveSpeed: 176,
    patrolDefenseBonus: 0.2,
    spriteKind: 'royal_guard',
    equipmentSummary: 'Dlouhé bojové kopí, prošívanice a štít',
    roleDescription: 'Výborný proti výpadům monster a jízdy, pevná obrana hraničních hlídek.',
  },
  heavy_knight: {
    id: 'heavy_knight',
    name: 'Těžký rytíř',
    category: 'special',
    squad: 'heavy',
    goldCost: 1850,
    dailyWageGold: 23,
    dailyFoodNeed: 2,
    dailyDarkEssenceNeed: 0,
    maxHp: 1220,
    dmg: 104,
    defense: 64,
    moveSpeed: 170,
    requiredBuilding: 'forge',
    spriteKind: 'sun_paladin',
    equipmentSummary: 'Plná turnajová ocel, palcát a těžký štít',
    roleDescription: 'Nejtěžší obrněnec 3. oddílu, poutá palbu věží a chrání střelce.',
  },
  battle_mage: {
    id: 'battle_mage',
    name: 'Bojový mág',
    category: 'special',
    squad: 'special',
    goldCost: 1400,
    crystalCost: 1,
    dailyWageGold: 18,
    dailyFoodNeed: 1.2,
    dailyDarkEssenceNeed: 0,
    maxHp: 460,
    dmg: 96,
    defense: 20,
    moveSpeed: 180,
    isRanged: true,
    requiredBuilding: 'mage_tower',
    spriteKind: 'cultist',
    equipmentSummary: 'Runová hůl, magický plášť, fokusní krystal',
    roleDescription: 'Sesílá magické výboje ignorující část zbroje nepřátelských vojáků.',
  },
  field_healer: {
    id: 'field_healer',
    name: 'Polní léčitel',
    category: 'special',
    squad: 'special',
    goldCost: 950,
    dailyWageGold: 13,
    dailyFoodNeed: 1.1,
    dailyDarkEssenceNeed: 0,
    maxHp: 420,
    dmg: 34,
    defense: 18,
    moveSpeed: 182,
    isRanged: true,
    isHealer: true,
    spriteKind: 'sun_paladin',
    equipmentSummary: 'Svěcená hůl, bylinné obvazy a relikviář',
    roleDescription: 'Průběžně léčí hráče i zraněné vojáky v osobním vojsku a snižuje trvalé ztráty.',
  },
  scout: {
    id: 'scout',
    name: 'Průzkumník',
    category: 'special',
    squad: 'special',
    goldCost: 280,
    dailyWageGold: 4,
    dailyFoodNeed: 0.9,
    dailyDarkEssenceNeed: 0,
    maxHp: 260,
    dmg: 33,
    defense: 12,
    moveSpeed: 212,
    patrolDefenseBonus: 0.35,
    spriteKind: 'bandit',
    equipmentSummary: 'Krátký luk, lovecký tesák, maskovaný plášť',
    roleDescription: 'Rychlá jednotka skvělá k doprovodu karavan, NPC a ostraze hranic.',
  },
  siege_specialist: {
    id: 'siege_specialist',
    name: 'Obléhací specialista',
    category: 'special',
    squad: 'special',
    goldCost: 1250,
    dailyWageGold: 16,
    dailyFoodNeed: 1.5,
    dailyDarkEssenceNeed: 0,
    maxHp: 610,
    dmg: 62,
    defense: 32,
    moveSpeed: 164,
    siegeDamageMult: 3.2,
    requiredBuilding: 'forge',
    spriteKind: 'obsidian_sentinel',
    equipmentSummary: 'Bourací kladivo, zápalné džbány a obléhací štít',
    roleDescription: 'Způsobuje více než 3× poškození nepřátelským branám, hradbám, věžím a kasárnám!',
  },

  // === TEMNÉ JEDNOTKY (#45 Temné jednotky — záporná karma / krystaly / temná esence místo jídla) ===
  skeleton_warrior: {
    id: 'skeleton_warrior',
    name: 'Kostlivý bojovník',
    category: 'dark',
    squad: 'warriors',
    goldCost: 180,
    dailyWageGold: 1,
    dailyFoodNeed: 0,
    dailyDarkEssenceNeed: 0.5,
    maxHp: 270,
    dmg: 32,
    defense: 14,
    moveSpeed: 176,
    minNegativeKarma: -25,
    spriteKind: 'skeleton',
    equipmentSummary: 'Zrezivělá čepel, kostěný štít, nekromantská pečeť',
    roleDescription: 'Levný nemrtvý pěšák. Nepotřebuje klasické jídlo — živí ho temná esence.',
  },
  undead_warden: {
    id: 'undead_warden',
    name: 'Nemrtvý strážce',
    category: 'dark',
    squad: 'heavy',
    goldCost: 480,
    dailyWageGold: 4,
    dailyFoodNeed: 0,
    dailyDarkEssenceNeed: 0.8,
    maxHp: 560,
    dmg: 48,
    defense: 34,
    moveSpeed: 168,
    patrolDefenseBonus: 0.3,
    minNegativeKarma: -35,
    spriteKind: 'dark_knight',
    equipmentSummary: 'Černá hrobková zbroj, halapartna Přítmí',
    roleDescription: 'Neúnavný strážce pevností a okupovaných měst, nikdy nehladoví.',
  },
  dark_archer: {
    id: 'dark_archer',
    name: 'Temný lukostřelec',
    category: 'dark',
    squad: 'ranged',
    goldCost: 540,
    dailyWageGold: 5,
    dailyFoodNeed: 0,
    dailyDarkEssenceNeed: 0.8,
    maxHp: 350,
    dmg: 60,
    defense: 16,
    moveSpeed: 184,
    isRanged: true,
    minNegativeKarma: -35,
    spriteKind: 'skeleton_archer',
    equipmentSummary: 'Kostěný luk, stínové šípy',
    roleDescription: 'Nemrtvý střelec pálící stínové projektily bez spotřeby potravin.',
  },
  demonic_warrior: {
    id: 'demonic_warrior',
    name: 'Démonický válečník',
    category: 'dark',
    squad: 'warriors',
    goldCost: 1150,
    crystalCost: 1,
    dailyWageGold: 14,
    dailyFoodNeed: 1.2,
    dailyDarkEssenceNeed: 1.0,
    maxHp: 820,
    dmg: 94,
    defense: 40,
    moveSpeed: 196,
    siegeDamageMult: 1.6,
    minNegativeKarma: -50,
    requiredDarkFaction: { realmId: 'demon_wolves', minRep: 15 },
    spriteKind: 'blood_templar',
    equipmentSummary: 'Pekelná čepel, démonický pancíř, ohnivé drápy',
    roleDescription: 'Zuřivý útočník Hlubiny s obrovským poškozením v osobním vojsku.',
  },
  cursed_knight: {
    id: 'cursed_knight',
    name: 'Prokletý rytíř',
    category: 'dark',
    squad: 'heavy',
    goldCost: 1650,
    crystalCost: 1,
    dailyWageGold: 18,
    dailyFoodNeed: 0,
    dailyDarkEssenceNeed: 1.4,
    maxHp: 1140,
    dmg: 106,
    defense: 58,
    moveSpeed: 180,
    minNegativeKarma: -60,
    requiredDarkFaction: { realmId: 'eldervar', minRep: 15 },
    spriteKind: 'abyssal_knight',
    equipmentSummary: 'Prokletá obsidiánová zbroj Eldervaru, meč Zkázy',
    roleDescription: 'Elitní těžký rytíř Paktu Hlubiny. Nejí běžné jídlo, vyžaduje temnou esenci.',
  },
  dark_mage: {
    id: 'dark_mage',
    name: 'Temný mág',
    category: 'dark',
    squad: 'special',
    goldCost: 1550,
    crystalCost: 2,
    dailyWageGold: 17,
    dailyFoodNeed: 0,
    dailyDarkEssenceNeed: 1.6,
    maxHp: 540,
    dmg: 112,
    defense: 24,
    moveSpeed: 182,
    isRanged: true,
    siegeDamageMult: 1.8,
    minNegativeKarma: -55,
    requiredDarkFaction: { realmId: 'shadow_pact', minRep: 15 },
    spriteKind: 'dusk_lich',
    equipmentSummary: 'Grimoár Nekropole, hůl Stínů, 2× krystal',
    roleDescription: 'Ničivá stínová magie 4. oddílu drtící nepřátelské šiky i hradby.',
  },
};

export const ALL_ARMY_UNIT_IDS: PlayerArmyUnitId[] = Object.keys(
  PLAYER_ARMY_UNIT_DEFS
) as PlayerArmyUnitId[];

export const ARMY_POST_META: Record<
  ArmyPostAssignment,
  { id: ArmyPostAssignment; label: string; shortLabel: string; description: string }
> = {
  castle_defense: {
    id: 'castle_defense',
    label: 'Obrana hlavního hradu',
    shortLabel: 'Hradní posádka',
    description: 'Brání tvé království a hradby při nepřátelském obléhání.',
  },
  border_patrols: {
    id: 'border_patrols',
    label: 'Hlídky hranic',
    shortLabel: 'Hraniční hlídky',
    description: 'Čistí okolí tvého území od monster a odrážejí menší nájezdy.',
  },
  village_guard: {
    id: 'village_guard',
    label: 'Ochrana vesnic a měst',
    shortLabel: 'Ochrana měst',
    description: 'Udržuje pořádek v osadách i dobytých městech a brání vzpourám.',
  },
  caravan_guard: {
    id: 'caravan_guard',
    label: 'Ochrana obchodních cest',
    shortLabel: 'Stráž karavan',
    description: 'Doprovází zásobovací a obchodní kolony proti přepadům.',
  },
  reserve: {
    id: 'reserve',
    label: 'Rezerva',
    shortLabel: 'Rezerva',
    description: 'Záložní sbor s nižší spotřebou, automaticky doplňuje padlé obránce hradu.',
  },
  personal_army: {
    id: 'personal_army',
    label: 'Osobní armáda hráče',
    shortLabel: 'Osobní vojsko',
    description: 'Pochoduje a bojuje přímo s tebou na mapě ve 4 taktických oddílech.',
  },
};

export const ARMY_SQUAD_META: Record<
  ArmySquadId,
  { id: ArmySquadId; label: string; shortLabel: string; subtitle: string; color: string }
> = {
  warriors: {
    id: 'warriors',
    label: '1. oddíl – Bojovníci',
    shortLabel: '1. Bojovníci',
    subtitle: 'Nováčci, zkušení bojovníci, kopiníci, kostlivci a démoni',
    color: '#38bdf8',
  },
  ranged: {
    id: 'ranged',
    label: '2. oddíl – Střelci',
    shortLabel: '2. Střelci',
    subtitle: 'Lučištníci, kušníci a temní lukostřelci',
    color: '#34d399',
  },
  heavy: {
    id: 'heavy',
    label: '3. oddíl – Těžká pěchota',
    shortLabel: '3. Těžká pěchota',
    subtitle: 'Městští strážní, veteráni, elitní, těžcí a prokletí rytíři',
    color: '#fbbf24',
  },
  special: {
    id: 'special',
    label: '4. oddíl – Speciální jednotky',
    shortLabel: '4. Speciální',
    subtitle: 'Bojoví a temní mágové, léčitelé, průzkumníci a obléhatelé',
    color: '#c084fc',
  },
};

export const ARMY_SQUAD_COMMANDS: {
  id: ArmySquadCommand;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: 'follow_me',
    label: 'Následuj mě',
    shortLabel: 'Následovat',
    description: 'Oddíl drží formaci u tebe a napadá hrozby v okolí.',
  },
  {
    id: 'hold_position',
    label: 'Drž pozici',
    shortLabel: 'Držet pozici',
    description: 'Zůstane stát na zvoleném místě a brání průchod.',
  },
  {
    id: 'defend_area',
    label: 'Braň oblast',
    shortLabel: 'Bránit oblast',
    description: 'Aktivně hlídkuje v okruhu kolem upevněného bodu.',
  },
  {
    id: 'attack_target',
    label: 'Zaútoč na cíl',
    shortLabel: 'Útok na cíl',
    description: 'Agresivně vyhledá bosse, nepřátelské velitele, brány a věže.',
  },
  {
    id: 'escort_npc',
    label: 'Doprovázej NPC',
    shortLabel: 'Doprovod NPC',
    description: 'Utvoří ochranný kruh kolem nejbližšího civilisty či vyslance.',
  },
  {
    id: 'return_to_base',
    label: 'Vrať se na základnu',
    shortLabel: 'Na základnu',
    description: 'Stáhne oddíl z pole zpět do hradní rezervy tvého království.',
  },
  {
    id: 'retreat',
    label: 'Ustup',
    shortLabel: 'Ústup',
    description: 'Přeruší útok a stáhne zraněné vojáky za tvá záda.',
  },
  {
    id: 'protect_caravan',
    label: 'Chraň obchodní karavanu',
    shortLabel: 'Chránit vůz',
    description: 'Doprovází nejbližší zásobovací či kupecký vůz na mapě.',
  },
];

export function ensureSovereignArmy(player: PlayerState): PlayerSovereignArmyState {
  if (!player.sovereignArmy) {
    player.sovereignArmy = {
      countsByUnit: {
        town_guard: 2,
        archer: 1,
      },
      postAllocations: {
        castle_defense: 0,
        border_patrols: 0,
        village_guard: 0,
        caravan_guard: 0,
        reserve: 0,
        personal_army: 3,
      },
      squadCommands: {
        warriors: 'follow_me',
        ranged: 'follow_me',
        heavy: 'follow_me',
        special: 'follow_me',
      },
      squadAnchors: {},
      morale: 88,
      foodStock: 90,
      darkEssenceStock: 25,
      lastUpkeepWorldDay: Math.max(1, Math.floor(player.playTimeSec / 720) + 1),
      totalBattleCasualties: 0,
      totalDeserters: 0,
      starterRetinueGranted: true,
    };
  } else if (!player.sovereignArmy.starterRetinueGranted) {
    player.sovereignArmy.starterRetinueGranted = true;
    if (
      getTotalOwnedSoldiers(player.sovereignArmy) === 0 &&
      (player.sovereignArmy.totalBattleCasualties ?? 0) === 0 &&
      (player.sovereignArmy.totalDeserters ?? 0) === 0
    ) {
      player.sovereignArmy.countsByUnit.town_guard = 2;
      player.sovereignArmy.countsByUnit.archer = 1;
      player.sovereignArmy.postAllocations.personal_army = 3;
      player.sovereignArmy.foodStock = Math.max(player.sovereignArmy.foodStock ?? 0, 90);
    }
  }
  syncArmyPostTotals(player.sovereignArmy);
  return player.sovereignArmy;
}

export function getTotalOwnedSoldiers(army: PlayerSovereignArmyState): number {
  let sum = 0;
  for (const id of ALL_ARMY_UNIT_IDS) {
    sum += Math.max(0, Math.floor(army.countsByUnit[id] ?? 0));
  }
  return sum;
}

/** Keeps the sum of 6 post allocations strictly equal to total owned soldiers. */
export function syncArmyPostTotals(army: PlayerSovereignArmyState): void {
  const total = getTotalOwnedSoldiers(army);
  const posts: ArmyPostAssignment[] = [
    'personal_army',
    'castle_defense',
    'border_patrols',
    'village_guard',
    'caravan_guard',
    'reserve',
  ];
  let allocated = 0;
  for (const p of posts) {
    army.postAllocations[p] = Math.max(0, Math.floor(army.postAllocations[p] ?? 0));
    allocated += army.postAllocations[p];
  }
  if (allocated < total) {
    // New recruits default to personal_army up to 60, otherwise castle_defense
    const diff = total - allocated;
    if (army.postAllocations.personal_army < 60) {
      const addPersonal = Math.min(diff, 60 - army.postAllocations.personal_army);
      army.postAllocations.personal_army += addPersonal;
      army.postAllocations.castle_defense += diff - addPersonal;
    } else {
      army.postAllocations.castle_defense += diff;
    }
  } else if (allocated > total) {
    let excess = allocated - total;
    // Trim from reserve -> border_patrols -> caravan_guard -> village_guard -> castle_defense -> personal_army
    const trimOrder: ArmyPostAssignment[] = [
      'reserve',
      'border_patrols',
      'caravan_guard',
      'village_guard',
      'castle_defense',
      'personal_army',
    ];
    for (const p of trimOrder) {
      if (excess <= 0) break;
      const take = Math.min(army.postAllocations[p], excess);
      army.postAllocations[p] -= take;
      excess -= take;
    }
  }
}

/**
 * Chapter 44: Computes the player's current kingdom development score & resulting max army cap (10..200).
 * Factors: owned plot, functional building count (weighted by building % health!), barracks, cottages/granary,
 * keep, walls, treasury economy, and occupied/annexed foreign cities.
 */
export function computePlayerArmyCapacity(player: PlayerState): {
  currentTier: SovereignArmyCapacityTier;
  nextTier: SovereignArmyCapacityTier | null;
  developmentScore: number;
  maxSoldiers: number;
  breakdownText: string;
} {
  const k = player.ownKingdom;
  let score = 0;

  if (!k?.owned) {
    // Even without an owned Level 40 plot, a high-level commander gets small camp retinue score up to Tábor (10)
    score = Math.min(12, Math.floor(player.level * 0.3));
  } else {
    score += 16; // Plot foundation -> Základna (20)
    const built = k.buildings ?? [];
    for (const bId of built) {
      const hp = k.buildingHealth?.[bId] ?? 100;
      const healthFactor = hp <= 0 ? 0 : hp < 50 ? 0.5 : 1;
      let weight = 8;
      if (bId === 'barracks') weight = 18;
      else if (bId === 'keep') weight = 20;
      else if (bId === 'walls') weight = 14;
      else if (bId === 'cottage' || bId === 'granary') weight = 11;
      else if (bId === 'market' || bId === 'forge') weight = 10;
      score += Math.round(weight * healthFactor);
    }
    // Economic strength contribution (up to +18)
    score += Math.min(18, Math.floor(player.gold / 2500) * 3);
  }

  // Occupied / annexed cities & taken-over kingdoms expand sovereign empire toward Velké & Největší království světa (180..200)
  const occupiedMap = player.worldPolitics?.occupiedCities ?? {};
  const occupied = Object.values(occupiedMap);
  for (const city of occupied) {
    if (!city) continue;
    score +=
      city.mode === 'takeover_kingdom'
        ? 28
        : city.mode === 'annex_to_kingdom'
          ? 24
          : 14;
  }

  // Conquered kingdoms via direct takeover not already listed in occupiedCities
  let conqueredKingdomCount = 0;
  for (const [rId, rt] of Object.entries(player.worldPolitics?.polities ?? {})) {
    if (rt?.conqueredBy === 'player_kingdom') {
      conqueredKingdomCount += 1;
      if (!occupiedMap[rId as keyof typeof occupiedMap]) {
        score += 28;
      }
    }
  }

  // Player-owned border territories (villages, watchtowers, fortified garrisons, claimed posts)
  const ownedBorders = (player.worldPolitics?.borderTerritories ?? []).filter(
    (bt) => bt.ownerId === 'player_kingdom'
  );
  for (const bt of ownedBorders) {
    const hpFactor = bt.structureHpPct <= 0 ? 0.25 : bt.structureHpPct < 50 ? 0.6 : 1;
    const basePts =
      bt.structure === 'border_village' || bt.structure === 'fortified_garrison' ? 12 : 6;
    score += Math.round(basePts * hpFactor);
  }

  let currentTier = SOVEREIGN_ARMY_CAPACITY_TIERS[0];
  for (const t of SOVEREIGN_ARMY_CAPACITY_TIERS) {
    if (score >= t.minDevelopmentScore) {
      currentTier = t;
    }
  }
  const nextTier =
    SOVEREIGN_ARMY_CAPACITY_TIERS.find((t) => t.tier === currentTier.tier + 1) ?? null;

  const hasBarracks = Boolean(k?.owned && (k.buildings ?? []).includes('barracks'));
  const occupiedCount = Math.max(occupied.length, conqueredKingdomCount);
  const borderNote = ownedBorders.length > 0 ? ` · Pohraniční území: ${ownedBorders.length}` : '';
  const breakdownText =
    !k?.owned && occupiedCount === 0 && ownedBorders.length === 0
      ? 'Dobývej pohraniční území, převezmi království nebo založ vlastní sídlo (od 40. úrovně) pro rozvoj až na 200 vojáků.'
      : `Stavby: ${(k?.buildings ?? []).length} · Kasárna: ${hasBarracks ? 'Ano' : 'Ne'} · Království/města: ${occupiedCount}${borderNote}`;

  return {
    currentTier,
    nextTier,
    developmentScore: score,
    maxSoldiers: currentTier.maxSoldiers,
    breakdownText,
  };
}

/** Distributes `personal_army` headcount proportionally across the player's owned unit types & 4 squads. */
export function getPersonalArmySquadBreakdown(army: PlayerSovereignArmyState): {
  totalPersonal: number;
  bySquad: Record<ArmySquadId, number>;
  byUnit: Partial<Record<PlayerArmyUnitId, number>>;
} {
  syncArmyPostTotals(army);
  const totalOwned = getTotalOwnedSoldiers(army);
  const targetPersonal = army.postAllocations.personal_army;
  const bySquad: Record<ArmySquadId, number> = {
    warriors: 0,
    ranged: 0,
    heavy: 0,
    special: 0,
  };
  const byUnit: Partial<Record<PlayerArmyUnitId, number>> = {};

  if (totalOwned <= 0 || targetPersonal <= 0) {
    return { totalPersonal: 0, bySquad, byUnit };
  }

  let assigned = 0;
  const remainders: { id: PlayerArmyUnitId; frac: number; maxMore: number }[] = [];

  for (const id of ALL_ARMY_UNIT_IDS) {
    const owned = army.countsByUnit[id] ?? 0;
    if (owned <= 0) continue;
    const exact = (owned / totalOwned) * targetPersonal;
    const flo = Math.min(owned, Math.floor(exact));
    byUnit[id] = flo;
    bySquad[PLAYER_ARMY_UNIT_DEFS[id].squad] += flo;
    assigned += flo;
    remainders.push({ id, frac: exact - flo, maxMore: owned - flo });
  }

  remainders.sort((a, b) => b.frac - a.frac);
  for (const r of remainders) {
    if (assigned >= targetPersonal) break;
    if (r.maxMore > 0) {
      byUnit[r.id] = (byUnit[r.id] ?? 0) + 1;
      bySquad[PLAYER_ARMY_UNIT_DEFS[r.id].squad] += 1;
      assigned += 1;
    }
  }

  return { totalPersonal: assigned, bySquad, byUnit };
}

/**
 * Chapter 47: Daily Operating Cost of the Entire Army (per 1 in-game day).
 * Reserve units consume 35% fewer wages/supplies while on standby.
 */
export function computeArmyDailyUpkeep(player: PlayerState): {
  dailyGoldWage: number;
  dailyFoodNeed: number;
  dailyDarkEssenceNeed: number;
  moraleCombatMult: number;
  canLaunchLongExpedition: boolean;
} {
  const army = ensureSovereignArmy(player);
  const total = getTotalOwnedSoldiers(player.sovereignArmy!);
  if (total <= 0) {
    return {
      dailyGoldWage: 0,
      dailyFoodNeed: 0,
      dailyDarkEssenceNeed: 0,
      moraleCombatMult: 1,
      canLaunchLongExpedition: true,
    };
  }

  let rawGold = 0;
  let rawFood = 0;
  let rawEssence = 0;
  for (const id of ALL_ARMY_UNIT_IDS) {
    const cnt = army.countsByUnit[id] ?? 0;
    if (cnt <= 0) continue;
    const def = PLAYER_ARMY_UNIT_DEFS[id];
    rawGold += cnt * def.dailyWageGold;
    rawFood += cnt * def.dailyFoodNeed;
    rawEssence += cnt * def.dailyDarkEssenceNeed;
  }

  const reserveRatio = total > 0 ? army.postAllocations.reserve / total : 0;
  const discountMult = 1 - reserveRatio * 0.35;

  const morale = army.morale;
  const moraleCombatMult =
    morale >= 85 ? 1.12 : morale >= 60 ? 1.0 : morale >= 35 ? 0.84 : 0.66;

  return {
    dailyGoldWage: Math.max(1, Math.round(rawGold * discountMult)),
    dailyFoodNeed: Math.round(rawFood * discountMult * 10) / 10,
    dailyDarkEssenceNeed: Math.round(rawEssence * discountMult * 10) / 10,
    moraleCombatMult,
    canLaunchLongExpedition: morale >= 35,
  };
}

/** Computes total combat power contributed by a specific post (e.g. castle_defense or personal_army). */
export function computeArmyPostPower(player: PlayerState, post: ArmyPostAssignment): number {
  const army = ensureSovereignArmy(player);
  const total = getTotalOwnedSoldiers(army);
  const postCount = army.postAllocations[post] ?? 0;
  if (total <= 0 || postCount <= 0) return 0;

  let avgUnitPower = 0;
  const isGuardDuty =
    post === 'castle_defense' ||
    post === 'border_patrols' ||
    post === 'village_guard' ||
    post === 'caravan_guard';

  for (const id of ALL_ARMY_UNIT_IDS) {
    const cnt = army.countsByUnit[id] ?? 0;
    if (cnt <= 0) continue;
    const def = PLAYER_ARMY_UNIT_DEFS[id];
    const basePwr = def.dmg * 0.45 + def.defense * 0.5 + def.maxHp * 0.04;
    const dutyMult = isGuardDuty ? 1 + (def.patrolDefenseBonus ?? 0) : 1;
    avgUnitPower += (cnt / total) * basePwr * dutyMult;
  }

  const { moraleCombatMult } = computeArmyDailyUpkeep(player);
  return Math.round(postCount * avgUnitPower * moraleCombatMult);
}

/**Checks whether a unit can currently be recruited by the player (#45). */
export function canRecruitArmyUnit(
  player: PlayerState,
  unitId: PlayerArmyUnitId
): { allowed: boolean; reason?: string } {
  if (player.level < 40) {
    return {
      allowed: false,
      reason: 'Do 40. úrovně jsi dobrodruh — verbování vlastní armády se odemkne na 40. úrovni!',
    };
  }
  const army = ensureSovereignArmy(player);
  const def = PLAYER_ARMY_UNIT_DEFS[unitId];
  const cap = computePlayerArmyCapacity(player);
  const total = getTotalOwnedSoldiers(army);

  if (total >= cap.maxSoldiers) {
    return {
      allowed: false,
      reason: `Kapacita armády je plná (${total}/${cap.maxSoldiers} — ${cap.currentTier.name}). Rozšiř své království!`,
    };
  }
  if (player.gold < def.goldCost) {
    return { allowed: false, reason: `Chybí zlato (${def.goldCost} zl.).` };
  }
  if (def.crystalCost && def.crystalCost > 0) {
    const crystalHave = player.inventory
      .filter((i) => i.defId === 'mat_crystal')
      .reduce((s, i) => s + i.quantity, 0);
    if (crystalHave < def.crystalCost) {
      return { allowed: false, reason: `Vyžaduje ${def.crystalCost}× Magický krystal.` };
    }
  }
  if (def.requiredBuilding) {
    const hasOwnBld =
      Boolean(player.ownKingdom?.owned) &&
      (player.ownKingdom?.buildings ?? []).includes(def.requiredBuilding) &&
      (player.ownKingdom?.buildingHealth?.[def.requiredBuilding] ?? 100) > 0;

    const hasBorderFortBarracks =
      def.requiredBuilding === 'barracks' &&
      (player.worldPolitics?.borderTerritories ?? []).some(
        (bt) =>
          bt.ownerId === 'player_kingdom' &&
          bt.structure === 'fortified_garrison' &&
          bt.structureHpPct > 0
      );

    const hasConqueredForeignBld =
      (def.requiredBuilding === 'barracks' || def.requiredBuilding === 'forge') &&
      Object.values(player.worldPolitics?.foreignBuildings ?? {}).some((fb) => {
        if (fb.kind !== def.requiredBuilding || fb.healthPct <= 0) return false;
        const conquered =
          player.worldPolitics?.polities?.[fb.realmId]?.conqueredBy === 'player_kingdom' ||
          Boolean(player.worldPolitics?.occupiedCities?.[fb.realmId]);
        return conquered;
      });

    if (!hasOwnBld && !hasBorderFortBarracks && !hasConqueredForeignBld) {
      const bNames: Record<string, string> = {
        forge: 'Kovárna (vlastní nebo v převzatém království)',
        mage_tower: 'Věž mágů',
        barracks: 'Kasárna (vlastní, dobytá pevnůstka nebo převzaté království)',
      };
      return {
        allowed: false,
        reason: `Vyžaduje funkční stavbu: ${bNames[def.requiredBuilding] ?? def.requiredBuilding}.`,
      };
    }
  }
  if (def.minNegativeKarma !== undefined && (player.karma ?? 0) > def.minNegativeKarma) {
    return {
      allowed: false,
      reason: `Vyžaduje temnou karmu ≤ ${def.minNegativeKarma} (nyní ${player.karma ?? 0}).`,
    };
  }
  if (def.requiredDarkFaction) {
    const rep = player.kingdomReputations?.[def.requiredDarkFaction.realmId] ?? 0;
    if (rep < def.requiredDarkFaction.minRep && (player.karma ?? 0) > -80) {
      return {
        allowed: false,
        reason: `Vyžaduje reputaci ≥ +${def.requiredDarkFaction.minRep} u spřízněné temné frakce (nebo karmu ≤ -80).`,
      };
    }
  }
  return { allowed: true };
}

/** Permanently removes 1 fallen or deserting soldier from the player's sovereign army (#46 & #47). */
export function recordPermanentPlayerSoldierLoss(
  player: PlayerState,
  preferredUnitId?: PlayerArmyUnitId,
  fromPost: ArmyPostAssignment = 'personal_army',
  isDesertion = false
): PlayerArmyUnitId | null {
  const army = ensureSovereignArmy(player);
  let targetId: PlayerArmyUnitId | null = null;

  if (preferredUnitId && (army.countsByUnit[preferredUnitId] ?? 0) > 0) {
    targetId = preferredUnitId;
  } else {
    for (const id of ALL_ARMY_UNIT_IDS) {
      if ((army.countsByUnit[id] ?? 0) > 0) {
        targetId = id;
        break;
      }
    }
  }
  if (!targetId) return null;

  army.countsByUnit[targetId] = Math.max(0, (army.countsByUnit[targetId] ?? 0) - 1);
  if (army.postAllocations[fromPost] > 0) {
    army.postAllocations[fromPost] -= 1;
  }
  if (isDesertion) {
    army.totalDeserters += 1;
  } else {
    army.totalBattleCasualties += 1;
  }
  syncArmyPostTotals(army);
  return targetId;
}

/**
 * Chapter 47: Processes daily army wages, food consumption from royal granary / stock,
 * dark essence upkeep, morale shifts, and desertion when starving/unpaid.
 */
export function tickPlayerArmyDailyUpkeep(
  player: PlayerState,
  currentWorldDay: number,
  kingdomNetFoodBalance: number
): {
  processed: boolean;
  message?: string;
  severity?: 'info' | 'danger';
  desertedCount?: number;
} {
  const army = ensureSovereignArmy(player);
  if (currentWorldDay <= army.lastUpkeepWorldDay) {
    return { processed: false };
  }
  army.lastUpkeepWorldDay = currentWorldDay;

  const total = getTotalOwnedSoldiers(army);
  if (total <= 0) {
    // Passive granary surplus fills food stock up to 250
    if (kingdomNetFoodBalance > 0) {
      army.foodStock = Math.min(250, army.foodStock + kingdomNetFoodBalance * 2);
    }
    return { processed: false };
  }

  // Add daily surplus from own kingdom farms/granary into military food stock
  if (player.ownKingdom?.owned && kingdomNetFoodBalance > 0) {
    army.foodStock = Math.min(400, Math.round((army.foodStock + kingdomNetFoodBalance * 1.6) * 10) / 10);
  }
  if (player.ownKingdom?.owned && (player.ownKingdom.buildings ?? []).includes('dark_altar')) {
    army.darkEssenceStock = Math.min(200, army.darkEssenceStock + 5);
  }

  const upkeep = computeArmyDailyUpkeep(player);
  let unpaidGold = false;
  let starvingFood = false;
  let lackingEssence = false;

  if (player.gold >= upkeep.dailyGoldWage) {
    player.gold -= upkeep.dailyGoldWage;
  } else {
    player.gold = 0;
    unpaidGold = true;
  }

  if (army.foodStock >= upkeep.dailyFoodNeed) {
    army.foodStock = Math.max(0, Math.round((army.foodStock - upkeep.dailyFoodNeed) * 10) / 10);
  } else {
    army.foodStock = 0;
    if (upkeep.dailyFoodNeed > 0) starvingFood = true;
  }

  if (army.darkEssenceStock >= upkeep.dailyDarkEssenceNeed) {
    army.darkEssenceStock = Math.max(
      0,
      Math.round((army.darkEssenceStock - upkeep.dailyDarkEssenceNeed) * 10) / 10
    );
  } else {
    army.darkEssenceStock = 0;
    if (upkeep.dailyDarkEssenceNeed > 0) lackingEssence = true;
  }

  let desertedCount = 0;
  if (!unpaidGold && !starvingFood && !lackingEssence) {
    army.morale = Math.min(100, army.morale + 5);
    return {
      processed: true,
      message: `Denní žold a zásoby armády (${total} vojáků): -${upkeep.dailyGoldWage} zl., morálka ${army.morale} %.`,
      severity: 'info',
    };
  }

  let moraleDrop = 0;
  if (unpaidGold) moraleDrop += 14;
  if (starvingFood) moraleDrop += 16;
  if (lackingEssence) moraleDrop += 10;
  army.morale = Math.max(5, army.morale - moraleDrop);

  if (army.morale <= 26) {
    const maxDes = Math.max(1, Math.min(4, Math.ceil(total * 0.06)));
    for (let i = 0; i < maxDes; i++) {
      if (recordPermanentPlayerSoldierLoss(player, undefined, 'reserve', true)) {
        desertedCount++;
      }
    }
  }

  const issues: string[] = [];
  if (unpaidGold) issues.push('chybí žold');
  if (starvingFood) issues.push('nedostatek jídla');
  if (lackingEssence) issues.push('chybí temná esence');

  return {
    processed: true,
    desertedCount,
    severity: 'danger',
    message:
      desertedCount > 0
        ? `KRIZE ARMÁDY (${issues.join(', ')}): Morálka klesla na ${army.morale} % a ${desertedCount} vojáků dezertovalo!`
        : `Varování zásobování armády (${issues.join(', ')}): Morálka klesla na ${army.morale} %!`,
  };
}
