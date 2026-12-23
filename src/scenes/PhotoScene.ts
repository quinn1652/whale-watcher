import Phaser from 'phaser';
import { sfx } from '../audio/music';
import { designZoom, fitToDesign } from '../ui/fit';
import { hint, touch } from '../ui/touch';
import { GAME_HEIGHT, GAME_WIDTH, PALETTE, SCENES, TEXT, textPx } from '../config';
import { GAME_YEAR, getWhale, whaleClass, type IdView, type WhaleProfile } from '../data/whales';
import { BIG_PHOTO_W, PHOTO_H, PHOTO_W, type HuntClue, type TakenPhoto } from '../data/photoId';
import { travelCompanions } from '../data/catalog';
import { getLocation } from '../data/geo';
import { CLOSEUP_PX, SURFACED_BACK, bloodTexture, flukeTexture, orcaTailTexture, paintSea, paintSky, shotFromQuality, splashTexture, uprightWhaleTexture, whaleTexture, type PhotoShot, type WhaleTex } from '../art/whaleArt';
import { singular, wildlifeKind, wildlifeTextures, type WildlifeKind } from '../art/wildlifeArt';
import { canvasTexture } from '../art/pixelKit';
import { GameState } from '../state/GameState';
import { toast } from '../ui/widgets';
import type { ScriptedMove } from '../data/specialTrips';
import { COLIN_HOLD, GAG, GAG_POINTS, SWIM_PHOTO, type ColinGag } from '../data/colin';
import { RIDE_SEAT, colinTexture } from '../art/colinArt';

/**
 * PHOTO-ID (overlay launched from the boat rail; the BoatScene is paused underneath).
 * This is the one deliberate "close-up" view: looking through Sam's camera.
 *
 * The encounter's whale surfaces with its family (from the catalog), each at its own
 * distance: farther whales are smaller and surface higher up, near the horizon. Orcas
 * breathe in loose waves: a slow rise, a roll at the surface with a blow, then a sink.
 * Now and then someone breaches, spy-hops, lunge-feeds or the group hunts. Gulls, seals,
 * porpoises and seabirds from the current location wander through.
 *
 * Move the viewfinder with the mouse and click (or press SPACE) to take a photo.
 * Photo quality = how much of an ID feature is out of the water × how centered it is × how
 * close the whale is. ID features: the dorsal fin + saddle patch (a normal surfacing), the
 * eye patch (a spy-hop), or a humpback's fluke underside (a fluke-up dive; a humpback's
 * dorsal fin is only a so-so ID).
 *
 * Every photo is kept as it was taken (`capture`: the frame drawn into a texture, without the
 * viewfinder or messages) along with which whales are in it and how good an ID shot each is.
 * The whole roll goes to the Identify scene. The whales are painted at screen sharpness
 * (`D`), so fin nicks and saddles survive in the photos; the sea and sky stay chunky.
 * A good shot of a new kind of wildlife (or of Colin) earns a shot back.
 */
const SHOTS = 10;
/** Points for a wildlife photo (first of each kind), and for a bald eagle. */
const WILDLIFE_POINTS = 15;
const EAGLE_POINTS = 50;
/** The eagle flies this many times faster than the gulls. */
const EAGLE_SPEEDUP = 3;
/**
 * Whales that breach with a "Pink Floyd" (penis out). An in-joke for Sam, not from the
 * ID guides, though it's a real (and much-photographed) male orca thing.
 */
const FLOYD_BREACHERS = new Set(['T137A']); // Jack
/** What the boat yells when Sam catches it on camera (one at random). */
const FLOYD_LINES = ["THAT'S NOT A DORSAL FIN! 📸", "WELL, HE'S DEFINITELY A MALE! 📸 The whole boat saw that."];
/** The last word on a Bigg's hunt, by prey. Nobody on the boat wants to say it. */
const HUNT_ENDINGS: Record<'seal' | 'porpoise' | 'sealion', string> = {
  seal: "…and the seal is gone. He's probably taking a nap, right? ... right?",
  porpoise: "…and the porpoise is gone. It's probably just swimming really fast, right? ... right?",
  sealion: "…and the sea lion is gone. He's probably just hauled out somewhere, right? ... right?",
};
/** Photographing Colin again, once his swim photo is already taken. */
const COLIN_AGAIN = 'COLIN? What are you doing over there?';
const SESSION_MS = 60_000;
/** A wildlife shot this close to the frame's center (design px) earns a shot back. */
const REFUND_DX = 60, REFUND_DY = 45;
const HORIZON = 300;
const S = CLOSEUP_PX;
const snap = (v: number) => Math.round(v / S) * S;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Water line on screen for a whale at closeness c (0 = near the horizon, 1 = nearest allowed). */
const waterAt = (c: number) => HORIZON + 14 + c * 150;

type Mode = 'under' | 'surface' | 'quick' | 'breach' | 'spyhop' | 'lunge' | 'fluke' | 'porpoise';
/** What a whale can be asked to do: a mode, or `dive` (a humpback porpoises a few times, then flukes). */
type Move = Mode | 'dive';
/** One rolling surfacing of a porpoising humpback (ms). */
const ROLL_MS = 2100;
/** Show behaviors run to the end; a new breath can't interrupt them. */
const SHOWS: ReadonlySet<Mode> = new Set(['breach', 'spyhop', 'lunge', 'fluke', 'porpoise']);

/** A humpback's dorsal fin is a so-so ID; the fluke is the real thing. */
const HUMPBACK_FIN_ID = 0.35;

interface PhotoWhale {
  profile: WhaleProfile;
  /** 0 = far away, 1 = as close as they come. */
  c: number;
  water: number;
  scale: number;
  side: WhaleTex;
  /** Breach texture, if it differs from `side` (Jack's Pink Floyd). */
  breachTex?: WhaleTex;
  up: { key: string; w: number; h: number; originX: number; originY: number };
  /** Humpbacks: the tail lifting on a deep dive. */
  fluke?: ReturnType<typeof flukeTexture>;
  img: Phaser.GameObjects.Image;
  foam: Phaser.GameObjects.Image;
  /** Fin base x (design px); the whale drifts along `dir` the whole time. */
  x: number;
  dir: 1 | -1;
  speed: number;
  mode: Mode;
  t0: number;
  dur: number;
  blown: boolean;
  /** How much of an ID feature is out of the water right now (0..1). */
  e: number;
  /** Which ID feature `e` is about. */
  view: IdView;
  /** Behavior bonus already awarded for this surfacing. */
  bonusTaken: boolean;
  /** Porpoising: how many rolls, and whether it ends in a fluke-up dive. */
  rolls: number;
  diving: boolean;
}

type PreyKind = 'seal' | 'sealion' | 'porpoise';

/** Colin in the water with the whales: waving, then riding a breach or standing on a spy-hop. */
interface ColinActor {
  gag: ColinGag;
  img: Phaser.GameObjects.Image;
  /** swim: treading water · wait: the whale is coming up under him · on: aboard · off: flying/hopping off */
  state: 'swim' | 'wait' | 'on' | 'off';
  x: number;
  peaked: boolean;
  gagTaken: boolean;
  swimTaken: boolean;
}

interface Critter {
  kind: WildlifeKind;
  name: string;
  img: Phaser.GameObjects.Image;
}

/** Encounters so far this session (keeps photo texture keys unique). */
let rolls = 0;

/** "J27 Blackberry" style, for captions. */
function whaleName(w: WhaleProfile): string {
  return w.nickname ? `${w.id} ${w.nickname}` : w.id;
}

export class PhotoScene extends Phaser.Scene {
  private whale!: WhaleProfile;
  private whales: PhotoWhale[] = [];
  private critters: Critter[] = [];
  private viewfinder!: Phaser.GameObjects.Container;
  /** The encounter whale's current exposure (read by `npm run verify`). */
  exposure = 0;
  private shotsLeft = SHOTS;
  /** The roll so far. */
  photos: TakenPhoto[] = [];
  /** What the group was seen doing (for the ecotype call). */
  private huntClue: HuntClue = null;
  /** Whale textures are painted this many times finer than the art pixel (screen sharpness). */
  private D = 1;
  /** Design px per whale-texture px. */
  private get px() {
    return S / this.D;
  }
  /** Best photo of each whale so far, and which feature it shows. */
  private best = new Map<string, { q: number; view: IdView; shot: PhotoShot }>();
  private waves = 0;
  private photographed = new Set<string>();
  private shotsText!: Phaser.GameObjects.Text;
  /** Camera readout: focus-confirm light and the exposure meter's needle. */
  private focusDot!: Phaser.GameObjects.Text;
  private meterTick!: Phaser.GameObjects.Rectangle;
  private finished = false;
  private hunted = false;
  private startedAt = 0;
  /** A curated trip: the subject's next surfacings, in order, and whether the group hunts. */
  private scriptMoves: ScriptedMove[] = [];
  private scriptHunt = false;
  /** Dev / verify: which animal a Bigg's hunt goes after. */
  private preyKind: PreyKind | null = null;
  /** A hunt moment worth a photo right now (a tail slap, a launch), and its bonus. */
  private moment: { img: Phaser.GameObjects.Image; label: string; caption: string; points: number; taken: boolean } | null = null;
  private colin: ColinActor | null = null;
  /** This encounter's number (photo textures are `shot-<roll>-<n>`, so keepers from earlier ones survive). */
  private roll = 0;

  constructor() {
    super(SCENES.Photo);
  }

