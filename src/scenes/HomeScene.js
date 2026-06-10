import Phaser from 'phaser';
import DialogueBox from '../ui/DialogueBox.js';
import { GRID_W, GRID_H, CELL, WALK } from '../data/homeCollision.js';
import { GameState } from '../gameState.js';

// ─── Layout constants ──────────────────────────────────────────────────────
const ABIGAIL_POS  = { x: 158, y: 182 };   // left couch (player walks to edge)
const PLAYER_START = { x: 280, y: 100 };   // top floor band, near the window
const SPEED        = 90;  // px/sec
const REACH        = 40;  // interaction distance in px

// Walkability grid lookup: is the game-coord point on a walkable floor cell?
function cellWalkable(x, y) {
  const gx = Math.floor(x / CELL);
  const gy = Math.floor(y / CELL);
  if (gx < 0 || gy < 0 || gx >= GRID_W || gy >= GRID_H) return false;
  return WALK[gy][gx] === '1';
}

// ─── Opening dialogue ──────────────────────────────────────────────────────
const OPENING = [
  { speaker: 'ABIGAIL', text: 'Babe. Sit down. I need to tell you something.' },
  { speaker: 'ABIGAIL', text: "No, don't sit in the other chair, sit next to me. This is a big moment." },
  { speaker: 'ABIGAIL', text: "I've been thinking. About us. About this house. About the future." },
  { speaker: 'ABIGAIL', text: "And I've come to a conclusion." },
  { speaker: 'ABIGAIL', text: 'We need a dog.' },
  { speaker: 'ABIGAIL', text: "Not just any dog, though. That's the thing. It has to be THE dog. The one. The right one." },
  { speaker: 'YVONNE',  text: 'What kind of dog?' },
  { speaker: 'ABIGAIL', text: "I can't tell you that." },
  { speaker: 'YVONNE',  text: '...Why not.' },
  { speaker: 'ABIGAIL', text: "Because if I tell you, it becomes a transaction. You go, you get the dog, you come back. Fine. Whatever. But that's not what I'm asking for." },
  { speaker: 'ABIGAIL', text: "I'm asking you to FIND the dog. To feel it. To know in your bones that THIS is our dog, and bring it home." },
  { speaker: 'YVONNE',  text: "Abigail. I'm going to need more information than 'feel it.'" },
  { speaker: 'ABIGAIL', text: "Okay. Clues. I'll give you clues." },
  { speaker: 'ABIGAIL', text: "It's a dog." },
  { speaker: 'ABIGAIL', text: 'It has four legs.' },
  { speaker: 'YVONNE',  text: 'Those are not clues.' },
  { speaker: 'ABIGAIL', text: 'It is noble. It is loyal. It has a strong moral compass for a dog.' },
  { speaker: 'ABIGAIL', text: "You will look at this dog and you will think: yes. That is Abigail's dog." },
  { speaker: 'YVONNE',  text: 'What if I get the wrong dog?' },
  { speaker: 'ABIGAIL', text: "You won't." },
  { speaker: 'YVONNE',  text: 'But hypothetically—' },
  { speaker: 'ABIGAIL', text: "You. Won't." },
  { speaker: 'YVONNE',  text: 'Fine. But you owe me.' },
  { speaker: 'ABIGAIL', text: "I'll make dinner for a week." },
  { speaker: 'ABIGAIL', text: "...Okay two dinners. But they'll be GREAT dinners." },
  { speaker: 'ABIGAIL', text: "Oh — and babe?" },
  { speaker: 'ABIGAIL', text: 'Thank you. I mean it.' },
];

// ─── Examine text for home objects ────────────────────────────────────────
const EXAMINE = {
  AN: [
    { speaker: '', text: "AN sits on the shelf with the quiet dignity of someone who has seen a lot.\nAN does not judge. AN has never judged.\nYou find this comforting." },
  ],
  CHEMEX: [
    { speaker: '', text: "Abigail's Chemex. She handles it with the care most people reserve for heirlooms.\nYou think that's romantic. You've never told her that.\nYou probably should." },
  ],
  MUGS: [
    { speaker: '', text: "An impressive collection. Every mug tells a story.\nThe story of someone who really, really likes coffee.\nAnd buys a new mug whenever she finds one she likes. Which is often." },
  ],
  VAN: [
    { speaker: '', text: "A toy van. It has always been here.\nYou've decided that's fine." },
  ],
  ABIGAIL: [
    { speaker: 'ABIGAIL', text: "You're still here? Babe. Go. The dog isn't going to find itself." },
    { speaker: 'ABIGAIL', text: '...Love you though.' },
  ],
};

export default class HomeScene extends Phaser.Scene {
  constructor() {
    super({ key: 'HomeScene' });
  }

  preload() {
    this.load.image('house-interior', 'assets/images/house-interior.png');
  }

  create(data = {}) {
    this._skipIntro = !!data.skipIntro;

    // ── Background ───────────────────────────────────────────────────────────
    this.add.image(240, 160, 'house-interior').setDisplaySize(480, 320);

    // ── Abigail NPC placeholder ──────────────────────────────────────────────
    this.abigail = this.add
      .rectangle(ABIGAIL_POS.x, ABIGAIL_POS.y, 16, 24, 0xff69b4)
      .setDepth(2);
    this.add
      .text(ABIGAIL_POS.x, ABIGAIL_POS.y - 15, 'ABIGAIL', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '5px',
        color: '#ffffff',
      })
      .setOrigin(0.5, 1)
      .setDepth(3);

    // ── Examine hotspots (triggered by proximity) ───────────────────────────
    // Approximate object centres — easy to nudge after a visual check.
    this.hotspots = [
      { key: 'AN',     x: 262, y: 178 },  // dino on the right couch
      { key: 'CHEMEX', x: 78,  y: 150 },  // coffee maker on left counter
      { key: 'MUGS',   x: 120, y: 140 },  // mug collection / cabinets
      { key: 'VAN',    x: 352, y: 250 },  // toy van, lower right
    ];

