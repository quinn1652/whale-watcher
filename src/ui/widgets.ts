import Phaser from 'phaser';
import { PALETTE, TEXT } from '../config';

/** A chunky SNES-style menu button (used on full-screen menus/overlays). */
export function makeButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  width = 300,
) {
  const bg = scene.add.rectangle(0, 0, width, 40, PALETTE.uiAccent).setStrokeStyle(4, PALETTE.uiPanel);
  const txt = scene.add.text(0, 0, label, { ...TEXT.dark, align: 'center', wordWrap: { width: width - 16 } }).setOrigin(0.5);
  const c = scene.add.container(x, y, [bg, txt]);
  bg.setInteractive({ useHandCursor: true })
    .on('pointerover', () => bg.setFillStyle(0xffd36b))
    .on('pointerout', () => bg.setFillStyle(PALETTE.uiAccent))
    .on('pointerdown', onClick);
  return c;
}

/** A floating message that fades out (screen-space). */
export function toast(scene: Phaser.Scene, message: string, y = 90) {
  const t = scene.add
    .text(scene.scale.width / 2, y, message, { ...TEXT.h2, fontSize: '14px', align: 'center', wordWrap: { width: 800 } })
    .setOrigin(0.5)
    .setScrollFactor(0)
    .setDepth(10000);
  scene.tweens.add({ targets: t, y: y - 20, alpha: 0, delay: 1600, duration: 600, onComplete: () => t.destroy() });
}

/** RPG-style framed panel. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number) {
  const g = scene.add.graphics();
  g.fillStyle(PALETTE.uiPanel, 0.94).fillRect(x, y, w, h);
  g.lineStyle(4, 0xffffff, 1).strokeRect(x + 4, y + 4, w - 8, h - 8);
  g.lineStyle(2, 0x6f8fa3, 1).strokeRect(x + 9, y + 9, w - 18, h - 18);
  return g;
}
