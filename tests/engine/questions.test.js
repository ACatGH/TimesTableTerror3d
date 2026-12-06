// Tests for the shared question engine (issue #35, M4).
//
// These prove the acceptance criteria:
//   - every (table, factor) pair is checked directly, for both the product
//     ("t x m = ?") and missing-factor ("t x ? = p") forms, across many seeds
//   - checkAnswer accepts only the exact correct integer
//   - question text matches the answer
//   - questions are reproducible from a seeded RNG
import { describe, it, expect } from 'vitest';
import { generateQuestion, checkAnswer, QUESTION_KINDS } from '../../src/engine/questions.js';
import { createSeededRng } from '../../src/engine/rng.js';

// The factor range the engine uses (1..12), mirrored here so the tests can
// check boundaries independently of the implementation.
const MIN_FACTOR = 1;
const MAX_FACTOR = 12;

describe('generateQuestion', () => {
  describe('every (table, factor) pair is checked directly', () => {
    // The engine's full range: tables 1..11 x factors 1..12 = 132 pairs, and
    // both question forms must answer every pair correctly. Each pair is
    // pinned with a single-table draw and a mock rng: call 1 picks the table
    // (any value works with a one-entry list), call 2 picks the factor via
    // 1 + floor(rng() * 12), so returning (m - 0.5) / 12 forces factor m.
    const forceFactorRng = (m) => {
      let calls = 0;
      return () => {
        calls += 1;
        return calls === 1 ? 0 : (m - 0.5) / 12;
      };
    };

    for (let t = 1; t <= 11; t++) {
      it(`table ${t}: all 12 factors answered correctly in both forms`, () => {
        for (let m = MIN_FACTOR; m <= MAX_FACTOR; m++) {
          // Product form: "t x m = ?" must answer t x m.
          const product = generateQuestion(forceFactorRng(m), { tables: [t] });
          expect(product.kind).toBe(QUESTION_KINDS.MULTIPLICATION);
          expect(product.text).toBe(`${t} x ${m} = ?`);
          expect(product.answer).toBe(t * m);
          expect(checkAnswer(product, t * m)).toBe(true);
          expect(checkAnswer(product, t * m + 1)).toBe(false);

          // Missing-factor form: "t x ? = t x m" must answer the factor m.
          const missing = generateQuestion(forceFactorRng(m), {
            tables: [t],
            missingFactor: true,
          });
          expect(missing.kind).toBe(QUESTION_KINDS.MISSING_FACTOR);
          expect(missing.text).toBe(`${t} x ? = ${t * m}`);
          expect(missing.answer).toBe(m);
          expect(checkAnswer(missing, m)).toBe(true);
          // A different wrong integer is rejected (skip t=1, m=1: the product
          // of 1 x 1 is itself the factor, so t * m === m there).
          if (t * m !== m) {
            expect(checkAnswer(missing, t * m)).toBe(false);
          }
        }
      });
    }

    // Statistical cross-check: many fixed seeds x several draws must actually
    // reach every factor for each table in both forms, so no pair goes
    // untested by real seeded runs either.
    const SEED_COUNT = 200;
    const DRAWS_PER_SEED = 6;
    const expectedFactors = Array.from({ length: MAX_FACTOR - MIN_FACTOR + 1 }, (_, i) => i + 1);

    for (let t = 1; t <= 11; t++) {
      it(`table ${t}: seeded runs reach every factor 1..12 in both forms`, () => {
        const seenProduct = new Set();
        const seenMissing = new Set();
        for (let seed = 1; seed <= SEED_COUNT; seed++) {
          for (let i = 0; i < DRAWS_PER_SEED; i++) {
            const rng = createSeededRng(t * 7919 + seed);
            const q = generateQuestion(rng, { tables: [t] });
            seenProduct.add(Number(q.text.match(/^(\d+) x (\d+) = \?$/)[2]));

            const rng2 = createSeededRng(t * 7919 + seed);
            const q2 = generateQuestion(rng2, { tables: [t], missingFactor: true });
            expect(q2.kind).toBe(QUESTION_KINDS.MISSING_FACTOR);
            const match = q2.text.match(/^(\d+) x \? = (\d+)$/);
            expect(match, `text "${q2.text}" should be "t x ? = p"`).not.toBeNull();
            expect(Number(match[1])).toBe(t);
            expect(Number.isInteger(q2.answer)).toBe(true);
            expect(q2.answer).toBeGreaterThanOrEqual(MIN_FACTOR);
            expect(q2.answer).toBeLessThanOrEqual(MAX_FACTOR);
            // The hidden factor is answer: known * answer === product.
            expect(Number(match[1]) * q2.answer).toBe(Number(match[2]));
            seenMissing.add(q2.answer);
          }
        }
        expect([...seenProduct].sort((a, b) => a - b)).toEqual(expectedFactors);
        expect([...seenMissing].sort((a, b) => a - b)).toEqual(expectedFactors);
      });
    }
  });

  it('defaults to tables 1..11 only', () => {
    const rng = createSeededRng(999);
    for (let i = 0; i < 300; i++) {
      const q = generateQuestion(rng);
      const match = q.text.match(/^(\d+) x (\d+) = \?$/);
      expect(match).not.toBeNull();
      const textTable = Number(match[1]);
      expect(textTable).toBeGreaterThanOrEqual(1);
      expect(textTable).toBeLessThanOrEqual(11);
    }
  });

  it('throws a descriptive error on invalid tables', () => {
    const rng = createSeededRng(1);
    expect(() => generateQuestion(rng, { tables: [] })).toThrow(/non-empty array/);
    expect(() => generateQuestion(rng, { tables: [0] })).toThrow(/integers from 1 to 11/);
    expect(() => generateQuestion(rng, { tables: [12] })).toThrow(/integers from 1 to 11/);
    expect(() => generateQuestion(rng, { tables: [1.5] })).toThrow(/integers from 1 to 11/);
    expect(() => generateQuestion(rng, { tables: 'abc' })).toThrow(/non-empty array/);
    expect(() => generateQuestion(rng, { tables: null })).toThrow(/non-empty array/);
  });

  describe('missing-factor questions', () => {
    it('are off by default: kind is multiplication with the product as the unknown', () => {
      const rng = createSeededRng(5);
      for (let i = 0; i < 60; i++) {
        const q = generateQuestion(rng, { tables: [6] });
        expect(q.kind).toBe(QUESTION_KINDS.MULTIPLICATION);
        // Default text ends in "= ?" (product unknown), never "x ? =".
        expect(q.text).toMatch(/^\d+ x \d+ = \?$/);
        expect(q.text).not.toMatch(/x \? =/);
      }
    });

    it('are only enabled by strict true', () => {
      const rng = createSeededRng(3);
      // Truthy but not true must not enable missing-factor.
      const q = generateQuestion(rng, { tables: [6], missingFactor: 1 });
      expect(q.kind).toBe(QUESTION_KINDS.MULTIPLICATION);
      const q2 = generateQuestion(rng, { tables: [6], missingFactor: 'yes' });
      expect(q2.kind).toBe(QUESTION_KINDS.MULTIPLICATION);
    });
  });

  it('is reproducible: the same seed and options give the same sequence', () => {
    const options = { tables: [3, 7], missingFactor: true };
    const a = createSeededRng(2024);
    const b = createSeededRng(2024);
    for (let i = 0; i < 40; i++) {
      expect(generateQuestion(a, options)).toEqual(generateQuestion(b, options));
    }
  });

  it('gives different questions for different seeds', () => {
    const options = { tables: [1, 2, 3, 4, 5] };
    const a = createSeededRng(1);
    const b = createSeededRng(2);
    let differ = false;
    for (let i = 0; i < 20; i++) {
      if (generateQuestion(a, options).text !== generateQuestion(b, options).text) {
        differ = true;
        break;
      }
    }
    expect(differ).toBe(true);
  });

  it('is deterministic with a forced rng (pins the exact output)', () => {
    // rng() === 0 picks the first table and the first factor (1).
    const mockRng = () => 0;
    const q = generateQuestion(mockRng, { tables: [1, 2, 3] });
    expect(q).toEqual({ text: '1 x 1 = ?', answer: 1, kind: 'multiplication' });
  });
});

