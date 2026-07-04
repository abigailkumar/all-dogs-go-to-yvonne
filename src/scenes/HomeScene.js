import Phaser from 'phaser';
import DialogueBox from '../ui/DialogueBox.js';
import { attachMenu } from '../ui/menu.js';
import { GRID_W, GRID_H, CELL, WALK } from '../data/homeCollision.js';
import { GameState } from '../gameState.js';
import { SPRITE_KEY, SPRITE_SCALE, IDLE_FRAME, loadYvonne, createYvonneAnims } from '../player.js';
import { loadBgm, playBgm } from '../audio/bgm.js';
import { loadSfx, playSfx } from '../audio/sfx.js';

// ─── Layout constants ──────────────────────────────────────────────────────
const ABIGAIL_POS  = { x: 192, y: 167 };   // seated on the left couch
const PLAYER_START = { x: 280, y: 100 };   // top floor band, near the window
const SPEED        = 90;   // walk px/sec
const RUN_SPEED    = 165;  // run px/sec (hold B)
const REACH        = 40;   // interaction distance in px

// Welcome-mat exit → Neighborhood. Stepping into this zone leaves the house.
const EXIT_ZONE   = { x0: 145, x1: 180, y0: 262 };
const MAT_SPAWN   = { x: 162, y: 272 };    // spawn here when returning home

// Yvonne sprite config (key, size, scale, idle frames, animations) is shared
// across every scene — see player.js. HomeScene must not redefine it, or the
// first-loaded frame size would win and slice the sheet wrong everywhere.

// Abigail (seated NPC) — walk sheet, 4 cols x 4 rows, 40x40 cells (display size).
const AB_KEY = 'abigail';
const AB_FW = 40, AB_FH = 40;
const AB_SEATED_FRAME = 15;   // last frame of walk-right reads as "sitting"
const AB_SCALE = 1;

// Walkability grid lookup: is the game-coord point on a walkable floor cell?
function cellWalkable(x, y) {
  const gx = Math.floor(x / CELL);
  const gy = Math.floor(y / CELL);
  if (gx < 0 || gy < 0 || gx >= GRID_W || gy >= GRID_H) return false;
  return WALK[gy][gx] === '1';
}

