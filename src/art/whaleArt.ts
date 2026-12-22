// Side-view pixel art for the camera close-up and ID guide (Photo/Identify).
//
// Each whale's fin is rasterized from its FinFeatures data (height, hook, tip,
// nicks, saddle), so adding a whale is still just a data entry — and nicks and
// saddle patches stay distinct enough to identify individuals.
//
// Close-ups use CLOSEUP_PX design pixels per art pixel; textures are drawn at
// art resolution and displayed at setScale(CLOSEUP_PX).

import Phaser from 'phaser';
import type { EyePatch, FinFeatures, FlukePattern, IdView, SaddleShape, Species } from '../data/whales';
import { blendRamp, canvasTexture, ditherPick, gradient, outline, px, rng, type Ctx } from './pixelKit';

/** Design pixels per art pixel in close-up views (≈ the boat world's on-screen pixel size). */
export const CLOSEUP_PX = 2;

/**
 * How far the fin base rises above the water at the top of a surfacing, in the whale's own
 * units (× scale / CLOSEUP_PX art px): enough to show the whole saddle patch.
 */
export const SURFACED_BACK = 36;

type P = { x: number; y: number };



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
  // The fin: base width B where it flares into the back, height H. `height` and `hook` map to
  // the height / base-width ratio and tip lean measured on real fins (see finCards.ts).
  const B = W * 1.1;
  const finRatio = 1 + (f.height - 0.47) / 0.85;
  const finLean = (f.hook + 0.08) / 1.15;
  // A humpback's dorsal is a small knob on a low hump (`height` 0.2..0.3 → ~0.14..0.19 W tall).
  const H = isOrca ? finRatio * B : W * (0.04 + 0.5 * f.height);

  // Body silhouette. Humpbacks are longer, with the small dorsal about 2/3 of the way back
  // and a long, flat, sloping head (not an orca's round melon).
  const xHead = (isOrca ? -3.3 : -4.8) * W * bodyScale;
  const xTail = (isOrca ? 2.5 : 2.4) * W * bodyScale;
  const L = xTail - xHead;
  const R = (isOrca ? 45 : 48) * s; // half-thickness at the deepest point (a real orca is ~4x as long as it is deep)
  const uOf = (x: number) => (x - xHead) / L;
  // The tail stock stays level and low, so the flukes never poke up during a normal surfacing.
  // A humpback's head sits lower than its back: the top of the head slopes down to the snout.
  const mid = (u: number) => 24 * s + 4 * s * smooth01((u - 0.5) / 0.5) + (isOrca ? 0 : R * 0.32 * (1 - smooth01(u / 0.4)));
  const half = (u: number) => {
    let head: number;
    if (isOrca) {
      const a = Math.min(1, Math.max(0, u / 0.3));
      head = Math.sqrt(1 - (1 - a) * (1 - a)); // rounded melon
    } else head = 0.3 + 0.7 * smooth01(u / 0.42) ** 0.7; // long tapering head, flat-ish snout
    const taper = isOrca ? 1 - 0.89 * smooth01((u - 0.5) / 0.5) : 1 - 0.9 * smooth01((u - 0.55) / 0.45);
    return R * head * taper;
  };
  // Humpback tubercles: a row of knobs along the top of the head.
  const knob = (u: number) => {
    if (isOrca || u < 0.02 || u > 0.24) return 0;
    const k = (u - 0.02) / 0.022;
    return 0.08 * Math.sqrt(Math.max(0, 1 - ((k - Math.round(k)) / 0.35) ** 2));
  };
  /** Position across the body: -1 = top of the back, 1 = belly; null if outside. */
  const bodyV = (x: number, y: number) => {
    const u = uOf(x);
    if (u < 0 || u > 1) return null;
    const h = half(u);
    if (h <= 0.01) return null;
    const v = (y - mid(u)) / h;
    return v >= -0.95 - knob(u) && v <= 1 ? { u, v } : null;
  };
  const body = { cx: xHead + L * 0.45, cy: mid(0.45) }; // breach rotation center
  // Orca: just ahead of the eye patch. Humpback: low on the head, above the corner of the mouth.
  const eyeU = isOrca ? 0.13 : 0.24;
  const eye = { x: xHead + L * eyeU, y: mid(eyeU) + half(eyeU) * (isOrca ? -0.1 : 0.12) };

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
  // A humpback's is about a third of its body long, with knobs along the leading edge.
  const pu = isOrca ? 0.24 : 0.3;
  const px0 = xHead + L * pu, py0 = mid(pu) + half(pu) * 0.45;
  const pLen = (isOrca ? 1.05 : 2.3) * W * bodyScale, pWid = (isOrca ? 0.48 : 0.26) * W * bodyScale;
  const ang = (isOrca ? 50 : 32) * (Math.PI / 180);
  const pec: P[] = [];
  const pecN = isOrca ? 20 : 120;
  for (let i = 0; i < pecN; i++) {
    const a = (i / pecN) * Math.PI * 2;
    const along = (Math.cos(a) + 1) / 2; // 0 at the base, 1 at the tip
    let w: number;
    if (isOrca) w = pWid * (0.55 + 0.45 * along) * Math.sin(a); // paddle: fuller toward the tip
    else {
      // Long and narrow, tapering to a point; scalloped bumps on the leading (lower-front) edge.
      const bumps = Math.sin(a) > 0 && along > 0.15 ? 0.28 * Math.max(0, Math.sin(along * Math.PI * 9)) : 0;
      w = pWid * (0.85 + bumps) * Math.sin(Math.PI * Math.min(1, along * 1.05 + 0.08)) ** 0.6 * Math.sin(a);
    }
    const l = pLen * along;
    pec.push({ x: px0 + Math.cos(ang) * l - Math.sin(ang) * w, y: py0 + Math.sin(ang) * l + Math.cos(ang) * w });
  }

  // Saddle patch: a gray oval lying ON the back just behind the fin (in body coordinates, so
  // it follows the curve of the back), reaching a little way up the base of the fin.
  const sad = { uc: uOf(W * 0.65), ru: (W * 0.85) / L, vc: -0.5, rv: 0.8 };
  /** Normalized distance from the saddle's middle (< 1 inside), or null. */
  const ovalSaddle = (x: number, y: number) => {
    const u = uOf(x), h = half(u);
    if (h <= 0.01) return null;
    const v = (y - mid(u)) / h;
    return ((u - sad.uc) / sad.ru) ** 2 + ((v - sad.vc) / sad.rv) ** 2;
  };
  const realSaddle = f.saddleShape ? shapedSaddle(f.saddleShape, B, (x) => {
    const u = uOf(x);
    return mid(u) - half(u) * 0.95; // top of the back
  }) : null;
  const saddle = f.saddle === 'none' && !realSaddle ? null : realSaddle ?? ovalSaddle;
  /** Saddle-normalized coords (x -1 front .. 1 back, y -1 top .. 1 bottom) → art px. */
  const saddleP = (nx: number, ny: number): P => {
    const u = sad.uc + nx * sad.ru;
    return { x: xHead + L * u, y: mid(u) + half(u) * (sad.vc + ny * sad.rv) };
  };
  const saddleMarks = !saddle ? { black: [], scars: [] }
    : realSaddle ? { black: [], scars: saddleIntrusions({ ...f, saddle: 'closed' }, saddleP, s).scars }
    : saddleIntrusions(f, saddleP, s);

  const finBaseY = mid(uOf(0)) - half(uOf(0)) * 0.95; // top of the back under the fin

  // Fin polygon from the average real fin outline (see FIN_LEAD / FIN_TRAIL), stretched to
  // this whale's height and lean, with its tip rounding and trailing-edge nicks. The base
  // flares into the top of the back like a real fin's.
  const fin: P[] = [];
  const tallness = Math.min(1, Math.max(0, (finRatio - 1) / 0.5));
  const edgeAt = (table: [number[], number[]], h: number) => {
    const hc = Math.min(1, Math.max(0, h));
    const i = Math.min(FIN_STEPS - 1, Math.floor(hc * FIN_STEPS)), t = hc * FIN_STEPS - i;
    const at = (tb: number[]) => tb[i] * (1 - t) + tb[i + 1] * t;
    return at(table[0]) * (1 - tallness) + at(table[1]) * tallness;
  };
  const rt = f.roundTip;
  const finX = (h: number, side: 'lead' | 'trail') => {
    let x = side === 'lead' ? edgeAt([FIN_LEAD.std, FIN_LEAD.tall], h) : edgeAt([FIN_TRAIL.std, FIN_TRAIL.tall], h);
    if (h < 0) x += (side === 'lead' ? -1 : 1) * -h * 0.4; // below the back: keep flaring
    // Rounded tips stay wide right up to the top.
    if (h > 0.84) {
      const c = (edgeAt([FIN_LEAD.std, FIN_LEAD.tall], h) + edgeAt([FIN_TRAIL.std, FIN_TRAIL.tall], h)) / 2;
      const hw = 0.085 * rt * Math.sqrt(Math.max(0, 1 - ((h - 0.92) / 0.08) ** 2));
      x = side === 'lead' ? Math.min(x, c - hw) : Math.max(x, c + hw);
    }
    return (x + finLean * Math.max(0, h)) * B;
  };
  const yOf = (h: number) => finBaseY - h * H;
  // Nicks must stay at least ~1.5 art px deep so they're readable at small sizes.
  const nickDepth = Math.max(1.6, 7 * s);
  if (isOrca) {
    for (let i = -15; i <= 100; i++) fin.push({ x: finX(i / 100, 'lead'), y: yOf(i / 100) });
    for (let i = 100; i >= -15; i--) {
      const h = i / 100;
      let x = finX(h, 'trail');
      for (const n of f.nicks) {
        const d = Math.abs(h - n);
        if (d < 0.035) x -= nickDepth * (1 - d / 0.035);
      }
      fin.push({ x, y: yOf(h) });
    }
  } else {
    // Humpback: a long low hump rising to a small, stubby fin with a blunt tip that leans back.
    const lean = 0.06 + 0.2 * f.hook;
    const tip = { x: W * lean, y: finBaseY - H };
    // The hump starts and ends on the real back line (it slopes down behind the fin), then the
    // outline closes deep inside the body, so the fin fuses into the back with no corner.
    const backAt = (x: number) => mid(uOf(x)) - half(uOf(x)) * 0.95 + 1.5 * s;
    const x0 = -1.5 * W, x1 = tip.x + W * 0.45;
    const pts: P[] = [
      { x: x0, y: backAt(x0) + R * 0.4 },
      { x: x0, y: backAt(x0) },
      { x: -0.9 * W, y: finBaseY - H * 0.1 },
      { x: -0.4 * W, y: finBaseY - H * 0.35 },
      { x: tip.x - W * 0.2, y: tip.y + H * 0.15 },
      { x: tip.x - W * 0.08, y: tip.y },
      { x: tip.x + W * 0.06, y: tip.y + H * 0.05 },
      { x: tip.x + W * 0.12, y: tip.y + H * 0.35 },
      { x: tip.x + W * 0.12, y: finBaseY - H * 0.2 },
      { x: tip.x + W * 0.28, y: (finBaseY - H * 0.05 + backAt(tip.x + W * 0.28)) / 2 },
      { x: x1, y: backAt(x1) },
      { x: x1, y: backAt(x1) + R * 0.4 },
    ];
    // Smooth it (Chaikin), then cut any nicks into the back edge.
    let poly = pts;
    for (let k = 0; k < 3; k++) {
      const out: P[] = [poly[0]];
      for (let i = 0; i < poly.length - 1; i++) {
        const a = poly[i], b = poly[i + 1];
        out.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
      }
      out.push(poly[poly.length - 1]);
      poly = out;
    }
    for (const p of poly) {
      if (p.x > tip.x) {
        const h = (finBaseY - p.y) / H;
        for (const n of f.nicks) if (Math.abs(h - n) < 0.08) p.x -= Math.max(1.2, 3 * s) * (1 - Math.abs(h - n) / 0.08);
      }
      fin.push(p);
    }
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
  // Middle of the eye patch (for eye-patch close-ups) and the body's half-thickness there.
  // Eye patch: starts just behind and above the eye; 22..58 (x s) art px long.
  const ep = f.eye ?? DEFAULT_EYE;
  const epLen = (22 + 36 * ep.size) * s * Math.min(1, bodyScale + 0.2);
  const epHt = epLen / (1.7 + 2.3 * ep.len);
  const epX = xHead + L * 0.145 + epLen / 2;
  const epU = uOf(epX);
  const eyePatch = { x: epX, y: mid(epU) - half(epU) * 0.32, r: half(epU) };
  const inEye = (x: number, y: number) => isOrca && inEyePatch(ep, eyePatch.x, eyePatch.y, epLen, epHt, x, y);
  return { isOrca, W, B, H, finBaseY, knob, eyeU, pecAxis: { x: px0, y: py0, len: pLen, ang }, body, eye, eyePatch, inEye, bodyV, flukes, pec, saddle, saddleMarks, fin, penis, bbox: { minX, maxX, minY, maxY } };
}

