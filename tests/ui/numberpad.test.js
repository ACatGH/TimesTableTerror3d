// Tests for the number pad (Milestone 4, issue #36).
//
// Acceptance criteria proven here:
//   - Each digit button (0–9) calls onDigit with the correct digit.
//   - Backspace button calls onBackspace.
//   - Clear button calls onClear.
//   - Enter button calls onSubmit with the current entry as a number when
//     entry is non-empty; does nothing when entry is empty.
//   - Physical digit keys (Digit0–Digit9) call onDigit the same as buttons.
//   - Physical Backspace key calls onBackspace.
//   - Physical Enter key calls onSubmit (only when entry is non-empty).
//   - Physical Delete and KeyC keys call onClear.
//   - pointerdown (touch) on a button triggers the same callback as click.
//   - A single tap (pointerdown + click) fires the callback exactly once.
//   - Every button is at least 64px × 64px.
//   - destroy() removes the element from the DOM and is idempotent.

import { describe, it, expect, afterEach, vi } from 'vitest';
import { createNumberPad, MIN_BUTTON_SIZE, MIN_LABEL_FONT_SIZE } from '../../src/ui/numberpad.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeContainer() {
  const el = document.createElement('div');
  document.body.appendChild(el);
  return el;
}

/**
 * Create a number pad with all callbacks as vi.fn() spies.
 * Returns the pad plus the callback spies and container.
 */
function setup(overrides = {}) {
  const container = makeContainer();
  const onDigit = vi.fn();
  const onBackspace = vi.fn();
  const onClear = vi.fn();
  const onSubmit = vi.fn();

  const pad = createNumberPad({
    container,
    onDigit,
    onBackspace,
    onClear,
    onSubmit,
    ...overrides,
  });

  return { container, pad, onDigit, onBackspace, onClear, onSubmit };
}

/** Find a button by its text label. */
function findButton(pad, label) {
  const buttons = pad.element.querySelectorAll('button');
  for (const btn of buttons) {
    if (btn.textContent === label) return btn;
  }
  return null;
}

/** Fire a keyboard event on the document. */
function fireKey(code) {
  document.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
}

// ---------------------------------------------------------------------------
// Module shape
// ---------------------------------------------------------------------------

describe('module shape', () => {
  it('exports MIN_BUTTON_SIZE as a number >= 64', () => {
    expect(typeof MIN_BUTTON_SIZE).toBe('number');
    expect(MIN_BUTTON_SIZE).toBeGreaterThanOrEqual(64);
  });

  it('exports MIN_LABEL_FONT_SIZE as a number >= 24', () => {
    expect(typeof MIN_LABEL_FONT_SIZE).toBe('number');
    expect(MIN_LABEL_FONT_SIZE).toBeGreaterThanOrEqual(24);
  });

  it('throws TypeError when container is missing', () => {
    expect(() => createNumberPad({})).toThrow(TypeError);
  });
});

// ---------------------------------------------------------------------------
// DOM structure
// ---------------------------------------------------------------------------

describe('DOM structure', () => {
  let ctx;

  afterEach(() => {
    ctx?.pad?.destroy();
    document.body.innerHTML = '';
  });

  it('appends the element to the container', () => {
    ctx = setup();
    expect(ctx.container.contains(ctx.pad.element)).toBe(true);
  });

  it('contains buttons for digits 0–9', () => {
    ctx = setup();
    for (let d = 0; d <= 9; d++) {
      const btn = findButton(ctx.pad, String(d));
      expect(btn).not.toBeNull();
    }
  });

  it('contains a Backspace button', () => {
    ctx = setup();
    const btn = findButton(ctx.pad, '⌫');
    expect(btn).not.toBeNull();
  });

  it('contains a Clear button', () => {
    ctx = setup();
    const btn = findButton(ctx.pad, 'C');
    expect(btn).not.toBeNull();
  });

  it('contains an Enter button', () => {
    ctx = setup();
    const btn = findButton(ctx.pad, 'Enter');
    expect(btn).not.toBeNull();
  });

  it('every button is at least 64px × 64px', () => {
    ctx = setup();
    const buttons = ctx.pad.element.querySelectorAll('button');
    expect(buttons.length).toBeGreaterThan(0);
    for (const btn of buttons) {
      const minW = parseFloat(btn.style.minWidth);
      const minH = parseFloat(btn.style.minHeight);
      expect(minW).toBeGreaterThanOrEqual(MIN_BUTTON_SIZE);
      expect(minH).toBeGreaterThanOrEqual(MIN_BUTTON_SIZE);
    }
  });

  it('button font-size is at least 24px', () => {
    ctx = setup();
    const buttons = ctx.pad.element.querySelectorAll('button');
    for (const btn of buttons) {
      const fontSize = parseFloat(btn.style.fontSize);
      expect(fontSize).toBeGreaterThanOrEqual(MIN_LABEL_FONT_SIZE);
    }
  });
});

