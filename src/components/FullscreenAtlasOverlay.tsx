import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Globe,
  MapPin,
  Minimize2,
  Minus,
  Navigation,
  Plus,
  X,
} from 'lucide-react';
import { BIOME_META } from '../game/data';
import { GameEngine } from '../game/engine';
import { PlayerState } from '../game/types';
import { OVERWORLD_ENCOUNTERS } from '../game/worldEncounters';
import {
  DUNGEONS,
  getOverworldThreatInfo,
  sampleBiomeAt,
  SANCTUARY_TX,
  SANCTUARY_TY,
  SETTLEMENTS,
  TILE_SIZE,
  WORLD_H,
  WORLD_W,
} from '../game/worldGen';

export type AtlasSelection = { kind: 'settlement' | 'dungeon' | 'encounter'; id: string };

interface FullscreenAtlasOverlayProps {
  engine: GameEngine;
  player: PlayerState;
  initialSelected?: AtlasSelection | null;
  onClose: () => void;
  onFastTravelTo: (tx: number, ty: number, label: string) => void;
}

const MIN_ZOOM = 1.0;
const MAX_ZOOM = 20.0;

export const FullscreenAtlasOverlay: React.FC<FullscreenAtlasOverlayProps> = ({
  engine,
  player,
  initialSelected = null,
  onClose,
  onFastTravelTo,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const pos = engine.getSaveablePosition();
  const playerTx = Math.floor(pos.x / TILE_SIZE);
  const playerTy = Math.floor(pos.y / TILE_SIZE);

  const [centerTx, setCenterTx] = useState<number>(SANCTUARY_TX);
  const [centerTy, setCenterTy] = useState<number>(SANCTUARY_TY - 20);
  const [zoom, setZoom] = useState<number>(1.9);
  const [selectedLoc, setSelectedLoc] = useState<AtlasSelection | null>(initialSelected);
  const [hoverLoc, setHoverLoc] = useState<AtlasSelection | null>(null);
  const [cursorTile, setCursorTile] = useState<{ tx: number; ty: number } | null>(null);

  // Layer toggles
  const [showRings, setShowRings] = useState(true);
  const [showRoads, setShowRoads] = useState(true);
  const [showDungeons, setShowDungeons] = useState(true);
  const [showEncounters, setShowEncounters] = useState(true);
  const [showLabels, setShowLabels] = useState(true);

  // Viewport size tracking
  const [viewSize, setViewSize] = useState<{ w: number; h: number }>({ w: 1200, h: 720 });

  // Drag state ref
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    startCenterTx: number;
    startCenterTy: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startCenterTx: SANCTUARY_TX,
    startCenterTy: SANCTUARY_TY,
    moved: false,
  });

  // Track container size cleanly
  useEffect(() => {
    const updateSize = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setViewSize({
        w: Math.max(320, Math.floor(rect.width)),
        h: Math.max(240, Math.floor(rect.height)),
      });
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // ESC closes fullscreen atlas
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const getPxPerTile = useCallback(
    (z: number) => (Math.min(viewSize.w, viewSize.h) / WORLD_W) * z,
    [viewSize.w, viewSize.h]
  );

  const screenToTile = useCallback(
    (clientX: number, clientY: number, z = zoom, cTx = centerTx, cTy = centerTy) => {
      const canvas = canvasRef.current;
      if (!canvas) return { tx: SANCTUARY_TX, ty: SANCTUARY_TY };
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const pxPerTile = getPxPerTile(z);
      return {
        tx: cTx + (sx - rect.width * 0.5) / pxPerTile,
        ty: cTy + (sy - rect.height * 0.5) / pxPerTile,
      };
    },
    [zoom, centerTx, centerTy, getPxPerTile]
  );

  const findPoiNear = useCallback(
    (tx: number, ty: number): AtlasSelection | null => {
      const pxPerTile = getPxPerTile(zoom);
      const hitRadiusTiles = Math.max(10, 18 / Math.max(0.05, pxPerTile));
      let best: { kind: AtlasSelection['kind']; id: string; dist: number } | null = null;

      for (const s of SETTLEMENTS) {
        const dist = Math.hypot(s.tx - tx, s.ty - ty);
        if (dist < hitRadiusTiles && (!best || dist < best.dist)) {
          best = { kind: 'settlement', id: s.id, dist };
        }
      }
      if (showDungeons) {
        for (const d of DUNGEONS) {
          if (d.kind === 'interior' && zoom < 4.5) continue;
          const dist = Math.hypot(d.tx - tx, d.ty - ty);
          if (dist < hitRadiusTiles && (!best || dist < best.dist)) {
            best = { kind: 'dungeon', id: d.id, dist };
          }
        }
      }
      if (showEncounters) {
        for (const enc of OVERWORLD_ENCOUNTERS) {
          const dist = Math.hypot(enc.tx - tx, enc.ty - ty);
          if (dist < hitRadiusTiles && (!best || dist < best.dist)) {
            best = { kind: 'encounter', id: enc.id, dist };
          }
        }
      }
      return best ? { kind: best.kind, id: best.id } : null;
    },
    [zoom, showDungeons, showEncounters, getPxPerTile]
  );

  // Render crisp retina-ready canvas whenever viewport/layers change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.floor(viewSize.w * dpr);
    const targetH = Math.floor(viewSize.h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    engine.renderAtlasViewport(ctx, viewSize.w, viewSize.h, {
      centerTx,
      centerTy,
      zoom,
      showRings,
      showRoads,
      showLabels,
      showEncounters,
      showDungeons,
      selectedLoc,
      hoverLoc,
    });
    ctx.restore();
  }, [
    engine,
    viewSize,
    centerTx,
    centerTy,
    zoom,
    showRings,
    showRoads,
    showLabels,
    showEncounters,
    showDungeons,
    selectedLoc,
    hoverLoc,
  ]);

  const clampCenter = (tx: number, ty: number) => ({
    tx: Math.max(0, Math.min(WORLD_W, tx)),
    ty: Math.max(0, Math.min(WORLD_H, ty)),
  });

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.22 : 1 / 1.22;
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom * factor));
    if (nextZoom === zoom) return;

    // Anchor zoom smoothly to cursor tile
    const before = screenToTile(e.clientX, e.clientY, zoom, centerTx, centerTy);
    const canvas = canvasRef.current;
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const nextPxPerTile = getPxPerTile(nextZoom);
      const nextCenter = clampCenter(
        before.tx - (sx - rect.width * 0.5) / nextPxPerTile,
        before.ty - (sy - rect.height * 0.5) / nextPxPerTile
      );
      setCenterTx(nextCenter.tx);
      setCenterTy(nextCenter.ty);
    }
    setZoom(nextZoom);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startCenterTx: centerTx,
      startCenterTy: centerTy,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (drag.active && drag.pointerId === e.pointerId) {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.hypot(dx, dy) > 4) {
        drag.moved = true;
      }
      if (drag.moved) {
        const pxPerTile = getPxPerTile(zoom);
        const next = clampCenter(
          drag.startCenterTx - dx / pxPerTile,
          drag.startCenterTy - dy / pxPerTile
        );
        setCenterTx(next.tx);
        setCenterTy(next.ty);
        return;
      }
    }

    const tile = screenToTile(e.clientX, e.clientY);
    const clampedTx = Math.max(0, Math.min(WORLD_W - 1, Math.round(tile.tx)));
    const clampedTy = Math.max(0, Math.min(WORLD_H - 1, Math.round(tile.ty)));
    setCursorTile({ tx: clampedTx, ty: clampedTy });
    setHoverLoc(findPoiNear(tile.tx, tile.ty));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    drag.active = false;
    if (!drag.moved) {
      const tile = screenToTile(e.clientX, e.clientY);
      setSelectedLoc(findPoiNear(tile.tx, tile.ty));
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const tile = screenToTile(e.clientX, e.clientY);
    const nextZoom = Math.min(MAX_ZOOM, zoom * 1.65);
    const clamped = clampCenter(tile.tx, tile.ty);
    setCenterTx(clamped.tx);
    setCenterTy(clamped.ty);
    setZoom(nextZoom);
  };

  const selectedSettlement =
    selectedLoc?.kind === 'settlement' ? SETTLEMENTS.find((s) => s.id === selectedLoc.id) : null;
  const selectedDungeon =
    selectedLoc?.kind === 'dungeon' ? DUNGEONS.find((d) => d.id === selectedLoc.id) : null;
  const selectedEncounter =
    selectedLoc?.kind === 'encounter' ? OVERWORLD_ENCOUNTERS.find((e) => e.id === selectedLoc.id) : null;

  const hoverName = hoverLoc
    ? hoverLoc.kind === 'settlement'
      ? SETTLEMENTS.find((s) => s.id === hoverLoc.id)?.name
      : hoverLoc.kind === 'dungeon'
        ? DUNGEONS.find((d) => d.id === hoverLoc.id)?.name
        : OVERWORLD_ENCOUNTERS.find((e) => e.id === hoverLoc.id)?.name
    : null;

  const cursorBiome = cursorTile ? BIOME_META[sampleBiomeAt(cursorTile.tx, cursorTile.ty)] : null;
  const cursorThreat = cursorTile
    ? getOverworldThreatInfo(cursorTile.tx, cursorTile.ty, player.worldIndex ?? 0)
    : null;

  const clearedIds = player.clearedDungeonIds ?? [];

  return (
    <div className="fixed inset-0 z-50 bg-[#06090f] flex flex-col select-none">
      {/* Top Cartographer Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-[#0d121d] border-b border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="font-display text-sm sm:text-base font-bold text-amber-300 whitespace-nowrap">
            Královský velký atlas
          </h2>
          <span className="hidden md:inline text-xs text-stone-400">
            Kolečko = přiblížení · Tažení myší = posuv · Klik = výběr lokace
          </span>
        </div>

        {/* Presets & Zoom Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1 bg-[#080c14] p-0.5 rounded border border-slate-800">
            <button
              onClick={() => {
                setCenterTx(playerTx);
                setCenterTy(playerTy);
                setZoom(Math.max(zoom, 10.5));
              }}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-stone-200 hover:bg-slate-800 rounded cursor-pointer"
              title="Vycentrovat na pozici hráče v leteckém detailu"
            >
              <Crosshair className="w-3.5 h-3.5 text-sky-400" />
              Hráč
            </button>
            <button
              onClick={() => setZoom((z) => (z >= 9 ? 14.0 : 10.5))}
              className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                zoom >= 9
                  ? 'bg-emerald-500/90 text-[#0b0e14] font-bold'
                  : 'text-stone-200 hover:bg-slate-800'
              }`}
              title="Letecký detail budov, stromů a biomů (9× a více)"
            >
              Detail 10×
            </button>
            <button
              onClick={() => {
                setCenterTx(SANCTUARY_TX);
                setCenterTy(SANCTUARY_TY - 20);
                setZoom(1.9);
              }}
              className="px-2 py-1 text-[11px] font-medium text-stone-200 hover:bg-slate-800 rounded cursor-pointer"
            >
              Království
            </button>
            <button
              onClick={() => {
                setCenterTx(WORLD_W / 2);
                setCenterTy(WORLD_H / 2);
                setZoom(1.0);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-stone-200 hover:bg-slate-800 rounded cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-amber-400" />
              2000×2000
            </button>
          </div>

          <div className="flex items-center gap-1 bg-[#080c14] p-0.5 rounded border border-slate-800">
            <button
              onClick={() => setZoom((z) => Math.max(MIN_ZOOM, +(z / 1.35).toFixed(2)))}
              className="p-1.5 text-stone-300 hover:text-white hover:bg-slate-800 rounded cursor-pointer"
              aria-label="Oddálit"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 text-[11px] font-mono-num text-amber-300 min-w-[44px] text-center">
              {zoom.toFixed(1)}×
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(MAX_ZOOM, +(z * 1.35).toFixed(2)))}
              className="p-1.5 text-stone-300 hover:text-white hover:bg-slate-800 rounded cursor-pointer"
              aria-label="Přiblížit"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Layer Toggles */}
          <div className="hidden lg:flex items-center gap-1 bg-[#080c14] p-0.5 rounded border border-slate-800">
            {[
              { label: 'Kruhy', active: showRings, toggle: () => setShowRings((v) => !v) },
              { label: 'Cesty', active: showRoads, toggle: () => setShowRoads((v) => !v) },
              { label: 'Dungeony', active: showDungeons, toggle: () => setShowDungeons((v) => !v) },
              { label: 'Tábory', active: showEncounters, toggle: () => setShowEncounters((v) => !v) },
              { label: 'Názvy', active: showLabels, toggle: () => setShowLabels((v) => !v) },
            ].map((l) => (
              <button
                key={l.label}
                onClick={l.toggle}
                className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                  l.active ? 'bg-amber-500/90 text-[#0b0e14]' : 'text-stone-400 hover:text-white'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>

          <button
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-stone-100 rounded border border-slate-700 cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            Zavřít
          </button>
        </div>
      </div>

      {/* Main Full-Viewport Interactive Canvas */}
      <div ref={containerRef} className="relative flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDoubleClick={handleDoubleClick}
          className="w-full h-full block touch-none cursor-grab active:cursor-grabbing"
        />

        {/* Bottom-Center Live Cursor Coordinate & Threat Strip */}
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 bg-[#0b101b]/92 border border-slate-700/80 rounded-lg px-3.5 py-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-xs shadow-lg max-w-[92vw]">
          {cursorTile && cursorBiome && cursorThreat ? (
            <>
              <span className="font-mono-num text-amber-300">
                [{cursorTile.tx}, {cursorTile.ty}]
              </span>
              <span className="text-stone-200 font-medium">{cursorBiome.name}</span>
              <span className="font-mono-num" style={{ color: cursorThreat.color }}>
                {cursorThreat.ringLabel}
                {cursorThreat.ring > 0
                  ? ` (Úr. ${cursorThreat.minLevel}–${cursorThreat.maxLevel})`
                  : ''}
              </span>
              {hoverName && (
                <span className="text-sky-300 font-bold truncate max-w-[240px]">
                  · {hoverName}
                </span>
              )}
              <span className={zoom >= 9 ? 'text-emerald-400 font-semibold' : 'text-stone-500'}>
                · {zoom >= 9 ? 'Letecký detail budov a biomů' : 'Přibliž na 9×+ pro letecký detail'}
              </span>
            </>
          ) : (
            <span className="text-stone-400">
              Pozice hráče: [{playerTx}, {playerTy}] · Přibliž kolečkem na 9×+ pro detailní letecký pohled na budovy a biomy
            </span>
          )}
        </div>

        {/* Floating Inspector & Fast-Travel Card when a POI is clicked */}
        {(selectedSettlement || selectedDungeon || selectedEncounter) && (
          <div className="absolute top-3 left-3 w-80 max-w-[calc(100vw-24px)] bg-[#0e1524]/95 border border-amber-500/70 rounded-xl p-3.5 space-y-2.5 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-bold text-stone-100 leading-snug">
                  {selectedSettlement
                    ? selectedSettlement.name
                    : selectedDungeon
                      ? selectedDungeon.name
                      : selectedEncounter?.name}
                </div>
                <div className="text-[11px] font-mono-num text-amber-400 mt-0.5">
                  {selectedSettlement
                    ? selectedSettlement.recommendedLevel
                    : selectedDungeon
                      ? `${selectedDungeon.recommendedLevel}${
                          clearedIds.includes(selectedDungeon.id) ? ' · Vyčištěno' : ''
                        }`
                      : selectedEncounter
                        ? `Úr. ${selectedEncounter.levelBase}+ · ${
                            selectedEncounter.kind === 'war_camp' ? 'Válečný tábor' : 'Vesnice duchů'
                          }`
                        : ''}
                </div>
              </div>
              <button
                onClick={() => setSelectedLoc(null)}
                className="p-1 text-stone-400 hover:text-white rounded hover:bg-slate-800 cursor-pointer"
                aria-label="Zavřít detail"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed">
              {selectedSettlement
                ? selectedSettlement.description
                : selectedDungeon
                  ? selectedDungeon.subtitle
                  : selectedEncounter
                    ? `Velitel: ${selectedEncounter.captainName} · Posádka: ${selectedEncounter.garrison.length + 1} nepřátel · Příběhový dopis: ${selectedEncounter.loreLabel}`
                    : ''}
            </p>

            {(() => {
              const target = selectedSettlement ?? selectedDungeon ?? selectedEncounter;
              if (!target) return null;
              const dist = Math.round(Math.hypot(target.tx - playerTx, target.ty - playerTy));
              return (
                <div className="flex items-center justify-between text-[11px] font-mono-num text-stone-400 pt-1 border-t border-slate-800">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-amber-400" /> [{target.tx}, {target.ty}]
                  </span>
                  <span>Vzdálenost: {dist} m</span>
                </div>
              );
            })()}

            <button
              onClick={() => {
                if (selectedSettlement) {
                  onFastTravelTo(selectedSettlement.tx, selectedSettlement.ty + 4, selectedSettlement.name);
                } else if (selectedDungeon) {
                  onFastTravelTo(selectedDungeon.tx, selectedDungeon.ty + 3, selectedDungeon.name);
                } else if (selectedEncounter) {
                  onFastTravelTo(
                    selectedEncounter.tx,
                    selectedEncounter.ty + selectedEncounter.pad + 2,
                    selectedEncounter.name
                  );
                }
                onClose();
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0b0e14] rounded-md cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              Cestovat na toto místo
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
