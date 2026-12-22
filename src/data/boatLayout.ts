// Main deck of the boat, drawn as ASCII so it's easy to edit by hand.
// Bow (front) is on the RIGHT, stern on the LEFT. Each character = one 16px tile.
//
// Roughly the Island Explorer 5's main deck: two heads at the back that open onto the stern
// deck, an aft door into the cabin, the naturalist station just inside it (a C-shaped counter
// opening aft, with the blankets and loaner binoculars), tables running across the boat (a
// booth by each window, long stand-up tables in the middle, an aisle on either side), two side
// doors each side, the wheelhouse on the center line up front, and a tapered bow.
// Not a deck plan: check it against photos before calling it accurate.
//
// Legend:
//   ' ' sea (nothing)     '#' railing         '.' open deck
//   '\' '/' bow railing (the hull tapers)    '>' the tip of the bow
//   'W' cabin wall        'c' cabin carpet    'D' doorway
//   'r' bench facing the bow  't' table  'l' bench facing the stern (the long middle
//   tables have no benches: guests stand at them)
//   'h' head (bathroom)   'n' naturalist counter
//   'w' wheelhouse floor  'C' helm console

import { T } from '../art/pixelArt';

export const BOAT_LAYOUT = [
  '  ####################################\\       ',
  '  #....................................\\      ',
  '  #...WWWWWWWWDWWWWWWWWWWWWDW...........\\     ',
  '  #...WhhWcccccrtlrtlrtlrtlcW............\\    ',
  '  #...DhhWccccccccccccccccccWWWWW.........\\   ',
  '  #...WWWWcnnncctcctcctcctccWwwCW..........\\  ',
  '  #...DccccccncctcctcctcctccDwwCW...........> ',
  '  #...WWWWcnnncctcctcctcctccWwwCW........../  ',
  '  #...DhhWccccccccccccccccccWWWWW........./   ',
  '  #...WhhWcccccrtlrtlrtlrtlcW............/    ',
  '  #...WWWWWWWWDWWWWWWWWWWWWDW.........../     ',
  '  #..................................../      ',
  '  ####################################/       ',
];

const CHAR_TO_TILE: Record<string, number> = {
  ' ': -1,
  '#': T.RAIL,
  '\\': T.BOW_PORT,
  '/': T.BOW_STBD,
  '>': T.BOW_TIP,
  '.': T.DECK,
  W: T.WALL,
  c: T.CARPET,
  r: T.BENCH_FWD,
  l: T.BENCH_AFT,
  t: T.TABLE,
  D: T.DOOR,
  h: T.HEAD_FLOOR,
  w: T.WHEEL_FLOOR,
  C: T.CONSOLE,
  n: T.COUNTER,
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

/** Booth benches (they run across the boat). */
const BENCHES = 'rl';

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
      const ch = BOAT_LAYOUT[ny][nx] ?? ' ';
      // Booth benches: you slide along one to get in or out, never over the backrest or the table.
      const alongBench = BENCHES.includes(ch) && dx === 0;
      if (!isGoal && !alongBench && !passable.includes(ch)) continue;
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
  samStart: { x: 12, y: 6 }, // inside the naturalist station
  binoculars: { x: 42, y: 6 }, // the big binoculars up at the bow
  toilets: [{ x: 8, y: 3 }, { x: 8, y: 9 }], // one in each head
  blanketBasket: { x: 12, y: 5 }, // on the naturalist counter (the C's top arm)
  binocularCrate: { x: 12, y: 7 }, // loaner binoculars on the C's bottom arm
  station: { x: 12, y: 6 }, // where Sam stands to reach both
  captain: { x: 30, y: 6 }, // at the helm, facing the console
};