  create(data: { whaleId: string; script?: { moves?: ScriptedMove[]; hunt?: boolean }; prey?: string; colin?: string }) {
    fitToDesign(this, { backdrop: PALETTE.seaDark });
    this.D = Math.min(2, Math.max(1, Math.ceil(designZoom(this) - 0.01)));
    // Last encounter's photos are done with (the ID step has closed), except the trip report's keepers.
    const kept = new Set(GameState.highlights.map((h) => h.key));
    for (const k of this.textures.getTextureKeys()) if (k.startsWith('shot-') && !kept.has(k)) this.textures.remove(k);
    this.roll = ++rolls;
    this.photos = [];
    this.huntClue = null;
    this.whale = getWhale(data.whaleId);
    this.scriptMoves = [...(data.script?.moves ?? [])];
    this.scriptHunt = !!data.script?.hunt;
    this.preyKind = data.prey === 'seal' || data.prey === 'sealion' || data.prey === 'porpoise' ? data.prey : null;
    this.moment = null;
    this.whales = [];
    this.critters = [];
    this.shotsLeft = SHOTS;
    this.best = new Map();
    this.waves = 0;
    this.photographed = new Set();
    this.exposure = 0;
    this.finished = false;
    this.hunted = false;
    this.startedAt = this.time.now;
    const width = GAME_WIDTH, height = GAME_HEIGHT;

    // Backdrops are painted at art resolution and shown at CLOSEUP_PX (matches the boat's pixel size).
    const skyH = HORIZON / S, seaH = (height - HORIZON) / S;
    if (!this.textures.exists('photo-sky2')) canvasTexture(this, 'photo-sky2', width / S, skyH, (ctx) => paintSky(ctx, 0, 0, width / S, skyH, 7));
    if (!this.textures.exists('photo-sea2')) canvasTexture(this, 'photo-sea2', width / S, seaH, (ctx) => paintSea(ctx, 0, 0, width / S, seaH, 11));
    this.add.image(0, 0, 'photo-sky2').setOrigin(0).setScale(S).setDepth(-20);
    this.add.image(0, HORIZON, 'photo-sea2').setOrigin(0).setScale(S).setDepth(-10);

    this.spawnGroup();
    this.startWildlife();
    this.colin = null;
    if (data.colin === 'ride' || data.colin === 'trainer') this.startColin(data.colin);

    // Viewfinder brackets: chunky pixel corners + red focus dot.
    const vf = this.add.graphics();
    const W = 220, H = 160, L = 30, T = 2 * S;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const cx = (sx * W) / 2, cy = (sy * H) / 2;
      const hx = sx < 0 ? cx : cx - L, vy = sy < 0 ? cy : cy - L;
      const bx = sx < 0 ? cx : cx - T, by = sy < 0 ? cy : cy - T;
      vf.fillStyle(0x0a1a26, 0.6).fillRect(hx + S, by + S, L, T).fillRect(bx + S, vy + S, T, L);
      vf.fillStyle(0xffffff, 0.95).fillRect(hx, by, L, T).fillRect(bx, vy, T, L);
    }
    vf.fillStyle(0xff4444, 1).fillRect(-S, -S, 2 * S, 2 * S);
    this.viewfinder = this.add.container(width / 2, HORIZON + 20, [vf]).setDepth(5000);
    // Mouse: the viewfinder follows the pointer and a click shoots. Touch: drag anywhere to move
    // the viewfinder by the drag (like a trackpad, so the finger never hides the whale) and
    // shoot with the 📷 button (TouchScene), so a stray tap never wastes a shot.
    let drag: { id: number; x: number; y: number } | null = null;
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.wasTouch) this.viewfinder.setPosition(p.worldX, p.worldY);
      else if (drag && p.id === drag.id) {
        const vx = Phaser.Math.Clamp(this.viewfinder.x + p.worldX - drag.x, 0, GAME_WIDTH);
        const vy = Phaser.Math.Clamp(this.viewfinder.y + p.worldY - drag.y, 0, GAME_HEIGHT);
        this.viewfinder.setPosition(vx, vy);
        drag = { id: p.id, x: p.worldX, y: p.worldY };
      }
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (drag?.id === p.id) drag = null;
    });
    touch.mode = 'photo';
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => (touch.mode = 'none'));

    const goal = this.whale.features.fluke ? 'WAIT FOR THE FLUKE!' : this.whale.features.eye ? 'GET THE FIN + SADDLE, OR AN EYE PATCH!' : 'GET THE DORSAL FIN!';
    this.add.text(20, 16, goal, { ...TEXT.body, stroke: '#0a1a26', strokeThickness: 4 }).setDepth(6000);
    const how = hint('', 'Drag to aim, 📷 to shoot');
    if (how) this.add.text(20, 40, how, { ...TEXT.small, color: '#f2b134', stroke: '#0a1a26', strokeThickness: 3 }).setDepth(6000);
    this.cameraHud();
    this.updateShots();

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.wasTouch) drag = { id: p.id, x: p.worldX, y: p.worldY };
      else this.snap();
    });
    this.input.keyboard?.on('keydown-SPACE', () => this.snap());

    this.scheduleWave(500, true);
    this.time.delayedCall(SESSION_MS, () => this.finish());
  }

  // -------------------------------------------------------------------------
  // Whales
  // -------------------------------------------------------------------------

  private spawnGroup() {
    const family = travelCompanions(this.whale.catalog.id).slice(0, 4).map((c) => getWhale(c.id));
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const members = [this.whale, ...family];
    members.forEach((p, i) => {
      // The subject is at a decent distance; family members are spread nearer and farther.
      const c = i === 0 ? Phaser.Math.FloatBetween(0.3, 0.8) : Phaser.Math.FloatBetween(0.05, 0.85);
      const age = p.birthYear ? GAME_YEAR - p.birthYear : 20;
      const size = age <= 2 ? 0.55 : age <= 6 ? 0.75 : 1;
      const scale = Math.round((0.3 + 0.42 * c) * size * 20) / 20;
      // Painted D times finer and shown at S / D: as sharp as the screen.
      const side = whaleTexture(this, p.id, p.species, p.features, scale * this.D);
      const up = uprightWhaleTexture(this, side);
      const breachTex = FLOYD_BREACHERS.has(p.id) ? whaleTexture(this, p.id, p.species, p.features, scale * this.D, 1, true) : undefined;
      const fluke = p.features.fluke ? flukeTexture(this, p.id, p.features.fluke, scale * this.D) : undefined;
      const spread = 480 / Math.max(1, members.length - 1);
      const x0 = members.length === 1 ? 420 : 200 + i * spread + Phaser.Math.Between(-40, 40);
      const x = dir === 1 ? x0 : GAME_WIDTH - x0;
      const water = snap(waterAt(c));
      const img = this.add.image(x, water + 300, side.key).setScale(this.px).setVisible(false).setFlipX(dir === 1).setDepth(c * 100);
      const foam = this.add.image(x, water, splashTexture(this, 34 * scale, 4 * scale + 2)).setOrigin(0.5, 0.7).setScale(S).setAlpha(0).setDepth(c * 100 + 0.5);
      this.whales.push({
        profile: p, c, water, scale, side, breachTex, up, fluke, img, foam, x, dir, speed: Phaser.Math.FloatBetween(5, 9) * (0.6 + c * 0.6),
        mode: 'under', t0: 0, dur: 1, blown: false, e: 0, view: 'side', bonusTaken: false, rolls: 0, diving: false,
      });
    });
  }

  /** The group comes up to breathe: most of them surface within a couple of seconds. */
  private scheduleWave(delay: number, first = false) {
    this.time.delayedCall(delay, () => {
      if (this.finished) return;
      const wave = this.waves++;
      this.whales.forEach((w, i) => {
        if (w.mode !== 'under') return;
        const scripted = i === 0 && !first && this.scriptMoves.length > 0;
        if (!first && !scripted && Math.random() > 0.85) return; // somebody's still down
        this.time.delayedCall(first && i === 0 ? 0 : Phaser.Math.Between(0, 1800), () => {
          // The very first surfacing of the subject is always a plain one (a fair first chance),
          // and a humpback subject always rolls a few times and flukes on the second wave.
          const mode = first && i === 0 ? 'surface'
            : scripted ? this.scriptMoves.shift()!
            : i === 0 && wave === 1 && w.fluke ? 'dive' : this.pickMode(w);
          this.surface(w, mode);
        });
      });
      // Hunting happens once in a while, partway through.
      if (!this.hunted && this.time.now - this.startedAt > 12_000 && (this.scriptHunt || Math.random() < this.huntOdds())) this.time.delayedCall(2500, () => this.hunt());
      this.scheduleWave(Phaser.Math.Between(7500, 10500));
    });
  }

  private pickMode(w: PhotoWhale): Move {
    const b = w.profile.catalog.behaviors;
    const age = w.profile.birthYear ? GAME_YEAR - w.profile.birthYear : 20;
    const humpback = w.profile.species === 'humpback';
    // Humpbacks travel by porpoising: a few rolling breaths, then usually a fluke-up dive,
    // but sometimes they just roll and slip under (only the dorsal fin to go on).
    const odds: [Move, number][] = [
      ['breach', 0.04 + (b.includes('breacher') ? 0.25 : 0) + (b.includes('boat-showoff') ? 0.2 : 0) + (age <= 6 ? 0.06 : 0)],
      ['spyhop', humpback ? 0.03 : 0.08],
      ['lunge', humpback ? 0.12 : 0],
      ['dive', w.fluke ? 0.35 : 0],
      ['porpoise', w.fluke ? 0.25 : 0],
    ];
    let r = Math.random();
    for (const [m, p] of odds) {
      if (r < p) return m;
      r -= p;
    }
    return 'surface';
  }

  private huntOdds() {
    return { biggs: 0.45, srkw: 0.35, humpback: 0.4, gray: 0, minke: 0.2 }[this.whale.species];
  }

  /** `force` interrupts whatever the whale is doing (the hunt takes priority over breathing). */
  private surface(w: PhotoWhale, move: Move, force = false) {
    if (this.finished || (w.mode !== 'under' && !force)) return;
    if (SHOWS.has(w.mode)) return; // let a show finish
    let mode: Mode = move === 'dive' ? 'porpoise' : move;
    if ((mode === 'fluke' || mode === 'porpoise') && !w.fluke) mode = 'surface';
    w.diving = move === 'dive' && mode === 'porpoise';
    w.rolls = Phaser.Math.Between(2, 3);
    w.mode = mode;
    w.t0 = this.time.now;
    w.dur = { under: 1, surface: Phaser.Math.Between(4800, 5800), quick: 1600, breach: 1900, spyhop: 4200, lunge: 2400, fluke: 4200, porpoise: w.rolls * ROLL_MS }[mode];
    w.blown = false;
    w.bonusTaken = false;
    const upright = mode === 'spyhop' || mode === 'lunge';
    // The fluke is seen from behind, so it never flips (its pattern must read the same every time).
    w.img.setVisible(true).setAngle(0).setFlipX(mode !== 'fluke' && w.dir === 1);
    if (mode === 'fluke') {
      w.img.setTexture(w.fluke!.key).setOrigin(w.fluke!.originX, w.fluke!.originY);
      if (w === this.whales[0] || w.c > 0.5) toast(this, 'Fluke up! Deep dive…', 120);
    } else if (upright) w.img.setTexture(w.up.key).setOrigin(0.5, 0); // centered: the narrow upright texture is mostly body, and this survives flipX
    else if (mode === 'breach') {
      const tex = w.breachTex ?? w.side;
      w.img.setTexture(tex.key).setOrigin(tex.bodyOriginX, tex.bodyOriginY).setCrop();
    }
    else w.img.setTexture(w.side.key).setOrigin(w.side.originX, w.side.originY);

    if (mode === 'breach' || mode === 'lunge') this.bigSplash(w.x, w.water, w.scale, w.c);
    // Only the subject's (or a near whale's) shows get a callout; the rest you just see.
    const near = w === this.whales[0] || w.c > 0.5;
    if (mode === 'breach' && near) toast(this, 'BREACH!', 120);
    if (mode === 'spyhop' && near) toast(this, 'Spy-hop! Someone\'s checking us out.', 120);
    if (mode === 'lunge') this.gullsDive(w.x, w.water, 4);
  }

  update() {
    if (touch.pressed) {
      touch.pressed = false;
      this.snap();
    }
    // Focus confirm: the light comes on while a surfaced whale is inside the brackets.
    const vf = this.viewfinder;
    const inFocus = this.whales.some((w) => w.mode !== 'under' && w.e > 0.2 && Math.abs(w.img.x - vf.x) < 110 && Math.abs(w.img.y - vf.y) < 90);
    this.focusDot?.setAlpha(inFocus ? 1 : 0.15);
    const dt = this.game.loop.delta / 1000;
    for (const w of this.whales) {
      w.x += w.dir * w.speed * dt * (w.mode === 'porpoise' ? 1.8 : 1); // porpoising whales are traveling
      if (w.mode === 'under') {
        w.e = 0;
        continue;
      }
      const t = Math.min(1, (this.time.now - w.t0) / w.dur);
      const facing = w.dir === 1 ? 1 : -1; // +1 = head to the right
      const px = this.px;
      const finH = w.side.finH * px;
      w.view = 'side';

      if (w.mode === 'fluke') {
        // The tail lifts straight up, underside toward us, hangs a moment, then slides under.
        const fl = w.fluke!;
        const k = t < 0.35 ? smooth(t / 0.35) : t < 0.7 ? 1 : 1 - smooth((t - 0.7) / 0.3);
        w.e = k;
        w.view = 'fluke';
        const junction = w.water + (1 - k) * (fl.top * px + 4 * S) - k * fl.hw * 0.25 * px;
        w.img.setPosition(snap(w.x), snap(junction));
        this.cropTo(w.img, fl.h, junction - fl.originY * fl.h * px, w.water, px);
        w.foam.setPosition(snap(w.x), w.water).setAlpha(k > 0.05 ? 1 : 0);
        if (!w.blown && t >= 0.72) {
          w.blown = true; // reuse as "slip-under splash done"
          this.bigSplash(w.x, w.water, w.scale * 0.7, w.c);
        }
      } else if (w.mode === 'surface' || w.mode === 'quick') {
        // Rise → roll along the surface (blow!) → sink.
        const r = w.mode === 'quick' ? 0.3 : 0.24, f = w.mode === 'quick' ? 0.6 : 0.7;
        w.e = t < r ? smooth(t / r) : t < f ? 1 : 1 - smooth((t - f) / (1 - f));
        if (!w.blown && t >= r) {
          w.blown = true;
          this.blow(w.x + facing * 140 * w.scale, w.water, w.scale);
        }
        const bob = t >= r && t < f ? Math.sin((t - r) * 18) * 1.5 : 0;
        // At the peak the back is up far enough to show the whole saddle patch.
        const baseY = w.water + (1 - w.e) * (finH + 8) - w.e * this.backUp(w) * w.scale * S + bob;
        w.img.setPosition(snap(w.x), snap(baseY));
        this.cropTo(w.img, w.side.h, baseY - w.side.originY * w.side.h * px, w.water, px);
        w.foam.setPosition(snap(w.x), w.water).setAlpha(w.e > 0.05 ? Math.min(1, w.e * 1.4) : 0);
      } else if (w.mode === 'porpoise') {
        // A few rolling breaths in a row: head and blow, then the back and the little dorsal fin
        // arch over and slip under. Before a deep dive the last roll arches high: the tail is next.
        const roll = Math.min(w.rolls - 1, Math.floor(t * w.rolls));
        const l = t * w.rolls - roll;
        const last = roll === w.rolls - 1;
        const arch = w.diving && last ? 1 : 0;
        const peak = 0.85 + 0.15 * arch;
        w.e = peak * (l < 0.3 ? smooth(l / 0.3) : l < 0.55 + 0.1 * arch ? 1 : 1 - smooth((l - 0.55 - 0.1 * arch) / (0.45 - 0.1 * arch)));
        if (l < 0.2 && w.blown) w.blown = false; // a new roll, a new breath
        if (!w.blown && l >= 0.25) {
          w.blown = true;
          this.blow(w.x + facing * 140 * w.scale, w.water, w.scale);
          if (arch && (w === this.whales[0] || w.c > 0.5)) toast(this, 'Big arch… here comes the tail!', 120, { minor: true });
        }
        const baseY = w.water + (1 - w.e) * (finH + 8) - w.e * (this.backUp(w) + 6 * arch) * w.scale * S;
        w.img.setPosition(snap(w.x), snap(baseY));
        this.cropTo(w.img, w.side.h, baseY - w.side.originY * w.side.h * px, w.water, px);
        w.foam.setPosition(snap(w.x), w.water).setAlpha(w.e > 0.05 ? Math.min(1, w.e * 1.4) : 0);
      } else if (w.mode === 'breach') {
        // Launch nose-up out of the water, arc over, crash down on the side.
        const lift = Math.sin(Math.PI * t);
        w.e = lift;
        const y = w.water + 30 * w.scale - lift * 150 * w.scale;
        w.img.setPosition(snap(w.x + facing * 70 * w.scale * t), snap(y)).setAngle(-facing * Phaser.Math.Linear(60, -25, t));
        w.foam.setAlpha(0);
        if (t >= 0.85 && !w.blown) {
          w.blown = true; // reuse as "re-entry splash done"
          this.bigSplash(w.x + facing * 70 * w.scale, w.water, w.scale * 1.3, w.c);
          sfx('splash');
          this.cameras.main.shake(180, 0.003);
        }
      } else {
        // Spy-hop (slow, head and eye patch up) or lunge (fast, high, then falls back).
        const rise = w.mode === 'lunge' ? 150 * w.scale : 115 * w.scale;
        const a = w.mode === 'lunge' ? 0.25 : 0.3, hold = w.mode === 'lunge' ? 0.45 : 0.75;
        const k = t < a ? smooth(t / a) : t < hold ? 1 : 1 - smooth((t - hold) / (1 - hold));
        // A spy-hop shows off the eye patch (an orca ID shot); otherwise the fin stays underwater.
        if (w.mode === 'spyhop' && w.profile.features.eye) {
          w.e = k;
          w.view = 'eye';
        } else w.e = 0.15 * k;
        const top = w.water - k * rise;
        w.img.setPosition(snap(w.x), snap(top));
        this.cropTo(w.img, w.up.h, top, w.water, px);
        w.foam.setPosition(snap(w.x), w.water).setAlpha(k > 0.05 ? 1 : 0);
      }

      if (t >= 1) {
        const dive = w.mode === 'porpoise' && w.diving;
        w.mode = 'under';
        w.e = 0;
        w.img.setVisible(false).setAngle(0).setCrop();
        w.foam.setAlpha(0);
        if (dive) this.surface(w, 'fluke'); // straight from the last roll into the fluke-up
      }
    }
    this.updateColin(dt);
    const lead = this.whales[0];
    this.exposure = lead && (lead.mode === 'surface' || lead.mode === 'quick' || lead.mode === 'porpoise') ? lead.e : 0;
  }

  /**
   * How far the top of the back rises above the water at a surfacing (art px). Orcas show the
   * whole saddle patch; a humpback only rolls its dark back and little fin out, never its white belly.
   */
  private backUp(w: PhotoWhale) {
    return w.fluke ? 7 : SURFACED_BACK / 2;
  }

  /** Show only the rows of an image that are above its water line (`texel`: design px per texture px). */
  private cropTo(img: Phaser.GameObjects.Image, texH: number, imgTop: number, water: number, texel = S) {
    const rows = Phaser.Math.Clamp(Math.ceil((water - imgTop) / texel), 0, texH);
    img.setCrop(0, 0, img.frame.width, rows);
  }

  private blow(x: number, water: number, scale: number) {
    const key = splashTexture(this, 4 + 5 * scale, 6 + 10 * scale);
    const p = this.add.image(snap(x), water - 4, key).setOrigin(0.5, 1).setScale(S).setAlpha(0.85).setDepth(4000);
    this.tweens.add({ targets: p, y: p.y - 30 * scale, alpha: 0, scaleY: S * 1.3, duration: 1300, onComplete: () => p.destroy() });
  }

  private bigSplash(x: number, water: number, scale: number, c: number, tint?: number) {
    const key = splashTexture(this, 40 * scale + 6, 14 * scale + 4);
    const s = this.add.image(snap(x), water + 4, key).setOrigin(0.5, 0.85).setScale(S).setDepth(c * 100 + 0.8);
    if (tint !== undefined) s.setTint(tint); // bloody spray
    this.tweens.add({ targets: s, y: s.y - 10 * scale, alpha: 0, delay: 350, duration: 900, onComplete: () => s.destroy() });
  }

  // -------------------------------------------------------------------------
  // Colin (he jumped in at the boat; see BoatScene.colinDive)
  // -------------------------------------------------------------------------

  /** He treads water near the subject, waving, until it comes up right under him. */
  private startColin(gag: ColinGag) {
    const w = this.whales[0];
    const x = Phaser.Math.Clamp(w.x + w.dir * 70, 120, GAME_WIDTH - 120);
    const swim = [colinTexture(this, 'colin-swim-0'), colinTexture(this, 'colin-swim-1')];
    const img = this.add.image(snap(x), w.water, swim[0]).setOrigin(0.5, 12.5 / 14).setScale(S).setDepth(w.c * 100 + 0.7);
    this.colin = { gag, img, state: 'swim', x, peaked: false, gagTaken: false, swimTaken: false };
    let f = 0;
    this.time.addEvent({ delay: 350, loop: true, callback: () => this.colin?.state === 'swim' && img.setTexture(swim[++f % 2]) });
    toast(this, 'Colin is in the water, waving at the boat. Of course he is.', 120, { minor: true });
    this.time.delayedCall(6500, () => this.colinGag());
  }

  /** The subject surfaces under him: a breach (he rides it) or a spy-hop (he takes a bow). */
  private colinGag() {
    const c = this.colin, w = this.whales[0];
    if (!c || this.finished || c.state !== 'swim') return;
    if (SHOWS.has(w.mode)) {
      this.time.delayedCall(400, () => this.colinGag());
      return;
    }
    c.state = 'wait';
    w.x = c.x;
    this.surface(w, c.gag === 'ride' ? 'breach' : 'spyhop', true);
    toast(this, GAG[c.gag].spot, 120, { hold: COLIN_HOLD });
  }

  private updateColin(dt: number) {
    const c = this.colin;
    if (!c) return;
    const w = this.whales[0];
    const mode = c.gag === 'ride' ? 'breach' : 'spyhop';
    if (c.state === 'swim' || c.state === 'wait') {
      c.x += w.dir * w.speed * dt;
      c.img.setPosition(snap(c.x), w.water);
      const t = (this.time.now - w.t0) / w.dur;
      // Aboard as soon as the whale is up out of the water under him.
      if (c.state === 'wait' && w.mode === mode && (c.gag === 'ride' ? t >= 0.12 : w.img.y < w.water - 8)) {
        c.state = 'on';
        c.img.setTexture(colinTexture(this, c.gag === 'ride' ? 'colin-ride' : 'colin-trainer'));
        if (c.gag === 'ride') c.img.setOrigin(RIDE_SEAT.x, RIDE_SEAT.y);
        else c.img.setOrigin(0.5, 1);
      }
      if (c.state !== 'on') return;
    }
    if (c.state !== 'on') return;
    if (w.mode !== mode) return this.colinOff(w);
    const t = (this.time.now - w.t0) / w.dur;
    if (c.gag === 'ride') {
      // His seat is on the back just ahead of the fin; he turns and tilts with the whale.
      const tex = w.breachTex ?? w.side;
      // (Texture px: the whale is painted D times finer than the art pixel.)
      let sx = (tex.originX - tex.bodyOriginX) * tex.w - 0.6 * 33 * w.scale * this.D;
      const sy = (tex.originY - tex.bodyOriginY) * tex.h + this.D;
      if (w.img.flipX) sx = -sx;
      const a = Phaser.Math.DegToRad(w.img.angle);
      const x = w.img.x + (sx * Math.cos(a) - sy * Math.sin(a)) * this.px;
      const y = w.img.y + (sx * Math.sin(a) + sy * Math.cos(a)) * this.px;
      c.img.setPosition(snap(x), snap(y)).setAngle(w.img.angle).setFlipX(w.img.flipX);
      if (!c.peaked && t >= 0.4) {
        c.peaked = true;
        toast(this, GAG.ride.peak, 120, { hold: COLIN_HOLD });
      }
      if (t >= 0.8) this.colinOff(w);
    } else {
      // Standing on the tip of the whale's nose, arms up.
      const nose = this.noseOf(w.up.key);
      const nx = (nose.col - w.up.originX * w.up.w) * this.px * (w.img.flipX ? -1 : 1);
      c.img.setPosition(snap(w.img.x + nx), snap(w.img.y + nose.row * this.px)).setAngle(0).setFlipX(false);
      if (!c.peaked && t >= 0.32) {
        c.peaked = true;
        toast(this, GAG.trainer.peak, 120, { hold: COLIN_HOLD });
      }
      if (t >= 0.78) this.colinOff(w);
    }
  }

  /** The tip of an upright whale's head: the middle of its topmost painted row (texture px). */
  private noseOf(key: string) {
    let nose = this.noses.get(key);
    if (!nose) {
      const src = this.textures.get(key).getSourceImage() as HTMLCanvasElement;
      const data = src.getContext('2d')!.getImageData(0, 0, src.width, src.height).data;
      nose = { col: src.width / 2, row: 0 };
      for (let y = 0; y < src.height; y++) {
        const cols: number[] = [];
        for (let x = 0; x < src.width; x++) if (data[(y * src.width + x) * 4 + 3] > 0) cols.push(x);
        if (cols.length) {
          nose = { col: (cols[0] + cols[cols.length - 1] + 1) / 2, row: y + 1 };
          break;
        }
      }
      this.noses.set(key, nose);
    }
    return nose;
  }
  private noses = new Map<string, { col: number; row: number }>();

  /** Thrown off the breach (a big spinning arc) or a neat little dive off the spy-hop. */
  private colinOff(w: PhotoWhale) {
    const c = this.colin!;
    c.state = 'off';
    const ride = c.gag === 'ride';
    const x0 = c.img.x, y0 = c.img.y, a0 = c.img.angle;
    const dx = w.dir * (ride ? 110 : 40), up = ride ? 110 : 40;
    const arc = { t: 0 };
    toast(this, GAG[c.gag].off, 120, { hold: COLIN_HOLD });
    this.tweens.add({
      targets: arc, t: 1, duration: ride ? 1300 : 700,
      onUpdate: () => {
        const t = arc.t;
        const y = Phaser.Math.Linear(y0, w.water, t) - up * 4 * t * (1 - t);
        c.img.setPosition(snap(x0 + dx * t), snap(y)).setAngle(a0 + w.dir * (ride ? 720 : 160) * t);
      },
      onComplete: () => {
        c.x = x0 + dx;
        c.state = 'swim';
        c.img.setTexture(colinTexture(this, 'colin-swim-0')).setOrigin(0.5, 12.5 / 14).setAngle(0).setFlipX(false);
        this.smallSplash(c.x, w.water);
        this.bigSplash(c.x, w.water, 0.3, w.c);
      },
    });
  }

  // -------------------------------------------------------------------------
  // Hunting: Bigg's chase a seal, Residents chase salmon, humpbacks lunge on bait.
  // -------------------------------------------------------------------------

  private hunt() {
    if (this.finished || this.hunted) return;
    this.hunted = true;
    const hunters = this.whales.filter((w) => w.profile.species === this.whale.species && (w.mode === 'under' || w.mode === 'surface'));
    if (!hunters.length) return;
    const lead = hunters[0];
    const species = this.whale.species;

    if (species === 'humpback' || species === 'minke') {
      this.gullsDive(lead.x + lead.dir * 60, lead.water, 6);
      toast(this, 'Gulls are diving: there\'s bait fish here!', 150);
      this.time.delayedCall(1800, () => this.surface(lead, 'lunge'));
      return;
    }

    if (species === 'biggs') {
      this.biggsHunt(lead, hunters);
      return;
    }

    // Residents: salmon leap ahead of the chasing whales.
    this.huntClue = { kind: 'salmon' };
    toast(this, 'They\'re chasing salmon!', 150);
    for (let k = 0; k < 3; k++) {
      this.time.delayedCall(300 + k * 1300, () => this.salmonLeap(lead.x + lead.dir * (90 + k * 40), lead.water, lead.dir));
    }
    hunters.slice(0, 3).forEach((w, i) => this.time.delayedCall(700 + i * 900, () => this.surface(w, 'quick', true)));
  }

  /** What a Bigg's hunt goes after here: harbor seals anywhere, plus porpoises and sea lions. */
  private pickPrey(): { kind: PreyKind; name: string } {
    const here = new Map<PreyKind, string>();
    for (const n of getLocation(GameState.locationKey)?.wildlife ?? []) {
      const k = wildlifeKind(n);
      if ((k === 'seal' || k === 'sealion' || k === 'porpoise') && !here.has(k)) here.set(k, singular(n));
    }
    if (!here.has('seal')) here.set('seal', 'harbor seal');
    if (!here.has('porpoise')) here.set('porpoise', 'harbor porpoise');
    if (this.preyKind) return { kind: this.preyKind, name: here.get(this.preyKind) ?? { seal: 'harbor seal', sealion: 'Steller sea lion', porpoise: 'harbor porpoise' }[this.preyKind] };
    const weights: Record<PreyKind, number> = { seal: 4, porpoise: 3, sealion: 3 };
    const options = [...here.entries()];
    let r = Math.random() * options.reduce((t, [k]) => t + weights[k], 0);
    for (const [kind, name] of options) {
      if ((r -= weights[kind]) <= 0) return { kind, name };
    }
    return { kind: 'seal', name: here.get('seal')! };
  }

  /**
   * A Bigg's hunt, the way it looks from a boat: the prey bolts, the family chases it with fast,
   * splashy surfacings, tail slaps stun it, and seals and porpoises get launched into the air by
   * a tail strike. Then blood in the water, the family sharing the meal, and gulls for scraps.
   * (Sea lions are too big to toss: they fight back and get rammed.) About 8 seconds.
   */
  private biggsHunt(lead: PhotoWhale, hunters: PhotoWhale[]) {
    const prey = this.pickPrey();
    this.huntClue = { kind: 'mammal', prey: prey.name };
    const dir = lead.dir;
    const c = Phaser.Math.Clamp(lead.c + 0.05, 0, 1);
    const water = snap(waterAt(c));
    const scale = lead.scale;
    let x = Phaser.Math.Clamp(lead.x + dir * 120, 140, GAME_WIDTH - 140);
    const sealion = prey.kind === 'sealion';
    toast(this, {
      seal: `They're hunting! A ${prey.name} is in big trouble…`,
      porpoise: `They're hunting! A ${prey.name} is running for its life…`,
      sealion: `They're going after a ${prey.name}! This could get wild…`,
    }[prey.kind], 150);

    // The chase: the prey breaks the surface in a panic, a bit farther on each time.
    const head = this.critter(prey.kind, prey.name, x, c);
    head.img.setFlipX(dir === 1);
    const bursts = 5;
    for (let k = 0; k < bursts; k++) {
      this.time.delayedCall(200 + k * 600, () => {
        if (!head.img.active) return;
        x = Phaser.Math.Clamp(x + dir * Phaser.Math.Between(35, 60), 80, GAME_WIDTH - 80);
        if (sealion || prey.kind === 'porpoise') {
          // Porpoising: a quick leap clear of the water.
          head.img.setAlpha(0);
          this.leap(prey.kind, x, water, c, dir, sealion ? 30 : 22, 480);
        } else {
          head.img.setPosition(snap(x), water + 2).setAlpha(1);
          this.tweens.add({ targets: head.img, y: water + 2 - 2 * S, yoyo: true, duration: 220 });
        }
        this.smallSplash(x, water);
      });
    }
    // The family closes in behind it with fast, splashy breaths.
    hunters.forEach((w, i) => this.time.delayedCall(500 + i * 350, () => {
      w.x = x - dir * (70 + i * 45);
      this.surface(w, 'quick', true);
    }));
    if (sealion) this.time.delayedCall(2300, () => toast(this, 'The sea lion is fighting back!', 150, { minor: true }));

    // Tail slaps: they stun the prey (and keep the whales safe from bites).
    const slaps = sealion ? [3200, 4100, 5000] : [3200, 4200];
    slaps.forEach((t, i) => this.time.delayedCall(t, () => {
      head.img.setAlpha(0);
      this.tailSlap(x + Phaser.Math.Between(-20, 20), water, scale, c, dir, i > 0);
      if (i === 0) toast(this, 'Tail slap!', 150, { minor: true });
    }));
    // In between, the stunned prey flounders at the surface.
    this.time.delayedCall(slaps[0] + 600, () => head.img.active && head.img.setPosition(snap(x), water + 2).setAlpha(1));

    const finale = slaps[slaps.length - 1] + 1000;
    this.time.delayedCall(finale, () => {
      if (!head.img.active) return;
      this.removeCritter(head);
      if (sealion) {
        // A full-speed ram from below.
        const ram = hunters[0];
        ram.x = x - dir * 30;
        this.surface(ram, 'quick', true);
        this.bigSplash(x, water, scale * 1.4, c);
        this.bloodSpray(x, water, 18);
        this.bloodPool(x, water, c, 22);
        this.cameras.main.shake(200, 0.004);
        toast(this, 'RAM!', 150);
        this.time.delayedCall(700, () => this.kill(x, water, c, hunters, dir, 'sealion'));
      } else {
        const kind = prey.kind as 'seal' | 'porpoise';
        this.launch(kind, x, water, c, scale, dir, () => this.kill(x + dir * 90, water, c, hunters, dir, kind));
      }
    });
  }

  /** The tail rises out of the water and slams down. */
  private tailSlap(x: number, water: number, scale: number, c: number, dir: 1 | -1, bloody: boolean) {
    const tail = orcaTailTexture(this, scale);
    const img = this.add.image(snap(x), water, tail.key).setOrigin(tail.originX, tail.originY).setScale(S).setDepth(c * 100 + 0.6);
    const texH = tail.h;
    const place = (k: number, tilt: number) => {
      const y = snap(water + (1 - k) * texH * S);
      img.setPosition(snap(x), y).setAngle(tilt);
      this.cropTo(img, texH, y - tail.originY * texH * S, water);
    };
    place(0, 0);
    this.moment = { img, label: 'TAIL SLAP SHOT! 📸', caption: 'A Bigg\'s tail slap, mid-hunt', points: 60, taken: false };
    const rise = { k: 0 };
    this.tweens.add({
      targets: rise, k: 1, duration: 380, ease: 'Quad.easeOut', onUpdate: () => place(rise.k, 0),
      onComplete: () => this.tweens.add({
        targets: rise, k: 0, duration: 170, delay: 160, ease: 'Quad.easeIn', onUpdate: () => place(rise.k, dir * 30 * (1 - rise.k)),
        onComplete: () => {
          img.destroy();
          this.bigSplash(x, water, scale * 1.2, c);
          if (bloody) {
            this.bloodSpray(x, water, 14);
            this.bloodPool(x, water, c, 16);
          }
          this.cameras.main.shake(150, 0.003);
        },
      }),
    });
  }

  /** A tail strike from below sends the prey flying, spinning, very high, then it splashes down. */
  private launch(kind: 'seal' | 'porpoise', x: number, water: number, c: number, scale: number, dir: 1 | -1, done: () => void) {
    // The tail comes up right under it…
    const tail = orcaTailTexture(this, scale);
    const t = this.add.image(snap(x), water, tail.key).setOrigin(tail.originX, tail.originY).setScale(S).setDepth(c * 100 + 0.6);
    const flick = { k: 0 };
    const placeTail = () => {
      const y = snap(water + (1 - flick.k) * tail.h * S);
      t.setPosition(snap(x), y);
      this.cropTo(t, tail.h, y - tail.originY * tail.h * S, water);
    };
    placeTail();
    this.tweens.add({ targets: flick, k: 1, duration: 260, ease: 'Quad.easeOut', yoyo: true, hold: 120, onUpdate: placeTail, onComplete: () => t.destroy() });
    this.bigSplash(x, water, scale * 1.3, c);
    this.bloodSpray(x, water, 12);
    this.bloodPool(x, water, c, 16);
    this.cameras.main.shake(200, 0.005);

    // …and up it goes: from the water nearly to the top of the frame.
    const [key] = wildlifeTextures(this, `${kind}-air`);
    const body = this.add.image(snap(x), water, key).setScale(S).setDepth(4700).setFlipX(dir === 1);
    this.critters.push({ kind, name: kind === 'seal' ? 'harbor seal' : 'harbor porpoise', img: body });
    this.moment = { img: body, label: kind === 'seal' ? 'SEAL LAUNCH! 📸 Nobody will believe this.' : 'PORPOISE LAUNCH! 📸 Unreal.', caption: kind === 'seal' ? 'A harbor seal, launched by orcas' : 'A harbor porpoise, airborne', points: 100, taken: false };
    toast(this, kind === 'seal' ? 'WHOA! They launched the seal!' : 'WHOA! The porpoise is airborne!', 150);
    const height = water - 45;
    const fly = { t: 0 };
    this.tweens.add({
      targets: fly, t: 1, duration: 1900, delay: 120,
      onUpdate: () => {
        const u = fly.t;
        body.setPosition(snap(x + dir * 90 * u), snap(water - height * 4 * u * (1 - u))).setAngle(dir * 900 * u);
      },
      onComplete: () => {
        this.critters = this.critters.filter((cr) => cr.img !== body);
        body.destroy();
        this.bigSplash(x + dir * 90, water, scale * 1.2, c);
        this.bloodSpray(x + dir * 90, water, 16);
        done();
      },
    });
  }

  /** The end: a slick of blood spreading, the family sharing the meal, gulls coming in for scraps. */
  private kill(x: number, water: number, c: number, hunters: PhotoWhale[], dir: 1 | -1, prey: keyof typeof HUNT_ENDINGS) {
    this.moment = null;
    for (let k = 0; k < 6; k++) {
      this.time.delayedCall(k * 350, () => this.bloodPool(x + Phaser.Math.Between(-70, 70), water + Phaser.Math.Between(-2, 8), c, Phaser.Math.Between(14, 26)));
    }
    hunters.forEach((w, i) => this.time.delayedCall(500 + i * 400, () => {
      w.x = x + dir * Phaser.Math.Between(-60, 40);
      this.surface(w, 'quick', true);
    }));
    this.time.delayedCall(900, () => this.gullsDive(x, water, 6));
    toast(this, HUNT_ENDINGS[prey], 150, { minor: true });
    GameState.log.push('Watched a Bigg\'s hunt');
  }

  /** A leap clear of the water (a porpoising porpoise or sea lion). */
  private leap(kind: PreyKind, x: number, water: number, c: number, dir: 1 | -1, height: number, ms: number) {
    const [key] = wildlifeTextures(this, `${kind}-air`);
    // A Steller sea lion is almost half an orca's length: draw it at double size.
    const img = this.add.image(snap(x), water, key).setScale(kind === 'sealion' ? S * 2 : S).setDepth(c * 100 + 0.3).setFlipX(dir === 1);
    const arc = { t: 0 };
    this.tweens.add({
      targets: arc, t: 1, duration: ms,
      onUpdate: () => img.setPosition(snap(x + dir * 40 * arc.t), snap(water + 4 - height * 4 * arc.t * (1 - arc.t))).setAngle(dir * Phaser.Math.Linear(-25, 25, arc.t)),
      onComplete: () => {
        img.destroy();
        this.smallSplash(x + dir * 40, water);
      },
    });
  }

  /** Red droplets thrown up from a strike. */
  private bloodSpray(x: number, water: number, n: number) {
    for (let i = 0; i < n; i++) {
      const d = this.add.rectangle(snap(x + Phaser.Math.Between(-20, 20)), water, S * Phaser.Math.Between(1, 2), S * Phaser.Math.Between(1, 2), Phaser.Utils.Array.GetRandom([0x7a121b, 0xa11d26, 0xc23a3a])).setDepth(4650);
      const vx = Phaser.Math.Between(-70, 70), up = Phaser.Math.Between(30, 90);
      const arc = { t: 0 };
      this.tweens.add({
        targets: arc, t: 1, duration: Phaser.Math.Between(500, 800),
        onUpdate: () => d.setPosition(snap(x + vx * arc.t), snap(water - up * 4 * arc.t * (1 - arc.t))),
        onComplete: () => d.destroy(),
      });
    }
  }

  /** A patch of blood on the water that lingers, then slowly fades. */
  private bloodPool(x: number, water: number, c: number, rx: number) {
    const key = bloodTexture(this, rx, Math.max(2, rx * 0.22), Phaser.Math.Between(1, 6));
    const img = this.add.image(snap(x), snap(water + 2), key).setOrigin(0.5).setScale(S).setDepth(c * 100 + 0.15).setAlpha(0);
    this.tweens.add({ targets: img, alpha: 0.9, duration: 400 });
    this.tweens.add({ targets: img, alpha: 0, delay: 12000, duration: 4000, onComplete: () => img.destroy() });
  }

  private salmonLeap(x: number, water: number, dir: 1 | -1) {
    const [key] = wildlifeTextures(this, 'salmon');
    const fish = this.add.image(x, water, key).setScale(S).setFlipX(dir === 1).setDepth(4500);
    const crit: Critter = { kind: 'salmon', name: 'salmon', img: fish };
    this.critters.push(crit);
    this.smallSplash(x, water);
    this.tweens.addCounter({
      from: 0, to: 1, duration: 750,
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
        fish.setPosition(snap(x + dir * 50 * t), snap(water - Math.sin(Math.PI * t) * 46)).setAngle(dir * (-50 + 100 * t));
      },
      onComplete: () => {
        this.smallSplash(fish.x, water);
        this.removeCritter(crit);
      },
    });
  }

  private smallSplash(x: number, y: number) {
    const s = this.add.image(snap(x), y + 2, splashTexture(this, 7, 3)).setOrigin(0.5, 0.8).setScale(S).setDepth(4600);
    this.tweens.add({ targets: s, alpha: 0, y: s.y - 4, duration: 600, onComplete: () => s.destroy() });
  }

  // -------------------------------------------------------------------------
  // Wildlife
  // -------------------------------------------------------------------------

  private startWildlife() {
    const names = new Map<WildlifeKind, string>([['gull', 'gull']]);
    for (const n of getLocation(GameState.locationKey)?.wildlife ?? []) {
      const k = wildlifeKind(n);
      if (k && !names.has(k)) names.set(k, singular(n));
    }
    const loop = (min: number, max: number, fn: () => void) => {
      const go = () => this.time.delayedCall(Phaser.Math.Between(min, max), () => {
        if (this.finished) return;
        fn();
        go();
      });
      go();
    };
    loop(2500, 6000, () => this.flyBy('gull', 'gull'));
    // Bald eagles: regulars where the location lists them, an occasional treat anywhere else
    // (they nest all over the San Juans). The first one comes early, while there are shots to spare.
    if (names.has('eagle')) {
      this.time.delayedCall(Phaser.Math.Between(1500, 4000), () => !this.finished && this.flyBy('eagle', names.get('eagle')!));
      this.time.delayedCall(4000, () => loop(7000, 12000, () => this.flyBy('eagle', names.get('eagle')!)));
    } else if (Math.random() < 0.4) {
      this.time.delayedCall(Phaser.Math.Between(2000, 6000), () => !this.finished && this.flyBy('eagle', 'bald eagle'));
    }
    for (const k of ['seal', 'sealion'] as const) {
      if (names.has(k)) loop(5000, 11000, () => this.popUp(k, names.get(k)!));
    }
    if (names.has('porpoise')) loop(9000, 15000, () => this.porpoises(names.get('porpoise')!));
    for (const k of ['murre', 'puffin'] as const) {
      if (!names.has(k)) continue;
      for (let i = 0; i < Phaser.Math.Between(2, 4); i++) this.floater(k, names.get(k)!);
    }
  }

  private critter(kind: WildlifeKind, name: string, x: number, c: number) {
    const [key] = wildlifeTextures(this, kind);
    const img = this.add.image(snap(x), snap(waterAt(c)) + 2, key).setOrigin(0.5, 1).setScale(S).setAlpha(0).setDepth(c * 100 + 0.2);
    const crit = { kind, name, img };
    this.critters.push(crit);
    return crit;
  }

  private removeCritter(c: Critter) {
    this.critters = this.critters.filter((x) => x !== c);
    this.tweens.killTweensOf(c.img);
    c.img.destroy();
  }

  private flyBy(kind: 'gull' | 'eagle', name: string) {
    const frames = wildlifeTextures(this, kind);
    const ltr = Math.random() < 0.5;
    const y = kind === 'eagle' ? Phaser.Math.Between(50, 120) : Phaser.Math.Between(50, HORIZON + 30);
    const img = this.add.image(ltr ? -30 : GAME_WIDTH + 30, y, frames[0]).setScale(S).setFlipX(ltr).setDepth(4800);
    const crit: Critter = { kind, name, img };
    this.critters.push(crit);
    let f = 0;
    const flap = this.time.addEvent({ delay: kind === 'eagle' ? 250 : 200, loop: true, callback: () => img.active && img.setTexture(frames[++f % frames.length]) });
    // Gulls drift by; the eagle streaks across 3x as fast, so it's a hard (and well-paid) shot.
    const gullSpeed = Phaser.Math.Between(55, 95);
    const speed = kind === 'eagle' ? gullSpeed * EAGLE_SPEEDUP : gullSpeed;
    this.tweens.add({
      targets: img, x: ltr ? GAME_WIDTH + 30 : -30, y: y + Phaser.Math.Between(-30, 30),
      duration: ((GAME_WIDTH + 60) / speed) * 1000,
      onComplete: () => {
        flap.remove();
        this.removeCritter(crit);
      },
    });
  }

  /** A seal or sea lion head pops up, looks around, and sinks again. */
  private popUp(kind: 'seal' | 'sealion', name: string) {
    const crit = this.critter(kind, name, Phaser.Math.Between(80, GAME_WIDTH - 80), Phaser.Math.FloatBetween(0.1, 0.9));
    crit.img.setFlipX(Math.random() < 0.5);
    const y = crit.img.y;
    crit.img.y = y + 8;
    this.tweens.add({ targets: crit.img, alpha: 1, y, duration: 500 });
    this.tweens.add({ targets: crit.img, y: y - S, yoyo: true, repeat: 3, duration: 700, delay: 500 });
    this.time.delayedCall(Phaser.Math.Between(3500, 6000), () => {
      if (!crit.img.active) return;
      this.tweens.add({ targets: crit.img, alpha: 0, y: y + 8, duration: 500, onComplete: () => crit.img.active && this.removeCritter(crit) });
    });
  }

  /** Two or three porpoises roll through fast ("puff" sound not included). */
  private porpoises(name: string) {
    const c = Phaser.Math.FloatBetween(0.1, 0.8);
    const ltr = Math.random() < 0.5;
    const n = Phaser.Math.Between(2, 3);
    for (let i = 0; i < n; i++) {
      const x0 = (ltr ? 60 : GAME_WIDTH - 60) + (ltr ? -i * 30 : i * 30);
      for (let roll = 0; roll < 4; roll++) {
        this.time.delayedCall(i * 250 + roll * 1100, () => {
          if (this.finished) return;
          const crit = this.critter('porpoise', name, x0 + (ltr ? 1 : -1) * roll * 170, c + i * 0.03);
          crit.img.setFlipX(ltr);
          const y = crit.img.y;
          crit.img.y = y + 10;
          this.tweens.add({
            targets: crit.img, alpha: 1, y, x: crit.img.x + (ltr ? 30 : -30), duration: 350, yoyo: true, hold: 150,
            onComplete: () => crit.img.active && this.removeCritter(crit),
          });
        });
      }
    }
  }

  /** Seabirds sitting on the water; they dive now and then and come up somewhere else. */
  private floater(kind: 'murre' | 'puffin', name: string) {
    const crit = this.critter(kind, name, Phaser.Math.Between(60, GAME_WIDTH - 60), Phaser.Math.FloatBetween(0.05, 0.95));
    crit.img.setAlpha(1).setFlipX(Math.random() < 0.5);
    this.tweens.add({ targets: crit.img, y: crit.img.y - S, yoyo: true, repeat: -1, duration: 900 + Math.random() * 400 });
    const dive = () => this.time.delayedCall(Phaser.Math.Between(6000, 14000), () => {
      if (this.finished || !crit.img.active) return;
      crit.img.setVisible(false);
      this.smallSplash(crit.img.x, crit.img.y);
      this.time.delayedCall(Phaser.Math.Between(2000, 5000), () => {
        if (!crit.img.active) return;
        const c = Phaser.Math.FloatBetween(0.05, 0.95);
        crit.img.setPosition(snap(crit.img.x + Phaser.Math.Between(-120, 120)), snap(waterAt(c)) + 2).setDepth(c * 100 + 0.2).setVisible(true);
        dive();
      });
    });
    dive();
  }

  private gullsDive(x: number, water: number, n: number) {
    const frames = wildlifeTextures(this, 'gull');
    for (let i = 0; i < n; i++) {
      const g = this.add.image(x + Phaser.Math.Between(-80, 80), Phaser.Math.Between(60, 160), frames[i % 2]).setScale(S).setDepth(4800).setFlipX(Math.random() < 0.5);
      const crit: Critter = { kind: 'gull', name: 'gull', img: g };
      this.critters.push(crit);
      this.tweens.add({
        targets: g, x: x + Phaser.Math.Between(-50, 50), y: water - 6, duration: 900, delay: i * 350, ease: 'Quad.easeIn',
        onComplete: () => {
          this.smallSplash(g.x, water);
          this.tweens.add({ targets: g, y: Phaser.Math.Between(40, 140), x: g.x + Phaser.Math.Between(-200, 200), duration: 1800, onComplete: () => this.removeCritter(crit) });
        },
      });
    }
  }

  // -------------------------------------------------------------------------
  // Shooting
  // -------------------------------------------------------------------------

  private snap() {
    if (this.finished || this.shotsLeft <= 0) return;
    this.shotsLeft--;
    sfx('shutter');
    const vx = this.viewfinder.x, vy = this.viewfinder.y;
    // The frame as it is right now, before the flash.
    const photo: TakenPhoto = { key: this.capture(vx, vy), whales: [] };
    this.photos.push(photo);
    this.cameras.main.flash(120, 255, 255, 255);
    let refund = false;

    let bestQ = 0;
    let bestView: IdView = 'side';
    let bestName = '';
    /** The best-seen whale (as a keepsake, not for ID: a humpback's back counts). */
    let look = 0, lookName = '';
    let behavior: string | null = null;
    /** What would make this photo a keepsake, the best reason wins. */
    const keep = (caption: string, score: number) => {
      if (score > (photo.highlight?.score ?? 0)) photo.highlight = { caption, score };
    };
    for (const w of this.whales) {
      if (w.mode === 'under') continue;
      const finH = w.side.finH * this.px;
      // Aim point: the middle of the fin for a normal surfacing, the eye patch for a spy-hop,
      // the middle of the flukes, or the body for the rest.
      const ax = w.mode === 'breach' || w.mode === 'spyhop' || w.mode === 'lunge' || w.mode === 'fluke' ? w.img.x : w.x;
      const ay = w.mode === 'breach' ? w.img.y
        : w.mode === 'spyhop' ? w.img.y + 60 * w.scale
        : w.mode === 'lunge' ? w.img.y + 20 * w.scale
        : w.mode === 'fluke' ? w.img.y - w.fluke!.hw * 0.3 * this.px
        : w.img.y - finH * 0.4;
      const fx = (vx - ax) / 150, fy = (vy - ay) / 130;
      const centered = Phaser.Math.Clamp(1 - (Math.abs(fx) + Math.abs(fy)), 0, 1);
      const near = Phaser.Math.Clamp((w.scale - 0.3) / 0.42, 0, 1);
      const closeness = 0.55 + 0.45 * near;
      const blur = w.mode === 'breach' ? 0.7 : 1;
      const finOnly = w.view === 'side' && w.profile.features.fluke ? HUMPBACK_FIN_ID : 1;
      const q = Math.pow(w.e, 1.5) * centered * closeness * blur * finOnly;
      const id = w.profile.id;
      // What the photo will look like in the ID guide: the same timing, aim and distance.
      const shot: PhotoShot = { e: w.e, fx, fy, res: 0.4 + 0.6 * near, blur: w.mode === 'breach' };
      if (q > (this.best.get(id)?.q ?? 0)) this.best.set(id, { q, view: w.view, shot });
      if (q > bestQ) [bestQ, bestView, bestName] = [q, w.view, whaleName(w.profile)];
      const seen = Math.pow(w.e, 1.5) * centered * closeness;
      if (seen > look) [look, lookName] = [seen, whaleName(w.profile)];
      // In the frame (and up out of the water): it's in this photo.
      const inX = (ax - (vx - PHOTO_W / 2)) / PHOTO_W, inY = (ay - (vy - PHOTO_H / 2)) / PHOTO_H;
      if (w.e > 0.05 && inX > -0.05 && inX < 1.05 && inY > -0.05 && inY < 1.05) {
        photo.whales.push({ id, q, view: w.view, cls: whaleClass(w.profile), x: Phaser.Math.Clamp(inX, 0, 1), y: Phaser.Math.Clamp(inY, 0, 1) });
      }
      if (centered > 0.35 && !w.bonusTaken && (w.mode === 'breach' || w.mode === 'spyhop' || w.mode === 'lunge')) {
        w.bonusTaken = true;
        const floyd = w.mode === 'breach' && !!w.breachTex;
        behavior = floyd ? Phaser.Utils.Array.GetRandom(FLOYD_LINES) : { breach: 'BREACH SHOT! 📸', spyhop: 'Spy-hop shot!', lunge: 'Lunge shot!' }[w.mode];
        keep(floyd ? `${whaleName(w.profile)}'s very revealing breach` : `${whaleName(w.profile)} ${{ breach: 'breaching', spyhop: 'spy-hopping', lunge: 'lunge-feeding' }[w.mode]}`, 80 + centered * 10);
        GameState.score += floyd ? 90 : 60;
        GameState.addHappiness(3);
        GameState.log.push(floyd ? `Photographed ${w.profile.nickname ?? w.profile.id}'s very revealing breach` : `Photographed a ${w.mode} (${w.profile.id})`);
      }
    }

    // A hunt moment in the frame: the tail slap or the launch.
    const m = this.moment;
    if (m && !m.taken && m.img.active && m.img.visible) {
      const b = m.img.getBounds();
      if (Math.abs(b.centerX - vx) < 120 && Math.abs(b.centerY - vy) < 100) {
        m.taken = true;
        behavior = m.label;
        keep(m.caption, 90);
        GameState.score += m.points;
        GameState.addHappiness(4);
        GameState.log.push(`Photographed a Bigg's hunt: ${m.label.split('!')[0].toLowerCase()}`);
      }
    }

    // Colin in the frame: the big one is him on the whale.
    const col = this.colin;
    if (col && col.img.visible) {
      const b = col.img.getBounds();
      if (Math.abs(b.centerX - vx) < 110 && Math.abs(b.centerY - vy) < 80) {
        if ((col.state === 'on' || col.state === 'off') && !col.gagTaken) {
          col.gagTaken = true;
          refund = true;
          behavior = GAG[col.gag].photo;
          keep(GAG[col.gag].log.replace(/^Photographed /, ''), 100);
          GameState.score += GAG_POINTS;
          GameState.addHappiness(5);
          GameState.log.push(GAG[col.gag].log);
        } else if (col.state === 'swim' && !col.swimTaken && !behavior) {
          col.swimTaken = true;
          refund = true;
          behavior = SWIM_PHOTO.label;
          keep('Colin, waving from the water', 65);
          GameState.score += SWIM_PHOTO.points;
          GameState.log.push('Photographed Colin in the water');
        } else if (col.state === 'swim' && col.swimTaken && !behavior) {
          behavior = COLIN_AGAIN;
        }
      }
    }

    // Wildlife in the frame.
    const inFrame = this.critters.filter((c) => c.img.active && c.img.visible && c.img.alpha > 0.5 && Math.abs(c.img.x - vx) < 110 && Math.abs(c.img.y - vy) < 80);
    const fresh = inFrame.find((c) => !this.photographed.has(c.kind));
    const eagle = fresh?.kind === 'eagle';
    if (fresh) {
      this.photographed.add(fresh.kind);
      // A good one (well framed) earns the shot back.
      if (Math.abs(fresh.img.x - vx) < REFUND_DX && Math.abs(fresh.img.y - vy) < REFUND_DY) refund = true;
      GameState.score += eagle ? EAGLE_POINTS : WILDLIFE_POINTS;
      if (eagle) GameState.addHappiness(2);
      GameState.log.push(`Photographed a ${fresh.name}`);
    }

    if (fresh) keep(eagle ? 'A bald eagle! 🦅' : `A ${fresh.name}`, eagle ? 60 : 35);
    if (bestQ > 0.7) keep(`${bestName}: a textbook ID shot`, 45 + bestQ * 10);
    else if (look > 0.3) keep(lookName, 15 + look * 25);
    const great = { side: 'Great ID shot!', eye: 'Great eye patch shot!', fluke: 'FLUKE SHOT! 📸 Perfect for ID.' }[bestView];
    const msg = (bestQ > 0.7 && bestView !== 'side' ? great : behavior)
      ?? (bestQ > 0.7 ? great : bestQ > 0.35 ? 'Okay shot…' : bestQ > 0.05 ? 'Too far, or mostly splash.'
        : eagle ? `BALD EAGLE! 🦅 +${EAGLE_POINTS}` : fresh ? `Nice ${fresh.name}!` : inFrame.length ? `Another ${inFrame[0].name}.` : 'Just water. 🌊');
    if (refund) {
      this.shotsLeft++;
      GameState.log.push('Earned a shot back');
    }
    this.updateShots();
    const colinShot = [GAG.ride.photo, GAG.trainer.photo, SWIM_PHOTO.label, COLIN_AGAIN].includes(msg);
    toast(this, refund ? `${msg} +1 📸` : msg, 90, colinShot ? { hold: COLIN_HOLD } : {});
    // A good whale shot with an eagle in it too: still say so.
    if (eagle && (behavior || bestQ > 0.05)) toast(this, `BALD EAGLE! 🦅 +${EAGLE_POINTS}`, 90);
    if (this.shotsLeft <= 0) this.time.delayedCall(800, () => this.finish());
  }

  /**
   * The photo itself: everything under the viewfinder (whales, wildlife, splashes, sky and sea,
   * but not the viewfinder, the HUD or messages) drawn into a texture `shot-<n>`. It's saved
   * as sharp as the Identify scene will show it (BIG_PHOTO_W wide, one texel per screen pixel).
   */
  private capture(vx: number, vy: number): string {
    const key = `shot-${this.roll}-${this.photos.length}`;
    if (this.textures.exists(key)) this.textures.remove(key);
    const R = Math.min(4, designZoom(this) * (BIG_PHOTO_W / PHOTO_W));
    const dt = this.textures.addDynamicTexture(key, Math.round(PHOTO_W * R), Math.round(PHOTO_H * R))!;
    dt.camera.setZoom(R).centerOn(vx, vy);
    // Back to front, the way the scene draws them (a stable sort keeps the add order for ties).
    const list = (this.children.list as (Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Depth & Phaser.GameObjects.Components.Visible & Phaser.GameObjects.Components.AlphaSingle)[])
      .filter((o) => o.depth < 5000 && o.visible && o.alpha > 0)
      .sort((a, b) => a.depth - b.depth);
    dt.draw(list);
    dt.render();
    return key;
  }

  private updateShots() {
    this.shotsText.setText(`[${this.shotsLeft}]`);
  }

  /**
   * Dress the screen as a camera's viewfinder: a dark frame, the settings strip along the bottom
   * (mode, shutter speed, aperture, exposure meter, ISO, focal length, white balance, battery,
   * frames left) and a few status icons up top. All for looks; nothing here can be changed.
   */
  private cameraHud() {
    const W = GAME_WIDTH, H = GAME_HEIGHT;
    const LCD = '#a8f0a0', DIM = '#5f8f5c';
    const font = (size: number, color = LCD) => ({ fontFamily: TEXT.small.fontFamily, fontSize: textPx(size), color });

    // The frame: a thin black border, like looking through the eyepiece.
    const frame = this.add.graphics().setDepth(5400);
    frame.fillStyle(0x000000, 0.9).fillRect(0, 0, W, 6).fillRect(0, H - 6, W, 6).fillRect(0, 0, 6, H).fillRect(W - 6, 0, 6, H);
    // Faint frame lines (the viewfinder's composition grid).
    frame.lineStyle(1, 0xffffff, 0.12);
    for (const f of [1 / 3, 2 / 3]) frame.lineBetween(W * f, 6, W * f, H - 34).lineBetween(6, H * f, W - 6, H * f);

    // Status icons, top right.
    // A drawn battery icon (three bars, full), then the text icons to its left.
    // On phones the goal line is wider (bigger text), so the icons drop to the second row.
    const phone = hint('d', 'm') === 'm';
    const bat = this.add.graphics().setDepth(6000);
    const bx = W - 18 - 26, by = phone ? 41 : 15;
    bat.lineStyle(2, 0xa8f0a0, 1).strokeRect(bx, by, 22, 11);
    bat.fillStyle(0xa8f0a0, 1).fillRect(bx + 22, by + 3, 3, 5);
    for (let i = 0; i < 3; i++) bat.fillRect(bx + 3 + i * 6, by + 3, 4, 5);
    this.add.text(bx - 14, by - 1, 'RAW   AF-C   IS ON', font(10)).setOrigin(1, 0).setDepth(6000);

    // The settings strip. On phones the shutter button sits in the bottom-right corner, so the
    // strip stops short of it.
    const right = W - (phone ? 120 : 10);
    const barH = 30, y = H - barH / 2 - 4;
    this.add.rectangle(6, H - barH - 6, right - 6, barH + 2, 0x000000, 0.82).setOrigin(0).setDepth(5500);
    const items: Phaser.GameObjects.GameObject[] = [];
    let x = 18;
    const put = (text: string, size = 12, color = LCD, gap = 22) => {
      const t = this.add.text(x, y, text, font(size, color)).setOrigin(0, 0.5).setDepth(5600);
      items.push(t);
      x += t.width + gap;
      return t;
    };
    put('M', 13);
    put('1/2000', 13);
    put('F5.6', 13);
    // Exposure meter: -2 . . 1 . . 0 . . 1 . . 2, with a needle that drifts as the light changes.
    const scale = put('-2..1..0..1..+2', 8, DIM, 22);
    const mid = scale.x + scale.width / 2;
    this.meterTick = this.add.rectangle(mid, y + 9, 3, 5, 0xa8f0a0).setDepth(5600);
    this.tweens.add({ targets: this.meterTick, x: { from: mid - 9, to: mid + 6 }, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    put('ISO 800', 12);
    put('400mm', 12);
    put('AWB', 12, LCD, 18);
    this.focusDot = put('●', 12, LCD, 18).setAlpha(0.15);
    this.shotsText = put('[00]', 13, '#ffffff', 0);
    // Phones draw text bigger: if the strip runs past its bar, drop the least useful readouts.
    if (x > right) {
      const drop = new Set(items.slice(-4, -2)); // AWB and the focal length
      let nx = 18;
      for (const o of items as Phaser.GameObjects.Text[]) {
        if (drop.has(o)) { o.setVisible(false); continue; }
        const dx = nx - o.x;
        o.setX(nx);
        if (o === scale) this.meterTick.x += dx;
        nx += o.width + 14;
      }
    }
  }

  private finish() {
    if (this.finished) return;
    this.finished = true;
    toast(this, 'Good Job! Now let\'s check the photos!', 200);
    // The encounter's two best keepsakes go in the trip report (not two of the same thing).
    const picked = new Set<string>();
    for (const p of [...this.photos].sort((a, b) => (b.highlight?.score ?? 0) - (a.highlight?.score ?? 0))) {
      if (!p.highlight || picked.has(p.highlight.caption) || picked.size >= 2) continue;
      picked.add(p.highlight.caption);
      GameState.keepHighlight({ key: p.key, ...p.highlight });
    }
    // The whole roll goes to the ID guide, with the encounter's whale (its family is the answer).
    // If no photo shows a whale, the guide falls back to a far, half-sunk fin from the burst.
    const best = this.best.get(this.whale.id) ?? { q: 0.1, view: (this.whale.features.fluke ? 'fluke' : 'side') as IdView, shot: shotFromQuality(0.1) };
    const data = { whaleId: this.whale.id, photos: this.photos, hunt: this.huntClue, quality: best.q, view: best.view, shot: best.shot };
    this.time.delayedCall(1500, () => this.scene.start(SCENES.Identify, data));
  }
}
