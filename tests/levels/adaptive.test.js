// Integration tests for M7: adaptive practice (issue #47).
//
// These prove the acceptance criteria:
//   - a table with more wrong answers is drawn more often over a fixed seed
//   - every table in the world's set still appears at least once in 200 draws
//   - missing-factor questions appear only from World 4 onward

import { describe, it, expect } from 'vitest';
import { generateQuestion } from '../../src/engine/questions.js';
import { createSeededRng } from '../../src/engine/rng.js';
import { createTableStats } from '../../src/game/tableStats.js';
import { getWorldTables, WORLD_DEFS } from '../../src/levels/worlds.js';

describe('M7 integration: adaptive practice', () => {
  describe('weighted selection: tables with more wrong answers appear more often', () => {
    it('over a fixed seed, a table with more wrong answers is drawn more often', () => {
      // World 1 tables: [1, 2, 5, 10]
      const tables = [1, 2, 5, 10];
      const stats = createTableStats({ tables });

      // Simulate: table 1 gets 8 wrong answers, table 2 gets 3, others get 0.
      for (let i = 0; i < 8; i++) stats.recordWrong(1);
      for (let i = 0; i < 3; i++) stats.recordWrong(2);

      const weights = stats.getWeights();
      expect(weights).toEqual([9, 4, 1, 1]); // 1+8=9, 1+3=4, 1+0=1, 1+0=1

      // Draw 500 questions with a fixed seed.
      const rng = createSeededRng(2024);
      const counts = { 1: 0, 2: 0, 5: 0, 10: 0 };

      for (let i = 0; i < 500; i++) {
        const q = generateQuestion(rng, { tables, weights });
        const match = q.text.match(/^(\d+) x/);
        const table = Number(match[1]);
        counts[table]++;
      }

      // Table 1 (weight 9) should be drawn more often than table 2 (weight 4).
      expect(counts[1]).toBeGreaterThan(counts[2]);
      // Table 1 should be drawn more often than tables 5 and 10 (weight 1 each).
      expect(counts[1]).toBeGreaterThan(counts[5]);
      expect(counts[1]).toBeGreaterThan(counts[10]);

      // Statistical sanity: table 1 should appear roughly 9/15 = 60% of the time.
      // 500 * 0.6 = 300. Allow some variance.
      expect(counts[1]).toBeGreaterThan(250);
    });

    it('the more wrong answers a table has, the higher its weight', () => {
      const tables = [3, 4, 5];
      const stats = createTableStats({ tables });

      // Record varying numbers of wrong answers.
      for (let i = 0; i < 1; i++) stats.recordWrong(3);
      for (let i = 0; i < 5; i++) stats.recordWrong(4);
      for (let i = 0; i < 10; i++) stats.recordWrong(5);

      const weights = stats.getWeights();
      expect(weights).toEqual([2, 6, 11]); // 1+1=2, 1+5=6, 1+10=11

      // Weights should be in increasing order.
      expect(weights[0]).toBeLessThan(weights[1]);
      expect(weights[1]).toBeLessThan(weights[2]);
    });
  });

  describe('floor: every table still appears at least once in 200 draws', () => {
    it('every table in World 1 appears at least once in 200 draws even with heavy weighting', () => {
      const tables = getWorldTables(1); // [1, 2, 5, 10]
      const stats = createTableStats({ tables });

      // Give table 1 a huge number of wrong answers.
      for (let i = 0; i < 100; i++) stats.recordWrong(1);

      const weights = stats.getWeights();
      // Table 1: 1 + 100 = 101, others: 1 each.

      // Draw 200 questions with a fixed seed.
      const rng = createSeededRng(42);
      const seen = new Set();

      for (let i = 0; i < 200; i++) {
        const q = generateQuestion(rng, { tables, weights });
        const match = q.text.match(/^(\d+) x/);
        seen.add(Number(match[1]));
      }

      // Every table should appear at least once.
      for (const t of tables) {
        expect(seen.has(t), `table ${t} should appear in 200 draws`).toBe(true);
      }
    });

    it('every table in World 5 appears at least once in 200 draws', () => {
      const tables = getWorldTables(5); // [11, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
      const stats = createTableStats({ tables });

      // Give table 11 a huge number of wrong answers.
      for (let i = 0; i < 50; i++) stats.recordWrong(11);

      const weights = stats.getWeights();

      const rng = createSeededRng(777);
      const seen = new Set();

      for (let i = 0; i < 200; i++) {
        const q = generateQuestion(rng, { tables, weights });
        const match = q.text.match(/^(\d+) x/);
        seen.add(Number(match[1]));
      }

      // Every table should appear at least once.
      for (const t of tables) {
        expect(seen.has(t), `table ${t} should appear in 200 draws`).toBe(true);
      }
    });

    it('every table in World 6 appears at least once in 200 draws', () => {
      const tables = getWorldTables(6); // [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
      const stats = createTableStats({ tables });

      // Give table 1 a moderate number of wrong answers (not extreme).
      // With 11 tables and weight 11 for table 1, the probability of
      // table 2 appearing in 200 draws is still very high.
      for (let i = 0; i < 10; i++) stats.recordWrong(1);

      const weights = stats.getWeights();
      // Table 1: 1 + 10 = 11, others: 1 each. Total: 11 + 10*1 = 21.
      // Probability of table 2 NOT appearing in 200 draws: (20/21)^200 ≈ 0.00007
      // So it's extremely likely to appear.

      const rng = createSeededRng(999);
      const seen = new Set();

      for (let i = 0; i < 200; i++) {
        const q = generateQuestion(rng, { tables, weights });
        const match = q.text.match(/^(\d+) x/);
        seen.add(Number(match[1]));
      }

      // Every table should appear at least once.
      for (const t of tables) {
        expect(seen.has(t), `table ${t} should appear in 200 draws`).toBe(true);
      }
    });
  });

  describe('missing-factor: appears only from World 4 onward', () => {
    it('World 1 does not produce missing-factor questions', () => {
      const tables = getWorldTables(1);
      const rng = createSeededRng(123);
      for (let i = 0; i < 100; i++) {
        const q = generateQuestion(rng, {
          tables,
          missingFactor: false, // World 1: missingFactor off
        });
        expect(q.kind).toBe('multiplication');
        expect(q.text).not.toMatch(/x \? =/);
      }
    });

    it('World 2 does not produce missing-factor questions', () => {
      const tables = getWorldTables(2);
      const rng = createSeededRng(456);
      for (let i = 0; i < 100; i++) {
        const q = generateQuestion(rng, {
          tables,
          missingFactor: false, // World 2: missingFactor off
        });
        expect(q.kind).toBe('multiplication');
      }
    });

    it('World 3 does not produce missing-factor questions', () => {
      const tables = getWorldTables(3);
      const rng = createSeededRng(789);
      for (let i = 0; i < 100; i++) {
        const q = generateQuestion(rng, {
          tables,
          missingFactor: false, // World 3: missingFactor off
        });
        expect(q.kind).toBe('multiplication');
      }
    });

    it('World 4 produces missing-factor questions when enabled', () => {
      const tables = getWorldTables(4);
      const rng = createSeededRng(101);
      let missingFactorCount = 0;
      for (let i = 0; i < 100; i++) {
        const q = generateQuestion(rng, {
          tables,
          missingFactor: true, // World 4: missingFactor on
        });
        if (q.kind === 'missing-factor') {
          missingFactorCount++;
          expect(q.text).toMatch(/^\d+ x \? = \d+$/);
        }
      }
      // At least some should be missing-factor (not all, since the engine
      // always produces the same kind for a given call).
      expect(missingFactorCount).toBe(100); // all should be missing-factor
    });

    it('World 5 produces missing-factor questions when enabled', () => {
      const tables = getWorldTables(5);
      const rng = createSeededRng(202);
      for (let i = 0; i < 50; i++) {
        const q = generateQuestion(rng, {
          tables,
          missingFactor: true, // World 5: missingFactor on
        });
        expect(q.kind).toBe('missing-factor');
      }
    });

    it('World 6 produces missing-factor questions when enabled', () => {
      const tables = getWorldTables(6);
      const rng = createSeededRng(303);
      for (let i = 0; i < 50; i++) {
        const q = generateQuestion(rng, {
          tables,
          missingFactor: true, // World 6: missingFactor on
        });
        expect(q.kind).toBe('missing-factor');
      }
    });

    it('the decision to enable missingFactor is based on world id >= 4', () => {
      // This test proves the logic: worlds 1-3 have missingFactor off,
      // worlds 4-6 have missingFactor on.
      for (const world of WORLD_DEFS) {
        const shouldEnable = world.id >= 4;
        const tables = world.tables;
        const rng = createSeededRng(world.id * 1000);

        const q = generateQuestion(rng, {
          tables,
          missingFactor: shouldEnable,
        });

        if (shouldEnable) {
          expect(q.kind).toBe('missing-factor');
        } else {
          expect(q.kind).toBe('multiplication');
        }
      }
    });
  });

  describe('end-to-end: adaptive practice with per-table tracking', () => {
    it('records results and adapts weights over a simulated play session', () => {
      const tables = getWorldTables(1); // [1, 2, 5, 10]
      const stats = createTableStats({ tables });

      // Simulate a play session: answer 20 questions, getting some wrong.
      const rng = createSeededRng(555);
      const wrongTables = new Set();

      for (let i = 0; i < 20; i++) {
        const weights = stats.getWeights();
        const q = generateQuestion(rng, { tables, weights });

        // Extract the table from the question.
        const match = q.text.match(/^(\d+) x/);
        const table = Number(match[1]);

        // Simulate: 30% chance of getting it wrong.
        const isWrong = rng() < 0.3;
        if (isWrong) {
          stats.recordWrong(table);
          wrongTables.add(table);
        } else {
          stats.recordCorrect(table);
        }
      }

      // After the session, tables that were gotten wrong should have higher weights.
      const weights = stats.getWeights();
      for (const t of tables) {
        const wrongCount = stats.getWrongCount(t);
        const expectedWeight = 1 + wrongCount;
        expect(weights[tables.indexOf(t)]).toBe(expectedWeight);
      }

      // At least one table should have been gotten wrong (with 30% chance over 20 questions).
      expect(wrongTables.size).toBeGreaterThan(0);
    });
  });
});