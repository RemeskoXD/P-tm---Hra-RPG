import {
  ActiveCondition,
  ActorConditionDef,
  ActorConditionId,
  BaseUpgrades,
  BiomeId,
  ClassProgress,
  ComputedStats,
  CraftingRecipe,
  DialogueNode,
  DropListEntry,
  EnemyDef,
  EnemyKind,
  EquipSlot,
  FactionDef,
  FactionId,
  HeroClassDef,
  HeroClassId,
  InventoryItem,
  ItemDef,
  ItemStats,
  KnightDef,
  LoreEntry,
  PlayerState,
  QuestDef,
  QuestState,
  Rarity,
  RealmDef,
  SkillNode,
  UniqueEffectId,
  UniversalSkillDef,
} from './types';
import {
  ALL_POLITY_IDS,
  DEFAULT_KINGDOM_REPUTATIONS,
  ensureWorldPolitics,
  getBuildingDamageMeta,
  getForeignRealmInfrastructureEffects,
  POLITY_META,
} from './politicsWorld';
import { computeArmyPostPower } from './sovereignArmy';
import {
  BONUS_DROPS_FOR_EXISTING_ENEMIES,
  EXPANDED_CRAFTING_RECIPES,
  EXPANDED_ENEMY_DEFS,
  EXPANDED_ITEMS,
  EXPANDED_LOOT_POOLS,
  EXPANDED_MERCHANT_STOCK_IDS,
  EXPANDED_MONSTER_DROPLISTS,
} from './contentExpansion';

export const ACTOR_CONDITIONS: Record<ActorConditionId, ActorConditionDef> = {
  poison: {
    id: 'poison',
    name: 'Slabý jed',
    shortLabel: 'JED',
    category: 'blood',
    isPositive: false,
    color: '#84cc16',
    description: 'Jed v krvi každou sekundu ubírá životy. Léčí Protijed nebo dovednost Čistá krev.',
    maxStacks: 5,
    defaultDurationSec: 12,
    hpDeltaPerSec: -4,
  },
  bleeding: {
    id: 'bleeding',
    name: 'Krvácení',
    shortLabel: 'KRV',
    category: 'blood',
    isPositive: false,
    color: '#ef4444',
    description: 'Otevřená rána způsobuje průběžnou ztrátu krve. Léčí Léčivý obvaz.',
    maxStacks: 4,
    defaultDurationSec: 10,
    hpDeltaPerSec: -5,
  },
  internal_bleeding: {
    id: 'internal_bleeding',
    name: 'Vnitřní krvácení',
    shortLabel: 'V.KRV',
    category: 'blood',
    isPositive: false,
    color: '#b91c1c',
    description: 'Vážné vnitřní zranění z drtivého nebo kritického zásahu.',
    maxStacks: 3,
    defaultDurationSec: 9,
    hpDeltaPerSec: -8,
    dmgMult: -0.05,
  },
  daze: {
    id: 'daze',
    name: 'Oslnění / Zmatení',
    shortLabel: 'ZMT',
    category: 'mental',
    isPositive: false,
    color: '#eab308',
    description: 'Snižuje Šanci na zásah (AC) i Blokování (BC). Léčí Tinktura jasné mysli.',
    maxStacks: 3,
    defaultDurationSec: 8,
    acMod: -10,
    bcMod: -8,
  },
  fracture: {
    id: 'fracture',
    name: 'Zlomenina',
    shortLabel: 'ZLM',
    category: 'physical',
    isPositive: false,
    color: '#fb923c',
    description: 'Snižuje odolnost vůči poškození (DR) a zpomaluje pohyb.',
    maxStacks: 3,
    defaultDurationSec: 10,
    drMod: -3,
    moveSpeedMod: -22,
  },
  concussion: {
    id: 'concussion',
    name: 'Otřes mozku',
    shortLabel: 'OTŘ',
    category: 'physical',
    isPositive: false,
    color: '#a855f7',
    description: 'Silný úder snižuje poškození, přesnost útoku i rychlost úderů.',
    maxStacks: 2,
    defaultDurationSec: 7,
    acMod: -14,
    dmgMult: -0.1,
    attackSpeedMod: -0.18,
  },
  chaotic_grip: {
    id: 'chaotic_grip',
    name: 'Nejistý úchop',
    shortLabel: 'ÚCH',
    category: 'mental',
    isPositive: false,
    color: '#f59e0b',
    description: 'Snižuje šanci na kritický zásah i přesnost zbraně.',
    maxStacks: 2,
    defaultDurationSec: 8,
    acMod: -8,
    critChanceMod: -6,
  },
  berserk_rage: {
    id: 'berserk_rage',
    name: 'Zuřivost berserka',
    shortLabel: 'BRS',
    category: 'rage',
    isPositive: true,
    color: '#f43f5e',
    description: 'Výrazně zvyšuje AC a poškození, ale snižuje Blokování (BC) i DR.',
    maxStacks: 2,
    defaultDurationSec: 18,
    acMod: 15,
    dmgMult: 0.22,
    bcMod: -12,
    drMod: -3,
  },
  intoxicated: {
    id: 'intoxicated',
    name: 'Temné opojení',
    shortLabel: 'OPJ',
    category: 'rage',
    isPositive: true,
    color: '#c084fc',
    description: 'Dodává sílu a regeneraci na úkor přesnosti úderů.',
    maxStacks: 1,
    defaultDurationSec: 22,
    dmgMod: 8,
    hpDeltaPerSec: 3,
    acMod: -8,
    drMod: 2,
  },
  focused_accuracy: {
    id: 'focused_accuracy',
    name: 'Soustředěná muška',
    shortLabel: 'SOU',
    category: 'mental',
    isPositive: true,
    color: '#38bdf8',
    description: 'Zvyšuje Šanci na zásah (AC) a kritický zásah.',
    maxStacks: 1,
    defaultDurationSec: 18,
    acMod: 18,
    critChanceMod: 8,
  },
  focused_damage: {
    id: 'focused_damage',
    name: 'Soustředěná síla',
    shortLabel: 'SÍL',
    category: 'mental',
    isPositive: true,
    color: '#fde047',
    description: 'Zvyšuje celkové poškození o +18 % a regeneraci many.',
    maxStacks: 1,
    defaultDurationSec: 18,
    dmgMult: 0.18,
    mpDeltaPerSec: 4,
  },
};

export const UNIVERSAL_SKILLS: UniversalSkillDef[] = [
  // Combat
  {
    id: 'weapon_accuracy',
    name: 'Přesnost zbraně',
    category: 'combat',
    maxRank: 5,
    effectShort: '+10 AC za stupeň',
    description: 'Zvyšuje útočnou šanci (Attack Chance) pro výpočet zásahu podle křivky Andor\'s Trail.',
    iconKey: 'target',
  },
  {
    id: 'hard_hit',
    name: 'Tvrdý úder',
    category: 'combat',
    maxRank: 5,
    effectShort: '+4 min/max DMG za stupeň',
    description: 'Zvyšuje základní sílu každého zásahu mečem, lukem i holí.',
    iconKey: 'sword',
  },
  {
    id: 'more_criticals',
    name: 'Častější kritiky',
    category: 'combat',
    maxRank: 5,
    effectShort: '+20 % násobič kritiku výbavy',
    description: 'Násobně posiluje šanci na kritický zásah z výbavy i atributů.',
    iconKey: 'flame',
  },
  {
    id: 'combat_speed',
    name: 'Bojová rychlost',
    category: 'combat',
    maxRank: 4,
    effectShort: '+0.12 rychl. útoku · +8 rychl.',
    description: 'Umožňuje zasahovat rychleji a obratněji uhýbat útokům nepřátel.',
    iconKey: 'zap',
  },
  {
    id: 'cleave',
    name: 'Rozmach (Cleave)',
    category: 'combat',
    maxRank: 4,
    effectShort: '+8 Many a zrychlení při zabití',
    description: 'Každé poražení nepřítele obnoví bojovou energii a na chvíli zrychlí krok.',
    iconKey: 'wind',
  },
  // Defense
  {
    id: 'dodge',
    name: 'Úhyb (Dodge)',
    category: 'defense',
    maxRank: 5,
    effectShort: '+8 BC (blokování) za stupeň',
    description: 'Výrazně zvyšuje šanci na úplné vykrytí či uhnutí útoku nepřítele.',
    iconKey: 'shield',
  },
  {
    id: 'bark_skin',
    name: 'Kůra z dubu',
    category: 'defense',
    maxRank: 5,
    effectShort: '+2 DR (odolnost) za stupeň',
    description: 'Pevně snižuje každé přijaté poškození po odečtení zbroje.',
    iconKey: 'shield_check',
  },
  {
    id: 'regeneration',
    name: 'Regenerace',
    category: 'defense',
    maxRank: 5,
    effectShort: '+1.8 HP/s za stupeň',
    description: 'Neustále hojí drobné rány i uprostřed divokých výprav.',
    iconKey: 'heart',
  },
  {
    id: 'corpse_eater',
    name: 'Pojídač duší',
    category: 'defense',
    maxRank: 4,
    effectShort: '+10 HP za každého zabitého',
    description: 'Z každého padlého nepřítele vysaje část životní síly.',
    iconKey: 'droplet',
  },
  {
    id: 'rejuvenation',
    name: 'Omlazení',
    category: 'defense',
    maxRank: 5,
    effectShort: '20 % šance/6s oslabit debuff',
    description: 'Pravidelně oslabuje aktivní negativní stavy (jed, krvácení, zmatení).',
    iconKey: 'sparkles',
  },
  // Conditions & Inflict
  {
    id: 'internal_bleeding_skill',
    name: 'Vnitřní krvácení',
    category: 'conditions',
    maxRank: 4,
    effectShort: '+10 % šance při kritiku',
    description: 'Tvé kritické zásahy mají šanci způsobit nepříteli hluboké Vnitřní krvácení.',
    iconKey: 'droplet',
  },
  {
    id: 'fracture_skill',
    name: 'Lámání kostí',
    category: 'conditions',
    maxRank: 4,
    effectShort: 'Drásavý útok způsobí Zlomeninu',
    description: 'Pokud tvé AC převýší BC nepřítele o 50+, můžeš mu způsobit Zlomeninu.',
    iconKey: 'bone',
  },
  {
    id: 'concussion_skill',
    name: 'Otřesující rána',
    category: 'conditions',
    maxRank: 4,
    effectShort: 'Přesný zásah vyvolá Otřes',
    description: 'Výrazná převaha AC nad BC dokáže nepřítele omráčit a zpomalit.',
    iconKey: 'skull',
  },
  {
    id: 'strong_mind',
    name: 'Pevná mysl',
    category: 'conditions',
    maxRank: 4,
    effectShort: '-15 % šance na mentální debuff',
    description: 'Snižuje pravděpodobnost Oslnění a Nejistého úchopu.',
    iconKey: 'brain',
  },
  {
    id: 'enduring_body',
    name: 'Odolné tělo',
    category: 'conditions',
    maxRank: 4,
    effectShort: '-15 % šance na fyzický debuff',
    description: 'Snižuje šanci na Zlomeninu a Otřes mozku v boji.',
    iconKey: 'shield',
  },
  {
    id: 'pure_blood',
    name: 'Čistá krev',
    category: 'conditions',
    maxRank: 4,
    effectShort: '-15 % šance na jed a krvácení',
    description: 'Zvyšuje odolnost proti otravám pavouků a krvácivým ranám vlků.',
    iconKey: 'flask',
  },
  // Utility
  {
    id: 'merchant',
    name: 'Obchodník',
    category: 'utility',
    maxRank: 5,
    effectShort: '4 % lepší nákup i prodej',
    description: 'Snižuje přirážku obchodníků a zvyšuje výkupní cenu tvé kořisti.',
    iconKey: 'coins',
  },
  {
    id: 'failure_mastery',
    name: 'Mistrovství neúspěchu',
    category: 'utility',
    maxRank: 5,
    effectShort: '-20 % ztráty XP po smrti',
    description: 'V základu se při smrti ztrácí 30 % XP aktuální úrovně. Na 5. stupni neztrácíš nic!',
    iconKey: 'star',
  },
  {
    id: 'quick_learner',
    name: 'Rychlý žák',
    category: 'utility',
    maxRank: 5,
    effectShort: '+8 % XP z boje i úkolů',
    description: 'Zrychluje postup úrovněmi postavy i specializace třídy.',
    iconKey: 'book',
  },
  {
    id: 'treasure_hunter',
    name: 'Hledač pokladů',
    category: 'utility',
    maxRank: 5,
    effectShort: '+10 % zlata · +12 % drop list',
    description: 'Zvyšuje nalezené zlato i šance na vzácné předměty v drop tabulkách.',
    iconKey: 'gem',
  },
];

export const FACTION_DEFS: FactionDef[] = [
  {
    id: 'sanctuary_militia',
    name: 'Milice Útočiště',
    color: '#60a5fa',
    description: 'Obránci hradeb, hradu a okolních cest kolem města.',
    perkHint: 'Otevírá pocty a úkoly městské stráže.',
  },
  {
    id: 'merchant_guild',
    name: 'Cech kupců',
    color: '#fbbf24',
    description: 'Obchodníci a karavany zajišťující výbavu, elixíry a vzácné mapy.',
    perkHint: 'Vyšší reputace přináší trvalou slevu na nákup i lepší výkup!',
  },
  {
    id: 'forest_wardens',
    name: 'Strážci hvozdu',
    color: '#4ade80',
    description: 'Hraničáři a bylinkářky chránící rovnováhu Šeptajícího hvozdu.',
    perkHint: 'Uznání z lovů nestvůr a čištění doupat.',
  },
  {
    id: 'chroniclers',
    name: 'Řád kronikářů',
    color: '#c084fc',
    description: 'Učenci zkoumající runové obelisky, staré ruiny a tajemství Citadely.',
    perkHint: 'Odměňuje hledání lore textů a porážku prastarých bossů.',
  },
];

/**
 * Authentic Andor's Trail-style per-monster DropLists.
 * Every entry rolls independently at kill time.
 */
export const MONSTER_DROPLISTS: Record<EnemyKind, DropListEntry[]> = {
  caterpillar: [
    { itemDefId: 'mat_silk', chance: 0.72, minQty: 1, maxQty: 2 },
    { itemDefId: 'mat_herb', chance: 0.35, minQty: 1, maxQty: 2 },
    { itemDefId: 'at_antidote', chance: 0.14, minQty: 1, maxQty: 1 },
    { itemDefId: 'silk_traveler_cloak', chance: 0.08, minQty: 1, maxQty: 1, isRare: true },
  ],
  wild_boar: [
    { itemDefId: 'mat_leather', chance: 0.7, minQty: 1, maxQty: 3 },
    { itemDefId: 'at_bandage', chance: 0.2, minQty: 1, maxQty: 1 },
    { itemDefId: 'boarhide_vest', chance: 0.09, minQty: 1, maxQty: 1, isRare: true },
  ],
  moss_beetle: [
    { itemDefId: 'mat_chitin', chance: 0.74, minQty: 1, maxQty: 2 },
    { itemDefId: 'mat_iron', chance: 0.28, minQty: 1, maxQty: 2 },
    { itemDefId: 'chitin_gauntlets', chance: 0.07, minQty: 1, maxQty: 1, isRare: true },
    { itemDefId: 'chitin_breastplate', chance: 0.045, minQty: 1, maxQty: 1, isRare: true },
  ],
  crystal_slime: [
    { itemDefId: 'mat_crystal', chance: 0.45, minQty: 1, maxQty: 2 },
    { itemDefId: 'mat_mushroom', chance: 0.5, minQty: 1, maxQty: 2 },
    { itemDefId: 'mana_potion_small', chance: 0.35, minQty: 1, maxQty: 2 },
    { itemDefId: 'lumeria_acolyte_robe', chance: 0.06, minQty: 1, maxQty: 1, isRare: true },
  ],
  wolf: [
    { itemDefId: 'mat_leather', chance: 0.45, minQty: 1, maxQty: 2 },
    { itemDefId: 'at_bandage', chance: 0.14, minQty: 1, maxQty: 1 },
    { itemDefId: 'hp_potion_small', chance: 0.16, minQty: 1, maxQty: 1 },
    { itemDefId: 'wanderer_boots', chance: 0.04, minQty: 1, maxQty: 1, isRare: true },
  ],
  goblin: [
    { itemDefId: 'mat_iron', chance: 0.3, minQty: 1, maxQty: 2 },
    { itemDefId: 'hp_potion_small', chance: 0.22, minQty: 1, maxQty: 1 },
    { itemDefId: 'at_antidote', chance: 0.14, minQty: 1, maxQty: 1 },
    { itemDefId: 'at_blackwater_brew', chance: 0.06, minQty: 1, maxQty: 1, isRare: true },
    { itemDefId: 'forest_axe', chance: 0.05, minQty: 1, maxQty: 1, isRare: true },
  ],
  bandit: [
    { itemDefId: 'mat_leather', chance: 0.42, minQty: 1, maxQty: 2 },
    { itemDefId: 'at_bandage', chance: 0.24, minQty: 1, maxQty: 2 },
    { itemDefId: 'hp_potion_small', chance: 0.22, minQty: 1, maxQty: 1 },
    { itemDefId: 'chainmail_hauberk', chance: 0.06, minQty: 1, maxQty: 1, isRare: true },
    { itemDefId: 'brigandine_coat', chance: 0.055, minQty: 1, maxQty: 1, isRare: true },
  ],
  skeleton: [
    { itemDefId: 'mat_iron', chance: 0.38, minQty: 1, maxQty: 3 },
    { itemDefId: 'at_bandage', chance: 0.18, minQty: 1, maxQty: 2 },
    { itemDefId: 'at_clarity_tonic', chance: 0.11, minQty: 1, maxQty: 1 },
    { itemDefId: 'iron_helm', chance: 0.06, minQty: 1, maxQty: 1, isRare: true },
    { itemDefId: 'ring_of_ember', chance: 0.03, minQty: 1, maxQty: 1, isRare: true },
  ],
  wraith: [
    { itemDefId: 'mat_crystal', chance: 0.26, minQty: 1, maxQty: 2 },
    { itemDefId: 'at_clarity_tonic', chance: 0.24, minQty: 1, maxQty: 1 },
    { itemDefId: 'mana_potion_small', chance: 0.28, minQty: 1, maxQty: 1 },
    { itemDefId: 'wraithweave_shroud', chance: 0.05, minQty: 1, maxQty: 1, isRare: true },
    { itemDefId: 'silk_hood', chance: 0.06, minQty: 1, maxQty: 1, isRare: true },
  ],
  spider: [
    { itemDefId: 'mat_mushroom', chance: 0.4, minQty: 1, maxQty: 2 },
    { itemDefId: 'at_antidote', chance: 0.28, minQty: 1, maxQty: 2 },
    { itemDefId: 'mat_crystal', chance: 0.14, minQty: 1, maxQty: 1 },
    { itemDefId: 'windstrider_boots', chance: 0.04, minQty: 1, maxQty: 1, isRare: true },
  ],
  cave_bat: [
    { itemDefId: 'mat_leather', chance: 0.42, minQty: 1, maxQty: 2 },
    { itemDefId: 'mat_mushroom', chance: 0.36, minQty: 1, maxQty: 2 },
    { itemDefId: 'at_bandage', chance: 0.2, minQty: 1, maxQty: 1 },
    { itemDefId: 'chitin_scale_armor', chance: 0.045, minQty: 1, maxQty: 1, isRare: true },
    { itemDefId: 'silk_hood', chance: 0.06, minQty: 1, maxQty: 1, isRare: true },
  ],
  lava_imp: [
    { itemDefId: 'mat_mithril', chance: 0.34, minQty: 1, maxQty: 2 },
    { itemDefId: 'mat_crystal', chance: 0.32, minQty: 1, maxQty: 2 },
    { itemDefId: 'elixir_fury', chance: 0.2, minQty: 1, maxQty: 1 },
    { itemDefId: 'ash_pyromancer_mantle', chance: 0.035, minQty: 1, maxQty: 1, isRare: true },
    { itemDefId: 'royal_greaves', chance: 0.045, minQty: 1, maxQty: 1, isRare: true },
  ],
  dark_knight: [
    { itemDefId: 'mat_mithril', chance: 0.32, minQty: 1, maxQty: 2 },
    { itemDefId: 'at_berserk_draught', chance: 0.12, minQty: 1, maxQty: 1, isRare: true },
    { itemDefId: 'hp_potion_large', chance: 0.24, minQty: 1, maxQty: 1 },
    { itemDefId: 'royal_greathelm', chance: 0.045, minQty: 1, maxQty: 1, isRare: true },
    { itemDefId: 'crystal_gauntlets', chance: 0.05, minQty: 1, maxQty: 1, isRare: true },
    { itemDefId: 'obsidian_plate', chance: 0.025, minQty: 1, maxQty: 1, isRare: true },
    { itemDefId: 'bloodsteel_juggernaut', chance: 0.02, minQty: 1, maxQty: 1, isRare: true },
  ],
  boss_treant: [
    { itemDefId: 'mat_wood', chance: 0.9, minQty: 4, maxQty: 6 },
    { itemDefId: 'at_antidote', chance: 0.75, minQty: 2, maxQty: 3 },
    { itemDefId: 'at_bandage', chance: 0.75, minQty: 2, maxQty: 3 },
    { itemDefId: 'warden_helm', chance: 0.35, minQty: 1, maxQty: 1, isRare: true },
  ],
  boss_golem: [
    { itemDefId: 'mat_mithril', chance: 0.9, minQty: 3, maxQty: 5 },
    { itemDefId: 'mat_crystal', chance: 0.85, minQty: 3, maxQty: 5 },
    { itemDefId: 'at_clarity_tonic', chance: 0.7, minQty: 2, maxQty: 3 },
    { itemDefId: 'at_berserk_draught', chance: 0.45, minQty: 1, maxQty: 2, isRare: true },
    { itemDefId: 'crown_of_caverns', chance: 0.4, minQty: 1, maxQty: 1, isRare: true },
  ],
  boss_malakor: [
    { itemDefId: 'citadel_amulet', chance: 0.75, minQty: 1, maxQty: 1, isRare: true },
    { itemDefId: 'ring_of_eternity', chance: 0.65, minQty: 1, maxQty: 1, isRare: true },
    { itemDefId: 'at_berserk_draught', chance: 0.9, minQty: 2, maxQty: 3 },
    { itemDefId: 'mat_crystal', chance: 1.0, minQty: 5, maxQty: 8 },
  ],
  royal_guard: [
    { itemDefId: 'mat_iron', chance: 0.65, minQty: 2, maxQty: 4 },
    { itemDefId: 'mat_stone', chance: 0.45, minQty: 2, maxQty: 4 },
    { itemDefId: 'hp_potion_large', chance: 0.3, minQty: 1, maxQty: 2 },
    { itemDefId: 'royal_vesper_plate', chance: 0.06, minQty: 1, maxQty: 1, isRare: true },
  ],
  royal_crossbowman: [
    { itemDefId: 'mat_wood', chance: 0.65, minQty: 2, maxQty: 4 },
    { itemDefId: 'mat_iron', chance: 0.4, minQty: 1, maxQty: 3 },
    { itemDefId: 'hp_potion_large', chance: 0.25, minQty: 1, maxQty: 1 },
  ],
  sun_paladin: [
    { itemDefId: 'mat_mithril', chance: 0.6, minQty: 2, maxQty: 4 },
    { itemDefId: 'mat_crystal', chance: 0.5, minQty: 1, maxQty: 3 },
    { itemDefId: 'aurelius_sovereign_plate', chance: 0.08, minQty: 1, maxQty: 1, isRare: true },
  ],
  boss_aurelius: [
    { itemDefId: 'aurelius_sun_crown', chance: 1.0, minQty: 1, maxQty: 1, isRare: true },
    { itemDefId: 'aurelius_sovereign_plate', chance: 1.0, minQty: 1, maxQty: 1, isRare: true },
    { itemDefId: 'mat_crystal', chance: 1.0, minQty: 8, maxQty: 14 },
    { itemDefId: 'mat_mithril', chance: 1.0, minQty: 8, maxQty: 14 },
  ],
  boss_aldemar: [
    { itemDefId: 'aldemar_lion_crown', chance: 1.0, minQty: 1, maxQty: 1, isRare: true },
    { itemDefId: 'aldemar_sovereign_aegis', chance: 1.0, minQty: 1, maxQty: 1, isRare: true },
    { itemDefId: 'mat_crystal', chance: 1.0, minQty: 8, maxQty: 14 },
    { itemDefId: 'mat_mithril', chance: 1.0, minQty: 8, maxQty: 14 },
  ],
  ...EXPANDED_MONSTER_DROPLISTS,
};

export const REALMS: RealmDef[] = [
  {
    worldIndex: 0,
    name: 'Království Přítmí',
    subtitle: 'Útočiště, Hvozd, Staré ruiny & Citadela',
    recommendedLevel: 'Úr. 1–12',
    themeColor: '#fde68a',
    enemyScale: 1.0,
    lootTierBonus: 0,
    skyTint: 'rgba(6, 10, 18, 0.0)',
    description: 'První svět s opevněným městem Útočiště, opuštěnými budovami, horskými jeskyněmi a trůnem Malakora.',
  },
  {
    worldIndex: 1,
    name: 'Popelavé pohoří',
    subtitle: 'Těžší dimenze (5× silnější království i nepřátelé) · Odemkne se dobytím 1. světa',
    recommendedLevel: 'Úr. 50–85',
    themeColor: '#fb923c',
    enemyScale: 5.0,
    lootTierBonus: 2,
    skyTint: 'rgba(65, 22, 8, 0.22)',
    description: 'Druhý svět se otevírá po sjednocení všech království v 1. světě. Zdejší království, posádky i monstra jsou 5× silnější a stráží legendární poklady.',
  },
  {
    worldIndex: 2,
    name: 'Říše Krvavého měsíce',
    subtitle: 'Extrémní dimenze (10× silnější království i nepřátelé) · Odemkne se dobytím 2. světa',
    recommendedLevel: 'Úr. 85+',
    themeColor: '#f43f5e',
    enemyScale: 10.0,
    lootTierBonus: 4,
    skyTint: 'rgba(68, 8, 28, 0.28)',
    description: 'Nejtěžší svět Přítmí odemčený po ovládnutí 2. světa. Každé království, hradba i boss disponují 10× silou a mýtickými odměnami.',
  },
];

export const KNIGHT_DEFS: KnightDef[] = [
  {
    id: 'knight_aldous',
    name: 'Sir Aldous',
    roleLabel: 'Železný štít (Obránce)',
    spriteKey: 'iron_knight',
    heroClass: 'warrior',
    hireCost: 140,
    dmgMult: 0.72,
    maxHpBase: 260,
    description: 'Zkušený rytíř staré gardy. Vyráží přímo před nepřátele a drží linii štítem.',
    perkText: '+Silná obrana · Široký zásah mečem',
    accentColor: '#60a5fa',
  },
  {
    id: 'knight_elena',
    name: 'Sestra Elena',
    roleLabel: 'Paladin světla (Léčitelka)',
    spriteKey: 'paladin',
    heroClass: 'warrior',
    hireCost: 210,
    dmgMult: 0.58,
    maxHpBase: 230,
    description: 'Světlo Útočiště v plátové zbroji. Pravidelně léčí tebe i ostatní spolubojovníky.',
    perkText: 'Léčivá aura (+12 % HP každých 7 s)',
    accentColor: '#fde047',
  },
  {
    id: 'knight_bronek',
    name: 'Hraničář Bronek',
    roleLabel: 'Ostrostřelec (Kuše)',
    spriteKey: 'ranger',
    heroClass: 'archer',
    hireCost: 175,
    dmgMult: 0.85,
    maxHpBase: 190,
    description: 'Tichý lovec z Mlžného brodu. Zasypává bosse i mini-bosse přesnými šipkami z dálky.',
    perkText: 'Rychlá palba · Vysoké poškození z dálky',
    accentColor: '#4ade80',
  },
  {
    id: 'knight_orion',
    name: 'Mág Orion',
    roleLabel: 'Runový mág (Arkánní)',
    spriteKey: 'battle_mage',
    heroClass: 'mage',
    hireCost: 260,
    dmgMult: 1.02,
    maxHpBase: 175,
    description: 'Učenec z městské knihovny. Sesílá mrazivé runové střely zpomalující nepřátele.',
    perkText: 'Zpomalení nepřátel · Nejsilnější kouzla',
    accentColor: '#38bdf8',
  },
];

export const RARITY_META: Record<
  Rarity,
  { label: string; color: string; border: string; bg: string; mult: number; dropWeight: number }
> = {
  common: {
    label: 'Běžné',
    color: '#cbd5e1',
    border: '#475569',
    bg: 'rgba(51, 65, 85, 0.45)',
    mult: 1.0,
    dropWeight: 48,
  },
  uncommon: {
    label: 'Neobvyklé',
    color: '#4ade80',
    border: '#16a34a',
    bg: 'rgba(22, 101, 52, 0.35)',
    mult: 1.25,
    dropWeight: 26,
  },
  rare: {
    label: 'Vzácné',
    color: '#60a5fa',
    border: '#2563eb',
    bg: 'rgba(30, 64, 175, 0.35)',
    mult: 1.55,
    dropWeight: 14,
  },
  epic: {
    label: 'Epické',
    color: '#c084fc',
    border: '#9333ea',
    bg: 'rgba(107, 33, 168, 0.38)',
    mult: 1.95,
    dropWeight: 7.5,
  },
  legendary: {
    label: 'Legendární',
    color: '#fbbf24',
    border: '#d97706',
    bg: 'rgba(146, 64, 14, 0.42)',
    mult: 2.45,
    dropWeight: 3.5,
  },
  unique: {
    label: 'Unikátní',
    color: '#fb7185',
    border: '#e11d48',
    bg: 'rgba(159, 18, 57, 0.45)',
    mult: 2.9,
    dropWeight: 1.0,
  },
};

export const SLOT_LABELS: Record<EquipSlot, string> = {
  weapon: 'Zbraň',
  helmet: 'Přilba',
  armor: 'Brnění',
  gloves: 'Rukavice',
  boots: 'Boty',
  ring: 'Prsten',
  amulet: 'Amulet',
};

export const BIOME_META: Record<
  BiomeId,
  { name: string; levelRange: string; danger: string; tint: string; ambientAlpha: number; description: string }
> = {
  sanctuary: {
    name: 'Útočiště',
    levelRange: 'Bezpečná zóna',
    danger: 'Klid',
    tint: '#1e293b',
    ambientAlpha: 0.06,
    description: 'Opevněná vesnice posledních přeživších. Najdeš zde kovárnu, alchymistku, obchodníka i svatyni tříd.',
  },
  forest: {
    name: 'Šeptající hvozd',
    levelRange: 'Úr. 1–4',
    danger: 'Nízké',
    tint: '#0c1f17',
    ambientAlpha: 0.11,
    description: 'Temný prastarý les zamořený stínovými vlky a gobliny. Na severozápadě číhá Prokletý Ent.',
  },
  ruins: {
    name: 'Staré ruiny',
    levelRange: 'Úr. 4–7',
    danger: 'Střední',
    tint: '#191d24',
    ambientAlpha: 0.40,
    description: 'Rozpadlá pevnost starého království. V kamenných chodbách bloudí kostlivci a prokletí rytíři.',
  },
  caverns: {
    name: 'Křišťálové jeskyně',
    levelRange: 'Úr. 7–10',
    danger: 'Vysoké',
    tint: '#1c102b',
    ambientAlpha: 0.46,
    description: 'Podzemní sluje osvětlené magickými krystaly. Stráží je obří pavouci a Obsidiánový Golem.',
  },
  citadel: {
    name: 'Citadela Přítmí',
    levelRange: 'Úr. 10+',
    danger: 'Extrémní',
    tint: '#240c10',
    ambientAlpha: 0.50,
    description: 'Srdce temnoty z černého obsidiánu a žhavých trhlin. Na trůně čeká samotný Pán zla Malakor.',
  },
};

export const HERO_CLASSES: Record<HeroClassId, HeroClassDef> = {
  warrior: {
    id: 'warrior',
    name: 'Bojovník',
    subtitle: 'Mistr meče a těžké zbroje',
    description: 'Odolný válečník pro boj zblízka s vysokou silou, velkým počtem životů a pevnou obranou.',
    playstyle: 'Boj zblízka · Těžká zbroj · Plošné seky',
    allowedArmor: ['light', 'medium', 'heavy'],
    allowedWeapons: ['sword', 'axe'],
    baseStats: {
      maxHp: 170,
      maxMana: 65,
      str: 18,
      mag: 4,
      dmg: 20,
      dmgMin: 16,
      dmgMax: 24,
      hitChance: 82,
      blockChance: 16,
      damageResistance: 5,
      critChance: 9,
      critDamage: 1.55,
      defense: 14,
      attackSpeed: 1.35,
      moveSpeed: 158,
      hpRegen: 2.4,
      manaRegen: 3.5,
      lifesteal: 0,
      xpBonus: 0,
    },
    perLevelStats: {
      maxHp: 22,
      maxMana: 5,
      str: 3,
      dmg: 3,
      defense: 2,
      hpRegen: 0.3,
    },
    skill1: {
      id: 'warrior_whirlwind',
      name: 'Kruhové seknutí',
      description: 'Roztočí čepel kolem sebe a zasáhne všechny nepřátele v okolí za 210 % poškození.',
      manaCost: 20,
      cooldown: 4.5,
      iconIndex: 2,
      hotkey: 'Q',
    },
    skill2: {
      id: 'warrior_charge',
      name: 'Štítový náraz',
      description: 'Rychlý výpad vpřed s krátkou nezranitelností, odražením nepřátel a posílením obrany.',
      manaCost: 15,
      cooldown: 5.5,
      iconIndex: 18,
      hotkey: 'E',
    },
    starterWeaponId: 'iron_sword',
    starterArmorId: 'iron_cuirass',
  },
  mage: {
    id: 'mage',
    name: 'Mág',
    subtitle: 'Vládce arkánní magie',
    description: 'Kouzelník sesílající ničivá plošná kouzla na dálku. Má obrovskou manu, ale křehčí obranu.',
    playstyle: 'Kouzla na dálku · Plošné výbuchy · Vysoká mana',
    allowedArmor: ['light', 'medium'],
    allowedWeapons: ['staff', 'relic'],
    baseStats: {
      maxHp: 115,
      maxMana: 145,
      str: 5,
      mag: 22,
      dmg: 22,
      dmgMin: 17,
      dmgMax: 27,
      hitChance: 86,
      blockChance: 8,
      damageResistance: 2,
      critChance: 12,
      critDamage: 1.65,
      defense: 6,
      attackSpeed: 1.45,
      moveSpeed: 168,
      hpRegen: 1.4,
      manaRegen: 8.5,
      lifesteal: 0,
      xpBonus: 0,
    },
    perLevelStats: {
      maxHp: 13,
      maxMana: 16,
      mag: 4,
      dmg: 3,
      defense: 1,
      manaRegen: 0.7,
    },
    skill1: {
      id: 'mage_fireball',
      name: 'Ohnivá koule',
      description: 'Vystřelí výbušnou arkánní kouli, která při dopadu způsobí 250 % magického poškození v oblasti.',
      manaCost: 26,
      cooldown: 3.8,
      iconIndex: 8,
      hotkey: 'Q',
    },
    skill2: {
      id: 'mage_frostnova',
      name: 'Mrazivá nova',
      description: 'Uvolní ledovou vlnu, která zraní a zpomalí okolní nepřátele a bleskově posune mága vzad.',
      manaCost: 22,
      cooldown: 6.0,
      iconIndex: 32,
      hotkey: 'E',
    },
    starterWeaponId: 'apprentice_staff',
    starterArmorId: 'mystic_robe',
  },
  archer: {
    id: 'archer',
    name: 'Lukostřelec',
    subtitle: 'Rychlý lovec ze stínů',
    description: 'Obratný střelec s bleskovou rychlostí útoku, smrtící šancí na kritický zásah a svižným pohybem.',
    playstyle: 'Rychlá střelba · Kritické zásahy · Vysoká mobilita',
    allowedArmor: ['light', 'medium'],
    allowedWeapons: ['bow', 'crossbow'],
    baseStats: {
      maxHp: 135,
      maxMana: 90,
      str: 13,
      mag: 7,
      dmg: 18,
      dmgMin: 14,
      dmgMax: 22,
      hitChance: 88,
      blockChance: 12,
      damageResistance: 3,
      critChance: 22,
      critDamage: 1.85,
      defense: 9,
      attackSpeed: 2.05,
      moveSpeed: 184,
      hpRegen: 1.8,
      manaRegen: 5.5,
      lifesteal: 0,
      xpBonus: 0,
    },
    perLevelStats: {
      maxHp: 16,
      maxMana: 8,
      str: 2,
      dmg: 3,
      critChance: 1,
      defense: 1,
    },
    skill1: {
      id: 'archer_volley',
      name: 'Salva šípů',
      description: 'Vypálí vějíř 5 průrazných šípů, každý způsobí 115 % poškození s vysokou šancí na kritický zásah.',
      manaCost: 22,
      cooldown: 4.0,
      iconIndex: 6,
      hotkey: 'Q',
    },
    skill2: {
      id: 'archer_roll',
      name: 'Úskok stínu',
      description: 'Rychlý kotoul s nezranitelností, který na 4 s zvýší rychlost pohybu a poškození o 25 %.',
      manaCost: 14,
      cooldown: 4.2,
      iconIndex: 17,
      hotkey: 'E',
    },
    starterWeaponId: 'hunter_bow',
    starterArmorId: 'leather_tunic',
  },
};

export const SKILL_TREES: Record<HeroClassId, SkillNode[]> = {
  warrior: [
    {
      id: 'w_might',
      classId: 'warrior',
      name: 'Železná síla',
      description: 'Zvyšuje Sílu o +5 a základní DMG o +6 za každou úroveň.',
      tier: 1,
      kind: 'passive',
      maxRank: 3,
      iconIndex: 0,
      statPerRank: { str: 5, dmg: 6 },
    },
    {
      id: 'w_fortress',
      classId: 'warrior',
      name: 'Živá pevnost',
      description: 'Zvyšuje maximální HP o +35 a Obranu o +4 za úroveň.',
      tier: 1,
      kind: 'defense',
      maxRank: 3,
      iconIndex: 18,
      statPerRank: { hp: 35, defense: 4 },
    },
    {
      id: 'w_cleave',
      classId: 'warrior',
      name: 'Široký rozmach',
      description: 'Rozšiřuje dosah základního útoku a Kruhového seknutí a zvyšuje rychlost útoku o +12 %.',
      tier: 2,
      kind: 'attack_mod',
      maxRank: 2,
      requires: 'w_might',
      iconIndex: 2,
      statPerRank: { attackSpeed: 0.16, dmg: 5 },
    },
    {
      id: 'w_bloodlust',
      classId: 'warrior',
      name: 'Krvavá výdrž',
      description: 'Obnovuje HP v boji (+2.5 HP/s regenerace a +4 % vysávání životů z útoků).',
      tier: 2,
      kind: 'defense',
      maxRank: 2,
      requires: 'w_fortress',
      iconIndex: 21,
      statPerRank: { hpRegen: 2.5, hp: 25 },
    },
    {
      id: 'w_warlord',
      classId: 'warrior',
      name: 'Hněv válečníka',
      description: 'Mistrovská specializace: +10 % Crit Chance, +35 % Crit Damage a +16 DMG.',
      tier: 3,
      kind: 'ultimate',
      maxRank: 2,
      requires: 'w_cleave',
      iconIndex: 1,
      statPerRank: { critChance: 10, critDamage: 0.35, dmg: 16 },
    },
    {
      id: 'w_titan',
      classId: 'warrior',
      name: 'Nezlomný titán',
      description: 'Mistrovská obrana: +90 HP, +10 Obrana a Štítový náraz dává delší ochranu.',
      tier: 3,
      kind: 'active_upgrade',
      maxRank: 2,
      requires: 'w_bloodlust',
      iconIndex: 13,
      statPerRank: { hp: 90, defense: 10 },
    },
  ],
  mage: [
    {
      id: 'm_arcane',
      classId: 'mage',
      name: 'Arkánní proud',
      description: 'Zvyšuje Magické poškození o +7 a základní DMG o +5 za úroveň.',
      tier: 1,
      kind: 'passive',
      maxRank: 3,
      iconIndex: 8,
      statPerRank: { mag: 7, dmg: 5 },
    },
    {
      id: 'm_well',
      classId: 'mage',
      name: 'Studna many',
      description: 'Zvyšuje maximální Manu o +35 a regeneraci many o +2.5/s za úroveň.',
      tier: 1,
      kind: 'passive',
      maxRank: 3,
      iconIndex: 22,
      statPerRank: { mana: 35, manaRegen: 2.5 },
    },
    {
      id: 'm_pyro',
      classId: 'mage',
      name: 'Žhavé jádro',
      description: 'Zvyšuje výbušnost Ohnivé koule, +6 % Crit Chance a +10 Magického poškození.',
      tier: 2,
      kind: 'active_upgrade',
      maxRank: 2,
      requires: 'm_arcane',
      iconIndex: 1,
      statPerRank: { mag: 10, critChance: 6 },
    },
    {
      id: 'm_barrier',
      classId: 'mage',
      name: 'Magická bariéra',
      description: 'Posiluje přežití mága o +30 HP, +5 Obrany a silnější Mrazivou novu.',
      tier: 2,
      kind: 'defense',
      maxRank: 2,
      requires: 'm_well',
      iconIndex: 32,
      statPerRank: { hp: 30, defense: 5 },
    },
    {
      id: 'm_archmage',
      classId: 'mage',
      name: 'Mistr Přítmí',
      description: 'Základní výboje jsou rychlejší (+0.25/s), +18 Magického poškození a +40 % Crit DMG.',
      tier: 3,
      kind: 'ultimate',
      maxRank: 2,
      requires: 'm_pyro',
      iconIndex: 25,
      statPerRank: { mag: 18, attackSpeed: 0.25, critDamage: 0.4 },
    },
    {
      id: 'm_echo',
      classId: 'mage',
      name: 'Nekonečný pramen',
      description: '+65 Mana, +4 Mana/s a kouzla častěji vracejí část spotřebované energie.',
      tier: 3,
      kind: 'active_upgrade',
      maxRank: 2,
      requires: 'm_barrier',
      iconIndex: 20,
      statPerRank: { mana: 65, manaRegen: 4, hp: 35 },
    },
  ],
  archer: [
    {
      id: 'a_precision',
      classId: 'archer',
      name: 'Orlí oko',
      description: 'Zvyšuje šanci na kritický zásah o +6 % a Crit Damage o +20 % za úroveň.',
      tier: 1,
      kind: 'passive',
      maxRank: 3,
      iconIndex: 6,
      statPerRank: { critChance: 6, critDamage: 0.2 },
    },
    {
      id: 'a_wind',
      classId: 'archer',
      name: 'Krok větru',
      description: 'Zvyšuje rychlost pohybu o +14 a rychlost útoku o +0.18/s za úroveň.',
      tier: 1,
      kind: 'passive',
      maxRank: 3,
      iconIndex: 17,
      statPerRank: { moveSpeed: 14, attackSpeed: 0.18 },
    },
    {
      id: 'a_pierce',
      classId: 'archer',
      name: 'Průrazné hroty',
      description: 'Šípy projdou více cíli a přidávají +8 DMG a +4 Síly za úroveň.',
      tier: 2,
      kind: 'attack_mod',
      maxRank: 2,
      requires: 'a_precision',
      iconIndex: 11,
      statPerRank: { dmg: 8, str: 4 },
    },
    {
      id: 'a_evasion',
      classId: 'archer',
      name: 'Stínový plášť',
      description: 'Zvyšuje odolnost (+32 HP, +4 Obrana) a prodlužuje efekt Úskoku stínu.',
      tier: 2,
      kind: 'defense',
      maxRank: 2,
      requires: 'a_wind',
      iconIndex: 14,
      statPerRank: { hp: 32, defense: 4 },
    },
    {
      id: 'a_deadeye',
      classId: 'archer',
      name: 'Smrtící salva',
      description: 'Salva šípů vystřelí 7 šípů, +14 DMG, +8 % Crit Chance a +35 % Crit DMG.',
      tier: 3,
      kind: 'ultimate',
      maxRank: 2,
      requires: 'a_pierce',
      iconIndex: 7,
      statPerRank: { dmg: 14, critChance: 8, critDamage: 0.35 },
    },
    {
      id: 'a_hunter',
      classId: 'archer',
      name: 'Lovec příšer',
      description: '+0.30/s Attack Speed, +20 Move Speed a +45 HP pro neúnavné pronásledování.',
      tier: 3,
      kind: 'active_upgrade',
      maxRank: 2,
      requires: 'a_evasion',
      iconIndex: 10,
      statPerRank: { attackSpeed: 0.3, moveSpeed: 20, hp: 45 },
    },
  ],
};

// Icon index mapping corresponds directly to 6x6 generated sheet `pritmi_weapons_armor_icons`
// Row 0: 0=Steel Sword, 1=Flame Greatsword, 2=Battleaxe, 3=War Hammer, 4=Spiked Mace, 5=Shadow Dagger
// Row 1: 6=Hunter Bow, 7=Heavy Crossbow, 8=Arcane Staff, 9=Shadow Wand, 10=Shortbow, 11=Quiver
// Row 2: 12=Iron Helmet, 13=Plate Armor, 14=Leather Tunic, 15=Wood Shield, 16=Gauntlets, 17=Boots
// Row 3: 18=Kite Shield, 19=Gold Rings, 20=Ruby Amulet, 21=HP Potion, 22=Mana Potion, 23=Gold Charm
// Row 4: 24=Iron Ore, 25=Purple Crystal, 26=Glow Herb, 27=Wood Log, 28=Leather Hide, 29=Gold Coins
// Row 5: 30=Chest, 31=Quest Scroll, 32=Arcane Tome, 33=Iron Key, 34=Ruby Pouch, 35=Cursed Skull

export const ITEMS: Record<string, ItemDef> = {
  // === NEW 16 OP / LEGENDARY / UNIQUE ITEMS (pritmi_op_items 4x4 grid, iconIndex 100..115) ===
  op_storm_greatsword: {
    id: 'op_storm_greatsword',
    name: 'Hromová čepel Bouře',
    description: 'Legendární obouruční meč nabitý energií blesků z Popelavého pohoří.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'sword',
    rarity: 'legendary',
    iconIndex: 100,
    stats: { dmg: 52, str: 14, critChance: 10, critDamage: 0.35, attackSpeed: 0.12 },
    uniqueEffect: 'chain_bolt',
    uniqueEffectText: 'Kritické zásahy sesílají řetězový blesk na okolní nepřátele.',
    value: 920,
  },
  op_demon_blade: {
    id: 'op_demon_blade',
    name: 'Démonický meč Krve',
    description: 'Prastará čepel ukovaná v lávovém srdci Říše Krvavého měsíce.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'sword',
    rarity: 'unique',
    iconIndex: 101,
    stats: { dmg: 68, str: 18, hp: 110, critChance: 12 },
    uniqueEffect: 'vampiric',
    uniqueEffectText: 'Léčí 12 % z každého způsobeného poškození.',
    value: 1450,
  },
  op_paladin_hammer: {
    id: 'op_paladin_hammer',
    name: 'Paladinské kladivo Úsvitu',
    description: 'Zlaté kladivo požehnané ve Svatyni Útočiště. Drtí nemrtvé i démony.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'axe',
    rarity: 'legendary',
    iconIndex: 102,
    stats: { dmg: 56, str: 15, defense: 12, hp: 140, hpRegen: 4 },
    uniqueEffect: 'dusk_wrath',
    uniqueEffectText: '+30 % poškození bossům a mini-bossům.',
    value: 1120,
  },
  op_void_staff: {
    id: 'op_void_staff',
    name: 'Hůl Prázdnoty',
    description: 'Temný krystalový artefakt, který vysává manu ze stínů.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'staff',
    rarity: 'unique',
    iconIndex: 103,
    stats: { dmg: 60, mag: 24, mana: 150, manaRegen: 6, critChance: 11 },
    uniqueEffect: 'mana_surge',
    uniqueEffectText: 'Každý zásah okamžitě obnovuje manu.',
    value: 1320,
  },
  op_emerald_bow: {
    id: 'op_emerald_bow',
    name: 'Smaragdový luk Hvozdu',
    description: 'Očarovaný luk, jehož šípy zpomalují i nejrychlejší bestie.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'bow',
    rarity: 'legendary',
    iconIndex: 104,
    stats: { dmg: 54, str: 11, critChance: 15, attackSpeed: 0.24, moveSpeed: 18 },
    uniqueEffect: 'frost_edge',
    uniqueEffectText: 'Zásahy zpomalují nepřátele o 35 %.',
    value: 980,
  },
  op_gilded_shield: {
    id: 'op_gilded_shield',
    name: 'Zlatý věžový štít',
    description: 'Královský štít se znakem lva — téměř neproniknutelná ochrana.',
    category: 'equipment',
    slot: 'gloves',
    rarity: 'epic',
    iconIndex: 105,
    stats: { defense: 22, hp: 160, str: 6, hpRegen: 3 },
    value: 680,
  },
  op_blood_crown: {
    id: 'op_blood_crown',
    name: 'Koruna Krvavého měsíce',
    description: 'Symbol nejvyšší moci ze třetího světa Přítmí.',
    category: 'equipment',
    slot: 'helmet',
    rarity: 'unique',
    iconIndex: 106,
    stats: { hp: 180, mana: 100, str: 12, mag: 12, critChance: 10, defense: 18 },
    value: 1280,
  },
  op_dragon_armor: {
    id: 'op_dragon_armor',
    name: 'Dračí obsidiánová zbroj',
    description: 'Těžký pancíř vykovaný ze šupin ohnivých draků.',
    category: 'equipment',
    slot: 'armor',
    rarity: 'unique',
    iconIndex: 107,
    stats: { defense: 38, hp: 320, str: 10, hpRegen: 5 },
    value: 1380,
  },
  op_shadow_cloak: {
    id: 'op_shadow_cloak',
    name: 'Plášť Stínového vraha',
    description: 'Umožňuje pohybovat se rychle jako stín a zasahovat slabá místa.',
    category: 'equipment',
    slot: 'boots',
    rarity: 'legendary',
    iconIndex: 108,
    stats: { moveSpeed: 38, critChance: 12, critDamage: 0.3, defense: 14 },
    value: 840,
  },
  op_rune_ring: {
    id: 'op_rune_ring',
    name: 'Runový prsten Miliardy',
    description: 'Zářivý tyrkysový prsten posilující tělo i mysl nositele.',
    category: 'equipment',
    slot: 'ring',
    rarity: 'unique',
    iconIndex: 109,
    stats: { dmg: 22, hp: 120, mana: 120, critChance: 8, manaRegen: 5 },
    value: 980,
  },
  op_phoenix_amulet: {
    id: 'op_phoenix_amulet',
    name: 'Amulet Fénixe',
    description: 'Žhavý rubínový amulet s regenerační silou bájného ptáka.',
    category: 'equipment',
    slot: 'amulet',
    rarity: 'legendary',
    iconIndex: 110,
    stats: { hp: 200, hpRegen: 8, str: 9, mag: 9, defense: 12 },
    value: 1040,
  },
  op_ancient_chalice: {
    id: 'op_ancient_chalice',
    name: 'Kalich Prastarých',
    description: 'Vzácná relikvie nalezená v zapomenutých chrámech. Lze ji výhodně prodat nebo odevzdat.',
    category: 'material',
    rarity: 'legendary',
    iconIndex: 111,
    value: 450,
    stackable: true,
  },
  op_titan_elixir: {
    id: 'op_titan_elixir',
    name: 'Elixír Titánů',
    description: 'Okamžitě obnoví 450 HP, 250 MP a silně zvýší útok na 45 s.',
    category: 'consumable',
    rarity: 'epic',
    iconIndex: 112,
    healHp: 450,
    healMana: 250,
    buffType: 'dmg',
    buffDuration: 45,
    value: 180,
    stackable: true,
  },
  op_treasure_map: {
    id: 'op_treasure_map',
    name: 'Mapa zapomenutých pokladů',
    description: 'Starý pergamen popisující tajné truhly v opuštěných budovách a jeskyních.',
    category: 'material',
    rarity: 'rare',
    iconIndex: 113,
    value: 160,
    stackable: true,
  },
  op_master_key: {
    id: 'op_master_key',
    name: 'Mistrovský klíč kobek',
    description: 'Těžký železný klíč odemykající tajné relikvie v podzemí.',
    category: 'material',
    rarity: 'epic',
    iconIndex: 114,
    value: 260,
    stackable: true,
  },
  op_portal_shard: {
    id: 'op_portal_shard',
    name: 'Úlomek Brány světů',
    description: 'Pulzující fialový krystal z hranic mezi světy. Zvyšuje reputaci a má obrovskou hodnotu.',
    category: 'material',
    rarity: 'unique',
    iconIndex: 115,
    value: 520,
    stackable: true,
  },

  // === WEAPONS: WARRIOR ===
  iron_sword: {
    id: 'iron_sword',
    name: 'Železný meč strážce',
    description: 'Spolehlivá čepel vykovaná v Útočišti.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'sword',
    allowedClasses: ['warrior'],
    rarity: 'common',
    iconIndex: 0,
    stats: { dmg: 10, str: 3 },
    value: 35,
  },
  forest_axe: {
    id: 'forest_axe',
    name: 'Sekera hlubokého hvozdu',
    description: 'Těžká bitevní sekera schopná rozdrtit kůru i zbroj.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'axe',
    allowedClasses: ['warrior'],
    rarity: 'uncommon',
    iconIndex: 2,
    stats: { dmg: 19, str: 6, critDamage: 0.15 },
    value: 95,
  },
  ruin_warhammer: {
    id: 'ruin_warhammer',
    name: 'Kladivo starých ruin',
    description: 'Drtivé válečné kladivo starobylých paladinů.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'axe',
    allowedClasses: ['warrior'],
    rarity: 'rare',
    iconIndex: 3,
    stats: { dmg: 31, str: 10, hp: 35, defense: 4 },
    value: 220,
  },
  obsidian_greataxe: {
    id: 'obsidian_greataxe',
    name: 'Obsidiánová dvoubřitá sekera',
    description: 'Vytesaná z jeskynního obsidiánu a krystalů.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'axe',
    allowedClasses: ['warrior'],
    rarity: 'epic',
    iconIndex: 4,
    stats: { dmg: 46, str: 15, critChance: 7, critDamage: 0.25 },
    value: 460,
  },
  flame_greatsword: {
    id: 'flame_greatsword',
    name: 'Žhnoucí čepel úsvitu',
    description: 'Legendární obouruční meč planoucí prastarým ohněm proti Přítmí.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'sword',
    allowedClasses: ['warrior'],
    rarity: 'legendary',
    iconIndex: 1,
    stats: { dmg: 64, str: 22, critChance: 10, critDamage: 0.35, hp: 60 },
    uniqueEffect: 'vampiric',
    uniqueEffectText: 'Vampirismus: Léčí 12 % způsobeného poškození.',
    value: 950,
  },
  malakor_blade: {
    id: 'malakor_blade',
    name: 'Zkáza Pána zla',
    description: 'Unikátní zbraň ukovaná ze samotné esence Citadely Přítmí.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'sword',
    allowedClasses: ['warrior'],
    rarity: 'unique',
    iconIndex: 1,
    stats: { dmg: 85, str: 30, critChance: 15, critDamage: 0.5, defense: 8 },
    uniqueEffect: 'dusk_wrath',
    uniqueEffectText: 'Hněv Přítmí: +30 % poškození bossům a +15 % kritický násobitel.',
    value: 1800,
  },

  // === WEAPONS: MAGE ===
  apprentice_staff: {
    id: 'apprentice_staff',
    name: 'Hůl učedníka',
    description: 'Jednoduchá dřevěná hůl s malým krystalem many.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'staff',
    allowedClasses: ['mage'],
    rarity: 'common',
    iconIndex: 9,
    stats: { dmg: 9, mag: 6, mana: 15 },
    value: 35,
  },
  moonwood_wand: {
    id: 'moonwood_wand',
    name: 'Hůlka měsíčního lesa',
    description: 'Vyřezaná z prokletého dřeva, zesiluje tok magie.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'staff',
    allowedClasses: ['mage'],
    rarity: 'uncommon',
    iconIndex: 9,
    stats: { dmg: 16, mag: 12, mana: 25, manaRegen: 1.5 },
    value: 95,
  },
  arcane_crystal_staff: {
    id: 'arcane_crystal_staff',
    name: 'Hůl křišťálového proudu',
    description: 'Nabitá krystalem ze starých ruin. Zrychluje sesílání.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'staff',
    allowedClasses: ['mage'],
    rarity: 'rare',
    iconIndex: 8,
    stats: { dmg: 26, mag: 20, mana: 45, attackSpeed: 0.15, critChance: 5 },
    value: 230,
  },
  grimoire_of_dusk: {
    id: 'grimoire_of_dusk',
    name: 'Kodex hluboké magie',
    description: 'Epický magický artefakt s prastarými zaklínadly.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'relic',
    allowedClasses: ['mage'],
    rarity: 'epic',
    iconIndex: 32,
    stats: { dmg: 40, mag: 30, mana: 70, manaRegen: 3.5, critDamage: 0.3 },
    uniqueEffect: 'mana_surge',
    uniqueEffectText: 'Příliv many: Každý zásah obnoví 4 body many.',
    value: 490,
  },
  astral_scepter: {
    id: 'astral_scepter',
    name: 'Žezlo křišťálového pána',
    description: 'Legendární hůl ukovaná z jádra Obsidiánového Golema.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'staff',
    allowedClasses: ['mage'],
    rarity: 'legendary',
    iconIndex: 8,
    stats: { dmg: 56, mag: 44, mana: 110, critChance: 12, manaRegen: 5 },
    uniqueEffect: 'chain_bolt',
    uniqueEffectText: 'Bleskový řetěz: Kritické zásahy přeskočí výbojem na dalšího nepřítele.',
    value: 980,
  },
  eye_of_malakor: {
    id: 'eye_of_malakor',
    name: 'Relikvie věčného soumraku',
    description: 'Unikátní magický artefakt tepající temným ohněm.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'relic',
    allowedClasses: ['mage'],
    rarity: 'unique',
    iconIndex: 35,
    stats: { dmg: 74, mag: 62, mana: 150, critChance: 16, critDamage: 0.5 },
    uniqueEffect: 'dusk_wrath',
    uniqueEffectText: 'Hněv Přítmí: +30 % poškození bossům a +15 % kritický násobitel.',
    value: 1850,
  },

  // === WEAPONS: ARCHER ===
  hunter_bow: {
    id: 'hunter_bow',
    name: 'Lovecký luk',
    description: 'Lehký tisový luk vhodný pro rychlou střelbu v lese.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'bow',
    allowedClasses: ['archer'],
    rarity: 'common',
    iconIndex: 10,
    stats: { dmg: 9, critChance: 4, attackSpeed: 0.1 },
    value: 35,
  },
  ranger_longbow: {
    id: 'ranger_longbow',
    name: 'Dlouhý luk hraničáře',
    description: 'Přesný a pružný luk pro lovce Šeptajícího hvozdu.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'bow',
    allowedClasses: ['archer'],
    rarity: 'uncommon',
    iconIndex: 6,
    stats: { dmg: 17, critChance: 8, critDamage: 0.15, attackSpeed: 0.18 },
    value: 95,
  },
  steel_crossbow: {
    id: 'steel_crossbow',
    name: 'Ocelová kuše strážců',
    description: 'Průrazná těžká kuše s ničivým kritickým poškozením.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'crossbow',
    allowedClasses: ['archer'],
    rarity: 'rare',
    iconIndex: 7,
    stats: { dmg: 29, str: 6, critChance: 11, critDamage: 0.3 },
    value: 230,
  },
  shadow_recurve: {
    id: 'shadow_recurve',
    name: 'Luk stínové ozvěny',
    description: 'Epický reflexní luk z jeskynního dřeva a křišťálových vláken.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'bow',
    allowedClasses: ['archer'],
    rarity: 'epic',
    iconIndex: 6,
    stats: { dmg: 43, critChance: 15, critDamage: 0.4, attackSpeed: 0.32, moveSpeed: 12 },
    uniqueEffect: 'frost_edge',
    uniqueEffectText: 'Mrazivé hroty: Šípy zpomalují zasažené nepřátele o 35 %.',
    value: 480,
  },
  storm_crossbow: {
    id: 'storm_crossbow',
    name: 'Kuše bouřného blesku',
    description: 'Legendární opakovací kuše nabíjející šipky statickou energií.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'crossbow',
    allowedClasses: ['archer'],
    rarity: 'legendary',
    iconIndex: 7,
    stats: { dmg: 60, critChance: 20, critDamage: 0.5, attackSpeed: 0.42 },
    uniqueEffect: 'chain_bolt',
    uniqueEffectText: 'Bleskový řetěz: Kritické zásahy přeskočí výbojem na dalšího nepřítele.',
    value: 960,
  },
  eclipse_bow: {
    id: 'eclipse_bow',
    name: 'Luk krvavého zatmění',
    description: 'Unikátní zbraň schopná prostřelit i obsidiánovou zbroj.',
    category: 'equipment',
    slot: 'weapon',
    weaponKind: 'bow',
    allowedClasses: ['archer'],
    rarity: 'unique',
    iconIndex: 6,
    stats: { dmg: 78, critChance: 25, critDamage: 0.65, attackSpeed: 0.5, moveSpeed: 18 },
    uniqueEffect: 'vampiric',
    uniqueEffectText: 'Vampirismus: Léčí 12 % způsobeného poškození.',
    value: 1800,
  },

  // === ARMOR & GEAR ===
  iron_cuirass: {
    id: 'iron_cuirass',
    name: 'Železný kyrys',
    description: 'Těžká plátová zbroj určená pouze pro bojovníky.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'heavy',
    allowedClasses: ['warrior'],
    rarity: 'common',
    iconIndex: 324,
    stats: { defense: 8, hp: 30 },
    value: 40,
  },
  leather_tunic: {
    id: 'leather_tunic',
    name: 'Kožená tunika lovce',
    description: 'Pružná střední zbroj pro rychlý pohyb.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'medium',
    allowedClasses: ['warrior', 'archer', 'mage'],
    rarity: 'common',
    iconIndex: 327,
    stats: { defense: 5, hp: 18, moveSpeed: 6 },
    value: 35,
  },
  mystic_robe: {
    id: 'mystic_robe',
    name: 'Plášť nočního učence',
    description: 'Lehké látkové roucho protkané vlákny many.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'light',
    allowedClasses: ['mage', 'archer', 'warrior'],
    rarity: 'common',
    iconIndex: 331,
    stats: { defense: 3, mana: 28, mag: 5, manaRegen: 1.2 },
    value: 38,
  },
  knight_plate: {
    id: 'knight_plate',
    name: 'Plátová zbroj staré gardy',
    description: 'Těžká rytířská zbroj z ruin. Mág ani lukostřelec ji neunese.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'heavy',
    allowedClasses: ['warrior'],
    rarity: 'rare',
    iconIndex: 333,
    stats: { defense: 20, hp: 95, str: 6 },
    value: 240,
  },
  shadow_jerkin: {
    id: 'shadow_jerkin',
    name: 'Kabat stínového běžce',
    description: 'Epická kožená zbroj zvyšující hbitost a kritické údery.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'medium',
    allowedClasses: ['archer', 'warrior', 'mage'],
    rarity: 'epic',
    iconIndex: 326,
    stats: { defense: 14, hp: 70, critChance: 7, moveSpeed: 15 },
    value: 410,
  },
  obsidian_plate: {
    id: 'obsidian_plate',
    name: 'Obsidiánová zbroj Přítmí',
    description: 'Legendární těžká zbroj z krystalického obsidiánu.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'heavy',
    allowedClasses: ['warrior'],
    rarity: 'legendary',
    iconIndex: 322,
    stats: { defense: 34, hp: 180, str: 12, hpRegen: 3.5 },
    value: 880,
  },
  archmage_vestment: {
    id: 'archmage_vestment',
    name: 'Roucho velmistra krystalů',
    description: 'Legendární lehké roucho zesilující arkánní sílu.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'light',
    allowedClasses: ['mage', 'archer'],
    rarity: 'legendary',
    iconIndex: 330,
    stats: { defense: 15, hp: 85, mana: 120, mag: 24, manaRegen: 4.5 },
    value: 880,
  },

  // === EXPANDED ARMOR TYPES (Heavy, Medium, Light, Helms, Gloves, Boots) ===
  chainmail_hauberk: {
    id: 'chainmail_hauberk',
    name: 'Kroužková košile strážce',
    description: 'Pružná železná kroužková zbroj vesperhradských hlídek. Tlumí sečné i bodné rány.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'heavy',
    allowedClasses: ['warrior'],
    rarity: 'uncommon',
    iconIndex: 200,
    stats: { defense: 12, hp: 48, str: 3 },
    value: 115,
  },
  chitin_breastplate: {
    id: 'chitin_breastplate',
    name: 'Chitinový kyrys z brouka',
    description: 'Těžký přírodní kyrys z plátů obřího mechového brouka. Lehčí než ocel, ale překvapivě houževnatý.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'heavy',
    allowedClasses: ['warrior'],
    rarity: 'rare',
    iconIndex: 201,
    stats: { defense: 18, hp: 82, hpRegen: 1.8, str: 4 },
    value: 260,
  },
  royal_vesper_plate: {
    id: 'royal_vesper_plate',
    name: 'Královská zbroj Vesperhradu',
    description: 'Zlacená bílá plátová zbroj královské gardy Aldemara III., ukovaná mistry ve Vesperhradu.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'heavy',
    allowedClasses: ['warrior'],
    rarity: 'epic',
    iconIndex: 202,
    stats: { defense: 27, hp: 135, str: 9, hpRegen: 2.5 },
    value: 540,
  },
  bloodsteel_juggernaut: {
    id: 'bloodsteel_juggernaut',
    name: 'Zbroj krvavé oceli',
    description: 'Unikátní hrotitá plátová zbroj nasáklá temnou krví Citadely. Každý úder v ní obnovuje sílu nositele.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'heavy',
    allowedClasses: ['warrior'],
    rarity: 'unique',
    iconIndex: 203,
    stats: { defense: 38, hp: 215, str: 15, critChance: 6, hpRegen: 4 },
    uniqueEffect: 'vampiric',
    uniqueEffectText: 'Vampirismus: Léčí 12 % způsobeného poškození.',
    value: 1450,
  },
  boarhide_vest: {
    id: 'boarhide_vest',
    name: 'Kančí kožená vesta',
    description: 'Silná kožešinová vesta ze hřbetu divokého kance. Spolehlivá střední zbroj do lesů Lumerie.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'medium',
    allowedClasses: ['warrior', 'archer', 'mage'],
    rarity: 'uncommon',
    iconIndex: 204,
    stats: { defense: 9, hp: 42, dmg: 4, moveSpeed: 8 },
    value: 105,
  },
  brigandine_coat: {
    id: 'brigandine_coat',
    name: 'Zbojnická brigantina',
    description: 'Tmavý kožený kabátec podšitý ocelovými destičkami. Oblíbený mezi zbojníky i zvědy.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'medium',
    allowedClasses: ['warrior', 'archer', 'mage'],
    rarity: 'rare',
    iconIndex: 205,
    stats: { defense: 13, hp: 60, critChance: 5, moveSpeed: 11 },
    value: 235,
  },
  chitin_scale_armor: {
    id: 'chitin_scale_armor',
    name: 'Šupinová zbroj z krunýřů',
    description: 'Epická střední zbroj sešitá z překrývajících se chitinových šupin. Neomezuje rychlost útoku.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'medium',
    allowedClasses: ['warrior', 'archer', 'mage'],
    rarity: 'epic',
    iconIndex: 206,
    stats: { defense: 19, hp: 92, critChance: 6, attackSpeed: 0.16, moveSpeed: 12 },
    value: 470,
  },
  silverford_ranger_coat: {
    id: 'silverford_ranger_coat',
    name: 'Plášť stříbrobrodského hraničáře',
    description: 'Legendární dlouhý kabát mistrů lovců ze Stříbrobrodu se stříbrným nárameníkem.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'medium',
    allowedClasses: ['archer', 'warrior'],
    rarity: 'legendary',
    iconIndex: 207,
    stats: { defense: 22, hp: 115, critChance: 11, critDamage: 0.25, moveSpeed: 20, attackSpeed: 0.18 },
    value: 920,
  },
  silk_traveler_cloak: {
    id: 'silk_traveler_cloak',
    name: 'Hedvábný plášť z housenek',
    description: 'Třpytivý lehký plášť utkaný z vláken obřích lesních housenek. Výborně vede magii a usnadňuje krok.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'light',
    allowedClasses: ['mage', 'archer', 'warrior'],
    rarity: 'uncommon',
    iconIndex: 208,
    stats: { defense: 6, mana: 42, mag: 7, moveSpeed: 10, manaRegen: 1.6 },
    value: 110,
  },
  lumeria_acolyte_robe: {
    id: 'lumeria_acolyte_robe',
    name: 'Roucho chrámového akolyty',
    description: 'Modrozlaté roucho učedníků Velkého chrámu Přítmí s ochrannými pečetěmi.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'light',
    allowedClasses: ['mage', 'archer', 'warrior'],
    rarity: 'rare',
    iconIndex: 209,
    stats: { defense: 9, hp: 38, mana: 68, mag: 13, manaRegen: 2.4 },
    value: 255,
  },
  wraithweave_shroud: {
    id: 'wraithweave_shroud',
    name: 'Přízračný plášť Přítmí',
    description: 'Epické fialové roucho utkané z esence přízraků. Při zásahu nasává okolní manu.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'light',
    allowedClasses: ['mage', 'archer'],
    rarity: 'epic',
    iconIndex: 210,
    stats: { defense: 13, hp: 62, mana: 95, mag: 18, critChance: 7, manaRegen: 3.2 },
    uniqueEffect: 'mana_surge',
    uniqueEffectText: 'Příliv many: Každý zásah obnoví 4 body many.',
    value: 520,
  },
  ash_pyromancer_mantle: {
    id: 'ash_pyromancer_mantle',
    name: 'Plášť popelavého mága',
    description: 'Unikátní žhnoucí plášť ukovaný z ohnivé esence impů Citadely. Zesiluje kritická kouzla.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'light',
    allowedClasses: ['mage', 'archer'],
    rarity: 'unique',
    iconIndex: 211,
    stats: { defense: 17, hp: 95, mana: 145, mag: 30, critChance: 9, critDamage: 0.3, manaRegen: 5.2 },
    uniqueEffect: 'dusk_wrath',
    uniqueEffectText: 'Hněv Přítmí: +30 % poškození bossům a +15 % kritické poškození.',
    value: 1420,
  },

  // === HELMETS ===
  iron_helm: {
    id: 'iron_helm',
    name: 'Železná přilba',
    description: 'Ocelová přilba chránící před ranami ze zálohy.',
    category: 'equipment',
    slot: 'helmet',
    armorWeight: 'medium',
    rarity: 'uncommon',
    iconIndex: 12,
    stats: { defense: 6, hp: 28 },
    value: 80,
  },
  silk_hood: {
    id: 'silk_hood',
    name: 'Hedvábná kápě tichého kroku',
    description: 'Lehká smaragdová kápě z housenčího hedvábí, oblíbená u hraničářů i mágů.',
    category: 'equipment',
    slot: 'helmet',
    armorWeight: 'light',
    rarity: 'rare',
    iconIndex: 212,
    stats: { defense: 8, mana: 35, critChance: 5, moveSpeed: 8 },
    value: 185,
  },
  warden_helm: {
    id: 'warden_helm',
    name: 'Přilba strážce krypty',
    description: 'Vzácná přilba s runami odolnosti.',
    category: 'equipment',
    slot: 'helmet',
    armorWeight: 'medium',
    rarity: 'rare',
    iconIndex: 302,
    stats: { defense: 12, hp: 55, critChance: 4 },
    value: 190,
  },
  royal_greathelm: {
    id: 'royal_greathelm',
    name: 'Kbelcový helm Vesperhradu',
    description: 'Těžký zlacený rytířský helm královské stráže poskytující mimořádnou ochranu hlavy.',
    category: 'equipment',
    slot: 'helmet',
    armorWeight: 'heavy',
    allowedClasses: ['warrior'],
    rarity: 'epic',
    iconIndex: 213,
    stats: { defense: 19, hp: 105, str: 7 },
    value: 440,
  },
  crown_of_caverns: {
    id: 'crown_of_caverns',
    name: 'Helmice křišťálové stráže',
    description: 'Epická helmice zvyšující sílu i magické vnímání.',
    category: 'equipment',
    slot: 'helmet',
    armorWeight: 'light',
    rarity: 'epic',
    iconIndex: 304,
    stats: { defense: 15, hp: 75, mana: 45, mag: 10, str: 8 },
    value: 420,
  },

  // === GLOVES & BOOTS ===
  iron_gauntlets: {
    id: 'iron_gauntlets',
    name: 'Ocelové rukavice',
    description: 'Pevné rukavice dodávající jistotu úderu.',
    category: 'equipment',
    slot: 'gloves',
    rarity: 'uncommon',
    iconIndex: 308,
    stats: { defense: 4, dmg: 6, attackSpeed: 0.1 },
    value: 75,
  },
  chitin_gauntlets: {
    id: 'chitin_gauntlets',
    name: 'Chitinové rukavice',
    description: 'Zpevněné rukavice z krunýřů mechového brouka s ostřejším úchopem zbraně.',
    category: 'equipment',
    slot: 'gloves',
    rarity: 'rare',
    iconIndex: 214,
    stats: { defense: 7, dmg: 9, str: 4, attackSpeed: 0.14 },
    value: 195,
  },
  crystal_gauntlets: {
    id: 'crystal_gauntlets',
    name: 'Rukavice křišťálového tepu',
    description: 'Epické rukavice urychlující útoky i sesílání.',
    category: 'equipment',
    slot: 'gloves',
    rarity: 'epic',
    iconIndex: 309,
    stats: { defense: 9, dmg: 14, critChance: 6, attackSpeed: 0.25 },
    value: 390,
  },
  wanderer_boots: {
    id: 'wanderer_boots',
    name: 'Boty poutníka',
    description: 'Odolné kožené boty pro dlouhé cesty hvozdem.',
    category: 'equipment',
    slot: 'boots',
    rarity: 'uncommon',
    iconIndex: 314,
    stats: { defense: 4, moveSpeed: 14, hp: 20 },
    value: 75,
  },
  windstrider_boots: {
    id: 'windstrider_boots',
    name: 'Škorně nočního větru',
    description: 'Vzácné boty s vysokým bonusem k rychlosti a obraně.',
    category: 'equipment',
    slot: 'boots',
    rarity: 'rare',
    iconIndex: 17,
    stats: { defense: 9, moveSpeed: 26, hp: 40, critChance: 4 },
    value: 210,
  },
  royal_greaves: {
    id: 'royal_greaves',
    name: 'Ocelové holenice gardy',
    description: 'Epické zlacené holenice Vesperhradu spojující vysokou obranu s jistým krokem.',
    category: 'equipment',
    slot: 'boots',
    rarity: 'epic',
    iconIndex: 215,
    stats: { defense: 13, hp: 65, moveSpeed: 18, hpRegen: 1.5 },
    value: 380,
  },

  // === RINGS & AMULETS ===
  ring_of_ember: {
    id: 'ring_of_ember',
    name: 'Prsten žhavého uhlíku',
    description: 'Zlatý prsten s rubínem, který posiluje útok.',
    category: 'equipment',
    slot: 'ring',
    rarity: 'rare',
    iconIndex: 19,
    stats: { dmg: 11, critChance: 5, str: 5, mag: 5 },
    value: 185,
  },
  ring_of_eternity: {
    id: 'ring_of_eternity',
    name: 'Pečetní prsten králů',
    description: 'Legendární prsten dávných panovníků před příchodem Přítmí.',
    category: 'equipment',
    slot: 'ring',
    rarity: 'legendary',
    iconIndex: 19,
    stats: { dmg: 22, critChance: 10, critDamage: 0.25, hp: 65, mana: 50 },
    uniqueEffect: 'vampiric',
    uniqueEffectText: 'Vampirismus: Léčí 12 % způsobeného poškození.',
    value: 820,
  },
  ruby_amulet: {
    id: 'ruby_amulet',
    name: 'Rubínový amulet života',
    description: 'Talisman chránící nositele před smrtelnými ranami.',
    category: 'equipment',
    slot: 'amulet',
    rarity: 'rare',
    iconIndex: 20,
    stats: { hp: 70, hpRegen: 2.8, defense: 6 },
    value: 210,
  },
  citadel_amulet: {
    id: 'citadel_amulet',
    name: 'Amulet zlomené pečeti',
    description: 'Unikátní amulet zvyšující všechny hlavní atributy.',
    category: 'equipment',
    slot: 'amulet',
    rarity: 'unique',
    iconIndex: 23,
    stats: { hp: 110, mana: 80, dmg: 20, defense: 12, critChance: 8, hpRegen: 3, manaRegen: 3 },
    uniqueEffect: 'mana_surge',
    uniqueEffectText: 'Příliv many: Každý zásah obnoví 4 body many.',
    value: 1200,
  },

  // === CONSUMABLES ===
  hp_potion_small: {
    id: 'hp_potion_small',
    name: 'Malý léčivý lektvar',
    description: 'Okamžitě obnoví 75 životů.',
    category: 'consumable',
    rarity: 'common',
    iconIndex: 21,
    healHp: 75,
    value: 20,
    stackable: true,
  },
  hp_potion_large: {
    id: 'hp_potion_large',
    name: 'Velký elixír krve',
    description: 'Okamžitě obnoví 210 životů.',
    category: 'consumable',
    rarity: 'rare',
    iconIndex: 21,
    healHp: 210,
    value: 65,
    stackable: true,
  },
  mana_potion_small: {
    id: 'mana_potion_small',
    name: 'Lektvar many',
    description: 'Okamžitě obnoví 85 many.',
    category: 'consumable',
    rarity: 'common',
    iconIndex: 22,
    healMana: 85,
    value: 22,
    stackable: true,
  },
  elixir_fury: {
    id: 'elixir_fury',
    name: 'Elixír zuřivosti',
    description: 'Na 20 sekund zvýší poškození o +30 %.',
    category: 'consumable',
    rarity: 'uncommon',
    iconIndex: 290,
    buffType: 'dmg',
    buffDuration: 20,
    value: 55,
    stackable: true,
  },
  at_antidote: {
    id: 'at_antidote',
    name: 'Protijed',
    description: 'Okamžitě neutralizuje jedy v krvi a obnoví 30 životů.',
    category: 'consumable',
    rarity: 'common',
    iconIndex: 288,
    healHp: 30,
    curesConditions: ['poison'],
    value: 28,
    stackable: true,
  },
  at_bandage: {
    id: 'at_bandage',
    name: 'Léčivý obvaz',
    description: 'Zastaví krvácení i vnitřní krvácení a obnoví 60 životů.',
    category: 'consumable',
    rarity: 'common',
    iconIndex: 287,
    healHp: 60,
    curesConditions: ['bleeding', 'internal_bleeding'],
    value: 32,
    stackable: true,
  },
  at_clarity_tonic: {
    id: 'at_clarity_tonic',
    name: 'Tinktura jasné mysli',
    description: 'Odstraní mentální stavy (zmatení, úchop) a otřes, obnoví 50 many.',
    category: 'consumable',
    rarity: 'uncommon',
    iconIndex: 289,
    healMana: 50,
    curesCategories: ['mental'],
    curesConditions: ['concussion'],
    value: 46,
    stackable: true,
  },
  at_blackwater_brew: {
    id: 'at_blackwater_brew',
    name: 'Temný mok',
    description: 'Stará krčmářská receptura: přidá stav Temné opojení (+DMG, +DR, +HP/s, -AC).',
    category: 'consumable',
    rarity: 'uncommon',
    iconIndex: 289,
    appliesCondition: { id: 'intoxicated', stacks: 1, durationSec: 22 },
    value: 42,
    stackable: true,
  },
  at_berserk_draught: {
    id: 'at_berserk_draught',
    name: 'Nápoj berserka',
    description: 'Vyvolá Zuřivost berserka (+15 AC, +22 % DMG, ale -12 BC a -3 DR).',
    category: 'consumable',
    rarity: 'rare',
    iconIndex: 290,
    appliesCondition: { id: 'berserk_rage', stacks: 1, durationSec: 18 },
    value: 78,
    stackable: true,
  },

  // === MATERIALS & QUEST ITEMS ===
  mat_wood: {
    id: 'mat_wood',
    name: 'Temné dřevo',
    description: 'Pevné dřevo z Šeptajícího hvozdu pro výrobu luků, holí a základny.',
    category: 'material',
    rarity: 'common',
    iconIndex: 248,
    value: 8,
    stackable: true,
  },
  mat_stone: {
    id: 'mat_stone',
    name: 'Stavební kámen',
    description: 'Hrubě tesaný žulový kámen vytěžený ze skal a balvanů (od 40. úrovně) ke stavbě vlastního království.',
    category: 'material',
    rarity: 'common',
    iconIndex: 240,
    value: 10,
    stackable: true,
  },
  mat_ancient_wood: {
    id: 'mat_ancient_wood',
    name: 'Prastaré dřevo',
    description: 'Tvrdé jádrové dřevo ze staletých dubů a vzácných stromů (Mistr surovin Úr. 40+, Sekera Úr. 2+).',
    category: 'material',
    rarity: 'rare',
    iconIndex: 249,
    value: 46,
    stackable: true,
  },
  mat_copper: {
    id: 'mat_copper',
    name: 'Měděná ruda',
    description: 'Tvárná načervenalá ruda vhodná pro řemesla, zbroje a kování královských staveb.',
    category: 'material',
    rarity: 'common',
    iconIndex: 241,
    value: 14,
    stackable: true,
  },
  mat_silver: {
    id: 'mat_silver',
    name: 'Stříbrná ruda',
    description: 'Čistá stříbrná žíla z horských a kamenných masivů (Krumpáč Úr. 2+).',
    category: 'material',
    rarity: 'uncommon',
    iconIndex: 242,
    value: 34,
    stackable: true,
  },
  mat_gold_ore: {
    id: 'mat_gold_ore',
    name: 'Zlatá ruda',
    description: 'Vzácná zlatonosná hornina z hlubokých skalních ložisek (Krumpáč Úr. 3+).',
    category: 'material',
    rarity: 'rare',
    iconIndex: 243,
    value: 78,
    stackable: true,
  },
  mat_rare_mineral: {
    id: 'mat_rare_mineral',
    name: 'Vzácný minerál',
    description: 'Ojedinělý nerost z trvale vyčerpatelných žil. Extrémně ceněný pro endgame kování a budovy.',
    category: 'material',
    rarity: 'epic',
    iconIndex: 255,
    value: 125,
    stackable: true,
  },
  mat_void_crystal: {
    id: 'mat_void_crystal',
    name: 'Hlubinný krystal',
    description: 'Neobnovitelný prastarý krystal z krystalových shluků (Krystalové dláto Úr. 3+).',
    category: 'material',
    rarity: 'epic',
    iconIndex: 251,
    value: 160,
    stackable: true,
  },
  aurelius_sovereign_plate: {
    id: 'aurelius_sovereign_plate',
    name: 'Zlatá zbroj Velekrále Aurelia',
    description: 'Legendární sluneční plátová zbroj nejmocnějšího vládce Světlohradu. Lze ji donekonečna posilovat sléváním 4 kopií.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'heavy',
    rarity: 'legendary',
    iconIndex: 320,
    stats: {
      defense: 62,
      hp: 540,
      str: 18,
      hpRegen: 4,
    },
    value: 14500,
    stackable: false,
  },
  aurelius_sun_crown: {
    id: 'aurelius_sun_crown',
    name: 'Koruna Velekrále Světla',
    description: 'Legendární královská koruna získaná porážkou Velekrále Aurelia IV. (Úr. 120). Dává drtivou moc nad říší.',
    category: 'equipment',
    slot: 'helmet',
    armorWeight: 'heavy',
    rarity: 'legendary',
    iconIndex: 300,
    stats: {
      defense: 36,
      hp: 360,
      mana: 180,
      critChance: 14,
      str: 16,
      mag: 16,
    },
    value: 16000,
    stackable: false,
  },
  aldemar_sovereign_aegis: {
    id: 'aldemar_sovereign_aegis',
    name: 'Safírová zbroj Lvího krále Aldemara',
    description: 'Legendární královská zbroj panovníka Lumerie (Úr. 120). Lze ji donekonečna posilovat sléváním 4 kopií.',
    category: 'equipment',
    slot: 'armor',
    armorWeight: 'heavy',
    rarity: 'legendary',
    iconIndex: 321,
    stats: {
      defense: 60,
      hp: 520,
      mana: 140,
      str: 16,
      mag: 14,
      hpRegen: 5,
    },
    value: 14800,
    stackable: false,
  },
  aldemar_lion_crown: {
    id: 'aldemar_lion_crown',
    name: 'Lví koruna Lumerie',
    description: 'Prastará koruna Nejvyššího krále Aldemara III. (Úr. 120) z hlubinné trůnní síně pod hradem Lumerie.',
    category: 'equipment',
    slot: 'helmet',
    armorWeight: 'heavy',
    rarity: 'legendary',
    iconIndex: 301,
    stats: {
      defense: 35,
      hp: 350,
      mana: 200,
      critChance: 15,
      str: 15,
      mag: 18,
    },
    value: 16200,
    stackable: false,
  },
  mat_iron: {
    id: 'mat_iron',
    name: 'Železná ruda',
    description: 'Surová ruda vhodná k tavení v kovárně.',
    category: 'material',
    rarity: 'common',
    iconIndex: 244,
    value: 12,
    stackable: true,
  },
  mat_mithril: {
    id: 'mat_mithril',
    name: 'Mithrilová ruda',
    description: 'Vzácný stříbřitý kov z hlubokých jeskyní.',
    category: 'material',
    rarity: 'rare',
    iconIndex: 245,
    value: 38,
    stackable: true,
  },
  mat_herb: {
    id: 'mat_herb',
    name: 'Měsíční bylina',
    description: 'Léčivá rostlina svítící v přítmí lesa.',
    category: 'material',
    rarity: 'common',
    iconIndex: 260,
    value: 10,
    stackable: true,
  },
  mat_mushroom: {
    id: 'mat_mushroom',
    name: 'Zářící houba',
    description: 'Alchymistická houba plná magické esence.',
    category: 'material',
    rarity: 'uncommon',
    iconIndex: 261,
    value: 16,
    stackable: true,
  },
  mat_crystal: {
    id: 'mat_crystal',
    name: 'Arkánní krystal',
    description: 'Vzácný fialový krystal nasycený čistou magií.',
    category: 'material',
    rarity: 'epic',
    iconIndex: 252,
    value: 52,
    stackable: true,
  },
  mat_leather: {
    id: 'mat_leather',
    name: 'Kůže stínové šelmy',
    description: 'Odolná kůže z vlků, kanců a lesních netvorů.',
    category: 'material',
    rarity: 'uncommon',
    iconIndex: 267,
    value: 14,
    stackable: true,
  },
  mat_silk: {
    id: 'mat_silk',
    name: 'Hedvábí lesních housenek',
    description: 'Jemné, ale neobyčejně pevné zelenkavé vlákno z obřích housenek pro šití plášťů a kápí.',
    category: 'material',
    rarity: 'uncommon',
    iconIndex: 264,
    value: 16,
    stackable: true,
  },
  mat_chitin: {
    id: 'mat_chitin',
    name: 'Chitinový krunýř',
    description: 'Tvrdý smaragdovo-bronzový plát z mechových brouků vhodný na lehčí plátové i šupinové zbroje.',
    category: 'material',
    rarity: 'rare',
    iconIndex: 274,
    value: 26,
    stackable: true,
  },
  citadel_seal: {
    id: 'citadel_seal',
    name: 'Pečeť Přítmí',
    description: 'Starobylý klíč ukovaný z krystalů a mithrilu. Otevírá cestu k Pánu zla.',
    category: 'quest',
    rarity: 'legendary',
    iconIndex: 33,
    value: 0,
    stackable: false,
  },
  ...EXPANDED_ITEMS,
};

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  // Potions
  {
    id: 'craft_hp_small',
    name: 'Malý léčivý lektvar (×2)',
    category: 'potions',
    outputItemId: 'hp_potion_small',
    outputQty: 2,
    materials: [{ itemDefId: 'mat_herb', qty: 2 }],
    goldCost: 10,
    requiredForgeLevel: 1,
    requiredAlchemyLevel: 1,
  },
  {
    id: 'craft_mana_small',
    name: 'Lektvar many (×2)',
    category: 'potions',
    outputItemId: 'mana_potion_small',
    outputQty: 2,
    materials: [{ itemDefId: 'mat_mushroom', qty: 2 }],
    goldCost: 12,
    requiredForgeLevel: 1,
    requiredAlchemyLevel: 1,
  },
  {
    id: 'craft_hp_large',
    name: 'Velký elixír krve (×2)',
    category: 'potions',
    outputItemId: 'hp_potion_large',
    outputQty: 2,
    materials: [
      { itemDefId: 'mat_herb', qty: 3 },
      { itemDefId: 'mat_crystal', qty: 1 },
    ],
    goldCost: 45,
    requiredForgeLevel: 1,
    requiredAlchemyLevel: 2,
  },
  {
    id: 'craft_elixir_fury',
    name: 'Elixír zuřivosti',
    category: 'potions',
    outputItemId: 'elixir_fury',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_mushroom', qty: 2 },
      { itemDefId: 'mat_herb', qty: 2 },
    ],
    goldCost: 30,
    requiredForgeLevel: 1,
    requiredAlchemyLevel: 1,
  },
  {
    id: 'craft_at_antidote',
    name: 'Protijed (×2)',
    category: 'potions',
    outputItemId: 'at_antidote',
    outputQty: 2,
    materials: [
      { itemDefId: 'mat_herb', qty: 2 },
      { itemDefId: 'mat_mushroom', qty: 1 },
    ],
    goldCost: 16,
    requiredForgeLevel: 1,
    requiredAlchemyLevel: 1,
  },
  {
    id: 'craft_at_bandage',
    name: 'Léčivý obvaz (×2)',
    category: 'potions',
    outputItemId: 'at_bandage',
    outputQty: 2,
    materials: [
      { itemDefId: 'mat_herb', qty: 1 },
      { itemDefId: 'mat_leather', qty: 1 },
    ],
    goldCost: 14,
    requiredForgeLevel: 1,
    requiredAlchemyLevel: 1,
  },
  {
    id: 'craft_at_clarity',
    name: 'Tinktura jasné mysli',
    category: 'potions',
    outputItemId: 'at_clarity_tonic',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_mushroom', qty: 2 },
      { itemDefId: 'mat_herb', qty: 1 },
    ],
    goldCost: 24,
    requiredForgeLevel: 1,
    requiredAlchemyLevel: 1,
  },
  // Weapons
  {
    id: 'craft_forest_axe',
    name: 'Sekera hlubokého hvozdu',
    category: 'weapons',
    outputItemId: 'forest_axe',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_wood', qty: 3 },
      { itemDefId: 'mat_iron', qty: 3 },
    ],
    goldCost: 45,
    requiredForgeLevel: 1,
  },
  {
    id: 'craft_ranger_longbow',
    name: 'Dlouhý luk hraničáře',
    category: 'weapons',
    outputItemId: 'ranger_longbow',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_wood', qty: 4 },
      { itemDefId: 'mat_leather', qty: 2 },
    ],
    goldCost: 45,
    requiredForgeLevel: 1,
  },
  {
    id: 'craft_moonwood_wand',
    name: 'Hůlka měsíčního lesa',
    category: 'weapons',
    outputItemId: 'moonwood_wand',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_wood', qty: 3 },
      { itemDefId: 'mat_mushroom', qty: 3 },
    ],
    goldCost: 45,
    requiredForgeLevel: 1,
  },
  {
    id: 'craft_ruin_hammer',
    name: 'Kladivo starých ruin',
    category: 'weapons',
    outputItemId: 'ruin_warhammer',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_iron', qty: 6 },
      { itemDefId: 'mat_wood', qty: 3 },
    ],
    goldCost: 110,
    requiredForgeLevel: 2,
  },
  {
    id: 'craft_steel_crossbow',
    name: 'Ocelová kuše strážců',
    category: 'weapons',
    outputItemId: 'steel_crossbow',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_iron', qty: 5 },
      { itemDefId: 'mat_wood', qty: 4 },
    ],
    goldCost: 110,
    requiredForgeLevel: 2,
  },
  {
    id: 'craft_arcane_staff',
    name: 'Hůl křišťálového proudu',
    category: 'weapons',
    outputItemId: 'arcane_crystal_staff',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_wood', qty: 4 },
      { itemDefId: 'mat_crystal', qty: 2 },
    ],
    goldCost: 120,
    requiredForgeLevel: 2,
  },
  {
    id: 'craft_flame_greatsword',
    name: 'Žhnoucí čepel úsvitu',
    category: 'weapons',
    outputItemId: 'flame_greatsword',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_mithril', qty: 5 },
      { itemDefId: 'mat_crystal', qty: 4 },
    ],
    goldCost: 350,
    requiredForgeLevel: 3,
  },
  {
    id: 'craft_storm_crossbow',
    name: 'Kuše bouřného blesku',
    category: 'weapons',
    outputItemId: 'storm_crossbow',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_mithril', qty: 4 },
      { itemDefId: 'mat_crystal', qty: 4 },
      { itemDefId: 'mat_wood', qty: 4 },
    ],
    goldCost: 350,
    requiredForgeLevel: 3,
  },
  {
    id: 'craft_astral_scepter',
    name: 'Žezlo křišťálového pána',
    category: 'weapons',
    outputItemId: 'astral_scepter',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_crystal', qty: 6 },
      { itemDefId: 'mat_mithril', qty: 3 },
    ],
    goldCost: 350,
    requiredForgeLevel: 3,
  },
  // Armor
  {
    id: 'craft_iron_helm',
    name: 'Železná přilba',
    category: 'armor',
    outputItemId: 'iron_helm',
    outputQty: 1,
    materials: [{ itemDefId: 'mat_iron', qty: 4 }],
    goldCost: 40,
    requiredForgeLevel: 1,
  },
  {
    id: 'craft_silk_cloak',
    name: 'Hedvábný plášť z housenek',
    category: 'armor',
    outputItemId: 'silk_traveler_cloak',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_silk', qty: 4 },
      { itemDefId: 'mat_herb', qty: 2 },
    ],
    goldCost: 55,
    requiredForgeLevel: 1,
  },
  {
    id: 'craft_boarhide_vest',
    name: 'Kančí kožená vesta',
    category: 'armor',
    outputItemId: 'boarhide_vest',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_leather', qty: 5 },
      { itemDefId: 'mat_silk', qty: 1 },
    ],
    goldCost: 55,
    requiredForgeLevel: 1,
  },
  {
    id: 'craft_chainmail_hauberk',
    name: 'Kroužková košile strážce',
    category: 'armor',
    outputItemId: 'chainmail_hauberk',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_iron', qty: 5 },
      { itemDefId: 'mat_leather', qty: 2 },
    ],
    goldCost: 65,
    requiredForgeLevel: 1,
  },
  {
    id: 'craft_silk_hood',
    name: 'Hedvábná kápě tichého kroku',
    category: 'armor',
    outputItemId: 'silk_hood',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_silk', qty: 4 },
      { itemDefId: 'mat_leather', qty: 2 },
    ],
    goldCost: 85,
    requiredForgeLevel: 1,
  },
  {
    id: 'craft_chitin_gauntlets',
    name: 'Chitinové rukavice',
    category: 'armor',
    outputItemId: 'chitin_gauntlets',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_chitin', qty: 3 },
      { itemDefId: 'mat_leather', qty: 2 },
    ],
    goldCost: 95,
    requiredForgeLevel: 2,
  },
  {
    id: 'craft_chitin_breastplate',
    name: 'Chitinový kyrys z brouka',
    category: 'armor',
    outputItemId: 'chitin_breastplate',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_chitin', qty: 5 },
      { itemDefId: 'mat_iron', qty: 3 },
    ],
    goldCost: 135,
    requiredForgeLevel: 2,
  },
  {
    id: 'craft_chitin_scale',
    name: 'Šupinová zbroj z krunýřů',
    category: 'armor',
    outputItemId: 'chitin_scale_armor',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_chitin', qty: 5 },
      { itemDefId: 'mat_silk', qty: 4 },
      { itemDefId: 'mat_leather', qty: 3 },
    ],
    goldCost: 210,
    requiredForgeLevel: 2,
  },
  {
    id: 'craft_knight_plate',
    name: 'Plátová zbroj staré gardy',
    category: 'armor',
    outputItemId: 'knight_plate',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_iron', qty: 7 },
      { itemDefId: 'mat_leather', qty: 3 },
    ],
    goldCost: 130,
    requiredForgeLevel: 2,
  },
  {
    id: 'craft_royal_vesper_plate',
    name: 'Královská zbroj Vesperhradu',
    category: 'armor',
    outputItemId: 'royal_vesper_plate',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_iron', qty: 8 },
      { itemDefId: 'mat_mithril', qty: 3 },
      { itemDefId: 'mat_silk', qty: 3 },
    ],
    goldCost: 260,
    requiredForgeLevel: 3,
  },
  {
    id: 'craft_obsidian_plate',
    name: 'Obsidiánová zbroj Přítmí',
    category: 'armor',
    outputItemId: 'obsidian_plate',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_mithril', qty: 6 },
      { itemDefId: 'mat_crystal', qty: 3 },
    ],
    goldCost: 320,
    requiredForgeLevel: 3,
  },
  {
    id: 'craft_archmage_vestment',
    name: 'Roucho velmistra krystalů',
    category: 'armor',
    outputItemId: 'archmage_vestment',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_crystal', qty: 5 },
      { itemDefId: 'mat_leather', qty: 4 },
    ],
    goldCost: 320,
    requiredForgeLevel: 3,
  },
  // Magic & Quest
  {
    id: 'craft_ring_ember',
    name: 'Prsten žhavého uhlíku',
    category: 'magic',
    outputItemId: 'ring_of_ember',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_iron', qty: 3 },
      { itemDefId: 'mat_crystal', qty: 2 },
    ],
    goldCost: 95,
    requiredForgeLevel: 2,
  },
  {
    id: 'craft_citadel_seal',
    name: 'Pečeť Přítmí (Klíč k Citadele)',
    category: 'magic',
    outputItemId: 'citadel_seal',
    outputQty: 1,
    materials: [
      { itemDefId: 'mat_crystal', qty: 3 },
      { itemDefId: 'mat_mithril', qty: 2 },
    ],
    goldCost: 100,
    requiredForgeLevel: 1,
  },
  ...EXPANDED_CRAFTING_RECIPES,
];

export const BASE_UPGRADE_DEFS: {
  key: keyof BaseUpgrades;
  name: string;
  description: string;
  bonusPerLevel: string;
  costs: { gold: number; materials: { itemDefId: string; qty: number }[] }[];
}[] = [
  {
    key: 'forge',
    name: 'Kovárna',
    description: 'Odemyká vzácné a legendární recepty zbraní a trvale zvyšuje celkové poškození.',
    bonusPerLevel: '+6 DMG za úroveň · Odemyká vyšší recepty',
    costs: [
      { gold: 120, materials: [{ itemDefId: 'mat_wood', qty: 5 }, { itemDefId: 'mat_iron', qty: 5 }] },
      { gold: 320, materials: [{ itemDefId: 'mat_iron', qty: 8 }, { itemDefId: 'mat_mithril', qty: 4 }] },
    ],
  },
  {
    key: 'alchemy',
    name: 'Alchymistická dílna',
    description: 'Odemyká silné elixíry a trvale zvyšuje regeneraci životů a many.',
    bonusPerLevel: '+1.5 HP/s a +1.5 Mana/s za úroveň',
    costs: [
      { gold: 100, materials: [{ itemDefId: 'mat_herb', qty: 5 }, { itemDefId: 'mat_mushroom', qty: 4 }] },
      { gold: 280, materials: [{ itemDefId: 'mat_mushroom', qty: 6 }, { itemDefId: 'mat_crystal', qty: 3 }] },
    ],
  },
  {
    key: 'watchtower',
    name: 'Strážní věž',
    description: 'Posiluje obranu Útočiště i samotného hrdiny v boji.',
    bonusPerLevel: '+30 HP a +4 Obrana za úroveň',
    costs: [
      { gold: 110, materials: [{ itemDefId: 'mat_wood', qty: 8 }, { itemDefId: 'mat_iron', qty: 4 }] },
      { gold: 290, materials: [{ itemDefId: 'mat_wood', qty: 10 }, { itemDefId: 'mat_mithril', qty: 3 }] },
    ],
  },
  {
    key: 'shrine',
    name: 'Magická svatyně',
    description: 'Zesiluje proudění many a zvyšuje zisk zkušeností ze všech soubojů.',
    bonusPerLevel: '+25 Mana a +12 % zisku XP za úroveň',
    costs: [
      { gold: 130, materials: [{ itemDefId: 'mat_crystal', qty: 2 }, { itemDefId: 'mat_herb', qty: 4 }] },
      { gold: 340, materials: [{ itemDefId: 'mat_crystal', qty: 5 }, { itemDefId: 'mat_mithril', qty: 3 }] },
    ],
  },
];

export const ENEMY_DEFS: Record<EnemyKind, EnemyDef> = {
  caterpillar: {
    kind: 'caterpillar',
    name: 'Obří lesní housenka',
    description: 'Klidná smaragdová housenka spásající kapradiny kolem vesnic. Neútočí, dokud ji sám nenapadneš – pak se brání jedovatým slizem.',
    temperament: 'neutral',
    biome: 'forest',
    isBoss: false,
    level: 1,
    maxHp: 56,
    dmg: 8,
    defense: 2,
    attackChance: 55,
    blockChance: 6,
    onHitCondition: { id: 'poison', chance: 0.18, durationSec: 8 },
    moveSpeed: 64,
    attackRange: 32,
    aggroRange: 230,
    attackCooldown: 1.35,
    xpReward: 20,
    goldMin: 4,
    goldMax: 10,
    radius: 15,
    drawSize: 44,
    lootChance: 0.48,
  },
  wild_boar: {
    kind: 'wild_boar',
    name: 'Divoký lesní kanec',
    description: 'Mohutný kanec rýpající v lesní půdě. Nechá tě projít v klidu, ale při napadení zuřivě vyrazí s kly.',
    temperament: 'neutral',
    biome: 'forest',
    isBoss: false,
    level: 2,
    maxHp: 112,
    dmg: 14,
    defense: 5,
    attackChance: 64,
    blockChance: 12,
    onHitCondition: { id: 'bleeding', chance: 0.22, durationSec: 8 },
    moveSpeed: 106,
    attackRange: 36,
    aggroRange: 250,
    attackCooldown: 1.25,
    xpReward: 34,
    goldMin: 8,
    goldMax: 16,
    radius: 17,
    drawSize: 48,
    lootChance: 0.48,
  },
  moss_beetle: {
    kind: 'moss_beetle',
    name: 'Obrněný mechový brouk',
    description: 'Těžkopádný obří roháč s tvrdým chitinovým krunýřem. Je mírumilovný, dokud mu neublížíš – zdroj cenného chitinu.',
    temperament: 'neutral',
    biome: 'ruins',
    isBoss: false,
    level: 4,
    maxHp: 168,
    dmg: 20,
    defense: 12,
    attackChance: 68,
    blockChance: 24,
    onHitCondition: { id: 'fracture', chance: 0.16, durationSec: 8 },
    moveSpeed: 76,
    attackRange: 36,
    aggroRange: 240,
    attackCooldown: 1.4,
    xpReward: 58,
    goldMin: 14,
    goldMax: 28,
    radius: 18,
    drawSize: 48,
    lootChance: 0.55,
  },
  crystal_slime: {
    kind: 'crystal_slime',
    name: 'Křišťálový sliz',
    description: 'Průsvitná magická bytost živící se arkánními krystaly v jeskyních. Útočí pouze v sebeobraně.',
    temperament: 'neutral',
    biome: 'caverns',
    isBoss: false,
    level: 6,
    maxHp: 215,
    dmg: 26,
    defense: 9,
    attackChance: 72,
    blockChance: 16,
    onHitCondition: { id: 'daze', chance: 0.24, durationSec: 7 },
    moveSpeed: 74,
    attackRange: 38,
    aggroRange: 245,
    attackCooldown: 1.3,
    xpReward: 82,
    goldMin: 24,
    goldMax: 44,
    radius: 18,
    drawSize: 46,
    lootChance: 0.58,
  },
  wolf: {
    kind: 'wolf',
    name: 'Stínový vlk',
    description: 'Agresivní dravec zkažený šepotem Přítmí. Smečkově útočí na každého pocestného.',
    temperament: 'hostile',
    biome: 'forest',
    isBoss: false,
    level: 1,
    maxHp: 68,
    dmg: 11,
    defense: 2,
    attackChance: 62,
    blockChance: 10,
    onHitCondition: { id: 'bleeding', chance: 0.16, durationSec: 8 },
    moveSpeed: 108,
    attackRange: 34,
    aggroRange: 220,
    attackCooldown: 1.15,
    xpReward: 26,
    goldMin: 7,
    goldMax: 15,
    radius: 16,
    drawSize: 52,
    lootChance: 0.35,
  },
  goblin: {
    kind: 'goblin',
    name: 'Lesní goblin',
    description: 'Záludný nájezdník číhající u lesních cest a rozvalin.',
    temperament: 'hostile',
    biome: 'forest',
    isBoss: false,
    level: 2,
    maxHp: 95,
    dmg: 15,
    defense: 4,
    attackChance: 66,
    blockChance: 14,
    onHitCondition: { id: 'chaotic_grip', chance: 0.14, durationSec: 7 },
    moveSpeed: 94,
    attackRange: 36,
    aggroRange: 230,
    attackCooldown: 1.25,
    xpReward: 38,
    goldMin: 12,
    goldMax: 24,
    radius: 16,
    drawSize: 44,
    lootChance: 0.42,
  },
  bandit: {
    kind: 'bandit',
    name: 'Lesní lupič',
    description: 'Zběhlý žoldák se dvěma dýkami přepadávající kupecké vozy mezi Javorovem a Vesperhradem.',
    temperament: 'hostile',
    biome: 'forest',
    isBoss: false,
    level: 3,
    maxHp: 125,
    dmg: 19,
    defense: 6,
    attackChance: 72,
    blockChance: 18,
    onHitCondition: { id: 'bleeding', chance: 0.24, durationSec: 8 },
    moveSpeed: 105,
    attackRange: 36,
    aggroRange: 245,
    attackCooldown: 1.05,
    xpReward: 50,
    goldMin: 20,
    goldMax: 38,
    radius: 16,
    drawSize: 48,
    lootChance: 0.48,
  },
  skeleton: {
    kind: 'skeleton',
    name: 'Kostlivý bojovník',
    description: 'Pozůstatek dávných válek oživený temnou magií ruin a krypt.',
    temperament: 'hostile',
    biome: 'ruins',
    isBoss: false,
    level: 5,
    maxHp: 175,
    dmg: 24,
    defense: 8,
    attackChance: 72,
    blockChance: 22,
    onHitCondition: { id: 'fracture', chance: 0.18, durationSec: 9 },
    moveSpeed: 98,
    attackRange: 40,
    aggroRange: 250,
    attackCooldown: 1.2,
    xpReward: 68,
    goldMin: 22,
    goldMax: 42,
    radius: 17,
    drawSize: 48,
    lootChance: 0.48,
  },
  wraith: {
    kind: 'wraith',
    name: 'Přízrak Přítmí',
    description: 'Vznášející se neklidná duše ze starých svatyní. Její dotek mate mysl a vysává teplo.',
    temperament: 'hostile',
    biome: 'ruins',
    isBoss: false,
    level: 6,
    maxHp: 195,
    dmg: 29,
    defense: 9,
    attackChance: 78,
    blockChance: 20,
    onHitCondition: { id: 'daze', chance: 0.28, durationSec: 8 },
    moveSpeed: 104,
    attackRange: 44,
    aggroRange: 265,
    attackCooldown: 1.15,
    xpReward: 84,
    goldMin: 28,
    goldMax: 52,
    radius: 17,
    drawSize: 52,
    lootChance: 0.52,
  },
  spider: {
    kind: 'spider',
    name: 'Jeskynní pavouk',
    description: 'Jedovatý lovec hlubokých slují schopný rychle otrávit neopatrné dobrodruhy.',
    temperament: 'hostile',
    biome: 'caverns',
    isBoss: false,
    level: 7,
    maxHp: 240,
    dmg: 32,
    defense: 11,
    attackChance: 78,
    blockChance: 18,
    onHitCondition: { id: 'poison', chance: 0.34, durationSec: 12 },
    moveSpeed: 116,
    attackRange: 40,
    aggroRange: 260,
    attackCooldown: 1.05,
    xpReward: 96,
    goldMin: 34,
    goldMax: 60,
    radius: 19,
    drawSize: 56,
    lootChance: 0.52,
  },
  cave_bat: {
    kind: 'cave_bat',
    name: 'Krvavý jeskynní netopýr',
    description: 'Rychlý okřídlený predátor temných jeskyní s ostrými tesáky vyvolávajícími krvácení.',
    temperament: 'hostile',
    biome: 'caverns',
    isBoss: false,
    level: 7,
    maxHp: 210,
    dmg: 30,
    defense: 9,
    attackChance: 82,
    blockChance: 22,
    onHitCondition: { id: 'bleeding', chance: 0.3, durationSec: 9 },
    moveSpeed: 128,
    attackRange: 38,
    aggroRange: 270,
    attackCooldown: 0.95,
    xpReward: 92,
    goldMin: 30,
    goldMax: 54,
    radius: 17,
    drawSize: 52,
    lootChance: 0.5,
  },
  lava_imp: {
    kind: 'lava_imp',
    name: 'Ohnivý imp Citadely',
    description: 'Démonický posel z obsidiánových puklin. Jeho žhnoucí spáry způsobují těžké popáleniny a vnitřní krvácení.',
    temperament: 'hostile',
    biome: 'citadel',
    isBoss: false,
    level: 9,
    maxHp: 320,
    dmg: 40,
    defense: 14,
    attackChance: 84,
    blockChance: 22,
    onHitCondition: { id: 'internal_bleeding', chance: 0.24, durationSec: 8 },
    moveSpeed: 118,
    attackRange: 44,
    aggroRange: 280,
    attackCooldown: 1.08,
    xpReward: 132,
    goldMin: 46,
    goldMax: 82,
    radius: 18,
    drawSize: 54,
    lootChance: 0.58,
  },
  dark_knight: {
    kind: 'dark_knight',
    name: 'Prokletý rytíř',
    description: 'Padlý šampion v černé zbroji sloužící vůli Malakora.',
    temperament: 'hostile',
    biome: 'citadel',
    isBoss: false,
    level: 10,
    maxHp: 390,
    dmg: 45,
    defense: 18,
    attackChance: 86,
    blockChance: 28,
    onHitCondition: { id: 'daze', chance: 0.22, durationSec: 8 },
    moveSpeed: 102,
    attackRange: 46,
    aggroRange: 280,
    attackCooldown: 1.3,
    xpReward: 150,
    goldMin: 55,
    goldMax: 95,
    radius: 20,
    drawSize: 56,
    lootChance: 0.62,
  },
  boss_treant: {
    kind: 'boss_treant',
    name: 'Prokletý Ent',
    biome: 'forest',
    isBoss: true,
    level: 4,
    maxHp: 620,
    dmg: 28,
    defense: 9,
    attackChance: 76,
    blockChance: 18,
    onHitCondition: { id: 'fracture', chance: 0.28, durationSec: 9 },
    moveSpeed: 76,
    attackRange: 64,
    aggroRange: 300,
    attackCooldown: 1.65,
    xpReward: 260,
    goldMin: 120,
    goldMax: 180,
    radius: 34,
    drawSize: 96,
    lootChance: 1.0,
    guaranteedDropId: 'ruby_amulet',
  },
  boss_golem: {
    kind: 'boss_golem',
    name: 'Obsidiánový Golem',
    biome: 'caverns',
    isBoss: true,
    level: 8,
    maxHp: 1280,
    dmg: 44,
    defense: 18,
    attackChance: 84,
    blockChance: 26,
    onHitCondition: { id: 'concussion', chance: 0.3, durationSec: 7 },
    moveSpeed: 82,
    attackRange: 68,
    aggroRange: 320,
    attackCooldown: 1.55,
    xpReward: 520,
    goldMin: 260,
    goldMax: 360,
    radius: 38,
    drawSize: 104,
    lootChance: 1.0,
    guaranteedDropId: 'ring_of_eternity',
  },
  boss_malakor: {
    kind: 'boss_malakor',
    name: 'Pán zla Malakor',
    description: 'Nesmrtelný vládce Přítmí na vrcholu pětipatrové Citadely (Úr. 100). Třífázový závěrečný boss s průrazností zbroje, ničivým seknutím proti celé družině, přivoláváním gardy a smrtícími salvami.',
    biome: 'citadel',
    isBoss: true,
    level: 100,
    maxHp: 38000,
    dmg: 310,
    defense: 72,
    attackChance: 155,
    blockChance: 44,
    onHitCondition: { id: 'internal_bleeding', chance: 0.55, durationSec: 12 },
    moveSpeed: 122,
    attackRange: 92,
    aggroRange: 480,
    attackCooldown: 1.12,
    xpReward: 16500,
    goldMin: 4500,
    goldMax: 6800,
    radius: 44,
    drawSize: 136,
    lootChance: 1.0,
    guaranteedDropId: 'malakor_blade',
  },
  royal_guard: {
    kind: 'royal_guard',
    name: 'Královský strážce Světlohradu',
    description: 'Elitní zbrojnoš Velkého království hodných. Při kladné karmě je mírumilovný, ale proti temným vládcům bojuje do posledního dechu.',
    temperament: 'neutral',
    alignment: 'good',
    biome: 'sanctuary',
    isBoss: false,
    level: 58,
    maxHp: 3850,
    dmg: 148,
    defense: 48,
    attackChance: 128,
    blockChance: 34,
    moveSpeed: 108,
    attackRange: 54,
    aggroRange: 250,
    attackCooldown: 1.25,
    xpReward: 1450,
    goldMin: 180,
    goldMax: 320,
    radius: 20,
    drawSize: 66,
    lootChance: 0.72,
  },
  royal_crossbowman: {
    kind: 'royal_crossbowman',
    name: 'Královský kušiník Světlohradu',
    description: 'Ostrostřelec na hradbách a nádvořích Světlohradu pálící zlaté průbojné šipky.',
    temperament: 'neutral',
    alignment: 'good',
    biome: 'sanctuary',
    isBoss: false,
    level: 62,
    maxHp: 3150,
    dmg: 162,
    defense: 36,
    attackChance: 136,
    blockChance: 22,
    moveSpeed: 102,
    attackRange: 220,
    aggroRange: 300,
    attackCooldown: 1.45,
    xpReward: 1580,
    goldMin: 195,
    goldMax: 340,
    radius: 18,
    drawSize: 64,
    lootChance: 0.7,
    rangedAttack: { range: 260, speed: 380, color: '#fde047', glowColor: '#f59e0b' },
  },
  sun_paladin: {
    kind: 'sun_paladin',
    name: 'Paladin Zlatého řádu',
    description: 'Mocný rytíř Světla chránící vnitřní citadelu a podzemí krále Aurelia IV.',
    temperament: 'neutral',
    alignment: 'good',
    biome: 'sanctuary',
    isBoss: false,
    level: 78,
    maxHp: 6900,
    dmg: 215,
    defense: 64,
    attackChance: 144,
    blockChance: 40,
    onHitCondition: { id: 'concussion', chance: 0.25, durationSec: 6 },
    moveSpeed: 112,
    attackRange: 62,
    aggroRange: 280,
    attackCooldown: 1.22,
    xpReward: 2650,
    goldMin: 360,
    goldMax: 580,
    radius: 23,
    drawSize: 74,
    lootChance: 0.85,
  },
  boss_aurelius: {
    kind: 'boss_aurelius',
    name: 'Velekrál Aurelius IV.',
    description: 'Nejvyšší král Velkého království hodných (Úr. 120) ukrytý v nejhlubším 3. podzemním patře Světlohradu. Po jeho porážce celé království padne a jeho stráže se už nikdy neobnoví!',
    temperament: 'neutral',
    alignment: 'good',
    biome: 'sanctuary',
    isBoss: true,
    level: 120,
    maxHp: 58000,
    dmg: 385,
    defense: 92,
    attackChance: 175,
    blockChance: 48,
    onHitCondition: { id: 'fracture', chance: 0.45, durationSec: 10 },
    moveSpeed: 126,
    attackRange: 96,
    aggroRange: 480,
    attackCooldown: 1.08,
    xpReward: 26000,
    goldMin: 8000,
    goldMax: 12000,
    radius: 44,
    drawSize: 138,
    lootChance: 1.0,
    guaranteedDropId: 'aurelius_sovereign_plate',
  },
  boss_aldemar: {
    kind: 'boss_aldemar',
    name: 'Nejvyšší král Aldemar III.',
    description: 'Panovník Království Lumerie (Úr. 120) střežící prastarou Lví pečeť ve 3. podzemním patře pod Královským hradem. Jeho pád uvrhne celou Lumerii do trvalého bezvládí!',
    temperament: 'neutral',
    alignment: 'good',
    biome: 'sanctuary',
    isBoss: true,
    level: 120,
    maxHp: 56000,
    dmg: 375,
    defense: 90,
    attackChance: 174,
    blockChance: 47,
    onHitCondition: { id: 'concussion', chance: 0.42, durationSec: 9 },
    moveSpeed: 128,
    attackRange: 96,
    aggroRange: 480,
    attackCooldown: 1.08,
    xpReward: 26000,
    goldMin: 8200,
    goldMax: 12200,
    radius: 44,
    drawSize: 138,
    lootChance: 1.0,
    guaranteedDropId: 'aldemar_sovereign_aegis',
  },
  ...EXPANDED_ENEMY_DEFS,
};

export const QUESTS: QuestDef[] = [
  // MAIN STORYLINE
  {
    id: 'main_1_forest',
    title: 'Kapitola 1: První stíny hvozdu',
    chapter: 1,
    isMain: true,
    giverNpcId: 'npc_elder',
    description: 'Temnota se šíří z Šeptajícího hvozdu na severu. Vydej se do lesa a poraz 5 tamních nestvůr.',
    objective: {
      id: 'obj_m1',
      description: 'Poraz 5 nepřátel v Šeptajícím hvozdu (vlci nebo goblini)',
      type: 'kill',
      targetId: 'forest_any',
      required: 5,
    },
    rewardXp: 130,
    rewardGold: 85,
    rewardReputation: 15,
    rewardItemDefId: 'wanderer_boots',
  },
  {
    id: 'main_2_treant',
    title: 'Kapitola 2: Srdce prokletého hvozdu',
    chapter: 2,
    isMain: true,
    giverNpcId: 'npc_elder',
    description: 'V západní mýtině Šeptajícího hvozdu vyrostl Prokletý Ent. Znič jej, abys uvolnil cesty k ruinám.',
    objective: {
      id: 'obj_m2',
      description: 'Poraz bosse: Prokletý Ent',
      type: 'kill_boss',
      targetId: 'boss_treant',
      required: 1,
    },
    rewardXp: 280,
    rewardGold: 160,
    rewardReputation: 25,
    rewardItemDefId: 'warden_helm',
    prerequisiteQuestId: 'main_1_forest',
  },
  {
    id: 'main_3_ruins',
    title: 'Kapitola 3: Ozvěna starých ruin',
    chapter: 3,
    isMain: true,
    giverNpcId: 'npc_elder',
    description: 'Vydej se na východ do Starých ruin a poraz 6 kostlivých bojovníků střežících staré spisy.',
    objective: {
      id: 'obj_m3',
      description: 'Poraz 6 Kostlivých bojovníků ve Starých ruinách',
      type: 'kill',
      targetId: 'skeleton',
      required: 6,
    },
    rewardXp: 400,
    rewardGold: 220,
    rewardReputation: 30,
    rewardItemDefId: 'ring_of_ember',
    prerequisiteQuestId: 'main_2_treant',
  },
  {
    id: 'main_4_golem',
    title: 'Kapitola 4: Strážce křišťálových hlubin',
    chapter: 4,
    isMain: true,
    giverNpcId: 'npc_elder',
    description: 'V severozápadních Křišťálových jeskyních dřímá Obsidiánový Golem. Poraz jej a získej mocné krystaly.',
    objective: {
      id: 'obj_m4',
      description: 'Poraz bosse: Obsidiánový Golem',
      type: 'kill_boss',
      targetId: 'boss_golem',
      required: 1,
    },
    rewardXp: 650,
    rewardGold: 360,
    rewardReputation: 40,
    rewardItemDefId: 'crystal_gauntlets',
    prerequisiteQuestId: 'main_3_ruins',
  },
  {
    id: 'main_5_seal',
    title: 'Kapitola 5: Zlomení pečeti Citadely',
    chapter: 5,
    isMain: true,
    giverNpcId: 'npc_elder',
    description: 'Využij krystaly a mithril v Craftingu a vyrob Pečeť Přítmí, nebo vkroč přímo do Citadely Přítmí na severovýchodě.',
    objective: {
      id: 'obj_m5',
      description: 'Objev Citadelu Přítmí na severovýchodě mapy',
      type: 'discover',
      targetId: 'citadel',
      required: 1,
    },
    rewardXp: 500,
    rewardGold: 300,
    rewardReputation: 35,
    rewardItemDefId: 'citadel_amulet',
    prerequisiteQuestId: 'main_4_golem',
  },
  {
    id: 'main_6_malakor',
    title: 'Finále: Návrat Pána zla',
    chapter: 6,
    isMain: true,
    giverNpcId: 'npc_elder',
    description: 'Nastala rozhodující hodina. Vstup do trůnní síně Citadely Přítmí a poraz samotného Pána zla Malakora!',
    objective: {
      id: 'obj_m6',
      description: 'Poraz závěrečného bosse: Pán zla Malakor',
      type: 'kill_boss',
      targetId: 'boss_malakor',
      required: 1,
    },
    rewardXp: 2000,
    rewardGold: 1200,
    rewardReputation: 100,
    prerequisiteQuestId: 'main_5_seal',
  },

  // SIDE QUESTS
  {
    id: 'side_herbs',
    title: 'Byliny pro alchymistku',
    isMain: false,
    giverNpcId: 'npc_herbalist',
    description: 'Nasbírej 4 Měsíční byliny v okolním hvozdu, aby mohla dílna vařit nové lektvary.',
    objective: {
      id: 'obj_s1',
      description: 'Natěž 4 Měsíční byliny',
      type: 'collect',
      targetId: 'mat_herb',
      required: 4,
    },
    rewardXp: 95,
    rewardGold: 70,
    rewardReputation: 15,
    rewardItemDefId: 'hp_potion_large',
  },
  {
    id: 'side_iron',
    title: 'Železo pro kováře',
    isMain: false,
    giverNpcId: 'npc_blacksmith',
    description: 'Kovárna potřebuje zásoby rudy. Natěž 4 kusy Železné rudy v lesních skalkách či ruinách.',
    objective: {
      id: 'obj_s2',
      description: 'Natěž 4 kusy Železné rudy',
      type: 'collect',
      targetId: 'mat_iron',
      required: 4,
    },
    rewardXp: 120,
    rewardGold: 95,
    rewardReputation: 20,
    rewardItemDefId: 'iron_gauntlets',
  },
  {
    id: 'side_spiders',
    title: 'Čištění jeskynních pavučin',
    isMain: false,
    giverNpcId: 'npc_merchant',
    description: 'Jeskynní pavouci přepadávají mé hledače pokladů. Zlikviduj 5 pavouků v Křišťálových jeskyních.',
    objective: {
      id: 'obj_s3',
      description: 'Poraz 5 Jeskynních pavouků',
      type: 'kill',
      targetId: 'spider',
      required: 5,
    },
    rewardXp: 340,
    rewardGold: 240,
    rewardReputation: 25,
    rewardItemDefId: 'windstrider_boots',
  },
  {
    id: 'side_crystals',
    title: 'Síla arkánních krystalů',
    isMain: false,
    giverNpcId: 'npc_herbalist',
    description: 'Získej 3 Arkánní krystaly z Křišťálových jeskyní pro výzkum proti Přítmí.',
    objective: {
      id: 'obj_s4',
      description: 'Natěž 3 Arkánní krystaly',
      type: 'collect',
      targetId: 'mat_crystal',
      required: 3,
    },
    rewardXp: 420,
    rewardGold: 300,
    rewardReputation: 30,
    rewardItemDefId: 'crown_of_caverns',
  },
  {
    id: 'side_goblin_patrol',
    title: 'Hlídka z Mlžného brodu',
    isMain: false,
    giverNpcId: 'npc_mf_scout',
    description: 'Goblini ohrožují lesní brod západně od Útočiště. Vyčisti okolí od 4 goblinů.',
    objective: {
      id: 'obj_s5',
      description: 'Poraz 4 Lesní gobliny',
      type: 'kill',
      targetId: 'goblin',
      required: 4,
    },
    rewardXp: 165,
    rewardGold: 110,
    rewardReputation: 20,
    rewardItemDefId: 'forest_axe',
  },
  {
    id: 'side_dark_knights',
    title: 'Zkáza černé gardy',
    isMain: false,
    giverNpcId: 'npc_sm_chronicler',
    description: 'Ve Starých ruinách a kolem Katakomb hlídkují prokletí rytíři. Poraz 3 z nich.',
    objective: {
      id: 'obj_s6',
      description: 'Poraz 3 Prokleté rytíře',
      type: 'kill',
      targetId: 'dark_knight',
      required: 3,
    },
    rewardXp: 520,
    rewardGold: 360,
    rewardReputation: 40,
    rewardItemDefId: 'obsidian_greataxe',
  },
  {
    id: 'side_lore_hunter',
    title: 'Tajemství runových obelisků',
    isMain: false,
    giverNpcId: 'npc_sm_chronicler',
    description: 'V každém dungeonu stojí prastarý runový obelisk s útržkem kroniky Pána zla. Najdi a přečti alespoň 3 z nich.',
    objective: {
      id: 'obj_lore_3',
      description: 'Přečti 3 runové obelisky v dungeonech',
      type: 'lore',
      targetId: 'any',
      required: 3,
    },
    rewardXp: 380,
    rewardGold: 260,
    rewardReputation: 35,
    rewardItemDefId: 'ruby_amulet',
  },

  // REPEATABLE ENDGAME BOUNTIES (Endless Replayability!)
  {
    id: 'bounty_wolves',
    title: 'Zakázka: Lov stínových vlků',
    isMain: false,
    repeatable: true,
    giverNpcId: 'npc_mf_scout',
    description: 'Opakovatelná zakázka hraničářů z Mlžného brodu. Poraz 6 vlků pro zlato, XP a reputaci.',
    objective: {
      id: 'obj_b1',
      description: 'Poraz 6 Stínových vlků',
      type: 'kill',
      targetId: 'wolf',
      required: 6,
    },
    rewardXp: 150,
    rewardGold: 130,
    rewardReputation: 15,
  },
  {
    id: 'bounty_spiders',
    title: 'Zakázka: Jeskynní nebezpečí',
    isMain: false,
    repeatable: true,
    giverNpcId: 'npc_merchant',
    description: 'Opakovatelná zakázka pro zkušené dobrodruhy. Sniž stav jeskynních pavouků a získej bohatou odměnu.',
    objective: {
      id: 'obj_b2',
      description: 'Poraz 6 Jeskynních pavouků',
      type: 'kill',
      targetId: 'spider',
      required: 6,
    },
    rewardXp: 290,
    rewardGold: 240,
    rewardReputation: 25,
  },
  {
    id: 'bounty_knights',
    title: 'Zakázka: Zlomení černé gardy',
    isMain: false,
    repeatable: true,
    giverNpcId: 'npc_sm_chronicler',
    description: 'Opakovatelná zakázka veteránů z Kamenného trhu. Likviduj prokleté rytíře a získej elitní zlato i zkušenosti.',
    objective: {
      id: 'obj_b3',
      description: 'Poraz 4 Prokleté rytíře',
      type: 'kill',
      targetId: 'dark_knight',
      required: 4,
    },
    rewardXp: 460,
    rewardGold: 390,
    rewardReputation: 35,
  },

  // OPTIONAL DELIVER & ABANDONED MINI-BOSS SIDE QUESTS
  {
    id: 'side_deliver_herbs',
    title: 'Poustevníkův lék z hvozdu',
    isMain: false,
    giverNpcId: 'npc_hermit_w',
    description: 'Poustevník Mirek žijící mimo město potřebuje 4 Měsíční byliny na mast proti kletbě. (Při odevzdání se suroviny odebírají.)',
    objective: {
      id: 'obj_dh',
      description: 'Dones 4 Měsíční byliny',
      type: 'collect',
      targetId: 'mat_herb',
      required: 4,
    },
    rewardXp: 210,
    rewardGold: 180,
    rewardReputation: 25,
    rewardItemDefId: 'op_titan_elixir',
  },
  {
    id: 'side_deliver_crystals',
    title: 'Zářivé krystaly pro Radnici',
    isMain: false,
    giverNpcId: 'npc_captain_roland',
    description: 'Kapitán Roland shání 3 Arkánní krystaly na posílení městských luceren a zbroje rytířů.',
    objective: {
      id: 'obj_dc',
      description: 'Odevzdej 3 Arkánní krystaly',
      type: 'collect',
      targetId: 'mat_crystal',
      required: 3,
    },
    rewardXp: 340,
    rewardGold: 290,
    rewardReputation: 35,
    rewardItemDefId: 'op_gilded_shield',
  },
  {
    id: 'side_bandit_chief',
    title: 'Hon na Rudovouse',
    isMain: false,
    giverNpcId: 'npc_captain_roland',
    description: 'V opuštěném táboře banditů nedaleko Útočiště řádí mini-boss Rudovous. Zastav jeho nájezdy!',
    objective: {
      id: 'obj_bc',
      description: 'Vyčisti Tábor banditů nebo poraz 4 gobliny/vlky',
      type: 'kill',
      targetId: 'goblin',
      required: 4,
    },
    rewardXp: 390,
    rewardGold: 340,
    rewardReputation: 40,
    rewardItemDefId: 'op_emerald_bow',
  },
  {
    id: 'side_chapel_ghost',
    title: 'Temnota v Prokleté kapli',
    isMain: false,
    giverNpcId: 'npc_hermit_e',
    description: 'V ruinách Prokleté kaple se zjevuje Duch staré kaple. Zlom kletbu a poraz 5 kostlivců.',
    objective: {
      id: 'obj_cg',
      description: 'Poraz 5 Kostlivých bojovníků',
      type: 'kill',
      targetId: 'skeleton',
      required: 5,
    },
    rewardXp: 420,
    rewardGold: 360,
    rewardReputation: 40,
    rewardItemDefId: 'op_phoenix_amulet',
  },
  {
    id: 'side_world_explorer',
    title: 'Kroky za okrajem světa',
    isMain: false,
    giverNpcId: 'npc_elder',
    description: 'Na východním konci říše stojí Brána světů vedoucí do Popelavého pohoří. Najdi v dungeonech nebo ruinách další záznamy!',
    objective: {
      id: 'obj_we',
      description: 'Přečti 5 runových obelisků Kroniky',
      type: 'lore',
      targetId: 'any',
      required: 5,
    },
    rewardXp: 680,
    rewardGold: 540,
    rewardReputation: 60,
    rewardItemDefId: 'op_storm_greatsword',
  },
  // --- KAPITOLA I: KDYŽ ZHASNE PŘÍTMÍ (Lumerie – Javorov) ---
  {
    id: 'javorov_01_candles',
    chapter: 1,
    title: 'Poslední svíce',
    isMain: true,
    giverNpcId: 'npc_elder',
    description: 'Svíce v Kostele Tichého plamene začaly samy od sebe zhasínat šedým kouřem. Otec Radovan Veleš tě prosí, abys nasbíral léčivé byliny a voskový mech na nové obřadní knoty.',
    objective: {
      id: 'obj_jav_01',
      description: 'Nasbírej 3 Léčivé byliny kolem Javorova',
      type: 'collect',
      targetId: 'mat_herb',
      required: 3,
    },
    rewardXp: 140,
    rewardGold: 95,
    rewardReputation: 15,
    rewardFaction: { id: 'sanctuary_militia', delta: 12 },
    stageLog: [
      'Otec Radovan Veleš si všiml, že knoty zhasínají bez průvanu.',
      'Dones mu čerstvé byliny z okolních luk a lesního kraje.',
    ],
  },
  {
    id: 'javorov_02_garden',
    chapter: 1,
    title: 'Popel v zahradě',
    isMain: true,
    giverNpcId: 'npc_herbalist',
    prerequisiteQuestId: 'javorov_01_candles',
    description: 'Sestra Bohdana našla v klášterní bylinkové zahradě kruhy studeného popela. Něco v lesním okraji děsí zvěř a ničí posvátné záhony. Vyžeň hrozbu za palisádou.',
    objective: {
      id: 'obj_jav_02',
      description: 'Poraz 3 lesní nestvůry (vlky nebo gobliny)',
      type: 'kill',
      targetId: 'forest_any',
      required: 3,
    },
    rewardXp: 190,
    rewardGold: 130,
    rewardReputation: 20,
    rewardFaction: { id: 'forest_wardens', delta: 15 },
    rewardItemDefId: 'at_clarity_tonic',
    stageLog: [
      'V záhonech u kostela se přes noc objevuje podivný šedý popel.',
      'Stopy vedou k divoké zvěři za severní bránou Javorova.',
    ],
  },
  {
    id: 'javorov_03_book',
    chapter: 1,
    title: 'Kniha bez poslední stránky',
    isMain: true,
    giverNpcId: 'npc_otec_silvan',
    prerequisiteQuestId: 'javorov_01_candles',
    description: 'Otec Silvan Orl objevil v kronice řádu vytržený list o prvním zvonění pod Javorovem. Najdi a přečti alespoň jednu runovou desku, aby mohl ověřit starou legendu o Přítmí.',
    objective: {
      id: 'obj_jav_03',
      description: 'Přečti 1 runový záznam Kroniky v ruinách či jeskyni',
      type: 'lore',
      targetId: 'any',
      required: 1,
    },
    rewardXp: 230,
    rewardGold: 155,
    rewardReputation: 25,
    rewardFaction: { id: 'chroniclers', delta: 20 },
    stageLog: [
      'Někdo před lety úmyslně vytrhl konec zápisu o kryptě pod kostelem.',
      'Runové obelisky kolem Javorova uchovávají původní svědectví.',
    ],
  },
  {
    id: 'javorov_04_sickness',
    chapter: 1,
    title: 'Nemoc bez horečky',
    isMain: true,
    giverNpcId: 'npc_sestra_elira',
    description: 'Sestra Elira ošetřuje dva vesničany, kteří nemají horečku, ale jejich stíny slábnou a mluví ze sna o podzemních zvonech. Přines jí silné byliny na očistný odvar.',
    objective: {
      id: 'obj_jav_04',
      description: 'Přines 3 Léčivé byliny pro ošetřovnu',
      type: 'collect',
      targetId: 'mat_herb',
      required: 3,
    },
    rewardXp: 210,
    rewardGold: 140,
    rewardReputation: 20,
    rewardItemDefId: 'at_bandage',
    stageLog: [
      'Nemocní v kostele šeptají cizím hlasem vždy kolem půlnoci.',
      'Sestra Elira věří, že odvar utiší jejich mysl dřív než udeří tma.',
    ],
  },
  {
    id: 'javorov_05_bells',
    chapter: 1,
    title: 'Zvony, které nikdo neslyší',
    isMain: true,
    giverNpcId: 'npc_sestra_tereza',
    prerequisiteQuestId: 'javorov_01_candles',
    description: 'Sestra Tereza každou noc slyší tiché údery zvonu z podlahy pod oltářem. Na hřbitově i v kryptě se probouzejí kostlivci přitahovaní tímto zvukem. Utiš jejich stráž.',
    objective: {
      id: 'obj_jav_05',
      description: 'Poraz 2 Kostlivé bojovníky',
      type: 'kill',
      targetId: 'skeleton',
      required: 2,
    },
    rewardXp: 260,
    rewardGold: 185,
    rewardReputation: 25,
    stageLog: [
      'Tereza přísahá, že podzemní zvon bije vždy o jeden úder pomaleji než ten věžní.',
      'Vyčisti první nemrtvé, kteří vylézají ze hřbitovní krypty.',
    ],
  },
  {
    id: 'javorov_06_crypt',
    chapter: 1,
    title: 'Krypta pod kostelem',
    isMain: true,
    giverNpcId: 'npc_elder',
    prerequisiteQuestId: 'javorov_05_bells',
    description: 'Vstup do Krypty pod kostelem Tichého plamene se znovu otevřel! Uvnitř čeká mini-boss Zvoník bez tváře a jeho stráž. Sestup do podzemí a zlom temnou ozvěnu.',
    objective: {
      id: 'obj_jav_06',
      description: 'Poraz 4 Kostlivce v Kryptě pod kostelem nebo na hřbitově',
      type: 'kill',
      targetId: 'skeleton',
      required: 4,
    },
    rewardXp: 380,
    rewardGold: 290,
    rewardReputation: 40,
    rewardFaction: { id: 'sanctuary_militia', delta: 25 },
    rewardItemDefId: 'op_gilded_shield',
    stageLog: [
      'Vstup najdeš přímo u Kostela Tichého plamene na západním konci Javorova [F].',
      'Zvoník bez tváře chrání rozbitou pečeť Přítmí.',
    ],
  },
  {
    id: 'javorov_07_messenger',
    chapter: 1,
    title: 'Posel do Vesperhradu',
    isMain: true,
    giverNpcId: 'npc_elder',
    prerequisiteQuestId: 'javorov_06_crypt',
    description: 'Zvon pod Javorovem konečně zmlkl, ale jeho puklina ukazuje, že podobná znamení se šíří celou Lumerií. Shromáždi další dva runové záznamy pro zprávu králi Aldemarovi III. a arciknězi Damiánu Veyrovi ve Vesperhradu.',
    objective: {
      id: 'obj_jav_07',
      description: 'Přečti 2 runové desky Kroniky jako důkaz pro Vesperhrad',
      type: 'lore',
      targetId: 'any',
      required: 2,
    },
    rewardXp: 460,
    rewardGold: 360,
    rewardReputation: 50,
    rewardFaction: { id: 'chroniclers', delta: 30 },
    rewardItemDefId: 'op_rune_ring',
    stageLog: [
      'Otec Radovan pečetí dopis pro krále Aldemara III. a arcikněze Damiána Veyra.',
      'Až nasbíráš svědectví, cesta přes Stříbrobrod povede až do hlavního města.',
    ],
  },
  // --- OSOBNÍ PŘÍBĚHY OBYVATEL JAVOROVA ---
  {
    id: 'javorov_havel_bell',
    title: 'Železo pro zvon',
    isMain: false,
    giverNpcId: 'npc_blacksmith',
    description: 'Kovář Havel slíbil kostelu, že opraví prasklé srdce hlavního zvonu, ale nemá dost kvalitní železné rudy. Přines mu ji, aby se Javorov znovu dočkal jasného hlasu.',
    objective: {
      id: 'obj_jav_havel',
      description: 'Přines kováři Havlovi 3 kusy Železné rudy',
      type: 'collect',
      targetId: 'mat_iron',
      required: 3,
    },
    rewardXp: 180,
    rewardGold: 165,
    rewardReputation: 18,
    rewardFaction: { id: 'merchant_guild', delta: 12 },
  },
  {
    id: 'javorov_vavrinec_graves',
    title: 'Otevřené hroby',
    isMain: false,
    giverNpcId: 'npc_gravekeeper_matej',
    description: 'Hrobník Vavřinec našel za rozbřesku tři náhrobky odsunuté zevnitř. Nebožtíci, které před léty sám pochoval, se nemohou uklidnit. Dopřej jim konečně pokoj.',
    objective: {
      id: 'obj_jav_vavrinec',
      description: 'Poraz 3 Kostlivé bojovníky',
      type: 'kill',
      targetId: 'skeleton',
      required: 3,
    },
    rewardXp: 240,
    rewardGold: 175,
    rewardReputation: 22,
    rewardFaction: { id: 'sanctuary_militia', delta: 10 },
  },
  {
    id: 'javorov_vilem_honey',
    title: 'Černý med',
    isMain: false,
    giverNpcId: 'npc_vilem',
    description: 'Včelař Vilém se obává o své úly u lesního lemu — z lesa se do nich stahují obří pavouci a med v plástech zčernal jako dehet. Vyčisti okolí jeho stanoviště.',
    objective: {
      id: 'obj_jav_vilem',
      description: 'Poraz 2 Lesní pavouky',
      type: 'kill',
      targetId: 'spider',
      required: 2,
    },
    rewardXp: 205,
    rewardGold: 150,
    rewardReputation: 18,
    rewardFaction: { id: 'forest_wardens', delta: 12 },
    rewardItemDefId: 'at_antidote',
  },
  {
    id: 'javorov_bretislav_dog',
    title: 'Ztracený lovecký pes',
    isMain: false,
    giverNpcId: 'npc_bretislav',
    description: 'Lovec Břetislav se z lesa vrátil bez svého věrného psa Broka. Narazil tam na nezvykle divokou smečku vlků, která se nebála ohně. Rozbij smečku, ať se může vrátit po stopě.',
    objective: {
      id: 'obj_jav_bretislav',
      description: 'Poraz 3 Stínové vlky',
      type: 'kill',
      targetId: 'wolf',
      required: 3,
    },
    rewardXp: 220,
    rewardGold: 170,
    rewardReputation: 22,
    rewardFaction: { id: 'forest_wardens', delta: 18 },
  },
  {
    id: 'javorov_jakub_mill',
    title: 'Krysy ve mlýně',
    isMain: false,
    giverNpcId: 'npc_farmer_jan',
    description: 'Mlynář a hospodář Jakub tvrdí, že mu v noci ze sýpky mizí pytle mouky. Nejsou to ale jen krysy — pod mlýnským náhonem se schovávají drzí goblini.',
    objective: {
      id: 'obj_jav_jakub',
      description: 'Poraz 3 Gobliny v okolí Javorova',
      type: 'kill',
      targetId: 'goblin',
      required: 3,
    },
    rewardXp: 195,
    rewardGold: 145,
    rewardReputation: 16,
    rewardFaction: { id: 'merchant_guild', delta: 10 },
  },
  // --- REGIONÁLNÍ ÚKOLY LUMERIE (Borový Dvůr, Stříbrobrod, Podskalí) ---
  {
    id: 'lumerie_borovy_wood',
    title: 'Dřevo pro Borový Dvůr',
    isMain: false,
    giverNpcId: 'npc_mf_woodcutter',
    description: 'Dřevorubec Zdeněk z Borového Dvora potřebuje nahradit dřevo z rozbité fůry, aby mohl včas vyspravit severní palisádu proti vlkům.',
    objective: {
      id: 'obj_lum_borovy',
      description: 'Nasbírej 4 kusy Kvalitního dřeva',
      type: 'collect',
      targetId: 'mat_wood',
      required: 4,
    },
    rewardXp: 230,
    rewardGold: 185,
    rewardReputation: 20,
    rewardFaction: { id: 'forest_wardens', delta: 18 },
  },
  {
    id: 'lumerie_stribrobrod_wolves',
    title: 'Vlčí stezka u Stříbrobrodu',
    isMain: false,
    giverNpcId: 'npc_sm_guard',
    description: 'Mostní strážce Jaroslav žádá o pomoc na západní obchodní cestě — smečky stínových vlků ohrožují formany vezoucí zboží do Vesperhradu.',
    objective: {
      id: 'obj_lum_stribro',
      description: 'Poraz 4 Stínové vlky',
      type: 'kill',
      targetId: 'wolf',
      required: 4,
    },
    rewardXp: 290,
    rewardGold: 230,
    rewardReputation: 28,
    rewardFaction: { id: 'sanctuary_militia', delta: 18 },
  },
  {
    id: 'lumerie_podskali_crystals',
    title: 'Krystaly z Podskalí',
    isMain: false,
    giverNpcId: 'npc_cw_miner',
    description: 'Předák horníků Tobiáš potřebuje modré krystaly pro posílení luceren v zavalených šachtách, kde pod skálou zní tajemná ozvěna zvonu.',
    objective: {
      id: 'obj_lum_podskali',
      description: 'Nasbírej 2 Runové krystaly',
      type: 'collect',
      targetId: 'mat_crystal',
      required: 2,
    },
    rewardXp: 360,
    rewardGold: 310,
    rewardReputation: 34,
    rewardFaction: { id: 'chroniclers', delta: 22 },
  },
  // --- KAPITOLA II: SRDCE VESPERHRADU (Království Lumerie) ---
  {
    id: 'vesper_01_audience',
    chapter: 2,
    title: 'Audience u krále Aldemara III.',
    isMain: true,
    giverNpcId: 'npc_king_aldemar',
    description: 'Král Aldemar III. tě přijal na nádvoří Vesperhradu. Chce ověřit zprávy z Javorova i východních ruin dřív, než generál Oskar Vran uzavře cesty celého království. Přines důkaz z runových desek.',
    objective: {
      id: 'obj_vesp_01',
      description: 'Přečti 3 runové záznamy Kroniky pro královskou radu',
      type: 'lore',
      targetId: 'any',
      required: 3,
    },
    rewardXp: 420,
    rewardGold: 340,
    rewardReputation: 40,
    rewardFaction: { id: 'sanctuary_militia', delta: 25 },
    stageLog: [
      'Král Aldemar III. tě pověřil shromážděním nezávislých důkazů mimo vliv generála Vrana.',
      'Runové obelisky najdeš v kryptách, opuštěných stavbách i pod Velkým chrámem.',
    ],
  },
  {
    id: 'vesper_02_archive',
    chapter: 2,
    title: 'Zapečetěná knihovna',
    isMain: true,
    giverNpcId: 'npc_livia_soren',
    description: 'Archivářka Livia Sorenová našla odkaz na ztracenou mapu zvonů Přítmí, ale stránky nesou stopu krystalického prachu. Přines jí 2 arkánní krystaly, aby odpečetila neviditelný inkoust.',
    objective: {
      id: 'obj_vesp_02',
      description: 'Přines Livii Sorenové 2 Runové krystaly',
      type: 'collect',
      targetId: 'mat_crystal',
      required: 2,
    },
    rewardXp: 460,
    rewardGold: 360,
    rewardReputation: 42,
    rewardFaction: { id: 'chroniclers', delta: 30 },
    rewardItemDefId: 'at_clarity_tonic',
    stageLog: [
      'Livia Sorenová odhalila tajný pergamen mezi spisy starého řádu.',
      'Arkánní krystaly vytěžíš v okolí Podskalí nebo uvnitř jeskyní.',
    ],
  },
  {
    id: 'vesper_03_temple_crypt',
    chapter: 2,
    title: 'Stín pod Velkým chrámem',
    isMain: true,
    giverNpcId: 'npc_archpriest_damian',
    description: 'Arcikněz Damián Veyr přiznal, že pečeť v Podzemí Velkého chrámu Přítmí [F] praskla a odpadlý inkvizitor Morvran znovu probudil své strážce. Sestup pod chrám a zlom jeho černou gardu.',
    objective: {
      id: 'obj_vesp_03',
      description: 'Poraz 4 Kostlivce nebo strážce v Podzemí Velkého chrámu',
      type: 'kill',
      targetId: 'skeleton',
      required: 4,
    },
    rewardXp: 580,
    rewardGold: 450,
    rewardReputation: 55,
    rewardFaction: { id: 'chroniclers', delta: 28 },
    rewardItemDefId: 'op_paladin_hammer',
    stageLog: [
      'Vstup do Podzemí Velkého chrámu Přítmí najdeš na západě vesperhradského náměstí [F].',
      'Kacířský Inkvizitor Morvran střeží nejstarší kroniku řádu.',
    ],
  },
  {
    id: 'vesper_04_vran_border',
    title: 'Rozkaz generála Vrana',
    isMain: false,
    giverNpcId: 'npc_general_oskar',
    description: 'Generál Oskar Vran žádá rázný zásah na severovýchodní královské stezce, kde černí rytíři ohrožují zásobování Vesperhradu.',
    objective: {
      id: 'obj_vesp_04',
      description: 'Poraz 3 Temné rytíře',
      type: 'kill',
      targetId: 'dark_knight',
      required: 3,
    },
    rewardXp: 520,
    rewardGold: 420,
    rewardReputation: 45,
    rewardFaction: { id: 'sanctuary_militia', delta: 30 },
    rewardItemDefId: 'op_gilded_shield',
  },
  {
    id: 'vesper_05_borivoj_steel',
    title: 'Královská ocel pro Vesperhrad',
    isMain: false,
    giverNpcId: 'npc_vesper_blacksmith',
    description: 'Mistr zbrojíř Bořivoj chce ukovat slavnostní čepel na počest spojenectví Vesperhradu a Javorova. Dones mu vzácnou mithrilovou rudu z horských šachet.',
    objective: {
      id: 'obj_vesp_05',
      description: 'Přines Mistrovi Bořivojovi 3 kusy Mithrilové rudy',
      type: 'collect',
      targetId: 'mat_mithril',
      required: 3,
    },
    rewardXp: 440,
    rewardGold: 390,
    rewardReputation: 38,
    rewardFaction: { id: 'merchant_guild', delta: 25 },
  },
];

/**
 * 8 Ancient Runic Lore Tablets hidden inside the 8 dungeons of Přítmí.
 * Pieces together the full tragedy behind Malakor's return and the fall of the Old Guard.
 */
export const LORE_ENTRIES: LoreEntry[] = [
  {
    id: 'lore_wolves',
    dungeonId: 'dng_wolves',
    chapterLabel: 'Útržek I · Šeptající hvozd',
    title: 'Přísaha posledního lovce',
    author: 'Hraničář Tomaš',
    text: 'Vlci v tomto doupěti nebyli vždy krvežízniví. Jakmile rudý měsíc vystoupal nad východní Citadelu, jejich oči zežloutly a začali naslouchat cizímu šepotu z podzemí. Kdo chce přežít hlubší jeskyně, ať uctívá oheň a kovářskou ocel.',
    accentColor: '#4ade80',
  },
  {
    id: 'lore_treant',
    dungeonId: 'dng_treant',
    chapterLabel: 'Útržek II · Háj Prokletého Enta',
    title: 'Spálené kořeny',
    author: 'Druidka Alina',
    text: 'Prastarý Strážce hvozdu po staletí chránil pramen u Javorova. Pak Malakorův posel vryl do jeho kmene první pečeť Přítmí. Kořeny zčernaly a moudrý les se proměnil v past. Očisti jeho srdce ohněm i mečem, jinak hvozd pohltí i samotnou vesnici.',
    accentColor: '#86efac',
  },
  {
    id: 'lore_crypt',
    dungeonId: 'dng_crypt',
    chapterLabel: 'Útržek III · Krypta zapomenutých',
    title: 'Pečeť první gardy',
    author: 'Kapitán Vít',
    text: 'Uložili jsme sem padesát mužů, kteří bránili mosty před pádem království. Slíbili jsme, že jejich klid nikdo nenaruší. Nyní slyšíme chrastění kroužkových zbrojí za zamčenými branami. Malakor nepouští ani mrtvé.',
    accentColor: '#94a3b8',
  },
  {
    id: 'lore_catacombs',
    dungeonId: 'dng_catacombs',
    chapterLabel: 'Útržek IV · Katakomby staré gardy',
    title: 'Tajemství Stříbrobrodu',
    author: 'Kronikář Ota',
    text: 'Pod dnešním Stříbrobrodem vedly tajné chodby přímo pod základy Citadely. Když se staří rytíři pokusili zničit trůn zevnitř, země se propadla a jejich vlastní brnění je uvěznilo ve tmě. Pouze statečný hrdina může jejich kletbu zlomit.',
    accentColor: '#38bdf8',
  },
  {
    id: 'lore_crystal_abyss',
    dungeonId: 'dng_crystal_abyss',
    chapterLabel: 'Útržek V · Křišťálová propast',
    title: 'Zpívající žíly země',
    author: 'Mág Benedikt',
    text: 'Arkánní krystaly nejsou pouhým kamenem — pamatují si první světlo před příchodem Přítmí. Vyrobili jsme z nich ochranné runy pro Javorov i Vesperhrad. Kdyby padla i tato propast, štíty nad našimi domovy zhasnou během jediné noci.',
    accentColor: '#c084fc',
  },
  {
    id: 'lore_golem',
    dungeonId: 'dng_golem',
    chapterLabel: 'Útržek VI · Sál Obsidiánového Golema',
    title: 'Srdce z kamene a popela',
    author: 'Stavitel Křesomysl',
    text: 'Golema jsme vytesali, aby střežil bránu do sopečného průsmyku. Když však jeho obsidiánové jádro zasáhl krvavý paprsek Malakorovy věže, obrátil se proti svým tvůrcům. Jeho úder drtí i tu nejtěžší plátovou zbroj — hbitost a blok jsou tvou jedinou šancí.',
    accentColor: '#a855f7',
  },
  {
    id: 'lore_fire_den',
    dungeonId: 'dng_fire_den',
    chapterLabel: 'Útržek VII · Ohnivá jáma Citadely',
    title: 'Kováři Pána zla',
    author: 'Zápis zajatce',
    text: 'Tady v žáru magmatu kují prokletí rytíři čepele pro návrat svého pána. Každá kapka lávy sytí jejich krvavou magii. Pokud se chceš dostat až do Trůnní síně, nesmíš podcenit jejich houževnatost ani sílu ohnivých pastí.',
    accentColor: '#f97316',
  },
  {
    id: 'lore_malakor',
    dungeonId: 'dng_malakor',
    chapterLabel: 'Útržek VIII · Trůnní síň Malakora',
    title: 'Poslední proroctví Lumerie',
    author: 'Král Aldemar III. (pečeť)',
    text: 'Pán zla Malakor věří, že temnota nikdy neumírá — jen čeká na další slabost člověka. Ty jsi však prošel Javorovem, Borovým Dvorem, Stříbrobrodem i Podskalím a spojil celé království. Dnes nepíšeme konec našeho světa, ale jeho nový začátek!',
    accentColor: '#ef4444',
  },
  // --- LUMERIE: Krypta pod kostelem & opuštěné stavby ---
  {
    id: 'lore_javorov_crypt',
    dungeonId: 'javorov_crypt',
    chapterLabel: 'Kapitola I · Javorov',
    title: 'Přísaha Zvoníka bez tváře',
    author: 'Vytržený list Otce Silvana',
    text: 'Před padesáti lety se ve Vesperhradu rozhodlo, že první zvon Přítmí nesmí nikdy ustat. Zvoník, který slíbil udržovat rovnováhu pod Javorovem, zapomněl své jméno i tvář — a když jeho provaz pukl, tma pod oltářem se začala probouzet. Odnes tento přepis Otci Radovanovi.',
    accentColor: '#fbbf24',
  },
  {
    id: 'lore_abnd_cottage',
    dungeonId: 'abnd_cottage',
    chapterLabel: 'Deník · Západní stezka',
    title: 'Stínový lupič Křivan',
    author: 'Neznámý forman',
    text: 'Chýše patřila dřevorubci, který přestal platit daň do Stříbrobrodu. Když utekl, nastěhoval se sem Křivan se svou bandou. V podlaze prý ukrývají část zboží, které zmizelo z karavan na cestě k Borovému Dvoru.',
    accentColor: '#fb923c',
  },
  {
    id: 'lore_abnd_bandits',
    dungeonId: 'abnd_bandits',
    chapterLabel: 'Hlášení · Královská stráž',
    title: 'Rudovousův dopis',
    author: 'Posel generála Oskara Vrana',
    text: 'Zapečetěný svitek nalezený ve stanu banditů nařizuje sledovat všechny pocestné z Javorova do Vesperhradu. Někdo vysoce postavený zřejmě využívá nepokoje na cestách, aby ospravedlnil zvýšení mýta i posílení posádek.',
    accentColor: '#f87171',
  },
  {
    id: 'lore_abnd_watchtower',
    dungeonId: 'abnd_watchtower',
    chapterLabel: 'Záznam · Stará hlídka',
    title: 'Poslední noční směna',
    author: 'Desátník Prokop',
    text: 'Na věži jsme viděli modrý záblesk od hor u Podskalí přesně ve stejnou chvíli, kdy se poprvé rozhoupal zvon pod Javorovem. Věděli jsme, že kamenné zdi nás před ozvěnou neochrání.',
    accentColor: '#38bdf8',
  },
  {
    id: 'lore_abnd_chapel',
    dungeonId: 'abnd_chapel',
    chapterLabel: 'Zápis · Řád Tichého plamene',
    title: 'Rozloučení u Prokleté kaple',
    author: 'Mnich Ambrož',
    text: 'Zde jsme se loučili se strážci, kteří padli na východní cestě. Když zhasla hlavní svíce, jejich věrný velitel odmítl odejít do ticha. Jeho duch stále střeží relikviář před těmi, kdo nemají čisté srdce.',
    accentColor: '#c084fc',
  },
  {
    id: 'lore_abnd_manor',
    dungeonId: 'abnd_manor',
    chapterLabel: 'Listina · Zřícený statek',
    title: 'Pád rodu ze Stříbrobrodu',
    author: 'Kronikář Matěj',
    text: 'Tento statek zásoboval polovinu Javorova obilím i koňmi. Po požáru, který vypukl jedné bezvětrné noci, majitelé beze stopy zmizeli směrem k hlavnímu městu. Jen prázdné klece ve sklepě napovídají, že sem někdo snesl poklady ze starých ruin.',
    accentColor: '#94a3b8',
  },
  {
    id: 'lore_cave_mountain',
    dungeonId: 'cave_mountain',
    chapterLabel: 'Záznam · Horská jeskyně ozvěn',
    title: 'Dech kamenné hlubiny',
    author: 'Předák horníků Tobiáš',
    text: 'Stěny téhle jeskyně nejsou vlhké jen od deště — rozeznívají se stejně jako hluboká šachta pod Podskalím. Kdo naslouchá dost dlouho, uslyší v ozvěně šepot vzdálených kovářských kladiv z Citadely.',
    accentColor: '#67e8f9',
  },
  {
    id: 'lore_vesper_temple_crypt',
    dungeonId: 'vesper_temple_crypt',
    chapterLabel: 'Kapitola II · Vesperhrad',
    title: 'Zpověď Inkvizitora Morvrana',
    author: 'Zakázaný spis Velkého chrámu',
    text: 'Arcikněz Damián Veyr mě sem nechal zazdít, protože jsem nahlas řekl pravdu: pět zvonů Lumerie nestřeží světlo před tmou, ale udržuje prastarou bránu pod Citadelou zavřenou. Když selže zvon v Javorově, selže i štít Vesperhradu. Král Aldemar III. musí znát celou pravdu!',
    accentColor: '#a855f7',
  },
  // --- NALEZENÉ LISTINY A DENÍKY Z TÁBORŮ NEPŘÁTEL, OPUŠTĚNÝCH VESNIC A CITADELY ---
  {
    id: 'lore_camp_bandit_wagon',
    dungeonId: 'overworld_camp_bandits',
    chapterLabel: 'Nalezený dopis · Tábor u Rozbitého vozu',
    title: 'Rozkaz k přepadení kupeckých povozů',
    author: 'Velitel lupičů Hynek',
    text: 'Rozkaz pro všechny chlapy u vozů: každý povoz jedoucí ze Stříbrobrodu do Javorova odstavte za zatáčkou a zásoby naložte na naše dva vagony. Kupci říkají, že za nás platí jen překupníci, ale truhla s železem má jít dál na východ ke Černému konvoji. Kdo se vyptává, dostane šíp mezi žebra.',
    accentColor: '#f59e0b',
  },
  {
    id: 'lore_camp_black_convoy',
    dungeonId: 'overworld_camp_convoy',
    chapterLabel: 'Nalezený rozkaz · Černý konvoj Přítmí',
    title: 'Soupis zrekvírované oceli pro Citadelu',
    author: 'Kapitán Černohlav (pečeť Rudé gardy)',
    text: 'Třetí vagon je naložen kovářskými kleštěmi, okovy a krystaly vyrvanými ze starých ruin. Deset našich mužů hlídá konvoj dnem i nocí — nesmíme ztratit ani jedinou bednu. Inkvizitor Mordecai osobně slíbil, že jakmile kovárny pod Citadelou dostanou plnou zásilku, žádná vesnice v Lumerii neobstojí.',
    accentColor: '#ef4444',
  },
  {
    id: 'lore_camp_siege_pass',
    dungeonId: 'overworld_camp_siege',
    chapterLabel: 'Polní hlášení · Obléhací ležení v Podhůří',
    title: 'Plán útoku na hornické Podskalí',
    author: 'Obléhací důstojník Radek',
    text: 'Vozy s beranidly a zásobami černého prachu dorazily pod skály za mlhy. Horníci v Podskalí netuší, že náš tábor leží jen půl dne pochodu nad jejich šachtami. Až padne příští novoluní, zasypeme hlavní cestu do Vesperhradu a odřízneme krále od mithrilové rudy.',
    accentColor: '#a855f7',
  },
  {
    id: 'lore_camp_red_guard',
    dungeonId: 'overworld_camp_redguard',
    chapterLabel: 'Krvavá listina · Tábor Rudé gardy',
    title: 'Přísaha před branami Pána zla',
    author: 'Polní maršál Rudé gardy',
    text: 'Zde končí země smrtelníků. Za našimi vozy a ohništi už stojí jen pětipatrová Citadela Pána zla Malakora. Každý z dvanácti mužů mé přední stráže přísahal, že žádný poutník ani královský rytíř neprojde živý k první bráně. Malakorova síla dosáhla vrcholu — ani nejlepší ocel Vesperhradu nezadrží jeho čepel.',
    accentColor: '#f43f5e',
  },
  {
    id: 'lore_ghost_popeliste',
    dungeonId: 'overworld_village_popeliste',
    chapterLabel: 'Ohořelý deník · Opuštěná vesnice Spálené Popeliště',
    title: 'Noc, kdy přitáhla černá jízda',
    author: 'Rychtář Jakub z Popeliště',
    text: 'Přišli bez varování před svítáním — ne obyčejní lupiči, ale jezdci v černých pláštích s rudou korouhví Přítmí. Hledali starou pečeť, kterou můj děd ukryl pod kamennou studnou. Když jsme ji nevydali, zapálili chalupy a zavolali z mlhy přízraky. Kdo najde tento papír: neodcházej bez světla, duchové našich sousedů stále bloudí mezi troskami.',
    accentColor: '#38bdf8',
  },
  {
    id: 'lore_ghost_mlzna',
    dungeonId: 'overworld_village_mlzna',
    chapterLabel: 'Zvlhlý dopis · Prokletá osada Mlžná Zátoka',
    title: 'Poslední vzkaz pro bratra v Javorově',
    author: 'Mlynářka Klára',
    text: 'Milý bratře, pokud toto čteš, z Mlžné Zátoky nezbyl jediný živý člověk. Z močálu připlula šedá mlha a s ní kultisté, kteří na našem hřbitově četli zakázané modlitby. Do rána se mrtví zvedli z hrobů a studna zčernala. Utíkám k javorovskému mlýnu, ale kroky za mnou jsou příliš blízko...',
    accentColor: '#67e8f9',
  },
  {
    id: 'lore_ghost_ticha',
    dungeonId: 'overworld_village_ticha',
    chapterLabel: 'Roztržená kronika · Tichá Osada u Starého mostu',
    title: 'Pád kupeckého statku u mostu',
    author: 'Písař Oldřich',
    text: 'Tichá Osada žila z mýta a obchodu se Stříbrobrodem přes sto let. Pak sem jedné noci vpadl zlobr vedený temnými kněžími a zničil panský dvůr i kapličku. Obyvatelé se zamkli ve sklepech, ale kletba Přítmí proměnila celý dvůr v hrobku. Truhlu s cechovním zlatem jsme ukryli mezi troskami severního domu.',
    accentColor: '#94a3b8',
  },
  {
    id: 'lore_ghost_vresoviste',
    dungeonId: 'overworld_village_vresoviste',
    chapterLabel: 'Zakrvácený pergamen · Zatracené Vřesoviště',
    title: 'Svědectví posledního strážce hranice',
    author: 'Seržant Bořivoj',
    text: 'Vřesoviště bývalo nejvýchodnější výspou Lumerie. Když se otevřela trhlina pod Citadelou, samotná země pukla a z popela vystoupili Žneci duší a lichové. Moje četa držela náves čtyři hodiny, aby staří a děti stihli utéct k Podskalí. Jestli máš dost síly, pomsti náš prapor!',
    accentColor: '#c084fc',
  },
  {
    id: 'lore_citadel_f1',
    dungeonId: 'dng_malakor',
    chapterLabel: 'Citadela · Patro 1/5 (Nádvoří Krvavé brány)',
    title: 'Zápis zajatého zbrojnoše',
    author: 'Rytíř Zdeněk',
    text: 'Každé patro Citadely je zapečetěné mocí svého velitele. Tady u Krvavé brány vládne Vorak — dokud nepadne, schodiště do Kováren zkázy neotevře žádná síla. Nezapomeň léčit i své spolubojovníky; temná garda neútočí jen na tebe, ale drtí celou družinu najednou.',
    accentColor: '#ef4444',
  },
  {
    id: 'lore_citadel_f2',
    dungeonId: 'dng_malakor',
    chapterLabel: 'Citadela · Patro 2/5 (Síně Kováren zkázy)',
    title: 'Deník kovářského otroka',
    author: 'Mistr Kovář Bohuš',
    text: 'Ignaroth nás nutí tavit hvězdné železo s krví popelavých kolosů. Čepele, které tu vznikají, dokáží prorazit i nejsilnější plátovou zbroj královské gardy. Pokud chceš přežít výstup až k Malakorovi, musíš mít zbroj vykovanou ze stejného kovu — obyčejné železo se tu roztříští jako sklo.',
    accentColor: '#f97316',
  },
  {
    id: 'lore_citadel_f3',
    dungeonId: 'dng_malakor',
    chapterLabel: 'Citadela · Patro 3/5 (Katakomby Inkvizice)',
    title: 'Tajemství tří fází Pána zla',
    author: 'Odpadlý akolyta Šimon',
    text: 'Velký inkvizitor Mordecai zapsal do krvavého kodexu tajemství našeho pána: Malakor má sílu rovnu stovce starých šampionů. Jakmile ztratí třetinu sil, povolá Propastnou gardu — a na pokraji zkázy roztrhne nebe Apokalypsou a přivolá Padlé serafíny. Bez plných zásob lektvarů a nejvyšší úrovně výcviku sem nechoď.',
    accentColor: '#c084fc',
  },
  {
    id: 'lore_citadel_f4',
    dungeonId: 'dng_malakor',
    chapterLabel: 'Citadela · Patro 4/5 (Bašta Propastné gardy)',
    title: 'Poslední hlášení před Trůnní síní',
    author: 'Kapitán Valerius',
    text: 'Nad těmito dvojitými hradbami krouží popelaví wyverni a pod prapory stojí elita celého Přítmí. Kdo mě dokáže porazit na téhle baště, ten si zaslouží stanout před samotným Pánem zla Malakorem v nejvyšší katedrále. Připrav se — tam nahoře není slitování.',
    accentColor: '#f43f5e',
  },
  // === 10 NEW THEMED MULTI-FLOOR DUNGEON CHRONICLES ===
  {
    id: 'lore_goblin_warren',
    dungeonId: 'dng_goblin_warren',
    chapterLabel: 'Goblíní štoly · Důlní zápis',
    title: 'Křivé štoly pod Borovým Dvorem',
    author: 'Důlní mistr Matouš',
    text: 'Když jsme loni prorazili třetí žílu železa, z temnoty se vyvalily stovky zelených očí. Goblini se sem nestáhli náhodou — jejich samozvaný král Krkavec vycítil pach železa a proměnil naše doly v dílnu pro válečné stroje. Kdo sestoupí až do spodního patra, najde uloupené důlní pokladnice.',
    accentColor: '#84cc16',
  },
  {
    id: 'lore_slime_grotto',
    dungeonId: 'dng_slime_grotto',
    chapterLabel: 'Slizová jeskyně · Deník alchymisty',
    title: 'Zrození Arcislizu z Mokřan',
    author: 'Alchymista Břetislav',
    text: 'Varoval jsem radu, aby do mokřanských pramenů nevylévala zkažené lektvary Přítmí. Voda zhoustla, zezelenala a začala dýchat. Dnes celou jeskyni zaplavují křišťáloví slizové a v nejhlubším jezírku pod námi pulzuje obří Arcisliz, který pohlcuje celé zbraně i zbroje neopatrných lovců.',
    accentColor: '#2dd4bf',
  },
  {
    id: 'lore_bandit_fort',
    dungeonId: 'dng_bandit_fort',
    chapterLabel: 'Pevnost Rudé ruky · Černá účetní kniha',
    title: 'Daně Černého barona Zikmunda',
    author: 'Písař cechu Rudé ruky',
    text: 'Každý vůz jedoucí z Javorova do Stříbrobrodu nám odevzdá třetinu nákladu, jinak zmizí v lesích. Náš vůdce Zikmund přestavěl starou pohraniční tvrz v nedobytné skladiště a pod nádvořím vykopal tajnou pokladnici. Zdejší stráže dostaly rozkaz nikoho nepustit živého dolů k trezorům.',
    accentColor: '#f59e0b',
  },
  {
    id: 'lore_mage_tower',
    dungeonId: 'dng_mage_tower',
    chapterLabel: 'Věž Zlých mágů · Zakázaný svitek',
    title: 'Kruh Černého svitku',
    author: 'Odpadlý učenec Valdemar',
    text: 'Když král Aldemar III. zakázal krvavou arkánu, sedm nejnadějnějších mágů z Vesperhradu odešlo do východních ruin a vztyčilo Věž Černého svitku. Pod vedením Temného arcimága Malvoria tu lámou pečeti starých grimoárů a proměňují zajaté poutníky v bezduché služebníky.',
    accentColor: '#a855f7',
  },
  {
    id: 'lore_knight_bastion',
    dungeonId: 'dng_knight_bastion',
    chapterLabel: 'Bašta Padlých rytířů · Zlomená přísaha',
    title: 'Pád Železného řádu',
    author: 'Rytíř Zdeněk z Západní marky',
    text: 'Velmistr Borek Železný přísahal, že udrží západní průsmyk za každou cenu. Když přišla první vlna Přítmí a pomoc z hradu nedorazila, uzavřel brány bašty a přijal prokletou černou ocel. Dnes tam jeho templáři stále drží hlídku — jenže už neslouží králi, nýbrž věčnému stínu.',
    accentColor: '#94a3b8',
  },
  {
    id: 'lore_witch_fen',
    dungeonId: 'dng_witch_fen',
    chapterLabel: 'Svatyně Čarodějnic · Bylinný grimoár',
    title: 'Kotel Matky Přítmí',
    author: 'Bylinkářka Doubravka',
    text: 'V hlubokých jižních bažinách se schází sabat odpadlých vědem pod vedením Velekněžky Morany. Vaří tu jedy z hadích žláz a krvavého mechu, kterými otravují studny celého kraje. Pod jejich chatrčemi vedou schody do skryté alchymistické krypty, odkud sálá fialová mlha.',
    accentColor: '#10b981',
  },
  {
    id: 'lore_knight_tournament',
    dungeonId: 'dng_knight_tournament',
    chapterLabel: 'Zapomenuté kolbiště · Záznam herolda',
    title: 'Poslední turnaj Stříbrného řádu',
    author: 'Královský herold Jindřich',
    text: 'Před padesáti lety sem přijeli nejlepší rytíři Lumerie bojovat o Stříbrnou korunu. Uprostřed finálového klání se však otevřela země a pohltila tribuny i šampiony. Nezlomný rytíř Roland dodnes v podzemní kryptě pod kolbištěm vyzývá každého, kdo se odváží pozvednout meč.',
    accentColor: '#38bdf8',
  },
  {
    id: 'lore_slime_abyss',
    dungeonId: 'dng_slime_abyss',
    chapterLabel: 'Hlubinná jáma slizů · Zpráva horníků',
    title: 'Kyselinové kaskády Šachty č. 9',
    author: 'Předák horníků Jakub',
    text: 'Křišťálové žíly na dálném západě začaly samy od sebe tát. Z hlubin vyvěrá žíravý fialový sliz, který rozpouští železo i kámen. V hlubším patře jeskyně jsme zahlédli pramatku všech slizů — pulzující křišťálové jádro velké jako celý vůz. Šachtu jsme zapečetili a uprchli.',
    accentColor: '#06b6d4',
  },
  {
    id: 'lore_necropolis',
    dungeonId: 'dng_necropolis',
    chapterLabel: 'Nekropole Zlých čarodějů · Třípatrový kodex',
    title: 'Pevnost Velelicha Azraela',
    author: 'Kronikář Řádu světla',
    text: 'Daleko za východními ruinami leží třípatrová Nekropole — hlavní učiliště zlých mágů a nekromantů Přítmí. První patro střeží legie kostlivců, v druhém patře temní čarodějové spoutávají duše a v nejhlubším třetím patře vládne Velelich Azrael, pravá ruka Malakorových kultistů.',
    accentColor: '#c084fc',
  },
  {
    id: 'lore_wyvern_caldera',
    dungeonId: 'dng_wyvern_caldera',
    chapterLabel: 'Dračí kaldera · Zápis průzkumníka',
    title: 'Ohnivá zkouška před Citadelou',
    author: 'Hraničářský velitel Severín',
    text: 'Mezi severními horami a Malakorovou Citadelou dýmá třípatrová sopečná kaldera. Její lávové průrvy obývají pekelní ohaři a v nejhlubším kráteru hnízdí prastarý Popelavý wyvern. Říká se, že kdo dokáže projít všemi třemi patry kaldery, získá zbroj hodnou finálního střetu s Pánem zla.',
    accentColor: '#f97316',
  },
  {
    id: 'lore_svetlohrad_king',
    dungeonId: 'dng_svetlohrad_citadel',
    chapterLabel: 'Velké království Světlohrad · Královský dekret',
    title: 'Třípatrové podzemí Velekrále Aurelia IV.',
    author: 'Kancléř Řádu Slunce',
    text: 'Na západním zeleném okraji světa stojí mocné království Světlohrad (300×200 sáhů), opevněné dvojitými hradbami a střežené Slunečními paladiny. Pod centrálním hradem se skrývá třípatrové podzemí — a až na samém dně trůní samotný Velekrál Aurelius IV. (úroveň 120). Kroniky varují: kdo svrhne Velekrále, rozpráší jeho řád navždy a ve Světlohradu se již nikdy neobnoví jediný strážce.',
    accentColor: '#facc15',
  },
  {
    id: 'lore_lumeria_king',
    dungeonId: 'dng_lumeria_citadel',
    chapterLabel: 'Království Lumerie · Tajná pečeť koruny',
    title: 'Třípatrové královské podzemí Aldemara III.',
    author: 'Strážce královské pečeti Vesperhradu',
    text: 'Pod Královským hradem Lumerie klesají tři patra zapečetěných kleneb Lví gardy, zbrojnic a katakomb prvních králů. V nejhlubší safírové svatyni bdí v časech války samotný Nejvyšší král Aldemar III. (úroveň 120). Padne-li panovník Lumerie, ve všech městech říše nastane bezvládí, padlé hlídky již nikdo nenahradí a kupecké cechy zachvátí válečná drahota.',
    accentColor: '#38bdf8',
  },
];

/**
 * Branching Andor's Trail-style NPC Dialogue Trees in Czech.
 */
export const NPC_DIALOGUES: Record<string, Record<string, DialogueNode>> = {
  elder: {
    start: {
      id: 'start',
      text: 'Vítej, poutníku. Svět Přítmí se rozpíná daleko za řekami — od Mlžného brodu až po černou Citadelu. Jak ti může Útočiště pomoci?',
      choices: [
        { label: 'Chci přijmout nebo odevzdat úkoly.', action: 'open_quests' },
        { label: 'Jak funguje zdejší boj a postup úrovněmi?', nextNodeId: 'mechanics' },
        { label: 'Kam bych se měl vypravit nejdříve?', nextNodeId: 'advice' },
        { label: 'Otevřít Příručku a Bestiář.', action: 'open_handbook' },
        { label: 'Sbohem.', action: 'close' },
      ],
    },
    mechanics: {
      id: 'mechanics',
      text: 'Zásah se počítá podle křivky AC − BC: vysoká přesnost (AC) i blokování (BC) rozhodují o každé ráně. Každý level ti přidá 2 body atributů a 1 univerzální dovednost (Andor\'s Trail)! Nezapomeň na Protijedy a Obvazy proti jedům a krvácení.',
      choices: [
        { label: 'Rozdělit body atributů a dovednosti.', action: 'open_skills' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
    advice: {
      id: 'advice',
      text: 'Nejdřív lov vlky a gobliny v Šeptajícím hvozdu a navštiv osadu Mlžný brod na severozápadě. Až zesílíš, vydej se do Starých ruin a Kamenného trhu. Teprve poté se postav Obsidiánovému Golemovi a Malakorovi.',
      choices: [
        { label: 'Děkuji za radu.', nextNodeId: 'start' },
        { label: 'Vyrazím na cestu.', action: 'close' },
      ],
    },
  },
  blacksmith: {
    start: {
      id: 'start',
      text: 'Oheň v peci hoří jasně! Z rudy a krystalů z dungeonů ti ukovu čepel i plátovou zbroj, která odrazí i ránu bosse.',
      choices: [
        { label: 'Otevřít Kovárnu & Vylepšení základny.', action: 'open_crafting' },
        { label: 'Jaké suroviny potřebuji?', nextNodeId: 'mats' },
        { label: 'Sbohem, kováři.', action: 'close' },
      ],
    },
    mats: {
      id: 'mats',
      text: 'Temné dřevo a kůže najdeš v Šeptajícím hvozdu. Železo se těží ve Starých ruinách. Mithril a arkánní krystaly ukrývají Křišťálové jeskyně a hlubiny dungeonů.',
      choices: [{ label: 'Zpět.', nextNodeId: 'start' }],
    },
  },
  herbalist: {
    start: {
      id: 'start',
      text: 'Měsíční byliny a zářící houby ti zachrání život daleko od domova. Protijed zastaví pavoučí jed a Léčivý obvaz zacelí krvácení z vlčích drápů!',
      choices: [
        { label: 'Uvařit lektvary a léky (Crafting).', action: 'open_crafting' },
        { label: 'Zobrazit vedlejší úkoly.', action: 'open_quests' },
        { label: 'Děkuji.', action: 'close' },
      ],
    },
  },
  merchant: {
    start: {
      id: 'start',
      text: 'Dobré obchody, cestovateli! Dovednost Obchodník a dobrá pověst u Cechu kupců ti zajistí nižší ceny i štědřejší výkup kořisti.',
      choices: [
        { label: 'Obchodovat (Nakoupit / Prodat).', action: 'open_merchant' },
        { label: 'Zeptat se na tajný cechovní sklad.', nextNodeId: 'guild_secret', minFaction: { id: 'merchant_guild', score: 25 } },
        { label: 'Otevřít seznam úkolů.', action: 'open_quests' },
        { label: 'Jen procházím.', action: 'close' },
      ],
    },
    guild_secret: {
      id: 'guild_secret',
      text: 'Jako vážený spojenec Cechu kupců máš u mě trvalou slevu na lektvary, zbraně i OP artefakty. Děkujeme, že držíš obchodní stezky bezpečné!',
      choices: [
        { label: 'Otevřít obchod se slevou.', action: 'open_merchant' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  shrine: {
    start: {
      id: 'start',
      text: 'Starobylý oltář ti umožní přepnout bojovou třídu (Bojovník / Mág / Lukostřelec) nebo přerozdělit sílu do nových dovedností.',
      choices: [
        { label: 'Otevřít Postavu, Atributy & Třídy.', action: 'open_skills' },
        { label: 'Odejít.', action: 'close' },
      ],
    },
  },
  coop_beacon: {
    start: {
      id: 'start',
      text: 'Tento krystalový maják spojuje blízké poutníky přes lokální Bluetooth síť — nebo ti přivolá věrného AI spojence.',
      choices: [
        { label: 'Nastavit lokální Bluetooth Co-op.', action: 'open_multiplayer' },
        { label: 'Zavřít.', action: 'close' },
      ],
    },
  },
  innkeeper: {
    start: {
      id: 'start',
      text: 'Vítej u teplého krbu! Unavené tělo i rozbitý štít potřebují odpočinek. Mohu ti plně obnovit životy i manu a nastavit tuto osadu jako tvůj domov.',
      choices: [
        { label: 'Odpočinout si (plné HP i MP).', action: 'rest_inn' },
        { label: 'Nastavit tuto osadu jako bod znovuzrození.', action: 'set_home' },
        { label: 'Co je nového v okolí?', nextNodeId: 'rumors' },
        { label: 'Děkuji, půjdu dál.', action: 'close' },
      ],
    },
    rumors: {
      id: 'rumors',
      text: 'Kolem osady se množí smečky vlků a bandité. Kdo pomůže místním strážcům, rychle se zocelí a otevře si cestu k nejbohatším pokladnicím v dungeonech!',
      choices: [{ label: 'Zpět.', nextNodeId: 'start' }],
    },
  },
  scout: {
    start: {
      id: 'start',
      text: 'Tichý krok, ostré oči. V okolním lese číhá Doupě stínových vlků i hlubší Háj Prokletého Enta. Chceš vědět, na co se připravit?',
      choices: [
        { label: 'Zobrazit úkoly a mapu dungeonů.', action: 'open_quests' },
        { label: 'Otevřít Bestiář nepřátel.', action: 'open_handbook' },
        { label: 'Dám si pozor.', action: 'close' },
      ],
    },
  },
  chronicler: {
    start: {
      id: 'start',
      text: 'Zapisuji každý čin hrdinů do Velké kroniky Přítmí. Najdeš tu přehled všech nestvůr, statistik, předmětů i pravidel celého světa.',
      choices: [
        { label: 'Otevřít Encyklopedii & Příručku.', action: 'open_handbook' },
        { label: 'Zkontrolovat úkoly.', action: 'open_quests' },
        { label: 'Děkuji.', action: 'close' },
      ],
    },
  },
  knight_captain: {
    start: {
      id: 'start',
      text: 'Jsem Kapitán Roland z městské stráže. Pokud nechceš jít do opuštěných ruin, jeskyní nebo za Bránu světů sám, najmi si věrné rytíře!',
      choices: [
        { label: 'Najmout nebo spravovat rytíře (družina až 3).', action: 'open_knights' },
        { label: 'Máš pro mě zakázku nebo úkol?', action: 'open_quests' },
        { label: 'Propojit 2–8 přátel přes Bluetooth / Lokální síť.', action: 'open_multiplayer' },
        { label: 'Zatím ne.', action: 'close' },
      ],
    },
  },
  hermit: {
    start: {
      id: 'start',
      text: 'Žiji daleko od hradeb, tam kde hvozd šeptá o zapomenutých budovách a skrytých pokladech. Truhly uvnitř starých staveb po otevření nezmizí ani se neobnoví — pamatuj si, co jsi už vybral!',
      choices: [
        { label: 'Mohu ti s něčím pomoci? (Úkoly)', action: 'open_quests' },
        { label: 'Jak cestovat do dalších světů?', nextNodeId: 'realms' },
        { label: 'Otevřít Kroniku & Příručku.', action: 'open_handbook' },
        { label: 'Přeji klid, stařešino.', action: 'close' },
      ],
    },
    realms: {
      id: 'realms',
      text: 'Na východě a přes mapu světa leží Brána světů. Když dorazíš na okraj první říše, otevře se ti cesta do Popelavého pohoří a poté až do Říše Krvavého měsíce!',
      choices: [
        { label: 'Otevřít mapu světů.', action: 'open_world_travel' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  villager: {
    start: {
      id: 'start',
      text: 'Dobrý den, hrdino! V hostinci i radnici můžeš vejít přímo dovnitř dveřmi [F]. A slyšel jsem, že u staré kaple a v opuštěném statku straší mocní mini-bossové!',
      choices: [
        { label: 'Podívat se na mapu & osady.', action: 'open_world_travel' },
        { label: 'Měj se pěkně.', action: 'close' },
      ],
    },
  },
  guard: {
    start: {
      id: 'start',
      text: 'Brány Javorova hlídáme dnem i nocí. Uvnitř palisády jsi v bezpečí, ale venku na horách a v jeskyních nepodceňuj léčivé lektvary ani sílu najatých rytířů.',
      choices: [
        { label: 'Navštívit Cech rytířů.', action: 'open_knights' },
        { label: 'Díky za varování.', action: 'close' },
      ],
    },
  },
  // --- KOSTEL TICHÉHO PLAMENE (Javorov, Lumerie) ---
  dlg_radovan: {
    start: {
      id: 'start',
      text: 'Nechť tě světlo Přítmí chrání, poutníku. Jsem Otec Radovan Veleš a starám se o Kostel Tichého plamene tady v Javorově. Bohužel… poslední týdny zhasínají naše obřadní svíce samy od sebe a z podlahy pod oltářem stoupá chlad.',
      choices: [
        { label: 'Proč svíce zhasínají?', nextNodeId: 'candles' },
        { label: 'Pověz mi o Kryptě pod kostelem.', nextNodeId: 'crypt' },
        { label: 'Co se děje ve Vesperhradu a celé Lumerii?', nextNodeId: 'lumerie' },
        { label: 'Máš pro mě úkol? (Kapitola I)', action: 'open_quests' },
        { label: 'Zůstanu na modlitbu.', action: 'close' },
      ],
    },
    candles: {
      id: 'candles',
      text: 'Není to průvan. Každý knot se zadusí šedým kouřem přesně ve chvíli, kdy se vesnice utiší. Poprosil jsem Sestru Bohdanu, ať prohlédne zahradu, ale potřebuji čerstvé byliny do nových posvátných knotů.',
      choices: [
        { label: 'Otevřít úkol „Poslední svíce“.', action: 'open_quests' },
        { label: 'Zpět k dalším otázkám.', nextNodeId: 'start' },
      ],
    },
    crypt: {
      id: 'crypt',
      text: 'Pod základy kostela spí stará Krypta Tichého plamene [F]. Byla zapečetěná padesát let. Teď se dveře samy pootevřely a v temnotě čeká Zvoník bez tváře. Dokud jeho ozvěna neztichne, Javorov nepozná klid.',
      choices: [
        { label: 'Otevřít úkoly a vydat se dolů.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
    lumerie: {
      id: 'lumerie',
      text: 'Král Aldemar III. vládne Lumerii spravedlivě a arcikněz Damián Veyr vede náš řád ve Vesperhradu. Přesto i ze Stříbrobrodu a Borového Dvora docházejí zprávy o neklidných snech. Až vyčistíme kryptu, pošlu tě do hlavního města jako posla.',
      choices: [
        { label: 'Chci se podívat na mapu Lumerie a dalších říší.', action: 'open_world_travel' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_silvan: {
    start: {
      id: 'start',
      text: 'Ticho, prosím… pergameny jsou starší než celá tahle osada. Jsem Otec Silvan Orl, kronikář zdejšího kostela. Hledám v archivech zmínku o tom, proč byla z našich knih vytržena poslední stránka.',
      choices: [
        { label: 'Co na té vytržené stránce bylo?', nextNodeId: 'missing_page' },
        { label: 'Co víš o náboženství Přítmí?', nextNodeId: 'religion' },
        { label: 'Můžu ti pomoci najít ztracené záznamy?', action: 'open_quests' },
        { label: 'Otevřít Kroniku & Bestiář.', action: 'open_handbook' },
        { label: 'Nebudu tě rušit.', action: 'close' },
      ],
    },
    missing_page: {
      id: 'missing_page',
      text: 'Poslední dochovaná věta zní: „Až první zvon zazní pozpátku, pod kamenem se probudí ten, kdo neměl mít jméno.“ Víc nezbylo. Kdybys v ruinách našel runovou desku, přines mi její přepis.',
      choices: [
        { label: 'Podívat se na úkol „Kniha bez poslední stránky“.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
    religion: {
      id: 'religion',
      text: 'Přítmí neučí uctívat tmu, ale rovnováhu mezi světlem dne a klidem noci. Nejvyšší rada ve Vesperhradu v čele s Damiánem Veyrem ale někdy zamlčuje stará proroctví… možná ze strachu.',
      choices: [
        { label: 'Děkuji za upřímnost.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_elira: {
    start: {
      id: 'start',
      text: 'Vítám tě, snad nepřicházíš nemocný? Jsem Sestra Elira. Poslední dny se mi tu scházejí lidé bez horečky a bez ran — a přesto slábnou a ze spaní šeptají o podzemním zvonu.',
      choices: [
        { label: 'Jak se ta nemoc projevuje?', nextNodeId: 'sickness' },
        { label: 'Potřebuješ nějaké byliny nebo obvazy?', action: 'open_quests' },
        { label: 'Kde se dají sehnat zásoby?', nextNodeId: 'supplies' },
        { label: 'Ať se ti nemocní brzy uzdraví.', action: 'close' },
      ],
    },
    sickness: {
      id: 'sickness',
      text: 'Jejich stín na zdi jako by se opožďoval o krok za tělem. Otec Radovan tomu říká zkouška víry, ale já znám byliny i rány — tohle pochází zdola, z chladné krypty.',
      choices: [
        { label: 'Otevřít úkol „Nemoc bez horečky“.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
    supplies: {
      id: 'supplies',
      text: 'Léčivé byliny rostou u lesních okrajů a na loukách kolem Javorova. Nebo zajdi za kupcem Varkem na návsi — mívá tonika i obvazy.',
      choices: [
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_bohdana: {
    start: {
      id: 'start',
      text: 'Opatrně na nohy, nešlapej po šalvěji! Jsem Sestra Bohdana. Včera ráno jsem na zahradě našla tři kruhy studeného popela. Ani vichr ho nerozfoukal… a lesní zvěř kolem palisády je jak vyměněná.',
      choices: [
        { label: 'Co myslíš, že je v zahradě?', nextNodeId: 'ash' },
        { label: 'Dokážeš mi něco namíchat?', action: 'open_crafting' },
        { label: 'Podívat se na úkol „Popel v zahradě“.', action: 'open_quests' },
        { label: 'Uvidíme se později, Bohdano.', action: 'close' },
      ],
    },
    ash: {
      id: 'ash',
      text: 'Voní jako spálené kadidlo smíchané s mokrou hlínou. Od té doby k našemu plotu chodí vlci a goblini, kteří by si dřív na dohled zvonice netroufli. Někdo — nebo něco — je sem žene.',
      choices: [
        { label: 'Postarám se o ně.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_tereza: {
    start: {
      id: 'start',
      text: 'Pst… slyšel jsi to? Ne, asi ještě ne. Já ano. Jsem Sestra Tereza, novicka, a každou noc pod nohama slyším zvonit druhý zvon. Jenže v našem kostele je jen jeden.',
      choices: [
        { label: 'Odkud ten zvuk vychází?', nextNodeId: 'bells' },
        { label: 'Nevěří ti ostatní?', nextNodeId: 'doubt' },
        { label: 'Podívat se na úkol „Zvony, které nikdo neslyší“.', action: 'open_quests' },
        { label: 'Budu poslouchat taky.', action: 'close' },
      ],
    },
    bells: {
      id: 'bells',
      text: 'Přímo zpod oltáře a ze starého hřbitova za zdí. Když ten neviditelný zvon uhodí, staré kosti pod drnem se zachvějí. Přísahám, že v kryptě někdo drží lano.',
      choices: [
        { label: 'Prověřím hřbitov i kryptu.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
    doubt: {
      id: 'doubt',
      text: 'Otec Silvan mě chápe, Sestra Elira mi dala na noc heřmánek… ale všichni si myslí, že si to jen představuji. Děkuju, že mě posloucháš vážně.',
      choices: [
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  // --- OBYVATELÉ JAVOROVA ---
  dlg_havel: {
    start: {
      id: 'start',
      text: 'Nazdar! Já jsem Havel. Než mě bolavá záda vyhnala z Vesperhradu, koval jsem zbroj pro královskou stráž. Teď tu v Javorově opravuji pluhy, meče i zvonové srdce.',
      choices: [
        { label: 'Chci něco ukovat nebo vylepšit.', action: 'open_crafting' },
        { label: 'Proč jsi slíbil opravit kostelní zvon?', nextNodeId: 'bell' },
        { label: 'Zkontrolovat úkol „Železo pro zvon“.', action: 'open_quests' },
        { label: 'Co si myslíš o řečech z Vesperhradu?', nextNodeId: 'vesper' },
        { label: 'Zatím buď, Havle.', action: 'close' },
      ],
    },
    bell: {
      id: 'bell',
      text: 'Když jsem zamlada odešel z války, právě javorovský zvon mě vyvedl z mlhy domů. Teď má prasklé srdce a zní falešně. Dones mi tři kusy pořádné železné rudy a přeliju ho znovu.',
      choices: [
        { label: 'Přijmu tvůj úkol.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
    vesper: {
      id: 'vesper',
      text: 'Král Aldemar III. je dobrý chlap, ale jeho generál Oskar Vran prý chce víc zbrojí než chleba. To nikdy nevěstí nic dobrého. Však uvidíš sám, až se tam vydáš.',
      choices: [
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_roza: {
    start: {
      id: 'start',
      text: 'Vítej u Zlatého listu, pocestný! Jsem Róza a můj hostinec má vždycky teplou polévku, suché lůžko i všechny novinky z celé Lumerie.',
      choices: [
        { label: 'Chci si odpočinout a doplnit síly.', action: 'rest_inn' },
        { label: 'Nastavit Javorov jako svůj domov.', action: 'set_home' },
        { label: 'Co se povídá mezi kupci?', nextNodeId: 'rumors' },
        { label: 'Otevřít mapu světa & osad.', action: 'open_world_travel' },
        { label: 'Díky, Rózo.', action: 'close' },
      ],
    },
    rumors: {
      id: 'rumors',
      text: 'Formani ze Stříbrobrodu tvrdí, že mýto na mostě roste a v horách u Podskalí našli horníci zavalenou štolu. A tady v Javorově? Všichni mluví o tom, že zvon pod kostelem začal znít i bez zvoníka.',
      choices: [
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_jakub: {
    start: {
      id: 'start',
      text: 'Ahoj, jsem Jakub. Starám se o mlýn i tohle políčko, ale posledních pár nocí nespím. V mé sýpce mizí pytle mouky a u náhonu se mihotají zelené stíny!',
      choices: [
        { label: 'To asi nebudou jen krysy…', nextNodeId: 'mill' },
        { label: 'Zobrazit úkol „Krysy ve mlýně“.', action: 'open_quests' },
        { label: 'Dám na tvůj statek pozor.', action: 'close' },
      ],
    },
    mill: {
      id: 'mill',
      text: 'Taky si myslím! Našel jsem rozkousaný provaz a drobné šedé stopy od potoka. Jsou to goblini z okraje lesa. Pomoz mi je zahnat, jinak na zimu neumořím ani chleba.',
      choices: [
        { label: 'Vyřídím je.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_anicka: {
    start: {
      id: 'start',
      text: 'Ahojky! Já jsem Anička. Ráda sbírám modré kvítky u kostela… ale dneska jsem v lese za plotem viděla světýlko, které vůbec nebylo lucerna!',
      choices: [
        { label: 'Jaké světýlko to bylo?', nextNodeId: 'light' },
        { label: 'Kde je tvůj kamarád Matěj?', nextNodeId: 'matej' },
        { label: 'Běž radši blíž k mámě, Aničko.', action: 'close' },
      ],
    },
    light: {
      id: 'light',
      text: 'Bylo bledé jako svíce v kostele a vznášelo se nízko nad zemí směrem ke hřbitovu. Pak začala zvonit taková tichá melodie a já radši utekla!',
      choices: [
        { label: 'Dobře jsi udělala.', nextNodeId: 'start' },
      ],
    },
    matej: {
      id: 'matej',
      text: 'Matěj pořád tvrdí, že se ničeho nebojí a chce jednou být rytířem jako Karel na bráně. Prej slyšel něco u krypty!',
      choices: [
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_vavrinec: {
    start: {
      id: 'start',
      text: 'Vítám tě mezi tichými… jsem Vavřinec, hrobník v Javorově. Za třicet let mi nikdo neutekl — až tento týden. Tři kamenné desky byly odsunuty zevnitř.',
      choices: [
        { label: 'Které hroby se otevřely?', nextNodeId: 'graves' },
        { label: 'Zobrazit úkol „Otevřené hroby“.', action: 'open_quests' },
        { label: 'Ať je tu zase klid.', action: 'close' },
      ],
    },
    graves: {
      id: 'graves',
      text: 'Starý kovář, poutník beze jména a jedna ze sester starého řádu. Nechci, aby se po mém hřbitově toulali bez pokoje. Kdybys je uložil zpátky do země, odměním tě z vlastní kapsy.',
      choices: [
        { label: 'Postarám se o to.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_bretislav: {
    start: {
      id: 'start',
      text: 'Ššš, koukej na tu stopu… Jsem Břetislav, lesník a lovec. Znám každý pařez v Lumerii, ale včera jsem v lese poprvé utíkal. A můj pes Brok se mi ztratil.',
      choices: [
        { label: 'Co tě z lesa vyhnalo?', nextNodeId: 'wolves' },
        { label: 'Zobrazit úkol „Ztracený lovecký pes“.', action: 'open_quests' },
        { label: 'Hodně štěstí při hledání.', action: 'close' },
      ],
    },
    wolves: {
      id: 'wolves',
      text: 'Smečka stínových vlků. Normální vlk se ohně lekne, ale tihle jen cenili zuby a stáli v tichu. Než se tam vrátím hledat Broka, potřebuju smečku rozbít.',
      choices: [
        { label: 'Pomůžu ti s vlky.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_vilem: {
    start: {
      id: 'start',
      text: 'Bzz… dobrý den! Já jsem Vilém, včelař. Měl bych být rád, že je medu dost, jenže ten v krajních úlech letos zčernal jako dehet a motají se kolem něj obří pavouci.',
      choices: [
        { label: 'Černý med? Co s tím?', nextNodeId: 'honey' },
        { label: 'Zobrazit úkol „Černý med“.', action: 'open_quests' },
        { label: 'Držím palce tvým včelám.', action: 'close' },
      ],
    },
    honey: {
      id: 'honey',
      text: 'Včely poznají změnu v zemi dřív než lidé. Už jsem jeden plást ukazoval Sestře Bohdaně. Kdybys vyčistil ty lesní pavouky, zase bych se ke svým úlům odvážil.',
      choices: [
        { label: 'Podívám se na ně.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_matej_boy: {
    start: {
      id: 'start',
      text: 'Hej, ty jsi dobrodruh, že jo?! Já jsem Matěj a vím víc než půlka dospělých! Včera jsem se připlížil ke zdi kostela a něco mě tam oslovilo!',
      choices: [
        { label: 'Co tě oslovilo, Matěji?', nextNodeId: 'whisper' },
        { label: 'Měl bys radši poslouchat dospělé.', action: 'close' },
      ],
    },
    whisper: {
      id: 'whisper',
      text: 'Ze škvíry u starých schodů se ozvalo: „Přines nám třetí úder.“ Zní to strašidelně, ale podle mě je to heslo do tajného pokladu! Kdybys našel klíč, řekneš mi to?',
      choices: [
        { label: 'Jasně, malý průzkumníku.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_drahomira: {
    start: {
      id: 'start',
      text: 'Vítám tě, milý cizinče. Jsem Drahomíra — víš, já vidím a slyším všechno dřív než městský bubeník. V Javorově není tajemství, které by mi uteklo!',
      choices: [
        { label: 'Kdo se v Javorově chová podezřele?', nextNodeId: 'gossip' },
        { label: 'Co víš o sousedních městech?', nextNodeId: 'towns' },
        { label: 'Pěkný den, Drahomíro.', action: 'close' },
      ],
    },
    gossip: {
      id: 'gossip',
      text: 'Podezřele? No… Otec Silvan pálí v noci tři svíčky místo jedné, kupec Varek už měsíc nejel do Stříbrobrodu a Karel na bráně neprozradí, proč přišel z Vesperhradu.',
      choices: [
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
    towns: {
      id: 'towns',
      text: 'Borový Dvůr je klidná dřevařská osada na severozápadě. Stříbrobrod na východě žije z obchodu a mostního mýta. A Podskalí? Tam se do hlubokých šachet nikdo bez lucerny nevydá.',
      choices: [
        { label: 'Otevřít mapu osad.', action: 'open_world_travel' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_ondrej: {
    start: {
      id: 'start',
      text: 'Dobrý den. Jsem Ondřej, vesnický tesař. V posledních týdnech dělám víc opravených okenic a rakví, než bych si přál… ale dřevo mě vždycky uklidní.',
      choices: [
        { label: 'Je v lese dost dobrého dřeva?', nextNodeId: 'wood' },
        { label: 'Ať ti práce jde od ruky.', action: 'close' },
      ],
    },
    wood: {
      id: 'wood',
      text: 'Kolem Javorova a u Borového Dvora rostou nejkrásnější jasany a smrky. Ale za hustou stěnou kmenů na kraji hvozdu se ozývají podivné rány — dřevorubci tam už sami nechodí.',
      choices: [
        { label: 'Dám si tam pozor.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_karel: {
    start: {
      id: 'start',
      text: 'Stůj a představ se… aha, přítel Otce Radovana. Jsem Karel, velitel malé stráže tady v Javorově. Cesta je zatím volná, ale na severovýchodě i v ruinách to houstne.',
      choices: [
        { label: 'Jak je na tom obrana Javorova?', nextNodeId: 'defense' },
        { label: 'Chci najmout doprovod do ruin.', action: 'open_knights' },
        { label: 'Propojit přátele do družiny (2–8 hráčů).', action: 'open_multiplayer' },
        { label: 'Zůstanu ve střehu.', action: 'close' },
      ],
    },
    defense: {
      id: 'defense',
      text: 'Sloužil jsem dřív v posádce u Stříbrobrodu. Palisáda a dva strážní zadrží vlky, ne však věci, které vylézají z krypty přímo uvnitř vsi. Pokud chceš jít dolů, naber radši léčivé lektvary nebo najmi rytíře.',
      choices: [
        { label: 'Podívat se na Cech rytířů.', action: 'open_knights' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  // --- OBCHODNÍK & CECH RYTÍŘŮ (Javorov) ---
  dlg_varek: {
    start: {
      id: 'start',
      text: 'Vítám tě, zákazníku! Já jsem Varek. Na kamenné cestě mezi Stříbrobrodem a Javorovem je poslední dobou těsno — vlci plaší koně a mýto roste. Přesto ti ještě můžu nabídnout poctivou ocel i lektvary.',
      choices: [
        { label: 'Ukázat zboží / prodat kořist.', action: 'open_merchant' },
        { label: 'Jak se daří karavanám ze Stříbrobrodu?', nextNodeId: 'caravans' },
        { label: 'Zatím nic nepotřebuji.', action: 'close' },
      ],
    },
    caravans: {
      id: 'caravans',
      text: 'Kupec Radim ze Stříbrobrodu vzkazuje, že z Vesperhradu míří poselství arcikněze. Lidi se bojí, co se děje se starými svatyněmi. Když budeš mít v cechu kupců dobré jméno, rád ti dám slevu.',
      choices: [
        { label: 'Otevřít obchod.', action: 'open_merchant' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_roland: {
    start: {
      id: 'start',
      text: 'Rád tě vidím, bojovníku. Jsem Kapitán Roland. Než jsem přišel do Javorova, velel jsem výpravě ve Vesperhradu. Dobře vím, že hrdina, který jde do krypty sám, se často nevrátí.',
      choices: [
        { label: 'Najmout nebo spravovat rytíře (družina až 3).', action: 'open_knights' },
        { label: 'Proč jsi opustil službu u Oskara Vrana?', nextNodeId: 'oskar' },
        { label: 'Máš pro mě zakázku nebo úkol?', action: 'open_quests' },
        { label: 'Propojit přátele přes Bluetooth / Lokální síť.', action: 'open_multiplayer' },
        { label: 'Na shledanou, kapitáne.', action: 'close' },
      ],
    },
    oskar: {
      id: 'oskar',
      text: 'Generál Oskar Vran chce zpečetit hranice a vybudovat armádu, ale zapomíná na obyčejné vesnice jako je Javorov. Král Aldemar III. má dobré srdce, jen k němu neproniknou všechny zprávy. Proto teď cvičím svobodné rytíře tady.',
      choices: [
        { label: 'Podívat se na Cech rytířů.', action: 'open_knights' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  // --- BOROVÝ DVŮR ---
  dlg_beta: {
    start: {
      id: 'start',
      text: 'Pojď ke kamnům, v mlze u brodu leze chlad až do kostí! Jsem Běta a můj hostinec v Borovém Dvoře je poslední teplá střecha před hlubokým hvozdem.',
      choices: [
        { label: 'Odpočinout si u krbu.', action: 'rest_inn' },
        { label: 'Nastavit Borový Dvůr jako domov.', action: 'set_home' },
        { label: 'Jak je na tom okolí brodu?', nextNodeId: 'ford' },
        { label: 'Otevřít mapu osad.', action: 'open_world_travel' },
        { label: 'Díky, Běto.', action: 'close' },
      ],
    },
    ford: {
      id: 'ford',
      text: 'Dřív tu jen pískaly sekyry a voněla smola. Teď v noci ze směru od Prokletého Enta vyjí vlci a Kája skoro nespí. Jestli máš cestu dál, naber zásoby.',
      choices: [
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_kaja: {
    start: {
      id: 'start',
      text: 'Krok potichu, větve praskají. Jsem Kája, hraničářka Borového Dvora. Sleduji vlčí smečku na jihu — něco velkého ji vytlačilo z hlubin lesa až k našemu brodu.',
      choices: [
        { label: 'Co myslíš, že je vyhnalo?', nextNodeId: 'threat' },
        { label: 'Máš pro mě úkol?', action: 'open_quests' },
        { label: 'Otevřít Bestiář nepřátel.', action: 'open_handbook' },
        { label: 'Dám si pozor.', action: 'close' },
      ],
    },
    threat: {
      id: 'threat',
      text: 'Stíny u starého Enta houstnou. Dokonce i lesní zvěř utíká přes vodu k Javorovu. Pokud projdeš kolem doupěte vlků, měj připravenou pochodeň i ostří.',
      choices: [
        { label: 'Otevřít úkoly.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_zdenek: {
    start: {
      id: 'start',
      text: 'Uf, konečně živá duše s pořádnou zbraní! Jsem Zdeněk. Včera mi vlci převrátili fůru smrkového dřeva na severní stezce a bez klád nevyspravíme palisádu.',
      choices: [
        { label: 'Potřebuješ pomoct se dřevem?', action: 'open_quests' },
        { label: 'Co tě na dřevařině baví nejvíc?', nextNodeId: 'timber' },
        { label: 'Drž se, Zdeňku.', action: 'close' },
      ],
    },
    timber: {
      id: 'timber',
      text: 'Vůně čerstvě štípaného jasanu a vědomí, že z mých trámů stojí krovy v Javorově i mostní zábradlí u Stříbrobrodu. Škoda, že se teď do lesa nikdo neodváží sám.',
      choices: [
        { label: 'Podívám se na úkol „Dřevo pro Borový Dvůr“.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  // --- STŘÍBROBROD ---
  dlg_dalibor: {
    start: {
      id: 'start',
      text: 'Vítej ve Stříbrobrodu, poutníku! Jsem Dalibor. Přes náš kamenný most projde každý vůz, který míří od Javorova až do hlavního města Vesperhradu.',
      choices: [
        { label: 'Chci si odpočinout v karavanseraji.', action: 'rest_inn' },
        { label: 'Nastavit Stříbrobrod jako domov.', action: 'set_home' },
        { label: 'Jaké zprávy nesou formani?', nextNodeId: 'news' },
        { label: 'Otevřít mapu světa.', action: 'open_world_travel' },
        { label: 'Děkuji, Dalibore.', action: 'close' },
      ],
    },
    news: {
      id: 'news',
      text: 'Ve Vesperhradu se prý schází rada kolem krále Aldemara III. a arcikněze Damiána Veyra. A tady na východě? Lidé si šeptají, že v Kryptě zapomenutých opět hoří zelené plameny.',
      choices: [
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_kronikar_matej: {
    start: {
      id: 'start',
      text: 'Zdravím tě, badateli! Jsem Kronikář Matěj. Vedu písemnou korespondenci s Otcem Silvanem z Javorova i s knihovnou ve Vesperhradu. Každý nalezený runový kámen nám pomůže pochopit návrat Přítmí.',
      choices: [
        { label: 'Otevřít Encyklopedii & Bestiář.', action: 'open_handbook' },
        { label: 'Co víš o vytržené stránce v Javorově?', nextNodeId: 'page' },
        { label: 'Zkontrolovat úkoly.', action: 'open_quests' },
        { label: 'Nashledanou.', action: 'close' },
      ],
    },
    page: {
      id: 'page',
      text: 'Silvan mi o ní psal! Prý ji kdysi vytrhl vyslanec, když se po velkém zvonění zapečetila krypta pod kostelem. Pravda může být vyrytá přímo v katakombách staré gardy.',
      choices: [
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_radim: {
    start: {
      id: 'start',
      text: 'Koupím staré brnění, zbraně z katakomb i runové drobnosti! Jsem Radim a u kamenného mostu mám nejlepší výběr na východě Lumerie.',
      choices: [
        { label: 'Obchodovat (nákup / prodej).', action: 'open_merchant' },
        { label: 'Proč je mostní mýto tak vysoké?', nextNodeId: 'toll' },
        { label: 'Později, Radime.', action: 'close' },
      ],
    },
    toll: {
      id: 'toll',
      text: 'Městská posádka zdvojnásobila stráže na příkaz z Vesperhradu. Smečky vlků a bandité z ruin nás stojí čím dál víc povozů. Doufám, že to někdo brzy vyčistí.',
      choices: [
        { label: 'Ukázat zboží.', action: 'open_merchant' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_jaroslav: {
    start: {
      id: 'start',
      text: 'Buď zdráv. Jsem Jaroslav, velím hlídce u mostu ve Stříbrobrodu. Sloužíval jsem s Karlem v Javorově — pokud tě posílá Otec Radovan, máš průchod vždycky volný.',
      choices: [
        { label: 'Potřebuješ pomoct se smečkami u cesty?', action: 'open_quests' },
        { label: 'Chci najmout rytíře do družiny.', action: 'open_knights' },
        { label: 'Vezmu to na vědomí.', action: 'close' },
      ],
    },
  },
  // --- PODSKALÍ ---
  dlg_ema: {
    start: {
      id: 'start',
      text: 'Pojď blíž k ohni, v horách rychle promrzneš. Jsem Ema a držím náš tábor v Podskalí pohromadě, dokud se nezjistí, co probudilo hlubiny pod námi.',
      choices: [
        { label: 'Odpočinout si v táboře.', action: 'rest_inn' },
        { label: 'Nastavit Podskalí jako domov.', action: 'set_home' },
        { label: 'Co se stalo v zavalené štole?', nextNodeId: 'mine' },
        { label: 'Otevřít mapu osad.', action: 'open_world_travel' },
        { label: 'Brzy se vrátím.', action: 'close' },
      ],
    },
    mine: {
      id: 'mine',
      text: 'Můj bratr odešel s poslední skupinou do Křišťálové propasti. Z chodby se pak ozvala hluboká rána jako úder obřího kladiva a modrý prach zahalil vchod. Od té doby nikdo nevyšel.',
      choices: [
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_viktor: {
    start: {
      id: 'start',
      text: 'Sleduj světlo lucerny a nešlapej na popraskaný obsidián. Jsem Viktor. Měřil jsem otřesy pod Podskalím — jejich rytmus přesně odpovídá starým zprávám z Javorova.',
      choices: [
        { label: 'Otevřít Bestiář & Encyklopedii.', action: 'open_handbook' },
        { label: 'Co číhá v Sále Obsidiánového Golema?', nextNodeId: 'golem' },
        { label: 'Zkontrolovat úkoly.', action: 'open_quests' },
        { label: 'Díky za varování.', action: 'close' },
      ],
    },
    golem: {
      id: 'golem',
      text: 'Kamenný strážce, kterého probudil cizí tep z Východu. Při boji sleduj jeho červené kruhy úderů a nezapomeň na schopnost blokování i léčivé lektvary.',
      choices: [
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_tobias: {
    start: {
      id: 'start',
      text: 'Zdar, kamaráde! Jsem Tobiáš, předák horníků v Podskalí. Železa i mědi je pod skálou pořád dost, ale bez jasných krystalových luceren nám chlapi do hloubky nepůjdou.',
      choices: [
        { label: 'Zobrazit úkol „Krystaly z Podskalí“.', action: 'open_quests' },
        { label: 'Co jste slyšeli v nejhlubší šachtě?', nextNodeId: 'echo' },
        { label: 'Ať skála drží, Tobiáši.', action: 'close' },
      ],
    },
    echo: {
      id: 'echo',
      text: 'Znělo to přesně jako vzdálený kostelní zvon, jen hlubší a pomalejší. Jako by pod celou Lumerií spala nějaká obrovská prastará stavba.',
      choices: [
        { label: 'Otevřít úkoly.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  // --- POUSTEVNÍCI MIMO MĚSTO ---
  dlg_mirek: {
    start: {
      id: 'start',
      text: 'Vítám tě pod zelenou klenbou, poutníku. Jsem Mirek. Odešel jsem z Javorova, abych poslouchal les bez hluku lidských sporů — a dnes mi les říká, že se blíží velká změna.',
      choices: [
        { label: 'Můžu ti s něčím pomoci? (Úkoly)', action: 'open_quests' },
        { label: 'Jak cestovat do dalších říší?', nextNodeId: 'realms' },
        { label: 'Otevřít Kroniku & Příručku.', action: 'open_handbook' },
        { label: 'Přeji ti klid, Mirku.', action: 'close' },
      ],
    },
    realms: {
      id: 'realms',
      text: 'Až zesílíš, vydej se na východní okraj světa k Bráně světů — otevře se ti cesta do Popelavého pohoří a poté až do Říše Krvavého měsíce!',
      choices: [
        { label: 'Otevřít mapu světů.', action: 'open_world_travel' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_ambroz: {
    start: {
      id: 'start',
      text: 'Pokoj s tebou, cizinče. Jsem Mnich Ambrož. Zamlada jsem sloužil v hlavním chrámu ve Vesperhradu, ale nakonec jsem zůstal tady, abych hlídal zapečetěný vstup do Prokleté kaple.',
      choices: [
        { label: 'Co se v Prokleté kapli stalo?', nextNodeId: 'chapel' },
        { label: 'Proč jsi odešel z Vesperhradu?', nextNodeId: 'leave' },
        { label: 'Zobrazit úkoly.', action: 'open_quests' },
        { label: 'Zůstanu opatrný.', action: 'close' },
      ],
    },
    chapel: {
      id: 'chapel',
      text: 'Kdysi sloužila k poslednímu rozloučení se strážci cesty. Když se ozval temný zvon, jeden duch se tam uvěznil spolu s truhlou starých relikvií — a ta po vybrání už nikdy znovu nezaroste.',
      choices: [
        { label: 'Podívat se na úkol.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
    leave: {
      id: 'leave',
      text: 'Někteří v nejvyšší radě věří, že lidem stačí vidět jen klidný plamen. Já však věřím, že před temnotou nemá člověk zavírat oči.',
      choices: [
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_bran: {
    start: {
      id: 'start',
      text: 'Vítej uvnitř hostince U Zlomeného štítu! Jsem Bran, bratr hostinské Rózy. Venku na dvoře slyšíš drby celé vesnice, tady u krbu je klid, suchá postel a horké jídlo pro každého dobrodruha.',
      choices: [
        { label: 'Odpočinout si u krbu (100 % HP/MP).', action: 'rest_inn' },
        { label: 'Nastavit Javorov jako svůj domov.', action: 'set_home' },
        { label: 'Znáš nějaké tajemství tohoto hostince?', nextNodeId: 'secret' },
        { label: 'Zatím děkuji, Brane.', action: 'close' },
      ],
    },
    secret: {
      id: 'secret',
      text: 'V rohu vedle schodů do sklepa jsme kdysi nechali zamčenou starou truhlu po prvním hostinském. Kdybys měl cestu kolem, podívej se, jestli už dávno neztrouchnivěla — jen pamatuj, že po otevření už nic nového nevyčaruje!',
      choices: [
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  // --- VESPERHRAD – HLAVNÍ MĚSTO LUMERIE ---
  dlg_aldemar: {
    start: {
      id: 'start',
      text: 'Buď vítán ve Vesperhradu, vyslanče z Javorova. Jsem král Aldemar III. Dopis Otce Radovana jsem četl dvakrát — a potvrzuje mé nejhorší obavy. Celá Lumerie cítí, že se pod východní Citadelou probouzí staré zlo.',
      choices: [
        { label: 'Jaká je situace mezi chrámem a armádou?', nextNodeId: 'rift' },
        { label: 'Jak mohu Lumerii pomoci? (Kapitola II)', action: 'open_quests' },
        { label: 'Chci nahlédnout na mapu celého království.', action: 'open_world_travel' },
        { label: 'S úctou se loučím, Vaše Veličenstvo.', action: 'close' },
      ],
    },
    rift: {
      id: 'rift',
      text: 'Arcikněz Damián Veyr chce vše udržet v tichosti uvnitř Velkého chrámu. Generál Oskar Vran zas volá po uzavření hranic a zbrojení. Já ale potřebuji pravdu — promluv si s Livií Sorenovou v knihovně i s oběma muži.',
      choices: [
        { label: 'Otevřít úkoly Kapitoly II.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_damian: {
    start: {
      id: 'start',
      text: 'Mír Přítmí s tebou, poutníku. Jsem Arcikněz Damián Veyr. Slyšel jsem, že jsi umlčel zvon pod Javorovem — to vyžaduje odvahu i čistou mysl. Bohužel, ozvěna dorazila až pod náš Velký chrám.',
      choices: [
        { label: 'Co se skrývá v Podzemí Velkého chrámu?', nextNodeId: 'undercroft' },
        { label: 'Proč byla z javorovské kroniky vytržena stránka?', nextNodeId: 'page' },
        { label: 'Přijmout nebo zkontrolovat úkol.', action: 'open_quests' },
        { label: 'Odejdu v tichu.', action: 'close' },
      ],
    },
    undercroft: {
      id: 'undercroft',
      text: 'Kdysi tam sloužil bratr Morvran — horlivý inkvizitor, který propadl posedlosti prastarými branami. Museli jsme ho zapečetit za železnými vraty [F]. Dnes se jeho stráž probudila. Sestup dolů a zastav ho dřív, než vyjde na náměstí.',
      choices: [
        { label: 'Otevřít úkol „Stín pod Velkým chrámem“.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
    page: {
      id: 'page',
      text: 'Některá proroctví vzbuzují paniku dřív, než přijde skutečný nepřítel. Když lidé ztratí víru v klid Přítmí, rozpadne se království samo od sebe. Možná jsem ale mlčel příliš dlouho…',
      choices: [
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_oskar: {
    start: {
      id: 'start',
      text: 'Pozor, rekrute! Jsem Generál Oskar Vran, velitel královské armády Vesperhradu. Žádná svíčka nezastaví černé rytíře z východu — jen ocel, štít a disciplína.',
      choices: [
        { label: 'Máš pro mě vojenskou zakázku?', action: 'open_quests' },
        { label: 'Proč jsi zdvojnásobil mýto u Stříbrobrodu?', nextNodeId: 'toll' },
        { label: 'Chci najmout rytíře do své družiny.', action: 'open_knights' },
        { label: 'Rozumím, generále.', action: 'close' },
      ],
    },
    toll: {
      id: 'toll',
      text: 'Z čeho si myslíš, že platíme nové kyrysy u Mistra Bořivoje a posádky u mostů? Kapitán Roland odešel, protože neměl žaludek na tvrdá rozhodnutí. Až porazíš pár černých rytířů na východní cestě, pochopíš proč.',
      choices: [
        { label: 'Otevřít úkol „Rozkaz generála Vrana“.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_livia: {
    start: {
      id: 'start',
      text: 'Konečně někdo, kdo se nebojí prachu ani zakázaných otázek! Jsem Livia Sorenová, hlavní archivářka Vesperhradu. Otec Silvan z Javorova mi poslal zprávu o tvém příchodu.',
      choices: [
        { label: 'Co jsi našla v Knihovně starých svitků?', nextNodeId: 'scrolls' },
        { label: 'Můžu ti pomoci rozluštit zapečetěnou listinu?', action: 'open_quests' },
        { label: 'Otevřít Encyklopedii & Kroniku.', action: 'open_handbook' },
        { label: 'Brzy se vrátím, Livie.', action: 'close' },
      ],
    },
    scrolls: {
      id: 'scrolls',
      text: 'Javorov, Borový Dvůr, Stříbrobrod, Podskalí i Vesperhrad leží na prastaré ochranné linii. Někdo z řádu před padesáti lety ukryl mapu této sítě pod neviditelný inkoust. Přines mi 2 arkánní krystaly a odhalíme ji!',
      choices: [
        { label: 'Otevřít úkol „Zapečetěná knihovna“.', action: 'open_quests' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_borivoj: {
    start: {
      id: 'start',
      text: 'Á, teplo výhně a cinkot oceli! Jsem Mistr Bořivoj, královský zbrojíř Vesperhradu. Slyšel jsem, že znáš mého starého učně Havla z Javorova — pořád kleje na záda, ale lepšího kováře na jihu nenajdeš!',
      choices: [
        { label: 'Chci ukovat zbraně nebo zbroj.', action: 'open_crafting' },
        { label: 'Potřebuješ nějakou vzácnou rudu?', action: 'open_quests' },
        { label: 'Ať oheň neuhasne, mistře.', action: 'close' },
      ],
    },
  },
  dlg_klara_alch: {
    start: {
      id: 'start',
      text: 'Vítám tě v Královské apatyce! Jsem Alchymistka Klára. Právě zkoumám vzorek černého medu a šedého popela, který mi poslala Sestra Bohdana z Javorova — reaguje s krystaly z Podskalí jako živý!',
      choices: [
        { label: 'Chci namíchat lektvary a protijedy.', action: 'open_crafting' },
        { label: 'Co jsi o tom černém medu zjistila?', nextNodeId: 'honey' },
        { label: 'Nechám tě pracovat, Kláro.', action: 'close' },
      ],
    },
    honey: {
      id: 'honey',
      text: 'Není to obyčejná plíseň, ale jemný prach z hlubin ruin. Každému, kdo sestoupí do Podzemí Velkého chrámu, doporučuji silný lektvar a protijed v kapse.',
      choices: [
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_bernard: {
    start: {
      id: 'start',
      text: 'Dobré pořízení na Velkém tržišti Vesperhradu! Jsem Bernard, představený zdejších kupců. Koupím všechnu kořist z tvých výprav a nabízím nejlepší výbavu v Lumerii.',
      choices: [
        { label: 'Otevřít obchod (nákup / prodej).', action: 'open_merchant' },
        { label: 'Jak si vede obchod v hlavním městě?', nextNodeId: 'trade' },
        { label: 'Zatím jen prohlížím.', action: 'close' },
      ],
    },
    trade: {
      id: 'trade',
      text: 'Když bude cesta přes Stříbrobrod bezpečná a horníci v Podskalí znovu otevřou šachty, Vesperhrad zase rozkvete. Každý splněný úkol pro Cech kupců ti zlepší ceny po celém království!',
      choices: [
        { label: 'Ukázat zboží.', action: 'open_merchant' },
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_stepanka: {
    start: {
      id: 'start',
      text: 'Vítej U Zlatého lva! Jsem Štěpánka. Po dlouhé cestě z Javorova nebo Podskalí si tu zasloužíš horkou pečeni a pořádný spánek.',
      choices: [
        { label: 'Odpočinout si v hostinci.', action: 'rest_inn' },
        { label: 'Nastavit Vesperhrad jako svůj domov.', action: 'set_home' },
        { label: 'Co se povídá v hlavním městě?', nextNodeId: 'rumors' },
        { label: 'Díky, Štěpánko.', action: 'close' },
      ],
    },
    rumors: {
      id: 'rumors',
      text: 'Včera tu seděli dva vyslanci z hradu a hádali se, jestli se má odemknout Podzemí Velkého chrámu. Prý tam dole někdo pálí fialové pochodně už celý týden.',
      choices: [
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_ctibor: {
    start: {
      id: 'start',
      text: 'Pěkný den, občane. Jsem Strážný Ctibor z královské gardy. Náměstí Vesperhradu je klidné, ale po půlnoci se od schodů Velkého chrámu ozývá zvláštní dunění.',
      choices: [
        { label: 'Chci najmout doprovod do podzemí.', action: 'open_knights' },
        { label: 'Díky za hlídku, Ctibore.', action: 'close' },
      ],
    },
  },
  dlg_vojtech: {
    start: {
      id: 'start',
      text: 'Zdravím tě, poutníku! Jsem Vojtěch, sběratel starých cestovních map. Věděl jsi, že když spojíš Javorov, Borový Dvůr, Stříbrobrod, Podskalí a Vesperhrad, tvoří ochrannou hvězdu kolem celého údolí?',
      choices: [
        { label: 'Podívat se na mapu celého světa (2000×2000).', action: 'open_world_travel' },
        { label: 'Zajímavé, díky Vojtěchu!', action: 'close' },
      ],
    },
  },
  dlg_eliska: {
    start: {
      id: 'start',
      text: 'Vítám tě na horním nádvoří Vesperhradu. Jsem Eliška. Miluji tohle město, ale cítím, že mezi králem Aldemarem, arciknězem Damiánem a generálem Vranem roste mlčení, které nám škodí.',
      choices: [
        { label: 'Kdo podle tebe mluví pravdu?', nextNodeId: 'truth' },
        { label: 'Přeji klidný den, paní Eliško.', action: 'close' },
      ],
    },
    truth: {
      id: 'truth',
      text: 'Král Aldemar III. naslouchá obyčejným lidem, a Livia Sorenová nikdy nelže. Kdybych hledala odpovědi, začala bych právě v Knihovně starých svitků [F].',
      choices: [
        { label: 'Zpět.', nextNodeId: 'start' },
      ],
    },
  },
  dlg_radomir: {
    start: {
      id: 'start',
      text: 'Vítej v Trůnním sále Vesperhradu. Jsem Herold Radomír, komoří krále Aldemara III. Všechny zprávy z Javorova a Stříbrobrodu pečlivě zakládáme pro velkou radu.',
      choices: [
        { label: 'Otevřít úkoly & mapu království.', action: 'open_quests' },
        { label: 'Otevřít Velkou kroniku.', action: 'open_handbook' },
        { label: 'Děkuji, herolde.', action: 'close' },
      ],
    },
  },
  dlg_erazim: {
    start: {
      id: 'start',
      text: 'Ach, vítám tě mezi starými svitky! Jsem Knihovník Erazim. Livia Sorenová ti jistě říkala o staré kronice zvonů — v rohu sálu stojí i stará truhla našeho archivu.',
      choices: [
        { label: 'Otevřít Encyklopedii & Kroniku.', action: 'open_handbook' },
        { label: 'Zkontrolovat úkoly.', action: 'open_quests' },
        { label: 'Nechám tě číst, Erazime.', action: 'close' },
      ],
    },
  },
  dlg_svet_chamberlain: {
    start: {
      id: 'start',
      text: 'Vítej mezi zlatými hradbami Světlohradu, cizinče. Jsem Komoří Valerián. Velekrál Aurelius IV. bdí v nejhlubší trůnní svatyni pod hradem, aby udržel pečeť Slunce nezlomenou.',
      choices: [
        { label: 'Jak je zabezpečené podzemí Velekrále?', nextNodeId: 'citadel' },
        { label: 'Otevřít Velkou kroniku.', action: 'open_handbook' },
        { label: 'Odcházím.', action: 'close' },
      ],
    },
    citadel: {
      id: 'citadel',
      text: 'Tři patra zlaté gardy, paladinů řádu Slunce a prastarých strážců. Kdo by se opovážil pozvednout zbraň proti Velekráli Aureliovi IV., uvrhl by celý Světlohrad do věčného bezvládí!',
      choices: [{ label: 'Rozumím.', nextNodeId: 'start' }],
    },
  },
  dlg_svet_merchant: {
    start: {
      id: 'start',
      text: 'Vítej u Královského kupce Tadeáše! Dokud nad Světlohradem vlaje zlatá korouhev Velekrále Aurelia IV., proudí k nám karavany z celého západu.',
      choices: [
        { label: 'Ukázat zboží královského trhu.', action: 'open_merchant' },
        { label: 'Sbohem.', action: 'close' },
      ],
    },
  },
  dlg_svet_blacksmith: {
    start: {
      id: 'start',
      text: 'Zlatá výheň Světlohradu nikdy nevyhasíná! Kovu zbroje pro paladiny Slunce i poutníky, kteří ctí zákon království.',
      choices: [
        { label: 'Otevřít kovárnu a výrobu.', action: 'open_crafting' },
        { label: 'Zatím nic nepotřebuji.', action: 'close' },
      ],
    },
  },
  dlg_svet_inn: {
    start: {
      id: 'start',
      text: 'Vítej v královském hostinci U Zlatého štítu! Přes den tu obědvají kupci z tržiště a po soumraku se u krbu schází půlka řemeslníků celého Světlohradu.',
      choices: [
        { label: 'Odpočinout si v hostinci.', action: 'rest_inn' },
        { label: 'Děkuji, hostinská.', action: 'close' },
      ],
    },
  },
  dlg_svet_watch_captain: {
    start: {
      id: 'start',
      text: 'Stůj rovně, poutníku. Jsem Hejtman Zlaté brány Marek. Dvojité hradby Světlohradu o rozloze 300×200 sáhů střeží dvanáct věží, čtyři vnější brány a vnitřní citadela Velekrále.',
      choices: [
        { label: 'Jak funguje střídání denní a noční stráže?', nextNodeId: 'shifts' },
        { label: 'Pokračuji v cestě.', action: 'close' },
      ],
    },
    shifts: {
      id: 'shifts',
      text: 'Za bílého dne hlídáme tržní třídy, mlýny a přístupy k hradu. Jakmile padne noc, rozsvítí ponocní lucerny a zdvojnásobíme hlídky u všech čtyř bran!',
      choices: [{ label: 'Rozumím, hejtmane.', nextNodeId: 'start' }],
    },
  },
  dlg_svet_night_watch: {
    start: {
      id: 'start',
      text: 'Lucerna svítí a hradby drží! Jsem Ponocný Barnabáš — přes den pospávám u kasáren, ale jakmile se setmí, obcházím celé východní město a kontroluji závory.',
      choices: [
        { label: 'Děje se v noci za hradbami něco podezřelého?', nextNodeId: 'night' },
        { label: 'Klidnou službu, Barnabáši.', action: 'close' },
      ],
    },
    night: {
      id: 'night',
      text: 'Z východních lesů občas doléhá vytí a šepot Přítmí. Dokud ale v podzemí pod hradem bdí Velekrál Aurelius IV., žádný stín přes naše zdi neprojde bez boje.',
      choices: [{ label: 'Díky za varování.', nextNodeId: 'start' }],
    },
  },
  dlg_svet_miller: {
    start: {
      id: 'start',
      text: 'Slyšíš, jak lopatky zpívají? Jsem Královský mlynář Vavřinec. Naše dva západní větrné mlýny melou obilí pro celou posádku Světlohradu.',
      choices: [
        { label: 'Odkud berete tolik obilí?', nextNodeId: 'grain' },
        { label: 'Ať se kola točí!', action: 'close' },
      ],
    },
    grain: {
      id: 'grain',
      text: 'Přímo uvnitř západních hradeb máme chráněná královská pole a sady — i kdyby nás obléhali celé měsíce, Světlohrad hlady nepadne!',
      choices: [{ label: 'Chytré opevnění.', nextNodeId: 'start' }],
    },
  },
  dlg_svet_farmer: {
    start: {
      id: 'start',
      text: 'Od úsvitu do soumraku na polích a večer ke krbu! Jsem Statkářka Johana ze západního předměstí Světlohradu.',
      choices: [
        { label: 'Potřebuješ něco z trhů nebo dílen?', nextNodeId: 'work' },
        { label: 'Přeji dobrou úrodu.', action: 'close' },
      ],
    },
    work: {
      id: 'work',
      text: 'Dokud kovářka Aurelie spravuje pluhy a slunce hřeje západní lány, sklizeň je bohatá. Večer ale raději zamykáme stodoly.',
      choices: [{ label: 'Měj se dobře.', nextNodeId: 'start' }],
    },
  },
  dlg_svet_baker: {
    start: {
      id: 'start',
      text: 'Čerstvé zlaté bochníky přímo z pece! Jsem Pekařka Rozálie — ráno zadělávám těsto z Vavřincovy mouky a do večera prodávám na královském tržišti.',
      choices: [
        { label: 'Koupit zásoby na cestu.', action: 'open_merchant' },
        { label: 'Voní to skvěle, Rozálie.', action: 'close' },
      ],
    },
  },
  dlg_svet_jeweler: {
    start: {
      id: 'start',
      text: 'Zlatnická lupa nelže, příteli! Jsem Klenotník Melichar. Brousím sluneční drahokamy pro šlechtu i paladiny Světlohradu.',
      choices: [
        { label: 'Prohlédnout cenné zboží.', action: 'open_merchant' },
        { label: 'Sbohem, mistře.', action: 'close' },
      ],
    },
  },
  dlg_svet_alchemist: {
    start: {
      id: 'start',
      text: 'Pozor na křivule! Jsem Magistr Celestýn z Alchymistické fakulty Světla. Přes den destilujeme elixíry proti jedům Přítmí, v noci pozorujeme hvězdy nad citadelou.',
      choices: [
        { label: 'Nakoupit lektvary a protijedy.', action: 'open_merchant' },
        { label: 'Otevřít alchymii a výrobu.', action: 'open_crafting' },
        { label: 'Nebudu rušit pokusy.', action: 'close' },
      ],
    },
  },
  dlg_svet_priestess: {
    start: {
      id: 'start',
      text: 'Nechť tě hřeje paprsek Katedrály Slunce. Jsem Velekněžka Evelína. Ve dne žehnáme rytířům na nádvoří, za soumraku rozžínáme věčné ohně kolem chrámu.',
      choices: [
        { label: 'Pověz mi o Katedrále Slunce a třech patrech pod hradem.', nextNodeId: 'lore' },
        { label: 'Pokoj s tebou.', action: 'close' },
      ],
    },
    lore: {
      id: 'lore',
      text: 'Pod centrální citadelou leží tři posvátná patra: nejprve kasárna Zlaté gardy, níže krypta padlých paladinů a úplně dole trůnní svatyně, kde Velekrál Aurelius IV. střeží Korunu Světla.',
      choices: [{ label: 'Děkuji za poučení.', nextNodeId: 'start' }],
    },
  },
  dlg_svet_archivist: {
    start: {
      id: 'start',
      text: 'Ticho v síni svitků! Jsem Královský archivář Benedikt. Zapisuji dějiny západních plání, rodokmeny králů i smlouvy s Lumerií.',
      choices: [
        { label: 'Nahlédnout do Příručky a kronik světa.', action: 'open_handbook' },
        { label: 'Už jdu po špičkách.', action: 'close' },
      ],
    },
  },
  dlg_svet_armorer: {
    start: {
      id: 'start',
      text: 'Každý plát na hrudi paladina prošel mou kovadlinou! Jsem Platnéř Ctibor ze severovýchodní slévárny.',
      choices: [
        { label: 'Využít královskou kovárnu a slévání.', action: 'open_crafting' },
        { label: 'Dobrá práce, Ctibore.', action: 'close' },
      ],
    },
  },
  dlg_svet_herald: {
    start: {
      id: 'start',
      text: 'Slyšte provolání Koruny Světla! Jsem Královský herold Julián. Kdo přichází v míru a s čistým štítem, je ve všech čtvrtích Světlohradu vítán!',
      choices: [
        { label: 'Kde ve městě najdu jednotlivé čtvrtě?', nextNodeId: 'districts' },
        { label: 'Děkuji, herolde.', action: 'close' },
      ],
    },
    districts: {
      id: 'districts',
      text: 'Uprostřed stojí Vnitřní citadela s Velkým hradem, Katedrálou Slunce a kasárnami. Na severovýchodě najdeš kovárny a alchymisty, na jihovýchodě Velké tržiště a hostinec U Zlatého štítu, a na západě královské mlýny, sady a statky!',
      choices: [{ label: 'Výborný přehled.', nextNodeId: 'start' }],
    },
  },
  dlg_svet_bard: {
    start: {
      id: 'start',
      text: 'Struny loutny hrají ve dne na náměstí a v noci u Zlatého štítu! Jsem Mistr loutny Florián — skládám balady o hrdinech i pádech králů.',
      choices: [
        { label: 'O čem teď lidé ve Světlohradu zpívají?', nextNodeId: 'song' },
        { label: 'Hraj dál, Floriáne.', action: 'close' },
      ],
    },
    song: {
      id: 'song',
      text: 'O novém panství na východních pláních a o tom, zda jeho vládce přinese západním říším spojenectví, nebo popel a válku!',
      choices: [{ label: 'Čas ukáže.', nextNodeId: 'start' }],
    },
  },
};

export const MERCHANT_STOCK_IDS: string[] = [
  'hp_potion_small',
  'mana_potion_small',
  'at_antidote',
  'at_bandage',
  'at_clarity_tonic',
  'at_blackwater_brew',
  'at_berserk_draught',
  'hp_potion_large',
  'elixir_fury',
  'iron_sword',
  'hunter_bow',
  'apprentice_staff',
  'forest_axe',
  'ranger_longbow',
  'moonwood_wand',
  'chainmail_hauberk',
  'boarhide_vest',
  'silk_traveler_cloak',
  'brigandine_coat',
  'lumeria_acolyte_robe',
  'chitin_breastplate',
  'royal_vesper_plate',
  'iron_helm',
  'silk_hood',
  'royal_greathelm',
  'iron_gauntlets',
  'chitin_gauntlets',
  'wanderer_boots',
  'royal_greaves',
  'knight_plate',
  'steel_crossbow',
  'arcane_crystal_staff',
  'ring_of_ember',
  'ruby_amulet',
  'op_titan_elixir',
  'op_treasure_map',
  'op_gilded_shield',
  'op_shadow_cloak',
  'op_emerald_bow',
  'op_storm_greatsword',
  ...EXPANDED_MERCHANT_STOCK_IDS,
];

export function xpForLevel(level: number): number {
  // Smooth, addictive RPG progression curve: crisp early levels (1-15), steady midgame (15-50), true endgame climb toward Lv 100!
  return Math.floor(80 * Math.pow(level, 1.56) + level * 28);
}

export function xpForSpecLevel(specLevel: number): number {
  return Math.floor(72 * Math.pow(specLevel, 1.5) + specLevel * 22);
}

export function getItemRarity(item: InventoryItem): Rarity {
  return item.rarityOverride ?? ITEMS[item.defId]?.rarity ?? 'common';
}

/** Converts positive integer fusion rank (1, 2, 3, 4, ...) to Roman numerals (I, II, III, IV, ...). */
export function toRomanNumeral(num: number): string {
  const n = Math.max(0, Math.floor(num));
  if (n <= 0) return '';
  if (n >= 4000) return `${n}`;
  const table: [number, string][] = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rem = n;
  let res = '';
  for (const [val, sym] of table) {
    while (rem >= val) {
      res += sym;
      rem -= val;
    }
  }
  return res;
}

export function getItemDisplayName(item: InventoryItem): string {
  const baseName = ITEMS[item.defId]?.name ?? item.defId;
  const rank = Math.max(0, Math.floor(item.fusionRank ?? 0));
  return rank > 0 ? `${baseName} ${toRomanNumeral(rank)}` : baseName;
}

/**
 * Chapter 26 Diminishing-Returns Infinite Legendary Fusion multiplier:
 * Each step k adds +8.0% / (1 + 0.28 * (k - 1)), so early fusions feel rewarding (+8%, +6.25%, +5.13%...)
 * and later fusions stay strictly positive forever without breaking game balance.
 */
export function getFusionMultiplier(fusionRank: number): number {
  const r = Math.max(0, Math.floor(fusionRank));
  let bonus = 0;
  for (let k = 1; k <= r; k++) {
    bonus += 0.08 / (1 + 0.28 * (k - 1));
  }
  return 1 + bonus;
}

/** Diminishing special-effect potency bonus (%) preserved & gently boosted per Legendary Fusion rank. */
export function getFusionUniqueEffectBonusPct(fusionRank: number): number {
  const r = Math.max(0, Math.floor(fusionRank));
  let pct = 0;
  for (let k = 1; k <= r; k++) {
    pct += 4.5 / (1 + 0.3 * (k - 1));
  }
  return Math.round(pct);
}

/** Diminishing flat increment helper so every tier adds a gentle, bounded bonus. */
function getFusionFlatSum(fusionRank: number, firstStep: number, decay = 0.24): number {
  const r = Math.max(0, Math.floor(fusionRank));
  let sum = 0;
  for (let k = 1; k <= r; k++) {
    sum += firstStep / (1 + decay * (k - 1));
  }
  return sum;
}

export function getEffectiveItemStats(item: InventoryItem): ItemStats {
  const def = ITEMS[item.defId];
  const base = def?.stats ?? {};
  const bonus = item.bonusStats ?? {};
  const fusionRank = Math.max(0, Math.floor(item.fusionRank ?? 0));
  const fusionMult = getFusionMultiplier(fusionRank);
  const out: ItemStats = {};
  const keys: (keyof ItemStats)[] = [
    'hp',
    'mana',
    'str',
    'mag',
    'dmg',
    'critChance',
    'critDamage',
    'defense',
    'attackSpeed',
    'moveSpeed',
    'hpRegen',
    'manaRegen',
  ];
  for (const k of keys) {
    let val = (base[k] ?? 0) + (bonus[k] ?? 0);
    if (val > 0 && fusionRank > 0) {
      // Crit/speed stats scale more conservatively to keep endgame combat crisp
      const effMult =
        k === 'critChance' || k === 'critDamage' || k === 'attackSpeed' || k === 'moveSpeed'
          ? 1 + (fusionMult - 1) * 0.45
          : fusionMult;
      val = val * effMult;
    }
    if (val !== 0) out[k] = Number(val.toFixed(2));
  }
  if (fusionRank > 0 && def?.category === 'equipment') {
    out.hp = Number(((out.hp ?? 0) + getFusionFlatSum(fusionRank, 14, 0.25)).toFixed(2));
    if (def.slot === 'weapon') {
      out.dmg = Number(((out.dmg ?? 0) + getFusionFlatSum(fusionRank, 3.0, 0.24)).toFixed(2));
    } else {
      out.defense = Number(((out.defense ?? 0) + getFusionFlatSum(fusionRank, 2.2, 0.24)).toFixed(2));
    }
  }
  return out;
}

// === CHAPTER 27: LEVEL 40 MASTER OF RESOURCES — GATHERING TOOLS (TIERS 1..4) ===
export interface GatheringToolTierDef {
  tier: number;
  title: string;
  speedMult: number; // < 1 means faster harvesting
  unlocksText: string;
  goldCost: number;
  materials: { itemDefId: string; qty: number }[];
}

export interface GatheringToolDef {
  kind: import('./types').GatheringToolKind;
  name: string;
  description: string;
  tiers: GatheringToolTierDef[];
}

export const GATHERING_TOOL_DEFS: GatheringToolDef[] = [
  {
    kind: 'axe',
    name: 'Dřevorubecká sekera',
    description: 'Kácení všech druhů stromů, kmenů a od Úr. 2+ i vzácného prastarého dřeva.',
    tiers: [
      { tier: 1, title: 'Železná sekera', speedMult: 1.0, unlocksText: 'Běžné stromy (dub, borovice, bříza, smrk)', goldCost: 0, materials: [] },
      { tier: 2, title: 'Ocelová sekera', speedMult: 0.78, unlocksText: 'Prastaré duby & Prastaré dřevo (+22 % rychlost)', goldCost: 2400, materials: [{ itemDefId: 'mat_wood', qty: 12 }, { itemDefId: 'mat_iron', qty: 10 }, { itemDefId: 'mat_copper', qty: 6 }] },
      { tier: 3, title: 'Mithrilová sekera', speedMult: 0.58, unlocksText: 'Prokleté & Smaragdové velikány (+42 % rychlost, +1 kus)', goldCost: 6200, materials: [{ itemDefId: 'mat_ancient_wood', qty: 8 }, { itemDefId: 'mat_mithril', qty: 8 }, { itemDefId: 'mat_silver', qty: 6 }] },
      { tier: 4, title: 'Mistrovská krystalová sekera', speedMult: 0.42, unlocksText: 'Maximální rychlost kácení a bonus prastarého dřeva', goldCost: 14000, materials: [{ itemDefId: 'mat_ancient_wood', qty: 14 }, { itemDefId: 'mat_gold_ore', qty: 8 }, { itemDefId: 'mat_crystal', qty: 8 }] },
    ],
  },
  {
    kind: 'pickaxe',
    name: 'Hornický krumpáč',
    description: 'Těžba kamene, mědi, železa a s vyšší úrovní i stříbra, zlata, mithrilu a vzácných minerálů.',
    tiers: [
      { tier: 1, title: 'Železný krumpáč', speedMult: 1.0, unlocksText: 'Stavební kámen, měděná a železná ruda', goldCost: 0, materials: [] },
      { tier: 2, title: 'Ocelový krumpáč', speedMult: 0.78, unlocksText: 'Stříbrná ruda & skalní věže (+22 % rychlost)', goldCost: 2600, materials: [{ itemDefId: 'mat_stone', qty: 14 }, { itemDefId: 'mat_iron', qty: 12 }, { itemDefId: 'mat_copper', qty: 8 }] },
      { tier: 3, title: 'Mithrilový krumpáč', speedMult: 0.58, unlocksText: 'Zlatá ruda, mithril & vzácné minerály (+42 % rychlost)', goldCost: 6800, materials: [{ itemDefId: 'mat_silver', qty: 8 }, { itemDefId: 'mat_mithril', qty: 8 }, { itemDefId: 'mat_stone', qty: 20 }] },
      { tier: 4, title: 'Mistrovský krystalový krumpáč', speedMult: 0.42, unlocksText: 'Okamžitá těžba hlubinných žil & bonus vzácných nerostů', goldCost: 15500, materials: [{ itemDefId: 'mat_gold_ore', qty: 10 }, { itemDefId: 'mat_rare_mineral', qty: 6 }, { itemDefId: 'mat_crystal', qty: 8 }] },
    ],
  },
  {
    kind: 'sickle',
    name: 'Bylinkářský srp',
    description: 'Šetrná sklizeň léčivých bylin, keřů, magických hub a přírodních vláken.',
    tiers: [
      { tier: 1, title: 'Železný srp', speedMult: 1.0, unlocksText: 'Běžné keře, byliny a lesní houby', goldCost: 0, materials: [] },
      { tier: 2, title: 'Stříbrný srp', speedMult: 0.76, unlocksText: 'Zářící houby & vzácné byliny (+24 % rychlost)', goldCost: 1900, materials: [{ itemDefId: 'mat_herb', qty: 12 }, { itemDefId: 'mat_silver', qty: 4 }, { itemDefId: 'mat_wood', qty: 8 }] },
      { tier: 3, title: 'Runový srp', speedMult: 0.56, unlocksText: 'Dvojnásobný sběr bylin a hub', goldCost: 5200, materials: [{ itemDefId: 'mat_mushroom', qty: 14 }, { itemDefId: 'mat_mithril', qty: 6 }, { itemDefId: 'mat_crystal', qty: 4 }] },
      { tier: 4, title: 'Srp Mistra přírody', speedMult: 0.4, unlocksText: 'Blesková sklizeň a šance na krystalovou esenci', goldCost: 11500, materials: [{ itemDefId: 'mat_ancient_wood', qty: 8 }, { itemDefId: 'mat_gold_ore', qty: 6 }, { itemDefId: 'mat_rare_mineral', qty: 4 }] },
    ],
  },
  {
    kind: 'chisel',
    name: 'Krystalové dláto',
    description: 'Specializovaný nástroj pro těžbu vzácných arkánních a neobnovitelných hlubinných krystalů.',
    tiers: [
      { tier: 1, title: 'Kovové dláto', speedMult: 1.0, unlocksText: 'Běžné krystalové úlomky', goldCost: 0, materials: [] },
      { tier: 2, title: 'Runové dláto', speedMult: 0.78, unlocksText: 'Velká krystalová ložiska (+22 % rychlost)', goldCost: 3400, materials: [{ itemDefId: 'mat_iron', qty: 10 }, { itemDefId: 'mat_silver', qty: 6 }, { itemDefId: 'mat_crystal', qty: 5 }] },
      { tier: 3, title: 'Mithrilové dláto', speedMult: 0.58, unlocksText: 'Hlubinné krystaly & vzácné nerosty (trvalá ložiska)', goldCost: 8200, materials: [{ itemDefId: 'mat_mithril', qty: 10 }, { itemDefId: 'mat_crystal', qty: 10 }, { itemDefId: 'mat_gold_ore', qty: 6 }] },
      { tier: 4, title: 'Mistrovské astrální dláto', speedMult: 0.42, unlocksText: 'Maximální výtěžek ze vzácných krystalových žil', goldCost: 18000, materials: [{ itemDefId: 'mat_void_crystal', qty: 5 }, { itemDefId: 'mat_rare_mineral', qty: 8 }, { itemDefId: 'mat_gold_ore', qty: 10 }] },
    ],
  },
];

export const OWN_KINGDOM_GRID_COLS = 9;
export const OWN_KINGDOM_GRID_ROWS = 7;

export interface OwnKingdomPlotDef {
  id: import('./types').OwnKingdomPlotId;
  name: string;
  regionLabel: string;
  description: string;
  bonusText: string;
  tx: number;
  ty: number;
  costGold: number;
  foodMult: number;
  taxMult: number;
  defenseMult: number;
  darkDiscountMult: number;
  accentColor: string;
}

export const OWN_KINGDOM_PLOTS: OwnKingdomPlotDef[] = [
  {
    id: 'meadow_vale',
    name: 'Zelená kotlina',
    regionLabel: 'Úrodná planina JZ od Javorova',
    description: 'Slunná rovina s úrodnou půdou a dobrým přístupem k silnici do Světlohradu.',
    bonusText: '+25 % produkce jídla · +8 % spokojenost poddaných',
    tx: 835,
    ty: 1140,
    costGold: 25000,
    foodMult: 1.25,
    taxMult: 1.0,
    defenseMult: 1.0,
    darkDiscountMult: 1.0,
    accentColor: '#34d399',
  },
  {
    id: 'river_crossing',
    name: 'Říční brod',
    regionLabel: 'Obchodní křižovatka u západní řeky',
    description: 'Strategický obchodní uzel, kudy proudí karavany mezi Javorovem a městy.',
    bonusText: '+30 % výnos daní a tržiště',
    tx: 890,
    ty: 1085,
    costGold: 28000,
    foodMult: 1.1,
    taxMult: 1.3,
    defenseMult: 1.0,
    darkDiscountMult: 1.0,
    accentColor: '#38bdf8',
  },
  {
    id: 'iron_highlands',
    name: 'Železné vrchy',
    regionLabel: 'Skalnatá vysočina u severních dolů',
    description: 'Přirozeně opevněný horský ostroh obklopený ložisky kamene a železa.',
    bonusText: '+30 % obranná síla království · +2 železa z každé sklizně daní',
    tx: 850,
    ty: 920,
    costGold: 32000,
    foodMult: 0.95,
    taxMult: 1.05,
    defenseMult: 1.3,
    darkDiscountMult: 1.0,
    accentColor: '#f59e0b',
  },
  {
    id: 'twilight_frontier',
    name: 'Pomezí Přítmí',
    regionLabel: 'Temné východní pohraničí',
    description: 'Zamlžená planina na dosah temných frakcí a starých krypt. Ideální pro temného vládce.',
    bonusText: '-25 % cena temných rituálů, temného trhu a temné armády',
    tx: 1155,
    ty: 1140,
    costGold: 35000,
    foodMult: 0.95,
    taxMult: 1.1,
    defenseMult: 1.15,
    darkDiscountMult: 0.75,
    accentColor: '#c084fc',
  },
];

export function getOwnKingdomPlot(plotId?: import('./types').OwnKingdomPlotId): OwnKingdomPlotDef {
  return OWN_KINGDOM_PLOTS.find((p) => p.id === plotId) ?? OWN_KINGDOM_PLOTS[0];
}

export interface OwnKingdomBuildingDef {
  id: import('./types').OwnKingdomBuildingId;
  name: string;
  category: import('./types').OwnKingdomBuildingCategory;
  description: string;
  perkText: string;
  goldCost: number;
  woodCost: number;
  stoneCost: number;
  ironCost: number;
  crystalCost: number;
  foodDelta: number;      // >0 produces food, <0 consumes food
  workersDelta: number;   // >0 provides housing/workforce, <0 requires workers
  happinessDelta: number; // affects kingdom morale
  defensePower: number;   // defense rating against raids/sieges
  taxIncomeBonus: number; // extra gold per tax collection
  defaultGridX: number;   // 0..8
  defaultGridY: number;   // 0..6
  offsetTx: number;
  offsetTy: number;
  spriteKey: import('./types').WorldBuilding['spriteKey'];
  w: number;
  h: number;
}

export const OWN_KINGDOM_PLOT_COST = 25000;
export const OWN_KINGDOM_MIN_LEVEL = 40;

export const OWN_KINGDOM_BUILDINGS: OwnKingdomBuildingDef[] = [
  {
    id: 'keep',
    name: 'Královská tvrz',
    category: 'governance',
    description: 'Sídlo tvé moci a srdce nového království. Nezbytné pro dosažení fáze Království.',
    perkText: '+80 HP, +8 Obrany · +35 obrany říše',
    goldCost: 8000,
    woodCost: 24,
    stoneCost: 32,
    ironCost: 12,
    crystalCost: 0,
    foodDelta: -4,
    workersDelta: 6,
    happinessDelta: 12,
    defensePower: 35,
    taxIncomeBonus: 900,
    defaultGridX: 4,
    defaultGridY: 1,
    offsetTx: 0,
    offsetTy: -9,
    spriteKey: 'castle_keep',
    w: 256,
    h: 204,
  },
  {
    id: 'town_hall',
    name: 'Správní radnice',
    category: 'governance',
    description: 'Koordinuje správu panství, zákoník a výběr desátků.',
    perkText: '+4 ke všem atributům · +600 zl. k daním',
    goldCost: 4200,
    woodCost: 20,
    stoneCost: 20,
    ironCost: 6,
    crystalCost: 0,
    foodDelta: -2,
    workersDelta: 4,
    happinessDelta: 10,
    defensePower: 8,
    taxIncomeBonus: 600,
    defaultGridX: 3,
    defaultGridY: 2,
    offsetTx: -5,
    offsetTy: -4,
    spriteKey: 'hall',
    w: 168,
    h: 144,
  },
  {
    id: 'cottage',
    name: 'Obytná čtvrť osadníků',
    category: 'housing_food',
    description: 'Domy pro řemeslníky, rodiny a pomocníky tvého panství.',
    perkText: '+12 pracovní síly · +40 HP',
    goldCost: 2200,
    woodCost: 18,
    stoneCost: 10,
    ironCost: 2,
    crystalCost: 0,
    foodDelta: -5,
    workersDelta: 12,
    happinessDelta: 6,
    defensePower: 4,
    taxIncomeBonus: 350,
    defaultGridX: 1,
    defaultGridY: 4,
    offsetTx: -14,
    offsetTy: 5,
    spriteKey: 'tavern',
    w: 144,
    h: 126,
  },
  {
    id: 'farm',
    name: 'Královský statek a pole',
    category: 'housing_food',
    description: 'Zajišťuje dostatek obilí a potravin pro rostoucí obyvatelstvo.',
    perkText: '+18 produkce jídla · +3 HP regen/s',
    goldCost: 2400,
    woodCost: 16,
    stoneCost: 8,
    ironCost: 4,
    crystalCost: 0,
    foodDelta: 18,
    workersDelta: -3,
    happinessDelta: 8,
    defensePower: 2,
    taxIncomeBonus: 200,
    defaultGridX: 2,
    defaultGridY: 5,
    offsetTx: -10,
    offsetTy: 9,
    spriteKey: 'hall',
    w: 158,
    h: 134,
  },
  {
    id: 'granary',
    name: 'Velká sýpka a mlýn',
    category: 'housing_food',
    description: 'Uchovává zásoby jídla na zimu a během obléhání.',
    perkText: '+14 produkce jídla · +8 % spokojenosti',
    goldCost: 3100,
    woodCost: 18,
    stoneCost: 14,
    ironCost: 4,
    crystalCost: 0,
    foodDelta: 14,
    workersDelta: -2,
    happinessDelta: 8,
    defensePower: 4,
    taxIncomeBonus: 250,
    defaultGridX: 1,
    defaultGridY: 5,
    offsetTx: -15,
    offsetTy: 9,
    spriteKey: 'windmill',
    w: 142,
    h: 164,
  },
  {
    id: 'tavern',
    name: 'Královský hostinec',
    category: 'housing_food',
    description: 'Místo odpočinku pro tvé poddané, obchodníky i žoldnéře.',
    perkText: '+5 HP/s, +4 MP/s · +16 % spokojenosti',
    goldCost: 4200,
    woodCost: 24,
    stoneCost: 14,
    ironCost: 4,
    crystalCost: 0,
    foodDelta: -2,
    workersDelta: -2,
    happinessDelta: 16,
    defensePower: 4,
    taxIncomeBonus: 450,
    defaultGridX: 2,
    defaultGridY: 4,
    offsetTx: -10,
    offsetTy: 6,
    spriteKey: 'grand_tavern',
    w: 186,
    h: 150,
  },
  {
    id: 'lumbermill',
    name: 'Pila a tesařská huť',
    category: 'economy',
    description: 'Zpracovává dřevo z okolních lesů a dodává stavební materiál.',
    perkText: '+6 dřeva při každém výběru daní · +4 pracovní síly',
    goldCost: 2800,
    woodCost: 14,
    stoneCost: 10,
    ironCost: 6,
    crystalCost: 0,
    foodDelta: -1,
    workersDelta: -3,
    happinessDelta: 2,
    defensePower: 4,
    taxIncomeBonus: 300,
    defaultGridX: 7,
    defaultGridY: 4,
    offsetTx: 14,
    offsetTy: 5,
    spriteKey: 'forge',
    w: 148,
    h: 130,
  },
  {
    id: 'quarry',
    name: 'Kamenolom a hutě',
    category: 'economy',
    description: 'Těží stavební kámen a taví železo pro královské stavby.',
    perkText: '+6 kamene a +3 železa při výběru daní',
    goldCost: 3600,
    woodCost: 14,
    stoneCost: 18,
    ironCost: 8,
    crystalCost: 0,
    foodDelta: -2,
    workersDelta: -4,
    happinessDelta: -2,
    defensePower: 8,
    taxIncomeBonus: 350,
    defaultGridX: 7,
    defaultGridY: 5,
    offsetTx: 15,
    offsetTy: 9,
    spriteKey: 'cave_portal',
    w: 152,
    h: 136,
  },
  {
    id: 'gold_mine',
    name: 'Královský zlatý důl',
    category: 'economy',
    description: 'Hlubinný důl těžící zlatou a stříbrnou rudu — s každou úrovní násobí zisk zlata i rudy.',
    perkText: '+1 350 zl. a +4 zlaté rudy při výběru daní (roste s úrovní)',
    goldCost: 5400,
    woodCost: 18,
    stoneCost: 26,
    ironCost: 12,
    crystalCost: 2,
    foodDelta: -2,
    workersDelta: -4,
    happinessDelta: -1,
    defensePower: 10,
    taxIncomeBonus: 1350,
    defaultGridX: 8,
    defaultGridY: 4,
    offsetTx: 17,
    offsetTy: 5,
    spriteKey: 'cave_portal',
    w: 156,
    h: 140,
  },
  {
    id: 'market',
    name: 'Královské tržiště',
    category: 'economy',
    description: 'Přitahuje kupecké karavany a výrazně zvyšuje příjmy ze cla.',
    perkText: '+1 100 zl. k daním · +10 % spokojenosti',
    goldCost: 4800,
    woodCost: 20,
    stoneCost: 16,
    ironCost: 6,
    crystalCost: 0,
    foodDelta: 4,
    workersDelta: 4,
    happinessDelta: 10,
    defensePower: 4,
    taxIncomeBonus: 1100,
    defaultGridX: 6,
    defaultGridY: 4,
    offsetTx: 10,
    offsetTy: 5,
    spriteKey: 'stall',
    w: 174,
    h: 142,
  },
  {
    id: 'treasury',
    name: 'Královská pokladnice',
    category: 'economy',
    description: 'Umožňuje pravidelně vybírat daně a suroviny z celého panství (každých 5 minut).',
    perkText: 'Odemkne výběr daní (+1 500 zl. základ + bonusy budov)',
    goldCost: 6000,
    woodCost: 12,
    stoneCost: 26,
    ironCost: 12,
    crystalCost: 4,
    foodDelta: -1,
    workersDelta: -2,
    happinessDelta: 4,
    defensePower: 14,
    taxIncomeBonus: 1500,
    defaultGridX: 5,
    defaultGridY: 2,
    offsetTx: 6,
    offsetTy: -4,
    spriteKey: 'grand_apothecary',
    w: 178,
    h: 144,
  },
  {
    id: 'forge',
    name: 'Velká královská kovárna',
    category: 'economy',
    description: 'Kovárna kující mistrovské zbraně a zbroje pro celé tvé panství.',
    perkText: '+16 Útoku, +4 Síly · +12 obrany říše',
    goldCost: 4800,
    woodCost: 14,
    stoneCost: 24,
    ironCost: 18,
    crystalCost: 2,
    foodDelta: -2,
    workersDelta: -3,
    happinessDelta: 4,
    defensePower: 12,
    taxIncomeBonus: 400,
    defaultGridX: 6,
    defaultGridY: 2,
    offsetTx: 11,
    offsetTy: -3,
    spriteKey: 'grand_forge',
    w: 184,
    h: 146,
  },
  {
    id: 'alchemy_lab',
    name: 'Královská alchymistická dílna',
    category: 'economy',
    description: 'Vaří léčivé elixíry a destiluje byliny pro obránce království.',
    perkText: '+40 Many, +5 MP/s · +4 byliny při výběru daní',
    goldCost: 4400,
    woodCost: 14,
    stoneCost: 18,
    ironCost: 6,
    crystalCost: 4,
    foodDelta: 0,
    workersDelta: -2,
    happinessDelta: 6,
    defensePower: 6,
    taxIncomeBonus: 350,
    defaultGridX: 6,
    defaultGridY: 5,
    offsetTx: 10,
    offsetTy: 9,
    spriteKey: 'apothecary',
    w: 148,
    h: 132,
  },
  {
    id: 'walls',
    name: 'Kamenné hradby a brána',
    category: 'defense',
    description: 'Masivní opevnění kolem celého tvého pozemku s jižní bránou.',
    perkText: '+12 Obrany, +6 Odolnosti · +40 obrany říše',
    goldCost: 6500,
    woodCost: 16,
    stoneCost: 40,
    ironCost: 10,
    crystalCost: 0,
    foodDelta: -1,
    workersDelta: -2,
    happinessDelta: 10,
    defensePower: 40,
    taxIncomeBonus: 0,
    defaultGridX: 4,
    defaultGridY: 6,
    offsetTx: 0,
    offsetTy: 14,
    spriteKey: 'gatehouse',
    w: 192,
    h: 152,
  },
  {
    id: 'barracks',
    name: 'Královská kasárna',
    category: 'defense',
    description: 'Cvičiště pro tvé bojovníky, posádku a zbrojnice královské armády.',
    perkText: '+14 Útoku, +4 % Krit. · +28 obrany říše',
    goldCost: 5000,
    woodCost: 20,
    stoneCost: 20,
    ironCost: 14,
    crystalCost: 0,
    foodDelta: -4,
    workersDelta: 6,
    happinessDelta: 6,
    defensePower: 28,
    taxIncomeBonus: 0,
    defaultGridX: 2,
    defaultGridY: 2,
    offsetTx: -11,
    offsetTy: -3,
    spriteKey: 'grand_guildhall',
    w: 196,
    h: 154,
  },
  {
    id: 'watchtower_w',
    name: 'Západní strážní věž',
    category: 'defense',
    description: 'Vysoká kamenná věž hlídající západní hranici tvé říše.',
    perkText: '+60 HP, +5 Obrany · +18 obrany říše',
    goldCost: 3200,
    woodCost: 12,
    stoneCost: 22,
    ironCost: 6,
    crystalCost: 0,
    foodDelta: -1,
    workersDelta: -1,
    happinessDelta: 4,
    defensePower: 18,
    taxIncomeBonus: 0,
    defaultGridX: 0,
    defaultGridY: 1,
    offsetTx: -16,
    offsetTy: -10,
    spriteKey: 'tower',
    w: 102,
    h: 142,
  },
  {
    id: 'watchtower_e',
    name: 'Východní strážní věž',
    category: 'defense',
    description: 'Kamenná hláska chránící východní přístup ke království.',
    perkText: '+60 HP, +5 Obrany · +18 obrany říše',
    goldCost: 3200,
    woodCost: 12,
    stoneCost: 22,
    ironCost: 6,
    crystalCost: 0,
    foodDelta: -1,
    workersDelta: -1,
    happinessDelta: 4,
    defensePower: 18,
    taxIncomeBonus: 0,
    defaultGridX: 8,
    defaultGridY: 1,
    offsetTx: 16,
    offsetTy: -10,
    spriteKey: 'tower',
    w: 102,
    h: 142,
  },
  {
    id: 'mage_tower',
    name: 'Arkánní věž mágů',
    category: 'defense',
    description: 'Ochranná magická věž zesilující kouzla a chránící panství magickým štítem.',
    perkText: '+18 Magie, +70 Many · +24 obrany říše',
    goldCost: 6200,
    woodCost: 12,
    stoneCost: 24,
    ironCost: 8,
    crystalCost: 6,
    foodDelta: -1,
    workersDelta: -2,
    happinessDelta: 6,
    defensePower: 24,
    taxIncomeBonus: 250,
    defaultGridX: 7,
    defaultGridY: 2,
    offsetTx: 15,
    offsetTy: -3,
    spriteKey: 'tower',
    w: 128,
    h: 168,
  },
  {
    id: 'shrine_light',
    name: 'Chrám Světla a míru',
    category: 'governance',
    description: 'Posvátná svatyně zvyšující morálku poddaných a prestiž u dobrých království.',
    perkText: '+70 HP, +6 HP/s · +18 % spokojenosti · +10 % XP',
    goldCost: 5600,
    woodCost: 14,
    stoneCost: 28,
    ironCost: 6,
    crystalCost: 4,
    foodDelta: 0,
    workersDelta: 2,
    happinessDelta: 18,
    defensePower: 14,
    taxIncomeBonus: 300,
    defaultGridX: 1,
    defaultGridY: 2,
    offsetTx: -15,
    offsetTy: -3,
    spriteKey: 'chapel',
    w: 172,
    h: 162,
  },
  {
    id: 'dark_altar',
    name: 'Oltář Temného vojska',
    category: 'defense',
    description: 'Snižuje náklady temných rituálů a posiluje temnou armádu při karmě -100.',
    perkText: '+18 Útoku, +4 % Lifesteal · Sleva na temné rituály',
    goldCost: 7500,
    woodCost: 10,
    stoneCost: 28,
    ironCost: 10,
    crystalCost: 8,
    foodDelta: -2,
    workersDelta: -2,
    happinessDelta: -8,
    defensePower: 26,
    taxIncomeBonus: 0,
    defaultGridX: 4,
    defaultGridY: 3,
    offsetTx: 0,
    offsetTy: 2,
    spriteKey: 'gothic_chapel',
    w: 178,
    h: 156,
  },
];

export interface OwnKingdomStageDef {
  stage: 1 | 2 | 3 | 4 | 5;
  name: string;
  minBuildings: number;
  requiresKeep?: boolean;
  taxBonusMult: number;
  subtitle: string;
}

export const OWN_KINGDOM_STAGES: OwnKingdomStageDef[] = [
  { stage: 1, name: 'Tábor', minBuildings: 0, taxBonusMult: 1.0, subtitle: 'Skromné ležení na nově koupeném pozemku' },
  { stage: 2, name: 'Osada', minBuildings: 3, taxBonusMult: 1.15, subtitle: 'První obydlí, pole a řemeslnické dílny' },
  { stage: 3, name: 'Vesnice', minBuildings: 6, taxBonusMult: 1.3, subtitle: 'Živá vesnice s vlastním hospodářstvím a strážemi' },
  { stage: 4, name: 'Město', minBuildings: 10, taxBonusMult: 1.5, subtitle: 'Opevněné město s trhem, cechy a silnou posádkou' },
  { stage: 5, name: 'Království', minBuildings: 14, requiresKeep: true, taxBonusMult: 1.8, subtitle: 'Plnohodnotná suverénní říše s vlastní tvrzí' },
];

export const OWN_KINGDOM_MAX_BUILDING_LEVEL = 5;

export function getOwnBuildingLevel(
  player: PlayerState,
  buildingId: import('./types').OwnKingdomBuildingId
): number {
  const k = player.ownKingdom;
  if (!k?.owned || !k.buildings.includes(buildingId)) return 0;
  return Math.max(1, Math.min(OWN_KINGDOM_MAX_BUILDING_LEVEL, Math.round(k.buildingLevels?.[buildingId] ?? 1)));
}

export function getOwnBuildingUpgradeCost(
  buildingId: import('./types').OwnKingdomBuildingId,
  currentLevel: number
): { gold: number; wood: number; stone: number; iron: number; crystal: number; nextLevel: number } | null {
  if (currentLevel < 1 || currentLevel >= OWN_KINGDOM_MAX_BUILDING_LEVEL) return null;
  const def = OWN_KINGDOM_BUILDINGS.find((b) => b.id === buildingId);
  if (!def) return null;
  const nextLevel = currentLevel + 1;
  const mult = 0.72 + currentLevel * 0.58; // Lv2: 1.3x, Lv3: 1.88x, Lv4: 2.46x, Lv5: 3.04x
  return {
    nextLevel,
    gold: Math.round(def.goldCost * mult),
    wood: Math.max(0, Math.round(def.woodCost * (0.65 + currentLevel * 0.4))),
    stone: Math.max(0, Math.round(def.stoneCost * (0.65 + currentLevel * 0.45))),
    iron: Math.max(0, Math.round(def.ironCost * (0.6 + currentLevel * 0.4))),
    crystal: def.crystalCost > 0 ? Math.max(1, Math.round(def.crystalCost * (0.7 + currentLevel * 0.35))) : 0,
  };
}

export interface OwnKingdomEconomySummary {
  stageDef: OwnKingdomStageDef;
  nextStageDef: OwnKingdomStageDef | null;
  plot: OwnKingdomPlotDef;
  buildingCount: number;
  totalBuildingLevels: number;
  foodProd: number;
  foodNeed: number;
  foodBalance: number;
  workersCap: number;
  workersUsed: number;
  workersFree: number;
  happiness: number; // 0..100
  defensePower: number;
  wallLevel: number;
  wallSiegeReductionPct: number;
  taxGold: number;
  passiveWood: number;
  passiveStone: number;
  passiveIron: number;
  passiveGoldOre: number;
  passiveHerb: number;
}

export function computeOwnKingdomEconomy(player: PlayerState): OwnKingdomEconomySummary {
  const k = player.ownKingdom;
  const plot = getOwnKingdomPlot(k?.plotId);
  const builtIds = k?.owned ? (k.buildings ?? []) : [];
  const builtSet = new Set(builtIds);

  let foodProd = 6; // base camp foraging
  let foodNeed = 4;
  let workersCap = 8; // initial pioneer settlers
  let workersUsed = 0;
  let happiness = 58 + (plot.id === 'meadow_vale' ? 8 : 0);
  let defensePower = 10;
  let taxBase = 1000;
  let totalBuildingLevels = 0;

  for (const b of OWN_KINGDOM_BUILDINGS) {
    if (!builtSet.has(b.id)) continue;
    const lvl = Math.max(1, Math.min(OWN_KINGDOM_MAX_BUILDING_LEVEL, Math.round(k?.buildingLevels?.[b.id] ?? 1)));
    totalBuildingLevels += lvl;
    const lvlScale = 1 + (lvl - 1) * 0.58; // Lv1: 1.0x, Lv2: 1.58x, Lv3: 2.16x, Lv4: 2.74x, Lv5: 3.32x
    const hpPct = k?.buildingHealth?.[b.id] ?? 100;
    const eff = getBuildingDamageMeta(hpPct).efficiencyMult;
    if (b.foodDelta > 0) foodProd += Math.round(b.foodDelta * lvlScale * eff);
    if (b.foodDelta < 0) foodNeed += Math.abs(b.foodDelta);
    if (b.workersDelta > 0) workersCap += Math.round(b.workersDelta * (1 + (lvl - 1) * 0.45) * eff);
    if (b.workersDelta < 0) workersUsed += Math.abs(b.workersDelta);
    happiness += Math.round((b.happinessDelta > 0 ? b.happinessDelta * (1 + (lvl - 1) * 0.25) : b.happinessDelta) * eff);
    defensePower += Math.round(b.defensePower * lvlScale * eff);
    taxBase += Math.round(b.taxIncomeBonus * lvlScale * eff);
  }

  const wallLevel = builtSet.has('walls')
    ? Math.max(1, Math.min(OWN_KINGDOM_MAX_BUILDING_LEVEL, Math.round(k?.buildingLevels?.walls ?? 1)))
    : 0;
  const wallHpEff = wallLevel > 0 ? getBuildingDamageMeta(k?.buildingHealth?.walls ?? 100).efficiencyMult : 0;
  const wallSiegeReductionPct = wallLevel > 0 ? Math.min(75, Math.round((15 + wallLevel * 12) * Math.max(0.35, wallHpEff))) : 0;

  const activeGarrisonUnits =
    player.evilArmyOrder === 'defend_kingdom'
      ? (player.evilArmy ?? []).filter((u) => u.active).length
      : 0;
  const sovereignGarrisonPower =
    Math.round(computeArmyPostPower(player, 'castle_defense') * 0.25) +
    Math.round(computeArmyPostPower(player, 'border_patrols') * 0.15);
  foodProd = Math.round(foodProd * plot.foodMult);
  defensePower = Math.round((defensePower + activeGarrisonUnits * 22 + sovereignGarrisonPower) * plot.defenseMult);
  const foodBalance = foodProd - foodNeed;
  const workersFree = workersCap - workersUsed;

  if (foodBalance < 0) happiness += foodBalance * 3;
  else if (foodBalance >= 8) happiness += 6;
  if (workersFree < 0) happiness += workersFree * 4;
  happiness = Math.max(10, Math.min(100, Math.round(happiness)));

  let stageDef = OWN_KINGDOM_STAGES[0];
  for (const s of OWN_KINGDOM_STAGES) {
    if (builtIds.length >= s.minBuildings && (!s.requiresKeep || builtSet.has('keep'))) {
      stageDef = s;
    }
  }
  const nextStageDef = OWN_KINGDOM_STAGES.find((s) => s.stage === stageDef.stage + 1) ?? null;

  const happyMult = 0.65 + (happiness / 100) * 0.55; // 0.70..1.20
  const taxGold = Math.round(taxBase * plot.taxMult * stageDef.taxBonusMult * happyMult);

  const lumberLvl = builtSet.has('lumbermill') ? getOwnBuildingLevel(player, 'lumbermill') : 0;
  const quarryLvl = builtSet.has('quarry') ? getOwnBuildingLevel(player, 'quarry') : 0;
  const goldMineLvl = builtSet.has('gold_mine') ? getOwnBuildingLevel(player, 'gold_mine') : 0;
  const alchLvl = builtSet.has('alchemy_lab') ? getOwnBuildingLevel(player, 'alchemy_lab') : 0;

  return {
    stageDef,
    nextStageDef,
    plot,
    buildingCount: builtIds.length,
    totalBuildingLevels,
    foodProd,
    foodNeed,
    foodBalance,
    workersCap,
    workersUsed,
    workersFree,
    happiness,
    defensePower,
    wallLevel,
    wallSiegeReductionPct,
    taxGold,
    passiveWood:
      lumberLvl > 0
        ? Math.round((6 + (lumberLvl - 1) * 5) * getBuildingDamageMeta(k?.buildingHealth?.lumbermill ?? 100).efficiencyMult)
        : 0,
    passiveStone:
      quarryLvl > 0
        ? Math.round((6 + (quarryLvl - 1) * 6) * getBuildingDamageMeta(k?.buildingHealth?.quarry ?? 100).efficiencyMult)
        : 0,
    passiveIron:
      (quarryLvl > 0
        ? Math.round((3 + (quarryLvl - 1) * 3) * getBuildingDamageMeta(k?.buildingHealth?.quarry ?? 100).efficiencyMult)
        : 0) + (plot.id === 'iron_highlands' ? 2 : 0),
    passiveGoldOre:
      goldMineLvl > 0
        ? Math.round((4 + (goldMineLvl - 1) * 4) * getBuildingDamageMeta(k?.buildingHealth?.gold_mine ?? 100).efficiencyMult)
        : 0,
    passiveHerb:
      alchLvl > 0
        ? Math.round((4 + (alchLvl - 1) * 3) * getBuildingDamageMeta(k?.buildingHealth?.alchemy_lab ?? 100).efficiencyMult)
        : 0,
  };
}

// === CHAPTER 29: SEPARATE PERSONAL KARMA vs. INDIVIDUAL KINGDOM REPUTATIONS ===
export interface KingdomRealmDef {
  id: import('./types').KingdomRealmId;
  name: string;
  alignment: 'good' | 'neutral' | 'evil';
  description: string;
  perkAtFriendly: string;
  accentColor: string;
}

export const KINGDOM_REALM_DEFS: KingdomRealmDef[] = ALL_POLITY_IDS.map((id) => {
  const m = POLITY_META[id];
  return {
    id,
    name: m.name,
    alignment: m.category,
    description: m.description,
    perkAtFriendly: m.perkAtFriendly,
    accentColor: m.accentColor,
  };
});

export function getKingdomRep(player: PlayerState, realmId: import('./types').KingdomRealmId): number {
  return Math.max(
    -100,
    Math.min(100, Math.round(player.kingdomReputations?.[realmId] ?? DEFAULT_KINGDOM_REPUTATIONS[realmId]))
  );
}

export function getKingdomStanding(rep: number): { label: string; color: string; hostile: boolean } {
  if (rep >= 65) return { label: 'Spojenec', color: '#34d399', hostile: false };
  if (rep >= 20) return { label: 'Přátelský', color: '#38bdf8', hostile: false };
  if (rep > -20) return { label: 'Neutrální', color: '#fbbf24', hostile: false };
  if (rep > -55) return { label: 'Nedůvěřivý', color: '#fb923c', hostile: true };
  return { label: 'Ve válce / Nepřítel', color: '#f87171', hostile: true };
}

// === CHAPTER 30: SHADOW MERCHANT (DARK MARKET FOR NEGATIVE KARMA / SHADOW PACT) ===
export interface ShadowMarketOffer {
  id: string;
  itemDefId: string;
  qty: number;
  baseGold: number;
  requiredMaxKarma?: number; // e.g. -20 means karma <= -20
  requiredShadowRep?: number; // OR shadow_pact rep >= X
  tag: string;
}

export const SHADOW_MARKET_OFFERS: ShadowMarketOffer[] = [
  { id: 'sm_void_crystal', itemDefId: 'mat_void_crystal', qty: 2, baseGold: 1600, requiredMaxKarma: -20, requiredShadowRep: 20, tag: 'Zakázaná surovina' },
  { id: 'sm_rare_mineral', itemDefId: 'mat_rare_mineral', qty: 3, baseGold: 1400, requiredMaxKarma: -20, requiredShadowRep: 20, tag: 'Vzácný nerost' },
  { id: 'sm_hellfire', itemDefId: 'pot_hellfire_brew', qty: 2, baseGold: 950, requiredMaxKarma: -20, requiredShadowRep: 20, tag: 'Temná alchymie' },
  { id: 'sm_titan_elixir', itemDefId: 'op_titan_elixir', qty: 1, baseGold: 1200, requiredMaxKarma: -20, requiredShadowRep: 20, tag: 'Bojový elixír' },
  { id: 'sm_grimoire', itemDefId: 'grimoire_of_dusk', qty: 1, baseGold: 3400, requiredMaxKarma: -30, requiredShadowRep: 30, tag: 'Zakázaná magie' },
  { id: 'sm_shadow_bow', itemDefId: 'shadow_recurve', qty: 1, baseGold: 3300, requiredMaxKarma: -30, requiredShadowRep: 30, tag: 'Stínová zbraň' },
  { id: 'sm_wraith_shroud', itemDefId: 'wraithweave_shroud', qty: 1, baseGold: 3800, requiredMaxKarma: -35, requiredShadowRep: 35, tag: 'Přízračná zbroj' },
  { id: 'sm_obsidian_plate', itemDefId: 'obsidian_plate', qty: 1, baseGold: 7800, requiredMaxKarma: -50, requiredShadowRep: 50, tag: 'Legendární zbroj' },
  { id: 'sm_shadow_cloak', itemDefId: 'op_shadow_cloak', qty: 1, baseGold: 7400, requiredMaxKarma: -50, requiredShadowRep: 50, tag: 'Legendární plášť' },
  { id: 'sm_demon_blade', itemDefId: 'op_demon_blade', qty: 1, baseGold: 12500, requiredMaxKarma: -70, requiredShadowRep: 65, tag: 'Temný artefakt' },
  { id: 'sm_void_staff', itemDefId: 'op_void_staff', qty: 1, baseGold: 11800, requiredMaxKarma: -70, requiredShadowRep: 65, tag: 'Temný artefakt' },
  { id: 'sm_blood_crown', itemDefId: 'op_blood_crown', qty: 1, baseGold: 11500, requiredMaxKarma: -80, requiredShadowRep: 75, tag: 'Koruna temnot' },
];

export function isEvilToleratingPlayer(player: PlayerState): boolean {
  const karma = player.karma ?? 0;
  const shadowRep = getKingdomRep(player, 'shadow_pact');
  return karma <= -20 || shadowRep >= 25;
}

export function getShadowMarketPrice(offer: ShadowMarketOffer, player: PlayerState): number {
  const shadowRep = getKingdomRep(player, 'shadow_pact');
  const plot = getOwnKingdomPlot(player.ownKingdom?.plotId);
  const repDiscount = Math.max(0, Math.min(0.25, shadowRep * 0.0025));
  const plotMult = player.ownKingdom?.owned ? plot.darkDiscountMult : 1;
  return Math.max(200, Math.round(offer.baseGold * (1 - repDiscount) * plotMult));
}

export interface EvilArmyRecruitDef {
  id: string;
  kind: EnemyKind;
  name: string;
  role: string;
  costGold: number;
  upkeepGold: number; // 5-minute dark legion upkeep
  level: number;
  maxHp: number;
  dmg: number;
}

export const EVIL_ARMY_RECRUIT_DEFS: EvilArmyRecruitDef[] = [
  {
    id: 'evil_dark_knight',
    kind: 'dark_knight',
    name: 'Temný rytíř Přítmí',
    role: 'Těžká pěchota v první linii',
    costGold: 2200,
    upkeepGold: 180,
    level: 55,
    maxHp: 3200,
    dmg: 145,
  },
  {
    id: 'evil_skeleton_archer',
    kind: 'skeleton_archer',
    name: 'Kostlivý lučištník zkázy',
    role: 'Střelec z dálky',
    costGold: 1800,
    upkeepGold: 140,
    level: 52,
    maxHp: 2100,
    dmg: 132,
  },
  {
    id: 'evil_dusk_inquisitor',
    kind: 'dusk_inquisitor',
    name: 'Inkvizitor Přítmí',
    role: 'Temný mág a ničitel stráží',
    costGold: 3600,
    upkeepGold: 260,
    level: 72,
    maxHp: 4400,
    dmg: 210,
  },
  {
    id: 'evil_blood_templar',
    kind: 'blood_templar',
    name: 'Krvavý templář',
    role: 'Elitní dobyvatel hradů',
    costGold: 4800,
    upkeepGold: 340,
    level: 84,
    maxHp: 6200,
    dmg: 265,
  },
  {
    id: 'evil_abyssal_knight',
    kind: 'abyssal_knight',
    name: 'Propastný šampion',
    role: 'Obrněný velitel temné legie',
    costGold: 6800,
    upkeepGold: 460,
    level: 96,
    maxHp: 8800,
    dmg: 335,
  },
  {
    id: 'evil_ash_wyvern',
    kind: 'ash_wyvern',
    name: 'Popelavý wyvern',
    role: 'Obléhací dravá bestie',
    costGold: 8500,
    upkeepGold: 580,
    level: 105,
    maxHp: 11200,
    dmg: 390,
  },
];

// === CHAPTER 31: FULL DARK PATH (SACRIFICIAL RITUALS, DARK CONTRACTS, ARMY ORDERS & UPKEEP) ===
export interface DarkRitualDef {
  id: string;
  name: string;
  description: string;
  goldCost: number;
  materialId?: string;
  materialQty?: number;
  karmaDelta: number; // negative
  shadowRepDelta: number;
  goodRepDelta: number; // negative impact on Lumeria/Světlohrad
  buffLabel: string;
  buffDurationSec: number;
}

export const DARK_RITUAL_DEFS: DarkRitualDef[] = [
  {
    id: 'ritual_bone_offering',
    name: 'Obětina prastarých kostí',
    description: 'Spálíš úlomky kostí na černém ohni a přivoláš přízeň nekromantů Paktu Stínů.',
    goldCost: 450,
    materialId: 'mat_bone_shard',
    materialQty: 4,
    karmaDelta: -18,
    shadowRepDelta: 14,
    goodRepDelta: -4,
    buffLabel: '+20 % Útok na 90 s',
    buffDurationSec: 90,
  },
  {
    id: 'ritual_wraith_shroud',
    name: 'Závoj popela a Přítmí',
    description: 'Obětuješ popel přízraků za temné požehnání odolnosti a hlubší pád do stínů.',
    goldCost: 900,
    materialId: 'mat_wraith_ash',
    materialQty: 2,
    karmaDelta: -28,
    shadowRepDelta: 20,
    goodRepDelta: -8,
    buffLabel: '+25 % Obrana a Rychlost na 120 s',
    buffDurationSec: 120,
  },
  {
    id: 'ritual_void_covenant',
    name: 'Úmluva Prázdnoty',
    description: 'Rozdrtíš Prázdnotový krystal a otevřeš přímé spojení s pány propasti.',
    goldCost: 1600,
    materialId: 'mat_void_crystal',
    materialQty: 1,
    karmaDelta: -42,
    shadowRepDelta: 30,
    goodRepDelta: -14,
    buffLabel: 'Plný Temný hněv (+Útok/Obrana/Rychlost na 180 s)',
    buffDurationSec: 180,
  },
  {
    id: 'ritual_royal_desecration',
    name: 'Znesvěcení královské pečeti',
    description: 'Roztavíš ukořistěnou královskou pečeť jako otevřenou výzvu všem králům Světla.',
    goldCost: 1200,
    materialId: 'mat_royal_crest',
    materialQty: 1,
    karmaDelta: -50,
    shadowRepDelta: 35,
    goodRepDelta: -25,
    buffLabel: 'Plný Temný hněv na 240 s',
    buffDurationSec: 240,
  },
];

export interface DarkContractDef {
  id: string;
  title: string;
  description: string;
  targetLabel: string;
  required: number;
  requiredMaxKarma: number;
  rewardGold: number;
  rewardKarmaDelta: number;
  rewardShadowRep: number;
  rewardItemDefId: string;
  rewardItemQty: number;
}

export const DARK_CONTRACT_DEFS: DarkContractDef[] = [
  {
    id: 'dc_border_patrols',
    title: 'Krvavá hranice Světlohradu',
    description: 'Pakt Stínů žádá oslabení východní brány Světlohradu. Pobij královské strážce nebo kušníky.',
    targetLabel: 'Zabití královští strážci / kušníci',
    required: 4,
    requiredMaxKarma: -10,
    rewardGold: 3400,
    rewardKarmaDelta: -18,
    rewardShadowRep: 18,
    rewardItemDefId: 'mat_void_crystal',
    rewardItemQty: 2,
  },
  {
    id: 'dc_eclipse_paladins',
    title: 'Zhasnutí Slunečního řádu',
    description: 'Sraz k zemi elitní Sluneční paladiny střežící bulváry a nádvoří Světlohradu.',
    targetLabel: 'Poražení Sluneční paladinové',
    required: 3,
    requiredMaxKarma: -25,
    rewardGold: 5600,
    rewardKarmaDelta: -24,
    rewardShadowRep: 24,
    rewardItemDefId: 'mat_blood_ruby',
    rewardItemQty: 1,
  },
  {
    id: 'dc_three_rituals',
    title: 'Tři pečetě Temného oltáře',
    description: 'Proveď tři krvavé nebo obětní rituály Přítmí a potvrď svou oddanost temné cestě.',
    targetLabel: 'Provedené temné rituály',
    required: 3,
    requiredMaxKarma: -20,
    rewardGold: 4200,
    rewardKarmaDelta: -20,
    rewardShadowRep: 22,
    rewardItemDefId: 'pot_hellfire_brew',
    rewardItemQty: 3,
  },
  {
    id: 'dc_dark_warlord',
    title: 'Pán Temné legie (-100)',
    description: 'Sestup až na samé dno Karmy (-100) a vybuduj Temnou armádu alespoň o 4 jednotkách.',
    targetLabel: 'Naverbované jednotky Temné armády',
    required: 4,
    requiredMaxKarma: -100,
    rewardGold: 9000,
    rewardKarmaDelta: 0,
    rewardShadowRep: 30,
    rewardItemDefId: 'op_shadow_cloak',
    rewardItemQty: 1,
  },
  {
    id: 'dc_regicide_svetlohrad',
    title: 'Pád zlaté koruny (Královražda)',
    description: 'Pronikni do 3. patra podzemí Světlohradu a zabij Velekrále Aurelia IV. (Úr. 120).',
    targetLabel: 'Svržený Velekrál Aurelius IV.',
    required: 1,
    requiredMaxKarma: -40,
    rewardGold: 22000,
    rewardKarmaDelta: -35,
    rewardShadowRep: 40,
    rewardItemDefId: 'op_demon_blade',
    rewardItemQty: 1,
  },
];

export function getDarkContractProgress(contract: DarkContractDef, player: PlayerState): number {
  const kills = player.killCountsByKind ?? {};
  switch (contract.id) {
    case 'dc_border_patrols':
      return Math.min(contract.required, (kills.royal_guard ?? 0) + (kills.royal_crossbowman ?? 0));
    case 'dc_eclipse_paladins':
      return Math.min(contract.required, kills.sun_paladin ?? 0);
    case 'dc_three_rituals':
      return Math.min(contract.required, player.darkRitualsPerformed ?? 0);
    case 'dc_dark_warlord':
      return Math.min(contract.required, (player.evilArmy ?? []).length);
    case 'dc_regicide_svetlohrad':
      return isKingdomKingSlain(player, 'svetlohrad') ? 1 : 0;
    default:
      return 0;
  }
}

export interface EvilArmyOrderDef {
  id: import('./types').EvilArmyOrder;
  label: string;
  shortLabel: string;
  description: string;
}

export const EVIL_ARMY_ORDER_DEFS: EvilArmyOrderDef[] = [
  {
    id: 'follow',
    label: 'Doprovod vládce',
    shortLabel: 'Doprovod',
    description: 'Jednotky drží kruhovou formaci kolem tebe a útočí na nepřátele v dosahu 340 px.',
  },
  {
    id: 'aggressive',
    label: 'Šturm & Krveprolití',
    shortLabel: 'Šturm',
    description: 'Široký lovecký dosah (520 px), +18 % rychlost pohybu a agresivní útok na stráže i bosse.',
  },
  {
    id: 'hold',
    label: 'Držet pozici',
    shortLabel: 'Pozice',
    description: 'Jednotky zůstanou stát na aktuálním místě jako obranná hradba a kryjí oblast.',
  },
  {
    id: 'defend_kingdom',
    label: 'Posádka vlastního království',
    shortLabel: 'Posádka říše',
    description: 'Jednotky hlídkují přímo na pozemku tvého království (+22 obrany říše za každou aktivní jednotku).',
  },
];

export function computeEvilArmyUpkeep(player: PlayerState): {
  totalUpkeepGold: number;
  perUnitDiscountMult: number;
  furyActive: boolean;
  furyRemainingSec: number;
} {
  const activeUnits = (player.evilArmy ?? []).filter((u) => u.active);
  const hasDarkAltar = Boolean(player.ownKingdom?.owned && player.ownKingdom.buildings.includes('dark_altar'));
  const plot = getOwnKingdomPlot(player.ownKingdom?.plotId);
  const altarMult = hasDarkAltar ? 0.7 : 1;
  const plotMult = player.ownKingdom?.owned ? plot.darkDiscountMult : 1;
  const mult = Number((altarMult * plotMult).toFixed(3));

  let sum = 0;
  for (const u of activeUnits) {
    const baseDef = EVIL_ARMY_RECRUIT_DEFS.find((d) => d.kind === u.kind);
    const base = u.upkeepGold ?? baseDef?.upkeepGold ?? 220;
    sum += Math.round(base * (1 + (u.veteranRank ?? 0) * 0.15) * mult);
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const furyRem = Math.max(0, (player.evilArmyFuryUntilSec ?? 0) - nowSec);
  return {
    totalUpkeepGold: sum,
    perUnitDiscountMult: mult,
    furyActive: furyRem > 0,
    furyRemainingSec: furyRem,
  };
}

export function getEvilUnitPromoteCost(unit: import('./types').EvilArmyUnitState): {
  canPromote: boolean;
  nextRank: number;
  goldCost: number;
  crystalCost: number;
} {
  const rank = unit.veteranRank ?? 0;
  if (rank >= 3) {
    return { canPromote: false, nextRank: 3, goldCost: 0, crystalCost: 0 };
  }
  const nextRank = rank + 1;
  return {
    canPromote: true,
    nextRank,
    goldCost: 2200 * nextRank + unit.level * 25,
    crystalCost: nextRank,
  };
}

// === CHAPTER 32: PERMANENT KING DEATH CONSEQUENCES & WORLD CHRONICLE ===
export function isKingdomKingSlain(player: PlayerState, realmId: import('./types').KingdomRealmId): boolean {
  if (player.fallenRealms?.[realmId]) return true;
  if (realmId === 'svetlohrad' && player.conqueredGoodKingdom) return true;
  return false;
}

export function getSettlementRealmId(settlementId?: string): import('./types').KingdomRealmId | undefined {
  if (!settlementId) return undefined;
  if (settlementId === 'svetlohrad') return 'svetlohrad';
  if (
    settlementId === 'sanctuary' ||
    settlementId === 'misty_ford' ||
    settlementId === 'stone_market' ||
    settlementId === 'crystal_watch' ||
    settlementId === 'stribrobrod' ||
    settlementId === 'borovy_dvur' ||
    settlementId === 'podskali' ||
    settlementId === 'vesperhrad'
  ) {
    return 'lumeria';
  }
  return undefined;
}

// === CHAPTER 34: IN-GAME 24-HOUR DAY/NIGHT CYCLE & LIVING NPC SCHEDULES ===
export const WORLD_DAY_DURATION_SEC = 360; // 6 minutes real time = 24 in-game hours (smooth, noticeable cycle)

export function getWorldClock(playTimeSec = 0): import('./types').WorldClockInfo {
  // Start new adventures at 09:00 Sunny Morning!
  const shiftedSec = Math.max(0, playTimeSec) + WORLD_DAY_DURATION_SEC * (9 / 24);
  const dayNumber = Math.floor(shiftedSec / WORLD_DAY_DURATION_SEC) + 1;
  const dayProgress = (shiftedSec % WORLD_DAY_DURATION_SEC) / WORLD_DAY_DURATION_SEC; // 0..1
  const totalMinutes = Math.floor(dayProgress * 24 * 60);
  const hour = Math.floor(totalMinutes / 60) % 24;
  const minute = totalMinutes % 60;
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  const timeText = `${hh}:${mm}`;

  let phase: import('./types').WorldTimePhase = 'day';
  let phaseLabel = 'Den';
  let ambientTint = 'rgba(0, 0, 0, 0)';
  let nightFactor = 0;

  if (hour >= 6 && hour < 10) {
    phase = 'morning';
    phaseLabel = 'Ráno';
    ambientTint = 'rgba(251, 191, 36, 0.04)';
    nightFactor = Math.max(0, (8 - (hour + minute / 60)) / 2) * 0.25;
  } else if (hour >= 10 && hour < 18) {
    phase = 'day';
    phaseLabel = 'Den';
    ambientTint = 'rgba(0, 0, 0, 0)';
    nightFactor = 0;
  } else if (hour >= 18 && hour < 21) {
    phase = 'dusk';
    phaseLabel = 'Soumrak';
    const duskT = (hour - 18 + minute / 60) / 3; // 0..1
    ambientTint = `rgba(30, 20, 48, ${(0.08 + duskT * 0.16).toFixed(3)})`;
    nightFactor = 0.25 + duskT * 0.55;
  } else {
    phase = 'night';
    phaseLabel = 'Noc';
    ambientTint = 'rgba(8, 15, 34, 0.28)';
    nightFactor = 1;
  }

  return {
    day: dayNumber,
    dayNumber,
    hour,
    minute,
    timeText,
    phase,
    phaseLabel,
    isNight: phase === 'night' || (phase === 'dusk' && hour >= 20),
    ambientTint,
    nightFactor,
  };
}

export function resolveNpcScheduleState(
  npc: import('./types').WorldNPC,
  clock: import('./types').WorldClockInfo
): {
  activePatrol: { x: number; y: number }[] | undefined;
  anchorPos: { x: number; y: number };
  activityText: string;
  greetingText: string;
  carriesLantern: boolean;
} {
  const isNightShift = clock.isNight;
  const basePos = npc.dayPos ?? { x: npc.x, y: npc.y };
  const anchorPos = isNightShift ? (npc.nightPos ?? basePos) : basePos;
  const activePatrol = isNightShift
    ? (npc.nightPatrolPoints ?? (npc.nightPos ? undefined : npc.patrolPoints))
    : (npc.dayPatrolPoints ?? npc.patrolPoints);

  let defaultDayAct = npc.scheduleNote ?? 'Věnuje se svým denním povinnostem.';
  let defaultNightAct = 'Odpočívá po západu slunce v bezpečí domova či hostince.';
  if (npc.shiftRole === 'night_watch') {
    defaultDayAct = 'Odpočívá u kasáren po noční službě.';
    defaultNightAct = 'Obchází ulice a brány s rozsvícenou lucernou.';
  } else if (npc.shiftRole === 'merchant' || npc.role === 'merchant') {
    defaultNightAct = 'Po uzavření stánků počítá tržbu v teple u hostince.';
  } else if (npc.shiftRole === 'artisan' || npc.role === 'blacksmith') {
    defaultNightAct = 'Nechal výheň pohasnout a odpočívá u večerního stolu.';
  } else if (npc.shiftRole === 'farmer') {
    defaultNightAct = 'Po práci na polích odpočívá na statku u ohně.';
  } else if (npc.role === 'innkeeper') {
    defaultNightAct = 'Obsluhuje plný večerní hostinec u praskajícího krbu.';
  }

  const activityText = isNightShift
    ? (npc.nightActivity ?? defaultNightAct)
    : (npc.dayActivity ?? defaultDayAct);
  const greetingText = isNightShift
    ? (npc.nightGreeting ?? npc.greeting)
    : (npc.dayGreeting ?? npc.greeting);
  const carriesLantern =
    isNightShift &&
    (npc.shiftRole === 'night_watch' ||
      npc.shiftRole === 'day_guard' ||
      npc.role === 'knight_captain');

  return {
    activePatrol,
    anchorPos,
    activityText,
    greetingText,
    carriesLantern,
  };
}

export function appendWorldChronicle(
  player: PlayerState,
  category: import('./types').WorldChronicleCategory,
  title: string,
  detail: string
): void {
  if (!player.worldChronicle) player.worldChronicle = [];
  // Prevent duplicate adjacent chronicle spam with identical title
  if (player.worldChronicle.some((e) => e.title === title && Math.abs(e.playTimeSec - (player.playTimeSec ?? 0)) < 15)) {
    return;
  }
  const playSec = Math.round(player.playTimeSec ?? 0);
  const worldDay = Math.max(1, Math.floor(playSec / 600) + 1);
  player.worldChronicle.unshift({
    id: `chr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    category,
    title,
    detail,
    playTimeSec: playSec,
    worldDay,
  });
  if (player.worldChronicle.length > 60) {
    player.worldChronicle.length = 60;
  }
}

export function canClassEquipItem(classId: HeroClassId, def: ItemDef): { ok: boolean; reason?: string } {
  if (def.category !== 'equipment' || !def.slot) return { ok: false, reason: 'Nelze vybavit' };
  const cls = HERO_CLASSES[classId];
  if (def.allowedClasses && !def.allowedClasses.includes(classId)) {
    return { ok: false, reason: `Vyžaduje třídu: ${def.allowedClasses.map((c) => HERO_CLASSES[c].name).join(' / ')}` };
  }
  if (def.armorWeight && !cls.allowedArmor.includes(def.armorWeight)) {
    return { ok: false, reason: `${cls.name} nemůže nosit těžkou zbroj` };
  }
  if (def.weaponKind && !cls.allowedWeapons.includes(def.weaponKind)) {
    return { ok: false, reason: `${cls.name} tento typ zbraně nepoužívá` };
  }
  return { ok: true };
}

export function getActiveUniqueEffects(player: PlayerState): Set<UniqueEffectId> {
  const set = new Set<UniqueEffectId>();
  const clsProg = player.classes[player.activeClass];
  Object.values(clsProg.equipped).forEach((item) => {
    if (!item) return;
    const def = ITEMS[item.defId];
    if (def?.uniqueEffect) set.add(def.uniqueEffect);
  });
  return set;
}

export function computePlayerStats(player: PlayerState): ComputedStats {
  const cls = HERO_CLASSES[player.activeClass];
  const prog = player.classes[player.activeClass];
  const lvlBonus = Math.max(0, player.level - 1);
  const specBonus = Math.max(0, prog.specLevel - 1);
  const alloc = player.allocatedStats ?? { vit: 0, str: 0, dex: 0, int: 0 };

  const stats: ComputedStats = {
    maxHp: cls.baseStats.maxHp + (cls.perLevelStats.maxHp ?? 0) * lvlBonus + specBonus * 8 + alloc.vit * 18,
    maxMana: cls.baseStats.maxMana + (cls.perLevelStats.maxMana ?? 0) * lvlBonus + specBonus * 5 + alloc.int * 14,
    str: cls.baseStats.str + (cls.perLevelStats.str ?? 0) * lvlBonus + specBonus * 1 + alloc.str * 2,
    mag: cls.baseStats.mag + (cls.perLevelStats.mag ?? 0) * lvlBonus + specBonus * 1 + alloc.int * 2,
    dmg: cls.baseStats.dmg + (cls.perLevelStats.dmg ?? 0) * lvlBonus + specBonus * 2 + alloc.str * 2,
    dmgMin: 0,
    dmgMax: 0,
    hitChance: cls.baseStats.hitChance + lvlBonus * 0.6 + alloc.dex * 2.2,
    blockChance: cls.baseStats.blockChance + alloc.dex * 1.4 + alloc.vit * 0.5,
    damageResistance: cls.baseStats.damageResistance + alloc.vit * 1.2,
    critChance: cls.baseStats.critChance + (cls.perLevelStats.critChance ?? 0) * lvlBonus + alloc.dex * 1.2,
    critDamage: cls.baseStats.critDamage + alloc.str * 0.03,
    defense: cls.baseStats.defense + (cls.perLevelStats.defense ?? 0) * lvlBonus + specBonus * 1 + alloc.vit * 1.5,
    attackSpeed: cls.baseStats.attackSpeed + alloc.dex * 0.025,
    moveSpeed: cls.baseStats.moveSpeed + alloc.dex * 1.8,
    hpRegen: cls.baseStats.hpRegen + (cls.perLevelStats.hpRegen ?? 0) * lvlBonus + alloc.vit * 0.35,
    manaRegen: cls.baseStats.manaRegen + (cls.perLevelStats.manaRegen ?? 0) * lvlBonus + alloc.int * 0.45,
    lifesteal: 0,
    xpBonus: 0,
  };

  // Base upgrade bonuses
  stats.dmg += (player.baseUpgrades.forge - 1) * 6;
  stats.hpRegen += (player.baseUpgrades.alchemy - 1) * 1.5;
  stats.manaRegen += (player.baseUpgrades.alchemy - 1) * 1.5;
  stats.maxHp += (player.baseUpgrades.watchtower - 1) * 30;
  stats.defense += (player.baseUpgrades.watchtower - 1) * 4;
  stats.damageResistance += (player.baseUpgrades.watchtower - 1) * 2;
  stats.maxMana += (player.baseUpgrades.shrine - 1) * 25;
  stats.xpBonus += (player.baseUpgrades.shrine - 1) * 0.12;

  // Player's Own Kingdom Building Bonuses
  const ownBlds = player.ownKingdom?.owned ? (player.ownKingdom.buildings ?? []) : [];
  if (ownBlds.includes('keep')) {
    stats.maxHp += 80;
    stats.defense += 8;
  }
  if (ownBlds.includes('walls')) {
    stats.defense += 12;
    stats.damageResistance += 6;
  }
  if (ownBlds.includes('barracks')) {
    stats.dmg += 14;
    stats.critChance += 4;
  }
  if (ownBlds.includes('forge')) {
    stats.dmg += 16;
    stats.str += 4;
  }
  if (ownBlds.includes('watchtower_w')) {
    stats.maxHp += 60;
    stats.defense += 5;
  }
  if (ownBlds.includes('watchtower_e')) {
    stats.maxHp += 60;
    stats.defense += 5;
  }
  if (ownBlds.includes('tavern')) {
    stats.hpRegen += 5;
    stats.manaRegen += 4;
  }
  if (ownBlds.includes('dark_altar')) {
    stats.dmg += 18;
    stats.lifesteal += 0.04;
  }
  if (ownBlds.includes('town_hall')) {
    stats.str += 4;
    stats.mag += 4;
    stats.defense += 4;
    stats.maxHp += 40;
  }
  if (ownBlds.includes('cottage')) {
    stats.maxHp += 40;
  }
  if (ownBlds.includes('farm')) {
    stats.hpRegen += 3;
  }
  if (ownBlds.includes('alchemy_lab')) {
    stats.maxMana += 40;
    stats.manaRegen += 5;
  }
  if (ownBlds.includes('mage_tower')) {
    stats.mag += 18;
    stats.maxMana += 70;
  }
  if (ownBlds.includes('shrine_light')) {
    stats.maxHp += 70;
    stats.hpRegen += 6;
    stats.xpBonus += 0.1;
  }
  // Chapter 31: Dark Sovereign Aura at Karma -100
  if ((player.karma ?? 0) <= -100) {
    stats.dmg += 22;
    stats.mag += 22;
    stats.lifesteal += 0.06;
  }

  const applyItemStats = (s?: ItemStats, mult = 1) => {
    if (!s) return;
    if (s.hp) stats.maxHp += s.hp * mult;
    if (s.mana) stats.maxMana += s.mana * mult;
    if (s.str) stats.str += s.str * mult;
    if (s.mag) stats.mag += s.mag * mult;
    if (s.dmg) stats.dmg += s.dmg * mult;
    if (s.critChance) stats.critChance += s.critChance * mult;
    if (s.critDamage) stats.critDamage += s.critDamage * mult;
    if (s.defense) {
      stats.defense += s.defense * mult;
      stats.damageResistance += s.defense * 0.35 * mult;
      stats.blockChance += s.defense * 0.25 * mult;
    }
    if (s.attackSpeed) stats.attackSpeed += s.attackSpeed * mult;
    if (s.moveSpeed) stats.moveSpeed += s.moveSpeed * mult;
    if (s.hpRegen) stats.hpRegen += s.hpRegen * mult;
    if (s.manaRegen) stats.manaRegen += s.manaRegen * mult;
  };

  // Skill tree passive bonuses for ACTIVE class only
  for (const node of SKILL_TREES[player.activeClass]) {
    const rank = prog.skillRanks[node.id] ?? 0;
    if (rank > 0) {
      applyItemStats(node.statPerRank, rank);
      if (node.id === 'w_bloodlust') {
        stats.lifesteal += 0.04 * rank;
      }
    }
  }

  // Equipped items for ACTIVE class
  Object.values(prog.equipped).forEach((item) => {
    if (!item) return;
    applyItemStats(getEffectiveItemStats(item), 1);
    const def = ITEMS[item.defId];
    if (def?.uniqueEffect === 'vampiric') stats.lifesteal += 0.12;
    if (def?.uniqueEffect === 'dusk_wrath') stats.critDamage += 0.15;
  });

  // Derive scaling from STR / MAG
  if (player.activeClass === 'mage') {
    stats.dmg += Math.floor(stats.mag * 0.72);
  } else if (player.activeClass === 'warrior') {
    stats.dmg += Math.floor(stats.str * 0.65);
  } else {
    stats.dmg += Math.floor(stats.str * 0.45 + stats.critChance * 0.25);
  }

  // Temporary combat buffs
  if (player.buffDmgTimer > 0) {
    stats.dmg = Math.round(stats.dmg * 1.28);
  }
  if (player.buffDefTimer > 0) {
    stats.defense += 14;
    stats.damageResistance += 6;
    stats.blockChance += 10;
  }
  if (player.buffSpdTimer > 0) {
    stats.moveSpeed += 42;
  }

  // Universal Skills (Andor's Trail style)
  const us = player.universalSkills ?? {};
  const accRank = us.weapon_accuracy ?? 0;
  const hardHitRank = us.hard_hit ?? 0;
  const dodgeRank = us.dodge ?? 0;
  const barkRank = us.bark_skin ?? 0;
  const moreCritRank = us.more_criticals ?? 0;
  const speedRank = us.combat_speed ?? 0;
  const regenRank = us.regeneration ?? 0;
  const learnerRank = us.quick_learner ?? 0;

  if (accRank > 0) stats.hitChance += accRank * 10;
  if (hardHitRank > 0) stats.dmg += hardHitRank * 4;
  if (dodgeRank > 0) stats.blockChance += dodgeRank * 8;
  if (barkRank > 0) stats.damageResistance += barkRank * 2;
  if (moreCritRank > 0) stats.critChance = stats.critChance * (1 + moreCritRank * 0.2);
  if (speedRank > 0) {
    stats.attackSpeed += speedRank * 0.12;
    stats.moveSpeed += speedRank * 8;
  }
  if (regenRank > 0) stats.hpRegen += regenRank * 1.8;
  if (learnerRank > 0) stats.xpBonus += learnerRank * 0.08;

  // Active Actor Conditions (buffs & debuffs)
  let dmgMultBonus = 0;
  for (const c of player.activeConditions ?? []) {
    const def = ACTOR_CONDITIONS[c.id];
    if (!def) continue;
    const st = Math.max(1, c.stacks);
    if (def.acMod) stats.hitChance += def.acMod * st;
    if (def.bcMod) stats.blockChance += def.bcMod * st;
    if (def.drMod) stats.damageResistance += def.drMod * st;
    if (def.dmgMod) stats.dmg += def.dmgMod * st;
    if (def.dmgMult) dmgMultBonus += def.dmgMult * st;
    if (def.critChanceMod) stats.critChance += def.critChanceMod * st;
    if (def.moveSpeedMod) stats.moveSpeed += def.moveSpeedMod * st;
    if (def.attackSpeedMod) stats.attackSpeed += def.attackSpeedMod * st;
  }
  if (dmgMultBonus !== 0) {
    stats.dmg = stats.dmg * Math.max(0.45, 1 + dmgMultBonus);
  }

  stats.critChance = Math.max(0, Math.min(85, Math.round(stats.critChance)));
  stats.critDamage = Number(stats.critDamage.toFixed(2));
  stats.attackSpeed = Number(Math.max(0.45, Math.min(4.2, stats.attackSpeed)).toFixed(2));
  stats.moveSpeed = Math.max(90, Math.round(stats.moveSpeed));
  stats.maxHp = Math.round(stats.maxHp);
  stats.maxMana = Math.round(stats.maxMana);
  stats.dmg = Math.max(1, Math.round(stats.dmg));
  stats.dmgMin = Math.max(1, Math.round(stats.dmg * 0.82) + hardHitRank * 2);
  stats.dmgMax = Math.max(stats.dmgMin + 1, Math.round(stats.dmg * 1.18) + hardHitRank * 2);
  stats.hitChance = Math.max(5, Math.round(stats.hitChance));
  stats.blockChance = Math.max(0, Math.min(80, Math.round(stats.blockChance)));
  stats.damageResistance = Math.max(0, Math.round(stats.damageResistance));
  stats.defense = Math.round(stats.defense);

  return stats;
}

/**
 * Exact Andor's Trail arctangent sigmoid hit chance formula.
 * When effectiveAC = attackerAC - targetBC == 50, hitChance is exactly 50%.
 */
export function computeAtHitChance(attackerAC: number, targetBC: number): number {
  const effectiveAC = attackerAC - targetBC;
  const chance = 50 * (1 + (2 / Math.PI) * Math.atan((effectiveAC - 50) / 40));
  return Math.max(5, Math.min(98, chance));
}

export function getMerchantPricingModifiers(
  player: PlayerState,
  settlementId?: string
): {
  buyMult: number;
  sellMult: number;
  discountPct: number;
  kinglessCollapse: boolean;
  realmId?: import('./types').KingdomRealmId;
} {
  const merchantRank = player.universalSkills?.merchant ?? 0;
  const guildStanding = player.factions?.merchant_guild ?? 0;
  const ptx = Math.floor((player.x ?? 0) / 32);
  const pty = Math.floor((player.y ?? 0) / 32);
  const inSvetlohradArea = ptx >= 165 && ptx <= 475 && pty >= 1115 && pty <= 1325;
  const realmId: import('./types').KingdomRealmId =
    getSettlementRealmId(settlementId) ?? (inSvetlohradArea ? 'svetlohrad' : 'lumeria');
  const realmRep = getKingdomRep(player, realmId);
  const ruledByPlayer = Boolean(
    player.worldPolitics?.polities?.[realmId]?.conqueredBy === 'player_kingdom' ||
      player.worldPolitics?.occupiedCities?.[realmId]
  );
  const kinglessCollapse = !ruledByPlayer && isKingdomKingSlain(player, realmId);

  const repBonus = Math.min(
    0.22,
    Math.max(-0.25, player.reputation * 0.0006 + guildStanding * 0.0016 + realmRep * 0.0012)
  );
  const skillBonus = merchantRank * 0.04;
  let buyMult = Math.max(0.55, Number((1 - repBonus - skillBonus).toFixed(2)));
  let sellMult = Math.min(
    0.85,
    Math.max(0.25, Number((0.45 + skillBonus * 0.8 + guildStanding * 0.0015 + Math.max(0, realmRep) * 0.0008).toFixed(2)))
  );

  // Chapter 32: Permanent Economic Collapse in a kingdom whose King has been slain!
  if (kinglessCollapse) {
    buyMult = Number((buyMult * 1.65).toFixed(2));
    sellMult = 0.25;
  }

  // Chapter 43: Damaged/destroyed city forge restricts weapon supply and raises prices
  const pol = ensureWorldPolitics(player);
  const infra = getForeignRealmInfrastructureEffects(pol, realmId);
  if (infra.weaponPriceMult > 1) {
    buyMult = Number((buyMult * infra.weaponPriceMult).toFixed(2));
  }

  // Chapter 49: Taking over local shops in a conquered city grants 30% discount!
  const occ = pol.occupiedCities?.[realmId];
  if (occ?.mode === 'takeover_shops') {
    buyMult = Math.max(0.45, Number((buyMult * 0.7).toFixed(2)));
    sellMult = Math.min(0.9, Number((sellMult + 0.12).toFixed(2)));
  }

  return {
    buyMult,
    sellMult,
    discountPct: Math.round((1 - buyMult) * 100),
    kinglessCollapse,
    realmId,
  };
}

/**
 * Authentic Andor's Trail death XP penalty: 30% of current level XP,
 * reduced by 20% per rank in Failure Mastery (0% loss at rank 5).
 */
export function getDeathXpLossPct(player: PlayerState): number {
  const rank = Math.min(5, player.universalSkills?.failure_mastery ?? 0);
  return Math.max(0, 0.3 * (1 - rank * 0.2));
}

export function getFactionRankLabel(score: number): string {
  if (score >= 100) return 'Šampion';
  if (score >= 60) return 'Hrdina';
  if (score >= 25) return 'Spojenec';
  if (score >= 10) return 'Známý';
  if (score >= 0) return 'Cizinec';
  return 'Podezřelý';
}

export function addConditionToList(
  list: ActiveCondition[],
  id: ActorConditionId,
  durationSec?: number,
  addStacks = 1
): ActiveCondition[] {
  const def = ACTOR_CONDITIONS[id];
  if (!def) return list;
  const dur = durationSec ?? def.defaultDurationSec;
  const next = list.map((c) => ({ ...c }));
  const existing = next.find((c) => c.id === id);
  if (existing) {
    existing.stacks = Math.min(def.maxStacks, existing.stacks + addStacks);
    existing.remainingSec = Math.max(existing.remainingSec, dur);
  } else {
    next.push({ id, stacks: Math.min(def.maxStacks, addStacks), remainingSec: dur });
  }
  return next;
}

export function rollMonsterDropList(
  kind: EnemyKind,
  player: PlayerState
): { item: InventoryItem; isRare: boolean }[] {
  const baseList = MONSTER_DROPLISTS[kind] ?? [];
  const bonusList = BONUS_DROPS_FOR_EXISTING_ENEMIES[kind] ?? [];
  const list = bonusList.length > 0 ? [...baseList, ...bonusList] : baseList;
  const treasureRank = player.universalSkills?.treasure_hunter ?? 0;
  const mult = 1 + treasureRank * 0.12;
  const results: { item: InventoryItem; isRare: boolean }[] = [];
  for (const entry of list) {
    if (Math.random() <= Math.min(1, entry.chance * mult)) {
      const qty =
        entry.minQty + Math.floor(Math.random() * Math.max(1, entry.maxQty - entry.minQty + 1));
      results.push({
        item: createInventoryItem(entry.itemDefId, qty),
        isRare: !!entry.isRare,
      });
    }
  }
  return results;
}

let uidCounter = 1;
export function createInventoryItem(defId: string, quantity = 1, bonusStats?: ItemStats, rarityOverride?: Rarity): InventoryItem {
  return {
    uid: `it_${Date.now().toString(36)}_${(uidCounter++).toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    defId,
    quantity,
    bonusStats,
    rarityOverride,
  };
}

export type LootSourceKind =
  | 'mob'
  | 'elite'
  | 'warden'
  | 'boss'
  | 'malakor'
  | 'chest_1'
  | 'chest_2'
  | 'chest_3'
  | 'chest_4';

export type RollableRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface RarityChanceTable {
  label: string;
  dropChancePct: number;
  weights: Record<RollableRarity, number>; // sums to 100 (%)
}

/**
 * Transparent percentage-based rarity probability tables for every enemy class & chest tier.
 * Used both at runtime for loot rolling and displayed directly inside the Bestiary / Codex!
 */
export const LOOT_RARITY_TABLES: Record<LootSourceKind, RarityChanceTable> = {
  mob: {
    label: 'Běžný nepřítel',
    dropChancePct: 48,
    weights: { common: 58, uncommon: 27, rare: 11, epic: 3.3, legendary: 0.7 },
  },
  elite: {
    label: 'Elita / Velitel tábora',
    dropChancePct: 100,
    weights: { common: 0, uncommon: 42, rare: 36, epic: 17, legendary: 5 },
  },
  warden: {
    label: 'Strážce patra Citadely',
    dropChancePct: 100,
    weights: { common: 0, uncommon: 0, rare: 35, epic: 45, legendary: 20 },
  },
  boss: {
    label: 'Boss dungeonu',
    dropChancePct: 100,
    weights: { common: 0, uncommon: 0, rare: 28, epic: 48, legendary: 24 },
  },
  malakor: {
    label: 'Pán zla Malakor (Úr. 100)',
    dropChancePct: 100,
    weights: { common: 0, uncommon: 0, rare: 0, epic: 32, legendary: 68 },
  },
  chest_1: {
    label: 'Truhla I (Hvozd / Tábor)',
    dropChancePct: 100,
    weights: { common: 54, uncommon: 32, rare: 11.5, epic: 2.2, legendary: 0.3 },
  },
  chest_2: {
    label: 'Truhla II (Ruiny / Karavana)',
    dropChancePct: 100,
    weights: { common: 24, uncommon: 42, rare: 24.5, epic: 8, legendary: 1.5 },
  },
  chest_3: {
    label: 'Truhla III (Jeskyně / Panství)',
    dropChancePct: 100,
    weights: { common: 0, uncommon: 24, rare: 44, epic: 25, legendary: 7 },
  },
  chest_4: {
    label: 'Truhla IV (Trezor Citadely)',
    dropChancePct: 100,
    weights: { common: 0, uncommon: 0, rare: 18, epic: 52, legendary: 30 },
  },
};

const RARITY_ORDER: RollableRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export function rollRarityForSource(source: LootSourceKind, luckBonus = 0): RollableRarity {
  const base = LOOT_RARITY_TABLES[source].weights;
  // Treasure Hunter luck shifts small probability mass upward into Rare / Epic / Legendary
  const luckMult = 1 + Math.max(0, luckBonus) * 0.14;
  const w: Record<RollableRarity, number> = {
    common: base.common,
    uncommon: base.uncommon,
    rare: base.rare * (1 + Math.max(0, luckBonus) * 0.08),
    epic: base.epic * luckMult,
    legendary: base.legendary * (1 + Math.max(0, luckBonus) * 0.18),
  };
  const total = w.common + w.uncommon + w.rare + w.epic + w.legendary;
  let roll = Math.random() * total;
  for (const r of RARITY_ORDER) {
    roll -= w[r];
    if (roll <= 0) return r;
  }
  return 'common';
}

export function generateLootForTier(
  tier: 1 | 2 | 3 | 4,
  worldTierBonus = 0,
  source: LootSourceKind = 'mob',
  luckBonus = 0
): InventoryItem {
  const effectiveTier = Math.max(1, Math.min(4, tier + worldTierBonus)) as 1 | 2 | 3 | 4;
  const basePools: Record<1 | 2 | 3 | 4, string[]> = {
    1: ['hp_potion_small', 'mana_potion_small', 'forest_axe', 'ranger_longbow', 'moonwood_wand', 'iron_helm', 'iron_gauntlets', 'wanderer_boots', 'chainmail_hauberk', 'boarhide_vest', 'silk_traveler_cloak', 'mat_leather', 'mat_iron', 'mat_silk', 'op_treasure_map'],
    2: ['hp_potion_large', 'elixir_fury', 'ruin_warhammer', 'steel_crossbow', 'arcane_crystal_staff', 'knight_plate', 'chitin_breastplate', 'brigandine_coat', 'lumeria_acolyte_robe', 'silk_hood', 'chitin_gauntlets', 'warden_helm', 'windstrider_boots', 'ring_of_ember', 'ruby_amulet', 'mat_chitin', 'op_titan_elixir', 'op_master_key'],
    3: ['obsidian_greataxe', 'grimoire_of_dusk', 'shadow_recurve', 'shadow_jerkin', 'royal_vesper_plate', 'chitin_scale_armor', 'wraithweave_shroud', 'royal_greathelm', 'royal_greaves', 'crown_of_caverns', 'crystal_gauntlets', 'ring_of_ember', 'hp_potion_large', 'mat_crystal', 'mat_mithril', 'op_gilded_shield', 'op_ancient_chalice', 'op_emerald_bow'],
    4: ['flame_greatsword', 'astral_scepter', 'storm_crossbow', 'obsidian_plate', 'bloodsteel_juggernaut', 'silverford_ranger_coat', 'ash_pyromancer_mantle', 'archmage_vestment', 'ring_of_eternity', 'citadel_amulet', 'eclipse_bow', 'eye_of_malakor', 'op_storm_greatsword', 'op_demon_blade', 'op_paladin_hammer', 'op_void_staff', 'op_blood_crown', 'op_dragon_armor', 'op_shadow_cloak', 'op_rune_ring', 'op_phoenix_amulet', 'op_portal_shard'],
  };

  // Combine tier pool with adjacent lower/higher tier only if needed for exact rarity matching
  const rawPool = [...basePools[effectiveTier], ...(EXPANDED_LOOT_POOLS[effectiveTier] ?? [])].filter((id) => !!ITEMS[id]);
  const rolledRarity = rollRarityForSource(source, luckBonus);

  // Filter pool by exact rolled rarity first; if empty, search nearest lower rarity so a Tier 1 mob never accidentally spikes to OP Legendary!
  const targetIdx = RARITY_ORDER.indexOf(rolledRarity);
  let candidates = rawPool.filter((id) => ITEMS[id].rarity === rolledRarity);
  if (candidates.length === 0) {
    for (let dist = 1; dist <= 4; dist++) {
      const lower = targetIdx - dist >= 0 ? rawPool.filter((id) => ITEMS[id].rarity === RARITY_ORDER[targetIdx - dist]) : [];
      if (lower.length > 0) {
        candidates = lower;
        break;
      }
      const higher = targetIdx + dist < RARITY_ORDER.length ? rawPool.filter((id) => ITEMS[id].rarity === RARITY_ORDER[targetIdx + dist]) : [];
      if (higher.length > 0) {
        candidates = higher;
        break;
      }
    }
  }

  const finalPool = candidates.length > 0 ? candidates : rawPool;
  const defId = finalPool[Math.floor(Math.random() * finalPool.length)];
  const def = ITEMS[defId];

  if (def.category === 'equipment') {
    const rarityRollScale =
      rolledRarity === 'legendary' ? 1.35 : rolledRarity === 'epic' ? 1.15 : rolledRarity === 'rare' ? 0.95 : rolledRarity === 'uncommon' ? 0.65 : 0;
    const bonus: ItemStats = {};
    if (rarityRollScale > 0 && Math.random() < (0.45 + rarityRollScale * 0.25 + worldTierBonus * 0.1) && def.stats) {
      const mult = (1 + worldTierBonus * 0.35) * rarityRollScale;
      if (def.stats.dmg) bonus.dmg = Math.max(1, Math.round(def.stats.dmg * (0.08 + Math.random() * 0.18) * mult));
      if (def.stats.hp) bonus.hp = Math.max(5, Math.round(def.stats.hp * (0.1 + Math.random() * 0.14) * mult));
      if (def.stats.defense) bonus.defense = Math.max(1, Math.round(def.stats.defense * 0.14 * mult));
      if (def.stats.mag) bonus.mag = Math.max(1, Math.round(def.stats.mag * 0.14 * mult));
      if (def.stats.critChance) bonus.critChance = 1 + Math.floor(Math.random() * 3);
    }
    return createInventoryItem(defId, 1, Object.keys(bonus).length ? bonus : undefined);
  }
  return createInventoryItem(defId, def.stackable ? 1 + Math.floor(Math.random() * 2) : 1);
}

/**
 * Structured, rewarding chest loot generator tied to exact Tier 1-4 rarity tables!
 * Always drops appropriate gold + 1 utility/crafting supply + 1..3 rarity-rolled equipment/treasure items.
 */
export function rollChestLoot(
  tier: 1 | 2 | 3 | 4,
  worldTierBonus = 0,
  treasureRank = 0
): { gold: number; items: InventoryItem[] } {
  const source: LootSourceKind = `chest_${tier}` as LootSourceKind;
  const goldBase = tier === 4 ? 320 : tier === 3 ? 175 : tier === 2 ? 95 : 45;
  const gold = Math.round(
    (goldBase + worldTierBonus * 85 * tier + Math.floor(Math.random() * goldBase * 0.55)) *
      (1 + treasureRank * 0.1)
  );

  const items: InventoryItem[] = [];
  // 1. Utility / Crafting supply scaled to chest tier
  const supplyPools: Record<1 | 2 | 3 | 4, string[]> = {
    1: ['hp_potion_small', 'mana_potion_small', 'mat_wood', 'mat_iron', 'mat_herb', 'mat_leather'],
    2: ['hp_potion_large', 'elixir_fury', 'mat_iron', 'mat_chitin', 'mat_silk', 'antidote_vial'],
    3: ['hp_potion_large', 'elixir_stone', 'mat_mithril', 'mat_crystal', 'pot_panacea'],
    4: ['pot_panacea', 'pot_hellfire_brew', 'mat_mithril', 'mat_crystal', 'mat_star_iron', 'pot_star_nectar'],
  };
  const sPool = supplyPools[tier].filter((id) => !!ITEMS[id]);
  if (sPool.length > 0) {
    const sId = sPool[Math.floor(Math.random() * sPool.length)];
    items.push(createInventoryItem(sId, tier >= 3 ? 2 : 1));
  }

  // 2. Primary rarity-rolled treasure/equipment item
  items.push(generateLootForTier(tier, worldTierBonus, source, treasureRank));

  // 3. Second item for Tier 2+, and third bonus item for Tier 4 Citadel Vaults!
  if (tier >= 2 || worldTierBonus > 0) {
    items.push(generateLootForTier(tier, worldTierBonus, source, treasureRank));
  }
  if (tier === 4) {
    items.push(generateLootForTier(4, worldTierBonus, 'chest_4', treasureRank + 1));
  }

  return { gold, items };
}

export function createInitialPlayerState(startingClass: HeroClassId, heroName = 'Poutník'): PlayerState {
  const makeClassProgress = (clsId: HeroClassId): ClassProgress => {
    const def = HERO_CLASSES[clsId];
    return {
      classId: clsId,
      specLevel: 1,
      specXp: 0,
      skillPoints: 1, // Start with 1 skill point to try the skill tree immediately!
      skillRanks: {},
      equipped: {
        weapon: createInventoryItem(def.starterWeaponId, 1),
        armor: createInventoryItem(def.starterArmorId, 1),
      },
    };
  };

  const quests: Record<string, QuestState> = {};
  for (const q of QUESTS) {
    if (!q.prerequisiteQuestId) {
      quests[q.id] = { status: q.id === 'main_1_forest' ? 'active' : 'available', progress: 0 };
    } else {
      quests[q.id] = { status: 'locked', progress: 0 };
    }
  }

  const basePlayer: PlayerState = {
    name: heroName,
    x: 1000 * 32,
    y: 1004 * 32,
    vx: 0,
    vy: 0,
    facing: 1,
    aimAngle: 0,
    level: 1,
    xp: 0,
    gold: 60,
    reputation: 0,
    hp: 170,
    mana: 100,
    activeClass: startingClass,
    classes: {
      warrior: makeClassProgress('warrior'),
      mage: makeClassProgress('mage'),
      archer: makeClassProgress('archer'),
    },
    inventory: [
      createInventoryItem('hp_potion_small', 4),
      createInventoryItem('mana_potion_small', 2),
      createInventoryItem('mat_wood', 2),
      createInventoryItem('mat_herb', 2),
    ],
    discoveredBiomes: ['sanctuary'],
    discoveredSettlementIds: ['sanctuary'],
    discoveredDungeonIds: [],
    clearedDungeonIds: [],
    discoveredLoreIds: [],
    harvestedPropIds: [],
    regrowingProps: {},
    gatheringTools: { axe: 1, pickaxe: 1, sickle: 1, chisel: 1 },
    kingdomReputations: { ...DEFAULT_KINGDOM_REPUTATIONS },
    evilArmyOrder: 'follow',
    completedDarkContractIds: [],
    darkRitualsPerformed: 0,
    fallenRealms: {},
    permanentlySlainEnemyIds: [],
    worldChronicle: [],
    worldPolitics: ensureWorldPolitics({ playTimeSec: 0 } as PlayerState),
    completedBounties: 0,
    worldIndex: 0,
    visitedWorlds: [0],
    hiredKnights: [],
    homeSettlementId: 'sanctuary',
    statPoints: 3, // Start with 3 attribute points to shape your hero right away!
    allocatedStats: { vit: 0, str: 0, dex: 0, int: 0 },
    universalSkillPoints: 2, // Start with 2 Andor's Trail universal skill points!
    universalSkills: {},
    activeConditions: [],
    factions: {
      sanctuary_militia: 10,
      merchant_guild: 0,
      forest_wardens: 5,
      chroniclers: 0,
    },
    killCountsByKind: {},
    baseUpgrades: {
      forge: 1,
      alchemy: 1,
      watchtower: 1,
      shrine: 1,
    },
    quests,
    defeatedBosses: [],
    killsTotal: 0,
    playTimeSec: 0,
    quickPotionSlotDefId: 'hp_potion_small',
    attackTimer: 0,
    skill1Cd: 0,
    skill2Cd: 0,
    dodgeTimer: 0,
    hitFlash: 0,
    animTime: 0,
    animState: 'idle',
    animActionTimer: 0,
    buffDmgTimer: 0,
    buffDefTimer: 0,
    buffSpdTimer: 0,
  };

  const st = computePlayerStats(basePlayer);
  basePlayer.hp = st.maxHp;
  basePlayer.mana = st.maxMana;
  return basePlayer;
}

export type InventorySortMode = 'worst_to_best' | 'best_to_worst' | 'manual';

/**
 * Computes a deterministic overall quality & combat power score for an InventoryItem
 * so items can be automatically ordered from worst (top) to best (bottom).
 */
export function computeItemQualityScore(item: InventoryItem, activeClass?: HeroClassId): number {
  const def = ITEMS[item.defId];
  if (!def) return 0;

  const rarity = getItemRarity(item);
  const rarityPts =
    rarity === 'legendary'
      ? 480
      : rarity === 'epic'
        ? 260
        : rarity === 'rare'
          ? 130
          : rarity === 'uncommon'
            ? 55
            : 15;

  if (def.category === 'material') {
    return Math.round(rarityPts + def.value * 0.45);
  }

  if (def.category === 'consumable') {
    const potPts =
      (def.healHp ?? 0) * 0.35 +
      (def.healMana ?? 0) * 0.3 +
      (def.buffType ? 95 : 0) +
      (def.appliesCondition ? 70 : 0) +
      (def.curesConditions?.length ?? 0) * 28;
    return Math.round(400 + rarityPts + potPts + def.value * 0.35);
  }

  if (def.category === 'quest') {
    return Math.round(950 + rarityPts + def.value * 0.3);
  }

  // Equipment scoring: effective stats (including random affixes & legendary fusion ranks)
  const st = getEffectiveItemStats(item);
  const statPts =
    (st.dmg ?? 0) * 3.4 +
    (st.str ?? 0) * 2.6 +
    (st.mag ?? 0) * 2.6 +
    (st.defense ?? 0) * 2.5 +
    (st.hp ?? 0) * 0.45 +
    (st.mana ?? 0) * 0.32 +
    (st.critChance ?? 0) * 4.5 +
    (st.critDamage ?? 0) * 30 +
    (st.attackSpeed ?? 0) * 35 +
    (st.moveSpeed ?? 0) * 0.8 +
    (st.hpRegen ?? 0) * 5.5 +
    (st.manaRegen ?? 0) * 4.5;
  const fusionPts = (item.fusionRank ?? 0) * 240;
  const uniquePts = def.uniqueEffect ? 140 : 0;
  const classFitPts = activeClass && canClassEquipItem(activeClass, def).ok ? 35 : 0;

  return Math.round(1500 + rarityPts + statPts + fusionPts + uniquePts + classFitPts + def.value * 0.08);
}

export function sortInventoryItems(
  items: InventoryItem[],
  mode: InventorySortMode,
  activeClass?: HeroClassId
): InventoryItem[] {
  if (mode === 'manual') return [...items];
  const dir = mode === 'worst_to_best' ? 1 : -1;
  return [...items].sort((a, b) => {
    const sa = computeItemQualityScore(a, activeClass);
    const sb = computeItemQualityScore(b, activeClass);
    if (sa !== sb) return (sa - sb) * dir;
    const da = ITEMS[a.defId];
    const db = ITEMS[b.defId];
    const va = da?.value ?? 0;
    const vb = db?.value ?? 0;
    if (va !== vb) return (va - vb) * dir;
    return (da?.name ?? a.defId).localeCompare(db?.name ?? b.defId, 'cs');
  });
}

