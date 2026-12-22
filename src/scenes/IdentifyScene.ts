import Phaser from 'phaser';
import { designZoom, fitToDesign } from '../ui/fit';
import { GAME_HEIGHT, GAME_WIDTH, PALETTE, SCENES, TEXT, textPx } from '../config';
import { SPECIES_LABEL, VIEW_LABEL, getWhale, identifiable, viewFor, type IdView, type WhaleProfile } from '../data/whales';
import { GROUPS, findWhale, groupMembers, mother, spokenId } from '../data/catalog';
import { idViewTexture, paintPhoto, shotFaults, shotFromQuality, type PhotoShot } from '../art/whaleArt';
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

/** "J pod · Loon's family · 5 whales": the line under a family's name (`pod: false` on the small cards). */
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

/** Right-hand panel where the steps lay out their cards. */
const PANEL_X = 460;

/** What to look at when comparing, per view. */
const HINT: Record<IdView, string> = {
  side: 'Compare the nicks in the fin and the shape of the saddle patch!',
  eye: 'Compare the eye patch: its size, how long it is, and the shape of its ends!',
  fluke: 'Compare the black-and-white pattern and the ragged trailing edge!',
};

/**
 * IDENTIFY (overlay, follows the Photo overlay). Like on the water, in two steps:
 *  1. Which family? Orcas travel in matrilines, so a naturalist first matches the group
 *     (each card shows a few of its members). Humpbacks skip this step.
 *  2. Which whale? The photographed whale's own family members (plus others if the
 *     family is small), each shown the same way as the photo: fin + saddle patch, eye
 *     patch, or fluke underside.
 * The photo is the shot as it was taken (`PhotoShot`): bad timing sinks the fin, bad aim
 * cuts it off at the edge, distance blurs it, a breach smears it. That makes both steps harder.
 *
 * The cards on screen are exposed for `npm run verify` as `familyCards` / `whaleCards`.
 */
export class IdentifyScene extends Phaser.Scene {
  private whale!: WhaleProfile;
  private quality = 0;
  private shot!: PhotoShot;
  /** Which feature the photo shows. */
  view: IdView = 'side';
  /** Objects of the current step; cleared when the next step starts. */
  private stepObjects: Phaser.GameObjects.GameObject[] = [];
  private familyCorrect: boolean | null = null;
  /**
   * Texture pixels per design pixel for the photo and the ID cards. They're painted from the
   * whales' data, so they can be as sharp as the screen: telling fins apart is the whole game.
   */
  density = 1;
  /** How much finer than the boat-world art pixel (2 design px) that is. */
  private get detail() {
    return 2 * this.density;
  }
  familyCards: { key: string; x: number; y: number }[] = [];
  whaleCards: { id: string; x: number; y: number }[] = [];

  constructor() {
    super(SCENES.Identify);
  }

