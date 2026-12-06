import type { MapPreset, Province, TerrainType } from './types';

export const DIORAMA_GRID_SIZE = 26;

export type DioramaBiome =
  | 'water'
  | 'shallow'
  | 'plains'
  | 'forest'
  | 'hills'
  | 'mountains'
  | 'ruins'
  | 'fortress';

export interface BorderEdges {
  n: boolean; // gy - 1
  e: boolean; // gx + 1
  s: boolean; // gy + 1
  w: boolean; // gx - 1
}

export interface DioramaTile {
  gx: number;
  gy: number;
  elevation: number; // 0 = deep water, 0.25 = shallow, 0.8..4.2 = land
  isWater: boolean;
  isCoast: boolean;
  isRiver: boolean;
  isRoad: boolean;
  isBridge: boolean;
  isCapital: boolean;
  provinceId: string | null;
  biome: DioramaBiome;
  propSeed: number;
  borderEdges: BorderEdges;
}

export interface ProvinceCapitalPos {
  gx: number;
  gy: number;
  elevation: number;
}

export interface DioramaMapData {
  seed: number;
  preset: MapPreset;
  size: number;
  tiles: DioramaTile[][];
  provinceCenters: Record<string, ProvinceCapitalPos>;
}

export const MAP_PRESET_LABELS: Record<MapPreset, { label: string; description: string }> = {
  continent: {
    label: 'Continent',
    description: 'Terre centrale cohérente entourée de côtes découpées et de fleuves.',
  },
  archipelago: {
    label: 'Archipel',
    description: 'Îles et péninsules séparées par des détroits reliés par des ponts.',
  },
  highlands: {
    label: 'Hauts-Pics',
    description: 'Vallées alpines, plateaux escarpés et cols de montagne fortifiés.',
  },
};

export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);

  const v00 = hash2D(ix, iy, seed);
  const v10 = hash2D(ix + 1, iy, seed);
  const v01 = hash2D(ix, iy + 1, seed);
  const v11 = hash2D(ix + 1, iy + 1, seed);

  const a = v00 + (v10 - v00) * fx;
  const b = v01 + (v11 - v01) * fx;
  return a + (b - a) * fy;
}

function fbm2D(x: number, y: number, seed: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * freq, y * freq, seed + i * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.05;
  }
  return sum / norm;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeProvinceAnchors(
  provinces: Province[],
  size: number,
  seed: number
): Record<string, { gx: number; gy: number }> {
  const rng = createSeededRng(seed ^ 0x9e3779b9);
  // Subtle seeded rotation so each seed feels fresh while keeping neighbors adjacent
  const angle = (rng() - 0.5) * 0.9;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const flipX = rng() > 0.5 ? -1 : 1;

  const anchors: Record<string, { gx: number; gy: number }> = {};
  const margin = 4;
  const usable = size - margin * 2 - 1;

  for (const prov of provinces) {
    // Normalize existing 0..1000 coords around center (500, 440)
    const nx = ((prov.x - 480) / 360) * flipX;
    const ny = (prov.y - 430) / 340;
    const rx = nx * cosA - ny * sinA;
    const ry = nx * sinA + ny * cosA;
    const jx = (rng() - 0.5) * 0.18;
    const jy = (rng() - 0.5) * 0.18;

    const gx = Math.round(clamp((rx * 0.42 + 0.5 + jx) * usable + margin, margin, size - margin - 1));
    const gy = Math.round(clamp((ry * 0.42 + 0.5 + jy) * usable + margin, margin, size - margin - 1));
    anchors[prov.id] = { gx, gy };
  }

  // Push apart any anchors that landed too close (< 4 tiles)
  const ids = Object.keys(anchors);
  for (let iter = 0; iter < 6; iter++) {
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = anchors[ids[i]];
        const b = anchors[ids[j]];
        const dx = b.gx - a.gx;
        const dy = b.gy - a.gy;
        const dist = Math.hypot(dx, dy);
        if (dist < 4.2) {
          const pushX = dist > 0.01 ? Math.round((dx / dist) * 1.5) : 2;
          const pushY = dist > 0.01 ? Math.round((dy / dist) * 1.5) : 1;
          a.gx = clamp(a.gx - pushX, margin, size - margin - 1);
          a.gy = clamp(a.gy - pushY, margin, size - margin - 1);
          b.gx = clamp(b.gx + pushX, margin, size - margin - 1);
          b.gy = clamp(b.gy + pushY, margin, size - margin - 1);
        }
      }
    }
  }

  return anchors;
}

