import Phaser from 'phaser';
import { GameState } from '../gameState.js';
import { loadDogPortraits, drawDogList, DOG_PORTRAIT, VISIBLE_DOGS } from '../ui/dogList.js';

// Pause-menu overlay. Launched by the overworld scenes (which pause themselves)
// via the menu button / ESC key — see ui/menu.js. Resumes the caller on close.

const W = 480, H = 320;
const FONT = '"Press Start 2P", monospace';
const CREAM = 0xf5f0e0, INK = '#1a1a2e', SUB = '#5a5a68';
const MAIN = 0x2040a0, LIGHT = 0x6878c8, MAIN_HEX = '#2040a0';

const ITEM_ICON = 32;   // item icons in the Items list (no resize)
const DOG_ROWS = 3;     // dog rows visible above the fixed Back footer

// Item key -> icon filename in assets/images/items_menu/.
const ITEM_ICON_FILE = { collar: 'collar', treat: 'treats', squeakyToy: 'toy' };

const MAIN_OPTIONS = [
  { key: 'dogs',  label: 'Dogs'  },
  { key: 'items', label: 'Items' },
  { key: 'music', label: 'Music' },
  { key: 'exit',  label: 'Exit'  },
];

const ITEMS = [
  { key: 'collar',     label: 'Collars',     color: 0x8a5a2b },
  { key: 'treat',      label: 'Treats',      color: 0xd8a850 },
  { key: 'squeakyToy', label: 'Squeaky Toy', color: 0xc8323c },
];

export default class MenuScene extends Phaser.Scene {
  constructor() { super({ key: 'MenuScene' }); }

  preload() {
    loadDogPortraits(this);
    for (const key in ITEM_ICON_FILE) {
      const k = `itemicon_${key}`;
      if (!this.textures.exists(k)) this.load.image(k, `assets/images/items_menu/${ITEM_ICON_FILE[key]}.png`);
    }
  }

  create(data = {}) {
    this.returnScene = data.returnScene || 'HomeScene';
    this.view = 'main';   // 'main' | 'dogs' | 'items'
    this.sel = 0;         // selection index (main + dogs)
    this.scroll = 0;      // dogs list scroll offset
    this.dogPopup = false; this.dogSel = 0;       // dog action popup: Soothe / Release dog
    this.relConfirm = false; this.relSel = 1;     // Release confirm: Yes / No (default No)

    this.scene.bringToTop();
    this.add.rectangle(0, 0, W, H, 0x0a0e1a, 0.55).setOrigin(0, 0).setDepth(0);
    this.ui = this.add.container(0, 0).setDepth(1);

    const kb = this.input.keyboard;
    kb.on('keydown-UP',    () => this._move(-1));
    kb.on('keydown-DOWN',  () => this._move(1));
    kb.on('keydown-ENTER', () => this._select());
    kb.on('keydown-SPACE', () => this._select());
    kb.on('keydown-Z',     () => this._select());
    kb.on('keydown-ESC',   () => this._back());

    this._render();
  }

  // ── navigation ───────────────────────────────────────────────────────────
  _move(d) {
    if (this.relConfirm) { this.relSel = (this.relSel + d + 2) % 2; this._render(); return; }
    if (this.dogPopup) { this.dogSel = (this.dogSel + d + 3) % 3; this._render(); return; }
    if (this.view === 'main') {
      this.sel = (this.sel + d + MAIN_OPTIONS.length) % MAIN_OPTIONS.length;
    } else if (this.view === 'dogs') {
      const n = GameState.party.length;
      this.sel = Phaser.Math.Clamp(this.sel + d, 0, n);   // n = the footer Back button
      if (this.sel < n) {
        if (this.sel < this.scroll) this.scroll = this.sel;
        if (this.sel >= this.scroll + DOG_ROWS) this.scroll = this.sel - DOG_ROWS + 1;
      }
    } else return;
    this._render();
  }

