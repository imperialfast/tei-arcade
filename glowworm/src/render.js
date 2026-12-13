// The renderer: one draw call per frame, straight off the world state. The
// board is centred square, the HUD top-left, the minimap top-right. Fog has
// three shades per cell (lit, remembered, unknown) and the worm's light is a
// soft radial glow, so the maze reads as a place in the dark.

import { FIELD, PALETTE as P, FONT, MONO, LEVELS } from './config.js';
import { visibleNow, cellKey } from './fog.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_DONE, SCREEN_CLEAR } from './world.js';

export { SCREEN_TITLE, SCREEN_PLAY, SCREEN_DONE, SCREEN_CLEAR };

/** Board geometry for a maze of this size: cell size and top-left. */
export function boardGeom(size) {
  const cell = Math.floor(Math.min((FIELD.width - 144) / size, (FIELD.height - 158) / size));
  const bw = cell * size;
  return { cell, bx: Math.floor((FIELD.width - bw) / 2), by: 138, bw };
}

export function cellCenter(g, x, y) {
  return [g.bx + (x + 0.5) * g.cell, g.by + (y + 0.5) * g.cell];
}

/**
 * Draw the whole frame. now is in milliseconds (the clock for pulses);
 * pass a fixed value for deterministic screenshots.
 */
export function render(ctx, w, now) {
  const pulse = 0.5 + 0.5 * Math.sin(now / 320);
  ctx.fillStyle = P.bg;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  if (w.screen === SCREEN_TITLE) { drawTitle(ctx, w, pulse); return; }
  if (!w.cells) return;
  const g = boardGeom(w.size);
  drawMaze(ctx, w, g, pulse);
  drawHud(ctx, w);
  drawMinimap(ctx, w, pulse);
  if (w.screen === SCREEN_DONE) drawPanel(ctx, w, 'LEVEL ' + (w.level + 1) + ' CLEAR', false, pulse);
  if (w.screen === SCREEN_CLEAR) drawPanel(ctx, w, 'ALL CLEAR', true, pulse);
}

