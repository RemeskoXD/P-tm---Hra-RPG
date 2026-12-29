import React, { useMemo, useState } from 'react';
import { X, BookOpen, Skull, MapPin, Package, Palette, Search, ScrollText, Lock } from 'lucide-react';
import { GENERATED_ASSETS } from '../game/assets';
import { BIOME_META, ENEMY_DEFS, ITEMS, LOOT_RARITY_TABLES, LORE_ENTRIES, RARITY_META } from '../game/data';
import { EnemyKind, ItemCategory, PlayerState, Rarity } from '../game/types';
import { DUNGEONS, SETTLEMENTS } from '../game/worldGen';
import { OVERWORLD_ENCOUNTERS } from '../game/worldEncounters';
import { PixelIcon } from './PixelIcon';

interface AssetCodexModalProps {
  player?: PlayerState;
  initialTab?: 'handbook' | 'bestiary' | 'lore' | 'world' | 'items' | 'assets';
  onClose: () => void;
}

const ASSET_SHEETS = [
  {
    id: 'heroes',
    title: '01. Hlavní postavy & Třídy (Sprite Sheet)',
    specs: '32 × 32 px · 3 třídy × 9 animačních snímků (chůze, útok, sesílání, zásah, smrt)',
    desc: 'Bojovník v plátové zbroji s mečem a štítem, Mág v temném plášti s magickou holí a Lukostřelec v lesní kápi s dlouhým lukem. V enginu oříznuto s průhledným pozadím.',
    src: GENERATED_ASSETS.heroClasses,
  },
  {
    id: 'enemies',
    title: '02. Nepřátelé, Zvířata & Bossové',
    specs: '32 × 32 px běžní nepřátelé · 48 × 48 až 64 × 64 px bossové',
    desc: 'Horní řada: Stínový vlk, Lesní goblin, Kostlivý bojovník, Jeskynní pavouk a Prokletý rytíř. Dolní řada: 3 hlavní bossové — Prokletý Ent, Obsidiánový Golem a závěrečný boss Pán zla Malakor.',
    src: GENERATED_ASSETS.enemiesBosses,
  },
  {
    id: 'biomes',
    title: '03. Prostředí & 5 Biomů (Dlaždice 32 × 32 px)',
    specs: '12 × 5 atlas dlaždic · Útočiště, Hvozd, Ruiny, Křišťálové jeskyně, Citadela Přítmí',
    desc: 'Dlaždice dlažby, lesních cest, stromů, mechem porostlých ruin, zářících krystalů i obsidiánové citadely s lávovými trhlinami a hořícími koši.',
    src: GENERATED_ASSETS.biomesTileset,
  },
  {
    id: 'icons',
    title: '04. Zbraně, Zbroj, Suroviny & UI Ikony',
    specs: '6 × 6 mřížka (36 unikátních pixelartových ikon) · Všechny vzácnosti',
    desc: 'Meče, legendární ohnivý meč, sekery, luky, kuše, hole, přilby, zbroje, prsteny, amulety, lektvary, železo, krystaly, byliny, dřevo, truhly a klíč k Citadele.',
    src: GENERATED_ASSETS.weaponsArmorIcons,
  },
  {
    id: 'buildings',
    title: '05. Budovy, Vesnice & Brána Citadely',
    specs: 'Top-down architektura · Útočiště a vstup do Citadely Přítmí',
    desc: 'Síň Útočiště (základna), Kovárna s výhní, Alchymistická dílna, Svatyně tříd, Strážní věž, Kupecký stánek a obsidiánová Brána Citadely.',
    src: GENERATED_ASSETS.buildingsVillage,
  },
  {
    id: 'keyart',
    title: '06. Hlavní výtvarný koncept světa Přítmí',
    specs: '16-bit temná fantasy paleta · Atmosférické osvětlení pod krvavým měsícem',
    desc: 'Úvodní klíčová ilustrace definující jednotnou barevnou paletu celé hry: půlnoční modř, chladná břidlice, teplé světlo luceren a karmínová záře Pána zla.',
    src: GENERATED_ASSETS.titleKeyArt,
  },
  {
    id: 'trees',
    title: '07. Stromy & Lesní vegetace (Y-sorted)',
    specs: '4 × 2 mřížka · Více-dlaždicové stromy s průhledným pozadím a pohybem větru',
    desc: 'Vzrostlý jehličnan, mohutný prastarý dub, temná bříza, prokletý mrtvý strom, hustý ostružinový keř, svítící lesní houby, dutý mechový kmen a kameny s jetelovými květy.',
    src: GENERATED_ASSETS.treesFoliage,
  },
  {
    id: 'props',
    title: '08. Rekvizity & Orientační body světa',
    specs: '4 × 2 mřížka · Lucerny, studna, ohniště, obelisk, oblouk ruin, krystaly, sudy a koše',
    desc: 'Kovářské a vesnické lucerny, šindelová studna na náměstí, praskající ohniště, runový obelisk, zřícený kamenný oblouk, obří arkánní krystaly, dřevěné bedny a hořící obsidiánové pochodně Citadely.',
    src: GENERATED_ASSETS.worldProps,
  },
  {
    id: 'terrain',
    title: '09. Bezešvé textury terénu (4 × 2 atlas)',
    specs: 'Variabilní pod-dlaždicové vzorkování bez opakujících se hran',
    desc: 'Louka s travními trsy, mechový les s jehličím, vesnická dlažba, polní cesta, popraskané kameny ruin, břidlicové podloží jeskyní, obsidiánové dlaždice a hluboká tekoucí řeka.',
    src: GENERATED_ASSETS.terrainDetails,
  },
  {
    id: 'dungeonWalls',
    title: '10. Zdi dungeonů (3/4 hloubkové fasády)',
    specs: '4 × 2 atlas · Vrchní koruny + svislé přední stěny pro 4 biomy dungeonů',
    desc: 'Ručně kreslené 3/4 kamenné, lesní, křišťálové a obsidiánové stěny s vrženým stínem a plastickým zdivem pro skutečný dojem podzemí.',
    src: GENERATED_ASSETS.dungeonWalls,
  },
  {
    id: 'dungeonFloors',
    title: '11. Podlahy dungeonů, koberce & dřevo',
    specs: '4 × 2 atlas · Koberce se zlatým lemem, dubové fošny, žula i láva',
    desc: 'Ozdobné chodbové koberce vedoucí k trůnům bossů, teplá dřevěná podlaha v hostincích, popraskaná krypta, břidlicové jeskyně i magmatické trhliny.',
    src: GENERATED_ASSETS.dungeonFloors,
  },
  {
    id: 'dungeonProps',
    title: '12. Interaktivní objekty dungeonů',
    specs: '4 × 2 průhledný atlas · Truhly, fontána, obelisk, sarkofág, pasti',
    desc: 'Zavřené a otevřené okované truhly, svítící runový obelisk Kroniky, smaragdová léčivá fontána, prokletý sarkofág, podlahová bodcová past, oltář se svíčkami a brána pokladnice.',
    src: GENERATED_ASSETS.dungeonProps,
  },
  {
    id: 'terrainHd',
    title: '13. HD terén nadzemního světa',
    specs: '4 × 2 detailní atlas · Rozkvetlá louka, kapradí, cesty i vodní vlny',
    desc: 'Vylepšené 16-bit textury venkovní krajiny pro plynulý průzkum obrovské mapy 2000 × 2000 dlaždic.',
    src: GENERATED_ASSETS.terrainHd,
  },
  {
    id: 'mountainStairs',
    title: '14. Hory, hradby & schodiště',
    specs: '4 × 4 atlas · Skalní štíty, hradní cimbuří, kamenné a sklepní schody',
    desc: 'Alpské horské masivy s čelní 3/4 stěnou, mechová i osvětlená sklepní schodiště, městské hradby Útočiště, vstupy do jeskyní a sopečné vrcholy dalších světů.',
    src: GENERATED_ASSETS.mountainStairs,
  },
  {
    id: 'abandonedBuildings',
    title: '15. Opuštěné budovy & jeskyně',
    specs: 'Vstupovatelné budovy, hospoda, radnice, strážní věž, kaple i doupě',
    desc: 'Vstupovatelný hostinec a radnice s Cechem rytířů přímo v Útočišti, plus opuštěné chalupy, zbořené sídlo, prokletá kaple, banditský tábor a horské jeskyně s mini-bossy.',
    src: GENERATED_ASSETS.abandonedBuildings,
  },
  {
    id: 'interiorsAtlas',
    title: '16. Interiéry & nábytek',
    specs: 'Podlahy knihovny, dubové fošny, sklep + bar, knihovna, krb, postel',
    desc: 'Teplé dřevěné podlahy, arkánní knihovna, praskající krb, šenkovní pult, postel s nebesy a vlhké sklepení pro všechny vstupovatelné budovy ve světě.',
    src: GENERATED_ASSETS.interiorsAtlas,
  },
  {
    id: 'knightsVillagers',
    title: '17. Rytíři & vesničané (4 × 2)',
    specs: '4 najímatelní rytíři + 4 pohybliví vesničané a poustevníci',
    desc: 'Sir Aldous (Železný rytíř), Sestra Elena (Paladin), Hraničář Bronek a Mág Orion bojující po boku hráče. Vesničané, strážní i poustevníci mimo město.',
    src: GENERATED_ASSETS.knightsVillagers,
  },
  {
    id: 'opItems',
    title: '18. Legendární OP předměty (4 × 4)',
    specs: '16 unikátních ikon mýtické výbavy a relikvií',
    desc: 'Bleskový velkomeč, čepel krvavého měsíce, fénixova hůl, zbroj titánů, koruna králů, relikvie portálu a další vzácná kořist z truhlic a mini-bossů.',
    src: GENERATED_ASSETS.opItems,
  },
  {
    id: 'lushTrees',
    title: '19. Více-velikostní stromy & pařezy (4 × 2)',
    specs: '8 druhů stromů, sazenic, dutých pařezů a mechových klád',
    desc: 'Obří prastarý dub, vysoký listnáč, mladá sazenice, úzký smrk, podzimní bříza, mrtvý strom, dutý pařez a padlá kláda s kapradím.',
    src: GENERATED_ASSETS.lushTrees,
  },
  {
    id: 'farmDetails',
    title: '20. Venkov, sláma & hřbitov (4 × 2)',
    specs: '8 vesnických a farmářských detailů',
    desc: 'Velká kupka slámy, seno s vidlemi, strašák s dýní, záhon dýní, naštípané dříví, sudy, náhrobní kámen a litinová lucerna.',
    src: GENERATED_ASSETS.farmDetails,
  },
  {
    id: 'groundFlora',
    title: '21. Luční kvítí, kapradí & kameny (4 × 2)',
    specs: '8 mikro-detailů krajiny podle biomu',
    desc: 'Kapradí, kvetoucí keř, modré i žluté luční kvítí, rudé růže, mechové balvany, oblázky a skalní věž.',
    src: GENERATED_ASSETS.groundFlora,
  },
  {
    id: 'lushTerrain',
    title: '22. Detailní terén krajiny (4 × 2)',
    specs: '8 bezešvých textur luk, cest, dlažby, polí a útesů',
    desc: 'Svěží louka s jetelem, stinný lesní mech, štěrková cesta, modrošedá městská dlažba, zorané pole, rozpraskané ruiny, strmý skalní útes a hřbitovní kámen.',
    src: GENERATED_ASSETS.lushTerrain,
  },
  {
    id: 'grandCastle',
    title: '23. Hrad, kaple, hostinec & cech (2 × 2)',
    specs: '4 velké dominantní stavby Útočiště v detailním RPG Maker stylu',
    desc: 'Mohutná kamenná tvrz se lvími prapory, gotická kaple se zvonicí a vitráží, hrázděný hostinec a reprezentativní cechovní radnice se znaky.',
    src: GENERATED_ASSETS.grandCastle,
  },
  {
    id: 'villageBuildingsExtra',
    title: '24. Mlýn, kovárna, apatyka & brána (2 × 2)',
    specs: '4 řemeslné a obranné stavby pro města i farmy',
    desc: 'Kamenný větrný mlýn s plachtami, otevřená kovárna s žhnoucí výhní, mechová apatyka s lektvary a opevněná kamenná brána s mříží a pochodněmi.',
    src: GENERATED_ASSETS.villageBuildingsExtra,
  },
  {
    id: 'fencesWalls',
    title: '25. Ploty, zdi, most, kašna & prádlo (4 × 2)',
    specs: '8 ohraničujících struktur a vesnických detailů',
    desc: 'Kovaný hřbitovní plot, rohový pilíř s lucernou, dřevěný plot a brána k farmě, hradní cimbuří, obloukový dřevěný most, zdobená kamenná kašna a šňůra s prádlem.',
    src: GENERATED_ASSETS.fencesWalls,
  },
  {
    id: 'mountainBiomePack',
    title: '26. Hory, útesy, jeskyně & schody (4 × 2)',
    specs: 'Alpské štíty, sopečné útesy, jeskynní tunel a schodiště',
    desc: 'Travnaté útesy se skalními stěnami, temný klenutý vstup do jeskyně, zasněžený alpský štít, sopečný čedič s lávou, mechové kamenné schody a dřevěná horská rampa.',
    src: GENERATED_ASSETS.mountainBiomePack,
  },
  {
    id: 'worldCharactersExtra',
    title: '27. Živí obyvatelé světa (4 × 2)',
    specs: '8 nových postav NPC pro město, farmu i hřbitov',
    desc: 'Kovář s kladivem, usměvavá hostinská s korbelem, moudrý stařešina-čaroděj, královský halapartník, farmář s vidlemi, potulný kupec, vesnická dívka a tajemný hrobník.',
    src: GENERATED_ASSETS.worldCharactersExtra,
  },
  {
    id: 'ruinsPropsExtra',
    title: '28. Ruiny, povozy, stánky & svatyně (4 × 2)',
    specs: '8 orientačních bodů cest a starověkých ruin',
    desc: 'Chrámové sloupy s dlažbou, pobořená socha, dřevěný rozcestník, kupecký povoz s plachtou, kotlík nad ohništěm, trhový stánek s markýzou, zdobená truhla a runová svatyně.',
    src: GENERATED_ASSETS.ruinsPropsExtra,
  },
  {
    id: 'atOverworldTerrain',
    title: '29. Terén Andor\'s Trail (4 × 2)',
    specs: 'Rovné ortografické textury bez šikmých spojů',
    desc: 'Zemitá louka, mechový les, čistá udusaná cesta, horská suť, rovná kamenná dlažba, kočičí hlavy, tlumená řeka a zorané pole.',
    src: GENERATED_ASSETS.atOverworldTerrain,
  },
  {
    id: 'atCaveWallsFloors',
    title: '30. Jeskyně & útesy Andor\'s Trail (4 × 2)',
    specs: 'Stěny a podlahy podle stylu 14 map 0.7.0',
    desc: 'Útesy Blackwater, horská plošina, mechové zdi Zeleného bludiště (Lodar), důlní stěny s výdřevou, oblázková podlaha, kořenový mech, kryptová dlažba a dubové prkno.',
    src: GENERATED_ASSETS.atCaveWallsFloors,
  },
  {
    id: 'atCaveSettlementProps',
    title: '31. Jeskynní a osadní objekty (4 × 2)',
    specs: '8 izolovaných rekvizit pro doly, krypty a vesnice',
    desc: 'Důlní portál s výdřevou, socha chrliče, krápníky, hadí sloup, lucernový rozcestník, kamenná studna, trhové bedny a jeskynní koš s ohněm.',
    src: GENERATED_ASSETS.atCaveSettlementProps,
  },
  {
    id: 'enemiesExtra',
    title: '32. Neutrální fauna & noví nepřátelé (4 × 2)',
    specs: '4 mírumilovní tvorové (brání se při napadení) + 4 noví nepřátelé',
    desc: 'Horní řada (klidní tvorové): Obří lesní housenka, Divoký lesní kanec, Obrněný mechový brouk a Křišťálový sliz. Dolní řada (nepřátelé): Lesní lupič, Přízrak Přítmí, Krvavý jeskynní netopýr a Ohnivý imp Citadely.',
    src: GENERATED_ASSETS.enemiesExtra,
  },
  {
    id: 'armorExtraIcons',
    title: '33. Rozšířené druhy brnění & výstroje (4 × 4)',
    specs: '16 nových pixel-art ikon těžkých, středních i lehkých zbrojí',
    desc: 'Kroužková zbroj, chitinový kyrys, královská plátová zbroj Vesperhradu, zbroj krvavé oceli, kančí vesta, zbojnická brigantina, šupinová zbroj, hraničářský plášť, hedvábný plášť z housenek, roucho akolyty, přízračný i popelavý plášť, kápě, kbelcový helm, chitinové rukavice a holenice gardy.',
    src: GENERATED_ASSETS.armorExtraIcons,
  },
  {
    id: 'enemiesWilds',
    title: '34. Fauna divočiny & hrozby ruin (4 × 2)',
    specs: '5 mírumilovných tvorů divočiny + 3 noví nepřátelé hvozdu a ruin',
    desc: 'Lesní jelen, hnědý medvěd, obří medová včela, říční krab, kamenná želva (klidní — brání se při útoku) a jedovatý zmiják, kultista Přítmí a zlobr starých ruin.',
    src: GENERATED_ASSETS.enemiesWilds,
  },
  {
    id: 'enemiesAbyss',
    title: '35. Podzemní fauna & elity hlubin (4 × 2)',
    specs: '2 světélkující klidní tvorové + 6 elitních nepřátel jeskyní a Citadely',
    desc: 'Zářivá noční můra a magmatický skarabeus (klidní), chrlič ruin, křišťálový elementál, kostlivý lučištník, pekelný ohař, lich Přítmí a popelavý wyvern.',
    src: GENERATED_ASSETS.enemiesAbyss,
  },
  {
    id: 'weaponsMagicIcons',
    title: '36. Arzenál zbraní, luků, magie & šperků (4 × 4)',
    specs: '16 pixel-art ikon pro více než 500 předmětů ve světě Přítmí',
    desc: 'Meče, bitevní sekery, palcáty, halapartny, lovecké i dlouhé luky, kuše, ledové a ohnivé hole, grimoáry, arkánní koule, rubínové i smaragdové prsteny, amulety a dračí relikvie.',
    src: GENERATED_ASSETS.weaponsMagicIcons,
  },
  {
    id: 'citadelGuardians',
    title: '37. Elitní strážci Citadely Malakora (4 × 2)',
    specs: '8 nových elitních obránců pětipatrové Citadely Pána zla',
    desc: 'Obsidiánový strážce, Krvavý templář, Karmínový kat, Popelavý kolos, Inkvizitor Přítmí, Žnec duší, Propastný rytíř a Padlý serafín Přítmí bránící 5 pater Malakorovy pevnosti.',
    src: GENERATED_ASSETS.citadelGuardians,
  },
];

