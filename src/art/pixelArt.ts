// Procedural pixel art, generated into textures at boot.
//
// Style: 32px tiles / 32x48 characters, shaded in clean bands (pixelKit.ts; flip GRAIN
// there for the old speckled/dithered look). Authored for ART_SCALE = 2.
//
// Any character can be replaced by a hand-drawn PNG — see handDrawn.ts.
// Other textures can be replaced the same way: load a PNG in BootScene under
// the same key and skip the matching generator here.

import Phaser from 'phaser';
import { CHAR_H, CHAR_W, TILE } from '../config';
import {
  GRAIN, canvasTexture, ditherEllipse, ditherPick, ellipsePx, gradient, mix, outline, outsideCorner, px, ramp, rng, shadedRect, speckle,
  type Ctx,
} from './pixelKit';

// ---------------------------------------------------------------------------
// Tiles
// ---------------------------------------------------------------------------

/** Tile indices into the 'tiles' tileset. Map chars → tiles live in data/boatLayout.ts. */
export const T = {
  DECK: 0,
  RAIL: 1,
  WALL: 2,
  CARPET: 3,
  SEAT: 4,
  DOOR: 5,
  HEAD_FLOOR: 6,
  WHEEL_FLOOR: 7,
  CONSOLE: 8,
  COUNTER: 9,
  /** Booth benches running across the boat: the guest faces the bow (fwd) or the stern (aft). */
  BENCH_FWD: 10,
  BENCH_AFT: 11,
  TABLE: 12,
  /** The tapered bow: deck cut on a diagonal (the railing is drawn over it in BoatScene). */
  BOW_PORT: 13,
  BOW_STBD: 14,
  BOW_TIP: 15,
} as const;
export const SOLID_TILES = [T.RAIL, T.WALL, T.SEAT, T.CONSOLE, T.COUNTER, T.BENCH_FWD, T.BENCH_AFT, T.TABLE, T.BOW_PORT, T.BOW_STBD, T.BOW_TIP];
const TILE_COUNT = 16;
const S = TILE; // 32

const DECK_COLORS = ['#c3c9cd', '#cad0d4', '#d1d6d9', '#b9c0c5', '#dde1e3'];
const DECK_WEIGHTS = [5, 6, 4, 2, 1];
const CARPET_COLORS = ['#34476c', '#3a4f78', '#405683', '#2e3f60', '#4a6192'];
const CARPET_WEIGHTS = [5, 6, 3, 2, 1];

function deck(ctx: Ctx, x: number, seed: number) {
  const r = rng(seed);
  speckle(ctx, x, 0, S, S, DECK_COLORS, r, DECK_WEIGHTS);
  // a few scuffs
  for (let i = 0; i < 3; i++) px(ctx, '#aeb5ba', x + Math.floor(r() * (S - 4)), Math.floor(r() * S), 2 + Math.floor(r() * 3), 1);
}

function carpet(ctx: Ctx, x: number, seed: number) {
  const r = rng(seed);
  speckle(ctx, x, 0, S, S, CARPET_COLORS, r, CARPET_WEIGHTS);
  for (let i = 0; i < 6; i++) px(ctx, '#2a3a58', x + Math.floor(r() * S), Math.floor(r() * (S - 2)), 1, 2); // fibers
}

