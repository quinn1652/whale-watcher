import Phaser from 'phaser';
import { fitToDesign } from '../ui/fit';
import { GAME_HEIGHT, GAME_WIDTH, PALETTE, SCENES, TEXT } from '../config';
import { getWhale, type WhaleProfile } from '../data/whales';
import { CLOSEUP_PX, paintSea, paintSky, paintSplash, whaleTexture } from '../art/whaleArt';
import { canvasTexture } from '../art/pixelKit';
import { toast } from '../ui/widgets';

/**
 * PHOTO-ID (overlay launched from the boat rail; the BoatScene is paused underneath).
 * This is the one deliberate "close-up" view: looking through Sam's camera.
 *
 * The whale surfaces a few times then takes a long dive.
 * Move the viewfinder with the mouse and click (or press SPACE) to take a photo.
 * Photo quality = how much of the fin + saddle patch is out of the water
 *               × how centered the whale is in the frame.
 * Best shot goes to the Identify scene.
 *
 * TODO ideas: zoom lens, focus lag, spray/glare, passengers' heads in the way,
 * surfacing patterns that differ by species (humpback fluke-up dive = fluke ID shot!).
 */
const SURFACINGS = 4;
const SHOTS = 6;
const SURFACE_MS = 2200;

export class PhotoScene extends Phaser.Scene {
  private whale!: WhaleProfile;
  private whaleObj!: Phaser.GameObjects.Image;
  private splash!: Phaser.GameObjects.Image;
  private viewfinder!: Phaser.GameObjects.Container;
  private exposure = 0;
  private shotsLeft = SHOTS;
  private best = 0;
  private shotsText!: Phaser.GameObjects.Text;
  private waterY = 330;
  private finished = false;

  constructor() {
    super(SCENES.Photo);
  }

