import Phaser from 'phaser';
import { pageMusic } from '../audio/music';
import { fitToDesign } from '../ui/fit';
import { GAME_HEIGHT, GAME_WIDTH, SCENES, TEXT, textPx } from '../config';
import { hint } from '../ui/touch';
import { makeButton, panel } from '../ui/widgets';

/**
 * The in-game pause menu (P / Esc / the MENU button). The boat is paused underneath, so the trip
 * clock stops: resume, read how to play, or head back to the title.
 */
export class MenuScene extends Phaser.Scene {
  private closing = false;

  constructor() {
    super(SCENES.Menu);
  }

  create() {
    fitToDesign(this);
    pageMusic(this);
    this.closing = false;
    const cx = GAME_WIDTH / 2;
    this.add.rectangle(-GAME_WIDTH, -GAME_HEIGHT, GAME_WIDTH * 3, GAME_HEIGHT * 3, 0x000000, 0.55).setOrigin(0).setInteractive();
    const w = 400, h = 330, top = (GAME_HEIGHT - h) / 2;
    panel(this, cx - w / 2, top, w, h);
    this.add.text(cx, top + 30, 'PAUSED', TEXT.h2).setOrigin(0.5, 0);

    makeButton(this, cx, top + 120, hint('Resume [Esc]', 'Resume'), () => this.resume());
    makeButton(this, cx, top + 180, 'How to play', () => {
      this.scene.launch(SCENES.Help, { from: SCENES.Menu });
      this.scene.pause();
    });
    // Quitting throws the trip away: the first tap asks, the second one quits.
    let armed = false;
    const quit = makeButton(this, cx, top + 240, 'Quit to title', () => {
      if (!armed) {
        armed = true;
        (quit.list[1] as Phaser.GameObjects.Text).setText(hint('Click again to quit', 'Tap again to quit'));
        sure.setVisible(true);
        return;
      }
      this.closing = true;
      this.scene.stop(SCENES.UI);
      this.scene.stop(SCENES.Boat);
      this.scene.start(SCENES.Title);
    });
    const sure = this.add.text(cx, top + 272, "(this trip won't count)", { ...TEXT.small, fontSize: textPx(9), color: '#bfe3f2' }).setOrigin(0.5, 0).setVisible(false);

    const kb = this.input.keyboard!;
    kb.on('keydown-ESC', () => this.resume());
    kb.on('keydown-P', () => this.resume());
  }

  resume() {
    if (this.closing) return;
    this.closing = true;
    this.scene.resume(SCENES.Boat);
    this.scene.stop();
  }
}
