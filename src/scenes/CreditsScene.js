import Phaser from 'phaser';
import DialogueBox from '../ui/DialogueBox.js';
import { GameState } from '../gameState.js';
import { SPRITE_KEY, loadYvonne, createYvonneAnims } from '../player.js';
import { loadBgm, playBgm } from '../audio/bgm.js';

// Post-game finale: a spotlight parade of the cast with epilogue text, then a
// personal birthday message. Launched by HomeScene once the homecoming ends.
const W = 480, H = 320;
const FONT = '"Press Start 2P", monospace';
const CX = 240, CY = 160;   // spotlight centre
const STAGE_Y = 150;        // where walk-ins stop
const TOP = -28, BOTTOM = 360;

export default class CreditsScene extends Phaser.Scene {
  constructor() { super({ key: 'CreditsScene' }); }

  preload() {
    loadBgm(this);
    loadYvonne(this);
    if (!this.textures.exists('abigail')) this.load.spritesheet('abigail', 'assets/images/abigail.png', { frameWidth: 40, frameHeight: 40 });
    if (!this.textures.exists('mrs_idle_D')) this.load.image('mrs_idle_D', 'assets/images/mrs/mrs_idle_D.png');
    if (!this.textures.exists('baron_walk_D')) this.load.spritesheet('baron_walk_D', 'assets/images/baron/baron_walk_D.png', { frameWidth: 40, frameHeight: 40, spacing: 8 });
    for (let n = 1; n <= 4; n++) {
      const k = `grunt${n}_walk_D`;
      if (!this.textures.exists(k)) this.load.spritesheet(k, `assets/images/grunt_${n}/grunt${n}_walk_D.png`, { frameWidth: 40, frameHeight: 40, spacing: 8 });
      const ik = `grunt${n}_idle_D`;
      if (!this.textures.exists(ik)) this.load.image(ik, `assets/images/grunt_${n}/grunt${n}_idle_D.png`);
    }
  }

  create() {
    this.cameras.main.setBackgroundColor('#000000');
    createYvonneAnims(this);
    const mkD = (sheet, key) => { if (!this.anims.exists(key)) this.anims.create({ key, frames: this.anims.generateFrameNumbers(sheet, { start: 0, end: 3 }), frameRate: 8, repeat: -1 }); };
    mkD('baron_walk_D', 'baron-walk-d');
    for (let n = 1; n <= 4; n++) mkD(`grunt${n}_walk_D`, `grunt${n}-walk-d`);
    mkD('abigail', 'ab-walk-d');   // row 0 of the abigail sheet = facing down

    // Spotlight pool (concentric ellipses over black → warm, stepped/pixel glow).
    this.spot = this.add.graphics().setDepth(1).setAlpha(0);
    [[320, 0x241f16], [230, 0x3d3626], [150, 0x5f5638], [92, 0x87794c]].forEach(([r, c]) => {
      this.spot.fillStyle(c, 0.6); this.spot.fillEllipse(CX, CY, r, r * 0.9);
    });

    this.dlg = new DialogueBox(this);
    this.dlgActive = false;
    ['keydown-SPACE', 'keydown-Z', 'keydown-ENTER'].forEach(k =>
      this.input.keyboard.on(k, () => { if (this.dlgActive) this.dlg.advance(); }));
    this.input.on('pointerdown', () => { if (this.dlgActive) this.dlg.advance(); });

    this.cameras.main.fadeIn(600);
    window.dispatchEvent(new Event('game-scene-ready'));

    this._runFinale();
  }

