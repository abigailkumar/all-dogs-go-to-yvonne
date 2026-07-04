import Phaser from 'phaser';
import DialogueBox from '../ui/DialogueBox.js';
import { attachMenu } from '../ui/menu.js';
import { GameState } from '../gameState.js';
import { SPRITE_KEY, SPRITE_SCALE, IDLE_FRAME, WALK_SPEED, RUN_SPEED, loadYvonne, createYvonneAnims } from '../player.js';
import { IWALK } from '../data/shelterInteriorCollision.js';
import { loadBgm, playBgm } from '../audio/bgm.js';
import { loadSfx, playSfx } from '../audio/sfx.js';

// Act 4 — shelter interior. Tall scrolling hall: enter at the bottom, push up
// the entry corridor into the wide kennel room where the German Shepherd waits.
// Background art "shelter_interior.png" (480x704); collision derived from it.
const TILE = 16, COLS = 30, ROWS = 44;        // 480 x 704
const MAP_W = COLS * TILE, MAP_H = ROWS * TILE;
const REACH = 42;
const SHEP_TRIGGER = { x0: 225, x1: 254, y0: 182, y1: 212 };   // stand here + press Space to start the reveal
const SPAWN = { x: 240, y: 656 };
const LEFT_HALL = { x: 54, y: 361 };    // Fur Processing Wing flavor trigger
const RIGHT_HALL = { x: 426, y: 361 };  // Fight Ring flavor trigger
// Small desk-paper hotspots (press Space when close).
const PAPERS = [
  { x: 198, y: 551, r: 22, text: "A stack of paper sits on the table. The top paper shows the 'fur-nancials' of the shelter." },
  { x: 282, y: 551, r: 22, text: "A stack of paper sits on the table. The top paper shows the 'ring-come' of the shelter." },
];
const HALL_REACH = 18;                  // small radius; only fires when walking into the hallway

// Battle-front art per grunt dog breed.
const DOG_FRONT = {
  'Doberman': 'assets/images/doberman/doberman_front.png',
  'Great Dane': 'assets/images/dane/dane_front.png',
  'Dalmatian': 'assets/images/dalmation/dalmation_front.png',
  'Shiba Inu': 'assets/images/shiba/shiba_front.png',
};
const SHEPHERD = { x: 225, y: 170 };
const BARON_START = { x: 240, y: 648 };  // enters from the front (shelter entrance)
const BARON_STOP  = { x: 240, y: 243 };  // squares up just below Yvonne
const BARON_DOGS  = ['Doberman', 'Great Dane', 'Dalmatian', 'Shiba Inu'];

// Exchange when Baron reveals his hidden Chinese Crested (played mid-battle).
const BARON_SECRET_LINES = [
  { speaker: 'BARON',  text: "Hmph. You may think you've won, but little did you know, I've got a secret weapon." },
  { speaker: 'YVONNE', text: "You know you can't call your rich dad to bail you out of this, right?" },
  { speaker: 'BARON',  text: "ENOUGH! Wait, how did you know my dad has money?" },
  { speaker: 'YVONNE', text: "It really wasn't that hard to figure out." },
  { speaker: 'BARON',  text: "You won't have any words left after you face my Chinese Crested dog!" },
  { speaker: 'YVONNE', text: "...Okay. Bring it on out." },
  { speaker: 'BARON',  text: "Ha, yes. I can see you shaking in your white Puma sneakers." },
  { speaker: 'YVONNE', text: "Yep. Ahhh, I'm so scared." },
  { speaker: 'BARON',  text: "You probably have no idea that this dog is so ugly it drives your dog's nerve up TWICE as fast!" },
  { speaker: 'BARON',  text: "And it loves me so much that I can calm its nerves TWICE in a single encounter. You don't stand a chance." },
  { speaker: 'YVONNE', text: "Let's just get this over with. Abigail has dinner waiting at home." },
  { speaker: 'BARON',  text: "EN GARDE!" },
];

