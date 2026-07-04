// ─── Background music manager ────────────────────────────────────────────────
// One looping track at a time, held on the global sound manager so it survives
// scene transitions. Location changes fade out/in; battles switch immediately.
//
//   loadBgm(scene)               // queue all tracks (call in preload)
//   playBgm(scene, key, opts?)   // opts.fade (default true). key from TRACKS.
//   stopBgm()
//
// Fades are driven by the *calling* scene's tween manager (which is always alive),
// so the incoming scene can fade out the outgoing scene's track.

const VOL = 0.45;
const FADE_MS = 400;

export const TRACKS = {
  home:        'assets/audio/home_interior_music.mp3',
  neighborhood:'assets/audio/neighborhood_music.mp3',
  park:        'assets/audio/park_music.mp3',
  shelterExt:  'assets/audio/shelter_exterior_music.mp3',
  shelterInt:  'assets/audio/shelter_interior_music.mp3',
  wild:        'assets/audio/wild_battle_music.mp3',
  trainer:     'assets/audio/trainer_battle_music.mp3',
  baronEnter:  'assets/audio/baron_enters_music.mp3',
  alert:       'assets/audio/alert_music.mp3',
  baronBattle: 'assets/audio/baron_battle_music.mp3',
  caught:      'assets/audio/dog_caught.mp3',
  end1:        'assets/audio/end_music_1.mp3',
  end2:        'assets/audio/end_music_2.mp3',
};

// Per-track volume overrides (default VOL).
const VOLUMES = { shelterInt: 0.6 };
function trackVol(key) { return VOLUMES[key] ?? VOL; }

let current = null;   // { sound, key }

export function loadBgm(scene) {
  for (const k in TRACKS) if (!scene.cache.audio.exists(k)) scene.load.audio(k, TRACKS[k]);
}

export function playBgm(scene, key, opts = {}) {
  const fade = opts.fade !== false;
  if (current && current.key === key && current.sound.isPlaying) return;   // already on it
  if (!scene.cache.audio.exists(key)) return;

  const old = current;
  const target = trackVol(key);
  let snd;
  try { snd = scene.sound.add(key, { loop: true, volume: fade ? 0 : target }); }
  catch (e) { return; }
  snd.play();
  current = { sound: snd, key };

  if (fade) {
    scene.tweens.add({ targets: snd, volume: target, duration: FADE_MS });
    if (old && old.sound) {
      scene.tweens.add({
        targets: old.sound, volume: 0, duration: FADE_MS,
        onComplete: () => { try { old.sound.stop(); old.sound.destroy(); } catch (e) {} },
      });
    }
  } else if (old && old.sound) {
    try { old.sound.stop(); old.sound.destroy(); } catch (e) {}
  }
}

export function fadeOutBgm(scene, ms = 1200) {
  if (!current || !current.sound) return;
  const s = current.sound; current = null;
  scene.tweens.add({ targets: s, volume: 0, duration: ms, onComplete: () => { try { s.stop(); s.destroy(); } catch (e) {} } });
}

export function stopBgm() {
  if (current && current.sound) { try { current.sound.stop(); current.sound.destroy(); } catch (e) {} }
  current = null;
}
