import type { DioramaBiome, DioramaMapData, DioramaTile } from '../model/dioramaMapGen';
import type { Province, SovereignWorldState } from '../model/types';

export interface DioramaCamera {
  panX: number;
  panY: number;
  zoom: number;
}

export interface DioramaRenderOptions {
  world: SovereignWorldState;
  map: DioramaMapData;
  camera: DioramaCamera;
  width: number;
  height: number;
  hoveredProvinceId: string | null;
  showPoliticalOverlay: boolean;
  showLabels: boolean;
  timeSec: number;
}

const BASE_TILE_W = 34;
const BASE_TILE_H = 17;
const BASE_ELEV_STEP = 10.5;
const BASE_PLINTH_DEPTH = 20;

const HOUSE_COLORS: Record<string, { fill: string; border: string; banner: string }> = {
  house_player: { fill: 'rgba(234, 179, 8, 0.24)', border: '#f5c84c', banner: '#f5c84c' },
  house_valdor: { fill: 'rgba(196, 69, 69, 0.20)', border: '#d96b6b', banner: '#c44545' },
  house_blackthorn: { fill: 'rgba(139, 92, 246, 0.20)', border: '#a78bfa', banner: '#7c5ce0' },
  house_frostbane: { fill: 'rgba(75, 139, 191, 0.22)', border: '#6baee0', banner: '#4b8bbf' },
};

const DEFAULT_HOUSE_COLOR = {
  fill: 'rgba(181, 122, 68, 0.20)',
  border: '#d19862',
  banner: '#b57a44',
};

const BIOME_PALETTE: Record<DioramaBiome, { top: string; left: string; right: string }> = {
  water: { top: '#1d3c4f', left: '#132836', right: '#0d1d28' },
  shallow: { top: '#2c5c73', left: '#1a3a4a', right: '#132b38' },
  plains: { top: '#738a57', left: '#564c3d', right: '#3d362b' },
  forest: { top: '#4e6c47', left: '#494235', right: '#342f26' },
  hills: { top: '#7d835d', left: '#605a50', right: '#45413a' },
  mountains: { top: '#767b82', left: '#585c63', right: '#3f4248' },
  ruins: { top: '#8d8068', left: '#685e4c', right: '#4a4337' },
  fortress: { top: '#81848a', left: '#5c5f66', right: '#43454a' },
};

export function getHouseColor(houseId: string | undefined, isPlayer: boolean) {
  if (isPlayer) return HOUSE_COLORS.house_player;
  if (houseId && HOUSE_COLORS[houseId]) return HOUSE_COLORS[houseId];
  return DEFAULT_HOUSE_COLOR;
}

export function getIsoMetrics(camera: DioramaCamera, width: number, height: number, mapSize: number) {
  const tileW = BASE_TILE_W * camera.zoom;
  const tileH = BASE_TILE_H * camera.zoom;
  const elevStep = BASE_ELEV_STEP * camera.zoom;
  const plinthDepth = BASE_PLINTH_DEPTH * camera.zoom;
  const originX = width / 2 + camera.panX;
  const originY = height / 2 - (mapSize * tileH) / 2 + 22 * camera.zoom + camera.panY;
  return { tileW, tileH, elevStep, plinthDepth, originX, originY };
}

export function gridToIso(
  gx: number,
  gy: number,
  elevation: number,
  metrics: ReturnType<typeof getIsoMetrics>
): { cx: number; cy: number; baseCy: number } {
  const cx = metrics.originX + (gx - gy) * (metrics.tileW / 2);
  const baseCy = metrics.originY + (gx + gy) * (metrics.tileH / 2);
  const cy = baseCy - elevation * metrics.elevStep;
  return { cx, cy, baseCy };
}

