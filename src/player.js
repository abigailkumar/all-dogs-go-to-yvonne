// Shared Yvonne sprite config + animation setup, used by every scene she
// appears in so the spritesheet layout lives in one place.

export const SPRITE_KEY   = 'yvonne';
export const SPRITE_FW    = 40;
export const SPRITE_FH    = 40;
export const SPRITE_COLS  = 4;
export const SPRITE_SCALE = 1;   // art is authored at display size — no resize
export const WALK_SPEED   = 90;
export const RUN_SPEED    = 165;

// Idle-pose frame per facing = first frame of that direction's walk row.
export const IDLE_FRAME = { down: 0, up: 4, left: 8, right: 12 };

export function loadYvonne(scene) {
  scene.load.spritesheet(SPRITE_KEY, 'assets/images/yvonne.png', {
    frameWidth: SPRITE_FW, frameHeight: SPRITE_FH,
  });
}

export function createYvonneAnims(scene) {
  const mk = (key, row, count, rate) => {
    if (scene.anims.exists(key)) return;
    const start = row * SPRITE_COLS;
    scene.anims.create({
      key,
      frames: scene.anims.generateFrameNumbers(SPRITE_KEY, { start, end: start + count - 1 }),
      frameRate: rate,
      repeat: -1,
    });
  };
  mk('walk-down', 0, 4, 8);  mk('walk-up', 1, 4, 8);
  mk('walk-left', 2, 4, 8);  mk('walk-right', 3, 4, 8);
  mk('run-down', 4, 4, 12);  mk('run-up', 5, 4, 12);
  mk('run-left', 6, 4, 12);  mk('run-right', 7, 4, 12);
}
