// Tests for the level data format and loader (Milestone 7, issue #45).
//
// These prove:
//   - All six worlds load via loadLevel(1)..loadLevel(6)
//   - Each world has the correct table sets from VISION.md
//   - loadLevel throws for unknown world ids
//   - validateLevelData rejects invalid table values
//   - validateLevelData accepts the real LEVELS data
//   - Each world entry has all required fields
//   - bossHealth is a positive integer for every world
//   - bossHealth rises with world number (M7, issue #48)

import { describe, it, expect } from 'vitest';
import { LEVELS } from '../../src/levels/data.js';
import { loadLevel, loadAllLevels, validateLevelData } from '../../src/levels/loader.js';

describe('LEVELS data format', () => {
  it('has six worlds', () => {
    expect(LEVELS).toHaveLength(6);
  });

  it('world ids are 1 through 6 in order', () => {
    const ids = LEVELS.map((l) => l.id);
    expect(ids).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('each world has all required fields', () => {
    for (const level of LEVELS) {
      expect(level).toHaveProperty('id');
      expect(level).toHaveProperty('name');
      expect(level).toHaveProperty('nextId');
      expect(level).toHaveProperty('tables');
      expect(level).toHaveProperty('bossHealth');
      expect(level).toHaveProperty('theme');
      expect(level).toHaveProperty('musicKey');
      expect(level).toHaveProperty('bossMusicKey');
    }
  });

  it('each world has a non-empty name string', () => {
    for (const level of LEVELS) {
      expect(typeof level.name).toBe('string');
      expect(level.name.length).toBeGreaterThan(0);
    }
  });

  it('each world has a non-empty musicKey string', () => {
    for (const level of LEVELS) {
      expect(typeof level.musicKey).toBe('string');
      expect(level.musicKey.length).toBeGreaterThan(0);
    }
  });

  it('each world has a theme with ground and sky hex colors', () => {
    for (const level of LEVELS) {
      expect(typeof level.theme).toBe('object');
      expect(Number.isInteger(level.theme.ground)).toBe(true);
      expect(Number.isInteger(level.theme.sky)).toBe(true);
    }
  });

  it('each world has a positive integer bossHealth', () => {
    for (const level of LEVELS) {
      expect(Number.isInteger(level.bossHealth)).toBe(true);
      expect(level.bossHealth).toBeGreaterThan(0);
    }
  });

  it('world 6 (Sky Castle) has nextId: null', () => {
    const last = LEVELS[LEVELS.length - 1];
    expect(last.id).toBe(6);
    expect(last.nextId).toBeNull();
  });

  it('each world points to the next world id', () => {
    for (let i = 0; i < LEVELS.length - 1; i++) {
      expect(LEVELS[i].nextId).toBe(LEVELS[i + 1].id);
    }
  });
});

describe('LEVELS — per-world table sets (VISION.md difficulty curve)', () => {
  it('world 1 (Meadow) has tables [1, 2, 5, 10]', () => {
    const meadow = LEVELS.find((l) => l.id === 1);
    expect(meadow.tables).toEqual([1, 2, 5, 10]);
  });

  it('world 2 (Forest) has tables [3, 4]', () => {
    const forest = LEVELS.find((l) => l.id === 2);
    expect(forest.tables).toEqual([3, 4]);
  });

  it('world 3 (Desert) has tables [6, 7]', () => {
    const desert = LEVELS.find((l) => l.id === 3);
    expect(desert.tables).toEqual([6, 7]);
  });

  it('world 4 (Ice) has tables [8, 9]', () => {
    const ice = LEVELS.find((l) => l.id === 4);
    expect(ice.tables).toEqual([8, 9]);
  });

  it('world 5 (Volcano) has table 11 plus review of 1–10', () => {
    const volcano = LEVELS.find((l) => l.id === 5);
    expect(volcano.tables).toContain(11);
    for (let t = 1; t <= 10; t++) {
      expect(volcano.tables).toContain(t);
    }
  });

  it('world 6 (Sky Castle) has all tables 1–11', () => {
    const sky = LEVELS.find((l) => l.id === 6);
    expect(sky.tables).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('all tables in all worlds are integers from 1 to 11', () => {
    for (const level of LEVELS) {
      for (const t of level.tables) {
        expect(Number.isInteger(t)).toBe(true);
        expect(t).toBeGreaterThanOrEqual(1);
        expect(t).toBeLessThanOrEqual(11);
      }
    }
  });
});

describe('loadLevel', () => {
  it('returns world 1 data with correct tables', () => {
    const level = loadLevel(1);
    expect(level.id).toBe(1);
    expect(level.name).toBe('Meadow');
    expect(level.tables).toEqual([1, 2, 5, 10]);
    expect(level.bossHealth).toBeGreaterThan(0);
    expect(level.theme).toBeDefined();
    expect(level.musicKey).toBe('meadow');
  });

  it('returns world 2 data with correct tables', () => {
    const level = loadLevel(2);
    expect(level.id).toBe(2);
    expect(level.name).toBe('Forest');
    expect(level.tables).toEqual([3, 4]);
  });

  it('returns world 3 data with correct tables', () => {
    const level = loadLevel(3);
    expect(level.id).toBe(3);
    expect(level.name).toBe('Desert');
    expect(level.tables).toEqual([6, 7]);
  });

  it('returns world 4 data with correct tables', () => {
    const level = loadLevel(4);
    expect(level.id).toBe(4);
    expect(level.name).toBe('Ice');
    expect(level.tables).toEqual([8, 9]);
  });

  it('returns world 5 data with correct tables', () => {
    const level = loadLevel(5);
    expect(level.id).toBe(5);
    expect(level.name).toBe('Volcano');
    expect(level.tables).toContain(11);
  });

  it('returns world 6 data with correct tables', () => {
    const level = loadLevel(6);
    expect(level.id).toBe(6);
    expect(level.name).toBe('Sky Castle');
    expect(level.tables).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(level.nextId).toBeNull();
  });

  it('throws for world id 0', () => {
    expect(() => loadLevel(0)).toThrow(/unknown world id 0/);
  });

  it('throws for world id 7', () => {
    expect(() => loadLevel(7)).toThrow(/unknown world id 7/);
  });

  it('throws for world id -1', () => {
    expect(() => loadLevel(-1)).toThrow(/unknown world id -1/);
  });

  it('throws for a non-integer world id', () => {
    expect(() => loadLevel(1.5)).toThrow(/unknown world id/);
  });

  it('returns the same object as in LEVELS (not a copy)', () => {
    const level = loadLevel(1);
    expect(level).toBe(LEVELS.find((l) => l.id === 1));
  });
});

describe('loadAllLevels', () => {
  it('returns the full LEVELS array', () => {
    const levels = loadAllLevels();
    expect(levels).toBe(LEVELS);
    expect(levels).toHaveLength(6);
  });
});

describe('validateLevelData', () => {
  it('accepts the real LEVELS data without throwing', () => {
    expect(() => validateLevelData(LEVELS)).not.toThrow();
  });

  it('rejects a level with table 0', () => {
    const bad = [{ ...LEVELS[0], tables: [0, 2, 5, 10] }];
    expect(() => validateLevelData(bad)).toThrow(/must contain integers from 1 to 11/);
  });

  it('rejects a level with table 12', () => {
    const bad = [{ ...LEVELS[0], tables: [1, 2, 5, 12] }];
    expect(() => validateLevelData(bad)).toThrow(/must contain integers from 1 to 11/);
  });

  it('rejects a level with a non-integer table', () => {
    const bad = [{ ...LEVELS[0], tables: [1.5, 2, 5, 10] }];
    expect(() => validateLevelData(bad)).toThrow(/must contain integers from 1 to 11/);
  });

  it('rejects a level with an empty tables array', () => {
    const bad = [{ ...LEVELS[0], tables: [] }];
    expect(() => validateLevelData(bad)).toThrow(/tables must be a non-empty array/);
  });

  it('rejects a level with bossHealth 0', () => {
    const bad = [{ ...LEVELS[0], bossHealth: 0 }];
    expect(() => validateLevelData(bad)).toThrow(/bossHealth must be a positive integer/);
  });

  it('rejects a level with a negative bossHealth', () => {
    const bad = [{ ...LEVELS[0], bossHealth: -10 }];
    expect(() => validateLevelData(bad)).toThrow(/bossHealth must be a positive integer/);
  });

  it('rejects a level with a non-integer bossHealth', () => {
    const bad = [{ ...LEVELS[0], bossHealth: 100.5 }];
    expect(() => validateLevelData(bad)).toThrow(/bossHealth must be a positive integer/);
  });

  it('rejects a level with id 0', () => {
    const bad = [{ ...LEVELS[0], id: 0 }];
    expect(() => validateLevelData(bad)).toThrow(/id must be an integer from 1 to 6/);
  });

  it('rejects a level with id 7', () => {
    const bad = [{ ...LEVELS[0], id: 7 }];
    expect(() => validateLevelData(bad)).toThrow(/id must be an integer from 1 to 6/);
  });

  it('rejects a level with an empty name', () => {
    const bad = [{ ...LEVELS[0], name: '' }];
    expect(() => validateLevelData(bad)).toThrow(/name must be a non-empty string/);
  });

  it('rejects a level with an empty musicKey', () => {
    const bad = [{ ...LEVELS[0], musicKey: '' }];
    expect(() => validateLevelData(bad)).toThrow(/musicKey must be a non-empty string/);
  });

  it('rejects a level with an empty bossMusicKey', () => {
    const bad = [{ ...LEVELS[0], bossMusicKey: '' }];
    expect(() => validateLevelData(bad)).toThrow(/bossMusicKey must be a non-empty string/);
  });

  it('rejects a non-array input', () => {
    expect(() => validateLevelData('not an array')).toThrow(/levels must be an array/);
  });

  it('accepts an empty array (no worlds to validate)', () => {
    expect(() => validateLevelData([])).not.toThrow();
  });

  it('rejects a level with a missing theme', () => {
    const bad = [{ ...LEVELS[0], theme: null }];
    expect(() => validateLevelData(bad)).toThrow(/theme must be an object/);
  });

  it('rejects a level with non-integer theme colors', () => {
    const bad = [{ ...LEVELS[0], theme: { ground: 'red', sky: 'blue' } }];
    expect(() => validateLevelData(bad)).toThrow(/theme\.ground and \.theme\.sky must be integer hex colors/);
  });
});

describe('bossHealth scales with world number (M7, issue #48)', () => {
  it('bossHealth is strictly greater for each successive world', () => {
    for (let i = 0; i < LEVELS.length - 1; i++) {
      expect(LEVELS[i].bossHealth).toBeLessThan(LEVELS[i + 1].bossHealth);
    }
  });

  it('world 1 (Meadow) has the lowest bossHealth', () => {
    const meadow = LEVELS.find((l) => l.id === 1);
    for (const level of LEVELS) {
      expect(meadow.bossHealth).toBeLessThanOrEqual(level.bossHealth);
    }
  });

  it('world 6 (Sky Castle) has the highest bossHealth', () => {
    const sky = LEVELS.find((l) => l.id === 6);
    for (const level of LEVELS) {
      expect(sky.bossHealth).toBeGreaterThanOrEqual(level.bossHealth);
    }
  });

  it('all bossHealth values are positive integers', () => {
    for (const level of LEVELS) {
      expect(Number.isInteger(level.bossHealth)).toBe(true);
      expect(level.bossHealth).toBeGreaterThan(0);
    }
  });

  it('loadLevel returns the correct bossHealth for each world', () => {
    for (const level of LEVELS) {
      const loaded = loadLevel(level.id);
      expect(loaded.bossHealth).toBe(level.bossHealth);
    }
  });
});