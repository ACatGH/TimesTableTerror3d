// Tests for progress saving and loading (Milestone 9, issue #52).
//
// These prove the acceptance criteria:
//   - save() and load() round-trip restores all state fields exactly
//   - an unknown version starts clean without throwing (load returns null)
//   - an older version starts clean without throwing (load returns null)
//   - missing key returns null without throwing
//   - corrupt JSON returns null without throwing
//   - no network calls (fetch/XHR) are made during save or load
//   - load() returns a deep copy independent of subsequent loads
//   - save() overwrites a previous save cleanly
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { save, load, SAVE_VERSION, SAVE_KEY } from '../../src/save/index.js';

describe('save and load (M9)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  // ---------------------------------------------------------------------------
  // Round-trip
  // ---------------------------------------------------------------------------

  describe('round-trip', () => {
    it('saves and restores all state fields exactly', () => {
      const state = {
        hero: 'chickaletta',
        unlockedWorlds: [1, 2, 3],
        coins: 42,
        tableStats: {
          7: { correct: 5, wrong: 2 },
          8: { correct: 3, wrong: 0 },
        },
      };

      save(state);
      const loaded = load();

      expect(loaded).not.toBeNull();
      expect(loaded.hero).toBe('chickaletta');
      expect(loaded.unlockedWorlds).toEqual([1, 2, 3]);
      expect(loaded.coins).toBe(42);
      expect(loaded.tableStats).toEqual({
        7: { correct: 5, wrong: 2 },
        8: { correct: 3, wrong: 0 },
      });
    });

    it('round-trips a minimal state (null hero, no stats)', () => {
      const state = { hero: null, unlockedWorlds: [1], coins: 0, tableStats: {} };
      save(state);
      const loaded = load();

      expect(loaded).not.toBeNull();
      expect(loaded.hero).toBeNull();
      expect(loaded.unlockedWorlds).toEqual([1]);
      expect(loaded.coins).toBe(0);
      expect(loaded.tableStats).toEqual({});
    });

    it('overwrites a previous save cleanly', () => {
      save({ hero: 'rubarb', unlockedWorlds: [1, 2], coins: 10, tableStats: {} });
      save({ hero: 'chickaletta', unlockedWorlds: [1, 2, 3], coins: 99, tableStats: {} });

      const loaded = load();
      expect(loaded.hero).toBe('chickaletta');
      expect(loaded.unlockedWorlds).toEqual([1, 2, 3]);
      expect(loaded.coins).toBe(99);
    });
  });

  // ---------------------------------------------------------------------------
  // Version handling
  // ---------------------------------------------------------------------------

  describe('version handling', () => {
    it('stores the current schema version in the envelope', () => {
      save({ hero: null, unlockedWorlds: [1], coins: 0, tableStats: {} });
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY));
      expect(raw.version).toBe(SAVE_VERSION);
    });

    it('returns null for an unknown (future) version without throwing', () => {
      const future = JSON.stringify({
        version: 999,
        hero: 'rubarb',
        unlockedWorlds: [1, 2, 3, 4, 5, 6],
        coins: 100,
        tableStats: {},
      });
      localStorage.setItem(SAVE_KEY, future);

      expect(() => load()).not.toThrow();
      expect(load()).toBeNull();
    });

    it('returns null for an older version without throwing', () => {
      const old = JSON.stringify({
        version: 0,
        hero: 'chickaletta',
        unlockedWorlds: [1],
        coins: 5,
        tableStats: {},
      });
      localStorage.setItem(SAVE_KEY, old);

      expect(() => load()).not.toThrow();
      expect(load()).toBeNull();
    });

    it('returns null when version field is missing', () => {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ hero: null, coins: 0 }));
      expect(load()).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // Missing and corrupt data
  // ---------------------------------------------------------------------------

  describe('missing and corrupt data', () => {
    it('returns null when the key is missing', () => {
      expect(load()).toBeNull();
    });

    it('returns null for corrupt JSON without throwing', () => {
      localStorage.setItem(SAVE_KEY, 'not valid json {{{');
      expect(() => load()).not.toThrow();
      expect(load()).toBeNull();
    });

    it('returns null when the stored value is not an object', () => {
      localStorage.setItem(SAVE_KEY, JSON.stringify('a string'));
      expect(load()).toBeNull();
    });

    it('returns null when the stored value is null', () => {
      localStorage.setItem(SAVE_KEY, JSON.stringify(null));
      expect(load()).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // Deep copy independence
  // ---------------------------------------------------------------------------

  describe('deep copy independence', () => {
    it('mutating the loaded state does not affect subsequent loads', () => {
      const state = {
        hero: 'rubarb',
        unlockedWorlds: [1, 2],
        coins: 10,
        tableStats: { 7: { correct: 3, wrong: 1 } },
      };
      save(state);

      const first = load();
      // Mutate the loaded object.
      first.unlockedWorlds.push(99);
      first.coins = 9999;
      first.tableStats[7].correct = 9999;
      first.tableStats[99] = { correct: 1, wrong: 0 };

      const second = load();
      expect(second.unlockedWorlds).toEqual([1, 2]);
      expect(second.coins).toBe(10);
      expect(second.tableStats[7].correct).toBe(3);
      expect(second.tableStats[99]).toBeUndefined();
    });
  });

  // ---------------------------------------------------------------------------
  // No network calls
  // ---------------------------------------------------------------------------

  describe('no network calls', () => {
    it('does not call fetch during save or load', () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      save({ hero: null, unlockedWorlds: [1], coins: 0, tableStats: {} });
      load();
      expect(fetchSpy).not.toHaveBeenCalled();
      fetchSpy.mockRestore();
    });

    it('does not call XMLHttpRequest during save or load', () => {
      const xhrSpy = vi.spyOn(globalThis, 'XMLHttpRequest');
      save({ hero: null, unlockedWorlds: [1], coins: 0, tableStats: {} });
      load();
      expect(xhrSpy).not.toHaveBeenCalled();
      xhrSpy.mockRestore();
    });
  });

  // ---------------------------------------------------------------------------
  // SAVE_KEY and SAVE_VERSION exports
  // ---------------------------------------------------------------------------

  describe('exports', () => {
    it('SAVE_KEY is the expected localStorage key', () => {
      expect(SAVE_KEY).toBe('timestableterror3d:save');
    });

    it('SAVE_VERSION is a positive integer', () => {
      expect(Number.isInteger(SAVE_VERSION)).toBe(true);
      expect(SAVE_VERSION).toBeGreaterThan(0);
    });
  });
});