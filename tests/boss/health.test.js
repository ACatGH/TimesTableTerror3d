// Tests for boss health logic (Milestone 5, issue #40).
//
// These prove the acceptance criteria:
//   - each correct answer reduces health by the configured chunk (via
//     applyAnswerResult, the production seam)
//   - health stops at 0 (never goes below)
//   - a wrong answer does not reduce boss health (via applyAnswerResult)
//   - isDefeated() returns true when health is 0
//   - validation rejects invalid inputs (including negative/NaN amounts)
import { describe, it, expect } from 'vitest';
import { createBossHealth, applyAnswerResult, applyAnswerResultWithHearts } from '../../src/boss/health.js';
import { createHearts } from '../../src/boss/hearts.js';
import { generateQuestion } from '../../src/engine/questions.js';
import { createSeededRng } from '../../src/engine/rng.js';

describe('createBossHealth', () => {
  describe('validation', () => {
    it('throws when maxHealth is missing', () => {
      expect(() => createBossHealth({ chunk: 10 })).toThrow(/positive integer/);
    });

    it('throws when chunk is missing', () => {
      expect(() => createBossHealth({ maxHealth: 100 })).toThrow(/positive integer/);
    });

    it('throws when maxHealth is zero', () => {
      expect(() => createBossHealth({ maxHealth: 0, chunk: 10 })).toThrow(/positive integer/);
    });

    it('throws when maxHealth is negative', () => {
      expect(() => createBossHealth({ maxHealth: -10, chunk: 10 })).toThrow(/positive integer/);
    });

    it('throws when maxHealth is not an integer', () => {
      expect(() => createBossHealth({ maxHealth: 10.5, chunk: 10 })).toThrow(/positive integer/);
    });

    it('throws when chunk is zero', () => {
      expect(() => createBossHealth({ maxHealth: 100, chunk: 0 })).toThrow(/positive integer/);
    });

    it('throws when chunk is negative', () => {
      expect(() => createBossHealth({ maxHealth: 100, chunk: -10 })).toThrow(/positive integer/);
    });

    it('throws when chunk is not an integer', () => {
      expect(() => createBossHealth({ maxHealth: 100, chunk: 5.5 })).toThrow(/positive integer/);
    });
  });

  describe('initial state', () => {
    it('starts at maxHealth', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      expect(boss.getHealth()).toBe(100);
    });

    it('reports the correct maxHealth', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      expect(boss.getMaxHealth()).toBe(100);
    });

    it('reports the correct chunk', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      expect(boss.getChunk()).toBe(25);
    });

    it('is not defeated at full health', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      expect(boss.isDefeated()).toBe(false);
    });
  });

  describe('takeDamage validation', () => {
    it('throws when amount is negative', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      expect(() => boss.takeDamage(-10)).toThrow(/non-negative integer/);
    });

    it('throws when amount is NaN', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      expect(() => boss.takeDamage(NaN)).toThrow(/non-negative integer/);
    });

    it('throws when amount is a float', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      expect(() => boss.takeDamage(5.5)).toThrow(/non-negative integer/);
    });

    it('throws when amount is a string', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      expect(() => boss.takeDamage('10')).toThrow(/non-negative integer/);
    });

    it('throws when amount is Infinity', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      expect(() => boss.takeDamage(Infinity)).toThrow(/non-negative integer/);
    });

    it('does not throw when amount is 0', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      expect(() => boss.takeDamage(0)).not.toThrow();
      expect(boss.getHealth()).toBe(100);
    });

    it('health is unchanged after a failed takeDamage call', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      expect(() => boss.takeDamage(-10)).toThrow();
      expect(boss.getHealth()).toBe(100);
    });
  });

  describe('damage', () => {
    it('reduces health by the chunk when no amount is given', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      boss.takeDamage();
      expect(boss.getHealth()).toBe(75);
    });

    it('reduces health by the given amount', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      boss.takeDamage(30);
      expect(boss.getHealth()).toBe(70);
    });

    it('applies multiple chunks correctly', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      boss.takeDamage();
      expect(boss.getHealth()).toBe(75);
      boss.takeDamage();
      expect(boss.getHealth()).toBe(50);
      boss.takeDamage();
      expect(boss.getHealth()).toBe(25);
      boss.takeDamage();
      expect(boss.getHealth()).toBe(0);
    });

    it('health never goes below 0', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      boss.takeDamage();
      boss.takeDamage();
      boss.takeDamage();
      boss.takeDamage(); // health is 0
      boss.takeDamage(); // extra damage should not go below 0
      expect(boss.getHealth()).toBe(0);
    });

    it('health stops at 0 with large damage', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      boss.takeDamage(200); // more than maxHealth
      expect(boss.getHealth()).toBe(0);
    });

    it('isDefeated returns true when health is 0', () => {
      const boss = createBossHealth({ maxHealth: 50, chunk: 25 });
      expect(boss.isDefeated()).toBe(false);
      boss.takeDamage();
      expect(boss.isDefeated()).toBe(false); // 25 remaining
      boss.takeDamage();
      expect(boss.isDefeated()).toBe(true); // 0 remaining
    });

    it('isDefeated returns false when health is above 0', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      boss.takeDamage();
      expect(boss.isDefeated()).toBe(false);
    });
  });

  describe('reset', () => {
    it('resets health to maxHealth', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      boss.takeDamage();
      boss.takeDamage();
      expect(boss.getHealth()).toBe(50);
      boss.reset();
      expect(boss.getHealth()).toBe(100);
    });

    it('resets isDefeated to false', () => {
      const boss = createBossHealth({ maxHealth: 50, chunk: 25 });
      boss.takeDamage();
      boss.takeDamage();
      expect(boss.isDefeated()).toBe(true);
      boss.reset();
      expect(boss.isDefeated()).toBe(false);
    });

    it('can be called when health is already full (no-op)', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      boss.reset();
      expect(boss.getHealth()).toBe(100);
    });

    it('works after multiple damage events', () => {
      const boss = createBossHealth({ maxHealth: 200, chunk: 50 });
      boss.takeDamage(100);
      boss.takeDamage(50);
      expect(boss.getHealth()).toBe(50);
      boss.reset();
      expect(boss.getHealth()).toBe(200);
    });
  });
});

