/* Game rules: levels, placement, movement, pickups, traps, fog.
   The world is pure state plus events; rendering reads it. */
import { LEVELS, TUNING } from './config.js';
import { cellKey, distanceMap, findPath, generateMaze } from './maze.js';
import { makeRng, shuffle } from './random.js';

export class World {
  constructor() {
    this.screen = 'title';
    this.levelIndex = 0;
    this.score = 0;
    this.steps = 0;
    this.crystalsTaken = 0;
    this.elapsed = 0;
    this.penalty = 0;
    this.levelStartedAt = 0;
    this.events = [];
    this.path = [];
    this.shakeUntil = 0;
    this.best = readBest();
    this.loadLevel(0);
  }

  get level() {
    return LEVELS[this.levelIndex];
  }

  get totalSeconds() {
    return this.elapsed + this.penalty;
  }

  get keysHeld() {
    return this.keys.filter((k) => k.taken).length;
  }

  get exitOpen() {
    return this.keysHeld >= this.keys.length;
  }

  get exploredPct() {
    return Math.round((this.explored.size * 100) / (this.maze.cols * this.maze.rows));
  }

  loadLevel(index) {
    this.levelIndex = index;
    const cfg = this.level;
    this.maze = generateMaze(cfg.cols, cfg.rows, cfg.seed);
    this.start = { x: 0, y: cfg.rows - 1 };
    this.player = { x: this.start.x, y: this.start.y, px: this.start.x, py: this.start.y };
    this.path = [];
    this.levelStartedAt = this.totalSeconds;
    this.placeItems(cfg);
    this.explored = new Set();
    this.reveal();
  }

  placeItems(cfg) {
    const rng = makeRng(cfg.seed * 31 + 7);
    const dist = distanceMap(this.maze, this.start);
    const all = this.maze.cells.map((c) => ({
      x: c.x,
      y: c.y,
      d: dist.get(cellKey(c.x, c.y)) || 0,
      degree: c.walls.filter((w) => !w).length,
    }));
    const far = all.slice().sort((a, b) => b.d - a.d);
    this.exit = { x: far[0].x, y: far[0].y };
    const used = new Set([cellKey(this.start.x, this.start.y), cellKey(this.exit.x, this.exit.y)]);

    /* Keys go to distant dead ends, spread apart from each other. */
    this.keys = [];
    const keyCandidates = shuffle(
      rng,
      all.filter((c) => c.d >= 8 && c.degree === 1 && !used.has(cellKey(c.x, c.y)))
    ).sort((a, b) => b.d - a.d);
    for (const cand of keyCandidates) {
      if (this.keys.length >= cfg.keys) break;
      const tooClose = this.keys.some((k) => Math.abs(k.x - cand.x) + Math.abs(k.y - cand.y) < 6);
      if (tooClose) continue;
      this.keys.push({ x: cand.x, y: cand.y, taken: false });
      used.add(cellKey(cand.x, cand.y));
    }
    for (const cand of far) {
      if (this.keys.length >= cfg.keys) break;
      if (used.has(cellKey(cand.x, cand.y))) continue;
      this.keys.push({ x: cand.x, y: cand.y, taken: false });
      used.add(cellKey(cand.x, cand.y));
    }

    const free = shuffle(rng, all.filter((c) => c.d >= 3 && !used.has(cellKey(c.x, c.y))));
    this.crystals = free.slice(0, cfg.crystals).map((c) => ({ x: c.x, y: c.y, taken: false }));
    this.crystals.forEach((c) => used.add(cellKey(c.x, c.y)));
    const spikePool = shuffle(rng, all.filter((c) => c.d >= 4 && !used.has(cellKey(c.x, c.y))));
    this.spikes = spikePool.slice(0, cfg.spikes).map((c) => ({ x: c.x, y: c.y, sprung: false }));
    this.torches = shuffle(rng, all.filter((c) => c.degree >= 3)).slice(0, 9);
  }

  reveal() {
    const r = TUNING.fogRadius;
    for (let y = 0; y < this.maze.rows; y++) {
      for (let x = 0; x < this.maze.cols; x++) {
        const dx = x - this.player.x;
        const dy = y - this.player.y;
        if (Math.sqrt(dx * dx + dy * dy) <= r) this.explored.add(cellKey(x, y));
      }
    }
  }

  isExplored(x, y) {
    return this.explored.has(cellKey(x, y));
  }

