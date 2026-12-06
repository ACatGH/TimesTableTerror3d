// Tests for the villager NPC model (Milestone 6, issue #43).
//
// These prove:
//   - the villager model builds successfully via the voxel builder
//   - it has the expected named parts (head, body, legs, arms)
//   - it has a positive cube count
//   - VILLAGER_HEIGHT is exported and correct
//   - dispose() works without error
import { describe, it, expect } from 'vitest';
import { buildVillager, VILLAGER_HEIGHT } from '../../src/npc/model.js';

describe('buildVillager', () => {
  it('exports VILLAGER_HEIGHT as 5', () => {
    expect(VILLAGER_HEIGHT).toBe(5);
  });

  it('builds a model with a group', () => {
    const villager = buildVillager();
    expect(villager.group).toBeDefined();
    expect(villager.group.type).toBe('Group');
  });

  it('has all expected named parts', () => {
    const villager = buildVillager();
    const expectedParts = ['head', 'body', 'legs', 'arms'];
    for (const partName of expectedParts) {
      expect(() => villager.getPart(partName)).not.toThrow();
    }
  });

  it('each named part is a Mesh', () => {
    const villager = buildVillager();
    const parts = ['head', 'body', 'legs', 'arms'];
    for (const partName of parts) {
      const mesh = villager.getPart(partName);
      expect(mesh.type).toBe('Mesh');
      expect(mesh.name).toBe(partName);
    }
  });

  it('has a positive cube count', () => {
    const villager = buildVillager();
    expect(villager.cubeCount).toBeGreaterThan(0);
  });

  it('has the expected cube count', () => {
    // Count all cubes in the model definition:
    // legs: 6, body: 12, head: 11, arms: 4
    const villager = buildVillager();
    expect(villager.cubeCount).toBe(33);
  });

  it('getPart throws for an unknown part name', () => {
    const villager = buildVillager();
    expect(() => villager.getPart('wings')).toThrow(/unknown part/);
  });

  it('dispose() works without error', () => {
    const villager = buildVillager();
    expect(() => villager.dispose()).not.toThrow();
  });

  it('head pivot is at the neck (y=4)', () => {
    const villager = buildVillager();
    const head = villager.getPart('head');
    expect(head.position.y).toBe(4);
  });

  it('legs pivot is at the hips (y=2)', () => {
    const villager = buildVillager();
    const legs = villager.getPart('legs');
    expect(legs.position.y).toBe(2);
  });

  it('arms pivot is at the shoulder line (y=4)', () => {
    const villager = buildVillager();
    const arms = villager.getPart('arms');
    expect(arms.position.y).toBe(4);
  });
});