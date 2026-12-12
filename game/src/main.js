// Lantern Labyrinth — the game itself: loop, rules and flow.
// One job: own the run state, step the player, drain the oil, patrol the
// wardens, clear levels and drive the title / play / pause / win screens.

import { LEVELS, PALETTE, TUNING, GAME_TITLE } from './config.js';
import { generateMaze, mulberry32, canStep } from './maze.js';
import { ExploredMap } from './minimap.js';
import { Input } from './input.js';
import { Hud, formatTime } from './hud.js';
import { SoundBank } from './audio.js';
import { layoutMaze, drawMaze, drawPlayer, drawDarkness, drawMinimapPanel, drawOverlay } from './render.js';
import { readShotParams, buildShotState } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const hud = new Hud(document.getElementById('hud'));
const sounds = new SoundBank();

// ---- run state -------------------------------------------------------------
const run = {
  phase: 'title', // title | playing | paused | level | win
  levelIndex: 0,
  levelName: LEVELS[0].name,
  maze: null,
  explored: null,
  player: { x: 0, y: 0, px: 0, py: 0 }, // cell + smooth pixel position
  moving: null,      // { dir, fromX, fromY, toX, toY, started, dur }
  elapsed: 0,
  levelElapsed: 0,
  steps: 0,
  keysHeld: 0,
  keysFound: 0,
  oil: TUNING.startOil,
  oilUsed: 0,
  compassUses: TUNING.compassUsesPerLevel,
  compassUntil: 0,
  totalSteps: 0,
  bestLevel: null,
  wardenTimer: 0,
  bob: 0,
  seed: (Math.random() * 1e9) | 0,
};

let layout = null;
let lastTs = 0;
let shotMode = null;

const input = new Input(canvas, {
  onCompass: useCompass,
  onPause: togglePause,
  onRestart: () => startLevel(0, true),
  onStart: advance,
  onPointerCell: handlePointer,
});

function setStatus(text) { statusEl.textContent = text; }

// ---- level setup -----------------------------------------------------------
function startLevel(index, freshRun = false) {
  const level = LEVELS[index];
  const rng = mulberry32((run.seed + index * 7919) >>> 0);
  const maze = generateMaze(level.cols, level.rows, level, rng);
  run.levelIndex = index;
  run.levelName = level.name;
  run.maze = maze;
  run.explored = new ExploredMap(level.cols, level.rows);
  run.player = { x: maze.start.x, y: maze.start.y, px: maze.start.x, py: maze.start.y };
  run.moving = null;
  run.levelElapsed = 0;
  run.steps = 0;
  run.keysHeld = 0;
  run.oil = TUNING.startOil;
  run.compassUses = TUNING.compassUsesPerLevel;
  run.compassUntil = 0;
  run.wardenTimer = 0;
  input.clearRoute();
  if (freshRun) {
    run.elapsed = 0;
    run.totalSteps = 0;
    run.keysFound = 0;
    run.oilUsed = 0;
    run.bestLevel = null;
  }
  layout = layoutMaze(canvas, maze.cols, maze.rows);
  revealAroundPlayer();
  setStatus(`${GAME_TITLE}: ${level.name}. Find the green star.`);
}

function revealAroundPlayer() {
  const radius = lanternRadius();
  run.explored.reveal(run.player.px, run.player.py, radius);
  const dx = Math.abs(run.player.px - run.maze.exit.x) + Math.abs(run.player.py - run.maze.exit.y);
  if (dx <= radius + 1) run.explored.exitKnown = true;
}

function lanternRadius() {
  const t = run.oil / TUNING.oilMax;
  return TUNING.lanternMinRadius + (TUNING.lanternRadius - TUNING.lanternMinRadius) * t;
}

// ---- actions ---------------------------------------------------------------
function advance() {
  sounds.unlock();
  if (run.phase === 'title') {
    startLevel(0, true);
    run.phase = 'playing';
    hud.message('Find the green star ★');
  } else if (run.phase === 'level') {
    const next = run.levelIndex + 1;
    if (next < LEVELS.length) {
      startLevel(next);
      run.phase = 'playing';
    }
  } else if (run.phase === 'win') {
    startLevel(0, true);
    run.phase = 'playing';
  }
}

function togglePause() {
  if (run.phase === 'playing') { run.phase = 'paused'; setStatus('Paused.'); }
  else if (run.phase === 'paused') { run.phase = 'playing'; }
}

function useCompass() {
  if (run.phase !== 'playing' || run.compassUses <= 0) return;
  run.compassUses--;
  run.compassUntil = performance.now() + TUNING.compassSeconds * 1000;
  sounds.compass();
  hud.message('🧭 The compass points to the exit…');
}

