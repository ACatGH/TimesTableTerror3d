// Progress saving and loading via localStorage (Milestone 9, issue #52).
//
// Pure module: no Three.js, no DOM beyond localStorage, no runtime dependencies.
//
// The save schema is versioned so future milestones can migrate or discard
// old data without crashing. Current schema version is 1.
//
// localStorage key: 'timestableterror3d:save'
//
// save(state)         — writes a versioned JSON envelope; never throws.
// load()               — reads and validates; returns the state or null; never throws.
// resetProgress()      — removes the saved state from localStorage; never throws.

/** The current save schema version. Bump when the shape changes. */
export const SAVE_VERSION = 1;

/** The localStorage key used for the save file. */
export const SAVE_KEY = 'timestableterror3d:save';

/**
 * Save the given game state to localStorage.
 *
 * The state is wrapped in a versioned envelope before serialisation.
 * This function never throws — if localStorage is unavailable or the quota
 * is exceeded the save is silently skipped.
 *
 * @param {object} state
 * @param {string|null} state.hero              chosen hero name or null
 * @param {number[]} state.unlockedWorlds       sorted list of unlocked world ids
 * @param {number} state.coins                  total coins earned
 * @param {Object<number, {correct: number, wrong: number}>} state.tableStats
 *   per-table correct/wrong counts
 */
export function save(state) {
  try {
    const envelope = {
      version: SAVE_VERSION,
      hero: state.hero ?? null,
      unlockedWorlds: Array.isArray(state.unlockedWorlds)
        ? [...state.unlockedWorlds]
        : [],
      coins: typeof state.coins === 'number' ? state.coins : 0,
      tableStats:
        state.tableStats && typeof state.tableStats === 'object'
          ? JSON.parse(JSON.stringify(state.tableStats))
          : {},
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(envelope));
  } catch {
    // Silently ignore: localStorage may be unavailable or full.
  }
}

/**
 * Load the saved game state from localStorage.
 *
 * Returns the state object on success, or null when:
 *   - the key is missing
 *   - the stored value is not valid JSON
 *   - the schema version is unknown or older than the current version
 *
 * This function never throws.
 *
 * @returns {{
 *   hero: string|null,
 *   unlockedWorlds: number[],
 *   coins: number,
 *   tableStats: Object<number, {correct: number, wrong: number}>
 * } | null}
 */
export function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw === null) {
      return null;
    }

    const envelope = JSON.parse(raw);

    if (!envelope || typeof envelope !== 'object') {
      return null;
    }

    // Reject unknown or older versions — start clean.
    if (envelope.version !== SAVE_VERSION) {
      return null;
    }

    // Validate and normalise fields so the caller always gets a clean shape.
    const hero =
      typeof envelope.hero === 'string' ? envelope.hero : null;

    const unlockedWorlds = Array.isArray(envelope.unlockedWorlds)
      ? envelope.unlockedWorlds.filter(
          (id) => typeof id === 'number' && Number.isInteger(id),
        )
      : [];

    const coins =
      typeof envelope.coins === 'number' && Number.isFinite(envelope.coins)
        ? envelope.coins
        : 0;

    const tableStats =
      envelope.tableStats && typeof envelope.tableStats === 'object'
        ? JSON.parse(JSON.stringify(envelope.tableStats))
        : {};

    return { hero, unlockedWorlds, coins, tableStats };
  } catch {
    // Corrupt JSON or localStorage unavailable — start clean.
    return null;
  }
}

/**
 * Reset (clear) the saved game state from localStorage.
 *
 * Removes the save key entirely so the next load() returns null.
 * This function never throws — if localStorage is unavailable the reset
 * is silently skipped and false is returned.
 *
 * @returns {boolean} true if the key was removed (or was already absent),
 *                    false if localStorage is unavailable.
 */
export function resetProgress() {
  try {
    localStorage.removeItem(SAVE_KEY);
    return true;
  } catch {
    return false;
  }
}