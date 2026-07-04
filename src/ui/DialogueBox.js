import Phaser from 'phaser';

const FONT  = '"Press Start 2P", monospace';
const BOX_X = 8;
const BOX_Y = 232;
const BOX_W = 464;
const BOX_H = 80;
const PAD   = 10;
const DELAY = 26;        // ms per character
const MAX_LINES = 3;     // wrapped lines per page before the box paginates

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
    this._locked  = false;      // when true, advancing is blocked (e.g. while an SFX plays)
    this._lastSpeaker = null;   // for prefixing a speaker's name when they start talking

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

    const bodyStyle = {
      fontFamily: FONT,
      fontSize: '10px',
      color: '#3a3a52',
      wordWrap: { width: BOX_W - PAD * 2 },
      lineSpacing: 8,
      padding: { top: 3, bottom: 1 },
    };
    this.bodyText = scene.add
      .text(BOX_X + PAD, BOX_Y + PAD, '', bodyStyle)
      .setDepth(21).setVisible(false).setScrollFactor(0);

    // Overlay that recolors just the "SPEAKER:" prefix in the speaker's accent
    // color. Sits exactly over the body's first characters (the font is
    // monospace, so it aligns). Only shown on the first page of a speaker's turn.
    this.prefixText = scene.add
      .text(BOX_X + PAD, BOX_Y + PAD, '', bodyStyle)
      .setDepth(22).setVisible(false).setScrollFactor(0);

    this.arrow = scene.add
      .text(BOX_X + BOX_W - 20, BOX_Y + BOX_H - 26, '▼', {
        fontFamily: FONT, fontSize: '14px', color: '#2040a0',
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
    // Prepend the speaker's name (in caps) the first time they talk — at the
    // start of a sequence or right after a different speaker. Consecutive lines
    // from the same speaker aren't re-prefixed, and speaker-less narration (grey
    // boxes) is never prefixed and resets the tracker.
    let body = text || '';
    this._prefixStr = '';
    if (speaker && speaker !== this._lastSpeaker) {
      this._prefixStr = `${speaker.toUpperCase()}:`;   // recolored via the overlay
      body = `${this._prefixStr} ${body}`;
    }
    this._prefixLen = this._prefixStr.length;
    this._lastSpeaker = speaker || null;

    this._onNext  = onNext || null;
    this._visible = true;
    this._color   = speakerColor(speaker);
    this.prefixText.setColor('#' + this._color.main.toString(16).padStart(6, '0'));

    this.arrow.setColor('#' + this._color.main.toString(16).padStart(6, '0'));
    this._drawBox(speaker);
    this._render(true);
    this.nameText.setText(speaker || '');
    this.bodyText.setText('');
    this.arrow.setVisible(false);

    // Split long copy into pages that fit the box, so monologues don't overflow.
    const lines = this.bodyText.getWrappedText(body);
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
    this._paintPrefix(0);
    this.arrow.setVisible(false);
    if (this._timer) { this._timer.remove(); this._timer = null; }
    this._timer = this.scene.time.addEvent({
      delay: DELAY, callback: this._tick, callbackScope: this, loop: true,
    });
  }

  advance() {
    if (this._locked) return;   // held (e.g. until an SFX finishes)
    if (this._typing) { this._skipToEnd(); return; }
    if (this._page < this._pages.length - 1) { this._page++; this._startPage(); return; }
    // Null the callback before invoking so a stray extra advance (e.g. mashing
    // confirm during a post-narrate delay) can't fire the same callback twice.
    if (this._onNext) { const cb = this._onNext; this._onNext = null; this._advancing = true; cb(); this._advancing = false; }
  }

  hide() {
    this._visible = false;
    this._lastSpeaker = null;   // next speaker to open the box will be re-prefixed
    this._render(false);
    this.gfx.clear();
    this.nameGfx.clear();
    if (this._timer) { this._timer.remove(); this._timer = null; }
  }

  get visible() { return this._visible; }
  get typing()  { return this._typing;  }

  lock(v) { this._locked = v; }   // block/unblock advancing

  // ── Private ────────────────────────────────────────────────────────────────

  _tick() {
    if (this._idx <= this._target.length) {
      this.bodyText.setText(this._target.slice(0, this._idx));
      this._paintPrefix(this._idx);
      this._idx++;
    } else {
      this._typing = false;
      this._paintPrefix();
      this.arrow.setVisible(true);
      if (this._timer) { this._timer.remove(); this._timer = null; }
    }
  }

  _skipToEnd() {
    this._typing = false;
    if (this._timer) { this._timer.remove(); this._timer = null; }
    this.bodyText.setText(this._target);
    this._paintPrefix();
    this.arrow.setVisible(true);
  }

  // Recolor the "SPEAKER:" prefix in the accent color by overlaying it on the
  // body's first characters. Only on page 0; tracks the typewriter reveal.
  _paintPrefix(revealed) {
    if (this._visible && this._page === 0 && this._prefixStr) {
      const n = revealed == null ? this._prefixLen : Math.min(revealed, this._prefixLen);
      this.prefixText.setText(this._prefixStr.slice(0, n));
      this.prefixText.setVisible(true);
    } else {
      this.prefixText.setText('');
      this.prefixText.setVisible(false);
    }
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
    if (!v) { this.arrow.setVisible(false); this.prefixText.setVisible(false); }
  }
}
