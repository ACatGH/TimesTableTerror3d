// Tests for the renderer wrapper (issue #9). jsdom has no WebGL context, so
// the tests inject a fake renderer factory that records the calls the wrapper
// makes; the real THREE.WebGLRenderer path is exercised by the production
// build and the browser, not here.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createGameRenderer, MAX_PIXEL_RATIO } from '../../src/engine/renderer.js';

// A renderer stand-in that records what the wrapper does to it.
function fakeRenderer() {
  const calls = { pixelRatios: [], sizes: [], disposals: 0 };
  const renderer = {
    domElement: document.createElement('canvas'),
    setPixelRatio(ratio) {
      calls.pixelRatios.push(ratio);
    },
    setSize(width, height) {
      calls.sizes.push([width, height]);
    },
    dispose() {
      calls.disposals += 1;
    },
  };
  return { renderer, calls };
}

// jsdom's window dimensions are plain properties, so tests can override them
// and restore the originals afterwards.
const restorers = [];
function stubWindow({ width, height, devicePixelRatio }) {
  const originals = {};
  for (const key of ['innerWidth', 'innerHeight', 'devicePixelRatio']) {
    originals[key] = Object.getOwnPropertyDescriptor(window, key);
  }
  restorers.push(() => {
    for (const [key, descriptor] of Object.entries(originals)) {
      if (descriptor) Object.defineProperty(window, key, descriptor);
      else delete window[key];
    }
  });
  if (width !== undefined) {
    Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
  }
  if (height !== undefined) {
    Object.defineProperty(window, 'innerHeight', { value: height, configurable: true });
  }
  if (devicePixelRatio !== undefined) {
    Object.defineProperty(window, 'devicePixelRatio', {
      value: devicePixelRatio,
      configurable: true,
    });
  }
}

// Wrappers created by a test, so afterEach can dispose them even when the
// test itself does not (their resize listeners would otherwise outlive it).
const activeGames = [];

afterEach(() => {
  while (activeGames.length) activeGames.pop().dispose();
  while (restorers.length) restorers.pop()();
});

function setup(options = {}) {
  const container = document.createElement('div');
  const { renderer, calls } = fakeRenderer();
  const game = createGameRenderer({
    container,
    createRenderer: () => renderer,
    ...options,
  });
  activeGames.push(game);
  return { container, calls, ...game };
}

describe('createGameRenderer', () => {
  it('creates a scene and a perspective camera with the meadow defaults', () => {
    stubWindow({ width: 1024, height: 768 });
    const { scene, camera } = setup();
    expect(scene.isScene).toBe(true);
    expect(camera.isPerspectiveCamera).toBe(true);
    expect(camera.fov).toBe(60);
    expect(camera.near).toBe(0.1);
    expect(camera.far).toBe(200);
    expect(camera.aspect).toBeCloseTo(1024 / 768);
  });

  it('accepts camera overrides', () => {
    stubWindow({ width: 800, height: 600 });
    const { camera } = setup({ fov: 75, near: 0.5, far: 100 });
    expect(camera.fov).toBe(75);
    expect(camera.near).toBe(0.5);
    expect(camera.far).toBe(100);
  });

  it('appends the canvas to the container and sizes it to the window', () => {
    stubWindow({ width: 1024, height: 768 });
    const { container, calls, renderer } = setup();
    expect(container.contains(renderer.domElement)).toBe(true);
    expect(calls.sizes).toEqual([[1024, 768]]);
  });
});

describe('devicePixelRatio cap', () => {
  it('caps a high pixel ratio at 1.5', () => {
    stubWindow({ devicePixelRatio: 3 });
    const { calls } = setup();
    expect(calls.pixelRatios).toEqual([MAX_PIXEL_RATIO]);
    expect(MAX_PIXEL_RATIO).toBe(1.5);
  });

  it('passes pixel ratios at or below the cap through unchanged', () => {
    for (const dpr of [1, 1.5]) {
      stubWindow({ devicePixelRatio: dpr });
      const { calls } = setup();
      expect(calls.pixelRatios).toEqual([dpr]);
    }
  });
});

describe('window resize', () => {
  it('updates the camera aspect and renderer size on resize', () => {
    stubWindow({ width: 1024, height: 768 });
    const { camera, calls } = setup();
    const updateProjection = vi.spyOn(camera, 'updateProjectionMatrix');

    stubWindow({ width: 800, height: 600 });
    window.dispatchEvent(new Event('resize'));

    expect(calls.sizes).toEqual([
      [1024, 768],
      [800, 600],
    ]);
    expect(camera.aspect).toBeCloseTo(800 / 600);
    expect(updateProjection).toHaveBeenCalledTimes(1);
  });
});

describe('dispose', () => {
  it('releases the renderer and removes the canvas from the container', () => {
    stubWindow({ width: 640, height: 480 });
    const { container, calls, renderer, dispose } = setup();
    dispose();
    expect(calls.disposals).toBe(1);
    expect(renderer.domElement.parentElement).toBeNull();
    expect(container.contains(renderer.domElement)).toBe(false);
  });

  it('stops responding to resize events', () => {
    stubWindow({ width: 640, height: 480 });
    const { calls, dispose } = setup();
    dispose();

    stubWindow({ width: 320, height: 240 });
    window.dispatchEvent(new Event('resize'));

    expect(calls.sizes).toEqual([[640, 480]]);
  });
});