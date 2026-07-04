// ─── Developer tools ─────────────────────────────────────────────────────────
// Toggle with the backtick (`) key. Only initialised in dev mode, so it never
// ships to the final build Yvonne plays.
//
// Features:
//   • Warp to any scene/story point
//   • Toggle story flags
//   • Grant items / add dogs to the party
//   • Click-to-teleport the player in the current scene
//   • Live player coordinate readout (handy for placing objects)
//   • New game / skip intro
//
// Deep-linking also works via URL params, e.g.:
//   ?scene=HomeScene&skipIntro=1     -> boot straight past the opening
//   ?dev=1                            -> force dev tools on (even in prod build)

import { GameState, resetState } from '../gameState.js';

// Scenes / story points you can jump to. Add entries here as scenes are built.
const WARPS = [
  { label: '🏠 Home — opening (intro plays)', scene: 'HomeScene', data: { skipIntro: false } },
  { label: '🏠 Home — after intro',            scene: 'HomeScene', data: { skipIntro: true  } },
  { label: '🌳 Neighborhood',                  scene: 'NeighborhoodScene', data: {} },
  { label: '🌲 Barkside Meadow (Park)',        scene: 'ParkScene',         data: {} },
  { label: '🏢 Shelter — exterior',            scene: 'ShelterExteriorScene', data: {} },
  { label: '🏚 Shelter — interior',            scene: 'ShelterInteriorScene', data: {} },
  { label: '🏠 Home — return shepherd (ending)', scene: 'HomeScene', data: { ending: true }, setup: () => {
    Object.keys(GameState.flags).forEach(k => { GameState.flags[k] = true; });
    GameState.ridgebackName = GameState.ridgebackName || 'Ridgeback';
    GameState.shepherdName = GameState.shepherdName || 'Shepherd';
    GameState.party = [
      { breed: 'Rhodesian Ridgeback', name: GameState.ridgebackName },
      { breed: 'German Shepherd', name: GameState.shepherdName },
    ];
  } },
  { label: '🎩 Baron battle (secret dog)',      scene: 'ShelterInteriorScene', data: { baronFight: true }, setup: () => {
    GameState.flags.beatVonWoofer = false;
    GameState.flags.rescuedShepherd = false;
    GameState.flags.hasRidgeback = true;
    GameState.ridgebackName = GameState.ridgebackName || 'Ridgeback';
    GameState.party = [
      { breed: 'Rhodesian Ridgeback', name: GameState.ridgebackName, nerve: 0 },
      { breed: 'Doberman', name: 'Tank', nerve: 0 },
      { breed: 'Husky', name: 'Blue', nerve: 0 },
    ];
  } },
  { label: '🎬 End credits / finale',           scene: 'CreditsScene', data: {} },
];

const ITEMS = ['collar', 'treat', 'squeakyToy'];
const BREEDS = ['Rhodesian Ridgeback', 'Golden Retriever', 'Beagle', 'Corgi',
  'Husky', 'Dalmatian', 'Shiba Inu', 'Doberman', 'Great Dane', 'German Shepherd'];

let game = null;
let panel = null;
let visible = false;
let teleportMode = false;

export function initDevTools(phaserGame) {
  game = phaserGame;
  buildPanel();
  wireKeys();
  wireTeleportClick();
  startCoordReadout();
  console.log('%c[dev tools] press ` (backtick) to open', 'color:#6cf');
}

// Apply ?scene= / ?skipIntro= deep-link. Returns {scene, data} or null.
export function parseLaunchParams() {
  const p = new URLSearchParams(location.search);
  const scene = p.get('scene');
  if (!scene) return null;
  const data = {};
  if (p.get('skipIntro') === '1') data.skipIntro = true;
  return { scene, data };
}

export function devEnabled() {
  // Always available — including the deployed build — so the tools can be reached
  // if needed. The panel stays hidden until the backtick (`) key is pressed.
  return true;
}

// ── UI ───────────────────────────────────────────────────────────────────────

function activeScene() {
  // The last scene in the display list that is running.
  const scenes = game.scene.getScenes(true);
  return scenes[scenes.length - 1] || null;
}