export function pickTileAtScreen(
  sx: number,
  sy: number,
  map: DioramaMapData,
  camera: DioramaCamera,
  width: number,
  height: number
): DioramaTile | null {
  const metrics = getIsoMetrics(camera, width, height, map.size);
  const halfW = metrics.tileW / 2;
  const halfH = metrics.tileH / 2;

  // Iterate front-to-back so elevated foreground tiles win occlusion
  for (let sum = (map.size - 1) * 2; sum >= 0; sum--) {
    const minX = Math.max(0, sum - (map.size - 1));
    const maxX = Math.min(map.size - 1, sum);
    for (let gx = minX; gx <= maxX; gx++) {
      const gy = sum - gx;
      const tile = map.tiles[gy][gx];
      const { cx, cy } = gridToIso(gx, gy, tile.elevation, metrics);
      const dx = Math.abs(sx - cx) / halfW;
      const dy = Math.abs(sy - cy) / halfH;
      if (dx + dy <= 1.05) {
        return tile;
      }
    }
  }
  return null;
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number
) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - halfH);
  ctx.lineTo(cx + halfW, cy);
  ctx.lineTo(cx, cy + halfH);
  ctx.lineTo(cx - halfW, cy);
  ctx.closePath();
}

function drawDioramaShadow(
  ctx: CanvasRenderingContext2D,
  mapSize: number,
  metrics: ReturnType<typeof getIsoMetrics>
) {
  const top = gridToIso(0, 0, 0, metrics);
  const right = gridToIso(mapSize - 1, 0, 0, metrics);
  const bottom = gridToIso(mapSize - 1, mapSize - 1, 0, metrics);
  const left = gridToIso(0, mapSize - 1, 0, metrics);
  const drop = metrics.plinthDepth + 14 * (metrics.tileW / BASE_TILE_W);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(top.cx, top.baseCy - metrics.tileH / 2 + drop);
  ctx.lineTo(right.cx + metrics.tileW / 2, right.baseCy + drop);
  ctx.lineTo(bottom.cx, bottom.baseCy + metrics.tileH / 2 + drop);
  ctx.lineTo(left.cx - metrics.tileW / 2, left.baseCy + drop);
  ctx.closePath();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.filter = 'blur(14px)';
  ctx.fill();
  ctx.restore();
}

