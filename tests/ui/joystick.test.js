// Tests for the on-screen touch joystick (Milestone 2, issue #19).
//
// Pointer events are dispatched as plain Events carrying pointerId/clientX/
// clientY, because the handlers only read those properties and jsdom's
// PointerEvent support is partial (no setPointerCapture) — the module
// feature-guards capture for exactly this reason.
//
// jsdom reports a zero-sized bounding rect at (0, 0), so the joystick's
// centre is the origin and the fire() coordinates below are plain screen
// coordinates: clientX grows right, clientY grows down.
import { describe, it, expect } from 'vitest';
import { createJoystick, detectTouch } from '../../src/ui/joystick.js';
import { createInput } from '../../src/engine/input.js';

const MOVE_ACTIONS = ['moveForward', 'moveBack', 'moveLeft', 'moveRight'];

const fire = (el, type, { pointerId = 1, clientX = 0, clientY = 0 } = {}) => {
  const e = new Event(type, { bubbles: true });
  e.pointerId = pointerId;
  e.clientX = clientX;
  e.clientY = clientY;
  el.dispatchEvent(e);
};

// The movement actions currently held through the input map.
const held = (input) => MOVE_ACTIONS.filter((a) => input.isHeld(a));

const setup = (options = {}) => {
  const container = document.createElement('div');
  const input = createInput();
  const joystick = createJoystick({ container, input, hasTouch: true, ...options });
  return { container, input, joystick };
};

describe('visibility', () => {
  it('appends nothing and stays invisible without touch', () => {
    const container = document.createElement('div');
    const input = createInput();
    const joystick = createJoystick({ container, input, hasTouch: false });
    expect(joystick.isVisible()).toBe(false);
    expect(joystick.element).toBeNull();
    expect(container.children.length).toBe(0);
    joystick.destroy(); // a no-op on the invisible handle
    input.dispose();
  });

  it('builds a >= 120px bottom-left joystick with a knob on touch devices', () => {
    const { container, input, joystick } = setup();
    expect(joystick.isVisible()).toBe(true);
    const base = joystick.element;
    expect(container.contains(base)).toBe(true);
    expect(base.style.position).toBe('fixed');
    expect(base.style.left).toBe('24px');
    expect(base.style.bottom).toBe('24px');
    expect(parseFloat(base.style.width)).toBeGreaterThanOrEqual(120);
    expect(parseFloat(base.style.height)).toBeGreaterThanOrEqual(120);
    expect(base.querySelector('.joystick-knob')).not.toBeNull();
    joystick.destroy();
    input.dispose();
  });

  it('never builds a base smaller than the 120px minimum', () => {
    const { input, joystick } = setup({ radius: 10 }); // clamped up to the minimum
    expect(parseFloat(joystick.element.style.width)).toBeGreaterThanOrEqual(120);
    joystick.destroy();
    input.dispose();
  });

  it('auto-detects touch from the window when hasTouch is omitted', () => {
    const container = document.createElement('div');
    const input = createInput();
    const joystick = createJoystick({ container, input });
    // jsdom defines ontouchstart, so auto-detection says "touch device" here;
    // on a keyboard-only browser it stays invisible (covered above).
    expect(joystick.isVisible()).toBe(true);
    expect(detectTouch()).toBe(true);
    joystick.destroy();
    input.dispose();
  });

  it('requires a container and an input map', () => {
    expect(() => createJoystick({})).toThrow(TypeError);
  });
});

