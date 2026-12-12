// Lantern Labyrinth — maze generation and route finding.
// One job: build a maze, place its keys, doors, oil and wardens, and answer
// "how do I get from here to there?" with a breadth-first search.

// Deterministic random source so a screenshot seed replays the same maze.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRS = [
  { dx: 0, dy: -1, name: 'up' },
  { dx: 1, dy: 0, name: 'right' },
  { dx: 0, dy: 1, name: 'down' },
  { dx: -1, dy: 0, name: 'left' },
];

const keyOf = (x, y) => `${x},${y}`;

/**
 * A maze is a grid of cells. Each cell tracks which of its four walls stand.
 * Doors are walls that need a key: {x, y, dir} blocks movement between two
 * cells until opened. Items sit on cells: keys, oil flasks.
 */
export function generateMaze(cols, rows, level, rng) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { up: true, right: true, down: true, left: true }, visited: false });
    }
  }
  const at = (x, y) => cells[y * cols + x];

  // Recursive backtracker: carve a perfect maze from the entrance corner.
  const stack = [at(0, 0)];
  at(0, 0).visited = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      return nx >= 0 && nx < cols && ny >= 0 && ny < rows && !at(nx, ny).visited;
    });
    if (options.length === 0) { stack.pop(); continue; }
    const d = options[Math.floor(rng() * options.length)];
    const next = at(cur.x + d.dx, cur.y + d.dy);
    cur.walls[d.name] = false;
    next.walls[opposite(d.name)] = false;
    next.visited = true;
    stack.push(next);
  }

  // Knock out a few extra walls so the maze has loops and real choices:
  // a wrong turn should cost time, not trap the player forever.
  const loops = Math.floor((cols * rows) / 14);
  for (let i = 0; i < loops; i++) {
    const x = Math.floor(rng() * (cols - 1));
    const y = Math.floor(rng() * rows);
    const a = at(x, y), b = at(x + 1, y);
    if (a.walls.right) { a.walls.right = false; b.walls.left = false; }
  }

  const start = { x: 0, y: 0 };
  const exit = { x: cols - 1, y: rows - 1 };
  const solution = findPath(cells, cols, rows, start, exit, new Set());

  // Dead ends make the best hiding places: keys and oil live there.
  const deadEnds = cells.filter((c) => {
    const open = DIRS.filter((d) => !c.walls[d.name]).length;
    return open === 1 && !(c.x === 0 && c.y === 0) && !(c.x === exit.x && c.y === exit.y);
  });
  shuffle(deadEnds, rng);

  const keys = [];
  const oilFlasks = [];
  const keyCount = level.keys;
  for (let i = 0; i < keyCount && i < deadEnds.length; i++) {
    keys.push({ x: deadEnds[i].x, y: deadEnds[i].y, taken: false });
  }
  for (let i = keyCount; i < keyCount + level.oilFlasks && i < deadEnds.length; i++) {
    oilFlasks.push({ x: deadEnds[i].x, y: deadEnds[i].y, taken: false });
  }
  // If the maze ran out of dead ends, drop the rest on the solution path.
  let spill = keyCount + level.oilFlasks;
  while (oilFlasks.length < level.oilFlasks && spill < solution.length - 1) {
    const cell = solution[Math.min(solution.length - 2, spill)];
    oilFlasks.push({ x: cell.x, y: cell.y, taken: false });
    spill++;
  }

  // Locked doors sit on the solution path so the route really changes:
  // grab the key first, or find the long way around.
  const doors = [];
  const doorSpots = solution.filter((_, i) => i > 2 && i < solution.length - 2);
  shuffle(doorSpots, rng);
  for (let i = 0; i < level.doors && i < doorSpots.length; i++) {
    const cell = doorSpots[i];
    const next = solution[solution.indexOf(cell) + 1];
    if (!next) continue;
    const d = DIRS.find((dd) => dd.dx === next.x - cell.x && dd.dy === next.y - cell.y);
    if (!d) continue;
    const id = keyOf(cell.x, cell.y) + '|' + d.name;
    if (doors.some((dr) => dr.id === id)) continue;
    doors.push({ id, x: cell.x, y: cell.y, dir: d.name, open: false });
  }

  // Wardens patrol a loop between two far-apart cells on the solution path.
  const wardens = [];
  for (let w = 0; w < level.wardens; w++) {
    const a = solution[Math.floor(solution.length * (0.25 + 0.2 * w))];
    const b = solution[Math.floor(solution.length * (0.65 + 0.15 * w))];
    if (!a || !b) continue;
    const patrol = findPath(cells, cols, rows, a, b, new Set());
    if (patrol.length > 4) {
      wardens.push({ path: patrol, index: 0, forward: true, x: a.x, y: a.y, px: a.x, py: a.y, t: 0 });
    }
  }

  return { cols, rows, cells, start, exit, solution, keys, oilFlasks, doors, wardens };
}

function opposite(name) {
  return { up: 'down', down: 'up', left: 'right', right: 'left' }[name];
}

function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function doorBlocks(doors, x, y, dirName) {
  for (const door of doors) {
    if (door.open) continue;
    if (door.x === x && door.y === y && door.dir === dirName) return door;
    const opp = opposite(dirName);
    const nx = x + DIRS.find((d) => d.name === dirName).dx;
    const ny = y + DIRS.find((d) => d.name === dirName).dy;
    if (door.x === nx && door.y === ny && door.dir === opp) return door;
  }
  return null;
}

/** Can the player step from (x, y) in direction d? Doors need a key. */
export function canStep(maze, x, y, d, keysHeld) {
  const cell = maze.cells[y * maze.cols + x];
  if (cell.walls[d.name]) return { ok: false };
  const door = doorBlocks(maze.doors, x, y, d.name);
  if (door) {
    if (keysHeld > 0) return { ok: true, door };
    return { ok: false, locked: true };
  }
  return { ok: true };
}

/**
 * Breadth-first route from `from` to `to`, walking only through open cells.
 * Locked doors are crossed only when keysHeld > 0 (the click-to-walk route
 * spends the key on arrival). Returns a list of cells, or null.
 */
export function findPath(cells, cols, rows, from, to, doors = [], keysHeld = 0) {
  const seen = new Set([keyOf(from.x, from.y)]);
  const prev = new Map();
  const queue = [from];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) {
      const path = [];
      let node = cur;
      while (node) { path.unshift(node); node = prev.get(keyOf(node.x, node.y)); }
      return path;
    }
    const cell = cells[cur.y * cols + cur.x];
    for (const d of DIRS) {
      if (cell.walls[d.name]) continue;
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
      if (seen.has(keyOf(nx, ny))) continue;
      // A locked door only opens on this route when the player holds a key.
      const door = doorBlocks(doors, cur.x, cur.y, d.name);
      if (door && keysHeld <= 0) continue;
      seen.add(keyOf(nx, ny));
      prev.set(keyOf(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}