function drawTileBlock(
  ctx: CanvasRenderingContext2D,
  tile: DioramaTile,
  metrics: ReturnType<typeof getIsoMetrics>,
  isRimFrontLeft: boolean,
  isRimFrontRight: boolean,
  timeSec: number
) {
  const halfW = metrics.tileW / 2;
  const halfH = metrics.tileH / 2;
  const { cx, cy, baseCy } = gridToIso(tile.gx, tile.gy, tile.elevation, metrics);
  const pal = BIOME_PALETTE[tile.biome];

  // Subtle animated wave bob on water tiles
  const waveOffset = tile.isWater
    ? Math.sin(timeSec * 1.8 + tile.gx * 0.55 + tile.gy * 0.4) * 0.7 * (metrics.tileW / BASE_TILE_W)
    : 0;
  const topY = cy + waveOffset;
  const bottomY = baseCy + metrics.plinthDepth;

  // Draw left & right extruded faces when elevated or on front diorama rim
  const drawSides = !tile.isWater || isRimFrontLeft || isRimFrontRight;
  if (drawSides) {
    // Left face (W -> S)
    ctx.beginPath();
    ctx.moveTo(cx - halfW, topY);
    ctx.lineTo(cx, topY + halfH);
    ctx.lineTo(cx, bottomY + halfH);
    ctx.lineTo(cx - halfW, bottomY);
    ctx.closePath();
    ctx.fillStyle = pal.left;
    ctx.fill();

    // Right face (S -> E)
    ctx.beginPath();
    ctx.moveTo(cx, topY + halfH);
    ctx.lineTo(cx + halfW, topY);
    ctx.lineTo(cx + halfW, bottomY);
    ctx.lineTo(cx, bottomY + halfH);
    ctx.closePath();
    ctx.fillStyle = pal.right;
    ctx.fill();

    // Bedrock cutaway stripe at the very bottom of the diorama slab
    if (isRimFrontLeft || isRimFrontRight) {
      const rockH = metrics.plinthDepth * 0.42;
      if (isRimFrontLeft) {
        ctx.beginPath();
        ctx.moveTo(cx - halfW, bottomY - rockH);
        ctx.lineTo(cx, bottomY + halfH - rockH);
        ctx.lineTo(cx, bottomY + halfH);
        ctx.lineTo(cx - halfW, bottomY);
        ctx.closePath();
        ctx.fillStyle = '#25262b';
        ctx.fill();
      }
      if (isRimFrontRight) {
        ctx.beginPath();
        ctx.moveTo(cx, bottomY + halfH - rockH);
        ctx.lineTo(cx + halfW, bottomY - rockH);
        ctx.lineTo(cx + halfW, bottomY);
        ctx.lineTo(cx, bottomY + halfH);
        ctx.closePath();
        ctx.fillStyle = '#18191d';
        ctx.fill();
      }
    }
  }

  // Top face
  drawDiamond(ctx, cx, topY, halfW + 0.35, halfH + 0.25);
  ctx.fillStyle = pal.top;
  ctx.fill();

  // Subtle per-tile shading variation for organic texture
  if (!tile.isWater) {
    const shade = (tile.propSeed - 0.5) * 0.12;
    ctx.fillStyle = shade > 0 ? `rgba(255,255,255,${shade})` : `rgba(0,0,0,${-shade})`;
    ctx.fill();
  } else if (tile.biome === 'shallow') {
    const shimmer = 0.08 + 0.06 * Math.sin(timeSec * 2.4 + tile.gx * 0.9 - tile.gy * 0.7);
    ctx.fillStyle = `rgba(186, 230, 253, ${shimmer})`;
    ctx.fill();
  }

  // River overlay
  if (tile.isRiver && !tile.isWater) {
    drawDiamond(ctx, cx, topY, halfW * 0.58, halfH * 0.58);
    ctx.fillStyle = '#336c87';
    ctx.fill();
  }

  // Road / Bridge
  if (tile.isRoad) {
    const rW = halfW * (tile.isBridge ? 0.52 : 0.42);
    const rH = halfH * (tile.isBridge ? 0.52 : 0.42);
    drawDiamond(ctx, cx, topY, rW, rH);
    ctx.fillStyle = tile.isBridge ? '#8b6a48' : '#b7a88c';
    ctx.fill();
  }

  // Subtle top-face crisp edge
  ctx.strokeStyle = tile.isWater ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 0.6;
  ctx.stroke();

  return { cx, cy: topY };
}