  isVisible(x, y) {
    const dx = x - this.player.x;
    const dy = y - this.player.y;
    return Math.sqrt(dx * dx + dy * dy) <= TUNING.fogRadius;
  }

  startRun() {
    this.score = 0;
    this.steps = 0;
    this.crystalsTaken = 0;
    this.elapsed = 0;
    this.penalty = 0;
    this.loadLevel(0);
    this.screen = 'playing';
    this.events.push({ type: 'start' });
  }

  /* One grid step. Returns true when the player actually moved. */
  stepTo(x, y) {
    if (this.screen !== 'playing') return false;
    const dx = x - this.player.x;
    const dy = y - this.player.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return false;
    const cell = this.maze.at(this.player.x, this.player.y);
    const wall = dx === 1 ? 1 : dx === -1 ? 3 : dy === 1 ? 2 : 0;
    if (cell.walls[wall]) {
      this.events.push({ type: 'bump' });
      return false;
    }
    this.player.x = x;
    this.player.y = y;
    this.steps += 1;
    this.reveal();
    this.collectAt(x, y);
    return true;
  }

  tryMove(dx, dy) {
    this.path = [];
    return this.stepTo(this.player.x + dx, this.player.y + dy);
  }

  walkTo(goal) {
    if (this.screen !== 'playing') return false;
    if (goal.x < 0 || goal.y < 0 || goal.x >= this.maze.cols || goal.y >= this.maze.rows) return false;
    const path = findPath(this.maze, this.player, goal);
    if (path.length === 0) return false;
    this.path = path;
    return true;
  }

  advancePath() {
    if (this.path.length === 0) return false;
    const next = this.path[0];
    const moved = this.stepTo(next.x, next.y);
    if (moved) this.path.shift();
    else this.path = [];
    return moved;
  }

  collectAt(x, y) {
    for (const key of this.keys) {
      if (!key.taken && key.x === x && key.y === y) {
        key.taken = true;
        this.score += TUNING.keyScore;
        this.events.push({ type: 'key', held: this.keysHeld, total: this.keys.length, open: this.exitOpen });
      }
    }
    for (const crystal of this.crystals) {
      if (!crystal.taken && crystal.x === x && crystal.y === y) {
        crystal.taken = true;
        this.crystalsTaken += 1;
        this.score += TUNING.crystalScore;
        this.events.push({ type: 'crystal', x, y });
      }
    }
    for (const spike of this.spikes) {
      if (!spike.sprung && spike.x === x && spike.y === y) {
        spike.sprung = true;
        this.penalty += TUNING.spikePenaltySeconds;
        this.shakeUntil = performance.now() + 420;
        this.events.push({ type: 'spike', x, y });
      }
    }
    if (x === this.exit.x && y === this.exit.y) {
      if (this.exitOpen) this.clearLevel();
      else this.events.push({ type: 'locked' });
    }
  }

  clearLevel() {
    const levelSeconds = this.totalSeconds - this.levelStartedAt;
    const bonus = Math.max(0, Math.round(this.level.par - levelSeconds)) * 10;
    this.score += bonus;
    this.path = [];
    if (this.levelIndex >= LEVELS.length - 1) {
      this.screen = 'win';
      const total = Math.round(this.totalSeconds);
      if (!this.best || total < this.best) {
        this.best = total;
        writeBest(total);
      }
      this.events.push({ type: 'win', bonus });
    } else {
      this.screen = 'level-done';
      this.lastBonus = bonus;
      this.lastLevelSeconds = levelSeconds;
      this.events.push({ type: 'level', bonus });
    }
  }

  nextLevel() {
    this.loadLevel(this.levelIndex + 1);
    this.screen = 'playing';
    this.events.push({ type: 'start' });
  }

  tick(dtSeconds) {
    if (this.screen === 'playing') this.elapsed += dtSeconds;
    const ease = Math.min(1, dtSeconds * 11);
    this.player.px += (this.player.x - this.player.px) * ease;
    this.player.py += (this.player.y - this.player.py) * ease;
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }
}

function readBest() {
  try {
    const raw = localStorage.getItem(TUNING.bestKey);
    const value = raw ? parseInt(raw, 10) : 0;
    return value > 0 ? value : null;
  } catch (err) {
    return null;
  }
}

function writeBest(seconds) {
  try {
    localStorage.setItem(TUNING.bestKey, String(seconds));
  } catch (err) {
    /* storage may be unavailable; the run still counts */
  }
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return mins + ':' + String(secs).padStart(2, '0');
}
