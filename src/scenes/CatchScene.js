import Phaser from 'phaser';
import DialogueBox from '../ui/DialogueBox.js';
import { GameState, markDogSeen } from '../gameState.js';
import { loadDogPortraits, drawDogList } from '../ui/dogList.js';
import { loadBgm, playBgm } from '../audio/bgm.js';
import { loadSfx, playSfx } from '../audio/sfx.js';

// Big breeds growl deep (bd), everyone else (incl. the Chinese Crested) yips (sd).
const BIG_BREEDS = ['Rhodesian Ridgeback', 'Husky', 'German Shepherd', 'Dalmatian', 'Great Dane', 'Doberman', 'Golden Retriever'];
function growl(breed) { const big = BIG_BREEDS.includes(breed); return { key: big ? 'bdGrowl' : 'sdGrowl', vol: big ? 0.5 : 0.75 }; }

// Per-breed art tweaks so front/back sprites read at a consistent size.
const FRONT_SCALE = { 'Beagle': 0.75, 'Shiba Inu': 0.8, 'Corgi': 0.8 };
const BACK_SCALE  = { 'Rhodesian Ridgeback': 1.2 };

const DOG_SEL_ROWS = 3;   // dogs visible before the dominate-select list scrolls

// Battle encounter (catch OR dominate). Launched on top of a paused overworld:
//   { breed, name, wildFront, baseCatch, fret:[min,max], introLines, onResolve }
// onResolve(result, data) → 'caught' (data.name) | 'fled' (scared off / dominated) | 'ran'.

const W = 480, H = 320;
const FONT = '"Press Start 2P", monospace';
const MAX_NAME = 12;
const HERO_OFF = -240;   // off-screen-left x for sprite slides

const WILD = { x: 352, feet: 178, plat: { cx: 352, cy: 174, rx: 150, ry: 40 } };
const HERO = { x: 104, feet: 250, plat: { cx: 104, cy: 246, rx: 178, ry: 48 } };

const FOLDER = {
  'Rhodesian Ridgeback': 'rhodesian', 'Golden Retriever': 'golden', 'Beagle': 'beagle',
  'Corgi': 'corgi', 'Husky': 'husky', 'Dalmatian': 'dalmation', 'Shiba Inu': 'shiba',
  'Doberman': 'doberman', 'Great Dane': 'dane', 'German Shepherd': 'shepherd',
};

export default class CatchScene extends Phaser.Scene {
  constructor() { super({ key: 'CatchScene' }); }

  init(data) { this.args = data || {}; }

  preload() {
    loadBgm(this);
    loadSfx(this);
    // Opponent dog roster: explicit `dogs:[{breed,front}]`, or a single wild dog.
    this.oppDogs = (this.args.dogs && this.args.dogs.length)
      ? this.args.dogs
      : [{ breed: this.args.breed || 'Dog', front: this.args.wildFront }];
    this.oppDogs.forEach(d => {
      const k = 'wild_' + d.breed.replace(/\s+/g, '_');
      if (!this.textures.exists(k)) this.load.image(k, d.front);
    });
    if (this.args.trainerSprite) {
      this.trainerKey = 'trainer_' + (this.args.trainerName || 'x').replace(/\s+/g, '_');
      if (!this.textures.exists(this.trainerKey)) this.load.image(this.trainerKey, this.args.trainerSprite);
    }
    if (!this.textures.exists('yvonneBattle'))
      this.load.image('yvonneBattle', 'assets/images/yvonne/yvonne_battle.png');
    // Party dogs' back sprite for the dominate field.
    GameState.party.forEach(dog => {
      const f = FOLDER[dog.breed]; if (!f) return;
      if (!this.textures.exists('pback_' + f)) this.load.image('pback_' + f, `assets/images/${f}/${f}_back.png`);
    });
    // Menu portraits for the dominate dog-select screen (same as the pause menu).
    loadDogPortraits(this);
  }

  create() {
    this.scene.bringToTop();   // render above the launching scene (shelter scenes sit later in the scene list)
    this.scare    = 0;
    this.catchPct = this.args.baseCatch ?? 35;
    this.fret     = this.args.fret ?? [0, 3];
    this.scareMult = this.args.scareMult ?? 1;   // <1 → opponent dogs scare less easily
    this.nerveMult = this.args.nerveMult ?? 1;   // >1 → your dogs lose nerve faster
    this.sel      = 0;
    this.mode     = null;
    this.state    = 'intro';
    this.activeIdx = 0;
    // Per-dog nerve PERSISTS across battles — stored on the GameState party dogs,
    // and only cleared by Soothe. `this.nerve` refers to the active dog's nerve.
    this.nerves = (GameState.party.length ? GameState.party : [{ nerve: 0 }]).map(d => d.nerve || 0);
    Object.defineProperty(this, 'nerve', {
      configurable: true,
      get() { return this.nerves[this.activeIdx] ?? 0; },
      set(v) { this.nerves[this.activeIdx] = v; if (GameState.party[this.activeIdx]) GameState.party[this.activeIdx].nerve = v; },
    });
    this._soothedThisBattle = new Set();              // your dogs soothed this battle (once each)
    this.sootheRate = this.args.sootheRate ?? (this.args.trainer ? 0.25 : 0);  // opponent soothe chance
    this.soothePerDog = !!this.args.soothePerDog;     // Baron: one soothe per dog; others: one total
    this._oppSoothed = false; this._oppSootheCount = {};   // opponent soothes used, per dog index
    // Secret dog (Baron's Chinese Crested): sent out last, and NOT counted in the
    // "dogs left" tally so it stays a surprise.
    this._normalCount = this.oppDogs.filter(d => !d.secret).length;
    this._secretIdx   = this.oppDogs.findIndex(d => d.secret);
    this.canDominate = GameState.party.length > 0 && !!FOLDER[GameState.party[0].breed];
    this.dogName  = this.canDominate ? GameState.party[0].name : 'your dog';
    this.trainer     = !!this.args.trainer;          // grunt/boss battle (no catching)
    this.trainerName = this.args.trainerName || 'The trainer';
    playBgm(this, this.args.bgm || (this.trainer ? 'trainer' : 'wild'), { fade: false });   // immediate
    this._setOpponent(0);                            // sets this.breed / this.wildKey from oppDogs[0]

    this._drawBackground();

    // Opponent dog sprite (the current dog). For a trainer battle the dog waits
    // off-screen and the grunt's battle sprite shows first, then slides out.
    this.wild = this.add.image(WILD.x, WILD.feet, this._trimTexture(this.wildKey, this.wildKey + '_t')).setOrigin(0.5, 1).setDepth(3);
    this._fit(this.wild, 150 * this._oppScale, 118 * this._oppScale);
    this._trainerShown = this.trainer && this.trainerKey && this.textures.exists(this.trainerKey);
    if (this._trainerShown) {
      this.wild.setVisible(false).setX(W + 140);
      this.trainerSpr = this.add.image(WILD.x, WILD.feet, this._trimTexture(this.trainerKey, this.trainerKey + '_t')).setOrigin(0.5, 1).setDepth(3);
      this._fit(this.trainerSpr, 132, 150);
    }

    // Two hero sprites: Yvonne (catch) + active dog (dominate). Inactive one waits off-left.
    const yk = this._trimTexture('yvonneBattle', 'yvonneBattle_t');
    this.heroY = this.add.image(HERO.x, HERO.feet, yk).setOrigin(0.5, 1).setDepth(3);
    this._fit(this.heroY, 118, 150);
    this.heroD = this.add.image(HERO_OFF, HERO.feet, yk).setOrigin(0.5, 1).setDepth(3).setVisible(false);

    this._drawWildInfo();
    if (this._trainerShown) this._showWildInfo(false);   // hide dog's SCARE bar until sent out
    this._drawDogInfo();
    this._buildMenu();
    this._buildNameEntry();
    this.dlg = new DialogueBox(this);

    // One keydown handler dispatched by state, so a single key press is never
    // handled twice (e.g. Enter confirming "Yes" AND then the name in one press).
    this.input.keyboard.on('keydown-UP',    () => this._move(0, -1));
    this.input.keyboard.on('keydown-DOWN',  () => this._move(0, 1));
    this.input.keyboard.on('keydown-LEFT',  () => this._move(-1, 0));
    this.input.keyboard.on('keydown-RIGHT', () => this._move(1, 0));
    this.input.keyboard.on('keydown',       (e) => this._onKey(e));

    this.cameras.main.fadeIn(250);
    if (this.trainer) {
      this._narrate(this.args.introLines || [], () => this._trainerStart());   // pick your dog first, then they send theirs
    } else {
      this._narrate([{ speaker: '', text: `A wild ${this.breed.toUpperCase()} appeared!` }, ...(this.args.introLines || [])], () => this._modeSelect());
    }
  }

