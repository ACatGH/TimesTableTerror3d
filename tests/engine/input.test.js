// Tests for the input action map (Milestone 1, issue #11).
//
// The keyboard half of createInput() is driven with real KeyboardEvents in
// the jsdom environment. setHeld() (virtual holds from the on-screen
// joystick, issue #19) is covered below; the joystick UI itself lives in
// tests/ui/joystick.test.js.
import { describe, it, expect } from 'vitest';
import { createInput, DEFAULT_BINDINGS } from '../../src/engine/input.js';

// Every mapped key and the action it triggers by default.
const MAPPED_KEYS = [
  ['KeyW', 'moveForward'],
  ['ArrowUp', 'moveForward'],
  ['KeyS', 'moveBack'],
  ['ArrowDown', 'moveBack'],
  ['KeyA', 'moveLeft'],
  ['ArrowLeft', 'moveLeft'],
  ['KeyD', 'moveRight'],
  ['ArrowRight', 'moveRight'],
  ['Enter', 'confirm'],
  ['Space', 'confirm'],
];

const down = (code, init = {}) =>
  window.dispatchEvent(new KeyboardEvent('keydown', { code, ...init }));
const up = (code) => window.dispatchEvent(new KeyboardEvent('keyup', { code }));

describe('default bindings', () => {
  it('exports the documented default bindings', () => {
    expect(DEFAULT_BINDINGS).toEqual({
      moveForward: ['KeyW', 'ArrowUp'],
      moveBack: ['KeyS', 'ArrowDown'],
      moveLeft: ['KeyA', 'ArrowLeft'],
      moveRight: ['KeyD', 'ArrowRight'],
      confirm: ['Enter', 'Space'],
    });
  });

  it('accepts custom bindings', () => {
    const input = createInput({ bindings: { moveForward: ['KeyI'] } });
    down('KeyI');
    expect(input.isHeld('moveForward')).toBe(true);
    up('KeyI');
    down('KeyW'); // the default W binding is gone
    expect(input.isHeld('moveForward')).toBe(false);
    up('KeyW');
  });
});

describe('held and pressed per mapped key', () => {
  for (const [code, action] of MAPPED_KEYS) {
    it(`${code} holds and presses ${action}, then releases`, () => {
      const input = createInput();
      expect(input.isHeld(action)).toBe(false);
      expect(input.wasPressed(action)).toBe(false);

      down(code);
      expect(input.isHeld(action)).toBe(true);
      expect(input.wasPressed(action)).toBe(true);

      // A frame passes while the key is still down: pressed resets, held stays.
      input.endFrame();
      expect(input.wasPressed(action)).toBe(false);
      expect(input.isHeld(action)).toBe(true);

      up(code);
      expect(input.isHeld(action)).toBe(false);
      expect(input.wasPressed(action)).toBe(false);
    });
  }

  it('presses an action once even when two of its keys go down', () => {
    const input = createInput();
    down('KeyW');
    input.endFrame();
    down('ArrowUp'); // moveForward is already held: no second press
    expect(input.wasPressed('moveForward')).toBe(false);
    expect(input.isHeld('moveForward')).toBe(true);
    up('ArrowUp');
    up('KeyW');
  });

  it('does not re-trigger pressed on auto-repeat keydowns', () => {
    const input = createInput();
    down('KeyW');
    input.endFrame();
    down('KeyW', { repeat: true }); // browser auto-repeat while held
    expect(input.wasPressed('moveForward')).toBe(false);
    up('KeyW');
    down('KeyW'); // a real new press after release triggers again
    expect(input.wasPressed('moveForward')).toBe(true);
    up('KeyW');
  });

  it('endFrame clears every pressed action at once', () => {
    const input = createInput();
    down('KeyW');
    down('Enter');
    input.endFrame();
    expect(input.wasPressed('moveForward')).toBe(false);
    expect(input.wasPressed('confirm')).toBe(false);
    expect(input.isHeld('moveForward')).toBe(true);
    expect(input.isHeld('confirm')).toBe(true);
    up('KeyW');
    up('Enter');
  });

  it('returns false for unknown actions', () => {
    const input = createInput();
    expect(input.isHeld('nope')).toBe(false);
    expect(input.wasPressed('nope')).toBe(false);
  });

  it('swallows the default only for movement keys, not for confirm', () => {
    const input = createInput();
    const move = new KeyboardEvent('keydown', { code: 'KeyW', cancelable: true });
    window.dispatchEvent(move);
    expect(move.defaultPrevented).toBe(true);
    const confirm = new KeyboardEvent('keydown', { code: 'Enter', cancelable: true });
    window.dispatchEvent(confirm);
    expect(confirm.defaultPrevented).toBe(false); // buttons must still activate
    up('KeyW');
    up('Enter');
    input.dispose(); // do not leak listeners into later tests
  });
});

