import Phaser from 'phaser';
import DialogueBox from '../ui/DialogueBox.js';
import { attachMenu } from '../ui/menu.js';
import { GameState, markDogSeen } from '../gameState.js';
import {
  SPRITE_KEY, SPRITE_SCALE, IDLE_FRAME, WALK_SPEED, RUN_SPEED,
  loadYvonne, createYvonneAnims,
} from '../player.js';
import { TILE, COLS, ROWS, WALK, HOME_DOOR, WEST_EXIT_X } from '../data/neighborhoodCollision.js';
import { loadBgm, playBgm } from '../audio/bgm.js';
import { loadSfx, playSfx } from '../audio/sfx.js';

const REACH = 40;
const MAP_W = COLS * TILE;   // 768

// Flavor hotspots — must be approached facing UP to trigger (like walking up to a
// door). The four houses share an escalating "stop breaking in" counter.
const HOUSE_R = 24, CASITA_R = 16;   // 25% smaller than the original 32 / 22
const HOUSE_HOTSPOTS = [{ x: 596, y: 164 }, { x: 560, y: 450 }, { x: 143, y: 455 }, { x: 109, y: 165 }];
const CASITA_HOTSPOT = { x: 339, y: 173, r: CASITA_R };
const MAP_H = ROWS * TILE;   // 512

// NPCs — placeholder bodies + rumor dialogue (pixel coords on the map).
const NPCS = [
  {
    key: 'WUFFINGTON', x: 392, y: 210, color: 0xb088d0, label: 'Mrs. Wuffington',
    dirSprite: 'mrs', defaultDir: 'D', scale: 0.55,
    dirFiles: {
      L: 'assets/images/mrs/mrs_idle_L.png', R: 'assets/images/mrs/mrs_idle_R.png',
      U: 'assets/images/mrs/mrs_idle_U.png', D: 'assets/images/mrs/mrs_idle_D.png',
    },
    lines: [
      { speaker: 'MRS. WUFFINGTON', text: "Oh! You must be Yvonne from next door. I've seen you through my window." },
      { speaker: 'MRS. WUFFINGTON', text: "Don't worry, that's not weird. It's called neighborhood watch and I take it very seriously." },
      { speaker: 'MRS. WUFFINGTON', text: "That Rhodesian Ridgeback's been sitting by your house all morning. Hasn't let anyone near her." },
      { speaker: 'MRS. WUFFINGTON', text: "Been waiting for something, if you ask me. ...I think she's yours. Go on — say hi." },
    ],
  },
  {
    key: 'JOGGER', x: 200, y: 280, color: 0x4aa0e0, label: 'Jogger',
    dirSprite: 'jogger', defaultDir: 'D', scale: 0.55,
    dirFiles: {
      L: 'assets/images/jogger/jogger_idle_L.png', R: 'assets/images/jogger/jogger_idle_R.png',
      U: 'assets/images/jogger/jogger_idle_U.png', D: 'assets/images/jogger/jogger_idle_D.png',
    },
    lines: [
      { speaker: 'JOGGER', text: "Have you heard about that new shelter? Pawsitive Futures? Super cute logo." },
      { speaker: 'JOGGER', text: "I tried to volunteer but they said they were fully staffed... then the guy kept looking over his shoulder the whole time. Very efficient operation." },
    ],
  },
  {
    key: 'KID', x: 560, y: 300, color: 0xe0a040, label: 'Neighbor Kid',
    dirSprite: 'kid', defaultDir: 'L', scale: 0.5,
    dirFiles: {
      L: 'assets/images/neighbor_kid/kid_idle_L.png', R: 'assets/images/neighbor_kid/kid_idle_R.png',
      U: 'assets/images/neighbor_kid/kid_idle_U.png', D: 'assets/images/neighbor_kid/kid_idle_D.png',
    },
    lines: [
      { speaker: 'NEIGHBOR KID', text: "My dog ran away last week and I found him in the park eating someone's sandwich." },
      { speaker: 'NEIGHBOR KID', text: "He was really proud of himself. I gave him a treat because honestly? Good hustle." },
    ],
  },
];