function drawTiles(ctx: Ctx) {
  const at = (i: number) => i * S;

  // DECK — speckled non-skid
  deck(ctx, at(T.DECK), 11);

  // RAIL — white top rail, shaded posts, dithered drop shadow onto the deck
  let x = at(T.RAIL);
  deck(ctx, x, 12);
  gradient(ctx, x, 26, S, 6, ['#c3c9cd', '#9aa3a9', '#7f8a91']); // shadow on deck below rail
  for (const postX of [4, 20]) shadedRect(ctx, x + postX, 12, 5, 16, ['#9aa4ab', '#c9d0d5', '#eef1f3', '#ffffff']);
  gradient(ctx, x, 5, S, 7, ['#ffffff', '#f1f4f5', '#dde3e6', '#b4bec4']); // top rail
  px(ctx, '#8e989f', x, 12, S, 1);

  // WALL — light cap (top) dithering into a blue-gray face with a window
  x = at(T.WALL);
  gradient(ctx, x, 0, S, 10, ['#f6f8f9', '#e9edef', '#d8dee2']);
  px(ctx, '#aab4bb', x, 10, S, 1);
  gradient(ctx, x, 11, S, 21, ['#a1afba', '#8796a3', '#6f7f8c']);
  px(ctx, '#4a5866', x + 5, 14, 22, 12); // window frame
  gradient(ctx, x + 6, 15, 20, 10, ['#a9d4ec', '#7fb6d8', '#4f86ad', '#3f6f93']);
  for (let i = 0; i < 4; i++) px(ctx, '#e8f6fd', x + 9 + i, 16 + i, 2, 1); // glint
  px(ctx, '#e8f6fd', x + 17, 16, 1, 1);
  px(ctx, '#4d5962', x, S - 1, S, 1);

  // CARPET — navy cabin carpet
  carpet(ctx, at(T.CARPET), 13);

  // SEAT — blue bench (backrest + cushion) on carpet
  x = at(T.SEAT);
  carpet(ctx, x, 14);
  shadedRect(ctx, x + 2, 3, 28, 8, ['#1e3f6e', '#264f86', '#2e5f9e', '#3a6fb0']); // backrest
  shadedRect(ctx, x + 2, 11, 28, 15, ['#2a5590', '#3a73bb', '#4a86cf', '#6aa2e0']); // cushion
  px(ctx, '#7fb2ea', x + 3, 11, 26, 1); // piping highlight
  px(ctx, '#2a5590', x + 15, 12, 1, 13); // seam between cushions
  gradient(ctx, x + 2, 26, 28, 3, ['#1e3c66', '#2e3f60']);

  // DOOR — threshold strips on carpet
  x = at(T.DOOR);
  carpet(ctx, x, 15);
  for (const y of [0, S - 4]) {
    gradient(ctx, x, y, S, 4, ['#c9a77a', '#a08560', '#7d6546']);
  }

  // HEAD_FLOOR — small white tiles with grout
  x = at(T.HEAD_FLOOR);
  speckle(ctx, x, 0, S, S, ['#eef3f5', '#e4ebee', '#f6f9fa'], rng(16), [4, 3, 2]);
  for (let i = 0; i < S; i += 8) {
    px(ctx, '#bcc6cb', x + i, 0, 1, S);
    px(ctx, '#bcc6cb', x, i, S, 1);
  }

  // WHEEL_FLOOR — wood planks with grain
  x = at(T.WHEEL_FLOOR);
  {
    const r = rng(17);
    const woods = ['#9c6c40', '#a9784a', '#b5845a'];
    for (let p = 0; p < S; p += 8) {
      const base = woods[Math.floor(r() * woods.length)];
      speckle(ctx, x, p, S, 8, [base, mix(base, '#000', 0.08), mix(base, '#fff', 0.06)], r, [6, 2, 1]);
      for (let g = 0; g < 2; g++) px(ctx, mix(base, '#3b2210', 0.35), x + Math.floor(r() * 20), p + 2 + Math.floor(r() * 4), 6 + Math.floor(r() * 8), 1);
      px(ctx, '#6e4a2a', x, p + 7, S, 1);
    }
  }

  // CONSOLE — helm electronics on the wheelhouse floor
  x = at(T.CONSOLE);
  ctx.drawImage(ctx.canvas, at(T.WHEEL_FLOOR), 0, S, S, x, 0, S, S);
  shadedRect(ctx, x + 2, 3, 28, 25, ['#15181c', '#22262d', '#2b2f36', '#3b414b']);
  gradient(ctx, x + 5, 6, 12, 10, ['#5fd39c', '#3fb27f', '#2e8f63']); // chartplotter
  px(ctx, '#d9f7e6', x + 7, 9, 3, 1); px(ctx, '#d9f7e6', x + 10, 10, 2, 1); px(ctx, '#d9f7e6', x + 12, 11, 2, 2); // coastline
  ellipsePx(ctx, '#3a2c10', x + 23, 11, 4.5, 4.5); // radar
  ellipsePx(ctx, '#d6a33a', x + 23, 11, 3.5, 3.5);
  ellipsePx(ctx, '#3a2c10', x + 23, 11, 2, 2);
  px(ctx, '#ffe08a', x + 23, 8, 1, 3);
  for (const [bx, c] of [[6, '#e74c3c'], [10, '#f1c40f'], [14, '#2ecc71'], [20, '#ecf0f1']] as const) px(ctx, c, x + bx, 21, 2, 2);
  px(ctx, '#0d0f12', x + 2, 28, 28, 1);

  // COUNTER — the naturalist station's C-counter (wood top, dark front)
  x = at(T.COUNTER);
  carpet(ctx, x, 18);
  gradient(ctx, x, 3, S, 10, ['#e0b57d', '#d1a46b', '#b98a52']);
  px(ctx, '#f0cf9f', x, 3, S, 1);
  gradient(ctx, x, 13, S, 16, ['#86603a', '#7b5532', '#5f4125']);
  for (const vx of [10, 21]) px(ctx, '#523820', x + vx, 14, 1, 14);
  px(ctx, '#2e3f60', x, 29, S, 2);

  // BENCH_FWD / BENCH_AFT: a booth bench seen from above, running across the boat (tiles stack
  // into one long bench). Backrest on the outside, cushion toward the table.
  const bench = (x: number, backLeft: boolean, seed: number) => {
    carpet(ctx, x, seed);
    const back = backLeft ? 3 : 21, cush = backLeft ? 11 : 6;
    gradient(ctx, x + back, 0, 8, S, ['#3a6fb0', '#2e5f9e', '#264f86', '#1e3f6e'], 'h');
    gradient(ctx, x + cush, 0, 15, S, ['#6aa2e0', '#4a86cf', '#3a73bb', '#2a5590'], 'h');
    px(ctx, '#7fb2ea', x + (backLeft ? cush : cush + 14), 0, 1, S); // piping along the front edge
    px(ctx, '#2a5590', x + cush, 0, 15, 1); // seam between cushions
  };
  bench(at(T.BENCH_FWD), true, 19);
  bench(at(T.BENCH_AFT), false, 20);

  // TABLE: a long wood table between two benches (tiles stack into one table).
  x = at(T.TABLE);
  carpet(ctx, x, 21);
  gradient(ctx, x + 4, 0, 24, S, ['#e0b57d', '#d1a46b', '#c39558', '#a9793f'], 'h');
  px(ctx, '#f0cf9f', x + 4, 0, 1, S);
  px(ctx, '#7b5532', x + 27, 0, 1, S);

  // BOW_PORT / BOW_STBD / BOW_TIP: deck cut along the hull's taper; the rest stays clear (sea).
  const cut = (x: number, keep: (i: number, j: number) => boolean, seed: number) => {
    deck(ctx, x, seed);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) if (!keep(i, j)) ctx.clearRect(x + i, j, 1, 1);
  };
  cut(at(T.BOW_PORT), (i, j) => j >= i, 22);
  cut(at(T.BOW_STBD), (i, j) => j <= S - 1 - i, 23);
  cut(at(T.BOW_TIP), (i, j) => j >= i && j <= S - 1 - i, 24);
}

// ---------------------------------------------------------------------------
// Characters (32x48, frames: down0 down1 up0 up1 side0 side1; side faces right)
// ---------------------------------------------------------------------------

