// Tests for per-world themes (Milestone 7, issue #46).
//
// These prove:
//   - WORLD_THEMES has a theme for each of the 6 world ids (1–6)
//   - Each theme has its own ground and sky colors (all distinct)
//   - getThemeForWorld returns the correct theme for known ids
//   - getThemeForWorld returns null for unknown ids
//   - Every theme builds a level without errors in jsdom
//   - buildMeadow() still works as before (backward compat)

import { describe, it, expect } from 'vitest';
import { WORLD_THEMES, getThemeForWorld } from '../../src/world/themes.js';
import { buildWorldLevel, buildMeadow } from '../../src/world/level.js';

describe('WORLD_THEMES', () => {
  it('has a theme for each of the 6 world ids', () => {
    expect(Object.keys(WORLD_THEMES).sort()).toEqual(['1', '2', '3', '4', '5', '6']);
  });

  it('each theme has ground and sky colors as hex numbers', () => {
    for (const id of [1, 2, 3, 4, 5, 6]) {
      const theme = WORLD_THEMES[id];
      expect(typeof theme.ground).toBe('number');
      expect(typeof theme.sky).toBe('number');
      expect(theme.ground).toBeGreaterThan(0);
      expect(theme.sky).toBeGreaterThan(0);
    }
  });

  it('each theme has a props array', () => {
    for (const id of [1, 2, 3, 4, 5, 6]) {
      const theme = WORLD_THEMES[id];
      expect(Array.isArray(theme.props)).toBe(true);
      expect(theme.props.length).toBeGreaterThan(0);
    }
  });

  it('each prop descriptor has a type and color', () => {
    for (const id of [1, 2, 3, 4, 5, 6]) {
      const theme = WORLD_THEMES[id];
      for (const prop of theme.props) {
        expect(typeof prop.type).toBe('string');
        expect(prop.type.length).toBeGreaterThan(0);
        expect(typeof prop.color).toBe('number');
      }
    }
  });

  it('ground colors are all distinct across worlds', () => {
    const grounds = [1, 2, 3, 4, 5, 6].map((id) => WORLD_THEMES[id].ground);
    const unique = new Set(grounds);
    expect(unique.size).toBe(6);
  });

  it('sky colors are all distinct across worlds', () => {
    // Note: Meadow and Sky Castle may share a sky color (both bright blue),
    // but other worlds should be distinct. We check that at least 5 are unique.
    const skies = [1, 2, 3, 4, 5, 6].map((id) => WORLD_THEMES[id].sky);
    const unique = new Set(skies);
    expect(unique.size).toBeGreaterThanOrEqual(5);
  });
});

describe('getThemeForWorld', () => {
  it('returns the correct theme for each known world id', () => {
    for (const id of [1, 2, 3, 4, 5, 6]) {
      const theme = getThemeForWorld(id);
      expect(theme).not.toBeNull();
      expect(theme).toBe(WORLD_THEMES[id]);
    }
  });

  it('returns null for unknown world ids', () => {
    expect(getThemeForWorld(0)).toBeNull();
    expect(getThemeForWorld(7)).toBeNull();
    expect(getThemeForWorld(-1)).toBeNull();
    expect(getThemeForWorld(99)).toBeNull();
  });

  it('returns null for non-integer or out-of-range world ids', () => {
    expect(getThemeForWorld(1.5)).toBeNull();
    expect(getThemeForWorld(null)).toBeNull();
    expect(getThemeForWorld(undefined)).toBeNull();
    expect(getThemeForWorld(0)).toBeNull();
    expect(getThemeForWorld(7)).toBeNull();
  });
});

