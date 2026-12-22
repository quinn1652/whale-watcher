import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SCENES } from '../config';
import { generatePlaceholderArt } from '../art/pixelArt';
import { makeChartTexture } from '../art/chartArt';
import { HAND_DRAWN } from '../art/handDrawn';
import { GameState } from '../state/GameState';
import { resetSave, setTripsDone } from '../state/save';

/**
 * Loads (or generates) all assets.
 *
 * Most art is procedural (src/art/pixelArt.ts). Hand-drawn character sheets
 * listed in src/art/handDrawn.ts are loaded here first and take priority.
 * Other assets go in /public/assets, e.g.:
 *   this.load.audio('shutter', 'assets/audio/shutter.ogg');
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.Boot);
  }

  preload() {
    for (const [key, url] of Object.entries(HAND_DRAWN)) this.load.image(key, url);
  }

  create() {
    generatePlaceholderArt(this);
    makeChartTexture(this);
    this.makeBinocularMask();
    this.scene.launch(SCENES.Touch); // stays on top for the whole game (draws nothing on desktop)

    // Dev: ?export=sam downloads that character's sheet as a PNG template to draw over.
    const exportKey = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('export') : null;
    if (exportKey && this.textures.exists(exportKey)) this.downloadTexture(exportKey);

    // Dev shortcut: jump straight to a scene, e.g.
    //   http://localhost:8080/?scene=Boat
    //   http://localhost:8080/?scene=Photo&whaleId=J27
    //   http://localhost:8080/?scene=Identify&whaleId=T65A&quality=0.4
    //   http://localhost:8080/?scene=Boat&trip=5   (the gift trip)
    const params = new URLSearchParams(window.location.search);
    // Dev: ?resetSave forgets this device's trips; ?trip=5 makes the next trip curated trip 5.
    if (import.meta.env.DEV && params.has('resetSave')) resetSave();
    if (import.meta.env.DEV && params.has('trip')) setTripsDone(Number(params.get('trip')) - 1);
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

  private downloadTexture(key: string) {
    const src = this.textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const canvas = document.createElement('canvas');
    canvas.width = src.width;
    canvas.height = src.height;
    canvas.getContext('2d')!.drawImage(src, 0, 0);
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${key}.png`;
    a.click();
  }

  /** Full-screen black overlay with two overlapping circular "lenses" cut out. */
  private makeBinocularMask() {
    const width = GAME_WIDTH, height = GAME_HEIGHT;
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