export interface CharLook {
  hair: string;
  skin: string;
  top: string;
  pants: string;
  hairStyle: 'long' | 'short' | 'cap' | 'bald';
  capColor?: string;
  freckles?: boolean;
  beard?: boolean;
  /** A full, bushy beard (instead of a trim one). */
  fullBeard?: boolean;
  /** A long beard that hangs down onto the chest (implies a full beard). */
  longBeard?: boolean;
  sunglasses?: boolean;
  /** Long hair pulled back under the cap, hanging down the back. */
  ponytail?: boolean;
  /** Cap without the white badge on the front. */
  plainCap?: boolean;
  /** Snow bibs up to the chest in the pants color, and suspenders in this color. */
  bibs?: boolean;
  suspenders?: string;
  /** A camera with a long telephoto lens on a strap around the neck (Sam's work camera). */
  camera?: boolean;
}

export const SAM_LOOK: CharLook = {
  hair: '#d2552b', skin: '#f6d2b8', top: '#2a6db0', pants: '#2d3440', hairStyle: 'long', freckles: true, camera: true,
};
/** Colin: dark ball cap, big beard, plum fleece, gray suspenders over black snow bibs. */
export const COLIN_LOOK: CharLook = {
  hair: '#3a281e', skin: '#f1cdb2', top: '#5b3240', pants: '#1c1f26', hairStyle: 'cap', capColor: '#3e4249',
  beard: true, fullBeard: true, plainCap: true, bibs: true, suspenders: '#8c949c',
};
/** The captain, Tyson: navy cap and shades, a long ginger beard, hair pulled back, navy crew shirt. */
export const CAPTAIN_LOOK: CharLook = {
  hair: '#c4732f', skin: '#f0c6a6', top: '#2b4a8a', pants: '#2a2f3a', hairStyle: 'cap', capColor: '#1d2433',
  beard: true, fullBeard: true, longBeard: true, sunglasses: true, ponytail: true, plainCap: true,
};

// Guests: what people really wear on a Salish Sea whale watch (rain shells, fleeces, puffies,
// hoodies), with all sorts of hair, hats, beards and shades. Every look is different.
const GUEST_TOPS = [
  '#c0392b', '#27ae60', '#f39c12', '#8e44ad', '#16a085', '#e67e22', '#2c3e50', '#d35400',
  '#f2d024', '#1f6f8b', '#7a8b3c', '#b03a6f', '#5d6d7e', '#e8e3d3', '#3a3a3a', '#6c3483',
  '#2e86c1', '#a04000', '#48c9b0', '#ec7063',
];
const GUEST_HAIR = ['#2b1d14', '#6b4423', '#d9b36c', '#9a9a9a', '#111111', '#a0522d', '#e8e0cf', '#4a2c1a', '#8a6a3a', '#c9a35a'];
const GUEST_SKIN = ['#f6d2b8', '#e0ac85', '#c68863', '#8d5a3b', '#f1c9a5', '#a86b45', '#6b4227', '#ffe0c8'];
const GUEST_PANTS = ['#3b3b4f', '#5a4a3a', '#34495e', '#2f5f8f', '#7d6b4f', '#1c1c22', '#556b2f', '#6e6e6e'];
/** How many different guest looks there are (more than ever ride at once, so no twins). */
export const GUEST_COUNT = 24;

/**
 * The guest looks: a fixed seed, so a guest looks the same every time, and rerolled until no
 * two share a hair style + top color, or a top + hair color (the things you notice first).
 */
function guestLooks(): CharLook[] {
  let seed = 9173;
  const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const looks: CharLook[] = [];
  const seen = new Set<string>();
  while (looks.length < GUEST_COUNT) {
    const hairStyle = pick(['short', 'short', 'long', 'long', 'cap', 'cap', 'bald'] as const);
    const look: CharLook = {
      hair: pick(GUEST_HAIR), skin: pick(GUEST_SKIN), top: pick(GUEST_TOPS), pants: pick(GUEST_PANTS), hairStyle,
      capColor: pick(GUEST_TOPS),
      plainCap: r() < 0.5,
      ponytail: hairStyle === 'cap' && r() < 0.35,
      beard: hairStyle !== 'long' && r() < 0.3,
      sunglasses: r() < 0.22,
      freckles: r() < 0.1,
    };
    if (look.beard && r() < 0.4) look.fullBeard = true;
    if (look.capColor === look.top) continue;
    // Not a stand-in for the crew: no long red hair in blue (Sam), no capped ginger beards (Tyson).
    if (hairStyle === 'long' && look.hair === '#a0522d' && look.top === '#2e86c1') continue;
    const keys = [`${hairStyle}|${look.top}`, `${look.top}|${look.hair}`];
    if (keys.some((k) => seen.has(k))) continue;
    keys.forEach((k) => seen.add(k));
    looks.push(look);
  }
  return looks;
}

export const CHAR_FRAMES = ['down0', 'down1', 'up0', 'up1', 'side0', 'side1'] as const;
type Dir = 'down' | 'up' | 'side';

