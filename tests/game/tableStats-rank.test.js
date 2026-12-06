// Tests for ranking tables by wrong-answer rate (Milestone 9, issue #54).
//
// These prove the acceptance criteria for the pure sorting half of the parent
// progress screen:
//   - the list is sorted by wrong-answer rate, worst table first
//   - ties are broken deterministically (more wrong first, then lower table)
//   - a table with no attempts has a 0% rate and is never a divide-by-zero
//   - the saved stats shape and a createTableStats() tracker both work
import { describe, it, expect } from 'vitest';
import { createTableStats, rankTablesByWrongRate } from '../../src/game/tableStats.js';

describe('rankTablesByWrongRate (M9, issue #54)', () => {
  describe('sorting', () => {
    it('sorts a mixed stats object by wrong-answer rate, worst first', () => {
      const stats = {
        7: { correct: 5, wrong: 2 }, // 2/7 = 28.6%
        3: { correct: 1, wrong: 4 }, // 4/5 = 80%
        8: { correct: 3, wrong: 0 }, // 0/3 = 0%
      };

      const ranked = rankTablesByWrongRate(stats);

      expect(ranked.map((r) => r.table)).toEqual([3, 7, 8]);
    });

    it('puts the table with the highest wrong rate at the front', () => {
      const stats = {
        2: { correct: 10, wrong: 0 },
        5: { correct: 1, wrong: 9 },
        10: { correct: 4, wrong: 1 },
      };

      const ranked = rankTablesByWrongRate(stats);

      expect(ranked[0].table).toBe(5);
      expect(ranked[0].wrongRate).toBeCloseTo(0.9, 5);
    });

    it('produces a non-increasing wrong-rate sequence', () => {
      const stats = {
        1: { correct: 2, wrong: 2 },
        2: { correct: 8, wrong: 1 },
        3: { correct: 0, wrong: 3 },
        4: { correct: 5, wrong: 5 },
        5: { correct: 9, wrong: 2 },
      };

      const rates = rankTablesByWrongRate(stats).map((r) => r.wrongRate);

      for (let i = 1; i < rates.length; i += 1) {
        expect(rates[i]).toBeLessThanOrEqual(rates[i - 1]);
      }
    });

    it('breaks equal rates by the larger wrong count, then the lower table', () => {
      const stats = {
        4: { correct: 1, wrong: 1 }, // 50%, 1 wrong
        2: { correct: 3, wrong: 3 }, // 50%, 3 wrong
        6: { correct: 3, wrong: 3 }, // 50%, 3 wrong
        9: { correct: 0, wrong: 0 }, // 0%
      };

      const ranked = rankTablesByWrongRate(stats);

      // 50% group first: more wrong answers before fewer; equal wrongs sorted
      // by the lower table number.
      expect(ranked.map((r) => r.table)).toEqual([2, 6, 4, 9]);
    });

    it('is deterministic for the same input', () => {
      const stats = {
        7: { correct: 2, wrong: 3 },
        3: { correct: 2, wrong: 3 },
        11: { correct: 1, wrong: 1 },
      };

      const first = rankTablesByWrongRate(stats).map((r) => r.table);
      const second = rankTablesByWrongRate(stats).map((r) => r.table);

      expect(first).toEqual(second);
    });
  });

  describe('row shape', () => {
    it('reports correct, wrong, attempts and rate for each table', () => {
      const ranked = rankTablesByWrongRate({ 7: { correct: 5, wrong: 2 } });

      expect(ranked).toHaveLength(1);
      expect(ranked[0]).toEqual({
        table: 7,
        correct: 5,
        wrong: 2,
        attempts: 7,
        wrongRate: 2 / 7,
      });
    });

    it('returns an empty list for empty or missing stats', () => {
      expect(rankTablesByWrongRate({})).toEqual([]);
      expect(rankTablesByWrongRate(null)).toEqual([]);
      expect(rankTablesByWrongRate(undefined)).toEqual([]);
      expect(rankTablesByWrongRate('nope')).toEqual([]);
    });

    it('ignores keys that are not table numbers', () => {
      const ranked = rankTablesByWrongRate({
        7: { correct: 1, wrong: 1 },
        hero: { correct: 9, wrong: 9 },
        version: { correct: 1, wrong: 0 },
      });

      expect(ranked.map((r) => r.table)).toEqual([7]);
    });

    it('treats malformed entries as zero rather than throwing', () => {
      const ranked = rankTablesByWrongRate({
        3: { correct: 'x', wrong: undefined },
        5: { correct: 2, wrong: 1 },
      });

      // Table 3 has no usable counts; it still ranks last with a 0% rate.
      expect(ranked.map((r) => r.table)).toEqual([5, 3]);
      expect(ranked[1]).toMatchObject({ correct: 0, wrong: 0, attempts: 0, wrongRate: 0 });
    });
  });

  describe('no attempts', () => {
    it('gives a table with no attempts a 0% rate and never divides by zero', () => {
      const ranked = rankTablesByWrongRate({ 10: { correct: 0, wrong: 0 } });

      expect(ranked[0].attempts).toBe(0);
      expect(ranked[0].wrongRate).toBe(0);
      expect(Number.isFinite(ranked[0].wrongRate)).toBe(true);
    });

    it('does not divide by zero when a saved entry is missing counts', () => {
      const ranked = rankTablesByWrongRate({ 4: {} });

      expect(ranked[0].wrongRate).toBe(0);
    });
  });

  describe('stats shapes', () => {
    it('ranks the saved stats shape from src/save/index.js', () => {
      // The exact shape the save layer stores and load() returns.
      const saved = {
        7: { correct: 5, wrong: 2 },
        8: { correct: 3, wrong: 0 },
        3: { correct: 1, wrong: 4 },
      };

      expect(rankTablesByWrongRate(saved).map((r) => r.table)).toEqual([3, 7, 8]);
    });

    it('ranks a createTableStats() tracker when given the table list', () => {
      const stats = createTableStats({ tables: [1, 2, 5, 10] });
      stats.recordWrong(2);
      stats.recordWrong(2);
      stats.recordWrong(2);
      stats.recordCorrect(2);
      stats.recordWrong(5);
      stats.recordCorrect(5);

      const ranked = rankTablesByWrongRate(stats, { tables: [1, 2, 5, 10] });

      expect(ranked.map((r) => r.table)).toEqual([2, 5, 1, 10]);
      expect(ranked[0]).toMatchObject({ wrong: 3, attempts: 4 });
      // Tables 1 and 10 were never attempted: 0% rate, ordered by table number.
      expect(ranked[2].wrongRate).toBe(0);
      expect(ranked[3].wrongRate).toBe(0);
    });

    it('does not mutate the stats it is given', () => {
      const stats = { 7: { correct: 5, wrong: 2 }, 3: { correct: 1, wrong: 4 } };
      const snapshot = JSON.parse(JSON.stringify(stats));

      rankTablesByWrongRate(stats);

      expect(stats).toEqual(snapshot);
    });

    it('does not mutate the tracker it is given', () => {
      const stats = createTableStats({ tables: [1, 2] });
      stats.recordWrong(2);
      const before = stats.getWeights();

      rankTablesByWrongRate(stats, { tables: [1, 2] });

      expect(stats.getWeights()).toEqual(before);
    });
  });
});
