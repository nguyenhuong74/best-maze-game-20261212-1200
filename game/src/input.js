// Lantern Labyrinth — keyboard and mouse input.
// One job: turn keys and clicks into "the player wants to go this way".

import { DIRS, canStep, findPath } from './maze.js';

const KEY_DIRS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowRight: 'right', KeyD: 'right',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
};

/**
 * Input owns the held-key state, the click-to-walk route and the compass key.
 * It never moves the player itself — main.js asks it each frame what the
 * player wants, and moves the player when a step is free.
 */
export class Input {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks; // { onCompass, onPause, onRestart, onStart }
    this.held = new Set();
    this.queue = [];           // buffered directions, one per key press
    this.autoPath = null;      // click-to-walk route: list of cells
    this._bind();
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const dir = KEY_DIRS[e.code];
      if (dir) {
        e.preventDefault();
        this.autoPath = null; // a key press takes over from click-to-walk
        this.held.add(dir);
        this.queue.push(dir);
        return;
      }
      if (e.code === 'KeyC') this.callbacks.onCompass?.();
      if (e.code === 'KeyP' || e.code === 'Escape') this.callbacks.onPause?.();
      if (e.code === 'KeyR') this.callbacks.onRestart?.();
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.callbacks.onStart?.();
      }
    });
    window.addEventListener('keyup', (e) => {
      const dir = KEY_DIRS[e.code];
      if (dir) this.held.delete(dir);
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      this.callbacks.onPointerCell?.(e);
    });
    // Keep the game from scrolling or selecting text while playing.
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Next direction the player wants: buffered key first, then held key, then the click route. */
  nextDirection(state) {
    // A fresh key press wins over a held key, so turns feel instant.
    if (this.queue.length > 0) {
      const dir = this.queue.shift();
      return DIRS.find((d) => d.name === dir);
    }
    for (const dir of ['up', 'right', 'down', 'left']) {
      if (this.held.has(dir)) return DIRS.find((d) => d.name === dir);
    }
    return null;
  }

  /** Build a click-to-walk route to a cell, if one exists. */
  planClickRoute(maze, from, to, keysHeld) {
    const path = findPath(maze.cells, maze.cols, maze.rows, from, to, maze.doors, keysHeld);
    this.autoPath = path && path.length > 1 ? path.slice(1) : null;
    return this.autoPath !== null;
  }

  /** Next step of the click-to-walk route, as a direction, or null. */
  autoDirection(player) {
    if (!this.autoPath || this.autoPath.length === 0) return null;
    const next = this.autoPath[0];
    const dx = next.x - player.x, dy = next.y - player.y;
    const dir = DIRS.find((d) => d.dx === dx && d.dy === dy);
    if (!dir) { this.autoPath = null; return null; }
    return dir;
  }

  consumeAutoStep() {
    if (this.autoPath) this.autoPath.shift();
  }

  clearRoute() { this.autoPath = null; }
}

/** Small helper main.js uses: is this step legal right now? */
export function stepAllowed(maze, x, y, dir, keysHeld) {
  return canStep(maze, x, y, dir, keysHeld);
}
