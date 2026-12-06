// Tests for resetProgress (Milestone 9, issue #53).
//
// These prove:
//   - resetProgress() removes the save key from localStorage
//   - resetProgress() returns true on success
//   - resetProgress() does not throw when localStorage is unavailable
//   - After resetProgress(), load() returns null
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { save, load, resetProgress, SAVE_KEY } from '../../src/save/index.js';

describe('resetProgress (M9)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('removes the save key from localStorage', () => {
    save({ hero: 'rubarb', unlockedWorlds: [1, 2], coins: 10, tableStats: {} });
    expect(localStorage.getItem(SAVE_KEY)).not.toBeNull();

    resetProgress();

    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('returns true on success', () => {
    save({ hero: 'chickaletta', unlockedWorlds: [1], coins: 5, tableStats: {} });
    const result = resetProgress();
    expect(result).toBe(true);
  });

  it('returns true when the key is already absent', () => {
    // No save exists yet.
    const result = resetProgress();
    expect(result).toBe(true);
  });

  it('does not throw when localStorage is unavailable', () => {
    const original = globalThis.localStorage;
    // Simulate localStorage being unavailable.
    Object.defineProperty(globalThis, 'localStorage', {
      value: undefined,
      configurable: true,
      writable: true,
    });

    expect(() => resetProgress()).not.toThrow();

    // Restore.
    Object.defineProperty(globalThis, 'localStorage', {
      value: original,
      configurable: true,
      writable: true,
    });
  });

  it('returns false when localStorage is unavailable', () => {
    const original = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      value: undefined,
      configurable: true,
      writable: true,
    });

    const result = resetProgress();
    expect(result).toBe(false);

    Object.defineProperty(globalThis, 'localStorage', {
      value: original,
      configurable: true,
      writable: true,
    });
  });

  it('after resetProgress(), load() returns null', () => {
    save({ hero: 'rubarb', unlockedWorlds: [1, 2, 3], coins: 42, tableStats: {} });
    expect(load()).not.toBeNull();

    resetProgress();

    expect(load()).toBeNull();
  });

  it('does not call fetch during resetProgress', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    save({ hero: null, unlockedWorlds: [1], coins: 0, tableStats: {} });
    resetProgress();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('does not call XMLHttpRequest during resetProgress', () => {
    const xhrSpy = vi.spyOn(globalThis, 'XMLHttpRequest');
    save({ hero: null, unlockedWorlds: [1], coins: 0, tableStats: {} });
    resetProgress();
    expect(xhrSpy).not.toHaveBeenCalled();
    xhrSpy.mockRestore();
  });
});