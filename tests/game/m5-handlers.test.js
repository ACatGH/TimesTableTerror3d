// Tests for the M5 handler logic (hearts, boss attack, retry).
//
// These tests prove the acceptance criteria by importing and driving the real
// production handlers from src/game/m5-handlers.js, not copies or mocks.

import { describe, it, expect, vi } from 'vitest';
import { createHearts } from '../../src/boss/hearts.js';
import { createBossHealth } from '../../src/boss/health.js';
import { ANIMATION_STATES } from '../../src/hero/animation.js';
import { createWrongAnswerHandler, createCorrectAnswerHandler, createRetryHandler } from '../../src/game/m5-handlers.js';

describe('M5 handler logic (production code)', () => {
  describe('createWrongAnswerHandler', () => {
    it('removes exactly one heart and triggers HURT animation', () => {
      const hearts = createHearts({ maxHearts: 3 });
      const animation = { setState: vi.fn() };
      const retryScreen = { show: vi.fn() };

      const handleWrongAnswer = createWrongAnswerHandler(hearts, animation, retryScreen);

      handleWrongAnswer();

      expect(hearts.getHearts()).toBe(2); // one heart lost
      expect(animation.setState).toHaveBeenCalledWith(ANIMATION_STATES.HURT);
      expect(retryScreen.show).not.toHaveBeenCalled(); // not game over yet
    });

    it('shows retry screen when hearts reach 0', () => {
      const hearts = createHearts({ maxHearts: 3 });
      const animation = { setState: vi.fn() };
      const retryScreen = { show: vi.fn() };

      const handleWrongAnswer = createWrongAnswerHandler(hearts, animation, retryScreen);

      // Lose all hearts
      handleWrongAnswer();
      handleWrongAnswer();
      handleWrongAnswer();

      expect(hearts.getHearts()).toBe(0);
      expect(retryScreen.show).toHaveBeenCalledOnce();
      expect(animation.setState).toHaveBeenCalledTimes(3);
      expect(animation.setState).toHaveBeenCalledWith(ANIMATION_STATES.HURT);
    });

    it('does not show retry screen when hearts are above 0', () => {
      const hearts = createHearts({ maxHearts: 5 });
      const animation = { setState: vi.fn() };
      const retryScreen = { show: vi.fn() };

      const handleWrongAnswer = createWrongAnswerHandler(hearts, animation, retryScreen);

      handleWrongAnswer(); // 4 hearts
      handleWrongAnswer(); // 3 hearts

      expect(hearts.getHearts()).toBe(3);
      expect(retryScreen.show).not.toHaveBeenCalled();
    });
  });

  describe('createCorrectAnswerHandler', () => {
    it('deals damage to the boss on correct answer', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      const question = { text: '5 x 5 = ?', answer: 25, kind: 'multiplication' };

      const handleCorrectAnswer = createCorrectAnswerHandler(boss);

      handleCorrectAnswer(question, 25);
      expect(boss.getHealth()).toBe(75);
    });

    it('does not remove hearts on correct answer', () => {
      const hearts = createHearts({ maxHearts: 3 });
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      const question = { text: '5 x 5 = ?', answer: 25, kind: 'multiplication' };

      const handleCorrectAnswer = createCorrectAnswerHandler(boss);

      handleCorrectAnswer(question, 25);
      expect(hearts.getHearts()).toBe(3); // hearts unchanged
    });

    it('does not deal damage on wrong answer', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      const question = { text: '5 x 5 = ?', answer: 25, kind: 'multiplication' };

      const handleCorrectAnswer = createCorrectAnswerHandler(boss);

      handleCorrectAnswer(question, 26); // wrong answer
      expect(boss.getHealth()).toBe(100); // no damage
    });
  });

  describe('createRetryHandler', () => {
    it('refills hearts and resets boss health on retry', () => {
      const hearts = createHearts({ maxHearts: 3 });
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      const healthBar = { setHealth: vi.fn() };
      const retryScreen = { hide: vi.fn() };

      // Deal some damage to the boss
      boss.takeDamage(50);
      expect(boss.getHealth()).toBe(50);

      // Lose all hearts
      hearts.loseHeart();
      hearts.loseHeart();
      hearts.loseHeart();
      expect(hearts.getHearts()).toBe(0);
      expect(hearts.isGameOver()).toBe(true);

      const handleRetry = createRetryHandler(hearts, boss, healthBar, retryScreen);
      handleRetry();

      expect(hearts.getHearts()).toBe(3);
      expect(boss.getHealth()).toBe(100); // boss health reset
      expect(hearts.isGameOver()).toBe(false);
      expect(boss.isDefeated()).toBe(false);
      expect(retryScreen.hide).toHaveBeenCalledOnce();
      expect(healthBar.setHealth).toHaveBeenCalledWith(100);
    });

    it('does not lose progress on retry (hearts and boss health both reset)', () => {
      const hearts = createHearts({ maxHearts: 3 });
      const boss = createBossHealth({ maxHealth: 200, chunk: 50 });
      const healthBar = { setHealth: vi.fn() };
      const retryScreen = { hide: vi.fn() };

      // Deal damage
      boss.takeDamage(100);
      expect(boss.getHealth()).toBe(100);

      // Lose all hearts
      hearts.loseHeart();
      hearts.loseHeart();
      hearts.loseHeart();

      const handleRetry = createRetryHandler(hearts, boss, healthBar, retryScreen);
      handleRetry();

      // Both are reset
      expect(hearts.getHearts()).toBe(3);
      expect(boss.getHealth()).toBe(200);
      expect(hearts.isGameOver()).toBe(false);
      expect(boss.isDefeated()).toBe(false);
    });

    it('updates health bar after retry', () => {
      const hearts = createHearts({ maxHearts: 3 });
      const boss = createBossHealth({ maxHealth: 150, chunk: 50 });
      const healthBar = { setHealth: vi.fn() };
      const retryScreen = { hide: vi.fn() };

      boss.takeDamage(100);
      const handleRetry = createRetryHandler(hearts, boss, healthBar, retryScreen);
      handleRetry();

      expect(healthBar.setHealth).toHaveBeenCalledWith(150);
    });
  });

  describe('no game-over state', () => {
    it('isGameOver is a soft flag that can be cleared', () => {
      const hearts = createHearts({ maxHearts: 3 });

      hearts.loseHeart();
      hearts.loseHeart();
      hearts.loseHeart();
      expect(hearts.isGameOver()).toBe(true);

      // The game can continue
      hearts.refill();
      expect(hearts.isGameOver()).toBe(false);
      expect(hearts.getHearts()).toBe(3);
    });

    it('the game never ends, only the boss fight restarts', () => {
      const hearts = createHearts({ maxHearts: 3 });
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      const healthBar = { setHealth: vi.fn() };
      const retryScreen = { hide: vi.fn() };

      // Lose all hearts and damage boss
      hearts.loseHeart();
      hearts.loseHeart();
      hearts.loseHeart();
      boss.takeDamage(50);

      expect(hearts.isGameOver()).toBe(true);
      expect(boss.getHealth()).toBe(50);

      // Restart: both reset, game continues
      const handleRetry = createRetryHandler(hearts, boss, healthBar, retryScreen);
      handleRetry();

      expect(hearts.getHearts()).toBe(3);
      expect(boss.getHealth()).toBe(100);
      // No terminal state exists
      expect(hearts.isGameOver()).toBe(false);
      expect(boss.isDefeated()).toBe(false);
    });
  });

  describe('integration: wrong answer then retry', () => {
    it('full cycle: wrong answer removes heart, retry resets everything', () => {
      const hearts = createHearts({ maxHearts: 3 });
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      const animation = { setState: vi.fn() };
      const healthBar = { setHealth: vi.fn() };
      const retryScreen = { show: vi.fn(), hide: vi.fn() };

      const handleWrongAnswer = createWrongAnswerHandler(hearts, animation, retryScreen);
      const handleRetry = createRetryHandler(hearts, boss, healthBar, retryScreen);

      // Wrong answer: lose one heart
      handleWrongAnswer();
      expect(hearts.getHearts()).toBe(2);
      expect(animation.setState).toHaveBeenCalledWith(ANIMATION_STATES.HURT);
      expect(retryScreen.show).not.toHaveBeenCalled();

      // Wrong answers again: lose all hearts
      handleWrongAnswer();
      handleWrongAnswer();
      expect(hearts.getHearts()).toBe(0);
      expect(retryScreen.show).toHaveBeenCalledOnce();

      // Retry: full restart
      handleRetry();
      expect(hearts.getHearts()).toBe(3);
      expect(boss.getHealth()).toBe(100);
      expect(hearts.isGameOver()).toBe(false);
      expect(retryScreen.hide).toHaveBeenCalledOnce();
    });
  });
});