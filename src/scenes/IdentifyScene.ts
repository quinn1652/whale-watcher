import Phaser from 'phaser';
import { sfx } from '../audio/music';
import { designZoom, fitToDesign } from '../ui/fit';
import { GAME_HEIGHT, GAME_WIDTH, PALETTE, SCENES, TEXT, textPx } from '../config';
import {
  CLASS_LABEL, SPECIES_LABEL, VIEW_LABEL, familyRoster, getWhale, identifiable, viewFor, whaleClass,
  type IdView, type Species, type WhaleClass, type WhaleProfile,
} from '../data/whales';
import { GROUPS, GAME_YEAR, findWhale, groupMembers, mother, spokenId } from '../data/catalog';
import { BIG_PHOTO_W, PHOTO_H, PHOTO_W, type HuntClue, type PhotoWhale, type TakenPhoto } from '../data/photoId';
import { finCloseupTexture, idViewTexture, paintPhoto, shotFromQuality, type PhotoShot } from '../art/whaleArt';
import { canvasTexture } from '../art/pixelKit';
import { GameState } from '../state/GameState';
import { makeButton } from '../ui/widgets';

/** "Mom: T137 'Loon'" from the catalog, when the mother is known. */
function familyLine(w: WhaleProfile): string {
  const m = mother(w.catalog.id);
  if (!m) return '';
  const id = m.species === 'biggs' ? spokenId(m.id) : m.id;
  return `\nMom: ${id}${m.names[0] ? ` "${m.names[0]}"` : ''}`;
}

/** "J pod · Loon's family · 5 whales": the line under a family's name. */
function familySubtitle(key: string, pod = true): string {
  const g = GROUPS.find((x) => x.key === key);
  const boss = g?.matriarch ? findWhale(g.matriarch) : undefined;
  const parts: string[] = [];
  if (pod && g?.pod) parts.push(`${g.pod} pod`);
  if (boss?.names[0]) parts.push(`${boss.names[0]}'s family`);
  const n = groupMembers(key).length;
  parts.push(`${n} whale${n === 1 ? '' : 's'}`);
  return parts.join(' · ');
}

const isOrca = (w: WhaleProfile) => w.species === 'srkw' || w.species === 'biggs';
/** Catalog placeholder groups (whales not yet assigned to a matriline) aren't families to pick. */
const isRealFamily = (key: string) => !key.endsWith('-unassigned');

/** Points: the ecotype call, the family on the first or second guess. */
const ECOTYPE_POINTS = 25;
const FAMILY_POINTS = [100, 40];
const FAMILY_GUESSES = 2;
/** Other families of the same ecotype to count against (the list the counters filter). */
const DECOY_FAMILIES = 10;

const CLASSES: WhaleClass[] = ['adultMale', 'femJuv', 'calf'];
const CLASS_SHORT: Record<WhaleClass, string> = { adultMale: 'Adult male', femJuv: 'Female/juv.', calf: 'Calf' };
const CLASS_HINT: Record<WhaleClass, string> = {
  adultMale: 'tall, straight fin',
  femJuv: 'shorter, curved fin',
  calf: 'small, sticks close to mom',
};

/** What to look at when comparing, per view. */
const HINT: Record<IdView, string> = {
  side: 'Compare the nicks in the fin and the shape of the saddle patch!',
  eye: 'Compare the eye patch: its size, how long it is, and the shape of its ends!',
  fluke: 'Compare the black-and-white pattern and the ragged trailing edge!',
};

/** Where the photo browser sits (design px). */
const PX = 30, PY = 64, PW = BIG_PHOTO_W, PH = Math.round((BIG_PHOTO_W * PHOTO_H) / PHOTO_W);
/** Right-hand panel where the steps lay out their buttons and cards. */
const PANEL_X = 460, PANEL_W = GAME_WIDTH - PANEL_X - 20;

type Stage = 'ecotype' | 'count' | 'family' | 'familyPage' | 'roulette' | 'whale' | 'done';

/**
 * IDENTIFY (overlay, follows the Photo overlay). The photos you took, as you took them, and the
 * steps a naturalist goes through on the water:
 *  1. Residents or Bigg's? Fin tips, saddles, group size, and what they were doing (a seal hunt
 *     or salmon). Graded on the spot; a wrong call is corrected, so it never carries forward.
 *  2. Count the group by class (adult male, female/juvenile, calf). Nobody tells you how many
 *     there were. The list of families that fit (at least that many of each) updates live.
 *  3. Which family? Each family's page shows its members from several angles. Two guesses.
 *  4. A roulette over your photos lands on one of your best shots of the family; which whale is it?
 * Humpbacks (no families) skip straight to the roulette and the fluke match.
 *
 * Exposed for `npm run verify`: stage, counts, pool, fitting(), familyButtons, whaleCards.
 */
