import Phaser from 'phaser';
import { fitToDesign } from '../ui/fit';
import { GAME_HEIGHT, GAME_WIDTH, PALETTE, SCENES, TEXT, textPx } from '../config';
import { GameState } from '../state/GameState';
import { makeButton, panel } from '../ui/widgets';

/** End-of-trip recap — like the sightings report naturalists file after a tour. */
export class SummaryScene extends Phaser.Scene {
  constructor() {
    super(SCENES.Summary);
  }

  create() {
    fitToDesign(this, { backdrop: PALETTE.seaDark });
    const width = GAME_WIDTH, height = GAME_HEIGHT;
    this.add.tileSprite(-width, -height, width * 1.5, height * 1.5, 'sea').setOrigin(0).setScale(2);
    panel(this, 40, 30, width - 80, height - 110);
    this.add.sprite(130, 200, 'sam', 'down0').setScale(3);

    const ids = GameState.photos.filter((p) => p.correct).map((p) => p.whale.id);
    this.add.text(width / 2, 70, 'TRIP REPORT', TEXT.title).setOrigin(0.5);
    const lines = [
      `SCORE: ${GameState.score}`,
      `SASS STARS: ${GameState.stars ? '⭐'.repeat(GameState.stars) : 'none (so professional!)'}`,
      `WHALES ID'D: ${ids.length ? ids.join(', ') : 'none (it happens!)'}`,
      `GUEST HAPPINESS: ${GameState.passengerHappiness}/100`,
      `CAPTAIN MORALE: ${GameState.captainMorale}/100`,
      '',
      ...GameState.log.slice(-8).map((l) => `- ${l}`),
    ];
    this.add.text(230, 120, lines.join('\n'), { ...TEXT.body, fontSize: textPx(11), wordWrap: { width: width - 300 } });

    makeButton(this, width / 2, height - 40, 'Another trip!', () => this.scene.start(SCENES.Title));
  }
}
