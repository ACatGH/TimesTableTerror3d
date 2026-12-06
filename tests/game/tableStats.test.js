// Tests for per-table adaptive tracking (Milestone 7, issue #47).
//
// These prove the acceptance criteria:
//   - recordCorrect and recordWrong update per-table counts
//   - getWeights returns floor + wrongCount for each table
//   - the floor guarantees every table has at least weight 1
//   - reset clears all counts
//   - tables with more wrong answers get higher weights
import { describe, it, expect } from 'vitest';
import { createTableStats } from '../../src/game/tableStats.js';

describe('createTableStats', () => {
  describe('initialization', () => {
    it('starts with all weights at the floor (default 1)', () => {
      const stats = createTableStats({ tables: [1, 2, 5, 10] });
      const weights = stats.getWeights();
      expect(weights).toEqual([1, 1, 1, 1]);
    });

    it('starts with all counts at zero', () => {
      const stats = createTableStats({ tables: [3, 4] });
      expect(stats.getCorrectCount(3)).toBe(0);
      expect(stats.getWrongCount(3)).toBe(0);
      expect(stats.getCount(3)).toBe(0);
      expect(stats.getCorrectCount(4)).toBe(0);
      expect(stats.getWrongCount(4)).toBe(0);
      expect(stats.getCount(4)).toBe(0);
    });

    it('throws on empty tables array', () => {
      expect(() => createTableStats({ tables: [] })).toThrow(/non-empty array/);
    });

    it('throws on non-array tables', () => {
      expect(() => createTableStats({ tables: null })).toThrow(/non-empty array/);
      expect(() => createTableStats({ tables: 42 })).toThrow(/non-empty array/);
    });

    it('throws on negative floor', () => {
      expect(() => createTableStats({ tables: [1], floor: -1 })).toThrow(/non-negative integer/);
    });

    it('throws on non-integer floor', () => {
      expect(() => createTableStats({ tables: [1], floor: 1.5 })).toThrow(/non-negative integer/);
    });

    it('accepts a custom floor', () => {
      const stats = createTableStats({ tables: [1, 2], floor: 2 });
      const weights = stats.getWeights();
      expect(weights).toEqual([2, 2]);
    });
  });

  describe('recordCorrect', () => {
    it('increments the correct count for the table', () => {
      const stats = createTableStats({ tables: [1, 2, 5] });
      stats.recordCorrect(1);
      expect(stats.getCorrectCount(1)).toBe(1);
      expect(stats.getWrongCount(1)).toBe(0);
      expect(stats.getCount(1)).toBe(1);
    });

    it('does not affect weights (only wrong answers increase weight)', () => {
      const stats = createTableStats({ tables: [1, 2, 5] });
      stats.recordCorrect(1);
      stats.recordCorrect(1);
      stats.recordCorrect(1);
      const weights = stats.getWeights();
      expect(weights).toEqual([1, 1, 1]); // still at floor
    });

    it('ignores tables not in the tracked set', () => {
      const stats = createTableStats({ tables: [1, 2, 5] });
      stats.recordCorrect(99); // not tracked
      expect(stats.getCorrectCount(99)).toBe(0);
      // Tracked tables unaffected.
      expect(stats.getCorrectCount(1)).toBe(0);
    });

    it('handles multiple correct answers for the same table', () => {
      const stats = createTableStats({ tables: [3, 4] });
      stats.recordCorrect(3);
      stats.recordCorrect(3);
      stats.recordCorrect(3);
      expect(stats.getCorrectCount(3)).toBe(3);
      expect(stats.getCount(3)).toBe(3);
    });
  });

  describe('recordWrong', () => {
    it('increments the wrong count for the table', () => {
      const stats = createTableStats({ tables: [1, 2, 5] });
      stats.recordWrong(1);
      expect(stats.getWrongCount(1)).toBe(1);
      expect(stats.getCorrectCount(1)).toBe(0);
      expect(stats.getCount(1)).toBe(1);
    });

    it('increases the weight for that table', () => {
      const stats = createTableStats({ tables: [1, 2, 5] });
      stats.recordWrong(1);
      let weights = stats.getWeights();
      expect(weights).toEqual([2, 1, 1]); // 1 + 1 wrong = 2

      stats.recordWrong(1);
      weights = stats.getWeights();
      expect(weights).toEqual([3, 1, 1]); // 1 + 2 wrongs = 3
    });

    it('ignores tables not in the tracked set', () => {
      const stats = createTableStats({ tables: [1, 2, 5] });
      stats.recordWrong(99); // not tracked
      expect(stats.getWrongCount(99)).toBe(0);
      // Tracked tables unaffected.
      const weights = stats.getWeights();
      expect(weights).toEqual([1, 1, 1]);
    });

    it('handles multiple wrong answers for the same table', () => {
      const stats = createTableStats({ tables: [3, 4] });
      stats.recordWrong(3);
      stats.recordWrong(3);
      stats.recordWrong(3);
      expect(stats.getWrongCount(3)).toBe(3);
      expect(stats.getCount(3)).toBe(3);
      const weights = stats.getWeights();
      expect(weights).toEqual([4, 1]); // 1 + 3 wrongs = 4
    });
  });

  describe('getWeights', () => {
    it('returns weights aligned with the tables array', () => {
      const stats = createTableStats({ tables: [6, 7, 8] });
      stats.recordWrong(6);
      stats.recordWrong(6);
      stats.recordWrong(8);
      const weights = stats.getWeights();
      expect(weights).toEqual([3, 1, 2]); // 6: 1+2=3, 7: 1+0=1, 8: 1+1=2
    });

    it('returns a new array each time (not a reference)', () => {
      const stats = createTableStats({ tables: [1, 2] });
      const w1 = stats.getWeights();
      const w2 = stats.getWeights();
      expect(w1).not.toBe(w2);
      expect(w1).toEqual(w2);
    });

    it('ensures every table has at least the floor weight', () => {
      const stats = createTableStats({ tables: [1, 2, 5, 10], floor: 2 });
      // Even with no wrong answers, all weights are at least 2.
      const weights = stats.getWeights();
      expect(weights).toEqual([2, 2, 2, 2]);
      for (const w of weights) {
        expect(w).toBeGreaterThanOrEqual(2);
      }
    });

    it('tables with more wrong answers have higher weights', () => {
      const stats = createTableStats({ tables: [1, 2, 3, 4, 5] });
      // Give table 3 many wrong answers.
      for (let i = 0; i < 10; i++) {
        stats.recordWrong(3);
      }
      const weights = stats.getWeights();
      // Table 3 should have weight 11 (1 + 10 wrongs).
      expect(weights[2]).toBe(11);
      // All other tables should be at floor (1).
      expect(weights[0]).toBe(1);
      expect(weights[1]).toBe(1);
      expect(weights[3]).toBe(1);
      expect(weights[4]).toBe(1);
    });
  });

  describe('getCount', () => {
    it('returns the total attempts (correct + wrong)', () => {
      const stats = createTableStats({ tables: [1, 2] });
      stats.recordCorrect(1);
      stats.recordCorrect(1);
      stats.recordWrong(1);
      expect(stats.getCount(1)).toBe(3);
      expect(stats.getCount(2)).toBe(0);
    });

    it('returns 0 for untracked tables', () => {
      const stats = createTableStats({ tables: [1, 2] });
      expect(stats.getCount(99)).toBe(0);
    });
  });

  describe('reset', () => {
    it('clears all counts to zero', () => {
      const stats = createTableStats({ tables: [1, 2, 5] });
      stats.recordCorrect(1);
      stats.recordWrong(1);
      stats.recordWrong(2);
      stats.reset();

      expect(stats.getCorrectCount(1)).toBe(0);
      expect(stats.getWrongCount(1)).toBe(0);
      expect(stats.getCount(1)).toBe(0);
      expect(stats.getCorrectCount(2)).toBe(0);
      expect(stats.getWrongCount(2)).toBe(0);
      expect(stats.getCount(2)).toBe(0);
    });

    it('resets all weights to the floor', () => {
      const stats = createTableStats({ tables: [1, 2, 5], floor: 3 });
      stats.recordWrong(1);
      stats.recordWrong(1);
      stats.recordWrong(5);
      stats.reset();

      const weights = stats.getWeights();
      expect(weights).toEqual([3, 3, 3]); // back to floor
    });

    it('can be called multiple times', () => {
      const stats = createTableStats({ tables: [1, 2] });
      stats.recordWrong(1);
      stats.reset();
      stats.reset(); // second reset is a no-op
      expect(stats.getWrongCount(1)).toBe(0);
    });
  });

  describe('integration: weighted selection simulation', () => {
    it('a table with more wrong answers is drawn more often over many draws', () => {
      // This is a simplified simulation: we don't use the RNG here, just
      // prove the weights are correct for adaptive practice.
      const stats = createTableStats({ tables: [1, 2, 5, 10] });

      // Simulate: table 1 gets 5 wrong answers, table 2 gets 2, tables 5 and 10 get 0.
      for (let i = 0; i < 5; i++) stats.recordWrong(1);
      for (let i = 0; i < 2; i++) stats.recordWrong(2);

      const weights = stats.getWeights();
      expect(weights).toEqual([6, 3, 1, 1]);

      // Table 1 should be drawn most often (weight 6 out of total 11).
      const totalWeight = weights.reduce((a, b) => a + b, 0);
      expect(totalWeight).toBe(11);
      expect(weights[0] / totalWeight).toBeGreaterThan(weights[1] / totalWeight);
      expect(weights[0] / totalWeight).toBeGreaterThan(weights[2] / totalWeight);
    });

    it('every table still appears at least once even with many wrong answers elsewhere', () => {
      // The floor guarantees this: even a table with 0 wrong answers has
      // weight 1, so it can still be drawn.
      const stats = createTableStats({ tables: [1, 2, 3, 4, 5], floor: 1 });
      for (let i = 0; i < 100; i++) stats.recordWrong(1);

      const weights = stats.getWeights();
      // Table 1 has weight 101, but all others still have weight 1.
      expect(weights[0]).toBe(101);
      expect(weights[1]).toBe(1);
      expect(weights[2]).toBe(1);
      expect(weights[3]).toBe(1);
      expect(weights[4]).toBe(1);

      // All weights are >= 1, so every table can still be drawn.
      for (const w of weights) {
        expect(w).toBeGreaterThanOrEqual(1);
      }
    });
  });
});