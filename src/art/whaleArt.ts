// Side-view pixel art for the camera close-up and ID guide (Photo/Identify).
//
// Each whale's fin is rasterized from its FinFeatures data (height, hook, tip,
// nicks, saddle), so adding a whale is still just a data entry — and nicks and
// saddle patches stay distinct enough to identify individuals.
//
// Close-ups use CLOSEUP_PX design pixels per art pixel; textures are drawn at
// art resolution and displayed at setScale(CLOSEUP_PX).

import Phaser from 'phaser';
import type { FinFeatures, Species } from '../data/whales';
import { blendRamp, canvasTexture, ditherPick, gradient, outline, px, rng, type Ctx } from './pixelKit';

/** Design pixels per art pixel in close-up views (≈ the boat world's on-screen pixel size). */
export const CLOSEUP_PX = 2;

type P = { x: number; y: number };
type Ellipse = { cx: number; cy: number; rx: number; ry: number };

const quad = (a: P, c: P, b: P, t: number): P => ({
  x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
  y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
});

const inEllipse = (e: Ellipse, x: number, y: number) => ((x - e.cx) / e.rx) ** 2 + ((y - e.cy) / e.ry) ** 2;

function inPolygon(pts: P[], x: number, y: number) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/**
 * Whale geometry in ART pixels, relative to the fin base at (0, 0).
 * The whale faces LEFT (head toward -x), so the saddle patch sits to the right.
 * `scale` is in design units (1 = full close-up size), `bodyScale` < 1 shortens the body.
 */
function whaleShape(species: Species, f: FinFeatures, scale: number, bodyScale: number) {
  const s = scale / CLOSEUP_PX;
  const isOrca = species === 'srkw' || species === 'biggs';
  const W = 60 * s;
  const H = (40 + 130 * f.height) * s;

  const body: Ellipse = { cx: -W * 0.3 * bodyScale, cy: 24 * s, rx: W * 3 * bodyScale, ry: 36 * s };
  const saddle: Ellipse | null = f.saddle !== 'none' ? { cx: W * 0.95, cy: -6 * s, rx: W * 0.85, ry: 11 * s } : null;
  const openPatch: Ellipse | null = f.saddle === 'open' ? { cx: W * 0.7, cy: -10 * s, rx: W * 0.3, ry: 5 * s } : null;
  const eye: Ellipse | null = isOrca ? { cx: -W * 2.4 * bodyScale, cy: 0, rx: W * 0.35, ry: 5 * s } : null;

  // Fin polygon: leading edge → rounded (or pointed) tip → trailing edge with nicks.
  const r = Math.max(f.roundTip * W * 0.12, 0.3);
  const tipX = f.hook * W * 0.8;
  const tipCy = -H + r;
  const baseL = { x: -W / 2, y: 0 };
  const baseR = { x: W / 2, y: 0 };
  const leadCtrl = { x: -W * 0.35, y: -H * 0.75 };
  const trailCtrl = { x: W * 0.05 + f.hook * W * 0.25, y: -H * 0.3 };
  const fin: P[] = [];
  for (let i = 0; i <= 24; i++) fin.push(quad(baseL, leadCtrl, { x: tipX - r, y: tipCy }, i / 24));
  for (let i = 1; i < 8; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    fin.push({ x: tipX + Math.cos(a) * r, y: tipCy + Math.sin(a) * r });
  }
  // Nicks must stay at least ~1.5 art px deep so they're readable at small sizes.
  const nickDepth = Math.max(1.6, 7 * s);
  for (let i = 0; i <= 80; i++) {
    const t = i / 80; // 0 at tip, 1 at base
    const p = quad({ x: tipX + r, y: tipCy }, trailCtrl, baseR, t);
    for (const n of f.nicks) {
      const d = Math.abs(1 - t - n);
      if (d < 0.045) p.x -= nickDepth * (1 - d / 0.045);
    }
    fin.push(p);
  }

  const minX = Math.min(body.cx - body.rx, ...fin.map((p) => p.x));
  const maxX = Math.max(body.cx + body.rx, ...fin.map((p) => p.x));
  const minY = Math.min(...fin.map((p) => p.y));
  const maxY = body.cy + body.ry;
  return { isOrca, W, H, body, saddle, openPatch, eye, fin, bbox: { minX, maxX, minY, maxY } };
}

