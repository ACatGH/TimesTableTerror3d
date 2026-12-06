// Seeded pseudo-random number generator, extracted from the inline RNG that
// used to live in src/world/level.js (issue #35, M4).
//
// The level layout and the question engine share this one source of
// randomness so both are reproducible in tests. The algorithm (Park–Miller
// Lehmer, "minimal standard") and the seed-7 behaviour are unchanged, so the
// meadow looks exactly the same as before the extraction.
//
// Pure module: no imports, no runtime dependencies.

const MAX = 2147483647; // 2^31 - 1, the Lehmer modulus

/**
 * Create a seeded RNG.
 *
 * @param {number} seed  a positive integer. Values <= 0 are nudged into range
 *   so the sequence never sticks at 0.
 * @returns {() => number}  a function returning the next float in [0, 1)
 */
export function createSeededRng(seed) {
  let state = seed % MAX;
  if (state <= 0) {
    state += MAX - 1; // keep the sequence away from 0 (and handle negatives)
  }
  return () => (state = (state * 16807) % MAX) / MAX;
}
