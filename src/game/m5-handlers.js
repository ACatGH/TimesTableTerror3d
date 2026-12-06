// M5 handler logic (issue #41): hearts, boss attack and kind retry.
//
// This module extracts the handler functions from src/game/wire.js so they can
// be tested in isolation without a full game loop. The handlers are the
// production code that the game wiring uses — they are not copies or mocks.
//
// Pure module: no Three.js, no DOM. The handlers take their dependencies
// (hearts, boss, animation, retryScreen) as parameters.

import { ANIMATION_STATES } from '../hero/animation.js';
import { applyAnswerResult } from '../boss/health.js';

/**
 * Create the wrong-answer handler.
 *
 * The handler removes one heart, triggers the HURT animation, and shows the
 * retry screen when hearts reach 0.
 *
 * @param {object} hearts     the hearts controller from createHearts()
 * @param {object} animation  the animation controller from createAnimationController()
 * @param {object} retryScreen the retry screen from createRetryScreen()
 * @returns {() => void} the handler function
 */
export function createWrongAnswerHandler(hearts, animation, retryScreen) {
  return () => {
    hearts.loseHeart();
    animation.setState(ANIMATION_STATES.HURT);
    if (hearts.isGameOver()) {
      retryScreen.show();
    }
  };
}

/**
 * Create the correct-answer handler.
 *
 * The handler deals damage to the boss.
 *
 * @param {object} boss       the boss health controller from createBossHealth()
 * @returns {(question: object, value: number) => void} the handler function
 */
export function createCorrectAnswerHandler(boss) {
  return (question, value) => {
    applyAnswerResult(boss, question, value);
  };
}

/**
 * Create the retry handler.
 *
 * The handler refills hearts, resets boss health, updates the health bar, and
 * hides the retry screen. Progress is never lost.
 *
 * @param {object} hearts     the hearts controller from createHearts()
 * @param {object} boss       the boss health controller from createBossHealth()
 * @param {object} healthBar  the health bar from createHealthBar()
 * @param {object} retryScreen the retry screen from createRetryScreen()
 * @returns {() => void} the handler function
 */
export function createRetryHandler(hearts, boss, healthBar, retryScreen) {
  return () => {
    hearts.refill();
    boss.reset();
    healthBar.setHealth(boss.getHealth());
    retryScreen.hide();
  };
}