function drawCharacter(ctx: Ctx, ox: number, dir: Dir, step: number, L: CharLook, seed: number) {
  const r = rng(seed);
  const p = (c: string, x: number, y: number, w = 1, h = 1) => px(ctx, c, ox + x, y, w, h);
  const skin = ramp(L.skin, 4, 0.35);
  const top = ramp(L.top, 4, 0.5);
  const pants = ramp(L.pants, 3, 0.45);
  const hair = ramp(L.hair, 4, 0.5);
  const shoe = '#24262b';

  // soft shadow (semi-transparent → not outlined)
  ctx.fillStyle = 'rgba(10,20,40,0.28)';
  for (let y = 42; y <= 46; y++) {
    const half = Math.round(10 * Math.sqrt(1 - ((y - 44) / 3) ** 2));
    ctx.fillRect(ox + 16 - half, y, half * 2, 1);
  }

  // legs + shoes
  if (dir === 'side') {
    const a = step ? 2 : 0;
    shadedRect(ctx, ox + 12 - a, 34, 4, 8, pants); p(shoe, 12 - a, 42, 6, 2);
    shadedRect(ctx, ox + 16 + a, 34, 4, 8, pants); p(shoe, 16 + a, 42, 6, 2);
  } else {
    const lift = step ? 2 : 0;
    shadedRect(ctx, ox + 11, 34, 4, 8 - lift, pants); p(shoe, 10, 42 - lift, 6, 2);
    shadedRect(ctx, ox + 17, 34, 4, 8, pants); p(shoe, 16, 42, 6, 2);
  }

  // torso (jacket)
  shadedRect(ctx, ox + 9, 22, 14, 13, top, 2);
  if (dir === 'down') {
    p(top[0], 15, 24, 2, 11); // zipper
    p(top[3], 10, 22, 4, 1); p(top[3], 18, 22, 4, 1); // collar highlight
  }
  if (dir === 'up') p(top[1], 10, 30, 12, 1); // back seam
  if (L.bibs) {
    // Snow bibs: the pants come up to the chest, with a bib panel in front.
    shadedRect(ctx, ox + 9, 30, 14, 5, pants);
    if (dir === 'down') shadedRect(ctx, ox + 11, 28, 10, 3, pants);
    if (dir === 'side') shadedRect(ctx, ox + 16, 27, 7, 4, pants);
  }
  if (L.suspenders) {
    const sus = ramp(L.suspenders, 3, 0.35);
    // Straight down the front into the bib, and down the back.
    if (dir === 'down') { p(sus[1], 11, 22, 2, 7); p(sus[1], 19, 22, 2, 7); p(sus[2], 11, 22, 1, 7); p(sus[2], 19, 22, 1, 7); }
    else if (dir === 'up') { p(sus[1], 11, 22, 2, 9); p(sus[1], 19, 22, 2, 9); }
    else p(sus[1], 18, 22, 2, 9);
  }
  // arms
  if (dir === 'side') {
    const sw = step ? 1 : -1;
    shadedRect(ctx, ox + 14 + sw, 24, 4, 9, top);
    p(skin[2], 14 + sw, 33, 4, 2);
  } else {
    const sw = step ? 1 : 0;
    shadedRect(ctx, ox + 6, 23 + sw, 3, 10, top);
    shadedRect(ctx, ox + 23, 23 - sw, 3, 10, top);
    p(skin[2], 6, 33 + sw, 3, 2); p(skin[1], 23, 33 - sw, 3, 2);
  }

  // head
  if (dir === 'side') shadedRect(ctx, ox + 10, 6, 14, 16, skin, 4);
  else shadedRect(ctx, ox + 8, 6, 16, 16, skin, 4);
  p(skin[1], dir === 'side' ? 12 : 10, 21, 12, 1); // chin shadow

  // face
  if (dir === 'down') {
    for (const ex of [11, 18]) { p('#20232a', ex, 13, 2, 3); p('#ffffff', ex, 13); }
    p(mix(L.skin, '#e88080', 0.35), 9, 17, 2, 1); p(mix(L.skin, '#e88080', 0.35), 21, 17, 2, 1); // blush
    p(skin[1], 15, 16, 2, 1); // nose
    p('#b5524a', 14, 19, 4, 1);
    if (L.freckles) for (const [fx, fy] of [[10, 16], [12, 17], [11, 18], [13, 16], [19, 16], [20, 18], [21, 16], [18, 17]]) p('#c0703f', fx, fy);
    if (L.beard && L.longBeard) {
      // A long beard: cheeks, mustache, and a big tapered beard hanging onto the chest.
      p(hair[1], 8, 15, 3, 7); p(hair[1], 21, 15, 3, 7); p(hair[1], 10, 17, 12, 6);
      p(hair[1], 10, 22, 12, 3); p(hair[1], 11, 25, 10, 2); p(hair[1], 12, 27, 8, 2); p(hair[0], 14, 29, 4, 1);
      p(hair[2], 12, 17, 8, 1); p(hair[2], 9, 16, 1, 4); p(hair[2], 22, 16, 1, 4); p(hair[2], 13, 22, 2, 5); p(hair[3], 17, 21, 1, 4);
      p(hair[0], 15, 24, 1, 4); // a strand line
      p('#f4eee8', 14, 19, 4, 1); // grin
    } else if (L.beard && L.fullBeard) {
      // A big beard: cheeks to chin, a mustache, the smile showing through.
      p(hair[1], 8, 15, 3, 7); p(hair[1], 21, 15, 3, 7); p(hair[1], 10, 18, 12, 5); p(hair[0], 11, 22, 10, 1);
      p(hair[2], 12, 17, 8, 1); p(hair[2], 9, 16, 1, 4); p(hair[2], 22, 16, 1, 4);
      p('#f4eee8', 14, 19, 4, 1); // grin
    } else if (L.beard) { p(hair[1], 8, 16, 3, 6); p(hair[1], 21, 16, 3, 6); p(hair[1], 11, 20, 10, 2); p(hair[2], 12, 18, 8, 1); }
  } else if (dir === 'side') {
    p('#20232a', 19, 13, 2, 3); p('#ffffff', 20, 13);
    p(skin[2], 24, 15, 1, 2); // nose
    p('#b5524a', 20, 19, 3, 1);
    if (L.freckles) for (const [fx, fy] of [[18, 17], [20, 16], [21, 17], [19, 18]]) p('#c0703f', fx, fy);
    if (L.beard && L.longBeard) {
      p(hair[1], 13, 16, 11, 6); p(hair[1], 15, 22, 9, 3); p(hair[1], 16, 25, 7, 2); p(hair[1], 17, 27, 5, 2);
      p(hair[2], 17, 17, 6, 1); p(hair[2], 18, 22, 2, 5); p('#f4eee8', 20, 19, 3, 1);
    } else if (L.beard && L.fullBeard) { p(hair[1], 13, 16, 11, 6); p(hair[0], 14, 22, 9, 1); p(hair[2], 17, 17, 6, 1); p('#f4eee8', 20, 19, 3, 1); }
    else if (L.beard) { p(hair[1], 15, 18, 9, 4); p(hair[2], 16, 18, 4, 1); p('#b5524a', 20, 19, 3, 1); }
  }

  if (L.sunglasses) {
    const lens = '#1a1c22', frame = '#5a3a22', glint = '#7f93a8';
    if (dir === 'down') { p(frame, 9, 12, 14, 1); p(lens, 10, 13, 5, 3); p(lens, 17, 13, 5, 3); p(glint, 11, 13, 2, 1); p(glint, 18, 13, 2, 1); }
    else if (dir === 'side') { p(frame, 15, 12, 9, 1); p(lens, 19, 13, 5, 3); p(glint, 20, 13, 2, 1); }
  }

  // hair / hats
  /**
   * A hair mass: rounded crown (radius r), dithered top-left lighting, darker
   * strand columns, a shine band near the top, and per-column jagged ends.
   * `v` tapers the ends into a V (longest in the middle) for long hair from behind.
   */
  const hairShape = (x: number, y: number, w: number, h: number, o: { r?: number; jag?: number; v?: number } = {}) => {
    const rr = o.r ?? 4;
    const dark = new Set<number>();
    for (let k = 0; k < Math.ceil(w / 3); k++) dark.add(Math.floor(r() * w));
    for (let i = 0; i < w; i++) {
      const edge = Math.abs(i - (w - 1) / 2) / Math.max(1, (w - 1) / 2);
      const len = h - Math.floor(r() * ((o.jag ?? 0) + 1)) - Math.round((o.v ?? 0) * edge);
      for (let j = 0; j < len; j++) {
        if (j < rr && outsideCorner(i, j, w, h * 2, rr)) continue; // round the top corners only
        let t = 0.8 - 0.5 * (j / h) - 0.2 * (i / w);
        if (dark.has(i) && j > 2) t -= 0.3;
        if (j >= 1 && j <= 2 && i > w * 0.2 && i < w * 0.55) t += 0.35; // shine
        p(ditherPick(hair, t, ox + x + i, y + j), x + i, y + j);
      }
    }
  };
  switch (L.hairStyle) {
    case 'long':
      if (dir === 'down') {
        hairShape(5, 8, 5, 22, { r: 0, jag: 3 }); hairShape(22, 8, 5, 22, { r: 0, jag: 3 }); // curtains
        hairShape(6, 3, 20, 8, { r: 6 }); // crown
        hairShape(9, 10, 5, 2, { r: 0, jag: 1 }); hairShape(18, 10, 5, 2, { r: 0, jag: 1 }); // bangs
      } else if (dir === 'up') {
        hairShape(7, 3, 18, 29, { r: 6, jag: 2, v: 7 });
      } else {
        hairShape(6, 7, 9, 23, { r: 2, jag: 3 }); // back
        hairShape(9, 3, 16, 7, { r: 5 }); // crown
        hairShape(20, 9, 4, 3, { r: 0, jag: 1 }); // front lock
      }
      break;
    case 'short':
      if (dir === 'up') hairShape(8, 4, 16, 15, { r: 6, jag: 1 });
      else if (dir === 'down') { hairShape(8, 4, 16, 6, { r: 5 }); hairShape(8, 10, 2, 4, { r: 0 }); hairShape(22, 10, 2, 4, { r: 0 }); }
      else { hairShape(10, 9, 6, 7, { r: 0, jag: 1 }); hairShape(10, 4, 14, 6, { r: 5 }); }
      break;
    case 'cap': {
      const cap = ramp(L.capColor ?? '#333333', 4, 0.5);
      if (dir === 'up') {
        hairShape(8, 9, 16, 11, { r: 0, jag: 1 });
        if (L.ponytail) hairShape(13, 16, 6, 15, { r: 0, jag: 2, v: 3 });
        shadedRect(ctx, ox + 7, 3, 18, 8, cap, 4);
      }
      else if (dir === 'down') {
        hairShape(8, 10, 2, 5, { r: 0 }); hairShape(22, 10, 2, 5, { r: 0 });
        shadedRect(ctx, ox + 7, 2, 18, 8, cap, 4); p(cap[1], 6, 10, 20, 2);
        if (!L.plainCap) p('#f4f4f4', 14, 4, 4, 3); // badge
      } else {
        hairShape(10, 9, 5, 6, { r: 0, jag: 1 });
        if (L.ponytail) hairShape(7, 9, 4, 18, { r: 0, jag: 2 });
        shadedRect(ctx, ox + 9, 2, 16, 8, cap, 4); p(cap[1], 20, 9, 7, 2);
      }
      break;
    }
    case 'bald':
      p(skin[3], 12, 7, 5, 2);
      break;
  }

  // Camera on a neck strap: a black body and a long off-white telephoto lens with a dark
  // focus ring and hood rim. From the front it hangs on the chest with the lens pointing down;
  // from the side the lens points ahead; from behind her hair hides the strap.
  if (L.camera) {
    const body = ['#14161a', '#1e2126', '#2b2f36', '#3b414a'];
    const lens = ['#a9a69c', '#c9c6bb', '#e2dfd4', '#f3f1ea'];
    const strap = '#1a1c20';
    if (dir === 'down') {
      p(strap, 12, 21, 1, 4); p(strap, 19, 21, 1, 4); // strap down from the neck
      shadedRect(ctx, ox + 12, 25, 8, 4, body, 1); // body
      p(body[3], 13, 25, 2, 1); // top-plate glint
      shadedRect(ctx, ox + 13, 28, 6, 8, lens, 1); // lens barrel hanging down
      p('#2a2c31', 13, 31, 6, 1); // focus ring
      p('#2a2c31', 13, 35, 6, 1); // hood rim
      p(lens[3], 14, 29, 1, 2);
    } else if (dir === 'side') {
      p(strap, 16, 21, 1, 3); p(strap, 17, 23, 2, 1); // strap from the neck
      shadedRect(ctx, ox + 17, 24, 5, 5, body, 1); // body on the chest
      p(body[3], 17, 24, 2, 1);
      shadedRect(ctx, ox + 22, 24, 8, 4, lens, 1); // lens pointing ahead
      p('#2a2c31', 25, 24, 1, 4); // focus ring
      p('#2a2c31', 29, 24, 1, 4); // hood rim
      p(lens[3], 23, 25, 2, 1);
    }
  }

  outline(ctx, ox, 0, CHAR_W, CHAR_H);
}

