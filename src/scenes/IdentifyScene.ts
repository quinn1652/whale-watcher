import Phaser from 'phaser';
import { fitToDesign } from '../ui/fit';
import { GAME_HEIGHT, GAME_WIDTH, PALETTE, SCENES, TEXT } from '../config';
import { SPECIES_LABEL, WHALES, getWhale, type WhaleProfile } from '../data/whales';
import { mother, spokenId } from '../data/catalog';

/** "Mom: T137 'Loon'" from the catalog, when the mother is known. */
function familyLine(w: WhaleProfile): string {
  const m = mother(w.catalog.id);
  if (!m) return '';
  const id = m.species === 'biggs' ? spokenId(m.id) : m.id;
  return `\nMom: ${id}${m.names[0] ? ` "${m.names[0]}"` : ''}`;
}
import { CLOSEUP_PX, paintSea, paintSky, paintSplash, paintWhale } from '../art/whaleArt';
import { canvasTexture, rng } from '../art/pixelKit';
import { GameState } from '../state/GameState';
import { makeButton } from '../ui/widgets';

/**
 * IDENTIFY (overlay, follows the Photo overlay): compare your photo against ID-guide cards and pick the match.
 * Low-quality photos are partly hidden by splash, making it harder.
 *
 * TODO ideas: a real flip-through ID catalog (like the paper guides on the boat),
 * zoom/magnifier on your photo, "unknown — send to Center for Whale Research" option,
 * species step first (Resident vs Bigg's) before the individual.
 */
export class IdentifyScene extends Phaser.Scene {
  constructor() {
    super(SCENES.Identify);
  }

  create(data: { whaleId: string; quality: number }) {
    fitToDesign(this, { backdrop: PALETTE.uiPanel });
    const whale = getWhale(data.whaleId);
    const width = GAME_WIDTH, height = GAME_HEIGHT;
    this.add.rectangle(0, 0, width, height, PALETTE.uiPanel).setOrigin(0);
    this.add.text(width / 2, 28, 'WHO IS IT? CHECK THE ID GUIDE', TEXT.h2).setOrigin(0.5);

    // Your photo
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
      const r = rng(Math.round(data.quality * 1000) + 17);
      if (data.quality < 0.7) {
        // Splash obscuring the photo — worse photos hide more.
        const blobs = Math.round((1 - data.quality) * 10);
        for (let i = 0; i < blobs; i++) paintSplash(ctx, 30 + r() * (aw - 60), 30 + r() * 70, 25 + r() * 30, 15 + r() * 20);
      }
    });
    this.add.rectangle(px - 6, py - 6, pw + 12, ph + 12, 0xffffff).setOrigin(0);
    this.add.image(px, py, 'id-photo').setOrigin(0).setScale(S);
    this.add.text(px, py + ph + 10, `PHOTO QUALITY: ${Math.round(data.quality * 100)}%`, TEXT.body);

    // Candidate cards: the right answer + up to 2 others (same species first).
    const sameSpecies = WHALES.filter((w) => w.species === whale.species && w.id !== whale.id);
    const others = WHALES.filter((w) => w.species !== whale.species);
    const decoys = Phaser.Utils.Array.Shuffle([...sameSpecies]).concat(Phaser.Utils.Array.Shuffle([...others])).slice(0, 2);
    const cards = Phaser.Utils.Array.Shuffle([whale, ...decoys]);

    let answered = false;
    cards.forEach((c, i) => {
      const cx = 470 + i * 160, cy = 70;
      const bg = this.add.rectangle(cx, cy, 145, 200, 0xffffff).setOrigin(0).setStrokeStyle(3, PALETTE.uiAccent);
      const key = `id-card-${c.id}`;
      if (!this.textures.exists(key)) {
        canvasTexture(this, key, 72, 70, (ctx) => paintWhale(ctx, c.species, c.features, 36, 60, 0.6, 0.6));
      }
      this.add.image(cx, cy, key).setOrigin(0).setScale(CLOSEUP_PX);
      this.add.rectangle(cx + 4, cy + 140, 137, 2, PALETTE.uiAccent).setOrigin(0);
      this.add.text(cx + 72, cy + 160, c.id + (c.nickname ? `\n"${c.nickname}"` : ''), { ...TEXT.dark, fontSize: '11px', align: 'center' }).setOrigin(0.5);
      bg.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
        if (answered) return;
        answered = true;
        this.reveal(whale, c, data.quality);
      });
    });
  }

  private reveal(actual: WhaleProfile, guess: WhaleProfile, quality: number) {
    const width = GAME_WIDTH;
    const correct = actual.id === guess.id;
    GameState.photos.push({ whale: actual, quality, identifiedAs: guess.id, correct });
    if (correct) {
      GameState.score += Math.round(100 + 200 * quality);
      GameState.addHappiness(5);
      GameState.log.push(`ID'd ${actual.id}${actual.nickname ? ` (${actual.nickname})` : ''}`);
    }
    const msg = correct
      ? `YES! That's ${actual.id}${actual.nickname ? ` "${actual.nickname}"` : ''}, a ${SPECIES_LABEL[actual.species]} (${actual.group}).\n\n${actual.fact}${familyLine(actual)}`
      : `NOT QUITE — that was ${actual.id}. Look closely at the nicks and the saddle patch!`;
    this.add.rectangle(470, 290, width - 490, 200, PALETTE.uiPanel).setOrigin(0).setStrokeStyle(2, 0xffffff);
    this.add.text(485, 300, msg, { ...TEXT.body, fontSize: '11px', wordWrap: { width: width - 520 } });
    makeButton(this, width - 170, 505, 'Back to work', () => {
      this.scene.stop();
      this.scene.resume(SCENES.Boat);
    }, 240);
  }
}