  create(data: { whaleId: string }) {
    fitToDesign(this, { backdrop: PALETTE.seaDark });
    this.whale = getWhale(data.whaleId);
    this.shotsLeft = SHOTS;
    this.best = 0;
    this.exposure = 0;
    this.finished = false;
    const width = GAME_WIDTH, height = GAME_HEIGHT;

    // Backdrops are painted at art resolution and shown at CLOSEUP_PX (matches the boat's pixel size).
    const S = CLOSEUP_PX;
    const skyH = this.waterY / S, seaH = (height - this.waterY) / S;
    if (!this.textures.exists('photo-sky')) canvasTexture(this, 'photo-sky', width / S, skyH, (ctx) => paintSky(ctx, 0, 0, width / S, skyH, 7));
    if (!this.textures.exists('photo-sea')) canvasTexture(this, 'photo-sea', width / S, seaH, (ctx) => paintSea(ctx, 0, 0, width / S, seaH, 11));
    if (!this.textures.exists('photo-splash')) canvasTexture(this, 'photo-splash', 90, 12, (ctx) => paintSplash(ctx, 45, 8, 44, 6));
    this.add.image(0, 0, 'photo-sky').setOrigin(0).setScale(S);

    const tex = whaleTexture(this, this.whale.id, this.whale.species, this.whale.features, 1);
    this.whaleObj = this.add.image(-400, this.waterY + 200, tex.key).setOrigin(tex.originX, tex.originY).setScale(S);

    this.add.image(0, this.waterY, 'photo-sea').setOrigin(0).setScale(S);
    // Foam where the whale breaks the surface
    this.splash = this.add.image(-400, this.waterY, 'photo-splash').setOrigin(0.5, 0.75).setScale(S).setAlpha(0);

    // Viewfinder brackets: chunky pixel corners + red focus dot.
    const vf = this.add.graphics();
    const W = 220, H = 160, L = 30, T = 2 * S;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const cx = (sx * W) / 2, cy = (sy * H) / 2;
      const hx = sx < 0 ? cx : cx - L, vy = sy < 0 ? cy : cy - L;
      const bx = sx < 0 ? cx : cx - T, by = sy < 0 ? cy : cy - T;
      vf.fillStyle(0x0a1a26, 0.6).fillRect(hx + S, by + S, L, T).fillRect(bx + S, vy + S, T, L);
      vf.fillStyle(0xffffff, 0.95).fillRect(hx, by, L, T).fillRect(bx, vy, T, L);
    }
    vf.fillStyle(0xff4444, 1).fillRect(-S, -S, 2 * S, 2 * S);
    this.viewfinder = this.add.container(width / 2, this.waterY - 40, [vf]);
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.viewfinder.setPosition(p.worldX, p.worldY));

    this.add.text(20, 16, 'GET THE FIN + SADDLE PATCH!', { ...TEXT.body, stroke: '#0a1a26', strokeThickness: 4 });
    this.shotsText = this.add.text(width - 20, 16, '', { ...TEXT.body, stroke: '#0a1a26', strokeThickness: 4 }).setOrigin(1, 0);
    this.updateShots();

    this.input.on('pointerdown', () => this.snap());
    this.input.keyboard?.on('keydown-SPACE', () => this.snap());

    this.runSurfacings();
  }

  private runSurfacings() {
    const width = GAME_WIDTH;
    const startX = Phaser.Math.Between(150, 350);
    const dir = Math.random() < 0.5 ? 1 : -1;
    const x0 = dir === 1 ? startX : width - startX;
    let i = 0;
    const next = () => {
      if (i >= SURFACINGS || this.finished) return this.finish();
      const x = x0 + dir * i * 150;
      this.whaleObj.setPosition(x, this.waterY + 200);
      this.tweens.addCounter({
        from: 0,
        to: Math.PI,
        duration: SURFACE_MS,
        delay: Phaser.Math.Between(400, 1400),
        onUpdate: (tw) => {
          const t = tw.getValue() ?? 0;
          this.exposure = Math.sin(t);
          // At peak the saddle patch (just below the fin base) clears the water.
          // Snap to the art-pixel grid so the sprite never lands between pixels.
          const snap = (v: number) => Math.round(v / CLOSEUP_PX) * CLOSEUP_PX;
          this.whaleObj.y = snap(this.waterY - 28 + (1 - this.exposure) * 240);
          this.whaleObj.x = snap(x + dir * (t / Math.PI) * 60);
          this.splash.setPosition(this.whaleObj.x, this.waterY).setAlpha(Math.min(1, this.exposure * 1.5));
        },
        onComplete: () => {
          this.exposure = 0;
          this.splash.setAlpha(0);
          i++;
          next();
        },
      });
    };
    next();
  }

  private snap() {
    if (this.finished || this.shotsLeft <= 0) return;
    this.shotsLeft--;
    this.updateShots();
    this.cameras.main.flash(120, 255, 255, 255);

    const dx = Math.abs(this.viewfinder.x - this.whaleObj.x);
    const dy = Math.abs(this.viewfinder.y - (this.waterY - 40));
    const centered = Phaser.Math.Clamp(1 - (dx / 160 + dy / 200), 0, 1);
    const q = Math.pow(this.exposure, 1.5) * centered;
    this.best = Math.max(this.best, q);
    toast(this, q > 0.7 ? 'Great ID shot!' : q > 0.35 ? 'Okay shot…' : q > 0 ? 'Mostly splash.' : 'Just water. 🌊', 90);
    if (this.shotsLeft <= 0) this.time.delayedCall(800, () => this.finish());
  }

  private updateShots() {
    this.shotsText.setText(`Shots left: ${this.shotsLeft}`);
  }

  private finish() {
    if (this.finished) return;
    this.finished = true;
    toast(this, 'Long dive… let’s check the photos!', 200);
    this.time.delayedCall(1500, () => this.scene.start(SCENES.Identify, { whaleId: this.whale.id, quality: this.best }));
  }
}
