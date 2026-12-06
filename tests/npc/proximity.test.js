// Tests for the proximity trigger and mini-challenge manager
// (Milestone 6, issue #43).
//
// These prove the acceptance criteria:
//   - the trigger fires only inside the range, and not again while the
//     challenge runs
//   - the challenge length is between 1 and 3 questions
//   - the questions come from the question engine (have text, answer, kind)
import { describe, it, expect } from 'vitest';
import { createProximityTrigger, generateMiniChallenge } from '../../src/npc/proximity.js';
import { createSeededRng } from '../../src/engine/rng.js';

describe('createProximityTrigger', () => {
  it('fires when the hero is within range', () => {
    const trigger = createProximityTrigger({ x: 0, z: 0, range: 3 });
    expect(trigger.check({ x: 1, z: 1 })).toBe(true);
    expect(trigger.check({ x: 0, z: 0 })).toBe(true);
    expect(trigger.check({ x: 2, z: 2 })).toBe(true); // distance ~2.83 < 3
  });

  it('does not fire when the hero is outside range', () => {
    const trigger = createProximityTrigger({ x: 0, z: 0, range: 3 });
    expect(trigger.check({ x: 5, z: 0 })).toBe(false);
    expect(trigger.check({ x: 3.5, z: 0 })).toBe(false);
    expect(trigger.check({ x: 0, z: 10 })).toBe(false);
  });

  it('fires at exactly the range boundary', () => {
    const trigger = createProximityTrigger({ x: 0, z: 0, range: 3 });
    expect(trigger.check({ x: 3, z: 0 })).toBe(true); // exactly at range
    expect(trigger.check({ x: 0, z: 3 })).toBe(true); // exactly at range
  });

  it('does not fire again while a challenge is running', () => {
    const trigger = createProximityTrigger({ x: 0, z: 0, range: 3 });
    trigger.startChallenge();
    expect(trigger.check({ x: 0, z: 0 })).toBe(false);
    expect(trigger.check({ x: 1, z: 1 })).toBe(false);
  });

  it('can fire again after the challenge ends', () => {
    const trigger = createProximityTrigger({ x: 0, z: 0, range: 3 });
    trigger.startChallenge();
    expect(trigger.check({ x: 0, z: 0 })).toBe(false);
    trigger.endChallenge();
    expect(trigger.check({ x: 0, z: 0 })).toBe(true);
  });

  it('isActive returns false initially', () => {
    const trigger = createProximityTrigger({ x: 0, z: 0, range: 3 });
    expect(trigger.isActive()).toBe(false);
  });

  it('isActive returns true after startChallenge', () => {
    const trigger = createProximityTrigger({ x: 0, z: 0, range: 3 });
    trigger.startChallenge();
    expect(trigger.isActive()).toBe(true);
  });

  it('isActive returns false after endChallenge', () => {
    const trigger = createProximityTrigger({ x: 0, z: 0, range: 3 });
    trigger.startChallenge();
    trigger.endChallenge();
    expect(trigger.isActive()).toBe(false);
  });

  it('works with non-zero trigger position', () => {
    const trigger = createProximityTrigger({ x: 10, z: -5, range: 2 });
    expect(trigger.check({ x: 10, z: -5 })).toBe(true); // at the trigger
    expect(trigger.check({ x: 11, z: -5 })).toBe(true); // 1 unit away
    expect(trigger.check({ x: 13, z: -5 })).toBe(false); // 3 units away
  });

  // --- M6 (issue #44): question tracking and onComplete ---

  it('startChallenge accepts a questions option', () => {
    const trigger = createProximityTrigger({ x: 0, z: 0, range: 3 });
    trigger.startChallenge({ questions: 3 });
    expect(trigger.getTotalQuestions()).toBe(3);
    expect(trigger.getQuestionsAnswered()).toBe(0);
  });

  it('startChallenge without questions option defaults to 0', () => {
    const trigger = createProximityTrigger({ x: 0, z: 0, range: 3 });
    trigger.startChallenge();
    expect(trigger.getTotalQuestions()).toBe(0);
    expect(trigger.getQuestionsAnswered()).toBe(0);
  });

  it('recordAnswer increments the answered count', () => {
    const trigger = createProximityTrigger({ x: 0, z: 0, range: 3 });
    trigger.startChallenge({ questions: 3 });
    trigger.recordAnswer();
    expect(trigger.getQuestionsAnswered()).toBe(1);
    trigger.recordAnswer();
    expect(trigger.getQuestionsAnswered()).toBe(2);
  });

  it('recordAnswer does nothing when no challenge is active', () => {
    const trigger = createProximityTrigger({ x: 0, z: 0, range: 3 });
    trigger.recordAnswer();
    expect(trigger.getQuestionsAnswered()).toBe(0);
  });

  it('fires onComplete when all questions are answered', () => {
    let completed = false;
    const trigger = createProximityTrigger({
      x: 0, z: 0, range: 3,
      onComplete: () => { completed = true; },
    });
    trigger.startChallenge({ questions: 2 });
    trigger.recordAnswer();
    expect(completed).toBe(false);
    trigger.recordAnswer();
    expect(completed).toBe(true);
  });

  it('fires onComplete exactly once', () => {
    let count = 0;
    const trigger = createProximityTrigger({
      x: 0, z: 0, range: 3,
      onComplete: () => { count += 1; },
    });
    trigger.startChallenge({ questions: 1 });
    trigger.recordAnswer(); // fires onComplete
    trigger.recordAnswer(); // should NOT fire again
    expect(count).toBe(1);
  });

  it('onComplete is not called if questions are not all answered', () => {
    let completed = false;
    const trigger = createProximityTrigger({
      x: 0, z: 0, range: 3,
      onComplete: () => { completed = true; },
    });
    trigger.startChallenge({ questions: 3 });
    trigger.recordAnswer();
    trigger.recordAnswer();
    expect(completed).toBe(false);
  });

  it('endChallenge resets question tracking', () => {
    const trigger = createProximityTrigger({ x: 0, z: 0, range: 3 });
    trigger.startChallenge({ questions: 2 });
    trigger.recordAnswer();
    trigger.endChallenge();
    expect(trigger.getQuestionsAnswered()).toBe(0);
    expect(trigger.getTotalQuestions()).toBe(0);
  });

  it('after endChallenge, a new challenge can be started and completed', () => {
    let count = 0;
    const trigger = createProximityTrigger({
      x: 0, z: 0, range: 3,
      onComplete: () => { count += 1; },
    });
    trigger.startChallenge({ questions: 1 });
    trigger.recordAnswer();
    expect(count).toBe(1);
    trigger.endChallenge();
    trigger.startChallenge({ questions: 1 });
    trigger.recordAnswer();
    expect(count).toBe(2);
  });
});

