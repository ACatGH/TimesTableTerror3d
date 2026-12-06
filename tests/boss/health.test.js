// Tests for boss health logic (Milestone 5, issue #40).
//
// These prove the acceptance criteria:
//   - each correct answer reduces health by the configured chunk
//   - health stops at 0 (never goes below)
//   - a wrong answer does not reduce boss health (via checkAnswer integration)
//   - isDefeated() returns true when health is 0
//   - validation rejects invalid inputs
import { describe, it, expect } from 'vitest';
import { createBossHealth } from '../../src/boss/health.js';
import { checkAnswer } from '../../src/engine/questions.js';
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

  describe('integration with checkAnswer', () => {
    it('correct answer deals damage to boss health', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      const rng = createSeededRng(42);
      const question = generateQuestion(rng, { tables: [7] });

      // Correct answer
      const correct = checkAnswer(question, question.answer);
      expect(correct).toBe(true);
      if (correct) {
        boss.takeDamage(boss.getChunk());
      }
      expect(boss.getHealth()).toBe(75);
    });

    it('wrong answer does not reduce boss health', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      const rng = createSeededRng(42);
      const question = generateQuestion(rng, { tables: [7] });

      // Wrong answer
      const correct = checkAnswer(question, question.answer + 1);
      expect(correct).toBe(false);
      // Only deal damage if the answer was correct
      if (correct) {
        boss.takeDamage(boss.getChunk());
      }
      expect(boss.getHealth()).toBe(100); // health unchanged
    });

    it('multiple correct answers reduce health by chunk each time', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 20 });
      const rng = createSeededRng(99);

      for (let i = 0; i < 5; i++) {
        const question = generateQuestion(rng, { tables: [3, 5, 7] });
        const correct = checkAnswer(question, question.answer);
        expect(correct).toBe(true);
        if (correct) {
          boss.takeDamage(boss.getChunk());
        }
      }
      expect(boss.getHealth()).toBe(0);
      expect(boss.isDefeated()).toBe(true);
    });

    it('mix of correct and wrong answers: only correct ones deal damage', () => {
      const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
      const rng = createSeededRng(123);

      // Answer correctly
      let q = generateQuestion(rng, { tables: [4] });
      expect(checkAnswer(q, q.answer)).toBe(true);
      boss.takeDamage(boss.getChunk());
      expect(boss.getHealth()).toBe(75);

      // Answer wrong
      q = generateQuestion(rng, { tables: [4] });
      expect(checkAnswer(q, q.answer + 1)).toBe(false);
      // No damage on wrong answer
      expect(boss.getHealth()).toBe(75);

      // Answer correctly again
      q = generateQuestion(rng, { tables: [4] });
      expect(checkAnswer(q, q.answer)).toBe(true);
      boss.takeDamage(boss.getChunk());
      expect(boss.getHealth()).toBe(50);

      // Answer wrong again
      q = generateQuestion(rng, { tables: [4] });
      expect(checkAnswer(q, q.answer - 1)).toBe(false);
      expect(boss.getHealth()).toBe(50);
    });

    it('health reaches 0 after enough correct answers and stops', () => {
      const boss = createBossHealth({ maxHealth: 60, chunk: 20 });
      const rng = createSeededRng(77);

      // 3 correct answers = 60 damage = defeated
      for (let i = 0; i < 3; i++) {
        const q = generateQuestion(rng, { tables: [6] });
        expect(checkAnswer(q, q.answer)).toBe(true);
        boss.takeDamage(boss.getChunk());
      }
      expect(boss.getHealth()).toBe(0);
      expect(boss.isDefeated()).toBe(true);

      // Extra correct answer should not go below 0
      const q = generateQuestion(rng, { tables: [6] });
      expect(checkAnswer(q, q.answer)).toBe(true);
      boss.takeDamage(boss.getChunk());
      expect(boss.getHealth()).toBe(0);
    });
  });
});