// World definitions and in-memory unlock state (Milestone 5, issue #42).
//
// Pure module: no DOM, no Three.js, no runtime dependencies.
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

/**
 * The six worlds in order.
 * @type {Array<{ id: number, name: string, nextId: number|null, tables: number[] }>}
 */
export const WORLD_DEFS = [
  { id: 1, name: 'Meadow', nextId: 2, tables: [1, 2, 5, 10] },
  { id: 2, name: 'Forest', nextId: 3, tables: [3, 4] },
  { id: 3, name: 'Desert', nextId: 4, tables: [6, 7] },
  { id: 4, name: 'Ice', nextId: 5, tables: [8, 9] },
  { id: 5, name: 'Volcano', nextId: 6, tables: [11, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
  { id: 6, name: 'Sky Castle', nextId: null, tables: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
];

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