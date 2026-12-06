// The one shared question engine (issue #35, M4).
//
// Every question in the game is created here and every answer is checked here,
// so no answer is hard-coded anywhere else. The engine decides neither which
// tables appear in which world (the difficulty curve, owned by the level code)
// nor when missing-factor questions start (M7 turns them on from World 4);
// callers pass that in through options.
//
// Pure module: no imports, no runtime dependencies.

// The times tables the game supports. The vision caps practice at table 11;
// "tables above 11" are out of scope.
const MIN_TABLE = 1;
const MAX_TABLE = 11;

// The other factor in a question runs from 1 to 12 (standard times tables),
// so the largest answer is 11 x 12 = 132, which fits the number pad.
const MIN_FACTOR = 1;
const MAX_FACTOR = 12;

// The two kinds of question the engine can produce.
export const QUESTION_KINDS = {
  MULTIPLICATION: 'multiplication',
  MISSING_FACTOR: 'missing-factor',
};

// Default tables: every table the game supports, 1..11.
const DEFAULT_TABLES = [];
for (let t = MIN_TABLE; t <= MAX_TABLE; t += 1) {
  DEFAULT_TABLES.push(t);
}

/**
 * Validate and normalise the `tables` option.
 *
 * @param {number[]|undefined} tables
 * @returns {number[]} the tables to draw from
 * @throws {Error} when the option is present but not a non-empty array of
 *   integers in 1..11
 */
function resolveTables(tables) {
  if (tables === undefined) {
    return DEFAULT_TABLES;
  }
  if (!Array.isArray(tables) || tables.length === 0) {
    throw new Error('generateQuestion: options.tables must be a non-empty array of table numbers');
  }
  for (const t of tables) {
    if (!Number.isInteger(t) || t < MIN_TABLE || t > MAX_TABLE) {
      throw new Error(
        `generateQuestion: options.tables must contain integers from ${MIN_TABLE} to ${MAX_TABLE}, but got ${t}`,
      );
    }
  }
  return tables;
}

/**
 * Generate one question.
 *
 * @param {() => number} rng  a seeded RNG returning floats in [0, 1)
 * @param {object} [options]
 * @param {number[]} [options.tables]  tables to draw from (default 1..11)
 * @param {boolean} [options.missingFactor]  when true, the unknown factor is
 *   the answer (e.g. "6 x ? = 42"); off by default
 * @param {number[]} [options.weights]  per-table weights for weighted selection
 *   (same length as tables); when omitted, tables are drawn uniformly
 * @returns {{ text: string, answer: number, kind: string }}
 */
export function generateQuestion(rng, options = {}) {
  const tables = resolveTables(options.tables);

  // Pick a table: weighted if weights are provided, uniform otherwise.
  let table;
  if (options.weights !== undefined) {
    const weights = options.weights;
    if (!Array.isArray(weights) || weights.length !== tables.length) {
      throw new Error(
        'generateQuestion: options.weights must be an array of the same length as options.tables',
      );
    }
    for (const w of weights) {
      if (!Number.isFinite(w) || w < 0) {
        throw new Error('generateQuestion: options.weights must be non-negative finite numbers');
      }
    }
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    if (totalWeight <= 0) {
      throw new Error('generateQuestion: options.weights must have a positive total');
    }
    const roll = rng() * totalWeight;
    let cumulative = 0;
    for (let i = 0; i < tables.length; i++) {
      cumulative += weights[i];
      if (roll < cumulative) {
        table = tables[i];
        break;
      }
    }
    // Fallback for floating-point edge cases: pick the last table.
    if (table === undefined) {
      table = tables[tables.length - 1];
    }
  } else {
    table = tables[Math.floor(rng() * tables.length)];
  }

  const factor = MIN_FACTOR + Math.floor(rng() * (MAX_FACTOR - MIN_FACTOR + 1));
  const product = table * factor;

  if (options.missingFactor === true) {
    return {
      text: `${table} x ? = ${product}`,
      answer: factor,
      kind: QUESTION_KINDS.MISSING_FACTOR,
    };
  }

  return {
    text: `${table} x ${factor} = ?`,
    answer: product,
    kind: QUESTION_KINDS.MULTIPLICATION,
  };
}

/**
 * The only place an answer is compared (issue #35, M4).
 *
 * Returns true only when `value` is an integer that is exactly equal to the
 * question's answer. Strings, floats, null, undefined, NaN and malformed or
 * missing questions all return false; this function never throws.
 *
 * @param {{ answer: number }} question
 * @param {unknown} value
 * @returns {boolean}
 */
export function checkAnswer(question, value) {
  if (!question || !Number.isInteger(question.answer)) {
    return false;
  }
  return Number.isInteger(value) && value === question.answer;
}
