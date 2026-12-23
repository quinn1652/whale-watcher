import Phaser from 'phaser';
import { FONT, PALETTE, SCENES } from '../config';
import { canGoFullscreen, goFullscreen, safeInsets, touch } from '../ui/touch';

/**
 * TOUCH CONTROLS (phones and tablets only; see ui/touch.ts).
 *
 * Runs on top of every other scene for the whole game. It is NOT laid out in the 960×540 design
 * box: the joystick and button sit in the real screen corners at thumb size (CSS px; the camera
 * zooms by the screen's pixel density), inside the
 * iPhone safe areas.
 *  - Bottom left: a floating joystick. It appears where the thumb lands and walks Sam.
 *  - Bottom right: the action button. On the boat it does the current interaction (and is held
 *    for "(hold)" chores), with the binoculars up it lowers them, in photo mode it's the shutter.
 *  - Top left, only when the page isn't fullscreen: a button to go (back) to fullscreen. The
 *    first tap of the game already asks for it; this is for after Android's back gesture exits.
 *
 * Phaser only gives a tap to the top scene that has something interactive under it, so taps on
 * these controls never reach the game below, and taps elsewhere pass straight through.
 */
const BASE_R = 56;
const KNOB_R = 24;
const BUTTON_R = 44;
const MARGIN = 28;
const FS_SIZE = 36;

export class TouchScene extends Phaser.Scene {
  private zone!: Phaser.GameObjects.Zone;
  private stick!: Phaser.GameObjects.Graphics;
  private button!: Phaser.GameObjects.Arc;
  private buttonText!: Phaser.GameObjects.Text;
  /** The shutter button's camera icon (drawn, so it sits dead center; emoji glyphs don't). */
  private cameraIcon!: Phaser.GameObjects.Graphics;
  private fsButton!: Phaser.GameObjects.Container;
  private joyId = -1;
  private buttonId = -1;
  private base = { x: 0, y: 0 };
  private home = { x: 0, y: 0 };

  constructor() {
    super(SCENES.Touch);
  }

  create() {
    this.input.addPointer(2); // joystick + button at the same time (plus one spare)

    this.zone = this.add.zone(0, 0, 1, 1).setOrigin(0).setInteractive();
    this.stick = this.add.graphics();
    this.button = this.add.circle(0, 0, BUTTON_R, PALETTE.uiAccent, 0.85).setStrokeStyle(4, PALETTE.uiPanel).setInteractive();
    this.buttonText = this.add
      .text(0, 0, '', { fontFamily: FONT.pixel, fontSize: '9px', color: '#0b2233', align: 'center', lineSpacing: 4, wordWrap: { width: BUTTON_R * 1.7 } })
      .setOrigin(0.5)
      .setResolution(Math.max(1, Math.ceil(window.devicePixelRatio || 1)));
    // A chunky camera, centered on (0, 0): body, viewfinder hump, lens, flash.
    const ink = 0x0b2233;
    this.cameraIcon = this.add.graphics().setVisible(false);
    this.cameraIcon.fillStyle(ink, 1).fillRoundedRect(-22, -12, 44, 28, 5).fillRect(-9, -18, 18, 7);
    this.cameraIcon.fillStyle(0xffffff, 0.9).fillRect(11, -8, 6, 3);
    this.cameraIcon.fillStyle(PALETTE.uiAccent, 1).fillCircle(0, 2, 10);
    this.cameraIcon.fillStyle(ink, 1).fillCircle(0, 2, 7);
    this.cameraIcon.fillStyle(0xffffff, 0.85).fillRect(-4, -2, 3, 3);

    // Fullscreen button: four corner brackets. Browsers only allow fullscreen from a tap, and
    // Phaser handles pointer-up inside the browser's own touch event, so this counts.
    const fs = this.add.graphics();
    const h = FS_SIZE / 2, c = 6;
    fs.fillStyle(0x0b2233, 0.55).fillRoundedRect(-h, -h, FS_SIZE, FS_SIZE, 6);
    fs.lineStyle(3, 0xffffff, 0.9);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = sx * (h - 7), y = sy * (h - 7);
      fs.lineBetween(x, y, x - sx * c, y).lineBetween(x, y, x, y - sy * c);
    }
    this.fsButton = this.add.container(0, 0, [fs]).setSize(FS_SIZE + 16, FS_SIZE + 16).setInteractive();
    this.fsButton.on('pointerup', () => goFullscreen());

