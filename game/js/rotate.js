// rotate.js — turning the world, by the law or by hand.
//
// beginTurn is the single door every rotation walks through: a wrong turn
// (stepping into a dead end) turns the maze 90 degrees clockwise for free
// and against your will; Q and E turn it either way by hand, spending one
// of the level's manual turns and five steps. Either way the orientation
// changes the instant the turn begins, the board animates to match, and
// when it settles gravity takes the player (see player.js applyGravity).
(function () {
  'use strict';
  var TM = (window.TM = window.TM || {});

  // dir: +1 clockwise, -1 counter-clockwise. cause: 'wrong' | 'manual'.
  function beginTurn(run, dir, cause) {
    if (run.turning || run.falling || run.finished) return false;
    run.orientation = (run.orientation + dir + 4) % 4;
    run.turns++;
    run.turning = {
      from: run.angle,
      to: run.angle + dir * Math.PI / 2,
      t: 0,
      dur: 0.55,
      cause: cause,
    };
    TM.sound.turn();
    if (cause === 'wrong') {
      TM.say(run, 'WRONG TURN! The maze turns 90° — down has moved.', 3);
    } else {
      TM.say(run, dir > 0 ? 'You turn the world clockwise.' : 'You turn the world counter-clockwise.', 2);
    }
    return true;
  }
  TM.beginTurn = beginTurn;

  // A hand-turn is a tool that changes the route: it can drop you down a
  // corridor you could never walk to, or lift the exit wall away. It is
  // rationed per level and priced in steps, so spending one is a decision.
  function manualTurn(run, dir) {
    if (TM.busy(run)) return false;
    if (run.manualLeft <= 0) {
      TM.say(run, 'No hand-turns left. The dead ends decide now.', 2.6);
      TM.sound.denied();
      return false;
    }
    run.started = true;
    run.manualLeft--;
    run.steps += 5;
    return beginTurn(run, dir, 'manual');
  }
  TM.manualTurn = manualTurn;

  // The dilemma the panel puts to the player when a hand-turn could help:
  // priced, with the loser named either way.
  function dilemmaText(run) {
    if (run.manualLeft <= 0) {
      return {
        title: 'NO TURNS LEFT',
        body: 'Only dead ends can turn this maze now — and they choose where you fall.',
      };
    }
    return {
      title: 'TURN THE WORLD?',
      body: 'Q/E: spend 1 of ' + run.manualLeft + ' hand-turn' +
        (run.manualLeft === 1 ? '' : 's') + ' (+5 steps) — or walk the long way ' +
        'and let a dead end decide.',
    };
  }
  TM.dilemmaText = dilemmaText;
})();
