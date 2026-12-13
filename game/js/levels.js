// levels.js — the twenty-four depths of HE WALKS WHEN YOU WALK.
// Each depth is harder for a stated reason: bigger grid, more gems
// worth the detour, a warden who starts closer, fewer tools in the
// belt, a key and gate from depth 3, and a par time the grade is
// measured against. The warden always walks one cell per step you
// take — depth only decides how much road he starts with.
'use strict';

const DEPTH_NAMES = [
  'THE FIRST STEP', 'HIS FOOTFALL', 'THE LOCKED DEEP', 'DROWNED ARCHIVE',
  'THE COUNTING DARK', 'GILDED PIT', 'MOTH AND MORTAR', 'TIDEGLASS DEEP',
  'THE NINTH DOOR', 'ASHEN SPIRAL', 'THE LONG CORRIDOR', 'HE HEARS YOU',
  'COLD STAIR', 'THE WARDEN\'S LEDGER', 'SUNKEN CHOIR', 'IRON GARDEN',
  'THE QUIET HUNT', 'VELVET STATIC', 'THE LAST LANTERN', 'BONE ARCADE',
  'THE NARROWING', 'HIS HAND ON THE WALL', 'THE FINAL COUNT', 'NO STEP IS YOURS',
];

const LEVELS = DEPTH_NAMES.map((name, i) => {
  const tier = Math.floor(i / 4);
  return {
    name,
    cols: 11 + tier * 2,
    rows: 9 + Math.floor(tier * 1.2),
    seed: 1103 + i * 1104,
    gems: 3 + Math.floor(i / 3),
    keyGate: i >= 2,
    par: 45 + i * 7,
    // Tool belt: snares, decoys, sprints, veils. Generous early,
    // rationed deep, where every charge is a priced decision.
    tools: {
      snare: Math.max(1, 3 - Math.floor(i / 8)),
      decoy: Math.max(1, 2 - Math.floor(i / 10)),
      sprint: Math.max(1, 2 - Math.floor(i / 12)),
      veil: i < 4 ? 1 : Math.max(1, 2 - Math.floor(i / 9)),
    },
  };
});

// Breadth the cover footer states, counted from the data above so the
// numbers on screen are always the numbers in the game.
const BREADTH = {
  levels: LEVELS.length,
  gems: LEVELS.reduce((sum, l) => sum + l.gems, 0),
  tools: LEVELS.reduce((sum, l) =>
    sum + l.tools.snare + l.tools.decoy + l.tools.sprint + l.tools.veil, 0),
  lockedLevels: LEVELS.filter(l => l.keyGate).length,
};
