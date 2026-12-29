import React, { useState } from 'react';
import { X, Check, Lock, Sparkles, Shield, Crosshair, Plus } from 'lucide-react';
import {
  ACTOR_CONDITIONS,
  computePlayerStats,
  FACTION_DEFS,
  getDeathXpLossPct,
  getFactionRankLabel,
  getMerchantPricingModifiers,
  HERO_CLASSES,
  SKILL_TREES,
  UNIVERSAL_SKILLS,
  xpForLevel,
  xpForSpecLevel,
} from '../game/data';
import {
  AllocatedStats,
  BiomeId,
  HeroClassId,
  PlayerState,
  UniversalSkillCategory,
  UniversalSkillId,
} from '../game/types';
import { HeroPortrait, PixelIcon } from './PixelIcon';

interface CharacterSkillModalProps {
  player: PlayerState;
  currentBiome: BiomeId;
  initialTab?: 'stats' | 'skills' | 'universal';
  onClose: () => void;
  onUpgradeSkill: (nodeId: string) => void;
  onUpgradeUniversalSkill: (skillId: UniversalSkillId) => void;
  onAllocateStat: (statKey: keyof AllocatedStats) => void;
  onSwitchClass: (newClass: HeroClassId) => void;
}

export const CharacterSkillModal: React.FC<CharacterSkillModalProps> = ({
  player,
  currentBiome,
  initialTab = 'skills',
  onClose,
  onUpgradeSkill,
  onUpgradeUniversalSkill,
  onAllocateStat,
  onSwitchClass,
}) => {
  const [tab, setTab] = useState<'stats' | 'skills' | 'universal'>(initialTab);
  const stats = computePlayerStats(player);
  const clsDef = HERO_CLASSES[player.activeClass];
  const clsProg = player.classes[player.activeClass];
  const nodes = SKILL_TREES[player.activeClass];
  const canSwitchHere = currentBiome === 'sanctuary';
  const uPoints = player.universalSkillPoints ?? 0;
  const pricing = getMerchantPricingModifiers(player);
  const deathLossPct = Math.round(getDeathXpLossPct(player) * 100);

  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[92vh] bg-[#0e131e] border border-slate-700 rounded-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-slate-800 bg-[#121826]">
          <div className="flex items-center gap-3">
            <HeroPortrait heroClass={player.activeClass} size={38} />
            <div>
              <h2 className="font-display text-base font-bold text-stone-100">
                {player.name} · {clsDef.name}
              </h2>
              <div className="text-xs text-stone-400 font-mono-num">
                Úroveň {player.level} · Atributy: {player.statPoints ?? 0} · Spec. {clsProg.specLevel} · Schopnosti: {clsProg.skillPoints}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-[#0a0e17] p-1 rounded-md border border-slate-800">
              <button
                onClick={() => setTab('skills')}
                className={`px-3 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  tab === 'skills' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                }`}
              >
                Třída ({clsProg.skillPoints})
              </button>
              <button
                onClick={() => setTab('universal')}
                className={`px-3 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  tab === 'universal' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                }`}
              >
                Dovednosti AT {uPoints > 0 ? `(${uPoints})` : ''}
              </button>
              <button
                onClick={() => setTab('stats')}
                className={`px-3 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  tab === 'stats' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                }`}
              >
                Atributy & Frakce {(player.statPoints ?? 0) > 0 ? `(${player.statPoints})` : ''}
              </button>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-stone-400 hover:text-white rounded-md hover:bg-slate-800 cursor-pointer"
              aria-label="Zavřít"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto dark-scroll flex-1">
          {tab === 'skills' ? (
            <div className="space-y-4">
              {/* Active Class Skills */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[clsDef.skill1, clsDef.skill2].map((sk) => (
                  <div
                    key={sk.id}
                    className="p-3 rounded-lg bg-[#131a29] border border-slate-800 flex items-start gap-3"
                  >
                    <PixelIcon iconIndex={sk.iconIndex} size={44} rarity="rare" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-stone-100">
                        {sk.name} <span className="text-xs font-mono-num text-amber-400">[{sk.hotkey}]</span>
                      </div>
                      <p className="text-xs text-stone-300 mt-0.5 leading-snug">{sk.description}</p>
                      <div className="text-[11px] font-mono-num text-sky-400 mt-1">
                        Cena: {sk.manaCost} MP · Cooldown: {sk.cooldown}s
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Branching 3-Tier Skill Tree */}
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-stone-200">
                  Specializační strom: {clsDef.name}
                </h3>
                <span className="text-xs font-mono-num text-amber-400 font-semibold">
                  Dostupné body: {clsProg.skillPoints}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {([1, 2, 3] as const).map((tier) => (
                  <div key={tier} className="space-y-3">
                    <div className="text-xs font-semibold text-stone-400 border-b border-slate-800 pb-1">
                      Stupeň {tier} {tier === 1 ? '· Základy' : tier === 2 ? '· Pokročilé' : '· Mistrovství'}
                    </div>
                    {nodes
                      .filter((n) => n.tier === tier)
                      .map((node) => {
                        const rank = clsProg.skillRanks[node.id] ?? 0;
                        const reqMet = !node.requires || (clsProg.skillRanks[node.requires] ?? 0) > 0;
                        const maxed = rank >= node.maxRank;
                        const canUpgrade = reqMet && !maxed && clsProg.skillPoints > 0;
                        const reqName = node.requires
                          ? nodes.find((x) => x.id === node.requires)?.name
                          : null;

                        return (
                          <div
                            key={node.id}
                            className={`p-3 rounded-lg border transition-colors ${
                              rank > 0
                                ? 'bg-[#172034] border-amber-500/60'
                                : reqMet
                                  ? 'bg-[#111724] border-slate-700'
                                  : 'bg-[#0b0f18] border-slate-800/80 opacity-65'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <PixelIcon
                                iconIndex={node.iconIndex}
                                size={40}
                                rarity={rank > 0 ? 'legendary' : 'common'}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-sm font-semibold text-stone-100 truncate">
                                    {node.name}
                                  </span>
                                  <span className="text-xs font-mono-num text-amber-400 shrink-0">
                                    {rank}/{node.maxRank}
                                  </span>
                                </div>
                                <p className="text-xs text-stone-300 mt-1 leading-snug">{node.description}</p>
                                {!reqMet && reqName && (
                                  <div className="inline-flex items-center gap-1 text-[11px] text-stone-400 mt-1.5">
                                    <Lock className="w-3 h-3" />
                                    Vyžaduje: {reqName}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="mt-2.5">
                              {maxed ? (
                                <div className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                                  <Check className="w-3.5 h-3.5" />
                                  Plně rozvinuto
                                </div>
                              ) : (
                                <button
                                  onClick={() => onUpgradeSkill(node.id)}
                                  disabled={!canUpgrade}
                                  className={`w-full py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                                    canUpgrade
                                      ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14]'
                                      : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                                  }`}
                                >
                                  {reqMet ? 'Investovat 1 bod' : 'Uzamčeno'}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                ))}
              </div>
            </div>
          ) : tab === 'universal' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#121928] border border-slate-800 rounded-lg px-3.5 py-2.5">
                <div>
                  <h3 className="font-display text-sm font-bold text-amber-400">
                    Univerzální dovednosti (styl Andor's Trail)
                  </h3>
                  <p className="text-xs text-stone-400">
                    Trvalé pasivní schopnosti sdílené všemi třídami. Každá úroveň přidá +1 dovednostní bod.
                  </p>
                </div>
                <div className="text-sm font-mono-num font-bold text-amber-300 shrink-0">
                  Volné body: {uPoints}
                </div>
              </div>

              {(
                [
                  { id: 'combat' as UniversalSkillCategory, title: 'Boj & Přesnost', color: 'text-rose-400' },
                  { id: 'defense' as UniversalSkillCategory, title: 'Obrana & Regenerace', color: 'text-sky-400' },
                  { id: 'conditions' as UniversalSkillCategory, title: 'Odolnost & Stavy (Conditions)', color: 'text-purple-400' },
                  { id: 'utility' as UniversalSkillCategory, title: 'Obchod, XP & Poklady', color: 'text-emerald-400' },
                ]
              ).map((cat) => (
                <div key={cat.id} className="space-y-2">
                  <h4 className={`text-xs font-bold border-b border-slate-800 pb-1 ${cat.color}`}>
                    {cat.title}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {UNIVERSAL_SKILLS.filter((s) => s.category === cat.id).map((sk) => {
                      const rank = player.universalSkills?.[sk.id] ?? 0;
                      const maxed = rank >= sk.maxRank;
                      const canUp = !maxed && uPoints > 0;
                      return (
                        <div
                          key={sk.id}
                          className={`p-3 rounded-lg border flex flex-col justify-between gap-2 ${
                            rank > 0
                              ? 'bg-[#162034] border-amber-500/50'
                              : 'bg-[#111724] border-slate-800'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-stone-100">{sk.name}</span>
                              <span className="text-xs font-mono-num text-amber-400 shrink-0">
                                {rank}/{sk.maxRank}
                              </span>
                            </div>
                            <div className="text-[11px] font-semibold text-emerald-300 mt-0.5">
                              {sk.effectShort}
                            </div>
                            <p className="text-[11px] text-stone-400 mt-1 leading-snug">
                              {sk.description}
                            </p>
                          </div>
                          {maxed ? (
                            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                              <Check className="w-3.5 h-3.5" /> Maximální stupeň
                            </div>
                          ) : (
                            <button
                              disabled={!canUp}
                              onClick={() => onUpgradeUniversalSkill(sk.id)}
                              className={`w-full py-1.5 text-[11px] font-bold rounded cursor-pointer ${
                                canUp
                                  ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14]'
                                  : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                              }`}
                            >
                              Vylepšit (+1)
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Attribute Allocation + Detailed Andor's Trail Combat Stats */}
              <div className="lg:col-span-6 space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-amber-400">
                      Atributy postavy
                    </h3>
                    <span className="text-xs font-mono-num font-bold text-amber-300">
                      Volné body: {player.statPoints ?? 0} (+2 za úroveň)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(
                      [
                        {
                          key: 'vit' as const,
                          name: 'Vitalita (VIT)',
                          desc: '+18 HP, +1.5 obrana, +1.2 odolnost, +0.5% blok',
                          color: 'text-rose-400',
                        },
                        {
                          key: 'str' as const,
                          name: 'Síla (STR)',
                          desc: '+2 síla, +2 poškození, +3% krit. násobitel',
                          color: 'text-amber-400',
                        },
                        {
                          key: 'dex' as const,
                          name: 'Obratnost (DEX)',
                          desc: '+2.2% zásah, +1.4% blok, +1.2% krit., rychlost',
                          color: 'text-emerald-400',
                        },
                        {
                          key: 'int' as const,
                          name: 'Inteligence (INT)',
                          desc: '+14 mana, +2 magie, +0.45 regen. many/s',
                          color: 'text-sky-400',
                        },
                      ]
                    ).map((attr) => {
                      const val = player.allocatedStats?.[attr.key] ?? 0;
                      const canSpend = (player.statPoints ?? 0) > 0;
                      return (
                        <div
                          key={attr.key}
                          className="p-2.5 rounded-lg bg-[#121928] border border-slate-800 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className={`text-xs font-bold ${attr.color}`}>
                              {attr.name}{' '}
                              <span className="font-mono-num text-stone-100">+{val}</span>
                            </div>
                            <div className="text-[10px] text-stone-400 leading-snug mt-0.5">
                              {attr.desc}
                            </div>
                          </div>
                          <button
                            disabled={!canSpend}
                            onClick={() => onAllocateStat(attr.key)}
                            className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                              canSpend
                                ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14] cursor-pointer'
                                : 'bg-slate-800 text-stone-600 cursor-not-allowed'
                            }`}
                            title={`Přidat bod do ${attr.name}`}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="font-display text-sm font-bold text-stone-200">
                    Bojové výpočty & Statistiky (Andor's Trail styl)
                  </h3>
                  <div className="bg-[#121826] border border-slate-800 rounded-lg divide-y divide-slate-800/80">
                    {[
                      ['Rozsah poškození (DMG)', `${stats.dmgMin} – ${stats.dmgMax} (průměr ${stats.dmg})`],
                      ['Šance na zásah (Hit Chance)', `${stats.hitChance}%`],
                      ['Šance na blok (Block Chance)', `${stats.blockChance}%`],
                      ['Odolnost poškození (Resistance)', `${stats.damageResistance}`],
                      ['Kritická šance / Násobitel', `${stats.critChance}% / ${Math.round(stats.critDamage * 100)}%`],
                      ['Maximální životy (HP)', `${Math.round(player.hp)} / ${stats.maxHp}`],
                      ['Maximální mana (MP)', `${Math.round(player.mana)} / ${stats.maxMana}`],
                      ['Síla (STR) / Magie (MAG)', `${stats.str} / ${stats.mag}`],
                      ['Obrana (Defense)', `${stats.defense}`],
                      ['Rychlost útoku / pohybu', `${stats.attackSpeed} /s · ${Math.round(stats.moveSpeed)}`],
                      ['Regenerace HP / Many', `${stats.hpRegen.toFixed(1)} / ${stats.manaRegen.toFixed(1)} s⁻¹`],
                      ['Vysávání životů (Lifesteal)', `${Math.round(stats.lifesteal * 100)}%`],
                      ['Sleva / Výkup (Obchodník)', `${pricing.discountPct}% / ${Math.round(pricing.sellMult * 100)}%`],
                      ['Penalizace XP při smrti', `${deathLossPct}%`],
                      ['XP postavy', `${player.xp} / ${xpForLevel(player.level)}`],
                      ['XP specializace třídy', `${clsProg.specXp} / ${xpForSpecLevel(clsProg.specLevel)}`],
                    ].map(([label, val]) => (
                      <div key={label} className="flex items-center justify-between px-3.5 py-1.5 text-xs">
                        <span className="text-stone-400">{label}</span>
                        <span className="font-mono-num font-semibold text-stone-100">{val}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Active Actor Conditions */}
                <div className="space-y-2">
                  <h3 className="font-display text-sm font-bold text-purple-300">
                    Aktivní stavy postavy
                  </h3>
                  {(player.activeConditions?.length ?? 0) === 0 ? (
                    <div className="p-3 rounded-lg bg-[#121826] border border-slate-800 text-xs text-stone-400">
                      Žádné aktivní buffy ani debuffy.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {player.activeConditions!.map((c) => {
                        const def = ACTOR_CONDITIONS[c.id];
                        if (!def) return null;
                        return (
                          <div
                            key={c.id}
                            className="p-2.5 rounded-lg bg-[#121826] border flex items-start justify-between gap-2"
                            style={{ borderColor: `${def.color}66` }}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold" style={{ color: def.color }}>
                                {def.name} {c.stacks > 1 ? `×${c.stacks}` : ''}
                              </div>
                              <div className="text-[11px] text-stone-400 leading-snug">{def.description}</div>
                            </div>
                            <span className="text-xs font-mono-num text-stone-200 shrink-0">
                              {Math.ceil(c.remainingSec)}s
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Independent Class Switcher */}
              <div className="lg:col-span-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-stone-200">
                    Přepnutí herní třídy
                  </h3>
                  <span className={`text-xs ${canSwitchHere ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {canSwitchHere ? 'Jsi v Útočišti — změna povolena' : 'Změna třídy je možná pouze v Útočišti'}
                  </span>
                </div>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Každá třída uchovává vlastní úroveň specializace, vlastní rozdělené body schopností i samostatně
                  vybavenou zbraň a zbroj.
                </p>

                <div className="space-y-2.5">
                  {(['warrior', 'mage', 'archer'] as HeroClassId[]).map((cid) => {
                    const def = HERO_CLASSES[cid];
                    const prog = player.classes[cid];
                    const isActive = player.activeClass === cid;
                    const Icon = cid === 'warrior' ? Shield : cid === 'mage' ? Sparkles : Crosshair;

                    return (
                      <div
                        key={cid}
                        className={`p-3.5 rounded-lg border flex items-center justify-between gap-3 ${
                          isActive
                            ? 'bg-[#172136] border-amber-500/80'
                            : 'bg-[#111724] border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <HeroPortrait heroClass={cid} size={46} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-sm font-bold text-stone-100">
                              <Icon className="w-3.5 h-3.5 text-amber-400" />
                              <span>{def.name}</span>
                            </div>
                            <div className="text-xs text-stone-400">{def.playstyle}</div>
                            <div className="text-[11px] font-mono-num text-amber-400/90 mt-0.5">
                              Specializace Úr. {prog.specLevel} · Volné body: {prog.skillPoints}
                            </div>
                          </div>
                        </div>

                        {isActive ? (
                          <span className="text-xs font-semibold text-emerald-400 whitespace-nowrap">
                            Aktivní
                          </span>
                        ) : (
                          <button
                            onClick={() => onSwitchClass(cid)}
                            disabled={!canSwitchHere}
                            className={`px-3.5 py-2 text-xs font-bold rounded-md whitespace-nowrap cursor-pointer ${
                              canSwitchHere
                                ? 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14]'
                                : 'bg-slate-800 text-stone-500 cursor-not-allowed'
                            }`}
                          >
                            Přepnout
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Factions / Reputation Standing */}
                <div className="space-y-2 pt-3 border-t border-slate-800">
                  <h3 className="font-display text-sm font-bold text-stone-200">
                    Reputace & Frakce
                  </h3>
                  <div className="space-y-2">
                    {FACTION_DEFS.map((f) => {
                      const score = player.factions?.[f.id] ?? 0;
                      const pct = Math.max(0, Math.min(100, (score / 100) * 100));
                      return (
                        <div
                          key={f.id}
                          className="p-2.5 rounded-lg bg-[#121826] border border-slate-800 space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold" style={{ color: f.color }}>
                              {f.name}
                            </span>
                            <span className="font-mono-num text-stone-300">
                              {getFactionRankLabel(score)} ({score})
                            </span>
                          </div>
                          <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden">
                            <div
                              className="h-full transition-all"
                              style={{ width: `${pct}%`, backgroundColor: f.color }}
                            />
                          </div>
                          <div className="text-[10px] text-stone-400">{f.perkHint}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
