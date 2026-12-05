// Fixed-timestep game loop tests (Milestone 1, issue #10).
// A fake clock and a manual frame pump drive the loop, so no real time or
// requestAnimationFrame is involved.
import { describe, it, expect, vi } from 'vitest';
import { createGameLoop } from '../../src/engine/loop.js';

/** Clock whose time only moves when the test says so. Units: milliseconds. */
function createFakeClock(startMs = 0) {
  let time = startMs;
  return {
    now: () => time,
    advance(ms) {
      time += ms;
    },
  };
}

/** Frame scheduler that only runs frames when the test pumps them. */
function createFramePump() {
  const pending = [];
  return {
    schedule: (callback) => pending.push(callback),
    /** Run every scheduled frame exactly once, in order. */
    pump() {
      const frames = pending.splice(0);
      for (const callback of frames) callback();
    },
    get pending() {
      return pending.length;
    },
  };
}

function createTestLoop(options = {}) {
  const clock = createFakeClock();
  const pump = createFramePump();
  const update = vi.fn();
  const render = vi.fn();
  const loop = createGameLoop({
    update,
    render,
    now: clock.now,
    schedule: pump.schedule,
    ...options,
  });
  return { loop, clock, pump, update, render };
}

describe('createGameLoop fixed step', () => {
  // maxGap is raised well above the test gaps so the clamp does not interfere;
  // clamping has its own describe block below.
  it('runs exactly elapsed/step updates for a given elapsed time', () => {
    const { loop, clock, pump, update, render } = createTestLoop({ maxGap: 2 });
    loop.start();
    pump.pump(); // first frame at t=0: no time has passed yet
    expect(update).toHaveBeenCalledTimes(0);

    clock.advance(1000); // exactly 1 s at the default step of 1/60 s
    pump.pump();
    expect(update).toHaveBeenCalledTimes(60);
    expect(render).toHaveBeenCalledTimes(2); // one render per frame, not per step
  });

  it('passes the fixed step as dt to every update', () => {
    const { loop, clock, pump, update } = createTestLoop({ maxGap: 2 });
    loop.start();
    clock.advance(500);
    pump.pump();
    expect(update).toHaveBeenCalledTimes(30);
    for (const call of update.mock.calls) {
      expect(call[0]).toBeCloseTo(1 / 60, 10);
    }
  });

  it('carries fractional time over to later frames', () => {
    const { loop, clock, pump, update } = createTestLoop({ step: 0.1 });
    loop.start();
    pump.pump(); // t=0

    clock.advance(250); // 2.5 steps -> 2 updates, 0.05 s carried over
    pump.pump();
    expect(update).toHaveBeenCalledTimes(2);

    clock.advance(40); // carried 0.05 + 0.04 = 0.09 < 0.1 -> no update
    pump.pump();
    expect(update).toHaveBeenCalledTimes(2);

    clock.advance(20); // carried 0.09 + 0.02 = 0.11 -> 1 update
    pump.pump();
    expect(update).toHaveBeenCalledTimes(3);
  });
});

describe('createGameLoop gap clamping', () => {
  it('clamps a huge frame gap to maxGap instead of catching up', () => {
    const { loop, clock, pump, update, render } = createTestLoop();
    loop.start();
    pump.pump(); // t=0

    clock.advance(10_000); // 10 s gap, as after a long tab switch
    pump.pump();
    // maxGap defaults to 0.25 s -> at most ceil(0.25 / (1/60)) = 15 steps.
    expect(update).toHaveBeenCalledTimes(15);
    expect(render).toHaveBeenCalledTimes(2);
  });

  it('does not clamp a gap below maxGap', () => {
    const { loop, clock, pump, update } = createTestLoop();
    loop.start();
    pump.pump(); // t=0

    clock.advance(100); // 0.1 s < 0.25 s maxGap -> exactly 6 steps
    pump.pump();
    expect(update).toHaveBeenCalledTimes(6);
  });

  it('honours a custom maxGap', () => {
    const { loop, clock, pump, update } = createTestLoop({ maxGap: 0.1 });
    loop.start();
    pump.pump(); // t=0

    clock.advance(10_000);
    pump.pump();
    expect(update).toHaveBeenCalledTimes(6); // ceil(0.1 / (1/60))
  });
});

describe('createGameLoop pause and resume', () => {
  it('runs no updates while paused', () => {
    const { loop, clock, pump, update, render } = createTestLoop();
    loop.start();
    pump.pump(); // t=0

    clock.advance(100);
    pump.pump();
    expect(update).toHaveBeenCalledTimes(6);

    loop.pause();
    expect(loop.isPaused()).toBe(true);

    clock.advance(5_000); // five seconds of paused time
    pump.pump();
    pump.pump();
    expect(update).toHaveBeenCalledTimes(6); // unchanged
    expect(render).toHaveBeenCalledTimes(4); // rendering continues while paused
  });

  it('does not catch up on time spent paused after resume', () => {
    const { loop, clock, pump, update } = createTestLoop({ maxGap: 2 });
    loop.start();
    pump.pump(); // t=0

    loop.pause();
    clock.advance(5_000);
    pump.pump();
    loop.resume();
    expect(loop.isPaused()).toBe(false);

    pump.pump(); // first resumed frame: no burst of catch-up updates
    expect(update).toHaveBeenCalledTimes(0);

    clock.advance(1_000);
    pump.pump();
    expect(update).toHaveBeenCalledTimes(60); // normal stepping resumes
  });

  it('does not catch up even if no frames were pumped while paused', () => {
    const { loop, clock, pump, update } = createTestLoop();
    loop.start();
    pump.pump(); // t=0

    loop.pause();
    clock.advance(30_000); // no frames pumped at all
    loop.resume();
    pump.pump();
    expect(update).toHaveBeenCalledTimes(0);
  });

  it('resume() when not paused is harmless', () => {
    const { loop, clock, pump, update } = createTestLoop();
    loop.start();
    pump.pump(); // t=0

    loop.resume();
    clock.advance(100);
    pump.pump();
    expect(update).toHaveBeenCalledTimes(6);
  });
});

describe('createGameLoop start and stop', () => {
  it('stop() prevents further updates and renders', () => {
    const { loop, clock, pump, update, render } = createTestLoop();
    loop.start();
    pump.pump(); // t=0

    loop.stop();
    clock.advance(1_000);
    pump.pump(); // a frame scheduled before stop() still fires, but does nothing
    expect(update).toHaveBeenCalledTimes(0);
    expect(render).toHaveBeenCalledTimes(1);
    expect(pump.pending).toBe(0); // no new frame was scheduled
  });

  it('stop() is idempotent and start() restarts the loop', () => {
    const { loop, clock, pump, update } = createTestLoop();
    loop.start();
    loop.stop();
    loop.stop(); // no error
    loop.start();
    pump.pump(); // t=0
    clock.advance(100);
    pump.pump();
    expect(update).toHaveBeenCalledTimes(6);
  });

  it('start() while already running does not double the loop', () => {
    const { loop, clock, pump, update } = createTestLoop();
    loop.start();
    loop.start(); // no-op
    pump.pump(); // t=0
    clock.advance(100);
    pump.pump();
    expect(update).toHaveBeenCalledTimes(6); // not 12
  });

  it('rejects a non-positive step or maxGap', () => {
    expect(() => createGameLoop({ step: 0 })).toThrow();
    expect(() => createGameLoop({ maxGap: 0 })).toThrow();
    expect(() => createGameLoop({ maxGap: -1 })).toThrow();
  });
});