  // ── Option sets ────────────────────────────────────────────────────────
  _catchOpts() {
    const o = [
      { key: 'COLLAR', label: () => `Collar x${GameState.items.collar}` },
      { key: 'TREAT',  label: () => `Treat x${GameState.items.treat}` },
      { key: 'TOY',    label: 'Squeaky Toy' },
    ];
    if (this.canDominate) o.push({ key: 'DOMINATE', label: 'Send in dog' });
    o.push({ key: 'RUN', label: 'Run' });
    return o;
  }
  _dominateOpts() {
    // Slot order fills 2x2 page as TL, TR, BL, BR. Soothe sits bottom-left;
    // trainer → Run bottom-right; wild → Catch bottom-right, Run on page 2.
    const o = [
      { key: 'GROWL', label: 'Growl' },
      { key: 'LUNGE', label: 'Lunge' },
      { key: 'SOOTHE', label: () => `Soothe x${this._soothedThisBattle.has(this.activeIdx) ? 0 : 1}` },
    ];
    if (!this.trainer) o.push({ key: 'CATCH', label: 'Catch' });   // can't catch a trainer's dog
    if (GameState.party.length >= 2) o.push({ key: 'SWITCH', label: 'Switch dog' });
    if (!this.trainer) o.push({ key: 'RUN', label: 'Run' });   // can't run from trainers
    return o;
  }
  _modeOpts() {
    const o = [{ key: 'CATCH', label: 'Catch it' }];
    if (this.canDominate) o.push({ key: 'DOMINATE', label: 'Dominate' });
    o.push({ key: 'RUN', label: 'Run away' });
    return o;
  }

  // ── Flow ────────────────────────────────────────────────────────────────
  _modeSelect() {
    this.mode = null;
    this._setMenu(this._modeOpts(), `What's your plan,\nYvonne?`);
    this.state = 'menu'; this._showMenu(true);
  }
  _setOpponent(i) {
    this.oppIdx = i;
    const d = this.oppDogs[i];
    this.breed = d.breed;
    markDogSeen(d.breed);   // log every dog you face in the journal
    this.wildKey = 'wild_' + d.breed.replace(/\s+/g, '_');
    this.scare = 0;
    if (this._scareBar) this._scareBar._shown = 0;   // new opponent: don't slide from the last one
    this._oppNerveMult = d.nerveMult || 1;   // this dog raises your nerve this much faster
    this._oppSootheMax = d.soothes  || 1;    // how many times the opponent can soothe this dog
    this._oppScale     = (d.scale || 1) * (FRONT_SCALE[d.breed] || 1);   // render smaller/larger
  }
  _growl(breed) { playSfx(this, BIG_BREEDS.includes(breed) ? 'bdBark' : 'sdBark'); }   // dog enters → its bark
  _sendOutDog() {
    // The grunt sends out their first dog: grunt slides off, dog slides in.
    this._narrate([{ speaker: '', text: `${this.trainerName} sent out ${this.breed.toUpperCase()}!` }], () => {
      if (this.trainerSpr) {
        const spr = this.trainerSpr; this.trainerSpr = null;
        this.tweens.add({ targets: spr, x: W + 160, duration: 260, ease: 'Quad.easeIn', onComplete: () => spr.destroy() });
      }
      this.wild.setVisible(true).setX(W + 140);
      this.tweens.add({ targets: this.wild, x: WILD.x, duration: 300, ease: 'Quad.easeOut' });
      this._setWildBreedText();
      this._showWildInfo(true);
      this._growl(this.breed);
      this._toMenu();
    });
  }
  // Trainer's next dog steps up (the beaten one is replaced and the new one slides in).
  _nextOppDog() {
    this._setOpponent(this.oppIdx + 1);
    this._updateScare();
    this._narrate([{ speaker: '', text: `${this.trainerName} sent out ${this.breed.toUpperCase()}!` }], () => {
      this.wild.setTexture(this._trimTexture(this.wildKey, this.wildKey + '_t'));
      this._fit(this.wild, 150 * this._oppScale, 118 * this._oppScale);
      this.wild.setOrigin(0.5, 1).setVisible(true).setPosition(W + 140, WILD.feet);
      this.tweens.add({ targets: this.wild, x: WILD.x, duration: 300, ease: 'Quad.easeOut' });
      this._setWildBreedText();
      this._showWildInfo(true);   // ensure the SCARE bar is visible (may have been hidden by a cutscene)
      this._growl(this.breed);
      // Offer a free swap before the next round if you have another usable dog.
      if (this._aliveDogs().length >= 2) this._keepOrSwitch();
      else this._toMenu();
    });
  }