describe('checkAnswer', () => {
  const question = { text: '7 x 8 = ?', answer: 56, kind: 'multiplication' };

  it('accepts the exact correct integer', () => {
    expect(checkAnswer(question, 56)).toBe(true);
  });

  it('rejects a wrong integer', () => {
    expect(checkAnswer(question, 55)).toBe(false);
    expect(checkAnswer(question, 57)).toBe(false);
  });

  it('rejects a string that looks like the answer', () => {
    expect(checkAnswer(question, '56')).toBe(false);
  });

  it('rejects a float', () => {
    expect(checkAnswer(question, 56.5)).toBe(false);
    expect(checkAnswer(question, 56.1)).toBe(false);
  });

  it('accepts 56.0, which is the integer 56', () => {
    expect(checkAnswer(question, 56.0)).toBe(true);
  });

  it('rejects null, undefined and NaN', () => {
    expect(checkAnswer(question, null)).toBe(false);
    expect(checkAnswer(question, undefined)).toBe(false);
    expect(checkAnswer(question, NaN)).toBe(false);
  });

  it('rejects a missing or malformed question', () => {
    expect(checkAnswer(null, 56)).toBe(false);
    expect(checkAnswer(undefined, 56)).toBe(false);
    expect(checkAnswer({}, 56)).toBe(false);
    expect(checkAnswer({ answer: 'x' }, 56)).toBe(false);
    expect(checkAnswer({ answer: 56.5 }, 56)).toBe(false);
  });

  it('never throws', () => {
    expect(() => checkAnswer(question, 56)).not.toThrow();
    expect(() => checkAnswer(null, null)).not.toThrow();
    expect(() => checkAnswer({}, undefined)).not.toThrow();
    expect(() => checkAnswer(42, 42)).not.toThrow();
  });

  it('works for missing-factor questions too', () => {
    const missing = { text: '6 x ? = 42', answer: 7, kind: 'missing-factor' };
    expect(checkAnswer(missing, 7)).toBe(true);
    expect(checkAnswer(missing, 6)).toBe(false);
    expect(checkAnswer(missing, '7')).toBe(false);
    expect(checkAnswer(missing, 42)).toBe(false);
  });

  it('end-to-end: generated questions are accepted with their own answer only', () => {
    const rng = createSeededRng(31337);
    for (let i = 0; i < 60; i++) {
      const q = generateQuestion(rng, {
        tables: [2, 5, 9],
        missingFactor: i % 2 === 0,
      });
      expect(checkAnswer(q, q.answer)).toBe(true);
      expect(checkAnswer(q, q.answer + 1)).toBe(false);
      expect(checkAnswer(q, q.answer - 1)).toBe(false);
    }
  });
});
