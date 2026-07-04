import Phaser from 'phaser';
import DialogueBox from '../ui/DialogueBox.js';
import { attachMenu } from '../ui/menu.js';
import { GameState } from '../gameState.js';
import {
  SPRITE_KEY, SPRITE_SCALE, IDLE_FRAME, WALK_SPEED, RUN_SPEED,
  loadYvonne, createYvonneAnims,
} from '../player.js';
import { TILE, COLS, ROWS, WALK, SPAWN, EAST_EXIT_X, WEST_EXIT_X } from '../data/parkCollision.js';
import { loadBgm, playBgm } from '../audio/bgm.js';
import { loadSfx, playSfx } from '../audio/sfx.js';

const REACH = 40;
// Fountain flavor hotspot — an ellipse mirroring the collision shape, extended
// 20% from center so Yvonne can trigger it from the walkable ring around it.
const FOUNTAIN = { cx: 192, cy: 152 };
const FOUNT_TRIG = { a: 68 * 1.2, top: 56 * 1.2, bot: 47.6 * 1.2 };   // 81.6 / 67.2 / 57.12
// Bench hotspots — each collision rect (cols32-35 / 38-41, rows23-25) expanded
// 20% from its center so Yvonne can trigger from any side.
const BENCHES = [
  { cx: 544, cy: 392, hw: 32 * 1.2, hTop: 24 * 1.2 * 1.3, hBot: 24 * 1.2 },   // cols 32-35
  { cx: 640, cy: 392, hw: 32 * 1.2, hTop: 24 * 1.2 * 1.3, hBot: 24 * 1.2 },   // cols 38-41
];
const MAP_W = COLS * TILE;   // 768
const MAP_H = ROWS * TILE;   // 512

// Visible catchable dogs (walk up + Space). 28x28 overworld art, drawn at scale 1.
// kind 'lr' faces Yvonne (two textures), 'still' is a single frame. `front` is the
// large battle sprite handed to CatchScene.
const DOGS = [
  { x: 340, y: 187, breed: 'Husky', sheet: 'husky', kind: 'still',
    stillFile: 'assets/images/husky/husky_idle.png',
    front: 'assets/images/husky/husky_front.png' },
  { x: 600, y: 319, breed: 'Corgi', sheet: 'corgi', kind: 'wag', fps: 3,
    wagFiles: ['assets/images/corgi/corgi_tail_D.png', 'assets/images/corgi/corgi_tail_U.png'],
    front: 'assets/images/corgi/corgi_front.png' },
  { x: 250, y: 400, breed: 'Shiba Inu', sheet: 'shiba', kind: 'lr',
    lrFiles: { L: 'assets/images/shiba/shiba_idle_L.png', R: 'assets/images/shiba/shiba_idle_R.png' },
    front: 'assets/images/shiba/shiba_front.png' },
  { x: 95, y: 150, breed: 'Golden Retriever', sheet: 'golden', kind: 'wag', fps: 3,
    wagFiles: ['assets/images/golden/golden_tail_L.png', 'assets/images/golden/golden_tail_R.png'],
    front: 'assets/images/golden/golden_front.png' },
  { x: 377, y: 442, breed: 'Beagle', sheet: 'beagle', kind: 'wag', fps: 3,
    wagFiles: ['assets/images/beagle/beagle_tail_L.png', 'assets/images/beagle/beagle_tail_U.png', 'assets/images/beagle/beagle_tail_R.png'],
    front: 'assets/images/beagle/beagle_front.png' },
  { x: 632, y: 102, breed: 'Doberman', sheet: 'doberman', kind: 'wag', fps: 3,
    wagFiles: ['assets/images/doberman/doberman_tail_L.png', 'assets/images/doberman/doberman_tail_R.png'],
    front: 'assets/images/doberman/doberman_front.png' },
];

