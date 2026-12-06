// On-screen touch joystick (Milestone 2, issue #19).
//
// A UI module: it only appears on touch devices and drives the same movement
// actions the keyboard uses (moveForward/moveBack/moveLeft/moveRight) through
// the input action map's setHeld() API, so hero movement, diagonals and the
// keyboard all keep working unchanged. Pointer events move the knob; the
// knob's direction (with a deadzone around the centre) decides which of the
// four actions are held — diagonals hold exactly two, like W + D on the
// keyboard.

/** Base radius in px; the issue requires the joystick to be at least 120px across. */
const MIN_RADIUS = 60;
const DEFAULT_RADIUS = 72;

/** Fraction of the radius around the centre that holds no action (deadzone). */
const DEADZONE = 0.35;

// Held actions per direction sector, indexed by angle around the circle:
// 0 = right, then counter-clockwise (y positive = up). Each diagonal holds
// two actions, exactly like two keyboard keys.
const SECTORS = [
  ['moveRight'],
  ['moveForward', 'moveRight'],
  ['moveForward'],
  ['moveForward', 'moveLeft'],
  ['moveLeft'],
  ['moveBack', 'moveLeft'],
  ['moveBack'],
  ['moveBack', 'moveRight'],
];

/** True when the device can touch the screen (auto-detection, no options needed). */
export function detectTouch() {
  if (typeof window === 'undefined') return false;
  return 'ontouchstart' in window || (window.navigator?.maxTouchPoints ?? 0) > 0;
}

/**
 * Create the on-screen joystick. Without touch (or with hasTouch: false) it
 * stays invisible and appends nothing; with touch it builds a fixed base in
 * the bottom-left corner plus a knob, and holds movement actions while the
 * pointer is down.
 *
 * @param {object} options
 * @param {HTMLElement} options.container Where the joystick element is appended.
 * @param {object} options.input The input action map from createInput() (needs setHeld).
 * @param {boolean} [options.hasTouch] Skip auto-detection (tests use this).
 * @param {number} [options.radius] Base radius in px, at least 60 (120px across).
 * @returns {{
 *   element: HTMLElement | null,
 *   isVisible: () => boolean,
 *   destroy: () => void,
 * }}
 */
export function createJoystick({
  container,
  input,
  hasTouch = detectTouch(),
  radius = DEFAULT_RADIUS,
} = {}) {
  if (!container || !input) {
    throw new TypeError('createJoystick: { container, input } are required');
  }

  if (!hasTouch) {
    // Keyboard-only device: nothing to show, nothing to listen for.
    return {
      element: null,
      isVisible: () => false,
      destroy: () => {},
    };
  }

  const r = Math.max(MIN_RADIUS, radius);
  const base = document.createElement('div');
  const knob = document.createElement('div');
  base.className = 'joystick';
  knob.className = 'joystick-knob';
  Object.assign(base.style, {
    position: 'fixed',
    left: '24px',
    bottom: '24px',
    width: `${r * 2}px`,
    height: `${r * 2}px`,
    borderRadius: '50%',
    background: '#ffffff33',
    border: '3px solid #ffffffaa',
    touchAction: 'none', // no page scrolling or zooming while steering
    zIndex: '10', // above the canvas and the HUD
  });
  Object.assign(knob.style, {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: `${r * 0.7}px`,
    height: `${r * 0.7}px`,
    marginLeft: `${-r * 0.35}px`,
    marginTop: `${-r * 0.35}px`,
    borderRadius: '50%',
    background: '#ffffffdd',
    pointerEvents: 'none', // every pointer event targets the base
  });
  base.appendChild(knob);

  let activeId = null; // pointerId of the finger steering, null when idle
  let heldActions = []; // actions currently held through setHeld()
  let destroyed = false;

  const setHeldActions = (next) => {
    for (const action of heldActions) {
      if (!next.includes(action)) input.setHeld(action, false);
    }
    for (const action of next) {
      if (!heldActions.includes(action)) input.setHeld(action, true);
    }
    heldActions = next;
  };

  // Which actions a knob offset (dx right, dy up, in px) holds; inside the
  // deadzone it holds nothing.
  const directionFrom = (dx, dy) => {
    if (Math.hypot(dx, dy) < DEADZONE * r) return [];
    const angle = Math.atan2(dy, dx);
    const sector = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
    return SECTORS[sector];
  };

  const update = (clientX, clientY) => {
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = -(clientY - cy); // screen y grows down; the knob's y grows up
    const len = Math.hypot(dx, dy);
    if (len > r) {
      dx = (dx / len) * r;
      dy = (dy / len) * r;
    }
    knob.style.transform = `translate(${dx}px, ${-dy}px)`;
    setHeldActions(directionFrom(dx, dy));
  };

  const endPointer = (e) => {
    if (destroyed || e.pointerId !== activeId) return;
    activeId = null;
    setHeldActions([]);
    knob.style.transform = '';
  };

  const onPointerDown = (e) => {
    if (destroyed || activeId !== null) return; // one finger steers at a time
    activeId = e.pointerId;
    // jsdom and older browsers lack pointer capture; the handlers only read
    // pointerId/clientX/clientY, so capture is a progressive enhancement.
    if (typeof base.setPointerCapture === 'function') {
      base.setPointerCapture(e.pointerId);
    }
    update(e.clientX, e.clientY);
  };
  const onPointerMove = (e) => {
    if (destroyed || e.pointerId !== activeId) return;
    update(e.clientX, e.clientY);
  };

  base.addEventListener('pointerdown', onPointerDown);
  base.addEventListener('pointermove', onPointerMove);
  base.addEventListener('pointerup', endPointer);
  base.addEventListener('pointercancel', endPointer);
  container.appendChild(base);

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    base.removeEventListener('pointerdown', onPointerDown);
    base.removeEventListener('pointermove', onPointerMove);
    base.removeEventListener('pointerup', endPointer);
    base.removeEventListener('pointercancel', endPointer);
    setHeldActions([]); // never leave an action stuck held
    activeId = null;
    base.remove();
  };

  return {
    element: base,
    isVisible: () => !destroyed,
    destroy,
  };
}