function pickBiome(
  terrain: TerrainType,
  elevation: number,
  noiseVal: number,
  isCapital: boolean
): DioramaBiome {
  if (isCapital && terrain === 'fortress') return 'fortress';
  if (elevation > 3.15) return 'mountains';
  if (terrain === 'mountains') {
    return elevation > 2.3 || noiseVal > 0.42 ? 'mountains' : 'hills';
  }
  if (terrain === 'forest') {
    return noiseVal > 0.3 ? 'forest' : 'plains';
  }
  if (terrain === 'ruins') {
    return noiseVal > 0.56 ? 'ruins' : noiseVal > 0.32 ? 'forest' : 'plains';
  }
  if (terrain === 'fortress') {
    return elevation > 2.45 ? 'hills' : noiseVal > 0.62 ? 'forest' : 'plains';
  }
  // plains
  if (elevation > 2.55) return 'hills';
  if (noiseVal > 0.68) return 'forest';
  return 'plains';
}

function traceRoad(
  tiles: DioramaTile[][],
  start: { gx: number; gy: number },
  goal: { gx: number; gy: number },
  size: number
): Array<{ gx: number; gy: number }> {
  const key = (x: number, y: number) => y * size + x;
  const open: Array<{ gx: number; gy: number; f: number }> = [{ gx: start.gx, gy: start.gy, f: 0 }];
  const gScore = new Map<number, number>([[key(start.gx, start.gy), 0]]);
  const cameFrom = new Map<number, number>();
  const closed = new Set<number>();

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (open.length > 0) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift()!;
    const curKey = key(cur.gx, cur.gy);
    if (cur.gx === goal.gx && cur.gy === goal.gy) {
      const path: Array<{ gx: number; gy: number }> = [];
      let k: number | undefined = curKey;
      while (k !== undefined) {
        path.push({ gx: k % size, gy: Math.floor(k / size) });
        k = cameFrom.get(k);
      }
      return path.reverse();
    }
    if (closed.has(curKey)) continue;
    closed.add(curKey);

    const curG = gScore.get(curKey) ?? Infinity;
    for (const [dx, dy] of dirs) {
      const nx = cur.gx + dx;
      const ny = cur.gy + dy;
      if (nx < 1 || ny < 1 || nx >= size - 1 || ny >= size - 1) continue;
      const nKey = key(nx, ny);
      if (closed.has(nKey)) continue;

      const tile = tiles[ny][nx];
      let stepCost = 1;
      if (tile.isRoad) stepCost = 0.65;
      else if (tile.isWater) stepCost = tile.biome === 'shallow' ? 3.8 : 7.5;
      else if (tile.biome === 'mountains') stepCost = 3.2;
      else if (tile.isRiver) stepCost = 2.0;

      const tentativeG = curG + stepCost;
      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        cameFrom.set(nKey, curKey);
        gScore.set(nKey, tentativeG);
        const h = Math.abs(nx - goal.gx) + Math.abs(ny - goal.gy);
        open.push({ gx: nx, gy: ny, f: tentativeG + h });
      }
    }
  }
  return [];
}

