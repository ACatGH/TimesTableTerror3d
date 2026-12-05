// Sample tests for the save area (M0 milestone).
// src/save/ has no modules yet; these tests prove the browser storage the
// future save system will use (localStorage) works in the jsdom test
// environment, including the JSON round-trip a save file needs.
import { describe, it, expect, beforeEach } from 'vitest';

describe('localStorage in the test environment', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('stores and reads back string values', () => {
    localStorage.setItem('hero', 'ada');
    expect(localStorage.getItem('hero')).toBe('ada');
  });

  it('overwrites an existing key', () => {
    localStorage.setItem('level', '1');
    localStorage.setItem('level', '2');
    expect(localStorage.getItem('level')).toBe('2');
  });

  it('returns null for missing keys', () => {
    expect(localStorage.getItem('nope')).toBeNull();
  });

  it('removes a single key', () => {
    localStorage.setItem('a', '1');
    localStorage.setItem('b', '2');
    localStorage.removeItem('a');
    expect(localStorage.getItem('a')).toBeNull();
    expect(localStorage.getItem('b')).toBe('2');
  });

  it('clears everything', () => {
    localStorage.setItem('a', '1');
    localStorage.setItem('b', '2');
    localStorage.clear();
    expect(localStorage.length).toBe(0);
  });

  it('round-trips a game state through JSON', () => {
    const state = { level: 2, stars: 14, unlocked: [1, 2], bossBeaten: false };
    localStorage.setItem('timestableterror3d:save', JSON.stringify(state));
    const loaded = JSON.parse(localStorage.getItem('timestableterror3d:save'));
    expect(loaded).toEqual(state);
  });
});