// ─── Opening dialogue ──────────────────────────────────────────────────────
const OPENING = [
  { speaker: 'ABIGAIL', text: 'BAOBEI!! Sit down. I gotta tell you something.' },
  { speaker: 'ABIGAIL', text: "So, I've been thinking... About us. About this house. About the future." },
  { speaker: 'YVONNE',  text: 'Uh oh. What did you do?' },
  { speaker: 'ABIGAIL', text: "No no, nothing, I promise. I've just come to a conclusion..." },
  { speaker: 'ABIGAIL', text: '...' },
  { speaker: 'ABIGAIL', text: '......' },
  { speaker: 'YVONNE',  text: 'Are you gonna tell me?' },
  { speaker: 'ABIGAIL', text: 'Oh. Yes!' },
  { speaker: 'ABIGAIL', text: 'Do you love me?' },
  { speaker: 'YVONNE',  text: 'Yes, of course I love you! What is your conclusion?' },
  { speaker: 'ABIGAIL', text: 'I love you too! And my conclusion is... that...' },
  { speaker: 'ABIGAIL', text: 'We need a dog!' },
  { speaker: 'ABIGAIL', text: "Not just any dog, though. That's the thing. It has to be THE dog. The one. The right one." },
  { speaker: 'YVONNE',  text: 'What kind of dog?' },
  { speaker: 'ABIGAIL', text: "I can't tell you that." },
  { speaker: 'YVONNE',  text: '...Why not.' },
  { speaker: 'ABIGAIL', text: "Because if I tell you, it becomes a transaction. You go, you get the dog, you come back. Fine. But that's not what I'm asking for." },
  { speaker: 'ABIGAIL', text: "I'm asking you to FIND the dog. To feel it. To know in your bones that THIS is our dog, and bring it home." },
  { speaker: 'YVONNE',  text: 'Babeee. I\'m going to need more information than "feel it."' },
  { speaker: 'ABIGAIL', text: "Okay. Clues. I'll give you clues." },
  { speaker: 'ABIGAIL', text: "It's a dog." },
  { speaker: 'ABIGAIL', text: 'It has four legs.' },
  { speaker: 'YVONNE',  text: 'Those are not clues.' },
  { speaker: 'ABIGAIL', text: 'It is noble. It is loyal. It has a strong moral compass for a dog.' },
  { speaker: 'ABIGAIL', text: 'You will look at this dog and you will think: yes. That is the dog for Abigail.' },
  { speaker: 'YVONNE',  text: 'Do you at least have a breed in mind?' },
  { speaker: 'ABIGAIL', text: 'Nope.' },
  { speaker: 'YVONNE',  text: 'Really?' },
  { speaker: 'ABIGAIL', text: 'Yep.' },
  { speaker: 'YVONNE',  text: 'So if I bring home a poodle?' },
  { speaker: 'ABIGAIL', text: 'NO!' },
  { speaker: 'ABIGAIL', text: 'Err, I mean, yeahhhh maybe, if it feels right.' },
  { speaker: 'YVONNE',  text: 'Mhmm.' },
  { speaker: 'ABIGAIL', text: 'Pleaaaseee.' },
  { speaker: 'YVONNE',  text: "Okay okay, I'll go find a little doggo. Just for you. Because I love you." },
  { speaker: 'ABIGAIL', text: "I promise I will take care of it and train it and feed it and run with it and groom it and give it little snacks and I'll even let you play with it!" },
  { speaker: 'YVONNE',  text: '"Even?" It\'s going to be OUR dog.' },
  { speaker: 'ABIGAIL', text: "Yes yes yes, of course, it will be OUR dog. I just mean I can do all the hard work and you can reap the benefits of having the best dog in the world." },
  { speaker: 'YVONNE',  text: 'Deal.' },
  { speaker: 'ABIGAIL', text: "Thank youuu, babe, you're the best." },
];

// ─── Examine text for home objects ────────────────────────────────────────
const EXAMINE = {
  AN: [
    { speaker: '', text: "AN sits on the couch with the quiet dignity of someone who has seen a lot.\nAN does not judge. AN has never judged.\nYou find this comforting." },
  ],
  AN_ALIVE: [
    { speaker: '',        text: "AN stares at you and blinks." },
    { speaker: 'AN',      text: "Hey mom!" },
    { speaker: 'ABIGAIL', text: "..." },
    { speaker: 'YVONNE',  text: "..." },
    { speaker: 'AN',      text: "Hellooo?" },
    { speaker: 'YVONNE',  text: "Oh my gosh. It worked?" },
    { speaker: 'ABIGAIL', text: "It worked? What do you mean it WORKED? WHAT DID YOU DO?" },
    { speaker: 'YVONNE',  text: "THE FOUNTAIN!" },
    { speaker: 'ABIGAIL', text: "WHAT!?" },
    { speaker: 'AN',      text: "Thank you both for taking me on your adventures all over the world. You two are the best moms!" },
  ],
  CHEMEX: [
    { speaker: 'YVONNE', text: "Ahh, my Chemex. Abigail says I handle this with the care most people reserve for heirlooms.\nBut I know she secretly thinks that's cute. She'll never admit it out loud though." },
  ],
  WINDOW: [
    { speaker: 'YVONNE', text: "Those kids are on Bob's lawn again... His wife really doesn't like that." },
  ],
  OLIVIA: [
    { speaker: 'YVONNE', text: "My hero! Is it weird to have this in the house? No. It's not." },
  ],
  BOOKSHELF: [
    { speaker: '', text: "R.F. Kuang's new book sits on the shelf, waiting to be picked up." },
  ],
  STOVE: [
    { speaker: 'YVONNE', text: "I do love to cook, but I won't find Abigail's dog here. Or at least I wouldn't expect to... *Your left eye twitches for a moment.*" },
  ],
  PLANTS: [
    { speaker: 'YVONNE', text: "Hay muchísimas Plantalones." },
  ],
};

