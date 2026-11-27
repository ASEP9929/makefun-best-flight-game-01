// Keyboard and mouse: one place that turns keys, arrows and the pointer
// into the three sticks the flight model reads. Nothing here knows about
// the game loop; it only reports what the pilot is holding right now.

/** The keys the game listens to, so the help line and the handler agree. */
export const KEYS = {
  pitchUp: ['ArrowUp', 'KeyW'],
  pitchDown: ['ArrowDown', 'KeyS'],
  rollLeft: ['ArrowLeft', 'KeyA'],
  rollRight: ['ArrowRight', 'KeyD'],
  throttleUp: ['ShiftLeft', 'ShiftRight', 'KeyE'],
  throttleDown: ['ControlLeft', 'ControlRight', 'KeyQ'],
  pause: ['KeyP', 'Escape'],
  restart: ['KeyR'],
  confirm: ['Enter', 'Space'],
};

/** Fresh input state: which keys are down, where the pointer sits. */
export function createInput() {
  return {
    keys: new Set(),
    pointerX: 0.5,
    pointerY: 0.5,
    pointerActive: false,
    mouseDown: false,
  };
}

/** Wire the listeners onto `el` (the canvas) and the window. */
export function attachInput(input, el) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    input.keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown = false;
  });
  el.addEventListener('pointermove', (event) => {
    const rect = el.getBoundingClientRect();
    input.pointerX = (event.clientX - rect.left) / rect.width;
    input.pointerY = (event.clientY - rect.top) / rect.height;
    input.pointerActive = true;
  });
  el.addEventListener('pointerdown', (event) => {
    input.mouseDown = true;
    const rect = el.getBoundingClientRect();
    input.pointerX = (event.clientX - rect.left) / rect.width;
    input.pointerY = (event.clientY - rect.top) / rect.height;
    input.pointerActive = true;
    event.preventDefault();
  });
  window.addEventListener('pointerup', () => {
    input.mouseDown = false;
  });
}

/** Is any of the codes in `group` held down right now? */
function held(input, group) {
  return group.some((code) => input.keys.has(code));
}

/** Was a key in `group` pressed since the last read? Consumes the press. */
export function pressed(input, group) {
  for (const code of group) {
    if (input.keys.has(code)) {
      input.keys.delete(code);
      return true;
    }
  }
  return false;
}

/**
 * Read the three sticks. Keyboard arrows/WASD fly pitch and roll; holding
 * Shift spools the throttle up and Ctrl spools it down; holding the mouse
 * button steers toward the pointer instead. Returns {pitch, roll, throttle}
 * in -1..1, throttle as a per-second delta.
 */
export function readSticks(input, dt) {
  let pitch = 0;
  let roll = 0;
  if (held(input, KEYS.pitchUp)) pitch += 1;
  if (held(input, KEYS.pitchDown)) pitch -= 1;
  if (held(input, KEYS.rollLeft)) roll -= 1;
  if (held(input, KEYS.rollRight)) roll += 1;
  if (input.mouseDown && input.pointerActive) {
    roll = (input.pointerX - 0.5) * 2.4;
    pitch = (0.5 - input.pointerY) * 1.6;
  }
  let throttle = 0;
  if (held(input, KEYS.throttleUp)) throttle += 1;
  if (held(input, KEYS.throttleDown)) throttle -= 1;
  void dt;
  return {
    pitch: Math.max(-1, Math.min(1, pitch)),
    roll: Math.max(-1, Math.min(1, roll)),
    throttle,
  };
}
