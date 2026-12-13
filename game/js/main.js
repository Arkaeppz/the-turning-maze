// main.js — game state and rules of THE EXIT FLEES.
// The law: stepping into a dead end turns the whole maze 90 degrees,
// gravity drops you — and the EXIT flees to the farthest dead end
// from where you land. Every gem is priced in exit distance: take
// +150 and the door runs. Hand-turns (Q/E) are rationed per level,
// and they scare the exit too.
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

let state = null;

function placeFeatures(level, maze) {
  const dist = distancesFrom(maze, 0, 0);
  let exit = { x: maze.cols - 1, y: maze.rows - 1 }, best = -1;
  const deadEnds = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (dist[y][x] > best) { best = dist[y][x]; exit = { x, y }; }
      if (isDeadEnd(maze.cells[y][x]) && !(x === 0 && y === 0)) deadEnds.push({ x, y, d: dist[y][x] });
    }
  }
  deadEnds.sort((a, b) => b.d - a.d);
  const gems = deadEnds
    .filter(p => !(p.x === exit.x && p.y === exit.y))
    .slice(0, level.gems)
    .map(p => ({ x: p.x, y: p.y, taken: false }));
  let key = null, gate = null;
  if (level.keyGate) {
    // Key in a far dead end without a gem; gate guards the exit cell's
    // approach by sitting on the exit itself until opened.
    const keySpot = deadEnds.find(p => !gems.some(g => g.x === p.x && g.y === p.y)
      && !(p.x === exit.x && p.y === exit.y)) || deadEnds[deadEnds.length - 1];
    key = { x: keySpot.x, y: keySpot.y, taken: false };
    gate = { x: exit.x, y: exit.y, open: false };
  }
  return { exit, gems, key, gate };
}

function startLevel(index, keepScore) {
  const level = LEVELS[index];
  const maze = generateMaze(level.cols, level.rows, level.seed);
  const features = placeFeatures(level, maze);
  state = {
    level, levelIndex: index, maze,
    px: 0, py: 0, orientation: 0,
    exit: features.exit, gems: features.gems, key: features.key, gate: features.gate,
    hasKey: false, handTurns: level.handTurns,
    wrongTurns: 0, gemsTaken: 0, steps: 0, exitDist: 0, exitFled: 0,
    score: keepScore ? state.score : 0,
    elapsed: 0, startedAt: performance.now(), running: false,
    finished: false, grade: '', gradeNote: '',
    trail: [{ x: 0, y: 0 }], spin: null, toast: null, busy: false,
  };
  maze.cells[0][0].visited = true;
  state.exitDist = exitDistance();
}

function toast(text, ms) {
  state.toast = { text, until: performance.now() + (ms || 2200) };
}

function markVisited(x, y) {
  const cell = state.maze.cells[y][x];
  if (!cell.visited) {
    cell.visited = true;
    state.trail.push({ x, y });
  }
}

function exitDistance() {
  const dist = distancesFrom(state.maze, state.px, state.py);
  return dist[state.exit.y][state.exit.x];
}

// The twist: the door is alive. After every turn it flees to the
// dead end farthest from the bearer — never onto a gem or the key —
// so each wrong turn is paid for in cells between you and out.
function fleeExit() {
  const dist = distancesFrom(state.maze, state.px, state.py);
  let best = null, bestD = dist[state.exit.y][state.exit.x];
  for (let y = 0; y < state.maze.rows; y++) {
    for (let x = 0; x < state.maze.cols; x++) {
      if (!isDeadEnd(state.maze.cells[y][x])) continue;
      if (x === state.px && y === state.py) continue;
      if (state.gems.some(g => !g.taken && g.x === x && g.y === y)) continue;
      if (state.key && !state.key.taken && state.key.x === x && state.key.y === y) continue;
      if (dist[y][x] > bestD) { bestD = dist[y][x]; best = { x, y }; }
    }
  }
  if (best) {
    state.exit = best;
    if (state.gate) state.gate = { x: best.x, y: best.y, open: state.gate.open };
    state.exitFled++;
  }
  state.exitDist = exitDistance();
  return best !== null;
}

