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
 *
 * The body is a side-view silhouette along u (0 = tip of the head, 1 = end of the tail
 * stock): a rounded melon, the deepest point under the dorsal fin, then a long taper to a
 * thin tail stock with flukes. Everything above the water line during a normal surfacing
 * (fin, back, saddle) keeps the same shape as before, so ID shots don't change.
 */
function whaleShape(species: Species, f: FinFeatures, scale: number, bodyScale: number, floyd = false) {
  const s = scale / CLOSEUP_PX;
  const isOrca = species === 'srkw' || species === 'biggs';
  const W = 60 * s;
  const H = (40 + 130 * f.height) * s;

  // Body silhouette.
  const xHead = -3.3 * W * bodyScale;
  const xTail = 2.5 * W * bodyScale;
  const L = xTail - xHead;
  const R = 36 * s; // half-thickness at the deepest point
  const uOf = (x: number) => (x - xHead) / L;
  // The tail stock stays level and low, so the flukes never poke up during a normal surfacing.
  const mid = (u: number) => 24 * s + 4 * s * smooth01((u - 0.5) / 0.5);
  const half = (u: number) => {
    const a = Math.min(1, Math.max(0, u / (isOrca ? 0.3 : 0.38)));
    const head = Math.sqrt(1 - (1 - a) * (1 - a)); // rounded melon
    const taper = 1 - 0.87 * smooth01((u - 0.42) / 0.58);
    return R * head * taper;
  };
  /** Position across the body: -1 = top of the back, 1 = belly; null if outside. */
  const bodyV = (x: number, y: number) => {
    const u = uOf(x);
    if (u < 0 || u > 1) return null;
    const h = half(u);
    if (h <= 0.01) return null;
    const v = (y - mid(u)) / h;
    return v >= -0.95 && v <= 1 ? { u, v } : null;
  };
  const body = { cx: xHead + L * 0.45, cy: mid(0.45) }; // breach rotation center
  const eye = { x: xHead + L * 0.13, y: mid(0.13) - half(0.13) * 0.1 }; // just ahead of the eye patch

  // Flukes, seen edge-on at a slight angle: a notched "Y" off the tail stock.
  const fl = (isOrca ? 1.0 : 1.35) * W * bodyScale;
  const ty = mid(1), th = half(0.97);
  const spread = (isOrca ? 0.3 : 0.4) * W;
  const flukes: P[] = [
    { x: xTail - 0.25 * W * bodyScale, y: ty - th },
    { x: xTail + fl * 0.55, y: ty - spread * 0.3 },
    { x: xTail + fl, y: ty - spread * 0.55 },
    { x: xTail + fl * 0.92, y: ty - spread * 0.35 },
    { x: xTail + fl * 0.62, y: ty }, // the notch
    { x: xTail + fl * 0.9, y: ty + spread * 0.55 },
    { x: xTail + fl * 0.95, y: ty + spread * 0.75 },
    { x: xTail + fl * 0.5, y: ty + spread * 0.4 },
    { x: xTail - 0.25 * W * bodyScale, y: ty + th },
  ];

  // Pectoral fin on the near side, angled back and down: an orca's is a broad paddle,
  // a humpback's is long, narrow and white.
  const pu = isOrca ? 0.24 : 0.22;
  const px0 = xHead + L * pu, py0 = mid(pu) + half(pu) * 0.45;
  const pLen = (isOrca ? 1.05 : 2.4) * W * bodyScale, pWid = (isOrca ? 0.48 : 0.3) * W * bodyScale;
  const ang = (isOrca ? 50 : 35) * (Math.PI / 180);
  const pec: P[] = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    // paddle: fuller toward the tip
    const along = (Math.cos(a) + 1) / 2;
    const w = pWid * (isOrca ? 0.55 + 0.45 * along : 0.8 + 0.2 * Math.sin(along * Math.PI)) * Math.sin(a);
    const l = pLen * along;
    pec.push({ x: px0 + Math.cos(ang) * l - Math.sin(ang) * w, y: py0 + Math.sin(ang) * l + Math.cos(ang) * w });
  }

  const saddle: Ellipse | null = f.saddle !== 'none' ? { cx: W * 0.95, cy: -6 * s, rx: W * 0.85, ry: 11 * s } : null;
  const openPatch: Ellipse | null = f.saddle === 'open' ? { cx: W * 0.7, cy: -10 * s, rx: W * 0.3, ry: 5 * s } : null;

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

  // "Pink Floyd": a male orca's penis out of the genital slit on the belly, about 60% of
  // the way back. It's long, slender and curls (prehensile); naturalists see it now and
  // then, mostly when males are socializing. Only drawn on request (see PhotoScene).
  let penis: { pts: P[]; r: number[] } | null = null;
  if (floyd) {
    const bu = 0.6, Lp = L * 0.22;
    const b0 = { x: xHead + L * bu, y: mid(bu) + half(bu) * 0.85 };
    const c1 = { x: b0.x + Lp * 0.3, y: b0.y + Lp * 0.55 };
    const c2 = { x: b0.x - Lp * 0.15, y: b0.y + Lp * 0.85 };
    const tip = { x: b0.x - Lp * 0.55, y: b0.y + Lp * 0.6 };
    const pts: P[] = [], rs: number[] = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, m = 1 - t;
      pts.push({
        x: m * m * m * b0.x + 3 * m * m * t * c1.x + 3 * m * t * t * c2.x + t * t * t * tip.x,
        y: m * m * m * b0.y + 3 * m * m * t * c1.y + 3 * m * t * t * c2.y + t * t * t * tip.y,
      });
      rs.push(Math.max(1.1, R * (0.21 - 0.12 * t)));
    }
    penis = { pts, r: rs };
  }

  const all = [...fin, ...flukes, ...pec, ...(penis ? penis.pts.map((p, i) => ({ x: p.x, y: p.y + penis!.r[i] })) : [])];
  const minX = Math.min(xHead, ...all.map((p) => p.x));
  const maxX = Math.max(xTail, ...all.map((p) => p.x));
  const minY = Math.min(-R, ...all.map((p) => p.y));
  const maxY = Math.max(24 * s + R, ...all.map((p) => p.y));
  return { isOrca, W, H, body, eye, bodyV, flukes, pec, saddle, openPatch, fin, penis, bbox: { minX, maxX, minY, maxY } };
}

