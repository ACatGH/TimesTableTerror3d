// Sample tests for the world level module (M0 milestone).
// buildMeadow() uses Three.js, which works fine in the jsdom environment.
import { describe, it, expect } from 'vitest';
import { buildMeadow } from '../../src/world/level.js';

describe('buildMeadow', () => {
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
    for (const o of obstacles) {
      expect(typeof o.x).toBe('number');
      expect(typeof o.z).toBe('number');
    }
    for (const t of trees) {
      expect(t.r).toBeGreaterThan(0);
    }
    for (const b of blocks) {
      expect(b.hw).toBeGreaterThan(0);
      expect(b.hd).toBeGreaterThan(0);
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

  it('adds ground, path, and instanced batches for props to the group', () => {
    const { group, obstacles } = buildMeadow();
    // ground plane + path plane + instanced batches (trunks, leaves, stones).
    // With instancing, the prop meshes are batched: 3 instanced batches
    // (one per color group) instead of individual meshes per prop.
    const trees = obstacles.filter((o) => o.kind !== 'box').length;
    const blocks = obstacles.filter((o) => o.kind === 'box').length;
    expect(trees).toBeGreaterThan(0);
    expect(blocks).toBeGreaterThan(0);
    // 2 planes + 3 instanced batches (trunks, leaves, stones) = 5 children.
    expect(group.children.length).toBe(5);
  });
});
