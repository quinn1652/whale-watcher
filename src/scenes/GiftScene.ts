import Phaser from 'phaser';
import QRCode from 'qrcode';
import { fitToDesign, designZoom } from '../ui/fit';
import { GAME_WIDTH, PALETTE, SCENES, TEXT, textPx } from '../config';
import { makeButton, panel } from '../ui/widgets';
import { GIFT } from '../data/gift';
import { openGift, type SealedGift } from '../gift/crypto';
import { setGiftUnlocked } from '../state/save';

/** Content column (Sam stands to the left of it). */
const COL_X = 250, COL_W = 650;

/** The sealed gift; dev builds can swap in a test one (`window.__giftOverride`, used by verify). */
function sealedGift(): SealedGift | null {
  const override = import.meta.env.DEV ? (window as unknown as { __giftOverride?: SealedGift }).__giftOverride : undefined;
  return override ?? GIFT;
}

/** The unlocked secret: `{ url, message? }` as JSON, or (older seals) just the URL. */
function parseGift(secret: string): { url: string; message?: string } {
  try {
    const g = JSON.parse(secret) as { url?: unknown; message?: unknown };
    if (typeof g.url === 'string') return { url: g.url, message: typeof g.message === 'string' ? g.message : undefined };
  } catch {
    // plain URL
  }
  return { url: secret };
}

/**
 * The Christmas surprise, after the last curated trip (and from the title screen once
 * unlocked). The gift link is only in the build encrypted: the answer to the question is the
 * key (see src/gift/crypto.ts), so nobody who just finds the game can open it.
 */
export class GiftScene extends Phaser.Scene {
  private next: string = SCENES.Summary;
  private input$?: HTMLInputElement;
  private offInput?: () => void;
  private step: Phaser.GameObjects.GameObject[] = [];
  private checking = false;
  /** For verify: 'question' | 'checking' | 'wrong' | 'open' | 'unsealed'. */
  state = 'question';
  /** For verify: the unlocked link. */
  url: string | null = null;

  constructor() {
    super(SCENES.Gift);
  }

