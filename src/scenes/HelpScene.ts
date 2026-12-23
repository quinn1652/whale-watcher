import Phaser from 'phaser';
import { pageMusic } from '../audio/music';
import { designZoom, fitToDesign } from '../ui/fit';
import { getWhale, type IdView } from '../data/whales';
import { idViewTexture } from '../art/whaleArt';
import { GAME_HEIGHT, GAME_WIDTH, SCENES, TEXT, textPx } from '../config';
import { hint } from '../ui/touch';
import { makeButton, panel } from '../ui/widgets';

/** A sprite from the game, or an ID-guide card of a real whale (the same view the ID step shows). */
type Art = { key: string; frame?: string; scale: number } | { whale: string; view: IdView };

/** A page of the manual: a heading, a few short points, and a picture from the game's own art. */
interface Page {
  title: string;
  lines: string[];
  art: Art[];
}

/** Written when the page opens, so the wording matches the device (keys or touch). */
function pages(): Page[] {
  return [
    {
      title: 'WELCOME ABOARD',
      lines: [
        "You're Sam, the naturalist on a whale-watching trip out of Anacortes. Tyson drives the boat; you do everything else.",
        hint('Walk: arrow keys or WASD.', 'Walk: the joystick, bottom-left.'),
        hint('Do things: E or Space (hold it to mop or scrub).', 'Do things: the round button, bottom-right (hold it to mop or scrub).'),
        hint('Chart: M or click the minimap. Menu: P or Esc.', 'Chart: tap the minimap. Menu: the MENU button.'),
        'The trip lasts about 2 minutes. Earn points until the boat is back at Cap Sante.',
      ],
      art: [{ key: 'sam', frame: 'down0', scale: 3 }],
    },
    {
      title: 'FIND THE WHALES',
      lines: [
        'When a guest shouts about a splash, run to the binoculars at the bow.',
        hint('Click a blow (a puff of spray) to call it out over the PA: +50.', 'Tap a blow (a puff of spray) to call it out over the PA: +50.'),
        'Tyson slows the boat. Walk to the rail on the whales\' side and take ID photos.',
      ],
      art: [{ key: 'binoculars', scale: 3 }, { whale: 'J27', view: 'side' }],
    },
    {
      title: 'TAKE ID PHOTOS',
      lines: [
        hint('Aim with the mouse, click to shoot.', 'Drag to aim, tap the camera button to shoot.') + ' 10 shots, 60 seconds.',
        'Shoot when a fin is up high and close. Naturalists ID orcas by the fin, the gray saddle patch behind it, and the eye patch. Humpbacks by the underside of the flukes.',
        'Breaches, spy-hops and hunts are bonus shots. So are birds, seals and porpoises. A good shot of a new animal earns a shot back.',
      ],
      art: [{ whale: 'J27', view: 'side' }, { whale: 'J27', view: 'eye' }],
    },
    {
      title: 'IDENTIFY THEM',
      lines: [
        '1. Resident or Bigg\'s? Make the call. +25',
        '2. Count the group: adult males (tall fins), females and juveniles, calves.',
        '3. Pick the family by comparing your photos with its members. +100 first try, +40 second.',
        '4. The wheel picks one of your best photos. Which whale is it? 100 to 300, more for a sharp photo.',
      ],
      art: [{ whale: 'T65A', view: 'side' }, { whale: 'BCY0324', view: 'fluke' }],
    },
    {
      title: 'LIFE ON THE BOAT',
      lines: [
        'Guests ask questions. A true answer makes them happy; a sassy one earns a sass star.',
        'Tyson tells puns. Chuckle, groan, or pun back for a star of your own.',
        'Mop up after seasick guests (+20) and scrub the head (+30). Somebody has to.',
        'Say yes to mini-games when the whales dive.',
      ],
      art: [{ key: 'captain', frame: 'down0', scale: 3 }, { key: 'puke', scale: 3 }],
    },
    {
      title: 'POINTS AT A GLANCE',
      lines: [
        'Spot a blow: 50',
        'ID a whale: 100-300 (+25 ecotype, +100 family)',
        'Behavior shots: 60-100',
        'Wildlife: 15 (bald eagle 50)',
        'Mop: 20. Scrub the head: 30. Pun back: 15',
        'Happy guests and a cheerful Tyson make a good trip report. Sass stars are just for bragging.',
      ],
      art: [{ key: 'guest3', frame: 'down0', scale: 3 }],
    },
  ];
}

/**
 * HOW TO PLAY: a short paged manual. Opened from the title screen or the in-game menu; the scene
 * that opened it (`from`) is paused underneath and resumed on close.
 */
export class HelpScene extends Phaser.Scene {
  page = 0;
  private from: string = SCENES.Title;
  private pageObjs: Phaser.GameObjects.GameObject[] = [];
  private pageList: Page[] = [];
  private closing = false;
  private backButton!: Phaser.GameObjects.Container;
  private nextButton!: Phaser.GameObjects.Container;
  /** Whale cards are painted this many times finer than a design px (screen sharpness). */
  private density = 1;