    this.zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.joyId !== -1) return;
      this.joyId = p.id;
      this.base = { x: p.worldX, y: p.worldY };
      this.moveStick(p);
    });
    this.button.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.buttonId = p.id;
      touch.held = true;
      touch.pressed = true;
      this.button.setScale(0.92);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.id === this.joyId) this.moveStick(p);
    });
    const release = (p: Phaser.Input.Pointer) => {
      if (p.id === this.joyId) this.releaseStick();
      if (p.id === this.buttonId) this.releaseButton();
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    this.input.on('gameout', () => {
      this.releaseStick();
      this.releaseButton();
    });

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this));
    this.layout();
  }

  private layout() {
    // Laid out in CSS px: on a phone the canvas has several device pixels per CSS pixel
    // (see main.ts), so the camera zooms by that much from the top-left corner.
    const dpr = 1 / this.scale.zoom;
    const w = this.scale.width / dpr, h = this.scale.height / dpr;
    const ins = safeInsets();
    this.cameras.main.setSize(this.scale.width, this.scale.height).setOrigin(0, 0).setZoom(dpr).setScroll(0, 0);
    // The joystick can start anywhere in the lower-left part of the screen.
    this.zone.setPosition(0, h * 0.35).setSize(w * 0.45, h * 0.65);
    this.zone.input!.hitArea.setTo(0, 0, w * 0.45, h * 0.65);
    this.home = { x: ins.left + MARGIN + BASE_R, y: h - ins.bottom - MARGIN - BASE_R };
    const bx = w - ins.right - MARGIN - BUTTON_R, by = h - ins.bottom - MARGIN - BUTTON_R;
    this.button.setPosition(bx, by);
    this.buttonText.setPosition(bx, by);
    this.cameraIcon.setPosition(bx, by);
    this.fsButton.setPosition(ins.left + 12 + FS_SIZE / 2, ins.top + 12 + FS_SIZE / 2);
  }

  private moveStick(p: Phaser.Input.Pointer) {
    let dx = p.worldX - this.base.x, dy = p.worldY - this.base.y;
    const d = Math.hypot(dx, dy);
    if (d > BASE_R) {
      dx *= BASE_R / d;
      dy *= BASE_R / d;
    }
    touch.x = dx / BASE_R;
    touch.y = dy / BASE_R;
  }

  private releaseStick() {
    this.joyId = -1;
    touch.x = touch.y = 0;
  }

  private releaseButton() {
    this.buttonId = -1;
    touch.held = false;
    this.button.setScale(1);
  }

  update() {
    // The mode is only trusted while the scene that set it is actually running (the boat is
    // paused under the chart and the camera, for example).
    const boat = this.scene.isActive(SCENES.Boat);
    let mode = touch.mode;
    if ((mode === 'walk' || mode === 'binoculars') && !boat) mode = 'none';
    if (mode === 'photo' && !this.scene.isActive(SCENES.Photo)) mode = 'none';
    if (!touch.enabled) mode = 'none';

    // Only on the title and walking around the boat: elsewhere that corner holds menus and photos.
    const fsHere = this.scene.isActive(SCENES.Title) || mode === 'walk';
    this.fsButton.setVisible(touch.enabled && fsHere && canGoFullscreen());

    const walking = mode === 'walk';
    this.zone.setVisible(walking);
    if (!walking && this.joyId !== -1) this.releaseStick();
    this.drawStick(walking);

    const photo = mode === 'photo';
    const label = mode === 'walk' ? touch.label : mode === 'binoculars' ? 'LOWER' : null;
    const showButton = mode !== 'none';
    this.button.setVisible(showButton).setFillStyle(PALETTE.uiAccent, label || photo ? 0.9 : 0.35);
    this.buttonText.setVisible(showButton && !photo).setText(label ?? '');
    this.cameraIcon.setVisible(showButton && photo);
    if (!showButton) {
      if (this.buttonId !== -1) this.releaseButton();
      touch.pressed = false;
    }
  }

  private drawStick(show: boolean) {
    const g = this.stick.clear();
    if (!show) return;
    const active = this.joyId !== -1;
    const c = active ? this.base : this.home;
    g.fillStyle(0x0b2233, active ? 0.35 : 0.2).fillCircle(c.x, c.y, BASE_R);
    g.lineStyle(3, 0xffffff, active ? 0.7 : 0.35).strokeCircle(c.x, c.y, BASE_R);
    g.fillStyle(0xffffff, active ? 0.85 : 0.4).fillCircle(c.x + touch.x * BASE_R, c.y + touch.y * BASE_R, KNOB_R);
  }
}
