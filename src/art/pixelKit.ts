// Low-level pixel-art drawing toolkit used by the procedural generators.
//
// The look: crisp pixels, per-pixel speckle noise, and 4x4 Bayer ordered
// dithering for gradients and shading (think late-90s sprite art).
// Everything is seeded so textures come out identical on every load.

import Phaser from 'phaser';

export type Ctx = CanvasRenderingContext2D;
export type Rand = () => number;

// ---------------------------------------------------------------------------
// Basics
// ---------------------------------------------------------------------------

/** Seeded PRNG (mulberry32). */
export function rng(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function px(ctx: Ctx, color: string, x: number, y: number, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function toRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: [number, number, number]) {
  return '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
}

/** Mix two hex colors (t=0 → a, t=1 → b). */
export function mix(a: string, b: string, t: number) {
  const A = toRgb(a), B = toRgb(b);
  return toHex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
}

/**
 * Shade ramp from dark to light around a base color, e.g. ramp('#2a6db0', 4)
 * → [shadow, darker, base-ish, highlight]. Shadows lean slightly blue (SNES-style hue shift).
 */
export function ramp(base: string, n = 4, spread = 0.45): string[] {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1); // 0 dark → 1 light
    out.push(t < 0.5 ? mix(base, '#141c3a', (0.5 - t) * 2 * spread) : mix(base, '#fff6e0', (t - 0.5) * 2 * spread));
  }
  return out;
}

// ---------------------------------------------------------------------------
// Dithering
// ---------------------------------------------------------------------------

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/**
 * Grain switch for ALL generated art.
 *  - false (current look): clean shade bands and flat fills — same shapes, outlines and highlights,
 *    no per-pixel noise. Easier to read, especially whale fins on the ID cards.
 *  - true: the original noisy look — Bayer-dithered blends between shades + random speckle fills.
 */
export const GRAIN = false;

/** Ordered-dither threshold (0..1) for a pixel. */
export const bayerAt = (x: number, y: number) => (BAYER4[((y % 4) + 4) % 4][((x % 4) + 4) % 4] + 0.5) / 16;

/** Pick a color from a ramp for a continuous value t (0..1): nearest shade, or dithered between neighbours if GRAIN. */
export function ditherPick(colors: string[], t: number, x: number, y: number) {
  const f = Math.max(0, Math.min(0.9999, t)) * (colors.length - 1);
  if (!GRAIN) return colors[Math.min(colors.length - 1, Math.round(f))];
  const i = Math.floor(f);
  return colors[Math.min(colors.length - 1, f - i > bayerAt(x, y) ? i + 1 : i)];
}

/** Expand a ramp to n evenly blended steps (thinner bands for big banded gradients like skies). */
export function blendRamp(colors: string[], n: number) {
  return Array.from({ length: n }, (_, k) => {
    const f = (k / (n - 1)) * (colors.length - 1);
    const i = Math.min(Math.floor(f), colors.length - 2);
    return mix(colors[i], colors[i + 1], f - i);
  });
}

/** Dithered gradient across a rect through a list of colors. */
export function gradient(ctx: Ctx, x: number, y: number, w: number, h: number, colors: string[], dir: 'v' | 'h' = 'v') {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const t = dir === 'v' ? (h <= 1 ? 0 : j / (h - 1)) : w <= 1 ? 0 : i / (w - 1);
      px(ctx, ditherPick(colors, t, x + i, y + j), x + i, y + j);
    }
  }
}

/** Per-pixel random noise fill from a palette (optionally weighted). Without GRAIN: a flat fill of the most common color. */
export function speckle(ctx: Ctx, x: number, y: number, w: number, h: number, colors: string[], r: Rand, weights?: number[]) {
  const wts = weights ?? colors.map(() => 1);
  if (!GRAIN) {
    px(ctx, colors[wts.indexOf(Math.max(...wts))], x, y, w, h);
    return;
  }
  const total = wts.reduce((a, b) => a + b, 0);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      let v = r() * total;
      let k = 0;
      while (v > wts[k] && k < wts.length - 1) v -= wts[k++];
      px(ctx, colors[k], x + i, y + j);
    }
  }
}

/** Crisp filled ellipse. */
export function ellipsePx(ctx: Ctx, color: string, cx: number, cy: number, rx: number, ry: number) {
  ctx.fillStyle = color;
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) ctx.fillRect(x, y, 1, 1);
    }
  }
}

/**
 * Ellipse shaded like a lit dome: light comes from the top-left by default,
 * colors go dark → light and are dithered between steps.
 */
export function ditherEllipse(
  ctx: Ctx, cx: number, cy: number, rx: number, ry: number, colors: string[],
  light: [number, number, number] = [-0.5, -0.6, 0.62],
) {
  const len = Math.hypot(...light);
  const [lx, ly, lz] = light.map((v) => v / len);
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      const nz = Math.sqrt(1 - d);
      const shade = Math.max(0, nx * lx + ny * ly + nz * lz);
      px(ctx, ditherPick(colors, shade, x, y), x, y);
    }
  }
}

/** True if (i, j) lies outside a w×h rect's rounded corners of radius r. */
export function outsideCorner(i: number, j: number, w: number, h: number, r: number) {
  if (r <= 0) return false;
  const cx = i < r ? r - 0.5 : i >= w - r ? w - r - 0.5 : i;
  const cy = j < r ? r - 0.5 : j >= h - r ? h - r - 0.5 : j;
  return (i - cx) ** 2 + (j - cy) ** 2 > r * r;
}

/**
 * Dithered rect "lit" from the top-left: lighter top/left edges, darker bottom/right.
 * Optional corner radius rounds it into a pill/blob shape.
 */
export function shadedRect(ctx: Ctx, x: number, y: number, w: number, h: number, colors: string[], radius = 0) {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (outsideCorner(i, j, w, h, radius)) continue;
      const t = 0.75 - 0.5 * (j / Math.max(1, h - 1)) - 0.25 * (i / Math.max(1, w - 1)) + (j === 0 ? 0.2 : 0) + (i === 0 ? 0.1 : 0);
      px(ctx, ditherPick(colors, t, x + i, y + j), x + i, y + j);
    }
  }
}

/**
 * 1px outline around every opaque pixel in a region (outside, 4-neighbour).
 * Semi-transparent pixels (shadows) are ignored so they don't get outlined.
 */
export function outline(ctx: Ctx, x: number, y: number, w: number, h: number, color = '#15171d') {
  const img = ctx.getImageData(x, y, w, h);
  const a = (i: number, j: number) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : img.data[(j * w + i) * 4 + 3]);
  const marks: [number, number][] = [];
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (a(i, j) >= 200) continue;
      if (a(i - 1, j) >= 200 || a(i + 1, j) >= 200 || a(i, j - 1) >= 200 || a(i, j + 1) >= 200) marks.push([i, j]);
    }
  }
  for (const [i, j] of marks) {
    ctx.clearRect(x + i, y + j, 1, 1);
    px(ctx, color, x + i, y + j);
  }
}

// ---------------------------------------------------------------------------
// Phaser glue
// ---------------------------------------------------------------------------

export function canvasTexture(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void) {
  const tex = scene.textures.createCanvas(key, w, h)!;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  tex.refresh();
  return tex;
}
