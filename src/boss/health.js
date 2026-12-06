// Boss health logic (Milestone 5, issue #40).
//
// Pure module: no imports, no DOM, no Three.js. The health controller is a
// simple mutable state object: it starts at maxHealth, each correct answer
// deals `chunk` damage, and health never goes below 0.
//
// The question engine's checkAnswer result drives damage externally — this
// module only manages the health value itself. Callers decide when to call
// takeDamage() based on whether the answer was correct or wrong.

/**
 * Create a boss health controller.
 *
 * @param {object} options
 * @param {number} options.maxHealth  the boss's starting health (positive integer)
 * @param {number} options.chunk      damage per correct answer (positive integer)
 * @returns {{
 *   takeDamage: (amount?: number) => void,
 *   getHealth: () => number,
 *   getMaxHealth: () => number,
 *   getChunk: () => number,
 *   isDefeated: () => boolean,
 * }}
 */
export function createBossHealth({ maxHealth, chunk } = {}) {
  if (!Number.isInteger(maxHealth) || maxHealth <= 0) {
    throw new Error(
      `createBossHealth: maxHealth must be a positive integer, got ${maxHealth}`,
    );
  }
  if (!Number.isInteger(chunk) || chunk <= 0) {
    throw new Error(
      `createBossHealth: chunk must be a positive integer, got ${chunk}`,
    );
  }

  let health = maxHealth;

  return {
    /**
     * Deal damage to the boss. Health never goes below 0.
     *
     * @param {number} [amount]  damage to deal (defaults to the configured chunk)
     */
    takeDamage(amount) {
      const dmg = amount !== undefined ? amount : chunk;
      health = Math.max(0, health - dmg);
    },

    /** @returns {number} the current health */
    getHealth() {
      return health;
    },

    /** @returns {number} the maximum health */
    getMaxHealth() {
      return maxHealth;
    },

    /** @returns {number} the configured damage chunk */
    getChunk() {
      return chunk;
    },

    /** @returns {boolean} true when health has reached 0 */
    isDefeated() {
      return health === 0;
    },
  };
}