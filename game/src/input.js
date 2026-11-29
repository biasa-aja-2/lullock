// Keyboard and pointer input for Lullock. Held arrow keys turn the selected ring
// slowly; 1-4 or Tab picks a ring; dragging a ring turns it by hand; clicking a
// ring selects it. One-shot presses (begin, pick) are queued as bit flags and
// taken once by the loop, so a press between two frames is never lost or counted twice.

export const ACTION_BEGIN = 1;
export const ACTION_PICK = 2;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const BEGIN = new Set(['Space', 'Enter']);
const RING_KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };

export function createInput(canvas, onDrag, onPickRing) {
  let left = false;
  let right = false;
  let actions = 0;
  let picked = -1;
  let dragging = false;
  let lastAngle = 0;
  let downX = 0;
  let downY = 0;
  let moved = 0;

  function pointerAngle(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - rect.height / 2;
    return Math.atan2(y, x);
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (BEGIN.has(event.code)) {
      if (!event.repeat) actions |= ACTION_BEGIN;
    } else if (event.code === 'Tab') {
      if (!event.repeat) {
        picked = -2; // Tab cycles: the loop reads it as "next ring".
        actions |= ACTION_PICK;
      }
    } else if (event.code in RING_KEYS) {
      if (!event.repeat) {
        picked = RING_KEYS[event.code];
        actions |= ACTION_PICK;
      }
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    dragging = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    dragging = true;
    moved = 0;
    downX = event.clientX;
    downY = event.clientY;
    lastAngle = pointerAngle(event);
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    moved = Math.max(moved, Math.hypot(event.clientX - downX, event.clientY - downY));
    const angle = pointerAngle(event);
    let delta = angle - lastAngle;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    lastAngle = angle;
    onDrag(delta * 180 / Math.PI);
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!dragging) return;
    dragging = false;
    // A tap (barely moved) selects the ring nearest the tap; a drag only turns.
    if (moved < 8) onPickRing(event);
  });
  canvas.addEventListener('pointercancel', () => {
    dragging = false;
  });

  return {
    /** -1 to turn one way, 1 the other, 0 to rest. */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The ring a key press picked: an index, or -2 when Tab asked for the next one. */
    takePicked() {
      const value = picked;
      picked = -1;
      return value;
    },
  };
}
