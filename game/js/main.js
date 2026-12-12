// main.js — boot, input, the frame loop, best times, screenshot staging.
//
// The canvas is a fixed 1600x1000 design space scaled to fit the window, so
// the game looks identical on every desktop and in every screenshot. Input
// is keyboard-first (arrows/WASD, Q/E, C, R) with mouse as a full
// alternative: click a neighbouring corridor to walk, click the panel
// buttons to turn/chalk/restart, click level cards on the title screen.
//
// ?shot=cover|rotate|key|finish stages a real mid-game state for the
// entry screenshots: same code, same renderer, a run set up exactly the
// way a player could reach it, with the clock frozen for a clean frame.
(function () {
  'use strict';
  var TM = window.TM;
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var status = document.getElementById('status');

  var state = {
    screen: 'title',
    run: null,
    demoRun: TM.newRun(2),
    best: loadBest(),
    titleT: 0,
    frozen: false,
  };
  // The title demo: a half-charted maze with a trail, gently swaying.
  stageExplored(state.demoRun, 0.45);

  function loadBest() {
    try { return JSON.parse(localStorage.getItem('turning-maze-best') || '{}'); }
    catch (e) { return {}; }
  }
  function saveBest() {
    try { localStorage.setItem('turning-maze-best', JSON.stringify(state.best)); }
    catch (e) { /* private mode: best times simply do not persist */ }
  }

  function startLevel(i) {
    state.run = TM.newRun(i);
    state.screen = 'play';
    announce('Level ' + (i + 1) + ': ' + TM.LEVELS[i].name + '. Reach the exit. Dead ends turn the maze.');
  }

  function announce(text) { if (status) status.textContent = text; }

  function handleEvents(events) {
    events.forEach(function (ev) {
      if (ev === 'step') TM.sound.step();
      else if (ev === 'bump') TM.sound.bump();
      else if (ev === 'denied') TM.sound.denied();
      else if (ev === 'key') { TM.sound.key(); setTimeout(function () { TM.sound.gate(); }, 260); }
      else if (ev === 'gem') TM.sound.gem();
      else if (ev === 'wrong') TM.sound.warn();
      else if (ev === 'win') {
        TM.sound.win();
        var run = state.run;
        TM.burst(run, run.px + 0.5, run.py + 0.5, '#ff6b57', 40, 3.4);
        TM.burst(run, run.px + 0.5, run.py + 0.5, '#f2b705', 40, 2.8);
        TM.burst(run, run.px + 0.5, run.py + 0.5, '#1fa855', 40, 3.0);
        var prev = state.best[run.levelIndex];
        if (!prev || run.elapsed < prev) {
          state.best[run.levelIndex] = Math.round(run.elapsed * 10) / 10;
          saveBest();
        }
        announce('Escaped in ' + TM.fmtTime(run.elapsed) + '. Grade ' + TM.grade(run) + '.');
      }
    });
  }

  function act(action, data) {
    TM.sound.unlock();
    if (action === 'level') startLevel(data);
    else if (action === 'next') {
      if (state.run.levelIndex >= TM.LEVELS.length - 1) state.screen = 'title';
      else startLevel(state.run.levelIndex + 1);
    } else if (state.screen === 'play') {
      var run = state.run;
      if (action === 'turn-left') TM.manualTurn(run, -1);
      else if (action === 'turn-right') TM.manualTurn(run, 1);
      else if (action === 'chalk') TM.chalk(run);
      else if (action === 'restart') startLevel(run.levelIndex);
    }
  }

  var KEY_DIRS = {
    ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1,
    ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3,
  };
  window.addEventListener('keydown', function (e) {
    if (e.repeat && KEY_DIRS[e.code] === undefined) return;
    TM.sound.unlock();
    if (state.screen === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') { startLevel(0); e.preventDefault(); }
      var n = parseInt(e.key, 10);
      if (n >= 1 && n <= TM.LEVELS.length) startLevel(n - 1);
      return;
    }
    var run = state.run;
    if (KEY_DIRS[e.code] !== undefined) {
      handleEvents(TM.move(run, KEY_DIRS[e.code]));
      e.preventDefault();
    } else if (e.code === 'KeyQ') TM.manualTurn(run, -1);
    else if (e.code === 'KeyE') TM.manualTurn(run, 1);
    else if (e.code === 'KeyC' || e.code === 'Space') { TM.chalk(run); e.preventDefault(); }
    else if (e.code === 'KeyR') startLevel(run.levelIndex);
    else if (e.code === 'KeyM') TM.muted = !TM.muted;
    else if (e.code === 'Escape') state.screen = 'title';
    else if (e.code === 'Enter' && run.finished) act('next');
  });

  // Mouse: design-space coordinates, buttons first, then board cells.
  function toDesign(e) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width * 1600,
      y: (e.clientY - rect.top) / rect.height * 1000,
    };
  }
  canvas.addEventListener('pointerdown', function (e) {
    TM.sound.unlock();
    var p = toDesign(e);
    var buttons = TM.uiButtons || [];
    for (var i = buttons.length - 1; i >= 0; i--) {
      var b = buttons[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        act(b.action, b.data);
        return;
      }
    }
    if (state.screen !== 'play' || TM.busy(state.run)) return;
    // Click a neighbouring corridor: find the adjacent cell nearest the
    // click in screen space and walk that screen direction.
    var run = state.run, bestDir = -1, bestDist = 1e9;
    for (var s = 0; s < 4; s++) {
      var d = TM.screenToMaze(s, run.orientation);
      var nx = run.px + TM.DIRS[d].dx, ny = run.py + TM.DIRS[d].dy;
      if (nx < 0 || ny < 0 || nx >= run.maze.cols || ny >= run.maze.rows) continue;
      var c = TM.cellToScreen(run, nx, ny);
      var dist = Math.hypot(p.x - c.x, p.y - c.y);
      if (dist < bestDist) { bestDist = dist; bestDir = s; }
    }
    if (bestDir >= 0 && bestDist < 130) handleEvents(TM.move(run, bestDir));
  });

  function resize() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var scale = Math.min(window.innerWidth / 1600, window.innerHeight / 1000);
    canvas.width = Math.round(1600 * scale * dpr);
    canvas.height = Math.round(1000 * scale * dpr);
    canvas.style.width = Math.round(1600 * scale) + 'px';
    canvas.style.height = Math.round(1000 * scale) + 'px';
    ctx.setTransform(canvas.width / 1600, 0, 0, canvas.height / 1000, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.frozen) dt = 0;
    TM.uiButtons = [];
    if (state.screen === 'title') {
      state.titleT += dt;
      state.demoRun.now += dt;
      TM.renderTitle(ctx, state);
    } else {
      handleEvents(TM.update(state.run, dt));
      TM.renderPlay(ctx, state);
    }
    requestAnimationFrame(frame);
  }

  // ---- Screenshot staging -------------------------------------------------
  // Chart a believable portion of the maze: BFS layers from the start plus
  // the trail a player would have walked, gems/key state untouched.
  function stageExplored(run, fraction) {
    var maze = run.maze;
    var dist = TM.distances(maze, maze.start.x, maze.start.y);
    var max = 0;
    dist.forEach(function (d) { if (d > max) max = d; });
    var limit = max * fraction;
    for (var y = 0; y < maze.rows; y++) {
      for (var x = 0; x < maze.cols; x++) {
        if (dist[TM.idx(maze, x, y)] <= limit) TM.reveal(run, x, y);
      }
    }
    var route = TM.shortestPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y);
    var stop = Math.max(2, Math.floor(route.length * fraction));
    run.trail = route.slice(0, stop);
    var at = route[stop - 1];
    run.px = at.x; run.py = at.y; run.rx = at.x; run.ry = at.y;
    run.trail.forEach(function (c) { TM.reveal(run, c.x, c.y); });
  }

  function stageShot(name) {
    state.frozen = true;
    state.screen = 'play';
    var run;
    if (name === 'cover') {
      run = TM.newRun(2); // The Gold Key, 15x12
      stageExplored(run, 0.52);
      run.orientation = 1; run.angle = Math.PI / 2; // world already turned once
      run.elapsed = 83.4; run.steps = 47; run.turns = 3; run.wrongTurns = 2;
      run.falls = 2; run.manualLeft = 2; run.started = true; run.now = 12.3;
      run.gems = 2;
      run.maze.gems.slice(0, 2).forEach(function (g) {
        run.gemsTaken[TM.idx(run.maze, g.x, g.y)] = true;
        TM.reveal(run, g.x, g.y);
      });
      [4, 9, 14].forEach(function (i) {
        var c = run.trail[Math.min(i, run.trail.length - 1)];
        if (c) run.chalk[TM.idx(run.maze, c.x, c.y)] = true;
      });
      run.faceDir = 1;
    } else if (name === 'rotate') {
      run = TM.newRun(3); // Gravity Debt, 17x14
      stageExplored(run, 0.42);
      run.orientation = 1;
      run.angle = 0.68; // mid-swing, frozen
      run.turning = { from: 0, to: Math.PI / 2, t: 0.43, dur: 0.55, cause: 'wrong' };
      run.elapsed = 96.2; run.steps = 61; run.turns = 4; run.wrongTurns = 3;
      run.falls = 3; run.manualLeft = 2; run.started = true; run.now = 20.7;
      run.gems = 1;
      run.maze.gems.slice(0, 1).forEach(function (g) {
        run.gemsTaken[TM.idx(run.maze, g.x, g.y)] = true;
      });
      TM.say(run, 'WRONG TURN! The maze turns 90° — down has moved.', 99);
      run.faceDir = 2;
    } else if (name === 'key') {
      run = TM.newRun(4); // Two Turns Left, 19x15
      stageExplored(run, 0.68);
      run.hasKey = true;
      // Stand beside the gate, key in hand, about to open it.
      var gate = run.maze.gate;
      var placed = false;
      for (var d = 0; d < 4 && !placed; d++) {
        var nx = gate.x + TM.DIRS[d].dx, ny = gate.y + TM.DIRS[d].dy;
        if (TM.canStep(run.maze, gate.x, gate.y, d, true) &&
            !(nx === run.maze.exit.x && ny === run.maze.exit.y)) {
          run.px = nx; run.py = ny; run.rx = nx; run.ry = ny; placed = true;
        }
      }
      TM.reveal(run, run.px, run.py);
      TM.reveal(run, gate.x, gate.y);
      TM.reveal(run, run.maze.exit.x, run.maze.exit.y);
      run.elapsed = 121.6; run.steps = 88; run.turns = 5; run.wrongTurns = 3;
      run.falls = 4; run.manualLeft = 1; run.started = true; run.now = 31.4;
      run.gems = 3;
      run.maze.gems.slice(0, 3).forEach(function (g) {
        run.gemsTaken[TM.idx(run.maze, g.x, g.y)] = true;
        TM.reveal(run, g.x, g.y);
      });
      TM.say(run, 'GOLD KEY! The exit gate is open.', 99);
      run.faceDir = 1;
    } else if (name === 'finish') {
      run = TM.newRun(2);
      stageExplored(run, 0.85);
      run.px = run.maze.exit.x; run.py = run.maze.exit.y;
      run.rx = run.px; run.ry = run.py;
      run.hasKey = true; run.finished = true; run.started = true;
      run.elapsed = 74.2; run.steps = 58; run.turns = 4; run.wrongTurns = 2;
      run.falls = 3; run.manualLeft = 1; run.now = 40.1; run.gems = 4;
      run.maze.gems.forEach(function (g) {
        run.gemsTaken[TM.idx(run.maze, g.x, g.y)] = true;
      });
      state.best = { 2: 81.5 };
      // Confetti frozen mid-air around the exit.
      var colors = ['#ff6b57', '#f2b705', '#1fa855', '#7c4dff', '#0f766e'];
      var rand = TM.rng(777);
      for (var i = 0; i < 90; i++) {
        run.particles.push({
          x: run.px + 0.5 + (rand() - 0.5) * 7,
          y: run.py + 0.5 + (rand() - 0.5) * 5,
          vx: 0, vy: 0, life: 10, t: rand() * 4,
          color: colors[i % colors.length],
          size: 0.06 + rand() * 0.08,
        });
      }
    } else {
      return;
    }
    state.run = run;
  }

  var shot = new URLSearchParams(location.search).get('shot');
  if (shot) stageShot(shot);

  requestAnimationFrame(frame);
})();