const GRUNTS = [
  { key: 'todd', x: 175, y: 606, sprite: 'grunt1', name: 'Grunt Todd', face: 'R',
    dogs: ['Doberman'],
    talk: [
      { speaker: 'GRUNT', text: "Oh good, an intruder. I'm supposed to battle you." },
      { speaker: 'GRUNT', text: "Look, I'm only here for the dental. Baron Von Woofer offers INCREDIBLE dental." },
      { speaker: 'GRUNT', text: "Fine. But I want you to know I have mixed feelings about all of this." },
    ],
    defeat: [{ speaker: 'GRUNT', text: "Yeah. That tracks. Go ahead. I'm gonna finish my granola bar." }],
    idle: [{ speaker: 'GRUNT', text: "*crunch* ...mixed feelings. Still." }],
  },
  { key: 'karen', x: 307, y: 606, sprite: 'grunt4', name: 'Grunt Karen', face: 'L',
    dogs: ['Great Dane', 'Doberman'],
    talk: [
      { speaker: 'GRUNT', text: "Excuse me? EXCUSE ME. This area is RESTRICTED." },
      { speaker: 'GRUNT', text: "I have sent ELEVEN EMAILS about this." },
    ],
    defeat: [{ speaker: 'GRUNT', text: "I am going to write such a strongly worded incident report about you." }],
    idle: [{ speaker: 'GRUNT', text: "Email number twelve is going to be DEVASTATING." }],
  },
  { key: 'kyle', x: 143, y: 441, sprite: 'grunt3', name: 'Grunt Kyle', behave: { mode: 'cycle', seq: ['U', 'D', 'R'], every: 1500 }, idleFace: 'D',
    dogs: ['Doberman'],
    talk: [
      { speaker: 'GRUNT', text: "HALT. I am GRUNT KYLE and I have been rated TOP PERFORMER." },
      { speaker: 'GRUNT', text: "I have a CERTIFICATE. It's laminated. The lamination was MY idea." },
    ],
    defeat: [{ speaker: 'GRUNT', text: "...I'm going to spin this. This was a learning experience. Growth mindset." }],
    idle: [{ speaker: 'GRUNT', text: "The certificate is still valid. I checked." }],
  },
  { key: 'janet', x: 379, y: 358, sprite: 'grunt2', name: 'Grunt Janet', behave: { mode: 'pace', to: [379, 436], dur: 1500 }, idleFace: 'L',
    dogs: ['Great Dane', 'Dalmatian'],
    talk: [
      { speaker: 'GRUNT', text: "You're going the wrong way. ...Am I going to stop you? Probably not." },
      { speaker: 'GRUNT', text: "Bradley in accounting keeps sending me passive aggressive messages. Fine. Briefly." },
    ],
    defeat: [{ speaker: 'GRUNT', text: "Cool. Yeah. Sure. Great." }],
    idle: [{ speaker: 'GRUNT', text: "Bradley's still wrong, for the record." }],
  },
  { key: 'derek', x: 83, y: 246, sprite: 'grunt1', name: 'Grunt Derek', face: 'U',
    dogs: ['Doberman', 'Great Dane', 'Dalmatian'],
    talk: [
      { speaker: 'GRUNT', text: "This is the fur processing wing. I mean, the... dog wellness... center." },
      { speaker: 'GRUNT', text: "...which also processes fur. For warmth. For the dogs." },
      { speaker: 'GRUNT', text: "A LOT OF THINGS DON'T MAKE SENSE AND WE MAKE DO." },
    ],
    defeat: [{ speaker: 'GRUNT', text: "You didn't hear the fur processing thing from me." }],
    idle: [{ speaker: 'GRUNT', text: "Don't look in there. Or do. I've stopped having opinions." }],
  },
  { key: 'pamela', x: 411, y: 273, sprite: 'grunt4', name: 'Grunt Pamela', face: 'D',
    dogs: ['Great Dane', 'Doberman'],
    talk: [
      { speaker: 'GRUNT', text: "The 'fight ring' is just what we call the agility circle." },
      { speaker: 'GRUNT', text: "Please don't go in there." },
    ],
    defeat: [{ speaker: 'GRUNT', text: "It's not what it looks like in there. (It is exactly what it looks like.)" }],
    idle: [{ speaker: 'GRUNT', text: "Agility circle. We're CALLING it the agility circle." }],
  },
];

export default class ShelterInteriorScene extends Phaser.Scene {
  constructor() { super({ key: 'ShelterInteriorScene' }); }

  preload() {
    loadYvonne(this);
    loadBgm(this);
    loadSfx(this);
    if (!this.textures.exists('shelter_interior')) this.load.image('shelter_interior', 'assets/images/shelter_interior.png');
    if (!this.textures.exists('dog_statue_L')) this.load.image('dog_statue_L', 'assets/images/dog_statue/dog_statue_L.png');
    if (!this.textures.exists('dog_statue_R')) this.load.image('dog_statue_R', 'assets/images/dog_statue/dog_statue_R.png');
    GRUNTS.forEach(g => ['D', 'L', 'R', 'U'].forEach(d => {
      const folder = 'grunt_' + g.sprite.slice(-1);
      const k = `${g.sprite}_${d}`;
      if (!this.textures.exists(k)) this.load.image(k, `assets/images/${folder}/${g.sprite}_idle_${d}.png`);
    }));
    // Grunt walk strips (184x40, 4 frames @ 40px, 8px spacing) — every grunt walks
    // toward Yvonne when it spots her, so load all four directions per sprite.
    [...new Set(GRUNTS.map(g => g.sprite))].forEach(sp => ['D', 'L', 'R', 'U'].forEach(d => {
      const k = `${sp}_walk_${d}`;
      if (!this.textures.exists(k)) this.load.spritesheet(k, `assets/images/grunt_${sp.slice(-1)}/${sp}_walk_${d}.png`, { frameWidth: 40, frameHeight: 40, spacing: 8, margin: 0 });
    }));
    if (!this.textures.exists('shepherd_kennel')) this.load.image('shepherd_kennel', 'assets/images/shepherd/shepherd_tail_L.png');
    if (!this.textures.exists('shepherd_free')) this.load.image('shepherd_free', 'assets/images/shepherd/shepherd_tail_R.png');
    // Baron Von Woofer — 184x40 walk strips (4 frames @ 40px, 8px spacing).
    ['D', 'L', 'R', 'U'].forEach(d => {
      const k = `baron_walk_${d}`;
      if (!this.textures.exists(k))
        this.load.spritesheet(k, `assets/images/baron/baron_walk_${d}.png`, { frameWidth: 40, frameHeight: 40, spacing: 8, margin: 0 });
    });
  }

