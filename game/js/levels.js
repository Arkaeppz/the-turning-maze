// levels.js — the twelve descents of THE TURNING MAZE.
// Each level is harder for a stated reason: bigger grid, more dead ends
// seeded with gems, fewer hand-turns in reserve, a key and gate from
// level 3, and a par time the grade is measured against.
'use strict';

const LEVELS = [
  { name: 'THE FIRST TURN',   cols: 11, rows: 9,  seed: 1103, gems: 3, handTurns: 4, keyGate: false, par: 45 },
  { name: 'LANTERN STAIR',    cols: 13, rows: 9,  seed: 2207, gems: 4, handTurns: 4, keyGate: false, par: 55 },
  { name: 'THE LOCKED DEEP',  cols: 13, rows: 11, seed: 3311, gems: 4, handTurns: 3, keyGate: true,  par: 70 },
  { name: 'DROWNED ARCHIVE',  cols: 15, rows: 11, seed: 4417, gems: 5, handTurns: 3, keyGate: true,  par: 80 },
  { name: 'EMBER VAULT',      cols: 15, rows: 11, seed: 5521, gems: 5, handTurns: 3, keyGate: true,  par: 85 },
  { name: 'THE GILDED PIT',   cols: 17, rows: 11, seed: 6623, gems: 6, handTurns: 2, keyGate: true,  par: 95 },
  { name: 'MOTH AND MORTAR',  cols: 17, rows: 13, seed: 7727, gems: 6, handTurns: 2, keyGate: true,  par: 105 },
  { name: 'TIDEGLASS DEEP',   cols: 17, rows: 13, seed: 8831, gems: 7, handTurns: 2, keyGate: true,  par: 110 },
  { name: 'THE NINTH DOOR',   cols: 19, rows: 13, seed: 9937, gems: 7, handTurns: 2, keyGate: true,  par: 120 },
  { name: 'ASHEN SPIRAL',     cols: 19, rows: 13, seed: 10441, gems: 8, handTurns: 1, keyGate: true, par: 130 },
  { name: 'THE LONG FALL',    cols: 19, rows: 15, seed: 11543, gems: 8, handTurns: 1, keyGate: true, par: 140 },
  { name: 'DOWN IS A LIE',    cols: 21, rows: 15, seed: 12647, gems: 9, handTurns: 1, keyGate: true, par: 155 },
];

// Breadth the cover footer states, counted from the data above so the
// numbers on screen are always the numbers in the game.
const BREADTH = {
  levels: LEVELS.length,
  gems: LEVELS.reduce((sum, l) => sum + l.gems, 0),
  handTurns: LEVELS.reduce((sum, l) => sum + l.handTurns, 0),
  lockedLevels: LEVELS.filter(l => l.keyGate).length,
};