// ---------------------------------------------------------------------------
// Digit buttons
// ---------------------------------------------------------------------------

describe('digit buttons', () => {
  let ctx;

  afterEach(() => {
    ctx?.pad?.destroy();
    document.body.innerHTML = '';
  });

  it('clicking digit 5 calls onDigit(5)', () => {
    ctx = setup();
    const btn = findButton(ctx.pad, '5');
    btn.click();
    expect(ctx.onDigit).toHaveBeenCalledOnce();
    expect(ctx.onDigit).toHaveBeenCalledWith(5);
  });

  it('clicking digit 0 calls onDigit(0)', () => {
    ctx = setup();
    const btn = findButton(ctx.pad, '0');
    btn.click();
    expect(ctx.onDigit).toHaveBeenCalledOnce();
    expect(ctx.onDigit).toHaveBeenCalledWith(0);
  });

  it('clicking digit 9 calls onDigit(9)', () => {
    ctx = setup();
    const btn = findButton(ctx.pad, '9');
    btn.click();
    expect(ctx.onDigit).toHaveBeenCalledOnce();
    expect(ctx.onDigit).toHaveBeenCalledWith(9);
  });

  it('each digit 0–9 calls onDigit with the correct value', () => {
    ctx = setup();
    for (let d = 0; d <= 9; d++) {
      ctx.onDigit.mockClear();
      const btn = findButton(ctx.pad, String(d));
      btn.click();
      expect(ctx.onDigit).toHaveBeenCalledWith(d);
    }
  });
});

// ---------------------------------------------------------------------------
// Backspace button
// ---------------------------------------------------------------------------

describe('Backspace button', () => {
  let ctx;

  afterEach(() => {
    ctx?.pad?.destroy();
    document.body.innerHTML = '';
  });

  it('clicking Backspace calls onBackspace', () => {
    ctx = setup();
    const btn = findButton(ctx.pad, '⌫');
    btn.click();
    expect(ctx.onBackspace).toHaveBeenCalledOnce();
  });
});

// ---------------------------------------------------------------------------
// Clear button
// ---------------------------------------------------------------------------

describe('Clear button', () => {
  let ctx;

  afterEach(() => {
    ctx?.pad?.destroy();
    document.body.innerHTML = '';
  });

  it('clicking Clear calls onClear', () => {
    ctx = setup();
    const btn = findButton(ctx.pad, 'C');
    btn.click();
    expect(ctx.onClear).toHaveBeenCalledOnce();
  });
});

// ---------------------------------------------------------------------------
// Enter button
// ---------------------------------------------------------------------------

describe('Enter button', () => {
  let ctx;

  afterEach(() => {
    ctx?.pad?.destroy();
    document.body.innerHTML = '';
  });

  it('clicking Enter with a non-empty entry calls onSubmit with the parsed value', () => {
    ctx = setup();
    // Type some digits first
    findButton(ctx.pad, '4').click();
    findButton(ctx.pad, '2').click();
    // Now press Enter
    const enterBtn = findButton(ctx.pad, 'Enter');
    enterBtn.click();
    expect(ctx.onSubmit).toHaveBeenCalledOnce();
    expect(ctx.onSubmit).toHaveBeenCalledWith(42);
  });

  it('clicking Enter with an empty entry does nothing', () => {
    ctx = setup();
    const enterBtn = findButton(ctx.pad, 'Enter');
    enterBtn.click();
    expect(ctx.onSubmit).not.toHaveBeenCalled();
  });

  it('clicking Enter twice with the same digits submits the correct value', () => {
    ctx = setup();
    // First submission
    findButton(ctx.pad, '1').click();
    findButton(ctx.pad, 'Enter').click();
    expect(ctx.onSubmit).toHaveBeenCalledWith(1);
    // Second submission
    findButton(ctx.pad, '3').click();
    findButton(ctx.pad, 'Enter').click();
    expect(ctx.onSubmit).toHaveBeenCalledWith(3);
  });
});