function carveRivers(tiles: DioramaTile[][], size: number, seed: number): void {
  const rng = createSeededRng(seed ^ 0x517cc1b7);
  const candidates: Array<{ gx: number; gy: number; elev: number }> = [];

  for (let gy = 3; gy < size - 3; gy++) {
    for (let gx = 3; gx < size - 3; gx++) {
      const t = tiles[gy][gx];
      if (!t.isWater && !t.isCapital && t.elevation >= 2.2) {
        candidates.push({ gx, gy, elev: t.elevation });
      }
    }
  }
  candidates.sort((a, b) => b.elev - a.elev);

  const sources: Array<{ gx: number; gy: number }> = [];
  for (const c of candidates) {
    if (sources.length >= 2) break;
    const farEnough = sources.every((s) => Math.hypot(s.gx - c.gx, s.gy - c.gy) > 7);
    if (farEnough && rng() > 0.25) {
      sources.push({ gx: c.gx, gy: c.gy });
    }
  }

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  for (const src of sources) {
    let cx = src.gx;
    let cy = src.gy;
    const visited = new Set<number>();
    for (let step = 0; step < 30; step++) {
      const k = cy * size + cx;
      if (visited.has(k)) break;
      visited.add(k);
      const tile = tiles[cy][cx];
      if (tile.isWater) break;
      if (!tile.isCapital) {
        tile.isRiver = true;
        tile.elevation = Math.max(0.85, tile.elevation - 0.22);
      }
      // Step to lowest neighbor
      let bestX = -1;
      let bestY = -1;
      let bestElev = Infinity;
      for (const [dx, dy] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
        if (visited.has(ny * size + nx)) continue;
        const nt = tiles[ny][nx];
        const score = nt.isWater ? -1 : nt.elevation;
        if (score < bestElev) {
          bestElev = score;
          bestX = nx;
          bestY = ny;
        }
      }
      if (bestX < 0) break;
      cx = bestX;
      cy = bestY;
    }
  }
}

