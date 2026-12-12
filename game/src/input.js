// Keyboard, mouse and touch in one place. Held keys steer the keeper,
// one-shot actions (confirm / pause / dash / flare / mute / restart) queue
// up for main.js, a click on the hedge sets a click-to-walk waypoint, and
// a swipe or the on-screen pad steers on touch screens.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;
export const ACTION_HELP = 16;

export function createInput(canvas, onPointer) {
  const held = new Set();
  let queued = 0;
  let dashQueued = false;
  let flareQueued = false;
  let swipe = null;
  let swipeVector = { x: 0, y: 0, until: 0 };
  let padVector = { x: 0, y: 0 };

  const KEY_ACTIONS = {
    Enter: ACTION_CONFIRM,
    KeyP: ACTION_PAUSE,
    Escape: ACTION_PAUSE,
    KeyR: ACTION_RESTART,
    KeyM: ACTION_MUTE,
    KeyH: ACTION_HELP,
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    held.add(event.code);
    if (KEY_ACTIONS[event.code]) queued |= KEY_ACTIONS[event.code];
    if (event.code === 'Space') { dashQueued = true; queued |= ACTION_CONFIRM; }
    if (event.code === 'KeyF' || event.code === 'KeyJ') flareQueued = true;
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.add('Shift');
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.delete('Shift');
  });
  window.addEventListener('blur', () => held.clear());

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const offsetX = (rect.width - 1280 * scale) / 2;
    const offsetY = (rect.height - 720 * scale) / 2;
    return {
      x: (event.clientX - rect.left - offsetX) / scale,
      y: (event.clientY - rect.top - offsetY) / scale,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    const point = toLogical(event);
    swipe = { ...point, time: performance.now() };
    if (onPointer(point, 'down')) return;
    // On-screen pad (bottom-left) for touch: hold a direction to walk.
    const pad = padDirection(point);
    if (pad) padVector = pad;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!swipe) return;
    const point = toLogical(event);
    const pad = padDirection(point);
    if (pad) { padVector = pad; return; }
    const dx = point.x - swipe.x;
    const dy = point.y - swipe.y;
    if (Math.hypot(dx, dy) > 42) {
      swipeVector = Math.abs(dx) > Math.abs(dy)
        ? { x: Math.sign(dx), y: 0, until: performance.now() + 650 }
        : { x: 0, y: Math.sign(dy), until: performance.now() + 650 };
      swipe = { ...point, time: performance.now() };
    }
  });
  const release = (event) => {
    padVector = { x: 0, y: 0 };
    if (swipe && performance.now() - swipe.time < 350) {
      const point = toLogical(event);
      if (Math.hypot(point.x - swipe.x, point.y - swipe.y) < 14) {
        onPointer(point, 'click');
      }
    }
    swipe = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  function padDirection(point) {
    const cx = 86;
    const cy = 618;
    const dx = point.x - cx;
    const dy = point.y - cy;
    if (Math.hypot(dx, dy) > 74 || Math.hypot(dx, dy) < 14) return null;
    return Math.abs(dx) > Math.abs(dy)
      ? { x: Math.sign(dx), y: 0 }
      : { x: 0, y: Math.sign(dy) };
  }

  return {
    vector() {
      let x = 0;
      let y = 0;
      if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
      if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
      if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
      if (held.has('KeyS') || held.has('ArrowDown')) y += 1;
      if (!x && !y && performance.now() < swipeVector.until) {
        x = swipeVector.x;
        y = swipeVector.y;
      }
      if (!x && !y) { x = padVector.x; y = padVector.y; }
      const dash = dashQueued;
      const flare = flareQueued;
      dashQueued = false;
      flareQueued = false;
      return { x, y, sprint: held.has('Shift'), dash, flare };
    },
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    queueConfirm() { queued |= ACTION_CONFIRM; },
  };
}