// ---------------------------------------------------------------------------
// Physical keyboard input
// ---------------------------------------------------------------------------

describe('physical keyboard input', () => {
  let ctx;

  afterEach(() => {
    ctx?.pad?.destroy();
    document.body.innerHTML = '';
  });

  it('Digit5 key calls onDigit(5)', () => {
    ctx = setup();
    fireKey('Digit5');
    expect(ctx.onDigit).toHaveBeenCalledOnce();
    expect(ctx.onDigit).toHaveBeenCalledWith(5);
  });

  it('Digit0 key calls onDigit(0)', () => {
    ctx = setup();
    fireKey('Digit0');
    expect(ctx.onDigit).toHaveBeenCalledOnce();
    expect(ctx.onDigit).toHaveBeenCalledWith(0);
  });

  it('each Digit0–Digit9 key calls onDigit with the correct value', () => {
    ctx = setup();
    for (let d = 0; d <= 9; d++) {
      ctx.onDigit.mockClear();
      fireKey(`Digit${d}`);
      expect(ctx.onDigit).toHaveBeenCalledWith(d);
    }
  });

  it('Numpad0–Numpad9 keys call onDigit with the correct value', () => {
    ctx = setup();
    for (let d = 0; d <= 9; d++) {
      ctx.onDigit.mockClear();
      fireKey(`Numpad${d}`);
      expect(ctx.onDigit).toHaveBeenCalledWith(d);
    }
  });

  it('Backspace key calls onBackspace', () => {
    ctx = setup();
    fireKey('Backspace');
    expect(ctx.onBackspace).toHaveBeenCalledOnce();
  });

  it('Delete key calls onClear', () => {
    ctx = setup();
    fireKey('Delete');
    expect(ctx.onClear).toHaveBeenCalledOnce();
  });

  it('KeyC key calls onClear', () => {
    ctx = setup();
    fireKey('KeyC');
    expect(ctx.onClear).toHaveBeenCalledOnce();
  });

  it('Enter key calls onSubmit when entry is non-empty', () => {
    ctx = setup();
    fireKey('Digit7');
    fireKey('Enter');
    expect(ctx.onSubmit).toHaveBeenCalledOnce();
    expect(ctx.onSubmit).toHaveBeenCalledWith(7);
  });

  it('Enter key does nothing when entry is empty', () => {
    ctx = setup();
    fireKey('Enter');
    expect(ctx.onSubmit).not.toHaveBeenCalled();
  });

  it('keyboard digits build up the entry correctly for submit', () => {
    ctx = setup();
    fireKey('Digit1');
    fireKey('Digit2');
    fireKey('Digit3');
    fireKey('Enter');
    expect(ctx.onSubmit).toHaveBeenCalledWith(123);
  });
});

// ---------------------------------------------------------------------------
// Touch (pointerdown) events
// ---------------------------------------------------------------------------