// Turn the world: rotate maze and every feature riding on it, animate
// the spin, then let gravity drop the bearer to the new floor.
function turnMaze(dir, reason) {
  if (state.busy || state.finished) return;
  state.busy = true;
  Sound.turn();
  const before = { cols: state.maze.cols, rows: state.maze.rows };
  const spinFrom = 0, spinTo = dir * Math.PI / 2;
  const t0 = performance.now(), dur = 620;
  state.spin = { angle: 0 };
  const animate = now => {
    const k = Math.min(1, (now - t0) / dur);
    const ease = 1 - Math.pow(1 - k, 3);
    state.spin.angle = spinFrom + (spinTo - spinFrom) * ease;
    if (k < 1) { requestAnimationFrame(animate); return; }
    state.spin = null;
    state.maze = rotateMaze(state.maze, dir);
    state.orientation = (state.orientation + dir + 4) % 4;
    const rp = p => rotatePoint(p.x, p.y, before.cols, before.rows, dir);
    const player = rp({ x: state.px, y: state.py });
    state.exit = rp(state.exit);
    state.gems = state.gems.map(g => ({ ...rp(g), taken: g.taken }));
    if (state.key) state.key = { ...rp(state.key), taken: state.key.taken };
    if (state.gate) state.gate = { ...rp(state.gate), open: state.gate.open };
    state.trail = state.trail.map(p => rp(p));
    const landed = applyGravity(state.maze, player.x, player.y);
    state.px = landed.x; state.py = landed.y;
    if (landed.fell > 0) Sound.fall(landed.fell);
    markVisited(state.px, state.py);
    const fled = fleeExit();
    state.busy = false;
    toast(fled
      ? `THE EXIT FLED — NOW ${state.exitDist} CELLS AWAY`
      : `THE MAZE TURNS 90° · YOU FELL ${landed.fell}`);
    collectHere();
    checkExit();
  };
  requestAnimationFrame(animate);
}

function collectHere() {
  for (const gem of state.gems) {
    if (!gem.taken && gem.x === state.px && gem.y === state.py) {
      gem.taken = true;
      state.gemsTaken++;
      state.score += 150;
      Sound.gem();
      toast('GEM +150 — AND THE EXIT RUNS');
    }
  }
  if (state.key && !state.key.taken && state.key.x === state.px && state.key.y === state.py) {
    state.key.taken = true;
    state.hasKey = true;
    state.score += 100;
    Sound.key();
    toast('KEY IN HAND — THE GATE WILL OPEN');
  }
}

function gradeRun() {
  const timeRatio = state.elapsed / state.level.par;
  const gemRatio = state.gems.length ? state.gemsTaken / state.gems.length : 1;
  const points = (timeRatio <= 1 ? 2 : timeRatio <= 1.6 ? 1 : 0)
    + (state.wrongTurns <= 2 ? 2 : state.wrongTurns <= 5 ? 1 : 0)
    + (gemRatio >= 0.99 ? 2 : gemRatio >= 0.5 ? 1 : 0);
  const grades = ['D', 'C', 'B', 'A', 'S', 'S+'];
  state.grade = grades[Math.min(points, 5)];
  state.gradeNote = points >= 5
    ? 'Down obeyed you. This time.'
    : points >= 3 ? 'The maze turned. You turned faster.'
    : 'Every dead end took its 90°.';
}

function checkExit() {
  if (state.px !== state.exit.x || state.py !== state.exit.y) return;
  if (state.gate && !state.gate.open) {
    if (state.hasKey) {
      state.gate.open = true;
      Sound.gate();
      toast('THE GATE GRINDS OPEN');
    } else {
      toast('LOCKED — FIND THE KEY IN A DEAD END');
      return;
    }
  }
  state.finished = true;
  state.score += Math.max(0, Math.round((state.level.par - state.elapsed) * 5)) + 300;
  gradeRun();
  Sound.finish();
}

function tryMove(dir) {
  if (state.busy || state.finished) return;
  if (!state.running) { state.running = true; state.startedAt = performance.now(); }
  if (!canMove(state.maze, state.px, state.py, dir)) {
    Sound.bump();
    return;
  }
  state.px += dir.dx; state.py += dir.dy; state.steps++;
  state.exitDist = exitDistance();
  Sound.step();
  markVisited(state.px, state.py);
  collectHere();
  if (state.px === state.exit.x && state.py === state.exit.y) { checkExit(); return; }
  // The law: a dead end turns the world.
  if (isDeadEnd(state.maze.cells[state.py][state.px])) {
    state.wrongTurns++;
    state.score = Math.max(0, state.score - 40);
    turnMaze(state.wrongTurns % 2 === 1 ? 1 : -1, 'dead');
  }
}

function handTurn(dir) {
  if (state.busy || state.finished) return;
  if (state.handTurns <= 0) { toast('NO HAND-TURNS LEFT — DOWN DECIDES NOW'); Sound.bump(); return; }
  state.handTurns--;
  if (!state.running) { state.running = true; state.startedAt = performance.now(); }
  turnMaze(dir, 'hand');
}

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};

