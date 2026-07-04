import Phaser from 'phaser';
import DialogueBox from '../ui/DialogueBox.js';
import { attachMenu } from '../ui/menu.js';
import { GameState } from '../gameState.js';
import { SPRITE_KEY, SPRITE_SCALE, IDLE_FRAME, WALK_SPEED, RUN_SPEED, loadYvonne, createYvonneAnims } from '../player.js';
import { loadBgm, playBgm } from '../audio/bgm.js';
import { loadSfx, playSfx } from '../audio/sfx.js';

// "Pawsitive Futures" — Act 3. Placeholder art for now (drawn with graphics);
// Background art is "shelter_exterior.png", shown at 480x320; collision below was
// derived from it (courtyard walkable, building/hedges/fence blocked).
const TILE = 16, COLS = 30, ROWS = 20;        // 480 x 320 (single screen, static camera)
const MAP_W = COLS * TILE, MAP_H = ROWS * TILE;
const REACH = 40;

// Door opening (interior entrance) and where Yvonne arrives from the park.
const DOOR = { cols: [13, 16], row: 10 };
const SPAWN = { x: 244, y: 297 };
// Sign hotspot — reachable from the bottom/left/right (the wall blocks the top).
const SIGN_HS = { x0: 276, y0: 150, x1: 348, y1: 196 };

const WALK = [
  '000000000000000000000000000000',
  '000000000000000000000000000000',
  '000000000000000000000000000000',
  '000000000000000000000000000000',
  '000000000000000000000000000000',
  '000000000000000000000000000000',
  '000000000000000000000000000000',
  '000000000000000000000000000000',
  '000000000000000000000000000000',
  '000000000000000000000000000000',
  '111111110001111111010011111110',
  '001011111111111111111111110100',
  '001011111111111111111111110100',
  '001011111111111111111111110100',
  '001011111111111111111111110100',
  '001011111111111111111111110100',
  '001011111111111111111111110100',
  '001111111111111111111111111100',
  '001111111111111111111111111110',
  '000111111111111111111111111000',
];

// Battle-front art per grunt dog breed.
const DOG_FRONT = {
  'Doberman': 'assets/images/doberman/doberman_front.png',
  'Great Dane': 'assets/images/dane/dane_front.png',
  'Dalmatian': 'assets/images/dalmation/dalmation_front.png',
};

// Gate grunts, fought in sequence: Gretchen blocks the door; beat her and she
// calls Brad out; beat Brad and the way is clear. `door` = blocking spot,
// `aside` = where they retreat to after losing.
const GRUNTS = [
  {
    key: 'gretchen', sprite: 'grunt2', name: 'Grunt Gretchen',
    door: [243, 180], aside: [292, 180], dogs: ['Great Dane'],
    talk: [
      { speaker: 'GRUNT', text: "Team Fur-ocket! Blasting off with your pet!" },
      { speaker: 'GRUNT', text: "...Brent. BRENT. That's your cue. ...He's getting a snack. Unbelievable." },
      { speaker: 'GRUNT', text: "No matter. You won't get past ME." },
    ],
    upset: [
      { speaker: 'GRUNT', text: "You're going to regret this. We have INFRASTRUCTURE." },
      { speaker: 'GRUNT', text: "BRAD! BRAAAD! Get out here — we've got a SNOOPER!" },
    ],
    idle: [{ speaker: 'GRUNT', text: "I'm filing a complaint about that match. With myself." }],
  },
  {
    key: 'brad', sprite: 'grunt3', name: 'Grunt Brad',
    door: [243, 180], aside: [157, 180], dogs: ['Doberman', 'Great Dane'],
    talk: [
      { speaker: 'GRUNT', text: "HALT. This is a PRIVATE SHELTER." },
      { speaker: 'GRUNT', text: "Members of the PUBLIC are not welcome unless they are ADOPTING, DONATING, or LEAVING." },
      { speaker: 'YVONNE', text: "I'm... leaving then, I guess." },
      { speaker: 'GRUNT', text: "GOOD. ...Wait. Are you SNOOPING?" },
      { speaker: 'GRUNT', text: "That's EXACTLY what a snooper would say. Prepare yourself — TEAM FUR-OCKET NEVER BACKS DOWN!" },
    ],
    defeat: [
      { speaker: 'GRUNT', text: "HOW. My dog was PROFESSIONALLY TRAINED." },
      { speaker: 'GRUNT', text: "This isn't over. I'm going to go stand over there and think about what I've done." },
    ],
    idle: [{ speaker: 'GRUNT', text: "Go on in. I have to go find someone to tell." }],
  },
];

