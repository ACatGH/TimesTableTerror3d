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