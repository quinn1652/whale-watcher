import Phaser from 'phaser';
import { fitToDesign } from '../ui/fit';
import { GAME_HEIGHT, GAME_WIDTH, PALETTE, SCENES, TEXT } from '../config';
import { SPECIES_LABEL, WHALES, getWhale, type WhaleProfile } from '../data/whales';
import { drawWaterline, drawWhaleBack } from '../art/whaleArt';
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
    this.add.rectangle(px, py, pw, ph, PALETTE.skyBottom).setOrigin(0).setStrokeStyle(6, 0xffffff);
    const g = this.add.graphics();
    drawWhaleBack(g, whale.species, whale.features, px + pw / 2 + 40, py + 190, 0.9);
    drawWaterline(g, px, py + 200, pw, ph - 200);
    if (data.quality < 0.7) {
      // Splash/blur obscuring the photo — worse photos hide more.
      const blobs = Math.round((1 - data.quality) * 10);
      g.fillStyle(PALETTE.foam, 0.85);
      for (let i = 0; i < blobs; i++) {
        g.fillEllipse(px + Phaser.Math.Between(60, pw - 60), py + Phaser.Math.Between(60, 200), Phaser.Math.Between(50, 110), Phaser.Math.Between(30, 70));
      }
    }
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
      const cg = this.add.graphics();
      drawWhaleBack(cg, c.species, c.features, cx + 72, cy + 125, 0.55, 0.6);
      cg.fillStyle(0xffffff, 1).fillRect(cx, cy + 140, 145, 60);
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
      ? `YES! That's ${actual.id}${actual.nickname ? ` "${actual.nickname}"` : ''}, a ${SPECIES_LABEL[actual.species]} (${actual.group}).\n\n${actual.fact}`
      : `NOT QUITE — that was ${actual.id}. Look closely at the nicks and the saddle patch!`;
    this.add.rectangle(470, 290, width - 490, 200, PALETTE.uiPanel).setOrigin(0).setStrokeStyle(2, 0xffffff);
    this.add.text(485, 300, msg, { ...TEXT.body, fontSize: '11px', wordWrap: { width: width - 520 } });
    makeButton(this, width - 170, 505, 'Back to work', () => {
      this.scene.stop();
      this.scene.resume(SCENES.Boat);
    }, 240);
  }
}