export default class ShelterExteriorScene extends Phaser.Scene {
  constructor() { super({ key: 'ShelterExteriorScene' }); }

  preload() {
    loadYvonne(this);
    loadBgm(this);
    loadSfx(this);
    this.load.image('shelter_exterior', 'assets/images/shelter_exterior.png');
    GRUNTS.forEach(g => {
      const folder = 'grunt_' + g.sprite.slice(-1);
      ['D', 'L', 'R', 'U'].forEach(d => {
        const k = `${g.sprite}_${d}`;
        if (!this.textures.exists(k)) this.load.image(k, `assets/images/${folder}/${g.sprite}_idle_${d}.png`);
      });
      ['L', 'R', 'D'].forEach(d => {      // walk strips for the move-aside animations
        const k = `${g.sprite}_walk_${d}`;
        if (!this.textures.exists(k)) this.load.spritesheet(k, `assets/images/${folder}/${g.sprite}_walk_${d}.png`, { frameWidth: 40, frameHeight: 40, spacing: 8, margin: 0 });
      });
    });
  }

  create(data = {}) {
    this._fromInterior = !!data.fromInterior;
    GameState.flags.enteredShelter = true;
    playBgm(this, 'shelterExt');
    this.events.on('resume', () => playBgm(this, 'shelterExt'));   // restore after a battle
    playSfx(this, 'sceneChange');   // entered a new room
    this.add.image(0, 0, 'shelter_exterior').setOrigin(0, 0).setDepth(0).setDisplaySize(MAP_W, MAP_H);
    createYvonneAnims(this);

    // Walk anims for the move-aside cutscenes.
    GRUNTS.forEach(g => ['l', 'r', 'd'].forEach(d => {
      const key = `${g.sprite}-walk-${d}`, tex = `${g.sprite}_walk_${d.toUpperCase()}`;
      if (this.textures.exists(tex) && !this.anims.exists(key))
        this.anims.create({ key, frames: this.anims.generateFrameNumbers(tex, { start: 0, end: 3 }), frameRate: 6, repeat: -1 });
    }));

    // Staged placement: Gretchen blocks the door (or aside if beaten); Brad only
    // exists once Gretchen has been beaten (she calls him out).
    this.grunts = GRUNTS.map(g => ({ ...g, beaten: GameState.defeatedGrunts.includes(g.key), img: null, x: 0, y: 0 }));
    this._cutscene = false;
    const gretchen = this.grunts.find(x => x.key === 'gretchen');
    const brad = this.grunts.find(x => x.key === 'brad');
    const pastGretchen = gretchen.beaten || brad.beaten;   // Brad only appears once Gretchen's done
    this._placeGrunt(gretchen, pastGretchen ? gretchen.aside : gretchen.door);
    if (pastGretchen) this._placeGrunt(brad, brad.beaten ? brad.aside : brad.door);

    // Player — from the park (default) or stepping out of the interior (below the door).
    if (this._fromInterior) {
      this.px = (DOOR.cols[0] + DOOR.cols[1] + 1) / 2 * TILE;  // door hotspot center x (240)
      this.py = DOOR.row * TILE + TILE / 2 + 20;               // 20 units below the hotspot
      this.facing = 'down';
    } else {
      this.px = SPAWN.x; this.py = SPAWN.y; this.facing = 'up';
    }
    this.player = this.add.sprite(this.px, this.py, SPRITE_KEY, IDLE_FRAME[this.facing])
      .setOrigin(0.5, 0.8).setScale(SPRITE_SCALE).setDepth(5);

    this._southArmed = false; this._doorArmed = true; this._leaving = false;

    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys({ up: 'W', down: 'S', left: 'A', right: 'D' });
    this.keyB = this.input.keyboard.addKey('B');
    ['SPACE', 'Z', 'ENTER'].forEach(k => this.input.keyboard.on('keydown-' + k, () => this._interact()));

    this.debugGfx = this.add.graphics().setDepth(15); this.debugOn = false;
    this.input.keyboard.on('keydown-D', () => {
      this.debugOn = !this.debugOn; this.debugGfx.clear();
      if (this.debugOn) { this.debugGfx.fillStyle(0x00ff00, 0.28);
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (WALK[r][c] === '1') this.debugGfx.fillRect(c * TILE, r * TILE, TILE, TILE);
        this.debugGfx.lineStyle(2, 0xffff00, 0.9);
        this.debugGfx.strokeRect(SIGN_HS.x0, SIGN_HS.y0, SIGN_HS.x1 - SIGN_HS.x0, SIGN_HS.y1 - SIGN_HS.y0); }
    });

    this.dlg = new DialogueBox(this);
    this.dlgActive = false;
    attachMenu(this);
    this.cameras.main.fadeIn(300);
    window.dispatchEvent(new Event('game-scene-ready'));
  }

