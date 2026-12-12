// player.js — run state and the rules of moving through a turning maze.
//
// The maze itself never changes; what changes is orientation: how many
// quarter-turns clockwise the world has taken. Screen directions are what
// the player presses, maze directions are where the corridors are, and
// orientation translates between them. Gravity always pulls toward the
// bottom of the screen, so after a turn the player falls along whichever
// maze direction currently points down, until a wall catches them.
//
// The law: stepping into a dead end is a wrong turn, and a wrong turn
// rotates the whole maze 90 degrees. You may also turn the world by hand
// (Q / E), a limited number of times per level, at a cost of five steps.
(function () {
  'use strict';
  var TM = (window.TM = window.TM || {});

  // Screen direction s (0 up, 1 right, 2 down, 3 left) in maze terms when
  // the world has turned `orientation` quarter-turns clockwise.
  function screenToMaze(s, orientation) {
    return (s - orientation + 8) % 4;
  }
  TM.screenToMaze = screenToMaze;

  // Which maze direction currently points at the bottom of the screen.
  function downDirection(orientation) {
    return screenToMaze(2, orientation);
  }
  TM.downDirection = downDirection;

  function newRun(levelIndex) {
    var level = TM.LEVELS[levelIndex];
    var maze = TM.generateMaze(level);
    var run = {
      levelIndex: levelIndex,
      level: level,
      maze: maze,
      px: maze.start.x, py: maze.start.y,
      // Smooth render position, in cell units; chases (px, py).
      rx: maze.start.x, ry: maze.start.y,
      orientation: 0,          // quarter-turns clockwise, 0..3
      angle: 0,                // animated board angle, radians
      turning: null,           // {from, to, t, then} while the world turns
      falling: null,           // {path, t} while gravity has the player
      hasKey: false,
      gateOpen: false,
      explored: {},            // idx -> true, fills the minimap
      chalk: {},               // idx -> true, player's own marks
      gemsTaken: {}, gems: 0,  // collectibles: reward for dead-end risks
      trail: [{ x: maze.start.x, y: maze.start.y }], // explored path, drawn on board
      steps: 0, turns: 0, falls: 0, wrongTurns: 0,
      manualLeft: level.manualTurns,
      elapsed: 0, started: false, finished: false,
      message: '', messageUntil: 0,
      dilemma: null,           // card text shown in the side panel
      particles: [],
      bumpT: 0, bumpDir: 0,
      squash: 0,               // landing squash animation 1 -> 0
      faceDir: 1,              // last screen direction moved, for the eyes
      now: 0,
    };
    reveal(run, run.px, run.py);
    return run;
  }
  TM.newRun = newRun;

  // The minimap fills as you go: your cell and every corridor mouth you can
  // see from it are charted.
  function reveal(run, x, y) {
    var maze = run.maze;
    run.explored[TM.idx(maze, x, y)] = true;
    for (var d = 0; d < 4; d++) {
      if (TM.canStep(maze, x, y, d, true)) {
        run.explored[TM.idx(maze, x + TM.DIRS[d].dx, y + TM.DIRS[d].dy)] = true;
      }
    }
  }
  TM.reveal = reveal;

  function say(run, text, seconds) {
    run.message = text;
    run.messageUntil = run.now + (seconds || 2.6);
  }
  TM.say = say;

  function burst(run, x, y, color, n, spread) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = (0.6 + Math.random()) * (spread || 2.2);
      run.particles.push({
        x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2,
        life: 0.7 + Math.random() * 0.5, t: 0, color: color,
        size: 0.05 + Math.random() * 0.07,
      });
    }
  }
  TM.burst = burst;

  function busy(run) { return !!(run.turning || run.falling || run.finished); }
  TM.busy = busy;

  // After any arrival: key pickup, gate, exit, and the dead-end law.
  function arrive(run, events) {
    var maze = run.maze;
    reveal(run, run.px, run.py);
    if (maze.key && !run.hasKey && run.px === maze.key.x && run.py === maze.key.y) {
      run.hasKey = true;
      events.push('key');
      say(run, 'GOLD KEY! The exit gate is open.', 3);
      burst(run, run.px + 0.5, run.py + 0.5, '#f2b705', 26, 2.6);
    }
    for (var gi = 0; gi < maze.gems.length; gi++) {
      var gem = maze.gems[gi];
      if (run.px === gem.x && run.py === gem.y && !run.gemsTaken[TM.idx(maze, gem.x, gem.y)]) {
        run.gemsTaken[TM.idx(maze, gem.x, gem.y)] = true;
        run.gems++;
        events.push('gem');
        say(run, 'GEM ' + run.gems + '/' + maze.gems.length + ' — worth the turn?', 2.2);
        burst(run, run.px + 0.5, run.py + 0.5, '#7c4dff', 18, 2.2);
      }
    }
    if (run.px === maze.exit.x && run.py === maze.exit.y) {
      run.finished = true;
      events.push('win');
      return;
    }
    if (TM.isDeadEnd(maze, run.px, run.py)) {
      run.wrongTurns++;
      events.push('wrong');
      TM.beginTurn(run, 1, 'wrong');
    }
  }

  // Gravity: slide toward screen-down until a wall (or the locked gate)
  // catches the player. Passing over the key or through the exit counts.
  function applyGravity(run, events) {
    var maze = run.maze;
    var d = downDirection(run.orientation);
    var path = [];
    var x = run.px, y = run.py;
    while (TM.canStep(maze, x, y, d, run.hasKey)) {
      x += TM.DIRS[d].dx; y += TM.DIRS[d].dy;
      path.push({ x: x, y: y });
      if (x === maze.exit.x && y === maze.exit.y) break;
      if (maze.key && !run.hasKey && x === maze.key.x && y === maze.key.y) break;
    }
    if (!path.length) return;
    run.falls++;
    run.steps += path.length;
    events.push('fall');
    run.falling = { path: path, t: 0, dur: 0.16 + path.length * 0.085 };
    TM.sound.fall(path.length);
  }
  TM.applyGravity = applyGravity;

  // One player step in a screen direction. Returns event names for sound/UI.
  function move(run, screenDir) {
    var events = [];
    if (busy(run)) return events;
    run.started = true;
    run.faceDir = screenDir;
    var d = screenToMaze(screenDir, run.orientation);
    var maze = run.maze;
    if (!TM.canStep(maze, run.px, run.py, d, run.hasKey)) {
      // Locked gate gets its own answer; a plain wall just thuds.
      var nx = run.px + TM.DIRS[d].dx, ny = run.py + TM.DIRS[d].dy;
      if (!run.hasKey && maze.gate && nx === maze.gate.x && ny === maze.gate.y) {
        say(run, 'LOCKED. The gold key opens this gate.', 2.4);
        events.push('denied');
      } else {
        events.push('bump');
      }
      run.bumpT = 1; run.bumpDir = screenDir;
      return events;
    }
    run.px += TM.DIRS[d].dx;
    run.py += TM.DIRS[d].dy;
    run.steps++;
    run.trail.push({ x: run.px, y: run.py });
    events.push('step');
    arrive(run, events);
    return events;
  }
  TM.move = move;

  // Chalk: mark the cell you stand on, so the minimap remembers your plan.
  function chalk(run) {
    if (busy(run)) return;
    var i = TM.idx(run.maze, run.px, run.py);
    if (run.chalk[i]) delete run.chalk[i];
    else run.chalk[i] = true;
    TM.sound.chalk();
  }
  TM.chalk = chalk;

  // Per-frame update: timers, turn/fall animation, render-position chase,
  // particles. dt in seconds. Events from arrivals are returned.
  function update(run, dt) {
    var events = [];
    run.now += dt;
    if (run.started && !run.finished) run.elapsed += dt;
    if (run.bumpT > 0) run.bumpT = Math.max(0, run.bumpT - dt * 6);
    if (run.squash > 0) run.squash = Math.max(0, run.squash - dt * 3.2);

    if (run.turning) {
      var t = run.turning;
      t.t += dt / t.dur;
      var k = Math.min(1, t.t);
      // Ease in-out with a whisper of overshoot, like a heavy door settling.
      var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      run.angle = t.from + (t.to - t.from) * e;
      if (k >= 1) {
        run.angle = t.to;
        run.turning = null;
        applyGravity(run, events);
        if (!run.falling) arrive(run, events);
      }
    }

    if (run.falling) {
      var f = run.falling;
      f.t += dt / f.dur;
      var fk = Math.min(1, f.t);
      var pos = fk * f.path.length;
      var seg = Math.min(f.path.length - 1, Math.floor(pos));
      var frac = pos - seg;
      var from = seg === 0 ? { x: run.px, y: run.py } : f.path[seg - 1];
      var to = f.path[seg];
      run.rx = from.x + (to.x - from.x) * frac;
      run.ry = from.y + (to.y - from.y) * frac;
      if (fk >= 1) {
        var last = f.path[f.path.length - 1];
        run.px = last.x; run.py = last.y;
        f.path.forEach(function (c) { run.trail.push(c); });
        run.rx = last.x; run.ry = last.y;
        run.falling = null;
        run.squash = 1;
        TM.sound.land();
        burst(run, run.px + 0.5, run.py + 0.95, '#cbb98a', 10, 1.4);
        events.push('land');
        arrive(run, events);
      }
    } else if (!run.turning) {
      // Render position glides to the logical cell: instant answer, soft body.
      var chase = Math.min(1, dt * 16);
      run.rx += (run.px - run.rx) * chase;
      run.ry += (run.py - run.ry) * chase;
    }

    for (var i = run.particles.length - 1; i >= 0; i--) {
      var p = run.particles[i];
      p.t += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += 5.5 * dt;
      if (p.t >= p.life) run.particles.splice(i, 1);
    }
    return events;
  }
  TM.update = update;
})();
