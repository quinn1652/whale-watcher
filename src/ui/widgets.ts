import Phaser from 'phaser';
import { GAME_WIDTH, PALETTE, TEXT, textPx } from '../config';

/** A chunky SNES-style menu button (used on full-screen menus/overlays). */
export function makeButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  width = 300,
) {
  const txt = scene.add.text(0, 0, label, { ...TEXT.dark, align: 'center', wordWrap: { width: width - 16 } }).setOrigin(0.5);
  // Grows to fit a label that wraps (bigger phone text wraps more), so it never spills out.
  const bg = scene.add.rectangle(0, 0, width, Math.max(40, Math.ceil(txt.height) + 16), PALETTE.uiAccent).setStrokeStyle(4, PALETTE.uiPanel);
  const c = scene.add.container(x, y, [bg, txt]).setSize(width, bg.height);
  bg.setInteractive({ useHandCursor: true })
    .on('pointerover', () => bg.setFillStyle(0xffd36b))
    .on('pointerout', () => bg.setFillStyle(PALETTE.uiAccent))
    .on('pointerdown', onClick);
  return c;
}

/** Live toasts per scene, so new ones stack below the old ones instead of on top of them. */
const liveToasts = new WeakMap<Phaser.Scene, Phaser.GameObjects.Text[]>();
const TOAST_GAP = 6;

/**
 * A floating message that fades out (screen-space). It sits at `y`, or just below the lowest
 * toast still on screen, measured by real (wrapped) height, so messages never overlap.
 */
export function toast(scene: Phaser.Scene, message: string, y = 90) {
  const live = (liveToasts.get(scene) ?? []).filter((t) => t.active);
  const t = scene.add
    .text(GAME_WIDTH / 2, 0, message, { ...TEXT.h2, fontSize: textPx(14), align: 'center', wordWrap: { width: 800 } })
    .setOrigin(0.5, 0)
    .setDepth(10000);
  const below = live.reduce((m, o) => Math.max(m, o.y + o.height + TOAST_GAP), -Infinity);
  t.setY(Math.round(Math.max(y - t.height / 2, below)));
  live.push(t);
  liveToasts.set(scene, live);
  // Fade in place (no drifting up into the toast above).
  scene.tweens.add({
    targets: t, alpha: 0, delay: 1600, duration: 600,
    onComplete: () => {
      liveToasts.set(scene, (liveToasts.get(scene) ?? []).filter((o) => o !== t && o.active));
      t.destroy();
    },
  });
  return t;
}

/** RPG-style framed panel. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number) {
  const g = scene.add.graphics();
  g.fillStyle(PALETTE.uiPanel, 0.94).fillRect(x, y, w, h);
  g.lineStyle(4, 0xffffff, 1).strokeRect(x + 4, y + 4, w - 8, h - 8);
  g.lineStyle(2, 0x6f8fa3, 1).strokeRect(x + 9, y + 9, w - 18, h - 18);
  return g;
}
