// Tests for the star rating config and function (Milestone 10, issue #56).
//
// These prove the acceptance criteria by importing and driving the real
// production code from src/game/stars.js, not copies or mocks.

import { describe, it, expect } from 'vitest';
import { STAR_THRESHOLDS, starsForMistakes } from '../../src/game/stars.js';

describe('STAR_THRESHOLDS', () => {
  it('is a frozen object', () => {
    expect(Object.isFrozen(STAR_THRESHOLDS)).toBe(true);
  });

  it('has THREE and TWO keys', () => {
    expect(STAR_THRESHOLDS).toHaveProperty('THREE');
    expect(STAR_THRESHOLDS).toHaveProperty('TWO');
  });

  it('THREE is 1 (max mistakes for 3 stars)', () => {
    expect(STAR_THRESHOLDS.THREE).toBe(1);
  });

  it('TWO is 3 (max mistakes for 2 stars)', () => {
    expect(STAR_THRESHOLDS.TWO).toBe(3);
  });

  it('cannot be mutated', () => {
    expect(() => {
      STAR_THRESHOLDS.THREE = 99;
    }).toThrow();
  });
});

describe('starsForMistakes', () => {
  it('returns 3 stars for 0 mistakes', () => {
    expect(starsForMistakes(0)).toBe(3);
  });

  it('returns 3 stars for 1 mistake', () => {
    expect(starsForMistakes(1)).toBe(3);
  });

  it('returns 2 stars for 2 mistakes', () => {
    expect(starsForMistakes(2)).toBe(2);
  });

  it('returns 2 stars for 3 mistakes', () => {
    expect(starsForMistakes(3)).toBe(2);
  });

  it('returns 1 star for 4 mistakes', () => {
    expect(starsForMistakes(4)).toBe(1);
  });

  it('returns 1 star for 10 mistakes', () => {
    expect(starsForMistakes(10)).toBe(1);
  });

  it('returns 1 star for 100 mistakes', () => {
    expect(starsForMistakes(100)).toBe(1);
  });

  it('returns 1 star for a very large mistake count', () => {
    expect(starsForMistakes(999)).toBe(1);
  });

  it('throws on negative mistake count', () => {
    expect(() => starsForMistakes(-1)).toThrow(/non-negative integer/);
  });

  it('throws on non-integer mistake count', () => {
    expect(() => starsForMistakes(1.5)).toThrow(/non-negative integer/);
  });

  it('throws on NaN', () => {
    expect(() => starsForMistakes(NaN)).toThrow(/non-negative integer/);
  });

  it('throws on undefined', () => {
    expect(() => starsForMistakes(undefined)).toThrow(/non-negative integer/);
  });

  it('throws on null', () => {
    expect(() => starsForMistakes(null)).toThrow(/non-negative integer/);
  });
});