  // ── choreography helpers ────────────────────────────────────────────────
  _char(tex, anim, x, scale = 1) {
    const s = this.add.sprite(x, TOP, tex).setOrigin(0.5, 0.9).setDepth(3).setScale(scale);
    s._danim = anim;
    if (anim && this.anims.exists(anim)) s.play(anim);
    return s;
  }
  _walkTo(s, x, y, done) {
    const dist = Math.hypot(x - s.x, y - s.y);
    this.tweens.add({
      targets: s, x, y, duration: Math.max(300, dist / 70 * 1000), ease: 'Linear',
      onComplete: () => { if (s.anims) s.anims.stop(); done && done(); },
    });
  }
  // Freeze an arrived sprite in a standing pose: prefer an idle texture, else a
  // frame index; otherwise just stop the walk anim.
  _idlePose(s, d) {
    if (s.anims) s.anims.stop();
    if (d.idle == null) return;
    if (typeof d.idle === 'string' && this.textures.exists(d.idle)) s.setTexture(d.idle);
    else if (typeof d.idle === 'number') s.setFrame(d.idle);
  }
  // Spawn a group above the screen and walk them down to their marks. Each sprite
  // spawns pre-offset by its row so the formation's vertical spacing is preserved
  // the whole way down (no overlap); all travel the same distance → arrive together.
  _walkIn(defs, done) {
    const maxY = Math.max(...defs.map(d => d.y ?? STAGE_Y));
    const made = defs.map((d, i) => {
      const s = this._char(d.tex, d.anim, d.x, d.scale || 1);
      s.setPosition(d.x, TOP - (maxY - (d.y ?? STAGE_Y)));
      return s;
    });
    let n = made.length;
    made.forEach((s, i) => this._walkTo(s, defs[i].x, defs[i].y ?? STAGE_Y, () => {
      this._idlePose(s, defs[i]);
      if (--n === 0) done(made);
    }));
  }
  // Walk a group off the bottom at constant SPEED (not fixed duration) so rows at
  // different heights keep their spacing instead of converging.
  _walkOff(sprites, done) {
    this.dlg.hide(); this.dlgActive = false;   // clear the box so exiting characters aren't hidden behind it
    let n = sprites.length;
    sprites.forEach(s => {
      if (s._danim && this.anims.exists(s._danim)) s.play(s._danim);
      const dur = Math.max(300, (BOTTOM - s.y) / 70 * 1000);
      this.tweens.add({ targets: s, y: BOTTOM, duration: dur, ease: 'Linear', onComplete: () => { s.destroy(); if (--n === 0) done && done(); } });
    });
  }
  _fadeSprite(s, to, done) {
    this.tweens.add({ targets: s, alpha: to, duration: 600, onComplete: done });
  }

  // ── step runner ─────────────────────────────────────────────────────────
  _play(steps, i = 0) {
    if (i >= steps.length) return;
    const s = steps[i];
    const next = () => this._play(steps, i + 1);
    if (s.do) return s.do(next);
    this.dlgActive = true;
    this.dlg.show(s.speaker, s.text, () => { this.dlgActive = false; next(); });
  }