describe('touch (pointerdown) events', () => {
  let ctx;

  afterEach(() => {
    ctx?.pad?.destroy();
    document.body.innerHTML = '';
  });

  it('pointerdown on a digit button calls onDigit', () => {
    ctx = setup();
    const btn = findButton(ctx.pad, '6');
    const event = new Event('pointerdown', { bubbles: true });
    btn.dispatchEvent(event);
    expect(ctx.onDigit).toHaveBeenCalledOnce();
    expect(ctx.onDigit).toHaveBeenCalledWith(6);
  });

  it('pointerdown on Backspace calls onBackspace', () => {
    ctx = setup();
    const btn = findButton(ctx.pad, '⌫');
    const event = new Event('pointerdown', { bubbles: true });
    btn.dispatchEvent(event);
    expect(ctx.onBackspace).toHaveBeenCalledOnce();
  });

  it('pointerdown on Clear calls onClear', () => {
    ctx = setup();
    const btn = findButton(ctx.pad, 'C');
    const event = new Event('pointerdown', { bubbles: true });
    btn.dispatchEvent(event);
    expect(ctx.onClear).toHaveBeenCalledOnce();
  });

  it('pointerdown on Enter calls onSubmit when entry is non-empty', () => {
    ctx = setup();
    // Type a digit first
    findButton(ctx.pad, '8').click();
    const enterBtn = findButton(ctx.pad, 'Enter');
    const event = new Event('pointerdown', { bubbles: true });
    enterBtn.dispatchEvent(event);
    expect(ctx.onSubmit).toHaveBeenCalledOnce();
    expect(ctx.onSubmit).toHaveBeenCalledWith(8);
  });

  it('pointerdown on Enter does nothing when entry is empty', () => {
    ctx = setup();
    const enterBtn = findButton(ctx.pad, 'Enter');
    const event = new Event('pointerdown', { bubbles: true });
    enterBtn.dispatchEvent(event);
    expect(ctx.onSubmit).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Double-fire de-duplication (pointerdown + click on same button)
// ---------------------------------------------------------------------------

describe('double-fire de-duplication', () => {
  let ctx;

  afterEach(() => {
    ctx?.pad?.destroy();
    document.body.innerHTML = '';
  });

  it('pointerdown followed by click on a digit button calls onDigit exactly once', () => {
    ctx = setup();
    const btn = findButton(ctx.pad, '5');
    // Simulate a real tap: pointerdown fires first, then click
    const pdEvent = new Event('pointerdown', { bubbles: true });
    btn.dispatchEvent(pdEvent);
    const clickEvent = new Event('click', { bubbles: true });
    // jsdom's Event doesn't have detail, but our handler checks e.detail === 0
    // We need to set detail to simulate a real click that follows pointerdown
    Object.defineProperty(clickEvent, 'detail', { value: 1 });
    btn.dispatchEvent(clickEvent);
    expect(ctx.onDigit).toHaveBeenCalledOnce();
    expect(ctx.onDigit).toHaveBeenCalledWith(5);
  });

  it('pointerdown followed by click on Backspace calls onBackspace exactly once', () => {
    ctx = setup();
    const btn = findButton(ctx.pad, '⌫');
    const pdEvent = new Event('pointerdown', { bubbles: true });
    btn.dispatchEvent(pdEvent);
    const clickEvent = new Event('click', { bubbles: true });
    Object.defineProperty(clickEvent, 'detail', { value: 1 });
    btn.dispatchEvent(clickEvent);
    expect(ctx.onBackspace).toHaveBeenCalledOnce();
  });

  it('pointerdown followed by click on Clear calls onClear exactly once', () => {
    ctx = setup();
    const btn = findButton(ctx.pad, 'C');
    const pdEvent = new Event('pointerdown', { bubbles: true });
    btn.dispatchEvent(pdEvent);
    const clickEvent = new Event('click', { bubbles: true });
    Object.defineProperty(clickEvent, 'detail', { value: 1 });
    btn.dispatchEvent(clickEvent);
    expect(ctx.onClear).toHaveBeenCalledOnce();
  });

  it('keyboard-activated click (detail 0) on a button calls the handler', () => {
    ctx = setup();
    const btn = findButton(ctx.pad, '3');
    // Simulate keyboard activation: click with detail === 0
    const clickEvent = new Event('click', { bubbles: true });
    Object.defineProperty(clickEvent, 'detail', { value: 0 });
    btn.dispatchEvent(clickEvent);
    expect(ctx.onDigit).toHaveBeenCalledOnce();
    expect(ctx.onDigit).toHaveBeenCalledWith(3);
  });
});

// ---------------------------------------------------------------------------
// destroy()
// ---------------------------------------------------------------------------

describe('destroy()', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('removes the element from the container', () => {
    const ctx = setup();
    expect(ctx.container.contains(ctx.pad.element)).toBe(true);
    ctx.pad.destroy();
    expect(ctx.container.contains(ctx.pad.element)).toBe(false);
  });

  it('is idempotent (calling it twice does not throw)', () => {
    const ctx = setup();
    ctx.pad.destroy();
    expect(() => ctx.pad.destroy()).not.toThrow();
  });

  it('keyboard input is ignored after destroy', () => {
    const ctx = setup();
    ctx.pad.destroy();
    fireKey('Digit5');
    expect(ctx.onDigit).not.toHaveBeenCalled();
  });

  it('button clicks are ignored after destroy', () => {
    const ctx = setup();
    const btn = findButton(ctx.pad, '5');
    ctx.pad.destroy();
    // The element is removed, but clicking should still be safe (no throw)
    // and should not call the callback
    btn.click();
    expect(ctx.onDigit).not.toHaveBeenCalled();
  });
});