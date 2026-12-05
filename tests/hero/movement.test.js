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
