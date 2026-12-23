import Phaser from 'phaser';
import { sfx } from '../audio/music';
import { GAME_HEIGHT, GAME_WIDTH, PALETTE, SCENES, TEXT, textPx } from '../config';
import { LOCATIONS } from '../data/locations';
import { routePath, routePosition } from '../data/geo';
import { CHART_H, CHART_W, snapToWater, toChart, type Pt } from '../map/chart';
import { CHART_KEY } from '../art/chartArt';
import { CLOSEUP_PX } from '../art/whaleArt';
import { GameState } from '../state/GameState';
import { makeButton, musicToggle, panel, toast } from '../ui/widgets';
import { fitToDesign } from '../ui/fit';
import { hint } from '../ui/touch';
import type { BoatScene } from './BoatScene';

export interface DialogLine {
  speaker?: string;
  text: string;
  /** A big star pops up and shrinks onto the first ⭐ in the text (sass star!). */
  starBurst?: boolean;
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
  banner!: Phaser.GameObjects.Text;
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
    // Phaser reuses this scene object between trips, so reset its state here. The last trip
    // ended with the UI stopped mid-dialog, before its "not busy" timer could fire.
    this.busy = false;
    this.tearDownModal = null;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.ready = false;
      this.busy = false;
    });
    fitToDesign(this);
    const width = GAME_WIDTH;
    this.add.rectangle(0, 0, width, 30, PALETTE.uiPanel, 0.9).setOrigin(0);
    this.hudText = this.add.text(10, 9, '', TEXT.small);

    const before = this.children.list.length;
    const mapBottom = this.drawMinimap();
    // music on/off, under the minimap and the Menu button
    musicToggle(this, UIScene.MM.x + UIScene.MM.w + 10, mapBottom + 6, 1);
    this.sideWidgets = this.children.list.slice(before);

    this.prompt = this.add.text(width / 2, 380, '', { ...TEXT.h2, fontSize: textPx(14) }).setOrigin(0.5);
    this.banner = this.add.text(width / 2, 48, '', { ...TEXT.h2, fontSize: textPx(16), color: '#f2b134' }).setOrigin(0.5).setVisible(false);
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
      .text(width / 2, 510, hint('Click a blow!   [E]/[ESC] lower binoculars', 'Tap a blow!   (button) lower binoculars'), { ...TEXT.h2, fontSize: textPx(12) })
      .setOrigin(0.5)
      .setVisible(false);

    this.ready = true;
  }

  update() {
    const hrs = Math.floor(GameState.timeLeft / 60);
    const mins = String(GameState.timeLeft % 60).padStart(2, '0');
    const loc = LOCATIONS.find((l) => l.key === GameState.locationKey);
    // Phones draw text bigger, so the line is shortened to fit: no "NEAR", no ", Anacortes" or
    // "(Haro Strait)", narrower gaps.
    const name = (loc?.name ?? '?').toUpperCase();
    const where = hint(`NEAR ${name}`, name.replace(/ \(.*\)$/, '').replace(/,.*$/, ''));
    const gap = hint('   ', '  ');
    this.hudText.setText(
      [`${hrs}:${mins} LEFT`, where, `GUESTS ${GameState.passengerHappiness}`, `TYSON ${GameState.captainMorale}`, `PTS ${GameState.score}${GameState.stars ? ` ⭐${GameState.stars}` : ''}`].join(gap),
    );
    this.updateMinimap();
  }

  /** Minimap window in design px; shows MM.w / CLOSEUP_PX chart px (≈10 km) around the boat. */
  private static readonly MM = { x: 790, y: 44, w: 160, h: 150 };

  /** The minimap, the Menu button and the sound toggle down the right side. */
  private sideWidgets: Phaser.GameObjects.GameObject[] = [];

  /** Hide them while the whole boat is on screen (rough seas): they'd cover the bow. P/Esc still pause. */
  setSideWidgets(visible: boolean) {
    for (const o of this.sideWidgets) {
      (o as unknown as Phaser.GameObjects.Components.Visible).setVisible?.(visible);
      if (o.input) o.input.enabled = visible;
      // (makeButton is a container: its background holds the input)
      if (o instanceof Phaser.GameObjects.Container) o.each((c: Phaser.GameObjects.GameObject) => c.input && (c.input.enabled = visible));
    }
  }

  /** Draws the minimap and the Menu button under it; returns the button's bottom (design px). */
  private drawMinimap() {
    const { x, y, w, h } = UIScene.MM;
    // The label under the map is measured first so the frame fits it (it's bigger on phones).
    const label = this.add.text(x + w / 2, y + h + 7, hint('[M] CHART', 'TAP: CHART'), { ...TEXT.small, fontSize: textPx(8), color: '#f2b134' }).setOrigin(0.5, 0);
    const ph = Math.max(h + 34, label.y + label.height + 8 - (y - 10));
    panel(this, x - 10, y - 10, w + 20, ph);
    this.children.bringToTop(label);
    this.chartImg = this.add.image(x, y, CHART_KEY).setOrigin(0).setScale(CLOSEUP_PX);
    this.mapOverlay = this.add.graphics();
    this.add.text(x + w - 2, y + 3, 'N', { ...TEXT.small, fontSize: textPx(8), stroke: '#0a1a26', strokeThickness: 3 }).setOrigin(1, 0);
    // Tapping (or clicking) the minimap opens the full chart, same as [M].
    this.add.zone(x - 10, y - 10, w + 20, ph).setOrigin(0).setInteractive({ useHandCursor: true })
      .on('pointerdown', () => (this.scene.get(SCENES.Boat) as BoatScene).openChart());
    // Pause menu (also P / Esc): resume, how to play, quit.
    const menu = makeButton(this, x + w / 2, 0, hint('Menu [P]', 'MENU'), () => (this.scene.get(SCENES.Boat) as BoatScene).openMenu(), w + 20);
    menu.setY(y - 10 + ph + 8 + menu.height / 2).setName('menu-button');
    return menu.y + menu.height / 2;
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

  /**
   * Only one dialog or pop-up is ever on screen. Opening one tears down whatever is still open
   * (its text, buttons and key handler) without resolving it, so the conversation that opened it
   * just stops there. `modalSeq` numbers each one, so a closing dialog's delayed "not busy"
   * can't fire while the next one (a "Pun back!" comeback, a guest's reaction...) is showing.
   */
  private modalSeq = 0;
  private tearDownModal: (() => void) | null = null;

  private openModal(tearDown: () => void): number {
    this.tearDownModal?.();
    this.tearDownModal = tearDown;
    this.busy = true;
    this.setPrompt(null);
    return ++this.modalSeq;
  }

  private closeModal(seq: number) {
    if (seq !== this.modalSeq) return; // already replaced by a newer one
    this.tearDownModal = null;
    // Let the key-up happen before the boat can react to E again.
    this.time.delayedCall(150, () => {
      if (seq === this.modalSeq && !this.tearDownModal) this.busy = false;
    });
  }

  /**
   * A pop-up announcement in the middle of the screen (dims the game behind it), with
   * buttons side by side. Click a button, or pick with ←/→ and confirm with Enter/E/Space.
   * Resolves with the chosen index.
   */
  popup(title: string, text: string, choices: string[]): Promise<number> {
    const seq = this.openModal(() => {
      done = true;
      this.input.keyboard!.off('keydown', onKey);
      box.destroy();
      dim.destroy();
    });
    const w = 600;
    const cx = GAME_WIDTH / 2, cy = GAME_HEIGHT / 2 - 10;
    const dim = this.add.rectangle(-GAME_WIDTH, -GAME_HEIGHT, GAME_WIDTH * 3, GAME_HEIGHT * 3, 0x000000, 0.55).setOrigin(0).setInteractive().setDepth(19999);
    // Stacked by measured height (title, text, buttons), and the box sized to fit: text is
    // bigger on phones, so fixed positions would overlap.
    const head = this.add.text(0, 0, title, { ...TEXT.h2, fontSize: textPx(17), color: '#f2b134', align: 'center', wordWrap: { width: w - 50 } }).setOrigin(0.5, 0);
    const body = this.add.text(0, 0, text, { ...TEXT.body, fontSize: textPx(12), align: 'center', lineSpacing: 10, wordWrap: { width: w - 70 } }).setOrigin(0.5, 0);
    let sel = 0;
    let done = false;
    const bw = (w - 60) / choices.length - 10;
    const buttons = choices.map((label, i) => {
      const bx = -w / 2 + 30 + (bw + 10) * i + bw / 2 + 5;
      return makeButton(this, bx, 0, label, () => finish(i), bw);
    });
    const btnH = Math.max(...buttons.map((b) => b.height));
    const h = Math.min(GAME_HEIGHT - 20, 30 + head.height + 18 + body.height + 22 + btnH + 26);
    head.setY(-h / 2 + 30);
    body.setY(head.y + head.height + 18);
    buttons.forEach((b) => b.setY(h / 2 - 26 - btnH / 2));
    const parts: Phaser.GameObjects.GameObject[] = [panel(this, -w / 2, -h / 2, w, h), head, body];
    const box = this.add.container(cx, cy, [...parts, ...buttons]).setDepth(20000).setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: box, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });

    const highlight = () => buttons.forEach((b, i) =>
      (b.list[0] as Phaser.GameObjects.Rectangle).setFillStyle(i === sel ? 0xffd36b : PALETTE.uiAccent).setStrokeStyle(4, i === sel ? 0xffffff : PALETTE.uiPanel));
    highlight();
    buttons.forEach((b, i) => (b.list[0] as Phaser.GameObjects.Rectangle).on('pointerover', () => { sel = i; highlight(); }));

    const openedAt = this.time.now;
    let resolveFn: (n: number) => void = () => {};
    const finish = (i: number) => {
      if (done) return;
      done = true;
      this.input.keyboard!.off('keydown', onKey);
      this.tweens.add({ targets: box, scale: 0.8, alpha: 0, duration: 140, onComplete: () => { box.destroy(); dim.destroy(); } });
      this.closeModal(seq);
      resolveFn(i);
    };
    const onKey = (e: KeyboardEvent) => {
      if (this.time.now - openedAt < 250) return;
      if (e.key === 'ArrowLeft' || e.key === 'a') { sel = (sel + choices.length - 1) % choices.length; highlight(); }
      else if (e.key === 'ArrowRight' || e.key === 'd') { sel = (sel + 1) % choices.length; highlight(); }
      else if (e.key === 'Enter' || e.key === 'e' || e.key === ' ') finish(sel);
    };
    this.input.keyboard!.on('keydown', onKey);
    return new Promise((resolve) => (resolveFn = resolve));
  }

  /** Big status line under the HUD (mini-game score and countdown). */
  setBanner(text: string | null) {
    this.banner.setVisible(!!text).setText(text ?? '');
  }

  setPrompt(text: string | null) {
    this.prompt.setText(text ? `${hint('[E] ', '')}${text}` : '');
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


  /** Toasts stack downward so simultaneous events don't overlap. */
  toast(message: string, minor = false, hold?: number) {
    // Below the HUD, and below the mini-game banner when it's up. Stacking is handled by toast().
    // `hold`: ms before it starts to fade (default 1600).
    toast(this, message, this.banner.visible ? 84 : 66, { minor, hold });
  }

  /**
   * Show dialogue lines one at a time; if `choices` is given, the last line shows
   * a choice menu and the promise resolves with the chosen index (else -1).
   */
  dialog(lines: DialogLine[], choices?: string[], opts: { silent?: boolean } = {}): Promise<number> {
    let tearDown = () => {};
    const seq = this.openModal(() => tearDown());
    if (!opts.silent) sfx('blip');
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
      const cursor = this.add.text(60, 0, '▶', { ...TEXT.body, fontSize: textPx(11), color: '#f2b134' }).setVisible(false);
      objs.push(cursor);
      const openedAt = this.time.now;
      // Click the box (outside choices) to advance.
      const hit = this.add.zone(20, boxY, width - 40, 160).setOrigin(0).setInteractive();
      objs.push(hit);

      let closed = false;
      tearDown = () => {
        closed = true;
        this.input.keyboard!.off('keydown', onKey);
        objs.concat(choiceTexts).forEach((o) => o.destroy());
      };
      const close = (result: number) => {
        if (closed) return; // a double tap, or this dialog was already replaced
        tearDown();
        this.closeModal(seq);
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
        if (line.starBurst) objs.push(...this.starBurst(body, boxY));
        if (i === lines.length - 1 && choices?.length) {
          // Shrink the question text area and list choices below it.
          body.setFontSize(textPx(12));
          choiceTexts = choices.map((_, j) =>
            this.add
              .text(80, 0, '', { ...TEXT.body, fontSize: textPx(11), lineSpacing: 6, wordWrap: { width: width - 150 } })
              .setInteractive({ useHandCursor: true })
              .on('pointerover', () => { choiceIdx = j; renderChoices(); })
              .on('pointerdown', (p: Phaser.Input.Pointer) => {
                // Mouse: a click picks it. Touch: the first tap only highlights an answer (so
                // you can read it lit up first), tapping the highlighted one again picks it.
                if (!p.wasTouch || armed === j) return close(j);
                armed = j;
                choiceIdx = j;
                renderChoices();
                tapHint.setVisible(true);
              }),
          );
          let armed = -1;
          const tapHint = this.add
            .text(width - 44, speaker.y, 'Tap again to choose', { ...TEXT.small, color: '#bfe3ee' })
            .setOrigin(1, 0)
            .setVisible(false);
          objs.push(tapHint);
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
            for (const o of [speaker, body, cursor, tapHint, ...choiceTexts, hit]) o.setY(o.y - overflow);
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

  /**
   * Sass star: a big ⭐ pops up over the dialog box, then shrinks onto the small ⭐ in
   * the text, fading out as it lands so the small one is what's left.
   */
  private starBurst(body: Phaser.GameObjects.Text, boxY: number): Phaser.GameObjects.GameObject[] {
    const lines = body.text.split('\n');
    const row = lines.findIndex((l) => l.includes('⭐'));
    if (row < 0) return [];
    // Measure where the small star sits: width of the text before it on its line, and its line's middle.
    const style = { fontFamily: body.style.fontFamily, fontSize: body.style.fontSize as string };
    const probe = this.add.text(0, 0, lines[row].slice(0, lines[row].indexOf('⭐')), style).setVisible(false);
    const star = this.add.text(0, 0, '⭐', style).setVisible(false);
    const above = this.add.text(0, 0, lines.slice(0, row + 1).join('\n'), { ...style, lineSpacing: body.lineSpacing }).setVisible(false);
    const tx = body.x + probe.width + star.width / 2;
    const ty = body.y + above.height - star.height / 2;
    const small = star.height;
    [probe, star, above].forEach((o) => o.destroy());

    const BIG = 96;
    const big = this.add.text(GAME_WIDTH / 2, boxY + 80, '⭐', { ...style, fontSize: `${BIG}px` }).setOrigin(0.5).setDepth(10).setScale(0.2);
    big.once(Phaser.GameObjects.Events.DESTROY, () => this.tweens.killTweensOf(big));
    this.tweens.chain({
      targets: big,
      tweens: [
        { scale: 1, duration: 260, ease: 'Back.easeOut' },
        { scale: 1, duration: 350 },
        { x: tx, y: ty, scale: small / big.height, alpha: 0, duration: 650, ease: 'Quad.easeIn' },
      ],
      onComplete: () => big.active && big.destroy(),
    });
    return [big];
  }
}

/** Filled arrow (boat marker) with a dark outline, pointing along `heading` (radians). */
export function drawBoatArrow(g: Phaser.GameObjects.Graphics, x: number, y: number, heading: number, size: number) {
  const pt = (a: number, r: number) => ({ x: x + Math.cos(heading + a) * r, y: y + Math.sin(heading + a) * r });
  const tri = (r: number) => [pt(0, r), pt(2.4, r * 0.8), pt(Math.PI, r * 0.25), pt(-2.4, r * 0.8)] as Phaser.Math.Vector2[];
  g.fillStyle(0x0a1a26, 1).fillPoints(tri(size + 2), true);
  g.fillStyle(PALETTE.uiAccent, 1).fillPoints(tri(size), true);
}