// NPC placeholders (real dialogue, sprites later).
const NPCS = [
  { key: 'PICNIC', x: 450, y: 410, color: 0x6fae5a, label: 'Picnicker',
    // 40x40 directional idle art — already display-size, drawn at scale 1 (no resize).
    dirSprite: 'picnicker', defaultDir: 'D',
    dirFiles: {
      L: 'assets/images/picnicker/picknicker_L.png', R: 'assets/images/picnicker/picknicker_R.png',
      U: 'assets/images/picnicker/picknicker_U.png', D: 'assets/images/picnicker/picknicker_D.png',
    },
    lines: [
    { speaker: 'PICNICKER', text: "A couple of those shelter volunteers came through earlier asking if any of our dogs were 'purebred.' Real weird vibe." },
    { speaker: 'PICNICKER', text: "One of them recited something that sounded like a poem. I didn't ask." },
  ] },
  { key: 'STROLLER', x: 430, y: 90, color: 0xd57aa0, label: 'Stroller Mom',
    // 40x40 directional art, drawn at scale 1 (no resize).
    dirSprite: 'strollermom', defaultDir: 'D',
    dirFiles: {
      L: 'assets/images/strollermom/strollermom_L.png', R: 'assets/images/strollermom/strollermom_R.png',
      U: 'assets/images/strollermom/strollermom_U.png', D: 'assets/images/strollermom/strollermom_D.png',
    },
    lines: [
    { speaker: 'WOMAN WITH STROLLER', text: "My son keeps saying he wants a dog. I've told him we have to find the RIGHT dog." },
    { speaker: 'WOMAN WITH STROLLER', text: "He's four. He keeps pointing at raccoons and saying 'that one.' He's not wrong that they're dog-shaped." },
  ] },
  { key: 'JOGGER2', x: 660, y: 210, color: 0x4aa0e0, label: 'Tired Jogger',
    dirSprite: 'tiredjogger', defaultDir: 'D',
    dirFiles: {
      L: 'assets/images/tired_jogger/tiredjogger_L.png', R: 'assets/images/tired_jogger/tiredjogger_R.png',
      U: 'assets/images/tired_jogger/tiredjogger_U.png', D: 'assets/images/tired_jogger/tiredjogger_D.png',
    },
    lines: [
    { speaker: 'TIRED JOGGER', text: "I came out here to clear my head and instead I watched a man in a teal shirt try to lure a Dalmatian with deli meat." },
    { speaker: 'TIRED JOGGER', text: "He had a lot of it. Too much." },
  ] },
  { key: 'GRUNT', x: 130, y: 300, color: 0x18a0a0, label: 'Suspicious Figure',
    // grunt_1 — idle frames (for facing while talking) + walk strips (for pacing).
    dirSprite: 'grunt1', defaultDir: 'D',
    dirFiles: {
      L: 'assets/images/grunt_1/grunt1_idle_L.png', R: 'assets/images/grunt_1/grunt1_idle_R.png',
      U: 'assets/images/grunt_1/grunt1_idle_U.png', D: 'assets/images/grunt_1/grunt1_idle_D.png',
    },
    // Paces ~4 steps right then ~4 steps left, looping. Stops to face Yvonne when talked to.
    pace: { dist: 56, speed: 42 },
    walkSheets: {
      L: 'assets/images/grunt_1/grunt1_walk_L.png', R: 'assets/images/grunt_1/grunt1_walk_R.png',
    },
    lines: [
    { speaker: 'GRUNT', text: "NOTHING IS HAPPENING HERE. This is a normal dog walk." },
    { speaker: 'GRUNT', text: "I walk dogs. It's my hobby. The shirt is also just a hobby." },
  ] },
];

export default class ParkScene extends Phaser.Scene {
  constructor() { super({ key: 'ParkScene' }); }

