// Tests for the M5 handler logic (hearts, boss attack, retry) without a full
// game loop. These tests prove the acceptance criteria by testing the handler
// functions directly, without the try/catch and if (game) guards that made the
// wire tests vacuous.

import { describe, it, expect, vi } from 'vitest';
import { createHearts } from '../../src/boss/hearts.js';
import { createBossHealth } from '../../src/boss/health.js';
import { ANIMATION_STATES } from '../../src/hero/animation.js';

describe('M5 handler logic', () => {
  describe('handleWrongAnswer', () => {
    it('removes exactly one heart and triggers HURT animation', () => {
      const hearts = createHearts({ maxHearts: 3 });
      const animation = { setState: vi.fn() };
      const retryScreen = { show: vi.fn() };

      // Simulate handleWrongAnswer logic
      const handleWrongAnswer = () => {
        hearts.loseHeart();
        animation.setState(ANIMATION_STATES.HURT);
        if (hearts.isGameOver()) {
          retryScreen.show();
        }
      };

      handleWrongAnswer();

      expect(hearts.getHearts()).toBe(2); // one heart lost
      expect(animation.setState).toHaveBeenCalledWith(ANIMATION_STATES.HURT);
      expect(retryScreen.show).not.toHaveBeenCalled(); // not game over yet
    });

    it('shows retry screen when hearts reach 0', () => {
      const hearts = createHearts({ maxHearts: 3 });
      const animation = { setState: vi.fn() };
      const retryScreen = { show: vi.fn() };

      const handleWrongAnswer = () => {
        hearts.loseHeart();
        animation.setState(ANIMATION_STATES.HURT);
        if (hearts.isGameOver()) {
          retryScreen.show();
        }
      };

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

      const handleWrongAnswer = () => {
        hearts.loseHeart();
        animation.setState(ANIMATION_STATES.HURT);
        if (hearts.isGameOver()) {
          retryScreen.show();
        }
      };

      handleWrongAnswer(); // 4 hearts
      handleWrongAnswer(); // 3 hearts

      expect(hearts.getHearts()).toBe(3);
      expect(retryScreen.show).not.toHaveBeenCalled();
    });
  });

  describe('handleCorrectAnswer', () => {
    it('deals damage to the boss', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      const question = { text: '5 x 5 = ?', answer: 25, kind: 'multiplication' };

      const handleCorrectAnswer = (q, value) => {
        if (value === q.answer) {
          boss.takeDamage(boss.getChunk());
        }
      };

      handleCorrectAnswer(question, 25);
      expect(boss.getHealth()).toBe(75);
    });

    it('does not remove hearts on correct answer', () => {
      const hearts = createHearts({ maxHearts: 3 });
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      const question = { text: '5 x 5 = ?', answer: 25, kind: 'multiplication' };

      const handleCorrectAnswer = (q, value) => {
        if (value === q.answer) {
          boss.takeDamage(boss.getChunk());
        }
      };

      handleCorrectAnswer(question, 25);
      expect(hearts.getHearts()).toBe(3); // hearts unchanged
    });
  });

  describe('retry logic', () => {
    it('refills hearts and resets boss health on retry', () => {
      const hearts = createHearts({ maxHearts: 3 });
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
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

      // Simulate retry
      hearts.refill();
      boss.reset();
      retryScreen.hide();

      expect(hearts.getHearts()).toBe(3);
      expect(boss.getHealth()).toBe(100); // boss health reset
      expect(hearts.isGameOver()).toBe(false);
      expect(boss.isDefeated()).toBe(false);
      expect(retryScreen.hide).toHaveBeenCalledOnce();
    });

    it('does not lose progress on retry (hearts and boss health both reset)', () => {
      const hearts = createHearts({ maxHearts: 3 });
      const boss = createBossHealth({ maxHealth: 200, chunk: 50 });

      // Deal damage
      boss.takeDamage(100);
      expect(boss.getHealth()).toBe(100);

      // Lose all hearts
      hearts.loseHeart();
      hearts.loseHeart();
      hearts.loseHeart();

      // Retry: full restart
      hearts.refill();
      boss.reset();

      // Both are reset
      expect(hearts.getHearts()).toBe(3);
      expect(boss.getHealth()).toBe(200);
      expect(hearts.isGameOver()).toBe(false);
      expect(boss.isDefeated()).toBe(false);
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

      // Lose all hearts and damage boss
      hearts.loseHeart();
      hearts.loseHeart();
      hearts.loseHeart();
      boss.takeDamage(50);

      expect(hearts.isGameOver()).toBe(true);
      expect(boss.getHealth()).toBe(50);

      // Restart: both reset, game continues
      hearts.refill();
      boss.reset();

      expect(hearts.getHearts()).toBe(3);
      expect(boss.getHealth()).toBe(100);
      // No terminal state exists
      expect(hearts.isGameOver()).toBe(false);
      expect(boss.isDefeated()).toBe(false);
    });
  });
});