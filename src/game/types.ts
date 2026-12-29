export type HeroClassId = 'warrior' | 'mage' | 'archer';

export type Rarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'unique';

export type EquipSlot =
  | 'weapon'
  | 'helmet'
  | 'armor'
  | 'gloves'
  | 'boots'
  | 'ring'
  | 'amulet';

export type ItemCategory = 'equipment' | 'consumable' | 'material' | 'quest';

export type ArmorWeight = 'light' | 'medium' | 'heavy';

export type WeaponKind = 'sword' | 'axe' | 'bow' | 'crossbow' | 'staff' | 'relic';

export interface ItemStats {
  hp?: number;
  mana?: number;
  str?: number;
  mag?: number;
  dmg?: number;
  critChance?: number; // percentage e.g. 5 = 5%
  critDamage?: number; // multiplier bonus e.g. 0.25 = +25%
  defense?: number;
  attackSpeed?: number; // bonus e.g. 0.15
  moveSpeed?: number; // flat bonus pixels/sec
  hpRegen?: number;
  manaRegen?: number;
}

export type UniqueEffectId =
  | 'vampiric'      // Heal 12% of damage dealt
  | 'chain_bolt'    // Crits arc lightning to nearby enemy
  | 'frost_edge'    // Attacks slow enemy by 35%
  | 'mana_surge'    // Hits restore 4 mana
  | 'dusk_wrath';   // +30% damage to bosses & +15% crit dmg

export type ConditionCategory = 'mental' | 'physical' | 'blood' | 'rage';

export type ActorConditionId =
  | 'poison'
  | 'bleeding'
  | 'internal_bleeding'
  | 'daze'
  | 'fracture'
  | 'concussion'
  | 'chaotic_grip'
  | 'berserk_rage'
  | 'intoxicated'
  | 'focused_accuracy'
  | 'focused_damage';

export interface ActorConditionDef {
  id: ActorConditionId;
  name: string;
  shortLabel: string;
  category: ConditionCategory;
  isPositive: boolean;
  color: string;
  description: string;
  maxStacks: number;
  defaultDurationSec: number;
  hpDeltaPerSec?: number; // negative for DoT
  mpDeltaPerSec?: number;
  acMod?: number;         // flat Attack Chance % (AC)
  bcMod?: number;         // flat Block Chance % (BC)
  drMod?: number;         // flat Damage Resistance (DR)
  dmgMod?: number;        // flat Damage bonus/penalty
  dmgMult?: number;       // multiplicative e.g. 0.15 = +15%
  critChanceMod?: number; // flat crit %
  moveSpeedMod?: number;  // flat px/sec
  attackSpeedMod?: number;
}

export interface ActiveCondition {
  id: ActorConditionId;
  stacks: number;
  remainingSec: number;
}

export type UniversalSkillId =
  | 'weapon_accuracy'
  | 'hard_hit'
  | 'dodge'
  | 'bark_skin'
  | 'more_criticals'
  | 'combat_speed'
  | 'regeneration'
  | 'cleave'
  | 'corpse_eater'
  | 'rejuvenation'
  | 'merchant'
  | 'failure_mastery'
  | 'quick_learner'
  | 'treasure_hunter'
  | 'internal_bleeding_skill'
  | 'fracture_skill'
  | 'concussion_skill'
  | 'strong_mind'
  | 'enduring_body'
  | 'pure_blood';

export type UniversalSkillCategory = 'combat' | 'defense' | 'conditions' | 'utility';

export interface UniversalSkillDef {
  id: UniversalSkillId;
  name: string;
  category: UniversalSkillCategory;
  maxRank: number;
  effectShort: string;
  description: string;
  iconKey: string;
}

export type FactionId =
  | 'sanctuary_militia'
  | 'merchant_guild'
  | 'forest_wardens'
  | 'chroniclers';

export interface FactionDef {
  id: FactionId;
  name: string;
  color: string;
  description: string;
  perkHint: string;
}

export interface DropListEntry {
  itemDefId: string;
  chance: number; // 0..1 independent probability evaluated at kill time
  minQty: number;
  maxQty: number;
  isRare?: boolean;
}

export interface ItemDef {
  id: string;
  name: string;
  description: string;
  category: ItemCategory;
  slot?: EquipSlot;
  weaponKind?: WeaponKind;
  armorWeight?: ArmorWeight;
  allowedClasses?: HeroClassId[];
  rarity: Rarity;
  iconIndex: number; // 0..35 in 6x6 generated sprite grid
  stats?: ItemStats;
  uniqueEffect?: UniqueEffectId;
  uniqueEffectText?: string;
  healHp?: number;
  healMana?: number;
  buffType?: 'dmg' | 'speed' | 'defense';
  buffDuration?: number;
  curesCategories?: ConditionCategory[];
  curesConditions?: ActorConditionId[];
  appliesCondition?: { id: ActorConditionId; stacks?: number; durationSec?: number };
  inflictsOnHit?: { id: ActorConditionId; chance: number; durationSec: number };
  value: number; // gold value
  stackable?: boolean;
}

export interface InventoryItem {
  uid: string;
  defId: string;
  quantity: number;
  bonusStats?: ItemStats; // procedural variance on dropped gear
  rarityOverride?: Rarity;
  fusionRank?: number; // Infinite legendary fusion rank (+1, +2, +3...)
}

export interface AllocatedStats {
  vit: number; // Odolnost: +Max HP, +Damage Resistance
  str: number; // Síla: +Damage Min/Max, +Crit Multiplier
  dex: number; // Hbitost: +Hit Chance %, +Block Chance %, +Crit Chance %
  int: number; // Moudrost: +Max Mana, +Magic Power, +Mana Regen
}

export interface ComputedStats {
  maxHp: number;
  maxMana: number;
  str: number;
  mag: number;
  dmg: number;
  dmgMin: number;
  dmgMax: number;
  hitChance: number;       // % chance to land a hit (Andor's Trail style)
  blockChance: number;     // % chance to block/deflect incoming hit
  damageResistance: number;// flat reduction on incoming hits
  critChance: number;
  critDamage: number;
  defense: number;
  attackSpeed: number; // attacks per second
  moveSpeed: number;   // world px per second
  hpRegen: number;     // per second
  manaRegen: number;   // per second
  lifesteal: number;
  xpBonus: number;
}

export interface SkillNode {
  id: string;
  classId: HeroClassId;
  name: string;
  description: string;
  tier: 1 | 2 | 3;
  kind: 'passive' | 'active_upgrade' | 'attack_mod' | 'defense' | 'ultimate';
  maxRank: number;
  requires?: string;
  iconIndex: number;
  statPerRank?: ItemStats;
}