/**
 * Average real fin outline (median of ~100 measured fins): leading / trailing edge x at
 * heights 0, 0.05 .. 1, in base widths from the base's middle, with the tip's lean removed.
 * `std` = females and young whales, `tall` = adult males' tall straight fins.
 */
const FIN_STEPS = 20;
const FIN_LEAD = {
  std: [-0.47, -0.42, -0.39, -0.37, -0.36, -0.35, -0.33, -0.33, -0.32, -0.31, -0.3, -0.29, -0.28, -0.26, -0.25, -0.23, -0.21, -0.19, -0.16, -0.12, -0.04],
  tall: [-0.5, -0.43, -0.38, -0.36, -0.34, -0.32, -0.29, -0.27, -0.26, -0.25, -0.24, -0.23, -0.21, -0.21, -0.19, -0.18, -0.17, -0.15, -0.13, -0.1, -0.02],
};
const FIN_TRAIL = {
  std: [0.52, 0.41, 0.35, 0.3, 0.27, 0.24, 0.21, 0.19, 0.16, 0.14, 0.12, 0.11, 0.09, 0.08, 0.07, 0.07, 0.07, 0.07, 0.07, 0.07, 0.03],
  tall: [0.5, 0.41, 0.36, 0.33, 0.3, 0.28, 0.26, 0.24, 0.22, 0.2, 0.18, 0.16, 0.14, 0.12, 0.11, 0.09, 0.08, 0.07, 0.06, 0.05, 0.01],
};
/** Saddle depths are squashed a bit: our fins are drawn bigger than life relative to the body. */
const SADDLE_SQUASH = 0.9;
/** Past the end of the measured card, the saddle's lower edge rises to the back over this far (in Bw). */
const SADDLE_TAPER = 0.9;

