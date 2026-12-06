// Named-action input (Milestone 1, issue #11).
//
// Game code asks for actions ("moveForward", "confirm"), never for raw keys,
// so the keyboard and the on-screen joystick (and later the number pad) can
// all drive the same actions. Per frame the game asks isHeld(action) and
// wasPressed(action); endFrame() resets the pressed flags once per animation
// frame. bind() remaps an action to different keys and dispose() removes the
// keyboard listeners again.
//
// setHeld(action, held) lets a virtual control (the on-screen joystick,
// src/ui/joystick.js) hold an action without a keyboard event; virtual holds
// behave exactly like held keys for isHeld(), wasPressed() and read().
//
// The movement axis read() returns is derived from the held movement actions
// plus the joystick axis, exactly as before, so hero movement keeps working.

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
 *   setHeld: (action: string, held: boolean) => void,
 *   bind: (action: string, codes: string[]) => void,
 *   endFrame: () => void,
 *   dispose: () => void,
 * }}
 */
export function createInput({ target = window, bindings = DEFAULT_BINDINGS } = {}) {
  // action -> key codes, copied so bind() never mutates the caller's object
  const map = new Map(Object.entries(bindings).map(([action, codes]) => [action, [...codes]]));
  const heldCodes = new Set(); // key codes currently down
  const virtualHeld = new Set(); // actions held by virtual controls (joystick)
  const pressed = new Set(); // actions pressed since the last endFrame()
  const joy = { x: 0, y: 0 };
  let disposed = false;

  const isActionHeld = (action) =>
    virtualHeld.has(action) || (map.get(action) ?? []).some((code) => heldCodes.has(code));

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
        const held =
          virtualHeld.has(action) || (codes && codes.some((code) => heldCodes.has(code)));
        if (held) {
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
    /** Hold or release an action from a virtual control (e.g. the joystick). */
    setHeld(action, held) {
      if (disposed) return;
      if (held) {
        // A press is the transition from not-held to held, same as a keydown;
        // a virtual hold on an already-held action does not re-trigger it.
        if (!isActionHeld(action)) pressed.add(action);
        virtualHeld.add(action);
      } else {
        virtualHeld.delete(action);
      }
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
      virtualHeld.clear();
      pressed.clear();
    },
  };
}
