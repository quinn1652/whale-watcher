import Phaser from 'phaser';
import { pauseMusic, setSong, sfx, tripStartSound, UHOH_S, YAY_S } from '../audio/music';
import { ART_SCALE, CHAR_H, FONT, SCENES, TILE, WORLD_VIEW_HEIGHT } from '../config';
import { designZoom } from '../ui/fit';
import { hint, touch } from '../ui/touch';
import { SOLID_TILES, GUEST_COUNT, T } from '../art/pixelArt';
import { BOAT_LAYOUT, SPOTS, findPath, findTiles, layoutAt, layoutToTileData } from '../data/boatLayout';
import { routePosition } from '../data/geo';
import { QUESTIONS, type AnswerKind, type PassengerQuestion } from '../data/questions';
import { CAPTAIN_REPLIES, PUN_CHUCKLES, PUN_GROANS, PUNS, SAM_COMEBACKS } from '../data/puns';
import { deck } from '../data/deck';
import { BACK_ABOARD, COLIN_FLOAT_HOLD, COLIN_HATCH, COLIN_HOLD, DIVE_TOASTS, FIXES, FIX_HEAD_DIRTY, SNACKS, SNACK_EAT, SNACK_SHARE, WORK_NOISES, colinOff, type ColinFix, type ColinGag } from '../data/colin';
import { colinTexture } from '../art/colinArt';
import { GIFT_TRIP, SPECIAL_TRIPS, type SpecialTrip } from '../data/specialTrips';
import { finishTrip, tripsDone } from '../state/save';
import { SPECIES_LABEL, getWhale, pickEncounterWhale, type Species, type WhaleProfile } from '../data/whales';
import { travelCompanions } from '../data/catalog';
import { GameState } from '../state/GameState';
import type { UIScene } from './UIScene';

/**
 * THE BOAT. Top-down 3/4-view deck you walk around as Sam.
 *
 * Systems in here:
 *  - movement + collisions on a tilemap built from data/boatLayout.ts
 *  - the sea scrolling past (fast when cruising, slow when idling with whales)
 *  - trip clock + route progress (shown on the UI minimap)
 *  - interactables: binoculars, camera at the rail, guests, captain, messes
 *  - random boat-life events: seasick guests, dirty head, questions, PA puns
 *  - whale sightings: blows far out (binoculars) → encounter alongside the boat
 */

/** World pixels scale with the art resolution; K converts 16px-era numbers. */
const K = ART_SCALE;

// Flavor text is dealt from shuffled decks so a trip doesn't repeat itself.
const nextPun = deck(PUNS);
const nextComeback = deck(SAM_COMEBACKS);
const nextReply = deck(CAPTAIN_REPLIES);
const nextQuestion = deck(QUESTIONS);
const nextSnack = deck(SNACKS);
const nextFix = deck(FIXES);

const MS_PER_GAME_MINUTE = 500; // 240-min trip ≈ 2 real minutes. Tune for fun!
/** Roll for a whale sighting this often (game minutes) while none are around. */
const SIGHTING_EVERY_MIN = 1;
/** Multiplies each location's sighting odds (locations.ts keeps the realistic relative odds). */
const SIGHTING_BOOST = 1.6;
/** After this many quiet game minutes (no whales out, no encounter), the next roll always finds some,
 *  except in the harbor. Together with short encounters this gives 10+ sightings a trip. */
const MAX_QUIET_MIN = 2;
/** Punning back earns a sass star at most once per this many trip minutes. */
const PUN_STAR_COOLDOWN_MIN = 45;
/** How long an encounter lasts, and how long unspotted whales stick around (game minutes).
 *  During an encounter the clock runs at half speed, so 14 game minutes is ~14 real seconds. */
const ENCOUNTER_MIN = 14;
const WHALES_OUT_MIN = 12;
/** In the binoculars: how often something appears (ms), and the chance it's a blow when whales are out. */
const BINO_SPAWN_MS = 700;
const BINO_BLOW_CHANCE = 0.6;
const CRUISE_SPEED = 60 * K; // sea scroll px/sec
const IDLE_SPEED = 6 * K;
const WALK_SPEED = 75 * K;
/** Guests amble: slower than Sam, who is always in a hurry. */
const GUEST_SPEED = 36 * K;
/** At most this many guests up and about at once. */
const MAX_WANDERERS = 3;
/** Chance a stroll turns into a seasick stroll (walking around a rocking boat is how it starts). */
const STROLL_SICK_CHANCE = 0.15;
/** Colin: how fast he strolls and how fast he runs for the rail, his first visit and the gap
 *  between visits (game minutes), and the odds he jumps in at a random trip's encounter. */
const COLIN_SPEED = 44 * K;
const COLIN_RUN = 120 * K;
const COLIN_FIRST_MIN: [number, number] = [15, 35];
const COLIN_GAP_MIN: [number, number] = [60, 90];
const COLIN_DIVE_CHANCE = 0.35;
/** Colin walks through the wheelhouse too. */
const COLIN_PASSABLE = '.cDhw';
/** A snack gives Sam a sugar rush: this much faster for this long (ms). */
const SUGAR_RUSH = 1.35;
const SUGAR_MS = 25_000;
const WET_TINT = 0xa8d4f0;
const SICK_TINT = 0x9fd86b;
const QUEASY_TINT = 0xd6efb4;
/**
 * The race to the rail: a queasy guest hurries (this fast, × GUEST_SPEED) and has this many
 * seconds of walking before it comes up. Tuned so about half make it over the side (the
 * `guests` check counts).
 */
const SICK_SPEED: [number, number] = [0.9, 1.8];
const SICK_SECONDS: [number, number] = [0.7, 4];
const STROLL_SPEED: [number, number] = [0.75, 1.2];

interface Interactable {
  label: string;
  x: number;
  y: number;
  /** If set, the player must HOLD the interact key this long (ms). */
  holdMs?: number;
  action: () => void;
}

type TilePos = { x: number; y: number };
/** Where a wandering guest is headed and how they face once there. */
type Dest = { tile: TilePos; frame: 'up' | 'down' | 'side'; flip: boolean; kind: 'rail' | 'snacks' | 'head' };

interface Guest {
  sprite: Phaser.GameObjects.Sprite;
  question?: PassengerQuestion;
  bubble?: Phaser.GameObjects.Image;
  /** Where the guest sits or stands when not wandering, and how they face there. */
  home: { tile: TilePos; x: number; y: number; frame: string; flip: boolean };
  /** home: in place · walking: following `path` · lingering: at a destination · sick: stopped, about to puke · escorted: following Sam to the rail (rough-seas mini-game) */
  mode: 'home' | 'walking' | 'lingering' | 'sick' | 'escorted';
  /** Tile the guest last stood on (where the next path starts). */
  tile: TilePos;
  /** Remaining waypoints: tile + world position of the feet. */
  path: { tile: TilePos; x: number; y: number }[];
  leg: 'out' | 'back';
  /** Destination of the outbound leg and how to face once there. */
  dest?: Dest;
  /** Seasick: seconds of walking left before it comes up (the race to the rail). */
  pukeIn?: number;
  /** Walking speed for this stroll (× GUEST_SPEED): some people dawdle, the queasy ones hurry. */
  speed?: number;
  /** Mini-game: this guest is asking for the item (bubble stays until Sam brings it). */
  wants?: Phaser.GameObjects.Image;
  /** Rough-seas mini-game: seconds until it comes up (green until then). */
  queasyIn?: number;
  /** Mini-game items the guest got, kept for the rest of the trip. */
  gear: Partial<Record<MiniGameKind, Phaser.GameObjects.Image>>;
}

// --- Mini-games -------------------------------------------------------------
// Offered when the whales go down on a long dive, 30 s each. Blanket run and binocular rush:
// hand out as many items as you can. Rough seas: walk green guests to the rail before they
// puke on the deck. Each trip offers two, one per dive: rough seas and one of the other two,
// in random order. The rest of the game (clock, whales, questions, captain) waits while one is on.

type MiniGameKind = 'blankets' | 'binoculars' | 'seasick';

interface MiniGameDef {
  title: string;
  intro: string;
  yes: string;
  noToast: string;
  /** Banner label (with icon) and the end-of-game dialog speaker. */
  banner: string;
  name: string;
  /** The tile Sam stands on (or next to) to grab the items (item games only). */
  source?: TilePos;
  /** Where Sam is put when the game starts, and which way she faces. */
  samStart: TilePos;
  samFacing: 'down' | 'up' | 'left' | 'right';
  /** Textures: the carried item, the guest's request bubble, the item on the guest. */
  item?: string;
  bubble: string;
  worn?: string;
  /** Worn item's top, above the guest's feet (world px). */
  wornY?: number;
  grab: string;
  give: string;
  thanks: string;
  /** `missed`: rough seas only, guests who puked on the deck. */
  result: (n: number, missed: number) => string;
  log: (n: number) => string;
}

const MINI_GAMES: Record<MiniGameKind, MiniGameDef> = {
  blankets: {
    title: '🧺 MINI GAME: BLANKET RUN! 🧺',
    intro: 'The boat is speeding up and the guests are FREEZING!\n'
      + `Grab blankets from the basket on the naturalist station with ${hint('SPACE', 'the button')}, up to 3 at a time, `
      + 'and wrap up as many guests as you can in 30 seconds.',
    yes: 'Make them cozy!',
    noToast: 'Back to whale spotting. The guests shiver in silence.',
    banner: 'BLANKET RUN  🧺',
    name: 'BLANKET RUN',
    source: SPOTS.blanketBasket,
    samStart: SPOTS.station, samFacing: 'up',
    item: 'blanket', bubble: 'bubble-blanket', worn: 'blanket-worn', wornY: 15 * K,
    grab: 'Grab a blanket', give: 'Give blanket', thanks: '+1 cozy!',
    result: (n) => n === 0 ? 'Zero blankets. The guests will be telling this story for years.'
      : n < 5 ? `${n} blanket${n === 1 ? '' : 's'} delivered. Somewhere, someone is still shivering.`
      : n < 10 ? `${n} blankets delivered! The cabin is officially cozy.`
      : `${n} blankets!! You are a blanket legend. Tyson is impressed.`,
    log: (n) => `Blanket run: ${n} cozy guest${n === 1 ? '' : 's'}`,
  },
  binoculars: {
    title: '🔭 MINI GAME: BINOCULAR RUSH! 🔭',
    intro: 'The whales went down for a long dive and EVERYONE wants to be the first to spot them!\n'
      + `Grab loaner binoculars from the crate on the naturalist station with ${hint('SPACE', 'the button')}, up to 3 at a time, `
      + 'and hand out as many as you can in 30 seconds.',
    yes: 'Hand them out!',
    noToast: 'Back to whale spotting. The guests squint at the horizon.',
    banner: 'BINOCULAR RUSH  🔭',
    name: 'BINOCULAR RUSH',
    source: SPOTS.binocularCrate,
    samStart: SPOTS.station, samFacing: 'down',
    item: 'binos', bubble: 'bubble-binos', worn: 'binos-worn', wornY: 15 * K,
    grab: 'Grab binoculars', give: 'Give binoculars', thanks: '+1 eagle eyes!',
    result: (n) => n === 0 ? 'Zero binoculars. Everyone is squinting. Somebody is using a paper towel tube.'
      : n < 5 ? `${n} pair${n === 1 ? '' : 's'} handed out. The rest are sharing, badly.`
      : n < 10 ? `${n} pairs handed out! The whole boat is scanning the horizon.`
      : `${n} pairs!! A boat full of naturalists. Tyson is impressed.`,
    log: (n) => `Binocular rush: ${n} pair${n === 1 ? '' : 's'} handed out`,
  },
  seasick: {
    title: '🤢 MINI GAME: ROUGH SEAS! 🤢',
    intro: "The wind picked up and the swell is BIG. Guests all over the boat are turning green!\n"
      + `Grab a green guest with ${hint('SPACE', 'the button')} and walk them to the rail, then ${hint('SPACE', 'the button')} again `
      + 'to send it over the side. Every guest who makes it is a point; every puddle on the deck costs one. 30 seconds!',
    yes: 'To the rail!',
    noToast: 'Back to whale spotting. Somebody is going to need a mop.',
    banner: 'ROUGH SEAS  🤢',
    name: 'ROUGH SEAS',
    samStart: SPOTS.station, samFacing: 'down',
    bubble: 'bubble-sick',
    grab: 'Help to the rail', give: 'Over the rail!', thanks: '+1 over the side!',
    result: (n, missed) => (n === 0 ? 'Nobody made it to the rail. The deck has seen things.'
      : n < 5 ? `${n} guest${n === 1 ? '' : 's'} made it to the rail.`
      : n < 10 ? `${n} guests made it to the rail! The fish are well fed.`
      : `${n} guests over the side!! A true professional. Tyson is impressed.`)
      + (missed ? ` ${missed} didn't make it (-${missed}).` : ' Not a drop on the deck!'),
    log: (n) => `Rough seas: ${n} guest${n === 1 ? '' : 's'} made it to the rail`,
  },
};

interface MiniGame {
  kind: MiniGameKind;
  def: MiniGameDef;
  endsAt: number;
  delivered: number;
  /** Items in Sam's arms (0..MINI_CARRY_MAX), stacked on her head. */
  carrying: number;
  carried: Phaser.GameObjects.Image[];
  spawner: Phaser.Time.TimerEvent;
  /** Rough seas: guests who puked on the deck, and the one following Sam to the rail. */
  missed: number;
  escort?: Guest;
  /** When the opening splash went off (ms into the game), for `npm run verify`. */
  splashAt?: number;
}

const MINI_GAME_MS = 30_000;
/** Most guests asking at once. They wait until Sam brings the item. */
const MINI_MAX_ASKS = 5;
/** A new request this often (ms), and how many are asking right at the start. */
const MINI_ASK_EVERY_MS = 900;
const MINI_START_ASKS = 3;
/** Sam hustles during a mini-game. */
const MINI_HUSTLE = 1.6;
/** Sam can carry this many at once (one per press at the source). */
/** A whale splash goes off this early in every mini-game (ms). */
const MINI_CARRY_MAX = 3;
const MINI_SPLASH_BY_MS = 3000;
/** Rough seas: a new green guest this often (ms), at most this many at once, this many to start,
 *  and how long each holds on (s). Grabbing one buys them at least ESCORT_GRACE seconds. */