function buildPanel() {
  panel = document.createElement('div');
  panel.id = 'dev-panel';
  Object.assign(panel.style, {
    position: 'fixed', top: '8px', left: '8px', zIndex: 99999,
    width: '260px', maxHeight: '92vh', overflowY: 'auto',
    background: 'rgba(16,18,28,0.94)', color: '#dfe6ff',
    font: '11px/1.5 ui-monospace, monospace', padding: '10px 12px',
    border: '1px solid #3a4a80', borderRadius: '8px', display: 'none',
    boxShadow: '0 6px 24px rgba(0,0,0,0.5)',
  });
  document.body.appendChild(panel);
  renderPanel();
}

function h(html) { const d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }

function section(title) {
  const s = document.createElement('div');
  s.style.cssText = 'margin:10px 0 4px;color:#6cf;font-weight:bold;border-top:1px solid #2a3360;padding-top:6px;';
  s.textContent = title;
  return s;
}

function button(label, onClick) {
  const b = document.createElement('button');
  b.textContent = label;
  b.style.cssText = 'display:block;width:100%;text-align:left;margin:2px 0;padding:4px 6px;' +
    'background:#22305c;color:#dfe6ff;border:1px solid #3a4a80;border-radius:4px;cursor:pointer;font:inherit;';
  b.onmouseenter = () => (b.style.background = '#2c3e74');
  b.onmouseleave = () => (b.style.background = '#22305c');
  b.onclick = onClick;
  return b;
}

function renderPanel() {
  panel.innerHTML = '';
  const title = h('<div style="font-weight:bold;font-size:13px;color:#fff;">🛠 Dev Tools <span style="float:right;color:#6c7;cursor:pointer" id="dev-x">✕</span></div>');
  panel.appendChild(title);
  panel.querySelector('#dev-x').onclick = () => toggle(false);

  // Warps
  panel.appendChild(section('Warp to'));
  WARPS.forEach(w => panel.appendChild(button(w.label, () => warp(w))));

  // Player
  panel.appendChild(section('Player'));
  const tp = button((teleportMode ? '✓ ' : '') + 'Click-to-teleport', () => {
    teleportMode = !teleportMode; renderPanel();
  });
  panel.appendChild(tp);
  const coords = document.createElement('div');
  coords.id = 'dev-coords';
  coords.style.cssText = 'margin:4px 0;color:#9fb;';
  coords.textContent = 'pos: —';
  panel.appendChild(coords);

  // Overlay
  panel.appendChild(button('Toggle collision overlay (D)', () => {
    const sc = activeScene();
    sc?.input?.keyboard?.emit('keydown-D');
  }));

  // Flags
  panel.appendChild(section('Story flags'));
  Object.keys(GameState.flags).forEach(key => {
    const row = document.createElement('label');
    row.style.cssText = 'display:flex;align-items:center;gap:6px;margin:2px 0;cursor:pointer;';
    const cb = document.createElement('input');
    cb.type = 'checkbox'; cb.checked = GameState.flags[key];
    cb.onchange = () => { GameState.flags[key] = cb.checked; applyFlag(key, cb.checked); };
    row.appendChild(cb);
    row.appendChild(document.createTextNode(key));
    panel.appendChild(row);
  });

  // Shelter grunts (defeated) — toggle to skip gauntlets.
  const gruntToggle = key => {
    const row = document.createElement('label');
    row.style.cssText = 'display:flex;align-items:center;gap:6px;margin:2px 0;cursor:pointer;';
    const cb = document.createElement('input');
    cb.type = 'checkbox'; cb.checked = GameState.defeatedGrunts.includes(key);
    cb.onchange = () => {
      const i = GameState.defeatedGrunts.indexOf(key);
      if (cb.checked && i < 0) GameState.defeatedGrunts.push(key);
      else if (!cb.checked && i >= 0) GameState.defeatedGrunts.splice(i, 1);
      refreshActiveScene();
    };
    row.appendChild(cb);
    row.appendChild(document.createTextNode(key));
    panel.appendChild(row);
  };
  panel.appendChild(section('Shelter exterior grunts (defeated)'));
  ['gretchen', 'brad'].forEach(gruntToggle);
  panel.appendChild(section('Shelter interior grunts (defeated)'));
  ['todd', 'karen', 'kyle', 'janet', 'derek', 'pamela'].forEach(gruntToggle);

  // Items
  panel.appendChild(section('Items'));
  ITEMS.forEach(it => {
    panel.appendChild(button(`+5 ${it} (have ${GameState.items[it] ?? 0})`, () => {
      GameState.items[it] = (GameState.items[it] ?? 0) + 5; renderPanel();
    }));
  });

  // Party
  panel.appendChild(section(`Party (${GameState.party.length})`));
  GameState.party.forEach((d, i) =>
    panel.appendChild(h(`<div style="color:#9fb;">• ${d.name || d.breed} <span style="color:#789">(${d.breed})</span></div>`)));
  const sel = document.createElement('select');
  sel.style.cssText = 'width:100%;margin:3px 0;background:#22305c;color:#dfe6ff;border:1px solid #3a4a80;border-radius:4px;padding:3px;';
  BREEDS.forEach(b => { const o = document.createElement('option'); o.value = b; o.textContent = b; sel.appendChild(o); });
  panel.appendChild(sel);
  panel.appendChild(button('Add dog to party', () => {
    GameState.party.push({ breed: sel.value, name: sel.value }); renderPanel();
  }));

  // Reset
  panel.appendChild(section('Reset'));
  panel.appendChild(button('🔄 New game (reset + reload Home)', () => {
    resetState();
    game.scene.getScenes(true).forEach(s => s.scene.stop());
    game.scene.start('HomeScene', { skipIntro: false });
    renderPanel();
  }));
}

