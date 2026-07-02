import Phaser from 'phaser';
import { loadBgm, playBgm } from '../audio/bgm.js';

// Reusable nickname overlay — same look as the post-catch naming in CatchScene.
// Launch over a paused scene:
//   this.scene.pause();
//   this.scene.launch('NameDogScene', { breed, frontPath, onDone: (name) => {...} });
// onDone is called with the chosen name (or the breed if the player declines).
const FONT = '"Press Start 2P", monospace';
const W = 480, H = 320;
const MAX_NAME = 12;

export default class NameDogScene extends Phaser.Scene {
  constructor() { super({ key: 'NameDogScene' }); }

  init(data) { this.args = data || {}; this.breed = this.args.breed || 'Dog'; }

  preload() {
    this.dogKey = 'name_' + this.breed.replace(/\s+/g, '_');
    if (this.args.frontPath && !this.textures.exists(this.dogKey)) this.load.image(this.dogKey, this.args.frontPath);
    loadBgm(this);
  }

  create() {
    this.scene.bringToTop();
    playBgm(this, 'caught', { fade: false });   // same catch jingle as wild catches

    // Calm cover + centered dog.
    const cover = this.add.graphics().setDepth(0);
    cover.fillGradientStyle(0xeaf4ef, 0xeaf4ef, 0xd6ece1, 0xd6ece1, 1);
    cover.fillRect(0, 0, W, H);
    if (this.textures.exists(this.dogKey)) {
      const dog = this.add.image(W / 2, 120, this.dogKey).setOrigin(0.5, 0.5).setDepth(1);
      dog.setScale(Math.min(200 / dog.width, 180 / dog.height));
    }

    // Prompt box (bottom), matching the dialogue box style.
    const pg = this.add.graphics().setDepth(2);
    pg.fillStyle(0x000000, 0.3); pg.fillRoundedRect(11, 235, 464, 80, 5);
    pg.fillStyle(0xf5f0e0, 1);   pg.fillRoundedRect(8, 232, 464, 80, 5);
    pg.lineStyle(3, 0x2040a0, 1); pg.strokeRoundedRect(8, 232, 464, 80, 5);

    this.prompt = this.add.text(22, 252, `Give a nickname to the\n${this.breed.toUpperCase()}?`,
      { fontFamily: FONT, fontSize: '9px', color: '#1a1a2e', lineSpacing: 8, padding: { top: 3 } }).setDepth(3);

    // Yes/No box (right).
    const bx = 356, by = 150, bw = 104, bh = 70;
    const yg = this.add.graphics().setDepth(2);
    yg.fillStyle(0x000000, 0.3); yg.fillRoundedRect(bx + 3, by + 3, bw, bh, 5);
    yg.fillStyle(0xf5f0e0, 1);   yg.fillRoundedRect(bx, by, bw, bh, 5);
    yg.lineStyle(3, 0x2040a0, 1); yg.strokeRoundedRect(bx, by, bw, bh, 5);
    this.yesNoBox = yg;
    this._rows = [{ label: 'Yes', y: by + 16 }, { label: 'No', y: by + 40 }];
    this.rowTexts = this._rows.map((row, i) => {
      const t = this.add.text(bx + 34, row.y, row.label, { fontFamily: FONT, fontSize: '11px', color: '#1a1a2e', padding: { top: 3 } }).setDepth(3);
      this.add.rectangle(bx + 8, row.y - 4, bw - 16, 24, 0xffffff, 0).setOrigin(0, 0)
        .setInteractive({ useHandCursor: true }).setDepth(3)
        .on('pointerdown', () => { this.sel = i; this._confirmChoice(); });
      return t;
    });
    this.cursor = this.add.text(bx + 16, 0, '▶', { fontFamily: FONT, fontSize: '9px', color: '#2040a0', padding: { top: 3 } }).setDepth(3);

    // Name-entry widgets (hidden until "Yes").
    this.nameInput = this.add.text(40, 272, '', { fontFamily: FONT, fontSize: '11px', color: '#1a1a2e', padding: { top: 3 } }).setDepth(3).setVisible(false);
    this.nameCaret = this.add.text(40, 272, '_', { fontFamily: FONT, fontSize: '11px', color: '#2040a0', padding: { top: 3 } }).setDepth(3).setVisible(false);
    this.nameHint = this.add.text(22, 296, 'Type a name  •  Enter to confirm', { fontFamily: FONT, fontSize: '6px', color: '#8a8a9a', padding: { top: 2 } }).setDepth(3).setVisible(false);
    this.caretBlink = this.tweens.add({ targets: this.nameCaret, alpha: 0.1, duration: 450, yoyo: true, repeat: -1, paused: true });

    this.state = 'ask'; this.sel = 0; this.nameStr = '';
    this._renderCursor();

    this.cursors = this.input.keyboard.createCursorKeys();
    this.input.keyboard.on('keydown-UP', () => this._move(-1));
    this.input.keyboard.on('keydown-DOWN', () => this._move(1));
    this.input.keyboard.on('keydown-W', () => this._move(-1));
    this.input.keyboard.on('keydown-S', () => this._move(1));
    this.input.keyboard.on('keydown', (e) => this._onKey(e));
  }

  _move(d) {
    if (this.state !== 'ask') return;
    this.sel = (this.sel + d + 2) % 2;
    this._renderCursor();
  }
  _renderCursor() { this.cursor.setY(this._rows[this.sel].y); }

  _onKey(e) {
    if (this.state === 'ask') {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'z' || e.key === 'Z') { e.preventDefault?.(); this._confirmChoice(); }
      return;
    }
    // naming
    const k = e.key;
    if (k === 'Enter') { e.preventDefault?.(); return this._confirmName(); }
    if (k === 'Backspace') { e.preventDefault?.(); this.nameStr = this.nameStr.slice(0, -1); return this._renderName(); }
    if (k === ' ') { e.preventDefault?.(); if (this.nameStr.length && this.nameStr.length < MAX_NAME) this.nameStr += ' '; return this._renderName(); }
    if (k.length === 1 && /[A-Za-z'\-]/.test(k) && this.nameStr.length < MAX_NAME) { this.nameStr += k; this._renderName(); }
  }

  _confirmChoice() {
    if (this.sel === 1) return this._finish(this.breed);   // No
    // Yes -> show name entry
    this.state = 'type';
    this.yesNoBox.setVisible(false);
    this.cursor.setVisible(false);
    this.rowTexts.forEach(t => t.setVisible(false));
    this.prompt.setText(`Name the ${this.breed.toUpperCase()}:`);
    this.nameInput.setVisible(true); this.nameCaret.setVisible(true); this.nameHint.setVisible(true);
    this.caretBlink.restart();
    this._renderName();
  }
  _renderName() { this.nameInput.setText(this.nameStr); this.nameCaret.x = 40 + this.nameInput.width + 2; }
  _confirmName() { this._finish(this.nameStr.trim() || this.breed); }

  _finish(name) {
    const cb = this.args.onDone;
    this.scene.stop();
    if (cb) cb(name);
  }
}
