import Phaser from 'phaser';
import HomeScene from './scenes/HomeScene.js';
import { initDevTools, parseLaunchParams, devEnabled } from './dev/devTools.js';

const W = 480, H = 320;

const config = {
  type: Phaser.AUTO,
  pixelArt: true,
  roundPixels: true,
  backgroundColor: '#000000',
  width: W,
  height: H,
  scale: { mode: Phaser.Scale.NONE, width: W, height: H },
  scene: [HomeScene],
};

const game = new Phaser.Game(config);
if (import.meta.env?.DEV) window.__game = game;  // debug handle in dev only

// Dev tools + URL deep-linking (?scene=…&skipIntro=1, ?dev=1)
if (devEnabled()) {
  game.events.once(Phaser.Core.Events.READY, () => {
    initDevTools(game);
    const launch = parseLaunchParams();
    if (launch) {
      game.scene.getScenes(true).forEach(s => s.scene.stop());
      game.scene.start(launch.scene, launch.data);
    }
  });
}

function resize() {
  const canvas = document.querySelector('canvas');
  if (!canvas) return;

  // Use a sensible minimum so a broken/1px viewport doesn't squish us
  const vw = Math.max(window.innerWidth,  W);
  const vh = Math.max(window.innerHeight, H);
  const scale = Math.min(vw / W, vh / H);
  const sw = Math.round(W * scale);
  const sh = Math.round(H * scale);

  Object.assign(canvas.style, {
    position: 'fixed',
    width:    `${sw}px`,
    height:   `${sh}px`,
    left:     `${Math.round((vw - sw) / 2)}px`,
    top:      `${Math.round((vh - sh) / 2)}px`,
  });
}

window.addEventListener('resize', resize);
game.events.once(Phaser.Core.Events.READY, () => resize());
