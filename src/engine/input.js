// Named-action input (Milestone 1, issue #11).
//
// Game code asks for actions ("moveForward", "confirm"), never for raw keys,
// so the keyboard and the on-screen joystick (and later the number pad) can
// all drive the same actions. Per frame the game asks isHeld(action) and
// wasPressed(action); endFrame() resets the pressed flags once per animation
// frame. bind() remaps an action to different keys and dispose() removes the
// keyboard listeners again.
//
// The movement axis read() returns is derived from the held movement actions
// plus the joystick, exactly as before, so hero movement keeps working.

/** Default key bindings: action name -> array of KeyboardEvent.code values. */
export const DEFAULT_BINDINGS = {
  moveForward: ['KeyW', 'ArrowUp'],
  moveBack: ['KeyS', 'ArrowDown'],
  moveLeft: ['KeyA', 'ArrowLeft'],
  moveRight: ['KeyD', 'ArrowRight'],
  confirm: ['Enter', 'Space'],
};

// The axis each movement action contributes to read(): [x, y], y positive =
// forward. Actions without an entry here (e.g. confirm) do not move the hero.
const MOVE_AXES = {
  moveForward: [0, 1],
  moveBack: [0, -1],
  moveLeft: [-1, 0],
  moveRight: [1, 0],
};

const clamp = (v) => Math.max(-1, Math.min(1, v));

/**
 * Create the input action map.
 *
 * @param {object} [options]
 * @param {EventTarget} [options.target] Where keyboard events are listened for (default window).
 * @param {Record<string, string[]>} [options.bindings] Action -> key codes (default DEFAULT_BINDINGS).
 * @returns {{
 *   isHeld: (action: string) => boolean,
 *   wasPressed: (action: string) => boolean,
 *   read: () => { x: number, y: number },
 *   setJoystick: (x: number, y: number) => void,
 *   bind: (action: string, codes: string[]) => void,
 *   endFrame: () => void,
 *   dispose: () => void,
 * }}
 */
export function createInput({ target = window, bindings = DEFAULT_BINDINGS } = {}) {
  // action -> key codes, copied so bind() never mutates the caller's object
  const map = new Map(Object.entries(bindings).map(([action, codes]) => [action, [...codes]]));
  const heldCodes = new Set(); // key codes currently down
  const pressed = new Set(); // actions pressed since the last endFrame()
  const joy = { x: 0, y: 0 };
  let disposed = false;

  const isActionHeld = (action) => (map.get(action) ?? []).some((code) => heldCodes.has(code));

  const onKeyDown = (e) => {
    if (disposed) return;
    for (const [action, codes] of map) {
      if (!codes.includes(e.code)) continue;
      const alreadyHeld = isActionHeld(action);
      heldCodes.add(e.code);
      // Movement keys swallow the browser default (page scrolling on arrows);
      // confirm keys must NOT, so on-screen buttons keep activating with them.
      if (MOVE_AXES[action]) e.preventDefault();
      // A press is the transition from not-held to held: auto-repeat keydowns
      // and a second key of an already-held action do not re-trigger it.
      if (!alreadyHeld) pressed.add(action);
    }
  };
  const onKeyUp = (e) => {
    if (disposed) return;
    heldCodes.delete(e.code);
  };
  const onBlur = () => {
    if (disposed) return;
    heldCodes.clear(); // a key released while unfocused never sends keyup
  };

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('blur', onBlur);

  return {
    /** True while any key bound to the action is down. */
    isHeld(action) {
      return isActionHeld(action);
    },
    /** True from the keydown that started the action until endFrame() clears it. */
    wasPressed(action) {
      return pressed.has(action);
    },
    /** Current movement direction vector from held actions and the joystick. */
    read() {
      let x = joy.x,
        y = joy.y;
      for (const [action, axis] of Object.entries(MOVE_AXES)) {
        const codes = map.get(action);
        if (codes && codes.some((code) => heldCodes.has(code))) {
          x += axis[0];
          y += axis[1];
        }
      }
      return { x: clamp(x), y: clamp(y) };
    },
    setJoystick(x, y) {
      joy.x = x;
      joy.y = y;
    },
    /** Remap an action: replace its key codes. Accepts any action name. */
    bind(action, codes) {
      if (!Array.isArray(codes)) {
        throw new TypeError(`bind('${action}'): codes must be an array of key codes`);
      }
      map.set(action, [...codes]);
    },
    /** Clear the pressed flags; call once per animation frame. */
    endFrame() {
      pressed.clear();
    },
    /** Remove all keyboard listeners and clear state. Idempotent. */
    dispose() {
      if (disposed) return;
      disposed = true;
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('blur', onBlur);
      heldCodes.clear();
      pressed.clear();
    },
  };
}

/** Attach a simple touch joystick to a container element. */
export function attachJoystick(container, input, radius = 60) {
  const base = document.createElement('div');
  const knob = document.createElement('div');
  Object.assign(base.style, {
    position: 'fixed',
    left: '24px',
    bottom: '24px',
    width: `${radius * 2}px`,
    height: `${radius * 2}px`,
    borderRadius: '50%',
    background: '#ffffff33',
    border: '3px solid #ffffffaa',
    touchAction: 'none',
  });
  Object.assign(knob.style, {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: '50px',
    height: '50px',
    marginLeft: '-25px',
    marginTop: '-25px',
    borderRadius: '50%',
    background: '#ffffffdd',
  });
  base.appendChild(knob);
  container.appendChild(base);

  let activeId = null;
  const update = (clientX, clientY) => {
    const r = base.getBoundingClientRect();
    const cx = r.left + r.width / 2,
      cy = r.top + r.height / 2;
    let dx = (clientX - cx) / radius,
      dy = -(clientY - cy) / radius;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    input.setJoystick(dx, dy);
    knob.style.transform = `translate(${dx * radius * 0.6}px, ${-dy * radius * 0.6}px)`;
  };
  const end = () => {
    activeId = null;
    input.setJoystick(0, 0);
    knob.style.transform = '';
  };

  base.addEventListener('pointerdown', (e) => {
    activeId = e.pointerId;
    base.setPointerCapture(e.pointerId);
    update(e.clientX, e.clientY);
  });
  base.addEventListener('pointermove', (e) => {
    if (e.pointerId === activeId) update(e.clientX, e.clientY);
  });
  base.addEventListener('pointerup', end);
  base.addEventListener('pointercancel', end);
}
