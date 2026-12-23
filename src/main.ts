import Phaser from 'phaser';

import '@fontsource/press-start-2p';
import { FONT, PALETTE } from './config';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { BoatScene } from './scenes/BoatScene';
import { UIScene } from './scenes/UIScene';
import { ChartScene } from './scenes/ChartScene';
import { PhotoScene } from './scenes/PhotoScene';
import { IdentifyScene } from './scenes/IdentifyScene';
import { SummaryScene } from './scenes/SummaryScene';
import { GiftScene } from './scenes/GiftScene';
import { TouchScene } from './scenes/TouchScene';
import { MenuScene } from './scenes/MenuScene';
import { HelpScene } from './scenes/HelpScene';
import { touch } from './ui/touch';
import { initMusic, musicDebug, toggleMusic, watchScore } from './audio/music';
import { GameState } from './state/GameState';

// Wait for the pixel font so Phaser text doesn't render in a fallback font.
await document.fonts.load(`16px ${FONT.pixel}`);

// Phones render at the screen's real pixel density (a Pixel 7 has 2.6 device pixels per CSS
// pixel). A canvas sized in CSS pixels gets stretched 2.6x by the phone with blocky scaling,
// which made text uneven and hard to read. Here the canvas has one pixel per device pixel and is
// shown at the CSS size (Phaser's zoom = 1 / density), so nothing is stretched. Scenes size
// everything from the canvas size, so they get the extra pixels for free. Desktop keeps 1:1
// CSS pixels (RESIZE mode), as before.
const DPR = touch.enabled ? Math.min(4, window.devicePixelRatio || 1) : 1;
const parentSize = () => {
  const el = document.getElementById('game')!;
  return { w: el.clientWidth || window.innerWidth, h: el.clientHeight || window.innerHeight };
};

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  // Canvas matches the window 1:1 (in CSS pixels on desktop, device pixels on phones) so the
  // browser never stretches it by a fractional amount; that made scrolling pixel art shimmer.
  width: Math.round(parentSize().w * DPR),
  height: Math.round(parentSize().h * DPR),
  backgroundColor: PALETTE.uiPanel,
  // Nearest-neighbor scaling: keeps pixel art crisp at 3x zoom.
  pixelArt: true,
  roundPixels: true,
  // Phaser 4 compiles a WebGL shader the first time each kind of object draws. Done on the
  // main thread that froze the first seconds of a trip (~0.5 s of hitches on a real GPU);
  // in parallel, a new object just skips drawing for a frame or two until its shader is ready.
  render: { skipUnreadyShaders: true },
  // fixedStep: false → physics steps every rendered frame, so movement stays smooth
  // on 120Hz displays (a fixed 60Hz step made Sam move every other frame).
  physics: { default: 'arcade', arcade: { debug: false, fixedStep: false } },
  scale: DPR === 1 ? { mode: Phaser.Scale.RESIZE } : { mode: Phaser.Scale.NONE, zoom: 1 / DPR },
  // Order matters: later scenes render on top (UI over Boat, Photo/Identify over UI).
  // The touch controls (phones only) go last so they're on top of everything.
  scene: [BootScene, TitleScene, BoatScene, UIScene, ChartScene, PhotoScene, IdentifyScene, SummaryScene, GiftScene, MenuScene, HelpScene, TouchScene],
});

initMusic();
// Coin blips and sparkles: listen for points and sass stars going up, wherever they come from.
game.events.on(Phaser.Core.Events.POST_STEP, () => watchScore(GameState.score, GameState.stars));

// Phaser checks the page size every half second; on phones, re-measure right away when the
// browser's toolbars slide away, the page goes fullscreen, or the phone turns.
// (On phones the canvas size is ours to manage: NONE mode never resizes by itself.)
const fitCanvas = () => {
  if (DPR === 1) return void (game.scale.dirty = true);
  const { w, h } = parentSize();
  const W = Math.round(w * DPR), H = Math.round(h * DPR);
  if (W !== game.scale.width || H !== game.scale.height) game.scale.resize(W, H);
};
const remeasure = () => {
  fitCanvas();
  setTimeout(fitCanvas, 250); // some Android browsers report the new size late
};
window.addEventListener('resize', remeasure);
window.visualViewport?.addEventListener('resize', remeasure);
window.addEventListener('orientationchange', remeasure);
document.addEventListener('fullscreenchange', remeasure);

// Dev only: poke at the game from the browser console, e.g.
//   __game.scene.getScene('Boat').startEncounter('biggs', 'port', 'T137A')   // Jack!
//   __catalog.findWhale('T2C'), __catalog.children('J35'), __catalog.withBehavior('solo')
if (import.meta.env.DEV) {
  const w = window as unknown as Record<string, unknown>;
  w.__game = game;
  w.__music = { debug: musicDebug, toggle: toggleMusic };
  // map helpers for scripts/verify (route-in-water checks)
  void Promise.all([import('./data/geo'), import('./map/chart')]).then(([geo, chart]) => (w.__map = { ...geo, ...chart }));
  void Promise.all([import('./data/catalog'), import('./data/whales')]).then(([catalog, whales]) => (w.__catalog = { ...catalog, ...whales }));
  w.__state = GameState;
  void import('./ui/touch').then((m) => (w.__touch = m.touch));
  void import('./data/questions').then((m) => (w.__questions = m.QUESTIONS));
}
