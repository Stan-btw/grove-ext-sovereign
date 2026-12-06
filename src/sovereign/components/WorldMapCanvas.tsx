import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Castle,
  Compass,
  Crown,
  Dices,
  Eye,
  LocateFixed,
  Map as MapIcon,
  Mountain,
  ShieldAlert,
  Swords,
  Trees,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  generateDioramaMap,
  MAP_PRESET_LABELS,
  type DioramaBiome,
} from '../model/dioramaMapGen';
import type { Character, MapPreset, Province, SovereignWorldState } from '../model/types';
import { RANK_LABELS, TERRAIN_MODIFIERS } from '../model/weaponsAndTraits';
import {
  pickTileAtScreen,
  renderDioramaMap,
  type DioramaCamera,
} from './dioramaRenderer';

interface WorldMapCanvasProps {
  world: SovereignWorldState;
  onSelectProvince: (provinceId: string) => void;
  onDeclareWar: (provinceId: string) => void;
  onBuyOrUsurp: (provinceId: string) => void;
  onRegenerateMap?: (seed: number, preset: MapPreset) => void;
}

const BIOME_LABELS: Record<DioramaBiome, string> = {
  water: 'Océan',
  shallow: 'Eaux côtières',
  plains: 'Plaines fertiles',
  forest: 'Forêt profonde',
  hills: 'Collines',
  mountains: 'Hauts-Pics',
  ruins: 'Ruines antiques',
  fortress: 'Citadelle',
};

const INITIAL_CAMERA: DioramaCamera = { panX: 0, panY: 0, zoom: 1 };

