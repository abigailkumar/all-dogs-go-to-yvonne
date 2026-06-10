// ─── Central game state ──────────────────────────────────────────────────────
// Single source of truth for story progress, party, and inventory.
// Scenes read/write this so the dev tools can jump the player to any point.

export const GameState = {
  // Story flags — set as the player progresses. Dev menu can toggle these.
  flags: {
    introDone:        false, // Abigail's opening speech finished
    metWuffington:    false, // tutorial NPC met
    hasRidgeback:     false, // caught the starter Ridgeback
    heardShelterRumor:false, // neighbourhood NPCs mentioned Pawsitive Futures
    enteredShelter:   false,
    beatVonWoofer:    false, // final boss defeated
    rescuedShepherd:  false, // legendary German Shepherd joined
  },

  // Dogs in the party. Each: { breed, name }
  party: [],

  // Inventory
  items: {
    collar:     3,
    treat:      5,
    squeakyToy: 1,
  },

  // Player-chosen names
  ridgebackName: null,
  shepherdName:  null,
};

// Reset to a clean new-game state (used by dev "New game" action).
export function resetState() {
  GameState.flags = {
    introDone: false, metWuffington: false, hasRidgeback: false,
    heardShelterRumor: false, enteredShelter: false,
    beatVonWoofer: false, rescuedShepherd: false,
  };
  GameState.party = [];
  GameState.items = { collar: 3, treat: 5, squeakyToy: 1 };
  GameState.ridgebackName = null;
  GameState.shepherdName = null;
}