function smooth01(t: number) {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

const ORCA_BLACK = ['#05060a', '#0d0f14', '#181b22', '#262b34', '#3d4552', '#5d6878'];
const HUMPBACK = ['#14181c', '#20262c', '#2d343b', '#3b434c', '#56606a', '#77818b'];
const SADDLE = ['#5d666c', '#7f888e', '#a4acb1', '#c3c9cd', '#dde2e4'];
const WHITE = ['#8f9aa1', '#c4ccd1', '#e6ebee', '#ffffff'];
const HUMPBACK_BELLY = ['#6f7a83', '#9aa5ad', '#c3cbd1', '#e3e8eb'];
const FLOYD_PINK = ['#7d3347', '#a94c62', '#cf7184', '#eaa0aa', '#fbcfcc'];

/** How far into the penis tube a point is: null outside, else a light value 0..1 (lit from the upper left). */
function floydAt(penis: { pts: P[]; r: number[] }, x: number, y: number) {
  let best: { d: number; i: number } | null = null;
  for (let i = 0; i < penis.pts.length; i++) {
    const p = penis.pts[i];
    const d = Math.hypot(x - p.x, y - p.y) / penis.r[i];
    if (d < 1 && (!best || d < best.d)) best = { d, i };
  }
  if (!best) return null;
  const p = penis.pts[best.i];
  const nx = (x - p.x) / penis.r[best.i], ny = (y - p.y) / penis.r[best.i];
  return Math.max(0, Math.min(1, 0.55 - 0.45 * nx - 0.55 * ny));
}

/** Orca white areas in body coordinates: chin + belly, the flank lobe behind the dorsal, eye patch. */
function orcaWhite(u: number, v: number) {
  if (u > 0.05 && u < 0.62 && v > 0.42 + 0.25 * Math.max(0, 0.15 - u) * 6) return true; // chin & belly
  if (u >= 0.55 && u < 0.84) {
    const k = Math.sin(Math.PI * ((u - 0.55) / 0.29)); // flank lobe sweeps up behind the fin
    if (v > 0.45 - 0.75 * k) return true;
  }
  const eu = (u - 0.205) / 0.07, ev = (v + 0.32 - (u - 0.205) * 1.2) / 0.17; // eye patch, tilted up toward the back
  return eu * eu + ev * ev < 1;
}

/**
 * Paint a whale into a canvas with its fin base at art-pixel (ox, oy).
 * Light comes from the upper left; shading is banded, then everything is outlined.
 */
export function paintWhale(ctx: Ctx, species: Species, f: FinFeatures, ox: number, oy: number, scale = 1, bodyScale = 1, floyd = false) {
  const sh = whaleShape(species, f, scale, bodyScale, floyd);
  const inFloyd = (x: number, y: number) => (sh.penis ? floydAt(sh.penis, x, y) : null);
  const dark = sh.isOrca ? ORCA_BLACK : HUMPBACK;
  const inFin = (x: number, y: number) => inPolygon(sh.fin, x, y);
  const inPec = (x: number, y: number) => inPolygon(sh.pec, x, y);
  const inFluke = (x: number, y: number) => inPolygon(sh.flukes, x, y);
  const x0 = Math.floor(ox + sh.bbox.minX) - 1, x1 = Math.ceil(ox + sh.bbox.maxX) + 1;
  const y0 = Math.floor(oy + sh.bbox.minY) - 1, y1 = Math.ceil(oy + sh.bbox.maxY) + 1;

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const lx = x + 0.5 - ox, ly = y + 0.5 - oy;
      const fin = inFin(lx, ly);
      const bv = sh.bodyV(lx, ly);
      const fluke = !bv && inFluke(lx, ly);
      const pec = inPec(lx, ly);
      const pink = !pec ? inFloyd(lx, ly) : null;
      if (!fin && !bv && !fluke && !pec && pink === null) continue;

      let color: string;
      if (pink !== null) {
        // Drawn over the belly, with a dark edge where it meets the body.
        const edge = bv && (inFloyd(lx - 1, ly) === null || inFloyd(lx + 1, ly) === null || inFloyd(lx, ly - 1) === null || inFloyd(lx, ly + 1) === null);
        color = edge ? '#4a1a28' : ditherPick(FLOYD_PINK, pink, x, y);
      } else if (pec) {
        // Near-side pectoral fin, drawn over the body with its own dark edge.
        const edge = !inPec(lx - 1, ly) || !inPec(lx + 1, ly) || !inPec(lx, ly - 1) || !inPec(lx, ly + 1);
        if (edge && (bv || fin)) color = '#0a1a26';
        else if (sh.isOrca) color = ditherPick(dark, !inPec(lx, ly - 2) ? 0.7 : 0.3, x, y);
        else color = ditherPick(HUMPBACK_BELLY, !inPec(lx, ly - 2) ? 1 : 0.55, x, y);
      } else if (fin && (ly < 0 || !bv)) {
        // Fin: lit leading edge (left), darker toward the trailing edge, darker low down.
        const across = (lx + sh.W / 2) / sh.W;
        let t = 0.42 - 0.25 * across - 0.12 * (1 + ly / sh.H);
        if (!inFin(lx - 1, ly)) t += 0.6; // rim light on the leading edge
        else if (!inFin(lx - 2, ly)) t += 0.3;
        color = ditherPick(dark, t, x, y);
      } else if (fluke) {
        color = ditherPick(dark, !inFluke(lx, ly - 1) ? 0.6 : 0.2, x, y);
      } else {
        // Body: lit from above, like a long rounded log.
        const { u, v } = bv!;
        const nz = Math.sqrt(Math.max(0, 1 - v * v));
        let t = Math.max(0, -0.7 * v + 0.55 * nz) * 0.75;
        if (v < -0.62 && u > 0.08 && u < 0.7) t += 0.3; // wet sheen along the top of the back
        color = ditherPick(dark, t, x, y);
        if (sh.isOrca && orcaWhite(u, v)) {
          color = ditherPick(WHITE, 0.95 - Math.max(0, v - 0.6) * 1.2, x, y);
        } else if (!sh.isOrca && v > 0.5 && u > 0.04 && u < 0.75) {
          // Humpback: pale belly with dark throat pleats toward the head.
          const pleat = u < 0.45 && Math.round(ly) % 3 === 0;
          color = ditherPick(HUMPBACK_BELLY, pleat ? 0.05 : 0.8 - (v - 0.5) * 0.6, x, y);
        }
        if (Math.abs(lx - sh.eye.x) < 1 && Math.abs(ly - sh.eye.y) < 0.8) color = sh.isOrca ? '#000000' : '#0a0c10';
      }

      // Saddle patch: gray behind the fin (brightness varies per whale).
      if (sh.saddle && !pec && pink === null && !(fin && ly < -1)) {
        const sd = inEllipse(sh.saddle, lx, ly);
        if (sd < 1) {
          const open = sh.openPatch && inEllipse(sh.openPatch, lx, ly) < 1;
          if (!open) color = ditherPick(SADDLE, 0.15 + 0.75 * f.saddleBrightness - 0.25 * sd, x, y);
        }
      }
      px(ctx, color, x, y);
    }
  }
  outline(ctx, x0 - 1, y0 - 1, x1 - x0 + 3, y1 - y0 + 3, '#0a1a26');
}