/**
 * Saddle from measured columns: returns a 0..1 "distance from the middle" like the oval
 * saddle (< 1 inside), or null. Between columns the signed distance to each column's
 * nearest range edge is blended, so shapes morph smoothly instead of stepping.
 */
function shapedSaddle(sh: SaddleShape, bw: number, backY: (x: number) => number) {
  const tbx = bw / 2; // the fin's trailing base
  // Last column the card actually showed; past it, extend that column and taper it off.
  const lastSeen = Math.min(sh.cols.length - 1, Math.floor((sh.edge - sh.x0) / sh.step + 1e-6));
  const tail = sh.cols[lastSeen]?.length ? sh.cols[lastSeen] : null;
  const tailTop = tail ? Math.min(...tail.map((r) => r[0])) : 0;
  const tailBot = tail ? Math.max(...tail.map((r) => r[1])) : 0;
  const OUT = -0.12;
  const sdCol = (i: number, d: number): number => {
    let ranges: [number, number][];
    if (i < 0) return OUT;
    if (i <= lastSeen) ranges = sh.cols[i] ?? [];
    else if (!tail) return OUT;
    else {
      const k = 1 - ((i - lastSeen) * sh.step) / SADDLE_TAPER;
      if (k <= 0) return OUT;
      ranges = [[tailTop, tailTop + (tailBot - tailTop) * k]];
    }
    let best = OUT;
    for (const [a, b] of ranges) best = Math.max(best, Math.min(d - a, b - d));
    return best;
  };
  return (x: number, y: number): number | null => {
    const xr = (x - tbx) / bw;
    const c = (xr - sh.x0) / sh.step;
    if (c < -1) return null;
    const d = (y - backY(x)) / (bw * SADDLE_SQUASH);
    const i = Math.floor(c), t = c - i;
    const sd = sdCol(i, d) * (1 - t) + sdCol(i + 1, d) * t;
    if (sd <= 0) return null;
    return 1 - Math.min(1, sd / 0.12);
  };
}

/** A stroke through the saddle patch: a polyline (art px, fin-base coords) with a width that tapers. */
type Stroke = { pts: P[]; w: number; taper: number };

/**
 * The saddle's black intrusions (open / finger / hook / notch) and pale scratches, as strokes.
 * Shapes are laid out in saddle-normalized coords (x -1 front .. 1 back, y -1 top .. 1 bottom).
 */
function saddleIntrusions(f: FinFeatures, P: (nx: number, ny: number) => P, s: number): { black: Stroke[]; scars: Stroke[] } {
  const at = f.saddleAt ?? 0.5;
  const x0 = -0.55 + 0.6 * at;
  const thin = Math.max(1.5, 3.5 * s);
  const black: Stroke[] = [];
  switch (f.saddle) {
    case 'open': // a broad black bay opening down from the top
      black.push({ pts: [P(x0, -1.5), P(x0 + 0.08, -0.3), P(x0 + 0.18, 0.2)], w: Math.max(2.6, 10 * s), taper: 0.5 });
      break;
    case 'finger': // a thin black finger reaching down and back
      black.push({ pts: [P(x0, -1.4), P(x0 + 0.12, -0.1), P(x0 + 0.24, 0.55)], w: thin, taper: 0.45 });
      break;
    case 'hook': // a finger that turns forward at the bottom, like a J or a checkmark
      black.push({ pts: [P(x0 + 0.08, -1.4), P(x0 + 0.12, 0.45), P(x0 - 0.25, 0.1)], w: thin * 1.15, taper: 0.3 });
      break;
    case 'notch': // a short, wide vertical notch
      black.push({ pts: [P(x0 + 0.05, -1.4), P(x0 + 0.05, -0.15)], w: Math.max(1.8, 6 * s), taper: 0.15 });
      break;
  }
  const scars: Stroke[] = [];
  for (let i = 0; i < (f.saddleScars ?? 0); i++) {
    const a = 0.05 + 0.3 * i + 0.25 * at;
    scars.push({ pts: [P(a, -1.1), P(a + 0.3, 1.1)], w: Math.max(0.55, 0.9 * s), taper: 0 });
  }
  return { black, scars };
}