export class IdentifyScene extends Phaser.Scene {
  whale!: WhaleProfile;
  photos: TakenPhoto[] = [];
  private hunt: HuntClue = null;
  stage: Stage = 'ecotype';
  /** Texture pixels per design pixel for painted pictures (ID cards, a fallback photo). */
  density = 1;
  private get detail() {
    return 2 * this.density;
  }
  /** Objects of the current step; cleared when the next step starts. */
  private stepObjects: Phaser.GameObjects.GameObject[] = [];

  // Photo browser
  current = 0;
  private bigImg!: Phaser.GameObjects.Image;
  private zoomed = false;
  private thumbs: { img: Phaser.GameObjects.Image; frame: Phaser.GameObjects.Rectangle }[] = [];
  private caption!: Phaser.GameObjects.Text;
  private bracket: Phaser.GameObjects.Graphics | null = null;

  // The steps
  ecotypeCorrect: boolean | null = null;
  counts: Record<WhaleClass, number> = { adultMale: 0, femJuv: 0, calf: 0 };
  /** Families on the list: the right one and decoys of the same ecotype. */
  pool: string[] = [];
  familyTries = 0;
  private wrongFamilies = new Set<string>();
  familyCorrect: boolean | null = null;
  /** The photo (and whale in it) the roulette landed on. */
  pick: { index: number; whale: PhotoWhale } | null = null;
  familyButtons: { key: string; x: number; y: number }[] = [];
  whaleCards: { id: string; x: number; y: number }[] = [];

  constructor() {
    super(SCENES.Identify);
  }

  create(data: { whaleId: string; photos?: TakenPhoto[]; hunt?: HuntClue; quality?: number; view?: string; shot?: PhotoShot }) {
    fitToDesign(this, { backdrop: PALETTE.uiPanel });
    this.whale = getWhale(data.whaleId);
    this.hunt = data.hunt ?? null;
    this.density = Math.min(2, Math.max(1, Math.ceil(designZoom(this) - 0.01)));
    this.stepObjects = [];
    this.thumbs = [];
    this.bracket = null;
    this.zoomed = false;
    this.current = 0;
    this.ecotypeCorrect = null;
    this.counts = { adultMale: 0, femJuv: 0, calf: 0 };
    this.familyTries = 0;
    this.wrongFamilies = new Set();
    this.familyCorrect = null;
    this.pick = null;
    this.candidates = null;
    this.familyButtons = [];
    this.whaleCards = [];
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, PALETTE.uiPanel).setOrigin(0);

    // No real photos (dev URLs like ?scene=Identify&whaleId=T65A): one painted from a PhotoShot.
    this.photos = data.photos?.length ? data.photos : [this.fallbackPhoto(data.view, data.quality ?? 0.6, data.shot)];
    this.drawBrowser();

