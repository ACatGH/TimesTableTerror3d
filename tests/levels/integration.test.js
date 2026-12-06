// Integration tests for M5: boss defeat unlocks the next world (issue #42).
//
// These prove the acceptance criteria:
//   - boss defeat sets level complete and unlocks the next world
//   - a world stays locked until the previous boss is defeated
//   - world 3 is locked when only world 2 is unlocked

import { describe, it, expect, vi } from 'vitest';
import { createBossHealth } from '../../src/boss/health.js';
import {
  WORLD_DEFS,
  createWorldState,
  createLevelCompleteEvent,
} from '../../src/levels/worlds.js';

describe('M5 integration: boss defeat unlocks the next world', () => {
  it('beating the meadow boss (world 1) unlocks world 2', () => {
    const worldState = createWorldState();
    const levelCompleteEvent = createLevelCompleteEvent();

    // World 2 starts locked.
    expect(worldState.isUnlocked(2)).toBe(false);

    // Simulate boss defeat: create health with onDefeated that unlocks next world.
    const meadowDef = WORLD_DEFS.find((w) => w.id === 1);
    const boss = createBossHealth({
      maxHealth: 100,
      chunk: 25,
      onDefeated() {
        if (meadowDef.nextId !== null) {
          worldState.unlockWorld(meadowDef.nextId);
        }
        levelCompleteEvent.fire(1);
      },
    });

    // Deal 4 chunks of damage to defeat the boss.
    for (let i = 0; i < 4; i++) {
      boss.takeDamage();
    }

    expect(boss.isDefeated()).toBe(true);
    expect(worldState.isUnlocked(2)).toBe(true);
    expect(levelCompleteEvent.isActive()).toBe(true);
  });

  it('world 3 stays locked when only world 2 is unlocked', () => {
    const worldState = createWorldState();

    // Unlock world 2 (simulating beating world 1).
    worldState.unlockWorld(2);

    // World 3 should still be locked.
    expect(worldState.isUnlocked(3)).toBe(false);
    expect(worldState.isUnlocked(2)).toBe(true);
    expect(worldState.isUnlocked(1)).toBe(true);
  });

  it('world 3 unlocks only after beating world 2 boss', () => {
    const worldState = createWorldState();
    const forestDef = WORLD_DEFS.find((w) => w.id === 2);

    // Simulate beating world 1: unlock world 2.
    worldState.unlockWorld(1); // already unlocked
    worldState.unlockWorld(2);

    // World 3 is still locked.
    expect(worldState.isUnlocked(3)).toBe(false);

    // Simulate beating world 2 boss: unlock world 3.
    worldState.unlockWorld(forestDef.nextId);

    // Now world 3 is unlocked.
    expect(worldState.isUnlocked(3)).toBe(true);
  });

  it('level-complete event fires with the correct worldId', () => {
    const levelCompleteEvent = createLevelCompleteEvent();
    const cb = vi.fn();
    levelCompleteEvent.onLevelComplete(cb);

    const boss = createBossHealth({
      maxHealth: 50,
      chunk: 25,
      onDefeated() {
        levelCompleteEvent.fire(1);
      },
    });

    boss.takeDamage();
    boss.takeDamage();

    expect(cb).toHaveBeenCalledOnce();
    expect(cb).toHaveBeenCalledWith(1);
    expect(levelCompleteEvent.isActive()).toBe(true);
  });

  it('onDefeated fires exactly once even with extra damage after defeat', () => {
    const worldState = createWorldState();
    const levelCompleteEvent = createLevelCompleteEvent();
    const fireSpy = vi.fn();
    levelCompleteEvent.onLevelComplete(fireSpy);

    const meadowDef = WORLD_DEFS.find((w) => w.id === 1);
    const boss = createBossHealth({
      maxHealth: 50,
      chunk: 25,
      onDefeated() {
        if (meadowDef.nextId !== null) {
          worldState.unlockWorld(meadowDef.nextId);
        }
        levelCompleteEvent.fire(1);
      },
    });

    // Defeat the boss.
    boss.takeDamage();
    boss.takeDamage();
    expect(fireSpy).toHaveBeenCalledOnce();

    // Extra damage should not re-fire.
    boss.takeDamage();
    boss.takeDamage();
    expect(fireSpy).toHaveBeenCalledOnce();
  });

  it('world 6 (last world) has no next world to unlock', () => {
    const worldState = createWorldState();
    const skyCastleDef = WORLD_DEFS.find((w) => w.id === 6);

    // Sky Castle has nextId: null.
    expect(skyCastleDef.nextId).toBeNull();

    // Simulate beating world 6: no world is unlocked (nextId is null).
    const boss = createBossHealth({
      maxHealth: 100,
      chunk: 25,
      onDefeated() {
        if (skyCastleDef.nextId !== null) {
          worldState.unlockWorld(skyCastleDef.nextId);
        }
      },
    });

    // Unlock worlds 1-6 to simulate progress.
    for (let i = 2; i <= 6; i++) {
      worldState.unlockWorld(i);
    }

    const unlockedBefore = worldState.getUnlockedIds();
    boss.takeDamage(200); // defeat

    // No new world should be unlocked (nextId is null).
    const unlockedAfter = worldState.getUnlockedIds();
    expect(unlockedAfter).toEqual(unlockedBefore);
    // World 6 is the last; there is no world 7.
    expect(worldState.isUnlocked(7)).toBe(false);
  });

  it('all worlds unlock in sequence when each boss is defeated', () => {
    const worldState = createWorldState();

    // Simulate the full progression: beat each world's boss in order.
    for (const def of WORLD_DEFS) {
      // The current world should be unlocked before we beat it.
      expect(worldState.isUnlocked(def.id)).toBe(true);

      // Beat the boss: unlock the next world if there is one.
      if (def.nextId !== null) {
        worldState.unlockWorld(def.nextId);
      }
    }

    // All 6 worlds should be unlocked.
    expect(worldState.getUnlockedIds()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('a world stays locked until the previous boss is defeated (chain)', () => {
    const worldState = createWorldState();

    // Initially only world 1 is unlocked.
    expect(worldState.isUnlocked(1)).toBe(true);
    expect(worldState.isUnlocked(2)).toBe(false);
    expect(worldState.isUnlocked(3)).toBe(false);
    expect(worldState.isUnlocked(4)).toBe(false);

    // Beat world 1: unlock world 2.
    worldState.unlockWorld(2);
    expect(worldState.isUnlocked(2)).toBe(true);
    expect(worldState.isUnlocked(3)).toBe(false); // still locked

    // Beat world 2: unlock world 3.
    worldState.unlockWorld(3);
    expect(worldState.isUnlocked(3)).toBe(true);
    expect(worldState.isUnlocked(4)).toBe(false); // still locked

    // Beat world 3: unlock world 4.
    worldState.unlockWorld(4);
    expect(worldState.isUnlocked(4)).toBe(true);
  });
});