  preload() {
    this.load.image('park', 'assets/images/park.png');
    loadBgm(this);
    loadSfx(this);
    loadYvonne(this);
    // Directional NPC art (already at 40x40 display size — loaded straight to its
    // final texture key and drawn at scale 1, so no resampling touches the pixels).
    NPCS.forEach(n => {
      if (n.dirFiles) for (const d in n.dirFiles) this.load.image(`${n.dirSprite}_${d}`, n.dirFiles[d]);
      // Walk strips for pacing NPCs: 40x40 frames, 8px apart.
      if (n.walkSheets) for (const d in n.walkSheets)
        this.load.spritesheet(`${n.dirSprite}_walk_${d}`, n.walkSheets[d], { frameWidth: 40, frameHeight: 40, spacing: 8, margin: 0 });
    });
    DOGS.forEach(d => {
      if (d.stillFile) this.load.image(`${d.sheet}_idle`, d.stillFile);
      if (d.lrFiles) { this.load.image(`${d.sheet}_L`, d.lrFiles.L); this.load.image(`${d.sheet}_R`, d.lrFiles.R); }
      if (d.wagFiles) d.wagFiles.forEach((f, i) => this.load.image(`${d.sheet}_w${i}`, f));
    });
    // Frightened-dog cutscene: 4-frame run-left strip, 43x28 frames, drawn at scale 1.
    if (!this.textures.exists('runningdog'))
      this.load.spritesheet('runningdog', 'assets/images/running_dog/runningdog_L.png', { frameWidth: 43, frameHeight: 28 });
  }

