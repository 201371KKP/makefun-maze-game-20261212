/* Screenshot staging: ?shot=title|play|map|win drives the real
   rules with an autopilot so each capture shows a genuine state.
   The autopilot walks corridors with the same BFS pathfinding a
   click uses, collects keys and crystals, and clears levels. */
import { findPath } from './maze.js';

function walkPath(world, goal, budget) {
  const path = findPath(world.maze, world.player, goal);
  let used = 0;
  for (const step of path) {
    if (used >= budget) break;
    if (!world.stepTo(step.x, step.y)) break;
    used += 1;
    world.elapsed += 0.42;
    if (world.screen !== 'playing') break;
  }
  return used;
}

function nearestUntaken(world, items) {
  let best = null;
  let bestLen = Infinity;
  for (const item of items) {
    if (item.taken) continue;
    const len = findPath(world.maze, world.player, item).length;
    if (len < bestLen) {
      bestLen = len;
      best = item;
    }
  }
  return best;
}

/* Explore until roughly the target share of the maze is mapped,
   by repeatedly heading for the nearest unvisited frontier. */
function exploreTo(world, targetPct, maxSteps) {
  let guard = 0;
  while (world.exploredPct < targetPct && guard < maxSteps && world.screen === 'playing') {
    guard += 1;
    let target = null;
    let targetLen = Infinity;
    for (const cell of world.maze.cells) {
      if (world.isExplored(cell.x, cell.y)) continue;
      const len = findPath(world.maze, world.player, cell).length;
      if (len > 0 && len < targetLen) {
        targetLen = len;
        target = cell;
      }
    }
    if (!target) break;
    const before = world.steps;
    walkPath(world, target, 6);
    if (world.steps === before) break;
  }
}

function finishLevel(world) {
  let guard = 0;
  while (world.screen === 'playing' && guard < 40) {
    guard += 1;
    if (!world.exitOpen) {
      const key = nearestUntaken(world, world.keys);
      if (!key) break;
      walkPath(world, key, 1000);
    } else {
      const crystal = nearestUntaken(world, world.crystals);
      if (crystal && guard < 3) walkPath(world, crystal, 1000);
      walkPath(world, world.exit, 1000);
    }
  }
}

export function stageShot(world, name) {
  if (name === 'title') {
    world.startRun();
    exploreTo(world, 46, 90);
    world.screen = 'title';
    world.path = [];
    return true;
  }
  if (name === 'play') {
    world.startRun();
    exploreTo(world, 55, 120);
    const key = nearestUntaken(world, world.keys);
    if (key) walkPath(world, key, 1000);
    exploreTo(world, 78, 140);
    if (world.screen === 'playing') {
      const path = findPath(world.maze, world.player, world.exit);
      walkPath(world, world.exit, Math.max(0, path.length - 2));
    }
    return true;
  }
  if (name === 'map') {
    world.startRun();
    finishLevel(world);
    if (world.screen === 'level-done') world.nextLevel();
    exploreTo(world, 72, 220);
    const key = nearestUntaken(world, world.keys);
    if (key && world.screen === 'playing') {
      const path = findPath(world.maze, world.player, key);
      walkPath(world, key, Math.max(0, path.length - 2));
    }
    return true;
  }
  if (name === 'win') {
    world.startRun();
    let guard = 0;
    while (world.screen !== 'win' && guard < 6) {
      guard += 1;
      finishLevel(world);
      if (world.screen === 'level-done') world.nextLevel();
    }
    return true;
  }
  return false;
}