describe('generateMiniChallenge', () => {
  it('generates between 1 and 3 questions', () => {
    const rng = createSeededRng(42);
    for (let i = 0; i < 50; i++) {
      const questions = generateMiniChallenge(rng);
      expect(questions.length).toBeGreaterThanOrEqual(1);
      expect(questions.length).toBeLessThanOrEqual(3);
    }
  });

  it('each question is a valid question object from the engine', () => {
    const rng = createSeededRng(123);
    const questions = generateMiniChallenge(rng);
    for (const q of questions) {
      expect(typeof q.text).toBe('string');
      expect(typeof q.answer).toBe('number');
      expect(Number.isInteger(q.answer)).toBe(true);
      expect(typeof q.kind).toBe('string');
      expect(['multiplication', 'missing-factor']).toContain(q.kind);
    }
  });

  it('respects custom min and max question counts', () => {
    const rng = createSeededRng(77);
    for (let i = 0; i < 30; i++) {
      const questions = generateMiniChallenge(rng, { minQuestions: 2, maxQuestions: 3 });
      expect(questions.length).toBeGreaterThanOrEqual(2);
      expect(questions.length).toBeLessThanOrEqual(3);
    }
  });

  it('passes tables option to the question engine', () => {
    const rng = createSeededRng(99);
    const questions = generateMiniChallenge(rng, { tables: [5] });
    for (const q of questions) {
      // All questions should be from table 5 only
      const match = q.text.match(/^(\d+) x/);
      if (match) {
        expect(Number(match[1])).toBe(5);
      }
    }
  });

  it('is reproducible with the same seed', () => {
    const a = createSeededRng(2024);
    const b = createSeededRng(2024);
    const questionsA = generateMiniChallenge(a);
    const questionsB = generateMiniChallenge(b);
    expect(questionsA).toEqual(questionsB);
  });

  it('generates different challenges for different seeds', () => {
    const a = createSeededRng(1);
    const b = createSeededRng(2);
    let differ = false;
    for (let i = 0; i < 20; i++) {
      const qa = generateMiniChallenge(a);
      const qb = generateMiniChallenge(b);
      if (JSON.stringify(qa) !== JSON.stringify(qb)) {
        differ = true;
        break;
      }
    }
    expect(differ).toBe(true);
  });
});