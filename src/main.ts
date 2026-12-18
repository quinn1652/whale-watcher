import Phaser from 'phaser';
import '@fontsource/press-start-2p';
import { FONT, GAME_HEIGHT, GAME_WIDTH, PALETTE } from './config';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { BoatScene } from './scenes/BoatScene';
import { UIScene } from './scenes/UIScene';
import { PhotoScene } from './scenes/PhotoScene';
import { IdentifyScene } from './scenes/IdentifyScene';
import { SummaryScene } from './scenes/SummaryScene';

// Wait for the pixel font so Phaser text doesn't render in a fallback font.
await document.fonts.load(`16px ${FONT.pixel}`);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: PALETTE.uiPanel,
  // Nearest-neighbor scaling: keeps pixel art crisp at 3x zoom.
  pixelArt: true,
  roundPixels: true,
  physics: { default: 'arcade', arcade: { debug: false } },
  scale: {
    // Fits any screen (laptop or phone) while keeping the aspect ratio.
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  // Order matters: later scenes render on top (UI over Boat, Photo/Identify over UI).
  scene: [BootScene, TitleScene, BoatScene, UIScene, PhotoScene, IdentifyScene, SummaryScene],
});

// Dev only: poke at the game from the browser console, e.g.
//   __game.scene.getScene('Boat').startEncounter('srkw', 'port')
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