function drawMaze(ctx, w, g, pulse) {
  const cell = g.cell;
  const bx = g.bx;
  const by = g.by;
  const p = w.player;
  const lit = w.ghost > 0
    ? allCells(w.size)
    : visibleNow(w.cells, w.size, Math.round(p.px), Math.round(p.py), 2, 4);
  const ghostAlpha = w.ghost > 0 ? Math.min(1, w.ghost / 1.2) : 0;

  for (let y = 0; y < w.size; y += 1) {
    for (let x = 0; x < w.size; x += 1) {
      const key = cellKey(w.size, x, y);
      const seen = w.fog.seen[y][x];
      ctx.fillStyle = lit.has(key) ? P.corridorLit : seen ? P.corridorSeen : P.fog;
      ctx.fillRect(bx + x * cell, by + y * cell, cell, cell);
    }
  }

  if (ghostAlpha > 0) {
    const cx = bx + (p.px + 0.5) * cell;
    const cy = by + (p.py + 0.5) * cell;
    const rad = cell * 3.2;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    grad.addColorStop(0, 'rgba(177, 140, 255,' + (0.16 * ghostAlpha).toFixed(3) + ')');
    grad.addColorStop(1, 'rgba(177, 140, 255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(bx, by, g.bw, g.bw);
  }

  const thick = Math.max(2, Math.floor(cell * 0.16));
  ctx.lineCap = 'round';
  for (let y = 0; y < w.size; y += 1) {
    for (let x = 0; x < w.size; x += 1) {
      const key = cellKey(w.size, x, y);
      const seen = w.fog.seen[y][x];
      const isLit = lit.has(key);
      ctx.strokeStyle = isLit ? P.wallLit : seen ? P.wallSeen : P.wallFog;
      ctx.lineWidth = isLit ? thick : Math.max(1, thick - 1);
      ctx.shadowColor = isLit ? P.wallLit : 'transparent';
      ctx.shadowBlur = isLit ? 7 : 0;
      const x0 = bx + x * cell;
      const y0 = by + y * cell;
      if (w.cells[y][x].walls[0]) wallLine(ctx, x0, y0, x0 + cell, y0);
      if (w.cells[y][x].walls[3]) wallLine(ctx, x0, y0, x0, y0 + cell);
      if (x === w.size - 1 && w.cells[y][x].walls[1]) wallLine(ctx, x0 + cell, y0, x0 + cell, y0 + cell);
      if (y === w.size - 1 && w.cells[y][x].walls[2]) wallLine(ctx, x0, y0 + cell, x0 + cell, y0 + cell);
    }
  }
  ctx.shadowBlur = 0;

  if (w.pathPreview.length > 1) {
    ctx.strokeStyle = 'rgba(62, 230, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    for (let i = 0; i < w.pathPreview.length; i += 1) {
      const c = cellCenter(g, w.pathPreview[i][0], w.pathPreview[i][1]);
      if (i === 0) ctx.moveTo(c[0], c[1]);
      else ctx.lineTo(c[0], c[1]);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    const last = w.pathPreview[w.pathPreview.length - 1];
    const ec = cellCenter(g, last[0], last[1]);
    ctx.strokeStyle = 'rgba(62, 230, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(ec[0], ec[1], Math.max(4, cell * 0.22), 0, Math.PI * 2);
    ctx.stroke();
  }

  const exitKey = cellKey(w.size, w.exit[0], w.exit[1]);
  if (w.fog.seen[w.exit[1]][w.exit[0]] || lit.has(exitKey)) {
    const ec = cellCenter(g, w.exit[0], w.exit[1]);
    const r = cell * (0.26 + 0.07 * pulse);
    ctx.save();
    ctx.translate(ec[0], ec[1]);
    ctx.rotate(Math.PI / 4);
    ctx.shadowColor = P.beacon;
    ctx.shadowBlur = 14 + 8 * pulse;
    ctx.fillStyle = P.beacon;
    ctx.fillRect(-r / 2, -r / 2, r, r);
    ctx.restore();
  }

  if (!w.pickupTaken && w.pickup) {
    const pk = cellKey(w.size, w.pickup[0], w.pickup[1]);
    if (w.fog.seen[w.pickup[1]][w.pickup[0]] || lit.has(pk)) {
      const pc = cellCenter(g, w.pickup[0], w.pickup[1]);
      const r = cell * (0.18 + 0.05 * pulse);
      ctx.shadowColor = P.pickup;
      ctx.shadowBlur = 12;
      ctx.fillStyle = P.pickup;
      ctx.beginPath();
      ctx.arc(pc[0], pc[1], r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  drawWorm(ctx, w, g, pulse);
}

function drawWorm(ctx, w, g, pulse) {
  const p = w.player;
  for (let i = 0; i < w.trail.length; i += 1) {
    const a = ((i + 1) / (w.trail.length + 1) * 0.25).toFixed(3);
    const c = cellCenter(g, w.trail[i][0], w.trail[i][1]);
    ctx.fillStyle = w.aurora ? 'hsla(' + ((i * 26 + pulse * 120) % 360).toFixed(0) + ', 90%, 65%,' + a + ')' : 'rgba(255, 209, 102,' + a + ')';
    ctx.beginPath();
    ctx.arc(c[0], c[1], g.cell * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  const c = cellCenter(g, p.px, p.py);
  const headHue = w.aurora ? ((pulse * 240) % 360).toFixed(0) : null;
  const glow = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], g.cell * 2.2);
  glow.addColorStop(0, headHue ? 'hsla(' + headHue + ', 90%, 65%, 0.5)' : P.wormGlow);
  glow.addColorStop(1, headHue ? 'hsla(' + headHue + ', 90%, 65%, 0)' : 'rgba(255, 209, 102, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(c[0] - g.cell * 2.2, c[1] - g.cell * 2.2, g.cell * 4.4, g.cell * 4.4);
  ctx.shadowColor = headHue ? 'hsl(' + headHue + ', 90%, 60%)' : P.worm;
  ctx.shadowBlur = 10 + 4 * pulse;
  ctx.fillStyle = headHue ? 'hsl(' + headHue + ', 90%, 60%)' : P.worm;
  ctx.beginPath();
  ctx.arc(c[0], c[1], Math.max(3, g.cell * 0.2), 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawHud(ctx, w) {
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = P.text;
  ctx.font = '600 20px ' + FONT;
  ctx.fillText('LEVEL ' + (w.level + 1) + ' / ' + LEVELS.length, 32, 26);
  ctx.font = '15px ' + MONO;
  ctx.fillStyle = P.muted;
  ctx.fillText('TIME ' + fmtTime(w.time) + '    STEPS ' + w.player.steps + '    PAR ' + w.par, 32, 56);
  if (w.ghost > 0) {
    ctx.fillStyle = P.pickup;
    ctx.fillText('GHOST LIGHT ' + w.ghost.toFixed(1) + 's', 32, 78);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = P.muted;
  ctx.font = '13px ' + MONO;
  ctx.fillText('explored ' + exploredLabel(w) + '%', FIELD.width / 2, 30);
  ctx.textAlign = 'left';
}

function exploredLabel(w) {
  let n = 0;
  for (let y = 0; y < w.size; y += 1)
    for (let x = 0; x < w.size; x += 1)
      if (w.fog.seen[y][x]) n += 1;
  return Math.round((100 * n) / (w.size * w.size));
}

function drawMinimap(ctx, w, pulse) {
  const ms = Math.max(2, Math.min(4, Math.floor(88 / w.size)));
  const mw = ms * w.size;
  const mx = FIELD.width - 32 - mw;
  const my = 24;
  ctx.fillStyle = P.panel;
  ctx.fillRect(mx - 6, my - 6, mw + 12, mw + 12);
  ctx.strokeStyle = 'rgba(62, 230, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(mx - 6.5, my - 6.5, mw + 13, mw + 13);
  for (let y = 0; y < w.size; y += 1) {
    for (let x = 0; x < w.size; x += 1) {
      if (!w.fog.seen[y][x]) continue;
      ctx.fillStyle = 'rgba(62, 230, 255, 0.35)';
      ctx.fillRect(mx + x * ms, my + y * ms, ms, ms);
      const cw = w.cells[y][x].walls;
      ctx.strokeStyle = 'rgba(62, 230, 255, 0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (cw[0]) { ctx.moveTo(mx + x * ms, my + y * ms); ctx.lineTo(mx + (x + 1) * ms, my + y * ms); }
      if (cw[3]) { ctx.moveTo(mx + x * ms, my + y * ms); ctx.lineTo(mx + x * ms, my + (y + 1) * ms); }
      if (x === w.size - 1 && cw[1]) { ctx.moveTo(mx + (x + 1) * ms, my + y * ms); ctx.lineTo(mx + (x + 1) * ms, my + (y + 1) * ms); }
      if (y === w.size - 1 && cw[2]) { ctx.moveTo(mx + x * ms, my + (y + 1) * ms); ctx.lineTo(mx + (x + 1) * ms, my + (y + 1) * ms); }
      ctx.stroke();
    }
  }
  const ex = w.exit[0];
  const ey = w.exit[1];
  ctx.fillStyle = 'rgba(255, 207, 77,' + (0.6 + 0.4 * pulse).toFixed(2) + ')';
  ctx.fillRect(mx + ex * ms - 1, my + ey * ms - 1, ms + 2, ms + 2);
  ctx.fillStyle = P.worm;
  ctx.fillRect(mx + Math.round(w.player.px) * ms, my + Math.round(w.player.py) * ms, ms, ms);
}

function drawPanel(ctx, w, title, isClear, pulse) {
  ctx.fillStyle = 'rgba(4, 6, 13, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const pw = 460;
  const ph = isClear ? 300 : 320;
  const px = (FIELD.width - pw) / 2;
  const py = (FIELD.height - ph) / 2;
  ctx.fillStyle = P.panel;
  roundRect(ctx, px, py, pw, ph, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(62, 230, 255, 0.4)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, px, py, pw, ph, 14);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = P.text;
  ctx.font = '700 34px ' + FONT;
  ctx.fillText(title, FIELD.width / 2, py + 52);
  if (w.doneInfo) {
    const d = w.doneInfo;
    ctx.font = '16px ' + MONO;
    ctx.fillStyle = P.muted;
    const rows = isClear
      ? ['total time  ' + fmtTime(w.totalTime), 'total steps ' + w.totalSteps]
      : ['time    ' + fmtTime(d.time), 'steps   ' + d.steps + '   (par ' + d.par + ')'];
    if (isClear && w.hubBeats > 0) {
      ctx.fillStyle = P.gold;
      ctx.fillText('beat ' + w.hubBeats + ' tei-bot run' + (w.hubBeats > 1 ? 's' : '') + ' on the world board', FIELD.width / 2, py + 165);
      ctx.fillStyle = P.muted;
    }
    rows.forEach((r, i) => ctx.fillText(r, FIELD.width / 2, py + 105 + i * 30));
    if (!isClear) {
      const colors = { S: P.gold, A: P.cyan, B: P.pickup, C: P.muted };
      const col = colors[d.rating] || P.text;
      ctx.fillStyle = col;
      ctx.font = '800 72px ' + FONT;
      ctx.shadowColor = col;
      ctx.shadowBlur = 18;
      ctx.fillText(d.rating, FIELD.width / 2, py + 210);
      ctx.shadowBlur = 0;
    }
  }
  ctx.fillStyle = P.muted;
  ctx.font = '14px ' + FONT;
  const hint = w.screen === SCREEN_CLEAR ? 'click or press a key to play again' : 'click or press space for the next maze';
  ctx.globalAlpha = 0.55 + 0.45 * pulse;
  ctx.fillText(hint, FIELD.width / 2, py + ph - 34);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawTitle(ctx, w, pulse) {
  if (w.cells) {
    const g = boardGeom(w.size);
    ctx.save();
    ctx.globalAlpha = 0.3;
    for (let y = 0; y < w.size; y += 1) {
      for (let x = 0; x < w.size; x += 1) {
        ctx.fillStyle = P.corridorSeen;
        ctx.fillRect(g.bx + x * g.cell, g.by + y * g.cell, g.cell, g.cell);
      }
    }
    const thick = Math.max(2, Math.floor(g.cell * 0.16));
    ctx.strokeStyle = P.wallSeen;
    ctx.lineWidth = thick;
    for (let y = 0; y < w.size; y += 1) {
      for (let x = 0; x < w.size; x += 1) {
        const x0 = g.bx + x * g.cell;
        const y0 = g.by + y * g.cell;
        ctx.beginPath();
        if (w.cells[y][x].walls[0]) wallLine(ctx, x0, y0, x0 + g.cell, y0);
        if (w.cells[y][x].walls[3]) wallLine(ctx, x0, y0, x0, y0 + g.cell);
        if (x === w.size - 1 && w.cells[y][x].walls[1]) wallLine(ctx, x0 + g.cell, y0, x0 + g.cell, y0 + g.cell);
        if (y === w.size - 1 && w.cells[y][x].walls[2]) wallLine(ctx, x0, y0 + g.cell, x0 + g.cell, y0 + g.cell);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cx = FIELD.width / 2;
  const cy = FIELD.height / 2;
  ctx.fillStyle = P.worm;
  ctx.shadowColor = P.worm;
  ctx.shadowBlur = 26;
  ctx.font = '800 88px ' + FONT;
  ctx.fillText('GLOWWORM', cx, cy - 74);
  ctx.shadowBlur = 0;
  ctx.fillStyle = P.muted;
  ctx.font = '400 22px ' + FONT;
  ctx.fillText('a maze of light and fog', cx, cy - 14);
  ctx.font = '15px ' + MONO;
  ctx.fillStyle = P.text;
  const rows = [
    'arrow keys / WASD  walk',
    'click a corridor   auto-walk there',
    'R  restart level        M  sound',
  ];
  rows.forEach((r, i) => ctx.fillText(r, cx, cy + 34 + i * 26));
  ctx.fillStyle = P.cyan;
  ctx.globalAlpha = 0.5 + 0.5 * pulse;
  ctx.font = '600 17px ' + FONT;
  ctx.fillText('click or press a key to begin', cx, cy + 140);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function wallLine(ctx, x0, y0, x1, y1) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function roundRect(ctx, x, y, wd, ht, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + wd - r, y);
  ctx.quadraticCurveTo(x + wd, y, x + wd, y + r);
  ctx.lineTo(x + wd, y + ht - r);
  ctx.quadraticCurveTo(x + wd, y + ht, x + wd - r, y + ht);
  ctx.lineTo(x + r, y + ht);
  ctx.quadraticCurveTo(x, y + ht, x, y + ht - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fmtTime(s) {
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  const whole = Math.floor(sec);
  const tenth = Math.floor((sec - whole) * 10);
  return (m < 10 ? '0' + m : '' + m) + ':' + (whole < 10 ? '0' + whole : '' + whole) + '.' + tenth;
}

function allCells(size) {
  const out = new Set();
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1)
      out.add(y * size + x);
  return out;
}