  update(_, delta) {
    if (this.dlgActive || this._leaving || this._cutscene) { this.player.anims.stop(); return; }
    const dt = delta / 1000;
    const spd = this.keyB.isDown ? RUN_SPEED : WALK_SPEED;
    let vx = 0, vy = 0;
    if (this.cursors.left.isDown || this.wasd.left.isDown)   vx = -spd;
    if (this.cursors.right.isDown || this.wasd.right.isDown) vx = spd;
    if (this.cursors.up.isDown || this.wasd.up.isDown)       vy = -spd;
    if (this.cursors.down.isDown || this.wasd.down.isDown)   vy = spd;
    if (vx && vy) { vx *= 0.707; vy *= 0.707; }

    const nx = this.px + vx * dt, ny = this.py + vy * dt;
    if (!this._blocked(nx, ny)) { this.px = nx; this.py = ny; }
    else { if (!this._blocked(nx, this.py)) this.px = nx; if (!this._blocked(this.px, ny)) this.py = ny; }

    const moving = vx !== 0 || vy !== 0;
    if (moving) {
      if (Math.abs(vy) >= Math.abs(vx)) this.facing = vy < 0 ? 'up' : 'down';
      else this.facing = vx < 0 ? 'left' : 'right';
      const key = (this.keyB.isDown ? 'run-' : 'walk-') + this.facing;
      if (!this.player.anims.isPlaying || this.player.anims.currentAnim?.key !== key) this.player.play(key, true);
      this._walkHold = 150;   // keep stepping briefly so a quick tap still animates
    } else if (this._walkHold > 0) {
      this._walkHold -= delta;
      const key = 'walk-' + this.facing;
      if (!this.player.anims.isPlaying || this.player.anims.currentAnim?.key !== key) this.player.play(key, true);
    } else { this.player.anims.stop(); this.player.setFrame(IDLE_FRAME[this.facing]); }
    this.player.setPosition(this.px, this.py);

    // Door -> interior (needs Brad beaten)
    const pc = Math.floor(this.px / TILE), pr = Math.floor(this.py / TILE);
    const atDoor = pr <= DOOR.row && pc >= DOOR.cols[0] && pc <= DOOR.cols[1];
    if (atDoor && this._doorArmed) {
      this._doorArmed = false;
      if (this._bradBeaten()) return this._enterInterior();
      this.py = (DOOR.row + 1) * TILE + 6; this.player.setPosition(this.px, this.py);
      return this._runSeq([{ speaker: 'YVONNE', text: "The entrance is guarded. I'll have to get past him first." }]);
    }
    if (!atDoor) this._doorArmed = true;

    // South edge -> back to park
    if (this.py > MAP_H - 14) {
      if (this._southArmed) { this._southArmed = false; return this._goPark(); }
    } else this._southArmed = true;
  }

  _bradBeaten() { return GameState.defeatedGrunts.includes('brad'); }