// Random Abigail chit-chat when Yvonne talks to her before the Shepherd's home.
// Cycle through all before repeating; reshuffle once the list is exhausted.
const ABIGAIL_CHATS = [
  [ // 1
    { speaker: 'ABIGAIL', text: "Remember when we got blacklisted from a country?" },
    { speaker: 'YVONNE',  text: "That was wild. Their loss, though." },
  ],
  [ // 2
    { speaker: 'ABIGAIL', text: "Do you think dogs know that they're cute?" },
    { speaker: 'YVONNE',  text: "I feel like the ugly ones THINK they're cute. The actually cute ones just use the attention to get away with things." },
  ],
  [ // 3
    { speaker: 'YVONNE',  text: "Psst!" },
    { speaker: 'ABIGAIL', text: "Psssst!" },
    { speaker: 'YVONNE',  text: "I love you." },
    { speaker: 'ABIGAIL', text: "I love you too, babe!" },
    { speaker: 'YVONNE',  text: "I love you... a lotta bit." },
    { speaker: 'ABIGAIL', text: "I love you A LOTTA LOTTA BIT." },
  ],
  [ // 4
    { speaker: 'YVONNE',  text: "Would you love me if I was a worm?" },
    { speaker: 'ABIGAIL', text: "I– ...Yes, of course I would." },
    { speaker: 'YVONNE',  text: "Hmm. Correct answer." },
    { speaker: '',        text: "You do a little wiggle." },
  ],
  [ // 5
    { speaker: 'ABIGAIL', text: "Should we go to the store today?" },
    { speaker: 'YVONNE',  text: "Only if we're getting chippies." },
    { speaker: 'ABIGAIL', text: "And Oreos?" },
    { speaker: 'YVONNE',  text: "Down." },
  ],
  [ // 6
    { speaker: 'ABIGAIL', text: "Remember when I asked you to bring us home a dog?" },
    { speaker: 'YVONNE',  text: "You mean like 2 minutes ago?" },
    { speaker: 'ABIGAIL', text: "Yeah." },
    { speaker: 'YVONNE',  text: "I remember." },
    { speaker: 'ABIGAIL', text: "So... whatcha doing here?" },
  ],
  [ // 7
    { speaker: 'ABIGAIL', text: "Cut my life into pieces..." },
    { speaker: 'YVONNE',  text: "This is my last resort!" },
    { speaker: 'ABIGAIL', text: "SUFFOCATION!" },
    { speaker: 'YVONNE',  text: "NO BREATHING!" },
    { speaker: 'YVONNE',  text: "I forget the next part." },
    { speaker: 'ABIGAIL', text: "Guitar riff?" },
    { speaker: 'YVONNE',  text: "Bahnanananana nyu nyu nyu nananana." },
  ],
  [ // 8
    { speaker: 'ABIGAIL', text: "Did you drink any water today?" },
    { speaker: '',        text: "You look around the room like you heard a ghost." },
  ],
  [ // 9
    { speaker: 'YVONNE',  text: "I had the craziest dream last night." },
    { speaker: 'ABIGAIL', text: "What happened?" },
    { speaker: 'YVONNE',  text: "I don't remember." },
    { speaker: 'ABIGAIL', text: "Oh." },
    { speaker: 'YVONNE',  text: "Yeah..." },
    { speaker: 'YVONNE',  text: "Well, there was like this massive pirate ship that we were on, but we were the only ones on it. It had brown wood paneling and black sails, but the main sail had a 4.5 foot rip in it. I knew it was 4.5 feet because you measured it by basing it off the length of your pirate sword. Anyways, we were out at sea and you were trying to convince me that sharks could live on our ship as pets if we just flooded the bottom deck, so they could swim around in the ship. I kept trying to tell you that that would sink the ship, but you kept insisting it would work. You made a huge hole in the bottom of the ship and the bottom deck started filling with water. Eventually sharks started swimming into the ship and you were so excited you jumped in the water to go play with them and I was like screaming after you to come back. You somehow patched the hole in the bottom so that the water stopped filling and we just had like 5 or 6 sharks hanging out down there. You convinced me they were friendly so I got in and taught them how to play fetch with like the leg bone of a deer. One of them was definitely a lemon shark, 'cause it was your favorite. You named it 'Jaguar.' So we just sailed around as pirates with these little sharks in our ship basement." },
    { speaker: 'ABIGAIL', text: "That was actually a lot of details... I think this means we need to get some pet sharks, though." },
    { speaker: 'YVONNE',  text: "Let's stick to dogs for now." },
  ],
  [ // 10
    { speaker: 'YVONNE',  text: "What do you think of the name 'Nayeli' if we have a girl?" },
    { speaker: 'ABIGAIL', text: "Hmm, I think I like it... Yeah... It's growing on me." },
    { speaker: 'YVONNE',  text: "Okay, I'll put that on the birth certificate." },
    { speaker: 'ABIGAIL', text: "I think... I think we need to have the baby first." },
    { speaker: 'YVONNE',  text: "You can never be too prepared for kids!" },
    { speaker: 'ABIGAIL', text: "No, but like I don't think you can get a birth certificate without the physical baby." },
    { speaker: 'YVONNE',  text: "Prove it." },
    { speaker: 'ABIGAIL', text: "I... you know, why don't you just try." },
  ],
];
let _abiQueue = [];
function _shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function nextAbiChat() {
  if (!_abiQueue.length) _abiQueue = _shuffle([...ABIGAIL_CHATS.keys()]);   // reshuffle a fresh full cycle
  return ABIGAIL_CHATS[_abiQueue.pop()];
}

