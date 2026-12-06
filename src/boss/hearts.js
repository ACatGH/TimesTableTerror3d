// Hearts state for the hero (Milestone 5, issue #41).
//
// Pure module: no imports, no DOM, no Three.js. The hearts controller is a
// simple mutable state object: it starts at maxHearts, each wrong answer
// removes one heart, and hearts never go below 0.
//
// isGameOver() is a soft flag (hearts === 0), NOT a terminal game-over state.
// When hearts reach 0 the boss fight restarts with hearts refilled — progress
// is never lost. This is the kind-retry principle from the vision.

/**
 * Create a hearts controller.
 *
 * @param {object} [options]
 * @param {number} [options.maxHearts=3]  the hero's starting hearts (positive integer)
 * @returns {{
 *   loseHeart: () => number,
 *   getHearts: () => number,
 *   getMaxHearts: () => number,
 *   isGameOver: () => boolean,
 *   refill: () => void,
 * }}
 */
export function createHearts({ maxHearts = 3 } = {}) {
  if (!Number.isInteger(maxHearts) || maxHearts <= 0) {
    throw new Error(
      `createHearts: maxHearts must be a positive integer, got ${maxHearts}`,
    );
  }

  let hearts = maxHearts;

  return {
    /**
     * Remove one heart. Hearts never go below 0.
     *
     * @returns {number} the new heart count
     */
    loseHeart() {
      hearts = Math.max(0, hearts - 1);
      return hearts;
    },

    /** @returns {number} the current heart count */
    getHearts() {
      return hearts;
    },

    /** @returns {number} the maximum heart count */
    getMaxHearts() {
      return maxHearts;
    },

    /**
     * Returns true when hearts have reached 0. This is a soft flag used to
     * show the retry screen — it does NOT end the game. When hearts reach 0
     * the boss fight restarts with hearts refilled.
     *
     * @returns {boolean} true when hearts === 0
     */
    isGameOver() {
      return hearts === 0;
    },

    /**
     * Refill hearts to the maximum. Called when the player restarts the boss
     * fight after losing all hearts. No progress is lost.
     */
    refill() {
      hearts = maxHearts;
    },
  };
}