    const family = this.whale.catalog.group;
    if (isOrca(this.whale) && isRealFamily(family)) {
      const decoys = Phaser.Utils.Array.Shuffle(
        GROUPS.filter((g) => g.species === this.whale.species && g.key !== family && isRealFamily(g.key) && groupMembers(g.key).length > 0),
      ).slice(0, DECOY_FAMILIES).map((g) => g.key);
      this.pool = [family, ...decoys].sort();
      this.ecotypeStep();
    } else {
      this.pool = [];
      this.roulette();
    }
  }

  /** Keep an object for the current step only. */
  private s<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.stepObjects.push(o);
    return o;
  }

  private clearStep() {
    this.stepObjects.forEach((o) => o.destroy());
    this.stepObjects = [];
    this.familyButtons = [];
    this.whaleCards = [];
  }

  private title(text: string) {
    this.s(this.add.text(GAME_WIDTH / 2, 30, text, TEXT.h2).setOrigin(0.5));
  }

  /** A text block in the panel; returns it so the next item can go below its measured height. */
  private para(y: number, text: string, style: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}, x = PANEL_X, w = PANEL_W) {
    return this.s(this.add.text(x, y, text, { ...TEXT.body, fontSize: textPx(11), wordWrap: { width: w }, ...style }));
  }

  /** A message box at the bottom of the panel (feedback after an answer). */
  private feedback(text: string, color = 0xffffff) {
    const t = this.add.text(PANEL_X + 14, 0, text, { ...TEXT.body, fontSize: textPx(11), wordWrap: { width: PANEL_W - 28 } });
    const h = t.height + 24, y = 478 - h;
    t.setY(y + 12);
    this.s(this.add.rectangle(PANEL_X, y, PANEL_W, h, PALETTE.uiPanel).setOrigin(0).setStrokeStyle(2, color));
    this.s(t.setDepth(1));
    return y;
  }

  // -------------------------------------------------------------------------
  // Your photos
  // -------------------------------------------------------------------------

  /** A painted stand-in photo when the camera didn't hand over a roll. */
  private fallbackPhoto(wanted: string | undefined, quality: number, shot?: PhotoShot): TakenPhoto {
    const view = viewFor(this.whale, wanted ?? (this.whale.features.fluke ? 'fluke' : 'side'));
    const aw = PW * this.density, ah = PH * this.density;
    if (this.textures.exists('id-photo')) this.textures.remove('id-photo');
    canvasTexture(this, 'id-photo', aw, ah, (ctx) => {
      const zoom = { side: 0.8, eye: 0.75, fluke: 0.95 }[view];
      paintPhoto(ctx, view, this.whale.species, this.whale.features, 0, 0, aw, ah, zoom, shot ?? shotFromQuality(quality), 3, this.detail);
    });
    return { key: 'id-photo', whales: [{ id: this.whale.id, q: quality, view, cls: whaleClass(this.whale), x: 0.4, y: 0.6 }] };
  }

  /** The big photo (tap to zoom in 2×) and a grid of thumbnails of the whole roll. */
  private drawBrowser() {
    this.add.rectangle(PX - 5, PY - 5, PW + 10, PH + 10, 0xffffff).setOrigin(0);
    this.bigImg = this.add.image(PX, PY, this.photos[0].key).setOrigin(0).setInteractive({ useHandCursor: true });
    this.bigImg.on('pointerdown', (p: Phaser.Input.Pointer) => this.toggleZoom(p.worldX, p.worldY));
    this.caption = this.add.text(PX, PY + PH + 9, '', { ...TEXT.body, fontSize: textPx(9), color: '#bfe3f2', wordWrap: { width: PW } });

    const n = this.photos.length;
    const cols = n <= 10 ? 5 : 7, gap = 6;
    const tw = (PW - (cols - 1) * gap) / cols, th = (tw * PHOTO_H) / PHOTO_W;
    const top = this.caption.y + this.caption.height + 8;
    this.photos.forEach((p, i) => {
      const x = PX + (i % cols) * (tw + gap), y = top + Math.floor(i / cols) * (th + gap);
      const frame = this.add.rectangle(x - 2, y - 2, tw + 4, th + 4, 0xffffff, 0).setOrigin(0).setStrokeStyle(2, PALETTE.uiAccent, 0);
      const img = this.add.image(x, y, p.key).setOrigin(0).setDisplaySize(tw, th).setInteractive({ useHandCursor: true });
      img.on('pointerdown', () => this.stage !== 'roulette' && this.stage !== 'whale' && this.stage !== 'done' && this.showPhoto(i));
      this.thumbs.push({ img, frame });
    });
    this.showPhoto(0);
  }

  showPhoto(i: number) {
    this.current = i;
    const p = this.photos[i];
    const tex = this.textures.get(p.key).getSourceImage();
    this.bigImg.setTexture(p.key).setCrop().setScale(PW / tex.width).setPosition(PX, PY);
    this.zoomed = false;
    this.thumbs.forEach((t, j) => t.frame.setStrokeStyle(j === i ? 3 : 2, PALETTE.uiAccent, j === i ? 1 : 0));
    const zoomHint = 'tap it to zoom';
    this.caption.setText(this.stage === 'whale' || this.stage === 'done' || this.stage === 'roulette'
      ? `${zoomHint}`
      : `Photo ${i + 1}/${this.photos.length} · ${zoomHint}`);
    this.bracket?.setVisible(true);
  }

  /** 2× zoom around the tapped point (a loupe); tap again to zoom back out. */
  private toggleZoom(x: number, y: number) {
    if (this.stage === 'roulette') return;
    const tex = this.textures.get(this.photos[this.current].key).getSourceImage();
    const base = PW / tex.width;
    if (this.zoomed) {
      this.bigImg.setCrop().setScale(base).setPosition(PX, PY);
      this.zoomed = false;
      this.bracket?.setVisible(true);
      return;
    }
    const u = Phaser.Math.Clamp((x - PX) / PW, 0, 1), v = Phaser.Math.Clamp((y - PY) / PH, 0, 1);
    const cw = tex.width / 2, ch = tex.height / 2;
    const cx = Phaser.Math.Clamp(u * tex.width - cw / 2, 0, tex.width - cw), cy = Phaser.Math.Clamp(v * tex.height - ch / 2, 0, tex.height - ch);
    const k = base * 2;
    this.bigImg.setScale(k).setCrop(cx, cy, cw, ch).setPosition(PX - cx * k, PY - cy * k);
    this.zoomed = true;
    this.bracket?.setVisible(false);
  }

  // -------------------------------------------------------------------------
  // Step 1: Residents or Bigg's?
  // -------------------------------------------------------------------------

  private ecotypeStep() {
    this.stage = 'ecotype';
    this.clearStep();
    this.title("STEP 1: RESIDENTS OR BIGG'S?");
    const intro = this.para(64, 'Look through your photos. Which kind of orcas are these?');
    let y = intro.y + intro.height + 16;
    const answer = (e: Species) => this.answerEcotype(e);
    const res = this.s(makeButton(this, PANEL_X + PANEL_W / 4, y + 22, 'Southern Residents', () => answer('srkw'), PANEL_W / 2 - 10));
    this.s(makeButton(this, PANEL_X + (PANEL_W * 3) / 4, y + 22, "Bigg's", () => answer('biggs'), PANEL_W / 2 - 10));
    y += res.height + 24;

    // The field guide's intro page: what tells the two apart.
    const cues = this.para(y, [
      'ECOTYPE CUES',
      "• Bigg's: pointed fin tips, solid gray saddle patches, small quiet groups. They hunt seals, sea lions and porpoises.",
      '• Residents: rounder fin tips, often an "open" saddle (a black finger in the gray), bigger spread-out groups. They chase salmon.',
    ].join('\n'), { fontSize: textPx(10), color: '#bfe3f2', lineSpacing: 6 });
    cues.setVisible(false);
    this.s(makeButton(this, PANEL_X + 120, y + 20, 'ⓘ Ecotype cues', () => cues.setVisible(!cues.visible), 240));
    cues.setY(y + 50);
  }

  answerEcotype(e: Species) {
    if (this.stage !== 'ecotype' || this.ecotypeCorrect !== null) return;
    this.ecotypeCorrect = e === this.whale.species;
    if (this.ecotypeCorrect) {
      GameState.score += ECOTYPE_POINTS;
      GameState.log.push(`Called the ecotype: ${SPECIES_LABEL[this.whale.species]}`);
    } else sfx('wrong');
    this.ecotypeAnswered();
  }

  /** The cues this encounter actually had, for the verdict. */
  private ecotypeCues(): string[] {
    const f = this.whale.features, biggs = this.whale.species === 'biggs';
    const out: string[] = [];
    if (this.hunt?.kind === 'mammal') out.push(`they hunted a ${this.hunt.prey}`);
    if (this.hunt?.kind === 'salmon') out.push('they were chasing salmon');
    if (biggs && f.roundTip < 0.3) out.push('pointed fin tips');
    if (!biggs && f.roundTip >= 0.4) out.push('rounded fin tips');
    if (biggs && (f.saddle === 'closed' || f.saddle === 'none')) out.push('a solid gray saddle patch');
    if (!biggs && f.saddle !== 'closed' && f.saddle !== 'none') out.push('an open saddle patch');
    const n = groupMembers(this.whale.catalog.group).length;
    if (biggs && n <= 6) out.push('a small group');
    if (!biggs && n >= 5) out.push('a big, spread-out group');
    return out;
  }

  private ecotypeAnswered() {
    const kind = this.whale.species === 'biggs' ? "Bigg's" : 'Southern Residents';
    const cues = this.ecotypeCues();
    const why = cues.length ? ` Clues: ${cues.join(', ')}.` : '';
    const msg = this.ecotypeCorrect
      ? `YES! ${kind}. +${ECOTYPE_POINTS}${why}`
      : `Not quite: these are ${kind}.${why}`;
    this.feedback(msg, this.ecotypeCorrect ? 0x7fd18b : 0xf2b134);
    this.s(makeButton(this, GAME_WIDTH - 150, 505, 'Count the group ▶', () => this.countStep(), 260));
  }

  // -------------------------------------------------------------------------
  // Step 2: count the group
  // -------------------------------------------------------------------------

  /** Families on the list that have at least as many of each class as you counted. */
  fitting(): string[] {
    return this.pool.filter((key) => {
      const r = familyRoster(key);
      return CLASSES.every((c) => r[c] >= this.counts[c]);
    });
  }

  countStep() {
    this.stage = 'count';
    this.clearStep();
    this.title('STEP 2: COUNT THE GROUP');
    const intro = this.para(60, 'How many of each did you see? Count each whale once: the same whale can be in more than one photo.', { fontSize: textPx(10) });
    let y = intro.y + intro.height + 14;
    const list = this.para(0, '', { fontSize: textPx(9), color: '#bfe3f2' });
    const head = this.para(0, '', { fontSize: textPx(11) });
    const refresh = () => {
      const fit = this.fitting();
      head.setText(`Families that fit: ${fit.length} of ${this.pool.length}`);
      list.setText(fit.join(' · ') || 'None! Did you count someone twice?');
      list.setY(head.y + head.height + 6);
    };
    for (const c of CLASSES) {
      const label = this.para(y, CLASS_LABEL[c], { fontSize: textPx(12) });
      const hint = this.para(label.y + label.height + 3, CLASS_HINT[c], { fontSize: textPx(9), color: '#bfe3f2' });
      const rowH = hint.y + hint.height - y;
      const mid = y + rowH / 2;
      const num = this.s(this.add.text(PANEL_X + PANEL_W - 75, mid, String(this.counts[c]), { ...TEXT.h2 }).setOrigin(0.5));
      const bump = (d: number) => {
        this.counts[c] = Math.max(0, Math.min(9, this.counts[c] + d));
        num.setText(String(this.counts[c]));
        refresh();
      };
      this.s(makeButton(this, PANEL_X + PANEL_W - 135, mid, '−', () => bump(-1), 46));
      this.s(makeButton(this, PANEL_X + PANEL_W - 20, mid, '+', () => bump(1), 46));
      y += Math.max(rowH, 44) + 12;
    }
    head.setY(y + 6);
    refresh();
    let warn: Phaser.GameObjects.Text | null = null;
    this.s(makeButton(this, GAME_WIDTH - 150, 505, 'Done counting ▶', () => {
      if (CLASSES.every((c) => this.counts[c] === 0)) {
        warn ??= this.s(this.add.text(PANEL_X, 470, 'Count at least one whale first!', { ...TEXT.body, fontSize: textPx(10), color: '#f2b134' }));
        return;
      }
      this.familyStep();
    }, 260));
  }

  // -------------------------------------------------------------------------
  // Step 3: which family?
  // -------------------------------------------------------------------------

  familyStep() {
    this.stage = 'family';
    this.clearStep();
    this.title('STEP 3: WHICH FAMILY?');
    const fit = this.fitting();
    const intro = this.para(58, `Tap a family to compare its members with your photos. Guess ${this.familyTries + 1} of ${FAMILY_GUESSES}.`, { fontSize: textPx(10) });
    const top = intro.y + intro.height + 30;
    const colW = PANEL_W / 2;
    let rowY = top, col = 0, rowH = 0;
    fit.forEach((key) => {
      const wrong = this.wrongFamilies.has(key);
      const x = PANEL_X + col * colW + colW / 2;
      const b = this.s(makeButton(this, x, 0, `${key}${wrong ? ' ✗' : ''}`, () => !wrong && this.familyPage(key), colW - 10));
      b.setY(rowY + b.height / 2);
      if (wrong) b.setAlpha(0.45);
      this.familyButtons.push({ key, x, y: b.y });
      rowH = Math.max(rowH, b.height);
      if (++col === 2) {
        col = 0;
        rowY += rowH + 8;
        rowH = 0;
      }
    });
    if (!fit.length) this.para(top, 'No families fit your count.', { color: '#f2b134' });
    this.s(makeButton(this, PANEL_X + 100, 505, '◀ Recount', () => this.countStep(), 200));
    this.para(470, 'None of these? Maybe you counted someone twice.', { fontSize: textPx(9), color: '#bfe3f2' }, PANEL_X + 210, PANEL_W - 210);
  }

  /** A family's page in the ID guide: each member from the side, a fin close-up, the eye patch. */
  familyPage(key: string, page = 0) {
    this.stage = 'familyPage';
    this.clearStep();
    this.title(key);
    this.para(52, familySubtitle(key), { fontSize: textPx(10), color: '#bfe3f2' });
    const members = groupMembers(key).map((c) => getWhale(c.id));
    const per = 3, pages = Math.ceil(members.length / per);
    const D = this.density;
    const rowH = 112, top = 80;
    members.slice(page * per, page * per + per).forEach((m, i) => {
      const y = top + i * (rowH + 6);
      this.s(this.add.rectangle(PANEL_X, y, PANEL_W, rowH, 0xffffff).setOrigin(0));
      const born = m.birthYear ? `b. ${m.birthYear}` : '';
      // One line across the top (wraps if the bigger phone text needs it), the pictures below.
      const label = [m.id + (m.nickname ? ` "${m.nickname}"` : ''), CLASS_SHORT[whaleClass(m)], born].filter(Boolean).join(' · ');
      const lt = this.s(this.add.text(PANEL_X + 6, y + 4, label, { ...TEXT.dark, fontSize: textPx(9), wordWrap: { width: PANEL_W - 12 } }));
      const iy = lt.y + lt.height + 3, ih = y + rowH - 4 - iy;
      let x = PANEL_X + 4;
      const pic = (w: number, texKey: string) => {
        this.s(this.add.image(x, iy, texKey).setOrigin(0).setScale(1 / D));
        x += w + 4;
      };
      const sideW = Math.round(ih * 1.9);
      pic(sideW, idViewTexture(this, m.id, 'side', m.species, m.features, sideW * D, ih * D, 1, this.detail));
      pic(ih, finCloseupTexture(this, m.id, m.species, m.features, ih * D, ih * D, this.detail));
      const eyeW = PANEL_W - 8 - sideW - ih - 8;
      if (m.features.eye && eyeW > 40) pic(eyeW, idViewTexture(this, m.id, 'eye', m.species, m.features, eyeW * D, ih * D, 1, this.detail));
    });
    if (pages > 1) {
      const py = top + per * (rowH + 6) + 4;
      this.para(py + 6, `Members ${page * per + 1}–${Math.min(members.length, page * per + per)} of ${members.length}`, { fontSize: textPx(9) }, PANEL_X + 120);
      this.s(makeButton(this, PANEL_X + 40, py + 20, '◀', () => this.familyPage(key, (page + pages - 1) % pages), 60));
      this.s(makeButton(this, PANEL_X + PANEL_W - 30, py + 20, '▶', () => this.familyPage(key, (page + 1) % pages), 60));
    }
    this.s(makeButton(this, PANEL_X + 80, 505, '◀ Back', () => this.familyStep(), 150));
    this.s(makeButton(this, GAME_WIDTH - 150, 505, "It's this family ✓", () => this.guessFamily(key), 260));
  }

  guessFamily(key: string) {
    const actual = this.whale.catalog.group;
    this.familyTries++;
    this.clearStep();
    this.title('STEP 3: WHICH FAMILY?');
    if (key === actual) {
      const pts = FAMILY_POINTS[this.familyTries - 1];
      this.familyCorrect = this.familyTries === 1;
      GameState.score += pts;
      GameState.log.push(`Matched the family: ${actual}`);
      this.feedback(`YES! It's the ${actual} (${familySubtitle(actual)}). +${pts}\n\nNow, which one of them?`, 0x7fd18b);
    } else {
      this.wrongFamilies.add(key);
      sfx('wrong');
      if (this.familyTries < FAMILY_GUESSES) {
        this.feedback(`Not the ${key}. Compare again: one more guess!`, 0xf2b134);
        this.s(makeButton(this, GAME_WIDTH - 150, 505, '◀ Back to the list', () => this.familyStep(), 260));
        return;
      }
      this.familyCorrect = false;
      this.feedback(`Not the ${key} either: this is the ${actual} (${familySubtitle(actual)}).\n\nNow, which one of them?`, 0xf2b134);
    }
    this.s(makeButton(this, GAME_WIDTH - 150, 505, 'Which whale? ▶', () => this.roulette(), 260));
  }

  // -------------------------------------------------------------------------
  // Step 4: the roulette, then which whale?
  // -------------------------------------------------------------------------

  /** One of your best shots of the family (or of the humpback), weighted toward the best. */
  private choosePick(): { index: number; whale: PhotoWhale } {
    const ours = (w: PhotoWhale) => {
      if (!isOrca(this.whale) || !isRealFamily(this.whale.catalog.group)) return w.id === this.whale.id;
      return getWhale(w.id).catalog.group === this.whale.catalog.group;
    };
    const best = this.photos
      .map((p, index) => ({ index, whale: p.whales.filter((w) => ours(w) && w.q > 0.05).sort((a, b) => b.q - a.q)[0] }))
      .filter((c): c is { index: number; whale: PhotoWhale } => !!c.whale)
      .sort((a, b) => b.whale.q - a.whale.q)
      .slice(0, 3);
    if (!best.length) {
      // No usable shot of them: the burst's far, half-sunk fin of the encounter whale.
      this.photos.push(this.fallbackPhoto(undefined, 0.1));
      const index = this.photos.length - 1;
      return { index, whale: this.photos[index].whales[0] };
    }
    const weights = [3, 2, 1].slice(0, best.length);
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < best.length; i++) if ((r -= weights[i]) < 0) return best[i];
    return best[0];
  }

  roulette() {
    this.stage = 'roulette';
    this.clearStep();
    this.title(isOrca(this.whale) ? 'STEP 4: WHICH WHALE?' : 'WHO IS IT?');
    this.para(70, 'Picking one of your best shots…', { fontSize: textPx(12) });
    this.pick = this.choosePick();
    const target = this.pick.index;
    // Flick through the roll, slowing down like a wheel, and land on the pick.
    const n = this.photos.length;
    const steps: number[] = [];
    let i = this.current, delay = 60, total = 0;
    while (total < 2200 || i !== target) {
      i = (i + 1) % n;
      steps.push(i);
      total += delay;
      delay = Math.min(420, delay * 1.18);
      if (steps.length > 200) break;
    }
    if (n === 1) steps.length = 0;
    let t = 0;
    steps.forEach((idx, k) => {
      t += Math.min(420, 60 * 1.18 ** k);
      this.time.delayedCall(t, () => this.showPhoto(idx));
    });
    this.time.delayedCall(t + 450, () => this.landed());
  }

  private landed() {
    const pick = this.pick!;
    this.stage = 'whale';
    this.showPhoto(pick.index);
    this.thumbs.forEach((th) => th.img.setAlpha(th === this.thumbs[pick.index] ? 1 : 0.35));
    // A bracket around the whale to identify (unless it's the painted stand-in, framed on it already).
    if (this.photos[pick.index].key !== 'id-photo') {
      const g = this.add.graphics().setDepth(5);
      const cx = PX + pick.whale.x * PW, cy = PY + pick.whale.y * PH, r = 34, L = 12;
      g.lineStyle(3, 0xf2b134, 1);
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const x = cx + sx * r, y = cy + sy * r;
        g.lineBetween(x, y, x - sx * L, y).lineBetween(x, y, x, y - sy * L);
      }
      this.bracket = g;
    }
    this.whaleStep();
  }

  whaleStep(page = 0) {
    this.clearStep();
    const target = getWhale(this.pick!.whale.id);
    const view = viewFor(target, this.pick!.whale.view);
    const orca = isOrca(target) && isRealFamily(target.catalog.group);
    this.title(orca ? `STEP 4: WHICH OF THE ${target.catalog.group}?` : view === 'fluke' ? 'WHO IS IT? MATCH THE FLUKE' : 'WHO IS IT? CHECK THE ID GUIDE');
    this.caption.setText(`${Math.round(this.pick!.whale.q * 100)}% · ${VIEW_LABEL[view]}`);

    // The whole family (orcas), or the photographed humpback among others.
    let candidates = this.candidates ?? (orca
      ? groupMembers(target.catalog.group).map((c) => getWhale(c.id))
      : Phaser.Utils.Array.Shuffle([target, ...Phaser.Utils.Array.Shuffle(identifiable(target.species).filter((w) => w.catalog !== target.catalog)).slice(0, 5)]));
    this.candidates = candidates;
    const per = 6, pages = Math.ceil(candidates.length / per);
    candidates = candidates.slice(page * per, page * per + per);
    const D = this.density, cw = 150, ih = 118, chh = 180, gap = 8;
    let answered = false;
    candidates.forEach((c, i) => {
      const cx = PANEL_X + (i % 3) * (cw + gap), cy = 58 + Math.floor(i / 3) * (chh + gap);
      const bg = this.s(this.add.rectangle(cx, cy, cw, chh, 0xffffff).setOrigin(0).setStrokeStyle(3, PALETTE.uiAccent));
      this.s(this.add.image(cx, cy, idViewTexture(this, c.id, viewFor(c, view), c.species, c.features, cw * D, ih * D, 1, this.detail)).setOrigin(0).setScale(1 / D));
      const born = c.birthYear && isOrca(c) ? `b. ${c.birthYear}` : '';
      this.s(this.add.text(cx + cw / 2, cy + ih + (chh - ih) / 2, [c.id + (c.nickname ? ` "${c.nickname}"` : ''), born].filter(Boolean).join('\n'), { ...TEXT.dark, fontSize: textPx(9), align: 'center', wordWrap: { width: cw - 8 } }).setOrigin(0.5));
      this.whaleCards.push({ id: c.id, x: cx + cw / 2, y: cy + ih / 2 });
      bg.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
        if (answered) return;
        answered = true;
        this.reveal(c, target, view);
      });
    });
    if (pages > 1) {
      this.para(450, `${page * per + 1}–${page * per + candidates.length} of ${this.candidates.length}`, { fontSize: textPx(10) }, PANEL_X + 170);
      this.s(makeButton(this, PANEL_X + 120, 505, '◀ More', () => this.whaleStep((page + pages - 1) % pages), 150));
      this.s(makeButton(this, PANEL_X + 300, 505, 'More ▶', () => this.whaleStep((page + 1) % pages), 150));
    }
  }
  private candidates: WhaleProfile[] | null = null;

  private reveal(guess: WhaleProfile, actual: WhaleProfile, view: IdView) {
    this.stage = 'done';
    this.clearStep();
    const quality = this.pick!.whale.q;
    const correct = actual.id === guess.id;
    GameState.photos.push({ whale: actual, quality, identifiedAs: guess.id, correct, familyCorrect: this.familyCorrect ?? undefined, familyTries: this.familyTries || undefined });
    if (correct) {
      GameState.score += Math.round(100 + 200 * quality);
      GameState.addHappiness(5);
      GameState.log.push(`ID'd ${actual.id}${actual.nickname ? ` (${actual.nickname})` : ''}`);
      // The photo you made the ID from goes in the trip report, captioned with who it is.
      const key = this.photos[this.pick!.index].key;
      if (key !== 'id-photo') {
        const had = GameState.highlights.find((h) => h.key === key) ?? this.photos[this.pick!.index].highlight;
        const name = `${actual.id}${actual.nickname ? ` "${actual.nickname}"` : ''}`;
        // A plain ID shot just says who; a breach (or Colin on top) keeps its story and gains the name.
        const isPlain = (c: string) => c.includes('textbook') || c === [actual.id, actual.nickname].filter(Boolean).join(' ');
        const plain = !had || isPlain(had.caption);
        const caption = plain ? `${name}: ID'd!` : had.caption.startsWith(actual.id) ? `${had.caption} (ID'd!)` : `${had.caption} (${actual.id} ID'd!)`;
        // It stands in for this encounter's plain shots of the same whale.
        const roll = key.split('-')[1];
        GameState.highlights = GameState.highlights.filter((h) => h.key === key || h.key.split('-')[1] !== roll || !isPlain(h.caption));
        GameState.keepHighlight({ key, caption, score: Math.max(had?.score ?? 0, 70 + 30 * quality) + 5 });
      }
    }
    this.title(correct ? 'IDENTIFIED!' : 'NOT QUITE');
    const D = this.density;
    // The right answer's card, to compare with the photo.
    this.s(this.add.rectangle(PANEL_X, 58, 200, 150, 0xffffff).setOrigin(0));
    this.s(this.add.image(PANEL_X, 58, idViewTexture(this, actual.id, viewFor(actual, view), actual.species, actual.features, 200 * D, 150 * D, 1, this.detail)).setOrigin(0).setScale(1 / D));
    this.s(this.add.text(PANEL_X + 214, 62, `${actual.id}${actual.nickname ? `\n"${actual.nickname}"` : ''}\n${SPECIES_LABEL[actual.species]}\n${actual.group}${actual.birthYear ? `\nborn ${actual.birthYear} (${GAME_YEAR - actual.birthYear})` : ''}`, { ...TEXT.body, fontSize: textPx(10), lineSpacing: 5, wordWrap: { width: PANEL_W - 214 } }));
    const both = correct && this.familyCorrect !== false;
    const msg = correct
      ? `${both ? 'YES!' : 'Got there!'} That's ${actual.id}${actual.nickname ? ` "${actual.nickname}"` : ''}.\n\n${actual.fact}${familyLine(actual)}`
      : `That was ${actual.id}, not ${guess.id}. ${HINT[view]}`;
    this.feedback(msg, correct ? 0x7fd18b : 0xf2b134);
    this.s(makeButton(this, GAME_WIDTH - 150, 505, 'Back to work', () => {
      this.scene.stop();
      this.scene.resume(SCENES.Boat);
    }, 240));
  }
}
