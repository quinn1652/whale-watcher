import Phaser from 'phaser';
import { menuMusic, pauseMusic, sfx } from '../audio/music';
import { fitToDesign } from '../ui/fit';
import { GAME_HEIGHT, GAME_WIDTH, PALETTE, SCENES, TEXT, textPx } from '../config';
import { GameState, type Highlight } from '../state/GameState';
import { makeButton, panel } from '../ui/widgets';
import { BIG_PHOTO_W, PHOTO_H, PHOTO_W } from '../data/photoId';

const PANEL_TOP = 30, PANEL_BOTTOM = 460;
/** The stats column on the left; the photo prints fill the rest. */
const COL_X = 70, COL_W = 270;
const GRID_X = 360, GRID_W = 540;
/** A print: the photo with a white border, a wider strip underneath for the caption. */
const PRINT_GAP = 14;
const PRINT_W = Math.floor((GRID_W - 2 * PRINT_GAP) / 3);
const BORDER = 6;
const IMG_W = PRINT_W - 2 * BORDER;
const IMG_H = Math.round(IMG_W * (PHOTO_H / PHOTO_W));

/** End-of-trip recap, like the sightings report naturalists file after a tour, with the trip's best photos. */
export class SummaryScene extends Phaser.Scene {
  /** The enlarged photo (tap a print), if open. */
  private enlarged: Phaser.GameObjects.GameObject[] = [];
  /** The prints on show (rebuilt when paging). */
  private printObjs: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super(SCENES.Summary);
  }

  create() {
    fitToDesign(this, { backdrop: PALETTE.seaDark });
    // The verdict, like the mini-games: the music stops for a cheer or an "uh-oh", then the
    // chill menu song. A good trip: at least one whale ID'd and the guests still happy.
    menuMusic(this);
    pauseMusic(2500);
    sfx(SummaryScene.goodTrip() ? 'yay' : 'uhoh');
    const width = GAME_WIDTH, height = GAME_HEIGHT;
    this.enlarged = [];
    this.printObjs = [];
    this.add.tileSprite(-width, -height, width * 1.5, height * 1.5, 'sea').setOrigin(0).setScale(2);
    panel(this, 40, PANEL_TOP, width - 80, PANEL_BOTTOM - PANEL_TOP);
    this.add.text(width / 2, 62, 'TRIP REPORT', TEXT.title).setOrigin(0.5);

    // Only photos whose frames still exist (dev URLs and old trips may have none).
    const prints = GameState.highlights.filter((h) => this.textures.exists(h.key)).sort((a, b) => a.order - b.order);
    this.stats(prints.length ? COL_X : 230, prints.length ? COL_W : width - 300);
    if (prints.length) this.prints(prints);
    else this.add.sprite(130, 200, 'sam', 'down0').setScale(3);

    makeButton(this, width / 2, height - 40, 'Another trip!', () => this.scene.start(SCENES.Title));
  }

  static goodTrip() {
    return GameState.photos.some((p) => p.correct) && GameState.passengerHappiness >= 60;
  }

  /** Score, stars and the trip log, trimmed to fit the panel. */
  private stats(x: number, w: number) {
    const ids = GameState.photos.filter((p) => p.correct).map((p) => p.whale.id);
    const head = [
      `SCORE: ${GameState.score}`,
      `SASS STARS: ${GameState.stars ? '⭐'.repeat(GameState.stars) : 'none (so professional!)'}`,
      `WHALES ID'D: ${ids.length ? ids.join(', ') : 'none (it happens!)'}`,
      `GUEST HAPPINESS: ${GameState.passengerHappiness}/100`,
      `TYSON'S MORALE: ${GameState.captainMorale}/100`,
      '',
    ];
    const text = this.add.text(x, 100, '', { ...TEXT.body, fontSize: textPx(11), wordWrap: { width: w } });
    // As much of the log as fits, newest last.
    for (let n = 8; n >= 0; n--) {
      text.setText([...head, ...GameState.log.slice(-n).map((l) => `- ${l}`)].join('\n'));
      if (n === 0 || text.y + text.height <= PANEL_BOTTOM - 14) break;
    }
  }

  /**
   * The kept photos as prints, three to a row, in the order they were taken. If two rows don't
   * fit (phones: bigger text, taller captions), one row at a time with arrows to page through.
   */
  private prints(list: Highlight[], page = 0) {
    this.printObjs.forEach((o) => o.destroy());
    this.printObjs = [];
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => (this.printObjs.push(o), o);
    const cols = 3;
    // Caption strips are as tall as their text, the same for the whole row.
    const captions = list.map((h) => add(this.add.text(0, 0, h.caption, { ...TEXT.dark, fontSize: textPx(9), align: 'center', wordWrap: { width: IMG_W } }).setOrigin(0.5, 0).setDepth(1)));
    const rowH = (r: number) => BORDER + IMG_H + Math.max(24, ...captions.slice(r * cols, r * cols + cols).map((c) => c.height + 10));
    const header = add(this.add.text(GRID_X + GRID_W / 2, 92, 'PHOTO HIGHLIGHTS', { ...TEXT.body, fontSize: textPx(10), color: '#f2b134' }).setOrigin(0.5, 0));
    const top = header.y + header.height + 8, room = PANEL_BOTTOM - 12 - top;
    const rows = Math.ceil(list.length / cols);
    const all = Array.from({ length: rows }, (_, r) => rowH(r)).reduce((a, b) => a + b, 0) + (rows - 1) * PRINT_GAP;
    const perPage = all <= room ? rows : 1;
    const pages = Math.ceil(rows / perPage);
    page = (page + pages) % pages;
    const shown = Array.from({ length: perPage }, (_, i) => page * perPage + i).filter((r) => r < rows);
    captions.forEach((c, i) => c.setVisible(shown.includes(Math.floor(i / cols))));
    if (pages > 1) {
      header.setText(`PHOTO HIGHLIGHTS ${page + 1}/${pages}`);
      const arrow = (dx: number, label: string, to: number) => add(this.add.text(header.x + dx, header.y + header.height / 2, label, { ...TEXT.body, fontSize: textPx(12), color: '#f2b134', padding: { x: 10, y: 4 } })
        .setOrigin(0.5).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.prints(list, to)));
      arrow(-header.width / 2 - 24, '◀', page - 1);
      arrow(header.width / 2 + 24, '▶', page + 1);
    }

    // Centered in the space under the header.
    const used = shown.reduce((a, r) => a + rowH(r), 0) + (shown.length - 1) * PRINT_GAP;
    let y = top + Math.max(0, (room - used) / 2);
    for (const r of shown) {
      const row = list.slice(r * cols, r * cols + cols);
      const x0 = GRID_X + (GRID_W - (row.length * PRINT_W + (row.length - 1) * PRINT_GAP)) / 2;
      const h1 = rowH(r);
      row.forEach((h, i) => {
        const x = x0 + i * (PRINT_W + PRINT_GAP);
        add(this.add.rectangle(x + 4, y + 4, PRINT_W, h1, 0x000000, 0.35).setOrigin(0));
        const card = add(this.add.rectangle(x, y, PRINT_W, h1, 0xf4f1e8).setOrigin(0).setStrokeStyle(2, 0x0b2233));
        add(this.add.image(x + BORDER, y + BORDER, h.key).setOrigin(0).setDisplaySize(IMG_W, IMG_H));
        captions[r * cols + i].setPosition(x + PRINT_W / 2, y + BORDER + IMG_H + 5);
        card.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.enlarge(h));
      });
      y += h1 + PRINT_GAP;
    }
  }

  /** A print up close; tap anywhere to put it back. */
  private enlarge(h: Highlight) {
    if (this.enlarged.length) return;
    const w = BIG_PHOTO_W, ih = Math.round(w * (PHOTO_H / PHOTO_W));
    const caption = this.add.text(GAME_WIDTH / 2, 0, h.caption, { ...TEXT.dark, fontSize: textPx(12), align: 'center', wordWrap: { width: w - 20 } }).setOrigin(0.5, 0).setDepth(12);
    const ch = Math.max(34, caption.height + 14);
    const ph = BORDER * 2 + ih + ch;
    const x = (GAME_WIDTH - w) / 2 - BORDER, y = Math.max(8, (GAME_HEIGHT - ph) / 2);
    const dim = this.add.rectangle(-GAME_WIDTH, -GAME_HEIGHT, GAME_WIDTH * 3, GAME_HEIGHT * 3, 0x000000, 0.6).setOrigin(0).setDepth(10).setInteractive();
    const card = this.add.rectangle(x, y, w + BORDER * 2, ph, 0xf4f1e8).setOrigin(0).setStrokeStyle(2, 0x0b2233).setDepth(11);
    const img = this.add.image(x + BORDER, y + BORDER, h.key).setOrigin(0).setDisplaySize(w, ih).setDepth(12);
    caption.setY(y + BORDER + ih + 7);
    this.enlarged = [dim, card, img, caption];
    dim.on('pointerdown', () => {
      this.enlarged.forEach((o) => o.destroy());
      this.enlarged = [];
    });
  }
}
