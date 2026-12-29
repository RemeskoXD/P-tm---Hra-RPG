import React from 'react';
import { GENERATED_ASSETS, resolveItemIconSheet } from '../game/assets';
import { RARITY_META, toRomanNumeral } from '../game/data';
import { HeroClassId, Rarity } from '../game/types';

interface PixelIconProps {
  iconIndex: number;
  size?: number;
  rarity?: Rarity;
  fusionRank?: number;
  className?: string;
}

export const PixelIcon: React.FC<PixelIconProps> = ({
  iconIndex,
  size = 40,
  rarity,
  fusionRank = 0,
  className = '',
}) => {
  const sheet = resolveItemIconSheet(iconIndex);
  const rm = rarity ? RARITY_META[rarity] : null;
  const rank = Math.max(0, Math.floor(fusionRank ?? 0));

  const bgUrl = sheet.url;
  const bgSize = sheet.grid === 4 ? '400% 400%' : '600% 600%';
  const denom = sheet.grid - 1;
  const posX = (sheet.col / denom) * 100;
  const posY = (sheet.row / denom) * 100;

  // Chapter 26 progressive pixel-art visual distinction for Legendary Fusion Ranks (I, II, III, IV+)
  const borderColor =
    rank >= 4
      ? '#f0abfc'
      : rank === 3
        ? '#fde047'
        : rank === 2
          ? '#fbbf24'
          : rank === 1
            ? '#f59e0b'
            : rm
              ? rm.border
              : '#334155';

  const boxShadow =
    rank >= 4
      ? '0 0 12px rgba(232, 121, 249, 0.72), inset 0 0 10px rgba(251, 191, 36, 0.55)'
      : rank === 3
        ? '0 0 10px rgba(250, 204, 21, 0.65), inset 0 0 8px rgba(251, 146, 60, 0.45)'
        : rank === 2
          ? '0 0 8px rgba(245, 158, 11, 0.55), inset 0 0 6px rgba(251, 191, 36, 0.35)'
          : rank === 1
            ? '0 0 5px rgba(245, 158, 11, 0.38)'
            : undefined;

  const iconFilter =
    rank >= 4
      ? 'brightness(1.16) saturate(1.28) drop-shadow(0 0 2px #f0abfc)'
      : rank === 3
        ? 'brightness(1.12) saturate(1.2) drop-shadow(0 0 2px #fde047)'
        : rank === 2
          ? 'brightness(1.08) saturate(1.14)'
          : rank === 1
            ? 'brightness(1.04) saturate(1.08)'
            : undefined;

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded border ${className}`}
      style={{
        width: size,
        height: size,
        borderColor,
        borderWidth: rank >= 3 ? 2 : 1,
        backgroundColor: rm ? rm.bg : '#151b28',
        boxShadow,
      }}
    >
      <div
        className="w-full h-full pixelated"
        style={{
          backgroundImage: `url(${bgUrl})`,
          backgroundSize: bgSize,
          backgroundPosition: `${posX}% ${posY}%`,
          backgroundRepeat: 'no-repeat',
          filter: iconFilter,
          transform: `scale(${sheet.scale})`,
        }}
      />
      {/* Ornate pixel-art corner accents for Rank II+ */}
      {rank >= 2 && (
        <>
          <span
            className="pointer-events-none absolute top-0 left-0 w-1.5 h-1.5"
            style={{ backgroundColor: rank >= 4 ? '#f0abfc' : '#fde047' }}
          />
          <span
            className="pointer-events-none absolute top-0 right-0 w-1.5 h-1.5"
            style={{ backgroundColor: rank >= 4 ? '#f0abfc' : '#fde047' }}
          />
        </>
      )}
      {rank >= 3 && (
        <>
          <span
            className="pointer-events-none absolute bottom-0 left-0 w-1.5 h-1.5"
            style={{ backgroundColor: rank >= 4 ? '#fde047' : '#fb923c' }}
          />
          <span
            className="pointer-events-none absolute bottom-0 right-0 w-1.5 h-1.5"
            style={{ backgroundColor: rank >= 4 ? '#fde047' : '#fb923c' }}
          />
        </>
      )}
      {rank > 0 && size >= 34 && (
        <span
          className="pointer-events-none absolute top-0.5 right-0.5 px-1 leading-tight text-[8px] font-mono-num font-extrabold rounded-sm"
          style={{
            backgroundColor: rank >= 4 ? '#a21caf' : rank === 3 ? '#d97706' : '#0b0e14',
            color: rank >= 3 ? '#fef08a' : '#fbbf24',
            border: '1px solid rgba(251,191,36,0.75)',
          }}
        >
          {toRomanNumeral(rank)}
        </span>
      )}
    </div>
  );
};

interface HeroPortraitProps {
  heroClass: HeroClassId;
  size?: number;
  className?: string;
}

export const HeroPortrait: React.FC<HeroPortraitProps> = ({
  heroClass,
  size = 48,
  className = '',
}) => {
  const rowY = heroClass === 'warrior' ? '12%' : heroClass === 'mage' ? '50%' : '88%';
  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded border border-slate-700 bg-[#181a1f] ${className}`}
      style={{ width: size, height: size }}
    >
      <div
        className="w-full h-full pixelated"
        style={{
          backgroundImage: `url(${GENERATED_ASSETS.heroClasses})`,
          backgroundSize: '920% 325%',
          backgroundPosition: `2% ${rowY}`,
          backgroundRepeat: 'no-repeat',
        }}
      />
    </div>
  );
};