  _runFinale() {
    const g = (text) => ({ speaker: '', text });          // grey narration
    const line = (speaker, text) => ({ speaker, text });
    const act = (fn) => ({ do: fn });
    const wait = (ms) => act((n) => this.time.delayedCall(ms, n));

    let cast = null;   // sprites currently on stage

    const steps = [
      act((n) => { playBgm(this, 'end1', { fade: false }); this._fadeSprite(this.spot, 1, n); }),

      // ── Baron ──
      act((n) => this._walkIn([{ tex: 'baron_walk_D', anim: 'baron-walk-d', x: CX, idle: 0 }], (s) => { cast = s; n(); })),
      g("Baron Von Woofer, whose real name is Doug Johnson, tried to pivot to another illegal business venture. His grand idea: dress rats up as newborn babies and sell them to families looking to adopt. It failed horribly. He escaped the police and no one has seen him since."),
      line('BARON VON WOOFER', "This won't be the last of me! I PROMISE you!"),
      act((n) => this._walkOff(cast, n)),
      wait(1000),

      // ── Gretchen & Brent ──
      act((n) => this._walkIn([
        { tex: 'grunt2_walk_D', anim: 'grunt2-walk-d', x: CX - 26, idle: 'grunt2_idle_D' },
        { tex: 'grunt3_walk_D', anim: 'grunt3-walk-d', x: CX + 26, idle: 'grunt3_idle_D' },
      ], (s) => { cast = s; n(); })),
      g("Gretchen and Brent finally stopped fighting and got their motto down. They still practice it, just in case Team Fur-ocket gets together again."),
      line('GRETCHEN', "To bark at the moon for profit and gain!"),
      line('BRENT', "To sell what we steal from the furry domain!"),
      line('GRETCHEN', "Team Fur-ocket, blasting off with your pet!"),
      line('BRENT', "Surrender your dogs, or you'll be upset!"),
      line('GRETCHEN', "Gretchen!"),
      line('BRENT', "...and Brent!"),
      line('GRETCHEN & BRENT', "Team Fur-ocket, we're not done yet!"),
      act((n) => this._walkOff(cast, n)),
      wait(600),

      // ── The six grunts (2 rows of 3) ──
      act((n) => this._walkIn([
        { tex: 'grunt1_walk_D', anim: 'grunt1-walk-d', x: CX - 55, y: 132, idle: 'grunt1_idle_D' },
        { tex: 'grunt4_walk_D', anim: 'grunt4-walk-d', x: CX,      y: 132, idle: 'grunt4_idle_D' },
        { tex: 'grunt3_walk_D', anim: 'grunt3-walk-d', x: CX + 55, y: 132, idle: 'grunt3_idle_D' },
        { tex: 'grunt2_walk_D', anim: 'grunt2-walk-d', x: CX - 55, y: 172, idle: 'grunt2_idle_D' },
        { tex: 'grunt1_walk_D', anim: 'grunt1-walk-d', x: CX,      y: 172, idle: 'grunt1_idle_D' },
        { tex: 'grunt4_walk_D', anim: 'grunt4-walk-d', x: CX + 55, y: 172, idle: 'grunt4_idle_D' },
      ], (s) => { cast = s; n(); })),
      g("The rest of Team Fur-ocket scattered after the group was disbanded. They were all assigned permanent restraining orders preventing them from getting within 10 feet of a dog."),
      act((n) => this._walkOff(cast, n)),
      wait(600),

      // ── Mrs. Wuffington (appears + fades) ──
      act((n) => { this.mrs = this.add.image(CX, STAGE_Y, 'mrs_idle_D').setOrigin(0.5, 0.9).setDepth(3).setAlpha(0); this._fadeSprite(this.mrs, 1, n); }),
      g("Mrs. Wuffington continued creepily standing outside of people's homes and directing them towards their soul-dogs. She passed away peacefully in her sleep, surrounded by everyone she helped. Her guidance can still be felt in the neighborhood."),
      act((n) => { this.dlg.hide(); this.dlgActive = false; this._fadeSprite(this.mrs, 0, () => { this.mrs.destroy(); n(); }); }),
      wait(600),

      // ── Abigail & Yvonne ──
      act((n) => this._walkIn([
        { tex: 'abigail', anim: 'ab-walk-d', x: CX - 13, idle: 0 },
        { tex: SPRITE_KEY, anim: 'walk-down', x: CX + 13, idle: 0 },
      ], (s) => { this.abi = s[0]; this.yv = s[1]; n(); })),
      g("Abigail and Yvonne lived happily ever after. They had 4 kids and 13 dogs."),
      act((n) => this._walkOff([this.yv], n)),                                   // Yvonne exits
      act((n) => this._walkTo(this.abi, CX, STAGE_Y, () => { this.abi.setFrame(0); n(); })),  // Abigail to centre

      // ── Abigail: meta beat ──
      line('ABIGAIL', "If your name is not Yvonne and it's not your 30th birthday, this part is not for you."),
      line('ABIGAIL', "All done. The game is over for you. Goodbye! Thanks for playing! Please leave a tip!"),
      line('ABIGAIL', "..."),
      line('ABIGAIL', "You're still here?"),
      line('ABIGAIL', "Seriously go away, this is for Yvonne only!"),
      g("YOU close the game."),

      // ── music change → the message ──
      act((n) => { playBgm(this, 'end2'); n(); }),
      wait(3000),   // let the music transition breathe before she speaks
      line('ABIGAIL', "Hi baobei."),
      line('ABIGAIL', "Happy 30th birthday."),
      line('ABIGAIL', "I hope you enjoyed your game as much as I enjoyed making it for you."),
      line('ABIGAIL', "Thank you for being my person. I could not wish for a better life than one spent by your side. You are forever the love of my life."),
      line('ABIGAIL', "I cannot wait to start growing our family. A dog may just be the start, but soon we will be bringing a little human into the world, and the thought fills me with so much joy."),
      line('ABIGAIL', "I love you to infinity and beyond."),
      act((n) => { this.dlg.hide(); n(); }),      // clear the text box before the final message
      act((n) => this._walkOff([this.abi], n)),

      // ── close ──
      act((n) => this._fadeSprite(this.spot, 0, n)),
      act((n) => {
        const t = this.add.text(CX, CY, 'Happy 30th birthday, Yvonne!', {
          fontFamily: FONT, fontSize: '14px', color: '#ffffff', align: 'center',
          stroke: '#000000', strokeThickness: 4, wordWrap: { width: 420 }, lineSpacing: 10, padding: { top: 4 },
        }).setOrigin(0.5).setDepth(10).setAlpha(0);
        this.tweens.add({ targets: t, alpha: 1, duration: 800, onComplete: n });
      }),
      // Hold here forever: birthday message stays on screen, end_music_2 keeps looping.
    ];

    this.time.delayedCall(700, () => this._play(steps));
  }
}
