import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, PALETTE, SCENES, TEXT } from '../config';
import { LOCATIONS } from '../data/locations';
import { ISLANDS, ellipsePoints, makeProjection, routePosition } from '../data/geo';
import { GameState } from '../state/GameState';
import { panel, toast } from '../ui/widgets';
import { fitToDesign } from '../ui/fit';

export interface DialogLine {
  speaker?: string;
  text: string;
}

/**
 * Screen-space UI that runs on top of the BoatScene:
 *  - HUD bar (clock, location, meters, score)
 *  - minimap of the Salish Sea with the boat's position
 *  - "[E] do the thing" interaction prompt + hold-progress bar
 *  - RPG dialogue box with optional choices
 *  - binocular vignette
 */
export class UIScene extends Phaser.Scene {
  ready = false;
  /** True while a dialogue is open — the BoatScene freezes the player. */
  busy = false;

  private hudText!: Phaser.GameObjects.Text;
  private prompt!: Phaser.GameObjects.Text;
  private holdBar!: Phaser.GameObjects.Rectangle;
  private holdBarBg!: Phaser.GameObjects.Rectangle;
  private boatDot!: Phaser.GameObjects.Arc;
  private projection = makeProjection({ x: 790, y: 44, w: 160, h: 150 });
  private binoOverlay!: Phaser.GameObjects.Container;
  private binoHelp!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.UI);
  }

  create() {
    fitToDesign(this);
    const width = GAME_WIDTH;
    this.add.rectangle(0, 0, width, 30, PALETTE.uiPanel, 0.9).setOrigin(0);
    this.hudText = this.add.text(10, 9, '', TEXT.small);

    this.drawMinimap();

    this.prompt = this.add.text(width / 2, 380, '', { ...TEXT.h2, fontSize: '14px' }).setOrigin(0.5);
    this.holdBarBg = this.add.rectangle(width / 2, 404, 160, 10, 0x000000, 0.6).setVisible(false);
    this.holdBar = this.add.rectangle(width / 2 - 80, 404, 0, 10, PALETTE.uiAccent).setOrigin(0, 0.5).setVisible(false);

    this.binoOverlay = this.add.container(0, 0, [
      this.add.image(0, 0, 'binocular-mask').setOrigin(0),
      // black beyond the design box so wide/tall windows are fully masked
      this.add.rectangle(-GAME_WIDTH * 2, -GAME_HEIGHT * 2, GAME_WIDTH * 5, GAME_HEIGHT * 2, 0x000000, 0.92).setOrigin(0),
      this.add.rectangle(-GAME_WIDTH * 2, GAME_HEIGHT, GAME_WIDTH * 5, GAME_HEIGHT * 2, 0x000000, 0.92).setOrigin(0),
      this.add.rectangle(-GAME_WIDTH * 2, 0, GAME_WIDTH * 2, GAME_HEIGHT, 0x000000, 0.92).setOrigin(0),
      this.add.rectangle(GAME_WIDTH, 0, GAME_WIDTH * 2, GAME_HEIGHT, 0x000000, 0.92).setOrigin(0),
    ]).setVisible(false).setDepth(-1);
    this.binoHelp = this.add
      .text(width / 2, 510, 'Click a blow!   [E]/[ESC] lower binoculars', { ...TEXT.h2, fontSize: '12px' })
      .setOrigin(0.5)
      .setVisible(false);

    this.ready = true;
  }

  update() {
    const hrs = Math.floor(GameState.timeLeft / 60);
    const mins = String(GameState.timeLeft % 60).padStart(2, '0');
    const loc = LOCATIONS.find((l) => l.key === GameState.locationKey);
    this.hudText.setText(
      `${hrs}:${mins} LEFT   NEAR ${loc?.name.toUpperCase() ?? '?'}   GUESTS ${GameState.passengerHappiness}   CAPT ${GameState.captainMorale}   PTS ${GameState.score}`,
    );
    const pos = routePosition(GameState.route, GameState.tripFraction);
    const p = this.projection.project(pos.lat, pos.lon);
    this.boatDot.setPosition(p.x, p.y);
  }

  private drawMinimap() {
    panel(this, 780, 34, 180, 170);
    const g = this.add.graphics();
    g.fillStyle(PALETTE.sea, 1).fillRect(790, 44, 160, 150);
    for (const [, lat, lon, rx, ry, rot] of ISLANDS) {
      const c = this.projection.project(lat, lon);
      const k = this.projection.pxPerKm;
      // Clamp to the minimap box (cheap clipping for the placeholder ellipses).
      const pts = ellipsePoints(c.x, c.y, rx * k, ry * k, rot).map((p) => ({
        x: Phaser.Math.Clamp(p.x, 790, 950),
        y: Phaser.Math.Clamp(p.y, 44, 194),
      }));
      g.fillStyle(PALETTE.island, 1).fillPoints(pts as Phaser.Math.Vector2[], true);
    }
    // planned route
    g.lineStyle(1, 0xffffff, 0.6);
    const pts = GameState.route.map((k) => LOCATIONS.find((l) => l.key === k)!).map((l) => this.projection.project(l.lat, l.lon));
    g.strokePoints(pts as Phaser.Math.Vector2[]);
    this.boatDot = this.add.circle(0, 0, 3, PALETTE.uiAccent).setStrokeStyle(1, 0x000000);
  }

  setPrompt(text: string | null) {
    this.prompt.setText(text ? `[E] ${text}` : '');
  }

  setHold(progress: number | null) {
    const show = progress !== null;
    this.holdBarBg.setVisible(show);
    this.holdBar.setVisible(show);
    if (show) this.holdBar.width = 160 * Phaser.Math.Clamp(progress, 0, 1);
  }

  setBinoculars(on: boolean) {
    this.binoOverlay.setVisible(on);
    this.binoHelp.setVisible(on);
  }

  private toastCount = 0;

  /** Toasts stack downward so simultaneous events don't overlap. */
  toast(message: string) {
    const slot = this.toastCount++;
    toast(this, message, 70 + (slot % 4) * 26);
    this.time.delayedCall(2200, () => this.toastCount--);
  }

  /**
   * Show dialogue lines one at a time; if `choices` is given, the last line shows
   * a choice menu and the promise resolves with the chosen index (else -1).
   */
  dialog(lines: DialogLine[], choices?: string[]): Promise<number> {
    this.busy = true;
    this.setPrompt(null);
    const width = GAME_WIDTH, height = GAME_HEIGHT;
    const boxY = height - 170;
    const objs: Phaser.GameObjects.GameObject[] = [panel(this, 20, boxY, width - 40, 160)];
    const speaker = this.add.text(44, boxY + 22, '', { ...TEXT.body, color: '#f2b134' });
    const body = this.add.text(44, boxY + 48, '', { ...TEXT.body, wordWrap: { width: width - 100 } });
    objs.push(speaker, body);

    return new Promise((resolve) => {
      let i = 0;
      let choiceIdx = 0;
      let choiceTexts: Phaser.GameObjects.Text[] = [];
      const openedAt = this.time.now;

      const close = (result: number) => {
        this.input.keyboard!.off('keydown', onKey);
        objs.concat(choiceTexts).forEach((o) => o.destroy());
        // Let the key-up happen before the boat can react to E again.
        this.time.delayedCall(150, () => (this.busy = false));
        resolve(result);
      };

      const renderChoices = () => {
        choiceTexts.forEach((t, j) => t.setText(`${j === choiceIdx ? '▶' : ' '} ${choices![j]}`).setColor(j === choiceIdx ? '#f2b134' : '#ffffff'));
      };

      const showLine = () => {
        const line = lines[i];
        speaker.setText(line.speaker ?? '');
        body.setText(line.text);
        if (i === lines.length - 1 && choices?.length) {
          // Shrink the question text area and list choices below it.
          body.setFontSize(12);
          choiceTexts = choices.map((_, j) =>
            this.add
              .text(60, boxY + 82 + j * 20, '', { ...TEXT.body, fontSize: '11px', wordWrap: { width: width - 130 } })
              .setInteractive({ useHandCursor: true })
              .on('pointerover', () => { choiceIdx = j; renderChoices(); })
              .on('pointerdown', () => close(j)),
          );
          renderChoices();
        }
      };

      const advance = () => {
        if (choiceTexts.length) return close(choiceIdx);
        if (i < lines.length - 1) { i++; showLine(); }
        else close(-1);
      };

      const onKey = (e: KeyboardEvent) => {
        if (this.time.now - openedAt < 200) return;
        if (choiceTexts.length && (e.key === 'ArrowUp' || e.key === 'w')) { choiceIdx = (choiceIdx + choices!.length - 1) % choices!.length; renderChoices(); }
        else if (choiceTexts.length && (e.key === 'ArrowDown' || e.key === 's')) { choiceIdx = (choiceIdx + 1) % choices!.length; renderChoices(); }
        else if (e.key === 'e' || e.key === ' ' || e.key === 'Enter') advance();
      };
      this.input.keyboard!.on('keydown', onKey);
      // Click the box (outside choices) to advance.
      const hit = this.add.zone(20, boxY, width - 40, 160).setOrigin(0).setInteractive();
      hit.on('pointerdown', () => { if (!choiceTexts.length && this.time.now - openedAt > 200) advance(); });
      objs.push(hit);
      showLine();
    });
  }
}
