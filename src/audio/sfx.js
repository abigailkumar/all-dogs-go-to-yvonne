// Shared one-shot sound effects. Load in a scene's preload with loadSfx(scene),
// then trigger with playSfx(scene, name). Respects the global mute toggle.

const SFX = {
  item:        'assets/audio/SFX/item_gained_SFX.mp3',
  sceneChange: 'assets/audio/SFX/scene_change_SFX.mp3',
  dogWhine:    'assets/audio/SFX/dog_whine_SFX.mp3',
  bdGrowl:     'assets/audio/SFX/bd_growl_SFX.mp3',   // big-dog growl
  sdGrowl:     'assets/audio/SFX/sd_growl_SFX.mp3',   // small-dog growl
  dogCollar:   'assets/audio/SFX/dog_collar_SFX.mp3',
  dogSoothe:   'assets/audio/SFX/dog_soothe_SFX.mp3',
  dogGreet:    'assets/audio/SFX/dog_greet_SFX.mp3',
  shove:       'assets/audio/SFX/shove_SFX.mp3',
  run:         'assets/audio/SFX/run_SFX.mp3',
  bdBark:      'assets/audio/SFX/bd_bark_SFX.mp3',   // big-dog entry bark
  sdBark:      'assets/audio/SFX/sd_bark_SFX.mp3',   // small-dog entry bark
  squeak:      'assets/audio/SFX/squeak_SFX.mp3',
  treat:       'assets/audio/SFX/treat_SFX.mp3',
  alert:       'assets/audio/SFX/alert_SFX.mp3',
};

export function loadSfx(scene) {
  for (const k in SFX) {
    const key = 'sfx_' + k;
    if (!scene.cache.audio.exists(key)) scene.load.audio(key, SFX[k]);
  }
}

export function playSfx(scene, name, config) {
  const key = 'sfx_' + name;
  if (scene.cache.audio.exists(key)) scene.sound.play(key, config);
}