function drawTileOverlayAndBorders(
  ctx: CanvasRenderingContext2D,
  tile: DioramaTile,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  color: { fill: string; border: string },
  isSelected: boolean,
  isHovered: boolean,
  showPoliticalOverlay: boolean,
  timeSec: number
) {
  if (showPoliticalOverlay || isSelected || isHovered) {
    drawDiamond(ctx, cx, cy, halfW, halfH);
    if (isSelected) {
      const pulse = 0.24 + 0.08 * Math.sin(timeSec * 3.5);
      ctx.fillStyle = `rgba(255, 248, 220, ${pulse})`;
      ctx.fill();
    } else if (isHovered) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fill();
    } else if (showPoliticalOverlay) {
      ctx.fillStyle = color.fill;
      ctx.fill();
    }
  }

  // Territory border strokes on exposed edges
  if (showPoliticalOverlay || isSelected || isHovered) {
    const { n, e, s, w } = tile.borderEdges;
    if (!n && !e && !s && !w) return;
    ctx.save();
    ctx.strokeStyle = isSelected ? '#fff7d6' : isHovered ? '#ffffff' : color.border;
    ctx.lineWidth = isSelected ? 2.4 : isHovered ? 1.8 : 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (n) {
      ctx.moveTo(cx - halfW, cy);
      ctx.lineTo(cx, cy - halfH);
    }
    if (e) {
      ctx.moveTo(cx, cy - halfH);
      ctx.lineTo(cx + halfW, cy);
    }
    if (s) {
      ctx.moveTo(cx + halfW, cy);
      ctx.lineTo(cx, cy + halfH);
    }
    if (w) {
      ctx.moveTo(cx, cy + halfH);
      ctx.lineTo(cx - halfW, cy);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawTileProps(
  ctx: CanvasRenderingContext2D,
  tile: DioramaTile,
  cx: number,
  cy: number,
  scale: number,
  timeSec: number
) {
  if (tile.isWater || tile.isCapital || tile.isRoad || tile.isRiver) return;

  if (tile.biome === 'mountains') {
    const h = (13 + tile.propSeed * 11) * scale;
    const w = (10 + tile.propSeed * 4) * scale;
    // Left sunlit rock slope
    ctx.beginPath();
    ctx.moveTo(cx, cy - h);
    ctx.lineTo(cx - w, cy + 2 * scale);
    ctx.lineTo(cx, cy + 5 * scale);
    ctx.closePath();
    ctx.fillStyle = '#898f96';
    ctx.fill();
    // Right shadowed rock slope
    ctx.beginPath();
    ctx.moveTo(cx, cy - h);
    ctx.lineTo(cx, cy + 5 * scale);
    ctx.lineTo(cx + w, cy + 2 * scale);
    ctx.closePath();
    ctx.fillStyle = '#53575e';
    ctx.fill();
    // Snow cap
    if (tile.elevation > 2.35) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - h);
      ctx.lineTo(cx - w * 0.42, cy - h * 0.45);
      ctx.lineTo(cx, cy - h * 0.34);
      ctx.lineTo(cx + w * 0.42, cy - h * 0.46);
      ctx.closePath();
      ctx.fillStyle = '#e7edf2';
      ctx.fill();
    }
    return;
  }

  if (tile.biome === 'forest') {
    const count = tile.propSeed > 0.55 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const ox = (i === 0 ? -5 : i === 1 ? 5 : 0) * scale;
      const oy = (i === 2 ? -3 : 1.5) * scale;
      const th = (9.5 + ((tile.propSeed * (i + 3)) % 1) * 4) * scale;
      const tw = 4.2 * scale;
      // Trunk
      ctx.fillStyle = '#4b3828';
      ctx.fillRect(cx + ox - 0.8 * scale, cy + oy - 1 * scale, 1.6 * scale, 3 * scale);
      // Pine canopy
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - th);
      ctx.lineTo(cx + ox - tw, cy + oy);
      ctx.lineTo(cx + ox + tw, cy + oy);
      ctx.closePath();
      ctx.fillStyle = i === 1 ? '#2d4d34' : '#3b6241';
      ctx.fill();
    }
    return;
  }

  if (tile.biome === 'ruins' && tile.propSeed > 0.35) {
    // Weathered stone pillars
    ctx.fillStyle = '#cfc5b0';
    ctx.fillRect(cx - 4.5 * scale, cy - 7 * scale, 2.2 * scale, 7 * scale);
    ctx.fillRect(cx + 2 * scale, cy - 5 * scale, 2.2 * scale, 5 * scale);
    // Subtle golden glint
    const glint = 0.35 + 0.3 * Math.sin(timeSec * 3 + tile.gx);
    ctx.fillStyle = `rgba(250, 204, 21, ${glint})`;
    ctx.beginPath();
    ctx.arc(cx, cy - 8.5 * scale, 1.4 * scale, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (tile.biome === 'plains' && tile.propSeed > 0.78) {
    // Tiny hamlet cottage
    ctx.fillStyle = '#d4c9b4';
    ctx.fillRect(cx - 2.5 * scale, cy - 3.5 * scale, 5 * scale, 3.5 * scale);
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6.5 * scale);
    ctx.lineTo(cx - 3.5 * scale, cy - 3.5 * scale);
    ctx.lineTo(cx + 3.5 * scale, cy - 3.5 * scale);
    ctx.closePath();
    ctx.fillStyle = '#9c523b';
    ctx.fill();
  }
}