  create(data) {
    this._buildWalkGrid();
    this.add.image(0, 0, 'shelter_interior').setOrigin(0, 0).setDepth(0).setDisplaySize(MAP_W, MAP_H);
    // Decorative dog statues (native 80x80). Origin at the base; collide the
    // pedestal, and y-sort against the player so she can stand behind them.
    const statueR = this.add.image(447, 701, 'dog_statue_L').setOrigin(0.5, 1).setDepth(3);   // screen-right
    statueR.exText = "Aspen: The silliest but most adorable Husky to exist.";
    const statueL = this.add.image(36, 701, 'dog_statue_R').setOrigin(0.5, 1).setDepth(3);    // screen-left
    statueL.exText = "Best Boy Benson: The cutest German Shepherd ever.";
    this.statues = [statueR, statueL];
    playBgm(this, 'shelterInt');
    this.events.on('resume', () => playBgm(this, 'shelterInt'));   // restore after a battle
    playSfx(this, 'sceneChange');   // entered a new room
    createYvonneAnims(this);
    [['d', 'D'], ['l', 'L'], ['r', 'R'], ['u', 'U']].forEach(([lc, uc]) => {
      const key = `baron-walk-${lc}`;
      if (!this.anims.exists(key))
        this.anims.create({ key, frames: this.anims.generateFrameNumbers(`baron_walk_${uc}`, { start: 0, end: 3 }), frameRate: 8, repeat: -1 });
    });
    [...new Set(GRUNTS.map(g => g.sprite))].forEach(sp =>
      [['d', 'D'], ['l', 'L'], ['r', 'R'], ['u', 'U']].forEach(([lc, uc]) => {
        const key = `${sp}-walk-${lc}`;
        if (!this.anims.exists(key))
          this.anims.create({ key, frames: this.anims.generateFrameNumbers(`${sp}_walk_${uc}`, { start: 0, end: 3 }), frameRate: 12, repeat: -1 });
      }));
    this.cameras.main.setBounds(0, 0, MAP_W, MAP_H);

    this.grunts = GRUNTS.map(g => {
      const n = { ...g, beaten: GameState.defeatedGrunts.includes(g.key) };
      n.img = this.add.sprite(g.x, g.y, `${g.sprite}_D`).setOrigin(0.5, 0.88).setDepth(4);
      this._initGruntIdle(n);
      return n;
    });

    // German Shepherd in the far kennel.
    this.shepherd = this.add.image(SHEPHERD.x, SHEPHERD.y, 'shepherd_kennel').setOrigin(0.5, 0.85).setDepth(4);

    this.px = SPAWN.x; this.py = SPAWN.y; this.facing = 'up';
    this.player = this.add.sprite(this.px, this.py, SPRITE_KEY, IDLE_FRAME.up)
      .setOrigin(0.5, 0.8).setScale(SPRITE_SCALE).setDepth(5);
    this.cameras.main.startFollow(this.player, true, 0.15, 0.15);

    // Boss phase only arms if the Shepherd hasn't been rescued yet.
    this._southArmed = false;
    this._shepArmed = !GameState.flags.rescuedShepherd;
    this._leaving = false;
    this._cutscene = false;
    this._bossActive = false;
    this._encounter = false;
    this._leftArmed = false; this._rightArmed = false;
    this.baron = null;
    // If the Shepherd's already been collected, she's not in the kennel anymore.
    if (GameState.flags.rescuedShepherd) { this.shepherd.destroy(); this.shepherd = null; }

    // Dev tools: jump straight into the Baron battle.
    if (data && data.baronFight) this.time.delayedCall(200, () => this._devBaronFight());

    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys({ up: 'W', down: 'S', left: 'A', right: 'D' });
    this.keyB = this.input.keyboard.addKey('B');
    ['SPACE', 'Z', 'ENTER'].forEach(k => this.input.keyboard.on('keydown-' + k, () => this._interact()));

    this.debugGfx = this.add.graphics().setDepth(15); this.debugOn = false;
    this.visionGfx = this.add.graphics().setDepth(15);   // grunt sight rectangles (D toggle)
    this.input.keyboard.on('keydown-D', () => {
      this.debugOn = !this.debugOn; this.debugGfx.clear();
      if (this.debugOn) { this.debugGfx.fillStyle(0x00ff00, 0.28);
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (this.WALK[r][c]) this.debugGfx.fillRect(c * TILE, r * TILE, TILE, TILE); }
      else this.visionGfx.clear();
    });

    this.dlg = new DialogueBox(this);
    this.dlgActive = false;
    attachMenu(this);
    this.cameras.main.fadeIn(300);
    window.dispatchEvent(new Event('game-scene-ready'));
  }

  update(_, delta) {
    if (this.debugOn) this._drawVision();
    if (this.dlgActive || this._leaving || this._cutscene || this._encounter) { this.player.anims.stop(); return; }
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
    // Y-sort statues: if Yvonne is above a statue's base, it renders in front of her.
    for (const st of this.statues) st.setDepth(this.py + 8 < st.y - 30 ? 6 : 3);

    // Vision cones: if Yvonne walks into a grunt's line of sight, it challenges her.
    // Multiple at once → leftmost (smallest x) triggers first.
    const seen = this.grunts.filter(g => g.img && !g.beaten && !g._spotted && this._inSight(g));
    if (seen.length) { seen.sort((a, b) => a.x - b.x); return this._spotEncounter(seen[0]); }

    // (Shepherd reveal is now Space-only inside SHEP_TRIGGER — see _interact.)

    // Side hallway flavor triggers — small radius, only when walking into the hall.
    const inLeft = this._dist(this.px, this.py, LEFT_HALL.x, LEFT_HALL.y) < HALL_REACH;
    if (inLeft && vx < 0) {
      if (this._leftArmed) { this._leftArmed = false; return this._hallDialogue('left'); }
    } else if (!inLeft) this._leftArmed = true;
    const inRight = this._dist(this.px, this.py, RIGHT_HALL.x, RIGHT_HALL.y) < HALL_REACH;
    if (inRight && vx > 0) {
      if (this._rightArmed) { this._rightArmed = false; return this._hallDialogue('right'); }
    } else if (!inRight) this._rightArmed = true;

    // South edge -> back to exterior
    if (this.py > MAP_H - 14) {
      if (this._southArmed) { this._southArmed = false; return this._goExterior(); }
    } else this._southArmed = true;
  }