export interface ActiveSkillDef {
  id: string;
  name: string;
  description: string;
  manaCost: number;
  cooldown: number; // seconds
  iconIndex: number;
  hotkey: string;
}

export interface HeroClassDef {
  id: HeroClassId;
  name: string;
  subtitle: string;
  description: string;
  playstyle: string;
  allowedArmor: ArmorWeight[];
  allowedWeapons: WeaponKind[];
  baseStats: ComputedStats;
  perLevelStats: Partial<ComputedStats>;
  skill1: ActiveSkillDef;
  skill2: ActiveSkillDef;
  starterWeaponId: string;
  starterArmorId: string;
}

export interface ClassProgress {
  classId: HeroClassId;
  specLevel: number;
  specXp: number;
  skillPoints: number;
  skillRanks: Record<string, number>;
  equipped: Partial<Record<EquipSlot, InventoryItem>>;
}

export type BiomeId = 'sanctuary' | 'forest' | 'ruins' | 'caverns' | 'citadel';

export type TileKind =
  | 'grass'
  | 'cobble'
  | 'dirt'
  | 'forest_floor'
  | 'ruin_floor'
  | 'cavern_floor'
  | 'citadel_floor'
  | 'lava_crack'
  | 'wall_tree'
  | 'wall_rock'
  | 'wall_ruin'
  | 'wall_obsidian'
  | 'water'
  | 'bridge'
  | 'lava'
  | 'carpet'
  | 'wood_floor'
  | 'mountain_top'
  | 'mountain_face'
  | 'stairs_up'
  | 'stairs_down'
  | 'castle_wall'
  | 'library_floor'
  | 'cellar_floor'
  | 'farmland'
  | 'plaza_stone'
  | 'grave_stone';

export type WorldPropKind =
  | 'pine'
  | 'oak'
  | 'birch'
  | 'dead_tree'
  | 'bush'
  | 'mushrooms'
  | 'log'
  | 'clover_rocks'
  | 'lantern'
  | 'well'
  | 'campfire'
  | 'obelisk'
  | 'ruin_arch'
  | 'crystal_giant'
  | 'crates'
  | 'brazier_tall'
  | 'giant_oak'
  | 'emerald_oak'
  | 'sapling'
  | 'spruce'
  | 'autumn_tree'
  | 'dead_cursed'
  | 'stump_hollow'
  | 'fallen_log'
  | 'haystack'
  | 'hay_bale'
  | 'scarecrow'
  | 'pumpkins'
  | 'firewood'
  | 'barrels_cluster'
  | 'gravestone'
  | 'iron_lantern'
  | 'fern'
  | 'flower_bush'
  | 'flowers_blue'
  | 'flowers_yellow'
  | 'roses'
  | 'moss_boulder'
  | 'pebbles'
  | 'rock_spire'
  | 'iron_fence'
  | 'iron_lantern_pillar'
  | 'wood_fence'
  | 'wood_gate'
  | 'stone_wall_battlement'
  | 'wood_footbridge'
  | 'plaza_fountain'
  | 'clothesline'
  | 'temple_pillars'
  | 'broken_statue'
  | 'crossroads_sign'
  | 'merchant_cart'
  | 'campfire_pot'
  | 'market_tent'
  | 'ornate_chest'
  | 'waystone_shrine'
  | 'mine_arch'
  | 'gargoyle_statue'
  | 'stalagmite_cluster'
  | 'serpent_pillar'
  | 'lantern_signpost'
  | 'cobble_well'
  | 'market_crates'
  | 'cave_brazier';

export interface WorldProp {
  id: string;
  kind: WorldPropKind;
  x: number; // world base-center X
  y: number; // world base-center Y (used for Y-sorting & trunk collision)
  drawW: number;
  drawH: number;
  solid: boolean;
  collisionRadius: number;
  flipX?: boolean;
  sway?: boolean;
  lightColor?: string;
  lightRadius?: number;
  isFlame?: boolean;
}

export type ResourceKind =
  | 'wood'
  | 'iron_ore'
  | 'mithril_ore'
  | 'herb'
  | 'mushroom'
  | 'crystal';

export interface WorldResourceNode {
  id: string;
  kind: ResourceKind;
  name: string;
  x: number;
  y: number;
  biome: BiomeId;
  itemDefId: string;
  amountMin: number;
  amountMax: number;
  harvestTime: number; // seconds
  respawnTimer: number; // 0 = ready
  maxRespawn: number;
  iconIndex: number;
}

export interface WorldChest {
  id: string;
  x: number;
  y: number;
  biome: BiomeId;
  tier: 1 | 2 | 3 | 4;
  opened: boolean;
  label: string;
}

export type NPCRole =
  | 'elder'
  | 'merchant'
  | 'blacksmith'
  | 'shrine'
  | 'herbalist'
  | 'coop_beacon'
  | 'innkeeper'
  | 'scout'
  | 'chronicler'
  | 'knight_captain'
  | 'hermit'
  | 'villager'
  | 'guard';

export interface SettlementDef {
  id: string;
  name: string;
  subtitle: string;
  biome: BiomeId;
  tx: number;
  ty: number;
  recommendedLevel: string;
  innCost: number;
  color: string;
  description: string;
}

export interface SignpostDef {
  id: string;
  tx: number;
  ty: number;
  title: string;
  lines: string[];
}

export interface DialogueChoice {
  label: string;
  nextNodeId?: string;
  action?:
    | 'close'
    | 'open_quests'
    | 'open_crafting'
    | 'open_merchant'
    | 'open_skills'
    | 'open_multiplayer'
    | 'open_handbook'
    | 'open_knights'
    | 'open_world_travel'
    | 'rest_inn'
    | 'set_home'
    | 'accept_quest'
    | 'claim_quest';
  questId?: string;
  minFaction?: { id: FactionId; score: number };
}

export interface DialogueNode {
  id: string;
  text: string;
  choices: DialogueChoice[];
}

export interface CombatLogEntry {
  id: number;
  text: string;
  tone: 'hit' | 'crit' | 'miss' | 'block' | 'hurt' | 'loot' | 'xp' | 'system' | 'condition';
}

export interface DungeonDef {
  id: string;
  name: string;
  subtitle: string;
  biome: BiomeId;
  tx: number; // Overworld entrance tile X (0..1999)
  ty: number; // Overworld entrance tile Y (0..1999)
  recommendedLevel: string;
  bossKind: EnemyKind;
  isMainBoss?: boolean;
  isMiniBoss?: boolean;
  miniBossName?: string;
  kind?: 'dungeon' | 'interior' | 'abandoned' | 'cave';
  floorStyle?: 'dungeon' | 'tavern' | 'library' | 'cellar' | 'chapel' | 'cave';
  worldIndex?: number;
  chestTier: 1 | 2 | 3 | 4;
  themeColor: string;
  rooms: number;
  floors?: number;
  theme?: 'slime' | 'bandit' | 'mage' | 'knight' | 'goblin' | 'witch' | 'necromancer' | 'wyvern' | 'undead' | 'beast' | 'citadel';
  minLevel?: number;
  maxLevel?: number;
  loreId?: string;
  floorNames?: string[];
  wardenNames?: string[];
}

