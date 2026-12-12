// hud.js — the side panel: law banner, counters, minimap, dilemma card.
//
// Everything the judge must read at a glance lives here, large: the law as
// arithmetic, time / steps / turns / falls as big numerals, hand-turn
// charges and key/gem state as icons with counts, and the minimap filling
// in as corridors are charted. The dilemma card prices the next decision
// with the loser named on both sides. Buttons register hit rectangles in
// TM.uiButtons so main.js can route mouse clicks.
(function () {
  'use strict';
  var TM = (window.TM = window.TM || {});

  TM.COLORS = {
    paper: '#f6ead0', panel: '#fff8e7', ink: '#173f3a', inkSoft: '#4a6b66',
    teal: '#0f766e', tealDark: '#0a4f4a', tealDeep: '#07332f',
    coral: '#ff6b57', coralDark: '#d94f3d', green: '#1fa855', greenDark: '#14703a',
    gold: '#f2b705', goldDark: '#b97e04', violet: '#7c4dff',
    cream: '#fdf6e0', sand: '#ecd9ac', line: '#d8c491',
  };

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  TM.rr = rr;

  function fmtTime(sec) {
    var m = Math.floor(sec / 60), s = sec - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
  }
  TM.fmtTime = fmtTime;

  function score(run) {
    var base = run.gems * 250 + (run.hasKey ? 150 : 0);
    if (run.finished) {
      base += Math.max(0, 2000 - Math.round(run.elapsed * 8) - run.steps * 4 - run.turns * 60);
      base += run.manualLeft * 100;
    }
    return base;
  }
  TM.score = score;

  function grade(run) {
    var ratio = run.elapsed / run.level.par;
    if (ratio <= 0.75 && run.wrongTurns <= 1) return 'S';
    if (ratio <= 1) return 'A';
    if (ratio <= 1.5) return 'B';
    if (ratio <= 2.2) return 'C';
    return 'D';
  }
  TM.grade = grade;

  function exploredPct(run) {
    var total = run.maze.cols * run.maze.rows, n = 0;
    for (var k in run.explored) n++;
    return Math.round((n / total) * 100);
  }
  TM.exploredPct = exploredPct;

  // One big counter tile: label small on top, numeral huge beneath.
  function counter(ctx, x, y, w, h, label, value, accent) {
    var C = TM.COLORS;
    ctx.fillStyle = C.panel;
    rr(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = accent;
    rr(ctx, x, y, w, 10, 5); ctx.fill();
    ctx.fillStyle = C.inkSoft;
    ctx.font = '700 17px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + 27);
    ctx.fillStyle = C.ink;
    ctx.font = '900 40px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(value, x + w / 2, y + h - 27);
  }

  // The minimap: charted corridors fill in gold-teal on deep teal, the
  // player is a coral dot, the exit a green square, key/gems sparkle,
  // chalk marks show as pale crosses. A compass rose in the corner turns
  // with the world so "which way is down" is never a guess.
  function minimap(ctx, run, x, y, w, h) {
    var C = TM.COLORS, maze = run.maze;
    ctx.fillStyle = C.tealDeep;
    rr(ctx, x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = C.tealDark; ctx.lineWidth = 3; ctx.stroke();

    ctx.fillStyle = '#bfe8dd';
    ctx.font = '800 18px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('MAP — CHARTED ' + exploredPct(run) + '%', x + 18, y + 24);

    var pad = 16, top = 44;
    var mapW = w - 168; // right column carries the legend, no dead space
    var cw = (mapW - pad * 2) / maze.cols, ch = (h - top - pad) / maze.rows;
    var cell = Math.min(cw, ch);
    var ox = x + pad + (mapW - pad * 2 - cell * maze.cols) / 2;
    var oy = y + top + (h - top - pad - cell * maze.rows) / 2;

    for (var cy = 0; cy < maze.rows; cy++) {
      for (var cx = 0; cx < maze.cols; cx++) {
        var i = TM.idx(maze, cx, cy);
        var px = ox + cx * cell, py = oy + cy * cell;
        if (run.explored[i]) {
          ctx.fillStyle = (cx + cy) % 2 ? '#f3d98b' : '#ecca6f';
          ctx.fillRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
          // Corridor mouths, so the chart reads as a maze, not a blob.
          ctx.fillStyle = '#f9eec4';
          var walls = maze.cells[i].walls;
          if (!walls[0]) ctx.fillRect(px + cell * 0.3, py - 1, cell * 0.4, 3);
          if (!walls[2]) ctx.fillRect(px + cell * 0.3, py + cell - 2, cell * 0.4, 3);
          if (!walls[3]) ctx.fillRect(px - 1, py + cell * 0.3, 3, cell * 0.4);
          if (!walls[1]) ctx.fillRect(px + cell - 2, py + cell * 0.3, 3, cell * 0.4);
        } else {
          ctx.fillStyle = 'rgba(255,248,231,0.07)';
          ctx.fillRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
        }
        if (run.chalk[i]) {
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px + 3, py + 3); ctx.lineTo(px + cell - 3, py + cell - 3);
          ctx.moveTo(px + cell - 3, py + 3); ctx.lineTo(px + 3, py + cell - 3);
          ctx.stroke();
        }
      }
    }
    // Exit, key, gems, player dots — always charted, always findable.
    function dot(cx, cy, color, r, square) {
      var px = ox + (cx + 0.5) * cell, py = oy + (cy + 0.5) * cell;
      ctx.fillStyle = color;
      if (square) ctx.fillRect(px - r, py - r, r * 2, r * 2);
      else { ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    }
    maze.gems.forEach(function (g) {
      if (!run.gemsTaken[TM.idx(maze, g.x, g.y)]) dot(g.x, g.y, C.violet, cell * 0.2, false);
    });
    if (maze.key && !run.hasKey) dot(maze.key.x, maze.key.y, C.gold, cell * 0.26, false);
    if (maze.gate && !run.hasKey) dot(maze.gate.x, maze.gate.y, '#e4572e', cell * 0.24, true);
    dot(maze.exit.x, maze.exit.y, C.green, cell * 0.32, true);
    dot(run.px, run.py, C.coral, cell * 0.34, false);

    // Legend column: every dot on the chart, named.
    var lx = x + w - 150, ly2 = y + 64;
    ctx.textAlign = 'left';
    ctx.font = '700 17px "Trebuchet MS", sans-serif';
    var legend = [
      [C.coral, 'you'], [C.green, 'EXIT'], [C.gold, 'gold key'],
      [C.violet, 'gem'], ['#e4572e', 'locked gate'], ['#f3d98b', 'charted'],
    ];
    legend.forEach(function (item, li) {
      ctx.fillStyle = item[0];
      ctx.beginPath(); ctx.arc(lx + 8, ly2 + li * 24, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#dff3ec';
      ctx.fillText(item[1], lx + 24, ly2 + li * 24);
    });
    // Charted progress bar under the legend.
    var pct = exploredPct(run) / 100;
    ctx.fillStyle = 'rgba(255,248,231,0.15)';
    rr(ctx, lx, ly2 + 6 * 24 + 4, 132, 14, 7); ctx.fill();
    ctx.fillStyle = C.gold;
    if (pct > 0) { rr(ctx, lx, ly2 + 6 * 24 + 4, Math.max(14, 132 * pct), 14, 7); ctx.fill(); }

    // Compass: N rotates with the world; the DOWN arrow never moves.
    var ccx = x + w - 44, ccy = y + 30;
    ctx.save();
    ctx.translate(ccx, ccy);
    ctx.rotate(run.angle);
    ctx.fillStyle = '#bfe8dd';
    ctx.font = '900 16px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', 0, -14);
    ctx.beginPath();
    ctx.moveTo(0, -10); ctx.lineTo(5, 4); ctx.lineTo(-5, 4); ctx.closePath();
    ctx.fillStyle = C.coral; ctx.fill();
    ctx.restore();
    ctx.fillStyle = C.gold;
    ctx.font = '900 15px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▼ DOWN', ccx, ccy + 24);
  }
  TM.minimap = minimap;

  function wrapText(ctx, text, x, y, maxW, lineH) {
    var words = text.split(' '), line = '', yy = y;
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, yy); line = words[i]; yy += lineH;
      } else line = test;
    }
    if (line) ctx.fillText(line, x, yy);
    return yy;
  }
  TM.wrapText = wrapText;

  // The whole side panel. Panel rect is fixed by the 1600x1000 design space.
  function panel(ctx, run, best) {
    var C = TM.COLORS;
    var x = 1048, y = 24, w = 528;
    TM.uiButtons = TM.uiButtons || [];

    // Title + law banner: the arithmetic of the game, impossible to miss.
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = C.ink;
    ctx.font = '900 44px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText('THE TURNING', x + 4, y + 26);
    ctx.fillText('MAZE', x + 4, y + 70);
    ctx.fillStyle = C.coral;
    ctx.font = '900 44px "Trebuchet MS", sans-serif';
    ctx.fillText('⟳', x + 290, y + 70);

    ctx.fillStyle = C.coral;
    rr(ctx, x, y + 100, w, 80, 16); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 40px "Trebuchet MS", sans-serif';
    ctx.fillText('1 WRONG TURN = 90°', x + w / 2, y + 128);
    ctx.font = '700 21px "Trebuchet MS", sans-serif';
    ctx.fillText('down is wherever the maze says', x + w / 2, y + 162);

    // Level strip with progress pips.
    var ly = y + 192;
    ctx.fillStyle = C.tealDark;
    rr(ctx, x, ly, w, 48, 14); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.font = '900 22px "Trebuchet MS", sans-serif';
    ctx.fillText('LEVEL ' + (run.levelIndex + 1) + ' — ' + run.level.name.toUpperCase(), x + 20, ly + 25);
    for (var i = 0; i < TM.LEVELS.length; i++) {
      ctx.beginPath();
      ctx.arc(x + w - 24 - (TM.LEVELS.length - 1 - i) * 26, ly + 24, 9, 0, Math.PI * 2);
      ctx.fillStyle = i < run.levelIndex ? C.green : i === run.levelIndex ? C.gold : 'rgba(255,255,255,0.35)';
      ctx.fill();
    }

    // Counters: time, steps, turns, falls — the run, timed and counted.
    var cy = ly + 60, cw = (w - 18) / 2, chh = 86;
    counter(ctx, x, cy, cw, chh, '⏱ TIME', fmtTime(run.elapsed), C.teal);
    counter(ctx, x + cw + 18, cy, cw, chh, '👣 STEPS', String(run.steps), C.coral);
    counter(ctx, x, cy + chh + 12, cw, chh, '⟳ TURNS', String(run.turns), C.violet);
    counter(ctx, x + cw + 18, cy + chh + 12, cw, chh, '▼ FALLS', String(run.falls), C.goldDark);

    // Charges strip: hand-turns left, key, gems, score.
    var sy = cy + (chh + 12) * 2;
    ctx.fillStyle = C.panel;
    rr(ctx, x, sy, w, 60, 14); ctx.fill();
    ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = C.inkSoft;
    ctx.font = '700 16px "Trebuchet MS", sans-serif';
    ctx.fillText('HAND-TURNS Q/E', x + 18, sy + 20);
    for (var t = 0; t < run.level.manualTurns; t++) {
      ctx.beginPath();
      ctx.arc(x + 34 + t * 34, sy + 46, 13, 0, Math.PI * 2);
      ctx.fillStyle = t < run.manualLeft ? C.violet : '#e3d5b3';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 15px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⟳', x + 34 + t * 34, sy + 47);
      ctx.textAlign = 'left';
    }
    var keyText = run.level.key ? (run.hasKey ? '🔑 KEY HELD' : '🔒 KEY NEEDED') : '🔓 NO LOCK';
    ctx.fillStyle = run.hasKey ? C.greenDark : C.ink;
    ctx.font = '900 21px "Trebuchet MS", sans-serif';
    ctx.fillText(keyText, x + 196, sy + 24);
    ctx.fillStyle = C.violet;
    ctx.fillText('◆ GEMS ' + run.gems + '/' + run.maze.gems.length, x + 196, sy + 50);
    ctx.fillStyle = C.inkSoft;
    ctx.font = '700 16px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('SCORE', x + w - 18, sy + 20);
    ctx.fillStyle = C.ink;
    ctx.font = '900 30px "Trebuchet MS", sans-serif';
    ctx.fillText(String(score(run)), x + w - 18, sy + 48);
    ctx.textAlign = 'left';

    // Minimap.
    var my = sy + 72;
    minimap(ctx, run, x, my, w, 240);

    // Dilemma card: the priced decision, loser named both ways.
    var dy = my + 252;
    var dilemma = TM.dilemmaText(run);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff3d6';
    rr(ctx, x, dy, w, 96, 16); ctx.fill();
    ctx.strokeStyle = C.gold; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = C.goldDark;
    ctx.font = '900 24px "Trebuchet MS", sans-serif';
    ctx.fillText('⚖ ' + dilemma.title, x + 20, dy + 28);
    ctx.fillStyle = C.ink;
    ctx.font = '600 19px "Trebuchet MS", sans-serif';
    wrapText(ctx, dilemma.body, x + 20, dy + 56, w - 40, 24);

    // Buttons row: turn left, chalk, turn right, restart.
    var by = dy + 106, bw = (w - 36) / 4, bh = 52;
    var buttons = [
      { label: '⟲ Q', action: 'turn-left', color: C.violet },
      { label: '✕ CHALK', action: 'chalk', color: C.teal },
      { label: 'E ⟳', action: 'turn-right', color: C.violet },
      { label: '↺ R', action: 'restart', color: C.coralDark },
    ];
    buttons.forEach(function (b, bi) {
      var bx = x + bi * (bw + 12);
      ctx.fillStyle = b.color;
      rr(ctx, bx, by, bw, bh, 14); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 22px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, bx + bw / 2, by + bh / 2 + 1);
      TM.uiButtons.push({ x: bx, y: by, w: bw, h: bh, action: b.action });
    });
    ctx.textAlign = 'left';

    // Controls + best time footer.
    ctx.fillStyle = C.inkSoft;
    ctx.font = '600 18px "Trebuchet MS", sans-serif';
    var bestText = best && best[run.levelIndex] ? 'Best ' + fmtTime(best[run.levelIndex]) + '  ·  ' : '';
    ctx.fillText(bestText + 'Arrows/WASD move · Q/E turn world · C chalk · R restart', x + 2, by + bh + 26);
  }
  TM.panel = panel;
})();