export default class HomeScene extends Phaser.Scene {
  constructor() {
    super({ key: 'HomeScene' });
  }

  preload() {
    this.load.image('house-interior', 'assets/images/house-interior.png');
    if (!this.textures.exists('shep_tl')) this.load.image('shep_tl', 'assets/images/shepherd/shepherd_tail_L.png');
    if (!this.textures.exists('shep_tr')) this.load.image('shep_tr', 'assets/images/shepherd/shepherd_tail_R.png');
    if (!this.textures.exists('ridge_home')) this.load.image('ridge_home', 'assets/images/rhodesian/rhodesian_idle_L.png');
    loadBgm(this);
    loadSfx(this);
    loadYvonne(this);
    this.load.spritesheet(AB_KEY, 'assets/images/abigail.png', {
      frameWidth: AB_FW, frameHeight: AB_FH,
    });
  }

  _createAnims() {
    createYvonneAnims(this);
  }

  create(data = {}) {
    this._skipIntro = !!data.skipIntro;
    this._fromNeighborhood = !!data.fromNeighborhood;
    this._ending = !!data.ending;   // homecoming finale

    // ── Background ───────────────────────────────────────────────────────────
    this.add.image(240, 160, 'house-interior').setDisplaySize(480, 320);
    playBgm(this, 'home');   // intro, free-roam, and the homecoming ending all use this
    if (this._fromNeighborhood) playSfx(this, 'sceneChange');   // room change back home (not the opening/ending)

    // ── Abigail NPC (seated on the couch) ────────────────────────────────────
    this.abigail = this.add
      .sprite(ABIGAIL_POS.x, ABIGAIL_POS.y, AB_KEY, AB_SEATED_FRAME)
      .setOrigin(0.5, 0.8)
      .setScale(AB_SCALE)
      .setDepth(2);

    // ── Examine hotspots (triggered by proximity) ───────────────────────────
    // Approximate object centres — easy to nudge after a visual check.
    this.hotspots = [
      { key: 'AN',        x: 278, y: 183, r: 30 },  // dino on the right couch
      { key: 'CHEMEX',    x: 111, y: 153, r: 30 },  // coffee maker on left counter
      { key: 'WINDOW',    x: 280, y: 93,  r: 30 },  // window
      { key: 'OLIVIA',    x: 326, y: 131, r: 30 },  // Olivia Benson cutout
      { key: 'BOOKSHELF', x: 378, y: 160, r: 30 },  // bookshelf
      { key: 'STOVE',     x: 147, y: 96,  r: 30 },  // stove
      { key: 'PLANTS',    x: 105, y: 238, r: 30 },  // plants
    ];

    // ── Player ───────────────────────────────────────────────────────────────
    this._createAnims();
    const fromHood = !!this._fromNeighborhood;
    this.px = fromHood ? MAT_SPAWN.x : PLAYER_START.x;
    this.py = fromHood ? MAT_SPAWN.y : PLAYER_START.y;
    this.facing = fromHood ? 'up' : 'down';
    // Don't immediately re-trigger the exit when spawning on the mat.
    this._exitArmed = !fromHood;
    this._leaving = false;
    this.cameras.main.fadeIn(300);
    this.player = this.add
      .sprite(this.px, this.py, SPRITE_KEY, IDLE_FRAME[this.facing])
      .setOrigin(0.5, 0.8)        // anchor near the feet
      .setScale(SPRITE_SCALE)
      .setDepth(2);

    // Ending: Yvonne stands just inside the door facing Abigail; the Shepherd
    // waits off behind her until the reveal beat slides her in.
    if (this._ending) {
      this.px = 221; this.py = 208; this.facing = 'up';
      this.player.setPosition(this.px, this.py).setFrame(IDLE_FRAME.up);
      this._exitArmed = false;
      if (!this.anims.exists('ab-walk-r'))
        this.anims.create({ key: 'ab-walk-r', frames: this.anims.generateFrameNumbers(AB_KEY, { start: 12, end: 15 }), frameRate: 8, repeat: -1 });
      if (!this.anims.exists('shep-wag'))
        this.anims.create({ key: 'shep-wag', frames: [{ key: 'shep_tl' }, { key: 'shep_tr' }], frameRate: 3, repeat: -1 });
      this.shep = this.add.sprite(0, 0, 'shep_tl').setOrigin(0.5, 0.85).setDepth(3).setVisible(false);
      this.ridge = this.add.image(0, 0, 'ridge_home').setOrigin(0.5, 0.85).setDepth(3).setVisible(false);
    }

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
        // Walkable floor (green)
        this.debugGfx.fillStyle(0x00ff00, 0.3);
        for (let gy = 0; gy < GRID_H; gy++) {
          for (let gx = 0; gx < GRID_W; gx++) {
            if (WALK[gy][gx] === '1') {
              this.debugGfx.fillRect(gx * CELL, gy * CELL, CELL, CELL);
            }
          }
        }
        // Interaction hotspots (yellow) — trigger zone + center dot
        for (const hs of this.hotspots) {
          const rr = hs.r ?? REACH;
          this.debugGfx.fillStyle(0xffff00, 0.22);
          this.debugGfx.fillCircle(hs.x, hs.y, rr);
          this.debugGfx.lineStyle(1, 0xffff00, 0.9);
          this.debugGfx.strokeCircle(hs.x, hs.y, rr);
          this.debugGfx.fillStyle(0xffff00, 1);
          this.debugGfx.fillCircle(hs.x, hs.y, 3);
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
    this.keyB = this.input.keyboard.addKey('B'); // hold to run
    this.input.keyboard.on('keydown-SPACE', () => this._interact());
    this.input.keyboard.on('keydown-Z',     () => this._interact());
    this.input.keyboard.on('keydown-ENTER', () => this._interact());

    // ── Dialogue box ─────────────────────────────────────────────────────────
    this.dlg = new DialogueBox(this);
    if (!this._ending) attachMenu(this);
    this.dlgActive = false;
    this.openingDone = false;

    if (this._ending) {
      this.openingDone = true;
      this.time.delayedCall(700, () => this._runEnding());
    } else if (this._skipIntro || GameState.flags.introDone) {
      // Dev skip (or returning after intro already played)
      this.openingDone = true;
      GameState.flags.introDone = true;
    } else {
      // Opening: Abigail's first line → Yvonne walks over and "sits" → rest of the talk.
      const [first, ...rest] = OPENING;
      const finishIntro = () => { this.openingDone = true; GameState.flags.introDone = true; };
      this.time.delayedCall(700, () =>
        this._runSeq([first], () =>
          this._introWalk(() => this._runSeq(rest, finishIntro))
        )
      );
    }

    // Tell the loader the scene is built so the loading screen can fade out.
    window.dispatchEvent(new Event('game-scene-ready'));
  }

  // Dev tool: instantly move the player to a game-coord point.
  devTeleport(gx, gy) {
    this.px = Phaser.Math.Clamp(gx, 0, 480);
    this.py = Phaser.Math.Clamp(gy, 0, 320);
    this.player.setPosition(this.px, this.py);
  }

  update(_, delta) {
    if (this._introWalking) return;   // scripted walk drives the sprite + anim itself
    if (this._ending || this.dlgActive) {
      this.player.anims.stop();
      return;
    }

    const dt = delta / 1000;
    const running = this.keyB.isDown;
    const spd = running ? RUN_SPEED : SPEED;
    let vx = 0, vy = 0;

    if (this.cursors.left.isDown  || this.wasd.left.isDown)  vx = -spd;
    if (this.cursors.right.isDown || this.wasd.right.isDown) vx =  spd;
    if (this.cursors.up.isDown    || this.wasd.up.isDown)    vy = -spd;
    if (this.cursors.down.isDown  || this.wasd.down.isDown)  vy =  spd;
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

    // ── Animation ────────────────────────────────────────────────────────────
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

    // ── Front-door exit → Neighborhood ───────────────────────────────────────
    const inExit = this.px >= EXIT_ZONE.x0 && this.px <= EXIT_ZONE.x1 && this.py >= EXIT_ZONE.y0;
    if (!inExit) this._exitArmed = true;
    else if (this._exitArmed && !this._leaving && this.openingDone) this._goNeighborhood();
  }

  _goNeighborhood() {
    this._leaving = true;
    this.cameras.main.fadeOut(300);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start('NeighborhoodScene', { fromWest: false });
    });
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
  // Turn Yvonne to face a point so she isn't facing away when a dialogue starts.
  _faceToward(x, y) {
    const dx = x - this.px, dy = y - this.py;
    this.facing = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    this.player.setFrame(IDLE_FRAME[this.facing]);
  }

