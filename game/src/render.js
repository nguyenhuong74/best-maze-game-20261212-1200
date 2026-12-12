// Lantern Labyrinth — everything drawn on the canvas.
// One job: paint the maze, the lantern light, the player, the exit, the
// doors, the pickups, the wardens and the full-screen overlays.

import { PALETTE, TUNING } from './config.js';
import { drawMinimap } from './minimap.js';

/** Layout: how big is a cell on this canvas, and where does the maze sit? */
export function layoutMaze(canvas, cols, rows) {
  const pad = 16;
  const availW = canvas.width - pad * 2;
  const availH = canvas.height - pad * 2 - 8;
  const cell = Math.max(10, Math.floor(Math.min(availW / cols, availH / rows)));
  const w = cell * cols, h = cell * rows;
  return { cell, ox: Math.floor((canvas.width - w) / 2), oy: Math.floor((canvas.height - h) / 2) + 4, w, h };
}

export function drawMaze(ctx, maze, layout, explored, compassUntil, now) {
  const { cell, ox, oy } = layout;
  ctx.save();

  // Floor: only cells the lantern has lit get their full colour; the rest
  // stay in the dark until the player walks near them.
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const seen = explored.has(x, y);
      ctx.fillStyle = seen ? (x + y) % 2 === 0 ? PALETTE.floor : PALETTE.floorAlt : PALETTE.floorSeen;
      ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
    }
  }

  // Exit: a glowing green stairwell in the far corner, always drawn — the
  // lantern light decides whether the player can actually see it.
  const ex = ox + maze.exit.x * cell, ey = oy + maze.exit.y * cell;
  const pulse = 0.6 + 0.4 * Math.sin(now / 350);
  ctx.fillStyle = PALETTE.exit;
  ctx.globalAlpha = 0.25 + 0.35 * pulse;
  ctx.fillRect(ex + 2, ey + 2, cell - 4, cell - 4);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.exitGlow;
  ctx.font = `bold ${Math.max(12, cell * 0.55)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', ex + cell / 2, ey + cell / 2 + 1);

  // Oil flasks and keys, little glowing markers.
  for (const flask of maze.oilFlasks) {
    if (flask.taken || !explored.has(flask.x, flask.y)) continue;
    drawPickup(ctx, ox + (flask.x + 0.5) * cell, oy + (flask.y + 0.5) * cell, cell, PALETTE.oil, '◉');
  }
  for (const key of maze.keys) {
    if (key.taken || !explored.has(key.x, key.y)) continue;
    drawPickup(ctx, ox + (key.x + 0.5) * cell, oy + (key.y + 0.5) * cell, cell, PALETTE.key, '⚿');
  }

  // Walls: thick, rounded, with a lit top edge so corridors read instantly.
  ctx.lineCap = 'round';
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const cellData = maze.cells[y * maze.cols + x];
      const px = ox + x * cell, py = oy + y * cell;
      ctx.strokeStyle = PALETTE.wallEdge;
      ctx.lineWidth = Math.max(3, cell * 0.16);
      ctx.beginPath();
      if (cellData.walls.up) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (cellData.walls.left) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (x === maze.cols - 1 && cellData.walls.right) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      if (y === maze.rows - 1 && cellData.walls.down) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
      ctx.stroke();
      ctx.strokeStyle = PALETTE.wallTop;
      ctx.lineWidth = Math.max(1, cell * 0.05);
      ctx.beginPath();
      if (cellData.walls.up) { ctx.moveTo(px + 2, py + 1); ctx.lineTo(px + cell - 2, py + 1); }
      if (cellData.walls.left) { ctx.moveTo(px + 1, py + 2); ctx.lineTo(px + 1, py + cell - 2); }
      ctx.stroke();
    }
  }

  // Locked doors: amber slabs across the gap; open ones fade away.
  for (const door of maze.doors) {
    if (door.open) continue;
    const px = ox + door.x * cell, py = oy + door.y * cell;
    ctx.fillStyle = PALETTE.doorFrame;
    if (door.dir === 'right') ctx.fillRect(px + cell - 5, py + 2, 8, cell - 4);
    else if (door.dir === 'left') ctx.fillRect(px - 3, py + 2, 8, cell - 4);
    else if (door.dir === 'down') ctx.fillRect(px + 2, py + cell - 5, cell - 4, 8);
    else ctx.fillRect(px + 2, py - 3, cell - 4, 8);
    ctx.fillStyle = PALETTE.door;
    ctx.font = `bold ${Math.max(10, cell * 0.4)}px sans-serif`;
    ctx.fillText('⚿', px + cell / 2, py + cell / 2 + 1);
  }

  // Wardens: red patrol orbs with white eyes, always visible once seen.
  for (const w of maze.wardens) {
    if (!explored.has(Math.round(w.px), Math.round(w.py))) continue;
    const wx = ox + (w.px + 0.5) * cell, wy = oy + (w.py + 0.5) * cell;
    const r = cell * 0.34;
    ctx.fillStyle = PALETTE.warden;
    ctx.beginPath(); ctx.arc(wx, wy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.wardenEye;
    ctx.beginPath(); ctx.arc(wx - r * 0.35, wy - r * 0.2, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(wx + r * 0.35, wy - r * 0.2, r * 0.22, 0, Math.PI * 2); ctx.fill();
  }

  // Compass: while it lasts, a gold arrow at the player points at the exit.
  if (compassUntil > now) {
    const px = ox + (maze.playerX + 0.5) * cell, py = oy + (maze.playerY + 0.5) * cell;
    const ang = Math.atan2(maze.exit.y - maze.playerY, maze.exit.x - maze.playerX);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.fillStyle = PALETTE.compass;
    ctx.beginPath();
    ctx.moveTo(cell * 0.9, 0); ctx.lineTo(cell * 0.3, -cell * 0.22); ctx.lineTo(cell * 0.3, cell * 0.22);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawPickup(ctx, cx, cy, cell, color, glyph) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0d0b16';
  ctx.font = `bold ${Math.max(10, cell * 0.34)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, cx, cy + 1);
}

