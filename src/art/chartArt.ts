// Pixel-art nautical chart painted from the real coastline grid (src/map/chart.ts).
// One texture, 'chart' (1 px = 120 m): the full chart view shows it 1:1 like a finely
// printed chart, the HUD minimap shows a zoomed crop at CLOSEUP_PX like the rest of the game.

import Phaser from 'phaser';
import { CHART_H, CHART_W, getChart } from '../map/chart';
import { GRAIN, bayerAt } from './pixelKit';

export const CHART_KEY = 'chart';

const WATER = ['#173f5c', '#1c4b6b', '#22587a', '#286789', '#307a9a', '#3d8fac', '#57a9c0', '#7cc3d0'];
const FOREST = ['#1d4229', '#24502f', '#2c5e36', '#356d3d', '#447d47', '#5a9152'];
const SAND = ['#b89d63', '#cfb777', '#e2cf94'];
const FOAM = '#e4f3f6';
const CONTOUR = '#4f9db6';

const hex = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

const hash = (x: number, y: number) => {
  let h = (x * 374761393 + y * 668265263) ^ 0x2c1b3c6d;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Smooth value noise in 0..1 with cells of `size` px (for forest clumps / hills). */
function noise(x: number, y: number, size: number) {
  const gx = Math.floor(x / size), gy = Math.floor(y / size);
  const fx = x / size - gx, fy = y / size - gy;
  const s = (t: number) => t * t * (3 - 2 * t);
  const a = hash(gx, gy), b = hash(gx + 1, gy), c = hash(gx, gy + 1), d = hash(gx + 1, gy + 1);
  return a + (b - a) * s(fx) + (c - a) * s(fy) + (a - b - c + d) * s(fx) * s(fy);
}

/** Shade pick from a ramp (t in 0..1) — banded, or ordered-dithered when GRAIN is on. */
const pick = (ramp: string[], t: number, x: number, y: number) => {
  const v = Math.min(Math.max(t, 0), 0.999) * (ramp.length - 1);
  if (!GRAIN) return ramp[Math.min(Math.round(v), ramp.length - 1)];
  const i = Math.floor(v);
  return v - i > bayerAt(x, y) ? ramp[Math.min(i + 1, ramp.length - 1)] : ramp[i];
};
/** Per-pixel jitter (0 without GRAIN). */
const grain = (x: number, y: number) => (GRAIN ? hash(x, y) - 0.5 : 0);

export function makeChartTexture(scene: Phaser.Scene) {
  if (scene.textures.exists(CHART_KEY)) return;
  const { land, shore } = getChart();
  const canvas = document.createElement('canvas');
  canvas.width = CHART_W;
  canvas.height = CHART_H;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(CHART_W, CHART_H);
  const cache = new Map<string, number[]>();
  const rgb = (h: string) => cache.get(h) ?? (cache.set(h, hex(h)), cache.get(h)!);

  for (let y = 0; y < CHART_H; y++) {
    for (let x = 0; x < CHART_W; x++) {
      const i = y * CHART_W + x;
      const d = shore[i];
      let c: string;
      if (land[i]) {
        if (d <= 1.01) c = pick(SAND, 0.7 + 0.6 * grain(x, y), x, y); // beach
        else {
          // forest: darker clumps inland, lighter edges, per-pixel speckle
          const inland = Math.min(d / 18, 1);
          const t = 0.75 - 0.45 * inland + 0.35 * (noise(x, y, 7) - 0.5) + 0.25 * grain(x, y);
          c = pick(FOREST, t, x, y);
          if (d <= 2.01) c = FOREST[5]; // sunlit forest edge
        }
      } else {
        if (d <= 1.01) c = FOAM; // surf line
        else if (Math.abs(d - 7) < 0.5 && (x + y) % 3 === 0) c = CONTOUR; // dotted depth contour
        else {
          const t = Math.pow(Math.max(0, 1 - (d - 1) / 26), 1.6) + (GRAIN ? 0.08 * (noise(x, y, 11) - 0.5) : 0) + 0.06 * grain(x, y);
          c = pick(WATER, t, x, y);
        }
      }
      const [r, g, b] = rgb(c);
      img.data.set([r, g, b, 255], i * 4);
    }
  }
  ctx.putImageData(img, 0, 0);
  scene.textures.addCanvas(CHART_KEY, canvas);
}