describe('applyAnswerResult', () => {
  it('returns true and deals damage when the answer is correct', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
    const rng = createSeededRng(42);
    const question = generateQuestion(rng, { tables: [7] });

    const result = applyAnswerResult(boss, question, question.answer);
    expect(result).toBe(true);
    expect(boss.getHealth()).toBe(75);
  });

  it('returns false and does not deal damage when the answer is wrong', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
    const rng = createSeededRng(42);
    const question = generateQuestion(rng, { tables: [7] });

    const result = applyAnswerResult(boss, question, question.answer + 1);
    expect(result).toBe(false);
    expect(boss.getHealth()).toBe(100); // health unchanged
  });

  it('multiple correct answers reduce health by chunk each time', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 20 });
    const rng = createSeededRng(99);

    for (let i = 0; i < 5; i++) {
      const question = generateQuestion(rng, { tables: [3, 5, 7] });
      const result = applyAnswerResult(boss, question, question.answer);
      expect(result).toBe(true);
    }
    expect(boss.getHealth()).toBe(0);
    expect(boss.isDefeated()).toBe(true);
  });

  it('mix of correct and wrong answers: only correct ones deal damage', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
    const rng = createSeededRng(123);

    // Correct answer
    let q = generateQuestion(rng, { tables: [4] });
    expect(applyAnswerResult(boss, q, q.answer)).toBe(true);
    expect(boss.getHealth()).toBe(75);

    // Wrong answer
    q = generateQuestion(rng, { tables: [4] });
    expect(applyAnswerResult(boss, q, q.answer + 1)).toBe(false);
    expect(boss.getHealth()).toBe(75); // no damage

    // Correct answer again
    q = generateQuestion(rng, { tables: [4] });
    expect(applyAnswerResult(boss, q, q.answer)).toBe(true);
    expect(boss.getHealth()).toBe(50);

    // Wrong answer again
    q = generateQuestion(rng, { tables: [4] });
    expect(applyAnswerResult(boss, q, q.answer - 1)).toBe(false);
    expect(boss.getHealth()).toBe(50); // no damage
  });

  it('health reaches 0 after enough correct answers and stops', () => {
    const boss = createBossHealth({ maxHealth: 60, chunk: 20 });
    const rng = createSeededRng(77);

    // 3 correct answers = 60 damage = defeated
    for (let i = 0; i < 3; i++) {
      const q = generateQuestion(rng, { tables: [6] });
      expect(applyAnswerResult(boss, q, q.answer)).toBe(true);
    }
    expect(boss.getHealth()).toBe(0);
    expect(boss.isDefeated()).toBe(true);

    // Extra correct answer should not go below 0
    const q = generateQuestion(rng, { tables: [6] });
    expect(applyAnswerResult(boss, q, q.answer)).toBe(true);
    expect(boss.getHealth()).toBe(0);
  });

  it('wrong answers never reduce health even after many attempts', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
    const rng = createSeededRng(555);

    for (let i = 0; i < 20; i++) {
      const q = generateQuestion(rng, { tables: [2, 3, 4, 5] });
      const result = applyAnswerResult(boss, q, q.answer + 1);
      expect(result).toBe(false);
    }
    expect(boss.getHealth()).toBe(100); // never damaged
  });

  it('uses the configured chunk, not a hardcoded value', () => {
    const boss = createBossHealth({ maxHealth: 200, chunk: 50 });
    const q = { text: '5 x 5 = ?', answer: 25, kind: 'multiplication' };

    applyAnswerResult(boss, q, 25);
    expect(boss.getHealth()).toBe(150); // 200 - 50 = 150

    applyAnswerResult(boss, q, 25);
    expect(boss.getHealth()).toBe(100); // 150 - 50 = 100
  });

  it('does not damage when the question has a non-integer answer', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
    // checkAnswer returns false for malformed questions
    const result = applyAnswerResult(boss, { answer: 'x' }, 10);
    expect(result).toBe(false);
    expect(boss.getHealth()).toBe(100);
  });
});