  _select() {
    if (this.relConfirm) {          // Release confirm: Yes / No
      if (this.relSel === 0) { this._releaseDog(); this.relConfirm = false; this.dogPopup = false; }
      else this.relConfirm = false;   // No → back to the action popup
      this._render();
      return;
    }
    if (this.dogPopup) {            // action popup: Soothe / Release dog
      const d = GameState.party[this.sel];
      if (this.dogSel === 0) { if (this._canSoothe(d)) { d.nerve = 0; this.dogPopup = false; } }
      else if (this.dogSel === 1) { if (this._canRelease(d)) { this.relConfirm = true; this.relSel = 1; } }
      else this.dogPopup = false;   // Close
      this._render();
      return;
    }
    if (this.view === 'dogs') {
      if (this.sel >= GameState.party.length) return this._back();   // footer Back button
      if (GameState.party[this.sel]) { this.dogPopup = true; this.dogSel = 0; this._render(); }
      return;
    }
    if (this.view !== 'main') return;
    const opt = MAIN_OPTIONS[this.sel];
    if (opt.key === 'exit') return this._close();
    if (opt.key === 'music') { this.sound.mute = !this.sound.mute; this._render(); return; }
    this.view = opt.key; this.sel = 0; this.scroll = 0;
    this._render();
  }

  _back() {
    if (this.relConfirm) { this.relConfirm = false; this._render(); return; }   // back to action popup
    if (this.dogPopup) { this.dogPopup = false; this._render(); return; }
    if (this.view === 'main') return this._close();
    this.view = 'main'; this.sel = 0;
    this._render();
  }

  _close() {
    this.scene.resume(this.returnScene);
    this.scene.stop();
  }

  // ── rendering ────────────────────────────────────────────────────────────
  _render() {
    this.ui.removeAll(true);
    if (this.view === 'main') this._renderMain();
    else if (this.view === 'dogs') this._renderDogs();
    else if (this.view === 'items') this._renderItems();
    if (this.view === 'dogs') {
      if (this.relConfirm) this._renderReleaseConfirm();
      else if (this.dogPopup) this._renderDogPopup();
    }
  }

  _canSoothe(d) { return !!d && (d.nerve || 0) > 0; }
  _canRelease(d) { return !!d && !['Rhodesian Ridgeback', 'German Shepherd'].includes(d.breed); }

  _renderDogPopup() {
    const w = 190, h = 124, x = (W - w) / 2, y = (H - h) / 2;
    this._panel(x, y, w, h);
    this._titleTag(x + 8, y - 9, 'DOG');
    const d = GameState.party[this.sel];
    this._text(x + 16, y + 20, d?.name || 'dog', 9);
    [{ label: 'Soothe', on: this._canSoothe(d) }, { label: 'Release dog', on: this._canRelease(d) }, { label: 'Close', on: true }]
      .forEach((row, i) => {
        const oy = y + 46 + i * 22;
        if (i === this.dogSel) this._text(x + 18, oy, '▶', 9, MAIN_HEX);
        this._text(x + 36, oy, row.label, 9, row.on ? INK : SUB);
        this._clickZone(x + 12, oy - 4, w - 24, 20, () => { this.dogSel = i; this._select(); });
      });
  }

  _renderReleaseConfirm() {
    const w = 190, h = 104, x = (W - w) / 2, y = (H - h) / 2;
    this._panel(x, y, w, h);
    this._titleTag(x + 8, y - 9, 'RELEASE');
    const d = GameState.party[this.sel];
    this._text(x + 14, y + 20, `Release ${d?.name || 'dog'}?`, 8);
    ['Yes', 'No'].forEach((lbl, i) => {
      const oy = y + 46 + i * 22;
      if (i === this.relSel) this._text(x + 18, oy, '▶', 9, MAIN_HEX);
      this._text(x + 36, oy, lbl, 9);
      this._clickZone(x + 12, oy - 4, w - 24, 20, () => { this.relSel = i; this._select(); });
    });
  }