function drawCastle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  prov: Province,
  bannerColor: string,
  isPlayerHere: boolean,
  timeSec: number
) {
  const tiers = Math.max(1, Math.min(4, prov.fortLevel));
  const baseW = (11 + tiers * 1.6) * scale;
  const wallH = (8 + tiers * 1.8) * scale;

  // Cast shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx + 2 * scale, cy + 2 * scale, baseW * 0.72, baseW * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  // Curtain wall / keep body (left sunlit, right shadowed)
  ctx.fillStyle = '#c8c4bc';
  ctx.fillRect(cx - baseW * 0.5, cy - wallH, baseW * 0.52, wallH);
  ctx.fillStyle = '#96928b';
  ctx.fillRect(cx, cy - wallH, baseW * 0.5, wallH);

  // Central donjon tower
  const towerW = baseW * 0.42;
  const towerH = wallH + (5 + tiers * 1.5) * scale;
  ctx.fillStyle = '#dad6ce';
  ctx.fillRect(cx - towerW / 2, cy - towerH, towerW * 0.55, towerH - wallH + 2 * scale);
  ctx.fillStyle = '#a8a39b';
  ctx.fillRect(cx + towerW * 0.05, cy - towerH, towerW * 0.45, towerH - wallH + 2 * scale);

  // Conical roof on keep
  ctx.beginPath();
  ctx.moveTo(cx, cy - towerH - 6.5 * scale);
  ctx.lineTo(cx - towerW * 0.62, cy - towerH);
  ctx.lineTo(cx + towerW * 0.62, cy - towerH);
  ctx.closePath();
  ctx.fillStyle = bannerColor;
  ctx.fill();

  // Fluttering banner
  const poleX = cx;
  const poleTop = cy - towerH - 13 * scale;
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = Math.max(1, 1.2 * scale);
  ctx.beginPath();
  ctx.moveTo(poleX, cy - towerH - 6 * scale);
  ctx.lineTo(poleX, poleTop);
  ctx.stroke();

  const flutter = Math.sin(timeSec * 5 + cx * 0.05) * 1.6 * scale;
  ctx.beginPath();
  ctx.moveTo(poleX, poleTop);
  ctx.lineTo(poleX + 8.5 * scale, poleTop + 2 * scale + flutter);
  ctx.lineTo(poleX, poleTop + 4.5 * scale);
  ctx.closePath();
  ctx.fillStyle = bannerColor;
  ctx.fill();

  // Player presence golden beacon ring
  if (isPlayerHere) {
    const pulse = 1 + 0.16 * Math.sin(timeSec * 4);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1 * scale, baseW * 0.85 * pulse, baseW * 0.42 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawProvinceLabel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  prov: Province,
  owned: boolean,
  isSelected: boolean,
  isPlayerHere: boolean,
  bannerColor: string,
  zoom: number
) {
  const fontSize = Math.max(10, Math.min(13, 11.5 * Math.sqrt(zoom)));
  ctx.save();
  ctx.font = `600 ${fontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`;

  const prefix = owned ? '★ ' : '';
  const suffix = prov.hasAncientRuin && !prov.ruinExplored ? ' ✦' : '';
  const text = `${prefix}${prov.name}${suffix}`;
  const metrics = ctx.measureText(text);
  const padX = 8;
  const boxW = metrics.width + padX * 2 + 6;
  const boxH = fontSize + 9;
  const x = cx - boxW / 2;
  const y = cy - 36 * Math.max(0.85, zoom);

  // Pill background
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, boxH, 6);
  ctx.fillStyle = isSelected ? 'rgba(24, 24, 27, 0.94)' : 'rgba(18, 18, 21, 0.82)';
  ctx.fill();
  ctx.strokeStyle = isSelected ? '#f5c84c' : owned ? 'rgba(245, 200, 76, 0.65)' : 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = isSelected ? 1.5 : 1;
  ctx.stroke();

  // House color dot
  ctx.beginPath();
  ctx.arc(x + 7, y + boxH / 2, 3, 0, Math.PI * 2);
  ctx.fillStyle = bannerColor;
  ctx.fill();

  // Text
  ctx.fillStyle = isSelected ? '#fefce8' : '#f4f4f5';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 13, y + boxH / 2 + 0.5);

  if (isPlayerHere) {
    const tag = 'VOUS';
    ctx.font = `700 ${Math.max(8, fontSize - 2.5)}px ui-monospace, monospace`;
    const tw = ctx.measureText(tag).width + 8;
    ctx.beginPath();
    ctx.roundRect(cx - tw / 2, y - 15, tw, 13, 4);
    ctx.fillStyle = '#f5c84c';
    ctx.fill();
    ctx.fillStyle = '#18181b';
    ctx.textAlign = 'center';
    ctx.fillText(tag, cx, y - 8);
  }
  ctx.restore();
}

