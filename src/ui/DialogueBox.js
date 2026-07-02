const FONT   = '"Press Start 2P", monospace';
const BOX_X  = 8;
const BOX_Y  = 232;
const BOX_W  = 464;
const BOX_H  = 80;
const PAD    = 10;
const DELAY  = 26; // ms per character
const MAX_LINES = 4; // wrapped lines per page before the box paginates

// Dialogue-box color by speaker. main = border/name-tag, light = inner highlight.
const COLORS = {
  yvonne:  { main: 0xc8323c, light: 0xe87884 }, // red
  abigail: { main: 0x2040a0, light: 0x6878c8 }, // blue
  grunt:   { main: 0x149090, light: 0x5cc4c4 }, // teal (Team Fur-ocket)
  baron:   { main: 0x7a30a8, light: 0xb878dc }, // purple (Baron Von Woofer)
  an:      { main: 0x2f9e44, light: 0x7bd88f }, // green (AN the dino)
  other:   { main: 0x6a6a78, light: 0xa4a4b4 }, // gray (everyone else / narration)
};

function speakerColor(speaker) {
  const s = (speaker || '').toUpperCase();
  if (s.includes('YVONNE')) return COLORS.yvonne;
  if (s.includes('ABIGAIL')) return COLORS.abigail;
  if (s.includes('GRUNT') || s.includes('FUR-OCKET') || s.includes('GRETCHEN') || s.includes('BRENT')) return COLORS.grunt;
  if (s.includes('BARON') || s.includes('WOOFER')) return COLORS.baron;
  if (s === 'AN') return COLORS.an;
  return COLORS.other;
}

export default class DialogueBox {
  constructor(scene) {
    this.scene    = scene;
    this._typing  = false;
    this._target  = '';
    this._idx     = 0;
    this._timer   = null;
    this._onNext  = null;
    this._visible = false;

    // scrollFactor(0) pins these to the camera so the box stays on screen
    // even when the camera scrolls (e.g. the scrolling Neighborhood map).
    this.gfx      = scene.add.graphics().setDepth(20).setScrollFactor(0);
    this.nameGfx  = scene.add.graphics().setDepth(20).setScrollFactor(0);

    this.nameText = scene.add
      .text(BOX_X + PAD, BOX_Y - 14, '', {
        fontFamily: FONT, fontSize: '7px', color: '#ffffff',
        padding: { top: 3, bottom: 1 },
      })
      .setDepth(21).setVisible(false).setScrollFactor(0);

    this.bodyText = scene.add
      .text(BOX_X + PAD, BOX_Y + PAD, '', {
        fontFamily: FONT,
        fontSize: '8px',
        color: '#1a1a2e',
        wordWrap: { width: BOX_W - PAD * 2 },
        lineSpacing: 8,
        padding: { top: 3, bottom: 1 },
      })
      .setDepth(21).setVisible(false).setScrollFactor(0);

    this.arrow = scene.add
      .text(BOX_X + BOX_W - 16, BOX_Y + BOX_H - 16, '▼', {
        fontFamily: FONT, fontSize: '7px', color: '#2040a0',
      })
      .setDepth(21).setVisible(false).setScrollFactor(0);

    // Blink the continue arrow
    scene.tweens.add({
      targets: this.arrow, alpha: 0.15,
      duration: 420, yoyo: true, repeat: -1,
    });

    this._render(false);
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  show(speaker, text, onNext) {
    this._onNext  = onNext || null;
    this._visible = true;
    this._color   = speakerColor(speaker);

    this.arrow.setColor('#' + this._color.main.toString(16).padStart(6, '0'));
    this._drawBox(speaker);
    this._render(true);
    this.nameText.setText(speaker || '');
    this.bodyText.setText('');
    this.arrow.setVisible(false);

    // Split long copy into pages that fit the box, so monologues don't overflow.
    const lines = this.bodyText.getWrappedText(text || '');
    this._pages = [];
    for (let i = 0; i < lines.length; i += MAX_LINES)
      this._pages.push(lines.slice(i, i + MAX_LINES).join('\n').trimEnd());
    if (!this._pages.length) this._pages = [''];
    this._page = 0;
    this._startPage();
  }

  _startPage() {
    this._target = this._pages[this._page];
    this._idx    = 0;
    this._typing = true;
    this.bodyText.setText('');
    this.arrow.setVisible(false);
    if (this._timer) { this._timer.remove(); this._timer = null; }
    this._timer = this.scene.time.addEvent({
      delay: DELAY, callback: this._tick, callbackScope: this, loop: true,
    });
  }

  advance() {
    if (this._typing) { this._skipToEnd(); return; }
    if (this._page < this._pages.length - 1) { this._page++; this._startPage(); return; }
    if (this._onNext) this._onNext();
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
      if (this._timer) { this._timer.remove(); this._timer = null; }
    }
  }

  _skipToEnd() {
    this._typing = false;
    if (this._timer) { this._timer.remove(); this._timer = null; }
    this.bodyText.setText(this._target);
    this.arrow.setVisible(true);
  }

  _drawBox(speaker) {
    const { main, light } = this._color;

    // Main panel
    this.gfx.clear();
    this.gfx.fillStyle(0x000000, 0.3);
    this.gfx.fillRoundedRect(BOX_X + 3, BOX_Y + 3, BOX_W, BOX_H, 5); // shadow
    this.gfx.fillStyle(0xf5f0e0, 1);
    this.gfx.fillRoundedRect(BOX_X, BOX_Y, BOX_W, BOX_H, 5);
    this.gfx.lineStyle(3, main, 1);
    this.gfx.strokeRoundedRect(BOX_X, BOX_Y, BOX_W, BOX_H, 5);
    this.gfx.lineStyle(1, light, 1);
    this.gfx.strokeRoundedRect(BOX_X + 4, BOX_Y + 4, BOX_W - 8, BOX_H - 8, 3);

    // Name tag
    this.nameGfx.clear();
    if (speaker) {
      const tw = Math.max(72, speaker.length * 8 + 16);
      this.nameGfx.fillStyle(main, 1);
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
