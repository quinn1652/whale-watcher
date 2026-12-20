import Phaser from 'phaser';
import { fitToDesign } from '../ui/fit';
import { GAME_HEIGHT, GAME_WIDTH, PALETTE, SCENES, TEXT } from '../config';
import { SPECIES_LABEL, WHALES, getWhale, type WhaleProfile } from '../data/whales';
import { GROUPS, findWhale, groupMembers, mother, spokenId } from '../data/catalog';
import { CLOSEUP_PX, paintSea, paintSky, paintSplash, paintWhale, whaleCanvasSize } from '../art/whaleArt';
import { canvasTexture, rng } from '../art/pixelKit';
import { GameState } from '../state/GameState';
import { makeButton } from '../ui/widgets';

/** "Mom: T137 'Loon'" from the catalog, when the mother is known. */
function familyLine(w: WhaleProfile): string {
  const m = mother(w.catalog.id);
  if (!m) return '';
  const id = m.species === 'biggs' ? spokenId(m.id) : m.id;
  return `\nMom: ${id}${m.names[0] ? ` "${m.names[0]}"` : ''}`;
}

/** "Loon's family" / "J pod" — the line under a family's name on its card. */
function familySubtitle(key: string): string {
  const g = GROUPS.find((x) => x.key === key);
  const boss = g?.matriarch ? findWhale(g.matriarch) : undefined;
  const parts: string[] = [];
  if (g?.pod) parts.push(`${g.pod} pod`);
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

/**
 * IDENTIFY (overlay, follows the Photo overlay). Like on the water, in two steps:
 *  1. Which family? Orcas travel in matrilines, so a naturalist first matches the group
 *     (each card shows a few of its members' fins). Humpbacks and grays skip this step.
 *  2. Which whale? The photographed whale's own family members (plus others if the
 *     family is small): telling relatives apart by nicks and saddle patch.
 * Low-quality photos are partly hidden by splash, making both harder.
 *
 * The cards on screen are exposed for `npm run verify` as `familyCards` / `whaleCards`.
 */
export class IdentifyScene extends Phaser.Scene {
  private whale!: WhaleProfile;
  private quality = 0;
  /** Objects of the current step; cleared when the next step starts. */
  private stepObjects: Phaser.GameObjects.GameObject[] = [];
  private familyCorrect: boolean | null = null;
  familyCards: { key: string; x: number; y: number }[] = [];
  whaleCards: { id: string; x: number; y: number }[] = [];

  constructor() {
    super(SCENES.Identify);
  }

  create(data: { whaleId: string; quality: number }) {
    fitToDesign(this, { backdrop: PALETTE.uiPanel });
    this.whale = getWhale(data.whaleId);
    this.quality = data.quality;
    this.stepObjects = [];
    this.familyCorrect = null;
    this.familyCards = [];
    this.whaleCards = [];
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, PALETTE.uiPanel).setOrigin(0);
    this.drawPhoto();
    if (isOrca(this.whale) && isRealFamily(this.whale.catalog.group)) this.familyStep();
    else this.whaleStep();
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
    // The photo is painted at art resolution (same pixel size as the boat world) and scaled up.
    const S = CLOSEUP_PX;
    const aw = pw / S, ah = ph / S, horizon = 100;
    if (this.textures.exists('id-photo')) this.textures.remove('id-photo');
    canvasTexture(this, 'id-photo', aw, ah, (ctx) => {
      paintSky(ctx, 0, 0, aw, horizon, 3);
      paintWhale(ctx, whale.species, whale.features, Math.round((pw / 2 + 40) / S), 92, 0.9);
      paintSea(ctx, 0, horizon, aw, ah - horizon, 5);
      paintSplash(ctx, (pw / 2 + 40) / S, horizon + 1, 40, 4);
      const r = rng(Math.round(quality * 1000) + 17);
      if (quality < 0.7) {
        // Splash obscuring the photo — worse photos hide more.
        const blobs = Math.round((1 - quality) * 10);
        for (let i = 0; i < blobs; i++) paintSplash(ctx, 30 + r() * (aw - 60), 30 + r() * 70, 25 + r() * 30, 15 + r() * 20);
      }
    });
    this.add.rectangle(px - 6, py - 6, pw + 12, ph + 12, 0xffffff).setOrigin(0);
    this.add.image(px, py, 'id-photo').setOrigin(0).setScale(S);
    this.add.text(px, py + ph + 10, `PHOTO QUALITY: ${Math.round(quality * 100)}%`, TEXT.body);
  }

  /** Small whole-whale thumbnail for a family card. */
  private thumb(w: WhaleProfile) {
    const key = `id-thumb-${w.id}`;
    const scale = 0.3, body = 0.4;
    if (!this.textures.exists(key)) {
      const { w: tw, h: th, ox, oy } = whaleCanvasSize(w.species, w.features, scale, body);
      canvasTexture(this, key, tw, th, (ctx) => paintWhale(ctx, w.species, w.features, ox, oy, scale, body));
    }
    return key;
  }

  // -------------------------------------------------------------------------
  // Step 1: which family?
  // -------------------------------------------------------------------------

  private familyStep() {
    const actual = this.whale.catalog.group;
    this.s(this.add.text(GAME_WIDTH / 2, 28, 'STEP 1: WHICH FAMILY IS THIS?', TEXT.h2).setOrigin(0.5));

    const decoys = Phaser.Utils.Array.Shuffle(
      GROUPS.filter((g) => g.species === this.whale.species && g.key !== actual && isRealFamily(g.key) && groupMembers(g.key).length > 0),
    ).slice(0, 3).map((g) => g.key);
    const keys = Phaser.Utils.Array.Shuffle([actual, ...decoys]);

    const cw = 230, ch = 150;
    let answered = false;
    keys.forEach((key, i) => {
      const x = PANEL_X + (i % 2) * (cw + 12), y = 62 + Math.floor(i / 2) * (ch + 12);
      const bg = this.s(this.add.rectangle(x, y, cw, ch, 0xffffff).setOrigin(0).setStrokeStyle(3, PALETTE.uiAccent));
      this.s(this.add.text(x + 10, y + 8, key, { ...TEXT.dark, fontSize: '14px' }));
      this.s(this.add.text(x + 10, y + 28, familySubtitle(key), { ...TEXT.dark, fontSize: '8px', wordWrap: { width: cw - 20 } }));

      // A few members' fins: the photographed whale is always among its family's (they're who you'd see together).
      let members = groupMembers(key).map((c) => getWhale(c.id));
      if (key === actual) members = [this.whale, ...members.filter((m) => m.catalog !== this.whale.catalog)];
      const shown = (key === actual ? [members[0], ...Phaser.Utils.Array.Shuffle(members.slice(1))] : Phaser.Utils.Array.Shuffle([...members]))
        .slice(0, 3);
      Phaser.Utils.Array.Shuffle(shown).forEach((m, j) => {
        const img = this.s(this.add.image(x + 42 + j * 72, y + ch - 8, this.thumb(m)).setOrigin(0.5, 1).setScale(CLOSEUP_PX));
        if (img.displayWidth > 70) img.setScale((CLOSEUP_PX * 70) / img.displayWidth);
      });
      if (members.length > 3) this.s(this.add.text(x + cw - 8, y + 8, `+${members.length - 3}`, { ...TEXT.dark, fontSize: '10px' }).setOrigin(1, 0));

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
    this.s(this.add.text(PANEL_X + 14, 402, msg, { ...TEXT.body, fontSize: '11px', wordWrap: { width: GAME_WIDTH - PANEL_X - 50 } }));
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
    this.s(this.add.text(GAME_WIDTH / 2, 28, orca ? `STEP 2: WHICH OF THE ${whale.catalog.group}?` : 'WHO IS IT? CHECK THE ID GUIDE', TEXT.h2).setOrigin(0.5));

    // The whale's own relatives first, then the roster (same species first) if the family is small.
    const family = orca
      ? Phaser.Utils.Array.Shuffle(groupMembers(whale.catalog.group).filter((c) => c !== whale.catalog)).map((c) => getWhale(c.id))
      : [];
    const sameSpecies = Phaser.Utils.Array.Shuffle(WHALES.filter((w) => w.species === whale.species && w.catalog !== whale.catalog && !family.includes(w)));
    const others = Phaser.Utils.Array.Shuffle(WHALES.filter((w) => w.species !== whale.species));
    const decoys = [...family, ...sameSpecies, ...others].slice(0, 2);
    const cards = Phaser.Utils.Array.Shuffle([whale, ...decoys]);

    let answered = false;
    cards.forEach((c, i) => {
      const cx = 470 + i * 160, cy = 70;
      const bg = this.s(this.add.rectangle(cx, cy, 145, 200, 0xffffff).setOrigin(0).setStrokeStyle(3, PALETTE.uiAccent));
      const key = `id-card-${c.id}`;
      if (!this.textures.exists(key)) {
        canvasTexture(this, key, 72, 70, (ctx) => paintWhale(ctx, c.species, c.features, 36, 60, 0.6, 0.6));
      }
      this.s(this.add.image(cx, cy, key).setOrigin(0).setScale(CLOSEUP_PX));
      this.s(this.add.rectangle(cx + 4, cy + 140, 137, 2, PALETTE.uiAccent).setOrigin(0));
      this.s(this.add.text(cx + 72, cy + 160, c.id + (c.nickname ? `\n"${c.nickname}"` : ''), { ...TEXT.dark, fontSize: '11px', align: 'center' }).setOrigin(0.5));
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
      : `NOT QUITE: that was ${actual.id}. Look closely at the nicks and the saddle patch!`;
    this.s(this.add.rectangle(470, 290, width - 490, 200, PALETTE.uiPanel).setOrigin(0).setStrokeStyle(2, 0xffffff));
    this.s(this.add.text(485, 300, msg, { ...TEXT.body, fontSize: '11px', wordWrap: { width: width - 520 } }));
    this.s(makeButton(this, width - 170, 505, 'Back to work', () => {
      this.scene.stop();
      this.scene.resume(SCENES.Boat);
    }, 240));
  }
}