const SEASICK_EVERY_MS = 2200;
const SEASICK_MAX = 3;
const SEASICK_START = 2;
const SEASICK_SECONDS: [number, number] = [8, 11];
const ESCORT_GRACE = 5;
/** The (double-size) sick bubble sits this far above the guest's feet. */
const SICK_BUBBLE_Y = 40 * K;

interface Encounter {
  species: Species;
  whale?: WhaleProfile;
  side: 'port' | 'starboard';
  sprites: Phaser.GameObjects.Sprite[];
  endsAt: number; // game minute
  photographed: boolean;
  /** Repeating breach show for whales tagged 'breacher' in the catalog. */
  breachTimer?: Phaser.Time.TimerEvent;
}

export class BoatScene extends Phaser.Scene {
  private ui!: UIScene;
  private sam!: Phaser.Physics.Arcade.Sprite;
  private facing: 'down' | 'up' | 'side' = 'down';
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private sea!: Phaser.GameObjects.TileSprite;
  private seaSpeed = CRUISE_SPEED;
  private guests: Guest[] = [];
  private captain!: Phaser.GameObjects.Sprite;
  private messes: Phaser.GameObjects.Image[] = [];
  private headDirty = false;
  /** Which head (SPOTS.toilets) needs scrubbing. */
  private dirtyToilet = 0;
  private headGrime: Phaser.GameObjects.Image[] = [];
  private walkable: { x: number; y: number }[] = [];
  private current: Interactable | null = null;
  private holdMs = 0;
  private binoculars = false;
  private blowTimer?: Phaser.Time.TimerEvent;
  /** Whales are out there but not yet spotted. */
  private whalesOut: { species: Species; expiresAt: number } | null = null;
  private encounter: Encounter | null = null;
  private ending = false;
  /** A curated trip (the first few on this device): its first sighting and photo moments. */
  private script: SpecialTrip | null = null;
  /** The curated whale has been spotted / photographed this trip. */
  private scriptSpotted = false;
  private scriptPhotographed = false;
  /** The mini-game, while one is on. */
  miniGame: MiniGame | null = null;
  /** Mini-games still to offer this trip (one per whale dive). */
  private miniGamesLeft: MiniGameKind[] = [];
  /** Whales have been out at least once this trip. */
  /** Game minute the whales were last gone (for the MAX_QUIET_MIN guarantee). */
  private quietSince = 0;
  /** Half-speed clock during encounters: every other tick is skipped. */
  private skipTick = false;
  /** Kind of the last answer given to a guest (read by `npm run verify`). */
  lastAnswer: AnswerKind | null = null;
  /** Order the answers were offered in, top to bottom (read by `npm run verify`). */
  answerOrder: AnswerKind[] = [];
  /** True while the Photo/ID overlay (not the chart) has the Boat paused. */
  private cameraOpen = false;
  /** Latched key presses (event-driven so even very quick taps register). */
  private pressed = { interact: false, cancel: false };

  /** "I think I saw a splash!" hints given this trip. */
  private splashHints = 0;
  private boatW = 0;
  /** The deck tiles, the hull and bow pieces: rough seas squares the boat off (no bow). */
  private layer!: Phaser.Tilemaps.TilemapLayer;
  private bowParts: Phaser.GameObjects.GameObject[] = [];
  /** Rough-seas puddles: they cost a point, but vanish when the mini-game ends (no mopping). */
  private miniPuddles: Phaser.GameObjects.Image[] = [];
  private squareHull!: Phaser.GameObjects.Graphics;
  private savedBow: { x: number; y: number; index: number }[] = [];
  private boatH = 0;
  // Colin (see data/colin.ts). away: below deck · walking: following `colinPath` · busy: working,
  // handing over a snack or jumping · swimming: in the water with the whales.
  private colin!: Phaser.GameObjects.Sprite;
  private colinMode: 'away' | 'walking' | 'busy' | 'swimming' = 'away';
  private colinTile: TilePos = COLIN_HATCH;
  private colinPath: { tile: TilePos; x: number; y: number }[] = [];
  private colinSpeed = COLIN_SPEED;
  private colinArrive: (() => void) | null = null;
  /** Following Sam with a snack: re-plan when she moves. */
  private colinChasing = false;
  /** Game minute of his next visit. */
  private colinNextAt = 0;
  /** What he'll do in the photos while he's in the water (or about to be). */
  private colinGag: ColinGag | null = null;
  private colinDove = false;
  private colinSwimmer: Phaser.GameObjects.Image | null = null;
  /** Sam's sugar rush ends at this time (scene ms). */
  private sugarUntil = 0;
  private wasRushing = false;
  private nextPatter = 0;
  /** Unrounded sea scroll; the tileSprite gets whole-texel offsets so it doesn't shimmer. */
  private seaOffset = 0;

  constructor() {
    super(SCENES.Boat);
  }

  create() {
    this.guests = [];
    this.messes = [];
    this.headGrime = [];
    this.headDirty = false;
    this.binoculars = false;
    this.whalesOut = null;
    this.encounter = null;
    this.ending = false;
    this.script = SPECIAL_TRIPS[tripsDone()] ?? null;
    this.scriptSpotted = false;
    this.scriptPhotographed = false;
    this.miniGame = null;
    setSong('trip');
    tripStartSound(); // leaving the harbor: a beat of quiet and the guests' "yaaay"
    // Rough seas every trip, plus one of the other two.
    this.miniGamesLeft = Phaser.Utils.Array.Shuffle<MiniGameKind>(['seasick', Phaser.Utils.Array.GetRandom<MiniGameKind>(['blankets', 'binoculars'])]);
    this.quietSince = 0;
    this.splashHints = 0;
    this.seaSpeed = CRUISE_SPEED;
    this.seaOffset = 0;
    this.facing = 'down';
    this.current = null;
    this.holdMs = 0;
    this.cameraOpen = false;
    this.colinMode = 'away';
    this.colinTile = COLIN_HATCH;
    this.colinPath = [];
    this.colinArrive = null;
    this.colinChasing = false;
    this.colinNextAt = Phaser.Math.Between(...COLIN_FIRST_MIN);
    this.colinGag = null;
    this.colinDove = false;
    this.colinVisited = false;
    this.colinSwimmer = null;
    this.sugarUntil = 0;
    this.wasRushing = false;

    const data = layoutToTileData();
    this.boatW = data[0].length * TILE;
    this.boatH = data.length * TILE;

    // Sea (huge, behind everything) + hull
    this.sea = this.add.tileSprite(-1200, -900, this.boatW + 2400, this.boatH + 1800, 'sea').setOrigin(0).setDepth(-100);
    this.drawHull();
    this.time.addEvent({ delay: 90, loop: true, callback: () => this.spawnWake() });

    // Tilemap from the ASCII layout
    const map = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
    const tileset = map.addTilesetImage('tiles', 'tiles', TILE, TILE, 0, 0)!;
    const layer = map.createLayer(0, tileset, 0, 0) as Phaser.Tilemaps.TilemapLayer;
    layer.setCollision(SOLID_TILES);
    layer.setDepth(-5);
    this.layer = layer;
    this.walkable = [...findTiles('.'), ...findTiles('c')];

    // Props
    this.bowParts.push(this.add.image(tileX(SPOTS.binoculars.x), tileY(SPOTS.binoculars.y), 'binoculars').setOrigin(0.5, 1).setDepth(tileY(SPOTS.binoculars.y)));
    for (const t of SPOTS.toilets) this.add.image(tileX(t.x), tileY(t.y) - 2 * K, 'toilet').setOrigin(0.5, 1).setDepth(tileY(t.y));
    // On the naturalist counter: the blanket basket on the C's top arm, the binocular crate on the bottom one.
    this.add.image(tileX(SPOTS.blanketBasket.x), tileY(SPOTS.blanketBasket.y) - 6 * K, 'basket').setOrigin(0.5, 1).setDepth(tileY(SPOTS.blanketBasket.y) + 1);
    // On the counter top (the counter tile's face is the lower part of the tile).
    this.add.image(tileX(SPOTS.binocularCrate.x), tileY(SPOTS.binocularCrate.y) - 6 * K, 'binos-crate').setOrigin(0.5, 1).setDepth(tileY(SPOTS.binocularCrate.y) + 1);

    // Characters
    this.captain = this.add.sprite(tileX(SPOTS.captain.x), tileY(SPOTS.captain.y), 'captain', 'side0').setOrigin(0.5, 1);
    this.captain.setDepth(this.captain.y);
    this.spawnGuests();
    // Colin lives below deck and comes up through the engine-room hatch.
    this.add.image(tileX(COLIN_HATCH.x), tileY(COLIN_HATCH.y) - 4 * K, colinTexture(this, 'hatch')).setScale(K).setOrigin(0.5, 1).setDepth(-4);
    this.colin = this.add.sprite(tileX(COLIN_HATCH.x), tileY(COLIN_HATCH.y), 'colin', 'down0').setOrigin(0.5, 1).setVisible(false);

    this.sam = this.physics.add.sprite(tileX(SPOTS.samStart.x), tileY(SPOTS.samStart.y), 'sam', 'down0').setOrigin(0.5, 1);
    this.sam.body!.setSize(10 * K, 6 * K).setOffset(3 * K, 18 * K);
    this.physics.add.collider(this.sam, layer);

    // Camera
    const cam = this.cameras.main;
    // The camera is positioned manually AFTER physics moves Sam (POST_UPDATE).
    // Phaser's built-in follow runs a frame behind, which left Sam a frame's
    // movement off-center and flickering by a pixel as she walked.
    cam.setZoom(this.worldZoom()).setRoundPixels(true);
    this.syncCamera();
    const onResize = () => {
      if (this.wideView()) this.fitBoat(false);
      else cam.setZoom(this.binoculars ? this.binoZoom() : this.worldZoom());
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.syncCamera, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.events.off(Phaser.Scenes.Events.POST_UPDATE, this.syncCamera, this);
    });

    // Input
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,E,SPACE,ESC') as Record<string, Phaser.Input.Keyboard.Key>;
    this.pressed = { interact: false, cancel: false };
    const interact = () => (this.pressed.interact = true);
    this.input.keyboard!.on('keydown-E', interact);
    this.input.keyboard!.on('keydown-SPACE', interact);
    // Esc lowers the binoculars; otherwise it (and P) pauses the trip.
    this.input.keyboard!.on('keydown-ESC', () => (this.binoculars ? (this.pressed.cancel = true) : this.openMenu()));
    this.input.keyboard!.on('keydown-P', () => this.openMenu());
    this.input.keyboard!.on('keydown-M', () => this.openChart());

    // UI overlay
    this.scene.launch(SCENES.UI);
    this.ui = this.scene.get(SCENES.UI) as UIScene;

    // Clocks
    this.time.addEvent({ delay: MS_PER_GAME_MINUTE, loop: true, callback: () => this.tickMinute() });
    this.scheduleRandomEvent();
    this.time.addEvent({ delay: 3000, loop: true, callback: () => this.maybeStroll() });