function addCharacterFramesAndAnims(scene: Phaser.Scene, key: string) {
  const tex = scene.textures.get(key);
  CHAR_FRAMES.forEach((f, i) => {
    if (!tex.has(f)) tex.add(f, 0, i * CHAR_W, 0, CHAR_W, CHAR_H);
  });
  for (const dir of ['down', 'up', 'side']) {
    scene.anims.create({
      key: `${key}-walk-${dir}`,
      frames: [{ key, frame: `${dir}0` }, { key, frame: `${dir}1` }],
      frameRate: 6,
      repeat: -1,
    });
  }
}

/**
 * Create a character texture + walk anims. If a hand-drawn PNG with this key
 * was already loaded (see handDrawn.ts), it's used instead of the generator.
 */
function makeCharacter(scene: Phaser.Scene, key: string, look: CharLook, seed: number) {
  if (!scene.textures.exists(key)) {
    canvasTexture(scene, key, CHAR_W * CHAR_FRAMES.length, CHAR_H, (ctx) => {
      CHAR_FRAMES.forEach((f, i) => drawCharacter(ctx, i * CHAR_W, f.slice(0, -1) as Dir, Number(f.slice(-1)), look, seed + i));
    });
  }
  addCharacterFramesAndAnims(scene, key);
}

// ---------------------------------------------------------------------------
// Sea, wildlife & props
// ---------------------------------------------------------------------------