// Static neighborhood dogs. kind: 'wag' = looping tail-wag, 'lr' = faces Yvonne
// left/right, 'still' = single frame.
// Two art formats: legacy `file` (96x72 sheet, crisp-resized) or `wagFiles`
// (pre-sized frames drawn at scale 1 — no resize).
const DOGS = [
  { x: 300, y: 210, breed: 'Golden Retriever', sheet: 'golden', kind: 'wag', fps: 3,
    wagFiles: ['assets/images/golden/golden_tail_L.png', 'assets/images/golden/golden_tail_R.png'] },
  { x: 470, y: 340, breed: 'Beagle', sheet: 'beagle', kind: 'wag', fps: 6,
    // Tail sweeps L -> U (middle) -> R -> U -> loop.
    wagFiles: ['assets/images/beagle/beagle_tail_L.png', 'assets/images/beagle/beagle_tail_U.png', 'assets/images/beagle/beagle_tail_R.png'],
    animFrames: [0, 1, 2, 1] },
  { x: 240, y: 350, breed: 'Dalmatian', sheet: 'dalmation', kind: 'still',
    // Decorative neighbourhood dog — faces right.
    stillFile: 'assets/images/dalmation/dalmation_idle_R.png' },
];
const DOG_FW = 96, DOG_FH = 72;

const RIDGEBACK_POS = { x: 440, y: 235 };

// Mrs. Wuffington's top-up amounts. She refills the moment you drop below these.
const MAX_COLLAR = 5, MAX_TREAT = 10;

// Mrs. Wuffington's stateful dialogue.
const WUFF_GEAR = [
  { speaker: 'MRS. WUFFINGTON', text: "Oh! You must be Yvonne from next door. I've seen you through my window." },
  { speaker: 'MRS. WUFFINGTON', text: "Don't worry, that's not weird. It's called neighborhood watch and I take it very seriously." },
  { speaker: 'MRS. WUFFINGTON', text: "If you're after a dog, you'll need supplies. Here — take these." },
  { speaker: '', text: "Yvonne received 5 Collars, a Squeaky Toy, and 10 Treats!", sfx: 'sfx_item' },
  { speaker: 'MRS. WUFFINGTON', text: "Oh — and take this. A Dog Journal. It'll fill itself in as you meet dogs out there." },
  { speaker: '', text: "Yvonne received the Dog Journal! (Check the menu.)", sfx: 'sfx_item' },
  { speaker: 'MRS. WUFFINGTON', text: "Run low on collars or treats? Just come back and see me — I've always got more." },
  { speaker: 'MRS. WUFFINGTON', text: "Now — that Rhodesian Ridgeback's been sitting by your house all morning. I think she's yours. Go say hi." },
];
const WUFF_POINT = [
  { speaker: 'MRS. WUFFINGTON', text: "That Ridgeback's still waiting by your house. Hasn't let anyone else near her." },
  { speaker: 'MRS. WUFFINGTON', text: "...I think she's yours. Go on — say hi." },
];
const WUFF_REFILL = [
  { speaker: 'MRS. WUFFINGTON', text: "Let me top you back up — 5 collars and 10 treats. Don't be a stranger." },
];
const WUFF_POST = [
  { speaker: 'MRS. WUFFINGTON', text: "You and your Ridgeback look like you'll do great things together!" },
];
const RIDGE_NUDGE = [
  { speaker: 'YVONNE', text: "She's watching me... but I've got nothing to catch her with. Maybe a neighbor can help." },
];

export default class NeighborhoodScene extends Phaser.Scene {
  constructor() { super({ key: 'NeighborhoodScene' }); }

  preload() {
    this.load.image('neighborhood', 'assets/images/neighborhood.png');
    loadBgm(this);
    loadSfx(this);
    loadYvonne(this);
    NPCS.forEach(n => {
      if (n.file) this.load.image(n.sprite, n.file);
      // Directional NPC art is authored at 40x40 display size — load straight to
      // its final key and draw at scale 1 (no resampling).
      if (n.dirFiles) for (const d in n.dirFiles) this.load.image(`${n.dirSprite}_${d}`, n.dirFiles[d]);
    });
    DOGS.forEach(d => {
      if (d.wagFiles) d.wagFiles.forEach((f, i) => this.load.image(`${d.sheet}_w${i}`, f));
      else if (d.stillFile) this.load.image(`${d.sheet}_idle`, d.stillFile);
      else if (d.lrFiles) { this.load.image(`${d.sheet}_L`, d.lrFiles.L); this.load.image(`${d.sheet}_R`, d.lrFiles.R); }
      else if (d.file) this.load.spritesheet(d.sheet, d.file, { frameWidth: DOG_FW, frameHeight: DOG_FH });
    });
    if (!GameState.flags.hasRidgeback)
      this.load.image('rhodesian_idle', 'assets/images/rhodesian/rhodesian_idle_L.png');
  }