  // Baron's secret weapon: after his last visible dog falls, both trainers step
  // back onto the field for an exchange, then he sends out the hidden dog.
  _secretIntro() {
    this._showWildInfo(false);
    this._showDogInfo(false);
    // Beaten dog slinks off-right.
    const dog = this.wild;
    this.tweens.add({ targets: dog, x: W + 160, duration: 260, ease: 'Quad.easeIn', onComplete: () => dog.setVisible(false) });
    // Yvonne's dog steps aside; Yvonne herself walks back on.
    if (this.heroD.visible)
      this.tweens.add({ targets: this.heroD, x: HERO_OFF, duration: 260, ease: 'Quad.easeIn', onComplete: () => this.heroD.setVisible(false) });
    this.heroY.setVisible(true).setX(HERO_OFF);
    this.tweens.add({ targets: this.heroY, x: HERO.x, duration: 300, ease: 'Quad.easeOut' });
    // Baron strides back in on the opponent side.
    const bk = this._trimTexture(this.trainerKey, this.trainerKey + '_t');
    this.baronSpr = this.add.image(W + 160, WILD.feet, bk).setOrigin(0.5, 1).setDepth(3);
    this._fit(this.baronSpr, 132, 150);
    this.tweens.add({
      targets: this.baronSpr, x: WILD.x, duration: 320, ease: 'Quad.easeOut',
      onComplete: () => this._narrate(this.args.secretLines || [], () => {
        this.tweens.add({
          targets: this.baronSpr, x: W + 160, duration: 260, ease: 'Quad.easeIn',
          onComplete: () => {
            this.baronSpr.destroy(); this.baronSpr = null;
            this._restoreDominateThenSend();
          },
        });
      }),
    });
  }

  // Bring Yvonne's active dog back onto the field, then send out the secret dog.
  _restoreDominateThenSend() {
    const f  = FOLDER[GameState.party[this.activeIdx].breed];
    const bk = this._trimTexture('pback_' + f, 'pback_' + f + '_t');
    this.heroD.setTexture(bk); { const s = BACK_SCALE[GameState.party[this.activeIdx]?.breed] || 1; this._fit(this.heroD, 118 * s, 150 * s); }
    this.heroD.setOrigin(0.5, 1).setPosition(HERO_OFF, HERO.feet).setVisible(true);
    this.tweens.add({ targets: this.heroY, x: HERO_OFF, duration: 260, ease: 'Quad.easeIn', onComplete: () => this.heroY.setVisible(false) });
    this.tweens.add({ targets: this.heroD, x: HERO.x, duration: 280, ease: 'Quad.easeOut',
      onComplete: () => { this._showDogInfo(true); this._nextOppDog(); } });
  }
  _keepOrSwitch() {
    this.state = 'menu';
    this._setMenu([{ key: 'KEEP', label: 'Keep dog' }, { key: 'SWITCHNOW', label: 'Switch dog' }],
      `Keep ${this.dogName} in,\nor switch?`);
    this._showMenu(true);
  }
  _trainerStart() {
    // Need at least one dog to fight a trainer (catching isn't an option here).
    if (!this.canDominate) {
      return this._narrate([{ speaker: 'YVONNE', text: "I have no dog to send out! I'll have to come back with one." }], () => this._finish('ran'));
    }
    this.mode = 'dominate';
    if (GameState.party.length <= 1) return this._commitDominate(0, () => this._sendOutDog());  // one dog: no select screen
    this._openDogSelect('trainer');
  }
  _enterCatch() {
    this.mode = 'catch';
    this._slideToCatch();
    this._showDogInfo(false);
    this._toMenu();
  }
  _commitDominate(idx, next) {
    this.activeIdx = idx;
    this.dogName = GameState.party[idx].name;
    this.mode = 'dominate';
    const after = next || (() => this._toMenu());
    // Yvonne calls out first; only after that line is dismissed do we swap her
    // sprite for the dog and (for a trainer) let the opponent send theirs out.
    this._narrate([{ speaker: 'YVONNE', text: `Let's go ${this.dogName}!` }], () => {
      this._showDogInfo(true);
      this._slideToDominate();
      this._growl(GameState.party[this.activeIdx]?.breed);
      this.time.delayedCall(320, after);   // let the swap finish before continuing
    });
  }
  _toMenu() {
    this.state = 'menu';
    if (this.mode === 'dominate') this._setMenu(this._dominateOpts(), `What will\n${this.dogName} do?`);
    else this._setMenu(this._catchOpts(), `What will\nYvonne do?`);
    this._showMenu(true);
  }

  // Single dispatch for every keydown. During name entry, keys are typed; in
  // every other state, Space / Z / Enter all confirm (identical behavior).
  _onKey(e) {
    if (this.state === 'naming') { this._onNameKey(e); return; }
    const k = e.key;
    if (k === ' ' || k === 'Enter' || k === 'z' || k === 'Z') { e.preventDefault?.(); this._confirm(); }
  }

  _confirm() {
    if (this.state === 'narrating') { this.dlg.advance(); return; }
    if (this.state === 'nickprompt') { this._confirmNick(); return; }
    if (this.state === 'dogselect') { this._pickDog(); return; }
    if (this.state === 'menu') { this._showMenu(false); this._pick(this.opts[this.sel].key); }
  }
  _pick(key) {
    if (key === 'RUN') { playSfx(this, 'run'); return this._narrate([{ speaker: 'YVONNE', text: `Maybe another time.` }], () => this._finish('ran')); }
    if (key === 'KEEP') return this._toMenu();                       // keep current dog out
    if (key === 'SWITCHNOW') return this._openDogSelect('switchfree'); // free pre-round swap
    if (this.mode === null) {                      // mode-select
      if (key === 'CATCH') return this._enterCatch();
      if (key === 'DOMINATE') return this._openDogSelect('mode');
    }
    if (this.mode === 'catch') return this._catchAction(key);
    return this._dominateAction(key);
  }