export interface RealmDef {
  worldIndex: number;
  name: string;
  subtitle: string;
  recommendedLevel: string;
  themeColor: string;
  enemyScale: number;
  lootTierBonus: number;
  skyTint: string;
  description: string;
}

export type CharacterSpriteKey =
  | 'iron_knight'
  | 'paladin'
  | 'ranger'
  | 'battle_mage'
  | 'villager_man'
  | 'villager_woman'
  | 'hermit'
  | 'guard'
  | 'npc_blacksmith'
  | 'npc_innkeeper'
  | 'npc_elder_wizard'
  | 'npc_royal_guard'
  | 'npc_farmer'
  | 'npc_merchant_hooded'
  | 'npc_village_girl'
  | 'npc_gravekeeper';

export interface KnightDef {
  id: string;
  name: string;
  roleLabel: string;
  spriteKey: CharacterSpriteKey;
  heroClass: HeroClassId;
  hireCost: number;
  dmgMult: number;
  maxHpBase: number;
  description: string;
  perkText: string;
  accentColor: string;
}

export interface HiredKnightState {
  knightId: string;
  active: boolean;
  hp: number;
  maxHp?: number;
  downedTimer?: number;
  hitFlash?: number;
  x?: number;
  y?: number;
  kills?: number;
  veteranRank?: number; // 0..4 combat promotions earned by surviving & killing enemies
}

export type DungeonPropKind =
  | 'lore_tablet'
  | 'ground_paper'
  | 'healing_fountain'
  | 'sarcophagus'
  | 'candle_altar'
  | 'vault_gate';

export interface WorldInteractableProp {
  id: string;
  kind: DungeonPropKind;
  x: number;
  y: number;
  label: string;
  sublabel?: string;
  used: boolean;
  loreId?: string;
  tier?: 1 | 2 | 3 | 4;
}

export interface DungeonTrap {
  id: string;
  x: number;
  y: number;
  timer: number;
  period: number;
  active: boolean;
  dmg: number;
  cooldown: number;
}

export interface LoreEntry {
  id: string;
  dungeonId: string;
  title: string;
  chapterLabel: string;
  author: string;
  text: string;
  accentColor: string;
}

export interface WorldNPC {
  id: string;
  name: string;
  title: string;
  role: NPCRole;
  x: number;
  y: number;
  greeting: string;
  accentColor: string;
  settlementId?: string;
  kingdomId?: KingdomRealmId;
  dialogueId?: string;
  spriteKey?: CharacterSpriteKey;
  age?: number;
  factionLabel?: string;
  bio?: string;
  personality?: string;
  scheduleNote?: string;
  patrolPoints?: { x: number; y: number }[];
  patrolIdx?: number;
  patrolSpeed?: number;
  waitTimer?: number;
  facing?: number;
  // Chapter 34: Living Day/Night NPC Schedule
  dayPos?: { x: number; y: number };
  nightPos?: { x: number; y: number };
  dayPatrolPoints?: { x: number; y: number }[];
  nightPatrolPoints?: { x: number; y: number }[];
  dayActivity?: string;
  nightActivity?: string;
  dayGreeting?: string;
  nightGreeting?: string;
  shiftRole?: 'citizen' | 'merchant' | 'artisan' | 'farmer' | 'clergy' | 'day_guard' | 'night_watch';
  // Universal NPC Mortality & Wartime Self-Defense Combat
  hp?: number;
  maxHp?: number;
  dmg?: number;
  defense?: number;
  level?: number;
  attackTimer?: number;
  hitFlash?: number;
  provokedUntilSec?: number;
  isRangedNpc?: boolean;
}

export type WorldTimePhase = 'morning' | 'day' | 'dusk' | 'night';

export interface WorldClockInfo {
  day: number;
  dayNumber: number;
  hour: number;
  minute: number;
  timeText: string;
  phase: WorldTimePhase;
  phaseLabel: string;
  isNight: boolean;
  ambientTint: string;
  nightFactor: number; // 0 in bright day, up to 1 at midnight
}

export interface WorldBuilding {
  id: string;
  name: string;
  spriteKey:
    | 'hall'
    | 'forge'
    | 'apothecary'
    | 'shrine'
    | 'tower'
    | 'stall'
    | 'gate'
    | 'tavern'
    | 'townhall'
    | 'cottage_ruin'
    | 'watchtower_ruin'
    | 'chapel'
    | 'manor_ruin'
    | 'cave_portal'
    | 'bandit_camp'
    | 'castle_keep'
    | 'gothic_chapel'
    | 'grand_tavern'
    | 'grand_guildhall'
    | 'windmill'
    | 'grand_forge'
    | 'grand_apothecary'
    | 'gatehouse';
  x: number; // world center x
  y: number; // world center y
  w: number;
  h: number;
  collisionBox: { x: number; y: number; w: number; h: number };
  enterableDungeonId?: string;
  ownBuildingId?: OwnKingdomBuildingId;
  remoteOwnerPeerId?: string;
  remoteOwnerName?: string;
  remoteBuildingId?: OwnKingdomBuildingId;
  foreignRealmId?: KingdomRealmId;
  foreignBuildingKind?: ForeignBuildingKind;
  borderTerritoryId?: string;
  isShootingWatchtower?: boolean;
  towerOwnerId?: DiplomaticActorId | 'monsters';
  gateClosed?: boolean; // #49: Besieged city gate portcullis closed until breached (0 %)
  healthPct?: number; // 0..100 building integrity (#43)
  isRepairing?: boolean;
}

export type EnemyKind =
  | 'caterpillar'
  | 'wild_boar'
  | 'forest_stag'
  | 'forest_bear'
  | 'giant_bee'
  | 'river_crab'
  | 'stone_turtle'
  | 'moss_beetle'
  | 'glow_moth'
  | 'crystal_slime'
  | 'magma_scarab'
  | 'wolf'
  | 'goblin'
  | 'bandit'
  | 'venom_snake'
  | 'cultist'
  | 'ruin_ogre'
  | 'skeleton'
  | 'skeleton_archer'
  | 'wraith'
  | 'gargoyle'
  | 'spider'
  | 'cave_bat'
  | 'crystal_elemental'
  | 'lava_imp'
  | 'hellhound'
  | 'dark_knight'
  | 'dusk_lich'
  | 'ash_wyvern'
  | 'obsidian_sentinel'
  | 'blood_templar'
  | 'crimson_executioner'
  | 'ash_colossus'
  | 'dusk_inquisitor'
  | 'soul_reaper'
  | 'abyssal_knight'
  | 'void_seraph'
  | 'boss_treant'
  | 'boss_golem'
  | 'boss_malakor'
  | 'royal_guard'
  | 'sun_paladin'
  | 'royal_crossbowman'
  | 'boss_aurelius'
  | 'boss_aldemar';

