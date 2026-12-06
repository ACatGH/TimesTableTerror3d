// Integration tests for reset progress through the save layer (M9, issue #53).
//
// These prove:
//   - A confirmed reset through the save layer clears the saved state
//   - An unconfirmed reset (no resetProgress call) does nothing
import { describe, it, expect, beforeEach } from 'vitest';
import { save, load, resetProgress, SAVE_KEY } from '../../src/save/index.js';

describe('reset progress integration (M9)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('confirmed reset clears the saved state', () => {
    // Save some progress.
    save({
      hero: 'chickaletta',
      unlockedWorlds: [1, 2, 3],
      coins: 42,
      tableStats: { 7: { correct: 5, wrong: 2 } },
    });

    // Verify the save exists.
    const before = load();
    expect(before).not.toBeNull();
    expect(before.hero).toBe('chickaletta');
    expect(before.coins).toBe(42);

    // Perform the reset (as would happen after parent confirmation).
    resetProgress();

    // Verify the save is gone.
    const after = load();
    expect(after).toBeNull();
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('unconfirmed reset (no resetProgress call) does nothing', () => {
    // Save some progress.
    save({
      hero: 'rubarb',
      unlockedWorlds: [1],
      coins: 10,
      tableStats: {},
    });

    // Verify the save exists.
    const before = load();
    expect(before).not.toBeNull();

    // Do NOT call resetProgress — the parent did not confirm.
    // The save should still be there.
    const after = load();
    expect(after).not.toBeNull();
    expect(after.hero).toBe('rubarb');
    expect(after.coins).toBe(10);
  });

  it('reset clears all state fields', () => {
    save({
      hero: 'rubarb',
      unlockedWorlds: [1, 2, 3, 4, 5, 6],
      coins: 999,
      tableStats: {
        1: { correct: 10, wrong: 0 },
        2: { correct: 8, wrong: 2 },
        3: { correct: 5, wrong: 5 },
      },
    });

    resetProgress();

    // Everything should be gone.
    expect(load()).toBeNull();
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('can save again after a reset', () => {
    save({ hero: 'rubarb', unlockedWorlds: [1, 2], coins: 10, tableStats: {} });
    resetProgress();

    // Save new progress after reset.
    save({ hero: 'chickaletta', unlockedWorlds: [1], coins: 0, tableStats: {} });

    const loaded = load();
    expect(loaded).not.toBeNull();
    expect(loaded.hero).toBe('chickaletta');
    expect(loaded.coins).toBe(0);
  });
});