export function renderDioramaMap(ctx: CanvasRenderingContext2D, opts: DioramaRenderOptions): void {
  const { world, map, camera, width, height, hoveredProvinceId, showPoliticalOverlay, showLabels, timeSec } = opts;
  const player = world.characters[world.playerCharacterId];
  const metrics = getIsoMetrics(camera, width, height, map.size);
  const scale = metrics.tileW / BASE_TILE_W;
  const halfW = metrics.tileW / 2;
  const halfH = metrics.tileH / 2;

  ctx.clearRect(0, 0, width, height);

  // Soft diorama backdrop vignette
  const grad = ctx.createRadialGradient(width / 2, height / 2, 40, width / 2, height / 2, Math.max(width, height) * 0.72);
  grad.addColorStop(0, 'rgba(38, 44, 54, 0.22)');
  grad.addColorStop(1, 'rgba(9, 10, 13, 0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Floating tabletop shadow
  drawDioramaShadow(ctx, map.size, metrics);

  const capitalScreenPos: Array<{ prov: Province; cx: number; cy: number; owned: boolean; bannerColor: string }> = [];

  // Painter's algorithm: back-to-front by (gx + gy)
  for (let sum = 0; sum <= (map.size - 1) * 2; sum++) {
    const minX = Math.max(0, sum - (map.size - 1));
    const maxX = Math.min(map.size - 1, sum);
    for (let gx = minX; gx <= maxX; gx++) {
      const gy = sum - gx;
      const tile = map.tiles[gy][gx];
      const isRimFrontLeft = gy === map.size - 1;
      const isRimFrontRight = gx === map.size - 1;

      const { cx, cy } = drawTileBlock(ctx, tile, metrics, isRimFrontLeft, isRimFrontRight, timeSec);

      if (tile.provinceId) {
        const prov = world.provinces[tile.provinceId];
        if (prov) {
          const holder = world.characters[prov.holderId];
          const owned = prov.holderId === player.id;
          const color = getHouseColor(holder?.houseId, owned);
          const isSelected = prov.id === world.selectedProvinceId;
          const isHovered = prov.id === hoveredProvinceId;

          drawTileOverlayAndBorders(
            ctx,
            tile,
            cx,
            cy,
            halfW,
            halfH,
            color,
            isSelected,
            isHovered,
            showPoliticalOverlay,
            timeSec
          );

          if (tile.isCapital) {
            drawCastle(
              ctx,
              cx,
              cy,
              scale,
              prov,
              color.banner,
              player.locationProvinceId === prov.id,
              timeSec
            );
            capitalScreenPos.push({ prov, cx, cy, owned, bannerColor: color.banner });
          } else {
            drawTileProps(ctx, tile, cx, cy, scale, timeSec);
          }
        }
      }
    }
  }

  // Draw crisp cartographic labels on top of all 3D geometry
  if (showLabels) {
    for (const item of capitalScreenPos) {
      drawProvinceLabel(
        ctx,
        item.cx,
        item.cy,
        item.prov,
        item.owned,
        item.prov.id === world.selectedProvinceId,
        player.locationProvinceId === item.prov.id,
        item.bannerColor,
        camera.zoom
      );
    }
  }
}