describe('direction mapping', () => {
  // Each row: name, pointer position (screen coords), actions held while down.
  const DIRECTIONS = [
    ['right', 60, 0, ['moveRight']],
    ['up-right', 60, -60, ['moveForward', 'moveRight']],
    ['forward', 0, -60, ['moveForward']],
    ['up-left', -60, -60, ['moveForward', 'moveLeft']],
    ['left', -60, 0, ['moveLeft']],
    ['down-left', -60, 60, ['moveBack', 'moveLeft']],
    ['back', 0, 60, ['moveBack']],
    ['down-right', 60, 60, ['moveBack', 'moveRight']],
  ];

  for (const [name, x, y, actions] of DIRECTIONS) {
    it(`holds exactly ${actions.join(' + ')} while pushed ${name}`, () => {
      const { input, joystick } = setup();
      fire(joystick.element, 'pointerdown', { clientX: x, clientY: y });
      expect(held(input)).toEqual(actions);
      fire(joystick.element, 'pointerup', { clientX: x, clientY: y });
      expect(held(input)).toEqual([]);
      joystick.destroy();
      input.dispose();
    });
  }

  it('holds nothing inside the deadzone and acts again outside it', () => {
    const { input, joystick } = setup();
    fire(joystick.element, 'pointerdown', { clientX: 10, clientY: 0 }); // deadzone
    expect(held(input)).toEqual([]);
    fire(joystick.element, 'pointermove', { clientX: 60, clientY: 0 }); // out of it
    expect(held(input)).toEqual(['moveRight']);
    fire(joystick.element, 'pointermove', { clientX: 5, clientY: 5 }); // back in
    expect(held(input)).toEqual([]);
    joystick.destroy();
    input.dispose();
  });

  it('releases the old direction when the knob changes direction', () => {
    const { input, joystick } = setup();
    fire(joystick.element, 'pointerdown', { clientX: 60, clientY: 0 });
    expect(held(input)).toEqual(['moveRight']);
    fire(joystick.element, 'pointermove', { clientX: 0, clientY: -60 }); // straight up
    expect(held(input)).toEqual(['moveForward']);
    joystick.destroy();
    input.dispose();
  });

  it('reads a diagonal as { x: ±1, y: ±1 }', () => {
    const { input, joystick } = setup();
    fire(joystick.element, 'pointerdown', { clientX: 60, clientY: -60 });
    expect(input.read()).toEqual({ x: 1, y: 1 });
    fire(joystick.element, 'pointerup');
    fire(joystick.element, 'pointerdown', { clientX: -60, clientY: 60 });
    expect(input.read()).toEqual({ x: -1, y: -1 });
    joystick.destroy();
    input.dispose();
  });

  it('releases every held action on pointercancel', () => {
    const { input, joystick } = setup();
    fire(joystick.element, 'pointerdown', { clientX: 60, clientY: -60 });
    fire(joystick.element, 'pointercancel', { clientX: 60, clientY: -60 });
    expect(held(input)).toEqual([]);
    joystick.destroy();
    input.dispose();
  });

  it('ignores a second finger while one is already steering', () => {
    const { input, joystick } = setup();
    fire(joystick.element, 'pointerdown', { pointerId: 1, clientX: 60, clientY: 0 });
    fire(joystick.element, 'pointerdown', { pointerId: 2, clientX: -60, clientY: 0 });
    expect(held(input)).toEqual(['moveRight']); // still the first finger's direction
    fire(joystick.element, 'pointermove', { pointerId: 2, clientX: 0, clientY: -60 });
    expect(held(input)).toEqual(['moveRight']); // the second finger is ignored
    fire(joystick.element, 'pointerup', { pointerId: 1 });
    expect(held(input)).toEqual([]);
    joystick.destroy();
    input.dispose();
  });

  it('composes with the keyboard: W plus the joystick reads up-right', () => {
    const { input, joystick } = setup();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    expect(input.read()).toEqual({ x: 0, y: 1 });
    fire(joystick.element, 'pointerdown', { clientX: 60, clientY: 0 }); // right
    expect(input.read()).toEqual({ x: 1, y: 1 });
    fire(joystick.element, 'pointerup');
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    joystick.destroy();
    input.dispose();
  });
});

describe('destroy()', () => {
  it('releases held actions, removes the element and is idempotent', () => {
    const { container, input, joystick } = setup();
    const base = joystick.element;
    fire(base, 'pointerdown', { clientX: 60, clientY: -60 });
    joystick.destroy();
    expect(held(input)).toEqual([]); // nothing left stuck held
    expect(container.contains(base)).toBe(false);
    expect(joystick.isVisible()).toBe(false);
    joystick.destroy(); // second call is a no-op
    // Pointer events after destroy are inert.
    fire(base, 'pointerdown', { clientX: 60, clientY: -60 });
    expect(held(input)).toEqual([]);
    input.dispose();
  });
});
