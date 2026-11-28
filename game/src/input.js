// Keyboard and mouse for a first-person game: pointer lock for the mouse look, held keys for
// walking, one-shot clicks that queue a mine or a build, and number keys or the wheel for the
// hotbar. Nothing here knows the rules; main.js reads the state and feeds it to the game.

export function createInput(canvas) {
  const held = new Set();
  const state = {
    locked: false,
    lookX: 0,
    lookY: 0,
    mine: false,
    place: false,
    plant: false,
    slot: -1,
    mineHeld: false,
    placeHeld: false,
  };

  function requestLock() {
    if (document.pointerLockElement === canvas) return;
    const request = canvas.requestPointerLock?.();
    if (request && typeof request.catch === 'function') request.catch(() => {});
  }

  document.addEventListener('pointerlockchange', () => {
    state.locked = document.pointerLockElement === canvas;
    if (!state.locked) {
      held.clear();
      state.mineHeld = false;
      state.placeHeld = false;
    }
  });

  document.addEventListener('mousemove', (event) => {
    if (!state.locked) return;
    state.lookX += event.movementX || 0;
    state.lookY += event.movementY || 0;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('mousedown', (event) => {
    if (!state.locked) return;
    if (event.button === 0) {
      state.mine = true;
      state.mineHeld = true;
    }
    if (event.button === 2) {
      state.place = true;
      state.placeHeld = true;
    }
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) state.mineHeld = false;
    if (event.button === 2) state.placeHeld = false;
  });

  canvas.addEventListener('wheel', (event) => {
    if (!state.locked) return;
    event.preventDefault();
    state.slot += event.deltaY > 0 ? 1 : -1;
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyQ' && !event.repeat) state.plant = true;
    if (/^Digit[1-6]$/.test(event.code)) state.slot = Number(event.code.slice(5)) - 1;
    held.add(event.code);
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    state.mineHeld = false;
    state.placeHeld = false;
  });

  const down = (codes) => codes.some((code) => held.has(code));

  return {
    state,
    requestLock,
    /** Movement axes this frame: forward/strafe in [-1, 1], plus run and jump. */
    move() {
      const forward = (down(['KeyW', 'ArrowUp']) ? 1 : 0) - (down(['KeyS', 'ArrowDown']) ? 1 : 0);
      const strafe = (down(['KeyD', 'ArrowRight']) ? 1 : 0) - (down(['KeyA', 'ArrowLeft']) ? 1 : 0);
      return {
        forward,
        strafe,
        jump: down(['Space']),
        sprint: down(['ShiftLeft', 'ShiftRight']),
      };
    },
    /** Mouse movement since the last frame, in pixels. */
    takeLook() {
      const look = { x: state.lookX, y: state.lookY };
      state.lookX = 0;
      state.lookY = 0;
      return look;
    },
    takeSlot() {
      const slot = state.slot;
      state.slot = -1;
      return slot;
    },
    takeClicks() {
      const clicks = { mine: state.mine, place: state.place, plant: state.plant };
      state.mine = false;
      state.place = false;
      state.plant = false;
      return clicks;
    },
    heldActions() {
      return { mine: state.mineHeld, place: state.placeHeld };
    },
  };
}