  _releaseDog() {
    const d = GameState.party[this.sel];
    if (!d || !this._canRelease(d)) return;
    const ci = GameState.caught.indexOf(d.breed);
    if (ci >= 0) GameState.caught.splice(ci, 1);   // back to its Park spot, catchable again
    GameState.party.splice(this.sel, 1);
    const n = GameState.party.length;
    this.sel = Phaser.Math.Clamp(this.sel, 0, Math.max(0, n - 1));
    this.scroll = Phaser.Math.Clamp(this.scroll, 0, Math.max(0, n - DOG_ROWS));
  }

  _renderMain() {
    const w = 156, h = 152, x = (W - w) / 2, y = (H - h) / 2;
    this._panel(x, y, w, h);
    this._titleTag(x + 8, y - 9, 'MENU');
    MAIN_OPTIONS.forEach((opt, i) => {
      const oy = y + 26 + i * 30;
      if (i === this.sel) this._text(x + 18, oy, '▶', 9, MAIN_HEX);
      const lbl = opt.key === 'music' ? `Music: ${this.sound.mute ? 'Off' : 'On'}` : opt.label;
      this._text(x + 36, oy, lbl, 10);
      this._clickZone(x + 12, oy - 6, w - 24, 24, () => { this.sel = i; this._select(); });
    });
    this._hint('↑↓  Z/Enter select   ESC close');
  }

  _renderDogs() {
    this._panel(8, 8, W - 16, H - 16);
    this._titleTag(20, 2, 'DOGS');
    const party = GameState.party;
    const n = party.length;
    if (!n) {
      this._text(40, H / 2 - 16, "No dogs yet. Go find Abigail's dog!", 8, SUB);
    } else {
      drawDogList(this, this.ui, {
        party, sel: this.sel < n ? this.sel : -1, scroll: this.scroll, x: 22, y: 32, width: W - 48,
        rows: DOG_ROWS, onPick: idx => { this.sel = idx; this._render(); },
      });
      // Per-dog nerve meter (persists across battles; clear it with Soothe).
      for (let r = 0; r < DOG_ROWS; r++) {
        const idx = this.scroll + r;
        if (idx >= n) break;
        this._nerveBar(280, 32 + r * 68 + 30, party[idx].nerve || 0);
      }
      if (n > DOG_ROWS && this.sel < n)
        this._text(W - 104, 14, `${this.sel + 1}/${n}`, 7, SUB);
    }
    this._renderDogsFooter(this.sel >= n);
  }

  // Fixed footer with a Back button; selected when the cursor scrolls past the last dog.
  _renderDogsFooter(selected) {
    const fy = H - 44, fw = W - 32;
    const g = this.add.graphics();
    g.lineStyle(1, LIGHT, 1); g.lineBetween(16, fy, 16 + fw, fy);
    if (selected) { g.fillStyle(LIGHT, 0.22); g.fillRoundedRect(16, fy + 6, fw, 24, 4); }
    this.ui.add(g);
    const bx = W / 2 - 24;
    if (selected) this._text(bx - 18, fy + 11, '▶', 9, MAIN_HEX);
    this._text(bx, fy + 11, 'Back', 10, MAIN_HEX);
    this._clickZone(16, fy + 6, fw, 24, () => this._back());
  }

