// levels.js — the six turning mazes, smallest first.
//
// Each level is a seeded maze, so every player races the same walls and the
// best-time table means something. Difficulty grows for a reason, never just
// by size: bigger boards grow more dead ends (more chances to turn the world
// against yourself), later levels lock the exit behind a gold key, and the
// manual turns you may spend shrink as the mazes grow — by the last maze a
// hand-turn is a treasure, not a habit.
(function () {
  'use strict';
  var TM = (window.TM = window.TM || {});

  TM.LEVELS = [
    {
      name: 'First Turn',
      cols: 11, rows: 9, seed: 1201,
      manualTurns: 4, key: false, braid: 0, gems: 3,
      par: 45, blurb: 'Learn the law: a dead end turns the world.',
    },
    {
      name: 'Wrong Way Down',
      cols: 13, rows: 11, seed: 2718,
      manualTurns: 4, key: false, braid: 2, gems: 3,
      par: 70, blurb: 'Loops appear. So do longer falls.',
    },
    {
      name: 'The Gold Key',
      cols: 15, rows: 12, seed: 3141,
      manualTurns: 3, key: true, braid: 2, gems: 4,
      par: 95, blurb: 'The exit is locked. The key is not on the way.',
    },
    {
      name: 'Gravity Debt',
      cols: 17, rows: 14, seed: 4242,
      manualTurns: 3, key: true, braid: 4, gems: 4,
      par: 120, blurb: 'Every shortcut is a loan the fall collects.',
    },
    {
      name: 'Two Turns Left',
      cols: 19, rows: 15, seed: 5555,
      manualTurns: 2, key: true, braid: 4, gems: 5,
      par: 150, blurb: 'Spend a turn like it is your last. It nearly is.',
    },
    {
      name: 'The Whole Compass',
      cols: 21, rows: 17, seed: 9001,
      manualTurns: 2, key: true, braid: 6, gems: 5,
      par: 190, blurb: 'North is a rumour. Down is the only truth.',
    },
  ];
})();
