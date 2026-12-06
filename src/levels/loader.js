// Level data loader and validator (Milestone 7, issue #45).
//
// Pure module: no DOM, no Three.js, no runtime dependencies.
//
// loadLevel(worldId)    — returns the level data for the given world id
// loadAllLevels()       — returns the full LEVELS array
// validateLevelData(levels) — throws if any field is invalid
//
// Validation rules:
//   - id must be an integer in 1–6
//   - name must be a non-empty string
//   - nextId must be an integer in 1–6 or null
//   - tables must be a non-empty array of integers in 1–11
//   - bossHealth must be a positive integer
//   - theme must be an object with ground and sky (hex color numbers)
//   - musicKey must be a non-empty string
//   - bossMusicKey must be a non-empty string

import { LEVELS } from './data.js';

const MIN_TABLE = 1;
const MAX_TABLE = 11;
const MIN_WORLD_ID = 1;
const MAX_WORLD_ID = 6;

/**
 * Validate the full LEVELS array (or any array of level data objects).
 *
 * Throws an Error with a clear message if any field is invalid.
 *
 * @param {Array} levels  array of level data objects to validate
 * @throws {Error} when any field is invalid
 */
export function validateLevelData(levels) {
  if (!Array.isArray(levels)) {
    throw new Error('validateLevelData: levels must be an array');
  }

  for (let i = 0; i < levels.length; i++) {
    const level = levels[i];
    const prefix = `validateLevelData: levels[${i}]`;

    // id
    if (!Number.isInteger(level.id) || level.id < MIN_WORLD_ID || level.id > MAX_WORLD_ID) {
      throw new Error(
        `${prefix}.id must be an integer from ${MIN_WORLD_ID} to ${MAX_WORLD_ID}, got ${level.id}`,
      );
    }

    // name
    if (typeof level.name !== 'string' || level.name.length === 0) {
      throw new Error(`${prefix}.name must be a non-empty string, got ${JSON.stringify(level.name)}`);
    }

    // nextId
    if (level.nextId !== null) {
      if (
        !Number.isInteger(level.nextId) ||
        level.nextId < MIN_WORLD_ID ||
        level.nextId > MAX_WORLD_ID
      ) {
        throw new Error(
          `${prefix}.nextId must be an integer from ${MIN_WORLD_ID} to ${MAX_WORLD_ID} or null, got ${level.nextId}`,
        );
      }
    }

    // tables
    if (!Array.isArray(level.tables) || level.tables.length === 0) {
      throw new Error(`${prefix}.tables must be a non-empty array`);
    }
    for (const t of level.tables) {
      if (!Number.isInteger(t) || t < MIN_TABLE || t > MAX_TABLE) {
        throw new Error(
          `${prefix}.tables must contain integers from ${MIN_TABLE} to ${MAX_TABLE}, got ${t}`,
        );
      }
    }

    // bossHealth
    if (!Number.isInteger(level.bossHealth) || level.bossHealth <= 0) {
      throw new Error(
        `${prefix}.bossHealth must be a positive integer, got ${level.bossHealth}`,
      );
    }

    // theme
    if (typeof level.theme !== 'object' || level.theme === null) {
      throw new Error(`${prefix}.theme must be an object with ground and sky`);
    }
    if (!Number.isInteger(level.theme.ground) || !Number.isInteger(level.theme.sky)) {
      throw new Error(
        `${prefix}.theme.ground and .theme.sky must be integer hex colors, got ground=${level.theme.ground}, sky=${level.theme.sky}`,
      );
    }

    // musicKey
    if (typeof level.musicKey !== 'string' || level.musicKey.length === 0) {
      throw new Error(
        `${prefix}.musicKey must be a non-empty string, got ${JSON.stringify(level.musicKey)}`,
      );
    }

    // bossMusicKey
    if (typeof level.bossMusicKey !== 'string' || level.bossMusicKey.length === 0) {
      throw new Error(
        `${prefix}.bossMusicKey must be a non-empty string, got ${JSON.stringify(level.bossMusicKey)}`,
      );
    }
  }
}

/**
 * Load the level data for the given world id.
 *
 * @param {number} worldId  the world identifier (1–6)
 * @returns {object} the level data object for that world
 * @throws {Error} when the world id is unknown (not 1–6)
 */
export function loadLevel(worldId) {
  const level = LEVELS.find((l) => l.id === worldId);
  if (!level) {
    throw new Error(`loadLevel: unknown world id ${worldId}`);
  }
  return level;
}

/**
 * Load all six world definitions.
 *
 * @returns {Array} the full LEVELS array
 */
export function loadAllLevels() {
  return LEVELS;
}