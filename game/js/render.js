// render.js — the painted frame: a lantern-lit stone deep, the maze
// as carved rock, the law priced on a banner, the dilemma in a card,
// and a minimap that fills gold as the bearer explores.
'use strict';

const VIEW = { w: 1280, h: 800, mazeX: 36, mazeY: 118, mazeW: 856, mazeH: 596, panelX: 916, panelW: 328 };
const INK = {
  deep: '#07121d', stone: '#1d4257', stoneHi: '#4d8296', stoneLo: '#0b1e2b',
  floor: '#0e2434', floorHi: '#17384c', gold: '#f2c14e', amber: '#e08a3c',
  parchment: '#f3e3bd', muted: '#9db8c4', teal: '#2fd4c4', red: '#e4573d',
  moss: '#3f7d5a', violet: '#7a5fb0',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function seededRand(seed) { return mulberry32(seed); }

// Painted backdrop: layered rock, arch silhouettes, hanging lanterns,
// drifting motes. Deterministic per level so screenshots are stable.
function paintBackdrop(ctx, state, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#0a1c2c'); g.addColorStop(0.55, '#071521'); g.addColorStop(1, '#040b13');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const rand = seededRand(state.level.seed * 7 + 13);
  // Far rock strata.
  for (let i = 0; i < 26; i++) {
    const y = rand() * VIEW.h, w = 140 + rand() * 420, x = rand() * VIEW.w - 80;
    ctx.fillStyle = `rgba(${18 + rand() * 22},${44 + rand() * 30},${58 + rand() * 30},${0.16 + rand() * 0.2})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y - 14 - rand() * 30);
    ctx.lineTo(x + w - 30, y + 26 + rand() * 40);
    ctx.lineTo(x + 24, y + 34 + rand() * 30);
    ctx.closePath(); ctx.fill();
  }
  // Great arch behind the maze.
  ctx.strokeStyle = 'rgba(64,110,130,0.5)'; ctx.lineWidth = 26;
  ctx.beginPath(); ctx.arc(464, 430, 470, Math.PI, 0); ctx.stroke();
  ctx.strokeStyle = 'rgba(242,193,78,0.16)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(464, 430, 486, Math.PI, 0); ctx.stroke();
  // Hanging lanterns with warm halos.
  const lanterns = [[1248, 120], [24, 300], [1248, 430], [24, 560]];
  for (const [lx, ly] of lanterns) {
    const flicker = 0.9 + 0.1 * Math.sin(t / 300 + lx);
    const halo = ctx.createRadialGradient(lx, ly + 18, 2, lx, ly + 18, 92 * flicker);
    halo.addColorStop(0, 'rgba(255,196,92,0.5)');
    halo.addColorStop(0.4, 'rgba(224,138,60,0.18)');
    halo.addColorStop(1, 'rgba(224,138,60,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(lx, ly + 18, 92 * flicker, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(20,34,44,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, ly); ctx.stroke();
    ctx.fillStyle = '#1b2f3d'; roundRect(ctx, lx - 11, ly, 22, 34, 5); ctx.fill();
    ctx.strokeStyle = INK.gold; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.ellipse(lx, ly + 17, 6, 10, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Motes.
  ctx.fillStyle = 'rgba(243,227,189,0.35)';
  for (let i = 0; i < 70; i++) {
    const mx = (rand() * VIEW.w + Math.sin(t / 1600 + i) * 8) % VIEW.w;
    const my = (rand() * VIEW.h + t / 90 + i * 37) % VIEW.h;
    ctx.fillRect(mx, my, 2, 2);
  }
  // Vignette.
  const v = ctx.createRadialGradient(640, 400, 320, 640, 400, 860);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

function cellGeometry(maze) {
  const size = Math.min(VIEW.mazeW / maze.cols, VIEW.mazeH / maze.rows);
  return {
    size,
    ox: VIEW.mazeX + (VIEW.mazeW - size * maze.cols) / 2,
    oy: VIEW.mazeY + (VIEW.mazeH - size * maze.rows) / 2,
  };
}

// Stone walls with a lit top edge and moss in the joints; floors are
// worn slabs, explored ones chalked gold along the bearer's trail.
function paintMaze(ctx, state, t) {
  const { maze } = state;
  const geo = cellGeometry(maze);
  const { size, ox, oy } = geo;
  // Plinth shadow under the whole board.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, ox - 16, oy - 10, size * maze.cols + 32, size * maze.rows + 40, 18); ctx.fill();
  ctx.fillStyle = '#0a1a28';
  roundRect(ctx, ox - 12, oy - 14, size * maze.cols + 24, size * maze.rows + 28, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.35)'; ctx.lineWidth = 2; ctx.stroke();

  const rand = seededRand(state.level.seed * 31 + state.orientation * 7);
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const cell = maze.cells[y][x];
      const px = ox + x * size, py = oy + y * size;
      const tone = rand();
      ctx.fillStyle = cell.visited ? '#14404a' : (tone > 0.5 ? INK.floor : '#0c2030');
      ctx.fillRect(px, py, size, size);
      // Slab seams and speckle.
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, size - 1, size - 1);
      if (tone > 0.72) {
        ctx.fillStyle = 'rgba(63,125,90,0.5)';
        ctx.beginPath(); ctx.ellipse(px + size * (0.2 + tone * 0.5), py + size * 0.82, size * 0.16, size * 0.07, 0, 0, Math.PI * 2); ctx.fill();
      }
      if (cell.visited) {
        ctx.fillStyle = 'rgba(242,193,78,0.13)';
        ctx.fillRect(px + 2, py + 2, size - 4, size - 4);
      }
    }
  }
  // Chalk trail through explored cells.
  if (state.trail.length > 1) {
    ctx.strokeStyle = 'rgba(243,227,189,0.55)';
    ctx.lineWidth = Math.max(2, size * 0.09);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.setLineDash([size * 0.22, size * 0.16]);
    ctx.beginPath();
    state.trail.forEach((p, i) => {
      const cx = ox + (p.x + 0.5) * size, cy = oy + (p.y + 0.5) * size;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  // Walls: thick carved stone, highlight on the lantern side.
  const wallW = Math.max(5, size * 0.20);
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const cell = maze.cells[y][x];
      const px = ox + x * size, py = oy + y * size;
      const drawWall = (x1, y1, x2, y2) => {
        ctx.strokeStyle = INK.stoneLo; ctx.lineWidth = wallW + 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = INK.stone; ctx.lineWidth = wallW;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = INK.stoneHi; ctx.lineWidth = Math.max(2, wallW * 0.34);
        ctx.beginPath(); ctx.moveTo(x1, y1 - wallW * 0.24); ctx.lineTo(x2, y2 - wallW * 0.24); ctx.stroke();
      };
      if (cell.n) drawWall(px, py, px + size, py);
      if (cell.w) drawWall(px, py, px, py + size);
      if (y === maze.rows - 1 && cell.s) drawWall(px, py + size, px + size, py + size);
      if (x === maze.cols - 1 && cell.e) drawWall(px + size, py, px + size, py + size);
    }
  }
  paintExitDoor(ctx, state, geo, t);
  for (const gem of state.gems) if (!gem.taken) paintGem(ctx, geo, gem, t);
  if (state.key && !state.key.taken) paintKey(ctx, geo, state.key, t);
  if (state.gate && !state.gate.open) paintGate(ctx, geo, state.gate);
  // The fleeing door's trail: dashed gold from bearer to EXIT.
  ctx.strokeStyle = 'rgba(242,193,78,0.65)'; ctx.lineWidth = 3;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(ox + (state.px + 0.5) * size, oy + (state.py + 0.5) * size);
  ctx.lineTo(ox + (state.exit.x + 0.5) * size, oy + (state.exit.y + 0.5) * size);
  ctx.stroke(); ctx.setLineDash([]);
  paintBearer(ctx, state, geo, t);
  return geo;
}

function paintExitDoor(ctx, state, geo, t) {
  const { size, ox, oy } = geo;
  const px = ox + state.exit.x * size, py = oy + state.exit.y * size;
  const pulse = 0.75 + 0.25 * Math.sin(t / 420);
  const halo = ctx.createRadialGradient(px + size / 2, py + size / 2, 2, px + size / 2, py + size / 2, size * 1.5);
  halo.addColorStop(0, `rgba(255,214,110,${0.55 * pulse})`);
  halo.addColorStop(1, 'rgba(255,214,110,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(px + size / 2, py + size / 2, size * 1.5, 0, Math.PI * 2); ctx.fill();
  // Arched golden door.
  const dw = size * 0.62, dh = size * 0.86, dx = px + (size - dw) / 2, dy = py + size - dh - 2;
  const dg = ctx.createLinearGradient(dx, dy, dx, dy + dh);
  dg.addColorStop(0, '#ffe9a8'); dg.addColorStop(0.5, INK.gold); dg.addColorStop(1, INK.amber);
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.moveTo(dx, dy + dh); ctx.lineTo(dx, dy + dw / 2);
  ctx.arc(dx + dw / 2, dy + dw / 2, dw / 2, Math.PI, 0);
  ctx.lineTo(dx + dw, dy + dh); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#7a4d16'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(122,77,22,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(dx + dw / 2, dy + 4); ctx.lineTo(dx + dw / 2, dy + dh); ctx.stroke();
  ctx.fillStyle = '#5c3a10';
  ctx.beginPath(); ctx.arc(dx + dw * 0.38, dy + dh * 0.58, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(dx + dw * 0.62, dy + dh * 0.58, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3cf';
  ctx.font = `900 ${Math.max(11, size * 0.30)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', px + size / 2, py < VIEW.mazeY + 24 ? py + size + 16 : py - 6);
}

function paintGem(ctx, geo, gem, t) {
  const { size, ox, oy } = geo;
  const cx = ox + (gem.x + 0.5) * size, cy = oy + (gem.y + 0.5) * size + Math.sin(t / 500 + gem.x) * 2;
  const r = size * 0.21;
  const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.6);
  halo.addColorStop(0, 'rgba(47,212,196,0.5)'); halo.addColorStop(1, 'rgba(47,212,196,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, r * 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK.teal;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.72, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.72, cy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.72, cy); ctx.lineTo(cx, cy);
  ctx.closePath(); ctx.fill();
}

function paintKey(ctx, geo, key, t) {
  const { size, ox, oy } = geo;
  const cx = ox + (key.x + 0.5) * size, cy = oy + (key.y + 0.5) * size + Math.sin(t / 460) * 2;
  const r = size * 0.20;
  ctx.strokeStyle = INK.gold; ctx.lineWidth = Math.max(3, size * 0.09); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx - r * 0.55, cy, r * 0.62, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + r * 1.25, cy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + r * 0.85, cy); ctx.lineTo(cx + r * 0.85, cy + r * 0.55); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + r * 1.25, cy); ctx.lineTo(cx + r * 1.25, cy + r * 0.75); ctx.stroke();
}

function paintGate(ctx, geo, gate) {
  const { size, ox, oy } = geo;
  const px = ox + gate.x * size, py = oy + gate.y * size;
  ctx.fillStyle = 'rgba(20,16,30,0.38)';
  ctx.fillRect(px + 3, py + 3, size - 6, size - 6);
  ctx.strokeStyle = '#8d97a8'; ctx.lineWidth = Math.max(3, size * 0.09);
  for (let i = 1; i <= 3; i++) {
    const bx = px + (size * i) / 4;
    ctx.beginPath(); ctx.moveTo(bx, py + 4); ctx.lineTo(bx, py + size - 4); ctx.stroke();
  }
  ctx.strokeStyle = INK.violet; ctx.lineWidth = 2;
  ctx.strokeRect(px + 4, py + 4, size - 8, size - 8);
  ctx.fillStyle = INK.parchment;
  ctx.font = `900 ${Math.max(10, size * 0.26)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('LOCKED', px + size / 2, py + size / 2 + 4);
}

// The lantern bearer: hooded cloak, warm face, lantern held ahead —
// the one bright figure the eye tracks through the stone.
function paintBearer(ctx, state, geo, t) {
  const { size, ox, oy } = geo;
  const cx = ox + (state.px + 0.5) * size;
  const cy = oy + (state.py + 0.5) * size + Math.sin(t / 380) * 1.5;
  const s = size;
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, s * 1.35);
  halo.addColorStop(0, 'rgba(255,205,105,0.42)'); halo.addColorStop(1, 'rgba(255,205,105,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, s * 1.35, 0, Math.PI * 2); ctx.fill();
  // Cloak.
  ctx.fillStyle = '#8a3324';
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.42);
  ctx.quadraticCurveTo(cx + s * 0.34, cy - s * 0.1, cx + s * 0.30, cy + s * 0.42);
  ctx.lineTo(cx - s * 0.30, cy + s * 0.42);
  ctx.quadraticCurveTo(cx - s * 0.34, cy - s * 0.1, cx, cy - s * 0.42);
  ctx.fill();
  ctx.fillStyle = '#a8432c';
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.42);
  ctx.quadraticCurveTo(cx + s * 0.20, cy - s * 0.05, cx + s * 0.16, cy + s * 0.42);
  ctx.lineTo(cx - s * 0.05, cy + s * 0.42);
  ctx.quadraticCurveTo(cx - s * 0.10, cy - s * 0.05, cx, cy - s * 0.42);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#6e281b';
  ctx.beginPath(); ctx.arc(cx, cy - s * 0.24, s * 0.21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(cx, cy - s * 0.21, s * 0.135, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a1a12';
  ctx.beginPath(); ctx.arc(cx - s * 0.05, cy - s * 0.23, s * 0.022, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + s * 0.05, cy - s * 0.23, s * 0.022, 0, Math.PI * 2); ctx.fill();
  // Lantern in hand.
  const lx = cx + s * 0.34, ly = cy + s * 0.12;
  ctx.strokeStyle = '#f0c8a0'; ctx.lineWidth = Math.max(2.5, s * 0.07); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx + s * 0.14, cy + s * 0.02); ctx.lineTo(lx, ly - s * 0.08); ctx.stroke();
  ctx.fillStyle = '#1b2f3d'; roundRect(ctx, lx - s * 0.11, ly - s * 0.10, s * 0.22, s * 0.30, 4); ctx.fill();
  ctx.strokeStyle = INK.gold; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.ellipse(lx, ly + s * 0.05, s * 0.055, s * 0.095, 0, 0, Math.PI * 2); ctx.fill();
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// Title banner with the law as arithmetic, across the top.
function paintBanner(ctx, state) {
  ctx.textAlign = 'left';
  ctx.fillStyle = INK.parchment;
  ctx.font = '900 44px Georgia, serif';
  ctx.fillText('THE EXIT FLEES', 36, 58);
  ctx.fillStyle = INK.gold;
  ctx.font = '900 25px Georgia, serif';
  ctx.fillText('1 WRONG TURN = 90°  ·  THE EXIT FLEES TO THE FARTHEST DEAD END', 38, 92);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK.muted;
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText(`LEVEL ${state.levelIndex + 1} / ${LEVELS.length} — ${state.level.name}`, VIEW.w - 36, 52);
  ctx.fillStyle = INK.parchment;
  ctx.font = '900 24px Georgia, serif';
  ctx.fillText(`TIME ${formatTime(state.elapsed)}   PAR ${formatTime(state.level.par)}`, VIEW.w - 36, 86);
}

// Right panel: the priced dilemma, the run counters, the filling map.
function paintPanel(ctx, state) {
  const x = VIEW.panelX, w = VIEW.panelW;
  ctx.fillStyle = 'rgba(8,22,34,0.88)';
  roundRect(ctx, x, VIEW.mazeY, w, VIEW.mazeH, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.4)'; ctx.lineWidth = 2; ctx.stroke();

  // Dilemma card: the live choice, priced both ways, loser named.
  const dx = x + 16, dw = w - 32;
  ctx.fillStyle = 'rgba(58,32,18,0.85)';
  roundRect(ctx, dx, VIEW.mazeY + 16, dw, 148, 12); ctx.fill();
  ctx.strokeStyle = INK.amber; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = INK.gold; ctx.font = '900 19px Georgia, serif';
  ctx.fillText('THE GEM OR THE DOOR?', dx + 14, VIEW.mazeY + 44);
  ctx.fillStyle = INK.parchment; ctx.font = '700 16.5px Georgia, serif';
  ctx.fillText('Take the gem:  +150 pts', dx + 14, VIEW.mazeY + 74);
  ctx.fillStyle = INK.red;
  ctx.fillText('…maze TURNS 90°, EXIT FLEES', dx + 14, VIEW.mazeY + 100);
  ctx.fillStyle = INK.muted; ctx.font = '700 15px Georgia, serif';
  ctx.fillText(`Exit is ${state.exitDist} cells away. It runs farther.`, dx + 14, VIEW.mazeY + 126);
  ctx.fillStyle = INK.teal;
  ctx.fillText('Walk away: door stays where it is.', dx + 14, VIEW.mazeY + 150);

  // Counters.
  const rows = [
    ['EXIT DISTANCE', `${state.exitDist} CELLS`, INK.red],
    ['WRONG TURNS', String(state.wrongTurns), INK.red],
    ['HAND-TURNS LEFT', `${state.handTurns}  (Q / E)`, INK.gold],
    ['GEMS', `${state.gemsTaken} / ${state.gems.length}`, INK.teal],
    ['KEY', state.level.keyGate ? (state.hasKey ? 'IN HAND' : 'NOT FOUND') : 'NO GATE', INK.parchment],
    ['SCORE', String(state.score), INK.gold],
  ];
  let ry = VIEW.mazeY + 196;
  for (const [label, value, color] of rows) {
    ctx.fillStyle = INK.muted; ctx.font = '700 14px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText(label, dx + 2, ry);
    ctx.fillStyle = color; ctx.font = '900 19px Georgia, serif'; ctx.textAlign = 'right';
    ctx.fillText(value, dx + dw - 2, ry);
    ctx.strokeStyle = 'rgba(157,184,196,0.18)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(dx, ry + 9); ctx.lineTo(dx + dw, ry + 9); ctx.stroke();
    ry += 33;
  }

  paintMinimap(ctx, state, dx, ry + 8, dw);

  // Controls line.
  ctx.fillStyle = INK.muted; ctx.font = '700 14.5px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('ARROWS / WASD move · Q E hand-turn · R restart', x + w / 2, VIEW.mazeY + VIEW.mazeH - 16);
}

// The map that fills: explored cells gold, bearer red, exit a door.
function paintMinimap(ctx, state, x, y, w) {
  const { maze } = state;
  const explored = maze.cells.flat().filter(c => c.visited).length;
  const pct = Math.round((explored / (maze.cols * maze.rows)) * 100);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK.parchment; ctx.font = '900 16px Georgia, serif';
  ctx.fillText('MAP', x + 2, y + 4);
  ctx.textAlign = 'right'; ctx.fillStyle = INK.gold;
  ctx.fillText(`${pct}% EXPLORED`, x + w - 2, y + 4);
  const mh = 150;
  const cell = Math.min(w / maze.cols, mh / maze.rows);
  const ox = x + (w - cell * maze.cols) / 2, oy = y + 14;
  ctx.fillStyle = 'rgba(4,12,20,0.9)';
  roundRect(ctx, ox - 6, oy - 6, cell * maze.cols + 12, cell * maze.rows + 12, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(157,184,196,0.3)'; ctx.lineWidth = 1; ctx.stroke();
  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) {
      const c = maze.cells[cy][cx];
      ctx.fillStyle = c.visited ? 'rgba(242,193,78,0.85)' : 'rgba(43,85,104,0.55)';
      ctx.fillRect(ox + cx * cell + 0.5, oy + cy * cell + 0.5, cell - 1, cell - 1);
    }
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(ox + state.exit.x * cell - 1, oy + state.exit.y * cell - 1, cell + 2, cell + 2);
  ctx.fillStyle = INK.red;
  ctx.beginPath();
  ctx.arc(ox + (state.px + 0.5) * cell, oy + (state.py + 0.5) * cell, Math.max(3, cell * 0.42), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
}

// Breadth footer, counted from the level data.
function paintFooter(ctx) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,22,34,0.85)';
  roundRect(ctx, 36, VIEW.h - 62, VIEW.w - 72, 44, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = INK.parchment;
  ctx.font = '900 20px Georgia, serif';
  ctx.fillText(
    `${BREADTH.levels} LEVELS · ${BREADTH.gems} GEMS · ${BREADTH.lockedLevels} KEY-GATED DEPTHS · ${BREADTH.handTurns} HAND-TURNS · EVERY TURN, THE EXIT FLEES`,
    VIEW.w / 2, VIEW.h - 33);
}

// Finish overlay: the grade lands with the run's arithmetic.
function paintFinish(ctx, state) {
  ctx.fillStyle = 'rgba(4,10,17,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 620, h = 380, x = (VIEW.w - w) / 2, y = (VIEW.h - h) / 2;
  ctx.fillStyle = 'rgba(10,26,40,0.97)';
  roundRect(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = INK.gold; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.gold; ctx.font = '900 46px Georgia, serif';
  ctx.fillText(state.levelIndex + 1 >= LEVELS.length ? 'YOU ESCAPED THE DEEP' : 'THE DOOR OPENS', VIEW.w / 2, y + 72);
  ctx.fillStyle = INK.parchment; ctx.font = '900 92px Georgia, serif';
  ctx.fillText(state.grade, VIEW.w / 2, y + 176);
  ctx.font = '700 21px Georgia, serif'; ctx.fillStyle = INK.muted;
  const lines = [
    `TIME ${formatTime(state.elapsed)}  ·  PAR ${formatTime(state.level.par)}`,
    `WRONG TURNS ${state.wrongTurns}  ·  GEMS ${state.gemsTaken}/${state.gems.length}  ·  SCORE ${state.score}`,
    state.gradeNote,
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, y + 228 + i * 36));
  ctx.fillStyle = INK.teal; ctx.font = '900 20px Georgia, serif';
  ctx.fillText(state.levelIndex + 1 >= LEVELS.length ? 'ENTER — descend again from level 1' : 'ENTER — next level down', VIEW.w / 2, y + h - 34);
}

function renderFrame(ctx, state, t) {
  paintBackdrop(ctx, state, t);
  paintBanner(ctx, state);
  // Rotation animation turns the whole board around its centre.
  if (state.spin) {
    const geo = cellGeometry(state.maze);
    const cx = geo.ox + (geo.size * state.maze.cols) / 2;
    const cy = geo.oy + (geo.size * state.maze.rows) / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.spin.angle);
    ctx.translate(-cx, -cy);
    paintMaze(ctx, state, t);
    ctx.restore();
  } else {
    paintMaze(ctx, state, t);
  }
  paintPanel(ctx, state);
  paintFooter(ctx);
  if (state.finished) paintFinish(ctx, state);
  if (state.toast && t < state.toast.until) {
    ctx.textAlign = 'center';
    ctx.font = '900 26px Georgia, serif';
    const tw = ctx.measureText(state.toast.text).width + 48;
    ctx.fillStyle = 'rgba(8,22,34,0.92)';
    roundRect(ctx, 464 - tw / 2, 716 - 64, tw, 46, 12); ctx.fill();
    ctx.strokeStyle = INK.gold; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = INK.parchment;
    ctx.fillText(state.toast.text, 464, 716 - 33);
  }
}