  _nerveBar(x, y, val) {
    const w = 150, h = 7;
    this.ui.add(this.add.text(x, y - 12, 'NERVE', { fontFamily: FONT, fontSize: '6px', color: '#3060a0', padding: { top: 2 } }));
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.25); g.fillRect(x, y, w, h);
    const pct = Phaser.Math.Clamp(val / 100, 0, 1);
    const col = pct < 0.5 ? 0x6cc24a : (pct < 0.8 ? 0xe0a040 : 0xd03030);
    g.fillStyle(col, 1); g.fillRect(x, y, w * pct, h);
    g.lineStyle(1, 0x2a2a3a, 1); g.strokeRect(x, y, w, h);
    this.ui.add(g);
  }

  _renderItems() {
    this._panel(8, 8, W - 16, H - 16);
    this._titleTag(20, 2, 'ITEMS');
    this._backButton();
    const x0 = 28, y0 = 44, rowH = 56;
    ITEMS.forEach((it, i) => {
      const ry = y0 + i * rowH;
      this._itemIcon(x0, ry, it);
      this._text(x0 + ITEM_ICON + 18, ry + 6, it.label, 10);
      const count = GameState.items[it.key] ?? 0;
      this._text(W - 96, ry + 6, `× ${count}`, 10, count > 0 ? INK : SUB);
    });
    this._hint('ESC: Back');
  }

  // ── pieces ───────────────────────────────────────────────────────────────
  _itemIcon(x, y, it) {
    const key = `itemicon_${it.key}`;
    if (this.textures.exists(key)) {            // real 32x32 icon — no resize
      this.ui.add(this.add.image(x, y, key).setOrigin(0, 0));
      return;
    }
    const g = this.add.graphics();              // placeholder until art arrives
    g.fillStyle(it.color, 1); g.fillRoundedRect(x, y, ITEM_ICON, ITEM_ICON, 4);
    g.lineStyle(2, 0x000000, 0.25); g.strokeRoundedRect(x, y, ITEM_ICON, ITEM_ICON, 4);
    this.ui.add(g);
    this.ui.add(this.add.text(x + ITEM_ICON / 2, y + ITEM_ICON / 2,
      it.label[0], { fontFamily: FONT, fontSize: '11px', color: '#ffffff', padding: { top: 2 } })
      .setOrigin(0.5));
  }

  _panel(x, y, w, h) {
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.3); g.fillRoundedRect(x + 3, y + 3, w, h, 6);
    g.fillStyle(CREAM, 1);      g.fillRoundedRect(x, y, w, h, 6);
    g.lineStyle(3, MAIN, 1);    g.strokeRoundedRect(x, y, w, h, 6);
    g.lineStyle(1, LIGHT, 1);   g.strokeRoundedRect(x + 4, y + 4, w - 8, h - 8, 4);
    this.ui.add(g);
  }

  _titleTag(x, y, label) {
    const tw = Math.max(56, label.length * 9 + 16);
    const g = this.add.graphics();
    g.fillStyle(MAIN, 1); g.fillRoundedRect(x, y, tw, 18, 3);
    this.ui.add(g);
    this.ui.add(this.add.text(x + 8, y + 5, label,
      { fontFamily: FONT, fontSize: '8px', color: '#ffffff', padding: { top: 2 } }));
  }

  _backButton() {
    const t = this.add.text(W - 70, 12, '← Back',
      { fontFamily: FONT, fontSize: '7px', color: MAIN_HEX, padding: { top: 2 } }).setDepth(2);
    this.ui.add(t);
    this._clickZone(W - 78, 8, 64, 18, () => this._back());
  }

  _text(x, y, str, size, color) {
    const t = this.add.text(x, y, str,
      { fontFamily: FONT, fontSize: size + 'px', color: color || INK, padding: { top: 2 } });
    this.ui.add(t);
    return t;
  }

  _hint(str) {
    this.ui.add(this.add.text(W / 2, H - 13, str,
      { fontFamily: FONT, fontSize: '6px', color: '#d8d8e0', padding: { top: 2 } }).setOrigin(0.5, 0));
  }

  _clickZone(x, y, w, h, onClick) {
    const z = this.add.rectangle(x, y, w, h, 0xffffff, 0).setOrigin(0, 0)
      .setInteractive({ useHandCursor: true });
    z.on('pointerdown', onClick);
    this.ui.add(z);
  }
}