export type EnemyTemperament = 'hostile' | 'neutral';
export type EntityAlignment = 'evil' | 'good' | 'neutral';

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  description?: string;
  temperament?: EnemyTemperament;
  alignment?: EntityAlignment;
  biome: BiomeId;
  isBoss: boolean;
  level: number;
  maxHp: number;
  dmg: number;
  defense: number;
  moveSpeed: number;
  attackRange: number;
  aggroRange: number;
  attackCooldown: number;
  xpReward: number;
  goldMin: number;
  goldMax: number;
  radius: number;
  drawSize: number;
  lootChance: number;
  guaranteedDropId?: string;
  attackChance?: number;
  blockChance?: number;
  onHitCondition?: { id: ActorConditionId; chance: number; durationSec: number };
  rangedAttack?: { range: number; speed: number; color: string; glowColor: string; burst?: number };
}

export interface EnemyEntity {
  id: string;
  kind: EnemyKind;
  name: string;
  temperament: EnemyTemperament;
  alignment?: EntityAlignment;
  kingdomId?: KingdomRealmId;
  expeditionId?: string; // Links on-screen soldier to a live WorldExpedition (#41/#53)
  isPlayerGarrison?: boolean; // Player's own kingdom defender during siege (#35/#36)
  isPlayerArmyUnit?: boolean; // Player's 200-soldier sovereign personal army (#44-#46)
  playerUnitTypeId?: PlayerArmyUnitId;
  playerSquadId?: ArmySquadId;
  isWallDefender?: boolean; // Foreign city defender positioned at walls/gate during siege (#49)
  isCaravanEscort?: boolean; // Guard escorting a physical WorldSupplyCaravan (#40/#51)
  caravanId?: string;
  isDarkAllyAid?: boolean; // Autonomous dark faction reinforcement e.g. Demonic Wolves (#48/#52)
  borderTerritoryId?: string; // Defender stationed at a physical WorldBorderTerritory
  deployedGarrisonId?: string; // Player-deployed field watchpost garrison stationed anywhere on the overworld
  isAlliedSiegeAid?: boolean; // Allied kingdom coalition soldier fighting alongside player in a siege/Century Battle
  isBetrayedFormerKnight?: boolean; // Former hired knight who turned hostile after player's treason
  isStaticCapitalGuard?: boolean; // Persistent kingdom guard tied to polity garrison pool
  isRulerBoss?: boolean; // Physical Kingdom King / Ruler Boss defending the stronghold keep
  fieldBattleId?: string; // Links on-screen soldier to an active WorldFieldBattle clash
  fieldBattleSide?: 'A' | 'B';
  factionBannerLabel?: string;
  provoked: boolean;
  wanderAngle?: number;
  wanderTimer?: number;
  isBoss: boolean;
  isChampion?: boolean;
  isFloorWarden?: boolean;
  level: number;
  x: number;
  y: number;
  syncTargetX?: number;
  syncTargetY?: number;
  lastHostSyncAt?: number;
  spawnX: number;
  spawnY: number;
  vx: number;
  vy: number;
  facing: number; // 1 right, -1 left
  hp: number;
  maxHp: number;
  dmg: number;
  /** Combat morale break: unit turns and flees in panic for routTimer seconds */
  moraleBroken?: boolean;
  routTimer?: number;
  /** Battlefield inspiration boost (+15% tempo) when commander/veteran scores a kill nearby */
  rallyTimer?: number;
  defense: number;
  xpReward?: number;
  attackChance?: number;
  blockChance?: number;
  activeConditions?: ActiveCondition[];
  moveSpeed: number;
  attackRange: number;
  aggroRange: number;
  attackCooldown: number;
  attackTimer: number;
  hitFlash: number;
  slowTimer: number;
  animTime: number;
  state: 'idle' | 'chase' | 'attack' | 'telegraph' | 'dead';
  telegraphTimer: number;
  telegraphMax: number;
  telegraphX: number;
  telegraphY: number;
  telegraphRadius: number;
  specialCooldown: number;
  phase: 1 | 2 | 3;
  respawnTimer: number;
  radius: number;
  drawSize: number;
  kills?: number;
  veteranRank?: number; // 0..4 combat veterancy earned by living soldiers in battle
}

export interface Projectile {
  id: string;
  fromPlayer: boolean;
  sourceFactionId?: KingdomRealmId | 'player_kingdom' | 'monsters';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  dmg: number;
  isCrit: boolean;
  isMagic: boolean;
  color: string;
  glowColor: string;
  life: number;
  maxLife: number;
  pierce: number;
  aoeRadius?: number;
  slowEnemy?: boolean;
  hitIds: Set<string>;
}