/** Size + fin-base anchor (in art px) for a whale texture, plus the body center relative to the fin base. */
export function whaleCanvasSize(species: Species, f: FinFeatures, scale = 1, bodyScale = 1, floyd = false) {
  const { bbox, body, H } = whaleShape(species, f, scale, bodyScale, floyd);
  const pad = 3;
  const ox = Math.ceil(-bbox.minX) + pad, oy = Math.ceil(-bbox.minY) + pad;
  return { w: Math.ceil(bbox.maxX) + ox + pad, h: Math.ceil(bbox.maxY) + oy + pad, ox, oy, bodyX: body.cx, bodyY: body.cy, finH: H };
}

export interface WhaleTex {
  key: string;
  /** Texture size in art px. */
  w: number;
  h: number;
  /** Origin that puts the image position at the fin base. */
  originX: number;
  originY: number;
  /** Origin at the middle of the body (for rotating a breach). */
  bodyOriginX: number;
  bodyOriginY: number;
  /** Fin height in art px. */
  finH: number;
}

/**
 * Cached whale texture. Display with setScale(CLOSEUP_PX) and the returned
 * origin so the image's position is the fin base.
 */
export function whaleTexture(scene: Phaser.Scene, id: string, species: Species, f: FinFeatures, scale = 1, bodyScale = 1, floyd = false): WhaleTex {
  const key = `whale-${id}-${scale}-${bodyScale}${floyd ? '-floyd' : ''}`;
  const { w, h, ox, oy, bodyX, bodyY, finH } = whaleCanvasSize(species, f, scale, bodyScale, floyd);
  if (!scene.textures.exists(key)) canvasTexture(scene, key, w, h, (ctx) => paintWhale(ctx, species, f, ox, oy, scale, bodyScale, floyd));
  return { key, w, h, originX: ox / w, originY: oy / h, bodyOriginX: (ox + bodyX) / w, bodyOriginY: (oy + bodyY) / h, finH };
}