describe('remapping with bind()', () => {
  it('bind() changes which key triggers an action', () => {
    const input = createInput();
    input.bind('moveForward', ['KeyK']);

    down('KeyW'); // the old key no longer triggers the action
    expect(input.isHeld('moveForward')).toBe(false);
    expect(input.wasPressed('moveForward')).toBe(false);
    up('KeyW');

    down('KeyK'); // the new key does
    expect(input.isHeld('moveForward')).toBe(true);
    expect(input.wasPressed('moveForward')).toBe(true);
    expect(input.read()).toEqual({ x: 0, y: 1 }); // and still moves the hero
    up('KeyK');
  });

  it('bind() accepts any action name, not just the defaults', () => {
    const input = createInput();
    input.bind('answer', ['Digit7']);
    down('Digit7');
    expect(input.isHeld('answer')).toBe(true);
    expect(input.wasPressed('answer')).toBe(true);
    expect(input.read()).toEqual({ x: 0, y: 0 }); // not a movement action
    up('Digit7');
  });

  it('bind() does not mutate the bindings object it was created with', () => {
    const bindings = { moveForward: ['KeyW', 'ArrowUp'] };
    const input = createInput({ bindings });
    input.bind('moveForward', ['KeyK']);
    expect(bindings.moveForward).toEqual(['KeyW', 'ArrowUp']);
    down('KeyK');
    expect(input.isHeld('moveForward')).toBe(true);
    up('KeyK');
  });

  it('bind() rejects a non-array of codes', () => {
    const input = createInput();
    expect(() => input.bind('moveForward', 'KeyK')).toThrow(TypeError);
  });
});

describe('dispose()', () => {
  // A real EventTarget that counts listener registrations and removals.
  class CountingTarget extends EventTarget {
    added = 0;
    removed = 0;
    addEventListener(...args) {
      this.added++;
      super.addEventListener(...args);
    }
    removeEventListener(...args) {
      this.removed++;
      super.removeEventListener(...args);
    }
  }

  it('removes every keyboard listener it added', () => {
    const target = new CountingTarget();
    const input = createInput({ target });
    expect(target.added).toBe(3); // keydown, keyup, blur
    input.dispose();
    expect(target.removed).toBe(3);
  });

  it('is idempotent', () => {
    const target = new CountingTarget();
    const input = createInput({ target });
    input.dispose();
    input.dispose();
    expect(target.removed).toBe(3); // not 6
  });

  it('ignores keyboard events dispatched after dispose', () => {
    const target = new CountingTarget();
    const input = createInput({ target });
    target.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    expect(input.isHeld('moveForward')).toBe(true);

    input.dispose();
    target.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS' }));
    target.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }));
    expect(input.isHeld('moveBack')).toBe(false);
    expect(input.isHeld('confirm')).toBe(false);
    expect(input.wasPressed('moveBack')).toBe(false);
    expect(input.wasPressed('confirm')).toBe(false);
    expect(input.read()).toEqual({ x: 0, y: 0 });
  });

  it('clears held and pressed state on dispose', () => {
    const input = createInput();
    down('KeyW');
    input.dispose();
    expect(input.isHeld('moveForward')).toBe(false);
    expect(input.wasPressed('moveForward')).toBe(false);
    expect(input.read()).toEqual({ x: 0, y: 0 });
  });
});

describe('movement axis read()', () => {
  it('reads no movement when no key is held', () => {
    const input = createInput();
    expect(input.read()).toEqual({ x: 0, y: 0 });
  });

  it('maps W and ArrowUp to forward', () => {
    const input = createInput();
    down('KeyW');
    expect(input.read()).toEqual({ x: 0, y: 1 });
    up('KeyW');
    expect(input.read()).toEqual({ x: 0, y: 0 });

    down('ArrowUp');
    expect(input.read()).toEqual({ x: 0, y: 1 });
    up('ArrowUp');
  });

  it('maps A and ArrowLeft to left', () => {
    const input = createInput();
    down('KeyA');
    expect(input.read()).toEqual({ x: -1, y: 0 });
    up('KeyA');

    down('ArrowLeft');
    expect(input.read()).toEqual({ x: -1, y: 0 });
    up('ArrowLeft');
  });

  it('maps S and ArrowDown to backward', () => {
    const input = createInput();
    down('KeyS');
    expect(input.read()).toEqual({ x: 0, y: -1 });
    up('KeyS');

    down('ArrowDown');
    expect(input.read()).toEqual({ x: 0, y: -1 });
    up('ArrowDown');
  });

  it('maps D and ArrowRight to right', () => {
    const input = createInput();
    down('KeyD');
    expect(input.read()).toEqual({ x: 1, y: 0 });
    up('KeyD');

    down('ArrowRight');
    expect(input.read()).toEqual({ x: 1, y: 0 });
    up('ArrowRight');
  });

  it('cancels out opposite keys (W + S)', () => {
    const input = createInput();
    down('KeyW');
    down('KeyS');
    expect(input.read()).toEqual({ x: 0, y: 0 });
    up('KeyS');
    expect(input.read()).toEqual({ x: 0, y: 1 });
    up('KeyW');
  });

  it('ignores unbound keys', () => {
    const input = createInput();
    down('KeyQ');
    expect(input.read()).toEqual({ x: 0, y: 0 });
    up('KeyQ');
  });

  it('clears held keys on blur', () => {
    const input = createInput();
    down('KeyW');
    expect(input.read()).toEqual({ x: 0, y: 1 });
    window.dispatchEvent(new Event('blur'));
    expect(input.read()).toEqual({ x: 0, y: 0 });
  });

  it('does not let confirm keys move the hero', () => {
    const input = createInput();
    down('Enter');
    down('Space');
    expect(input.read()).toEqual({ x: 0, y: 0 });
    expect(input.isHeld('confirm')).toBe(true);
    up('Enter');
    up('Space');
  });
});

