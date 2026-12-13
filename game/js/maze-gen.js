// maze-gen.js — seeded maze generation and road distances.
// A maze is a grid of cells; each cell knows its four walls. The
// breadth-first distances are the game's arithmetic: how far the
// exit is, how far behind you the Warden walks, what a gem costs.
'use strict';

// Small deterministic PRNG so every level is the same maze every run.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

function blankCell(x, y) {
  return { x, y, n: true, e: true, s: true, w: true, visited: false };
}

// Recursive-backtracker carve with a few loops knocked through, so a
// wrong turn is a choice with a price, not a corridor with one answer.
function generateMaze(cols, rows, seed) {
  const rand = mulberry32(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) row.push(blankCell(x, y));
    cells.push(row);
  }
  const stack = [cells[0][0]];
  cells[0][0].visited = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map(d => ({ d, nx: cur.x + d.dx, ny: cur.y + d.dy }))
      .filter(o => o.nx >= 0 && o.ny >= 0 && o.nx < cols && o.ny < rows && !cells[o.ny][o.nx].visited);
    if (!options.length) { stack.pop(); continue; }
    const pick = options[Math.floor(rand() * options.length)];
    const next = cells[pick.ny][pick.nx];
    cur[pick.d.wall] = false;
    next[pick.d.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
  // Knock through ~8% of remaining inner walls to make loops.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      for (const d of [DIRS[1], DIRS[2]]) {
        const nx = x + d.dx, ny = y + d.dy;
        if (nx < cols && ny < rows && cells[y][x][d.wall] && rand() < 0.08) {
          cells[y][x][d.wall] = false;
          cells[ny][nx][d.opposite] = false;
        }
      }
    }
  }
  for (const row of cells) for (const c of row) c.visited = false;
  return { cols, rows, cells };
}

function wallCount(cell) {
  return (cell.n ? 1 : 0) + (cell.e ? 1 : 0) + (cell.s ? 1 : 0) + (cell.w ? 1 : 0);
}

function isDeadEnd(cell) {
  return wallCount(cell) === 3;
}

function canMove(maze, x, y, dir) {
  const cell = maze.cells[y][x];
  if (cell[dir.wall]) return false;
  const nx = x + dir.dx, ny = y + dir.dy;
  return nx >= 0 && ny >= 0 && nx < maze.cols && ny < maze.rows;
}

// Breadth-first distances from a cell, for placing the exit at the
// far end of the maze and the key somewhere worth the detour.
function distancesFrom(maze, sx, sy) {
  const dist = Array.from({ length: maze.rows }, () => new Array(maze.cols).fill(-1));
  const queue = [[sx, sy]];
  dist[sy][sx] = 0;
  while (queue.length) {
    const [x, y] = queue.shift();
    for (const d of DIRS) {
      if (!canMove(maze, x, y, d)) continue;
      const nx = x + d.dx, ny = y + d.dy;
      if (dist[ny][nx] === -1) {
        dist[ny][nx] = dist[y][x] + 1;
        queue.push([nx, ny]);
      }
    }
  }
  return dist;
}