  create(data = {}) {
    this._fromWest = !!data.fromWest;
    this.add.image(0, 0, 'neighborhood').setOrigin(0, 0).setDepth(0).setDisplaySize(MAP_W, MAP_H);
    playBgm(this, 'neighborhood');
    this.events.on('resume', () => playBgm(this, 'neighborhood'));   // restore after a battle
    playSfx(this, 'sceneChange');   // entered a new room
    this.cameras.main.setBounds(0, 0, MAP_W, MAP_H);
    createYvonneAnims(this);

    // NPCs — directional sprite, single sprite, or labelled placeholder.
    this.npcs = NPCS.map(n => {
      const baseKey = n.dirSprite && `${n.dirSprite}_${n.defaultDir || 'D'}`;
      if (baseKey && this.textures.exists(baseKey)) {
        // 40x40 art, drawn at scale 1 — no resize.
        n.img = this.add.image(n.x, n.y, baseKey).setOrigin(0.5, 0.88).setDepth(4);
      } else if (n.sprite && this.textures.exists(n.sprite)) {
        this.add.image(n.x, n.y, n.sprite).setOrigin(0.5, 0.88).setScale(n.scale || 0.6).setDepth(4);
      } else {
        this.add.rectangle(n.x, n.y, 18, 26, n.color).setDepth(4);
        this.add.text(n.x, n.y - 18, n.label, {
          fontFamily: '"Press Start 2P", monospace', fontSize: '5px', color: '#ffffff',
          backgroundColor: '#00000088', padding: { x: 2, y: 1 },
        }).setOrigin(0.5, 1).setDepth(5);
      }
      return n;
    });

    // Static dogs — 'wag' loops a tail animation, 'lr' faces Yvonne left/right
    // on approach, 'still' is a single frame; else a placeholder rectangle.
    this.dogs = DOGS.map(dg => {
      if (dg.wagFiles && this.textures.exists(`${dg.sheet}_w0`)) {
        // Pre-sized tail-wag frames — alternate them at scale 1 (no resize).
        dg.img = this.add.sprite(dg.x, dg.y, `${dg.sheet}_w0`).setOrigin(0.5, 0.85).setDepth(4);
        const akey = `${dg.sheet}-idle`;
        if (!this.anims.exists(akey)) {
          const seq = dg.animFrames || dg.wagFiles.map((_, i) => i);
          this.anims.create({
            key: akey, frameRate: dg.fps || 3, repeat: -1,
            frames: seq.map(i => ({ key: `${dg.sheet}_w${i}` })),
          });
        }
        dg.img.play(akey);
      } else if (dg.stillFile && this.textures.exists(`${dg.sheet}_idle`)) {
        dg.img = this.add.image(dg.x, dg.y, `${dg.sheet}_idle`).setOrigin(0.5, 0.85).setDepth(4);
      } else if (dg.lrFiles && this.textures.exists(`${dg.sheet}_L`)) {
        dg.img = this.add.sprite(dg.x, dg.y, `${dg.sheet}_L`).setOrigin(0.5, 0.85).setDepth(4);
      } else if (dg.sheet && dg.file && this.textures.exists(dg.sheet)) {
        const sk = this._crispSheet(dg.sheet, dg.sheet + '_s', DOG_FW, DOG_FH, dg.scale || 0.42);
        dg.sheetKey = sk;
        dg.img = this.add.sprite(dg.x, dg.y, sk, 0).setOrigin(0.5, 0.85).setDepth(4);
        if (dg.kind === 'wag') {
          const akey = `${sk}-idle`;
          if (!this.anims.exists(akey)) {
            const seq = dg.animFrames || Array.from({ length: dg.frames || 2 }, (_, i) => i);
            this.anims.create({
              key: akey, frameRate: dg.fps || 3, repeat: -1,
              frames: seq.map(f => ({ key: sk, frame: f })),
            });
          }
          dg.img.play(akey);
        }
      } else {
        this.add.rectangle(dg.x, dg.y, 16, 12, dg.color).setDepth(4);
      }
      return dg;
    });

    // Special starter Ridgeback (sits by the house until caught)
    if (!GameState.flags.hasRidgeback && this.textures.exists('rhodesian_idle')) {
      const { x, y } = RIDGEBACK_POS;
      // 28x28 idle frame, drawn at scale 1 (faces left toward the house).
      this.ridgeback = this.add.image(x, y, 'rhodesian_idle').setOrigin(0.5, 0.85).setDepth(4);
    }

    // Player — spawn just below the house door, or at the park gap (bottom-left)
    // when returning from the park.
    if (this._fromWest) {
      this.px = 66; this.py = 317; this.facing = 'right';
    } else {
      this.px = 367; this.py = 185; this.facing = 'down';
    }
    this.player = this.add.sprite(this.px, this.py, SPRITE_KEY, IDLE_FRAME[this.facing])
      .setOrigin(0.5, 0.8).setScale(SPRITE_SCALE).setDepth(5);
    this.cameras.main.startFollow(this.player, true, 0.15, 0.15);
    this.cameras.main.fadeIn(300);

    this._westArmed = !this._fromWest;   // don't instantly re-trigger when arriving from the west
    this._homeArmed = true;
    this._leaving = false;

    // Input
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys({ up: 'W', down: 'S', left: 'A', right: 'D' });
    this.keyB = this.input.keyboard.addKey('B');
    this.input.keyboard.on('keydown-SPACE', () => this._interact());
    this.input.keyboard.on('keydown-Z',     () => this._interact());
    this.input.keyboard.on('keydown-ENTER', () => this._interact());

    // Debug overlay (D)
    this.debugGfx = this.add.graphics().setDepth(15);
    this.debugOn = false;
    this.input.keyboard.on('keydown-D', () => {
      this.debugOn = !this.debugOn; this.debugGfx.clear();
      if (this.debugOn) {
        this.debugGfx.fillStyle(0x00ff00, 0.28);
        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++)
            if (WALK[r][c] === '1') this.debugGfx.fillRect(c * TILE, r * TILE, TILE, TILE);
        // Flavor hotspots (yellow) — trigger zone + center dot.
        [...HOUSE_HOTSPOTS.map(h => ({ ...h, r: HOUSE_R })), CASITA_HOTSPOT].forEach(h => {
          this.debugGfx.fillStyle(0xffff00, 0.22); this.debugGfx.fillCircle(h.x, h.y, h.r);
          this.debugGfx.lineStyle(1, 0xffff00, 0.9); this.debugGfx.strokeCircle(h.x, h.y, h.r);
          this.debugGfx.fillStyle(0xffff00, 1); this.debugGfx.fillCircle(h.x, h.y, 3);
        });
      }
    });