  _interact() {
    if (this._beatLock || this._lock) return;                 // locked during fade beat / scripted move
    if (this._ending) { if (this.dlgActive) this.dlg.advance(); return; }
    // Forward to dialogue box if active
    if (this.dlgActive) { this.dlg.advance(); return; }
    if (!this.openingDone) return;

    // Abigail — random chit-chat (cycles through all before repeating)
    if (this._dist(this.px, this.py, ABIGAIL_POS.x, ABIGAIL_POS.y) < REACH) {
      this._faceToward(ABIGAIL_POS.x, ABIGAIL_POS.y);
      this._runSeq(nextAbiChat(), () => {});
      return;
    }

    // Hotspots
    for (const hs of this.hotspots) {
      if (this._dist(this.px, this.py, hs.x, hs.y) < (hs.r ?? REACH)) {
        // Face Yvonne appropriately for certain hotspots.
        if (hs.key === 'WINDOW') { this.facing = 'up'; this.player.setFrame(IDLE_FRAME.up); }
        else if (hs.key === 'AN') { this.facing = 'right'; this.player.setFrame(IDLE_FRAME.right); }
        else if (hs.key === 'BOOKSHELF' || hs.key === 'OLIVIA') {
          // Face right only when clearly to its left; otherwise (under it) face up.
          const dir = (hs.x - this.px) > (this.py - hs.y) + 10 ? 'right' : 'up';
          this.facing = dir; this.player.setFrame(IDLE_FRAME[dir]);
        }
        // AN comes to life once wished for at the fountain (until the Shepherd's home).
        const key = (hs.key === 'AN' && GameState.flags.anAlive && !GameState.flags.rescuedShepherd) ? 'AN_ALIVE' : hs.key;
        this._runSeq(EXAMINE[key], () => {});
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

  // Scripted intro walk: Yvonne moves to the couch in straight segments (down,
  // then left — never diagonal) and ends on walk-right frame 15 to "sit."
  _introWalk(done) {
    this._introWalking = true;
    const S = 16;   // one step
    // Staircase to the couch: down 2, left 2, down (rest), left (rest). Each
    // segment moves on a single axis, so she never walks diagonally.
    const path = [
      [280, 100 + 2 * S, 'down'],   // down 2 → (280,132)
      [280 - 2 * S, 132, 'left'],   // left 2 → (248,132)
      [248, 199, 'down'],           // down to final Y
      [193, 199, 'left'],           // left to final X
    ];
    let i = 0;
    const stepTo = () => {
      if (i >= path.length) {
        this.player.anims.stop();
        this.player.setFrame(15);   // 4th frame of walk-right → seated, facing right
        this.facing = 'right';
        this.px = 193; this.py = 199;
        this._introWalking = false;
        return done();
      }
      const [tx, ty, dir] = path[i++];
      this.facing = dir; this.player.play('walk-' + dir, true);
      const dist = Math.hypot(tx - this.player.x, ty - this.player.y);
      this.tweens.add({ targets: this.player, x: tx, y: ty, duration: Math.max(100, dist / SPEED * 1000), ease: 'Linear', onComplete: stepTo });
    };
    stepTo();
  }

  // ─── Homecoming finale ─────────────────────────────────────────────────────
  _runEnding() {
    const shep = GameState.shepherdName || 'the German Shepherd';
    const ridge = GameState.ridgebackName || 'your Ridgeback';
    this._play([
      { speaker: '', text: "You enter your home. It smells like a mix of coffee and the $10 candle you both justified buying as a reward for going to the grocery store." },
      { action: (next) => this._walkAbigail(next) },
      { speaker: 'ABIGAIL', text: "You've been gone all day. I was starting to think you'd joined a cult." },
      { speaker: 'YVONNE', text: "Funny story. I basically DISMANTLED one." },
      { action: (next) => this._revealDogs(next) },
      { speaker: '', text: `${shep} pads in from behind you, sits, and looks up at Abigail — head tilted to the side, tongue hanging out.` },
      { speaker: 'ABIGAIL', text: "...Babe. Whose dog is that." },
      { speaker: 'YVONNE', text: "Ours. If you want her." },
      { speaker: '', text: "Abigail is already on the floor. The question was rhetorical." },
      { speaker: 'ABIGAIL', text: "She's perfect. Where did you even find her?" },
      { speaker: 'YVONNE', text: "Long story — but I'll give you each and every detail!" },
      { beat: '1 hour later...' },
      { speaker: 'YVONNE', text: "...and then I kicked him!" },
      { speaker: 'ABIGAIL', text: "AHAHA, WHAT! NO WAY!" },
      { speaker: 'YVONNE', text: "Okay, I might be exaggerating, but that's definitely the last we'll ever see of Barren Van Waffle or whatever his name is." },
      { speaker: 'ABIGAIL', text: `That's incredible, babe. You're incredible. Thank you so much for bringing ${shep} home. And yes, of course ${ridge} is staying with us too, so our future kids will be furries, just like me.` },
      { speaker: 'YVONNE', text: "Abigail, I don't think that means what you think it does!" },
      { speaker: '', text: "Abigail blinks slowly at you twice." },
      { speaker: 'YVONNE', text: "...To anyone else playing this game, she doesn't mean it like THAT!" },
      { speaker: '', text: `${shep} flops over. Abigail follows. You stand in the doorway of the life you built — coffee, candle, two dogs, one wife. Not bad for a Tuesday.` },
      { action: (next) => {   // roll into the finale/credits
        this.cameras.main.fadeOut(700);
        this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('CreditsScene'));
      } },
    ]);
  }

  _play(steps) {
    let i = 0;
    const step = () => {
      if (i >= steps.length) { this.dlg.hide(); this.dlgActive = false; return; }
      const s = steps[i++];
      if (s.action) return s.action(step);
      if (s.beat) { this.dlg.hide(); return this._fadeHoldBeat(s.beat, step); }
      this.dlgActive = true;
      this.dlg.show(s.speaker, s.text, step);
    };
    step();
  }

  // Abigail gets up from the couch and walks over to face Yvonne.
  _walkAbigail(next) {
    this._lock = true;
    this.abigail.play('ab-walk-r', true);
    this.tweens.add({
      targets: this.abigail, x: 221, duration: 520, ease: 'Linear',
      onComplete: () => { this.abigail.anims.stop(); this.abigail.setFrame(0); this._lock = false; next(); },  // frame 0 = facing down
    });
  }

  // Dogs simply appear in place — Shepherd to Abigail's right (tail wagging),
  // Ridgeback to Yvonne's right.
  _revealDogs(next) {
    this.shep.setVisible(true).setPosition(this.abigail.x + 26, this.abigail.y).play('shep-wag', true);
    this.ridge.setVisible(true).setPosition(this.px + 26, this.py).setScale(1);
    next();
  }

  // Fade the whole screen to black, show a centered caption, fade back in. Input
  // is locked until the fade-in finishes (mirrors the Baron conversation beat).
  _fadeHoldBeat(text, next) {
    if (!this._fadeRect)
      this._fadeRect = this.add.rectangle(0, 0, 480, 320, 0x000000, 1).setOrigin(0, 0).setScrollFactor(0).setDepth(25);
    if (!this._beatCaption)
      this._beatCaption = this.add.text(240, 160, '', {
        fontFamily: '"Press Start 2P", monospace', fontSize: '10px', color: '#ffffff',
        align: 'center', wordWrap: { width: 400 }, lineSpacing: 10, padding: { top: 3 },
      }).setOrigin(0.5).setScrollFactor(0).setDepth(26).setVisible(false);
    this._fadeRect.setAlpha(0).setVisible(true);
    this.dlg.hide();
    this._beatLock = true;
    this.tweens.add({
      targets: this._fadeRect, alpha: 1, duration: 500, ease: 'Linear',
      onComplete: () => {
        this._beatCaption.setText(text).setAlpha(0).setVisible(true);
        this.tweens.add({ targets: this._beatCaption, alpha: 1, duration: 300 });
        this.time.delayedCall(3300, () => {
          this.tweens.add({ targets: this._beatCaption, alpha: 0, duration: 300, onComplete: () => this._beatCaption.setVisible(false) });
          this.tweens.add({
            targets: this._fadeRect, alpha: 0, duration: 500, ease: 'Linear', delay: 350,
            onComplete: () => { this._fadeRect.setVisible(false); this._beatLock = false; next(); },
          });
        });
      },
    });
  }
}