  // ── Catch actions ─────────────────────────────────────────────────────────
  _catchAction(key) {
    if (key === 'DOMINATE') return this._openDogSelect('catch');     // free pivot (with select)
    if (key === 'COLLAR') {
      if (GameState.party.length >= 6)
        return this._narrate([{ speaker: '', text: `Your party is full (6 max). Release a dog before catching another.` }], () => this._toMenu());
      if (GameState.items.collar <= 0)
        return this._narrate([{ speaker: '', text: `You're out of collars! Mrs. Wuffington can spare more.` }], () => this._toMenu());
      GameState.items.collar--;
      if (Math.random() * 100 < this.catchPct) {
        playSfx(this, 'dogCollar', { volume: 3 });   // boosted — source file is quiet
        return this._narrate([{ speaker: '', text: `You slip the collar on... click!` }], () => {
          playBgm(this, 'caught', { fade: false });   // catch jingle starts on the "Gotcha!" beat
          this._narrate([{ speaker: '', text: `Gotcha! You caught the ${this.breed.toUpperCase()}!` }], () => this._promptNickname());
        });
      }
      this.scare += 12;
      return this._narrate([{ speaker: '', text: `Argh! The ${this.breed} wriggled out of the collar!` }], () => this._catchEndTurn());
    }
    if (key === 'TREAT') {
      if (GameState.items.treat <= 0)
        return this._narrate([{ speaker: '', text: `You're out of treats! Mrs. Wuffington has plenty.` }], () => this._toMenu());
      GameState.items.treat--;
      this.catchPct = Math.min(92, this.catchPct + 15);
      this.scare = Math.max(0, this.scare - 4);
      playSfx(this, 'treat', { volume: 1.75 });
      return this._narrate([{ speaker: '', text: `You toss a treat. The ${this.breed} warms to you.` }], () => this._catchEndTurn());
    }
    // TOY
    if (GameState.items.squeakyToy <= 0)
      return this._narrate([{ speaker: '', text: `You don't have a squeaky toy.` }], () => this._toMenu());
    this.catchPct = Math.min(96, this.catchPct + 24);
    this.scare += 16;
    playSfx(this, 'squeak');
    return this._narrate([{ speaker: '', text: `SQUEAK! The ${this.breed} is fascinated... but jumpier now.` }], () => this._catchEndTurn());
  }
  _catchEndTurn() {
    this.scare = Math.min(100, this.scare + this._rand(this.fret[0], this.fret[1]));
    this._updateScare();
    if (this.scare >= 100)
      return this._narrate([{ speaker: '', text: `The ${this.breed} got spooked and bolted! (It'll return if you leave and come back.)` }], () => this._finish('fled'));
    this._toMenu();
  }

  // ── Dominate actions (your dog acts → wild retaliates → nerve up) ───────────
  _dominateAction(key) {
    if (key === 'CATCH') return this._enterCatch();
    if (key === 'SWITCH') return this._openDogSelect('switch');
    if (key === 'SOOTHE') return this._soothe();
    const lunge = key === 'LUNGE';
    this._growlGuard = !lunge;   // Growl steadies the dog → softens the next retaliation
    this._attackAnim(this.heroD, +1);                                // your dog lunges toward the wild
    { const gr = growl(GameState.party[this.activeIdx]?.breed); playSfx(this, gr.key, { volume: gr.vol }); }
    this.scare = Math.min(100, this.scare + Math.round((lunge ? 27 : 15) * this.scareMult));
    this._updateScare();
    const msg = lunge
      ? `${this.dogName} lunges with a sharp bark! The ${this.breed} yelps and gives ground.`
      : `${this.dogName} growls low and steady, finding its courage. The ${this.breed} flattens its ears — and ${this.dogName} stands braced to shrug off the next hit.`;
    this._narrate([{ speaker: '', text: msg }], () => this._wildRetaliate());
  }
  // Soothe the active dog: fully clears its nerve. Once per dog per battle, and
  // it costs your turn (the opponent still gets to retaliate after).
  _soothe() {
    if (this._soothedThisBattle.has(this.activeIdx))
      return this._narrate([{ speaker: '', text: `You've already soothed ${this.dogName} this battle.` }], () => this._toMenu());
    this._soothedThisBattle.add(this.activeIdx);
    playSfx(this, 'dogSoothe', { volume: 1.75 });
    this.nerve = 0; this._updateNerve();
    this._narrate([{ speaker: '', text: `You take a moment to soothe ${this.dogName}. Its nerve settles completely.` }], () => this._wildRetaliate());
  }

  _canOppSoothe() {
    return this.sootheRate > 0 && (this.soothePerDog
      ? (this._oppSootheCount[this.oppIdx] || 0) < this._oppSootheMax
      : !this._oppSoothed);
  }

  _wildRetaliate() {
    if (this.scare >= 100) {
      playSfx(this, 'dogWhine');   // opponent loses its nerve / backs down
      if (this.trainer) {
        const isSecret = this.oppIdx === this._secretIdx;
        // More visible dogs to come — reveal only the non-secret count.
        if (!isSecret && this.oppIdx < this._normalCount - 1)
          return this._narrate([{ speaker: '', text: `The ${this.breed} backs down! ${this.trainerName} has ${this._normalCount - this.oppIdx - 1} dog(s) left.` }], () => this._nextOppDog());
        // Last visible dog is down but a secret dog is waiting → surprise cutscene.
        if (!isSecret && this._secretIdx >= 0)
          return this._narrate([{ speaker: '', text: `The ${this.breed} backs down!` }], () => this._secretIntro());
        return this._narrate([{ speaker: '', text: `The ${this.breed} backs down — ${this.trainerName} is defeated!` }], () => this._finish('won'));
      }
      return this._narrate([{ speaker: '', text: `The ${this.breed} backs down and slinks off. (It'll return if you leave and come back.)` }], () => this._finish('fled'));
    }
    // The trainer may spend their turn soothing their dog (clears its scare).
    if (this.trainer && this.scare >= 45 && this._canOppSoothe() && Math.random() < this.sootheRate) {
      if (this.soothePerDog) this._oppSootheCount[this.oppIdx] = (this._oppSootheCount[this.oppIdx] || 0) + 1;
      else this._oppSoothed = true;
      this.scare = 0; this._updateScare();
      playSfx(this, 'dogSoothe', { volume: 1.75 });
      this._growlGuard = false;   // brace is spent even though no hit landed
      return this._narrate([{ speaker: '', text: `${this.trainerName} soothes their ${this.breed}! Its scare melts away.` }], () => this._toMenu());
    }
    // Opponent's turn: it snaps back, raising the active dog's (persistent) nerve.
    this._attackAnim(this.wild, -1);
    { const gr = growl(this.breed); playSfx(this, gr.key, { volume: gr.vol }); }   // opponent's retaliation
    let gain = Math.round(this._rand(11, 18) * this.nerveMult * this._oppNerveMult);
    if (this._growlGuard) gain = Math.max(0, gain - 8);   // Growl braced the dog this turn
    this._growlGuard = false;
    this.nerve = Math.min(100, this.nerve + gain);
    this._updateNerve();
    this._narrate([{ speaker: '', text: `The ${this.breed} snaps back at ${this.dogName}!` }], () => {
      if (this.nerve >= 100) {
        playSfx(this, 'dogWhine');   // your dog loses its nerve
        const alive = this._aliveDogs();   // active is now maxed, so it's excluded
        return this._narrate([{ speaker: '', text: `${this.dogName} loses its nerve and won't keep fighting!` }], () => {
          if (alive.length) return this._openDogSelect('forced');   // must send another dog
          if (this.trainer) return this._narrate([{ speaker: '', text: `All your dogs are spent. You retreat.` }], () => this._finish('lost'));
          return this._narrate([{ speaker: '', text: `Your dogs are spent! You'll have to try catching.` }], () => this._enterCatch());
        });
      }
      this._toMenu();
    });
  }
  _aliveDogs() { return GameState.party.map((_, i) => i).filter(i => (this.nerves[i] ?? 0) < 100); }

