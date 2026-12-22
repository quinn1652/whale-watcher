// The nautical chart: real coastline (OpenStreetMap, see src/data/coastline.json) rasterized
// into a land/water grid, plus water-only routing for the boat.
//
// Everything works in CHART PIXELS: 1 px = KM_PER_PX km, origin at the top-left (north-west)
// corner of the map bounds. The grid is built once, lazily, from a canvas.

import COAST from "../data/coastline.json";

export const KM_PER_PX = 0.12;
export const BOUNDS = COAST.bounds;
export const ATTRIBUTION = "Map data © OpenStreetMap contributors";

const KM_LAT = 111.32;
const KM_LON =
  KM_LAT * Math.cos((((BOUNDS.latMin + BOUNDS.latMax) / 2) * Math.PI) / 180);
export const CHART_W = Math.round(
  ((BOUNDS.lonMax - BOUNDS.lonMin) * KM_LON) / KM_PER_PX,
);
export const CHART_H = Math.round(
  ((BOUNDS.latMax - BOUNDS.latMin) * KM_LAT) / KM_PER_PX,
);

export interface Pt {
  x: number;
  y: number;
}

export const toChart = (lat: number, lon: number): Pt => ({
  x: ((lon - BOUNDS.lonMin) * KM_LON) / KM_PER_PX,
  y: ((BOUNDS.latMax - lat) * KM_LAT) / KM_PER_PX,
});
export const fromChart = (p: Pt) => ({
  lat: BOUNDS.latMax - (p.y * KM_PER_PX) / KM_LAT,
  lon: BOUNDS.lonMin + (p.x * KM_PER_PX) / KM_LON,
});

export interface Chart {
  /** 1 = land, 0 = water, row-major CHART_W × CHART_H */
  land: Uint8Array;
  /** Distance (px) to the nearest pixel of the other kind: for water, to land; for land, to water. */
  shore: Float32Array;
}

let chart: Chart | null = null;

export function getChart(): Chart {
  if (chart) return chart;
  const W = CHART_W,
    H = CHART_H;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#000";
  ctx.beginPath();
  for (const ring of COAST.land) {
    for (let i = 0; i < ring.length; i += 2) {
      const p = toChart(ring[i + 1], ring[i]);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
  }
  ctx.fill("evenodd");
  const px = ctx.getImageData(0, 0, W, H).data;
  const land = new Uint8Array(W * H);
  for (let i = 0; i < land.length; i++) land[i] = px[i * 4 + 3] >= 128 ? 1 : 0;

  const toLand = distanceField(land, 1);
  const toWater = distanceField(land, 0);
  const shore = new Float32Array(W * H);
  for (let i = 0; i < shore.length; i++)
    shore[i] = land[i] ? toWater[i] : toLand[i];
  chart = { land, shore };
  return chart;
}

/** Two-pass chamfer distance (px) to the nearest pixel whose value equals `target`. */
function distanceField(grid: Uint8Array, target: number) {
  const W = CHART_W,
    H = CHART_H,
    D = Math.SQRT2;
  const d = new Float32Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = grid[i] === target ? 0 : 1e9;
  const relax = (i: number, j: number, c: number) => {
    if (d[j] + c < d[i]) d[i] = d[j] + c;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (x > 0) relax(i, i - 1, 1);
      if (y > 0) {
        relax(i, i - W, 1);
        if (x > 0) relax(i, i - W - 1, D);
        if (x < W - 1) relax(i, i - W + 1, D);
      }
    }
  for (let y = H - 1; y >= 0; y--)
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (x < W - 1) relax(i, i + 1, 1);
      if (y < H - 1) {
        relax(i, i + W, 1);
        if (x < W - 1) relax(i, i + W + 1, D);
        if (x > 0) relax(i, i + W - 1, D);
      }
    }
  return d;
}

export function isWater(p: Pt) {
  const x = Math.floor(p.x),
    y = Math.floor(p.y);
  if (x < 0 || y < 0 || x >= CHART_W || y >= CHART_H) return true; // open sea beyond the chart
  return getChart().land[y * CHART_W + x] === 0;
}

/** Nearest water pixel (center) to p — marinas and points near shore can rasterize as land. */
export function snapToWater(p: Pt): Pt {
  if (isWater(p)) return p;
  for (let r = 1; r < 60; r++) {
    let best: Pt | null = null,
      bd = Infinity;
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const q = {
          x: Math.floor(p.x) + dx + 0.5,
          y: Math.floor(p.y) + dy + 0.5,
        };
        const d = dx * dx + dy * dy;
        if (d < bd && isWater(q)) {
          bd = d;
          best = q;
        }
      }
    if (best) return best;
  }
  return p;
}