  create(data = {}) {
    this._fromShelter = !!data.fromShelter;
    this.add.image(0, 0, 'park').setOrigin(0, 0).setDepth(0).setDisplaySize(MAP_W, MAP_H);
    playBgm(this, 'park');
    this.events.on('resume', () => playBgm(this, 'park'));   // restore after a battle
    playSfx(this, 'sceneChange');   // entered a new room
    this.cameras.main.setBounds(0, 0, MAP_W, MAP_H);
    this.bushes = this._findBushes();   // interior bush collision clusters → Cut-gag hotspots
    // Bush by the shelter (west) entrance — touches the border tree line, so the
    // auto-finder skips it; add its hotspot manually (collision already present).
    this.bushes.push({ x0: 2 * TILE, y0: 13 * TILE, x1: 3 * TILE, y1: 14 * TILE });
    createYvonneAnims(this);

    // NPCs — directional sprite when art exists, else a labelled placeholder.
    this.npcs = NPCS.map(n => {
      const baseKey = n.dirSprite && `${n.dirSprite}_${n.defaultDir || 'D'}`;
      if (baseKey && this.textures.exists(baseKey)) {
        // Pacing NPCs need a Sprite (to play walk anims); others are static Images.
        n.img = (n.pace ? this.add.sprite(n.x, n.y, baseKey) : this.add.image(n.x, n.y, baseKey))
          .setOrigin(0.5, 0.88).setDepth(4);
        if (n.pace) this._initPace(n);
      } else {
        this.add.rectangle(n.x, n.y, 18, 26, n.color).setDepth(4);
        this.add.text(n.x, n.y - 18, n.label, {
          fontFamily: '"Press Start 2P", monospace', fontSize: '5px', color: '#ffffff',
          backgroundColor: '#00000088', padding: { x: 2, y: 1 },
        }).setOrigin(0.5, 1).setDepth(5);
      }
      return n;
    });

    // Dogs (skip any already caught). Per-instance copies so dominated/caught
    // state never leaks back into the shared DOGS config.
    this.dogs = DOGS.filter(d => !GameState.caught.includes(d.breed)).map(src => {
      const dg = { ...src };
      // Default texture per kind: lr starts facing left, still/wag use their first frame.
      const key = dg.kind === 'lr' ? `${dg.sheet}_L` : dg.wagFiles ? `${dg.sheet}_w0` : `${dg.sheet}_idle`;
      dg.img = this.add.sprite(dg.x, dg.y, key).setOrigin(0.5, 0.85).setDepth(4);
      if (dg.wagFiles) {
        const akey = `${dg.sheet}-idle`;
        if (!this.anims.exists(akey))
          this.anims.create({ key: akey, frameRate: dg.fps || 3, repeat: -1,
            frames: dg.wagFiles.map((_, i) => ({ key: `${dg.sheet}_w${i}` })) });
        dg.img.play(akey);
      }
      return dg;
    });

    // Player at the east entry (default), or the west gap when back from the shelter.
    if (this._fromShelter) {
      this.px = 35; this.py = 270; this.facing = 'right';
    } else {
      this.px = 726; this.py = 270; this.facing = 'left';
    }
    this.player = this.add.sprite(this.px, this.py, SPRITE_KEY, IDLE_FRAME[this.facing])
      .setOrigin(0.5, 0.8).setScale(SPRITE_SCALE).setDepth(5);
    this.cameras.main.startFollow(this.player, true, 0.15, 0.15);
    this.cameras.main.fadeIn(300);

    this._eastArmed = false;  // armed once away from the east edge
    this._westArmed = !this._fromShelter;  // don't instantly re-enter the shelter on arrival
    this._leaving = false;

    // Input
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys({ up: 'W', down: 'S', left: 'A', right: 'D' });
    this.keyB = this.input.keyboard.addKey('B');
    this.input.keyboard.on('keydown-SPACE', () => this._interact());
    this.input.keyboard.on('keydown-Z',     () => this._interact());
    this.input.keyboard.on('keydown-ENTER', () => this._interact());

    // Debug overlay
    this.debugGfx = this.add.graphics().setDepth(15);
    this.debugOn = false;
    this.input.keyboard.on('keydown-D', () => {
      this.debugOn = !this.debugOn; this.debugGfx.clear();
      if (this.debugOn) {
        this.debugGfx.fillStyle(0x00ff00, 0.28);
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++)
          if (WALK[r][c] === '1') this.debugGfx.fillRect(c * TILE, r * TILE, TILE, TILE);
        // Fountain hotspot trigger ellipse (top/bottom radii differ).
        this.debugGfx.lineStyle(2, 0xffff00, 0.9);
        this.debugGfx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const th = (i / 48) * Math.PI * 2, s = Math.sin(th);
          const by = s < 0 ? FOUNT_TRIG.top : FOUNT_TRIG.bot;
          const px = FOUNTAIN.cx + Math.cos(th) * FOUNT_TRIG.a, py = FOUNTAIN.cy + s * by;
          i === 0 ? this.debugGfx.moveTo(px, py) : this.debugGfx.lineTo(px, py);
        }
        this.debugGfx.strokePath();
        // Bush hotspots (expanded rects).
        this.debugGfx.lineStyle(2, 0xffff00, 0.9);
        for (const b of (this.bushes || []))
          this.debugGfx.strokeRect(b.x0 - 16, b.y0 - 16, (b.x1 - b.x0) + 32, (b.y1 - b.y0) + 32);
        // Bench hotspots (rect expanded 20% from center; top extended 10%).
        for (const b of BENCHES)
          this.debugGfx.strokeRect(b.cx - b.hw, b.cy - b.hTop, b.hw * 2, b.hTop + b.hBot);
      }
    });

    this.dlg = new DialogueBox(this);
    attachMenu(this);
    this.dlgActive = false;

    // Frightened-dog cutscene on first visit.
    if (!GameState.flags.parkFrightenedDog) {
      this.time.delayedCall(700, () => this._frightenedDog());
    }

    window.dispatchEvent(new Event('game-scene-ready'));
  }

  update(_, delta) {
    if (this.dlgActive || this._leaving) { this.player.anims.stop(); return; }

    const dt = delta / 1000;
    this._updatePacers(dt);
    const running = this.keyB.isDown;
    const spd = running ? RUN_SPEED : WALK_SPEED;
    let vx = 0, vy = 0;
    if (this.cursors.left.isDown  || this.wasd.left.isDown)  vx = -spd;
    if (this.cursors.right.isDown || this.wasd.right.isDown) vx =  spd;
    if (this.cursors.up.isDown    || this.wasd.up.isDown)    vy = -spd;
    if (this.cursors.down.isDown  || this.wasd.down.isDown)  vy =  spd;
    if (vx && vy) { vx *= 0.707; vy *= 0.707; }

    const nx = this.px + vx * dt, ny = this.py + vy * dt;
    if (!this._blocked(nx, ny)) { this.px = nx; this.py = ny; }
    else { if (!this._blocked(nx, this.py)) this.px = nx; if (!this._blocked(this.px, ny)) this.py = ny; }

    const moving = vx !== 0 || vy !== 0;
    if (moving) {
      if (Math.abs(vy) >= Math.abs(vx)) this.facing = vy < 0 ? 'up' : 'down';
      else                              this.facing = vx < 0 ? 'left' : 'right';
      const key = (running ? 'run-' : 'walk-') + this.facing;
      if (!this.player.anims.isPlaying || this.player.anims.currentAnim?.key !== key) this.player.play(key, true);
      this._walkHold = 150;   // keep stepping briefly so a quick tap still animates
    } else if (this._walkHold > 0) {
      this._walkHold -= delta;
      const key = 'walk-' + this.facing;
      if (!this.player.anims.isPlaying || this.player.anims.currentAnim?.key !== key) this.player.play(key, true);
    } else { this.player.anims.stop(); this.player.setFrame(IDLE_FRAME[this.facing]); }
    this.player.setPosition(this.px, this.py);

    // East exit -> back to neighborhood
    const inEast = this.px > EAST_EXIT_X;
    if (!inEast) this._eastArmed = true;
    else if (this._eastArmed) { this._eastArmed = false; return this._goNeighborhood(); }

    // West exit -> Pawsitive Futures shelter.
    const inWest = this.px < WEST_EXIT_X;
    if (!inWest) { this._westArmed = true; return; }
    if (this._westArmed && !this._leaving) {
      this._westArmed = false;
      this._goShelter();
    }
  }

  _tileWalkable(c, r) { return c >= 0 && r >= 0 && c < COLS && r < ROWS && WALK[r][c] === '1'; }
  _blocked(nx, ny) {
    const fy = ny + 10, hw = 6;
    if ([[nx - hw, fy], [nx + hw, fy], [nx, fy]].some(([x, y]) => !this._tileWalkable(Math.floor(x / TILE), Math.floor(y / TILE)))) return true;
    return this._hitsGrunt(nx, ny);
  }
  // Solid grunts: block the player's foot point against a box around each grunt.
  // Skips when the player already overlaps (so a grunt walking onto you won't trap you).
  _hitsGrunt(nx, ny) {
    const fy = ny + 10;
    for (const n of this.npcs) {
      if (!n.img || !(n.dirSprite || '').startsWith('grunt')) continue;
      if (Math.abs(nx - n.x) < 13 && Math.abs(fy - n.y) < 12 &&
          !(Math.abs(this.px - n.x) < 13 && Math.abs(this.py + 10 - n.y) < 12)) return true;
    }
    return false;
  }
  _dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

  // Turn Yvonne to face a point so she isn't facing away when a dialogue starts.
  _faceToward(x, y) {
    const dx = x - this.px, dy = y - this.py;
    this.facing = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    this.player.setFrame(IDLE_FRAME[this.facing]);
  }
  _faceEntity(e) {
    if (!e.img || !e.dirSprite) return;
    if (e.img.anims) e.img.anims.stop();   // freeze any pacing walk cycle while talking
    const dx = this.px - e.x, dy = this.py - e.y;
    const d = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'R' : 'L') : (dy >= 0 ? 'D' : 'U');
    const key = `${e.dirSprite}_${d}`;
    if (this.textures.exists(key)) e.img.setTexture(key);
  }

  // Set up a back-and-forth pacer: build its walk anims and pacing bounds.
  _initPace(n) {
    for (const d of ['L', 'R']) {
      const tex = `${n.dirSprite}_walk_${d}`;
      const key = `${n.dirSprite}-walk-${d.toLowerCase()}`;
      if (this.textures.exists(tex) && !this.anims.exists(key))
        this.anims.create({ key, frames: this.anims.generateFrameNumbers(tex, { start: 0, end: 3 }), frameRate: 6, repeat: -1 });
    }
    n._dir = 1;                  // walk right first
    n._min = n.x;
    n._max = n.x + n.pace.dist;
  }

  // Move each pacer, reversing at its bounds, and keep its walk anim playing.
  // Skipped during dialogue (update() returns early), so talking freezes them.
  _updatePacers(dt) {
    for (const n of this.npcs) {
      if (!n.pace || !n.img) continue;
      let nx = n.img.x + n.pace.speed * dt * n._dir;
      if (nx >= n._max) { nx = n._max; n._dir = -1; }
      else if (nx <= n._min) { nx = n._min; n._dir = 1; }
      n.img.x = nx; n.x = nx;    // keep config x in sync for proximity + facing checks
      const key = `${n.dirSprite}-walk-${n._dir > 0 ? 'r' : 'l'}`;
      const a = n.img.anims;
      if (this.anims.exists(key) && (!a.isPlaying || a.currentAnim?.key !== key)) n.img.play(key, true);
    }
  }

  _interact() {
    if (this.dlgActive) { this.dlg.advance(); return; }
    for (const n of this.npcs)
      if (this._dist(this.px, this.py, n.x, n.y) < REACH) { this._faceToward(n.x, n.y); this._faceEntity(n); return this._runSeq(n.lines); }
    for (const dg of this.dogs) {
      if (dg._gone) continue;
      if (this._dist(this.px, this.py, dg.x, dg.y) < REACH) {
        if (dg.kind === 'lr' && dg.img) dg.img.setTexture(this.px < dg.x ? `${dg.sheet}_L` : `${dg.sheet}_R`);
        this._faceToward(dg.x, dg.y);
        return this._startCatch(dg);
      }
    }
    // Bushes — "use Cut!" gag, triggerable from any side (rect expanded by BUSH_PAD).
    const P = 16;
    for (const b of this.bushes) {
      if (this.px >= b.x0 - P && this.px <= b.x1 + P && this.py >= b.y0 - P && this.py <= b.y1 + P) {
        const ridge = GameState.ridgebackName || 'Ridgeback';
        return this._runSeq([
          { speaker: 'YVONNE', text: `${ridge}, use Cut!` },
          { speaker: '',       text: `${ridge} stares at you blankly.` },
          { speaker: 'YVONNE', text: "We'll work on it." },
        ]);
      }
    }

    // Benches — collision rect expanded 20% from center.
    for (const b of BENCHES) {
      const dy = this.py - b.cy, lim = dy < 0 ? b.hTop : b.hBot;
      if (Math.abs(this.px - b.cx) <= b.hw && Math.abs(dy) <= lim)
        return this._runSeq([{ speaker: 'YVONNE', text: "Some rasam rice, masala chicken, and green bean poriyal with my wife at one of these benches. That's all I need." }]);
    }

    // Fountain — elliptical trigger ring around it. Random wish each time.
    if (this._inFountainTrigger()) return this._fountainWish();
  }

  // Interior bush collision clusters (small, not touching the border, not the
  // fountain, not the 4-tile picnic benches) → their tile bounding boxes.
  _findBushes() {
    const seen = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    const border = (c, r) => c < 2 || c > COLS - 3 || r < 2 || r > ROWS - 3;
    const out = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (WALK[r][c] !== '0' || seen[r][c]) continue;
      const q = [[c, r]]; seen[r][c] = true; const comp = []; let touch = false;
      while (q.length) {
        const [x, y] = q.pop(); comp.push([x, y]); if (border(x, y)) touch = true;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS && WALK[ny][nx] === '0' && !seen[ny][nx]) { seen[ny][nx] = true; q.push([nx, ny]); }
        }
      }
      if (touch || comp.length > 3) continue;   // border trees, fountain, benches → skip
      const xs = comp.map(p => p[0]), ys = comp.map(p => p[1]);
      out.push({ x0: Math.min(...xs) * TILE, y0: Math.min(...ys) * TILE, x1: (Math.max(...xs) + 1) * TILE, y1: (Math.max(...ys) + 1) * TILE });
    }
    return out;
  }

  _fountainWish() {
    const coin = { speaker: '', text: "You toss in a coin." };
    const options = [
      { lines: [coin, { speaker: 'YVONNE', text: "I wish for no more toots." }] },
      { lines: [coin, { speaker: 'YVONNE', text: "I wish AN would come to life." }],
        onDone: () => { GameState.flags.anAlive = true; } },
      { lines: [coin, { speaker: 'YVONNE', text: "I wish that SVU would release episodes faster." }] },
    ];
    const pick = options[Math.floor(Math.random() * options.length)];
    this._runSeq(pick.lines, pick.onDone);
  }

  _inFountainTrigger() {
    const dx = this.px - FOUNTAIN.cx, dy = this.py - FOUNTAIN.cy;
    const by = dy < 0 ? FOUNT_TRIG.top : FOUNT_TRIG.bot;
    return (dx / FOUNT_TRIG.a) ** 2 + (dy / by) ** 2 <= 1;
  }

  _startCatch(dg) {
    this.scene.pause();
    this.scene.launch('CatchScene', {
      breed: dg.breed, name: dg.breed, wildFront: dg.front,
      baseCatch: 28, fret: [2, 6],
      introLines: [{ speaker: '', text: `The ${dg.breed} eyes you warily.` }],
      onResolve: (result, data) => {
        this.scene.stop('CatchScene');
        this.scene.resume();
        this.cameras.main.fadeIn(200);
        if (result === 'caught') {
          const name = (data && data.name) || dg.breed;
          if (!GameState.caught.includes(dg.breed)) GameState.caught.push(dg.breed);
          GameState.party.push({ breed: dg.breed, name });
          dg._gone = true; dg.img?.destroy();
        } else if (result === 'fled') {
          // Scared off / dominated — leaves until Yvonne exits and re-enters.
          dg._gone = true; dg.img?.destroy();
        }
      },
    });
  }

  _frightenedDog() {
    GameState.flags.parkFrightenedDog = true;
    if (!this.anims.exists('runningdog-run'))
      this.anims.create({ key: 'runningdog-run', frameRate: 10, repeat: -1,
        frames: this.anims.generateFrameNumbers('runningdog', { start: 0, end: 3 }) });
    const cam = this.cameras.main;
    const y = this.py - 4;
    const startX = cam.scrollX + 500, endX = cam.scrollX - 80;
    // Art already runs left, so no flip needed.
    const runner = this.add.sprite(startX, y, 'runningdog', 0).setOrigin(0.5, 0.85).setDepth(6);
    runner.play('runningdog-run');
    this.tweens.add({
      targets: runner, x: endX, duration: 1400, ease: 'Quad.easeIn',
      onComplete: () => {
        runner.destroy();
        this._runSeq([
          { speaker: '', text: "A frightened dog bolts past you — a teal tag jingling on its collar." },
          { speaker: 'YVONNE', text: "...'Pawsitive Futures Rescue Shelter.' Why is a rescue dog this scared?" },
        ]);
      },
    });
  }

  _runSeq(lines, onDone) {
    this.dlgActive = true;
    let i = 0;
    const next = () => {
      if (i >= lines.length) { this.dlg.hide(); this.dlgActive = false; onDone && onDone(); return; }
      const l = lines[i++]; this.dlg.show(l.speaker, l.text, next);
    };
    next();
  }

  _goNeighborhood() {
    this._leaving = true;
    this.cameras.main.fadeOut(300);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('NeighborhoodScene', { fromWest: true }));
  }
  _goShelter() {
    this._leaving = true;
    this.cameras.main.fadeOut(300);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('ShelterExteriorScene'));
  }

  devTeleport(gx, gy) {
    const cam = this.cameras.main;
    this.px = Phaser.Math.Clamp(cam.scrollX + gx, 0, MAP_W);
    this.py = Phaser.Math.Clamp(cam.scrollY + gy, 0, MAP_H);
    this.player.setPosition(this.px, this.py);
  }
}