/** Is (x, y) inside a stroke? */
function inStroke(st: Stroke, x: number, y: number) {
  let walked = 0;
  const total = st.pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - st.pts[i].x, p.y - st.pts[i].y), 0);
  for (let i = 1; i < st.pts.length; i++) {
    const a = st.pts[i - 1], b = st.pts[i];
    const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len2));
    const d = Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy));
    const along = (walked + t * Math.sqrt(len2)) / (total || 1);
    if (d < (st.w / 2) * (1 - st.taper * along)) return true;
    walked += Math.sqrt(len2);
  }
  return false;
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
/** Newborn orcas' "white" is peachy orange for their first months. */
const CALF_ORANGE = ['#9a6a52', '#d39a78', '#efc09c', '#fbdcc0'];
const SCAR = ['#56606c', '#7d8794', '#a3acb6'];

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

const DEFAULT_EYE: EyePatch = { size: 0.5, len: 0.5, tilt: 0.5, taper: 0.3, dome: 0.3, front: 0.1, notch: 0, frontNotch: false, spots: 0 };

/** Orca white areas in body coordinates: chin + belly and the flank lobe behind the dorsal. */
function orcaWhite(u: number, v: number) {
  if (u > 0.05 && u < 0.62 && v > 0.42 + 0.25 * Math.max(0, 0.15 - u) * 6) return true; // chin & belly
  if (u >= 0.66 && u < 0.92) {
    // Flank lobe: sweeps up well behind the fin, below and behind the saddle patch.
    const k = Math.sin(Math.PI * ((u - 0.66) / 0.26)) * (0.6 + 0.4 * Math.min(1, (u - 0.66) / 0.13));
    if (v > 0.45 - 0.55 * k) return true;
  }
  return false;
}

/**
 * The eye patch, in art px around its middle (cx, cy), `len` px long and `ht` px tall. Real
 * left-side patches are nearly level "loaves": a domed top over a flatter bottom, the back end
 * often narrower, sometimes a dip in the top, a step cut from the lower front, or dark spots.
 */
function inEyePatch(e: EyePatch, cx: number, cy: number, len: number, ht: number, x: number, y: number) {
  const eu = (x - cx) / (len / 2); // -1 front (toward the head) .. 1 back
  if (eu <= -1 || eu >= 1) return false;
  let hh = Math.sqrt(1 - eu * eu) * (ht / 2);
  hh *= 1 - e.taper * 0.9 * Math.max(0, eu) ** 1.2;
  hh *= 1 - e.front * 0.9 * Math.max(0, -eu) ** 1.2;
  const top = hh * (1 + 0.3 * e.dome), bottom = hh * (1 - 0.5 * e.dome);
  const dy = y - (cy - (e.tilt - 0.5) * 0.9 * (len / 2) * eu);
  if (dy <= -top || dy >= bottom) return false;
  if (e.notch > 0 && Math.abs(eu - (-0.8 + 1.6 * e.notch)) < 0.15 && dy < -top * 0.4) return false;
  if (e.frontNotch && eu < -0.4 && dy > bottom * 0.15) return false;
  const spotR = Math.max(0.8, ht * 0.11);
  for (const [su, sv] of EYE_SPOTS.slice(0, e.spots)) {
    if (Math.hypot(x - (cx + su * len / 2), y - (cy + sv * ht / 2)) < spotR) return false;
  }
  return true;
}
const EYE_SPOTS: [number, number][] = [[-0.3, 0.05], [0.2, -0.3], [0.45, 0.2]];

/**
 * Humpback body markings: the mouth line running back from the snout to below the eye, a
 * white throat and belly with long grooves (ventral pleats) to about the navel, and white
 * patches on the lower flank that vary per whale (whiter whales have whiter flukes too).
 */
function humpbackMarks(f: FinFeatures, u: number, v: number, eyeU: number): 'mouth' | 'pleat' | 'white' | null {
  const mouthV = 0.02 + 0.28 * Math.min(1, u / eyeU);
  if (u > 0.005 && u < eyeU + 0.01 && Math.abs(v - mouthV) < 0.035) return 'mouth';
  const white = f.fluke?.white ?? 0.5, seed = (f.fluke?.seed ?? 0) % 1000;
  const belly = u < eyeU ? v > mouthV + 0.04 : u < 0.74 && v > 0.42 + 0.25 * smooth01((u - 0.6) / 0.14);
  // Fades out toward both ends, so it reads as a soft patch rising from the belly.
  const ends = 1 - Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.28) / 0.4)));
  const flank = white > 0.25 && u > 0.28 && u < 0.68
    && v > 0.48 - 0.3 * white + 0.6 * ends + 0.07 * Math.sin(u * 36 + seed) + 0.05 * Math.sin(u * 13 + seed * 0.7);
  if (!belly && !flank) return null;
  // Grooves run along the body from the chin to about the navel.
  if (belly && u < 0.52 && Math.abs(((v * 9) % 1) - 0.5) < 0.12) return 'pleat';
  return 'white';
}

/** Pale scar marks on the dark flank: cookie-cutter shark bites or rake marks from orca teeth. */
function scarAt(kind: 'cookie' | 'rake', f: FinFeatures, u: number, v: number, lx: number, ly: number, s: number) {
  const r = rng(Math.round(f.height * 997 + f.hook * 131 + (f.saddleAt ?? 0) * 389 + (f.eye?.len ?? 0) * 71));
  if (kind === 'cookie') {
    for (let i = 0; i < 6; i++) {
      const cu = 0.28 + r() * 0.5, cv = -0.45 + r() * 0.7;
      if (((u - cu) / 0.012) ** 2 + ((v - cv) / 0.11) ** 2 < 1) return true;
    }
    return false;
  }
  // A few parallel diagonal lines in one patch of the flank (pixel space, so they stay 1px thin).
  const cu = 0.36 + r() * 0.2, cv = -0.35 + r() * 0.3;
  if (Math.abs(u - cu) > 0.03 || Math.abs(v - cv) > 0.3) return false;
  const sp = Math.max(3.5, 6 * s); // at least 2 dark px between lines, so it never reads as dither
  const k = (((lx * 0.8 - ly) % sp) + sp) % sp;
  return k < 1.3;
}

/**
 * Paint a whale into a canvas with its fin base at art-pixel (ox, oy).
 * Light comes from the upper left; shading is banded, then everything is outlined.
 */
