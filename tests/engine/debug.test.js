// Tests for the debug frame-time counter and URL flag (issue #57).
//
// createFrameCounter is a pure DOM module with no Three.js dependency, so
// tests can run it in jsdom with an injected clock and a fresh container.
import { describe, it, expect, afterEach } from 'vitest';
import { createFrameCounter, isDebugEnabled } from '../../src/engine/debug.js';

// Track containers so afterEach can clean up even when a test forgets.
const activeContainers = [];

afterEach(() => {
  while (activeContainers.length) {
    const c = activeContainers.pop();
    // Remove any leftover overlay elements.
    while (c.firstChild) c.removeChild(c.firstChild);
  }
});

/**
 * Create a fresh container and a frame counter with an injected clock.
 *
 * @param {object} [options]
 * @param {number[]} [options.times]  sequence of clock values (ms) for now()
 * @param {() => number} [options.getDrawCalls]
 * @returns {{ counter, container, clock: { times: number[] } }}
 */
function setup({ times = [], getDrawCalls = () => 0 } = {}) {
  const container = document.createElement('div');
  activeContainers.push(container);

  let index = 0;
  const now = () => {
    const value = times.length > 0 ? times[index] : 0;
    index++;
    return value;
  };

  const counter = createFrameCounter({ now, container, getDrawCalls });
  return { counter, container };
}

describe('isDebugEnabled', () => {
  it('returns true when ?debug=true is present', () => {
    expect(isDebugEnabled('?debug=true')).toBe(true);
    expect(isDebugEnabled('?hero=rubarb&debug=true')).toBe(true);
  });

  it('returns false when ?debug is absent', () => {
    expect(isDebugEnabled('')).toBe(false);
    expect(isDebugEnabled('?hero=rubarb')).toBe(false);
  });

  it('returns false when ?debug has any other value', () => {
    expect(isDebugEnabled('?debug=false')).toBe(false);
    expect(isDebugEnabled('?debug=1')).toBe(false);
    expect(isDebugEnabled('?debug=')).toBe(false);
  });
});

describe('createFrameCounter', () => {
  it('adds a fixed-position overlay to the container', () => {
    const { counter, container } = setup({ times: [0, 16.67] });
    const el = counter.getElement();
    expect(el).toBeDefined();
    expect(container.contains(el)).toBe(true);
    expect(el.style.position).toBe('fixed');
    expect(el.style.top).toBe('8px');
    expect(el.style.left).toBe('8px');
  });

  it('reports zero FPS and frame time before any tick', () => {
    const { counter } = setup({ times: [0] });
    expect(counter.getFps()).toBe(0);
    expect(counter.getFrameTime()).toBe(0);
  });

  it('computes FPS and frame time from injected clock values', () => {
    // Two frames of 16.67 ms each → 60 FPS, 16.67 ms frame time.
    const { counter } = setup({ times: [0, 16.67, 33.34] });
    counter.tick();
    counter.tick();

    expect(counter.getFrameTime()).toBeCloseTo(16.67, 1);
    expect(counter.getFps()).toBeCloseTo(60, 0);
  });

  it('updates the DOM labels after each tick', () => {
    const { counter } = setup({ times: [0, 10, 20] });
    const el = counter.getElement();
    // The overlay contains three child divs: FPS, frame time, draw calls.
    expect(el.children).toHaveLength(3);

    counter.tick();
    // After one tick the labels should have text content.
    expect(el.children[0].textContent).toMatch(/^FPS:/);
    expect(el.children[1].textContent).toMatch(/^Frame:/);
    expect(el.children[2].textContent).toMatch(/^Draws:/);
  });

  it('reads draw calls from the injected getDrawCalls callback', () => {
    let calls = 0;
    const { counter } = setup({ times: [0, 16.67], getDrawCalls: () => calls });
    const el = counter.getElement();

    calls = 42;
    counter.tick();
    expect(el.children[2].textContent).toBe('Draws: 42');

    calls = 7;
    counter.tick();
    expect(el.children[2].textContent).toBe('Draws: 7');
  });

  it('uses a ring buffer so old samples are overwritten after 60 ticks', () => {
    // Build 70 frames of 10 ms each. The ring buffer only keeps the last 60,
    // so the average should still be 10 ms.
    const times = [];
    for (let i = 0; i <= 70; i++) times.push(i * 10);
    const { counter } = setup({ times });
    for (let i = 0; i < 70; i++) counter.tick();

    // After 70 ticks the buffer has wrapped; average is still 10 ms.
    expect(counter.getFrameTime()).toBeCloseTo(10, 1);
    expect(counter.getFps()).toBeCloseTo(100, 0);
  });

  it('destroy() removes the overlay from the container', () => {
    const { counter, container } = setup({ times: [0] });
    expect(container.contains(counter.getElement())).toBe(true);
    counter.destroy();
    expect(container.contains(counter.getElement())).toBe(false);
    expect(counter.getElement().parentElement).toBeNull();
  });
});