// Procedural PLACEHOLDER pixel art, generated into textures at boot.
//
// This lets the game run with zero art files. When real sprites are ready
// (Aseprite → PNG spritesheets), load them in BootScene with the SAME texture
// keys and frame names, and delete the matching generator here.

import Phaser from 'phaser';
import { TILE } from '../config';

type Ctx = CanvasRenderingContext2D;

const px = (ctx: Ctx, color: string, x: number, y: number, w = 1, h = 1) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};

/** Crisp (non-antialiased) filled ellipse. */
function ellipsePx(ctx: Ctx, color: string, cx: number, cy: number, rx: number, ry: number) {
  ctx.fillStyle = color;
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) ctx.fillRect(x, y, 1, 1);
    }
  }
}

function canvasTexture(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void) {
  const tex = scene.textures.createCanvas(key, w, h)!;
  const ctx = tex.getContext();
  draw(ctx);
  tex.refresh();
  return tex;
}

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
} as const;
export const SOLID_TILES = [T.RAIL, T.WALL, T.SEAT, T.CONSOLE, T.COUNTER];
const TILE_COUNT = 10;

function drawTiles(ctx: Ctx) {
  const at = (i: number) => i * TILE;

  // DECK — light non-skid with speckles
  let x = at(T.DECK);
  px(ctx, '#c9cfd3', x, 0, 16, 16);
  for (const [a, b] of [[2, 3], [9, 1], [13, 7], [5, 10], [11, 13], [1, 14], [7, 6]]) px(ctx, '#b4bbc0', x + a, b);

  // RAIL — white top rail with posts, 3/4 view (shadow below)
  x = at(T.RAIL);
  px(ctx, '#c9cfd3', x, 0, 16, 16);
  px(ctx, '#f4f6f7', x, 3, 16, 3);
  px(ctx, '#9aa3a9', x, 6, 16, 1);
  px(ctx, '#e0e4e6', x + 2, 6, 2, 8);
  px(ctx, '#e0e4e6', x + 10, 6, 2, 8);
  px(ctx, '#7f8a91', x, 14, 16, 2);

  // WALL — cabin wall: light cap on top, blue-gray face with window
  x = at(T.WALL);
  px(ctx, '#eef1f2', x, 0, 16, 5);
  px(ctx, '#8796a3', x, 5, 16, 11);
  px(ctx, '#4f7da0', x + 3, 7, 10, 5);
  px(ctx, '#9cc7e2', x + 4, 8, 3, 2);
  px(ctx, '#5b6872', x, 15, 16, 1);

  // CARPET — navy cabin carpet
  x = at(T.CARPET);
  px(ctx, '#3a4f78', x, 0, 16, 16);
  for (const [a, b] of [[3, 3], [11, 4], [6, 11], [14, 12]]) px(ctx, '#45608f', x + a, b);

  // SEAT — bench seat (blue cushion, darker backrest)
  x = at(T.SEAT);
  px(ctx, '#3a4f78', x, 0, 16, 16);
  px(ctx, '#2e5f9e', x + 1, 2, 14, 4);
  px(ctx, '#3f78c2', x + 1, 6, 14, 7);
  px(ctx, '#23497a', x + 1, 13, 14, 2);

  // DOOR — threshold
  x = at(T.DOOR);
  px(ctx, '#3a4f78', x, 0, 16, 16);
  px(ctx, '#a08560', x, 0, 16, 2);
  px(ctx, '#a08560', x, 14, 16, 2);

  // HEAD_FLOOR — white tile grid
  x = at(T.HEAD_FLOOR);
  px(ctx, '#e8eef0', x, 0, 16, 16);
  px(ctx, '#c4cdd1', x + 7, 0, 1, 16);
  px(ctx, '#c4cdd1', x, 7, 16, 1);

  // WHEEL_FLOOR — wood
  x = at(T.WHEEL_FLOOR);
  px(ctx, '#a9784a', x, 0, 16, 16);
  for (let r = 3; r < 16; r += 4) px(ctx, '#8d6239', x, r, 16, 1);

  // CONSOLE — helm electronics
  x = at(T.CONSOLE);
  px(ctx, '#a9784a', x, 0, 16, 16);
  px(ctx, '#2b2f36', x + 1, 2, 14, 12);
  px(ctx, '#3fb27f', x + 3, 4, 5, 4); // chartplotter
  px(ctx, '#d6a33a', x + 10, 4, 3, 3); // radar
  px(ctx, '#15181c', x + 1, 13, 14, 1);

  // COUNTER — snack bar
  x = at(T.COUNTER);
  px(ctx, '#3a4f78', x, 0, 16, 16);
  px(ctx, '#c99a62', x, 2, 16, 5);
  px(ctx, '#7b5532', x, 7, 16, 8);
}

