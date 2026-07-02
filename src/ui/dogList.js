// Shared dog-list rendering used by both the pause menu (Dogs view) and the
// dominate dog-select screen, so they look identical. Portraits are the 64x64
// `menu_<stem>` art (no resize); falls back to a placeholder if missing.

const FONT = '"Press Start 2P", monospace';
const INK = '#1a1a2e', SUB = '#5a5a68', MAIN_HEX = '#2040a0';
const MAIN = 0x2040a0, LIGHT = 0x6878c8;

export const DOG_PORTRAIT = 64;
export const VISIBLE_DOGS = 4;

// breed -> asset folder/key stem.
export const BREED_KEY = {
  'Rhodesian Ridgeback': 'rhodesian', 'Golden Retriever': 'golden', 'Beagle': 'beagle',
  'Corgi': 'corgi', 'Husky': 'husky', 'Dalmatian': 'dalmation', 'Shiba Inu': 'shiba',
  'Doberman': 'doberman', 'Great Dane': 'dane', 'German Shepherd': 'shepherd',
};

// Stems with delivered portrait art.
const PORTRAIT_STEMS = ['rhodesian', 'golden', 'beagle', 'corgi', 'husky', 'dalmation', 'shiba', 'doberman', 'dane', 'shepherd'];

export function dogPortraitKey(breed) { return `menu_${BREED_KEY[breed] || ''}`; }

// Queue the 64x64 portrait textures (call in a scene's preload).
export function loadDogPortraits(scene) {
  PORTRAIT_STEMS.forEach(s => {
    const k = `menu_${s}`;
    if (!scene.textures.exists(k)) scene.load.image(k, `assets/images/dogs_menu/${s}_menu.png`);
  });
}

// Draw one 64x64 portrait (top-left at x,y) into `container`. Scale 1, no resize.
export function addDogPortrait(scene, container, x, y, dog) {
  const key = dogPortraitKey(dog.breed);
  if (scene.textures.exists(key)) {
    container.add(scene.add.image(x, y, key).setOrigin(0, 0));
    return;
  }
  const g = scene.add.graphics();
  g.fillStyle(0xffffff, 1); g.fillRoundedRect(x, y, DOG_PORTRAIT, DOG_PORTRAIT, 5);
  g.lineStyle(2, LIGHT, 1);  g.strokeRoundedRect(x, y, DOG_PORTRAIT, DOG_PORTRAIT, 5);
  container.add(g);
  container.add(scene.add.text(x + DOG_PORTRAIT / 2, y + DOG_PORTRAIT / 2, (dog.breed || '?')[0],
    { fontFamily: FONT, fontSize: '20px', color: MAIN_HEX, padding: { top: 3 } }).setOrigin(0.5));
}

// Draw a scrolling window of dog rows (portrait + name + breed, selection
// highlight) into `container`. opts: { party, sel, scroll, x, y, width, rows, onPick }.
export function drawDogList(scene, container, opts) {
  const { party, sel, scroll = 0, x, y, width, rows = VISIBLE_DOGS, onPick, disabled } = opts;
  const rowH = DOG_PORTRAIT, gap = 4;
  for (let r = 0; r < rows; r++) {
    const idx = scroll + r;
    if (idx >= party.length) break;
    const dog = party[idx];
    const ry = y + r * (rowH + gap);
    const off = disabled && disabled(idx);   // spent / unusable
    if (idx === sel) {
      const hg = scene.add.graphics();
      hg.fillStyle(LIGHT, 0.22); hg.fillRoundedRect(x - 6, ry - 3, width, rowH + 6, 5);
      hg.lineStyle(2, MAIN, 1);  hg.strokeRoundedRect(x - 6, ry - 3, width, rowH + 6, 5);
      container.add(hg);
    }
    addDogPortrait(scene, container, x, ry, dog);
    container.add(scene.add.text(x + DOG_PORTRAIT + 16, ry + 16, (dog.name || dog.breed) + (off ? '  (spent)' : ''),
      { fontFamily: FONT, fontSize: '11px', color: INK, padding: { top: 2 } }));
    container.add(scene.add.text(x + DOG_PORTRAIT + 16, ry + 38, dog.breed,
      { fontFamily: FONT, fontSize: '7px', color: SUB, padding: { top: 2 } }));
    if (off) container.list.slice(-3).forEach(o => o.setAlpha && o.setAlpha(0.4));
    if (onPick) {
      const z = scene.add.rectangle(x - 6, ry - 3, width, rowH + 6, 0xffffff, 0)
        .setOrigin(0, 0).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => onPick(idx));
      container.add(z);
    }
  }
}
