// Regression test for issue #88: the meadow villager and boss must be inside
// the meadow, off the path and not hidden inside a tree canopy.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildMeadow } from '../../src/world/level.js';
import { WORLD_HALF_SIZE } from '../../src/hero/movement.js';
import { buildVillager } from '../../src/npc/model.js';
import { buildMeadowBoss } from '../../src/boss/model.js';
import { VILLAGER_POSITION, BOSS_POSITION } from '../../src/game/wire.js';

const PATH_HALF_WIDTH = 1.5;
const LEAF_HALF = 1.1; // tree canopy is 2.2 cubes wide (src/world/level.js)

function footprintAt(group, x, z) {
  group.position.set(x, 0, z);
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  return { minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z };
}

function overlapsObstacle(fp, obstacles) {
  return obstacles.some((o) => {
    if (o.kind === 'box') {
      return (
        fp.minX < o.x + o.hw && fp.maxX > o.x - o.hw && fp.minZ < o.z + o.hd && fp.maxZ > o.z - o.hd
      );
    }
    // Circle trunk plus its leaf canopy, as a square footprint.
    const r = o.r + LEAF_HALF;
    return fp.minX < o.x + r && fp.maxX > o.x - r && fp.minZ < o.z + r && fp.maxZ > o.z - r;
  });
}

const cases = [
  ['villager', () => buildVillager(), VILLAGER_POSITION],
  ['boss', () => buildMeadowBoss(), BOSS_POSITION],
];

describe('meadow villager and boss placement (issue #88)', () => {
  const { obstacles } = buildMeadow();

  for (const [name, build, pos] of cases) {
    it(`${name} is inside the meadow bounds`, () => {
      const fp = footprintAt(build().group, pos.x, pos.z);
      expect(fp.minX).toBeGreaterThanOrEqual(-WORLD_HALF_SIZE);
      expect(fp.maxX).toBeLessThanOrEqual(WORLD_HALF_SIZE);
      expect(fp.minZ).toBeGreaterThanOrEqual(-WORLD_HALF_SIZE);
      expect(fp.maxZ).toBeLessThanOrEqual(WORLD_HALF_SIZE);
    });

    it(`${name} is off the dirt path`, () => {
      const fp = footprintAt(build().group, pos.x, pos.z);
      const onPath = fp.minZ < PATH_HALF_WIDTH && fp.maxZ > -PATH_HALF_WIDTH;
      expect(onPath).toBe(false);
    });

    it(`${name} is not inside an obstacle`, () => {
      const fp = footprintAt(build().group, pos.x, pos.z);
      expect(overlapsObstacle(fp, obstacles)).toBe(false);
    });
  }

  for (const [name, build] of [
    ['villager', buildVillager],
    ['boss', buildMeadowBoss],
  ]) {
    it(`${name} is a block-style landmark with visible geometry`, () => {
      const { group } = build();
      // Each cube is 36 indices (12 triangles), so a merged voxel mesh has a
      // multiple of 36 and at least one cube's worth of triangles.
      let cubeMeshes = 0;
      group.traverse((o) => {
        if (
          o.isMesh &&
          o.geometry.index &&
          o.geometry.index.count >= 36 &&
          o.geometry.index.count % 36 === 0
        ) {
          cubeMeshes++;
        }
      });
      expect(cubeMeshes).toBeGreaterThan(0);
      expect(new THREE.Box3().setFromObject(group).max.y).toBeGreaterThanOrEqual(5);
    });
  }
});
