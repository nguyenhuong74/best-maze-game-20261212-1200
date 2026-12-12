// Lantern Labyrinth — screenshot presets for the entry's images.
// One job: read ?shot= from the URL and put the game into a fixed,
// good-looking state so each screenshot is a real render of the game.
//   ?shot=start&seed=7  — title screen over level 1, maze visible
//   ?shot=play&seed=7   — level 2, mid-run, map half filled
//   ?shot=level&seed=7  — the level-clear panel after level 1
//   ?shot=win&seed=7   — the final win panel after level 5
// With no ?shot= the game starts normally on its title screen.

import { LEVELS, TUNING } from './config.js';
import { generateMaze, mulberry32 } from './maze.js';
import { ExploredMap } from './minimap.js';

export function readShotParams() {
  const q = new URLSearchParams(window.location.search);
  return {
    shot: q.get('shot'),
    seed: Number(q.get('seed') || '7'),
  };
}

/**
 * Build a fresh run state for a screenshot. `startLevel` is the level the
 * shot shows; the player is walked along the solution path for `walkSteps`
 * so the map is partly filled and pickups/doors can be shown in play.
 */
export function buildShotState(shot, seed) {
  const rng = mulberry32(seed);
  if (shot === 'cover') {
    // The cover: level 1, near the exit, compass arrow pointing at the green
    // star, map half filled — maze, player, exit, minimap and HUD all read.
    const maze = generateMaze(LEVELS[0].cols, LEVELS[0].rows, LEVELS[0], mulberry32(seed));
    const explored = new ExploredMap(maze.cols, maze.rows);
    const walkTo = Math.floor(maze.solution.length * 0.78);
    const spot = maze.solution[walkTo];
    for (let i = 0; i <= walkTo; i++) explored.reveal(maze.solution[i].x, maze.solution[i].y, 2.4);
    explored.exitKnown = true;
    const key = maze.keys[0];
    if (key) key.taken = true;
    return {
      phase: 'playing',
      levelIndex: 0,
      levelName: LEVELS[0].name,
      maze,
      explored,
      player: { x: spot.x, y: spot.y, px: spot.x, py: spot.y },
      elapsed: 72, levelElapsed: 72, steps: 64, keysHeld: 1, oil: 58, compassUses: 2,
      compassUntil: 1e15, // compass arrow stays on for this still frame
    };
  }
  if (shot === 'win') {
    const maze = generateMaze(LEVELS[4].cols, LEVELS[4].rows, LEVELS[4], mulberry32(seed + 4));
    const explored = new ExploredMap(maze.cols, maze.rows);
    for (const cell of maze.solution) explored.reveal(cell.x, cell.y, 2.2);
    explored.exitKnown = true;
    return {
      phase: 'win',
      levelIndex: 4,
      levelName: LEVELS[4].name,
      maze,
      explored,
      player: { x: maze.exit.x, y: maze.exit.y, px: maze.exit.x, py: maze.exit.y },
      elapsed: 487, levelElapsed: 96, steps: 412, keysHeld: 1, oil: 34, compassUses: 2,
      totalTime: 487, totalSteps: 412, keysFound: 7, oilUsed: 312, bestLevel: 'The Gatehouse — 01:12',
    };
  }
  if (shot === 'level') {
    const maze = generateMaze(LEVELS[0].cols, LEVELS[0].rows, LEVELS[0], mulberry32(seed));
    const explored = new ExploredMap(maze.cols, maze.rows);
    for (const cell of maze.solution) explored.reveal(cell.x, cell.y, 1.6);
    explored.exitKnown = true;
    return {
      phase: 'level',
      levelIndex: 0,
      levelName: LEVELS[0].name,
      maze,
      explored,
      player: { x: maze.exit.x, y: maze.exit.y, px: maze.exit.x, py: maze.exit.y },
      elapsed: 72, levelElapsed: 72, steps: 58, keysHeld: 0, oil: 61, compassUses: 2,
    };
  }
  if (shot === 'play') {
    const maze = generateMaze(LEVELS[1].cols, LEVELS[1].rows, LEVELS[1], mulberry32(seed + 1));
    const explored = new ExploredMap(maze.cols, maze.rows);
    // Walk the player part-way along the solution so the map is half filled.
    const walkTo = Math.floor(maze.solution.length * 0.45);
    const spot = maze.solution[walkTo];
    for (let i = 0; i <= walkTo; i++) explored.reveal(maze.solution[i].x, maze.solution[i].y, 2.2);
    explored.exitKnown = false;
    // Show a picked-up key and a spent compass in the HUD.
    const key = maze.keys[0];
    if (key) key.taken = true;
    return {
      phase: 'playing',
      levelIndex: 1,
      levelName: LEVELS[1].name,
      maze,
      explored,
      player: { x: spot.x, y: spot.y, px: spot.x, py: spot.y },
      elapsed: 83, steps: 87, keysHeld: 1, oil: 62, compassUses: 2,
      compassUntil: 0,
    };
  }
  // Default: 'start' — title screen over a fresh level 1 maze.
  const maze = generateMaze(LEVELS[0].cols, LEVELS[0].rows, LEVELS[0], mulberry32(seed));
  const explored = new ExploredMap(maze.cols, maze.rows);
  explored.reveal(0, 0, 2.5);
  return {
    phase: 'title',
    levelIndex: 0,
    levelName: LEVELS[0].name,
    maze,
    explored,
    player: { x: 0, y: 0, px: 0, py: 0 },
    elapsed: 0, steps: 0, keysHeld: 0, oil: TUNING.startOil, compassUses: TUNING.compassUsesPerLevel,
    compassUntil: 0,
  };
}
