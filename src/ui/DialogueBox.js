const FONT   = '"Press Start 2P", monospace';
const BOX_X  = 8;
const BOX_Y  = 232;
const BOX_W  = 464;
const BOX_H  = 80;
const PAD    = 10;
const DELAY  = 26; // ms per character

export default class DialogueBox {
  constructor(scene) {
    this.scene    = scene;
    this._typing  = false;
    this._target  = '';
    this._idx     = 0;
    this._timer   = null;
    this._onNext  = null;
    this._visible = false;

    this.gfx      = scene.add.graphics().setDepth(20);
    this.nameGfx  = scene.add.graphics().setDepth(20);

    this.nameText = scene.add
      .text(BOX_X + PAD, BOX_Y - 14, '', {
        fontFamily: FONT, fontSize: '7px', color: '#ffffff',
      })
      .setDepth(21).setVisible(false);

    this.bodyText = scene.add
      .text(BOX_X + PAD, BOX_Y + PAD, '', {
        fontFamily: FONT,
        fontSize: '8px',
        color: '#1a1a2e',
        wordWrap: { width: BOX_W - PAD * 2 },
        lineSpacing: 8,
      })
      .setDepth(21).setVisible(false);

    this.arrow = scene.add
      .text(BOX_X + BOX_W - 16, BOX_Y + BOX_H - 16, '▼', {
        fontFamily: FONT, fontSize: '7px', color: '#2040a0',
      })
      .setDepth(21).setVisible(false);

    // Blink the continue arrow
    scene.tweens.add({
      targets: this.arrow, alpha: 0.15,
      duration: 420, yoyo: true, repeat: -1,
    });

    this._render(false);
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  show(speaker, text, onNext) {
    this._target  = text;
    this._idx     = 0;
    this._typing  = true;
    this._onNext  = onNext || null;
    this._visible = true;

    this._drawBox(speaker);
    this._render(true);
    this.nameText.setText(speaker || '');
    this.bodyText.setText('');
    this.arrow.setVisible(false);

    if (this._timer) { this._timer.remove(); this._timer = null; }
    this._timer = this.scene.time.addEvent({
      delay: DELAY, callback: this._tick, callbackScope: this, loop: true,
    });
  }

  advance() {
    if (this._typing) {
      this._skipToEnd();
    } else if (this._onNext) {
      this._onNext();
    }
  }

  hide() {
    this._visible = false;
    this._render(false);
    this.gfx.clear();
    this.nameGfx.clear();
    if (this._timer) { this._timer.remove(); this._timer = null; }
  }

  get visible() { return this._visible; }
  get typing()  { return this._typing;  }

  // ── Private ────────────────────────────────────────────────────────────────

  _tick() {
    if (this._idx <= this._target.length) {
      this.bodyText.setText(this._target.slice(0, this._idx));
      this._idx++;
    } else {
      this._typing = false;
      this.arrow.setVisible(true);
      this._timer.remove();
      this._timer = null;
    }
  }

  _skipToEnd() {
    this._typing = false;
    if (this._timer) { this._timer.remove(); this._timer = null; }
    this.bodyText.setText(this._target);
    this.arrow.setVisible(true);
  }

  _drawBox(speaker) {
    // Main panel
    this.gfx.clear();
    this.gfx.fillStyle(0x000000, 0.3);
    this.gfx.fillRoundedRect(BOX_X + 3, BOX_Y + 3, BOX_W, BOX_H, 5); // shadow
    this.gfx.fillStyle(0xf5f0e0, 1);
    this.gfx.fillRoundedRect(BOX_X, BOX_Y, BOX_W, BOX_H, 5);
    this.gfx.lineStyle(3, 0x2040a0, 1);
    this.gfx.strokeRoundedRect(BOX_X, BOX_Y, BOX_W, BOX_H, 5);
    this.gfx.lineStyle(1, 0x6878c8, 1);
    this.gfx.strokeRoundedRect(BOX_X + 4, BOX_Y + 4, BOX_W - 8, BOX_H - 8, 3);

    // Name tag
    this.nameGfx.clear();
    if (speaker) {
      const tw = Math.max(72, speaker.length * 8 + 16);
      this.nameGfx.fillStyle(0x2040a0, 1);
      this.nameGfx.fillRoundedRect(BOX_X, BOX_Y - 18, tw, 20, 3);
    }
  }

  _render(v) {
    this.gfx.setVisible(v);
    this.nameGfx.setVisible(v);
    this.nameText.setVisible(v);
    this.bodyText.setVisible(v);
    if (!v) this.arrow.setVisible(false);
  }
}
