// Tests for world definitions and unlock state (Milestone 5, issue #42).
//
// These prove:
//   - WORLD_DEFS has six worlds in order with correct ids, names and nextIds
//   - World 6 (Sky Castle) has nextId: null
//   - createWorldState starts with only world 1 unlocked
//   - unlockWorld makes a world unlocked
//   - unlocking an already-unlocked world is a no-op
//   - createLevelCompleteEvent fires callbacks with the worldId
//   - isActive returns false before fire and true after

import { describe, it, expect, vi } from 'vitest';
import {
  WORLD_DEFS,
  createWorldState,
  createLevelCompleteEvent,
  getWorldTables,
} from '../../src/levels/worlds.js';

describe('WORLD_DEFS', () => {
  it('has six worlds', () => {
    expect(WORLD_DEFS).toHaveLength(6);
  });

  it('world ids are 1 through 6 in order', () => {
    const ids = WORLD_DEFS.map((w) => w.id);
    expect(ids).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('each world has a name and nextId', () => {
    for (const world of WORLD_DEFS) {
      expect(typeof world.name).toBe('string');
      expect(world.name.length).toBeGreaterThan(0);
      expect(world).toHaveProperty('nextId');
    }
  });

  it('world 6 (Sky Castle) has nextId: null', () => {
    const last = WORLD_DEFS[WORLD_DEFS.length - 1];
    expect(last.id).toBe(6);
    expect(last.nextId).toBeNull();
  });

  it('each world points to the next world id', () => {
    for (let i = 0; i < WORLD_DEFS.length - 1; i++) {
      expect(WORLD_DEFS[i].nextId).toBe(WORLD_DEFS[i + 1].id);
    }
  });
});

describe('createWorldState', () => {
  it('starts with only world 1 unlocked', () => {
    const state = createWorldState();
    expect(state.isUnlocked(1)).toBe(true);
    expect(state.isUnlocked(2)).toBe(false);
    expect(state.isUnlocked(3)).toBe(false);
  });

  it('unlockWorld makes a world unlocked', () => {
    const state = createWorldState();
    state.unlockWorld(2);
    expect(state.isUnlocked(2)).toBe(true);
  });

  it('unlocking an already-unlocked world is a no-op', () => {
    const state = createWorldState();
    // World 1 is already unlocked.
    state.unlockWorld(1);
    expect(state.isUnlocked(1)).toBe(true);
    // Should not throw or change anything.
    expect(state.getUnlockedIds()).toEqual([1]);
  });

  it('unlocking multiple worlds works correctly', () => {
    const state = createWorldState();
    state.unlockWorld(2);
    state.unlockWorld(3);
    expect(state.isUnlocked(1)).toBe(true);
    expect(state.isUnlocked(2)).toBe(true);
    expect(state.isUnlocked(3)).toBe(true);
    expect(state.isUnlocked(4)).toBe(false);
  });

  it('getUnlockedIds returns sorted list of unlocked ids', () => {
    const state = createWorldState();
    state.unlockWorld(3);
    state.unlockWorld(2);
    expect(state.getUnlockedIds()).toEqual([1, 2, 3]);
  });

  it('two separate state objects are independent', () => {
    const stateA = createWorldState();
    const stateB = createWorldState();
    stateA.unlockWorld(2);
    expect(stateA.isUnlocked(2)).toBe(true);
    expect(stateB.isUnlocked(2)).toBe(false);
  });
});

describe('createLevelCompleteEvent', () => {
  it('isActive returns false before fire', () => {
    const event = createLevelCompleteEvent();
    expect(event.isActive()).toBe(false);
  });

  it('isActive returns true after fire', () => {
    const event = createLevelCompleteEvent();
    event.fire(1);
    expect(event.isActive()).toBe(true);
  });

  it('fires registered callbacks with the worldId', () => {
    const event = createLevelCompleteEvent();
    const cb = vi.fn();
    event.onLevelComplete(cb);
    event.fire(1);
    expect(cb).toHaveBeenCalledOnce();
    expect(cb).toHaveBeenCalledWith(1);
  });

  it('fires all registered callbacks', () => {
    const event = createLevelCompleteEvent();
    const cb1 = vi.fn();
    const cb2 = vi.fn();
    event.onLevelComplete(cb1);
    event.onLevelComplete(cb2);
    event.fire(2);
    expect(cb1).toHaveBeenCalledWith(2);
    expect(cb2).toHaveBeenCalledWith(2);
  });

  it('callbacks registered after fire are not called', () => {
    const event = createLevelCompleteEvent();
    event.fire(1);
    const cb = vi.fn();
    event.onLevelComplete(cb);
    // fire already happened; the callback was registered after.
    expect(cb).not.toHaveBeenCalled();
  });

  it('fire can be called multiple times and all callbacks fire each time', () => {
    const event = createLevelCompleteEvent();
    const cb = vi.fn();
    event.onLevelComplete(cb);
    event.fire(1);
    event.fire(1);
    expect(cb).toHaveBeenCalledTimes(2);
  });
});

describe('WORLD_DEFS — per-world table sets (M7, issue #47)', () => {
  it('each world has a tables array', () => {
    for (const world of WORLD_DEFS) {
      expect(Array.isArray(world.tables)).toBe(true);
      expect(world.tables.length).toBeGreaterThan(0);
    }
  });

  it('world 1 (Meadow) has tables [1, 2, 5, 10]', () => {
    const meadow = WORLD_DEFS.find((w) => w.id === 1);
    expect(meadow.tables).toEqual([1, 2, 5, 10]);
  });

  it('world 2 (Forest) has tables [3, 4]', () => {
    const forest = WORLD_DEFS.find((w) => w.id === 2);
    expect(forest.tables).toEqual([3, 4]);
  });

  it('world 3 (Desert) has tables [6, 7]', () => {
    const desert = WORLD_DEFS.find((w) => w.id === 3);
    expect(desert.tables).toEqual([6, 7]);
  });

  it('world 4 (Ice) has tables [8, 9]', () => {
    const ice = WORLD_DEFS.find((w) => w.id === 4);
    expect(ice.tables).toEqual([8, 9]);
  });

  it('world 5 (Volcano) has table 11 plus review of 1-10', () => {
    const volcano = WORLD_DEFS.find((w) => w.id === 5);
    expect(volcano.tables).toContain(11);
    for (let t = 1; t <= 10; t++) {
      expect(volcano.tables).toContain(t);
    }
  });

  it('world 6 (Sky Castle) has all tables 1-11', () => {
    const sky = WORLD_DEFS.find((w) => w.id === 6);
    expect(sky.tables).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('all tables in all worlds are integers from 1 to 11', () => {
    for (const world of WORLD_DEFS) {
      for (const t of world.tables) {
        expect(Number.isInteger(t)).toBe(true);
        expect(t).toBeGreaterThanOrEqual(1);
        expect(t).toBeLessThanOrEqual(11);
      }
    }
  });
});

describe('getWorldTables (M7, issue #47)', () => {
  it('returns the table set for world 1', () => {
    const tables = getWorldTables(1);
    expect(tables).toEqual([1, 2, 5, 10]);
  });

  it('returns the table set for world 2', () => {
    const tables = getWorldTables(2);
    expect(tables).toEqual([3, 4]);
  });

  it('returns the table set for world 6', () => {
    const tables = getWorldTables(6);
    expect(tables).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('throws for an unknown world id', () => {
    expect(() => getWorldTables(99)).toThrow(/unknown world id 99/);
    expect(() => getWorldTables(0)).toThrow(/unknown world id 0/);
    expect(() => getWorldTables(-1)).toThrow(/unknown world id -1/);
  });

  it('returns the same array as WORLD_DEFS (not a copy)', () => {
    const meadow = WORLD_DEFS.find((w) => w.id === 1);
    const tables = getWorldTables(1);
    expect(tables).toBe(meadow.tables);
  });
});