export function generateDioramaMap(
  provincesMap: Record<string, Province>,
  seed = 1066,
  preset: MapPreset = 'continent',
  size = DIORAMA_GRID_SIZE
): DioramaMapData {
  const provinces = Object.values(provincesMap);
  const anchors = computeProvinceAnchors(provinces, size, seed);
  const half = (size - 1) / 2;

  const tiles: DioramaTile[][] = [];
  const seaLevel = preset === 'archipelago' ? 0.51 : preset === 'highlands' ? 0.36 : 0.42;

  for (let gy = 0; gy < size; gy++) {
    const row: DioramaTile[] = [];
    for (let gx = 0; gx < size; gx++) {
      // Normalized radial distance from center for diorama island falloff
      const dx = (gx - half) / half;
      const dy = (gy - half) / half;
      const radial = Math.hypot(dx, dy);

      // Keep outer 1-tile ring as ocean so the diorama island sits cleanly in water
      const edgeFade = clamp(1 - Math.pow(radial * 1.04, 2.3), 0, 1);

      const baseNoise = fbm2D(gx * 0.14, gy * 0.14, seed, 3);
      const detailNoise = fbm2D(gx * 0.28 + 11, gy * 0.28 - 7, seed + 313, 2);

      // Compute nearest province with domain warping
      const warpX = (fbm2D(gx * 0.19, gy * 0.19, seed + 701, 2) - 0.5) * 3.4;
      const warpY = (fbm2D(gx * 0.19 + 19, gy * 0.19 + 5, seed + 911, 2) - 0.5) * 3.4;

      let nearestProv: Province | null = null;
      let nearestDist = Infinity;
      let anchorBoost = 0;

      for (const prov of provinces) {
        const a = anchors[prov.id];
        const rawDist = Math.hypot(gx - a.gx, gy - a.gy);
        const warpedDist = Math.hypot(gx + warpX - a.gx, gy + warpY - a.gy);
        if (warpedDist < nearestDist) {
          nearestDist = warpedDist;
          nearestProv = prov;
        }
        // Guarantee island mass around each province capital
        const radius = preset === 'archipelago' ? 3.4 : 4.2;
        if (rawDist < radius) {
          anchorBoost = Math.max(anchorBoost, (1 - rawDist / radius) * 0.52);
        }
      }

      let heightSample = baseNoise * 0.68 + detailNoise * 0.32;
      if (preset === 'archipelago') {
        const channelNoise = fbm2D(gx * 0.22 + 31, gy * 0.22 + 17, seed + 521, 2);
        heightSample = heightSample * 0.72 + channelNoise * 0.28 - 0.06;
      } else if (preset === 'highlands') {
        heightSample += 0.1;
      }

      const islandHeight = (heightSample + anchorBoost) * edgeFade;
      const onRim = gx === 0 || gy === 0 || gx === size - 1 || gy === size - 1;
      const isWater = onRim || islandHeight < seaLevel;

      let elevation = 0;
      let biome: DioramaBiome = 'water';
      let provinceId: string | null = null;

      if (isWater) {
        const isShallow = !onRim && islandHeight >= seaLevel - 0.095;
        elevation = isShallow ? 0.18 : 0;
        biome = isShallow ? 'shallow' : 'water';
      } else {
        provinceId = nearestProv?.id ?? null;
        const rel = clamp((islandHeight - seaLevel) / (1 - seaLevel), 0, 1);
        const terrainBias =
          nearestProv?.terrain === 'mountains'
            ? 1.15
            : nearestProv?.terrain === 'fortress'
              ? 0.45
              : nearestProv?.terrain === 'forest'
                ? 0.2
                : 0;
        const presetMult = preset === 'highlands' ? 1.3 : 1.0;
        elevation = clamp(0.85 + rel * 2.4 * presetMult + terrainBias * (0.45 + detailNoise * 0.55), 0.85, 4.1);
        const isCap =
          nearestProv !== null &&
          anchors[nearestProv.id].gx === gx &&
          anchors[nearestProv.id].gy === gy;
        biome = pickBiome(nearestProv?.terrain ?? 'plains', elevation, detailNoise, isCap);
      }

      row.push({
        gx,
        gy,
        elevation,
        isWater,
        isCoast: false,
        isRiver: false,
        isRoad: false,
        isBridge: false,
        isCapital: false,
        provinceId,
        biome,
        propSeed: hash2D(gx, gy, seed + 4099),
        borderEdges: { n: false, e: false, s: false, w: false },
      });
    }
    tiles.push(row);
  }

  // Mark capitals and flatten slightly so castles sit proudly on a terrace
  const provinceCenters: Record<string, ProvinceCapitalPos> = {};
  for (const prov of provinces) {
    const a = anchors[prov.id];
    const t = tiles[a.gy][a.gx];
    t.isWater = false;
    t.provinceId = prov.id;
    t.isCapital = true;
    t.elevation = clamp(Math.max(t.elevation, prov.terrain === 'mountains' ? 2.4 : 1.55), 1.35, 3.1);
    t.biome = prov.terrain === 'fortress' ? 'fortress' : t.biome === 'water' || t.biome === 'shallow' ? 'plains' : t.biome;
    provinceCenters[prov.id] = { gx: a.gx, gy: a.gy, elevation: t.elevation };
  }

  // Carve rivers from highlands to sea
  carveRivers(tiles, size, seed);

  // Build roads between neighboring provinces
  for (const prov of provinces) {
    const start = provinceCenters[prov.id];
    if (!start) continue;
    for (const nId of prov.neighbors) {
      if (prov.id > nId) continue;
      const goal = provinceCenters[nId];
      if (!goal) continue;
      const path = traceRoad(tiles, start, goal, size);
      for (const p of path) {
        const tile = tiles[p.gy][p.gx];
        tile.isRoad = true;
        if (tile.isWater || tile.isRiver) {
          tile.isBridge = true;
        }
      }
    }
  }

  // Compute coasts and province borders
  for (let gy = 0; gy < size; gy++) {
    for (let gx = 0; gx < size; gx++) {
      const tile = tiles[gy][gx];
      if (tile.isWater) continue;
      const n = gy > 0 ? tiles[gy - 1][gx] : null;
      const s = gy < size - 1 ? tiles[gy + 1][gx] : null;
      const w = gx > 0 ? tiles[gy][gx - 1] : null;
      const e = gx < size - 1 ? tiles[gy][gx + 1] : null;

      tile.isCoast = Boolean(n?.isWater || s?.isWater || w?.isWater || e?.isWater);
      tile.borderEdges = {
        n: !n || n.provinceId !== tile.provinceId,
        e: !e || e.provinceId !== tile.provinceId,
        s: !s || s.provinceId !== tile.provinceId,
        w: !w || w.provinceId !== tile.provinceId,
      };
    }
  }

  return {
    seed,
    preset,
    size,
    tiles,
    provinceCenters,
  };
}