describe('applyAnswerResultWithHearts', () => {
  it('returns correct: true and heartsLost: false on a correct answer', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
    const hearts = createHearts();
    const rng = createSeededRng(42);
    const question = generateQuestion(rng, { tables: [7] });

    const result = applyAnswerResultWithHearts(boss, hearts, question, question.answer);
    expect(result.correct).toBe(true);
    expect(result.heartsLost).toBe(false);
    expect(boss.getHealth()).toBe(75);
    expect(hearts.getHearts()).toBe(3); // hearts unchanged
  });

  it('returns correct: false and heartsLost: true on a wrong answer', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
    const hearts = createHearts();
    const rng = createSeededRng(42);
    const question = generateQuestion(rng, { tables: [7] });

    const result = applyAnswerResultWithHearts(boss, hearts, question, question.answer + 1);
    expect(result.correct).toBe(false);
    expect(result.heartsLost).toBe(true);
    expect(boss.getHealth()).toBe(100); // boss health unchanged
    expect(hearts.getHearts()).toBe(2); // one heart lost
  });

  it('removes exactly one heart per wrong answer', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
    const hearts = createHearts();
    const rng = createSeededRng(99);

    for (let i = 0; i < 3; i++) {
      const question = generateQuestion(rng, { tables: [3, 5, 7] });
      const result = applyAnswerResultWithHearts(boss, hearts, question, question.answer + 1);
      expect(result.correct).toBe(false);
      expect(result.heartsLost).toBe(true);
    }
    expect(hearts.getHearts()).toBe(0);
  });

  it('does not remove hearts on correct answers', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
    const hearts = createHearts();
    const rng = createSeededRng(123);

    for (let i = 0; i < 4; i++) {
      const question = generateQuestion(rng, { tables: [4] });
      const result = applyAnswerResultWithHearts(boss, hearts, question, question.answer);
      expect(result.correct).toBe(true);
      expect(result.heartsLost).toBe(false);
    }
    expect(hearts.getHearts()).toBe(3); // hearts unchanged
    expect(boss.getHealth()).toBe(0); // boss defeated
  });

  it('mix of correct and wrong answers: hearts and health update correctly', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
    const hearts = createHearts();
    const rng = createSeededRng(456);

    // Correct answer
    let q = generateQuestion(rng, { tables: [6] });
    expect(applyAnswerResultWithHearts(boss, hearts, q, q.answer).correct).toBe(true);
    expect(boss.getHealth()).toBe(75);
    expect(hearts.getHearts()).toBe(3);

    // Wrong answer
    q = generateQuestion(rng, { tables: [6] });
    expect(applyAnswerResultWithHearts(boss, hearts, q, q.answer + 1).heartsLost).toBe(true);
    expect(boss.getHealth()).toBe(75); // no damage
    expect(hearts.getHearts()).toBe(2); // one heart lost

    // Correct answer again
    q = generateQuestion(rng, { tables: [6] });
    expect(applyAnswerResultWithHearts(boss, hearts, q, q.answer).correct).toBe(true);
    expect(boss.getHealth()).toBe(50);
    expect(hearts.getHearts()).toBe(2); // hearts unchanged

    // Wrong answer again
    q = generateQuestion(rng, { tables: [6] });
    expect(applyAnswerResultWithHearts(boss, hearts, q, q.answer - 1).heartsLost).toBe(true);
    expect(hearts.getHearts()).toBe(1); // one more heart lost
  });

  it('isGameOver becomes true after 3 wrong answers', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
    const hearts = createHearts();
    const rng = createSeededRng(789);

    for (let i = 0; i < 3; i++) {
      const q = generateQuestion(rng, { tables: [8] });
      applyAnswerResultWithHearts(boss, hearts, q, q.answer + 1);
    }
    expect(hearts.isGameOver()).toBe(true);
  });

  it('hearts can be refilled after game over', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
    const hearts = createHearts();
    const rng = createSeededRng(101);

    // Lose all hearts
    for (let i = 0; i < 3; i++) {
      const q = generateQuestion(rng, { tables: [9] });
      applyAnswerResultWithHearts(boss, hearts, q, q.answer + 1);
    }
    expect(hearts.isGameOver()).toBe(true);

    // Refill hearts (simulating retry)
    hearts.refill();
    expect(hearts.isGameOver()).toBe(false);
    expect(hearts.getHearts()).toBe(3);

    // Boss health is unchanged (progress not lost)
    expect(boss.getHealth()).toBe(100);
  });

  it('boss health can be reset after game over (full restart)', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
    const hearts = createHearts();
    const rng = createSeededRng(202);

    // Deal some damage to the boss
    const q1 = generateQuestion(rng, { tables: [7] });
    applyAnswerResultWithHearts(boss, hearts, q1, q1.answer);
    expect(boss.getHealth()).toBe(75);

    // Lose all hearts
    for (let i = 0; i < 3; i++) {
      const q = generateQuestion(rng, { tables: [8] });
      applyAnswerResultWithHearts(boss, hearts, q, q.answer + 1);
    }
    expect(hearts.isGameOver()).toBe(true);
    expect(boss.getHealth()).toBe(75); // boss still damaged

    // Full restart: refill hearts AND reset boss health
    hearts.refill();
    boss.reset();
    expect(hearts.getHearts()).toBe(3);
    expect(boss.getHealth()).toBe(100); // boss health reset to full
    expect(hearts.isGameOver()).toBe(false);
    expect(boss.isDefeated()).toBe(false);
  });
});