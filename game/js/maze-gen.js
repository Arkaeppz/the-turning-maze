// maze-gen.js — seeded maze generation and maze questions.
//
// A maze is a grid of cells; each cell knows which of its four walls stand.
// Generation is the recursive backtracker (a depth-first carve), then a few
// walls are knocked down ("braiding") on later levels so loops exist and a
// fall can land you somewhere with a choice. The exit sits in the far corner
// from the start; when a level has a key, the key hides in the dead end
// farthest from the exit and a locked gate blocks the corridor into the exit,
// so the key is always a detour you must plan around the turning law.
(function () {
  'use strict';
  var TM = (window.TM = window.TM || {});

  // Direction tables, clockwise from north. Opposite of d is (d + 2) % 4.
  TM.DIRS = [
    { dx: 0, dy: -1, name: 'north' },
    { dx: 1, dy: 0, name: 'east' },
    { dx: 0, dy: 1, name: 'south' },
    { dx: -1, dy: 0, name: 'west' },
  ];

  // Small deterministic PRNG (mulberry32): same seed, same maze, every run.
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  TM.rng = rng;

  function idx(maze, x, y) { return y * maze.cols + x; }
  TM.idx = idx;

  // Can the player step from (x, y) in direction d? Walls answer, and so
  // does the locked gate: the gate cell is solid until the key is held.
  function canStep(maze, x, y, d, hasKey) {
    var cell = maze.cells[idx(maze, x, y)];
    if (cell.walls[d]) return false;
    var nx = x + TM.DIRS[d].dx, ny = y + TM.DIRS[d].dy;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) return false;
    if (!hasKey && maze.gate && nx === maze.gate.x && ny === maze.gate.y) return false;
    return true;
  }
  TM.canStep = canStep;

  // How many ways out of a cell (ignoring the gate): 1 means dead end.
  function degree(maze, x, y) {
    var cell = maze.cells[idx(maze, x, y)], n = 0;
    for (var d = 0; d < 4; d++) if (!cell.walls[d]) n++;
    return n;
  }
  TM.degree = degree;

  function isDeadEnd(maze, x, y) {
    if (x === maze.start.x && y === maze.start.y) return false;
    if (x === maze.exit.x && y === maze.exit.y) return false;
    if (maze.key && x === maze.key.x && y === maze.key.y) return false;
    return degree(maze, x, y) === 1;
  }
  TM.isDeadEnd = isDeadEnd;

  // Breadth-first distances from (sx, sy) over open corridors.
  function distances(maze, sx, sy) {
    var dist = new Array(maze.cols * maze.rows).fill(-1);
    var queue = [[sx, sy]];
    dist[idx(maze, sx, sy)] = 0;
    while (queue.length) {
      var cur = queue.shift(), x = cur[0], y = cur[1];
      for (var d = 0; d < 4; d++) {
        if (!canStep(maze, x, y, d, true)) continue;
        var nx = x + TM.DIRS[d].dx, ny = y + TM.DIRS[d].dy;
        if (dist[idx(maze, nx, ny)] === -1) {
          dist[idx(maze, nx, ny)] = dist[idx(maze, x, y)] + 1;
          queue.push([nx, ny]);
        }
      }
    }
    return dist;
  }
  TM.distances = distances;

  // The shortest corridor path from (sx, sy) to (tx, ty), as a cell list.
  function shortestPath(maze, sx, sy, tx, ty) {
    var prev = new Array(maze.cols * maze.rows).fill(-2);
    var queue = [[sx, sy]];
    prev[idx(maze, sx, sy)] = -1;
    while (queue.length) {
      var cur = queue.shift(), x = cur[0], y = cur[1];
      if (x === tx && y === ty) break;
      for (var d = 0; d < 4; d++) {
        if (!canStep(maze, x, y, d, true)) continue;
        var nx = x + TM.DIRS[d].dx, ny = y + TM.DIRS[d].dy;
        if (prev[idx(maze, nx, ny)] === -2) {
          prev[idx(maze, nx, ny)] = idx(maze, x, y);
          queue.push([nx, ny]);
        }
      }
    }
    var path = [], at = idx(maze, tx, ty);
    if (prev[at] === -2) return path;
    while (at !== -1) {
      path.push({ x: at % maze.cols, y: Math.floor(at / maze.cols) });
      at = prev[at];
    }
    return path.reverse();
  }
  TM.shortestPath = shortestPath;

  function generate(level) {
    var rand = rng(level.seed);
    var cols = level.cols, rows = level.rows;
    var cells = [];
    for (var i = 0; i < cols * rows; i++) {
      cells.push({ walls: [true, true, true, true], seen: false });
    }
    var maze = {
      cols: cols, rows: rows, cells: cells,
      start: { x: 0, y: rows - 1 },
      exit: { x: cols - 1, y: 0 },
      key: null, gate: null, gems: [],
    };

    // Recursive backtracker, iterative so big boards cannot blow the stack.
    var stack = [{ x: maze.start.x, y: maze.start.y }];
    cells[idx(maze, maze.start.x, maze.start.y)].seen = true;
    while (stack.length) {
      var top = stack[stack.length - 1];
      var options = [];
      for (var d = 0; d < 4; d++) {
        var nx = top.x + TM.DIRS[d].dx, ny = top.y + TM.DIRS[d].dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        if (!cells[idx(maze, nx, ny)].seen) options.push(d);
      }
      if (!options.length) { stack.pop(); continue; }
      var dir = options[Math.floor(rand() * options.length)];
      var tx = top.x + TM.DIRS[dir].dx, ty = top.y + TM.DIRS[dir].dy;
      cells[idx(maze, top.x, top.y)].walls[dir] = false;
      cells[idx(maze, tx, ty)].walls[(dir + 2) % 4] = false;
      cells[idx(maze, tx, ty)].seen = true;
      stack.push({ x: tx, y: ty });
    }

    // Braid: knock down a few interior walls so loops (and choices) exist.
    var knocked = 0, guard = 0;
    while (knocked < level.braid && guard++ < 400) {
      var bx = Math.floor(rand() * cols), by = Math.floor(rand() * rows);
      var bd = Math.floor(rand() * 4);
      var cx = bx + TM.DIRS[bd].dx, cy = by + TM.DIRS[bd].dy;
      if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue;
      if (!cells[idx(maze, bx, by)].walls[bd]) continue;
      cells[idx(maze, bx, by)].walls[bd] = false;
      cells[idx(maze, cx, cy)].walls[(bd + 2) % 4] = false;
      knocked++;
    }

    // Gems hide in dead ends (never start/exit): the reward for risking a
    // wrong turn, priced against the rotation it triggers.
    var gemSpots = [];
    for (var gy = 0; gy < rows; gy++) {
      for (var gx = 0; gx < cols; gx++) {
        if (degree(maze, gx, gy) !== 1) continue;
        if (gx === maze.start.x && gy === maze.start.y) continue;
        if (gx === maze.exit.x && gy === maze.exit.y) continue;
        gemSpots.push({ x: gx, y: gy });
      }
    }
    for (var gi = gemSpots.length - 1; gi > 0; gi--) {
      var gj = Math.floor(rand() * (gi + 1));
      var tmp = gemSpots[gi]; gemSpots[gi] = gemSpots[gj]; gemSpots[gj] = tmp;
    }
    maze.gems = gemSpots.slice(0, level.gems || 0);

    if (level.key) {
      // Gate: the cell before the exit on the shortest route in.
      var route = shortestPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y);
      if (route.length > 3) maze.gate = route[route.length - 2];
      // Key: the dead end farthest from the exit (never the gate or start).
      var fromExit = distances(maze, maze.exit.x, maze.exit.y);
      var best = null, bestDist = -1;
      for (var y = 0; y < rows; y++) {
        for (var x = 0; x < cols; x++) {
          if (degree(maze, x, y) !== 1) continue;
          if (x === maze.start.x && y === maze.start.y) continue;
          if (maze.gate && x === maze.gate.x && y === maze.gate.y) continue;
          if (maze.gems.some(function (g) { return g.x === x && g.y === y; })) continue;
          var dd = fromExit[idx(maze, x, y)];
          if (dd > bestDist) { bestDist = dd; best = { x: x, y: y }; }
        }
      }
      maze.key = best;
    }
    return maze;
  }
  TM.generateMaze = generate;
})();
