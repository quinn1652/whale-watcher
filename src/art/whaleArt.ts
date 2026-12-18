// Side-view whale art for the camera close-up and ID guide (Photo/Identify overlays).
// Drawing fins from data has a nice bonus: each whale's look is defined by its
// FinFeatures, so adding a new whale is just adding a data entry.

import Phaser from 'phaser';
import { PALETTE } from '../config';
import type { FinFeatures, Species } from '../data/whales';

type G = Phaser.GameObjects.Graphics;
type P = { x: number; y: number };

const quad = (a: P, c: P, b: P, t: number): P => ({
  x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
  y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
});

/**
 * Draws a whale's back + dorsal fin, with the base of the fin at (x, y).
 * The whale faces LEFT (head toward -x), so the saddle patch sits to the right.
 */
export function drawWhaleBack(
  g: G,
  species: Species,
  f: FinFeatures,
  x: number,
  y: number,
  scale = 1,
  /** <1 shortens the body (used on small ID-guide cards so the fin can be bigger). */
  bodyScale = 1,
) {
  const isOrca = species === 'srkw' || species === 'biggs';
  const bodyColor = isOrca ? PALETTE.orcaBlack : PALETTE.humpbackGray;
  const W = 60 * scale;
  const H = (40 + 130 * f.height) * scale;

  // Body hump
  g.fillStyle(bodyColor, 1);
  g.fillEllipse(x - W * 0.3 * bodyScale, y + 18 * scale, W * 6 * bodyScale, 52 * scale);

  // Saddle patch (behind the fin)
  if (f.saddle !== 'none') {
    g.fillStyle(PALETTE.saddleGray, 0.35 + 0.65 * f.saddleBrightness);
    g.fillEllipse(x + W * 0.9, y + 4 * scale, W * 1.5, 18 * scale);
    if (f.saddle === 'open') {
      g.fillStyle(bodyColor, 1);
      g.fillEllipse(x + W * 0.75, y + 1 * scale, W * 0.5, 8 * scale);
    }
  }

  // Eye patch (only orcas; visible when the head is up)
  if (isOrca) {
    g.fillStyle(PALETTE.white, 1);
    g.fillEllipse(x - W * 2.4 * bodyScale, y + 6 * scale, W * 0.7, 10 * scale);
  }

  // Dorsal fin polygon: leading edge → rounded (or pointed) tip → trailing edge with nicks.
  const r = Math.max(f.roundTip * W * 0.12, 0.5);
  const tipX = x + f.hook * W * 0.8;
  const tipCy = y - H + r; // center of the tip's rounding arc
  const baseL = { x: x - W / 2, y };
  const baseR = { x: x + W / 2, y };
  const tipLead = { x: tipX - r, y: tipCy };
  const tipTrail = { x: tipX + r, y: tipCy };
  const leadCtrl = { x: x - W * 0.35, y: y - H * 0.75 };
  const trailCtrl = { x: x + W * 0.05 + f.hook * W * 0.25, y: y - H * 0.3 };

  const pts: P[] = [];
  for (let i = 0; i <= 20; i++) pts.push(quad(baseL, leadCtrl, tipLead, i / 20));
  for (let i = 1; i < 8; i++) {
    const a = Math.PI + (i / 8) * Math.PI; // top half-circle, left → right
    pts.push({ x: tipX + Math.cos(a) * r, y: tipCy + Math.sin(a) * r });
  }
  const N = 60;
  const nickDepth = 7 * scale;
  for (let i = 0; i <= N; i++) {
    const t = i / N; // 0 at tip, 1 at base
    const p = quad(tipTrail, trailCtrl, baseR, t);
    const s = 1 - t; // 0 at base, 1 at tip
    for (const n of f.nicks) {
      const d = Math.abs(s - n);
      if (d < 0.04) p.x -= nickDepth * (1 - d / 0.04);
    }
    pts.push(p);
  }
  g.fillStyle(bodyColor, 1);
  g.fillPoints(pts as Phaser.Math.Vector2[], true);
}

/** Banded sky gradient (works in both the WebGL and Canvas renderers). */
export function drawSky(g: G, width: number, height: number, top: number = PALETTE.skyTop, bottom: number = PALETTE.skyBottom) {
  const bands = 16;
  const a = Phaser.Display.Color.IntegerToColor(top);
  const b = Phaser.Display.Color.IntegerToColor(bottom);
  for (let i = 0; i < bands; i++) {
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(a, b, bands - 1, i);
    g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1);
    g.fillRect(0, (i * height) / bands, width, Math.ceil(height / bands) + 1);
  }
}

/** Simple wave band to cover the lower half of a whale. */
export function drawWaterline(g: G, x: number, y: number, width: number, height: number, color: number = PALETTE.sea) {
  g.fillStyle(color, 1);
  g.fillRect(x, y, width, height);
  g.fillStyle(PALETTE.foam, 0.6);
  for (let i = 0; i < width; i += 24) g.fillEllipse(x + i + 12, y, 22, 6);
}