export interface SlashEffect {
  x: number;
  y: number;
  angle: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  isRing?: boolean;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface LootDrop {
  id: string;
  x: number;
  y: number;
  gold?: number;
  item?: InventoryItem;
  rarity: Rarity;
  label: string;
  age: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface QuestObjective {
  id: string;
  description: string;
  type: 'kill' | 'kill_boss' | 'collect' | 'discover' | 'craft' | 'lore';
  targetId: string; // enemyKind, biomeId, itemDefId, or 'any'
  required: number;
}

export interface QuestDef {
  id: string;
  title: string;
  chapter?: number;
  isMain: boolean;
  repeatable?: boolean;
  giverNpcId: string;
  description: string;
  objective: QuestObjective;
  rewardXp: number;
  rewardGold: number;
  rewardReputation: number;
  rewardFaction?: { id: FactionId; delta: number };
  rewardItemDefId?: string;
  prerequisiteQuestId?: string;
  stageLog?: string[];
}

export interface QuestState {
  status: 'locked' | 'available' | 'active' | 'ready' | 'completed';
  progress: number;
  stage?: number;
}

export interface CraftingRecipe {
  id: string;
  name: string;
  category: 'weapons' | 'armor' | 'potions' | 'magic' | 'base';
  outputItemId: string;
  outputQty: number;
  materials: { itemDefId: string; qty: number }[];
  goldCost: number;
  requiredForgeLevel: number;
  requiredAlchemyLevel?: number;
}

export interface BaseUpgrades {
  forge: number;     // 1..3 (+DMG & unlocks recipes)
  alchemy: number;   // 1..3 (+Regen & unlocks potions)
  watchtower: number;// 1..3 (+HP & +Defense)
  shrine: number;    // 1..3 (+Mana & +XP bonus)
}

export type OwnKingdomPlotId = 'meadow_vale' | 'river_crossing' | 'iron_highlands' | 'twilight_frontier';

export type OwnKingdomBuildingCategory = 'governance' | 'housing_food' | 'economy' | 'defense';

export type OwnKingdomBuildingId =
  | 'keep'
  | 'town_hall'
  | 'walls'
  | 'barracks'
  | 'watchtower_w'
  | 'watchtower_e'
  | 'forge'
  | 'tavern'
  | 'treasury'
  | 'dark_altar'
  | 'cottage'
  | 'farm'
  | 'granary'
  | 'lumbermill'
  | 'quarry'
  | 'gold_mine'
  | 'market'
  | 'alchemy_lab'
  | 'mage_tower'
  | 'shrine_light';

export interface PlacedKingdomBuilding {
  id: OwnKingdomBuildingId;
  gridX: number; // 0..8 on 9x7 kingdom parcel grid
  gridY: number; // 0..6 on 9x7 kingdom parcel grid
}

export type OwnKingdomGarrisonOrder = 'defend_walls' | 'protect_keep' | 'sally_forth';

export interface OwnKingdomState {
  owned: boolean;
  name: string;
  plotId?: OwnKingdomPlotId;
  buildings: OwnKingdomBuildingId[];
  buildingLevels?: Partial<Record<OwnKingdomBuildingId, number>>; // 1..5 upgrade levels per built structure
  placements?: PlacedKingdomBuilding[];
  buildingHealth?: Partial<Record<OwnKingdomBuildingId, number>>; // 0..100% integrity (#35/#36/#43)
  garrisonOrder?: OwnKingdomGarrisonOrder;
  autoRepairEnabled?: boolean;
  lastTaxCollectSec?: number;
  /** If an enemy kingdom breached & occupied the player's own castle/settlement */
  occupiedBy?: KingdomRealmId | null;
  /** Remaining enemy occupying garrison stationed in the player's kingdom */
  occupierTroops?: number;
}

export type KingdomRealmId =
  | 'lumeria'
  | 'svetlohrad'
  | 'vardonia'
  | 'iron_clans'
  | 'free_tribes'
  | 'underdeep_realm'
  | 'eldervar'
  | 'demon_wolves'
  | 'shadow_pact'
  | 'bone_dominion';

export type KingdomReputations = Record<KingdomRealmId, number>;

export type DiplomaticActorId = KingdomRealmId | 'player_kingdom';

export type VictoryPathId =
  | 'malakor_slain'
  | 'triumph_of_light'
  | 'reign_of_darkness'
  | 'all_kingdoms_conquered'
  | 'total_world_dominion';

export type DiplomaticTreatyType = 'peace' | 'truce' | 'trade' | 'alliance' | 'war';

export interface WorldPolityRuntime {
  id: KingdomRealmId;
  mainArmy: number;
  garrison: number;
  borderPatrols: number;
  scouts: number;
  reserves: number;
  treasuryGold: number;
  foodSupply: number; // 0..100%
  cityIntegrityPct: number; // 0..100% (#43)
  neutralityViolatedByPlayer?: boolean; // #38B: true if player attacked neutral faction
  playerHostileStrikes?: number; // Counts repeated attacks on neutral/dark factions
  controlledOutposts: number;
  /** If conquered & taken over by player or rival kingdom */
  conqueredBy?: DiplomaticActorId | null;
  /** Queued newly purchased soldiers waiting to physically spawn at barracks when nearby */
  pendingBarracksSpawns?: number;
  /** Total soldiers purchased with treasury gold over campaign */
  totalPurchasedSoldiers?: number;
  /** Last playTimeSec when this kingdom purchased a soldier at barracks */
  lastRecruitPurchaseSec?: number;
  /** 0..100 war exhaustion from casualties, bankruptcy, food shortage, and lost border territories */
  warExhaustionPct?: number;
  /** Last macro cycle net treasury income (gross taxes + trade - army upkeep) */
  lastNetIncome?: number;
  /** Live civilian & townsfolk population driving taxes, growth & manpower */
  population?: number;
  /** Maximum sustainable population for this kingdom */
  maxPopulation?: number;
}

export type WorldExpeditionGoal =
  | 'clear_monsters'
  | 'border_patrol'
  | 'raid_kingdom'
  | 'aid_ally'
  | 'attack_player_kingdom'
  | 'defend_player_kingdom'
  | 'raid_player_territory'
  | 'retake_player_city';

export interface WorldExpedition {
  id: string;
  ownerId: KingdomRealmId;
  targetRealmId?: DiplomaticActorId | 'monsters';
  targetTerritoryId?: string;
  goal: WorldExpeditionGoal;
  label: string;
  commanderName: string;
  troops: number;
  initialTroops: number;
  unitTier: number; // 1..5
  fromTx: number;
  fromTy: number;
  toTx: number;
  toTy: number;
  currentTx: number;
  currentTy: number;
  progress: number; // 0..1 outbound, returns when status === 'returning'
  status: 'marching' | 'engaging' | 'returning';
  createdAtPlaySec: number;
  /** 0..100 live army supply level (drains faster in winter or when home realm is starving; causes attrition at 0%) */
  supplyPct?: number;
}

export type WorldNewsCategory = 'battle' | 'diplomacy' | 'siege' | 'economy' | 'monsters';

export interface WorldNewsEntry {
  id: string;
  category: WorldNewsCategory;
  headline: string;
  detail: string;
  worldDay: number;
  timeText: string;
  playTimeSec: number;
  involvedRealms: DiplomaticActorId[];
}

export interface ActivePlayerSiegeState {
  id: string;
  attackerId: KingdomRealmId;
  commanderName: string;
  initialAttackers: number;
  remainingAttackers: number;
  remainingDefenders: number;
  initialDefenders: number;
  darkAllyFactionId?: KingdomRealmId;
  darkAllyWarriorsRemaining?: number;
  phase: 'approaching' | 'active';
  arrivalCountdownSec: number; // seconds until attackers reach kingdom walls
  startedAtPlaySec: number;
}

export interface WorldPoliticsState {
  initialized: boolean;
  lastSimPlaySec: number;
  /** Symmetric key `${a}__${b}` sorted alphabetically -> -100..+100 diplomatic relation (#39.3) */
  relations: Record<string, number>;
  /** Symmetric key `${a}__${b}` sorted alphabetically -> active treaty */
  treaties: Record<string, DiplomaticTreatyType>;
  /** Live military & economic state of all 8 world polities */
  polities: Record<KingdomRealmId, WorldPolityRuntime>;
  /** Moving patrols & military expeditions on the 2000×2000 overworld */
  expeditions: WorldExpedition[];
  /** Authentic world news / military dispatches generated by real world events (#42C) */
  news: WorldNewsEntry[];
  /** Active incoming or ongoing siege on the player's own kingdom (#35/#36/#52) */
  activePlayerSiege: ActivePlayerSiegeState | null;
  /** Short-term combat provocation expiry (world playTimeSec) per faction — separated from long-term reputation (#38C) */
  shortTermAggroUntilSec?: Partial<Record<KingdomRealmId, number>>;
  /** Strategic building health & repair state across all foreign capitals/settlements (#43) */
  foreignBuildings?: Record<string, ForeignCityBuildingState>;
  /** Active siege led by player/allies against a foreign city directly on the overworld (#49) */
  activeForeignSiege?: ActiveForeignCitySiegeState | null;
  /** Cities occupied, annexed, sacked, or granted autonomy by the player (#49 & #51) */
  occupiedCities?: Partial<Record<KingdomRealmId, OccupiedCityState>>;
  /** Physical military & trade supply caravans moving between cities (#40, #47, #51) */
  caravans?: WorldSupplyCaravan[];
  /** Physical conquerable frontier territories, border villages, watchtowers & garrisons */
  borderTerritories?: WorldBorderTerritory[];
  /** Live ongoing multi-unit field battles on the 2000×2000 overworld where player can intervene */
  fieldBattles?: WorldFieldBattle[];
  /** Custom player-deployed field guard posts stationed anywhere on the overworld map */
  deployedFieldGarrisons?: DeployedFieldGarrison[];
  /** PlayTimeSec timestamp of last periodic empire tax payout */
  lastTaxPayoutPlaySec?: number;
  /** Cumulative gold earned by player from kingdom & territory taxes */
  totalEmpireTaxesEarned?: number;
  /** Exhausted enemy kingdoms offering peace + gold reparations to the player */
  pendingPeaceOffers?: PendingPeaceOffer[];
  /** Defeated/crushed enemy kingdoms formally offering unconditional surrender / vassalage */
  pendingSurrenderOffers?: PendingSurrenderOffer[];
  /** Last playTimeSec when an AI raid/counter-siege was launched against a player village or conquered city */
  lastPlayerHoldingRaidSec?: number;
  /** Last playTimeSec when a new world field battle began (realistic non-spammy cadence) */
  lastFieldBattleSpawnPlaySec?: number;
  /** Last playTimeSec when occupied city mined resources were auto-collected into player inventory */
  lastAutoCityCollectPlaySec?: number;
  /** Active espionage intelligence reports giving tactical insight + damage bonus against target realm */
  spyReports?: Partial<Record<KingdomRealmId, KingdomSpyReport>>;
  /** Per-realm espionage cooldown timestamp (playTimeSec) */
  lastSpyActionPlaySec?: Partial<Record<KingdomRealmId, number>>;
  /** Per-realm ultimatum cooldown timestamp (playTimeSec) */
  lastUltimatumPlaySec?: Partial<Record<KingdomRealmId, number>>;
  /** Active dynamic ruler dilemma awaiting player's decision */
  pendingKingdomEvent?: PendingKingdomEvent | null;
  /** Last playTimeSec when a kingdom ruler dilemma spawned */
  lastKingdomEventPlaySec?: number;
}

export type WorldSeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export interface KingdomSpyReport {
  realmId: KingdomRealmId;
  createdAtPlaySec: number;
  expiresAtPlaySec: number;
  summary: string;
  activeWarPlan: string;
  bonusDmgPct: number;
  sabotageNote?: string;
}

export interface KingdomEventChoice {
  id: string;
  label: string;
  preview: string;
  tone: 'gold' | 'emerald' | 'rose' | 'sky';
}

export interface PendingKingdomEvent {
  id: string;
  kind:
    | 'trade_caravan'
    | 'border_famine'
    | 'mercenary_veterans'
    | 'gold_vein'
    | 'foreign_envoy'
    | 'enemy_deserters';
  title: string;
  description: string;
  relatedRealmId?: KingdomRealmId;
  createdAtPlaySec: number;
  choices: KingdomEventChoice[];
}

export interface PendingPeaceOffer {
  realmId: KingdomRealmId;
  offeredGold: number;
  createdAtPlaySec: number;
  reason: string;
}

export interface PendingSurrenderOffer {
  realmId: KingdomRealmId;
  offeredGold: number;
  createdAtPlaySec: number;
  reason: string;
  remainingTroops: number;
  population: number;
}

export interface DeployedFieldGarrison {
  id: string;
  name: string;
  tx: number;
  ty: number;
  soldiers: number;
  createdAtDay: number;
}

export interface WorldFieldBattle {
  id: string;
  title: string;
  locationLabel: string;
  tx: number;
  ty: number;
  sideAId: KingdomRealmId;
  sideATroops: number;
  sideAInitial: number;
  sideBId: KingdomRealmId | 'monsters';
  sideBTroops: number;
  sideBInitial: number;
  isCenturyBattle?: boolean;
  alliedReinforcementsCalled?: boolean;
  territoryId?: string;
  startedAtPlaySec: number;
  lastSkirmishPlaySec: number;
  playerHelpedSide?: KingdomRealmId;
  playerKillsInBattle?: number;
}

export type BorderTerritoryStructureKind =
  | 'claimed_post'
  | 'border_village'
  | 'watchtower'
  | 'fortified_garrison';

export interface WorldBorderTerritory {
  id: string;
  name: string;
  homeRealmId: KingdomRealmId;
  ownerId: DiplomaticActorId | 'monsters';
  monsterLairKind?: 'undead' | 'beasts' | 'demons' | 'goblins';
  monsterBossName?: string;
  tx: number;
  ty: number;
  radiusTiles: number;
  structure: BorderTerritoryStructureKind;
  structureHpPct: number; // 0..100
  garrisonCount: number;
  maxGarrison: number;
  dailyTaxGold: number;
  dailyFoodYield: number;
  description: string;
}

export type ForeignBuildingKind = 'gate' | 'walls' | 'barracks' | 'forge' | 'warehouse' | 'palace';

export interface ForeignCityBuildingState {
  buildingId: string;
  realmId: KingdomRealmId;
  kind: ForeignBuildingKind;
  name: string;
  healthPct: number; // 0..100
  isRepairing: boolean;
}

export type CityOccupationMode =
  | 'takeover_kingdom'
  | 'military_occupation'
  | 'seize_supplies'
  | 'takeover_shops'
  | 'repair_city'
  | 'annex_to_kingdom'
  | 'local_autonomy'
  | 'sack_city';

export type CityBuildingKind = 'quarry' | 'gold_mine' | 'lumbermill' | 'market' | 'barracks' | 'walls';

export interface OccupiedCityResourceVault {
  gold: number;
  stone: number;
  wood: number;
  iron: number;
  goldOre: number;
}

export type CityGovernorId = 'direct_king' | 'marshal' | 'treasurer' | 'steward';

export interface WorldMonumentRecord {
  id: string;
  kind: 'fallen_king' | 'grand_unification';
  worldIndex: number;
  tx: number;
  ty: number;
  title: string;
  subtitle: string;
  inscription: string;
  createdAtDay: number;
  realmId?: KingdomRealmId;
  dungeonId?: string;
  dungeonFloor?: number;
}

export interface OccupiedCityState {
  realmId: KingdomRealmId;
  cityName: string;
  mode: CityOccupationMode;
  garrisonAssigned: number;
  requiredGarrison: number;
  unrestPct: number; // 0..100 -> at 100 triggers rebellion (#49 & #51)
  prosperityPct: number; // 0..100
  refugeesDisplaced: number;
  dailyTaxYield: number;
  occupiedAtDay: number;
  /** Upgradeable city production & fortification buildings (Lv. 0 = not built, Lv. 1..5) */
  cityBuildings?: Partial<Record<CityBuildingKind, number>>;
  /** Accumulated passive gold & mined materials waiting to be collected */
  storedResources?: OccupiedCityResourceVault;
  /** Player-selected tax policy for this conquered city */
  taxPolicy?: 'low' | 'normal' | 'high';
  /** Player-controlled exact garrison count stationed in this conquered city */
  customGarrison?: number;
  /** Current civilian population of this conquered city */
  population?: number;
  /** Appointed ruler/governor managing this conquered kingdom (direct king or 1 of 3 regents) */
  governorId?: CityGovernorId;
  /** True once governed continuously for >= 20 in-game days — permanently immune to strikes & rebellions */
  rebellionImmune?: boolean;
}

export interface ActiveForeignCitySiegeState {
  id: string;
  realmId: KingdomRealmId;
  cityName: string;
  phase: 'walls' | 'streets' | 'conquered_pending_choice';
  initialDefenders: number;
  defendersRemaining: number;
  reinforcementsCalled: boolean;
  startedAtPlaySec: number;
  rulerSpawned?: boolean;
  rulerSlain?: boolean;
  rulerName?: string;
  isGreatSiege?: boolean;
  alliedReinforcements?: number;
  alliedRealmsJoined?: KingdomRealmId[];
}

export interface WorldSupplyCaravan {
  id: string;
  ownerId: DiplomaticActorId;
  targetId: DiplomaticActorId;
  label: string;
  fromTx: number;
  fromTy: number;
  toTx: number;
  toTy: number;
  currentTx: number;
  currentTy: number;
  progress: number; // 0..1
  goldCargo: number;
  foodCargo: number;
  escortTroops: number;
  hp: number;
  maxHp: number;
}

export type PlayerArmyUnitId =
  | 'novice'
  | 'town_guard'
  | 'seasoned_warrior'
  | 'veteran'
  | 'elite_knight'
  | 'archer'
  | 'crossbowman'
  | 'spearman'
  | 'heavy_knight'
  | 'battle_mage'
  | 'field_healer'
  | 'scout'
  | 'siege_specialist'
  | 'skeleton_warrior'
  | 'undead_warden'
  | 'demonic_warrior'
  | 'dark_archer'
  | 'cursed_knight'
  | 'dark_mage';

export type ArmyPostAssignment =
  | 'castle_defense'
  | 'border_patrols'
  | 'village_guard'
  | 'caravan_guard'
  | 'reserve'
  | 'personal_army';

export type ArmySquadId = 'warriors' | 'ranged' | 'heavy' | 'special';

export type ArmySquadCommand =
  | 'follow_me'
  | 'hold_position'
  | 'defend_area'
  | 'attack_target'
  | 'escort_npc'
  | 'return_to_base'
  | 'retreat'
  | 'protect_caravan';

export interface PlayerSovereignArmyState {
  /** Total owned soldiers by unit type (max sum <= 200 based on kingdom development #44) */
  countsByUnit: Partial<Record<PlayerArmyUnitId, number>>;
  /** Strategic post allocation across the 6 kingdom duties (sum === total soldiers #44) */
  postAllocations: Record<ArmyPostAssignment, number>;
  /** Per-squad tactical command for the 4 combat squads in personal_army (#46) */
  squadCommands: Record<ArmySquadId, ArmySquadCommand>;
  /** Saved world coordinates for hold_position / defend_area per squad */
  squadAnchors?: Partial<Record<ArmySquadId, { x: number; y: number }>>;
  /** Army morale 0..100 (#47) */
  morale: number;
  /** Stored military food rations in royal warehouse / supply wagons (#47) */
  foodStock: number;
  /** Stored dark essence / mana crystals for undead & demonic units that do not eat food (#45 & #47) */
  darkEssenceStock: number;
  /** Last world day number when daily wages & food were processed */
  lastUpkeepWorldDay: number;
  /** Historical permanent losses & desertions (#46 & #47) */
  totalBattleCasualties: number;
  totalDeserters: number;
  /** True once the initial mortal 3-soldier personal retinue has been granted */
  starterRetinueGranted?: boolean;
}

export type EvilArmyOrder = 'follow' | 'aggressive' | 'hold' | 'defend_kingdom';

export interface EvilArmyUnitState {
  id: string;
  kind: EnemyKind;
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  dmg: number;
  active: boolean;
  veteranRank?: number; // 0..3 blood promotion stars
  kills?: number;
  upkeepGold?: number;
  holdX?: number;
  holdY?: number;
  x?: number;
  y?: number;
  facing?: number;
  attackTimer?: number;
  hitFlash?: number;
  downedTimer?: number;
}

export interface FallenRealmRecord {
  realmId: KingdomRealmId;
  kingName: string;
  slainAtPlaySec: number;
  slainDay: number;
  slainDefendersCount: number;
  treasuryPlundered?: boolean;
  lastTributeSec?: number;
}

export type WorldChronicleCategory = 'kingdom' | 'diplomacy' | 'dark_path' | 'regicide' | 'conquest';

export interface WorldChronicleEntry {
  id: string;
  category: WorldChronicleCategory;
  title: string;
  detail: string;
  playTimeSec: number;
  worldDay: number;
}

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'auto';
export type MaxFpsOption = 30 | 45 | 60 | 90 | 120;
export type LightingQuality = 'off' | 'low' | 'high';
export type BossVisualMode = 'full' | 'simplified';
export type TouchControlsMode = 'auto' | 'always' | 'hidden';

export type GatheringToolKind = 'axe' | 'pickaxe' | 'sickle' | 'chisel';
export type GatheringToolsState = Record<GatheringToolKind, number>;

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  maxFps: MaxFpsOption;
  powerSaver: boolean;
  lightingQuality: LightingQuality;
  bossVisualEffects: BossVisualMode;
  soundEnabled: boolean;
  touchControls: TouchControlsMode;
  showDamageNumbers: boolean;
  enableParticles?: boolean;
  enableLighting?: boolean;
  enableAnimations?: boolean;
  enableShadows?: boolean;
  reducedFoliage?: boolean;
  weatherEffects?: boolean;
  enableEnvironmentAnimations?: boolean;
  enableSpellEffects?: boolean;
  enableHitEffects?: boolean;
  enableVegetationSway?: boolean;
  simplifiedEnemyAnims?: boolean;
  screenShake?: boolean;
}

export interface PlayerState {
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number; // 1 right, -1 left
  aimAngle: number;
  level: number;
  xp: number;
  gold: number;
  reputation: number;
  hp: number;
  mana: number;
  activeClass: HeroClassId;
  classes: Record<HeroClassId, ClassProgress>;
  inventory: InventoryItem[];
  discoveredBiomes: BiomeId[];
  discoveredSettlementIds?: string[];
  discoveredDungeonIds?: string[];
  clearedDungeonIds?: string[];
  discoveredLoreIds?: string[];
  atlasUnlocked?: boolean;
  ownKingdom?: OwnKingdomState;
  karma?: number; // -100 to +100 personal moral alignment
  kingdomReputations?: KingdomReputations; // Separate -100 to +100 diplomatic reputation per kingdom/faction
  conqueredGoodKingdom?: boolean; // true once Level 120 High King Aurelius IV is slain
  evilArmy?: EvilArmyUnitState[]; // Dark soldiers hired at Karma -100
  evilArmyOrder?: EvilArmyOrder; // Tactical command for active Dark Army units
  evilArmyLastUpkeepSec?: number; // Epoch seconds of last upkeep payment
  evilArmyFuryUntilSec?: number; // Epoch seconds until which Dark Legion Fury (+20% DMG) is active
  completedDarkContractIds?: string[]; // Completed Dark Path contracts
  darkRitualsPerformed?: number; // Total blood/void rituals performed
  fallenRealms?: Partial<Record<KingdomRealmId, FallenRealmRecord>>; // Permanent king-death state per kingdom
  permanentlySlainEnemyIds?: string[]; // Defenders slain in kingless kingdoms who NEVER respawn
  worldChronicle?: WorldChronicleEntry[]; // Persistent historical chronicle of player's world actions
  worldPolitics?: WorldPoliticsState; // Autonomous Living World, Politics, Armies & Sieges (#35-#42, #48, #53)
  worldPoliticsByWorld?: Partial<Record<number, WorldPoliticsState>>; // Per-world saved politics state across realms 0/1/2
  conqueredWorldIndices?: number[]; // Worlds where ALL foreign kingdoms have been conquered
  worldMonuments?: WorldMonumentRecord[]; // Fallen king memorials & grand Světlohrad unification monuments
  sovereignArmy?: PlayerSovereignArmyState; // Up to 200-soldier Player Army, 6 posts, 4 squads & logistics (#44-#47)
  slainCivilianNpcIds?: string[]; // Non-respawning civilians killed during wartime (#49 & #50)
  harvestedPropIds?: string[]; // Permanent rare deposits depleted via Level 40+ Master of Resources
  regrowingProps?: Record<string, number>; // Renewable props (trees/rocks/herbs) -> epochSec when regrown
  gatheringTools?: GatheringToolsState; // Tiers 1..4 for axe, pickaxe, sickle, crystal chisel
  completedBounties?: number;
  worldIndex?: number;
  visitedWorlds?: number[];
  hiredKnights?: HiredKnightState[];
  homeSettlementId?: string;
  statPoints?: number;
  allocatedStats?: AllocatedStats;
  universalSkillPoints?: number;
  universalSkills?: Partial<Record<UniversalSkillId, number>>;
  activeConditions?: ActiveCondition[];
  factions?: Partial<Record<FactionId, number>>;
  killCountsByKind?: Record<string, number>;
  baseUpgrades: BaseUpgrades;
  quests: Record<string, QuestState>;
  defeatedBosses: EnemyKind[];
  unlockedVictoryIds?: VictoryPathId[];
  lastVictoryId?: VictoryPathId;
  introTutorialCompleted?: boolean;
  level40UnlockShown?: boolean;
  killsTotal: number;
  playTimeSec: number;
  quickPotionSlotDefId: string;
  // Transient combat state
  attackTimer: number;
  skill1Cd: number;
  skill2Cd: number;
  dodgeTimer: number;
  hitFlash: number;
  animTime: number;
  animState: 'idle' | 'walk' | 'attack' | 'cast' | 'hurt' | 'dead';
  animActionTimer: number;
  buffDmgTimer: number;
  buffDefTimer: number;
  buffSpdTimer: number;
}

export type RemotePeerDiplomacy = 'ally' | 'war';

export interface RemotePeerKingdomState {
  peerId: string;
  ownerName: string;
  name: string;
  plotId: OwnKingdomPlotId;
  tx: number;
  ty: number;
  buildings: OwnKingdomBuildingId[];
  buildingHealth: Partial<Record<OwnKingdomBuildingId, number>>;
  placements?: { id: OwnKingdomBuildingId; gridX: number; gridY: number }[];
  garrisonCount: number;
  level: number;
  karma: number;
  updatedAt: number;
}

export interface RemotePeerState {
  peerId: string;
  name: string;
  heroClass: HeroClassId;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  targetX?: number;
  targetY?: number;
  facing: number;
  hp: number;
  maxHp: number;
  level: number;
  animState: 'idle' | 'walk' | 'attack' | 'cast';
  attackTimer: number;
  worldIndex?: number;
  latencyMs?: number;
  diplomacy?: RemotePeerDiplomacy;
  kingdom?: RemotePeerKingdomState;
  isSimulated: boolean;
  transport?: 'ws' | 'relay' | 'p2p' | 'bt' | 'local' | 'sim';
}

export interface SaveSlotData {
  slotIndex: number;
  savedAt: string;
  version: number;
  player: Omit<
    PlayerState,
    'vx' | 'vy' | 'attackTimer' | 'skill1Cd' | 'skill2Cd' | 'dodgeTimer' | 'hitFlash' | 'animTime' | 'animState' | 'animActionTimer'
  >;
  openedChestIds: string[];
}

export type GameScreen = 'TITLE' | 'PLAYING' | 'VICTORY' | 'GAME_OVER';
