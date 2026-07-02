import Phaser from 'phaser';
import TitleScene from './scenes/TitleScene.js';
import HomeScene from './scenes/HomeScene.js';
import NeighborhoodScene from './scenes/NeighborhoodScene.js';
import ParkScene from './scenes/ParkScene.js';
import CatchScene from './scenes/CatchScene.js';
import MenuScene from './scenes/MenuScene.js';
import ShelterExteriorScene from './scenes/ShelterExteriorScene.js';
import ShelterInteriorScene from './scenes/ShelterInteriorScene.js';
import NameDogScene from './scenes/NameDogScene.js';
import CreditsScene from './scenes/CreditsScene.js';
import { GameState } from './gameState.js';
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
  scene: [TitleScene, HomeScene, NeighborhoodScene, ParkScene, CatchScene, MenuScene, ShelterExteriorScene, ShelterInteriorScene, NameDogScene, CreditsScene],
};

let game;

// Wait for the pixel font to load before starting Phaser, so text is never
// measured/rendered with a fallback font (which causes top-clipping until the
// real font swaps in). Falls back to a 3s timeout if the font can't load.
async function waitForFont() {
  if (!document.fonts || !document.fonts.load) return;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('16px "Press Start 2P"'),
        document.fonts.load('8px "Press Start 2P"'),
      ]).then(() => document.fonts.ready),
      new Promise(res => setTimeout(res, 3000)),
    ]);
  } catch (_) { /* offline / font blocked — start anyway */ }
}

function hideLoading() {
  const el = document.getElementById('loading');
  if (el) el.classList.add('hidden');   // keep in the DOM so it can be reshown between scenes
}
function showLoading() {
  const el = document.getElementById('loading');
  if (el) el.classList.remove('hidden');
}

async function boot() {
  await waitForFont();
  game = new Phaser.Game(config);
  window.__game = game; window.__gs = GameState;  // debug handles (kept in the deployed build too)

  // Show the loading screen while a scene loads its assets; hide it once the
  // scene has built its content. Reused between scenes (e.g. title -> game).
  window.addEventListener('game-loading', showLoading);
  window.addEventListener('game-scene-ready', hideLoading);
  // Safety net: never let the initial loading screen linger.
  setTimeout(hideLoading, 6000);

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

  game.events.once(Phaser.Core.Events.READY, () => resize());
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
boot();
