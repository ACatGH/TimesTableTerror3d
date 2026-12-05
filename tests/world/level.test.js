// Sample tests for the world level module (M0 milestone).
// buildMeadow() uses Three.js, which works fine in the jsdom environment.
import { describe, it, expect } from 'vitest';
import { buildMeadow } from '../../src/world/level.js';

describe('buildMeadow', () => {
  it('spawns the hero at the origin', () => {
    const { spawn } = buildMeadow();
    expect(spawn).toEqual({ x: 0, z: 0 });
  });

  it('places trees as collision obstacles', () => {
    const { obstacles } = buildMeadow();
    expect(obstacles.length).toBeGreaterThan(0);
    for (const o of obstacles) {
      expect(typeof o.x).toBe('number');
      expect(typeof o.z).toBe('number');
      expect(o.r).toBeGreaterThan(0);
    }
  });

  it('keeps the dirt path clear of obstacles', () => {
    const { obstacles } = buildMeadow();
    for (const o of obstacles) {
      expect(Math.abs(o.z)).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps the spawn point clear of obstacles', () => {
    const { obstacles } = buildMeadow();
    for (const o of obstacles) {
      expect(Math.hypot(o.x, o.z)).toBeGreaterThanOrEqual(4);
    }
  });

  it('builds the same meadow every time', () => {
    const a = buildMeadow();
    const b = buildMeadow();
    expect(a.obstacles).toEqual(b.obstacles);
    expect(a.group.children.length).toBe(b.group.children.length);
  });

  it('adds ground, path and two meshes per tree to the group', () => {
    const { group, obstacles } = buildMeadow();
    // ground plane + path plane + trunk and leaves per obstacle
    expect(group.children.length).toBe(2 + obstacles.length * 2);
  });
});