const ORCA_BLACK = ['#05060a', '#0d0f14', '#181b22', '#262b34', '#3d4552', '#5d6878'];
const HUMPBACK = ['#14181c', '#20262c', '#2d343b', '#3b434c', '#56606a', '#77818b'];
const SADDLE = ['#5d666c', '#7f888e', '#a4acb1', '#c3c9cd', '#dde2e4'];
const WHITE = ['#8f9aa1', '#c4ccd1', '#e6ebee', '#ffffff'];

/**
 * Paint a whale into a canvas with its fin base at art-pixel (ox, oy).
 * Light comes from the upper left; everything is dithered, then outlined.
 */
export function paintWhale(ctx: Ctx, species: Species, f: FinFeatures, ox: number, oy: number, scale = 1, bodyScale = 1) {
  const sh = whaleShape(species, f, scale, bodyScale);
  const dark = sh.isOrca ? ORCA_BLACK : HUMPBACK;
  const inFin = (x: number, y: number) => inPolygon(sh.fin, x, y);
  const x0 = Math.floor(ox + sh.bbox.minX) - 1, x1 = Math.ceil(ox + sh.bbox.maxX) + 1;
  const y0 = Math.floor(oy + sh.bbox.minY) - 1, y1 = Math.ceil(oy + sh.bbox.maxY) + 1;

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const lx = x + 0.5 - ox, ly = y + 0.5 - oy;
      const fin = inFin(lx, ly);
      const bd = inEllipse(sh.body, lx, ly);
      if (!fin && bd > 1) continue;

      let color: string;
      if (fin && (ly < 0 || bd > 1)) {
        // Fin: lit leading edge (left), darker toward the trailing edge, darker low down.
        const across = (lx + sh.W / 2) / sh.W;
        let t = 0.42 - 0.25 * across - 0.12 * (1 + ly / sh.H);
        if (!inFin(lx - 1, ly)) t += 0.6; // rim light on the leading edge
        else if (!inFin(lx - 2, ly)) t += 0.3;
        color = ditherPick(dark, t, x, y);
      } else {
        // Body: lit dome.
        const nx = (lx - sh.body.cx) / sh.body.rx, ny = (ly - sh.body.cy) / sh.body.ry;
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        let t = Math.max(0, -0.45 * nx - 0.65 * ny + 0.6 * nz) * 0.75;
        if (bd > 0.8 && ny < -0.3 && nx < 0.6) t += 0.35; // wet sheen along the top of the back
        color = ditherPick(dark, t, x, y);
      }

      // Saddle patch: noisy-edged gray behind the fin (brightness varies per whale).
      if (sh.saddle && !(fin && ly < -1)) {
        const sd = inEllipse(sh.saddle, lx, ly);
        if (sd < 1) {
          const open = sh.openPatch && inEllipse(sh.openPatch, lx, ly) < 1;
          if (!open) color = ditherPick(SADDLE, 0.15 + 0.75 * f.saddleBrightness - 0.25 * sd, x, y);
        }
      }
      // Eye patch
      if (sh.eye && inEllipse(sh.eye, lx, ly) < 1) {
        color = ditherPick(WHITE, 1 - 0.7 * inEllipse(sh.eye, lx, ly) - (ly - sh.eye.cy > 0 ? 0.3 : 0), x, y);
      }
      px(ctx, color, x, y);
    }
  }
  outline(ctx, x0 - 1, y0 - 1, x1 - x0 + 3, y1 - y0 + 3, '#0a1a26');
}

/** Size + fin-base anchor (in art px) for a whale texture. */
export function whaleCanvasSize(species: Species, f: FinFeatures, scale = 1, bodyScale = 1) {
  const { bbox } = whaleShape(species, f, scale, bodyScale);
  const pad = 3;
  const ox = Math.ceil(-bbox.minX) + pad, oy = Math.ceil(-bbox.minY) + pad;
  return { w: Math.ceil(bbox.maxX) + ox + pad, h: Math.ceil(bbox.maxY) + oy + pad, ox, oy };
}

/**
 * Cached whale texture. Display with setScale(CLOSEUP_PX) and the returned
 * origin so the image's position is the fin base.
 */
export function whaleTexture(scene: Phaser.Scene, id: string, species: Species, f: FinFeatures, scale = 1, bodyScale = 1) {
  const key = `whale-${id}-${scale}-${bodyScale}`;
  const { w, h, ox, oy } = whaleCanvasSize(species, f, scale, bodyScale);
  if (!scene.textures.exists(key)) canvasTexture(scene, key, w, h, (ctx) => paintWhale(ctx, species, f, ox, oy, scale, bodyScale));
  return { key, originX: ox / w, originY: oy / h };
}

// ---------------------------------------------------------------------------
// Backdrops (art-pixel resolution)
// ---------------------------------------------------------------------------

