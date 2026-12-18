import Phaser from 'phaser';
import { ART_SCALE, CHAR_H, SCENES, TILE, WORLD_VIEW_HEIGHT } from '../config';
import { designZoom } from '../ui/fit';
import { SOLID_TILES, GUEST_COUNT } from '../art/pixelArt';
import { BOAT_LAYOUT, SPOTS, findTiles, layoutToTileData } from '../data/boatLayout';
import { routePosition } from '../data/geo';
import { QUESTIONS, type PassengerQuestion } from '../data/questions';
import { PUNS, SAM_COMEBACKS } from '../data/puns';
import { SPECIES_LABEL, getWhale, whalesBySpecies, type Species, type WhaleProfile } from '../data/whales';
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

const MS_PER_GAME_MINUTE = 500; // 240-min trip ≈ 2 real minutes. Tune for fun!
const CRUISE_SPEED = 60 * K; // sea scroll px/sec
const IDLE_SPEED = 6 * K;
const WALK_SPEED = 75 * K;

interface Interactable {
  label: string;
  x: number;
  y: number;
  /** If set, the player must HOLD the interact key this long (ms). */
  holdMs?: number;
  action: () => void;
}

interface Guest {
  sprite: Phaser.GameObjects.Sprite;
  question?: PassengerQuestion;
  bubble?: Phaser.GameObjects.Image;
}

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
  /** True while the Photo/ID overlay (not the chart) has the Boat paused. */
  private cameraOpen = false;
  /** Latched key presses (event-driven so even very quick taps register). */
  private pressed = { interact: false, cancel: false };

  private boatW = 0;
  private boatH = 0;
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
    this.seaSpeed = CRUISE_SPEED;
    this.seaOffset = 0;

    const data = layoutToTileData();
    this.boatW = data[0].length * TILE;
    this.boatH = data.length * TILE;

    // Sea (huge, behind everything) + hull
    this.sea = this.add.tileSprite(-1200, -900, this.boatW + 2400, this.boatH + 1800, 'sea').setOrigin(0).setDepth(-100);
    const hull = this.add.graphics().setDepth(-10);
    hull.fillStyle(0xf4f6f7, 1).fillRoundedRect(TILE * 2 - 4 * K, -4 * K, this.boatW - TILE * 4 + 8 * K, this.boatH + 8 * K, 10 * K);
    hull.fillStyle(0x1d4e7a, 1).fillRect(TILE * 2 - 4 * K, this.boatH + K, this.boatW - TILE * 4 + 8 * K, 3 * K);
    this.time.addEvent({ delay: 90, loop: true, callback: () => this.spawnWake() });

    // Tilemap from the ASCII layout
    const map = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
    const tileset = map.addTilesetImage('tiles', 'tiles', TILE, TILE, 0, 0)!;
    const layer = map.createLayer(0, tileset, 0, 0) as Phaser.Tilemaps.TilemapLayer;
    layer.setCollision(SOLID_TILES);
    layer.setDepth(-5);
    this.walkable = [...findTiles('.'), ...findTiles('c')];

    // Props
    this.add.image(tileX(SPOTS.binoculars.x), tileY(SPOTS.binoculars.y), 'binoculars').setOrigin(0.5, 1).setDepth(tileY(SPOTS.binoculars.y));
    this.add.image(tileX(SPOTS.toilet.x), tileY(SPOTS.toilet.y) - 2 * K, 'toilet').setOrigin(0.5, 1).setDepth(tileY(SPOTS.toilet.y));

    // Characters
    this.captain = this.add.sprite(tileX(SPOTS.captain.x), tileY(SPOTS.captain.y), 'captain', 'side0').setOrigin(0.5, 1);
    this.captain.setDepth(this.captain.y);
    this.spawnGuests();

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
    const onResize = () => cam.setZoom(this.binoculars ? this.binoZoom() : this.worldZoom());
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
    this.input.keyboard!.on('keydown-ESC', () => (this.pressed.cancel = true));
    this.input.keyboard!.on('keydown-M', () => this.openChart());

    // UI overlay
    this.scene.launch(SCENES.UI);
    this.ui = this.scene.get(SCENES.UI) as UIScene;

    // Clocks
    this.time.addEvent({ delay: MS_PER_GAME_MINUTE, loop: true, callback: () => this.tickMinute() });
    this.scheduleRandomEvent();

    // Return from the photo/ID overlay
    const onResume = () => {
      if (this.cameraOpen && this.encounter) this.encounter.photographed = true;
      this.cameraOpen = false;
    };
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.RESUME, onResume));
  }

  /** Keep Sam centered (skipped while the binoculars pan the camera). */
  private syncCamera() {
    if (!this.binoculars) this.cameras.main.centerOn(this.sam.x, this.sam.y - CHAR_H / 2);
  }

  /** Whole-number zoom closest to showing ~WORLD_VIEW_HEIGHT world pixels. */
  private worldZoom() {
    return Math.max(1, Math.round(this.scale.height / WORLD_VIEW_HEIGHT));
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
    this.seaOffset += this.seaSpeed * dt;
    this.sea.tilePositionX = Math.round(this.seaOffset);
    this.sea.tilePositionY = Math.round(Math.sin(this.time.now / 1500) * 3 * K);

    // Encounter whales drift alongside
    this.encounter?.sprites.forEach((s) => (s.x += (this.seaSpeed < 20 * K ? 4 * K : -30 * K) * dt));

    const frozen = !this.ui.ready || this.ui.busy || this.binoculars || this.ending;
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
    if (v.lengthSq() > 0) v.normalize().scale(WALK_SPEED);
    this.sam.setVelocity(v.x, v.y);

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

    if (!target) return this.ui.setHold(null);
    if (target.holdMs) {
      if (this.keys.E.isDown || this.keys.SPACE.isDown) {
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
    const list: Interactable[] = [];
    const bx = tileX(SPOTS.binoculars.x), by = tileY(SPOTS.binoculars.y);
    list.push({ label: 'Scan for whales', x: bx, y: by, action: () => this.setBinoculars(true) });
    list.push({ label: 'Chat with the captain', x: this.captain.x, y: this.captain.y, action: () => this.captainPun(false) });

    if (this.headDirty) {
      list.push({ label: 'Scrub the head', x: tileX(SPOTS.toilet.x), y: tileY(SPOTS.toilet.y), holdMs: 2000, action: () => this.cleanHead() });
    }
    for (const m of this.messes) {
      list.push({ label: 'Mop up', x: m.x, y: m.y, holdMs: 1500, action: () => this.cleanMess(m) });
    }
    for (const g of this.guests) {
      if (g.question) list.push({ label: 'Answer question', x: g.sprite.x, y: g.sprite.y, action: () => this.answerGuest(g) });
    }

    let best: Interactable | null = null;
    let bestD = 26 * K;
    for (const it of list) {
      const d = Phaser.Math.Distance.Between(this.sam.x, this.sam.y, it.x, it.y);
      if (d < bestD) { best = it; bestD = d; }
    }

    // Camera works anywhere along the rail on the side the whales are on.
    if (!best && this.encounter && !this.encounter.photographed && this.encounter.whale) {
      const row = Math.floor((this.sam.y - 1) / TILE);
      const nearRail = this.encounter.side === 'port' ? row <= 1 : row >= BOAT_LAYOUT.length - 2;
      if (nearRail) best = { label: 'Take ID photos', x: this.sam.x, y: this.sam.y, action: () => this.openCamera() };
    }
    return best;
  }

  // -------------------------------------------------------------------------
  // Trip clock & events
  // -------------------------------------------------------------------------

  private tickMinute() {
    if (this.ending) return;
    GameState.minutes++;
    const pos = routePosition(GameState.route, GameState.tripFraction);
    GameState.locationKey = pos.near.key;

    // Unseen whales eventually wander off.
    if (this.whalesOut && GameState.minutes > this.whalesOut.expiresAt) this.whalesOut = null;

    // Every 10 min with no whales around, roll for a sighting based on location.
    if (!this.whalesOut && !this.encounter && GameState.minutes % 10 === 0) {
      const species = rollSpecies(pos.near.sightings);
      if (species) {
        this.whalesOut = { species, expiresAt: GameState.minutes + 25 };
        // A guest notices something — a hint to go to the binoculars.
        this.time.delayedCall(4000, () => this.whalesOut && this.ui.toast('A guest shouts: "I think I saw a splash!"'));
      }
    }

    if (this.encounter && GameState.minutes >= this.encounter.endsAt) this.endEncounter();

    if (GameState.minutes >= GameState.tripLengthMinutes) this.endTrip();
  }

  private scheduleRandomEvent() {
    this.time.delayedCall(Phaser.Math.Between(9000, 18000), () => {
      if (!this.ending) {
        if (!this.ui.busy && !this.binoculars) this.randomEvent();
        this.scheduleRandomEvent();
      }
    });
  }

  private randomEvent() {
    const roll = Math.random();
    if (roll < 0.3) this.spawnPuke();
    else if (roll < 0.5) this.dirtyHead();
    else if (roll < 0.8) this.guestAsks();
    else this.captainPun(true);
  }

  // -------------------------------------------------------------------------
  // Guests & chores
  // -------------------------------------------------------------------------

  private spawnGuests() {
    // Seated guests on random bench seats
    const seats = Phaser.Utils.Array.Shuffle(findTiles('s')).slice(0, 12);
    seats.forEach((s, i) => {
      const sprite = this.add.sprite(tileX(s.x), tileY(s.y) - 2 * K, `guest${i % GUEST_COUNT}`, 'down0').setOrigin(0.5, 1);
      sprite.setDepth(sprite.y);
      this.guests.push({ sprite });
    });
    // A few guests at the rails, looking out to sea
    const railSpots = [{ x: 12, y: 1, f: 'up0' }, { x: 20, y: 11, f: 'down0' }, { x: 35, y: 2, f: 'up0' }, { x: 4, y: 6, f: 'side0' }];
    railSpots.forEach((r, i) => {
      const sprite = this.add.sprite(tileX(r.x), tileY(r.y), `guest${(i + 5) % GUEST_COUNT}`, r.f).setOrigin(0.5, 1);
      if (r.f === 'side0') sprite.setFlipX(true);
      sprite.setDepth(sprite.y);
      this.guests.push({ sprite });
    });
  }

  private guestAsks() {
    const idle = this.guests.filter((g) => !g.question);
    if (!idle.length) return;
    const g = Phaser.Utils.Array.GetRandom(idle);
    g.question = Phaser.Utils.Array.GetRandom(QUESTIONS);
    g.bubble = this.add.image(g.sprite.x, g.sprite.y - 26 * K, 'bubble-q').setDepth(9999);
    this.tweens.add({ targets: g.bubble, y: g.bubble.y - 2, yoyo: true, repeat: -1, duration: 400 });
  }

  private async answerGuest(g: Guest) {
    const q = g.question!;
    const answers = Phaser.Utils.Array.Shuffle([...q.answers]);
    const pick = await this.ui.dialog([{ speaker: q.asker, text: `"${q.question}"` }], answers.map((a) => a.text));
    const a = answers[pick];
    GameState.addHappiness(a.good ? 6 : -6);
    if (a.good) GameState.score += 25;
    g.bubble?.destroy();
    g.bubble = undefined;
    g.question = undefined;
    await this.ui.dialog([{ text: a.reaction }]);
  }

  private spawnPuke() {
    const spot = Phaser.Utils.Array.GetRandom(this.walkable);
    const m = this.add.image(tileX(spot.x), tileY(spot.y) - 4 * K, 'puke').setDepth(tileY(spot.y) - 8 * K);
    this.messes.push(m);
    this.ui.toast('🤢 Someone got seasick! Find the mess and mop it up.');
    GameState.addHappiness(-3);
  }

  private cleanMess(m: Phaser.GameObjects.Image) {
    this.messes = this.messes.filter((x) => x !== m);
    m.destroy();
    GameState.score += 20;
    GameState.addHappiness(4);
    GameState.log.push('Mopped up after a seasick guest');
    this.ui.toast('All clean! ✨');
  }

  private dirtyHead() {
    if (this.headDirty) return;
    this.headDirty = true;
    for (let i = 0; i < 3; i++) {
      this.headGrime.push(
        this.add.image(tileX(7) + Phaser.Math.Between(-4 * K, 20 * K), tileY(3) + Phaser.Math.Between(0, 12 * K), 'grime').setDepth(tileY(3) - 10 * K),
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
    this.ui.toast('The head sparkles. Nobody will ever thank you.');
  }

  private async captainPun(onPA: boolean) {
    const pun = Phaser.Utils.Array.GetRandom(PUNS);
    const speaker = onPA ? '📢 CAPTAIN (on the PA)' : 'CAPTAIN';
    const pick = await this.ui.dialog([{ speaker, text: pun }], ['*polite chuckle*', '*groan loudly*', 'Pun back!']);
    if (pick === 0) { GameState.addMorale(5); }
    else if (pick === 1) { GameState.addMorale(-2); GameState.addHappiness(2); }
    else {
      GameState.addMorale(10);
      GameState.score += 15;
      await this.ui.dialog([{ speaker: 'SAM', text: Phaser.Utils.Array.GetRandom(SAM_COMEBACKS) }, { speaker: 'CAPTAIN', text: 'Ha! Touché.' }]);
    }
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
      this.blowTimer = this.time.addEvent({ delay: 900, loop: true, callback: () => this.spawnDistantThing() });
    } else {
      this.blowTimer?.remove();
      cam.zoomTo(this.worldZoom(), 400); // syncCamera resumes centering on Sam
    }
  }

  /** Blows (if whales are out there) and decoy whitecaps far from the boat. */
  private spawnDistantThing() {
    const isBlow = !!this.whalesOut && Math.random() < 0.35;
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
        this.ui.toast(Phaser.Utils.Array.GetRandom(['Just a whitecap.', 'A crab pot buoy.', 'A drifting log.', 'A diving gull.']));
      }
    });
  }

  private async spotted(x: number, y: number) {
    const species = this.whalesOut!.species;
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
      { speaker: 'CAPTAIN', text: `Nice spot, Sam. Slowing down — we'll keep our distance and let them come by on the ${side} side.` },
    ]);
    this.startEncounter(species, side);
  }

  /** `whaleId` forces a specific roster whale (dev console / verify). */
  private startEncounter(species: Species, side: 'port' | 'starboard', whaleId?: string) {
    const roster = whalesBySpecies(species);
    const whale = whaleId ? getWhale(whaleId) : roster.length ? Phaser.Utils.Array.GetRandom(roster) : undefined;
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
    this.encounter = { species, whale, side, sprites, endsAt: GameState.minutes + 30, photographed: false };
    this.guests.forEach((g) => this.tweens.add({ targets: g.sprite, y: g.sprite.y - 2 * K, yoyo: true, duration: 150, repeat: 3 }));
    if (whale && count === 1 && tex === 'orca' && whale.sex === 'M') this.ui.toast('Just one tall fin. A lone male!');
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
    this.guests.forEach((g) => this.tweens.add({ targets: g.sprite, y: g.sprite.y - 3 * K, yoyo: true, duration: 120, repeat: 2 }));
    this.ui.toast(Phaser.Utils.Array.GetRandom(
      showoff
        ? ['BREACH! Right off the rail!', 'He did it AGAIN!', 'Another breach! The whole boat is screaming.', 'Is he... showing off for us?']
        : ['BREACH!', 'Whoa, a full breach!'],
    ));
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
    e.breachTimer?.remove();
    e.sprites.forEach((s) => this.tweens.add({ targets: s, alpha: 0, duration: 1500, onComplete: () => s.destroy() }));
    this.tweens.add({ targets: this, seaSpeed: CRUISE_SPEED, duration: 3000 });
    this.ui.toast('The whales head off on a long dive. Back up to speed!');
  }

  /** Full-screen chart ([M]). Not while a dialog, the binoculars or the trip end is on screen. */
  private openChart() {
    if (!this.ui.ready || this.ui.busy || this.binoculars || this.ending) return;
    this.ui.setPrompt(null);
    this.scene.launch(SCENES.Chart);
    this.scene.pause();
  }

  private openCamera() {
    const e = this.encounter!;
    this.cameraOpen = true;
    this.ui.setPrompt(null);
    this.scene.launch(SCENES.Photo, { whaleId: e.whale!.id });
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
    await this.ui.dialog([{ speaker: 'CAPTAIN', text: "And we're back at Cap Sante! Thanks for riding with us, folks." }]);
    this.scene.stop(SCENES.UI);
    this.scene.start(SCENES.Summary);
  }
}

const tileX = (x: number) => x * TILE + TILE / 2;
/** Feet position for a character standing on tile row y. */
const tileY = (y: number) => y * TILE + TILE - 2 * K;

function rollSpecies(odds: Partial<Record<Species, number>>): Species | null {
  for (const [sp, p] of Phaser.Utils.Array.Shuffle(Object.entries(odds))) {
    if (Math.random() < (p ?? 0)) return sp as Species;
  }
  return null;
}