function handlePointer(e) {
  sounds.unlock();
  if (run.phase === 'title' || run.phase === 'level' || run.phase === 'win') { advance(); return; }
  if (run.phase !== 'playing' || !layout) return;
  const rect = canvas.getBoundingClientRect();
  const mx = ((e.clientX - rect.left) / rect.width) * canvas.width;
  const my = ((e.clientY - rect.top) / rect.height) * canvas.height;
  const cx = Math.floor((mx - layout.ox) / layout.cell);
  const cy = Math.floor((my - layout.oy) / layout.cell);
  if (cx < 0 || cx >= run.maze.cols || cy < 0 || cy >= run.maze.rows) return;
  if (!run.explored.has(cx, cy)) { hud.message('Too dark to walk there — explore first.'); return; }
  if (cx === run.player.x && cy === run.player.y) return;
  const ok = input.planClickRoute(run.maze, { x: run.player.x, y: run.player.y }, { x: cx, y: cy }, run.keysHeld);
  if (!ok) hud.message('No open route there.');
}

// ---- stepping --------------------------------------------------------------
function tryStep(dir, now) {
  const maze = run.maze;
  const res = canStep(maze, run.player.x, run.player.y, dir, run.keysHeld);
  if (!res.ok) {
    if (res.locked) {
      sounds.locked();
      hud.message('🔒 Locked amber door — find a key first.');
    } else {
      sounds.bump();
    }
    return false;
  }
  if (res.door) {
    res.door.open = true;
    run.keysHeld--;
    sounds.door();
    hud.message('🔓 The amber door swings open!');
  }
  run.moving = {
    dir, fromX: run.player.x, fromY: run.player.y,
    toX: run.player.x + dir.dx, toY: run.player.y + dir.dy,
    started: now, dur: TUNING.moveMs,
  };
  run.player.x = run.moving.toX;
  run.player.y = run.moving.toY;
  run.steps++;
  run.totalSteps++;
  sounds.step();
  return true;
}

function finishStep() {
  run.moving = null;
  run.player.px = run.player.x;
  run.player.py = run.player.y;
  revealAroundPlayer();
  checkCell();
}

function checkCell() {
  const { x, y } = run.player;
  const maze = run.maze;
  for (const key of maze.keys) {
    if (!key.taken && key.x === x && key.y === y) {
      key.taken = true;
      run.keysHeld++;
      run.keysFound++;
      sounds.key();
      hud.message('🗝 Key found! It opens one amber door.');
    }
  }
  for (const flask of maze.oilFlasks) {
    if (!flask.taken && flask.x === x && flask.y === y) {
      flask.taken = true;
      run.oil = Math.min(TUNING.oilMax, run.oil + TUNING.oilPickup);
      sounds.oil();
      hud.message('◉ Lantern oil +45 — the light burns brighter.');
    }
  }
  if (x === maze.exit.x && y === maze.exit.y) levelCleared();
}

function levelCleared() {
  const t = formatTime(run.levelElapsed);
  const label = `${run.levelName} — ${t}`;
  if (!run.bestLevel || run.levelElapsed < run.bestLevelSeconds) {
    run.bestLevel = label;
    run.bestLevelSeconds = run.levelElapsed;
  }
  sounds.levelClear();
  setStatus(`${run.levelName} cleared in ${t} with ${run.steps} steps.`);
  if (run.levelIndex + 1 >= LEVELS.length) {
    run.phase = 'win';
    sounds.win();
  } else {
    run.phase = 'level';
  }
}

function wardenCaught() {
  sounds.warden();
  run.levelElapsed += TUNING.wardenPenaltySeconds;
  run.elapsed += TUNING.wardenPenaltySeconds;
  hud.message(`👁 The Warden caught you! +${TUNING.wardenPenaltySeconds}s — back to the entrance.`);
  run.player.x = run.maze.start.x;
  run.player.y = run.maze.start.y;
  run.player.px = run.player.x;
  run.player.py = run.player.y;
  run.moving = null;
  input.clearRoute();
  revealAroundPlayer();
}

// ---- wardens ----------------------------------------------------------------
function stepWardens(dt) {
  const level = LEVELS[run.levelIndex];
  if (!level.wardenSpeed) return;
  run.wardenTimer += dt;
  if (run.wardenTimer < level.wardenSpeed) return;
  run.wardenTimer = 0;
  for (const w of run.maze.wardens) {
    w.index += w.forward ? 1 : -1;
    if (w.index >= w.path.length - 1) { w.index = w.path.length - 1; w.forward = false; }
    if (w.index <= 0) { w.index = 0; w.forward = true; }
    const cell = w.path[w.index];
    w.x = cell.x; w.y = cell.y;
    w.px = cell.x; w.py = cell.y;
  }
}