export function paintWhale(ctx: Ctx, species: Species, f: FinFeatures, ox: number, oy: number, scale = 1, bodyScale = 1, floyd = false) {
  const sh = whaleShape(species, f, scale, bodyScale, floyd);
  const inFloyd = (x: number, y: number) => (sh.penis ? floydAt(sh.penis, x, y) : null);
  const dark = sh.isOrca ? ORCA_BLACK : HUMPBACK;
  const white = f.calf ? CALF_ORANGE : WHITE;
  const s = scale / CLOSEUP_PX;
  const inFin = (x: number, y: number) => inPolygon(sh.fin, x, y);
  const inPec = (x: number, y: number) => !f.noPec && inPolygon(sh.pec, x, y);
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
      let isWhite = false;
      if (pink !== null) {
        // Drawn over the belly, with a dark edge where it meets the body.
        const edge = bv && (inFloyd(lx - 1, ly) === null || inFloyd(lx + 1, ly) === null || inFloyd(lx, ly - 1) === null || inFloyd(lx, ly + 1) === null);
        color = edge ? '#4a1a28' : ditherPick(FLOYD_PINK, pink, x, y);
      } else if (pec) {
        // Near-side pectoral fin, drawn over the body with its own dark edge.
        const edge = !inPec(lx - 1, ly) || !inPec(lx + 1, ly) || !inPec(lx, ly - 1) || !inPec(lx, ly + 1);
        if (edge && (bv || fin)) color = '#0a1a26';
        else if (sh.isOrca) color = ditherPick(dark, !inPec(lx, ly - 2) ? 0.7 : 0.3, x, y);
        else {
          // Humpback (North Pacific): mostly white flipper, dark on top near the body.
          const ax = sh.pecAxis, rx = lx - ax.x, ry = ly - ax.y;
          const along = (rx * Math.cos(ax.ang) + ry * Math.sin(ax.ang)) / ax.len;
          const side = -rx * Math.sin(ax.ang) + ry * Math.cos(ax.ang);
          if (along < 0.3 && side < 0) color = ditherPick(dark, 0.35, x, y);
          else color = ditherPick(WHITE, !inPec(lx, ly - 2) ? 1 : 0.6, x, y);
        }
      } else if (fin && !bv && !sh.isOrca) {
        // Humpback hump + knob: the same lit band as the top of the back (so it reads as part of
        // the body), shading darker down the fin's trailing side.
        const behind = Math.min(1, Math.max(0, lx / (sh.W * 0.5)));
        let t = 0.66 - 0.35 * behind;
        if (!inFin(lx, ly - 1) && !inFin(lx - 1, ly)) t += 0.1; // top edge catches the light
        color = ditherPick(dark, t, x, y);
      } else if (fin && !bv) {
        // Fin: lit leading edge (left), darker toward the trailing edge, darker low down.
        const across = (lx + sh.B / 2) / sh.B;
        let t = 0.42 - 0.25 * across - 0.12 * (1 + (ly - sh.finBaseY) / sh.H);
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
        // Wet sheen along the top of the back (subtle: mustn't read as saddle). On a humpback it
        // thins out gradually past the dorsal hump instead of stopping in a hard line.
        const sheenTop = sh.isOrca ? (u < 0.7 ? -0.62 : -2) : -0.62 - 0.45 * smooth01((u - 0.5) / 0.35);
        if (v < sheenTop && u > 0.08) t += 0.12;
        color = ditherPick(dark, t, x, y);
        if (sh.isOrca && (orcaWhite(u, v) || sh.inEye(lx, ly))) {
          isWhite = true;
          color = ditherPick(white, 0.95 - Math.max(0, v - 0.6) * 1.2, x, y);
        } else if (sh.isOrca && f.bodyScars && v > -0.9 && scarAt(f.bodyScars, f, u, v, lx, ly, s)) {
          color = ditherPick(SCAR, 0.4 + 0.4 * nz, x, y);
        } else if (!sh.isOrca) {
          const hb = humpbackMarks(f, u, v, sh.eyeU);
          if (hb === 'mouth') color = '#0a0c10';
          else if (hb === 'pleat') color = ditherPick(HUMPBACK_BELLY, 0.1, x, y);
          else if (hb === 'white') color = ditherPick(HUMPBACK_BELLY, 0.95 - Math.max(0, v - 0.6) * 0.8, x, y);
          else if (v < -0.8 && sh.knob(u) > 0.04) color = ditherPick(dark, t + 0.35, x, y); // tubercles catch the light
        }
        if (Math.abs(lx - sh.eye.x) < 1 && Math.abs(ly - sh.eye.y) < 0.8) color = sh.isOrca ? '#000000' : '#0a0c10';
      }

      // Saddle patch: gray on the back behind the fin, creeping up the back of the fin's base
      // (brightness and shape vary per whale).
      if (sh.saddle && !pec && pink === null && !isWhite && !(fin && !bv && lx < sh.B * 0.1)) {
        const sd = sh.saddle(lx, ly);
        if (sd !== null && sd < 1) {
          const black = sh.saddleMarks.black.some((st) => inStroke(st, lx, ly));
          if (!black) {
            const scar = sh.saddleMarks.scars.some((st) => inStroke(st, lx, ly));
            color = ditherPick(SADDLE, 0.15 + 0.75 * f.saddleBrightness - 0.25 * sd - (scar ? 0.55 : 0), x, y);
          }
        }
      }
      px(ctx, color, x, y);
    }
  }
  outline(ctx, x0 - 1, y0 - 1, x1 - x0 + 3, y1 - y0 + 3, '#0a1a26');
}

