import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';

/**
 * The canvas is sized to the browser window (never CSS-stretched, which made
 * moving pixel art shimmer). Screen scenes — HUD, menus, overlays — are laid
 * out on a fixed GAME_WIDTH x GAME_HEIGHT "design box", so this zooms their
 * camera to fit that box in the window, centered, and keeps text crisp by
 * rasterizing it at the zoomed resolution.
 *
 * `backdrop` fills the letterbox area around the design box with a color
 * (for full-screen scenes); omit it for transparent overlays like the HUD.
 */
export function fitToDesign(scene: Phaser.Scene, opts: { backdrop?: number } = {}) {
  const cam = scene.cameras.main;
  if (opts.backdrop !== undefined) {
    scene.add
      .rectangle(-GAME_WIDTH * 2, -GAME_HEIGHT * 2, GAME_WIDTH * 5, GAME_HEIGHT * 5, opts.backdrop)
      .setOrigin(0)
      .setDepth(-1e6);
  }

  const textRes = () => Math.max(1, Math.ceil(designZoom(scene)));
  const crisp = (o: Phaser.GameObjects.GameObject) => {
    if (o instanceof Phaser.GameObjects.Text) o.setResolution(textRes());
    if (o instanceof Phaser.GameObjects.Container) o.list.forEach(crisp);
  };

  const apply = () => {
    cam.setZoom(designZoom(scene));
    cam.centerOn(GAME_WIDTH / 2, GAME_HEIGHT / 2);
    scene.children.list.forEach(crisp);
  };

  const onAdded = (o: Phaser.GameObjects.GameObject) => crisp(o);
  scene.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, onAdded);
  scene.scale.on(Phaser.Scale.Events.RESIZE, apply);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.ADDED_TO_SCENE, onAdded);
    scene.scale.off(Phaser.Scale.Events.RESIZE, apply);
  });
  apply();
}

/** Zoom that fits the design box inside the current window. */
export function designZoom(scene: Phaser.Scene) {
  return Math.min(scene.scale.width / GAME_WIDTH, scene.scale.height / GAME_HEIGHT);
}
