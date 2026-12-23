// Colin: he's along for the ride, he has a toolbox, he bakes, and he has no fear of whales.
// He pops out of the engine-room hatch at the stern now and then (BoatScene), and on some
// trips he jumps in with the whales and turns up in Sam's photos (PhotoScene).

/** Tile Colin climbs out of (the engine-room hatch on the stern deck). */
export const COLIN_HATCH = { x: 4, y: 10 };

/** What Colin does in the close-up once he's in the water with the whales. */
export type ColinGag = 'ride' | 'trainer';

export interface Snack {
  /** Shown floating over Sam when she eats it. */
  emoji: string;
  line: string;
}

/** Baked goods, mostly. */
export const SNACKS: Snack[] = [
  { emoji: '🥐', line: 'Brought you a marionberry scone. Still warm. Don\'t ask how it\'s still warm.' },
  { emoji: '🥐', line: 'Cinnamon roll. It\'s the size of your head. I measured.' },
  { emoji: '🍞', line: 'Banana bread! The bananas were very, VERY ready.' },
  { emoji: '🥧', line: 'Blackberry hand pie. I picked the blackberries off the fence by the marina.' },
  { emoji: '🍪', line: 'Cookies. There were twelve. There are now nine. The engine room is hungry work.' },
  { emoji: '🍋', line: 'Lemon bars. I put powdered sugar on them, and on myself, and on the engine.' },
  { emoji: '🥧', line: 'One slice of apple pie. There is only one slice. Do NOT let the guests see.' },
  { emoji: '🍞', line: 'I brought you a whole loaf of sourdough. Is it a snack? Is it lunch? You decide.' },
  { emoji: '🧁', line: 'Pumpkin muffin. I hid it in my bibs all morning so it\'d stay warm.' },
  { emoji: '🥐', line: 'Morning bun! Sugary on the outside, sugary on the inside.' },
  { emoji: '🍪', line: 'Gingersnap? Gingersnap. I made them orca-shaped. They came out potato-shaped.' },
  { emoji: '🥧', line: 'Huckleberry galette. A "galette" is a pie that gave up. I respect it.' },
];

/** What Sam can say back: eat it now, or win the guests over with it. */
export const SNACK_EAT = ['Eat it right now', 'Thank you!! *inhales it*', 'Eat it in one bite'];
export const SNACK_SHARE = 'Share it with the guests';

export interface ColinFix {
  /** Where Colin stands and which way he faces while he works. */
  stand: { x: number; y: number };
  face: 'up' | 'down' | 'left' | 'right';
  done: string;
  /** Side effects: the head gets cleaned, the captain gets grumpy, the guests get happy. */
  effect?: 'head' | 'captain' | 'guests';
}

/** Things Colin "fixes". Most of them were not broken. */
export const FIXES: ColinFix[] = [
  { stand: { x: 14, y: 6 }, face: 'left', done: 'Colin fixed the coffee maker. It now makes one (1) perfect espresso per hour.', effect: 'guests' },
  { stand: { x: 8, y: 4 }, face: 'up', done: 'Colin fixed the head\'s flusher. The flush is now described as "aggressive."', effect: 'head' },
  { stand: { x: 41, y: 6 }, face: 'right', done: 'Colin tightened the bow binoculars. They now spin freely. And faster.' },
  { stand: { x: 30, y: 5 }, face: 'right', done: 'Colin "fixed" the radar. TYSON: "It wasn\'t broken." COLIN: "Now it\'s MORE not broken."', effect: 'captain' },
  { stand: { x: 24, y: 11 }, face: 'down', done: 'Colin re-zip-tied the rail cover. He brought his own zip ties. He always has his own zip ties.' },
  { stand: { x: 16, y: 4 }, face: 'up', done: 'Colin fixed a wobbly table. One guest liked the wobble and is upset.', effect: 'guests' },
  { stand: { x: 3, y: 6 }, face: 'left', done: 'Colin duct-taped the stern flag back on. It\'s mostly tape now. It looks great.' },
  { stand: { x: 18, y: 1 }, face: 'up', done: 'Colin oiled a squeaky hinge that nobody else could hear. He seems at peace.' },
];

/** The head was actually dirty: he deals with it. */
export const FIX_HEAD_DIRTY = 'Colin unclogged the head. He would like everyone to know it was "a real situation."';

/** Floating over him while he works. */
export const WORK_NOISES = ['CLANK!', 'BONK!', '*whistling*', 'BZZT!', 'hmm.', 'there we go.', 'CLUNK!', 'whoops.'];

export const DIVE_TOASTS = [
  '🏊 CANNONBALL! Colin just jumped in with the whales!',
  'SAM: "COLIN!! There are LAWS about this!"',
];
export const BACK_ABOARD = [
  'Colin hauls himself back over the rail. Dripping. Grinning. "Water\'s great!"',
  'Colin is back aboard, soaking wet. He climbed the rail like it was a ladder. It is not a ladder.',
  'Colin flops over the rail onto the deck. "Did you get a picture? Tell me you got a picture."',
];

/** The close-up: what pops up while it happens, and the photo bonus. */
export const GAG = {
  ride: {
    spot: 'Is that... COLIN?!',
    peak: 'YEEEHAW! 🤠',
    off: 'Colin has been ejected.',
    photo: 'COLIN RODE A BREACH! 📸 That one\'s going on the fridge.',
    log: 'Photographed Colin riding a breaching whale',
  },
  trainer: {
    spot: 'Colin is doing a SeaWorld show!',
    peak: 'Ta-da! 🙌',
    off: 'He bows. The whale does not.',
    photo: 'SEAWORLD COLIN! 📸 Sam will never live this down.',
    log: 'Photographed Colin standing on a spy-hopping whale',
  },
} as const;
export const GAG_POINTS = 120;
/** Colin's messages stay up longer than the usual 1.6 s before fading, so nobody misses his antics (ms). */
export const COLIN_HOLD = 3000;
/** ...and his floating "BANG!"-style words linger too (ms before they drift off; the usual is 400). */
export const COLIN_FLOAT_HOLD = 1300;
export const SWIM_PHOTO = { label: 'Colin, waving from the water. 📸', points: 20 };

/** Dev / verify: `window.__colin = 'off'` keeps Colin away (verify sets it, so checks stay predictable). */
export const colinOff = () => (window as unknown as { __colin?: string }).__colin === 'off';
