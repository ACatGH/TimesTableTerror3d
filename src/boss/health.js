// Boss health logic (Milestone 5, issues #40 and #42).
//
// Pure module: no imports, no DOM, no Three.js. The health controller is a
// simple mutable state object: it starts at maxHealth, each correct answer
// deals `chunk` damage, and health never goes below 0.
//
// When health first reaches 0, the optional `onDefeated` callback fires
// exactly once. Subsequent takeDamage calls do not re-fire it.
//
// The production seam `applyAnswerResult` maps the question engine's
// checkAnswer result to boss damage: a correct answer deals the configured
// chunk, a wrong answer does nothing. This is the function the game wiring
// calls from the answer flow's celebrate callback.

import { checkAnswer } from '../engine/questions.js';

/**
 * Create a boss health controller.
 *
 * @param {object} options
 * @param {number} options.maxHealth  the boss's starting health (positive integer)
 * @param {number} options.chunk      damage per correct answer (positive integer)
 * @param {() => void} [options.onDefeated]  called exactly once when health first reaches 0
 * @returns {{
 *   takeDamage: (amount?: number) => void,
 *   getHealth: () => number,
 *   getMaxHealth: () => number,
 *   getChunk: () => number,
 *   isDefeated: () => boolean,
 * }}
 */
export function createBossHealth({ maxHealth, chunk, onDefeated } = {}) {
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
  let defeatedFired = false;

  return {
    /**
     * Deal damage to the boss. Health never goes below 0 and never goes
     * above maxHealth. The amount must be a non-negative integer.
     *
     * When health first reaches 0, calls `onDefeated` exactly once.
     *
     * @param {number} [amount]  damage to deal (defaults to the configured chunk)
     * @throws {Error} when amount is not a non-negative integer
     */
    takeDamage(amount) {
      if (amount !== undefined) {
        if (!Number.isInteger(amount) || amount < 0) {
          throw new Error(
            `takeDamage: amount must be a non-negative integer, got ${amount}`,
          );
        }
      }
      const dmg = amount !== undefined ? amount : chunk;
      health = Math.max(0, health - dmg);

      // Fire onDefeated exactly once when health first reaches 0.
      if (health === 0 && !defeatedFired) {
        defeatedFired = true;
        if (typeof onDefeated === 'function') {
          onDefeated();
        }
      }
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

    /**
     * Reset the boss health to full. Called when the player restarts the boss
     * fight after losing all hearts. The fight restarts with the boss at full
     * health and the player at full hearts — progress is never lost.
     *
     * The defeat latch is re-armed here too (issue #67), so the defeat event
     * can fire again when the refought boss is beaten: exactly once per fight.
     */
    reset() {
      health = maxHealth;
      defeatedFired = false;
    },
  };
}

/**
 * Production seam: apply the result of an answer check to boss health.
 *
 * A correct answer deals the configured chunk of damage; a wrong answer does
 * nothing. This is the single place that maps checkAnswer's boolean result to
 * boss damage, so the game wiring and tests both go through the same code.
 *
 * @param {object} boss      the boss health controller from createBossHealth()
 * @param {object} question  the question that was asked
 * @param {unknown} value    the answer the player submitted
 * @returns {boolean} true if the answer was correct (and damage was applied)
 */
export function applyAnswerResult(boss, question, value) {
  const correct = checkAnswer(question, value);
  if (correct) {
    boss.takeDamage(boss.getChunk());
  }
  return correct;
}

/**
 * Production seam with hearts: apply the result of an answer check to boss
 * health and the hero's hearts.
 *
 * A correct answer deals the configured chunk of damage to the boss.
 * A wrong answer removes one heart from the hero and triggers the boss attack.
 * This is the primary seam for the game wiring (Milestone 5, issue #41).
 *
 * @param {object} boss      the boss health controller from createBossHealth()
 * @param {object} hearts    the hearts controller from createHearts()
 * @param {object} question  the question that was asked
 * @param {unknown} value    the answer the player submitted
 * @returns {{ correct: boolean, heartsLost: boolean }}
 *   correct — true if the answer was correct (and damage was applied)
 *   heartsLost — true if a heart was lost (wrong answer)
 */
export function applyAnswerResultWithHearts(boss, hearts, question, value) {
  const correct = checkAnswer(question, value);
  if (correct) {
    boss.takeDamage(boss.getChunk());
    return { correct: true, heartsLost: false };
  }
  hearts.loseHeart();
  return { correct: false, heartsLost: true };
}