  _interact() {
    if (this.dlgActive) { this.dlg.advance(); return; }
    if (this._cutscene) return;
    for (const g of this.grunts) {
      if (!g.img) continue;
      if (this._dist(this.px, this.py, g.x, g.y) < REACH) {
        const dir = this._faceDir(g);
        g.img.setTexture(`${g.sprite}_${dir}`);
        this._faceToward(g.x, g.y);   // Yvonne turns to face the grunt
        if (g.beaten) return this._runSeq(this._named(g, g.idle));
        playBgm(this, 'alert', { fade: false });   // alert music through the pre-battle dialogue
        if (g.key === 'gretchen') {
          const lines = this._named(g, g.talk);
          const pre = lines.slice(0, -1), last = lines.slice(-1);   // shove happens before her last line
          return this._runSeq(pre, () => this._gretchenShove(g, dir, () => this._runSeq(last, () => this._flashToBattle(g))));
        }
        return this._runSeq(this._named(g, g.talk), () => this._flashToBattle(g));
      }
    }
    // Shelter sign.
    if (this.px >= SIGN_HS.x0 && this.px <= SIGN_HS.x1 && this.py >= SIGN_HS.y0 && this.py <= SIGN_HS.y1) {
      return this._runSeq([
        { speaker: '', text: "The sign reads: \"PAWSITIVE FUTURES — All breeds welcome! Ask about our Fur-Ever Home Program.™ No dog ever leaves unhappy.\"" },
      ]);
    }
  }

  // Show the grunt's own name on their dialogue tag (keeps the teal 'GRUNT' color).
  _named(g, lines) {
    const tag = g.name.toUpperCase();
    return lines.map(l => (l.speaker === 'GRUNT' ? { ...l, speaker: tag } : l));
  }
  // Three quick flashes + battle music, then the fight.
  _flashToBattle(g) {
    playBgm(this, 'trainer', { fade: false });
    const cam = this.cameras.main;
    let n = 0;
    const one = () => { cam.flash(80, 255, 255, 255); if (++n < 3) this.time.delayedCall(110, one); else this.time.delayedCall(160, () => this._gruntBattle(g)); };
    one();
  }
  _gruntBattle(g) {
    this.scene.pause();
    this.scene.launch('CatchScene', {
      dogs: g.dogs.map(b => ({ breed: b, front: DOG_FRONT[b] })),
      trainer: true, trainerName: g.name,
      trainerSprite: `assets/images/grunt_${g.sprite.slice(-1)}/${g.sprite}_battle.png`,
      introLines: [],
      onResolve: (result) => {
        this.scene.stop('CatchScene');
        this.scene.resume();
        this.cameras.main.fadeIn(200);
        if (result === 'won') {
          if (!GameState.defeatedGrunts.includes(g.key)) GameState.defeatedGrunts.push(g.key);
          g.beaten = true;
          if (g.key === 'gretchen') return this._afterGretchen(g);
          if (g.key === 'brad') return this._afterBrad(g);
        } else {
          this._runSeq([{ speaker: 'YVONNE', text: "I should regroup before trying that again." }]);
        }
      },
    });
  }