/** Size + fin-base anchor (in art px) for a whale texture, plus the body center relative to the fin base. */
export function whaleCanvasSize(species: Species, f: FinFeatures, scale = 1, bodyScale = 1, floyd = false) {
  const { bbox, body, H, finBaseY } = whaleShape(species, f, scale, bodyScale, floyd);
  const pad = 3;
  const ox = Math.ceil(-bbox.minX) + pad, oy = Math.ceil(-bbox.minY) + pad;
  return { w: Math.ceil(bbox.maxX) + ox + pad, h: Math.ceil(bbox.maxY) + oy + pad, ox, oy, bodyX: body.cx, bodyY: body.cy, finH: H - finBaseY };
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

// ---------------------------------------------------------------------------
// Humpback flukes (the underside, as the tail lifts on a deep dive)
// ---------------------------------------------------------------------------

/** Half the fluke span in art px at a given close-up scale. */
const flukeHalf = (scale: number) => (100 * scale) / CLOSEUP_PX;

/**
 * Fluke outline for one lobe, as heights in units of the half-span (negative = up), at
 * t = 0 (center notch) .. 1 (tip). The serrated trailing edge is on top, like a fluke photo.
 */
function flukeEdges(p: FlukePattern, side: -1 | 1) {
  const r = rng(p.seed + (side === 1 ? 101 : 0));
  const teeth = Array.from({ length: 9 }, (_, i) => ({ c: (i + 0.2 + r() * 0.6) / 9, h: 0.4 + r() * 0.6 }));
  const lead = (t: number) => -0.06 - 0.38 * Math.pow(t, 1.6);
  const trail = (t: number) => {
    let y = -0.3 - 0.14 * t - 0.16 * Math.pow(Math.sin(Math.PI * t), 0.8);
    y += 0.1 * Math.max(0, 1 - t / 0.07); // the center notch
    for (const k of teeth) y += p.edge * 0.035 * k.h * Math.max(0, 1 - Math.abs(t - k.c) / 0.035);
    if (p.chunk === side) y += 0.13 * Math.max(0, 1 - Math.abs(t - 0.62) / 0.09);
    return y;
  };
  return { lead, trail };
}

interface FlukeBlob { t: number; h: number; rt: number; rh: number }

/** The white/black pattern for one lobe, mirrored roughly from the other (like real flukes). */
function flukeBlobs(p: FlukePattern, side: -1 | 1) {
  const r = rng(p.seed);
  const j = rng(p.seed + (side === 1 ? 7 : 3)); // per-lobe jitter
  const size = 0.25 + 1.1 * p.white;
  const white: FlukeBlob[] = Array.from({ length: p.white < 0.15 ? 1 : 3 + Math.floor(r() * 3) }, () => ({
    t: 0.08 + r() * 0.75 + (j() - 0.5) * 0.08, h: 0.15 + r() * 0.6 + (j() - 0.5) * 0.1,
    rt: (0.08 + r() * 0.2) * size, rh: (0.2 + r() * 0.35) * size,
  }));
  const black: FlukeBlob[] = Array.from({ length: Math.floor(r() * 5) }, () => ({
    t: 0.1 + r() * 0.75 + (j() - 0.5) * 0.06, h: 0.15 + r() * 0.6, rt: 0.025 + r() * 0.04, rh: 0.06 + r() * 0.1,
  }));
  return { white, black, margin: 0.06 + 0.22 * (1 - p.white), scarT: 0.2 + r() * 0.5, scarH: 0.25 + r() * 0.4 };
}

/** Size + anchor (the stock at the base of the flukes) for a fluke texture. */
export function flukeCanvasSize(scale: number) {
  const hw = flukeHalf(scale);
  const top = Math.ceil(hw * 0.62) + 2, bottom = Math.ceil(hw * 1.1);
  const w = Math.ceil(hw * 2) + 6;
  return { w, h: top + bottom, ox: Math.round(w / 2), oy: top, hw };
}

/** Paint the fluke underside with the junction of stock and flukes at art-pixel (ox, oy). */
export function paintFluke(ctx: Ctx, p: FlukePattern, ox: number, oy: number, scale: number) {
  const hw = flukeHalf(scale);
  const lobes = { [-1]: { ...flukeEdges(p, -1), ...flukeBlobs(p, -1) }, [1]: { ...flukeEdges(p, 1), ...flukeBlobs(p, 1) } };
  const x0 = Math.floor(ox - hw) - 1, x1 = Math.ceil(ox + hw) + 1;
  const y0 = Math.floor(oy - hw * 0.62), y1 = Math.ceil(oy + hw * 1.1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const lx = (x + 0.5 - ox) / hw, ly = (y + 0.5 - oy) / hw;
      const side: -1 | 1 = lx < 0 ? -1 : 1;
      const L = lobes[side];
      const t = Math.abs(lx);
      const stockHalf = 0.08 + 0.06 * Math.max(0, ly);
      const inStock = ly > -0.1 && t < stockHalf;
      let color: string | null = null;
      if (t <= 1) {
        const lead = L.lead(t), trail = L.trail(t);
        if (ly > trail && ly < lead) {
          const h = (lead - ly) / (lead - trail); // 0 at the leading edge, 1 at the trailing edge
          let isWhite = p.white > 0.9 || L.white.some((b) => ((t - b.t) / b.rt) ** 2 + ((h - b.h) / b.rh) ** 2 < 1);
          if (h > 1 - L.margin) isWhite = false; // dark trailing margin
          if (t < 0.12 && h < 0.35) isWhite = false; // dark where the flukes join the stock
          if (L.black.some((b) => ((t - b.t) / b.rt) ** 2 + ((h - b.h) / b.rh) ** 2 < 1)) isWhite = false;
          // Rake-mark scars: a few parallel lines, pale on black and dark on white.
          let scar = false;
          for (let k = 0; k < p.scars * 3; k++) {
            const dt = t - (L.scarT + (k % 3) * 0.045 + Math.floor(k / 3) * 0.25) - 0.5 * (h - L.scarH);
            if (Math.abs(dt) < 0.011 && Math.abs(h - L.scarH) < 0.28) scar = true;
          }
          if (scar) isWhite = !isWhite;
          const rim = h < 0.12 ? -0.2 : 0; // the leading edge curves away: a touch darker
          color = isWhite ? ditherPick(WHITE, 0.8 + rim, x, y) : ditherPick(HUMPBACK, 0.3 + 0.25 * h + rim, x, y);
        }
      }
      if (!color && inStock) color = ditherPick(HUMPBACK, 0.25 + 0.3 * (1 - t / stockHalf), x, y);
      if (color) px(ctx, color, x, y);
    }
  }
  outline(ctx, x0 - 1, y0 - 1, x1 - x0 + 3, y1 - y0 + 3, '#0a1a26');
}

/** Cached fluke texture; the origin is the stock/fluke junction. */
export function flukeTexture(scene: Phaser.Scene, id: string, p: FlukePattern, scale: number) {
  const key = `fluke-${id}-${scale}`;
  const { w, h, ox, oy, hw } = flukeCanvasSize(scale);
  if (!scene.textures.exists(key)) canvasTexture(scene, key, w, h, (ctx) => paintFluke(ctx, p, ox, oy, scale));
  return { key, w, h, originX: ox / w, originY: oy / h, top: oy, hw };
}

// ---------------------------------------------------------------------------
// ID views: what a photo (or an ID-guide card) of one feature looks like
// ---------------------------------------------------------------------------

/**
 * Paint a little photo of one ID feature into a w×h art-px area at (x, y): the dorsal fin +
 * saddle patch, the eye patch, or a humpback's fluke, over sky and sea. Used for the photo
 * in the ID guide and for every card, so the player compares like with like.
 * `zoom` scales the subject (1 = sized to fit the box).
 */
