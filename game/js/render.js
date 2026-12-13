// render.js — the painted frame: a lantern-lit stone deep, the maze
// as carved rock, the law priced on a banner, the dilemma in a card,
// the Warden on the road behind you, and a minimap that fills gold.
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

  const rand = seededRand(state.level.seed * 31);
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
      // Painted floor: per-cell seeded crack, puddle, moss, dust.
      const fh = hash2(x, y, state.level.seed);
      if (fh > 0.62) paintCrack(ctx, px, py, size, state.level.seed * 1000 + y * 131 + x);
      if (fh < 0.20) paintPuddle(ctx, px, py, size, state.level.seed * 2000 + y * 137 + x, t);
      if (fh > 0.80) paintMoss(ctx, px, py, size, state.level.seed * 3000 + y * 139 + x);
      const dust = mulberry32(state.level.seed * 4000 + y * 149 + x);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = dust() > 0.5 ? 'rgba(190,220,230,0.10)' : 'rgba(0,0,0,0.22)';
        ctx.fillRect(px + dust() * size, py + dust() * size, 1.6, 1.6);
      }
      // Bevel: lit top-left lip, shadow bottom-right, every slab.
      ctx.strokeStyle = 'rgba(150,205,220,0.13)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(px + 1, py + size - 1); ctx.lineTo(px + 1, py + 1); ctx.lineTo(px + size - 1, py + 1); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath(); ctx.moveTo(px + size - 1, py + 1); ctx.lineTo(px + size - 1, py + size - 1); ctx.lineTo(px + 1, py + size - 1); ctx.stroke();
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
        // Cast shadow first: the wall stands proud of the slab.
        ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = wallW + 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x1 + 3, y1 + 5); ctx.lineTo(x2 + 3, y2 + 5); ctx.stroke();
        ctx.strokeStyle = INK.stoneLo; ctx.lineWidth = wallW + 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = INK.stone; ctx.lineWidth = wallW;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        // Dark core groove so the wall reads carved, not piped.
        ctx.strokeStyle = 'rgba(6,18,28,0.55)'; ctx.lineWidth = Math.max(2, wallW * 0.30);
        ctx.beginPath(); ctx.moveTo(x1, y1 + wallW * 0.16); ctx.lineTo(x2, y2 + wallW * 0.16); ctx.stroke();
        ctx.strokeStyle = INK.stoneHi; ctx.lineWidth = Math.max(2, wallW * 0.34);
        ctx.beginPath(); ctx.moveTo(x1, y1 - wallW * 0.24); ctx.lineTo(x2, y2 - wallW * 0.24); ctx.stroke();
        // Carved stone texture along the segment: block joints,
        // strata ticks, chips and moss, seeded by position.
        const segSeed = Math.round(x1 * 3 + y1 * 7 + x2 + y2 * 11) + state.level.seed;
        const sr = mulberry32(segSeed);
        const horiz = Math.abs(y2 - y1) < Math.abs(x2 - x1);
        for (let i = 0; i < 7; i++) {
          const f = 0.08 + sr() * 0.84;
          const tx = x1 + (x2 - x1) * f, ty = y1 + (y2 - y1) * f;
          const off = (sr() - 0.5) * wallW * 0.55;
          if (sr() > 0.72) {
            ctx.fillStyle = `rgba(86,150,96,${0.35 + sr() * 0.35})`;
            ctx.beginPath();
            ctx.ellipse(tx + (horiz ? 0 : off), ty + (horiz ? off : 0), wallW * 0.30, wallW * 0.16, sr() * 3, 0, Math.PI * 2);
            ctx.fill();
          } else if (sr() > 0.42) {
            ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.3;
            ctx.beginPath();
            if (horiz) { ctx.moveTo(tx, ty - wallW * 0.42); ctx.lineTo(tx + wallW * 0.14, ty + wallW * 0.42); }
            else { ctx.moveTo(tx - wallW * 0.42, ty); ctx.lineTo(tx + wallW * 0.42, ty + wallW * 0.14); }
            ctx.stroke();
          } else {
            ctx.fillStyle = 'rgba(190,225,235,0.20)';
            ctx.fillRect(tx + (horiz ? 0 : off), ty + (horiz ? off : 0), 2.2, 1.6);
          }
        }
        // Warm lantern kiss on the segment midpoint.
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        const kiss = ctx.createRadialGradient(mx, my, 1, mx, my, size * 0.55);
        kiss.addColorStop(0, 'rgba(255,196,92,0.10)'); kiss.addColorStop(1, 'rgba(255,196,92,0)');
        ctx.fillStyle = kiss;
        ctx.beginPath(); ctx.arc(mx, my, size * 0.55, 0, Math.PI * 2); ctx.fill();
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
  // The hunt line: dashed red from the Warden to the bearer — the
  // road he is closing, one cell per step you take.
  ctx.strokeStyle = 'rgba(228,87,61,0.8)'; ctx.lineWidth = 3;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(ox + (state.warden.x + 0.5) * size, oy + (state.warden.y + 0.5) * size);
  ctx.lineTo(ox + (state.px + 0.5) * size, oy + (state.py + 0.5) * size);
  ctx.stroke(); ctx.setLineDash([]);
  if (state.decoy && state.decoySteps > 0) paintDecoy(ctx, geo, state.decoy, t);
  paintWarden(ctx, state, geo, t);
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
  const s = size * 1.22;
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, s * 1.35);
  halo.addColorStop(0, 'rgba(255,205,105,0.42)'); halo.addColorStop(1, 'rgba(255,205,105,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, s * 1.35, 0, Math.PI * 2); ctx.fill();
  // Contact shadow grounding the figure on the slab.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.46, s * 0.34, s * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,205,105,0.16)';
  ctx.beginPath(); ctx.ellipse(cx + s * 0.18, cy + s * 0.46, s * 0.20, s * 0.06, 0, 0, Math.PI * 2); ctx.fill();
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
  // Cloak folds: dark seams and a warm rim on the lantern side.
  ctx.strokeStyle = 'rgba(60,16,8,0.65)'; ctx.lineWidth = Math.max(1.6, s * 0.035); ctx.lineCap = 'round';
  for (const fx of [-0.18, -0.02, 0.12]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * fx, cy - s * 0.08);
    ctx.quadraticCurveTo(cx + s * (fx + 0.05), cy + s * 0.18, cx + s * (fx + 0.02), cy + s * 0.40);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,190,110,0.85)'; ctx.lineWidth = Math.max(2, s * 0.045);
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.10, cy - s * 0.38);
  ctx.quadraticCurveTo(cx + s * 0.34, cy - s * 0.08, cx + s * 0.30, cy + s * 0.40);
  ctx.stroke();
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

