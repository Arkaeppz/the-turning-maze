// main.js — game state and rules of HE WALKS WHEN YOU WALK.
// The law: the Warden guards the exit, and every step you take, he
// takes one too — straight down the shortest road to you. Standing
// still is safe and useless; every gem detour is priced in cells he
// closes while you walk it. If he touches you, he takes a heart and
// 200 points, then returns to his door. Four tools bend the law:
// snare freezes him, decoy misleads him, sprint outruns him, veil
// blinds him. Each charge is rationed per depth.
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
    // The Warden starts on his door. Every step you take is his too.
    warden: { x: features.exit.x, y: features.exit.y },
    wardenTrail: [{ x: features.exit.x, y: features.exit.y }],
    hearts: 3, caught: 0,
    tools: { ...level.tools },
    frozen: 0, decoy: null, decoySteps: 0, sprintSteps: 0, veilSteps: 0,
    hasKey: false,
    gemsTaken: 0, steps: 0, exitDist: 0, wardenDist: 0,
    score: keepScore ? state.score : 0,
    elapsed: 0, startedAt: performance.now(), running: false,
    finished: false, dead: false, grade: '', gradeNote: '',
    trail: [{ x: 0, y: 0 }], toast: null, busy: false,
  };
  maze.cells[0][0].visited = true;
  refreshDistances();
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

function refreshDistances() {
  const fromPlayer = distancesFrom(state.maze, state.px, state.py);
  state.exitDist = fromPlayer[state.exit.y][state.exit.x];
  state.wardenDist = fromPlayer[state.warden.y][state.warden.x];
}

// Nearest untaken gem, priced the way the law prices it: walking to
// it and back is road the Warden closes behind you.
function nearestGemPrice() {
  const dist = distancesFrom(state.maze, state.px, state.py);
  let best = null;
  for (const gem of state.gems) {
    if (gem.taken) continue;
    const d = dist[gem.y][gem.x];
    if (d >= 0 && (!best || d < best.d)) best = { gem, d };
  }
  return best;
}

// One Warden step: down the shortest road to his target. Frozen he
// does not walk; veiled he walks blind; decoyed he hunts the decoy.
function wardenStep() {
  if (state.frozen > 0) { state.frozen--; return; }
  if (state.sprintSteps > 0) { state.sprintSteps--; return; }
  const w = state.warden;
  if (state.veilSteps > 0) {
    state.veilSteps--;
    const options = DIRS.filter(d => canMove(state.maze, w.x, w.y, d));
    if (options.length) {
      const pick = options[Math.floor(Math.random() * options.length)];
      w.x += pick.dx; w.y += pick.dy;
    }
  } else {
    const target = (state.decoy && state.decoySteps > 0)
      ? state.decoy : { x: state.px, y: state.py };
    if (state.decoySteps > 0) state.decoySteps--;
    const dist = distancesFrom(state.maze, target.x, target.y);
    let bestDir = null, bestD = dist[w.y][w.x];
    for (const d of DIRS) {
      if (!canMove(state.maze, w.x, w.y, d)) continue;
      const nd = dist[w.y + d.dy][w.x + d.dx];
      if (nd >= 0 && nd < bestD) { bestD = nd; bestDir = d; }
    }
    if (bestDir) { w.x += bestDir.dx; w.y += bestDir.dy; }
  }
  state.wardenTrail.push({ x: w.x, y: w.y });
  if (state.wardenTrail.length > 40) state.wardenTrail.shift();
  refreshDistances();
  if (w.x === state.px && w.y === state.py) caught();
}

function caught() {
  state.hearts--;
  state.caught++;
  state.score = Math.max(0, state.score - 200);
  Sound.bump();
  if (state.hearts <= 0) {
    state.dead = true;
    state.finished = true;
    state.grade = 'D';
    state.gradeNote = 'He walked every step you did. Then one more.';
    toast('THE WARDEN TAKES THE LANTERN', 60000);
    return;
  }
  // He takes his price and returns to his door. The road resets;
  // the hearts do not.
  state.warden = { x: state.exit.x, y: state.exit.y };
  state.wardenTrail = [{ x: state.exit.x, y: state.exit.y }];
  state.frozen = 0; state.decoy = null; state.decoySteps = 0;
  refreshDistances();
  toast(`CAUGHT — HEART LOST · ${state.hearts} LEFT · HE RETURNS TO HIS DOOR`);
}

function collectHere() {
  for (const gem of state.gems) {
    if (!gem.taken && gem.x === state.px && gem.y === state.py) {
      gem.taken = true;
      state.gemsTaken++;
      state.score += 150;
      Sound.gem();
      toast(`GEM +150 — HE IS ${state.wardenDist} CELLS BEHIND YOU`);
    }
  }
  if (state.key && !state.key.taken && state.key.x === state.px && state.key.y === state.py) {
    state.key.taken = true;
    state.hasKey = true;
    state.score += 100;
    Sound.key();
    toast('KEY IN HAND — NOW OUTRUN HIM TO THE DOOR');
  }
}

function gradeRun() {
  const timeRatio = state.elapsed / state.level.par;
  const gemRatio = state.gems.length ? state.gemsTaken / state.gems.length : 1;
  const points = (timeRatio <= 1 ? 2 : timeRatio <= 1.6 ? 1 : 0)
    + (state.caught === 0 ? 2 : state.caught === 1 ? 1 : 0)
    + (gemRatio >= 0.99 ? 2 : gemRatio >= 0.5 ? 1 : 0);
  const grades = ['D', 'C', 'B', 'A', 'S', 'S+'];
  state.grade = grades[Math.min(points, 5)];
  state.gradeNote = points >= 5
    ? 'He never touched your shadow.'
    : points >= 3 ? 'You walked. He walked. You were faster.'
    : 'Every step was his too.';
}