function makeSea(scene: Phaser.Scene) {
  // Seamless 128x128: depth bands from sine waves whose periods divide 128,
  // dithered through a sea ramp, plus speckled chop and wave glints.
  const N = 128;
  const sea = ['#235a78', '#2a6585', '#2f6f8f', '#347a99', '#3a84a3'];
  canvasTexture(scene, 'sea', N, N, (ctx) => {
    const TAU = Math.PI * 2;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const t = 0.5 + 0.22 * Math.sin(TAU * (2 * x / N + y / N)) + 0.18 * Math.sin(TAU * (3 * y / N - x / N)) + 0.08 * Math.sin(TAU * (5 * x / N + 4 * y / N));
        px(ctx, ditherPick(sea, t, x, y), x, y);
      }
    }
    const r = rng(21);
    for (let i = 0; i < 22; i++) {
      const x = Math.floor(r() * N), y = Math.floor(r() * N), w = 3 + Math.floor(r() * 8);
      for (let k = 0; k < w; k++) {
        px(ctx, k === 0 || k === w - 1 ? '#5a9bb8' : '#8cc3da', (x + k) % N, y);
        px(ctx, '#1d4f6a', (x + k + 1) % N, (y + 1) % N);
      }
    }
    if (GRAIN) for (let i = 0; i < 40; i++) px(ctx, '#bfe2f0', Math.floor(r() * N), Math.floor(r() * N)); // sparkles
  });
}

function makeWildlife(scene: Phaser.Scene) {
  // Orca seen from above (head → right). 80x28
  canvasTexture(scene, 'orca', 80, 28, (ctx) => {
    const black = ['#050608', '#0e1013', '#1a1d22', '#2c313a', '#4a525e'];
    // flukes
    for (let y = 0; y < 28; y++) {
      const w = Math.max(0, 9 - Math.abs(y - 14) * 0.7);
      if (Math.abs(y - 14) < 12) px(ctx, ditherPick(black, 0.3 + (14 - y) / 40, 4, y), 2 + Math.floor(9 - w), y, Math.ceil(w), 1);
    }
    ditherEllipse(ctx, 42, 14, 34, 9.5, black);
    ellipsePx(ctx, '#f4f6f7', 63, 8, 5.5, 2.2); // eye patches
    ellipsePx(ctx, '#f4f6f7', 63, 20, 5.5, 2.2);
    ditherEllipse(ctx, 30, 14, 7, 5.5, ['#6f777d', '#9aa2a8', '#b9c0c4', '#d3d9dc']); // saddle patch
    for (let x = 36; x < 50; x++) px(ctx, '#020203', x, 13, 1, x < 40 ? 1 : 2); // dorsal fin from above
    for (let i = 0; i < 6; i++) px(ctx, '#8a96a6', 40 + i * 5, 7 + (i % 2), 2, 1); // wet glints
    outline(ctx, 0, 0, 80, 28, '#0a1a26');
  });

  // Humpback from above. 104x36
  canvasTexture(scene, 'humpback', 104, 36, (ctx) => {
    const gray = ['#161a1e', '#22282e', '#2f363d', '#3d454e', '#5a646e'];
    for (let y = 6; y < 30; y++) {
      const w = Math.max(0, 11 - Math.abs(y - 18) * 0.8);
      px(ctx, ditherPick(gray, 0.35 + (18 - y) / 40, 5, y), 2 + Math.floor(11 - w), y, Math.ceil(w), 1);
    }
    ditherEllipse(ctx, 56, 18, 45, 10, gray);
    ditherEllipse(ctx, 62, 4, 15, 2.6, ['#9aa3a8', '#c9d0d3', '#e8ecee']); // long white pectorals
    ditherEllipse(ctx, 62, 32, 15, 2.6, ['#9aa3a8', '#c9d0d3', '#e8ecee']);
    const r = rng(22);
    for (let i = 0; i < 14; i++) px(ctx, '#6e7a85', 82 + Math.floor(r() * 16), 13 + Math.floor(r() * 10), 2, 1); // tubercles
    for (let x = 30; x < 36; x++) px(ctx, '#0f1215', x, 17, 1, 2); // small dorsal hump
    outline(ctx, 0, 0, 104, 36, '#0a1a26');
  });

  // Blow — dithered spray (transparent gaps give it a misty edge). 16x24
  canvasTexture(scene, 'blow', 16, 24, (ctx) => {
    const r = rng(23);
    for (let y = 0; y < 24; y++) {
      for (let x = 0; x < 16; x++) {
        const top = ((x - 8) / 7.5) ** 2 + ((y - 8) / 7.5) ** 2; // puff
        const column = Math.abs(x - 8) < 2.5 - y / 24 && y > 12;
        const d = Math.min(top, column ? 0.6 : 9);
        if (d < 1 && r() > d * 0.9) px(ctx, r() < 0.7 ? '#ffffff' : '#d6ecf5', x, y);
      }
    }
  });
}

