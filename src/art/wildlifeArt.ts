// Small wildlife sprites for the camera close-up (PhotoScene): gulls, eagles, seals,
// sea lions, porpoises, seabirds and leaping salmon.
//
// Each sprite is a tiny pixel map (one character per art pixel, '.' = transparent),
// outlined like the rest of the art and shown at setScale(CLOSEUP_PX). Everything faces
// LEFT, like the close-up whales; flip with setFlipX for the other direction.

import Phaser from 'phaser';
import { canvasTexture, outline, px } from './pixelKit';

const PALETTE: Record<string, string> = {
  w: '#ffffff', // white
  l: '#d9e2e7', // light gray
  g: '#9aa8b1', // gray
  G: '#66737d', // dark gray
  d: '#2b333d', // near black
  b: '#14181d', // black
  y: '#f2c14e', // yellow (bills, eagle beak)
  o: '#e8742a', // orange (puffin bill)
  B: '#4e3322', // dark brown
  T: '#9c6a42', // tan / sea-lion brown
  t: '#c4935f', // light tan
  s: '#c9d6de', // silver (salmon)
  S: '#6f8796', // steel (salmon back)
  p: '#d98aa0', // pink (salmon flank)
  f: '#bfe2f0', // foam
};

/** name → frames (each frame is rows of characters). */
const SPRITES: Record<string, string[][]> = {
  gull: [
    [
      'b..........b.',
      '.g........g..',
      '..g......g...',
      '...glwwlg....',
      '..ywwwwww....',
      '.....ll......',
    ],
    [
      '.............',
      '..ywwwwww....',
      '...glwwlg....',
      '..g......g...',
      '.g........g..',
      'b..........b.',
    ],
  ],
  eagle: [
    [
      'BB.................BB',
      '.BBBBBB.......BBBBBB.',
      '...BBBBBBBBBBBBBBB...',
      '.yww..BBBBBBB..www...',
      '..............ww.....',
    ],
    [
      '.....................',
      '...BBBBBBBBBBBBBBB...',
      '.ywwBBBBBBBBBBBBBwww.',
      '.BBBBB.........BBBBB.',
      'BB.................BB',
    ],
  ],
  // Harbor seal: a round spotted head with big dark eyes, just above the water.
  seal: [
    [
      '...GGGG...',
      '..GgggggG.',
      '.GgbgggggG',
      'dgggggGggG',
      '.GggggggGG',
      'ffffffffff',
    ],
  ],
  // Steller sea lion: big tan head and thick neck, nose up.
  sealion: [
    [
      '..TTT.....',
      '.TttTT....',
      'dTbtTT....',
      '.TTTTTT...',
      '...TTTTT..',
      '...TTTTTT.',
      'ffffffffff',
    ],
  ],
  // Porpoise: a small dark back and stubby triangular fin rolling through the surface.
  porpoise: [
    [
      '........d.......',
      '.......ddd......',
      '......dGGdd.....',
      '...ddddGGGGddd..',
      '.ddGGGGGGGGGGGd.',
      'ffffffffffffffff',
    ],
  ],
  // Common murre / pigeon guillemot sitting on the water.
  murre: [
    [
      '.dd.....',
      'ydbd....',
      '.ddddd..',
      '.wwdddd.',
      'ffffffff',
    ],
  ],
  // Tufted puffin: black with a white face and big orange bill.
  puffin: [
    [
      '.wwl....',
      'owbwy...',
      'oowddd..',
      '.ddddd..',
      'ffffffff',
    ],
  ],
  // Whole bodies, for prey out of the water: a Bigg's hunt tosses seals and porpoises into the
  // air with a tail strike, and a fleeing sea lion leaps.
  // Harbor seal: spotted gray, pale belly, little front flipper and hind flippers.
  'seal-air': [
    [
      '....GGGGGGG.......',
      '..GGgggGgggGGG....',
      '.GgbgggggGgggGG..G',
      'dgggGgggggggGgGGGG',
      '.GggglllllllgGG.GG',
      '..GGGllGlllGG.....',
      '.....G............',
    ],
  ],
  // Steller sea lion: big tan body, long flippers.
  'sealion-air': [
    [
      '..TTTT..............',
      '.TttTTTTTTTTT.......',
      'dTbtTTTTTTTTTTTT....',
      '.TTtttttTTTTTTTTTT.T',
      '...TttttttTTTTTTTTTT',
      '....TTT...TTTTT...T.',
      '.....TT.............',
    ],
  ],
  // Harbor porpoise: dark back, small triangular fin, lighter belly, tail flukes.
  'porpoise-air': [
    [
      '.........d...........',
      '........dd...........',
      '...ddddGGGdddddd....d',
      '.dGGGGGGGGGGGGGGGdddd',
      'dGggggggggggggGGGdddd',
      '.lllllllllllllggg...d',
    ],
  ],
  // Leaping salmon (the whole fish is out of the water).
  salmon: [
    [
      '..SSSSSS....',
      '.SSssssSSS.S',
      'bsppppsssSSS',
      '.sssssssss.S',
    ],
  ],
};

export type WildlifeKind = keyof typeof SPRITES;

/** Texture keys for a sprite's frames (created on first use). */
export function wildlifeTextures(scene: Phaser.Scene, kind: WildlifeKind): string[] {
  return SPRITES[kind].map((rows, i) => {
    const key = `wl-${kind}-${i}`;
    if (!scene.textures.exists(key)) {
      const w = Math.max(...rows.map((r) => r.length)) + 2, h = rows.length + 2;
      canvasTexture(scene, key, w, h, (ctx) => {
        rows.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && px(ctx, PALETTE[c], x + 1, y + 1)));
        outline(ctx, 0, 0, w, h, '#0a1a26');
        // Foam rows sit on the water: no dark outline under them.
        rows.forEach((row, y) => {
          if (!row.includes('f')) return;
          ctx.clearRect(0, y + 2, w, h - y - 2);
          ctx.clearRect(0, y + 1, 1, 1);
          ctx.clearRect(w - 1, y + 1, 1, 1);
        });
      });
    }
    return key;
  });
}

/**
 * Which sprite to use for each wildlife name in src/data/locations.ts. Gulls are added
 * everywhere; names that don't map (herons on the dock...) are skipped at sea.
 */
export function wildlifeKind(name: string): WildlifeKind | null {
  const n = name.toLowerCase();
  if (n.includes('sea lion')) return 'sealion';
  if (n.includes('seal')) return 'seal';
  if (n.includes('porpoise')) return 'porpoise';
  if (n.includes('eagle')) return 'eagle';
  if (n.includes('puffin')) return 'puffin';
  if (n.includes('murre') || n.includes('guillemot') || n.includes('auklet')) return 'murre';
  if (n.includes('gull')) return 'gull';
  return null;
}

/** Friendly singular name for toasts ("harbor seals" → "harbor seal"). */
export function singular(name: string) {
  return name.replace(/ies$/, 'y').replace(/s$/, '');
}