/**
 * The same whale standing head-up (spy-hop, lunge): the side-view texture turned 90°
 * clockwise, which is lossless for pixel art. The head is at the top row; use the returned
 * origin (top of the head, centered on the body) and crop rows to hide what's underwater.
 */
export function uprightWhaleTexture(scene: Phaser.Scene, side: WhaleTex) {
  const key = `${side.key}-up`;
  const w = side.h, h = side.w;
  if (!scene.textures.exists(key)) {
    const src = scene.textures.get(side.key).getSourceImage() as HTMLCanvasElement;
    canvasTexture(scene, key, w, h, (ctx) => {
      ctx.translate(w, 0);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(src, 0, 0);
    });
  }
  // Original row y becomes column (w - 1 - y): the body's center line.
  return { key, w, h, originX: (w - side.bodyOriginY * side.h) / w, originY: 0 };
}

/** Cached splash texture (art px radii). */
export function splashTexture(scene: Phaser.Scene, rx: number, ry: number) {
  rx = Math.max(3, Math.round(rx));
  ry = Math.max(2, Math.round(ry));
  const key = `splash-${rx}-${ry}`;
  if (!scene.textures.exists(key)) canvasTexture(scene, key, rx * 2 + 2, ry * 2 + 2, (ctx) => paintSplash(ctx, rx + 1, ry + 1, rx, ry));
  return key;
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