  // ── Sprite slides + attack jab ─────────────────────────────────────────────
  _slideToDominate() {
    const f = FOLDER[GameState.party[this.activeIdx].breed];
    const bk = this._trimTexture('pback_' + f, 'pback_' + f + '_t');
    this.heroD.setTexture(bk); { const s = BACK_SCALE[GameState.party[this.activeIdx]?.breed] || 1; this._fit(this.heroD, 118 * s, 150 * s); }
    this.heroD.setOrigin(0.5, 1).setPosition(HERO_OFF, HERO.feet).setVisible(true);
    this.tweens.add({ targets: this.heroY, x: HERO_OFF, duration: 260, ease: 'Quad.easeIn',
      onComplete: () => this.heroY.setVisible(false) });
    this.tweens.add({ targets: this.heroD, x: HERO.x, duration: 280, ease: 'Quad.easeOut' });
  }
  _slideToCatch() {
    this.heroY.setVisible(true);
    this.tweens.add({ targets: this.heroD, x: HERO_OFF, duration: 260, ease: 'Quad.easeIn',
      onComplete: () => this.heroD.setVisible(false) });
    this.tweens.add({ targets: this.heroY, x: HERO.x, duration: 280, ease: 'Quad.easeOut' });
  }
  _attackAnim(sprite, dir) {
    const x0 = (sprite === this.wild) ? WILD.x : HERO.x;
    sprite.x = x0;
    this.tweens.add({ targets: sprite, x: x0 + dir * 18, duration: 80, yoyo: true, ease: 'Quad.easeOut',
      onComplete: () => { sprite.x = x0; } });
  }

  // ── Dog-select (only when carrying multiple dogs) ───────────────────────────
  _openDogSelect(returnTo) {
    if (GameState.party.length <= 1) return this._commitDominate(0);
    this._dogSelReturn = returnTo;
    this.state = 'dogselect';
    this._showMenu(false);
    this.selDog = this.activeIdx;
    this._buildDogSelect();
  }
  _buildDogSelect() {
    const alive = this._aliveDogs();
    this.selDog = alive.includes(this.activeIdx) ? this.activeIdx : (alive[0] ?? this.activeIdx);
    this.selScroll = 0;
    this._scrollDogSel();
    this.selUI = this.add.container(0, 0).setDepth(24);
    this._renderDogSelect();
  }
  // Keep the selected dog inside the visible scroll window (Back row excluded).
  _scrollDogSel() {
    if (this.selDog >= GameState.party.length) return;
    if (this.selDog < this.selScroll) this.selScroll = this.selDog;
    if (this.selDog >= this.selScroll + DOG_SEL_ROWS) this.selScroll = this.selDog - DOG_SEL_ROWS + 1;
  }
  _renderDogSelect() {
    this.selUI.removeAll(true);
    const party = GameState.party;
    const px = 20, py = 24, pw = 440, ph = 280;

    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.3); g.fillRoundedRect(px + 3, py + 3, pw, ph, 6);
    g.fillStyle(0xf5f0e0, 1);   g.fillRoundedRect(px, py, pw, ph, 6);
    g.lineStyle(3, 0x2040a0, 1); g.strokeRoundedRect(px, py, pw, ph, 6);
    g.lineStyle(1, 0x6878c8, 1); g.strokeRoundedRect(px + 4, py + 4, pw - 8, ph - 8, 4);
    this.selUI.add(g);
    this.selUI.add(this.add.text(px + 16, py + 12, 'Send in which dog?',
      { fontFamily: FONT, fontSize: '9px', color: '#1a1a2e', padding: { top: 2 } }));
    if (party.length > DOG_SEL_ROWS)
      this.selUI.add(this.add.text(px + pw - 56, py + 12, `${Math.min(this.selDog + 1, party.length)}/${party.length}`,
        { fontFamily: FONT, fontSize: '7px', color: '#5a5a68', padding: { top: 2 } }));

    drawDogList(this, this.selUI, {
      party, sel: this.selDog, scroll: this.selScroll, x: 40, y: py + 36, width: pw - 44, rows: DOG_SEL_ROWS,
      disabled: i => (this.nerves[i] ?? 0) >= 100,   // spent dogs dimmed + unpickable
      onPick: i => { this.selDog = i; this._pickDog(); },
    });

    // Nerve meter under each visible dog.
    for (let r = 0; r < DOG_SEL_ROWS; r++) {
      const idx = this.selScroll + r;
      if (idx >= party.length) break;
      const ry = (py + 36) + r * 68;
      this._selNerveBar(120, ry + 52, this.nerves[idx] ?? 0);
    }

