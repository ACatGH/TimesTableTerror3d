import { describe, it, expect } from 'vitest';
import {
  normaliseInput,
  resolveObstacles,
  clampToWorld,
  stepHero,
  WORLD_HALF_SIZE,
  WALK_SPEED,
  HERO_RADIUS,
} from '../../src/hero/movement.js';
import { buildMeadow } from '../../src/world/level.js';

const meadowObstacles = buildMeadow().obstacles;

describe('normaliseInput', () => {
  it('returns zero for no input', () => {
    expect(normaliseInput(0, 0)).toEqual({ x: 0, y: 0 });
  });
  it('does not make diagonal movement faster', () => {
    const d = normaliseInput(1, 1);
    expect(Math.hypot(d.x, d.y)).toBeCloseTo(1);
  });
  it('keeps small analogue magnitudes', () => {
    const d = normaliseInput(0.3, 0);
    expect(d.x).toBeCloseTo(0.3);
  });
});

describe('resolveObstacles', () => {
  it('pushes the hero out of a tree', () => {
    const p = resolveObstacles({ x: 0.2, z: 0 }, [{ x: 0, z: 0, r: 0.5 }]);
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(0.5 + HERO_RADIUS);
  });
  it('leaves a clear position alone', () => {
    expect(resolveObstacles({ x: 5, z: 5 }, [{ x: 0, z: 0, r: 0.5 }])).toEqual({ x: 5, z: 5 });
  });
});

describe('clampToWorld', () => {
  it('keeps the hero inside the world edge', () => {
    const p = clampToWorld({ x: 999, z: -999 });
    expect(p.x).toBe(WORLD_HALF_SIZE - HERO_RADIUS);
    expect(p.z).toBe(-(WORLD_HALF_SIZE - HERO_RADIUS));
  });
});

describe('stepHero', () => {
  it('moves forward (negative z) when input y is positive', () => {
    const s = stepHero({ x: 0, z: 0 }, { x: 0, y: 1 }, 1);
    expect(s.z).toBeCloseTo(-WALK_SPEED);
    expect(s.x).toBeCloseTo(0);
  });
  it('moves right (positive x) when input x is positive', () => {
    const s = stepHero({ x: 0, z: 0 }, { x: 1, y: 0 }, 0.5);
    expect(s.x).toBeCloseTo(WALK_SPEED * 0.5);
  });
  it('does not mutate the previous state', () => {
    const prev = { x: 1, z: 1 };
    stepHero(prev, { x: 1, y: 0 }, 1);
    expect(prev).toEqual({ x: 1, z: 1 });
  });
});

describe('collision with the world (Milestone 2)', () => {
  it('stepHero stops at a tree when walking straight into it', () => {
    const tree = [{ x: 0, z: -5, r: 0.5 }];
    let s = { x: 0, z: 0 };
    for (let i = 0; i < 240; i++) s = stepHero(s, { x: 0, y: 1 }, 1 / 60, tree);
    // Stops at the contact distance in front of the trunk and never penetrates.
    expect(s.x).toBeCloseTo(0);
    expect(s.z).toBeCloseTo(-5 + 0.5 + HERO_RADIUS);
  });

  it('stepHero stops at a block when walking straight into it', () => {
    const box = [{ kind: 'box', x: 0, z: -5, hw: 1, hd: 1 }];
    let s = { x: 0, z: 0 };
    for (let i = 0; i < 240; i++) s = stepHero(s, { x: 0, y: 1 }, 1 / 60, box);
    // Stops on the box face expanded by the hero radius and never penetrates.
    expect(s.x).toBeCloseTo(0);
    expect(s.z).toBeCloseTo(-5 + 1 + HERO_RADIUS);
  });

  it('diagonal input slides along a box wall instead of stopping dead', () => {
    const wall = [{ kind: 'box', x: 0, z: -5, hw: 20, hd: 1 }];
    let s = { x: -4, z: 0 };
    for (let i = 0; i < 240; i++) s = stepHero(s, { x: 1, y: 1 }, 1 / 60, wall);
    // Parallel motion is preserved: the hero slides along the wall...
    expect(s.x).toBeCloseTo(-4 + 240 * 0.1 * Math.SQRT1_2);
    // ...and stays glued to the expanded face without ever penetrating it.
    expect(s.z).toBeCloseTo(-5 + 1 + HERO_RADIUS);
  });

  it('diagonal input slides around a tree instead of stopping dead', () => {
    // Tree grazing the diagonal path from (0,0): closest approach is 0.707
    // from the trunk centre, well inside the contact distance of 1.0.
    const tree = [{ x: 4, z: -5, r: 0.5 }];
    let s = { x: 0, z: 0 };
    let minDist = Infinity;
    for (let i = 0; i < 240; i++) {
      s = stepHero(s, { x: 1, y: 1 }, 1 / 60, tree);
      minDist = Math.min(minDist, Math.hypot(s.x - 4, s.z + 5));
    }
    // Never penetrates the trunk...
    expect(minDist).toBeGreaterThanOrEqual(0.5 + HERO_RADIUS - 1e-9);
    // ...and keeps going: after 4 seconds of walking it is well past the tree.
    expect(s.x).toBeGreaterThan(4);
    expect(s.z).toBeLessThan(-5);
  });

  it('the dirt path stays walkable with the real meadow obstacles', () => {
    let s = { x: -25, z: 0 };
    for (let i = 0; i < 600; i++) s = stepHero(s, { x: 1, y: 0 }, 1 / 60, meadowObstacles);
    // Walked from one edge of the path to the other without obstruction.
    expect(s.x).toBeGreaterThan(20);
  });
});
