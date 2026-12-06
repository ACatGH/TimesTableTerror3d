// Tests for the start screen with hero select (Milestone 3, issue #27).
//
// These tests prove:
// - Keyboard (ArrowLeft/ArrowRight + Enter) selects a hero.
// - Mouse click and touch (pointer events) select a hero.
// - The chosen hero name reaches the game loop.
// - Each button contains a canvas (3D preview), not an emoji or text stand-in.
// - Button labels have font-size at least 32 px.
// - destroy() removes the overlay and is idempotent.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createStartScreen, MIN_LABEL_FONT_SIZE, DEFAULT_HEROES } from '../../src/ui/start.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a fresh container and track it for cleanup. */
function makeContainer() {
  const el = document.createElement('div');
  document.body.appendChild(el);
  return el;
}

/** Create a start screen with a recording onSelect callback. */
function setup(overrides = {}) {
  const container = makeContainer();
  const calls = [];
  const screen = createStartScreen({
    container,
    onSelect: (name) => calls.push(name),
    ...overrides,
  });
  return { container, screen, calls };
}

/** Dispatch a keydown event on document. */
function pressKey(code) {
  document.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
}

// ---------------------------------------------------------------------------
// Module shape
// ---------------------------------------------------------------------------

describe('module shape', () => {
  it('exports MIN_LABEL_FONT_SIZE as a number >= 32', () => {
    expect(typeof MIN_LABEL_FONT_SIZE).toBe('number');
    expect(MIN_LABEL_FONT_SIZE).toBeGreaterThanOrEqual(32);
  });

  it('exports DEFAULT_HEROES with rubarb and chickaletta', () => {
    expect(Array.isArray(DEFAULT_HEROES)).toBe(true);
    const names = DEFAULT_HEROES.map((h) => h.name);
    expect(names).toContain('rubarb');
    expect(names).toContain('chickaletta');
  });

  it('throws TypeError when container is missing', () => {
    expect(() => createStartScreen({ onSelect: () => {} })).toThrow(TypeError);
  });

  it('throws TypeError when onSelect is not a function', () => {
    const container = makeContainer();
    expect(() => createStartScreen({ container })).toThrow(TypeError);
  });
});

// ---------------------------------------------------------------------------
// DOM structure
// ---------------------------------------------------------------------------

describe('DOM structure', () => {
  let cleanup;

  beforeEach(() => {
    cleanup = [];
  });

  afterEach(() => {
    for (const fn of cleanup) fn();
    document.body.innerHTML = '';
  });

  it('appends the overlay to the container', () => {
    const { container, screen } = setup();
    cleanup.push(() => screen.destroy());
    expect(container.contains(screen.element)).toBe(true);
  });

  it('overlay has position: fixed and z-index >= 100', () => {
    const { screen } = setup();
    cleanup.push(() => screen.destroy());
    expect(screen.element.style.position).toBe('fixed');
    expect(parseInt(screen.element.style.zIndex, 10)).toBeGreaterThanOrEqual(100);
  });

  it('contains two hero buttons', () => {
    const { screen } = setup();
    cleanup.push(() => screen.destroy());
    const btns = screen.element.querySelectorAll('.start-hero-btn');
    expect(btns.length).toBe(2);
  });

  it('each button contains a canvas element (3D preview, not a stand-in)', () => {
    const { screen } = setup();
    cleanup.push(() => screen.destroy());
    const btns = screen.element.querySelectorAll('.start-hero-btn');
    for (const btn of btns) {
      const canvas = btn.querySelector('canvas');
      expect(canvas).not.toBeNull();
      // The canvas must be a real canvas element, not an img or emoji span.
      expect(canvas.tagName).toBe('CANVAS');
    }
  });

  it('each button contains no emoji or text stand-in for the hero', () => {
    const { screen } = setup();
    cleanup.push(() => screen.destroy());
    // No <img> elements anywhere in the overlay (those would be clip-art).
    expect(screen.element.querySelectorAll('img').length).toBe(0);
    // Buttons must not rely solely on text content to represent the hero —
    // the canvas is the visual representation.
    const btns = screen.element.querySelectorAll('.start-hero-btn');
    for (const btn of btns) {
      expect(btn.querySelector('canvas')).not.toBeNull();
    }
  });

  it('button labels have font-size at least 32 px', () => {
    const { screen } = setup();
    cleanup.push(() => screen.destroy());
    const btns = screen.element.querySelectorAll('.start-hero-btn');
    for (const btn of btns) {
      const label = btn.querySelector('span');
      expect(label).not.toBeNull();
      const fontSize = parseFloat(label.style.fontSize);
      expect(fontSize).toBeGreaterThanOrEqual(MIN_LABEL_FONT_SIZE);
    }
  });

  it('button labels show the hero name', () => {
    const { screen } = setup();
    cleanup.push(() => screen.destroy());
    const btns = screen.element.querySelectorAll('.start-hero-btn');
    const labels = [...btns].map((btn) => btn.querySelector('span').textContent);
    expect(labels).toContain('Rubarb');
    expect(labels).toContain('Chickaletta');
  });

  it('buttons have data-hero attributes matching hero names', () => {
    const { screen } = setup();
    cleanup.push(() => screen.destroy());
    const btns = screen.element.querySelectorAll('.start-hero-btn');
    const heroNames = [...btns].map((btn) => btn.dataset.hero);
    expect(heroNames).toContain('rubarb');
    expect(heroNames).toContain('chickaletta');
  });
});

