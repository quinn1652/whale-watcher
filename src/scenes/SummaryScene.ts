import Phaser from 'phaser';
import { SCENES, TEXT } from '../config';
import { GameState } from '../state/GameState';
import { makeButton, panel } from '../ui/widgets';

/** End-of-trip recap — like the sightings report naturalists file after a tour. */
export class SummaryScene extends Phaser.Scene {
  constructor() {
    super(SCENES.Summary);
  }

  create() {
    const { width, height } = this.scale;
    this.add.tileSprite(0, 0, width / 4, height / 4, 'sea').setOrigin(0).setScale(4);
    panel(this, 40, 30, width - 80, height - 110);
    this.add.sprite(130, 200, 'sam', 'down0').setScale(6);

    const ids = GameState.photos.filter((p) => p.correct).map((p) => p.whale.id);
    this.add.text(width / 2, 70, 'TRIP REPORT', TEXT.title).setOrigin(0.5);
    const lines = [
      `SCORE: ${GameState.score}`,
      `WHALES ID'D: ${ids.length ? ids.join(', ') : 'none (it happens!)'}`,
      `GUEST HAPPINESS: ${GameState.passengerHappiness}/100`,
      `CAPTAIN MORALE: ${GameState.captainMorale}/100`,
      '',
      ...GameState.log.slice(-8).map((l) => `- ${l}`),
    ];
    this.add.text(230, 120, lines.join('\n'), { ...TEXT.body, fontSize: '11px', wordWrap: { width: width - 300 } });

    makeButton(this, width / 2, height - 40, 'Another trip!', () => this.scene.start(SCENES.Title));
  }
}