  _hallDialogue(side) {
    this.facing = side; this.player.setFrame(IDLE_FRAME[this.facing]);   // face the hallway
    const grey = side === 'left'
      ? 'At the end of the hallway sits a sealed door. A sign on it says "Fur Processing Wing" in big red letters.'
      : 'At the end of the hallway sits a sealed door. A sign on it says "Fight Ring" in big red letters.';
    const lines = [{ speaker: '', text: grey }];
    if (!GameState.flags.beatVonWoofer) {
      lines.push({ speaker: 'YVONNE', text: side === 'left'
        ? "Fur processing... That doesn't sound suspicious at all."
        : "A fight ring? Something is really not right here." });
    }
    this._runSeq(lines);
  }

  // Resting facing / idle motion per grunt. Defeated grunts hold their default
  // facing (idleFace) with no motion; otherwise cycle/pace/static per `behave`.
  _initGruntIdle(n) {
    const tex = d => `${n.sprite}_${d}`;
    if (n.beaten) { n._curDir = n.idleFace || n.face || 'D'; n.img.setTexture(tex(n._curDir)); return; }
    if (n.behave?.mode === 'cycle') {
      const seq = n.behave.seq; let i = 0;
      n._curDir = seq[0]; n.img.setTexture(tex(seq[0]));
      n._cycleTimer = this.time.addEvent({
        delay: n.behave.every || 1500, loop: true,
        callback: () => {
          if (n.beaten || this.dlgActive || this._cutscene) return;   // hold during talk/cutscene
          i = (i + 1) % seq.length; n._curDir = seq[i]; n.img.setTexture(tex(seq[i]));
        },
      });
    } else if (n.behave?.mode === 'pace') {
      n._curDir = 'D'; n.img.play(`${n.sprite}-walk-d`, true);
      n._paceTween = this.tweens.add({
        targets: n.img, y: n.behave.to[1], duration: n.behave.dur || 1500, ease: 'Linear', yoyo: true, repeat: -1,
        onUpdate: () => { n.y = n.img.y; },
        onYoyo: () => { n._curDir = 'U'; n.img.play(`${n.sprite}-walk-u`, true); },   // reached the far end, heading back up
        onRepeat: () => { n._curDir = 'D'; n.img.play(`${n.sprite}-walk-d`, true); }, // back at the start, heading down
      });
    } else {
      n._curDir = n.face || 'D'; n.img.setTexture(tex(n._curDir));
    }
  }

  // Rectangular line of sight: a straight strip 80 long, 28 wide, extending out
  // from the grunt in its current facing (no diagonal spread).
  _sightRect(g) {
    const R = 80, hw = 7, d = g._curDir || 'D';
    if (d === 'U') return { x: g.x - hw, y: g.y - R, w: hw * 2, h: R };
    if (d === 'D') return { x: g.x - hw, y: g.y,     w: hw * 2, h: R };
    if (d === 'L') return { x: g.x - R,  y: g.y - hw, w: R, h: hw * 2 };
    return { x: g.x, y: g.y - hw, w: R, h: hw * 2 };   // R
  }
  _inSight(g) {
    const r = this._sightRect(g);
    return this.px >= r.x && this.px <= r.x + r.w && this.py >= r.y && this.py <= r.y + r.h;
  }
  // Dev overlay (D key): draw each active grunt's sight rectangle.
  _drawVision() {
    const g = this.visionGfx; g.clear();
    for (const gr of this.grunts) {
      if (!gr.img || gr.beaten || gr._spotted) continue;
      const r = this._sightRect(gr);
      g.fillStyle(0xff3030, 0.22); g.fillRect(r.x, r.y, r.w, r.h);
      g.lineStyle(1, 0xff3030, 0.7); g.strokeRect(r.x, r.y, r.w, r.h);
    }
  }

  _stopGruntMotion(g) {
    if (g._cycleTimer) { g._cycleTimer.remove(); g._cycleTimer = null; }
    if (g._paceTween) { g._paceTween.stop(); g._paceTween = null; }
    g.img.anims?.stop();
  }

  // Spotted! Freeze Yvonne, pop a "!", grunt walks over, then battle.
  _spotEncounter(g) {
    this._encounter = true;
    g._spotted = true;
    playSfx(this, 'alert'); playBgm(this, 'alert', { fade: false });   // spotted! alert sting + music
    this._stopGruntMotion(g);
    // face Yvonne toward the grunt
    const dx = g.x - this.px, dy = g.y - this.py;
    this.facing = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    this.player.anims.stop(); this.player.setFrame(IDLE_FRAME[this.facing]);
    const ex = this.add.text(g.x, g.y - 42, '!', { fontFamily: '"Press Start 2P", monospace', fontSize: '14px', color: '#ffde00', stroke: '#000', strokeThickness: 3, padding: { top: 3 } })
      .setOrigin(0.5, 1).setDepth(12).setScale(0.6);
    this.tweens.add({ targets: ex, scale: 1, duration: 150, ease: 'Back.Out' });
    this.time.delayedCall(650, () => { ex.destroy(); this._walkGruntToPlayer(g, () => this._runSeq(this._named(g, g.talk), () => this._flashToBattle(g))); });
  }

