// Lantern Labyrinth — the minimap and the map that fills as you go.
// One job: remember which cells the lantern has lit, and draw the small map
// in the corner that shows them.

import { PALETTE } from './config.js';

/** A set of "x,y" cells the player has seen, plus the exit once found. */
export class ExploredMap {
  constructor(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    this.seen = new Set();
    this.exitKnown = false;
  }

  /** Mark every cell within `radius` of the player as seen. */
  reveal(px, py, radius) {
    const r = Math.ceil(radius);
    for (let y = Math.max(0, Math.floor(py) - r); y <= Math.min(this.rows - 1, Math.ceil(py) + r); y++) {
      for (let x = Math.max(0, Math.floor(px) - r); x <= Math.min(this.cols - 1, Math.ceil(px) + r); x++) {
        const d = Math.hypot(x - px, y - py);
        if (d <= radius + 0.5) this.seen.add(`${x},${y}`);
      }
    }
  }

  has(x, y) { return this.seen.has(`${x},${y}`); }

  get count() { return this.seen.size; }
  get total() { return this.cols * this.rows; }
  get percent() { return Math.round((this.seen.size / (this.cols * this.rows)) * 100); }
}

/**
 * Draw the minimap on the main canvas: a small rectangle, top right.
 * Seen cells glow, unseen cells stay dark, the player is a gold dot, the
 * exit — once the player has walked near it — is a green square.
 */
export function drawMinimap(ctx, maze, explored, player, rect) {
  const { x, y, w, h } = rect;
  const cw = w / maze.cols;
  const ch = h / maze.rows;

  ctx.save();
  ctx.fillStyle = 'rgba(8, 6, 14, 0.82)';
  ctx.fillRect(x - 6, y - 6, w + 12, h + 12);
  ctx.strokeStyle = PALETTE.wallTop;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x - 6, y - 6, w + 12, h + 12);

  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) {
      if (!explored.has(cx, cy)) continue;
      ctx.fillStyle = '#3a3160';
      ctx.fillRect(x + cx * cw, y + cy * ch, cw, ch);
    }
  }
  // Walls of seen cells, drawn as thin lines so the shape reads.
  ctx.strokeStyle = 'rgba(143, 124, 192, 0.9)';
  ctx.lineWidth = 1;
  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) {
      if (!explored.has(cx, cy)) continue;
      const cell = maze.cells[cy * maze.cols + cx];
      const px = x + cx * cw, py = y + cy * ch;
      ctx.beginPath();
      if (cell.walls.up) { ctx.moveTo(px, py); ctx.lineTo(px + cw, py); }
      if (cell.walls.left) { ctx.moveTo(px, py); ctx.lineTo(px, py + ch); }
      if (cx === maze.cols - 1 && cell.walls.right) { ctx.moveTo(px + cw, py); ctx.lineTo(px + cw, py + ch); }
      if (cy === maze.rows - 1 && cell.walls.down) { ctx.moveTo(px, py + ch); ctx.lineTo(px + cw, py + ch); }
      ctx.stroke();
    }
  }
  // The exit, once the lantern has touched it.
  if (explored.exitKnown) {
    ctx.fillStyle = PALETTE.exit;
    ctx.fillRect(x + maze.exit.x * cw + 1, y + maze.exit.y * ch + 1, cw - 2, ch - 2);
  }
  // Keys the player has not picked up yet, if already seen.
  for (const key of maze.keys) {
    if (!key.taken && explored.has(key.x, key.y)) {
      ctx.fillStyle = PALETTE.key;
      ctx.beginPath();
      ctx.arc(x + (key.x + 0.5) * cw, y + (key.y + 0.5) * ch, Math.max(2, cw * 0.22), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The player, always on top.
  ctx.fillStyle = PALETTE.player;
  ctx.strokeStyle = '#0d0b16';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x + (player.x + 0.5) * cw, y + (player.y + 0.5) * ch, Math.max(2.5, cw * 0.3), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