    this.dlg = new DialogueBox(this);
    attachMenu(this);
    this.dlgActive = false;

    window.dispatchEvent(new Event('game-scene-ready'));
  }

  update(_, delta) {
    if (this.dlgActive) { this.player.anims.stop(); return; }

    const dt = delta / 1000;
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
    } else {
      this.player.anims.stop();
      this.player.setFrame(IDLE_FRAME[this.facing]);
    }
    this.player.setPosition(this.px, this.py);

    // Return home: walk up to the centre-house doorstep.
    const pc = Math.floor(this.px / TILE), pr = Math.floor(this.py / TILE);
    const atDoor = pc === HOME_DOOR.col && pr <= HOME_DOOR.row;
    if (atDoor && this._homeArmed && !this._leaving) return this._goHome();
    if (!(pc === HOME_DOOR.col && pr <= HOME_DOOR.row + 1)) this._homeArmed = true;

    // West exit → park (gated on the Ridgeback).
    const inWest = this.px < WEST_EXIT_X;
    if (!inWest) { this._westArmed = true; return; }
    if (this._westArmed && !this._leaving) {
      this._westArmed = false;
      if (GameState.flags.hasRidgeback) return this._goPark();
      this.px = WEST_EXIT_X + 8; this.player.setPosition(this.px, this.py);  // nudge back
      this._runSeq([{ speaker: 'YVONNE', text: "I shouldn't wander off yet — I came out here to find Abigail a dog. Mrs. Wuffington said one's been hanging around by the house..." }]);
    }
  }

  _goPark() {
    this._leaving = true;
    this.cameras.main.fadeOut(300);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('ParkScene', { fromShelter: false }));
  }

  _tileWalkable(c, r) {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return false;
    return WALK[r][c] === '1';
  }

  _blocked(nx, ny) {
    const fy = ny + 10, hw = 6;
    return [[nx - hw, fy], [nx + hw, fy], [nx, fy]]
      .some(([x, y]) => !this._tileWalkable(Math.floor(x / TILE), Math.floor(y / TILE)));
  }

  _dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
  // Turn Yvonne to face a point so she isn't facing away when a dialogue starts.
  _faceToward(x, y) {
    const dx = x - this.px, dy = y - this.py;
    this.facing = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    this.player.setFrame(IDLE_FRAME[this.facing]);
  }

  // Smooth-downscale a spritesheet by `scale`,
  // re-slice it into frames, and draw at scale 1. Returns the new key.
  _crispSheet(srcKey, dstKey, srcFW, srcFH, scale) {
    if (this.textures.exists(dstKey)) return dstKey;
    const img = this.textures.get(srcKey).getSourceImage();
    const sw = Math.round(img.width * scale), sh = Math.round(img.height * scale);
    const cv = document.createElement('canvas');
    cv.width = sw; cv.height = sh;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, sw, sh);
    const tex = this.textures.addCanvas(dstKey, cv);
    const fw = Math.round(srcFW * scale), fh = Math.round(srcFH * scale);
    const cols = Math.max(1, Math.round(sw / fw));
    for (let i = 0; i < cols; i++) tex.add(i, 0, i * fw, 0, fw, fh);
    return dstKey;
  }

  // Turn a directional entity (NPC or dog) to face Yvonne.
  _faceEntity(e) {
    if (!e.img || !e.dirSprite) return;
    const dx = this.px - e.x, dy = this.py - e.y;
    const d = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'R' : 'L') : (dy >= 0 ? 'D' : 'U');
    const key = `${e.dirSprite}_${d}`;
    if (this.textures.exists(key)) e.img.setTexture(key);
  }

  _interact() {
    if (this.dlgActive) { this.dlg.advance(); return; }
    const F = GameState.flags;

    // Ridgeback — gated behind talking to Mrs. Wuffington for gear.
    if (this.ridgeback && this._dist(this.px, this.py, RIDGEBACK_POS.x, RIDGEBACK_POS.y) < REACH) {
      this._faceToward(RIDGEBACK_POS.x, RIDGEBACK_POS.y);
      if (!F.metWuffington) return this._runSeq(RIDGE_NUDGE);
      return this._catchRidgeback();
    }

    // NPCs
    for (const n of this.npcs)
      if (this._dist(this.px, this.py, n.x, n.y) < REACH) {
        this._faceToward(n.x, n.y);
        this._faceEntity(n);
        if (n.key === 'WUFFINGTON') return this._talkWuffington();
        return this._runSeq(n.lines);
      }

    // Other dogs — generic before gear, "pick one" after gear, "already chose" after catch.
    for (const dg of this.dogs)
      if (this._dist(this.px, this.py, dg.x, dg.y) < REACH) {
        markDogSeen(dg.breed);   // interacting with it logs it in the journal
        playSfx(this, 'dogGreet');
        if (dg.kind === 'lr' && dg.img) dg.img.setTexture(this.px < dg.x ? `${dg.sheet}_L` : `${dg.sheet}_R`);
        this._faceToward(dg.x, dg.y);
        if (!F.metWuffington)
          return this._runSeq([{ speaker: '', text: `The ${dg.breed} glances up at you, then settles back into the grass.` }]);
        if (!F.hasRidgeback)
          return this._runSeq([{ speaker: 'YVONNE', text: "I shouldn't get greedy and take ALL the dogs in the neighborhood. I should settle on one who looks like they want to come with me." }]);
        return this._runSeq([{ speaker: 'YVONNE', text: `The ${dg.breed} is sweet, but I've already found my one. This one belongs to the neighborhood.` }]);
      }

    // Flavor hotspots — only when facing UP (walking up to the door).
    if (this.facing === 'up') {
      if (this._dist(this.px, this.py, CASITA_HOTSPOT.x, CASITA_HOTSPOT.y) < CASITA_HOTSPOT.r)
        return this._runSeq([{ speaker: 'YVONNE', text: "Casita Kumirez. Our lovely little home." }]);
      for (const h of HOUSE_HOTSPOTS)
        if (this._dist(this.px, this.py, h.x, h.y) < HOUSE_R) return this._houseKnock();
    }
  }

  // Trying to enter a neighbor's house — escalates the more Yvonne insists.
  _houseKnock() {
    GameState.houseTries = (GameState.houseTries || 0) + 1;
    const t = GameState.houseTries;
    let line;
    if (t > 6)      line = { speaker: '', text: "Police sirens roar in the distance." };
    else if (t > 4) line = { speaker: 'YVONNE', text: "Honestly, at this point, someone should probably call the police on me." };
    else if (t > 2) line = { speaker: 'YVONNE', text: "Okay for real, what is with my insistence on getting into someone else's house?" };
    else            line = { speaker: 'YVONNE', text: "This isn't Pokémon, I can't just waltz into people's houses." };
    this._runSeq([line]);
  }

  _talkWuffington() {
    const F = GameState.flags, I = GameState.items;
    if (!F.metWuffington)
      return this._runSeq(WUFF_GEAR, () => { this._giveGear(); F.metWuffington = true; F.hasJournal = true; });
    // Always top up the moment either collars or treats drop below max — this
    // takes priority over story lines so she never leaves you short on gear.
    if (I.collar < MAX_COLLAR || I.treat < MAX_TREAT)
      return this._runSeq(WUFF_REFILL, () => this._giveGear());
    if (F.hasRidgeback) return this._runSeq(WUFF_POST);
    return this._runSeq(WUFF_POINT);
  }

  _giveGear() {
    GameState.items.collar = MAX_COLLAR;
    GameState.items.treat = MAX_TREAT;
    GameState.items.squeakyToy = Math.max(1, GameState.items.squeakyToy);
  }

  _catchRidgeback() {
    this._startCatch({
      breed: 'Rhodesian Ridgeback',
      front: 'assets/images/rhodesian/rhodesian_front.png',
      baseCatch: 42, fret: [0, 2],
      introLines: [
        { speaker: '', text: "She sits perfectly still, watching you with the quiet confidence of someone who already knows how this ends." },
      ],
      onCaught: (data) => {
        const name = (data && data.name) || 'Rhodesian Ridgeback';
        GameState.flags.hasRidgeback = true;
        GameState.ridgebackName = name;
        if (!GameState.party.some(d => d.breed === 'Rhodesian Ridgeback'))
          GameState.party.push({ breed: 'Rhodesian Ridgeback', name });
        this.ridgeback?.destroy(); this.ridgebackLabel?.destroy();
        this.ridgeback = null;
        this._runSeq([{ speaker: 'YVONNE', text: `There you are, ${name}. Let's go home... after a little detour. The path west is open now.` }]);
      },
    });
  }

  // Launch the catch encounter on top of this (paused) scene.
  _startCatch(opts) {
    this.scene.pause();
    this.scene.launch('CatchScene', {
      breed: opts.breed, name: opts.name || opts.breed, wildFront: opts.front,
      baseCatch: opts.baseCatch, fret: opts.fret, introLines: opts.introLines,
      onResolve: (result, data) => {
        this.scene.stop('CatchScene');
        this.scene.resume();
        this.cameras.main.fadeIn(200);
        if (result === 'caught') opts.onCaught && opts.onCaught(data);
      },
    });
  }

  _runSeq(lines, onDone) {
    this.dlgActive = true;
    let i = 0;
    const next = () => {
      if (i >= lines.length) { this.dlg.hide(); this.dlgActive = false; onDone && onDone(); return; }
      const l = lines[i++]; this.dlg.show(l.speaker, l.text, next);
      // A line can play an SFX and hold advancing until it finishes.
      if (l.sfx && this.cache.audio.exists(l.sfx)) {
        this.dlg.lock(true);
        const snd = this.sound.add(l.sfx);
        let done = false;
        const unlock = () => { if (done) return; done = true; this.dlg.lock(false); try { snd.destroy(); } catch (e) {} };
        snd.once('complete', unlock);
        snd.play();
        this.time.delayedCall(6000, unlock);   // backstop: never leave the box stuck
      }
    };
    next();
  }

  _goHome() {
    this._leaving = true;
    this.cameras.main.fadeOut(300);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start('HomeScene', { skipIntro: true, fromNeighborhood: true });
    });
  }

  devTeleport(gx, gy) {
    const cam = this.cameras.main;
    this.px = Phaser.Math.Clamp(cam.scrollX + gx, 0, MAP_W);
    this.py = Phaser.Math.Clamp(cam.scrollY + gy, 0, MAP_H);
    this.player.setPosition(this.px, this.py);
  }
}