  _placeGrunt(g, pos) {
    if (g.img) g.img.destroy();
    g.x = pos[0]; g.y = pos[1];
    g.img = this.add.sprite(pos[0], pos[1], `${g.sprite}_D`).setOrigin(0.5, 0.88).setDepth(4);
  }
  _dirVec(d) { return d === 'U' ? [0, -1] : d === 'D' ? [0, 1] : d === 'L' ? [-1, 0] : [1, 0]; }
  _faceDir(g) {
    const dx = this.px - g.x, dy = this.py - g.y;
    return Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 'U' : 'D') : (dx < 0 ? 'L' : 'R');
  }
  // Turn Yvonne to face a point (so she isn't facing away when a dialogue starts).
  _faceToward(x, y) {
    const dx = x - this.px, dy = y - this.py;
    this.facing = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    this.player.setFrame(IDLE_FRAME[this.facing]);
  }
  // Gretchen shoves Yvonne back before the fight: she lunges 10px toward Yvonne and
  // returns to her spot (still facing her), while Yvonne is pushed 20px the same way.
  _gretchenShove(g, dir, done) {
    this._cutscene = true;
    this.time.delayedCall(100, () => playSfx(this, 'shove', { volume: 1.75 }));   // land on contact
    const [ux, uy] = this._dirVec(dir);
    const gx0 = g.x, gy0 = g.y;
    this.tweens.add({
      targets: g.img, x: gx0 + ux * 10, y: gy0 + uy * 10, duration: 110, yoyo: true, ease: 'Quad.easeOut',
      onComplete: () => { g.img.setPosition(gx0, gy0); g.x = gx0; g.y = gy0; },
    });
    this.tweens.add({
      targets: this.player, x: this.px + ux * 20, y: this.py + uy * 20, duration: 150, ease: 'Quad.easeOut',
      onComplete: () => { this.px = this.player.x; this.py = this.player.y; },
    });
    this.time.delayedCall(110 * 2 + 500, () => { this._cutscene = false; done(); });
  }
  _walkGruntTo(g, tx, ty, onDone) {
    const dxm = tx - g.img.x, dym = ty - g.img.y;
    const anim = Math.abs(dxm) >= Math.abs(dym)
      ? `${g.sprite}-walk-${dxm < 0 ? 'l' : 'r'}`
      : `${g.sprite}-walk-${dym < 0 ? 'u' : 'd'}`;
    if (this.anims.exists(anim)) g.img.play(anim, true);
    this.tweens.add({
      targets: g.img, x: tx, y: ty, duration: 700, ease: 'Linear',
      onComplete: () => { if (g.img.anims) g.img.anims.stop(); g.img.setTexture(`${g.sprite}_D`); g.x = tx; g.y = ty; onDone && onDone(); },
    });
  }
  // Gretchen loses → gets upset, calls Brad, steps aside; Brad takes the door and engages.
  _afterGretchen(g) {
    this._cutscene = true;
    this._runSeq(this._named(g, g.upset), () => {
      const engageBrad = () => {
        const brad = this.grunts.find(x => x.key === 'brad');
        this._placeGrunt(brad, brad.door);
        brad.img.setTexture(`${brad.sprite}_${this._faceDir(brad)}`);   // face Yvonne before he speaks
        playBgm(this, 'alert', { fade: false });   // alert music through Brad's dialogue
        this._runSeq(this._named(brad, brad.talk), () => { this._cutscene = false; this._flashToBattle(brad); });
      };
      // If Yvonne is standing where Gretchen would step aside, Gretchen goes lower
      // instead — walking DOWN then RIGHT (not diagonally), and rendering above Yvonne.
      const nearAside = this._dist(this.px, this.py, g.aside[0], g.aside[1]) < 40;
      if (nearAside) {
        g.img.setDepth(6);   // above the player (depth 5) so Yvonne doesn't cover her
        this._walkGruntTo(g, g.x, 201, () => this._walkGruntTo(g, 291, 201, engageBrad));
      } else {
        this._walkGruntTo(g, g.aside[0], g.aside[1], engageBrad);
      }
    });
  }
  // Brad loses → steps aside, clearing the entrance.
  _afterBrad(g) {
    this._cutscene = true;
    this._runSeq(this._named(g, g.defeat), () => {
      this._walkGruntTo(g, g.aside[0], g.aside[1], () => {
        this._cutscene = false;
        this._runSeq([{ speaker: '', text: "The way into the shelter is clear." }]);
      });
    });
  }

  _enterInterior() {
    this._leaving = true;
    this.cameras.main.fadeOut(300);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('ShelterInteriorScene'));
  }
  _goPark() {
    this._leaving = true;
    this.cameras.main.fadeOut(300);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('ParkScene', { fromShelter: true }));
  }

  // ── collision + helpers ────────────────────────────────────────────────────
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
    for (const g of this.grunts) {
      if (!g.img) continue;
      if (Math.abs(nx - g.x) < 13 && Math.abs(fy - g.y) < 12 &&
          !(Math.abs(this.px - g.x) < 13 && Math.abs(this.py + 10 - g.y) < 12)) return true;
    }
    return false;
  }
  _dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

  _runSeq(lines, onDone) {
    this.dlgActive = true;
    let i = 0;
    const next = () => {
      if (i >= lines.length) { this.dlg.hide(); this.dlgActive = false; onDone && onDone(); return; }
      const l = lines[i++]; this.dlg.show(l.speaker, l.text, next);
    };
    next();
  }

  devTeleport(gx, gy) { this.px = Phaser.Math.Clamp(gx, 0, MAP_W); this.py = Phaser.Math.Clamp(gy, 0, MAP_H); this.player.setPosition(this.px, this.py); }
}