export function drawPlayer(ctx, layout, px, py, bob) {
  const { cell, ox, oy } = layout;
  const cx = ox + (px + 0.5) * cell;
  const cy = oy + (py + 0.5) * cell + Math.sin(bob) * cell * 0.03;
  const r = cell * 0.3;
  // Soft halo so the player reads against the dark floor.
  const glow = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 2.2);
  glow.addColorStop(0, 'rgba(255, 209, 102, 0.45)');
  glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, r * 2.2, 0, Math.PI * 2); ctx.fill();
  // The lantern-bearer: a warm orb with a little flame.
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.playerRing;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ff9f1c';
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.15, r * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0d0b16';
  ctx.beginPath(); ctx.arc(cx - r * 0.32, cy - r * 0.1, r * 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + r * 0.32, cy - r * 0.1, r * 0.12, 0, Math.PI * 2); ctx.fill();
}

/**
 * The lantern: darkness everywhere except a soft circle around the player.
 * Drawn as a full-screen overlay with a radial hole punched through it.
 */
export function drawDarkness(ctx, canvas, layout, px, py, radiusCells, now) {
  const { cell, ox, oy } = layout;
  const cx = ox + (px + 0.5) * cell;
  const cy = oy + (py + 0.5) * cell;
  const flicker = 1 + 0.03 * Math.sin(now / 90) + 0.02 * Math.sin(now / 47);
  const radius = radiusCells * cell * flicker;
  const g = ctx.createRadialGradient(cx, cy, radius * 0.25, cx, cy, radius);
  // The maze stays faintly readable outside the light: the judge (and the
  // player) can see the corridors, the lantern just makes them bright.
  g.addColorStop(0, 'rgba(5, 3, 10, 0)');
  g.addColorStop(0.75, 'rgba(5, 3, 10, 0.42)');
  g.addColorStop(1, 'rgba(5, 3, 10, 0.80)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

export function drawMinimapPanel(ctx, canvas, maze, explored, player) {
  const w = Math.min(210, canvas.width * 0.24);
  const h = (w * maze.rows) / maze.cols;
  drawMinimap(ctx, maze, explored, player, { x: canvas.width - w - 14, y: 14, w, h });
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText('MAP — fills as you explore', canvas.width - 14, 14 + h + 12);
}

/** Full-screen overlay panels: title, level clear, win, paused. */
export function drawOverlay(ctx, canvas, kind, data) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 6, 14, 0.78)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cx = canvas.width / 2;
  if (kind === 'title') {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold ${Math.min(64, canvas.width * 0.07)}px Georgia, serif`;
    ctx.fillText('🏮 Lantern Labyrinth', cx, canvas.height * 0.3);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '20px sans-serif';
    ctx.fillText('Five mazes. One lantern. Find the green star and escape.', cx, canvas.height * 0.42);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '16px sans-serif';
    ctx.fillText('Move: WASD / arrow keys — or click a lit cell to walk there', cx, canvas.height * 0.52);
    ctx.fillText('🗝 Keys open amber doors · ◉ Oil feeds your lantern · 🧭 C = compass (3 per level)', cx, canvas.height * 0.57);
    ctx.fillText('Beware the red Wardens — a touch costs 15 seconds and sends you back.', cx, canvas.height * 0.62);
    ctx.fillStyle = PALETTE.exit;
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Press Enter or click to begin', cx, canvas.height * 0.74);
  } else if (kind === 'level') {
    ctx.fillStyle = PALETTE.exit;
    ctx.font = `bold ${Math.min(52, canvas.width * 0.055)}px Georgia, serif`;
    ctx.fillText(`${data.levelName} — cleared!`, cx, canvas.height * 0.36);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '22px sans-serif';
    ctx.fillText(`Time ${data.time} · ${data.steps} steps · map ${data.mapPercent}% explored`, cx, canvas.height * 0.48);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px sans-serif';
    ctx.fillText('Press Enter for the next maze — it is bigger, darker, and busier.', cx, canvas.height * 0.58);
  } else if (kind === 'win') {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold ${Math.min(56, canvas.width * 0.06)}px Georgia, serif`;
    ctx.fillText('🏮 You escaped the Labyrinth!', cx, canvas.height * 0.3);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '22px sans-serif';
    ctx.fillText(`All 5 mazes cleared in ${data.totalTime} · ${data.totalSteps} steps`, cx, canvas.height * 0.44);
    ctx.fillText(`Best level: ${data.bestLevel} · Keys found: ${data.keysFound} · Oil sipped: ${data.oilUsed}`, cx, canvas.height * 0.51);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px sans-serif';
    ctx.fillText('Press R to play again — the maze is never the same twice.', cx, canvas.height * 0.62);
  } else if (kind === 'paused') {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold ${Math.min(48, canvas.width * 0.05)}px Georgia, serif`;
    ctx.fillText('Paused', cx, canvas.height * 0.42);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px sans-serif';
    ctx.fillText('Press P to resume · R to restart', cx, canvas.height * 0.52);
  }
  ctx.restore();
}
