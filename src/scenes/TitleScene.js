import Phaser from 'phaser';

// Title screen shown before the game. Any input starts the opening — and, just
// as importantly, that first user gesture unlocks the browser's audio context
// so music can play once we ship this to a browser.
const W = 480, H = 320;
const FONT = '"Press Start 2P", monospace';

export default class TitleScene extends Phaser.Scene {
  constructor() { super({ key: 'TitleScene' }); }

  preload() {
    if (!this.textures.exists('title_screen')) this.load.image('title_screen', 'assets/images/title_screen.png');
  }

  create() {
    // Scale down to fit, keeping the image's proportions; the black camera
    // background fills the letterbox above/below.
    const img = this.add.image(W / 2, H / 2, 'title_screen').setDepth(0);
    img.setScale(Math.min(W / img.width, H / img.height));

    const prompt = this.add.text(W / 2, H - 40, 'Press Space to Play', {
      fontFamily: FONT, fontSize: '16px', color: '#ffffff',
      stroke: '#000000', strokeThickness: 5, padding: { top: 4, bottom: 2 },
    }).setOrigin(0.5).setDepth(1);
    this.tweens.add({ targets: prompt, alpha: 0.15, duration: 600, yoyo: true, repeat: -1 });

    const start = () => {
      if (this._started) return;
      this._started = true;
      window.removeEventListener('keydown', keyStart);
      if (this.sound.locked) this.sound.unlock();   // unlock audio on the user gesture
      window.dispatchEvent(new Event('game-loading'));   // reshow the loading screen during the (audio-heavy) load
      this.scene.start('HomeScene', { skipIntro: false });
    };
    // Listen on window directly — Phaser's key events need canvas focus, which
    // isn't guaranteed before the first click on the title screen.
    const keyStart = (e) => {
      if (e.key === ' ' || e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); start(); }
    };
    window.addEventListener('keydown', keyStart);
    this.events.once('shutdown', () => window.removeEventListener('keydown', keyStart));
    this.input.once('pointerdown', start);

    window.dispatchEvent(new Event('game-scene-ready'));
  }
}
