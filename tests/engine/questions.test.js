// Tests for the shared question engine (issue #35, M4).
//
// These prove the acceptance criteria:
//   - every answer for tables 1..11 is correct, including missing-factor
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
  // Criterion 1 (issue #35): prove the t x m property exhaustively across many
  // seeds, and that every factor 1..12 is reachable for each table. Fixed seeds
  // keep the test deterministic (no flakiness).
  const SEED_COUNT = 200; // "many seeds", per the acceptance criterion
  const DRAWS_PER_SEED = 6; // each seed explores the 12-factor range

  describe('multiplication questions for every table 1..11', () => {
    for (let t = 1; t <= 11; t++) {
      it(`table ${t}: correct across ${SEED_COUNT} seeds and all 12 factors reached`, () => {
        const seenFactors = new Set();
        for (let seed = 1; seed <= SEED_COUNT; seed++) {
          const rng = createSeededRng(seed);
          for (let i = 0; i < DRAWS_PER_SEED; i++) {
            const q = generateQuestion(rng, { tables: [t] });
            expect(q.kind).toBe(QUESTION_KINDS.MULTIPLICATION);

            // Text must be exactly "t x m = ?".
            const match = q.text.match(/^(\d+) x (\d+) = \?$/);
            expect(match, `text "${q.text}" should be "t x m = ?"`).not.toBeNull();
            const textTable = Number(match[1]);
            const textFactor = Number(match[2]);

            expect(textTable).toBe(t);
            expect(textFactor).toBeGreaterThanOrEqual(MIN_FACTOR);
            expect(textFactor).toBeLessThanOrEqual(MAX_FACTOR);
            // The answer must equal the product shown in the text.
            expect(q.answer).toBe(textTable * textFactor);
            expect(Number.isInteger(q.answer)).toBe(true);

            seenFactors.add(textFactor);
          }
        }
        // Every factor 1..12 must be reachable for this table.
        for (let m = MIN_FACTOR; m <= MAX_FACTOR; m++) {
          expect(seenFactors.has(m), `factor ${m} never appeared for table ${t}`).toBe(true);
        }
        expect(seenFactors.size).toBe(MAX_FACTOR - MIN_FACTOR + 1);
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

    it('produce "t x ? = p" with the missing factor as the answer, for every table', () => {
      for (let t = 1; t <= 11; t++) {
        const rng = createSeededRng(t * 7919 + 3);
        for (let i = 0; i < 40; i++) {
          const q = generateQuestion(rng, { tables: [t], missingFactor: true });
          expect(q.kind).toBe(QUESTION_KINDS.MISSING_FACTOR);

          const match = q.text.match(/^(\d+) x \? = (\d+)$/);
          expect(match, `text "${q.text}" should be "t x ? = p"`).not.toBeNull();
          const known = Number(match[1]);
          const product = Number(match[2]);

          expect(known).toBe(t);
          // The answer is the missing factor: known * answer === product.
          expect(Number.isInteger(q.answer)).toBe(true);
          expect(q.answer).toBeGreaterThanOrEqual(MIN_FACTOR);
          expect(q.answer).toBeLessThanOrEqual(MAX_FACTOR);
          expect(known * q.answer).toBe(product);
        }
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