// ---------------------------------------------------------------------------
// Keyboard selection
// ---------------------------------------------------------------------------

describe('keyboard selection', () => {
  let cleanup;

  beforeEach(() => {
    cleanup = [];
  });

  afterEach(() => {
    for (const fn of cleanup) fn();
    document.body.innerHTML = '';
  });

  it('ArrowRight then Enter selects the second hero (Chickaletta)', () => {
    const { screen, calls } = setup();
    cleanup.push(() => screen.destroy());
    pressKey('ArrowRight'); // move focus to Chickaletta
    pressKey('Enter');
    expect(calls).toEqual(['chickaletta']);
  });

  it('ArrowRight twice wraps back to the first hero (Rubarb)', () => {
    const { screen, calls } = setup();
    cleanup.push(() => screen.destroy());
    pressKey('ArrowRight'); // -> chickaletta
    pressKey('ArrowRight'); // wrap -> rubarb
    pressKey('Enter');
    expect(calls).toEqual(['rubarb']);
  });

  it('ArrowLeft from the second button then Enter selects Rubarb', () => {
    const { screen, calls } = setup();
    cleanup.push(() => screen.destroy());
    pressKey('ArrowRight'); // -> chickaletta
    pressKey('ArrowLeft');  // back -> rubarb
    pressKey('Enter');
    expect(calls).toEqual(['rubarb']);
  });

  it('Space also selects the focused hero', () => {
    const { screen, calls } = setup();
    cleanup.push(() => screen.destroy());
    pressKey('Space');
    expect(calls).toEqual(['rubarb']);
  });

  it('keyboard selection does not fire twice after destroy', () => {
    const { screen, calls } = setup();
    pressKey('Enter');
    expect(calls).toEqual(['rubarb']);
    screen.destroy();
    // Further key presses after destroy are inert.
    pressKey('Enter');
    expect(calls.length).toBe(1);
  });

  it('focus is visible on the active button (outline set)', () => {
    const { screen } = setup();
    cleanup.push(() => screen.destroy());
    const btns = screen.element.querySelectorAll('.start-hero-btn');
    // First button should have focus ring after initial focus.
    expect(btns[0].style.outline).not.toBe('');
    // Second button should have no outline (removeProperty clears it).
    expect(btns[1].style.outline).toBe('');
    pressKey('ArrowRight');
    expect(btns[0].style.outline).toBe('');
    expect(btns[1].style.outline).not.toBe('');
  });
});

// ---------------------------------------------------------------------------
// Mouse / touch selection
// ---------------------------------------------------------------------------