function checkExit() {
  if (state.px !== state.exit.x || state.py !== state.exit.y) return false;
  if (state.gate && !state.gate.open) {
    if (state.hasKey) {
      state.gate.open = true;
      Sound.gate();
      toast('THE GATE GRINDS OPEN');
    } else {
      toast('LOCKED — THE KEY IS A DETOUR HE WILL PRICE');
      return false;
    }
  }
  state.finished = true;
  state.score += Math.max(0, Math.round((state.level.par - state.elapsed) * 5)) + 300;
  gradeRun();
  Sound.finish();
  return true;
}

function tryMove(dir) {
  if (state.busy || state.finished) return;
  if (!state.running) { state.running = true; state.startedAt = performance.now(); }
  if (!canMove(state.maze, state.px, state.py, dir)) {
    Sound.bump();
    return;
  }
  state.px += dir.dx; state.py += dir.dy; state.steps++;
  Sound.step();
  markVisited(state.px, state.py);
  refreshDistances();
  collectHere();
  if (checkExit()) return;
  // The law: you walked, so he walks.
  wardenStep();
  if (!state.finished && state.wardenDist <= 6 && state.frozen === 0) {
    toast(`HE IS ${state.wardenDist} CELLS BEHIND YOU`);
  }
}

// The tool belt: four ways to bend the law, each rationed.
function useTool(name) {
  if (state.busy || state.finished) return;
  if (state.tools[name] <= 0) { toast(`NO ${name.toUpperCase()} LEFT — HE WALKS UNBENT`); Sound.bump(); return; }
  state.tools[name]--;
  if (!state.running) { state.running = true; state.startedAt = performance.now(); }
  if (name === 'snare') {
    state.frozen = 5;
    toast('SNARE — HE DOES NOT WALK FOR 5 OF YOUR STEPS');
  } else if (name === 'decoy') {
    state.decoy = { x: state.px, y: state.py };
    state.decoySteps = 8;
    toast('DECOY LIT — HE HUNTS THE FALSE LANTERN');
  } else if (name === 'sprint') {
    state.sprintSteps = 4;
    toast('SPRINT — 4 STEPS HE CANNOT ANSWER');
  } else if (name === 'veil') {
    state.veilSteps = 6;
    toast('VEIL — HE WALKS BLIND FOR 6 STEPS');
  }
  Sound.key();
}

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};
const TOOL_KEYS = { Digit1: 'snare', Digit2: 'decoy', Digit3: 'sprint', Digit4: 'veil' };

window.addEventListener('keydown', event => {
  if (KEY_DIRS[event.code]) { event.preventDefault(); tryMove(KEY_DIRS[event.code]); }
  else if (TOOL_KEYS[event.code]) useTool(TOOL_KEYS[event.code]);
  else if (event.code === 'KeyR') startLevel(state.levelIndex, false);
  else if (event.code === 'Enter' && state.finished) {
    const next = state.levelIndex + 1;
    if (next >= LEVELS.length || state.dead) startLevel(0, false);
    else startLevel(next, true);
  }
});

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

// Screenshot staging: ?shot=cover|snare|key|finish poses a real
// mid-hunt state so the cover shows the law at full price.
function stageShot(kind) {
  if (kind === 'cover' || kind === 'snare') {
    startLevel(6, false);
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
      if (dist[y][x] <= 18 && explored > total * 0.30) break;
    }
    state.px = x; state.py = y;
    state.gems[0].taken = true; state.gems[1].taken = true;
    state.gemsTaken = 2; state.steps = 87;
    state.score = 460; state.elapsed = 58; state.running = false;
    state.hasKey = true; if (state.key) state.key.taken = true;
    if (state.gate) state.gate.open = true;
    // Pose the Warden down the road behind the bearer, close enough
    // that the price of the next gem is a real decision.
    const fromPlayer = distancesFrom(state.maze, x, y);
    let wardenCell = null, wardenD = kind === 'snare' ? 7 : 13;
    for (let cy = 1; cy < state.maze.rows - 2; cy++)
      for (let cx = 0; cx < state.maze.cols; cx++)
        if (fromPlayer[cy][cx] >= wardenD - 2 && fromPlayer[cy][cx] <= wardenD + 2
          && Math.abs(cx - state.exit.x) + Math.abs(cy - state.exit.y) > 3)
          wardenCell = { x: cx, y: cy };
    if (!wardenCell) wardenCell = { x: state.exit.x, y: state.exit.y };
    state.warden = wardenCell;
    state.wardenTrail = [wardenCell];
    if (kind === 'snare') {
      state.tools.snare--;
      state.frozen = 5;
      toast('SNARE — HE DOES NOT WALK FOR 5 OF YOUR STEPS', 60000);
    } else {
      refreshDistances();
      toast(`HE IS ${state.wardenDist} CELLS BEHIND YOU — EVERY STEP IS HIS TOO`, 60000);
    }
    refreshDistances();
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
    state.score = 310; state.elapsed = 41; state.steps = 39;
    refreshDistances();
    toast('KEY IN HAND — NOW OUTRUN HIM TO THE DOOR', 60000);
  } else if (kind === 'finish') {
    startLevel(6, false);
    state.px = state.exit.x; state.py = state.exit.y;
    state.gate.open = true; state.hasKey = true; state.key.taken = true;
    state.warden = { x: 0, y: 0 };
    for (const row of state.maze.cells) for (const c of row) c.visited = true;
    state.gems.forEach((g, i) => { if (i < 5) g.taken = true; });
    state.gemsTaken = 5; state.caught = 1; state.hearts = 2;
    state.elapsed = 92; state.score = 1240; state.steps = 121;
    state.finished = true;
    refreshDistances();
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