describe('joystick', () => {
  it('adds joystick movement and clamps to one', () => {
    const input = createInput();
    input.setJoystick(2, 0);
    expect(input.read()).toEqual({ x: 1, y: 0 });
    input.setJoystick(0, 0);
    expect(input.read()).toEqual({ x: 0, y: 0 });
  });

  it('combines keyboard and joystick', () => {
    const input = createInput();
    input.setJoystick(0.5, 0);
    down('KeyW');
    expect(input.read()).toEqual({ x: 0.5, y: 1 });
    up('KeyW');
    input.setJoystick(0, 0);
  });
});

describe('setHeld (virtual holds from the joystick)', () => {
  it('holds and presses an action without a keyboard event', () => {
    const input = createInput();
    input.setHeld('moveForward', true);
    expect(input.isHeld('moveForward')).toBe(true);
    expect(input.wasPressed('moveForward')).toBe(true);
    expect(input.read()).toEqual({ x: 0, y: 1 });

    // A frame passes while still held: pressed resets, held stays.
    input.endFrame();
    expect(input.wasPressed('moveForward')).toBe(false);
    expect(input.isHeld('moveForward')).toBe(true);

    input.setHeld('moveForward', false);
    expect(input.isHeld('moveForward')).toBe(false);
    expect(input.read()).toEqual({ x: 0, y: 0 });
  });

  it('a second hold of an already-held action does not re-press it', () => {
    const input = createInput();
    input.setHeld('moveForward', true);
    input.endFrame();
    input.setHeld('moveForward', true); // held again while still held
    expect(input.wasPressed('moveForward')).toBe(false);
    input.setHeld('moveForward', false);
  });

  it('a key press does not re-trigger an action a virtual control holds', () => {
    const input = createInput();
    input.setHeld('moveForward', true);
    input.endFrame();
    down('KeyW'); // moveForward is already held: no second press
    expect(input.wasPressed('moveForward')).toBe(false);
    expect(input.isHeld('moveForward')).toBe(true);
    up('KeyW');
    // Releasing the key leaves the virtual hold in place.
    expect(input.isHeld('moveForward')).toBe(true);
    input.setHeld('moveForward', false);
    expect(input.isHeld('moveForward')).toBe(false);
  });

  it('a key release does not drop a virtual hold', () => {
    const input = createInput();
    down('KeyW');
    input.setHeld('moveForward', true);
    up('KeyW');
    expect(input.isHeld('moveForward')).toBe(true); // the virtual hold remains
    input.setHeld('moveForward', false);
    expect(input.isHeld('moveForward')).toBe(false);
  });

  it('composes with held keys in read()', () => {
    const input = createInput();
    input.setHeld('moveForward', true);
    down('KeyD');
    expect(input.read()).toEqual({ x: 1, y: 1 }); // diagonal, like W + D
    up('KeyD');
    input.setHeld('moveForward', false);
  });

  it('holds non-movement actions too', () => {
    const input = createInput();
    input.setHeld('confirm', true);
    expect(input.isHeld('confirm')).toBe(true);
    expect(input.wasPressed('confirm')).toBe(true);
    expect(input.read()).toEqual({ x: 0, y: 0 }); // confirm does not move
    input.setHeld('confirm', false);
    expect(input.isHeld('confirm')).toBe(false);
  });

  it('is cleared by dispose and ignored afterwards', () => {
    const input = createInput();
    input.setHeld('moveForward', true);
    input.dispose();
    expect(input.isHeld('moveForward')).toBe(false);
    input.setHeld('moveForward', true); // after dispose: ignored
    expect(input.isHeld('moveForward')).toBe(false);
  });
});
