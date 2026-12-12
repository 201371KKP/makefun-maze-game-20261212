/* Maze generation (recursive backtracker) and BFS pathfinding.
   Each cell stores its four walls in N, E, S, W order. */
import { makeRng, shuffle } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 0, opposite: 2, name: 'north' },
  { dx: 1, dy: 0, wall: 1, opposite: 3, name: 'east' },
  { dx: 0, dy: 1, wall: 2, opposite: 0, name: 'south' },
  { dx: -1, dy: 0, wall: 3, opposite: 1, name: 'west' },
];

export function cellKey(x, y) {
  return x + ',' + y;
}

export function generateMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: [true, true, true, true], seen: false });
    }
  }
  const at = (x, y) => cells[y * cols + x];
  const stack = [at(0, rows - 1)];
  stack[0].seen = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRS) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const neighbour = at(nx, ny);
      if (!neighbour.seen) options.push({ dir, neighbour });
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const chosen = shuffle(rng, options)[0];
    current.walls[chosen.dir.wall] = false;
    chosen.neighbour.walls[chosen.dir.opposite] = false;
    chosen.neighbour.seen = true;
    stack.push(chosen.neighbour);
  }
  /* Knock out a few extra walls so the cavern has loops to escape
     through instead of only dead-end backtracking. */
  const loops = Math.floor(cols * rows * 0.045);
  for (let i = 0; i < loops; i++) {
    const cell = cells[Math.floor(rng() * cells.length)];
    const dir = DIRS[Math.floor(rng() * DIRS.length)];
    const nx = cell.x + dir.dx;
    const ny = cell.y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    cell.walls[dir.wall] = false;
    at(nx, ny).walls[dir.opposite] = false;
  }
  return { cols, rows, cells, at };
}

export function openNeighbours(maze, x, y) {
  const cell = maze.at(x, y);
  const out = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
    out.push({ x: nx, y: ny, dir });
  }
  return out;
}

/* Breadth-first distances from a start cell; -1 means unreachable. */
export function distanceMap(maze, start) {
  const dist = new Map();
  const queue = [start];
  dist.set(cellKey(start.x, start.y), 0);
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    const d = dist.get(cellKey(cell.x, cell.y));
    for (const next of openNeighbours(maze, cell.x, cell.y)) {
      const k = cellKey(next.x, next.y);
      if (!dist.has(k)) {
        dist.set(k, d + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}

/* Shortest corridor path from start to goal, excluding start,
   including goal. Empty array when already there or unreachable. */
export function findPath(maze, start, goal) {
  if (start.x === goal.x && start.y === goal.y) return [];
  const cameFrom = new Map();
  const queue = [start];
  cameFrom.set(cellKey(start.x, start.y), null);
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    if (cell.x === goal.x && cell.y === goal.y) break;
    for (const next of openNeighbours(maze, cell.x, cell.y)) {
      const k = cellKey(next.x, next.y);
      if (!cameFrom.has(k)) {
        cameFrom.set(k, cell);
        queue.push(next);
      }
    }
  }
  const goalKey = cellKey(goal.x, goal.y);
  if (!cameFrom.has(goalKey)) return [];
  const path = [];
  let cursor = { x: goal.x, y: goal.y };
  while (cursor && !(cursor.x === start.x && cursor.y === start.y)) {
    path.push(cursor);
    cursor = cameFrom.get(cellKey(cursor.x, cursor.y));
  }
  path.reverse();
  return path;
}
