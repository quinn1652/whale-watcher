// Colin's extra sprites: the camera close-up poses (riding a breach, a SeaWorld-style bow on a
// spy-hopping whale, waving from the water) and a few boat props (the engine-room hatch he pops
// out of, the baked goods he brings Sam).
//
// Same pixel-map style as wildlifeArt.ts: one character per art pixel, '.' = transparent,
// outlined, shown at setScale(CLOSEUP_PX) in the close-up. Side views face LEFT like the
// whales; flip with setFlipX. '~' rows are foam on the water line (no outline below them).
// Look: charcoal cap, dark hair and full beard, big grin, plum fleece, gray suspenders, black bibs.

import Phaser from 'phaser';
import { canvasTexture, outline, px } from './pixelKit';

const PALETTE: Record<string, string> = {
  c: '#4a4f57', // cap
  C: '#2e3238', // cap brim
  h: '#3a281e', // hair
  b: '#33231a', // beard
  k: '#f1cdb2', // skin
  e: '#14181d', // eye
  w: '#ffffff', // grin
  f: '#5b3240', // fleece
  s: '#8c949c', // suspenders
  p: '#1c1f26', // bibs
  P: '#323844', // bibs highlight
  o: '#0e1014', // boots
  '~': '#d9eef6', // foam
  // Props
  g: '#4f5961', // hatch frame
  L: '#8a959e', // hatch plate
  l: '#a9b3ba', // hatch plate, lit
  d: '#2b333d', // hatch handle
  t: '#d99a4e', // pastry
  T: '#9c5a26', // pastry, dark
  i: '#fff4e0', // icing
};

const SPRITES: Record<string, string[]> = {
  // Standing on the whale's head, arms up: "Ta-da!"
  'colin-trainer': [
    'kk...........kk',
    '.f...........f.',
    '.f...ccccc...f.',
    '.f..ccccccc..f.',
    '.f.CCCCCCCCC.f.',
    '..fhkkkkkkkhf..',
    '..fkkekkkekkf..',
    '..fbkkkkkkkbf..',
    '..fbbkkkkkbbf..',
    '..fbbwwwwwbbf..',
    '..f.bbbbbbb.f..',
    '..f..bbbbb..f..',
    '..fffffffffff..',
    '..fffsfffsfff..',
    '...ffsfffsff...',
    '...ffsfffsff...',
    '...ppppppppp...',
    '...pPpppppPp...',
    '...ppppppppp...',
    '...pppp.pppp...',
    '...pppp.pppp...',
    '...pppp.pppp...',
    '..ooooo.ooooo..',
  ],
  // Astride the whale's back, one fist in the air, one hand holding on. Faces left.
  // Drawn bigger than his other poses: he's the star of this one.
  'colin-ride': [
    '..............kk..',
    '.............kkkk.',
    '.............kkkk.',
    '..............ff..',
    '.....ccccc....ff..',
    '....ccccccc...ff..',
    '...ccccccccc..ff..',
    '.CCCCcccccccc.ff..',
    '...kkkkkhhhh.ff...',
    '..kkekkkhhhh.ff...',
    '..kkkkkkhhh.ff....',
    '..bbkkkkkhh.ff....',
    '..bwwwbbkkhff.....',
    '..bbbbbbbkkff.....',
    '...bbbbbbkfff.....',
    '....bbbfffffff....',
    '...kfffffsfffff...',
    '..kkfffffsfffff...',
    '..kk.ffffsfffff...',
    '.....ffffsfffff...',
    '.....pppppppppp...',
    '.ppppppppppppppp..',
    '.pPPPPpppppppppp..',
    '.pppppppppppppp...',
    '.pppp.............',
    '.pppp.............',
    '.pppp.............',
    'oooooo............',
  ],
  // Treading water and waving (two frames).
  'colin-swim-0': [
    '.........kk.',
    '.........kk.',
    '...ccccc..f.',
    '..ccccccc.f.',
    '.CCCCCCCCCf.',
    '..hkkkkkh.f.',
    '..kekkkek.f.',
    '..bkkkkkb.f.',
    '..bbwwwbb.f.',
    '...bbbbb.ff.',
    '.fffffffff..',
    '~~~~~~~~~~~~',
  ],
  'colin-swim-1': [
    '..........kk',
    '..........kk',
    '...ccccc..f.',
    '..ccccccc.f.',
    '.CCCCCCCCCf.',
    '..hkkkkkh.f.',
    '..kekkkek.f.',
    '..bkkkkkb.f.',
    '..bbwwwbb.f.',
    '...bbbbb.ff.',
    '.fffffffff..',
    '~~~~~~~~~~~~',
  ],
  // Boat props.
  hatch: [
    'gggggggggggg',
    'gLLLLLLLLLLg',
    'gLllllllllLg',
    'gLllllllllLg',
    'gLlllddlllLg',
    'gLlllddlllLg',
    'gLllllllllLg',
    'gLllllllllLg',
    'gLLLLLLLLLLg',
    'gggggggggggg',
  ],
  pastry: [
    '.iiiii.',
    'tTtTtTt',
    'tttTttt',
    '.ttttt.',
  ],
};

export type ColinSprite = keyof typeof SPRITES;

/** Texture key for one of Colin's sprites (made on first use). */
export function colinTexture(scene: Phaser.Scene, name: ColinSprite): string {
  const key = `cx-${name}`;
  if (scene.textures.exists(key)) return key;
  const rows = SPRITES[name];
  const w = Math.max(...rows.map((r) => r.length)) + 2, h = rows.length + 2;
  canvasTexture(scene, key, w, h, (ctx) => {
    rows.forEach((row, y) => [...row].forEach((ch, x) => ch !== '.' && px(ctx, PALETTE[ch], x + 1, y + 1)));
    outline(ctx, 0, 0, w, h, '#0a1a26');
    // A foam row sits on the water: nothing drawn below it.
    rows.forEach((row, y) => {
      if (!row.includes('~')) return;
      ctx.clearRect(0, y + 2, w, h - y - 2);
      ctx.clearRect(0, y + 1, 1, 1);
      ctx.clearRect(w - 1, y + 1, 1, 1);
    });
  });
  return key;
}

/**
 * Where Colin's seat is in the riding texture (the underside of his thigh), as an origin.
 * Put this point on the whale's back.
 */
export const RIDE_SEAT = { x: 11 / 20, y: 24.5 / 30 };
