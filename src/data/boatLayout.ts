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

/** Layout characters guests may walk through: open deck, cabin carpet, doorways, the head. */
export const GUEST_PASSABLE = '.cDh';

/**
 * Shortest 4-way tile path from `from` to `to` (both included), through tiles whose
 * layout character is in `passable`. The start and goal may be anything (a bench seat),
 * so a seated guest can stand up and sit back down. Returns null if there is no way.
 */
export function findPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
  passable = GUEST_PASSABLE,
): { x: number; y: number }[] | null {
  const W = Math.max(...BOAT_LAYOUT.map((r) => r.length));
  const H = BOAT_LAYOUT.length;
  const key = (x: number, y: number) => y * W + x;
  const prev = new Map<number, number>([[key(from.x, from.y), -1]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i];
    if (c.x === to.x && c.y === to.y) {
      const path: { x: number; y: number }[] = [];
      for (let k = key(c.x, c.y); k !== -1; k = prev.get(k)!) path.unshift({ x: k % W, y: Math.floor(k / W) });
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = c.x + dx, ny = c.y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(key(nx, ny))) continue;
      const isGoal = nx === to.x && ny === to.y;
      if (!isGoal && !passable.includes(BOAT_LAYOUT[ny][nx] ?? ' ')) continue;
      prev.set(key(nx, ny), key(c.x, c.y));
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

/** Layout character at a tile (' ' outside the grid). */
export const layoutAt = (x: number, y: number) => BOAT_LAYOUT[y]?.[x] ?? ' ';

/** Key spots (tile coords) for props and characters. */
export const SPOTS = {
  samStart: { x: 33, y: 7 },
  binoculars: { x: 37, y: 6 }, // bow naturalist station
  toilet: { x: 7, y: 3 }, // in the head
  blanketBasket: { x: 27, y: 9 }, // bottom-right corner of the cabin, by the starboard door
  binocularCrate: { x: 12, y: 6 }, // loaner binoculars on the right edge of the snack bar counter
  binocularReach: { x: 12, y: 5 }, // where Sam stands to grab them: just above the counter
  captain: { x: 29, y: 4 }, // at the helm, facing the console
};