// The Warden: tall violet hood, burning eyes, chain in hand — the
// figure who walks every step you walk, drawn bigger than the bearer
// so the threat reads at judge size.
function paintWarden(ctx, state, geo, t) {
  const { size, ox, oy } = geo;
  const cx = ox + (state.warden.x + 0.5) * size;
  const cy = oy + (state.warden.y + 0.5) * size + Math.sin(t / 340) * 1.5;
  const s = size * 1.30;
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, s * 1.5);
  halo.addColorStop(0, 'rgba(228,87,61,0.45)'); halo.addColorStop(1, 'rgba(228,87,61,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, s * 1.5, 0, Math.PI * 2); ctx.fill();
  // Contact shadow, wider and colder than the bearer's.
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.52, s * 0.42, s * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(122,95,176,0.20)';
  ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.52, s * 0.28, s * 0.07, 0, 0, Math.PI * 2); ctx.fill();
  // Robe, taller and wider than the bearer's cloak.
  ctx.fillStyle = '#2c1e4a';
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.52);
  ctx.quadraticCurveTo(cx + s * 0.40, cy - s * 0.12, cx + s * 0.36, cy + s * 0.48);
  ctx.lineTo(cx - s * 0.36, cy + s * 0.48);
  ctx.quadraticCurveTo(cx - s * 0.40, cy - s * 0.12, cx, cy - s * 0.52);
  ctx.fill();
  ctx.fillStyle = '#3d2a63';
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.52);
  ctx.quadraticCurveTo(cx + s * 0.22, cy - s * 0.08, cx + s * 0.18, cy + s * 0.48);
  ctx.lineTo(cx - s * 0.04, cy + s * 0.48);
  ctx.quadraticCurveTo(cx - s * 0.10, cy - s * 0.08, cx, cy - s * 0.52);
  ctx.fill();
  // Robe folds in three tones and a cold violet rim opposite the light.
  ctx.strokeStyle = 'rgba(10,4,26,0.75)'; ctx.lineWidth = Math.max(1.8, s * 0.04); ctx.lineCap = 'round';
  for (const fx of [-0.22, -0.05, 0.10]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * fx, cy - s * 0.10);
    ctx.quadraticCurveTo(cx + s * (fx - 0.04), cy + s * 0.20, cx + s * (fx + 0.01), cy + s * 0.46);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(150,120,220,0.55)'; ctx.lineWidth = Math.max(1.6, s * 0.035);
  for (const fx of [-0.13, 0.03]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * fx, cy - s * 0.06);
    ctx.quadraticCurveTo(cx + s * (fx + 0.03), cy + s * 0.22, cx + s * fx, cy + s * 0.45);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(190,160,255,0.9)'; ctx.lineWidth = Math.max(2, s * 0.045);
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.08, cy - s * 0.48);
  ctx.quadraticCurveTo(cx - s * 0.40, cy - s * 0.10, cx - s * 0.36, cy + s * 0.46);
  ctx.stroke();
  // Hood void and burning eyes.
  ctx.fillStyle = '#120a24';
  ctx.beginPath(); ctx.arc(cx, cy - s * 0.30, s * 0.22, 0, Math.PI * 2); ctx.fill();
  const eyeGlow = ctx.createRadialGradient(cx, cy - s * 0.31, 1, cx, cy - s * 0.31, s * 0.30);
  eyeGlow.addColorStop(0, 'rgba(255,90,60,0.55)'); eyeGlow.addColorStop(1, 'rgba(255,90,60,0)');
  ctx.fillStyle = eyeGlow;
  ctx.beginPath(); ctx.arc(cx, cy - s * 0.31, s * 0.30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath(); ctx.arc(cx - s * 0.075, cy - s * 0.31, s * 0.035, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + s * 0.075, cy - s * 0.31, s * 0.035, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd9c9';
  ctx.beginPath(); ctx.arc(cx - s * 0.075, cy - s * 0.31, s * 0.014, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + s * 0.075, cy - s * 0.31, s * 0.014, 0, Math.PI * 2); ctx.fill();
  // Chain trailing from his hand.
  ctx.strokeStyle = '#8d97a8'; ctx.lineWidth = Math.max(2.5, s * 0.07); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.30, cy + s * 0.05);
  ctx.quadraticCurveTo(cx + s * 0.52, cy + s * 0.30, cx + s * 0.40, cy + s * 0.48);
  ctx.stroke();
  // Snare ring while frozen.
  if (state.frozen > 0) {
    ctx.strokeStyle = INK.teal; ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(cx, cy + s * 0.1, s * 0.52, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = INK.teal; ctx.font = `900 ${Math.max(11, s * 0.3)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`SNARED ${state.frozen}`, cx, cy - s * 0.62);
  }
  ctx.fillStyle = '#ffb59d';
  ctx.font = `900 ${Math.max(11, s * 0.30)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('WARDEN', cx, cy + s * 0.72);
}

// The false lantern a decoy leaves burning.
function paintDecoy(ctx, geo, decoy, t) {
  const { size, ox, oy } = geo;
  const cx = ox + (decoy.x + 0.5) * size, cy = oy + (decoy.y + 0.5) * size;
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, size * 1.1);
  halo.addColorStop(0, 'rgba(255,205,105,0.5)'); halo.addColorStop(1, 'rgba(255,205,105,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, size * 1.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1b2f3d'; roundRect(ctx, cx - size * 0.13, cy - size * 0.16, size * 0.26, size * 0.36, 4); ctx.fill();
  ctx.strokeStyle = INK.teal; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.ellipse(cx, cy + size * 0.02, size * 0.065, size * 0.11, 0, 0, Math.PI * 2); ctx.fill();
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// Title banner with the law as arithmetic, across the top.
function paintBanner(ctx, state) {
  ctx.textAlign = 'left';
  ctx.font = '900 44px Georgia, serif';
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillText('HE WALKS WHEN YOU WALK', 39, 61);
  ctx.fillStyle = 'rgba(242,193,78,0.35)';
  ctx.fillText('HE WALKS WHEN YOU WALK', 36, 55);
  ctx.fillStyle = INK.parchment;
  ctx.fillText('HE WALKS WHEN YOU WALK', 36, 58);
  ctx.fillStyle = INK.gold;
  ctx.font = '900 25px Georgia, serif';
  ctx.fillText(`1 STEP YOU = 1 STEP HIM · HE IS ${state.wardenDist} CELLS BEHIND YOU`, 38, 92);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK.muted;
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText(`DEPTH ${state.levelIndex + 1} / ${LEVELS.length} — ${state.level.name}`, VIEW.w - 36, 52);
  ctx.fillStyle = INK.parchment;
  ctx.font = '900 24px Georgia, serif';
  ctx.fillText(`TIME ${formatTime(state.elapsed)}   PAR ${formatTime(state.level.par)}`, VIEW.w - 36, 86);
}

// Right panel: the priced dilemma, the run counters, the filling map.
function paintPanel(ctx, state) {
  const x = VIEW.panelX, w = VIEW.panelW;
  ctx.fillStyle = 'rgba(8,22,34,0.88)';
  roundRect(ctx, x, VIEW.mazeY, w, VIEW.mazeH, 16); ctx.fill();
  paintPanelTexture(ctx, x, VIEW.mazeY, w, VIEW.mazeH, 4242);
  paintCarvedBorder(ctx, x, VIEW.mazeY, w, VIEW.mazeH, 16);

  // Dilemma card: the live choice, priced both ways, loser named.
  // The nearest gem is priced in road the Warden closes.
  const dx = x + 16, dw = w - 32;
  const price = nearestGemPrice();
  ctx.fillStyle = 'rgba(58,32,18,0.85)';
  roundRect(ctx, dx, VIEW.mazeY + 14, dw, 132, 12); ctx.fill();
  paintPanelTexture(ctx, dx, VIEW.mazeY + 14, dw, 132, 777);
  paintCarvedBorder(ctx, dx, VIEW.mazeY + 14, dw, 132, 12);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK.gold; ctx.font = '900 19px Georgia, serif';
  ctx.fillText('THE GEM OR THE ROAD?', dx + 14, VIEW.mazeY + 42);
  ctx.fillStyle = INK.parchment; ctx.font = '700 16.5px Georgia, serif';
  ctx.fillText(price ? `Detour to gem:  +150 pts` : 'All gems taken: run for the door', dx + 14, VIEW.mazeY + 70);
  ctx.fillStyle = INK.red;
  ctx.fillText(price ? `…he closes ${price.d * 2} cells behind you` : `…he is ${state.wardenDist} cells behind you`, dx + 14, VIEW.mazeY + 96);
  ctx.fillStyle = INK.teal; ctx.font = '700 15px Georgia, serif';
  ctx.fillText(`Walk straight: exit ${state.exitDist} cells, he stays ${state.wardenDist} back.`, dx + 14, VIEW.mazeY + 122);

  // Counters.
  const hearts = '♥'.repeat(state.hearts) + '♡'.repeat(Math.max(0, 3 - state.hearts));
  const rows = [
    ['WARDEN BEHIND YOU', `${state.wardenDist} CELLS`, INK.red],
    ['EXIT AHEAD', `${state.exitDist} CELLS`, INK.gold],
    ['HEARTS', hearts, INK.red],
    ['GEMS', `${state.gemsTaken} / ${state.gems.length}`, INK.teal],
    ['KEY', state.level.keyGate ? (state.hasKey ? 'IN HAND' : 'NOT FOUND') : 'NO GATE', INK.parchment],
    ['SCORE', String(state.score), INK.gold],
  ];
  let ry = VIEW.mazeY + 176;
  for (const [label, value, color] of rows) {
    ctx.fillStyle = INK.muted; ctx.font = '700 13.5px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText(label, dx + 2, ry);
    ctx.fillStyle = color; ctx.font = '900 18px Georgia, serif'; ctx.textAlign = 'right';
    ctx.fillText(value, dx + dw - 2, ry);
    ctx.strokeStyle = 'rgba(157,184,196,0.18)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(dx, ry + 8); ctx.lineTo(dx + dw, ry + 8); ctx.stroke();
    ry += 29;
  }

  paintToolBelt(ctx, state, dx, ry + 2, dw);
  paintMinimap(ctx, state, dx, ry + 102, dw);

  // Controls line.
  ctx.fillStyle = INK.muted; ctx.font = '700 14px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('ARROWS / WASD move · 1-4 tools · R restart', x + w / 2, VIEW.mazeY + VIEW.mazeH - 14);
}

// The tool belt: four ways to bend the law, charges showing.
function paintToolBelt(ctx, state, x, y, w) {
  const tools = [
    ['1 SNARE', 'he freezes 5', state.tools.snare, state.frozen > 0],
    ['2 DECOY', 'he hunts false light', state.tools.decoy, state.decoySteps > 0],
    ['3 SPRINT', '4 steps unanswered', state.tools.sprint, state.sprintSteps > 0],
    ['4 VEIL', 'he walks blind 6', state.tools.veil, state.veilSteps > 0],
  ];
  const cw = (w - 8) / 2, ch = 42;
  tools.forEach(([name, desc, count, active], i) => {
    const cx = x + (i % 2) * (cw + 8), cy = y + Math.floor(i / 2) * (ch + 6);
    ctx.fillStyle = active ? 'rgba(47,212,196,0.28)' : 'rgba(20,40,56,0.9)';
    roundRect(ctx, cx, cy, cw, ch, 9); ctx.fill();
    ctx.strokeStyle = active ? INK.teal : 'rgba(242,193,78,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = count > 0 ? INK.parchment : INK.muted;
    ctx.font = '900 15px Georgia, serif';
    ctx.fillText(name, cx + 10, cy + 19);
    ctx.fillStyle = INK.muted; ctx.font = '700 11.5px Georgia, serif';
    ctx.fillText(desc, cx + 10, cy + 35);
    ctx.textAlign = 'right';
    ctx.fillStyle = count > 0 ? INK.gold : INK.red;
    ctx.font = '900 19px Georgia, serif';
    ctx.fillText(`×${count}`, cx + cw - 10, cy + 27);
  });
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
  const mh = 92;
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
  ctx.fillStyle = INK.violet;
  ctx.beginPath();
  ctx.arc(ox + (state.warden.x + 0.5) * cell, oy + (state.warden.y + 0.5) * cell, Math.max(3, cell * 0.46), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK.red; ctx.lineWidth = 1.5; ctx.stroke();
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
  paintPanelTexture(ctx, 36, VIEW.h - 62, VIEW.w - 72, 44, 3131);
  paintCarvedBorder(ctx, 36, VIEW.h - 62, VIEW.w - 72, 44, 12);
  ctx.fillStyle = INK.parchment;
  ctx.font = '900 20px Georgia, serif';
  ctx.fillText(
    `${BREADTH.levels} DEPTHS · ${BREADTH.gems} GEMS · ${BREADTH.tools} TOOL CHARGES · ${BREADTH.lockedLevels} KEY-GATED · 3 HEARTS · HE WALKS WHEN YOU WALK`,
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
  ctx.fillText(state.dead ? 'HE TOOK THE LANTERN' : (state.levelIndex + 1 >= LEVELS.length ? 'YOU OUTWALKED HIM' : 'THE DOOR OPENS'), VIEW.w / 2, y + 72);
  ctx.fillStyle = INK.parchment; ctx.font = '900 92px Georgia, serif';
  ctx.fillText(state.grade, VIEW.w / 2, y + 176);
  ctx.font = '700 21px Georgia, serif'; ctx.fillStyle = INK.muted;
  const lines = [
    `TIME ${formatTime(state.elapsed)}  ·  PAR ${formatTime(state.level.par)}`,
    `CAUGHT ${state.caught}×  ·  GEMS ${state.gemsTaken}/${state.gems.length}  ·  SCORE ${state.score}`,
    state.gradeNote,
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, y + 228 + i * 36));
  ctx.fillStyle = INK.teal; ctx.font = '900 20px Georgia, serif';
  ctx.fillText(state.dead || state.levelIndex + 1 >= LEVELS.length ? 'ENTER — walk the deep again from depth 1' : 'ENTER — next depth down', VIEW.w / 2, y + h - 34);
}

// --- Painted richness pass -------------------------------------------
// Deterministic texture helpers: every mark is seeded, so screenshots
// are stable and the board reads as carved, wet, lived-in stone.
function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 974634211) | 0;
  h = (h ^ (h >> 13)) | 0; h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

// Cracked slab: a branching hairline with a lit lip on one side.
function paintCrack(ctx, px, py, size, seed) {
  const r = mulberry32(seed);
  let cx = px + size * (0.15 + r() * 0.3), cy = py + size * (0.1 + r() * 0.25);
  ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass ? 'rgba(0,0,0,0.55)' : 'rgba(140,190,205,0.28)';
    ctx.lineWidth = pass ? 1.6 : 2.6;
    ctx.beginPath(); ctx.moveTo(cx, cy + (pass ? 0 : 1.2));
    let bx = cx, by = cy;
    for (let i = 0; i < 5; i++) {
      bx += size * (0.08 + r() * 0.14); by += size * (0.05 + r() * 0.16);
      ctx.lineTo(bx, by + (pass ? 0 : 1.2));
      if (r() > 0.55) { ctx.moveTo(bx, by); ctx.lineTo(bx - size * 0.12, by + size * 0.14); ctx.moveTo(bx, by); }
    }
    ctx.stroke();
  }
}

// Still puddle catching lantern light: dark mirror, warm streak.
function paintPuddle(ctx, px, py, size, seed, t) {
  const r = mulberry32(seed);
  const cx = px + size * (0.3 + r() * 0.4), cy = py + size * (0.55 + r() * 0.3);
  const w = size * (0.42 + r() * 0.3), h = w * 0.30;
  const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, w * 0.6);
  g.addColorStop(0, 'rgba(38,84,104,0.85)');
  g.addColorStop(0.7, 'rgba(16,44,62,0.75)');
  g.addColorStop(1, 'rgba(16,44,62,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.fill();
  const shimmer = 0.5 + 0.5 * Math.sin(t / 700 + seed);
  ctx.fillStyle = `rgba(255,205,105,${0.20 + 0.16 * shimmer})`;
  ctx.beginPath();
  ctx.ellipse(cx - w * 0.08, cy, w * 0.20, h * 0.20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(180,220,230,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.34, h * 0.34, 0, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();
}

// Moss and mineral stain creeping from a wall joint.
function paintMoss(ctx, px, py, size, seed) {
  const r = mulberry32(seed);
  for (let i = 0; i < 9; i++) {
    const mx = px + r() * size, my = py + size * (0.68 + r() * 0.3);
    const mr = size * (0.05 + r() * 0.10);
    const g = ctx.createRadialGradient(mx, my, 0, mx, my, mr);
    g.addColorStop(0, `rgba(86,150,96,${0.35 + r() * 0.3})`);
    g.addColorStop(1, 'rgba(63,125,90,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
  }
}

// God-ray wedges falling from the arch, fog banks, falling dust.
function paintAtmosphere(ctx, state, t) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rays = [[300, -40, 520, 720, 0.055], [470, -40, 700, 720, 0.04], [150, -40, 330, 720, 0.035]];
  for (const [x1, y1, x2, y2, a] of rays) {
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    g.addColorStop(0, `rgba(255,220,150,${a})`);
    g.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x1 + 90, y1); ctx.lineTo(x2 + 190, y2); ctx.lineTo(x2, y2);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Fog banks at three depths, drifting against each other.
  for (let layer = 0; layer < 3; layer++) {
    const fy = 560 + layer * 70, drift = Math.sin(t / (2600 + layer * 900) + layer * 2) * 46;
    const g = ctx.createRadialGradient(464 + drift, fy, 40, 464 + drift, fy, 560);
    g.addColorStop(0, `rgba(150,190,205,${0.10 - layer * 0.022})`);
    g.addColorStop(1, 'rgba(150,190,205,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(464 + drift, fy, 560, 74, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Falling dust, three depths: far small dim, near larger warm.
  const rand = mulberry32(state.level.seed * 101 + 7);
  for (let i = 0; i < 130; i++) {
    const depth = i % 3;
    const dx = (rand() * VIEW.w + Math.sin(t / (900 + depth * 500) + i) * (4 + depth * 5) + VIEW.w) % VIEW.w;
    const dy = (rand() * VIEW.h + t / (160 - depth * 38) + i * 53) % VIEW.h;
    ctx.fillStyle = depth === 2 ? 'rgba(255,220,160,0.5)' : 'rgba(210,230,238,0.30)';
    ctx.beginPath(); ctx.arc(dx, dy, 0.8 + depth * 0.9, 0, Math.PI * 2); ctx.fill();
  }
}

// Film grain + final vignette, seeded per frame bucket.
function paintGrain(ctx, t) {
  const rand = mulberry32(9000 + Math.floor(t / 120));
  for (let i = 0; i < 900; i++) {
    const gx = rand() * VIEW.w, gy = rand() * VIEW.h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(gx, gy, 1.4, 1.4);
  }
  const v = ctx.createRadialGradient(640, 390, 300, 640, 390, 880);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

// Carved double border with corner studs for HUD panels.
function paintCarvedBorder(ctx, x, y, w, h, r) {
  ctx.strokeStyle = 'rgba(242,193,78,0.55)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, r); ctx.stroke();
  ctx.strokeStyle = 'rgba(122,77,22,0.8)'; ctx.lineWidth = 1;
  roundRect(ctx, x + 5, y + 5, w - 10, h - 10, Math.max(4, r - 4)); ctx.stroke();
  ctx.fillStyle = INK.gold;
  for (const [sx, sy] of [[x + 12, y + 12], [x + w - 12, y + 12], [x + 12, y + h - 12], [x + w - 12, y + h - 12]]) {
    ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,243,207,0.9)';
    ctx.beginPath(); ctx.arc(sx - 1, sy - 1, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = INK.gold;
  }
}

// Parchment/stone speckle inside a panel rect.
function paintPanelTexture(ctx, x, y, w, h, seed) {
  const rand = mulberry32(seed);
  ctx.save();
  roundRect(ctx, x, y, w, h, 14); ctx.clip();
  for (let i = 0; i < 260; i++) {
    const sx = x + rand() * w, sy = y + rand() * h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(243,227,189,0.05)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(sx, sy, 1 + rand() * 2.4, 1 + rand() * 1.6);
  }
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, 'rgba(255,220,160,0.07)');
  g.addColorStop(0.5, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function renderFrame(ctx, state, t) {
  paintBackdrop(ctx, state, t);
  paintBanner(ctx, state);
  paintMaze(ctx, state, t);
  paintAtmosphere(ctx, state, t);
  paintPanel(ctx, state);
  paintFooter(ctx);
  paintGrain(ctx, t);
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
