import Phaser from 'phaser';
import { SCENES } from '../config';
import { generatePlaceholderArt } from '../art/pixelArt';
import { GameState } from '../state/GameState';

/**
 * Loads (or generates) all assets.
 *
 * Right now everything is procedural placeholder art. When real pixel art exists,
 * put PNGs in /public/assets and load them here with the same keys, e.g.:
 *   this.load.spritesheet('sam', 'assets/sprites/sam.png', { frameWidth: 16, frameHeight: 24 });
 *   this.load.audio('shutter', 'assets/audio/shutter.ogg');
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.Boot);
  }

  create() {
    generatePlaceholderArt(this);
    this.makeBinocularMask();

    // Dev shortcut: jump straight to a scene, e.g.
    //   http://localhost:8080/?scene=Boat
    //   http://localhost:8080/?scene=Photo&whaleId=J27
    //   http://localhost:8080/?scene=Identify&whaleId=T65A&quality=0.4
    const params = new URLSearchParams(window.location.search);
    const jump = import.meta.env.DEV ? params.get('scene') : null;
    if (jump) {
      GameState.reset();
      const data: Record<string, unknown> = Object.fromEntries(params);
      if (params.has('quality')) data.quality = Number(params.get('quality'));
      this.scene.start(jump, data);
      return;
    }
    this.scene.start(SCENES.Title);
  }

  /** Full-screen black overlay with two overlapping circular "lenses" cut out. */
  private makeBinocularMask() {
    const { width, height } = this.scale;
    const tex = this.textures.createCanvas('binocular-mask', width, height)!;
    const ctx = tex.getContext();
    ctx.fillStyle = 'rgba(0,0,0,0.92)';
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'destination-out';
    for (const cx of [width / 2 - 150, width / 2 + 150]) {
      ctx.beginPath();
      ctx.arc(cx, height / 2, 250, 0, Math.PI * 2);
      ctx.fill();
    }
    tex.refresh();
  }
}
