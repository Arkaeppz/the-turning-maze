// render.js — drawing the turning world.
//
// The board is a framed square of cream paper; the maze is drawn inside it
// rotated by the world's current angle and scaled to fit at every angle, so
// a turn is one smooth heavy swing and the frame stays full. Walls are deep
// teal with a lit top edge, corridors warm cream, the explored trail a coral
// ribbon, dead ends you have charted are tinted warning-rose with a crack
// mark, and the exit is a green gate with an upright EXIT badge that never
// rotates — the one thing in this world that holds still. The player sprite
// also stays upright: the world turns, you do not.
(function () {
  'use strict';
  var TM = (window.TM = window.TM || {});
  var CELL = 64; // design units per maze cell before fit-scaling
  var BOARD = { x: 24, y: 24, w: 1000, h: 952 };

  // Fit scale + centre for the maze at the current angle.
  function boardTransform(run) {
    var W = run.maze.cols * CELL, H = run.maze.rows * CELL;
    var cos = Math.abs(Math.cos(run.angle)), sin = Math.abs(Math.sin(run.angle));
    var bw = W * cos + H * sin, bh = W * sin + H * cos;
    var s = Math.min((BOARD.w - 40) / bw, (BOARD.h - 40) / bh);
    return {
      cx: BOARD.x + BOARD.w / 2, cy: BOARD.y + BOARD.h / 2,
      s: s, W: W, H: H,
    };
  }
  TM.boardTransform = boardTransform;

  // Maze cell centre (cell units) -> screen point, for upright badges,
  // the player sprite, and mouse hit-testing in main.js.
  function cellToScreen(run, cx, cy) {
    var t = boardTransform(run);
    var lx = (cx + 0.5) * CELL - t.W / 2, ly = (cy + 0.5) * CELL - t.H / 2;
    var cos = Math.cos(run.angle), sin = Math.sin(run.angle);
    return {
      x: t.cx + (lx * cos - ly * sin) * t.s,
      y: t.cy + (lx * sin + ly * cos) * t.s,
      s: t.s,
    };
  }
  TM.cellToScreen = cellToScreen;

  function background(ctx) {
    var C = TM.COLORS;
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, 1600, 1000);
    // Paper dot grid, faint enough to read as texture, not noise.
    ctx.fillStyle = 'rgba(23,63,58,0.08)';
    for (var x = 20; x < 1600; x += 40) {
      for (var y = 20; y < 1000; y += 40) {
        ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function boardFrame(ctx, run) {
    var C = TM.COLORS;
    ctx.save();
    ctx.shadowColor = 'rgba(23,63,58,0.35)';
    ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    ctx.fillStyle = C.tealDark;
    TM.rr(ctx, BOARD.x, BOARD.y, BOARD.w, BOARD.h, 28); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fbf0d2';
    TM.rr(ctx, BOARD.x + 14, BOARD.y + 14, BOARD.w - 28, BOARD.h - 28, 20); ctx.fill();

    // Compass rose watermark behind the maze, turning with the world.
    var cx = BOARD.x + BOARD.w / 2, cy = BOARD.y + BOARD.h / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(run.angle);
    ctx.strokeStyle = 'rgba(15,118,110,0.14)';
    ctx.lineWidth = 3;
    [150, 260, 380].forEach(function (r) {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    });
    for (var i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate(i * Math.PI / 4);
      ctx.fillStyle = i % 2 ? 'rgba(15,118,110,0.10)' : 'rgba(255,107,87,0.13)';
      ctx.beginPath();
      ctx.moveTo(0, -420); ctx.lineTo(34, 0); ctx.lineTo(-34, 0); ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(10,79,74,0.35)';
    ctx.font = '900 44px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('N', 0, -448);
    ctx.restore();

    // Side chevron rails: gravity pulls down along both edges, always.
    ctx.fillStyle = 'rgba(15,118,110,0.35)';
    ctx.font = '900 30px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (var ry = BOARD.y + 90; ry < BOARD.y + BOARD.h - 60; ry += 92) {
      ctx.fillText('▼', BOARD.x + 34, ry);
      ctx.fillText('▼', BOARD.x + BOARD.w - 34, ry);
    }
  }

  // Gravity rail drawn over the maze: the bottom edge always says DOWN.
  function gravityRail(ctx) {
    var C = TM.COLORS;
    ctx.save();
    ctx.shadowColor = 'rgba(7,51,47,0.35)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    ctx.fillStyle = C.gold;
    TM.rr(ctx, BOARD.x + BOARD.w / 2 - 160, BOARD.y + BOARD.h - 48, 320, 36, 18); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = C.goldDark; ctx.lineWidth = 2;
    TM.rr(ctx, BOARD.x + BOARD.w / 2 - 160, BOARD.y + BOARD.h - 48, 320, 36, 18); ctx.stroke();
    ctx.fillStyle = C.tealDeep;
    ctx.font = '900 21px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('▼ ▼  GRAVITY — DOWN  ▼ ▼', BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h - 29);
  }

  // Charted dead ends get an upright warning mark in screen space, so the
  // warning reads correctly however the world has turned.
  function deadEndMarks(ctx, run) {
    var maze = run.maze;
    ctx.fillStyle = '#c1442a';
    ctx.font = '900 26px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (var y = 0; y < maze.rows; y++) {
      for (var x = 0; x < maze.cols; x++) {
        if (!run.explored[TM.idx(maze, x, y)]) continue;
        if (!TM.isDeadEnd(maze, x, y)) continue;
        if (x === run.px && y === run.py) continue;
        if (maze.gems.some(function (g) { return g.x === x && g.y === y; }) &&
            !run.gemsTaken[TM.idx(maze, x, y)]) continue;
        var p = cellToScreen(run, x, y);
        ctx.fillText('!', p.x, p.y);
      }
    }
  }

  function drawMaze(ctx, run) {
    var C = TM.COLORS, maze = run.maze;
    var t = boardTransform(run);
    ctx.save();
    ctx.translate(t.cx, t.cy);
    ctx.rotate(run.angle);
    ctx.scale(t.s, t.s);
    ctx.translate(-t.W / 2, -t.H / 2);

    // Floor: warm checker, explored cells gilded, charted dead ends rose.
    for (var y = 0; y < maze.rows; y++) {
      for (var x = 0; x < maze.cols; x++) {
        var i = TM.idx(maze, x, y);
        var explored = run.explored[i];
        if (explored && TM.isDeadEnd(maze, x, y)) ctx.fillStyle = '#f6c9b8';
        else if (explored) ctx.fillStyle = (x + y) % 2 ? '#f7df9e' : '#f3d384';
        else ctx.fillStyle = (x + y) % 2 ? '#fdf6e0' : '#f7ead0';
        ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }

    // Explored trail ribbon.
    if (run.trail.length > 1) {
      ctx.strokeStyle = 'rgba(255,107,87,0.55)';
      ctx.lineWidth = 13; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      run.trail.forEach(function (c, ti) {
        var px = (c.x + 0.5) * CELL, py = (c.y + 0.5) * CELL;
        if (ti === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    // Start pad.
    ctx.fillStyle = C.teal;
    ctx.beginPath();
    ctx.arc((maze.start.x + 0.5) * CELL, (maze.start.y + 0.5) * CELL, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 19px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('S', (maze.start.x + 0.5) * CELL, (maze.start.y + 0.5) * CELL + 1);

    // Gems: violet diamonds with a sparkle.
    maze.gems.forEach(function (g) {
      if (run.gemsTaken[TM.idx(maze, g.x, g.y)]) return;
      var gx = (g.x + 0.5) * CELL, gy = (g.y + 0.5) * CELL;
      var bob = Math.sin(run.now * 3 + g.x) * 3;
      ctx.save();
      ctx.translate(gx, gy + bob);
      ctx.fillStyle = C.violet;
      ctx.beginPath();
      ctx.moveTo(0, -19); ctx.lineTo(14, 0); ctx.lineTo(0, 19); ctx.lineTo(-14, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(0, -19); ctx.lineTo(14, 0); ctx.lineTo(0, 0); ctx.lineTo(-14, 0);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    });

    // Gold key.
    if (maze.key && !run.hasKey) {
      var kx = (maze.key.x + 0.5) * CELL, ky = (maze.key.y + 0.5) * CELL;
      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(-0.6 + Math.sin(run.now * 2.4) * 0.12);
      ctx.strokeStyle = C.goldDark; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(-11, 0, 11, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(24, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(17, 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(24, 13); ctx.stroke();
      ctx.strokeStyle = C.gold; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(-11, 0, 11, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(24, 0); ctx.stroke();
      ctx.restore();
      // Halo so the key reads across the board.
      ctx.strokeStyle = 'rgba(242,183,5,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(kx, ky, 27 + Math.sin(run.now * 3) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Locked gate: barred door with a padlock; open once the key is held.
    if (maze.gate) {
      var gx2 = maze.gate.x * CELL, gy2 = maze.gate.y * CELL;
      ctx.save();
      if (run.hasKey) ctx.globalAlpha = 0.6;
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(gx2 + 5, gy2 + 5, CELL - 10, CELL - 10);
      ctx.fillStyle = '#a9713a';
      for (var b = 0; b < 4; b++) ctx.fillRect(gx2 + 9 + b * 13, gy2 + 5, 7, CELL - 10);
      ctx.strokeStyle = C.tealDeep; ctx.lineWidth = 4;
      ctx.strokeRect(gx2 + 5, gy2 + 5, CELL - 10, CELL - 10);
      if (!run.hasKey) {
        ctx.fillStyle = C.gold;
        TM.rr(ctx, gx2 + CELL / 2 - 13, gy2 + CELL / 2 - 4, 26, 22, 5); ctx.fill();
        ctx.strokeStyle = C.goldDark; ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(gx2 + CELL / 2, gy2 + CELL / 2 - 4, 9, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = C.tealDeep;
        ctx.beginPath();
        ctx.arc(gx2 + CELL / 2, gy2 + CELL / 2 + 7, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Exit cell glow under the gate badge.
    var ex = (maze.exit.x + 0.5) * CELL, ey = (maze.exit.y + 0.5) * CELL;
    var pulse = 0.5 + Math.sin(run.now * 4) * 0.18;
    ctx.fillStyle = 'rgba(31,168,85,' + (0.25 + pulse * 0.3) + ')';
    ctx.fillRect(maze.exit.x * CELL, maze.exit.y * CELL, CELL, CELL);
    ctx.strokeStyle = C.green; ctx.lineWidth = 5;
    ctx.strokeRect(maze.exit.x * CELL + 4, maze.exit.y * CELL + 4, CELL - 8, CELL - 8);

    // Chalk marks.
    ctx.strokeStyle = '#2a6fdb'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (var ci in run.chalk) {
      var cx2 = (ci % maze.cols) * CELL, cy2 = Math.floor(ci / maze.cols) * CELL;
      ctx.beginPath();
      ctx.moveTo(cx2 + 16, cy2 + 16); ctx.lineTo(cx2 + CELL - 16, cy2 + CELL - 16);
      ctx.moveTo(cx2 + CELL - 16, cy2 + 16); ctx.lineTo(cx2 + 16, cy2 + CELL - 16);
      ctx.stroke();
    }

    // Walls: deep teal slabs with a lit edge, drawn once per wall.
    ctx.lineCap = 'round';
    function wall(x1, y1, x2, y2) {
      ctx.strokeStyle = 'rgba(7,51,47,0.25)';
      ctx.lineWidth = 15;
      ctx.beginPath(); ctx.moveTo(x1, y1 + 4); ctx.lineTo(x2, y2 + 4); ctx.stroke();
      ctx.strokeStyle = C.tealDark;
      ctx.lineWidth = 13;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = C.teal;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x1, y1 - 3); ctx.lineTo(x2, y2 - 3); ctx.stroke();
    }
    for (var y2 = 0; y2 < maze.rows; y2++) {
      for (var x2 = 0; x2 < maze.cols; x2++) {
        var walls = maze.cells[TM.idx(maze, x2, y2)].walls;
        if (walls[0]) wall(x2 * CELL, y2 * CELL, (x2 + 1) * CELL, y2 * CELL);
        if (walls[3]) wall(x2 * CELL, y2 * CELL, x2 * CELL, (y2 + 1) * CELL);
        if (y2 === maze.rows - 1 && walls[2]) wall(x2 * CELL, (y2 + 1) * CELL, (x2 + 1) * CELL, (y2 + 1) * CELL);
        if (x2 === maze.cols - 1 && walls[1]) wall((x2 + 1) * CELL, y2 * CELL, (x2 + 1) * CELL, (y2 + 1) * CELL);
      }
    }

    // Particles live in maze space.
    run.particles.forEach(function (p) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x * CELL, p.y * CELL, p.size * CELL, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });

    ctx.restore();
  }

  // Upright EXIT badge + flag, pinned to the exit cell in screen space.
  function exitBadge(ctx, run) {
    var C = TM.COLORS;
    var p = cellToScreen(run, run.maze.exit.x, run.maze.exit.y);
    var w = 92 * Math.min(1.15, p.s + 0.25), h = 40;
    ctx.save();
    ctx.shadowColor = 'rgba(20,112,58,0.5)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = C.green;
    TM.rr(ctx, p.x - w / 2, p.y - h / 2, w, h, 12); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    TM.rr(ctx, p.x - w / 2, p.y - h / 2, w, h, 12); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 25px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('EXIT ➜', p.x, p.y + 1);
  }

  // The player: coral round traveller with a teal scarf, eyes toward the
  // last move, squash on landing, bump shake against walls. Always upright.
  function drawPlayer(ctx, run) {
    var C = TM.COLORS;
    var p = cellToScreen(run, run.rx, run.ry);
    var r = CELL * 0.34 * p.s;
    var bump = run.bumpT * 7;
    var bx = [0, 1, 0, -1][run.bumpDir] * bump, by = [-1, 0, 1, 0][run.bumpDir] * bump;
    var squashY = 1 - run.squash * 0.28, squashX = 1 + run.squash * 0.22;
    ctx.save();
    ctx.translate(p.x + bx, p.y + by);
    // Shadow.
    ctx.fillStyle = 'rgba(7,51,47,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.92, r * 0.85, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.scale(squashX, squashY);
    // Body.
    ctx.fillStyle = C.coral;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = C.coralDark; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.4, r * 0.32, 0, Math.PI * 2); ctx.fill();
    // Scarf.
    ctx.fillStyle = C.teal;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.52, r * 0.78, r * 0.3, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillRect(r * 0.35, r * 0.55, r * 0.3, r * 0.55);
    // Eyes look toward travel.
    var ex = [0, 1, 0, -1][run.faceDir] * r * 0.16;
    var ey = [-1, 0, 1, 0][run.faceDir] * r * 0.12;
    ctx.fillStyle = '#ffffff';
    [-0.34, 0.34].forEach(function (o) {
      ctx.beginPath(); ctx.arc(o * r + ex, -r * 0.18 + ey, r * 0.21, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = C.tealDeep;
    [-0.34, 0.34].forEach(function (o) {
      ctx.beginPath(); ctx.arc(o * r + ex * 1.7, -r * 0.18 + ey * 1.7, r * 0.1, 0, Math.PI * 2); ctx.fill();
    });
    // Mouth: determined arc, O of surprise while falling/turning.
    ctx.strokeStyle = C.tealDeep; ctx.lineWidth = Math.max(2, r * 0.07); ctx.lineCap = 'round';
    if (run.falling || run.turning) {
      ctx.beginPath(); ctx.arc(ex, r * 0.24, r * 0.14, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(ex, r * 0.08, r * 0.3, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
    }
    ctx.restore();
  }

  // Message banner across the board top.
  function banner(ctx, run) {
    if (!run.message || run.now > run.messageUntil) return;
    var C = TM.COLORS;
    ctx.font = '900 30px "Trebuchet MS", sans-serif';
    var w = Math.min(940, ctx.measureText(run.message).width + 64);
    var x = BOARD.x + (BOARD.w - w) / 2, y = BOARD.y + 30;
    ctx.save();
    ctx.shadowColor = 'rgba(7,51,47,0.4)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5;
    ctx.fillStyle = run.turning ? C.coral : C.tealDeep;
    TM.rr(ctx, x, y, w, 58, 16); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(run.message, BOARD.x + BOARD.w / 2, y + 30);
  }

  function renderPlay(ctx, state) {
    background(ctx);
    boardFrame(ctx, state.run);
    drawMaze(ctx, state.run);
    deadEndMarks(ctx, state.run);
    gravityRail(ctx);
    exitBadge(ctx, state.run);
    drawPlayer(ctx, state.run);
    banner(ctx, state.run);
    TM.panel(ctx, state.run, state.best);
    if (state.run.finished) finishOverlay(ctx, state);
  }
  TM.renderPlay = renderPlay;

  function finishOverlay(ctx, state) {
    var C = TM.COLORS, run = state.run;
    ctx.fillStyle = 'rgba(7,51,47,0.55)';
    ctx.fillRect(0, 0, 1600, 1000);
    var x = 330, y = 150, w = 940, h = 700;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
    ctx.fillStyle = C.panel;
    TM.rr(ctx, x, y, w, h, 30); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = C.gold; ctx.lineWidth = 6;
    TM.rr(ctx, x, y, w, h, 30); ctx.stroke();

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = C.greenDark;
    ctx.font = '900 64px "Trebuchet MS", sans-serif';
    ctx.fillText('🏁 YOU ESCAPED!', x + w / 2, y + 78);
    ctx.fillStyle = C.inkSoft;
    ctx.font = '700 26px "Trebuchet MS", sans-serif';
    ctx.fillText('Level ' + (run.levelIndex + 1) + ' — ' + run.level.name +
      '  ·  the maze turned ' + run.turns + ' times and you still got out', x + w / 2, y + 132);

    // Grade medallion.
    var gx = x + 190, gy = y + 330;
    ctx.fillStyle = C.gold;
    ctx.beginPath(); ctx.arc(gx, gy, 118, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = C.goldDark; ctx.lineWidth = 8; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 130px "Trebuchet MS", sans-serif';
    ctx.fillText(TM.grade(run), gx, gy + 6);
    ctx.fillStyle = C.goldDark;
    ctx.font = '900 24px "Trebuchet MS", sans-serif';
    ctx.fillText('GRADE', gx, gy + 152);
    // Stars.
    var stars = TM.grade(run) === 'S' ? 3 : TM.grade(run) === 'A' ? 3 : TM.grade(run) === 'B' ? 2 : 1;
    ctx.font = '900 44px "Trebuchet MS", sans-serif';
    ctx.fillStyle = C.gold;
    ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), gx, gy + 196);

    // Stats table.
    var rows = [
      ['⏱ Time', TM.fmtTime(run.elapsed), 'par ' + TM.fmtTime(run.level.par)],
      ['👣 Steps', String(run.steps), ''],
      ['⟳ Turns (' + run.wrongTurns + ' wrong)', String(run.turns), run.manualLeft + ' hand-turns spare'],
      ['▼ Falls', String(run.falls), ''],
      ['◆ Gems', run.gems + '/' + run.maze.gems.length, ''],
      ['🗺 Charted', TM.exploredPct(run) + '%', ''],
      ['⭐ Score', String(TM.score(run)), state.best && state.best[run.levelIndex]
        ? 'best ' + TM.fmtTime(state.best[run.levelIndex]) : 'first clear!'],
    ];
    var tx = x + 380, ty = y + 196;
    ctx.textAlign = 'left';
    rows.forEach(function (row, i) {
      var ry = ty + i * 58;
      if (i % 2 === 0) {
        ctx.fillStyle = '#f7ead0';
        TM.rr(ctx, tx - 18, ry - 26, w - 420, 52, 12); ctx.fill();
      }
      ctx.fillStyle = C.ink;
      ctx.font = '800 27px "Trebuchet MS", sans-serif';
      ctx.fillText(row[0], tx, ry);
      ctx.textAlign = 'right';
      ctx.font = '900 31px "Trebuchet MS", sans-serif';
      ctx.fillText(row[1], tx + 300, ry);
      ctx.fillStyle = C.inkSoft;
      ctx.font = '600 21px "Trebuchet MS", sans-serif';
      ctx.fillText(row[2], tx + w - 440, ry);
      ctx.textAlign = 'left';
    });

    var last = run.levelIndex >= TM.LEVELS.length - 1;
    ctx.fillStyle = C.coral;
    TM.rr(ctx, x + w / 2 - 300, y + h - 92, 600, 64, 18); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 30px "Trebuchet MS", sans-serif';
    ctx.fillText(last ? 'ENTER — BACK TO LEVELS' : 'ENTER — NEXT MAZE ➜', x + w / 2, y + h - 59);
    TM.uiButtons.push({ x: x + w / 2 - 300, y: y + h - 92, w: 600, h: 64, action: 'next' });
  }

  function renderTitle(ctx, state) {
    var C = TM.COLORS;
    background(ctx);
    // A demo maze behind the title, slowly turning: the law, shown.
    var demo = state.demoRun;
    demo.angle = Math.sin(state.titleT * 0.35) * 0.5;
    boardFrame(ctx, demo);
    drawMaze(ctx, demo);
    deadEndMarks(ctx, demo);
    gravityRail(ctx);
    exitBadge(ctx, demo);
    drawPlayer(ctx, demo);

    var x = 1048, w = 528;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = C.ink;
    ctx.font = '900 58px "Trebuchet MS", sans-serif';
    ctx.fillText('THE TURNING', x, 84);
    ctx.fillText('MAZE', x, 146);
    ctx.fillStyle = C.coral;
    ctx.fillText('⟳', x + 250, 146);

    ctx.fillStyle = C.coral;
    TM.rr(ctx, x, 196, w, 96, 16); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 38px "Trebuchet MS", sans-serif';
    ctx.fillText('1 WRONG TURN = 90°', x + w / 2, 230);
    ctx.font = '700 21px "Trebuchet MS", sans-serif';
    ctx.fillText('down is wherever the maze says', x + w / 2, 266);

    ctx.textAlign = 'left';
    ctx.fillStyle = C.ink;
    ctx.font = '600 22px "Trebuchet MS", sans-serif';
    var lines = [
      'Reach the green EXIT. Step into a dead end and',
      'the whole maze turns 90° — then gravity drops',
      'you down whatever corridor now points down.',
      '',
      'Arrows / WASD — walk        Q / E — turn world',
      'C — chalk mark        R — restart        M — mute',
      'Hand-turns are rationed and cost 5 steps.',
      'Gems hide in dead ends: is the turn worth it?',
    ];
    lines.forEach(function (line, i) { ctx.fillText(line, x + 4, 340 + i * 32); });

    // Level cards.
    ctx.fillStyle = C.tealDark;
    ctx.font = '900 24px "Trebuchet MS", sans-serif';
    ctx.fillText('CHOOSE A MAZE', x + 4, 624);
    TM.LEVELS.forEach(function (level, i) {
      var cx = x + (i % 2) * 272, cy = 648 + Math.floor(i / 2) * 104;
      var cw = 256, ch = 92;
      ctx.fillStyle = C.panel;
      TM.rr(ctx, cx, cy, cw, ch, 16); ctx.fill();
      ctx.strokeStyle = C.teal; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = C.coral;
      ctx.font = '900 34px "Trebuchet MS", sans-serif';
      ctx.fillText(String(i + 1), cx + 22, cy + 34);
      ctx.fillStyle = C.ink;
      ctx.font = '900 21px "Trebuchet MS", sans-serif';
      ctx.fillText(level.name, cx + 58, cy + 30);
      ctx.fillStyle = C.inkSoft;
      ctx.font = '600 17px "Trebuchet MS", sans-serif';
      ctx.fillText(level.cols + '×' + level.rows + ' · ' + level.manualTurns + ' turns' +
        (level.key ? ' · 🔑' : ''), cx + 58, cy + 58);
      var best = state.best && state.best[i];
      ctx.fillStyle = best ? C.greenDark : C.inkSoft;
      ctx.font = '700 17px "Trebuchet MS", sans-serif';
      ctx.fillText(best ? 'best ' + TM.fmtTime(best) : 'not cleared', cx + 58, cy + 80);
      TM.uiButtons.push({ x: cx, y: cy, w: cw, h: ch, action: 'level', data: i });
    });
  }
  TM.renderTitle = renderTitle;
})();