function checkWardens() {
  for (const w of run.maze.wardens) {
    const d = Math.hypot(w.px - run.player.px, w.py - run.player.py);
    if (d < TUNING.wardenCatchRadius) { wardenCaught(); return; }
  }
}

// ---- main loop ---------------------------------------------------------------
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(100, ts - (lastTs || ts));
  lastTs = ts;
  const now = performance.now();

  if (run.phase === 'playing' && !shotMode) {
    run.elapsed += dt / 1000;
    run.levelElapsed += dt / 1000;
    const drain = LEVELS[run.levelIndex].oilDrain * (dt / 1000);
    run.oil = Math.max(0, run.oil - drain);
    run.oilUsed += drain;
    if (run.oil <= 0) hud.message('🕯 Oil empty — your light is a candle stub.', 1200);

    if (run.moving) {
      const k = Math.min(1, (now - run.moving.started) / run.moving.dur);
      run.player.px = run.moving.fromX + (run.moving.toX - run.moving.fromX) * k;
      run.player.py = run.moving.fromY + (run.moving.toY - run.moving.fromY) * k;
      if (k >= 1) finishStep();
    } else {
      const dir = input.nextDirection(run) || input.autoDirection(run.player);
      if (dir) {
        if (tryStep(dir, now)) {
          if (input.autoPath) input.consumeAutoStep();
        } else {
          input.clearRoute();
        }
      }
    }
    stepWardens(dt);
    checkWardens();
    run.bob += dt / 240;
  }

  render(now);
}

function render(now) {
  ctx.fillStyle = PALETTE.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (!run.maze) return;

  // The maze needs the player's pixel position for the compass arrow.
  run.maze.playerX = run.player.px;
  run.maze.playerY = run.player.py;
  drawMaze(ctx, run.maze, layout, run.explored, run.compassUntil, now);
  drawPlayer(ctx, layout, run.player.px, run.player.py, run.bob);
  drawDarkness(ctx, canvas, layout, run.player.px, run.player.py, lanternRadius(), now);
  drawMinimapPanel(ctx, canvas, run.maze, run.explored, run.player);

  if (run.phase === 'title') {
    drawOverlay(ctx, canvas, 'title');
  } else if (run.phase === 'level') {
    drawOverlay(ctx, canvas, 'level', {
      levelName: run.levelName,
      time: formatTime(run.levelElapsed),
      steps: run.steps,
      mapPercent: run.explored.percent,
    });
  } else if (run.phase === 'win') {
    drawOverlay(ctx, canvas, 'win', {
      totalTime: formatTime(run.elapsed),
      totalSteps: run.totalSteps,
      bestLevel: run.bestLevel || '—',
      keysFound: run.keysFound,
      oilUsed: Math.round(run.oilUsed),
    });
  } else if (run.phase === 'paused') {
    drawOverlay(ctx, canvas, 'paused');
  }

  hud.update({
    levelIndex: run.levelIndex,
    levelName: run.levelName,
    elapsed: run.elapsed,
    steps: run.steps,
    keysHeld: run.keysHeld,
    oil: run.oil,
    compassUses: run.compassUses,
    mapPercent: run.explored.percent,
  });
}

// ---- sizing + boot -----------------------------------------------------------
function resize() {
  // Size the backing store to the stage the canvas actually fills (the HUD
  // sits above it), so the maze is never squashed or clipped at the edge.
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  canvas.width = w;
  canvas.height = h;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  if (run.maze) layout = layoutMaze(canvas, run.maze.cols, run.maze.rows);
}

window.addEventListener('resize', resize);
resize();

// Screenshot mode: a fixed state, rendered once, no timers running.
const params = readShotParams();
if (params.shot) {
  shotMode = params.shot;
  const shot = buildShotState(params.shot, params.seed);
  Object.assign(run, shot);
  run.seed = params.seed;
  layout = layoutMaze(canvas, run.maze.cols, run.maze.rows);
  if (shot.phase === 'playing') revealAroundPlayer();
  render(performance.now());
  setStatus(`Screenshot preset: ${params.shot}.`);
} else {
  startLevel(0, true);
  run.phase = 'title';
  layout = layoutMaze(canvas, run.maze.cols, run.maze.rows);
  setStatus(`${GAME_TITLE}: press Enter to begin.`);
}

// Debug handle for play-testing (read-only from the console): the live run.
window.__lantern = run;

requestAnimationFrame(frame);