/**
 * Water-only path between two points (chart px), preferring to stay a few hundred meters
 * off the shore like a real skipper would. Returns a smoothed polyline from a to b.
 */
export function waterPath(a: Pt, b: Pt): Pt[] {
  const { land, shore } = getChart();
  const W = CHART_W,
    H = CHART_H;
  const s = snapToWater(a),
    g = snapToWater(b);
  const si = Math.floor(s.y) * W + Math.floor(s.x),
    gi = Math.floor(g.y) * W + Math.floor(g.x);
  const gx = gi % W,
    gy = (gi / W) | 0;

  // A* over water pixels, 8-connected. Stepping close to shore costs extra.
  const cost = new Float32Array(W * H).fill(Infinity);
  const from = new Int32Array(W * H).fill(-1);
  const closed = new Uint8Array(W * H);
  const heap = new MinHeap();
  cost[si] = 0;
  heap.push(si, 0);
  const STEPS = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, Math.SQRT2],
    [1, -1, Math.SQRT2],
    [-1, 1, Math.SQRT2],
    [-1, -1, Math.SQRT2],
  ];
  while (heap.size) {
    const i = heap.pop();
    if (i === gi) break;
    if (closed[i]) continue;
    closed[i] = 1;
    const x = i % W,
      y = (i / W) | 0;
    for (const [dx, dy, len] of STEPS) {
      const nx = x + dx,
        ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx;
      if (land[j] || closed[j]) continue;
      const nearShore = shore[j] < 4 ? (4 - shore[j]) * 1.5 : 0;
      const c = cost[i] + len * (1 + nearShore);
      if (c < cost[j]) {
        cost[j] = c;
        from[j] = i;
        const hx = Math.abs(nx - gx),
          hy = Math.abs(ny - gy);
        heap.push(
          j,
          c + Math.max(hx, hy) + (Math.SQRT2 - 1) * Math.min(hx, hy),
        );
      }
    }
  }
  if (from[gi] < 0 && gi !== si) return [a, b]; // unreachable (shouldn't happen) — straight line

  const raw: Pt[] = [];
  for (let i = gi; i >= 0; i = from[i])
    raw.push({ x: (i % W) + 0.5, y: ((i / W) | 0) + 0.5 });
  raw.reverse();

  // String-pull: keep only the corners needed to stay in water with a little sea room.
  const out: Pt[] = [raw[0]];
  let k = 0;
  while (k < raw.length - 1) {
    let next = k + 1;
    for (let j = raw.length - 1; j > k + 1; j--) {
      if (clearLine(raw[k], raw[j])) {
        next = j;
        break;
      }
    }
    out.push(raw[next]);
    k = next;
  }
  return out;
}

/** True if the straight line a→b stays on water pixels at least ~1.5 px from shore (or no worse than its ends). */
function clearLine(a: Pt, b: Pt) {
  const { land, shore } = getChart();
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2);
  const minEnd = Math.min(shoreAt(a), shoreAt(b), 1.5);
  for (let i = 0; i <= n; i++) {
    const x = Math.floor(a.x + ((b.x - a.x) * i) / n),
      y = Math.floor(a.y + ((b.y - a.y) * i) / n);
    const j = y * CHART_W + x;
    if (land[j] || shore[j] < minEnd) return false;
  }
  return true;
}
const shoreAt = (p: Pt) =>
  getChart().shore[Math.floor(p.y) * CHART_W + Math.floor(p.x)];

class MinHeap {
  private ids: number[] = [];
  private keys: number[] = [];
  get size() {
    return this.ids.length;
  }
  push(id: number, key: number) {
    const { ids, keys } = this;
    let i = ids.length;
    ids.push(id);
    keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= key) break;
      ids[i] = ids[p];
      keys[i] = keys[p];
      i = p;
    }
    ids[i] = id;
    keys[i] = key;
  }
  pop() {
    const { ids, keys } = this;
    const top = ids[0];
    const id = ids.pop()!,
      key = keys.pop()!;
    if (ids.length) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1,
          r = l + 1;
        let m = i,
          mk = key;
        if (l < ids.length && keys[l] < mk) {
          m = l;
          mk = keys[l];
        }
        if (r < ids.length && keys[r] < mk) {
          m = r;
          mk = keys[r];
        }
        if (m === i) break;
        ids[i] = ids[m];
        keys[i] = keys[m];
        i = m;
      }
      ids[i] = id;
      keys[i] = key;
    }
    return top;
  }
}
