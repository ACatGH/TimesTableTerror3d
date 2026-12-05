// Fixed-timestep game loop (Milestone 1, issue #10).
//
// The simulation advances in whole fixed steps (update(step)) so movement and
// timing behave the same on slow and fast machines, while render() runs once
// per animation frame. Large frame gaps (for example after a tab switch) are
// clamped to maxGap so the simulation never jumps. pause() / resume() freeze
// and unfreeze updates without catching up on paused time.
//
// The clock (now) and the frame scheduler (schedule) are injectable so tests
// can drive time and frames manually; the defaults use performance.now() and
// requestAnimationFrame in the browser.

const DEFAULT_STEP = 1 / 60; // simulation step in seconds
const DEFAULT_MAX_GAP = 0.25; // largest frame gap we simulate, in seconds
const EPS = 1e-9; // guards floating-point drift when counting steps

/**
 * Create a fixed-timestep game loop.
 *
 * @param {object} options
 * @param {(dt: number) => void} [options.update] Simulation step; dt is always `step` seconds.
 * @param {() => void} [options.render] Drawing; called once per animation frame.
 * @param {number} [options.step] Fixed simulation step in seconds (default 1/60).
 * @param {number} [options.maxGap] Frame gaps are clamped to this many seconds (default 0.25).
 * @param {() => number} [options.now] Clock in milliseconds, like performance.now().
 * @param {(callback: () => void) => unknown} [options.schedule] Frame scheduler, like requestAnimationFrame.
 * @returns {{ start: () => void, stop: () => void, pause: () => void, resume: () => void, isPaused: () => boolean }}
 */
export function createGameLoop({
  update = () => {},
  render = () => {},
  step = DEFAULT_STEP,
  maxGap = DEFAULT_MAX_GAP,
  now = () => performance.now(),
  schedule = (callback) => requestAnimationFrame(callback),
} = {}) {
  if (!(step > 0)) throw new Error('step must be greater than 0');
  if (!(maxGap > 0)) throw new Error('maxGap must be greater than 0');

  let running = false;
  let paused = false;
  let accumulator = 0;
  let last = 0;
  let generation = 0; // bumped on start/stop so stale frames become no-ops

  function frame(epoch) {
    if (!running || epoch !== generation) return; // stopped, or restarted since scheduling
    const time = now();
    // Clamp the raw gap: negative (clock went backwards) or huge (tab switch)
    // gaps must not make the simulation jump.
    const gap = Math.max(0, Math.min((time - last) / 1000, maxGap));
    last = time;

    if (!paused) {
      accumulator += gap;
      // Count whole steps in one go instead of subtracting step by step:
      // repeated subtraction drifts in floating point (1 s at step 1/60 came
      // out as 59 steps). EPS absorbs rounding noise of at most a microsecond.
      const steps = Math.floor((accumulator + EPS) / step);
      for (let i = 0; i < steps; i++) update(step);
      accumulator = Math.max(0, accumulator - steps * step);
    }

    render();
    if (running) schedule(() => frame(generation));
  }

  return {
    /** Start the loop; a no-op when it is already running. */
    start() {
      if (running) return;
      running = true;
      paused = false;
      accumulator = 0;
      last = now();
      generation++;
      schedule(() => frame(generation));
    },
    /** Stop the loop completely. Idempotent. */
    stop() {
      running = false;
      generation++; // invalidate any frame that is already scheduled
    },
    /** Pause: rendering continues, but update() never runs and paused time is not simulated. */
    pause() {
      paused = true;
    },
    /** Resume: updates continue from now; time spent paused is not caught up. */
    resume() {
      paused = false;
      last = now(); // reset the baseline so no burst of catch-up updates fires
    },
    isPaused() {
      return paused;
    },
  };
}