const PALETTE = [
  { name: 'Půlnoční inkoust', hex: '#090c12' },
  { name: 'Temná břidlice', hex: '#1e293b' },
  { name: 'Hvozdný mech', hex: '#1c3b28' },
  { name: 'Kamenná šedá', hex: '#64748b' },
  { name: 'Lucernová jantarová', hex: '#f59e0b' },
  { name: 'Arkánní fialová', hex: '#a855f7' },
  { name: 'Karmín Pána zla', hex: '#dc2626' },
  { name: 'Ocelový lesk', hex: '#e2e8f0' },
];

type TabId = 'handbook' | 'bestiary' | 'lore' | 'world' | 'items' | 'assets';

export const AssetCodexModal: React.FC<AssetCodexModalProps> = ({
  player,
  initialTab = 'handbook',
  onClose,
}) => {
  const [tab, setTab] = useState<TabId>(initialTab);
  const [activeAssetId, setActiveAssetId] = useState(ASSET_SHEETS[0].id);
  const [itemQuery, setItemQuery] = useState('');
  const [itemFilter, setItemFilter] = useState<'all' | 'weapons' | 'armor' | ItemCategory>('all');
  const currentAsset = ASSET_SHEETS.find((s) => s.id === activeAssetId) ?? ASSET_SHEETS[0];

  const allItems = useMemo(() => {
    const q = itemQuery.trim().toLowerCase();
    return Object.values(ITEMS)
      .filter((it) => {
        if (itemFilter === 'all') return true;
        if (itemFilter === 'weapons') return it.slot === 'weapon';
        if (itemFilter === 'armor') return it.category === 'equipment' && it.slot !== 'weapon';
        return it.category === itemFilter;
      })
      .filter(
        (it) =>
          !q ||
          it.name.toLowerCase().includes(q) ||
          it.description.toLowerCase().includes(q)
      )
      .sort((a, b) => a.value - b.value);
  }, [itemQuery, itemFilter]);

  const enemyEntries = Object.values(ENEMY_DEFS).sort((a, b) => a.level - b.level);

  const discoveredLore = player?.discoveredLoreIds ?? [];

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: 'handbook', label: 'Příručka', icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: 'lore', label: `Kronika (${discoveredLore.length}/${LORE_ENTRIES.length})`, icon: <ScrollText className="w-3.5 h-3.5" /> },
    { id: 'bestiary', label: 'Bestiář', icon: <Skull className="w-3.5 h-3.5" /> },
    { id: 'world', label: 'Osady & Dungeony', icon: <MapPin className="w-3.5 h-3.5" /> },
    { id: 'items', label: 'Předměty', icon: <Package className="w-3.5 h-3.5" /> },
    { id: 'assets', label: 'Pixel Assety', icon: <Palette className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[92vh] bg-[#0e131e] border border-slate-700 rounded-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#121826]">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-amber-400">
              Příručka & Encyklopedie Přítmí
            </h2>
            <p className="text-xs text-stone-400">
              Pravidla soubojů, Bestiář, atlas 4 osad a 8 dungeonů, katalog vybavení i pixelartové zdroje
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-white rounded-md hover:bg-slate-800 cursor-pointer"
            aria-label="Zavřít"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 px-4 py-2 bg-[#0a0e17] border-b border-slate-800 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-amber-500 text-[#0b0e14]'
                  : 'bg-[#121826] text-stone-300 hover:text-white hover:bg-[#1a2438]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto dark-scroll">
          {tab === 'handbook' && (
            <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-[#121928] border border-slate-800 space-y-2">
                <h3 className="font-display text-sm font-bold text-amber-400">
                  1. Soubojový systém & Matematická pravidla
                </h3>
                <ul className="text-xs text-stone-300 space-y-1.5 leading-relaxed list-disc pl-4">
                  <li>
                    <strong className="text-stone-100">Křivka zásahu AC − BC (Andor's Trail):</strong>{' '}
                    <span className="font-mono-num text-amber-300">50·(1 + 2/π·atan((AC−BC−50)/40))</span>.
                    Při AC−BC = 50 je šance přesně 50 %. Kouzla mají +12 AC.
                  </li>
                  <li>
                    <strong className="text-stone-100">Aktivní stavy (Conditions):</strong> Nepřátelé mohou
                    způsobit <em>Jed</em> (pavouci), <em>Krvácení</em> (vlci), <em>Zlomeninu</em> (kostlivci)
                    či <em>Oslnění</em> (rytíři). Léčí je Protijed, Obvaz a Tinktura jasné mysli!
                  </li>
                  <li>
                    <strong className="text-stone-100">Univerzální dovednosti (20 dovedností):</strong> Za
                    každou úroveň získáš +1 bod do dovedností typu <em>Přesnost zbraně, Tvrdý úder, Úhyb,
                    Kůra z dubu, Omlazení, Obchodník</em> nebo <em>Mistrovství neúspěchu</em>.
                  </li>
                  <li>
                    <strong className="text-stone-100">Drop tabulky & Frakce:</strong> Každé monstrum vyhodnocuje
                    vlastní nezávislou DropList tabulku při zabití. Plnění úkolů zvyšuje reputaci u 4 frakcí
                    (Milice, Cech kupců, Strážci hvozdu, Řád kronikářů).
                  </li>
                  <li>
                    <strong className="text-stone-100">Barva úrovně nepřítele:</strong>{' '}
                    <span className="text-emerald-400">Zelená</span> (snadný),{' '}
                    <span className="text-amber-400">žlutá</span> (vyrovnaný),{' '}
                    <span className="text-rose-400">červená</span> (velmi nebezpečný).
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-lg bg-[#121928] border border-slate-800 space-y-2">
                <h3 className="font-display text-sm font-bold text-sky-400">
                  2. Postup úrovněmi & 4 Atributy
                </h3>
                <ul className="text-xs text-stone-300 space-y-1.5 leading-relaxed list-disc pl-4">
                  <li>
                    Za každou novou úroveň získáš <strong className="text-amber-400">+2 volné body atributů</strong>{' '}
                    (a na začátku startuješ se 3 body). Přidělíš je v okně <em>Postava & Schopnosti</em>.
                  </li>
                  <li>
                    <strong className="text-rose-400">Vitalita (VIT):</strong> životy, obrana, odolnost poškození,
                    regenerace HP a malý bonus k bloku.
                  </li>
                  <li>
                    <strong className="text-amber-400">Síla (STR):</strong> základní poškození a síla kritického
                    zásahu.
                  </li>
                  <li>
                    <strong className="text-emerald-400">Obratnost (DEX):</strong> zásah %, blok %, kritická
                    šance, rychlost útoku i pohybu.
                  </li>
                  <li>
                    <strong className="text-sky-400">Inteligence (INT):</strong> mana, magické poškození a
                    rychlejší obnova many.
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-lg bg-[#121928] border border-slate-800 space-y-2">
                <h3 className="font-display text-sm font-bold text-emerald-400">
                  3. Osady, Hostince & Bezpečné zóny
                </h3>
                <p className="text-xs text-stone-300 leading-relaxed">
                  Rozsáhlý svět 2000 × 2000 dlaždic spojuje cesta přes <strong className="text-stone-100">4 bezpečné osady</strong>:
                  Útočiště (Úr. 1), Mlžný brod (Úr. 2–4), Kamenný trh (Úr. 5–7) a Křišťálová hlídka (Úr. 8–10).
                </p>
                <p className="text-xs text-stone-300 leading-relaxed">
                  Uvnitř každé osady jsi v bezpečí před nepřáteli. Můžeš si tam <strong className="text-stone-100">odpočinout v hostinci</strong>{' '}
                  (100 % HP/MP + posílení síly) a nastavit si osadu jako své <strong className="text-stone-100">domovské místo</strong> po případné porážce.
                </p>
              </div>

              <div className="p-4 rounded-lg bg-[#121928] border border-slate-800 space-y-2">
                <h3 className="font-display text-sm font-bold text-rose-400">
                  4. Pád v boji, Spojenci & Ukládání
                </h3>
                <p className="text-xs text-stone-300 leading-relaxed">
                  Po vzoru klasických RPG (Andor&apos;s Trail) nikdy nepřijdeš o dosaženou úroveň ani o
                  vybavení. Pokud padneš v boji, ztratíš <strong className="text-rose-300">20 % nasbíraných XP</strong>{' '}
                  k další úrovni a probudíš se v domovské osadě. Najatí rytíři mají vlastní HP a po vyčerpání se na chvíli
                  zotavují (nebo je ihned oživí Léčivá fontána).
                </p>
                <p className="text-xs text-stone-300 leading-relaxed">
                  Hra se automaticky ukládá každých 30 sekund přímo v prohlížeči a kdykoli ji můžeš manuálně
                  uložit nebo zálohovat v Nastavení.
                </p>
              </div>

              <div className="md:col-span-2 p-4 rounded-lg bg-[#121928] border border-amber-700/40 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-amber-300">
                    5. Procentuální šance na kořist podle vzácnosti (Entity i Truhly)
                  </h3>
                  <span className="text-[11px] text-stone-400">
                    Dovednost <em>Hledač pokladů</em> a vyšší světy šance dále posouvají k epické a legendární kořisti.
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] text-stone-400">
                        <th className="py-1.5 pr-3">Zdroj kořisti</th>
                        <th className="py-1.5 px-2 text-right" style={{ color: RARITY_META.common.color }}>Běžný</th>
                        <th className="py-1.5 px-2 text-right" style={{ color: RARITY_META.uncommon.color }}>Neobvyklý</th>
                        <th className="py-1.5 px-2 text-right" style={{ color: RARITY_META.rare.color }}>Vzácný</th>
                        <th className="py-1.5 px-2 text-right" style={{ color: RARITY_META.epic.color }}>Epický</th>
                        <th className="py-1.5 pl-2 text-right" style={{ color: RARITY_META.legendary.color }}>Legendární</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 font-mono-num">
                      {Object.entries(LOOT_RARITY_TABLES).map(([key, row]) => (
                        <tr key={key} className="hover:bg-slate-800/30">
                          <td className="py-1.5 pr-3 font-sans text-stone-200">
                            {row.label}{' '}
                            <span className="text-[10px] text-stone-500 font-mono-num">({row.dropChancePct}% drop)</span>
                          </td>
                          <td className="py-1.5 px-2 text-right text-stone-300">{row.weights.common}%</td>
                          <td className="py-1.5 px-2 text-right text-emerald-300">{row.weights.uncommon}%</td>
                          <td className="py-1.5 px-2 text-right text-sky-300">{row.weights.rare}%</td>
                          <td className="py-1.5 px-2 text-right text-purple-300">{row.weights.epic}%</td>
                          <td className="py-1.5 pl-2 text-right font-bold text-amber-300">{row.weights.legendary}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'lore' && (
            <div className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-400">
                <span>
                  V hlubinách všech 8 dungeonů se ukrývají prastaré runové obelisky. Přečti je a odhal pravdu o návratu Pána zla Malakora.
                </span>
                <span className="font-mono-num text-amber-400 font-bold">
                  Odhaleno: {discoveredLore.length}/{LORE_ENTRIES.length}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {LORE_ENTRIES.map((entry) => {
                  const unlocked = discoveredLore.includes(entry.id);
                  return (
                    <div
                      key={entry.id}
                      className={`p-3.5 rounded-lg border space-y-2 ${
                        unlocked
                          ? 'bg-[#121928] border-slate-700'
                          : 'bg-[#0b1019] border-slate-800/80 opacity-70'
                      }`}
                      style={unlocked ? { borderColor: `${entry.accentColor}88` } : undefined}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div
                            className="text-[10px] font-semibold uppercase tracking-wide"
                            style={{ color: unlocked ? entry.accentColor : '#64748b' }}
                          >
                            {entry.chapterLabel}
                          </div>
                          <div className="text-sm font-bold text-stone-100 mt-0.5">
                            {unlocked ? entry.title : 'Neobjevený runový záznam'}
                          </div>
                        </div>
                        {!unlocked && <Lock className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />}
                      </div>
                      {unlocked ? (
                        <>
                          <p className="text-xs text-stone-300 leading-relaxed italic font-serif">
                            „{entry.text}“
                          </p>
                          <div className="text-[11px] text-stone-400 pt-1 border-t border-slate-800/70">
                            Autor: <span className="text-stone-200">{entry.author}</span>
                          </div>
                        </>
                      ) : (
                        <p className="text-xs text-stone-500">
                          Prozkoumej odpovídající dungeon a aktivuj zářící runový obelisk klávesou F.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'bestiary' && (
            <div className="p-4 space-y-3">
              <div className="text-xs text-stone-400">
                Přehled všech {enemyEntries.length} tvorů a bossů ve světě Přítmí seřazených podle úrovně.
                {player ? ` Celkem jsi porazil ${player.killsTotal} nepřátel.` : ''}
              </div>
              <div className="p-3 rounded-lg bg-[#121928] border border-amber-700/35">
                <div className="text-xs font-bold text-amber-300 mb-2">
                  Šance na vzácnost kořisti podle typu nepřítele a truhly
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                  {Object.entries(LOOT_RARITY_TABLES).map(([key, row]) => (
                    <div key={key} className="px-2.5 py-1.5 rounded bg-[#0c111b] border border-slate-800">
                      <div className="font-semibold text-stone-200 truncate">{row.label}</div>
                      <div className="font-mono-num text-[10px] mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
                        <span className="text-stone-400">B:{row.weights.common}%</span>
                        <span className="text-emerald-300">N:{row.weights.uncommon}%</span>
                        <span className="text-sky-300">V:{row.weights.rare}%</span>
                        <span className="text-purple-300">E:{row.weights.epic}%</span>
                        <span className="text-amber-300 font-bold">L:{row.weights.legendary}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {enemyEntries.map((en) => {
                  const killed = player?.killCountsByKind?.[en.kind as EnemyKind] ?? 0;
                  const bossDefeated = en.isBoss && player?.defeatedBosses.includes(en.kind);
                  const isNeutral = en.temperament === 'neutral';
                  return (
                    <div
                      key={en.kind}
                      className={`p-3 rounded-lg border flex flex-col gap-2 ${
                        en.isBoss
                          ? 'bg-[#1a1118] border-rose-700/70'
                          : isNeutral
                            ? 'bg-[#0f1b19] border-emerald-800/60'
                            : 'bg-[#121826] border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-bold text-stone-100">{en.name}</span>
                            {en.isBoss ? (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-600/30 text-rose-300 border border-rose-600/50">
                                BOSS
                              </span>
                            ) : isNeutral ? (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-600/25 text-emerald-300 border border-emerald-600/50">
                                KLIDNÝ · Brání se
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-600/20 text-amber-300 border border-amber-700/40">
                                AGRESIVNÍ
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-stone-400">
                            {BIOME_META[en.biome].name} · Doporučená Úr. {en.level}
                          </div>
                        </div>
                        <span className="text-xs font-mono-num font-bold text-amber-400 shrink-0">
                          Úr. {en.level}
                        </span>
                      </div>
                      {en.description && (
                        <p className="text-[11px] text-stone-300/90 leading-relaxed">{en.description}</p>
                      )}

                      <div className="grid grid-cols-4 gap-1.5 text-[11px] font-mono-num bg-[#0b1019] p-2 rounded border border-slate-800/80">
                        <div>
                          <span className="text-stone-500 block text-[10px]">HP</span>
                          <span className="text-rose-300">{en.maxHp}</span>
                        </div>
                        <div>
                          <span className="text-stone-500 block text-[10px]">DMG</span>
                          <span className="text-amber-300">{en.dmg}</span>
                        </div>
                        <div>
                          <span className="text-stone-500 block text-[10px]">Obrana</span>
                          <span className="text-sky-300">{en.defense}</span>
                        </div>
                        <div>
                          <span className="text-stone-500 block text-[10px]">XP</span>
                          <span className="text-emerald-300">+{en.xpReward}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-stone-400">
                        <span>
                          Zlato: <strong className="font-mono-num text-amber-300">{en.goldMin}–{en.goldMax}</strong>
                          {en.guaranteedDropId && ITEMS[en.guaranteedDropId] && (
                            <> · Drop: <strong className="text-stone-200">{ITEMS[en.guaranteedDropId].name}</strong></>
                          )}
                        </span>
                        <span className={`font-mono-num font-semibold ${killed > 0 ? 'text-emerald-400' : 'text-stone-500'}`}>
                          {bossDefeated ? 'Poražen ✓' : `Zabito: ${killed}×`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'world' && (
            <div className="p-4 space-y-5">
              <div className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-amber-400">
                  Osady & Hostince ({SETTLEMENTS.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {SETTLEMENTS.map((s) => {
                    const disc = player?.discoveredSettlementIds?.includes(s.id);
                    const home = player?.homeSettlementId === s.id;
                    return (
                      <div key={s.id} className="p-3 rounded-lg bg-[#121826] border border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: s.color }} />
                            <span className="text-sm font-bold text-stone-100">{s.name}</span>
                            {home && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                                Domov
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-mono-num text-amber-400">{s.recommendedLevel}</span>
                        </div>
                        <p className="text-xs text-stone-400 leading-relaxed">{s.description}</p>
                        <div className="flex items-center justify-between text-[11px] font-mono-num text-stone-500 pt-1">
                          <span>Souřadnice: [{s.tx}, {s.ty}] · Hostinec: {s.innCost === 0 ? 'Zdarma' : `${s.innCost} zl.`}</span>
                          <span className={disc ? 'text-emerald-400' : 'text-stone-500'}>
                            {disc ? 'Objeveno' : 'Neobjeveno'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-sky-400">
                  Dungeony & Síně bossů ({DUNGEONS.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {DUNGEONS.map((d) => {
                    const cleared = player?.clearedDungeonIds?.includes(d.id);
                    const disc = player?.discoveredDungeonIds?.includes(d.id) || cleared;
                    return (
                      <div key={d.id} className="p-3 rounded-lg bg-[#111724] border border-slate-800 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-sm"
                              style={{ backgroundColor: cleared ? '#34d399' : d.themeColor }}
                            />
                            <span className="text-xs font-bold text-stone-100">{d.name}</span>
                          </div>
                          <span className="text-[11px] font-mono-num text-amber-400">{d.recommendedLevel}</span>
                        </div>
                        <div className="text-[11px] text-stone-400">{d.subtitle}</div>
                        <div className="flex items-center justify-between text-[10px] font-mono-num text-stone-500 pt-1">
                          <span>[{d.tx}, {d.ty}] · {d.rooms} místnosti · Truhla Tier {d.chestTier}</span>
                          <span className={cleared ? 'text-emerald-400' : disc ? 'text-sky-400' : 'text-stone-500'}>
                            {cleared ? 'Vyčištěno' : disc ? 'Objeveno' : 'Neobjeveno'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-rose-400">
                  Válečné tábory s vozy & Opuštěné strašidelné vesnice ({OVERWORLD_ENCOUNTERS.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {OVERWORLD_ENCOUNTERS.map((enc) => {
                    const loreRead = discoveredLore.includes(enc.loreId);
                    return (
                      <div key={enc.id} className="p-3 rounded-lg bg-[#121826] border border-slate-800 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: enc.themeColor }} />
                            <span className="text-xs font-bold text-stone-100">{enc.name}</span>
                          </div>
                          <span className="text-[11px] font-mono-num text-amber-400">Úr. {enc.levelBase}+</span>
                        </div>
                        <div className="text-[11px] text-stone-400">
                          {enc.kind === 'war_camp' ? 'Válečný tábor s vozem · ' : 'Opuštěná vesnice duchů · '}
                          Velitel: <strong className="text-stone-200">{enc.captainName}</strong> ({enc.garrison.length + 1} nepřátel)
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono-num text-stone-500 pt-1">
                          <span>[{enc.tx}, {enc.ty}] · Truhla Tier {enc.tier} · Dopis na zemi</span>
                          <span className={loreRead ? 'text-emerald-400' : 'text-amber-400/80'}>
                            {loreRead ? 'Kronika přečtena ✓' : 'Nalezený dopis čeká'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'items' && (
            <div className="p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={itemQuery}
                    onChange={(e) => setItemQuery(e.target.value)}
                    placeholder="Hledat předmět podle názvu nebo popisu..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-[#0a0e17] border border-slate-700 rounded-md text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  {(
                    [
                      ['all', 'Vše'],
                      ['weapons', 'Zbraně'],
                      ['armor', 'Brnění & Šperky'],
                      ['consumable', 'Lektvary & Jídlo'],
                      ['material', 'Suroviny'],
                      ['quest', 'Úkolové'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setItemFilter(id)}
                      className={`px-2.5 py-1.5 text-xs rounded-md cursor-pointer ${
                        itemFilter === id
                          ? 'bg-amber-500 text-[#0b0e14] font-semibold'
                          : 'bg-[#121826] text-stone-300 hover:bg-[#1b2436]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="text-[11px] text-stone-400">
                Nalezeno předmětů: <span className="font-mono-num text-stone-200">{allItems.length}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {allItems.map((it) => {
                  const rar = RARITY_META[it.rarity as Rarity];
                  const statParts: string[] = [];
                  if (it.stats?.dmg) statParts.push(`DMG +${it.stats.dmg}`);
                  if (it.stats?.defense) statParts.push(`Obr. +${it.stats.defense}`);
                  if (it.stats?.hp) statParts.push(`HP +${it.stats.hp}`);
                  if (it.stats?.mana) statParts.push(`MP +${it.stats.mana}`);
                  if (it.stats?.str) statParts.push(`STR +${it.stats.str}`);
                  if (it.stats?.mag) statParts.push(`MAG +${it.stats.mag}`);
                  if (it.stats?.critChance) statParts.push(`Krit +${it.stats.critChance}%`);
                  if (it.healHp) statParts.push(`Léčí +${it.healHp} HP`);
                  if (it.healMana) statParts.push(`Obnoví +${it.healMana} MP`);

                  return (
                    <div
                      key={it.id}
                      className="p-2.5 rounded-lg bg-[#121826] border border-slate-800 flex items-start gap-3"
                    >
                      <PixelIcon iconIndex={it.iconIndex} size={40} rarity={it.rarity} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold truncate" style={{ color: rar.color }}>
                            {it.name}
                          </span>
                          <span className="text-[11px] font-mono-num text-amber-400 shrink-0">
                            {it.value} zl.
                          </span>
                        </div>
                        <div className="text-[11px] text-stone-400 line-clamp-2 mt-0.5">
                          {it.description}
                        </div>
                        {statParts.length > 0 && (
                          <div className="text-[10px] font-mono-num text-sky-300 mt-1">
                            {statParts.join(' · ')}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'assets' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[420px]">
              {/* Left sheet selector */}
              <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-800 p-3 space-y-2">
                {ASSET_SHEETS.map((sheet) => (
                  <button
                    key={sheet.id}
                    onClick={() => setActiveAssetId(sheet.id)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                      activeAssetId === sheet.id
                        ? 'bg-[#192338] border-amber-500/80 text-stone-100'
                        : 'bg-[#111724] border-slate-800 text-stone-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold">{sheet.title}</div>
                    <div className="text-[11px] text-stone-400 mt-0.5 line-clamp-1">{sheet.specs}</div>
                  </button>
                ))}

                {/* Unified Color Palette */}
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <div className="text-xs font-semibold text-stone-300">Jednotná barevná paleta Přítmí</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PALETTE.map((c) => (
                      <div key={c.hex} className="flex items-center gap-2 text-[11px] text-stone-400">
                        <span
                          className="w-4 h-4 rounded-sm border border-slate-700 shrink-0"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span className="truncate">{c.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right high-res pixel preview */}
              <div className="lg:col-span-8 p-4 space-y-3">
                <div>
                  <h3 className="font-display text-base font-bold text-stone-100">{currentAsset.title}</h3>
                  <div className="text-xs font-mono-num text-amber-400/90 mt-0.5">{currentAsset.specs}</div>
                </div>
                <div className="rounded-lg border border-slate-700 bg-[#090c12] overflow-hidden flex items-center justify-center p-2">
                  <img
                    src={currentAsset.src}
                    alt={currentAsset.title}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[50vh] object-contain pixelated"
                  />
                </div>
                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">{currentAsset.desc}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
