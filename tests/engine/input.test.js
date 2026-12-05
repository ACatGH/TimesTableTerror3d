// Sample tests for the engine input module (M0 milestone).
// The keyboard half of createInput() is driven with real KeyboardEvents in the
// jsdom environment. attachJoystick() is not covered: jsdom has no
// setPointerCapture, so pointer capture cannot be exercised here.
import { describe, it, expect } from 'vitest';
import { createInput } from '../../src/engine/input.js';

describe('createInput keyboard', () => {
  it('reads no movement when no key is held', () => {
    const input = createInput();
    expect(input.read()).toEqual({ x: 0, y: 0 });
  });

  it('maps W and ArrowUp to forward', () => {
    const input = createInput();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    expect(input.read()).toEqual({ x: 0, y: 1 });
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    expect(input.read()).toEqual({ x: 0, y: 0 });

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowUp' }));
    expect(input.read()).toEqual({ x: 0, y: 1 });
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowUp' }));
  });

  it('maps A and ArrowLeft to left', () => {
    const input = createInput();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA' }));
    expect(input.read()).toEqual({ x: -1, y: 0 });
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyA' }));

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowLeft' }));
    expect(input.read()).toEqual({ x: -1, y: 0 });
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowLeft' }));
  });

  it('maps S and ArrowDown to backward', () => {
    const input = createInput();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS' }));
    expect(input.read()).toEqual({ x: 0, y: -1 });
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyS' }));

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowDown' }));
    expect(input.read()).toEqual({ x: 0, y: -1 });
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowDown' }));
  });

  it('maps D and ArrowRight to right', () => {
    const input = createInput();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD' }));
    expect(input.read()).toEqual({ x: 1, y: 0 });
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD' }));

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight' }));
    expect(input.read()).toEqual({ x: 1, y: 0 });
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowRight' }));
  });

  it('cancels out opposite keys (W + S)', () => {
    const input = createInput();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS' }));
    expect(input.read()).toEqual({ x: 0, y: 0 });
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyS' }));
    expect(input.read()).toEqual({ x: 0, y: 1 });
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
  });

  it('ignores unbound keys', () => {
    const input = createInput();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    expect(input.read()).toEqual({ x: 0, y: 0 });
  });

  it('clears held keys on blur', () => {
    const input = createInput();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    expect(input.read()).toEqual({ x: 0, y: 1 });
    window.dispatchEvent(new Event('blur'));
    expect(input.read()).toEqual({ x: 0, y: 0 });
  });
});

describe('createInput joystick', () => {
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
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    expect(input.read()).toEqual({ x: 0.5, y: 1 });
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    input.setJoystick(0, 0);
  });
});
