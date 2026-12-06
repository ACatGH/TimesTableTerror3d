// Tests for boss model (Milestone 5, issue #40).
//
// These prove:
//   - the boss model builds successfully via the voxel builder
//   - it has the expected named parts (head, body, arms, legs)
//   - it has a positive cube count
//   - MEADOW_BOSS_HEIGHT is exported and correct
//   - dispose() works without error
import { describe, it, expect } from 'vitest';
import { buildMeadowBoss, MEADOW_BOSS_HEIGHT } from '../../src/boss/model.js';

describe('buildMeadowBoss', () => {
  it('exports MEADOW_BOSS_HEIGHT as 7', () => {
    expect(MEADOW_BOSS_HEIGHT).toBe(7);
  });

  it('builds a model with a group', () => {
    const boss = buildMeadowBoss();
    expect(boss.group).toBeDefined();
    expect(boss.group.type).toBe('Group');
  });

  it('has all expected named parts', () => {
    const boss = buildMeadowBoss();
    const expectedParts = ['head', 'body', 'arms', 'legs'];
    for (const partName of expectedParts) {
      expect(() => boss.getPart(partName)).not.toThrow();
    }
  });

  it('each named part is a Mesh', () => {
    const boss = buildMeadowBoss();
    const parts = ['head', 'body', 'arms', 'legs'];
    for (const partName of parts) {
      const mesh = boss.getPart(partName);
      expect(mesh.type).toBe('Mesh');
      expect(mesh.name).toBe(partName);
    }
  });

  it('has a positive cube count', () => {
    const boss = buildMeadowBoss();
    expect(boss.cubeCount).toBeGreaterThan(0);
  });

  it('has the expected cube count', () => {
    // Count all cubes in the model definition:
    // legs: 6, body: 22 (18 main + 4 thorns), head: 12 (6 eyes/mouth + 3 head + 3 tufts),
    // arms: 4
    const boss = buildMeadowBoss();
    expect(boss.cubeCount).toBe(44);
  });

  it('getPart throws for an unknown part name', () => {
    const boss = buildMeadowBoss();
    expect(() => boss.getPart('wings')).toThrow(/unknown part/);
  });

  it('dispose() works without error', () => {
    const boss = buildMeadowBoss();
    expect(() => boss.dispose()).not.toThrow();
  });

  it('head pivot is at the neck (y=5)', () => {
    const boss = buildMeadowBoss();
    const head = boss.getPart('head');
    // The pivot is at y=5, so the mesh position should be at y=5
    expect(head.position.y).toBe(5);
  });

  it('legs pivot is at the hips (y=2)', () => {
    const boss = buildMeadowBoss();
    const legs = boss.getPart('legs');
    expect(legs.position.y).toBe(2);
  });

  it('arms pivot is at the shoulder line (y=5)', () => {
    const boss = buildMeadowBoss();
    const arms = boss.getPart('arms');
    expect(arms.position.y).toBe(5);
  });
});