/**
 * Sky down to the water line, sea below it, painted at 1/`detail` resolution and scaled up:
 * the backdrop keeps the chunky art-pixel look (clouds, glints, islands at their usual size)
 * when the subject is painted sharper.
 */
function paintBackdrop(ctx: Ctx, x: number, y: number, w: number, h: number, water: number, seed: number, detail: number) {
  const k = Math.max(1, Math.round(detail));
  if (k === 1) {
    if (water > 0) paintSky(ctx, x, y, w, water, seed);
    if (water < h) paintSea(ctx, x, y + water, w, h - water, seed + 1);
    return;
  }
  const lw = Math.ceil(w / k), lh = Math.ceil(h / k), lwater = Math.round(water / k);
  const low = document.createElement('canvas');
  low.width = lw;
  low.height = lh;
  const l = low.getContext('2d')!;
  if (lwater > 0) paintSky(l, 0, 0, lw, lwater, seed);
  if (lwater < lh) paintSea(l, 0, lwater, lw, lh - lwater, seed + 1);
  const smooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(low, 0, 0, lw, lh, x, y, lw * k, lh * k);
  ctx.imageSmoothingEnabled = smooth;
}

/** `detail`: how many times finer than the boat-world art pixel the subject is painted (backdrop stays chunky). */
export function paintIdView(ctx: Ctx, view: IdView, species: Species, f: FinFeatures, x: number, y: number, w: number, h: number, zoom = 1, seed = 5, detail = 1) {
  // The subject is painted on its own canvas first so its outline works, then laid over the sky.
  const { sub, water } = idSubject(view, species, f, w, h, zoom);
  paintBackdrop(ctx, x, y, w, h, water, seed, detail);
  ctx.drawImage(sub, 0, 0, w, water, x, y, w, water);
}

/**
 * The subject of an ID view on a transparent canvas, and where the water line is. The canvas is
 * `pad` px wider on each side (framed the same), so a shifted photo shows the rest of the whale
 * instead of a cut edge.
 */
function idSubject(view: IdView, species: Species, f: FinFeatures, w: number, h: number, zoom: number, pad = 0) {
  const sub = document.createElement('canvas');
  sub.width = w + 2 * pad;
  sub.height = h;
  const sctx = sub.getContext('2d')!;
  sctx.imageSmoothingEnabled = false;
  let water: number;
  if (view === 'fluke' && f.fluke) {
    water = Math.round(h * 0.78);
    const scale = ((w * 0.42 * CLOSEUP_PX) / 100) * zoom;
    paintFluke(sctx, f.fluke, pad + Math.round(w / 2), water - Math.round(flukeHalf(scale) * 0.12), scale);
  } else if (view === 'eye') {
    const scale = (h / 48) * zoom;
    const sh = whaleShape(species, f, scale, 1);
    const ex = Math.round(w * 0.55), ey = Math.round(h * 0.42);
    water = Math.round(ey + sh.eyePatch.r * 0.75);
    paintWhale(sctx, species, f, pad + Math.round(ex - sh.eyePatch.x), Math.round(ey - sh.eyePatch.y), scale, 1);
  } else {
    // Framed like a surfacing at its peak: the tallest fin fits, and enough back shows above
    // the water for the whole saddle patch.
    water = Math.round(h * 0.88);
    const s = ((water - 3) / (125 + SURFACED_BACK)) * zoom; // art px per design unit (fin tip ≤ 125s above its base)
    const scale = s * CLOSEUP_PX;
    paintWhale(sctx, species, f, pad + Math.round(w * 0.3), water - Math.round(SURFACED_BACK * s), scale, 1);
  }
  return { sub, water };
}

/**
 * How a photo was taken, as the photo shows it. Bad ID photos in real life aren't splashed;
 * they're badly timed (the fin half under, the saddle not up yet), badly aimed (the fin
 * cut off at the edge), too far (a blurry, blocky crop) or blurred by motion.
 */
export interface PhotoShot {
  /** How far the ID feature was out of the water (0..1). */
  e: number;
  /** Where the viewfinder was relative to the feature, as a fraction of the frame (+ = right / below). */
  fx: number;
  fy: number;
  /** Resolution left after cropping in (1 = close, ~0.4 = far away). */
  res: number;
  /** Motion blur (a breach). */
  blur: boolean;
}

/** A plausible shot for a bare quality number (dev URLs like `?scene=Identify&quality=0.4`). */
export function shotFromQuality(q: number): PhotoShot {
  const k = Math.cbrt(Phaser.Math.Clamp(q, 0, 1));
  return { e: k, fx: (1 - k) * 0.6, fy: -(1 - k) * 0.3, res: 0.4 + 0.6 * k, blur: false };
}

/** What went wrong with a shot, in a few words each (empty for a good one). */
export function shotFaults(s: PhotoShot): string[] {
  const out: string[] = [];
  if (s.e < 0.85) out.push(s.e < 0.4 ? 'Mostly underwater' : 'Timing a bit off');
  if (Math.abs(s.fx) + Math.abs(s.fy) > 0.25) out.push('Off-center');
  if (s.res < 0.65) out.push('Far away');
  if (s.blur) out.push('Motion blur');
  return out;
}

/**
 * Paint a photo as it was taken: the ID view, sunk by the timing, shifted by the aim, blurred
 * by motion, and at the resolution the distance left. Paints the whole w×h area at (x, y).
 */