export function WorldMapCanvas({
  world,
  onSelectProvince,
  onDeclareWar,
  onBuyOrUsurp,
  onRegenerateMap,
}: WorldMapCanvasProps) {
  const player = world.characters[world.playerCharacterId];
  const provinces = Object.values(world.provinces);
  const selectedProv: Province =
    world.provinces[world.selectedProvinceId] ?? provinces[0];
  const holder: Character | undefined = world.characters[selectedProv.holderId];
  const isPlayerOwned = selectedProv.holderId === player.id;
  const hasClaim = player.claims.includes(selectedProv.id);
  const hasHook = player.hooks.some((h) => h.targetId === selectedProv.holderId);
  const buyCost = hasHook ? 100 : 250;

  const mapSeed = world.mapSeed ?? 1066;
  const mapPreset: MapPreset = world.mapPreset ?? 'continent';

  const dioramaMap = useMemo(
    () => generateDioramaMap(world.provinces, mapSeed, mapPreset),
    // Regenerate geometry only when seed, preset, or province topology changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mapSeed, mapPreset, provinces.length]
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [viewport, setViewport] = useState({ width: 760, height: 520 });
  const [camera, setCamera] = useState<DioramaCamera>(INITIAL_CAMERA);
  const [showPoliticalOverlay, setShowPoliticalOverlay] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [hoveredInfo, setHoveredInfo] = useState<{
    provinceId: string | null;
    biome: DioramaBiome;
    isRiver: boolean;
    isRoad: boolean;
  } | null>(null);

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, origPanX: 0, origPanY: 0, moved: false });

  // Track container dimensions for crisp HiDPI canvas rendering
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width < 10 || rect.height < 10) return;
      setViewport({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Animation loop for subtle water shimmer, fluttering banners & selection pulse
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
    canvas.height = Math.max(1, Math.floor(viewport.height * dpr));

    let rafId = 0;
    const start = performance.now();

    const frame = (now: number) => {
      ctx.save();
      ctx.scale(dpr, dpr);
      renderDioramaMap(ctx, {
        world,
        map: dioramaMap,
        camera,
        width: viewport.width,
        height: viewport.height,
        hoveredProvinceId: hoveredInfo?.provinceId ?? null,
        showPoliticalOverlay,
        showLabels,
        timeSec: (now - start) / 1000,
      });
      ctx.restore();
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [world, dioramaMap, camera, viewport, hoveredInfo?.provinceId, showPoliticalOverlay, showLabels]);

  const getLocalCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: camera.panX,
      origPanY: camera.panY,
      moved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (drag.active) {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.hypot(dx, dy) > 4) {
        drag.moved = true;
      }
      setCamera((prev) => ({
        ...prev,
        panX: Math.max(-480, Math.min(480, drag.origPanX + dx)),
        panY: Math.max(-360, Math.min(360, drag.origPanY + dy)),
      }));
      return;
    }

    const { x, y } = getLocalCoords(e);
    const tile = pickTileAtScreen(x, y, dioramaMap, camera, viewport.width, viewport.height);
    if (!tile) {
      setHoveredInfo(null);
      return;
    }
    setHoveredInfo({
      provinceId: tile.provinceId,
      biome: tile.biome,
      isRiver: tile.isRiver,
      isRoad: tile.isRoad,
    });
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const wasDrag = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasDrag) return;

    const { x, y } = getLocalCoords(e);
    const tile = pickTileAtScreen(x, y, dioramaMap, camera, viewport.width, viewport.height);
    if (tile?.provinceId && world.provinces[tile.provinceId]) {
      onSelectProvince(tile.provinceId);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setCamera((prev) => ({
      ...prev,
      zoom: Math.max(0.65, Math.min(2.2, Number((prev.zoom * factor).toFixed(3)))),
    }));
  };

  const zoomBy = (delta: number) => {
    setCamera((prev) => ({
      ...prev,
      zoom: Math.max(0.65, Math.min(2.2, Number((prev.zoom + delta).toFixed(2)))),
    }));
  };

  const handleRollNewSeed = () => {
    if (!onRegenerateMap) return;
    const nextSeed = Math.floor(1000 + Math.random() * 89999);
    onRegenerateMap(nextSeed, mapPreset);
  };

  const handlePresetChange = (nextPreset: MapPreset) => {
    if (!onRegenerateMap || nextPreset === mapPreset) return;
    onRegenerateMap(mapSeed, nextPreset);
  };

  const hoveredProv = hoveredInfo?.provinceId ? world.provinces[hoveredInfo.provinceId] : null;
  const hoveredHolder = hoveredProv ? world.characters[hoveredProv.holderId] : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full min-h-0">
      {/* Interactive Isometric Diorama Map of the Realm */}
      <div className="lg:col-span-8 relative rounded-2xl border border-border/60 bg-card overflow-hidden flex flex-col min-h-[420px]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b border-border/40 text-xs">
          <div className="flex items-center gap-2 font-semibold">
            <Compass className="size-3.5 text-muted-foreground" />
            <span>Diorama Isométrique · Valdoria</span>
            <span className="font-mono text-[10px] text-muted-foreground rounded-md border border-border/60 px-1.5 py-0.5">
              #{mapSeed}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onRegenerateMap && (
              <>
                <div className="inline-flex items-center rounded-lg border border-border/60 bg-background/60 p-0.5 text-[10px]">
                  {(Object.keys(MAP_PRESET_LABELS) as MapPreset[]).map((presetKey) => (
                    <button
                      key={presetKey}
                      type="button"
                      onClick={() => handlePresetChange(presetKey)}
                      className={`px-2 py-0.5 rounded-md font-medium transition-colors cursor-pointer ${
                        mapPreset === presetKey
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                      title={MAP_PRESET_LABELS[presetKey].description}
                    >
                      {MAP_PRESET_LABELS[presetKey].label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleRollNewSeed}
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-background/70 px-2 py-1 text-[10px] font-medium text-foreground hover:bg-muted transition-colors cursor-pointer"
                  title="Générer une nouvelle carte aléatoire"
                >
                  <Dices className="size-3" />
                  <span>Aléatoire</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowPoliticalOverlay((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-medium transition-colors cursor-pointer ${
                showPoliticalOverlay
                  ? 'border-foreground/40 bg-muted/60 text-foreground'
                  : 'border-border/60 bg-background/60 text-muted-foreground hover:text-foreground'
              }`}
              title="Afficher / masquer les frontières politiques"
            >
              <MapIcon className="size-3" />
              <span>Frontières</span>
            </button>

            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-medium transition-colors cursor-pointer ${
                showLabels
                  ? 'border-foreground/40 bg-muted/60 text-foreground'
                  : 'border-border/60 bg-background/60 text-muted-foreground hover:text-foreground'
              }`}
              title="Afficher / masquer les noms de provinces"
            >
              <Eye className="size-3" />
              <span>Noms</span>
            </button>
          </div>
        </div>

        <div
          ref={containerRef}
          className="relative flex-1 w-full bg-background/80 select-none overflow-hidden"
        >
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={() => {
              dragRef.current.active = false;
              setHoveredInfo(null);
            }}
            onWheel={handleWheel}
            style={{ width: viewport.width, height: viewport.height }}
            className="block cursor-grab active:cursor-grabbing"
            aria-label="Carte diorama isométrique de Valdoria"
          />

          {/* Camera Zoom & Reset Floating Controls */}
          <div className="absolute top-3 right-3 flex flex-col gap-1 rounded-xl border border-border/60 bg-card/85 backdrop-blur-xs p-1">
            <button
              type="button"
              onClick={() => zoomBy(0.2)}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
              title="Zoom avant"
            >
              <ZoomIn className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => zoomBy(-0.2)}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
              title="Zoom arrière"
            >
              <ZoomOut className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setCamera(INITIAL_CAMERA)}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
              title="Recentrer le diorama"
            >
              <LocateFixed className="size-3.5" />
            </button>
          </div>

          {/* Hovered Tile HUD */}
          {hoveredInfo && (
            <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl border border-border/60 bg-card/90 backdrop-blur-xs px-3 py-1.5 text-[11px] shadow-xs">
              <div className="font-semibold text-foreground">
                {hoveredProv ? hoveredProv.name : BIOME_LABELS[hoveredInfo.biome]}
              </div>
              <div className="font-mono text-[10px] text-muted-foreground">
                {BIOME_LABELS[hoveredInfo.biome]}
                {hoveredInfo.isRiver ? ' · Fleuve' : ''}
                {hoveredInfo.isRoad ? ' · Route' : ''}
                {hoveredProv
                  ? ` · ${hoveredProv.holderId === player.id ? '★ Votre Domaine' : hoveredHolder?.name ?? 'Seigneur'}`
                  : ''}
              </div>
            </div>
          )}

          {/* Legend & Interaction Hint */}
          <div className="pointer-events-none absolute bottom-3 right-3 hidden sm:flex items-center gap-3 rounded-xl border border-border/50 bg-card/80 backdrop-blur-xs px-3 py-1.5 text-[10px] font-mono text-muted-foreground">
            <span>★ Vos Terres</span>
            <span>✦ Ruines</span>
            <span>Glisser · Molette</span>
          </div>
        </div>
      </div>

      {/* Selected Province Inspector & Feudal Actions */}
      <div className="lg:col-span-4 flex flex-col gap-3 min-h-0 overflow-y-auto">
        <div className="rounded-2xl border border-border/60 bg-card p-4 space-y-4">
          <div className="flex items-start justify-between gap-2 border-b border-border/40 pb-3">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                {selectedProv.kingdom} · {selectedProv.duchy}
              </div>
              <h3 className="text-base font-bold text-foreground mt-0.5">
                {selectedProv.name}
              </h3>
            </div>
            <span className="rounded-lg border border-border px-2.5 py-1 font-mono text-[10px]">
              {TERRAIN_MODIFIERS[selectedProv.terrain].label}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center font-mono">
            <div className="rounded-xl border border-border/50 bg-background/50 p-2">
              <div className="text-[10px] text-muted-foreground">Impôts/mois</div>
              <div className="text-sm font-semibold text-foreground">
                +{selectedProv.taxIncome} Or
              </div>
            </div>
            <div className="rounded-xl border border-border/50 bg-background/50 p-2">
              <div className="text-[10px] text-muted-foreground">Garnison</div>
              <div className="text-sm font-semibold text-foreground">
                {selectedProv.levySize} h.
              </div>
            </div>
            <div className="rounded-xl border border-border/50 bg-background/50 p-2">
              <div className="text-[10px] text-muted-foreground">Déf. Terrain</div>
              <div className="text-sm font-semibold text-foreground">
                +{TERRAIN_MODIFIERS[selectedProv.terrain].defBonus} Déf
              </div>
            </div>
          </div>

          {/* Holder Details */}
          {holder && (
            <div className="rounded-xl border border-border/50 bg-muted/20 p-3 text-xs space-y-1">
              <div className="text-[10px] font-mono uppercase text-muted-foreground">
                Seigneur Actuel
              </div>
              <div className="font-semibold text-foreground flex items-center justify-between">
                <span>
                  {holder.name} {holder.epithet ? `"${holder.epithet}"` : ''}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {RANK_LABELS[holder.rank]}
                </span>
              </div>
              <div className="font-mono text-[11px] text-muted-foreground">
                Martialité {holder.stats.martial} · Intrigue {holder.stats.intrigue} · Intendance{' '}
                {holder.stats.stewardship}
              </div>
            </div>
          )}

          {/* Military & Political Actions on Province */}
          {!isPlayerOwned ? (
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => onDeclareWar(selectedProv.id)}
                className="w-full flex items-center justify-between rounded-xl bg-primary px-3.5 py-2.5 text-xs font-semibold text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Swords className="size-4" />
                  <span>
                    {hasClaim
                      ? 'Déclarer une Guerre de Conquête (Bataille Fire Emblem)'
                      : 'Attaquer & Conquérir par les Armes (Bataille Fire Emblem)'}
                  </span>
                </span>
              </button>

              <button
                type="button"
                disabled={player.gold < buyCost}
                onClick={() => onBuyOrUsurp(selectedProv.id)}
                className="w-full flex items-center justify-between rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs font-medium text-foreground hover:bg-muted/50 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Crown className="size-4 text-muted-foreground" />
                  <span>
                    {hasHook
                      ? 'Usurper via Hameçon Secret (Hook)'
                      : 'Acheter la Charte Seigneuriale'}
                  </span>
                </span>
                <span className="font-mono text-[11px]">{buyCost} Or</span>
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-border/60 bg-muted/30 p-3 text-xs text-muted-foreground flex items-center gap-2">
              <Castle className="size-4 text-foreground shrink-0" />
              <span>
                Cette province appartient à votre domaine. Gérez ses bâtiments dans l’onglet{' '}
                <strong className="text-foreground">Cour & Intrigues</strong>.
              </span>
            </div>
          )}
        </div>

        {/* Terrain Tactical Preview for Fire Emblem Battles */}
        <div className="rounded-2xl border border-border/60 bg-card p-4 text-xs space-y-2">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            {selectedProv.terrain === 'forest' ? (
              <Trees className="size-3.5" />
            ) : selectedProv.terrain === 'mountains' ? (
              <Mountain className="size-3.5" />
            ) : (
              <ShieldAlert className="size-3.5" />
            )}
            <span>Impact Tactique (Grille Fire Emblem)</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            En cas de bataille dans <strong>{selectedProv.name}</strong>, les cases centrales de type{' '}
            <strong>{TERRAIN_MODIFIERS[selectedProv.terrain].label}</strong> octroient{' '}
            <span className="font-mono text-foreground">
              +{TERRAIN_MODIFIERS[selectedProv.terrain].defBonus} Défense
            </span>{' '}
            et{' '}
            <span className="font-mono text-foreground">
              +{TERRAIN_MODIFIERS[selectedProv.terrain].avoidBonus}% Esquive
            </span>{' '}
            aux unités qui les occupent.
          </p>
        </div>
      </div>
    </div>
  );
}