/** Dithered Salish Sea sky with clouds and a distant island ridge at the bottom (horizon = h). */
export function paintSky(ctx: Ctx, x: number, y: number, w: number, h: number, seed = 1) {
  gradient(ctx, x, y, w, h, blendRamp(['#8fbfd8', '#a8cfe2', '#c2deec', '#d9eaf2', '#e8f1f4'], 14));
  const r = rng(seed);
  // clouds: clumps of dithered white blobs
  for (let c = 0; c < Math.max(2, Math.round(w / 90)); c++) {
    const cx = x + r() * w, cy = y + 8 + r() * h * 0.35, cw = 18 + r() * 26;
    for (let k = 0; k < 4; k++) {
      const bx = cx + (k - 1.5) * cw * 0.35, by = cy + (k % 2) * 2, rx = cw * (0.3 + r() * 0.2), ry = 4 + r() * 3;
      for (let j = Math.floor(by - ry); j <= by + ry; j++) {
        for (let i = Math.floor(bx - rx); i <= bx + rx; i++) {
          if (i < x || i >= x + w || j < y || j >= y + h) continue;
          const d = ((i - bx) / rx) ** 2 + ((j - by) / ry) ** 2;
          if (d < 0.85) px(ctx, ditherPick(['#e6eef2', '#f4f8fa', '#ffffff'], 1 - d * 0.6 - (j > by ? 0.3 : 0), i, j), i, j);
        }
      }
    }
  }
  // distant islands: a hazy, dithered ridge along the horizon
  const ridge = ['#4f6f63', '#5f7f71', '#7a958a', '#97aea5'];
  const TAU = Math.PI * 2;
  for (let i = 0; i < w; i++) {
    const u = i / w;
    const hgt = Math.max(0, 10 * Math.sin(TAU * (u * 1.3 + 0.15)) + 6 * Math.sin(TAU * (u * 3.7 + 0.4)) + 3 * Math.sin(TAU * u * 11) + 2);
    for (let j = 0; j < hgt; j++) px(ctx, ditherPick(ridge, 0.2 + 0.6 * (j / Math.max(1, hgt)), x + i, y + h - 1 - j), x + i, y + h - 1 - j);
  }
}

/** Dithered water band with a foam line at the top and scattered glints. */
export function paintSea(ctx: Ctx, x: number, y: number, w: number, h: number, seed = 2) {
  gradient(ctx, x, y, w, h, blendRamp(['#4a93b2', '#3a84a3', '#2f6f8f', '#245b77', '#1d4f6a'], 10));
  const r = rng(seed);
  px(ctx, '#ffffff', x, y, w, 1);
  px(ctx, '#bfe2f0', x, y + 1, w, 1);
  for (let k = 0; k < (w * h) / 280; k++) {
    const gx = x + Math.floor(r() * (w - 6)), gy = y + 3 + Math.floor(r() * (h - 4)), gw = 2 + Math.floor(r() * 5);
    px(ctx, '#8cc3da', gx, gy, gw, 1);
    px(ctx, '#1d4f6a', gx + 1, gy + 1, gw, 1);
  }
}

/** Lumpy foam splash (used to obscure poor photos and where a fin breaks the surface). */
export function paintSplash(ctx: Ctx, cx: number, cy: number, rx: number, ry: number) {
  // a clump of overlapping round lumps, like spray / cumulus — white with a shaded underside
  const r = rng(Math.round(cx * 31 + cy * 17));
  const lumps = Array.from({ length: 6 }, (_, k) => {
    const a = (k / 6) * Math.PI * 2 + r();
    const s = k === 0 ? 0 : 0.5;
    return { x: cx + Math.cos(a) * rx * s, y: cy + Math.sin(a) * ry * s, rx: rx * (0.45 + 0.15 * r()), ry: ry * (0.45 + 0.15 * r()) };
  });
  for (let j = Math.floor(cy - ry); j <= cy + ry; j++) {
    for (let i = Math.floor(cx - rx); i <= cx + rx; i++) {
      let d = Infinity, under = false;
      for (const l of lumps) {
        const dl = ((i + 0.5 - l.x) / l.rx) ** 2 + ((j + 0.5 - l.y) / l.ry) ** 2;
        if (dl < d) { d = dl; under = j + 0.5 > l.y + l.ry * 0.45; }
      }
      if (d >= 1) continue;
      px(ctx, under && d > 0.45 ? '#bcd9e6' : d > 0.8 ? '#e3f1f7' : '#ffffff', i, j);
    }
  }
}