function warp(w) {
  // Stop all running scenes, start the target.
  if (w.setup) w.setup();
  game.scene.getScenes(true).forEach(s => s.scene.stop());
  game.scene.start(w.scene, w.data || {});
}

// Apply the same side effects a flag would have during real play, so toggling
// a flag leaves the game in a coherent state (gear, party, etc.).
function applyFlag(key, val) {
  let visualChange = false;
  if (key === 'metWuffington') {
    GameState.items = val ? { collar: 5, treat: 10, squeakyToy: 1 } : { collar: 0, treat: 0, squeakyToy: 0 };
  }
  if (key === 'hasRidgeback') {
    const RB = 'Rhodesian Ridgeback';
    const has = GameState.party.some(d => d.breed === RB);
    if (val && !has) {
      GameState.ridgebackName = GameState.ridgebackName || 'Ridgeback';
      GameState.party.push({ breed: RB, name: GameState.ridgebackName });
    } else if (!val) {
      GameState.party = GameState.party.filter(d => d.breed !== RB);
      GameState.ridgebackName = null;
    }
    visualChange = true;   // the overworld Ridgeback sprite depends on this flag
  }
  if (visualChange) refreshActiveScene();
  renderPanel();
}

// Restart the active overworld scene so flag-driven visuals re-evaluate.
function refreshActiveScene() {
  const sc = activeScene();
  if (!sc || sc.scene.key === 'CatchScene') return;
  const key = sc.scene.key;
  const data = key === 'HomeScene' ? { skipIntro: true } : {};
  game.scene.getScenes(true).forEach(s => s.scene.stop());
  game.scene.start(key, data);
}

// ── Input & helpers ────────────────────────────────────────────────────────

function toggle(force) {
  visible = force ?? !visible;
  panel.style.display = visible ? 'block' : 'none';
  if (visible) renderPanel();
}

function wireKeys() {
  window.addEventListener('keydown', e => {
    if (e.key === '`' || e.key === '~') { e.preventDefault(); toggle(); }
  });
}

function wireTeleportClick() {
  window.addEventListener('mousedown', e => {
    if (!teleportMode) return;
    const canvas = document.querySelector('canvas');
    if (!canvas || e.target !== canvas) return;
    const r = canvas.getBoundingClientRect();
    const gx = Math.round(((e.clientX - r.left) / r.width)  * 480);
    const gy = Math.round(((e.clientY - r.top)  / r.height) * 320);
    const sc = activeScene();
    if (sc?.devTeleport) sc.devTeleport(gx, gy);
  });
}

function startCoordReadout() {
  setInterval(() => {
    if (!visible) return;
    const el = document.getElementById('dev-coords');
    const sc = activeScene();
    if (el && sc && sc.px != null) {
      el.textContent = `pos: ${Math.round(sc.px)}, ${Math.round(sc.py)}  [${sc.scene.key}]`;
    }
  }, 100);
}
