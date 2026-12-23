import Phaser from 'phaser';
import { GAME_WIDTH, PALETTE, TEXT, textPx } from '../config';
import { touch, hint } from './touch';
import { musicOn, onMusicToggle, toggleMusic } from '../audio/music';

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
/** Most messages on screen at once (phones have less room). A new one pushes out the oldest. */
const MAX_TOASTS = { desktop: 3, touch: 2 };

/**
 * A floating message that fades out (screen-space). It sits at `y`, or just below the lowest
 * toast still on screen, measured by real (wrapped) height, so messages never overlap.
 *
 * To keep the screen calm: the same message never shows twice at once, a `minor` one (flavor,
 * nothing to act on) is skipped while anything else is showing, and only a few fit at a time.
 * Returns null when skipped.
 */
export function toast(scene: Phaser.Scene, message: string, y = 90, opts: { minor?: boolean; hold?: number } = {}) {
  let live = (liveToasts.get(scene) ?? []).filter((t) => t.active);
  if (live.some((t) => t.text === message) || (opts.minor && live.length > 0)) return null;
  // Full: the oldest goes now, and the rest move up into its place.
  const max = touch.enabled ? MAX_TOASTS.touch : MAX_TOASTS.desktop;
  while (live.length >= max) {
    const old = live.shift()!;
    scene.tweens.killTweensOf(old);
    old.destroy();
  }
  let below = -Infinity;
  for (const o of live) {
    o.setY(Math.round(Math.max(y - o.height / 2, below)));
    below = o.y + o.height + TOAST_GAP;
  }
  const t = scene.add
    .text(GAME_WIDTH / 2, 0, message, { ...TEXT.h2, fontSize: textPx(14), align: 'center', wordWrap: { width: 800 } })
    .setOrigin(0.5, 0)
    .setDepth(10000);
  t.setY(Math.round(Math.max(y - t.height / 2, below)));
  live = [...live, t];
  liveToasts.set(scene, live);
  // Fade in place (no drifting up into the toast above).
  scene.tweens.add({
    targets: t, alpha: 0, delay: opts.hold ?? 1600, duration: 600,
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

/**
 * A small "SOUND ON/OFF" toggle (text on a dark chip). Clicking or tapping it, or [N] anywhere,
 * turns music and sound effects on or off. `originX` 0 = left edge at x, 1 = right edge at x.
 */
export function musicToggle(scene: Phaser.Scene, x: number, y: number, originX = 0.5) {
  const label = (on: boolean) => hint(`SOUND ${on ? 'ON ' : 'OFF'} [N]`, `SOUND ${on ? 'ON' : 'OFF'}`);
  const txt = scene.add
    .text(x, y, label(musicOn()), { ...TEXT.small, fontSize: textPx(8), color: '#f2b134', backgroundColor: '#0a1a26', padding: { x: 6, y: 5 } })
    .setOrigin(originX, 0)
    .setName('music-toggle')
    .setInteractive({ useHandCursor: true });
  txt.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
    e.stopPropagation();
    toggleMusic();
  });
  const off = onMusicToggle((on) => txt.active && txt.setText(label(on)));
  txt.once(Phaser.GameObjects.Events.DESTROY, off);
  return txt;
}