  create(data: { whaleId: string; quality: number; view?: string; shot?: PhotoShot }) {
    fitToDesign(this, { backdrop: PALETTE.uiPanel });
    this.whale = getWhale(data.whaleId);
    this.quality = data.quality;
    this.shot = data.shot ?? shotFromQuality(data.quality);
    this.view = viewFor(this.whale, data.view ?? (this.whale.features.fluke ? 'fluke' : 'side'));
    this.density = Math.min(2, Math.max(1, Math.ceil(designZoom(this) - 0.01)));
    this.stepObjects = [];
    this.familyCorrect = null;
    this.familyCards = [];
    this.whaleCards = [];
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, PALETTE.uiPanel).setOrigin(0);
    this.drawPhoto();
    if (isOrca(this.whale) && isRealFamily(this.whale.catalog.group)) this.familyStep();
    else this.whaleStep();
  }

  /**
   * A photo or card image `w`×`h` design px at (x, y), from a texture painted at `density`.
   * Smooth filtering when the screen doesn't show it at a whole number of pixels per texel.
   */
  private sharpImage(x: number, y: number, key: string) {
    const img = this.add.image(x, y, key).setOrigin(0).setScale(1 / this.density);
    const ratio = designZoom(this) * img.scale;
    if (Math.abs(ratio - Math.round(ratio)) > 0.01) img.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    return img;
  }

  /** Keep an object for the current step only. */
  private s<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.stepObjects.push(o);
    return o;
  }

  private clearStep() {
    this.stepObjects.forEach((o) => o.destroy());
    this.stepObjects = [];
  }

  private drawPhoto() {
    const whale = this.whale, quality = this.quality;
    const px = 40, py = 70, pw = 380, ph = 260;
    // Painted at screen sharpness (see `density`), not the chunky boat-world pixel size.
    const aw = pw * this.density, ah = ph * this.density;
    if (this.textures.exists('id-photo')) this.textures.remove('id-photo');
    canvasTexture(this, 'id-photo', aw, ah, (ctx) => {
      const zoom = { side: 0.8, eye: 0.75, fluke: 0.95 }[this.view];
      paintPhoto(ctx, this.view, whale.species, whale.features, 0, 0, aw, ah, zoom, this.shot, 3, this.detail);
    });
    this.add.rectangle(px - 6, py - 6, pw + 12, ph + 12, 0xffffff).setOrigin(0);
    this.sharpImage(px, py, 'id-photo');
    const q = this.add.text(px, py + ph + 10, `PHOTO QUALITY: ${Math.round(quality * 100)}%`, TEXT.body);
    const shows = this.add.text(px, q.y + q.height + 6, `SHOWS: ${VIEW_LABEL[this.view].toUpperCase()}`, { ...TEXT.body, fontSize: textPx(10) });
    const faults = shotFaults(this.shot);
    if (faults.length) {
      this.add.text(px, shows.y + shows.height + 6, faults.join(' · '), { ...TEXT.body, fontSize: textPx(10), color: '#f2b134', wordWrap: { width: pw } });
    }
  }

  // -------------------------------------------------------------------------
  // Step 1: which family?
  // -------------------------------------------------------------------------

  private familyStep() {
    const actual = this.whale.catalog.group;
    this.s(this.add.text(GAME_WIDTH / 2, 28, 'STEP 1: WHICH FAMILY IS THIS?', TEXT.h2).setOrigin(0.5));

    const decoys = Phaser.Utils.Array.Shuffle(
      GROUPS.filter((g) => g.species === this.whale.species && g.key !== actual && isRealFamily(g.key) && groupMembers(g.key).length > 0),
    ).slice(0, 2).map((g) => g.key);
    const keys = Phaser.Utils.Array.Shuffle([actual, ...decoys]);

    // One row per family: its name on the left, two of its members' ID views on the right,
    // shown the same way as the photo so the marks can be compared.
    const cw = GAME_WIDTH - PANEL_X - 20, ch = 100, tw = 140, th = 92;
    let answered = false;
    keys.forEach((key, i) => {
      const x = PANEL_X, y = 56 + i * (ch + 10);
      const bg = this.s(this.add.rectangle(x, y, cw, ch, 0xffffff).setOrigin(0).setStrokeStyle(3, PALETTE.uiAccent));
      const textW = cw - 2 * (tw + 6) - 20;
      const name = this.s(this.add.text(x + 10, y + 8, key, { ...TEXT.dark, fontSize: textPx(14) }));
      this.s(this.add.text(x + 10, name.y + name.height + 4, familySubtitle(key, false), { ...TEXT.dark, fontSize: textPx(8), wordWrap: { width: textW } }));

      // The photographed whale is always among its family's (they're who you'd see together).
      let members = groupMembers(key).map((c) => getWhale(c.id));
      if (key === actual) members = [this.whale, ...members.filter((m) => m.catalog !== this.whale.catalog)];
      const shown = (key === actual ? [members[0], ...Phaser.Utils.Array.Shuffle(members.slice(1))] : Phaser.Utils.Array.Shuffle([...members])).slice(0, 2);
      Phaser.Utils.Array.Shuffle(shown).forEach((m, j) => {
        const ix = x + cw - (2 - j) * (tw + 6) - 4;
        const D = this.density;
        this.s(this.sharpImage(ix, y + 4, idViewTexture(this, m.id, viewFor(m, this.view), m.species, m.features, tw * D, th * D, 1, this.detail)));
      });

      this.familyCards.push({ key, x: x + cw / 2, y: y + ch / 2 });
      bg.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
        if (answered) return;
        answered = true;
        this.familyAnswer(key);
      });
    });
  }

  private familyAnswer(guess: string) {
    const actual = this.whale.catalog.group;
    this.familyCorrect = guess === actual;
    if (this.familyCorrect) {
      GameState.score += 50;
      GameState.log.push(`Matched the family: ${actual}`);
    }
    const msg = this.familyCorrect
      ? `YES! That's the ${actual}. Now, which one of them?`
      : `NOT QUITE: this whale is one of the ${actual} (${familySubtitle(actual)}). Now, which one?`;
    this.s(this.add.rectangle(PANEL_X, 390, GAME_WIDTH - PANEL_X - 20, 80, PALETTE.uiPanel).setOrigin(0).setStrokeStyle(2, 0xffffff));
    this.s(this.add.text(PANEL_X + 14, 402, msg, { ...TEXT.body, fontSize: textPx(11), wordWrap: { width: GAME_WIDTH - PANEL_X - 50 } }));
    this.s(makeButton(this, GAME_WIDTH - 150, 505, 'Which whale? ▶', () => {
      this.clearStep();
      this.whaleStep();
    }, 260));
  }

  // -------------------------------------------------------------------------
  // Step 2: which whale?
  // -------------------------------------------------------------------------

  private whaleStep() {
    const whale = this.whale;
    const orca = isOrca(whale);
    const title = orca ? `STEP 2: WHICH OF THE ${whale.catalog.group}?` : this.view === 'fluke' ? 'WHO IS IT? MATCH THE FLUKE' : 'WHO IS IT? CHECK THE ID GUIDE';
    this.s(this.add.text(GAME_WIDTH / 2, 28, title, TEXT.h2).setOrigin(0.5));

    // The whale's own relatives first, then other whales of its species if the family is small.
    const family = orca
      ? Phaser.Utils.Array.Shuffle(groupMembers(whale.catalog.group).filter((c) => c !== whale.catalog)).map((c) => getWhale(c.id))
      : [];
    const sameSpecies = Phaser.Utils.Array.Shuffle(identifiable(whale.species).filter((w) => w.catalog !== whale.catalog && !family.includes(w)));
    const decoys = [...family, ...sameSpecies].slice(0, 2);
    const cards = Phaser.Utils.Array.Shuffle([whale, ...decoys]);

    let answered = false;
    cards.forEach((c, i) => {
      const cx = 470 + i * 160, cy = 70;
      const bg = this.s(this.add.rectangle(cx, cy, 145, 200, 0xffffff).setOrigin(0).setStrokeStyle(3, PALETTE.uiAccent));
      // Every card shows the same feature as the photo, like flipping to that page of the guide.
      const D = this.density;
      const key = idViewTexture(this, c.id, viewFor(c, this.view), c.species, c.features, 144 * D, 140 * D, 1, this.detail);
      this.s(this.sharpImage(cx, cy, key));
      this.s(this.add.rectangle(cx + 4, cy + 140, 137, 2, PALETTE.uiAccent).setOrigin(0));
      this.s(this.add.text(cx + 72, cy + 160, c.id + (c.nickname ? `\n"${c.nickname}"` : ''), { ...TEXT.dark, fontSize: textPx(11), align: 'center' }).setOrigin(0.5));
      this.whaleCards.push({ id: c.id, x: cx + 72, y: cy + 100 });
      bg.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
        if (answered) return;
        answered = true;
        this.reveal(c);
      });
    });
  }

  private reveal(guess: WhaleProfile) {
    const actual = this.whale, quality = this.quality;
    const width = GAME_WIDTH;
    const correct = actual.id === guess.id;
    GameState.photos.push({ whale: actual, quality, identifiedAs: guess.id, correct, familyCorrect: this.familyCorrect ?? undefined });
    if (correct) {
      GameState.score += Math.round(100 + 200 * quality);
      GameState.addHappiness(5);
      GameState.log.push(`ID'd ${actual.id}${actual.nickname ? ` (${actual.nickname})` : ''}`);
    }
    const both = correct && this.familyCorrect !== false;
    const msg = correct
      ? `${both ? 'YES!' : 'Got there!'} That's ${actual.id}${actual.nickname ? ` "${actual.nickname}"` : ''}, a ${SPECIES_LABEL[actual.species]} (${actual.group}).\n\n${actual.fact}${familyLine(actual)}`
      : `NOT QUITE: that was ${actual.id}. ${HINT[this.view]}`;
    this.s(this.add.rectangle(470, 290, width - 490, 200, PALETTE.uiPanel).setOrigin(0).setStrokeStyle(2, 0xffffff));
    this.s(this.add.text(485, 300, msg, { ...TEXT.body, fontSize: textPx(11), wordWrap: { width: width - 520 } }));
    this.s(makeButton(this, width - 170, 505, 'Back to work', () => {
      this.scene.stop();
      this.scene.resume(SCENES.Boat);
    }, 240));
  }
}