  create(data: { next?: string }) {
    this.next = data.next ?? SCENES.Summary;
    this.step = [];
    this.checking = false;
    this.url = null;
    fitToDesign(this, { backdrop: PALETTE.seaDark });
    // Typing in the answer box needs every key, including space (other scenes capture it).
    this.input.keyboard?.disableGlobalCapture();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.enableGlobalCapture();
      this.removeInput();
    });

    panel(this, 30, 20, GAME_WIDTH - 60, 500);
    const sam = this.add.sprite(140, 330, 'sam', 'down0').setScale(3);
    if (this.anims.exists('sam-walk-down')) sam.anims.play('sam-walk-down');
    this.confetti();

    const title = this.add.text(GAME_WIDTH / 2, 48, 'MERRY CHRISTMAS, SAM!', { ...TEXT.title, fontSize: textPx(26), align: 'center', wordWrap: { width: GAME_WIDTH - 200 } }).setOrigin(0.5, 0);
    // Trees beside the title, not in it, so they never wrap onto a line of their own.
    for (const side of [-1, 1]) {
      this.add.text(GAME_WIDTH / 2 + side * (title.width / 2 + 28), title.y + title.height / 2, '🎄', { fontSize: textPx(24) }).setOrigin(0.5);
    }
    const gift = sealedGift();
    if (!gift) {
      this.state = 'unsealed';
      this.add.text(COL_X, title.y + title.height + 30, 'The gift isn\'t wrapped yet!\n\n(Run npm run gift:seal.)', { ...TEXT.body, wordWrap: { width: COL_W } });
      makeButton(this, GAME_WIDTH / 2 + 100, 470, 'Continue', () => this.leave(), 260);
      return;
    }
    this.askStep(gift, title.y + title.height + 24);
  }

  private s<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.step.push(o);
    return o;
  }

  private askStep(gift: SealedGift, top: number) {
    this.state = 'question';
    const intro = this.s(this.add.text(COL_X, top, 'Before you go ashore, the crew has one more question for their favorite naturalist:', { ...TEXT.body, wordWrap: { width: COL_W } }));
    const q = this.s(this.add.text(COL_X, intro.y + intro.height + 16, gift.question, { ...TEXT.h2, fontSize: textPx(16), color: '#f2b134', wordWrap: { width: COL_W } }));
    const boxY = q.y + q.height + 18;
    const box = this.s(this.add.rectangle(COL_X, boxY, COL_W, parseInt(textPx(16)) + 24, 0xffffff).setOrigin(0).setStrokeStyle(3, PALETTE.uiAccent));
    const msg = this.s(this.add.text(COL_X, boxY + box.height + 12, '', { ...TEXT.body, fontSize: textPx(11), color: '#f2b134', wordWrap: { width: COL_W } }));
    this.makeInput(box);

    const submit = async () => {
      if (this.checking || !this.input$) return;
      const answer = this.input$.value;
      if (!answer.trim()) return;
      this.checking = true;
      this.state = 'checking';
      msg.setText('Checking… 🔐');
      const secret = await openGift(gift, answer);
      this.checking = false;
      if (!this.scene.isActive()) return;
      if (!secret) {
        this.state = 'wrong';
        msg.setText("Hmm, that's not it. Try again!");
        this.input$?.select();
        return;
      }
      setGiftUnlocked();
      this.openStep(parseGift(secret), top);
    };
    this.input$!.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') void submit();
    });
    this.s(makeButton(this, COL_X + 160, 470, 'Unlock 🎁', () => void submit(), 300));
    this.s(makeButton(this, COL_X + 500, 470, 'Skip for now', () => this.leave(), 260));
  }

  private async openStep(gift: { url: string; message?: string }, top: number) {
    this.removeInput();
    this.step.forEach((o) => o.destroy());
    this.step = [];
    this.url = gift.url;
    this.state = 'open';
    this.cameras.main.flash(300, 255, 255, 255);
    this.confetti();

    const qrSize = 190;
    const msg = this.s(this.add.text(COL_X, top, gift.message ?? "You did it! Here's a little something for all those whales, questions and puns. ❤️", { ...TEXT.body, wordWrap: { width: COL_W - qrSize - 30 } }));
    const tip = this.s(this.add.text(COL_X, msg.y + msg.height + 16, 'Scan the code with your phone, or open it here:', { ...TEXT.body, fontSize: textPx(10), color: '#bfe2f0', wordWrap: { width: COL_W - qrSize - 30 } }));
    this.s(makeButton(this, COL_X + 150, Math.max(tip.y + tip.height + 40, 330), 'Open your gift 🎁', () => window.open(gift.url, '_blank', 'noopener'), 300));
    this.s(makeButton(this, GAME_WIDTH / 2 + 100, 470, 'Continue', () => this.leave(), 260));

    // QR code: drawn from the link right here, so it never exists anywhere unencrypted.
    const canvas = document.createElement('canvas');
    await QRCode.toCanvas(canvas, gift.url, { margin: 2, scale: 1, errorCorrectionLevel: 'M' });
    if (!this.scene.isActive()) return;
    if (this.textures.exists('gift-qr')) this.textures.remove('gift-qr');
    this.textures.addCanvas('gift-qr', canvas);
    const qr = this.s(this.add.image(COL_X + COL_W - qrSize, top, 'gift-qr').setOrigin(0));
    qr.setScale(Math.floor(qrSize / canvas.width) || 1);
    qr.setName('gift-qr');
  }

  /** A real text box over the canvas (so phone keyboards work), kept on top of `box`. */
  private makeInput(box: Phaser.GameObjects.Rectangle) {
    this.removeInput();
    const el = document.createElement('input');
    el.type = 'text';
    el.autocomplete = 'off';
    el.setAttribute('autocapitalize', 'none');
    el.setAttribute('autocorrect', 'off');
    el.spellcheck = false;
    el.placeholder = 'Your answer';
    el.id = 'gift-answer';
    Object.assign(el.style, {
      position: 'fixed', zIndex: '10', boxSizing: 'border-box', border: 'none', outline: 'none',
      background: 'transparent', color: '#0b2233', fontFamily: '"Press Start 2P", monospace', padding: '0 10px',
    });
    document.body.appendChild(el);
    this.input$ = el;
    const place = () => {
      const rect = this.game.canvas.getBoundingClientRect();
      const cam = this.cameras.main;
      // design px → canvas px (camera zoom) → CSS px (scale.zoom: 1 on desktop, 1/DPR on phones)
      const k = designZoom(this) * this.scale.zoom;
      const view = cam.worldView;
      Object.assign(el.style, {
        left: `${rect.left + (box.x - view.x) * k}px`,
        top: `${rect.top + (box.y - view.y) * k}px`,
        width: `${box.width * k}px`,
        height: `${box.height * k}px`,
        fontSize: `${Math.max(16, parseInt(textPx(14)) * k)}px`, // 16+ px: iOS zooms the page into smaller inputs
      });
    };
    place();
    this.scale.on(Phaser.Scale.Events.RESIZE, place);
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, place);
    // Scene events outlive a restart, so these must come off when the box goes.
    this.offInput = () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, place);
      this.events.off(Phaser.Scenes.Events.POST_UPDATE, place);
    };
    if (!this.sys.game.device.input.touch) el.focus();
  }

  private removeInput() {
    this.offInput?.();
    this.offInput = undefined;
    this.input$?.remove();
    this.input$ = undefined;
  }

  private confetti() {
    const colors = [0xd2552b, 0xf2b134, 0x2a6db0, 0xffffff, 0x3f6b4a];
    for (let i = 0; i < 40; i++) {
      const c = this.add.rectangle(Phaser.Math.Between(40, GAME_WIDTH - 40), -10, 6, 6, Phaser.Utils.Array.GetRandom(colors)).setDepth(100);
      this.tweens.add({
        targets: c, y: 560, x: c.x + Phaser.Math.Between(-60, 60), angle: Phaser.Math.Between(-360, 360),
        duration: Phaser.Math.Between(1800, 3200), delay: Phaser.Math.Between(0, 900), onComplete: () => c.destroy(),
      });
    }
  }

  private leave() {
    this.removeInput();
    this.scene.start(this.next);
  }
}
