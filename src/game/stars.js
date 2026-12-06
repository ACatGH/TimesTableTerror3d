// Star rating for the victory screen (Milestone 10, issue #56).
//
// Pure module: no DOM, no Three.js, no runtime dependencies.
//
// The star thresholds live in one frozen config value so they can be tuned
// without touching any other code. The `starsForMistakes` function is the
// single place that maps a mistake count to a star count.

/**
 * Star thresholds: the maximum mistake count that earns each star level.
 *
 * - mistakes ≤ THREE  → 3 stars  (0–1 mistakes)
 * - mistakes ≤ TWO    → 2 stars  (2–3 mistakes)
 * - otherwise          → 1 star   (4+ mistakes)
 *
 * Frozen so it cannot be accidentally mutated at runtime.
 *
 * @type {{ THREE: number, TWO: number }}
 */
export const STAR_THRESHOLDS = Object.freeze({
  THREE: 1, // max mistakes for 3 stars
  TWO: 3,   // max mistakes for 2 stars
});

/**
 * Convert a mistake count to a star count (1, 2 or 3).
 *
 * Uses the thresholds from STAR_THRESHOLDS:
 *   - 0 or 1 mistakes → 3 stars
 *   - 2 or 3 mistakes → 2 stars
 *   - 4 or more       → 1 star
 *
 * @param {number} mistakeCount  the number of wrong answers (non-negative integer)
 * @returns {1|2|3} the star count
 * @throws {Error} when mistakeCount is not a non-negative integer
 */
export function starsForMistakes(mistakeCount) {
  if (!Number.isInteger(mistakeCount) || mistakeCount < 0) {
    throw new Error(
      `starsForMistakes: mistakeCount must be a non-negative integer, got ${mistakeCount}`,
    );
  }
  if (mistakeCount <= STAR_THRESHOLDS.THREE) {
    return 3;
  }
  if (mistakeCount <= STAR_THRESHOLDS.TWO) {
    return 2;
  }
  return 1;
}