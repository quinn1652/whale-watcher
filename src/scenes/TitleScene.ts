import Phaser from 'phaser';
import { fitToDesign } from '../ui/fit';
import { GAME_HEIGHT, GAME_WIDTH, PALETTE, SCENES, TEXT, textPx } from '../config';
import { GameState } from '../state/GameState';
import { hint, needsHomeScreen } from '../ui/touch';
import { giftUnlocked } from '../state/save';
import { makeButton, musicToggle } from '../ui/widgets';
import { pageMusic } from '../audio/music';

export class TitleScene extends Phaser.Scene {
  private sea!: Phaser.GameObjects.TileSprite;

  constructor() {
    super(SCENES.Title);
  }

  create() {
    fitToDesign(this, { backdrop: PALETTE.seaDark });
    pageMusic(this, false); // leaving it, the trip's "yaaay" takes over
    const width = GAME_WIDTH, height = GAME_HEIGHT;
    this.sea = this.add.tileSprite(-width, -height, width * 1.5, height * 1.5, 'sea').setOrigin(0).setScale(2);

    this.add.sprite(width / 2 - 120, height / 2 + 70, 'orca').setScale(2);
    const sam = this.add.sprite(width / 2 + 150, height / 2 + 90, 'sam', 'down0').setScale(3);
    sam.anims.play('sam-walk-down');

    this.add.text(width / 2, 100, 'WHALE WATCHER', TEXT.title).setOrigin(0.5);
    this.add.text(width / 2, 160, 'A Day in the Life of Sam the Naturalist', { ...TEXT.h2, fontSize: textPx(14) }).setOrigin(0.5);

    const start = this.add.text(width / 2, height - 60, hint('PRESS E OR CLICK TO BOARD', 'TAP TO BOARD'), TEXT.h2).setOrigin(0.5);
    this.tweens.add({ targets: start, alpha: 0.2, yoyo: true, repeat: -1, duration: 600 });

    // iPhones can't put a web page fullscreen; "Add to Home Screen" opens it fullscreen instead.
    if (needsHomeScreen()) {
      this.add
        .text(width / 2, height - 22, 'Fullscreen: tap Share, then "Add to Home Screen"', { ...TEXT.small, color: '#bfe3f2' })
        .setOrigin(0.5)
        .setName('home-screen-tip');
    }

    let started = false;
    // Once the gift is unlocked, it can be opened again from here (it asks the question again).
    let giftButton: Phaser.GameObjects.Container | null = null;
    if (giftUnlocked()) {
      giftButton = makeButton(this, width - 130, 40, '🎁 Your gift', () => {
        if (started) return;
        started = true;
        this.scene.start(SCENES.Gift, { next: SCENES.Title });
      }, 220).setName('gift-button');
    }
    // The manual opens over the title (paused underneath, so its taps don't start the trip).
    const helpButton = makeButton(this, width / 2, 232, 'How to play', () => {
      if (started) return;
      this.scene.launch(SCENES.Help, { from: SCENES.Title });
      this.scene.pause();
    }, 240).setName('help-button');
    const music = musicToggle(this, 14, 14, 0);
    const go = (p?: Phaser.Input.Pointer) => {
      if (p && [giftButton, helpButton, music].some((b) => b?.getBounds().contains(p.worldX, p.worldY))) return;
      if (started) return;
      started = true;
      GameState.reset();
      this.scene.start(SCENES.Boat);
    };
    this.input.keyboard!.on('keydown-E', () => go());
    this.input.keyboard!.on('keydown-SPACE', () => go());
    this.input.on('pointerdown', go);
  }

  update(_t: number, dt: number) {
    this.sea.tilePositionX += dt * 0.01;
  }
}