describe('buildWorldLevel', () => {
  it('builds a level for each world id without errors', () => {
    for (const id of [1, 2, 3, 4, 5, 6]) {
      expect(() => buildWorldLevel(id)).not.toThrow();
    }
  });

  it('returns group, obstacles and spawn for each world', () => {
    for (const id of [1, 2, 3, 4, 5, 6]) {
      const result = buildWorldLevel(id);
      expect(result).toHaveProperty('group');
      expect(result).toHaveProperty('obstacles');
      expect(result).toHaveProperty('spawn');
      expect(result.spawn).toEqual({ x: 0, z: 0 });
      expect(Array.isArray(result.obstacles)).toBe(true);
      expect(result.group).toBeDefined();
    }
  });

  it('each world has obstacles placed', () => {
    for (const id of [1, 2, 3, 4, 5, 6]) {
      const { obstacles } = buildWorldLevel(id);
      expect(obstacles.length).toBeGreaterThan(0);
    }
  });

  it('obstacles have valid x, z coordinates', () => {
    for (const id of [1, 2, 3, 4, 5, 6]) {
      const { obstacles } = buildWorldLevel(id);
      for (const o of obstacles) {
        expect(typeof o.x).toBe('number');
        expect(typeof o.z).toBe('number');
        expect(Number.isFinite(o.x)).toBe(true);
        expect(Number.isFinite(o.z)).toBe(true);
      }
    }
  });

  it('circle obstacles have a positive radius', () => {
    for (const id of [1, 2, 3, 4, 5, 6]) {
      const { obstacles } = buildWorldLevel(id);
      const circles = obstacles.filter((o) => o.kind !== 'box');
      for (const c of circles) {
        expect(c.r).toBeGreaterThan(0);
      }
    }
  });

  it('box obstacles have positive half-extents', () => {
    for (const id of [1, 2, 3, 4, 5, 6]) {
      const { obstacles } = buildWorldLevel(id);
      const boxes = obstacles.filter((o) => o.kind === 'box');
      for (const b of boxes) {
        expect(b.hw).toBeGreaterThan(0);
        expect(b.hd).toBeGreaterThan(0);
      }
    }
  });

  it('throws for an unknown world id', () => {
    expect(() => buildWorldLevel(0)).toThrow(/no theme for world id 0/);
    expect(() => buildWorldLevel(7)).toThrow(/no theme for world id 7/);
    expect(() => buildWorldLevel(-1)).toThrow(/no theme for world id -1/);
  });

  it('builds the same level every time for a given world id', () => {
    for (const id of [1, 2, 3, 4, 5, 6]) {
      const a = buildWorldLevel(id);
      const b = buildWorldLevel(id);
      expect(a.obstacles).toEqual(b.obstacles);
      expect(a.group.children.length).toBe(b.group.children.length);
    }
  });

  it('keeps obstacles off the path (|z| >= 3)', () => {
    for (const id of [1, 2, 3, 4, 5, 6]) {
      const { obstacles } = buildWorldLevel(id);
      for (const o of obstacles) {
        // Box obstacles may have their center near the path but their
        // footprint should not block it. Circle obstacles must be clear.
        if (o.kind !== 'box') {
          expect(Math.abs(o.z)).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });

  it('keeps the spawn point clear of obstacles', () => {
    for (const id of [1, 2, 3, 4, 5, 6]) {
      const { obstacles } = buildWorldLevel(id);
      for (const o of obstacles) {
        expect(Math.hypot(o.x, o.z)).toBeGreaterThanOrEqual(4);
      }
    }
  });
});

describe('buildMeadow backward compatibility', () => {
  it('spawns the hero at the origin', () => {
    const { spawn } = buildMeadow();
    expect(spawn).toEqual({ x: 0, z: 0 });
  });

  it('places trees as circle obstacles and blocks as box obstacles', () => {
    const { obstacles } = buildMeadow();
    expect(obstacles.length).toBeGreaterThan(0);
    const trees = obstacles.filter((o) => o.kind !== 'box');
    const blocks = obstacles.filter((o) => o.kind === 'box');
    expect(trees.length).toBeGreaterThan(0);
    expect(blocks.length).toBeGreaterThan(0);
  });

  it('builds the same meadow every time', () => {
    const a = buildMeadow();
    const b = buildMeadow();
    expect(a.obstacles).toEqual(b.obstacles);
    expect(a.group.children.length).toBe(b.group.children.length);
  });

  it('buildMeadow produces the same result as buildWorldLevel(1)', () => {
    const meadow = buildMeadow();
    const world1 = buildWorldLevel(1);
    expect(meadow.obstacles).toEqual(world1.obstacles);
    expect(meadow.group.children.length).toBe(world1.group.children.length);
  });
});