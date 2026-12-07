// Keyboard state: arrows/WASD to move, Space to shoot (or tackle without the
// ball), X to pass, Shift to sprint, P/Esc to pause, R to restart, M to mute.
// `pressed` edges are consumed once per frame by the game loop.
export function createInput() {
  const keys = new Set();
  const pressed = new Set();
  const map = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'shoot', ShiftLeft: 'sprint', ShiftRight: 'sprint',
    KeyX: 'pass', KeyP: 'pause', Escape: 'pause',
    KeyR: 'restart', Enter: 'start', KeyM: 'mute',
    Digit1: 'easy', Digit2: 'normal', Digit3: 'hard',
  };
  function onKeyDown(e) {
    const action = map[e.code];
    if (!action) return;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!keys.has(action)) pressed.add(action);
    keys.add(action);
  }
  function onKeyUp(e) {
    const action = map[e.code];
    if (action) keys.delete(action);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  return {
    // Held movement, -1..1 on each axis.
    move() {
      return {
        x: (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0),
        y: (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0),
        sprint: keys.has('sprint'),
      };
    },
    held(action) { return keys.has(action); },
    // True once for the frame the key went down; clears when read.
    wasPressed(action) {
      const hit = pressed.has(action);
      if (hit) pressed.delete(action);
      return hit;
    },
    consume(action) { pressed.delete(action); },
    endFrame() { pressed.clear(); },
  };
}
