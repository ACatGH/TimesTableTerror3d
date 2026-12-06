// Boss fight timer (Milestone 7, issue #48).
//
// Pure module: no DOM, no Three.js, no runtime dependencies.
//
// The timer is a gentle, optional countdown for boss fights in World 4 and
// later. It can be turned off at any time. When time runs out, the optional
// `onTimeUp` callback fires exactly once — but the fight does NOT end. The
// player can keep playing. This is the "time's up" hint from the vision:
// kind feedback, never a loss.
//
// The timer is driven by explicit `tick(dt)` calls (seconds elapsed since the
// last tick). The game loop calls it each frame; tests drive it manually.

/**
 * Create a boss fight timer.
 *
 * @param {object} options
 * @param {number} options.durationSeconds  total time in seconds (positive number)
 * @param {boolean} [options.enabled=true]  whether the timer is active
 * @param {() => void} [options.onTimeUp]   called exactly once when time reaches 0
 * @returns {{
 *   tick: (dt: number) => void,
 *   start: () => void,
 *   stop: () => void,
 *   reset: () => void,
 *   getRemaining: () => number,
 *   isRunning: () => boolean,
 *   isTimeUp: () => boolean,
 *   setEnabled: (enabled: boolean) => void,
 *   isEnabled: () => boolean,
 * }}
 */
export function createBossTimer({ durationSeconds, enabled = true, onTimeUp } = {}) {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    throw new Error(
      `createBossTimer: durationSeconds must be a positive number, got ${durationSeconds}`,
    );
  }

  let remaining = durationSeconds;
  let running = false;
  let timeUpFired = false;
  let isEnabled = enabled;

  return {
    /**
     * Advance the timer by `dt` seconds. Only ticks when the timer is enabled
     * and running. When time reaches 0, fires `onTimeUp` exactly once.
     *
     * @param {number} dt  seconds elapsed (must be a non-negative finite number)
     * @throws {Error} when dt is not a non-negative finite number
     */
    tick(dt) {
      if (!Number.isFinite(dt) || dt < 0) {
        throw new Error(`tick: dt must be a non-negative finite number, got ${dt}`);
      }
      if (!isEnabled || !running) return;

      remaining = Math.max(0, remaining - dt);

      // Fire onTimeUp exactly once when time first reaches 0.
      if (remaining === 0 && !timeUpFired) {
        timeUpFired = true;
        if (typeof onTimeUp === 'function') {
          onTimeUp();
        }
      }
    },

    /**
     * Start the timer. Only starts if the timer is enabled.
     * Calling start() on an already-running timer is a no-op.
     */
    start() {
      if (isEnabled) {
        running = true;
      }
    },

    /**
     * Pause the timer. The remaining time is preserved.
     * Calling stop() on an already-stopped timer is a no-op.
     */
    stop() {
      running = false;
    },

    /**
     * Reset the timer to full duration. Clears the time-up flag so the
     * onTimeUp callback can fire again if the timer is restarted.
     */
    reset() {
      remaining = durationSeconds;
      timeUpFired = false;
    },

    /**
     * Returns the remaining time in seconds.
     * @returns {number}
     */
    getRemaining() {
      return remaining;
    },

    /**
     * Returns true if the timer is currently running (and enabled).
     * @returns {boolean}
     */
    isRunning() {
      return running && isEnabled;
    },

    /**
     * Returns true if the timer has run out of time.
     * @returns {boolean}
     */
    isTimeUp() {
      return remaining === 0;
    },

    /**
     * Enable or disable the timer at runtime. This is the "turn off"
     * requirement: the player (or a future UI toggle) can disable the timer
     * at any point. Disabling does NOT reset the timer or clear the time-up
     * flag — it just stops it from ticking.
     *
     * @param {boolean} enabled
     */
    setEnabled(enabled) {
      isEnabled = Boolean(enabled);
      if (!isEnabled) {
        running = false;
      }
    },

    /**
     * Returns true if the timer is enabled.
     * @returns {boolean}
     */
    isEnabled() {
      return isEnabled;
    },
  };
}
