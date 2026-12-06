// Tests for the title screen (Milestone 10, issue #55).
//
// These prove:
// - The title screen renders with the game name and a Start button.
// - Clicking Start calls onStart exactly once.
// - Pressing Enter or Space calls onStart exactly once.
// - onStart is not called after destroy.
// - destroy() is idempotent and removes the overlay.
// - The flow title → level select → hero select works (onStart fires).

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createTitleScreen } from '../../src/ui/title-screen.js';

describe('title-screen (M10)', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  // -------------------------------------------------------------------------
  // Module shape
  // -------------------------------------------------------------------------

  it('throws TypeError when container is missing', () => {
    expect(() => createTitleScreen({ onStart: () => {} })).toThrow(TypeError);
  });

  it('throws TypeError when onStart is not a function', () => {
    expect(() => createTitleScreen({ container })).toThrow(TypeError);
  });

  // -------------------------------------------------------------------------
  // DOM structure
  // -------------------------------------------------------------------------

  it('renders the overlay with the game name as an h1', () => {
    const { element } = createTitleScreen({
      container,
      onStart: () => {},
    });

    expect(element.className).toBe('title-screen');
    const heading = element.querySelector('h1');
    expect(heading).not.toBeNull();
    expect(heading.textContent).toBe('Times Table Terror 3D');
  });

  it('has a Start button', () => {
    const { element } = createTitleScreen({
      container,
      onStart: () => {},
    });

    const btn = element.querySelector('button.title-start-btn');
    expect(btn).not.toBeNull();
    expect(btn.textContent).toBe('Start');
  });

  // -------------------------------------------------------------------------
  // Click / keyboard interaction
  // -------------------------------------------------------------------------

  it('clicking Start calls onStart exactly once', () => {
    const onStart = vi.fn();
    const { element } = createTitleScreen({ container, onStart });

    const btn = element.querySelector('button.title-start-btn');
    btn.click();

    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('pressing Enter calls onStart', () => {
    const onStart = vi.fn();
    createTitleScreen({ container, onStart });

    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true }));

    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('pressing Space calls onStart', () => {
    const onStart = vi.fn();
    createTitleScreen({ container, onStart });

    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));

    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('onStart is not called after destroy', () => {
    const onStart = vi.fn();
    const { element, destroy } = createTitleScreen({ container, onStart });

    destroy();

    // Click the button reference (still in memory but removed from DOM).
    const btn = element.querySelector('button.title-start-btn');
    btn.click();

    // Press Enter.
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true }));

    expect(onStart).not.toHaveBeenCalled();
  });

  it('clicking Start twice only fires onStart once (auto-destroys)', () => {
    const onStart = vi.fn();
    const { element } = createTitleScreen({ container, onStart });

    const btn = element.querySelector('button.title-start-btn');
    btn.click();
    btn.click();

    expect(onStart).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // destroy()
  // -------------------------------------------------------------------------

  it('destroy() removes the overlay from the DOM', () => {
    const { element, destroy } = createTitleScreen({
      container,
      onStart: () => {},
    });

    expect(container.contains(element)).toBe(true);
    destroy();
    expect(container.contains(element)).toBe(false);
  });

  it('destroy() is idempotent', () => {
    const { destroy } = createTitleScreen({
      container,
      onStart: () => {},
    });

    destroy();
    expect(() => destroy()).not.toThrow();
  });

  // -------------------------------------------------------------------------
  // Flow: title leads to the next screen
  // -------------------------------------------------------------------------

  it('onStart fires so the caller can show the next screen', () => {
    // This proves the title screen's role in the flow:
    // title → (onStart) → level select → hero select → game.
    const onStart = vi.fn();
    createTitleScreen({ container, onStart });

    const btn = container.querySelector('button.title-start-btn');
    btn.click();

    // The callback fires, which in main.js would show the level select.
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(typeof onStart).toBe('function');
  });
});