/** A folded blanket: banded body, a fold line, and plaid stripes. */
function foldedBlanket(ctx: Ctx, x: number, y: number, w: number, h: number, colors = ['#8e2430', '#b23340', '#cf4a56'], stripe = '#f0d77f') {
  shadedRect(ctx, x, y, w, h, colors, 1);
  px(ctx, colors[2], x + 1, y + 1, w - 2, 1); // lit top edge
  px(ctx, colors[0], x, y + Math.floor(h / 2), w, 1); // fold
  for (let sx = x + 3; sx < x + w - 1; sx += 5) px(ctx, stripe, sx, y + 1, 1, h - 2);
}

/** A small pair of handheld binoculars (14x9) with lens glints. */
function handBinos(ctx: Ctx, x: number, y: number) {
  const body = ['#0d0f12', '#22262c', '#3a4048', '#59616c'];
  shadedRect(ctx, x, y + 1, 6, 8, body, 1);
  shadedRect(ctx, x + 8, y + 1, 6, 8, body, 1);
  px(ctx, '#2b3038', x + 5, y + 3, 4, 3); // bridge
  px(ctx, '#7fb6d8', x + 1, y + 6, 4, 2); px(ctx, '#7fb6d8', x + 9, y + 6, 4, 2); // lenses
  px(ctx, '#e8f6fd', x + 1, y + 6, 1, 1); px(ctx, '#e8f6fd', x + 9, y + 6, 1, 1);
}

