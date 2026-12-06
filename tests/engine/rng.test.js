// Tests for the shared seeded RNG (issue #35, M4).
//
// The seed-7 sequence is pinned to the values produced by the original inline
// RNG in src/world/level.js, proving the extraction is behaviour-identical.
import { describe, it, expect } from 'vitest';
import { createSeededRng } from '../../src/engine/rng.js';

describe('createSeededRng', () => {
  it('returns a function', () => {
    expect(typeof createSeededRng(7)).toBe('function');
  });

  it('is deterministic: the same seed produces the same sequence', () => {
    const a = createSeededRng(42);
    const b = createSeededRng(42);
    for (let i = 0; i < 20; i++) {
      expect(a()).toBe(b());
    }
  });

  it('produces values in [0, 1)', () => {
    const rng = createSeededRng(123);
    for (let i = 0; i < 200; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('reproduces the original seed-7 sequence from the level code', () => {
    // Pinned from the inline RNG that used to live in src/world/level.js:
    //   let seed = 7;
    //   const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const rng = createSeededRng(7);
    const expected = [
      0.000054784584815979276, 0.9207645170021637, 0.2892372553652326, 0.210550923464145,
      0.7293706618851845, 0.5327143042966325, 0.3293123135014029, 0.7520530180782327,
      0.7550748408562852, 0.5428502715857934,
    ];
    for (const value of expected) {
      expect(rng()).toBe(value);
    }
  });

  it('produces different sequences for different seeds', () => {
    const a = createSeededRng(1);
    const b = createSeededRng(2);
    expect(a()).not.toBe(b());
  });

  it('never sticks at 0 for seed 0', () => {
    const rng = createSeededRng(0);
    const v = rng();
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(1);
  });

  it('handles negative seeds without sticking at 0', () => {
    const rng = createSeededRng(-5);
    const v = rng();
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(1);
  });
});
