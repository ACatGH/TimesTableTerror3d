// Headless smoke test (Milestone 1, issue #12): the whole engine — renderer,
// fixed-timestep game loop and input — starts, runs a few frames and disposes
// without errors. jsdom has no WebGL, so the renderer factory is injected as a
// fake (the same approach as renderer.test.js); the real Three.js renderer is
// exercised by the production build and the browser, not here.
//
// window.fetch is stubbed with a throwing spy for the whole test: the engine
// must make no network calls at all. Vitest fails the run on unhandled errors,
// and the test also listens for window errors and unhandled rejections, so a
// green run proves there were no uncaught errors.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createGameRenderer } from '../../src/engine/renderer.js';
import { createGameLoop } from '../../src/engine/loop.js';
import { createInput } from '../../src/engine/input.js';

// A renderer stand-in: records the calls the engine wrapper and the loop make.
function fakeRenderer() {
  return {
    domElement: document.createElement('canvas'),
    render: vi.fn(),
    setPixelRatio: vi.fn(),
    setSize: vi.fn(),
    dispose: vi.fn(),
  };
}

// Clock whose time only moves when the test says so (ms), and a frame
// scheduler that only runs frames when the test pumps them, so the smoke test
// needs no real time or requestAnimationFrame.
function createFakeClock(startMs = 0) {
  let time = startMs;
  return {
    now: () => time,
    advance(ms) {
      time += ms;
    },
  };
}

function createFramePump() {
  const pending = [];
  return {
    schedule: (callback) => pending.push(callback),
    /** Run every scheduled frame exactly once, in order. */
    pump() {
      const frames = pending.splice(0);
      for (const callback of frames) callback();
    },
  };
}

describe('engine smoke test', () => {
  let fetchSpy;
  let uncaught;

  // Record anything that escapes as an uncaught error or rejection.
  const onError = (event) => {
    uncaught.push(event.type);
    if (event.type === 'unhandledrejection') event.preventDefault();
  };

  beforeEach(() => {
    // Block the network: any fetch() call throws and is recorded.
    fetchSpy = vi.fn(() => {
      throw new Error('network call blocked in the engine smoke test');
    });
    vi.stubGlobal('fetch', fetchSpy);

    uncaught = [];
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onError);
  });

  afterEach(() => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onError);
    vi.unstubAllGlobals();
  });

  it('creates the renderer, loop and input, runs frames, and disposes cleanly', async () => {
    // 1. Renderer (with the fake factory jsdom needs).
    const container = document.createElement('div');
    const renderer = fakeRenderer();
    const {
      scene,
      camera,
      dispose: disposeRenderer,
    } = createGameRenderer({
      container,
      createRenderer: () => renderer,
    });
    expect(container.contains(renderer.domElement)).toBe(true);

    // 2. Input: keyboard events drive named actions.
    const input = createInput();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    expect(input.isHeld('moveForward')).toBe(true);

    // 3. Loop: fixed steps advance the hero, each frame renders and ends the
    //    input frame, exactly like src/main.js wires them together.
    const clock = createFakeClock();
    const pump = createFramePump();
    const update = vi.fn();
    const loop = createGameLoop({
      update,
      render() {
        renderer.render(scene, camera);
        input.endFrame();
      },
      now: clock.now,
      schedule: pump.schedule,
    });

    // 4. Run a few frames: 3 frames of 100 ms are 6 fixed steps of 1/60 s.
    loop.start();
    for (let i = 0; i < 3; i++) {
      clock.advance(100);
      pump.pump();
    }
    expect(update).toHaveBeenCalledTimes(18);
    expect(update.mock.calls[0][0]).toBeCloseTo(1 / 60); // every dt is one step
    expect(renderer.render).toHaveBeenCalledTimes(3);
    expect(input.read()).toEqual({ x: 0, y: 1 }); // the held W key still moves

    // 5. Dispose everything without errors.
    loop.stop();
    input.dispose();
    disposeRenderer();
    expect(renderer.dispose).toHaveBeenCalledTimes(1);
    expect(container.contains(renderer.domElement)).toBe(false);
    expect(input.isHeld('moveForward')).toBe(false); // listeners are gone

    // 6. Nothing escaped: no uncaught errors, and no network calls at all.
    expect(uncaught).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
