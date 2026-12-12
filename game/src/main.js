/* Crystal Cavern entry point: game loop, screens, events, toasts. */
import { TUNING } from './config.js';
import { SoundBank } from './audio.js';
import { bindInput } from './input.js';
import { Renderer } from './render.js';
import { stageShot } from './shots.js';
import { World, formatTime } from './world.js';

const board = document.getElementById('board');
const minimap = document.getElementById('minimap');
const world = new World();
const renderer = new Renderer(board, minimap);
const sound = new SoundBank();
const toast = document.getElementById('toast');
let toastTimer = 0;

const overlays = {
  title: document.getElementById('overlay-title'),
  level: document.getElementById('overlay-level'),
  win: document.getElementById('overlay-win'),
};

function showToast(text) {
  toast.textContent = text;
  toast.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2400);
}

function syncOverlays() {
  overlays.title.classList.toggle('hidden', world.screen !== 'title');
  overlays.level.classList.toggle('hidden', world.screen !== 'level-done');
  overlays.win.classList.toggle('hidden', world.screen !== 'win');
  if (world.screen === 'level-done') {
    document.getElementById('level-title').textContent =
      'LEVEL ' + (world.levelIndex + 1) + ' CLEAR';
    document.getElementById('level-detail').textContent =
      'Time ' + formatTime(world.lastLevelSeconds || 0) +
      ' · time bonus +' + (world.lastBonus || 0) +
      ' · score ' + world.score;
  }
  if (world.screen === 'win') {
    document.getElementById('win-time').textContent = formatTime(world.totalSeconds);
    document.getElementById('win-score').textContent = String(world.score);
    document.getElementById('win-crystals').textContent = String(world.crystalsTaken);
    document.getElementById('win-steps').textContent = String(world.steps);
    document.getElementById('win-best').textContent = world.best
      ? 'Best escape: ' + formatTime(world.best)
      : '';
  }
}

function handleEvents() {
  for (const event of world.drainEvents()) {
    if (event.type === 'crystal') {
      sound.crystal();
      showToast('Crystal gathered  +100');
    } else if (event.type === 'key') {
      sound.key();
      showToast(event.open
        ? 'Final key found — EXIT OPEN'
        : 'Golden key ' + event.held + ' of ' + event.total);
    } else if (event.type === 'spike') {
      sound.spike();
      showToast('Spikes!  +5 seconds');
    } else if (event.type === 'locked') {
      sound.locked();
      showToast('The portal is locked — find every key first');
    } else if (event.type === 'bump') {
      sound.bump();
    } else if (event.type === 'level') {
      sound.level();
    } else if (event.type === 'win') {
      sound.win();
    }
    syncOverlays();
  }
}

function confirm() {
  sound.ensure();
  if (world.screen === 'title' || world.screen === 'win') world.startRun();
  else if (world.screen === 'level-done') world.nextLevel();
  syncOverlays();
}

document.getElementById('btn-start').addEventListener('click', confirm);
document.getElementById('btn-next').addEventListener('click', confirm);
document.getElementById('btn-again').addEventListener('click', confirm);
document.getElementById('btn-restart').addEventListener('click', () => {
  sound.ensure();
  world.startRun();
  syncOverlays();
});
const muteButton = document.getElementById('btn-mute');
function toggleMute() {
  const muted = sound.toggleMute();
  muteButton.textContent = muted ? 'Sound: off (M)' : 'Sound: on (M)';
}
muteButton.addEventListener('click', toggleMute);

bindInput(board, {
  move(dx, dy) {
    sound.ensure();
    if (world.screen !== 'playing') return;
    if (world.tryMove(dx, dy)) sound.step();
    handleEvents();
  },
  confirm,
  restart() {
    world.startRun();
    syncOverlays();
  },
  mute: toggleMute,
  click(px, py) {
    sound.ensure();
    if (world.screen !== 'playing') return;
    const cell = renderer.cellAt(world, px, py);
    if (world.walkTo(cell)) showToast('Walking there…');
  },
});

/* Screenshot staging runs before the first frame. */
const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) {
  stageShot(world, shot);
  world.drainEvents();
  world.player.px = world.player.x;
  world.player.py = world.player.y;
}
syncOverlays();

let last = performance.now();
let stepClock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  world.tick(dt);
  stepClock += dt * 1000;
  if (world.path.length > 0 && stepClock >= TUNING.stepMs) {
    stepClock = 0;
    if (world.advancePath()) sound.step();
    handleEvents();
  }
  renderer.draw(world, now);
  window.requestAnimationFrame(frame);
}
window.requestAnimationFrame(frame);

/* Small handle for automated checks and curious players. */
window.__crystalCavern = { world, renderer };