export function paintPhoto(ctx: Ctx, view: IdView, species: Species, f: FinFeatures, x: number, y: number, w: number, h: number, zoom: number, shot: PhotoShot, seed = 3, detail = 1) {
  const pad = w;
  const { sub, water } = idSubject(view, species, f, w, h, zoom, pad);
  const shotC = document.createElement('canvas');
  shotC.width = w;
  shotC.height = h;
  const c = shotC.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  // Aim: the subject moves the opposite way from where the viewfinder was.
  const sx = Math.round(-shot.fx * w * 0.55), sy = Math.round(-shot.fy * h * 0.35);
  const wl = Phaser.Math.Clamp(water + sy, 0, h);
  paintBackdrop(c, 0, 0, w, h, wl, seed, detail);
  // Timing: the less it was out of the water, the more of it is below the water line.
  const sink = Math.round((1 - Phaser.Math.Clamp(shot.e, 0, 1)) * water);
  const show = water - sink;
  if (show > 0) {
    if (shot.blur) {
      c.globalAlpha = 0.35;
      const smear = Math.max(2, Math.round(w / 48)); // the same blur at any resolution
      for (const d of [-smear, smear]) c.drawImage(sub, 0, 0, sub.width, show, sx + d - pad, sy + sink, sub.width, show);
      c.globalAlpha = 1;
    }
    c.drawImage(sub, 0, 0, sub.width, show, sx - pad, sy + sink, sub.width, show);
  }
  // Distance: a far whale is a small crop, blown up. Average down, then scale up in blocks.
  const res = Phaser.Math.Clamp(shot.res, 0.2, 1);
  if (res < 0.97) {
    const lw = Math.max(8, Math.round(w * res)), lh = Math.max(6, Math.round(h * res));
    const low = document.createElement('canvas');
    low.width = lw;
    low.height = lh;
    const l = low.getContext('2d')!;
    l.imageSmoothingEnabled = true;
    l.imageSmoothingQuality = 'high';
    l.drawImage(shotC, 0, 0, lw, lh);
    c.clearRect(0, 0, w, h);
    c.drawImage(low, 0, 0, lw, lh, 0, 0, w, h);
  }
  ctx.drawImage(shotC, x, y);
}

/** Cached texture of one ID view (see paintIdView). */
export function idViewTexture(scene: Phaser.Scene, id: string, view: IdView, species: Species, f: FinFeatures, w: number, h: number, zoom = 1, detail = 1) {
  const key = `idview-${view}-${id}-${w}x${h}-${zoom}-${detail}`;
  if (!scene.textures.exists(key)) canvasTexture(scene, key, w, h, (ctx) => paintIdView(ctx, view, species, f, 0, 0, w, h, zoom, 5, detail));
  return key;
}

/**
 * An ID-guide close-up of the dorsal fin (its tip and the nicks along the trailing edge) with
 * the saddle patch just behind it: the fin fills the frame's height.
 */
export function finCloseupTexture(scene: Phaser.Scene, id: string, species: Species, f: FinFeatures, w: number, h: number, detail = 1) {
  const key = `idfin-${id}-${w}x${h}-${detail}`;
  if (!scene.textures.exists(key)) {
    canvasTexture(scene, key, w, h, (ctx) => {
      const water = Math.round(h * 0.95);
      // Fin tip near the top of the frame, with the back showing as at a surfacing's peak.
      const unit = whaleCanvasSize(species, f, 1).finH;
      const scale = (water - h * 0.06) / (unit + SURFACED_BACK / CLOSEUP_PX);
      const sub = document.createElement('canvas');
      sub.width = w;
      sub.height = h;
      const sctx = sub.getContext('2d')!;
      sctx.imageSmoothingEnabled = false;
      paintWhale(sctx, species, f, Math.round(w * 0.36), water - Math.round((SURFACED_BACK * scale) / CLOSEUP_PX), scale, 1);
      paintBackdrop(ctx, 0, 0, w, h, water, 5, detail);
      ctx.drawImage(sub, 0, 0, w, water, 0, 0, w, water);
    });
  }
  return key;
}

/**
 * An orca's tail raised out of the water (tail slaps, and launching prey), seen from the side
 * as it comes up: the tail stock with the flukes on top. Origin = the stock at the water line.
 */
export function orcaTailTexture(scene: Phaser.Scene, scale: number) {
  const hw = Math.max(8, Math.round(34 * scale)); // fluke half-span, art px
  const w = hw * 2 + 6, h = Math.ceil(hw * 2.2) + 4;
  const ox = Math.round(w / 2), oy = h - 2;
  const key = `orca-tail-${hw}`;
  if (!scene.textures.exists(key)) {
    canvasTexture(scene, key, w, h, (ctx) => {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const lx = (x + 0.5 - ox) / hw, up = (oy - y - 0.5) / hw, t = Math.abs(lx);
          // Tail stock: narrows toward the flukes.
          const stock = up >= 0 && up <= 1.5 && t < 0.2 - 0.08 * (up / 1.5);
          // Flukes: swept-back lobes with pointed tips and a notch in the middle.
          const low = 1.35 + 0.4 * t * t;
          const thick = 0.42 * Math.pow(Math.max(0, 1 - t * t), 0.7) - (t < 0.07 ? 0.08 : 0);
          const fluke = t <= 1 && up >= low && up <= low + thick;
          if (!stock && !fluke) continue;
          const rim = fluke && up > low + thick - 0.08; // light catching the top edge
          px(ctx, ORCA_BLACK[rim ? 4 : fluke ? 2 + Math.round(t) : lx < -0.05 ? 3 : 1], x, y);
        }
      }
      outline(ctx, 0, 0, w, h, '#0a1a26');
    });
  }
  return { key, w, h, originX: ox / w, originY: oy / h };
}

const BLOOD = ['#4f0a10', '#7a121b', '#a11d26', '#c23a3a'];

/** A patch of blood spreading on the water (art px radii): lumpy, darker at the edges. */
export function bloodTexture(scene: Phaser.Scene, rx: number, ry: number, seed: number) {
  rx = Math.max(4, Math.round(rx));
  ry = Math.max(2, Math.round(ry));
  const key = `blood-${rx}-${ry}-${seed}`;
  if (!scene.textures.exists(key)) {
    canvasTexture(scene, key, rx * 2 + 2, ry * 2 + 2, (ctx) => {
      const r = rng(seed);
      const cx = rx + 1, cy = ry + 1;
      const lumps = Array.from({ length: 7 }, (_, k) => {
        const a = (k / 7) * Math.PI * 2 + r();
        const d = k === 0 ? 0 : 0.45 + 0.2 * r();
        return { x: cx + Math.cos(a) * rx * d, y: cy + Math.sin(a) * ry * d, rx: rx * (0.4 + 0.2 * r()), ry: ry * (0.45 + 0.2 * r()) };
      });
      for (let j = 0; j < ry * 2 + 2; j++) {
        for (let i = 0; i < rx * 2 + 2; i++) {
          let d = Infinity;
          for (const l of lumps) d = Math.min(d, ((i + 0.5 - l.x) / l.rx) ** 2 + ((j + 0.5 - l.y) / l.ry) ** 2);
          if (d >= 1) continue;
          px(ctx, BLOOD[d > 0.75 ? 0 : d > 0.45 ? 1 : d > 0.15 ? 2 : 3], i, j);
        }
      }
    });
  }
  return key;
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
