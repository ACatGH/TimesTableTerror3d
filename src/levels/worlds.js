// World definitions and in-memory unlock state (Milestone 5, issue #42).
//
// Pure module: no DOM, no Three.js, no runtime dependencies.
//
// The world data now lives in src/levels/data.js (LEVELS). This module
// re-exports WORLD_DEFS derived from LEVELS so all existing imports keep
// working, and adds the in-memory unlock state and level-complete event.
//
// WORLD_DEFS: the six worlds in order, each with id, name and nextId.
//   World 6 (Sky Castle) has nextId: null — it is the last world.
//
// createWorldState(): mutable in-memory state tracking which worlds are
//   unlocked. World 1 is always unlocked. unlockWorld(id) adds a world;
//   calling it on an already-unlocked world is a no-op.
//
// createLevelCompleteEvent(): a simple event emitter for the level-complete
//   moment. fire(worldId) sets active and calls all registered callbacks.

import { LEVELS } from './data.js';

/**
 * The six worlds in order, derived from the level data format.
 * Each entry has id, name, nextId and tables.
 *
 * @type {Array<{ id: number, name: string, nextId: number|null, tables: number[] }>}
 */
export const WORLD_DEFS = LEVELS.map(({ id, name, nextId, tables }) => ({
  id,
  name,
  nextId,
  tables,
}));

/**
 * Create a mutable in-memory world-unlock state.
 *
 * World 1 is always unlocked. unlockWorld(id) adds the world to the set;
 * calling it on an already-unlocked world is a no-op.
 *
 * @returns {{
 *   isUnlocked: (worldId: number) => boolean,
 *   unlockWorld: (worldId: number) => void,
 *   getUnlockedIds: () => number[],
 * }}
 */
export function createWorldState() {
  const unlocked = new Set([1]); // World 1 is always unlocked.

  return {
    /**
     * Returns true if the given world is unlocked.
     * @param {number} worldId
     * @returns {boolean}
     */
    isUnlocked(worldId) {
      return unlocked.has(worldId);
    },

    /**
     * Unlock a world. No-op if already unlocked.
     * @param {number} worldId
     */
    unlockWorld(worldId) {
      unlocked.add(worldId);
    },

    /**
     * Returns the sorted list of unlocked world ids.
     * @returns {number[]}
     */
    getUnlockedIds() {
      return Array.from(unlocked).sort((a, b) => a - b);
    },
  };
}

/**
 * Create a level-complete event emitter.
 *
 * fire(worldId) marks the event active and calls all registered callbacks
 * with the worldId. isActive() returns true after fire() has been called.
 *
 * @returns {{
 *   onLevelComplete: (cb: (worldId: number) => void) => void,
 *   fire: (worldId: number) => void,
 *   isActive: () => boolean,
 * }}
 */
export function createLevelCompleteEvent() {
  let active = false;
  const callbacks = [];

  return {
    /**
     * Register a callback to fire when the level is completed.
     * @param {(worldId: number) => void} cb
     */
    onLevelComplete(cb) {
      callbacks.push(cb);
    },

    /**
     * Fire the level-complete event. Sets active and calls all callbacks.
     * @param {number} worldId
     */
    fire(worldId) {
      active = true;
      for (const cb of callbacks) {
        cb(worldId);
      }
    },

    /**
     * Returns true if fire() has been called.
     * @returns {boolean}
     */
    isActive() {
      return active;
    },
  };
}

/**
 * Returns the table set for the given world id.
 *
 * @param {number} worldId  the world id (1..6)
 * @returns {number[]}  the tables to practice in that world
 * @throws {Error} when the world id is unknown
 */
export function getWorldTables(worldId) {
  const def = WORLD_DEFS.find((w) => w.id === worldId);
  if (!def) {
    throw new Error(`getWorldTables: unknown world id ${worldId}`);
  }
  return def.tables;
}