    // Return from the photo/ID overlay
    const onResume = () => {
      if (this.cameraOpen && this.encounter) this.encounter.photographed = true;
      this.cameraOpen = false;
    };
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.RESUME, onResume));

    // Dev: ?scene=Boat&minigame=seasick (or blankets, binoculars) jumps straight into a mini-game,
    // once the opening announcements are done. Add &loop to start another one each time it ends.
    const dev = import.meta.env.DEV ? new URLSearchParams(window.location.search) : null;
    const kind = dev?.get('minigame') as MiniGameKind | null;
    if (kind && kind in MINI_GAMES) {
      const waitAndStart = this.time.addEvent({
        delay: 300, loop: true, callback: () => {
          if (!this.ui.ready || this.ui.busy || this.miniGame || this.ending) return;
          if (!dev!.has('loop')) waitAndStart.remove();
          this.startMiniGame(kind);
        },
      });
    }
  }

  /**
   * The hull under the deck tiles (white, with the blue waterline stripe on the near side), tapering
   * to a point at the bow, and the bow railing along the taper (the straight railing is tiles).
   */
  private drawHull() {
    const bow = (BOAT_LAYOUT[0].indexOf('\\')) * TILE; // where the taper starts
    const tipY = this.boatH / 2;
    const top = -4 * K, bottom = this.boatH + 4 * K, stern = TILE * 2 - 4 * K;
    const v = (x: number, y: number) => new Phaser.Math.Vector2(x, y);
    const hull = this.add.graphics().setDepth(-10);
    // Rough seas: a plain rectangle, cut off where the bow would start.
    const end = bow + TILE + 4 * K;
    this.squareHull = this.add.graphics().setDepth(-10).setVisible(false);
    this.squareHull.fillStyle(0xf4f6f7, 1).fillPoints([
      v(stern, top + 10 * K), v(stern + 10 * K, top), v(end, top), v(end, bottom), v(stern + 10 * K, bottom), v(stern, bottom - 10 * K),
    ], true);
    this.squareHull.lineStyle(3 * K, 0x1d4e7a, 1).strokePoints([v(stern + 6 * K, bottom - 1.5 * K), v(end, bottom - 1.5 * K)]);
    this.bowParts = [hull];
    hull.fillStyle(0xf4f6f7, 1).fillPoints([
      v(stern, top + 10 * K), v(stern + 10 * K, top), v(bow + 2 * K, top),
      v(bow + tipY + 14 * K, tipY), v(bow + 2 * K, bottom), v(stern + 10 * K, bottom), v(stern, bottom - 10 * K),
    ], true);
    hull.lineStyle(3 * K, 0x1d4e7a, 1).strokePoints([
      v(stern + 6 * K, bottom - 1.5 * K), v(bow + 2 * K, bottom - 1.5 * K), v(bow + tipY + 12 * K, tipY + 2 * K),
    ]);

    // Bow railing, matching the rail tiles: the top rail 4 px down its tile row, posts below it,
    // a shadow on the deck. From the end of the straight rails to the point.
    const rail = this.add.graphics().setDepth(-4);
    this.bowParts.push(rail);
    const railY = 4 * K;
    const tip = { x: bow + tipY - railY - 2 * K, y: tipY - 2 * K };
    for (const end of [v(bow, railY), v(bow, (BOAT_LAYOUT.length - 1) * TILE + railY)]) {
      const len = Math.hypot(tip.x - end.x, tip.y - end.y);
      const ux = (tip.x - end.x) / len, uy = (tip.y - end.y) / len;
      rail.lineStyle(3 * K, 0x9aa3a9, 0.5).lineBetween(end.x, end.y + 10 * K, tip.x, tip.y + 10 * K);
      for (let d = 6 * K; d < len - 4 * K; d += 11 * K) {
        rail.fillStyle(0x9aa4ab, 1).fillRect(Math.round(end.x + ux * d - K), Math.round(end.y + uy * d + 2 * K), 3 * K, 7 * K);
        rail.fillStyle(0xeef1f3, 1).fillRect(Math.round(end.x + ux * d - K), Math.round(end.y + uy * d + 2 * K), K, 7 * K);
      }
      rail.lineStyle(4 * K, 0xb4bec4, 1).lineBetween(end.x, end.y + K, tip.x, tip.y + K);
      rail.lineStyle(3 * K, 0xffffff, 1).lineBetween(end.x, end.y, tip.x, tip.y);
    }
  }

  /** Keep Sam centered (skipped while the binoculars pan the camera). */
  private syncCamera() {
    // (The binoculars and the rough-seas mini-game show the whole boat instead.)
    if (!this.binoculars && !this.wideView()) this.cameras.main.centerOn(this.sam.x, this.sam.y - CHAR_H / 2);
  }

  /** Whole-number zoom closest to showing ~WORLD_VIEW_HEIGHT world pixels. */
  private worldZoom() {
    return Math.max(1, Math.round(this.scale.height / WORLD_VIEW_HEIGHT));
  }

  /** The rough-seas mini-game plays on the zoomed-out view of the whole boat. */
  private wideView() {
    return this.miniGame?.kind === 'seasick';
  }

  /** The first column of the bow (where the rails start to taper). */
  private bowCol() {
    return BOAT_LAYOUT[0].indexOf('\\');
  }

  /**
   * Rough seas: the boat becomes a plain rectangle. The bow's tiles go, a straight rail closes
   * the front (it collides like any rail), and the tapered hull and bow rails hide. `false` puts it back.
   */
  private squareOff(on: boolean) {
    const bc = this.bowCol();
    if (on) {
      this.savedBow = [];
      for (let y = 0; y < BOAT_LAYOUT.length; y++) {
        for (let x = bc; x < this.layer.layer.width; x++) {
          this.savedBow.push({ x, y, index: this.layer.getTileAt(x, y)?.index ?? -1 });
          if (x === bc) this.layer.putTileAt(T.RAIL, x, y);
          else this.layer.removeTileAt(x, y);
        }
      }
    } else {
      for (const t of this.savedBow) {
        if (t.index < 0) this.layer.removeTileAt(t.x, t.y);
        else this.layer.putTileAt(t.index, t.x, t.y);
      }
      this.savedBow = [];
    }
    this.bowParts.forEach((o) => (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(!on));
    this.squareHull.setVisible(on);
  }

  /** Zoom so the whole (squared-off) boat fills the screen, under the HUD bar, centered. */
  private fitBoat(animate: boolean) {
    const cam = this.cameras.main;
    const hud = 30 * designZoom(this); // the HUD bar along the top, in screen px
    const x0 = 2 * TILE - 4 * K, x1 = (this.bowCol() + 1) * TILE + 4 * K; // stern to the new front rail
    const zoom = Math.min(cam.width / ((x1 - x0) * 1.02), (cam.height - hud * 2) / (this.boatH * 1.06));
    const cx = (x0 + x1) / 2, cy = this.boatH / 2 - hud / 2 / zoom;
    if (animate) {
      cam.pan(cx, cy, 500, 'Sine.easeInOut');
      cam.zoomTo(zoom, 500);
    } else cam.setZoom(zoom).centerOn(cx, cy);
  }

  /** Zoomed-out binocular view: the whole boat plus sea, matching the lens mask. */
  private binoZoom() {
    return (0.9 / K) * designZoom(this);
  }

  // -------------------------------------------------------------------------
  // Main loop
  // -------------------------------------------------------------------------

  update(_t: number, dtMs: number) {
    const dt = dtMs / 1000;
    // The touch action button works like a press of E.
    if (touch.pressed) {
      touch.pressed = false;
      this.pressed.interact = true;
    }
    this.seaOffset += this.seaSpeed * dt;
    this.sea.tilePositionX = Math.round(this.seaOffset);
    // Rough seas: a bigger, quicker swell.
    const swell = this.wideView() ? [8 * K, 700] : [3 * K, 1500];
    this.sea.tilePositionY = Math.round(Math.sin(this.time.now / swell[1]) * swell[0]);

    // Encounter whales drift alongside
    this.encounter?.sprites.forEach((s) => (s.x += (this.seaSpeed < 20 * K ? 4 * K : -30 * K) * dt));
    if (this.colinSwimmer) this.colinSwimmer.x += (this.seaSpeed < 20 * K ? 4 * K : -30 * K) * dt;

    // Guests keep milling about while Sam scans with the binoculars, but not during dialog.
    if (this.ui.ready && !this.ui.busy && !this.ending) {
      this.updateGuests(dt);
      this.updateColin(dt);
    }
    this.updateMiniGame();

    const frozen = !this.ui.ready || this.ui.busy || this.binoculars || this.ending;
    touch.mode = this.binoculars ? 'binoculars' : frozen ? 'none' : 'walk';
    if (frozen) {
      this.sam.setVelocity(0, 0);
      this.sam.anims.stop();
      this.sam.setFrame(`${this.facing}0`);
      if (this.binoculars && (this.pressed.cancel || this.pressed.interact)) this.setBinoculars(false);
      if (this.ui.ready) this.ui.setPrompt(null);
      this.clearPresses();
      return;
    }

    this.updateMovement();
    this.updateInteraction(dtMs);
    this.clearPresses();
  }

  private clearPresses() {
    this.pressed.interact = false;
    this.pressed.cancel = false;
  }

  private updateMovement() {
    const left = this.cursors.left.isDown || this.keys.A.isDown;
    const right = this.cursors.right.isDown || this.keys.D.isDown;
    const up = this.cursors.up.isDown || this.keys.W.isDown;
    const down = this.cursors.down.isDown || this.keys.S.isDown;
    const v = new Phaser.Math.Vector2((right ? 1 : 0) - (left ? 1 : 0), (down ? 1 : 0) - (up ? 1 : 0));
    const speed = WALK_SPEED * (this.miniGame ? MINI_HUSTLE : 1) * (this.time.now < this.sugarUntil ? SUGAR_RUSH : 1);
    if (v.lengthSq() > 0) v.normalize().scale(speed);
    else {
      // Touch joystick: a small dead zone, then speed grows with the push, never past the keyboard's.
      const push = Math.hypot(touch.x, touch.y);
      if (push > 0.2) v.set(touch.x, touch.y).normalize().scale(speed * Math.min(1, (push - 0.2) / 0.5));
    }
    this.sam.setVelocity(v.x, v.y);
    // Sugar rush sounds: quick little footsteps while she runs, and a slide down when it wears off.
    const rushing = this.time.now < this.sugarUntil;
    if (rushing && v.lengthSq() > 0 && this.time.now >= this.nextPatter) {
      sfx('patter');
      this.nextPatter = this.time.now + 105;
    }
    if (this.wasRushing && !rushing) sfx('rushEnd');
    this.wasRushing = rushing;

    if (v.lengthSq() === 0) {
      this.sam.anims.stop();
      this.sam.setFrame(`${this.facing}0`);
    } else {
      if (Math.abs(v.x) > Math.abs(v.y)) {
        this.facing = 'side';
        this.sam.setFlipX(v.x < 0);
      } else {
        this.facing = v.y < 0 ? 'up' : 'down';
        this.sam.setFlipX(false);
      }
      this.sam.anims.play(`sam-walk-${this.facing}`, true);
    }
    this.sam.setDepth(this.sam.y);
  }

  private updateInteraction(dtMs: number) {
    const target = this.nearestInteractable();
    if (target?.label !== this.current?.label || target?.x !== this.current?.x) this.holdMs = 0;
    this.current = target;
    this.ui.setPrompt(target ? target.label + (target.holdMs ? ' (hold)' : '') : null);
    touch.label = target ? target.label + (target.holdMs ? '\n(hold)' : '') : null;

    if (!target) return this.ui.setHold(null);
    if (target.holdMs) {
      if (this.keys.E.isDown || this.keys.SPACE.isDown || touch.held) {
        // a scrub (or mop swish) every ~200 ms while holding, starting right away
        if (Math.floor(this.holdMs / 200) !== Math.floor((this.holdMs + dtMs) / 200) || this.holdMs === 0) {
          sfx(target.label.startsWith('Scrub') ? 'scrub' : 'mop');
        }
        this.holdMs += dtMs;
        this.ui.setHold(this.holdMs / target.holdMs);
        if (this.holdMs >= target.holdMs) {
          this.holdMs = 0;
          this.ui.setHold(null);
          target.action();
        }
      } else {
        this.holdMs = 0;
        this.ui.setHold(null);
      }
    } else if (this.pressed.interact) {
      target.action();
    }
  }

  private nearestInteractable(): Interactable | null {
    // During a mini-game the rest of the boat is on hold: only its items.
    if (this.miniGame) return this.closest(this.miniGameInteractables());
    const list: Interactable[] = [];
    const bx = tileX(SPOTS.binoculars.x), by = tileY(SPOTS.binoculars.y);
    list.push({ label: 'Scan for whales', x: bx, y: by, action: () => this.setBinoculars(true) });
    list.push({ label: 'Chat with Tyson', x: this.captain.x, y: this.captain.y, action: () => this.captainPun(false) });

    if (this.headDirty) {
      const t = SPOTS.toilets[this.dirtyToilet];
      list.push({ label: 'Scrub the head', x: tileX(t.x), y: tileY(t.y), holdMs: 2000, action: () => this.cleanHead() });
    }
    for (const m of this.messes) {
      list.push({ label: 'Mop up', x: m.x, y: m.y, holdMs: 1500, action: () => this.cleanMess(m) });
    }
    for (const g of this.guests) {
      if (g.question) list.push({ label: 'Answer question', x: g.sprite.x, y: g.sprite.y, action: () => this.answerGuest(g) });
    }
    let best = this.closest(list);

    // Camera works anywhere along the rail on the side the whales are on.
    if (!best && this.encounter && !this.encounter.photographed && this.encounter.whale) {
      const row = Math.floor((this.sam.y - 1) / TILE);
      const nearRail = this.encounter.side === 'port' ? row <= 1 : row >= BOAT_LAYOUT.length - 2;
      if (nearRail) best = { label: 'Take ID photos', x: this.sam.x, y: this.sam.y, action: () => this.openCamera() };
    }
    return best;
  }

  /** The nearest interactable within reach of Sam. */
  private closest(list: Interactable[]): Interactable | null {
    let best: Interactable | null = null;
    let bestD = 26 * K;
    for (const it of list) {
      const d = Phaser.Math.Distance.Between(this.sam.x, this.sam.y, it.x, it.y);
      if (d < bestD) { best = it; bestD = d; }
    }
    return best;
  }

  private miniGameInteractables(): Interactable[] {
    const run = this.miniGame!;
    const list: Interactable[] = [];
    if (run.kind === 'seasick') {
      if (run.escort) {
        const rail = this.railBesideSam();
        if (rail) list.push({ label: run.def.give, x: this.sam.x, y: this.sam.y, action: () => this.overTheRail(rail) });
      } else {
        for (const g of this.guests) {
          if (g.queasyIn !== undefined && g.mode === 'home') list.push({ label: run.def.grab, x: g.sprite.x, y: g.sprite.y, action: () => this.grabGuest(g) });
        }
      }
      return list;
    }
    if (run.carrying < MINI_CARRY_MAX) {
      list.push({
        label: `${run.def.grab} (${run.carrying}/${MINI_CARRY_MAX})`,
        x: tileX(run.def.source!.x), y: tileY(run.def.source!.y), action: () => this.grabItem(),
      });
    }
    if (run.carrying > 0) {
      for (const g of this.guests) if (g.wants) list.push({ label: run.def.give, x: g.sprite.x, y: g.sprite.y, action: () => this.giveItem(g) });
    }
    return list;
  }

  // -------------------------------------------------------------------------
  // Trip clock & events
  // -------------------------------------------------------------------------

  private tickMinute() {
    // A mini-game stops the clock: no time passes, no whales show up, the trip can't end.
    if (this.ending || this.miniGame) return;
    if (this.encounter && (this.skipTick = !this.skipTick)) return;
    GameState.minutes++;
    const pos = routePosition(GameState.route, GameState.tripFraction);
    GameState.locationKey = pos.near.key;

    // Unseen whales eventually wander off.
    if (this.whalesOut && GameState.minutes > this.whalesOut.expiresAt) {
      this.whalesOut = null;
      this.quietSince = GameState.minutes;
    }

    // Every few minutes with no whales around, roll for a sighting based on location.
    // After a few quiet minutes the whales show up anyway (never in the harbor, which has no odds).
    if (!this.whalesOut && !this.encounter && GameState.minutes % SIGHTING_EVERY_MIN === 0) {
      const overdue = GameState.minutes - this.quietSince >= MAX_QUIET_MIN && Object.keys(pos.near.sightings).length > 0;
      // A curated trip: its whales are the first ones out once we leave the harbor.
      const scripted = this.script && !this.scriptSpotted && Object.keys(pos.near.sightings).length > 0 ? this.script.species : null;
      const species = scripted ?? rollSpecies(pos.near.sightings, SIGHTING_BOOST) ?? (overdue ? likeliestSpecies(pos.near.sightings) : null);
      if (species) {
        this.whalesOut = { species, expiresAt: GameState.minutes + WHALES_OUT_MIN };
        // A guest notices something — a hint to go to the binoculars.
        // A hint for the first couple of sightings; after that Sam knows to scan on her own.
        if (this.splashHints++ < 2) this.time.delayedCall(1000, () => this.whalesOut && !this.miniGame && this.ui.toast('A guest shouts: "I think I saw a splash!"'));
      }
    }

    if (this.encounter && GameState.minutes >= this.encounter.endsAt) this.endEncounter();

    if (GameState.minutes >= GameState.tripLengthMinutes) this.endTrip();
  }

  private scheduleRandomEvent() {
    this.time.delayedCall(Phaser.Math.Between(9000, 18000), () => {
      if (!this.ending) {
        if (!this.ui.busy && !this.binoculars && !this.miniGame) this.randomEvent();
        this.scheduleRandomEvent();
      }
    });
  }

  private randomEvent() {
    if (this.colinDue()) return this.colinVisit();
    const roll = Math.random();
    if (roll < 0.3) this.guestGetsSeasick();
    else if (roll < 0.5) this.dirtyHead();
    else if (roll < 0.8) this.guestAsks();
    else this.captainPun(true);
  }

  // -------------------------------------------------------------------------
  // Guests & chores
  // -------------------------------------------------------------------------

  private spawnGuests() {
    const add = (tex: string, tile: TilePos, x: number, y: number, frame: string, flip: boolean) => {
      const sprite = this.add.sprite(x, y, tex, frame).setOrigin(0.5, 1).setFlipX(flip);
      sprite.setDepth(sprite.y);
      this.guests.push({ sprite, home: { tile, x, y, frame, flip }, mode: 'home', tile, path: [], leg: 'out', gear: {} });
    };
    // Every guest looks different: a fresh shuffle of the looks each trip, one each.
    const looks = Phaser.Utils.Array.Shuffle(Array.from({ length: GUEST_COUNT }, (_, i) => `guest${i}`));
    const look = () => looks.pop() ?? `guest${Phaser.Math.Between(0, GUEST_COUNT - 1)}`;
    // Seated guests in the window booths, facing their table (side frames face right: flip to face the stern).
    const seats = Phaser.Utils.Array.Shuffle([...findTiles('r'), ...findTiles('l')]).slice(0, 9);
    seats.forEach((s) => add(look(), s, tileX(s.x), tileY(s.y) - 2 * K, 'side0', layoutAt(s.x, s.y) === 'l'));
    // A few more standing at the long middle tables (the carpet beside a table, not in an aisle).
    const standing = Phaser.Utils.Array.Shuffle(findTiles('c').filter((t) => layoutAt(t.x + 1, t.y) === 't' || layoutAt(t.x - 1, t.y) === 't')).slice(0, 3);
    standing.forEach((t) => add(look(), t, tileX(t.x), tileY(t.y), 'side0', layoutAt(t.x - 1, t.y) === 't'));
    // A few guests at the rails, looking out to sea
    const railSpots = [{ x: 12, y: 1, f: 'up0' }, { x: 20, y: 11, f: 'down0' }, { x: 35, y: 1, f: 'up0' }, { x: 3, y: 3, f: 'side0' }];
    railSpots.forEach((r) => add(look(), r, tileX(r.x), tileY(r.y), r.f, r.f === 'side0'));
  }

  // --- Wandering --------------------------------------------------------------

  /** Places guests wander to: the rail for the view, the snack counter, the head. */
  private guestDestinations(): { rail: Dest[]; snacks: Dest[]; head: Dest[] } {
    const rail = BOAT_LAYOUT.flatMap((row, y) => [...row].flatMap((c, x): Dest[] => {
      if (c !== '.') return [];
      if (x === SPOTS.binoculars.x && y === SPOTS.binoculars.y) return []; // Sam's station
      if (layoutAt(x, y - 1) === '#') return [{ tile: { x, y }, frame: 'up', flip: false, kind: 'rail' }];
      if (layoutAt(x, y + 1) === '#') return [{ tile: { x, y }, frame: 'down', flip: false, kind: 'rail' }];
      if (layoutAt(x + 1, y) === '#') return [{ tile: { x, y }, frame: 'side', flip: false, kind: 'rail' }];
      if (layoutAt(x - 1, y) === '#') return [{ tile: { x, y }, frame: 'side', flip: true, kind: 'rail' }];
      return [];
    }));
    // Around the naturalist counter (outside the C: inside is Sam's spot), facing it.
    const inStation = (t: TilePos) => t.y === SPOTS.station.y && t.x <= SPOTS.station.x && t.x >= SPOTS.station.x - 1;
    const snacks = findTiles('c').filter((t) => !inStation(t)).flatMap((tile): Dest[] => {
      const face = ([[0, -1, 'up', false], [0, 1, 'down', false], [1, 0, 'side', false], [-1, 0, 'side', true]] as const)
        .find(([dx, dy]) => layoutAt(tile.x + dx, tile.y + dy) === 'n');
      return face ? [{ tile, frame: face[2], flip: face[3], kind: 'snacks' }] : [];
    });
    const head = findTiles('h')
      .filter((t) => !SPOTS.toilets.some((o) => o.x === t.x && o.y === t.y))
      .map((tile) => ({ tile, frame: 'up' as const, flip: false, kind: 'head' as const }));
    return { rail, snacks, head };
  }

  /** Tiles someone is standing on, sitting at or heading to. */
  private takenTiles() {
    const taken = new Set<string>();
    for (const g of this.guests) {
      taken.add(`${g.home.tile.x},${g.home.tile.y}`);
      if (g.dest) taken.add(`${g.dest.tile.x},${g.dest.tile.y}`);
    }
    return taken;
  }

  /** Every few seconds, maybe send a guest for a wander. */
  private maybeStroll() {
    if (this.ending || this.ui.busy || this.miniGame) return;
    if (this.guests.filter((g) => g.mode !== 'home').length >= MAX_WANDERERS) return;
    if (Math.random() < 0.55) this.startStroll(Math.random() < STROLL_SICK_CHANCE);
  }

  /** Send an idle guest somewhere. A sick guest races for the nearest rail; whether they make it is a coin flip. */
  private startStroll(sick: boolean, guest?: Guest): Guest | null {
    const g = guest ?? Phaser.Utils.Array.GetRandom(this.guests.filter((x) => x.mode === 'home' && !x.question && !x.wants));
    if (!g) return null;
    const { rail, snacks, head } = this.guestDestinations();
    const taken = this.takenTiles();
    const roll = Math.random();
    const pool = sick || roll < 0.6 ? rail : roll < 0.8 ? snacks : head;
    const free = pool.filter((d) => !taken.has(`${d.tile.x},${d.tile.y}`));
    if (!free.length) return null;
    const dist = (d: Dest) => Math.abs(d.tile.x - g.tile.x) + Math.abs(d.tile.y - g.tile.y);
    // Sick guests make for the nearest rail; everyone else picks somewhere not too far.
    const near = free.filter((d) => dist(d) <= 16);
    const dest = sick
      ? free.sort((a, b) => dist(a) - dist(b)).find((d) => findPath(g.tile, d.tile))
      : Phaser.Utils.Array.GetRandom(near.length ? near : free);
    if (!dest || !this.walkGuest(g, dest.tile, 'out')) return null;
    g.dest = dest;
    if (sick) {
      // A race: hurry to the rail before it comes up. Some make it; plenty don't.
      g.speed = Phaser.Math.FloatBetween(...SICK_SPEED);
      g.pukeIn = Phaser.Math.FloatBetween(...SICK_SECONDS);
      g.sprite.setTint(QUEASY_TINT);
    } else g.speed = Phaser.Math.FloatBetween(...STROLL_SPEED);
    return g;
  }

  /** Point the guest along a fresh path from where they stand. */
  private walkGuest(g: Guest, to: TilePos, leg: 'out' | 'back'): boolean {
    const tiles = findPath(g.tile, to);
    if (!tiles || tiles.length < 2) return false;
    g.path = tiles.slice(1).map((tile) => ({ tile, x: tileX(tile.x), y: tileY(tile.y) }));
    if (leg === 'back') Object.assign(g.path[g.path.length - 1], { x: g.home.x, y: g.home.y });
    g.leg = leg;
    g.mode = 'walking';
    return true;
  }

  private updateGuests(dt: number) {
    for (const g of this.guests) {
      if (g.mode !== 'walking') continue;
      const next = g.path[0];
      if (!next) { this.guestArrives(g); continue; }
      const dx = next.x - g.sprite.x, dy = next.y - g.sprite.y;
      const dist = Math.hypot(dx, dy);
      const step = GUEST_SPEED * (g.speed ?? 1) * dt;
      // Didn't make it: it comes up right here on the deck.
      if (g.pukeIn !== undefined && g.leg === 'out' && (g.pukeIn -= dt) <= 0) {
        this.guestPukes(g);
        continue;
      }
      if (dist <= step) {
        g.sprite.setPosition(next.x, next.y);
        g.tile = next.tile;
        g.path.shift();
      } else {
        g.sprite.x += (dx / dist) * step;
        g.sprite.y += (dy / dist) * step;
        const dir = Math.abs(dx) > Math.abs(dy) ? 'side' : dy < 0 ? 'up' : 'down';
        g.sprite.setFlipX(dir === 'side' && dx < 0);
        g.sprite.anims.play(`${g.sprite.texture.key}-walk-${dir}`, true);
        g.sprite.anims.timeScale = g.speed ?? 1;
      }
      g.sprite.setDepth(g.sprite.y);
    }
  }

  private guestArrives(g: Guest) {
    g.sprite.anims.stop();
    if (g.leg === 'back') {
      g.mode = 'home';
      g.dest = undefined;
      g.tile = g.home.tile;
      g.sprite.setPosition(g.home.x, g.home.y).setFrame(g.home.frame).setFlipX(g.home.flip).setDepth(g.home.y);
      return;
    }
    const d = g.dest!;
    g.mode = 'lingering';
    g.speed = undefined;
    g.sprite.setFrame(`${d.frame}0`).setFlipX(d.flip);
    // Made it to the rail in time: over the side it goes.
    if (g.pukeIn !== undefined) return this.overTheSide(g, d);
    // Somebody always leaves the head worse than they found it.
    if (d.kind === 'head' && Math.random() < 0.3) this.time.delayedCall(2000, () => this.dirtyHead());
    this.time.delayedCall(Phaser.Math.Between(3000, 8000), () => {
      if (g.mode === 'lingering' && !this.walkGuest(g, g.home.tile, 'back')) this.sendHome(g);
    });
  }

  /** Put a guest straight back in their spot (if no path home exists). */
  private sendHome(g: Guest) {
    g.leg = 'back';
    this.guestArrives(g);
  }

  /** Mid-stroll, the boat wins: stop, sway, heave over the deck, then shuffle back to sit down. */
  private guestPukes(g: Guest, mini = false) {
    g.pukeIn = undefined;
    g.speed = undefined;
    g.mode = 'sick';
    g.sprite.anims.stop();
    // Turn sideways so the whole sorry event is visible.
    const was = g.sprite.anims.currentAnim?.key.split('-').pop() ?? 'down';
    const flip = was === 'side' ? g.sprite.flipX : Math.random() < 0.5;
    g.sprite.setFrame('side0').setFlipX(flip).setTint(SICK_TINT);
    const x0 = g.sprite.x, y0 = g.sprite.y;
    this.tweens.add({ targets: g.sprite, x: x0 + K, duration: 90, yoyo: true, repeat: 3, onComplete: () => g.sprite.setX(x0) });
    this.time.delayedCall(800, () => g.sprite.active && g.mode === 'sick' && this.vomit(g, x0, y0, flip ? -1 : 1, mini));
  }

  /** The heave: lean forward, "HURK!", a stream of chunks arcing onto the deck, a growing puddle. */
  private vomit(g: Guest, x0: number, y0: number, dir: number, mini = false) {
    const STREAM_MS = 900;
    const mouthX = x0 + dir * 5 * K, mouthY = y0 - 15 * K;
    const landX = x0 + dir * 12 * K, landY = y0;

    // Lean in and hold for the stream.
    this.tweens.add({ targets: g.sprite, y: y0 + 2 * K, x: x0 + dir * K, duration: 120, hold: STREAM_MS, yoyo: true });
    const hurk = this.add.text(x0, y0 - 28 * K, Phaser.Utils.Array.GetRandom(['HURK!', 'BLEGH!', 'HUURP!']), {
      fontFamily: FONT.pixel, fontSize: `${5 * K}px`, color: '#c4dd6e', stroke: '#0b2233', strokeThickness: 2 * K,
    }).setOrigin(0.5, 1).setDepth(9999);
    this.tweens.add({ targets: hurk, y: hurk.y - 8 * K, alpha: 0, delay: 500, duration: 700, onComplete: () => hurk.destroy() });

    // The puddle spreads as the stream lands.
    const puddle = mini ? this.miniPuddle(landX, landY) : this.spawnPuke(landX, landY);
    puddle.setScale(0.2);
    this.tweens.add({ targets: puddle, scale: 1, duration: STREAM_MS + 200, ease: 'Quad.easeOut' });

    const colors = [0x7a9a33, 0x9bbf4a, 0xc4dd6e, 0xd9c27a];
    this.time.addEvent({
      delay: 30, repeat: Math.floor(STREAM_MS / 30), callback: () => {
        const c = this.add.rectangle(mouthX, mouthY, 2 * K, 2 * K, Phaser.Utils.Array.GetRandom(colors)).setDepth(g.sprite.depth + 1);
        const tx = landX + Phaser.Math.Between(-4, 4) * K;
        this.tweens.add({ targets: c, x: tx, duration: 280 });
        this.tweens.add({ targets: c, y: landY - Phaser.Math.Between(1, 4) * K, duration: 280, ease: 'Quad.easeIn', onComplete: () => c.destroy() });
      },
    });

    this.time.delayedCall(STREAM_MS + 600, () => {
      if (!g.sprite.active || g.mode !== 'sick') return;
      g.sprite.setPosition(x0, y0);
      // Fresh air didn't happen; they go sit back down (looking at the horizon helps, Sam will tell them).
      g.dest = undefined;
      if (!this.walkGuest(g, g.home.tile, 'back')) this.sendHome(g);
      this.time.delayedCall(12000, () => g.sprite.active && g.sprite.clearTint());
    });
  }

  /** Made it: a lean over the rail, the stream goes into the sea. No mop needed. */
  /** `mini`: Sam brought them (rough seas), so no toast or log line of its own. */
  private overTheSide(g: Guest, d: Dest, mini = false) {
    g.pukeIn = undefined;
    g.mode = 'sick';
    g.sprite.anims.stop();
    g.sprite.setTint(SICK_TINT);
    // Toward the rail they're facing.
    const [dx, dy] = d.frame === 'up' ? [0, -1] : d.frame === 'down' ? [0, 1] : [d.flip ? -1 : 1, 0];
    const x0 = g.sprite.x, y0 = g.sprite.y;
    const mouthX = x0 + dx * 6 * K, mouthY = y0 - 18 * K + dy * 4 * K;
    const landX = x0 + dx * 1.7 * TILE, landY = y0 - 8 * K + dy * 1.6 * TILE;
    this.tweens.add({ targets: g.sprite, x: x0 + dx * 2 * K, y: y0 + dy * 2 * K, duration: 150, hold: 1000, yoyo: true });
    const hurk = this.add.text(x0, y0 - 28 * K, Phaser.Utils.Array.GetRandom(['HURK!', 'BLEGH!', 'HUURP!']), {
      fontFamily: FONT.pixel, fontSize: `${5 * K}px`, color: '#c4dd6e', stroke: '#0b2233', strokeThickness: 2 * K,
    }).setOrigin(0.5, 1).setDepth(9999);
    this.tweens.add({ targets: hurk, y: hurk.y - 8 * K, alpha: 0, delay: 500, duration: 700, onComplete: () => hurk.destroy() });
    const colors = [0x7a9a33, 0x9bbf4a, 0xc4dd6e, 0xd9c27a];
    this.time.addEvent({
      delay: 30, repeat: 28, callback: () => {
        const c = this.add.rectangle(mouthX, mouthY, 2 * K, 2 * K, Phaser.Utils.Array.GetRandom(colors)).setDepth(9000);
        this.tweens.add({ targets: c, x: landX + Phaser.Math.Between(-4, 4) * K, y: landY + Phaser.Math.Between(-3, 3) * K, alpha: 0.2, duration: 320, ease: 'Quad.easeIn', onComplete: () => c.destroy() });
      },
    });
    this.time.delayedCall(500, () => this.splashAt(landX, landY));
    if (!mini) this.ui.toast(Phaser.Utils.Array.GetRandom([
      'A guest made it to the rail just in time. Over the side it goes.',
      'Textbook: straight to the rail, downwind. The gulls approve.',
      'Someone sprinted for the rail and made it. Respect.',
    ]), true);
    if (!mini) {
      GameState.addHappiness(-1);
      GameState.log.push('A seasick guest made it to the rail');
    }
    this.time.delayedCall(2600, () => {
      if (!g.sprite.active || g.mode !== 'sick') return;
      g.dest = undefined;
      if (!this.walkGuest(g, g.home.tile, 'back')) this.sendHome(g);
      this.time.delayedCall(12000, () => g.sprite.active && g.sprite.clearTint());
    });
  }

  /** Random event: a guest goes green and heads for the rail. */
  private guestGetsSeasick() {
    if (!this.startStroll(true)) this.spawnPuke();
  }

  private guestAsks() {
    const idle = this.guests.filter((g) => !g.question && !g.wants && g.mode === 'home');
    if (!idle.length) return;
    const g = Phaser.Utils.Array.GetRandom(idle);
    // Not a question another guest is already waiting to ask (the deck rarely deals one twice).
    const waiting = new Set(this.guests.map((o) => o.question));
    let q = nextQuestion();
    for (let i = 0; i < 3 && waiting.has(q); i++) q = nextQuestion();
    g.question = q;
    g.bubble = this.add.image(g.sprite.x, g.sprite.y - 26 * K, 'bubble-q').setDepth(9999);
    this.tweens.add({ targets: g.bubble, y: g.bubble.y - 2, yoyo: true, repeat: -1, duration: 400 });
  }

  private async answerGuest(g: Guest) {
    const q = g.question!;
    // Always one correct and one sassy answer, in a fresh order every time.
    const kinds = Phaser.Utils.Array.Shuffle<AnswerKind>(['correct', 'sassy']);
    this.answerOrder = kinds;
    const pick = await this.ui.dialog([{ speaker: q.asker, text: `"${q.question}"` }], kinds.map((k) => q[k].text), { silent: true }); // guests make no sounds
    const kind = kinds[pick];
    if (!kind) return;
    if (kind === 'correct') {
      GameState.score += 1;
      GameState.addHappiness(6);
    } else {
      GameState.score += 1;
      GameState.stars += 1;
      GameState.addHappiness(4);
      GameState.log.push('Answered a guest with sass ⭐');
    }
    this.lastAnswer = kind;
    g.bubble?.destroy();
    g.bubble = undefined;
    g.question = undefined;
    const bonus = kind === 'sassy' ? '+1 point ⭐ sass star!' : '+1 point';
    await this.ui.dialog([{ text: `${q[kind].reaction}\n\n${bonus}`, starBurst: kind === 'sassy' }]);
  }

  /** A rough-seas puddle: no toast, no mop. If the mini-game is already over it just fades. */
  private miniPuddle(x: number, y: number): Phaser.GameObjects.Image {
    const m = this.add.image(Math.round(x), Math.round(y - 4 * K), 'puke').setDepth(y - 8 * K);
    if (this.miniGame) this.miniPuddles.push(m);
    else this.tweens.add({ targets: m, alpha: 0, delay: 1200, duration: 600, onComplete: () => m.destroy() });
    return m;
  }

  /** A puddle at a world position (feet level), or on a random deck tile. */
  private spawnPuke(x?: number, y?: number): Phaser.GameObjects.Image {
    if (x === undefined || y === undefined) {
      const spot = Phaser.Utils.Array.GetRandom(this.walkable);
      x = tileX(spot.x);
      y = tileY(spot.y);
    }
    const m = this.add.image(Math.round(x), Math.round(y - 4 * K), 'puke').setDepth(y - 8 * K);
    this.messes.push(m);
    this.ui.toast(Phaser.Utils.Array.GetRandom([
      "🤢 They didn't make it to the rail. Grab the mop!",
      '🤢 "I never get seasick," they said. Mop time!',
      '🤢 Someone got seasick! Find the mess and mop it up.',
    ]));
    GameState.addHappiness(-3);
    return m;
  }

  private cleanMess(m: Phaser.GameObjects.Image) {
    this.messes = this.messes.filter((x) => x !== m);
    m.destroy();
    GameState.score += 20;
    GameState.addHappiness(4);
    GameState.log.push('Mopped up after a seasick guest');
  }

  private dirtyHead() {
    if (this.headDirty) return;
    this.headDirty = true;
    // One of the two heads; the grime is on its floor around the toilet.
    this.dirtyToilet = Phaser.Math.Between(0, SPOTS.toilets.length - 1);
    const t = SPOTS.toilets[this.dirtyToilet];
    const floorY = tileY(t.y === SPOTS.toilets[0].y ? t.y : t.y - 1);
    for (let i = 0; i < 3; i++) {
      this.headGrime.push(
        this.add.image(tileX(t.x - 1) + Phaser.Math.Between(-4 * K, 20 * K), floorY + Phaser.Math.Between(0, 12 * K), 'grime').setDepth(floorY - 10 * K),
      );
    }
    this.ui.toast('🚽 A guest reports the head is "not great."');
  }

  private cleanHead() {
    this.headDirty = false;
    this.headGrime.forEach((g) => g.destroy());
    this.headGrime = [];
    GameState.score += 30;
    GameState.log.push('Scrubbed the head');
    this.ui.toast('The head sparkles. Nobody will ever thank you.', true);
  }

  private async captainPun(onPA: boolean) {
    const pun = nextPun();
    const speaker = onPA ? '📢 TYSON (on the PA)' : 'TYSON';
    const R = Phaser.Utils.Array.GetRandom;
    const pick = await this.ui.dialog([{ speaker, text: pun }], [R(PUN_CHUCKLES), R(PUN_GROANS), 'Pun back!']);
    if (pick === 0) { GameState.addMorale(5); }
    else if (pick === 1) { GameState.addMorale(-2); GameState.addHappiness(2); }
    else if (pick === 2) {
      GameState.addMorale(10);
      GameState.score += 15;
      const star = GameState.minutes - GameState.punStarAt >= PUN_STAR_COOLDOWN_MIN;
      if (star) {
        GameState.stars += 1;
        GameState.punStarAt = GameState.minutes;
        GameState.log.push('Out-punned Tyson ⭐');
      }
      await this.ui.dialog([
        { speaker: 'SAM', text: nextComeback() },
        { speaker: 'TYSON', text: star ? `${nextReply()}\n\n⭐ sass star!` : nextReply(), starBurst: star },
      ]);
    }
  }

  // -------------------------------------------------------------------------
  // Colin: snacks, "repairs", and swimming with the whales (data/colin.ts)
  // -------------------------------------------------------------------------

  private colinDue() {
    return !colinOff() && this.colinMode === 'away' && !this.colinGag && !this.encounter && GameState.minutes >= this.colinNextAt;
  }

  /** A visit from below deck: a snack for Sam or a repair job. Dev console: `b.colinVisit('snack')`. */
  colinVisit(kind?: 'snack' | 'fix') {
    if (this.colinMode !== 'away' || this.colinGag) return;
    const first = tripsDone() === 0 && !this.colinVisited;
    this.colinVisited = true;
    this.colinNextAt = GameState.minutes + Phaser.Math.Between(...COLIN_GAP_MIN);
    // The very first time she meets him, he brings food. After that, a coin flip.
    kind ??= first ? 'snack' : this.headDirty && Math.random() < 0.5 ? 'fix' : Math.random() < 0.5 ? 'snack' : 'fix';
    if (kind === 'snack') this.colinSnack();
    else this.colinFix();
  }

  /**
   * How far a tile is from being on screen (world px; 0 = comfortably inside the view). Colin
   * picks his spots by this, so what he gets up to happens where you can see it.
   */
  offScreen(t: TilePos) {
    const v = this.cameras.main.worldView, m = TILE / 2;
    const x = tileX(t.x), y = tileY(t.y) - CHAR_H / 2;
    return Math.hypot(Math.max(v.x + m - x, 0, x - (v.right - m)), Math.max(v.y + m - y, 0, y - (v.bottom - m)));
  }

  /** Up through the hatch (or, `at`, over the rail somewhere). Returns a token: callbacks from an older visit check it and bow out. */
  private colinAppear(wet = false, at: TilePos = COLIN_HATCH): number {
    this.tweens.killTweensOf(this.colin);
    const x = tileX(at.x), y = tileY(at.y);
    this.colinTile = { ...at };
    this.colinPath = [];
    this.colinArrive = null;
    this.colinChasing = false;
    this.colinMode = 'busy';
    this.colin.setPosition(x, y + 8 * K).setAlpha(0).setAngle(0).setVisible(true).setFrame('down0').setFlipX(false).setDepth(y);
    if (wet) this.colin.setTint(WET_TINT);
    else this.colin.clearTint();
    this.tweens.add({ targets: this.colin, y, alpha: 1, duration: 450, ease: 'Quad.easeOut' });
    return ++this.colinJob;
  }
  private colinJob = 0;
  private colinVisited = false;

  /** Back down the hatch. */
  private colinVanish() {
    this.colinMode = 'busy';
    this.colin.anims.stop();
    this.colin.setFrame('down0');
    this.tweens.add({
      targets: this.colin, y: this.colin.y + 8 * K, alpha: 0, duration: 400,
      onComplete: () => {
        this.colin.setVisible(false).clearTint();
        this.colinMode = 'away';
      },
    });
  }

  private colinGoHome() {
    if (!this.colinWalk(COLIN_HATCH, COLIN_SPEED, () => this.colinVanish())) this.colinVanish();
  }

  private samTile(): TilePos {
    return { x: Math.floor(this.sam.x / TILE), y: Math.floor((this.sam.y - 1) / TILE) };
  }

  private colinWalk(to: TilePos, speed: number, then: () => void): boolean {
    const tiles = findPath(this.colinTile, to, COLIN_PASSABLE);
    if (!tiles) return false;
    this.colinPath = tiles.slice(1).map((tile) => ({ tile, x: tileX(tile.x), y: tileY(tile.y) }));
    this.colinSpeed = speed;
    this.colinArrive = then;
    this.colinMode = 'walking';
    return true;
  }

  private updateColin(dt: number) {
    if (this.colinMode !== 'walking') return;
    const c = this.colin;
    // Bringing Sam a snack: close enough to hand it over?
    const reached = this.colinChasing && Phaser.Math.Distance.Between(c.x, c.y, this.sam.x, this.sam.y) < 22 * K;
    const next = reached ? undefined : this.colinPath[0];
    if (!next) {
      c.anims.stop();
      this.colinMode = 'busy';
      const then = this.colinArrive;
      this.colinArrive = null;
      then?.();
      return;
    }
    const dx = next.x - c.x, dy = next.y - c.y;
    const dist = Math.hypot(dx, dy);
    const step = this.colinSpeed * dt;
    if (dist <= step) {
      c.setPosition(next.x, next.y);
      this.colinTile = next.tile;
      this.colinPath.shift();
      // Sam keeps moving: aim for where she is now.
      if (this.colinChasing) {
        const tiles = findPath(this.colinTile, this.samTile(), COLIN_PASSABLE);
        if (tiles && tiles.length > 1) this.colinPath = tiles.slice(1).map((tile) => ({ tile, x: tileX(tile.x), y: tileY(tile.y) }));
      }
    } else {
      c.x += (dx / dist) * step;
      c.y += (dy / dist) * step;
      const dir = Math.abs(dx) > Math.abs(dy) ? 'side' : dy < 0 ? 'up' : 'down';
      c.setFlipX(dir === 'side' && dx < 0);
      c.anims.play(`colin-walk-${dir}`, true);
      c.anims.timeScale = this.colinSpeed > COLIN_SPEED * 1.5 ? 2 : 1;
    }
    c.setDepth(c.y);
  }

  private faceSam() {
    const dx = this.sam.x - this.colin.x, dy = this.sam.y - this.colin.y;
    if (Math.abs(dx) > Math.abs(dy)) this.colin.setFrame('side0').setFlipX(dx < 0);
    else this.colin.setFrame(dy < 0 ? 'up0' : 'down0').setFlipX(false);
  }

  private colinSnack() {
    const snack = nextSnack();
    const job = this.colinAppear();
    this.time.delayedCall(500, () => {
      if (job !== this.colinJob) return;
      this.colinChasing = true;
      if (!this.colinWalk(this.samTile(), COLIN_SPEED * 1.3, () => this.colinHandOver(job, snack))) this.colinHandOver(job, snack);
    });
  }

  private async colinHandOver(job: number, snack: { emoji: string; line: string }, waited = 0) {
    if (job !== this.colinJob) return;
    this.colinChasing = false;
    // Sam is in the middle of something: he hovers, then gives up and leaves it on the naturalist station.
    if (this.ui.busy || this.binoculars || this.miniGame || this.cameraOpen || this.ending || this.encounter) {
      if (waited > 12_000) {
        this.ui.toast('Colin left a snack for you on the naturalist station. A guest ate it.', false, COLIN_HOLD);
        return this.colinGoHome();
      }
      this.time.delayedCall(500, () => this.colinHandOver(job, snack, waited + 500));
      return;
    }
    // She walked off: catch up.
    if (Phaser.Math.Distance.Between(this.colin.x, this.colin.y, this.sam.x, this.sam.y) > 40 * K) {
      this.colinChasing = true;
      if (this.colinWalk(this.samTile(), COLIN_SPEED * 1.3, () => this.colinHandOver(job, snack, waited))) return;
    }
    this.faceSam();
    // Held out to her at arm's length, halfway between them.
    const hx = (this.colin.x + this.sam.x) / 2, hy = Math.min(this.colin.y, this.sam.y) - 16 * K;
    const treat = this.add.image(Math.round(hx), Math.round(hy), colinTexture(this, 'pastry')).setScale(K).setOrigin(0.5, 1).setDepth(9999);
    this.tweens.add({ targets: treat, y: treat.y - 2 * K, yoyo: true, repeat: -1, duration: 350 });
    const pick = await this.ui.dialog([{ speaker: 'COLIN', text: snack.line }], [Phaser.Utils.Array.GetRandom(SNACK_EAT), SNACK_SHARE]);
    treat.destroy();
    if (pick === 0) {
      this.sugarUntil = this.time.now + SUGAR_MS;
      sfx('rush');
      GameState.score += 10;
      this.floatText(this.sam.x, this.sam.y - CHAR_H - 4 * K, `${snack.emoji} SUGAR RUSH!`, '#f2b134', COLIN_FLOAT_HOLD);
    } else if (pick === 1) {
      GameState.score += 10;
      GameState.addHappiness(8);
      this.ui.toast('The guests are charmed. One asks if Colin does birthdays.', false, COLIN_HOLD);
    }
    GameState.log.push('Colin brought a snack 🥐');
    if (job === this.colinJob) this.colinGoHome();
  }

  private colinFix() {
    const head = FIXES.find((f) => f.effect === 'head')!;
    // The heads mirror each other: for the starboard one, stand on its other side.
    const t = SPOTS.toilets[1];
    const headFix: ColinFix = this.headDirty && this.dirtyToilet === 1 ? { ...head, stand: { x: t.x, y: t.y - 1 }, face: 'down' } : head;
    // A job you can watch: something on screen (or just off it). Otherwise the nearest one.
    const near = (f: ColinFix) => this.offScreen(f.stand) <= TILE;
    let fix: ColinFix | undefined = this.headDirty && near(headFix) && Math.random() < 0.6 ? headFix : undefined;
    for (let i = 0; !fix && i < FIXES.length; i++) {
      const f = nextFix();
      if (near(f)) fix = f === head ? headFix : f;
    }
    fix ??= [...FIXES].sort((a, b) => this.offScreen(a.stand) - this.offScreen(b.stand))[0];
    const job = this.colinAppear();
    this.time.delayedCall(500, () => {
      if (job === this.colinJob && !this.colinWalk(fix.stand, COLIN_SPEED, () => this.colinWork(job, fix))) this.colinGoHome();
    });
  }

  /** Clank, bonk, whistle. Then a report on what he did, which is usually not what anyone wanted. */
  private colinWork(job: number, fix: ColinFix) {
    const c = this.colin;
    c.anims.stop();
    c.setFrame(`${fix.face === 'left' || fix.face === 'right' ? 'side' : fix.face}0`).setFlipX(fix.face === 'left');
    const x0 = c.x;
    const jiggle = this.tweens.add({ targets: c, x: x0 + K, duration: 70, yoyo: true, repeat: -1, repeatDelay: 240 });
    const tx = x0 + { left: -10, right: 10, up: 0, down: 0 }[fix.face] * K;
    const ty = c.y + { left: -12, right: -12, up: -20, down: 2 }[fix.face] * K;
    const noises = this.time.addEvent({
      delay: 700, repeat: 4, callback: () => {
        this.floatText(x0 + Phaser.Math.Between(-6, 6) * K, c.y - CHAR_H - 2 * K, Phaser.Utils.Array.GetRandom(WORK_NOISES), '#f2b134', COLIN_FLOAT_HOLD);
        for (let i = 0; i < 4; i++) {
          const s = this.add.rectangle(tx, ty, K, K, 0xffe27a).setDepth(9998);
          this.tweens.add({ targets: s, x: tx + Phaser.Math.Between(-8, 8) * K, y: ty - Phaser.Math.Between(2, 9) * K, alpha: 0, duration: 350, onComplete: () => s.destroy() });
        }
      },
    });
    this.time.delayedCall(3600, () => {
      jiggle.stop();
      noises.remove();
      if (job !== this.colinJob) return;
      c.setX(x0);
      if (fix.effect === 'head' && this.headDirty) {
        this.headDirty = false;
        this.headGrime.forEach((g) => g.destroy());
        this.headGrime = [];
        this.ui.toast(FIX_HEAD_DIRTY, false, COLIN_HOLD);
      } else this.ui.toast(fix.done, false, COLIN_HOLD);
      if (fix.effect === 'captain') GameState.addMorale(-3);
      if (fix.effect === 'guests') GameState.addHappiness(4);
      GameState.log.push('Colin fixed something 🔧');
      this.colinGoHome();
    });
  }

  /** Does Colin jump in with these whales? Curated trips say so; otherwise now and then. */
  private colinDiveGag(whale?: WhaleProfile): ColinGag | null {
    if (!whale || colinOff() || this.colinDove) return null;
    const s = this.script;
    if (s?.colin && whale.id === getWhale(s.whaleId).id) return s.colin;
    if (tripsDone() < SPECIAL_TRIPS.length || GameState.minutes < 20 || Math.random() >= COLIN_DIVE_CHANCE) return null;
    // Humpbacks hardly ever spy-hop: he rides those.
    return whale.features.fluke || Math.random() < 0.5 ? 'ride' : 'trainer';
  }

  /** Out of the hatch, a sprint across the deck, and over the rail. Dev console: `b.colinDive('ride')`. */
  colinDive(gag: ColinGag) {
    const e = this.encounter;
    if (!e || this.colinDove) return;
    this.colinDove = true;
    this.colinGag = gag;
    const job = this.colinAppear();
    const row = e.side === 'port' ? 1 : BOAT_LAYOUT.length - 2;
    this.colinSide = e.side;
    const lead = e.sprites[0];
    // Toward the whales, but over the rail somewhere you can see him go.
    const x = this.visibleRailX(Math.round((lead?.x ?? this.sam.x) / TILE) - 2);
    this.time.delayedCall(450, () => {
      if (job !== this.colinJob) return;
      if (!this.colinWalk({ x, y: row }, COLIN_RUN, () => this.colinJump(job))) this.colinSplashdown();
    });
  }

  /** A deck column along the rail, as close to `want` as stays on screen. */
  private visibleRailX(want: number) {
    const v = this.cameras.main.worldView;
    const lo = Math.max(4, Math.ceil(v.x / TILE) + 1), hi = Math.min(BOAT_LAYOUT[0].length - 6, Math.floor(v.right / TILE) - 2);
    return lo <= hi ? Phaser.Math.Clamp(want, lo, hi) : Phaser.Math.Clamp(want, 4, BOAT_LAYOUT[0].length - 6);
  }
  private colinSide: 'port' | 'starboard' = 'port';

  private colinJump(job: number) {
    const e = this.encounter;
    if (job !== this.colinJob || this.colinMode === 'swimming') return;
    if (!e) return this.colinGoHome();
    const port = e.side === 'port';
    const c = this.colin;
    c.setFrame(port ? 'up0' : 'down0').setDepth(9000);
    const x0 = c.x, y0 = c.y;
    const y1 = port ? -14 * K : this.boatH + 30 * K;
    this.floatText(x0, y0 - CHAR_H - 4 * K, 'CANNONBALL!', '#ffffff', COLIN_FLOAT_HOLD);
    const arc = { t: 0 };
    this.tweens.add({
      targets: arc, t: 1, duration: 700, delay: 150,
      onUpdate: () => c.setPosition(x0, Phaser.Math.Linear(y0, y1, arc.t) - Math.sin(Math.PI * arc.t) * 22 * K).setAngle(arc.t * 360),
      onComplete: () => job === this.colinJob && this.colinSplashdown(),
    });
  }

  /** In the water, waving at the boat, until the whales move on. */
  private colinSplashdown() {
    const e = this.encounter;
    this.tweens.killTweensOf(this.colin);
    this.colin.setVisible(false).setAngle(0).anims.stop();
    this.colinMode = 'swimming';
    this.colinPath = [];
    this.colinArrive = null;
    this.colinChasing = false;
    ++this.colinJob;
    if (!e) return;
    const port = e.side === 'port';
    const x = this.colin.x, y = port ? -16 * K : this.boatH + 32 * K;
    this.splashAt(x, y);
    const swimmer = this.add.image(x, y, colinTexture(this, 'colin-swim-0')).setOrigin(0.5, 1).setDepth(-35);
    this.colinSwimmer = swimmer;
    const frames = [colinTexture(this, 'colin-swim-0'), colinTexture(this, 'colin-swim-1')];
    let f = 0;
    const wave = this.time.addEvent({ delay: 350, loop: true, callback: () => (swimmer.active ? swimmer.setTexture(frames[++f % 2]) : wave.remove()) });
    this.tweens.add({ targets: swimmer, y: y - K, yoyo: true, repeat: -1, duration: 600 });
    // Both lines stack (Sam's reply isn't 'minor', or it would be skipped under the first).
    DIVE_TOASTS.forEach((t, i) => this.time.delayedCall(i * 1200, () => this.ui.toast(t, false, COLIN_HOLD)));
    this.guests.filter((g) => g.mode === 'home' || g.mode === 'lingering').forEach((g) => this.tweens.add({ targets: g.sprite, y: g.sprite.y - 3 * K, yoyo: true, duration: 120, repeat: 2 }));
    GameState.addHappiness(5);
    GameState.log.push('Colin went swimming with the whales 🏊');
  }

  /** The whales leave; a while later Colin squelches back up through the hatch. */
  private colinLeavesWater() {
    this.colinGag = null;
    const sw = this.colinSwimmer;
    this.colinSwimmer = null;
    if (sw) {
      this.tweens.killTweensOf(sw);
      this.tweens.add({ targets: sw, alpha: 0, duration: 1500, onComplete: () => sw.destroy() });
    }
    this.colinMode = 'busy';
    this.time.delayedCall(6000, () => {
      if (this.ending) return;
      // He hauls himself back over the rail where you can see him, then squelches off below.
      const rail = { x: this.visibleRailX(Math.round(this.sam.x / TILE)), y: this.colinSide === 'port' ? 1 : BOAT_LAYOUT.length - 2 };
      const job = this.colinAppear(true, rail);
      this.ui.toast(Phaser.Utils.Array.GetRandom(BACK_ABOARD), false, COLIN_HOLD);
      for (let i = 0; i < 6; i++) {
        this.time.delayedCall(300 + i * 250, () => {
          const d = this.add.rectangle(this.colin.x + Phaser.Math.Between(-6, 6) * K, this.colin.y - Phaser.Math.Between(4, 30) * K, K, 2 * K, 0x9fd3f0).setDepth(9998);
          this.tweens.add({ targets: d, y: d.y + 10 * K, alpha: 0, duration: 400, onComplete: () => d.destroy() });
        });
      }
      this.time.delayedCall(2600, () => job === this.colinJob && this.colinGoHome());
    });
  }

  // -------------------------------------------------------------------------
  // Spotting (binoculars) & whale encounters
  // -------------------------------------------------------------------------

  private setBinoculars(on: boolean) {
    this.binoculars = on;
    this.ui.setBinoculars(on);
    const cam = this.cameras.main;
    if (on) {
      cam.pan(this.boatW / 2, this.boatH / 2, 500, 'Sine.easeInOut');
      cam.zoomTo(this.binoZoom(), 500);
      this.blowTimer = this.time.addEvent({ delay: BINO_SPAWN_MS, loop: true, callback: () => this.spawnDistantThing() });
    } else {
      this.blowTimer?.remove();
      cam.zoomTo(this.worldZoom(), 400); // syncCamera resumes centering on Sam
    }
  }

  /** Blows (if whales are out there) and decoy whitecaps far from the boat. */
  private spawnDistantThing() {
    const isBlow = !!this.whalesOut && Math.random() < BINO_BLOW_CHANCE;
    const angle = Phaser.Math.FloatBetween(-Math.PI, Math.PI);
    const dist = Phaser.Math.Between(180 * K, 300 * K);
    const x = this.boatW / 2 + Math.cos(angle) * dist * 1.4;
    const y = this.boatH / 2 + Math.sin(angle) * dist * 0.8;
    const obj = isBlow
      ? this.add.image(x, y, 'blow').setScale(2).setDepth(5000)
      : this.add.rectangle(x, y, 8 * K, 2 * K, 0xffffff, 0.9).setDepth(5000);
    obj.setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: obj, alpha: 0, duration: isBlow ? 1600 : 1000, delay: 300, onComplete: () => obj.destroy() });
    obj.on('pointerdown', () => {
      if (!this.binoculars) return;
      obj.destroy();
      if (isBlow) this.spotted(x, y);
      else {
        GameState.addHappiness(-1);
        this.ui.toast(Phaser.Utils.Array.GetRandom(['Just a whitecap.', 'A crab pot buoy.', 'A drifting log.', 'A diving gull.']), true);
      }
    });
  }

  private async spotted(x: number, y: number) {
    // A blow still fading on screen after the whales left (or a second quick click): nothing to call in.
    if (!this.whalesOut) return;
    sfx('yay'); // just the cheer: no points blip, no dialog blip
    const species = this.whalesOut.species;
    this.whalesOut = null;
    this.setBinoculars(false);

    // Clock directions relative to the bow (bow = 12 o'clock = +x; starboard = 3 = +y).
    const deg = Phaser.Math.RadToDeg(Math.atan2(y - this.boatH / 2, x - this.boatW / 2));
    const hour = ((Math.round(deg / 30) + 12) % 12) || 12;
    const side = y < this.boatH / 2 ? 'port' : 'starboard';

    GameState.score += 50;
    GameState.addHappiness(8);
    await this.ui.dialog([
      { speaker: 'SAM (on the PA)', text: `Blow! Whales at ${hour} o'clock, folks!` },
      { speaker: 'TYSON', text: `Nice spot, Sam. Slowing down — we'll keep our distance and let them come by on the ${side} side.` },
    ], undefined, { silent: true });
    const curated = this.script && !this.scriptSpotted && species === this.script.species ? this.script : null;
    if (curated) this.scriptSpotted = true;
    this.startEncounter(species, side, curated?.whaleId);
  }

  /** `whaleId` forces a specific whale (dev console / verify). */
  private startEncounter(species: Species, side: 'port' | 'starboard', whaleId?: string) {
    // Any living orca or humpback can show up; famous ones (Jack!) a bit more often.
    const whale = whaleId ? getWhale(whaleId) : pickEncounterWhale(species);
    if (whale) species = whale.species;
    const tex = species === 'humpback' || species === 'gray' || species === 'minke' ? 'humpback' : 'orca';
    // Real family groups from the catalog: a lone male shows up alone, a matriline together.
    // Big Resident groups are capped so the rail isn't a wall of fins.
    const count = whale
      ? Phaser.Math.Clamp(1 + travelCompanions(whale.catalog.id).length, 1, 6)
      : tex === 'orca' ? Phaser.Math.Between(2, 5) : Phaser.Math.Between(1, 2);
    // Close enough to be on-screen when Sam is at the rail (camera shows ~90px around her).
    const baseY = side === 'port' ? -32 * K : this.boatH + 32 * K;

    this.tweens.add({ targets: this, seaSpeed: IDLE_SPEED, duration: 2000 });
    const sprites: Phaser.GameObjects.Sprite[] = [];
    for (let i = 0; i < count; i++) {
      // Spread along the rail, centered on Sam so a lone whale (or the lead whale) is in view.
      const x = Phaser.Math.Clamp(this.sam.x, 80 * K, this.boatW - 80 * K) + ((i - (count - 1) / 2) * 80 + Phaser.Math.Between(-20, 20)) * K;
      const s = this.add.sprite(x, baseY + Phaser.Math.Between(-10, 10) * K, tex).setDepth(-50).setAlpha(0.2);
      this.surfaceCycle(s, i * 700);
      sprites.push(s);
    }
    this.encounter = { species, whale, side, sprites, endsAt: GameState.minutes + ENCOUNTER_MIN, photographed: false };
    this.guests.filter((g) => g.mode === 'home' || g.mode === 'lingering').forEach((g) => this.tweens.add({ targets: g.sprite, y: g.sprite.y - 2 * K, yoyo: true, duration: 150, repeat: 3 }));
    const gag = this.colinDiveGag(whale);
    if (gag) this.time.delayedCall(1800, () => this.colinDive(gag));
    this.ui.toast(whale ? `Go to the ${side} rail and grab your camera! 📷` : `${SPECIES_LABEL[species]}! Enjoy the view.`);
    const behaviors = whale?.catalog.behaviors ?? [];
    if (behaviors.includes('breacher')) {
      // Show-offs (Jack!) breach again and again right by the boat; others just once.
      const showoff = behaviors.includes('boat-showoff');
      this.encounter.breachTimer = this.time.addEvent({
        delay: showoff ? 5000 : 9000, startAt: showoff ? 2500 : 0, repeat: showoff ? -1 : 0,
        callback: () => this.breach(sprites[0], showoff),
      });
    }
    GameState.log.push(`Encounter: ${SPECIES_LABEL[species]}`);
  }

  private puffAt(x: number, y: number) {
    const p = this.add.image(x, y, 'blow').setDepth(-40);
    this.tweens.add({ targets: p, y: y - 10 * K, alpha: 0, scale: 1.6, duration: 900, onComplete: () => p.destroy() });
  }

  /** Surface & dive cycle, with a blow each time the whale comes up. */
  private surfaceCycle(s: Phaser.GameObjects.Sprite, delay: number) {
    this.tweens.add({
      targets: s, alpha: 1, duration: 900, hold: 1500, yoyo: true, repeat: -1, repeatDelay: Phaser.Math.Between(1500, 4000),
      delay,
      onRepeat: () => this.puffAt(s.x + 14 * K, s.y - 4 * K),
      onStart: () => this.puffAt(s.x + 14 * K, s.y - 4 * K),
    });
  }

  /** A whale launches out of the water: it surges up big, then crashes down in a ring of spray. */
  private breach(s: Phaser.GameObjects.Sprite, showoff: boolean) {
    if (!s.active) return;
    this.tweens.killTweensOf(s);
    s.setAlpha(1);
    const y0 = s.y;
    this.tweens.add({
      targets: s, scale: 1.5, y: y0 - 6 * K, duration: 450, yoyo: true, ease: 'Quad.easeOut',
      onComplete: () => {
        s.setScale(1).setY(y0);
        this.splashAt(s.x, s.y);
        this.tweens.add({ targets: s, alpha: 0.2, duration: 1200, delay: 400, onComplete: () => s.active && this.surfaceCycle(s, 1500) });
      },
    });
    GameState.addHappiness(showoff ? 2 : 4);
    this.guests.filter((g) => g.mode === 'home' || g.mode === 'lingering').forEach((g) => this.tweens.add({ targets: g.sprite, y: g.sprite.y - 3 * K, yoyo: true, duration: 120, repeat: 2 }));
    this.ui.toast(Phaser.Utils.Array.GetRandom(
      showoff
        ? ['BREACH! Right off the rail!', 'He did it AGAIN!', 'Another breach! The whole boat is screaming.', 'Is he... showing off for us?']
        : ['BREACH!', 'Whoa, a full breach!'],
    ), true);
  }

  private splashAt(x: number, y: number) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const d = this.add.rectangle(x, y, 3 * K, 3 * K, 0xffffff).setDepth(-30);
      this.tweens.add({
        targets: d, x: x + Math.cos(a) * 26 * K, y: y + Math.sin(a) * 12 * K - 6 * K, alpha: 0,
        duration: 700 + (i % 3) * 150, ease: 'Quad.easeOut', onComplete: () => d.destroy(),
      });
    }
    this.puffAt(x, y);
  }

  private endEncounter() {
    const e = this.encounter!;
    this.encounter = null;
    this.quietSince = GameState.minutes;
    e.breachTimer?.remove();
    e.sprites.forEach((s) => this.tweens.add({ targets: s, alpha: 0, duration: 1500, onComplete: () => s.destroy() }));
    if (this.colinGag) this.colinLeavesWater();
    this.tweens.add({ targets: this, seaSpeed: CRUISE_SPEED, duration: 3000 });
    this.ui.toast('The whales head off on a long dive. Back up to speed!', true);
    this.time.delayedCall(2500, () => this.offerMiniGame());
  }

  // -------------------------------------------------------------------------
  // Mini-games (blanket run, binocular rush)
  // -------------------------------------------------------------------------

  /** After a long dive, offer the next mini-game of this trip as a pop-up. */
  private async offerMiniGame() {
    const kind = this.miniGamesLeft[0];
    // Needs ~30 s of trip left (a game minute is MS_PER_GAME_MINUTE of real time).
    const minutesNeeded = MINI_GAME_MS / MS_PER_GAME_MINUTE + 5;
    if (!kind || this.ending || this.miniGame || this.encounter || this.ui.busy || GameState.timeLeft < minutesNeeded) return;
    this.miniGamesLeft.shift();
    if (this.binoculars) this.setBinoculars(false);
    const def = MINI_GAMES[kind];
    const pick = await this.ui.popup(def.title, def.intro, [def.yes, "I don't care about them"]);
    if (pick === 0) this.startMiniGame(kind);
    else this.ui.toast(def.noToast);
  }

  startMiniGame(kind: MiniGameKind) {
    if (this.miniGame) return;
    const def = MINI_GAMES[kind];
    // Everyone back in their spot (no strolls, no seasick walks), questions on hold.
    for (const g of this.guests) {
      if (g.mode !== 'home') {
        g.pukeIn = undefined;
        g.sprite.clearTint();
        this.sendHome(g);
      }
      g.bubble?.setVisible(false);
    }
    // Straight into the cabin, next to the basket or crate, ready to go.
    this.moveSamTo(def.samStart, def.samFacing);
    this.cameras.main.flash(250, 255, 255, 255);
    const startedAt = this.time.now;
    const run: MiniGame = {
      kind, def,
      endsAt: startedAt + MINI_GAME_MS,
      delivered: 0,
      carrying: 0,
      carried: [],
      missed: 0,
      spawner: kind === 'seasick'
        ? this.time.addEvent({ delay: SEASICK_EVERY_MS, loop: true, callback: () => this.guestGoesGreen() })
        : this.time.addEvent({ delay: MINI_ASK_EVERY_MS, loop: true, callback: () => this.guestWants() }),
    };
    this.miniGame = run;
    setSong('minigame');
    if (kind === 'seasick') {
      // Zoom out until the boat fills the screen (the minimap steps aside), and let the swell build.
      this.ui.setSideWidgets(false);
      this.squareOff(true);
      this.fitBoat(true);
      this.cameras.main.shake(400, 0.003);
      for (let i = 0; i < SEASICK_START; i++) this.guestGoesGreen();
    } else for (let i = 0; i < MINI_START_ASKS; i++) this.guestWants();
    // A whale splash right at the start, on Sam's side of the boat.
    this.time.delayedCall(Phaser.Math.Between(500, MINI_SPLASH_BY_MS - 300), () => {
      if (this.miniGame !== run) return;
      const port = this.sam.y < this.boatH / 2;
      const x = Phaser.Math.Clamp(this.sam.x + Phaser.Math.Between(-60, 60) * K, 40 * K, this.boatW - 40 * K);
      this.splashAt(x, port ? -22 * K : this.boatH + 22 * K);
      run.splashAt = this.time.now - startedAt;
      this.ui.toast('A guest: "WHOA, what was THAT?!"', true);
    });
  }

  /** Teleport Sam to a tile (standing on it), facing a way. */
  private moveSamTo(t: TilePos, face: 'down' | 'up' | 'left' | 'right') {
    this.sam.body!.reset(tileX(t.x), tileY(t.y));
    this.sam.anims.stop();
    this.facing = face === 'left' || face === 'right' ? 'side' : face;
    this.sam.setFlipX(face === 'left').setFrame(`${this.facing}0`);
  }

  /** Whether a guest's spot is inside the cabin (seats and carpet), where the mini-games happen. */
  guestInside(g: Guest) {
    return 'rlc'.includes(layoutAt(g.home.tile.x, g.home.tile.y));
  }

  /** A guest pops a request bubble. It stays until Sam brings the item. */
  private guestWants() {
    const run = this.miniGame;
    if (!run) return;
    if (this.guests.filter((g) => g.wants).length >= MINI_MAX_ASKS) return;
    const g = Phaser.Utils.Array.GetRandom(this.guests.filter((x) =>
      x.mode === 'home' && this.guestInside(x) && !x.question && !x.wants));
    if (!g) return;
    // Asking for another one: the one they have disappears (dropped, lent out, sat on...).
    const old = g.gear[run.kind];
    if (old) {
      g.gear[run.kind] = undefined;
      this.tweens.add({ targets: old, alpha: 0, duration: 250, onComplete: () => old.destroy() });
    }
    const bubble = this.add.image(g.sprite.x, g.sprite.y - 26 * K, run.def.bubble).setDepth(9999);
    this.tweens.add({ targets: bubble, y: bubble.y - 2, yoyo: true, repeat: -1, duration: 300 });
    g.wants = bubble;
  }

  /** The request bubble fades away once the guest has what they asked for. */
  private clearWants(g: Guest, fade = true) {
    const b = g.wants;
    if (!b) return;
    g.wants = undefined;
    this.tweens.killTweensOf(b);
    if (!fade) return void b.destroy();
    this.tweens.add({ targets: b, alpha: 0, y: b.y - 6 * K, duration: 350, onComplete: () => b.destroy() });
  }

  // --- Rough seas -------------------------------------------------------------

  /** A guest anywhere on the boat turns green, with a countdown until it comes up. */
  private guestGoesGreen() {
    const run = this.miniGame;
    if (!run) return;
    this.cameras.main.shake(250, 0.002); // the boat lurches
    if (this.guests.filter((g) => g.queasyIn !== undefined).length >= SEASICK_MAX) return;
    const g = Phaser.Utils.Array.GetRandom(this.guests.filter((x) => x.mode === 'home' && x.queasyIn === undefined && !x.wants && x.home.tile.x < this.bowCol()));
    if (!g) return;
    g.queasyIn = Phaser.Math.FloatBetween(...SEASICK_SECONDS);
    g.sprite.setTint(QUEASY_TINT);
    // Twice the size: the whole boat is on screen, so everything is small.
    const bubble = this.add.image(g.sprite.x, g.sprite.y - SICK_BUBBLE_Y, run.def.bubble).setDepth(9999).setScale(2);
    this.tweens.add({ targets: bubble, y: bubble.y - 4, yoyo: true, repeat: -1, duration: 250 });
    g.wants = bubble;
  }

  /** Sam takes a green guest by the arm: they follow her until she finds a rail. */
  private grabGuest(g: Guest) {
    const run = this.miniGame;
    if (!run || run.escort || g.queasyIn === undefined) return;
    run.escort = g;
    g.mode = 'escorted';
    g.queasyIn = Math.max(g.queasyIn, ESCORT_GRACE);
    // Scooped up and held over her head, sideways: they're not walking anywhere like this.
    g.sprite.anims.stop();
    g.sprite.setFrame('side0').setOrigin(0.5, 0.5);
    this.holdOverhead(g); // (cradled in her arms)
    sfx('grab');
    this.floatText(this.sam.x, this.sam.y - CHAR_H - 30 * K, 'Upsy-daisy!', '#ffffff');
  }

  /** The guest Sam is carrying: cradled across her arms, against her chest (in front of her). */
  private holdOverhead(g: Guest) {
    const left = this.facing === 'side' && this.sam.flipX;
    const y = this.sam.y - CHAR_H * 0.33; // her arms, at chest height (her face shows above them)
    g.sprite.setAngle(left ? -90 : 90).setFlipX(left)
      .setPosition(Math.round(this.sam.x), Math.round(y))
      .setDepth(this.sam.depth + 1);
    g.wants?.setPosition(Math.round(this.sam.x), Math.round(this.sam.y - CHAR_H - SICK_BUBBLE_Y / 2));
  }

  /** Back on their feet, at a spot beside Sam. */
  private putDown(g: Guest, x: number, y: number) {
    g.sprite.setAngle(0).setOrigin(0.5, 1).setPosition(Math.round(x), Math.round(y)).setDepth(y);
    g.gear.blankets?.setVisible(true); // their blanket and binoculars are back on
    g.gear.binoculars?.setVisible(true);
  }

  /** The rail Sam is standing at (deck tile beside the rail), and which way it is. */
  private railBesideSam(): Dest | null {
    const x = Math.floor(this.sam.x / TILE), y = Math.floor((this.sam.y - 1) / TILE);
    for (const [dx, dy, frame, flip] of [[0, -1, 'up', false], [0, 1, 'down', false], [1, 0, 'side', false], [-1, 0, 'side', true]] as const) {
      if (layoutAt(x + dx, y + dy) === '#') return { tile: { x, y }, frame, flip, kind: 'rail' };
    }
    return null;
  }

  /** At the rail: the guest steps up beside Sam and it goes over the side. +1, and they're done. */
  private overTheRail(rail: Dest) {
    const run = this.miniGame;
    const g = run?.escort;
    if (!run || !g) return;
    run.escort = undefined;
    this.clearWants(g);
    g.queasyIn = undefined;
    // Beside Sam, along the rail.
    const along = rail.frame === 'side' ? [0, 10 * K] : [12 * K, 0];
    this.putDown(g, this.sam.x + along[0], this.sam.y + along[1]);
    g.tile = rail.tile;
    g.sprite.setFrame(`${rail.frame}0`).setFlipX(rail.flip);
    this.overTheSide(g, rail, true);
    run.delivered++;
    GameState.score += 1;
    GameState.addHappiness(2);
    sfx('give');
    this.floatText(g.sprite.x, g.sprite.y - 30 * K, run.def.thanks, '#f2b134');
  }

  /** Too late: it comes up on the deck. -1 point (the puddle goes when the mini-game ends). */
  private queasyPukes(g: Guest) {
    const run = this.miniGame!;
    this.clearWants(g, false);
    g.queasyIn = undefined;
    if (run.escort === g) {
      run.escort = undefined;
      // Down they go, right beside her; they'll walk home later from the tile Sam was on.
      this.putDown(g, this.sam.x + 12 * K, this.sam.y);
      g.tile = { x: Math.floor(this.sam.x / TILE), y: Math.floor((this.sam.y - 1) / TILE) };
    }
    run.missed++;
    GameState.score = Math.max(0, GameState.score - 1);
    sfx('wrong');
    this.floatText(g.sprite.x, g.sprite.y - 30 * K, '-1', '#e8766a');
    this.guestPukes(g, true);
  }

  /** Countdowns for the green guests; the one Sam is leading trails behind her. */
  private updateSeasick(run: MiniGame, dt: number) {
    for (const g of this.guests) {
      if (g.queasyIn === undefined) continue;
      g.queasyIn -= dt;
      if (g.queasyIn < 3) g.sprite.setTint(SICK_TINT); // nearly there: properly green
      g.wants?.setX(Math.round(g.sprite.x));
      if (g.queasyIn <= 0) this.queasyPukes(g);
    }
    if (run.escort) this.holdOverhead(run.escort);
  }

  private grabItem() {
    const run = this.miniGame;
    if (!run || run.carrying >= MINI_CARRY_MAX) return;
    run.carrying++;
    sfx('grab');
    run.carried.push(this.add.image(this.sam.x, this.sam.y, run.def.item!).setOrigin(0.5, 1).setDepth(9998 + run.carried.length * 0.01));
    if (run.carrying === MINI_CARRY_MAX) this.floatText(this.sam.x, this.sam.y - CHAR_H - 18 * K, 'Arms full!', '#ffffff');
  }

  private giveItem(g: Guest) {
    const run = this.miniGame;
    if (!run || run.carrying <= 0 || !g.wants) return;
    run.carrying--;
    sfx('give');
    run.carried.pop()?.destroy();
    run.delivered++;
    this.clearWants(g);
    g.gear[run.kind] = this.add.image(g.sprite.x, g.sprite.y, run.def.worn!).setOrigin(0.5, 0);
    GameState.score += 1;
    GameState.addHappiness(2);
    this.floatText(g.sprite.x, g.sprite.y - 30 * K, run.def.thanks, '#f2b134');
  }

  /** Worn items follow their guests; carried ones ride on Sam's head; the countdown ticks. */
  private updateMiniGame() {
    for (const g of this.guests) {
      // Blanket over the shoulders, binoculars on top of it on their strap.
      g.gear.blankets?.setPosition(Math.round(g.sprite.x), Math.round(g.sprite.y - MINI_GAMES.blankets.wornY!)).setDepth(g.sprite.depth + 0.5);
      g.gear.binoculars?.setPosition(Math.round(g.sprite.x), Math.round(g.sprite.y - MINI_GAMES.binoculars.wornY!)).setDepth(g.sprite.depth + 0.6);
      // Lying in Sam's arms, upright gear would float above them: it's tucked away until they're set down.
      const carried = g.mode === 'escorted';
      g.gear.blankets?.setVisible(!carried);
      g.gear.binoculars?.setVisible(!carried);
    }
    const run = this.miniGame;
    if (!run) return;
    if (run.kind === 'seasick' && this.ui.ready && !this.ui.busy) this.updateSeasick(run, this.game.loop.delta / 1000);
    // A little stack on her head, a few pixels per item.
    run.carried.forEach((c, i) => c.setPosition(Math.round(this.sam.x), Math.round(this.sam.y - CHAR_H + 2 - i * 5 * K)));
    const left = Math.max(0, Math.ceil((run.endsAt - this.time.now) / 1000));
    this.ui.setBanner(`${run.def.banner} ${run.delivered}   0:${String(left).padStart(2, '0')}`);
    if (this.time.now >= run.endsAt) this.endMiniGame();
  }

  private endMiniGame() {
    const run = this.miniGame;
    if (!run) return;
    this.miniGame = null;
    setSong('trip');
    run.spawner.remove();
    run.carried.forEach((c) => c.destroy());
    this.guests.forEach((g) => {
      this.clearWants(g, false);
      g.bubble?.setVisible(true);
      // Rough seas: the swell drops, the green fades, whoever Sam was leading goes back to their spot.
      if (g.queasyIn !== undefined) {
        g.queasyIn = undefined;
        g.sprite.clearTint();
      }
    });
    if (run.escort) {
      const g = run.escort;
      this.putDown(g, this.sam.x + 12 * K, this.sam.y);
      g.tile = { x: Math.floor(this.sam.x / TILE), y: Math.floor((this.sam.y - 1) / TILE) };
      if (!this.walkGuest(g, g.home.tile, 'back')) this.sendHome(g);
    }
    if (run.kind === 'seasick') {
      this.cameras.main.zoomTo(this.worldZoom(), 400); // syncCamera follows Sam again
      this.ui.setSideWidgets(true);
      this.squareOff(false);
      // The swell is over and the boat is back as it was: the deck dries off, nothing to mop.
      for (const m of this.miniPuddles) this.tweens.add({ targets: m, alpha: 0, duration: 400, onComplete: () => m.destroy() });
      this.miniPuddles = [];
    }
    this.ui.setBanner(null);
    const n = run.delivered;
    GameState.log.push(run.def.log(n));
    if (this.ending) return;
    // A beat of quiet for the verdict: the guests cheer a good run, "uh-oh" for a poor one.
    const good = n >= 5 && n > run.missed;
    pauseMusic((good ? YAY_S : UHOH_S) * 1000);
    sfx(good ? 'yay' : 'uhoh');
    this.ui.dialog([{ speaker: run.def.name, text: run.def.result(n, run.missed) }], undefined, { silent: true });
    if (n >= 10) GameState.addMorale(5);
  }

  /** Words that float up and fade; `hold` is how long they stay before drifting off (ms). */
  private floatText(x: number, y: number, text: string, color: string, hold = 400) {
    const t = this.add.text(x, y, text, { fontFamily: FONT.pixel, fontSize: `${5 * K}px`, color, stroke: '#0b2233', strokeThickness: 2 * K })
      .setOrigin(0.5, 1).setDepth(9999).setScale(this.wideView() ? 2 : 1); // readable on the zoomed-out boat
    this.tweens.add({ targets: t, y: y - 10 * K, alpha: 0, delay: hold, duration: 700, onComplete: () => t.destroy() });
  }

  /** Full-screen chart ([M]). Not while a dialog, the binoculars or the trip end is on screen. */
  openChart() {
    // (Also reached by tapping the minimap, which stays clickable under the photo overlays.)
    if (!this.scene.isActive() || !this.ui.ready || this.ui.busy || this.binoculars || this.ending || this.wideView()) return;
    this.ui.setPrompt(null);
    this.scene.launch(SCENES.Chart);
    this.scene.pause();
  }

  /** Pause the trip and show the menu (resume, how to play, quit). */
  openMenu() {
    if (!this.scene.isActive() || !this.ui.ready || this.ui.busy || this.binoculars || this.ending) return;
    this.ui.setPrompt(null);
    this.scene.launch(SCENES.Menu);
    this.scene.pause();
  }

  private openCamera() {
    const e = this.encounter!;
    this.cameraOpen = true;
    this.ui.setPrompt(null);
    const s = this.script;
    const script = s && !this.scriptPhotographed && e.whale!.id === getWhale(s.whaleId).id ? { moves: s.moves, hunt: s.hunt } : undefined;
    if (script) this.scriptPhotographed = true;
    // Colin jumped in (or is about to: Sam was quicker to the camera than he was to the rail).
    if (this.colinGag && this.colinMode !== 'swimming') this.colinSplashdown();
    this.scene.launch(SCENES.Photo, { whaleId: e.whale!.id, script, colin: this.colinGag ?? undefined });
    this.scene.pause();
  }

  // -------------------------------------------------------------------------
  // Misc
  // -------------------------------------------------------------------------

  private spawnWake() {
    const f = this.add.rectangle(TILE * 2 - 6 * K, Phaser.Math.Between(4 * K, this.boatH - 4 * K), Phaser.Math.Between(3, 8) * K, 2 * K, 0xffffff, 0.8).setDepth(-20);
    this.tweens.add({ targets: f, x: f.x - (this.seaSpeed + 20 * K) * 2, alpha: 0, duration: 2000, onComplete: () => f.destroy() });
  }

  private async endTrip() {
    if (this.ending) return;
    this.ending = true;
    const trip = finishTrip();
    await this.ui.dialog([{ speaker: 'TYSON', text: "And we're back at Cap Sante! Thanks for riding with us, folks." }]);
    if (trip === GIFT_TRIP) {
      // The surprise: the last curated trip ends with Sam's Christmas present.
      const pa = '📢 TYSON (on the PA)';
      await this.ui.dialog([
        { speaker: pa, text: 'Actually, folks, hang on a second. One more announcement before you head ashore.' },
        { speaker: pa, text: 'Our naturalist Sam found every whale, answered every question, and laughed at most of my puns. Mostly.' },
        { speaker: pa, text: "Somebody left a little something for her in the wheelhouse. Sam, come on up! Everybody, a big hand for Sam!" },
      ]);
      this.ui.toast('🎉 The whole boat cheers!');
      await new Promise((r) => this.time.delayedCall(1200, r));
      this.scene.stop(SCENES.UI);
      this.scene.start(SCENES.Gift, { next: SCENES.Summary });
      return;
    }
    this.scene.stop(SCENES.UI);
    this.scene.start(SCENES.Summary);
  }
}

const tileX = (x: number) => x * TILE + TILE / 2;
/** Feet position for a character standing on tile row y. */
const tileY = (y: number) => y * TILE + TILE - 2 * K;

function rollSpecies(odds: Partial<Record<Species, number>>, boost = 1): Species | null {
  for (const [sp, p] of Phaser.Utils.Array.Shuffle(Object.entries(odds))) {
    if (Math.random() < Math.min(0.9, (p ?? 0) * boost)) return sp as Species;
  }
  return null;
}

/** The most likely species here; Bigg's if this spot has none listed (they turn up everywhere). */
function likeliestSpecies(odds: Partial<Record<Species, number>>): Species {
  const best = Object.entries(odds).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0];
  return (best?.[0] as Species) ?? 'biggs';
}
