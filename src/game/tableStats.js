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
//
// rankTablesByWrongRate() (Milestone 9, issue #54) is the pure sorting half of
// the parent progress screen: it ranks the same per-table statistics by
// wrong-answer rate so the parent screen can list them worst table first.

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

/**
 * Read one table's { correct, wrong } counts from either stats shape.
 *
 * Accepts the saved shape from src/save/index.js — an object keyed by table
 * number, e.g. { 7: { correct: 5, wrong: 2 } } — or a createTableStats()
 * tracker, which exposes getCorrectCount/getWrongCount. Malformed or missing
 * values are treated as zero so a partial or hand-edited save still renders.
 *
 * @param {object|Function} source  the saved stats object or a stats tracker
 * @param {number|string} table     the table number (object keys are strings)
 * @returns {{ correct: number, wrong: number }}
 */
function readCounts(source, table) {
  // A createTableStats() tracker answers per-table questions directly.
  if (typeof source?.getCorrectCount === 'function' && typeof source?.getWrongCount === 'function') {
    const num = Number(table);
    return { correct: source.getCorrectCount(num), wrong: source.getWrongCount(num) };
  }

  const entry = source?.[table];
  if (!entry || typeof entry !== 'object') {
    return { correct: 0, wrong: 0 };
  }

  const correct = Number.isFinite(entry.correct) ? entry.correct : 0;
  const wrong = Number.isFinite(entry.wrong) ? entry.wrong : 0;
  return {
    correct: correct > 0 ? correct : 0,
    wrong: wrong > 0 ? wrong : 0,
  };
}

/**
 * Rank tables by wrong-answer rate, worst first (Milestone 9, issue #54).
 *
 * This is the pure sorting half of the parent progress screen: it reads the
 * per-table statistics and returns them ordered by the fraction of answers
 * that were wrong, so the caller only has to draw the rows. Sorting is fully
 * deterministic — equal rates are broken by the larger wrong count, then by
 * the lower table number — so the same stats always produce the same order.
 *
 * Wrong-answer rate is wrong / (correct + wrong), which is 0 for a table that
 * has not been attempted yet.
 *
 * @param {object|Function} tableStats
 *   the saved stats object ({ [table]: { correct, wrong } }) or a
 *   createTableStats() tracker
 * @param {number[]} [options.tables]
 *   optional explicit list of tables to rank (needed for a tracker, which has
 *   no enumerable table list); defaults to the object's own keys
 * @returns {Array<{
 *   table: number,
 *   correct: number,
 *   wrong: number,
 *   attempts: number,
 *   wrongRate: number,
 * }>} worst table first
 */
export function rankTablesByWrongRate(tableStats, options = {}) {
  if (!tableStats || typeof tableStats !== 'object') {
    return [];
  }

  // The tables to rank. A createTableStats() tracker answers per-table
  // questions but keeps its table list private, so the caller passes it in
  // through options.tables; otherwise rank the object's own keys.
  const tables = Array.isArray(options.tables)
    ? options.tables
    : Object.keys(tableStats).map(Number);

  const rows = [];
  for (const rawTable of tables) {
    const table = Number(rawTable);
    if (!Number.isInteger(table) || table <= 0) {
      // Ignore anything that is not a table number.
      continue;
    }
    const { correct, wrong } = readCounts(tableStats, table);
    const attempts = correct + wrong;
    rows.push({
      table,
      correct,
      wrong,
      attempts,
      // A table with no attempts has a 0% wrong rate; never divide by zero.
      wrongRate: attempts > 0 ? wrong / attempts : 0,
    });
  }

  // Worst first; break ties deterministically so the order is stable.
  rows.sort((a, b) => {
    if (b.wrongRate !== a.wrongRate) return b.wrongRate - a.wrongRate;
    if (b.wrong !== a.wrong) return b.wrong - a.wrong;
    return a.table - b.table;
  });

  return rows;
}