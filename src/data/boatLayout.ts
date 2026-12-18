// Main deck of the boat, drawn as ASCII so it's easy to edit by hand.
// Bow (front) is on the RIGHT, stern on the LEFT. Each character = one 16px tile.
//
// ⚠️ This is a GUESS at a catamaran layout, not the real Island Explorer 5.
// To make it true to life, get deck photos / a deck plan (the company website,
// crew, or your own photos) and redraw this grid. Later, consider moving to the
// Tiled map editor (https://www.mapeditor.org) — Phaser loads Tiled JSON directly —
// and adding the upper deck + wheelhouse as a second floor reached by stairs.
//
// Legend:
//   ' ' sea (nothing)     '#' railing         '.' open deck
//   'W' cabin wall        'c' cabin carpet    's' bench seat
//   'D' doorway           'h' head (bathroom) 'w' wheelhouse floor
//   'C' helm console      'k' snack counter

import { T } from '../art/pixelArt';

export const BOAT_LAYOUT = [
  '  #####################################  ',
  '  #...................................#  ',
  '  #...WWWWWWWWWWWWWWWWWWWWWWWWWWW.....#  ',
  '  #...WhhWcccccccccccccccccWwwwwW.....#  ',
  '  #...WhhDcsscsscsscsscssccDwwCCW.....#  ',
  '  #...WWWWcccccccccccccccccWwwwwW.....#  ',
  '  #...DccckkkccccccccccccccWWWWWW.....#  ',
  '  #...WcccccccccccccccccccccW.........#  ',
  '  #...WcsscsscsscsscsscsscccD.........#  ',
  '  #...WcccccccccccccccccccccW.........#  ',
  '  #...WWWWWWWWWWWWWWWWWWWWWWW.........#  ',
  '  #...................................#  ',
  '  #####################################  ',
];

const CHAR_TO_TILE: Record<string, number> = {
  ' ': -1,
  '#': T.RAIL,
  '.': T.DECK,
  W: T.WALL,
  c: T.CARPET,
  s: T.SEAT,
  D: T.DOOR,
  h: T.HEAD_FLOOR,
  w: T.WHEEL_FLOOR,
  C: T.CONSOLE,
  k: T.COUNTER,
};

export function layoutToTileData(): number[][] {
  const width = Math.max(...BOAT_LAYOUT.map((r) => r.length));
  return BOAT_LAYOUT.map((row) => {
    const out: number[] = [];
    for (let x = 0; x < width; x++) out.push(CHAR_TO_TILE[row[x] ?? ' '] ?? -1);
    return out;
  });
}

/** Find all tile coordinates of a given layout character. */
export function findTiles(ch: string): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  BOAT_LAYOUT.forEach((row, y) => [...row].forEach((c, x) => c === ch && out.push({ x, y })));
  return out;
}

/** Key spots (tile coords) for props and characters. */
export const SPOTS = {
  samStart: { x: 33, y: 7 },
  binoculars: { x: 37, y: 6 }, // bow naturalist station
  toilet: { x: 7, y: 3 }, // in the head
  captain: { x: 29, y: 4 }, // at the helm, facing the console
};
