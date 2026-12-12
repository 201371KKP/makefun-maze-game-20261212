/* Keyboard and click-to-move input. Callbacks keep this module
   free of game-rule knowledge. */
const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
};

export function bindInput(canvas, handlers) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat && !KEY_DIRS[event.code]) return;
    const dir = KEY_DIRS[event.code];
    if (dir) {
      event.preventDefault();
      handlers.move(dir[0], dir[1]);
    } else if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      handlers.confirm();
    } else if (event.code === 'KeyR') {
      handlers.restart();
    } else if (event.code === 'KeyM') {
      handlers.mute();
    }
  });

  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const px = ((event.clientX - rect.left) * canvas.width) / rect.width;
    const py = ((event.clientY - rect.top) * canvas.height) / rect.height;
    handlers.click(px, py);
  });
}
