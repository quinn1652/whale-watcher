import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, PALETTE, SCENES, TEXT } from '../config';
import { LOCATIONS } from '../data/locations';
import { routePath, routePosition } from '../data/geo';
import { CHART_H, CHART_W, snapToWater, toChart, type Pt } from '../map/chart';
import { CHART_KEY } from '../art/chartArt';
import { CLOSEUP_PX } from '../art/whaleArt';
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
 *  - chartplotter minimap: a zoomed crop of the real chart that follows the boat ([M] = full chart)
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
  private chartImg!: Phaser.GameObjects.Image;
  private mapOverlay!: Phaser.GameObjects.Graphics;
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
    this.updateMinimap();
  }

  /** Minimap window in design px; shows MM.w / CLOSEUP_PX chart px (≈10 km) around the boat. */
  private static readonly MM = { x: 790, y: 44, w: 160, h: 150 };

  private drawMinimap() {
    const { x, y, w, h } = UIScene.MM;
    panel(this, x - 10, y - 10, w + 20, h + 34);
    this.chartImg = this.add.image(x, y, CHART_KEY).setOrigin(0).setScale(CLOSEUP_PX);
    this.mapOverlay = this.add.graphics();
    this.add.text(x + w - 2, y + 3, 'N', { ...TEXT.small, fontSize: '8px', stroke: '#0a1a26', strokeThickness: 3 }).setOrigin(1, 0);
    this.add.text(x + w / 2, y + h + 12, '[M] CHART', { ...TEXT.small, fontSize: '8px', color: '#f2b134' }).setOrigin(0.5);
  }

  private updateMinimap() {
    const { x, y, w, h } = UIScene.MM;
    const S = CLOSEUP_PX, cw = w / S, ch = h / S;
    const pos = routePosition(GameState.route, GameState.tripFraction);
    // crop window (chart px), clamped to the chart edges
    const x0 = Phaser.Math.Clamp(Math.round(pos.chart.x - cw / 2), 0, CHART_W - cw);
    const y0 = Phaser.Math.Clamp(Math.round(pos.chart.y - ch / 2), 0, CHART_H - ch);
    this.chartImg.setCrop(x0, y0, cw, ch).setPosition(x - x0 * S, y - y0 * S);

    const toScreen = (p: Pt) => ({ x: x + (p.x - x0) * S, y: y + (p.y - y0) * S });
    const inBox = (p: Pt) => p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;
    const g = this.mapOverlay.clear();

    // planned route: dotted, only inside the window
    const path = routePath(GameState.route);
    g.fillStyle(0xffffff, 0.85);
    for (let i = 1; i < path.pts.length; i++) {
      const a = toScreen(path.pts[i - 1]), b = toScreen(path.pts[i]);
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6);
      for (let k = 0; k < n; k++) {
        const p = { x: Math.round((a.x + ((b.x - a.x) * k) / n) / 2) * 2, y: Math.round((a.y + ((b.y - a.y) * k) / n) / 2) * 2 };
        if (inBox(p) && inBox({ x: p.x + 2, y: p.y + 2 })) g.fillRect(p.x, p.y, 2, 2);
      }
    }
    // stops
    for (const stop of path.stops) {
      const p = toScreen(snapToWater(toChart(stop.lat, stop.lon)));
      if (!inBox({ x: p.x - 3, y: p.y - 3 }) || !inBox({ x: p.x + 3, y: p.y + 3 })) continue;
      g.fillStyle(0x0a1a26, 1).fillRect(Math.round(p.x) - 3, Math.round(p.y) - 3, 6, 6);
      g.fillStyle(stop.isHome ? 0xffffff : PALETTE.uiAccent, 1).fillRect(Math.round(p.x) - 2, Math.round(p.y) - 2, 4, 4);
    }
    // the boat: a little arrow pointing where we're heading
    const b = toScreen(pos.chart);
    drawBoatArrow(g, b.x, b.y, pos.heading, 7);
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
      const cursor = this.add.text(60, 0, '▶', { ...TEXT.body, fontSize: '11px', color: '#f2b134' }).setVisible(false);
      objs.push(cursor);
      const openedAt = this.time.now;
      // Click the box (outside choices) to advance.
      const hit = this.add.zone(20, boxY, width - 40, 160).setOrigin(0).setInteractive();
      objs.push(hit);

      const close = (result: number) => {
        this.input.keyboard!.off('keydown', onKey);
        objs.concat(choiceTexts).forEach((o) => o.destroy());
        // Let the key-up happen before the boat can react to E again.
        this.time.delayedCall(150, () => (this.busy = false));
        resolve(result);
      };

      const renderChoices = () => {
        // the ▶ sits in its own column so wrapped lines stay indented under the text
        choiceTexts.forEach((t, j) => t.setText(choices![j]).setColor(j === choiceIdx ? '#f2b134' : '#ffffff'));
        const sel = choiceTexts[choiceIdx];
        if (sel) cursor.setPosition(60, sel.y).setVisible(true);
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
              .text(80, 0, '', { ...TEXT.body, fontSize: '11px', lineSpacing: 6, wordWrap: { width: width - 150 } })
              .setInteractive({ useHandCursor: true })
              .on('pointerover', () => { choiceIdx = j; renderChoices(); })
              .on('pointerdown', () => close(j)),
          );
          renderChoices();
          // Stack choices by their real (wrapped) height, starting below the question text.
          let y = body.y + body.height + 12;
          for (const t of choiceTexts) {
            t.setY(y);
            y += t.height + 8;
          }
          renderChoices(); // re-place the cursor now that choices have their positions
          // Grow the box upward if the question + choices don't fit.
          const overflow = y + 8 - (boxY + 160 - 14);
          if (overflow > 0) {
            objs[0].destroy();
            objs[0] = panel(this, 20, boxY - overflow, width - 40, 160 + overflow);
            (objs[0] as Phaser.GameObjects.Graphics).setDepth(-1);
            for (const o of [speaker, body, cursor, ...choiceTexts, hit]) o.setY(o.y - overflow);
            hit.setSize(width - 40, 160 + overflow);
          }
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
      hit.on('pointerdown', () => { if (!choiceTexts.length && this.time.now - openedAt > 200) advance(); });
      showLine();
    });
  }
}

/** Filled arrow (boat marker) with a dark outline, pointing along `heading` (radians). */
export function drawBoatArrow(g: Phaser.GameObjects.Graphics, x: number, y: number, heading: number, size: number) {
  const pt = (a: number, r: number) => ({ x: x + Math.cos(heading + a) * r, y: y + Math.sin(heading + a) * r });
  const tri = (r: number) => [pt(0, r), pt(2.4, r * 0.8), pt(Math.PI, r * 0.25), pt(-2.4, r * 0.8)] as Phaser.Math.Vector2[];
  g.fillStyle(0x0a1a26, 1).fillPoints(tri(size + 2), true);
  g.fillStyle(PALETTE.uiAccent, 1).fillPoints(tri(size), true);
}