// ---------------------------------------------------------------------------
// Characters (16x24, frames: down0 down1 up0 up1 side0 side1; side faces right)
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
}

export const SAM_LOOK: CharLook = {
  hair: '#d2552b', skin: '#f6d2b8', top: '#2a6db0', pants: '#2d3440', hairStyle: 'long', freckles: true,
};
export const CAPTAIN_LOOK: CharLook = {
  hair: '#8a8f96', skin: '#e9c2a0', top: '#f2f2f2', pants: '#1f2a44', hairStyle: 'cap', capColor: '#1f2a44', beard: true,
};

const GUEST_TOPS = ['#c0392b', '#27ae60', '#f39c12', '#8e44ad', '#16a085', '#e67e22', '#2c3e50', '#d35400'];
const GUEST_HAIR = ['#2b1d14', '#6b4423', '#d9b36c', '#9a9a9a', '#111111', '#a0522d'];
const GUEST_SKIN = ['#f6d2b8', '#e0ac85', '#c68863', '#8d5a3b', '#f1c9a5'];
export const GUEST_COUNT = 8;

const FRAMES = ['down0', 'down1', 'up0', 'up1', 'side0', 'side1'] as const;

function drawCharacter(ctx: Ctx, ox: number, dir: 'down' | 'up' | 'side', step: number, L: CharLook) {
  const p = (c: string, x: number, y: number, w = 1, h = 1) => px(ctx, c, ox + x, y, w, h);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(ox + 3, 22, 10, 2);

  // legs + shoes
  if (dir === 'side') {
    const a = step ? 1 : 0;
    p(L.pants, 6 - a, 18, 2, 3); p('#333', 6 - a, 21, 3, 1);
    p(L.pants, 8 + a, 18, 2, 3); p('#333', 8 + a, 21, 3, 1);
  } else {
    const lift = step ? 1 : 0;
    p(L.pants, 5, 18, 2, 3 - lift); p('#333', 5, 21 - lift, 2, 1);
    p(L.pants, 9, 18, 2, 3); p('#333', 9, 21, 2, 1);
  }

  // torso + arms
  p(L.top, 4, 12, 8, 6);
  if (dir === 'side') {
    p(L.top, 7, 13, 2, 3); p(L.skin, 7, 16, 2, 1);
  } else {
    p(L.top, 3, 12, 1, 5); p(L.top, 12, 12, 1, 5);
    p(L.skin, 3, 17); p(L.skin, 12, 17);
  }

  // head
  if (dir === 'side') p(L.skin, 5, 3, 7, 9);
  else p(L.skin, 4, 3, 8, 9);

  // face
  if (dir === 'down') {
    p('#222', 6, 7, 1, 2); p('#222', 9, 7, 1, 2);
    p('#b5524a', 7, 10, 2, 1);
    if (L.freckles) { p('#c0703f', 5, 9); p('#c0703f', 10, 9); p('#c0703f', 6, 10); p('#c0703f', 9, 10); }
    if (L.beard) { p(L.hair, 4, 9, 2, 3); p(L.hair, 10, 9, 2, 3); p(L.hair, 6, 11, 4, 1); }
  } else if (dir === 'side') {
    p('#222', 10, 7, 1, 2);
    p(L.skin, 12, 7); // nose
    if (L.freckles) { p('#c0703f', 9, 9); p('#c0703f', 11, 9); }
    if (L.beard) p(L.hair, 7, 9, 5, 3);
  }

  // hair / hats
  const H = L.hair;
  switch (L.hairStyle) {
    case 'long':
      if (dir === 'down') {
        p(H, 3, 1, 10, 4); p(H, 4, 5, 3, 1); p(H, 9, 5, 3, 1);
        p(H, 3, 4, 1, 10); p(H, 12, 4, 1, 10); p(H, 2, 6, 1, 7); p(H, 13, 6, 1, 7);
      } else if (dir === 'up') {
        p(H, 3, 1, 10, 13); p(H, 2, 5, 1, 7); p(H, 13, 5, 1, 7);
      } else {
        p(H, 4, 1, 8, 3); p(H, 3, 3, 4, 11); p(H, 2, 6, 1, 7); p(H, 10, 4, 2, 1);
      }
      break;
    case 'short':
      if (dir === 'up') p(H, 4, 2, 8, 9);
      else if (dir === 'down') { p(H, 4, 2, 8, 3); p(H, 4, 5, 1, 2); p(H, 11, 5, 1, 2); }
      else { p(H, 5, 2, 7, 3); p(H, 5, 5, 3, 3); }
      break;
    case 'cap': {
      const C = L.capColor ?? '#333';
      if (dir === 'up') { p(H, 4, 5, 8, 6); p(C, 3, 2, 10, 4); }
      else if (dir === 'down') { p(C, 3, 1, 10, 4); p(C, 3, 5, 10, 1); p('#ffffff', 7, 2, 2, 2); }
      else { p(C, 4, 1, 8, 4); p(C, 10, 4, 4, 1); p(H, 5, 5, 2, 3); }
      break;
    }
    case 'bald':
      break;
  }
}

