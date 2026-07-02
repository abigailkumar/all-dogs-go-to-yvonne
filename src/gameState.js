// ─── Central game state ──────────────────────────────────────────────────────
// Single source of truth for story progress, party, and inventory.
// Scenes read/write this so the dev tools can jump the player to any point.

export const GameState = {
  // Story flags — set as the player progresses. Dev menu can toggle these.
  flags: {
    introDone:         false, // Abigail's opening speech finished
    metWuffington:     false, // tutorial NPC met (gives starter gear)
    hasRidgeback:      false, // caught the starter Ridgeback
    parkFrightenedDog: false, // saw the frightened-dog cutscene in the park
    heardShelterRumor: false, // neighbourhood NPCs mentioned Pawsitive Futures
    enteredShelter:    false,
    beatVonWoofer:     false, // final boss defeated
    rescuedShepherd:   false, // legendary German Shepherd joined
    anAlive:           false, // wished AN the dino to life at the park fountain
  },

  // Dogs in the party. Each: { breed, name }
  party: [],

  // Breeds already caught (so they don't respawn in the overworld).
  caught: [],

  // Team Fur-ocket grunts already defeated (by id), so they don't refight.
  defeatedGrunts: [],

  // Inventory — starts empty; Mrs. Wuffington supplies the starter gear.
  items: {
    collar:     0,
    treat:      0,
    squeakyToy: 0,
  },

  // Player-chosen names
  ridgebackName: null,
  shepherdName:  null,

  // Misc running tallies
  houseTries: 0,   // neighbor-house "stop breaking in" counter (persists)
};

// Reset to a clean new-game state (used by dev "New game" action).
export function resetState() {
  GameState.flags = {
    introDone: false, metWuffington: false, hasRidgeback: false, parkFrightenedDog: false,
    heardShelterRumor: false, enteredShelter: false,
    beatVonWoofer: false, rescuedShepherd: false, anAlive: false,
  };
  GameState.party = [];
  GameState.caught = [];
  GameState.defeatedGrunts = [];
  GameState.items = { collar: 0, treat: 0, squeakyToy: 0 };
  GameState.ridgebackName = null;
  GameState.shepherdName = null;
  GameState.houseTries = 0;
}