  // Three quick white flashes, then run the callback (transition into battle).
  _flash3(cb, bgm) {
    if (bgm) playBgm(this, bgm, { fade: false });   // start battle music before the flashes
    const cam = this.cameras.main;
    let n = 0;
    const one = () => { cam.flash(80, 255, 255, 255); if (++n < 3) this.time.delayedCall(110, one); else this.time.delayedCall(160, cb); };
    one();
  }
  // After the challenge dialogue: battle music in, three quick flashes, then fight.
  _flashToBattle(g) {
    playBgm(this, 'trainer', { fade: false });
    this._flash3(() => this._gruntBattle(g));
  }

  // Grunt walks in a straight line to ~30px from Yvonne, then faces her.
  _walkGruntToPlayer(g, done) {
    const dx = this.px - g.x, dy = this.py - g.y;
    const dist = Math.hypot(dx, dy) || 1;
    const travel = Math.max(0, dist - 30);
    const tx = g.x + (dx / dist) * travel, ty = g.y + (dy / dist) * travel;
    const dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'l' : 'r') : (dy < 0 ? 'u' : 'd');
    if (this.anims.exists(`${g.sprite}-walk-${dir}`)) g.img.play(`${g.sprite}-walk-${dir}`, true);
    if (travel < 2) { g.img.anims?.stop(); this._faceGruntToPlayer(g); return done(); }
    this.tweens.add({
      targets: g.img, x: tx, y: ty, duration: Math.max(150, travel / 90 * 1000), ease: 'Linear',
      onUpdate: () => { g.x = g.img.x; g.y = g.img.y; },
      onComplete: () => { g.img.anims?.stop(); this._faceGruntToPlayer(g); done(); },
    });
  }

  _faceGruntToPlayer(g) {
    const dx = this.px - g.x, dy = this.py - g.y;
    const d = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'L' : 'R') : (dy < 0 ? 'U' : 'D');
    g._curDir = d; g.img.setTexture(`${g.sprite}_${d}`);
  }

  _interact() {
    if (this._beatLock) return;   // ignore input during a fade beat (incl. fade-in)
    if (this.dlgActive) { this.dlg.advance(); return; }
    if (this._cutscene) return;
    // Re-challenge Baron if he's out and undefeated (e.g. after a loss).
    if (this._bossActive && this.baron && this._dist(this.px, this.py, this.baron.x, this.baron.y) < REACH) {
      this._faceToward(this.baron.x, this.baron.y);
      return this._runSeq([{ speaker: 'BARON VON WOOFER', text: "Back for more? How tenacious. EN GARDE, once more." }], () => this._flash3(() => this._baronBattle(), 'baronBattle'));
    }
    for (const g of this.grunts) {
      if (this._dist(this.px, this.py, g.x, g.y) < REACH) {
        if (g._paceTween) { g._paceTween.pause(); g.img.anims?.stop(); }   // hold still while talking/battling
        const dx = this.px - g.x, dy = this.py - g.y;
        const dir = Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 'U' : 'D') : (dx < 0 ? 'L' : 'R');
        g.img.setTexture(`${g.sprite}_${dir}`);
        this._faceToward(g.x, g.y);   // Yvonne turns to face the grunt
        if (g.beaten) return this._runSeq(this._named(g, g.idle));
        playBgm(this, 'alert', { fade: false });   // alert music through the pre-battle dialogue
        return this._runSeq(this._named(g, g.talk), () => this._flashToBattle(g));
      }
    }
    for (const p of PAPERS) {
      if (this._dist(this.px, this.py, p.x, p.y) < p.r) return this._runSeq([{ speaker: '', text: p.text }]);
    }
    // Statues — trigger from around their (base) collision area, expanded a bit.
    const fy = this.py + 10;
    for (const st of this.statues) {
      if (Math.abs(this.px - st.x) < 46 && fy > st.y - 52 && fy < st.y + 18)
        return this._runSeq([{ speaker: '', text: st.exText }]);
    }
    if (this._shepArmed && this.px >= SHEP_TRIGGER.x0 && this.px <= SHEP_TRIGGER.x1 &&
        this.py >= SHEP_TRIGGER.y0 && this.py <= SHEP_TRIGGER.y1) {
      this._shepArmed = false;
      this._shepherdReveal();
    }
  }

  // Show the grunt's own name on their dialogue tag (keeps the teal 'GRUNT' color).
  _named(g, lines) {
    const tag = g.name.toUpperCase();
    return lines.map(l => (l.speaker === 'GRUNT' ? { ...l, speaker: tag } : l));
  }
  _gruntBattle(g) {
    this.scene.pause();
    this.scene.launch('CatchScene', {
      dogs: g.dogs.map(b => ({ breed: b, front: DOG_FRONT[b] })),
      trainer: true, trainerName: g.name, introLines: [],
      trainerSprite: `assets/images/grunt_${g.sprite.slice(-1)}/${g.sprite}_battle.png`,
      onResolve: (result) => {
        this.scene.stop('CatchScene');
        this.scene.resume();
        this.cameras.main.fadeIn(200);
        if (result === 'won') {
          if (!GameState.defeatedGrunts.includes(g.key)) GameState.defeatedGrunts.push(g.key);
          g.beaten = true;
          if (g._cycleTimer) { g._cycleTimer.remove(); g._cycleTimer = null; }   // stop cycling for good
          this._runSeq(this._named(g, g.defeat), () => { this._encounter = false; });
        } else {
          if (g._paceTween) { g._paceTween.resume(); g.img.play(`${g.sprite}-walk-d`, true); }   // not beaten — resume pacing
          this._runSeq([{ speaker: 'YVONNE', text: "I should regroup before trying that again." }], () => { this._encounter = false; });
        }
      },
    });
  }

  _shepherdReveal() {
    if (GameState.flags.rescuedShepherd) {
      return this._runSeq([{ speaker: '', text: "The German Shepherd leans into your hand. Ready when you are." }]);
    }
    this._runSeq([
      { speaker: '', text: "A row of kennels. All empty, but one... A feeling of sadness sits over the room as you contemplate why the other kennels are empty." },
      { speaker: '', text: "The German Shepherd regards you with a calm energy. She knows exactly why you're here." },
      { speaker: 'YVONNE', text: "...There you are." },
      { speaker: '', text: "The shelter entrance door swings open. A man wearing a monocle enters the room. He's dressed like someone from the Victorian era that probably neglects his sick children." },
    ], () => this._baronArrive());
  }

  // Baron walks in from the front door, squares up, then the boss battle begins.
  _baronArrive() {
    this._cutscene = true;
    playBgm(this, 'baronEnter');   // quick fade from the interior theme to his entrance music
    this.baron = this.add.sprite(BARON_START.x, BARON_START.y, 'baron_walk_U', 0).setOrigin(0.5, 0.88).setDepth(6);
    this.baron.play('baron-walk-u', true);
    this.tweens.add({
      targets: this.baron, y: BARON_STOP.y, duration: 2000, ease: 'Linear',
      onComplete: () => {
        this.baron.anims.stop(); this.baron.setTexture('baron_walk_U', 0);
        this.facing = 'down'; this.player.setFrame(IDLE_FRAME.down);   // turn to face Baron
        this._cutscene = false; this._bossActive = true;
        this._runSeq([
          { speaker: 'BARON VON WOOFER', text: "Ha, so you think you can walk in here and ruin MY business." },
          { speaker: 'BARON VON WOOFER', text: "I am Baron Von Woofer. Founder, visionary, and — I dislike the term — fur magnate." },
          { speaker: 'BARON VON WOOFER', text: "Pawsitive Futures was MY idea. The warmth of a thousand \"rescued\" dogs, repurposed into very fashionable outerwear and fight entertainment. I'm basically Cruella de Vil and Michael Vick wrapped in one stylish meat suit." },
          { speaker: '', text: "Baron Von Woofer adjusts his monocle and puffs his chest out." },
          { speaker: 'YVONNE', text: "Why are you dressed like an extra from Downton Abbey that dies in episode 1?" },
          { speaker: 'BARON VON WOOFER', text: "Yeah, well look at you. Ever heard of an iron?" },
          { speaker: 'YVONNE', text: "I ran out of my Downy wrinkle spray, okay?" },
          { speaker: 'BARON VON WOOFER', text: "Anyways! You stupid townspeople with your bleeding hearts had no clue what's been happening in this so-called shelter, right under your noses." },
          { speaker: 'YVONNE', text: "...You have such a special way of speaking that really makes people appreciate your silence." },
          { speaker: 'BARON VON WOOFER', text: "Oh, well thank you." },
          { speaker: 'BARON VON WOOFER', text: "..." },
          { speaker: 'BARON VON WOOFER', text: "...Wait—" },
          { speaker: 'YVONNE', text: "So I'll be taking that German Shepherd with me. She's just the dog my wife has been looking for." },
          { speaker: 'BARON VON WOOFER', text: "Wife?" },
          { speaker: '', text: "Baron Von Woofer's face warps with disgust." },
          { speaker: 'YVONNE', text: "Wow, dude. It's 2026 and you're seriously homophobic? You have a lot of things wrong with you, but hating the gays is not something I saw coming. Actually, you know what, it doesn't surprise me at all. Clearly someone as heartless as you can't comprehend the idea of two humans in love! Don't you know—" },
          { speaker: 'BARON VON WOOFER', text: "What, no, I just mean—" },
          { speaker: 'YVONNE', text: "No, don't interrupt me. I don't think you could be anymore unlikeable of a fictional villain. Who wrote your dialogue? Why didn't they give you at least one more brain cell to access? They spent so long curling your fake mustache but forgot to spec your character with intelligence stats? 87 points to \"pasty white skin,\" 96 points to \"pretentious outfit,\" 0 points to \"ability to form a complete thought!\"" },
          { speaker: 'BARON VON WOOFER', text: "I AM NOT HOMOPHOBIC, YOU INSOLENT CHURL!" },
          { speaker: '', text: "Baron Von Woofer furiously wipes sweat from his brow, his monocle nearly popping out." },
          { speaker: 'BARON VON WOOFER', text: "I couldn't care less about your genders! My disgust is entirely focused on the fact that any human being, regardless of gender, creed, or species, willingly legally bound themselves to you!" },
          { speaker: 'BARON VON WOOFER', text: "Who is this saint? This martyr?! Does she have a severe head injury? Is she being held hostage?" },
          { speaker: 'YVONNE', text: "You know, Baron... it definitely takes an incel to think that's a burn." },
          { speaker: 'YVONNE', text: "Abigail loves me because I'm real. She loves me for who I am. She loves that I'm strong willed. She loves that I'm not afraid to go after the things that I want. She loves my ability to articulate my feelings. She loves that we can spend years in an 80 square foot van together and not get sick of each other." },
          { speaker: 'YVONNE', text: "She loves that I value God, my family, and new experiences. She loves that I'm particular about my single origin washed process geisha variety coffee beans brewed with water boiled at 201.5 degrees Fahrenheit and a 15:1 water to grounds ratio. She won't admit this, but she loves my little snores because it reminds her that I'm next to her." },
          { speaker: 'YVONNE', text: "She loves that I can talk about a specific thing for hours with no break..." },
          { speaker: '', text: "Two and a half hours later...", beat: 'fadehold', hold: 3000 },
          { speaker: 'YVONNE', text: "And most of all, she loves that I'm a fre*kin black belt in karate that won't let bullies push me around. Meanwhile, you're standing here in a counterfeit tuxedo, running an underground puppy fight club just so you can afford the rent on a decrepit building that smells like wet cardboard." },
          { speaker: 'YVONNE', text: "You aren't a mastermind. You're a middle-management mistake who peaked in a high school drama club that didn't even want you. So I'm taking the dog, I'm taking your dignity, and if you so much as twitch in my direction, I will personally tell your tailor that you wear clip-on bow ties." },
          { speaker: '', text: "Baron Von Woofer gasps, clutching his chest as if physically stabbed." },
          { speaker: 'BARON VON WOOFER', text: "You will not leave with my Shepherd. Let us settle this the civilized way. EN GARDE." },
        ], () => this._flash3(() => this._baronBattle(), 'baronBattle'));
      },
    });
  }

  // Dev tools entry: create Baron on the field (so the post-win flow works) and
  // start the boss battle immediately, skipping the walk-in and pre-fight banter.
  _devBaronFight() {
    if (!this.baron)
      this.baron = this.add.sprite(BARON_START.x, BARON_STOP.y, 'baron_walk_U', 0).setOrigin(0.5, 0.88).setDepth(6);
    this.facing = 'down'; this.player.setFrame(IDLE_FRAME.down);
    this._cutscene = false; this._bossActive = true;
    this._flash3(() => this._baronBattle(), 'baronBattle');
  }

  _baronBattle() {
    this.scene.pause();
    this.scene.launch('CatchScene', {
      dogs: [
        ...BARON_DOGS.map(b => ({ breed: b, front: DOG_FRONT[b] })),
        // Secret weapon — sent out last, hidden from the "dogs left" count, hits
        // twice as hard and Baron can soothe it twice.
        { breed: 'Chinese Crested', front: 'assets/images/chinese_crested/chinese_crested.png',
          secret: true, nerveMult: 2, soothes: 2, scale: 0.6 },   // small breed → smaller sprite
      ],
      secretLines: BARON_SECRET_LINES,
      trainer: true, trainerName: 'Baron Von Woofer', introLines: [],
      trainerSprite: 'assets/images/baron/baron_battle.png',
      bgm: 'baronBattle',
      scareMult: 0.75,   // his dogs scare less easily
      nerveMult: 1.3,    // your dogs lose nerve faster
      sootheRate: 0.5, soothePerDog: true,   // Baron soothes more often, once per dog
      onResolve: (result) => {
        this.scene.stop('CatchScene');
        this.scene.resume();
        this.cameras.main.fadeIn(200);
        if (result === 'won') {
          GameState.flags.beatVonWoofer = true;
          this._bossActive = false;
          this._baronDefeated();
        } else {
          this._runSeq([{ speaker: 'YVONNE', text: "I should regroup before facing him again." }]);
        }
      },
    });
  }

  _baronDefeated() {
    this._cutscene = true;
    this._runSeq([
      { speaker: 'BARON VON WOOFER', text: "...Impossible. My pedigree. My PORTFOLIO. Undone by a woman and her... feelings." },
      { speaker: 'BARON VON WOOFER', text: "Keep the Shepherd. Keep them ALL. This brand was becoming a liability anyway." },
      { speaker: '', text: "Baron Von Woofer sweeps out back through the front door, muttering something about 'rebranding.'" },
    ], () => {
      // Baron retreats out the front (downward, off the bottom edge).
      this.baron.play('baron-walk-d', true);
      this.tweens.add({
        targets: this.baron, y: MAP_H + 24, duration: 2000, ease: 'Linear',
        onComplete: () => { this.baron.destroy(); this.baron = null; this._rescueShepherd(); },
      });
    });
  }

  _rescueShepherd() {
    if (!GameState.flags.rescuedShepherd) {
      GameState.flags.rescuedShepherd = true;
      const name = GameState.shepherdName || 'German Shepherd';
      if (!GameState.party.some(d => d.breed === 'German Shepherd')) GameState.party.push({ breed: 'German Shepherd', name });
      if (!GameState.caught.includes('German Shepherd')) GameState.caught.push('German Shepherd');
    }
    this._runSeq([
      { speaker: '', text: "The Shepherd's kennel swings open." },
      { speaker: 'YVONNE', text: "Come along, little one, come along." },
      { speaker: '', text: "The German Shepherd rises, shakes once, and falls into step beside you — like she's been your dog all along." },
      { speaker: '', text: "German Shepherd joined your party!" },
    ], () => this._nameShepherd());
  }

  // Pokémon-style nickname prompt, reusing the shared NameDogScene overlay.
  _nameShepherd() {
    if (this.shepherd) { this.shepherd.destroy(); this.shepherd = null; }   // she's with you now
    this.scene.pause();
    this.scene.launch('NameDogScene', {
      breed: 'German Shepherd',
      frontPath: 'assets/images/shepherd/shepherd_front.png',
      onDone: (name) => {
        this.scene.resume();
        GameState.shepherdName = name;
        const d = GameState.party.find(p => p.breed === 'German Shepherd');
        if (d) d.name = name;
        // Straight into the homecoming finale.
        this.cameras.main.fadeOut(500);
        this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('HomeScene', { ending: true }));
      },
    });
  }

  _goExterior() {
    this._leaving = true;
    this.cameras.main.fadeOut(300);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('ShelterExteriorScene', { fromInterior: true }));
  }

  // ── collision + helpers ────────────────────────────────────────────────────
  _buildWalkGrid() {
    // Baked from the background art: '1' walkable, '0' blocked, indexed [row][col].
    this.WALK = IWALK.map(row => Array.from(row, ch => ch === '1'));
  }
  _tileWalkable(c, r) { return c >= 0 && r >= 0 && c < COLS && r < ROWS && this.WALK[r][c]; }
  _blocked(nx, ny) {
    const fy = ny + 10, hw = 6;
    if ([[nx - hw, fy], [nx + hw, fy], [nx, fy]].some(([x, y]) => !this._tileWalkable(Math.floor(x / TILE), Math.floor(y / TILE)))) return true;
    if (this._hitsGrunt(nx, ny)) return true;
    return this._hitsStatue(nx, ny);
  }
  // Block the pedestal base of each statue (foot point), with an overlap escape.
  _hitsStatue(nx, ny) {
    const fy = ny + 10, py = this.py + 10;
    for (const st of this.statues) {
      const inBox = (x, y) => Math.abs(x - st.x) < 28 && y > st.y - 34 && y < st.y;
      if (inBox(nx, fy) && !inBox(this.px, py)) return true;
    }
    return false;
  }
  // Solid grunts (and Baron): block the player's foot point against a box around
  // each. Skips when already overlapping so a pacing grunt can't trap the player.
  _hitsGrunt(nx, ny) {
    const fy = ny + 10;
    const solids = this.baron ? [...this.grunts, { x: this.baron.x, y: this.baron.y, img: this.baron }] : this.grunts;
    for (const g of solids) {
      if (!g.img) continue;
      if (Math.abs(nx - g.x) < 13 && Math.abs(fy - g.y) < 12 &&
          !(Math.abs(this.px - g.x) < 13 && Math.abs(this.py + 10 - g.y) < 12)) return true;
    }
    return false;
  }
  _dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
  _faceToward(x, y) {
    const dx = x - this.px, dy = y - this.py;
    this.facing = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    this.player.setFrame(IDLE_FRAME[this.facing]);
  }

  _runSeq(lines, onDone) {
    this.dlgActive = true;
    let i = 0;
    const next = () => {
      if (i >= lines.length) { this.dlg.hide(); this.dlgActive = false; onDone && onDone(); return; }
      const l = lines[i++];
      if (l.beat === 'fadehold') return this._fadeHoldBeat(l, next);
      this.dlg.show(l.speaker, l.text, next);
    };
    next();
  }

  // Fade the WHOLE screen to black, show a centered time-passing caption, fade
  // back in, then continue. The black overlay sits above the dialogue box too.
  _fadeHoldBeat(l, next) {
    if (!this._fadeRect)
      this._fadeRect = this.add.rectangle(0, 0, 480, 320, 0x000000, 1)
        .setOrigin(0, 0).setScrollFactor(0).setDepth(25);
    if (!this._beatCaption)
      this._beatCaption = this.add.text(240, 160, '', {
        fontFamily: '"Press Start 2P", monospace', fontSize: '10px', color: '#ffffff',
        align: 'center', wordWrap: { width: 400 }, lineSpacing: 10, padding: { top: 3 },
      }).setOrigin(0.5).setScrollFactor(0).setDepth(26).setVisible(false);

    this._fadeRect.setAlpha(0).setVisible(true);
    this.dlg.hide();
    this._beatLock = true;   // ignore input until the fade-in finishes
    this.tweens.add({
      targets: this._fadeRect, alpha: 1, duration: 500, ease: 'Linear',
      onComplete: () => {
        this._beatCaption.setText(l.text).setAlpha(0).setVisible(true);
        this.tweens.add({ targets: this._beatCaption, alpha: 1, duration: 300 });
        this.time.delayedCall((l.hold || 3000) + 300, () => {
          this.tweens.add({ targets: this._beatCaption, alpha: 0, duration: 300,
            onComplete: () => this._beatCaption.setVisible(false) });
          this.tweens.add({
            targets: this._fadeRect, alpha: 0, duration: 500, ease: 'Linear', delay: 350,
            onComplete: () => { this._fadeRect.setVisible(false); this._beatLock = false; next(); },
          });
        });
      },
    });
  }

  devTeleport(gx, gy) {
    const cam = this.cameras.main;
    this.px = Phaser.Math.Clamp(cam.scrollX + gx, 0, MAP_W);
    this.py = Phaser.Math.Clamp(cam.scrollY + gy, 0, MAP_H);
    this.player.setPosition(this.px, this.py);
  }
}