function makeCharacter(scene: Phaser.Scene, key: string, look: CharLook) {
  const tex = canvasTexture(scene, key, 16 * FRAMES.length, 24, (ctx) => {
    FRAMES.forEach((f, i) => {
      const dir = f.slice(0, -1) as 'down' | 'up' | 'side';
      drawCharacter(ctx, i * 16, dir, Number(f.slice(-1)), look);
    });
  });
  FRAMES.forEach((f, i) => tex.add(f, 0, i * 16, 0, 16, 24));

  for (const dir of ['down', 'up', 'side']) {
    scene.anims.create({
      key: `${key}-walk-${dir}`,
      frames: [{ key, frame: `${dir}0` }, { key, frame: `${dir}1` }],
      frameRate: 6,
      repeat: -1,
    });
  }
}

// ---------------------------------------------------------------------------
// Props & wildlife
// ---------------------------------------------------------------------------

function makeProps(scene: Phaser.Scene) {
  // Sea: 64x64 tile with wave glints. TileSprite scrolls it to show motion.
  canvasTexture(scene, 'sea', 64, 64, (ctx) => {
    px(ctx, '#2f6f8f', 0, 0, 64, 64);
    for (const [x, y, w] of [[4, 6, 6], [30, 14, 8], [50, 4, 5], [12, 30, 7], [40, 38, 6], [22, 52, 8], [54, 56, 5], [2, 46, 4]]) {
      px(ctx, '#5a9bb8', x, y, w, 1);
      px(ctx, '#245a76', x + 1, y + 1, w - 2, 1);
    }
  });

  // Southern Resident / Bigg's orca seen from above (head → right). 40x14
  canvasTexture(scene, 'orca', 40, 14, (ctx) => {
    ellipsePx(ctx, '#14161a', 20, 7, 18, 5);
    px(ctx, '#14161a', 0, 4, 4, 6); // flukes
    px(ctx, '#f4f6f7', 30, 4, 4, 2); px(ctx, '#f4f6f7', 30, 8, 4, 2); // eye patches
    px(ctx, '#b9c0c4', 13, 5, 6, 4); // saddle patch
    px(ctx, '#3a3e45', 18, 6, 6, 2); // dorsal fin (from above)
  });

  // Humpback from above. 52x18
  canvasTexture(scene, 'humpback', 52, 18, (ctx) => {
    ellipsePx(ctx, '#3a4148', 27, 9, 23, 5);
    px(ctx, '#3a4148', 0, 5, 5, 8);
    px(ctx, '#dfe4e6', 30, 1, 10, 3); px(ctx, '#dfe4e6', 30, 14, 10, 3); // long white pectorals
    px(ctx, '#2b3036', 14, 8, 4, 2);
  });

  canvasTexture(scene, 'blow', 8, 12, (ctx) => {
    ellipsePx(ctx, 'rgba(255,255,255,0.9)', 4, 4, 4, 4);
    px(ctx, 'rgba(255,255,255,0.7)', 3, 7, 2, 5);
  });

  canvasTexture(scene, 'puke', 14, 8, (ctx) => {
    ellipsePx(ctx, '#9bbf4a', 7, 4, 7, 3.5);
    px(ctx, '#c4dd6e', 4, 2, 2, 1); px(ctx, '#7a9a33', 9, 5, 2, 1);
  });

  canvasTexture(scene, 'grime', 12, 6, (ctx) => ellipsePx(ctx, '#7a6a52', 6, 3, 6, 3));

  canvasTexture(scene, 'toilet', 10, 14, (ctx) => {
    px(ctx, '#d7dde0', 1, 0, 8, 5);
    ellipsePx(ctx, '#f4f6f7', 5, 9, 5, 4);
    ellipsePx(ctx, '#9cc7e2', 5, 9, 2, 1.5);
  });

  // Naturalist station at the bow: binoculars on a stand.
  canvasTexture(scene, 'binoculars', 12, 16, (ctx) => {
    px(ctx, '#555', 5, 8, 2, 8);
    px(ctx, '#222', 1, 3, 4, 5); px(ctx, '#222', 7, 3, 4, 5); px(ctx, '#444', 5, 4, 2, 2);
    px(ctx, '#9cc7e2', 2, 3, 2, 1); px(ctx, '#9cc7e2', 8, 3, 2, 1);
  });

  // Speech bubbles
  const bubble = (key: string, glyph: (ctx: Ctx) => void) =>
    canvasTexture(scene, key, 10, 12, (ctx) => {
      px(ctx, '#ffffff', 1, 0, 8, 9); px(ctx, '#ffffff', 0, 1, 10, 7); px(ctx, '#ffffff', 3, 9, 2, 2);
      glyph(ctx);
    });
  bubble('bubble-q', (ctx) => { px(ctx, '#c0392b', 3, 1, 4, 1); px(ctx, '#c0392b', 6, 2, 1, 2); px(ctx, '#c0392b', 4, 4, 2, 1); px(ctx, '#c0392b', 4, 6, 2, 1); });
  bubble('bubble-!', (ctx) => { px(ctx, '#e67e22', 4, 1, 2, 4); px(ctx, '#e67e22', 4, 6, 2, 1); });
}

/** Generate every placeholder texture + animation. Call once from BootScene. */
export function generatePlaceholderArt(scene: Phaser.Scene) {
  canvasTexture(scene, 'tiles', TILE * TILE_COUNT, TILE, drawTiles);
  makeCharacter(scene, 'sam', SAM_LOOK);
  makeCharacter(scene, 'captain', CAPTAIN_LOOK);
  for (let i = 0; i < GUEST_COUNT; i++) {
    makeCharacter(scene, `guest${i}`, {
      hair: GUEST_HAIR[i % GUEST_HAIR.length],
      skin: GUEST_SKIN[(i * 3) % GUEST_SKIN.length],
      top: GUEST_TOPS[i % GUEST_TOPS.length],
      pants: i % 2 ? '#3b3b4f' : '#5a4a3a',
      hairStyle: (['short', 'long', 'cap', 'short', 'bald', 'long'] as const)[i % 6],
      capColor: GUEST_TOPS[(i + 3) % GUEST_TOPS.length],
    });
  }
  makeProps(scene);
}
