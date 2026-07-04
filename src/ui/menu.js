// Shared pause-menu trigger for the overworld scenes. Adds a fixed menu button
// in the top-right and an ESC shortcut; both pause the scene and open MenuScene.

const W = 480;

export function attachMenu(scene) {
  const size = 24, pad = 8;
  const bx = W - pad - size, by = pad;

  const g = scene.add.graphics().setScrollFactor(0).setDepth(40);
  g.fillStyle(0x000000, 0.3);  g.fillRoundedRect(bx + 2, by + 2, size, size, 5);
  g.fillStyle(0xf5f0e0, 0.96); g.fillRoundedRect(bx, by, size, size, 5);
  g.lineStyle(2, 0x2040a0, 1);  g.strokeRoundedRect(bx, by, size, size, 5);
  for (let i = 0; i < 3; i++) {           // hamburger lines
    const yy = by + 8 + i * 4;
    g.lineBetween(bx + 6, yy, bx + size - 6, yy);
  }

  // Clickable zone, padded larger than the 24px icon so it's easy to hit.
  const hit = 12;
  scene.add.rectangle(bx - hit, 0, size + hit * 2, by + size + hit, 0xffffff, 0)
    .setOrigin(0, 0).setScrollFactor(0).setDepth(41)
    .setInteractive({ useHandCursor: true })
    .on('pointerdown', () => openMenu(scene));

  scene.input.keyboard.on('keydown-ESC', () => openMenu(scene));
}

function openMenu(scene) {
  if (scene.scene.isActive('MenuScene')) return;  // already open
  if (scene.dlgActive || scene._leaving || scene._cutscene || scene._encounter) return;  // not during dialogue / cutscenes / transitions
  scene.scene.pause();
  scene.scene.launch('MenuScene', { returnScene: scene.scene.key });
}
