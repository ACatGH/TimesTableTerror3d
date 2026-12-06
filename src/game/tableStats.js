// Per-table correct/wrong tracking and weight computation (Milestone 7, issue #47).
//
// Pure module: no imports, no DOM, no Three.js, no runtime dependencies.
//
// createTableStats(): mutable in-memory state tracking per-table correct and
// wrong counts. recordCorrect(table) and recordWrong(table) update the counts.
// getWeights() returns an array of weights aligned with the tables array,
// where each weight is the floor (default 1) plus the number of wrong answers.
// This ensures tables with more wrong answers are drawn more often, while
// the floor guarantees every table still appears at least once.

/**
 * Create a per-table stats tracker.
 *
 * @param {object} options
 * @param {number[]} options.tables  the tables to track (e.g. [1, 2, 5, 10])
 * @param {number} [options.floor=1]  minimum weight for any table (default 1)
 * @returns {{
 *   recordCorrect: (table: number) => void,
 *   recordWrong: (table: number) => void,
 *   getWeights: () => number[],
 *   getCorrectCount: (table: number) => number,
 *   getWrongCount: (table: number) => number,
 *   getCount: (table: number) => number,
 *   reset: () => void,
 * }}
 */
export function createTableStats({ tables, floor = 1 }) {
  if (!Array.isArray(tables) || tables.length === 0) {
    throw new Error('createTableStats: tables must be a non-empty array');
  }
  if (!Number.isInteger(floor) || floor < 0) {
    throw new Error('createTableStats: floor must be a non-negative integer');
  }

  // Map table number -> { correct, wrong }
  const stats = new Map();
  for (const t of tables) {
    stats.set(t, { correct: 0, wrong: 0 });
  }

  return {
    /**
     * Record a correct answer for the given table.
     * @param {number} table
     */
    recordCorrect(table) {
      const entry = stats.get(table);
      if (entry) {
        entry.correct += 1;
      }
    },

    /**
     * Record a wrong answer for the given table.
     * @param {number} table
     */
    recordWrong(table) {
      const entry = stats.get(table);
      if (entry) {
        entry.wrong += 1;
      }
    },

    /**
     * Returns an array of weights aligned with the `tables` array.
     * Each weight is floor + wrongCount for that table.
     * @returns {number[]}
     */
    getWeights() {
      return tables.map((t) => {
        const entry = stats.get(t);
        return floor + (entry ? entry.wrong : 0);
      });
    },

    /**
     * Returns the number of correct answers for the given table.
     * @param {number} table
     * @returns {number}
     */
    getCorrectCount(table) {
      const entry = stats.get(table);
      return entry ? entry.correct : 0;
    },

    /**
     * Returns the number of wrong answers for the given table.
     * @param {number} table
     * @returns {number}
     */
    getWrongCount(table) {
      const entry = stats.get(table);
      return entry ? entry.wrong : 0;
    },

    /**
     * Returns the total number of attempts (correct + wrong) for the given table.
     * @param {number} table
     * @returns {number}
     */
    getCount(table) {
      const entry = stats.get(table);
      return entry ? entry.correct + entry.wrong : 0;
    },

    /**
     * Reset all counts to zero.
     */
    reset() {
      for (const entry of stats.values()) {
        entry.correct = 0;
        entry.wrong = 0;
      }
    },
  };
}