    // Back row (index = party.length)
    const backY = py + ph - 30;
    if (this.selDog === party.length) {
      const hg = this.add.graphics();
      hg.fillStyle(0x6878c8, 0.22); hg.fillRoundedRect(34, backY - 4, pw - 44, 24, 5);
      hg.lineStyle(2, 0x2040a0, 1);  hg.strokeRoundedRect(34, backY - 4, pw - 44, 24, 5);
      this.selUI.add(hg);
    }
    this.selUI.add(this.add.text(46, backY + 1, 'Back',
      { fontFamily: FONT, fontSize: '9px', color: '#1a1a2e', padding: { top: 2 } }));
    const bz = this.add.rectangle(34, backY - 4, pw - 44, 24, 0xffffff, 0).setOrigin(0, 0)
      .setInteractive({ useHandCursor: true });
    bz.on('pointerdown', () => { this.selDog = party.length; this._pickDog(); });
    this.selUI.add(bz);
  }
  _selNerveBar(x, y, val) {
    const w = 160, h = 6;
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.25); g.fillRect(x, y, w, h);
    const pct = Phaser.Math.Clamp(val / 100, 0, 1);
    const col = pct < 0.5 ? 0x6cc24a : (pct < 0.8 ? 0xe0a040 : 0xd03030);
    g.fillStyle(col, 1); g.fillRect(x, y, w * pct, h);
    g.lineStyle(1, 0x2a2a3a, 1); g.strokeRect(x, y, w, h);
    this.selUI.add(g);
  }
  _moveDog(dy) {
    this.selDog = Phaser.Math.Clamp(this.selDog + dy, 0, GameState.party.length);  // last = Back
    this._scrollDogSel();
    this._renderDogSelect();
  }
  _pickDog() {
    const ret = this._dogSelReturn;
    if (this.selDog === GameState.party.length) {        // Back
      this._closeDogSelect();
      if (ret === 'mode') return this._modeSelect();
      if (ret === 'trainer') return this._finish('ran');     // retreat from the battle
      if (ret === 'forced') return this.trainer ? this._finish('lost') : this._enterCatch(); // give up
      return this._toMenu();                                 // switch / switchfree / catch: cancel
    }
    const idx = this.selDog;
    if ((this.nerves[idx] ?? 0) >= 100) return;          // spent dog — can't be sent in
    this._closeDogSelect();
    if (ret === 'switch') {                              // manual switch — costs a turn
      if (idx === this.activeIdx) return this._toMenu();
      return this._switchDog(idx);
    }
    if (ret === 'switchfree') {                          // free pre-round swap — no turn
      if (idx === this.activeIdx) return this._toMenu();
      return this._commitDominate(idx);
    }
    if (ret === 'trainer') return this._commitDominate(idx, () => this._sendOutDog());   // your dog in, then theirs
    this._commitDominate(idx);                           // mode / catch / forced send-in
  }
  // Swap the active dog mid-battle — costs your turn (the opponent gets a free hit).
  _switchDog(idx) {
    const out = this.dogName;
    this.activeIdx = idx;
    this.dogName = GameState.party[idx].name;
    this._showDogInfo(true);   // shows this dog's persisted nerve (not reset)
    this._slideToDominate();
    this._narrate([{ speaker: '', text: `${out} steps back — go, ${this.dogName}!` }], () => this._wildRetaliate());
  }
  _closeDogSelect() {
    if (this.selUI) { this.selUI.destroy(true); this.selUI = null; }
  }

  _finish(result, data) {
    if (this.state === 'done') return;
    this.state = 'done';
    this.cameras.main.fadeOut(250);
    this.cameras.main.once('camerafadeoutcomplete', () => this.args.onResolve && this.args.onResolve(result, data));
  }

  // ── Visuals ────────────────────────────────────────────────────────────────
  _drawBackground() {
    const g = this.add.graphics().setDepth(0);
    g.fillGradientStyle(0xe9f4ed, 0xe9f4ed, 0xc4e6cf, 0xc4e6cf, 1);
    g.fillRect(0, 0, W, H);
    g.fillStyle(0xffffff, 0.12);
    for (let y = 6; y < 196; y += 9) g.fillRect(0, y, W, 3);
    g.fillStyle(0xaedcb8, 0.4); g.fillRect(0, 150, W, 8);
    const plat = (p) => {
      g.fillStyle(0x6aa44c, 1); g.fillEllipse(p.cx, p.cy, p.rx, p.ry);
      g.fillStyle(0x8ac26a, 1); g.fillEllipse(p.cx, p.cy - p.ry * 0.22, p.rx * 0.9, p.ry * 0.55);
    };
    plat(WILD.plat); plat(HERO.plat);
  }

  _trimTexture(srcKey, dstKey) {
    if (this.textures.exists(dstKey)) return dstKey;
    const img = this.textures.get(srcKey).getSourceImage();
    const w = img.width, h = img.height;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0);
    let data; try { data = ctx.getImageData(0, 0, w, h).data; } catch (_) { return srcKey; }
    let minx = w, miny = h, maxx = -1, maxy = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
      if (data[(y * w + x) * 4 + 3] > 12) { if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
    if (maxx < 0) return srcKey;
    const tw = maxx - minx + 1, th = maxy - miny + 1;
    const out = document.createElement('canvas'); out.width = tw; out.height = th;
    out.getContext('2d').drawImage(cv, minx, miny, tw, th, 0, 0, tw, th);
    this.textures.addCanvas(dstKey, out);
    return dstKey;
  }

  _drawWildInfo() {
    const x = 14, y = 16, w = 196, h = 40;
    const g = this.add.graphics().setDepth(5);
    g.fillStyle(0xf5f0e0, 1); g.fillRoundedRect(x, y, w, h, 5);
    g.lineStyle(2, 0x2a2a3a, 1); g.strokeRoundedRect(x, y, w, h, 5);
    const t1 = this.add.text(x + 8, y + 6, this.breed, { fontFamily: FONT, fontSize: '7px', color: '#1a1a2e', padding: { top: 2 } }).setDepth(6);
    const t2 = this.add.text(x + 8, y + 22, 'SCARE', { fontFamily: FONT, fontSize: '6px', color: '#a04030', padding: { top: 2 } }).setDepth(6);
    this._scareBar = { x: x + 52, y: y + 24, w: 130, h: 7 };
    this.scareGfx = this.add.graphics().setDepth(6);
    this._wildBreedText = t1;
    this._wildInfo = [g, t1, t2, this.scareGfx];
    this._updateScare();
  }
  _showWildInfo(v) { this._wildInfo.forEach(o => o.setVisible(v)); }
  _setWildBreedText() { this._wildBreedText.setText(this.breed); }
  _updateScare() { this._animBar(this.scareGfx, this._scareBar, this.scare); }

  _drawDogInfo() {
    const x = 268, y = 196, w = 196, h = 40;
    this.dogInfoGfx = this.add.graphics().setDepth(5).setVisible(false);
    this.dogInfoGfx.fillStyle(0xf5f0e0, 1); this.dogInfoGfx.fillRoundedRect(x, y, w, h, 5);
    this.dogInfoGfx.lineStyle(2, 0x2a2a3a, 1); this.dogInfoGfx.strokeRoundedRect(x, y, w, h, 5);
    this.dogNameText = this.add.text(x + 8, y + 6, '', { fontFamily: FONT, fontSize: '7px', color: '#1a1a2e', padding: { top: 2 } }).setDepth(6).setVisible(false);
    this.dogNerveLabel = this.add.text(x + 8, y + 22, 'NERVE', { fontFamily: FONT, fontSize: '6px', color: '#3060a0', padding: { top: 2 } }).setDepth(6).setVisible(false);
    this._nerveBar = { x: x + 52, y: y + 24, w: 130, h: 7 };
    this.nerveGfx = this.add.graphics().setDepth(6).setVisible(false);
  }
  _showDogInfo(v) {
    this.dogInfoGfx.setVisible(v); this.dogNameText.setVisible(v).setText(this.dogName);
    this.dogNerveLabel.setVisible(v); this.nerveGfx.setVisible(v);
    if (v) { this._nerveBar._shown = this.nerve; this._updateNerve(); }   // snap to this dog's nerve on show
  }
  _updateNerve() { this._animBar(this.nerveGfx, this._nerveBar, this.nerve); }

  _bar(gfx, b, val) {
    gfx.clear();
    gfx.fillStyle(0x000000, 0.25); gfx.fillRect(b.x, b.y, b.w, b.h);
    const pct = Phaser.Math.Clamp(val / 100, 0, 1);
    const col = pct < 0.5 ? 0x6cc24a : (pct < 0.8 ? 0xe0a040 : 0xd03030);   // color by shown value
    gfx.fillStyle(col, 1); gfx.fillRect(b.x, b.y, b.w * pct, b.h);
    gfx.lineStyle(1, 0x2a2a3a, 1); gfx.strokeRect(b.x, b.y, b.w, b.h);
  }
  // Tween the fill from its shown value to the target, redrawing (and recoloring) each frame.
  _animBar(gfx, b, target) {
    if (b._shown == null) b._shown = target;   // first draw snaps
    if (b._tween) b._tween.stop();
    const s = { v: b._shown };
    b._tween = this.tweens.add({
      targets: s, v: target, duration: 300, ease: 'Quad.easeOut',
      onUpdate: () => { b._shown = s.v; this._bar(gfx, b, s.v); },
      onComplete: () => { b._shown = target; this._bar(gfx, b, target); },
    });
  }

  // ── Dynamic menu (2 cols x up to 3 rows) ───────────────────────────────────
  _buildMenu() {
    const panel = (g, x) => {
      g.fillStyle(0x000000, 0.25); g.fillRoundedRect(x + 3, 251, 228, 64, 6);
      g.fillStyle(0xf5f0e0, 1);    g.fillRoundedRect(x, 248, 228, 64, 6);
      g.lineStyle(3, 0x2040a0, 1); g.strokeRoundedRect(x, 248, 228, 64, 6);
      g.lineStyle(1, 0x6878c8, 1); g.strokeRoundedRect(x + 4, 252, 220, 56, 4);
    };
    this.menuGfx = this.add.graphics().setDepth(20).setVisible(false);
    panel(this.menuGfx, 244);
    this.promptGfx = this.add.graphics().setDepth(20).setVisible(false);
    this.promptGfx.fillStyle(0x000000, 0.25); this.promptGfx.fillRoundedRect(11, 251, 230, 64, 6);
    this.promptGfx.fillStyle(0xf5f0e0, 1);     this.promptGfx.fillRoundedRect(8, 248, 230, 64, 6);
    this.promptGfx.lineStyle(3, 0x2040a0, 1);  this.promptGfx.strokeRoundedRect(8, 248, 230, 64, 6);
    this.promptGfx.lineStyle(1, 0x6878c8, 1);  this.promptGfx.strokeRoundedRect(12, 252, 222, 56, 4);
    this.promptText = this.add.text(22, 264, '', { fontFamily: FONT, fontSize: '8px', color: '#1a1a2e', lineSpacing: 6, padding: { top: 2 } }).setDepth(21).setVisible(false);
    // 2x2 page — at most 4 options visible; more options paginate.
    this._slotPos = [[272, 262], [376, 262], [272, 288], [376, 288]];
    this.menuTexts = this._slotPos.map(([x, y]) => this.add.text(x, y, '', { fontFamily: FONT, fontSize: '8px', color: '#1a1a2e', padding: { top: 2 } }).setDepth(21).setVisible(false));
    this.cursor = this.add.text(0, 0, '▶', { fontFamily: FONT, fontSize: '8px', color: '#2040a0', padding: { top: 2 } }).setDepth(21).setVisible(false);
    // Edge carets indicate more pages above / below.
    this.caretUp   = this.add.text(460, 250, '▲', { fontFamily: FONT, fontSize: '12px', color: '#2040a0', padding: { top: 2 } }).setOrigin(0.5, 0).setDepth(21).setVisible(false);
    this.caretDown = this.add.text(460, 305, '▼', { fontFamily: FONT, fontSize: '12px', color: '#2040a0', padding: { top: 2 } }).setOrigin(0.5, 1).setDepth(21).setVisible(false);
  }
  _setMenu(opts, prompt) { this.opts = opts; this.sel = 0; this.promptText.setText(prompt); this._renderMenu(); }
  _renderMenu() {
    const PER = 4, page = Math.floor(this.sel / PER), first = page * PER;
    this.menuTexts.forEach((t, i) => {
      const oi = first + i;
      if (oi < this.opts.length) { const lbl = this.opts[oi].label; t.setText(typeof lbl === 'function' ? lbl() : lbl).setVisible(this._menuVisible); }
      else t.setVisible(false);
    });
    const pages = Math.ceil(this.opts.length / PER);
    this.caretUp.setVisible(this._menuVisible && page > 0);
    this.caretDown.setVisible(this._menuVisible && page < pages - 1);
    if (this._menuVisible) { const t = this.menuTexts[this.sel - first]; this.cursor.setPosition(t.x - 12, t.y).setVisible(true); }
  }
  _showMenu(v) {
    this._menuVisible = v;
    this.menuGfx.setVisible(v); this.promptGfx.setVisible(v); this.promptText.setVisible(v);
    if (v) this._renderMenu();
    else { this.cursor.setVisible(false); this.caretUp.setVisible(false); this.caretDown.setVisible(false); this.menuTexts.forEach(t => t.setVisible(false)); }
  }
  _move(dx, dy) {
    if (this.state === 'dogselect') { if (dy) this._moveDog(dy); return; }
    if (this.state === 'nickprompt') { if (dy) { this.nickSel = Phaser.Math.Clamp(this.nickSel + dy, 0, 1); this._renderNickCursor(); } return; }
    if (this.state !== 'menu') return;
    const n = this.opts.length, rows = Math.ceil(n / 2);
    let col = this.sel % 2, row = Math.floor(this.sel / 2);
    col = Phaser.Math.Clamp(col + dx, 0, 1);
    row = Phaser.Math.Clamp(row + dy, 0, rows - 1);
    this.sel = Math.min(row * 2 + col, n - 1);
    this._renderMenu();   // page view + cursor follow the selection
  }

  _narrate(lines, onDone) {
    this.state = 'narrating';
    let i = 0;
    const next = () => {
      if (i >= lines.length) { this.dlg.hide(); onDone && onDone(); return; }
      const l = lines[i++]; this.dlg.show(l.speaker, l.text, next);
    };
    next();
  }
  _rand(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

  // ── Name entry ─────────────────────────────────────────────────────────────
  _buildNameEntry() {
    const y = 232;
    this.namePanel = this.add.graphics().setDepth(22).setVisible(false);
    this.namePanel.fillStyle(0xf5f0e0, 1); this.namePanel.fillRoundedRect(8, y, 464, 80, 5);
    this.namePanel.lineStyle(3, 0x2040a0, 1); this.namePanel.strokeRoundedRect(8, y, 464, 80, 5);
    this.namePrompt = this.add.text(22, y + 12, '', { fontFamily: FONT, fontSize: '8px', color: '#1a1a2e', padding: { top: 3 } }).setDepth(23).setVisible(false);
    this.nameInput = this.add.text(40, y + 40, '', { fontFamily: FONT, fontSize: '11px', color: '#1a1a2e', padding: { top: 3 } }).setDepth(23).setVisible(false);
    this.nameCaret = this.add.text(40, y + 40, '_', { fontFamily: FONT, fontSize: '11px', color: '#2040a0', padding: { top: 3 } }).setDepth(23).setVisible(false);
    this.nameHint = this.add.text(22, y + 64, 'Type a name  •  Enter to confirm', { fontFamily: FONT, fontSize: '6px', color: '#8a8a9a', padding: { top: 2 } }).setDepth(23).setVisible(false);
    this.caretBlink = this.tweens.add({ targets: this.nameCaret, alpha: 0.1, duration: 450, yoyo: true, repeat: -1, paused: true });
  }
  _showNameEntry(v) {
    [this.namePanel, this.namePrompt, this.nameInput, this.nameCaret, this.nameHint].forEach(o => o.setVisible(v));
    if (v) this.caretBlink.restart(); else { this.caretBlink.pause(); this.nameCaret.setAlpha(1); }
  }
  // Pokémon-style: center the caught dog, then ask Yes/No to nickname it.
  _promptNickname() {
    this.state = 'nickprompt';
    this.nickSel = 0;                       // 0 = Yes, 1 = No
    this._showMenu(false); this.dlg.hide();

    // Cover the battle field with a calm gradient + the caught dog, centered.
    this.catchCover = this.add.graphics().setDepth(15);
    this.catchCover.fillGradientStyle(0xeaf4ef, 0xeaf4ef, 0xd6ece1, 0xd6ece1, 1);
    this.catchCover.fillRect(0, 0, W, H);
    const dogTex = this._trimTexture(this.wildKey, this.wildKey + '_t');
    this.catchDog = this.add.image(W / 2, 120, dogTex).setOrigin(0.5, 0.5).setDepth(16);
    this._fit(this.catchDog, 200, 180);

    this.nickUI = this.add.container(0, 0).setDepth(22);
    // Prompt box (bottom), matching the dialogue box style.
    const pg = this.add.graphics();
    pg.fillStyle(0x000000, 0.3); pg.fillRoundedRect(11, 235, 464, 80, 5);
    pg.fillStyle(0xf5f0e0, 1);   pg.fillRoundedRect(8, 232, 464, 80, 5);
    pg.lineStyle(3, 0x2040a0, 1); pg.strokeRoundedRect(8, 232, 464, 80, 5);
    this.nickUI.add(pg);
    this.nickUI.add(this.add.text(22, 252, `Give a nickname to the\ncaptured ${this.breed.toUpperCase()}?`,
      { fontFamily: FONT, fontSize: '9px', color: '#1a1a2e', lineSpacing: 8, padding: { top: 3 } }));

    // Yes/No box (right side).
    const bx = 356, by = 150, bw = 104, bh = 70;
    const yg = this.add.graphics();
    yg.fillStyle(0x000000, 0.3); yg.fillRoundedRect(bx + 3, by + 3, bw, bh, 5);
    yg.fillStyle(0xf5f0e0, 1);   yg.fillRoundedRect(bx, by, bw, bh, 5);
    yg.lineStyle(3, 0x2040a0, 1); yg.strokeRoundedRect(bx, by, bw, bh, 5);
    this.nickUI.add(yg);
    this._nickRows = [
      { label: 'Yes', y: by + 16 },
      { label: 'No',  y: by + 40 },
    ];
    this._nickRows.forEach((row, i) => {
      this.nickUI.add(this.add.text(bx + 34, row.y, row.label,
        { fontFamily: FONT, fontSize: '11px', color: '#1a1a2e', padding: { top: 3 } }));
      const z = this.add.rectangle(bx + 8, row.y - 4, bw - 16, 24, 0xffffff, 0).setOrigin(0, 0)
        .setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => { this.nickSel = i; this._confirmNick(); });
      this.nickUI.add(z);
    });
    this._nickCursor = this.add.text(bx + 16, 0, '▶', { fontFamily: FONT, fontSize: '9px', color: '#2040a0', padding: { top: 3 } });
    this.nickUI.add(this._nickCursor);
    this._renderNickCursor();
  }
  _renderNickCursor() {
    this._nickCursor.setY(this._nickRows[this.nickSel].y);
  }
  _confirmNick() {
    const yes = this.nickSel === 0;
    this.nickUI.destroy(true); this.nickUI = null;   // cover + centered dog stay
    if (yes) this._startNaming();
    else this._finish('caught', { name: this.breed });
  }

  _startNaming() {
    this.state = 'naming'; this.nameStr = '';
    this._showMenu(false); this.dlg.hide();
    this.namePrompt.setText(`Name the ${this.breed.toUpperCase()}:`);
    this._renderName(); this._showNameEntry(true);
  }
  _renderName() { this.nameInput.setText(this.nameStr); this.nameCaret.x = 40 + this.nameInput.width + 2; }
  _onNameKey(e) {
    if (this.state !== 'naming') return;
    const k = e.key;
    if (k === 'Enter') { e.preventDefault?.(); return this._confirmName(); }
    if (k === 'Backspace') { e.preventDefault?.(); this.nameStr = this.nameStr.slice(0, -1); return this._renderName(); }
    if (k === ' ') { e.preventDefault?.(); if (this.nameStr.length && this.nameStr.length < MAX_NAME) this.nameStr += ' '; return this._renderName(); }
    if (k.length === 1 && /[A-Za-z'\-]/.test(k) && this.nameStr.length < MAX_NAME) { this.nameStr += k; this._renderName(); }
  }
  _confirmName() {
    const name = this.nameStr.trim() || this.breed;
    this._showNameEntry(false);
    this._finish('caught', { name });
  }

  _fit(img, maxW, maxH) { img.setScale(Math.min(maxW / img.width, maxH / img.height)); }
}