    // ── Player placeholder ───────────────────────────────────────────────────
    this.px = PLAYER_START.x;
    this.py = PLAYER_START.y;
    this.playerRect = this.add
      .rectangle(this.px, this.py, 16, 24, 0x00bfff)
      .setDepth(2);
    this.playerLabel = this.add
      .text(this.px, this.py - 15, 'YVONNE', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '5px',
        color: '#ffffff',
      })
      .setOrigin(0.5, 1)
      .setDepth(3);

    // ── Controls label (fades after 5 s) ─────────────────────────────────────
    const hint = this.add
      .text(240, 6, 'ARROWS / WASD move   SPACE / Z interact', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '5px',
        color: '#888888',
      })
      .setOrigin(0.5, 0)
      .setDepth(5);
    this.time.delayedCall(5000, () =>
      this.tweens.add({ targets: hint, alpha: 0, duration: 1000 })
    );

    // ── Debug overlay (press D to toggle walkability grid) ───────────────────
    this.debugGfx = this.add.graphics().setDepth(15);
    this.debugOn  = false;
    this.input.keyboard.on('keydown-D', () => {
      this.debugOn = !this.debugOn;
      this.debugGfx.clear();
      if (this.debugOn) {
        this.debugGfx.fillStyle(0x00ff00, 0.3);
        for (let gy = 0; gy < GRID_H; gy++) {
          for (let gx = 0; gx < GRID_W; gx++) {
            if (WALK[gy][gx] === '1') {
              this.debugGfx.fillRect(gx * CELL, gy * CELL, CELL, CELL);
            }
          }
        }
      }
    });

    // ── Input ────────────────────────────────────────────────────────────────
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys({
      up:    Phaser.Input.Keyboard.KeyCodes.W,
      down:  Phaser.Input.Keyboard.KeyCodes.S,
      left:  Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
    });
    this.input.keyboard.on('keydown-SPACE', () => this._interact());
    this.input.keyboard.on('keydown-Z',     () => this._interact());
    this.input.keyboard.on('keydown-ENTER', () => this._interact());

    // ── Dialogue box ─────────────────────────────────────────────────────────
    this.dlg = new DialogueBox(this);
    this.dlgActive = false;
    this.openingDone = false;

    if (this._skipIntro || GameState.flags.introDone) {
      // Dev skip (or returning after intro already played)
      this.openingDone = true;
      GameState.flags.introDone = true;
    } else {
      // Start opening scene after brief pause
      this.time.delayedCall(700, () =>
        this._runSeq(OPENING, () => {
          this.openingDone = true;
          GameState.flags.introDone = true;
        })
      );
    }
  }

  // Dev tool: instantly move the player to a game-coord point.
  devTeleport(gx, gy) {
    this.px = Phaser.Math.Clamp(gx, 0, 480);
    this.py = Phaser.Math.Clamp(gy, 0, 320);
    this.playerRect.setPosition(this.px, this.py);
    this.playerLabel.setPosition(this.px, this.py - 15);
  }

  update(_, delta) {
    if (this.dlgActive) return;

    const dt = delta / 1000;
    let vx = 0, vy = 0;

    if (this.cursors.left.isDown  || this.wasd.left.isDown)  vx = -SPEED;
    if (this.cursors.right.isDown || this.wasd.right.isDown) vx =  SPEED;
    if (this.cursors.up.isDown    || this.wasd.up.isDown)    vy = -SPEED;
    if (this.cursors.down.isDown  || this.wasd.down.isDown)  vy =  SPEED;
    if (vx && vy) { vx *= 0.707; vy *= 0.707; }

    const nx = this.px + vx * dt;
    const ny = this.py + vy * dt;

    // Try full move, then slide on each axis independently
    if (!this._blocked(nx, ny)) {
      this.px = nx;
      this.py = ny;
    } else {
      if (!this._blocked(nx, this.py)) this.px = nx;
      if (!this._blocked(this.px, ny)) this.py = ny;
    }

    this.playerRect.setPosition(this.px, this.py);
    this.playerLabel.setPosition(this.px, this.py - 15);
  }

  // Returns true if the player's feet would leave the walkable floor.
  // We sample a small box around the feet (slightly below the sprite centre)
  // so the body can overlap furniture edges while the feet stay on floor.
  _blocked(nx, ny) {
    const hw = 5;          // half-width of foot box
    const fy = ny + 8;     // feet are below centre
    return !(
      cellWalkable(nx - hw, fy) &&
      cellWalkable(nx + hw, fy) &&
      cellWalkable(nx,      fy)
    );
  }

  _dist(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  }

  _interact() {
    // Forward to dialogue box if active
    if (this.dlgActive) { this.dlg.advance(); return; }
    if (!this.openingDone) return;

    // Abigail
    if (this._dist(this.px, this.py, ABIGAIL_POS.x, ABIGAIL_POS.y) < REACH) {
      this._runSeq(EXAMINE.ABIGAIL, () => {});
      return;
    }

    // Hotspots
    for (const hs of this.hotspots) {
      if (this._dist(this.px, this.py, hs.x, hs.y) < REACH) {
        this._runSeq(EXAMINE[hs.key], () => {});
        return;
      }
    }
  }

  _runSeq(lines, onDone) {
    this.dlgActive = true;
    let i = 0;
    const next = () => {
      if (i >= lines.length) {
        this.dlg.hide();
        this.dlgActive = false;
        onDone();
        return;
      }
      const l = lines[i++];
      this.dlg.show(l.speaker, l.text, next);
    };
    next();
  }
}