  constructor() {
    super(SCENES.Help);
  }

  create(data: { from?: string; page?: number }) {
    fitToDesign(this);
    pageMusic(this);
    this.from = data.from ?? SCENES.Title;
    this.closing = false;
    this.pageObjs = [];
    this.pageList = pages();
    this.density = Math.min(2, Math.max(1, Math.ceil(designZoom(this) - 0.01)));
    this.add.rectangle(-GAME_WIDTH, -GAME_HEIGHT, GAME_WIDTH * 3, GAME_HEIGHT * 3, 0x000000, 0.6).setOrigin(0).setInteractive();
    // Solid behind the (slightly see-through) panel, so the screen underneath doesn't show.
    this.add.rectangle(40, 24, GAME_WIDTH - 80, GAME_HEIGHT - 48, 0x0b2233).setOrigin(0);
    panel(this, 40, 24, GAME_WIDTH - 80, GAME_HEIGHT - 48);
    this.add.text(GAME_WIDTH / 2, 50, 'HOW TO PLAY', { ...TEXT.h2, color: '#f2b134' }).setOrigin(0.5, 0);

    const y = GAME_HEIGHT - 58;
    this.backButton = makeButton(this, 170, y, '◀ Back', () => this.show(this.page - 1), 180);
    this.nextButton = makeButton(this, GAME_WIDTH - 170, y, 'Next ▶', () => this.show(this.page + 1), 180);
    makeButton(this, GAME_WIDTH / 2, y, hint('Close [Esc]', 'Close'), () => this.close(), 220);
    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => this.show(this.page - 1));
    kb.on('keydown-RIGHT', () => this.show(this.page + 1));
    kb.on('keydown-ESC', () => this.close());
    this.show(data.page ?? 0);
  }

  show(n: number) {
    const list = this.pageList;
    this.page = Phaser.Math.Clamp(n, 0, list.length - 1);
    // Nowhere to go back to on the first page, nothing next on the last.
    const toggle = (btn: Phaser.GameObjects.Container, on: boolean) => {
      btn.setVisible(on);
      const bg = btn.list[0] as Phaser.GameObjects.Rectangle;
      if (bg.input) bg.input.enabled = on;
    };
    toggle(this.backButton, this.page > 0);
    toggle(this.nextButton, this.page < list.length - 1);
    this.pageObjs.forEach((o) => o.destroy());
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => (this.pageObjs.push(o), o);
    const p = list[this.page];

    // The art sits in a column on the left, the text fills the rest.
    const artX = 155, textX = 270, textW = GAME_WIDTH - 80 - textX;
    const title = add(this.add.text(textX, 96, p.title, { ...TEXT.h2, fontSize: textPx(16) }));
    let ty = title.y + title.height + 16;
    const bottom = GAME_HEIGHT - 96;
    // Shrink the body a step if the page runs long (phones draw text bigger).
    for (const size of [12, 11, 10]) {
      const texts = p.lines.map((l) => this.add.text(textX, 0, l, { ...TEXT.body, fontSize: textPx(size), lineSpacing: 4, wordWrap: { width: textW } }));
      const gap = 12;
      const total = texts.reduce((a, t) => a + t.height, 0) + gap * (texts.length - 1);
      if (ty + total <= bottom || size === 10) {
        for (const t of texts) {
          t.setY(ty);
          ty += t.height + gap;
          add(t);
        }
        break;
      }
      texts.forEach((t) => t.destroy());
    }

    let ay = 150;
    for (const a of p.art) {
      let img: Phaser.GameObjects.Image;
      if ('whale' in a) {
        // Painted at screen sharpness, like the ID cards.
        const w = getWhale(a.whale), D = this.density, cw = 170, ch = 120;
        add(this.add.rectangle(artX - cw / 2 - 3, ay - 3, cw + 6, ch + 6, 0xf4f1e8).setOrigin(0));
        img = add(this.add.image(artX, ay, idViewTexture(this, w.id, a.view, w.species, w.features, cw * D, ch * D, 1, 2 * D)).setScale(1 / D).setOrigin(0.5, 0));
      } else img = add(this.add.image(artX, ay, a.key, a.frame).setScale(a.scale).setOrigin(0.5, 0));
      ay += img.displayHeight + 20;
    }
    add(this.add.text(GAME_WIDTH / 2, GAME_HEIGHT - 96, `${this.page + 1} / ${list.length}`, { ...TEXT.small, color: '#bfe3f2' }).setOrigin(0.5, 0));
  }

  close() {
    if (this.closing) return;
    this.closing = true;
    this.scene.resume(this.from);
    this.scene.stop();
  }
}
