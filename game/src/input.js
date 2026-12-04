// Astral Atlas — keyboard and mouse.
// One job: keep the live state of every key the game cares about, and turn
// raw browser events into that state. No game logic lives here.

export function makeInput() {
  return {
    thrust: false,
    turnLeft: false,
    turnRight: false,
    scan: false,
    mine: false,
    interact: false,
    pause: false,
    mute: false,
    restart: false,
    confirm: false,
    upgradeKey: null, // '1' | '2' | '3' while held down this tick
    mouseX: 0,
    mouseY: 0,
    clicked: false,
    // Edge-triggered presses: true for exactly one tick after the key goes down.
    pressed: {},
  };
}

const KEYMAP = {
  KeyW: 'thrust',
  ArrowUp: 'thrust',
  KeyA: 'turnLeft',
  ArrowLeft: 'turnLeft',
  KeyD: 'turnRight',
  ArrowRight: 'turnRight',
  KeyE: 'scan',
  Space: 'mine',
  KeyF: 'interact',
  KeyP: 'pause',
  KeyM: 'mute',
  KeyR: 'restart',
  Enter: 'confirm',
};

export function attachInput(input, canvas) {
  const down = (event) => {
    const field = KEYMAP[event.code];
    if (!field) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
    if (!input[field]) input.pressed[field] = true;
    input[field] = true;
    if (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3') {
      input.upgradeKey = event.code.slice(-1);
      input.pressed.upgrade = true;
    }
  };
  const up = (event) => {
    const field = KEYMAP[event.code];
    if (field) input[field] = false;
  };
  const mouse = (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  };
  const click = (event) => {
    mouse(event);
    input.clicked = true;
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', mouse);
  canvas.addEventListener('click', click);
}

// Call once per tick after the game has read the input: clears one-shot flags.
export function clearPressed(input) {
  input.pressed = {};
  input.upgradeKey = null;
  input.clicked = false;
}