function makeProps(scene: Phaser.Scene) {
  canvasTexture(scene, 'puke', 28, 16, (ctx) => {
    ditherEllipse(ctx, 14, 8, 13, 7, ['#5f7f22', '#7a9a33', '#9bbf4a', '#c4dd6e']);
    const r = rng(31);
    for (let i = 0; i < 9; i++) px(ctx, r() < 0.5 ? '#d9c27a' : '#e8e2a0', 6 + Math.floor(r() * 16), 4 + Math.floor(r() * 8), 2, 1); // chunks
    px(ctx, '#f4ffd0', 9, 4, 3, 1);
  });

  canvasTexture(scene, 'grime', 24, 12, (ctx) => {
    ditherEllipse(ctx, 12, 6, 11.5, 5.5, ['#4f4232', '#6a5a45', '#7a6a52', '#93836a']);
  });

  canvasTexture(scene, 'toilet', 20, 28, (ctx) => {
    shadedRect(ctx, 2, 0, 16, 9, ['#aeb8be', '#d7dde0', '#eef2f4', '#ffffff']); // tank
    ditherEllipse(ctx, 10, 18, 9, 8, ['#aeb8be', '#d7dde0', '#eef2f4', '#ffffff']); // bowl
    ditherEllipse(ctx, 10, 18, 5, 4, ['#3f6f93', '#7fb6d8', '#a9d4ec']); // water
    outline(ctx, 0, 0, 20, 28);
  });

  // Naturalist station at the bow: binoculars on a stand. 24x32
  canvasTexture(scene, 'binoculars', 24, 32, (ctx) => {
    shadedRect(ctx, 10, 15, 4, 15, ['#3a3f46', '#5c636c', '#7d858f']); // post
    px(ctx, '#3a3f46', 6, 29, 12, 2); // foot
    ditherEllipse(ctx, 6, 9, 5, 6, ['#0d0f12', '#22262c', '#3a4048', '#59616c']);
    ditherEllipse(ctx, 18, 9, 5, 6, ['#0d0f12', '#22262c', '#3a4048', '#59616c']);
    px(ctx, '#2b3038', 10, 8, 4, 3); // bridge
    ellipsePx(ctx, '#7fb6d8', 6, 5, 2.5, 1.5); ellipsePx(ctx, '#7fb6d8', 18, 5, 2.5, 1.5);
    px(ctx, '#e8f6fd', 5, 4, 1, 1); px(ctx, '#e8f6fd', 17, 4, 1, 1);
    outline(ctx, 0, 0, 24, 32);
  });

  // Speech bubbles. 20x24
  const bubble = (key: string, glyph: (ctx: Ctx) => void) =>
    canvasTexture(scene, key, 20, 24, (ctx) => {
      ellipsePx(ctx, '#ffffff', 10, 9, 9, 8.5);
      px(ctx, '#ffffff', 6, 16, 4, 3); px(ctx, '#ffffff', 5, 19, 2, 2); // tail
      gradient(ctx, 3, 13, 14, 3, ['#ffffff', '#dfe7ec']);
      glyph(ctx);
      outline(ctx, 0, 0, 20, 24, '#1b2530');
    });
  bubble('bubble-q', (ctx) => {
    const c = '#c0392b';
    px(ctx, c, 7, 3, 6, 2); px(ctx, c, 12, 5, 2, 3); px(ctx, c, 9, 8, 4, 2); px(ctx, c, 9, 10, 2, 2); px(ctx, c, 9, 13, 2, 2);
  });
  bubble('bubble-!', (ctx) => {
    const c = '#e67e22';
    px(ctx, c, 9, 3, 3, 8); px(ctx, c, 9, 13, 3, 2);
  });
  // "I feel sick": a green, queasy face with a wavy mouth.
  bubble('bubble-sick', (ctx) => {
    ellipsePx(ctx, '#7fc24a', 10, 8, 5.5, 5.5);
    ellipsePx(ctx, '#a6dd6b', 9, 7, 3.5, 3.5);
    const ink = '#1b3a12';
    px(ctx, ink, 7, 6, 2, 1); px(ctx, ink, 12, 6, 2, 1); // squeezed-shut eyes
    px(ctx, ink, 6, 11, 1, 1); px(ctx, ink, 7, 10, 1, 1); px(ctx, ink, 8, 11, 1, 1); px(ctx, ink, 9, 10, 1, 1);
    px(ctx, ink, 10, 11, 1, 1); px(ctx, ink, 11, 10, 1, 1); px(ctx, ink, 12, 11, 1, 1); px(ctx, ink, 13, 10, 1, 1);
    px(ctx, '#5c9a30', 5, 8, 1, 2); px(ctx, '#5c9a30', 15, 8, 1, 2); // cheeks
  });
  // "I'm cold": a folded red plaid blanket.
  bubble('bubble-blanket', (ctx) => foldedBlanket(ctx, 4, 4, 12, 9));

  // Folded blanket Sam carries over her head. 16x12
  canvasTexture(scene, 'blanket', 16, 12, (ctx) => {
    foldedBlanket(ctx, 1, 1, 14, 10);
    outline(ctx, 0, 0, 16, 12);
  });

  // Blanket draped over a guest's shoulders (drawn over the character). 24x20
  canvasTexture(scene, 'blanket-worn', 24, 20, (ctx) => {
    for (let y = 0; y < 18; y++) {
      // narrow at the shoulders, wider and longer at the hem
      const half = Math.min(11, 7 + y * 0.5);
      for (let x = Math.round(12 - half); x < Math.round(12 + half); x++) {
        const stripe = (x % 6 === 1) || (y % 6 === 2);
        const shade = y < 2 ? 2 : x < 12 - half + 2 ? 0 : 1; // lit top, shadowed left edge
        px(ctx, stripe ? ['#e2c46a', '#f0d77f', '#f8e7a8'][shade] : ['#8e2430', '#b23340', '#cf4a56'][shade], x, y + 1);
      }
    }
    outline(ctx, 0, 0, 24, 20);
  });

  // Binocular rush: a bubble asking for binoculars, the pair Sam carries, the pair a guest
  // wears on a neck strap, and the loaner crate on the naturalist station.
  bubble('bubble-binos', (ctx) => handBinos(ctx, 3, 5));
  canvasTexture(scene, 'binos', 16, 12, (ctx) => {
    handBinos(ctx, 1, 1);
    outline(ctx, 0, 0, 16, 12);
  });
  canvasTexture(scene, 'binos-worn', 18, 22, (ctx) => {
    for (let i = 0; i < 9; i++) { px(ctx, '#2b2f36', 3 + Math.floor(i * 0.5), i, 1, 1); px(ctx, '#2b2f36', 14 - Math.floor(i * 0.5), i, 1, 1); } // strap
    handBinos(ctx, 2, 9);
    outline(ctx, 0, 0, 18, 22);
  });
  canvasTexture(scene, 'binos-crate', 34, 28, (ctx) => {
    handBinos(ctx, 3, 1);
    handBinos(ctx, 16, 2);
    shadedRect(ctx, 1, 10, 32, 16, ['#5a3b22', '#7a5230', '#99683e', '#b8834f'], 1); // crate
    px(ctx, '#5a3b22', 1, 17, 32, 1); // slat
    px(ctx, '#d9b77e', 2, 10, 30, 2); // rim
    px(ctx, '#f2e6c8', 11, 19, 12, 5); // "LOANER" tag
    px(ctx, '#7a5230', 13, 21, 8, 1);
    outline(ctx, 0, 0, 34, 28);
  });

  // Wicker basket of blankets for the blanket run. 32x30
  canvasTexture(scene, 'basket', 32, 30, (ctx) => {
    foldedBlanket(ctx, 5, 2, 22, 7, ['#2c5d8f', '#3b78b0', '#5a96c9'], '#dfe8f0'); // blue one on top
    foldedBlanket(ctx, 3, 7, 26, 7); // red plaid underneath
    shadedRect(ctx, 2, 13, 28, 15, ['#7a5530', '#9c7040', '#b98a52', '#d2a76a'], 2); // basket
    for (let x = 4; x < 29; x += 4) px(ctx, '#7a5530', x, 15, 1, 12); // weave
    for (let y = 17; y < 27; y += 3) px(ctx, '#c79b5e', 3, y, 26, 1);
    px(ctx, '#e0bb7d', 2, 13, 28, 2); // rim
    outline(ctx, 0, 0, 32, 30);
  });
}

/** Generate every procedural texture + animation. Call once from BootScene.create(). */
export function generatePlaceholderArt(scene: Phaser.Scene) {
  canvasTexture(scene, 'tiles', TILE * TILE_COUNT, TILE, drawTiles);
  makeCharacter(scene, 'sam', SAM_LOOK, 100);
  makeCharacter(scene, 'captain', CAPTAIN_LOOK, 200);
  makeCharacter(scene, 'colin', COLIN_LOOK, 250);
  guestLooks().forEach((look, i) => makeCharacter(scene, `guest${i}`, look, 300 + i * 10));
  makeSea(scene);
  makeWildlife(scene);
  makeProps(scene);
}