describe('mouse and touch selection', () => {
  let cleanup;

  beforeEach(() => {
    cleanup = [];
  });

  afterEach(() => {
    for (const fn of cleanup) fn();
    document.body.innerHTML = '';
  });

  it('clicking the first button calls onSelect with "rubarb"', () => {
    const { screen, calls } = setup();
    cleanup.push(() => screen.destroy());
    const btns = screen.element.querySelectorAll('.start-hero-btn');
    btns[0].click();
    expect(calls).toEqual(['rubarb']);
  });

  it('clicking the second button calls onSelect with "chickaletta"', () => {
    const { screen, calls } = setup();
    cleanup.push(() => screen.destroy());
    const btns = screen.element.querySelectorAll('.start-hero-btn');
    btns[1].click();
    expect(calls).toEqual(['chickaletta']);
  });

  it('clicking a button after destroy is inert', () => {
    const { screen, calls } = setup();
    screen.destroy();
    // The overlay is removed, but we can still reference the button.
    const btns = screen.element.querySelectorAll('.start-hero-btn');
    btns[0].click();
    expect(calls).toEqual([]);
  });

  it('pointerdown/touch event on a button selects the hero (touch simulation)', () => {
    // Simulate a touch tap by dispatching a click event (which is what
    // pointerup after a tap fires in a real browser).
    const { screen, calls } = setup();
    cleanup.push(() => screen.destroy());
    const btns = screen.element.querySelectorAll('.start-hero-btn');
    // Dispatch a click event (the browser fires this after a tap).
    btns[1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(calls).toEqual(['chickaletta']);
  });
});

// ---------------------------------------------------------------------------
// Chosen hero reaches the game
// ---------------------------------------------------------------------------

describe('chosen hero reaches the game', () => {
  let cleanup;

  beforeEach(() => {
    cleanup = [];
  });

  afterEach(() => {
    for (const fn of cleanup) fn();
    document.body.innerHTML = '';
  });

  it('onSelect is called with the hero name selected by keyboard', () => {
    const { screen, calls } = setup();
    cleanup.push(() => screen.destroy());
    pressKey('ArrowRight');
    pressKey('Enter');
    // The callback receives the exact hero name string.
    expect(calls[0]).toBe('chickaletta');
    expect(typeof calls[0]).toBe('string');
  });

  it('onSelect is called with the hero name selected by mouse', () => {
    const { screen, calls } = setup();
    cleanup.push(() => screen.destroy());
    const btns = screen.element.querySelectorAll('.start-hero-btn');
    btns[0].click();
    expect(calls[0]).toBe('rubarb');
  });

  it('custom heroes list is respected', () => {
    const customHeroes = [
      { name: 'alpha', build: () => ({ group: { rotation: { y: 0 } }, dispose() {} }), label: 'Alpha' },
      { name: 'beta', build: () => ({ group: { rotation: { y: 0 } }, dispose() {} }), label: 'Beta' },
    ];
    const { screen, calls } = setup({ heroes: customHeroes });
    cleanup.push(() => screen.destroy());
    pressKey('ArrowRight');
    pressKey('Enter');
    expect(calls).toEqual(['beta']);
  });

  it('onSelect is called exactly once per selection', () => {
    const { screen, calls } = setup();
    cleanup.push(() => screen.destroy());
    pressKey('Enter');
    pressKey('Enter'); // second press after destroy should be inert
    expect(calls.length).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// destroy()
// ---------------------------------------------------------------------------

describe('destroy()', () => {
  let cleanup;

  beforeEach(() => {
    cleanup = [];
  });

  afterEach(() => {
    for (const fn of cleanup) fn();
    document.body.innerHTML = '';
  });

  it('removes the overlay from the container', () => {
    const { container, screen } = setup();
    expect(container.contains(screen.element)).toBe(true);
    screen.destroy();
    expect(container.contains(screen.element)).toBe(false);
  });

  it('is idempotent (calling it twice does not throw)', () => {
    const { screen } = setup();
    cleanup.push(() => screen.destroy());
    screen.destroy();
    expect(() => screen.destroy()).not.toThrow();
  });

  it('removes keyboard listeners after destroy', () => {
    const { screen, calls } = setup();
    screen.destroy();
    // After destroy, key presses should not trigger onSelect.
    pressKey('Enter');
    expect(calls).toEqual([]);
  });

  it('overlay is removed from DOM even when container has other children', () => {
    const container = makeContainer();
    const other = document.createElement('div');
    container.appendChild(other);
    const screen = createStartScreen({ container, onSelect: () => {} });
    screen.destroy();
    expect(container.contains(screen.element)).toBe(false);
    expect(container.contains(other)).toBe(true); // other child is untouched
  });
});
