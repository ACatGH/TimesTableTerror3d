// Tests for the retry screen UI (Milestone 5, issue #41).
//
// Acceptance criteria proven here:
//   - show() makes the overlay visible
//   - hide() makes the overlay invisible
//   - onRetry callback is called when "Try Again" is pressed
//   - message font size ≥ 48px
//   - button size ≥ 64px
//   - destroy() removes the element and cleans up

import { describe, it, expect, afterEach, vi } from 'vitest';
import { createRetryScreen, MIN_MESSAGE_FONT_SIZE, MIN_BUTTON_SIZE } from '../../src/ui/retry.js';

function makeContainer() {
  const el = document.createElement('div');
  document.body.appendChild(el);
  return el;
}

describe('module shape', () => {
  it('exports MIN_MESSAGE_FONT_SIZE as a number >= 48', () => {
    expect(typeof MIN_MESSAGE_FONT_SIZE).toBe('number');
    expect(MIN_MESSAGE_FONT_SIZE).toBeGreaterThanOrEqual(48);
  });

  it('exports MIN_BUTTON_SIZE as a number >= 64', () => {
    expect(typeof MIN_BUTTON_SIZE).toBe('number');
    expect(MIN_BUTTON_SIZE).toBeGreaterThanOrEqual(64);
  });

  it('throws TypeError when container is missing', () => {
    expect(() => createRetryScreen({})).toThrow(TypeError);
  });
});

describe('DOM structure', () => {
  let ctx;

  afterEach(() => {
    ctx?.retry?.destroy();
    document.body.innerHTML = '';
  });

  it('appends the element to the container', () => {
    const container = makeContainer();
    const retry = createRetryScreen({ container });
    expect(container.contains(retry.element)).toBe(true);
    ctx = { retry };
  });

  it('contains a .retry-message div', () => {
    const container = makeContainer();
    const retry = createRetryScreen({ container });
    const msg = retry.element.querySelector('.retry-message');
    expect(msg).not.toBeNull();
    expect(msg.textContent).toBe('You can try again!');
    ctx = { retry };
  });

  it('contains a .retry-button button', () => {
    const container = makeContainer();
    const retry = createRetryScreen({ container });
    const btn = retry.element.querySelector('.retry-button');
    expect(btn).not.toBeNull();
    expect(btn.textContent).toBe('Try Again');
    ctx = { retry };
  });

  it('message font-size is at least 48 px', () => {
    const container = makeContainer();
    const retry = createRetryScreen({ container });
    const msg = retry.element.querySelector('.retry-message');
    const fontSize = parseFloat(msg.style.fontSize);
    expect(fontSize).toBeGreaterThanOrEqual(MIN_MESSAGE_FONT_SIZE);
    ctx = { retry };
  });

  it('button min-size is at least 64 px', () => {
    const container = makeContainer();
    const retry = createRetryScreen({ container });
    const btn = retry.element.querySelector('.retry-button');
    const minWidth = parseInt(btn.style.minWidth, 10);
    expect(minWidth).toBeGreaterThanOrEqual(MIN_BUTTON_SIZE);
    ctx = { retry };
  });

  it('is hidden by default (display: none)', () => {
    const container = makeContainer();
    const retry = createRetryScreen({ container });
    expect(retry.element.style.display).toBe('none');
    ctx = { retry };
  });
});

describe('show / hide', () => {
  let ctx;

  afterEach(() => {
    ctx?.retry?.destroy();
    document.body.innerHTML = '';
  });

  it('show() makes the overlay visible', () => {
    const container = makeContainer();
    const retry = createRetryScreen({ container });
    retry.show();
    expect(retry.element.style.display).toBe('flex');
    ctx = { retry };
  });

  it('hide() makes the overlay invisible', () => {
    const container = makeContainer();
    const retry = createRetryScreen({ container });
    retry.show();
    retry.hide();
    expect(retry.element.style.display).toBe('none');
    ctx = { retry };
  });

  it('show() and hide() are idempotent', () => {
    const container = makeContainer();
    const retry = createRetryScreen({ container });
    retry.show();
    retry.show();
    expect(retry.element.style.display).toBe('flex');
    retry.hide();
    retry.hide();
    expect(retry.element.style.display).toBe('none');
    ctx = { retry };
  });
});

describe('onRetry callback', () => {
  let ctx;

  afterEach(() => {
    ctx?.retry?.destroy();
    document.body.innerHTML = '';
  });

  it('calls onRetry when the button is clicked', () => {
    const container = makeContainer();
    const onRetry = vi.fn();
    const retry = createRetryScreen({ container, onRetry });
    const btn = retry.element.querySelector('.retry-button');

    // Simulate a keyboard-activated click (detail === 0)
    btn.dispatchEvent(new MouseEvent('click', { detail: 0 }));
    expect(onRetry).toHaveBeenCalledOnce();
    ctx = { retry };
  });

  it('does not call onRetry when the button is clicked with detail > 0 (pointerdown path)', () => {
    const container = makeContainer();
    const onRetry = vi.fn();
    const retry = createRetryScreen({ container, onRetry });
    const btn = retry.element.querySelector('.retry-button');

    // Simulate a pointerdown (which sets suppressClick)
    btn.dispatchEvent(new PointerEvent('pointerdown', { detail: 1 }));
    // Then a click with detail > 0 should be suppressed
    btn.dispatchEvent(new MouseEvent('click', { detail: 1 }));
    expect(onRetry).toHaveBeenCalledOnce(); // only from pointerdown
    ctx = { retry };
  });

  it('works without an onRetry callback (no throw)', () => {
    const container = makeContainer();
    const retry = createRetryScreen({ container });
    const btn = retry.element.querySelector('.retry-button');
    expect(() => {
      btn.dispatchEvent(new MouseEvent('click', { detail: 0 }));
    }).not.toThrow();
    ctx = { retry };
  });
});

describe('destroy()', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('removes the element from the container', () => {
    const container = makeContainer();
    const retry = createRetryScreen({ container });
    expect(container.contains(retry.element)).toBe(true);
    retry.destroy();
    expect(container.contains(retry.element)).toBe(false);
  });

  it('is idempotent (calling it twice does not throw)', () => {
    const container = makeContainer();
    const retry = createRetryScreen({ container });
    retry.destroy();
    expect(() => retry.destroy()).not.toThrow();
  });

  it('show() and hide() are no-ops after destroy', () => {
    const container = makeContainer();
    const retry = createRetryScreen({ container });
    retry.destroy();
    expect(() => retry.show()).not.toThrow();
    expect(() => retry.hide()).not.toThrow();
  });
});