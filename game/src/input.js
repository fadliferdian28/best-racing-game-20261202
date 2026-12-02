// DUSTLINE GP — input. One job: keyboard + mouse state, nothing else.
// Keys: Up/W accelerate, Down/S brake, Left/Right steer, Space handbrake,
// R restart, Enter start, M mute. The mouse steers too: hold the left button
// and the car aims at the pointer.
export function makeInput() {
  return {
    up: false, down: false, left: false, right: false,
    space: false, r: false, enter: false, m: false,
    mouseX: 0, mouseY: 0, mouseDown: false,
    steer: 0, throttle: 0, brake: 0, handbrake: 0,
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'space',
  KeyR: 'r', Enter: 'enter', KeyM: 'm',
};

export function attachInput(input) {
  const down = (e) => {
    const name = KEYMAP[e.code];
    if (!name) return;
    input[name] = true;
    if (name === 'space') e.preventDefault();
    if (e.code.startsWith('Arrow')) e.preventDefault();
  };
  const up = (e) => {
    const name = KEYMAP[e.code];
    if (name) input[name] = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => {
    for (const k of ['up', 'down', 'left', 'right', 'space']) input[k] = false;
    input.mouseDown = false;
  });
  window.addEventListener('mousemove', (e) => {
    input.mouseX = e.clientX;
    input.mouseY = e.clientY;
  });
  window.addEventListener('mousedown', (e) => {
    if (e.button === 0) input.mouseDown = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.mouseDown = false;
  });
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}

// Fold raw keys into the drive command the physics step reads. Mouse
// steering wins while the button is held; otherwise the arrow keys steer.
export function readDrive(input, car, camera) {
  let steer = 0;
  if (input.left) steer -= 1;
  if (input.right) steer += 1;
  if (input.mouseDown && car) {
    const sx = input.mouseX - 640;
    const sy = input.mouseY - 360;
    const wx = camera.x - 640 + input.mouseX;
    const wy = camera.y - 360 + input.mouseY;
    const want = Math.atan2(wy - car.y, wx - car.x);
    let d = want - car.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    steer = Math.max(-1, Math.min(1, d * 2));
    void sx;
    void sy;
  }
  return {
    steer,
    throttle: input.up ? 1 : 0,
    brake: input.down ? 1 : 0,
    handbrake: input.space ? 1 : 0,
  };
}
