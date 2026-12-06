// Tests for hearts state (Milestone 5, issue #41).
//
// These prove the acceptance criteria:
//   - hearts start at 3 (default maxHearts)
//   - loseHeart() removes exactly one heart, never below 0
//   - refill() resets hearts to maxHearts
//   - isGameOver() is a soft flag (hearts === 0), not a terminal state
//   - validation rejects invalid maxHearts

import { describe, it, expect } from 'vitest';
import { createHearts } from '../../src/boss/hearts.js';

describe('createHearts', () => {
  describe('validation', () => {
    it('throws when maxHearts is zero', () => {
      expect(() => createHearts({ maxHearts: 0 })).toThrow(/positive integer/);
    });

    it('throws when maxHearts is negative', () => {
      expect(() => createHearts({ maxHearts: -1 })).toThrow(/positive integer/);
    });

    it('throws when maxHearts is not an integer', () => {
      expect(() => createHearts({ maxHearts: 2.5 })).toThrow(/positive integer/);
    });

    it('throws when maxHearts is NaN', () => {
      expect(() => createHearts({ maxHearts: NaN })).toThrow(/positive integer/);
    });

    it('throws when maxHearts is a string', () => {
      expect(() => createHearts({ maxHearts: '3' })).toThrow(/positive integer/);
    });
  });

  describe('initial state', () => {
    it('starts at 3 hearts by default', () => {
      const hearts = createHearts();
      expect(hearts.getHearts()).toBe(3);
    });

    it('starts at maxHearts when specified', () => {
      const hearts = createHearts({ maxHearts: 5 });
      expect(hearts.getHearts()).toBe(5);
    });

    it('reports the correct maxHearts', () => {
      const hearts = createHearts({ maxHearts: 3 });
      expect(hearts.getMaxHearts()).toBe(3);
    });

    it('is not game over at full hearts', () => {
      const hearts = createHearts();
      expect(hearts.isGameOver()).toBe(false);
    });
  });

  describe('loseHeart', () => {
    it('removes exactly one heart', () => {
      const hearts = createHearts();
      const newCount = hearts.loseHeart();
      expect(newCount).toBe(2);
      expect(hearts.getHearts()).toBe(2);
    });

    it('can remove multiple hearts one at a time', () => {
      const hearts = createHearts();
      hearts.loseHeart(); // 2
      hearts.loseHeart(); // 1
      hearts.loseHeart(); // 0
      expect(hearts.getHearts()).toBe(0);
    });

    it('never goes below 0', () => {
      const hearts = createHearts();
      hearts.loseHeart();
      hearts.loseHeart();
      hearts.loseHeart(); // 0
      hearts.loseHeart(); // extra, should not go below 0
      expect(hearts.getHearts()).toBe(0);
    });

    it('returns the new heart count', () => {
      const hearts = createHearts({ maxHearts: 5 });
      expect(hearts.loseHeart()).toBe(4);
      expect(hearts.loseHeart()).toBe(3);
      expect(hearts.loseHeart()).toBe(2);
    });
  });

  describe('isGameOver', () => {
    it('returns true when hearts reach 0', () => {
      const hearts = createHearts();
      hearts.loseHeart();
      hearts.loseHeart();
      hearts.loseHeart();
      expect(hearts.isGameOver()).toBe(true);
    });

    it('returns false when hearts are above 0', () => {
      const hearts = createHearts();
      hearts.loseHeart();
      expect(hearts.isGameOver()).toBe(false);
    });

    it('is a soft flag, not a terminal state (can be cleared by refill)', () => {
      const hearts = createHearts();
      hearts.loseHeart();
      hearts.loseHeart();
      hearts.loseHeart();
      expect(hearts.isGameOver()).toBe(true);
      hearts.refill();
      expect(hearts.isGameOver()).toBe(false);
    });
  });

  describe('refill', () => {
    it('resets hearts to maxHearts', () => {
      const hearts = createHearts();
      hearts.loseHeart();
      hearts.loseHeart();
      expect(hearts.getHearts()).toBe(1);
      hearts.refill();
      expect(hearts.getHearts()).toBe(3);
    });

    it('can be called when hearts are already full (no-op)', () => {
      const hearts = createHearts();
      hearts.refill();
      expect(hearts.getHearts()).toBe(3);
    });

    it('restores isGameOver to false', () => {
      const hearts = createHearts();
      hearts.loseHeart();
      hearts.loseHeart();
      hearts.loseHeart();
      expect(hearts.isGameOver()).toBe(true);
      hearts.refill();
      expect(hearts.isGameOver()).toBe(false);
    });
  });
});