window.addEventListener('keydown', event => {
  if (KEY_DIRS[event.code]) { event.preventDefault(); tryMove(KEY_DIRS[event.code]); }
  else if (event.code === 'KeyQ') handTurn(-1);
  else if (event.code === 'KeyE') handTurn(1);
  else if (event.code === 'KeyR') startLevel(state.levelIndex, false);
  else if (event.code === 'Enter' && state.finished) {
    const next = state.levelIndex + 1;
    if (next >= LEVELS.length) startLevel(0, false);
    else startLevel(next, true);
  }
});

// Clicking a neighbouring cell walks there; clicking the bearer
// spends a hand-turn toward the click side.
canvas.addEventListener('click', event => {
  if (state.busy || state.finished) return;
  const rect = canvas.getBoundingClientRect();
  const mx = (event.clientX - rect.left) * (VIEW.w / rect.width);
  const my = (event.clientY - rect.top) * (VIEW.h / rect.height);
  const geo = cellGeometry(state.maze);
  const cx = Math.floor((mx - geo.ox) / geo.size);
  const cy = Math.floor((my - geo.oy) / geo.size);
  const dx = cx - state.px, dy = cy - state.py;
  if (Math.abs(dx) + Math.abs(dy) === 1) {
    tryMove(DIRS.find(d => d.dx === dx && d.dy === dy));
  }
});

// Screenshot staging: ?shot=cover|rotate|key|finish poses a real
// mid-run state so the cover shows the game at its most complete.
function stageShot(kind) {
  if (kind === 'cover') {
    startLevel(6, false);
    // Walk a real path part-way, exploring ~43% of the map.
    const dist = distancesFrom(state.maze, state.exit.x, state.exit.y);
    let { x, y } = { x: 0, y: 0 };
    const total = state.maze.cols * state.maze.rows;
    let explored = 1;
    const rand = mulberry32(4242);
    while (explored < total * 0.43) {
      const options = DIRS.filter(d => canMove(state.maze, x, y, d));
      const toward = options.filter(d => dist[y + d.dy][x + d.dx] < dist[y][x]);
      const pick = (toward.length && rand() < 0.72)
        ? toward[Math.floor(rand() * toward.length)]
        : options[Math.floor(rand() * options.length)];
      x += pick.dx; y += pick.dy;
      if (!state.maze.cells[y][x].visited) { state.maze.cells[y][x].visited = true; explored++; state.trail.push({ x, y }); }
      if (x === state.exit.x && y === state.exit.y) break;
    }
    state.px = x; state.py = y;
    state.gems[0].taken = true; state.gems[1].taken = true;
    state.gemsTaken = 2; state.wrongTurns = 3; state.handTurns = 1;
    state.score = 460; state.elapsed = 58; state.running = false;
    state.hasKey = true; if (state.key) state.key.taken = true;
    if (state.gate) state.gate.open = true;
    fleeExit(); state.exitFled = 3;
    toast(`THE EXIT FLED — NOW ${state.exitDist} CELLS AWAY`, 60000);
  } else if (kind === 'rotate') {
    stageShot('cover');
    state.spin = { angle: Math.PI / 5.2 };
    toast('THE WORLD TURNS — THE EXIT IS RUNNING', 60000);
  } else if (kind === 'key') {
    startLevel(2, false);
    state.px = state.key.x; state.py = state.key.y;
    state.hasKey = true; state.key.taken = true;
    const dist = distancesFrom(state.maze, 0, 0);
    for (let cy = 0; cy < state.maze.rows; cy++)
      for (let cx = 0; cx < state.maze.cols; cx++)
        if (dist[cy][cx] >= 0 && dist[cy][cx] < 14) {
          state.maze.cells[cy][cx].visited = true;
          state.trail.push({ x: cx, y: cy });
        }
    state.wrongTurns = 2; state.score = 310; state.elapsed = 41;
    toast('KEY IN HAND — THE GATE WILL OPEN', 60000);
  } else if (kind === 'finish') {
    startLevel(6, false);
    state.px = state.exit.x; state.py = state.exit.y;
    state.gate.open = true; state.hasKey = true; state.key.taken = true;
    for (const row of state.maze.cells) for (const c of row) c.visited = true;
    state.gems.forEach((g, i) => { if (i < 5) g.taken = true; });
    state.gemsTaken = 5; state.wrongTurns = 3; state.elapsed = 92; state.score = 1240;
    state.finished = true;
    gradeRun();
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot); else startLevel(0, false);

function frame(now) {
  if (state.running && !state.finished) {
    state.elapsed = (now - state.startedAt) / 1000;
  }
  renderFrame(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
